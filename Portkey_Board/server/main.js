// =====================================================================
// Portkey_Board (ฝั่งเซิร์ฟ)  v1.3.0: บอร์ดประกาศ
// - 5 บอร์ด: 4 บ้าน + HOGWARTS (ส่วนรวม) · บอร์ดเดียวกันวางได้หลายจุด เห็นประกาศชุดเดียวกัน
// - ทุกคนแปะได้ทุกบอร์ด (ข้อความ / รูป / ทั้งสองอย่าง) อยู่ได้ 1, 7 หรือ 30 วัน แล้วหายเอง
// - แผ่นใหม่อยู่หน้าแรก · แอดมินปักไว้บนสุดได้ · ไม่บอกชื่อคนแปะ (เห็นเฉพาะแอดมินในเมนู Home)
// - อ่านแล้วหรือยัง จำตามเลขตัวละคร ออกเกมเข้าใหม่ก็ไม่ขึ้น ? ซ้ำ
// - ใครแปะ แก้ ลบ ปัก ไปขึ้นหน้า Log ของเว็บควบคุมเซิร์ฟ พร้อมข้อความและรูป (sixski-admin 1.24.0 ขึ้นไป)
// - หน้าแอดมิน: เมนู Home (sixski-admin) › บอร์ดประกาศ · /checkboard ตรวจ
// ข้อมูล: data/Portkey_Board/ (config, notes, seen, log .json และ img/)
// =====================================================================
"use strict";
const fs = require("fs");
const path = require("path");

const RES = "Portkey_Board";
const VERSION = "1.5.0";

// ---------------------------------------------------------------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+ หน้า "ป้าย F"): ปุ่ม ชื่อป้าย ความสูง ระยะ มาจากตัวกลาง
// ครั้งแรกที่ลงทะเบียน ตัวกลางจำค่าเดิมของระบบนี้ไว้ · ไม่มี sixski-hud = ใช้ค่าเดิมและป้ายเดิม
// ระยะ: เปลี่ยนในหน้าป้าย F = ใช้กับทุกจุดทันที · จุดไหนอยากต่างจากจุดอื่น ตั้งต่อที่หน้าของระบบนี้ได้
// ---------------------------------------------------------------------
const FP_DEF = {
  "Portkey_Board.read": () => ({ name: "บอร์ดประกาศ", key: "f", text: "อ่านบอร์ดประกาศ", zCm: -60, rangeM: ((cfg.boards[0] && cfg.boards[0].use) || USE_CM) / 100 }),
};
const fpLive = {};   // id -> ค่าจากตัวกลาง
const fpOf = (id) => fpLive[id] || FP_DEF[id]();
function fpChanged(id) {
  if (fpLive[id]) {
    const cm = Math.round(fpLive[id].rangeM * 100);
    if (cfg.fpUse !== cm) { if (cfg.fpUse !== undefined) for (const b of cfg.boards) { b.use = cm; if (b.see < cm) b.see = cm; } cfg.fpUse = cm; save("config"); refreshPage(); }
  }
  pushSpotsAll();
}
function fpJoin() {
  let f = null; try { const h = Exports.get("sixski-hud", "api"); f = h && h.fprompt; } catch { f = null; }
  if (!f || typeof f.register !== "function") return;
  for (const id of Object.keys(FP_DEF)) {
    try { const c = f.register(id, { ...FP_DEF[id](), res: RES, onChange: (v) => { fpLive[id] = v; fpChanged(id); } }); if (c) { fpLive[id] = c; fpChanged(id); } }
    catch (e) { console.error(`[${RES}] register F prompt ${id} failed: ${e && e.message}`); }
  }
}
setTimeout(fpJoin, 3000);
Events.on("resourceStart", (name) => { if (name === "sixski-hud") setTimeout(fpJoin, 1000); });
Events.on("resourceStop", (name) => { if (name === "sixski-hud") for (const id of Object.keys(fpLive)) { delete fpLive[id]; fpChanged(id); } });
const HOST = "sixski-admin";
const PAGE = "board", PERM = "board";
const SCOPES = [["gryffindor", "กริฟฟินดอร์"], ["slytherin", "สลิธีริน"], ["ravenclaw", "เรเวนคลอ"], ["hufflepuff", "ฮัฟเฟิลพัฟ"], ["common", "HOGWARTS (ส่วนรวม)"]];
const isScope = (s) => SCOPES.some(([k]) => k === s);
const scopeName = (s) => (SCOPES.find(([k]) => k === s) || ["", String(s)])[1];
const DAYS = [1, 7, 30], DAY_MS = 86400000;
const MAX_PER_CHAR = 3, MAX_PINS = 2, MAX_NOTES = 300, MAX_LOG = 500, MAX_BOARDS = 60;
const TITLE_MAX = 40, TEXT_MAX = 400;
const FULL_MAX = 480 * 1024, THUMB_MAX = 80 * 1024;   // เกมส่งได้ไม่เกิน 1 MB ต่อครั้ง (รวมแปลงเป็นข้อความแล้ว)
const MAX_SIDE = 2400;                                // กันรูปที่ไฟล์เล็กแต่กางแล้วใหญ่มาก
const SEE_CM = 400, USE_CM = 200, SLACK_CM = 150, FLOOR_CM = 250;
const AHEAD_CM = 50, UP_CM = 40;                      // ? ลอยหน้าคนตั้งจุดเท่านี้ (แอดมินเลื่อนต่อได้)

