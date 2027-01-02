// =====================================================================
// Portkey_Potion (ฝั่งเซิร์ฟเวอร์)  v1.5.0 — ปรุงยาแบบเกม Hogwarts Legacy
// - โต๊ะปรุงยา: แอดมินยืนตรงที่อยากวางแล้วพิมพ์ /potionstation (วางโต๊ะปรุงยาของเกม BP_PotionStation ให้ทุกคนเห็น)
// - เดินไปที่โต๊ะ กด F = เปิดหน้าปรุงยา · เลือกสูตร → หักวัตถุดิบในกระเป๋า → ตัวละครใส่วัตถุดิบลงหม้อ → รอเวลาปรุง
// - ปรุงเสร็จ: ขึ้นข้อความบอก · กลับไปที่โต๊ะปรุงยาโต๊ะไหนก็ได้ กด F › เก็บยา → ยาเข้ากระเป๋า Portkey_Bag
// - สูตร วัตถุดิบ ตามเกม (Wiggenweld, Edurus, Maxima, Focus, Invisibility, Thunderbrew, Felix Felicis)
// - ยาในกระเป๋า คลิกขวา › ดื่ม = ฮีล / มานา / พลังงาน ตามที่ตั้งในสูตร
// - ยาที่กำลังปรุงผูกกับตัวละคร (บัญชี + ชื่อตัวละคร) ไม่ใช่เลข id ที่เซิร์ฟแจก ออกเกมแล้วเข้าใหม่ยังอยู่ เวลายังเดินต่อ
// - คำสั่งแชทเป็นภาษาอังกฤษ (แชทเกมไม่มีฟอนต์ไทย):
//   /potioncheck · /potionstation [ชื่อ] · /potionpot [ชื่อ] · /potionmove หน้า 10 · /potionrotate 15|me · /potionstationdel · /potionstations · /potionmodel [game|table] · /potionkit · /potiondone
// - v1.5.0 หม้อของเกม (blueprint) ที่มีน้ำยา/น้ำเดือดในตัว · โต๊ะที่ใช้หม้อพวกนี้ปิดน้ำเดือดที่เราใส่เองให้ (เปิดกลับได้ทีละโต๊ะ) · ค้นโมเดลได้ทั้ง BP_
// - v1.4.0 รูปยา/วัตถุดิบจากเกม (ui/img → คัดลอกไป Portkey_Bag/ui/img/items/pkpot_*) ขึ้นในกระเป๋า F5 และหน้าปรุงยา · รูปหม้อกำลังปรุง/เสร็จ
// - v1.3.0 เลือกโต๊ะได้หลายแบบ (ธรรมดา 3 · ห้องต้องประสงค์ 4 สไตล์ × 3 ระดับ · ของเกม) หม้อหลายแบบ และค้นโมเดลเองจาก Portkey_Props
// - v1.1.0 หน้า 🧪 ปรุงยา ในเมนู ADMIN (sixski-admin): โต๊ะ · หม้อ (+ ชั้นวาง/ท่อ ขยับได้) · ท่าทาง (เข้าโต๊ะ/คนหม้อ/ใส่วัตถุดิบ/ออก/ดื่ม)
//   ค่าเริ่มต้นเป็นโต๊ะธรรมดา + หม้อทองแดง (โต๊ะของเกมมีหน้าปรุงยาของเกมเด้งมาแย่งปุ่ม F)
//   restart Portkey_Bag / sixski-admin แล้วหาตัวใหม่เอง (เดิมขึ้น "function belongs to a resource that has stopped")
// - v1.2.0 เอฟเฟคหม้อ (Fx ของเกม ทุกคนเห็น): น้ำเดือดในหม้อตลอดเวลา · เอฟเฟคพุ่งตอนใส่วัตถุดิบ · ผิวน้ำในหม้อ (โมเดล)
//   รายชื่อเอฟเฟคดึงจากเกม (Fx.catalog) เลือกในแท็บ 🫧 เอฟเฟค หรือ /potionfx · ถ้ายังไม่เลือก เลือกตัวที่ชื่อเกี่ยวกับหม้อ/น้ำเดือดให้เอง
// - v1.14.0 เก็บวัตถุดิบ 5 อย่างในแมพ (จุดเดิมของเกม) เก็บแล้วย้ายที่ · โต๊ะใช้ผลผลิตฟาร์ม/ของดรอปดันเจียนแทนได้ · /potionforage
// - v1.15.0 ไม่ใช้เหยื่อตกปลาปรุงยาแล้ว (เลือกไอเท็มเองได้) · ของในแมพเกิดเป็นกอ 3–4 อัน
// - v1.16.0 ผูกตัวยาแต่ละสูตรกับไอเท็มในกระเป๋าได้ (แท็บ 📜 สูตร › 🔗 ไอเท็ม) · ยาขวดเดิมยังดื่มได้
// ข้อมูล: data\Portkey_Potion\ (config.json, players.json)
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "Portkey_Potion";
const VERSION = "1.23.0";

// ---------------------------------------------------------------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+ หน้า "ป้าย F"): ปุ่ม ชื่อป้าย ความสูง ระยะ มาจากตัวกลาง
// ครั้งแรกที่ลงทะเบียน ตัวกลางจำค่าเดิมของระบบนี้ไว้ · ไม่มี sixski-hud = ใช้ค่าเดิมและป้ายเดิม
// ---------------------------------------------------------------------
const FP_DEF = {
  "Portkey_Potion.table": () => ({ name: "โต๊ะปรุงยา", key: config.key, text: "ปรุงยา", zCm: 130, rangeM: config.stationRadiusM + 1 }),
};
const fpLive = {};   // id -> ค่าจากตัวกลาง
const fpOf = (id) => fpLive[id] || FP_DEF[id]();
function fpChanged() { pushStationsAll(); }
const fpTable = () => fpOf("Portkey_Potion.table");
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
// v1.11.0 ส่งสัญญาณภารกิจให้สมุดเวทมนตร์ (Portkey_Book) · ไม่มีสมุด = ไม่ทำอะไร
function questEvent(p, type, data) { try { const b = Exports.get("Portkey_Book", "api"); if (b && typeof b.event === "function") b.event(p, type, data); } catch { /* ไม่มีสมุด */ } }
const TICK_MS = 2000;
const BAG = "Portkey_Bag";
const HOST = "sixski-admin";
const ING_CATEGORY = { id: "potioning", label: "วัตถุดิบปรุงยา", icon: "🌿" };
const POTION_CATEGORY = { id: "potion", label: "ยา", icon: "🧪" };
const NO_PERM = "No permission (sixski-admin rank needs Portkey_Potion > potionAdmin).";
const PAGE_ID = "potion";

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
// v1.1.0 หม้อ (ชุดห้องต้องประสงค์ ทำมาวางบนโต๊ะนี้) · ชั้นวาง/ท่อ (ชุดห้องเรียนปรุงยา)
const SANC = "/Game/Gameplay/Sanctuary/Meshes/Props/";
const PCKIT = "/Game/Environment/Hogwarts/SUB_PotionsClassroom/Static_Mesh/KIT_Int/";
const HMMISC = "/Game/Environment/Hogsmeade/Common/Meshes/MiscProps/";
const HMCAUL = "/Game/Environment/Hogsmeade/Common/Meshes/Cauldrons/";
const sm = (dir, n) => `${dir}${n}.${n}`;
// v1.3.0 โต๊ะหลายแบบ (โมเดลเปล่า ไม่มีหน้าของเกม) · game = โต๊ะของเกม (มีหน้าของเกมเด้ง) · custom = ค้นโมเดลเอง
const MODELS = {
  table: { group: "ธรรมดา", label: "โต๊ะปรุงยาธรรมดา (ห้องเรียน)", en: "Simple potion table", path: sm(SANC, "SM_HW_PotionTableBasic1") },
  sanc: { group: "ธรรมดา", label: "โต๊ะปรุงยาธรรมดา (ห้องต้องประสงค์)", en: "Room of Requirement basic table", path: sm(SANC, "SM_Sanc_PotionTableBasic") },
  brew: { group: "ธรรมดา", label: "โต๊ะปรุงยาร้าน Hogsmeade", en: "Hogsmeade brew station", path: sm(HMMISC, "SM_HM_Potions_Brew_Station") },
};
for (const [k, g, en] of [["dwiz", "สายมืด", "Dark wizard"], ["hbgst", "นักสมุนไพร", "Herbologist"], ["potnr", "นักปรุงยา", "Potioneer"], ["mzoo", "สัตว์วิเศษ", "Beast"]])
  for (const i of [1, 2, 3]) MODELS[`${k}${i}`] = { group: "ห้องต้องประสงค์", label: `${g} ระดับ ${i}`, en: `${en} station ${i}`, path: sm(SANC, `SM_Sanc_PotionStation${k[0].toUpperCase()}${k.slice(1)}_0${i}`) };
MODELS.game = { group: "ของเกม", label: "โต๊ะปรุงยาของเกม (มีหน้าของเกมเด้งตอนกด F)", en: "Game potion station (BP_PotionStation)", path: "/Game/Gameplay/Sanctuary/Blueprints/Props/BP_PotionStation.BP_PotionStation_C", game: true };
MODELS.custom = { group: "ค้นเอง", label: "โมเดลที่ค้นเอง", en: "Custom model", path: "" };
// v1.9.0 ไม่มีโต๊ะ = วางแต่หม้อบนพื้น (หม้อชนได้ · ชั้นวาง/ท่อปิด)
MODELS.none = { group: "ไม่มีโต๊ะ", label: "ไม่มีโต๊ะ (หม้ออย่างเดียว)", en: "No table (cauldron only)", path: "", none: true };
const CAULDRONS = {
  copper: { group: "ห้องต้องประสงค์", label: "หม้อทองแดง", path: sm(SANC, "SM_Sanc_CauldronCopper_01A") },
  brass: { group: "ห้องต้องประสงค์", label: "หม้อทองเหลือง", path: sm(SANC, "SM_Sanc_CauldronBrass_01A") },
  gold: { group: "ห้องต้องประสงค์", label: "หม้อทอง", path: sm(SANC, "SM_Sanc_CauldronGold_01A") },
  platinum: { group: "ห้องต้องประสงค์", label: "หม้อแพลทินัม", path: sm(SANC, "SM_Sanc_CauldronPlatinum_01A") },
  hw: { group: "ฮอกวอตส์", label: "หม้อห้องเรียนปรุงยา", path: sm("/Game/Environment/Hogwarts/Meshes/Props/", "SM_HW_Cauldron_A") },
  hm_small: { group: "ร้าน Hogsmeade", label: "หม้อเล็ก", path: sm(HMMISC, "SM_HM_Potions_Cauldron_A_Small") },
  hm_small_b: { group: "ร้าน Hogsmeade", label: "หม้อเล็ก B", path: sm(HMMISC, "SM_HM_Potions_Cauldron_B_Small") },
  hm_med: { group: "ร้าน Hogsmeade", label: "หม้อกลาง", path: sm(HMMISC, "SM_HM_Potions_Cauldron_A_Med") },
  hm_hang: { group: "ร้าน Hogsmeade", label: "หม้อแขวน", path: sm(HMMISC, "SM_HM_Potions_Cauldron_Med_Hanging") },
};
for (const c of "ABCDEFGHIJKLM") CAULDRONS[`shop_${c.toLowerCase()}`] = { group: "ร้านขายหม้อ", label: `แบบ ${c}`, path: sm(HMCAUL, `SM_HM_Cauldron_Cauldron_${c}`) };
CAULDRONS.camp1 = { group: "ค่ายโจร", label: "หม้อค่าย 1", path: sm("/Game/Environment/BanditCamps/Interactables/", "SM_Int_BCProps_Cauldron_001") };
CAULDRONS.camp2 = { group: "ค่ายโจร", label: "หม้อค่าย 2", path: sm("/Game/Environment/BanditCamps/Interactables/", "SM_Int_BCProps_Cauldron_002") };
// v1.5.0 หม้อของเกมแบบ blueprint (มีน้ำยา/น้ำเดือด/ไอน้ำของเกมในตัว) · bp = ปิดน้ำเดือดที่เราใส่เองให้อัตโนมัติ
const bpc = (dir, n) => `${dir}${n}.${n}_C`;
const BREW = "/Game/Gameplay/Nurturing/Brewing/";
CAULDRONS.hw_filled = { group: "ของเกม (มีน้ำยาในตัว)", label: "หม้อฮอกวอตส์มีน้ำยา", path: bpc("/Game/Environment/Hogwarts/Blueprints/Interatables_PhysicalResponse/", "BP_HW_K_PR_Cauldron_A_Filled"), bp: true };
CAULDRONS.desk = { group: "ของเกม (มีน้ำยาในตัว)", label: "หม้อโต๊ะปรุงยาห้องเรียน", path: bpc("/Game/Gameplay/Stations/Stand/PotionsDesk/", "BP_PotionDesk_Cauldron"), bp: true };
CAULDRONS.brewsite = { group: "ของเกม (มีน้ำยาในตัว)", label: "จุดปรุงยาห้องต้องประสงค์", path: bpc(BREW, "BP_BrewingSite"), bp: true };
for (const [k, l] of [["Potnr", "นักปรุงยา"], ["Dwiz", "สายมืด"], ["Hbgst", "นักสมุนไพร"], ["Mzoo", "สัตว์วิเศษ"]])
  CAULDRONS[`brewsite_${k.toLowerCase()}`] = { group: "ของเกม (มีน้ำยาในตัว)", label: `จุดปรุงยา ${l}`, path: bpc(BREW, `BP_BrewingSite_${k}`), bp: true };
CAULDRONS.custom = { group: "ค้นเอง", label: "หม้อที่ค้นเอง", path: "" };
CAULDRONS.none = { group: "", label: "ไม่มีหม้อ", path: "" };
const isBpPath = (pth) => /_C$/.test(String(pth || ""));
const bpCauldron = (s) => (s.cauldron === "custom" ? isBpPath(s.cauldronPath) : !!(CAULDRONS[s.cauldron] || {}).bp);
// น้ำเดือดที่เราใส่เอง: auto = เปิด ยกเว้นหม้อของเกม/โต๊ะของเกม (มีของตัวเองแล้ว)
const ownBoil = (s) => (s.boil === "on" ? true : s.boil === "off" ? false : !bpCauldron(s) && !isGameStation(s));
const isGameStation = (s) => !!(MODELS[s.model] && MODELS[s.model].game);
const noTable = (s) => !!(MODELS[s.model] && MODELS[s.model].none);
const tablePath = (s) => (s.model === "custom" ? s.modelPath : MODELS[s.model].path);
const cauldronPath = (s) => (s.cauldron === "custom" ? s.cauldronPath : (CAULDRONS[s.cauldron] || {}).path || "");
const PARTS = {
  cauldron: { label: "หม้อ", def: { on: true, fwd: 0, side: 0, z: 92, yaw: 0, scale: 1 } },
  rack: { label: "ชั้นวาง", path: sm(PCKIT, "SM_HW_PC_PotionTable_Rack_A"), def: { on: false, fwd: -35, side: 0, z: 92, yaw: 0, scale: 1 } },
  pipes: { label: "ท่อ", path: sm(PCKIT, "SM_HW_PC_PotionTable_Pipes_A"), def: { on: false, fwd: -35, side: 0, z: 92, yaw: 0, scale: 1 } },
  // v1.2.0 ผิวน้ำในหม้อ (โมเดลน้ำในหม้อห้องเรียนปรุงยาของเกม)
  liquid: { label: "ผิวน้ำในหม้อ", path: sm("/Game/Environment/Hogwarts/Meshes/Props/", "SM_HW_Cauldron_A_Inside"), def: { on: false, fwd: 0, side: 0, z: 110, yaw: 0, scale: 1 } },
};
// v1.2.0 เอฟเฟคหม้อ: boil = น้ำเดือดตลอด (ตรงหม้อ + z) · burst = ตอนใส่วัตถุดิบ
const FX_DEF = { boil: "", boilZ: 30, boilScale: 1, repeatSec: 0, burst: "", burstScale: 1, burstSec: 3, auto: true };
const PART_LIM = { fwd: 500, side: 500, z: 500, yaw: 180 };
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
// v1.19.0 สูตร = ไอเท็มที่ได้ (id สูตร = id ไอเท็ม) · ชื่อ/รูปใช้ของไอเท็มในกระเป๋า · ผลตอนดื่ม = คำสั่งคลิกขวาของไอเท็ม (ADMIN › กระเป๋า)
// secs = เวลาปรุง · yield = ได้กี่ขวด · ings = วัตถุดิบ { id วัตถุดิบ: จำนวน } · cat = หมวดในหน้าโต๊ะปรุงยา (heal ฟื้นฟู · fight ต่อสู้ · sp พิเศษ)
const DEFAULT_RECIPES = [
  { id: "potion_007", item: "potion_007", pic: "wiggenweld", label: "น้ำยาเพิ่มเลือด(เล็ก)", icon: "🧪", secs: 60, yield: 1, ings: { horklump: 1, dittany: 1 }, cat: "heal" },
  { id: "potion_008", item: "potion_008", pic: "wiggenweld", label: "น้ำยาเพิ่มเลือด(กลาง)", icon: "🧪", secs: 120, yield: 1, ings: { dittany: 1, leech: 1, knotgrass: 1 }, cat: "heal" },
  { id: "potion_009", item: "potion_009", pic: "wiggenweld", label: "น้ำยาเพิ่มเลือด(ใหญ่)", icon: "🧪", secs: 180, yield: 1, ings: { dittany: 1, mongrel: 1, trollbogey: 1, shrivelfig: 1 }, cat: "heal" },
  { id: "potion_003", item: "potion_003", pic: "focus", label: "น้ำยาเพิ่มพลังเวท(เล็ก)", icon: "🔮", secs: 60, yield: 1, ings: { lacewing: 1, fluxweed: 1 }, cat: "heal" },
  { id: "potion_005", item: "potion_005", pic: "focus", label: "น้ำยาเพิ่มพลังเวท(กลาง)", icon: "🔮", secs: 120, yield: 1, ings: { fluxweed: 1, dugbog: 1, ashwinder: 1 }, cat: "heal" },
  { id: "potion_006", item: "potion_006", pic: "focus", label: "น้ำยาเพิ่มพลังเวท(ใหญ่)", icon: "🔮", secs: 180, yield: 1, ings: { lacewing: 1, dugbog: 1, spiderfang: 1, stench: 1 }, cat: "heal" },
  { id: "potion_010", item: "potion_010", label: "ยาแก้พิษ", icon: "🌿", secs: 60, yield: 1, ings: { dittany: 1, toadstool: 1 }, cat: "heal" },
];
// v1.19.0 สูตรเดิมก่อนรื้อ (ใช้ย้ายผลตอนดื่มไปเป็นคำสั่งคลิกขวาในกระเป๋าครั้งเดียว · ยาที่ค้างในหม้อเก็บได้เป็นขวดเดิม)
const LEGACY_RECIPES = [
  { id: "wiggenweld", label: "ยาวิกเกนเวลด์", en: "Wiggenweld Potion", icon: "🧪", secs: 60, yield: 1, ings: { horklump: 1, dittany: 1 }, effects: { heal: 400 }, desc: "ฟื้นเลือด" },
  { id: "edurus", label: "ยาอีดูรัส", en: "Edurus Potion", icon: "🛡️", secs: 90, yield: 1, ings: { ashwinder: 1, mongrel: 1 }, effects: { heal: 150, energy: 10 }, desc: "ผิวแข็งดั่งหิน" },
  { id: "maxima", label: "ยาแม็กซิมา", en: "Maxima Potion", icon: "💪", secs: 120, yield: 1, ings: { leech: 1, spiderfang: 1 }, effects: { energy: 30 }, desc: "พลังเวทแรงขึ้น" },
  { id: "focus", label: "ยาโฟกัส", en: "Focus Potion", icon: "🔮", secs: 150, yield: 1, ings: { lacewing: 1, fluxweed: 1, dugbog: 1 }, effects: { mana: 60 }, desc: "ฟื้นมานา" },
  { id: "invisibility", label: "ยาล่องหน", en: "Invisibility Potion", icon: "👻", secs: 180, yield: 1, ings: { toadstool: 1, knotgrass: 1, trollbogey: 1 }, effects: { energy: 20 }, desc: "ซ่อนตัว" },
  { id: "thunderbrew", label: "ยาธันเดอร์บรูว์", en: "Thunderbrew", icon: "⛈️", secs: 180, yield: 1, ings: { leech: 1, shrivelfig: 1, stench: 1 }, effects: { mana: 30, energy: 20 }, desc: "พายุเวทมนตร์" },
  { id: "felix", label: "ยาเฟลิกซ์ เฟลิซิส", en: "Felix Felicis", icon: "🍀", secs: 300, yield: 1, ings: { lacewing: 1, fluxweed: 1 }, effects: { heal: 200, mana: 40, energy: 40 }, desc: "ยานำโชค" },
  { id: "antidote", label: "ยาแก้พิษ", en: "Antidote", icon: "🌿", secs: 60, yield: 1, ings: { dittany: 1, toadstool: 1 }, effects: { cure: 1 }, desc: "ถอนพิษจากหีบต้องคำสาป" },
];
// ท่าของเกม: ใส่วัตถุดิบที่โต๊ะปรุงยา (ห้องเรียนปรุงยา) · ดื่มยา
const ANIM = "/Game/Animation/Human/Stations/Activities/Classes/Potions/";
const HU = "/Game/Animation/Human/";
const anm = (dir, n) => `${dir}${n}.${n}`;
// v1.1.0 ท่า 5 จังหวะ (path เดียวต่อจังหวะ · "" = ไม่เล่น) · ค่าเริ่มต้น = ท่าโต๊ะปรุงยาของเกม
const ANIM_SLOTS = {
  enter: { label: "เดินเข้าโต๊ะ (ตอนกด F)", def: anm(HU, "Hu_PotionStation_01_Enter_anm") },
  loop: { label: "ยืนคนหม้อ (ตอนเปิดหน้าปรุงยา วนไปเรื่อยๆ)", def: anm(HU, "Hu_PotionStation_01_Loop_anm") },
  add: { label: "ใส่วัตถุดิบ (ตอนกดปรุง)", def: anm(ANIM, "STU_STN_STND_PotionTable_AddIngredients_v01_anm") },
  exit: { label: "ออกจากโต๊ะ (ตอนปิดหน้า)", def: anm(HU, "Hu_PotionStation_01_Exit_anm") },
  drink: { label: "ดื่มยา (v1.19.0 ใช้แค่ตอนย้ายยาเดิมครั้งเดียว · ท่าดื่มตั้งที่คำสั่งของไอเท็มในกระเป๋า)", def: anm(`${HU}Human_F/`, "HuF_Env_IntrAct_Drink_Water_anm") },
};
// v1.14.0 เก็บวัตถุดิบในแมพ: จุดเก็บของเดิมของเกม (LootSpots ของ ArcaneMP) · k = ชนิดจุดของเกม · ing = วัตถุดิบของเรา
// v1.15.0 pct = % ของจุดที่เกิดเป็นกอ (old = ค่าเริ่มต้นเดิมตอนเกิดทีละอัน) · native = ไอเท็มของเกมที่จุดนั้นให้
const FORAGE_KINDS = [
  { k: "LacewingFly", ing: "lacewing", native: "LacewingFlies", pct: 10, old: 30 },
  { k: "Horklump", ing: "horklump", native: "HorklumpJuice", pct: 10, old: 30 },
  { k: "LeechForagable", ing: "leech", native: "LeechJuice", pct: 10, old: 30 },
  { k: "LeapingToadstool", ing: "toadstool", native: "LeapingToadstool_Byproduct", pct: 8, old: 25 },
  { k: "AshwinderEgg_Nest", ing: "ashwinder", native: "AshwinderEggs", pct: 5, old: 15 },
];
// กอ: cmin–cmax อันต่อกอ (รวมตัวกลาง) · rad = ระยะไกลสุดจากตัวกลาง (เมตร)
const FORAGE_CL = { cmin: [1, 6, 3], cmax: [1, 6, 4], rad: [2, 30, 20] };
// on เปิดระบบ · shuffleMin สลับจุดทุกกี่นาที · awayM จุดใหม่ห่างจากจุดที่เพิ่งเก็บ · playerM ไม่เกิดใกล้ผู้เล่น · restHours พักจุดที่เพิ่งเก็บ
const FORAGE_DEF = { on: true, shuffleMin: 60, awayM: 300, playerM: 150, restHours: 3 };
const FORAGE_LIM = { shuffleMin: [5, 1440], awayM: [0, 5000], playerM: [0, 1000], restHours: [0, 48] };
// v1.14.0 ไอเท็มที่ใช้แทนกันได้: ผลผลิตฟาร์ม (Portkey_Farm) และของดรอปดันเจียน (sixski-dungeon)
const ING_ALT = { ing_dittany: ["herb_dittanyplant"], ing_fluxweed: ["herb_fluxweed"], ing_knotgrass: ["herb_knotgrass"], ing_shrivelfig: ["herb_shrivelfig"], ing_spiderfang: ["dun_spider_fang"] };
const DEFAULT_CONFIG = {
  key: "f", stationRadiusM: 2.5, model: "table", cauldron: "copper", maxBrews: 2, potionWeight: 1, ingWeight: 0,
  anims: Object.fromEntries(Object.entries(ANIM_SLOTS).map(([k, v]) => [k, v.def])), enterSec: 1.5, stirSec: 4, exitSec: 1.5, drinkSec: 2.5,
  stations: [], ingredients: DEFAULT_INGS, recipes: DEFAULT_RECIPES, fx: FX_DEF,
  sfx: { on: true, vol: 70 }, // v1.7.0 เสียงหน้าโต๊ะปรุงยา (เปิด/เดือด/คลิก/ปรุง/เก็บ/ปิด)
};
const clone = (v) => JSON.parse(JSON.stringify(v));
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const int = (v, lo, hi, d) => Math.trunc(num(v, lo, hi, d));
const ID_RX = /^[a-z0-9_]{2,40}$/;
const isGamePath = (p) => /^\/Game\/[A-Za-z0-9_\/.\-]+$/.test(String(p || ""));
const isFxPath = (v) => typeof v === "string" && isGamePath(v) && !v.includes("..");
const str = (v, n, d = "") => (String(v ?? "").trim().slice(0, n) || d);

