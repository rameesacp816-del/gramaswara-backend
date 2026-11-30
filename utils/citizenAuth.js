function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function normalizeMobileNumber(value) {
  return typeof value === "string" ? value.replace(/[\s()-]/g, "") : "";
}

function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidMobileNumber(mobileNumber) {
  return /^\+?[1-9]\d{9,14}$/.test(mobileNumber);
}

function isValidPassword(password) {
  return (
    typeof password === "string" &&
    password.length >= 8 &&
    Buffer.byteLength(password, "utf8") <= 72
  );
}

module.exports = {
  isValidEmail,
  isValidMobileNumber,
  isValidPassword,
  normalizeEmail,
  normalizeMobileNumber,
};
