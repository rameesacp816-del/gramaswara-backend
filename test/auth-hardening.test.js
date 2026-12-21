const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const test = require("node:test");
const Admin = require("../models/Admin");
const Citizen = require("../models/Citizen");
const PendingCitizenRegistration = require("../models/PendingCitizenRegistration");
const { requireAdmin } = require("../middleware/auth");
const { MIN_JWT_SECRET_LENGTH, validateEnv } = require("../config/validateEnv");
const {
  isValidMobileNumber,
  normalizeMobileNumber,
} = require("../utils/citizenAuth");

const SECRET = "auth-hardening-test-secret-that-is-long-enough";

// ---- helpers -------------------------------------------------------------

function stub(t, target, name, value) {
  const original = target[name];
  target[name] = value;
  t.after(() => {
    target[name] = original;
  });
}

function setEnv(t, values) {
  for (const [key, value] of Object.entries(values)) {
    const original = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
    t.after(() => {
      if (original === undefined) delete process.env[key];
      else process.env[key] = original;
    });
  }
}

async function startServer(t) {
  const express = require("express");
  const authRoute = require("../routes/auth");
  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoute);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(
    () => new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
  );
  return `http://127.0.0.1:${server.address().port}/api/auth`;
}

function post(url, body) {
  return fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

// Counts bcrypt comparisons so the tests can prove an unknown account still pays for one.
function countBcryptCompares(t) {
  const original = bcrypt.compare;
  const calls = [];
  bcrypt.compare = (...args) => {
    calls.push(args);
    return original(...args);
  };
  t.after(() => {
    bcrypt.compare = original;
  });
  return calls;
}

function runRequireAdmin(token) {
  const req = { headers: token ? { authorization: `Bearer ${token}` } : {} };
  const result = { nextCalled: false };
  const res = {
    status(code) {
      result.status = code;
      return this;
    },
    json(body) {
      result.body = body;
      return this;
    },
  };
  requireAdmin(req, res, () => {
    result.nextCalled = true;
  });
  return { ...result, req };
}

// ---- phone numbers -------------------------------------------------------

test("every common way of typing the same Indian number gives one stored number", () => {
  for (const typed of [
    "9876543210",
    "98765 43210",
    "098765 43210",
    "919876543210",
    "91 98765 43210",
    "+919876543210",
    "+91 98765 43210",
    "+91-98765-43210",
    "+91 (98765) 43210",
    "00919876543210",
  ]) {
    assert.equal(normalizeMobileNumber(typed), "+919876543210", `"${typed}" should normalize`);
  }
});

test("other countries keep their own country code, and junk is rejected", () => {
  assert.equal(normalizeMobileNumber("+1 (415) 555-2671"), "+14155552671");
  assert.equal(isValidMobileNumber("+14155552671"), true);

  for (const junk of ["", "12345", "0123456789", "5876543210", "abcdefghij", "+0123456789", "+91 98765", null, undefined, 9876543210]) {
    assert.equal(isValidMobileNumber(normalizeMobileNumber(junk)), false, `${String(junk)} should be rejected`);
  }
  // A number with no country code and not Indian-shaped must not slip through as valid.
  assert.equal(isValidMobileNumber("9876543210"), false);
});

// ---- startup configuration ----------------------------------------------

test("startup refuses a missing or short JWT secret, and production without a client origin", () => {
  assert.equal(validateEnv({}).errors.length > 0, true);
  assert.match(validateEnv({}).errors[0], /JWT_SECRET is not set/);

  const short = validateEnv({ JWT_SECRET: "x".repeat(MIN_JWT_SECRET_LENGTH - 1) });
  assert.match(short.errors[0], /too short/);

  const good = { JWT_SECRET: "x".repeat(MIN_JWT_SECRET_LENGTH), CLIENT_ORIGIN: "https://example.org" };
  assert.deepEqual(validateEnv({ ...good, NODE_ENV: "production", SMTP_USER: "u", SMTP_PASS: "p" }), {
    errors: [],
    warnings: [],
  });

  const productionWithoutOrigin = validateEnv({ JWT_SECRET: good.JWT_SECRET, NODE_ENV: "production" });
  assert.equal(productionWithoutOrigin.errors.some((message) => /CLIENT_ORIGIN/.test(message)), true);
});

test("startup only warns about development settings and missing mail credentials", () => {
  const { errors, warnings } = validateEnv({ JWT_SECRET: "x".repeat(MIN_JWT_SECRET_LENGTH) });
  assert.deepEqual(errors, []);
  assert.equal(warnings.some((message) => /NODE_ENV/.test(message)), true);
  assert.equal(warnings.some((message) => /email credentials/i.test(message)), true);

  const withMail = validateEnv({
    JWT_SECRET: "x".repeat(MIN_JWT_SECRET_LENGTH),
    FROM_EMAIL: "sender@gmail.com",
    EMAIL_PASSWORD: "app password",
  });
  assert.equal(withMail.warnings.some((message) => /email credentials/i.test(message)), false);
});

// ---- officer vs citizen tokens ------------------------------------------

test("a citizen session token never opens an officer API", (t) => {
  setEnv(t, { JWT_SECRET: SECRET });

  const citizenToken = jwt.sign({ id: "citizen-1", role: "citizen", sessionVersion: 0 }, SECRET);
  const citizen = runRequireAdmin(citizenToken);
  assert.equal(citizen.status, 401);
  assert.equal(citizen.nextCalled, false);

  // Tokens from before the role claim existed are refused too: officers sign in again.
  const roleless = runRequireAdmin(jwt.sign({ id: "admin-1", username: "officer" }, SECRET));
  assert.equal(roleless.status, 401);
  assert.equal(roleless.nextCalled, false);

  const officer = runRequireAdmin(jwt.sign({ id: "admin-1", role: "admin" }, SECRET));
  assert.equal(officer.nextCalled, true);
  assert.equal(officer.req.admin.id, "admin-1");

  assert.equal(runRequireAdmin(undefined).status, 401);
});

test("officer tokens must use the expected signing algorithm", (t) => {
  setEnv(t, { JWT_SECRET: SECRET });
  const otherAlgorithm = jwt.sign({ id: "admin-1", role: "admin" }, SECRET, { algorithm: "HS512" });
  const result = runRequireAdmin(otherAlgorithm);
  assert.equal(result.status, 401);
  assert.equal(result.nextCalled, false);
});

// ---- officer login -------------------------------------------------------

test("officer login rejects non-string input before it reaches the database", async (t) => {
  setEnv(t, { JWT_SECRET: SECRET });
  let lookups = 0;
  stub(t, Admin, "findOne", async () => {
    lookups += 1;
    return null;
  });
  const base = await startServer(t);

  for (const body of [
    { username: { $ne: null }, password: "anything" },
    { username: "officer", password: 12345678 },
    { username: "officer", password: { $gt: "" } },
    { username: ["officer"], password: "anything" },
    { username: "officer" },
    {},
  ]) {
    const response = await post(`${base}/login`, body);
    assert.equal(response.status, 400, JSON.stringify(body));
  }
  assert.equal(lookups, 0);

  const oversized = await post(`${base}/login`, { username: "officer", password: "p".repeat(2000) });
  assert.equal(oversized.status, 401);
  assert.equal(lookups, 0);
});

test("officer login issues a role-tagged token, and an unknown officer still costs a bcrypt check", async (t) => {
  setEnv(t, { JWT_SECRET: SECRET });
  const admin = {
    _id: "admin-1",
    username: "officer",
    name: "Panchayat Officer",
    passwordHash: await bcrypt.hash("officer password", 4),
  };
  stub(t, Admin, "findOne", async ({ username }) => (username === admin.username ? admin : null));
  const compares = countBcryptCompares(t);
  const base = await startServer(t);

  const unknown = await post(`${base}/login`, { username: "nobody", password: "officer password" });
  assert.equal(unknown.status, 401);
  assert.equal(compares.length, 1);
  assert.equal(typeof compares[0][1], "string");
  assert.match(compares[0][1], /^\$2[aby]\$/);

  const wrong = await post(`${base}/login`, { username: "officer", password: "wrong password" });
  assert.equal(wrong.status, 401);
  assert.deepEqual(await wrong.json(), await (await post(`${base}/login`, { username: "nobody", password: "x" })).json());

  const ok = await post(`${base}/login`, { username: "officer", password: "officer password" });
  const result = await ok.json();
  assert.equal(ok.status, 200);
  const payload = jwt.verify(result.token, SECRET, { algorithms: ["HS256"] });
  assert.equal(payload.role, "admin");
  assert.equal(runRequireAdmin(result.token).nextCalled, true);
  assert.equal("passwordHash" in result.admin, false);
});

test("officer login failures do not leak internal error text", async (t) => {
  setEnv(t, { JWT_SECRET: SECRET });
  stub(t, console, "error", () => {});
  stub(t, Admin, "findOne", async () => {
    throw new Error("connect ECONNREFUSED 10.0.0.5:27017 (secret internal detail)");
  });
  const base = await startServer(t);

  const response = await post(`${base}/login`, { username: "officer", password: "officer password" });
  const text = await response.text();
  assert.equal(response.status, 500);
  assert.doesNotMatch(text, /ECONNREFUSED|internal detail|10\.0\.0\.5/);
});

// ---- citizen login timing ------------------------------------------------

test("citizen login pays for one bcrypt check whether or not the email exists", async (t) => {
  setEnv(t, { JWT_SECRET: SECRET });
  const citizen = {
    _id: "citizen-1",
    name: "Test Citizen",
    email: "citizen@example.com",
    mobileNumber: "+919876543210",
    isActive: true,
    passwordHash: await bcrypt.hash("A secure password", 4),
    sessionVersion: 0,
  };
  stub(t, Citizen, "findOne", (query) => ({
    select: async () => (query.email === citizen.email ? citizen : null),
  }));
  const compares = countBcryptCompares(t);
  const base = await startServer(t);

  const unknown = await post(`${base}/citizen/login`, { email: "nobody@example.com", password: "A secure password" });
  assert.equal(unknown.status, 401);
  assert.equal(compares.length, 1);

  const known = await post(`${base}/citizen/login`, { email: citizen.email, password: "wrong password" });
  assert.equal(known.status, 401);
  assert.equal(compares.length, 2);

  // Identical bodies, so the response cannot reveal which one exists.
  assert.deepEqual(await unknown.json(), await known.json());

  const tooLong = await post(`${base}/citizen/login`, { email: citizen.email, password: "p".repeat(5000) });
  assert.equal(tooLong.status, 400);
  assert.equal(compares.length, 2);
});

// ---- registration: correcting details while a code is pending -----------

function pendingRegistrationHarness(t, { passwordNote = "" } = {}) {
  const store = [];
  const sent = [];
  const behaviour = { failSend: false };
  let nextId = 1;

  setEnv(t, {
    JWT_SECRET: SECRET,
    FROM_EMAIL: "sender@gmail.com",
    EMAIL_PASSWORD: `test app password${passwordNote}`,
    SMTP_HOST: undefined,
    SMTP_PORT: undefined,
    SMTP_USER: undefined,
    SMTP_PASS: undefined,
    SMTP_FROM: undefined,
  });
  stub(t, Citizen, "findOne", async () => null);
  stub(t, nodemailer, "createTransport", () => ({
    sendMail: async (message) => {
      if (behaviour.failSend) throw Object.assign(new Error("smtp down"), { code: "ECONNECTION" });
      sent.push(message);
    },
  }));
  stub(t, console, "error", () => {});
  stub(t, PendingCitizenRegistration, "findOne", (filter) => ({
    select: async () => {
      const matches = (record) => {
        if (filter.registrationTokenHash) return record.registrationTokenHash === filter.registrationTokenHash;
        if (filter.$or) {
          const notOwn = !filter._id || record._id !== filter._id.$ne;
          return (
            notOwn &&
            filter.$or.some(
              (condition) =>
                (condition.email && condition.email === record.email) ||
                (condition.mobileNumber && condition.mobileNumber === record.mobileNumber)
            )
          );
        }
        return filter.email ? record.email === filter.email : false;
      };
      return store.find(matches) || null;
    },
  }));
  stub(t, PendingCitizenRegistration, "create", async (data) => {
    const record = { ...data, _id: `pending-${nextId++}` };
    store.push(record);
    return record;
  });
  stub(t, PendingCitizenRegistration, "deleteOne", async ({ _id }) => {
    const index = store.findIndex((record) => record._id === _id);
    if (index >= 0) store.splice(index, 1);
    return { deletedCount: index >= 0 ? 1 : 0 };
  });
  stub(t, PendingCitizenRegistration, "updateOne", async ({ _id }, update) => {
    const record = store.find((candidate) => candidate._id === _id);
    if (!record) return { modifiedCount: 0 };
    Object.assign(record, update.$set);
    return { modifiedCount: 1 };
  });

  return { store, sent, behaviour };
}

const victim = {
  name: "Real Citizen",
  email: "citizen@example.com",
  mobileNumber: "98765 43210",
  password: "The real password",
};

test("starting a registration hands the browser a secret that is stored only as a hash", async (t) => {
  const { store, sent } = pendingRegistrationHarness(t);
  const base = await startServer(t);

  const response = await post(`${base}/citizen/register`, victim);
  const result = await response.json();

  assert.equal(response.status, 202);
  assert.match(result.registrationToken, /^[a-f0-9]{64}$/);
  assert.equal(sent.length, 1);
  assert.equal(store.length, 1);
  assert.equal(store[0].registrationTokenHash, crypto.createHash("sha256").update(result.registrationToken).digest("hex"));
  assert.notEqual(store[0].registrationTokenHash, result.registrationToken);
});

test("the same browser can correct its details, and the new password replaces the old one", async (t) => {
  const { store, sent } = pendingRegistrationHarness(t);
  const base = await startServer(t);

  const { registrationToken } = await (await post(`${base}/citizen/register`, victim)).json();
  const firstOtpHash = store[0].otpHash;

  // Same email inside the resend cooldown: details change, no second email goes out.
  const corrected = await post(`${base}/citizen/register`, {
    ...victim,
    name: "Real Citizen Corrected",
    mobileNumber: "+91 91234 56789",
    password: "A brand new password",
    registrationToken,
  });
  assert.equal(corrected.status, 202);
  assert.match((await corrected.json()).message, /details were updated/i);
  assert.equal(sent.length, 1);
  assert.equal(store.length, 1);
  assert.equal(store[0].name, "Real Citizen Corrected");
  assert.equal(store[0].mobileNumber, "+919123456789");
  assert.equal(await bcrypt.compare("A brand new password", store[0].passwordHash), true);
  assert.equal(await bcrypt.compare("The real password", store[0].passwordHash), false);
  assert.equal(store[0].otpHash, firstOtpHash);

  // Once the cooldown has passed, a different email gets its own fresh code.
  store[0].lastSentAt = new Date(Date.now() - 61_000);
  store[0].attempts = 3;
  const newEmail = await post(`${base}/citizen/register`, {
    ...victim,
    email: "corrected@example.com",
    mobileNumber: "+91 91234 56789",
    password: "A brand new password",
    registrationToken,
  });
  assert.equal(newEmail.status, 202);
  assert.equal(sent.length, 2);
  assert.equal(sent[1].to, "corrected@example.com");
  assert.equal(store[0].email, "corrected@example.com");
  assert.notEqual(store[0].otpHash, firstOtpHash);
  assert.equal(store[0].attempts, 0);
});

test("changing the email is held back while the resend cooldown is running", async (t) => {
  const { store, sent } = pendingRegistrationHarness(t);
  const base = await startServer(t);

  const { registrationToken } = await (await post(`${base}/citizen/register`, victim)).json();
  const response = await post(`${base}/citizen/register`, {
    ...victim,
    email: "someone-else@example.com",
    registrationToken,
  });
  const result = await response.json();

  assert.equal(response.status, 429);
  assert.ok(result.retryAfterSeconds > 0 && result.retryAfterSeconds <= 60);
  assert.equal(sent.length, 1);
  assert.equal(store[0].email, victim.email);
});

test("someone without the registration secret cannot overwrite a pending registration", async (t) => {
  const { store, sent } = pendingRegistrationHarness(t);
  const base = await startServer(t);

  await post(`${base}/citizen/register`, victim);
  const storedHash = store[0].passwordHash;
  const wrongToken = crypto.randomBytes(32).toString("hex");

  for (const registrationToken of [undefined, wrongToken, "not-a-token"]) {
    // Same email and mobile number, attacker's password: the real details stand.
    const sameDetails = await post(`${base}/citizen/register`, {
      ...victim,
      password: "Attacker password",
      registrationToken,
    });
    assert.equal(sameDetails.status, 202);
    assert.match((await sameDetails.json()).message, /already pending/i);

    // Same email, different mobile number: refused outright.
    const differentMobile = await post(`${base}/citizen/register`, {
      ...victim,
      mobileNumber: "+91 91234 56789",
      password: "Attacker password",
      registrationToken,
    });
    assert.equal(differentMobile.status, 409);
  }

  assert.equal(store.length, 1);
  assert.equal(store[0].passwordHash, storedHash);
  assert.equal(store[0].mobileNumber, "+919876543210");
  assert.equal(sent.length, 1);
});

test("a failed email send leaves the pending registration untouched", async (t) => {
  const { store, behaviour } = pendingRegistrationHarness(t);
  const base = await startServer(t);

  const { registrationToken } = await (await post(`${base}/citizen/register`, victim)).json();
  const before = { ...store[0], lastSentAt: new Date(Date.now() - 61_000) };
  store[0].lastSentAt = before.lastSentAt;

  behaviour.failSend = true;
  const response = await post(`${base}/citizen/register`, {
    ...victim,
    email: "typo-fixed@example.com",
    password: "A brand new password",
    registrationToken,
  });

  assert.equal(response.status, 503);
  assert.equal(store[0].email, victim.email);
  assert.equal(store[0].passwordHash, before.passwordHash);
  assert.equal(store[0].otpHash, before.otpHash);
});

// ---- password reset email ------------------------------------------------

function passwordResetHarness(t, sendMail) {
  setEnv(t, {
    JWT_SECRET: SECRET,
    SMTP_HOST: "smtp.test",
    SMTP_PORT: "587",
    SMTP_USER: "mailer",
    SMTP_PASS: "test-password",
    SMTP_FROM: "Gramaswara <no-reply@example.com>",
    CLIENT_ORIGIN: "http://localhost:5173",
  });
  const citizen = {
    _id: "citizen-reset-1",
    email: "citizen@example.com",
    resetPasswordRequestedAt: null,
    async save() {},
  };
  const updates = [];
  stub(t, Citizen, "findOne", (query) => ({
    select: async () => (query.email === citizen.email ? citizen : null),
  }));
  stub(t, Citizen, "updateOne", async (filter, update) => {
    updates.push({ filter, update });
    return { modifiedCount: 1 };
  });
  stub(t, nodemailer, "createTransport", () => ({ sendMail }));
  stub(t, console, "error", () => {});
  return { citizen, updates };
}

test("password reset answers at once instead of waiting for the mail server", async (t) => {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const sent = [];
  passwordResetHarness(t, async (message) => {
    await gate;
    sent.push(message);
  });
  const base = await startServer(t);

  const known = await post(`${base}/citizen/forgot-password`, { email: "citizen@example.com" });
  const unknown = await post(`${base}/citizen/forgot-password`, { email: "nobody@example.com" });

  assert.equal(known.status, 200);
  assert.deepEqual(await known.json(), await unknown.json());
  assert.equal(sent.length, 0, "the reply must not depend on the email having been delivered");

  release();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(sent.length, 1);
  assert.match(sent[0].text, /reset-password\?token=[a-f0-9]{64}/);
});

test("a reset email that cannot be sent is discarded, with the same reply for the citizen", async (t) => {
  const { citizen, updates } = passwordResetHarness(t, async () => {
    throw Object.assign(new Error("smtp down"), { code: "ECONNECTION" });
  });
  const base = await startServer(t);

  const response = await post(`${base}/citizen/forgot-password`, { email: "citizen@example.com" });
  assert.equal(response.status, 200);
  assert.match((await response.json()).message, /If an account exists/);

  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(updates.length, 1);
  assert.equal(updates[0].filter._id, citizen._id);
  assert.equal(updates[0].filter.resetPasswordTokenHash, citizen.resetPasswordTokenHash);
  assert.ok("$unset" in updates[0].update);
});
