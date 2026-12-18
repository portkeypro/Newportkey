// =====================================================================
// Portkey_Fishing (ฝั่งเซิร์ฟเวอร์)  v1.3.0 — ตกปลาด้วยการร่ายเวท
// - ยืนที่จุดตกปลา (แอดมินตั้งด้วย /fishspot) แล้วร่ายเวทอะไรก็ได้ = เหวี่ยงเบ็ด
// - รอ 5-15 วินาที ปลากินเหยื่อ → ร่ายอีกครั้งภายใน 3 วินาที = เกี่ยวเบ็ดติด · ร่ายก่อนปลากิน = ปลาตกใจหนี · ช้าไป = ปลาหลุด
// - v1.1.0 มินิเกมดึงปลา: หลอดแนวนอน ลากเมาส์ให้วงแสงครอบปลา จนแถบดึงเต็ม (เซิร์ฟสุ่มปลาเอง + เช็กเวลาเล่นกันโกง)
//   ได้ปลา = ปลาเด้งขึ้นจากน้ำในโลกเกม (WorldObject ทุกคนเห็น) + บนหน้าจอ · /fishleap ให้แอดมินลองดูท่าเด้ง
// - v1.2.0 เสียงตอนได้ปลา (สร้างเสียงในหน้า hud.html: น้ำกระเซ็น + เสียงกริ๊ง ปลาหายาก/ตำนานเสียงยาวขึ้น)
// - v1.2.0 เอฟเฟกต์ปลาเด้ง (Fx ทุกคนเห็น): น้ำกระเซ็นตอนโผล่ · ประกายตามทาง · แวบตอนถึงมือ · ปลาหายาก/ตำนานเพิ่มอีกชั้น
//   /fishfx ให้แอดมินลองเอฟเฟกต์ในเกมทีละตัว แล้วตั้งให้แต่ละจุด
// - v1.3.0 รูปปลาเหมือนจริงตัวกลม (ui/img/<itemId>.webp) ใช้ในกระเป๋า การ์ดได้ปลา และปลาเด้งบนจอ ไม่มีไฟล์ = ใช้อีโมจิ
// - คาถาโบนัส (ใครมีก็ใช้ได้): Revelio = ปลาหายากโผล่บ่อยขึ้น 30 วิ · Levioso = ตกเร็วแต่ได้ปลาธรรมดา
//   ได้ปลาแล้วภายใน 10 วิ: Glacius = แช่แข็ง (ขาย +20%) · Incendio = ย่าง (ขาย +50%) ย่างซ้ำ = ไหม้ (ขายได้ครึ่งเดียว)
// - ปลาเข้ากระเป๋า Portkey_Bag (หมวด 🎣 ปลา) · ขาย: คลิกขวาที่ปลาในกระเป๋า หรือ /fishsell
// - สถิติตกปลาผูกกับตัวละคร (บัญชี + ชื่อตัวละคร) ไม่ใช่เลข id ที่เซิร์ฟแจก
// - คำสั่งแชทเป็นภาษาอังกฤษ (แชทเกมไม่มีฟอนต์ไทย): /fishcheck /fishbag /fishsell /fishspot /fishspotdel /fishspots
// ข้อมูล: data\Portkey_Fishing\ (config.json, players.json)
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "Portkey_Fishing";
const VERSION = "1.3.0";
const TICK_MS = 250;
const BAG = "Portkey_Bag";
const HOST = "sixski-admin";
const CATEGORY = { id: "fishing", label: "ปลา", icon: "🎣" };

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
const RES_DIR = findResDir();
const IMG_DIR = path.join(RES_DIR, "ui", "img");
const DATA_DIR = (typeof globalThis.__PKFISH_DATA_DIR === "string" && globalThis.__PKFISH_DATA_DIR) || path.join(path.resolve(findResDir(), "..", ".."), "data", RES);
const FILES = { config: path.join(DATA_DIR, "config.json"), players: path.join(DATA_DIR, "players.json") };
function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); }
  catch (e) { console.error(`[${RES}] read ${path.basename(file)} failed (file kept, using defaults): ${e.message}`); return fallback; }
}
function writeJson(file, v) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file); }

