require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Service = require("../models/Service");
const residenceCertificateDetails = require("../data/residenceCertificateDetails");

async function updateResidenceCertificate() {
  await connectDB();
  try {
    const existing = await Service.find({ key: "residence_certificate" }).select("_id").lean();
    if (existing.length !== 1) {
      throw new Error(`Expected exactly one existing residence_certificate service; found ${existing.length}.`);
    }

    const result = await Service.updateOne(
      { key: "residence_certificate" },
      { $set: residenceCertificateDetails },
      { upsert: false, runValidators: true }
    );
    if (result.matchedCount !== 1) {
      throw new Error(`Expected to update one existing service; matched ${result.matchedCount}.`);
    }
    console.log("Updated Residence Certificate details on its existing service record.");
  } finally {
    await mongoose.disconnect();
  }
}

updateResidenceCertificate().catch((error) => {
  console.error("Could not update Residence Certificate details:", error.message);
  process.exitCode = 1;
});
