const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const test = require("node:test");
const { toPaise, verifyPaymentSignature, getRazorpayConfig } = require("../utils/razorpay");

test("converts configured INR fees to paise without rounding invalid values", () => {
  assert.equal(toPaise(18), 1800);
  assert.equal(toPaise(25.25), 2525);
  assert.throws(() => toPaise(0));
  assert.throws(() => toPaise(0.99));
  assert.throws(() => toPaise(-1));
  assert.throws(() => toPaise(1.001));
});

test("verifies Razorpay HMAC signatures and rejects tampering", () => {
  const secret = "local-test-secret";
  const orderId = "order_test_123";
  const paymentId = "pay_test_456";
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  assert.equal(verifyPaymentSignature(orderId, paymentId, signature, secret), true);
  assert.equal(verifyPaymentSignature(orderId, paymentId, `${signature.slice(0, -1)}0`, secret), false);
  assert.equal(verifyPaymentSignature(orderId, paymentId, "not-a-signature", secret), false);
});

test("does not construct Razorpay without both backend credentials", () => {
  const originalKeyId = process.env.RAZORPAY_KEY_ID;
  const originalKeySecret = process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;

  try {
    assert.equal(getRazorpayConfig(), null);
  } finally {
    if (originalKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = originalKeyId;
    if (originalKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = originalKeySecret;
  }
});

test("paid applications cannot bypass verified checkout", async (t) => {
  const express = require("express");
  const Application = require("../models/Application");
  const PaymentAttempt = require("../models/PaymentAttempt");
  const Service = require("../models/Service");
  const applicationsRoute = require("../routes/applications");
  const paymentsRoute = require("../routes/payments");
  const originals = {
    serviceFindOne: Service.findOne,
    countDocuments: Application.countDocuments,
    applicationFindOne: Application.findOne,
    applicationCreate: Application.create,
    paymentAttemptCreate: PaymentAttempt.create,
  };
  let createdApplication;
  let serviceRecord = {
    key: "paid_service",
    name_en: "Paid service",
    name_ml: "പണമടച്ച സേവനം",
    isFreeService: false,
  };

  Service.findOne = async () => serviceRecord;
  Application.countDocuments = async () => 0;
  Application.findOne = async () => null;
  Application.create = async (data) => {
    createdApplication = data;
    return { ...data, status: "Pending Verification", createdAt: new Date() };
  };
  PaymentAttempt.create = async () => {
    throw new Error("Order creation should not run without payment credentials.");
  };

  const app = express();
  app.use(express.json());
  app.use("/api/applications", applicationsRoute);
  app.use("/api/payments", paymentsRoute);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const originalKeyId = process.env.RAZORPAY_KEY_ID;
  const originalKeySecret = process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    Service.findOne = originals.serviceFindOne;
    Application.countDocuments = originals.countDocuments;
    Application.findOne = originals.applicationFindOne;
    Application.create = originals.applicationCreate;
    PaymentAttempt.create = originals.paymentAttemptCreate;
    if (originalKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = originalKeyId;
    if (originalKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = originalKeySecret;
  });

  const origin = `http://127.0.0.1:${server.address().port}`;
  const paidResponse = await fetch(`${origin}/api/applications`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ serviceKey: "paid_service", answers: { applicant: "Test" } }),
  });
  const paidResult = await paidResponse.json();

  assert.equal(paidResponse.status, 402);
  assert.equal(paidResult.code, "PAYMENT_REQUIRED");
  assert.equal(createdApplication, undefined);

  serviceRecord = { ...serviceRecord, isFreeService: true };
  const freeResponse = await fetch(`${origin}/api/applications`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ serviceKey: "paid_service", answers: { applicant: "Test" } }),
  });
  const freeResult = await freeResponse.json();
  assert.equal(freeResponse.status, 201);
  assert.equal(freeResult.payment.status, "not_required");

  serviceRecord = { ...serviceRecord, isFreeService: false, feeTotal: 40 };
  const orderResponse = await fetch(`${origin}/api/payments/orders`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ serviceKey: "paid_service", answers: { applicant: "Test" } }),
  });
  const orderResult = await orderResponse.json();
  assert.equal(orderResponse.status, 503);
  assert.equal(orderResult.code, "PAYMENT_NOT_CONFIGURED");
});

test("revenue transactions require an officer token and separate live, test, and unclassified totals", async (t) => {
  const express = require("express");
  const jwt = require("jsonwebtoken");
  const Application = require("../models/Application");
  const paymentsRoute = require("../routes/payments");
  const originalAggregate = Application.aggregate;
  const originalJwtSecret = process.env.JWT_SECRET;
  const secret = "local-revenue-test-secret";
  let pipeline;

  process.env.JWT_SECRET = secret;
  Application.aggregate = async (value) => {
    pipeline = value;
    return [{
      summary: [
        { _id: "live", amountPaise: 2500, count: 1 },
        { _id: "test", amountPaise: 1800, count: 2 },
        { _id: "unknown", amountPaise: 500, count: 1 },
      ],
      transactions: [{
        applicationId: "GS-2026-000001",
        serviceKey: "residence_certificate",
        serviceName_en: "Residence Certificate",
        callerPhone: "9999999999",
        payment: {
          mode: "test",
          amountPaise: 1800,
          paymentId: "pay_test_1",
          orderId: "order_test_1",
          paidAt: new Date("2026-01-10T10:00:00.000Z"),
        },
      }],
    }];
  };

  const app = express();
  app.use("/api/payments", paymentsRoute);
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    Application.aggregate = originalAggregate;
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  });

  const origin = `http://127.0.0.1:${server.address().port}/api/payments/revenue`;
  const unauthorized = await fetch(origin);
  assert.equal(unauthorized.status, 401);

  const token = jwt.sign({ role: "admin" }, secret);
  const response = await fetch(
    `${origin}?page=2&limit=1&serviceKey=residence_certificate&from=2026-01-01&to=2026-01-31&search=GS-2026`,
    { headers: { authorization: `Bearer ${token}` } }
  );
  const result = await response.json();

  assert.equal(response.status, 200);
  assert.equal(result.summary.livePaise, 2500);
  assert.equal(result.summary.testPaise, 1800);
  assert.equal(result.summary.unclassifiedPaise, 500);
  assert.equal(result.summary.capturedCount, 4);
  assert.equal(result.transactions[0].payment.mode, "test");
  assert.equal(result.pagination.page, 2);
  assert.equal(result.pagination.total, 4);

  const match = pipeline[0].$match;
  assert.equal(match["payment.status"], "paid");
  assert.equal(match["payment.provider"], "razorpay");
  assert.equal(match.serviceKey, "residence_certificate");
  assert.equal(match["payment.paidAt"].$gte.toISOString(), "2026-01-01T00:00:00.000Z");
  assert.equal(match["payment.paidAt"].$lt.toISOString(), "2026-02-01T00:00:00.000Z");
  assert.equal(match.$or[0].applicationId.source, "GS-2026");
  assert.deepEqual(pipeline[1].$facet.transactions.slice(0, 3), [
    { $sort: { "payment.paidAt": -1, _id: -1 } },
    { $skip: 1 },
    { $limit: 1 },
  ]);
});
