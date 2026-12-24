// =====================================================================
// sixski-pets (ฝั่งเซิร์ฟเวอร์)  v1.6.0 — 🐾 ฟาร์มสัตว์เลี้ยง
// 🏡 NPC ร้านขาย (กด F): ซื้อลูกสัตว์ / อาหารสัตว์ / น้ำสะอาด → เข้ากระเป๋า F5 (Portkey_Bag v1.3.1+)
// 🐾 คลิกขวาลูกสัตว์ > ปล่อยออกมาเลี้ยง (ทีละ 1 ตัว · เก็บกลับไม่ได้จนกว่าจะโต)
// 🥕💧 ให้อาหาร + น้ำ 2 รอบ (ตอนเกิด · ตอน 50%) ไม่ให้ภายในเวลา = ตาย หายไป
// 🌱 100% = กลายเป็นตัวโต → 📦 เก็บเข้ากระเป๋า → 💰 NPC รับซื้อ (กด F) ขายได้ซิกเกิ้ล
// 🌿 แอดมิน: /pet spawn <ชนิด> [จำนวน] เสกสัตว์ป่า · /pet clear · /pet clearall · /pet list
// เวลาโตและเวลารอให้อาหาร นับเฉพาะตอนผู้เล่นออนไลน์
// ข้อมูล: data\sixski-pets\ (farm.json, raise.json, settings.json)
// v1.6.0 รูปตัวโตแยกจากตัวลูก (ui/img/pet_adult_<ชนิด>.webp) · รูปอาหาร / น้ำ (pet_food / pet_water) · การ์ดไม่บอกรอบให้อาหารตอนกำลังโต
// v1.5.0 📍 เขตเลี้ยงสัตว์: มีเขต = ปล่อยได้เฉพาะในเขต · เจ้าของออกนอกเขต สัตว์รอเดินเล่นในเขต · ไม่มีเขต = ตามได้ทุกที่
// v1.4.0 รูปสัตว์อ้วนกลม (ui/img/pet_<ชนิด>.webp) ใช้ในกระเป๋า ร้าน NPC การ์ดสถานะ และหน้าแอดมิน ไม่มีไฟล์ = ใช้อีโมจิ · /petcheck
// ทุกคำสั่งของเกมอยู่ใน try: ถ้า ArcaneMP เวอร์ชันนี้ไม่มีคำสั่งไหน จะแจ้งและเขียน log แทนการพัง
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "sixski-pets";
const VERSION = "1.13.1";
const HOST = "sixski-admin";
const BAG = "Portkey_Bag";
const PAGE_ID = "pets";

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
const DATA_DIR = path.join(path.resolve(findResDir(), "..", ".."), "data", RES);
const IMG_DIR = path.join(findResDir(), "ui", "img");
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return fallback; } }
function writeJson(file, v) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file); }
const FILES = { farm: path.join(DATA_DIR, "farm.json"), raise: path.join(DATA_DIR, "raise.json"), settings: path.join(DATA_DIR, "settings.json") };
const DEFAULT_SETTINGS = { cardKey: "z", npcRangeM: 3, maxWild: 30, wildRadiusM: 8, labelOn: true, labelRangeM: 30, labelHeightCm: 0, petCardHeightCm: 0, maxDistM: 40, bookKey: "" };  // v1.9.0 bookKey: ปุ่มเปิดสมุด ("" = ไม่มีปุ่ม ใช้ /petbook)  // v1.7.1 maxDistM: เดินห่างสัตว์เกินนี้ = สัตว์ตาย (0 = ปิด)
const settings = { ...DEFAULT_SETTINGS, ...readJson(FILES.settings, {}) };
// v1.2.1: ปุ่มการ์ดสัตว์ค่าเริ่ม P → Z (ถ้าเคยตั้งเป็นปุ่มอื่นเอง คงไว้)
if (!settings.keyZ) { if (String(settings.cardKey).toLowerCase() === "p") settings.cardKey = "z"; settings.keyZ = true; try { writeJson(FILES.settings, settings); } catch { /* ไม่เป็นไร */ } }
const farm = readJson(FILES.farm, {});
if (!Array.isArray(farm.npcs)) farm.npcs = [];
if (!Array.isArray(farm.zones)) farm.zones = [];  // v1.5.0 เขตเลี้ยงสัตว์ [{ id, name, x, y, z, areaId, r (ม.) }]
if (!farm.species || typeof farm.species !== "object") farm.species = {};
if (!Number.isFinite(farm.foodPrice)) farm.foodPrice = 5;
if (!Number.isFinite(farm.waterPrice)) farm.waterPrice = 3;
// v1.7.0 ของดรอประหว่างเลี้ยง: chance (%) · lifeSec (วิ ก่อนหาย) · glow (ความสว่างไฟ) · zCm (ยก/ลดของจากพื้น)
farm.drop = { chance: 60, lifeSec: 180, glow: 400, zCm: 0, good: 25, rare: 5, ...(farm.drop && typeof farm.drop === "object" ? farm.drop : {}) };  // v1.8.0 good / rare = โอกาส (%) ได้ของดี / ของหายาก
// v1.9.0 🥚 ไข่สัตว์วิเศษ + สัตว์คู่ใจ (ตั้งค่าได้ที่หน้าแอดมิน)
// v1.12.0 ไข่สุ่มได้ 13 ชนิด ตามชั้นปีของตัวละคร: years = ปีที่เริ่มสุ่มได้ · odds = น้ำหนักสุ่ม (ค่าเริ่มตามความหายาก)
const EGG_META = {  // ชนิด: [ปีที่เริ่มได้, ความหายาก 0-3]
  Puffskein: [1, 0], Jobberknoll: [1, 0], Fwooper: [2, 0], GiantPurpleToad: [2, 0], Mooncalf: [3, 1], Kneazle: [3, 1], Diricawl: [4, 1],
  Niffler: [4, 2], Graphorn: [5, 2], Hippogriff: [5, 2], Unicorn: [6, 3], Thestral: [6, 3], Phoenix: [7, 3],
};
const RARE_TH = ["ธรรมดา", "หายาก", "หายากมาก", "ตำนาน"], RARE_W = [60, 25, 12, 3];
const EGG_ODDS0 = () => Object.fromEntries(Object.entries(EGG_META).map(([sp, [, r]]) => [sp, RARE_W[r]]));
const EGG_YEARS0 = () => Object.fromEntries(Object.entries(EGG_META).map(([sp, [y]]) => [sp, y]));
const EGG_SND0 = () => ({ start: "", ready: "", crack: "", born: "" });  // v1.12.0 ชื่อเสียงของเกม (Wwise) แต่ละจังหวะ · "" = ใช้เสียงในสมุด
farm.comp = { eggOn: true, eggPrice: 60, medPrice: 30, odds: EGG_ODDS0(), years: EGG_YEARS0(), byYear: true, snd: EGG_SND0(), decayPerHour: 10, dieMin: 30, dropMin: 60, hatchMin: 30, gFeed: 60, gPlay: 40, gBrush: 20, careAdd: 20, bandLo: 40, bandHi: 80, happyUp: 10, happyDown: 5, maxComp: 3, leashM: 10, gait: {}, ...(farm.comp && typeof farm.comp === "object" ? farm.comp : {}) };
const raise = readJson(FILES.raise, {});
if (!farm.comp.gait || typeof farm.comp.gait !== "object") farm.comp.gait = {};
const GAITS = ["walk", "jog", "sprint"], GAIT_TH = { walk: "เดิน", jog: "วิ่งเหยาะ", sprint: "วิ่งเร็ว" };
const gaitOf = (sp) => (GAITS.includes(farm.comp.gait[sp]) ? farm.comp.gait[sp] : "jog");  // v1.13.0 ท่าเดินตาม (ค่าเริ่มวิ่งเหยาะ · เดิน = ตามไม่ทันจนตัวไหล)
const leashM = () => num(farm.comp.leashM, 3, 500, 10);
if (!raise.byAcc || typeof raise.byAcc !== "object") raise.byAcc = {};
if (!raise.cardPos || typeof raise.cardPos !== "object") raise.cardPos = {};
if (!raise.shopPos || typeof raise.shopPos !== "object") raise.shopPos = {};   // v1.3.1: ตำแหน่งหน้าต่างร้าน (% ของจอ) ต่อผู้เล่น
{ // v1.12.0 ค่าโอกาสเดิม 3 ชนิด (50/35/15 ที่ยังไม่เคยแก้) = ใช้ค่าใหม่ 13 ชนิด · ชนิดที่ยังไม่มีค่า = ค่าเริ่มตามความหายาก
  const C = farm.comp, o = C.odds && typeof C.odds === "object" ? C.odds : {}, k = Object.keys(o).sort().join();
  if (k === "Mooncalf,Niffler,Puffskein" && o.Puffskein === 50 && o.Mooncalf === 35 && o.Niffler === 15) C.odds = EGG_ODDS0();
  else C.odds = { ...EGG_ODDS0(), ...o };
  C.years = { ...EGG_YEARS0(), ...(C.years && typeof C.years === "object" ? C.years : {}) };
  C.snd = { ...EGG_SND0(), ...(C.snd && typeof C.snd === "object" ? C.snd : {}) };
}
for (const k of ["comp", "hatch", "dex", "box"]) if (!raise[k] || typeof raise[k] !== "object") raise[k] = {};  // v1.9.0 สัตว์คู่ใจ / ไข่ที่ฟักแล้วรอตั้งชื่อ / สมุดสะสม (ผูกกับตัวละคร)
const timers = {};
function save(name) {
  if (timers[name]) return;
  timers[name] = setTimeout(() => { timers[name] = null; try { writeJson(FILES[name], name === "farm" ? farm : name === "raise" ? raise : settings); } catch (e) { console.error(`[${RES}] save ${name}: ${e.message}`); } }, 800);
}
function saveAllNow() { for (const n of Object.keys(FILES)) { if (timers[n]) { clearTimeout(timers[n]); timers[n] = null; } try { writeJson(FILES[n], n === "farm" ? farm : n === "raise" ? raise : settings); } catch { /* ไม่เป็นไร */ } } }

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
let hostApi = null, bagApi = null;
function host() { if (!hostApi) { try { hostApi = Exports.get(HOST, "api"); } catch { hostApi = null; } } return hostApi && typeof hostApi.registerPage === "function" ? hostApi : null; }
function bag() { if (!bagApi) { try { bagApi = Exports.get(BAG, "api"); } catch { bagApi = null; } } return bagApi && typeof bagApi.registerItem === "function" ? bagApi : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch { /* ออกไปแล้ว */ } }
const notify = (p, msg, ok = true) => send(p, "pets:notify", { msg, ok });
const refreshAdmin = () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const accOf = (p) => String((p && (p.accountId || p.nickname)) || "");
const nameOf = (p) => String((p && p.nickname) || "ผู้เล่น");
// v1.12.2 ชื่อตัวละคร (ชื่อ-นามสกุลในเกม) จาก hmp:character:loaded · ยังไม่มี = ชื่อผู้เล่น
const charName = new Map();
function nameFromCharacter(ch) {
  if (!ch || typeof ch !== "object") return "";
  const full = [ch.firstName || ch.firstname || ch.first_name, ch.middleName || ch.middlename || ch.middle_name, ch.lastName || ch.lastname || ch.last_name].filter(Boolean).join(" ");
  return String(full || ch.name || ch.fullName || ch.displayName || "").trim().slice(0, 60);
}
const charNameOf = (p) => (p && charName.get(p.id)) || nameOf(p);
const sidOf = (p) => { try { return host() ? host().sidOf(p) : p.id; } catch { return p.id; } };
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d));
const clip = (v, n) => String(v == null ? "" : v).replace(/[<>]/g, "").trim().slice(0, n);
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const tryCall = (label, fn) => { try { return fn(); } catch (e) { console.warn(`[${RES}] ${label}: ${e && e.message ? e.message : e}`); return undefined; } };
const parseD = (d) => (typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {});
function posOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; if (l && Number.isFinite(Number(l.x))) return { x: +l.x, y: +l.y, z: +l.z, yaw: +l.yaw || 0, areaId: String(l.areaId || "Overland") }; } catch { /* ไม่มี */ }
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z, yaw: 0, areaId: "Overland" }; } catch { /* ไม่มี */ }
  return null;
}
const hasBeastApi = () => typeof Beast !== "undefined" && Beast && typeof Beast.create === "function";
// v1.7.1 ลบสัตว์ออกจากโลกให้หายจริง: ลองทุกวิธีที่มี (บางเวอร์ชันของเกมมีแค่บางคำสั่ง)
function despawn(beast) {
  if (!beast) return false;
  let ok = false;
  for (const m of ["destroy", "despawn", "remove", "dispose"]) { try { if (typeof beast[m] === "function") { beast[m](); ok = true; } } catch { /* ลองอันถัดไป */ } }
  if (typeof Beast !== "undefined" && Beast) for (const m of ["destroy", "remove", "despawn"]) { try { if (typeof Beast[m] === "function") { Beast[m](beast); ok = true; } } catch { /* ลองอันถัดไป */ } }
  if (!ok) tryCall("despawn kill", () => { if (typeof beast.kill === "function") { beast.kill({}); ok = true; } });
  return ok;
}

