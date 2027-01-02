// =====================================================================
// sixski-hud (ฝั่งเซิร์ฟเวอร์)  v3.11.0 — HUD HOGWHAT + มานา
// - มานา: เต็ม / ฟื้นต่อวินาที / ร่ายเวทใช้เท่าไร (ตั้งแยกรายเวทได้) / หมดแล้วร่ายไม่ได้
// - ส่งค่าให้หน้า HUD: เลือด (เกม) · มานา · อาหาร/น้ำ (rp-needs) · EXP (sixski-dungeon) · บ้าน (Portkey_Dormitory) · ID (sixski-admin)
// - ตำแหน่ง/ขนาด ของแต่ละชิ้น (และความยาว EXP) ผู้เล่นจัดเองได้ (/hudedit) จำแยกตามตัวละคร
// - /checkhud ในแชท: บอกว่าดึงค่าอะไรได้/ไม่ได้ (ภาษาอังกฤษ เพราะแชทเกมไม่มีฟอนต์ไทย)
// - API ให้ sixski-admin: getConfig() / setConfig(patch) (หน้า "มานา / HUD" เดิม)
// - v2.3.4 แอดมินชุบคนที่สลบ: ลุก เลือดเต็ม อาหาร/น้ำ ทันที (ไม่รอ 3 วิ) · หลังฟื้น 10 วิ ระบบหิวไม่ลดเลือด/ไม่ทำให้สลบซ้ำ
// - v2.3.0 หิว/กระหาย: อาหารหรือน้ำหมด = เลือดลดทีละนิด · เลือดหมด = ล้มลง (ragdoll) รอ 5 นาที แล้วฟื้นที่โรงพยาบาล (/sethospital)
// - v3.0.0 หลอดนอน 2 แบบ (cloth = ผ้าพลิ้ว · flame = ตราเปลวไฟ) แอดมินเลือกให้ทุกคน · แต่ละแบบจำจัดวางแยกกัน · /hudsway ปิดความพลิ้วเฉพาะตัวเอง
// - v3.2.0 แจ้งเตือนกลางของทุกระบบ (server/notes.js + ui/notes.html) · โหมดมืดต่อตัวละคร /ondark /offdark · /checknote
// - v3.3.0 นับถอยหลังกลางบนจอก่อนรี / ปิดเซิร์ฟ (Portkey_Status ส่ง ev "st:count" {sec, stop} ผ่าน api.note)
// - v3.5.0 แจ้งเตือนของผงฟลู (sixski-warp 1.1.0)
// - v3.6.0 ก่อนรี / ปิดเซิร์ฟ: ริบบิ้นประกาศ + ธงแดงนับถอยหลัง · แก้ข้อความได้ทุกอันในแท็บ "รีเซิร์ฟ" (api.restart / api.restartText)
// - v3.4.0 ป้ายซ้ายและกระดาษล่างจอ 70% · คำเตือนหน้าปลูกหายทันที (pickClear) · ปลูกสำเร็จสองบรรทัด
// ข้อมูล: data\sixski-hud\ (config.json, players.json, notes.json)
// ทุกคำสั่งของเกมอยู่ใน try: ถ้าพัง จะเขียน log ใน console แทนการหยุดทำงาน
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "sixski-hud";
const VERSION = "3.20.0";
const TICK_MS = 1000;

// ---------------------------------------------------------------------
// ไฟล์ข้อมูล
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const d of tries) if (fs.existsSync(path.join(d, "package.json"))) return d;
  return tries[tries.length - 1];
}
const DATA_DIR = (typeof globalThis.__SXHUD_DATA_DIR === "string" && globalThis.__SXHUD_DATA_DIR) || path.join(path.resolve(findResDir(), "..", ".."), "data", RES);
const FILES = { config: path.join(DATA_DIR, "config.json"), players: path.join(DATA_DIR, "players.json") };
function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); }
  catch (e) { console.error(`[${RES}] read ${path.basename(file)} failed (file kept, using defaults): ${e.message}`); return fallback; }
}
function writeJson(file, v) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file); }

const DEFAULT_CONFIG = {
  mana: { max: 100, regen: 1, defaultCost: 1, costs: {}, block: true, unblockAt: 10 },
  hud: { look: "cloth", sway: true, swayAmp: 100, swaySpeed: 100, showLabel: true, pos: "bl", x: 50, y: 100, scale: 100, labelPct: 100, hotFadeSec: 5, showId: true, hideAllNative: true, hideNativeHealth: true },
  knownSpells: [],
  // v2.3.0 หิว/กระหาย · hospital = จุดฟื้น (ตั้งในเกมด้วย /sethospital) · null = ฟื้นตรงที่ล้ม
  // v2.3.1: เลือดตอนฟื้นเปลี่ยนชื่อเป็น wakeHpPct (ค่าเริ่ม 30) เพื่อไม่ใช้ 50 ที่บันทึกไว้เดิม
  // v2.7.0 ฟื้นเลือด: game = ใช้ของเกม · off = ไม่ฟื้นเอง · custom = เซิร์ฟเติมให้ perSec ต่อวินาที (ปิดของเกม)
  regen: { mode: "game", perSec: 1, hitPauseSec: 10, minNeedsPct: 0 },
  starve: { on: true, everySec: 10, foodPct: 2, waterPct: 2, downMin: 5, expLoss: 50, chat: true, deathDown: true, wakeHpPct: 30, reviveFood: 30, reviveWater: 30, hospital: null,
    // v3.1.0 เสียงเจ็บแทนป้ายเตือน: snd เปิด/ปิด · sndSet ชุดเสียง · sndSec ดังทุกกี่วินาที · sndVol ความดัง · sndRed ขอบจอแดงวาบ · banner ป้ายเตือนบนจอ
    banner: false, snd: true, sndSet: "auto", sndSec: 5, sndVol: 60, sndRed: false },
};
const SND_SETS = ["auto", "male", "female", "male-soft", "female-soft", "male-long", "heart"]; // ไฟล์ของแต่ละชุดอยู่ใน ui/hud.html (SND_FILES)
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const LOOKS = ["cloth", "flame"]; // v3.0.0 แบบ UI
const LAYOUT_V = 4; // จัดวางของหลอดนอน v3.0.0: { v: 4, looks: { cloth: {...}, flame: {...} } } · ของหลอดแก้ว (v3) ใช้ไม่ได้
const POS = ["bl", "tl", "br", "bc", "custom"];
function cleanConfig(c) {
  const m = (c && c.mana) || {}, u = (c && c.hud) || {}, D = DEFAULT_CONFIG;
  const costs = {};
  if (m.costs && typeof m.costs === "object") for (const [k, v] of Object.entries(m.costs)) { const n = Number(v); if (k && Number.isFinite(n) && n >= 0) costs[String(k).slice(0, 160)] = Math.min(100000, n); }
  return {
    mana: {
      max: num(m.max, 1, 100000, D.mana.max), regen: num(m.regen, 0, 100000, D.mana.regen), defaultCost: num(m.defaultCost, 0, 100000, D.mana.defaultCost),
      costs, block: typeof m.block === "boolean" ? m.block : D.mana.block, unblockAt: num(m.unblockAt, 1, 100000, D.mana.unblockAt),
    },
    hud: {
      look: LOOKS.includes(u.look) ? u.look : D.hud.look, sway: typeof u.sway === "boolean" ? u.sway : D.hud.sway,
      showLabel: typeof u.showLabel === "boolean" ? u.showLabel : D.hud.showLabel, // ชื่อเหนือหลอด
      swayAmp: num(u.swayAmp, 20, 250, D.hud.swayAmp), swaySpeed: num(u.swaySpeed, 20, 250, D.hud.swaySpeed),
      pos: POS.includes(u.pos) ? u.pos : D.hud.pos, x: num(u.x, 0, 100, D.hud.x), y: num(u.y, 0, 100, D.hud.y), scale: num(u.scale, 30, 300, D.hud.scale),
      labelPct: num(u.labelPct, 50, 300, D.hud.labelPct), // ขนาดชื่อเหนือหลอด (%)
      hotFadeSec: num(u.hotFadeSec, 0, 600, D.hud.hotFadeSec), // v2.5.2 แถบช่องลัดจางหายหลังใช้กี่วินาที · 0 = โชว์ตลอด
      showId: typeof u.showId === "boolean" ? u.showId : D.hud.showId,
      // v2.2.1: ซ่อน UI เกมทั้งหมดเสมอ ไม่มีสวิตช์ (ค่าเดิมในไฟล์ตั้งค่าไม่มีผล) · คีย์ยังส่งให้หน้าแอดมินรุ่นเก่าอ่านได้
      hideAllNative: true,
      hideNativeHealth: true,
    },
    starve: cleanStarve(c && c.starve),
    regen: cleanRegen(c && c.regen),
    knownSpells: Array.isArray(c && c.knownSpells) ? c.knownSpells.map((s) => String(s).slice(0, 160)).filter(Boolean).slice(0, 300) : [],
    // v2.2.6: ค่าจัดวางเริ่มต้นของทุกคน (ตั้งด้วย /hudsetdefault) · null = ใช้ค่าเริ่มต้นของโค้ด
    defLayout: cleanLayouts(c && c.defLayout),
    // v2.5.1 ล็อก: ทุกคนเห็นจัดวางของแอดมิน (defLayout) เสมอ · แบบที่ผู้เล่นจัดเองเก็บไว้แต่ไม่ใช้ · แอดมินยังเห็นแบบของตัวเองเพื่อจัดต่อ
    lockLayout: !!(c && c.lockLayout === true),
    hudV: 3, // v3.0.0 คืนขนาด / ขนาดชื่อ / ตำแหน่ง ของหลอดแก้วเป็นค่ากลางแล้ว (ทำครั้งเดียว)
    costV: 1, // v2.10.0 ย้ายค่ากลางการร่ายเป็น 1 แล้ว (ทำครั้งเดียว)
  };
}
const REGEN_MODES = ["game", "off", "custom"];
function cleanRegen(v) {
  const t = v && typeof v === "object" ? v : {}, D = DEFAULT_CONFIG.regen;
  return {
    mode: REGEN_MODES.includes(t.mode) ? t.mode : D.mode,
    perSec: num(t.perSec, 0.1, 1000, D.perSec), hitPauseSec: num(t.hitPauseSec, 0, 600, D.hitPauseSec), minNeedsPct: num(t.minNeedsPct, 0, 100, D.minNeedsPct),
  };
}
function cleanStarve(v) {
  const t = v && typeof v === "object" ? v : {}, D = DEFAULT_CONFIG.starve, h = t.hospital;
  const okH = h && ["x", "y", "z"].every((k) => Number.isFinite(Number(h[k])));
  return {
    on: typeof t.on === "boolean" ? t.on : D.on,
    chat: typeof t.chat === "boolean" ? t.chat : D.chat,
    deathDown: typeof t.deathDown === "boolean" ? t.deathDown : D.deathDown, // v2.9.0 ตายทุกแบบ = ล้มรอ แล้วฟื้นที่โรงพยาบาล
    everySec: num(t.everySec, 1, 600, D.everySec), foodPct: num(t.foodPct, 0, 100, D.foodPct), waterPct: num(t.waterPct, 0, 100, D.waterPct),
    downMin: num(t.downMin, 0, 120, D.downMin), expLoss: Math.round(num(t.expLoss, 0, 1e6, D.expLoss)), wakeHpPct: num(t.wakeHpPct, 1, 100, D.wakeHpPct),
    reviveFood: num(t.reviveFood, 0, 100, D.reviveFood), reviveWater: num(t.reviveWater, 0, 100, D.reviveWater),
    banner: typeof t.banner === "boolean" ? t.banner : D.banner, snd: typeof t.snd === "boolean" ? t.snd : D.snd,
    sndSet: SND_SETS.includes(t.sndSet) ? t.sndSet : D.sndSet, sndSec: Math.round(num(t.sndSec, 2, 60, D.sndSec)), sndVol: Math.round(num(t.sndVol, 5, 100, D.sndVol)),
    sndRed: typeof t.sndRed === "boolean" ? t.sndRed : D.sndRed,
    hospital: okH ? { x: Number(h.x), y: Number(h.y), z: Number(h.z), yaw: num(h.yaw, -360, 360, 0) } : null,
  };
}
const rawConfig = readJson(FILES.config, DEFAULT_CONFIG);
let config = cleanConfig(rawConfig);
// v2.10.0 ร่ายคาถาทุกอันใช้ 1 มานา: เปลี่ยนค่ากลางเดิมในไฟล์ครั้งเดียว · คาถาที่ตั้งแยกไว้คงเดิม · หลังจากนี้แอดมินปรับได้ตามปกติ
const hadConfig = fs.existsSync(FILES.config) && rawConfig !== DEFAULT_CONFIG;
const oldCost = hadConfig && !(rawConfig && rawConfig.costV), oldHud = hadConfig && !(rawConfig && rawConfig.hudV);
if (oldCost || oldHud) {
  if (oldCost) config.mana.defaultCost = DEFAULT_CONFIG.mana.defaultCost;
  // v3.0.0 ขนาด ขนาดชื่อ และตำแหน่งเดิมตั้งไว้สำหรับหลอดแก้ว ใช้กับหลอดนอนแล้วเพี้ยน → เริ่มที่ค่ากลางครั้งเดียว หลังจากนี้แอดมินปรับได้ตามปกติ
  if (oldHud) { const D = DEFAULT_CONFIG.hud; Object.assign(config.hud, { pos: D.pos, x: D.x, y: D.y, scale: D.scale, labelPct: D.labelPct }); console.log(`[${RES}] new HUD bars: size, label size and position start from the new defaults (old glass-vial layouts are not used)`); }
  try { writeJson(FILES.config, config); } catch (e) { console.error(`[${RES}] save config failed: ${e.message}`); }
}
// v2.4.1 ผลการบันทึกค่าตั้ง (ดูใน /checkhud) · ค่าจากเมนูแอดมินเขียนลงไฟล์ทันที ไม่รอ
const cfgSave = { ok: null, at: 0, err: "" };
console.log(`[${RES}] settings file: ${FILES.config} (${fs.existsSync(FILES.config) ? "loaded" : "not saved yet, using defaults"})`);
function saveConfigNow() {
  if (timers.config) { clearTimeout(timers.config); timers.config = null; }
  try { writeJson(FILES.config, config); cfgSave.ok = true; cfgSave.at = Date.now(); cfgSave.err = ""; return null; }
  catch (e) { cfgSave.ok = false; cfgSave.at = Date.now(); cfgSave.err = e.message; console.error(`[${RES}] save config failed: ${FILES.config} - ${e.message}`); return e.message; }
}
const players = (() => { const d = readJson(FILES.players, {}); return d && typeof d === "object" && !Array.isArray(d) ? d : {}; })();

