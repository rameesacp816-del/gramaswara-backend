const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const test = require("node:test");
const Citizen = require("../models/Citizen");
const {
  isValidEmail,
  isValidMobileNumber,
  isValidPassword,
  normalizeEmail,
  normalizeMobileNumber,
} = require("../utils/citizenAuth");

test("normalizes citizen email and mobile input before validation", () => {
  const email = normalizeEmail("  Citizen@Example.COM  ");
  const mobile = normalizeMobileNumber("+91 (98765) 43210");

  assert.equal(email, "citizen@example.com");
  assert.equal(isValidEmail(email), true);
  assert.equal(mobile, "+919876543210");
  assert.equal(isValidMobileNumber(mobile), true);
  assert.equal(isValidMobileNumber("0123456789"), false);
});

test("accepts passwords within bcrypt's byte limit and rejects short or oversized values", () => {
  assert.equal(isValidPassword("long-enough"), true);
  assert.equal(isValidPassword("short"), false);
  assert.equal(isValidPassword("a".repeat(73)), false);
  assert.equal(isValidPassword("😀".repeat(19)), false);
});

test("citizen email and mobile number have unique database indexes", () => {
  const uniqueFields = Citizen.schema
    .indexes()
    .filter(([, options]) => options.unique)
    .map(([fields]) => Object.keys(fields)[0])
    .sort();

  assert.deepEqual(uniqueFields, ["email", "mobileNumber"]);
});

test("citizen registration hashes credentials and issues an HttpOnly citizen session", async (t) => {
  const originalCreate = Citizen.create;
  const originalFindOne = Citizen.findOne;
  const originalJwtSecret = process.env.JWT_SECRET;
  const secret = "local-citizen-auth-test-secret";
  let savedCitizen;
  let createdCount = 0;

  process.env.JWT_SECRET = secret;
  Citizen.findOne = async ({ $or }) => {
    if ($or.some((condition) => condition.email === "existing@example.com")) {
      return { email: "existing@example.com", mobileNumber: "+919000000000" };
    }
    if ($or.some((condition) => condition.mobileNumber === "+919000000000")) {
      return { email: "mobile-owner@example.com", mobileNumber: "+919000000000" };
    }
    return null;
  };
  Citizen.create = async (data) => {
    createdCount += 1;
    savedCitizen = data;
    return { ...data, _id: "citizen-123", sessionVersion: 0 };
  };

  const express = require("express");
  const authRoute = require("../routes/auth");
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoute);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
    Citizen.create = originalCreate;
    Citizen.findOne = originalFindOne;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  });

  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/citizen/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "Test Citizen",
      email: "  CITIZEN@example.com ",
      mobileNumber: "+91 98765 43210",
      password: "A secure password",
    }),
  });
  const result = await response.json();
  const cookie = response.headers.get("set-cookie");

  assert.equal(response.status, 201);
  assert.equal(savedCitizen.email, "citizen@example.com");
  assert.equal(savedCitizen.mobileNumber, "+919876543210");
  assert.notEqual(savedCitizen.passwordHash, "A secure password");
  assert.equal(await bcrypt.compare("A secure password", savedCitizen.passwordHash), true);
  assert.equal(result.citizen.name, "Test Citizen");
  assert.equal("passwordHash" in result.citizen, false);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /gramaswara_citizen=/);

  const duplicateEmailResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/citizen/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "Existing Citizen",
      email: "existing@example.com",
      mobileNumber: "9876543210",
      password: "A secure password",
    }),
  });
  assert.equal(duplicateEmailResponse.status, 409);
  assert.match((await duplicateEmailResponse.json()).message, /email already exists/i);

  const duplicateMobileResponse = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/citizen/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "Another Citizen",
      email: "another@example.com",
      mobileNumber: "+91 90000 00000",
      password: "A secure password",
    }),
  });
  assert.equal(duplicateMobileResponse.status, 409);
  assert.match((await duplicateMobileResponse.json()).message, /mobile number already exists/i);
  assert.equal(createdCount, 1);
});

