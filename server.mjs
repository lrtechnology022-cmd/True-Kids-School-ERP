// True Kids web server (Cloud Run).
// Serves the static site in ./out and a small API:
//   /api/site/*  home page content, edited from /superadmin
//   /api/erp/*   ERP data, shared by every school, staff member and parent
//   /media/*     photos and videos uploaded from /superadmin
// Data lives in Cloud Storage (gs://$BLOB_BUCKET/true-kids/...). Without BLOB_BUCKET it uses ./.data (local testing).
import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";

const PORT = +process.env.PORT || 8080;
const ROOT = path.resolve("out");
const PREFIX = "true-kids/";
const SECRET = process.env.SESSION_SECRET || "local-dev-secret";
const SITE_USER = process.env.SITE_ADMIN_USER || "superadmin";
const SITE_PASS = process.env.SITE_ADMIN_PASSWORD || "local-dev-password";
const ERP_USER = process.env.ERP_ADMIN_USER || "admin";
const ERP_PASS = process.env.ERP_ADMIN_PASSWORD || "local-dev-password";

/* ---------------- storage ---------------- */
let bucket = null;
if (process.env.BLOB_BUCKET) {
  const { Storage } = await import("@google-cloud/storage");
  bucket = new Storage().bucket(process.env.BLOB_BUCKET);
}
const LOCAL = path.resolve(".data");
const store = {
  async get(key) {
    try {
      if (bucket) return (await bucket.file(PREFIX + key).download())[0];
      return await fsp.readFile(path.join(LOCAL, key));
    } catch (e) {
      if (e.code === 404 || e.code === "ENOENT") return null;
      throw e;
    }
  },
  async set(key, buf, type) {
    if (bucket) return bucket.file(PREFIX + key).save(buf, { resumable: false, contentType: type });
    await fsp.mkdir(path.dirname(path.join(LOCAL, key)), { recursive: true });
    await fsp.writeFile(path.join(LOCAL, key), buf);
  },
  async meta(key) {
    if (bucket) {
      try { return (await bucket.file(PREFIX + key).getMetadata())[0]; } catch (e) { if (e.code === 404) return null; throw e; }
    }
    try { const s = await fsp.stat(path.join(LOCAL, key)); return { size: s.size, contentType: TYPES[path.extname(key)] }; } catch { return null; }
  },
  stream(key) {
    return bucket ? bucket.file(PREFIX + key).createReadStream() : fs.createReadStream(path.join(LOCAL, key));
  },
};

/* ---------------- helpers ---------------- */
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
  ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".woff2": "font/woff2",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime", ".pdf": "application/pdf",
};
const SEC_HEADERS = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin" };

function send(res, code, body, headers = {}) {
  res.writeHead(code, { ...SEC_HEADERS, ...headers });
  res.end(body);
}
const json = (res, code, obj) =>
  send(res, code, JSON.stringify(obj), { "Content-Type": "application/json", "Cache-Control": "no-store" });

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let n = 0;
    req.on("data", (c) => {
      n += c.length;
      if (n > limit) { reject(Object.assign(new Error("Too large"), { status: 413 })); req.destroy(); return; }
      parts.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(parts)));
    req.on("error", reject);
  });
}
const readJSON = async (req, limit) => {
  try { return JSON.parse((await readBody(req, limit)).toString("utf8") || "null"); }
  catch (e) { if (e.status) throw e; throw Object.assign(new Error("Bad JSON"), { status: 400 }); }
};

const b64 = (s) => Buffer.from(s).toString("base64url");
const sign = (s) => crypto.createHmac("sha256", SECRET).update(s).digest("base64url");
function makeToken(payload, days) {
  const p = b64(JSON.stringify({ ...payload, exp: Date.now() + days * 864e5 }));
  return p + "." + sign(p);
}
function readToken(req, kind) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || "");
  if (!m) return null;
  const [p, s] = m[1].split(".");
  if (!p || !s) return null;
  const good = sign(p);
  if (s.length !== good.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(good))) return null;
  try {
    const t = JSON.parse(Buffer.from(p, "base64url").toString());
    return t.k === kind && t.exp > Date.now() ? t : null;
  } catch { return null; }
}
const same = (a, b) => {
  const x = crypto.createHash("sha256").update(String(a)).digest(), y = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
};