const timers = {};
function save(name) {
  if (timers[name]) return;
  timers[name] = setTimeout(() => {
    timers[name] = null;
    if (name === "config") { saveConfigNow(); return; }
    try { writeJson(FILES[name], players); } catch (e) { console.error(`[${RES}] save ${name} failed: ${e.message}`); }
  }, 1000);
}
function saveAllNow() {
  for (const n of Object.keys(FILES)) {
    if (timers[n]) { clearTimeout(timers[n]); timers[n] = null; }
    try { writeJson(FILES[n], n === "config" ? config : players); } catch (e) { console.error(`[${RES}] save ${n} failed: ${e.message}`); }
  }
}

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
const warned = new Set();
function warnOnce(key, msg) { if (warned.has(key)) return; warned.add(key); console.error(`[${RES}] ${msg}`); }
function parse(d) { if (typeof d !== "string") return d || {}; try { return JSON.parse(d) || {}; } catch { return {}; } }
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch (e) { warnOnce(`emit:${ev}`, `send ${ev} failed: ${e && e.message}`); } }
const all = () => { try { return PlayerManager.getAll() || []; } catch (e) { warnOnce("getAll", `PlayerManager.getAll failed: ${e && e.message}`); return []; } };
const nameOf = (p) => { try { return String(p.nickname || p.name || p.id || "?"); } catch { return "?"; } };
// ผูกกับตัวละคร (บัญชี + ชื่อตัวละคร) ไม่ใช่เลข id ที่เซิร์ฟรันให้ใหม่ทุกครั้งที่เข้าเกม
const charKey = (p) => { let a = ""; try { a = String(p.accountId || ""); } catch { /* ไม่มี */ } return `${a || "noacc"}|${nameOf(p)}`; };
// v2.8.0 มานาเต็มของแต่ละคน: ตารางตามเลเวลของ sixski-dungeon (ถ้าตั้งไว้) · ไม่ตั้ง / ไม่มีดันเจียน = ค่ากลาง ADMIN › HUD
let mpSrc = "hud"; // ดูใน /checkhud: "table" | "hud" | "error"
function maxMana(p) {
  const D = api("sixski-dungeon", "mpOf");
  if (D) {
    try { const n = Number(D.mpOf(p)); if (Number.isFinite(n) && n > 0) { mpSrc = "table"; return n; } }
    catch (e) { mpSrc = "error"; warnOnce("mpOf", `sixski-dungeon mpOf failed: ${e && e.message}`); return config.mana.max; }
  }
  mpSrc = "hud";
  return config.mana.max;
}
function rec(p) {
  const k = charKey(p), max = maxMana(p);
  let r = players[k];
  if (!r || typeof r !== "object") { r = players[k] = { mana: max }; save("players"); }
  if (!Number.isFinite(Number(r.mana))) r.mana = max;
  r.mana = Math.min(max, Math.max(0, Number(r.mana)));
  Object.defineProperty(r, "max", { value: max, writable: true, configurable: true, enumerable: false }); // ค่าเต็มรอบนี้ (ไม่เขียนลงไฟล์)
  return r;
}

// resource อื่น (หาไม่เจอ = null แล้วลองใหม่รอบหน้า)
const apis = {};
function api(res, fn) {
  if (!apis[res]) { try { apis[res] = Exports.get(res, "api") || null; } catch { apis[res] = null; } }
  const a = apis[res];
  return a && typeof a[fn] === "function" ? a : null;
}

// ---------------------------------------------------------------------
// v3.2.0 แจ้งเตือนกลาง + โหมดมืด
// ---------------------------------------------------------------------
const { createNotes } = require(path.join(findResDir(), "server", "notes.js"));
const core = require(path.join(findResDir(), "ui", "note", "core.js"));
const notes = createNotes({ core, file: path.join(DATA_DIR, "notes.json"), readJson, writeJson, send, all, res: RES, version: VERSION, api, nameOf, say: sayRestart });
// v3.12.0 ป้าย F ตัวกลาง (หน้า "ป้าย F" ในเมนู ADMIN) · resource อื่นใช้ผ่าน api.fprompt
const { createFPrompt } = require(path.join(findResDir(), "server", "fprompt.js"));
const fprompt = createFPrompt({ file: path.join(DATA_DIR, "fprompt.json"), readJson, writeJson, res: RES, version: VERSION, api, nameOf, send, players: all });
// v3.20.0 หน้า "ฟอนต์" ในเมนู ADMIN
const { createFontPage } = require(path.join(findResDir(), "server", "fontpage.js"));
const fontPage = createFontPage({ file: path.join(DATA_DIR, "font.json"), uiDir: path.join(findResDir(), "ui"), readJson, writeJson, res: RES, version: VERSION, api, nameOf });
Events.onClient("sxhud:fpHello", (p) => fprompt.push(p));   // v3.14.0 เครื่องผู้เล่นขอค่าป้าย
const isDark = (p) => rec(p).dark === true;
function pushDark(p) { send(p, "sxhud:dark", { on: isDark(p) }); }
function setDark(p, on) {
  rec(p).dark = !!on;
  save("players"); pushDark(p);
  const a = api("sixski-admin", "darkChanged"); if (a) { try { a.darkChanged(p, !!on); } catch (e) { warnOnce("darkChanged", `sixski-admin darkChanged failed: ${e && e.message}`); } }
  return isDark(p);
}
const noteTo = (p, text, ok) => send(p, "sxhud:note", { res: RES, text, ok });

