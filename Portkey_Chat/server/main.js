// =====================================================================
// Portkey_Chat (ฝั่งเซิร์ฟเวอร์)  v1.7.0
// 💬 แชทของ Portkey (แทน Portkey_THChat)
// - ข้อความมี 4 แบบ: พูด (say) · /me · /do · /ooc
// - คนที่อยู่ในระยะที่คนพิมพ์เลือกเท่านั้นที่เห็น ทั้งในกล่องแชทและบนหัว (ใช้รายชื่อคนชุดเดียวกัน)
// - บนหัว = TextLabel ติดกับผู้เล่น ฟอนต์ไทยของเราเอง (ฝั่งผู้เล่นลงทะเบียนไว้)
// - v1.1.0 กำลังพิมพ์ = จุดขาว 3 จุดบนหัว สว่างไล่กัน คนในระยะที่เลือกเห็น
// - โหมด/ระยะที่เลือกล่าสุดจำไว้กับตัวละคร (เลขตัวละครของ Foundations) ไม่ใช้ player id
// - v1.7.0 คำสั่งอื่น (/checkhud ฯลฯ) ฝั่งผู้เล่นมาถามที่นี่ก่อน (pkchat:cmd) · ไม่มียศ = ใช้ได้แค่ OPEN_COMMANDS · ผ่านแล้วเครื่องผู้เล่นส่งเข้าเกมเอง
//   เป็นด่านที่ช่องแชทเท่านั้น คำสั่งที่มีผลกับเซิร์ฟต้องเช็กสิทธิ์ในสคริปต์ของตัวเองเหมือนเดิม
// - v1.6.0 จดคำสั่งที่พิมพ์ (แบบ cmd) และบ้าน ให้หน้า Log ในเว็บ
// - v1.5.0 ประวัติแชท: เก็บลง data/Portkey_Chat/log วันละไฟล์ 7 วัน ให้แอดมินที่มีสิทธิ์ดูในเว็บควบคุมเซิร์ฟ
// - /chatcheck เช็กแชท · console: pkchat
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Chat";
const VERSION = "1.7.0";
const HOST = "sixski-admin";
const OLD_CHAT = "Portkey_THChat";
const PAGE_ID = "chat";
const PERM = "manage";
const DOT = "•";
const FONT = "PortkeyChat";      // ชื่อเดียวกับที่ฝั่งผู้เล่นลงทะเบียน
const MODES = ["say", "me", "do", "ooc"];
const COLORS = { say: "#FFFFFF", me: "#FFDD55", do: "#FF8A80", ooc: "#D2CDC3" };
const DEFAULTS = { near: 1.5, mid: 10, far: 20, seconds: 6, height: -20, size: 22, x: 20, y: 42 };   // x/y = กล่องแชทห่างจากขอบซ้าย/บน (พิกเซลของจอสูง 1080) · height = ซม. จากจุดเหนือหัวของเกม (ติดลบ = ต่ำลง) · size = ขนาดตัวหนังสือบนหัว
const RANGE_KEYS = ["near", "mid", "far"];
const LIMITS = { near: [0.5, 100], mid: [0.5, 100], far: [0.5, 100], seconds: [2, 20], height: [-60, 150], size: [12, 40], x: [0, 3000], y: [0, 800] };
const MAX_TEXT = 250;
const MAX_SECONDS = 15;          // ข้อความยาวอยู่บนหัวนานขึ้น แต่ไม่เกินเท่านี้ (หรือเท่าที่แอดมินตั้ง ถ้ามากกว่า)
const LINE_WIDTH = 34;           // ตัวอักษรต่อบรรทัดบนหัว
const CAMERA_SLACK = 1500;       // ซม. · เกมวัดระยะวาดจากกล้อง ซึ่งอยู่หลังตัวละคร จึงเผื่อไว้ (ใครเห็นตัดสินจากรายชื่อ ไม่ใช่ค่านี้)
const DOT_MS = 380, TYPING_MS = 6000, TYPING_GAP_MS = 250;   // จุดเลื่อนทุก 0.38 วิ · ไม่ได้ข่าวจากผู้เล่น 6 วิ = ลบเอง
const GAP_MS = 700, BURST = 6, BURST_MS = 10000;   // กันส่งรัว

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
const getApi = (res, name = "api") => { try { return Exports.get(res, name) || null; } catch { return null; } };
function admin() { const a = getApi(HOST); return a && typeof a.registerPage === "function" ? a : null; }
const can = (player) => { try { const a = admin(); return !!(a && a.can(player, `${RES}.${PERM}`)); } catch { return false; } };
/** มียศในเมนูแอดมินไหม · null = sixski-admin ยังไม่เปิด */
const staffOf = (player) => { try { const a = getApi(HOST); return a && typeof a.rankOf === "function" ? !!a.rankOf(player) : null; } catch { return null; } };
const OPEN_COMMANDS = new Set(["ondark", "offdark"]);   // คำสั่งที่ทุกคนใช้ได้
const refreshPage = () => { try { admin() && admin().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function tell(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "💬 แชท", color: 0xe8b44aff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
function onlinePlayers() {
  try { const all = PlayerManager.getAll(); return all ? [...all].filter(Boolean) : []; } catch { return []; }
}

// ---------------------------------------------------------------------
// ที่เก็บไฟล์ (data/Portkey_Chat/)
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const DATA_DIR = process.env.PKCHAT_DATA_DIR || path.join(path.resolve(RES_DIR, "..", ".."), "data", RES);
const OLD_DIR = process.env.PKCHAT_OLD_DIR || path.join(path.resolve(RES_DIR, ".."), OLD_CHAT);
const oldChatThere = () => { try { return fs.existsSync(path.join(OLD_DIR, "package.json")); } catch { return false; } };

function readJson(file) {
  try { const d = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); return d && typeof d === "object" && !Array.isArray(d) ? d : {}; } catch { return {}; }
}
const files = { config: path.join(DATA_DIR, "config.json"), players: path.join(DATA_DIR, "players.json") };
const timers = {};
function writeNow(name) {
  clearTimeout(timers[name]); timers[name] = null;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = files[name] + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(name === "config" ? config : players, null, 2));
    fs.renameSync(tmp, files[name]);
  } catch (e) { console.warn(`[${RES}] save ${name} failed: ${e && e.message}`); }
}
function save(name) { if (!timers[name]) timers[name] = setTimeout(() => writeNow(name), 1000); }

