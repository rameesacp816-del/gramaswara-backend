const express = require("express");
const router = express.Router();

/**
 * GET /api/tts?text=...&lang=ml
 *
 * Cloud text-to-speech fallback for when the caller's browser/device has
 * no installed Malayalam speech voice (window.speechSynthesis returns no
 * "ml-IN" voice on most Windows/Android setups). The client (see
 * useSpeechSynthesis.js) tries the native browser voice first and only
 * calls this route when that isn't available, so this keeps the app
 * working without a paid TTS subscription.
 *
 * It proxies Google Translate's public "translate_tts" endpoint (the same
 * one Google Translate's own "listen" button uses) because it supports
 * Malayalam (`tl=ml`) out of the box with no API key. This is an
 * unofficial endpoint, not a documented/paid Google Cloud API, so:
 *  - it has an undocumented per-request text-length limit (~200 chars) —
 *    handled below by splitting long text into chunks and concatenating
 *    the returned MP3s,
 *  - it can rate-limit or change without notice, which is why the client
 *    always falls back to silent/text-only mode if this route fails.
 *
 * To upgrade this later to a paid, guaranteed-uptime service, swap the
 * fetch() below for Google Cloud Text-to-Speech
 * (https://cloud.google.com/text-to-speech) using a service-account key,
 * or Sarvam AI / AI4Bharat, which offer higher-quality Indian-language
 * (including Malayalam) voices built for exactly this use case.
 */

const MAX_CHUNK = 180; // stay safely under the ~200 char undocumented limit

function splitIntoChunks(text) {
  const chunks = [];
  let remaining = text.trim();

  while (remaining.length > 0) {
    if (remaining.length <= MAX_CHUNK) {
      chunks.push(remaining);
      break;
    }
    // try to break on the last sentence/space boundary before MAX_CHUNK
    let cut = remaining.lastIndexOf(" ", MAX_CHUNK);
    if (cut <= 0) cut = MAX_CHUNK;
    chunks.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut).trim();
  }

  return chunks;
}

router.get("/", async (req, res) => {
  const { text, lang } = req.query;

  if (!text || !text.trim()) {
    return res.status(400).json({ message: "text is required" });
  }

  const targetLang = (lang || "ml").split("-")[0]; // "ml-IN" -> "ml"
  const chunks = splitIntoChunks(text).slice(0, 12); // hard safety cap

  try {
    const buffers = await Promise.all(
      chunks.map(async (chunk, idx) => {
        const url =
          "https://translate.google.com/translate_tts" +
          `?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(targetLang)}` +
          `&q=${encodeURIComponent(chunk)}&idx=${idx}&total=${chunks.length}&textlen=${chunk.length}`;

        const upstream = await fetch(url, {
          headers: {
            // Google's public web player sends a normal browser UA; without
            // one this endpoint reliably returns 403.
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
            Referer: "https://translate.google.com/",
          },
        });

        if (!upstream.ok) {
          throw new Error(`upstream TTS returned ${upstream.status}`);
        }
        const arrayBuffer = await upstream.arrayBuffer();
        return Buffer.from(arrayBuffer);
      })
    );

    const audio = Buffer.concat(buffers);
    res.set("Content-Type", "audio/mpeg");
    res.set("Cache-Control", "no-store");
    res.send(audio);
  } catch (err) {
    console.warn("Cloud TTS proxy failed:", err.message);
    res.status(502).json({ message: "Cloud voice service unavailable" });
  }
});

module.exports = router;
