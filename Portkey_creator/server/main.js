// =====================================================================
// Portkey_creator (ฝั่งเซิร์ฟเวอร์)  v1.4.0
// หน้าสร้างตัวละครของ Portkey
// - ตัวละครใหม่: สร้างใน Foundations ก่อน พอเกิดในโลกครั้งแรก พาไปจุดสร้างตัวละครแล้วเปิดหน้าของเรา
// - ระหว่างแต่ง: อยู่มิติของตัวเอง · ผู้เล่นปรับเวลาบนจอตัวเองได้ · บันทึก = เก็บหน้าตาติดตัวละคร (Foundations)
// - ข้อมูลผูกกับเลขตัวละครของ Foundations ไม่ใช่ player.id (เปลี่ยนทุกครั้งที่เข้าเซิร์ฟ)
// - ตั้งค่าในเมนูแอดมิน sixski-admin (Home) > หน้าสร้างตัวละคร · สิทธิ์ "Portkey_creator.settings" / ".open"
// - ไฟล์: data\Portkey_creator\settings.json · characters.json
// - คำสั่งแชตในเกม: /checkcreator · /hairinfo · /แต่งตัวใหม่ <ID>
// - v1.13.0 แปลงร่าง (แอดมิน): สลับเป็นตัวละครอีกเพศ แต่งได้ จำไว้ครั้งหน้า กลับร่างเดิมได้ · หน้าตาตัวละครจริงไม่ถูกเขียนทับ
// - v1.12.0 แบบสำเร็จรูปที่ให้เลือก (ตั้งในเมนูแอดมิน เช่น 1-5, 31-34) · ปุ่ม "ปรับส่วนสูงหลังบันทึก" · แจ้งผลใส่หน้าตากลับในแชต
// - v1.11.0 ปรับส่วนสูงระหว่างแต่ง: บอกผู้เล่น (pkcreator:rescaled) ให้ใส่ตัวที่แต่งไว้กลับ · ร่างที่บันทึกไม่ตรง = เตือน
// - v1.9.0 ส่วนสูง 90–110% (player.setScale ทั้งตัว เท้าติดพื้น) เก็บแยกตามตัวละคร
// - เข้าเกม (ต้องตั้ง autoOpenOnJoin: false ใน data\\hmp-characters.json): มีตัวละคร = เข้าตัวล่าสุดเลย ·
//   ยังไม่มี = เปิดหน้าของเราให้สร้างตัวละครใหม่ · เกิดที่ห้องนั่งเล่นของบ้านตัวเอง (แอดมินตั้งจุดในเมนู)
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "Portkey_creator";
const VERSION = "1.25.0";
const FEET = 95;                    // ตำแหน่งตัวละคร (กลางตัว) สูงกว่าพื้น ~95 ซม.
const WORLD_BASE = 5000000;         // มิติส่วนตัวตอนแต่งตัว = WORLD_BASE + player.id
const SESSION_MAX_MS = 30 * 60 * 1000;
const LOOK_WAIT_MS = 25000;

const errText = (e) => (e && e.message) || String(e);
function fail(what, e) { console.error(`[${RES}] ${what}: ${errText(e)}`); }

// ---------------------------------------------------------------------
// ไฟล์
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const DATA_DIR = process.env.PKCREATOR_DATA_DIR || path.join(path.resolve(findResDir(), "..", ".."), "data", RES);
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
const CHARS_FILE = path.join(DATA_DIR, "characters.json");
const FORMS_FILE = path.join(DATA_DIR, "forms.json");
function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); }
  catch (e) { fail(`read ${path.basename(file)} failed (using defaults, file kept as .bad)`, e); try { fs.copyFileSync(file, file + ".bad"); } catch { /* ไม่เป็นไร */ } return fallback; }
}
function writeJson(file, value) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
    fs.renameSync(tmp, file);
    return true;
  } catch (e) { fail(`write ${path.basename(file)} failed`, e); return false; }
}

// ---------------------------------------------------------------------
// ตั้งค่า
// ---------------------------------------------------------------------
// หมวดที่แอดมินเปิด/ปิดได้ (ต้องตรงกับ GROUPS ใน client/main.js)
const GROUP_IDS = ["preset", "face", "cheek", "glasses", "hairStyle", "beard", "freckles", "moles", "scars", "mark", "eyes", "voice", "other"];
const CAMERAS = { near: { dist: 120, height: 65, pitch: -4, fov: 30 }, mid: { dist: 200, height: 45, pitch: -3, fov: 34 }, far: { dist: 320, height: 20, pitch: 0, fov: 38 } };
const DEFAULTS = {
  enabled: true,          // เปิดหน้าของเราให้ตัวละครใหม่อัตโนมัติ
  spot: null,             // { x, y, z (พื้น), yaw, name }
  camera: "mid",          // near | mid | far
  hour: 12,               // เวลาเริ่มต้นบนจอผู้เล่น
  selfTime: true,         // ผู้เล่นปรับเวลาเองได้
  isolate: true,          // แยกมิติระหว่างแต่ง
  clearWeather: true,     // บังคับแดดออกบนจอผู้เล่น
  hidden: [],             // หมวดที่ปิด (GROUP_IDS)
  thai: true,             // ช่องคำอ่านภาษาไทย
  thaiRequired: false,    // บังคับกรอกคำอ่าน
  installedAt: 0,         // เวลาที่ติดตั้งครั้งแรก (ตัวละครที่สร้างก่อนหน้านี้ไม่เด้ง)
  login: true,            // เข้าเกม: ข้ามหน้าเลือกตัวละครของ Foundations (เข้าตัวล่าสุด / ไม่มีตัวละคร = หน้าของเรา)
  letter: true,
  presets: "",            // v1.12.0 แบบสำเร็จรูปที่ให้เลือก เช่น "1-5, 31-34" · ว่าง = ทุกแบบ
  heightLater: false,     // v1.12.0 true = ระหว่างแต่งเปลี่ยนแค่ตัวเลข ย่อขยายตัวหลังบันทึก           // v1.3.0 จดหมายตอบรับเข้าโรงเรียนขึ้นก่อนหน้าสร้างตัวละคร (ตัวละครใหม่เท่านั้น)
  points: {},             // v1.4.0 POINTS -> { x, y, z (พื้น), yaw, name, areaId }
};
// จุดเกิด 2 จุด: join = จุดเข้าเซิร์ฟ (World.setSpawn) · newChar = หลังบันทึกตัวละครใหม่
const POINTS = ["join", "newChar"];
const POINT_TH = { join: "จุดเข้าเซิร์ฟ", newChar: "จุดเกิดตัวละครใหม่" };
function cleanSpot(s) {
  if (!s || typeof s !== "object") return null;
  const x = Number(s.x), y = Number(s.y), z = Number(s.z);
  if (![x, y, z].every(Number.isFinite)) return null;
  const yaw = Number.isFinite(Number(s.yaw)) ? ((Number(s.yaw) % 360) + 360) % 360 : 0;
  const out = { x: Math.round(x), y: Math.round(y), z: Math.round(z), yaw: Math.round(yaw), name: String(s.name || "").slice(0, 40) };
  if (s.areaId) out.areaId = String(s.areaId).slice(0, 64);
  return out;
}
// v1.12.0 "1-5, 31-34" -> ข้อความที่จัดแล้ว · ผิดรูป = null · ว่าง = ""
const PRESET_MAX = 200;
function presetNums(text) {
  const out = new Set();
  for (const part of String(text || "").split(/[,\s]+/).filter(Boolean)) {
    const m = /^(\d{1,3})(?:-(\d{1,3}))?$/.exec(part);
    if (!m) return null;
    const a = Number(m[1]), b = Number(m[2] || m[1]);
    if (a < 1 || b < a || b > PRESET_MAX) return null;
    for (let i = a; i <= b; i++) out.add(i);
  }
  return [...out].sort((x, y) => x - y);
}
function cleanPresets(text) {
  const n = presetNums(text);
  if (!n) return null;
  const parts = [];
  for (let i = 0; i < n.length; i++) {
    let j = i;
    while (j + 1 < n.length && n[j + 1] === n[j] + 1) j++;
    parts.push(j > i ? `${n[i]}-${n[j]}` : `${n[i]}`);
    i = j;
  }
  return parts.join(", ");
}
function cleanSettings(raw) {
  const s = { ...DEFAULTS, ...(raw && typeof raw === "object" ? raw : {}) };
  const out = {
    enabled: s.enabled !== false,
    spot: cleanSpot(s.spot),
    camera: CAMERAS[s.camera] ? s.camera : "mid",
    hour: Math.min(23, Math.max(0, Math.trunc(Number(s.hour)) || 0)),
    selfTime: s.selfTime !== false,
    isolate: s.isolate !== false,
    clearWeather: s.clearWeather !== false,
    hidden: Array.isArray(s.hidden) ? [...new Set(s.hidden.map(String).filter((g) => GROUP_IDS.includes(g)))] : [],
    thai: s.thai !== false,
    thaiRequired: !!s.thaiRequired,
    installedAt: Number(s.installedAt) || 0,
    login: s.login !== false,
    letter: s.letter !== false,
    presets: cleanPresets(s.presets) || "",
    heightLater: !!s.heightLater,
    points: {},
  };
  for (const k of POINTS) { const sp = cleanSpot(s.points && s.points[k]); if (sp) out.points[k] = sp; }
  if (!Number.isFinite(Number(raw && raw.hour))) out.hour = DEFAULTS.hour;
  if (!out.thai) out.thaiRequired = false;
  return out;
}
let settings;
{ // v1.16.0 ลบจุดฟื้นห้องนั่งเล่นบ้าน / คนที่ยังไม่มีบ้าน (หมดสติ = จุดโรงพยาบาลของ sixski-hud ที่เดียว) · เก็บพิกัดเดิมไว้ในไฟล์สำรอง
  const raw = readJson(SETTINGS_FILE, null), old = raw && (Object.keys(raw.commonRooms || {}).length || (raw.points && raw.points.noHouse));
  settings = cleanSettings(raw);
  if (old) { writeJson(path.join(DATA_DIR, "settings.before-1.16.0.json"), raw); writeJson(SETTINGS_FILE, settings); }
}
if (!settings.installedAt) { settings.installedAt = Date.now(); writeJson(SETTINGS_FILE, settings); }
const saveSettings = () => writeJson(SETTINGS_FILE, settings);

// ตัวละครที่แต่งกับหน้านี้แล้ว: characterId -> { t, thai }
let chars = readJson(CHARS_FILE, {});
if (!chars || typeof chars !== "object" || Array.isArray(chars)) chars = {};
const saveChars = () => writeJson(CHARS_FILE, chars);
// v1.13.0 แปลงร่าง: characterId -> { look (ร่างแปลง), height, real (หน้าตาจริงก่อนแปลง), realGender, on, t }
let forms = readJson(FORMS_FILE, {});
if (!forms || typeof forms !== "object" || Array.isArray(forms)) forms = {};
const saveForms = () => writeJson(FORMS_FILE, forms);

// ---------------------------------------------------------------------
// Foundations (hmp-core)
// ---------------------------------------------------------------------
let coreApi = null;
function core() {
  if (coreApi) return coreApi;
  try { if (typeof Imports === "object" && Imports && typeof Imports.get === "function") coreApi = Imports.get("hmp-core") || null; } catch { coreApi = null; }
  return coreApi;
}
const charOf = new Map();     // player.id -> characterId (string)
const charInfo = new Map();   // player.id -> { createdAt, name }
const spawned = new Set();    // player.id ที่เกิดในโลกแล้ว
const sawCreator = new Set(); // player.id ที่เห็นหน้าสร้างตัวละครของ Foundations ก่อนเกิด
const sessions = new Map();   // player.id -> { cid, back, world, timer, by, saving }
const pendingLook = new Map(); // player.id -> { until, cid }

function playerOf(x) { return x && typeof x === "object" ? (x.player || (x.session && x.session.player) || null) : null; }
function allPlayers() { try { return PlayerManager.getAll(); } catch { return []; } }
const nameOf = (p) => String((p && p.nickname) || "ผู้เล่น");
function timeOf(v) {
  if (v instanceof Date) return v.getTime();
  if (typeof v === "number") return v < 1e12 ? v * 1000 : v;
  if (typeof v === "string" && v) { const t = Date.parse(v); return Number.isFinite(t) ? t : 0; }
  return 0;
}
function characterName(c) {
  if (!c || typeof c !== "object") return "";
  const parts = [c.firstName || c.first_name, c.lastName || c.last_name].filter(Boolean);
  return String(c.name || c.displayName || parts.join(" ") || "").slice(0, 60);
}

// ---------------------------------------------------------------------
// ส่งข้อความหาผู้เล่น
// ---------------------------------------------------------------------
function send(player, ev, data) {
  try { player.emit(ev, JSON.stringify(data == null ? {} : data)); }
  catch (e) { fail(`send ${ev} to player ${player && player.id} failed`, e); }
}
function toast(player, msg, ok = true) { send(player, "pkcreator:toast", { msg, ok }); }
function parse(p) { if (typeof p !== "string") return p && typeof p === "object" ? p : {}; try { const v = JSON.parse(p); return v && typeof v === "object" ? v : {}; } catch { return {}; } }

// ---------------------------------------------------------------------
// ตำแหน่ง / มิติ
// ---------------------------------------------------------------------
function posOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; const at = l && (l.position || l); if (at && Number.isFinite(Number(at.x))) return { x: +at.x, y: +at.y, z: +at.z }; } catch { /* ไม่มี */ }
  try { const at = p.position; if (at && Number.isFinite(Number(at.x))) return { x: +at.x, y: +at.y, z: +at.z }; } catch { /* ไม่มี */ }
  return null;
}
// at.z = ระดับพื้น
function moveTo(p, at) {
  try { p.teleport(at.x, at.y, at.z + FEET, { yaw: at.yaw || 0, snapToGround: true }); return true; }
  catch (e1) {
    try { p.position = { x: at.x, y: at.y, z: at.z + FEET }; return true; }
    catch (e2) { fail(`teleport player ${p && p.id} failed (${errText(e1)})`, e2); return false; }
  }
}
function worldOf(p) { try { return Number(p.virtualWorld) || 0; } catch { return 0; } }
const isOurWorld = (w) => w >= WORLD_BASE && w < WORLD_BASE + 10000000;   // มิติส่วนตัวของหน้าสร้างตัวละคร
function setWorld(p, w) {
  try { p.setVirtualWorld(w); return true; } catch (e) { fail(`set virtual world ${w} for player ${p && p.id} failed`, e); return false; }
}

