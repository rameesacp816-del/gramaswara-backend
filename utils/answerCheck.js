/**
 * Checks a caller's spoken answer to one application question before it is
 * read back for confirmation, so obviously wrong information (a 6-digit phone
 * number, a birth date in the future, "I don't know") is caught during the call.
 *
 * Two layers:
 *  1. Rules by field type. Always available, no network needed. These decide
 *     on their own when an answer is clearly wrong.
 *  2. Google Gemini (optional, if GEMINI_API_KEY is set). For answers the rules
 *     accept, Gemini judges whether the reply actually answers the question
 *     (catches off-topic replies, questions back, refusals, nonsense). If Gemini
 *     is unavailable or slow, the answer is accepted, so the call never breaks.
 *
 * Every rejection carries a short reason in English and Malayalam, which the
 * voice assistant speaks before asking the question again.
 */

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent";
const GEMINI_TIMEOUT_MS = 6000;
const MAX_ANSWER_LENGTH = 1000;

const MALAYALAM_DIGITS = "൦൧൨൩൪൫൬൭൮൯";
const toAsciiDigits = (text) =>
  text.replace(/[൦-൯]/g, (digit) => String(MALAYALAM_DIGITS.indexOf(digit)));

const REASONS = {
  empty: {
    en: "I didn't catch an answer.",
    ml: "എനിക്ക് ഉത്തരം കേൾക്കാനായില്ല.",
  },
  unknown: {
    en: "This detail is needed for your application. If you are not sure, please check and tell me your best answer.",
    ml: "ഈ വിവരം അപേക്ഷയ്ക്ക് ആവശ്യമാണ്. ഉറപ്പില്ലെങ്കിൽ, പരിശോധിച്ച് ഏറ്റവും ശരിയായ ഉത്തരം പറയുക.",
  },
  phone: {
    en: "That doesn't sound like a 10-digit mobile number. Please say the number again, one digit at a time.",
    ml: "ഇത് 10 അക്ക മൊബൈൽ നമ്പർ ആണെന്ന് തോന്നുന്നില്ല. ദയവായി നമ്പർ ഓരോ അക്കമായി വീണ്ടും പറയുക.",
  },
  dateMissingYear: {
    en: "Please tell me the full date, including the day, month and year.",
    ml: "ദിവസം, മാസം, വർഷം എന്നിവ ഉൾപ്പെടെ മുഴുവൻ തീയതിയും പറയുക.",
  },
  dateInvalid: {
    en: "That date doesn't exist. Please check the day and month and say it again.",
    ml: "അങ്ങനെ ഒരു തീയതി ഇല്ല. ദിവസവും മാസവും പരിശോധിച്ച് വീണ്ടും പറയുക.",
  },
  dateFuture: {
    en: "That date is in the future. Please check the date and say it again.",
    ml: "ആ തീയതി ഭാവിയിലാണ്. തീയതി പരിശോധിച്ച് വീണ്ടും പറയുക.",
  },
  dateTooOld: {
    en: "That year seems too long ago. Please check the date and say it again.",
    ml: "ആ വർഷം വളരെ പഴയതായി തോന്നുന്നു. തീയതി പരിശോധിച്ച് വീണ്ടും പറയുക.",
  },
  amount: {
    en: "Please tell me the amount as a number, for example 50,000 rupees.",
    ml: "തുക ഒരു സംഖ്യയായി പറയുക, ഉദാഹരണത്തിന് 50,000 രൂപ.",
  },
  ward: {
    en: "That doesn't sound like a ward number. Please say your ward number, for example ward 5.",
    ml: "അത് ഒരു വാർഡ് നമ്പറായി തോന്നുന്നില്ല. നിങ്ങളുടെ വാർഡ് നമ്പർ പറയുക, ഉദാഹരണത്തിന് വാർഡ് 5.",
  },
  years: {
    en: "Please tell me the number of years, for example 10 years.",
    ml: "എത്ര വർഷം എന്ന് ഒരു സംഖ്യയായി പറയുക, ഉദാഹരണത്തിന് 10 വർഷം.",
  },
  name: {
    en: "A name shouldn't contain numbers. Please say the name again.",
    ml: "പേരിൽ അക്കങ്ങൾ ഉണ്ടാകരുത്. ദയവായി പേര് വീണ്ടും പറയുക.",
  },
};

