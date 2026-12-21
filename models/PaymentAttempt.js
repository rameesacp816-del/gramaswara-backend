const mongoose = require("mongoose");

const TranscriptEntrySchema = new mongoose.Schema(
  {
    speaker: { type: String, enum: ["ai", "user", "system"], required: true },
    text: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const PaymentAttemptSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true },
    serviceKey: { type: String, required: true },
    serviceName_en: { type: String, required: true },
    serviceName_ml: { type: String, required: true },
    amountPaise: { type: Number, required: true, min: 1 },
    currency: { type: String, required: true, default: "INR" },
    answers: { type: Map, of: String, default: {} },
    callerPhone: { type: String, default: "" },
    language: { type: String, enum: ["en", "ml"], default: "ml" },
    transcript: { type: [TranscriptEntrySchema], default: [] },
    status: { type: String, enum: ["pending", "completed"], default: "pending" },
    application: { type: mongoose.Schema.Types.ObjectId, ref: "Application" },
    // The signed-in citizen who started checkout, copied onto the application after payment.
    citizen: { type: mongoose.Schema.Types.ObjectId, ref: "Citizen" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("PaymentAttempt", PaymentAttemptSchema);
