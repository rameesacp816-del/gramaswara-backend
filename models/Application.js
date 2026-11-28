const mongoose = require("mongoose");

const TranscriptEntrySchema = new mongoose.Schema(
  {
    speaker: { type: String, enum: ["ai", "user"], required: true },
    text: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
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
      enum: ["Pending Verification", "Verified", "Submitted", "Rejected"],
      default: "Pending Verification",
    },
    remarks: { type: String, default: "" },
    channel: {
      type: String,
      enum: ["web-voice-demo", "ivr-call"],
      default: "web-voice-demo",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Application", ApplicationSchema);
