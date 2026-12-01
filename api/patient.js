// MEDIGUARD patient records (runs on Vercel). Database: Upstash Redis, talked to with plain fetch.
//   GET  /api/patient?id=XXXXXXXXXX        -> one record (anyone with the ID, like tapping the band)
//   POST {action:"save", password, id?, record} -> creates or updates a record, returns its ID
//   POST {action:"list", password}             -> all patients (team only)
// Records use the same short field names as the tag link (n = name, al = allergies, ...).

const SITE = "https://paarth-khandelwal.github.io"; // only our own pages may call this
const DB_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;   // set by Vercel when the
const DB_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN; // database is connected
const FIELDS = ["n","a","b","al","c","m","no","en","ep","r","h","s","d","dp","ho","v","i","x","rp"];

async function redis(...command) {
  const res = await fetch(DB_URL, { method: "POST", headers: { Authorization: "Bearer " + DB_TOKEN }, body: JSON.stringify(command) });
  const out = await res.json();
  if (out.error) throw new Error(out.error);
  return out.result;
}
const reply = (body, status = 200) => Response.json(body, { status, headers: { "Access-Control-Allow-Origin": SITE } });
const isId = (id) => /^[A-Za-z0-9]{10}$/.test(id || "");
// 10 random letters/digits: about 58 bits, so IDs can't be guessed
function newId() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; // no 0/O, 1/l/I look-alikes
  return [...crypto.getRandomValues(new Uint8Array(10))].map((b) => chars[b % chars.length]).join("");
}

export async function GET(request) {
  const id = new URL(request.url).searchParams.get("id");
  if (!isId(id)) return reply({ error: "Bad record ID" }, 400);
  const rec = await redis("GET", "patient:" + id);
  return rec ? reply(JSON.parse(rec)) : reply({ error: "No record with that ID" }, 404);
}

// The body is sent as plain text (JSON inside), so the browser makes one simple request with no extra "preflight".
export async function POST(request) {
  let body;
  try { body = JSON.parse(await request.text()); } catch { return reply({ error: "Bad request" }, 400); }
  if (!process.env.TEAM_PASSWORD || body.password !== process.env.TEAM_PASSWORD)
    return reply({ error: "Wrong team password" }, 401);

  if (body.action === "list") {
    const ids = (await redis("SMEMBERS", "patients")) || [];
    const recs = ids.length ? await redis("MGET", ...ids.map((id) => "patient:" + id)) : [];
    const patients = ids.map((id, k) => { const p = recs[k] ? JSON.parse(recs[k]) : {}; return { id, name: p.n || "(no name)", updated: p.updated || "" }; });
    return reply({ patients: patients.sort((a, b) => b.updated.localeCompare(a.updated)) });
  }

  if (body.action === "save") {
    const rec = {};
    for (const k of FIELDS) { const v = String(body.record?.[k] ?? "").trim().slice(0, 3000); if (v) rec[k] = v; }
    // Reports: one per line, "name | link"; keep only lines whose link is a normal https link
    if (rec.rp) {
      rec.rp = rec.rp.split("\n").filter((line) => /^https:\/\//i.test(line.slice(line.lastIndexOf("|") + 1).trim())).join("\n");
      if (!rec.rp) delete rec.rp;
    }
    rec.updated = new Date().toISOString();
    const id = isId(body.id) ? body.id : newId(); // same ID = edit the existing record
    await redis("SET", "patient:" + id, JSON.stringify(rec));
    await redis("SADD", "patients", id);
    return reply({ id, updated: rec.updated });
  }
  return reply({ error: "Unknown action" }, 400);
}
