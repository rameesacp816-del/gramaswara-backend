const express = require("express");
const Service = require("../models/Service");
const { detectIntent, detectYesNo, correctSpelling, detectLanguageChoice } = require("../utils/nlp");

const router = express.Router();

// POST /api/assistant/detect-intent
// body: { text: "I want a residence certificate" }
// Figures out which Panchayat service the caller is asking for.
router.post("/detect-intent", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ message: "text is required" });
    }

    const services = await Service.find();
    const result = await detectIntent(text, services);

    if (!result.serviceKey) {
      return res.json({ matched: false });
    }

    const service = services.find((s) => s.key === result.serviceKey);
    res.json({
      matched: true,
      confidence: result.confidence,
      method: result.method,
      service,
    });
  } catch (err) {
    res.status(500).json({ message: "Intent detection failed", error: err.message });
  }
});

// POST /api/assistant/detect-yesno
// body: { text: "yes that's correct" }
router.post("/detect-yesno", (req, res) => {
  const { text } = req.body;
  if (!text || !text.trim()) {
    return res.status(400).json({ message: "text is required" });
  }
  res.json({ answer: detectYesNo(text) });
});

// POST /api/assistant/correct-spelling
// body: { text: "raamesh kumaar", lang: "ml", fieldLabel: "Full name" }
// Uses Gemini (if GEMINI_API_KEY is set) to gently fix likely
// speech-to-text spelling mistakes before reading a field back to the
// caller for confirmation. Always safe to call: falls back to returning
// the original text unchanged if no key is set or the call fails.
router.post("/correct-spelling", async (req, res) => {
  const { text, lang, fieldLabel } = req.body;
  if (!text || !text.trim()) {
    return res.status(400).json({ message: "text is required" });
  }
  const result = await correctSpelling(text, { lang, fieldLabel });
  res.json(result);
});

// POST /api/assistant/detect-language
// body: { text: "let's do malayalam" }
// Detects whether the caller chose Malayalam or English for the call,
// using Gemini (if configured) with a keyword fallback.
router.post("/detect-language", async (req, res) => {
  const { text } = req.body;
  if (!text || !text.trim()) {
    return res.status(400).json({ message: "text is required" });
  }
  const result = await detectLanguageChoice(text);
  res.json(result);
});

module.exports = router;