const reject = (reasonKey, method = "rule") => ({
  valid: false,
  reason_en: REASONS[reasonKey].en,
  reason_ml: REASONS[reasonKey].ml,
  method,
});
const accept = (method, normalized) => ({ valid: true, method, ...(normalized ? { normalized } : {}) });

// "I don't know", "skip", "അറിയില്ല" and similar non-answers.
const NON_ANSWERS = [
  /^(i\s*)?(do\s*n[o']?t|dont)\s*know\b/i,
  /^no\s*idea\b/i,
  /^not\s*sure\b/i,
  /^(skip|pass|nothing|none|n\/?a)\.?$/i,
  /^(ariyilla|ariyila|ariyilaa|ariyathilla)\b/i,
  /^അറിയില്ല/,
  /^എനിക്ക്\s*അറിയില്ല/,
  /^ഒന്നുമില്ല$/,
];

const NUMBER_WORDS = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
  ഒന്ന്: 1, രണ്ട്: 2, മൂന്ന്: 3, നാല്: 4, അഞ്ച്: 5, ആറ്: 6, ഏഴ്: 7, എട്ട്: 8, ഒമ്പത്: 9, പത്ത്: 10,
};

// Numbers written as digits (Malayalam digits too), or simple number words
// such as "ten", "twenty five" or "അഞ്ച്".
function numbersIn(text) {
  const digits = (toAsciiDigits(text).replace(/(\d),(?=\d)/g, "$1").match(/\d+(\.\d+)?/g) || []).map(Number);
  if (digits.length) return digits;
  const words = text.toLowerCase().split(/[^a-z\u0d00-\u0d7f]+/).filter((w) => w in NUMBER_WORDS);
  if (!words.length) return [];
  // "twenty five" -> 25
  const [first, second] = words.map((w) => NUMBER_WORDS[w]);
  return [first >= 20 && first % 10 === 0 && second !== undefined && second < 10 ? first + second : first];
}

function fieldType(fieldKey = "") {
  const key = fieldKey.toLowerCase();
  if (/phone|mobile|contact_number/.test(key)) return "phone";
  if (/date|dob/.test(key)) return key.includes("birth") || key === "dob" ? "birthDate" : "date";
  if (/income|amount|salary/.test(key)) return "amount";
  if (/ward/.test(key)) return "ward";
  if (/years|duration/.test(key)) return "years";
  if (/(^|_)name(s)?$/.test(key) || /_name_|^name_/.test(key)) return "name";
  return "text";
}

function checkPhone(text) {
  let digits = toAsciiDigits(text).replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? accept("rule", digits) : reject("phone");
}

const MONTHS = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4,
  jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8,
  oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11,
  ജനുവരി: 0, ഫെബ്രുവരി: 1, മാർച്ച്: 2, ഏപ്രിൽ: 3, മെയ്: 4, ജൂൺ: 5, ജൂലൈ: 6,
  ഓഗസ്റ്റ്: 7, ആഗസ്റ്റ്: 7, സെപ്റ്റംബർ: 8, ഒക്ടോബർ: 9, നവംബർ: 10, ഡിസംബർ: 11,
};

// Best effort: returns a Date when day, month and year can all be read, else null.
function parseFullDate(text) {
  const t = toAsciiDigits(text).toLowerCase();
  let m = t.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})\b/); // 15/08/1990 (day first, as in India)
  if (m) return makeDate(+m[3], +m[2] - 1, +m[1]);
  m = t.match(/\b(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})\b/); // 1990-08-15
  if (m) return makeDate(+m[1], +m[2] - 1, +m[3]);
  const month = Object.keys(MONTHS).find((name) => t.includes(name));
  const year = t.match(/\b(\d{4})\b/);
  if (month && year) {
    const day = t.replace(year[1], "").match(/\b(\d{1,2})(st|nd|rd|th)?\b/);
    if (day) return makeDate(+year[1], MONTHS[month], +day[1]);
  }
  return null;
}