// v1.9.1 ตำแหน่ง/องศาละเอียด 0.1 (เดิมปัดเป็นเลขเต็ม)
const r1 = (v) => Math.round(Number(v) * 10) / 10 || 0;
function cleanPart(k, v) {
  const d = PARTS[k].def, o = v && typeof v === "object" ? v : {};
  return { on: o.on === undefined ? d.on : !!o.on, fwd: r1(num(o.fwd, -PART_LIM.fwd, PART_LIM.fwd, d.fwd)), side: r1(num(o.side, -PART_LIM.side, PART_LIM.side, d.side)),
    z: r1(num(o.z, -PART_LIM.z, PART_LIM.z, d.z)), yaw: r1(num(o.yaw, -180, 180, d.yaw)), scale: num(o.scale, 0.2, 5, d.scale) };
}
function cleanStation(s, i, c) {
  const parts = s.parts && typeof s.parts === "object" ? s.parts : {};
  const o = { id: ID_RX.test(String(s.id || "")) ? String(s.id) : `st${i + 1}`, name: str(s.name, 30, `Station ${i + 1}`), x: r1(+s.x), y: r1(+s.y), z: r1(+s.z), yaw: r1(num(s.yaw, -360, 360, 0)), areaId: str(s.areaId, 40, "Overland"),
    model: MODELS[s.model] ? String(s.model) : c.model, cauldron: CAULDRONS[s.cauldron] ? String(s.cauldron) : c.cauldron,
    modelPath: isGamePath(s.modelPath) ? String(s.modelPath) : "", cauldronPath: isGamePath(s.cauldronPath) ? String(s.cauldronPath) : "",
    boil: ["on", "off"].includes(s.boil) ? s.boil : "auto",
    parts: Object.fromEntries(Object.keys(PARTS).map((k) => [k, cleanPart(k, parts[k])])) };
  // ค้นเองแต่ไม่มี path = กลับเป็นค่าเริ่มต้น
  if (o.model === "custom" && !o.modelPath) o.model = "table";
  if (o.cauldron === "custom" && !o.cauldronPath) o.cauldron = "copper";
  // v1.10.0 หม้อเพิ่ม (ใบที่ 2–4) · ใบแรก = cauldron + parts.cauldron เหมือนเดิม
  o.pots = (Array.isArray(s.pots) ? s.pots : []).slice(0, POTS_MAX - 1).map((x) => cleanPot(x)).filter(Boolean);
  return o;
}
const POTS_MAX = 4;
function cleanPot(x) {
  if (!x || typeof x !== "object") return null;
  const o = { ...cleanPart("cauldron", x), cauldron: CAULDRONS[x.cauldron] && x.cauldron !== "none" ? String(x.cauldron) : "copper", cauldronPath: isGamePath(x.cauldronPath) ? String(x.cauldronPath) : "" };
  if (o.cauldron === "custom" && !o.cauldronPath) o.cauldron = "copper";
  o.on = true;
  return o;
}
function cleanForage(v) {
  const o = v && typeof v === "object" ? v : {}, ks = o.kinds && typeof o.kinds === "object" ? o.kinds : {};
  const out = { on: o.on === undefined ? FORAGE_DEF.on : !!o.on };
  for (const [k, [lo, hi]] of Object.entries(FORAGE_LIM)) out[k] = num(o[k], lo, hi, FORAGE_DEF[k]);
  out.kinds = Object.fromEntries(FORAGE_KINDS.map((x) => {
    const c = ks[x.k] && typeof ks[x.k] === "object" ? ks[x.k] : {}, min = int(c.min, 1, 50, 1);
    const L = FORAGE_CL, cmin = int(c.cmin, L.cmin[0], L.cmin[1], L.cmin[2]);
    // ไฟล์จาก v1.14.0 ที่ยังเป็น % เริ่มต้นเดิม = ลดลงตามกอ (ของรวมในแมพใกล้เคียงเดิม)
    const pct = c.cmin === undefined && c.pct === x.old ? x.pct : int(c.pct, 0, 100, x.pct);
    return [x.k, { pct, min, max: Math.max(min, int(c.max, 1, 50, 1)), cmin, cmax: Math.max(cmin, int(c.cmax, L.cmax[0], L.cmax[1], L.cmax[2])), rad: num(c.rad, L.rad[0], L.rad[1], L.rad[2]) }];
  }));
  return out;
}
function cleanConfig(raw) {
  const c = { ...clone(DEFAULT_CONFIG), ...(raw && typeof raw === "object" ? raw : {}) };
  c.key = /^[a-z0-9]$/.test(String(c.key || "")) ? String(c.key) : "f";
  c.stationRadiusM = num(c.stationRadiusM, 1, 20, 2.5);
  c.model = MODELS[c.model] && c.model !== "custom" ? String(c.model) : "table";
  // v1.0.0 -> v1.1.0: ค่าเริ่มต้นเดิมเป็นโต๊ะของเกม (หน้าของเกมเด้งแย่งปุ่ม F) เปลี่ยนเป็นโต๊ะธรรมดา + หม้อ ครั้งเดียว
  if (raw && typeof raw === "object" && raw.anims === undefined && c.model === "game") { c.model = "table"; for (const st of Array.isArray(c.stations) ? c.stations : []) if (st && st.model === undefined) st.model = "table"; }
  c.cauldron = CAULDRONS[c.cauldron] && c.cauldron !== "custom" ? String(c.cauldron) : "copper";
  c.maxBrews = int(c.maxBrews, 1, 10, 2);
  c.potionWeight = int(c.potionWeight, 0, 100, 1);
  c.ingWeight = int(c.ingWeight, 0, 100, 0);
  // ท่า: ค่าเดิม v1.0.0 (stirAnims / drinkAnim) ย้ายเข้า anims
  const a0 = raw && typeof raw === "object" && raw.anims && typeof raw.anims === "object" ? raw.anims : {};
  const old = { add: Array.isArray(c.stirAnims) ? c.stirAnims[0] : undefined, drink: c.drinkAnim };
  c.anims = Object.fromEntries(Object.keys(ANIM_SLOTS).map((k) => { const v = a0[k] !== undefined ? a0[k] : old[k] !== undefined ? old[k] : ANIM_SLOTS[k].def; return [k, v === "" ? "" : isGamePath(v) ? String(v) : ANIM_SLOTS[k].def]; }));
  delete c.stirAnims; delete c.drinkAnim;
  c.enterSec = num(c.enterSec, 0, 15, 1.5);
  c.stirSec = num(c.stirSec, 0, 30, 4);
  c.exitSec = num(c.exitSec, 0, 15, 1.5);
  c.drinkSec = num(c.drinkSec, 0.5, 15, 2.5);
  const f = c.fx && typeof c.fx === "object" ? c.fx : {};
  c.fx = { boil: isFxPath(f.boil) ? f.boil : "", boilZ: Math.round(num(f.boilZ, -200, 300, FX_DEF.boilZ)), boilScale: num(f.boilScale, 0.1, 10, 1), repeatSec: num(f.repeatSec, 0, 600, 0),
    burst: isFxPath(f.burst) ? f.burst : "", burstScale: num(f.burstScale, 0.1, 10, 1), burstSec: num(f.burstSec, 0.5, 30, 3), auto: f.auto === undefined ? true : !!f.auto };
  const sf = c.sfx && typeof c.sfx === "object" ? c.sfx : {};
  c.sfx = { on: sf.on === undefined ? true : !!sf.on, vol: Math.round(num(sf.vol, 0, 100, 70)) };
  c.forage = cleanForage(c.forage);
  c.stations = (Array.isArray(c.stations) ? c.stations : []).filter((s) => s && Number.isFinite(Number(s.x)) && Number.isFinite(Number(s.y)) && Number.isFinite(Number(s.z)))
    .map((s, i) => cleanStation(s, i, c));
  const ings = (Array.isArray(c.ingredients) && c.ingredients.length ? c.ingredients : DEFAULT_INGS).filter((g) => g && ID_RX.test(String(g.id || "")) && ID_RX.test(String(g.item || "")));
  c.ingredients = ings.map((g) => ({ id: String(g.id), label: str(g.label, 40, g.id), en: str(g.en, 40, g.id), icon: str(g.icon, 8, "🌿"), item: String(g.item) }));
  // v1.19.0 วัตถุดิบเดิม 14 อย่างมีเสมอ (สูตรใหม่ใช้ชื่อพวกนี้ · ไอเท็มที่แอดมินผูกไว้แล้วไม่เปลี่ยน)
  for (const g of DEFAULT_INGS) if (!c.ingredients.some((x) => x.id === g.id)) c.ingredients.push(clone(g));
  const ingIds = new Set(c.ingredients.map((g) => g.id));
  // v1.19.0 รื้อสูตร: สูตรเดิมทั้งหมดออก ใช้ 7 สูตรใหม่ (ไอเท็ม potion_003–010) ครั้งเดียว · สูตรเดิมเก็บไว้ใน legacy
  const seeded = Array.isArray(c.seeded) ? c.seeded.map(String) : [];
  const rawRecs = raw && typeof raw === "object" && Array.isArray(raw.recipes) ? raw.recipes : null;
  if (!seeded.includes("v119")) {
    seeded.push("v119");
    if (rawRecs && rawRecs.length) {
      const old = Array.isArray(c.legacy) ? c.legacy : [];
      c.legacy = [...old, ...rawRecs.filter((r) => r && ID_RX.test(String(r.id || "")) && !old.some((x) => x && x.id === r.id))
        .map((r) => ({ id: r.id, label: r.label, icon: r.icon, item: r.item, effects: r.effects }))];
      c.legacyDone = false;
    }
    c.recipes = clone(DEFAULT_RECIPES);
  }
  c.seeded = seeded;
  c.legacy = (Array.isArray(c.legacy) ? c.legacy : []).filter((r) => r && ID_RX.test(String(r.id || ""))).slice(0, 100).map((r) => {
    const e = r.effects && typeof r.effects === "object" ? r.effects : {};
    return { id: String(r.id), label: str(r.label, 40, r.id), icon: str(r.icon, 8, "🧪"), ...(ID_RX.test(String(r.item || "")) ? { item: String(r.item) } : {}),
      effects: { heal: int(e.heal, 0, 1000000, 0), mana: int(e.mana, -100000, 100000, 0), energy: int(e.energy, -100, 100, 0), ...(e.cure ? { cure: 1 } : {}) } };
  });
  c.legacyDone = !!c.legacyDone;
  const recs = (Array.isArray(c.recipes) ? c.recipes : []).filter((r) => r && ID_RX.test(String(r.id || "")) && ID_RX.test(String(r.item || "")));
  const usedId = new Set(), usedItem = new Set();
  c.recipes = [];
  for (const r of recs) {
    // 1 ไอเท็มต่อ 1 สูตร (ไฟล์แก้มือแล้วซ้ำ = สูตรหลังออก)
    if (usedId.has(r.id) || usedItem.has(r.item)) continue;
    usedId.add(r.id); usedItem.add(r.item);
    const ingsOut = {};
    for (const [k, v] of Object.entries(r.ings && typeof r.ings === "object" ? r.ings : {})) if (ingIds.has(k)) { const n = int(v, 0, 99, 0); if (n > 0) ingsOut[k] = n; }
    c.recipes.push({ id: String(r.id), item: String(r.item), label: str(r.label, 40, r.item), icon: str(r.icon, 8, "🧪"),
      secs: int(r.secs, 0, 86400, 60), yield: int(r.yield, 1, 99, 1), ings: ingsOut, off: !!r.off, cat: ["heal", "fight", "sp"].includes(r.cat) ? r.cat : "sp" });
  }
  // ลบ id สถานีซ้ำ
  const seen = new Set();
  for (const s of c.stations) { let id = s.id, n = 1; while (seen.has(id)) id = `${s.id}_${++n}`; s.id = id; seen.add(id); }
  return c;
}

