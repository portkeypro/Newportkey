// =====================================================================
// Portkey_creator (ฝั่งเซิร์ฟเวอร์)  v1.0.0
// หน้าสร้างตัวละครของ Portkey
// - ตัวละครใหม่: สร้างใน Foundations ก่อน พอเกิดในโลกครั้งแรก พาไปจุดสร้างตัวละครแล้วเปิดหน้าของเรา
// - ระหว่างแต่ง: อยู่มิติของตัวเอง · ผู้เล่นปรับเวลาบนจอตัวเองได้ · บันทึก = เก็บหน้าตาติดตัวละคร (Foundations)
// - ข้อมูลผูกกับเลขตัวละครของ Foundations ไม่ใช่ player.id (เปลี่ยนทุกครั้งที่เข้าเซิร์ฟ)
// - ตั้งค่าในเมนูแอดมิน sixski-admin (Home) > หน้าสร้างตัวละคร · สิทธิ์ "Portkey_creator.settings" / ".open"
// - ไฟล์: data\Portkey_creator\settings.json · characters.json
// - คำสั่งแชตในเกม: /checkcreator · /แต่งตัวใหม่ <ID>
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "Portkey_creator";
const VERSION = "1.0.0";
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
const GROUP_IDS = ["preset", "face", "glasses", "hairStyle", "beard", "freckles", "moles", "scars", "mark", "eyes", "voice", "other"];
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
};
function cleanSpot(s) {
  if (!s || typeof s !== "object") return null;
  const x = Number(s.x), y = Number(s.y), z = Number(s.z);
  if (![x, y, z].every(Number.isFinite)) return null;
  const yaw = Number.isFinite(Number(s.yaw)) ? ((Number(s.yaw) % 360) + 360) % 360 : 0;
  return { x: Math.round(x), y: Math.round(y), z: Math.round(z), yaw: Math.round(yaw), name: String(s.name || "").slice(0, 40) };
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
  };
  if (!Number.isFinite(Number(raw && raw.hour))) out.hour = DEFAULTS.hour;
  if (!out.thai) out.thaiRequired = false;
  return out;
}
let settings = cleanSettings(readJson(SETTINGS_FILE, null));
if (!settings.installedAt) { settings.installedAt = Date.now(); writeJson(SETTINGS_FILE, settings); }
const saveSettings = () => writeJson(SETTINGS_FILE, settings);

// ตัวละครที่แต่งกับหน้านี้แล้ว: characterId -> { t, thai }
let chars = readJson(CHARS_FILE, {});
if (!chars || typeof chars !== "object" || Array.isArray(chars)) chars = {};
const saveChars = () => writeJson(CHARS_FILE, chars);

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
function setWorld(p, w) {
  try { p.setVirtualWorld(w); return true; } catch (e) { fail(`set virtual world ${w} for player ${p && p.id} failed`, e); return false; }
}

// ---------------------------------------------------------------------
// ตัดสินว่าตัวละครนี้ต้องเปิดหน้าสร้างตัวละครไหม
// ---------------------------------------------------------------------
function isNewCharacter(playerId) {
  const cid = charOf.get(playerId);
  if (!cid || chars[cid]) return false;
  if (sawCreator.has(playerId)) return true;
  const info = charInfo.get(playerId);
  const created = info ? info.createdAt : 0;
  return !!created && created >= settings.installedAt;
}

