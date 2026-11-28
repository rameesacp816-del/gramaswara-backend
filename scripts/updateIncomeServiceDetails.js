require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Service = require("../models/Service");

const serviceDetails = {
  purpose_en: [
    "Income Certificate is an official government document that certifies the annual income of an individual or family.",
    "Applying for educational scholarships.",
    "Getting fee concessions.",
    "School and college admissions.",
    "Applying for government welfare schemes.",
    "Obtaining eligible financial assistance.",
    "Other official purposes where income proof is required.",
  ].join("\n"),
  purpose_ml: [
    "വ്യക്തിയുടെയോ കുടുംബത്തിന്റെയോ വാർഷിക വരുമാനം സാക്ഷ്യപ്പെടുത്തുന്ന ഔദ്യോഗിക സർക്കാർ രേഖയാണ് വരുമാന സർട്ടിഫിക്കറ്റ്.",
    "വിദ്യാഭ്യാസ സ്കോളർഷിപ്പുകൾക്ക് അപേക്ഷിക്കാൻ.",
    "ഫീസ് ഇളവുകൾ നേടാൻ.",
    "സ്കൂൾ, കോളേജ് പ്രവേശനത്തിന്.",
    "സർക്കാർ ക്ഷേമ പദ്ധതികൾക്ക് അപേക്ഷിക്കാൻ.",
    "അർഹമായ സാമ്പത്തിക സഹായം ലഭിക്കാൻ.",
    "വരുമാന തെളിവ് ആവശ്യമായ മറ്റ് ഔദ്യോഗിക ആവശ്യങ്ങൾക്ക്.",
  ].join("\n"),
  requiredDocuments_en: [
    "Proof of Income — Documents such as salary slips, pension statements, or other relevant records may help establish annual income.",
    "Basic Tax Payment Receipt — A current basic tax payment receipt, where applicable.",
    "Ration Card — Helps identify family details and may be requested for income assessment.",
    "Land Tax Receipt — A current land tax receipt, where land ownership is relevant.",
    "Salary Certificate (if applicable) — An employer-issued certificate showing salary or annual earnings.",
  ],
  requiredDocuments_ml: [
    "വരുമാന തെളിവ് — ശമ്പള സ്ലിപ്പുകൾ, പെൻഷൻ രേഖകൾ, അല്ലെങ്കിൽ വാർഷിക വരുമാനം തെളിയിക്കുന്ന മറ്റ് പ്രസക്തമായ രേഖകൾ.",
    "അടിസ്ഥാന നികുതി അടച്ച രസീത് — ബാധകമായിടത്ത് പുതുക്കിയ അടിസ്ഥാന നികുതി രസീത്.",
    "റേഷൻ കാർഡ് — കുടുംബാംഗങ്ങളുടെ വിവരങ്ങൾ തിരിച്ചറിയാൻ സഹായിക്കുന്നു; വരുമാന പരിശോധനയ്ക്ക് ആവശ്യപ്പെടാം.",
    "ഭൂനികുതി രസീത് — ഭൂമിയുടെ ഉടമസ്ഥത പ്രസക്തമായിടത്ത് പുതുക്കിയ ഭൂനികുതി രസീത്.",
    "ശമ്പള സർട്ടിഫിക്കറ്റ് (ബാധകമെങ്കിൽ) — ശമ്പളമോ വാർഷിക വരുമാനമോ വ്യക്തമാക്കുന്ന തൊഴിലുടമ നൽകുന്ന സർട്ടിഫിക്കറ്റ്.",
  ],
  documentsDisclaimer_en: "The exact documents required may depend on the applicant's circumstances and current government rules.",
  documentsDisclaimer_ml: "ആവശ്യമായ കൃത്യമായ രേഖകൾ അപേക്ഷകന്റെ സാഹചര്യവും നിലവിലെ സർക്കാർ ചട്ടങ്ങളും അനുസരിച്ച് മാറാം.",
  relatedDocuments_en: [
    "Scholarship and fee-concession applications — These may request an Income Certificate to verify income or eligibility.",
    "Government welfare schemes — An Income Certificate may be needed to check income limits for financial assistance.",
  ],
  relatedDocuments_ml: [
    "സ്കോളർഷിപ്പ്, ഫീസ് ഇളവ് അപേക്ഷകൾ — വരുമാനമോ അർഹതയോ പരിശോധിക്കാൻ വരുമാന സർട്ടിഫിക്കറ്റ് ആവശ്യപ്പെടാം.",
    "സർക്കാർ ക്ഷേമ പദ്ധതികൾ — സാമ്പത്തിക സഹായത്തിനുള്ള വരുമാന പരിധി പരിശോധിക്കാൻ വരുമാന സർട്ടിഫിക്കറ്റ് ആവശ്യമായി വരാം.",
  ],
  processingTime_en: "Processing time for new applications generally ranges from 6 to 15 days.",
  processingTime_ml: "പുതിയ അപേക്ഷകളുടെ നടപടിക്രമം സാധാരണയായി 6 മുതൽ 15 ദിവസം വരെ എടുക്കും.",
  validity_en: "Valid for one year from the date of issuance.",
  validity_ml: "നൽകിയ തീയതി മുതൽ ഒരു വർഷത്തേക്ക് സാധുവാണ്.",
};

async function updateExistingIncomeService() {
  await connectDB();
  try {
    const existing = await Service.find({ key: "income_certificate" }).select("_id").lean();
    if (existing.length !== 1) {
      throw new Error(`Expected exactly one existing income_certificate service; found ${existing.length}.`);
    }

    const result = await Service.updateOne(
      { key: "income_certificate" },
      { $set: serviceDetails },
      { upsert: false }
    );
    if (result.matchedCount !== 1) {
      throw new Error(`Expected to update one existing service; matched ${result.matchedCount}.`);
    }
    console.log("Updated Income Certificate details on its existing service record.");
  } finally {
    await mongoose.disconnect();
  }
}

updateExistingIncomeService().catch((error) => {
  console.error("Could not update Income Certificate details:", error.message);
  process.exitCode = 1;
});