const rawConfig = readJson(FILES.config, null);
const configBad = !rawConfig && fs.existsSync(FILES.config);   // มีไฟล์แต่อ่านไม่ออก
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
const radiusCm = () => fpTable().rangeM * 100;
function stationNear(p, id) {
  const at = posOf(p);
  if (!at) return null;
  let best = null, bd = Infinity;
  for (const s of config.stations) { if (id && s.id !== id) continue; const d = dist(at, s); if (d <= radiusCm() + 50 && d < bd) { bd = d; best = s; } }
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


const ingById = (id) => config.ingredients.find((g) => g.id === id) || null;
const recipeById = (id) => config.recipes.find((r) => r.id === id) || null;
// v1.19.0 สูตร = ไอเท็มที่ได้ (r.item) · ขวดของระบบ (potion_<สูตรเดิม>) เลิกใช้แล้ว ขวดที่ผู้เล่นมีอยู่ใช้คำสั่งคลิกขวาในกระเป๋า
const potionItemOf = (id) => { const r = recipeById(id); return r ? r.item : ""; };
const recipeOfItem = (itemId) => config.recipes.find((r) => r.item === itemId) || null;
const legacyById = (id) => config.legacy.find((x) => x.id === id) || LEGACY_RECIPES.find((x) => x.id === id) || null;
const legacyItem = (l) => l.item || `potion_${l.id}`;
const potionImg = (id, imgs) => imgs.get(potionItemOf(id)) || "";
// ยาในหม้อ: สูตรตอนนี้ หรือสูตรเดิมก่อนรื้อ/สูตรที่ลบไปแล้ว (เก็บได้เป็นไอเท็มเดิม) · null = ไม่รู้จัก
function brewOut(b) {
  const r = recipeById(b.recipe); if (r) return { label: r.label, icon: r.icon, item: r.item, r };
  const l = legacyById(b.recipe); return l ? { label: l.label, icon: l.icon, item: legacyItem(l), r: null } : null;
}
const countOf = (p, itemId) => { try { const B = bag(); return B ? B.count(p, itemId) || 0 : 0; } catch { return 0; } };
// v1.14.0 วัตถุดิบ 1 อย่างนับรวมไอเท็มที่ใช้แทนกันได้ (ใช้ชิ้นหลักก่อน)
// v1.15.0 เหยื่อตกปลา (Portkey_Fishing) ไม่ใช้ปรุงยา · วัตถุดิบที่ยังชี้ไปที่เหยื่อ = ยังไม่ได้เลือกไอเท็ม
const isBait = (id) => /^bait_/.test(String(id || ""));
const itemsOfIng = (g) => (isBait(g.item) ? [] : [g.item, ...(ING_ALT[g.item] || [])]);
const haveOf = (p, g) => itemsOfIng(g).reduce((n, it) => n + countOf(p, it), 0);
/** หักวัตถุดิบ g จำนวน n ลงใน out { itemId: จำนวนที่หัก } · ไม่ครบ = false (ของที่หักแล้วอยู่ใน out ให้คนเรียกคืน) */
function takeIng(B, p, g, n, out) {
  for (const it of itemsOfIng(g)) {
    const k = Math.min(n, countOf(p, it));
    if (k <= 0) continue;
    if (!B.take(p, it, k)) return false;
    out[it] = (out[it] || 0) + k; n -= k;
    if (!n) return true;
  }
  return n <= 0;
}
const fmtSec = (s) => { s = Math.max(0, Math.ceil(s)); const m = Math.floor(s / 60), x = s % 60; return m ? `${m}:${String(x).padStart(2, "0")}` : `${x} วิ`; };

// ---------------------------------------------------------------------
// ไอเท็มในกระเป๋า: วัตถุดิบ + ยา · คลิกขวาที่ยา › ดื่ม
// ---------------------------------------------------------------------
let itemsReady = false, menuReady = false;
// v1.4.0 รูปจากเกม: ไฟล์อยู่ที่ ui/img ของเรา คัดลอกไปคลังรูปของกระเป๋า (Portkey_Bag/ui/img/items ไม่ถูก update-all ลบ)
// ตั้งรูปให้ไอเท็มเฉพาะตอนที่ยังไม่มีรูป หรือเป็นรูปของเราเอง (แอดมินเปลี่ยนรูปเองแล้ว ไม่ทับ)
const ICON_PREFIX = "img/items/pkpot_";
const iconFile = (kind, id) => `${kind}_${id}.webp`;
let iconsDone = null; // { ok, copied, failed, why }
function installIcons() {
  if (iconsDone) return iconsDone;
  const src = path.join(RES_DIR, "ui", "img");
  const dst = (typeof globalThis.__PKPOT_BAG_IMG === "string" && globalThis.__PKPOT_BAG_IMG) || path.join(RES_DIR, "..", BAG, "ui", "img", "items");
  const out = { ok: 0, copied: 0, failed: 0, why: "", have: new Set() };
  try {
    if (!fs.existsSync(src)) { out.why = "no ui/img"; return (iconsDone = out); }
    fs.mkdirSync(dst, { recursive: true });
    for (const f of fs.readdirSync(src)) {
      if (!/^(pot|ing)_[a-z0-9_]+\.webp$/.test(f)) continue;
      try {
        const a = path.join(src, f), b = path.join(dst, `pkpot_${f}`);
        const same = fs.existsSync(b) && fs.statSync(b).size === fs.statSync(a).size;
        if (!same) { fs.copyFileSync(a, b); out.copied++; }
        out.ok++; out.have.add(f);
      } catch (e) { out.failed++; out.why = e.message; }
    }
  } catch (e) { out.why = e.message; warnOnce("icons", `copy icons to ${BAG} failed: ${e.message}`); }
  if (out.copied) console.log(`[${RES}] copied ${out.copied} game icons to ${BAG}/ui/img/items`);
  return (iconsDone = out);
}
const ourIcon = (kind, id) => (installIcons().have.has(iconFile(kind, id)) ? `${ICON_PREFIX}${iconFile(kind, id)}` : "");
// รูปที่จะตั้ง: ไม่มีรูป หรือรูปเป็นของเรา → ของเรา · แอดมินตั้งเองไว้ → undefined (ไม่แตะ)
const pickIcon = (cur, mine) => (mine && (!cur || cur.startsWith(ICON_PREFIX)) && cur !== mine ? mine : undefined);
function registerItems() {
  const B = bag();
  if (!B) return false;
  try {
    if (!itemsReady && typeof B.registerItem === "function") {
      if (typeof B.ensureCategory === "function") { B.ensureCategory(ING_CATEGORY); B.ensureCategory(POTION_CATEGORY); }
      autoLink();
      for (const g of config.ingredients) {
        if (isBait(g.item)) continue;
        // ของที่ resource อื่นสร้างไว้แล้ว (เช่น เหยื่อตกปลา) ไม่ทับชื่อ/หมวดของเขา
        const cur = typeof B.items === "function" ? B.items().find((x) => x.id === g.item) : null;
        const img = pickIcon(cur ? cur.image : "", ourIcon("ing", g.id));
        if (cur) { if (img && typeof B.setItem === "function") B.setItem(g.item, { image: img }); continue; }
        B.registerItem(g.item, { label: g.label, icon: g.icon, image: img, category: ING_CATEGORY.id, weight: config.ingWeight, maxStack: 99,
          desc: `วัตถุดิบปรุงยา (${g.en}) · ใช้ที่โต๊ะปรุงยา กด F`, managedBy: RES });
      }
      // v1.19.0 ยาของสูตรเริ่มต้นที่ยังไม่มีรูป: ใช้รูปขวดจากเกม (แอดมินตั้งรูปเองไว้แล้ว ไม่ทับ)
      for (const r of config.recipes) {
        const D = defRecipe(r.id), mine = D && D.pic ? ourIcon("pot", D.pic) : ""; if (!mine || r.item !== D.item) continue;
        const cur = typeof B.items === "function" ? B.items().find((x) => x.id === r.item) : null;
        const img = cur ? pickIcon(cur.image, mine) : undefined;
        if (img && typeof B.setItem === "function") B.setItem(r.item, { image: img });
      }
      itemsReady = true;
    }
    syncNames();
    if (!menuReady) {
      // v1.19.0 เลิกใส่เมนู "ดื่ม" ของเราเอง (ผลซ้ำกับคำสั่งของไอเท็ม) · ลบเมนูที่ค้างจากรุ่นก่อน (กระเป๋ายังไม่ได้รี)
      if (typeof B.unregisterItemMenu === "function") B.unregisterItemMenu(RES);
      menuReady = true;
    }
    migrateLegacy(B);
  } catch (e) { warnOnce("register", `register items in ${BAG} failed: ${e && e.message}`); return false; }
  return itemsReady;
}
// v1.19.0 ชื่อ/ไอคอนของสูตรตามไอเท็มในกระเป๋า (แอดมินเปลี่ยนชื่อที่หน้ากระเป๋า หน้าปรุงยาเปลี่ยนตาม)
function syncNames() {
  const B = bag(); let L = [];
  try { L = B && typeof B.items === "function" ? B.items() : []; } catch { L = []; }
  if (!Array.isArray(L)) return;
  let changed = false;
  for (const r of config.recipes) {
    const it = L.find((x) => x && x.id === r.item); if (!it) continue;
    const label = str(it.label, 40, r.item), icon = str(it.icon, 8, r.icon);
    if (label !== r.label || icon !== r.icon) { r.label = label; r.icon = icon; changed = true; }
  }
  if (changed) save("config");
}
const hasCmdApi = (B) => !!(B && typeof B.itemCmds === "function" && typeof B.setItemCmds === "function");
/** ผลตอนดื่มของสูตรเดิม → ผลในคำสั่งคลิกขวาของกระเป๋า */
function legacyFx(e) {
  const out = [];
  if (config.anims.drink) out.push({ type: "anim", clips: [config.anims.drink], prop: "", seconds: Math.max(0.5, config.drinkSec) });
  if (e.heal) out.push({ type: "heal", amount: e.heal });
  if (e.mana) out.push({ type: "mana", amount: e.mana });
  if (e.energy) out.push({ type: "energy", amount: e.energy });
  if (e.cure) out.push({ type: "cure" });
  return out;
}
// v1.19.0 ย้ายผลตอนดื่มของสูตรเดิมไปเป็นคำสั่ง "ดื่ม" ของไอเท็ม (ครั้งเดียว) · ไอเท็มที่มีคำสั่งอยู่แล้วไม่ทับ
const migrated = []; // [ข้อความ] ดูใน /potioncheck
function migrateLegacy(B) {
  if (config.legacyDone || !config.legacy.length) return;
  if (!hasCmdApi(B)) { warnOnce("cmdapi", `${BAG} is older than 2.18.0 - old potions cannot be moved to right-click commands yet`); return; }
  for (const l of config.legacy) {
    const fx = legacyFx(l.effects);
    if (fx.length === (config.anims.drink ? 1 : 0)) continue; // สูตรเดิมไม่มีผล
    for (const id of [...new Set([`potion_${l.id}`, l.item].filter(Boolean))]) {
      const have = B.itemCmds(id, true);
      if (have === null) continue; // ไม่มีไอเท็มนี้ในกระเป๋า
      if (have.length) { migrated.push(`${id} kept (has commands)`); continue; }
      const ok = B.setItemCmds(id, [{ id: "drink", name: "ดื่ม", effects: fx, consume: 1, cooldown: 0, closeBag: true }], RES);
      migrated.push(`${id} ${ok ? "added ดื่ม" : "FAIL"}`);
    }
  }
  config.legacyDone = true;
  save("config");
  if (migrated.length) console.log(`[${RES}] moved old potion effects to ${BAG} commands: ${migrated.join(", ")}`);
}
// v1.19.0 ผลตอนใช้ไอเท็ม (คำสั่งคลิกขวาในกระเป๋า) เป็นข้อความสั้น · null = อ่านไม่ได้ (กระเป๋ารุ่นเก่า)
const FX_NAME = { anim: "", eat: "อาหาร", drink: "น้ำ", energy: "พลังงาน", heal: "เลือด", mana: "มานา", cure: "แก้พิษ", give: "ให้ไอเท็ม", money: "เงิน", random: "สุ่มรางวัล", msg: "ข้อความ", warp: "วาร์ป" };
function itemFx(itemId) {
  const B = bag();
  if (!hasCmdApi(B)) return null;
  let L = null;
  try { L = B.itemCmds(itemId, true); } catch { L = null; }
  if (!Array.isArray(L)) return [];
  return L.map((c) => {
    const parts = (Array.isArray(c.effects) ? c.effects : []).map((e) => {
      const n = FX_NAME[e.type];
      if (n === "") return "";
      if (n === undefined) return String(e.type);
      return Number.isFinite(Number(e.amount)) && ["eat", "drink", "energy", "heal", "mana", "money"].includes(e.type) ? `${n} ${e.amount > 0 ? "+" : ""}${e.amount}` : n;
    }).filter(Boolean);
    return { name: str(c.name, 20, "ใช้"), fx: parts.join(" · ") };
  });
}
const fxLine = (L) => (L ? L.filter((c) => c.fx).map((c) => (L.length > 1 ? `${c.name}: ${c.fx}` : c.fx)).join(" / ") : "");

// ---------------------------------------------------------------------
// โต๊ะปรุงยาในโลก (WorldObject ทุกคนเห็น)
// ---------------------------------------------------------------------
const hasWorldObject = () => typeof WorldObject !== "undefined" && WorldObject && typeof WorldObject.create === "function";
const objKey = (s, part) => `pkpot_${s.id}${part ? `_${part}` : ""}`;
const spawned = new Map(); // station.id -> { table: "ok" | ข้อความผิดพลาด, cauldron, rack, pipes, keys: [] }
function despawn(s) {
  const st = spawned.get(s.id); if (!st) return; spawned.delete(s.id);
  for (const k of st.keys) { try { WorldObject.destroy(k); } catch { /* ไม่มีแล้ว */ } }
  boilOff(s);
}
// ---------------- v1.2.0 เอฟเฟคหม้อ (Fx) ----------------
const fxOk = () => typeof Fx !== "undefined" && Fx && typeof Fx.create === "function";
let fxCache = null;
/** รายชื่อเอฟเฟคของเกม [{ cat, name, path }] (Fx.catalog แบบเดียวกับ Portkey_Effects / Portkey_Farm) */
function fxCatalog() {
  if (fxCache && fxCache.length) return fxCache;
  const out = [];
  try {
    const raw = fxOk() && typeof Fx.catalog === "function" ? Fx.catalog() : null;
    const push = (cat, x) => { if (!x) return; const pth = typeof x === "string" ? x : x.path || x.asset || ""; if (!isFxPath(pth)) return; out.push({ cat: String(cat || x.category || x.cat || "other").toLowerCase(), name: String((typeof x === "object" && (x.name || x.label)) || fxShort(pth)), path: pth }); };
    const walk = (cat, v) => { if (Array.isArray(v)) v.forEach((x) => (x && (x.items || x.effects) ? walk(x.category || x.name || cat, x.items || x.effects) : push(cat, x))); else if (v && typeof v === "object") { if (v.path) push(cat, v); else for (const [k, x] of Object.entries(v)) walk(k, x); } };
    walk("", raw);
  } catch (e) { warnOnce("fxcat", `Fx.catalog failed: ${e && e.message}`); }
  fxCache = out;
  return out;
}
const fxShort = (pth) => String(pth || "").split("/").pop().split(".")[0];
const fxWords = (x) => `${x.name} ${x.path}`.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z]+/);
// ชื่อที่เกี่ยวกับหม้อ / น้ำเดือด (cauldron bubble > potion boil > bubble/boil)
function fxScore(x) {
  const w = fxWords(x), has = (re) => w.some((v) => re.test(v));
  const boil = has(/^(bubble|bubbles|bubbling|boil|boiling|brew|brewing|simmer|fizz)$/), pot = has(/^(cauldron|cauldrons|potion|potions)$/);
  return boil && pot ? 4 : pot && has(/^(liquid|steam|smoke|green)$/) ? 3 : boil ? 2 : pot ? 1 : 0;
}
function fxMatches(q) {
  const list = fxCatalog();
  const words = String(q || "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5);
  if (!words.length) return list.map((x) => [x, fxScore(x)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([x]) => x).slice(0, 60);
  return list.filter((x) => { const l = `${x.name} ${x.path}`.toLowerCase(); return words.some((w) => l.includes(w)); }).slice(0, 60);
}
function autoPickFx() {
  if (!config.fx.auto || config.fx.boil) return false;
  const list = fxCatalog(); if (!list.length) return false;
  let best = null, bs = 1;
  for (const x of list) { const n = fxScore(x); if (n > bs) { bs = n; best = x; } }
  config.fx.auto = false;
  if (best) { config.fx.boil = best.path; console.log(`[${RES}] boiling effect picked: ${best.path} (change in ADMIN > Potion > Effects)`); }
  save("config");
  return !!best;
}
const hasCauldron = (s) => isGameStation(s) || (!!cauldronPath(s) && s.parts.cauldron.on);
// จุดกลางหม้อ (โต๊ะของเกมใช้กลางโต๊ะ)
const cauldronAt = (s) => partPose(s, !isGameStation(s) ? s.parts.cauldron : { ...PARTS.cauldron.def });
// v1.10.0 หม้อทุกใบของโต๊ะ: [{ i (0 = ใบแรก), path, o (ตำแหน่งเทียบโต๊ะ), bp }] · โต๊ะของเกม = ใบเดียวกลางโต๊ะ
const potPath = (x) => (x.cauldron === "custom" ? x.cauldronPath : (CAULDRONS[x.cauldron] || {}).path || "");
function potsOf(s) {
  if (isGameStation(s)) return [{ i: 0, path: "", o: { ...PARTS.cauldron.def }, bp: true }];
  const out = [];
  if (hasCauldron(s)) out.push({ i: 0, path: cauldronPath(s), o: s.parts.cauldron, bp: bpCauldron(s) });
  (s.pots || []).forEach((x, k) => { const pth = potPath(x); if (pth) out.push({ i: k + 1, path: pth, o: x, bp: x.cauldron === "custom" ? isBpPath(x.cauldronPath) : !!(CAULDRONS[x.cauldron] || {}).bp }); });
  return out;
}
const potAt = (s, i) => { const L = potsOf(s), x = L.find((y) => y.i === i) || L[0]; return partPose(s, x ? x.o : s.parts.cauldron); };
const potBoils = (x, s) => (s.boil === "on" ? true : s.boil === "off" ? false : !x.bp && !isGameStation(s));
const boilKey = (s, i) => `pkpot_${s.id}_boil${i ? i + 1 : ""}`;
const boiling = new Map(); // station.id -> { at: เวลาที่สร้าง, ok }
function makeFx(key, pth, at, scale, ttl) {
  if (!fxOk()) return "no Fx API";
  if (!isFxPath(pth)) return "no effect";
  try {
    const e = Fx.create(key, pth, { x: at.x, y: at.y, z: at.z, yaw: at.yaw || 0, scale: scale || 1, ...(ttl ? { ttl } : {}), streamRange: 15000 });
    try { if (e && at.areaId && at.areaId !== "Overland" && typeof e.setVirtualWorld === "function") e.setVirtualWorld(0, at.areaId); } catch { /* ไม่เป็นไร */ }
    return "ok";
  } catch (e) { return `failed: ${e && e.message}`; }
}
const dropFx = (key) => { try { if (fxOk() && typeof Fx.destroy === "function") Fx.destroy(key); } catch { /* หมดเวลาไปแล้ว */ } };
function boilOff(s) { if (boiling.has(s.id)) { boiling.delete(s.id); for (let i = 0; i < POTS_MAX; i++) dropFx(boilKey(s, i)); } }
function boilOn(s) {
  boilOff(s);
  if (!config.fx.boil) return;
  let r = "";
  for (const x of potsOf(s)) {
    if (isGameStation(s) || !potBoils(x, s)) continue;
    const at = partPose(s, x.o);
    const ri = makeFx(boilKey(s, x.i), config.fx.boil, { ...at, z: at.z + config.fx.boilZ, areaId: s.areaId }, config.fx.boilScale, 0);
    if (!r || ri !== "ok") r = ri;
  }
  if (r) boiling.set(s.id, { at: now(), ok: r });
}
// เอฟเฟคแวบเดียว (ตอนใส่วัตถุดิบ / ลอง) แล้วลบเอง
let fxSeq = 0;
function fxOnce(pth, at, scale, sec) {
  const key = `pkpot_fx_${++fxSeq}`;
  const r = makeFx(key, pth, at, scale, sec);
  if (r === "ok") setTimeout(() => dropFx(key), sec * 1000 + 300);
  return r;
}
const fxAtStation = (s, i) => { const at = i ? potAt(s, i) : cauldronAt(s); return { ...at, z: at.z + config.fx.boilZ, areaId: s.areaId }; };
// ชิ้นส่วนบนโต๊ะ: ตำแหน่งเทียบกับโต๊ะ (fwd = ไปทางหน้าโต๊ะ/ฝั่งคนยืน · side = ขวา · z = สูงจากพื้น)
function partPose(s, o) {
  const yr = (s.yaw * Math.PI) / 180;
  return { x: r1(s.x + Math.cos(yr) * o.fwd - Math.sin(yr) * o.side), y: r1(s.y + Math.sin(yr) * o.fwd + Math.cos(yr) * o.side), z: r1(s.z + o.z), yaw: r1(s.yaw + o.yaw), scale: o.scale };
}
function partsOf(s) {
  const out = noTable(s) ? [] : [["table", tablePath(s), { x: s.x, y: s.y, z: s.z, yaw: s.yaw, scale: 1 }, true]];
  if (!isGameStation(s)) {
    const c = cauldronPath(s);
    if (c && s.parts.cauldron.on) out.push(["cauldron", c, partPose(s, s.parts.cauldron), noTable(s)]);
    for (const k of ["rack", "pipes", "liquid"]) if (s.parts[k].on) out.push([k, PARTS[k].path, partPose(s, s.parts[k]), false]);
    (s.pots || []).forEach((x, k) => { const pth = potPath(x); if (pth) out.push([`pot${k + 2}`, pth, partPose(s, x), noTable(s)]); });
  }
  return out;
}
function spawn(s) {
  despawn(s);
  const st = { keys: [] };
  spawned.set(s.id, st);
  if (!hasWorldObject()) { st.table = "no WorldObject API"; return; }
  if (noTable(s)) st.table = "ok";
  for (const [part, model, pose, collision] of partsOf(s)) {
    const key = objKey(s, part === "table" ? "" : part);
    try {
      const w = WorldObject.create(key, model, { ...pose, collision, streamRange: 30000 });
      try { if (w && s.areaId && s.areaId !== "Overland" && typeof w.setVirtualWorld === "function") w.setVirtualWorld(s.areaId); } catch { /* ไม่เป็นไร */ }
      st.keys.push(key); st[part] = "ok";
    } catch (e) { st[part] = `create failed: ${e && e.message}`; warnOnce(`spawn:${s.id}:${part}`, `spawn station ${s.id} ${part} failed: ${e && e.message}`); }
  }
  boilOn(s);
}
const stationStatus = (s) => { const st = spawned.get(s.id); return st ? st.table || "?" : "not spawned"; };
function spawnAll() { for (const s of config.stations) spawn(s); }
// โต๊ะอยู่หน้าผู้เล่น 1.2 เมตร (ไม่ทับตัว) หันเข้าหาผู้เล่น
function stationAt(loc) {
  const yr = (loc.yaw * Math.PI) / 180;
  return { x: Math.round(loc.x + Math.cos(yr) * 120), y: Math.round(loc.y + Math.sin(yr) * 120), z: Math.round(loc.z - 90), yaw: Math.round(((loc.yaw + 180 + 540) % 360) - 180) };
}
const stationList = () => config.stations.map((s) => ({ id: s.id, name: s.name, x: s.x, y: s.y, z: s.z, r: radiusCm() }));
// ท่าที่ฝั่งผู้เล่นเล่นเอง (เข้าโต๊ะ / คนหม้อ / ออก) ส่งไปพร้อมรายชื่อโต๊ะ
const animView = () => ({ enter: config.anims.enter, loop: config.anims.loop, exit: config.anims.exit, enterMs: config.enterSec * 1000, exitMs: config.exitSec * 1000 });
function pushStations(p) { send(p, "pkpot:stations", { list: stationList(), key: fpTable().key, anims: animView() }); send(p, "pkpot:tags", tagList()); }
function pushStationsAll() { for (const p of all()) pushStations(p); }
// v1.8.0 ป้าย "กำลังปรุง" เหนือหม้อ (ทุกคนเห็น · คนปรุงออกเกมแล้วก็ยังอยู่จนกว่าจะเก็บ) · ส่ง left เป็นวินาที ให้หน้าเว็บนับถอยหลังเอง
const TAG_MAX = 4;
// หม้อของการปรุงนี้ (ใบที่ถูกลบไปแล้ว = ใบแรก)
const potOfBrew = (st, b) => { const i = Number(b.pot) || 0; return potsOf(st).some((x) => x.i === i) ? i : 0; };
// v1.10.0 ปรุงใหม่ = ใบที่ว่าง (ไม่มีหม้อของใครค้างอยู่) ใบแรกก่อน · ทุกใบไม่ว่าง = ใบที่มีน้อยที่สุด
function freePot(st) {
  const L = potsOf(st).map((x) => x.i);
  if (L.length <= 1) return 0;
  const n = new Map(L.map((i) => [i, 0]));
  for (const r of Object.values(players)) for (const b of (r && Array.isArray(r.brews) ? r.brews : [])) if (b && b.st === st.id) { const i = potOfBrew(st, b); n.set(i, (n.get(i) || 0) + 1); }
  let best = L[0];
  for (const i of L) if (n.get(i) < n.get(best)) best = i;
  return best;
}
function tagList() {
  const t = now(), by = new Map(), imgs = itemImages();
  for (const r of Object.values(players)) {
    if (!r || !Array.isArray(r.brews)) continue;
    for (const b of r.brews) {
      if (!b || !b.st) continue;
      const st = config.stations.find((x) => x.id === b.st);
      if (!st) continue;
      const x = brewOut(b);
      const key = `${st.id}#${potOfBrew(st, b)}`, L = by.get(key) || [];
      L.push({ label: x ? x.label : String(b.recipe), icon: x ? x.icon : "🧪", img: x ? imgs.get(x.item) || "" : "", who: String(r.name || ""), left: Math.max(0, Math.ceil((b.end - t) / 1000)), total: Math.max(1, Math.round((b.end - b.start) / 1000)) });
      by.set(key, L);
    }
  }
  const list = [];
  for (const [key, L] of by) {
    const [id, pi] = key.split("#"), i = Number(pi) || 0;
    const st = config.stations.find((x) => x.id === id), at = i ? potAt(st, i) : cauldronAt(st);
    L.sort((a, b) => a.left - b.left);
    list.push({ st: i ? `${id}#${i + 1}` : id, x: at.x, y: at.y, z: at.z + 70, items: L.slice(0, TAG_MAX), more: Math.max(0, L.length - TAG_MAX) });
  }
  return { list, range: TAG_RANGE };
}
const TAG_RANGE = 1500; // ซม. = 15 เมตร
function pushTagsAll() { const d = tagList(); for (const p of all()) send(p, "pkpot:tags", d); }

// ---------------------------------------------------------------------
// ปรุงยา
// ---------------------------------------------------------------------
// รูปของไอเท็มตามที่ตั้งในกระเป๋า (แอดมินเปลี่ยนรูปในกระเป๋า หน้าปรุงยาเปลี่ยนตาม)
function itemImages() {
  const B = bag(), out = new Map();
  try { if (B && typeof B.items === "function") { const base = B.imageBase || `/${BAG}/ui/`; for (const x of B.items()) if (x.image) out.set(x.id, /^([a-z][a-z0-9+.-]*:|\/)/i.test(x.image) ? x.image : base + x.image); } } catch { /* ไม่มีรูป */ }
  return out;
}
function ingView(p, r, imgs) {
  return Object.entries(r.ings).map(([id, need]) => { const g = ingById(id); return { id, label: g ? g.label : id, en: g ? g.en : id, icon: g ? g.icon : "🌿", img: g && imgs ? imgs.get(g.item) || "" : "", need, have: g ? haveOf(p, g) : 0 }; });
}
// v1.6.0 หมวดในหน้าโต๊ะปรุงยา (แท็บ): ฟื้นฟู · ต่อสู้ · พิเศษ · สูตรที่แอดมินเพิ่มเอง: มีเลือด/มานา = ฟื้นฟู ไม่งั้น พิเศษ
// v1.19.0 หมวดตั้งในหน้าแอดมิน › สูตร (สูตรใหม่ = พิเศษ)
const catOf = (r) => (["heal", "fight", "sp"].includes(r.cat) ? r.cat : "sp");
function cleanPos(v) {
  if (!(v && Number.isFinite(Number(v.x)) && Number.isFinite(Number(v.y)))) return null;
  const o = { x: Math.min(1, Math.max(0, +v.x)), y: Math.min(1, Math.max(0, +v.y)) };
  if (v.z != null && Number.isFinite(Number(v.z))) o.z = Math.min(1, Math.max(0.4, +v.z)); // v1.6.1 ขนาดหน้าต่าง
  return o;
}
// v1.19.0 ไอเท็มในกระเป๋า id -> { label, icon, desc, ... } · กระเป๋าไม่ทำงาน = null
function bagMap() { try { const B = bag(); const L = B && typeof B.items === "function" ? B.items() : null; return Array.isArray(L) ? new Map(L.filter((x) => x && x.id).map((x) => [x.id, x])) : null; } catch { return null; } }
// v1.19.0 สูตรที่ยังปรุงไม่ได้ (ผู้เล่นไม่เห็น หน้าแอดมินขึ้นเตือน) · "" = พร้อม
function recipeProblem(r, BI) {
  if (BI && !BI.has(r.item)) return "ไม่เจอไอเท็มนี้ในกระเป๋า";
  const ks = Object.keys(r.ings);
  if (!ks.length) return "ยังไม่มีวัตถุดิบ";
  for (const k of ks) { const g = ingById(k); if (!g || isBait(g.item)) return `วัตถุดิบ "${g ? g.label : k}" ยังไม่ได้ผูกไอเท็มในกระเป๋า (ADMIN › ปรุงยา › เก็บของในแมพ)`; }
  return "";
}
function uiData(p, st) {
  const R = rec(p), t = now(), imgs = itemImages(), BI = bagMap();
  return {
    station: st ? { id: st.id, name: st.name } : null, max: config.maxBrews, pos: cleanPos(R.uiPos), sfx: config.sfx,
    recipes: config.recipes.filter((r) => !r.off && !recipeProblem(r, BI)).map((r) => {
      const ings = ingView(p, r, imgs), it = BI && BI.get(r.item);
      return { id: r.id, label: r.label, en: "", icon: r.icon, img: potionImg(r.id, imgs), desc: str(it && it.desc, 120), cat: catOf(r), secs: r.secs, yield: r.yield, fx: fxLine(itemFx(r.item)), ings, can: ings.every((x) => x.have >= x.need) };
    }),
    brews: R.brews.map((b, i) => { const o = brewOut(b); return { i, recipe: b.recipe, label: o ? o.label : b.recipe, icon: o ? o.icon : "🧪", img: o ? imgs.get(o.item) || "" : "", qty: b.qty, left: Math.max(0, Math.ceil((b.end - t) / 1000)), total: Math.max(1, Math.round((b.end - b.start) / 1000)) }; }),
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
  { const why = recipeProblem(r, bagMap()); if (why) { notify(p, `ยังปรุงสูตรนี้ไม่ได้ (แจ้งแอดมิน): ${why}`, "bad"); return { ok: false, why: "setup" }; } }
  if ((busy.get(p.id) || 0) > now()) return { ok: false, why: "busy" };
  const R = rec(p);
  if (R.brews.length >= config.maxBrews) { notify(p, `ปรุงพร้อมกันได้ ${config.maxBrews} หม้อ รอให้เสร็จแล้วเก็บก่อน`, "bad"); return { ok: false, why: "full" }; }
  const need = Object.entries(r.ings).map(([id, n]) => ({ g: ingById(id), n }));
  const miss = need.filter((x) => !x.g || haveOf(p, x.g) < x.n);
  if (miss.length) { notify(p, `วัตถุดิบไม่พอ: ${miss.map((x) => (x.g ? x.g.label : "?")).join(", ")}`, "bad"); return { ok: false, why: "ings" }; }
  // หักทีละอย่าง ถ้าพลาดกลางทาง คืนของที่หักไปแล้ว
  const taken = {};
  for (const x of need) {
    if (takeIng(B, p, x.g, x.n, taken)) continue;
    for (const [it, n] of Object.entries(taken)) { try { B.give(p, it, n); } catch { /* ไม่เป็นไร */ } }
    notify(p, "หักวัตถุดิบไม่สำเร็จ ลองใหม่อีกครั้ง", "bad");
    return { ok: false, why: "take" };
  }
  const t = now(), pot = freePot(st);
  R.brews.push({ st: st.id, pot, recipe: r.id, qty: r.yield, start: t, end: t + r.secs * 1000, told: r.secs <= 0, ings: taken }); // v1.6.0 ings = ของที่หัก (คืนตอนยกเลิก)
  save("players");
  busy.set(p.id, t + config.stirSec * 1000);
  if (config.stirSec > 0 && config.anims.add) send(p, "pkpot:anim", { clips: [config.anims.add], ms: config.stirSec * 1000, back: true });
  if (config.fx.burst && hasCauldron(st)) fxOnce(config.fx.burst, fxAtStation(st, pot), config.fx.burstScale, config.fx.burstSec);
  notify(p, `${r.icon} เริ่มปรุง${r.label} · เสร็จใน ${fmtSec(r.secs)}`, "good");
  log("potionBrew", p, null, { potion: r.id });
  // v1.8.0 ปรุงสำเร็จ = ปิดหน้าการ์ดเอง (ท่าใส่วัตถุดิบเล่นต่อจนจบแล้วค่อยออกจากโต๊ะ) · ไม่สำเร็จ = หน้ายังเปิดอยู่
  openUi.delete(p.id); send(p, "pkpot:close", { brewed: true });
  pushTagsAll();
  return { ok: true };
}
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
    const r = brewOut(b); // v1.19.0 สูตรเดิม/ที่ลบไปแล้ว = ได้ไอเท็มเดิม
    if (!r) return false; // ไม่รู้จักสูตรนี้แล้ว
    const res = B.give(p, r.item, b.qty);
    if (res && res.ok === false) { full = res.msg || "กระเป๋าเต็ม"; return true; }
    got.push(`${r.icon} ${r.label} x${b.qty}`);
    questEvent(p, "brew", { id: r.item, name: r.label, n: b.qty });   // v1.11.0 ภารกิจ: ปรุงยา
    questEvent(p, "craft", { id: r.item, name: r.label, n: b.qty });  // คราฟจากหม้อปรุงยา
    R.brewed = (R.brewed || 0) + b.qty;
    R.byRecipe[b.recipe] = (R.byRecipe[b.recipe] || 0) + b.qty;
    return false;
  });
  save("players");
  if (got.length) { notify(p, `เก็บยา: ${got.join(" · ")}`, "good"); log("potionCollect", p, null, { got }); }
  if (full) notify(p, `เก็บไม่ได้บางขวด: ${full}`, "bad");
  else if (!got.length) notify(p, "ยังไม่มียาที่ปรุงเสร็จ", "bad");
  if (got.length) pushTagsAll();
  pushUi(p);
  return { ok: got.length > 0, n: got.length };
}
// v1.6.0 ยกเลิกหม้อที่ยังปรุงไม่เสร็จ: คืนวัตถุดิบที่หักไปเข้ากระเป๋า (หม้อเก่าก่อน v1.6.0 คืนตามสูตร)
function cancel(p, i) {
  const stId = openUi.get(p.id);
  if (!stId || !stationNear(p, stId)) { notify(p, "อยู่ไกลโต๊ะปรุงยาเกินไป", "bad"); return { ok: false }; }
  const B = bag();
  if (!B) { notify(p, "ระบบกระเป๋าไม่ทำงาน", "bad"); return { ok: false }; }
  const R = rec(p), b = R.brews[Number(i)];
  if (!b) { pushUi(p); return { ok: false }; }
  if (b.end <= now()) { notify(p, "หม้อนี้ปรุงเสร็จแล้ว กดเก็บยาได้เลย", "bad"); pushUi(p); return { ok: false }; }
  const r = recipeById(b.recipe), o = brewOut(b);
  let back = b.ings && typeof b.ings === "object" ? b.ings : null;
  if (!back && r) back = Object.fromEntries(Object.entries(r.ings).map(([id, n]) => { const g = ingById(id); return [g ? g.item : "", n]; }).filter((x) => x[0]));
  R.brews.splice(Number(i), 1);
  save("players");
  const fail = [];
  for (const [item, n] of Object.entries(back || {})) { let res = null; try { res = B.give(p, item, n); } catch { res = { ok: false }; } if (res && res.ok === false) fail.push(item); }
  notify(p, `ยกเลิก${o ? o.label : "หม้อ"}แล้ว${fail.length ? " · คืนวัตถุดิบไม่ได้บางอย่าง (กระเป๋าเต็ม)" : " · คืนวัตถุดิบเข้ากระเป๋า"}`, fail.length ? "bad" : "good");
  log("potionCancel", p, null, { potion: b.recipe, fail });
  pushTagsAll();
  pushUi(p);
  return { ok: true };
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
      const x = brewOut(b);
      notify(p, `${x ? x.icon : "🧪"} ${x ? x.label : "ยา"}ปรุงเสร็จแล้ว ไปเก็บที่โต๊ะปรุงยา (กด ${fpTable().key.toUpperCase()})`, "good");
      if (openUi.has(p.id)) pushUi(p);
    }
    // เดินออกห่างโต๊ะ = ปิดหน้าปรุงยา (เวลานับถอยหลังหน้าเว็บนับเอง ไม่ต้องส่งซ้ำทุกรอบ)
    if (openUi.has(p.id) && !stationNear(p, openUi.get(p.id))) { openUi.delete(p.id); send(p, "pkpot:close", {}); }
  }
  // v1.2.0 เอฟเฟคน้ำเดือดที่เล่นครั้งเดียวแล้วจบ: สร้างใหม่ทุก repeatSec วินาที
  if (config.fx.repeatSec > 0 && config.fx.boil) for (const s of config.stations) { const b = boiling.get(s.id); if (!b || t - b.at >= config.fx.repeatSec * 1000) boilOn(s); }
  if (config.fx.auto && !config.fx.boil && autoPickFx()) for (const s of config.stations) boilOn(s);
  if (t - lastTags >= 30000) { lastTags = t; pushTagsAll(); } // v1.8.0 ซิงก์เวลาป้ายทุก 30 วิ
  forageTick(t);
  if (dirty.size) saveAllNow();
}
let lastTags = 0;