// ---------------------------------------------------------------------
// ค่าที่ส่งให้ HUD
// ---------------------------------------------------------------------
// ผู้เล่นที่เพิ่งเข้าเซิร์ฟ เกมยังไม่ส่งค่าเลือดมา: รอเงียบ ๆ HP_GRACE_MS ก่อน ถ้ายังอ่านไม่ได้ค่อยเตือน
// ใช้ p.id ตรงนี้โดยตั้งใจ (เป็นค่าชั่วคราวของรอบที่ออนไลน์อยู่) ออกแล้วเข้าใหม่ = เริ่มนับใหม่
const HP_GRACE_MS = 30000;
const hpMissSince = new Map();
function hpOf(p) {
  // ArcaneMP: เลือดผู้เล่นอ่านจาก Pvp.getVitals (ที่เกมของผู้เล่นรายงานมา) · สำรอง: player.health
  try {
    if (typeof Pvp !== "undefined" && Pvp && typeof Pvp.getVitals === "function") {
      const v = Pvp.getVitals(p.id);
      if (v && Number.isFinite(Number(v.hp)) && Number(v.max) > 0) { hpMissSince.delete(p.id); return { cur: Math.max(0, Math.round(v.hp)), max: Math.round(v.max) }; }
    }
  } catch (e) { warnOnce("vitals", `Pvp.getVitals failed: ${e && e.message}`); }
  try {
    const h = Number(p.health), mx = Number(p.maxHealth);
    if (Number.isFinite(h) && mx > 0) { hpMissSince.delete(p.id); return { cur: Math.max(0, Math.round(h)), max: Math.round(mx) }; }
  } catch (e) { warnOnce("hp", `read player.health failed: ${e && e.message}`); }
  const now = Date.now();
  if (!hpMissSince.has(p.id)) hpMissSince.set(p.id, now);
  const waited = now - hpMissSince.get(p.id);
  if (waited >= HP_GRACE_MS) warnOnce(`hp:${p.id}`, `cannot read health of ${nameOf(p)} after ${Math.round(waited / 1000)}s (Pvp.getVitals gave nothing, player.health=${p.health})`);
  return null;
}
function needsOf(p) {
  const a = api("rp-needs", "get") || (globalThis.rpNeeds && typeof globalThis.rpNeeds.get === "function" ? globalThis.rpNeeds : null);
  if (!a) return null;
  try { const n = a.get(p); if (n && Number.isFinite(Number(n.food)) && Number.isFinite(Number(n.water))) return { food: Math.round(n.food), water: Math.round(n.water) }; }
  catch (e) { warnOnce("needs", `rp-needs get failed: ${e && e.message}`); }
  return null;
}
function expOf(p) {
  const a = api("sixski-dungeon", "expOf");
  if (!a) return null;
  try { const e = a.expOf(p); if (e && Number.isFinite(Number(e.exp))) return { lv: Number(e.lv) || 1, cur: Math.round(e.exp), max: Math.max(1, Math.round(e.need)), top: e.max === true }; }
  catch (e) { warnOnce("exp", `sixski-dungeon expOf failed: ${e && e.message}`); }
  return null;
}
// v2.5.0 ช่องลัด 5 ช่องจากกระเป๋า (Portkey_Bag 2.6.0+) · null = ไม่มีกระเป๋า → HUD ไม่แสดงแถบ
function hotOf(p) {
  const a = api("Portkey_Bag", "hotView");
  if (!a) return null;
  try {
    const v = a.hotView(p);
    if (!Array.isArray(v)) return null;
    return v.slice(0, 5).map((h) => (h && h.itemId ? { key: String(h.key || ""), label: String(h.label || ""), icon: String(h.icon || ""), image: String(h.image || ""), count: Number(h.count) || 0, cdLeft: Number(h.cdLeft) || 0, cdTotal: Number(h.cdTotal) || 0 } : { key: String((h && h.key) || "") }));
  } catch (e) { warnOnce("hot", `Portkey_Bag hotView failed: ${e && e.message}`); return null; }
}
function houseOf(p) {
  const a = api("Portkey_Dormitory", "houseOf");
  if (!a) return "";
  try { return String(a.houseOf(p) || ""); } catch (e) { warnOnce("house", `Portkey_Dormitory houseOf failed: ${e && e.message}`); return ""; }
}
function sidOf(p) {
  const a = api("sixski-admin", "sidOf");
  if (!a) return null;
  try { const s = a.sidOf(p); return s == null ? null : s; } catch (e) { warnOnce("sid", `sixski-admin sidOf failed: ${e && e.message}`); return null; }
}
const genderOf = (p) => { try { return String(p.gender || "") === "female" ? "F" : "M"; } catch { return "M"; } };
function stateOf(p) {
  const r = rec(p);
  return {
    name: nameOf(p), id: sidOf(p), house: houseOf(p),
    hp: hpOf(p), mp: { cur: Math.floor(r.mana), max: r.max }, needs: needsOf(p), exp: expOf(p), hot: hotOf(p),
    blocked: !!r.blocked, hidden: !!r.hidden,
    // v2.3.0 ล้มอยู่ = down (วินาทีที่เหลือ) · หิว/กระหายอยู่ = starve ("food" / "water" / "both")
    down: r.down ? Math.max(0, Math.ceil(r.down.leftMs / 1000)) : arriving.has(p.id) ? 1 : 0, starve: starving.get(p.id) || "", g: genderOf(p),
  };
}
// v3.0.0 /hudsway: คนที่เครื่องไม่แรงปิดความพลิ้วเฉพาะตัวเองได้ (จำกับตัวละคร)
function confView(p) {
  const s = config.starve;
  return { version: VERSION, hud: { ...config.hud, sway: config.hud.sway && !rec(p).swayOff }, hurt: { banner: s.banner, on: s.snd, set: s.sndSet, sec: s.sndSec, vol: s.sndVol, red: s.sndRed }, snds: sndMap };
}

const lastSent = new Map(); // player.id → json (ส่งเฉพาะตอนค่าเปลี่ยน)
function pushState(p, force) {
  const js = JSON.stringify(stateOf(p));
  if (!force && lastSent.get(p.id) === js) return;
  lastSent.set(p.id, js);
  try { p.emit("sxhud:state", js); } catch (e) { warnOnce("emit:state", `send state failed: ${e && e.message}`); }
}
function pushConf(p) { send(p, "sxhud:conf", confView(p)); }
function canCfg(p) { // เช็กสิทธิ์แบบเงียบ (ไม่ส่งแชต) ใช้ตอนเลือกจัดวาง
  const a = api("sixski-admin", "can");
  try { return !!(a && a.can(p, "needsCfg")); } catch (e) { console.error(`[${RES}] sixski-admin can failed: ${e && e.message}`); return false; }
}
// จัดวางของแต่ละแบบ (look) เลือกแยกกัน: ของผู้เล่น → ของแอดมิน → ค่าของโค้ด
const lookOf = (l, look) => (l && l.v === LAYOUT_V && l.looks && l.looks[look]) || null;
function layoutOf(p) {
  const own = config.lockLayout && !canCfg(p) ? null : rec(p).layout, looks = {};
  for (const k of LOOKS) { const l = lookOf(own, k) || lookOf(config.defLayout, k); if (l) looks[k] = l; }
  return Object.keys(looks).length ? { v: LAYOUT_V, looks } : null;
}
function layoutSource(p) {
  const k = config.hud.look, def = lookOf(config.defLayout, k);
  if (config.lockLayout && !canCfg(p)) return def ? "admin layout (LOCKED by admin)" : "built-in default (LOCKED by admin)";
  return lookOf(rec(p).layout, k) ? `your own (/hudreset to drop)${config.lockLayout ? " - admin: others are LOCKED to the server default" : ""}` : def ? "server default (/hudsetdefault)" : "built-in default";
}
// ลืมจัดวางของตัวเองเฉพาะแบบนี้
function dropLook(r, look) {
  if (!lookOf(r.layout, look)) { if (r.layout && r.layout.v !== LAYOUT_V) delete r.layout; return; }
  delete r.layout.looks[look];
  if (!Object.keys(r.layout.looks).length) delete r.layout;
}
function pushLayout(p) { send(p, "sxhud:layout", layoutOf(p)); }

