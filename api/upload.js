// MEDIGUARD report upload (runs on Vercel, not on GitHub Pages).
// The builder sends one PDF or photo plus the team password; we store it in Vercel Blob
// and send back its link, which then goes inside the patient's detailed link.
import { put } from "@vercel/blob";

const SITE = "https://paarth-khandelwal.github.io"; // only our own builder may call this
const TYPES = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX = 4 * 1024 * 1024; // Vercel functions accept about 4.5 MB per request

const reply = (body, status = 200) =>
  Response.json(body, { status, headers: { "Access-Control-Allow-Origin": SITE } });

export async function POST(request) {
  let form;
  try { form = await request.formData(); } catch { return reply({ error: "Send the file as a form" }, 400); }

  // Team password, set by the team in Vercel's settings (TEAM_PASSWORD). Without it anyone could fill our storage.
  if (!process.env.TEAM_PASSWORD || form.get("password") !== process.env.TEAM_PASSWORD)
    return reply({ error: "Wrong team password" }, 401);

  const file = form.get("file");
  if (!file || typeof file === "string") return reply({ error: "No file chosen" }, 400);
  if (!TYPES[file.type]) return reply({ error: "Only PDF, JPG, PNG or WEBP files" }, 415);
  if (file.size > MAX) return reply({ error: "File is over 4 MB. Take a smaller photo or compress the PDF." }, 413);

  // Random letters are added to the name, so one report's link can't be guessed from another's
  const blob = await put("reports/report." + TYPES[file.type], file, {
    access: "public", contentType: file.type, addRandomSuffix: true,
  });
  return reply({ url: blob.url });
}