// ---------------------------------------------------------------------
// ชนิดสัตว์
// ---------------------------------------------------------------------
const TH = {
  Puffskein: ["พัฟสกีน", "🟣"], Niffler: ["นิฟเฟลอร์", "🦡"], Kneazle: ["นีซเซิล", "🐈"], Mooncalf: ["มูนคาล์ฟ", "🌙"],
  Diricawl: ["ไดริคอล", "🐦"], Fwooper: ["ฟวูเปอร์", "🦜"], Jobberknoll: ["จ็อบเบอร์นอลล์", "🐤"], Phoenix: ["ฟีนิกซ์", "🔥"],
  Hippogriff: ["ฮิปโปกริฟฟ์", "🦅"], Thestral: ["เทสตรัล", "🐴"], Graphorn: ["กราฟอร์น", "🦏"], Unicorn: ["ยูนิคอร์น", "🦄"],
  GiantPurpleToad: ["คางคกม่วงยักษ์", "🐸"],  // v1.6.0 มีในเกม (Beast.catalog) แต่เดิมไม่มีชื่อไทย
};
// ค่าเริ่มต้นของฟาร์ม: [ราคาซื้อ, เวลาโต (นาที), ราคารับซื้อ, เปิดขาย]
const FARM_DEFAULTS = {
  Puffskein: [30, 60, 150, true], Niffler: [50, 120, 300, true], Kneazle: [80, 180, 500, true], Mooncalf: [60, 120, 350, true],
  Diricawl: [40, 90, 220, false], Fwooper: [60, 120, 320, false], Jobberknoll: [60, 120, 320, false], Unicorn: [300, 480, 2000, false],
  Hippogriff: [200, 360, 1500, false], Thestral: [250, 420, 1800, false], Graphorn: [250, 420, 1800, false], Phoenix: [500, 600, 4000, false],
};
// v1.3.0: ความสูงหัวสัตว์ (ซม. จากจุดตำแหน่งของสัตว์) [ลูก, ตัวโต] · ใช้วางการ์ดสถานะบนหัว
const HEAD_CM = {
  Puffskein: [40, 55], Niffler: [45, 60], Kneazle: [45, 65], Mooncalf: [70, 140], Diricawl: [60, 110], Fwooper: [50, 80],
  Jobberknoll: [40, 55], Phoenix: [80, 120], Hippogriff: [120, 260], Thestral: [120, 260], Graphorn: [120, 300], Unicorn: [100, 230],
};
const headOf = (r) => { const h = HEAD_CM[r.sp] || [60, 120]; return (r.stage >= 4 ? h[1] : h[0]) + num(settings.petCardHeightCm, -100, 300, 0); };
// v1.4.0 รูปสัตว์: ui/img/pet_<ชนิด>.webp หรือ .png (ไม่มีไฟล์ = ใช้อีโมจิแทน) · ลูกกับตัวโตใช้รูปเดียวกัน
const imageCache = new Map();
// v1.6.0: base = ชื่อไฟล์ไม่มีนามสกุล เช่น pet_niffler (ลูก) · pet_adult_niffler (ตัวโต) · pet_food
function fileImg(base) {
  const key = String(base || "").toLowerCase();
  if (imageCache.has(key)) return imageCache.get(key);
  let url = "";
  for (const ext of [".webp", ".png"]) {
    try { if (/^[a-z_]+$/.test(key) && fs.existsSync(path.join(IMG_DIR, key + ext))) { url = `fw://resources/${RES}/ui/img/${key}${ext}`; break; } } catch { /* ไม่มี */ }
  }
  imageCache.set(key, url);
  return url;
}
const imageOf = (sp) => fileImg(`pet_${String(sp || "").toLowerCase()}`);
// v1.6.0 ตัวโตมีรูปของตัวเอง (ไม่มีไฟล์ = ใช้รูปตัวลูก)
const adultImageOf = (sp) => fileImg(`pet_adult_${String(sp || "").toLowerCase()}`) || imageOf(sp);
const FOOD_IMG = () => fileImg("pet_food"), WATER_IMG = () => fileImg("pet_water");
// v1.7.0 ของดรอป: [ชื่อไทย, โมเดลในเกม Hogwarts Legacy, ขนาด, ระดับ 1 ธรรมดา · 2 กลาง · 3 หายาก · 4 ตำนาน]
// ชนิดที่ในเกมไม่มีโมเดลของตัวเอง ใช้โมเดลที่ใกล้เคียง (ขนนก / ก้อนขน)
const GM = (dir, n) => `/Game/${dir}/${n}.${n}`;
const BYP = "Gameplay/InventoryObjects/BeastByProducts/Meshes", SANC = "Gameplay/Sanctuary/Meshes/Props";
const M_FEATHER = GM("Environment/Beast_Dens/Meshes", "SM_DiricawlFeather_A"), M_FUR = GM(BYP, "SM_BeastByProduct_PuffskeinFur");
const DROPS = {
  Puffskein: ["ขนพัฟสกีน", M_FUR, 1, 1], GiantPurpleToad: ["ไข่คางคกม่วง", GM("Gameplay/InventoryObjects/Foraging/Meshes", "SM_Potion_AshwinderEggs_Nest"), 1, 1],
  Diricawl: ["ขนนกไดริคอล", M_FEATHER, 1, 1], Jobberknoll: ["ขนนกจ็อบเบอร์นอลล์", GM(SANC, "SM_BIO_JobberknollFeather_01A"), 1, 1],
  Niffler: ["เหรียญเก่าที่ขุดเจอ", GM("Gameplay/InventoryObjects/Loot/Meshes", "SM_Loot_GoldCoin_SMstack"), 1, 2], Mooncalf: ["ขี้มูนคาล์ฟ", GM(BYP, "SM_MoonCalf_Poo"), 1, 2],
  Fwooper: ["ขนนกฟวูเปอร์", M_FEATHER, 1, 2], Kneazle: ["ขนนีซเซิล", GM(SANC, "SM_BIO_KneazleSacks_01A"), 1, 2],
  Hippogriff: ["ขนนกฮิปโปกริฟฟ์", M_FEATHER, 1.3, 3], Thestral: ["ขนหางเทสตรัล", M_FUR, 1, 3], Graphorn: ["เขากราฟอร์น", GM("Environment/Hogsmeade/Common/Meshes/MiscDecorations", "SM_HM_BeastHorn_1A"), 0.5, 3],
  Unicorn: ["ขนยูนิคอร์น", M_FUR, 1, 4], Phoenix: ["ขนนกฟีนิกซ์", M_FEATHER, 1.3, 4],
};
// ระดับ: ราคารับซื้อของดรอปเริ่มต้น · สีไฟ · ราคาแนะนำ (ลูก / ตัวโต) สำหรับปุ่ม "ใช้ราคาแนะนำ" (โต 10 นาที)
const TIERS = { 1: { drop: 10, color: "#ffffff", buy: 40, sell: 85 }, 2: { drop: 20, color: "#7fd0ff", buy: 80, sell: 145 }, 3: { drop: 35, color: "#c58bff", buy: 200, sell: 285 }, 4: { drop: 60, color: "#ffcf4a", buy: 500, sell: 615 } };
const tierOf = (sp) => (DROPS[sp] ? DROPS[sp][3] : 2);
// v1.8.0 ของดรอป 3 ระดับต่อชนิด: 0 ธรรมดา (DROPS) · 1 ของดี (ราคา x3) · 2 ของหายาก (ราคา x10)
const DROP_MORE = {
  Puffskein: ["ขนพัฟสกีนสีทอง", "ลูกแก้วขนพัฟสกีน"], GiantPurpleToad: ["หนังคางคกม่วง", "คางคกคริสตัลม่วง"],
  Diricawl: ["ไข่ไดริคอล", "ขนนกไดริคอลสีรุ้ง"], Jobberknoll: ["ขนนกจ็อบเบอร์นอลล์สีเงิน", "ขวดเสียงร้องจ็อบเบอร์นอลล์"],
  Niffler: ["แหวนทองที่ขุดเจอ", "มงกุฎทองประดับพลอย"], Mooncalf: ["ขนมูนคาล์ฟสีเงิน", "ผลึกจันทร์เสี้ยว"],
  Fwooper: ["ไข่ฟวูเปอร์ลายจุด", "ขนนกฟวูเปอร์สีรุ้ง"], Kneazle: ["หนวดนีซเซิล", "ปลอกคอกระพรวนทอง"],
  Hippogriff: ["กรงเล็บฮิปโปกริฟฟ์", "ขนนกฮิปโปกริฟฟ์สีทอง"], Thestral: ["ปีกหนังเทสตรัล", "ผลึกเงาเทสตรัล"],
  Graphorn: ["หนังกราฟอร์น", "ผงเขากราฟอร์น"], Unicorn: ["เกือกม้ายูนิคอร์นสีเงิน", "เขายูนิคอร์น"], Phoenix: ["ขี้เถ้าฟีนิกซ์", "น้ำตาฟีนิกซ์"],
};
const VSUF = ["", "_good", "_rare"], VMULT = [1, 3, 10], VTH = ["ธรรมดา", "ของดี", "ของหายาก"];
const variantsOf = (sp) => (!DROPS[sp] ? [] : DROP_MORE[sp] ? [0, 1, 2] : [0]);
const dropName = (sp, v = 0) => (v ? DROP_MORE[sp][v - 1] : DROPS[sp][0]);
const dropImg = (sp, v = 0) => fileImg(`drop_${String(sp || "").toLowerCase()}${VSUF[v] || ""}`);
const dropColor = (sp, v = 0) => (v === 2 ? "#ffcf4a" : v === 1 ? TIERS[Math.min(4, tierOf(sp) + 1)].color : TIERS[tierOf(sp)].color);
let catalogCache = null;
function speciesList() {
  if (catalogCache) return catalogCache;
  let raw = null;
  try { if (hasBeastApi() && typeof Beast.catalog === "function") raw = Beast.catalog(); } catch (e) { console.warn(`[${RES}] Beast.catalog: ${e.message}`); }
  const names = new Set((Array.isArray(raw) ? raw : []).map((x) => String(x.species || x.id || x.name || "")).filter(Boolean));
  if (!names.size) for (const s of Object.keys(TH)) { names.add(s); if (s !== "Phoenix") names.add(s + "Offspring"); }
  const adults = [...names].filter((s) => !s.endsWith("Offspring"));
  catalogCache = adults.map((sp) => {
    const t = TH[sp] || [sp, "🐾"];
    return { sp, th: t[0], em: t[1], img: imageOf(sp), imgAdult: adultImageOf(sp), baby: names.has(sp + "Offspring") ? sp + "Offspring" : sp };
  });
  return catalogCache;
}
const spInfo = (sp) => speciesList().find((x) => x.sp === sp) || null;
function cfgOf(sp) {
  if (!farm.species[sp]) { const d = FARM_DEFAULTS[sp] || [50, 120, 300, false]; farm.species[sp] = { on: d[3], price: d[0], growMin: d[1], feedMin: 15, sell: d[2], weight: 2 }; save("farm"); }
  const c = farm.species[sp];
  if (!Number.isFinite(c.dropPrice)) c.dropPrice = TIERS[tierOf(sp)].drop;  // v1.7.0
  return c;
}
const itemBaby = (sp) => `pet_baby_${sp.toLowerCase()}`;
const itemAdult = (sp) => `pet_adult_${sp.toLowerCase()}`;
const ITEM_FOOD = "pet_food", ITEM_WATER = "pet_water";
const itemDrop = (sp, v = 0) => `pet_drop_${sp.toLowerCase()}${VSUF[v] || ""}`;  // v1.7.0 · v1.8.0 ระดับ
const dropPriceOf = (sp, v = 0) => Math.round(cfgOf(sp).dropPrice * VMULT[v]);
function dropFromItem(id) {  // v1.8.0 pet_drop_<ชนิด>[_good|_rare] -> { sp, v }
  const m = /^pet_drop_([a-z]+?)(_good|_rare)?$/.exec(String(id || "")); if (!m) return null;
  const sp = Object.keys(DROPS).find((x) => x.toLowerCase() === m[1]); if (!sp) return null;
  const v = m[2] === "_rare" ? 2 : m[2] === "_good" ? 1 : 0;
  return variantsOf(sp).includes(v) ? { sp, v } : null;
}
function spFromItem(id) {
  const m = /^pet_(baby|adult)_([a-z]+)$/.exec(String(id || "")); if (!m) return null;
  const s = speciesList().find((x) => x.sp.toLowerCase() === m[2]); return s ? { kind: m[1], ...s } : null;
}
// ไอเท็มใน Portkey_Bag (สร้าง / อัปเดตอัตโนมัติ)
let itemsReady = false;
function registerItems() {
  const B = bag(); if (!B) return false;
  try {
    B.ensureCategory({ id: "pets", label: "สัตว์เลี้ยง", icon: "🐾" });
    for (const s of speciesList()) {
      const c = cfgOf(s.sp);
      B.registerItem(itemBaby(s.sp), { label: `ลูก${s.th}`, icon: s.em, image: s.img, category: "pets", weight: c.weight, maxStack: 10, noGive: true, noDrop: true, managedBy: RES, desc: `คลิกขวา > ปล่อยออกมาเลี้ยง · ให้อาหารและน้ำตอนเกิดกับตอน 50% · โตใน ${c.growMin} นาที (นับตอนออนไลน์)` });
      B.registerItem(itemAdult(s.sp), { label: `${s.th}ตัวโต`, icon: s.em, image: s.imgAdult, category: "pets", weight: c.weight, maxStack: 10, noGive: true, noDrop: true, managedBy: RES, desc: `ขายได้ที่ NPC รับซื้อสัตว์ ${c.sell} ${B.currency()}` });
      for (const v of variantsOf(s.sp)) B.registerItem(itemDrop(s.sp, v), { label: dropName(s.sp, v), icon: v === 2 ? "💎" : "🎁", image: dropImg(s.sp, v), category: "pets", weight: 0.1, maxStack: 50, managedBy: RES, desc: `${VTH[v]} · ของจาก${s.th} · ขายได้ที่ NPC รับซื้อสัตว์ ${dropPriceOf(s.sp, v)} ${B.currency()}` });
    }
    B.registerItem(ITEM_FOOD, { label: "อาหารสัตว์", icon: "🥕", image: FOOD_IMG(), category: "pets", weight: 0.2, maxStack: 50, managedBy: RES, desc: "คลิกขวา > ให้อาหาร (ตอนสัตว์ถึงรอบ)" });
    B.registerItem(ITEM_WATER, { label: "น้ำสะอาด", icon: "💧", image: WATER_IMG(), category: "pets", weight: 0.2, maxStack: 50, managedBy: RES, desc: "คลิกขวา > ให้น้ำ (ตอนสัตว์ถึงรอบ)" });
    // v1.9.0 ไข่สัตว์วิเศษ + ยารักษาสัตว์ (สัตว์คู่ใจ)
    B.registerItem(ITEM_EGG, { label: "ไข่สัตว์วิเศษ", icon: "🥚", image: EGG_IMG(), category: "pets", weight: 0.5, maxStack: 10, managedBy: RES, desc: "คลิกขวา > ฟักไข่ (เปิดสมุด) · สุ่มได้ พัฟสกีน · มูนคาล์ฟ · นิฟเฟลอร์ เป็นสัตว์คู่ใจ" });
    B.registerItem(ITEM_MED, { label: "ยารักษาสัตว์", icon: "💊", image: "", category: "pets", weight: 0.1, maxStack: 20, managedBy: RES, desc: `ให้สัตว์คู่ใจตอนป่วย · หายป่วย ความสุขกลับมา ${MED_TO}%` });
    if (typeof B.registerItemMenu === "function") B.registerItemMenu("sixskipets", { list: itemMenuList, run: itemMenuRun });
    itemsReady = true;
    return true;
  } catch (e) { console.warn(`[${RES}] register bag items: ${e.message}`); return false; }
}

// ---------------------------------------------------------------------
// การเลี้ยง: raise.byAcc[acc] = { sp, stage, food, water, growMs, waitMs, mode, at }
// stage 0 = รอให้อาหารรอบ 1 · 1 = โตถึง 50% · 2 = รอให้อาหารรอบ 2 · 3 = โตถึง 100% · 4 = ตัวโต
// ---------------------------------------------------------------------
const beasts = new Map();     // player.id -> beast
const spawnFail = new Map();  // player.id -> เวลาล่าสุดที่เสกไม่สำเร็จ
const ready = new Set();      // player.id ที่ฝั่งเกมโหลดเสร็จแล้ว (ส่ง pets:hello มาแล้ว)
const recOf = (p) => raise.byAcc[accOf(p)] || null;
function pctOf(r) { const c = cfgOf(r.sp); return Math.min(100, (r.growMs / (Math.max(1, c.growMin) * 60000)) * 100); }
// ---------------------------------------------------------------------
// v1.5.0 📍 เขตเลี้ยงสัตว์ (ไม่มีเขตเลย = แบบเดิม ตามได้ทุกที่)
// ---------------------------------------------------------------------
const zonesOn = () => farm.zones.length > 0;
const sameArea = (a, b) => !a.areaId || !b.areaId || a.areaId === b.areaId;
const zoneDistCm = (z, at) => (at && sameArea(z, at) ? Math.hypot(at.x - z.x, at.y - z.y) : Infinity);
const inZone = (z, at, padCm = 0) => zoneDistCm(z, at) <= z.r * 100 + padCm;
const zoneAt = (at) => farm.zones.filter((z) => inZone(z, at)).sort((a, b) => zoneDistCm(a, at) - zoneDistCm(b, at))[0] || null;
const nearestZone = (at) => farm.zones.slice().sort((a, b) => zoneDistCm(a, at) - zoneDistCm(b, at))[0] || null;
const away = new Map();  // player.id -> true = เจ้าของอยู่นอกเขต สัตว์รอในเขต
// เขตของสัตว์ตัวนี้ (เขตที่ปล่อย) · เขตถูกลบ / สัตว์เก่าก่อน v1.5.0 = ใช้เขตที่เจ้าของยืนอยู่ หรือเขตที่ใกล้ที่สุด
function zoneOfPet(p, r) {
  if (!zonesOn()) return null;
  let z = farm.zones.find((x) => x.id === r.zone);
  if (!z) { const at = posOf(p); z = (at && zoneAt(at)) || nearestZone(at) || farm.zones[0]; r.zone = z.id; save("raise"); }
  return z;
}
// เจ้าของอยู่นอกเขตของสัตว์ไหม (ไม่มีเขต = ไม่นับ)
function ownerAway(p, r) { const z = zoneOfPet(p, r); if (!z) return false; const at = posOf(p); return !!at && !inZone(z, at, 200); }
function spawnPet(p, r) {
  if (!hasBeastApi()) return "เซิร์ฟนี้ไม่มีระบบสัตว์ (Beast) ของ ArcaneMP";
  const s = spInfo(r.sp); if (!s) return "ไม่รู้จักสัตว์ชนิดนี้";
  const at = posOf(p); if (!at) return "อ่านตำแหน่งไม่ได้";
  const rad = (at.yaw * Math.PI) / 180;
  const sp = r.stage >= 4 ? s.sp : s.baby;
  // เจ้าของอยู่นอกเขต = สัตว์โผล่กลางเขตของมันแทนข้างตัวเจ้าของ
  const z = !distOn() && ownerAway(p, r) ? zoneOfPet(p, r) : null;
  const spot = z ? { x: z.x, y: z.y, z: z.z, yaw: 0 } : { x: at.x - Math.cos(rad) * 150, y: at.y - Math.sin(rad) * 150, z: at.z, yaw: at.yaw };
  let b = null;
  try { b = Beast.create(sp, { ...spot, preferredOwnerId: p.id }); }
  catch (e) { return `เรียกสัตว์ไม่ได้: ${e.message}`; }
  if (!b) return "เรียกสัตว์ไม่ได้";
  tryCall("capturable", () => { b.capturable = false; });
  beasts.set(p.id, b); petArea.set(p.id, at.areaId);
  applyMode(p, r);
  return null;
}
function applyMode(p, r) {
  const b = beasts.get(p.id); if (!b) return;
  const out = !distOn() && ownerAway(p, r); away.set(p.id, out);
  if (r.mode === "stay") tryCall("stop", () => b.stop("relax"));
  else if (out) { const z = zoneOfPet(p, r); tryCall("area", () => { b.area = { x: z.x, y: z.y, z: z.z, radius: z.r * 100 }; }); tryCall("wander", () => b.stop("wander")); }
  else { tryCall("area", () => { b.area = null; }); tryCall("follow", () => b.follow(p, { teleportBeyond: distOn() ? 100000 : 40 })); }  // v1.7.1 กฎระยะเปิด = ไม่วาร์ปตาม
}
// v1.5.0 เช็กเข้า/ออกเขต (ทุก 2 วิ จาก tick)
const distOn = () => num(settings.maxDistM, 0, 500, 40) > 0;
function zoneCheck(p, r) {
  if (distOn()) return;  // v1.7.1 กฎระยะห่างเปิดอยู่: ออกนอกเขต = เตือนแล้วตาย (distCheck) ไม่ใช่รอในเขต
  const b = beasts.get(p.id); if (!b || !zonesOn()) { if (!zonesOn() && away.get(p.id)) { away.delete(p.id); applyMode(p, r); } return; }
  const out = ownerAway(p, r), z = zoneOfPet(p, r);
  if (out && r.mode !== "stay") {
    // สัตว์หลุดออกนอกเขต (เช่น วาร์ปตามเจ้าของ) = เรียกกลับมากลางเขต
    const bp = beastPos(b);
    if (bp && !inZone(z, { ...bp, areaId: z.areaId }, 300)) { unspawnPet(p); spawnPet(p, r); }
  }
  if (out === !!away.get(p.id)) return;
  applyMode(p, r);
  notify(p, out ? `ออกนอกเขต "${z.name}" แล้ว · สัตว์รอเดินเล่นในเขต กลับเข้าเขตแล้วจะเดินตามคุณ` : `กลับเข้าเขต "${z.name}" แล้ว · สัตว์เดินตามคุณ`, !out);
  pushStatus(p);
}
function unspawnPet(p) { const b = beasts.get(p.id); if (b) { despawn(b); beasts.delete(p.id); } away.delete(p.id); petArea.delete(p.id); }
// ---------------------------------------------------------------------
// v1.7.1 กฎระยะห่าง: เจ้าของห่างสัตว์เกิน settings.maxDistM (ไปคนละ area / ออกนอกเขตเลี้ยงเกิน 10 วิ ก็นับ)
// ลูกสัตว์ = ตาย หายไปเลย · ตัวโตเต็มวัย = แค่ซ่อน แล้วโผล่ข้างเจ้าของใหม่ · เตือนก่อนที่ 75%
// ---------------------------------------------------------------------
const petArea = new Map();  // player.id -> areaId ตอนเสกสัตว์
const ZONE_GRACE_MS = 10000;
function distOf(p) {
  const b = beasts.get(p.id), at = posOf(p); if (!b || !at) return null;
  if (petArea.get(p.id) && at.areaId !== petArea.get(p.id)) return Infinity;
  const v = beastPos(b); if (!v) return null;
  return Math.hypot(at.x - v.x, at.y - v.y, at.z - v.z) / 100;
}
function distCheck(p, r) {
  if (!distOn() || !beasts.has(p.id)) return;
  const max = num(settings.maxDistM, 0, 500, 40), d = distOf(p);
  const z = zonesOn() && r.stage < 4 ? zoneOfPet(p, r) : null, outZone = !!z && ownerAway(p, r);  // ตัวโตไม่ใช้กฎเขต (กันซ่อน/โผล่วนไปมา)
  const s = spInfo(r.sp) || { th: r.sp };
  if (outZone) { if (!r.zoneOutAt) { r.zoneOutAt = Date.now(); notify(p, `ออกนอกเขต "${z.name}" แล้ว! กลับเข้าเขตภายใน ${ZONE_GRACE_MS / 1000} วิ ไม่งั้น${r.stage >= 4 ? "สัตว์จะถูกเก็บ" : "ลูกสัตว์จะหายไป"}`, false); } }
  else r.zoneOutAt = 0;
  const tooFar = (d !== null && d > max) || (outZone && Date.now() - r.zoneOutAt >= ZONE_GRACE_MS);
  if (tooFar) {
    r.zoneOutAt = 0; r.distWarned = false;
    if (r.stage >= 4) { unspawnPet(p); spawnFail.set(p.id, Date.now()); notify(p, `อยู่ห่าง${s.th}เกินไป · ${s.th}ถูกเก็บไว้ จะกลับมาข้างตัวคุณ`, false); log("pets", p, null, { tooFarAdult: r.sp }); pushStatus(p); return; }
    dies(p, r, outZone ? "ถูกทิ้งไว้นอกเขต" : "ถูกทิ้งไว้ไกลเกินไป");
    return "dead";
  }
  if (d !== null && Number.isFinite(d) && d > max * 0.75) { if (!r.distWarned) { r.distWarned = true; notify(p, `กลับไปหา${r.stage >= 4 ? "" : "ลูก"}${s.th}! ห่างแล้ว ${Math.round(d)} ม. เกิน ${max} ม. ${r.stage >= 4 ? "จะถูกเก็บ" : "จะหายไปเลย"}`, false); } }
  else if (d !== null && d < max * 0.6) r.distWarned = false;
}
function statusOf(p) {
  const r = recOf(p); if (!r) return { has: false, cardPos: raise.cardPos[accOf(p)] || null, key: settings.cardKey };
  const s = spInfo(r.sp) || { th: r.sp, em: "🐾", img: "", imgAdult: "" }, c = cfgOf(r.sp);
  const waiting = r.stage === 0 || r.stage === 2;
  return {
    has: true, th: r.stage >= 4 ? `${s.th}ตัวโต` : `ลูก${s.th}`, em: s.em, img: r.stage >= 4 ? s.imgAdult : s.img, stage: r.stage, pct: Math.floor(pctOf(r)),
    food: !!r.food, water: !!r.water, round: r.stage <= 1 ? 1 : 2, waiting,
    leftMs: waiting ? Math.max(0, c.feedMin * 60000 - r.waitMs) : Math.max(0, (r.stage === 1 ? 50 : 100) / 100 * c.growMin * 60000 - r.growMs),
    totalLeftMs: Math.max(0, c.growMin * 60000 - r.growMs), mode: r.mode || "follow", sell: c.sell, currency: bag() ? bag().currency() : "ซิกเกิ้ล",
    out: beasts.has(p.id), cardPos: raise.cardPos[accOf(p)] || null, key: settings.cardKey, head: headOf(r),
    zone: zonesOn() ? (zoneOfPet(p, r) || {}).name || "" : "", away: !!away.get(p.id),
    foodImg: FOOD_IMG(), waterImg: WATER_IMG(),
    haveFood: bag() ? bag().count(p, ITEM_FOOD) : 0, haveWater: bag() ? bag().count(p, ITEM_WATER) : 0,  // v1.5.0 ปุ่มให้อาหาร/น้ำในการ์ด Z
  };
}
const pushStatus = (p) => send(p, "pets:status", statusOf(p));
function dies(p, r, why) {
  const s = spInfo(r.sp) || { th: r.sp };
  const b = beasts.get(p.id);
  if (b) { tryCall("kill", () => b.kill({})); setTimeout(() => { despawn(b); }, 4000); beasts.delete(p.id); }
  delete raise.byAcc[accOf(p)]; save("raise");
  notify(p, `ลูก${s.th} ${why} ตายแล้ว · หายไป`, false);
  log("pets", p, null, { died: r.sp, why });
  pushStatus(p); refreshAdmin();
}
let lastTick = Date.now();
function tick() {
  const now = Date.now(), dt = Math.min(10000, now - lastTick); lastTick = now;
  for (const p of all()) {
    const r = recOf(p); if (!r) continue;
    if (!beasts.has(p.id) && hasBeastApi() && now - (spawnFail.get(p.id) || 0) > 30000 && ready.has(p.id)) { const e = spawnPet(p, r); if (e) { spawnFail.set(p.id, now); console.warn(`[${RES}] respawn for ${nameOf(p)}: ${e}`); } else pushStatus(p); }
    tryCall("zone", () => zoneCheck(p, r));
    if (tryCall("dist", () => distCheck(p, r)) === "dead") continue;
    if (r.stage >= 4) continue;
    const c = cfgOf(r.sp);
    tryCall("drop", () => dropCheck(p, r));
    if (r.stage === 0 || r.stage === 2) {
      r.waitMs += dt;
      const left = c.feedMin * 60000 - r.waitMs;
      if (left <= 0) { dies(p, r, "หิวและกระหายน้ำ"); continue; }
      if (left < 120000 && !r.warned) { r.warned = true; notify(p, `ให้อาหารและน้ำด่วน! อีก ${Math.ceil(left / 60000)} นาทีจะตาย`, false); }
    } else {
      r.growMs += dt;
      const pct = pctOf(r);
      if (r.stage === 1 && pct >= 50) { r.stage = 2; r.waitMs = 0; r.food = false; r.water = false; r.warned = false; notify(p, `ถึงรอบให้อาหาร! ให้ 🥕 อาหาร และ 💧 น้ำ ภายใน ${c.feedMin} นาที`); log("pets", p, null, { half: r.sp }); }
      else if (r.stage === 3 && pct >= 100) {
        r.stage = 4; r.growMs = c.growMin * 60000;
        unspawnPet(p); const e = spawnPet(p, r);
        const s = spInfo(r.sp) || { th: r.sp };
        notify(p, `${s.th}โตเต็มวัยแล้ว! กด ${String(settings.cardKey).toUpperCase()} แล้ว 📦 เก็บเข้ากระเป๋า ไปขายที่ NPC รับซื้อ${e ? ` (${e})` : ""}`);
        log("pets", p, null, { grown: r.sp }); refreshAdmin();
      }
    }
    save("raise");
    pushStatus(p);
  }
}
setInterval(() => { try { tick(); } catch (e) { console.warn(`[${RES}] tick: ${e.message}`); } }, 2000);