const WHOLE = new Set(["size", "x", "y"]);   // ค่าที่เป็นจำนวนเต็ม
/** ตรวจค่าตั้ง คืน { ok, value } หรือ { ok:false, msg } */
const FIELD_TH = { near: "ระยะใกล้", mid: "ระยะกลาง", far: "ระยะไกล", seconds: "เวลาบนหัว", height: "ความสูงบนหัว", size: "ขนาดตัวหนังสือบนหัว", x: "ห่างจากขอบซ้าย", y: "ห่างจากขอบบน" };
function cleanConfig(input) {
  const out = {};
  for (const k of Object.keys(DEFAULTS)) {
    const raw = input ? input[k] : undefined;
    const n = raw === null || raw === "" ? NaN : Number(raw), [lo, hi] = LIMITS[k];
    if (!Number.isFinite(n) || n < lo || n > hi) return { ok: false, msg: `${FIELD_TH[k]}ต้องอยู่ระหว่าง ${lo} ถึง ${hi}` };
    out[k] = WHOLE.has(k) ? Math.round(n) : Math.round(n * 10) / 10;
  }
  if (!(out.near < out.mid && out.mid < out.far)) return { ok: false, msg: "ระยะต้องเรียง ใกล้ < กลาง < ไกล" };
  return { ok: true, value: out };
}
const config = { ...DEFAULTS };
{
  const saved = readJson(files.config);
  if (saved.size === undefined) delete saved.height;   // ไฟล์ก่อน v1.2.0: ความสูงเดิมต่ำสุดได้แค่ 0 ให้ใช้ค่าใหม่
  const c = cleanConfig({ ...DEFAULTS, ...saved }); if (c.ok) Object.assign(config, c.value);
}
// { "c<เลขตัวละคร>": { mode, range } }
const players = readJson(files.players);
const ranges = () => RANGE_KEYS.map((k) => config[k]);

