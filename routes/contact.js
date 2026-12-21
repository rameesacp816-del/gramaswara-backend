const express = require("express");
const { isValidEmail, isValidMobileNumber, normalizeEmail, normalizeMobileNumber } = require("../utils/citizenAuth");
const { createMailTransporter, mailFrom } = require("../utils/mailer");

const router = express.Router();
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const submissionsByIp = new Map();

function isRateLimited(ipAddress) {
  const now = Date.now();
  for (const [ip, record] of submissionsByIp) {
    if (record.windowStart + RATE_LIMIT_WINDOW_MS <= now) submissionsByIp.delete(ip);
  }

  const record = submissionsByIp.get(ipAddress);
  if (!record || record.windowStart + RATE_LIMIT_WINDOW_MS <= now) {
    submissionsByIp.set(ipAddress, { windowStart: now, count: 1 });
    return false;
  }
  if (record.count >= RATE_LIMIT_MAX_REQUESTS) return true;
  record.count += 1;
  return false;
}

router.post("/", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const body = req.body || {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const phone = normalizeMobileNumber(body.phone);
  const email = normalizeEmail(body.email);
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (name.length < 2 || name.length > 100) {
    return res.status(400).json({ field: "name", message: "Enter a name between 2 and 100 characters." });
  }
  if (!isValidMobileNumber(phone)) {
    return res.status(400).json({ field: "phone", message: "Enter a valid phone number." });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ field: "email", message: "Enter a valid email address." });
  }
  if (message.length < 10 || message.length > 5000) {
    return res.status(400).json({ field: "message", message: "Message must be between 10 and 5000 characters." });
  }

  const recipient = (process.env.CONTACT_EMAIL || "").trim();
  if (!isValidEmail(recipient)) {
    return res.status(503).json({ message: "The contact form is not configured." });
  }

  let transporter;
  try {
    transporter = createMailTransporter();
  } catch (error) {
    console.error("Contact email configuration is invalid:", error.message);
    return res.status(503).json({ message: "The contact form is temporarily unavailable." });
  }
  if (!transporter || !mailFrom()) {
    return res.status(503).json({ message: "The contact form is not configured." });
  }

  const ipAddress = req.ip || req.socket.remoteAddress || "unknown";
  if (isRateLimited(ipAddress)) {
    return res.status(429).json({ message: "Too many contact messages. Please try again later." });
  }

  try {
    await transporter.sendMail({
      from: mailFrom(),
      to: recipient,
      replyTo: email,
      subject: "New Gramaswara contact message",
      text: [
        `Name: ${name}`,
        `Phone: ${phone}`,
        `Email: ${email}`,
        "",
        "Message:",
        message,
      ].join("\n"),
    });
    return res.status(200).json({ message: "Your message has been sent." });
  } catch (error) {
    console.error(`Contact message delivery failed (${error.code || "SMTP_ERROR"}).`);
    return res.status(502).json({ message: "The message could not be delivered." });
  }
});

module.exports = router;
