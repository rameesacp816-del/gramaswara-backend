const crypto = require("crypto");
const express = require("express");
const Application = require("../models/Application");
const PaymentAttempt = require("../models/PaymentAttempt");
const Service = require("../models/Service");
const generateApplicationId = require("../utils/generateId");
const { getRazorpayConfig, toPaise, verifyPaymentSignature } = require("../utils/razorpay");
const { requireAdmin } = require("../middleware/auth");
const { optionalCitizen } = require("../middleware/citizenAuth");

const router = express.Router();
const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

function parseDateBoundary(value, inclusiveEnd) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  if (inclusiveEnd) date.setUTCDate(date.getUTCDate() + 1);
  return date;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isValidApplicationPayload(body) {
  return (
    body &&
    typeof body.serviceKey === "string" &&
    body.serviceKey.trim() &&
    body.answers &&
    typeof body.answers === "object" &&
    !Array.isArray(body.answers) &&
    Object.values(body.answers).every((answer) => typeof answer === "string") &&
    (!body.transcript || Array.isArray(body.transcript)) &&
    (!body.transcript ||
      body.transcript.every((entry) =>
        entry &&
        ["ai", "user", "system"].includes(entry.speaker) &&
        typeof entry.text === "string"
      )) &&
    (body.callerPhone === undefined || typeof body.callerPhone === "string") &&
    (!body.language || body.language === "en" || body.language === "ml")
  );
}

function paymentResult(application) {
  return {
    applicationId: application.applicationId,
    serviceKey: application.serviceKey,
    serviceName_en: application.serviceName_en,
    serviceName_ml: application.serviceName_ml,
    answers: application.answers instanceof Map
      ? Object.fromEntries(application.answers.entries())
      : application.answers || {},
    callerPhone: application.callerPhone,
    language: application.language,
    status: application.status,
    createdAt: application.createdAt,
    payment: application.payment,
    governmentVerification: application.governmentVerification,
  };
}

// A signed-in citizen's id is stored on the payment attempt here, so verification
// (which only needs the Razorpay signature) can still link the application to them.
router.post("/orders", optionalCitizen, async (req, res) => {
  try {
    if (!isValidApplicationPayload(req.body)) {
      return res.status(400).json({
        message: "serviceKey and a valid answers object are required.",
      });
    }

    const service = await Service.findOne({ key: req.body.serviceKey });
    if (!service) return res.status(404).json({ message: "Service not found." });
    if (service.isFreeService) {
      return res.status(409).json({
        message: "This service is marked as free and does not require online payment.",
        code: "FREE_SERVICE",
      });
    }

    let amountPaise;
    try {
      amountPaise = toPaise(service.feeTotal);
    } catch {
      return res.status(409).json({
        message: "Online payment requires an officer-configured total fee of at least INR 1 with no more than two decimal places.",
        code: "SERVICE_FEE_NOT_CONFIGURED",
      });
    }

    const razorpay = getRazorpayConfig();
    if (!razorpay) {
      return res.status(503).json({
        message: "Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the backend environment.",
        code: "PAYMENT_NOT_CONFIGURED",
      });
    }

    const order = await razorpay.client.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: `gs_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`,
      notes: { serviceKey: service.key },
    });

    const paymentAttempt = await PaymentAttempt.create({
      orderId: order.id,
      serviceKey: service.key,
      serviceName_en: service.name_en,
      serviceName_ml: service.name_ml,
      amountPaise,
      answers: req.body.answers,
      callerPhone: typeof req.body.callerPhone === "string" ? req.body.callerPhone : "",
      language: req.body.language || "ml",
      transcript: req.body.transcript || [],
      citizen: req.citizen?._id,
    });

    res.status(201).json({
      keyId: razorpay.keyId,
      orderId: order.id,
      amount: paymentAttempt.amountPaise,
      currency: paymentAttempt.currency,
      serviceName_en: paymentAttempt.serviceName_en,
      serviceName_ml: paymentAttempt.serviceName_ml,
    });
  } catch (err) {
    console.error("Failed to create Razorpay order.", {
      code: typeof err.code === "string" ? err.code : undefined,
      status: Number.isInteger(err.statusCode) ? err.statusCode : undefined,
    });
    res.status(502).json({
      message: "Could not start the Razorpay payment. Please try again.",
      code: "PAYMENT_ORDER_FAILED",
    });
  }
});

