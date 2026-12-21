const CONFIRM_EN = "Please confirm with the concerned Panchayat office.";
const CONFIRM_ML = "ദയവായി ബന്ധപ്പെട്ട പഞ്ചായത്ത് ഓഫീസുമായി സ്ഥിരീകരിക്കുക.";
const CIVIL_REGISTRATION_URL = "https://lsgd.kerala.gov.in/en/civil-registrations/birth-and-death-registration/";

const serviceDetails = {
  birth_certificate: {
    purpose: {
      en: "An official government record confirming a person's birth, date of birth and place of birth.",
      ml: "ഒരു വ്യക്തിയുടെ ജനനം, ജനന തീയതി, ജനന സ്ഥലം എന്നിവ സ്ഥിരീകരിക്കുന്ന ഔദ്യോഗിക സർക്കാർ രേഖ.",
    },
    documents: [
      { en: "Birth Report", ml: "ജനന റിപ്പോർട്ട്" },
      { en: "Parents' ID Proof", ml: "മാതാപിതാക്കളുടെ തിരിച്ചറിയൽ രേഖ" },
      { en: "Parents' Address Proof", ml: "മാതാപിതാക്കളുടെ വിലാസ രേഖ" },
      { en: "Marriage Certificate (where applicable)", ml: "വിവാഹ സർട്ടിഫിക്കറ്റ് (ബാധകമെങ്കിൽ)" },
      { en: "Affidavit (for delayed registration, where applicable)", ml: "സത്യവാങ്മൂലം (വൈകിയുള്ള രജിസ്ട്രേഷന്, ബാധകമെങ്കിൽ)" },
    ],
    fees: [
      { item: { en: "Birth Registration", ml: "ജനന രജിസ്ട്രേഷൻ" }, amount: { en: "₹40", ml: "₹40" } },
      { item: { en: "Akshaya Service Charge", ml: "അക്ഷയ സേവന നിരക്ക്" }, amount: { en: "₹18", ml: "₹18" } },
    ],
    relatedServices: [
      { name: { en: "Birth Certificate Correction", ml: "ജനന സർട്ടിഫിക്കറ്റ് തിരുത്തൽ" }, description: { en: "Information about correcting a registered birth record.", ml: "രജിസ്റ്റർ ചെയ്ത ജനന രേഖ തിരുത്തുന്നതിനുള്ള വിവരങ്ങൾ." }, href: CIVIL_REGISTRATION_URL },
      { name: { en: "Birth Certificate Name Inclusion", ml: "ജനന സർട്ടിഫിക്കറ്റിൽ പേര് ചേർക്കൽ" }, description: { en: "Information about adding a name to a birth record.", ml: "ജനന രേഖയിൽ പേര് ചേർക്കുന്നതിനുള്ള വിവരങ്ങൾ." }, href: CIVIL_REGISTRATION_URL },
      { name: { en: "Birth Certificate Download", ml: "ജനന സർട്ടിഫിക്കറ്റ് ഡൗൺലോഡ്" }, description: { en: "Official information about obtaining a copy of a registered certificate.", ml: "രജിസ്റ്റർ ചെയ്ത സർട്ടിഫിക്കറ്റിന്റെ പകർപ്പ് ലഭിക്കുന്നതിനുള്ള ഔദ്യോഗിക വിവരങ്ങൾ." }, href: CIVIL_REGISTRATION_URL },
      { name: { en: "Delayed Birth Registration", ml: "വൈകിയുള്ള ജനന രജിസ്ട്രേഷൻ" }, description: { en: "Information about registering a birth after the prescribed reporting period.", ml: "നിശ്ചിത റിപ്പോർട്ടിംഗ് കാലയളവിന് ശേഷം ജനനം രജിസ്റ്റർ ചെയ്യുന്നതിനുള്ള വിവരങ്ങൾ." }, href: CIVIL_REGISTRATION_URL },
      { name: { en: "Birth Registration Extract", ml: "ജനന രജിസ്ട്രേഷൻ എക്സ്ട്രാക്റ്റ്" }, description: { en: "Information about obtaining an extract of a registered birth.", ml: "രജിസ്റ്റർ ചെയ്ത ജനനത്തിന്റെ എക്സ്ട്രാക്റ്റ് ലഭിക്കുന്നതിനുള്ള വിവരങ്ങൾ." }, href: CIVIL_REGISTRATION_URL },
    ],
    timeFrame: {
      en: "Processing time depends on the issuing authority and the registration status.",
      ml: "നടപടി സമയം സർട്ടിഫിക്കറ്റ് നൽകുന്ന അധികാരിയെയും രജിസ്ട്രേഷൻ നിലയെയും ആശ്രയിച്ചിരിക്കുന്നു.",
    },
    validity: {
      en: "Lifetime validity as an official birth record.",
      ml: "ഔദ്യോഗിക ജനന രേഖയായി ആജീവനാന്ത സാധുതയുണ്ട്.",
    },
  },
  complaint_registration: {
    purpose: {
      en: "Enables citizens to report issues with public infrastructure and Panchayat services, including roads, drinking water, streetlights, sanitation and waste collection.",
      ml: "റോഡുകൾ, കുടിവെള്ളം, തെരുവുവിളക്കുകൾ, ശുചിത്വം, മാലിന്യ ശേഖരണം എന്നിവ ഉൾപ്പെടെയുള്ള പൊതുസൗകര്യങ്ങളെയും പഞ്ചായത്ത് സേവനങ്ങളെയും കുറിച്ച് പൗരന്മാർക്ക് പരാതി നൽകാൻ സഹായിക്കുന്നു.",
    },
    documents: [
      { en: "Applicant ID Proof", ml: "അപേക്ഷകന്റെ തിരിച്ചറിയൽ രേഖ" },
      { en: "Address Proof", ml: "വിലാസ രേഖ" },
      { en: "Complaint Description", ml: "പരാതിയുടെ വിവരണം" },
      { en: "Photograph or Video Evidence (if available)", ml: "ഫോട്ടോ അല്ലെങ്കിൽ വീഡിയോ തെളിവ് (ലഭ്യമെങ്കിൽ)" },
      { en: "Location Details", ml: "സ്ഥല വിവരങ്ങൾ" },
      { en: "Supporting Documents (if applicable)", ml: "അനുബന്ധ രേഖകൾ (ബാധകമെങ്കിൽ)" },
    ],
    fees: [
      { item: { en: "Government Complaint Registration Fee", ml: "സർക്കാർ പരാതി രജിസ്ട്രേഷൻ ഫീസ്" }, amount: { en: CONFIRM_EN, ml: CONFIRM_ML } },
      { item: { en: "Akshaya Service Charge", ml: "അക്ഷയ സേവന നിരക്ക്" }, amount: { en: CONFIRM_EN, ml: CONFIRM_ML } },
    ],
    relatedServices: [
      { name: { en: "Complaint Status Tracking", ml: "പരാതിയുടെ നില ട്രാക്ക് ചെയ്യൽ" }, description: { en: "Track an application or complaint already submitted through the portal.", ml: "പോർട്ടൽ വഴി സമർപ്പിച്ച അപേക്ഷയുടെയോ പരാതിയുടെയോ നില പരിശോധിക്കുക." }, to: "/track" },
      { name: { en: "Complaint Submission", ml: "പരാതി സമർപ്പിക്കൽ" }, description: { en: "Open the Gramaswara complaint registration service.", ml: "ഗ്രാമസ്വര പരാതി രജിസ്ട്രേഷൻ സേവനം തുറക്കുക." }, serviceKey: "complaint_registration", to: "/services/complaint_registration" },
      { name: { en: "Public Grievance Redressal", ml: "പൊതു പരാതി പരിഹാരം" }, description: { en: "Register a civic issue for review by the concerned department.", ml: "ബന്ധപ്പെട്ട വകുപ്പിന്റെ പരിഗണനയ്ക്കായി പൗരപ്രശ്നം രജിസ്റ്റർ ചെയ്യുക." }, serviceKey: "complaint_registration", to: "/services/complaint_registration" },
      { name: { en: "Road Maintenance Request", ml: "റോഡ് അറ്റകുറ്റപ്പണി അഭ്യർത്ഥന" }, description: { en: "Use complaint registration to report a road maintenance issue.", ml: "റോഡ് അറ്റകുറ്റപ്പണി പ്രശ്നം അറിയിക്കാൻ പരാതി രജിസ്ട്രേഷൻ ഉപയോഗിക്കുക." }, serviceKey: "complaint_registration", to: "/services/complaint_registration" },
      { name: { en: "Water Supply Complaint", ml: "ജലവിതരണ പരാതി" }, description: { en: "Use complaint registration to report a drinking water service issue.", ml: "കുടിവെള്ള സേവന പ്രശ്നം അറിയിക്കാൻ പരാതി രജിസ്ട്രേഷൻ ഉപയോഗിക്കുക." }, serviceKey: "complaint_registration", to: "/services/complaint_registration" },
      { name: { en: "Waste Management Complaint", ml: "മാലിന്യ സംസ്കരണ പരാതി" }, description: { en: "Use complaint registration to report a sanitation or waste collection issue.", ml: "ശുചിത്വം അല്ലെങ്കിൽ മാലിന്യ ശേഖരണ പ്രശ്നം അറിയിക്കാൻ പരാതി രജിസ്ട്രേഷൻ ഉപയോഗിക്കുക." }, serviceKey: "complaint_registration", to: "/services/complaint_registration" },
    ],
    timeFrame: {
      en: "Resolution time depends on the complaint type and the department responsible for it.",
      ml: "പരിഹാര സമയം പരാതിയുടെ തരത്തെയും ചുമതലയുള്ള വകുപ്പിനെയും ആശ്രയിച്ചിരിക്കുന്നു.",
    },
    validity: {
      en: "Not applicable. A complaint is a grievance record, not a certificate.",
      ml: "ബാധകമല്ല. പരാതി ഒരു പരാതി രേഖയാണ്, സർട്ടിഫിക്കറ്റ് അല്ല.",
    },
  },
  death_certificate: {
    purpose: {
      en: "An official government record of a person's death, including the date and place of death.",
      ml: "ഒരു വ്യക്തിയുടെ മരണ തീയതിയും സ്ഥലവും രേഖപ്പെടുത്തുന്ന ഔദ്യോഗിക സർക്കാർ രേഖ.",
    },
    documents: [
      { en: "Death Report", ml: "മരണ റിപ്പോർട്ട്" },
      { en: "Hospital Death Certificate or Medical Report (where applicable)", ml: "ആശുപത്രി മരണ സർട്ടിഫിക്കറ്റ് അല്ലെങ്കിൽ മെഡിക്കൽ റിപ്പോർട്ട് (ബാധകമെങ്കിൽ)" },
      { en: "Deceased Person's ID Details", ml: "മരണപ്പെട്ട വ്യക്തിയുടെ തിരിച്ചറിയൽ വിവരങ്ങൾ" },
      { en: "Applicant's ID Proof", ml: "അപേക്ഷകന്റെ തിരിച്ചറിയൽ രേഖ" },
      { en: "Address Details", ml: "വിലാസ വിവരങ്ങൾ" },
      { en: "Supporting Documents (if applicable)", ml: "അനുബന്ധ രേഖകൾ (ബാധകമെങ്കിൽ)" },
    ],
    fees: [
      { item: { en: "Government Registration Fee", ml: "സർക്കാർ രജിസ്ട്രേഷൻ ഫീസ്" }, amount: { en: CONFIRM_EN, ml: CONFIRM_ML } },
      { item: { en: "Akshaya Service Charge", ml: "അക്ഷയ സേവന നിരക്ക്" }, amount: { en: CONFIRM_EN, ml: CONFIRM_ML } },
    ],
    relatedServices: [
      { name: { en: "Death Certificate Correction", ml: "മരണ സർട്ടിഫിക്കറ്റ് തിരുത്തൽ" }, description: { en: "Information about correcting a registered death record.", ml: "രജിസ്റ്റർ ചെയ്ത മരണ രേഖ തിരുത്തുന്നതിനുള്ള വിവരങ്ങൾ." }, href: CIVIL_REGISTRATION_URL },
      { name: { en: "Death Certificate Download", ml: "മരണ സർട്ടിഫിക്കറ്റ് ഡൗൺലോഡ്" }, description: { en: "Official information about obtaining a copy of a registered certificate.", ml: "രജിസ്റ്റർ ചെയ്ത സർട്ടിഫിക്കറ്റിന്റെ പകർപ്പ് ലഭിക്കുന്നതിനുള്ള ഔദ്യോഗിക വിവരങ്ങൾ." }, href: CIVIL_REGISTRATION_URL },
      { name: { en: "Death Registration Extract", ml: "മരണ രജിസ്ട്രേഷൻ എക്സ്ട്രാക്റ്റ്" }, description: { en: "Information about obtaining an extract of a registered death.", ml: "രജിസ്റ്റർ ചെയ്ത മരണത്തിന്റെ എക്സ്ട്രാക്റ്റ് ലഭിക്കുന്നതിനുള്ള വിവരങ്ങൾ." }, href: CIVIL_REGISTRATION_URL },
      { name: { en: "Delayed Death Registration", ml: "വൈകിയുള്ള മരണ രജിസ്ട്രേഷൻ" }, description: { en: "Information about registering a death after the prescribed reporting period.", ml: "നിശ്ചിത റിപ്പോർട്ടിംഗ് കാലയളവിന് ശേഷം മരണം രജിസ്റ്റർ ചെയ്യുന്നതിനുള്ള വിവരങ്ങൾ." }, href: CIVIL_REGISTRATION_URL },
      { name: { en: "Legal Heirship Certificate Information", ml: "നിയമാവകാശ സർട്ടിഫിക്കറ്റ് വിവരം" }, description: { en: "Legal-heir documentation is separate from death registration; confirm requirements with the concerned office.", ml: "നിയമാവകാശ രേഖകൾ മരണ രജിസ്ട്രേഷനിൽ നിന്ന് വ്യത്യസ്തമാണ്; ആവശ്യകതകൾ ബന്ധപ്പെട്ട ഓഫീസിൽ സ്ഥിരീകരിക്കുക." }, to: "/services" },
    ],
    timeFrame: {
      en: "Processing time depends on the registration status and the issuing authority.",
      ml: "നടപടി സമയം രജിസ്ട്രേഷൻ നിലയെയും സർട്ടിഫിക്കറ്റ് നൽകുന്ന അധികാരിയെയും ആശ്രയിച്ചിരിക്കുന്നു.",
    },
    validity: {
      en: "Lifetime validity as an official death record.",
      ml: "ഔദ്യോഗിക മരണ രേഖയായി ആജീവനാന്ത സാധുതയുണ്ട്.",
    },
  },
  income_certificate: {
    purpose: {
      en: "An official certificate showing the annual income of an individual or family. It is commonly required for scholarships, educational benefits and government welfare schemes.",
      ml: "ഒരു വ്യക്തിയുടെയോ കുടുംബത്തിന്റെയോ വാർഷിക വരുമാനം വ്യക്തമാക്കുന്ന ഔദ്യോഗിക സർട്ടിഫിക്കറ്റ്. സ്കോളർഷിപ്പുകൾക്കും വിദ്യാഭ്യാസ ആനുകൂല്യങ്ങൾക്കും സർക്കാർ ക്ഷേമ പദ്ധതികൾക്കും ഇത് സാധാരണയായി ആവശ്യമാണ്.",
    },
    documents: [
      { en: "Applicant ID Proof", ml: "അപേക്ഷകന്റെ തിരിച്ചറിയൽ രേഖ" },
      { en: "Ration Card", ml: "റേഷൻ കാർഡ്" },
      { en: "Income Proof", ml: "വരുമാന തെളിവ്" },
      { en: "Salary Certificate (if applicable)", ml: "ശമ്പള സർട്ടിഫിക്കറ്റ് (ബാധകമെങ്കിൽ)" },
      { en: "Land or Property Details (if applicable)", ml: "ഭൂമി അല്ലെങ്കിൽ സ്വത്ത് വിവരങ്ങൾ (ബാധകമെങ്കിൽ)" },
      { en: "Self Declaration (if required)", ml: "സ്വയം സാക്ഷ്യപത്രം (ആവശ്യമെങ്കിൽ)" },
    ],
    fees: [
      { item: { en: "Government Application Fee", ml: "സർക്കാർ അപേക്ഷാ ഫീസ്" }, amount: { en: CONFIRM_EN, ml: CONFIRM_ML } },
      { item: { en: "Akshaya Service Charge", ml: "അക്ഷയ സേവന നിരക്ക്" }, amount: { en: CONFIRM_EN, ml: CONFIRM_ML } },
    ],
    relatedServices: [
      { name: { en: "Residence Certificate", ml: "വാസസ്ഥല സർട്ടിഫിക്കറ്റ്" }, description: { en: "View requirements for proof of residence.", ml: "താമസത്തിന്റെ തെളിവിനുള്ള ആവശ്യകതകൾ കാണുക." }, serviceKey: "residence_certificate", to: "/services/residence_certificate" },
      { name: { en: "Caste Certificate", ml: "ജാതി സർട്ടിഫിക്കറ്റ്" }, description: { en: "Check the service catalogue for any currently available caste certificate guidance.", ml: "നിലവിൽ ലഭ്യമായ ജാതി സർട്ടിഫിക്കറ്റ് മാർഗ്ഗനിർദ്ദേശങ്ങൾക്കായി സേവന പട്ടിക പരിശോധിക്കുക." }, to: "/services" },
      { name: { en: "EWS Certificate Information", ml: "EWS സർട്ടിഫിക്കറ്റ് വിവരം" }, description: { en: "EWS documentation requirements should be confirmed for the relevant application.", ml: "ബന്ധപ്പെട്ട അപേക്ഷയ്ക്കുള്ള EWS രേഖാ ആവശ്യകതകൾ സ്ഥിരീകരിക്കുക." }, to: "/services" },
      { name: { en: "Scholarship Application Information", ml: "സ്കോളർഷിപ്പ് അപേക്ഷാ വിവരം" }, description: { en: "Scholarship documents depend on the selected scheme or institution.", ml: "സ്കോളർഷിപ്പ് രേഖകൾ തിരഞ്ഞെടുത്ത പദ്ധതി അല്ലെങ്കിൽ സ്ഥാപനത്തെ ആശ്രയിച്ചിരിക്കുന്നു." }, to: "/services" },
      { name: { en: "Welfare Scheme Applications", ml: "ക്ഷേമ പദ്ധതി അപേക്ഷകൾ" }, description: { en: "View information about welfare scheme enquiries.", ml: "ക്ഷേമ പദ്ധതി അന്വേഷണങ്ങളെക്കുറിച്ചുള്ള വിവരങ്ങൾ കാണുക." }, serviceKey: "welfare_scheme_enquiry", to: "/services/welfare_scheme_enquiry" },
    ],
    timeFrame: {
      en: "Processing time depends on verification and the issuing authority.",
      ml: "നടപടി സമയം പരിശോധനയെയും സർട്ടിഫിക്കറ്റ് നൽകുന്ന അധികാരിയെയും ആശ്രയിച്ചിരിക്കുന്നു.",
    },
    validity: {
      en: CONFIRM_EN,
      ml: CONFIRM_ML,
    },
  },
  residence_certificate: {
    purpose: {
      en: "An official document confirming that a person resides at a particular address or within a particular Panchayat area.",
      ml: "ഒരു വ്യക്തി ഒരു നിശ്ചിത വിലാസത്തിലോ പഞ്ചായത്ത് പ്രദേശത്തോ താമസിക്കുന്നുവെന്ന് സ്ഥിരീകരിക്കുന്ന ഔദ്യോഗിക രേഖ.",
    },
    documents: [
      { en: "Applicant ID Proof", ml: "അപേക്ഷകന്റെ തിരിച്ചറിയൽ രേഖ" },
      { en: "Address Proof", ml: "വിലാസ രേഖ" },
      { en: "Ration Card", ml: "റേഷൻ കാർഡ്" },
      { en: "Electricity or Water Bill (if applicable)", ml: "വൈദ്യുതി അല്ലെങ്കിൽ ജല ബിൽ (ബാധകമെങ്കിൽ)" },
      { en: "Rental Agreement (if applicable)", ml: "വാടക കരാർ (ബാധകമെങ്കിൽ)" },
      { en: "Other Supporting Documents (if required)", ml: "മറ്റ് അനുബന്ധ രേഖകൾ (ആവശ്യമെങ്കിൽ)" },
    ],
    fees: [
      { item: { en: "Government Application Fee", ml: "സർക്കാർ അപേക്ഷാ ഫീസ്" }, amount: { en: CONFIRM_EN, ml: CONFIRM_ML } },
      { item: { en: "Akshaya Service Charge", ml: "അക്ഷയ സേവന നിരക്ക്" }, amount: { en: CONFIRM_EN, ml: CONFIRM_ML } },
    ],
    relatedServices: [
      { name: { en: "Income Certificate", ml: "വരുമാന സർട്ടിഫിക്കറ്റ്" }, description: { en: "View requirements for proof of annual income.", ml: "വാർഷിക വരുമാനത്തിന്റെ തെളിവിനുള്ള ആവശ്യകതകൾ കാണുക." }, serviceKey: "income_certificate", to: "/services/income_certificate" },
      { name: { en: "Birth Certificate", ml: "ജനന സർട്ടിഫിക്കറ്റ്" }, description: { en: "View information about the official record of birth.", ml: "ഔദ്യോഗിക ജനന രേഖയെക്കുറിച്ചുള്ള വിവരങ്ങൾ കാണുക." }, serviceKey: "birth_certificate", to: "/services/birth_certificate" },
      { name: { en: "Caste Certificate", ml: "ജാതി സർട്ടിഫിക്കറ്റ്" }, description: { en: "Check the service catalogue for any currently available caste certificate guidance.", ml: "നിലവിൽ ലഭ്യമായ ജാതി സർട്ടിഫിക്കറ്റ് മാർഗ്ഗനിർദ്ദേശങ്ങൾക്കായി സേവന പട്ടിക പരിശോധിക്കുക." }, to: "/services" },
      { name: { en: "Ownership Certificate Information", ml: "ഉടമസ്ഥാവകാശ സർട്ടിഫിക്കറ്റ് വിവരം" }, description: { en: "Ownership certificate requirements vary by purpose; confirm the current checklist with the issuing office.", ml: "ഉടമസ്ഥാവകാശ സർട്ടിഫിക്കറ്റിന്റെ ആവശ്യകതകൾ ആവശ്യാനുസരണം മാറാം; നിലവിലെ പട്ടിക നൽകുന്ന ഓഫീസിൽ സ്ഥിരീകരിക്കുക." }, to: "/services" },
      { name: { en: "Welfare Scheme Applications", ml: "ക്ഷേമ പദ്ധതി അപേക്ഷകൾ" }, description: { en: "View information about welfare scheme enquiries.", ml: "ക്ഷേമ പദ്ധതി അന്വേഷണങ്ങളെക്കുറിച്ചുള്ള വിവരങ്ങൾ കാണുക." }, serviceKey: "welfare_scheme_enquiry", to: "/services/welfare_scheme_enquiry" },
    ],
    timeFrame: {
      en: "Processing time depends on local verification and the issuing authority.",
      ml: "നടപടി സമയം പ്രാദേശിക പരിശോധനയെയും സർട്ടിഫിക്കറ്റ് നൽകുന്ന അധികാരിയെയും ആശ്രയിച്ചിരിക്കുന്നു.",
    },
    validity: {
      en: CONFIRM_EN,
      ml: CONFIRM_ML,
    },
  },
  welfare_scheme_enquiry: {
    purpose: {
      en: "Helps citizens understand government welfare schemes, pensions, financial assistance, housing benefits and other public welfare programmes.",
      ml: "സർക്കാർ ക്ഷേമ പദ്ധതികൾ, പെൻഷനുകൾ, സാമ്പത്തിക സഹായം, ഭവന ആനുകൂല്യങ്ങൾ, മറ്റ് പൊതുക്ഷേമ പരിപാടികൾ എന്നിവയെക്കുറിച്ച് പൗരന്മാർക്ക് മനസ്സിലാക്കാൻ സഹായിക്കുന്നു.",
    },
    documents: [
      { en: "Aadhaar Card (where required)", ml: "ആധാർ കാർഡ് (ആവശ്യമെങ്കിൽ)" },
      { en: "Ration Card", ml: "റേഷൻ കാർഡ്" },
      { en: "Income Certificate (where required)", ml: "വരുമാന സർട്ടിഫിക്കറ്റ് (ആവശ്യമെങ്കിൽ)" },
      { en: "Residence Proof", ml: "താമസ രേഖ" },
      { en: "Bank Passbook", ml: "ബാങ്ക് പാസ്‌ബുക്ക്" },
      { en: "Age Proof (for age-based schemes)", ml: "പ്രായ തെളിവ് (പ്രായാധിഷ്ഠിത പദ്ധതികൾക്ക്)" },
      { en: "Disability Certificate (where applicable)", ml: "ഭിന്നശേഷി സർട്ടിഫിക്കറ്റ് (ബാധകമെങ്കിൽ)" },
      { en: "Scheme-specific Supporting Documents", ml: "പദ്ധതി-നിർദ്ദിഷ്ട അനുബന്ധ രേഖകൾ" },
    ],
    fees: [
      { item: { en: "General Enquiry", ml: "പൊതുവായ അന്വേഷണം" }, amount: { en: "No separate government application fee for an enquiry, unless applicable.", ml: "അന്വേഷണത്തിന് പ്രത്യേക സർക്കാർ അപേക്ഷാ ഫീസ് ഇല്ല; ബാധകമെങ്കിൽ സ്ഥിരീകരിക്കുക." } },
      { item: { en: "Scheme Application or Akshaya Service Charge", ml: "പദ്ധതി അപേക്ഷ അല്ലെങ്കിൽ അക്ഷയ സേവന നിരക്ക്" }, amount: { en: "Only where officially applicable. " + CONFIRM_EN, ml: "ഔദ്യോഗികമായി ബാധകമായിടത്ത് മാത്രം. " + CONFIRM_ML } },
    ],
    relatedServices: [
      { name: { en: "Social Security Pension", ml: "സാമൂഹ്യ സുരക്ഷാ പെൻഷൻ" }, description: { en: "Pension eligibility and documents depend on the specific programme.", ml: "പെൻഷൻ അർഹതയും രേഖകളും പ്രത്യേക പദ്ധതിയെ ആശ്രയിച്ചിരിക്കുന്നു." }, to: "/services" },
      { name: { en: "Widow Pension Information", ml: "വിധവാ പെൻഷൻ വിവരം" }, description: { en: "Confirm the current eligibility criteria and application checklist for the relevant pension.", ml: "ബന്ധപ്പെട്ട പെൻഷനുള്ള നിലവിലെ അർഹതാ മാനദണ്ഡങ്ങളും അപേക്ഷാ പട്ടികയും സ്ഥിരീകരിക്കുക." }, to: "/services" },
      { name: { en: "Old Age Pension Information", ml: "വാർദ്ധക്യകാല പെൻഷൻ വിവരം" }, description: { en: "Age criteria and renewal conditions are set by the active pension rules.", ml: "പ്രായ മാനദണ്ഡങ്ങളും പുതുക്കൽ വ്യവസ്ഥകളും നിലവിലെ പെൻഷൻ ചട്ടങ്ങളാണ് നിശ്ചയിക്കുന്നത്." }, to: "/services" },
      { name: { en: "Disability Welfare Schemes", ml: "ഭിന്നശേഷി ക്ഷേമ പദ്ധതികൾ" }, description: { en: "The required disability documents depend on the selected scheme.", ml: "ആവശ്യമായ ഭിന്നശേഷി രേഖകൾ തിരഞ്ഞെടുത്ത പദ്ധതിയെ ആശ്രയിച്ചിരിക്കുന്നു." }, to: "/services" },
      { name: { en: "Housing Schemes", ml: "ഭവന പദ്ധതികൾ" }, description: { en: "Housing assistance requirements depend on the current programme and eligibility review.", ml: "ഭവന സഹായ ആവശ്യകതകൾ നിലവിലെ പദ്ധതിയെയും അർഹതാ പരിശോധനയെയും ആശ്രയിച്ചിരിക്കുന്നു." }, to: "/services" },
      { name: { en: "Financial Assistance Schemes", ml: "സാമ്പത്തിക സഹായ പദ്ധതികൾ" }, description: { en: "Assistance terms and application documents vary between programmes.", ml: "സഹായ വ്യവസ്ഥകളും അപേക്ഷാ രേഖകളും പദ്ധതികൾക്കനുസരിച്ച് മാറുന്നു." }, to: "/services" },
      { name: { en: "Income Certificate", ml: "വരുമാന സർട്ടിഫിക്കറ്റ്" }, description: { en: "View requirements for proof of annual income.", ml: "വാർഷിക വരുമാനത്തിന്റെ തെളിവിനുള്ള ആവശ്യകതകൾ കാണുക." }, serviceKey: "income_certificate", to: "/services/income_certificate" },
      { name: { en: "Residence Certificate", ml: "വാസസ്ഥല സർട്ടിഫിക്കറ്റ്" }, description: { en: "View requirements for proof of residence.", ml: "താമസത്തിന്റെ തെളിവിനുള്ള ആവശ്യകതകൾ കാണുക." }, serviceKey: "residence_certificate", to: "/services/residence_certificate" },
    ],
    timeFrame: {
      en: "Processing time depends on the selected scheme, eligibility verification and the concerned department.",
      ml: "നടപടി സമയം തിരഞ്ഞെടുത്ത പദ്ധതിയെയും അർഹത പരിശോധനയെയും ബന്ധപ്പെട്ട വകുപ്പിനെയും ആശ്രയിച്ചിരിക്കുന്നു.",
    },
    validity: {
      en: "Not applicable to a general enquiry. Individual schemes have their own eligibility and renewal conditions.",
      ml: "പൊതുവായ അന്വേഷണത്തിന് ബാധകമല്ല. ഓരോ പദ്ധതിക്കും പ്രത്യേകം അർഹതയും പുതുക്കൽ വ്യവസ്ഥകളും ഉണ്ടായിരിക്കും.",
    },
  },
};

module.exports = serviceDetails;
