const requiredDocumentsDetailed = [
  {
    name_en: "Aadhaar Card",
    name_ml: "ആധാർ കാർഡ്",
    description_en: "Identity document that can help verify the applicant's identity and address.",
    description_ml: "അപേക്ഷകന്റെ തിരിച്ചറിയലും വിലാസവും സ്ഥിരീകരിക്കാൻ സഹായിക്കുന്ന രേഖ.",
  },
  {
    name_en: "Voter ID Card",
    name_ml: "വോട്ടർ ഐഡി കാർഡ്",
    description_en: "Voter identity document showing the applicant's details and registered address.",
    description_ml: "അപേക്ഷകന്റെ വിവരങ്ങളും രജിസ്റ്റർ ചെയ്ത വിലാസവും കാണിക്കുന്ന വോട്ടർ തിരിച്ചറിയൽ രേഖ.",
  },
  {
    name_en: "Ration Card",
    name_ml: "റേഷൻ കാർഡ്",
    description_en: "Household document showing family details and residence information.",
    description_ml: "കുടുംബാംഗങ്ങളുടെയും താമസ വിവരങ്ങളുടെയും വിശദാംശങ്ങൾ കാണിക്കുന്ന രേഖ.",
  },
];

const relatedDocumentsDetailed = [
  { name_en: "Residence Certificate Application Form", name_ml: "വാസസ്ഥല സർട്ടിഫിക്കറ്റ് അപേക്ഷാ ഫോം" },
  { name_en: "Aadhaar Card", name_ml: "ആധാർ കാർഡ്" },
  { name_en: "Voter ID Card", name_ml: "വോട്ടർ ഐഡി കാർഡ്" },
  { name_en: "Ration Card", name_ml: "റേഷൻ കാർഡ്" },
  { name_en: "Issued Residence Certificate", name_ml: "നൽകിയ വാസസ്ഥല സർട്ടിഫിക്കറ്റ്" },
];

module.exports = {
  purpose_en: [
    "A Residence Certificate is an official document that proves a person's permanent residence in a village, town or Panchayat.",
    "It is required for:",
    "Educational institution residence quotas.",
    "Government employment where local residence is preferred.",
    "Other official residence verification purposes.",
  ].join("\n"),
  purpose_ml: "ഒരു വ്യക്തി ഒരു ഗ്രാമത്തിലോ പഞ്ചായത്തിലോ സ്ഥിരമായി താമസിക്കുന്നുവെന്ന് തെളിയിക്കുന്ന ഔദ്യോഗിക രേഖയാണ് Residence Certificate.",
  requiredDocumentsDetailed,
  requiredDocuments_en: requiredDocumentsDetailed.map((document) => document.name_en),
  requiredDocuments_ml: requiredDocumentsDetailed.map((document) => document.name_ml),
  governmentFee: 7,
  serviceCharge: 18,
  scanningPrintingChargePerPage: 3,
  feeTotal: 25,
  feeInformation_en: "Base total: ₹25 (₹18 Akshaya service charge + ₹7 Government service charge), plus applicable scanning / printing charges at ₹3 per page.",
  feeInformation_ml: "അടിസ്ഥാന ആകെ തുക: ₹25 (അക്ഷയ സേവന നിരക്ക് ₹18 + സർക്കാർ സേവന നിരക്ക് ₹7); ബാധകമായ സ്കാനിംഗ് / പ്രിന്റിംഗ് നിരക്കുകൾ ഓരോ പേജിനും ₹3 വീതം അധികം.",
  concessions_en: "SC/ST families: Government service charge and stamp charge exemptions as specified by Akshaya.\nBPL families: Government service charge exemption.",
  concessions_ml: "പട്ടികജാതി / പട്ടികവർഗ കുടുംബങ്ങൾ: അക്ഷയ നിർദേശിക്കുന്ന പ്രകാരം സർക്കാർ സേവന നിരക്കും സ്റ്റാമ്പ് ചാർജും ഒഴിവാക്കാം.\nബി.പി.എൽ കുടുംബങ്ങൾ: സർക്കാർ സേവന നിരക്ക് ഒഴിവാക്കാം.",
  relatedDocumentsDetailed,
  relatedDocuments_en: relatedDocumentsDetailed.map((document) => document.name_en),
  relatedDocuments_ml: relatedDocumentsDetailed.map((document) => document.name_ml),
  processingTime_en: "The certificate is issued within 3 days from the date of application, according to the Akshaya service listing.",
  processingTime_ml: "അപേക്ഷ നൽകിയ തീയതി മുതൽ 3 ദിവസത്തിനുള്ളിൽ സർട്ടിഫിക്കറ്റ് ലഭ്യമാകുമെന്ന് Akshaya സേവനവിവരങ്ങളിൽ പറയുന്നു.",
  validity_en: "Special Purpose. The validity depends on the purpose for which the certificate is required. Confirm the applicable validity with the concerned authority.",
  validity_ml: "സർട്ടിഫിക്കറ്റ് ആവശ്യപ്പെടുന്ന ആവശ്യത്തിനനുസരിച്ച് കാലാവധി വ്യത്യാസപ്പെടാം.",
};