router.post("/verify", async (req, res) => {
  try {
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
    if (!orderId || !paymentId || !signature) {
      return res.status(400).json({ message: "Razorpay order, payment, and signature are required." });
    }

    const razorpay = getRazorpayConfig();
    if (!razorpay) {
      return res.status(503).json({
        message: "Razorpay is not configured on the backend.",
        code: "PAYMENT_NOT_CONFIGURED",
      });
    }
    if (!verifyPaymentSignature(orderId, paymentId, signature, razorpay.keySecret)) {
      return res.status(400).json({ message: "Razorpay payment signature is invalid." });
    }

    const existingApplication = await Application.findOne({ "payment.orderId": orderId });
    if (existingApplication) {
      if (existingApplication.payment?.paymentId !== paymentId) {
        return res.status(400).json({ message: "Payment does not match the stored application." });
      }
      return res.json(paymentResult(existingApplication));
    }

    const attempt = await PaymentAttempt.findOne({ orderId });
    if (!attempt) {
      return res.status(404).json({
        message: "Payment order was not found. Please start checkout again.",
        code: "PAYMENT_ORDER_NOT_FOUND",
      });
    }

    let payment = await razorpay.client.payments.fetch(paymentId);
    if (
      payment.order_id !== attempt.orderId ||
      payment.amount !== attempt.amountPaise ||
      payment.currency !== attempt.currency
    ) {
      return res.status(400).json({ message: "Payment details do not match the stored order." });
    }
    if (payment.status === "authorized") {
      payment = await razorpay.client.payments.capture(paymentId, attempt.amountPaise, attempt.currency);
    }
    if (payment.status !== "captured") {
      return res.status(409).json({
        message: "Payment has not been captured. No application was submitted.",
        code: "PAYMENT_NOT_CAPTURED",
      });
    }

    const application = await Application.create({
      applicationId: await generateApplicationId(),
      serviceKey: attempt.serviceKey,
      serviceName_en: attempt.serviceName_en,
      serviceName_ml: attempt.serviceName_ml,
      answers: attempt.answers,
      callerPhone: attempt.callerPhone,
      language: attempt.language,
      transcript: attempt.transcript,
      citizen: attempt.citizen,
      payment: {
        status: "paid",
        provider: "razorpay",
        mode: razorpay.keyId.startsWith("rzp_test_")
          ? "test"
          : razorpay.keyId.startsWith("rzp_live_") ? "live" : "unknown",
        orderId: attempt.orderId,
        paymentId,
        amountPaise: attempt.amountPaise,
        currency: attempt.currency,
        paidAt: new Date(),
      },
    });

    await PaymentAttempt.updateOne(
      { _id: attempt._id, application: { $exists: false } },
      {
        $set: { application: application._id, status: "completed" },
        $unset: { answers: 1, callerPhone: 1, transcript: 1 },
      }
    );

    res.status(201).json(paymentResult(application));
  } catch (err) {
    if (err.code === 11000 && req.body?.razorpay_order_id) {
      try {
        const application = await Application.findOne({
          "payment.orderId": req.body.razorpay_order_id,
        });
        if (application) return res.json(paymentResult(application));
      } catch (lookupError) {
        console.error("Could not retrieve the application after duplicate payment verification.", {
          code: typeof lookupError.code === "string" ? lookupError.code : undefined,
        });
      }
    }
    console.error("Failed to verify Razorpay payment.", {
      code: typeof err.code === "string" ? err.code : undefined,
      status: Number.isInteger(err.statusCode) ? err.statusCode : undefined,
    });
    res.status(502).json({
      message: "Could not verify the payment with Razorpay. You can retry verification before starting another checkout.",
      code: "PAYMENT_VERIFICATION_FAILED",
    });
  }
});