// ---------------------------------------------------------------------
// มานา
// ---------------------------------------------------------------------
function updateBlock(r) {
  const m = config.mana;
  if (!m.block) { r.blocked = false; return; }
  if (r.blocked) { if (r.mana >= m.unblockAt) r.blocked = false; }
  else if (r.mana <= 0) r.blocked = true;
}
// v3.18.0 ชื่อสั้นของคาถา: "/Game/.../DA_AccioSpellRecord.DA_AccioSpellRecord" -> "accio" (สูตรเดียวกับ Portkey_Skills) · ค่าที่เคยตั้งด้วยชื่อเต็มยังใช้ได้
const castKey = (s) => String(s || "").split(/[./]/).pop().replace(/^DA_/, "").replace(/^Spell_/, "").replace(/SpellRecord(DH)?$/, "").toLowerCase().replace(/[^a-z0-9]/g, "");
function costOf(spell) {
  const m = config.mana;
  if (Object.prototype.hasOwnProperty.call(m.costs, spell)) return m.costs[spell];
  const k = castKey(spell), hit = k && Object.keys(m.costs).find((x) => castKey(x) === k);
  return hit ? m.costs[hit] : m.defaultCost;
}
// v2.10.0 มานาที่ Talent กินเพิ่ม (Portkey_Skills v1.10.0+) · ไม่มี / รุ่นเก่า = 0
function talentCost(p, spell) {
  const a = api("Portkey_Skills", "castMana"); if (!a) return 0;
  try { return Math.max(0, Number(a.castMana(p, spell)) || 0); } catch (e) { warnOnce("castMana", `Portkey_Skills castMana failed: ${e && e.message}`); return 0; }
}
function rememberSpell(spell) {
  if (!spell || config.knownSpells.includes(spell)) return;
  config.knownSpells.push(spell);
  if (config.knownSpells.length > 300) config.knownSpells.shift();
  save("config");
}
// v3.10.0 ใช้ไอเท็มในกระเป๋าแล้วเกมส่งสัญญาณร่ายเวทตามมา (เช่น ท่าดื่มยา) = ไม่หักมานาช่วงนั้น
// p.id → { until, why } · recent = เวทล่าสุด 5 ครั้งต่อคน ดูใน /checkhud
const skipUntil = new Map(), recent = new Map();
function skipCast(p, ms, why) { if (p && p.id != null) skipUntil.set(p.id, { until: Date.now() + Math.max(0, Math.min(30000, Number(ms) || 0)), why: String(why || "").slice(0, 40) }); }
function cast(p, spell) {
  const r = rec(p);
  spell = String(spell || "").slice(0, 160);
  rememberSpell(spell);
  const sk = skipUntil.get(p.id), skip = !!(sk && sk.until > Date.now());
  const cost = skip ? 0 : costOf(spell) + talentCost(p, spell);
  const L = recent.get(p.id) || [];
  L.unshift({ t: Date.now(), spell, cost, skip: skip ? sk.why : "" }); L.length = Math.min(L.length, 5); recent.set(p.id, L);
  r.mana = Math.max(0, r.mana - cost);
  updateBlock(r);
  save("players");
  pushState(p);
  return { cost, mana: r.mana, blocked: !!r.blocked };
}
// ---------------------------------------------------------------------
// v2.3.0 หิว / กระหาย → เลือดลด → ล้มลง → ฟื้นที่โรงพยาบาล
// สถานะล้ม (r.down.leftMs) เก็บกับตัวละคร: ออกเกมแล้วเข้าใหม่ต้องรอต่อจนครบ
// ---------------------------------------------------------------------
const OVERLAND = "/Game/Levels/Overland/Overland";
const starving = new Map(); // p.id → "food" | "water" | "both" (สถานะรอบที่ออนไลน์อยู่)
// v2.3.4 ช่วงกันสลบซ้ำหลังฟื้น: p.id → จำนวนรอบ (วินาที) ที่เหลือ · ระหว่างนี้ไม่ลดเลือดเพราะหิว
const GRACE_SEC = 10;
const grace = new Map();
function gameCall(p, what, fn) {
  try { const r = fn(); return r === undefined ? true : r; }
  catch (e) { console.error(`[${RES}] ${what} failed for ${nameOf(p)}: ${e && e.message}`); return false; }
}
function hasFn(p, name) {
  if (typeof p[name] === "function") return true;
  warnOnce(`nofn:${name}`, `player.${name} is not available in this ArcaneMP version (hunger / down feature needs it)`);
  return false;
}
const recoveryOn = new Map(); // p.id → ค่าที่ตั้งให้เกมล่าสุด (ไม่เรียกซ้ำทุกวินาที · ล้างทุก 30 วิ เผื่อเกมรีเซ็ต)
function setRecovery(p, on) {
  if (recoveryOn.get(p.id) === on) return;
  if (hasFn(p, "setHealthRecovery") && gameCall(p, `setHealthRecovery(${on})`, () => p.setHealthRecovery(on)) !== false) recoveryOn.set(p.id, on);
}
// v2.7.0 การฟื้นเลือดของเกมเปิดเฉพาะโหมด "ใช้ของเกม" (โหมดอื่น: ปิด หรือเซิร์ฟเติมเอง)
const nativeRegen = () => config.regen.mode === "game";
const lastHp = new Map(), lastHitAt = new Map(), regenPart = new Map(); // p.id → เลือดที่อ่านรอบก่อน / เวลาโดนตีล่าสุด / เศษเลือดที่ฟื้น
const regenStat = { healed: 0, last: "" };
const HIT_SKIP_MS = 2000, starveStat = { skipped: 0 }, deathStat = { downs: 0, last: "" };
// เลือดลดจากรอบก่อน (ไม่ใช่เพราะหิว) = โดนตี → หยุดฟื้นตาม hitPauseSec
// v2.9.0 เพิ่งตั้งเลือดเอง (หิว / ฟื้น): เกมอาจยังรายงานค่าเดิม (ก่อนตั้ง) อีกครู่ · ค่าเดิมเป๊ะภายใน OWN_SET_MS = ค่าเก่า ไม่ใช่โดนตี
const OWN_SET_MS = 1500, ownSet = new Map(); // p.id → { v, from, at }
function markOwnSet(p, v, from) { ownSet.set(p.id, { v, from, at: Date.now() }); lastHp.set(p.id, v); }
function trackHit(p, hp) {
  const o = ownSet.get(p.id);
  if (o) {
    if (hp.cur === o.from && Date.now() - o.at < OWN_SET_MS) return; // ค่าเก่า
    ownSet.delete(p.id);
  }
  const prev = lastHp.get(p.id);
  if (prev != null && hp.cur < prev) lastHitAt.set(p.id, Date.now()); // v2.9.0 นับตอนหิวด้วย (เลือดที่เราลดเอง ตั้ง lastHp ไว้แล้ว ไม่นับเป็นโดนตี)
  lastHp.set(p.id, hp.cur);
}
function regenTick(p, r) {
  const g = config.regen;
  if (r.down) { regenPart.delete(p.id); lastHp.delete(p.id); return; }
  const hp = hpOf(p);
  if (!hp) return;
  trackHit(p, hp);
  if (starving.has(p.id)) { regenPart.delete(p.id); return; } // หิว/กระหาย: ไม่ฟื้น แต่ยังจับการโดนตี
  if (g.mode !== "custom" || hp.cur <= 0 || hp.cur >= hp.max) { regenPart.delete(p.id); return; }
  if (Date.now() - (lastHitAt.get(p.id) || 0) < g.hitPauseSec * 1000) return;
  const n = needsOf(p);
  if (n && config.starve.on && (n.food <= 0 || n.water <= 0)) return; // อาหาร/น้ำหมด = ไม่ฟื้น (ก่อนรอบลดเลือดแรกก็ด้วย)
  if (n && g.minNeedsPct > 0 && (n.food < g.minNeedsPct || n.water < g.minNeedsPct)) return;
  const part = (regenPart.get(p.id) || 0) + g.perSec * (TICK_MS / 1000), add = Math.floor(part);
  regenPart.set(p.id, part - add);
  if (add < 1) return;
  const next = Math.min(hp.max, hp.cur + add);
  if (hasFn(p, "setHealth") && gameCall(p, "setHealth (regen)", () => p.setHealth(next)) !== false) { markOwnSet(p, next, hp.cur); regenStat.healed++; regenStat.last = `${nameOf(p)} ${hp.cur}->${next}`; }
}
function needsAdd(p, kind, target) {
  const a = api("rp-needs", "add") || (globalThis.rpNeeds && typeof globalThis.rpNeeds.add === "function" ? globalThis.rpNeeds : null);
  if (!a) { console.error(`[${RES}] cannot give ${kind} to ${nameOf(p)} on revive: rp-needs not running or no api.add`); return; }
  const n = needsOf(p);
  const cur = n ? Number(n[kind]) || 0 : 0;
  if (target > cur) gameCall(p, `rp-needs add ${kind}`, () => a.add(p, kind, target - cur));
}
// v2.6.0 สลบแล้วหัก EXP ในระบบเลเวลของ sixski-dungeon · หยุดที่ 0 ไม่ลดเลเวล
let expSync = "";
function takeExp(p, n) {
  if (!(n > 0)) { expSync = "off"; return 0; }
  const D = api("sixski-dungeon", "addExp");
  if (!D || typeof D.expOf !== "function") { expSync = "missing"; console.error(`[${RES}] cannot take ${n} EXP from ${nameOf(p)} on faint: sixski-dungeon not running or no api.addExp / expOf`); return 0; }
  try {
    const cur = Math.max(0, Math.floor(Number((D.expOf(p) || {}).exp) || 0)), take = Math.min(n, cur);
    if (take > 0) D.addExp(p, -take, "faint");
    expSync = "ok";
    console.log(`[${RES}] ${nameOf(p)} lost ${take} EXP on faint (had ${cur}, setting ${n})`);
    return take;
  } catch (e) { expSync = "error"; console.error(`[${RES}] take EXP on faint failed for ${nameOf(p)}: ${e && e.message}`); return 0; }
}
function goDown(p, r) {
  const st = config.starve;
  r.down = { leftMs: st.downMin * 60000 };
  save("players");
  starving.delete(p.id);
  if (hasFn(p, "setHealth")) gameCall(p, "setHealth(1)", () => p.setHealth(1));
  if (hasFn(p, "setRagdoll")) gameCall(p, "setRagdoll(true)", () => p.setRagdoll(true));
  console.log(`[${RES}] ${nameOf(p)} collapsed from hunger/thirst (${st.downMin} min)`);
  sayStatus(p, `You collapsed from hunger/thirst. You will wake up at the hospital in ${st.downMin} min.`);
  const lost = takeExp(p, st.expLoss);
  if (lost > 0) sayStatus(p, `Fainting cost you ${lost} EXP.`);
  pushState(p, true);
}
// v3.15.0 ตื่นที่ห้องพยาบาล: จอดำก่อน → ย้ายทั้งที่ยังนอน → ถึงแล้วค่อยลุก (เดิมลุกยืนตรงที่ล้ม รอ 3 วิ แล้วค่อยวาร์ป)
const arriving = new Map(); // p.id → { req, tries, timer }
const here = (p) => p.connected !== false;
function dim(p, on) { try { p.emit("sxhud:dim", JSON.stringify({ on })); } catch (e) { console.error(`[${RES}] screen fade failed for ${nameOf(p)}: ${e && e.message}`); } }
function wakeVitals(p, text) {
  grace.set(p.id, GRACE_SEC);
  const st = config.starve, hp = hpOf(p), max = hp ? hp.max : Number(p.maxHealth) || 0;
  if (hasFn(p, "setHealth")) gameCall(p, "setHealth on revive", () => p.setHealth(max > 0 ? Math.max(1, Math.round(max * st.wakeHpPct / 100)) : "max"));
  needsAdd(p, "food", st.reviveFood);
  needsAdd(p, "water", st.reviveWater);
  setRecovery(p, nativeRegen());
  sayStatus(p, text);
  pushState(p, true);
}
function toHospital(p, h) {
  const a = { req: null, tries: 0, timer: null };
  const mine = () => arriving.get(p.id) === a && here(p);
  const wait = (ms, fn) => { clearTimeout(a.timer); a.timer = setTimeout(() => { if (mine()) fn(); }, ms); };
  const jump = () => p.teleport(h.x, h.y, h.z, { yaw: h.yaw, snapToGround: true });
  a.finish = () => {
    clearTimeout(a.timer); arriving.delete(p.id);
    if (hasFn(p, "setRagdoll")) gameCall(p, "setRagdoll(false)", () => p.setRagdoll(false));
    wakeVitals(p, "You woke up at the hospital.");
    setTimeout(() => { if (here(p)) dim(p, false); }, 700);
  };
  a.go = () => {
    a.tries++;
    let area = "";
    try { const l = p.location && p.location(); area = (l && l.areaId) || ""; } catch (e) { console.error(`[${RES}] location() failed for ${nameOf(p)}: ${e && e.message}`); }
    if (area !== "Overland" && hasFn(p, "travelToMap")) { // เปลี่ยนแมพมีจอโหลดของเกมอยู่แล้ว
      gameCall(p, "travelToMap to hospital", () => p.travelToMap(OVERLAND, { position: { x: h.x, y: h.y, z: h.z }, yaw: h.yaw }));
      return wait(5000, a.finish);
    }
    const req = gameCall(p, "teleport to hospital", jump);
    if (arriving.get(p.id) !== a) return; // ถึงทันทีตั้งแต่ในคำสั่ง
    a.req = req;
    wait(12000, () => { console.error(`[${RES}] no answer to the hospital teleport of ${nameOf(p)}`); a.finish(); });
  };
  a.done = (req, status) => {
    if (a.req !== null && req !== a.req) return;
    if (status === 0) return a.finish();
    console.error(`[${RES}] hospital teleport of ${nameOf(p)} failed (status ${status}, try ${a.tries})`);
    if (a.tries >= 3) return a.finish();
    // เกมไม่ยอมย้ายตอนนอน: ลุกก่อนแล้วย้ายใหม่ (ยังจอดำอยู่ ผู้เล่นไม่เห็น)
    if (hasFn(p, "setRagdoll")) gameCall(p, "setRagdoll(false)", () => p.setRagdoll(false));
    a.req = -1; wait(3000, a.go);
  };
  arriving.set(p.id, a);
  dim(p, true); pushState(p, true);
  wait(900, a.go);
}
Events.on("playerTeleportCompleted", (p, req, status) => { const a = p && arriving.get(p.id); if (a) try { a.done(req, Number(status)); } catch (e) { console.error(`[${RES}] hospital teleport failed for ${nameOf(p)}: ${e && e.message}`); } });
// v2.3.3 opts.here = แอดมินชุบ: ลุกตรงที่ล้ม เลือดเต็ม (ไม่วาร์ปไปโรงพยาบาล)
function revive(p, r, opts = {}) {
  const st = config.starve;
  delete r.down;
  save("players");
  starving.delete(p.id);
  grace.set(p.id, GRACE_SEC + 3);
  // v2.9.0 ตายอยู่ (ไม่เกิดใหม่เอง): แอดมินชุบ = ลุกตรงนั้นเลือดเต็ม · ครบเวลา = เกิดใหม่ที่โรงพยาบาล
  if (isDead(p)) return reviveDead(p, st, opts);
  // v2.3.4 แอดมินชุบ: ลุกทันที เลือดเต็ม อาหาร/น้ำทันที ป้ายนับถอยหลังหายทันที (เดิมรอ 3 วิ แล้วโดนหิวลดเลือดจนสลบซ้ำ)
  if (opts.here) {
    if (hasFn(p, "setRagdoll")) gameCall(p, "setRagdoll(false)", () => p.setRagdoll(false));
    const hp = hpOf(p), max = hp ? hp.max : Number(p.maxHealth) || 0;
    if (hasFn(p, "setHealth")) gameCall(p, "setHealth on admin revive", () => p.setHealth(max > 0 ? max : "max"));
    needsAdd(p, "food", st.reviveFood);
    needsAdd(p, "water", st.reviveWater);
    setRecovery(p, nativeRegen());
    sayStatus(p, "An admin revived you.");
    pushState(p, true);
    // ลุกจาก ragdoll เสร็จแล้วใส่เลือดเต็มซ้ำอีกครั้ง (เผื่อเกมตั้งเลือดใหม่ตอนลุก)
    setTimeout(() => {
      if (!p.connected && p.connected !== undefined) return;
      if (rec(p).down) return;
      const h2 = hpOf(p), m2 = h2 ? h2.max : Number(p.maxHealth) || 0;
      if (hasFn(p, "setHealth")) gameCall(p, "setHealth after admin revive", () => p.setHealth(m2 > 0 ? m2 : "max"));
      pushState(p, true);
    }, 1500);
    console.log(`[${RES}] ${nameOf(p)} revived after collapsing (admin, in place)`);
    return;
  }
  if (!st.hospital) {
    console.error(`[${RES}] hospital point is not set (/sethospital): ${nameOf(p)} wakes up where they fell`);
    if (hasFn(p, "setRagdoll")) gameCall(p, "setRagdoll(false)", () => p.setRagdoll(false));
    setTimeout(() => { if (here(p)) wakeVitals(p, "You woke up."); }, 3000); // ragdoll ต้องใช้เวลาลุกสักครู่
  } else toHospital(p, st.hospital);
  console.log(`[${RES}] ${nameOf(p)} revived after collapsing`);
}
// ---------------------------------------------------------------------
// v2.9.0 ตายทุกแบบ (มอน สัตว์ PvP ตก หิว) = นอนตรงที่ตาย ไม่เกิดใหม่เอง · ครบเวลาเกิดที่โรงพยาบาล
// ---------------------------------------------------------------------
function isDead(p) { try { return typeof p.isDead === "function" && !!p.isDead(); } catch (e) { warnOnce("isDead", `isDead failed: ${e && e.message}`); return false; } }
const wakeAfterRespawn = new Map(); // p.id → { hpPct, here } ตั้งเลือด/อาหาร/น้ำ หลังลุกจากตาย (playerDownedEnded)
function reviveDead(p, st, opts) {
  const h = st.hospital;
  wakeAfterRespawn.set(p.id, { here: !!opts.here });
  let ok;
  if (opts.here || !h) {
    ok = hasFn(p, "revive") && gameCall(p, "revive (stand up where they died)", () => p.revive({ health: "max" })) !== false;
    if (!h && !opts.here) console.error(`[${RES}] hospital point is not set (/sethospital): ${nameOf(p)} wakes up where they died`);
  } else { dim(p, true); ok = hasFn(p, "respawn") && gameCall(p, "respawn at hospital", () => p.respawn({ position: { x: h.x, y: h.y, z: h.z }, yaw: h.yaw })) !== false; }
  if (!ok) { // ArcaneMP ไม่ยอม: ปล่อยให้เกิดใหม่แบบเกม
    wakeAfterRespawn.delete(p.id); dim(p, false);
    gameCall(p, "setAutoRespawn(true) fallback", () => p.setAutoRespawn && p.setAutoRespawn(true));
    console.error(`[${RES}] could not bring ${nameOf(p)} back from death, falling back to the game's respawn`);
  }
  sayStatus(p, opts.here ? "An admin revived you." : h ? "You woke up at the hospital." : "You woke up.");
  pushState(p, true);
  console.log(`[${RES}] ${nameOf(p)} back from death (${opts.here ? "admin, in place" : h ? "hospital" : "in place"})`);
}
function afterDeathWake(p) {
  const w = wakeAfterRespawn.get(p.id); if (!w) return;
  wakeAfterRespawn.delete(p.id);
  const st = config.starve, hp = hpOf(p), max = hp ? hp.max : Number(p.maxHealth) || 0;
  const want = w.here ? (max > 0 ? max : "max") : max > 0 ? Math.max(1, Math.round(max * st.wakeHpPct / 100)) : "max";
  if (hasFn(p, "setHealth")) gameCall(p, "setHealth after death", () => p.setHealth(want));
  needsAdd(p, "food", st.reviveFood);
  needsAdd(p, "water", st.reviveWater);
  setRecovery(p, nativeRegen());
  pushState(p, true);
  if (!w.here) setTimeout(() => { if (here(p)) dim(p, false); }, 700);
}
Events.on("playerDownedEnded", (p) => { try { afterDeathWake(p); } catch (e) { console.error(`[${RES}] playerDownedEnded failed: ${e && e.message}`); } });
Events.on("playerDied", (p, killerNpcId) => {
  try {
    if (!config.starve.deathDown) return;
    const r = rec(p), st = config.starve;
    if (!hasFn(p, "setAutoRespawn") || gameCall(p, "setAutoRespawn(false)", () => p.setAutoRespawn(false)) === false) return; // เกิดใหม่แบบเกม
    starving.delete(p.id); lastHp.delete(p.id);
    if (r.down) { save("players"); pushState(p, true); return; } // ล้มเพราะหิวอยู่แล้วตาย: นับเวลาเดิมต่อ ไม่หัก EXP ซ้ำ
    r.down = { leftMs: st.downMin * 60000, dead: true };
    save("players");
    deathStat.downs++; deathStat.last = `${nameOf(p)}${killerNpcId != null ? ` (NPC ${killerNpcId})` : ""}`;
    console.log(`[${RES}] ${nameOf(p)} died${killerNpcId != null ? ` (killed by NPC ${killerNpcId})` : ""}: down ${st.downMin} min`);
    sayStatus(p, `You were knocked out. You will wake up ${st.hospital ? "at the hospital" : "here"} in ${st.downMin} min.`);
    const lost = takeExp(p, st.expLoss);
    if (lost > 0) sayStatus(p, `Fainting cost you ${lost} EXP.`);
    pushState(p, true);
  } catch (e) { console.error(`[${RES}] playerDied failed for ${nameOf(p)}: ${e && e.message}`); }
});
function starveTick(p, r, doDamage) {
  const st = config.starve;
  if (arriving.has(p.id)) return; // กำลังย้ายไปห้องพยาบาล
  if (r.down) {
    r.down.leftMs -= TICK_MS;
    if (r.down.leftMs <= 0) return revive(p, r);
    if (ticks % 5 === 0 && !isDead(p)) { // ragdoll หลุดเมื่อเปลี่ยนแมพ/เกิดใหม่/เข้าเกมใหม่: ใส่กลับ (ตายอยู่ = นอนอยู่แล้ว)
      let lying = true;
      try { lying = typeof p.isRagdoll === "function" ? !!p.isRagdoll() : true; } catch (e) { warnOnce("isRagdoll", `isRagdoll failed: ${e && e.message}`); }
      if (!lying && hasFn(p, "setRagdoll")) gameCall(p, "setRagdoll(true) again", () => p.setRagdoll(true));
    }
    if (ticks % 15 === 0) save("players");
    return;
  }
  // v2.3.4 เพิ่งฟื้น: ไม่ลดเลือดเพราะหิว (กันสลบซ้ำก่อนอาหาร/น้ำขึ้น)
  const g = grace.get(p.id);
  if (g) { if (g <= 1) grace.delete(p.id); else grace.set(p.id, g - 1); return; }
  if (!st.on || !doDamage) return;
  const n = needsOf(p);
  if (!n) return; // ไม่มี rp-needs: ไม่ทำอะไร (บอกไว้แล้วใน needsOf)
  const food = n.food <= 0, water = n.water <= 0;
  const pct = (food ? st.foodPct : 0) + (water ? st.waterPct : 0);
  const was = starving.get(p.id) || "";
  if (pct <= 0) {
    if (was) { starving.delete(p.id); setRecovery(p, nativeRegen()); }
    return;
  }
  const kind = food && water ? "both" : food ? "food" : "water";
  if (kind !== was) {
    starving.set(p.id, kind);
  }
  setRecovery(p, false);
  const hp = hpOf(p);
  if (!hp) return; // ยังอ่านเลือดไม่ได้: รอบหน้า (hpOf เตือนเองถ้านานเกิน)
  trackHit(p, hp);
  // v2.9.0 เพิ่งโดนตี: ข้ามรอบนี้ · ArcaneMP มีแต่ setHealth (ตั้งค่าตรง ๆ) เลือดที่อ่านได้ช้ากว่าเกมนิดหน่อย ตั้งทับตอนนี้ = ดาเมจของมอนหาย
  if (Date.now() - (lastHitAt.get(p.id) || 0) < HIT_SKIP_MS) { starveStat.skipped++; return; }
  const next = hp.cur - Math.max(1, Math.round(hp.max * pct / 100));
  if (next <= 0) return goDown(p, r);
  if (hasFn(p, "setHealth") && gameCall(p, "setHealth (hunger)", () => p.setHealth(next)) !== false) markOwnSet(p, next, hp.cur);
}
let ticks = 0, regenDirty = false;
function tick() {
  const regen = config.mana.regen * (TICK_MS / 1000);
  if (ticks % 30 === 0) recoveryOn.clear(); // ย้ำค่าให้เกมทุก 30 วิ
  if (++ticks % 15 === 0 && regenDirty) { regenDirty = false; save("players"); } // มานาที่ฟื้น บันทึกทุก 15 วินาที (ไม่เขียนไฟล์ทุกวินาที)
  for (const p of all()) {
    try {
      const r = rec(p);
      if (regen > 0 && r.mana < r.max) { r.mana = Math.min(r.max, r.mana + regen); regenDirty = true; }
      updateBlock(r);
      starveTick(p, r, ticks % Math.max(1, Math.round(config.starve.everySec * 1000 / TICK_MS)) === 0);
      regenTick(p, r);
      if (!r.down && !starving.has(p.id)) setRecovery(p, nativeRegen()); // v2.7.0 โหมดฟื้นเลือด (ตั้งให้เกมเฉพาะตอนค่าเปลี่ยน)
      pushState(p);
    } catch (e) { warnOnce("tick", `tick failed for ${nameOf(p)}: ${e && e.message}`); }
  }
}
const tickTimer = setInterval(tick, TICK_MS);

