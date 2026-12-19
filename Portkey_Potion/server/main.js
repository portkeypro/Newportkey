// =====================================================================
// Portkey_Potion (ฝั่งเซิร์ฟเวอร์)  v1.0.0 — ปรุงยาแบบเกม Hogwarts Legacy
// - โต๊ะปรุงยา: แอดมินยืนตรงที่อยากวางแล้วพิมพ์ /potionstation (วางโต๊ะปรุงยาของเกม BP_PotionStation ให้ทุกคนเห็น)
// - เดินไปที่โต๊ะ กด F = เปิดหน้าปรุงยา · เลือกสูตร → หักวัตถุดิบในกระเป๋า → ตัวละครใส่วัตถุดิบลงหม้อ → รอเวลาปรุง
// - ปรุงเสร็จ: ขึ้นข้อความบอก · กลับไปที่โต๊ะปรุงยาโต๊ะไหนก็ได้ กด F › เก็บยา → ยาเข้ากระเป๋า Portkey_Bag
// - สูตร วัตถุดิบ ตามเกม (Wiggenweld, Edurus, Maxima, Focus, Invisibility, Thunderbrew, Felix Felicis)
//   วัตถุดิบ 3 อย่างใช้ชิ้นเดียวกับเหยื่อตกปลา (แมลงปีกลูกไม้ · น้ำฮอร์คลัมป์ · น้ำปลิง)
// - ยาในกระเป๋า คลิกขวา › ดื่ม = ฮีล / มานา / พลังงาน ตามที่ตั้งในสูตร
// - ยาที่กำลังปรุงผูกกับตัวละคร (บัญชี + ชื่อตัวละคร) ไม่ใช่เลข id ที่เซิร์ฟแจก ออกเกมแล้วเข้าใหม่ยังอยู่ เวลายังเดินต่อ
// - คำสั่งแชทเป็นภาษาอังกฤษ (แชทเกมไม่มีฟอนต์ไทย):
//   /potioncheck · /potionstation [ชื่อ] · /potionstationdel · /potionstations · /potionmodel [game|table] · /potionkit · /potiondone
// ข้อมูล: data\Portkey_Potion\ (config.json, players.json)
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "Portkey_Potion";
const VERSION = "1.0.0";
const TICK_MS = 2000;
const BAG = "Portkey_Bag";
const HOST = "sixski-admin";
const ING_CATEGORY = { id: "potioning", label: "วัตถุดิบปรุงยา", icon: "🌿" };
const POTION_CATEGORY = { id: "potion", label: "ยา", icon: "🧪" };
const NO_PERM = "No permission (sixski-admin rank needs Portkey_Potion > potionAdmin).";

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
const DATA_DIR = (typeof globalThis.__PKPOT_DATA_DIR === "string" && globalThis.__PKPOT_DATA_DIR) || path.join(path.resolve(findResDir(), "..", ".."), "data", RES);
const FILES = { config: path.join(DATA_DIR, "config.json"), players: path.join(DATA_DIR, "players.json") };
function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); }
  catch (e) { console.error(`[${RES}] read ${path.basename(file)} failed (file kept, using defaults): ${e.message}`); return fallback; }
}
function writeJson(file, v) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file); }