// ---------------------------------------------------------------------
// ที่เก็บไฟล์
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const DATA_DIR = process.env.PKBOARD_DATA_DIR || path.join(path.resolve(findResDir(), "..", ".."), "data", RES);
const IMG_DIR = path.join(DATA_DIR, "img");
const stores = {};
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + ".tmp", JSON.stringify(value, null, 1));
  fs.renameSync(file + ".tmp", file);
}
function store(name, fallback) {
  const file = path.join(DATA_DIR, name + ".json");
  let data = fallback;
  if (fs.existsSync(file)) {
    try { data = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); }
    catch (e) {
      // ไฟล์เสีย: เก็บของเดิมไว้ก่อน ไม่เขียนทับ
      console.warn(`[${RES}] ${name}.json is broken (${e.message}), kept as ${name}.broken.json`);
      try { fs.copyFileSync(file, path.join(DATA_DIR, name + ".broken.json")); } catch { /* ไม่เป็นไร */ }
    }
  }
  if (!data || typeof data !== "object" || Array.isArray(data) !== Array.isArray(fallback)) data = fallback;
  stores[name] = { file, data, timer: null };
  return data;
}
function save(name) {
  const s = stores[name];
  if (s.timer) return;
  s.timer = setTimeout(() => { s.timer = null; try { writeJson(s.file, s.data); } catch (e) { console.warn(`[${RES}] save ${name} failed: ${e.message}`); } }, 1000);
}
function flushAll() {
  for (const s of Object.values(stores)) if (s.timer) { clearTimeout(s.timer); s.timer = null; try { writeJson(s.file, s.data); } catch (e) { console.warn(`[${RES}] save failed: ${e.message}`); } }
}
const fin = (v) => typeof v === "number" && Number.isFinite(v);
const cfg = store("config", { boards: [] });       // boards: { id, scope, x, y, z, yaw, areaId, see, use }  (x,y,z = จุดที่ ? ลอย)
if (!Array.isArray(cfg.boards)) cfg.boards = [];
cfg.boards = cfg.boards.filter((b) => b && b.id && isScope(b.scope) && [b.x, b.y, b.z].every(fin));
const db = store("notes", { seq: 0, list: [] });   // list: { id, seq, scope, title, text, img, by, name, at, exp, days, pin, edited }
if (!Array.isArray(db.list)) db.list = [];
db.list = db.list.filter((n) => n && n.id && isScope(n.scope) && fin(n.seq) && fin(n.exp));
db.seq = Math.max(Number(db.seq) || 0, 0, ...db.list.map((n) => n.seq));
const seen = store("seen", {});                    // "c<เลขตัวละคร>" -> { scope: seq ล่าสุดที่อ่านแล้ว }
const history = store("log", []);                  // { t, act, scope, title, text, img, by, owner, cid, days, pic, web }  (web = ลง Log ของเว็บแล้ว)
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
function admin() { try { const a = Exports.get(HOST, "api"); return a && typeof a.registerPage === "function" ? a : null; } catch { return null; } }
const can = (player) => { try { const a = admin(); return !!(a && a.can(player, `${RES}.${PERM}`)); } catch { return false; } };
const adminLog = (actor, detail) => { try { const a = admin(); if (a) a.log("board", actor, null, detail); } catch { /* ไม่เป็นไร */ } };
const refreshPage = () => { try { const a = admin(); if (a) a.refreshPage(PAGE); } catch { /* ไม่เป็นไร */ } };
const online = () => { try { return [...(PlayerManager.getAll() || [])].filter(Boolean); } catch { return []; } };
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
const toast = (player, msg, ok = true) => send(player, "pkboard:msg", { msg, ok });
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "📌 บอร์ดประกาศ", color: 0xd9b46aff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
const RATE = { "pkboard:use": [20, 10000], "pkboard:post": [6, 30000], "pkboard:edit": [10, 30000], "pkboard:del": [20, 10000], "pkboard:pin": [20, 10000], "pkboard:img": [80, 10000], "pkboard:close": [30, 10000], "pkboard:hello": [5, 10000] };
const rateSeen = new Map();
function rateOk(player, name) {
  const [max, ms] = RATE[name];
  const a = admin();
  try { if (a && typeof a.rate === "function") return a.rate(player, name, max, ms, { res: RES }); } catch { /* ใช้ของตัวเอง */ }
  const k = `${player.id}|${name}`, t = Date.now(), list = (rateSeen.get(k) || []).filter((x) => x > t - ms);
  list.push(t); rateSeen.set(k, list);
  return list.length <= max;
}
function onClient(name, fn) {
  Events.onClient(name, (player, raw) => {
    if (!player) return;
    if (!rateOk(player, name)) { if (name === "pkboard:post" || name === "pkboard:edit") send(player, "pkboard:result", { ok: false, msg: "กดถี่เกินไป รอสักครู่แล้วลองใหม่" }); return; }
    let d = raw;
    if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } }
    try { fn(player, d && typeof d === "object" ? d : {}); } catch (e) { console.error(`[${RES}] ${name} failed: ${e && e.stack}`); }
  });
}