// ---------------------------------------------------------------------
// v1.14.0 เก็บวัตถุดิบในแมพ (จุดเดิมของเกม ผ่าน LootSpots) · เปิดแค่บางจุด · เก็บแล้วของย้ายไปจุดอื่นทันที ยืนเฝ้าที่เดิมไม่ได้
// ---------------------------------------------------------------------
const FG_BATCH = 200, FG_HOLD_MS = 1500, FG_TOPUP_MS = 30000, FG_MIN_REST_MS = 10 * 60000;
const FG_LEFT_MS = 10 * 60000, FG_ASK_M = [120, 80, 50], FG_ASK_MS = 10000;
const forageOk = () => typeof LootSpots !== "undefined" && !!LootSpots && typeof LootSpots.setEnabled === "function" && typeof World !== "undefined" && !!World && typeof World.setLootPolicy === "function";
const lootOk = () => typeof Lootables !== "undefined" && !!Lootables && typeof Lootables.place === "function";
// spots: id -> จุด · open: จุดที่เปิดอยู่ (ตัวกลางของกอ) · taken: id -> เวลาที่ถูกเก็บล่าสุด · queue: id -> เปิด/ปิด ที่รอส่งให้เกม
// v1.15.0 cl: id จุดกลาง -> กอ { n อันที่ต้องวางเพิ่ม, ex: lootId -> ตำแหน่ง, done วางครบแล้ว, center ตัวกลางยังอยู่, first เวลาที่เริ่มถูกเก็บ } · extra: lootId -> { cid, n }
const FG = { ready: false, spots: new Map(), byKind: new Map(), open: new Set(), taken: new Map(), queue: new Map(), cl: new Map(), extra: new Map(), dying: new Set(), visit: new Map(), qTimer: null, after: null, shuffledAt: 0, topAt: 0, picked: 0 };
const forageKind = (k) => FORAGE_KINDS.find((x) => x.k === k) || null;
const forageItem = (K) => (ingById(K.ing) || DEFAULT_INGS.find((g) => g.id === K.ing)).item;
const forageLabel = (K) => (ingById(K.ing) || DEFAULT_INGS.find((g) => g.id === K.ing)).label;
const forageLinked = (k) => !isBait(forageItem(forageKind(k)));
const forageTarget = (k) => { if (!forageLinked(k)) return 0; const n = (FG.byKind.get(k) || []).length, pct = config.forage.kinds[k].pct; return pct > 0 && n ? Math.max(1, Math.round((n * pct) / 100)) : 0; };
const forageOpen = (k) => (FG.byKind.get(k) || []).filter((s) => FG.open.has(s.id));
const flat = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// ส่งเปิด/ปิดจุดเป็นชุด (ทั้งแมพมีหลายพันจุด ทำรวดเดียวเซิร์ฟสะดุด)
function forageFlush() {
  FG.qTimer = null;
  let n = 0;
  for (const [id, on] of FG.queue) {
    if (n++ >= FG_BATCH) break;
    FG.queue.delete(id);
    try { LootSpots.setEnabled(id, on); } catch (e) { warnOnce("fgset", `LootSpots.setEnabled failed: ${e && e.message}`); }
  }
  if (FG.queue.size) { FG.qTimer = setTimeout(forageFlush, 100); return; }
  if (FG.after) { const fn = FG.after; FG.after = null; fn(); }
}
function forageKick() { if (!FG.qTimer) forageFlush(); }
const rint = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
function lootRemove(lid) { FG.dying.delete(lid); try { Lootables.remove(lid); } catch { /* ไม่มีแล้ว */ } }
function clusterDrop(id) { const c = FG.cl.get(id); if (!c) return; for (const lid of c.ex.keys()) { FG.extra.delete(lid); lootRemove(lid); } FG.cl.delete(id); }
function forageSet(id, on) {
  clusterDrop(id);
  if (on) {
    const c = config.forage.kinds[FG.spots.get(id).kind], n = rint(c.cmin, c.cmax) - 1;
    FG.open.add(id); FG.cl.set(id, { n, ex: new Map(), done: n <= 0 || !lootOk(), center: true, first: 0, asks: 0, askAt: 0, pid: null, pts: null });
  } else FG.open.delete(id);
  FG.queue.set(id, on);
}
/** สุ่มจุดใหม่ n จุดของชนิด k · from = จุดที่เพิ่งถูกเก็บ · avoid = จุดที่เพิ่งปิด (เลี่ยงก่อน ถ้าไม่พอค่อยใช้) */
function foragePick(k, n, { from = null, avoid = null } = {}) {
  if (n <= 0) return [];
  const F = config.forage, t = now(), ps = all().map(posOf).filter(Boolean);
  const base = (FG.byKind.get(k) || []).filter((s) => !FG.open.has(s.id) && !(from && s.id === from.id) && !ps.some((a) => flat(a, s) < F.playerM * 100));
  const rested = (s, ms) => !FG.taken.has(s.id) || t - FG.taken.get(s.id) >= ms;
  const away = (s) => !from || flat(s, from) >= F.awayM * 100;
  const restMs = F.restHours * 3600000, minMs = Math.min(restMs, FG_MIN_REST_MS);
  // จุดไม่พอ = ผ่อนเงื่อนไขทีละขั้น แต่จุดที่เพิ่งถูกเก็บไม่ถึง 10 นาทีไม่ใช้เด็ดขาด
  const tiers = [(s) => rested(s, restMs) && away(s) && !(avoid && avoid.has(s.id)), (s) => rested(s, restMs) && away(s), (s) => rested(s, minMs) && away(s), (s) => rested(s, minMs)];
  const out = [], used = new Set(), opened = forageOpen(k), gap = config.forage.kinds[k].rad * 200;
  tiers.forEach((ok, i) => {
    if (out.length >= n) return;
    const L = base.filter((s) => !used.has(s.id) && ok(s));
    while (out.length < n && L.length) {
      const s = L.splice(Math.floor(Math.random() * L.length), 1)[0];
      if (i < tiers.length - 1 && [...opened, ...out].some((o) => flat(o, s) < gap)) continue; // กอไม่ซ้อนกัน
      used.add(s.id); out.push(s);
    }
  });
  return out;
}
/** ให้จำนวนจุดที่เปิดเท่ากับที่ตั้งไว้ · shuffle = ย้ายทุกจุดที่ไม่มีคนอยู่ใกล้ */
function forageFill(shuffle) {
  const F = config.forage, ps = all().map(posOf).filter(Boolean);
  for (const { k } of FORAGE_KINDS) {
    const target = forageTarget(k), avoid = new Set();
    const free = forageOpen(k).filter((s) => !ps.some((a) => flat(a, s) < F.playerM * 100));
    if (shuffle) for (const s of free) { forageSet(s.id, false); avoid.add(s.id); }
    else { let over = forageOpen(k).length - target; for (const s of (target ? free : forageOpen(k))) { if (over-- <= 0) break; forageSet(s.id, false); } }
    for (const s of foragePick(k, target - forageOpen(k).length, { avoid })) forageSet(s.id, true);
  }
  FG.topAt = now();
  if (shuffle) FG.shuffledAt = now();
  forageKick();
}
function forageYield() {
  for (const { k } of FORAGE_KINDS) { const c = config.forage.kinds[k]; try { LootSpots.setYield([c.min, c.max], k); } catch (e) { warnOnce("fgyield", `LootSpots.setYield failed: ${e && e.message}`); } }
}
function foragePolicy(v) { try { if (World.setLootPolicy({ foragables: v }) === false) warnOnce("fgpol", `World.setLootPolicy(${v}) was refused`); } catch (e) { warnOnce("fgpol", `World.setLootPolicy failed: ${e && e.message}`); } }
function forageClear() { for (const id of [...FG.cl.keys()]) clusterDrop(id); for (const lid of [...FG.dying]) lootRemove(lid); FG.open.clear(); FG.extra.clear(); }
function forageStart() {
  FG.ready = false; FG.after = null; FG.queue.clear(); forageClear(); FG.spots.clear(); FG.byKind.clear();
  if (!config.forage.on || !forageOk()) return false;
  try {
    for (const s of LootSpots.getAll() || []) {
      if (!s || !forageKind(s.kind)) continue;
      const o = { id: String(s.id), kind: s.kind, x: +s.x, y: +s.y, z: +s.z };
      FG.spots.set(o.id, o);
      if (!FG.byKind.has(o.kind)) FG.byKind.set(o.kind, []);
      FG.byKind.get(o.kind).push(o);
    }
    if (!FG.spots.size) { warnOnce("fgnone", "LootSpots has no foragable spots"); return false; }
    if (typeof LootSpots.setMode === "function") LootSpots.setMode("shared");
    LootSpots.setRespawnSeconds(604800, "foragables"); // เราย้ายจุดเอง ไม่ให้เกมเติมที่เดิม
  } catch (e) { warnOnce("fgstart", `LootSpots failed: ${e && e.message}`); return false; }
  forageYield();
  for (const id of FG.spots.keys()) FG.queue.set(id, false);
  FG.ready = true;
  // ตั้งจุดให้ครบก่อน แล้วค่อยให้เซิร์ฟคุมของในแมพ (ไม่งั้นทุกจุดโผล่พร้อมกันชั่วครู่)
  FG.after = () => foragePolicy("server");
  forageFill(true);
  return true;
}
function forageStop() {
  if (FG.qTimer) { clearTimeout(FG.qTimer); FG.qTimer = null; }
  FG.ready = false; FG.after = null; FG.queue.clear(); forageClear();
  if (forageOk()) foragePolicy("native");
}
function forageGive(p, K, n) {
  const B = bag();
  if (!B) { notify(p, "ระบบกระเป๋าไม่ทำงาน เก็บของไม่ได้ (แจ้งแอดมิน)", "bad"); return false; }
  registerItems();
  const res = B.give(p, forageItem(K), n);
  if (res === false || (res && res.ok === false)) { notify(p, `เก็บ${forageLabel(K)}ไม่ได้: ${(res && res.msg) || "กระเป๋าเต็ม"} · ของยังอยู่ที่เดิม`, "bad"); return false; }
  notify(p, `+ ${forageLabel(K)} ×${n}`, "good");
  return true;
}
// ให้ของเข้ากระเป๋า Portkey_Bag · คืนจำนวนที่ได้ หรือ 0 ถ้าเก็บไม่ได้
function foragePick1(p, K, items) {
  const L = Array.isArray(items) ? items : [], n = Math.max(1, L.reduce((a, x) => a + (Number(x && x.count) || 0), 0));
  // เกมใส่ของในช่องเก็บของของเกมให้ด้วย เอาออก ให้เหลือชิ้นเดียวในกระเป๋า Portkey_Bag
  for (const x of L) if (x && x.itemId) { try { p.inventory.remove(x.itemId, Number(x.count) || 1, {}, (e) => { if (e) warnOnce("fginv", `inventory.remove ${x.itemId} failed: ${e.message || e.code || e}`); }); } catch (e) { warnOnce("fginv", `inventory.remove failed: ${e && e.message}`); } }
  if (withRetry("forage", p, () => forageGive(p, K, n)) !== true) return 0;
  FG.picked += 1;
  log("potionForage", p, null, { item: forageItem(K), n });
  return n;
}
// กอนี้หมดแล้ว (หรือเหลือค้างนานเกิน) = ย้ายทั้งกอไปจุดใหม่
function forageMove(s) {
  FG.taken.set(s.id, now());
  clusterDrop(s.id); FG.open.delete(s.id);
  for (const x of foragePick(s.kind, forageTarget(s.kind) - forageOpen(s.kind).length, { from: s })) forageSet(x.id, true);
  forageKick();
}
function forageTaken(p, spotId, items) {
  const s = FG.ready ? FG.spots.get(String(spotId)) : null;
  if (!s || !p) return;
  if (!foragePick1(p, forageKind(s.kind), items)) {
    // เก็บไม่ได้ = เติมของคืนที่จุดเดิม
    setTimeout(() => { if (FG.open.has(s.id)) { try { LootSpots.reset(s.id); } catch (e) { warnOnce("fgreset", `LootSpots.reset failed: ${e && e.message}`); } } }, FG_HOLD_MS);
    return;
  }
  const c = FG.cl.get(s.id);
  if (c) { c.center = false; c.done = true; c.first = c.first || now(); if (!c.ex.size) forageMove(s); }
  // รอท่าเก็บของจบก่อนค่อยเอาจุดออก
  setTimeout(() => { const y = FG.cl.get(s.id); if (FG.ready && !(y && y.center)) { FG.queue.set(s.id, false); forageKick(); } }, FG_HOLD_MS);
}
// v1.15.0 เก็บอันที่วางเพิ่มในกอ
function forageExtra(p, lid, items) {
  const e = FG.ready ? FG.extra.get(lid) : null, c = e && FG.cl.get(e.cid), s = e && FG.spots.get(e.cid);
  if (!c || !s || !p) return;
  const K = forageKind(s.kind);
  if (!foragePick1(p, K, items)) {
    setTimeout(() => { if (FG.extra.has(lid)) { try { Lootables.setItems(lid, [{ itemId: K.native, count: e.n }]); } catch (x) { warnOnce("fgreset", `Lootables.setItems failed: ${x && x.message}`); } } }, FG_HOLD_MS);
    return;
  }
  FG.extra.delete(lid); c.ex.delete(lid); c.first = c.first || now();
  FG.dying.add(lid); setTimeout(() => { if (FG.dying.has(lid)) lootRemove(lid); }, FG_HOLD_MS);
  if (!c.center && !c.ex.size) forageMove(s);
}
Events.on("lootSpotTaken", (p, spotId, items) => { if (config.forage.on) forageTaken(p, spotId, items); });
Events.on("lootableTaken", (p, lid, items) => { if (config.forage.on) forageExtra(p, lid, items); });
// วางอันอื่นรอบตัวกลาง: เซิร์ฟไม่รู้ความสูงพื้น ให้เครื่องของผู้เล่นที่เดินเข้าใกล้วัดให้ แล้วเซิร์ฟตรวจซ้ำก่อนวาง
const worldOf = (p) => { try { return Number(p.virtualWorld) || 0; } catch { return 0; } };
function forageAsk(t) {
  const wait = [...FG.cl].filter(([, c]) => !c.done && t - c.askAt >= FG_ASK_MS);
  if (!wait.length) return;
  for (const p of all()) {
    const at = posOf(p); if (!at || worldOf(p)) continue;
    let n = 0;
    for (const [id, c] of wait) {
      const s = FG.spots.get(id);
      if (c.done || t - c.askAt < FG_ASK_MS || flat(at, s) > (FG_ASK_M[c.asks] || 0) * 100) continue;
      const K = config.forage.kinds[s.kind], rad = K.rad * 100, gap = Math.min(500, rad / 2);
      c.pts = Array.from({ length: c.n * 5 }, () => { const r = Math.sqrt(gap * gap + Math.random() * (rad * rad - gap * gap)), a = Math.random() * Math.PI * 2; return [Math.round(s.x + Math.cos(a) * r), Math.round(s.y + Math.sin(a) * r)]; });
      c.asks += 1; c.askAt = t; c.pid = p.id;
      send(p, "pkpot:fgask", { id, x: s.x, y: s.y, z: s.z, wet: s.kind === "LeechForagable", pts: c.pts });
      if (++n >= 3) break;
    }
  }
}
function foragePlace(p, d) {
  const id = String(d.id || ""), c = FG.ready ? FG.cl.get(id) : null, s = FG.spots.get(id);
  if (!c || !s || c.done || !c.pts || c.pid !== p.id || !Array.isArray(d.z)) return;
  const pts = c.pts, K = forageKind(s.kind), kc = config.forage.kinds[s.kind], gap = Math.min(500, (kc.rad * 100) / 2), put = [{ x: s.x, y: s.y }];
  c.pts = null;
  // ตัวกลางลอยเหนือพื้นเท่าไหร่ (เช่น แมลงบนพุ่มไม้) อันอื่นลอยเท่ากัน
  const off = typeof d.c === "number" && Math.abs(s.z - d.c) <= 200 ? s.z - d.c : 0;
  for (let i = 0; i < pts.length && c.ex.size < c.n; i++) {
    const z = d.z[i], q = { x: pts[i][0], y: pts[i][1] };
    if (typeof z !== "number" || !Number.isFinite(z) || Math.abs(z - (s.z - off)) > Math.max(200, flat(q, s) * 0.5) || put.some((o) => flat(o, q) < gap)) continue;
    const n = rint(kc.min, kc.max);
    let lid = 0;
    try { lid = Lootables.place("foragable", q.x, q.y, Math.round(z + off), rint(0, 359), { items: [{ itemId: K.native, count: n }], mode: "shared" }); } catch (e) { warnOnce("fgplace", `Lootables.place failed: ${e && e.message}`); }
    if (!lid) { if (!c.ex.size) warnOnce("fgplace0", `Lootables.place returned 0 for ${s.kind}`); continue; }
    put.push(q); c.ex.set(lid, { x: q.x, y: q.y, z: z + off }); FG.extra.set(lid, { cid: id, n });
  }
  if (c.ex.size || c.asks >= FG_ASK_M.length) c.done = true;
}
Events.onClient("pkpot:fgpts", (p, raw) => { foragePlace(p, parse(raw)); });
function forageTick(t) {
  // เปิดเซิร์ฟแล้วรายชื่อจุดของเกมยังไม่มา = ลองใหม่ทุก 30 วิ
  if (!FG.ready) { if (config.forage.on && forageOk() && t - FG.topAt >= FG_TOPUP_MS) { FG.topAt = t; forageStart(); } return; }
  if (t - FG.shuffledAt >= config.forage.shuffleMin * 60000) forageFill(true);
  else if (t - FG.topAt >= FG_TOPUP_MS) {
    const ps = all().map(posOf).filter(Boolean);
    for (const [id, c] of [...FG.cl]) { const s = FG.spots.get(id); if (c.first && t - c.first >= FG_LEFT_MS && !ps.some((a) => flat(a, s) < config.forage.playerM * 100)) forageMove(s); }
    forageFill(false);
  }
  forageAsk(t);
}
// v1.15.0 พิมพ์ซ้ำ = ไปกอถัดไปที่ยังไม่ได้ไป (ใกล้สุดก่อน) ครบทุกกอแล้วเริ่มใหม่ · คืน { n, total } หรือ { error }
function forageGo(p, k) {
  const at = posOf(p); if (!at) return err("อ่านตำแหน่งคุณไม่ได้");
  const L = forageOpen(k); if (!L.length) return err("ชนิดนี้ยังไม่มีจุดที่เปิดอยู่");
  let V = FG.visit.get(p.id);
  if (!V || V.k !== k) FG.visit.set(p.id, (V = { k, seen: new Set() }));
  let left = L.filter((s) => !V.seen.has(s.id));
  if (!left.length) { const last = V.last; V.seen.clear(); left = L.filter((s) => s.id !== last); if (!left.length) left = L; }
  const s = left.reduce((a, x) => (flat(at, x) < flat(at, a) ? x : a));
  V.seen.add(s.id); V.last = s.id;
  const c = FG.cl.get(s.id), r = teleportTo(p, c && !c.center && c.ex.size ? [...c.ex.values()][0] : s);
  return typeof r === "string" ? { n: L.filter((x) => V.seen.has(x.id)).length, total: L.length } : r;
}
const forageView = (imgs) => ({
  api: forageOk(), ready: FG.ready, on: config.forage.on, picked: FG.picked, ...Object.fromEntries(Object.keys(FORAGE_LIM).map((k) => [k, config.forage[k]])),
  next: FG.ready ? Math.max(0, Math.ceil((FG.shuffledAt + config.forage.shuffleMin * 60000 - now()) / 60000)) : 0,
  kinds: FORAGE_KINDS.map((K) => ({ k: K.k, label: forageLabel(K), img: imgs.get(forageItem(K)) || "", total: (FG.byKind.get(K.k) || []).length, open: FG.ready ? forageOpen(K.k).length : 0, item: forageItem(K), linked: forageLinked(K.k), ...config.forage.kinds[K.k] })),
});
const tickTimer = setInterval(() => { try { tick(); } catch (e) { warnOnce("tick", `tick failed: ${e && e.message}`); } }, TICK_MS);