router.get("/revenue", requireAdmin, async (req, res) => {
  try {
    const page = req.query.page === undefined ? 1 : Number(req.query.page);
    const limit = req.query.limit === undefined ? DEFAULT_PAGE_SIZE : Number(req.query.limit);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
      return res.status(400).json({ message: "Invalid page or page size." });
    }

    const match = {
      "payment.status": "paid",
      "payment.provider": "razorpay",
    };
    if (req.query.serviceKey !== undefined) {
      if (typeof req.query.serviceKey !== "string") {
        return res.status(400).json({ message: "Invalid service filter." });
      }
      if (req.query.serviceKey) match.serviceKey = req.query.serviceKey;
    }

    const dateRange = {};
    if (req.query.from !== undefined) {
      const from = parseDateBoundary(req.query.from, false);
      if (!from) return res.status(400).json({ message: "Invalid start date." });
      dateRange.$gte = from;
    }
    if (req.query.to !== undefined) {
      const to = parseDateBoundary(req.query.to, true);
      if (!to) return res.status(400).json({ message: "Invalid end date." });
      dateRange.$lt = to;
    }
    if (Object.keys(dateRange).length) match["payment.paidAt"] = dateRange;
    if (dateRange.$gte && dateRange.$lt && dateRange.$gte >= dateRange.$lt) {
      return res.status(400).json({ message: "The start date must not be after the end date." });
    }

    if (req.query.search !== undefined) {
      if (typeof req.query.search !== "string" || req.query.search.length > 100) {
        return res.status(400).json({ message: "Search text must be 100 characters or fewer." });
      }
      const term = req.query.search.trim();
      if (term) {
        const expression = new RegExp(escapeRegex(term), "i");
        match.$or = [
          { applicationId: expression },
          { serviceName_en: expression },
          { serviceName_ml: expression },
          { callerPhone: expression },
          { "payment.paymentId": expression },
          { "payment.orderId": expression },
        ];
      }
    }

    const offset = (page - 1) * limit;
    const [result] = await Application.aggregate([
      { $match: match },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: { $ifNull: ["$payment.mode", "unknown"] },
                amountPaise: { $sum: "$payment.amountPaise" },
                count: { $sum: 1 },
              },
            },
          ],
          transactions: [
            { $sort: { "payment.paidAt": -1, _id: -1 } },
            { $skip: offset },
            { $limit: limit },
            {
              $project: {
                _id: 0,
                applicationId: 1,
                serviceKey: 1,
                serviceName_en: 1,
                serviceName_ml: 1,
                callerPhone: 1,
                payment: {
                  status: "$payment.status",
                  mode: { $ifNull: ["$payment.mode", "unknown"] },
                  orderId: "$payment.orderId",
                  paymentId: "$payment.paymentId",
                  amountPaise: "$payment.amountPaise",
                  currency: "$payment.currency",
                  paidAt: { $ifNull: ["$payment.paidAt", "$createdAt"] },
                },
              },
            },
          ],
        },
      },
    ]);

    const summary = {
      capturedCount: 0,
      totalPaise: 0,
      liveCount: 0,
      livePaise: 0,
      testCount: 0,
      testPaise: 0,
      unclassifiedCount: 0,
      unclassifiedPaise: 0,
    };
    for (const group of result?.summary || []) {
      summary.capturedCount += group.count;
      summary.totalPaise += group.amountPaise;
      if (group._id === "live") {
        summary.liveCount = group.count;
        summary.livePaise = group.amountPaise;
      } else if (group._id === "test") {
        summary.testCount = group.count;
        summary.testPaise = group.amountPaise;
      } else {
        summary.unclassifiedCount += group.count;
        summary.unclassifiedPaise += group.amountPaise;
      }
    }

    res.json({
      transactions: result?.transactions || [],
      summary,
      pagination: {
        page,
        limit,
        total: summary.capturedCount,
        pages: Math.ceil(summary.capturedCount / limit),
      },
    });
  } catch (err) {
    console.error("Failed to load revenue transactions.", {
      code: typeof err.code === "string" ? err.code : undefined,
    });
    res.status(500).json({ message: "Failed to load revenue transactions." });
  }
});

module.exports = router;
