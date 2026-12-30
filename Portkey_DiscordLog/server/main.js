// =====================================================================
// Portkey_DiscordLog (ฝั่งเซิร์ฟเวอร์)  v1.1.0
// อ่าน Log ที่ระบบอื่นเขียนไว้ แล้วส่งเข้า Discord ตามลิงก์ใน server.json > "discord-log"
//   data/sixski-admin/log/<วัน>.txt, house.txt   เรื่องในเกม
//   data/Portkey_Chat/log/<วัน>.txt              แชทและคำสั่งที่พิมพ์
//   data/Portkey_Status/web-audit.log            รี เปิด ปิด เซิร์ฟเด้ง อัปสคริปต์ เว็บ (มีเมื่อเปิดเว็บควบคุมเซิร์ฟ)
//   data/Portkey_Status/web-errors/<วัน>.txt     ข้อผิดพลาดในสคริปต์ (เหมือนกัน)
// ส่งไม่ทันหรือเซิร์ฟปิดก่อน = จำไว้ใน state.json แล้วส่งต่อตอนเปิดใหม่ · ครั้งแรกที่ใช้เริ่มจากตอนนั้น ไม่ส่งของเก่า
// =====================================================================
"use strict";
const fs = require("fs");
const path = require("path");

const RES = "Portkey_DiscordLog", VERSION = "1.1.0", HOST = "sixski-admin", KEY = "discord-log", ALL = "ทั้งหมวด";
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir(), ROOT = process.env.PKDISCORDLOG_ROOT || path.resolve(RES_DIR, "..", "..");
const DATA = path.join(ROOT, "data"), DIR = path.join(DATA, RES), STATE = path.join(DIR, "state.json"), CONF = path.join(ROOT, "server.json");
const TOPICS = require(path.join(RES_DIR, "server", "topics.js"));
const TICK_MS = 3000, GAP_MS = 2500;      // Discord รับราว 30 ข้อความต่อนาทีต่อห้อง รวมส่งครั้งละไม่เกิน 10 รายการ
const MAX_WAIT = 1000, READ_MAX = 1 << 20, EMBEDS = 10, CHARS = 5500;
const URL_RE = /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/\d{5,30}\/[\w-]{20,200}$/;
const DAY_FILE = /^\d{4}-\d\d-\d\d\.txt$/, PIC_RE = /^[a-z0-9]{1,30}-[a-z0-9]{1,12}$/;
const HOUSES = { gryffindor: ["กริฟฟินดอร์", 0xc8323c], slytherin: ["สลิธีริน", 0x2f9e63], ravenclaw: ["เรเวนคลอ", 0x4a7fe0], hufflepuff: ["ฮัฟเฟิลพัฟ", 0xe0b03a] };
const GOLD = 0xe3b45a, RED = 0xe2442f;
const NAME = {}, KEYS = [];
for (const [g, , list] of TOPICS) for (const [k, name] of list) { NAME[`${g}.${k}`] = name; KEYS.push(`${g}.${k}`); }
const SLOTS = KEYS.flatMap((k) => [k, `${k}*`]), topic = (s) => s.replace("*", "");   // k = ห้องของหัวข้อ, k* = ห้อง "ทั้งหมวด" ที่ได้รับเรื่องเดียวกันด้วย

const error = (m) => console.error(`[${RES}] ${m}`);
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "")); } catch { return null; } };

