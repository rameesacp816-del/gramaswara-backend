const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const test = require("node:test");
const jwt = require("jsonwebtoken");

// Each test file runs in its own process, so replacing the Razorpay client here
// cannot affect other tests. It must happen before the payments route is loaded.
const razorpayModulePath = require.resolve("../utils/razorpay");
const realRazorpay = require(razorpayModulePath);
const KEY_SECRET = "local-test-key-secret";
const fakeRazorpayClient = {
  orders: { create: async () => ({ id: "order_mine_1" }) },
  payments: {
    fetch: async () => ({ order_id: "order_mine_1", amount: 4000, currency: "INR", status: "captured" }),
  },
};
require.cache[razorpayModulePath].exports = {
  ...realRazorpay,
  getRazorpayConfig: () => ({ keyId: "rzp_test_local", keySecret: KEY_SECRET, client: fakeRazorpayClient }),
};

const express = require("express");
const Application = require("../models/Application");
const Citizen = require("../models/Citizen");
const PaymentAttempt = require("../models/PaymentAttempt");
const Service = require("../models/Service");
const applicationsRoute = require("../routes/applications");
const paymentsRoute = require("../routes/payments");

const SECRET = "local-my-applications-test-secret";
const CITIZEN_ID = "64b000000000000000000001";

function sessionCookie(overrides = {}) {
  const token = jwt.sign({ id: CITIZEN_ID, role: "citizen", sessionVersion: 0, ...overrides }, SECRET);
  return `gramaswara_citizen=${token}`;
}

async function startServer(t) {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = SECRET;

  const app = express();
  app.use(express.json());
  app.use("/api/applications", applicationsRoute);
  app.use("/api/payments", paymentsRoute);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));

  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });
  return `http://127.0.0.1:${server.address().port}/api`;
}

function mockModel(t, model, name, replacement) {
  const original = model[name];
  model[name] = replacement;
  t.after(() => {
    model[name] = original;
  });
}

function mockCitizenLookup(t, citizen) {
  mockModel(t, Citizen, "findById", () => ({ select: async () => citizen }));
}

const activeCitizen = () => ({ _id: CITIZEN_ID, name: "Test Citizen", isActive: true, sessionVersion: 0 });

test("my applications requires a valid, active citizen session", async (t) => {
  const origin = await startServer(t);
  mockModel(t, Application, "find", () => {
    throw new Error("Applications must not be queried without a valid session.");
  });

  assert.equal((await fetch(`${origin}/applications/mine`)).status, 401);

  // Same secret but not a citizen token (for example an officer token).
  const officerToken = jwt.sign({ id: "officer-1", role: "admin" }, SECRET);
  const officerResponse = await fetch(`${origin}/applications/mine`, {
    headers: { cookie: `gramaswara_citizen=${officerToken}` },
  });
  assert.equal(officerResponse.status, 401);

  const garbage = await fetch(`${origin}/applications/mine`, {
    headers: { cookie: "gramaswara_citizen=not-a-token" },
  });
  assert.equal(garbage.status, 401);

  mockCitizenLookup(t, { ...activeCitizen(), isActive: false });
  const suspended = await fetch(`${origin}/applications/mine`, { headers: { cookie: sessionCookie() } });
  assert.equal(suspended.status, 401);

  mockCitizenLookup(t, { ...activeCitizen(), sessionVersion: 1 });
  const signedOut = await fetch(`${origin}/applications/mine`, { headers: { cookie: sessionCookie() } });
  assert.equal(signedOut.status, 401);
});

