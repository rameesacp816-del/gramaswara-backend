require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
const bcrypt = require("bcryptjs");
const connectDB = require("../config/db");
const Service = require("../models/Service");
const Admin = require("../models/Admin");
const Category = require("../models/Category");
const mongoose = require("mongoose");
const residenceCertificateDetails = require("../data/residenceCertificateDetails");

const services = [
  {
    key: "residence_certificate",
    name_en: "Residence Certificate",
    name_ml: "വാസസ്ഥല സർട്ടിഫിക്കറ്റ്",
    description_en: "Certifies that you are a permanent resident of this Panchayat.",
    description_ml: "നിങ്ങൾ ഈ പഞ്ചായത്തിലെ സ്ഥിര താമസക്കാരനാണെന്ന് സാക്ഷ്യപ്പെടുത്തുന്ന സർട്ടിഫിക്കറ്റ്.",
    ...residenceCertificateDetails,
    category: "certificate",
    keywords: [
      "residence", "residence certificate", "address proof", "living certificate",
      "വാസസ്ഥല", "താമസ സർട്ടിഫിക്കറ്റ്", "താമസസ്ഥല", "vasasthala",
    ],
    fields: [
      {
        key: "full_name",
        label_en: "Full Name",
        label_ml: "പൂർണ്ണമായ പേര്",
        prompt_en: "Please tell me your full name.",
        prompt_ml: "ദയവായി നിങ്ങളുടെ പൂർണ്ണമായ പേര് പറയുക.",
        confirmSpelling: true,
      },
      {
        key: "address",
        label_en: "Full Address",
        label_ml: "പൂർണ്ണ വിലാസം",
        prompt_en: "Please tell me your full address including house name and ward.",
        prompt_ml: "വീട്ടുപേരും വാർഡും ഉൾപ്പെടെ പൂർണ്ണ വിലാസം പറയുക.",
        confirmSpelling: false,
      },
      {
        key: "ward_number",
        label_en: "Ward Number",
        label_ml: "വാർഡ് നമ്പർ",
        prompt_en: "What is your ward number?",
        prompt_ml: "നിങ്ങളുടെ വാർഡ് നമ്പർ എന്താണ്?",
        confirmSpelling: false,
      },
      {
        key: "years_of_residence",
        label_en: "Years of Residence",
        label_ml: "താമസിച്ച വർഷങ്ങൾ",
        prompt_en: "How many years have you lived at this address?",
        prompt_ml: "എത്ര വർഷമായി ഈ വിലാസത്തിൽ താമസിക്കുന്നു?",
        confirmSpelling: false,
      },
      {
        key: "phone_number",
        label_en: "Phone Number",
        label_ml: "ഫോൺ നമ്പർ",
        prompt_en: "Please tell me a phone number where we can reach you.",
        prompt_ml: "ബന്ധപ്പെടാൻ കഴിയുന്ന ഒരു ഫോൺ നമ്പർ പറയുക.",
        confirmSpelling: false,
      },
    ],
  },
  {
    key: "income_certificate",
    name_en: "Income Certificate",
    name_ml: "വരുമാന സർട്ടിഫിക്കറ്റ്",
    description_en: "Certifies your annual family income for scholarships, welfare schemes, etc.",
    description_ml: "സ്കോളർഷിപ്പ്, ക്ഷേമ പദ്ധതികൾ എന്നിവയ്ക്കായി കുടുംബ വാർഷിക വരുമാനം സാക്ഷ്യപ്പെടുത്തുന്നു.",
    category: "certificate",
    keywords: [
      "income", "income certificate", "salary certificate",
      "വരുമാന", "വരുമാന സർട്ടിഫിക്കറ്റ്", "varumana",
    ],
    fields: [
      {
        key: "full_name",
        label_en: "Full Name",
        label_ml: "പൂർണ്ണമായ പേര്",
        prompt_en: "Please tell me your full name.",
        prompt_ml: "ദയവായി നിങ്ങളുടെ പൂർണ്ണമായ പേര് പറയുക.",
        confirmSpelling: true,
      },
      {
        key: "father_or_guardian_name",
        label_en: "Father's / Guardian's Name",
        label_ml: "പിതാവിന്റെ / രക്ഷിതാവിന്റെ പേര്",
        prompt_en: "What is your father's or guardian's name?",
        prompt_ml: "പിതാവിന്റെയോ രക്ഷിതാവിന്റെയോ പേര് എന്താണ്?",
        confirmSpelling: false,
      },
      {
        key: "annual_income",
        label_en: "Approximate Annual Family Income (INR)",
        label_ml: "ഏകദേശ വാർഷിക കുടുംബ വരുമാനം (രൂപ)",
        prompt_en: "What is your approximate annual family income in rupees?",
        prompt_ml: "നിങ്ങളുടെ ഏകദേശ വാർഷിക കുടുംബ വരുമാനം എത്രയാണ്?",
        confirmSpelling: false,
      },
      {
        key: "purpose",
        label_en: "Purpose of Certificate",
        label_ml: "സർട്ടിഫിക്കറ്റിന്റെ ആവശ്യം",
        prompt_en: "What is this certificate needed for, for example a scholarship?",
        prompt_ml: "ഈ സർട്ടിഫിക്കറ്റ് എന്തിനുവേണ്ടിയാണ് ആവശ്യം?",
        confirmSpelling: false,
      },
      {
        key: "phone_number",
        label_en: "Phone Number",
        label_ml: "ഫോൺ നമ്പർ",
        prompt_en: "Please tell me a phone number where we can reach you.",
        prompt_ml: "ബന്ധപ്പെടാൻ കഴിയുന്ന ഒരു ഫോൺ നമ്പർ പറയുക.",
        confirmSpelling: false,
      },
    ],
  },
  {
    key: "birth_certificate",
    name_en: "Birth Certificate",
    name_ml: "ജനന സർട്ടിഫിക്കറ്റ്",
    description_en: "Official record of birth registered with the Panchayat.",
    description_ml: "പഞ്ചായത്തിൽ രജിസ്റ്റർ ചെയ്ത ജനന രേഖ.",
    category: "certificate",
    keywords: ["birth", "birth certificate", "ജനന", "ജനന സർട്ടിഫിക്കറ്റ്", "janana"],
    fields: [
      {
        key: "child_name",
        label_en: "Child's Full Name",
        label_ml: "കുട്ടിയുടെ പൂർണ്ണമായ പേര്",
        prompt_en: "Please tell me the child's full name.",
        prompt_ml: "കുട്ടിയുടെ പൂർണ്ണമായ പേര് പറയുക.",
        confirmSpelling: true,
      },
      {
        key: "date_of_birth",
        label_en: "Date of Birth",
        label_ml: "ജനന തീയതി",
        prompt_en: "What is the child's date of birth?",
        prompt_ml: "കുട്ടിയുടെ ജനന തീയതി എന്താണ്?",
        confirmSpelling: false,
      },
      {
        key: "parents_names",
        label_en: "Parents' Names",
        label_ml: "മാതാപിതാക്കളുടെ പേര്",
        prompt_en: "What are the names of both parents?",
        prompt_ml: "മാതാപിതാക്കളുടെ പേരുകൾ എന്താണ്?",
        confirmSpelling: false,
      },
      {
        key: "place_of_birth",
        label_en: "Place of Birth",
        label_ml: "ജനിച്ച സ്ഥലം",
        prompt_en: "Where was the child born, for example the hospital name and place?",
        prompt_ml: "കുട്ടി എവിടെ വച്ചാണ് ജനിച്ചത്?",
        confirmSpelling: false,
      },
      {
        key: "phone_number",
        label_en: "Phone Number",
        label_ml: "ഫോൺ നമ്പർ",
        prompt_en: "Please tell me a phone number where we can reach you.",
        prompt_ml: "ബന്ധപ്പെടാൻ കഴിയുന്ന ഒരു ഫോൺ നമ്പർ പറയുക.",
        confirmSpelling: false,
      },
    ],
  },
  {
    key: "death_certificate",
    name_en: "Death Certificate",
    name_ml: "മരണ സർട്ടിഫിക്കറ്റ്",
    description_en: "Official record of death registered with the Panchayat.",
    description_ml: "പഞ്ചായത്തിൽ രജിസ്റ്റർ ചെയ്ത മരണ രേഖ.",
    category: "certificate",
    keywords: ["death", "death certificate", "മരണ", "മരണ സർട്ടിഫിക്കറ്റ്", "marana"],
    fields: [
      {
        key: "deceased_name",
        label_en: "Deceased Person's Full Name",
        label_ml: "മരണപ്പെട്ട വ്യക്തിയുടെ പൂർണ്ണമായ പേര്",
        prompt_en: "Please tell me the full name of the deceased person.",
        prompt_ml: "മരണപ്പെട്ട വ്യക്തിയുടെ പൂർണ്ണമായ പേര് പറയുക.",
        confirmSpelling: true,
      },
      {
        key: "date_of_death",
        label_en: "Date of Death",
        label_ml: "മരണ തീയതി",
        prompt_en: "What is the date of death?",
        prompt_ml: "മരണ തീയതി എന്താണ്?",
        confirmSpelling: false,
      },
      {
        key: "applicant_relation",
        label_en: "Your Relation to the Deceased",
        label_ml: "മരണപ്പെട്ട വ്യക്തിയുമായുള്ള നിങ്ങളുടെ ബന്ധം",
        prompt_en: "What is your relation to the deceased person?",
        prompt_ml: "മരണപ്പെട്ട വ്യക്തിയുമായുള്ള നിങ്ങളുടെ ബന്ധം എന്താണ്?",
        confirmSpelling: false,
      },
      {
        key: "phone_number",
        label_en: "Phone Number",
        label_ml: "ഫോൺ നമ്പർ",
        prompt_en: "Please tell me a phone number where we can reach you.",
        prompt_ml: "ബന്ധപ്പെടാൻ കഴിയുന്ന ഒരു ഫോൺ നമ്പർ പറയുക.",
        confirmSpelling: false,
      },
    ],
  },
  {
    key: "complaint_registration",
    name_en: "Complaint Registration",
    name_ml: "പരാതി രജിസ്ട്രേഷൻ",
    description_en: "Register a complaint about public infrastructure or services, such as roads, water, or waste collection.",
    description_ml: "റോഡ്, വെള്ളം, മാലിന്യ ശേഖരണം തുടങ്ങിയ പൊതു സേവനങ്ങളെക്കുറിച്ചുള്ള പരാതി രജിസ്റ്റർ ചെയ്യുക.",
    category: "complaint",
    keywords: [
      "complaint", "problem", "issue", "register complaint",
      "പരാതി", "parathi", "prashnam", "പ്രശ്നം",
    ],
    fields: [
      {
        key: "full_name",
        label_en: "Full Name",
        label_ml: "പൂർണ്ണമായ പേര്",
        prompt_en: "Please tell me your full name.",
        prompt_ml: "ദയവായി നിങ്ങളുടെ പൂർണ്ണമായ പേര് പറയുക.",
        confirmSpelling: true,
      },
      {
        key: "ward_number",
        label_en: "Ward Number",
        label_ml: "വാർഡ് നമ്പർ",
        prompt_en: "What is your ward number?",
        prompt_ml: "നിങ്ങളുടെ വാർഡ് നമ്പർ എന്താണ്?",
        confirmSpelling: false,
      },
      {
        key: "complaint_category",
        label_en: "Complaint Category",
        label_ml: "പരാതിയുടെ വിഭാഗം",
        prompt_en: "What is the complaint about — road, water supply, streetlight, or waste collection?",
        prompt_ml: "പരാതി എന്തിനെക്കുറിച്ചാണ് — റോഡ്, കുടിവെള്ളം, തെരുവുവിളക്ക്, അല്ലെങ്കിൽ മാലിന്യ ശേഖരണം?",
        confirmSpelling: false,
      },
      {
        key: "complaint_details",
        label_en: "Complaint Details",
        label_ml: "പരാതിയുടെ വിശദാംശങ്ങൾ",
        prompt_en: "Please describe the problem in detail.",
        prompt_ml: "പ്രശ്നം വിശദമായി വിവരിക്കുക.",
        confirmSpelling: false,
      },
      {
        key: "phone_number",
        label_en: "Phone Number",
        label_ml: "ഫോൺ നമ്പർ",
        prompt_en: "Please tell me a phone number where we can reach you.",
        prompt_ml: "ബന്ധപ്പെടാൻ കഴിയുന്ന ഒരു ഫോൺ നമ്പർ പറയുക.",
        confirmSpelling: false,
      },
    ],
  },
  {
    key: "welfare_scheme_enquiry",
    name_en: "Welfare Scheme Enquiry",
    name_ml: "ക്ഷേമ പദ്ധതി അന്വേഷണം",
    description_en: "Get information about pension, housing, and other welfare schemes available through the Panchayat.",
    description_ml: "പെൻഷൻ, ഭവന നിർമ്മാണം തുടങ്ങിയ ക്ഷേമ പദ്ധതികളെക്കുറിച്ചുള്ള വിവരങ്ങൾ.",
    category: "information",
    keywords: [
      "welfare", "scheme", "pension", "housing scheme",
      "ക്ഷേമ", "പെൻഷൻ", "പദ്ധതി", "kshema",
    ],
    infoOnly: true,
    infoAnswer_en:
      "The Panchayat currently offers old-age pension, widow pension, disability pension, and the Life Mission housing scheme. An officer will call you back with full eligibility details and required documents.",
    infoAnswer_ml:
      "പഞ്ചായത്തിൽ വാർദ്ധക്യകാല പെൻഷൻ, വിധവാ പെൻഷൻ, ഭിന്നശേഷി പെൻഷൻ, ലൈഫ് മിഷൻ ഭവന പദ്ധതി എന്നിവ ലഭ്യമാണ്. യോഗ്യതാ വിവരങ്ങൾക്കും രേഖകൾക്കുമായി ഒരു ഉദ്യോഗസ്ഥൻ നിങ്ങളെ തിരികെ വിളിക്കും.",
    fields: [
      {
        key: "full_name",
        label_en: "Full Name",
        label_ml: "പൂർണ്ണമായ പേര്",
        prompt_en: "Please tell me your full name so an officer can call you back.",
        prompt_ml: "ഒരു ഉദ്യോഗസ്ഥന് നിങ്ങളെ തിരിച്ചുവിളിക്കാൻ കഴിയുന്നതിന് പൂർണ്ണമായ പേര് പറയുക.",
        confirmSpelling: false,
      },
      {
        key: "phone_number",
        label_en: "Phone Number",
        label_ml: "ഫോൺ നമ്പർ",
        prompt_en: "Please tell me a phone number where we can reach you.",
        prompt_ml: "ബന്ധപ്പെടാൻ കഴിയുന്ന ഒരു ഫോൺ നമ്പർ പറയുക.",
        confirmSpelling: false,
      },
    ],
  },
];

