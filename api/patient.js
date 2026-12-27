// MEDIGUARD patient records (runs on Vercel). Database: Upstash Redis, through ./_db.js.
//   GET  /api/patient?id=XXXXXXXXXX                    -> one record (anyone with the ID, like tapping the band)
//   POST {action:"save", password, id?, base?, record, pin?} -> admin: creates or updates a record (and the patient's PIN)
//   POST {action:"list", password}                      -> admin: all patients
//   POST {action:"login", id, pin}                      -> patient: their own record
//   POST {action:"update", id, pin, base?, record}       -> patient: changes their own details (not reports)
// base = the record's "updated" time when it was opened. If someone saved it since, the save is refused (409),
// so an old copy can't overwrite a newer allergy or medicine.
// Records use the same short field names as the tag link (n = name, al = allergies, ...).
import { redis, reply, safe, isId, teamCheck, tooMany, hashPin } from "./_db.js";

// The tap card's green Call button needs this number, so no record is saved without it.
// 7+ digits: a country code alone ("+91") is not a phone number.
const hasPhone = (s) => (s || "").replace(/\D/g, "").length >= 7;
const NEED_PHONE = "Add an emergency phone number: the card's Call button needs it";
const FIELDS = ["n","a","b","al","c","m","no","en","ep","r","h","s","d","dp","ho","v","i","x","rp"];
const isPin = (pin) => /^\d{6}$/.test(pin || "");

// 10 random letters/digits: about 58 bits, so IDs can't be guessed
function newId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; // no 0/O, 1/l/I look-alikes
  return [...crypto.getRandomValues(new Uint8Array(10))].map((b) => chars[b % chars.length]).join("");
}

// Only known fields, trimmed and capped; reports keep only lines whose link is a normal https link
function cleanRecord(input) {
  const rec = {};
  for (const k of FIELDS) { const v = String(input?.[k] ?? "").trim().slice(0, 3000); if (v) rec[k] = v; }
  if (rec.rp) {
    rec.rp = rec.rp.split("\n").filter((line) => /^https:\/\//i.test(line.slice(line.lastIndexOf("|") + 1).trim())).join("\n");
    if (!rec.rp) delete rec.rp;
  }
  return rec;
}

const changedSince = (rec, base) => base !== undefined && (rec?.updated || "") !== base;

// Patient login check: 5 wrong PINs for one ID -> that ID is locked for 15 minutes.
// Returns {rec} when allowed, or {res} with the reply to send back.
async function patientCheck(id, pin) {
  if (!isId(id) || !isPin(pin)) return { res: reply({ error: "Enter your 10-character ID and 6-digit PIN" }, 400) };
  const key = "fail:pin:" + id;
  if (await tooMany(key, 5)) return { res: reply({ error: "Too many wrong PINs. Wait 15 minutes, or ask your MEDIGUARD admin." }, 429) };
  const stored = await redis("GET", "pin:" + id);
  if (!stored || stored !== (await hashPin(id, pin))) return { res: reply({ error: "Wrong ID or PIN" }, 401) };
  await redis("DEL", key);
  const raw = await redis("GET", "patient:" + id);
  return raw ? { rec: JSON.parse(raw) } : { res: reply({ error: "No record with that ID" }, 404) };
}

export const GET = safe(async (request) => {
  const id = new URL(request.url).searchParams.get("id");
  if (!isId(id)) return reply({ error: "Bad record ID" }, 400);
  const rec = await redis("GET", "patient:" + id);
  return rec ? reply(JSON.parse(rec)) : reply({ error: "No record with that ID" }, 404);
});

// The body is sent as plain text (JSON inside), so the browser makes one simple request with no extra "preflight".
export const POST = safe(async (request) => {
  let body;
  try { body = JSON.parse(await request.text()) || {}; } catch { return reply({ error: "Bad request" }, 400); }

  // ---- Patient actions (ID + PIN) ----
  if (body.action === "login" || body.action === "update") {
    const { rec, res } = await patientCheck(body.id, body.pin);
    if (res) return res;
    if (body.action === "login") return reply(rec);
    if (changedSince(rec, body.base)) return reply({ error: "Your record was updated after you opened it. Reload this page to get the newest details, then make your change again." }, 409);
    const next = cleanRecord(body.record);
    if (!next.n) return reply({ error: "Your name can't be empty" }, 400);
    if (!next.al) return reply({ error: 'Allergies can\'t be empty: write "None" if you have none' }, 400);
    if (!hasPhone(next.ep)) return reply({ error: NEED_PHONE }, 400);
    if (rec.rp) next.rp = rec.rp; else delete next.rp; // reports are added by the admin only
    next.updated = new Date().toISOString();
    next.by = "patient";
    await redis("SET", "patient:" + body.id, JSON.stringify(next));
    return reply({ updated: next.updated });
  }

  // ---- Admin actions (admin password, with lock-out) ----
  const denied = await teamCheck(request, body.password);
  if (denied) return denied;

  if (body.action === "list") {
    const ids = (await redis("SMEMBERS", "patients")) || [];
    const recs = ids.length ? await redis("MGET", ...ids.map((id) => "patient:" + id)) : [];
    const patients = ids.map((id, k) => { const p = recs[k] ? JSON.parse(recs[k]) : {}; return { id, name: p.n || "(no name)", updated: p.updated || "", by: p.by || "team" }; });
    return reply({ patients: patients.sort((a, b) => b.updated.localeCompare(a.updated)) });
  }

  if (body.action === "save") {
    if (body.pin && !isPin(body.pin)) return reply({ error: "The patient PIN must be exactly 6 digits" }, 400);
    const rec = cleanRecord(body.record);
    if (!hasPhone(rec.ep)) return reply({ error: NEED_PHONE }, 400);
    const id = isId(body.id) ? body.id : newId(); // same ID = edit the existing record
    if (body.base !== undefined && isId(body.id)) {
      const old = await redis("GET", "patient:" + id);
      if (old && changedSince(JSON.parse(old), body.base)) return reply({ error: "This form doesn't have the record's newest version." }, 409);
    }
    rec.updated = new Date().toISOString();
    rec.by = "team";
    await redis("SET", "patient:" + id, JSON.stringify(rec));
    await redis("SADD", "patients", id);
    if (body.pin) { await redis("SET", "pin:" + id, await hashPin(id, body.pin)); await redis("DEL", "fail:pin:" + id); }
    return reply({ id, updated: rec.updated, pinSet: !!body.pin, hasPin: !!body.pin || !!(await redis("GET", "pin:" + id)) });
  }
  return reply({ error: "Unknown action" }, 400);
});
