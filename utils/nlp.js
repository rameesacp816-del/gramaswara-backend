/**
 * Intent detection for Gramaswara.
 *
 * Two strategies are supported:
 *  1. Built-in keyword matcher (always available, no API key needed).
 *     Scores each service by counting how many of its keywords appear in
 *     the caller's transcript (English or Malayalam, case-insensitive).
 *  2. Google Gemini (optional). If GEMINI_API_KEY is set in .env, the raw
 *     transcript + the list of available services is sent to Gemini and
 *     asked to reply with just the matching service "key". If the call
 *     fails for any reason (no key, network error, bad response) the code
 *     silently falls back to the keyword matcher so the app never breaks.
 */

// NOTE: gemini-1.5-flash and gemini-2.0-flash have been retired by Google.
// gemini-flash-latest is a stable alias that always points at the current
// production Flash model, so this won't break again on the next model bump.
const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent";

function keywordMatch(text, services) {
  const normalized = text.toLowerCase();
  let best = { service: null, score: 0 };

  for (const service of services) {
    let score = 0;
    for (const kw of service.keywords) {
      if (normalized.includes(kw.toLowerCase())) score += 1;
    }
    if (score > best.score) {
      best = { service, score };
    }
  }

  if (!best.service || best.score === 0) {
    return { serviceKey: null, confidence: 0, method: "keyword" };
  }

  // crude confidence: 1 keyword hit = 0.6, 2+ = 0.9
  const confidence = best.score >= 2 ? 0.9 : 0.6;
  return { serviceKey: best.service.key, confidence, method: "keyword" };
}

async function geminiMatch(text, services) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const serviceList = services
    .map((s) => `- ${s.key}: ${s.name_en} (${s.name_ml})`)
    .join("\n");

  const prompt = `You are an intent classifier for a Malayalam voice helpdesk of an Indian village Panchayat.
The caller said (may be Malayalam, English, or transliterated Manglish): "${text}"

Available services:
${serviceList}

Reply with ONLY the matching service key from the list above, nothing else.
If nothing matches, reply with exactly: none`;

  try {
    const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });

    if (!res.ok) {
      console.warn(`Gemini API returned ${res.status}, falling back to keyword matcher`);
      return null;
    }
    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text
      ?.trim()
      ?.toLowerCase();

    if (!reply || reply === "none") return { serviceKey: null, confidence: 0, method: "gemini" };

    const match = services.find((s) => s.key === reply);
    if (!match) return null;

    return { serviceKey: match.key, confidence: 0.85, method: "gemini" };
  } catch (err) {
    console.warn("Gemini intent detection failed, falling back to keywords:", err.message);
    return null;
  }
}

async function detectIntent(text, services) {
  if (process.env.GEMINI_API_KEY) {
    const geminiResult = await geminiMatch(text, services);
    if (geminiResult) return geminiResult;
  }
  return keywordMatch(text, services);
}

/**
 * AI spelling-assist for names/addresses captured by voice.
 * Speech-to-text on names is the most error-prone part of a voice flow
 * (proper nouns, place names, Manglish spellings), so before reading a
 * captured field back for confirmation we ask Gemini to gently fix likely
 * transcription slips WITHOUT changing the actual content/meaning.
 * If there's no API key, or the call fails, we return the original text
 * untouched (with corrected === original) so the flow never breaks.
 */
async function correctSpelling(text, { lang = "ml", fieldLabel = "" } = {}) {
  const original = (text || "").trim();
  const fallback = { original, corrected: original, changed: false, method: "none" };
  if (!original) return fallback;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fallback;

  const languageName = lang.startsWith("ml") ? "Malayalam" : "English";
  const prompt = `You are a spelling-correction assistant for a voice helpdesk in Kerala, India.
A caller's speech-to-text transcription for the field "${fieldLabel || "answer"}" produced this text
(it may be Malayalam script, English, or Manglish transliteration): "${original}"

Fix ONLY likely speech-recognition spelling mistakes (garbled letters, wrongly split/joined words,
common Manglish-to-Malayalam transliteration slips). Preserve names, numbers, and meaning exactly —
do not translate, do not rephrase, do not add or remove information, do not change the language of
the text. The expected language is ${languageName}.

Reply with ONLY the corrected text and nothing else. If it already looks correct, reply with the
original text unchanged.`;

  try {
    const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
      }),
    });

    if (!res.ok) {
      console.warn(`Gemini spelling-correction returned ${res.status}, using original text`);
      return fallback;
    }

    const data = await res.json();
    const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!reply) return fallback;

    // sanity guard: if Gemini's reply is wildly different in length from the
    // original (e.g. it answered a question instead of correcting spelling),
    // trust the original transcript instead.
    const lengthRatio = reply.length / Math.max(original.length, 1);
    if (lengthRatio > 2.5 || lengthRatio < 0.4) return fallback;

    return {
      original,
      corrected: reply,
      changed: reply !== original,
      method: "gemini",
    };
  } catch (err) {
    console.warn("Gemini spelling-correction failed, using original text:", err.message);
    return fallback;
  }
}

