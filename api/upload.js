// MEDIGUARD report upload (runs on Vercel, not on GitHub Pages).
// The builder sends one PDF or photo plus the admin password; we store it in Vercel Blob
// and send back its link, which then goes inside the patient's detailed link.
import { put } from "@vercel/blob";
import { reply, safe, teamCheck } from "./_db.js";

const TYPES = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX = 4 * 1024 * 1024; // Vercel functions accept about 4.5 MB per request

export const POST = safe(async (request) => {
  let form;
  try { form = await request.formData(); } catch { return reply({ error: "Send the file as a form" }, 400); }

  // Admin password (TEAM_PASSWORD in Vercel), with lock-out after 10 wrong tries. Without it anyone could fill our storage.
  const denied = await teamCheck(request, form.get("password"));
  if (denied) return denied;

  const file = form.get("file");
  if (!file || typeof file === "string") return reply({ error: "No file chosen" }, 400);
  if (!TYPES[file.type]) return reply({ error: "Only PDF, JPG, PNG or WEBP files" }, 415);
  if (file.size > MAX) return reply({ error: "File is over 4 MB. Take a smaller photo or compress the PDF." }, 413);

  // Random letters are added to the name, so one report's link can't be guessed from another's
  const blob = await put("reports/report." + TYPES[file.type], file, {
    access: "public", contentType: file.type, addRandomSuffix: true,
  });
  return reply({ url: blob.url });
});
