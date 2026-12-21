function normalizeEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

// Turns the many ways a phone number is typed into one canonical form (E.164,
// such as +919876543210), so the same number cannot be registered twice.
// Numbers typed without a country code are treated as Indian (+91), which is
// what this service is built for. Anything else is returned cleaned but
// otherwise unchanged, and isValidMobileNumber decides whether it is usable.
function normalizeMobileNumber(value) {
  if (typeof value !== "string") return "";

  let number = value.replace(/[\s().-]/g, "");
  if (number.startsWith("00")) number = `+${number.slice(2)}`; // 0091... -> +91...
  if (number.startsWith("+")) return number;

  if (/^[6-9]\d{9}$/.test(number)) return `+91${number}`; // 9876543210
  if (/^0[6-9]\d{9}$/.test(number)) return `+91${number.slice(1)}`; // 09876543210
  if (/^91[6-9]\d{9}$/.test(number)) return `+${number}`; // 919876543210
  return number;
}

// True when two phone numbers are the same number once typing style is ignored
// ("98765 43210" and "+91 98765 43210"). Numbers filed through the voice assistant
// can be incomplete (a digit lost in speech recognition), so a stored number that
// is not a valid mobile number still matches when it is typed back digit for
// digit. Very short values never match.
function isSamePhoneNumber(first, second) {
  const digits = (value) => normalizeMobileNumber(value).replace(/\D/g, "");
  const a = digits(first);
  return a.length >= 8 && a === digits(second);
}

function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Expects a normalized number: a "+", the country code, then the subscriber number.
function isValidMobileNumber(mobileNumber) {
  return /^\+[1-9]\d{9,14}$/.test(mobileNumber);
}

function isValidPassword(password) {
  return (
    typeof password === "string" &&
    password.length >= 8 &&
    Buffer.byteLength(password, "utf8") <= 72
  );
}

module.exports = {
  isSamePhoneNumber,
  isValidEmail,
  isValidMobileNumber,
  isValidPassword,
  normalizeEmail,
  normalizeMobileNumber,
};