// ---------------------------------------------------------------------
// ตัดสินว่าตัวละครนี้ต้องเปิดหน้าสร้างตัวละครไหม
// ---------------------------------------------------------------------
// v1.3.6 ไม่รู้ว่าผู้เล่นใช้ตัวละครไหน (เช่น restart resource ตอนผู้เล่นออนไลน์) = ถาม Foundations ตรงๆ
function learnChar(player) {
  if (!player) return null;
  if (charOf.has(player.id)) return charOf.get(player.id);
  const c = core();
  if (!c || !c.characters || typeof c.characters.active !== "function") return null;
  let ch = null;
  try { ch = c.characters.active(player); } catch (e) { fail(`read active character of player ${player.id} failed`, e); return null; }
  if (!ch || ch.id === undefined || ch.id === null) return null;
  charOf.set(player.id, String(ch.id));
  charInfo.set(player.id, { createdAt: timeOf(ch.createdAt || ch.created_at || ch.created), name: characterName(ch) });
  return String(ch.id);
}
function learnAll() {
  let n = 0;
  for (const p of allPlayers()) if (p && p.connected !== false && !charOf.has(p.id) && learnChar(p)) { spawned.add(p.id); n++; }
  if (n) console.log(`[${RES}] picked up the active character of ${n} online player(s) from Foundations`);
}

function isNewCharacter(playerId) {
  const cid = charOf.get(playerId);
  if (!cid || chars[cid]) return false;
  if (sawCreator.has(playerId)) return true;
  const info = charInfo.get(playerId);
  const created = info ? info.createdAt : 0;
  return !!created && created >= settings.installedAt;
}

