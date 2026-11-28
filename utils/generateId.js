const Application = require("../models/Application");

// Generates a human-readable, sequential-looking application ID like GS-2026-000123
async function generateApplicationId() {
  const year = new Date().getFullYear();
  const count = await Application.countDocuments({
    applicationId: { $regex: `^GS-${year}-` },
  });
  const serial = String(count + 1).padStart(6, "0");
  const candidate = `GS-${year}-${serial}`;

  // Extremely unlikely, but guard against a collision if two requests race.
  const exists = await Application.findOne({ applicationId: candidate });
  if (exists) {
    return `GS-${year}-${serial}-${Math.floor(Math.random() * 999)}`;
  }
  return candidate;
}

module.exports = generateApplicationId;