// ---------------------------------------------------------------------
// ตัวละคร
// ---------------------------------------------------------------------
const charId = new Map();     // player.id -> เลขตัวละคร
const picked = new Map();     // player.id -> { mode, range } (ใช้ระหว่างที่ตัวละครยังโหลดไม่เสร็จด้วย)
const charName = new Map();   // player.id -> ชื่อตัวละคร
function activeChar(player) {
  try { const core = Imports.get("hmp-core"); return (core && core.characters && core.characters.active(player)) || null; } catch { return null; }
}
function keyOf(player) {
  const c = charId.get(player.id);
  if (c) return `c${c}`;
  const ch = activeChar(player);
  return ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "" ? `c${ch.id}` : null;
}
function nameFromCharacter(ch) {
  if (!ch || typeof ch !== "object") return "";
  const full = [ch.firstName || ch.firstname || ch.first_name, ch.middleName || ch.middlename || ch.middle_name, ch.lastName || ch.lastname || ch.last_name].filter(Boolean).join(" ");
  return cleanText(full || ch.name || ch.fullName || ch.displayName || "").slice(0, 60);
}
/** ชื่อที่กรอกตอนสร้างตัวละคร · ยังโหลดไม่เสร็จ = ชื่อในเกม */
const roleName = (player) => nameFromCharacter(activeChar(player)) || charName.get(player.id) || nameOf(player);
/** ชื่อหน้าข้อความ: พูด = ตัวละคร · ooc = ชื่อในเกม (นอกบท) · me / do = ไม่มี */
const lineName = (player, mode) => (mode === "say" ? roleName(player) : mode === "ooc" ? nameOf(player) : "");
const nameOf = (p) => { try { return String(p.nickname || p.name || "ผู้เล่น").slice(0, 60); } catch { return "ผู้เล่น"; } };   // ชื่อเดียวกับป้ายเหนือหัว
const okMode = (m) => MODES.includes(m);
const okRange = (r) => r === 0 || r === 1 || r === 2;
function choiceOf(player) {
  const k = keyOf(player), r = (k && players[k]) || picked.get(player.id) || {};
  return { mode: okMode(r.mode) ? r.mode : "say", range: okRange(r.range) ? r.range : 1 };
}
function setChoice(player, mode, range) {
  const now = choiceOf(player);
  const next = { mode: okMode(mode) ? mode : now.mode, range: okRange(range) ? range : now.range };
  picked.set(player.id, next);
  const k = keyOf(player);
  if (k && (!players[k] || players[k].mode !== next.mode || players[k].range !== next.range)) { players[k] = next; save("players"); }
  return next;
}
const staffSent = new Map();   // player.id -> ยศที่บอกเครื่องผู้เล่นไปแล้ว (มีปุ่มก๊อบไหม)
function pushConfig(player) { const staff = staffOf(player) === true; staffSent.set(player.id, staff); send(player, "pkchat:config", { ...choiceOf(player), staff, ranges: ranges(), pos: { x: config.x, y: config.y }, version: VERSION }); }

// ---------------------------------------------------------------------
// ใครอยู่ในระยะ (ซม.) · คนละโลก / คนละแผนที่ = ไม่เห็น
// ---------------------------------------------------------------------
function placeOf(player) {
  let loc = null, p = null, world = 0;
  try { loc = player.location(); } catch { /* ยังไม่พร้อม */ }
  try { p = player.position; } catch { /* ยังไม่พร้อม */ }
  const src = p || loc;
  if (!src || !Number.isFinite(src.x)) return null;
  try { world = Number(player.virtualWorld) || 0; } catch { world = 0; }
  return { x: src.x, y: src.y, z: src.z, area: (loc && loc.areaId) || "", world };
}
function hearers(player, meters) {
  const me = placeOf(player);
  if (!me) return [player];
  return onlinePlayers().filter((o) => {
    if (o.id === player.id) return true;
    const p = placeOf(o);
    if (!p || p.world !== me.world || (me.area && p.area && me.area !== p.area)) return false;
    return Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z) <= meters * 100;
  });
}

