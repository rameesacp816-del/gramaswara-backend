const crypto = require("crypto");
const Razorpay = require("razorpay");

function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) return null;

  return {
    keyId,
    keySecret,
    client: new Razorpay({ key_id: keyId, key_secret: keySecret }),
  };
}

function toPaise(rupees) {
  if (typeof rupees !== "number" || !Number.isFinite(rupees) || rupees <= 0) {
    throw new Error("A positive fee is required.");
  }

  const paise = rupees * 100;
  const roundedPaise = Math.round(paise);
  if (roundedPaise < 100 || !Number.isSafeInteger(roundedPaise) || Math.abs(paise - roundedPaise) > 1e-7) {
    throw new Error("The fee must be at least INR 1 and have no more than two decimal places.");
  }
  return roundedPaise;
}

function verifyPaymentSignature(orderId, paymentId, signature, keySecret) {
  if (
    typeof orderId !== "string" ||
    typeof paymentId !== "string" ||
    typeof signature !== "string" ||
    !/^[a-f0-9]{64}$/i.test(signature)
  ) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest();
  const received = Buffer.from(signature, "hex");
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

module.exports = { getRazorpayConfig, toPaise, verifyPaymentSignature };
