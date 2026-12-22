const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const test = require("node:test");
const express = require("express");
const Citizen = require("../models/Citizen");
const authRoute = require("../routes/auth");

const SECRET = "login-session-test-secret-that-is-long-enough";
const HIDDEN_BY_DEFAULT = ["passwordHash", "resetPasswordTokenHash", "resetPasswordExpires", "resetPasswordRequestedAt"];

// Applies a Mongoose-style field selection to a stored document, following the same
// rule Mongoose does: naming any plain field switches to "only these fields", while
// "+field" alone just adds a normally hidden field to the defaults. Earlier tests used
// fakes that ignored the field list, which is how a login that loaded an account
// without its sessionVersion went unnoticed.
function select(stored, fields) {
  const tokens = String(fields).split(/\s+/).filter(Boolean);
  const added = tokens.filter((token) => token.startsWith("+")).map((token) => token.slice(1));
  const only = tokens.filter((token) => !token.startsWith("+") && !token.startsWith("-"));
  const keys = only.length
    ? [...only, ...added]
    : [...Object.keys(stored).filter((key) => !HIDDEN_BY_DEFAULT.includes(key)), ...added];
  const projected = { _id: stored._id };
  for (const key of keys) if (key in stored) projected[key] = stored[key];
  return projected;
}

async function setUp(t, stored) {
  const originals = {
    findOne: Citizen.findOne,
    findById: Citizen.findById,
    updateOne: Citizen.updateOne,
    secret: process.env.JWT_SECRET,
  };
  process.env.JWT_SECRET = SECRET;
  Citizen.findOne = (query) => ({ select: async (fields) => (query.email === stored.email ? select(stored, fields) : null) });
  Citizen.findById = (id) => ({ select: async (fields) => (id === stored._id ? select(stored, fields) : null) });
  Citizen.updateOne = async (filter, update) => {
    if (filter._id === stored._id && filter.sessionVersion === stored.sessionVersion && update.$inc?.sessionVersion === 1) {
      stored.sessionVersion += 1;
      return { modifiedCount: 1 };
    }
    return { modifiedCount: 0 };
  };

  const app = express();
  app.use(express.json());
  app.use("/api/auth", authRoute);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    Citizen.findOne = originals.findOne;
    Citizen.findById = originals.findById;
    Citizen.updateOne = originals.updateOne;
    if (originals.secret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originals.secret;
  });
  return `http://127.0.0.1:${server.address().port}/api/auth/citizen`;
}

test("a citizen who signs in stays signed in, even when their account has been signed out before", async (t) => {
  // sessionVersion is above zero on purpose: it goes up each time someone logs out, and
  // an account with a non-zero value is exactly where a missing value in the token shows.
  const stored = {
    _id: "64b0000000000000000000c1",
    name: "Anitha Kumari",
    email: "anitha@example.com",
    mobileNumber: "+919876543210",
    sessionVersion: 8,
    passwordHash: await bcrypt.hash("A secure password", 4),
  };
  const origin = await setUp(t, stored);

  const login = await fetch(`${origin}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "anitha@example.com", password: "A secure password" }),
  });
  const body = await login.json();
  assert.equal(login.status, 200);

  // The page shows this name straight away, so the login response must carry it.
  assert.equal(body.citizen.name, "Anitha Kumari");
  assert.equal(body.citizen.email, "anitha@example.com");
  assert.equal(body.citizen.mobileNumber, "+919876543210");

  const cookie = login.headers.get("set-cookie").split(";")[0];
  const token = cookie.slice(cookie.indexOf("=") + 1);
  assert.equal(jwt.verify(token, SECRET).sessionVersion, 8, "the token must carry the account's sessionVersion");

  // ...and the very next request (the header asking who is signed in) must accept it.
  const me = await fetch(`${origin}/me`, { headers: { cookie } });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).citizen.name, "Anitha Kumari");

  // Logging out still ends that session.
  assert.equal((await fetch(`${origin}/logout`, { method: "POST", headers: { cookie } })).status, 204);
  assert.equal(stored.sessionVersion, 9);
  assert.equal((await fetch(`${origin}/me`, { headers: { cookie } })).status, 401);

  // Signing in again after a logout works too, against the new version.
  const again = await fetch(`${origin}/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "anitha@example.com", password: "A secure password" }),
  });
  const secondCookie = again.headers.get("set-cookie").split(";")[0];
  assert.equal((await fetch(`${origin}/me`, { headers: { cookie: secondCookie } })).status, 200);
});

test("the field-selection helper follows Mongoose's rule, so this test would catch the bug", () => {
  const stored = { _id: "1", name: "A", sessionVersion: 3, isActive: true, passwordHash: "hash" };
  // The old login query: naming a plain field drops everything else.
  assert.deepEqual(select(stored, "+passwordHash isActive"), { _id: "1", isActive: true, passwordHash: "hash" });
  // The fixed query: "+field" alone keeps the defaults.
  assert.deepEqual(select(stored, "+passwordHash"), { _id: "1", name: "A", sessionVersion: 3, isActive: true, passwordHash: "hash" });
});
