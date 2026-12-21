const assert = require("node:assert/strict");
const test = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const Application = require("../models/Application");
const Citizen = require("../models/Citizen");
const applicationsRoute = require("../routes/applications");
const { isSamePhoneNumber } = require("../utils/citizenAuth");

const SECRET = "local-claim-application-test-secret";
const APPLICATION_OBJECT_ID = "64b0000000000000000000a1";
let citizenCounter = 0;

function mockModel(t, model, name, replacement) {
  const original = model[name];
  model[name] = replacement;
  t.after(() => {
    model[name] = original;
  });
}

// Every test signs in as its own citizen: failed claims are limited per account,
// and the counters live for the whole process.
function signIn(t) {
  citizenCounter += 1;
  const id = `64b00000000000000000${String(citizenCounter).padStart(4, "0")}`;
  mockModel(t, Citizen, "findById", () => ({
    select: async () => ({ _id: id, name: "Test Citizen", isActive: true, sessionVersion: 0 }),
  }));
  const token = jwt.sign({ id, role: "citizen", sessionVersion: 0 }, SECRET);
  return { id, cookie: `gramaswara_citizen=${token}` };
}

async function startServer(t) {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = SECRET;
  const app = express();
  app.use(express.json());
  app.use("/api/applications", applicationsRoute);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });
  return `http://127.0.0.1:${server.address().port}/api/applications`;
}

function claim(origin, cookie, body) {
  return fetch(`${origin}/claim`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });
}

const storedApplication = (overrides = {}) => ({
  _id: APPLICATION_OBJECT_ID,
  applicationId: "GS-2026-000007",
  serviceName_en: "Income Certificate",
  serviceName_ml: "വരുമാന സർട്ടിഫിക്കറ്റ്",
  status: "Verified",
  remarks: "Collect from the office.",
  callerPhone: "98765 43210",
  payment: { status: "not_required", amountPaise: 0, currency: "INR" },
  createdAt: new Date("2026-03-01T10:00:00.000Z"),
  updatedAt: new Date("2026-03-02T10:00:00.000Z"),
  ...overrides,
});

// Replaces the two database calls the route makes and records what it asked for.
function mockDatabase(t, { found, claimed = found } = {}) {
  const calls = { findFilter: null, updates: [] };
  mockModel(t, Application, "findOne", (filter) => {
    calls.findFilter = filter;
    return { select: async () => found ?? null };
  });
  mockModel(t, Application, "findOneAndUpdate", (filter, update, options) => {
    calls.updates.push({ filter, update, options });
    return { select: async () => claimed ?? null };
  });
  return calls;
}

test("phone numbers match however they were typed, and short or different ones never do", () => {
  assert.equal(isSamePhoneNumber("98765 43210", "+91 98765 43210"), true);
  assert.equal(isSamePhoneNumber("9876543210", "098765-43210"), true);
  assert.equal(isSamePhoneNumber("+919876543210", "91 9876543210"), true);
  assert.equal(isSamePhoneNumber("98765 43210", "98765 43211"), false);
  // A number the voice assistant mis-heard (a digit short) still matches itself.
  assert.equal(isSamePhoneNumber("9876 5432", "98765432"), true);
  assert.equal(isSamePhoneNumber("9876 5432", "9876543210"), false);
  // Too short to be evidence of anything.
  assert.equal(isSamePhoneNumber("1234567", "1234567"), false);
  for (const empty of [undefined, null, "", "   "]) {
    assert.equal(isSamePhoneNumber(empty, empty), false);
    assert.equal(isSamePhoneNumber("9876543210", empty), false);
  }
});

test("adding an application requires a signed-in citizen and well-formed input", async (t) => {
  const origin = await startServer(t);
  const database = mockDatabase(t, { found: storedApplication() });
  const { cookie } = signIn(t);

  const body = { applicationId: "GS-2026-000007", mobileNumber: "9876543210" };
  assert.equal((await claim(origin, null, body)).status, 401);
  assert.equal((await claim(origin, "gramaswara_citizen=not-a-token", body)).status, 401);

  for (const bad of [
    {},
    { applicationId: "GS-2026-000007" },
    { applicationId: { $ne: null }, mobileNumber: "9876543210" },
    { applicationId: "GS-2026-000007", mobileNumber: { $ne: null } },
    { applicationId: "   ", mobileNumber: "9876543210" },
    { applicationId: "G".repeat(500), mobileNumber: "9876543210" },
  ]) {
    assert.equal((await claim(origin, cookie, bad)).status, 400, JSON.stringify(bad).slice(0, 60));
  }
  assert.equal(database.findFilter, null, "the database must not be queried for any of these");
});