// v1.23.0 📍 จุดเล่นเสียง: แอดมินเลือกเสียงจากคลังเสียง (Portkey_Effects 3.7.0+) แทนเสียงเดิมได้
const SND_SLOTS = [{ k: "brew", name: "ต้มยา (หยด)", def: `/${RES}/ui/sfx/drip.mp3` }, { k: "collect", name: "เก็บยา (กริ๊ง + ประกาย)", def: `/${RES}/ui/sfx/chime.mp3` }];
let sndMap = {}, sndJ = "{}";
function sndSlots() {
  let e = null; try { e = Exports.get("Portkey_Effects", "api"); } catch { e = null; } if (!e || typeof e.soundSlots !== "function") return;
  let m = {}; try { m = e.soundSlots(RES, SND_SLOTS) || {}; } catch { return; }
  const j = JSON.stringify(m); if (j === sndJ) return;
  sndJ = j; sndMap = m; for (const p of all()) send(p, "pkpot:snds", sndMap);
}
setInterval(sndSlots, 5000); setTimeout(sndSlots, 1500);
Events.onClient("pkpot:hello", (p) => { pushStations(p); send(p, "pkpot:snds", sndMap); });
Events.onClient("pkpot:open", (p, raw) => { const d = parse(raw); withRetry("open", p, () => open(p, String(d.id || ""))); });
Events.onClient("pkpot:brew", (p, raw) => { const d = parse(raw); const r = withRetry("brew", p, () => brew(p, d.recipe)); if (!r || !r.ok) withRetry("ui", p, () => pushUi(p)); });
Events.onClient("pkpot:collect", (p) => { withRetry("collect", p, () => collect(p)); });
Events.onClient("pkpot:close", (p) => { openUi.delete(p.id); });
Events.onClient("pkpot:cancel", (p, raw) => { const d = parse(raw); withRetry("cancel", p, () => cancel(p, d.i)); });
// v1.6.0 ตำแหน่งหน้าต่างโต๊ะปรุงยา (ผูกกับตัวละคร)
Events.onClient("pkpot:pos", (p, raw) => { const d = parse(raw); const v = d.reset ? null : cleanPos(d); if (!d.reset && !v) return; const R = rec(p); if (JSON.stringify(R.uiPos || null) === JSON.stringify(v)) return; if (v) R.uiPos = v; else delete R.uiPos; save("players"); });
Events.on("playerDisconnect", (p) => { if (p) { openUi.delete(p.id); busy.delete(p.id); FG.visit.delete(p.id); animSearch.delete(p.id); fxSearch.delete(p.id); modelSearch.delete(p.id); } });

