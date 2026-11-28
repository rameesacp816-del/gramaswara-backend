const crypto = require("crypto");
const express = require("express");
const Application = require("../models/Application");
const PaymentAttempt = require("../models/PaymentAttempt");
const Service = require("../models/Service");
const generateApplicationId = require("../utils/generateId");
const { getRazorpayConfig, toPaise, verifyPaymentSignature } = require("../utils/razorpay");

const router = express.Router();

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
    serviceName_en: application.serviceName_en,
    serviceName_ml: application.serviceName_ml,
    status: application.status,
    createdAt: application.createdAt,
    payment: application.payment,
  };
}

router.post("/orders", async (req, res) => {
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
      payment: {
        status: "paid",
        provider: "razorpay",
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

module.exports = router;