// ---------------------------------------------------------------------
// v1.3.0: ส่งตำแหน่งสัตว์ให้เจ้าของ (การ์ดสถานะลอยบนหัวสัตว์) · ส่งเฉพาะเจ้าของ ~5 ครั้ง/วิ
// ---------------------------------------------------------------------
function beastPos(b) {
  let v = null;
  try { v = b.position; } catch { v = null; }
  if (!v || !Number.isFinite(Number(v.x))) { try { v = typeof b.getPosition === "function" ? b.getPosition() : null; } catch { v = null; } }
  if (!v || !Number.isFinite(Number(v.x))) { try { v = typeof b.location === "function" ? b.location() : b.location; } catch { v = null; } }
  return v && Number.isFinite(Number(v.x)) ? { x: Math.round(+v.x), y: Math.round(+v.y), z: Math.round(+v.z) } : null;
}
const lastPos = new Map();  // player.id -> { x, y, z, t }
setInterval(() => {
  const now = Date.now();
  for (const p of all()) {
    const b = beasts.get(p.id);
    const prev = lastPos.get(p.id);
    const v = b ? beastPos(b) : null;
    if (!v) { if (prev && !prev.none) { send(p, "pets:pos", { none: true }); lastPos.set(p.id, { none: true, t: now }); } continue; }
    if (prev && !prev.none && Math.hypot(v.x - prev.x, v.y - prev.y, v.z - prev.z) < 4 && now - prev.t < 1000) continue;
    send(p, "pets:pos", v); lastPos.set(p.id, { ...v, t: now });
  }
}, 200);
// ---------------------------------------------------------------------
// v1.7.0 ของดรอประหว่างเลี้ยง: สุ่ม 1 ครั้งต่อตัว (โอกาส farm.drop.chance %) ตอนโตถึง 20-80%
// วางโมเดลของจริงจากเกม + ไฟเรืองบนพื้นข้างสัตว์ · เจ้าของเดินไปกด F เก็บ · ไม่เก็บใน lifeSec วิ = หายไป
// (ของบนพื้นไม่บันทึกลงไฟล์: รีสตาร์ทระบบ = ของที่ยังไม่เก็บหายไป)
// ---------------------------------------------------------------------
const drops = new Map();  // id -> { id, acc, sp, x, y, z, areaId, until, key }
const dropKey = (id) => `${RES}-drop-${id}`;
function dropShow(dr) {
  const D = DROPS[dr.sp]; if (!D) return;
  const color = dropColor(dr.sp, dr.v || 0);
  if (typeof WorldObject !== "undefined") tryCall("drop object", () => {
    const o = WorldObject.create(dr.key, D[1], { x: dr.x, y: dr.y, z: dr.z, yaw: Math.round(Math.random() * 360), scale: D[2], collision: false, streamRange: 5000 });
    if (o && dr.areaId && dr.areaId !== "Overland") o.setVirtualWorld(0, dr.areaId);
  });
  // v1.7.2 ใส่ ttl (วิ) กลับเหมือนระบบพร็อพ · วางไฟสูงขึ้น · จำผลไว้บอกใน /petcheck
  if (typeof Light !== "undefined" && num(farm.drop.glow, 0, 1000, 400) > 0) {
    const base = { color, intensity: num(farm.drop.glow, 0, 1000, 400), radius: 400, sourceRadius: 20, shadows: false, ttl: num(farm.drop.lifeSec, 10, 3600, 180) + 5, streamRange: 5000 };
    const at = { x: dr.x, y: dr.y, z: dr.z + 80 };
    let err1 = "";
    try { Light.create(`${dr.key}-l`, "point", { ...base, ...at }); lightStat.ok++; return; } catch (e) { err1 = e && e.message ? e.message : String(e); }
    try { Light.create(`${dr.key}-l`, "point", { ...base, position: at }); lightStat.ok++; }
    catch (e) { lightStat.fail++; lightStat.err = `${err1} / ${e && e.message ? e.message : e}`.slice(0, 160); console.warn(`[${RES}] drop light: ${lightStat.err}`); }
  }
}
const lightStat = { ok: 0, fail: 0, err: "" };  // v1.7.2 ผลสร้างไฟของดรอป (ตั้งแต่เปิดระบบ)
function dropHide(dr) {
  try { if (typeof WorldObject !== "undefined") WorldObject.destroy(dr.key); } catch { /* ไม่มีอยู่แล้ว */ }
  try { if (typeof Light !== "undefined") Light.destroy(`${dr.key}-l`); } catch { /* ไม่มีอยู่แล้ว */ }
}
const dropsOf = (acc) => [...drops.values()].filter((d) => d.acc === acc);
const pushDrops = (p) => send(p, "pets:drops", dropsOf(accOf(p)).map((d) => ({ id: `drop_${d.id}`, kind: "drop", name: dropName(d.sp, d.v), v: d.v, x: d.x, y: d.y, z: d.z, areaId: d.areaId, img: dropImg(d.sp, d.v), color: dropColor(d.sp, d.v), leftSec: Math.max(0, Math.round((d.until - Date.now()) / 1000)) })));
function dropRoll(r) { r.dropAt = Math.random() * 100 < num(farm.drop.chance, 0, 100, 60) ? Math.round(20 + Math.random() * 60) : -1; }
function dropCheck(p, r) {
  if (!DROPS[r.sp]) return;
  if (r.dropAt === undefined) { dropRoll(r); save("raise"); }
  if (r.dropAt > 0 && !r.dropped && pctOf(r) >= r.dropAt && beasts.has(p.id)) makeDrop(p, r);
}
function makeDrop(p, r) {
  const b = beasts.get(p.id), v = b ? beastPos(b) : null, at = posOf(p); const base = v || at; if (!base) return null;
  const ang = Math.random() * Math.PI * 2, d = 60 + Math.random() * 60;
  const id = newId();
  // v1.8.0 สุ่มระดับ: หายาก farm.drop.rare % · ดี farm.drop.good % · ที่เหลือธรรมดา
  const vs = variantsOf(r.sp), roll = Math.random() * 100, pr = num(farm.drop.rare, 0, 100, 5), pg = num(farm.drop.good, 0, 100, 25);
  const vv = vs.includes(2) && roll < pr ? 2 : vs.includes(1) && roll < pr + pg ? 1 : 0;
  const dr = { id, v: vv, acc: accOf(p), sp: r.sp, x: Math.round(base.x + Math.cos(ang) * d), y: Math.round(base.y + Math.sin(ang) * d), z: Math.round(base.z + num(farm.drop.zCm, -300, 300, 0)),
    areaId: (at && at.areaId) || "Overland", until: Date.now() + num(farm.drop.lifeSec, 10, 3600, 180) * 1000, key: dropKey(id) };
  r.dropped = true; save("raise");
  drops.set(id, dr); dropShow(dr); pushDrops(p);
  const s = spInfo(r.sp) || { th: r.sp };
  notify(p, `${vv === 2 ? "💎 ของหายาก! " : vv === 1 ? "🌟 ของดี! " : ""}ลูก${s.th}ทำ ${dropName(r.sp, vv)} หล่นไว้! ✨ ไปกด F เก็บภายใน ${Math.max(1, Math.round(num(farm.drop.lifeSec, 10, 3600, 180) / 60))} นาที`);
  log("pets", p, null, { drop: r.sp, v: vv });
  return dr;
}
function dropRemove(dr) { dropHide(dr); drops.delete(dr.id); }
setInterval(() => {
  const now = Date.now();
  for (const dr of [...drops.values()]) {
    if (now < dr.until) continue;
    dropRemove(dr);
    const p = all().find((x) => accOf(x) === dr.acc);
    if (p) { notify(p, `${dropName(dr.sp, dr.v)} หายไปแล้ว (ไม่ได้เก็บ)`, false); pushDrops(p); }
  }
}, 1000);
Events.onClient("pets:pick", (p, d) => {
  d = parseD(d);
  const dr = drops.get(String(d.id || "").replace(/^drop_/, ""));
  if (!dr) { pushDrops(p); return notify(p, "ของหายไปแล้ว", false); }
  if (dr.acc !== accOf(p)) return notify(p, "ของชิ้นนี้เป็นของสัตว์คนอื่น", false);
  const at = posOf(p);
  if (!at || (at.areaId && dr.areaId && at.areaId !== dr.areaId) || Math.hypot(at.x - dr.x, at.y - dr.y, at.z - dr.z) > (num(settings.npcRangeM, 1, 20, 3) + 2) * 100) return notify(p, "อยู่ไกลเกินไป เดินเข้าไปใกล้ ๆ ก่อน", false);
  const B = bag(); if (!B) return notify(p, "ไม่พบกระเป๋า (Portkey_Bag)", false);
  const g = B.give(p, itemDrop(dr.sp, dr.v), 1);
  if (!g || !g.ok) return notify(p, `เก็บไม่ได้: ${(g && g.msg) || "กระเป๋าเต็ม"}`, false);
  dropRemove(dr); pushDrops(p);
  notify(p, `เก็บ ${dropName(dr.sp, dr.v)} แล้ว · ขายได้ที่ NPC รับซื้อ 💰 ${dropPriceOf(dr.sp, dr.v)} ${B.currency()}`);
  log("pets", p, null, { pick: dr.sp });
});
function feed(p, kind) {
  const r = recOf(p); if (!r) return "ยังไม่ได้เลี้ยงสัตว์";
  if (r.stage === 1 || r.stage === 3) return "ยังไม่ถึงรอบให้อาหาร (รอบต่อไปตอน 50%)";
  if (r.stage >= 4) return "โตเต็มวัยแล้ว ไม่ต้องให้อาหาร";
  if (r[kind]) return kind === "food" ? "ให้อาหารรอบนี้แล้ว" : "ให้น้ำรอบนี้แล้ว";
  return null;
}
function afterFeed(p, r, kind) {
  r[kind] = true;
  const b = beasts.get(p.id); if (b) tryCall("react", () => b.react(kind === "food" ? "forage" : "groom"));
  if (r.food && r.water) {
    r.stage += 1; r.waitMs = 0; r.warned = false;
    notify(p, r.stage === 1 ? "อิ่มแล้ว! เริ่มโต · รอบต่อไปตอน 50%" : "อิ่มแล้ว! โตต่อจนเต็มวัย");
  } else notify(p, `${kind === "food" ? "ให้อาหารแล้ว" : "ให้น้ำแล้ว"} · ยังต้อง${r.food ? "ให้น้ำ 💧" : "ให้อาหาร 🥕"}`);
  save("raise"); pushStatus(p); refreshAdmin();
}

// ---------------------------------------------------------------------
// เมนูคลิกขวาในกระเป๋า (Portkey_Bag)
// ---------------------------------------------------------------------
function itemMenuList(p, itemId) {
  if (itemId === ITEM_FOOD) return [{ key: "food", name: "🥕 ให้อาหาร" }];
  if (itemId === ITEM_WATER) return [{ key: "water", name: "💧 ให้น้ำ" }];
  if (itemId === ITEM_EGG) return [{ key: "book", name: "🥚 ฟักไข่ (เปิดสมุด)" }];  // v1.9.0
  if (itemId === ITEM_MED) return [{ key: "med", name: "💊 ให้ยาสัตว์คู่ใจ" }];
  const s = spFromItem(itemId); if (!s) return [];
  return s.kind === "baby" ? [{ key: "release", name: "🐾 ปล่อยออกมาเลี้ยง" }] : [{ key: "price", name: "💰 ราคารับซื้อ" }];
}
function itemMenuRun(p, itemId, key) {
  const B = bag(); if (!B) return;
  const say = (t, ok = true) => { tryCall("bag msg", () => B.msg(p, t, ok)); notify(p, t, ok); };
  if (key === "book") { tryCall("closeBag", () => B.closeBag(p)); return pushBook(p, true); }  // v1.9.0
  if (key === "med") { const r = compMed(p); return typeof r === "string" ? say(r, false) : say(r.msg); }
  if (key === "food" || key === "water") {
    const e = feed(p, key); if (e) return say(e, false);
    if (!B.take(p, key === "food" ? ITEM_FOOD : ITEM_WATER, 1)) return say("ไม่มีของในกระเป๋า", false);
    return afterFeed(p, recOf(p), key);
  }
  const s = spFromItem(itemId); if (!s) return;
  if (key === "price") return say(`${s.th}ตัวโต ขายที่ NPC รับซื้อสัตว์ได้ ${cfgOf(s.sp).sell} ${B.currency()}`);
  if (key === "release") {
    if (recOf(p)) return say("เลี้ยงได้ทีละ 1 ตัว · เลี้ยงตัวนี้ให้โตแล้วเก็บเข้ากระเป๋าก่อน", false);
    if (!hasBeastApi()) return say("เซิร์ฟนี้ไม่มีระบบสัตว์ (Beast) ของ ArcaneMP", false);
    let zone = null;
    if (zonesOn()) {
      const at = posOf(p); zone = at && zoneAt(at);
      if (!zone) { const nz = nearestZone(at), d = nz ? zoneDistCm(nz, at) : Infinity; return say(`ปล่อยได้เฉพาะในเขตเลี้ยงสัตว์${nz ? ` · ใกล้สุด "${nz.name}"${Number.isFinite(d) ? ` อีก ${Math.max(1, Math.round((d - nz.r * 100) / 100))} ม.` : ""}` : ""}`, false); }
    }
    if (!B.take(p, itemBaby(s.sp), 1)) return say("ไม่มีลูกสัตว์ในกระเป๋า", false);
    const r = { sp: s.sp, stage: 0, food: false, water: false, growMs: 0, waitMs: 0, mode: "follow", at: Date.now() };
    if (zone) r.zone = zone.id;
    raise.byAcc[accOf(p)] = r; save("raise");
    ready.add(p.id);
    const e = spawnPet(p, r);
    if (e) { say(`ปล่อยแล้ว แต่ ${e}`, false); } else say(`ปล่อยลูก${s.th}ออกมาแล้ว! ให้ 🥕 อาหาร และ 💧 น้ำ ภายใน ${cfgOf(s.sp).feedMin} นาที`);
    tryCall("closeBag", () => B.closeBag(p));
    log("pets", p, null, { release: s.sp });
    pushStatus(p); refreshAdmin();
  }
}

