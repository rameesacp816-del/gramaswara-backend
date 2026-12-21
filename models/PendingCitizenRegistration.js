const mongoose = require("mongoose");

const PendingCitizenRegistrationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobileNumber: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    otpHash: { type: String, required: true, select: false },
    // Hash of a secret handed only to the browser that started this registration.
    // Whoever holds it may correct the details; anyone else cannot overwrite them.
    registrationTokenHash: { type: String, select: false },
    expiresAt: { type: Date, required: true },
    lastSentAt: { type: Date, required: true },
    attempts: { type: Number, default: 0 },
  },
  { timestamps: true }
);

PendingCitizenRegistrationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("PendingCitizenRegistration", PendingCitizenRegistrationSchema);