// Detects whether the caller asked to continue in Malayalam or English,
// e.g. in response to "Say English or Malayalam / ഇംഗ്ലീഷ് അല്ലെങ്കിൽ
// മലയാളം എന്ന് പറയുക". Tries Gemini first (handles Manglish/mixed
// phrasing like "can we do malayalam" better), then falls back to a
// plain keyword check so this never depends on the network/API key.
async function detectLanguageChoice(text) {
  const normalized = (text || "").toLowerCase().trim();
  if (!normalized) return { lang: null, method: "none" };

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    const prompt = `A caller to a Kerala Panchayat voice helpdesk was asked to choose between
Malayalam and English for the rest of the call. They said: "${text}"

Reply with ONLY one word: "ml" if they chose Malayalam, "en" if they chose English,
or "unclear" if you cannot tell.`;
    try {
      const res = await fetch(`${GEMINI_URL}?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      });
      if (res.ok) {
        const data = await res.json();
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()?.toLowerCase();
        if (reply === "ml" || reply === "en") {
          return { lang: reply, method: "gemini" };
        }
        if (reply === "unclear") {
          return { lang: null, method: "gemini" };
        }
      } else {
        console.warn(`Gemini language-choice detection returned ${res.status}, falling back to keywords`);
      }
    } catch (err) {
      console.warn("Gemini language-choice detection failed, falling back to keywords:", err.message);
    }
  }

  const englishWords = ["english", "eng", "inglish"];
  const malayalamWords = ["malayalam", "മലയാളം", "malayalm", "mal"];
  if (englishWords.some((w) => normalized.includes(w))) return { lang: "en", method: "keyword" };
  if (malayalamWords.some((w) => normalized.includes(w))) return { lang: "ml", method: "keyword" };
  return { lang: null, method: "keyword" };
}

// Simple yes/no detector across English + Malayalam (Manglish included).
// Negatives are checked first and English/Manglish words are matched as whole
// words, so "not correct", "incorrect" and "ശരിയല്ല" (not right) count as "no"
// even though they contain "correct" or "ശരി", and "book" is not read as "ok".
const YES_WORDS = ["yes", "yeah", "yep", "yup", "correct", "right", "confirm", "confirmed", "ok", "okay",
  "sure", "aam", "athe", "athey", "sheri", "shari", "seri", "undu", "uvvu"];
const NO_WORDS = ["no", "nope", "nah", "not", "wrong", "incorrect", "cancel", "alla", "illa", "venda",
  "sheriyalla", "shariyalla", "thettanu", "thettu"];
const YES_ML = ["ശരി", "അതെ", "ഉവ്വ്", "ഓക്കെ", "നല്ലത്"];

// Malayalam negatives: അല്ല / ഇല്ല / വേണ്ട, words ending in the negative suffix
// (ശരിയല്ല "not right", കിട്ടിയില്ല), and തെറ്റ് "wrong". Matched per word so
// നല്ല ("good") and എല്ലാം ("all") are not mistaken for "no".
function isMalayalamNegative(word) {
  return ["അല്ല", "ഇല്ല", "വേണ്ട"].includes(word) ||
    word.endsWith("യല്ല") || word.endsWith("ില്ല") || word.startsWith("തെറ്റ");
}

function detectYesNo(text) {
  const normalized = text.toLowerCase().trim();
  const words = normalized.split(/[^a-z']+/).filter(Boolean);
  const mlWords = normalized.split(/[^\u0d00-\u0d7f]+/).filter(Boolean);
  if (mlWords.some(isMalayalamNegative) || words.some((w) => NO_WORDS.includes(w) || w === "don't" || w === "isn't")) {
    return "no";
  }
  if (YES_ML.some((w) => normalized.includes(w)) || words.some((w) => YES_WORDS.includes(w))) return "yes";
  return "unclear";
}

module.exports = { detectIntent, keywordMatch, detectYesNo, correctSpelling, detectLanguageChoice };
