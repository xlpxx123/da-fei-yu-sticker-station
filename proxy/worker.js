// Da Fei Yu Sticker Station — Mood Match proxy (Cloudflare Worker)
//
// Why a proxy: the station is a static page, so the Nebius API key must never
// ship in frontend code. This Worker holds the key as a secret and exposes a
// single endpoint:
//
//   POST /mood   { "text": "rough day at work" }
//   -> 200       { "emotion": "cry", "confidence": 0.86 }
//
// The Worker calls Nebius Token Factory (OpenAI-compatible) with an open
// model and asks it to classify the sentence into one of the station's 16
// sticker emotions. On any failure (timeout, low confidence, bad JSON) it
// returns 502 and the frontend falls back to its local keyword matcher, so
// Mood Match never breaks for visitors.
//
// Deploy:
//   wrangler secret put NEBIUS_API_KEY
//   wrangler deploy

const EMOTIONS = [
  "laugh", "cry", "speechless", "shock", "like", "ok", "thanks", "night",
  "angry", "heart", "shy", "melon", "cheer", "confused", "beg", "giggle",
];

const MODEL = "meta-llama/Llama-3.3-70B-Instruct";
const API_URL = "https://api.tokenfactory.nebius.com/v1/chat/completions";
const TIMEOUT_MS = 2500;
const MIN_CONFIDENCE = 0.55;

const SYSTEM_PROMPT = [
  "You classify a short sentence about someone's mood into exactly one sticker emotion.",
  "Allowed emotions: " + EMOTIONS.join(", ") + ".",
  "Meanings: laugh=joy/laughter, cry=sad/hurt/exhausted, speechless=exasperated/can't even,",
  "shock=surprised/unbelievable, like=approval/great job, ok=acknowledged/got it,",
  "thanks=gratitude, night=sleepy/goodnight, angry=furious, heart=love/affection,",
  "shy=embarrassed, melon=watching drama/eating popcorn, cheer=encouragement,",
  "confused=puzzled, beg=pleading/asking a favor, giggle=mischievous giggling.",
  'Reply with JSON only: {"emotion": "<one allowed emotion>", "confidence": <0..1>}.',
].join(" ");

export default {
  async fetch(request, env) {
    if (request.method !== "POST") {
      return json({ error: "method_not_allowed" }, 405);
    }
    let text;
    try {
      const body = await request.json();
      text = String(body.text || "").slice(0, 200).trim();
    } catch {
      return json({ error: "bad_json" }, 400);
    }
    if (!text) return json({ error: "empty_text" }, 400);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(API_URL, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + env.NEBIUS_API_KEY,
        },
        body: JSON.stringify({
          model: MODEL,
          temperature: 0,
          max_tokens: 60,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: text },
          ],
        }),
      });
      if (!res.ok) return json({ error: "upstream_" + res.status }, 502);
      const data = await res.json();
      const parsed = JSON.parse(data.choices[0].message.content);
      if (!EMOTIONS.includes(parsed.emotion)) {
        return json({ error: "bad_emotion" }, 502);
      }
      const confidence = Number(parsed.confidence) || 0;
      if (confidence < MIN_CONFIDENCE) {
        return json({ error: "low_confidence", confidence }, 502);
      }
      return json({ emotion: parsed.emotion, confidence });
    } catch {
      return json({ error: "upstream_failed" }, 502);
    } finally {
      clearTimeout(timer);
    }
  },
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