// ---------------------------------------------------------------------
// ข้อความบนหัว
// ---------------------------------------------------------------------
const MARK = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]|\p{M}|\u200d|\ufe0f/u;   // สระบน/ล่าง วรรณยุกต์: ไม่กินที่
const widthOf = (s) => { let n = 0; for (const c of s) if (!MARK.test(c)) n++; return n; };
const segmenter = (g) => { try { return new Intl.Segmenter("th", { granularity: g }); } catch { return null; } };
const WORDS = segmenter("word"), GRAPHEMES = segmenter("grapheme");
const split = (seg, s) => (seg ? [...seg.segment(s)].map((x) => x.segment) : [...s]);
/** ตัดบรรทัดตามคำไทย (เกมตัดเองได้เฉพาะตรงช่องว่าง) */
function wrap(text, width = LINE_WIDTH) {
  const lines = []; let line = "";
  const add = (part) => {
    if (widthOf(line + part) > width && line.trim()) { lines.push(line.trimEnd()); line = part.trimStart(); } else line += part;
  };
  for (const w of split(WORDS, text)) { if (widthOf(w) <= width) add(w); else for (const g of split(GRAPHEMES, w)) add(g); }
  if (line.trim()) lines.push(line.trimEnd());
  return lines.join("\n");
}
const labels = new Map();   // player.id -> { label, timer, dots } · dots = กำลังพิมพ์ (ขั้นของจุด)
let labelError = "";
function dropLabel(id) {
  const l = labels.get(id);
  if (!l) return;
  labels.delete(id);
  clearTimeout(l.timer);
  try { l.label.destroy(); } catch { /* หายไปแล้ว */ }
}
const drawOf = (meters) => Math.round(meters * 100 + CAMERA_SLACK);
/** สร้างป้ายบนหัวแทนอันเก่า · look = ส่วนที่ต่างกันของข้อความกับจุด · ไม่ได้ = null */
function makeLabel(player, text, meters, who, look) {
  dropLabel(player.id);
  const at = placeOf(player);
  if (!at) return null;
  try {
    const label = TextLabel.create(at.x, at.y, at.z, text, {
      attachTo: player, offset: { x: 0, y: 0, z: config.height }, anchor: "bottom", align: "center",
      font: FONT, style: "none", drawDistance: drawOf(meters), occlusion: true, showTo: who, ...look,
    });
    labelError = "";
    return label;
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (msg !== labelError) console.error(`[${RES}] text over head failed: ${msg}`);
    labelError = msg;
    return null;
  }
}
function showLabel(player, mode, text, meters, who) {
  const label = makeLabel(player, wrap(mode === "say" ? text : `${mode.toUpperCase()}  ${text}`), meters, who,
    { fontSize: config.size, color: COLORS[mode], background: { padding: 7, radius: 7, color: "#0E0E10B3" } });
  if (!label) return false;
  const secs = Math.max(config.seconds, Math.min(MAX_SECONDS, config.seconds + Math.max(0, widthOf(text) - 40) * 0.06));
  const timer = setTimeout(() => { if (labels.get(player.id) && labels.get(player.id).label === label) dropLabel(player.id); }, Math.round(secs * 1000));
  labels.set(player.id, { label, timer });
  return true;
}

// ---------------------------------------------------------------------
// v1.1.0 กำลังพิมพ์: จุดขาว 3 จุด ไม่มีกรอบ
// ---------------------------------------------------------------------
const DOT_ALPHA = ["FF", "8C", "40"];   // จุดที่สว่างอยู่ · เพิ่งผ่านไป · จางสุด
const dotText = (step) => [0, 1, 2].map((i) => `{#FFFFFF${DOT_ALPHA[(step - i + 3) % 3]}}${DOT}`).join(" ");
let dotTimer = null;
const typedAt = new Map();   // player.id -> เวลาที่จุดขึ้นล่าสุด
function tickDots() {
  let any = false;
  for (const [id, l] of [...labels]) {
    if (l.dots === undefined) continue;
    if (Date.now() - l.at > TYPING_MS) { dropLabel(id); continue; }
    any = true;
    l.dots = (l.dots + 1) % 3;
    try { l.label.setText(dotText(l.dots)); } catch { dropLabel(id); }
  }
  if (!any && dotTimer) { clearInterval(dotTimer); dotTimer = null; }
}
function setTyping(player, on) {
  if (!player) return;
  const l = labels.get(player.id), now = Date.now();
  const mine = !!(l && l.dots !== undefined);
  if (!on) { if (mine) dropLabel(player.id); return; }
  if (now - (typedAt.get(player.id) || 0) < TYPING_GAP_MS) return;
  typedAt.set(player.id, now);
  const meters = ranges()[choiceOf(player).range], who = hearers(player, meters);
  if (mine) {   // ยังพิมพ์อยู่: ต่อเวลา + คนที่เดินเข้า/ออกระยะ
    l.at = now;
    try { l.label.update({ showTo: who, drawDistance: drawOf(meters) }); } catch { dropLabel(player.id); }
    return;
  }
  const label = makeLabel(player, dotText(0), meters, who, { fontSize: 32, color: "#FFFFFF", markup: true, shadow: { offsetX: 0, offsetY: 1, blur: 3 } });
  if (!label) return;
  labels.set(player.id, { label, timer: null, dots: 0, at: now });
  if (!dotTimer) dotTimer = setInterval(tickDots, DOT_MS);
}

