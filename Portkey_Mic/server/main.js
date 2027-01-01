// =====================================================================
// Portkey_Mic (ฝั่งเซิร์ฟเวอร์)  v1.13.0
// v1.12.1 ความดังเริ่มต้นของทุกคน 2 → 4 เท่า (ดังสุดที่เกมให้) · ย้ายค่าเดิมครั้งเดียว: เซิร์ฟ 2 → 4 · ล้าง /micvol ที่ตั้งเองไว้
// v1.13.1 /miccheck บอกความดังที่เซิร์ฟตั้ง เทียบกับที่เกมใช้อยู่จริง + จำนวนครั้งที่โดนทับแล้วตั้งกลับ
// v1.11.0 ความดังเสียงคนอื่น (Voice.setVolume 1–4 เท่า): ค่าเริ่มต้นทั้งเซิร์ฟ 2 เท่า (เมนูไมค์) · /micvol <1-4> จำกับตัวละคร
// v1.10.0 ขอบวงชัด (ฝั่งเครื่องผู้เล่น) · ค่าเริ่มต้นความเข้มม่าน 150% · /miccheck บอกระดับพื้น + รุ่นของเครื่อง
// v1.9.0 ม่านควันนุ่ม หนาขึ้น ชิดขึ้น (ฝั่งเครื่องผู้เล่น/หน้าจอ)
// v1.8.0 "ม่านควันนุ่ม (แบบตัวอย่าง)" เป็นค่าเริ่มต้น: เครื่องผู้เล่นวาดควันเบลอบนจอตรงขอบวง
// v1.7.0 ควันจริงของเกม (สีขาว) กลับเป็นค่าเริ่มต้น · เครื่องแอดมินส่งรายชื่อเอฟเฟกต์ให้เซิร์ฟ · /miccheck บอกวางควันได้กี่จุด
// v1.6.0 แบบใหม่ "ม่านควันสีตามวง" เป็นค่าเริ่มต้น (ริ้วโปร่งแสงสีตามเส้นวง) · ปรับความสูงม่าน / ความเข้มม่านในเมนู
// v1.5.0 ควันแยกตามระยะ 3 ช่อง (กระซิบ / ปกติ / ตะโกน) ให้สีใกล้เส้นวง · แบบอัตโนมัติเลี่ยงควันดำ
// v1.4.0 ปุ่มเปลี่ยนระยะเป็น [ (ไทย = บ) · ควันรอบขอบวงไมค์ (เห็นคนเดียว) · เมนู Home › ไมค์ ตั้งเส้นวง / สี / แบบควัน / ควันในเกม + ปุ่มลองดู
// v1.3.0 ย้าย/ย่อขยายไอคอนไมค์: /micedit (ลาก + แถบขนาด 50–200%) · /micreset · /micsetdefault (แอดมิน) จำกับตัวละคร
// v1.1.0 ระยะเริ่มต้นใหม่ กระซิบ 1.5 / ปกติ 10 / ตะโกน 20 ม. (เซิร์ฟที่ยังใช้ค่าเริ่มต้นเดิม 1.5 / 15 / 40 เปลี่ยนให้เอง)
// 🎙 ไมค์ = แชทเสียงในตัวของ ArcaneMP (กด V ค้างเพื่อพูด) + สิ่งที่ resource นี้เพิ่ม:
// - ระยะเสียง 3 โหมด กระซิบ / ปกติ / ตะโกน (เริ่มต้น 1.5 / 10 / 20 เมตร) แอดมินตั้งได้ในเมนู Home › ไมค์
// - ผู้เล่นกด [ (ไทย = บ) เปลี่ยนโหมด (ฝั่งผู้เล่น) เซิร์ฟจำโหมดไว้กับตัวละคร ออกแล้วเข้าใหม่ไม่หาย
// - ใบ้ผู้เล่น (ไม่มีใครได้ยิน) ผูกกับตัวละคร เข้าใหม่ก็ยังโดนอยู่ จนกว่าแอดมินจะเลิกใบ้
// - บอกทุกคนว่าใครกำลังพูด (ป้าย "(speaking)" เหนือหัว ทำฝั่งผู้เล่น)
// - /miccheck เช็กไมค์ของตัวเอง · console: pkmic
// ข้อมูลผูกกับตัวละคร (เลขตัวละครของ Foundations) ไม่ใช้ player id
// หน่วยระยะของเกม: คู่มือบอกเป็นเซนติเมตร (25 ม. = 2500) แต่หน้าอ้างอิงบอก 25
//   จึงอ่าน Voice.getRange() ตอนเปิด ถ้า >= 200 ถือว่าเป็นเซนติเมตร ไม่งั้นเป็นเมตร (/miccheck บอกว่าใช้หน่วยไหน)
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Mic";
const VERSION = "1.13.1";
const HOST = "sixski-admin";
const PAGE_ID = "mic";
const PERM = "manage";
const TIERS = ["whisper", "normal", "shout"];
const TIER_TH = ["กระซิบ", "ปกติ", "ตะโกน"];
const DEFAULTS = { whisper: 1.5, normal: 10, shout: 20 };
const OLD_DEFAULTS = [{ whisper: 1.5, normal: 15, shout: 40 }];   // ค่าเริ่มต้นของเวอร์ชันก่อน (ยังไม่มีใครตั้งเอง = เปลี่ยนเป็นค่าใหม่)
const LIMITS = { whisper: [0.5, 10], normal: [5, 60], shout: [10, 120] };   // เมตร
// v1.11.0 ความดังเสียงคนอื่นที่เราได้ยิน (เกมรับ 1 = ปกติ ถึง 4 = ดังสุด)
const VOL_DEFAULT = 4, VOL_MIN = 1, VOL_MAX = 4;   // v1.12.1 เริ่มต้น 4 เท่า (เดิม 2)
/** ตัวเลขความดัง → 1–4 ปัดทีละ 0.1 · ไม่ใช่ตัวเลข = null */
function cleanVol(v) { const n = Number(v); if (v === null || v === "" || !Number.isFinite(n)) return null; return Math.round(Math.min(VOL_MAX, Math.max(VOL_MIN, n)) * 10) / 10; }

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
const getApi = (res, name = "api") => { try { return Exports.get(res, name) || null; } catch { return null; } };
function admin() { const a = getApi(HOST); return a && typeof a.registerPage === "function" ? a : null; }
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = admin(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = admin(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
const can = (player, perm) => { try { const a = admin(); return !!(a && a.can(player, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, actor, target, detail) => { try { admin() && admin().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } };
const refreshPage = () => { try { admin() && admin().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
const sidOf = (p) => { try { const a = admin(); if (a && typeof a.sidOf === "function") return a.sidOf(p); } catch { /* ไม่มี */ } return p ? p.id : 0; };
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "🎙 ไมค์", color: 0x9be37aff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
function onlinePlayers() {
  try { const all = PlayerManager.getAll(); return all ? [...all].filter(Boolean) : []; } catch { return []; }
}
const hasVoice = () => typeof Voice === "object" && Voice !== null && typeof Voice.setTierRange === "function";
function voiceCall(fn, ...args) {
  try { if (typeof Voice === "object" && Voice && typeof Voice[fn] === "function") return Voice[fn](...args); }
  catch (e) { console.warn(`[${RES}] Voice.${fn} failed: ${e && e.message}`); }
  return undefined;
}

// ---------------------------------------------------------------------
// ที่เก็บไฟล์ (data/Portkey_Mic/)
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const DATA_DIR = process.env.PKMIC_DATA_DIR || path.join(path.resolve(RES_DIR, "..", ".."), "data", RES);

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}
const stores = {};
function store(name, fallback) {
  const file = path.join(DATA_DIR, name + ".json");
  if (!fs.existsSync(file)) { try { writeJson(file, fallback); } catch (e) { console.warn(`[${RES}] create ${name} failed: ${e.message}`); } }
  const data = readJson(file, fallback);
  stores[name] = { file, data: data && typeof data === "object" ? data : fallback, timer: null };
  return stores[name].data;
}
function save(name) {
  const s = stores[name];
  if (!s || s.timer) return;
  s.timer = setTimeout(() => { s.timer = null; try { writeJson(s.file, s.data); } catch (e) { console.warn(`[${RES}] save ${name} failed: ${e.message}`); } }, 1000);
}
function flushAll() {
  for (const s of Object.values(stores)) {
    if (s.timer) { clearTimeout(s.timer); s.timer = null; }
    try { writeJson(s.file, s.data); } catch { /* ไม่เป็นไร */ }
  }
}

const round1 = (n) => Math.round(n * 10) / 10;
/** ตรวจค่าระยะ (เมตร) คืน { ok, value } หรือ { ok:false, msg } */
function cleanRanges(input) {
  const out = {};
  for (const k of TIERS) {
    const n = Number(input && input[k]);
    const [lo, hi] = LIMITS[k];
    if (!Number.isFinite(n) || n < lo || n > hi) return { ok: false, msg: `ระยะ${TIER_TH[TIERS.indexOf(k)]}ต้องอยู่ระหว่าง ${lo}–${hi} เมตร` };
    out[k] = round1(n);
  }
  if (!(out.whisper <= out.normal && out.normal <= out.shout)) return { ok: false, msg: "ระยะต้องเรียง กระซิบ ≤ ปกติ ≤ ตะโกน" };
  return { ok: true, value: out };
}
const SCALE_MIN = 0.5, SCALE_MAX = 2;
/** ตำแหน่ง/ขนาดไอคอน { x, y = มุมซ้ายบน เป็นสัดส่วนของจอ 0–1, s = ขนาด 0.5–2 } · ผิด = null (ใช้ตำแหน่งเริ่มต้น) */
function cleanLayout(d) {
  if (!d || typeof d !== "object") return null;
  const x = Number(d.x), y = Number(d.y), s = Number(d.s);
  if (![x, y, s].every(Number.isFinite)) return null;
  if (x < 0 || x > 1 || y < 0 || y > 1 || s < SCALE_MIN || s > SCALE_MAX) return null;
  const r3 = (n) => Math.round(n * 1000) / 1000;
  return { x: r3(x), y: r3(y), s: Math.round(s * 100) / 100 };
}
// ---------------------------------------------------------------------
// v1.4.0 หน้าตาวงไมค์ + ควัน (ตั้งในเมนูแอดมิน ใช้กับทุกคน)
// ---------------------------------------------------------------------
const SMOKE_STYLES = [
  ["soft", "ม่านควันนุ่ม (แบบตัวอย่าง)"], ["veil", "ม่านควันสีตามวง (เส้น)"], ["none", "ไม่มีควัน"], ["curtain", "ม่านควันบางสูง (ควันของเกม)"], ["mist", "หมอกบางเรี่ยพื้น"], ["puff", "ควันฟุ้งเป็นก้อน"], ["wisp", "ควันเส้นลอยขึ้น"],
  ["swirl", "ควันหมุนวนรอบวง"], ["dark", "ควันดำ"], ["spark", "หมอก + ประกายเวทมนตร์"], ["wave", "คลื่นควันกระจายออก"],
];
// fxs = ควันในเกมของแต่ละระยะ [กระซิบ, ปกติ, ตะโกน] · "" = อัตโนมัติ (หาควันสีใกล้เส้นวง)
const LOOK_DEFAULTS = { line: true, alpha: 0.25, seconds: 3, color: "tier", smoke: "soft", fxs: ["", "", ""], size: 1.5, lift: 0, height: 1.8, strength: 1.5 };
const LOOK_LIMITS = { alpha: [0.05, 0.8], seconds: [1, 10], size: [0.3, 2.5], lift: [-200, 200], height: [0.3, 4], strength: [0.1, 1.5] };
const isFxPath = (v) => typeof v === "string" && v.length <= 200 && /^\/Game\/[A-Za-z0-9_\/.-]+$/.test(v);
/** ตรวจค่าหน้าตาวง/ควัน · ค่าที่ผิดใช้ค่าเดิม (base) */
function cleanLook(d, base) {
  const b = { ...LOOK_DEFAULTS, ...(base || {}) }, o = d && typeof d === "object" ? d : {};
  const num = (k, step) => { const n = Number(o[k]); const [lo, hi] = LOOK_LIMITS[k]; return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n / step) * step)) : b[k]; };
  const r = (n, d2) => Math.round(n * 10 ** d2) / 10 ** d2;
  return {
    line: o.line === undefined ? !!b.line : !!o.line,
    alpha: r(num("alpha", 0.05), 2),
    seconds: r(num("seconds", 0.5), 1),
    color: o.color === "grey" || o.color === "tier" ? o.color : (b.color === "grey" ? "grey" : "tier"),
    smoke: SMOKE_STYLES.some(([k]) => k === o.smoke) ? o.smoke : (SMOKE_STYLES.some(([k]) => k === b.smoke) ? b.smoke : LOOK_DEFAULTS.smoke),
    fxs: [0, 1, 2].map((i) => {
      const v = Array.isArray(o.fxs) ? o.fxs[i] : o.fx;   // v1.4.0 มีช่องเดียว (fx) = ใช้กับทุกระยะ
      if (v === "") return "";
      if (isFxPath(v)) return v;
      const old = Array.isArray(b.fxs) ? b.fxs[i] : b.fx;
      return isFxPath(old) ? old : "";
    }),
    size: r(num("size", 0.1), 1),
    lift: Math.round(num("lift", 5)),
    height: r(num("height", 0.1), 1),
    strength: r(num("strength", 0.05), 2),
  };
}
const config = store("config", { ...DEFAULTS });
{
  const c = cleanRanges(config);
  const old = OLD_DEFAULTS.some((o) => TIERS.every((k) => Number(config[k]) === o[k]));
  if (!c.ok || old) { for (const k of TIERS) config[k] = DEFAULTS[k]; save("config"); }
}
// เสียงของแต่ละตัวละคร { "c<เลขตัวละคร>": { name, tier, muted, mutedBy, at } }
const players = store("players", {});
const ranges = () => ({ whisper: config.whisper, normal: config.normal, shout: config.shout });
if (config.layout !== undefined && config.layout !== null && !cleanLayout(config.layout)) { config.layout = null; save("config"); }
// v1.7.0 ม่านรูปทรง (veil) ดูเป็นแท่งแข็ง ไม่ใช่ควัน → กลับไปใช้ควันจริงของเกม (สีขาว) ครั้งเดียว
// ความสูง −85 ทำควันจมพื้น (ตำแหน่งตัวละครอยู่ที่เท้า) → 0 · ขนาด 1 → 1.5 ให้เห็นชัดขึ้น
// v1.10.0 ค่าเริ่มต้นตามตัวอย่าง: ความเข้มม่าน 0.8 → 1.5 · ความหนาริ้วต่ำกว่า ×1 (ควันแทบมองไม่เห็น) → ×1.5 · ครั้งเดียว
function migrate110() {
  if (config.smokeV110) return;
  const l = config.look && typeof config.look === "object" ? config.look : null;
  if (l && Number(l.strength) === 0.8) l.strength = 1.5;
  if (l && Number.isFinite(Number(l.size)) && Number(l.size) < 1) l.size = 1.5;
  config.smokeV110 = true; save("config");
}
if (!config.smokeV17) {
  const l = config.look && typeof config.look === "object" ? config.look : null;
  if (l) { if (l.smoke === "veil") l.smoke = "curtain"; if (Number(l.lift) === -85) l.lift = 0; if (Number(l.size) === 1) l.size = 1.5; }
  config.smokeV17 = true; save("config");
}
// v1.8.0 ม่านควันนุ่ม (แบบตัวอย่าง) เป็นค่าเริ่มต้น: เซิร์ฟที่ยังใช้ค่าเริ่มต้นเดิม (ม่านควันของเกม) เปลี่ยนให้ครั้งเดียว
if (!config.smokeV18) {
  const l = config.look && typeof config.look === "object" ? config.look : null;
  if (l && (l.smoke === "curtain" || l.smoke === "veil")) l.smoke = "soft";
  if (l && Number(l.lift) === -155) l.lift = 0;
  config.smokeV18 = true; save("config");
}
migrate110();
if (cleanVol(config.volume) === null) { config.volume = VOL_DEFAULT; save("config"); }
// v1.12.1 ทุกคนเริ่มที่ 4 เท่าเท่ากัน ไม่ต้องตั้งเอง: เซิร์ฟที่ยังเป็นค่าเดิม (2) → 4 · ล้าง /micvol ที่ตั้งไว้ · ครั้งเดียว
if (!config.volV121) {
  if (Number(config.volume) === 2) config.volume = VOL_DEFAULT;
  let n = 0;
  for (const r of Object.values(players)) if (r && r.vol !== undefined) { delete r.vol; n++; }
  if (n) save("players");
  config.volV121 = true; save("config");
}
{ const l = cleanLook(config.look); if (JSON.stringify(l) !== JSON.stringify(config.look)) { config.look = l; save("config"); } }
const look = () => cleanLook(config.look);

// ---------------------------------------------------------------------
// หน่วยระยะของเกม + ตั้งระยะ 3 โหมด
// ---------------------------------------------------------------------
let unit = 100;          // 100 = เกมใช้เซนติเมตร · 1 = เกมใช้เมตร
let unitRaw = null;      // ค่าที่อ่านได้ตอนเปิด (ไว้โชว์ใน /miccheck)
function detectUnit() {
  const raw = Number(voiceCall("getRange"));
  unitRaw = Number.isFinite(raw) ? raw : null;
  unit = unitRaw === null || unitRaw >= 200 ? 100 : 1;
  return unit;
}
function applyRanges() {
  if (!hasVoice()) return false;
  voiceCall("setRange", config.normal * unit);
  voiceCall("setTierRange", 0, config.whisper * unit);
  voiceCall("setTierRange", 1, config.normal * unit);
  voiceCall("setTierRange", 2, config.shout * unit);
  return true;
}

// ---------------------------------------------------------------------
// ตัวละคร: ผูกโหมด/ใบ้ กับเลขตัวละครของ Foundations (ไม่เปลี่ยนเมื่อออกแล้วเข้าใหม่)
// ---------------------------------------------------------------------
const charId = new Map();     // player.id -> เลขตัวละคร
const charName = new Map();   // player.id -> ชื่อตัวละคร
const talking = new Set();    // player.id ที่กำลังพูด
const mutedByUs = new Set();  // player.id ที่ resource นี้สั่งใบ้ไว้ (ปลดตอนปิด resource)
function characterIdOf(player) {
  if (!player) return null;
  const c = charId.get(player.id);
  if (c) return c;
  try {
    const core = Imports.get("hmp-core");
    const ch = core && core.characters && core.characters.active(player);
    if (ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "") return String(ch.id);
  } catch { /* ยังไม่มี */ }
  return null;
}
function keyOf(player) { const cid = characterIdOf(player); return cid ? `c${cid}` : null; }
function nameOf(player) {
  const c = player && charName.get(player.id);
  if (c) return c;
  const k = keyOf(player), r = k ? players[k] : null;
  if (r && r.name) return r.name;
  try { return String(player.nickname || player.name || ""); } catch { return ""; }
}
function recOf(player, create) {
  const k = keyOf(player);
  if (!k) return null;
  let r = players[k];
  if (!r && create) { r = players[k] = { name: nameOf(player), tier: 1, muted: false, at: Date.now() }; save("players"); }
  // อัปเดตชื่อเฉพาะชื่อตัวละครจริง (ไม่เอาชื่อเล่นบัญชีมาทับ)
  if (r) { const n = charName.get(player.id); if (n && r.name !== n) { r.name = n; save("players"); } }
  return r || null;
}
const playerByKey = (k) => onlinePlayers().find((p) => keyOf(p) === k) || null;
const tierOf = (player) => {
  const t = Number(voiceCall("getPlayerTier", player));
  if (t === 0 || t === 1 || t === 2) return t;
  const r = recOf(player, false);
  return r && [0, 1, 2].includes(r.tier) ? r.tier : 1;
};
const isMuted = (player) => { const r = recOf(player, false); return !!(r && r.muted); };

/** ตำแหน่งไอคอนของผู้เล่น: ที่จัดเอง > ค่าเริ่มต้นที่แอดมินตั้ง > null (มุมขวาล่าง) */
function layoutOf(player) {
  const r = recOf(player, false);
  return (r && cleanLayout(r.layout)) || cleanLayout(config.layout) || null;
}
/** ส่งสถานะไมค์ให้ผู้เล่น (ring = ให้วาดวงระยะ) */
/** ความดังของตัวละครนี้: ที่ตั้งเองด้วย /micvol ก่อน · ไม่ได้ตั้ง = ค่าเริ่มต้นของเซิร์ฟ */
function volOf(player) { const r = recOf(player, false); const own = r ? cleanVol(r.vol) : null; return own === null ? cleanVol(config.volume) || VOL_DEFAULT : own; }
function pushState(player, ring) {
  send(player, "pkmic:state", { tier: tierOf(player), ranges: ranges(), muted: isMuted(player), ring: !!ring, layout: layoutOf(player), look: look(), volume: volOf(player), version: VERSION });
}
/** ใช้ค่าที่จำไว้กับตัวละครนี้ (โหมด + ใบ้) */
function applyPlayer(player) {
  if (!player) return;
  const r = recOf(player, false);
  if (r && [0, 1, 2].includes(r.tier)) voiceCall("setPlayerTier", player, r.tier);
  const m = !!(r && r.muted);
  if (m) { voiceCall("setPlayerMuted", player, true); mutedByUs.add(player.id); }
  else if (mutedByUs.has(player.id)) { voiceCall("setPlayerMuted", player, false); mutedByUs.delete(player.id); }
  pushState(player, false);
}

// ---------------------------------------------------------------------
// เหตุการณ์เสียงจากเกม
// ---------------------------------------------------------------------
function broadcastTalk(player, on) {
  for (const p of onlinePlayers()) if (p !== player && p.id !== player.id) send(p, "pkmic:talk", { id: player.id, on: !!on });
}
function onTierChange(player, tier) {
  if (!player) return;
  const t = Number(tier);
  if (![0, 1, 2].includes(t)) return;
  const r = recOf(player, true);
  if (r && r.tier !== t) { r.tier = t; r.at = Date.now(); save("players"); }
  pushState(player, true);
  refreshPage();
}
function onVoiceStart(player) {
  if (!player || talking.has(player.id)) return;
  talking.add(player.id);
  broadcastTalk(player, true);
  send(player, "pkmic:self", { on: true });
}
function onVoiceStop(player) {
  if (!player || !talking.has(player.id)) return;
  talking.delete(player.id);
  broadcastTalk(player, false);
  send(player, "pkmic:self", { on: false });
}
Events.on("playerVoiceTierChange", onTierChange);
Events.on("playerVoiceStart", onVoiceStart);
Events.on("playerVoiceStop", onVoiceStop);

// ผู้เล่นฝั่งเกมขอค่าตอนโหลดเสร็จ / ส่งผล /miccheck กลับมา
const lastHello = new Map();
Events.onClient("pkmic:hello", (player) => {
  if (!player) return;
  const now = Date.now();
  if (now - (lastHello.get(player.id) || 0) < 1000) return;
  lastHello.set(player.id, now);
  applyPlayer(player);
  if (needFx() && can(player, PERM)) send(player, "pkmic:needfx", {});
  // บอกคนที่เพิ่งเข้าว่าใครกำลังพูดอยู่
  for (const id of talking) if (id !== player.id) send(player, "pkmic:talk", { id, on: true });
});
const pendingCheck = new Map();   // player.id -> เวลาที่สั่ง /miccheck
Events.onClient("pkmic:report", (player, raw) => {
  if (!player || !pendingCheck.has(player.id)) return;
  pendingCheck.delete(player.id);
  let d = raw;
  if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { d = null; } }
  for (const l of clientLines(d)) say(player, l);
});

// ---------------------------------------------------------------------
// เข้าเกม / ออก
// ---------------------------------------------------------------------
function playerOf(x) { return x && typeof x === "object" ? (x.player || (x.session && x.session.player) || null) : null; }
function nameFromCharacter(ch) {
  if (!ch || typeof ch !== "object") return "";
  const full = [ch.firstName || ch.firstname || ch.first_name, ch.lastName || ch.lastname || ch.last_name].filter(Boolean).join(" ");
  return String(full || ch.name || ch.fullName || ch.displayName || "").trim().slice(0, 60);
}
function onCharacterLoaded(payload) {
  const player = playerOf(payload);
  if (!player) return;
  const ch = payload && payload.character;
  if (ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "") charId.set(player.id, String(ch.id));
  const n = nameFromCharacter(ch);
  if (n) charName.set(player.id, n);
  setTimeout(() => { applyPlayer(player); refreshPage(); }, 1500);
}
Events.on("hmp:character:loaded", onCharacterLoaded);
Events.on("playerConnect", (player) => { setTimeout(() => { if (player && player.connected !== false) applyPlayer(player); }, 8000); });
Events.on("playerDisconnect", (player) => {
  if (!player) return;
  if (talking.has(player.id)) { talking.delete(player.id); broadcastTalk(player, false); }
  charId.delete(player.id); charName.delete(player.id); mutedByUs.delete(player.id);
  pendingCheck.delete(player.id); lastHello.delete(player.id); lastLayout.delete(player.id);
  refreshPage();
});

// ---------------------------------------------------------------------
// ใบ้ / เลิกใบ้ (ผูกกับตัวละคร)
// ---------------------------------------------------------------------
function setMutedKey(k, on, by) {
  k = String(k || "");
  if (!/^c./.test(k)) return { ok: false, msg: "ไม่พบตัวละครนี้" };
  const pl = playerByKey(k);
  let r = players[k];
  if (!r) { if (!pl) return { ok: false, msg: "ไม่พบตัวละครนี้" }; r = recOf(pl, true); }
  on = !!on;
  r.muted = on; r.mutedBy = on ? (by ? nameOf(by) : "") : ""; r.at = Date.now();
  save("players");
  if (pl) {
    voiceCall("setPlayerMuted", pl, on);
    if (on) mutedByUs.add(pl.id); else mutedByUs.delete(pl.id);
    pushState(pl, false);
  }
  log("mic", by || null, pl, { name: r.name, mute: on ? "ใบ้" : "เลิกใบ้" });
  refreshPage();
  return { ok: true, msg: `${on ? "🔇 ใบ้" : "🔊 เลิกใบ้"} ${r.name || "ผู้เล่น"} แล้ว` };
}
function setRanges(input, by) {
  const c = cleanRanges(input);
  if (!c.ok) return c;
  Object.assign(config, c.value);
  save("config");
  applyRanges();
  for (const p of onlinePlayers()) pushState(p, false);
  log("mic", by || null, null, { ranges: `${config.whisper} / ${config.normal} / ${config.shout} ม.` });
  refreshPage();
  return { ok: true, msg: `🎙 ตั้งระยะแล้ว: กระซิบ ${config.whisper} ม. · ปกติ ${config.normal} ม. · ตะโกน ${config.shout} ม.` };
}

// ---------------------------------------------------------------------
// หน้า "ไมค์" ในเมนู Home (sixski-admin)
// ---------------------------------------------------------------------
const PERMS = [[PERM, "ตั้งระยะไมค์ / หน้าตาวงไมค์ / ใบ้ผู้เล่น"]];
function pageState() {
  const online = onlinePlayers().map((p) => {
    const k = keyOf(p);
    return { key: k || "", sid: sidOf(p), name: nameOf(p), sub: subOf(p), tier: tierOf(p), muted: isMuted(p), talking: talking.has(p.id), loaded: !!k };
  }).sort((a, b) => Number(a.sid) - Number(b.sid));
  const onKeys = new Set(online.map((o) => o.key));
  const offMuted = Object.entries(players).filter(([k, r]) => r && r.muted && !onKeys.has(k))
    .map(([k, r]) => ({ key: k, name: r.name || k, sub: subOf(k), mutedBy: r.mutedBy || "" }));
  return { ranges: ranges(), limits: LIMITS, defaults: DEFAULTS, online, offMuted, voice: hasVoice(),
    volume: cleanVol(config.volume) || VOL_DEFAULT, volLimits: [VOL_MIN, VOL_MAX], volDefault: VOL_DEFAULT,
    volOwn: Object.values(players).filter((r) => r && cleanVol(r.vol) !== null).length,
    look: look(), lookDefaults: LOOK_DEFAULTS, lookLimits: LOOK_LIMITS, styles: SMOKE_STYLES, fx: fxCatalog() };
}
// ---------------------------------------------------------------------
// v1.4.0 รายการเอฟเฟกต์ของเกม (Fx.catalog) ให้แอดมินเลือก · หมวดควันขึ้นก่อน
// ---------------------------------------------------------------------
const FX_LIST_MAX = 600;   // รายชื่อเอฟเฟกต์จากเครื่องแอดมินไม่เกินนี้
const FX_CATS = ["smoke", "magic", "ambient", "weather", "fire", "water"];
let fxCache = null;
// เซิร์ฟบางเครื่องอ่านคลังเอฟเฟกต์ไม่ได้ → ให้เครื่องแอดมินส่งรายชื่อมาให้ (เก็บไว้ใช้หลัง restart)
const clientFx = store("fxlist", { list: [] });
function cleanFxList(raw) {
  const out = [];
  for (const x of Array.isArray(raw) ? raw : []) {
    if (out.length >= FX_LIST_MAX) break;
    if (!x || typeof x !== "object" || !isFxPath(x.path) || out.some((y) => y.path === x.path)) continue;
    out.push({ cat: String(x.cat || "other").toLowerCase().replace(/[^a-z_]/g, "").slice(0, 20) || "other", name: String(x.name || x.path.split("/").pop().split(".")[0]).slice(0, 60), path: x.path });
  }
  return out;
}
function fxCatalog() {
  if (fxCache) return fxCache;
  const out = [];
  try {
    const raw = typeof Fx === "object" && Fx && typeof Fx.catalog === "function" ? Fx.catalog() : null;
    const push = (cat, x) => {
      if (!x) return;
      const p = typeof x === "string" ? x : x.path || x.asset || "";
      if (!isFxPath(p) || out.some((y) => y.path === p)) return;
      const c = String((typeof x === "object" && (x.category || x.cat)) || cat || "other").toLowerCase();
      out.push({ cat: c, name: String((typeof x === "object" && (x.name || x.label)) || p.split("/").pop().split(".")[0]).slice(0, 60), path: p });
    };
    const walk = (cat, v) => {
      if (Array.isArray(v)) v.forEach((x) => (x && typeof x === "object" && (x.items || x.effects) ? walk(x.category || x.name || cat, x.items || x.effects) : push(cat, x)));
      else if (v && typeof v === "object") { if (v.path) push(cat, v); else for (const [k, x] of Object.entries(v)) walk(k, x); }
    };
    walk("", raw);
  } catch (e) { console.warn(`[${RES}] Fx.catalog failed: ${e && e.message}`); }
  const rank = (c) => { const i = FX_CATS.indexOf(c); return i < 0 ? 99 : i; };
  out.sort((a, b) => rank(a.cat) - rank(b.cat) || a.name.localeCompare(b.name));
  if (out.length) { fxCache = out; return out; }
  const c = cleanFxList(clientFx.list);
  c.sort((a, b) => rank(a.cat) - rank(b.cat) || a.name.localeCompare(b.name));
  return c;
}
const needFx = () => !fxCatalog().length;
Events.onClient("pkmic:fxlist", (player, raw) => {
  if (!player || !can(player, PERM)) return;
  let d = raw;
  if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { d = null; } }
  const list = cleanFxList(d && d.list);
  if (!list.length || list.length <= cleanFxList(clientFx.list).length) return;
  clientFx.list = list; save("fxlist");
  console.log(`[${RES}] got ${list.length} game effects from ${player.name || "admin"}`);
});
// v1.11.0 ความดังเริ่มต้นของทั้งเซิร์ฟ (คนที่ตั้ง /micvol เองไว้ไม่เปลี่ยน)
function setVolume(input, by) {
  const v = cleanVol(input);
  if (v === null) return { ok: false, msg: `ความดังต้องเป็นตัวเลข ${VOL_MIN}–${VOL_MAX}` };
  config.volume = v; save("config");
  for (const p of onlinePlayers()) pushState(p, false);
  log("mic", by || null, null, { volume: `${v} เท่า` });
  refreshPage();
  return { ok: true, msg: `🔊 ความดังเริ่มต้นของทุกคน: ${v} เท่า (คนที่ตั้ง /micvol เองไม่เปลี่ยน)` };
}
function setLook(input, by) {
  const l = cleanLook(input, look());
  config.look = l;
  save("config");
  for (const p of onlinePlayers()) pushState(p, false);
  const st = (SMOKE_STYLES.find(([k]) => k === l.smoke) || [])[1] || l.smoke;
  log("mic", by || null, null, { look: `เส้นวง ${l.line ? "มี" : "ไม่มี"} · สี${l.color === "grey" ? "เทาขาว" : "ตามระยะ"} · ${st} · ควัน ${l.fxs.map((f) => (f ? f.split("/").pop().split(".")[0] : "อัตโนมัติ")).join(" / ")}` });
  refreshPage();
  return { ok: true, msg: `🎙 บันทึกหน้าตาวงไมค์แล้ว: ${st}` };
}
const err = (msg) => ({ error: msg });
const ADMIN = {
  ranges(actor, d) { const r = setRanges(d, actor); return r.ok ? r.msg : err(r.msg); },
  reset(actor) { const r = setRanges(DEFAULTS, actor); return r.ok ? `คืนค่าระยะเริ่มต้นแล้ว (${DEFAULTS.whisper} / ${DEFAULTS.normal} / ${DEFAULTS.shout} ม.)` : err(r.msg); },
  look(actor, d) { return setLook(d, actor).msg; },
  volume(actor, d) { const r = setVolume(d && d.volume, actor); return r.ok ? r.msg : err(r.msg); },
  lookReset(actor) { setLook({ ...LOOK_DEFAULTS }, actor); return "คืนหน้าตาวงไมค์เป็นค่าเริ่มต้นแล้ว (ม่านควันสีตามวง)"; },
  /** ลองดู: ส่งค่าที่ยังไม่บันทึกให้แอดมินคนนี้เห็นวง+ควันในเกม (คนอื่นไม่เห็น) */
  preview(actor, d) {
    const l = cleanLook(d && d.look, look());
    const t = [0, 1, 2].includes(Number(d && d.tier)) ? Number(d.tier) : tierOf(actor);
    send(actor, "pkmic:preview", { look: l, tier: t });
    return "▶ ดูวงไมค์ในเกมได้เลย (ปิดเมนูก่อนจะเห็นชัด)";
  },
  mute(actor, d) {
    const k = String(d.key || "");
    const pl = playerByKey(k);
    if (pl && pl === actor && d.on) return err("ใบ้ตัวเองไม่ได้");
    try { const a = admin(); if (pl && d.on && a && typeof a.outranks === "function" && a.outranks(pl, actor)) return err("ใบ้แอดมินที่ยศสูงกว่าไม่ได้"); } catch { /* ไม่เป็นไร */ }
    const r = setMutedKey(k, !!d.on, actor);
    return r.ok ? r.msg : err(r.msg);
  },
};
let adminOk = false;
function registerWithAdmin(quiet) {
  const a = admin();
  if (!a) { adminOk = false; if (!quiet) console.error(`[${RES}] ${HOST} not found! Start ${HOST} first (admin page off).`); return false; }
  try {
    a.registerPerms(RES, PERMS, "ไมค์");
    adminOk = !!a.registerPage({
      id: PAGE_ID, name: "ไมค์", resource: RES,
      script: `/${RES}/ui/admin-page.js?v=${VERSION}`,
      show: (p) => can(p, PERM),
      state: pageState,
      act(p, type, data) {
        const fn = Object.prototype.hasOwnProperty.call(ADMIN, type) ? ADMIN[type] : null;
        if (!fn) return null;
        if (!can(p, PERM)) return err("คุณไม่มีสิทธิ์ตั้งค่าไมค์");
        return fn(p, data || {});
      },
    });
  } catch (e) { adminOk = false; console.warn(`[${RES}] register admin page failed: ${e && e.message}`); }
  return adminOk;
}

// ---------------------------------------------------------------------
// api ให้ resource อื่น: Exports.get("Portkey_Mic", "api")
// ---------------------------------------------------------------------
const api = {
  version: VERSION,
  /** 0 กระซิบ · 1 ปกติ · 2 ตะโกน */
  tierOf: (player) => tierOf(player),
  isTalking: (player) => !!(player && talking.has(player.id)),
  isMuted: (player) => isMuted(player),
  /** ใบ้ / เลิกใบ้ผู้เล่น (ผูกกับตัวละคร) */
  setMuted: (player, on, by) => { const k = keyOf(player); return k ? setMutedKey(k, on, by).ok : false; },
  ranges: () => ranges(),
};
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] register api failed: ${e && e.message}`); }

// ---------------------------------------------------------------------
// /miccheck : เซิร์ฟบอกส่วนของเซิร์ฟทันที แล้วขอผลจากเครื่องผู้เล่น (ไมค์ / ปุ่ม / แชทเสียงเปิดไหม)
// ---------------------------------------------------------------------
const yn = (v) => (v ? "✅" : "❌");
const fmtUnit = () => (unit === 100 ? "ซม." : "ม.");
function serverLines(p) {
  const t = tierOf(p), k = keyOf(p);
  const lines = [
    `Portkey_Mic v${VERSION} · แชทเสียงของเกม ${yn(hasVoice())} · เมนู Home ${yn(adminOk)} · ตัวละคร ${k ? `เลข ${k.slice(1)}` : "ยังโหลดไม่เสร็จ"}`,
    `โหมดตอนนี้: ${TIER_TH[t]} ${config[TIERS[t]]} ม. · ถูกแอดมินใบ้ ${isMuted(p) ? "🔇 ใช่" : "ไม่"} · เซิร์ฟได้ยินคุณพูดอยู่ ${talking.has(p.id) ? "✅ ใช่" : "ไม่ (กด V ค้างแล้วพิมพ์ /miccheck อีกครั้ง)"}`,
    `ระยะ: กระซิบ ${config.whisper} · ปกติ ${config.normal} · ตะโกน ${config.shout} ม. · เกมตั้งไว้ ${[0, 1, 2].map((i) => { const n = Number(voiceCall("getTierRange", i)); return Number.isFinite(n) ? n : "-"; }).join(" / ")} ${fmtUnit()}`,
  ];
  if (can(p, PERM)) lines.push(`[แอดมิน] หน่วยระยะของเกม: ${unit === 100 ? "เซนติเมตร" : "เมตร"} (อ่านได้ ${unitRaw}) · ใบ้ไว้ ${Object.values(players).filter((r) => r && r.muted).length} ตัวละคร`);
  return lines;
}
function volLine(d) {
  const r1 = (x) => Math.round(Number(x) * 10) / 10;
  const got = Number(d.vol), want = Number(d.volWant), fixes = Math.max(0, Math.round(Number(d.volFixes) || 0));
  const gotTxt = Number.isFinite(got) ? `${r1(got)} เท่า` : "อ่านไม่ได้";
  if (!Number.isFinite(want)) return `ความดังเสียงคนอื่น: ${gotTxt} (ปรับด้วย /micvol 1–4)`;
  const ok = Number.isFinite(got) && Math.abs(got - want) < 0.05;
  return `ความดังเสียงคนอื่น: เซิร์ฟตั้ง ${r1(want)} เท่า · เกมใช้อยู่ ${gotTxt} ${ok ? "✅" : "⚠ ไม่ตรง (เครื่องจะตั้งกลับให้ภายใน 5 วิ)"}`
    + (fixes ? ` · โดนทับแล้วตั้งกลับ ${fixes} ครั้ง (อาจมาจาก Settings › ArcaneMP ของเกม)` : "") + " · ปรับด้วย /micvol 1–4";
}
function clientLines(d) {
  if (!d || typeof d !== "object") return ["เครื่องคุณ: อ่านค่าไมค์ไม่ได้"];
  const s = (v, n = 30) => String(v == null ? "" : v).slice(0, n);
  return [
    `เครื่องคุณ: ไมค์ ${d.hasMic ? "✅ พบ" : "❌ ไม่พบ"} · แชทเสียง ${d.enabled ? "✅ เปิด" : "❌ ปิดอยู่ (Settings › ArcaneMP)"} · โหมดส่งเสียง ${d.mode === "voiceActivity" ? "พูดแล้วส่งเอง" : `กดค้าง ${s(d.ptt || "V", 12).toUpperCase()}`}`,
    `ปุ่มเปลี่ยนระยะ: ${d.ringKey ? s(d.ringKey, 12).toUpperCase() : "❌ ผูกปุ่มไม่ได้"} · ไอคอนไมค์บนจอ ${yn(!!d.view)}`,
    `ควันรอบวง: ${s(d.smoke || "-", 40)}${d.smoke === "soft" ? (d.fxOk === false ? " · ❌ เกมนี้แปลงตำแหน่งบนจอไม่ได้ (ใช้แบบอื่นแทน)" : " · วาดบนจอ ✅") : ""}${d.smoke === "soft" && d.ground ? (d.ground === "trace" ? " · ฐานควันลงพื้น ✅" : " · หาพื้นไม่เจอ ใช้ค่าประมาณ") : ""}${d.cv && d.cv !== VERSION ? ` · ⚠ เครื่องคุณยังใช้ v${s(d.cv, 10)} (ออกเกมแล้วเข้าใหม่)` : ""}${d.smoke === "soft" ? "" : d.fxOk === false ? " · ❌ เปิดเอฟเฟกต์ควันไม่ได้" : d.fxName ? ` · ใช้ ${s(d.fxName, 40)}` : ""}${Number(d.fxTried) > 0 ? ` · วางได้ ${Math.max(0, Math.round(Number(d.fxMade) || 0))}/${Math.round(Number(d.fxTried))} จุด` : ""}${d.fxName && d.fxOk == null && !(Number(d.fxTried) > 0) ? " · (กด PgUp ก่อนแล้วค่อยเช็ก)" : ""}`,
    volLine(d),
    `คลังควันในเมนู: ${Number(d.fxCount) > 0 ? `เครื่องคุณเห็น ${Math.round(Number(d.fxCount))} แบบ` : "เครื่องคุณอ่านไม่ได้"} · เซิร์ฟมี ${fxCatalog().length} แบบ`,
  ];
}
function onChat(player, message, command) {
  const c = String(command || "").toLowerCase();
  if (c === "micedit") return micEdit(player);
  if (c === "micreset") return micReset(player);
  if (c === "micsetdefault") return micSetDefault(player);
  if (c === "micvol") return micVol(player, message);
  if (c !== "miccheck") return;
  for (const l of serverLines(player)) say(player, l);
  pendingCheck.set(player.id, Date.now());
  send(player, "pkmic:check", {});
}

// ---------------------------------------------------------------------
// v1.3.0 ย้าย / ย่อขยายไอคอนไมค์ (จำกับตัวละคร)
// ---------------------------------------------------------------------
function micEdit(player) {
  if (!keyOf(player)) return say(player, "ตัวละครยังโหลดไม่เสร็จ ลองใหม่อีกครั้งนะคะ");
  send(player, "pkmic:edit", { on: true, layout: layoutOf(player) });
  say(player, "ลากไอคอนไมค์ไปวางที่ต้องการ · แถบเลื่อนย่อ/ขยาย · กด \"เสร็จ\" เพื่อบันทึก");
}
// v1.11.0 /micvol <1-4> ตั้งความดังเสียงคนอื่นของตัวเอง · /micvol เฉยๆ = ดูค่าตอนนี้ · /micvol reset = กลับค่าเริ่มต้นของเซิร์ฟ
function micVol(player, message) {
  const arg = String(message || "").trim().split(/\s+/).filter((w) => !/^\/?micvol$/i.test(w))[0] || "";
  const r = recOf(player, !!arg);
  if (!arg) return say(player, `ความดังเสียงคนอื่นตอนนี้: ${volOf(player)} เท่า${r && cleanVol(r.vol) !== null ? " (ตั้งเอง)" : " (ค่าเริ่มต้นของเซิร์ฟ)"} · พิมพ์ /micvol ${VOL_MIN}–${VOL_MAX} เพื่อปรับ`);
  if (!r) return say(player, "ตัวละครยังโหลดไม่เสร็จ ลองใหม่อีกครั้งนะคะ");
  if (/^(reset|default|ค่าเริ่มต้น)$/i.test(arg)) { delete r.vol; save("players"); pushState(player, false); return say(player, `🔊 กลับเป็นค่าเริ่มต้นของเซิร์ฟแล้ว: ${volOf(player)} เท่า`); }
  const v = cleanVol(arg);
  if (v === null) return say(player, `พิมพ์ตัวเลข ${VOL_MIN}–${VOL_MAX} เช่น /micvol 2.5 (1 = ปกติของเกม · 4 = ดังสุด)`);
  r.vol = v; save("players"); pushState(player, false);
  say(player, `🔊 ตั้งความดังเสียงคนอื่นเป็น ${v} เท่าแล้ว${Number(arg) !== v ? ` (ปรับได้ ${VOL_MIN}–${VOL_MAX})` : ""}`);
}
function micReset(player) {
  const r = recOf(player, false);
  if (r && r.layout) { delete r.layout; save("players"); }
  pushState(player, false);
  say(player, config.layout ? "ไอคอนไมค์กลับไปตำแหน่งเริ่มต้นของเซิร์ฟแล้ว" : "ไอคอนไมค์กลับไปมุมขวาล่าง ขนาดปกติแล้ว");
}
function micSetDefault(player) {
  if (!can(player, PERM)) return say(player, "คำสั่งนี้สำหรับแอดมินที่ตั้งค่าไมค์ได้");
  const r = recOf(player, false);
  const l = r ? cleanLayout(r.layout) : null;
  config.layout = l;
  save("config");
  for (const p of onlinePlayers()) pushState(p, false);
  log("mic", player, null, { layout: l ? `x ${l.x} y ${l.y} ขนาด ${Math.round(l.s * 100)}%` : "มุมขวาล่าง (ค่าเดิม)" });
  say(player, l ? "ตั้งตำแหน่ง/ขนาดไอคอนไมค์ของคุณเป็นค่าเริ่มต้นของทุกคนแล้ว (คนที่จัดเองไว้ไม่เปลี่ยน)" : "คุณยังไม่ได้จัดไอคอนเอง ค่าเริ่มต้นของทุกคนกลับเป็นมุมขวาล่าง");
}
const lastLayout = new Map();
function onLayout(player, raw) {
  if (!player) return;
  const now = Date.now();
  if (now - (lastLayout.get(player.id) || 0) < 500) return;
  lastLayout.set(player.id, now);
  let d = raw;
  if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { d = null; } }
  const r = recOf(player, true);
  if (!r) return;
  if (d && d.reset) { delete r.layout; save("players"); pushState(player, false); return; }
  const l = cleanLayout(d);
  if (!l) return;
  r.layout = l; r.at = now;
  save("players");
  pushState(player, false);
}
Events.onClient("pkmic:layout", onLayout);
Events.on("chatCommand", onChat);

// ---------------------------------------------------------------------
// console: pkmic (สถานะ) · pkmic mute <ID> · pkmic unmute <ID>   (ID = เลขผู้เล่นในเมนู Home)
// ---------------------------------------------------------------------
function findBySid(id) {
  const a = admin();
  try { if (a && typeof a.findPlayer === "function") return a.findPlayer(String(id)); } catch { /* ไม่มี */ }
  return onlinePlayers().find((p) => String(p.id) === String(id)) || null;
}
Events.on("consoleCommand", (cmd, args) => {
  if (String(cmd).toLowerCase() !== "pkmic") return;
  const a = Array.isArray(args) ? args : String(args || "").split(/\s+/).filter(Boolean);
  const sub = String(a[0] || "").toLowerCase();
  if (sub === "mute" || sub === "unmute") {
    const t = findBySid(a[1]);
    if (!t) { console.log(`[${RES}] player ID ${a[1]} not found`); return; }
    const k = keyOf(t);
    if (!k) { console.log(`[${RES}] character of ${nameOf(t)} not loaded yet`); return; }
    const r = setMutedKey(k, sub === "mute", null);
    console.log(`[${RES}] ${sub} [${sidOf(t)}] ${nameOf(t)}: ${r.ok ? "ok" : r.msg}`);
    return;
  }
  console.log(`[${RES}] v${VERSION} · voice ${hasVoice() ? "ok" : "MISSING"} · unit ${unit === 100 ? "cm" : "m"} (read ${unitRaw}) · ranges ${config.whisper}/${config.normal}/${config.shout} m · admin page ${adminOk ? "ok" : "MISSING"}`);
  for (const p of onlinePlayers()) console.log(`[${RES}] [${sidOf(p)}] ${nameOf(p)}: ${TIERS[tierOf(p)]}${isMuted(p) ? " MUTED" : ""}${talking.has(p.id) ? " talking" : ""}`);
  console.log(`[${RES}] commands: pkmic | pkmic mute <ID> | pkmic unmute <ID>`);
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false;
const RETRY_MS = 2000, RETRY_MAX = 60;
let retryTimer = null;
function stopRetry() { if (retryTimer) { clearInterval(retryTimer); retryTimer = null; } }
function startRetry() {
  stopRetry();
  let tries = 0;
  retryTimer = setInterval(() => {
    tries++;
    const last = tries >= RETRY_MAX;
    if (registerWithAdmin(!last)) { stopRetry(); console.log(`[${RES}] admin page linked after ${Math.round((tries * RETRY_MS) / 1000)}s`); }
    else if (last) stopRetry();
  }, RETRY_MS);
}
function startUp() {
  if (started) return;
  started = true;
  if (hasVoice()) { detectUnit(); applyRanges(); }
  else console.error(`[${RES}] Voice API not found: this ArcaneMP server has no voice chat scripting (update ArcaneMP)`);
  registerWithAdmin(true);
  console.log(`[${RES}] v${VERSION} ready · ranges ${config.whisper}/${config.normal}/${config.shout} m · unit ${unit === 100 ? "cm" : "m"} · admin page ${adminOk ? "ok" : "waiting"} (data: ${DATA_DIR})`);
  if (!adminOk) startRetry();
  for (const p of onlinePlayers()) { try { applyPlayer(p); } catch { /* ไม่เป็นไร */ } }
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (started && name === HOST) setTimeout(() => registerWithAdmin(false), 500);
});
setTimeout(startUp, 1500);

Events.on("resourceStop", (name) => {
  if (name === HOST) { adminOk = false; if (started && !retryTimer) startRetry(); return; }
  if (name !== RES) return;
  stopRetry();
  flushAll();
  // ใบ้ของเกมอยู่ต่อแม้ resource ปิด: ปลดให้ (เปิดใหม่จะใบ้ให้อีกตามไฟล์)
  for (const p of onlinePlayers()) if (mutedByUs.has(p.id)) voiceCall("setPlayerMuted", p, false);
  mutedByUs.clear();
  try { admin() && admin().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  started = false;
});

// ให้ชุดทดสอบเรียกใช้ตรรกะได้ (ในเกมไม่มีผล)
if (typeof module === "object" && module && module.exports) {
  module.exports = { VERSION, DEFAULTS, LIMITS, config, players, cleanRanges, setRanges, setMutedKey, applyPlayer, applyRanges, detectUnit,
    onTierChange, onVoiceStart, onVoiceStop, onCharacterLoaded, onChat, serverLines, clientLines, pageState, ADMIN, api, registerWithAdmin,
    startUp, flushAll, keyOf, cleanLayout, onLayout, layoutOf, unitNow: () => unit, talking, mutedByUs,
    cleanLook, setLook, look, LOOK_DEFAULTS, cleanVol, setVolume, volOf, VOL_DEFAULT, SMOKE_STYLES, fxCatalog, resetFxCache: () => { fxCache = null; } };
}