// ---------------------------------------------------------------------
// ตัวละครและตำแหน่ง
// ---------------------------------------------------------------------
const charId = new Map(), charName = new Map();
function keyOf(player) {
  const c = charId.get(player.id);
  if (c) return `c${c}`;
  try {
    const core = Imports.get("hmp-core"), ch = core && core.characters && core.characters.active(player);
    if (ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "") return `c${ch.id}`;
  } catch { /* ยังไม่มี */ }
  return null;
}
function nameOf(player) {
  let n = charName.get(player.id) || "";
  if (!n) { try { const a = admin(); if (a && typeof a.charName === "function") n = a.charName(player, player.nickname) || ""; } catch { /* ไม่มี */ } }
  try { return String(n || player.nickname || player.name || "?").slice(0, 60); } catch { return "?"; }
}
function posOf(p) {
  try {
    const l = typeof p.location === "function" ? p.location() : null;
    const at = l && l.position && Number.isFinite(Number(l.position.x)) ? l.position : l;
    if (at && Number.isFinite(Number(at.x))) return { x: +at.x, y: +at.y, z: +at.z, yaw: Number(l.yaw ?? at.yaw ?? (l.rotation && l.rotation.yaw)) || 0, areaId: String(l.areaId || "") };
  } catch { /* ไม่มี */ }
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z, yaw: 0, areaId: "" }; } catch { /* ไม่มี */ }
  return null;
}
/** ห่างจากบอร์ดกี่ ซม. (แนวราบ) · คนละแผนที่หรือคนละชั้น = ไกลมาก */
function distTo(b, at) {
  if (!at || (b.areaId && at.areaId && b.areaId !== at.areaId) || Math.abs(at.z - b.z) > FLOOR_CM) return Infinity;
  return Math.hypot(at.x - b.x, at.y - b.y);
}
const boardById = (id) => cfg.boards.find((b) => b.id === String(id || "")) || null;

// ---------------------------------------------------------------------
// ประกาศ
// ---------------------------------------------------------------------
const live = (scope, now = Date.now()) => db.list.filter((n) => n.scope === scope && n.exp > now);
/** ลำดับบนบอร์ด: ปักไว้ก่อน แล้วใหม่ไปเก่า */
const ordered = (scope) => live(scope).sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || b.seq - a.seq);
const topSeq = (scope) => live(scope).reduce((m, n) => Math.max(m, n.seq), 0);
const seenSeq = (key, scope) => Number(seen[key] && seen[key][scope]) || 0;
/** มีแผ่นของคนอื่นที่ตัวละครนี้ยังไม่ได้อ่านไหม */
const unread = (key, scope) => !!key && live(scope).some((n) => n.by !== key && n.seq > seenSeq(key, scope));
function markSeen(key, scope) {
  const top = topSeq(scope);
  if (!key || seenSeq(key, scope) >= top) return false;
  (seen[key] = seen[key] || {})[scope] = top; save("seen");
  return true;
}
const unreadMap = (key) => Object.fromEntries(SCOPES.map(([s]) => [s, unread(key, s)]));
const pushUnread = (player) => send(player, "pkboard:unread", unreadMap(keyOf(player)));
const pushUnreadAll = () => { for (const p of online()) pushUnread(p); };
const spot = (b) => ({ id: b.id, scope: b.scope, x: b.x, y: b.y, z: b.z, yaw: b.yaw, see: b.see, use: b.use });
/** บอร์ดในแผนที่ที่ผู้เล่นอยู่ (แผนที่ย่อยใช้พิกัดซ้ำกันได้) */
function pushSpots(player) {
  const at = posOf(player), area = at ? at.areaId : "";
  areaSent.set(player.id, area);
  send(player, "pkboard:spots", { boards: cfg.boards.filter((b) => !b.areaId || !area || b.areaId === area).map(spot), unread: unreadMap(keyOf(player)), edit: editing.get(player.id) || "" });
}
const areaSent = new Map();   // player.id -> แผนที่ตอนส่งจุดล่าสุด
const editing = new Map();    // player.id -> บอร์ดที่แอดมินกำลังเลื่อน ? อยู่
const pushSpotsAll = () => { for (const p of online()) pushSpots(p); };
function watchAreas() { for (const p of online()) { const at = posOf(p); if (at && areaSent.get(p.id) !== at.areaId) pushSpots(p); } }