// ---------------------------------------------------------------------
// ค่าตั้งต้น (แก้ได้ใน data\Portkey_Fishing\config.json แล้ว restart Portkey_Fishing)
// ---------------------------------------------------------------------
const TIERS = ["common", "rare", "legend"];
const TIER_EN = { common: "Common", rare: "Rare", legend: "LEGENDARY" };
const FORMS = {
  raw: { suffix: "", label: "", icon: "", mult: 1 },
  frozen: { suffix: "_frozen", label: " (แช่แข็ง)", icon: "🧊", mult: 1.2 },
  grilled: { suffix: "_grilled", label: " (ย่าง)", icon: "🍢", mult: 1.5 },
  burnt: { suffix: "_burnt", label: " (ไหม้)", icon: "⚫", mult: 0.5 },
};
const DEFAULT_FISH = [
  { id: "carp", label: "ปลาคาร์พ", en: "Carp", tier: "common", price: 10, icon: "🐟" },
  { id: "perch", label: "ปลาเพิร์ช", en: "Perch", tier: "common", price: 12, icon: "🐟" },
  { id: "trout", label: "ปลาเทราต์", en: "Trout", tier: "common", price: 15, icon: "🐟" },
  { id: "eel", label: "ปลาไหล", en: "Eel", tier: "common", price: 18, icon: "🐍" },
  { id: "pike", label: "ปลาไพค์", en: "Pike", tier: "rare", price: 45, icon: "🐠" },
  { id: "salmon", label: "ปลาแซลมอน", en: "Salmon", tier: "rare", price: 55, icon: "🐠" },
  { id: "goldfish", label: "ปลาทองเวทมนตร์", en: "Magic Goldfish", tier: "rare", price: 70, icon: "🐠" },
  { id: "moonfish", label: "ปลาแสงจันทร์", en: "Moonfish", tier: "legend", price: 300, icon: "🐡" },
  { id: "squidling", label: "ลูกหมึกยักษ์ทะเลสาบดำ", en: "Black Lake Squidling", tier: "legend", price: 450, icon: "🦑" },
];
const FX_DUST = "/Game/VFX/Niagara/Basic/Dust/VFX_NS_Dust_Poof_Omni_Generic.VFX_NS_Dust_Poof_Omni_Generic";
const FX_APPARITION = "/Game/VFX/Particles/Magic/Apparition/P_Apparition_In.P_Apparition_In";
const FX_LIST = [
  FX_DUST,
  FX_APPARITION,
  "/Game/VFX/Particles/Magic/Apparition/P_Apparition_Out.P_Apparition_Out",
  "/Game/VFX/Niagara/Basic/Water/VFX_NS_Water_Splash_Generic.VFX_NS_Water_Splash_Generic",
  "/Game/VFX/Niagara/Basic/Water/VFX_NS_Water_Splash_Small.VFX_NS_Water_Splash_Small",
  "/Game/VFX/Niagara/Basic/Water/VFX_NS_Water_Ripple.VFX_NS_Water_Ripple",
  "/Game/VFX/Niagara/Basic/Dust/VFX_NS_Dust_Poof_Omni_Small.VFX_NS_Dust_Poof_Omni_Small",
  "/Game/VFX/Niagara/Basic/Sparks/VFX_NS_Sparks_Generic.VFX_NS_Sparks_Generic",
];
const FX_SLOTS = ["splash", "trail", "hand", "rare"];
const isGamePath = (x) => /^\/Game\/[A-Za-z0-9_/.\-]+$/.test(String(x || ""));
const DEFAULT_CONFIG = {
  spots: [],
  spotRadiusM: 8,
  timing: { waitMin: 5, waitMax: 15, quickWaitMin: 2, quickWaitMax: 6, biteWindow: 3, afterCatch: 10, revelio: 30, castGap: 0.4 },
  chances: { common: 80, rare: 18, legend: 2 },
  revelioBoost: { rare: 2, legend: 3 },
  weight: 1,
  maxStack: 20,
  catchAnim: "/Game/Animation/Human/Stations/Silver/Hamlets/HUM_STN_STND_FS_AccioFish_v01_anm.HUM_STN_STND_FS_AccioFish_v01_anm",
  // มินิเกมดึงปลา: speed = ปลาว่ายกี่หลอด/วิ · turn = เปลี่ยนทิศทุกกี่วิ · zone = ความกว้างวงแสง (0-1) · gain/loss = แถบดึงเพิ่ม/ลดต่อวิ · dart = โอกาสพุ่งกระชาก
  minigame: {
    on: true, secs: 15, start: 0.3, quickSecs: 8, quickSpeed: 0.6, quickGain: 2,
    common: { speed: 0.35, turnMin: 0.9, turnMax: 1.8, zone: 0.26, gain: 0.3, loss: 0.2, dart: 0 },
    rare: { speed: 0.6, turnMin: 0.4, turnMax: 1.0, zone: 0.21, gain: 0.24, loss: 0.24, dart: 0 },
    legend: { speed: 0.85, turnMin: 0.3, turnMax: 0.8, zone: 0.15, gain: 0.2, loss: 0.28, dart: 0.25 },
  },
  // ปลาเด้งขึ้นจากน้ำตอนได้ปลา: world = โมเดลปลาในโลกเกม (ทุกคนเห็น) · screen = ภาพปลาเด้งบนหน้าจอผู้ได้
  leap: { world: true, screen: true, sound: true, volume: 0.6, model: "/Game/Environment/Troll_Camps/Static_Meshes/SM_Troll_Camp_Fish_A.SM_Troll_Camp_Fish_A", aheadCm: 400, heightCm: 250, scale: 1.5, ms: 1200 },
  // เอฟเฟกต์ปลาเด้ง (path เอฟเฟกต์ของเกม · "" = ปิด): splash = ตอนโผล่จากน้ำ · trail = ตามทางที่ปลาลอย · hand = ตอนถึงตัว · rare = เพิ่มตอนได้ปลาหายาก/ตำนาน (ตำนานใหญ่กว่า)
  fx: { splash: FX_DUST, trail: "", hand: FX_APPARITION, rare: FX_APPARITION, scale: 1 },
  // รายชื่อให้ /fishfx วนลอง (2 ตัวแรกมีในเกมแน่นอน ตัวอื่นฉันเดาชื่อไว้ ไม่มีก็จะไม่ขึ้น) · เพิ่มเองด้วย /fishfx add <path>
  fxList: FX_LIST,
  // ชื่อคาถาที่เกมส่งมา (เทียบแบบมีคำนี้อยู่ในชื่อ ไม่สนตัวพิมพ์เล็กใหญ่)
  spells: { revelio: ["revelio"], levioso: ["levioso"], glacius: ["glacius"], incendio: ["incendio"] },
  fish: DEFAULT_FISH,
};
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const str = (v, max, d = "") => (v == null ? d : String(v).slice(0, max));
function cleanSpot(s, i) {
  if (!s || !Number.isFinite(Number(s.x)) || !Number.isFinite(Number(s.y)) || !Number.isFinite(Number(s.z))) return null;
  return { id: str(s.id, 20) || `s${i + 1}`, name: str(s.name, 30) || `Spot ${i + 1}`, x: +s.x, y: +s.y, z: +s.z, r: num(s.r, 1, 100, 0) || undefined };
}
function cleanFish(list) {
  const out = [], seen = new Set();
  for (const f of Array.isArray(list) ? list : []) {
    const id = str(f && f.id, 30).toLowerCase();
    if (!/^[a-z0-9_]{2,30}$/.test(id) || seen.has(id) || !TIERS.includes(f.tier)) continue;
    seen.add(id);
    out.push({ id, label: str(f.label, 30) || id, en: str(f.en, 30) || id, tier: f.tier, price: Math.round(num(f.price, 0, 1e7, 1)), icon: str(f.icon, 8) || "🐟" });
  }
  return out;
}
const bool = (v, d) => (typeof v === "boolean" ? v : d);
function cleanMinigame(m) {
  m = m && typeof m === "object" ? m : {};
  const D = DEFAULT_CONFIG.minigame, out = {
    on: bool(m.on, D.on), secs: num(m.secs, 3, 120, D.secs), start: num(m.start, 0.05, 0.95, D.start),
    quickSecs: num(m.quickSecs, 3, 120, D.quickSecs), quickSpeed: num(m.quickSpeed, 0.1, 5, D.quickSpeed), quickGain: num(m.quickGain, 0.1, 10, D.quickGain),
  };
  for (const t of TIERS) {
    const x = m[t] || {}, d = D[t];
    out[t] = { speed: num(x.speed, 0, 5, d.speed), turnMin: num(x.turnMin, 0.1, 10, d.turnMin), turnMax: num(x.turnMax, 0.1, 10, d.turnMax),
      zone: num(x.zone, 0.05, 0.9, d.zone), gain: num(x.gain, 0.01, 5, d.gain), loss: num(x.loss, 0, 5, d.loss), dart: num(x.dart, 0, 1, d.dart) };
    if (out[t].turnMax < out[t].turnMin) out[t].turnMax = out[t].turnMin;
  }
  return out;
}
function cleanLeap(l) {
  l = l && typeof l === "object" ? l : {};
  const D = DEFAULT_CONFIG.leap;
  const model = l.model === "" ? "" : (/^\/Game\/.+\..+$/.test(String(l.model || "")) ? String(l.model).slice(0, 300) : D.model);
  return { world: bool(l.world, D.world), screen: bool(l.screen, D.screen), sound: bool(l.sound, D.sound), volume: num(l.volume, 0, 1, D.volume), model, aheadCm: num(l.aheadCm, 50, 3000, D.aheadCm), heightCm: num(l.heightCm, 0, 2000, D.heightCm), scale: num(l.scale, 0.1, 10, D.scale), ms: num(l.ms, 300, 5000, D.ms) };
}
function cleanFx(f) {
  f = f && typeof f === "object" ? f : {};
  const D = DEFAULT_CONFIG.fx, out = { scale: num(f.scale, 0.1, 10, D.scale) };
  for (const k of FX_SLOTS) out[k] = f[k] === "" ? "" : isGamePath(f[k]) ? String(f[k]).slice(0, 300) : D[k];
  return out;
}
function cleanFxList(l) {
  const out = [];
  for (const x of Array.isArray(l) ? l : DEFAULT_CONFIG.fxList) if (isGamePath(x) && !out.includes(x)) out.push(String(x).slice(0, 300));
  for (const x of DEFAULT_CONFIG.fxList) if (!out.includes(x)) out.push(x); // ตัวใหม่ในเวอร์ชันหลังเพิ่มต่อท้ายให้เอง
  return out.slice(0, 100);
}
function cleanConfig(c) {
  c = c && typeof c === "object" ? c : {};
  const D = DEFAULT_CONFIG, t = c.timing || {}, ch = c.chances || {}, rb = c.revelioBoost || {}, sp = c.spells || {};
  const words = (v, d) => (Array.isArray(v) ? v.map((x) => String(x).toLowerCase().slice(0, 40)).filter(Boolean).slice(0, 10) : d);
  const timing = {};
  for (const [k, v] of Object.entries(D.timing)) timing[k] = num(t[k], 0, 600, v);
  if (timing.waitMax < timing.waitMin) timing.waitMax = timing.waitMin;
  if (timing.quickWaitMax < timing.quickWaitMin) timing.quickWaitMax = timing.quickWaitMin;
  timing.biteWindow = Math.max(0.5, timing.biteWindow);
  const fish = cleanFish(c.fish);
  return {
    spots: (Array.isArray(c.spots) ? c.spots : []).map(cleanSpot).filter(Boolean).slice(0, 200),
    spotRadiusM: num(c.spotRadiusM, 1, 100, D.spotRadiusM),
    timing,
    chances: { common: num(ch.common, 0, 1e6, D.chances.common), rare: num(ch.rare, 0, 1e6, D.chances.rare), legend: num(ch.legend, 0, 1e6, D.chances.legend) },
    revelioBoost: { rare: num(rb.rare, 0, 100, D.revelioBoost.rare), legend: num(rb.legend, 0, 100, D.revelioBoost.legend) },
    weight: num(c.weight, 0, 1000, D.weight),
    maxStack: Math.round(num(c.maxStack, 1, 9999, D.maxStack)),
    catchAnim: str(c.catchAnim, 300, D.catchAnim) || "",
    minigame: cleanMinigame(c.minigame),
    leap: cleanLeap(c.leap),
    fx: cleanFx(c.fx),
    fxList: cleanFxList(c.fxList),
    spells: { revelio: words(sp.revelio, D.spells.revelio), levioso: words(sp.levioso, D.spells.levioso), glacius: words(sp.glacius, D.spells.glacius), incendio: words(sp.incendio, D.spells.incendio) },
    fish: fish.length ? fish : cleanFish(D.fish),
  };
}
const fileConfig = readJson(FILES.config, null);
let config = cleanConfig(fileConfig || DEFAULT_CONFIG);
const players = (() => { const d = readJson(FILES.players, {}); return d && typeof d === "object" && !Array.isArray(d) ? d : {}; })();