// ---------------------------------------------------------------------
// ค่าตั้งต้น (แก้ได้ใน data\Portkey_Potion\config.json แล้ว restart Portkey_Potion)
// ---------------------------------------------------------------------
// โมเดลโต๊ะ: game = โต๊ะปรุงยาของเกม (Blueprint เหมือนในห้องต้องประสงค์) · table = โต๊ะธรรมดา (โมเดลนิ่ง ใช้ถ้าแบบเกมไม่ขึ้น)
const MODELS = {
  game: { label: "Game potion station (BP_PotionStation)", path: "/Game/Gameplay/Sanctuary/Blueprints/Props/BP_PotionStation.BP_PotionStation_C" },
  table: { label: "Simple potion table (static)", path: "/Game/Gameplay/Sanctuary/Meshes/Props/SM_HW_PotionTableBasic1.SM_HW_PotionTableBasic1" },
};
// วัตถุดิบ (ชื่อตามเกม) · item = id ไอเท็มในกระเป๋า
const DEFAULT_INGS = [
  { id: "horklump", label: "น้ำฮอร์คลัมป์", en: "Horklump Juice", icon: "🍄", item: "bait_horklump" },
  { id: "lacewing", label: "แมลงปีกลูกไม้", en: "Lacewing Flies", icon: "🪰", item: "bait_lacewing" },
  { id: "leech", label: "น้ำปลิง", en: "Leech Juice", icon: "🩸", item: "bait_leech" },
  { id: "dittany", label: "ใบดิตตานี", en: "Dittany Leaves", icon: "🌿", item: "ing_dittany" },
  { id: "ashwinder", label: "ไข่แอชวินเดอร์", en: "Ashwinder Eggs", icon: "🥚", item: "ing_ashwinder" },
  { id: "mongrel", label: "ขนสุนัขพันทาง", en: "Mongrel Fur", icon: "🐕", item: "ing_mongrel" },
  { id: "spiderfang", label: "เขี้ยวแมงมุม", en: "Spider Fang", icon: "🕷️", item: "ing_spiderfang" },
  { id: "toadstool", label: "หมวกเห็ดกระโดด", en: "Leaping Toadstool Caps", icon: "🍄", item: "ing_toadstool" },
  { id: "knotgrass", label: "กิ่งหญ้าน็อต", en: "Knotgrass Sprig", icon: "🌾", item: "ing_knotgrass" },
  { id: "trollbogey", label: "ขี้มูกโทรลล์", en: "Troll Bogeys", icon: "🟢", item: "ing_trollbogey" },
  { id: "fluxweed", label: "ลำต้นฟลักซ์วีด", en: "Fluxweed Stem", icon: "🌱", item: "ing_fluxweed" },
  { id: "dugbog", label: "ลิ้นดักบ็อก", en: "Dugbog Tongue", icon: "👅", item: "ing_dugbog" },
  { id: "shrivelfig", label: "ผลชรีเวลฟิก", en: "Shrivelfig Fruit", icon: "🍐", item: "ing_shrivelfig" },
  { id: "stench", label: "กลิ่นศพ", en: "Stench of the Dead", icon: "💀", item: "ing_stench" },
];
// สูตร (วัตถุดิบตามเกม) · secs = เวลาปรุง · yield = ได้กี่ขวด · effects = ผลตอนดื่ม (heal เลือด · mana มานา · energy พลังงาน rp-needs)
const DEFAULT_RECIPES = [
  { id: "wiggenweld", label: "ยาวิกเกนเวลด์", en: "Wiggenweld Potion", icon: "🧪", secs: 60, yield: 1, ings: { horklump: 1, dittany: 1 }, effects: { heal: 400 }, desc: "ฟื้นเลือด" },
  { id: "edurus", label: "ยาอีดูรัส", en: "Edurus Potion", icon: "🛡️", secs: 90, yield: 1, ings: { ashwinder: 1, mongrel: 1 }, effects: { heal: 150, energy: 10 }, desc: "ผิวแข็งดั่งหิน" },
  { id: "maxima", label: "ยาแม็กซิมา", en: "Maxima Potion", icon: "💪", secs: 120, yield: 1, ings: { leech: 1, spiderfang: 1 }, effects: { energy: 30 }, desc: "พลังเวทแรงขึ้น" },
  { id: "focus", label: "ยาโฟกัส", en: "Focus Potion", icon: "🔮", secs: 150, yield: 1, ings: { lacewing: 1, fluxweed: 1, dugbog: 1 }, effects: { mana: 60 }, desc: "ฟื้นมานา" },
  { id: "invisibility", label: "ยาล่องหน", en: "Invisibility Potion", icon: "👻", secs: 180, yield: 1, ings: { toadstool: 1, knotgrass: 1, trollbogey: 1 }, effects: { energy: 20 }, desc: "ซ่อนตัว" },
  { id: "thunderbrew", label: "ยาธันเดอร์บรูว์", en: "Thunderbrew", icon: "⛈️", secs: 180, yield: 1, ings: { leech: 1, shrivelfig: 1, stench: 1 }, effects: { mana: 30, energy: 20 }, desc: "พายุเวทมนตร์" },
  { id: "felix", label: "ยาเฟลิกซ์ เฟลิซิส", en: "Felix Felicis", icon: "🍀", secs: 300, yield: 1, ings: { lacewing: 1, fluxweed: 1 }, effects: { heal: 200, mana: 40, energy: 40 }, desc: "ยานำโชค" },
];
// ท่าของเกม: ใส่วัตถุดิบที่โต๊ะปรุงยา (ห้องเรียนปรุงยา) · ดื่มยา
const ANIM = "/Game/Animation/Human/Stations/Activities/Classes/Potions/";
const DEFAULT_CONFIG = {
  key: "f", stationRadiusM: 2.5, model: "game", maxBrews: 2, stirSec: 4, potionWeight: 1, ingWeight: 0,
  stirAnims: [1, 2, 3, 4].map((n) => `${ANIM}STU_STN_STND_PotionTable_AddIngredients_v0${n}_anm.STU_STN_STND_PotionTable_AddIngredients_v0${n}_anm`),
  drinkAnim: "/Game/Animation/Human/Human_F/HuF_Env_IntrAct_Drink_Water_anm.HuF_Env_IntrAct_Drink_Water_anm", drinkSec: 2.5,
  stations: [], ingredients: DEFAULT_INGS, recipes: DEFAULT_RECIPES,
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const int = (v, lo, hi, d) => Math.trunc(num(v, lo, hi, d));
const ID_RX = /^[a-z0-9_]{2,40}$/;
const isGamePath = (p) => /^\/Game\/[A-Za-z0-9_\/.\-]+$/.test(String(p || ""));
const str = (v, n, d = "") => (String(v ?? "").trim().slice(0, n) || d);

function cleanConfig(raw) {
  const c = { ...clone(DEFAULT_CONFIG), ...(raw && typeof raw === "object" ? raw : {}) };
  c.key = /^[a-z0-9]$/.test(String(c.key || "")) ? String(c.key) : "f";
  c.stationRadiusM = num(c.stationRadiusM, 1, 20, 2.5);
  c.model = MODELS[c.model] || isGamePath(c.model) ? String(c.model) : "game";
  c.maxBrews = int(c.maxBrews, 1, 10, 2);
  c.stirSec = num(c.stirSec, 0, 30, 4);
  c.potionWeight = int(c.potionWeight, 0, 100, 1);
  c.ingWeight = int(c.ingWeight, 0, 100, 0);
  c.stirAnims = (Array.isArray(c.stirAnims) ? c.stirAnims : []).filter(isGamePath).slice(0, 10);
  c.drinkAnim = isGamePath(c.drinkAnim) ? c.drinkAnim : "";
  c.drinkSec = num(c.drinkSec, 0.5, 15, 2.5);
  c.stations = (Array.isArray(c.stations) ? c.stations : []).filter((s) => s && Number.isFinite(Number(s.x)) && Number.isFinite(Number(s.y)) && Number.isFinite(Number(s.z)))
    .map((s, i) => ({ id: ID_RX.test(String(s.id || "")) ? String(s.id) : `st${i + 1}`, name: str(s.name, 30, `Station ${i + 1}`), x: Math.round(+s.x), y: Math.round(+s.y), z: Math.round(+s.z), yaw: num(s.yaw, -360, 360, 0), areaId: str(s.areaId, 40, "Overland") }));
  const ings = (Array.isArray(c.ingredients) && c.ingredients.length ? c.ingredients : DEFAULT_INGS).filter((g) => g && ID_RX.test(String(g.id || "")) && ID_RX.test(String(g.item || "")));
  c.ingredients = ings.map((g) => ({ id: String(g.id), label: str(g.label, 40, g.id), en: str(g.en, 40, g.id), icon: str(g.icon, 8, "🌿"), item: String(g.item) }));
  const ingIds = new Set(c.ingredients.map((g) => g.id));
  const recs = (Array.isArray(c.recipes) && c.recipes.length ? c.recipes : DEFAULT_RECIPES).filter((r) => r && ID_RX.test(String(r.id || "")));
  c.recipes = recs.map((r) => {
    const ingsOut = {};
    for (const [k, v] of Object.entries(r.ings && typeof r.ings === "object" ? r.ings : {})) if (ingIds.has(k)) { const n = int(v, 0, 99, 0); if (n > 0) ingsOut[k] = n; }
    const e = r.effects && typeof r.effects === "object" ? r.effects : {};
    return { id: String(r.id), label: str(r.label, 40, r.id), en: str(r.en, 40, r.id), icon: str(r.icon, 8, "🧪"), desc: str(r.desc, 80),
      secs: int(r.secs, 0, 86400, 60), yield: int(r.yield, 1, 99, 1), ings: ingsOut,
      effects: { heal: int(e.heal, 0, 1000000, 0), mana: int(e.mana, -100000, 100000, 0), energy: int(e.energy, -100, 100, 0) }, off: !!r.off };
  }).filter((r) => Object.keys(r.ings).length);
  // ลบ id สถานีซ้ำ
  const seen = new Set();
  for (const s of c.stations) { let id = s.id, n = 1; while (seen.has(id)) id = `${s.id}_${++n}`; s.id = id; seen.add(id); }
  return c;
}

const rawConfig = readJson(FILES.config, null);
let config = cleanConfig(rawConfig);
let players = readJson(FILES.players, {});
if (!players || typeof players !== "object" || Array.isArray(players)) players = {};
const dirty = new Set();
function save(which) { dirty.add(which); }
function saveAllNow() {
  for (const w of dirty) { try { writeJson(FILES[w], w === "config" ? config : players); } catch (e) { console.error(`[${RES}] save ${w} failed: ${e.message}`); } }
  dirty.clear();
}
// ไม่มีไฟล์ = เขียนค่าตั้งต้น · ค่าในไฟล์ผิดถูกแก้ = เขียนค่าที่แก้แล้ว (ไฟล์อ่านไม่ออกเก็บไว้ ไม่เขียนทับ)
if (!fs.existsSync(FILES.config) || (rawConfig && JSON.stringify(rawConfig) !== JSON.stringify(config))) save("config");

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
// ตัวละคร = บัญชี + ชื่อตัวละคร (ไม่ใช้ player id ที่เปลี่ยนทุกครั้งที่เข้าเกม)
const charKey = (p) => { let a = ""; try { a = String(p.accountId || ""); } catch { /* ไม่มี */ } return `${a || "noacc"}|${nameOf(p)}`; };
function rec(p) {
  const k = charKey(p);
  let r = players[k];
  if (!r || typeof r !== "object") { r = players[k] = { name: nameOf(p), brews: [], brewed: 0, byRecipe: {} }; save("players"); }
  if (!Array.isArray(r.brews)) r.brews = [];
  if (!r.byRecipe || typeof r.byRecipe !== "object") r.byRecipe = {};
  return r;
}
function posOf(p) {
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z }; } catch { /* ไม่มี */ }
  try { const a = typeof p.getPosition === "function" ? p.getPosition() : null; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z }; } catch { /* ไม่มี */ }
  return null;
}
function locOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; if (l && Number.isFinite(Number(l.x))) return { x: +l.x, y: +l.y, z: +l.z, yaw: Number(l.yaw) || 0, areaId: l.areaId || "Overland" }; } catch { /* ยังไม่พร้อม */ }
  const a = posOf(p);
  return a ? { ...a, yaw: 0, areaId: "Overland" } : null;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z - b.z) * 0.5);