// ---------------------------------------------------------------------
// พิมพ์ข้อความ
// ---------------------------------------------------------------------
// ตัดขึ้นบรรทัดใหม่ ตัวควบคุม และตัวกลับทิศอักษร
const cleanText = (raw) => [...String(raw == null ? "" : raw).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").replace(/[\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "")
  .replace(/\s+/g, " ").trim()].slice(0, MAX_TEXT).join("").trim();
const recent = new Map();   // player.id -> เวลาที่ส่งล่าสุด (ไม่เกิน BURST ครั้ง)
const warnedAt = new Map();
function tooFast(player) {
  const now = Date.now(), list = (recent.get(player.id) || []).filter((t) => now - t < BURST_MS);
  const bad = list.length >= BURST || (list.length && now - list[list.length - 1] < GAP_MS);
  if (!bad) list.push(now);
  recent.set(player.id, list);
  if (bad && now - (warnedAt.get(player.id) || 0) > 2000) { warnedAt.set(player.id, now); tell(player, "พิมพ์เร็วไป รอสักครู่แล้วส่งใหม่"); }
  return bad;
}
// ---------------------------------------------------------------------
// ประวัติแชท: log/YYYY-MM-DD.txt (วันตามเวลาไทย) บรรทัดละข้อความ คั่นด้วย tab
// เวลา ms · ตัวละคร|บ้าน · ชื่อตัวละคร · ชื่อในเกม · แบบ (say me do ooc cmd) · ระยะ ม. · กี่คนได้ยิน · ข้อความ (PkWeb.cs อ่านลำดับเดียวกัน)
// ---------------------------------------------------------------------
const LOG_DIR = path.join(DATA_DIR, "log"), LOG_DAYS = 7, LOG_WAIT_MAX = 5000;
let logWait = [], logTimer = null, logDay = "", logError = "";
const dayOf = (t) => new Date(t + 7 * 3600e3).toISOString().slice(0, 10);
const cell = (v) => String(v == null ? "" : v).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim();
const houseOf = (player) => { try { return String(Exports.get("Portkey_Dormitory", "api").houseOf(player) || ""); } catch { return ""; } };
const whoOf = (player) => { const h = houseOf(player); return `${keyOf(player) || player.accountId || ""}${/^[A-Z][a-z]+$/.test(h) ? `|${h}` : ""}`; };
const CMD_MAX = 20, CMD_MS = 10000, cmdAt = new Map();   // player.id -> เวลาที่พิมพ์คำสั่ง กันพิมพ์รัวจนไฟล์โต
function recordCommand(player, text) {
  const now = Date.now(), list = (cmdAt.get(player.id) || []).filter((t) => now - t < CMD_MS);
  if (list.length < CMD_MAX) { list.push(now); record(player, "cmd", text, "", ""); }
  cmdAt.set(player.id, list);
}
function record(player, mode, text, meters, heard) {
  const t = Date.now();
  logWait.push([dayOf(t), `${[t, whoOf(player), roleName(player), nameOf(player), mode, meters, heard, text].map(cell).join("\t")}\n`]);
  if (!logTimer) logTimer = setTimeout(flushLog, 1000);
}
function flushLog() {
  clearTimeout(logTimer); logTimer = null;
  try {
    if (logWait.length) fs.mkdirSync(LOG_DIR, { recursive: true });
    while (logWait.length) {
      const day = logWait[0][0], n = logWait.findIndex((l) => l[0] !== day), some = logWait.slice(0, n < 0 ? logWait.length : n);
      fs.appendFileSync(path.join(LOG_DIR, `${day}.txt`), some.map((l) => l[1]).join(""));
      logWait = logWait.slice(some.length);
    }
    logError = "";
  } catch (e) {
    if (!logError) console.warn(`[${RES}] save chat history failed: ${e && e.message}`);
    logError = String(e && e.message); logWait = logWait.slice(-LOG_WAIT_MAX);   // ลองใหม่ตอนมีข้อความถัดไป
  }
  dropOldLogs();
}
/** ลบไฟล์ที่เก่ากว่า 7 วัน (นับวันนี้ด้วย) วันละครั้ง */
function dropOldLogs() {
  const today = dayOf(Date.now()); if (today === logDay) return;
  logDay = today; const first = dayOf(Date.now() - (LOG_DAYS - 1) * 86400e3);
  try { for (const n of fs.readdirSync(LOG_DIR)) if (/^\d{4}-\d\d-\d\d\.txt$/.test(n) && n.slice(0, 10) < first) fs.unlinkSync(path.join(LOG_DIR, n)); }
  catch (e) { if (e.code !== "ENOENT") console.warn(`[${RES}] delete old chat history failed: ${e.message}`); }
}