// ---------------------------------------------------------------------
// server.json: { "discord-log": { "แอดมิน": { "ทั้งหมวด": "ลิงก์", "ยศและสิทธิ์": "ลิงก์" }, "ต่อสู้": "ลิงก์ทั้งหมวด" } }
// ---------------------------------------------------------------------
const same = (s) => String(s).replace(/\s+/g, "").toLowerCase();   // เว้นวรรคไม่ตรงก็ได้
let conf = { has: false, urls: {}, bad: [], unknown: [] }, confStamp = "", confError = "";
function parseConf(raw) {
  const out = { has: false, urls: {}, bad: [], unknown: [] };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  out.has = true;
  const link = (v, where) => { const s = typeof v === "string" ? v.trim() : ""; if (!s && (v === "" || v == null || typeof v === "string")) return ""; if (URL_RE.test(s)) return s; out.bad.push(where); return ""; };
  for (const [gName, v] of Object.entries(raw)) {
    if (gName.startsWith("_")) continue;
    const g = TOPICS.find((x) => same(x[1]) === same(gName));
    if (!g) { out.unknown.push(gName); continue; }
    const own = {}; let all = "";
    if (v && typeof v === "object" && !Array.isArray(v)) {
      for (const [tName, u] of Object.entries(v)) {
        if (tName.startsWith("_")) continue;
        if (same(tName) === same(ALL)) { all = link(u, `${g[1]} > ${ALL}`); continue; }
        const t = g[2].find((x) => same(x[1]) === same(tName));
        if (!t) out.unknown.push(`${gName} > ${tName}`); else own[t[0]] = link(u, `${g[1]} > ${t[1]}`);
      }
    } else all = link(v, g[1]);
    for (const [k] of g[2]) {
      const u = own[k] || all, id = `${g[0]}.${k}`; if (u) out.urls[id] = u;
      if (all && all !== u) out.urls[`${id}*`] = all;   // ลิงก์เดียวกันส่งครั้งเดียว
    }
  }
  return out;
}
/** แก้ server.json แล้วมีผลภายในไม่กี่วินาที ไม่ต้องรี */
function loadConf() {
  let stamp; try { const s = fs.statSync(CONF); stamp = `${s.mtimeMs}:${s.size}`; } catch { stamp = "none"; }
  if (stamp === confStamp) return;
  confStamp = stamp;
  let j; try { j = JSON.parse(fs.readFileSync(CONF, "utf8").replace(/^\uFEFF/, "")); } catch (e) {
    confError = e.message; error(`server.json cannot be read, keeping the links from before: ${e.message}`); return;   // กำลังบันทึกอยู่ หรือพิมพ์ผิด
  }
  confError = ""; conf = parseConf(j && j[KEY]); dead.clear(); fails.clear();
  if (conf.bad.length || conf.unknown.length) console.warn(`[${RES}] server.json ${KEY}: ${conf.bad.length} bad links, ${conf.unknown.length} unknown names. Type /discordcheck in the game`);
}