const views = new Map();      // player.id -> { scope, board, base }  (base = อ่านถึงไหนแล้วก่อนเปิดรอบนี้ ใช้ติดป้าย "ใหม่")
function viewData(player) {
  const v = views.get(player.id), key = keyOf(player), adm = can(player);
  return {
    scope: v.scope, admin: adm, max: MAX_PER_CHAR, mine: live(v.scope).filter((n) => n.by === key).length, maxPins: MAX_PINS,
    // ไม่ส่งชื่อหรือเลขตัวละครคนแปะไปที่เครื่องผู้เล่น
    notes: ordered(v.scope).map((n) => ({ id: n.id, title: n.title, text: n.text, img: n.img ? { v: n.img.v, w: n.img.w, h: n.img.h } : null, at: n.at, exp: n.exp, pin: !!n.pin, mine: n.by === key, isNew: n.by !== key && n.seq > v.base })),
  };
}
function pushView(player) { if (views.has(player.id)) { send(player, "pkboard:data", viewData(player)); markSeen(keyOf(player), views.get(player.id).scope); } }
/** ประกาศบนบอร์ดนี้เปลี่ยน: คนที่เปิดอยู่เห็นทันที คนอื่นได้ ? ใหม่ */
function changed(scope) {
  save("notes");
  for (const p of online()) { const v = views.get(p.id); if (v && v.scope === scope) pushView(p); }
  pushUnreadAll(); refreshPage();
}
/** จดประวัติ · ต้องเรียกก่อนลบไฟล์รูป เพราะ Log ของเว็บเก็บสำเนารูปไว้ */
function record(act, n, by, player) {
  const h = { t: Date.now(), act, scope: n.scope, title: n.title, text: n.text, img: !!n.img, by, owner: n.name, days: n.days };
  if (player) h.cid = (keyOf(player) || "").slice(1);
  if (n.img) h.pic = `${n.id}-${n.img.v}`;
  history.push(h);
  if (history.length > MAX_LOG) history.splice(0, history.length - MAX_LOG);
  toWeb(h, player);
  save("log");
}
/** ส่ง 1 รายการไป Log ของเว็บ (sixski-admin เป็นคนเก็บ) · sixski-admin ปิดอยู่ = ค้างไว้ ส่งใหม่ตอนเปิด */
function toWeb(h, player) {
  if (h.web || h.act === "expire") return false;
  try {
    const a = admin(); if (!a || typeof a.logBoard !== "function") return false;
    const pic = h.pic ? { id: h.pic, full: path.join(IMG_DIR, `${h.pic}-full.jpg`), thumb: path.join(IMG_DIR, `${h.pic}-thumb.jpg`) } : null;
    if (!a.logBoard(player || null, { at: h.t, name: h.by, cid: h.cid, act: h.act, scope: h.scope, title: h.title, text: h.text, days: h.days, owner: h.owner, img: h.img, pic })) return false;
    h.web = 1; return true;
  } catch (e) { console.warn(`[${RES}] web log failed: ${e && e.message}`); return false; }
}
/** ประวัติที่ยังไม่ได้ลง Log ของเว็บ (จดก่อน v1.1.0 หรือตอน sixski-admin ปิด) */
function syncWeb() {
  let k = 0;
  for (const h of history) {
    if (!h || h.web || h.act === "expire") continue;
    // v1.0.0 จดข้อความแค่ 200 ตัว ไม่มีรูป: แผ่นที่ยังอยู่บนบอร์ดเอาของเต็มมาใส่ให้
    if (h.days === undefined && (h.act === "post" || h.act === "edit")) {
      const n = db.list.find((x) => x.scope === h.scope && x.name === h.owner && Math.abs((h.act === "edit" ? x.edited || 0 : x.at) - h.t) < 5000);
      if (n) { h.days = n.days; h.cid = String(n.by || "").slice(1); if (h.act === "edit" || !n.edited) { h.text = n.text; if (n.img) h.pic = `${n.id}-${n.img.v}`; } }
    }
    if (toWeb(h, null)) k++;
  }
  if (k) { save("log"); console.log(`[${RES}] web log: added ${k} earlier entries`); }
  return k;
}

// ---- รูป (JPEG ที่หน้าบอร์ดย่อมาให้แล้ว) ----
const imgFile = (id, v, kind) => path.join(IMG_DIR, `${id}-${v}-${kind}.jpg`);
/** ขนาดรูปจากไฟล์ JPEG จริง · ไม่ใช่ JPEG = null */
function jpegSize(b) {
  if (b.length < 20 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { const h = b.readUInt16BE(i + 5), w = b.readUInt16BE(i + 7); return w && h ? { w, h } : null; }
    if (m === 0xd9 || m === 0xda) return null;
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}
/** อ่านรูปที่ส่งมา -> { full, thumb, w, h } หรือ { error } */
function readImage(d) {
  const get = (s, max) => {
    if (typeof s !== "string" || !s || s.length > max * 1.4) return null;
    const b = Buffer.from(s, "base64");
    const size = b.length <= max ? jpegSize(b) : null;
    return size && size.w <= MAX_SIDE && size.h <= MAX_SIDE ? { b, ...size } : null;
  };
  const full = get(d.full, FULL_MAX), thumb = get(d.thumb, THUMB_MAX);
  return full && thumb ? { full: full.b, thumb: thumb.b, w: full.w, h: full.h } : { error: "รูปนี้ใช้ไม่ได้ ลองรูปอื่น" };
}
function saveImage(id, im) {
  const v = Math.random().toString(36).slice(2, 7);
  fs.mkdirSync(IMG_DIR, { recursive: true });
  fs.writeFileSync(imgFile(id, v, "full"), im.full);
  fs.writeFileSync(imgFile(id, v, "thumb"), im.thumb);
  return { v, w: im.w, h: im.h };
}
function dropImage(n) { if (n.img) for (const k of ["full", "thumb"]) { try { fs.unlinkSync(imgFile(n.id, n.img.v, k)); } catch { /* ไม่มีแล้ว */ } } }
/** ตอนเริ่ม: ลบไฟล์รูปที่ไม่มีประกาศใช้แล้ว */
function cleanImages() {
  const keep = new Set(db.list.filter((n) => n.img).flatMap((n) => ["full", "thumb"].map((k) => path.basename(imgFile(n.id, n.img.v, k)))));
  let files = []; try { files = fs.readdirSync(IMG_DIR); } catch { return; }
  for (const f of files) if (f.endsWith(".jpg") && !keep.has(f)) { try { fs.unlinkSync(path.join(IMG_DIR, f)); } catch { /* ไม่เป็นไร */ } }
}

const cleanLine = (s, max) => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const cleanText = (s, max) => String(s == null ? "" : s).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);