function speak(player, mode, raw, range) {
  if (!player) return false;
  const text = cleanText(raw);
  const c = choiceOf(player);
  mode = okMode(mode) ? mode : c.mode;
  range = okRange(range) ? range : c.range;
  if (!text) { if (mode !== "say") tell(player, `พิมพ์ข้อความต่อท้ายด้วย เช่น /${mode} โบกมือ`); return false; }
  if (tooFast(player)) return false;
  const meters = ranges()[range], who = hearers(player, meters);
  const line = { mode, name: lineName(player, mode), text };
  for (const p of who) send(p, "pkchat:line", line);
  showLabel(player, mode, text, meters, who);
  try { record(player, mode, text, meters, who.filter((p) => p !== player).length); } catch (e) { console.warn(`[${RES}] chat history failed: ${e && e.message}`); }
  return true;
}
function parse(raw) { if (raw && typeof raw === "object") return raw; try { const d = JSON.parse(raw); return d && typeof d === "object" ? d : {}; } catch { return {}; } }
Events.onClient("pkchat:say", (player, raw) => { const d = parse(raw); speak(player, d.mode, d.text, d.range); });
Events.onClient("pkchat:typing", (player, raw) => setTyping(player, parse(raw).on === true));
Events.onClient("pkchat:pick", (player, raw) => { if (!player) return; const d = parse(raw); setChoice(player, d.mode, d.range); });
// v1.7.0 ผู้เล่นพิมพ์คำสั่ง: ให้ผ่านหรือไม่
Events.onClient("pkchat:cmd", (player, raw) => {
  if (!player) return;
  const text = cleanText(parse(raw).text), cmd = (/^\/(\S+)/.exec(text) || [])[1];
  if (!cmd) return;
  const staff = staffOf(player);
  if (staff || OPEN_COMMANDS.has(cmd.toLowerCase())) return send(player, "pkchat:run", { text });
  tell(player, staff === null ? "ระบบยศยังไม่พร้อม รอสักครู่แล้วลองใหม่" : "คำสั่งนี้สำหรับแอดมิน");
});
// เพิ่งได้ / เสียยศ = ปุ่มก๊อบขึ้น / หายเอง
const staffTimer = setInterval(() => { for (const p of onlinePlayers()) if (staffSent.has(p.id) && staffSent.get(p.id) !== (staffOf(p) === true)) pushConfig(p); }, 5000);
Events.onClient("pkchat:hello", (player) => { if (player) pushConfig(player); });
// ทางสำรอง: ผู้เล่นที่กล่องใหม่เปิดไม่ขึ้น พิมพ์จากแชทของเกม · มีตัวรับ chatMessage = เซิร์ฟเลิกกระจายข้อความให้ทุกคนเอง
Events.on("chatMessage", (player, message) => { speak(player, "say", message); });