// Slow down password guessing: 10 failed logins per IP per 15 minutes.
const FAILS = new Map();
const ipOf = (req) => (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
function blocked(req) {
  const f = FAILS.get(ipOf(req));
  return f && f.n >= 10 && Date.now() - f.t < 15 * 60e3;
}
function failed(req) {
  const ip = ipOf(req), f = FAILS.get(ip);
  if (!f || Date.now() - f.t > 15 * 60e3) FAILS.set(ip, { n: 1, t: Date.now() });
  else f.n++;
}

// One write at a time, so two saves never overwrite each other.
let LOCK = Promise.resolve();
const serial = (fn) => { const p = LOCK.then(fn, fn); LOCK = p.catch(() => {}); return p; };

/* ---------------- home page content ---------------- */
let SITE;
async function getSite() {
  if (SITE === undefined) { const b = await store.get("site.json"); SITE = b ? JSON.parse(b.toString()) : null; }
  return SITE;
}

async function siteApi(req, res, p) {
  if (p === "/api/site" && req.method === "GET") return json(res, 200, { data: await getSite() });
  if (p === "/api/site/login" && req.method === "POST") {
    if (blocked(req)) return json(res, 429, { error: "Too many attempts. Please wait 15 minutes." });
    const b = (await readJSON(req, 10e3)) || {};
    if (!same(String(b.u || "").trim().toLowerCase(), SITE_USER.toLowerCase()) || !same(b.p || "", SITE_PASS)) {
      failed(req);
      return json(res, 401, { error: "Username or password is not right." });
    }
    return json(res, 200, { token: makeToken({ k: "site" }, 7) });
  }
  if (!readToken(req, "site")) return json(res, 401, { error: "Please log in again." });
  if (p === "/api/site/me" && req.method === "GET") return json(res, 200, { ok: true });
  if (p === "/api/site" && req.method === "PUT") {
    const d = await readJSON(req, 3e6);
    if (!d || typeof d !== "object" || !d.site) return json(res, 400, { error: "Missing site content" });
    await serial(async () => { await store.set("site.json", Buffer.from(JSON.stringify(d)), "application/json"); SITE = d; });
    return json(res, 200, { ok: true });
  }
  if (p === "/api/site/upload" && req.method === "POST") {
    const type = String(req.headers["content-type"] || "").split(";")[0];
    const ext = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif", "video/mp4": ".mp4", "video/webm": ".webm", "video/quicktime": ".mov" }[type];
    if (!ext) return json(res, 400, { error: "Please upload a JPG, PNG, WebP or GIF photo, or an MP4, WebM or MOV video." });
    const buf = await readBody(req, 30e6);
    if (!buf.length) return json(res, 400, { error: "Empty file" });
    const name = Date.now().toString(36) + "-" + crypto.randomBytes(6).toString("hex") + ext;
    await store.set("media/" + name, buf, type);
    return json(res, 200, { url: "/media/" + name });
  }
  return json(res, 404, { error: "Not found" });
}

async function media(req, res, p) {
  const name = p.slice("/media/".length);
  if (!/^[a-z0-9-]+\.(jpg|png|webp|gif|mp4|webm|mov)$/.test(name)) return send(res, 404, "Not found");
  const m = await store.meta("media/" + name);
  if (!m) return send(res, 404, "Not found");
  res.writeHead(200, { ...SEC_HEADERS, "Content-Type": m.contentType || TYPES["." + name.split(".").pop()], "Content-Length": m.size, "Cache-Control": "public, max-age=31536000, immutable" });
  if (req.method === "HEAD") return res.end();
  store.stream("media/" + name).on("error", () => res.destroy()).pipe(res);
}

/* ---------------- ERP data ---------------- */
const COLLS = ["sch", "fr", "stu", "stf", "cls", "inv", "rcp", "gr", "hw", "tt", "nt", "msg", "lv", "slv", "led", "hol", "gal", "usr", "dbl", "auth", "pick", "veh", "res", "app", "doc", "asm", "disc", "pay", "fh", "onl", "pyr", "mail", "sub", "apt", "tc", "enq", "fdue", "cat", "ord", "chat"];
// Head Office money records: only the head office login may change them.
const HQ_ONLY = new Set(["fdue", "pay", "fr", "app", "cat"]);
function freshDB() {
  const db = { seq: 1000, att: {}, tio: {}, sig: {}, rp: { teacher: ["dash", "stu", "att", "acad", "exam", "nt"], principal: ["dash", "stu", "stf", "att", "acad", "exam", "rep", "nt"], frontdesk: ["dash", "stu", "att", "db"], staff: ["dash", "nt"] } };
  COLLS.forEach((k) => (db[k] = []));
  db.usr.push({ id: "i" + (++db.seq).toString(36), username: ERP_USER, password: ERP_PASS, role: "super", name: "Head Office", school: "HQ" });
  return db;
}
// Each receipt, franchise payment and franchise has a verification code (vc) printed in its QR code.
const VC_COLLS = ["rcp", "pay", "fr"];
const mkVc = (coll, id) => crypto.createHmac("sha256", SECRET).update("vc:" + coll + ":" + id).digest("base64url").replace(/[^a-zA-Z0-9]/g, "").slice(0, 12);
function backfillVc(db) {
  let n = 0;
  for (const c of VC_COLLS) for (const x of db[c] || []) if (x && x.id && !x.vc) { x.vc = mkVc(c, x.id); n++; }
  return n;
}
let DB;
async function getDB() {
  if (!DB) {
    const b = await store.get("erp-db.json");
    DB = b ? JSON.parse(b.toString()) : freshDB();
    if (!b || backfillVc(DB)) await store.set("erp-db.json", Buffer.from(JSON.stringify(DB)), "application/json");
  }
  return DB;
}
const saveDB = () => store.set("erp-db.json", Buffer.from(JSON.stringify(DB)), "application/json");

const kidsOf = (db, u) => db.stu.filter((s) => s.phone && (s.phone === u.phone || s.phone === u.username));
const isMapKey = (k) => DB && DB[k] && typeof DB[k] === "object" && !Array.isArray(DB[k]);
const PARENT_HIDE = new Set(["chat", "enq", "fdue", "cat", "ord", "led", "pay", "fr", "doc", "app", "onl", "mail", "sub", "pyr", "slv", "apt", "tc", "disc", "fh", "dbl"]);
const PARENT_NEW = new Set(["msg", "lv", "auth", "pick", "app"]);

// What one user is allowed to see.
function viewFor(u) {
  const db = DB;
  if (u.role === "super") return db;
  const out = { seq: db.seq };
  if (u.role === "parent") {
    const kids = kidsOf(db, u), ids = new Set(kids.map((k) => k.id)), schools = new Set(kids.map((k) => k.school).concat(u.school));
    const okSchool = (r) => !("school" in r) || schools.has(r.school) || r.school === "ALL" || r.school === "HQ";
    for (const k of Object.keys(db)) {
      const v = db[k];
      if (!Array.isArray(v)) continue;
      if (k === "usr") out.usr = [db.usr.find((x) => x.id === u.id)];
      else if (k === "stu") out.stu = kids;
      else if (k === "stf") out.stf = v.filter(okSchool).map((s) => ({ id: s.id, school: s.school, name: s.name, role: s.role, cls: s.cls, photo: s.photo, phone: s.phone }));
      else if (PARENT_HIDE.has(k)) out[k] = [];
      else out[k] = v.filter((r) => okSchool(r) && (!("student" in r) || ids.has(r.student)));
    }
    out.att = {}; out.tio = {};
    for (const [key, val] of Object.entries(db.att || {})) if (ids.has(key.split("@")[0])) out.att[key] = val;
    for (const [key, val] of Object.entries(db.tio || {})) if (ids.has(key.split("@")[0])) out.tio[key] = val;
    out.rp = db.rp; out.sig = {};
    return out;
  }
  const sc = u.school, okSchool = (r) => !("school" in r) || r.school === sc || r.school === "ALL" || r.school === "HQ" || r.code === sc;
  for (const k of Object.keys(db)) {
    const v = db[k];
    if (!Array.isArray(v)) continue;
    out[k] = v.filter(okSchool);
  }
  out.usr = db.usr.filter((x) => x.school === sc).map((x) => (u.role === "admin" || x.id === u.id ? x : { ...x, password: undefined }));
  const people = new Set(out.stu.map((s) => s.id).concat(out.stf.map((s) => s.id)));
  for (const m of ["att", "tio"]) { out[m] = {}; for (const [key, val] of Object.entries(db[m] || {})) if (people.has(key.split("@")[0])) out[m][key] = val; }
  const users = new Set(out.usr.map((x) => x.id));
  out.sig = {}; for (const [key, val] of Object.entries(db.sig || {})) if (users.has(key)) out.sig[key] = val;
  out.rp = db.rp;
  for (const k of Object.keys(db)) if (!(k in out)) out[k] = isMapKey(k) ? {} : db[k];
  return out;
}

// Apply one user's changes, keeping only what their role may change.
function applyOps(u, ops) {
  const db = DB;
  let rejected = 0;
  const parent = u.role === "parent", sup = u.role === "super";
  const kids = parent ? new Set(kidsOf(db, u).map((k) => k.id)) : null;
  const kidSchools = parent ? new Set(kidsOf(db, u).map((k) => k.school).concat(u.school)) : null;
  const mySchool = (r) => r && (!("school" in r) || r.school === u.school || r.code === u.school);

  for (const [coll, recs] of Object.entries(ops.up || {})) {
    if (!COLLS.includes(coll) && !Array.isArray(db[coll])) { if (!sup) { rejected += recs.length; continue; } db[coll] = []; }
    if (!Array.isArray(db[coll])) db[coll] = [];
    for (const rec of recs) {
      if (!rec || typeof rec.id !== "string") { rejected++; continue; }
      const i = db[coll].findIndex((x) => x.id === rec.id), old = i >= 0 ? db[coll][i] : null;
      let next = rec;
      if (coll === "usr" && old && rec.password === undefined) next = { ...rec, password: old.password };
      if (!sup) {
        if (parent) {
          if (old) {
            let allowed = null;
            if (coll === "usr" && old.id === u.id) allowed = ["name", "email", "mobile", "photo", "password"];
            else if (coll === "stu" && kids.has(old.id)) allowed = ["pemail", "photo"];
            else if (coll === "hw" && kidSchools.has(old.school)) allowed = ["done"];
            else if (["msg", "lv", "auth", "pick"].includes(coll) && kids.has(old.student)) allowed = Object.keys(rec).filter((f) => f !== "school" && f !== "student");
            if (!allowed) { rejected++; continue; }
            next = { ...old };
            for (const f of allowed) if (f in rec) next[f] = rec[f];
          } else if (!PARENT_NEW.has(coll) || !kidSchools.has(rec.school) || ("student" in rec && !kids.has(rec.student))) { rejected++; continue; }
        } else {
          if (coll === "ord") {
            // Schools may place a new order (priced from the Head Office catalogue) or cancel their own new order.
            if (old) {
              if (!mySchool(old) || old.status !== "Placed" || rec.status !== "Cancelled") { rejected++; continue; }
              next = { ...old, status: "Cancelled", cancelledOn: String(rec.cancelledOn || "").slice(0, 10) };
            } else {
              if (rec.school !== u.school || rec.status !== "Placed" || !Array.isArray(rec.items)) { rejected++; continue; }
              const items = [];
              for (const it of rec.items.slice(0, 500)) {
                const c = (db.cat || []).find((x) => x.id === (it && it.id) && x.status !== "Inactive");
                const qty = Math.round(Number(it && it.qty));
                if (!c || !(qty > 0) || qty > 10000) continue;
                const price = Number(c.price) || 0;
                items.push({ id: c.id, name: c.name, cat: c.cat, cls: c.cls || "All classes", size: c.size || "", unit: c.unit || "", qty, price, amt: qty * price });
              }
              if (!items.length) { rejected++; continue; }
              next = { id: rec.id, school: u.school, no: String(rec.no || "").slice(0, 40), date: String(rec.date || "").slice(0, 10), items, total: items.reduce((a, i) => a + i.amt, 0), status: "Placed", by: String(rec.by || u.name || "").slice(0, 100), note: String(rec.note || "").slice(0, 500) };
            }
            if (old) db[coll][i] = next; else db[coll].push(next);
            continue;
          }
          if (HQ_ONLY.has(coll)) { rejected++; continue; }
          if (old && !mySchool(old)) { rejected++; continue; }
          if (!mySchool(rec)) { rejected++; continue; }
          if (coll === "usr" && (rec.role === "super" || (old && old.role === "super"))) { rejected++; continue; }
          if (coll === "usr" && rec.school !== u.school) { rejected++; continue; }
        }
      }
      if (VC_COLLS.includes(coll)) {
        if (next === rec) next = { ...rec };
        if (old && old.vc) next.vc = old.vc;
        else if (typeof next.vc !== "string" || !/^[a-zA-Z0-9]{8,24}$/.test(next.vc)) next.vc = mkVc(coll, next.id);
      }
      if (old) db[coll][i] = next; else db[coll].push(next);
    }
  }
  for (const [coll, ids] of Object.entries(ops.del || {})) {
    if (!Array.isArray(db[coll])) continue;
    for (const id of ids) {
      const i = db[coll].findIndex((x) => x.id === id);
      if (i < 0) continue;
      const old = db[coll][i];
      if (!sup && (parent || HQ_ONLY.has(coll) || coll === "ord" || !mySchool(old) || (coll === "usr" && old.role === "super") || old.id === u.id)) { rejected++; continue; }
      db[coll].splice(i, 1);
    }
  }
  for (const [m, changes] of Object.entries(ops.maps || {})) {
    if (parent || (!sup && !["att", "tio", "sig"].includes(m))) { rejected++; continue; }
    if (!db[m] || typeof db[m] !== "object" || Array.isArray(db[m])) { if (!sup) { rejected++; continue; } db[m] = {}; }
    for (const [key, val] of Object.entries(changes)) {
      if (!sup) {
        if (m === "att" || m === "tio") {
          const id = key.split("@")[0];
          const p = db.stu.find((x) => x.id === id) || db.stf.find((x) => x.id === id);
          if (!p || p.school !== u.school) { rejected++; continue; }
        } else if (m === "sig") {
          const x = db.usr.find((z) => z.id === key);
          if (!x || x.school !== u.school) { rejected++; continue; }
        }
      }
      if (val === null) delete db[m][key]; else db[m][key] = val;
    }
  }
  if (Number.isFinite(ops.seq) && ops.seq > db.seq) db.seq = ops.seq;
  return rejected;
}

async function erpApi(req, res, p) {
  await getDB();
  if (p === "/api/erp/login" && req.method === "POST") {
    if (blocked(req)) return json(res, 429, { error: "Too many attempts. Please wait 15 minutes and try again." });
    const b = (await readJSON(req, 10e3)) || {};
    const id = String(b.u || "").trim().toLowerCase();
    const u = DB.usr.find((x) => (x.username || "").toLowerCase() === id && x.password && same(x.password, b.p || ""));
    if (!u || u.status === "Blocked" || u.status === "Inactive") {
      failed(req);
      return json(res, 401, { error: "Login ID or password is not right. Please check and try again." });
    }
    return json(res, 200, { token: makeToken({ k: "erp", uid: u.id }, 7), uid: u.id, db: viewFor(u) });
  }
  const t = readToken(req, "erp");
  const u = t && DB.usr.find((x) => x.id === t.uid);
  if (!u) return json(res, 401, { error: "Please log in again." });
  if (p === "/api/erp/db" && req.method === "GET") return json(res, 200, { uid: u.id, db: viewFor(u) });
  if (p === "/api/erp/db" && req.method === "POST") {
    const ops = await readJSON(req, 25e6);
    if (!ops || typeof ops !== "object") return json(res, 400, { error: "Nothing to save" });
    const rejected = await serial(async () => { const r = applyOps(u, ops); await saveDB(); return r; });
    return json(res, 200, { ok: true, seq: DB.seq, rejected });
  }
  return json(res, 404, { error: "Not found" });
}

/* ---------------- website enquiry forms ---------------- */
// Public: the home page admission and franchise forms. Each one becomes an ERP enquiry (collection enq)
// with status New, visible to Head Office under Website Enquiries.
const ENQ_HITS = new Map();
// Public check of a receipt or franchise certificate from its QR code. Needs the id and its secret code.
async function verify(req, res) {
  const q = new URL(req.url, "http://x").searchParams, k = q.get("k"), id = q.get("id") || "", c = q.get("c") || "";
  const db = await getDB(), coll = { r: "rcp", p: "pay", f: "fr" }[k];
  const x = coll && (db[coll] || []).find((z) => z.id === id);
  if (!x || !x.vc || !c || !same(x.vc, c)) return json(res, 404, { ok: false });
  const sch = (code) => (db.sch || []).find((z) => z.code === code) || {};
  if (coll === "rcp") {
    const s = (db.stu || []).find((z) => z.id === x.student) || {};
    return json(res, 200, { ok: true, kind: "Fee receipt", rows: [["Receipt no.", x.no], ["Date", x.date], ["School", (sch(x.school).name || "True Kids") + " (" + x.school + ")"], ["Student", s.name || "—"], ["Student ID", s.reg || "—"], ["Class", ((s.cls || "") + " " + (s.sec || "")).trim() || "—"], ["Fee", (x.head || "") + " " + (x.month || "")], ["Amount received", x.amt], ["Payment mode", x.mode || "—"]], status: "Genuine receipt" });
  }
  if (coll === "pay") {
    const f = (db.fr || []).find((z) => z.code === x.school) || {};
    return json(res, 200, { ok: true, kind: "Franchise payment receipt", rows: [["Receipt no.", "FP-" + x.id.slice(1)], ["Date", x.date], ["Received from", (f.owner || "—") + " · True Kids " + (f.branch || "")], ["School ID", x.school], ["Payment for", x.type || "—"], ["Amount received", x.amount], ["Payment mode", x.mode || "—"], ["Payment status", x.status || "—"]], status: "Genuine receipt" });
  }
  const today = new Date().toISOString().slice(0, 10), valid = x.status === "Active" && (!x.expiry || x.expiry >= today);
  return json(res, 200, { ok: true, kind: "Franchise certificate", rows: [["Certificate no.", "TK/FR/" + x.code + "/" + String(x.start || "").slice(0, 4)], ["Franchise owner", x.owner || "—"], ["School", "True Kids – " + (x.branch || "")], ["School ID", x.code], ["Valid from", x.start || "—"], ["Valid until", x.expiry || "—"]], status: valid ? "Genuine and valid" : "Genuine, but no longer valid (" + (x.status !== "Active" ? "franchise inactive" : "expired") + ")", valid });
}

/* Public: the chat assistant on the home page saves each conversation here (collection chat, school WEB = Head Office only).
   One record per visitor session, replaced as the conversation grows; the newest CHAT_MAX are kept. */
const SID_RE = /^[a-z0-9]{8,24}$/, CHAT_MAX = 200, CHAT_HITS = new Map();
async function chatLog(req, res) {
  const ip = ipOf(req), h = CHAT_HITS.get(ip);
  if (h && h.n >= 40 && Date.now() - h.t < 10 * 60e3) return json(res, 429, { error: "Too many requests." });
  const b = (await readJSON(req, 60e3)) || {};
  const sid = String(b.sid || "");
  if (!SID_RE.test(sid) || !Array.isArray(b.msgs)) return json(res, 400, { error: "Invalid chat." });
  const clean = (v, n) => Array.from(String(v == null ? "" : v), (c) => (c.charCodeAt(0) < 32 ? " " : c)).join("").trim().slice(0, n);
  const msgs = b.msgs.slice(-80).filter((m) => Array.isArray(m) && (m[0] === "u" || m[0] === "b")).map((m) => [m[0], clean(m[1], 600), clean(m[2], 5)]).filter((m) => m[1]);
  const asked = msgs.filter((m) => m[0] === "u").length;
  if (!asked) return json(res, 200, { ok: true });
  if (!h || Date.now() - h.t > 10 * 60e3) CHAT_HITS.set(ip, { n: 1, t: Date.now() }); else h.n++;
  const ist = new Date(Date.now() + 5.5 * 3600e3).toISOString(), now = ist.slice(0, 10) + " " + ist.slice(11, 16);
  await getDB();
  await serial(async () => {
    const L = (DB.chat = DB.chat || []);
    let c = L.find((x) => x.sid === sid);
    if (!c) { c = { id: "c" + sid, school: "WEB", sid, date: ist.slice(0, 10), time: ist.slice(11, 16), lead: "", name: "", phone: "", type: "" }; L.unshift(c); }
    Object.assign(c, { last: now, n: asked, msgs, first: (msgs.find((m) => m[0] === "u") || [])[1] || "" });
    if (!c.lead) { const e = (DB.enq || []).find((x) => x.sid === sid); if (e) Object.assign(c, { lead: e.id, name: e.name, phone: e.phone, type: e.type }); }
    L.sort((a, z) => String(z.last || "").localeCompare(String(a.last || "")));
    if (L.length > CHAT_MAX) L.length = CHAT_MAX;
    await saveDB();
  });
  return json(res, 200, { ok: true });
}

async function enquiry(req, res) {
  const ip = ipOf(req), h = ENQ_HITS.get(ip);
  if (h && h.n >= 6 && Date.now() - h.t < 10 * 60e3) return json(res, 429, { error: "You have sent several enquiries already. Please wait a few minutes or call us." });
  const b = (await readJSON(req, 10e3)) || {};
  const clean = (v, n) => Array.from(String(v == null ? "" : v), (c) => (c.charCodeAt(0) < 32 ? " " : c)).join("").trim().slice(0, n);
  const kind = b.kind === "franchise" ? "Franchise" : "Admission";
  const name = clean(b.name, 80), phone = clean(b.phone, 20), detail = clean(b.detail, 120), msg = clean(b.msg, 1000);
  if (name.length < 2) return json(res, 400, { error: "Please enter your name." });
  const digits = phone.replace(/[^0-9]/g, "");
  if (digits.length < 10 || digits.length > 13) return json(res, 400, { error: "Please enter a valid 10-digit mobile number." });
  if (!h || Date.now() - h.t > 10 * 60e3) ENQ_HITS.set(ip, { n: 1, t: Date.now() }); else h.n++;
  const ist = new Date(Date.now() + 5.5 * 3600e3).toISOString();
  const rec = { id: "w" + Date.now().toString(36) + crypto.randomBytes(2).toString("hex"), school: "WEB", type: kind, name, phone, detail, msg, date: ist.slice(0, 10), time: ist.slice(11, 16), status: "New", notes: "", next: "" };
  if (b.src === "chat") { rec.src = "Chat"; if (SID_RE.test(String(b.sid || ""))) rec.sid = b.sid; }
  await getDB();
  await serial(async () => {
    (DB.enq = DB.enq || []).unshift(rec);
    const c = rec.sid && (DB.chat || []).find((x) => x.sid === rec.sid);
    if (c) Object.assign(c, { lead: rec.id, name, phone, type: kind });
    await saveDB();
  });
  return json(res, 200, { ok: true, id: rec.id });
}

/* ---------------- static files ---------------- */
async function fileAt(p) {
  let rel;
  try { rel = decodeURIComponent(p); } catch { return null; }
  const base = path.join(ROOT, path.normalize(rel).replace(/^([/\\])+/, ""));
  if (!base.startsWith(ROOT)) return null;
  for (const f of [base, base + ".html", path.join(base, "index.html")]) {
    try { const s = await fsp.stat(f); if (s.isFile()) return f; } catch {}
  }
  return null;
}
async function serveStatic(req, res, p) {
  if (p.toLowerCase() === "/superadmin" && p !== "/superadmin") return send(res, 301, "", { Location: "/superadmin" });
  const f = await fileAt(p);
  if (!f) {
    const nf = path.join(ROOT, "404.html");
    return send(res, 404, fs.existsSync(nf) ? fs.readFileSync(nf) : "Not found", { "Content-Type": TYPES[".html"] });
  }
  const ext = path.extname(f);
  const cache = p.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : ext === ".html" ? "no-cache" : "public, max-age=3600";
  const headers = { ...SEC_HEADERS, "Content-Type": TYPES[ext] || "application/octet-stream", "Cache-Control": cache };
  if (/^\/(superadmin|admin)(\.html)?$/.test(p)) headers["X-Robots-Tag"] = "noindex";
  res.writeHead(200, headers);
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(f).pipe(res);
}

http.createServer(async (req, res) => {
  const p = new URL(req.url, "http://x").pathname;
  try {
    if (p.startsWith("/api/site")) return await siteApi(req, res, p);
    if (p.startsWith("/api/erp/")) return await erpApi(req, res, p);
    if (p === "/api/enquiry" && req.method === "POST") return await enquiry(req, res);
    if (p === "/api/chat" && req.method === "POST") return await chatLog(req, res);
    if (p === "/api/verify" && req.method === "GET") return await verify(req, res);
    if (p.startsWith("/media/")) return await media(req, res, p);
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Method not allowed");
    return await serveStatic(req, res, p);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, e.status || 500, { error: e.status ? e.message : "Something went wrong. Please try again." });
    else res.destroy();
  }
}).listen(PORT, () => console.log("True Kids server on " + PORT));