// ---------------------------------------------------------------------
// จากฝั่งผู้เล่น
// ---------------------------------------------------------------------
// v3.19.0 📍 จุดเล่นเสียง: แอดมินเลือกเสียงจากคลังเสียง (Portkey_Effects 3.7.0+) แทนเสียงเจ็บ / หัวใจเต้นได้
const SND_SLOTS = [{ k: "hurt", name: "เสียงเจ็บตอนอาหาร/น้ำหมด (แทนทุกชุด ยกเว้นหัวใจเต้น)", def: `/${RES}/ui/sounds/male-1.mp3` }, { k: "heart", name: "หัวใจเต้น (ชุด heart)", def: `/${RES}/ui/sounds/heart.mp3` }];
let sndMap = {}, sndJ = "{}";
function sndSlots() {
  const e = api("Portkey_Effects", "soundSlots"); if (!e) return;
  let m = {}; try { m = e.soundSlots(RES, SND_SLOTS) || {}; } catch { return; }
  const j = JSON.stringify(m); if (j === sndJ) return;
  sndJ = j; sndMap = m; for (const p of all()) pushConf(p);
}
const sndTimer = setInterval(sndSlots, 5000), sndFirst = setTimeout(sndSlots, 1500);
Events.onClient("sxhud:hello", (p) => {
  pushConf(p); pushLayout(p); notes.push(p); pushDark(p); pushState(p, true);
  // v2.3.0 ยังล้มอยู่ตอนเข้าเกม: ให้นอนต่อ (ตัวละครต้องโหลดเสร็จก่อน)
  if (rec(p).down) {
    setRecovery(p, false);
    setTimeout(() => { if (rec(p).down && hasFn(p, "setRagdoll")) gameCall(p, "setRagdoll(true) on join", () => p.setRagdoll(true)); }, 3000);
    sayStatus(p, `You are still unconscious: ${Math.ceil(rec(p).down.leftMs / 60000)} min left.`);
  }
});
Events.onClient("sxhud:cast", (p, raw) => {
  const d = parse(raw);
  try { cast(p, d.spell); } catch (e) { console.error(`[${RES}] cast failed for ${nameOf(p)}: ${e && e.message}`); }
});
function cleanLayout(l) {
  if (!l || typeof l !== "object") return null;
  const IDS = ["logo", "hp", "mp", "food", "water", "exp", "idtag", "lvtag", "hot"]; // v2.5.0 hot = แถบช่องลัด
  const BARS = ["hp", "mp", "food", "water", "exp"]; // v3.0.0 ปรับความยาวได้ทุกหลอด
  const out = { pos: {}, sz: {}, len: {} };
  for (const id of IDS) {
    const q = l.pos && l.pos[id];
    if (q && Number.isFinite(Number(q.x)) && Number.isFinite(Number(q.y))) out.pos[id] = { x: num(q.x, -0.5, 1.5, 0), y: num(q.y, -0.5, 1.5, 0) };
    if (l.sz && Number.isFinite(Number(l.sz[id]))) out.sz[id] = num(l.sz[id], 20, 300, 100);
    if (BARS.includes(id) && l.len && Number.isFinite(Number(l.len[id]))) out.len[id] = num(l.len[id], 40, 250, 100);
  }
  if (Number.isFinite(Number(l.scale))) out.scale = num(l.scale, 30, 300, 100);
  return out;
}
// { v: 4, looks: {...} } · รุ่นเก่าหรือข้อมูลเสีย = null
function cleanLayouts(l) {
  if (!l || typeof l !== "object" || l.v !== LAYOUT_V || !l.looks || typeof l.looks !== "object") return null;
  const looks = {};
  for (const k of LOOKS) { const c = cleanLayout(l.looks[k]); if (c) looks[k] = c; }
  return Object.keys(looks).length ? { v: LAYOUT_V, looks } : null;
}
// v3.18.0 จัดวางจากปุ่มในเมนูแอดมิน: กด เสร็จ แล้วแบบที่แอดมินจัดใช้กับทุกคน
const layoutForAll = new Set();   // p.id
Events.onClient("sxhud:editDone", (p) => {
  if (!layoutForAll.delete(p.id) || !canCfg(p)) return;
  const own = cleanLayouts(rec(p).layout), mine = own && own.looks[config.hud.look];
  const tell = (text, ok) => send(p, "sxhud:note", { res: RES, text, ok });
  if (!mine) return tell("ยังไม่ได้ย้ายอะไร จัดวางเดิมยังอยู่", false);
  config.defLayout = { v: LAYOUT_V, looks: { ...((config.defLayout && config.defLayout.looks) || {}), [config.hud.look]: mine } };
  const err = saveConfigNow();
  pushAllLayouts();
  console.log(`[${RES}] default layout set from the admin menu by ${nameOf(p)}`);
  tell(err ? "บันทึกไฟล์ไม่ได้ จัดวางนี้จะหายตอน restart" : "ใช้จัดวางนี้กับทุกคนแล้ว", !err);
});
Events.onClient("sxhud:layout", (p, raw) => {
  const d = parse(raw);
  const r = rec(p);
  if (config.lockLayout && !canCfg(p)) { // v2.5.1 ล็อกอยู่: ไม่รับ ส่งแบบของแอดมินกลับไป
    console.error(`[${RES}] layout change from ${nameOf(p)} refused: layout is locked by admin`);
    say(p, "HUD layout is locked by admin.");
    return pushLayout(p);
  }
  const look = LOOKS.includes(d.look) ? d.look : null;
  if (!look) return console.error(`[${RES}] bad layout from ${nameOf(p)}: unknown look`);
  if (d.reset) dropLook(r, look);
  else {
    const l = cleanLayout(d.layout);
    if (!l) return console.error(`[${RES}] bad layout from ${nameOf(p)}`);
    if (!r.layout || r.layout.v !== LAYOUT_V || !r.layout.looks) r.layout = { v: LAYOUT_V, looks: {} };
    r.layout.looks[look] = l;
  }
  save("players");
  pushLayout(p);
});
Events.onClient("sxhud:hidden", (p, raw) => { const r = rec(p); r.hidden = !!parse(raw).hidden; save("players"); pushState(p, true); });
Events.onClient("sxhud:noteSeen", (p, raw) => { try { notes.seen(p, parse(raw)); } catch (e) { warnOnce("noteSeen", `noteSeen failed: ${e && e.message}`); } });
Events.onClient("sxhud:diag", (p, raw) => {
  const d = parse(raw);
  const lines = Array.isArray(d.lines) ? d.lines.slice(0, 12).map((s) => String(s).slice(0, 160)) : [];
  for (const l of lines) say(p, `client: ${l}`);
});