test("citizen login verifies the stored hash and protects the profile endpoint", async (t) => {
  const originalFindOne = Citizen.findOne;
  const originalFindById = Citizen.findById;
  const originalUpdateOne = Citizen.updateOne;
  const originalJwtSecret = process.env.JWT_SECRET;
  const secret = "local-citizen-login-test-secret";
  const citizen = {
    _id: "citizen-login-123",
    name: "Test Citizen",
    email: "citizen@example.com",
    mobileNumber: "+919876543210",
    passwordHash: await bcrypt.hash("A secure password", 4),
    sessionVersion: 0,
  };

  process.env.JWT_SECRET = secret;
  Citizen.findOne = (query) => ({
    select: async () => query.email === citizen.email ? citizen : null,
  });
  Citizen.findById = (id) => ({
    select: async () => id === citizen._id
      ? {
          _id: citizen._id,
          name: citizen.name,
          email: citizen.email,
          mobileNumber: citizen.mobileNumber,
          sessionVersion: citizen.sessionVersion,
        }
      : null,
  });
  Citizen.updateOne = async (filter, update) => {
    if (
      filter._id === citizen._id &&
      filter.sessionVersion === citizen.sessionVersion &&
      update.$inc.sessionVersion === 1
    ) {
      citizen.sessionVersion += 1;
      return { modifiedCount: 1 };
    }
    return { modifiedCount: 0 };
  };

  const express = require("express");
  const authRoute = require("../routes/auth");
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoute);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
    Citizen.findOne = originalFindOne;
    Citizen.findById = originalFindById;
    Citizen.updateOne = originalUpdateOne;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  });

  const origin = `http://127.0.0.1:${server.address().port}/api/auth/citizen`;
  const wrongPasswordResponse = await fetch(`${origin}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: citizen.email, password: "incorrect password" }),
  });
  assert.equal(wrongPasswordResponse.status, 401);
  assert.match((await wrongPasswordResponse.json()).message, /invalid email or password/i);

  const loginResponse = await fetch(`${origin}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: " CITIZEN@example.com ", password: "A secure password" }),
  });
  const loginResult = await loginResponse.json();
  const cookie = loginResponse.headers.get("set-cookie").split(";")[0];
  assert.equal(loginResponse.status, 200);
  assert.equal(loginResult.citizen.email, citizen.email);

  const profileResponse = await fetch(`${origin}/me`, {
    headers: { cookie },
  });
  const profileResult = await profileResponse.json();
  assert.equal(profileResponse.status, 200);
  assert.equal(profileResult.citizen.name, citizen.name);

  const logoutResponse = await fetch(`${origin}/logout`, {
    method: "POST",
    headers: { cookie },
  });
  assert.equal(logoutResponse.status, 204);
  assert.equal(citizen.sessionVersion, 1);

  const revokedProfileResponse = await fetch(`${origin}/me`, {
    headers: { cookie },
  });
  assert.equal(revokedProfileResponse.status, 401);

  const unauthorizedResponse = await fetch(`${origin}/me`);
  assert.equal(unauthorizedResponse.status, 401);
});

test("password recovery emails a hashed, expiring token and only permits it once", async (t) => {
  const nodemailer = require("nodemailer");
  const originalFindOne = Citizen.findOne;
  const originalCreateTransport = nodemailer.createTransport;
  const originalUpdateOne = Citizen.updateOne;
  const originalMailEnvironment = {
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS,
    SMTP_FROM: process.env.SMTP_FROM,
    CLIENT_ORIGIN: process.env.CLIENT_ORIGIN,
  };
  const citizen = {
    _id: "citizen-reset-123",
    email: "citizen@example.com",
    passwordHash: "old-password-hash",
    sessionVersion: 0,
    resetPasswordRequestedAt: null,
    async save() {},
  };
  let sentMessage;

  process.env.SMTP_HOST = "smtp.test";
  process.env.SMTP_PORT = "587";
  process.env.SMTP_USER = "mailer";
  process.env.SMTP_PASS = "test-password";
  process.env.SMTP_FROM = "Gramaswara <no-reply@example.com>";
  process.env.CLIENT_ORIGIN = "http://localhost:5173";
  Citizen.findOne = (query) => ({
    select: async () => {
      if (query.email) return query.email === citizen.email ? citizen : null;
      if (
        query.resetPasswordTokenHash === citizen.resetPasswordTokenHash &&
        citizen.resetPasswordExpires > new Date()
      ) {
        return citizen;
      }
      return null;
    },
  });
  Citizen.updateOne = async () => ({ modifiedCount: 1 });
  nodemailer.createTransport = () => ({
    sendMail: async (message) => {
      sentMessage = message;
    },
  });

  const express = require("express");
  const authRoute = require("../routes/auth");
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoute);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
    Citizen.findOne = originalFindOne;
    Citizen.updateOne = originalUpdateOne;
    nodemailer.createTransport = originalCreateTransport;
    for (const [key, value] of Object.entries(originalMailEnvironment)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const origin = `http://127.0.0.1:${server.address().port}/api/auth/citizen`;
  const requestResponse = await fetch(`${origin}/forgot-password`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: citizen.email }),
  });
  const requestResult = await requestResponse.json();
  const token = sentMessage.text.match(/token=([a-f0-9]{64})/)[1];

  assert.equal(requestResponse.status, 200);
  assert.match(requestResult.message, /If an account exists/);
  assert.match(sentMessage.text, /reset-password\?token=/);
  assert.notEqual(citizen.resetPasswordTokenHash, token);
  assert.ok(citizen.resetPasswordExpires > new Date());

  const resetResponse = await fetch(`${origin}/reset-password`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, password: "A newer secure password" }),
  });
  assert.equal(resetResponse.status, 200);
  assert.notEqual(citizen.passwordHash, "old-password-hash");
  assert.equal(citizen.resetPasswordTokenHash, undefined);
  assert.equal(citizen.sessionVersion, 1);

  const replayResponse = await fetch(`${origin}/reset-password`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, password: "Another secure password" }),
  });
  assert.equal(replayResponse.status, 400);
});