// ---------------------------------------------------------------------
// การ์ดสัตว์ (ผู้เล่น): ตามฉัน / นั่งรอ / เก็บ (ตัวโต) / จำตำแหน่งการ์ด
// ---------------------------------------------------------------------
Events.onClient("pets:card", (p, d) => {
  d = parseD(d);
  const r = recOf(p);
  if (d.type === "book") return pushBook(p, true);  // v1.9.0 ปุ่ม 📖 ในการ์ด Z
  if (d.type === "pos") { const x = num(d.x, 0, 100, 2), y = num(d.y, 0, 100, 70); raise.cardPos[accOf(p)] = { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }; save("raise"); return; }
  if (!r) return;
  if (d.type === "mode") { r.mode = d.mode === "stay" ? "stay" : "follow"; applyMode(p, r); save("raise"); pushStatus(p); return notify(p, r.mode === "stay" ? "นั่งรอตรงนี้" : "เดินตามคุณแล้ว"); }
  // v1.5.0 กด Z แล้วให้อาหาร / น้ำได้เลย ไม่ต้องเปิดกระเป๋า
  if (d.type === "feed") {
    const kind = d.kind === "water" ? "water" : "food";
    const e = feed(p, kind); if (e) return notify(p, e, false);
    const B = bag(); if (!B) return notify(p, "ไม่พบกระเป๋า (Portkey_Bag)", false);
    if (!B.take(p, kind === "food" ? ITEM_FOOD : ITEM_WATER, 1)) return notify(p, kind === "food" ? "ไม่มีอาหารสัตว์ 🥕 ในกระเป๋า · ซื้อที่ NPC 🏡" : "ไม่มีน้ำสะอาด 💧 ในกระเป๋า · ซื้อที่ NPC 🏡", false);
    log("pets", p, null, { feed: kind, via: "card" });
    return afterFeed(p, r, kind);
  }
  if (d.type === "store") {
    if (r.stage < 4) return notify(p, "ยังไม่โต เก็บไม่ได้", false);
    const B = bag(); if (!B) return notify(p, "ไม่พบกระเป๋า (Portkey_Bag)", false);
    const g = B.give(p, itemAdult(r.sp), 1);
    if (!g || !g.ok) return notify(p, `เก็บไม่ได้: ${(g && g.msg) || "กระเป๋าเต็ม"}`, false);
    unspawnPet(p); delete raise.byAcc[accOf(p)]; save("raise");
    const s = spInfo(r.sp) || { th: r.sp };
    notify(p, `เก็บ${s.th}ตัวโตเข้ากระเป๋าแล้ว · ขายได้ที่ NPC รับซื้อ`); log("pets", p, null, { store: r.sp });
    pushStatus(p); refreshAdmin();
  }
});

// ---------------------------------------------------------------------
// NPC 🏡 ร้านขาย / 💰 รับซื้อ  (Character ของเกม · ป้ายไทยวาดเองฝั่งผู้เล่น · กด F)
// ---------------------------------------------------------------------
const NPC_CANDIDATES = [
  ["AlbieWeekes", "Albie Weekes"], ["GerboldOllivander", "Gerbold Ollivander"], ["PercivalPippin", "Percival Pippin"],
  ...Array.from({ length: 14 }, (_, i) => [`T3TownspersonMale${i + 1}`, `ชาวบ้านชาย ${i + 1}`]),
  ...Array.from({ length: 13 }, (_, i) => [`T3TownspersonFemale${i + 1}`, `ชาวบ้านหญิง ${i + 1}`]),
];
const npcLooks = () => NPC_CANDIDATES.filter(([id]) => { try { return typeof Character.isAllowed !== "function" || Character.isAllowed(id); } catch { return false; } });
const npcKey = (n) => `${RES}-npc-${n.id}`;
function spawnNpc(n) {
  if (typeof Character === "undefined") return false;
  tryCall("npc destroy", () => Character.destroy(npcKey(n)));
  for (const m of [n.look, "T3TownspersonMale3"].filter(Boolean)) {
    try {
      if (typeof Character.isAllowed === "function" && !Character.isAllowed(m)) continue;
      const c = Character.create(npcKey(n), m, { x: n.x, y: n.y, z: n.z, yaw: n.yaw || 0 });
      tryCall("npc world", () => c.setVirtualWorld(0, n.areaId || "Overland"));
      return true;
    } catch (e) { console.warn(`[${RES}] NPC "${m}": ${e.message}`); }
  }
  return false;
}
const npcsForClient = () => farm.npcs.map((n) => ({ id: n.id, kind: n.kind, name: n.name, x: n.x, y: n.y, z: n.z, areaId: n.areaId }));
// v1.3.2 ระยะมองเห็นป้าย: ตั้งที่ Portkey_Props › ⚙️ ตั้งค่า › 👁 ระยะมองเห็นป้าย (ไม่มี Portkey_Props = ค่าของหน้านี้)
let propsLook = null;
function readPropsLook() {
  try { const api = Exports.get("Portkey_Props", "api"); const l = api && typeof api.labelRanges === "function" ? api.labelRanges() : null; return l && typeof l === "object" ? l : null; } catch { return null; }
}
function lookNow() {
  const l = propsLook;
  return {
    npcM: l && Number.isFinite(Number(l.npc)) && l.npc !== null ? Number(l.npc) : num(settings.labelRangeM, 1, 200, 30),
    petM: l && Number.isFinite(Number(l.pet)) ? Number(l.pet) : 30,
    fade: l && Number.isFinite(Number(l.fade)) ? Number(l.fade) : 72,
    props: !!l,
  };
}
setInterval(() => { const n = readPropsLook(); if (JSON.stringify(n) !== JSON.stringify(propsLook)) { propsLook = n; pushNpcs(); } }, 5000);
const zonesForClient = () => farm.zones.map((z) => ({ id: `zone_${z.id}`, kind: "zone", name: z.name, r: z.r, x: z.x, y: z.y, z: z.z, areaId: z.areaId }));
const pushNpcs = (p) => { const L = lookNow(); const d = { list: npcsForClient(), zones: zonesForClient(), rangeM: settings.npcRangeM, label: { on: settings.labelOn !== false, rangeM: L.npcM, fade: L.fade, petM: L.petM, heightCm: num(settings.labelHeightCm, -100, 300, 0) } }; if (p) send(p, "pets:npcs", d); else for (const pl of all()) send(pl, "pets:npcs", d); };
function shopData(p, n) {
  const B = bag(), cur = B ? B.currency() : "ซิกเกิ้ล";
  const base = { id: n.id, kind: n.kind, name: n.name, money: B ? B.money(p) : 0, currency: cur, raising: !!recOf(p), bagOk: !!B, pos: raise.shopPos[accOf(p)] || null };
  if (n.kind === "buyer") {
    // v1.6.0 โชว์เฉพาะชนิดที่เปิดขายในร้านฟาร์ม (ชนิดที่ปิดขายแล้วแต่ผู้เล่นยังมีตัวโตอยู่ ยังโชว์ให้ขายได้)
    const list = speciesList().filter((s) => !n.buys || !n.buys.length || n.buys.includes(s.sp))
      .map((s) => ({ sp: s.sp, th: `${s.th}ตัวโต`, em: s.em, img: s.imgAdult, price: cfgOf(s.sp).sell, have: B ? B.count(p, itemAdult(s.sp)) : 0, on: !!cfgOf(s.sp).on }))
      .filter((x) => x.on || x.have > 0).map(({ on, ...x }) => x);
    // v1.7.0 ของดรอป: โชว์ชนิดที่เปิดขาย หรือที่ผู้เล่นมีอยู่
    // v1.8.0 ของธรรมดาโชว์ตามชนิดที่เปิดขาย · ของดี / ของหายาก โชว์เฉพาะที่มีในกระเป๋า
    const dl = speciesList().filter((s) => DROPS[s.sp] && (!n.buys || !n.buys.length || n.buys.includes(s.sp)))
      .flatMap((s) => variantsOf(s.sp).map((v) => ({ sp: s.sp, item: itemDrop(s.sp, v), v, th: dropName(s.sp, v), em: v === 2 ? "💎" : "🎁", img: dropImg(s.sp, v), price: dropPriceOf(s.sp, v), have: B ? B.count(p, itemDrop(s.sp, v)) : 0, on: v === 0 && !!cfgOf(s.sp).on })))
      .filter((x) => x.on || x.have > 0).map(({ on, ...x }) => x);
    return { ...base, sell: list, drops: dl };
  }
  return { ...base,
    pets: speciesList().filter((s) => cfgOf(s.sp).on).map((s) => { const c = cfgOf(s.sp); return { sp: s.sp, th: `ลูก${s.th}`, em: s.em, img: s.img, price: c.price, growMin: c.growMin, feedMin: c.feedMin, sell: c.sell, have: B ? B.count(p, itemBaby(s.sp)) : 0 }; }),
    food: { price: farm.foodPrice, img: FOOD_IMG(), have: B ? B.count(p, ITEM_FOOD) : 0 }, water: { price: farm.waterPrice, img: WATER_IMG(), have: B ? B.count(p, ITEM_WATER) : 0 },
    // v1.9.0 ไข่สัตว์วิเศษ (ปิดขายได้ที่หน้าแอดมิน) + ยารักษาสัตว์
    egg: farm.comp.eggOn ? { price: farm.comp.eggPrice, img: EGG_IMG(), have: B ? B.count(p, ITEM_EGG) : 0 } : null, med: { price: farm.comp.medPrice, img: "", have: B ? B.count(p, ITEM_MED) : 0 } };
}
function nearNpc(p, id) {
  const n = farm.npcs.find((x) => x.id === id); if (!n) return null;
  const at = posOf(p); if (!at) return null;
  if (at.areaId && n.areaId && at.areaId !== n.areaId) return null;
  return Math.hypot(at.x - n.x, at.y - n.y, at.z - n.z) <= (num(settings.npcRangeM, 1, 20, 3) + 2) * 100 ? n : null;
}
Events.onClient("pets:npc", (p, d) => {
  d = parseD(d);
  const n = nearNpc(p, String(d.id || "")); if (!n) return notify(p, "อยู่ไกล NPC เกินไป", false);
  if (!bag()) return notify(p, "ร้านปิดอยู่: ไม่พบ Portkey_Bag v1.3.1", false);
  send(p, "pets:shop", shopData(p, n));
});
Events.onClient("pets:shopAct", (p, d) => {
  d = parseD(d);
  // v1.3.1: จำตำแหน่งหน้าต่างร้าน (ลากย้าย) · null = กลางจอ
  if (d.type === "pos") {
    if (d.x == null) delete raise.shopPos[accOf(p)];
    else raise.shopPos[accOf(p)] = { x: Math.round(num(d.x, 0, 100, 50) * 10) / 10, y: Math.round(num(d.y, 0, 100, 50) * 10) / 10 };
    save("raise"); return;
  }
  const n = nearNpc(p, String(d.id || "")); const B = bag();
  if (!n || !B) return send(p, "pets:shopMsg", { msg: "อยู่ไกล NPC เกินไป", ok: false });
  const reply = (msg, ok = true) => { send(p, "pets:shopMsg", { msg, ok }); send(p, "pets:shop", shopData(p, n)); };
  const qty = int(d.qty, 1, 50, 1);
  if (d.type === "buy" && n.kind === "shop") {
    let item = "", price = 0, label = "";
    if (d.what === "food") { item = ITEM_FOOD; price = farm.foodPrice; label = "อาหารสัตว์"; }
    else if (d.what === "water") { item = ITEM_WATER; price = farm.waterPrice; label = "น้ำสะอาด"; }
    else if (d.what === "egg") { if (!farm.comp.eggOn) return reply("ไม่มีขายแล้ว", false); item = ITEM_EGG; price = farm.comp.eggPrice; label = "ไข่สัตว์วิเศษ"; }  // v1.9.0
    else if (d.what === "med") { item = ITEM_MED; price = farm.comp.medPrice; label = "ยารักษาสัตว์"; }
    else { const s = spInfo(String(d.what || "")); const c = s && cfgOf(s.sp); if (!s || !c.on) return reply("ไม่มีขายแล้ว", false); item = itemBaby(s.sp); price = c.price; label = `ลูก${s.th}`; }
    const total = price * qty;
    if (B.canAdd) { const ca = B.canAdd(p, item, qty); if (ca && !ca.ok) return reply(`ซื้อไม่ได้: ${ca.msg || "กระเป๋าเต็ม"}`, false); }
    const m = B.addMoney(p, -total, `${RES}:buy`); if (!m.ok) return reply(m.msg, false);
    const g = B.give(p, item, qty);
    if (!g || !g.ok) { B.addMoney(p, total, `${RES}:refund`); return reply(`ซื้อไม่ได้: ${(g && g.msg) || "กระเป๋าเต็ม"}`, false); }
    log("pets", p, null, { buy: item, qty, total });
    return reply(`ซื้อ ${label} x${qty} แล้ว (−${total} ${B.currency()}) · อยู่ในกระเป๋า F5`);
  }
  if ((d.type === "sell" || d.type === "sellDrop" || d.type === "sellAll") && n.kind === "buyer") {
    const all1 = d.type === "sellAll";
    const di = d.type === "sellDrop" ? dropFromItem(d.item || (d.sp ? itemDrop(String(d.sp)) : "")) : null;  // v1.8.0 ขายของตามไอเท็ม (ระดับ)
    const list = all1 ? speciesList().filter((s) => !n.buys || !n.buys.length || n.buys.includes(s.sp)) : [spInfo(di ? di.sp : String(d.sp || ""))].filter(Boolean);
    let got = 0, cnt = 0, cntD = 0;
    for (const s of list) {
      if (n.buys && n.buys.length && !n.buys.includes(s.sp)) continue;
      const c = cfgOf(s.sp);
      // [ไอเท็ม, ราคา, นับเป็นของดรอปไหม]
      const what = all1 ? [[itemAdult(s.sp), c.sell, false]].concat(variantsOf(s.sp).map((v) => [itemDrop(s.sp, v), dropPriceOf(s.sp, v), true])) : d.type === "sellDrop" ? (di ? [[itemDrop(di.sp, di.v), dropPriceOf(di.sp, di.v), true]] : []) : [[itemAdult(s.sp), c.sell, false]];
      for (const [item, price1, isDrop] of what) {
        const have = B.count(p, item); const k = all1 ? have : Math.min(have, qty);
        if (k > 0 && B.take(p, item, k)) { const price = price1 * k; B.addMoney(p, price, `${RES}:sell`); got += price; if (isDrop) cntD += k; else cnt += k; }
      }
    }
    if (!cnt && !cntD) return reply(d.type === "sellDrop" ? "ไม่มีของชิ้นนี้ในกระเป๋า" : "ไม่มีของที่ NPC นี้รับซื้อ", false);
    log("pets", p, null, { sell: cnt, sellDrops: cntD, got });
    return reply(`ขาย${cnt ? `สัตว์ ${cnt} ตัว` : ""}${cnt && cntD ? " + " : ""}${cntD ? `ของ ${cntD} ชิ้น` : ""} ได้ ${got} ${B.currency()}`);
  }
});

