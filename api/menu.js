// MEDIGUARD menu check (runs on Vercel). Takes a photo of a restaurant menu and a patient's Record ID,
// asks Google Gemini (free tier) which dishes suit that patient, and returns a red / orange / green list.
// Privacy: only the menu photo plus allergies, reactions, conditions and medicines go to Google: no name, phone or ID.
//   POST {id, image: "<base64 JPEG>", mime: "image/jpeg"}  (sent as text/plain JSON: one simple request, no preflight)

import { redis, reply } from "./_db.js";

// Free-tier model with image input; change it in Vercel's settings (GEMINI_MODEL) if Google retires it
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash"; // lite missed hidden triggers in testing
const DAILY_LIMIT = 20;            // menu scans per patient per day, so nobody can use up the free quota
const MAX_IMAGE = 4 * 1024 * 1024; // base64 characters; the page shrinks photos to well under this
const VERDICTS = ["avoid", "check", "ok"];

function prompt(p) {
  const line = (label, v) => `${label}: ${v || "none recorded"}`;
  return [
    "You help a patient decide what to order from the restaurant menu in this photo.",
    "Patient's medical information:",
    line("Allergies", p.al), line("Allergy reactions", p.r), line("Medical conditions", p.c), line("Current medicines", p.m),
    "",
    "For every dish you can read on the menu, give a verdict:",
    '- "avoid": the dish usually contains something the patient is allergic to, or is clearly bad for a listed condition or medicine.',
    '- "check": it might contain a problem ingredient, or you are unsure (for allergies, choose this whenever an allergen is possible).',
    '- "ok": no known risk for this patient\'s listed allergies, conditions or medicines. Never call a dish safe or guaranteed.',
    "Think like a careful dietitian: also flag hidden triggers that are well known for each condition, even when the menu does not name them.",
    "Examples: sulphites in wine, beer, cider, dried fruit, pickles and vinegar can trigger asthma; sugar and refined starch matter for diabetes;",
    "salt, pickles and processed meat for high blood pressure; grapefruit, alcohol or vitamin K-rich greens can interact with some medicines;",
    "nut, sesame, dairy, egg, gluten, soy, fish and shellfish are often hidden in sauces, pastes, batters, gravies and desserts.",
    'A known trigger for a listed condition is at least "check", never "ok".',
    "Give a reason of at most 15 words naming the ingredient and the allergy or condition it affects.",
    "Ignore prices, headings and anything that is not a dish. If the photo is not a readable menu, return no dishes and set readable to false.",
    'Reply with JSON only, no other text: {"readable": true, "dishes": [{"name": "...", "verdict": "avoid|check|ok", "reason": "..."}]}',
  ].join("\n");
}

// The model's reply as JSON; tolerates a ```json fence around it
function parseReply(text) {
  const s = text.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");
  const j = JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1));
  const dishes = (Array.isArray(j.dishes) ? j.dishes : []).slice(0, 80)
    .filter((d) => d && typeof d.name === "string" && d.name.trim())
    // anything other than a known verdict becomes "check": never show green by mistake
    .map((d) => ({ name: d.name.trim().slice(0, 80), verdict: VERDICTS.includes(d.verdict) ? d.verdict : "check", reason: String(d.reason || "").slice(0, 160) }));
  return { readable: j.readable !== false && dishes.length > 0, dishes };
}

export async function POST(request) {
  let body;
  try { body = JSON.parse(await request.text()); } catch { return reply({ error: "Bad request" }, 400); }
  if (!/^[A-Za-z0-9]{10}$/.test(body.id || "")) return reply({ error: "Save the patient to the database first: the menu check needs a Record ID" }, 400);
  if (!["image/jpeg", "image/png", "image/webp"].includes(body.mime) || typeof body.image !== "string" || !body.image)
    return reply({ error: "Send a JPG, PNG or WEBP photo" }, 415);
  if (body.image.length > MAX_IMAGE) return reply({ error: "Photo too large" }, 413);
  if (!process.env.GEMINI_API_KEY) return reply({ error: "The menu check is not set up yet (no Gemini key in Vercel)" }, 503);

  const raw = await redis("GET", "patient:" + body.id);
  if (!raw) return reply({ error: "No record with that ID" }, 404);
  const p = JSON.parse(raw);

  const day = "menu:" + body.id + ":" + new Date().toISOString().slice(0, 10);
  const used = await redis("INCR", day);
  if (used === 1) await redis("EXPIRE", day, 86400);
  if (used > DAILY_LIMIT) return reply({ error: `Daily limit reached (${DAILY_LIMIT} menu checks). Try again tomorrow.` }, 429);

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
    // low thinking: default thinking took ~2 minutes per menu
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt(p) }, { inline_data: { mime_type: body.mime, data: body.image } }] }],
      generationConfig: { thinkingConfig: { thinkingLevel: "low" } } }),
    signal: AbortSignal.timeout(50000),
  }).catch(() => null);
  if (!res) return reply({ error: "The AI took too long. Try again, or a clearer photo." }, 504);
  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
    const quota = res.status === 429;
    return reply({ error: quota ? "Google's free limit is used up for now. Try again later." : "The AI service failed: " + (out.error?.message || res.status) }, quota ? 429 : 502);
  }
  const text = (out.candidates?.[0]?.content?.parts || []).map((part) => part.text || "").join("");
  try {
    return reply(parseReply(text));
  } catch {
    return reply({ error: "The AI reply could not be read. Try a clearer photo." }, 502);
  }
}