const timers = {};
const dataOf = (name) => (name === "config" ? config : players);
function save(name) {
  if (timers[name]) return;
  timers[name] = setTimeout(() => {
    timers[name] = null;
    try { writeJson(FILES[name], dataOf(name)); } catch (e) { console.error(`[${RES}] save ${name} failed: ${e.message}`); }
  }, 1000);
}
function saveAllNow() {
  for (const n of Object.keys(FILES)) {
    if (timers[n]) { clearTimeout(timers[n]); timers[n] = null; }
    try { writeJson(FILES[n], dataOf(n)); } catch (e) { console.error(`[${RES}] save ${n} failed: ${e.message}`); }
  }
}
if (!fileConfig) save("config"); // เขียนไฟล์ค่าตั้งต้นไว้ให้แอดมินแก้

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
const warned = new Set();
function warnOnce(key, msg) { if (warned.has(key)) return; warned.add(key); console.error(`[${RES}] ${msg}`); }
function parse(d) { if (typeof d !== "string") return d && typeof d === "object" ? d : {}; try { return JSON.parse(d) || {}; } catch { return {}; } }
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch (e) { warnOnce(`emit:${ev}`, `send ${ev} failed: ${e && e.message}`); } }
const all = () => { try { return PlayerManager.getAll() || []; } catch (e) { warnOnce("getAll", `PlayerManager.getAll failed: ${e && e.message}`); return []; } };
const nameOf = (p) => { try { return String(p.nickname || p.name || p.id || "?"); } catch { return "?"; } };
const now = () => Date.now();
const charKey = (p) => { let a = ""; try { a = String(p.accountId || ""); } catch { /* ไม่มี */ } return `${a || "noacc"}|${nameOf(p)}`; };
function rec(p) {
  const k = charKey(p);
  let r = players[k];
  if (!r || typeof r !== "object") { r = players[k] = { name: nameOf(p), caught: 0, byFish: {}, earned: 0 }; save("players"); }
  if (!r.byFish || typeof r.byFish !== "object") r.byFish = {};
  return r;
}
function locOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; if (l && Number.isFinite(Number(l.x))) return { x: +l.x, y: +l.y, z: +l.z, yaw: Number(l.yaw) || 0, areaId: l.areaId || "Overland" }; } catch { /* ยังไม่พร้อม */ }
  const a = posOf(p);
  return a ? { ...a, yaw: 0, areaId: "Overland" } : null;
}
function posOf(p) {
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z }; } catch { /* ไม่มี */ }
  try { const a = typeof p.getPosition === "function" ? p.getPosition() : null; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z }; } catch { /* ไม่มี */ }
  return null;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z - b.z) * 0.5);
const radiusCm = (s) => (s.r || config.spotRadiusM) * 100;
function spotNear(p) {
  const at = posOf(p);
  if (!at) return null;
  let best = null, bd = Infinity;
  for (const s of config.spots) { const d = dist(at, s); if (d <= radiusCm(s) && d < bd) { bd = d; best = s; } }
  return best;
}
function say(p, text) { try { p.sendChat(`[Fishing] ${text}`); } catch (e) { warnOnce("chat", `sendChat failed: ${e && e.message}`); } }
// ข้อความภาษาไทยขึ้นกลางจอ (หน้า ui/hud.html) ไม่ใช้แชท เพราะแชทเกมไม่มีฟอนต์ไทย
const notify = (p, msg, kind = "info") => send(p, "pkfish:notify", { msg, kind });