function postNote(player, d) {
  const v = views.get(player.id), key = keyOf(player);
  if (!v) return { ok: false, msg: "เปิดบอร์ดก่อนแล้วลองใหม่" };
  if (!key) return { ok: false, msg: "ตัวละครยังโหลดไม่เสร็จ รอสักครู่" };
  const title = cleanLine(d.title, TITLE_MAX), text = cleanText(d.text, TEXT_MAX), days = Number(d.days);
  if (!DAYS.includes(days)) return { ok: false, msg: "เลือกก่อนว่าจะแปะไว้กี่วัน" };
  if (!title && !text && !d.img) return { ok: false, msg: "ใส่ข้อความหรือรูปก่อน" };
  const all = live(v.scope);
  if (all.filter((n) => n.by === key).length >= MAX_PER_CHAR) return { ok: false, msg: `แปะได้คนละ ${MAX_PER_CHAR} แผ่นต่อบอร์ด ลบของเก่าก่อน` };
  if (all.length >= MAX_NOTES) return { ok: false, msg: "บอร์ดนี้เต็มแล้ว" };
  const im = d.img ? readImage(d.img) : null;
  if (im && im.error) return { ok: false, msg: im.error };
  const now = Date.now(), n = { id: newId(), seq: ++db.seq, scope: v.scope, title, text, img: null, by: key, name: nameOf(player), at: now, exp: now + days * DAY_MS, days, pin: false };
  if (im) { try { n.img = saveImage(n.id, im); } catch (e) { console.warn(`[${RES}] save image failed: ${e.message}`); return { ok: false, msg: "เซิร์ฟเก็บรูปไม่ได้ ลองใหม่อีกครั้ง" }; } }
  db.list.push(n);
  record("post", n, n.name, player);
  changed(v.scope);
  return { ok: true, msg: "แปะประกาศแล้ว" };
}
/** แผ่นบนบอร์ดที่เปิดอยู่ ที่คนนี้มีสิทธิ์จัดการ */
function owned(player, id, adminToo) {
  const v = views.get(player.id), key = keyOf(player);
  const n = v && live(v.scope).find((x) => x.id === String(id || ""));
  return n && key && (n.by === key || (adminToo && can(player))) ? n : null;
}
function editNote(player, d) {
  const n = owned(player, d.id, false);
  if (!n) return { ok: false, msg: "แก้แผ่นนี้ไม่ได้ (อาจถูกลบหรือหมดเวลาแล้ว)" };
  const title = cleanLine(d.title, TITLE_MAX), text = cleanText(d.text, TEXT_MAX);
  const im = d.img ? readImage(d.img) : null;
  if (im && im.error) return { ok: false, msg: im.error };
  if (!title && !text && !im && (!n.img || d.noImg)) return { ok: false, msg: "ใส่ข้อความหรือรูปก่อน" };
  if (im) {
    let next; try { next = saveImage(n.id, im); } catch (e) { console.warn(`[${RES}] save image failed: ${e.message}`); return { ok: false, msg: "เซิร์ฟเก็บรูปไม่ได้ ลองใหม่อีกครั้ง" }; }
    dropImage(n); n.img = next;
  } else if (d.noImg) { dropImage(n); n.img = null; }
  Object.assign(n, { title, text, edited: Date.now() });
  record("edit", n, nameOf(player), player);
  changed(n.scope);
  return { ok: true, msg: "แก้แล้ว" };
}
function removeNote(n, act, by, player) {
  const i = db.list.indexOf(n); if (i < 0) return;
  db.list.splice(i, 1);
  record(act, n, by, player); dropImage(n);
}
function deleteNote(player, n) {
  const own = n.by === keyOf(player);
  removeNote(n, own ? "del" : "adminDel", nameOf(player), player);
  if (!own) adminLog(player, { del: n.title || "(รูป)", board: scopeName(n.scope), owner: n.name });
  changed(n.scope);
}
/** ปัก / เลิกปัก · คืนข้อความ error หรือ "" */
function pinNote(player, n, on) {
  if (!!n.pin === on) return "";
  if (on && live(n.scope).filter((x) => x.pin).length >= MAX_PINS) return `ปักได้บอร์ดละ ${MAX_PINS} แผ่น เลิกปักแผ่นอื่นก่อน`;
  n.pin = on;
  record(on ? "pin" : "unpin", n, nameOf(player), player);
  adminLog(player, { [on ? "pin" : "unpin"]: n.title || "(รูป)", board: scopeName(n.scope) });
  changed(n.scope);
  return "";
}
/** ทุกนาที: เอาแผ่นที่หมดเวลาออก */
function tick(now = Date.now()) {
  const old = db.list.filter((n) => n.exp <= now);
  if (!old.length) return 0;
  for (const n of old) removeNote(n, "expire", "");
  for (const s of new Set(old.map((n) => n.scope))) changed(s);
  return old.length;
}

