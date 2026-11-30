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

async function requireCitizen(req, res, next) {
  const token = getCitizenToken(req);
  if (!token) {
    return res.status(401).json({ message: "Please sign in to continue." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.role !== "citizen" || !payload.id) {
      return res.status(401).json({ message: "Invalid or expired session." });
    }

    const citizen = await Citizen.findById(payload.id).select("name email mobileNumber sessionVersion isActive");
    if (!citizen || citizen.isActive === false || citizen.sessionVersion !== payload.sessionVersion) {
      return res.status(401).json({ message: "Invalid or expired session." });
    }

    req.citizen = citizen;
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Invalid or expired session." });
    }
    return next(error);
  }
}

module.exports = { COOKIE_NAME, getCitizenToken, requireCitizen };
