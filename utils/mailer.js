const nodemailer = require("nodemailer");

function createMailTransporter() {
  const { SMTP_HOST, SMTP_PORT } = process.env;
  const user = (
    process.env.SMTP_USER || process.env.EMAIL_USER || process.env.FROM_EMAIL || ""
  ).trim();
  const password = (process.env.SMTP_PASS || process.env.EMAIL_PASSWORD || "").trim();
  if (!user || !password) return null;

  if (SMTP_HOST) {
    const port = Number(SMTP_PORT || 587);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("SMTP_PORT must be a valid port number.");
    }

    return nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user, pass: password },
    });
  }

  if (/@gmail\.com$/i.test(user)) {
    return nodemailer.createTransport({
      service: "gmail",
      auth: { user, pass: password.replace(/\s/g, "") },
    });
  }

  return null;
}

function mailFrom() {
  return (
    process.env.SMTP_FROM ||
    process.env.FROM_EMAIL ||
    process.env.SMTP_USER ||
    process.env.EMAIL_USER ||
    ""
  ).trim();
}

module.exports = { createMailTransporter, mailFrom };