// ---------------------------------------------------------------------
// 🌿 สัตว์ป่า (แอดมินเสก · ไม่มีเจ้าของ · จับไม่ได้ · หายเมื่อรีสตาร์ท)
// ---------------------------------------------------------------------
const wild = new Map(); // id -> { beast, sp, x, y, z, areaId, by, at }
function findSpecies(words) {
  const raw = words.join(" ").toLowerCase().trim(); if (!raw) return null;
  const baby = /\b(baby|ลูก)\b|ลูก/.test(raw);
  const q = raw.replace(/\b(baby)\b|ลูก/g, "").trim();
  const s = speciesList().find((x) => x.sp.toLowerCase().startsWith(q) || x.th.startsWith(q)) || speciesList().find((x) => x.sp.toLowerCase().includes(q) || x.th.includes(q));
  return s ? { ...s, use: baby ? s.baby : s.sp } : null;
}
function spawnWild(actor, at, s, count) {
  if (!hasBeastApi()) return { error: "เซิร์ฟนี้ไม่มีระบบสัตว์ (Beast) ของ ArcaneMP" };
  const room = int(settings.maxWild, 0, 500, 30) - wild.size;
  if (room <= 0) return { error: `สัตว์ป่าเต็มแล้ว (${settings.maxWild} ตัว) · /pet clear ก่อน` };
  const n = Math.min(count, room, 10); let ok = 0, lastErr = "";
  const rad = (at.yaw * Math.PI) / 180;
  for (let i = 0; i < n; i++) {
    const ang = rad + (i - (n - 1) / 2) * 0.35, dist = 300 + (i % 3) * 80;
    const x = at.x + Math.cos(ang) * dist, y = at.y + Math.sin(ang) * dist;
    try {
      const b = Beast.create(s.use, { x, y, z: at.z, yaw: Math.random() * 360 });
      tryCall("capturable", () => { b.capturable = false; });
      tryCall("area", () => { b.area = { x, y, z: at.z, radius: num(settings.wildRadiusM, 1, 100, 8) * 100 }; });
      tryCall("wander", () => b.stop("wander"));
      wild.set(newId(), { beast: b, sp: s.use, th: (s.use === s.baby && s.baby !== s.sp ? "ลูก" : "") + s.th, em: s.em, img: s.use === s.baby && s.baby !== s.sp ? s.img : s.imgAdult, x, y, z: at.z, areaId: at.areaId, by: actor ? nameOf(actor) : "console", at: Date.now() });
      ok++;
    } catch (e) { lastErr = e.message; }
  }
  if (ok) { log("pets", actor, null, { wild: s.use, count: ok }); refreshAdmin(); }
  return ok ? { ok, msg: `เสก${(s.use === s.baby && s.baby !== s.sp ? "ลูก" : "") + s.th} ${ok} ตัว${ok < count ? ` (จำกัด ${settings.maxWild} ตัวทั้งเซิร์ฟ)` : ""}` } : { error: `เสกไม่ได้: ${lastErr || "?"}` };
}
function clearWild(near, radiusCm) {
  let n = 0;
  for (const [id, w] of [...wild]) {
    if (near) { let pos = null; try { pos = w.beast.position; } catch { pos = null; } pos = pos || w; if (Math.hypot(pos.x - near.x, pos.y - near.y) > radiusCm) continue; }
    despawn(w.beast); wild.delete(id); n++;
  }
  if (n) refreshAdmin();
  return n;
}
const speciesHelp = () => speciesList().map((s) => s.sp.toLowerCase()).join(", ");
// v1.4.0 /petcheck: ใครก็พิมพ์ได้ · บอกเวอร์ชัน กระเป๋า และรูปสัตว์ครบไหม
function checkLines() {
  const list = speciesList(), miss = list.filter((s) => !s.img).map((s) => s.sp.toLowerCase());
  const missA = list.filter((s) => !fileImg(`pet_adult_${s.sp.toLowerCase()}`)).map((s) => s.sp.toLowerCase()), missF = [["food", FOOD_IMG()], ["water", WATER_IMG()]].filter((x) => !x[1]).map((x) => x[0]);
  return [`sixski-pets v${VERSION} · Bag ${bag() ? "OK" : "MISSING"} · items ${itemsReady ? "OK" : "not ready"} · Admin page ${adminReg || "not registered yet"}${startErr.length ? ` · start error: ${startErr.join(" | ")}` : ""}`,
    `Pictures: ${list.length - miss.length}/${list.length}${miss.length ? ` - no picture: ${miss.join(", ")}` : ""}`,
    `Adult pictures: ${list.length - missA.length}/${list.length}${missA.length ? ` - no picture: ${missA.join(", ")}` : ""} · Food/water pictures: ${2 - missF.length}/2${missF.length ? ` - no picture: ${missF.join(", ")}` : ""}`];
}
// v1.7.1 บรรทัดระยะห่าง
function distLine(p) {
  const r = recOf(p), max = num(settings.maxDistM, 0, 500, 40), d = r ? distOf(p) : null;
  const pet = !r ? "not raising" : !beasts.has(p.id) ? "pet not in world" : `pet in world · ${d === null ? "distance ?" : Number.isFinite(d) ? `${Math.round(d)} m away` : "other area"}`;
  return `Distance: ${max > 0 ? `max ${max} m (warn ${Math.round(max * 0.75)} m)` : "off"} · ${pet}`;
}
// v1.7.0 บรรทัดของดรอป
function dropLine(p) {
  const ds = Object.keys(DROPS).flatMap((sp) => variantsOf(sp).map((v) => [sp, v])), missD = ds.filter(([sp, v]) => !dropImg(sp, v)).map(([sp, v]) => sp.toLowerCase() + VSUF[v]), r = recOf(p);
  const mine = r ? (!DROPS[r.sp] ? "no drop for this pet" : r.dropped ? "your pet already dropped" : r.dropAt > 0 ? `your pet drops at ${r.dropAt}%` : r.dropAt === -1 ? "your pet: no drop this time" : "your pet: not rolled yet") : "not raising";
  return `Drops: chance ${num(farm.drop.chance, 0, 100, 60)}% (good ${num(farm.drop.good, 0, 100, 25)}% · rare ${num(farm.drop.rare, 0, 100, 5)}%) · ${Math.round(num(farm.drop.lifeSec, 10, 3600, 180) / 60 * 10) / 10} min · pictures ${ds.length - missD.length}/${ds.length}${missD.length ? ` (no picture: ${missD.join(", ")})` : ""} · model ${typeof WorldObject !== "undefined" ? "OK" : "MISSING"} · light ${typeof Light === "undefined" ? "MISSING" : `made ${lightStat.ok} failed ${lightStat.fail}${lightStat.err ? ` (${lightStat.err})` : ""}`} · on ground ${dropsOf(accOf(p)).length} · ${mine}`;
}
// v1.5.0 บรรทัดเขตเลี้ยงสัตว์ของผู้เล่นคนนี้
function zoneLine(p) {
  if (!zonesOn()) return "Zones: none (pets follow anywhere)";
  const at = posOf(p), z = at && zoneAt(at), r = recOf(p);
  const here = z ? `you are in zone "${z.name}"` : (() => { const nz = nearestZone(at); return `you are outside all zones${nz && Number.isFinite(zoneDistCm(nz, at)) ? ` (nearest "${nz.name}" ${Math.max(1, Math.round((zoneDistCm(nz, at) - nz.r * 100) / 100))} m)` : ""}`; })();
  const pet = r ? ` · pet zone "${(zoneOfPet(p, r) || {}).name || "-"}"${away.get(p.id) ? " (pet waiting in zone)" : ""}` : "";
  return `Zones: ${farm.zones.length} · ${here}${pet}`;
}
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "petcheck") return;
  const L = checkLines().concat(zoneLine(player), dropLine(player), distLine(player), compLine(player));
  for (const l of L) tryCall("chat", () => player.sendChat(`[pets] ${l}`));
  notify(player, L[1]);
});
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "pet") return;
  const parts = String(message || "").replace(/^\/?\s*pet\b/i, "").trim().split(/\s+/).filter(Boolean);
  const sub = (parts.shift() || "").toLowerCase();
  if (!can(player, "petsWild")) return notify(player, "ไม่มีสิทธิ์ใช้คำสั่งนี้", false);
  if (sub === "spawn") {
    let count = 1; if (parts.length && /^\d+$/.test(parts[parts.length - 1])) count = int(parts.pop(), 1, 10, 1);
    const s = findSpecies(parts); if (!s) return notify(player, `ไม่รู้จักชนิด · พิมพ์ /pet list`, false);
    const at = posOf(player); if (!at) return notify(player, "อ่านตำแหน่งไม่ได้", false);
    const r = spawnWild(player, at, s, count); return notify(player, r.error || r.msg, !r.error);
  }
  if (sub === "clear") { const at = posOf(player); const n = at ? clearWild(at, 5000) : 0; log("pets", player, null, { clearWild: n }); return notify(player, `ลบสัตว์ป่าใกล้ตัว ${n} ตัว`); }
  if (sub === "clearall") { const n = clearWild(null); log("pets", player, null, { clearWildAll: n }); return notify(player, `ลบสัตว์ป่าทั้งเซิร์ฟ ${n} ตัว`); }
  if (sub === "list" || !sub) { tryCall("chat", () => player.sendChat(`[pets] /pet spawn <species> [count] | baby = offspring | ${speciesHelp()}`)); return notify(player, `ชนิด: ${speciesList().map((s) => s.th).join(" · ")} · ตัวลูกพิมพ์ baby ต่อท้าย`); }
  notify(player, "คำสั่ง: /pet spawn <ชนิด> [จำนวน] · /pet clear · /pet clearall · /pet list", false);
});
Events.on("consoleCommand", (command, args) => {
  const cmd = String(command || "").toLowerCase(); args = (args || []).map(String);
  if (cmd === "pets-list") return console.log(`[${RES}] species: ${speciesHelp()} | wild ${wild.size}/${settings.maxWild}`);
  if (cmd === "pets-clearall") return console.log(`[${RES}] cleared ${clearWild(null)} wild beasts`);
  if (cmd === "pets-spawn") {
    const pl = all().find((x) => String(sidOf(x)) === args[0]); if (!pl) return console.log(`[${RES}] usage: pets-spawn <player ID> <species> [count]`);
    let count = 1; const rest = args.slice(1); if (rest.length && /^\d+$/.test(rest[rest.length - 1])) count = int(rest.pop(), 1, 10, 1);
    const s = findSpecies(rest); if (!s) return console.log(`[${RES}] unknown species. ${speciesHelp()}`);
    const r = spawnWild(null, posOf(pl), s, count); console.log(`[${RES}] ${r.error ? "ERROR " + r.error : "spawned " + r.ok + " " + s.use}`);
  }
});

// ---------------------------------------------------------------------
// v1.9.0 🥚 ไข่สัตว์วิเศษ + 🐾 สัตว์คู่ใจ + 📖 สมุดสัตว์เลี้ยง
// - ไข่ซื้อที่ NPC 🏡 · ฟักในสมุด (/petbook) · เซิร์ฟสุ่มชนิดตอนเริ่มฟัก (กันสุ่มใหม่) แล้วผู้เล่นตั้งชื่อ
// - สัตว์คู่ใจ: ขาย/แลก/ให้ไม่ได้ (ไม่มีไอเท็ม) · ปล่อยคืนป่าได้ (ไม่ได้เงินคืน) · เลี้ยงได้ทีละ 1 ตัว
// - ความสุขลดเฉพาะตอนเจ้าของออนไลน์ · 😊 50–100 ปกติ · 😟 20–49 เศร้า (ของน้อยลงครึ่ง ไม่มีของดี/หายาก)
//   🤒 1–19 ป่วย (ไม่ดรอป ไม่เดินตาม เตือนทุก 5 นาที) · 0% นานเกิน farm.comp.dieMin นาที = 💀 ตาย หายถาวร
// - v1.9.1 ดูแลเป็นหลอด 3 หลอด (🥕 อิ่ม · 🎾 สนุก · 🪮 สะอาด) ลดเองตอนเจ้าของออนไลน์ · กดได้ไม่จำกัด ครั้งละ +20%
//   ช่วงพอดี 40–80% · ครบ 3 หลอด = ความสุขขึ้น · หลุดช่วงหลอดละ = ความสุขลด · ได้ความผูกพันเฉพาะกดตอนหลอดยังไม่เกิน 80%
// - v1.9.1 ฟักไข่ใช้เวลา farm.comp.hatchMin นาที (นับเฉพาะตอนออนไลน์) · ครบแล้วขึ้นไข่เรืองแสงมุมจอ · 💊 ยา (ตอนป่วย) = กลับมา 30%
// - ความผูกพัน Lv 1–5 จากการดูแล · ของดรอปทุก farm.comp.dropMin นาที (ตอนพาออกมาด้วย) เก็บค้างได้ 3 ชิ้น
// raise.comp[acc] = { sp, name, born, happy, xp, g: { feed, play, brush }, dropMs, zeroMs, stored: [{ sp, v }], out, warnAt, stats, log }
// raise.hatch[acc] = { sp, at, needMs, doneMs, open }  (open = กดฟักแล้ว รอตั้งชื่อ)
// v1.10.0 raise.box[acc] = [comp, ...] สัตว์คู่ใจที่เก็บไว้ในสมุด (หลอดหยุด) · raise.comp[acc] = ตัวที่เลือกอยู่ · รวมกันได้ farm.comp.maxComp ตัว
// ---------------------------------------------------------------------
const ITEM_EGG = "pet_egg", ITEM_MED = "pet_medicine";
const EGG_SP = Object.keys(EGG_META);  // v1.12.0 เรียงตามปี แล้วตามความหายาก
const ROLE = { Puffskein: ["เพื่อนคู่ใจ", "ความสุขลดช้าลง 25% · ความผูกพันขึ้นเร็วขึ้น 25%"], Mooncalf: ["ผู้ค้นหาสมุนไพร", "ทุกรอบดรอป มีโอกาส 30% เจอของเพิ่มอีก 1 ชิ้น"], Niffler: ["นักล่าสมบัติ", "เจอของดีและของหายากบ่อยขึ้น 2 เท่า"] };
// v1.12.0 ชนิดใหม่ 10 ตัว: มีบทบาท ยังไม่มีความสามารถพิเศษ
Object.assign(ROLE, { Jobberknoll: ["ผู้จดจำ", ""], Fwooper: ["นักร้อง", ""], GiantPurpleToad: ["ผู้เฝ้าบึง", ""], Kneazle: ["ผู้นำทาง", ""], Diricawl: ["ผู้หลบหนี", ""],
  Hippogriff: ["พาหนะบิน", ""], Graphorn: ["ผู้พิทักษ์", ""], Unicorn: ["ผู้เยียวยา", ""], Thestral: ["ม้าปีกเงา", ""], Phoenix: ["ผู้คุ้มครอง", ""] });