// ---------------------------------------------------------------------
// ปุ่มจากผู้เล่น
// ---------------------------------------------------------------------
// v1.5.0 📍 จุดเล่นเสียง: แอดมินเลือกเสียงจากคลังเสียง (Portkey_Effects 3.7.0+) แทนเสียงพลิกหน้าได้
const SND_SLOTS = [{ k: "flip", name: "พลิกหน้ากระดาน", def: `/${RES}/ui/sfx/page-flip.mp3` }];
let sndMap = {}, sndJ = "{}";
function sndSlots() {
  let e = null; try { e = Exports.get("Portkey_Effects", "api"); } catch { e = null; } if (!e || typeof e.soundSlots !== "function") return;
  let m = {}; try { m = e.soundSlots(RES, SND_SLOTS) || {}; } catch { return; }
  const j = JSON.stringify(m); if (j === sndJ) return;
  sndJ = j; sndMap = m; for (const p of online()) send(p, "pkboard:snds", sndMap);
}
const sndTimer = setInterval(sndSlots, 5000), sndFirst = setTimeout(sndSlots, 1500);
onClient("pkboard:hello", (player) => { pushSpots(player); send(player, "pkboard:snds", sndMap); });
onClient("pkboard:use", (player, d) => {
  const b = boardById(d.id);
  if (!b || distTo(b, posOf(player)) > b.use + SLACK_CM) return;
  const key = keyOf(player);
  if (!key) return toast(player, "ตัวละครยังโหลดไม่เสร็จ รอสักครู่", false);
  views.set(player.id, { scope: b.scope, board: b.id, base: seenSeq(key, b.scope) });
  send(player, "pkboard:open", viewData(player));
  markSeen(key, b.scope);
  pushUnread(player);
});
onClient("pkboard:close", (player) => { views.delete(player.id); });
onClient("pkboard:post", (player, d) => send(player, "pkboard:result", postNote(player, d)));
onClient("pkboard:edit", (player, d) => send(player, "pkboard:result", editNote(player, d)));
onClient("pkboard:del", (player, d) => {
  const n = owned(player, d.id, true);
  if (!n) return toast(player, "ลบแผ่นนี้ไม่ได้ (อาจถูกลบไปแล้ว)", false);
  deleteNote(player, n); toast(player, "ลบแล้ว");
});
onClient("pkboard:pin", (player, d) => {
  if (!can(player)) return;
  const n = owned(player, d.id, true); if (!n) return;
  const e = pinNote(player, n, !!d.on);
  toast(player, e || (d.on ? "ปักไว้บนสุดแล้ว" : "เลิกปักแล้ว"), !e);
});
onClient("pkboard:img", (player, d) => {
  const v = views.get(player.id), kind = d.full ? "full" : "thumb";
  const n = v && live(v.scope).find((x) => x.id === String(d.id || ""));
  if (!n || !n.img) return;
  let b64 = ""; try { b64 = fs.readFileSync(imgFile(n.id, n.img.v, kind)).toString("base64"); } catch { /* ไฟล์หาย */ }
  send(player, "pkboard:img", { id: n.id, v: n.img.v, full: kind === "full", b64 });
});

