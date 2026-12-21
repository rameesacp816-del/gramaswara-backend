const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");
const test = require("node:test");
const Admin = require("../models/Admin");
const Citizen = require("../models/Citizen");

const SECRET = "rate-limit-test-secret-that-is-long-enough";

function stub(t, target, name, value) {
  const original = target[name];
  target[name] = value;
  t.after(() => {
    target[name] = original;
  });
}

function post(url, body) {
  return fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

// Each file runs in its own process, so these limiters start with empty counters.
async function startServer(t) {
  const original = process.env.JWT_SECRET;
  process.env.JWT_SECRET = SECRET;
  t.after(() => {
    if (original === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = original;
  });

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

test("citizen login locks one account after 10 wrong passwords, but not other accounts or good logins", async (t) => {
  const passwordHash = await bcrypt.hash("A secure password", 4);
  const accounts = {
    "target@example.com": { _id: "c1", name: "Target", email: "target@example.com", mobileNumber: "+919876543210", isActive: true, passwordHash, sessionVersion: 0 },
    "busy@example.com": { _id: "c2", name: "Busy", email: "busy@example.com", mobileNumber: "+919876543211", isActive: true, passwordHash, sessionVersion: 0 },
    "other@example.com": { _id: "c3", name: "Other", email: "other@example.com", mobileNumber: "+919876543212", isActive: true, passwordHash, sessionVersion: 0 },
  };
  stub(t, Citizen, "findOne", (query) => ({ select: async () => accounts[query.email] || null }));
  const base = await startServer(t);
  const login = (email, password) => post(`${base}/citizen/login`, { email, password });

  for (let attempt = 1; attempt <= 10; attempt += 1) {
    const response = await login("target@example.com", "wrong password");
    assert.equal(response.status, 401, `attempt ${attempt}`);
  }

  const locked = await login("target@example.com", "wrong password");
  assert.equal(locked.status, 429);
  assert.match((await locked.json()).message, /too many attempts/i);

  // Even the right password is held back until the window passes: that is the point.
  assert.equal((await login("target@example.com", "A secure password")).status, 429);

  // Spelling the email differently must not get a fresh allowance.
  assert.equal((await login("  TARGET@example.com ", "wrong password")).status, 429);

  // Another citizen from the same address is unaffected.
  assert.equal((await login("other@example.com", "wrong password")).status, 401);

  // Successful sign-ins are not counted against the account.
  for (let attempt = 0; attempt < 12; attempt += 1) {
    assert.equal((await login("busy@example.com", "A secure password")).status, 200);
  }
});

test("officer login locks one username after 10 wrong passwords", async (t) => {
  const passwordHash = await bcrypt.hash("officer password", 4);
  stub(t, Admin, "findOne", async ({ username }) =>
    username === "officer" || username === "second"
      ? { _id: `admin-${username}`, username, name: "Officer", passwordHash }
      : null
  );
  const base = await startServer(t);
  const login = (username, password) => post(`${base}/login`, { username, password });

  for (let attempt = 1; attempt <= 10; attempt += 1) {
    assert.equal((await login("officer", "wrong password")).status, 401, `attempt ${attempt}`);
  }
  const locked = await login("officer", "officer password");
  assert.equal(locked.status, 429);
  assert.match((await locked.json()).message, /too many attempts/i);

  assert.equal((await login("second", "officer password")).status, 200);
});
