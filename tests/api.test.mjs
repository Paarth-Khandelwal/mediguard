// Tests for the MEDIGUARD server functions, with stand-ins for the database and Google. Run: npm test
// (api/upload.js is not covered here: it needs the @vercel/blob package installed.)
const store = new Map(), sets = new Map();
let google = { status: 200, reply: null, sent: null };
globalThis.fetch = async (url, opts) => {
  if (String(url).startsWith("https://generativelanguage")) {
    google.sent = { url: String(url), headers: opts.headers, body: opts.body };
    return { ok: google.status === 200, status: google.status, json: async () => google.reply };
  }
  const [cmd, ...a] = JSON.parse(opts.body); let result = null; // stand-in for Upstash Redis
  if (cmd === "GET") result = store.get(a[0]) ?? null;
  else if (cmd === "SET") { if (!a.includes("NX") || !store.has(a[0])) { store.set(a[0], a[1]); result = "OK"; } }
  else if (cmd === "DEL") result = store.delete(a[0]) ? 1 : 0;
  else if (cmd === "MGET") result = a.map((k) => store.get(k) ?? null);
  else if (cmd === "INCR") { result = (Number(store.get(a[0])) || 0) + 1; store.set(a[0], String(result)); }
  else if (cmd === "EXPIRE") result = 1;
  else if (cmd === "SADD") { const s = sets.get(a[0]) || new Set(); a.slice(1).forEach((x) => s.add(x)); sets.set(a[0], s); result = 1; }
  else if (cmd === "SMEMBERS") result = [...(sets.get(a[0]) || [])];
  return { json: async () => ({ result }) };
};
process.env.KV_REST_API_URL = "https://fake-db"; process.env.KV_REST_API_TOKEN = "t";
process.env.TEAM_PASSWORD = "team-pw"; process.env.GEMINI_API_KEY = "test-key";
const patient = await import("../api/patient.js");
const menu = await import("../api/menu.js");

let fails = 0;
const ok = (name, cond) => { if (!cond) fails++; console.log((cond ? "PASS " : "FAIL ") + name); };
const req = (body, ip = "1.1.1.1") => new Request("http://x/api", { method: "POST", headers: { "x-forwarded-for": ip }, body: typeof body === "string" ? body : JSON.stringify(body) });
const call = async (fn, body, ip) => { const r = await fn(req(body, ip)); return [r.status, await r.json(), r]; };
const get = async (id) => { const r = await patient.GET(new Request("http://x/api/patient?id=" + id)); return [r.status, await r.json()]; };

// ---- Team: save with PIN ----
let [s, j] = await call(patient.POST, { action: "save", password: "team-pw", pin: "482915", record: { n: "Meera Shah", al: "Peanuts", c: "Type 2 diabetes", ep: "+91 99000 67890", rp: "X-ray | https://a.example/x.jpg\nBad | javascript:alert(1)", zz: "junk" } });
ok("team save -> 10-char ID", s === 200 && /^[A-Za-z0-9]{10}$/.test(j.id) && j.pinSet);
const id = j.id;
[s, j] = await get(id);
ok("record stored, unknown field dropped, bad report link dropped", j.n === "Meera Shah" && !("zz" in j) && j.rp === "X-ray | https://a.example/x.jpg");
ok("PIN stored only as a hash", store.get("pin:" + id) && !store.get("pin:" + id).includes("482915"));
[s] = await call(patient.POST, { action: "save", password: "team-pw", pin: "12ab", record: { n: "X" } });
ok("PIN that is not 6 digits refused", s === 400);
[s, j] = await call(patient.POST, { action: "save", password: "team-pw", record: { n: "No Phone", al: "None", ep: "+91" } });
ok("team save without an emergency phone refused", s === 400 && /phone/.test(j.error));

// ---- Patient: login and update ----
[s, j] = await call(patient.POST, { action: "login", id, pin: "482915" });
ok("patient login with right PIN returns the record", s === 200 && j.al === "Peanuts");
[s, j] = await call(patient.POST, { action: "update", id, pin: "482915", record: { n: "Meera Shah", al: "Peanuts, shellfish", c: "Type 2 diabetes", ep: "+91 99000 67890", rp: "Fake | https://evil.example/x" } });
ok("patient update saved", s === 200);
[s, j] = await get(id);
ok("patient change visible, marked by patient", j.al === "Peanuts, shellfish" && j.by === "patient");
ok("patient cannot change reports", j.rp === "X-ray | https://a.example/x.jpg");
[s, j] = await call(patient.POST, { action: "update", id, pin: "482915", record: { n: "Meera Shah", al: "" } });
ok('empty allergies refused (must write "None")', s === 400);
[s, j] = await call(patient.POST, { action: "update", id, pin: "482915", record: { n: "Meera Shah", al: "Peanuts", ep: "" } });
ok("patient cannot remove the emergency phone", s === 400);
[s, j] = await call(patient.POST, { action: "update", id: "AAAAAAAAAA", pin: "482915", record: { n: "X", al: "None" } });
ok("wrong ID cannot update", s === 401);

