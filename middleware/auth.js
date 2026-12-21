const jwt = require("jsonwebtoken");

// Officer (admin) sessions are signed with the same secret as citizen sessions,
// so the role claim is what keeps the two apart: a citizen's token must never
// open an officer API. Tokens issued before the role claim existed are rejected,
// and those officers simply sign in again.
const ADMIN_ROLE = "admin";

function requireAdmin(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: "Missing authorization token" });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    if (payload.role !== ADMIN_ROLE) {
      return res.status(401).json({ message: "Invalid or expired token" });
    }
    req.admin = payload;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
}

module.exports = { ADMIN_ROLE, requireAdmin };