// ---------------------------------------------------------------------
// เปิด / ปิดหน้าสร้างตัวละคร
// ---------------------------------------------------------------------
function openFor(player, by) {
  if (!player || !player.connected) return { error: "ผู้เล่นไม่อยู่ในเซิร์ฟแล้ว" };
  if (sessions.has(player.id)) return { error: "ผู้เล่นคนนี้เปิดหน้าสร้างตัวละครอยู่แล้ว" };
  const cid = charOf.get(player.id);
  if (!cid) { console.error(`[${RES}] cannot open creator for player ${player.id} (${nameOf(player)}): no Foundations character loaded`); return { error: "ยังไม่ได้โหลดตัวละครของผู้เล่นคนนี้ (Foundations)" }; }
  const back = posOf(player);
  const sess = { cid, back: back ? { x: back.x, y: back.y, z: back.z - FEET } : null, world: null, timer: null, by: by || null, saving: false };
  if (settings.isolate) {
    const cur = worldOf(player);
    if (cur === 0) { const w = WORLD_BASE + (Number(player.id) || 0); if (setWorld(player, w)) sess.world = w; }
  }
  if (settings.spot) moveTo(player, settings.spot);
  else console.error(`[${RES}] no creation spot set: player ${player.id} customises where they stand (set it in admin menu > หน้าสร้างตัวละคร)`);
  sess.timer = setTimeout(() => { console.error(`[${RES}] creator session of player ${player.id} timed out after 30 min`); finish(player, false); }, SESSION_MAX_MS);
  sessions.set(player.id, sess);
  const info = charInfo.get(player.id) || {};
  send(player, "pkcreator:open", {
    spot: settings.spot, camera: CAMERAS[settings.camera], hour: settings.hour, selfTime: settings.selfTime, clearWeather: settings.clearWeather,
    hidden: settings.hidden, thai: settings.thai, thaiRequired: settings.thaiRequired,
    name: info.name || nameOf(player), thaiName: (chars[cid] && chars[cid].thai) || "", world: sess.world,
  });
  console.log(`[${RES}] opened creator for player ${player.id} (${nameOf(player)}) character ${cid}${by ? ` by ${nameOf(by)}` : ""}`);
  return `เปิดหน้าสร้างตัวละครให้ ${nameOf(player)} แล้ว`;
}
// ออกจากหน้า: keep = บันทึกแล้ว · คืนมิติ + พากลับจุดเดิม
function finish(player, keep) {
  const sess = player && sessions.get(player.id);
  if (!sess) return;
  sessions.delete(player.id);
  clearTimeout(sess.timer);
  if (keep) { chars[sess.cid] = { ...(chars[sess.cid] || {}), t: Date.now() }; saveChars(); }
  if (!player.connected) return;
  if (sess.world !== null && worldOf(player) === sess.world) setWorld(player, 0);
  if (sess.back && settings.spot) moveTo(player, sess.back);
  send(player, "pkcreator:close", {});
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
}
function onSpawnComplete(payload) {
  const player = playerOf(payload);
  if (!player) return;
  spawned.add(player.id);
  if (!settings.enabled || sessions.has(player.id)) { sawCreator.delete(player.id); return; }
  const isNew = isNewCharacter(player.id);
  sawCreator.delete(player.id);
  if (!isNew) return;
  setTimeout(() => {
    if (!player.connected || sessions.has(player.id)) return;
    const r = openFor(player, null);
    if (r && r.error) console.error(`[${RES}] auto-open for player ${player.id} failed: ${r.error}`);
  }, 2500);
}
function onCharacterUnloading(payload) {
  const player = playerOf(payload);
  if (!player) return;
  if (sessions.has(player.id)) finish(player, false);
  spawned.delete(player.id);
}
function onDisconnect(player) {
  if (!player) return;
  const sess = sessions.get(player.id);
  if (sess) { clearTimeout(sess.timer); sessions.delete(player.id); }
  charOf.delete(player.id); charInfo.delete(player.id); spawned.delete(player.id); sawCreator.delete(player.id); pendingLook.delete(player.id);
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
  const thai = cleanThai(d.thai);
  if (settings.thai && settings.thaiRequired && !thai) return toast(player, "กรอกคำอ่านภาษาไทยของชื่อก่อนนะ", false);
  if (settings.thai) {
    chars[sess.cid] = { ...(chars[sess.cid] || {}), thai };
    saveChars();
    const c = core();
    if (c && c.metadata && typeof c.metadata.setCharacter === "function") {
      Promise.resolve().then(() => c.metadata.setCharacter(Number(sess.cid), "nameTh", thai)).catch((e) => fail(`save Thai name of character ${sess.cid} failed`, e));
    }
  }
  pendingLook.set(player.id, { until: Date.now() + LOOK_WAIT_MS, cid: sess.cid });
  send(player, "pkcreator:commit", {});
}
function onAppearanceChanged(player, look) {
  const pend = player && pendingLook.get(player.id);
  if (!pend) return;
  if (Date.now() > pend.until) { pendingLook.delete(player.id); console.error(`[${RES}] look of player ${player.id} arrived too late, not saved`); return; }
  if (!look || typeof look !== "object") return;
  pendingLook.delete(player.id);
  const c = core();
  if (!c || !c.metadata || typeof c.metadata.setCharacter !== "function") {
    console.error(`[${RES}] hmp-core metadata not found: look of character ${pend.cid} not saved`);
    toast(player, "เปลี่ยนหน้าตาแล้ว แต่ไม่พบ Foundations จึงยังไม่ได้บันทึกติดตัวละคร", false);
    finish(player, true);
    return;
  }
  Promise.resolve().then(() => c.metadata.setCharacter(Number(pend.cid), "look", look))
    .then(() => { toast(player, "บันทึกหน้าตาแล้ว ✨"); finish(player, true); })
    .catch((e) => { fail(`save look of character ${pend.cid} failed`, e); toast(player, "บันทึกหน้าตาติดตัวละครไม่สำเร็จ ครั้งหน้าที่เข้าเกมจะให้แต่งอีกครั้ง", false); finish(player, false); });
}
// client commit ไม่ได้ (เช่น Creator ไม่พร้อม)
function onCommitFailed(player, raw) {
  pendingLook.delete(player && player.id);
  const d = parse(raw);
  console.error(`[${RES}] client commit failed for player ${player && player.id}: ${String(d.reason || "unknown").slice(0, 200)}`);
  if (player && sessions.has(player.id)) { toast(player, "บันทึกหน้าตาไม่ได้ ครั้งหน้าที่เข้าเกมจะให้แต่งอีกครั้ง", false); finish(player, false); }
}
// ข้าม (เก็บหน้าตาตามที่สร้างใน Foundations)
function onSkip(player) {
  if (!player || !sessions.has(player.id)) return;
  if (settings.thai && settings.thaiRequired) {
    const cid = sessions.get(player.id).cid;
    if (!(chars[cid] && chars[cid].thai)) return toast(player, "กรอกคำอ่านภาษาไทยของชื่อแล้วกดบันทึกนะ", false);
  }
  finish(player, true);
}
// client เปิดหน้าไม่ได้
function onOpenFailed(player, raw) {
  const d = parse(raw);
  console.error(`[${RES}] client could not open creator for player ${player && player.id}: ${String(d.reason || "unknown").slice(0, 200)}`);
  finish(player, false);
}
// ผู้เล่นปิดเกม/หน้าต่างกลางคัน (ไม่บันทึก): รอบหน้าที่เกิดจะเปิดอีก
function onCancel(player) { if (player && sessions.has(player.id)) finish(player, false); }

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