// ---------------------------------------------------------------------
// เข้าเกม / ออก
// ---------------------------------------------------------------------
Events.on("hmp:character:loaded", (payload) => {
  const player = payload && (payload.player || (payload.session && payload.session.player));
  if (!player) return;
  const ch = payload.character;
  if (ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "") charId.set(player.id, String(ch.id));
  const n = nameFromCharacter(ch);
  if (n) charName.set(player.id, n); else charName.delete(player.id);
  picked.delete(player.id);   // เปลี่ยนตัวละคร = ใช้ค่าของตัวละครนั้น
  pushConfig(player);
});
Events.on("playerDisconnect", (player) => {
  if (!player) return;
  dropLabel(player.id);
  for (const m of [charId, charName, picked, recent, warnedAt, pendingCheck, typedAt, cmdAt, staffSent]) m.delete(player.id);
});

// ---------------------------------------------------------------------
// หน้า "แชท" ในเมนู Home (sixski-admin)
// ---------------------------------------------------------------------
const err = (msg) => ({ error: msg });
function setConfig(input, by) {
  const c = cleanConfig({ ...config, ...(input || {}) });
  if (!c.ok) return err(c.msg);
  Object.assign(config, c.value);
  save("config");
  for (const p of onlinePlayers()) pushConfig(p);
  try { admin() && admin().log("chat", by || null, null, { set: `${ranges().join(" / ")} ม. · ${config.seconds} วินาที · สูง ${config.height} · ขนาด ${config.size} · กล่อง ${config.x},${config.y}` }); } catch { /* ไม่เป็นไร */ }
  refreshPage();
  return `💬 บันทึกแล้ว: ระยะ ${ranges().join(" / ")} ม. · อยู่บนหัว ${config.seconds} วินาที · สูง ${config.height} ซม. · ตัวหนังสือ ${config.size} · กล่องห่างซ้าย ${config.x} บน ${config.y}`;
}
let adminOk = false;
function registerWithAdmin(quiet) {
  const a = admin();
  if (!a) { adminOk = false; if (!quiet) console.error(`[${RES}] ${HOST} not found! Start ${HOST} first (admin page off).`); return false; }
  try {
    a.registerPerms(RES, [[PERM, "ตั้งค่าแชท (ระยะ / ข้อความบนหัว / ตำแหน่งกล่อง)"]], "แชท");
    adminOk = !!a.registerPage({
      id: PAGE_ID, name: "แชท", resource: RES,
      script: `/${RES}/ui/admin-page.js?v=${VERSION}`,
      show: (p) => can(p),
      state: () => ({ config: { ...config }, limits: LIMITS, defaults: DEFAULTS, oldChat: oldChatThere() }),
      act(p, type, data) {
        if (type !== "save" && type !== "reset") return null;
        if (!can(p)) return err("คุณไม่มีสิทธิ์ตั้งค่าแชท");
        return setConfig(type === "reset" ? DEFAULTS : data, p);
      },
    });
  } catch (e) { adminOk = false; console.warn(`[${RES}] register admin page failed: ${e && e.message}`); }
  return adminOk;
}