function makeDate(year, month, day) {
  const date = new Date(Date.UTC(year, month, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month && date.getUTCDate() === day ? date : null;
}

function checkDate(text, { birth, now }) {
  const yearMatch = toAsciiDigits(text).match(/\b(1[89]\d\d|2\d\d\d)\b/);
  if (!yearMatch) return reject("dateMissingYear");
  const year = Number(yearMatch[1]);
  const thisYear = now.getUTCFullYear();
  if (year > thisYear) return reject("dateFuture");
  if (year < thisYear - (birth ? 120 : 150)) return reject("dateTooOld");
  const full = parseFullDate(text);
  // Written as numbers (15/08/1990) but not a real day, such as 31/02/2020.
  if (!full && /\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4}\b|\b\d{4}[\/.\-]\d{1,2}[\/.\-]\d{1,2}\b/.test(toAsciiDigits(text))) {
    return reject("dateInvalid");
  }
  if (full && full.getTime() > now.getTime()) return reject("dateFuture");
  return accept("rule");
}

function checkByRules(text, fieldKey, now) {
  switch (fieldType(fieldKey)) {
    case "phone":
      return checkPhone(text);
    case "birthDate":
      return checkDate(text, { birth: true, now });
    case "date":
      return checkDate(text, { birth: false, now });
    case "amount":
      return numbersIn(text).length || /lakh|lac|thousand|crore|ലക്ഷം|ആയിരം|കോടി/i.test(text)
        ? accept("rule")
        : reject("amount");
    case "ward": {
      const ward = numbersIn(text)[0];
      return Number.isInteger(ward) && ward >= 1 && ward <= 100 ? accept("rule") : reject("ward");
    }
    case "years": {
      const years = numbersIn(text)[0];
      return Number.isFinite(years) && years >= 0 && years <= 120 ? accept("rule") : reject("years");
    }
    case "name":
      return /\d/.test(toAsciiDigits(text)) ? reject("name") : accept("rule");
    default:
      return accept("rule");
  }
}

async function checkWithGemini(text, { fieldLabel, question, serviceName }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const prompt = `You check answers in a voice helpdesk for a Kerala village Panchayat. A caller is applying for "${serviceName || "a Panchayat service"}".
They were asked for "${fieldLabel || "a detail"}"${question ? ` with the question: "${question}"` : ""}.
Speech-to-text heard this answer (Malayalam, English or Manglish): "${text}"

Decide if this is a usable answer to that question. Be lenient: spelling slips, informal wording,
short answers and answers in either language are fine. Mark it invalid ONLY if it clearly is not an
answer: off-topic, a question back, a refusal, meaningless words, or a value that is impossible for
this kind of detail.

Reply with JSON only: {"valid": true} or {"valid": false, "reason_en": "...", "reason_ml": "..."}.
Each reason is one short, polite sentence telling the caller what was wrong and what to say instead;
reason_ml is in Malayalam script.`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);
  try {
    const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" },
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.warn(`Gemini answer check returned ${res.status}, accepting the answer`);
      return null;
    }
    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    const parsed = JSON.parse(reply.replace(/^```(json)?|```$/g, "").trim());
    if (parsed.valid === true) return accept("gemini");
    if (parsed.valid === false) {
      const clean = (value, fallback) =>
        typeof value === "string" && value.trim() && value.length <= 300 ? value.trim() : fallback;
      return {
        valid: false,
        reason_en: clean(parsed.reason_en, "That doesn't seem to answer the question. Please try again."),
        reason_ml: clean(parsed.reason_ml, "അത് ചോദ്യത്തിനുള്ള ഉത്തരമായി തോന്നുന്നില്ല. ദയവായി വീണ്ടും പറയുക."),
        method: "gemini",
      };
    }
    return null;
  } catch (err) {
    console.warn("Gemini answer check failed, accepting the answer:", err.message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function checkAnswer(text, { fieldKey = "", fieldLabel = "", question = "", serviceName = "", now = new Date() } = {}) {
  const answer = String(text || "").trim();
  if (!answer) return reject("empty");
  if (NON_ANSWERS.some((pattern) => pattern.test(answer))) return reject("unknown");

  const ruleResult = checkByRules(answer, fieldKey, now);
  if (!ruleResult.valid) return ruleResult;

  const geminiResult = await checkWithGemini(answer, { fieldLabel, question, serviceName });
  if (geminiResult && !geminiResult.valid) return geminiResult;
  return geminiResult?.valid ? { ...geminiResult, ...(ruleResult.normalized ? { normalized: ruleResult.normalized } : {}) } : ruleResult;
}

module.exports = { MAX_ANSWER_LENGTH, checkAnswer, checkByRules, fieldType };