// ---------------------------------------------------------------------
// คำสั่งแชท (ภาษาอังกฤษ: แชทเกมไม่มีฟอนต์ไทย)
// ---------------------------------------------------------------------
// v2.6.1 ข้อความสถานะหิว/กระหาย/สลบในแชท ปิดได้ (starve.chat) · ข้อความตอบคำสั่งยังขึ้นเสมอ
function sayStatus(p, text) { if (config.starve.chat !== false) say(p, text); }
// ตัวอย่างข้อความรีเซิร์ฟในแชท: ชื่อและสีเดียวกับที่ Portkey_Status ส่งจริง (แก้ที่นั่น = แก้ที่นี่ด้วย)
function sayRestart(p, text) { try { Chat.sendToPlayer(p, text, { author: "🟢 สถานะเซิร์ฟ", color: 0x9be37aff }); } catch { try { p.sendChat(text); } catch (e) { warnOnce("chat", `sendChat failed: ${e && e.message}`); } } }
function say(p, text) { try { p.sendChat(`[HUD] ${text}`); } catch (e) { warnOnce("chat", `sendChat failed: ${e && e.message}`); } }
function checkLines(p) {
  const s = stateOf(p);
  const ok = (v) => (v ? "OK" : "FAIL");
  const out = [`sixski-hud v${VERSION} - character: ${s.name}`];
  out.push(fprompt.check());   // v3.12.0 ป้าย F ตัวกลาง
  out.push(fontPage.check());
  out.push(`HP (game): ${ok(s.hp)}${s.hp ? ` ${s.hp.cur}/${s.hp.max}` : " - game has not reported health (Pvp.getVitals / player.health)"}`);
  out.push(`MP (sixski-hud): OK ${s.mp.cur}/${s.mp.max}${s.blocked ? " - BLOCKED (out of mana)" : ""} - regen ${config.mana.regen}/s, cast cost ${config.mana.defaultCost}`);
  { // v2.8.0 ค่าเต็มมาจากไหน
    const D = api("sixski-dungeon", "hpOf"), hpT = D ? (() => { try { return D.hpOf(p); } catch { return null; } })() : null;
    out.push(`Max HP/MP by level (sixski-dungeon table): HP ${hpT != null ? `${hpT} (table)` : D ? "not set (game HP + per-level bonus)" : "sixski-dungeon not running or older than 1.7.0"} - MP ${mpSrc === "table" ? `${s.mp.max} (table)` : mpSrc === "error" ? "FAIL - see server console" : `not set (ADMIN > HUD ${config.mana.max})`}`);
  }
  out.push(`FOOD/WATER (rp-needs): ${ok(s.needs)}${s.needs ? ` ${s.needs.food}/${s.needs.water}` : " - rp-needs not running or no api.get"}`);
  out.push(`EXP (sixski-dungeon): ${ok(s.exp)}${s.exp ? ` Lv ${s.exp.lv} ${s.exp.cur}/${s.exp.max}` : " - sixski-dungeon not running or no api.expOf"}`);
  out.push(`HUD look: ${config.hud.look === "flame" ? "2 (flame crest)" : "1 (cloth logo)"} - bar names ${config.hud.labelPct}% (ADMIN > HUD)`);
  out.push(`HUD motion: ${!config.hud.sway ? "OFF for everyone (ADMIN > HUD)" : rec(p).swayOff ? "OFF for you (/hudsway to turn on)" : `ON - strength ${config.hud.swayAmp}%, speed ${config.hud.swaySpeed}% (/hudsway to turn off for you)`}`);
  out.push(`House (Portkey_Dormitory): ${s.house ? `OK ${s.house}` : (api("Portkey_Dormitory", "houseOf") ? "OK (no house yet)" : "FAIL - Portkey_Dormitory not running")}`);
  out.push(`ID (sixski-admin): ${s.id != null ? `OK ${s.id}` : "FAIL - sixski-admin not running or no api.sidOf"}`);
  out.push(`Spells seen: ${config.knownSpells.length}`);
  { const L = recent.get(p.id) || []; // v3.10.0 เวทล่าสุดที่หักมานา (หาว่ามานาลดเพราะอะไร)
    out.push(`Last casts: ${L.length ? L.map((x) => `${x.spell.slice(x.spell.lastIndexOf("/") + 1) || "(no name)"} -${x.cost}${x.skip ? " (after item, free)" : ""} ${Math.round((Date.now() - x.t) / 1000)}s ago`).join(" | ") : "none yet"}`); }
  const st = config.starve, r = rec(p);
  const g = config.regen;
  out.push(`HP regen: ${g.mode === "game" ? "GAME (game's own recovery)" : g.mode === "off" ? "OFF (no recovery)" : `CUSTOM ${g.perSec} HP/s, pause ${g.hitPauseSec}s after a hit${g.minNeedsPct ? `, only when food and water >= ${g.minNeedsPct}%` : ""}`} - now: ${r.down ? "down" : starving.has(p.id) ? "paused (starving)" : g.mode === "custom" && Date.now() - (lastHitAt.get(p.id) || 0) < g.hitPauseSec * 1000 ? "paused (hit)" : "ok"}${g.mode === "custom" ? ` - healed ${regenStat.healed} times since start` : ""}`);
  out.push(`Hunger damage: ${st.on ? `ON every ${st.everySec}s, food ${st.foodPct}% / water ${st.waterPct}% of max HP` : "OFF"} - chat messages ${st.chat ? "ON" : "OFF"} - now: ${r.down ? `DOWN ${Math.ceil(r.down.leftMs / 1000)}s left` : starving.get(p.id) ? `losing HP (${starving.get(p.id)})` : "fine"}`);
  out.push(`Hurt sound: ${st.snd ? `ON (${st.sndSet}) every ${st.sndSec}s, volume ${st.sndVol}%, red edge ${st.sndRed ? "ON" : "OFF"}` : "OFF"} - your character: ${genderOf(p) === "F" ? "female" : "male"} - warning banner ${st.banner ? "ON" : "OFF"}`);
  out.push(`Food / water: ${!api("rp-needs", "get") ? "FAIL - rp-needs not running" : api("rp-needs", "setFaintSuppressed") ? "FAIL - rp-needs is older than 1.10.0: update and restart it" : "OK (stays at 0 when empty)"}`);
  out.push(`Faint EXP loss (sixski-dungeon): ${!st.expLoss ? "OFF" : api("sixski-dungeon", "addExp") ? (expSync === "error" ? "FAIL - see server console" : `OK -${st.expLoss}`) : "FAIL - sixski-dungeon not running, EXP is not taken"}`);
  out.push(`Death: ${st.deathDown ? `DOWN ${st.downMin} min then ${st.hospital ? "hospital" : "where they died"} (every death)` : "OFF (game respawn)"} - knocked out ${deathStat.downs} times since start${deathStat.last ? `, last ${deathStat.last}` : ""} - hunger rounds skipped after a hit: ${starveStat.skipped}`);
  out.push(`Hospital: ${st.hospital ? `OK ${Math.round(st.hospital.x)}, ${Math.round(st.hospital.y)}, ${Math.round(st.hospital.z)}` : "NOT SET - stand there and type /sethospital"} - down ${st.downMin} min, EXP loss ${st.expLoss ? `${st.expLoss} (stops at 0, keeps level)` : "OFF"}, wake with ${st.wakeHpPct}% HP, food ${st.reviveFood}, water ${st.reviveWater}`);
  out.push(`Settings file: ${FILES.config} - ${cfgSave.ok === true ? `saved OK ${new Date(cfgSave.at).toISOString().slice(11, 19)} UTC` : cfgSave.ok === false ? `FAIL ${cfgSave.err}` : fs.existsSync(FILES.config) ? "loaded, no change since start" : "not saved yet (defaults)"}`);
  out.push(`Layout: ${layoutSource(p)}`);
  out.push(`Layout lock: ${config.lockLayout ? "ON - everyone sees the admin layout" : "off - players can arrange their own"}`);
  // v2.9.2 ขนาดจริง = /hudedit (ต่อคน หรือของแอดมินตอนล็อก) × ADMIN › HUD › ขนาด
  { const l = lookOf(layoutOf(p), config.hud.look), lp = Math.round(l && l.scale != null ? l.scale : 100), ap = Math.round(Number(config.hud.scale) || 100);
    out.push(`HUD size on screen: ${Math.round(lp * ap / 100)}% = layout ${lp}% (/hudedit) x admin ${ap}% (ADMIN > HUD)`); }
  return out;
}
function isAdmin(p, what) {
  const a = api("sixski-admin", "can");
  let ok = false;
  try { ok = !!(a && a.can(p, "needsCfg")); } catch (e) { console.error(`[${RES}] sixski-admin can failed: ${e && e.message}`); }
  if (!ok) { console.error(`[${RES}] /${what} denied for ${nameOf(p)}`); say(p, a ? "No permission (needs the Mana / HUD admin permission)." : "FAIL - sixski-admin not running, cannot check permission."); }
  return ok;
}
// จุดที่แอดมินยืนอยู่ → จุดที่ตื่น (/sethospital และปุ่ม "ใช้จุดที่ฉันยืน" ในเมนูแอดมิน)
function standPoint(p) {
  let l = null;
  try { l = p.location && p.location(); } catch (e) { console.error(`[${RES}] location() failed: ${e && e.message}`); }
  const at = l || p.position;
  if (!at || !Number.isFinite(Number(at.x))) { console.error(`[${RES}] wake-up point: cannot read position of ${nameOf(p)}`); return { err: "อ่านตำแหน่งของคุณไม่ได้ ลองใหม่อีกครั้ง" }; }
  if (l && l.areaId && l.areaId !== "Overland") return { err: "จุดที่ตื่นต้องอยู่ในปราสาทหรือโลกภายนอก", area: l.areaId };
  return { x: Number(at.x), y: Number(at.y), z: Number(at.z), yaw: Number(l && l.yaw) || 0 };
}
const COMMANDS = {
  sethospital: (p) => {
    if (!isAdmin(p, "sethospital")) return;
    const at = standPoint(p);
    if (at.err) return say(p, at.area ? `The hospital must be in the open world / castle (Overland). You are in ${at.area}.` : "FAIL - cannot read your position.");
    config.starve.hospital = at;
    save("config");
    console.log(`[${RES}] hospital set by ${nameOf(p)} at ${Math.round(at.x)}, ${Math.round(at.y)}, ${Math.round(at.z)}`);
    say(p, `Hospital saved: x ${Math.round(at.x)}, y ${Math.round(at.y)}, z ${Math.round(at.z)}`);
  },
  checkhotbar: (p) => {
    const h = hotOf(p);
    if (!h) return say(p, api("Portkey_Bag", "count") ? "Hotbar: FAIL - Portkey_Bag is older than 2.6.0 (update + restart Portkey_Bag)" : "Hotbar: FAIL - Portkey_Bag not running");
    h.forEach((x, i) => say(p, `Slot ${i + 1} [${x.key || "no key"}]: ${x.label ? `item x${x.count}${x.cdLeft ? ` - ready in ${Math.ceil(x.cdLeft / 1000)}s` : " - ready"}` : "empty"}`));
    say(p, "Put items in slots from the bag (right click > hotbar). Keys: ADMIN > items > settings.");
  },
  // v3.2.0 โหมดมืดของตัวเอง (จำกับตัวละคร)
  ondark: (p) => { const was = isDark(p); setDark(p, true); noteTo(p, was ? "ใช้โหมดมืดอยู่แล้ว" : "เปิดโหมดมืดแล้ว"); },
  offdark: (p) => { const was = isDark(p); setDark(p, false); noteTo(p, was ? "กลับเป็นโหมดสว่างแล้ว" : "ใช้โหมดสว่างอยู่แล้ว"); },
  checknote: (p) => { say(p, `sixski-hud v${VERSION} - dark mode ${isDark(p) ? "ON" : "OFF"} (/ondark /offdark)`); say(p, notes.check()); send(p, "sxhud:noteDiag", {}); },
  checkhud: (p) => { for (const l of checkLines(p)) say(p, l); send(p, "sxhud:diag", {}); },
  hudedit: (p) => {
    if (config.lockLayout && !canCfg(p)) return say(p, "HUD layout is locked by admin.");
    send(p, "sxhud:edit", { on: true }); say(p, "Layout mode ON: drag parts, then press DONE on screen.");
  },
  hudsway: (p) => {
    const r = rec(p);
    if (r.swayOff) delete r.swayOff; else r.swayOff = true;
    save("players"); pushConf(p);
    say(p, r.swayOff ? "HUD motion OFF for you. Type /hudsway to turn it on." : config.hud.sway ? "HUD motion ON." : "HUD motion ON for you, but the admin turned it off for everyone.");
  },
  hudsetdefault: (p) => {
    if (!isAdmin(p, "hudsetdefault")) return;
    const r = rec(p);
    if (!cleanLayouts(r.layout)) return say(p, "You have no saved layout. Use /hudedit, arrange, press DONE, then /hudsetdefault.");
    config.defLayout = { v: LAYOUT_V, looks: { ...((config.defLayout && config.defLayout.looks) || {}), ...cleanLayouts(r.layout).looks } };
    const err = saveConfigNow();
    if (err) say(p, `FAIL - could not save the settings file: ${err}`);
    const n = pushAllLayouts();
    console.log(`[${RES}] default layout set by ${nameOf(p)}`);
    say(p, `Saved as the default layout for everyone (${n} online player(s) updated).${config.lockLayout ? "" : " Players with their own layout: /hudreset, or lock it in ADMIN > HUD"}`);
  },
  hudreset: (p) => { const r = rec(p); if (config.lockLayout && !canCfg(p)) return say(p, "HUD layout is locked by admin."); dropLook(r, config.hud.look); save("players"); pushLayout(p); say(p, "HUD layout reset to default."); },
};
Events.on("chatCommand", (player, message, command) => {
  const fn = COMMANDS[String(command || "").toLowerCase()];
  if (!fn) return;
  try { fn(player); } catch (e) { console.error(`[${RES}] /${command} failed: ${e && e.message}`); say(player, `/${command} failed: ${e && e.message}`); }
});

