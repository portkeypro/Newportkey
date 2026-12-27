// =====================================================================
// sixski-pets (ฝั่งเซิร์ฟเวอร์)  v1.14.0 — 📖 สมุดสัตว์เลี้ยง
// 🏡 NPC ร้านขาย (กด F): ไข่สัตว์วิเศษ / อาหาร / ยา / น้ำผึ้งฟีนิกซ์ → เข้ากระเป๋า F5 (Portkey_Bag v1.3.1+)
// 📖 สมุด (/petbook หรือปุ่ม Z): ฟักไข่ · ดูแล · พาออกมาทีละตัว · ให้อาหารทุกตัว
// 🥕 ความหิวลดตามเวลาจริง แม้อยู่ในสมุด ออกเกม หรือปิดเซิร์ฟ · 0% = ตายถาวร · 🍯 น้ำผึ้งฟีนิกซ์ = ไม่หิวไม่ตาย 3 วัน
// ⭐ ดาว 1-3 สุ่มตอนวางไข่ (ติดตัวตลอด) · 💞 ความผูกพัน Lv 1-5 จากการดูแล · 🎁 หาของได้จำกัดต่อวันต่อตัวละคร
// 💰 NPC รับซื้อ (กด F): เฉพาะของที่สัตว์หามา
// 🌿 สัตว์แบบเก่า (ลูกสัตว์ / ตัวโต ก่อน v1.14.0) ย้ายเข้าสมุดเอง ปล่อยเข้าป่าได้อย่างเดียว
// ⚔️ สั่งสัตว์โจมตีผู้เล่นที่เล็งอยู่: ปุ่ม N หรือ /petattack (v1.19.0)
// 🌿 แอดมิน: /pet spawn <ชนิด> [จำนวน] เสกสัตว์ป่า · /pet clear · /pet clearall · /pet list
// ข้อมูล: data\sixski-pets\ (farm.json, raise.json, settings.json)
// ทุกคำสั่งของเกมอยู่ใน try: ถ้า ArcaneMP เวอร์ชันนี้ไม่มีคำสั่งไหน จะแจ้งและเขียน log แทนการพัง
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "sixski-pets";
const VERSION = "1.19.0";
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
const DEFAULT_SETTINGS = { cardKey: "z", npcRangeM: 3, maxWild: 30, wildRadiusM: 8, bookKey: "", atkKey: "n" };  // cardKey = ปุ่มเปิดสมุด (Z) · bookKey = ปุ่มสำรอง ("" = ไม่มี)
const settings = { ...DEFAULT_SETTINGS, ...readJson(FILES.settings, {}) };
// v1.2.1: ปุ่มการ์ดสัตว์ค่าเริ่ม P → Z (ถ้าเคยตั้งเป็นปุ่มอื่นเอง คงไว้)
if (!settings.keyZ) { if (String(settings.cardKey).toLowerCase() === "p") settings.cardKey = "z"; settings.keyZ = true; try { writeJson(FILES.settings, settings); } catch { /* ไม่เป็นไร */ } }
const farm = readJson(FILES.farm, {});
if (!Array.isArray(farm.npcs)) farm.npcs = [];
if (!farm.species || typeof farm.species !== "object") farm.species = {};
if (!Number.isFinite(farm.foodPrice)) farm.foodPrice = 5;
farm.drop = { good: 25, rare: 5, ...(farm.drop && typeof farm.drop === "object" ? farm.drop : {}) };  // v1.8.0 good / rare = โอกาส (%) ได้ของดี / ของหายาก
// v1.9.0 🥚 ไข่สัตว์วิเศษ + สัตว์คู่ใจ (ตั้งค่าได้ที่หน้าแอดมิน)
// v1.12.0 ไข่สุ่มได้ 13 ชนิด ตามชั้นปีของตัวละคร: years = ปีที่เริ่มสุ่มได้ · odds = น้ำหนักสุ่ม (ค่าเริ่มตามความหายาก)
const EGG_META = {  // ชนิด: [ปีที่เริ่มได้, ความหายาก 0-3]
  Puffskein: [1, 0], Jobberknoll: [1, 0], Fwooper: [2, 0], GiantPurpleToad: [2, 0], Mooncalf: [3, 1], Kneazle: [3, 1], Diricawl: [4, 1],
  Niffler: [4, 2], Graphorn: [5, 2], Hippogriff: [5, 2], Unicorn: [6, 3], Thestral: [6, 3], Phoenix: [7, 3],
};
const ATK_SP0 = ["Graphorn", "Hippogriff", "Thestral", "Unicorn"];  // v1.19.0 ตัวใหญ่ = โจมตีได้ · ตัวอื่นแค่ขู่ (แก้ได้ที่หน้าแอดมิน)
const RARE_TH = ["ธรรมดา", "หายาก", "หายากมาก", "ตำนาน"], RARE_W = [60, 25, 12, 3];
const EGG_ODDS0 = () => Object.fromEntries(Object.entries(EGG_META).map(([sp, [, r]]) => [sp, RARE_W[r]]));
const EGG_YEARS0 = () => Object.fromEntries(Object.entries(EGG_META).map(([sp, [y]]) => [sp, y]));
const EGG_SND0 = () => ({ start: "", ready: "", crack: "", born: "" });  // v1.12.0 ชื่อเสียงของเกม (Wwise) แต่ละจังหวะ · "" = ใช้เสียงในสมุด
farm.comp = { eggOn: true, eggPrice: 60, medPrice: 30, odds: EGG_ODDS0(), years: EGG_YEARS0(), byYear: true, snd: EGG_SND0(), decayPerHour: 10, dieMin: 30, dropMin: 60, hatchMin: 30, gFeed: 20, bookFeed: 2, gPlay: 40, gBrush: 20, careAdd: 20, bandLo: 40, bandHi: 80, happyUp: 10, happyDown: 5, maxComp: 50, leashM: 10, gait: {},
  starOdds: [70, 25, 5], starGood: [0, 5, 10], starRare: [0, 1, 3], dayCap: 5, honeyPrice: 1000, honeyTrade: 3, honeyDays: 3, honeyCool: 7, atkOn: true, atkPct: 5, atkLv: 1.5, atkStar: 2, atkMax: 15, atkCool: 20, atkRangeM: 15, atkFeed: 5, atkSp: {},  // v1.14.0 ดาว · ของต่อวัน · น้ำผึ้งฟีนิกซ์
  ...(farm.comp && typeof farm.comp === "object" ? farm.comp : {}) };
if (!farm.v114) {  // v1.14.0 ค่าใหม่ที่ต้องเปลี่ยนแม้เคยบันทึกค่าเดิมไว้: พาออกมาเดินหิว 20%/ชม. (เดิม 60) · ไม่จำกัด 3 ตัว (50 = กันเซิร์ฟหน่วง)
  farm.v114 = true; farm.comp.gFeed = 20; farm.comp.maxComp = 50;
  try { writeJson(FILES.farm, farm); } catch { /* ไม่เป็นไร */ }
}
const raise = readJson(FILES.raise, {});
if (!raise.v114) {  // v1.14.0 สำรองไฟล์เดิมก่อนย้ายสัตว์แบบเก่าเข้าสมุด
  try { if (fs.existsSync(FILES.raise)) fs.copyFileSync(FILES.raise, path.join(DATA_DIR, "raise.before-1.14.0.json")); } catch (e) { console.warn(`[${RES}] backup raise.json: ${e.message}`); }
}
if (!farm.comp.gait || typeof farm.comp.gait !== "object") farm.comp.gait = {};
const GAITS = ["walk", "jog", "sprint"], GAIT_TH = { walk: "เดิน", jog: "วิ่งเหยาะ", sprint: "วิ่งเร็ว" };
const gaitOf = (sp) => (GAITS.includes(farm.comp.gait[sp]) ? farm.comp.gait[sp] : "jog");  // v1.13.0 ท่าเดินตาม (ค่าเริ่มวิ่งเหยาะ · เดิน = ตามไม่ทันจนตัวไหล)
const leashM = () => num(farm.comp.leashM, 3, 500, 10);
if (!raise.byAcc || typeof raise.byAcc !== "object") raise.byAcc = {};
if (!raise.shopPos || typeof raise.shopPos !== "object") raise.shopPos = {};   // v1.3.1: ตำแหน่งหน้าต่างร้าน (% ของจอ) ต่อผู้เล่น
{ // v1.12.0 ค่าโอกาสเดิม 3 ชนิด (50/35/15 ที่ยังไม่เคยแก้) = ใช้ค่าใหม่ 13 ชนิด · ชนิดที่ยังไม่มีค่า = ค่าเริ่มตามความหายาก
  const C = farm.comp, o = C.odds && typeof C.odds === "object" ? C.odds : {}, k = Object.keys(o).sort().join();
  if (k === "Mooncalf,Niffler,Puffskein" && o.Puffskein === 50 && o.Mooncalf === 35 && o.Niffler === 15) C.odds = EGG_ODDS0();
  else C.odds = { ...EGG_ODDS0(), ...o };
  C.years = { ...EGG_YEARS0(), ...(C.years && typeof C.years === "object" ? C.years : {}) };
  C.snd = { ...EGG_SND0(), ...(C.snd && typeof C.snd === "object" ? C.snd : {}) };
}
for (const k of ["comp", "hatch", "dex", "box", "old", "dead", "day", "mark"]) if (!raise[k] || typeof raise[k] !== "object") raise[k] = {};  // ผูกกับตัวละคร: สัตว์คู่ใจ / ไข่ / สมุดสะสม / ในสมุด / สัตว์แบบเก่า / แจ้งตาย / ของที่หาได้วันนี้
const timers = {};
function save(name) {
  if (timers[name]) return;
  timers[name] = setTimeout(() => { timers[name] = null; try { writeJson(FILES[name], name === "farm" ? farm : name === "raise" ? raise : settings); } catch (e) { console.error(`[${RES}] save ${name}: ${e.message}`); } }, 800);
}
function saveAllNow() { for (const n of Object.keys(FILES)) saveNow(n); }