// ---------------------------------------------------------------------
// บรรทัดใน Log -> { t, k, n: ชื่อ, x: ข้อความ, s: บรรทัดเล็ก, h: บ้าน, g: รูป }
// ---------------------------------------------------------------------
const num = (v) => (/^\d{1,15}$/.test(v) ? Number(v) : 0);
const nl = (s) => s.replace(/\u2424/g, "\n");
function gameRow(line) {
  const p = line.split("\t"); if ((p.length !== 8 && p.length !== 9) || !num(p[0]) || !NAME[p[1]]) return null;
  return { t: num(p[0]), k: p[1], n: p[2], x: p[3], s: nl(p[4]), h: p[5], ...(PIC_RE.test(p[8] || "") ? { g: p[8] } : {}) };
}
function chatRow(line) {
  const p = line.split("\t"); if (p.length !== 8 || !num(p[0]) || !NAME[`chat.${p[4]}`]) return null;
  return { t: num(p[0]), k: `chat.${p[4]}`, n: p[2], x: p[7], s: p[4] === "cmd" ? "" : `${p[5]} ม. · ได้ยิน ${num(p[6])} คน`, h: p[1].split("|")[1] || "" };
}
function errorRow(line) {
  const p = line.split("\t"); if (p.length !== 4 || !num(p[0])) return null;
  return { t: num(p[0]), k: "server.error", n: p[1], x: p[2], s: "", h: "" };
}
const POWER = { restart: "รีเซิร์ฟ", stop: "ปิดเซิร์ฟ", start: "เปิดเซิร์ฟ", cancel: "ยกเลิกการรี / ปิดเซิร์ฟ", "auto:schedule": "รีเซิร์ฟตามเวลา", "auto:restart": "รีเซิร์ฟ" };
const clock = (t) => new Date(t + 7 * 3600e3).toISOString().slice(11, 16);   // เวลาไทย
function auditRow(line) {
  const p = line.split("\t"); if (p.length !== 3 || !num(p[0]) || p[2].startsWith("announce")) return null;   // ประกาศมีใน Log ของเกมแล้ว
  const w = p[2], out = (k, x, s = "") => ({ t: num(p[0]), k: `server.${k}`, n: p[1] || (k === "crash" ? "ระบบ" : "อัตโนมัติ"), x, s, h: "" });
  if (w.startsWith("auto:crash")) return out("crash", "เซิร์ฟเด้ง ตัวเปิดเซิร์ฟเปิดใหม่ให้เอง");
  let m = /^(restart|stop)(?: (\d+))?(?:: (.*))?$/.exec(w); if (m) return out("power", `${POWER[m[1]]}${m[2] ? ` ในอีก ${m[2]} นาที` : ""}`, m[3] ? `เหตุผล: ${m[3]}` : "");
  if (/^(auto:|start|cancel)/.test(w)) return out("power", POWER[w] || w);
  m = /^db (\d{13})$/.exec(w); if (m) return out("update", `ตั้งเวลา Update Database ${clock(Number(m[1]))} น.`);
  m = /^db:(ok|bad|back) (.+)$/.exec(w); if (m) return out("update", `${{ ok: "อัปตัวเซิร์ฟสำเร็จ เป็นรุ่น", bad: "อัปตัวเซิร์ฟไม่สำเร็จ ใส่รุ่นเดิมคืนแทนรุ่น", back: "ย้อนตัวเซิร์ฟกลับเป็นรุ่น" }[m[1]]} ${m[2]}`);
  if (w.startsWith("db")) return out("update", w === "db" ? "Update Database" : /cancel/.test(w) ? "ยกเลิก Update Database" : `Update Database ${w.slice(2).replace(/^[: ]+/, "")}`);
  if (w === "update") return out("update", "อัปสคริปต์ทั้งหมด"); if (w.startsWith("update ")) return out("update", `อัป ${w.slice(7)}`);
  return out("web", w === "login" ? "เข้าเว็บ" : w === "password" ? "ตั้งรหัสผ่าน" : w.startsWith("> ") ? `พิมพ์คำสั่ง ${w.slice(2)}` : w);
}
const SOURCES = [
  { id: "game", dir: path.join(DATA, "sixski-admin", "log"), ok: (n) => DAY_FILE.test(n) || n === "house.txt", row: gameRow },
  { id: "chat", dir: path.join(DATA, "Portkey_Chat", "log"), ok: (n) => DAY_FILE.test(n), row: chatRow },
  { id: "web", dir: path.join(DATA, "Portkey_Status"), ok: (n) => n === "web-audit.log", row: auditRow, old: ".old" },
  { id: "err", dir: path.join(DATA, "Portkey_Status", "web-errors"), ok: (n) => DAY_FILE.test(n), row: errorRow, lines: true },   // ไฟล์นี้เขียนทับเพื่อนับจำนวน จึงจำเป็นจำนวนบรรทัด
];