const radiusCm = () => config.stationRadiusM * 100;
function stationNear(p, id) {
  const at = posOf(p);
  if (!at) return null;
  let best = null, bd = Infinity;
  for (const s of config.stations) { if (id && s.id !== id) continue; const d = dist(at, s); if (d <= radiusCm() + 100 && d < bd) { bd = d; best = s; } }
  return best;
}
function say(p, text) { try { p.sendChat(`[Potion] ${text}`); } catch (e) { warnOnce("chat", `sendChat failed: ${e && e.message}`); } }
// ข้อความภาษาไทยขึ้นกลางจอ (หน้า ui/hud.html) ไม่ใช้แชท เพราะแชทเกมไม่มีฟอนต์ไทย
const notify = (p, msg, kind = "info") => send(p, "pkpot:notify", { msg, kind });

let bagApi = null, hostApi = null;
function bag() { if (!bagApi) { try { bagApi = Exports.get(BAG, "api") || null; } catch { bagApi = null; } } return bagApi && typeof bagApi.give === "function" ? bagApi : null; }
function host() { if (!hostApi) { try { hostApi = Exports.get(HOST, "api") || null; } catch { hostApi = null; } } return hostApi && typeof hostApi.can === "function" ? hostApi : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && typeof host().log === "function" && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
function needsApi() { try { const a = Exports.get("rp-needs", "api"); return a && typeof a.add === "function" ? a : null; } catch { return null; } }
function hudApi() { try { const a = Exports.get("sixski-hud", "api"); return a && typeof a.addMana === "function" ? a : null; } catch { return null; } }

const ingById = (id) => config.ingredients.find((g) => g.id === id) || null;
const recipeById = (id) => config.recipes.find((r) => r.id === id) || null;
const potionItemOf = (id) => `potion_${id}`;
const recipeOfItem = (itemId) => config.recipes.find((r) => potionItemOf(r.id) === itemId) || null;
const countOf = (p, itemId) => { try { const B = bag(); return B ? B.count(p, itemId) || 0 : 0; } catch { return 0; } };
const fmtSec = (s) => { s = Math.max(0, Math.ceil(s)); const m = Math.floor(s / 60), x = s % 60; return m ? `${m}:${String(x).padStart(2, "0")}` : `${x} วิ`; };

// ---------------------------------------------------------------------
// ไอเท็มในกระเป๋า: วัตถุดิบ + ยา · คลิกขวาที่ยา › ดื่ม
// ---------------------------------------------------------------------
let itemsReady = false, menuReady = false;
function effectText(e) {
  const out = [];
  if (e.heal) out.push(`เลือด +${e.heal}`);
  if (e.mana) out.push(`มานา ${e.mana > 0 ? "+" : ""}${e.mana}`);
  if (e.energy) out.push(`พลังงาน ${e.energy > 0 ? "+" : ""}${e.energy}`);
  return out.join(" · ");
}
function registerItems() {
  const B = bag();
  if (!B) return false;
  try {
    if (!itemsReady && typeof B.registerItem === "function") {
      if (typeof B.ensureCategory === "function") { B.ensureCategory(ING_CATEGORY); B.ensureCategory(POTION_CATEGORY); }
      for (const g of config.ingredients) {
        // ของที่ resource อื่นสร้างไว้แล้ว (เช่น เหยื่อตกปลา) ไม่ทับชื่อ/หมวดของเขา
        const exists = typeof B.items === "function" && B.items().some((x) => x.id === g.item);
        if (exists) continue;
        B.registerItem(g.item, { label: g.label, icon: g.icon, category: ING_CATEGORY.id, weight: config.ingWeight, maxStack: 99,
          desc: `วัตถุดิบปรุงยา (${g.en}) · ใช้ที่โต๊ะปรุงยา กด F`, managedBy: RES });
      }
      for (const r of config.recipes) {
        const fx = effectText(r.effects);
        B.registerItem(potionItemOf(r.id), { label: r.label, icon: r.icon, category: POTION_CATEGORY.id, weight: config.potionWeight, maxStack: 20,
          desc: `${r.en}${r.desc ? ` · ${r.desc}` : ""}${fx ? ` · ดื่มแล้ว ${fx}` : ""} (คลิกขวา › ดื่ม)`.slice(0, 200), managedBy: RES });
      }
      itemsReady = true;
    }
    if (!menuReady && typeof B.registerItemMenu === "function") {
      B.registerItemMenu(RES, { list: menuList, run: menuRun });
      menuReady = true;
    }
  } catch (e) { warnOnce("register", `register items in ${BAG} failed: ${e && e.message}`); return false; }
  return itemsReady;
}
function menuList(p, itemId) { return recipeOfItem(itemId) ? [{ key: "drink", name: "ดื่ม" }] : []; }
const drinkCd = new Map(); // charKey -> เวลาที่ดื่มได้อีก
function menuRun(p, itemId, key) { if (key === "drink") drink(p, itemId); }
function drink(p, itemId) {
  const r = recipeOfItem(itemId), B = bag();
  if (!r || !B) return false;
  const k = charKey(p);
  if ((drinkCd.get(k) || 0) > now()) { notify(p, "เพิ่งดื่มไป รอสักครู่", "bad"); return false; }
  if (!B.take(p, itemId, 1)) { notify(p, `ไม่มี${r.label}ในกระเป๋า`, "bad"); return false; }
  drinkCd.set(k, now() + config.drinkSec * 1000);
  const e = r.effects;
  if (e.heal) {
    try {
      const max = Number(p.maxHealth) || 1000, cur = Number(p.health);
      p.setHealth(Number.isFinite(cur) && cur > 0 ? Math.min(max, cur + e.heal) : max);
    } catch (ex) { warnOnce("heal", `heal failed: ${ex && ex.message}`); }
  }
  if (e.mana) { const h = hudApi(); if (h) { try { h.addMana(p, e.mana); } catch (ex) { warnOnce("mana", `addMana failed: ${ex && ex.message}`); } } else warnOnce("mana0", "sixski-hud is not running, mana skipped"); }
  if (e.energy) { const n = needsApi(); if (n) { try { n.add(p, "energy", e.energy); } catch (ex) { warnOnce("energy", `rp-needs add failed: ${ex && ex.message}`); } } else warnOnce("energy0", "rp-needs is not running, energy skipped"); }
  try { if (typeof B.closeBag === "function") B.closeBag(p); } catch { /* ไม่เป็นไร */ }
  send(p, "pkpot:anim", { clips: config.drinkAnim ? [config.drinkAnim] : [], ms: config.drinkSec * 1000 });
  const fx = effectText(e);
  notify(p, `${r.icon} ดื่ม${r.label}${fx ? ` · ${fx}` : ""}`, "good");
  log("potionDrink", p, null, { potion: r.id });
  return true;
}

// ---------------------------------------------------------------------
// โต๊ะปรุงยาในโลก (WorldObject ทุกคนเห็น)
// ---------------------------------------------------------------------
const hasWorldObject = () => typeof WorldObject !== "undefined" && WorldObject && typeof WorldObject.create === "function";
const modelPath = () => (MODELS[config.model] ? MODELS[config.model].path : config.model);
const objKey = (s) => `pkpot_${s.id}`;
const spawned = new Map(); // station.id -> "ok" | ข้อความผิดพลาด
function despawn(s) { if (!spawned.has(s.id)) return; spawned.delete(s.id); try { WorldObject.destroy(objKey(s)); } catch { /* ไม่มีแล้ว */ } }
function spawn(s) {
  despawn(s);
  if (!hasWorldObject()) { spawned.set(s.id, "no WorldObject API"); return; }
  try {
    const w = WorldObject.create(objKey(s), modelPath(), { x: s.x, y: s.y, z: s.z, yaw: s.yaw, scale: 1, collision: true, streamRange: 30000 });
    try { if (w && s.areaId && s.areaId !== "Overland" && typeof w.setVirtualWorld === "function") w.setVirtualWorld(s.areaId); } catch { /* ไม่เป็นไร */ }
    spawned.set(s.id, "ok");
  } catch (e) { spawned.set(s.id, `create failed: ${e && e.message}`); warnOnce(`spawn:${s.id}`, `spawn station ${s.id} failed: ${e && e.message}`); }
}
function spawnAll() { for (const s of config.stations) spawn(s); }
// โต๊ะอยู่หน้าผู้เล่น 1.2 เมตร (ไม่ทับตัว) หันเข้าหาผู้เล่น
function stationAt(loc) {
  const yr = (loc.yaw * Math.PI) / 180;
  return { x: Math.round(loc.x + Math.cos(yr) * 120), y: Math.round(loc.y + Math.sin(yr) * 120), z: Math.round(loc.z - 90), yaw: Math.round(((loc.yaw + 180 + 540) % 360) - 180) };
}
const stationList = () => config.stations.map((s) => ({ id: s.id, name: s.name, x: s.x, y: s.y, z: s.z, r: radiusCm() + 100 }));
function pushStations(p) { send(p, "pkpot:stations", { list: stationList(), key: config.key }); }
function pushStationsAll() { for (const p of all()) pushStations(p); }

// ---------------------------------------------------------------------
// ปรุงยา
// ---------------------------------------------------------------------
function ingView(p, r) {
  return Object.entries(r.ings).map(([id, need]) => { const g = ingById(id); return { id, label: g ? g.label : id, en: g ? g.en : id, icon: g ? g.icon : "🌿", need, have: g ? countOf(p, g.item) : 0 }; });
}
function uiData(p, st) {
  const R = rec(p), t = now();
  return {
    station: st ? { id: st.id, name: st.name } : null, max: config.maxBrews,
    recipes: config.recipes.filter((r) => !r.off).map((r) => { const ings = ingView(p, r); return { id: r.id, label: r.label, en: r.en, icon: r.icon, desc: r.desc, secs: r.secs, yield: r.yield, fx: effectText(r.effects), ings, can: ings.every((x) => x.have >= x.need) }; }),
    brews: R.brews.map((b, i) => { const r = recipeById(b.recipe); return { i, recipe: b.recipe, label: r ? r.label : b.recipe, icon: r ? r.icon : "🧪", qty: b.qty, left: Math.max(0, Math.ceil((b.end - t) / 1000)), total: Math.max(1, Math.round((b.end - b.start) / 1000)) }; }),
  };
}
const openUi = new Map(); // player.id -> station.id
function pushUi(p) { const id = openUi.get(p.id); if (!id) return; const st = config.stations.find((s) => s.id === id); if (!st) { openUi.delete(p.id); send(p, "pkpot:close", {}); return; } send(p, "pkpot:ui", uiData(p, st)); }
function open(p, id) {
  const st = stationNear(p, id);
  if (!st) { notify(p, "อยู่ไกลโต๊ะปรุงยาเกินไป", "bad"); return false; }
  if (!bag()) { notify(p, "ระบบกระเป๋าไม่ทำงาน ปรุงยาไม่ได้ (แจ้งแอดมิน)", "bad"); return false; }
  registerItems();
  openUi.set(p.id, st.id);
  pushUi(p);
  return true;
}
const busy = new Map(); // player.id -> เวลาที่ใส่วัตถุดิบเสร็จ (กันกดรัว)
function brew(p, recipeId) {
  const stId = openUi.get(p.id);
  const st = stId && stationNear(p, stId);
  if (!st) { notify(p, "อยู่ไกลโต๊ะปรุงยาเกินไป", "bad"); return { ok: false, why: "far" }; }
  const B = bag();
  if (!B) { notify(p, "ระบบกระเป๋าไม่ทำงาน", "bad"); return { ok: false, why: "bag" }; }
  const r = recipeById(String(recipeId || ""));
  if (!r || r.off) { notify(p, "ไม่มีสูตรนี้", "bad"); return { ok: false, why: "recipe" }; }
  if ((busy.get(p.id) || 0) > now()) return { ok: false, why: "busy" };
  const R = rec(p);
  if (R.brews.length >= config.maxBrews) { notify(p, `ปรุงพร้อมกันได้ ${config.maxBrews} หม้อ รอให้เสร็จแล้วเก็บก่อน`, "bad"); return { ok: false, why: "full" }; }
  const need = Object.entries(r.ings).map(([id, n]) => ({ g: ingById(id), n }));
  const miss = need.filter((x) => !x.g || countOf(p, x.g.item) < x.n);
  if (miss.length) { notify(p, `วัตถุดิบไม่พอ: ${miss.map((x) => (x.g ? x.g.label : "?")).join(", ")}`, "bad"); return { ok: false, why: "ings" }; }
  // หักทีละอย่าง ถ้าพลาดกลางทาง คืนของที่หักไปแล้ว
  const taken = [];
  for (const x of need) {
    if (B.take(p, x.g.item, x.n)) { taken.push(x); continue; }
    for (const t of taken) { try { B.give(p, t.g.item, t.n); } catch { /* ไม่เป็นไร */ } }
    notify(p, "หักวัตถุดิบไม่สำเร็จ ลองใหม่อีกครั้ง", "bad");
    return { ok: false, why: "take" };
  }
  const t = now();
  R.brews.push({ recipe: r.id, qty: r.yield, start: t, end: t + r.secs * 1000, told: r.secs <= 0 });
  save("players");
  busy.set(p.id, t + config.stirSec * 1000);
  if (config.stirSec > 0 && config.stirAnims.length) send(p, "pkpot:anim", { clips: config.stirAnims, ms: config.stirSec * 1000, yaw: faceYaw(p, st) });
  notify(p, `${r.icon} เริ่มปรุง${r.label} · เสร็จใน ${fmtSec(r.secs)}`, "good");
  log("potionBrew", p, null, { potion: r.id });
  pushUi(p);
  return { ok: true };
}
// หันหน้าเข้าโต๊ะตอนใส่วัตถุดิบ
function faceYaw(p, st) { const at = posOf(p); return at ? Math.round((Math.atan2(st.y - at.y, st.x - at.x) * 180) / Math.PI) : null; }
function collect(p) {
  const stId = openUi.get(p.id);
  if (!stId || !stationNear(p, stId)) { notify(p, "อยู่ไกลโต๊ะปรุงยาเกินไป", "bad"); return { ok: false, n: 0 }; }
  const B = bag();
  if (!B) { notify(p, "ระบบกระเป๋าไม่ทำงาน", "bad"); return { ok: false, n: 0 }; }
  registerItems();
  const R = rec(p), t = now(), got = [];
  let full = "";
  R.brews = R.brews.filter((b) => {
    if (b.end > t) return true;
    const r = recipeById(b.recipe);
    if (!r) return false; // สูตรถูกลบไปแล้ว
    const res = B.give(p, potionItemOf(r.id), b.qty);
    if (res && res.ok === false) { full = res.msg || "กระเป๋าเต็ม"; return true; }
    got.push(`${r.icon} ${r.label} x${b.qty}`);
    R.brewed = (R.brewed || 0) + b.qty;
    R.byRecipe[r.id] = (R.byRecipe[r.id] || 0) + b.qty;
    return false;
  });
  save("players");
  if (got.length) { notify(p, `เก็บยา: ${got.join(" · ")}`, "good"); log("potionCollect", p, null, { got }); }
  if (full) notify(p, `เก็บไม่ได้บางขวด: ${full}`, "bad");
  else if (!got.length) notify(p, "ยังไม่มียาที่ปรุงเสร็จ", "bad");
  pushUi(p);
  return { ok: got.length > 0, n: got.length };
}
// ปรุงเสร็จ → บอกผู้เล่น (ครั้งเดียว) · หน้าปรุงยาที่เปิดอยู่อัปเดตเวลา
function tick() {
  const t = now();
  for (const p of all()) {
    let r;
    try { r = players[charKey(p)]; } catch { r = null; }
    if (r && Array.isArray(r.brews)) for (const b of r.brews) {
      if (b.told || b.end > t) continue;
      b.told = true; save("players");
      const x = recipeById(b.recipe);
      notify(p, `${x ? x.icon : "🧪"} ${x ? x.label : "ยา"}ปรุงเสร็จแล้ว ไปเก็บที่โต๊ะปรุงยา (กด ${config.key.toUpperCase()})`, "good");
      if (openUi.has(p.id)) pushUi(p);
    }
    // เดินออกห่างโต๊ะ = ปิดหน้าปรุงยา (เวลานับถอยหลังหน้าเว็บนับเอง ไม่ต้องส่งซ้ำทุกรอบ)
    if (openUi.has(p.id) && !stationNear(p, openUi.get(p.id))) { openUi.delete(p.id); send(p, "pkpot:close", {}); }
  }
  if (dirty.size) saveAllNow();
}
const tickTimer = setInterval(() => { try { tick(); } catch (e) { warnOnce("tick", `tick failed: ${e && e.message}`); } }, TICK_MS);

Events.onClient("pkpot:hello", (p) => { pushStations(p); });
Events.onClient("pkpot:open", (p, raw) => { const d = parse(raw); try { open(p, String(d.id || "")); } catch (e) { console.error(`[${RES}] open failed for ${nameOf(p)}: ${e && e.message}`); } });
Events.onClient("pkpot:brew", (p, raw) => { const d = parse(raw); try { const r = brew(p, d.recipe); if (!r.ok) pushUi(p); } catch (e) { console.error(`[${RES}] brew failed for ${nameOf(p)}: ${e && e.message}`); } });
Events.onClient("pkpot:collect", (p) => { try { collect(p); } catch (e) { console.error(`[${RES}] collect failed for ${nameOf(p)}: ${e && e.message}`); } });
Events.onClient("pkpot:close", (p) => { openUi.delete(p.id); });
Events.on("playerDisconnect", (p) => { if (p) { openUi.delete(p.id); busy.delete(p.id); } });

// ---------------------------------------------------------------------
// คำสั่งแชท (ภาษาอังกฤษ: แชทเกมไม่มีฟอนต์ไทย)
// ---------------------------------------------------------------------
function checkLines(p) {
  const B = bag(), R = rec(p), at = posOf(p), t = now();
  let nearest = null;
  if (at) for (const s of config.stations) { const d = dist(at, s); if (!nearest || d < nearest.d) nearest = { s, d }; }
  const out = [`Portkey_Potion v${VERSION} - character: ${nameOf(p)}`];
  out.push(`Bag (Portkey_Bag): ${B ? `OK v${B.version || "?"}` : "FAIL - Portkey_Bag not running"} - items: ${itemsReady ? "OK" : "FAIL"}, right-click drink: ${menuReady ? "OK" : "FAIL"}`);
  out.push(`Admin (sixski-admin): ${host() ? "OK" : "FAIL - not running"} - you can place stations: ${can(p, "potionAdmin") ? "YES" : "NO"}`);
  out.push(`Stations: ${config.stations.length} - model ${MODELS[config.model] ? config.model : "custom"} - ${hasWorldObject() ? "WorldObject OK" : "FAIL - no WorldObject API"}${nearest ? ` - nearest "${nearest.s.name}" ${Math.round(nearest.d / 100)}m (${spawned.get(nearest.s.id) || "not spawned"})` : ""} - here: ${stationNear(p) ? "YES" : "NO"}`);
  out.push(`Recipes: ${config.recipes.length} - brewing ${R.brews.length}/${config.maxBrews}${R.brews.length ? ": " + R.brews.map((b) => `${(recipeById(b.recipe) || {}).en || b.recipe} ${b.end > t ? `${Math.ceil((b.end - t) / 1000)}s left` : "READY"}`).join(", ") : ""}`);
  out.push(`Brewed total: ${R.brewed || 0} - heal OK, mana ${hudApi() ? "OK" : "OFF (sixski-hud)"}, energy ${needsApi() ? "OK" : "OFF (rp-needs)"}`);
  return out;
}
function stationAdd(p, args) {
  if (!can(p, "potionAdmin")) return say(p, NO_PERM);
  const loc = locOf(p);
  if (!loc) return say(p, "Cannot read your position.");
  let n = config.stations.length + 1;
  while (config.stations.some((s) => s.id === `st${n}`)) n++;
  const name = (args || []).join(" ").trim().slice(0, 30) || `Station ${n}`;
  const s = { id: `st${n}`, name, ...stationAt(loc), areaId: loc.areaId || "Overland" };
  config.stations.push(s);
  save("config"); saveAllNow();
  spawn(s); pushStationsAll();
  log("potionStationAdd", p, null, s);
  say(p, `Added potion station "${s.name}" in front of you (${spawned.get(s.id)}). Total ${config.stations.length}. Walk to it and press ${config.key.toUpperCase()}.`);
}
function stationDel(p) {
  if (!can(p, "potionAdmin")) return say(p, NO_PERM);
  const at = posOf(p);
  if (!at) return say(p, "Cannot read your position.");
  let best = -1, bd = 1000;
  config.stations.forEach((s, i) => { const d = dist(at, s); if (d < bd) { bd = d; best = i; } });
  if (best < 0) return say(p, "No potion station within 10m.");
  const [gone] = config.stations.splice(best, 1);
  despawn(gone);
  for (const [pid, sid] of openUi) if (sid === gone.id) openUi.delete(pid);
  save("config"); saveAllNow(); pushStationsAll();
  log("potionStationDel", p, null, gone);
  say(p, `Removed "${gone.name}". ${config.stations.length} stations left.`);
}
const COMMANDS = {
  potioncheck: (p) => { for (const l of checkLines(p)) say(p, l); },
  potionstation: stationAdd,
  potionstationdel: stationDel,
  potionstations: (p) => {
    if (!config.stations.length) return say(p, "No potion stations yet. Admin: stand where you want it and type /potionstation");
    const at = posOf(p);
    for (const s of config.stations) say(p, `${s.name}: ${s.x}, ${s.y}, ${s.z} (${spawned.get(s.id) || "not spawned"})${at ? ` - ${Math.round(dist(at, s) / 100)}m away` : ""}`);
  },
  potionmodel: (p, args) => {
    if (!can(p, "potionAdmin")) return say(p, NO_PERM);
    const m = String((args || [])[0] || "").toLowerCase();
    if (!MODELS[m]) return say(p, `Model now: ${MODELS[config.model] ? config.model : config.model}. Use /potionmodel game (game station) or /potionmodel table (simple table if the game one does not show).`);
    config.model = m; save("config"); saveAllNow(); spawnAll();
    say(p, `Model set to ${m}: ${MODELS[m].label}. ${config.stations.length} stations re-placed.`);
  },
  // แอดมิน: ให้วัตถุดิบทุกอย่างกับตัวเอง ไว้ลองปรุง
  potionkit: (p, args) => {
    if (!can(p, "potionAdmin")) return say(p, NO_PERM);
    const B = bag();
    if (!B) return say(p, "Portkey_Bag not running.");
    registerItems();
    const n = int((args || [])[0], 1, 99, 5);
    let ok = 0;
    for (const g of config.ingredients) { const r = B.give(p, g.item, n); if (!r || r.ok !== false) ok++; }
    log("potionKit", p, null, { n });
    say(p, `Gave ${n} of ${ok}/${config.ingredients.length} ingredients.${ok < config.ingredients.length ? " Some did not fit (bag full or stack limit)." : ""}`);
  },
  // แอดมิน: ยาที่ตัวเองกำลังปรุงเสร็จทันที (ไว้เทส)
  potiondone: (p) => {
    if (!can(p, "potionAdmin")) return say(p, NO_PERM);
    const R = rec(p), t = now();
    for (const b of R.brews) b.end = Math.min(b.end, t);
    save("players");
    say(p, `${R.brews.length} brews finished. Go to a station and collect.`);
  },
};
Events.on("chatCommand", (player, message, command, args) => {
  const fn = COMMANDS[String(command || "").toLowerCase()];
  if (!fn) return;
  try { fn(player, Array.isArray(args) && args.length ? args.map(String) : String(message || "").trim().split(/\s+/).slice(1)); }
  catch (e) { console.error(`[${RES}] /${command} failed: ${e && e.message}`); say(player, `/${command} failed: ${e && e.message}`); }
});

// ---------------------------------------------------------------------
// สิทธิ์ใน sixski-admin + API ให้ resource อื่น: Exports.get("Portkey_Potion", "api")
// ---------------------------------------------------------------------
let permsDone = false;
function registerPerms() {
  if (permsDone) return;
  const H = host();
  if (!H || typeof H.registerPerms !== "function") return;
  try { H.registerPerms(RES, [["potionAdmin", "ปรุงยา: วาง/ลบโต๊ะปรุงยา (/potionstation) · รับวัตถุดิบไว้ลอง (/potionkit /potiondone)"]], "ปรุงยา"); permsDone = true; } catch (e) { warnOnce("perms", `registerPerms failed: ${e && e.message}`); }
}
registerPerms();
const permTimer = setInterval(() => { registerPerms(); if (!itemsReady || !menuReady) registerItems(); }, 5000);

Exports.register("api", {
  version: VERSION,
  recipes: () => clone(config.recipes),
  ingredients: () => clone(config.ingredients),
  stations: () => config.stations.map((s) => ({ ...s })),
  /** ยาที่ตัวละครกำลังปรุง [{ recipe, qty, start, end }] */
  brewsOf: (p) => rec(p).brews.map((b) => ({ recipe: b.recipe, qty: b.qty, start: b.start, end: b.end })),
  isPotion: (itemId) => !!recipeOfItem(itemId),
  drink: (p, itemId) => drink(p, itemId),
});

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  clearInterval(tickTimer); clearInterval(permTimer);
  for (const s of config.stations) despawn(s);
  try { const B = bag(); if (B && typeof B.unregisterItemMenu === "function") B.unregisterItemMenu(RES); } catch { /* ไม่เป็นไร */ }
  saveAllNow();
});

registerItems();
spawnAll();
saveAllNow();
console.log(`[${RES}] v${VERSION} ready - ${config.stations.length} stations, ${config.recipes.length} recipes, bag ${bag() ? "OK" : "not found yet"}`);