function saveNow(name) { if (timers[name]) { clearTimeout(timers[name]); timers[name] = null; } try { writeJson(FILES[name], name === "farm" ? farm : name === "raise" ? raise : settings); } catch (e) { console.error(`[${RES}] save ${name}: ${e.message}`); } }

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
let hostApi = null, bagApi = null;
function host() { if (!hostApi) { try { hostApi = Exports.get(HOST, "api"); } catch { hostApi = null; } } return hostApi && typeof hostApi.registerPage === "function" ? hostApi : null; }
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = host(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = host(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
function bag() { if (!bagApi) { try { bagApi = Exports.get(BAG, "api"); } catch { bagApi = null; } } return bagApi && typeof bagApi.registerItem === "function" ? bagApi : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch { /* ออกไปแล้ว */ } }
const notify = (p, msg, ok = true) => send(p, "pets:notify", { msg, ok });
// v1.14.0 ภารกิจ (Portkey_Book) แบบ "เลี้ยงสัตว์" / "เก็บไอเทมได้เอง"
function questEvent(p, type, data) { try { const b = Exports.get("Portkey_Book", "api"); if (b && typeof b.event === "function") b.event(p, type, data); } catch { /* ไม่มีสมุดภารกิจ */ } }
const refreshAdmin = () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const accOf = (p) => String((p && (p.accountId || p.nickname)) || "");
const nameOf = (p) => charOf(p, String((p && p.nickname) || "ผู้เล่น")); // ชื่อที่กรอกตอนสร้างตัวละคร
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
const FOOD_IMG = () => fileImg("pet_food"), HONEY_IMG = () => fileImg("pet_honey");
// ของที่สัตว์หาได้ (ธรรมดา): [ชื่อไทย, ระดับชนิด 1 ธรรมดา · 2 กลาง · 3 หายาก · 4 ตำนาน]
const DROPS = {
  Puffskein: ["ขนพัฟสกีน", 1], GiantPurpleToad: ["ไข่คางคกม่วง", 1], Diricawl: ["ขนนกไดริคอล", 1], Jobberknoll: ["ขนนกจ็อบเบอร์นอลล์", 1],
  Niffler: ["เหรียญเก่าที่ขุดเจอ", 2], Mooncalf: ["ขี้มูนคาล์ฟ", 2], Fwooper: ["ขนนกฟวูเปอร์", 2], Kneazle: ["ขนนีซเซิล", 2],
  Hippogriff: ["ขนนกฮิปโปกริฟฟ์", 3], Thestral: ["ขนหางเทสตรัล", 3], Graphorn: ["เขากราฟอร์น", 3], Unicorn: ["ขนยูนิคอร์น", 4], Phoenix: ["ขนนกฟีนิกซ์", 4],
};
// ราคารับซื้อเริ่มต้นของของธรรมดา ตามระดับชนิด
const TIERS = { 1: 10, 2: 20, 3: 35, 4: 60 };
const tierOf = (sp) => (DROPS[sp] ? DROPS[sp][1] : 2);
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
let catalogCache = null;
function speciesList() {
  if (catalogCache) return catalogCache;
  let raw = null;
  try { if (hasBeastApi() && typeof Beast.catalog === "function") raw = Beast.catalog(); } catch (e) { console.warn(`[${RES}] Beast.catalog: ${e.message}`); }
  const names = new Set((Array.isArray(raw) ? raw : []).map((x) => String(x.species || x.id || x.name || "")).filter(Boolean));
  if (!names.size) for (const s of Object.keys(TH)) { names.add(s); if (s !== "Phoenix") names.add(s + "Offspring"); }
  const colors = new Map((Array.isArray(raw) ? raw : []).map((x) => [String(x.species || x.id || x.name || ""), Array.isArray(x.colors) ? x.colors : []]));  // v1.14.0 สีของแต่ละชนิด
  const adults = [...names].filter((s) => !s.endsWith("Offspring"));
  catalogCache = adults.map((sp) => {
    const t = TH[sp] || [sp, "🐾"];
    const baby = names.has(sp + "Offspring") ? sp + "Offspring" : sp;
    return { sp, th: t[0], em: t[1], img: imageOf(sp), imgAdult: adultImageOf(sp), baby, colors: colors.get(baby) || [] };
  });
  return catalogCache;
}
const spInfo = (sp) => speciesList().find((x) => x.sp === sp) || null;
function cfgOf(sp) {  // ค่าต่อชนิด: ราคารับซื้อของที่หาได้ (ค่าของระบบเลี้ยงแบบเก่าที่ค้างในไฟล์ไม่ใช้แล้ว)
  if (!farm.species[sp]) { farm.species[sp] = {}; save("farm"); }
  const c = farm.species[sp];
  if (!Number.isFinite(c.dropPrice)) c.dropPrice = TIERS[tierOf(sp)];
  return c;
}
const itemBaby = (sp) => `pet_baby_${sp.toLowerCase()}`;
const itemAdult = (sp) => `pet_adult_${sp.toLowerCase()}`;
const ITEM_FOOD = "pet_food", ITEM_HONEY = "pet_honey";
const itemDrop = (sp, v = 0) => `pet_drop_${sp.toLowerCase()}${VSUF[v] || ""}`;  // v1.7.0 · v1.8.0 ระดับ
const dropPriceOf = (sp, v = 0) => Math.round(cfgOf(sp).dropPrice * VMULT[v]);
function dropFromItem(id) {  // v1.8.0 pet_drop_<ชนิด>[_good|_rare] -> { sp, v }
  const m = /^pet_drop_([a-z]+?)(_good|_rare)?$/.exec(String(id || "")); if (!m) return null;
  const sp = Object.keys(DROPS).find((x) => x.toLowerCase() === m[1]); if (!sp) return null;
  const v = m[2] === "_rare" ? 2 : m[2] === "_good" ? 1 : 0;
  return variantsOf(sp).includes(v) ? { sp, v } : null;
}
// ไอเท็มใน Portkey_Bag (สร้าง / อัปเดตอัตโนมัติ)
let itemsReady = false;
function registerItems() {
  const B = bag(); if (!B) return false;
  try {
    B.ensureCategory({ id: "pets", label: "สัตว์เลี้ยง", icon: "🐾" });
    for (const s of speciesList()) {
      // สัตว์แบบเก่า: ยังต้องลงทะเบียนไว้ ของที่ค้างในกระเป๋าจะได้ไม่หายก่อนย้ายเข้าสมุด
      const old = { icon: s.em, category: "pets", weight: 0.1, maxStack: 10, noGive: true, noDrop: true, managedBy: RES, desc: "สัตว์แบบเก่า · เปิดสมุดสัตว์เลี้ยง (/petbook) แล้วจะย้ายเข้าสมุดเอง" };
      B.registerItem(itemBaby(s.sp), { label: `ลูก${s.th}`, image: s.img, ...old });
      B.registerItem(itemAdult(s.sp), { label: `${s.th}ตัวโต`, image: s.imgAdult, ...old });
      for (const v of variantsOf(s.sp)) B.registerItem(itemDrop(s.sp, v), { label: dropName(s.sp, v), icon: v === 2 ? "💎" : "🎁", image: dropImg(s.sp, v), category: "pets", weight: 0.1, maxStack: 50, managedBy: RES, desc: `${VTH[v]} · ของจาก${s.th} · ขายได้ที่ NPC รับซื้อสัตว์ ${dropPriceOf(s.sp, v)} ${B.currency()}` });
    }
    B.registerItem(ITEM_FOOD, { label: "อาหารสัตว์", icon: "🥕", image: FOOD_IMG(), category: "pets", weight: 0.2, maxStack: 50, managedBy: RES, desc: "ให้สัตว์ในสมุด (/petbook) · อิ่มขึ้นครั้งละ 1 ชิ้น" });
    B.registerItem(ITEM_HONEY, { label: "น้ำผึ้งฟีนิกซ์", icon: "🍯", image: HONEY_IMG(), category: "pets", weight: 0.3, maxStack: 10, managedBy: RES, desc: `ให้สัตว์กินในสมุด (/petbook) · ไม่หิวไม่ตาย ${honeyDays()} วัน · ตัวเดิมกินได้ทุก ${honeyCool()} วัน` });
    // v1.9.0 ไข่สัตว์วิเศษ + ยารักษาสัตว์ (สัตว์คู่ใจ)
    B.registerItem(ITEM_EGG, { label: "ไข่สัตว์วิเศษ", icon: "🥚", image: EGG_IMG(), category: "pets", weight: 0.5, maxStack: 10, managedBy: RES, desc: "คลิกขวา > ฟักไข่ (เปิดสมุด) · สุ่มชนิดตามชั้นปี และสุ่มดาว 1-3" });
    B.registerItem(ITEM_MED, { label: "ยารักษาสัตว์", icon: "💊", image: "", category: "pets", weight: 0.1, maxStack: 20, managedBy: RES, desc: `ให้สัตว์คู่ใจตอนป่วย · หายป่วย ความสุขกลับมา ${MED_TO}%` });
    if (typeof B.registerItemMenu === "function") B.registerItemMenu("sixskipets", { list: itemMenuList, run: itemMenuRun });
    itemsReady = true;
    return true;
  } catch (e) { console.warn(`[${RES}] register bag items: ${e.message}`); return false; }
}

// ---------------------------------------------------------------------
// v1.14.0 สัตว์แบบเก่า (ลูกสัตว์ / ตัวโต จากระบบเลี้ยงขายเดิม): ย้ายจากกระเป๋าและตัวที่เลี้ยงค้างเข้าสมุด
// raise.old[acc] = { "<ชนิด>:b" | "<ชนิด>:a": จำนวน }  (b = ลูก · a = ตัวโต) · ปล่อยเข้าป่าได้อย่างเดียว
// ---------------------------------------------------------------------
const ready = new Set();      // player.id ที่ฝั่งเกมโหลดเสร็จแล้ว (ส่ง pets:hello มาแล้ว)
const oldName = (sp, kind) => { const s = spInfo(sp) || { th: sp }; return kind === "a" ? `${s.th}ตัวโต` : `ลูก${s.th}`; };
function oldList(acc) {
  return Object.entries(raise.old[acc] || {}).filter(([, n]) => n > 0).map(([key, n]) => {
    const [sp, kind] = key.split(":"), s = spInfo(sp) || { em: "🐾", img: "", imgAdult: "" };
    return { key, n, th: oldName(sp, kind), em: s.em, img: kind === "a" ? s.imgAdult : s.img };
  });
}
function migrateOld(p) {
  const acc = accOf(p), B = bag(), got = []; if (!acc) return 0;
  const r = raise.byAcc[acc];
  if (r) { if (r.sp) got.push([`${r.sp}:${r.stage >= 4 ? "a" : "b"}`, 1]); delete raise.byAcc[acc]; }
  if (B) for (const s of speciesList()) for (const [kind, item] of [["b", itemBaby(s.sp)], ["a", itemAdult(s.sp)]]) {
    const n = Number(tryCall("old count", () => B.count(p, item))) || 0;
    if (n > 0 && tryCall("old take", () => B.take(p, item, n))) got.push([`${s.sp}:${kind}`, n]);
  }
  if (!got.length) return 0;
  const o = raise.old[acc] || (raise.old[acc] = {}); let sum = 0;
  for (const [k, n] of got) { o[k] = (o[k] || 0) + n; sum += n; }
  saveNow("raise");  // ของออกจากกระเป๋าแล้ว = บันทึกทันที
  notify(p, `ย้ายสัตว์แบบเก่า ${sum} ตัวเข้าสมุดแล้ว · เปิดสมุด (/petbook) หน้า "สัตว์ของฉัน" เพื่อปล่อยเข้าป่า`);
  log("pets", p, null, { oldToBook: Object.fromEntries(got) });
  return sum;
}
function oldRelease(p, key) {
  const acc = accOf(p), o = raise.old[acc]; key = String(key || "");
  if (!o || !Object.prototype.hasOwnProperty.call(o, key) || !(o[key] > 0)) return "ไม่มีสัตว์ตัวนี้แล้ว";
  if (--o[key] <= 0) delete o[key];
  if (!Object.keys(o).length) delete raise.old[acc];
  save("raise");
  const [sp, kind] = key.split(":"); log("pets", p, null, { oldRelease: key });
  return { msg: `ปล่อย${oldName(sp, kind)}เข้าป่าแล้ว 🌿` };
}
function beastPos(b) {
  let v = null;
  try { v = b.position; } catch { v = null; }
  if (!v || !Number.isFinite(Number(v.x))) { try { v = typeof b.getPosition === "function" ? b.getPosition() : null; } catch { v = null; } }
  if (!v || !Number.isFinite(Number(v.x))) { try { v = typeof b.location === "function" ? b.location() : b.location; } catch { v = null; } }
  return v && Number.isFinite(Number(v.x)) ? { x: Math.round(+v.x), y: Math.round(+v.y), z: Math.round(+v.z) } : null;
}

// ---------------------------------------------------------------------
// เมนูคลิกขวาในกระเป๋า (Portkey_Bag)
// ---------------------------------------------------------------------
function itemMenuList(p, itemId) {
  if (itemId === ITEM_EGG) return [{ key: "book", name: "🥚 ฟักไข่ (เปิดสมุด)" }];  // v1.9.0
  if (itemId === ITEM_FOOD) return [{ key: "book", name: "🥕 ให้อาหาร (เปิดสมุด)" }];
  if (itemId === ITEM_HONEY) return [{ key: "book", name: "🍯 ให้น้ำผึ้ง (เปิดสมุด)" }];
  if (itemId === ITEM_MED) return [{ key: "med", name: "💊 ให้ยาสัตว์คู่ใจ" }];
  return [];
}
function itemMenuRun(p, itemId, key) {
  const B = bag(); if (!B) return;
  const say = (t, ok = true) => { tryCall("bag msg", () => B.msg(p, t, ok)); notify(p, t, ok); };
  if (key === "book") { tryCall("closeBag", () => B.closeBag(p)); return pushBook(p, true); }
  if (key === "med") { const r = compMed(p); return typeof r === "string" ? say(r, false) : say(r.msg); }
}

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
const pushNpcs = (p) => { const d = { list: npcsForClient(), rangeM: settings.npcRangeM }; if (p) send(p, "pets:npcs", d); else for (const pl of all()) send(pl, "pets:npcs", d); };
const RARE_ITEMS = () => speciesList().filter((s) => variantsOf(s.sp).includes(2)).sort((a, b) => dropPriceOf(a.sp, 2) - dropPriceOf(b.sp, 2)).map((s) => itemDrop(s.sp, 2));  // 💎 ของหายาก เรียงจากถูกสุด
// v1.16.0 NPC ตัวเดียวซื้อและขายได้: kind = "both" | "shop" (ขายอย่างเดียว) | "buyer" (รับซื้ออย่างเดียว) · NPC เดิมเป็นแบบเดิม
const KIND_TH = { both: "ซื้อและขาย", shop: "ขายอย่างเดียว", buyer: "รับซื้ออย่างเดียว" };
const cleanKind = (k) => (KIND_TH[k] ? k : "both");
const sellsTo = (n) => n.kind === "shop" || n.kind === "both", buysFrom = (n) => n.kind === "buyer" || n.kind === "both";
const SHOP_WHAT = () => ({ [ITEM_EGG]: "egg", [ITEM_FOOD]: "food", [ITEM_MED]: "med", [ITEM_HONEY]: "honey" });
function shopData(p, n) {
  const B = bag(), cur = B ? B.currency() : "ซิกเกิ้ล", have = (it) => (B ? B.count(p, it) : 0);
  const base = { id: n.id, kind: n.kind, name: n.name, money: B ? B.money(p) : 0, currency: cur, bagOk: !!B, pos: raise.shopPos[accOf(p)] || null };
  let drops = null;
  if (buysFrom(n)) {
    // ของธรรมดาโชว์ทุกชนิดที่ NPC นี้รับซื้อ · ของดี / ของหายาก โชว์เฉพาะที่มีในกระเป๋า
    drops = speciesList().filter((s) => DROPS[s.sp] && (!n.buys || !n.buys.length || n.buys.includes(s.sp)))
      .flatMap((s) => variantsOf(s.sp).map((v) => ({ sp: s.sp, item: itemDrop(s.sp, v), v, th: dropName(s.sp, v), em: v === 2 ? "💎" : "🎁", img: dropImg(s.sp, v), price: dropPriceOf(s.sp, v), have: have(itemDrop(s.sp, v)) })))
      .filter((x) => x.v === 0 || x.have > 0);
    if (!sellsTo(n)) { const d = { ...base, drops }; return { ...d, win: shopWin(p, n, d) }; }
  }
  const C = farm.comp;
  const d = { ...base, ...(drops ? { drops } : {}),
    egg: C.eggOn ? { price: C.eggPrice, img: EGG_IMG(), have: have(ITEM_EGG) } : null,
    food: { price: farm.foodPrice, img: FOOD_IMG(), have: have(ITEM_FOOD) }, med: { price: C.medPrice, img: "", have: have(ITEM_MED) },
    honey: { price: C.honeyPrice, img: HONEY_IMG(), have: have(ITEM_HONEY), days: honeyDays(), cool: honeyCool(), need: honeyTrade(), rare: RARE_ITEMS().reduce((t, it) => t + have(it), 0) } };
  return { ...d, win: shopWin(p, n, d) };
}
// v1.16.0 ข้อมูลแบบเดียวกับหน้าร้านค้าของ Portkey_Shop (แท็บซื้อ/ขาย · ขายทั้งหมด · แลกน้ำผึ้งด้วยของหายาก)
const TRADE_ID = "honeyTrade";
function shopWin(p, n, d) {
  const B = bag(); if (!B) return null;
  let w = null; try { w = B.weight ? B.weight(p) : null; } catch { w = null; }
  const itm = (id) => { try { return (B.item && B.item(id)) || {}; } catch { return {}; } };
  const card = (id, label, icon, img, desc, price, owned) => { const i = itm(id); return { itemId: id, label: i.label || label, icon, image: img || "", desc, price, owned, maxStack: i.maxStack || 50, weight: i.weight || 0 }; };
  const stock = [], buy = [];
  if (sellsTo(n)) {
    const add = (o, id, label, icon, desc) => { if (o) stock.push({ ...card(id, label, icon, o.img, desc, o.price, o.have), limited: false, qty: 0, maxQty: 50 }); };
    add(d.egg, ITEM_EGG, "ไข่สัตว์วิเศษ", "🥚", "ฟักในสมุด (พิมพ์ /petbook) สุ่มชนิดและดาว ★ ถึง ★★★");
    add(d.food, ITEM_FOOD, "อาหารสัตว์", "🥕", "ให้ในสมุด หิวหมด = ตาย แม้ออกเกม อย่าลืมให้อาหารทุกวัน");
    add(d.med, ITEM_MED, "ยารักษาสัตว์", "💊", "ให้ตอนสัตว์ป่วย");
    add(d.honey, ITEM_HONEY, "น้ำผึ้งฟีนิกซ์", "🍯", `ไม่หิวไม่ตาย ${d.honey.days} วัน ตัวเดิมกินได้ทุก ${d.honey.cool} วัน`);
    if (d.honey.need > 0) stock.push({ ...card(ITEM_HONEY, "น้ำผึ้งฟีนิกซ์", "🍯", d.honey.img, "ใช้ของหายากที่สัตว์หามา ชนิดไหนก็ได้ ระบบใช้ชิ้นราคาถูกก่อน", d.honey.need, d.honey.have), itemId: TRADE_ID, label: "แลกน้ำผึ้งฟีนิกซ์", limited: false, qty: 0, cur: "ของหายาก", curHave: d.honey.rare, maxQty: 20 });
  }
  for (const x of d.drops || []) buy.push({ ...card(x.item, x.th, x.em, x.img, "ของที่สัตว์หามา", x.price, x.have), label: x.th, dayLimit: 0, left: null });
  return { id: n.id, name: n.name, currency: d.currency, money: d.money, weight: (w && w.weight) || 0, maxWeight: (w && w.max) || 0, stock, buy, ...(buysFrom(n) ? { sellAll: true, sellEmpty: "NPC นี้ยังไม่รับซื้อของชนิดใด" } : {}) };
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
  if (d.type === "buy" && d.item === TRADE_ID) d.type = TRADE_ID;
  else if (d.type === "buy" && d.item) d.what = SHOP_WHAT()[d.item] || "";
  if (d.type === "buy" && sellsTo(n)) {
    let item = "", price = 0, label = "";
    if (d.what === "food") { item = ITEM_FOOD; price = farm.foodPrice; label = "อาหารสัตว์"; }
    else if (d.what === "egg") { if (!farm.comp.eggOn) return reply("ไม่มีขายแล้ว", false); item = ITEM_EGG; price = farm.comp.eggPrice; label = "ไข่สัตว์วิเศษ"; }  // v1.9.0
    else if (d.what === "med") { item = ITEM_MED; price = farm.comp.medPrice; label = "ยารักษาสัตว์"; }
    else if (d.what === "honey") { item = ITEM_HONEY; price = farm.comp.honeyPrice; label = "น้ำผึ้งฟีนิกซ์"; }  // v1.14.0
    else return reply("ไม่มีขายแล้ว", false);
    const total = price * qty;
    if (B.canAdd) { const ca = B.canAdd(p, item, qty); if (ca && !ca.ok) return reply(`ซื้อไม่ได้: ${ca.msg || "กระเป๋าเต็ม"}`, false); }
    const m = B.addMoney(p, -total, `${RES}:buy`); if (!m.ok) return reply(m.msg, false);
    const g = B.give(p, item, qty);
    if (!g || !g.ok) { B.addMoney(p, total, `${RES}:refund`); return reply(`ซื้อไม่ได้: ${(g && g.msg) || "กระเป๋าเต็ม"}`, false); }
    log("pets", p, null, { buy: item, qty, total });
    return reply(`ซื้อ ${label} x${qty} แล้ว (−${total} ${B.currency()}) · อยู่ในกระเป๋า F5`);
  }
  if (d.type === TRADE_ID && sellsTo(n)) {  // v1.14.0 แลก 💎 ของหายาก (ชนิดไหนก็ได้ · ใช้ชิ้นถูกสุดก่อน) เป็นน้ำผึ้ง 1 ขวด
    const each = honeyTrade(), cups = int(d.qty, 1, 20, 1), need = each * cups; if (each <= 0) return reply("ปิดแลกอยู่", false);
    const have = RARE_ITEMS().map((it) => [it, B.count(p, it)]).filter(([, k]) => k > 0), sum = have.reduce((t, [, k]) => t + k, 0);
    if (sum < need) return reply(`ต้องใช้ 💎 ของหายาก ${need} ชิ้น · มี ${sum} ชิ้น`, false);
    if (B.canAdd) { const ca = B.canAdd(p, ITEM_HONEY, cups); if (ca && !ca.ok) return reply(`แลกไม่ได้: ${ca.msg || "กระเป๋าเต็ม"}`, false); }
    const took = []; let left = need;
    const back = () => { for (const [it, k] of took) B.give(p, it, k); };
    for (const [it, k] of have) { const x = Math.min(k, left); if (x > 0 && B.take(p, it, x)) { took.push([it, x]); left -= x; } if (!left) break; }
    if (left > 0) { back(); return reply("แลกไม่ได้: หยิบของจากกระเป๋าไม่ครบ", false); }
    const g = B.give(p, ITEM_HONEY, cups);
    if (!g || !g.ok) { back(); return reply(`แลกไม่ได้: ${(g && g.msg) || "กระเป๋าเต็ม"}`, false); }
    log("pets", p, null, { honeyTrade: Object.fromEntries(took) });
    return reply(`แลก 💎 ของหายาก ${need} ชิ้น ได้ 🍯 น้ำผึ้งฟีนิกซ์ ${cups} ขวด`);
  }
  if ((d.type === "sellDrop" || d.type === "sellAll") && buysFrom(n)) {  // v1.14.0 รับซื้อเฉพาะของที่สัตว์หามา
    const all1 = d.type === "sellAll", di = all1 ? null : dropFromItem(d.item);  // ขายตามไอเท็ม (ระดับ)
    const list = all1 ? speciesList().flatMap((s) => variantsOf(s.sp).map((v) => ({ sp: s.sp, v }))) : di ? [di] : [];
    let got = 0, cnt = 0;
    for (const { sp, v } of list) {
      if (n.buys && n.buys.length && !n.buys.includes(sp)) continue;
      const item = itemDrop(sp, v), have = B.count(p, item), k = all1 ? have : Math.min(have, int(d.qty, 1, 9999, 1));
      if (k > 0 && B.take(p, item, k)) { const price = dropPriceOf(sp, v) * k; B.addMoney(p, price, `${RES}:sell`); got += price; cnt += k; }
    }
    if (!cnt) return reply(all1 ? "ไม่มีของที่ NPC นี้รับซื้อ" : "ไม่มีของชิ้นนี้ในกระเป๋า", false);
    log("pets", p, null, { sellDrops: cnt, got });
    return reply(`ขายของ ${cnt} ชิ้น ได้ ${got} ${B.currency()}`);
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
  const missA = list.filter((s) => !fileImg(`pet_adult_${s.sp.toLowerCase()}`)).map((s) => s.sp.toLowerCase()), missF = [["food", FOOD_IMG()], ["honey", HONEY_IMG()]].filter((x) => !x[1]).map((x) => x[0]);
  return [`sixski-pets v${VERSION} · Bag ${bag() ? "OK" : "MISSING"} · items ${itemsReady ? "OK" : "not ready"} · Admin page ${adminReg || "not registered yet"}${startErr.length ? ` · start error: ${startErr.join(" | ")}` : ""}`,
    `Pictures: ${list.length - miss.length}/${list.length}${miss.length ? ` - no picture: ${miss.join(", ")}` : ""}`,
    `Adult pictures: ${list.length - missA.length}/${list.length}${missA.length ? ` - no picture: ${missA.join(", ")}` : ""} · Food/honey pictures: ${2 - missF.length}/2${missF.length ? ` - no picture: ${missF.join(", ")}` : ""}`];
}
// บรรทัดของที่หาได้ + สัตว์แบบเก่า
function dropLine(p) {
  const ds = Object.keys(DROPS).flatMap((sp) => variantsOf(sp).map((v) => [sp, v])), missD = ds.filter(([sp, v]) => !dropImg(sp, v)).map(([sp, v]) => sp.toLowerCase() + VSUF[v]);
  return `Drops: good ${num(farm.drop.good, 0, 100, 25)}% · rare ${num(farm.drop.rare, 0, 100, 5)}% · found today ${dayRec(accOf(p)).n}/${dayCap() || "no limit"} · pictures ${ds.length - missD.length}/${ds.length}${missD.length ? ` (no picture: ${missD.join(", ")})` : ""}`;
}
function oldLine(p) { const o = oldList(accOf(p)); return `Old animals: ${o.length ? o.map((x) => `${x.key.toLowerCase()} x${x.n}`).join(", ") : "none"}`; }
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "petcheck") return;
  const L = checkLines().concat(dropLine(player), oldLine(player), compLine(player), atkLine(player), petLines(player));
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
// v1.10.0 raise.box[acc] = [comp, ...] สัตว์คู่ใจที่เก็บไว้ในสมุด (หยุดทุกหลอดยกเว้นหลอดอิ่ม) · raise.comp[acc] = ตัวที่เลือกอยู่ · รวมกันได้ farm.comp.maxComp ตัว
// v1.14.0 เพิ่มใน comp: id · star 1-3 · color / gender (จำสีประจำตัว) · fAt (คิดความหิวล่าสุดถึงเวลาไหน) · guardUntil / honeyAt (น้ำผึ้ง) · hunWarn
//   raise.dead[acc] = [{ id, name, sp, star, t, why }] แจ้งตายในสมุด (ลบเมื่อผู้เล่นเห็นแล้ว) · raise.day[acc] = { d, n } ของที่หาได้วันนี้
// ---------------------------------------------------------------------
const ITEM_EGG = "pet_egg", ITEM_MED = "pet_medicine";
const EGG_SP = Object.keys(EGG_META);  // v1.12.0 เรียงตามปี แล้วตามความหายาก
const ROLE = { Puffskein: ["เพื่อนคู่ใจ", "ความสุขลดช้าลง 25% · ความผูกพันขึ้นเร็วขึ้น 25%"], Mooncalf: ["ผู้ค้นหาสมุนไพร", "ทุกรอบดรอป มีโอกาส 30% เจอของเพิ่มอีก 1 ชิ้น"], Niffler: ["นักล่าสมบัติ", "เจอของดีและของหายากบ่อยขึ้น 2 เท่า"] };
// v1.12.0 ชนิดใหม่ 10 ตัว: มีบทบาท ยังไม่มีความสามารถพิเศษ
Object.assign(ROLE, { Jobberknoll: ["ผู้จดจำ", ""], Fwooper: ["นักร้อง", ""], GiantPurpleToad: ["ผู้เฝ้าบึง", ""], Kneazle: ["ผู้นำทาง", ""], Diricawl: ["ผู้หลบหนี", ""],
  Hippogriff: ["พาหนะบิน", ""], Graphorn: ["ผู้พิทักษ์", ""], Unicorn: ["ผู้เยียวยา", ""], Thestral: ["ม้าปีกเงา", ""], Phoenix: ["ผู้คุ้มครอง", ""] });
const BOND_XP = [0, 50, 150, 300, 500];  // xp ที่ต้องมีเพื่อเป็น Lv 1..5
const CARE = { feed: ["🥕 ให้อาหาร", "อิ่ม", "gFeed", 20], play: ["🎾 เล่นด้วย", "สนุก", "gPlay", 40], brush: ["🪮 แปรงขน", "สะอาด", "gBrush", 20] };  // [ชื่อ, ชื่อหลอด, ค่าตั้ง, ลดต่อชม.]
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
const compMax = () => int(farm.comp.maxComp, 1, 200, 50);
const HOUR = 3600000, DAY = 24 * HOUR, HUNGRY_AT = 20;
const honeyDays = () => cfgN("honeyDays", 0.1, 60, 3), honeyCool = () => cfgN("honeyCool", 0, 365, 7), honeyTrade = () => int(farm.comp.honeyTrade, 0, 100, 3);
// ⭐ ดาว
const STAR_TH = ["", "ธรรมดา", "ดี", "พิเศษ"];
const star3 = (k, d) => [0, 1, 2].map((i) => num(Array.isArray(farm.comp[k]) ? farm.comp[k][i] : d[i], 0, 100, d[i]));
const starOdds = () => { const o = star3("starOdds", [70, 25, 5]); return o.some((x) => x > 0) ? o : [70, 25, 5]; };
const starOf = (c) => int(c && c.star, 1, 3, 1);
function rollStar() { const o = starOdds(); let r = Math.random() * o.reduce((a, b) => a + b, 0); for (let i = 0; i < 3; i++) if ((r -= o[i]) < 0) return i + 1; return 1; }
// สีตามดาว: เรียงสีของชนิดนั้นจากพบบ่อยไปหายาก แล้วแบ่ง 3 ช่วง (ไม่นับสีที่เกมไม่สุ่ม / สีเอฟเฟกต์) · ไม่มีข้อมูลสี = ให้เกมสุ่มแล้วจำไว้
function pickColor(s, star) {
  const L = (s.colors || []).filter((x) => x && x.id && Number(x.weight) > 0 && !x.effect).sort((a, b) => b.weight - a.weight); if (!L.length) return "";
  const lo = Math.floor(((star - 1) * L.length) / 3), part = L.slice(lo, Math.max(lo + 1, Math.floor((star * L.length) / 3)));
  let r = Math.random() * part.reduce((a, x) => a + Number(x.weight), 0); for (const x of part) if ((r -= Number(x.weight)) < 0) return String(x.id); return String(part[0].id);
}
// 🎁 ของที่หาได้ต่อวันต่อตัวละคร (เวลาไทย · 0 = ไม่จำกัด)
const dayCap = () => int(farm.comp.dayCap, 0, 1000, 5);
const dayRec = (acc) => { const d = dayOf(Date.now()), r = raise.day[acc]; return r && r.d === d ? r : { d, n: 0 }; };
const dayLeft = (acc) => (dayCap() ? Math.max(0, dayCap() - dayRec(acc).n) : Infinity);
// 🥕 ความหิวตามเวลาจริง
const petsOf = (acc) => [raise.comp[acc], ...(Array.isArray(raise.box[acc]) ? raise.box[acc] : [])].filter(Boolean);
const guarded = (c, now = Date.now()) => (Number(c.guardUntil) || 0) > now;
const rateBook = () => cfgN("bookFeed", 0, 100, 2), rateOut = () => cfgN("gFeed", 0, 600, 20);
// คิดความหิวจากครั้งก่อนถึง now · outMs = ช่วงท้ายที่เดินอยู่ข้างนอก (นอกนั้นใช้อัตราในสมุด) · คืนเวลาที่ตาย หรือ 0
function settleHunger(c, now, outMs = 0) {
  const g = gaugesOf(c); let from = Number(c.fAt); if (!Number.isFinite(from) || from > now) from = now;
  const outFrom = now - Math.min(outMs, now - from), hungry = Math.max(from, Number(c.guardUntil) || 0);  // น้ำผึ้ง = เริ่มหิวหลังหมดโล่
  c.fAt = now;
  for (const [a, b, rate] of [[from, outFrom, rateBook()], [outFrom, now, rateOut()]]) {
    const t0 = Math.max(a, hungry); if (b <= t0 || rate <= 0) continue;
    const use = (rate * (b - t0)) / HOUR;
    if (use >= g.feed) { const t = t0 + (g.feed / rate) * HOUR; g.feed = 0; return Math.min(now, Math.round(t)); }
    g.feed -= use;
  }
  return 0;
}
const hungerLeftMs = (c, out) => { const rate = out ? rateOut() : rateBook(); return rate > 0 ? Math.max(0, (Number(c.guardUntil) || 0) - Date.now()) + (gaugesOf(c).feed / rate) * HOUR : null; };
// สัตว์จากเวอร์ชันก่อน: ได้ id · สุ่มดาว 1 ครั้ง · หลอดอิ่มเริ่ม 80% และเริ่มนับเวลาตอนนี้
function upgradePet(c) {
  if (!c.id) c.id = newId();
  if (!c.star) c.star = rollStar();
  if (!Number.isFinite(Number(c.fAt)) || !c.fAt) { gaugesOf(c).feed = 80; c.fAt = Date.now(); }
}
for (const acc of new Set([...Object.keys(raise.comp), ...Object.keys(raise.box)])) for (const c of petsOf(acc)) { upgradePet(c); c.out = false; }  // v1.14.2 เปิดระบบใหม่ (รีสตาร์ท / เซิร์ฟดับ) = ทุกตัวเริ่มในสมุด
if (!raise.v114) { raise.v114 = true; saveNow("raise"); }
// หาสัตว์จาก id (สมุด v1.14.0) หรือลำดับในสมุด i · ไม่ระบุ = ตัวที่เลือกอยู่
function findPet(acc, d) {
  const live = raise.comp[acc] || null, box = Array.isArray(raise.box[acc]) ? raise.box[acc] : [];
  if (d.id) { if (live && live.id === d.id) return { c: live, bi: -1 }; const bi = box.findIndex((x) => x.id === d.id); return bi >= 0 ? { c: box[bi], bi } : null; }
  const bi = d.i === undefined || d.i === null ? -1 : int(d.i, -1, 999, -1), c = bi < 0 ? live : box[bi];
  return c ? { c, bi } : null;
}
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
// v1.14.0 จำสี / เพศประจำตัว: เดิมไม่ได้บอกสี เกมเลยสุ่มใหม่ทุกครั้งที่เรียก
function createPet(s, c, o) {
  if (!c.color) c.color = pickColor(s, starOf(c));
  const look = { ...(c.color ? { color: c.color } : {}), ...(c.gender ? { gender: c.gender } : {}) };
  let b = null;
  try { b = Beast.create(s.baby, { ...o, ...look }); }
  catch (e) { if (!Object.keys(look).length) throw e; b = Beast.create(s.baby, o); c.color = ""; c.gender = ""; }  // ชนิดนี้ไม่มีสีที่จำไว้แล้ว (เกมอัปเดต) = ใช้สีใหม่ที่ได้
  if (b) { try { if (!c.color && b.color) c.color = String(b.color); if (!c.gender && b.gender) c.gender = String(b.gender); } catch { /* อ่านไม่ได้ */ } save("raise"); }
  return b;
}
function compSpawn(p, c, at0) {
  if (compBeasts.has(p.id) || compPerch.has(p.id)) return null;
  const s = spInfo(c.sp); if (!s) return "ไม่รู้จักสัตว์ชนิดนี้";
  if (c.perch) {  // เกาะบ่า = ใช้ player.setPerch ของ ArcaneMP ติดตัวไปตอนเดิน ร่ายเวท และบิน
    if (typeof p.setPerch !== "function") return "เซิร์ฟนี้เกาะบ่าไม่ได้";
    let ok = false;
    if (!c.color) c.color = pickColor(s, starOf(c));
    const look = { ...(c.color ? { color: c.color } : {}), ...(c.gender ? { gender: c.gender } : {}) };
    for (const sp of [s.baby, s.sp]) for (const l of [look, {}]) { if (ok || !sp) continue; try { p.setPerch({ species: sp, ...l, shoulder: "right", pose: "sit" }); ok = true; } catch { /* ลองแบบถัดไป */ } }
    if (!ok) { compFail.set(p.id, Date.now()); return `${s.th}เกาะบ่าไม่ได้`; }
    compPerch.add(p.id); return null;
  }
  if (!hasBeastApi()) return "เซิร์ฟนี้ไม่มีระบบสัตว์ (Beast) ของ ArcaneMP";
  const at = posOf(p); if (!at) return "อ่านตำแหน่งไม่ได้";
  const rad = (at.yaw * Math.PI) / 180;
  const x = at0 ? at0.x : at.x - Math.cos(rad + 0.6) * 160, y = at0 ? at0.y : at.y - Math.sin(rad + 0.6) * 160, z = at0 ? at0.z : at.z;
  let b = null;
  try { b = createPet(s, c, { x, y, z, yaw: at.yaw, preferredOwnerId: p.id }); } catch (e) { compFail.set(p.id, Date.now()); return `เรียกสัตว์ไม่ได้: ${e.message}`; }
  if (!b) { compFail.set(p.id, Date.now()); return "เรียกสัตว์ไม่ได้"; }
  tryCall("capturable", () => { b.capturable = false; });
  compBeasts.set(p.id, b); compBorn.set(p.id, Date.now()); compMode(p, c);
  return null;
}
function compMode(p, c) {
  const b = compBeasts.get(p.id); if (!b || atk.has(p.id)) return;  // กำลังโจมตี = กลับมาตามเองตอนจบ
  if (moodOf(c) === "sick" || moodOf(c) === "dying") tryCall("comp stop", () => b.stop("relax"));  // ป่วย = ไม่เดินตาม
  else tryCall("comp follow", () => b.follow(p, { teleportBeyond: 40, gait: gaitOf(c.sp) }));
}
// v1.14.2 เปลี่ยนหน้าตา / ชุด = วางสัตว์บนบ่าใหม่ให้ตรงตัวล่าสุด (รอให้เปลี่ยนเสร็จก่อน กันลอย)
const perchT = new Map();     // player.id -> ตัวจับเวลา
function rePerch(p) {
  if (!p || !compPerch.has(p.id)) return;
  clearTimeout(perchT.get(p.id));
  perchT.set(p.id, setTimeout(() => {
    if (!compPerch.has(p.id)) return;
    tryCall("perch off", () => p.setPerch(null));
    perchT.set(p.id, setTimeout(() => {
      perchT.delete(p.id);
      const c = compOf(p); if (!compPerch.has(p.id) || !c || !c.out || !c.perch) return;
      compPerch.delete(p.id); compSpawn(p, c);
    }, 300));
  }, 1500));
}
function compUnspawn(p) {
  const a = atk.get(p.id); if (a) { clearTimeout(a.t); atk.delete(p.id); }
  clearTimeout(perchT.get(p.id)); perchT.delete(p.id);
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
  const b = compBeasts.get(p.id); if (!b || atk.has(p.id) || Date.now() - (compBorn.get(p.id) || 0) < 3000) return false;
  const at = posOf(p), v = beastPos(b); if (!at || !v) return false;
  const m = Math.hypot(at.x - v.x, at.y - v.y, at.z - v.z) / 100;
  return m > leashM() ? compAutoStore(p, `เดินห่างเกิน ${leashM()} เมตร`) : false;
}
function compDrop(p, c) {
  const acc = accOf(p), room = Math.min(STORE_MAX - (c.stored || []).length, dayLeft(acc));
  if (room <= 0 || !DROPS[c.sp]) return false;
  const m = moodOf(c); if (m === "sick" || m === "dying") return false;
  const sad = m === "sad";
  if (sad && Math.random() < 0.5) return false;  // เศร้า = ของน้อยลงครึ่ง
  const lv = lvOf(c), k = c.sp === "Niffler" ? 2 : 1;
  const st = starOf(c) - 1;
  const pr = sad ? 0 : num(farm.drop.rare, 0, 100, 5) * k + (lv - 1) + star3("starRare", [0, 1, 3])[st], pg = sad ? 0 : num(farm.drop.good, 0, 100, 25) * k + (lv - 1) * 3 + star3("starGood", [0, 5, 10])[st];
  const vs = variantsOf(c.sp), roll = Math.random() * 100;
  const v = vs.includes(2) && roll < pr ? 2 : vs.includes(1) && roll < pr + pg ? 1 : 0;
  const got = [{ sp: c.sp, v }];
  if (c.sp === "Mooncalf" && !sad && Math.random() < 0.3) got.push({ sp: c.sp, v: 0 });  // ผู้ค้นหาสมุนไพร: เจอเพิ่ม
  got.length = Math.min(got.length, room);
  c.stored = (c.stored || []).concat(got);
  const day = dayRec(acc); day.n += got.length; raise.day[acc] = day;
  c.stats = c.stats || {}; c.stats.drops = (c.stats.drops || 0) + got.length; if (v === 2) c.stats.rare = (c.stats.rare || 0) + 1;
  notify(p, `${v === 2 ? "💎 ของหายาก! " : v === 1 ? "🌟 ของดี! " : ""}${c.name} หา ${dropName(c.sp, v)} มาให้! เปิดสมุด (/petbook) แล้วกด 🎁 เก็บของ${dayLeft(acc) === 0 ? " · วันนี้หาครบแล้ว เริ่มใหม่เที่ยงคืน" : ""}`);
  log("pets", p, null, { compDrop: c.sp, v });
  return true;
}
// สัตว์ตาย (หิว 0% หรือป่วยหนักนานเกิน): หายจากสมุดถาวร · list = [[สัตว์, เวลาที่ตาย, สาเหตุ]]
function petsDie(p, list) {
  if (!list.length) return;
  const acc = accOf(p);
  for (const [c, t, why] of list) {
    if (raise.comp[acc] === c) {
      const b = compBeasts.get(p.id);
      if (b) { tryCall("kill", () => b.kill({})); setTimeout(() => despawn(b), 4000); compBeasts.delete(p.id); }
      clearTimeout(afterT.get(p.id)); afterT.delete(p.id); compUnspawn(p); delete raise.comp[acc];
    } else if (raise.box[acc]) raise.box[acc] = raise.box[acc].filter((x) => x !== c);
    dexAdd(acc, { t, ev: "died", sp: c.sp, name: c.name, star: starOf(c), why });
    raise.dead[acc] = [{ id: newId(), name: c.name, sp: c.sp, star: starOf(c), t, why }].concat(raise.dead[acc] || []).slice(0, 20);
    log("pets", p, null, { compDied: c.sp, why, star: starOf(c) });
  }
  compPromote(acc); saveNow("raise");
  notify(p, `💀 ${list.map(([c, , why]) => `${c.name} (${(spInfo(c.sp) || { th: c.sp }).th})${why === "hunger" ? " ตายเพราะหิว" : " ป่วยหนักจนตาย"}`).join(" · ")} ตายแล้ว หายไปจากสมุด`, false);
  pushBook(p); refreshAdmin();
}
// ความหิวของทุกตัว (ทั้งในสมุดและที่พาออกมา) · join = เพิ่งเข้าเกม เตือนทุกตัวที่หิวอีกครั้ง
function hungerCheck(p, now, dt, join = false) {
  const acc = accOf(p), live = raise.comp[acc], dead = [], low = [];
  for (const c of petsOf(acc)) {
    upgradePet(c);
    const t = settleHunger(c, now, c === live && c.out && ready.has(p.id) ? dt : 0);
    if (t) { dead.push([c, t, "hunger"]); continue; }
    if (gaugesOf(c).feed >= HUNGRY_AT || guarded(c, now)) c.hunWarn = false;
    else if (!c.hunWarn || join) { c.hunWarn = true; low.push(c.name); }
  }
  petsDie(p, dead);
  if (low.length) notify(p, `🥕 ${low.slice(0, 5).join(", ")}${low.length > 5 ? ` และอีก ${low.length - 5} ตัว` : ""} หิวมากแล้ว! เปิดสมุด (/petbook) ให้อาหารด่วน หิวหมด = ตาย`, false);
}
function dexAdd(acc, e) {
  const d = raise.dex[acc] || (raise.dex[acc] = { seen: [], hist: [] });
  if (e.sp && !d.seen.includes(e.sp)) d.seen.push(e.sp);
  d.hist = [{ t: Date.now(), ...e }].concat(d.hist || []).sort((a, b) => b.t - a.t).slice(0, 20);
  save("raise");
}
// ทุก 2 วิ: ความสุขลด · ป่วย/ตาย · ของดรอป · เรียกสัตว์ออกมาใหม่
let compLast = Date.now();
function compTick() {
  const now = Date.now(), dt = Math.min(10000, now - compLast); compLast = now;
  for (const p of all()) {
    if (!compOf(p)) continue;
    hungerCheck(p, now, dt); save("raise");
    const c = compOf(p); if (!c) continue;
    if (c.out && compLeash(p)) continue;
    if (c.out && !compBeasts.has(p.id) && !compPerch.has(p.id) && ready.has(p.id) && (c.perch || hasBeastApi()) && now - (compFail.get(p.id) || 0) > 30000) { const e = compSpawn(p, c); if (e) console.warn(`[${RES}] companion for ${nameOf(p)}: ${e}`); }
    if (!c.out) continue;  // อยู่ในสมุด = สนุก / สะอาด / ความสุขหยุด ไม่หาของ (ความหิวคิดใน hungerCheck แล้ว)
    const before = moodOf(c), g = gaugesOf(c);
    for (const k of GKEYS) if (k !== "feed") g[k] = Math.max(0, g[k] - (cfgN(CARE[k][2], 0, 600, CARE[k][3]) * dt) / 3600000);
    const out = outOfBand(c), down = cfgN("happyDown", 0, 100, 5) * (c.sp === "Puffskein" ? 0.75 : 1);  // พัฟสกีน: ความสุขลดช้าลง 25%
    c.happy = Math.max(0, Math.min(100, c.happy + ((out ? -down * out : cfgN("happyUp", 0, 100, 10)) * dt) / 3600000));
    const m = moodOf(c);
    if (m !== before) { compMode(p, c); if (m === "sad") notify(p, `${c.name} เริ่มเศร้าแล้ว 😟 เปิดสมุด (/petbook) แล้วดูแลหน่อยนะ`, false); }
    if (m === "sick" || m === "dying") {
      if (!c.warnAt || now - c.warnAt >= 5 * 60000) { c.warnAt = now; notify(p, `🤒 ${c.name} ป่วยอยู่ (ความสุข ${Math.floor(c.happy)}%) · ให้ 💊 ยารักษาสัตว์ หรือดูแลด่วน ไม่งั้นจะตาย`, false); }
    } else c.warnAt = 0;
    if (m === "dying" && !guarded(c, now)) { c.zeroMs = (c.zeroMs || 0) + dt; if (c.zeroMs >= num(farm.comp.dieMin, 1, 1440, 30) * 60000) { petsDie(p, [[c, now, "sick"]]); continue; } } else if (m !== "dying") c.zeroMs = 0;
    if (c.out && (compBeasts.has(p.id) || compPerch.has(p.id)) && m !== "sick" && m !== "dying" && (c.stored || []).length < STORE_MAX && dayLeft(accOf(p)) > 0) {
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
    const now = Date.now(), out = live && !!c.out, g = gaugesOf(c), lv = lvOf(c), [lo, hi] = band();
    return { ...spOut(c.sp), id: c.id, star: starOf(c), starTh: STAR_TH[starOf(c)], hungry: g.feed < HUNGRY_AT && !guarded(c, now), dieMs: hungerLeftMs(c, out), guardMs: Math.max(0, (Number(c.guardUntil) || 0) - now), honeyWaitMs: Math.max(0, (Number(c.honeyAt) || -Infinity) + honeyCool() * DAY - now), name: c.name, born: c.born, happy: Math.floor(c.happy), mood: moodOf(c), moodTh: MOOD_TH[moodOf(c)], lv, xp: c.xp, xpNext: BOND_XP[lv] ?? null, xpFrom: BOND_XP[lv - 1],
      g: Object.fromEntries(GKEYS.map((k) => [k, Math.round(g[k])])), band: [lo, hi], careAdd: cfgN("careAdd", 1, 100, 20),
      stored: (c.stored || []).map((x) => ({ name: dropName(x.sp, x.v), v: x.v, img: dropImg(x.sp, x.v) })), storeMax: STORE_MAX,
      nextDropMin: Math.max(0, Math.ceil((num(farm.comp.dropMin, 1, 1440, 60) * 60000 - (c.dropMs || 0)) / 60000)), out: live && !!c.out, inWorld: live && (compBeasts.has(p.id) || compPerch.has(p.id)), perch: !!c.perch,
      stats: c.stats || {}, log: (c.log || []).slice(0, 6), zeroLeftMin: moodOf(c) === "dying" ? Math.max(0, Math.ceil((num(farm.comp.dieMin, 1, 1440, 30) * 60000 - (c.zeroMs || 0)) / 60000)) : null };
  };
  const comp = c ? view(c, true) : null, box = (raise.box[acc] || []).map((x) => view(x, false));
  return {
    comp, box, maxComp: compMax(), full: compCount(acc) >= compMax(), hatch: h ? (h.open ? { ...spOut(h.sp), star: starOf(h), starTh: STAR_TH[starOf(h)], ready: true } : { ready: hatchReady(h), left: Math.max(0, Math.ceil((hatchNeed(h) - (Number(h.doneMs) || 0)) / 60000)), total: Math.max(1, Math.round(hatchNeed(h) / 60000)), leftS: Math.max(0, Math.ceil((hatchNeed(h) - (Number(h.doneMs) || 0)) / 1000)), totalS: Math.max(1, Math.round(hatchNeed(h) / 1000)) }) : null,
    eggs: B ? B.count(p, ITEM_EGG) : 0, food: B ? B.count(p, ITEM_FOOD) : 0, honey: B ? B.count(p, ITEM_HONEY) : 0, honeyDays: honeyDays(), honeyCool: honeyCool(),
    old: oldList(acc), dead: (raise.dead[acc] || []).map((x) => ({ ...x, th: (spInfo(x.sp) || { th: x.sp }).th })), dayCap: dayCap(), dayLeft: dayCap() ? dayLeft(acc) : null, med: B ? B.count(p, ITEM_MED) : 0,
    odds: (() => { const o = eggPool(p), t = o.reduce((a, [, w]) => a + w, 0) || 1; return o.map(([sp, w]) => ({ ...spOut(sp), w: Math.round((w / t) * 1000) / 10 })); })(),
    owner: charNameOf(p), year: yearOfP(p), byYear: farm.comp.byYear !== false, hatchMin: cfgN("hatchMin", 0, 1440, 30),
    species: EGG_SP.map((sp) => ({ ...spOut(sp), year: eggYear(sp), rare: (EGG_META[sp] || [1, 0])[1], rareTh: RARE_TH[(EGG_META[sp] || [1, 0])[1]], drop: DROPS[sp] ? dropName(sp, 0) : "", on: num((farm.comp.odds || {})[sp], 0, 100, 0) > 0 })),
    gameSnd: Object.fromEntries(Object.keys(EGG_SND0()).map((k) => [k, !!String((farm.comp.snd || {})[k] || "").trim()])),
    eggPrice: farm.comp.eggPrice, medPrice: farm.comp.medPrice, currency: B ? B.currency() : "ซิกเกิ้ล",
    dex: d.seen || [], hist: (d.hist || []).slice(0, 8), key: settings.cardKey, bookKey: settings.bookKey || "",
    mark: raise.mark[acc] || 0,  // v1.18.0 หน้าที่คั่นไว้ (0 = เปิดจากปก)
  };
}
function pushBook(p, open = false) { if (open) { migrateOld(p); hungerCheck(p, Date.now(), 0); } send(p, "pets:book", { ...bookData(p), open }); }
// ฟักไข่: วางไข่บนรัง (เซิร์ฟสุ่มชนิดเก็บไว้ ยังไม่บอก) → รอ hatchMin นาที → กดฟัก → ตั้งชื่อ
function hatchStart(p) {
  const acc = accOf(p);
  if (raise.hatch[acc]) return { error: hatchReady(raise.hatch[acc]) ? "ไข่พร้อมฟักแล้ว กด \"ฟักเลย\" ได้เลย" : "กำลังฟักไข่อยู่ 1 ฟอง · ฟักได้ทีละฟอง" };
  if (compCount(acc) >= compMax()) return { error: `สมุดเต็มแล้ว (${compMax()} ตัว) · ปล่อยคืนป่าก่อนถ้าอยากฟักใหม่` };
  const B = bag(); if (!B) return { error: "ไม่พบกระเป๋า (Portkey_Bag)" };
  if (!B.take(p, ITEM_EGG, 1)) return { error: `ไม่มีไข่สัตว์วิเศษในกระเป๋า · ซื้อที่ NPC 🏡 ฟองละ ${farm.comp.eggPrice} ${B.currency()}` };
  const sp = rollEgg(p), min = cfgN("hatchMin", 0, 1440, 30);
  raise.hatch[acc] = { sp, star: rollStar(), at: Date.now(), needMs: min * 60000, doneMs: 0, open: false }; save("raise");
  log("pets", p, null, { hatchStart: sp, year: yearOfP(p) });
  eggSnd(p, "start");
  if (min <= 0) pushEgg(p);
  return { msg: min > 0 ? `🥚 วางไข่บนรังแล้ว · ฟักอีก ${min} นาที (นับเฉพาะตอนออนไลน์)` : "🥚 วางไข่แล้ว · พร้อมฟัก!" };
}
function hatchOpen(p) {
  const acc = accOf(p), h = raise.hatch[acc];
  if (!h) return { error: "ยังไม่ได้วางไข่บนรัง" };
  if (!hatchReady(h)) return { error: `ไข่ยังไม่พร้อม · อีก ${Math.max(1, Math.ceil((hatchNeed(h) - (Number(h.doneMs) || 0)) / 60000))} นาที (นับเฉพาะตอนออนไลน์)` };
  if (!h.star) h.star = rollStar();  // ไข่ที่วางไว้ก่อน v1.14.0
  if (!h.open) { h.open = true; save("raise"); log("pets", p, null, { hatch: h.sp }); pushEgg(p); setTimeout(() => eggSnd(p, "crack"), 4300); setTimeout(() => eggSnd(p, "born"), 5500); }  // ตรงกับวงล้อในสมุด: หยุด 4.3 วิ = เปลือกกระเทาะ · 5.5 วิ = ไข่แตก
  return { sp: h.sp, star: h.star };
}
function hatchName(p, name) {
  const acc = accOf(p), h = raise.hatch[acc]; if (!h) return "ยังไม่ได้ฟักไข่";
  const n = clip(name, 16); if (!n) return "พิมพ์ชื่อก่อนนะ";
  if (compCount(acc) >= compMax()) return `สมุดเต็มแล้ว (${compMax()} ตัว)`;
  if (!h.open) return "ไข่ยังไม่ฟัก";
  const old = compOf(p); if (old) { compUnspawn(p); old.out = false; boxOf(acc).push(old); }  // ตัวเดิมเข้าสมุด · ตัวใหม่ออกมาเดินตาม
  const c = { id: newId(), sp: h.sp, star: starOf(h), name: n, born: Date.now(), fAt: Date.now(), happy: 100, xp: 0, g: { feed: 80, play: 60, brush: 60 }, dropMs: 0, zeroMs: 0, stored: [], out: true, stats: {}, log: [] };
  compLog(c, `ฟักออกจากไข่ ได้ชื่อว่า "${n}"`);
  raise.comp[acc] = c; delete raise.hatch[acc];
  dexAdd(acc, { ev: "hatched", sp: h.sp, name: n, star: c.star });
  save("raise");
  const e = compSpawn(p, c);
  const s = spInfo(h.sp) || { th: h.sp };
  notify(p, `ยินดีต้อนรับ ${n} ลูก${s.th}! ออกมาเดินตามคุณแล้ว${e ? ` (${e})` : ""}`);
  questEvent(p, "pet", { id: "hatch", name: "ฟักไข่", n: 1 });
  log("pets", p, null, { named: h.sp, star: c.star }); refreshAdmin();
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
// หลอดขึ้น + ความผูกพัน (กดตอนยังไม่เกินช่วงพอดี) · คืน { xp, up }
function careUp(c, kind) {
  const g = gaugesOf(c), [, hi] = band(), was = g[kind];
  g[kind] = Math.min(100, was + cfgN("careAdd", 1, 100, 20));
  const lv0 = lvOf(c), xp = was < hi ? Math.round(CARE_XP * (c.sp === "Puffskein" ? 1.25 : 1)) : 0;  // พัฟสกีน: ความผูกพันขึ้นเร็วขึ้น 25%
  c.xp += xp;
  const up = lvOf(c) > lv0; if (up) compLog(c, `ความผูกพันขึ้นเป็น Lv ${lvOf(c)}`);
  return { xp, up };
}
const careQuest = (p, kind, n) => questEvent(p, "pet", { id: kind, name: { feed: "ให้อาหาร", play: "เล่นด้วย", brush: "แปรงขน" }[kind], n });
function compCare(p, kind, d = {}) {
  const f = findPet(accOf(p), d); if (!f) return "ไม่พบสัตว์ตัวนี้ในสมุด";
  const c = f.c, def = CARE[kind]; if (!def) return "?";
  if (f.bi >= 0 && kind !== "feed") return `พา ${c.name} ออกมาก่อน`;  // ตัวที่เก็บในสมุด: ให้ได้แค่อาหาร / น้ำผึ้ง
  if (kind === "feed") { const B = bag(); if (!B) return "ไม่พบกระเป๋า (Portkey_Bag)"; if (!B.take(p, ITEM_FOOD, 1)) return "ไม่มีอาหารสัตว์ 🥕 ในกระเป๋า · ซื้อที่ NPC 🏡"; }
  const { xp, up } = careUp(c, kind), g = gaugesOf(c), [, hi] = band();
  if (f.bi < 0 && compBeasts.has(p.id) && !atk.has(p.id)) {  // เกาะบ่าอยู่ = ไม่มีท่า (หลอดยังขึ้นตามปกติ)
    compReact(p, kind === "feed" ? "forage" : kind === "brush" ? "groom" : "levitate");  // v1.13.0 เล่นด้วย = ท่าเดียว ไม่สั่งท่าซ้อน
    compAfter(p, kind === "play" ? 3500 : 4000, kind === "play");
  }
  save("raise"); if (xp) careQuest(p, kind, 1);  // กดตอนหลอดเกินแล้ว = ไม่นับภารกิจ (กันกดรัว)
  return { msg: `${def[0]} ${c.name} · ${def[1]} ${Math.round(g[kind])}%${xp ? ` · ความผูกพัน +${xp}` : " · เกินแล้ว ไม่ได้ความผูกพัน"}${g[kind] > hi ? ` · เกิน ${hi}% ไม่ดีนะ` : ""}${up ? ` · 💞 ความผูกพันขึ้นเป็น Lv ${lvOf(c)}!` : ""}` };
}
// v1.14.0 ให้อาหารทุกตัวที่หิว: ตัวหิวสุดก่อน · ไม่ให้เกินช่วงพอดี
function feedAll(p) {
  const B = bag(); if (!B) return "ไม่พบกระเป๋า (Portkey_Bag)";
  const [, hi] = band(), add = cfgN("careAdd", 1, 100, 20), pets = petsOf(accOf(p));
  if (!pets.length) return "ยังไม่มีสัตว์คู่ใจ";
  const need = pets.reduce((t, c) => t + Math.max(0, Math.floor((hi - gaugesOf(c).feed) / add + 1e-6)), 0);
  if (!need) return { msg: "ทุกตัวยังอิ่มอยู่ ยังไม่ต้องให้อาหาร" };
  const n = Math.min(need, B.count(p, ITEM_FOOD));
  if (n <= 0 || !B.take(p, ITEM_FOOD, n)) return `ไม่มีอาหารสัตว์ 🥕 ในกระเป๋า · ต้องใช้ ${need} ชิ้น · ซื้อที่ NPC 🏡`;
  const fed = new Set();
  for (let i = 0; i < n; i++) { const c = pets.filter((x) => gaugesOf(x).feed + add <= hi + 1e-6 * add).sort((a, b) => gaugesOf(a).feed - gaugesOf(b).feed)[0]; if (!c) break; careUp(c, "feed"); fed.add(c); }
  save("raise"); careQuest(p, "feed", n); log("pets", p, null, { feedAll: n, pets: fed.size });
  return { msg: `🥕 ให้อาหาร ${fed.size} ตัวแล้ว ใช้ ${n} ชิ้น${n < need ? ` · ยังขาดอีก ${need - n} ชิ้น` : ""}` };
}
const spanTh = (ms) => { const h = Math.ceil(ms / HOUR); return h >= 24 ? `${Math.floor(h / 24)} วัน${h % 24 ? ` ${h % 24} ชม.` : ""}` : `${h} ชม.`; };
// v1.14.0 🍯 น้ำผึ้งฟีนิกซ์: อิ่มพอดี แล้วไม่หิวไม่ตาย honeyDays วัน · ตัวเดิมกินซ้ำได้หลัง honeyCool วัน
function compHoney(p, d) {
  const f = findPet(accOf(p), d); if (!f) return "ไม่พบสัตว์ตัวนี้ในสมุด";
  const c = f.c, now = Date.now(), wait = c.honeyAt ? c.honeyAt + honeyCool() * DAY - now : 0;
  if (guarded(c, now)) return `${c.name} มีโล่คุ้มครองอยู่แล้ว`;
  if (wait > 0) return `${c.name} กินน้ำผึ้งไปแล้ว · กินได้อีกครั้งในอีก ${spanTh(wait)}`;
  const B = bag(); if (!B) return "ไม่พบกระเป๋า (Portkey_Bag)";
  if (!B.take(p, ITEM_HONEY, 1)) return `ไม่มี 🍯 น้ำผึ้งฟีนิกซ์ · ซื้อที่ NPC 🏡 ${farm.comp.honeyPrice} ${B.currency()}`;
  gaugesOf(c).feed = band()[1]; c.fAt = now; c.honeyAt = now; c.guardUntil = now + honeyDays() * DAY; c.hunWarn = false;
  compLog(c, "กินน้ำผึ้งฟีนิกซ์"); saveNow("raise"); log("pets", p, null, { honey: c.sp });
  return { msg: `🍯 ${c.name} กินน้ำผึ้งฟีนิกซ์แล้ว · ไม่หิวไม่ตาย ${honeyDays()} วัน` };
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
  for (const x of c.stored) { const g = B.give(p, itemDrop(x.sp, x.v), 1); if (g && g.ok) n++; else left.push(x); if (g && g.ok) questEvent(p, "loot", { id: itemDrop(x.sp, x.v), name: dropName(x.sp, x.v), n: 1 }); }
  c.stored = left; save("raise");
  if (!n) return "เก็บไม่ได้: กระเป๋าเต็ม";
  questEvent(p, "pet", { id: "collect", name: "เก็บของจากสัตว์", n });
  log("pets", p, null, { compCollect: n });
  return { msg: `🎁 เก็บของ ${n} ชิ้นเข้ากระเป๋าแล้ว · ขายได้ที่ NPC รับซื้อ 💰${left.length ? ` (เหลือ ${left.length} ชิ้น กระเป๋าเต็ม)` : ""}` };
}
const BOOK_ACTS = {
  open: (p) => { pushBook(p, true); return { quiet: true, done: true }; },
  close: () => ({ done: true }),
  mark(p, d) {  // v1.18.0 คั่นหน้า: 1 = สัตว์ของฉัน · 2 = ฟักไข่ · 3.. = ชนิดสัตว์ · สุดท้าย = บันทึก · 0 = เอาออก
    const acc = accOf(p), n = Number(d.page);
    if (Number.isInteger(n) && n >= 1 && n <= 3 + EGG_SP.length) raise.mark[acc] = n; else delete raise.mark[acc];
    save("raise"); return { done: true };
  },
  oldRelease: (p, d) => oldRelease(p, d.key),
  seenDead(p, d) {  // ผู้เล่นเห็นแจ้งตายแล้ว = ลบเฉพาะรายการที่เห็น
    const acc = accOf(p), ids = Array.isArray(d.ids) ? d.ids.map(String) : [], L = (raise.dead[acc] || []).filter((x) => !ids.includes(x.id));
    if (L.length) raise.dead[acc] = L; else delete raise.dead[acc]; save("raise"); return { done: true };
  },
  live: (p) => { hungerCheck(p, Date.now(), 0); send(p, "pets:bookLive", bookData(p)); return { done: true }; },  // v1.9.1 สมุดเปิดค้าง: อัปเดตหลอด/เวลาฟักทุก 15 วินาที
  start(p) { const r = hatchStart(p); return r.error || r; },
  hatch(p) { const r = hatchOpen(p); if (r.error) return r.error; send(p, "pets:hatch", { sp: r.sp, star: r.star }); return { quiet: true }; },
  name: (p, d) => hatchName(p, d.name),
  feed: (p, d) => compCare(p, "feed", d), feedAll: (p) => feedAll(p), honey: (p, d) => compHoney(p, d), play: (p, d) => compCare(p, "play", d), brush: (p, d) => compCare(p, "brush", d),
  med: (p) => compMed(p), collect: (p) => compCollect(p),
  toggle(p) {
    const c = compOf(p); if (!c) return "ยังไม่มีสัตว์คู่ใจ";
    c.out = !c.out; save("raise");
    if (c.out) { const e = compSpawn(p, c); return e || { msg: `${c.name} ออกมาเดินตามคุณแล้ว` }; }
    compUnspawn(p); return { msg: `${c.name} กลับเข้าสมุดแล้ว (อยู่ในสมุดยังหิวช้าๆ อย่าลืมให้อาหาร)` };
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
    const acc = accOf(p), f = findPet(acc, d); if (!f || f.bi < 0) return "ไม่พบสัตว์ตัวนี้ในสมุด";
    const b = boxOf(acc), i = f.bi, n = f.c;
    const cur = compOf(p); compUnspawn(p);
    if (cur) { cur.out = false; b[i] = cur; } else b.splice(i, 1);
    raise.comp[acc] = n; n.out = true; if (!b.length) delete raise.box[acc]; save("raise");
    const e = compSpawn(p, n);
    return e || { msg: `${n.name} ออกมาเดินตามคุณแล้ว${cur ? ` · ${cur.name} กลับเข้าสมุด` : ""}` };
  },
  release(p, d) {
    const acc = accOf(p), f = findPet(acc, d); if (!f) return "ไม่พบสัตว์ตัวนี้ในสมุด";
    const { c, bi } = f, inBox = bi >= 0;
    if (clip(d.confirm, 16) !== c.name) return "พิมพ์ชื่อสัตว์ให้ตรงเพื่อยืนยันการปล่อย";
    if (inBox) { boxOf(acc).splice(bi, 1); if (!raise.box[acc].length) delete raise.box[acc]; }
    else { compUnspawn(p); delete raise.comp[acc]; compPromote(acc); }
    dexAdd(acc, { ev: "released", sp: c.sp, name: c.name, star: starOf(c) }); save("raise");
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
// ---------------------------------------------------------------------
// v1.19.0 ⚔️ สั่งสัตว์โจมตีผู้เล่น (ปุ่ม N หรือ /petattack): วิ่งเข้าหา → ทำท่าขู่ → หักเลือด → กลับมาหาเจ้าของ
// คนที่เปิดอมตะ (ตัวคูณดาเมจ 0) ไม่เสียเลือด · เกมไม่มีท่าโจมตีของสัตว์เลี้ยง ใช้ท่า "intimidate" แทน แล้วระบบหักเลือดเอง · ตีจนตายไม่ได้ เหลือ 1 เสมอ
// ---------------------------------------------------------------------
const atk = new Map();      // player.id เจ้าของ -> { b, c, to, t, last }
const atkCool = new Map();  // ตัวละคร -> เวลาที่สั่งล่าสุด (ออกเข้าใหม่ไม่ล้างเวลาพัก)
const atkLast = new Map();  // player.id -> ผลครั้งล่าสุด (/petcheck)
const ATK_CONE = Math.cos((20 * Math.PI) / 180), ATK_REACH = 300, ATK_RUN_MS = 8000;
const canHurt = (sp) => { const m = farm.comp.atkSp || {}; return m[sp] === undefined ? ATK_SP0.includes(sp) : !!m[sp]; };  // false = แค่ขู่
const atkPctOf = (c) => (canHurt(c.sp) ? Math.min(cfgN("atkMax", 0, 90, 15), cfgN("atkPct", 0, 90, 5) + (lvOf(c) - 1) * cfgN("atkLv", 0, 50, 1.5) + (starOf(c) - 1) * cfgN("atkStar", 0, 50, 2)) : 0);
const isDown = (p) => { try { const h = Exports.get("sixski-hud", "api"); return !!(h && typeof h.isDown === "function" && h.isDown(p)); } catch { return false; } };
function hpOf(p) {
  try { const v = typeof Pvp !== "undefined" && Pvp && typeof Pvp.getVitals === "function" ? Pvp.getVitals(p.id) : null; if (v && Number(v.max) > 0) return { cur: Number(v.hp) || 0, max: Number(v.max) }; } catch { /* ไม่มี */ }
  const cur = Number(p.health), max = Number(p.maxHealth); return cur >= 0 && max > 0 ? { cur, max } : null;
}
const placeOf = (p) => { try { return areaKey(p.location()); } catch { return ""; } };
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
// ตีคนนี้ได้ไหม: ออนไลน์ อยู่ที่เดียวกัน ไม่หมดสติ
const hittable = (p, t) => { if (!all().includes(t) || !ready.has(t.id) || placeOf(p) !== placeOf(t) || isDown(t)) return false; const h = hpOf(t); return !h || h.cur > 0; };
// คนที่เล็งอยู่: อยู่ในกรวย 20 องศาจากทิศที่กล้องมอง · ใกล้แนวเล็งที่สุดก่อน
function atkAim(p, d) {
  const at = posOf(p); if (!at) return null;
  let dx = Number(d.x), dy = Number(d.y), n = Math.hypot(dx, dy);
  if (!(n > 0.01) || !Number.isFinite(n)) { const r = (at.yaw * Math.PI) / 180; dx = Math.cos(r); dy = Math.sin(r); n = 1; }  // อ่านกล้องไม่ได้ = ทิศที่ตัวหัน
  let best = null, bd = ATK_CONE;
  for (const t of all()) {
    if (t.id === p.id || !hittable(p, t)) continue;
    const v = posOf(t); if (!v || gap(at, v) > cfgN("atkRangeM", 3, 50, 15) * 100) continue;
    const flat = Math.hypot(v.x - at.x, v.y - at.y), dot = flat < 50 ? 1 : ((v.x - at.x) * dx + (v.y - at.y) * dy) / (flat * n);
    if (dot >= bd) { bd = dot; best = t; }
  }
  return best;
}
function atkEnd(p, why) {
  const a = atk.get(p.id); if (!a) return; atk.delete(p.id); clearTimeout(a.t); atkLast.set(p.id, why);
  if (compBeasts.get(p.id) !== a.b) return;
  tryCall("attack cancel pose", () => { if (typeof a.b.cancelAbility === "function") a.b.cancelAbility("FullBody"); });
  compBorn.set(p.id, Date.now() + 5000);  // ให้เวลาวิ่งกลับ ก่อนเช็กว่าห่างเกินระยะ
  compMode(p, a.c);
}
function atkHit(p, a) {
  const t = a.to, v = beastPos(a.b), tv = posOf(t), s = spInfo(a.c.sp) || { th: a.c.sp };
  if (!hittable(p, t) || !v || !tv || gap(v, tv) > ATK_REACH * 1.5) { notify(p, `${a.c.name} พลาดเป้า!`, false); return "missed"; }
  const mult = Number(t.damageTakenMultiplier), pct = atkPctOf(a.c) * (Number.isFinite(mult) ? Math.max(0, Math.min(1, mult)) : 1), hp = pct > 0 ? hpOf(t) : null;
  if (pct > 0 && !hp) { notify(p, "เกมยังไม่บอกเลือดของเป้าหมาย จึงไม่โดน", false); return "target health unknown"; }
  const next = hp ? Math.max(1, Math.round(hp.cur - (hp.max * pct) / 100)) : 0;
  if (hp && next < hp.cur && tryCall("attack setHealth", () => { t.setHealth(next); return true; }) !== true) return "setHealth failed";
  notify(t, hp ? `💥 ${s.th}ชื่อ ${a.c.name} โจมตีคุณ!` : `😾 ${s.th}ชื่อ ${a.c.name} ขู่คุณ!`, false);
  notify(p, hp ? `💥 ${a.c.name} โจมตี ${nameOf(t)} โดนแล้ว!` : `😾 ${a.c.name} ขู่ ${nameOf(t)} แล้ว`);
  log("pets", p, t, { petAttack: a.c.sp, pct: hp ? pct : 0 });
  return hp ? `hit ${pct}% (${Math.round(hp.cur)} -> ${next})` : "threatened";
}
function atkStep(p) {
  const a = atk.get(p.id); if (!a) return;
  const next = (ms, fn) => { a.t = setTimeout(() => { if (atk.get(p.id) === a) fn(); }, ms); };
  if (compBeasts.get(p.id) !== a.b) return atkEnd(p, "pet gone");
  if (!hittable(p, a.to)) { notify(p, `${a.c.name} หาเป้าหมายไม่เจอ`, false); return atkEnd(p, "target gone"); }
  const v = beastPos(a.b), tv = posOf(a.to), me = posOf(p);
  if (v && tv && gap(v, tv) <= ATK_REACH) {
    try { const r = a.b.react("intimidate"); reactLast.set(p.id, `intimidate ${r === false ? "refused" : "ok"}`); } catch (e) { console.warn(`[${RES}] attack pose: ${e.message}`); }
    return next(800, () => { const r = atkHit(p, a); next(1500, () => atkEnd(p, r)); });
  }
  if (Date.now() - a.at > ATK_RUN_MS || (v && me && gap(v, me) > cfgN("atkRangeM", 3, 50, 15) * 200)) { notify(p, `${a.c.name} ตามเป้าหมายไม่ทัน`, false); return atkEnd(p, "too far"); }
  next(250, () => atkStep(p));
}
function atkStart(p, d) {
  if (farm.comp.atkOn === false) return "ระบบสัตว์โจมตีปิดอยู่";
  const c = compOf(p), b = compBeasts.get(p.id), acc = accOf(p), now = Date.now();
  if (!c || !c.out) return "พาสัตว์ออกมาจากสมุดก่อน";
  if (c.perch) return `ให้ ${c.name} ลงเดินก่อน`;
  if (!b) return `${c.name} ยังไม่พร้อม`;
  if (isDown(p)) return "หมดสติอยู่ สั่งไม่ได้";
  if (atk.has(p.id)) return `${c.name} กำลังโจมตีอยู่`;
  if (afterT.has(p.id)) return `รอ ${c.name} ทำท่าให้เสร็จก่อน`;
  if (moodOf(c) === "sick" || moodOf(c) === "dying") return `${c.name} ป่วยอยู่ ให้ยาก่อน`;
  if (gaugesOf(c).feed < HUNGRY_AT) return `${c.name} หิวเกินไป ให้อาหารก่อน`;
  const left = (atkCool.get(acc) || -Infinity) + cfgN("atkCool", 1, 3600, 20) * 1000 - now;
  if (left > 0) return `${c.name} พักอยู่ อีก ${Math.ceil(left / 1000)} วินาที`;
  const to = atkAim(p, d); if (!to) return `ไม่มีใครอยู่ตรงที่เล็ง · หันไปหาเป้าหมายในระยะ ${cfgN("atkRangeM", 3, 50, 15)} เมตร`;
  let ok = false; try { ok = b.follow(to, { gait: "sprint", teleportBeyond: 0 }) !== false; } catch (e) { console.warn(`[${RES}] attack follow: ${e.message}`); }
  if (!ok) { compMode(p, c); return `${c.name} ไม่ยอมไป`; }
  atkCool.set(acc, now); const g = gaugesOf(c); g.feed = Math.max(1, g.feed - cfgN("atkFeed", 0, 50, 5)); save("raise");  // เหลืออย่างน้อย 1 = สั่งโจมตีแล้วไม่ตายเพราะหิว
  atk.set(p.id, { b, c, to, at: now, t: null });
  notify(p, `⚔️ ${c.name} พุ่งเข้าใส่ ${nameOf(to)}!`); notify(to, `⚠️ ${(spInfo(c.sp) || { th: "สัตว์" }).th}กำลังพุ่งเข้าใส่คุณ!`, false);
  atkStep(p); return null;
}
Events.onClient("pets:attack", (p, d) => { const e = atkStart(p, parseD(d) || {}); if (e) notify(p, e, false); });
Events.on("chatCommand", (player, message, command) => { if (String(command || "").toLowerCase() === "petattack") send(player, "pets:aim", {}); });
const atkLine = (p) => { const c = compOf(p); return `Attack: ${farm.comp.atkOn === false ? "off" : "on"} · key ${atkKeyNow() || "none"} · ${c ? `${c.name} ${canHurt(c.sp) ? `hits ${atkPctOf(c)}%` : "threat only"}` : "no pet"} · health reading ${hpOf(p) ? "OK" : "NOT AVAILABLE"} · last ${atkLast.get(p.id) || "-"}`; };

// /petcheck รายตัว: ดาว สี หิว โล่ (ตัวแรก = ตัวที่เลือกอยู่)
function petLines(p) {
  const acc = accOf(p), live = raise.comp[acc], h1 = (ms) => `${Math.round((ms / HOUR) * 10) / 10}h`;
  return petsOf(acc).slice(0, 15).map((c, i) => `Pet ${i + 1}: ${c.name} (${c.sp.toLowerCase()}) star ${starOf(c)} · Lv${lvOf(c)} · color ${c.color || "not set"} ${c.gender || ""}· hunger ${Math.round(gaugesOf(c).feed)}% ${guarded(c) ? `· honey ${h1(c.guardUntil - Date.now())} left ` : ""}· dies in ${hungerLeftMs(c, c === live && c.out) === null ? "never" : h1(hungerLeftMs(c, c === live && c.out))}`);
}
// /petcheck บรรทัดสัตว์คู่ใจ
function compLine(p) {
  const c = compOf(p), h = raise.hatch[accOf(p)], B = bag();
  const me = c ? `${c.name} (${c.sp.toLowerCase()}) happy ${Math.floor(c.happy)}% ${moodOf(c)} · gauges ${GKEYS.map((k) => `${k} ${Math.round(gaugesOf(c)[k])}`).join("/")} · bond Lv${lvOf(c)} · ${c.out ? (compBeasts.has(p.id) ? "out" : compPerch.has(p.id) ? "on shoulder" : "out (not in world)") : "in book"} · stored ${(c.stored || []).length}/${STORE_MAX} · next drop ${Math.max(0, Math.ceil((num(farm.comp.dropMin, 1, 1440, 60) * 60000 - (c.dropMs || 0)) / 60000))} min` : h ? (h.open ? `hatched ${h.sp.toLowerCase()}, waiting for a name` : hatchReady(h) ? "egg ready to hatch" : `egg on nest, ${Math.max(0, Math.ceil((hatchNeed(h) - (Number(h.doneMs) || 0)) / 60000))} min left`) : "no companion";
  const missB = BOOK_FILES.filter((f) => !fs.existsSync(path.join(findResDir(), "ui", "book", f)));
  const acc = accOf(p);
  return `Companion: ${me} · companions ${compCount(acc)}/${compMax()}${(raise.box[acc] || []).length ? ` (in book: ${raise.box[acc].map((x) => x.name).join(", ")})` : ""} · last move ${reactLast.get(p.id) || "-"} · eggs ${B ? B.count(p, ITEM_EGG) : 0} · honey ${B ? B.count(p, ITEM_HONEY) : 0} · year ${yearOfP(p) || "?"}${farm.comp.byYear === false ? " (by year off)" : ""} · egg pool ${eggPool(p).map(([sp, w]) => `${sp.toLowerCase()} ${w}`).join("/")} · game sounds ${Object.entries(farm.comp.snd || {}).map(([k, v]) => `${k} ${v || "-"}`).join("/")} · last sound ${sndLast.get(p.id) || "-"} · book pictures ${BOOK_FILES.length - missB.length}/${BOOK_FILES.length}${missB.length ? ` (missing: ${missB.join(", ")})` : ""} · book key ${settings.bookKey || "none (/petbook)"} · hatch ${cfgN("hatchMin", 0, 1440, 30)} min · band ${band().join("-")}`;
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
const atkKeyNow = () => { const k = String(settings.atkKey || "").toLowerCase(); return farm.comp.atkOn === false || k === String(settings.cardKey).toLowerCase() || k === String(settings.bookKey || "").toLowerCase() ? "" : k; };  // ซ้ำกับปุ่มเปิดสมุด = ไม่ใช้
const keysOut = () => ({ cardKey: settings.cardKey, bookKey: settings.bookKey || "", atkKey: atkKeyNow() });
Events.onClient("pets:hello", (p) => {
  ready.add(p.id);
  send(p, "pets:config", keysOut());
  pushNpcs(p); pushEgg(p); migrateOld(p); hungerCheck(p, Date.now(), 0, true);
  const dead = (raise.dead[accOf(p)] || []).length;
  if (dead) notify(p, `💀 มีสัตว์ตาย ${dead} ตัว · เปิดสมุด (/petbook) เพื่อดู`, false);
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
  compUnspawn(p); ready.delete(p.id); atkLast.delete(p.id);
  // v1.14.2 ออกเกม = เก็บเข้าสมุด (เดิมจำว่าพาออกมาอยู่ เข้าใหม่เลยขึ้นบ่าเองก่อนตัวละครโหลดเสร็จ = ลอย) · เข้าใหม่ซ้อนกับตัวเก่าที่ยังไม่หลุด = ไม่ยุ่ง
  const c = compOf(p); if (c && !all().some((x) => x.id !== p.id && accOf(x) === accOf(p))) c.out = false;
  save("raise");
}
Events.on("playerDisconnect", playerGone);
Events.on("playerDisconnected", playerGone);
Events.on("playerAppearanceChanged", rePerch);
// v1.13.0 วาร์ป / เปลี่ยนพื้นที่ / เดินทางข้ามแผนที่ = เก็บสัตว์คู่ใจเข้าสมุดทันที (ตัวที่เกาะบ่าติดตัวไปเอง ไม่ต้องเก็บ)
const areaKey = (l) => (l && typeof l === "object" ? String(l.areaId ?? l.area ?? "") + "|" + String(l.virtualWorld ?? l.world ?? "") : "");
Events.on("playerLocationChanged", (p, cur, prev) => {
  if (!p || !compBeasts.has(p.id)) return;
  if (!cur || (prev && areaKey(cur) !== areaKey(prev))) compAutoStore(p, "วาร์ปไปที่อื่น");
});

// ---------------------------------------------------------------------
// หน้า 🐾 สัตว์เลี้ยง ในเมนู ADMIN
// ---------------------------------------------------------------------
const PERMS = [["petsFarm", "จัดการร้าน NPC / ไข่ / การดูแล / ราคา"], ["petsManage", "ดูสัตว์ของผู้เล่น / ลบ"], ["petsWild", "เสกสัตว์ป่า (/pet spawn)"], ["petsSettings", "ตั้งค่าสัตว์เลี้ยง"]];
const anyPerm = (p) => PERMS.some(([k]) => can(p, k));
function pageState(p) {
  if (!anyPerm(p)) return null;
  const me = posOf(p), B = bag();
  const dist = (o) => (me && o && (!o.areaId || o.areaId === me.areaId) ? Math.round(Math.hypot(o.x - me.x, o.y - me.y) / 10) / 10 : null);
  return {
    version: VERSION, api: hasBeastApi(), bag: !!B, currency: B ? B.currency() : "ซิกเกิ้ล",
    perms: Object.fromEntries(PERMS.map(([k]) => [k, can(p, k)])),
    npcs: farm.npcs.map((n) => ({ ...n, d: dist(n), lookName: (NPC_CANDIDATES.find(([id]) => id === n.look) || [0, n.look])[1] })),
    looks: npcLooks(),
    species: speciesList().map(({ colors, ...s }) => ({ ...s, dropPrice: cfgOf(s.sp).dropPrice, dropName: DROPS[s.sp] ? DROPS[s.sp][0] : "", dropGood: dropPriceOf(s.sp, 1), dropRare: dropPriceOf(s.sp, 2) })), foodPrice: farm.foodPrice,
    drop: { good: farm.drop.good, rare: farm.drop.rare },
    wild: [...wild.entries()].map(([id, w]) => ({ id, th: w.th, em: w.em, img: w.img || "", by: w.by, d: dist(w) })).sort((a, b) => (a.d ?? 1e9) - (b.d ?? 1e9)),
    settings,
    comp: { ...farm.comp, eggSp: EGG_SP.map((sp) => { const i = spInfo(sp) || { th: sp, em: "🐾" }; return { sp, th: i.th, em: i.em, year: eggYear(sp), hurt: canHurt(sp), gait: gaitOf(sp), gaitTh: GAIT_TH[gaitOf(sp)], rareTh: RARE_TH[(EGG_META[sp] || [1, 0])[1]] }; }), starOdds: starOdds(), starGood: star3("starGood", [0, 5, 10]), starRare: star3("starRare", [0, 1, 3]),
      list: all().map((pl) => { const acc = accOf(pl), live = compOf(pl), L = petsOf(acc), old = oldList(acc).reduce((t, x) => t + x.n, 0); if (!L.length && !old) return null;
        return { sid: String(sidOf(pl)), player: nameOf(pl), sub: subOf(pl), old, today: dayRec(acc).n, pets: L.map((c) => { const s = spInfo(c.sp) || { th: c.sp, em: "🐾" }; return { id: c.id, name: c.name, th: s.th, img: s.img, em: s.em, star: starOf(c), feed: Math.round(gaugesOf(c).feed), guard: guarded(c), happy: Math.floor(c.happy), mood: MOOD_TH[moodOf(c)], lv: lvOf(c), out: c === live && (compBeasts.has(pl.id) || compPerch.has(pl.id)) }; }) }; }).filter(Boolean),
      total: Object.keys(raise.comp).reduce((t, acc) => t + petsOf(acc).length, 0) },
  };
}
const err = (e) => ({ error: e });
const findOnline = (sid) => all().find((x) => String(sidOf(x)) === String(sid)) || null;
const ADMIN_ACTS = {
  npcAdd(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    const at = posOf(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    const kind = cleanKind(d.kind);
    const n = { id: newId(), kind, name: clip(d.name, 30) || (kind === "buyer" ? "รับซื้อของจากสัตว์" : "ร้านสัตว์วิเศษ"), look: kind === "buyer" ? "T3TownspersonFemale2" : "T3TownspersonMale3", x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), yaw: Math.round((at.yaw + 180) % 360), areaId: at.areaId, buys: [] };
    farm.npcs.push(n); save("farm"); spawnNpc(n); pushNpcs();
    log("pets", a, null, { npcAdd: kind });
    return `วาง NPC ร้านสัตว์ (${KIND_TH[kind]}) แล้ว · เดินออกมาให้พ้นตัว NPC`;
  },
  npcSet(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    const n = farm.npcs.find((x) => x.id === d.id); if (!n) return err("ไม่พบ NPC");
    if (d.name !== undefined) n.name = clip(d.name, 30) || n.name;
    if (d.look !== undefined && NPC_CANDIDATES.some(([id]) => id === d.look)) n.look = d.look;
    if (d.kind !== undefined && KIND_TH[d.kind]) n.kind = d.kind;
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
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    const n = farm.npcs.find((x) => x.id === d.id); if (!n) return err("ไม่พบ NPC");
    const at = posOf(a); if (at && at.areaId && n.areaId && at.areaId !== n.areaId) return err("ร้านอยู่คนละแผนที่ ไปที่แผนที่นั้นก่อน");
    const r = ((n.yaw || 0) * Math.PI) / 180;
    try { a.teleport(n.x + Math.cos(r) * 200, n.y + Math.sin(r) * 200, n.z, { snapToGround: true }); } catch (e) { return err(e.message); }
    return null;
  },
  species(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    const s = spInfo(String(d.sp || "")); if (!s) return err("ไม่รู้จักชนิด");
    const c = cfgOf(s.sp);
    if (d.dropPrice !== undefined) c.dropPrice = int(d.dropPrice, 0, 1e7, c.dropPrice);
    save("farm"); registerItems();
    return null;
  },
  // โอกาสของดี / ของหายาก
  dropCfg(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    if (d.good !== undefined) farm.drop.good = int(d.good, 0, 100, farm.drop.good);
    if (d.rare !== undefined) farm.drop.rare = int(d.rare, 0, 100, farm.drop.rare);
    if (farm.drop.good + farm.drop.rare > 100) farm.drop.good = 100 - farm.drop.rare;
    save("farm"); return "บันทึกแล้ว";
  },
  // ปุ่ม "ใช้ราคาแนะนำ": ราคารับซื้อของที่สัตว์หาได้ ตามระดับชนิด · อาหาร 5
  preset(a) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    for (const s of speciesList()) cfgOf(s.sp).dropPrice = TIERS[tierOf(s.sp)];
    farm.foodPrice = 5;
    save("farm"); registerItems();
    log("pets", a, null, { preset: "v1.14.0" });
    return "ใช้ราคาแนะนำแล้ว";
  },
  prices(a, d) {
    if (!can(a, "petsFarm")) return err("คุณไม่มีสิทธิ์");
    if (d.foodPrice !== undefined) farm.foodPrice = int(d.foodPrice, 0, 1e6, farm.foodPrice);
    save("farm"); return "บันทึกราคาแล้ว";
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
    if (d.npcRangeM !== undefined) { settings.npcRangeM = num(d.npcRangeM, 1, 20, 3); pushNpcs(); }
    if (d.cardKey !== undefined && /^(?:[a-z0-9]|f(?:[1-9]|1[0-2])|insert|end|pageup|pagedown)$/.test(String(d.cardKey))) { settings.cardKey = String(d.cardKey); for (const pl of all()) send(pl, "pets:config", keysOut()); }
    if (d.bookKey !== undefined) {  // v1.9.0 "" = ไม่มีปุ่ม
      const k = String(d.bookKey).toLowerCase().trim();
      if (k && !/^(?:[a-z0-9]|f(?:[1-9]|1[0-2])|insert|end|pageup|pagedown)$/.test(k)) return err("ปุ่มนี้ใช้ไม่ได้");
      if (k && k === String(settings.cardKey).toLowerCase()) return err("ซ้ำกับปุ่มเปิดสมุด");
      settings.bookKey = k; for (const pl of all()) send(pl, "pets:config", keysOut());
    }
    if (d.atkKey !== undefined) {  // v1.19.0 "" = ไม่มีปุ่ม
      const k = String(d.atkKey).toLowerCase().trim();
      if (k && (!/^(?:[a-z0-9]|f(?:[1-9]|1[0-2])|insert|end|pageup|pagedown)$/.test(k) || ["f", "f5", "e"].includes(k))) return err("ปุ่มนี้ใช้ไม่ได้");
      if (k && [settings.cardKey, settings.bookKey].map((x) => String(x || "").toLowerCase()).includes(k)) return err("ซ้ำกับปุ่มเปิดสมุด");
      settings.atkKey = k; for (const pl of all()) send(pl, "pets:config", keysOut());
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
    for (const [k, lo, hi] of [["hatchMin", 0, 1440], ["gFeed", 0, 600], ["bookFeed", 0, 100], ["dayCap", 0, 1000], ["honeyPrice", 0, 1e7], ["honeyTrade", 0, 100], ["honeyDays", 0.1, 60], ["honeyCool", 0, 365], ["gPlay", 0, 600], ["gBrush", 0, 600], ["careAdd", 1, 100], ["atkPct", 0, 90], ["atkLv", 0, 50], ["atkStar", 0, 50], ["atkMax", 0, 90], ["atkCool", 1, 3600], ["atkRangeM", 3, 50], ["atkFeed", 0, 50], ["bandLo", 0, 99], ["bandHi", 1, 100], ["happyUp", 0, 100], ["happyDown", 0, 100], ["maxComp", 1, 200]])
      if (d[k] !== undefined) C[k] = num(d[k], lo, hi, C[k]);
    for (const [k, d0] of [["starOdds", [70, 25, 5]], ["starGood", [0, 5, 10]], ["starRare", [0, 1, 3]]]) if (d[k] && typeof d[k] === "object") { const v = star3(k, d0); for (let i = 0; i < 3; i++) if (d[k][i] !== undefined) v[i] = num(d[k][i], 0, 100, v[i]); C[k] = v; }  // { ลำดับดาว 0-2: ค่า }
    if (!(C.bandLo < C.bandHi)) { C.bandLo = 40; C.bandHi = 80; }
    if (d.dieMin !== undefined) C.dieMin = int(d.dieMin, 1, 1440, C.dieMin);
    if (d.dropMin !== undefined) C.dropMin = int(d.dropMin, 1, 1440, C.dropMin);
    if (d.odds && typeof d.odds === "object") { C.odds = { ...C.odds }; for (const sp of EGG_SP) if (d.odds[sp] !== undefined) C.odds[sp] = int(d.odds[sp], 0, 100, C.odds[sp] || 0); }
    if (!EGG_SP.some((sp) => (C.odds[sp] || 0) > 0)) C.odds = EGG_ODDS0();
    if (d.years && typeof d.years === "object") { C.years = { ...C.years }; for (const sp of EGG_SP) if (d.years[sp] !== undefined) C.years[sp] = int(d.years[sp], 1, 7, eggYear(sp)); }
    if (d.byYear !== undefined) C.byYear = !!d.byYear;
    if (d.atkOn !== undefined) { C.atkOn = !!d.atkOn; for (const pl of all()) send(pl, "pets:config", keysOut()); }
    if (d.atkSp && typeof d.atkSp === "object") { C.atkSp = { ...C.atkSp }; for (const sp of EGG_SP) if (d.atkSp[sp] !== undefined) C.atkSp[sp] = !!d.atkSp[sp]; }
    if (d.leashM !== undefined) C.leashM = int(d.leashM, 3, 500, C.leashM);
    if (d.gait && typeof d.gait === "object") { C.gait = { ...C.gait }; for (const sp of EGG_SP) if (GAITS.includes(d.gait[sp])) C.gait[sp] = d.gait[sp]; for (const [pid, b] of compBeasts) { const pl = all().find((x) => x.id === pid), c = pl && compOf(pl); if (c && b) compMode(pl, c); } }
    if (d.snd && typeof d.snd === "object") { C.snd = { ...EGG_SND0(), ...C.snd }; for (const k of Object.keys(EGG_SND0())) if (d.snd[k] !== undefined) C.snd[k] = clip(String(d.snd[k] || "").replace(/[^A-Za-z0-9_]/g, ""), 80); }
    save("farm"); registerItems(); return "บันทึกแล้ว";
  },
  compKill(a, d) {
    if (!can(a, "petsManage")) return err("คุณไม่มีสิทธิ์");
    const pl = findOnline(d.sid), f = pl && findPet(accOf(pl), d); if (!f) return err("ไม่พบสัตว์ตัวนี้");
    const c = f.c, acc = accOf(pl);
    if (f.bi >= 0) boxOf(acc).splice(f.bi, 1); else { compUnspawn(pl); delete raise.comp[acc]; }
    compPromote(acc); save("raise"); pushBook(pl);
    notify(pl, `แอดมินลบ ${c.name} ออกจากสมุดของคุณ`, false); log("pets", a, pl, { removeComp: c.sp });
    return `ลบ ${c.name} ของ ${nameOf(pl)} แล้ว`;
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
  status: (p) => { const c = compOf(p); return c ? { has: true, name: c.name, species: c.sp, star: starOf(c), level: lvOf(c), out: !!c.out, feed: Math.round(gaugesOf(c).feed), count: compCount(accOf(p)) } : { has: false, count: 0 }; },
  species: () => speciesList().map((s) => ({ ...s, dropPrice: cfgOf(s.sp).dropPrice })),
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
  for (const p of all()) pushNpcs(p);
  console.log(`[${RES}] v${VERSION} ready · ${speciesList().length} species · pictures ${speciesList().filter((s) => s.img).length} · drop pictures ${Object.keys(DROPS).flatMap((sp) => variantsOf(sp).map((v) => dropImg(sp, v))).filter(Boolean).length} · ${farm.npcs.length} NPC · companions ${Object.keys(raise.comp).length + Object.values(raise.box).reduce((n, b) => n + (Array.isArray(b) ? b.length : 0), 0)} · Beast API ${hasBeastApi() ? "OK" : "MISSING"} · Bag ${bag() ? "OK" : "MISSING"} · data: ${DATA_DIR}`);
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
  for (const p of all()) compUnspawn(p);
  clearWild(null);
  for (const n of farm.npcs) tryCall("npc destroy", () => Character.destroy(npcKey(n)));
  saveAllNow();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  try { bag() && bag().unregisterItemMenu("sixskipets"); } catch { /* ไม่เป็นไร */ }
});