test("my applications returns only the signed-in citizen's applications without private details", async (t) => {
  const origin = await startServer(t);
  mockCitizenLookup(t, activeCitizen());

  let filter;
  let limit;
  mockModel(t, Application, "find", (value) => {
    filter = value;
    const query = {
      select() { return this; },
      sort() { return this; },
      limit(value) { limit = value; return this; },
      lean: async () => [
        {
          _id: "64b0000000000000000000a1",
          applicationId: "GS-2026-000002",
          serviceName_en: "Income Certificate",
          serviceName_ml: "വരുമാന സർട്ടിഫിക്കറ്റ്",
          status: "Verified",
          remarks: "Collect from the office.",
          answers: { full_name: "Private answer" },
          transcript: [{ speaker: "user", text: "private" }],
          payment: {
            status: "paid",
            amountPaise: 4000,
            currency: "INR",
            orderId: "order_secret",
            paymentId: "pay_secret",
          },
          createdAt: new Date("2026-03-02T10:00:00.000Z"),
          updatedAt: new Date("2026-03-03T10:00:00.000Z"),
        },
        {
          applicationId: "GS-2026-000001",
          serviceName_en: "Complaint Registration",
          serviceName_ml: "പരാതി രജിസ്ട്രേഷൻ",
          status: "Pending Verification",
          remarks: "",
          createdAt: new Date("2026-03-01T10:00:00.000Z"),
          updatedAt: new Date("2026-03-01T10:00:00.000Z"),
        },
      ],
    };
    return query;
  });

  const response = await fetch(`${origin}/applications/mine`, { headers: { cookie: sessionCookie() } });
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(filter, { citizen: CITIZEN_ID });
  assert.equal(limit, 100);
  assert.equal(result.applications.length, 2);
  assert.equal(result.applications[0].applicationId, "GS-2026-000002");
  assert.equal(result.applications[0].status, "Verified");
  assert.deepEqual(result.applications[0].payment, { status: "paid", amountPaise: 4000, currency: "INR" });
  assert.equal(result.applications[1].payment, null);

  const serialized = JSON.stringify(result);
  for (const secret of ["Private answer", "order_secret", "pay_secret", "transcript", "answers"]) {
    assert.equal(serialized.includes(secret), false, `${secret} must not be exposed`);
  }
});

test("free applications are linked to the signed-in citizen, and left unlinked for guests", async (t) => {
  const origin = await startServer(t);
  mockCitizenLookup(t, activeCitizen());
  mockModel(t, Service, "findOne", async () => ({
    key: "free_service",
    name_en: "Free service",
    name_ml: "സൗജന്യ സേവനം",
    isFreeService: true,
  }));
  mockModel(t, Application, "countDocuments", async () => 0);
  mockModel(t, Application, "findOne", async () => null);
  const created = [];
  mockModel(t, Application, "create", async (data) => {
    created.push(data);
    return { ...data, status: "Pending Verification", createdAt: new Date() };
  });

  const submit = (headers = {}) =>
    fetch(`${origin}/applications`, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify({ serviceKey: "free_service", answers: { full_name: "Test" } }),
    });

  assert.equal((await submit({ cookie: sessionCookie() })).status, 201);
  assert.equal(created[0].citizen, CITIZEN_ID);

  assert.equal((await submit()).status, 201);
  assert.equal(created[1].citizen, undefined);

  // An invalid session must not block a guest submission.
  assert.equal((await submit({ cookie: "gramaswara_citizen=not-a-token" })).status, 201);
  assert.equal(created[2].citizen, undefined);
});

test("paid applications keep the citizen from checkout, even though verification sends no session", async (t) => {
  const origin = await startServer(t);
  mockCitizenLookup(t, activeCitizen());
  mockModel(t, Service, "findOne", async () => ({
    key: "paid_service",
    name_en: "Paid service",
    name_ml: "പണമടച്ച സേവനം",
    isFreeService: false,
    feeTotal: 40,
  }));
  mockModel(t, Application, "countDocuments", async () => 0);
  mockModel(t, Application, "findOne", async () => null);

  let attempt;
  mockModel(t, PaymentAttempt, "create", async (data) => {
    attempt = { currency: "INR", ...data };
    return attempt;
  });
  mockModel(t, PaymentAttempt, "findOne", async () => attempt);
  mockModel(t, PaymentAttempt, "updateOne", async () => ({ modifiedCount: 1 }));
  let createdApplication;
  mockModel(t, Application, "create", async (data) => {
    createdApplication = data;
    return { ...data, status: "Pending Verification", createdAt: new Date() };
  });

  const orderResponse = await fetch(`${origin}/payments/orders`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: sessionCookie() },
    body: JSON.stringify({ serviceKey: "paid_service", answers: { full_name: "Test" } }),
  });
  assert.equal(orderResponse.status, 201);
  assert.equal(attempt.citizen, CITIZEN_ID);

  const signature = crypto
    .createHmac("sha256", KEY_SECRET)
    .update("order_mine_1|pay_mine_1")
    .digest("hex");
  // No cookie on this request: the link must come from the stored payment attempt.
  const verifyResponse = await fetch(`${origin}/payments/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      razorpay_order_id: "order_mine_1",
      razorpay_payment_id: "pay_mine_1",
      razorpay_signature: signature,
    }),
  });
  assert.equal(verifyResponse.status, 201);
  assert.equal(createdApplication.citizen, CITIZEN_ID);
  assert.equal(createdApplication.payment.status, "paid");
});