// ---- PIN lock-out: 5 wrong -> locked, even with the right PIN ----
for (let i = 0; i < 5; i++) [s] = await call(patient.POST, { action: "login", id, pin: "000000" });
ok("wrong PIN refused", s === 401);
[s, j] = await call(patient.POST, { action: "login", id, pin: "482915" });
ok("6th try locked even with right PIN", s === 429);
await call(patient.POST, { action: "save", password: "team-pw", id, pin: "111222", record: { n: "Meera Shah", al: "Peanuts", ep: "+91 99000 67890" } });
[s] = await call(patient.POST, { action: "login", id, pin: "111222" });
ok("team resetting the PIN unlocks the patient", s === 200);

let many = await Promise.all(Array.from({ length: 30 }, () => call(patient.POST, { action: "login", id, pin: "000000" })));
ok("30 wrong PINs at the same moment: only 5 are checked", many.filter(([s]) => s === 401).length === 5);
await call(patient.POST, { action: "save", password: "team-pw", id, pin: "111222", record: { n: "Meera Shah", al: "Peanuts", ep: "+91 99000 67890" } });
for (let i = 0; i < 7; i++) [s] = await call(patient.POST, { action: "login", id, pin: "111222" });
ok("right PIN many times never locks", s === 200);

// ---- Team password lock-out: 10 wrong from one address ----
many = await Promise.all(Array.from({ length: 30 }, () => call(patient.POST, { action: "list", password: "guess" }, "8.8.8.8")));
ok("30 wrong passwords at the same moment: only 10 are checked", many.filter(([s]) => s === 401).length === 10);
for (let i = 0; i < 12; i++) [s] = await call(patient.POST, { action: "list", password: "team-pw" }, "7.7.7.7");
ok("right password many times never locks", s === 200);
for (let i = 0; i < 10; i++) [s] = await call(patient.POST, { action: "list", password: "guess" + i }, "9.9.9.9");
ok("wrong team password refused", s === 401);
[s] = await call(patient.POST, { action: "list", password: "team-pw" }, "9.9.9.9");
ok("11th try from same address locked even with right password", s === 429);
[s, j] = await call(patient.POST, { action: "list", password: "team-pw" }, "2.2.2.2");
ok("other addresses unaffected; list shows who edited", s === 200 && j.patients.length >= 1 && j.patients.some((p) => p.by));
[s] = await call(patient.POST, "not json");
ok("garbage body refused", s === 400);
ok("empty (null) body refused, no crash", (await call(patient.POST, "null").catch(() => [500]))[0] === 401 && (await call(menu.POST, "null").catch(() => [500]))[0] === 400);

// ---- Two people editing the same record ----
{
  const rec = { n: "Clash Test", al: "Peanuts", ep: "+91 98450 12345" }, stored = () => JSON.parse(store.get("patient:" + cid));
  let [, made] = await call(patient.POST, { action: "save", password: "team-pw", pin: "111222", record: rec }, "3.3.3.3"); const cid = made.id;
  const old = "2020-01-01T00:00:00.000Z";
  [s] = await call(patient.POST, { action: "update", id: cid, pin: "111222", base: old, record: { ...rec, al: "None" } });
  ok("patient's old copy can't overwrite a newer record", s === 409 && stored().al === "Peanuts");
  [s] = await call(patient.POST, { action: "save", password: "team-pw", id: cid, base: "", record: { ...rec, al: "None" } }, "3.3.3.3");
  ok("admin's old copy can't either", s === 409 && stored().al === "Peanuts");
  [s] = await call(patient.POST, { action: "update", id: cid, pin: "111222", base: stored().updated, record: { ...rec, al: "Peanuts, eggs" } });
  ok("newest copy saves", s === 200 && stored().al === "Peanuts, eggs");
}

// ---- Database down ----
{
  const url = globalThis.fetch; globalThis.fetch = async () => { throw new TypeError("fetch failed"); };
  const log = console.error; console.error = () => {};
  const [st, body, res] = await call(patient.POST, { action: "login", id, pin: "482915" });
  ok("database down: clear message our pages can read", st === 503 && /Try again/.test(body.error) && !!res.headers.get("access-control-allow-origin"));
  globalThis.fetch = url; console.error = log;
}

// ---- Menu check ----
google.reply = { candidates: [{ content: { parts: [{ text: '```json\n{"readable":true,"dishes":[{"name":"Kung Pao Chicken","verdict":"avoid","reason":"peanuts"},{"name":"Gulab Jamun","verdict":"maybe","reason":"sugar"}]}\n```' }] } }] };
[s, j] = await call(menu.POST, { id, mime: "image/jpeg", image: "AAAA" });
ok("menu check returns dishes", s === 200 && j.dishes.length === 2);
ok("unknown verdict becomes 'check', never green", j.dishes[1].verdict === "check");
ok("Google gets allergies but not name, phone or ID", google.sent.body.includes("Peanuts") && !google.sent.body.includes("Meera") && !google.sent.body.includes("99000") && !google.sent.body.includes(id));
ok("Gemini key in a header, not the URL", google.sent.headers["x-goog-api-key"] === "test-key" && !google.sent.url.includes("test-key"));
[s, j] = await call(menu.POST, { id: "", mime: "image/jpeg", image: "AAAA" });
ok("menu check needs a saved patient", s === 400);
const r = (await call(menu.POST, "junk"))[2];
ok("CORS only for our site", r.headers.get("access-control-allow-origin") === "https://paarth-khandelwal.github.io");

console.log(fails ? `\n${fails} test(s) FAILED` : "\nAll tests passed");
process.exit(fails ? 1 : 0);
