const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");
const nodemailer = require("nodemailer");
const Admin = require("../models/Admin");
const Citizen = require("../models/Citizen");
const { COOKIE_NAME, getCitizenToken, requireCitizen } = require("../middleware/citizenAuth");
const {
  isValidEmail,
  isValidMobileNumber,
  isValidPassword,
  normalizeEmail,
  normalizeMobileNumber,
} = require("../utils/citizenAuth");

const router = express.Router();
const CITIZEN_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
  path: "/",
};
const RESET_REQUEST_MESSAGE =
  "If an account exists for that email, password reset instructions will be sent shortly.";

function publicCitizen(citizen) {
  return {
    id: citizen._id,
    name: citizen.name,
    email: citizen.email,
    mobileNumber: citizen.mobileNumber,
  };
}

function createCitizenSession(res, citizen, rememberMe) {
  const expiresIn = rememberMe ? "30d" : "12h";
  const maxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
  const token = jwt.sign(
    { id: citizen._id, role: "citizen", sessionVersion: citizen.sessionVersion },
    process.env.JWT_SECRET,
    { expiresIn }
  );

  res.cookie(COOKIE_NAME, token, { ...CITIZEN_COOKIE_OPTIONS, maxAge });
}

function createMailTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !process.env.SMTP_FROM) {
    return null;
  }

  const port = Number(SMTP_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT must be a valid port number.");
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

// POST /api/auth/login
// body: { username, password }
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: "username and password are required" });
    }

    const admin = await Admin.findOne({ username });
    if (!admin) return res.status(401).json({ message: "Invalid username or password" });

    const valid = await bcrypt.compare(password, admin.passwordHash);
    if (!valid) return res.status(401).json({ message: "Invalid username or password" });

    const token = jwt.sign(
      { id: admin._id, username: admin.username, name: admin.name },
      process.env.JWT_SECRET,
      { expiresIn: "12h" }
    );

    res.json({ token, admin: { username: admin.username, name: admin.name } });
  } catch (err) {
    res.status(500).json({ message: "Login failed", error: err.message });
  }
});