async function run() {
  await connectDB();

  console.log("Clearing existing services...");
  await Service.deleteMany({});
  await Service.insertMany(services);
  console.log(`Seeded ${services.length} services.`);

  console.log("Seeding categories...");
  const defaultCategories = [
    { name: "certificate", name_ml: "സർട്ടിഫിക്കറ്റ്" },
    { name: "complaint", name_ml: "പരാതി" },
    { name: "information", name_ml: "വിവരം" },
  ];
  for (const category of defaultCategories) {
    await Category.updateOne({ name: category.name }, { $setOnInsert: category }, { upsert: true });
  }

  const adminUsername = process.env.ADMIN_USERNAME || "admin";
  // No built-in default password: a well-known one would be the first thing tried.
  const generatedPassword = process.env.ADMIN_PASSWORD ? null : require("crypto").randomBytes(12).toString("base64url");
  const adminPassword = process.env.ADMIN_PASSWORD || generatedPassword;

  const existingAdmin = await Admin.findOne({ username: adminUsername });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await Admin.create({
      username: adminUsername,
      passwordHash,
      name: "Panchayat Officer",
    });
    if (generatedPassword) {
      console.log(`Created admin account -> username: ${adminUsername}`);
      console.log(`Generated password (shown once, save it now): ${generatedPassword}`);
    } else {
      console.log(`Created admin account -> username: ${adminUsername} (password from ADMIN_PASSWORD)`);
    }
  } else {
    console.log(`Admin account "${adminUsername}" already exists, skipping.`);
  }

  console.log("Seeding complete.");
  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