function pageState(p) {
  const a = sx();
  let players = [];
  try { players = (a && typeof a.playerList === "function" ? a.playerList() : []).map((x) => ({ id: x.id, nickname: x.nickname })); } catch (e) { fail("playerList failed", e); }
  return {
    version: VERSION, canSet: canSet(p), canOpen: canOpen(p),
    s: { enabled: settings.enabled, spot: settings.spot, camera: settings.camera, hour: settings.hour, selfTime: settings.selfTime, isolate: settings.isolate, clearWeather: settings.clearWeather, hidden: settings.hidden, thai: settings.thai, thaiRequired: settings.thaiRequired },
    groups: GROUP_IDS, cameras: Object.keys(CAMERAS), open: sessions.size, done: Object.keys(chars).length, players,
  };
}
const TOGGLES = ["enabled", "selfTime", "isolate", "clearWeather", "thai", "thaiRequired"];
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
  if (type === "hour") {
    const h = Math.trunc(Number(d.hour));
    if (!(h >= 0 && h <= 23)) return { error: "เวลาต้องเป็น 0-23" };
    settings.hour = h; saveSettings(); return null;
  }
  if (type === "camera") {
    if (!CAMERAS[d.camera]) return { error: "ไม่รู้จักมุมกล้องนี้" };
    settings.camera = d.camera; saveSettings(); return null;
  }
  if (type === "spotHere") {
    pendingSpot.set(p.id, String(d.name || "").slice(0, 40));
    send(p, "pkcreator:where", {});
    return null;
  }
  if (type === "spotGo") {
    if (!settings.spot) return { error: "ยังไม่ได้ตั้งจุดสร้างตัวละคร" };
    return moveTo(p, settings.spot) ? "วาร์ปไปจุดสร้างตัวละครแล้ว" : { error: "วาร์ปไม่ได้" };
  }
  if (type === "reset") {
    settings = cleanSettings({ installedAt: settings.installedAt, spot: settings.spot });
    saveSettings(); return "กลับเป็นค่าเริ่มต้นแล้ว (จุดสร้างตัวละครยังอยู่)";
  }
  return { error: "ไม่รู้จักคำสั่งนี้" };
}
// แอดมินกด "ตั้งตรงที่ยืน": client ส่งตำแหน่งเท้า + ทิศที่หันมา
function onWhere(player, raw) {
  if (!player || !pendingSpot.has(player.id)) return;
  const name = pendingSpot.get(player.id);
  pendingSpot.delete(player.id);
  if (!canSet(player)) return;
  const spot = cleanSpot({ ...parse(raw), name });
  const a = sx();
  if (!spot) { console.error(`[${RES}] admin ${player.id} sent an invalid position`); if (a) a.notify(player, "อ่านตำแหน่งไม่ได้ ลองใหม่อีกครั้ง", false); return; }
  settings.spot = spot; saveSettings();
  if (a) {
    try { a.notify(player, `ตั้งจุดสร้างตัวละครแล้ว (${spot.x}, ${spot.y}, ${spot.z})`); a.log("pkcreator", player, null, { msg: "ตั้งจุดสร้างตัวละคร" }); a.refreshPage(PAGE_ID); } catch (e) { fail("notify admin failed", e); }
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
// API ให้ resource อื่น: Exports.get("Portkey_creator", "api")
// ---------------------------------------------------------------------
const api = {
  version: VERSION,
  /** คำอ่านภาษาไทยของชื่อตัวละคร (characterId หรือ player) */
  thaiName(x) {
    const cid = x && typeof x === "object" ? charOf.get(x.id) : String(x);
    return (cid && chars[cid] && chars[cid].thai) || "";
  },
  /** เปิดหน้าสร้างตัวละครให้ผู้เล่น: คืนข้อความ หรือ { error } */
  open: (player) => openFor(player, null),
  isOpen: (player) => !!(player && sessions.has(player.id)),
};

// ---------------------------------------------------------------------
// ผูกเหตุการณ์
// ---------------------------------------------------------------------
Events.on("hmp:character:loaded", onCharacterLoaded);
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
Events.on("resourceStart", (name) => { if (name === "sixski-admin") { sxApi = null; setTimeout(registerAdmin, 500); } });
Events.on("resourceStop", (name) => {
  if (name === "sixski-admin") { sxApi = null; registered = false; }
  if (name === RES) for (const p of allPlayers()) if (sessions.has(p.id)) finish(p, false);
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
//   /แต่งตัวใหม่ <ID>       แอดมิน (สิทธิ์ "เปิดหน้าสร้างตัวละครให้ผู้เล่น") เปิดหน้าสร้างตัวละครให้ผู้เล่น ID นั้น
// ---------------------------------------------------------------------
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "🧙 สร้างตัวละคร", color: 0xd9b46aff }); }
  catch { try { p.sendChat(text); } catch (e) { fail(`chat to player ${p && p.id} failed`, e); } }
}
const yn = (v) => (v ? "✅" : "❌");
function checkLines(p) {
  const cid = charOf.get(p.id);
  const rec = cid ? chars[cid] : null;
  const lines = [
    `Portkey_creator v${VERSION} · Foundations ${yn(!!core())} · เมนูแอดมิน ${yn(registered)}`,
    `ตัวละครของคุณ: ${cid ? `เลข ${cid}` : "ยังไม่โหลด"} · แต่งกับหน้านี้แล้ว ${yn(!!(rec && rec.t))} · คำอ่านไทย: ${(rec && rec.thai) || "-"}`,
    `ตอนนี้: ${sessions.has(p.id) ? "เปิดหน้าสร้างตัวละครอยู่" : "ไม่ได้เปิด"} · เกิดในโลกแล้ว ${yn(spawned.has(p.id))}`,
  ];
  if (canSet(p) || canOpen(p)) {
    lines.push(`[แอดมิน] เปิดอัตโนมัติ ${yn(settings.enabled)} · จุด: ${settings.spot ? `${settings.spot.name || "-"} (${settings.spot.x}, ${settings.spot.y}, ${settings.spot.z})` : "ยังไม่ตั้ง"} · กล้อง ${settings.camera} · เวลา ${String(settings.hour).padStart(2, "0")}:00`);
    lines.push(`[แอดมิน] แยกมิติ ${yn(settings.isolate)} · ปรับเวลาเอง ${yn(settings.selfTime)} · คำอ่านไทย ${yn(settings.thai)}${settings.thaiRequired ? " (บังคับ)" : ""} · ปิดหมวด: ${settings.hidden.join(", ") || "-"} · กำลังแต่ง ${sessions.size} คน`);
  }
  return lines;
}
Events.on("chatCommand", (player, message, command) => {
  const cmd = String(command || "").toLowerCase();
  if (cmd === "checkcreator") { for (const l of checkLines(player)) say(player, l); return; }
  if (cmd !== "แต่งตัวใหม่") return;
  if (!canOpen(player)) { say(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้"); return; }
  const id = String(message || "").trim().split(/\s+/).pop();
  const a = sx();
  const target = a && typeof a.findPlayer === "function" && /^\d+$/.test(id) ? a.findPlayer(id) : null;
  if (!target) { say(player, "พิมพ์ /แต่งตัวใหม่ <ID ผู้เล่น> เช่น /แต่งตัวใหม่ 3"); return; }
  const r = openFor(target, player);
  say(player, typeof r === "string" ? r : `เปิดไม่ได้: ${r.error}`);
});
try { Exports.register("api", api); } catch (e) { fail("export api failed", e); }

let tries = 0;
(function tryRegister() {
  if (registerAdmin()) return;
  if (++tries < 20) { setTimeout(tryRegister, 3000); return; }
  console.error(`[${RES}] sixski-admin not found: admin page "หน้าสร้างตัวละคร" is not available (install sixski-admin v1.9.0+)`);
})();
if (!core()) console.error(`[${RES}] hmp-core (Foundations) not found: looks cannot be saved to characters`);
console.log(`[${RES}] v${VERSION} ready · spot ${settings.spot ? `${settings.spot.x}, ${settings.spot.y}, ${settings.spot.z}` : "(not set)"} · data: ${DATA_DIR}`);

// ให้เทสเรียกใช้ได้
if (typeof module === "object" && module && process.env.PKCREATOR_TEST) module.exports = { settings: () => settings, chars: () => chars, sessions, charOf, sawCreator, isNewCharacter, openFor, finish, pageAct, pageState, cleanSettings, cleanSpot, cleanThai, api };
