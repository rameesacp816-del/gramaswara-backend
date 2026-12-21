const jwt = require("jsonwebtoken");
const Citizen = require("../models/Citizen");

const COOKIE_NAME = "gramaswara_citizen";

function getCitizenToken(req) {
  const cookie = (req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`));

  return cookie ? cookie.slice(COOKIE_NAME.length + 1) : null;
}

// Returns the citizen behind a valid session cookie, or null when the cookie is
// absent, invalid, expired, revoked, or the account is suspended. Only
// unexpected failures (such as a database error) are thrown.
async function findSessionCitizen(req) {
  const token = getCitizenToken(req);
  if (!token) return null;

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    if (payload.role !== "citizen" || !payload.id) return null;

    const citizen = await Citizen.findById(payload.id).select("name email mobileNumber sessionVersion isActive");
    if (!citizen || citizen.isActive === false || citizen.sessionVersion !== payload.sessionVersion) {
      return null;
    }
    return citizen;
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") return null;
    throw error;
  }
}

async function requireCitizen(req, res, next) {
  if (!getCitizenToken(req)) {
    return res.status(401).json({ message: "Please sign in to continue." });
  }

  try {
    const citizen = await findSessionCitizen(req);
    if (!citizen) {
      return res.status(401).json({ message: "Invalid or expired session." });
    }
    req.citizen = citizen;
    next();
  } catch (error) {
    return next(error);
  }
}

// For routes that guests may use too: sets req.citizen when a valid session is
// present and otherwise carries on as a guest instead of rejecting the request.
async function optionalCitizen(req, res, next) {
  try {
    const citizen = await findSessionCitizen(req);
    if (citizen) req.citizen = citizen;
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { COOKIE_NAME, getCitizenToken, optionalCitizen, requireCitizen };