// ---------------------------------------------------------------------
// เข้าเกม: แทนหน้าเลือกตัวละคร (hmp-characters) และหน้าเลือกจุดเกิด (hmp-spawn) ของ Foundations
// - ต้องตั้ง "autoOpenOnJoin": false ใน data\hmp-characters.json ไม่งั้นหน้าเดิมขึ้นซ้อน (ระบบนี้จะไม่ทำงานและขึ้น error)
// - ตั้ง "showSelector": false ใน data\hmp-spawn.json = ไม่ถามจุดเกิด เกิดที่ "จุดล่าสุด" ซึ่งเราเขียนเป็นห้องนั่งเล่นของบ้านก่อนเลือกตัวละคร
// - พังตรงไหน = เปิดหน้าเลือกตัวละครของ Foundations ให้ ผู้เล่นไม่ติดค้าง
// ---------------------------------------------------------------------
const FOUNDATIONS_DATA = process.env.PKCREATOR_FOUNDATIONS_DIR || path.join(process.cwd(), "data");
const ready = new Map();        // player.id -> Set("session" | "world" | "loading")
const loginDone = new Set();    // player.id ที่จัดการตอนเข้าเกมไปแล้ว
const pendingCreate = new Map(); // player.id -> { name, pronoun, thai, revision, until }
const warned = new Set();
function warnOnce(key, msg) { if (warned.has(key)) return; warned.add(key); console.error(`[${RES}] ${msg}`); }
function envBool(v) { const t = String(v).trim().toLowerCase(); return !["0", "false", "no", "off", ""].includes(t); }
function readFoundations(name) {
  const file = path.join(FOUNDATIONS_DATA, name);
  if (!fs.existsSync(file)) return {};
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")) || {}; }
  catch (e) { warnOnce(`read-${name}`, `cannot read ${file}: ${errText(e)}`); return {}; }
}
// หน้าเลือกตัวละครของ Foundations ปิดอยู่ไหม (autoOpenOnJoin: false)
function foundationsSelectorOff() {
  if (process.env.HMP_CHARACTERS_AUTO_OPEN) return !envBool(process.env.HMP_CHARACTERS_AUTO_OPEN);
  return readFoundations("hmp-characters.json").autoOpenOnJoin === false;
}
function spawnSelectorOff() {
  if (process.env.HMP_SPAWN_SELECTOR) return !envBool(process.env.HMP_SPAWN_SELECTOR);
  return readFoundations("hmp-spawn.json").showSelector === false;
}
function imp(name) { try { return typeof Imports === "object" && Imports ? Imports.get(name) || null : null; } catch { return null; } }
// เปิดหน้าเลือกตัวละครของ Foundations แทน (ทางหนีไฟ)
function fallbackUi(player, why) {
  console.error(`[${RES}] login for player ${player && player.id} fell back to the Foundations selector: ${why}`);
  const ch = imp("hmp-characters");
  if (!ch || !ch.ui || typeof ch.ui.open !== "function") { console.error(`[${RES}] hmp-characters ui not found: player ${player && player.id} has no way to choose a character`); return; }
  Promise.resolve().then(() => ch.ui.open(player, { mode: "join" })).catch((e) => fail(`open Foundations selector for player ${player && player.id} failed`, e));
}
// เขียน "จุดล่าสุด" ของตัวละคร (hmp-spawn จะพาไปเกิดตรงนั้น)
// ตัวละครใหม่ (fresh) = จุดเกิดตัวละครใหม่ · มีบ้าน = ห้องนั่งเล่น · ไม่มีบ้าน / บ้านยังไม่ตั้งห้อง = จุดเกิดคนที่ยังไม่มีบ้าน
// ไม่มีจุดให้ใช้ = ไม่ยุ่ง (เกิดตรงที่ออกเกมครั้งล่าสุด)
async function writeLast(cid, spot) {
  const c = core();
  if (!c || !c.metadata) { warnOnce("core-meta-missing", "hmp-core not found: spawn points are not used"); return false; }
  const at = { x: spot.x, y: spot.y, z: spot.z + FEET, yaw: spot.yaw };
  if (spot.areaId) at.areaId = spot.areaId;
  await c.metadata.setCharacter(Number(cid), "hmp-spawn:last-location", at);
  return true;
}
// v1.14.0 เข้าเซิร์ฟ = เกิดตรงที่ออกเกมครั้งล่าสุด (ไม่เขียนทับ) · เฉพาะตัวละครใหม่ = จุดเกิดตัวละครใหม่ (สถานีรถไฟ)
const freshArrive = new Map();   // เลขตัวละคร -> { spot, until } ตัวละครใหม่ที่ต้องไปโผล่ที่จุดเกิดตัวละครใหม่
async function prepareSpawn(cid, opts) {
  if (!(opts && opts.fresh)) return false;
  const sp = settings.points.newChar;
  if (!sp) { warnOnce("no-newchar", "new character spawn point is not set (admin menu > หน้าสร้างตัวละคร > จุดเกิด): new characters stay where they were created"); return false; }
  freshArrive.set(String(cid), { spot: sp, until: Date.now() + 120000 });
  return writeLast(cid, sp);
}
// ตัวละครใหม่เกิดในโลกแล้วแต่ไม่ถึงจุดเกิดตัวละครใหม่ (เกมพาไปที่อื่น) = วาร์ปไปให้
function checkFreshArrive(player, cid) {
  const f = freshArrive.get(String(cid));
  if (!f) return;
  freshArrive.delete(String(cid));
  if (Date.now() > f.until || !player.connected) return;
  const at = posOf(player);
  if (at && Math.hypot(at.x - f.spot.x, at.y - f.spot.y) < 1500) return;
  console.log(`[${RES}] new character ${cid} spawned away from the new character spawn point: moving there`);
  moveTo(player, f.spot);
}
// v1.4.0 จุดเข้าเซิร์ฟ: ArcaneMP World.setSpawn (ผู้เล่นโผล่ตรงนี้ตอนเข้าเซิร์ฟ แทนหอนอนของบ้าน)
let joinState = { ok: false, why: "ยังไม่ได้ตั้ง" };
let spawnBefore;   // จุดที่มีอยู่ก่อนเราตั้ง (เช่น worldSpawn ของ hmp-spawn) ไว้คืนตอนลบ / ปิด resource
const OVERLAND = (a) => !a || String(a).toLowerCase() === "overland";
function applyJoinSpawn() {
  const sp = settings.points.join;
  const W = typeof World === "object" && World ? World : null;
  if (!W || typeof W.setSpawn !== "function") {
    joinState = { ok: false, why: "เซิร์ฟไม่มีคำสั่ง World.setSpawn" };
    if (sp) warnOnce("no-setspawn", "World.setSpawn not found: players keep loading into the house dormitory");
    return false;
  }
  try {
    if (!sp) {
      if (spawnBefore !== undefined) { W.setSpawn(spawnBefore); spawnBefore = undefined; }
      joinState = { ok: false, why: "ยังไม่ได้ตั้ง" };
      return true;
    }
    if (!OVERLAND(sp.areaId)) { joinState = { ok: false, why: `จุดอยู่ในแมป ${sp.areaId} ต้องอยู่ใน Overland` }; console.error(`[${RES}] join spawn point is in ${sp.areaId}, not Overland: not used`); return false; }
    if (spawnBefore === undefined) {
      const before = W.spawn === undefined ? null : W.spawn;
      spawnBefore = before;
      if (before) console.log(`[${RES}] another spawn point was set (hmp-spawn worldSpawn?): the join spawn point replaces it`);
    }
    const ok = W.setSpawn({ position: { x: sp.x, y: sp.y, z: sp.z + FEET }, yaw: sp.yaw || 0 });
    joinState = ok ? { ok: true, why: "" } : { ok: false, why: "เกมไม่รับจุดนี้" };
    if (!ok) console.error(`[${RES}] World.setSpawn refused the join spawn point (${sp.x}, ${sp.y}, ${sp.z})`);
    return ok;
  } catch (e) { joinState = { ok: false, why: "ตั้งจุดไม่สำเร็จ" }; fail("World.setSpawn failed", e); return false; }
}
function markReady(player, what) {
  if (!player || player.id === undefined) return;
  if (!ready.has(player.id)) ready.set(player.id, new Set());
  ready.get(player.id).add(what);
  tryLogin(player).catch((e) => { fail(`login flow for player ${player.id} failed`, e); fallbackUi(player, errText(e)); });
}
async function tryLogin(player) {
  if (!settings.login || loginDone.has(player.id)) return false;
  const r = ready.get(player.id);
  if (!r || !r.has("session") || !r.has("world") || !r.has("loading")) return false;
  const c = core();
  if (!c || !c.sessions || !c.characters) { loginDone.add(player.id); warnOnce("core-missing", "hmp-core not found: login flow off"); return false; }
  const session = c.sessions.get(player);
  if (!session) return false;
  loginDone.add(player.id);
  if (c.characters.active(player)) return false;
  if (!foundationsSelectorOff()) { warnOnce("selector-on", `login flow off: set "autoOpenOnJoin": false in ${path.join(FOUNDATIONS_DATA, "hmp-characters.json")} then restart hmp-characters`); return false; }
  const list = await c.characters.list(player);
  if (!player.connected) return false;
  if (!list.length) {
    const res = openFor(player, null, { create: true });
    if (res && res.error) fallbackUi(player, res.error);
    return true;
  }
  let last = null;
  try { last = Number(await c.metadata.getAccount(session.account.id, "hmp-characters:last")) || null; } catch (e) { fail(`read last character of account ${session.account.id} failed`, e); }
  const pick = list.find((x) => x.id === last) || list.slice().sort((a, b) => timeOf(b.updatedAt) - timeOf(a.updatedAt))[0];
  await c.characters.select(player, pick.id);
  try { await c.metadata.setAccount(session.account.id, "hmp-characters:last", pick.id); } catch (e) { fail("save last character failed", e); }
  console.log(`[${RES}] player ${player.id} (${nameOf(player)}) entered as character ${pick.id} (${pick.name})`);
  return true;
}
const genderOf = (v) => (v === "male" || v === "female" ? v : "");
const GENDER_TH = { male: "ชาย", female: "หญิง" };
// v1.11.0 ร่างที่เซิร์ฟได้ ไม่ตรงกับที่แต่งไว้ = เตือน (ยังบันทึก เพราะเป็นหน้าตาที่ผู้เล่นเห็นอยู่จริง)
function checkGender(player, want, look, what) {
  const got = genderOf(look && look.gender);
  if (!want || !got || want === got) return "";
  console.error(`[${RES}] ${what}: body is ${got} but the player made a ${want} character (player ${player.id})`);
  return `ร่างที่บันทึกเป็น${GENDER_TH[got]} ไม่ตรงกับที่แต่ง (${GENDER_TH[want]}) เปิดแต่งตัวใหม่แล้วเลือกแบบสำเร็จรูปอีกครั้งได้เลย`;
}
const pronounOf = (v) => (v === "witch" || v === "wizard" ? v : "");
const withPronoun = (look, v) => { const p = pronounOf(v); return p && Number(look.version) >= 5 ? { ...look, pronoun: p } : look; };
// ชื่อแบบเดียวกับ hmp-characters
const cleanPart = (v) => String(v == null ? "" : v).normalize("NFKC").replace(/[^\p{L}\p{M}' -]/gu, "").replace(/\s+/g, " ").trim().slice(0, 32);

// ---------------------------------------------------------------------
// เปิด / ปิดหน้าสร้างตัวละคร
// ---------------------------------------------------------------------
function openFor(player, by, opts) {
  const create = !!(opts && opts.create);
  if (!player || !player.connected) return { error: "ผู้เล่นไม่อยู่ในเซิร์ฟแล้ว" };
  if (sessions.has(player.id)) return { error: "ผู้เล่นคนนี้เปิดหน้าสร้างตัวละครอยู่แล้ว" };
  const cid = create ? null : learnChar(player);
  if (!cid && !create) { console.error(`[${RES}] cannot open creator for player ${player.id} (${nameOf(player)}): no active Foundations character`); return { error: "ผู้เล่นคนนี้ยังไม่ได้เลือกตัวละคร ให้ออกแล้วเข้าเกมใหม่" }; }
  // วาร์ปไปจุดสร้างตัวละคร: เฉพาะตัวละครใหม่ (สร้างใหม่ / เพิ่งเกิดครั้งแรก) · รีสกินตัวละครเดิม = แต่งตรงที่ยืน
  const surgery = !create && !!(opts && opts.surgery);   // v1.22.0 บัตรศัลยกรรม
  const form = !create && !surgery && !!(opts && opts.form), fr = cid ? forms[cid] : null;
  if (!form && fr && fr.on) return { error: "ผู้เล่นคนนี้แปลงร่างอยู่ ให้กดกลับร่างเดิมก่อน (ไม่งั้นร่างแปลงจะทับหน้าตาจริง)" };
  if (formBusy.has(player.id)) return { error: "กำลังเปลี่ยนร่างอยู่ รอสักครู่" };
  const base = surgery ? lookNow(player) : null;
  if (surgery && !base) return { error: "เกมยังส่งหน้าตามาไม่ครบ ลองใหม่อีกครั้ง" };
  const warp = !!settings.spot && (create || !!(opts && opts.fresh));
  const here = posOf(player);
  const back = warp && !create ? here : null;
  const nowH = form && fr && fr.on ? cleanHeight(fr.height) || 100 : heightOf(cid);   // ส่วนสูงของร่างที่ยืนอยู่ตอนนี้
  const height = form && fr && fr.look ? cleanHeight(fr.height) || 100 : nowH;
  const sess = { surgery, base, form, height, oldHeight: nowH, visual: false, cid, create, warp, here: here ? { x: here.x, y: here.y, z: here.z } : null, back: back ? { x: back.x, y: back.y, z: back.z - FEET } : null, world: null, timer: null, by: by || null, saving: false };
  if (settings.isolate) {
    const cur = worldOf(player);
    if (cur === 0) { const w = WORLD_BASE + (Number(player.id) || 0); if (setWorld(player, w)) sess.world = w; }
  }
  if (warp) moveTo(player, settings.spot);
  else if (!settings.spot && (create || (opts && opts.fresh))) console.error(`[${RES}] no creation spot set: player ${player.id} customises where they stand (set it in admin menu > หน้าสร้างตัวละคร)`);
  sess.timer = setTimeout(() => { console.error(`[${RES}] creator session of player ${player.id} timed out after 30 min`); finish(player, false); }, SESSION_MAX_MS);
  sessions.set(player.id, sess);
  const info = charInfo.get(player.id) || {};
  send(player, "pkcreator:open", {
    spot: warp ? settings.spot : null, camera: CAMERAS[settings.camera], hour: settings.hour, selfTime: settings.selfTime, clearWeather: settings.clearWeather,
    surgery, hidden: surgery ? [] : settings.hidden, thai: settings.thai && !form && !surgery, thaiRequired: settings.thaiRequired && !form && !surgery,
    form: form ? { gender: formGender(fr), look: fr && fr.look && !fr.on ? fr.look : null, on: !!(fr && fr.on) } : null,   // v1.13.0 แปลงร่าง
    name: create ? "" : info.name || nameOf(player), thaiName: (cid && chars[cid] && chars[cid].thai) || "", world: sess.world, create,
    profile: (!surgery && cid && chars[cid] && chars[cid].profile) || null, nationalities: NATIONALITIES, snds: sndMap,
    height, heightOk: typeof player.setScale === "function", heightLater: settings.heightLater,
    presets: settings.presets && !form ? presetNums(settings.presets).map((n) => n - 1) : null,   // เลขแบบ (เริ่ม 0) ที่ให้เลือก · null = ทุกแบบ
    letter: settings.letter && (create || !!(opts && opts.fresh)),   // v1.3.0 จดหมายตอบรับ: เฉพาะตัวละครใหม่ (แอดมินสั่งแต่งตัวใหม่ = ไม่ขึ้น)
  });
  console.log(`[${RES}] opened creator for player ${player.id} (${nameOf(player)}) ${create ? "to create a new character" : `character ${cid}`}${by ? ` by ${nameOf(by)}` : ""}`);
  return `เปิดหน้าสร้างตัวละครให้ ${nameOf(player)} แล้ว`;
}
// ออกจากหน้า: keep = บันทึกแล้ว · คืนมิติ + พากลับจุดเดิม
function finish(player, keep) {
  const sess = player && sessions.get(player.id);
  if (!sess) return;
  sessions.delete(player.id);
  sess.closedKeep = !!keep;
  clearTimeout(sess.timer);
  if (keep && sess.cid && !sess.form) { chars[sess.cid] = { ...(chars[sess.cid] || {}), t: Date.now(), height: sess.height }; saveChars(); }
  if (sess.create) pendingCreate.delete(player.id);
  if (!player.connected) return;
  // ไม่บันทึก = คืนส่วนสูงเดิม · ตัวละครใหม่ที่สร้างสำเร็จ ส่วนสูงเก็บใน createCharacter แล้ว
  if (!keep) undoHeight(player, sess, "closed without saving");
  // v1.18.0 บันทึกแล้ว = ส่วนสูงจริงพร้อมหน้าตาที่เพิ่งบันทึก (ตัวละครใหม่ทำตอนเกิดในโลก)
  if (keep && sess.cid && !sess.form && (sess.height !== sess.oldHeight || sess.visual)) savedHeight(player, sess.cid, sess.height, "saved").catch((e) => fail(`set height of player ${player.id} failed`, e));
  if (sess.world !== null) backToMain(player, "closed the creator");
  if (sess.warp && sess.back) moveTo(player, sess.back);
  else lastClose.set(player.id, { at: Date.now(), here: sess.here });   // แต่งตรงที่ยืน: ผู้เล่นขอพากลับได้ถ้าตกแมป (pkcreator:fell)
  send(player, "pkcreator:close", {});
}
// คืนมิติหลัก (0): ไม่เชื่อค่ามิติที่อ่านได้อย่างเดียว (ตอนยังไม่มีตัวละคร เซิร์ฟอาจอ่านได้ 0 ทั้งที่อยู่มิติส่วนตัว)
// ย้ายเมื่อ: อ่านได้ 0 / อ่านได้มิติส่วนตัวของเรา · อยู่มิติของระบบอื่น (เช่น หอพัก) = ไม่ยุ่ง
// เช็กซ้ำอีก 2 รอบ (1.5 / 5 วิ) เผื่อเกมยังโหลดตัวละครไม่เสร็จ
function backToMain(player, why) {
  const cur = worldOf(player);
  if (cur !== 0 && !isOurWorld(cur)) { console.error(`[${RES}] player ${player.id} is in world ${cur} (not ours) after ${why}: left there`); return false; }
  const ok = setWorld(player, 0);
  if (isOurWorld(cur)) console.log(`[${RES}] player ${player.id} back to main world after ${why}`);
  for (const ms of [1500, 5000]) {
    setTimeout(() => {
      if (!player.connected || sessions.has(player.id)) return;
      const w = worldOf(player);
      if (isOurWorld(w)) { console.error(`[${RES}] player ${player.id} still in creator world ${w} ${ms / 1000}s after ${why}: moving back to world 0`); setWorld(player, 0); }
    }, ms);
  }
  return ok;
}
// กันตกแมป: หลังปิดหน้า (แต่งตรงที่ยืน) client เห็นตัวตกลงไปเกิน 3 ม. = ขอให้วางกลับบนพื้นตรงที่ยืนก่อนเปิด
const lastClose = new Map();   // player.id -> เวลาที่ปิดหน้า
const FELL_WINDOW_MS = 6000, FELL_MAX_XY = 1000;   // ภายใน 6 วิ · ห่างจากจุดตอนเปิดไม่เกิน 10 ม.
function onFell(player, raw) {
  if (!player) return;
  const lc = lastClose.get(player.id);
  if (!lc || Date.now() - lc.at > FELL_WINDOW_MS) return;
  lastClose.delete(player.id);
  const d = parse(raw);
  const x = Number(d.x), y = Number(d.y), z = Number(d.z);
  if (![x, y, z].every(Number.isFinite)) return;
  // จุดที่ขอต้องใกล้ตำแหน่งตอนเปิดหน้าแต่งตัว (ฝั่งเซิร์ฟ) ไม่เกิน 10 ม. กันขอวาร์ปไปที่อื่น
  const ref = lc.here || posOf(player);
  if (ref && Math.hypot(ref.x - x, ref.y - y, ref.z - z) > FELL_MAX_XY) { console.error(`[${RES}] fall rescue for player ${player.id} refused: asked point too far from where the creator opened`); return; }
  if (moveTo(player, { x, y, z: z - FEET, yaw: Number(d.yaw) || 0 })) {
    console.error(`[${RES}] player ${player.id} fell after the creator closed: put back at ${Math.round(x)}, ${Math.round(y)}, ${Math.round(z)}`);
    say(player, "ตัวละครตกแมปหลังปิดหน้าแต่งตัว ระบบพากลับมาที่เดิมให้แล้ว");
  }
}
// ปิดหน้า (แต่งตรงที่ยืน): วางลงพื้นตรงที่ผู้เล่นยืนอยู่ (ตำแหน่งจากเครื่องผู้เล่น แม่นกว่าฝั่งเซิร์ฟ) · ต้องใกล้จุดตอนเปิดไม่เกิน 10 ม.
function onSettle(player, raw) {
  if (!player || sessions.has(player.id)) return;
  const lc = lastClose.get(player.id);
  if (!lc || lc.settled || Date.now() - lc.at > FELL_WINDOW_MS) return;
  lc.settled = true;
  const d = parse(raw);
  const x = Number(d.x), y = Number(d.y), z = Number(d.z);
  if (![x, y, z].every(Number.isFinite)) return;
  const ref = lc.here || posOf(player);
  if (ref && Math.hypot(ref.x - x, ref.y - y, ref.z - z) > FELL_MAX_XY) { console.error(`[${RES}] settle for player ${player.id} refused: point too far from where the creator opened`); return; }
  moveTo(player, { x, y, z: z - FEET, yaw: Number(d.yaw) || 0 });
}
// v1.6.0 วันเกิด (วัน + เดือน ไม่มีปี) และสัญชาติ (ภาษาอังกฤษ ขึ้นบนบัตรนักเรียน)
const NATIONALITIES = ["Afghan","Albanian","Algerian","American","Argentine","Armenian","Australian","Austrian","Azerbaijani","Bangladeshi","Belarusian","Belgian","Bhutanese","Bolivian","Bosnian","Brazilian","British","Bruneian","Bulgarian","Burmese","Cambodian","Cameroonian","Canadian","Chilean","Chinese","Colombian","Croatian","Cuban","Cypriot","Czech","Danish","Dutch","Ecuadorian","Egyptian","English","Estonian","Ethiopian","Filipino","Finnish","French","Georgian","German","Ghanaian","Greek","Hungarian","Icelandic","Indian","Indonesian","Iranian","Iraqi","Irish","Israeli","Italian","Jamaican","Japanese","Jordanian","Kazakh","Kenyan","Korean","Kuwaiti","Lao","Latvian","Lebanese","Lithuanian","Luxembourgish","Malaysian","Maltese","Mexican","Mongolian","Moroccan","Nepalese","New Zealander","Nigerian","Norwegian","Pakistani","Peruvian","Polish","Portuguese","Qatari","Romanian","Russian","Saudi","Scottish","Serbian","Singaporean","Slovak","Slovenian","South African","Spanish","Sri Lankan","Swedish","Swiss","Taiwanese","Thai","Tunisian","Turkish","Ukrainian","Uruguayan","Uzbek","Venezuelan","Vietnamese","Welsh"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** { birthDay, birthMonth, nationality } ที่ถูกต้อง หรือ null */
function cleanProfile(d) {
  if (!d || typeof d !== "object") return null;
  const month = Math.trunc(Number(d.birthMonth)), day = Math.trunc(Number(d.birthDay));
  const nationality = String(d.nationality || "");
  if (!(month >= 1 && month <= 12) || !(day >= 1 && day <= MONTH_DAYS[month - 1])) return null;
  if (!NATIONALITIES.includes(nationality)) return null;
  return { birthDay: day, birthMonth: month, nationality };
}
// v1.9.0 ส่วนสูง (%) 90–110 · 100 = ปกติ
const HEIGHT_MIN = 90, HEIGHT_MAX = 110;
const cleanHeight = (v) => { const n = Math.round(Number(v)); return n >= HEIGHT_MIN && n <= HEIGHT_MAX ? n : null; };
const heightOf = (cid) => (cid && chars[cid] && cleanHeight(chars[cid].height)) || 100;
/** ย่อ / ขยายตัวทั้งตัว (คนอื่นเห็นด้วย) · คืน true = เกมรับ */
// mode "visual" = ย่อขยายแค่ตัวกับเสื้อผ้าที่เห็น (ระหว่างแต่ง) · "full" = ย่อขยายจริง (หลังบันทึก)
function setHeight(player, pct, why, mode = "full") {
  if (!player || !player.connected) return false;
  if (typeof player.setScale !== "function") { console.error(`[${RES}] player.setScale missing (update ArcaneMP): height ${pct}% not applied (${why})`); return false; }
  try { player.setScale(pct / 100, mode); return true; } catch (e) { fail(`set height ${pct}% of player ${player.id} failed (${why})`, e); return false; }
}
// v1.18.0 ส่วนสูงจริงหลังบันทึก / ตอนเกิดในโลก: ใส่หน้าตาที่บันทึกไว้ในเซิร์ฟพร้อมส่วนสูงในครั้งเดียว
// (setScale "full" อย่างเดียว เกมสร้างตัวใหม่จากหน้าตาที่อาจยังเป็นตัวเริ่มต้นผู้ชาย) · ไม่มีหน้าตา / เกมไม่รับ = setScale
async function savedHeight(player, cid, pct, why) {
  if (!player || !player.connected) return false;
  let look = null;
  const c = core();
  if (cid && c && c.metadata && typeof c.metadata.getCharacter === "function" && typeof player.setLook === "function") {
    try { const l = await c.metadata.getCharacter(Number(cid), "look"); look = hasPresets(l) ? JSON.parse(JSON.stringify(l)) : null; } catch (e) { fail(`read saved look of character ${cid} failed`, e); }
  }
  if (!player.connected) return false;
  if (look) {
    const err = await putLook(player, look, pct);
    if (!err) { console.log(`[${RES}] height ${pct}% for player ${player.id} (${why}): saved ${look.gender || "?"} look + height`); return true; }
    console.error(`[${RES}] put saved look with height ${pct}% for player ${player.id} failed (${err}, ${why}): using setScale`);
  } else console.log(`[${RES}] height ${pct}% for player ${player.id} (${why}): no saved look, using setScale`);
  return setHeight(player, pct, why, "full");
}
const birthText = (pr) => (pr ? `${pr.birthDay} ${MONTHS[pr.birthMonth - 1]}` : "-");
function saveProfile(cid, profile) {
  if (!cid || !profile) return;
  chars[cid] = { ...(chars[cid] || {}), profile };
  saveChars();
  const c = core();
  if (c && c.metadata && typeof c.metadata.setCharacter === "function") {
    Promise.resolve().then(() => c.metadata.setCharacter(Number(cid), "profile", profile)).catch((e) => fail(`save birthday / nationality of character ${cid} failed`, e));
  }
  try { Promise.resolve(Events.emit("pkcreator:profile", { characterId: Number(cid) })).catch((e) => fail("a listener of pkcreator:profile failed", e)); } catch (e) { fail("emit pkcreator:profile failed", e); }
}
function cleanThai(t) { return String(t == null ? "" : t).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 40); }

// ---------------------------------------------------------------------
// เหตุการณ์ของ Foundations
// ---------------------------------------------------------------------
function onCharacterLoaded(payload) {
  const player = playerOf(payload);
  const c = payload && payload.character;
  if (!player) { console.error(`[${RES}] hmp:character:loaded without player`); return; }
  if (!c || c.id === undefined || c.id === null) { console.error(`[${RES}] hmp:character:loaded for player ${player.id} without character id`); return; }
  charOf.set(player.id, String(c.id));
  charInfo.set(player.id, { createdAt: timeOf(c.createdAt || c.created_at || c.created), name: characterName(c) });
  spawned.delete(player.id);
  if (forms[String(c.id)] && forms[String(c.id)].on) formLeft.add(player.id);   // ออกเกมทั้งที่แปลงร่างอยู่
}
function onSpawnComplete(payload) {
  const player = playerOf(payload);
  if (!player) return;
  spawned.add(player.id);
  if (formLeft.delete(player.id)) setTimeout(() => formRejoin(player), 4000);
  // v1.18.0 รอ Foundations ใส่หน้าตาที่บันทึกไว้ก่อน แล้วค่อยใส่ส่วนสูง (ใส่ทันทีแล้วเกมสร้างตัวจากตัวเริ่มต้นผู้ชาย)
  { const cid = charOf.get(player.id); const h = heightOf(cid); if (cid && h !== 100) setTimeout(() => { if (player.connected && !sessions.has(player.id) && charOf.get(player.id) === cid) savedHeight(player, cid, h, "spawn").catch((e) => fail(`set height of player ${player.id} failed`, e)); }, SPAWN_HEIGHT_MS); }
  { const cid = charOf.get(player.id); if (cid) setTimeout(() => checkFreshArrive(player, cid), 1500); }
  // เกิดในโลกแล้วยังค้างในมิติส่วนตัวของหน้าสร้างตัวละคร ทั้งที่ไม่ได้แต่งอยู่ = ย้ายกลับมิติ 0
  if (!sessions.has(player.id) && isOurWorld(worldOf(player))) { console.error(`[${RES}] player ${player.id} spawned inside creator world ${worldOf(player)}: moving back to world 0`); setWorld(player, 0); }
  if (!settings.enabled || sessions.has(player.id)) { sawCreator.delete(player.id); return; }
  const isNew = isNewCharacter(player.id);
  sawCreator.delete(player.id);
  if (!isNew) return;
  setTimeout(() => {
    if (!player.connected || sessions.has(player.id)) return;
    const r = openFor(player, null, { fresh: true });
    if (r && r.error) console.error(`[${RES}] auto-open for player ${player.id} failed: ${r.error}`);
  }, 2500);
}
function onCharacterUnloading(payload) {
  const player = playerOf(payload);
  if (!player) return;
  if (sessions.has(player.id)) finish(player, false);
  formProtect(charOf.get(player.id));
  spawned.delete(player.id);
}
function onDisconnect(player) {
  if (!player) return;
  const sess = sessions.get(player.id);
  if (sess) { clearTimeout(sess.timer); sessions.delete(player.id); }
  formProtect(charOf.get(player.id)); formLeft.delete(player.id); formBusy.delete(player.id);
  charOf.delete(player.id); charInfo.delete(player.id); spawned.delete(player.id); sawCreator.delete(player.id); pendingLook.delete(player.id); lastClose.delete(player.id);
  ready.delete(player.id); loginDone.delete(player.id); pendingCreate.delete(player.id);
}

// ---------------------------------------------------------------------
// จากผู้เล่น
// ---------------------------------------------------------------------
// เห็นหน้าสร้างตัวละครของ Foundations (ก่อนเกิดในโลก) = ตัวละครใหม่
function onSawCreator(player) { if (player && !spawned.has(player.id) && !sessions.has(player.id)) sawCreator.add(player.id); }
// กดบันทึก: client commit แล้ว รอ playerAppearanceChanged มาเก็บติดตัวละคร
function onSave(player, raw) {
  const sess = player && sessions.get(player.id);
  if (!sess) return;
  const d = parse(raw);
  if (sess.form) {   // แปลงร่าง: เก็บแยก ไม่แตะชื่อ วันเกิด และหน้าตาจริง
    pendingLook.set(player.id, { until: Date.now() + LOOK_WAIT_MS, cid: sess.cid, form: true, height: sess.height, gender: genderOf(d.gender) });
    send(player, "pkcreator:commit", {});
    return;
  }
  if (sess.surgery) { surgerySave(player, sess); return; }   // v1.22.0 บัตรศัลยกรรม: ไม่รับชื่อ เพศ วันเกิด
  const thai = cleanThai(d.thai);
  if (settings.thai && settings.thaiRequired && !thai) return toast(player, "กรอกคำอ่านภาษาไทยของชื่อก่อนนะ", false);
  if (d.needPronoun && !pronounOf(d.pronoun)) return toast(player, "เลือกเพศตัวละครก่อนนะ", false);
  const hasProfile = d.birthDay != null || d.birthMonth != null || !!d.nationality;
  const profile = cleanProfile(d);
  if ((sess.create || hasProfile) && !profile) {
    const m = Math.trunc(Number(d.birthMonth)), day = Math.trunc(Number(d.birthDay));
    const dateOk = m >= 1 && m <= 12 && day >= 1 && day <= MONTH_DAYS[m - 1];
    return toast(player, dateOk ? "เลือกสัญชาติก่อนนะ" : "เลือกวันเกิดก่อนนะ", false);
  }
  if (sess.create) {
    const first = cleanPart(d.first), last = cleanPart(d.last);
    if (!first || !last) return toast(player, "ใส่ชื่อและนามสกุลภาษาอังกฤษก่อนนะ", false);
    if (pendingCreate.has(player.id)) return;
    pendingCreate.set(player.id, { name: `${first} ${last}`.slice(0, 80), pronoun: pronounOf(d.pronoun), thai: settings.thai ? thai : "", profile, height: sess.height, gender: genderOf(d.gender), revision: Math.max(0, Math.trunc(Number(player.appearanceRevision)) || 0), until: Date.now() + LOOK_WAIT_MS });
    send(player, "pkcreator:commit", { first, last });
    return;
  }
  if (settings.thai) {
    chars[sess.cid] = { ...(chars[sess.cid] || {}), thai };
    saveChars();
    const c = core();
    if (c && c.metadata && typeof c.metadata.setCharacter === "function") {
      Promise.resolve().then(() => c.metadata.setCharacter(Number(sess.cid), "nameTh", thai)).catch((e) => fail(`save Thai name of character ${sess.cid} failed`, e));
    }
  }
  if (profile) saveProfile(sess.cid, profile);
  pendingLook.set(player.id, { until: Date.now() + LOOK_WAIT_MS, cid: sess.cid, pronoun: pronounOf(d.pronoun), gender: genderOf(d.gender) });
  send(player, "pkcreator:commit", {});
}
async function createCharacter(player, pc, look) {
  const c = core();
  if (!c || !c.characters || !c.metadata) throw new Error("hmp-core not found");
  const character = await c.characters.create(player, { name: pc.name });
  const cid = String(character.id);
  await c.metadata.setCharacter(character.id, "look", withPronoun(look, pc.pronoun));
  if (pc.thai) { try { await c.metadata.setCharacter(character.id, "nameTh", pc.thai); } catch (e) { fail(`save Thai name of character ${cid} failed`, e); } }
  try { const a = sx(); if (a) a.log("charNew", player, null, { name: pc.thai || pc.name, who: `c${cid}` }); } catch { /* ไม่เป็นไร */ }   // v1.10.0 Log ของเว็บ
  chars[cid] = { t: Date.now(), thai: pc.thai || "", height: cleanHeight(pc.height) || 100 }; saveChars();
  if (pc.profile) saveProfile(cid, pc.profile);
  finish(player, true);
  if (!player.connected) return character;
  const session = c.sessions && c.sessions.get(player);
  try { await prepareSpawn(character.id, { fresh: true }); } catch (e) { fail(`set spawn point for new character ${cid} failed`, e); }
  await c.characters.select(player, character.id);
  if (!sessions.has(player.id)) backToMain(player, "creating a character");
  if (session) { try { await c.metadata.setAccount(session.account.id, "hmp-characters:last", character.id); } catch (e) { fail("save last character failed", e); } }
  console.log(`[${RES}] player ${player.id} created character ${cid} (${pc.name})`);
  return character;
}
function onAppearanceChanged(player, look, revision) {
  const pc = player && pendingCreate.get(player.id);
  if (pc) {
    if (Date.now() > pc.until) { pendingCreate.delete(player.id); console.error(`[${RES}] new look of player ${player.id} arrived too late, character not created`); return; }
    if (revision !== undefined && (Math.trunc(Number(revision)) || 0) <= pc.revision) return;
    if (!look || typeof look !== "object" || !look.presets) return;
    pendingCreate.delete(player.id);
    const warn = checkGender(player, pc.gender, look, "new character");
    createCharacter(player, pc, look).then(() => toast(player, warn || "สร้างตัวละครแล้ว ✨", !warn)).catch((e) => {
      fail(`create character for player ${player.id} failed`, e);
      if (sessions.has(player.id)) finish(player, false);
      if (player.connected) fallbackUi(player, `create failed: ${errText(e)}`);
    });
    return;
  }
  const pend = player && pendingLook.get(player.id);
  if (!pend) return;
  if (pend.surgery) { surgeryLook(player, pend, look, false); return; }
  if (Date.now() > pend.until) { pendingLook.delete(player.id); console.error(`[${RES}] look of player ${player.id} arrived too late, not saved`); return; }
  if (!look || typeof look !== "object") return;
  pendingLook.delete(player.id);
  if (pend.form) { formSaved(player, pend, look); return; }
  const warn = checkGender(player, pend.gender, look, `look of character ${pend.cid}`);
  const c = core();
  if (!c || !c.metadata || typeof c.metadata.setCharacter !== "function") {
    console.error(`[${RES}] hmp-core metadata not found: look of character ${pend.cid} not saved`);
    toast(player, "เปลี่ยนหน้าตาแล้ว แต่ไม่พบ Foundations จึงยังไม่ได้บันทึกติดตัวละคร", false);
    finish(player, true);
    return;
  }
  Promise.resolve().then(() => c.metadata.setCharacter(Number(pend.cid), "look", withPronoun(look, pend.pronoun)))
    .then(() => { toast(player, warn || "บันทึกหน้าตาแล้ว ✨", !warn); finish(player, true); })
    .catch((e) => { fail(`save look of character ${pend.cid} failed`, e); toast(player, "บันทึกหน้าตาติดตัวละครไม่สำเร็จ ครั้งหน้าที่เข้าเกมจะให้แต่งอีกครั้ง", false); finish(player, false); });
}
// client commit ไม่ได้ (เช่น Creator ไม่พร้อม)
function onCommitFailed(player, raw) {
  pendingLook.delete(player && player.id);
  const d = parse(raw);
  console.error(`[${RES}] client commit failed for player ${player && player.id}: ${String(d.reason || "unknown").slice(0, 200)}`);
  if (player) pendingCreate.delete(player.id);
  if (player && sessions.has(player.id)) {
    const create = sessions.get(player.id).create;
    toast(player, create ? "สร้างตัวละครไม่ได้ ลองใหม่อีกครั้ง" : sessions.get(player.id).surgery ? "บันทึกหน้าตาไม่ได้ บัตรศัลยกรรมยังอยู่ ลองใหม่อีกครั้ง" : "บันทึกหน้าตาไม่ได้ ครั้งหน้าที่เข้าเกมจะให้แต่งอีกครั้ง", false);
    finish(player, false);
    if (create) fallbackUi(player, "client commit failed");
  }
}
// ข้าม (เก็บหน้าตาตามที่สร้างใน Foundations)
function onSkip(player) {
  if (!player || !sessions.has(player.id)) return;
  if (sessions.get(player.id).create) return toast(player, "ตัวละครใหม่ต้องกดบันทึกเพื่อสร้างตัวละคร", false);
  if (sessions.get(player.id).surgery) { if (pendingLook.has(player.id)) return; finish(player, false); say(player, "ยกเลิกแล้ว บัตรศัลยกรรมยังอยู่ในกระเป๋า"); return; }
  if (sessions.get(player.id).form) return finish(player, false);   // แปลงร่าง: ข้าม = กลับเป็นร่างก่อนเปิดหน้า
  if (settings.thai && settings.thaiRequired) {
    const cid = sessions.get(player.id).cid;
    if (!(chars[cid] && chars[cid].thai)) return toast(player, "กรอกคำอ่านภาษาไทยของชื่อแล้วกดบันทึกนะ", false);
  }
  // ข้าม = ไม่เอาที่ปรับในหน้านี้ รวมส่วนสูง
  const sess = sessions.get(player.id);
  undoHeight(player, sess, "skipped");
  finish(player, true);
}
// client เปิดหน้าไม่ได้
function onOpenFailed(player, raw) {
  const d = parse(raw);
  console.error(`[${RES}] client could not open creator for player ${player && player.id}: ${String(d.reason || "unknown").slice(0, 200)}`);
  const create = !!(player && sessions.get(player.id) && sessions.get(player.id).create);
  finish(player, false);
  if (create) fallbackUi(player, "client could not open our creator");
}
// ผู้เล่นปิดเกม/หน้าต่างกลางคัน (ไม่บันทึก): รอบหน้าที่เกิดจะเปิดอีก
function onCancel(player) {
  if (!player || !sessions.has(player.id)) return;
  const create = sessions.get(player.id).create;
  finish(player, false);
  if (create && player.connected) fallbackUi(player, "creator closed");
}

// ---------------------------------------------------------------------
// v1.22.0 บัตรศัลยกรรม: ไอเท็มที่ผู้เล่นคลิกขวาใช้เอง เปิดหน้าแต่งตัวเฉพาะหมวดศัลยกรรมตรงที่ยืน
// - เปลี่ยนได้: รูปหน้า สีผิว สีตา แผลเป็น ส่วนสูง เสียง · ชื่อ เพศ ผม และอย่างอื่นใช้ของเดิมเสมอ (เซิร์ฟเป็นคนรวมให้)
// - หักบัตรตอนบันทึกสำเร็จเท่านั้น · ยกเลิก / ผิดพลาด / ไม่ได้เปลี่ยนอะไร = บัตรยังอยู่
// ---------------------------------------------------------------------
const BAG = "Portkey_Bag", CARD_ID = "surgery_card", CARD_MENU = "pkcreator_surgery";
const SURGERY_KEYS = ["faceShape", "skin", "eyeColour", "marking2"];
const SURGERY_WAIT_MS = process.env.PKCREATOR_TEST ? 80 : 6000;   // เกมไม่ส่งหน้าตามา (เช่น เปลี่ยนแค่ส่วนสูง) = ใช้หน้าตาที่เซิร์ฟมีตอนนั้น
let cardOk = false;
function bag() { try { return Exports.get(BAG, "api") || null; } catch { return null; } }
function cardsOf(player) { const b = bag(); try { return b && typeof b.count === "function" ? Number(b.count(player, CARD_ID)) || 0 : 0; } catch (e) { fail(`count cards of player ${player.id} failed`, e); return 0; } }
function registerCard() {
  const b = bag();
  cardOk = false;
  if (!b || typeof b.ensureItem !== "function" || typeof b.registerItemMenu !== "function" || typeof b.take !== "function") return false;
  try {
    b.ensureItem(CARD_ID, { label: "บัตรศัลยกรรม", icon: "🪪", maxStack: 5, weight: 1, desc: "คลิกขวา > ใช้บัตร · เปลี่ยนรูปหน้า สีผิว สีตา แผลเป็น ส่วนสูง และเสียงได้ 1 ครั้ง · ชื่อและเพศเปลี่ยนไม่ได้" });
    b.registerItemMenu(CARD_MENU, {
      list: (player, itemId) => (itemId === CARD_ID ? [{ key: "use", name: "🪪 ใช้บัตรศัลยกรรม" }] : []),
      run: (player, itemId) => { if (itemId === CARD_ID) useCard(player); },
    });
    cardOk = true;
  } catch (e) { fail("register surgery card with the bag failed", e); }
  return cardOk;
}
function useCard(player) {
  const b = bag();
  const tell = (text) => { try { b.msg(player, text, false); } catch { say(player, text); } };
  if (!b || cardsOf(player) < 1) return tell("ไม่มีบัตรศัลยกรรมในกระเป๋า");
  const r = openFor(player, null, { surgery: true });
  if (r && r.error) return tell(r.error);
  try { b.closeBag(player); } catch { /* กระเป๋าปิดอยู่แล้ว */ }
}
function surgerySave(player, sess) {
  if (pendingLook.has(player.id)) return;
  if (cardsOf(player) < 1) return toast(player, "ไม่มีบัตรศัลยกรรมในกระเป๋าแล้ว บันทึกไม่ได้", false);
  const pend = { surgery: true, cid: sess.cid, sess };
  pendingLook.set(player.id, pend);
  setTimeout(() => { if (pendingLook.get(player.id) === pend) surgeryLook(player, pend, lookNow(player), true); }, SURGERY_WAIT_MS);
  send(player, "pkcreator:commit", {});
}
// หน้าตาที่จะบันทึก = ของเดิมทั้งหมด + เฉพาะหมวดศัลยกรรมจากหน้าตาใหม่ (ชุดตามที่ใส่อยู่)
function surgeryMerge(base, look) {
  const out = { ...look, presets: { ...look.presets } };
  let extra = false;
  const same = (a, b) => JSON.stringify(a === undefined ? "" : a) === JSON.stringify(b === undefined ? "" : b);
  for (const k of new Set([...Object.keys(base.presets), ...Object.keys(look.presets)])) {
    if (SURGERY_KEYS.includes(k) || same(base.presets[k], look.presets[k])) continue;
    extra = true;
    if (base.presets[k] === undefined) delete out.presets[k]; else out.presets[k] = base.presets[k];
  }
  for (const k of ["gender", "pronoun", "facialHair", "facialHairColor", "faceGear"]) {
    if (same(base[k], look[k])) continue;
    extra = true;
    if (base[k] === undefined) delete out[k]; else out[k] = base[k];
  }
  const voiceOf = (l) => JSON.stringify([Number(l.voice && l.voice.tone) || 0, Number(l.voice && l.voice.pitch) || 0]);
  const changed = SURGERY_KEYS.some((k) => !same(base.presets[k], look.presets[k])) || voiceOf(base) !== voiceOf(look);
  return { out, extra, changed };
}
// last = รอครบเวลาแล้ว (ไม่มีหน้าตาใหม่มา ใช้ของที่มี)
function surgeryLook(player, pend, look, last) {
  const sess = pend.sess, base = sess.base;
  if (!hasPresets(look) && !last) return;
  const over = (text, revert) => {
    pendingLook.delete(player.id);
    if (sessions.get(player.id) !== sess) return;
    toast(player, text, false); finish(player, false); say(player, text);
    if (revert && player.connected) putLook(player, base, sess.oldHeight).then((bad) => { if (bad) console.error(`[${RES}] put the old look of player ${player.id} back failed: ${bad}`); });
  };
  if (sessions.get(player.id) !== sess) { pendingLook.delete(player.id); return; }
  if (!hasPresets(look)) return over("เกมไม่ส่งหน้าตาใหม่มา ยังไม่ได้บันทึก บัตรศัลยกรรมยังอยู่", true);
  if (genderOf(look.gender) !== genderOf(base.gender)) { console.error(`[${RES}] surgery of player ${player.id} refused: body changed from ${base.gender} to ${look.gender}`); return over("บัตรศัลยกรรมเปลี่ยนเพศไม่ได้ คืนหน้าตาเดิมให้แล้ว บัตรยังอยู่", true); }
  const m = surgeryMerge(base, look);
  const tall = sess.height !== sess.oldHeight;
  if (!m.changed && !last) return;   // เหตุการณ์อื่น (เช่น เปลี่ยนชุด) = รอหน้าตาที่แต่งจริงก่อน
  if (!m.changed && !tall) return over("ไม่ได้เปลี่ยนอะไร บัตรศัลยกรรมยังอยู่", m.extra);
  pendingLook.delete(player.id);
  const c = core(), b = bag();
  if (!c || !c.metadata || typeof c.metadata.setCharacter !== "function") return over("ไม่พบ Foundations ยังบันทึกไม่ได้ บัตรศัลยกรรมยังอยู่", true);
  let took = false;
  try { took = !!b && b.take(player, CARD_ID, 1) === true; } catch (e) { fail(`take card of player ${player.id} failed`, e); }
  if (!took) return over("ไม่มีบัตรศัลยกรรมในกระเป๋าแล้ว คืนหน้าตาเดิมให้แล้ว", true);
  const pct = sess.height;
  if (m.extra) sess.visual = true;   // หน้าตาบนจอไม่ตรงกับที่บันทึก = finish ใส่ตัวที่บันทึกให้
  Promise.resolve().then(() => c.metadata.setCharacter(Number(pend.cid), "look", m.out)).then(() => {
    console.log(`[${RES}] player ${player.id} used a surgery card on character ${pend.cid}`);
    try { const a = sx(); if (a) a.log("pkcreator", player, null, { msg: "ใช้บัตรศัลยกรรม" }); } catch { /* ไม่เป็นไร */ }
    toast(player, "บันทึกหน้าตาแล้ว ใช้บัตรศัลยกรรมไป 1 ใบ");
    if (sessions.get(player.id) === sess) finish(player, true);
    else { chars[pend.cid] = { ...(chars[pend.cid] || {}), t: Date.now(), height: pct }; saveChars(); }   // หลุดระหว่างบันทึก = ส่วนสูงใหม่ใช้ตอนเข้าเกมครั้งหน้า
  }).catch((e) => {
    fail(`save surgery look of character ${pend.cid} failed`, e);
    let back = false;
    try { const r = b.give(player, CARD_ID, 1); back = !!(r && r.ok); } catch (e2) { fail("give the card back failed", e2); }
    if (!back) console.error(`[${RES}] surgery card of character ${pend.cid} was NOT given back: give 1 ${CARD_ID} by hand`);
    over(back ? "บันทึกหน้าตาไม่สำเร็จ คืนบัตรศัลยกรรมให้แล้ว" : "บันทึกหน้าตาไม่สำเร็จ และคืนบัตรไม่ได้ แจ้งแอดมินได้เลย", true);
  });
}

// ---------------------------------------------------------------------
// v1.13.0 แปลงร่าง (แอดมิน ตัวเองเท่านั้น): สลับเป็นตัวละครอีกเพศ
// - ครั้งแรก = เปิดหน้าแต่งตัวที่ร่างใหม่ · ครั้งต่อไป = แปลงเป็นร่างที่แต่งไว้เลย · กลับร่างเดิม = หน้าตาจริงที่จำไว้ก่อนแปลง
// - ร่างแปลงเก็บใน forms.json ตามเลขตัวละคร ไม่เขียนลง "look" ของ Foundations · ออกเกมเข้าใหม่ = ร่างจริง
// ---------------------------------------------------------------------
const formBusy = new Set();   // player.id ที่รอเกมเปลี่ยนร่าง
const formLeft = new Set();   // player.id ที่ออกเกมไปทั้งที่แปลงร่างอยู่
const hasPresets = (l) => !!(l && typeof l === "object" && l.presets && Object.keys(l.presets).length);
const keyOfLook = (l) => { const o = (l && l.presets) || {}; return JSON.stringify([genderOf(l && l.gender), Object.keys(o).sort().map((k) => [k, o[k]])]); };
const sameLook = (a, b) => hasPresets(a) && hasPresets(b) && keyOfLook(a) === keyOfLook(b);
const formGender = (fr) => (genderOf(fr && fr.real && fr.real.gender) === "male" ? "female" : "male");
const lookNow = (p) => { try { const l = typeof p.getLook === "function" ? p.getLook() : null; return hasPresets(l) ? JSON.parse(JSON.stringify(l)) : null; } catch (e) { fail(`read look of player ${p.id} failed`, e); return null; } };
function formTell(player, text, ok) { const a = sx(); try { if (a) { a.notify(player, text, ok); a.refreshPage(PAGE_ID); } } catch (e) { fail("notify admin failed", e); } say(player, `🪄 ${text}`); }
// เพศในเกม (ใช้เลือกทรงชุด / ร้าน / หอนอน) ให้ตรงกับร่าง
function setSex(player, g) { try { if (genderOf(g) && player.gender !== g) player.gender = g; } catch (e) { fail(`set gender of player ${player.id} failed`, e); } }
// v1.20.0 หน้าตาที่บันทึกไว้มีชุดตอนบันทึกติดมาด้วย (คนอื่นเห็นชุดนั้น แต่เจ้าตัวเห็นชุดที่ใส่จริง) = ใช้ชุดที่ใส่อยู่ตอนนี้แทน
function withGearNow(player, look) {
  const now = lookNow(player);
  if (!now || !Array.isArray(now.gear) || !now.gear.length) return look;
  const next = { ...look, gear: now.gear };
  for (const k of ["hood", "house"]) { if (now[k] === undefined) delete next[k]; else next[k] = now[k]; }
  return next;
}
/** ใส่หน้าตาทั้งตัว · คืน "" = สำเร็จ / ข้อความผิดพลาด */
function putLook(player, look, height) {
  return new Promise((done) => {
    if (typeof player.setLook !== "function") return done("ArcaneMP รุ่นนี้ยังเปลี่ยนร่างไม่ได้");
    const t = setTimeout(() => done("เกมไม่ตอบ"), 25000);
    const end = (e) => { clearTimeout(t); done(e ? String(e.code || errText(e)) : ""); };
    try { player.setLook({ ...withGearNow(player, look), scale: (cleanHeight(height) || 100) / 100, scaleMode: "full" }, end); } catch (e) { end(e); }
  });
}
function formState(p) {
  const cid = learnChar(p), fr = cid ? forms[cid] : null;
  return { ok: !!cid && typeof p.setLook === "function", on: !!(fr && fr.on), has: !!(fr && fr.look), busy: formBusy.has(p.id), to: GENDER_TH[fr && fr.real ? formGender(fr) : genderOf((lookNow(p) || {}).gender) === "male" ? "female" : "male"] };
}
/** mode: on = แปลง (ยังไม่เคยแต่ง = เปิดหน้าแต่งตัว) · edit = แต่งร่างแปลง · off = กลับร่างเดิม */
function formAct(player, mode) {
  if (!canOpen(player)) return { error: "คุณไม่มีสิทธิ์แปลงร่าง" };
  const cid = learnChar(player);
  if (!cid) return { error: "ยังไม่ได้เลือกตัวละคร" };
  if (formBusy.has(player.id)) return { error: "กำลังเปลี่ยนร่างอยู่ รอสักครู่" };
  if (sessions.has(player.id)) return { error: "ปิดหน้าแต่งตัวก่อนนะ" };
  const fr = forms[cid] || (forms[cid] = { on: false });
  if (mode === "off") {
    if (!fr.on) return { error: "ตอนนี้เป็นร่างเดิมอยู่แล้ว" };
    formBack(player, cid);
    return "กำลังกลับร่างเดิม…";
  }
  if (mode === "on" && fr.on) return { error: "แปลงร่างอยู่แล้ว" };
  if (!fr.on) {
    const real = lookNow(player);
    if (!real) return { error: "เกมยังส่งหน้าตามาไม่ครบ ลองใหม่อีกครั้ง" };
    Object.assign(fr, { real, realGender: genderOf(player.gender) });
    if (fr.look && genderOf(fr.look.gender) === genderOf(real.gender)) { delete fr.look; delete fr.height; }   // ร่างจริงเปลี่ยนเพศไปแล้ว = แต่งร่างแปลงใหม่
    saveForms();
  }
  if (mode === "edit" || !fr.look) return openFor(player, null, { form: true });
  formBusy.add(player.id); fr.on = true; fr.t = Date.now(); saveForms();   // จดก่อนเปลี่ยน ออกเกมกลางคันจะได้รู้
  putLook(player, fr.look, fr.height).then((bad) => {
    formBusy.delete(player.id);
    if (bad) { fr.on = false; saveForms(); console.error(`[${RES}] transform player ${player.id} failed: ${bad}`); if (player.connected) { formTell(player, `แปลงร่างไม่สำเร็จ (${bad})`, false); } return; }
    if (!player.connected) return;
    setSex(player, genderOf(fr.look.gender));
    formTell(player, `แปลงร่างเป็น${GENDER_TH[genderOf(fr.look.gender)] || "ร่างใหม่"}แล้ว`, true);
  }).catch((e) => { formBusy.delete(player.id); fail("transform failed", e); });
  return "กำลังแปลงร่าง…";
}
async function formBack(player, cid, quiet) {
  const fr = forms[cid];
  if (!fr || !hasPresets(fr.real)) return false;
  formBusy.add(player.id);
  const bad = await putLook(player, fr.real, heightOf(cid));
  formBusy.delete(player.id);
  if (bad) { console.error(`[${RES}] put the real look back on player ${player.id} failed: ${bad}`); if (player.connected) formTell(player, `กลับร่างเดิมไม่สำเร็จ (${bad}) ลองกดอีกครั้ง หรือออกเกมแล้วเข้าใหม่`, false); return false; }
  fr.on = false; fr.t = Date.now(); saveForms();
  if (player.connected) { setSex(player, fr.realGender || genderOf(fr.real.gender)); if (!quiet) formTell(player, "กลับร่างเดิมแล้ว", true); }
  await formProtect(cid);
  return true;
}
// บันทึกจากหน้าแต่งตัว
function formSaved(player, pend, look) {
  const fr = forms[pend.cid] || (forms[pend.cid] = {});
  const g = genderOf(look.gender);
  Object.assign(fr, { look: withPronoun({ ...JSON.parse(JSON.stringify(look)) }, g === "male" ? "wizard" : "witch"), height: pend.height, on: true, t: Date.now() });
  saveForms();
  setSex(player, g);
  const same = genderOf(fr.real && fr.real.gender) === g;
  finish(player, true);
  try { if (typeof player.getScale === "function" && Math.abs(player.getScale() * 100 - pend.height) > 0.5) setHeight(player, pend.height, "transformed"); } catch (e) { fail("read scale failed", e); }
  formTell(player, same ? `บันทึกร่างแปลงแล้ว แต่ยังเป็นร่าง${GENDER_TH[g]}เหมือนเดิม เลือกแบบสำเร็จรูปของอีกเพศในแถบ I ได้` : `แปลงร่างเป็น${GENDER_TH[g] || "ร่างใหม่"}แล้ว และจำร่างนี้ไว้`, !same);
  setTimeout(() => formProtect(pend.cid), 3000);
}
/** ระบบอื่นเผลอบันทึกร่างแปลงทับหน้าตาจริงใน Foundations = ใส่หน้าตาจริงคืน */
async function formProtect(cid) {
  const fr = cid && forms[cid], c = core();
  if (!fr || !fr.look || !hasPresets(fr.real) || !c || !c.metadata || typeof c.metadata.getCharacter !== "function") return false;
  try {
    const cur = await c.metadata.getCharacter(Number(cid), "look");
    if (!sameLook(cur, fr.look)) return false;
    await c.metadata.setCharacter(Number(cid), "look", fr.real);
    console.error(`[${RES}] character ${cid}: the transformed look was saved over the real one by another resource, put the real look back`);
    return true;
  } catch (e) { fail(`check saved look of character ${cid} failed`, e); return false; }
}
// เข้าเกมใหม่หลังออกไปทั้งที่แปลงร่าง: ปกติ Foundations ใส่หน้าตาจริงให้แล้ว · ยังเป็นร่างแปลง = ใส่คืนให้
async function formRejoin(player) {
  const cid = charOf.get(player.id), fr = cid && forms[cid];
  if (!player.connected || !fr || !fr.on || formBusy.has(player.id)) return;
  await formProtect(cid);
  if (sameLook(lookNow(player), fr.look)) { await formBack(player, cid, true); return; }
  fr.on = false; saveForms();
  setSex(player, fr.realGender);
}

// ---------------------------------------------------------------------
// เมนูแอดมิน sixski-admin
// ---------------------------------------------------------------------
const PAGE_ID = "pkcreator";
let sxApi = null;
function sx() {
  if (sxApi) return sxApi;
  try { sxApi = Exports.get("sixski-admin", "api") || null; } catch { sxApi = null; }
  return sxApi;
}
const canSet = (p) => { const a = sx(); try { return !!(a && a.can(p, `${RES}.settings`)); } catch { return false; } };
const canOpen = (p) => { const a = sx(); try { return !!(a && (a.can(p, `${RES}.open`) || a.can(p, `${RES}.settings`))); } catch { return false; } };
const pendingSpot = new Map(); // admin player.id -> name ที่รอ client ส่งตำแหน่งมา

/** v1.24.0 ชื่อสถานที่ของจุดนี้ จากสถานที่และแผนที่ของ sixski-warp · อยู่ในเขต / ห่างไม่เกิน 25 เมตร = ชื่อตรงๆ · ไม่เกิน 150 เมตร = "ใกล้..." · ไม่มี = พิกัด */
const AT_CM = 2500, NEAR_CM = 15000;
function placeOf(s) {
  if (!s) return "";
  const xyz = `พิกัด ${s.x}, ${s.y}, ${s.z}`;
  if (s.areaId && !OVERLAND(s.areaId)) return `แผนที่ ${s.areaId}`;
  let list = [];
  try {
    const w = Exports.get("sixski-warp", "api");
    list = [...w.areas().map((a) => ({ ...a, in: Number(a.r) * 100 })), ...w.pins().map((a) => ({ ...a, in: AT_CM }))];
  } catch { return xyz; }   // ไม่ได้เปิด sixski-warp
  const best = list.map((a) => ({ n: String(a.name || ""), d: Math.hypot(a.x - s.x, a.y - s.y, a.z - s.z), in: a.in })).filter((a) => a.n && a.d <= Math.max(a.in, NEAR_CM))
    .sort((a, b) => (b.d <= b.in) - (a.d <= a.in) || a.d - b.d)[0];
  return !best ? xyz : best.d <= best.in ? best.n : `ใกล้${best.n}`;
}
function pageState(p) {
  return {
    version: VERSION, canSet: canSet(p), canOpen: canOpen(p), form: canOpen(p) ? formState(p) : null,
    points: POINTS.map((k) => ({ key: k, spot: settings.points[k] || null, place: placeOf(settings.points[k]) })), spotPlace: placeOf(settings.spot), join: joinState,
    foundations: { selectorOff: foundationsSelectorOff(), spawnSelectorOff: spawnSelectorOff() },
    s: { login: settings.login, letter: settings.letter, presets: settings.presets, heightLater: settings.heightLater, enabled: settings.enabled, spot: settings.spot, camera: settings.camera, hour: settings.hour, selfTime: settings.selfTime, isolate: settings.isolate, clearWeather: settings.clearWeather, hidden: settings.hidden, thai: settings.thai, thaiRequired: settings.thaiRequired },
    groups: GROUP_IDS, cameras: Object.keys(CAMERAS), open: sessions.size, done: Object.keys(chars).length,
  };
}
const TOGGLES = ["enabled", "selfTime", "isolate", "clearWeather", "thai", "thaiRequired", "login", "letter", "heightLater"];
function pageAct(p, type, data) {
  const d = data && typeof data === "object" ? data : {};
  if (type === "openFor") {
    if (!canOpen(p)) return { error: "คุณไม่มีสิทธิ์เปิดหน้าสร้างตัวละครให้ผู้เล่น" };
    const a = sx();
    const target = a && typeof a.findPlayer === "function" ? a.findPlayer(String(d.id || "").trim()) : null;
    if (!target) return { error: `ไม่พบผู้เล่น ID ${String(d.id || "").slice(0, 8)}` };
    const r = openFor(target, p);
    if (typeof r === "string") { try { a.log("pkcreator", p, target, { msg: "เปิดหน้าสร้างตัวละครให้" }); } catch { /* ไม่เป็นไร */ } }
    return r;
  }
  if (type === "formOn" || type === "formEdit" || type === "formOff") return formAct(p, type === "formOn" ? "on" : type === "formEdit" ? "edit" : "off");   // v1.13.0 แปลงร่าง
  if (!canSet(p)) return { error: "คุณไม่มีสิทธิ์ตั้งค่าหน้าสร้างตัวละคร" };
  if (type === "toggle") {
    const k = String(d.key || "");
    if (!TOGGLES.includes(k)) return { error: "ไม่รู้จักการตั้งค่านี้" };
    settings[k] = !settings[k];
    if (!settings.thai) settings.thaiRequired = false;
    saveSettings(); return null;
  }
  if (type === "hide") {
    const g = String(d.group || "");
    if (!GROUP_IDS.includes(g)) return { error: "ไม่รู้จักหมวดนี้" };
    settings.hidden = settings.hidden.includes(g) ? settings.hidden.filter((x) => x !== g) : [...settings.hidden, g];
    saveSettings(); return null;
  }
  if (type === "presets") {
    const t = cleanPresets(d.text);
    if (t === null) return { error: "พิมพ์เลขแบบเป็น 1-5, 31-34 (เลข 1–200 คั่นด้วยจุลภาค)" };
    settings.presets = t; saveSettings();
    return t ? `ให้เลือกแบบสำเร็จรูป ${t}` : "ให้เลือกแบบสำเร็จรูปทุกแบบ";
  }
  if (type === "hour") {
    const h = Math.trunc(Number(d.hour));
    if (!(h >= 0 && h <= 23)) return { error: "เวลาต้องเป็น 0-23" };
    settings.hour = h; saveSettings(); return null;
  }
  if (type === "camera") {
    if (!CAMERAS[d.camera]) return { error: "ไม่รู้จักมุมกล้องนี้" };
    settings.camera = d.camera; saveSettings(); return null;
  }
  if (type === "pointHere" || type === "pointGo" || type === "pointClear") {
    const k = String(d.key || "");
    if (!POINTS.includes(k)) return { error: "ไม่รู้จักจุดนี้" };
    if (type === "pointHere") { pendingSpot.set(p.id, { point: k, name: POINT_TH[k] }); send(p, "pkcreator:where", {}); return null; }
    if (type === "pointClear") { delete settings.points[k]; saveSettings(); if (k === "join") applyJoinSpawn(); return `ลบ${POINT_TH[k]}แล้ว`; }
    if (!settings.points[k]) return { error: `ยังไม่ได้ตั้ง${POINT_TH[k]}` };
    return moveTo(p, settings.points[k]) ? `วาร์ปไป${POINT_TH[k]}แล้ว` : { error: "วาร์ปไม่ได้" };
  }
  if (type === "spotHere") {
    pendingSpot.set(p.id, { name: String(d.name || "").slice(0, 40) });
    send(p, "pkcreator:where", {});
    return null;
  }
  if (type === "spotGo") {
    if (!settings.spot) return { error: "ยังไม่ได้ตั้งจุดสร้างตัวละคร" };
    return moveTo(p, settings.spot) ? "วาร์ปไปจุดสร้างตัวละครแล้ว" : { error: "วาร์ปไม่ได้" };
  }
  if (type === "reset") {
    settings = cleanSettings({ installedAt: settings.installedAt, spot: settings.spot, points: settings.points, presets: settings.presets });
    saveSettings(); return "กลับเป็นค่าเริ่มต้นแล้ว (จุดสร้างตัวละคร จุดเกิด และแบบสำเร็จรูปที่ให้เลือกยังอยู่)";
  }
  return { error: "ไม่รู้จักคำสั่งนี้" };
}
// แอดมินกด "ตั้งตรงที่ยืน": client ส่งตำแหน่งเท้า + ทิศที่หันมา
function onWhere(player, raw) {
  if (!player || !pendingSpot.has(player.id)) return;
  const want = pendingSpot.get(player.id);
  pendingSpot.delete(player.id);
  if (!canSet(player)) return;
  let areaId = "";
  try { const l = typeof player.location === "function" ? player.location() : null; areaId = (l && l.areaId) || ""; } catch { areaId = ""; }
  const spot = cleanSpot({ ...parse(raw), name: want.name, areaId });
  const a = sx();
  if (!spot) { console.error(`[${RES}] admin ${player.id} sent an invalid position`); if (a) a.notify(player, "อ่านตำแหน่งไม่ได้ ลองใหม่อีกครั้ง", false); return; }
  if (want.point === "join" && !OVERLAND(spot.areaId)) { if (a) a.notify(player, `จุดเข้าเซิร์ฟต้องอยู่ในแมปปราสาทกับรอบๆ (Overland) ตอนนี้คุณอยู่ ${spot.areaId}`, false); return; }
  if (want.point) settings.points[want.point] = spot;
  else settings.spot = spot;
  saveSettings();
  if (want.point === "join") applyJoinSpawn();
  const what = want.point ? POINT_TH[want.point] : "จุดสร้างตัวละคร";
  if (a) {
    try { a.notify(player, `ตั้ง${what}แล้ว (${spot.x}, ${spot.y}, ${spot.z})`); a.log("pkcreator", player, null, { msg: `ตั้ง${what}` }); a.refreshPage(PAGE_ID); } catch (e) { fail("notify admin failed", e); }
  }
}

let registered = false;
function registerAdmin() {
  const a = sx();
  if (!a || typeof a.registerPage !== "function") return false;
  try {
    a.registerPerms(RES, [["settings", "ตั้งค่าหน้าสร้างตัวละคร"], ["open", "เปิดหน้าสร้างตัวละครให้ผู้เล่น"]], "หน้าสร้างตัวละคร");
    registered = a.registerPage({
      id: PAGE_ID, name: "หน้าสร้างตัวละคร", resource: RES,
      script: `fw://resources/${RES}/ui/admin-page.js`, style: `fw://resources/${RES}/ui/admin-page.css`,
      show: (p) => canSet(p) || canOpen(p), state: (p) => pageState(p),
      act: (p, type, data) => { const r = pageAct(p, type, data); try { a.refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } return r; },
    }) !== false;
    if (!registered) console.error(`[${RES}] sixski-admin refused the admin page`);
  } catch (e) { fail("register admin page failed", e); registered = false; }
  return registered;
}

// ---------------------------------------------------------------------
// v1.25.0 📍 จุดเล่นเสียง: แอดมินเลือกเสียงจากคลังเสียง (Portkey_Effects 3.7.0+) แทนเสียงพลิกจดหมายได้ · ส่งไปกับ pkcreator:open
const SND_SLOTS = [{ k: "flip", name: "เปิดจดหมายตอบรับ (พลิกกระดาษ)", def: `/${RES}/ui/letter/page-flip.mp3` }];
let sndMap = {};
function sndSlots() { let e = null; try { e = Exports.get("Portkey_Effects", "api"); } catch { e = null; } if (!e || typeof e.soundSlots !== "function") return; try { sndMap = e.soundSlots(RES, SND_SLOTS) || {}; } catch { /* ไว้รอบหน้า */ } }
const sndTimer = setInterval(sndSlots, 5000), sndFirst = setTimeout(sndSlots, 1500);
// API ให้ resource อื่น: Exports.get("Portkey_creator", "api")
// ---------------------------------------------------------------------
const api = {
  version: VERSION,
  /** v1.20.0 กำลังแต่งตัว / เปลี่ยนร่างอยู่ไหม (Portkey_Clothes รอให้เสร็จก่อนส่งชุดใหม่) */
  editing: (player) => !!(player && (sessions.has(player.id) || formBusy.has(player.id) || pendingCreate.has(player.id))),
  /** คำอ่านภาษาไทยของชื่อตัวละคร (characterId หรือ player) */
  thaiName(x) {
    const cid = x && typeof x === "object" ? learnChar(x) : String(x);
    return (cid && chars[cid] && chars[cid].thai) || "";
  },
  /** v1.6.0 วันเกิด / สัญชาติ (characterId หรือ player): { birthDay 1-31, birthMonth 1-12, nationality } หรือ null · เปลี่ยนแล้วมี Events "pkcreator:profile" { characterId } */
  profileOf(x) {
    const cid = x && typeof x === "object" ? learnChar(x) : String(x);
    const pr = cid && chars[cid] && chars[cid].profile;
    return pr ? { ...pr } : null;
  },
  /** เปิดหน้าสร้างตัวละครให้ผู้เล่น: คืนข้อความ หรือ { error } */
  open: (player) => openFor(player, null),
  isOpen: (player) => !!(player && sessions.has(player.id)),
  /** v1.13.0 แปลงร่างอยู่ไหม */
  formActive(player) { const cid = player && learnChar(player); return !!(cid && forms[cid] && forms[cid].on); },
  /** v1.13.0 ร้านตัดผม: แปลงร่างอยู่ = เก็บหน้าตาลงร่างแปลงแล้วคืน true (ห้ามบันทึกทับหน้าตาจริง) · ไม่ได้แปลง = false */
  saveFormLook(player, look) {
    const cid = player && learnChar(player), fr = cid && forms[cid];
    if (!fr || !fr.on || !hasPresets(look)) return false;
    fr.look = withPronoun(JSON.parse(JSON.stringify(look)), genderOf(look.gender) === "male" ? "wizard" : "witch"); saveForms();
    return true;
  },
};

// ---------------------------------------------------------------------
// ผูกเหตุการณ์
// ---------------------------------------------------------------------
Events.on("hmp:character:loaded", onCharacterLoaded);
Events.on("hmp:session:ready", (session) => markReady(session && session.player, "session"));
Events.on("worldReady", (player) => markReady(player, "world"));
Events.on("loadingFinished", (player) => markReady(player, "loading"));
Events.on("hmp:spawn:complete", onSpawnComplete);
Events.on("hmp:character:unloading", onCharacterUnloading);
Events.on("playerDisconnect", onDisconnect);
Events.on("playerAppearanceChanged", onAppearanceChanged);
Events.onClient("pkcreator:sawCreator", onSawCreator);
Events.onClient("pkcreator:save", onSave);
Events.onClient("pkcreator:commitFailed", onCommitFailed);
Events.onClient("pkcreator:skip", onSkip);
Events.onClient("pkcreator:cancel", onCancel);
Events.onClient("pkcreator:openFailed", onOpenFailed);
Events.onClient("pkcreator:where", onWhere);
Events.onClient("pkcreator:fell", onFell);
Events.onClient("pkcreator:settle", onSettle);
// หน้าแต่งตัวฝั่งผู้เล่นพัง: บอกในแชตเกม + console
const clientErrAt = new Map();   // player.id -> เวลาแจ้งล่าสุด (กันสแปม)
Events.onClient("pkcreator:clientError", (player, raw) => {
  if (!player) return;
  const msg = String(parse(raw).msg || "unknown").slice(0, 200);
  console.error(`[${RES}] client error from player ${player.id}: ${msg}`);
  const now = Date.now();
  if (now - (clientErrAt.get(player.id) || 0) < 2000) return;
  clientErrAt.set(player.id, now);
  say(player, `⚠️ หน้าแต่งตัวมีปัญหา: ${msg} (ส่งข้อความนี้ให้แอดมินได้เลย)`);
});
Events.onClient("pkcreator:diag", (player, raw) => {
  if (!player) return;
  const d = parse(raw);
  const v = (x) => (x === true ? "✅" : x === false ? "❌" : "-");
  if (!d.open) { say(player, "🎥 หน้าแต่งตัวยังไม่ได้เปิด · เปิดหน้าแต่งตัวก่อน แล้วพิมพ์ /creatorcam อีกครั้ง"); return; }
  say(player, `🎥 หน้าต่างพร้อม ${v(d.ready)} · ปุ่มล่าสุด: ${String(d.lastKey || "-").slice(0, 12)} (${String(d.keyAgo || "-").slice(0, 30)}) · กำลังพิมพ์ ${v(d.typing)}`);
  const gap = Number.isFinite(Number(d.spotGap)) && d.spotGap !== null ? `${Number(d.spotGap) > 0 ? "สูงกว่า" : "ต่ำกว่า"}จุดที่ตั้งไว้ ${Math.abs(Number(d.spotGap))} ซม.` : "-";
  say(player, `🎥 วาร์ปถึงจุดสร้างตัวละคร ${v(d.arrived)} · ตัวยืน${gap} · เลิกตรึงเพราะตรึงไม่ได้ ${d.noAnchor ? "ใช่" : "ไม่"}`);
  say(player, `🧍 จำตัวที่แต่งไว้: ร่าง${GENDER_TH[genderOf(d.kept)] || " -"} · ใส่กลับล่าสุด: ${String(d.restore || "-").slice(0, 60)}`);
  say(player, `🎥 ตั้งกล้อง ${Math.trunc(Number(d.camCalls) || 0)} ครั้ง ${v(d.camOk)} · ความสูง ${Number(d.height) || 0} · ระยะ ${Number(d.dist) || 0} · ตรึงตัว ${v(d.anchorOk)} (มีจุดยืน ${v(d.hasAt)}) · หมุนด้วย: ${String(d.rotate || "-").slice(0, 10)}`);
});
// v1.9.0 เลื่อนแถบส่วนสูง
// v1.18.0 ระหว่างแต่ง = ย่อขยายแบบให้เห็นอย่างเดียว (setScale "visual") ไม่สร้างตัวใหม่ ไม่ส่งหน้าตา / เสื้อผ้า
// (v1.17.0 ใส่หน้าตาทั้งตัวผ่าน setLook = ได้เสื้อผ้าชุดเริ่มต้นผู้ชายติดมา) · ส่วนสูงจริงใส่หลังบันทึก (savedHeight)
const SPAWN_HEIGHT_MS = process.env.PKCREATOR_TEST ? 30 : 3000;
function onHeight(player, raw) {
  const sess = player && sessions.get(player.id);
  if (!sess) return;
  const pct = cleanHeight(parse(raw).pct);
  if (pct === null || pct === sess.height) return;
  // v1.19.0 ระหว่างแต่งจำแค่ตัวเลข (หน้าแต่งตัวโชว์รูปเงา) · setScale ทุกแบบทำให้เกมสร้างตัวใหม่จากหน้าตาในเซิร์ฟ
  // ตัวละครใหม่ที่ยังไม่บันทึก = ตัวผู้ชายเริ่มต้น ตัวเลยกลายเป็นผู้ชาย · ใส่ส่วนสูงจริงหลังบันทึก (finish → savedHeight)
  if (typeof player.setScale !== "function") { console.error(`[${RES}] player.setScale missing (update ArcaneMP): height ${pct}% can't be applied`); toast(player, "ปรับส่วนสูงไม่ได้ แจ้งแอดมินได้เลย", false); return; }
  sess.height = pct;
  console.log(`[${RES}] height ${pct}% for player ${player.id} picked (applied after save)`);
}
// ไม่บันทึก / ข้าม: คืนส่วนสูงก่อนเปิด (ตัวละครเดิม = ใส่หน้าตาที่บันทึกไว้พร้อมส่วนสูงเดิม)
function undoHeight(player, sess, why) {
  if (!sess.visual) { sess.height = sess.oldHeight; return; }
  sess.visual = false;
  if (sess.cid && !sess.create) savedHeight(player, sess.cid, sess.oldHeight, why).catch((e) => fail(`set height of player ${player.id} failed`, e));
  else setHeight(player, sess.oldHeight, why, "visual");
  sess.height = sess.oldHeight;
}
Events.onClient("pkcreator:height", onHeight);
// v1.12.0 ปิดหน้าแล้วแจ้งผลใส่หน้าตากลับหลังปรับส่วนสูง (ผู้เล่นพิมพ์แชตระหว่างแต่งตัวไม่ได้)
Events.onClient("pkcreator:restoreReport", (player, raw) => {
  if (!player) return;
  const d = parse(raw);
  const kept = GENDER_TH[genderOf(d.kept)] || "-", now = GENDER_TH[genderOf(d.now)] || "-";
  const bad = genderOf(d.kept) && genderOf(d.now) && d.kept !== d.now;
  if (bad) console.error(`[${RES}] player ${player.id}: body ${d.now} after closing, creator look was ${d.kept} (${String(d.restore || "-").slice(0, 120)})`);
  say(player, `🧍 ผลใส่หน้าตากลับหลังปรับส่วนสูง: ${String(d.restore || "-").slice(0, 120)} · ร่างที่แต่ง ${kept} · ร่างตอนปิด ${now} ${bad ? "❌" : "✅"}`);
});
// v1.9.0 /hairinfo: ชื่อทรงผม / สีที่เลือกอยู่ตามที่เกมเรียก (ดูว่ามาจากมอดไหน) + เลือกสีเองได้ไหม
const INFO_TH = { hairStyle: "ทรงผม", hairColour: "สีผม", facialHair: "หนวดเครา", facialHairColor: "สีหนวด", browShape: "ทรงคิ้ว", browColour: "สีคิ้ว" };
function hairLines(d) {
  const hx = (d && d.hex) || {};
  const v = (x) => (x === true ? "✅" : "❌");
  const lines = [`🎨 เลือกสีเอง: สีผม ${v(hx.hairColour)} · สีคิ้ว ${v(hx.browColour)} · สีหนวด ${v(hx.facialHairColor)}`];
  if (!d || !d.open) { lines.push("💇 เปิดหน้าแต่งตัวก่อน แล้วพิมพ์ /hairinfo อีกครั้ง"); return lines; }
  for (const it of Array.isArray(d.items) ? d.items.slice(0, 8) : []) {
    const th = INFO_TH[it && it.key];
    if (!th) continue;
    const n = Math.trunc(Number(it.n)), count = Math.trunc(Number(it.count)) || 0;
    const no = n >= 0 ? (it.emptyFirst ? n : n + 1) : 0;   // เลขเดียวกับในหน้าแต่งตัว (ช่องแรก "ไม่มี" = 0)
    const id = String(it.id || "").slice(0, 80);
    lines.push(`💇 ${th}: ${id ? `แบบที่ ${no || "-"} / ${it.emptyFirst ? count - 1 : count} · ชื่อในเกม ${id}` : "ไม่มี / สีเดิมของเกม"}`);
  }
  return lines;
}
Events.onClient("pkcreator:hairinfo", (player, raw) => { if (player) for (const l of hairLines(parse(raw))) say(player, l); });
Events.on("resourceStart", (name) => { if (name === BAG) setTimeout(registerCard, 500); if (name === "sixski-admin") { sxApi = null; setTimeout(registerAdmin, 500); } });
Events.on("resourceStop", (name) => {
  if (name === RES) { clearInterval(sndTimer); clearTimeout(sndFirst); }
  if (name === "sixski-admin") { sxApi = null; registered = false; }
  if (name === BAG) cardOk = false;
  if (name === RES) {
    try { const b = bag(); if (b && typeof b.unregisterItemMenu === "function") b.unregisterItemMenu(CARD_MENU); } catch { /* ไม่เป็นไร */ }
    for (const p of allPlayers()) if (sessions.has(p.id)) finish(p, false);
    // คืนจุดเข้าเซิร์ฟเดิม (ของเกม / hmp-spawn)
    try { if (spawnBefore !== undefined && typeof World === "object" && World && typeof World.setSpawn === "function") World.setSpawn(spawnBefore); } catch (e) { fail("restore spawn point failed", e); }
  }
});
Events.on("consoleCommand", (command, args) => {
  if (String(command).toLowerCase() !== "pkcreator-open") return;
  const id = String((args && args[0]) || "");
  const p = allPlayers().find((x) => String(x.id) === id) || (sx() && typeof sx().findPlayer === "function" ? sx().findPlayer(id) : null);
  if (!p) { console.log(`[${RES}] usage: pkcreator-open <player ID in admin menu>`); return; }
  const r = openFor(p, null);
  console.log(`[${RES}] ${typeof r === "string" ? r : r.error}`);
});
// ---------------------------------------------------------------------
// คำสั่งแชตในเกม (ไม่ต้องเปิดคอนโซลเซิร์ฟ)
//   /checkcreator          ตรวจสถานะหน้าสร้างตัวละครของตัวเอง (แอดมินเห็นการตั้งค่าด้วย)
//   /creatorcam            ตอนหน้าแต่งตัวเปิด: บอกปุ่มล่าสุดที่ได้รับ / สถานะกล้อง / การหมุนตัว
//   /hairinfo              ตอนหน้าแต่งตัวเปิด: ชื่อทรงผม / สีผม / หนวด / คิ้วที่เลือกอยู่ตามที่เกมเรียก + เลือกสีเองได้ไหม
//   /มิติหลัก (/resetworld) ผู้เล่นค้างในมิติของหน้าสร้างตัวละคร = กลับมิติ 0 · แอดมิน: /มิติหลัก <ID> ย้ายคนอื่น (มิติไหนก็ได้)
//   /แปลงร่าง (/transform)  แอดมิน: สลับเป็นตัวละครอีกเพศ · /แปลงร่าง แต่ง (edit) · /แปลงร่าง กลับ (off)
//   /แต่งตัวใหม่ <ID>       แอดมิน (สิทธิ์ "เปิดหน้าสร้างตัวละครให้ผู้เล่น") เปิดหน้าสร้างตัวละครให้ผู้เล่น ID นั้น
// ---------------------------------------------------------------------
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "🧙 สร้างตัวละคร", color: 0xd9b46aff }); }
  catch { try { p.sendChat(text); } catch (e) { fail(`chat to player ${p && p.id} failed`, e); } }
}
const yn = (v) => (v ? "✅" : "❌");
function bodyText(p) {
  let look = null;
  try { look = typeof p.getLook === "function" ? p.getLook() : null; } catch (e) { fail(`read look of player ${p.id} failed`, e); }
  return GENDER_TH[genderOf(look && look.gender)] || "-";
}
function checkLines(p) {
  const cid = learnChar(p);
  const rec = cid ? chars[cid] : null;
  const lines = [
    `Portkey_creator v${VERSION} · Foundations ${yn(!!core())} · เมนูแอดมิน ${yn(registered)}`,
    `ตัวละครของคุณ: ${cid ? `เลข ${cid}` : "ยังไม่โหลด"} · แต่งกับหน้านี้แล้ว ${yn(!!(rec && rec.t))} · คำอ่านไทย: ${(rec && rec.thai) || "-"}`,
    `วันเกิด: ${birthText(rec && rec.profile)} · สัญชาติ: ${(rec && rec.profile && rec.profile.nationality) || "-"} · ร่าง: ${bodyText(p)} · หอนอน: ${p.gender === "female" ? "แม่มด" : p.gender === "male" ? "พ่อมด" : "-"}`,
    `ส่วนสูง: ${heightOf(cid)}% ${typeof p.setScale === "function" ? "" : "· ❌ เกมยังไม่รับ (อัปเดต ArcaneMP)"}· ดูชื่อทรงผม / เลือกสีเองได้ไหม: เปิดหน้าแต่งตัวแล้วพิมพ์ /hairinfo`,
    `บัตรศัลยกรรม: ต่อกับกระเป๋าแล้ว ${yn(cardOk)} · คุณมี ${cardsOf(p)} ใบ`,
    "เข้าเซิร์ฟ = ตรงที่ออกเกมครั้งล่าสุด · หมดสติแล้วฟื้นที่ไหน: พิมพ์ /checkhud",
    `ตอนนี้: ${sessions.has(p.id) ? "เปิดหน้าสร้างตัวละครอยู่" : "ไม่ได้เปิด"} · เกิดในโลกแล้ว ${yn(spawned.has(p.id))} · มิติ ${worldOf(p)} ${worldOf(p) === 0 ? "✅" : isOurWorld(worldOf(p)) ? "❌ ค้างในมิติหน้าสร้างตัวละคร พิมพ์ /มิติหลัก" : "(มิติของระบบอื่น)"}`,
  ];
  if (canOpen(p)) { const f = cid ? forms[cid] : null; lines.push(`[แอดมิน] แปลงร่าง: ${f && f.on ? "แปลงอยู่ 🪄" : "ร่างจริง"} · ร่างแปลงที่จำไว้ ${f && f.look ? GENDER_TH[genderOf(f.look.gender)] || "มี" : "ยังไม่มี"} · เกมรับคำสั่ง ${yn(typeof p.setLook === "function")} · /แปลงร่าง · /แปลงร่าง แต่ง · /แปลงร่าง กลับ`); }
  if (canSet(p) || canOpen(p)) {
    lines.push(`[แอดมิน] เปิดอัตโนมัติ ${yn(settings.enabled)} · จุด: ${settings.spot ? `${settings.spot.name || "-"} (${settings.spot.x}, ${settings.spot.y}, ${settings.spot.z})` : "ยังไม่ตั้ง"} · กล้อง ${settings.camera} · เวลา ${String(settings.hour).padStart(2, "0")}:00`);
    const fo = foundationsSelectorOff(), so = spawnSelectorOff();
    lines.push(`[แอดมิน] ข้ามหน้าเลือกตัวละคร ${yn(settings.login && fo)}${settings.login && !fo ? " (ต้องตั้ง autoOpenOnJoin: false ใน data\\hmp-characters.json)" : ""} · ข้ามหน้าเลือกจุดเกิด ${yn(so)}${so ? "" : " (ต้องตั้ง showSelector: false ใน data\\hmp-spawn.json)"}`);
    lines.push(`[แอดมิน] จดหมายตอบรับก่อนสร้างตัวละคร ${yn(settings.letter)} · แบบสำเร็จรูปที่ให้เลือก: ${settings.presets || "ทุกแบบ"}`);
    lines.push(`[แอดมิน] ส่วนสูง: ระหว่างแต่งดูจากรูปเงา · ตัวสูง / เตี้ยลงหลังกดบันทึก`);
    if (readFoundations("hmp-spawn.json").respawnAtSpawn === true) lines.push("[แอดมิน] ⚠️ ต้องตั้ง \"respawnAtSpawn\": false ใน data\\hmp-spawn.json ไม่งั้นจุดฟื้นตอนหมดสติถูกทับ");
    lines.push(`[แอดมิน] จุดเกิด: ${POINTS.map((k) => `${POINT_TH[k]} ${yn(!!settings.points[k])}`).join(" · ")} · เกมรับจุดเข้าเซิร์ฟ ${joinState.ok ? "✅" : `❌ ${joinState.why}`}`);
    lines.push(`[แอดมิน] แยกมิติ ${yn(settings.isolate)} · ปรับเวลาเอง ${yn(settings.selfTime)} · คำอ่านไทย ${yn(settings.thai)}${settings.thaiRequired ? " (บังคับ)" : ""} · ปิดหมวด: ${settings.hidden.join(", ") || "-"} · กำลังแต่ง ${sessions.size} คน`);
  }
  return lines;
}
Events.on("chatCommand", (player, message, command) => {
  const cmd = String(command || "").toLowerCase();
  if (cmd === "checkcreator") { for (const l of checkLines(player)) say(player, l); return; }
  if (cmd === "แปลงร่าง" || cmd === "transform") {   // v1.13.0
    const w = String(message || "").trim().toLowerCase().split(/\s+/).pop();
    const r = formAct(player, w === "off" || w === "กลับ" ? "off" : w === "edit" || w === "แต่ง" ? "edit" : "on");
    say(player, typeof r === "string" ? r : `แปลงร่างไม่ได้: ${r.error}`); return;
  }
  if (cmd === "creatorcam") { send(player, "pkcreator:diag", {}); return; }
  if (cmd === "hairinfo") { send(player, "pkcreator:hairinfo", {}); return; }
  if (cmd === "มิติหลัก" || cmd === "resetworld") { resetWorldCmd(player, message, cmd); return; }
  if (cmd !== "แต่งตัวใหม่") return;
  if (!canOpen(player)) { say(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้"); return; }
  const id = String(message || "").trim().split(/\s+/).pop();
  const a = sx();
  const target = a && typeof a.findPlayer === "function" && /^\d+$/.test(id) ? a.findPlayer(id) : null;
  if (!target) { say(player, "พิมพ์ /แต่งตัวใหม่ <ID ผู้เล่น> เช่น /แต่งตัวใหม่ 3"); return; }
  const r = openFor(target, player);
  say(player, typeof r === "string" ? r : `เปิดไม่ได้: ${r.error}`);
});
function resetWorldCmd(player, message, cmd) {
  const toks = String(message || "").trim().split(/\s+/).filter((t) => t && t.replace(/^\//, "").toLowerCase() !== cmd);
  const id = toks.find((t) => /^\d+$/.test(t));
  if (id && String(id) !== String(player.id)) {
    if (!canOpen(player)) { say(player, "ย้ายมิติให้คนอื่นได้เฉพาะแอดมินค่ะ พิมพ์ /มิติหลัก เฉยๆ เพื่อย้ายตัวเอง"); return; }
    const a = sx();
    const t = allPlayers().find((x) => String(x.id) === id) || (a && typeof a.findPlayer === "function" ? a.findPlayer(id) : null);
    if (!t) { say(player, `ไม่พบผู้เล่น ID ${id}`); return; }
    if (sessions.has(t.id)) finish(t, false);
    const from = worldOf(t);
    if (setWorld(t, 0)) { console.log(`[${RES}] ${nameOf(player)} moved player ${t.id} from world ${from} to world 0`); say(player, `ย้าย ${nameOf(t)} กลับมิติหลักแล้ว (เดิมมิติ ${from})`); say(t, "แอดมินย้ายคุณกลับมามิติหลักแล้ว"); }
    else say(player, "ย้ายมิติไม่สำเร็จ ดู error ใน console");
    return;
  }
  if (sessions.has(player.id)) { say(player, "ปิดหน้าแต่งตัวก่อน แล้วค่อยพิมพ์ /มิติหลัก นะคะ"); return; }
  const cur = worldOf(player);
  if (cur !== 0 && !isOurWorld(cur)) { say(player, `ตอนนี้คุณอยู่มิติ ${cur} ของระบบอื่น คำสั่งนี้ย้ายให้ไม่ได้ ให้แอดมินพิมพ์ /มิติหลัก ${player.id}`); return; }
  console.log(`[${RES}] player ${player.id} (${nameOf(player)}) used /${cmd} in world ${cur}`);
  if (!setWorld(player, 0)) { say(player, "ย้ายมิติไม่สำเร็จ บอกแอดมินได้เลย"); return; }
  say(player, cur === 0 ? "อยู่มิติหลักอยู่แล้ว (ส่งคำสั่งย้ายซ้ำให้อีกรอบ)" : "กลับมามิติหลักแล้ว");
}
try { Exports.register("api", api); } catch (e) { fail("export api failed", e); }

let tries = 0;
(function tryRegister() {
  if (registerAdmin()) return;
  if (++tries < 20) { setTimeout(tryRegister, 3000); return; }
  console.error(`[${RES}] sixski-admin not found: admin page "หน้าสร้างตัวละคร" is not available (install sixski-admin v1.9.0+)`);
})();
let cardTries = 0;
(function tryCard() {
  if (registerCard()) return;
  if (++cardTries < 20) { setTimeout(tryCard, 3000); return; }
  console.error(`[${RES}] ${BAG} not found: the surgery card item does not work`);
})();
if (!core()) console.error(`[${RES}] hmp-core (Foundations) not found: looks cannot be saved to characters`);
learnAll(); setTimeout(learnAll, 3000);
applyJoinSpawn();   // v1.4.0 จุดเข้าเซิร์ฟ   // restart ตอนผู้เล่นออนไลน์: จำตัวละครของทุกคนใหม่
console.log(`[${RES}] v${VERSION} ready · spot ${settings.spot ? `${settings.spot.x}, ${settings.spot.y}, ${settings.spot.z}` : "(not set)"} · data: ${DATA_DIR}`);

// ให้เทสเรียกใช้ได้
if (typeof module === "object" && module && process.env.PKCREATOR_TEST) module.exports = { putLook, foundationsSelectorOff, spawnSelectorOff, prepareSpawn, checkFreshArrive, pendingCreate, loginDone, settings: () => settings, chars: () => chars, sessions, charOf, sawCreator, isNewCharacter, openFor, finish, resetWorldCmd, isOurWorld, pageAct, pageState, cleanSettings, cleanSpot, cleanThai, cleanProfile, NATIONALITIES, cleanPresets, presetNums, hairLines, onHeight, cleanHeight, heightOf, api, learnChar, learnAll, spawned, applyJoinSpawn, joinState: () => joinState, onWhere, pendingSpot, forms: () => forms, formAct, formProtect, formRejoin };