// ---------------------------------------------------------------------
// API ให้ resource อื่น: Exports.get("sixski-hud", "api")
// ---------------------------------------------------------------------
function pushAllLayouts() { let n = 0; for (const q of all()) { pushLayout(q); n++; } return n; }
function merge(a, b) {
  const o = { ...a };
  for (const [k, v] of Object.entries(b || {})) {
    if (k === "costs" && v && typeof v === "object") { o.costs = { ...(a.costs || {}) }; for (const [s, n] of Object.entries(v)) { if (n === null) delete o.costs[s]; else o.costs[s] = n; } }
    else o[k] = v;
  }
  return o;
}
const hudApi = {
  version: VERSION,
  // v3.12.0 ป้าย F ตัวกลาง: register(id, { name, res, key, text, zCm, rangeM, look, onChange }) → ค่าที่ใช้จริง · cfg(id) · look()
  fprompt: fprompt.api,
  getConfig: () => JSON.parse(JSON.stringify(config)),
  setConfig(patch, actor) {
    try {
      patch = patch || {};
      let def = patch.defLayout === null ? null : config.defLayout; // v2.2.6: ล้างได้จากเมนูแอดมิน ตั้งได้ด้วย /hudsetdefault
      // v2.5.1 ปุ่ม "ใช้จัดวางของฉันเป็นของทุกคน" ในเมนูแอดมิน (เหมือน /hudsetdefault) · actor = แอดมินที่กด
      if (patch.defLayoutFrom === "me") {
        const own = actor && cleanLayouts(rec(actor).layout);
        if (!own) return { ok: false, error: "คุณยังไม่ได้จัดวางของตัวเอง: พิมพ์ /hudedit จัดให้เสร็จ กด เสร็จ แล้วกดปุ่มนี้อีกครั้ง" };
        def = { v: LAYOUT_V, looks: { ...((def && def.looks) || {}), ...own.looks } }; // แบบที่แอดมินไม่ได้จัด ใช้ของเดิม
        console.log(`[${RES}] default layout set from the admin menu by ${nameOf(actor)}`);
      }
      const lock = typeof patch.lockLayout === "boolean" ? patch.lockLayout : config.lockLayout;
      const layoutChanged = def !== config.defLayout || lock !== config.lockLayout;
      // v2.3.0 พิกัดจุดโรงพยาบาลรับจากหน้าเว็บไม่ได้ · เมนูแอดมินล้างได้ (hospital: null)
      // v3.18.0 ปุ่ม "ใช้จุดที่ฉันยืน" (hospitalFrom: "me") · actor = แอดมินที่กด
      const sp = { ...(patch.starve || {}) };
      let point = sp.hospital === null ? null : config.starve.hospital;
      if (sp.hospitalFrom === "me") {
        const at = actor ? standPoint(actor) : { err: "ไม่รู้ว่าใครกด" };
        if (at.err) return { ok: false, error: at.err };
        point = at;
        console.log(`[${RES}] hospital set from the admin menu by ${nameOf(actor)} at ${Math.round(at.x)}, ${Math.round(at.y)}, ${Math.round(at.z)}`);
      }
      delete sp.hospitalFrom; sp.hospital = point;
      const next = cleanConfig({ mana: merge(config.mana, patch.mana), hud: merge(config.hud, patch.hud), starve: { ...config.starve, ...sp }, regen: { ...config.regen, ...(patch.regen || {}) }, knownSpells: config.knownSpells, defLayout: def, lockLayout: lock });
      config = next;
      const err = saveConfigNow();
      for (const p of all()) {
        const r = rec(p); updateBlock(r); pushConf(p); pushState(p, true); if (layoutChanged) pushLayout(p);
        if (!config.starve.on && starving.has(p.id)) starving.delete(p.id); // ปิดระบบ: คืนการฟื้นเลือด
        if (!r.down && !starving.has(p.id)) { recoveryOn.delete(p.id); setRecovery(p, nativeRegen()); } // v2.7.0 เปลี่ยนโหมดฟื้นเลือด
      }
      if (err) return { ok: false, error: "บันทึกไฟล์ไม่ได้: " + err }; // ค่าใช้ได้จนถึง restart แต่ต้องแจ้งแอดมิน
      return { ok: true };
    } catch (e) { console.error(`[${RES}] setConfig failed: ${e && e.message}`); return { ok: false, error: e && e.message }; }
  },
  // v3.18.0 ปุ่ม "จัดวาง" ในเมนูแอดมิน: เปิดโหมดลาก แล้วแบบที่กด เสร็จ ใช้กับทุกคน
  editForAll(p) { layoutForAll.add(p.id); send(p, "sxhud:edit", { on: true }); return true; },
  // v3.18.0 มานารายคาถา (หน้าสกิลของ Portkey_Skills) · ชื่อสั้นเช่น "accio" · null = ใช้ค่ากลาง
  spellCosts() { const o = {}; for (const [k, v] of Object.entries(config.mana.costs)) o[castKey(k) || k] = v; return { central: config.mana.defaultCost, costs: o }; },
  setSpellCosts(patch) {
    const set = new Map(Object.entries(patch || {}).map(([k, v]) => [castKey(k), v])), costs = {};
    for (const [k, v] of Object.entries(config.mana.costs)) if (!set.has(castKey(k))) costs[k] = v;
    for (const [k, v] of set) if (k && v !== null && Number.isFinite(Number(v)) && Number(v) >= 0) costs[k] = Number(v);
    config = cleanConfig({ ...config, mana: { ...config.mana, costs } });
    const err = saveConfigNow();
    return err ? { ok: false, error: "บันทึกไฟล์ไม่ได้: " + err } : { ok: true };
  },
  // v3.1.0 ปุ่ม "ฟัง" ในเมนูแอดมิน: เล่นให้คนที่กดได้ยินคนเดียว ด้วยความดังที่ตั้งไว้
  previewSound(p, set) { if (!SND_SETS.includes(set)) return false; send(p, "sxhud:sound", { set }); return true; },
  // v3.2.0 โหมดมืดของตัวละคร · ส่งแจ้งเตือนกลางจากเซิร์ฟ (d = {res, text, ok} หรือ {res, ev, d})
  getDark: (p) => isDark(p), darkChosen: (p) => typeof rec(p).dark === "boolean", cleanRuns: (st, len) => core.cleanRuns(st, len), setDark: (p, on) => setDark(p, on === true),
  // v3.6.0 รี / ปิดเซิร์ฟ: ริบบิ้น ธงแดง นับถอยหลัง ด้วยข้อความที่แอดมินตั้ง (Portkey_Status เรียก) · restartText = ข้อความล้วนสำหรับแชทและ Discord
  restart: (p, kind, d) => notes.restart(p, kind, d), restartText: (id, vars) => notes.rsText(id, vars),
  note(p, d) { if (!d || typeof d !== "object") return false; send(p, "sxhud:note", d); return true; },
  getMana: (p) => rec(p).mana,
  setMana(p, n) { const r = rec(p); r.mana = num(n, 0, r.max, r.mana); updateBlock(r); save("players"); pushState(p); return r.mana; },
  /** v3.10.0 ไม่หักมานาตอนร่ายเวทช่วง ms มิลลิวินาทีจากนี้ (Portkey_Bag เรียกตอนใช้ไอเท็ม) */
  skipCast(p, ms, why) { skipCast(p, ms, why); },
  addMana(p, n) { const r = rec(p); r.mana = num(r.mana + Number(n || 0), 0, r.max, r.mana); updateBlock(r); save("players"); pushState(p); return r.mana; },
  take(p, n) { const r = rec(p); n = Number(n) || 0; if (r.mana < n) return false; r.mana -= n; updateBlock(r); save("players"); pushState(p); return true; },
  // v2.5.0 ให้กระเป๋าสั่งอัปเดต HUD ทันที (ช่องลัดเปลี่ยน / เพิ่งกดใช้) ไม่ต้องรอรอบ 1 วินาที
  refresh(p) { try { pushState(p); } catch (e) { console.error(`[${RES}] refresh failed: ${e && e.message}`); } return true; },
  refill(p) { const r = rec(p); r.mana = r.max; updateBlock(r); save("players"); pushState(p); return true; },
  // v2.3.0 ให้แอดมินปลุกคนที่ล้มจากความหิว (ฟื้นทันที ที่โรงพยาบาล)
  wake(p, opts) { const r = rec(p), ar = arriving.get(p.id); if (ar) { ar.finish(); return true; } if (!r.down) return false; revive(p, r, opts && opts.here ? { here: true } : {}); return true; },
  isDown: (p) => !!rec(p).down || arriving.has(p.id),
  // v2.8.0 sixski-dungeon เรียกเมื่อแก้ตารางเลือด / มานา: ตัดมานาที่เกินค่าเต็มใหม่ แล้วส่ง HUD ให้ทุกคนทันที
  refreshMana() {
    let n = 0;
    for (const p of all()) { try { const r = rec(p); updateBlock(r); pushState(p, true); n++; } catch (e) { console.error(`[${RES}] refreshMana failed for ${nameOf(p)}: ${e && e.message}`); } }
    save("players");
    return n;
  },
};
try { Exports.register("api", hudApi); } catch (e) { console.error(`[${RES}] register api failed: ${e && e.message}`); }

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
Events.on("playerDisconnected", (p) => { layoutForAll.delete(p && p.id); const ar = arriving.get(p.id); if (ar) { clearTimeout(ar.timer); arriving.delete(p.id); rec(p).down = { leftMs: 1000 }; save("players"); } /* ออกกลางทาง = เข้าใหม่แล้วไปห้องพยาบาลต่อ */ notes.forgetPlayer(p.id); lastSent.delete(p.id); skipUntil.delete(p.id); recent.delete(p.id); hpMissSince.delete(p.id); starving.delete(p.id); grace.delete(p.id); recoveryOn.delete(p.id); lastHp.delete(p.id); lastHitAt.delete(p.id); regenPart.delete(p.id); wakeAfterRespawn.delete(p.id); ownSet.delete(p.id); if (rec(p).down) save("players"); });
Events.on("resourceStart", (name) => { if (apis[name] !== undefined) apis[name] = null; if (name === "sixski-admin") setTimeout(() => { notes.register(); fprompt.registerPage(); fontPage.register(); }, 1000); });
Events.on("resourceStop", (name) => {
  if (name !== RES) { if (apis[name]) apis[name] = null; fprompt.unregisterRes(name); return; }
  clearInterval(tickTimer); clearInterval(sndTimer); clearTimeout(sndFirst);
  saveAllNow(); notes.saveNow(); notes.unregister(); fprompt.saveNow(); fprompt.unregisterPage(); fontPage.unregister();
});
for (const p of all()) { pushConf(p); pushLayout(p); notes.push(p); pushDark(p); pushState(p, true); }
if (!notes.register()) setTimeout(() => notes.register(), 5000);
if (!fprompt.registerPage()) setTimeout(() => fprompt.registerPage(), 5000);
if (!fontPage.register()) setTimeout(() => fontPage.register(), 5000);
console.log(`[${RES}] v${VERSION} ready`);
