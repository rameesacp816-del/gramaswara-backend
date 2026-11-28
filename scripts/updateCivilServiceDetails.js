require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Service = require("../models/Service");

const serviceDetails = {
  birth_certificate: {
    purpose_en: [
      "Official proof of birth.",
      "Used for school admission, passport applications, and other official purposes.",
      "Records the child's date and place of birth, name, and parents' details.",
    ].join("\n"),
    purpose_ml: [
      "ജനനത്തിന്റെ ഔദ്യോഗിക തെളിവാണ് ജനന സർട്ടിഫിക്കറ്റ്.",
      "സ്കൂൾ പ്രവേശനം, പാസ്‌പോർട്ട് അപേക്ഷ, മറ്റ് ഔദ്യോഗിക ആവശ്യങ്ങൾ എന്നിവയ്ക്ക് ഉപയോഗിക്കുന്നു.",
      "കുട്ടിയുടെ ജനനത്തീയതി, ജനനസ്ഥലം, പേര്, മാതാപിതാക്കളുടെ വിവരങ്ങൾ എന്നിവ ഇതിൽ ഉൾപ്പെടുന്നു.",
    ].join("\n"),
    requiredDocuments_en: [
      "Date of birth (for certificate search).",
      "Mother's name (for certificate search).",
      "The first three letters of the mother's name in English can also be used for certificate search.",
    ],
    requiredDocuments_ml: [
      "സർട്ടിഫിക്കറ്റ് തിരയാൻ ജനനത്തീയതി.",
      "സർട്ടിഫിക്കറ്റ് തിരയാൻ അമ്മയുടെ പേര്.",
      "തിരയലിനായി അമ്മയുടെ പേരിലെ ആദ്യത്തെ മൂന്ന് ഇംഗ്ലീഷ് അക്ഷരങ്ങളും ഉപയോഗിക്കാം.",
    ],
    registrationRequirements_en: [
      "Register the birth with the local registration unit for the area where it occurred.",
      "Normally report the birth within 21 days.",
      "For delayed reporting, follow the applicable procedure listed under Time Frame.",
    ],
    registrationRequirements_ml: [
      "ജനനം നടന്ന പ്രദേശത്തിന്റെ പ്രാദേശിക രജിസ്ട്രേഷൻ യൂണിറ്റിൽ ജനനം രജിസ്റ്റർ ചെയ്യുക.",
      "സാധാരണയായി ജനനം 21 ദിവസത്തിനകം റിപ്പോർട്ട് ചെയ്യണം.",
      "വൈകിയുള്ള റിപ്പോർട്ടിംഗിന് സമയപരിധി വിഭാഗത്തിൽ നൽകിയിരിക്കുന്ന നടപടിക്രമം പാലിക്കുക.",
    ],
    serviceCharge: 18,
    relatedDocuments_en: [
      "Birth registration details.",
      "Hospital birth report, where applicable.",
      "Existing birth certificate, if available.",
    ],
    relatedDocuments_ml: [
      "ജനന രജിസ്ട്രേഷൻ വിവരങ്ങൾ.",
      "ബാധകമായിടത്ത് ആശുപത്രിയുടെ ജനന റിപ്പോർട്ട്.",
      "ലഭ്യമാണെങ്കിൽ നിലവിലുള്ള ജനന സർട്ടിഫിക്കറ്റ്.",
    ],
    processingTime_en: [
      "Births should normally be reported within 21 days of occurrence.",
      "After 21 days and up to 30 days: registration is possible at the registration unit with a Rs. 2 late fee.",
      "After 30 days and up to one year: approval is required from the District Birth and Death Registrar for Gram Panchayats, or the Municipal Secretary for municipalities and corporations.",
      "After one year: registration requires permission from the Revenue Divisional Officer.",
      "For an already registered birth, search and download through the ILGMS Citizen Portal for Gram Panchayats or K-SMART Citizen Portal for municipalities and corporations. Search using the date of birth and the mother's name or its first three English letters.",
    ].join("\n"),
    processingTime_ml: [
      "ജനനം നടന്നതിന് ശേഷം സാധാരണയായി 21 ദിവസത്തിനകം റിപ്പോർട്ട് ചെയ്യണം.",
      "21 ദിവസത്തിന് ശേഷം 30 ദിവസത്തിനകം: രജിസ്ട്രേഷൻ യൂണിറ്റിൽ 2 രൂപ പിഴയോടെ രജിസ്റ്റർ ചെയ്യാം.",
      "30 ദിവസത്തിന് ശേഷം ഒരു വർഷത്തിനകം: ഗ്രാമപഞ്ചായത്തുകളിൽ ജില്ലാ ജനന-മരണ രജിസ്ട്രാറിന്റെയും മുനിസിപ്പാലിറ്റി/കോർപ്പറേഷനുകളിൽ മുനിസിപ്പൽ സെക്രട്ടറിയുടെയും അനുമതി ആവശ്യമാണ്.",
      "ഒരു വർഷത്തിന് ശേഷം: റവന്യൂ ഡിവിഷണൽ ഓഫീസറുടെ അനുമതിയോടെ രജിസ്റ്റർ ചെയ്യണം.",
      "ഇതിനകം രജിസ്റ്റർ ചെയ്ത ജനനത്തിന്, ഗ്രാമപഞ്ചായത്തുകളിൽ ILGMS സിറ്റിസൺ പോർട്ടലിലും മുനിസിപ്പാലിറ്റി/കോർപ്പറേഷനുകളിൽ K-SMART സിറ്റിസൺ പോർട്ടലിലും തിരഞ്ഞ് സർട്ടിഫിക്കറ്റ് ഡൗൺലോഡ് ചെയ്യാം. ജനനത്തീയതിയും അമ്മയുടെ പേരോ പേരിലെ ആദ്യത്തെ മൂന്ന് ഇംഗ്ലീഷ് അക്ഷരങ്ങളോ ഉപയോഗിക്കുക.",
    ].join("\n"),
    validity_en: "Akshaya service information does not specify a general expiry date for this certificate.",
    validity_ml: "അക്ഷയ സേവന വിവരങ്ങളിൽ ഈ സർട്ടിഫിക്കറ്റിന് പൊതുവായ കാലാവധി അവസാനിക്കുന്ന തീയതി വ്യക്തമാക്കിയിട്ടില്ല.",
  },
  death_certificate: {
    purpose_en: [
      "Official proof of death.",
      "Used for pension, insurance, bank, and property-related procedures.",
    ].join("\n"),
    purpose_ml: [
      "മരണത്തിന്റെ ഔദ്യോഗിക തെളിവാണ് മരണ സർട്ടിഫിക്കറ്റ്.",
      "പെൻഷൻ, ഇൻഷുറൻസ്, ബാങ്ക്, സ്വത്ത് സംബന്ധമായ നടപടികൾക്ക് ഉപയോഗിക്കുന്നു.",
    ].join("\n"),
    requiredDocuments_en: [
      "Date of death (for certificate search).",
      "Name of the deceased person (for certificate search).",
    ],
    requiredDocuments_ml: [
      "സർട്ടിഫിക്കറ്റ് തിരയാൻ മരണത്തീയതി.",
      "സർട്ടിഫിക്കറ്റ് തിരയാൻ മരണപ്പെട്ട വ്യക്തിയുടെ പേര്.",
    ],
    registrationRequirements_en: [
      "Register the death with the local registration unit for the area where it occurred.",
      "Normally report the death within 21 days.",
      "For delayed reporting, follow the applicable procedure listed under Time Frame.",
    ],
    registrationRequirements_ml: [
      "മരണം നടന്ന പ്രദേശത്തിന്റെ പ്രാദേശിക രജിസ്ട്രേഷൻ യൂണിറ്റിൽ മരണം രജിസ്റ്റർ ചെയ്യുക.",
      "സാധാരണയായി മരണം 21 ദിവസത്തിനകം റിപ്പോർട്ട് ചെയ്യണം.",
      "വൈകിയുള്ള റിപ്പോർട്ടിംഗിന് സമയപരിധി വിഭാഗത്തിൽ നൽകിയിരിക്കുന്ന നടപടിക്രമം പാലിക്കുക.",
    ],
    serviceCharge: 18,
    relatedDocuments_en: [
      "Death registration details.",
      "Hospital death report, where applicable.",
      "Medical Certificate of Cause of Death, where applicable.",
    ],
    relatedDocuments_ml: [
      "മരണ രജിസ്ട്രേഷൻ വിവരങ്ങൾ.",
      "ബാധകമായിടത്ത് ആശുപത്രിയുടെ മരണ റിപ്പോർട്ട്.",
      "ബാധകമായിടത്ത് മരണകാരണം വ്യക്തമാക്കുന്ന മെഡിക്കൽ സർട്ടിഫിക്കറ്റ്.",
    ],
    processingTime_en: [
      "Deaths should normally be reported within 21 days of occurrence.",
      "After 21 days and up to 30 days: registration is possible at the registration unit with a Rs. 2 late fee.",
      "After 30 days and up to one year: approval is required from the District Birth and Death Registrar for Gram Panchayats, or the Municipal Secretary for municipalities and corporations.",
      "After one year: registration requires permission from the Revenue Divisional Officer.",
      "For an already registered death, search and download through the ILGMS Citizen Portal for Gram Panchayats or K-SMART Citizen Portal for municipalities and corporations. Search using the date of death and the deceased person's name.",
    ].join("\n"),
    processingTime_ml: [
      "മരണം നടന്നതിന് ശേഷം സാധാരണയായി 21 ദിവസത്തിനകം റിപ്പോർട്ട് ചെയ്യണം.",
      "21 ദിവസത്തിന് ശേഷം 30 ദിവസത്തിനകം: രജിസ്ട്രേഷൻ യൂണിറ്റിൽ 2 രൂപ പിഴയോടെ രജിസ്റ്റർ ചെയ്യാം.",
      "30 ദിവസത്തിന് ശേഷം ഒരു വർഷത്തിനകം: ഗ്രാമപഞ്ചായത്തുകളിൽ ജില്ലാ ജനന-മരണ രജിസ്ട്രാറിന്റെയും മുനിസിപ്പാലിറ്റി/കോർപ്പറേഷനുകളിൽ മുനിസിപ്പൽ സെക്രട്ടറിയുടെയും അനുമതി ആവശ്യമാണ്.",
      "ഒരു വർഷത്തിന് ശേഷം: റവന്യൂ ഡിവിഷണൽ ഓഫീസറുടെ അനുമതിയോടെ രജിസ്റ്റർ ചെയ്യണം.",
      "ഇതിനകം രജിസ്റ്റർ ചെയ്ത മരണത്തിന്, ഗ്രാമപഞ്ചായത്തുകളിൽ ILGMS സിറ്റിസൺ പോർട്ടലിലും മുനിസിപ്പാലിറ്റി/കോർപ്പറേഷനുകളിൽ K-SMART സിറ്റിസൺ പോർട്ടലിലും തിരഞ്ഞ് സർട്ടിഫിക്കറ്റ് ഡൗൺലോഡ് ചെയ്യാം. മരണത്തീയതിയും മരണപ്പെട്ട വ്യക്തിയുടെ പേരും ഉപയോഗിക്കുക.",
    ].join("\n"),
    validity_en: "Akshaya service information does not specify a general expiry date for this certificate.",
    validity_ml: "അക്ഷയ സേവന വിവരങ്ങളിൽ ഈ സർട്ടിഫിക്കറ്റിന് പൊതുവായ കാലാവധി അവസാനിക്കുന്ന തീയതി വ്യക്തമാക്കിയിട്ടില്ല.",
  },
};

async function updateExistingServices() {
  await connectDB();
  try {
    const keys = Object.keys(serviceDetails);
    const existing = await Service.find({ key: { $in: keys } }).select("key").lean();
    const existingKeys = new Set(existing.map((service) => service.key));
    const missingKeys = keys.filter((key) => !existingKeys.has(key));
    if (missingKeys.length) {
      throw new Error(`Existing service records not found: ${missingKeys.join(", ")}`);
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
    console.log("Updated birth and death certificate details on existing service records.");
  } finally {
    await mongoose.disconnect();
  }
}

updateExistingServices().catch((error) => {
  console.error("Could not update civil registration service details:", error.message);
  process.exitCode = 1;
});
