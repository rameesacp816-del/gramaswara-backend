require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Service = require("../models/Service");

const serviceDetails = {
  birth_certificate: {
    purpose_en: [
      "A Birth Certificate is an official government document that records a person's birth.",
      "It serves as legal proof of the date and place of birth.",
      "It is useful for school admission, identity documents, passport applications and other official purposes.",
    ].join("\n"),
    purpose_ml: [
      "ജനന സർട്ടിഫിക്കറ്റ് ഒരു വ്യക്തിയുടെ ജനനത്തെ രേഖപ്പെടുത്തുന്ന ഔദ്യോഗിക സർക്കാർ രേഖയാണ്.",
      "ജനന തീയതിയുടെയും സ്ഥലത്തിന്റെയും നിയമപരമായ തെളിവായി ഇത് ഉപയോഗിക്കുന്നു.",
      "സ്കൂൾ പ്രവേശനം, തിരിച്ചറിയൽ രേഖകൾ, പാസ്‌പോർട്ട് അപേക്ഷകൾ, മറ്റ് ഔദ്യോഗിക ആവശ്യങ്ങൾ എന്നിവയ്ക്ക് ഇത് ഉപകാരപ്പെടുന്നു.",
    ].join("\n"),
    requiredDocuments_en: [
      "Birth Report",
      "Parents' ID Proof",
      "Parents' Address Proof",
      "Marriage Certificate",
      "Affidavit — Required for delayed registration (after 21 days).",
    ],
    requiredDocuments_ml: [
      "ജനന റിപ്പോർട്ട്",
      "മാതാപിതാക്കളുടെ തിരിച്ചറിയൽ രേഖ",
      "മാതാപിതാക്കളുടെ വിലാസ തെളിവ്",
      "വിവാഹ സർട്ടിഫിക്കറ്റ്",
      "സത്യവാങ്മൂലം — 21 ദിവസത്തിന് ശേഷമുള്ള വൈകിയുള്ള രജിസ്ട്രേഷനിൽ ആവശ്യമാണ്.",
    ],
    governmentFee: 40,
    relatedDocuments_en: [
      "Birth Certificate Correction — Correct recorded birth details under the applicable correction rules.",
      "Birth Certificate Name Inclusion — Official guidance for adding a child's name to an existing birth record.",
      "Birth Certificate Download — Official certificate-search guidance for an already registered birth.",
      "Delayed Birth Registration — Official guidance for registration after 21 days and the applicable procedure.",
      "Birth Registration Extract — Official guidance for obtaining a copy of registered birth details.",
    ],
    relatedDocuments_ml: [
      "ജനന സർട്ടിഫിക്കറ്റ് തിരുത്തൽ — ബാധകമായ തിരുത്തൽ ചട്ടങ്ങൾക്കനുസരിച്ച് രേഖപ്പെടുത്തിയ ജനന വിവരങ്ങളിലെ പിഴവുകൾ പരിഹരിക്കുക.",
      "ജനന സർട്ടിഫിക്കറ്റിൽ പേര് ചേർക്കൽ — നിലവിലുള്ള ജനന രേഖയിൽ കുട്ടിയുടെ പേര് ചേർക്കുന്നതിനുള്ള ഔദ്യോഗിക മാർഗ്ഗനിർദ്ദേശം.",
      "ജനന സർട്ടിഫിക്കറ്റ് ഡൗൺലോഡ് — ഇതിനകം രജിസ്റ്റർ ചെയ്ത ജനനത്തിനുള്ള ഔദ്യോഗിക സർട്ടിഫിക്കറ്റ് തിരയൽ മാർഗ്ഗനിർദ്ദേശം.",
      "വൈകിയുള്ള ജനന രജിസ്ട്രേഷൻ — 21 ദിവസത്തിന് ശേഷമുള്ള രജിസ്ട്രേഷനും ബാധകമായ നടപടിക്രമത്തിനുമുള്ള ഔദ്യോഗിക മാർഗ്ഗനിർദ്ദേശം.",
      "ജനന രജിസ്ട്രേഷൻ പകർപ്പ് — രജിസ്റ്റർ ചെയ്ത ജനന വിവരങ്ങളുടെ പകർപ്പ് നേടുന്നതിനുള്ള ഔദ്യോഗിക മാർഗ്ഗനിർദ്ദേശം.",
    ],
    processingTime_en: "Processing time is not fixed and depends on the issuing authority.",
    processingTime_ml: "നടപടിക്രമത്തിനുള്ള സമയം നിശ്ചിതമല്ല; സർട്ടിഫിക്കറ്റ് നൽകുന്ന അധികാരിയെ ആശ്രയിച്ചിരിക്കും.",
    validity_en: "Lifetime Validity.",
    validity_ml: "ആജീവനാന്ത സാധുത.",
  },
  death_certificate: {
    purpose_en: [
      "A Death Certificate is an official government document that legally records a person's death.",
      "It is useful for insurance claims, pension matters, property inheritance and other legal and administrative purposes.",
    ].join("\n"),
    purpose_ml: [
      "മരണ സർട്ടിഫിക്കറ്റ് ഒരു വ്യക്തിയുടെ മരണം നിയമപരമായി രേഖപ്പെടുത്തുന്ന ഔദ്യോഗിക സർക്കാർ രേഖയാണ്.",
      "ഇൻഷുറൻസ് ക്ലെയിമുകൾ, പെൻഷൻ കാര്യങ്ങൾ, സ്വത്തവകാശം, മറ്റ് നിയമപരവും ഭരണപരവുമായ ആവശ്യങ്ങൾ എന്നിവയ്ക്ക് ഇത് ഉപകാരപ്പെടുന്നു.",
    ].join("\n"),
    requiredDocuments_en: [
      "Medical Certificate",
      "Cremation/Burial Certificate",
      "Deceased Person's ID Proof",
      "Applicant's ID Proof",
      "Affidavit — Required for delayed registration (after 21 days).",
    ],
    requiredDocuments_ml: [
      "മെഡിക്കൽ സർട്ടിഫിക്കറ്റ്",
      "ശവസംസ്കാര / അടക്കം സർട്ടിഫിക്കറ്റ്",
      "മരണപ്പെട്ട വ്യക്തിയുടെ തിരിച്ചറിയൽ രേഖ",
      "അപേക്ഷകന്റെ തിരിച്ചറിയൽ രേഖ",
      "സത്യവാങ്മൂലം — 21 ദിവസത്തിന് ശേഷമുള്ള വൈകിയുള്ള രജിസ്ട്രേഷനിൽ ആവശ്യമാണ്.",
    ],
    governmentFee: 40,
    relatedDocuments_en: [
      "Death Certificate Correction — Official guidance for correcting recorded death details under applicable rules.",
      "Death Certificate Download — Official certificate-search guidance for an already registered death.",
      "Delayed Death Registration — Official guidance for registration after 21 days and the applicable procedure.",
      "Death Registration Extract — Official guidance for obtaining a copy of registered death details.",
    ],
    relatedDocuments_ml: [
      "മരണ സർട്ടിഫിക്കറ്റ് തിരുത്തൽ — ബാധകമായ ചട്ടങ്ങൾക്കനുസരിച്ച് രേഖപ്പെടുത്തിയ മരണവിവരങ്ങൾ തിരുത്തുന്നതിനുള്ള ഔദ്യോഗിക മാർഗ്ഗനിർദ്ദേശം.",
      "മരണ സർട്ടിഫിക്കറ്റ് ഡൗൺലോഡ് — ഇതിനകം രജിസ്റ്റർ ചെയ്ത മരണത്തിനുള്ള ഔദ്യോഗിക സർട്ടിഫിക്കറ്റ് തിരയൽ മാർഗ്ഗനിർദ്ദേശം.",
      "വൈകിയുള്ള മരണ രജിസ്ട്രേഷൻ — 21 ദിവസത്തിന് ശേഷമുള്ള രജിസ്ട്രേഷനും ബാധകമായ നടപടിക്രമത്തിനുമുള്ള ഔദ്യോഗിക മാർഗ്ഗനിർദ്ദേശം.",
      "മരണ രജിസ്ട്രേഷൻ പകർപ്പ് — രജിസ്റ്റർ ചെയ്ത മരണവിവരങ്ങളുടെ പകർപ്പ് നേടുന്നതിനുള്ള ഔദ്യോഗിക മാർഗ്ഗനിർദ്ദേശം.",
    ],
    processingTime_en: "Processing time is not fixed and depends on the issuing authority.",
    processingTime_ml: "നടപടിക്രമത്തിനുള്ള സമയം നിശ്ചിതമല്ല; സർട്ടിഫിക്കറ്റ് നൽകുന്ന അധികാരിയെ ആശ്രയിച്ചിരിക്കും.",
    validity_en: "Lifetime Validity.",
    validity_ml: "ആജീവനാന്ത സാധുത.",
  },
};

async function updateExistingCivilServices() {
  await connectDB();
  try {
    const keys = Object.keys(serviceDetails);
    const existing = await Service.find({ key: { $in: keys } }).select("key").lean();
    const existingKeys = new Set(existing.map((service) => service.key));
    const missingKeys = keys.filter((key) => !existingKeys.has(key));
    if (missingKeys.length || existing.length !== keys.length) {
      throw new Error(`Expected exactly one existing record for each service; missing: ${missingKeys.join(", ") || "none"}, found: ${existing.length}.`);
    }

    const result = await Service.bulkWrite(
      Object.entries(serviceDetails).map(([key, details]) => ({
        updateOne: {
          filter: { key },
          update: { $set: details },
          upsert: false,
        },
      }))
    );
    if (result.matchedCount !== keys.length) {
      throw new Error(`Expected to update ${keys.length} existing services; matched ${result.matchedCount}.`);
    }
    console.log("Updated birth and death certificate page details on existing service records.");
  } finally {
    await mongoose.disconnect();
  }
}

updateExistingCivilServices().catch((error) => {
  console.error("Could not update civil registration page details:", error.message);
  process.exitCode = 1;
});