// ---------------------------------------------------------------------
// คำสั่งแชท (ภาษาอังกฤษ: แชทเกมไม่มีฟอนต์ไทย)
// ---------------------------------------------------------------------
function checkLines(p) {
  const B = bag(), R = rec(p), at = posOf(p), t = now();
  let nearest = null;
  if (at) for (const s of config.stations) { const d = dist(at, s); if (!nearest || d < nearest.d) nearest = { s, d }; }
  const out = [`Portkey_Potion v${VERSION} - character: ${nameOf(p)}`];
  out.push(`Bag (Portkey_Bag): ${B ? `OK v${B.version || "?"}` : "FAIL - Portkey_Bag not running"} - items: ${itemsReady ? "OK" : "FAIL"}, item commands API: ${hasCmdApi(B) ? "OK" : "FAIL - Portkey_Bag older than 2.18.0 (run update-all, restart Portkey_Bag)"}`);
  { let ok = false; try { ok = fs.existsSync(path.join(findResDir(), "ui", "img", "station_frame.webp")); } catch { ok = false; } out.push(`Station card: ${ok ? "OK new frame (drag header to move, Esc close, F brew)" : "FAIL - ui/img/station_frame.webp missing (run update-all)"}`); }
  { let n = 0; try { n = ["drip", "chime", "sparkle"].filter((f) => fs.existsSync(path.join(findResDir(), "ui", "sfx", `${f}.mp3`))).length; } catch { n = 0; } out.push(`Sounds: ${config.sfx.on ? `on ${config.sfx.vol}%` : "off"} · files ${n}/3${n < 3 ? " (run update-all)" : ""}`); }
  out.push(`Cauldrons: ${config.stations.reduce((n, s) => n + potsOf(s).length, 0)} on ${config.stations.length} station(s) (max ${POTS_MAX} per station)`);
  { const T = tagList(); out.push(`Brewing tags: ${T.list.reduce((n, x) => n + x.items.length + x.more, 0)} pots over ${T.list.length} station(s) - seen within ${T.range / 100} m by everyone`); }
  { const I = installIcons(); out.push(`Icons: ${I.ok ? `OK ${I.ok} game pictures in ${BAG}/ui/img/items` : "FAIL"}${I.failed ? ` - ${I.failed} failed` : ""}${I.why ? ` (${I.why})` : ""}`); }
  out.push(`Admin (sixski-admin): ${host() ? "OK" : "FAIL - not running"} - you can place stations: ${can(p, "potionAdmin") ? "YES" : "NO"}`);
  out.push(`Stations: ${config.stations.length} - ${hasWorldObject() ? "WorldObject OK" : "FAIL - no WorldObject API"}${nearest ? ` - nearest "${nearest.s.name}" ${Math.round(nearest.d / 100)}m, ${nearest.s.model}${!isGameStation(nearest.s) ? ` + ${nearest.s.cauldron}` : ""} (${Object.entries(spawned.get(nearest.s.id) || {}).filter(([k]) => k !== "keys").map(([k, v]) => `${k} ${v}`).join(", ") || "not spawned"})` : ""} - here: ${stationNear(p) ? "YES" : "NO"}`);
  out.push(`FX: ${fxOk() ? `OK (${fxCatalog().length} in game)` : "FAIL - no Fx API"} - boiling ${config.fx.boil ? fxShort(config.fx.boil) : "off"}${config.fx.boil && nearest ? ` (${(boiling.get(nearest.s.id) || {}).ok || "not shown"})` : ""} - burst ${config.fx.burst ? fxShort(config.fx.burst) : "off"}`);
  out.push(`Anims: ${Object.keys(ANIM_SLOTS).map((k) => `${k} ${config.anims[k] ? config.anims[k].split("/").pop().split(".")[0] : "off"}`).join(", ")} - admin page: ${pageDone ? "OK" : "FAIL"}`);
  out.push(`Recipes: ${config.recipes.length} (${config.recipes.filter((r) => r.off).length} off) - brewing ${R.brews.length}/${config.maxBrews}${R.brews.length ? ": " + R.brews.map((b) => `${(brewOut(b) || {}).item || b.recipe} ${b.end > t ? `${Math.ceil((b.end - t) / 1000)}s left` : "ready"}`).join(", ") : ""}`);
  { // v1.19.0 สูตร = ไอเท็มที่ได้ ← วัตถุดิบ (id ไอเท็มในกระเป๋า)
    const BI = bagMap();
    for (const r of config.recipes) {
      const why = recipeProblem(r, BI), fx = itemFx(r.item);
      out.push(`- ${r.item} = ${Object.entries(r.ings).map(([k, n]) => { const g = ingById(k); return `${g ? g.item : k} x${n}`; }).join(" + ") || "(no ingredients)"} - ${r.secs}s, ${r.yield} bottle(s)${r.off ? " - OFF" : ""}${why ? ` - FAIL ${BI && !BI.has(r.item) ? "item not in bag" : !Object.keys(r.ings).length ? "no ingredients" : "ingredient has no bag item"}` : ""}${fx && !fx.some((c) => c.fx) ? " - WARN item has no use effect (ADMIN > Bag)" : ""}`);
    }
  }
  out.push(`Forage: ${!config.forage.on ? "off" : !forageOk() ? "FAIL - this ArcaneMP has no LootSpots (update the server)" : !FG.ready ? "FAIL - no spots found" : `OK ${FORAGE_KINDS.map((K) => `${K.ing} ${forageOpen(K.k).length}/${(FG.byKind.get(K.k) || []).length}`).join(", ")} - picked ${FG.picked}, placed around ${FG.extra.size}`}`);
  { const U = config.ingredients.filter((g) => isBait(g.item)); if (U.length) out.push(`Ingredients without a bag item: ${U.map((g) => g.en).join(", ")} - pick them in ADMIN > Potion > Forage`); }
  if (config.legacy.length) out.push(`Old potions (before v1.19.0): ${config.legacy.length} - moved to bag commands: ${config.legacyDone ? `done${migrated.length ? ` (${migrated.join(", ")})` : ""}` : "waiting for Portkey_Bag 2.18.0"}`);
  out.push(`Brewed total: ${R.brewed || 0} - drink effects come from each item's right-click commands (ADMIN > Bag)`);
  return out;
}
function stationAdd(p, args) {
  if (!can(p, "potionAdmin")) return say(p, NO_PERM);
  const loc = locOf(p);
  if (!loc) return say(p, "Cannot read your position.");
  let n = config.stations.length + 1;
  while (config.stations.some((s) => s.id === `st${n}`)) n++;
  const name = (args || []).join(" ").trim().slice(0, 30) || `Station ${n}`;
  const s = cleanStation({ id: `st${n}`, name, ...stationAt(loc), areaId: loc.areaId || "Overland" }, n - 1, config);
  config.stations.push(s);
  save("config"); saveAllNow();
  spawn(s); pushStationsAll();
  log("potionStationAdd", p, null, s);
  say(p, `Added potion station "${s.name}" in front of you (${stationStatus(s)}). Total ${config.stations.length}. Walk to it and press ${fpTable().key.toUpperCase()}.`);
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
  // v1.9.0 /potionpot [ชื่อ]  วางหม้ออย่างเดียว (ไม่มีโต๊ะ) ตรงหน้า
  potionpot: (p, args) => {
    if (!can(p, "potionAdmin")) return say(p, NO_PERM);
    const before = config.stations.length;
    stationAdd(p, args);
    const s = config.stations[config.stations.length - 1];
    if (config.stations.length === before || !s) return;
    editStation(p, s, { model: "none" });
    say(p, `"${s.name}" is cauldron only (no table). Move it: /potionmove · turn: /potionrotate`);
  },
  // v1.9.0 /potionmove หน้า|หลัง|ซ้าย|ขวา|สูง|ต่ำ <ซม.>  ขยับโต๊ะที่ใกล้ที่สุด (หม้อและของบนโต๊ะตามไปด้วย)
  potionmove: (p, args) => {
    if (!can(p, "potionAdmin")) return say(p, NO_PERM);
    const s = nearestStation(p), a = (args || []).map((x) => String(x).toLowerCase());
    if (!s) return say(p, "No potion station within 10m.");
    const DIR = { "หน้า": ["fwd", 1], fwd: ["fwd", 1], front: ["fwd", 1], "หลัง": ["fwd", -1], back: ["fwd", -1], "ขวา": ["side", 1], right: ["side", 1], "ซ้าย": ["side", -1], left: ["side", -1], "สูง": ["z", 1], "ขึ้น": ["z", 1], up: ["z", 1], "ต่ำ": ["z", -1], "ลง": ["z", -1], down: ["z", -1] };
    const dir = DIR[a[0]], n = Number(a[1]);
    if (!dir || !Number.isFinite(n) || !n) return say(p, `Use /potionmove หน้า|หลัง|ซ้าย|ขวา|สูง|ต่ำ <cm> (max ${MOVE_MAX}) e.g. /potionmove หน้า 10 · "${s.name}" at ${s.x}, ${s.y}, ${s.z} yaw ${s.yaw}`);
    const r = editStation(p, s, { move: { [dir[0]]: dir[1] * n } });
    say(p, typeof r === "string" ? `"${s.name}" moved ${a[0]} ${Math.min(Math.abs(n), MOVE_MAX)} cm -> ${s.x}, ${s.y}, ${s.z} yaw ${s.yaw}` : r.error);
  },
  // v1.9.0 /potionrotate <องศา> | me   หมุนโต๊ะที่ใกล้ที่สุด · me = หันหน้าโต๊ะเข้าหาฉัน
  potionrotate: (p, args) => {
    if (!can(p, "potionAdmin")) return say(p, NO_PERM);
    const s = nearestStation(p), a = String((args || [])[0] || "").toLowerCase();
    if (!s) return say(p, "No potion station within 10m.");
    const me = a === "me" || a === "ฉัน", n = Number(a);
    if (!me && (!Number.isFinite(n) || !n)) return say(p, `Use /potionrotate <degrees> (e.g. 15, -90) or /potionrotate me · "${s.name}" yaw ${s.yaw}`);
    const r = editStation(p, s, me ? { faceMe: true } : { turn: n });
    say(p, typeof r === "string" ? `"${s.name}" yaw ${s.yaw}°` : r.error);
  },
  potionstations: (p) => {
    if (!config.stations.length) return say(p, "No potion stations yet. Admin: stand where you want it and type /potionstation");
    const at = posOf(p);
    for (const s of config.stations) say(p, `${s.name}: ${s.x}, ${s.y}, ${s.z} ${s.model} (${stationStatus(s)})${at ? ` - ${Math.round(dist(at, s) / 100)}m away` : ""}`);
  },
  potionmodel: (p, args) => {
    if (!can(p, "potionAdmin")) return say(p, NO_PERM);
    const m = String((args || [])[0] || "").toLowerCase();
    if (!MODELS[m] || m === "custom") return say(p, `Model now: ${config.model}. Use /potionmodel ${Object.keys(MODELS).filter((k) => k !== "custom").join(" | ")} (game = game station, game menu pops up too). Pick per table in ADMIN > Potion.`);
    config.model = m; for (const s of config.stations) s.model = m;
    save("config"); saveAllNow(); spawnAll(); refreshPage();
    say(p, `Model set to ${m}: ${MODELS[m].en}. ${config.stations.length} stations re-placed.`);
  },
  // /potioncauldron copper|brass|gold|none  เปลี่ยนหม้อของโต๊ะที่ใกล้ที่สุด
  potioncauldron: (p, args) => {
    if (!can(p, "potionAdmin")) return say(p, NO_PERM);
    const s = nearestStation(p), k = String((args || [])[0] || "").toLowerCase();
    if (!s) return say(p, "No potion station within 10m.");
    if (!CAULDRONS[k] || k === "custom") return say(p, `"${s.name}" cauldron: ${s.cauldron}. Use /potioncauldron ${Object.keys(CAULDRONS).filter((x) => x !== "custom").join(" | ")}`);
    const r = editStation(p, s, { cauldron: k });
    say(p, typeof r === "string" ? `"${s.name}": cauldron ${k}${isGameStation(s) ? " (not shown on the game station: /potionmodel table)" : ""}` : r.error);
  },
  // /potionpart cauldron z 5 · /potionpart cauldron2 side 5  ขยับชิ้นส่วนของโต๊ะที่ใกล้ที่สุด (fwd / side / z ซม. · yaw องศา) · /potionpart rack on|off
  potionpart: (p, args) => {
    if (!can(p, "potionAdmin")) return say(p, NO_PERM);
    const s = nearestStation(p), a = (args || []).map((x) => String(x).toLowerCase());
    if (!s) return say(p, "No potion station within 10m.");
    const pm = /^(?:cauldron|pot)([2-4])$/.exec(a[0] || ""), part = PARTS[a[0]] ? a[0] : pm && s.pots[Number(pm[1]) - 2] ? `pot${pm[1]}` : "";
    if (!part) return say(p, `Use /potionpart cauldron|cauldron2..${POTS_MAX}|rack|pipes fwd|side|z|yaw <number>  or  /potionpart rack on|off${s.pots.length ? "" : " (add cauldrons in ADMIN > Potion)"}`);
    const o = pm ? s.pots[Number(pm[1]) - 2] : s.parts[part];
    if (a[1] === "on" || a[1] === "off") editStation(p, s, { part, on: a[1] === "on" });
    else if (PART_LIM[a[1]] !== undefined && Number.isFinite(Number(a[2]))) editStation(p, s, { part, nudge: { [a[1]]: Number(a[2]) } });
    else if (a[1] !== undefined) return say(p, "Use /potionpart cauldron|rack|pipes fwd|side|z|yaw <number>  or  /potionpart rack on|off");
    say(p, `"${s.name}" ${part}: ${o.on ? "on" : "off"} - fwd ${o.fwd}, side ${o.side}, z ${o.z}, yaw ${o.yaw}`);
  },
  // v1.2.0 /potionfx           ลองเอฟเฟคตัวถัดไป (ชื่อเกี่ยวกับหม้อ/น้ำเดือด) ตรงหม้อที่ใกล้ที่สุด
  //        /potionfx 3         ลองตัวที่ 3 · /potionfx find steam  ค้นคำอื่น
  //        /potionfx use 3     ตั้งตัวที่ 3 เป็นน้ำเดือด · /potionfx burst 3  ตั้งเป็นตอนใส่วัตถุดิบ · /potionfx off [burst]
  potionfx: (p, args) => {
    if (!can(p, "potionAdmin")) return say(p, NO_PERM);
    if (!fxOk()) return say(p, "No Fx API on this server (effects need a newer ArcaneMP).");
    const a = (args || []).map(String), st = nearestStation(p, 3000);
    const S = fxSearch.get(p.id) || { q: "", list: fxMatches("").map((x) => x.path) };
    if (a[0] === "find") { const q = a.slice(1).join(" "); S.q = q; S.list = fxMatches(q).map((x) => x.path); S.i = 0; fxSearch.set(p.id, S); return say(p, `${S.list.length} effects match "${q}". Type /potionfx to try them one by one.`); }
    if (a[0] === "off") { const r = ADMIN.fxSet(p, { slot: a[1] === "burst" ? "burst" : "boil", off: true }); return say(p, typeof r === "string" ? `${a[1] === "burst" ? "Burst" : "Boiling"} effect off.` : r.error); }
    if (a[0] === "use" || a[0] === "burst") {
      const n = Math.trunc(Number(a[1]));
      if (!(n >= 1 && n <= S.list.length)) return say(p, `Number must be 1-${S.list.length}.`);
      const r = ADMIN.fxSet(p, { slot: a[0] === "burst" ? "burst" : "boil", path: S.list[n - 1] });
      return say(p, typeof r === "string" ? `Saved #${n} ${fxShort(S.list[n - 1])} as ${a[0] === "burst" ? "add-ingredient burst" : "boiling effect"}.` : r.error);
    }
    if (!S.list.length) return say(p, `No effect name has cauldron/bubble/boil/potion (${fxCatalog().length} effects in game). Try /potionfx find steam`);
    if (!st) return say(p, "Stand near a potion station (within 30m) first.");
    const n = a[0] && Number(a[0]) >= 1 ? Math.min(S.list.length, Math.trunc(Number(a[0]))) : ((S.i || 0) % S.list.length) + 1;
    S.i = n; fxSearch.set(p.id, S);
    const r = fxOnce(S.list[n - 1], fxAtStation(st), config.fx.boilScale, 5);
    say(p, `#${n}/${S.list.length} ${fxShort(S.list[n - 1])} - ${r === "ok" ? `shown at "${st.name}" cauldron for 5s` : `NOT shown: ${r}`}`);
    say(p, `Like it? /potionfx use ${n} (boiling) or /potionfx burst ${n} (when adding ingredients)`);
  },
  // v1.14.0 /potionforage [shuffle | go lacewing|horklump|leech|toadstool|ashwinder]  จุดเก็บของในแมพ
  potionforage: (p, args) => {
    if (!can(p, "potionAdmin")) return say(p, NO_PERM);
    const a = (args || []).map((x) => String(x).toLowerCase());
    if (!FG.ready) return say(p, config.forage.on ? "Forage is not running: this ArcaneMP has no LootSpots or no spots (see /potioncheck)." : "Forage is off. Turn it on in ADMIN > Potion.");
    if (a[0] === "shuffle") { forageFill(true); return say(p, "All forage spots moved."); }
    if (a[0] === "go") {
      const K = FORAGE_KINDS.find((x) => x.ing === a[1]);
      if (!K) return say(p, `Use /potionforage go ${FORAGE_KINDS.map((x) => x.ing).join("|")}`);
      const r = forageGo(p, K.k);
      return say(p, r.error ? (forageLinked(K.k) ? `No open ${K.ing} spot.` : `${K.ing}: pick its bag item first in ADMIN > Potion > Forage.`) : `${K.ing} ${r.n}/${r.total} - type again for the next one.`);
    }
    for (const K of FORAGE_KINDS) say(p, `${K.ing}: ${forageOpen(K.k).length} clusters open of ${(FG.byKind.get(K.k) || []).length} spots, item ${forageLinked(K.k) ? forageItem(K) : "NOT SET"}`);
    say(p, "Use /potionforage go <name> or /potionforage shuffle");
  },
  // แอดมิน: ให้วัตถุดิบทุกอย่างกับตัวเอง ไว้ลองปรุง
  potionkit: (p, args) => {
    if (!can(p, "potionAdmin")) return say(p, NO_PERM);
    const B = bag();
    if (!B) return say(p, "Portkey_Bag not running.");
    registerItems();
    const n = int((args || [])[0], 1, 99, 5);
    let ok = 0;
    const L = config.ingredients.filter((g) => !isBait(g.item));
    for (const g of L) { const r = B.give(p, g.item, n); if (!r || r.ok !== false) ok++; }
    log("potionKit", p, null, { n });
    say(p, `Gave ${n} of ${ok}/${L.length} ingredients.${ok < L.length ? " Some did not fit (bag full or stack limit)." : ""}`);
  },
  // แอดมิน: ยาที่ตัวเองกำลังปรุงเสร็จทันที (ไว้เทส)
  potiondone: (p) => {
    if (!can(p, "potionAdmin")) return say(p, NO_PERM);
    const R = rec(p), t = now();
    for (const b of R.brews) b.end = Math.min(b.end, t);
    pushTagsAll();
    save("players");
    say(p, `${R.brews.length} brews finished. Go to a station and collect.`);
  },
};
Events.on("chatCommand", (player, message, command, args) => {
  const fn = COMMANDS[String(command || "").toLowerCase()];
  if (!fn) return;
  const a = Array.isArray(args) && args.length ? args.map(String) : String(message || "").trim().split(/\s+/).slice(1);
  try { fn(player, a); }
  catch (e) {
    // v1.1.0 Portkey_Bag / sixski-admin เพิ่ง restart: ลืมตัวเก่าแล้วลองใหม่ 1 ครั้ง
    if (isStale(e)) { forgetBag(); forgetHost(); try { registerItems(); fn(player, a); return; } catch (e2) { e = e2; } }
    console.error(`[${RES}] /${command} failed: ${e && e.message}`); say(player, `/${command} failed: ${e && e.message}`);
  }
});