// ---------------------------------------------------------------------
// จำว่าอ่านถึงไหน + รายการที่รอส่ง
// ---------------------------------------------------------------------
let state = { pos: {}, wait: {}, lost: {} }, dirty = false, first = false;
{
  const s = readJson(STATE);
  if (s && s.pos && typeof s.pos === "object") state = { pos: s.pos, wait: s.wait && typeof s.wait === "object" ? s.wait : {}, lost: s.lost && typeof s.lost === "object" ? s.lost : {} }; else first = true;
}
function save() {
  if (!dirty) return;
  try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(STATE + ".tmp", JSON.stringify(state)); fs.renameSync(STATE + ".tmp", STATE); dirty = false; }
  catch (e) { error(`save failed: ${e.message}`); }
}
/** บรรทัดที่เขียนจบแล้วตั้งแต่ไบต์ from -> [บรรทัด, ตำแหน่งใหม่] */
function readFrom(file, from) {
  const fd = fs.openSync(file, "r");
  try {
    const b = Buffer.alloc(Math.min(READ_MAX, Math.max(0, fs.fstatSync(fd).size - from))), n = b.length ? fs.readSync(fd, b, 0, b.length, from) : 0, end = b.lastIndexOf(10, n - 1) + 1;
    if (n <= 0 || !end) return [[], n === READ_MAX ? from + n : from];   // บรรทัดเดียวยาวเกิน 1 MB = ไฟล์เสีย ข้าม
    return [b.toString("utf8", 0, end).split("\n").slice(0, -1).map((l) => l.replace(/\r$/, "")), from + end];
  } finally { fs.closeSync(fd); }
}
function add(row) {
  for (const s of [row.k, `${row.k}*`]) {
    if (!conf.urls[s]) continue;
    const q = state.wait[s] || (state.wait[s] = []);
    q.push({ ...row }); if (q.length > MAX_WAIT) { q.shift(); state.lost[s] = (state.lost[s] || 0) + 1; }   // แยกสำเนา: ห้องหนึ่งส่งแล้ว อีกห้องยังรออยู่
    dirty = true;
  }
}
function collect() {
  for (const src of SOURCES) {
    let names; try { names = fs.readdirSync(src.dir).filter(src.ok).sort(); } catch { names = []; }
    for (const n of names) {
      const id = `${src.id}/${n}`, file = path.join(src.dir, n);
      try {
        const size = fs.statSync(file).size; let at = state.pos[id];
        if (src.lines) {
          const all = fs.readFileSync(file, "utf8").split("\n").slice(0, -1);
          if (first) at = all.length; else for (const l of all.slice(at || 0)) { const r = src.row(l); if (r) add(r); }
          if (state.pos[id] !== all.length) { state.pos[id] = all.length; dirty = true; }
          continue;
        }
        if (first) { state.pos[id] = size; dirty = true; continue; }
        if (at === undefined) { at = 0; }
        if (at > size) {   // เริ่มไฟล์ใหม่: เก็บท้ายไฟล์เก่าให้ครบก่อน
          if (src.old) try { for (const l of readFrom(file + src.old, at)[0]) { const r = src.row(l); if (r) add(r); } } catch { /* ไม่มีไฟล์เก่า */ }
          at = 0;
        }
        const [lines, next] = readFrom(file, at);
        for (const l of lines) { const r = src.row(l); if (r) add(r); }
        if (state.pos[id] !== next) { state.pos[id] = next; dirty = true; }
      } catch (e) { if (e.code !== "ENOENT") error(`read ${id} failed: ${e.message}`); }
    }
    if (names.length) for (const id of Object.keys(state.pos)) if (id.startsWith(`${src.id}/`) && !names.includes(id.slice(src.id.length + 1))) { delete state.pos[id]; dirty = true; }
  }
  first = false; if (!Object.keys(state.pos).length) dirty = true;
}