test("a matching unowned application is added to the account and only safe details come back", async (t) => {
  const origin = await startServer(t);
  const { id, cookie } = signIn(t);
  const database = mockDatabase(t, {
    found: storedApplication(),
    claimed: storedApplication({
      citizen: id,
      answers: { full_name: "Private answer" },
      transcript: [{ speaker: "user", text: "private" }],
    }),
  });

  const response = await claim(origin, cookie, {
    applicationId: "  gs-2026-000007 ",
    mobileNumber: "+91 98765 43210",
  });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(database.findFilter, { applicationId: "GS-2026-000007" });
  assert.equal(database.updates.length, 1);
  // The unowned check is part of the update, so a simultaneous claim cannot win twice.
  assert.deepEqual(database.updates[0].filter, { _id: APPLICATION_OBJECT_ID, citizen: null });
  assert.deepEqual(database.updates[0].update, { $set: { citizen: id } });
  // "Last updated" must not change just because the application was added to an account.
  assert.equal(database.updates[0].options.timestamps, false);

  assert.equal(result.application.applicationId, "GS-2026-000007");
  assert.equal(result.application.status, "Verified");
  const serialized = JSON.stringify(result);
  for (const secret of ["98765", "Private answer", "transcript", "answers", "callerPhone", id]) {
    assert.equal(serialized.includes(secret), false, `${secret} must not be exposed`);
  }
});

test("every kind of failure gets the same answer and changes nothing", async (t) => {
  const origin = await startServer(t);
  const { cookie } = signIn(t);
  const otherCitizen = "64b00000000000000000ffff";

  const scenarios = [
    ["unknown application ID", { found: null }, "9876543210"],
    ["wrong mobile number", { found: storedApplication() }, "9876543211"],
    ["application filed without a phone number", { found: storedApplication({ callerPhone: "" }) }, "9876543210"],
    ["application already owned by someone else, right phone", { found: storedApplication({ citizen: otherCitizen }) }, "9876543210"],
    ["another account won the race", { found: storedApplication(), claimed: null }, "9876543210"],
  ];

  const bodies = new Set();
  for (const [name, setup, mobileNumber] of scenarios) {
    const database = mockDatabase(t, setup);
    const response = await claim(origin, cookie, { applicationId: "GS-2026-000007", mobileNumber });
    assert.equal(response.status, 404, name);
    bodies.add(await response.text());

    const reachedUpdate = name === "another account won the race";
    assert.equal(database.updates.length, reachedUpdate ? 1 : 0, `${name}: update calls`);
  }
  assert.equal(bodies.size, 1, "all failures must be indistinguishable");
  assert.match([...bodies][0], /could not match/i);
});

test("an application already on this account is reported as added, without changing it", async (t) => {
  const origin = await startServer(t);
  const { id, cookie } = signIn(t);
  const database = mockDatabase(t, { found: storedApplication({ citizen: id }) });

  const response = await claim(origin, cookie, { applicationId: "GS-2026-000007", mobileNumber: "9876543210" });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.alreadyAdded, true);
  assert.equal(result.application.applicationId, "GS-2026-000007");
  assert.equal(database.updates.length, 0);
});

test("a number the voice assistant mis-heard can still be claimed by typing it back exactly", async (t) => {
  const origin = await startServer(t);
  const { cookie } = signIn(t);
  mockDatabase(t, { found: storedApplication({ callerPhone: "9876 5432" }) });

  const exact = await claim(origin, cookie, { applicationId: "GS-2026-000007", mobileNumber: "98765432" });
  assert.equal(exact.status, 200);

  const wrong = await claim(origin, cookie, { applicationId: "GS-2026-000007", mobileNumber: "98765433" });
  assert.equal(wrong.status, 404);
});

test("guessing is limited per account, while successful additions never count", async (t) => {
  const origin = await startServer(t);
  const { cookie } = signIn(t);

  // Twelve genuine additions in a row are fine.
  mockDatabase(t, { found: storedApplication() });
  for (let index = 0; index < 12; index += 1) {
    const response = await claim(origin, cookie, { applicationId: "GS-2026-000007", mobileNumber: "9876543210" });
    assert.equal(response.status, 200, `addition ${index + 1}`);
  }

  // Ten wrong guesses use up the allowance...
  mockDatabase(t, { found: storedApplication() });
  for (let guess = 1; guess <= 10; guess += 1) {
    const response = await claim(origin, cookie, { applicationId: "GS-2026-000007", mobileNumber: `98765000${String(guess).padStart(2, "0")}` });
    assert.equal(response.status, 404, `guess ${guess}`);
  }

  // ...after which even the right number is refused until the window passes.
  const locked = await claim(origin, cookie, { applicationId: "GS-2026-000007", mobileNumber: "9876543210" });
  assert.equal(locked.status, 429);
  assert.match((await locked.json()).message, /too many attempts/i);

  // Another account is unaffected.
  const other = signIn(t);
  const fresh = await claim(origin, other.cookie, { applicationId: "GS-2026-000007", mobileNumber: "9876543210" });
  assert.equal(fresh.status, 200);
});