// Citizen accounts use a separate cookie session and never share officer credentials.
router.post("/citizen/register", async (req, res) => {
  const body = req.body || {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = normalizeEmail(body.email);
  const mobileNumber = normalizeMobileNumber(body.mobileNumber);
  const { password } = body;

  if (name.length < 2 || name.length > 100) {
    return res.status(400).json({ message: "Enter a name between 2 and 100 characters." });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }
  if (!isValidMobileNumber(mobileNumber)) {
    return res.status(400).json({ message: "Enter a valid mobile number with country code if needed." });
  }
  if (!isValidPassword(password)) {
    return res.status(400).json({ message: "Password must be at least 8 characters and no more than 72 bytes." });
  }

  try {
    const existingCitizen = await Citizen.findOne({
      $or: [{ email }, { mobileNumber }],
    });
    if (existingCitizen) {
      if (existingCitizen.email === email) {
        return res.status(409).json({ message: "An account with this email already exists." });
      }
      return res.status(409).json({ message: "An account with this mobile number already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const citizen = await Citizen.create({ name, email, mobileNumber, passwordHash });
    createCitizenSession(res, citizen, false);
    return res.status(201).json({ citizen: publicCitizen(citizen) });
  } catch (error) {
    if (error.code === 11000) {
      const duplicateField = Object.keys(error.keyPattern || error.keyValue || {})[0];
      const field = duplicateField === "mobileNumber" ? "mobile number" : "email";
      return res.status(409).json({ message: `An account with this ${field} already exists.` });
    }
    console.error("Could not register citizen:", error.message);
    return res.status(500).json({ message: "Could not create your account." });
  }
});

router.post("/citizen/login", async (req, res) => {
  const body = req.body || {};
  const email = normalizeEmail(body.email);
  const { password, rememberMe } = body;
  if (!isValidEmail(email) || typeof password !== "string" || password.length === 0) {
    return res.status(400).json({ message: "Enter a valid email address and password." });
  }

  try {
    const citizen = await Citizen.findOne({ email }).select("+passwordHash");
    const valid = citizen && await bcrypt.compare(password, citizen.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    createCitizenSession(res, citizen, rememberMe === true);
    return res.json({ citizen: publicCitizen(citizen) });
  } catch (error) {
    console.error("Could not sign in citizen:", error.message);
    return res.status(500).json({ message: "Could not sign in. Please try again." });
  }
});

router.get("/citizen/me", requireCitizen, (req, res) => {
  res.json({ citizen: publicCitizen(req.citizen) });
});

router.post("/citizen/logout", async (req, res, next) => {
  const token = getCitizenToken(req);
  if (token) {
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      if (payload.role === "citizen" && payload.id) {
        await Citizen.updateOne(
          { _id: payload.id, sessionVersion: payload.sessionVersion },
          { $inc: { sessionVersion: 1 } }
        );
      }
    } catch (error) {
      if (error.name !== "JsonWebTokenError" && error.name !== "TokenExpiredError") {
        return next(error);
      }
    }
  }

  res.clearCookie(COOKIE_NAME, CITIZEN_COOKIE_OPTIONS);
  return res.status(204).end();
});

router.post("/citizen/forgot-password", async (req, res) => {
  const email = normalizeEmail((req.body || {}).email);
  if (!isValidEmail(email)) {
    return res.status(400).json({ message: "Enter a valid email address." });
  }

  let transporter;
  try {
    transporter = createMailTransporter();
  } catch (error) {
    console.error("Password reset email configuration is invalid:", error.message);
    return res.status(503).json({ message: "Password reset email is temporarily unavailable." });
  }
  if (!transporter) {
    return res.status(503).json({ message: "Password reset email is not configured. Please contact support." });
  }

  try {
    const citizen = await Citizen.findOne({ email }).select(
      "+resetPasswordRequestedAt"
    );
    if (
      !citizen ||
      (citizen.resetPasswordRequestedAt &&
        Date.now() - citizen.resetPasswordRequestedAt.getTime() < 60_000)
    ) {
      return res.json({ message: RESET_REQUEST_MESSAGE });
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(resetToken).digest("hex");
    citizen.resetPasswordTokenHash = tokenHash;
    citizen.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
    citizen.resetPasswordRequestedAt = new Date();
    await citizen.save();

    const clientOrigin = (process.env.CLIENT_ORIGIN || "http://localhost:5173").replace(/\/+$/, "");
    const resetUrl = `${clientOrigin}/reset-password?token=${encodeURIComponent(resetToken)}`;
    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM,
        to: citizen.email,
        subject: "Reset your Gramaswara password",
        text: `Use this link to reset your Gramaswara password. It expires in one hour:\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
        html: `<p>Use the link below to reset your Gramaswara password. It expires in one hour.</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
      });
    } catch (error) {
      await Citizen.updateOne(
        { _id: citizen._id, resetPasswordTokenHash: tokenHash },
        { $unset: { resetPasswordTokenHash: 1, resetPasswordExpires: 1, resetPasswordRequestedAt: 1 } }
      );
      console.error("Could not send password reset email:", error.message);
      return res.status(503).json({ message: "Could not send the reset email. Please try again later." });
    }

    return res.json({ message: RESET_REQUEST_MESSAGE });
  } catch (error) {
    console.error("Could not process password reset request:", error.message);
    return res.status(500).json({ message: "Could not process your request. Please try again." });
  }
});

router.post("/citizen/reset-password", async (req, res) => {
  const { token, password } = req.body || {};
  if (typeof token !== "string" || token.length !== 64 || !/^[a-f0-9]+$/i.test(token)) {
    return res.status(400).json({ message: "This password reset link is invalid or has expired." });
  }
  if (!isValidPassword(password)) {
    return res.status(400).json({ message: "Password must be at least 8 characters and no more than 72 bytes." });
  }

  try {
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const citizen = await Citizen.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpires: { $gt: new Date() },
    }).select("+resetPasswordTokenHash +resetPasswordExpires");
    if (!citizen) {
      return res.status(400).json({ message: "This password reset link is invalid or has expired." });
    }

    citizen.passwordHash = await bcrypt.hash(password, 12);
    citizen.sessionVersion += 1;
    citizen.resetPasswordTokenHash = undefined;
    citizen.resetPasswordExpires = undefined;
    citizen.resetPasswordRequestedAt = undefined;
    await citizen.save();

    res.clearCookie(COOKIE_NAME, CITIZEN_COOKIE_OPTIONS);
    return res.json({ message: "Your password has been updated. Please sign in with your new password." });
  } catch (error) {
    console.error("Could not reset citizen password:", error.message);
    return res.status(500).json({ message: "Could not reset your password. Please try again." });
  }
});

module.exports = router;