// ---------------------------------------------------------------------
// v1.1.0 หน้า 🧪 ปรุงยา ในเมนู ADMIN (sixski-admin v1.9.1+): โต๊ะ · หม้อ · ท่าทาง
// ---------------------------------------------------------------------
const err = (m) => ({ error: m });
const mOf = (p, o) => { const at = posOf(p); return at ? Math.round(dist(at, o) / 10) / 10 : null; };
function nearestStation(p, maxCm = 1000) {
  const at = posOf(p); if (!at) return null;
  let best = null, bd = maxCm;
  for (const s of config.stations) { const d = dist(at, s); if (d < bd) { bd = d; best = s; } }
  return best;
}
// รายชื่อท่าจากไฟล์เกม (gamedata/anims.tsv ของ Portkey_Bag หรือ Portkey_Emote อ่านครั้งเดียว)
let animList = null;
function gameAnims() {
  if (animList) return animList;
  animList = [];
  for (const res of ["Portkey_Bag", "Portkey_Emote"]) {
    const file = path.join(RES_DIR, "..", res, "gamedata", "anims.tsv");
    try {
      if (!fs.existsSync(file)) continue;
      for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) { if (!line || line[0] === "#") continue; const t = line.split("\t"); const pth = t[t.length - 1]; if (isGamePath(pth)) animList.push(pth); }
      if (animList.length) break;
    } catch (e) { warnOnce("anims", `read ${res}/gamedata/anims.tsv failed: ${e.message}`); }
  }
  return animList;
}
const animName = (pth) => String(pth || "").split("/").pop().split(".")[0];
function searchAnims(q) {
  const words = String(q || "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5);
  if (!words.length) return [];
  const out = [];
  for (const pth of gameAnims()) { const l = pth.toLowerCase(); if (words.every((w) => l.includes(w))) { out.push(pth); if (out.length >= 60) break; } }
  return out;
}
const animSearch = new Map(); // player.id -> { q, list }
// v1.3.0 รายชื่อโมเดลของเกม (catalog ของ Portkey_Props อ่านครั้งเดียว) ใช้ค้นโต๊ะ/หม้อเอง · เฉพาะ SM_ (โมเดลเปล่า ไม่มีหน้าของเกม)
let propList = null;
function propCatalog() {
  if (propList) return propList;
  const out = [];
  const dir = path.join(RES_DIR, "..", "Portkey_Props", "ui", "catalog");
  try {
    if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) {
      if (!/^c_.*\.js$/.test(f)) continue;
      try {
        const txt = fs.readFileSync(path.join(dir, f), "utf8"), i = txt.indexOf("= {");
        if (i < 0) continue;
        const j = JSON.parse(txt.slice(i + 2).trim().replace(/;\s*$/, ""));
        const dirs = Array.isArray(j.dirs) ? j.dirs : [];
        const walk = (v) => {
          if (!Array.isArray(v)) { if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (k !== "dirs") walk(x); return; }
          if (v.length >= 2 && Number.isInteger(v[0]) && typeof v[1] === "string") { const n = v[1]; if (/^(SM|BP)_/.test(n) && dirs[v[0]]) { const pth = `/Game/${dirs[v[0]]}/${n}.${n}${n.startsWith("BP_") ? "_C" : ""}`; if (isGamePath(pth)) out.push(pth); } return; }
          for (const x of v) walk(x);
        };
        walk(j);
      } catch (e) { warnOnce(`props:${f}`, `read Portkey_Props catalog ${f} failed: ${e.message}`); }
    }
  } catch (e) { warnOnce("props", `read Portkey_Props catalog failed: ${e.message}`); }
  propList = [...new Set(out)];
  return propList;
}
const propName = (pth) => String(pth || "").split("/").pop().split(".")[0];
function searchProps(q) {
  const words = String(q || "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5);
  if (!words.length) return [];
  const out = [];
  for (const pth of propCatalog()) { const l = propName(pth).toLowerCase(); if (words.every((w) => l.includes(w))) { out.push(pth); if (out.length >= 60) break; } }
  return out;
}
const modelSearch = new Map(); // player.id -> { q, list }
const fxSearch = new Map();   // player.id -> { q, list: [path] }
function pageState(p) {
  const S = animSearch.get(p.id) || { q: "", list: [] };
  return {
    bag: !!bag(), objApi: hasWorldObject(), key: fpTable().key.toUpperCase(), maxBrews: config.maxBrews,
    stations: config.stations.map((s) => ({ id: s.id, name: s.name, model: s.model, noTable: noTable(s), pose: { x: s.x, y: s.y, z: s.z, yaw: s.yaw }, cauldron: s.cauldron, game: isGameStation(s), bpCauldron: bpCauldron(s), boil: s.boil, boilOn: ownBoil(s) && hasCauldron(s), modelName: s.model === "custom" ? propName(s.modelPath) : "", cauldronName: s.cauldron === "custom" ? propName(s.cauldronPath) : "", parts: clone(s.parts), pots: s.pots.map((x, k) => ({ n: k + 2, cauldron: x.cauldron, name: x.cauldron === "custom" ? propName(x.cauldronPath) : "", fwd: x.fwd, side: x.side, z: x.z, yaw: x.yaw, on: true })), potsMax: POTS_MAX, d: mOf(p, s), status: Object.fromEntries(Object.entries(spawned.get(s.id) || {}).filter(([k]) => k !== "keys")) })),
    models: Object.entries(MODELS).map(([k, v]) => [k, v.label, v.group]), cauldrons: Object.entries(CAULDRONS).map(([k, v]) => [k, v.label, v.group]),
    msearch: (() => { const M = modelSearch.get(p.id) || { q: "", list: [] }; return { q: M.q, list: M.list.map((x) => [x, propName(x)]), total: propCatalog().length }; })(), parts: Object.entries(PARTS).map(([k, v]) => [k, v.label]),
    anims: Object.entries(ANIM_SLOTS).map(([k, v]) => ({ k, label: v.label, path: config.anims[k], name: config.anims[k] ? animName(config.anims[k]) : "", isDef: config.anims[k] === v.def })),
    sfx: clone(config.sfx),
    ...(() => { const imgs = itemImages(), L = bagItems();
      return { forage: forageView(imgs), recipes: (() => { const BI = bagMap(); return config.recipes.map((r) => recipeView(r, imgs, BI)); })(), cmdApi: hasCmdApi(bag()), ingMax: ING_MAX,
        bagCats: bagCats().map((c) => [String(c.id), str(c.label, 30, c.id), str(c.icon, 8, "")]),
        bagItems: L.map((x) => [x.id, str(x.label, 40, x.id), str(x.icon, 8, ""), imgs.get(x.id) || "", String(x.category || "other")]) }; })(),
    secs: { enterSec: config.enterSec, stirSec: config.stirSec, exitSec: config.exitSec, drinkSec: config.drinkSec },
    search: { q: S.q, list: S.list.map((x) => [x, animName(x)]), total: gameAnims().length },
    fx: (() => {
      const F = config.fx, FS = fxSearch.get(p.id) || { q: "", list: fxMatches("").map((x) => x.path) }, nameOf = (pth) => { const x = fxCatalog().find((y) => y.path === pth); return x ? x.name : fxShort(pth); };
      return { on: fxOk(), total: fxCatalog().length, boil: F.boil, boilName: F.boil ? nameOf(F.boil) : "", burst: F.burst, burstName: F.burst ? nameOf(F.burst) : "",
        boilZ: F.boilZ, boilScale: F.boilScale, repeatSec: F.repeatSec, burstScale: F.burstScale, burstSec: F.burstSec,
        q: FS.q, list: FS.list.map((pth) => [pth, nameOf(pth)]), near: (() => { const n = nearestStation(p, 3000); return n ? n.name : ""; })() };
    })(),
  };
}
const afterStations = () => { save("config"); saveAllNow(); pushStationsAll(); };
const MOVE_MAX = 500; // ซม. ต่อครั้ง
const normYaw = (v) => r1(((((r1(v) % 360) + 540) % 360) - 180));
// เปลี่ยนเป็น/จาก "ไม่มีโต๊ะ": หม้อลงพื้น (สูง 0) · กลับมามีโต๊ะ หม้อขึ้นบนโต๊ะ (สูงเริ่มต้น) · แตะเฉพาะค่าที่ยังเป็นค่าเริ่มต้น
function fitNoTable(s, was) {
  const now = noTable(s), c = s.parts.cauldron, def = PARTS.cauldron.def.z;
  if (now && !was) { if (c.z === def) c.z = 0; c.on = true; if (s.cauldron === "none") s.cauldron = "copper"; s.parts.rack.on = false; s.parts.pipes.on = false; }
  if (!now && was && c.z === 0) c.z = def;
  for (const x of s.pots || []) { if (now && !was && x.z === def) x.z = 0; if (!now && was && x.z === 0) x.z = def; }
}
function editStation(p, s, d) {
  let respawn = false;
  if (d.name !== undefined) { const n = String(d.name).trim().slice(0, 30); if (!n) return err("ชื่อว่างไม่ได้"); s.name = n; }
  if (d.model !== undefined) { if (!MODELS[d.model] || (d.model === "custom" && !s.modelPath)) return err("ไม่มีแบบโต๊ะนี้"); const was = noTable(s); s.model = String(d.model); fitNoTable(s, was); respawn = true; }
  if (d.cauldron !== undefined) { if (!CAULDRONS[d.cauldron] || (d.cauldron === "custom" && !s.cauldronPath)) return err("ไม่มีหม้อแบบนี้"); s.cauldron = String(d.cauldron); if (d.cauldron !== "none") s.parts.cauldron.on = true; respawn = true; }
  if (d.boil !== undefined) { if (!["on", "off", "auto"].includes(d.boil)) return err("ค่าน้ำเดือดไม่ถูก"); s.boil = d.boil; respawn = true; }
  // v1.3.0 โมเดลที่ค้นเอง (จากรายชื่อพร็อพของเกม)
  if (d.modelPath !== undefined) { if (!isGamePath(d.modelPath)) return err("path โมเดลต้องขึ้นต้นด้วย /Game/"); s.model = "custom"; s.modelPath = String(d.modelPath); respawn = true; }
  if (d.cauldronPath !== undefined) { if (!isGamePath(d.cauldronPath)) return err("path โมเดลต้องขึ้นต้นด้วย /Game/"); s.cauldron = "custom"; s.cauldronPath = String(d.cauldronPath); s.parts.cauldron.on = true; respawn = true; }
  // v1.10.0 หม้อเพิ่ม: addPot · delPot (2–4) · pot (2–4) + cauldron/cauldronPath · part "pot2".."pot4" = ขยับใบนั้น
  if (d.addPot) {
    if (isGameStation(s)) return err("โต๊ะของเกมเพิ่มหม้อไม่ได้ · เลือกโต๊ะแบบอื่นก่อน");
    if (s.pots.length >= POTS_MAX - 1) return err(`มีหม้อครบ ${POTS_MAX} ใบแล้ว`);
    const m = s.parts.cauldron, k = s.pots.length + 1;
    s.pots.push(cleanPot({ cauldron: s.cauldron !== "none" ? s.cauldron : "copper", cauldronPath: s.cauldronPath, fwd: m.fwd, side: m.side + (k % 2 ? 45 : -45) * Math.ceil(k / 2), z: m.z, yaw: 0, scale: m.scale }));
    respawn = true;
  }
  if (d.delPot !== undefined) {
    const k = Number(d.delPot) - 2; if (!s.pots[k]) return err("ไม่มีหม้อใบนี้");
    s.pots.splice(k, 1); respawn = true;
    // ยาที่ปรุงในใบที่ลบ ย้ายไปใบแรก · ใบหลังจากนั้นเลื่อนเลขตาม (ป้ายอยู่เหนือหม้อใบเดิม)
    for (const r of Object.values(players)) for (const b of (r && Array.isArray(r.brews) ? r.brews : [])) if (b && b.st === s.id && b.pot) { if (b.pot === k + 1) b.pot = 0; else if (b.pot > k + 1) b.pot -= 1; }
    save("players");
  }
  if (d.pot !== undefined && (d.cauldron !== undefined || d.cauldronPath !== undefined)) {
    const x = s.pots[Number(d.pot) - 2];
    if (!x) return err("ไม่มีหม้อใบนี้");
    if (d.cauldronPath !== undefined) { if (!isGamePath(d.cauldronPath)) return err("path โมเดลต้องขึ้นต้นด้วย /Game/"); x.cauldron = "custom"; x.cauldronPath = String(d.cauldronPath); }
    else { if (!CAULDRONS[d.cauldron] || d.cauldron === "none" || (d.cauldron === "custom" && !x.cauldronPath)) return err("ไม่มีหม้อแบบนี้ (ลบหม้อใช้ 🗑)"); x.cauldron = String(d.cauldron); }
    afterStations(); spawn(s);
    log("potionStationEdit", p, null, { id: s.id, ...d });
    return `บันทึก "${s.name}" หม้อ ${d.pot}`;
  }
  const potPart = /^pot[2-4]$/.test(String(d.part || "")) && s.pots[Number(String(d.part)[3]) - 2] ? String(d.part) : "";
  const part = PARTS[d.part] ? d.part : potPart;
  if (part) {
    const o = potPart ? s.pots[Number(part[3]) - 2] : s.parts[part];
    if (d.on !== undefined) { o.on = !!d.on; respawn = true; }
    if (d.nudge && typeof d.nudge === "object") for (const k of Object.keys(PART_LIM)) if (Number.isFinite(Number(d.nudge[k]))) {
      let v = o[k] + Number(d.nudge[k]);
      if (k === "yaw") { v = r1((((r1(v) % 360) + 540) % 360) - 180); } else v = r1(num(v, -PART_LIM[k], PART_LIM[k], o[k]));
      o[k] = v; respawn = true;
    }
    if (d.reset) { if (potPart) { const m = PARTS.cauldron.def, k = Number(part[3]) - 1; Object.assign(o, { fwd: s.parts.cauldron.fwd, side: s.parts.cauldron.side + (k % 2 ? 45 : -45) * Math.ceil(k / 2), z: s.parts.cauldron.z, yaw: m.yaw, scale: m.scale }); } else s.parts[part] = cleanPart(part, null); respawn = true; }
  }
  if (d.moveHere) { const loc = locOf(p); if (!loc) return err("อ่านตำแหน่งคุณไม่ได้"); Object.assign(s, stationAt(loc), { areaId: loc.areaId || "Overland" }); respawn = true; }
  // v1.9.0 ขยับ/หมุนทั้งโต๊ะ (หม้อ ชั้นวาง ท่อ น้ำเดือด ป้าย ตามไปด้วย) · fwd = ไปทางหน้าโต๊ะ (ฝั่งคนยืนปรุง) · side = ขวา
  if (d.move && typeof d.move === "object") {
    const f = num(d.move.fwd, -MOVE_MAX, MOVE_MAX, 0), sd = num(d.move.side, -MOVE_MAX, MOVE_MAX, 0), z = num(d.move.z, -MOVE_MAX, MOVE_MAX, 0), yr = (s.yaw * Math.PI) / 180;
    s.x = r1(s.x + Math.cos(yr) * f - Math.sin(yr) * sd); s.y = r1(s.y + Math.sin(yr) * f + Math.cos(yr) * sd); s.z = r1(s.z + z);
    respawn = true;
  }
  if (d.turn !== undefined && Number.isFinite(Number(d.turn))) { s.yaw = normYaw(s.yaw + num(d.turn, -360, 360, 0)); respawn = true; }
  if (d.faceMe) { const loc = locOf(p); if (!loc) return err("อ่านตำแหน่งคุณไม่ได้"); s.yaw = normYaw(Math.atan2(loc.y - s.y, loc.x - s.x) * 180 / Math.PI); respawn = true; }
  afterStations();
  if (respawn || d.respawn) spawn(s);
  log("potionStationEdit", p, null, { id: s.id, ...d });
  return `บันทึก "${s.name}"`;
}
function teleportTo(p, o) { try { p.teleport(o.x, o.y, o.z + 100, { snapToGround: true }); return "วาร์ปแล้ว"; } catch (e) { return err(`วาร์ปไม่ได้: ${e && e.message}`); } }
// v1.13.0 แท็บ 📜 สูตร: แก้วัตถุดิบ/จำนวน/เวลา/ขวด/ผล/เปิดปิด · วัตถุดิบเลือกจากไอเท็มในกระเป๋า
const RECIPE_MAX = 60; // v1.19.0
const ING_MAX = 4; // ชนิดต่อสูตร (การ์ดในหน้าโต๊ะปรุงยามีที่พอ 4 แถว)
const defRecipe = (id) => DEFAULT_RECIPES.find((r) => r.id === id) || null;
const BAIT_CAT = "fishbait"; // หมวดเหยื่อของ Portkey_Fishing
function bagItems() { try { const B = bag(); const L = B && typeof B.items === "function" ? B.items() : []; return Array.isArray(L) ? L.filter((x) => x && ID_RX.test(String(x.id || "")) && !isBait(x.id) && x.category !== BAIT_CAT) : []; } catch { return []; } }
// v1.13.1 หมวดของกระเป๋า (ช่องเลือกไอเท็มแบบ DD แยกหมวด เหมือนหน้าฟาร์ม)
function bagCats() { try { const B = bag(); const L = B && typeof B.categories === "function" ? B.categories() : []; return Array.isArray(L) ? L.filter((c) => c && c.id) : []; } catch { return []; } }
// v1.15.0 ผูกวัตถุดิบ g กับไอเท็มในกระเป๋า · ทุกสูตรและของที่เก็บในแมพเปลี่ยนตาม · คืนข้อความถ้าผูกไม่ได้
function linkIng(g, itemId) {
  const it = bagItems().find((x) => x.id === itemId);
  if (!it) return "ไม่เจอไอเท็มนี้ในกระเป๋า (เหยื่อตกปลาใช้ปรุงยาไม่ได้)";
  const pot = recipeOfItem(itemId); if (pot) return `ไอเท็มนี้เป็นตัวยา "${pot.label}" อยู่แล้ว`;
  const other = config.ingredients.find((x) => x !== g && x.item === itemId);
  if (other) {
    if (DEFAULT_INGS.some((x) => x.id === other.id)) return `ไอเท็มนี้ใช้เป็น "${other.label}" อยู่แล้ว`;
    // แอดมินเคยใส่ไอเท็มนี้ในสูตรเอง = รวมเป็นวัตถุดิบเดียวกัน
    for (const r of config.recipes) {
      const n = r.ings[other.id]; if (!n) continue;
      const out = {};
      for (const [k, v] of Object.entries(r.ings)) { const id = k === other.id ? g.id : k; out[id] = Math.min(99, (out[id] || 0) + v); }
      r.ings = out;
    }
    config.ingredients.splice(config.ingredients.indexOf(other), 1);
  }
  g.item = itemId; g.label = str(it.label, 40, g.label);
  return "";
}
// v1.19.0 ไอเท็มนี้เป็นยาของสูตร r ได้ไหม (r = null ตอนสร้างสูตรใหม่) · คืนข้อความถ้าไม่ได้
function potionItemProblem(r, itemId) {
  if (!itemId) return "เลือกไอเท็มก่อน";
  if (!bagItems().some((x) => x.id === itemId)) return "ไม่เจอไอเท็มนี้ในกระเป๋า (เหยื่อตกปลาใช้เป็นยาไม่ได้)";
  const other = recipeOfItem(itemId);
  if (other && other !== r) return `ไอเท็มนี้ใช้เป็น "${other.label}" อยู่แล้ว (1 ไอเท็มต่อ 1 สูตร)`;
  // ingredients มีทั้งของเดิมและที่แอดมินเคยใส่ไว้ (อาจไม่ได้ใช้แล้ว) · นับเฉพาะวัตถุดิบเดิมกับที่อยู่ในสูตรตอนนี้
  const g = config.ingredients.find((x) => itemsOfIng(x).includes(itemId) && (DEFAULT_INGS.some((d) => d.id === x.id) || config.recipes.some((y) => y.ings[x.id])));
  if (g) return `ไอเท็มนี้ใช้เป็นวัตถุดิบ "${g.label}" อยู่แล้ว`;
  return "";
}
// วัตถุดิบที่ยังชี้ไปที่เหยื่อตกปลา: หาไอเท็มชื่อเดียวกันในกระเป๋าให้เอง (หมวดวัตถุดิบปรุงยาก่อน) · เจอไม่แน่ชัด = ให้แอดมินเลือก
function autoLink() {
  const norm = (v) => String(v || "").toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
  let changed = false;
  for (const g of config.ingredients.filter((x) => isBait(x.item))) {
    const names = [norm(g.label), norm(g.en)].filter(Boolean);
    const L = bagItems().filter((x) => names.includes(norm(x.label))), A = L.filter((x) => x.category === ING_CATEGORY.id);
    const it = A.length === 1 ? A[0] : L.length === 1 ? L[0] : null;
    if (it && !linkIng(g, it.id)) changed = true;
  }
  if (changed) { save("config"); if (FG.ready) forageFill(false); }
}
// ไอเท็มในกระเป๋า → วัตถุดิบของเรา (มีแล้วใช้ตัวเดิม · ยังไม่มีสร้างใหม่ผูกกับไอเท็มนั้น)
function ingForItem(itemId) {
  if (isBait(itemId)) return null;
  const have = config.ingredients.find((g) => g.item === itemId);
  if (have) return have;
  const it = bagItems().find((x) => x.id === itemId);
  if (!it) return null;
  let id = itemId, n = 1;
  while (ingById(id)) id = `${itemId.slice(0, 36)}_${++n}`;
  const g = { id, label: str(it.label, 40, itemId), en: str(it.label, 40, itemId), icon: str(it.icon, 8, "🌿"), item: itemId };
  config.ingredients.push(g);
  return g;
}
const ingsText = (ings) => Object.entries(ings || {}).map(([k, n]) => { const g = ingById(k) || DEFAULT_INGS.find((x) => x.id === k); return `${g ? g.label : k} ×${n}`; }).join(" · ");
const sameRecipe = (r, D) => JSON.stringify([r.item, r.secs, r.yield, r.ings, !!r.off, catOf(r)]) === JSON.stringify([D.item, D.secs, D.yield, D.ings, false, D.cat]);
const ALT_FROM = (it) => (it.startsWith("herb_") ? "จากฟาร์ม" : it.startsWith("dun_") ? "จากดันเจียน" : "");
function altNames(g) { const L = ING_ALT[g.item] ? bagItems() : []; return (ING_ALT[g.item] || []).map((it) => { const x = L.find((y) => y.id === it); return `${x ? str(x.label, 40, it) : g.label} ${ALT_FROM(it)}`.trim(); }); }
function recipeView(r, imgs, BI) {
  const D = defRecipe(r.id), fx = itemFx(r.item);
  return { id: r.id, item: r.item, label: r.label, icon: r.icon, img: potionImg(r.id, imgs), off: !!r.off, secs: r.secs, yield: r.yield, cat: catOf(r),
    gone: !!(BI && !BI.has(r.item)), problem: recipeProblem(r, BI), cmds: fx, noFx: !!(fx && !fx.some((c) => c.fx)),
    ings: Object.entries(r.ings).map(([k, n]) => { const g = ingById(k); return { id: k, n, label: g ? g.label : k, icon: g ? g.icon : "🌿", item: g ? g.item : "", alt: g ? altNames(g) : [], bait: g ? isBait(g.item) : false, img: g ? imgs.get(g.item) || "" : "" }; }),
    def: D ? { ings: ingsText(D.ings), secs: D.secs, yield: D.yield } : null, changed: D ? !sameRecipe(r, D) : false };
}
function afterRecipes() { save("config"); saveAllNow(); itemsReady = false; registerItems(); for (const p of all()) pushUi(p); }
const ADMIN = {
  stationAdd(p, d) {
    const loc = locOf(p);
    if (!loc) return err("อ่านตำแหน่งคุณไม่ได้");
    let n = config.stations.length + 1;
    while (config.stations.some((s) => s.id === `st${n}`)) n++;
    const s = cleanStation({ id: `st${n}`, name: String(d.name || "").trim().slice(0, 30) || `โต๊ะปรุงยา ${n}`, ...stationAt(loc), areaId: loc.areaId || "Overland" }, n - 1, config);
    config.stations.push(s);
    afterStations(); spawn(s);
    log("potionStationAdd", p, null, s);
    return `วางโต๊ะ "${s.name}" ตรงหน้าแล้ว`;
  },
  stationEdit(p, d) { const s = config.stations.find((x) => x.id === d.id); return s ? editStation(p, s, d) : err("ไม่พบโต๊ะนี้"); },
  stationDel(p, d) {
    const i = config.stations.findIndex((x) => x.id === d.id);
    if (i < 0) return err("ไม่พบโต๊ะนี้");
    const [gone] = config.stations.splice(i, 1);
    despawn(gone);
    for (const [pid, sid] of openUi) if (sid === gone.id) { openUi.delete(pid); const pl = all().find((x) => x.id === pid); if (pl) send(pl, "pkpot:close", {}); }
    afterStations();
    log("potionStationDel", p, null, { id: gone.id, name: gone.name });
    return `ลบ "${gone.name}" แล้ว`;
  },
  stationGo(p, d) { const s = config.stations.find((x) => x.id === d.id); if (!s) return err("ไม่พบโต๊ะนี้"); const yr = (s.yaw * Math.PI) / 180; return teleportTo(p, { x: s.x + Math.cos(yr) * 150, y: s.y + Math.sin(yr) * 150, z: s.z }); },
  // ท่าทาง: ตั้ง / ปิด / ค่าเริ่มต้น / ลองบนตัวเอง / ค้นจากไฟล์เกม
  animSet(p, d) {
    const k = ANIM_SLOTS[d.slot] ? d.slot : "";
    if (!k) return err("ไม่มีจังหวะนี้");
    const v = d.reset ? ANIM_SLOTS[k].def : d.off ? "" : String(d.path || "");
    if (v && !isGamePath(v)) return err("path ท่าต้องขึ้นต้นด้วย /Game/");
    config.anims[k] = v;
    save("config"); saveAllNow(); pushStationsAll();
    log("potionAnim", p, null, { slot: k, path: v });
    return v ? `${ANIM_SLOTS[k].label}: ${animName(v)}` : `ปิดท่า${ANIM_SLOTS[k].label}`;
  },
  animTry(p, d) {
    const v = d.slot && ANIM_SLOTS[d.slot] ? config.anims[d.slot] : String(d.path || "");
    if (!isGamePath(v)) return err("ยังไม่ได้ตั้งท่านี้");
    send(p, "pkpot:anim", { clips: [v], ms: num(d.secs, 0.5, 15, 3) * 1000 });
    return `▶ ${animName(v)} (ถ้าตัวละครไม่ขยับ แปลว่าเกมเล่นท่านี้ไม่ได้)`;
  },
  modelSearch(p, d) {
    const q = String(d.q || "").trim().slice(0, 60);
    const list = searchProps(q);
    modelSearch.set(p.id, { q, list });
    if (!propCatalog().length) return err("หารายชื่อโมเดลไม่เจอ (ต้องมี Portkey_Props ในเซิร์ฟ)");
    return `เจอ ${list.length}${list.length >= 60 ? "+" : ""} โมเดล`;
  },
  animSearch(p, d) {
    const q = String(d.q || "").trim().slice(0, 60);
    const list = searchAnims(q);
    animSearch.set(p.id, { q, list });
    if (!gameAnims().length) return err("หารายชื่อท่าไม่เจอ (ต้องมี Portkey_Bag หรือ Portkey_Emote ในเซิร์ฟ)");
    return `เจอ ${list.length}${list.length >= 60 ? "+" : ""} ท่า`;
  },
  // v1.2.0 เอฟเฟคหม้อ
  fxSet(p, d) {
    const slot = d.slot === "burst" ? "burst" : d.slot === "boil" ? "boil" : "";
    if (!slot) return err("ไม่มีช่องนี้");
    const v = d.off ? "" : String(d.path || "");
    if (v && !isFxPath(v)) return err("path เอฟเฟคต้องขึ้นต้นด้วย /Game/");
    config.fx[slot] = v; config.fx.auto = false;
    save("config"); saveAllNow();
    if (slot === "boil") for (const s of config.stations) boilOn(s);
    else if (v) { const n = nearestStation(p, 3000); if (n) fxOnce(v, fxAtStation(n), config.fx.burstScale, config.fx.burstSec); }
    log("potionFx", p, null, { slot, path: v });
    return v ? `${slot === "boil" ? "น้ำเดือด" : "ตอนใส่วัตถุดิบ"}: ${fxShort(v)}` : `ปิดเอฟเฟค${slot === "boil" ? "น้ำเดือด" : "ตอนใส่วัตถุดิบ"}`;
  },
  fxTry(p, d) {
    const pth = d.slot === "boil" ? config.fx.boil : d.slot === "burst" ? config.fx.burst : String(d.path || "");
    if (!isFxPath(pth)) return err("ยังไม่ได้เลือกเอฟเฟค");
    const n = nearestStation(p, 3000);
    if (!n) return err("ไปยืนใกล้โต๊ะปรุงยาก่อน (ไม่เกิน 30 ม.) เอฟเฟคจะขึ้นตรงหม้อ");
    const r = fxOnce(pth, fxAtStation(n), d.slot === "burst" ? config.fx.burstScale : config.fx.boilScale, 5);
    return r === "ok" ? `▶ ${fxShort(pth)} ตรงหม้อ "${n.name}" 5 วิ (ถ้าไม่เห็นอะไร แปลว่าเกมไม่มีเอฟเฟคนี้ หรือเล็ก/สูงเกิน)` : err(`เล่นไม่ได้: ${r}`);
  },
  fxSearch(p, d) {
    const q = String(d.q || "").trim().slice(0, 60);
    const list = fxMatches(q).map((x) => x.path);
    fxSearch.set(p.id, { q, list });
    if (!fxOk()) return err("เซิร์ฟไม่มีระบบเอฟเฟค (Fx)");
    return `เจอ ${list.length}${list.length >= 60 ? "+" : ""} เอฟเฟค`;
  },
  fxNum(p, d) {
    const L = { boilZ: [-200, 300], boilScale: [0.1, 10], repeatSec: [0, 600], burstScale: [0.1, 10], burstSec: [0.5, 30] };
    for (const [k, [lo, hi]] of Object.entries(L)) if (d[k] !== undefined) config.fx[k] = k === "boilZ" ? Math.round(num(d[k], lo, hi, config.fx[k])) : num(d[k], lo, hi, config.fx[k]);
    if (d.nudgeZ !== undefined) config.fx.boilZ = Math.round(num(config.fx.boilZ + Number(d.nudgeZ), -200, 300, config.fx.boilZ));
    save("config"); saveAllNow();
    for (const s of config.stations) boilOn(s);
    return `น้ำเดือด สูง ${config.fx.boilZ} ซม. · ขนาด ×${config.fx.boilScale}${config.fx.repeatSec ? ` · เล่นซ้ำทุก ${config.fx.repeatSec} วิ` : ""}`;
  },
  // v1.7.0 เสียงหน้าโต๊ะปรุงยา
  sfx(p, d) {
    if (d.on !== undefined) config.sfx.on = !!d.on;
    if (d.vol !== undefined) config.sfx.vol = Math.round(num(d.vol, 0, 100, config.sfx.vol));
    save("config"); saveAllNow();
    for (const pl of all()) if (openUi.has(pl.id)) pushUi(pl);
    return `เสียง${config.sfx.on ? `เปิด · ${config.sfx.vol}%` : "ปิด"}`;
  },
  secs(p, d) {
    const L = { enterSec: [0, 15], stirSec: [0, 30], exitSec: [0, 15], drinkSec: [0.5, 15] };
    for (const [k, [lo, hi]] of Object.entries(L)) if (d[k] !== undefined) config[k] = num(d[k], lo, hi, config[k]);
    save("config"); saveAllNow(); pushStationsAll();
    return "บันทึกแล้ว";
  },
  recipeEdit(p, d) {
    // v1.19.0 ＋ สร้างสูตรใหม่จากไอเท็มในกระเป๋า (id สูตร = id ไอเท็ม)
    if (d.create !== undefined) {
      const itemId = String(d.create || ""), e = potionItemProblem(null, itemId); if (e) return err(e);
      if (config.recipes.length >= RECIPE_MAX) return err(`มีสูตรได้สูงสุด ${RECIPE_MAX} สูตร`);
      let id = itemId, n = 1;
      while (recipeById(id) || legacyById(id)) id = `${itemId.slice(0, 36)}_${++n}`;
      const it = bagItems().find((x) => x.id === itemId);
      config.recipes.push({ id, item: itemId, label: str(it && it.label, 40, itemId), icon: str(it && it.icon, 8, "🧪"), secs: 60, yield: 1, ings: {}, off: false, cat: "sp" });
      log("potionRecipeAdd", p, null, { potion: id, item: itemId });
      afterRecipes();
      return `สร้างสูตร ${str(it && it.label, 40, itemId)} แล้ว · เลือกวัตถุดิบต่อได้เลย`;
    }
    const r = recipeById(String(d.id || ""));
    if (!r) return err("ไม่มีสูตรนี้");
    if (d.del) {
      // ยาที่ค้างในหม้อของสูตรนี้ยังเก็บได้ (จำไว้ใน legacy)
      if (Object.values(players).some((R) => R && Array.isArray(R.brews) && R.brews.some((b) => b && b.recipe === r.id)) && !legacyById(r.id))
        config.legacy.push({ id: r.id, label: r.label, icon: r.icon, item: r.item, effects: { heal: 0, mana: 0, energy: 0 } });
      config.recipes.splice(config.recipes.indexOf(r), 1);
      log("potionRecipeDel", p, null, { potion: r.id, item: r.item });
      afterRecipes();
      return `ลบสูตร ${r.label} แล้ว`;
    }
    if (d.potion !== undefined) {
      const itemId = String(d.potion || ""), e = potionItemProblem(r, itemId); if (e) return err(e);
      r.item = itemId;
      const it = bagItems().find((x) => x.id === itemId);
      r.label = str(it && it.label, 40, itemId); r.icon = str(it && it.icon, 8, r.icon);
      log("potionItemLink", p, null, { potion: r.id, item: r.item });
      afterRecipes();
      return `ปรุงเสร็จแล้วได้ ${r.label}`;
    }
    if (d.addItem !== undefined) {
      if (String(d.addItem) === r.item) return err("ใส่ตัวยาเป็นวัตถุดิบของสูตรตัวเองไม่ได้");
      if (recipeOfItem(String(d.addItem))) return err("ไอเท็มนี้เป็นยาของอีกสูตรอยู่แล้ว");
      const g = ingForItem(String(d.addItem));
      if (!g) return err("ไม่เจอไอเท็มนี้ในกระเป๋า");
      if (!r.ings[g.id] && Object.keys(r.ings).length >= ING_MAX) return err(`ใส่วัตถุดิบได้สูงสุด ${ING_MAX} ชนิดต่อสูตร`);
      r.ings[g.id] = int(d.n !== undefined ? d.n : (r.ings[g.id] || 0) + 1, 1, 99, 1);
    }
    if (d.ing !== undefined) {
      const k = String(d.ing);
      if (!Object.prototype.hasOwnProperty.call(r.ings, k)) return err("สูตรนี้ไม่มีวัตถุดิบนี้");
      const n = int(d.n, 0, 99, r.ings[k]);
      if (n === 0) delete r.ings[k]; else r.ings[k] = n;
    }
    if (d.secs !== undefined) r.secs = int(d.secs, 0, 86400, r.secs);
    if (d.yield !== undefined) r.yield = int(d.yield, 1, 99, r.yield);
    if (d.cat !== undefined) { if (!["heal", "fight", "sp"].includes(String(d.cat))) return err("ไม่มีหมวดนี้"); r.cat = String(d.cat); }
    if (d.off !== undefined) r.off = !!d.off;
    if (d.reset) {
      const D = defRecipe(r.id);
      if (!D) return err("สูตรนี้ไม่มีค่าเริ่มต้น");
      for (const k of Object.keys(D.ings)) if (!ingById(k)) { const g = DEFAULT_INGS.find((x) => x.id === k); if (g) config.ingredients.push(clone(g)); }
      r.secs = D.secs; r.yield = D.yield; r.ings = clone(D.ings); r.cat = D.cat; r.off = false;
    }
    afterRecipes();
    return "บันทึกแล้ว";
  },
  // v1.14.0 เก็บของในแมพ
  forage(p, d) {
    const F = config.forage;
    if (d.go !== undefined) { if (!forageKind(d.go)) return err("ไม่มีชนิดนี้"); const r = forageGo(p, d.go); return r.error ? r : `วาร์ปไปกอที่ ${r.n}/${r.total} · กดซ้ำ = กอถัดไป`; }
    if (d.link !== undefined) {
      const K = forageKind(d.link); if (!K) return err("ไม่มีชนิดนี้");
      let g = ingById(K.ing);
      if (!g) { g = clone(DEFAULT_INGS.find((x) => x.id === K.ing)); config.ingredients.push(g); }
      const e = linkIng(g, String(d.item || "")); if (e) return err(e);
      afterRecipes();
      if (FG.ready) forageFill(false);
      log("potionForageLink", p, null, { ing: g.id, item: g.item });
      return `${g.label}: ใช้ไอเท็ม ${g.item} แล้ว`;
    }
    if (d.shuffle) { if (!FG.ready) return err("ระบบเก็บของยังไม่ทำงาน"); forageFill(true); return "ย้ายจุดเก็บของทั้งหมดแล้ว"; }
    if (d.on !== undefined) {
      if (d.on && !forageOk()) return err("ArcaneMP ของเซิร์ฟยังไม่มีระบบจุดเก็บของ (LootSpots) ต้องอัปเดตเซิร์ฟก่อน");
      F.on = !!d.on; save("config"); saveAllNow();
      if (F.on) forageStart(); else forageStop();
      log("potionForageSet", p, null, { on: F.on });
      return F.on ? "เปิดระบบเก็บของในแมพแล้ว" : "ปิดระบบเก็บของในแมพแล้ว";
    }
    for (const [k, [lo, hi]] of Object.entries(FORAGE_LIM)) if (d[k] !== undefined) F[k] = num(d[k], lo, hi, F[k]);
    if (d.kind !== undefined) {
      if (!forageKind(d.kind)) return err("ไม่มีชนิดนี้");
      const c = F.kinds[d.kind];
      if (d.pct !== undefined) c.pct = int(d.pct, 0, 100, c.pct);
      if (d.min !== undefined) { c.min = int(d.min, 1, 50, c.min); c.max = Math.max(c.min, c.max); }
      if (d.max !== undefined) { c.max = int(d.max, 1, 50, c.max); c.min = Math.min(c.min, c.max); }
      if (d.cmin !== undefined) { c.cmin = int(d.cmin, FORAGE_CL.cmin[0], FORAGE_CL.cmin[1], c.cmin); c.cmax = Math.max(c.cmin, c.cmax); }
      if (d.cmax !== undefined) { c.cmax = int(d.cmax, FORAGE_CL.cmax[0], FORAGE_CL.cmax[1], c.cmax); c.cmin = Math.min(c.cmin, c.cmax); }
      if (d.rad !== undefined) c.rad = num(d.rad, FORAGE_CL.rad[0], FORAGE_CL.rad[1], c.rad);
    }
    save("config"); saveAllNow();
    if (FG.ready) { if (d.min !== undefined || d.max !== undefined) forageYield(); forageFill(d.cmin !== undefined || d.cmax !== undefined || d.rad !== undefined); }
    log("potionForageSet", p, null, d);
    return "บันทึกแล้ว";
  },
  settings(p, d) {
    if (d.maxBrews !== undefined) config.maxBrews = int(d.maxBrews, 1, 10, config.maxBrews);
    afterStations();
    return "บันทึกแล้ว";
  },
};
let pageDone = false, refTimer = null;
function refreshPage() { if (refTimer) return; refTimer = setTimeout(() => { refTimer = null; try { const H = host(); if (H && typeof H.refreshPage === "function") H.refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } }, 300); }
function registerPage() {
  if (pageDone) return;
  const H = host();
  if (!H || typeof H.registerPage !== "function") return;
  try {
    pageDone = !!H.registerPage({
      id: PAGE_ID, name: "🧪 ปรุงยา", resource: RES, script: `/${RES}/ui/admin-page.js`, style: `/${RES}/ui/admin-page.css`,
      show: (p) => can(p, "potionAdmin"), state: pageState,
      act(p, type, data) {
        if (!can(p, "potionAdmin")) return err("คุณไม่มีสิทธิ์ (ยศต้องมี ปรุงยา › potionAdmin)");
        const fn = Object.prototype.hasOwnProperty.call(ADMIN, type) ? ADMIN[type] : null;
        if (!fn) return null;
        const r = fn(p, data && typeof data === "object" ? data : {});
        refreshPage();
        return r;
      },
    });
  } catch (e) { warnOnce("page", `registerPage failed: ${e && e.message}`); }
}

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
registerPage();
const permTimer = setInterval(() => { registerPerms(); registerPage(); if (!itemsReady || !menuReady) registerItems(); }, 5000);

// v1.1.0 Portkey_Bag / sixski-admin ถูก restart: ลืมตัวเก่า (ตัวเก่าเรียกแล้ว error "resource that has stopped") แล้วลงทะเบียนใหม่
function forgetBag() { bagApi = null; itemsReady = false; menuReady = false; }
function forgetHost() { hostApi = null; permsDone = false; pageDone = false; }
Events.on("resourceStart", (name) => {
  if (name === BAG) { forgetBag(); setTimeout(() => registerItems(), 500); }
  if (name === HOST) { forgetHost(); setTimeout(() => { registerPerms(); registerPage(); }, 500); }
});
Events.on("resourceStop", (name) => { if (name === BAG) forgetBag(); if (name === HOST) forgetHost(); });
const isStale = (e) => /resource that has stopped|has stopped/i.test(String((e && e.message) || e || ""));
// งานที่เรียกกระเป๋า: เจอ error ตัวเก่า = ลืมแล้วลองใหม่ 1 ครั้ง
function withRetry(label, p, fn) {
  try { return fn(); } catch (e) {
    if (isStale(e)) { forgetBag(); forgetHost(); try { registerItems(); return fn(); } catch (e2) { e = e2; } }
    console.error(`[${RES}] ${label} failed for ${nameOf(p)}: ${e && e.message}`);
    try { notify(p, "ระบบขัดข้อง ลองใหม่อีกครั้ง (ถ้ายังไม่ได้ แจ้งแอดมิน)", "bad"); } catch { /* ไม่เป็นไร */ }
    return null;
  }
}

// v1.20.0 ปรับสมดุลเศรษฐกิจ: ใส่ค่าให้ครั้งเดียว สำรองของเดิมก่อน (ดู server/economy.js) · แก้ในเกมทีหลังได้
// ยาเพิ่มพลังเวทเล็ก / กลาง: ใช้หญ้าน้ำประสานจากฟาร์มแทนลำต้นฟลักซ์วีด (ไอเท็มเดิมไม่มีทางหาได้)
const createEconomy = (() => {
  try { return require("./economy.js"); } catch { /* ลองทางเต็ม */ }
  try { return require(path.join(RES_DIR, "server", "economy.js")); }
  catch (e) { console.error(`[${RES}] server/economy.js not found (${e && e.message}): economy values are not applied`); return () => ({ start() {}, stop() {}, run() {}, view: () => ({ status: "failed", data: null }), status: () => "failed", notes: () => [] }); }
})();
const ECO_MANA = ["potion_003", "potion_005"], ECO_WAIT_MS = 120000, ecoFrom = Date.now();
const farmEcon = () => { try { const f = Exports.get("Portkey_Farm", "api"); return f && typeof f.economy === "function" ? f.economy() : null; } catch { return null; } };
const ecoSave = () => { writeJson(FILES.config, config); afterRecipes(); if (FG.ready) forageFill(false); refreshPage(); };
const econ = createEconomy({ res: RES, name: "potion", dir: DATA_DIR, on: (n, f) => Events.on(n, f), host,
  ready() { const f = farmEcon(); return configBad ? "config.json cannot be read" : !bag() || !registerItems() ? "Portkey_Bag is not running" : (!f || f.status === "pending") && Date.now() - ecoFrom < ECO_WAIT_MS ? "waiting for Portkey_Farm (up to 2 minutes)" : ""; },
  before: () => ({ recipes: config.recipes.filter((r) => ECO_MANA.includes(r.id)).map((r) => ({ id: r.id, ings: clone(r.ings) })) }),
  apply() {
    const notes = [], f = farmEcon(), crop = ((f && f.data && f.data.crops) || []).find((c) => c.key === "Fluxweed"), item = (crop && crop.itemId) || "plant_005";
    for (const id of ECO_MANA) {
      const r = config.recipes.find((x) => x.id === id);
      if (!r) { notes.push(`${id}: no recipe, skipped`); continue; }
      const old = Object.keys(r.ings).find((k) => (ingById(k) || {}).item === "ing_fluxweed");
      if (!old) { notes.push(`${id}: does not use ing_fluxweed, not changed`); continue; }
      const g = ingForItem(item);
      if (!g) { notes.push(`${id}: item ${item} not found in the bag, not changed`); continue; }
      const next = {}; for (const [k, n] of Object.entries(r.ings)) { const to = k === old ? g.id : k; next[to] = (next[to] || 0) + n; }
      r.ings = next; notes.push(`${id}: ing_fluxweed replaced by ${item}`);
    }
    ecoSave(); return { notes, data: null };
  },
  undo(b) { for (const o of b.recipes) { const r = config.recipes.find((x) => x.id === o.id); if (r) r.ings = clone(o.ings); } ecoSave(); } });

Exports.register("api", {
  version: VERSION,
  economy: () => econ.view(),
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
  econ.stop();
  clearInterval(tickTimer); clearInterval(permTimer);
  if (FG.qTimer) clearTimeout(FG.qTimer);
  FG.ready = false; forageClear();
  for (const s of config.stations) despawn(s);
  try { const H = host(); if (pageDone && H && typeof H.unregisterPage === "function") H.unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  try { const B = bag(); if (B && typeof B.unregisterItemMenu === "function") B.unregisterItemMenu(RES); } catch { /* ไม่เป็นไร */ }
  saveAllNow();
});

registerItems();
autoPickFx();
spawnAll();
forageStart();
saveAllNow();
econ.start();
console.log(`[${RES}] v${VERSION} ready - ${config.stations.length} stations, ${config.recipes.length} recipes, bag ${bag() ? "OK" : "not found yet"}`);
