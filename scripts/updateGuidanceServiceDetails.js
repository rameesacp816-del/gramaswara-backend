require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Service = require("../models/Service");

const serviceDetails = {
  complaint_registration: {
    purpose_en: [
      "Complaint Registration is a service that allows citizens to submit complaints about problems related to government services, public facilities, departments and other public grievances.",
      "Report problems related to government services.",
      "Submit complaints about public facilities.",
      "Report delays in receiving government services.",
      "Raise issues related to public welfare services.",
      "Request action from the concerned department.",
      "Track the progress of submitted complaints.",
    ].join("\n"),
    purpose_ml: [
      "സർക്കാർ സേവനങ്ങൾ, പൊതു സൗകര്യങ്ങൾ, വകുപ്പുകൾ, മറ്റ് പൊതുപരാതികൾ എന്നിവയുമായി ബന്ധപ്പെട്ട പ്രശ്നങ്ങൾ പൗരന്മാർക്ക് സമർപ്പിക്കാനുള്ള സേവനമാണ് പരാതി രജിസ്ട്രേഷൻ.",
      "സർക്കാർ സേവനങ്ങളിലെ പ്രശ്നങ്ങൾ റിപ്പോർട്ട് ചെയ്യുക.",
      "പൊതു സൗകര്യങ്ങളുമായി ബന്ധപ്പെട്ട പരാതികൾ സമർപ്പിക്കുക.",
      "സർക്കാർ സേവനങ്ങൾ ലഭിക്കുന്നതിലെ കാലതാമസം റിപ്പോർട്ട് ചെയ്യുക.",
      "പൊതുക്ഷേമ സേവനങ്ങളുമായി ബന്ധപ്പെട്ട പ്രശ്നങ്ങൾ അറിയിക്കുക.",
      "ബന്ധപ്പെട്ട വകുപ്പിനോട് നടപടി ആവശ്യപ്പെടുക.",
      "സമർപ്പിച്ച പരാതികളുടെ പുരോഗതി പിന്തുടരുക.",
    ].join("\n"),
    requiredDocuments_en: [
      "Applicant's ID Proof — To verify the identity of the complainant.",
      "Address Proof — To identify the applicant's residential details, if required.",
      "Complaint Details — A clear explanation of the issue.",
      "Supporting Documents — Relevant bills, receipts or official records, if available.",
      "Evidence — Photos, screenshots or other supporting evidence, if applicable.",
      "Contact Details — Valid mobile number and email address, if required.",
    ],
    requiredDocuments_ml: [
      "അപേക്ഷകന്റെ തിരിച്ചറിയൽ രേഖ — പരാതി നൽകുന്ന വ്യക്തിയുടെ തിരിച്ചറിയൽ സ്ഥിരീകരിക്കാൻ.",
      "വിലാസ തെളിവ് — ആവശ്യമായാൽ അപേക്ഷകന്റെ താമസവിവരങ്ങൾ തിരിച്ചറിയാൻ.",
      "പരാതിയുടെ വിവരങ്ങൾ — പ്രശ്നത്തിന്റെ വ്യക്തമായ വിശദീകരണം.",
      "പിന്തുണയ്ക്കുന്ന രേഖകൾ — ലഭ്യമെങ്കിൽ ബന്ധപ്പെട്ട ബില്ലുകൾ, രസീതുകൾ അല്ലെങ്കിൽ ഔദ്യോഗിക രേഖകൾ.",
      "തെളിവുകൾ — ബാധകമായാൽ ഫോട്ടോകൾ, സ്ക്രീൻഷോട്ടുകൾ അല്ലെങ്കിൽ മറ്റ് തെളിവുകൾ.",
      "ബന്ധപ്പെടാനുള്ള വിവരങ്ങൾ — ആവശ്യമായാൽ സാധുവായ മൊബൈൽ നമ്പറും ഇമെയിൽ വിലാസവും.",
    ],
    documentsDisclaimer_en: "Document requirements depend on the type of complaint and the concerned department.",
    documentsDisclaimer_ml: "രേഖകളുടെ ആവശ്യകത പരാതിയുടെ തരത്തെയും ബന്ധപ്പെട്ട വകുപ്പിനെയും ആശ്രയിച്ചിരിക്കും.",
    feeInformation_en: "Complaint Registration is generally free of charge. Any applicable charges, if present, must be confirmed with the concerned authority.",
    feeInformation_ml: "പരാതി രജിസ്ട്രേഷൻ സാധാരണയായി സൗജന്യമാണ്. ബാധകമായ നിരക്കുകൾ ഉണ്ടെങ്കിൽ ബന്ധപ്പെട്ട അധികാരിയുമായി സ്ഥിരീകരിക്കുക.",
    relatedDocuments_en: [
      "Applicant ID Proof — Documents used to verify the complainant's identity.",
      "Address Proof — Documents showing the applicant's residential address.",
      "Supporting Evidence — Photos, receipts and other proof related to the complaint.",
      "Previous Complaint Reference — An earlier complaint number or acknowledgement, if applicable.",
      "Relevant Official Records — Documents supporting the complaint.",
    ],
    relatedDocuments_ml: [
      "അപേക്ഷകന്റെ തിരിച്ചറിയൽ രേഖ — പരാതി നൽകുന്ന വ്യക്തിയുടെ തിരിച്ചറിയൽ സ്ഥിരീകരിക്കുന്ന രേഖകൾ.",
      "വിലാസ തെളിവ് — അപേക്ഷകന്റെ താമസ വിലാസം കാണിക്കുന്ന രേഖകൾ.",
      "പിന്തുണയ്ക്കുന്ന തെളിവുകൾ — പരാതിയുമായി ബന്ധപ്പെട്ട ഫോട്ടോകൾ, രസീതുകൾ, മറ്റ് തെളിവുകൾ.",
      "മുൻ പരാതിയുടെ റഫറൻസ് — ബാധകമായാൽ മുൻ പരാതിയുടെ നമ്പർ അല്ലെങ്കിൽ സ്വീകരണ അറിയിപ്പ്.",
      "ബന്ധപ്പെട്ട ഔദ്യോഗിക രേഖകൾ — പരാതിയെ പിന്തുണയ്ക്കുന്ന രേഖകൾ.",
    ],
    processingTime_en: "Resolution time depends on the nature of the complaint and the concerned department. The applicant may track the complaint status using the available reference number or tracking facility.",
    processingTime_ml: "പരാതിയുടെ സ്വഭാവത്തെയും ബന്ധപ്പെട്ട വകുപ്പിനെയും ആശ്രയിച്ചാണ് പരിഹാര സമയം. ലഭ്യമായ റഫറൻസ് നമ്പർ അല്ലെങ്കിൽ ട്രാക്കിംഗ് സൗകര്യം ഉപയോഗിച്ച് അപേക്ഷകന് പരാതിയുടെ നില പരിശോധിക്കാം.",
    validity_en: "Not applicable. A complaint registration is a grievance submission, not a certificate. Its status remains subject to the concerned authority's processing and resolution.",
    validity_ml: "ബാധകമല്ല. പരാതി രജിസ്ട്രേഷൻ ഒരു പരാതിയുടെ സമർപ്പണമാണ്, സർട്ടിഫിക്കറ്റ് അല്ല. അതിന്റെ നില ബന്ധപ്പെട്ട അധികാരിയുടെ നടപടികൾക്കും പരിഹാരത്തിനും വിധേയമാണ്.",
  },
  welfare_scheme_enquiry: {
    purpose_en: [
      "Welfare Scheme Enquiry is a service that helps citizens understand government welfare schemes, their benefits, eligibility criteria and application procedures.",
      "Learn about available government welfare schemes.",
      "Understand the benefits of each scheme.",
      "Check eligibility criteria.",
      "Know the documents required for applying.",
      "Understand the application procedure.",
      "Get information about financial assistance and government benefits.",
      "Find out where and how to submit applications.",
      "Get guidance about application status, where applicable.",
    ].join("\n"),
    purpose_ml: [
      "സർക്കാർ ക്ഷേമ പദ്ധതികൾ, അവയുടെ ആനുകൂല്യങ്ങൾ, അർഹതാ മാനദണ്ഡങ്ങൾ, അപേക്ഷാ നടപടികൾ എന്നിവ മനസ്സിലാക്കാൻ പൗരന്മാരെ സഹായിക്കുന്ന സേവനമാണ് ക്ഷേമ പദ്ധതി അന്വേഷണം.",
      "ലഭ്യമായ സർക്കാർ ക്ഷേമ പദ്ധതികളെക്കുറിച്ച് അറിയുക.",
      "ഓരോ പദ്ധതിയുടെയും ആനുകൂല്യങ്ങൾ മനസ്സിലാക്കുക.",
      "അർഹതാ മാനദണ്ഡങ്ങൾ പരിശോധിക്കുക.",
      "അപേക്ഷയ്ക്ക് ആവശ്യമായ രേഖകൾ അറിയുക.",
      "അപേക്ഷാ നടപടിക്രമം മനസ്സിലാക്കുക.",
      "സാമ്പത്തിക സഹായത്തെയും സർക്കാർ ആനുകൂല്യങ്ങളെയും കുറിച്ചുള്ള വിവരങ്ങൾ നേടുക.",
      "അപേക്ഷകൾ എവിടെ, എങ്ങനെ സമർപ്പിക്കാമെന്ന് അറിയുക.",
      "ബാധകമായിടത്ത് അപേക്ഷയുടെ നില സംബന്ധിച്ച മാർഗ്ഗനിർദ്ദേശം നേടുക.",
    ].join("\n"),
    requiredDocuments_en: [
      "Aadhaar Card — For identity verification, if required.",
      "Ration Card — To verify family details, if required.",
      "Income Certificate — To verify family income, if required.",
      "Address Proof — To verify residential details, if required.",
      "Bank Passbook — For bank account details if financial assistance is involved.",
      "Caste Certificate — If required for a specific scheme.",
      "Disability Certificate — If applying for disability-related schemes.",
      "Other Supporting Documents — Documents required according to the selected scheme.",
    ],
    requiredDocuments_ml: [
      "ആധാർ കാർഡ് — ആവശ്യമായാൽ തിരിച്ചറിയൽ സ്ഥിരീകരിക്കാൻ.",
      "റേഷൻ കാർഡ് — ആവശ്യമായാൽ കുടുംബവിവരങ്ങൾ സ്ഥിരീകരിക്കാൻ.",
      "വരുമാന സർട്ടിഫിക്കറ്റ് — ആവശ്യമായാൽ കുടുംബ വരുമാനം സ്ഥിരീകരിക്കാൻ.",
      "വിലാസ തെളിവ് — ആവശ്യമായാൽ താമസവിവരങ്ങൾ സ്ഥിരീകരിക്കാൻ.",
      "ബാങ്ക് പാസ്‌ബുക്ക് — സാമ്പത്തിക സഹായം ഉൾപ്പെടുന്നുവെങ്കിൽ ബാങ്ക് വിവരങ്ങൾക്ക്.",
      "ജാതി സർട്ടിഫിക്കറ്റ് — പ്രത്യേക പദ്ധതിക്ക് ആവശ്യമായാൽ.",
      "വൈകല്യ സർട്ടിഫിക്കറ്റ് — വൈകല്യവുമായി ബന്ധപ്പെട്ട പദ്ധതിക്ക് അപേക്ഷിക്കുമ്പോൾ.",
      "മറ്റ് പിന്തുണയ്ക്കുന്ന രേഖകൾ — തിരഞ്ഞെടുത്ത പദ്ധതിക്ക് ആവശ്യമായ രേഖകൾ.",
    ],
    documentsDisclaimer_en: "Document requirements vary by welfare scheme. Not every applicant needs all of these documents.",
    documentsDisclaimer_ml: "രേഖകളുടെ ആവശ്യകത ക്ഷേമ പദ്ധതിക്കനുസരിച്ച് മാറും. എല്ലാ അപേക്ഷകർക്കും ഈ രേഖകളെല്ലാം ആവശ്യമില്ല.",
    feeInformation_en: "Welfare Scheme Enquiry is an information and guidance service. Enquiry charges, if any, depend on the service provider. Confirm applicable charges before applying.",
    feeInformation_ml: "ക്ഷേമ പദ്ധതി അന്വേഷണം വിവരങ്ങളും മാർഗ്ഗനിർദ്ദേശവും നൽകുന്ന സേവനമാണ്. അന്വേഷണം സംബന്ധിച്ച നിരക്കുകൾ ഉണ്ടെങ്കിൽ സേവനദാതാവിനെ ആശ്രയിച്ചിരിക്കും. അപേക്ഷിക്കുന്നതിന് മുമ്പ് ബാധകമായ നിരക്കുകൾ സ്ഥിരീകരിക്കുക.",
    relatedDocuments_en: [
      "Aadhaar Card — Used for identity verification.",
      "Ration Card — Shows family and household information.",
      "Income Certificate — Provides proof of family income.",
      "Caste Certificate — Shows caste category, where applicable.",
      "Disability Certificate — Provides proof of disability, where applicable.",
      "Bank Passbook — Shows bank account details for eligible financial benefits.",
      "Residence Certificate — Provides proof of residential status, where applicable.",
    ],
    relatedDocuments_ml: [
      "ആധാർ കാർഡ് — തിരിച്ചറിയൽ സ്ഥിരീകരിക്കാൻ ഉപയോഗിക്കുന്നു.",
      "റേഷൻ കാർഡ് — കുടുംബ, ഗൃഹ വിവരങ്ങൾ കാണിക്കുന്നു.",
      "വരുമാന സർട്ടിഫിക്കറ്റ് — കുടുംബ വരുമാനത്തിന്റെ തെളിവ് നൽകുന്നു.",
      "ജാതി സർട്ടിഫിക്കറ്റ് — ബാധകമായിടത്ത് ജാതി വിഭാഗത്തിന്റെ തെളിവ് നൽകുന്നു.",
      "വൈകല്യ സർട്ടിഫിക്കറ്റ് — ബാധകമായിടത്ത് വൈകല്യത്തിന്റെ തെളിവ് നൽകുന്നു.",
      "ബാങ്ക് പാസ്‌ബുക്ക് — അർഹമായ സാമ്പത്തിക ആനുകൂല്യങ്ങൾക്ക് ബാങ്ക് വിവരങ്ങൾ കാണിക്കുന്നു.",
      "താമസ സർട്ടിഫിക്കറ്റ് — ബാധകമായിടത്ത് താമസ നിലയുടെ തെളിവ് നൽകുന്നു.",
    ],
    processingTime_en: "Enquiry information can generally be provided during the service interaction. Actual welfare scheme application processing time depends on the selected scheme and concerned government department.",
    processingTime_ml: "സേവന ഇടപെടലിനിടെ അന്വേഷണ വിവരങ്ങൾ സാധാരണയായി നൽകാനാകും. ക്ഷേമ പദ്ധതി അപേക്ഷയുടെ യഥാർത്ഥ നടപടിക്രമ സമയം തിരഞ്ഞെടുത്ത പദ്ധതിയെയും ബന്ധപ്പെട്ട സർക്കാർ വകുപ്പിനെയും ആശ്രയിച്ചിരിക്കും.",
    validity_en: "Not applicable for general scheme enquiries. The validity of documents and benefits depends on the rules of the selected welfare scheme.",
    validity_ml: "പൊതുവായ പദ്ധതി അന്വേഷണങ്ങൾക്ക് ബാധകമല്ല. രേഖകളുടെയും ആനുകൂല്യങ്ങളുടെയും സാധുത തിരഞ്ഞെടുത്ത ക്ഷേമ പദ്ധതിയുടെ ചട്ടങ്ങളെ ആശ്രയിച്ചിരിക്കും.",
  },
};

async function updateExistingGuidanceServices() {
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
    console.log("Updated complaint registration and welfare enquiry details on existing service records.");
  } finally {
    await mongoose.disconnect();
  }
}

updateExistingGuidanceServices().catch((error) => {
  console.error("Could not update guidance service details:", error.message);
  process.exitCode = 1;
});
