const { rateLimit } = require("express-rate-limit");
const { isValidEmail, normalizeEmail } = require("../utils/citizenAuth");

const MINUTE = 60 * 1000;
const TOO_MANY = "Too many attempts. Please wait a few minutes and try again.";

// Limits are counted in memory, per server process. That is enough for a single
// server; with several instances behind a load balancer, move the counters to a
// shared store such as Redis. Behind a proxy, set TRUST_PROXY so the real client
// address is used instead of the proxy's.
function limiter({ windowMs, limit, skipSuccessfulRequests = false, keyGenerator, skip }) {
  return rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { message: TOO_MANY },
    ...(keyGenerator ? { keyGenerator } : {}),
    ...(skip ? { skip } : {}),
  });
}

const emailFrom = (req) => normalizeEmail((req.body || {}).email);
const hasInvalidEmail = (req) => !isValidEmail(emailFrom(req));

// Per-IP ceilings are generous on purpose: one Akshaya centre or office can
// serve many citizens from a single address. The tight limits are per account.
const limits = {
  // Wrong passwords for one citizen account, from anywhere.
  citizenLoginPerEmail: limiter({
    windowMs: 15 * MINUTE,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: emailFrom,
    skip: hasInvalidEmail,
  }),
  citizenLoginPerIp: limiter({ windowMs: 15 * MINUTE, limit: 100 }),

  // Wrong passwords for one officer username, and for one address.
  adminLoginPerUsername: limiter({
    windowMs: 15 * MINUTE,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => String((req.body || {}).username).slice(0, 100),
    skip: (req) => typeof (req.body || {}).username !== "string",
  }),
  adminLoginPerIp: limiter({ windowMs: 15 * MINUTE, limit: 20, skipSuccessfulRequests: true }),

  // Wrong guesses when adding an older application to an account. Only failures
  // count, so a citizen adding several of their own applications is not slowed.
  claimApplication: limiter({
    windowMs: 60 * MINUTE,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => String(req.citizen._id),
  }),
  claimApplicationPerIp: limiter({ windowMs: 60 * MINUTE, limit: 60, skipSuccessfulRequests: true }),

  register: limiter({ windowMs: 60 * MINUTE, limit: 20 }),
  verifyRegistration: limiter({ windowMs: 15 * MINUTE, limit: 100 }),
  resendRegistrationOtp: limiter({ windowMs: 60 * MINUTE, limit: 30 }),
  forgotPassword: limiter({ windowMs: 60 * MINUTE, limit: 20 }),
  resetPassword: limiter({ windowMs: 60 * MINUTE, limit: 30 }),
};

module.exports = { limiter, limits };