// resource อื่น (หาไม่เจอ = null แล้วลองใหม่รอบหน้า)
let bagApi = null, hostApi = null;
function bag() { if (!bagApi) { try { bagApi = Exports.get(BAG, "api") || null; } catch { bagApi = null; } } return bagApi && typeof bagApi.give === "function" ? bagApi : null; }
function host() { if (!hostApi) { try { hostApi = Exports.get(HOST, "api") || null; } catch { hostApi = null; } } return hostApi && typeof hostApi.can === "function" ? hostApi : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && typeof host().log === "function" && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
const currency = () => { try { const B = bag(); return (B && typeof B.currency === "function" && B.currency()) || "Sickles"; } catch { return "Sickles"; } };

// ---------------------------------------------------------------------
// ไอเท็มปลาในกระเป๋า
// ---------------------------------------------------------------------
const itemIdOf = (fishId, form = "raw") => `fish_${fishId}${FORMS[form].suffix}`;
const itemIndex = new Map(); // itemId -> { fish, form }
function rebuildIndex() {
  itemIndex.clear();
  for (const f of config.fish) for (const form of Object.keys(FORMS)) itemIndex.set(itemIdOf(f.id, form), { fish: f, form });
}
rebuildIndex();
// รูปไอเท็ม: ui/img/<itemId>.webp หรือ .png (ไม่มีไฟล์ = ใช้อีโมจิแทน)
const imageCache = new Map();
function imageOf(itemId) {
  if (imageCache.has(itemId)) return imageCache.get(itemId);
  let url = "";
  for (const ext of [".webp", ".png"]) {
    try { if (fs.existsSync(path.join(IMG_DIR, itemId + ext))) { url = `fw://resources/${RES}/ui/img/${itemId}${ext}`; break; } } catch { /* ไม่มี */ }
  }
  imageCache.set(itemId, url);
  return url;
}
const priceOf = (itemId) => { const x = itemIndex.get(itemId); return x ? Math.round(x.fish.price * FORMS[x.form].mult) : 0; };
let itemsReady = false, menuReady = false;
function registerItems() {
  const B = bag();
  if (!B) return false;
  try {
    if (!itemsReady && typeof B.registerItem === "function") {
      if (typeof B.ensureCategory === "function") B.ensureCategory(CATEGORY);
      for (const [itemId, x] of itemIndex) {
        const F = FORMS[x.form];
        B.registerItem(itemId, {
          label: `${x.fish.label}${F.label}`.slice(0, 40), icon: F.icon || x.fish.icon, image: imageOf(itemId), category: CATEGORY.id, weight: config.weight, maxStack: config.maxStack,
          desc: `${{ common: "ปลาธรรมดา", rare: "ปลาหายาก", legend: "ปลาตำนาน" }[x.fish.tier]} · ขายได้ ${priceOf(itemId)} ${currency()} (คลิกขวา › ขาย)`, managedBy: RES,
        });
      }
      itemsReady = true;
    }
    if (!menuReady && typeof B.registerItemMenu === "function") {
      B.registerItemMenu(RES, { list: menuList, run: menuRun });
      menuReady = true;
    }
  } catch (e) { warnOnce("register", `register fish items in ${BAG} failed: ${e && e.message}`); return false; }
  return itemsReady;
}
function menuList(p, itemId) {
  if (!itemIndex.has(itemId)) return [];
  return [{ key: "sell1", name: `ขาย 1 ตัว (${priceOf(itemId)})` }, { key: "sellall", name: "ขายทั้งหมด" }];
}
function menuRun(p, itemId, key) {
  if (!itemIndex.has(itemId)) return;
  const B = bag();
  if (!B) return;
  const have = B.count(p, itemId);
  sell(p, [[itemId, key === "sellall" ? have : Math.min(1, have)]]);
}
// ขาย: list = [[itemId, n]] · คืนยอดรวม
function sell(p, list) {
  const B = bag();
  if (!B) { notify(p, "ระบบกระเป๋าไม่ทำงาน ขายไม่ได้", "bad"); return { ok: false, total: 0, n: 0 }; }
  let total = 0, n = 0;
  for (const [itemId, want] of list) {
    if (!itemIndex.has(itemId) || !(want > 0)) continue;
    const k = Math.min(want, B.count(p, itemId) || 0);
    if (k > 0 && B.take(p, itemId, k)) { total += priceOf(itemId) * k; n += k; }
  }
  if (!n) { notify(p, "ไม่มีปลาให้ขาย", "bad"); return { ok: false, total: 0, n: 0 }; }
  const r = B.addMoney(p, total, "ขายปลา");
  if (r && r.ok === false) console.error(`[${RES}] addMoney failed for ${nameOf(p)}: ${r.msg}`);
  const R = rec(p); R.earned = (R.earned || 0) + total; save("players");
  log("fishSell", p, null, { n, total });
  notify(p, `💰 ขายปลา ${n} ตัว ได้ ${total} ${currency()}`, "good");
  return { ok: true, total, n };
}

// ---------------------------------------------------------------------
// การตกปลา (สถานะชั่วคราวระหว่างออนไลน์ ล้างเมื่อออกเกม)
// ---------------------------------------------------------------------
const states = new Map(); // player.id -> { phase: idle|wait|bite, quick, biteAt, biteUntil, spotId, revelioUntil, last: { itemId, until }, lastCastAt }
function st(p) { let s = states.get(p.id); if (!s) { s = { phase: "idle", revelioUntil: 0, last: null, lastCastAt: 0 }; states.set(p.id, s); } return s; }
const seenSpells = [];
function rememberSpell(spell) {
  if (!spell || seenSpells.includes(spell)) return;
  seenSpells.push(spell);
  if (seenSpells.length > 30) seenSpells.shift();
}
function classify(spell) {
  const s = String(spell || "").toLowerCase();
  for (const k of ["revelio", "levioso", "glacius", "incendio"]) if (config.spells[k].some((w) => s.includes(w))) return k;
  return "cast";
}
const rand = (a, b) => a + Math.random() * (b - a);
function rollTier(quick, revelio) {
  if (quick) return "common";
  const c = { ...config.chances };
  if (revelio) { c.rare *= config.revelioBoost.rare; c.legend *= config.revelioBoost.legend; }
  const tiers = TIERS.filter((t) => c[t] > 0 && config.fish.some((f) => f.tier === t));
  const total = tiers.reduce((a, t) => a + c[t], 0);
  if (!total) return config.fish[0].tier;
  let r = Math.random() * total;
  for (const t of tiers) { r -= c[t]; if (r < 0) return t; }
  return tiers[tiers.length - 1];
}
function rollFish(tier) {
  const list = config.fish.filter((f) => f.tier === tier);
  const pool = list.length ? list : config.fish;
  return pool[Math.floor(Math.random() * pool.length)];
}
function reset(s) { s.phase = "idle"; s.quick = false; s.biteAt = 0; s.biteUntil = 0; s.spotId = null; s.fight = null; }
function startCast(p, s, spot, quick) {
  const T = config.timing;
  s.phase = "wait"; s.quick = quick; s.spotId = spot.id;
  s.biteAt = now() + rand(quick ? T.quickWaitMin : T.waitMin, quick ? T.quickWaitMax : T.waitMax) * 1000;
  send(p, "pkfish:phase", { phase: "wait", quick });
  notify(p, quick ? "🪶 เหวี่ยงเบ็ดเบา ๆ (Levioso) รอปลาเล็กกินเหยื่อ..." : "🎣 เหวี่ยงเบ็ดแล้ว รอปลากินเหยื่อ... (อย่าเพิ่งร่ายนะ)");
}
function bite(p, s) {
  s.phase = "bite"; s.biteUntil = now() + config.timing.biteWindow * 1000;
  send(p, "pkfish:phase", { phase: "bite", secs: config.timing.biteWindow });
}
function hook(p, s) {
  const tier = rollTier(s.quick, now() < s.revelioUntil);
  const fish = rollFish(tier);
  if (!config.minigame.on) return landFish(p, s, fish, tier);
  const M = config.minigame, T = M[tier];
  const secs = s.quick ? M.quickSecs : M.secs;
  const gain = T.gain * (s.quick ? M.quickGain : 1);
  s.phase = "fight";
  s.fight = { fish, tier, start: now(), until: now() + secs * 1000, minMs: ((1 - M.start) / gain) * 850 };
  send(p, "pkfish:phase", { phase: "fight" });
  send(p, "pkfish:fight", {
    tier, secs, start: M.start, revelio: now() < s.revelioUntil, anim: config.catchAnim,
    speed: T.speed * (s.quick ? M.quickSpeed : 1), turnMin: T.turnMin, turnMax: T.turnMax, zone: T.zone, gain, loss: T.loss, dart: T.dart,
  });
  return null;
}
function fightEnd(p, s, win) {
  if (s.phase !== "fight" || !s.fight) return null;
  const f = s.fight, took = now() - f.start;
  s.fight = null;
  if (win && took < f.minMs) { console.warn(`[${RES}] ${nameOf(p)} won the fish minigame too fast (${took}ms < ${Math.round(f.minMs)}ms) - not counted`); win = false; }
  if (!win) { reset(s); send(p, "pkfish:phase", { phase: "idle" }); notify(p, "ปลาดิ้นหลุดไปแล้ว ร่ายใหม่เพื่อเหวี่ยงเบ็ดอีกครั้ง", "bad"); return null; }
  return landFish(p, s, f.fish, f.tier);
}
// ปลาเด้งขึ้นจากน้ำตรงหน้าผู้เล่น แล้วโค้งเข้ามาหาตัว (WorldObject: ทุกคนเห็น)
const leaping = new Map(); // player.id -> timer
let leapSeq = 0;
// เอฟเฟกต์ของเกม (Fx) ณ จุดหนึ่ง แล้วลบเองตามเวลา · คืน key หรือข้อความว่าทำไมไม่ได้
let fxSeq = 0;
function fxAt(path, at, scale = 1, ms = 3000) {
  if (!path) return null;
  if (typeof Fx === "undefined" || !Fx || typeof Fx.create !== "function") return "no Fx API";
  if (!isGamePath(path)) return "bad path";
  const key = `pkfish_fx_${++fxSeq}`;
  try { Fx.create(key, path, { x: at.x, y: at.y, z: at.z, scale, ttl: ms, streamRange: 15000 }); }
  catch (e) { return `failed: ${e && e.message}`; }
  setTimeout(() => { try { Fx.destroy(key); } catch { /* หมดเวลาเองแล้ว */ } }, ms + 500);
  return key;
}
const fxOk = (r) => typeof r === "string" && r.startsWith("pkfish_fx_");
function worldLeap(p, tier = "common") {
  const L = config.leap, F = config.fx;
  const at = locOf(p);
  if (!at) return "no position";
  const yr = (at.yaw * Math.PI) / 180, fx = Math.cos(yr), fy = Math.sin(yr);
  const from = { x: at.x + fx * L.aheadCm, y: at.y + fy * L.aheadCm, z: at.z - 60 };
  const to = { x: at.x + fx * 70, y: at.y + fy * 70, z: at.z + 60 };
  const big = tier === "legend" ? 2 : tier === "rare" ? 1.4 : 1;
  // เอฟเฟกต์: น้ำกระเซ็นตอนโผล่ · ถึงตัว (+ ชั้นพิเศษของปลาหายาก/ตำนาน)
  fxAt(F.splash, { x: from.x, y: from.y, z: from.z + 40 }, F.scale * big);
  setTimeout(() => {
    fxAt(F.hand, to, F.scale);
    if (tier !== "common") fxAt(F.rare, to, F.scale * big);
  }, L.ms);
  if (!L.world || !L.model) return "off";
  if (typeof WorldObject === "undefined" || !WorldObject || typeof WorldObject.create !== "function") return "no WorldObject API";
  const old = leaping.get(p.id);
  if (old) { clearInterval(old.timer); try { WorldObject.destroy(old.key); } catch { /* ไม่มีแล้ว */ } }
  const key = `pkfish_leap_${p.id}_${++leapSeq}`;
  let o = null;
  try { o = WorldObject.create(key, L.model, { x: from.x, y: from.y, z: from.z, yaw: at.yaw + 90, scale: L.scale, collision: false, streamRange: 30000 }); }
  catch (e) { return `create failed: ${e && e.message}`; }
  if (!o) return "create gave nothing";
  try { if (at.areaId && at.areaId !== "Overland" && typeof o.setVirtualWorld === "function") o.setVirtualWorld(0, at.areaId); } catch { /* ไม่เป็นไร */ }
  const steps = Math.max(4, Math.round(L.ms / 100));
  let i = 0;
  const timer = setInterval(() => {
    i++;
    if (i > steps + 6) { clearInterval(timer); leaping.delete(p.id); try { WorldObject.destroy(key); } catch { /* ไม่มีแล้ว */ } return; }
    if (i > steps) return; // ค้างไว้ครู่หนึ่งตรงหน้าตัว
    const k = i / steps;
    const x = from.x + (to.x - from.x) * k, y = from.y + (to.y - from.y) * k;
    const z = from.z + (to.z - from.z) * k + Math.sin(Math.PI * k) * L.heightCm;
    try { o.position = vec(x, y, z); } catch (e) { warnOnce("leapMove", `move leap fish failed: ${e && e.message}`); }
    if (F.trail && i % 3 === 0 && i < steps) fxAt(F.trail, { x, y, z }, F.scale * 0.6, 1200); // ประกายตามทาง
  }, 100);
  leaping.set(p.id, { timer, key });
  return "ok";
}
function vec(x, y, z) { try { if (typeof Vector3 === "function") return new Vector3(x, y, z); } catch { /* ใช้แบบ object */ } return { x, y, z }; }
function landFish(p, s, fish, tier) {
  reset(s);
  send(p, "pkfish:phase", { phase: "idle" });
  const B = bag();
  const itemId = itemIdOf(fish.id);
  if (!B || !registerItems()) { notify(p, "ได้ปลาแต่ระบบกระเป๋าไม่ทำงาน ปลาหลุดไป", "bad"); return null; }
  let r;
  try { r = B.give(p, itemId, 1); } catch (e) { r = { ok: false, msg: e && e.message }; }
  if (!r || r.ok === false) { notify(p, `กระเป๋าเต็ม ${fish.label} หลุดไป${r && r.msg ? ` (${r.msg})` : ""}`, "bad"); return null; }
  const R = rec(p);
  R.caught = (R.caught || 0) + 1;
  R.byFish[fish.id] = (R.byFish[fish.id] || 0) + 1;
  const first = R.byFish[fish.id] === 1;
  save("players");
  s.last = { itemId, until: now() + config.timing.afterCatch * 1000 };
  log("fishCatch", p, null, { fish: fish.id, tier });
  const leap = worldLeap(p, tier);
  if (leap !== "ok" && leap !== "off") warnOnce(`leap:${leap}`, `fish leap in world: ${leap}`);
  send(p, "pkfish:caught", { label: fish.label, icon: fish.icon, image: imageOf(itemId), tier, price: priceOf(itemId), first, anim: config.catchAnim, leap: config.leap.screen, sound: config.leap.sound ? config.leap.volume : 0 });
  if (tier !== "common") for (const o of all()) if (o !== p) notify(o, `${tier === "legend" ? "🌟" : "✨"} ${nameOf(p)} ตกได้ ${fish.label}!`, "good");
  return { fish, tier, itemId };
}
// Glacius / Incendio หลังได้ปลา: แปลงตัวล่าสุดในกระเป๋า
function processLast(p, s, kind) {
  const B = bag();
  if (!s.last || now() > s.last.until || !B) return false;
  const x = itemIndex.get(s.last.itemId);
  if (!x) return false;
  const to = kind === "glacius" ? (x.form === "raw" ? "frozen" : null) : (x.form === "raw" || x.form === "frozen" ? "grilled" : x.form === "grilled" ? "burnt" : null);
  if (!to) return false;
  const next = itemIdOf(x.fish.id, to);
  if (!(B.count(p, s.last.itemId) > 0) || !B.take(p, s.last.itemId, 1)) { s.last = null; return false; }
  let r;
  try { r = B.give(p, next, 1); } catch (e) { r = { ok: false, msg: e && e.message }; }
  if (!r || r.ok === false) { try { B.give(p, s.last.itemId, 1); } catch { /* คืนไม่ได้ */ } notify(p, `แปลงปลาไม่ได้: ${(r && r.msg) || "กระเป๋าเต็ม"}`, "bad"); return false; }
  s.last = { itemId: next, until: now() + config.timing.afterCatch * 1000 };
  const txt = { frozen: "🧊 แช่แข็งปลาแล้ว", grilled: "🍢 ย่างปลาหอม ๆ แล้ว", burnt: "⚫ ย่างนานไป ปลาไหม้!" }[to];
  notify(p, `${txt} ขายได้ ${priceOf(next)} ${currency()}`, to === "burnt" ? "bad" : "good");
  return true;
}
function onCast(p, spell) {
  spell = String(spell || "").slice(0, 160);
  rememberSpell(spell);
  const s = st(p), t = now();
  if (t - s.lastCastAt < config.timing.castGap * 1000) return; // เกมส่งร่ายเวทเดียวกันซ้ำ
  s.lastCastAt = t;
  if (s.phase === "fight") return; // กำลังเล่นมินิเกม: ร่ายเวทไม่มีผล
  const kind = classify(spell);
  if ((kind === "glacius" || kind === "incendio") && s.phase === "idle" && processLast(p, s, kind)) return;
  const spot = spotNear(p);
  if (!spot) { if (s.phase !== "idle") { reset(s); send(p, "pkfish:phase", { phase: "idle" }); notify(p, "เดินออกจากจุดตกปลา เลิกตกแล้ว", "bad"); } return; }
  if (kind === "revelio") {
    s.revelioUntil = t + config.timing.revelio * 1000;
    send(p, "pkfish:revelio", { secs: config.timing.revelio });
    notify(p, `🔍 Revelio! เห็นปลาหายากในน้ำ ${config.timing.revelio} วินาที`, "good");
    return;
  }
  if (s.phase === "idle") return startCast(p, s, spot, kind === "levioso");
  if (s.phase === "wait") { reset(s); send(p, "pkfish:phase", { phase: "idle" }); notify(p, "ร่ายเร็วไป ปลาตกใจหนีไปแล้ว ลองใหม่นะ", "bad"); return; }
  if (s.phase === "bite") hook(p, s);
}
let ticks = 0;
function tick() {
  const t = now();
  if ((!itemsReady || !menuReady) && ticks++ % 20 === 0) registerItems(); // หากระเป๋าใหม่ทุก 5 วินาที จนกว่าจะเจอ
  for (const p of all()) {
    const s = states.get(p.id);
    if (!s || s.phase === "idle") continue;
    try {
      const spot = config.spots.find((x) => x.id === s.spotId);
      const at = posOf(p);
      if (!spot || (at && dist(at, spot) > radiusCm(spot) + 100)) { reset(s); send(p, "pkfish:phase", { phase: "idle" }); notify(p, "เดินออกจากจุดตกปลา เลิกตกแล้ว", "bad"); continue; }
      if (s.phase === "wait" && t >= s.biteAt) bite(p, s);
      else if (s.phase === "fight" && s.fight && t > s.fight.until + 3000) fightEnd(p, s, false); // เครื่องผู้เล่นไม่ตอบผล
      else if (s.phase === "bite" && t > s.biteUntil) { reset(s); send(p, "pkfish:phase", { phase: "idle" }); notify(p, "ช้าไป ปลาหลุดแล้ว ร่ายใหม่เพื่อเหวี่ยงเบ็ดอีกครั้ง", "bad"); }
    } catch (e) { warnOnce("tick", `tick failed for ${nameOf(p)}: ${e && e.message}`); }
  }
}
const tickTimer = setInterval(tick, TICK_MS);

// ---------------------------------------------------------------------
// จากฝั่งผู้เล่น
// ---------------------------------------------------------------------
const spotsView = () => ({ list: config.spots.map((s) => ({ id: s.id, name: s.name, x: s.x, y: s.y, z: s.z, r: radiusCm(s) })) });
const pushSpots = (p) => send(p, "pkfish:spots", spotsView());
const pushSpotsAll = () => { for (const p of all()) pushSpots(p); };
Events.onClient("pkfish:hello", (p) => { pushSpots(p); const s = states.get(p.id); send(p, "pkfish:phase", { phase: s ? s.phase : "idle" }); });
Events.onClient("pkfish:cast", (p, raw) => {
  const d = parse(raw);
  try { onCast(p, d.spell); } catch (e) { console.error(`[${RES}] cast failed for ${nameOf(p)}: ${e && e.message}`); }
});
Events.onClient("pkfish:fightEnd", (p, raw) => {
  const d = parse(raw);
  try { fightEnd(p, st(p), d.win === true); } catch (e) { console.error(`[${RES}] fightEnd failed for ${nameOf(p)}: ${e && e.message}`); }
});
Events.on("playerDisconnect", (p) => { if (p) states.delete(p.id); });

// ---------------------------------------------------------------------
// คำสั่งแชท (ภาษาอังกฤษ: แชทเกมไม่มีฟอนต์ไทย)
// ---------------------------------------------------------------------
function fishItems(p) {
  const B = bag(), out = [];
  if (!B) return out;
  for (const [itemId, x] of itemIndex) { const n = B.count(p, itemId) || 0; if (n > 0) out.push({ itemId, n, x }); }
  return out;
}
const enName = (x) => `${x.fish.en}${x.form === "raw" ? "" : ` (${x.form})`}`;
function checkLines(p) {
  const B = bag(), s = st(p), R = rec(p), at = posOf(p), spot = spotNear(p);
  let nearest = null;
  if (at) for (const x of config.spots) { const d = dist(at, x); if (!nearest || d < nearest.d) nearest = { s: x, d }; }
  const out = [`Portkey_Fishing v${VERSION} - character: ${nameOf(p)}`];
  out.push(`Bag (Portkey_Bag): ${B ? `OK v${B.version || "?"}` : "FAIL - Portkey_Bag not running"} - fish items: ${itemsReady ? "OK" : "FAIL"}, right-click sell: ${menuReady ? "OK" : "FAIL"}`);
  out.push(`Admin (sixski-admin): ${host() ? "OK" : "FAIL - not running"} - you can set spots: ${can(p, "fishAdmin") ? "YES" : "NO"}`);
  out.push(`Position: ${at ? "OK" : "FAIL - server cannot read your position"}`);
  out.push(`Spots: ${config.spots.length}${nearest ? ` - nearest "${nearest.s.name}" ${Math.round(nearest.d / 100)}m (range ${Math.round(radiusCm(nearest.s) / 100)}m)` : ""} - here: ${spot ? `YES "${spot.name}"` : "NO"}`);
  out.push(`State: ${s.phase}${now() < s.revelioUntil ? ` - Revelio ${Math.ceil((s.revelioUntil - now()) / 1000)}s` : ""}`);
  out.push(`Minigame: ${config.minigame.on ? "ON" : "off"} - fish leap: world ${config.leap.world && config.leap.model ? (typeof WorldObject !== "undefined" ? "ON" : "FAIL - no WorldObject API") : "off"}, screen ${config.leap.screen ? "ON" : "off"}`);
  out.push(`FX: ${typeof Fx !== "undefined" && Fx && typeof Fx.create === "function" ? "OK" : "FAIL - no Fx API"} - ${FX_SLOTS.map((k) => `${k} ${config.fx[k] ? fxName(config.fx[k]) : "off"}`).join(", ")}`);
  out.push(`Caught: ${R.caught || 0} fish - earned ${R.earned || 0}`);
  { const ids = config.fish.map((f) => itemIdOf(f.id)); const miss = ids.filter((id) => !imageOf(id)); out.push(`Fish pictures: ${ids.length - miss.length}/${ids.length}${miss.length ? ` - no picture: ${miss.join(", ")}` : ""}`); }
  out.push(`Spells seen: ${seenSpells.length ? seenSpells.slice(-10).join(", ") : "none yet - cast any spell then /fishcheck again"}`);
  return out;
}
function spotAdd(p, args) {
  if (!can(p, "fishAdmin")) return say(p, "No permission (sixski-admin rank needs Portkey_Fishing > fishAdmin).");
  const at = posOf(p);
  if (!at) return say(p, "Cannot read your position.");
  const r = args && Number(args[0]) > 0 ? num(args[0], 1, 100, config.spotRadiusM) : undefined;
  let n = config.spots.length + 1;
  while (config.spots.some((s) => s.id === `s${n}`)) n++;
  const spot = { id: `s${n}`, name: `Spot ${n}`, x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), r };
  config.spots.push(spot);
  save("config"); pushSpotsAll();
  log("fishSpotAdd", p, null, spot);
  say(p, `Added fishing spot "${spot.name}" here, range ${Math.round(radiusCm(spot) / 100)}m. Total ${config.spots.length}.`);
}
function spotDel(p) {
  if (!can(p, "fishAdmin")) return say(p, "No permission (sixski-admin rank needs Portkey_Fishing > fishAdmin).");
  const at = posOf(p);
  if (!at) return say(p, "Cannot read your position.");
  let best = -1, bd = 2000;
  config.spots.forEach((s, i) => { const d = dist(at, s); if (d < bd) { bd = d; best = i; } });
  if (best < 0) return say(p, "No fishing spot within 20m.");
  const [gone] = config.spots.splice(best, 1);
  save("config"); pushSpotsAll();
  log("fishSpotDel", p, null, gone);
  say(p, `Removed "${gone.name}". ${config.spots.length} spots left.`);
}
// /fishfx            ลองเอฟเฟกต์ตัวถัดไปในรายชื่อ ตรงผิวน้ำหน้าตัว
// /fishfx 3          ลองตัวที่ 3
// /fishfx use 3 splash   ตั้งตัวที่ 3 ให้จุด splash | trail | hand | rare
// /fishfx off trail  ปิดจุดนั้น · /fishfx add /Game/...  เพิ่มเข้ารายชื่อแล้วลองเลย · /fishfx list  ดูว่าแต่ละจุดใช้ตัวไหน
const fxTry = new Map(); // player.id -> เลขล่าสุดที่ลอง
const fxName = (path) => { const f = String(path || "").split("/").pop().split(".")[0]; return f || "-"; };
function fishFx(p, args) {
  if (!can(p, "fishAdmin")) return say(p, "No permission (sixski-admin rank needs Portkey_Fishing > fishAdmin).");
  const a = (args || []).map(String), L = config.fxList;
  const slotsLine = () => FX_SLOTS.map((k) => `${k}: ${config.fx[k] ? `#${L.indexOf(config.fx[k]) + 1 || "?"} ${fxName(config.fx[k])}` : "off"}`).join(" | ");
  if (a[0] === "list") { say(p, `FX slots - ${slotsLine()}`); return say(p, `${L.length} effects in list. /fishfx = try next, /fishfx use <n> <slot>`); }
  if (a[0] === "use" || a[0] === "off") {
    const n = a[0] === "use" ? Math.trunc(Number(a[1])) : 0;
    const slot = String(a[0] === "use" ? a[2] || "splash" : a[1] || "").toLowerCase();
    if (!FX_SLOTS.includes(slot)) return say(p, `Slot must be one of: ${FX_SLOTS.join(", ")}`);
    if (a[0] === "use" && !(n >= 1 && n <= L.length)) return say(p, `Number must be 1-${L.length}.`);
    config.fx[slot] = a[0] === "use" ? L[n - 1] : "";
    save("config");
    log("fishFx", p, null, { slot, path: config.fx[slot] });
    return say(p, `Saved. ${slotsLine()}`);
  }
  let n;
  if (a[0] === "add") {
    const path = a[1] || "";
    if (!isGamePath(path)) return say(p, "Path must look like /Game/VFX/.../Name.Name");
    if (!L.includes(path)) { if (L.length >= 100) return say(p, "List is full (100)."); L.push(path); save("config"); }
    n = L.indexOf(path) + 1;
  } else if (a[0] && Number(a[0]) >= 1) n = Math.min(L.length, Math.trunc(Number(a[0])));
  else n = ((fxTry.get(p.id) || 0) % L.length) + 1;
  fxTry.set(p.id, n);
  const at = locOf(p);
  if (!at) return say(p, "Cannot read your position.");
  const yr = (at.yaw * Math.PI) / 180;
  const r = fxAt(L[n - 1], { x: at.x + Math.cos(yr) * config.leap.aheadCm, y: at.y + Math.sin(yr) * config.leap.aheadCm, z: at.z - 20 }, config.fx.scale);
  say(p, `#${n}/${L.length} ${fxName(L[n - 1])} - ${fxOk(r) ? "shown in front of you (if you see nothing, the game has no such effect)" : `NOT shown: ${r}`}`);
  say(p, `Like it? /fishfx use ${n} splash (or trail / hand / rare)`);
}
const COMMANDS = {
  fishcheck: (p) => { for (const l of checkLines(p)) say(p, l); },
  fishbag: (p) => {
    const list = fishItems(p);
    if (!list.length) return say(p, bag() ? "No fish in your bag." : "Portkey_Bag not running.");
    let total = 0;
    for (const { itemId, n, x } of list) { total += priceOf(itemId) * n; say(p, `${enName(x)} [${TIER_EN[x.fish.tier]}] x${n} = ${priceOf(itemId) * n}`); }
    say(p, `Total value: ${total}. Type /fishsell to sell all.`);
  },
  fishsell: (p) => {
    const r = sell(p, fishItems(p).map((x) => [x.itemId, x.n]));
    say(p, r.ok ? `Sold ${r.n} fish for ${r.total}.` : "No fish to sell.");
  },
  fishspot: spotAdd,
  fishfx: fishFx,
  fishleap: (p, args) => {
    if (!can(p, "fishAdmin")) return say(p, "No permission (sixski-admin rank needs Portkey_Fishing > fishAdmin).");
    const tier = TIERS.includes(String(args && args[0])) ? String(args[0]) : "rare";
    const r = worldLeap(p, tier);
    send(p, "pkfish:leap", { tier, sound: config.leap.sound ? config.leap.volume : 0 });
    say(p, r === "ok" ? "Fish leap: a fish should jump out in front of you and fly to you. Screen leap shown too." : `Fish leap in world did not run: ${r}. Screen leap shown only.`);
  },
  fishspotdel: spotDel,
  fishspots: (p) => {
    if (!config.spots.length) return say(p, "No fishing spots yet. Admin: stand at the water and type /fishspot");
    const at = posOf(p);
    for (const s of config.spots) say(p, `${s.name}: ${Math.round(s.x)}, ${Math.round(s.y)}, ${Math.round(s.z)} range ${Math.round(radiusCm(s) / 100)}m${at ? ` - ${Math.round(dist(at, s) / 100)}m away` : ""}`);
  },
};
Events.on("chatCommand", (player, message, command, args) => {
  const fn = COMMANDS[String(command || "").toLowerCase()];
  if (!fn) return;
  try { fn(player, Array.isArray(args) && args.length ? args.map(String) : String(message || "").trim().split(/\s+/).slice(1)); }
  catch (e) { console.error(`[${RES}] /${command} failed: ${e && e.message}`); say(player, `/${command} failed: ${e && e.message}`); }
});

// ---------------------------------------------------------------------
// สิทธิ์ใน sixski-admin + API ให้ resource อื่น: Exports.get("Portkey_Fishing", "api")
// ---------------------------------------------------------------------
let permsDone = false;
function registerPerms() {
  if (permsDone) return;
  const H = host();
  if (!H || typeof H.registerPerms !== "function") return;
  try { H.registerPerms(RES, [["fishAdmin", "ตั้ง / ลบจุดตกปลา (/fishspot /fishspotdel)"]], "ตกปลา"); permsDone = true; } catch (e) { warnOnce("perms", `registerPerms failed: ${e && e.message}`); }
}
registerPerms();
const permTimer = setInterval(() => { registerPerms(); }, 5000);

Exports.register("api", {
  version: VERSION,
  /** ราคาขายของไอเท็มปลา (0 = ไม่ใช่ปลา) */
  priceOf: (itemId) => priceOf(itemId),
  isFish: (itemId) => itemIndex.has(itemId),
  /** สถิติตกปลาของตัวละคร { caught, byFish, earned } */
  statsOf: (p) => { const r = rec(p); return { caught: r.caught || 0, byFish: { ...r.byFish }, earned: r.earned || 0 }; },
  spots: () => config.spots.map((s) => ({ ...s })),
});

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  clearInterval(tickTimer); clearInterval(permTimer);
  for (const v of leaping.values()) { clearInterval(v.timer); try { WorldObject.destroy(v.key); } catch { /* ไม่มีแล้ว */ } }
  leaping.clear();
  try { const B = bag(); if (B && typeof B.unregisterItemMenu === "function") B.unregisterItemMenu(RES); } catch { /* ไม่เป็นไร */ }
  saveAllNow();
});

registerItems();
console.log(`[${RES}] v${VERSION} ready - ${config.spots.length} spots, ${config.fish.length} fish, bag ${bag() ? "OK" : "not found yet"}`);
