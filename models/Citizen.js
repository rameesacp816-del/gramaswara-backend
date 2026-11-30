const mongoose = require("mongoose");

const CitizenSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobileNumber: { type: String, required: true, unique: true, trim: true },
    isActive: { type: Boolean, default: true },
    passwordHash: { type: String, required: true, select: false },
    sessionVersion: { type: Number, default: 0 },
    resetPasswordTokenHash: { type: String, select: false },
    resetPasswordExpires: { type: Date, select: false },
    resetPasswordRequestedAt: { type: Date, select: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Citizen", CitizenSchema);
