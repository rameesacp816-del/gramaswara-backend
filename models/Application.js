const mongoose = require("mongoose");
const {
  DEFAULT_GOVERNMENT_VERIFICATION_STATUS,
  GOVERNMENT_VERIFICATION_STATUSES,
  MAX_GOVERNMENT_VERIFICATION_NOTE_LENGTH,
} = require("../utils/governmentVerification");

const TranscriptEntrySchema = new mongoose.Schema(
  {
    speaker: { type: String, enum: ["ai", "user", "system"], required: true },
    text: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const PaymentSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ["paid", "not_required"], required: true },
    provider: { type: String, enum: ["razorpay"] },
    mode: { type: String, enum: ["test", "live", "unknown"], default: "unknown" },
    orderId: { type: String },
    paymentId: { type: String },
    amountPaise: { type: Number, min: 0, required: true },
    currency: { type: String, default: "INR" },
    paidAt: { type: Date },
  },
  { _id: false }
);

const GovernmentVerificationSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: GOVERNMENT_VERIFICATION_STATUSES,
      default: DEFAULT_GOVERNMENT_VERIFICATION_STATUS,
      required: true,
    },
    note: { type: String, default: "", maxlength: MAX_GOVERNMENT_VERIFICATION_NOTE_LENGTH },
    updatedAt: { type: Date },
    updatedBy: { type: String }, // the officer's display name
  },
  { _id: false }
);

const ApplicationSchema = new mongoose.Schema(
  {
    applicationId: { type: String, required: true, unique: true }, // e.g. GS-2026-000123
    serviceKey: { type: String, required: true },
    serviceName_en: { type: String, required: true },
    serviceName_ml: { type: String, required: true },
    answers: { type: Map, of: String, default: {} },
    callerPhone: { type: String },
    language: { type: String, enum: ["en", "ml"], default: "ml" },
    transcript: [TranscriptEntrySchema],
    status: {
      type: String,
      enum: [
        "Pending Verification",
        "Verified",
        "Under Processing",
        "Documents Required",
        "Approved",
        "Rejected",
        "Completed",
        "Submitted",
      ],
      default: "Pending Verification",
    },
    remarks: { type: String, default: "" },
    // Every new application starts as "Pending" government verification.
    governmentVerification: { type: GovernmentVerificationSchema, default: () => ({}) },
    // Set only when the applicant was signed in; guest applications stay unlinked.
    citizen: { type: mongoose.Schema.Types.ObjectId, ref: "Citizen", index: true },
    channel: {
      type: String,
      enum: ["web-voice-demo", "ivr-call"],
      default: "web-voice-demo",
    },
    payment: { type: PaymentSchema, default: undefined },
  },
  { timestamps: true }
);

ApplicationSchema.index({ "payment.orderId": 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("Application", ApplicationSchema);