const BOND_XP = [0, 50, 150, 300, 500];  // xp ที่ต้องมีเพื่อเป็น Lv 1..5
const CARE = { feed: ["🥕 ให้อาหาร", "อิ่ม", "gFeed", 60], play: ["🎾 เล่นด้วย", "สนุก", "gPlay", 40], brush: ["🪮 แปรงขน", "สะอาด", "gBrush", 20] };  // [ชื่อ, ชื่อหลอด, ค่าตั้ง, ลดต่อชม.]
const CARE_XP = 10, STORE_MAX = 3, SICK_AT = 20, SAD_AT = 50, MED_TO = 30;
const GKEYS = Object.keys(CARE);
const cfgN = (k, lo, hi, d) => num(farm.comp[k], lo, hi, d);
const band = () => { const lo = cfgN("bandLo", 0, 100, 40), hi = cfgN("bandHi", 0, 100, 80); return lo < hi ? [lo, hi] : [40, 80]; };
function gaugesOf(c) { if (!c.g || typeof c.g !== "object") c.g = {}; for (const k of GKEYS) if (!Number.isFinite(Number(c.g[k]))) c.g[k] = 60; return c.g; }
const outOfBand = (c) => { const [lo, hi] = band(), g = gaugesOf(c); return GKEYS.filter((k) => g[k] < lo || g[k] > hi).length; };
const hatchNeed = (h) => (Number.isFinite(Number(h.needMs)) ? Number(h.needMs) : 0);
const hatchReady = (h) => !!h && (h.open || (Number(h.doneMs) || 0) >= hatchNeed(h));
const EGG_IMG = () => fileImg("pet_egg");
const dayOf = (t) => Math.floor((t + 7 * 3600000) / 86400000);  // วันตามเวลาไทย (นับใหม่เที่ยงคืน)
const compOf = (p) => raise.comp[accOf(p)] || null;
const boxOf = (acc) => { if (!Array.isArray(raise.box[acc])) raise.box[acc] = []; return raise.box[acc]; };
const compMax = () => int(farm.comp.maxComp, 1, 10, 3);
const compCount = (acc) => (raise.comp[acc] ? 1 : 0) + (Array.isArray(raise.box[acc]) ? raise.box[acc].length : 0);
// ตัวที่เลือกอยู่หายไป (ตาย / ปล่อย / แอดมินลบ) = ตัวแรกในสมุดขึ้นมาแทน (ยังอยู่ในสมุด ไม่เดินตาม)
function compPromote(acc) { const b = boxOf(acc); if (!raise.comp[acc] && b.length) { raise.comp[acc] = b.shift(); raise.comp[acc].out = false; } if (!b.length) delete raise.box[acc]; }
const lvOf = (c) => BOND_XP.filter((x) => c.xp >= x).length;
const moodOf = (c) => (c.happy <= 0 ? "dying" : c.happy < SICK_AT ? "sick" : c.happy < SAD_AT ? "sad" : "ok");
const MOOD_TH = { ok: "😊 อารมณ์ดี", sad: "😟 เศร้า", sick: "🤒 ป่วย", dying: "🤒 ป่วยหนัก" };
const eggOdds = () => EGG_SP.map((sp) => [sp, num((farm.comp.odds || {})[sp], 0, 100, 0)]);
const eggYear = (sp) => int((farm.comp.years || {})[sp], 1, 7, (EGG_META[sp] || [1])[0]);
// v1.12.0 ชั้นปีของตัวละคร จาก Portkey_School (1-7 · 8 = จบแล้ว = 7) · 0 = ไม่รู้ (ไม่มีระบบลงทะเบียนเรียน)
let schoolApi = null;
function school() { if (!schoolApi) { try { schoolApi = Exports.get("Portkey_School", "api"); } catch { schoolApi = null; } } return schoolApi && typeof schoolApi.yearOf === "function" ? schoolApi : null; }
function yearOfP(p) { const s = school(); if (!s) return 0; try { const y = Math.trunc(Number(s.yearOf(p))); return y >= 1 ? Math.min(7, y) : 0; } catch { return 0; } }
// ไข่ของผู้เล่นคนนี้สุ่มได้ชนิดไหนบ้าง: ปีที่เริ่มได้ ≤ ชั้นปี (ไม่รู้ปี / ปิดแบ่งตามปี = ทุกชนิด) · น้ำหนัก 0 = ไม่ออก
function eggPool(p) {
  const y = farm.comp.byYear === false ? 7 : yearOfP(p) || 7;
  const o = eggOdds().filter(([sp, w]) => w > 0 && eggYear(sp) <= y);
  return o.length ? o : [["Puffskein", 1]];
}
function rollEgg(p) {
  const o = eggPool(p), sum = o.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * sum; for (const [sp, w] of o) { if ((r -= w) < 0) return sp; } return o[o.length - 1][0];
}
// v1.12.0 🔊 เสียงของเกม (Wwise event) เฉพาะผู้เล่นคนนั้น · ไม่ได้ตั้ง = เสียงในสมุดเล่นแทน
const sndLast = new Map();
function gameSound(p, ev) {
  ev = String(ev || "").trim(); if (!ev) return "";
  if (typeof Audio === "undefined" || !Audio || typeof Audio.playSoundForPlayer !== "function") { sndLast.set(p.id, `${ev} no Audio`); return "ไม่มีระบบเสียง (Audio) ของ ArcaneMP"; }
  try { const id = Audio.playSoundForPlayer(p, ev); sndLast.set(p.id, `${ev} id=${id}`); return id ? "" : "เกมไม่เล่นเสียงนี้ (ชื่อผิด หรือยังไม่โหลด)"; }
  catch (e) { sndLast.set(p.id, `${ev} error`); return `เล่นเสียงไม่ได้: ${e && e.message ? e.message : e}`; }
}
const eggSnd = (p, k) => gameSound(p, (farm.comp.snd || {})[k]);
function compLog(c, msg) { c.log = [{ t: Date.now(), msg }].concat(c.log || []).slice(0, 12); }
const compBeasts = new Map();  // player.id -> beast ของสัตว์คู่ใจ
const compFail = new Map();    // player.id -> เวลาที่เรียกสัตว์ไม่สำเร็จล่าสุด (ลองใหม่ทุก 30 วิ)
const compPerch = new Set();  // v1.13.0 player.id ที่สัตว์คู่ใจเกาะบ่าอยู่ (ไม่มีตัวเดินในโลก)
const compBorn = new Map();   // player.id -> เวลาที่เรียกออกมา (ช่วงแรกยังไม่เช็กระยะ)
function compSpawn(p, c, at0) {
  if (compBeasts.has(p.id) || compPerch.has(p.id)) return null;
  const s = spInfo(c.sp); if (!s) return "ไม่รู้จักสัตว์ชนิดนี้";
  if (c.perch) {  // เกาะบ่า = ใช้ player.setPerch ของ ArcaneMP ติดตัวไปตอนเดิน ร่ายเวท และบิน
    if (typeof p.setPerch !== "function") return "เซิร์ฟนี้เกาะบ่าไม่ได้";
    let ok = false;
    for (const sp of [s.baby, s.sp]) { if (ok || !sp) continue; try { p.setPerch({ species: sp, shoulder: "right", pose: "sit" }); ok = true; } catch { /* ลองชื่อถัดไป */ } }
    if (!ok) { compFail.set(p.id, Date.now()); return `${s.th}เกาะบ่าไม่ได้`; }
    compPerch.add(p.id); return null;
  }
  if (!hasBeastApi()) return "เซิร์ฟนี้ไม่มีระบบสัตว์ (Beast) ของ ArcaneMP";
  const at = posOf(p); if (!at) return "อ่านตำแหน่งไม่ได้";
  const rad = (at.yaw * Math.PI) / 180;
  const x = at0 ? at0.x : at.x - Math.cos(rad + 0.6) * 160, y = at0 ? at0.y : at.y - Math.sin(rad + 0.6) * 160, z = at0 ? at0.z : at.z;
  let b = null;
  try { b = Beast.create(s.baby, { x, y, z, yaw: at.yaw, preferredOwnerId: p.id }); } catch (e) { compFail.set(p.id, Date.now()); return `เรียกสัตว์ไม่ได้: ${e.message}`; }
  if (!b) { compFail.set(p.id, Date.now()); return "เรียกสัตว์ไม่ได้"; }
  tryCall("capturable", () => { b.capturable = false; });
  compBeasts.set(p.id, b); compBorn.set(p.id, Date.now()); compMode(p, c);
  return null;
}
function compMode(p, c) {
  const b = compBeasts.get(p.id); if (!b) return;
  if (moodOf(c) === "sick" || moodOf(c) === "dying") tryCall("comp stop", () => b.stop("relax"));  // ป่วย = ไม่เดินตาม
  else tryCall("comp follow", () => b.follow(p, { teleportBeyond: 40, gait: gaitOf(c.sp) }));
}
function compUnspawn(p) {
  const b = compBeasts.get(p.id); if (b) { despawn(b); compBeasts.delete(p.id); }
  if (compPerch.delete(p.id)) tryCall("perch off", () => p.setPerch(null));
  compBorn.delete(p.id); compFail.delete(p.id);
}
// v1.13.0 เดินห่างเกินระยะ / วาร์ป = เก็บเข้าสมุดทันที (ไม่หาย · พาออกมาใหม่ได้จากสมุด)
function compAutoStore(p, why) {
  const c = compOf(p); if (!c || !c.out) return false;
  clearTimeout(afterT.get(p.id)); afterT.delete(p.id);
  compUnspawn(p); c.out = false; save("raise");
  notify(p, `🏠 เก็บ ${c.name} เข้าสมุดแล้ว เพราะ${why} · เปิดสมุด (/petbook) แล้วกด 🐾 พาออกมา`, false);
  pushBook(p); return true;
}
function compLeash(p) {
  const b = compBeasts.get(p.id); if (!b || Date.now() - (compBorn.get(p.id) || 0) < 3000) return false;
  const at = posOf(p), v = beastPos(b); if (!at || !v) return false;
  const m = Math.hypot(at.x - v.x, at.y - v.y, at.z - v.z) / 100;
  return m > leashM() ? compAutoStore(p, `เดินห่างเกิน ${leashM()} เมตร`) : false;
}
function compDrop(p, c) {
  if ((c.stored || []).length >= STORE_MAX || !DROPS[c.sp]) return false;
  const m = moodOf(c); if (m === "sick" || m === "dying") return false;
  const sad = m === "sad";
  if (sad && Math.random() < 0.5) return false;  // เศร้า = ของน้อยลงครึ่ง
  const lv = lvOf(c), k = c.sp === "Niffler" ? 2 : 1;
  const pr = sad ? 0 : num(farm.drop.rare, 0, 100, 5) * k + (lv - 1), pg = sad ? 0 : num(farm.drop.good, 0, 100, 25) * k + (lv - 1) * 3;
  const vs = variantsOf(c.sp), roll = Math.random() * 100;
  const v = vs.includes(2) && roll < pr ? 2 : vs.includes(1) && roll < pr + pg ? 1 : 0;
  const got = [{ sp: c.sp, v }];
  if (c.sp === "Mooncalf" && !sad && Math.random() < 0.3) got.push({ sp: c.sp, v: 0 });  // ผู้ค้นหาสมุนไพร: เจอเพิ่ม
  c.stored = (c.stored || []).concat(got).slice(0, STORE_MAX);
  c.stats = c.stats || {}; c.stats.drops = (c.stats.drops || 0) + got.length; if (v === 2) c.stats.rare = (c.stats.rare || 0) + 1;
  notify(p, `${v === 2 ? "💎 ของหายาก! " : v === 1 ? "🌟 ของดี! " : ""}${c.name} หา ${dropName(c.sp, v)} มาให้! เปิดสมุด (/petbook) แล้วกด 🎁 เก็บของ`);
  log("pets", p, null, { compDrop: c.sp, v });
  return true;
}
function compDie(p, c) {
  const b = compBeasts.get(p.id);
  if (b) { tryCall("kill", () => b.kill({})); setTimeout(() => despawn(b), 4000); compBeasts.delete(p.id); }
  if (compPerch.delete(p.id)) tryCall("perch off", () => p.setPerch(null));
  const acc = accOf(p), s = spInfo(c.sp) || { th: c.sp };
  dexAdd(acc, { ev: "died", sp: c.sp, name: c.name });
  delete raise.comp[acc]; compPromote(acc); save("raise");
  notify(p, `💀 ${c.name} (${s.th}) ป่วยหนักจนตายแล้ว · หายไปจากสมุด ถ้าอยากเลี้ยงใหม่ต้องฟักไข่ฟองใหม่`, false);
  log("pets", p, null, { compDied: c.sp });
  pushBook(p); refreshAdmin();
}
function dexAdd(acc, e) {
  const d = raise.dex[acc] || (raise.dex[acc] = { seen: [], hist: [] });
  if (e.sp && !d.seen.includes(e.sp)) d.seen.push(e.sp);
  d.hist = [{ t: Date.now(), ...e }].concat(d.hist || []).slice(0, 20);
  save("raise");
}
// ทุก 2 วิ: ความสุขลด · ป่วย/ตาย · ของดรอป · เรียกสัตว์ออกมาใหม่
let compLast = Date.now();
function compTick() {
  const now = Date.now(), dt = Math.min(10000, now - compLast); compLast = now;
  for (const p of all()) {
    const c = compOf(p); if (!c) continue;
    if (c.out && compLeash(p)) continue;
    if (c.out && !compBeasts.has(p.id) && !compPerch.has(p.id) && ready.has(p.id) && (c.perch || hasBeastApi()) && now - (compFail.get(p.id) || 0) > 30000) { const e = compSpawn(p, c); if (e) console.warn(`[${RES}] companion for ${nameOf(p)}: ${e}`); }
    if (!c.out) continue;  // v1.10.0 อยู่ในสมุด = หลอด/ความสุขหยุด ไม่หาของ
    const before = moodOf(c), g = gaugesOf(c);
    for (const k of GKEYS) g[k] = Math.max(0, g[k] - (cfgN(CARE[k][2], 0, 600, CARE[k][3]) * dt) / 3600000);
    const out = outOfBand(c), down = cfgN("happyDown", 0, 100, 5) * (c.sp === "Puffskein" ? 0.75 : 1);  // พัฟสกีน: ความสุขลดช้าลง 25%
    c.happy = Math.max(0, Math.min(100, c.happy + ((out ? -down * out : cfgN("happyUp", 0, 100, 10)) * dt) / 3600000));
    const m = moodOf(c);
    if (m !== before) { compMode(p, c); if (m === "sad") notify(p, `${c.name} เริ่มเศร้าแล้ว 😟 เปิดสมุด (/petbook) แล้วดูแลหน่อยนะ`, false); }
    if (m === "sick" || m === "dying") {
      if (!c.warnAt || now - c.warnAt >= 5 * 60000) { c.warnAt = now; notify(p, `🤒 ${c.name} ป่วยอยู่ (ความสุข ${Math.floor(c.happy)}%) · ให้ 💊 ยารักษาสัตว์ หรือดูแลด่วน ไม่งั้นจะตาย`, false); }
    } else c.warnAt = 0;
    if (m === "dying") { c.zeroMs = (c.zeroMs || 0) + dt; if (c.zeroMs >= num(farm.comp.dieMin, 1, 1440, 30) * 60000) { compDie(p, c); continue; } } else c.zeroMs = 0;
    if (c.out && (compBeasts.has(p.id) || compPerch.has(p.id)) && m !== "sick" && m !== "dying" && (c.stored || []).length < STORE_MAX) {
      c.dropMs = (c.dropMs || 0) + dt;
      if (c.dropMs >= num(farm.comp.dropMin, 1, 1440, 60) * 60000) { c.dropMs = 0; compDrop(p, c); }
    }
    save("raise");
  }
  hatchTick(dt);
}
// v1.9.1 ไข่บนรัง: นับเวลาเฉพาะตอนเจ้าของออนไลน์ · ครบแล้วแจ้งแชท + ไข่เรืองแสงมุมจอ
function hatchTick(dt) {
  for (const p of all()) {
    const h = raise.hatch[accOf(p)]; if (!h || h.open || hatchReady(h) || !ready.has(p.id)) continue;
    h.doneMs = (Number(h.doneMs) || 0) + dt;
    if (hatchReady(h)) { notify(p, "🥚 ไข่พร้อมฟักแล้ว! เปิดสมุด (/petbook) แล้วกด \"ฟักไข่\""); eggSnd(p, "ready"); pushEgg(p); pushBook(p); }
    save("raise");
  }
}
const eggOn = (p) => { const h = raise.hatch[accOf(p)]; return !!h && !h.open && hatchReady(h); };
function pushEgg(p) { send(p, "pets:eggReady", { on: eggOn(p) }); }
setInterval(() => { try { compTick(); } catch (e) { console.warn(`[${RES}] comp tick: ${e.message}`); } }, 2000);
// ข้อมูลที่ส่งให้หน้าสมุด
function bookData(p) {
  const acc = accOf(p), c = compOf(p), h = raise.hatch[acc], B = bag(), d = raise.dex[acc] || { seen: [], hist: [] };
  const spOut = (sp) => { const s = spInfo(sp) || { th: sp, em: "🐾" }; return { sp, th: s.th, role: (ROLE[sp] || [""])[0], perk: (ROLE[sp] || ["", ""])[1] }; };
  const view = (c, live) => {
    const g = gaugesOf(c), lv = lvOf(c), [lo, hi] = band();
    return { ...spOut(c.sp), name: c.name, born: c.born, happy: Math.floor(c.happy), mood: moodOf(c), moodTh: MOOD_TH[moodOf(c)], lv, xp: c.xp, xpNext: BOND_XP[lv] ?? null, xpFrom: BOND_XP[lv - 1],
      g: Object.fromEntries(GKEYS.map((k) => [k, Math.round(g[k])])), band: [lo, hi], careAdd: cfgN("careAdd", 1, 100, 20),
      stored: (c.stored || []).map((x) => ({ name: dropName(x.sp, x.v), v: x.v, img: dropImg(x.sp, x.v) })), storeMax: STORE_MAX,
      nextDropMin: Math.max(0, Math.ceil((num(farm.comp.dropMin, 1, 1440, 60) * 60000 - (c.dropMs || 0)) / 60000)), out: live && !!c.out, inWorld: live && (compBeasts.has(p.id) || compPerch.has(p.id)), perch: !!c.perch,
      stats: c.stats || {}, log: (c.log || []).slice(0, 6), zeroLeftMin: moodOf(c) === "dying" ? Math.max(0, Math.ceil((num(farm.comp.dieMin, 1, 1440, 30) * 60000 - (c.zeroMs || 0)) / 60000)) : null };
  };
  const comp = c ? view(c, true) : null, box = (raise.box[acc] || []).map((x) => view(x, false));
  return {
    comp, box, maxComp: compMax(), full: compCount(acc) >= compMax(), hatch: h ? (h.open ? { ...spOut(h.sp), ready: true } : { ready: hatchReady(h), left: Math.max(0, Math.ceil((hatchNeed(h) - (Number(h.doneMs) || 0)) / 60000)), total: Math.max(1, Math.round(hatchNeed(h) / 60000)), leftS: Math.max(0, Math.ceil((hatchNeed(h) - (Number(h.doneMs) || 0)) / 1000)), totalS: Math.max(1, Math.round(hatchNeed(h) / 1000)) }) : null,
    eggs: B ? B.count(p, ITEM_EGG) : 0, food: B ? B.count(p, ITEM_FOOD) : 0, med: B ? B.count(p, ITEM_MED) : 0,
    odds: (() => { const o = eggPool(p), t = o.reduce((a, [, w]) => a + w, 0) || 1; return o.map(([sp, w]) => ({ ...spOut(sp), w: Math.round((w / t) * 1000) / 10 })); })(),
    owner: charNameOf(p), year: yearOfP(p), byYear: farm.comp.byYear !== false, hatchMin: cfgN("hatchMin", 0, 1440, 30),
    species: EGG_SP.map((sp) => ({ ...spOut(sp), year: eggYear(sp), rare: (EGG_META[sp] || [1, 0])[1], rareTh: RARE_TH[(EGG_META[sp] || [1, 0])[1]], drop: DROPS[sp] ? dropName(sp, 0) : "", on: num((farm.comp.odds || {})[sp], 0, 100, 0) > 0 })),
    gameSnd: Object.fromEntries(Object.keys(EGG_SND0()).map((k) => [k, !!String((farm.comp.snd || {})[k] || "").trim()])),
    eggPrice: farm.comp.eggPrice, medPrice: farm.comp.medPrice, currency: B ? B.currency() : "ซิกเกิ้ล",
    dex: d.seen || [], hist: (d.hist || []).slice(0, 8), bookKey: settings.bookKey || "",
  };
}
function pushBook(p, open = false) { send(p, "pets:book", { ...bookData(p), open }); }
// ฟักไข่: วางไข่บนรัง (เซิร์ฟสุ่มชนิดเก็บไว้ ยังไม่บอก) → รอ hatchMin นาที → กดฟัก → ตั้งชื่อ
function hatchStart(p) {
  const acc = accOf(p);
  if (raise.hatch[acc]) return { error: hatchReady(raise.hatch[acc]) ? "ไข่พร้อมฟักแล้ว กด \"ฟักเลย\" ได้เลย" : "กำลังฟักไข่อยู่ 1 ฟอง · ฟักได้ทีละฟอง" };
  if (compCount(acc) >= compMax()) return { error: `มีสัตว์คู่ใจครบ ${compMax()} ตัวแล้ว · ปล่อยคืนป่าก่อนถ้าอยากฟักใหม่` };
  const B = bag(); if (!B) return { error: "ไม่พบกระเป๋า (Portkey_Bag)" };
  if (!B.take(p, ITEM_EGG, 1)) return { error: `ไม่มีไข่สัตว์วิเศษในกระเป๋า · ซื้อที่ NPC 🏡 ฟองละ ${farm.comp.eggPrice} ${B.currency()}` };
  const sp = rollEgg(p), min = cfgN("hatchMin", 0, 1440, 30);
  raise.hatch[acc] = { sp, at: Date.now(), needMs: min * 60000, doneMs: 0, open: false }; save("raise");
  log("pets", p, null, { hatchStart: sp, year: yearOfP(p) });
  eggSnd(p, "start");
  if (min <= 0) pushEgg(p);
  return { msg: min > 0 ? `🥚 วางไข่บนรังแล้ว · ฟักอีก ${min} นาที (นับเฉพาะตอนออนไลน์)` : "🥚 วางไข่แล้ว · พร้อมฟัก!" };
}
function hatchOpen(p) {
  const acc = accOf(p), h = raise.hatch[acc];
  if (!h) return { error: "ยังไม่ได้วางไข่บนรัง" };
  if (!hatchReady(h)) return { error: `ไข่ยังไม่พร้อม · อีก ${Math.max(1, Math.ceil((hatchNeed(h) - (Number(h.doneMs) || 0)) / 60000))} นาที (นับเฉพาะตอนออนไลน์)` };
  if (!h.open) { h.open = true; save("raise"); log("pets", p, null, { hatch: h.sp }); pushEgg(p); setTimeout(() => eggSnd(p, "crack"), 4300); setTimeout(() => eggSnd(p, "born"), 5500); }  // ตรงกับวงล้อในสมุด: หยุด 4.3 วิ = เปลือกกระเทาะ · 5.5 วิ = ไข่แตก
  return { sp: h.sp };
}
function hatchName(p, name) {
  const acc = accOf(p), h = raise.hatch[acc]; if (!h) return "ยังไม่ได้ฟักไข่";
  const n = clip(name, 16); if (!n) return "พิมพ์ชื่อก่อนนะ";
  if (compCount(acc) >= compMax()) return `มีสัตว์คู่ใจครบ ${compMax()} ตัวแล้ว`;
  if (!h.open) return "ไข่ยังไม่ฟัก";
  const old = compOf(p); if (old) { compUnspawn(p); old.out = false; boxOf(acc).push(old); }  // ตัวเดิมเข้าสมุด · ตัวใหม่ออกมาเดินตาม
  const c = { sp: h.sp, name: n, born: Date.now(), happy: 100, xp: 0, g: { feed: 60, play: 60, brush: 60 }, dropMs: 0, zeroMs: 0, stored: [], out: true, stats: {}, log: [] };
  compLog(c, `ฟักออกจากไข่ ได้ชื่อว่า "${n}"`);
  raise.comp[acc] = c; delete raise.hatch[acc];
  dexAdd(acc, { ev: "hatched", sp: h.sp, name: n });
  save("raise");
  const e = compSpawn(p, c);
  const s = spInfo(h.sp) || { th: h.sp };
  notify(p, `ยินดีต้อนรับ ${n} ลูก${s.th}! ออกมาเดินตามคุณแล้ว${e ? ` (${e})` : ""}`);
  log("pets", p, null, { named: h.sp }); refreshAdmin();
  return null;
}
// ท่าที่เกมมี: upset intimidate alert groom forage knockdown levitate (Beast.reactions())
const reactLast = new Map();
function compReact(p, name) {
  const b = compBeasts.get(p.id); if (!b) return;
  try { const r = b.react(name); reactLast.set(p.id, `${name} ${r === false ? "refused" : "ok"}`); }
  catch (e) { reactLast.set(p.id, `${name} failed`); console.warn(`[${RES}] react ${name}: ${e && e.message ? e.message : e}`); }
}
// v1.12.0 ทำท่าเสร็จแล้ว สั่งกลับไปเดินตามเจ้าของ (เดิมค้างท่าเล่นด้วย ไม่เดินต่อ)
const afterT = new Map();
function compAfter(p, ms, fresh) {
  clearTimeout(afterT.get(p.id));
  afterT.set(p.id, setTimeout(() => {
    afterT.delete(p.id); const c = compOf(p), b = compBeasts.get(p.id); if (!c || !b || !c.out) return;
    const mv = String(reactLast.get(p.id) || "").split(" ")[0];
    tryCall("comp cancel pose", () => { if (typeof b.cancelAbility === "function") b.cancelAbility("FullBody"); });  // v1.13.0 คืนตัวให้ AI ตามคู่มือ ArcaneMP
    if (fresh) {  // v1.13.0 ท่าลอยตัวมักค้างท่าเดิม = เรียกตัวเดิมออกมาใหม่ตรงจุดเดิม (เหมือนเก็บแล้วเรียกเอง)
      const v = beastPos(b), at = posOf(p); compUnspawn(p); const e = compSpawn(p, c, v && at ? { x: v.x, y: v.y, z: at.z } : null);  // ความสูงของเจ้าของ = ไม่เกิดกลางอากาศจากท่าลอยตัว
      reactLast.set(p.id, `${mv} ok · ${e ? `respawn failed: ${e}` : "respawned"}`); return;
    }
    tryCall("comp stop react", () => b.stop("relax")); compMode(p, c); reactLast.set(p.id, `${mv} ok · back to follow`);
  }, ms));
}
function compCare(p, kind) {
  const c = compOf(p); if (!c) return "ยังไม่มีสัตว์คู่ใจ";
  const def = CARE[kind]; if (!def) return "?";
  if (kind === "feed") { const B = bag(); if (!B) return "ไม่พบกระเป๋า (Portkey_Bag)"; if (!B.take(p, ITEM_FOOD, 1)) return "ไม่มีอาหารสัตว์ 🥕 ในกระเป๋า · ซื้อที่ NPC 🏡"; }
  const g = gaugesOf(c), [, hi] = band(), was = g[kind], add = cfgN("careAdd", 1, 100, 20);
  g[kind] = Math.min(100, was + add);
  const lv0 = lvOf(c), xp = was < hi ? Math.round(CARE_XP * (c.sp === "Puffskein" ? 1.25 : 1)) : 0;  // พัฟสกีน: ความผูกพันขึ้นเร็วขึ้น 25%
  c.xp += xp;
  if (compBeasts.has(p.id)) {  // เกาะบ่าอยู่ = ไม่มีท่า (หลอดยังขึ้นตามปกติ)
    compReact(p, kind === "feed" ? "forage" : kind === "brush" ? "groom" : "levitate");  // v1.13.0 เล่นด้วย = ท่าเดียว ไม่สั่งท่าซ้อน
    compAfter(p, kind === "play" ? 3500 : 4000, kind === "play");
  }
  const up = lvOf(c) > lv0;
  if (up) compLog(c, `ความผูกพันขึ้นเป็น Lv ${lvOf(c)}`);
  save("raise");
  return { msg: `${def[0]} ${c.name} · ${def[1]} ${Math.round(g[kind])}%${xp ? ` · ความผูกพัน +${xp}` : " · เกินแล้ว ไม่ได้ความผูกพัน"}${g[kind] > hi ? ` · เกิน ${hi}% ไม่ดีนะ` : ""}${up ? ` · 💞 ความผูกพันขึ้นเป็น Lv ${lvOf(c)}!` : ""}` };
}
function compMed(p) {
  const c = compOf(p); if (!c) return "ยังไม่มีสัตว์คู่ใจ";
  if (c.happy >= SICK_AT) return `${c.name} ไม่ได้ป่วย ยังไม่ต้องใช้ยา`;
  const B = bag(); if (!B) return "ไม่พบกระเป๋า (Portkey_Bag)";
  if (!B.take(p, ITEM_MED, 1)) return `ไม่มี 💊 ยารักษาสัตว์ · ซื้อที่ NPC 🏡 ${farm.comp.medPrice} ${B.currency()}`;
  c.happy = MED_TO; c.zeroMs = 0; c.warnAt = 0; compLog(c, "ป่วยแล้วได้กินยา หายดีแล้ว"); compMode(p, c); save("raise");
  return { msg: `💊 ให้ยา ${c.name} แล้ว · หายป่วย ความสุข ${MED_TO}%` };
}
function compCollect(p) {
  const c = compOf(p); if (!c) return "ยังไม่มีสัตว์คู่ใจ";
  if (!(c.stored || []).length) return "ยังไม่มีของ · พาสัตว์ออกมาเดินด้วยแล้วรอสักพัก";
  const B = bag(); if (!B) return "ไม่พบกระเป๋า (Portkey_Bag)";
  let n = 0; const left = [];
  for (const x of c.stored) { const g = B.give(p, itemDrop(x.sp, x.v), 1); if (g && g.ok) n++; else left.push(x); }
  c.stored = left; save("raise");
  if (!n) return "เก็บไม่ได้: กระเป๋าเต็ม";
  log("pets", p, null, { compCollect: n });
  return { msg: `🎁 เก็บของ ${n} ชิ้นเข้ากระเป๋าแล้ว · ขายได้ที่ NPC รับซื้อ 💰${left.length ? ` (เหลือ ${left.length} ชิ้น กระเป๋าเต็ม)` : ""}` };
}
const BOOK_ACTS = {
  open: (p) => { pushBook(p, true); return { quiet: true, done: true }; },
  close: () => ({ done: true }),
  live: (p) => { send(p, "pets:bookLive", bookData(p)); return { done: true }; },  // v1.9.1 สมุดเปิดค้าง: อัปเดตหลอด/เวลาฟักทุก 15 วินาที
  start(p) { const r = hatchStart(p); return r.error || r; },
  hatch(p) { const r = hatchOpen(p); if (r.error) return r.error; send(p, "pets:hatch", { sp: r.sp }); return { quiet: true }; },
  name: (p, d) => hatchName(p, d.name),
  feed: (p) => compCare(p, "feed"), play: (p) => compCare(p, "play"), brush: (p) => compCare(p, "brush"),
  med: (p) => compMed(p), collect: (p) => compCollect(p),
  toggle(p) {
    const c = compOf(p); if (!c) return "ยังไม่มีสัตว์คู่ใจ";
    c.out = !c.out; save("raise");
    if (c.out) { const e = compSpawn(p, c); return e || { msg: `${c.name} ออกมาเดินตามคุณแล้ว` }; }
    compUnspawn(p); return { msg: `${c.name} กลับเข้าสมุดแล้ว (อยู่ในสมุด = หลอดหยุด ไม่หาของ)` };
  },
  perch(p) {  // v1.13.0 เกาะบ่า / ลงเดิน
    const c = compOf(p); if (!c) return "ยังไม่มีสัตว์คู่ใจ";
    if (!c.out) return `พา ${c.name} ออกมาจากสมุดก่อน`;
    if (!c.perch && typeof p.setPerch !== "function") return "เซิร์ฟนี้เกาะบ่าไม่ได้";
    clearTimeout(afterT.get(p.id)); afterT.delete(p.id);
    compUnspawn(p); c.perch = !c.perch; save("raise");
    const e = compSpawn(p, c);
    if (e && c.perch) { c.perch = false; save("raise"); compSpawn(p, c); return e; }
    return e || { msg: c.perch ? `🦜 ${c.name} ขึ้นมาเกาะบ่าแล้ว` : `🐾 ${c.name} ลงมาเดินตามแล้ว` };
  },
  pick(p, d) {  // v1.10.0 เลือกตัวในสมุดพาออกมา · ตัวเดิมกลับเข้าสมุด
    const acc = accOf(p), b = boxOf(acc), i = int(d.i, 0, 99, -1), n = b[i]; if (!n) return "ไม่พบสัตว์ตัวนี้ในสมุด";
    const cur = compOf(p); compUnspawn(p);
    if (cur) { cur.out = false; b[i] = cur; } else b.splice(i, 1);
    raise.comp[acc] = n; n.out = true; if (!b.length) delete raise.box[acc]; save("raise");
    const e = compSpawn(p, n);
    return e || { msg: `${n.name} ออกมาเดินตามคุณแล้ว${cur ? ` · ${cur.name} กลับเข้าสมุด` : ""}` };
  },
  release(p, d) {
    const acc = accOf(p), bi = d.i === undefined || d.i === null ? -1 : int(d.i, 0, 99, -1), inBox = bi >= 0;
    const c = inBox ? boxOf(acc)[bi] : compOf(p); if (!c) return "ยังไม่มีสัตว์คู่ใจ";
    if (clip(d.confirm, 16) !== c.name) return "พิมพ์ชื่อสัตว์ให้ตรงเพื่อยืนยันการปล่อย";
    if (inBox) { boxOf(acc).splice(bi, 1); if (!raise.box[acc].length) delete raise.box[acc]; }
    else { compUnspawn(p); delete raise.comp[acc]; compPromote(acc); }
    dexAdd(acc, { ev: "released", sp: c.sp, name: c.name }); save("raise");
    log("pets", p, null, { compRelease: c.sp }); refreshAdmin();
    return { msg: `ปล่อย ${c.name} คืนป่าแล้ว 🌿 ขอให้มันโชคดีนะ` };
  },
};
Events.onClient("pets:bookAct", (p, d) => {
  d = parseD(d);
  const fn = BOOK_ACTS[String(d.type || "")]; if (!fn) return;
  const r = fn(p, d);
  if (r && r.done) return;
  if (r && r.quiet) return pushBook(p);
  if (typeof r === "string") send(p, "pets:bookMsg", { msg: r, ok: false });
  else if (r && r.msg) send(p, "pets:bookMsg", { msg: r.msg, ok: true });
  pushBook(p);
});
// /petcheck บรรทัดสัตว์คู่ใจ
function compLine(p) {
  const c = compOf(p), h = raise.hatch[accOf(p)], B = bag();
  const me = c ? `${c.name} (${c.sp.toLowerCase()}) happy ${Math.floor(c.happy)}% ${moodOf(c)} · gauges ${GKEYS.map((k) => `${k} ${Math.round(gaugesOf(c)[k])}`).join("/")} · bond Lv${lvOf(c)} · ${c.out ? (compBeasts.has(p.id) ? "out" : "out (not in world)") : "in book"} · stored ${(c.stored || []).length}/${STORE_MAX} · next drop ${Math.max(0, Math.ceil((num(farm.comp.dropMin, 1, 1440, 60) * 60000 - (c.dropMs || 0)) / 60000))} min` : h ? (h.open ? `hatched ${h.sp.toLowerCase()}, waiting for a name` : hatchReady(h) ? "egg ready to hatch" : `egg on nest, ${Math.max(0, Math.ceil((hatchNeed(h) - (Number(h.doneMs) || 0)) / 60000))} min left`) : "no companion";
  const missB = BOOK_FILES.filter((f) => !fs.existsSync(path.join(findResDir(), "ui", "book", f)));
  const acc = accOf(p);
  return `Companion: ${me} · companions ${compCount(acc)}/${compMax()}${(raise.box[acc] || []).length ? ` (in book: ${raise.box[acc].map((x) => x.name).join(", ")})` : ""} · last move ${reactLast.get(p.id) || "-"} · eggs ${B ? B.count(p, ITEM_EGG) : 0} · year ${yearOfP(p) || "?"}${farm.comp.byYear === false ? " (by year off)" : ""} · egg pool ${eggPool(p).map(([sp, w]) => `${sp.toLowerCase()} ${w}`).join("/")} · game sounds ${Object.entries(farm.comp.snd || {}).map(([k, v]) => `${k} ${v || "-"}`).join("/")} · last sound ${sndLast.get(p.id) || "-"} · book pictures ${BOOK_FILES.length - missB.length}/${BOOK_FILES.length}${missB.length ? ` (missing: ${missB.join(", ")})` : ""} · book key ${settings.bookKey || "none (/petbook)"} · hatch ${cfgN("hatchMin", 0, 1440, 30)} min · band ${band().join("-")}`;
}
const BOOK_FILES = ["book_closed.webp", "cover_fur.webp", "cover_fur_m.webp", "egg_nest.webp", "egg_wing.webp", "logo_hogwhat.webp", ...EGG_SP.map((sp) => `sk_${sp.toLowerCase()}.webp`)];  // v1.12.0 สมุดพลิกหน้า
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "petbook") return;
  pushBook(player, true);
});
// v1.12.0 /petsound <ชื่อเสียง> ลองฟังเสียงของเกม (แอดมินฟาร์ม) · ใช้หาชื่อเสียงไปใส่ที่หน้าแอดมิน 🔊 เสียงตอนฟักไข่
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "petsound") return;
  if (!can(player, "petsFarm")) return notify(player, "ไม่มีสิทธิ์ใช้คำสั่งนี้", false);
  const ev = String(message || "").replace(/^\/?\s*petsound\b/i, "").trim().split(/\s+/)[0] || "";
  if (!/^[A-Za-z0-9_]{1,80}$/.test(ev)) return tryCall("chat", () => player.sendChat("[pets] /petsound <ชื่อเสียงของเกม> เช่น /petsound ui_loot_pickup"));
  const e = gameSound(player, ev);
  tryCall("chat", () => player.sendChat(`[pets] sound ${sndLast.get(player.id) || ev}${e ? ` · ${e}` : " · เล่นแล้ว ถ้าได้ยินใช้ชื่อนี้ได้"}`));
});

