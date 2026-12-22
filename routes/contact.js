const express = require("express");
const { isValidEmail, isValidMobileNumber, normalizeEmail, normalizeMobileNumber } = require("../utils/citizenAuth");
const ContactMessage = require("../models/ContactMessage");
const { requireAdmin } = require("../middleware/auth");
const { createMailTransporter, mailFrom } = require("../utils/mailer");
const mongoose = require("mongoose");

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
  const cleanText = (value) => typeof value === "string"
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim()
    : "";
  const name = cleanText(body.name);
  const phone = normalizeMobileNumber(body.phone);
  const email = normalizeEmail(body.email);
  const message = cleanText(body.message);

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

  const ipAddress = req.ip || req.socket.remoteAddress || "unknown";
  if (isRateLimited(ipAddress)) {
    return res.status(429).json({ message: "Too many contact messages. Please try again later." });
  }

  let contactMessage;
  try {
    contactMessage = await ContactMessage.create({ name, phone, email, message });
  } catch (error) {
    console.error("Could not save contact message:", error.message);
    return res.status(500).json({ message: "Your message could not be saved. Please try again." });
  }

  const recipient = (process.env.CONTACT_EMAIL || "").trim();
  if (isValidEmail(recipient)) {
    try {
      const transporter = createMailTransporter();
      if (transporter && mailFrom()) {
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
      }
    } catch (error) {
      console.error("Contact message notification email failed:", {
        code: typeof error.code === "string" ? error.code : "SMTP_ERROR",
      });
    }
  }

  return res.status(201).json({
    message: "Your message has been received.",
    contactMessage: { id: contactMessage._id, createdAt: contactMessage.createdAt },
  });
});

router.get("/messages/unread-count", requireAdmin, async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    const unreadCount = await ContactMessage.countDocuments({ status: "unread" });
    return res.json({ unreadCount });
  } catch (error) {
    console.error("Could not load unread contact message count:", error.message);
    return res.status(500).json({ message: "Could not load unread message count." });
  }
});

router.get("/messages", requireAdmin, async (req, res) => {
  res.set("Cache-Control", "no-store");
  const { search = "", status = "", sort = "newest" } = req.query;
  if (typeof search !== "string" || search.trim().length > 100) {
    return res.status(400).json({ message: "Search must be 100 characters or fewer." });
  }
  if (status && !["read", "unread"].includes(status)) {
    return res.status(400).json({ message: "Status must be read or unread." });
  }
  if (!["newest", "oldest"].includes(sort)) {
    return res.status(400).json({ message: "Sort must be newest or oldest." });
  }

  const filter = {};
  if (status) filter.status = status;
  const term = search.trim();
  if (term) {
    const expression = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: expression }, { phone: expression }, { email: expression }];
  }

  try {
    const [messages, total, unread, read] = await Promise.all([
      ContactMessage.find(filter)
        .select("name phone email message status createdAt")
        .sort(sort === "oldest" ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 })
        .lean(),
      ContactMessage.countDocuments(),
      ContactMessage.countDocuments({ status: "unread" }),
      ContactMessage.countDocuments({ status: "read" }),
    ]);
    return res.json({ messages, counts: { total, unread, read } });
  } catch (error) {
    console.error("Could not load contact messages:", error.message);
    return res.status(500).json({ message: "Could not load contact messages." });
  }
});

router.get("/messages/:id", requireAdmin, async (req, res) => {
  res.set("Cache-Control", "no-store");
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid contact message ID." });
  }

  try {
    const contactMessage = await ContactMessage.findById(req.params.id).lean();
    if (!contactMessage) return res.status(404).json({ message: "Contact message not found." });
    return res.json(contactMessage);
  } catch (error) {
    console.error("Could not load contact message:", error.message);
    return res.status(500).json({ message: "Could not load contact message." });
  }
});

router.patch("/messages/:id/status", requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid contact message ID." });
  }
  const { status } = req.body || {};
  if (!["read", "unread"].includes(status)) {
    return res.status(400).json({ message: "Status must be read or unread." });
  }

  try {
    const contactMessage = await ContactMessage.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );
    if (!contactMessage) return res.status(404).json({ message: "Contact message not found." });
    return res.json(contactMessage);
  } catch (error) {
    console.error("Could not update contact message status:", error.message);
    return res.status(500).json({ message: "Could not update contact message status." });
  }
});

router.delete("/messages/:id", requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid contact message ID." });
  }

  try {
    const contactMessage = await ContactMessage.findByIdAndDelete(req.params.id);
    if (!contactMessage) return res.status(404).json({ message: "Contact message not found." });
    return res.status(204).end();
  } catch (error) {
    console.error("Could not delete contact message:", error.message);
    return res.status(500).json({ message: "Could not delete contact message." });
  }
});

module.exports = router;