const api = {
  version: VERSION,
  modes: () => [...MODES],
  ranges: () => ranges(),
  /** ให้ผู้เล่นพูดผ่านสคริปต์: speak(player, "me", "หยิบไม้กายสิทธิ์", 1) · range 0 ใกล้ 1 กลาง 2 ไกล */
  speak: (player, mode, text, range) => speak(player, mode, text, range),
};
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] register api failed: ${e && e.message}`); }

// ---------------------------------------------------------------------
// คำสั่งในแชท: /me /do /ooc (จากแชทของเกม) · /chatcheck
// ---------------------------------------------------------------------
const pendingCheck = new Map();
const yn = (v) => (v ? "✅" : "❌");
function onCommand(player, message, command) {
  const cmd = String(command || "").replace(/^\//, "").toLowerCase();
  const rest = String(message || "").replace(/^\s*\/?\S+\s*/, "");
  if (cmd !== "say" && okMode(cmd)) { speak(player, cmd, rest); return; }
  if (player && cmd) try { recordCommand(player, cleanText(`/${cmd} ${rest}`)); } catch (e) { console.warn(`[${RES}] command history failed: ${e && e.message}`); }
  if (cmd !== "chatcheck") return;
  const c = choiceOf(player), k = keyOf(player);
  tell(player, `Portkey_Chat v${VERSION} · เมนู Home ${yn(adminOk)} · ตัวละคร ${k ? `เลข ${k.slice(1)}` : "ยังโหลดไม่เสร็จ"}`);
  tell(player, `ชื่อที่ขึ้นตอนพูด ${roleName(player)} · โหมด ${c.mode === "say" ? "พูด" : c.mode.toUpperCase()} · ระยะ ${ranges()[c.range]} ม. · ตอนนี้มีคนในระยะ ${hearers(player, ranges()[c.range]).length - 1} คน`);
  tell(player, labelError ? `ข้อความบนหัว ❌ ${labelError.slice(0, 120)}` : "ข้อความบนหัว ✅");
  if (oldChatThere()) tell(player, `⚠ ยังมีแชทเดิม ${OLD_CHAT} อยู่ในเซิร์ฟ ให้แอดมินปิดและย้ายโฟลเดอร์ออก`);
  { const s = staffOf(player); tell(player, `คำสั่ง: ${s ? "มียศ ใช้ได้ทุกคำสั่ง ✅" : s === null ? "sixski-admin ยังไม่เปิด ❌" : `ไม่มียศ ใช้ได้แค่ ${[...OPEN_COMMANDS].map((c) => `/${c}`).join(" ")}`}`); }
  pendingCheck.set(player.id, true);
  send(player, "pkchat:check", {});
}
Events.on("chatCommand", onCommand);
Events.onClient("pkchat:report", (player, raw) => {
  if (!player || !pendingCheck.delete(player.id)) return;
  const d = parse(raw);
  tell(player, `เครื่องคุณ: กล่องแชท ${yn(d.view)} · ปุ่มเปิด ${String(d.key || "-").slice(0, 12).toUpperCase()} · ฟอนต์บนหัว ${yn(d.font)} · แชทเดิมของเกม ${d.native ? "❌ ยังโชว์อยู่" : "✅ ซ่อนแล้ว"} · ก๊อบข้อความ ${d.copy ? "✅" : "❌ เกมรุ่นนี้ก๊อบไม่ได้"}`);
});
Events.on("consoleCommand", (cmd) => {
  if (String(cmd).toLowerCase() !== "pkchat") return;
  console.log(`[${RES}] v${VERSION} · ranges ${ranges().join("/")} m · ${config.seconds}s over head · admin page ${adminOk ? "ok" : "MISSING"} · label ${labelError ? `ERROR ${labelError}` : "ok"} · old chat ${oldChatThere() ? "STILL THERE" : "gone"}`);
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, retryTimer = null;
function stopRetry() { if (retryTimer) { clearInterval(retryTimer); retryTimer = null; } }
function startRetry() {
  stopRetry();
  let tries = 0;
  retryTimer = setInterval(() => { tries++; if (registerWithAdmin(tries < 60) || tries >= 60) stopRetry(); }, 2000);
}
function startUp() {
  if (started) return;
  started = true; dropOldLogs();
  registerWithAdmin(true);
  console.log(`[${RES}] v${VERSION} ready · ranges ${ranges().join("/")} m · admin page ${adminOk ? "ok" : "waiting"} (data: ${DATA_DIR})`);
  if (oldChatThere()) console.warn(`[${RES}] ${OLD_CHAT} is still in the resources folder: stop it and move the folder out, or two chats will show`);
  if (!adminOk) startRetry();
  for (const p of onlinePlayers()) pushConfig(p);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (started && name === HOST) setTimeout(() => registerWithAdmin(false), 500);
});
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name === HOST) { adminOk = false; if (started && !retryTimer) startRetry(); return; }
  if (name !== RES) return;
  stopRetry(); clearInterval(staffTimer);
  for (const id of [...labels.keys()]) dropLabel(id);
  if (dotTimer) { clearInterval(dotTimer); dotTimer = null; }
  for (const n of Object.keys(files)) if (timers[n]) writeNow(n);
  flushLog();
  try { admin() && admin().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  started = false;
});

// ให้ชุดทดสอบเรียกใช้ตรรกะได้ (ในเกมไม่มีผล)
if (typeof module === "object" && module && module.exports) module.exports = { VERSION, DEFAULTS, config, players, labels, wrap, widthOf, cleanText, cleanConfig, choiceOf };
