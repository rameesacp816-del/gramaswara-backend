const assert = require("node:assert/strict");
const test = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const Application = require("../models/Application");
const Citizen = require("../models/Citizen");
const applicationsRoute = require("../routes/applications");

const SECRET = "local-government-verification-test-secret";
const APPLICATION_ID = "64b0000000000000000000a1";
const CITIZEN_ID = "64b000000000000000000001";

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

function mockModel(t, model, name, replacement) {
  const original = model[name];
  model[name] = replacement;
  t.after(() => {
    model[name] = original;
  });
}

const officerHeaders = (claims = {}) => ({
  "content-type": "application/json",
  authorization: `Bearer ${jwt.sign({ id: "officer-1", username: "vo", name: "Village Officer", role: "admin", ...claims }, SECRET)}`,
});

test("every new application starts as pending government verification", () => {
  const application = new Application({
    applicationId: "GS-2026-000001",
    serviceKey: "income_certificate",
    serviceName_en: "Income Certificate",
    serviceName_ml: "വരുമാന സർട്ടിഫിക്കറ്റ്",
  });
  assert.equal(application.governmentVerification.status, "Pending");
  assert.equal(application.governmentVerification.note, "");
  assert.equal(application.governmentVerification.updatedAt, undefined);
  assert.equal(application.validateSync(), undefined);

  application.governmentVerification.status = "Approved";
  assert.ok(application.validateSync()?.errors["governmentVerification.status"], "unknown outcomes are rejected");
});

test("officers record the outcome, with who and when; bad input changes nothing", async (t) => {
  const url = `${await startServer(t)}/${APPLICATION_ID}/government-verification`;
  const calls = [];
  mockModel(t, Application, "findByIdAndUpdate", async (id, update, options) => {
    calls.push({ id, update, options });
    return { _id: id, governmentVerification: update.$set };
  });

  const before = Date.now();
  const response = await fetch(url, {
    method: "PATCH",
    headers: officerHeaders(),
    body: JSON.stringify({ status: "Verified", note: "  Checked against village records.  " }),
  });
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
  const { id, update, options } = calls[0];
  assert.equal(id, APPLICATION_ID);
  assert.equal(update.$set["governmentVerification.status"], "Verified");
  assert.equal(update.$set["governmentVerification.note"], "Checked against village records.");
  assert.equal(update.$set["governmentVerification.updatedBy"], "Village Officer");
  assert.ok(update.$set["governmentVerification.updatedAt"].getTime() >= before);
  assert.equal(options.runValidators, true);
  // The main application status is a separate thing and is never touched here.
  assert.equal(Object.keys(update.$set).some((key) => !key.startsWith("governmentVerification.")), false);

  // Leaving the note out keeps the note already saved.
  await fetch(url, { method: "PATCH", headers: officerHeaders(), body: JSON.stringify({ status: "Not Verified" }) });
  assert.equal("governmentVerification.note" in calls[1].update.$set, false);

  const bad = [
    [{ status: "Approved" }, 400],
    [{}, 400],
    [{ status: "Verified", note: 42 }, 400],
    [{ status: "Verified", note: "x".repeat(501) }, 400],
  ];
  for (const [body, expected] of bad) {
    const res = await fetch(url, { method: "PATCH", headers: officerHeaders(), body: JSON.stringify(body) });
    assert.equal(res.status, expected, JSON.stringify(body));
  }
  const badId = await fetch(`${await startServer(t)}/not-an-id/government-verification`, {
    method: "PATCH", headers: officerHeaders(), body: JSON.stringify({ status: "Verified" }),
  });
  assert.equal(badId.status, 404);
  assert.equal(calls.length, 2, "rejected requests never reach the database");
});

test("only officers can change government verification", async (t) => {
  const url = `${await startServer(t)}/${APPLICATION_ID}/government-verification`;
  mockModel(t, Application, "findByIdAndUpdate", async () => {
    throw new Error("must not be called");
  });
  const body = JSON.stringify({ status: "Verified" });
  const noToken = await fetch(url, { method: "PATCH", headers: { "content-type": "application/json" }, body });
  assert.equal(noToken.status, 401);
  const citizenToken = jwt.sign({ id: CITIZEN_ID, role: "citizen", sessionVersion: 0 }, SECRET);
  const asCitizen = await fetch(url, {
    method: "PATCH",
    headers: { "content-type": "application/json", authorization: `Bearer ${citizenToken}`, cookie: `gramaswara_citizen=${citizenToken}` },
    body,
  });
  assert.equal(asCitizen.status, 401);
});

test("applicants see the outcome and date, never the officer's note or name; old applications read as pending", async (t) => {
  const base = await startServer(t);
  mockModel(t, Citizen, "findById", () => ({
    select: async () => ({ _id: CITIZEN_ID, name: "Test Citizen", isActive: true, sessionVersion: 0 }),
  }));
  const verifiedAt = new Date("2026-03-04T10:00:00.000Z");
  mockModel(t, Application, "find", () => ({
    select() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean: async () => [
      {
        applicationId: "GS-2026-000002",
        status: "Under Processing",
        governmentVerification: { status: "Verified", note: "Internal note", updatedBy: "Village Officer", updatedAt: verifiedAt },
      },
      { applicationId: "GS-2026-000001", status: "Pending Verification" }, // saved before the field existed
    ],
  }));
  const cookie = `gramaswara_citizen=${jwt.sign({ id: CITIZEN_ID, role: "citizen", sessionVersion: 0 }, SECRET)}`;
  const response = await fetch(`${base}/mine`, { headers: { cookie } });
  assert.equal(response.status, 200);
  const { applications } = await response.json();
  assert.deepEqual(applications[0].governmentVerification, { status: "Verified", updatedAt: verifiedAt.toISOString() });
  assert.deepEqual(applications[1].governmentVerification, { status: "Pending", updatedAt: null });
  assert.equal(JSON.stringify(applications).includes("Internal note"), false);
  assert.equal(JSON.stringify(applications).includes("Village Officer"), false);
});
