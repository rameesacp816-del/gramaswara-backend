const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const test = require("node:test");
const Citizen = require("../models/Citizen");

test("citizen accounts are active by default", () => {
  const citizen = new Citizen({
    name: "Test Citizen",
    email: "citizen@example.com",
    mobileNumber: "+919876543210",
    passwordHash: "hashed-password",
  });

  assert.equal(citizen.isActive, true);
});

test("officers can search, edit, and suspend citizen accounts using admin authorization", async (t) => {
  const originalFind = Citizen.find;
  const originalCountDocuments = Citizen.countDocuments;
  const originalFindById = Citizen.findById;
  const originalJwtSecret = process.env.JWT_SECRET;
  const secret = "local-citizen-management-test-secret";
  const citizen = {
    _id: "64b000000000000000000001",
    name: "Test Citizen",
    email: "citizen@example.com",
    mobileNumber: "+919876543210",
    isActive: true,
    sessionVersion: 0,
    passwordHash: "must-not-be-returned",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    async save() {
      this.updatedAt = new Date();
    },
  };
  let listFilter;

  process.env.JWT_SECRET = secret;
  Citizen.find = (filter) => {
    listFilter = filter;
    const query = {
      select() { return this; },
      sort() { return this; },
      skip() { return this; },
      limit() { return this; },
      lean: async () => [citizen],
    };
    return query;
  };
  Citizen.countDocuments = async () => 1;
  Citizen.findById = async (id) => id === citizen._id ? citizen : null;

  const express = require("express");
  const citizensRoute = require("../routes/citizens");
  const app = express();
  app.use(express.json());
  app.use("/api/citizens", citizensRoute);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve()))
    );
    Citizen.find = originalFind;
    Citizen.countDocuments = originalCountDocuments;
    Citizen.findById = originalFindById;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  });

  const origin = `http://127.0.0.1:${server.address().port}/api/citizens`;
  const unauthorizedResponse = await fetch(origin);
  assert.equal(unauthorizedResponse.status, 401);

  const token = jwt.sign({ id: "officer-1", role: "admin" }, secret);
  const headers = {
    authorization: `Bearer ${token}`,
    "content-type": "application/json",
  };
  const listResponse = await fetch(`${origin}?page=1&limit=10&search=.`, { headers });
  const listResult = await listResponse.json();
  assert.equal(listResponse.status, 200);
  assert.equal(listResult.citizens.length, 1);
  assert.equal(listResult.citizens[0].email, citizen.email);
  assert.equal("passwordHash" in listResult.citizens[0], false);
  assert.equal(listResult.pagination.total, 1);
  assert.equal(listFilter.$or[0].name.test("."), true);
  assert.equal(listFilter.$or[0].name.test("Test Citizen"), false);

  const malformedSearchResponse = await fetch(`${origin}?search=one&search=two`, { headers });
  assert.equal(malformedSearchResponse.status, 400);

  const invalidProfileResponse = await fetch(`${origin}/${citizen._id}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ name: "x" }),
  });
  assert.equal(invalidProfileResponse.status, 400);

  const updateResponse = await fetch(`${origin}/${citizen._id}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({
      name: " Updated Citizen ",
      email: " UPDATED@example.com ",
      mobileNumber: "+91 (90000) 11111",
    }),
  });
  const updateResult = await updateResponse.json();
  assert.equal(updateResponse.status, 200);
  assert.equal(updateResult.citizen.name, "Updated Citizen");
  assert.equal(updateResult.citizen.email, "updated@example.com");
  assert.equal(updateResult.citizen.mobileNumber, "+919000011111");

  const suspendResponse = await fetch(`${origin}/${citizen._id}/status`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ isActive: false }),
  });
  const suspendResult = await suspendResponse.json();
  assert.equal(suspendResponse.status, 200);
  assert.equal(suspendResult.citizen.isActive, false);
  assert.equal(citizen.sessionVersion, 1);

  const reactivateResponse = await fetch(`${origin}/${citizen._id}/status`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ isActive: true }),
  });
  assert.equal(reactivateResponse.status, 200);
  assert.equal(citizen.isActive, true);
  assert.equal(citizen.sessionVersion, 1);
});