// ---------------------------------------------------------------------
// เมนู Home (sixski-admin)
// ---------------------------------------------------------------------
const err = (error) => ({ error });
const meters = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n)) * 10) * 10 : null; };
function placeAt(at) {
  const a = (at.yaw * Math.PI) / 180;
  return { x: Math.round(at.x + Math.cos(a) * AHEAD_CM), y: Math.round(at.y + Math.sin(a) * AHEAD_CM), z: Math.round(at.z + UP_CM), yaw: Math.round(at.yaw * 10) / 10, areaId: at.areaId };
}
const moved = () => { save("config"); pushSpotsAll(); };
const ACT = {
  add(p, d) {
    if (!isScope(d.scope)) return err("เลือกก่อนว่าเป็นบอร์ดของใคร");
    if (cfg.boards.length >= MAX_BOARDS) return err(`วางได้ไม่เกิน ${MAX_BOARDS} จุด`);
    const at = posOf(p); if (!at) return err("อ่านตำแหน่งไม่ได้ ลองใหม่อีกครั้ง");
    const b = { id: newId(), scope: d.scope, ...placeAt(at), see: SEE_CM, use: Math.round(fpOf("Portkey_Board.read").rangeM * 100) };
    b.see = Math.max(b.see, b.use);
    cfg.boards.push(b); editing.set(p.id, b.id); moved();
    adminLog(p, { add: scopeName(b.scope) });
    return `ตั้งบอร์ด ${scopeName(b.scope)} แล้ว เลื่อน ? ให้อยู่กลางบอร์ดได้เลย`;
  },
  edit(p, d) {
    const b = boardById(d.id); if (!b) return err("ไม่พบบอร์ดนี้");
    editing.set(p.id, b.id); pushSpots(p); return null;
  },
  done(p) { editing.delete(p.id); pushSpots(p); flushAll(); return "บันทึกแล้ว"; },
  here(p, d) {
    const b = boardById(d.id), at = posOf(p); if (!b) return err("ไม่พบบอร์ดนี้"); if (!at) return err("อ่านตำแหน่งไม่ได้ ลองใหม่อีกครั้ง");
    Object.assign(b, placeAt(at)); editing.set(p.id, b.id); moved();
    return "ย้ายมาตรงที่ยืนแล้ว";
  },
  /** เลื่อน ? : l/r = ซ้ายขวาเมื่อหันเข้าบอร์ด · u/d = ขึ้นลง · f/b = เข้าหาบอร์ด/ออกมา */
  nudge(p, d) {
    const b = boardById(d.id); if (!b) return err("ไม่พบบอร์ดนี้");
    const a = (b.yaw * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), n = Math.min(100, Math.max(1, Number(d.cm) || 10));
    const v = new Map([["l", [s, -c, 0]], ["r", [-s, c, 0]], ["u", [0, 0, 1]], ["d", [0, 0, -1]], ["f", [c, s, 0]], ["b", [-c, -s, 0]]]).get(d.dir);
    if (!v) return null;
    b.x = Math.round((b.x + v[0] * n) * 10) / 10; b.y = Math.round((b.y + v[1] * n) * 10) / 10; b.z = Math.round((b.z + v[2] * n) * 10) / 10;
    moved(); return null;
  },
  scope(p, d) {
    const b = boardById(d.id); if (!b || !isScope(d.scope)) return err("ไม่พบบอร์ดนี้");
    b.scope = d.scope; moved(); return `เปลี่ยนเป็นบอร์ด ${scopeName(b.scope)}`;
  },
  /** ระยะ: which = see (เห็น ?) / use (กด F) · here = ใช้ระยะที่ยืนอยู่ */
  range(p, d) {
    const b = boardById(d.id), w = d.which === "use" ? "use" : "see"; if (!b) return err("ไม่พบบอร์ดนี้");
    let m = Number(d.m);
    if (d.here) { const x = distTo(b, posOf(p)); if (!Number.isFinite(x)) return err("คุณอยู่คนละที่หรือคนละชั้นกับบอร์ดนี้"); m = x / 100; }
    const cm = meters(m, w === "see" ? 1 : 0.5, 30); if (cm === null) return err("ใส่ตัวเลขเป็นเมตร");
    b[w] = cm;
    if (b.use > b.see) b[w === "see" ? "use" : "see"] = cm;   // กด F ได้ต้องไม่ไกลกว่าที่เห็น ?
    moved(); return `${w === "see" ? "เห็น ?" : "กด F"} ได้ในระยะ ${cm / 100} เมตร`;
  },
  goto(p, d) {
    const b = boardById(d.id), at = posOf(p); if (!b) return err("ไม่พบบอร์ดนี้");
    if (at && at.areaId && b.areaId && at.areaId !== b.areaId) return err("บอร์ดอยู่คนละแผนที่ ไปที่แผนที่นั้นก่อน");
    const a = (b.yaw * Math.PI) / 180;
    try { p.teleport(b.x - Math.cos(a) * 120, b.y - Math.sin(a) * 120, b.z, { yaw: b.yaw, snapToGround: true }); } catch (e) { return err(`วาร์ปไม่ได้: ${e.message}`); }
    return `ไปที่บอร์ด ${scopeName(b.scope)}`;
  },
  del(p, d) {
    const b = boardById(d.id); if (!b) return err("ไม่พบบอร์ดนี้");
    cfg.boards.splice(cfg.boards.indexOf(b), 1);
    for (const [k, v] of editing) if (v === b.id) editing.delete(k);
    moved(); adminLog(p, { del: `จุดบอร์ด ${scopeName(b.scope)}` });
    return "ลบจุดนี้แล้ว (ประกาศยังอยู่)";
  },
  noteDel(p, d) { const n = db.list.find((x) => x.id === String(d.id || "")); if (!n) return err("แผ่นนี้ไม่มีแล้ว"); deleteNote(p, n); return "ลบแล้ว"; },
  notePin(p, d) { const n = db.list.find((x) => x.id === String(d.id || "")); if (!n) return err("แผ่นนี้ไม่มีแล้ว"); const e = pinNote(p, n, !!d.on); return e ? err(e) : d.on ? "ปักไว้บนสุดแล้ว" : "เลิกปักแล้ว"; },
};
function adminState(p) {
  const at = posOf(p);
  return {
    v: VERSION, scopes: SCOPES, edit: editing.get(p.id) || "", maxPins: MAX_PINS,
    boards: cfg.boards.map((b) => { const m = distTo(b, at); return { id: b.id, scope: b.scope, see: b.see / 100, use: b.use / 100, away: Number.isFinite(m) ? Math.round(m / 10) / 10 : null }; }),
    notes: SCOPES.flatMap(([s]) => ordered(s)).map((n) => ({ id: n.id, scope: n.scope, title: n.title, text: n.text.slice(0, 120), img: !!n.img, name: n.name, at: n.at, exp: n.exp, pin: !!n.pin })),
    log: history.slice(-200).reverse().map((h) => ({ t: h.t, act: h.act, scope: h.scope, title: h.title, text: String(h.text || "").slice(0, 200), img: !!h.img, by: h.by, owner: h.owner })),
  };
}
let adminOk = false;
function registerWithAdmin() {
  const a = admin();
  adminOk = false;
  if (!a) return false;
  try {
    a.registerPerms(RES, [[PERM, "บอร์ดประกาศ: วางจุด ปัก ลบ ดูประวัติ"]], "บอร์ดประกาศ");
    adminOk = !!a.registerPage({
      id: PAGE, name: "บอร์ดประกาศ", resource: RES, script: `/${RES}/ui/admin-page.js?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`,
      show: (p) => can(p), state: adminState,
      act(p, type, d) {
        if (!Object.prototype.hasOwnProperty.call(ACT, type)) return null;
        if (!can(p)) return err("คุณไม่มีสิทธิ์ทำสิ่งนี้");
        return ACT[type](p, d || {});
      },
    });
    syncWeb();
  } catch (e) { console.warn(`[${RES}] register admin page failed: ${e && e.message}`); }
  return adminOk;
}

// ---------------------------------------------------------------------
// /checkboard
// ---------------------------------------------------------------------
const yn = (v) => (v ? "✅" : "❌");
function checkLines(p) {
  const key = keyOf(p), at = posOf(p);
  const near = cfg.boards.map((b) => ({ b, d: distTo(b, at) })).filter((x) => Number.isFinite(x.d)).sort((a, b) => a.d - b.d)[0];
  const out = [
    `${RES} v${VERSION} · เมนู Home ${yn(adminOk)} · ตัวละคร ${key ? `เลข ${key.slice(1)} ✅` : "ยังโหลดไม่เสร็จ ❌"}`,
    `จุดบอร์ด ${cfg.boards.length} จุด · ประกาศ: ${SCOPES.map(([s, n]) => `${n.split(" ")[0]} ${live(s).length}${unread(key, s) ? " (มีใหม่)" : ""}`).join(" · ")}`,
  ];
  let web = false; try { web = typeof admin().logBoard === "function"; } catch { /* ไม่ได้เปิด */ }
  out.push(`Log ในเว็บ ${web ? `✅ ส่งแล้ว ${history.filter((h) => h.web).length} รายการ` : "❌ ต้องใช้ sixski-admin 1.24.0 ขึ้นไป"}`);
  if (!near) out.push(cfg.boards.length ? "ไม่มีบอร์ดในห้องหรือชั้นนี้" : "ยังไม่ได้วางบอร์ด (เมนู Home › บอร์ดประกาศ)");
  else {
    const { b, d } = near;
    out.push(`ใกล้สุด: ${scopeName(b.scope)} ห่าง ${(d / 100).toFixed(1)} ม. · กด F ได้ใน ${b.use / 100} ม. ${yn(d <= b.use)} · เห็น ? ใน ${b.see / 100} ม. ${unread(key, b.scope) ? yn(d <= b.see) : "(อ่านครบแล้ว ไม่ขึ้น ?)"}`);
  }
  return out;
}
Events.on("chatCommand", (player, message, command) => { if (String(command || "").toLowerCase() === "checkboard") for (const l of checkLines(player)) say(player, l); });