// v1.13.0 /petgait walk|jog|sprint เปลี่ยนท่าเดินตามของชนิดสัตว์ที่เดินตามเราอยู่ (แอดมินฟาร์ม) · บันทึกเป็นค่าของชนิดนั้นเลย
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "petgait") return;
  if (!can(player, "petsFarm")) return notify(player, "ไม่มีสิทธิ์ใช้คำสั่งนี้", false);
  const g = String(message || "").replace(/^\/?\s*petgait\b/i, "").trim().split(/\s+/)[0].toLowerCase();
  const c = compOf(player); if (!c) return notify(player, "ยังไม่มีสัตว์คู่ใจ", false);
  const s = spInfo(c.sp) || { th: c.sp };
  if (!GAITS.includes(g)) return tryCall("chat", () => player.sendChat(`[pets] /petgait walk | jog | sprint · ${s.th} ตอนนี้ ${gaitOf(c.sp)} (${GAIT_TH[gaitOf(c.sp)]})`));
  farm.comp.gait = { ...farm.comp.gait, [c.sp]: g }; save("farm"); compMode(player, c); refreshAdmin();
  tryCall("chat", () => player.sendChat(`[pets] ${s.th} ใช้ท่า ${g} (${GAIT_TH[g]}) แล้ว${compBeasts.has(player.id) ? "" : " · พาออกมาเดินเพื่อดูท่า"}`));
});

// ---------------------------------------------------------------------
// ผู้เล่นเข้า / ออก
// ---------------------------------------------------------------------
Events.onClient("pets:hello", (p) => {
  ready.add(p.id);
  send(p, "pets:config", { cardKey: settings.cardKey, bookKey: settings.bookKey || "" });
  pushNpcs(p); pushStatus(p); pushDrops(p); pushEgg(p);
  const r = recOf(p);
  if (r && !beasts.has(p.id)) setTimeout(() => { if (recOf(p) && !beasts.has(p.id)) { const e = spawnPet(p, recOf(p)); if (e) notify(p, e, false); else pushStatus(p); } }, 3000);
});
Events.on("hmp:character:loaded", (payload) => {  // v1.12.2 ชื่อตัวละครขึ้นปกด้านในสมุด
  const p = payload && typeof payload === "object" ? (payload.player || (payload.session && payload.session.player) || null) : null;
  const n = nameFromCharacter(payload && payload.character);
  if (p && n) charName.set(p.id, n);  // สมุดที่เปิดอยู่ได้ชื่อใหม่ตอนอัปเดตรอบถัดไป (ทุก 15 วิ)
});
// v1.13.0 คู่มือ ArcaneMP ใช้ชื่อ "playerDisconnected" (เดิมฟังแค่ "playerDisconnect" = สัตว์ค้างในโลก) · ฟังทั้งสองชื่อ ลบซ้ำได้ไม่พัง
function playerGone(p) {
  if (!p) return;
  charName.delete(p.id); clearTimeout(afterT.get(p.id)); afterT.delete(p.id);
  unspawnPet(p); compUnspawn(p); spawnFail.delete(p.id); ready.delete(p.id); save("raise");
}
Events.on("playerDisconnect", playerGone);
Events.on("playerDisconnected", playerGone);
// v1.13.0 วาร์ป / เปลี่ยนพื้นที่ / เดินทางข้ามแผนที่ = เก็บสัตว์คู่ใจเข้าสมุดทันที (ตัวที่เกาะบ่าติดตัวไปเอง ไม่ต้องเก็บ)
const areaKey = (l) => (l && typeof l === "object" ? String(l.areaId ?? l.area ?? "") + "|" + String(l.virtualWorld ?? l.world ?? "") : "");
Events.on("playerLocationChanged", (p, cur, prev) => {
  if (!p || !compBeasts.has(p.id)) return;
  if (!cur || (prev && areaKey(cur) !== areaKey(prev))) compAutoStore(p, "วาร์ปไปที่อื่น");
});