// ---------------------------------------------------------------------
// ส่ง
// ---------------------------------------------------------------------
const dead = new Map(), fails = new Map(), nextAt = new Map(), busy = new Set(), half = new Set();   // ตามลิงก์: ใช้ไม่ได้แล้ว, พลาดติดกันกี่ครั้ง, ส่งได้อีกเมื่อไหร่, กำลังส่ง, ต้องส่งทีละรายการ
let pauseUntil = 0, sent = 0, lastOk = 0, lastErr = "", stopped = false;
const safe = (s) => String(s || "").replace(/([\\`*_~|<>[\]()#:@-])/g, "\\$1");   // ข้อความของผู้เล่นไม่กลายเป็นตัวหนา ลิงก์ หรือแท็กคน
const cut = (s, n) => { const a = [...s]; return a.length > n ? `${a.slice(0, n - 1).join("")}…` : s; };
function embed(r) {
  const h = HOUSES[String(r.h || "").toLowerCase()], small = cut(r.s || "", 800).split("\n").filter(Boolean).map((l) => `-# ${safe(l)}`).join("\n");
  return {
    description: `**${safe(cut(r.n || "ระบบ", 80))}**${h ? ` ${h[0]}` : ""}\n${safe(cut(r.x, 600))}${small ? `\n${small}` : ""}`,
    color: r.k === "server.error" || r.k === "server.crash" ? RED : h ? h[1] : GOLD, timestamp: new Date(r.t).toISOString(), footer: { text: NAME[r.k] },
  };
}
const picFile = (g) => path.join(DATA, "sixski-admin", "log", "img", `${g}-full.jpg`);
/** รายการที่จะส่งครั้งนี้: เรียงตามเวลาจากทุกหัวข้อที่ใช้ลิงก์เดียวกัน · รายการที่มีรูปส่งเดี่ยว */
function pick(url) {
  const keys = SLOTS.filter((k) => conf.urls[k] === url && state.wait[k] && state.wait[k].length), all = [];
  for (const k of keys) for (const r of state.wait[k].slice(0, EMBEDS)) all.push(r);
  all.sort((a, b) => a.t - b.t);
  const rows = []; let size = 0;
  for (const r of all) {
    const e = embed(r), len = e.description.length + e.footer.text.length;
    if (rows.length && (rows.length === EMBEDS || half.has(url) || size + len > CHARS || r.g || rows[0].r.g)) break;
    rows.push({ r, e }); size += len;
  }
  return rows;
}
async function post(url, body, pic) {
  let data = JSON.stringify(body), headers = { "Content-Type": "application/json" };
  if (pic) { const f = new FormData(); f.append("payload_json", data); f.append("files[0]", new Blob([pic], { type: "image/jpeg" }), "note.jpg"); data = f; headers = {}; }
  const r = await fetch(`${url}?wait=true`, { method: "POST", headers, body: data, signal: AbortSignal.timeout(15000) });
  let j = null; try { j = await r.json(); } catch { /* ไม่มีเนื้อหา */ }
  return { ok: r.ok, status: r.status, code: j && j.code, wait: Number((j && j.retry_after) || r.headers.get("retry-after")) || 0, global: !!(j && j.global) };
}
const message = (embeds) => ({ username: "Log เซิร์ฟ", embeds, allowed_mentions: { parse: [] } });
async function send(url) {
  const rows = pick(url); if (!rows.length) return;
  busy.add(url);
  try {
    let pic = null; const g = rows[0].r.g; if (g) try { pic = fs.readFileSync(picFile(g)); if (pic.length > 8e6) pic = null; } catch { /* รูปหมดอายุ */ }
    const embeds = rows.map((x) => x.e); if (pic) embeds[0].image = { url: "attachment://note.jpg" };
    const a = await post(url, message(embeds), pic);
    if (a.ok || (a.status === 400 && rows.length === 1) || (a.status === 413 && rows.length === 1)) {
      const gone = new Set(rows.map((x) => x.r)); for (const k of SLOTS) if (state.wait[k]) { state.wait[k] = state.wait[k].filter((r) => !gone.has(r)); if (!state.wait[k].length) delete state.wait[k]; }
      dirty = true; fails.delete(url); if (!a.ok || !pick(url).length) half.delete(url); nextAt.set(url, Date.now() + GAP_MS);
      if (a.ok) { sent += rows.length; lastOk = Date.now(); } else { lastErr = `Discord ไม่รับรายการหนึ่ง (${a.status})`; error(`Discord refused one ${rows[0].r.k} entry: HTTP ${a.status}`); }
    } else if (a.status === 400) {   // มีรายการเดียวที่เสีย: ส่งทีละรายการจนผ่านไป
      half.add(url); nextAt.set(url, Date.now() + GAP_MS);
    } else if (a.status === 429) {
      const until = Date.now() + Math.max(1, a.wait) * 1000 + 250; if (a.global) pauseUntil = until; nextAt.set(url, until);
    } else if (a.status === 401 || a.status === 403 || a.status === 404) {
      dead.set(url, a.status); lastErr = `ลิงก์ของ ${where(url)} ใช้ไม่ได้แล้ว (${a.status})`; error(`webhook does not work any more: HTTP ${a.status}`);
    } else retry(url, `Discord ตอบ ${a.status}`);
  } catch (e) { retry(url, "ต่อ Discord ไม่ได้", e); }
  finally { busy.delete(url); }
}
function retry(url, why, e) {
  const n = (fails.get(url) || 0) + 1; fails.set(url, n); nextAt.set(url, Date.now() + Math.min(300, 5 * 2 ** (n - 1)) * 1000);
  lastErr = why; if (n === 1) error(`send failed, trying again: ${e ? e.message : why}`.replace(/https:\/\/\S+/g, "<link>"));
}
const where = (url) => { const mine = SLOTS.filter((x) => conf.urls[x] === url), k = mine.find((x) => x.endsWith("*")) || mine[0] || "", g = TOPICS.find((x) => k.startsWith(`${x[0]}.`)); return g ? `${g[1]} > ${NAME[k] || ALL}` : "?"; };
function pump() {
  const now = Date.now(); if (stopped || now < pauseUntil) return [];
  return [...new Set(Object.values(conf.urls))].filter((u) => !dead.has(u) && !busy.has(u) && now >= (nextAt.get(u) || 0)).map((u) => send(u));
}
/** เรียกทุก 3 วินาที */
function tick() {
  loadConf(); collect();
  for (const k of Object.keys(state.wait)) if (!conf.urls[k]) { delete state.wait[k]; dirty = true; }   // เอาลิงก์ออกแล้ว
  const jobs = pump(); save();
  return Promise.all(jobs).then(save);
}

// ---------------------------------------------------------------------
// /discordcheck
// ---------------------------------------------------------------------
const say = (p, t) => { try { p.sendChat(t); } catch { /* ออกไปแล้ว */ } };
function ranked(player) { try { const a = Exports.get(HOST, "api"); return !!(a && a.rankOf(player)); } catch { return false; } }
const ago = (t) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 60 ? `${s} วินาทีที่แล้ว` : `${Math.round(s / 60)} นาทีที่แล้ว`; };
const some = (list) => list.slice(0, 5).join(", ") + (list.length > 5 ? ` และอีก ${list.length - 5}` : "");
function checkLines() {
  const urls = new Set(Object.values(conf.urls)), n = KEYS.filter((k) => conf.urls[k]).length, waiting = Object.values(state.wait).reduce((s, q) => s + q.length, 0), lost = Object.values(state.lost).reduce((s, x) => s + x, 0);
  const out = [`Portkey_DiscordLog v${VERSION} · ส่ง ${n} / ${KEYS.length} หัวข้อ · ${urls.size} ห้อง · รอส่ง ${waiting} รายการ`];
  if (confError) out.push("❌ server.json พิมพ์ผิดรูปแบบ แก้ก่อนรีเซิร์ฟ ไม่งั้นเซิร์ฟจะไม่ยอมเปิด (ตอนนี้ใช้ลิงก์ชุดเดิมอยู่)");
  if (!conf.has) out.push(`❌ ใน server.json ยังไม่มีหัวข้อ "${KEY}"`);
  else if (!n) out.push("ยังไม่ได้ใส่ลิงก์สักหัวข้อ");
  if (conf.bad.length) out.push(`❌ ลิงก์ไม่ถูกต้อง: ${some(conf.bad)}`);
  if (conf.unknown.length) out.push(`❌ ไม่รู้จักชื่อหัวข้อ: ${some(conf.unknown)}`);
  if (dead.size) out.push(`❌ ลิงก์ใช้ไม่ได้แล้ว สร้างใหม่ใน Discord: ${some([...dead.keys()].map(where))}`);
  if (n && !fs.existsSync(path.join(DATA, "Portkey_Status", "web.json")) && KEYS.some((k) => k.startsWith("server.") && conf.urls[k])) out.push("หมวดเซิร์ฟเวอร์ต้องเปิดเว็บควบคุมเซิร์ฟก่อนถึงจะมีข้อมูล");
  if (lost) out.push(`ส่งไม่ทันจึงข้ามไป ${lost} รายการ`);
  out.push(lastOk ? `✅ ส่งล่าสุด ${ago(lastOk)}${lastErr && fails.size ? ` · ตอนนี้ ${lastErr} กำลังลองใหม่` : ""}` : lastErr ? `❌ ${lastErr}` : "ยังไม่เคยส่ง");
  return out;
}
let testing = false;
async function testAll(player) {
  if (testing) return say(player, "กำลังทดสอบอยู่ รอสักครู่");
  loadConf(); const urls = [...new Set(Object.values(conf.urls))]; if (!urls.length) return checkLines().forEach((l) => say(player, l));
  testing = true; say(player, `กำลังส่งข้อความทดสอบ ${urls.length} ห้อง...`); const bad = []; let ok = 0;
  try {
    for (const u of urls) {
      const names = SLOTS.filter((k) => conf.urls[k] === u).map(topic).map((k) => `${TOPICS.find((x) => x[0] === k.split(".")[0])[1]} > ${NAME[k]}`);
      const body = message([{ description: `✅ **ทดสอบ** ห้องนี้จะได้รับ\n${names.map(safe).join("\n")}`, color: GOLD }]);
      let a = null;
      for (let i = 0; i < 3; i++) { try { a = await post(u, body); } catch { a = { ok: false, status: 0 }; } if (a.status !== 429) break; await new Promise((r) => setTimeout(r, Math.min(20, Math.max(1, a.wait)) * 1000)); }
      if (a.ok) { ok++; dead.delete(u); } else bad.push(`${where(u)} (${a.status || "ต่อไม่ได้"})`);
      await new Promise((r) => setTimeout(r, 100));
    }
  } finally { testing = false; }
  say(player, `ทดสอบเสร็จ: ส่งได้ ${ok} / ${urls.length} ห้อง${bad.length ? ` · ❌ ${some(bad)}` : " ✅"}`);
}
Events.on("chatCommand", (player, msg, command, args) => {
  if (String(command || "").toLowerCase() !== "discordcheck") return;
  if (!ranked(player)) return say(player, "คำสั่งนี้สำหรับแอดมิน");
  if (String((Array.isArray(args) && args[0]) || String(msg || "").trim().split(/\s+/)[1] || "").toLowerCase() === "test") return void testAll(player);
  loadConf(); for (const l of checkLines()) say(player, l);
});

let timer = null;
function start() { if (timer) return; stopped = false; const go = () => { try { tick().catch((e) => error(e.message)); } catch (e) { error(e.message); } }; go(); timer = setInterval(go, TICK_MS); console.log(`[${RES}] v${VERSION} ready: ${KEYS.filter((k) => conf.urls[k]).length} of ${KEYS.length} topics go to Discord`); }
Events.on("resourceStart", (name) => { if (!name || name === RES) start(); });
Events.on("resourceStop", (name) => { if (name !== RES) return; stopped = true; clearInterval(timer); timer = null; dirty = true; save(); });
const api = { version: VERSION, check: checkLines };
if (process.env.PKDISCORDLOG_ROOT) api._t = { tick, parseConf, auditRow, embed, nextAt, state: () => state, conf: () => conf };
Exports.register("api", api);
