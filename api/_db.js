// Shared by the MEDIGUARD server functions. Vercel does not turn files starting with "_" into web addresses.

export const SITE = "https://paarth-khandelwal.github.io"; // only our own pages may call the functions
const DB_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;   // set by Vercel when the
const DB_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN; // database is connected

// One Upstash Redis command over plain fetch, e.g. redis("GET", "patient:abc")
export async function redis(...command) {
  const res = await fetch(DB_URL, { method: "POST", headers: { Authorization: "Bearer " + DB_TOKEN }, body: JSON.stringify(command) });
  const out = await res.json();
  if (out.error) throw new Error(out.error);
  return out.result;
}

export const reply = (body, status = 200) => Response.json(body, { status, headers: { "Access-Control-Allow-Origin": SITE } });
// Wraps a handler: if the database or storage doesn't answer, the page still gets a clear message instead of a bare "500"
export const safe = (handler) => async (request) => {
  try { return await handler(request); } catch (e) {
    console.error(e); // details go to Vercel's logs only
    return reply({ error: "The MEDIGUARD server has a problem. Try again in a minute." }, 503);
  }
};
export const isId = (id) => /^[A-Za-z0-9]{10}$/.test(id || "");

// Lock-out after too many wrong passwords or PINs in 15 minutes. Each try is counted before it is checked,
// so guesses sent at the same moment can't slip past the limit. A right answer clears the count (DEL).
const WINDOW = 900;
export async function tooMany(key, max) {
  await redis("SET", key, 0, "EX", WINDOW, "NX"); // starts the 15 minutes, only if not already running
  return (await redis("INCR", key)) > max;
}

// The caller's internet address (Vercel puts it first in x-forwarded-for)
export const callerIp = (request) => (request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();

// Admin password check with lock-out: 10 wrong tries from one address -> blocked for 15 minutes.
// Returns null when allowed, or the reply to send back.
export async function teamCheck(request, password) {
  const key = "fail:team:" + callerIp(request);
  if (await tooMany(key, 10)) return reply({ error: "Too many wrong passwords. Wait 15 minutes." }, 429);
  if (!process.env.TEAM_PASSWORD || password !== process.env.TEAM_PASSWORD) return reply({ error: "Wrong admin password" }, 401);
  await redis("DEL", key);
  return null;
}

// A patient's 6-digit PIN is stored only as a slow hash (PBKDF2), never as the PIN itself
export async function hashPin(id, pin) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode("mediguard:" + id), iterations: 100000 }, key, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
