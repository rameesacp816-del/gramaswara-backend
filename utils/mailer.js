const nodemailer = require("nodemailer");

// Fail fast instead of leaving a request hanging (nodemailer's defaults allow
// minutes) when the mail server is slow or unreachable.
const MAIL_TIMEOUTS = {
  connectionTimeout: 10_000, // opening the connection
  greetingTimeout: 10_000, // waiting for the server's first reply
  socketTimeout: 20_000, // silence during a send
};

// Opening a secure connection and logging in to the mail server takes about
// two seconds, so one pooled connection is kept and reused for every email
// (verification codes, password resets, contact messages).
let cached = null;

function mailSettings() {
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
    return {
      host: SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user, pass: password },
    };
  }

  if (/@gmail\.com$/i.test(user)) {
    return {
      service: "gmail",
      auth: { user, pass: password.replace(/\s/g, "") },
    };
  }

  return null;
}

function createMailTransporter() {
  const settings = mailSettings();
  if (!settings) return null;

  // Reuse the open connection unless the settings changed (or a test swapped
  // in a fake createTransport).
  const key = JSON.stringify(settings);
  if (cached && cached.key === key && cached.factory === nodemailer.createTransport) {
    return cached.transporter;
  }
  if (cached && typeof cached.transporter.close === "function") {
    try {
      cached.transporter.close();
    } catch {
      // already closed
    }
  }

  const transporter = nodemailer.createTransport({
    ...settings,
    pool: true,
    maxConnections: 2,
    ...MAIL_TIMEOUTS,
  });
  cached = { key, factory: nodemailer.createTransport, transporter };
  return transporter;
}

// Called once when the server starts: checks in the background that the mail
// server accepts the login, so a broken email setup shows up in the server log
// straight away instead of when the first citizen signs up. Never throws.
function warmUpMailer() {
  let transporter;
  try {
    transporter = createMailTransporter();
  } catch (error) {
    console.warn(`Email is not set up correctly: ${error.message}`);
    return;
  }
  if (!transporter || typeof transporter.verify !== "function") return;
  transporter.verify().then(
    () => console.log("Email server connection ready."),
    (error) => {
      const details = [error.code || "SMTP_ERROR"];
      if (Number.isInteger(error.responseCode)) details.push(`response ${error.responseCode}`);
      console.warn(`Could not connect to the email server (${details.join(", ")}). Verification codes may fail to send.`);
    }
  );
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

module.exports = { createMailTransporter, mailFrom, warmUpMailer };