// ---------------------------------------------------------------------
// หน้า 🐾 สัตว์เลี้ยง ในเมนู ADMIN
// ---------------------------------------------------------------------
const PERMS = [["petsFarm", "จัดการฟาร์ม (NPC / ราคา / เวลา)"], ["petsManage", "ดูสัตว์ที่กำลังเลี้ยง / ลบ"], ["petsWild", "เสกสัตว์ป่า (/pet spawn)"], ["petsSettings", "ตั้งค่าสัตว์เลี้ยง"]];
const anyPerm = (p) => PERMS.some(([k]) => can(p, k));
function pageState(p) {
  if (!anyPerm(p)) return null;
  const me = posOf(p), B = bag();
  const raising = all().map((pl) => { const r = recOf(pl); if (!r) return null; const s = spInfo(r.sp) || { th: r.sp, em: "🐾", img: "", imgAdult: "" }; const c = cfgOf(r.sp);
    return { sid: String(sidOf(pl)), player: nameOf(pl), th: (r.stage >= 4 ? "" : "ลูก") + s.th, em: s.em, img: r.stage >= 4 ? s.imgAdult : s.img, stage: r.stage, pct: Math.floor(pctOf(r)), food: !!r.food, water: !!r.water, leftMin: (r.stage === 0 || r.stage === 2) ? Math.ceil((c.feedMin * 60000 - r.waitMs) / 60000) : null, out: beasts.has(pl.id) }; }).filter(Boolean);
  const dist = (o) => (me && o && (!o.areaId || o.areaId === me.areaId) ? Math.round(Math.hypot(o.x - me.x, o.y - me.y) / 10) / 10 : null);
  return {
    version: VERSION, api: hasBeastApi(), bag: !!B, currency: B ? B.currency() : "ซิกเกิ้ล",
    perms: Object.fromEntries(PERMS.map(([k]) => [k, can(p, k)])),
    raising, offlineRaising: Object.keys(raise.byAcc).length - raising.length,
    npcs: farm.npcs.map((n) => ({ ...n, d: dist(n), lookName: (NPC_CANDIDATES.find(([id]) => id === n.look) || [0, n.look])[1] })),
    looks: npcLooks(),
    species: speciesList().map((s) => ({ ...s, ...cfgOf(s.sp), dropName: DROPS[s.sp] ? DROPS[s.sp][0] : "" })), foodPrice: farm.foodPrice, waterPrice: farm.waterPrice,
    drop: { ...farm.drop, onGround: drops.size },
    zones: farm.zones.map((z) => ({ ...z, d: dist(z), pets: Object.values(raise.byAcc).filter((r) => r.zone === z.id).length })),
    wild: [...wild.entries()].map(([id, w]) => ({ id, th: w.th, em: w.em, img: w.img || "", by: w.by, d: dist(w) })).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9)),
    settings, look: lookNow(),
    comp: { ...farm.comp, eggSp: EGG_SP.map((sp) => { const i = spInfo(sp) || { th: sp, em: "🐾" }; return { sp, th: i.th, em: i.em, year: eggYear(sp), gait: gaitOf(sp), gaitTh: GAIT_TH[gaitOf(sp)], rareTh: RARE_TH[(EGG_META[sp] || [1, 0])[1]] }; }), list: all().map((pl) => { const c = compOf(pl); return c ? { sid: String(sidOf(pl)), player: nameOf(pl), name: c.name, th: (spInfo(c.sp) || { th: c.sp }).th, img: imageOf(c.sp), em: (spInfo(c.sp) || { em: "🐾" }).em, happy: Math.floor(c.happy), mood: MOOD_TH[moodOf(c)], lv: lvOf(c), out: compBeasts.has(pl.id) } : null; }).filter(Boolean), total: Object.keys(raise.comp).length },
  };
}
const err = (e) => ({ error: e });
const findOnline = (sid) => all().find((x) => String(sidOf(x)) === String(sid)) || null;
const ADMIN_ACTS = {
  npcAdd(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    const at = posOf(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    const kind = d.kind === "buyer" ? "buyer" : "shop";
    const n = { id: newId(), kind, name: clip(d.name, 30) || (kind === "buyer" ? "รับซื้อสัตว์" : "ฟาร์มสัตว์วิเศษ"), look: kind === "buyer" ? "T3TownspersonFemale2" : "T3TownspersonMale3", x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), yaw: Math.round((at.yaw + 180) % 360), areaId: at.areaId, buys: [] };
    farm.npcs.push(n); save("farm"); spawnNpc(n); pushNpcs();
    log("pets", a, null, { npcAdd: kind });
    return `วาง NPC ${kind === "buyer" ? "💰 รับซื้อ" : "🏡 ร้านขาย"} แล้ว · เดินออกมาให้พ้นตัว NPC`;
  },
  // v1.5.0 📍 เขตเลี้ยงสัตว์
  zoneAdd(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    const at = posOf(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    const z = { id: newId(), name: clip(d.name, 30) || `เขตเลี้ยงสัตว์ ${farm.zones.length + 1}`, x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), areaId: at.areaId, r: num(d.r, 3, 300, 20) };
    farm.zones.push(z); save("farm"); pushNpcs();
    log("pets", a, null, { zoneAdd: z.name });
    return `สร้าง "${z.name}" รัศมี ${z.r} ม. แล้ว · ตอนนี้ปล่อยสัตว์ได้เฉพาะในเขต`;
  },
  zoneSet(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    const z = farm.zones.find((x) => x.id === d.id); if (!z) return err("ไม่พบเขต");
    if (d.name !== undefined) z.name = clip(d.name, 30) || z.name;
    if (d.r !== undefined) z.r = num(d.r, 3, 300, z.r);
    if (d.here) { const at = posOf(a); if (at) Object.assign(z, { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), areaId: at.areaId }); }
    save("farm"); pushNpcs();
    return "บันทึกเขตแล้ว";
  },
  zoneDel(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    const z = farm.zones.find((x) => x.id === d.id); if (!z) return err("ไม่พบเขต");
    farm.zones = farm.zones.filter((x) => x !== z); save("farm"); pushNpcs();
    log("pets", a, null, { zoneDel: z.name });
    return farm.zones.length ? `ลบ "${z.name}" แล้ว · สัตว์ในเขตนี้ย้ายไปเขตที่ใกล้ที่สุด` : `ลบ "${z.name}" แล้ว · ไม่มีเขตเหลือ สัตว์ตามได้ทุกที่`;
  },
  zoneGoto(a, d) {
    const z = farm.zones.find((x) => x.id === d.id); if (!z) return err("ไม่พบเขต");
    try { a.teleport(z.x, z.y, z.z, { snapToGround: true }); } catch (e) { return err(e.message); }
    return null;
  },
  npcSet(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    const n = farm.npcs.find((x) => x.id === d.id); if (!n) return err("ไม่พบ NPC");
    if (d.name !== undefined) n.name = clip(d.name, 30) || n.name;
    if (d.look !== undefined && NPC_CANDIDATES.some(([id]) => id === d.look)) n.look = d.look;
    if (Array.isArray(d.buys)) n.buys = d.buys.map(String).filter((s) => spInfo(s));
    if (d.here) { const at = posOf(a); if (at) Object.assign(n, { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), yaw: Math.round((at.yaw + 180) % 360), areaId: at.areaId }); }
    save("farm"); spawnNpc(n); pushNpcs();
    return "บันทึก NPC แล้ว";
  },
  npcDel(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    const n = farm.npcs.find((x) => x.id === d.id); if (!n) return err("ไม่พบ NPC");
    tryCall("npc destroy", () => Character.destroy(npcKey(n)));
    farm.npcs = farm.npcs.filter((x) => x !== n); save("farm"); pushNpcs();
    log("pets", a, null, { npcDel: n.name });
    return "ลบ NPC แล้ว";
  },
  npcGoto(a, d) {
    const n = farm.npcs.find((x) => x.id === d.id); if (!n) return err("ไม่พบ NPC");
    const r = ((n.yaw || 0) * Math.PI) / 180;
    try { a.teleport(n.x + Math.cos(r) * 200, n.y + Math.sin(r) * 200, n.z, { snapToGround: true }); } catch (e) { return err(e.message); }
    return null;
  },
  species(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    const s = spInfo(String(d.sp || "")); if (!s) return err("ไม่รู้จักชนิด");
    const c = cfgOf(s.sp);
    if (d.on !== undefined) c.on = !!d.on;
    if (d.price !== undefined) c.price = int(d.price, 0, 1e7, c.price);
    if (d.growMin !== undefined) c.growMin = int(d.growMin, 1, 100000, c.growMin);
    if (d.feedMin !== undefined) c.feedMin = int(d.feedMin, 1, 1440, c.feedMin);
    if (d.sell !== undefined) c.sell = int(d.sell, 0, 1e7, c.sell);
    if (d.weight !== undefined) c.weight = num(d.weight, 0, 100, c.weight);
    if (d.dropPrice !== undefined) c.dropPrice = int(d.dropPrice, 0, 1e7, c.dropPrice);
    save("farm"); registerItems();
    return null;
  },
  // v1.7.0 ตั้งค่าของดรอป
  dropCfg(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    if (d.chance !== undefined) farm.drop.chance = int(d.chance, 0, 100, farm.drop.chance);
    if (d.lifeSec !== undefined) farm.drop.lifeSec = int(d.lifeSec, 10, 3600, farm.drop.lifeSec);
    if (d.glow !== undefined) farm.drop.glow = int(d.glow, 0, 1000, farm.drop.glow);
    if (d.zCm !== undefined) farm.drop.zCm = int(d.zCm, -300, 300, farm.drop.zCm);
    if (d.good !== undefined) farm.drop.good = int(d.good, 0, 100, farm.drop.good);
    if (d.rare !== undefined) farm.drop.rare = int(d.rare, 0, 100, farm.drop.rare);
    if (farm.drop.good + farm.drop.rare > 100) farm.drop.good = 100 - farm.drop.rare;
    save("farm"); return "บันทึกแล้ว · ใช้กับของที่หล่นครั้งต่อไป";
  },
  // v1.7.0 ปุ่ม "ใช้ราคาแนะนำ": โต 10 นาที · ราคาลูก / รับซื้อ / ของดรอปตามระดับ · อาหาร 5 น้ำ 3 (ไม่แตะการเปิด/ปิดขาย)
  preset(a) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    for (const s of speciesList()) {
      const c = cfgOf(s.sp), t = TIERS[tierOf(s.sp)];
      Object.assign(c, { price: t.buy, sell: t.sell, dropPrice: t.drop, growMin: 10, feedMin: 15 });
    }
    farm.foodPrice = 5; farm.waterPrice = 3;
    save("farm"); registerItems(); for (const pl of all()) pushStatus(pl);
    log("pets", a, null, { preset: "v1.7.0" });
    return "ใช้ราคาแนะนำแล้ว · ทุกตัวโต 10 นาที";
  },
  prices(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    if (d.foodPrice !== undefined) farm.foodPrice = int(d.foodPrice, 0, 1e6, farm.foodPrice);
    if (d.waterPrice !== undefined) farm.waterPrice = int(d.waterPrice, 0, 1e6, farm.waterPrice);
    save("farm"); return "บันทึกราคาแล้ว";
  },
  kill(a, d) {
    if (!can(a, "petsManage")) return err("คุณไม่มีสิทธิ์");
    const pl = findOnline(d.sid); const r = pl && recOf(pl); if (!r) return err("ไม่ได้เลี้ยงสัตว์อยู่");
    unspawnPet(pl); delete raise.byAcc[accOf(pl)]; save("raise"); pushStatus(pl);
    notify(pl, "แอดมินลบสัตว์ที่คุณเลี้ยงอยู่", false); log("pets", a, pl, { removeRaise: r.sp });
    return `ลบสัตว์ของ ${nameOf(pl)} แล้ว`;
  },
  wildSpawn(a, d) {
    if (!can(a, "petsWild")) return err("คุณไม่มีสิทธิ์");
    const s = spInfo(String(d.sp || "")); if (!s) return err("เลือกชนิดก่อน");
    const at = posOf(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    const r = spawnWild(a, at, { ...s, use: d.baby ? s.baby : s.sp }, int(d.count, 1, 10, 1));
    return r.error ? err(r.error) : r.msg;
  },
  wildDel(a, d) { if (!can(a, "petsWild")) return err("คุณไม่มีสิทธิ์"); const w = wild.get(d.id); if (w) { despawn(w.beast); wild.delete(d.id); } return null; },
  wildClear(a) { if (!can(a, "petsWild")) return err("คุณไม่มีสิทธิ์"); return `ลบสัตว์ป่า ${clearWild(null)} ตัว`; },
  wildGoto(a, d) { const w = wild.get(d.id); if (!w) return err("ไม่พบ"); let pos = null; try { pos = w.beast.position; } catch { pos = null; } pos = pos || w; try { a.teleport(pos.x + 200, pos.y, pos.z, { snapToGround: true }); } catch (e) { return err(e.message); } return null; },
  settings(a, d) {
    if (!can(a, "petsSettings")) return err("คุณไม่มีสิทธิ์");
    if (d.maxWild !== undefined) settings.maxWild = int(d.maxWild, 0, 500, 30);
    if (d.maxDistM !== undefined) { settings.maxDistM = int(d.maxDistM, 0, 500, 40); if (settings.maxDistM > 0 && settings.maxDistM < 10) settings.maxDistM = 10; for (const pl of all()) { const r = recOf(pl); if (r) applyMode(pl, r); } }
    if (d.npcRangeM !== undefined) { settings.npcRangeM = num(d.npcRangeM, 1, 20, 3); pushNpcs(); }
    if (d.labelOn !== undefined) { settings.labelOn = !!d.labelOn; pushNpcs(); }
    if (d.labelRangeM !== undefined) { settings.labelRangeM = num(d.labelRangeM, 1, 200, 30); pushNpcs(); }
    if (d.labelHeightCm !== undefined) { settings.labelHeightCm = num(d.labelHeightCm, -100, 300, 0); pushNpcs(); }
    if (d.petCardHeightCm !== undefined) { settings.petCardHeightCm = num(d.petCardHeightCm, -100, 300, 0); for (const pl of all()) pushStatus(pl); }
    if (d.cardKey !== undefined && /^(?:[a-z0-9]|f(?:[1-9]|1[0-2])|insert|end|pageup|pagedown)$/.test(String(d.cardKey))) { settings.cardKey = String(d.cardKey); for (const pl of all()) send(pl, "pets:config", { cardKey: settings.cardKey }); }
    if (d.bookKey !== undefined) {  // v1.9.0 "" = ไม่มีปุ่ม
      const k = String(d.bookKey).toLowerCase().trim();
      if (k && !/^(?:[a-z0-9]|f(?:[1-9]|1[0-2])|insert|end|pageup|pagedown)$/.test(k)) return err("ปุ่มนี้ใช้ไม่ได้");
      if (k && k === String(settings.cardKey).toLowerCase()) return err("ซ้ำกับปุ่มการ์ดสัตว์");
      settings.bookKey = k; for (const pl of all()) send(pl, "pets:config", { cardKey: settings.cardKey, bookKey: k });
    }
    save("settings"); return "บันทึกแล้ว";
  },
  // v1.9.0 🥚 ไข่ + สัตว์คู่ใจ
  compCfg(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    const C = farm.comp;
    if (d.eggOn !== undefined) C.eggOn = !!d.eggOn;
    if (d.eggPrice !== undefined) C.eggPrice = int(d.eggPrice, 0, 1e7, C.eggPrice);
    if (d.medPrice !== undefined) C.medPrice = int(d.medPrice, 0, 1e7, C.medPrice);
    if (d.decayPerHour !== undefined) C.decayPerHour = num(d.decayPerHour, 0, 100, C.decayPerHour);
    for (const [k, lo, hi] of [["hatchMin", 0, 1440], ["gFeed", 0, 600], ["gPlay", 0, 600], ["gBrush", 0, 600], ["careAdd", 1, 100], ["bandLo", 0, 99], ["bandHi", 1, 100], ["happyUp", 0, 100], ["happyDown", 0, 100], ["maxComp", 1, 10]])
      if (d[k] !== undefined) C[k] = num(d[k], lo, hi, C[k]);
    if (!(C.bandLo < C.bandHi)) { C.bandLo = 40; C.bandHi = 80; }
    if (d.dieMin !== undefined) C.dieMin = int(d.dieMin, 1, 1440, C.dieMin);
    if (d.dropMin !== undefined) C.dropMin = int(d.dropMin, 1, 1440, C.dropMin);
    if (d.odds && typeof d.odds === "object") { C.odds = { ...C.odds }; for (const sp of EGG_SP) if (d.odds[sp] !== undefined) C.odds[sp] = int(d.odds[sp], 0, 100, C.odds[sp] || 0); }
    if (!EGG_SP.some((sp) => (C.odds[sp] || 0) > 0)) C.odds = EGG_ODDS0();
    if (d.years && typeof d.years === "object") { C.years = { ...C.years }; for (const sp of EGG_SP) if (d.years[sp] !== undefined) C.years[sp] = int(d.years[sp], 1, 7, eggYear(sp)); }
    if (d.byYear !== undefined) C.byYear = !!d.byYear;
    if (d.leashM !== undefined) C.leashM = int(d.leashM, 3, 500, C.leashM);
    if (d.gait && typeof d.gait === "object") { C.gait = { ...C.gait }; for (const sp of EGG_SP) if (GAITS.includes(d.gait[sp])) C.gait[sp] = d.gait[sp]; for (const [pid, b] of compBeasts) { const pl = all().find((x) => x.id === pid), c = pl && compOf(pl); if (c && b) compMode(pl, c); } }
    if (d.snd && typeof d.snd === "object") { C.snd = { ...EGG_SND0(), ...C.snd }; for (const k of Object.keys(EGG_SND0())) if (d.snd[k] !== undefined) C.snd[k] = clip(String(d.snd[k] || "").replace(/[^A-Za-z0-9_]/g, ""), 80); }
    save("farm"); registerItems(); return "บันทึกแล้ว";
  },
  compKill(a, d) {
    if (!can(a, "petsManage")) return err("คุณไม่มีสิทธิ์");
    const pl = findOnline(d.sid); const c = pl && compOf(pl); if (!c) return err("ไม่มีสัตว์คู่ใจ");
    compUnspawn(pl); delete raise.comp[accOf(pl)]; compPromote(accOf(pl)); save("raise"); pushBook(pl);
    notify(pl, "แอดมินลบสัตว์คู่ใจของคุณ", false); log("pets", a, pl, { removeComp: c.sp });
    return `ลบสัตว์คู่ใจของ ${nameOf(pl)} แล้ว`;
  },
};
let warned = false, adminReg = "", startErr = [];  // v1.12.2 สถานะหน้าแอดมินให้ /petcheck
function registerWithHost() {
  const api = host();
  if (!api) { if (!warned) console.warn(`[${RES}] ${HOST} v1.9.0+ not found: admin page off`); warned = true; adminReg = `${HOST} not found`; return false; }
  warned = false;
  try { api.registerPerms(RES, PERMS, "สัตว์เลี้ยง"); } catch (e) { console.warn(`[${RES}] registerPerms: ${e.message}`); }
  const ok = api.registerPage({ id: PAGE_ID, name: "สัตว์เลี้ยง", resource: RES, script: `/${RES}/ui/admin-page.js`, style: `/${RES}/ui/admin-page.css`, show: anyPerm, state: pageState,
    act(p, type, data) { const fn = ADMIN_ACTS[type]; return fn ? fn(p, data || {}) : null; } });
  adminReg = ok === false ? "refused by sixski-admin" : "OK";
  return ok !== false;
}

// ---------------------------------------------------------------------
// API ให้ resource อื่น
// ---------------------------------------------------------------------
Exports.register("api", {
  version: VERSION,
  status: (p) => statusOf(p),
  species: () => speciesList().map((s) => ({ ...s, ...cfgOf(s.sp) })),
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false;
function startUp() {
  if (started) return; started = true;
  // v1.12.2 ลงทะเบียนหน้าแอดมินก่อน · ขั้นอื่นพังก็ไม่ทำให้เมนูหาย
  const step = (name, fn) => { try { fn(); } catch (e) { startErr.push(`${name}: ${e && e.message ? e.message : e}`); console.warn(`[${RES}] start ${name} failed: ${e && e.stack ? e.stack : e}`); } };
  let reg = false; step("admin page", () => { reg = registerWithHost(); });
  step("species", () => { for (const s of speciesList()) cfgOf(s.sp); });
  step("npc", () => { for (const n of farm.npcs) spawnNpc(n); });
  if (!reg) { let k = 0; const t = setInterval(() => { if (registerWithHost() || ++k > 30) clearInterval(t); }, 2000); }
  if (!registerItems()) { console.warn(`[${RES}] ${BAG} v1.3.1+ not found: shop / items off until it starts`); let k = 0; const t = setInterval(() => { if (registerItems() || ++k > 30) clearInterval(t); }, 2000); }
  for (const p of all()) { pushNpcs(p); pushStatus(p); }
  console.log(`[${RES}] v${VERSION} ready · ${speciesList().length} species · pictures ${speciesList().filter((s) => s.img).length} · drop pictures ${Object.keys(DROPS).flatMap((sp) => variantsOf(sp).map((v) => dropImg(sp, v))).filter(Boolean).length} · ${farm.npcs.length} NPC · raising ${Object.keys(raise.byAcc).length} · companions ${Object.keys(raise.comp).length + Object.values(raise.box).reduce((n, b) => n + (Array.isArray(b) ? b.length : 0), 0)} · Beast API ${hasBeastApi() ? "OK" : "MISSING"} · Bag ${bag() ? "OK" : "MISSING"} · data: ${DATA_DIR}`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) { hostApi = null; setTimeout(registerWithHost, 500); }
  if (name === BAG) { bagApi = null; setTimeout(registerItems, 500); }
});
setTimeout(startUp, 2000);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  for (const p of all()) { unspawnPet(p); compUnspawn(p); }
  clearWild(null);
  for (const dr of [...drops.values()]) dropRemove(dr);
  for (const n of farm.npcs) tryCall("npc destroy", () => Character.destroy(npcKey(n)));
  saveAllNow();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  try { bag() && bag().unregisterItemMenu("sixskipets"); } catch { /* ไม่เป็นไร */ }
});