// ---------------------------------------------------------------------
// เข้า / ออก / เริ่ม / หยุด
// ---------------------------------------------------------------------
Events.on("hmp:character:loaded", (payload) => {
  const player = payload && (payload.player || (payload.session && payload.session.player));
  if (!player) return;
  const ch = payload.character || {};
  // เปลี่ยนตัวละคร = ปิดบอร์ดของตัวเก่า
  if (views.delete(player.id)) send(player, "pkboard:shut", {});
  charId.delete(player.id); charName.delete(player.id);
  if (ch.id !== undefined && ch.id !== null && String(ch.id) !== "") charId.set(player.id, String(ch.id));
  const full = [ch.firstName || ch.firstname || ch.first_name, ch.middleName || ch.middlename || ch.middle_name, ch.lastName || ch.lastname || ch.last_name].filter(Boolean).join(" ") || ch.name || ch.fullName || ch.displayName || "";
  if (full) charName.set(player.id, String(full).trim().slice(0, 60));
  setTimeout(() => { if (player.connected !== false) pushSpots(player); }, 3000);
});
Events.on("playerDisconnect", (player) => {
  if (!player) return;
  for (const m of [views, editing, areaSent, charId, charName]) m.delete(player.id);
  for (const k of [...rateSeen.keys()]) if (k.startsWith(`${player.id}|`)) rateSeen.delete(k);
});
let started = false, timers = [];
function startUp() {
  if (started) return;
  started = true;
  cleanImages(); tick(); registerWithAdmin(); pushSpotsAll();
  console.log(`[${RES}] v${VERSION} ready: ${cfg.boards.length} boards, ${db.list.length} notes, admin ${adminOk ? "ok" : "waiting"} (data: ${DATA_DIR})`);
  let tries = 0;
  const link = setInterval(() => { if (adminOk || registerWithAdmin() || ++tries >= 60) clearInterval(link); }, 2000);
  timers = [link, setInterval(() => tick(), 60000), setInterval(watchAreas, 2000)];
}
Events.on("resourceStart", (name) => { if (name === RES) startUp(); else if (name === HOST && started) setTimeout(registerWithAdmin, 500); });
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name === RES) { clearInterval(sndTimer); clearTimeout(sndFirst); }
  if (name === HOST) adminOk = false;
  if (name !== RES) return;
  for (const t of timers) clearInterval(t);
  timers = []; flushAll(); started = false;
  try { const a = admin(); if (a) a.unregisterPage(PAGE); } catch { /* ไม่เป็นไร */ }
});

// v1.2.0 ประกาศจากระบบ (เช่น นักเรียนดีเด่นจาก Portkey_Book): เรื่องละ 1 แผ่น แผ่นใหม่แทนแผ่นเก่า · แอดมินลบหรือปักได้เหมือนแผ่นอื่น
const sysDays = (v) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(31, n) : 30; };
const sysNote = (tag) => db.list.find((n) => n.sys === String(tag)) || null;
function notice(tag, d = {}) {
  tag = String(tag || ""); const scope = d.scope || "common", title = cleanLine(d.title, TITLE_MAX), text = cleanText(d.text, TEXT_MAX);
  if (!/^[a-z0-9_-]{1,40}$/i.test(tag) || !isScope(scope) || (!title && !text)) return false;
  const old = sysNote(tag), now = Date.now(), days = sysDays(d.days), at = old ? old.scope : "";
  if (old) removeNote(old, "expire", "");
  const n = { id: newId(), seq: ++db.seq, scope, title, text, img: null, by: `sys:${tag}`, sys: tag, name: "ระบบ", at: now, exp: now + days * DAY_MS, days, pin: false };
  db.list.push(n); record("post", n, n.name, null);
  if (at && at !== scope) changed(at);
  changed(scope);
  return true;
}
/** เปลี่ยนจำนวนวันของแผ่นที่ติดอยู่ (นับจากวันที่ติด) */
function noticeDays(tag, v) {
  const n = sysNote(tag); if (!n) return false;
  n.days = sysDays(v); n.exp = n.at + n.days * DAY_MS;
  if (!tick()) changed(n.scope);
  return true;
}
/** ให้ resource อื่นถามได้ว่ามีประกาศที่ยังไม่อ่านไหม · notice / noticeDays = ติดประกาศจากระบบ */
const api = { version: VERSION, notice, noticeDays, unread: (player) => unreadMap(keyOf(player)), count: (scope) => live(scope).length };
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] register api failed: ${e && e.message}`); }

if (typeof module === "object" && module && module.exports) module.exports = { VERSION, syncWeb, cfg, db, seen, history, views, editing, ACT, adminState, tick, unread, ordered, checkLines, startUp, flushAll, jpegSize, distTo, watchAreas, IMG_DIR, DAY_MS };
