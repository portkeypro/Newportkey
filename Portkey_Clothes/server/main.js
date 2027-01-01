// =====================================================================
// Portkey_Clothes (ฝั่งเซิร์ฟเวอร์)  v1.16.0
// ร้านชุด (ใช้ NPC ของ Portkey_Shop) + ตู้เสื้อผ้า + เซตชุด + วงล้อถอดชุด (F4) + ร้านตัดผม
// ย้ายมาจาก Portkey_character 1.2.4 (PortkeyProj) ให้ใช้กับระบบปัจจุบัน:
// - เมนูแอดมิน = sixski-admin (หน้า 👗 ร้านชุด) · เงิน = Portkey_Bag · NPC ร้าน = Portkey_Shop (ประเภทร้าน "ร้านชุด")
// - รายชื่อชุดของเกม + ชุดที่ซ่อนไว้ ใช้ร่วมกับ Portkey_Dormitory (เมนูชุดประจำบ้าน)
// - ข้อมูลผู้เล่นผูกกับตัวละครของ HMP Foundations (character id) ไม่ใช่ player id ที่เซิร์ฟแจก
// - ชุดคือ gear ของตัวเกม (ช่อง Outfit / Back / Head / Neck / Hand / Face) ใส่ด้วย player.gear ของ ArcaneMP
// เซิร์ฟเวอร์ตัดสินทุกอย่าง ฝั่งผู้เล่นแค่แสดงผลและส่งคำขอมา
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Clothes";
const VERSION = "1.18.0";

// ---------------------------------------------------------------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+ หน้า "ป้าย F"): ปุ่ม ชื่อป้าย ความสูง ระยะ มาจากตัวกลาง
// ครั้งแรกที่ลงทะเบียน ตัวกลางจำค่าเดิมของระบบนี้ไว้ · ไม่มี sixski-hud = ใช้ค่าเดิมและป้ายเดิม
// ระยะ: เปลี่ยนในหน้าป้าย F = ใช้กับทุกจุดทันที · จุดไหนอยากต่างจากจุดอื่น ตั้งต่อที่หน้าของระบบนี้ได้
// ---------------------------------------------------------------------
const FP_DEF = {
  "Portkey_Clothes.wardrobe": () => ({ name: "ตู้เสื้อผ้า", key: settings.keys.use, text: "ตู้เสื้อผ้า {ชื่อ}", zCm: 140, rangeM: fpFirst("wardrobe", settings.rangeCm) }),
  "Portkey_Clothes.barber": () => ({ name: "ร้านตัดผม", key: settings.keys.use, text: "ร้านตัดผม {ชื่อ}", zCm: 140, rangeM: fpFirst("barber", Math.min(settings.rangeCm, 150)) }),
};
const fpLive = {};   // id -> ค่าจากตัวกลาง
const fpOf = (id) => fpLive[id] || FP_DEF[id]();
const fpFirst = (kind, cm) => { const p = pointsData.list.find((x) => x.kind === kind); return ((p && p.rangeCm) || cm) / 100; };
const fpKind = (kind) => fpOf(`Portkey_Clothes.${kind === "barber" ? "barber" : "wardrobe"}`);
const rangeOf = (pt) => pt.rangeCm || Math.round(fpKind(pt.kind).rangeM * 100);
function fpChanged(id) {
  if (fpLive[id]) {
    const kind = id.split(".")[1], cm = Math.round(fpLive[id].rangeM * 100), saved = settings.fpRangeCm || (settings.fpRangeCm = {});
    if (saved[kind] !== cm) { if (saved[kind] !== undefined) { for (const x of pointsData.list) if (x.kind === kind) x.rangeCm = cm; save("points"); } saved[kind] = cm; save("settings"); refreshAdmin(); }
  }
  pushAll();
}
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
const HOST = "sixski-admin", BAG = "Portkey_Bag", SHOP = "Portkey_Shop", DORM = "Portkey_Dormitory", SCHOOL = "Portkey_School";
const PAGE_ID = "clothes";

// ---------------------------------------------------------------------
// resource อื่น (ไม่มีตัวไหนก็ไม่พัง แค่ส่วนนั้นใช้ไม่ได้)
// ---------------------------------------------------------------------
function exp(name, check) { try { const a = Exports.get(name, "api"); return a && (!check || typeof a[check] === "function") ? a : null; } catch { return null; } }
const host = () => exp(HOST, "registerPage");
const bag = () => exp(BAG, "money");
const shopApi = () => exp(SHOP, "shops");
const dorm = () => exp(DORM, "houseOf");
const school = () => exp(SCHOOL, "yearOf");   // v1.1.0 ชั้นปีจากบัตรนักเรียน (ระบบลงทะเบียนเรียน)
function hmpCore() { try { return typeof Imports === "object" && Imports && typeof Imports.get === "function" ? Imports.get("hmp-core") || null : null; } catch { return null; } }

const PERMS = [["manage", "จัดการร้านชุด ตู้เสื้อผ้า ร้านตัดผม"]];
const can = (player, perm) => { const h = host(); try { return !!(h && h.can(player, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, actor, target, detail) => { try { host() && host().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } };
const adminToast = (player, text, ok = true) => { try { host() && host().notify(player, text, ok, RES); } catch { /* ไม่เป็นไร */ } };
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function toast(player, text, ok = true) { send(player, "pkclo:toast", { msg: text, ok }); }
function say(player, text, ok = true) { try { Chat.sendToPlayer(player, text, { author: "👗 ร้านชุด", color: ok ? 0xe0b04fff : 0xe06b6bff }); } catch { toast(player, text, ok); } }
const allOnline = () => { try { return PlayerManager.getAll() || []; } catch { return []; } };
const nameOf = (player) => { try { return String(player.nickname || player.name || ""); } catch { return ""; } };
// ตัวผู้เล่นที่ sixski-admin ส่งมาอาจเป็นคนละอ็อบเจกต์กับตัวจริง (ส่งไปเครื่องไม่ถึง) = หาตัวจริงจากรายชื่อออนไลน์
const selfOf = (a) => allOnline().find((x) => x === a) || allOnline().find((x) => a && x.id === a.id) || allOnline().find((x) => a && nameOf(x) && nameOf(x) === nameOf(a)) || a;

// v1.0.0 กันโกง: คำสั่งจากเครื่องผู้เล่น (pkclo:*) จำกัดความถี่ · เกิน = แจ้งระบบเฝ้าระวังของ sixski-admin
const RATE = { "pkclo:buy": [10, 10000], "pkclo:try": [40, 10000], "pkclo:wear": [40, 10000], "pkclo:setSave": [10, 10000], "pkclo:opt": [200, 10000], "pkclo:spin": [200, 5000] };
const rateSeen = new Map();
function rateOk(player, name) {
  const [max, ms] = RATE[name] || [60, 5000];
  const g = exp(HOST, "rate");
  try { if (g) return g.rate(player, name, max, ms, { res: RES }); } catch (e) { console.error(`[${RES}] rate failed: ${e && e.message}`); }
  const k = `${player && player.id}|${name}`, t = Date.now(), a = (rateSeen.get(k) || []).filter((x) => x > t - ms); a.push(t); rateSeen.set(k, a);
  return a.length <= max;
}
function onClient(name, fn) {
  Events.onClient(name, (player, raw) => {
    try { if (!rateOk(player, name)) return; } catch (e) { console.error(`[${RES}] guard ${name} failed: ${e && e.message}`); }
    let p = raw;
    if (typeof p === "string") { try { p = JSON.parse(p); } catch { p = {}; } }
    return fn(player, p && typeof p === "object" ? p : {});
  });
}

// ---------------------------------------------------------------------
// ที่เก็บไฟล์ (data\Portkey_Clothes\)
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const DATA_DIR = path.join(RES_DIR, "..", "..", "data", RES);
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; } }
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}
const stores = {};
function store(name, fallback) {
  const file = path.join(DATA_DIR, name + ".json");
  const data = fs.existsSync(file) ? readJson(file, fallback) : fallback;
  stores[name] = { file, data: data && typeof data === "object" ? data : fallback, timer: null };
  return stores[name].data;
}
function save(name) {
  const s = stores[name];
  if (!s || s.timer) return;
  s.timer = setTimeout(() => { s.timer = null; try { writeJson(s.file, s.data); } catch (e) { console.error(`[${RES}] save ${name} failed: ${e.message}`); } }, 1500);
}
function flushAll() { for (const s of Object.values(stores)) { if (s.timer) { clearTimeout(s.timer); s.timer = null; } try { writeJson(s.file, s.data); } catch (e) { console.error(`[${RES}] save failed: ${e.message}`); } } }

// ---------------------------------------------------------------------
// ช่องชุด = ช่อง gear ของเกม (ไม่มีช่องรองเท้า: รองเท้ามากับชุด)
// ---------------------------------------------------------------------
const SLOTS = [
  { id: "Outfit", th: "ชุด", icon: "🧥" },
  { id: "Back", th: "ผ้าคลุม", icon: "🧙" },
  { id: "Head", th: "หมวก", icon: "🎩" },
  { id: "Neck", th: "ผ้าพันคอ", icon: "🧣" },
  { id: "Hand", th: "ถุงมือ", icon: "🧤" },
  { id: "Face", th: "แว่นตา", icon: "👓" },
];
const SLOT_IDS = SLOTS.map((s) => s.id);
const GEAR_RX = /^[A-Za-z0-9][A-Za-z0-9-]{0,40}_[A-Za-z0-9_-]{1,60}$/;
// v1.7.0 ชุดจากม็อด: รหัสที่ไม่ได้ขึ้นต้นด้วยชื่อช่อง (เช่น Varsity_Gryff1_Common) ต้องบอกช่องเอง · g = เพศที่ใส่ได้ ("" = ทุกเพศ)
// รายชื่อตั้งต้นข้างล่าง + แอดมินเพิ่ม / แก้ / ลบได้ที่ ADMIN › ร้านชุด › ⚙️ ตั้งค่า (เก็บใน data/modgear.json)
// Portkey_Dormitory 0.4.1+ ใช้รายชื่อเดียวกันนี้ (api.modSlots)
const MOD_BUILTIN = (() => {
  const m = new Map();
  const add = (id, slot, name, g = "") => m.set(id, { slot, g, name });
  // Stylish Slytherin Uniforms (CurseForge 1276644): ช่องชุด
  for (const id of ["Casual-vest1_Common", "Casual-vest2_Common", "Jacket-pants1_Common", "Jacket-pants2_Common", "Jacket-skirt_Common", "Jacket1_Common", "Jacket2_Common", "Vest-pants_Common", "Vest-skirt1_Common", "Vest-skirt2_Common", "Vest1_Common", "Vest2_Common"]) add(id, "Outfit", "");
  // Dia de los Muertos (1362134) · Flower Crown Dark (1226465)
  add("SkullMask_Common", "Face", "หน้ากากกะโหลก");
  add("FlowerCrown_Dark_Common", "Head", "มงกุฎดอกไม้ดำแดง");
  // Niffler Outfit (1211791): ช่องชุด
  add("NifflerOutfit_Common", "Outfit", "ชุดนิฟเฟลอร์");
  add("NifflerOutfitGold_Common", "Outfit", "ชุดนิฟเฟลอร์น้ำตาล");
  add("NifflerOutfitWhite_Common", "Outfit", "ชุดนิฟเฟลอร์ขาว");
  add("NifflerPerry_Common", "Outfit", "ชุดนิฟเฟลอร์เพอร์รี่");
  // Varsity Jackets (1337656): ช่องผ้าคลุม บ้านละ 3 แบบ
  for (const [h, th] of [["Gryff", "กริฟฟินดอร์"], ["Huff", "ฮัฟเฟิลพัฟ"], ["Rav", "เรเวนคลอ"], ["Sly", "สลิธีริน"], ["Hog", "ฮอกวอตส์"]]) for (const n of [1, 2, 3]) add(`Varsity_${h}${n}_Common`, "Back", `แจ็กเก็ต${th} ${n}`);
  // Gothic Outfit (1226945): เฉพาะผู้ชาย
  add("Gothicoutfit_male01_Common", "Outfit", "ชุดกอธิคสีเงิน", "M");
  add("Gothicoutfit_male02_Common", "Outfit", "ชุดกอธิคสีแดง", "M");
  add("MaskPS_male_Common", "Face", "หน้ากากพรานเถื่อน", "M");
  add("Sleep_Token_Mask_male_Common", "Face", "หน้ากาก Sleep Token", "M");
  return m;
})();
// v1.8.0 ผู้คุมวิญญาณ (1196581) ก็ไม่อยู่ในรายชื่อของของเกม = ใส่แบบของตกแต่งเหมือนกัน
MOD_BUILTIN.set("Outfit_Dementor_Common", { slot: "Outfit", g: "", name: "ชุดผู้คุมวิญญาณ" });
MOD_BUILTIN.set("Outfit_Dementor_Flames_Common", { slot: "Outfit", g: "", name: "ชุดผู้คุมวิญญาณ (มีแสงไฟ)" });
const MOD_NAMES = {};
const MOD_G = ["", "M", "F"];
const modStore = store("modgear", { add: {}, off: [] });
if (!modStore.add || typeof modStore.add !== "object") modStore.add = {};
if (!Array.isArray(modStore.off)) modStore.off = [];
let MOD = new Map();
function rebuildMods() {
  const m = new Map();
  const off = new Set(modStore.off);
  for (const [id, v] of MOD_BUILTIN) if (!off.has(id)) m.set(id, { ...v });
  for (const [id, v] of Object.entries(modStore.add)) {
    if (!GEAR_RX.test(id) || !v || !SLOT_IDS.includes(v.slot)) continue;
    m.set(id, { slot: v.slot, g: MOD_G.includes(v.g) ? v.g : "", name: String(v.name || "").slice(0, 40) });
  }
  MOD = m;
  syncModCharms();
}
// v1.5.0 ของตกแต่งจากม็อด: เกมไม่ยอมให้เข้ากระเป๋า (INVALID_ITEM) = แสดงบนตัวด้วย player.setCosmetic ของ ArcaneMP
// ไม่แย่งช่องชุดของเกม ใส่พร้อมกันได้อย่างละ 1 ชิ้น · g = เพศที่ใส่ได้ ("" = ทุกเพศ)
// หูแมว CurseForge 1287937 · ปีก 1392754 · หน้ากาก 1466924
const CHARM_SLOTS = [
  { id: "Ears", th: "หูแมว", icon: "🐱", key: "pkclo_ears" },
  { id: "Wings", th: "ปีก", icon: "🕊️", key: "pkclo_wings" },
  { id: "Mask", th: "หน้ากาก", icon: "🎭", key: "pkclo_mask" },
];
const CHARM_SLOT_IDS = CHARM_SLOTS.map((s) => s.id);
const CHARMS = new Map([
  ["Head_CatWhite_Common", { slot: "Ears", g: "", name: "หูแมวสีขาว", cmd: "cat white" }],
  ["Head_CatBlack_Common", { slot: "Ears", g: "", name: "หูแมวสีดำ", cmd: "cat black" }],
  ["Head_CatRed_Common", { slot: "Ears", g: "", name: "หูแมวสีแดง", cmd: "cat red" }],
  ["Head_CatBrown_Common", { slot: "Ears", g: "", name: "หูแมวสีน้ำตาล", cmd: "cat brown" }],
  ["WhiteMWings_Common", { slot: "Wings", g: "M", name: "ปีกสีขาว (ชาย)", cmd: "wings white" }],
  ["WhiteFWings_Common", { slot: "Wings", g: "F", name: "ปีกสีขาว (หญิง)", cmd: "wings white" }],
  ["BlackMWings_Common", { slot: "Wings", g: "M", name: "ปีกสีดำ (ชาย)", cmd: "wings black" }],
  ["BlackFWings_Common", { slot: "Wings", g: "F", name: "ปีกสีดำ (หญิง)", cmd: "wings black" }],
  ["VictorianMaskM1_Common", { slot: "Mask", g: "M", name: "หน้ากากวิกตอเรียน (ชาย)", cmd: "mask" }],
  ["VictorianMaskF1_Common", { slot: "Mask", g: "F", name: "หน้ากากวิกตอเรียน (หญิง)", cmd: "mask" }],
]);
// v1.8.0 ชุดจากม็อดไม่อยู่ในรายชื่อของของเกม (ใส่แบบชุดปกติไม่ได้) = ใส่แบบของตกแต่ง (setCosmetic) เหมือนหูแมว
// ช่องของตกแต่งแยกตามช่องชุดของเกม (nat) · ใส่ชุดม็อดช่องไหน = ถอดชุดของเกมช่องเดียวกันออกให้ก่อน (ไม่โผล่ทะลุ) ถอดแล้วใส่คืน
const MOD_SLOT_OF = (nat) => "Mod" + nat;
for (const s of SLOTS) CHARM_SLOTS.push({ id: MOD_SLOT_OF(s.id), th: `${s.th} (ม็อด)`, icon: s.icon, key: "pkclo_mod_" + s.id.toLowerCase(), nat: s.id });
CHARM_SLOT_IDS.splice(0, CHARM_SLOT_IDS.length, ...CHARM_SLOTS.map((s) => s.id));
const natOf = (charmSlot) => (CHARM_SLOTS.find((s) => s.id === charmSlot) || {}).nat || "";
const isModItem = (id) => !!(CHARMS.get(String(id || "")) || {}).mod;
function syncModCharms() {
  for (const [id, c] of [...CHARMS]) if (c.mod) CHARMS.delete(id);
  for (const [id, v] of MOD) if (!CHARMS.has(id)) CHARMS.set(id, { slot: MOD_SLOT_OF(v.slot), g: v.g || "", name: v.name || String(id).replace(/_/g, " "), mod: true });
}
const isCharm = (id) => CHARMS.has(String(id || ""));
rebuildMods();
function slotOf(id) { if (isCharm(id)) return CHARMS.get(String(id)).slot; const md = MOD.get(String(id || "")); if (md) return md.slot; const p = String(id || "").split("_")[0].toLowerCase(); return SLOT_IDS.find((s) => s.toLowerCase() === p) || ""; }
// isGear = ชุดของเกม (ช่อง gear) · isItem = ขายในร้านได้ (ชุดของเกม + ของตกแต่ง)
const isGear = (id) => !isCharm(id) && GEAR_RX.test(String(id || "")) && !!slotOf(id);
const isItem = (id) => isCharm(id) || isGear(id);
const prettyGear = (id) => (isCharm(id) ? CHARMS.get(String(id)).name : String(id || "").replace(/_/g, " "));

// ---------------------------------------------------------------------
// ข้อมูล
// ---------------------------------------------------------------------
const KEY_RX = /^([a-z0-9]|f([1-9]|1[0-2])|num[0-9]|insert|pagedown|delete|end)$/;
const SETTINGS_DEFAULT = { keys: { use: "f", wheel: "f4" }, rangeCm: 200, maxSets: 10, camera: true, barberPrice: 200 };   // v1.10.0 barberPrice = ค่าตัดผมต่อครั้ง (0 = ฟรี)
const settings = store("settings", JSON.parse(JSON.stringify(SETTINGS_DEFAULT)));
if (!settings.keys || typeof settings.keys !== "object") settings.keys = { ...SETTINGS_DEFAULT.keys };
for (const k of Object.keys(SETTINGS_DEFAULT.keys)) if (!KEY_RX.test(String(settings.keys[k] || ""))) settings.keys[k] = SETTINGS_DEFAULT.keys[k];
settings.rangeCm = Math.max(50, Math.min(1000, Number(settings.rangeCm) || 200));
settings.maxSets = Math.max(1, Math.min(30, Math.trunc(Number(settings.maxSets) || 10)));
const cleanBarber = (v, def) => { const n = Math.trunc(Number(v)); return v !== null && v !== "" && v !== undefined && Number.isFinite(n) && n >= 0 && n <= 1e6 ? n : def; };
settings.barberPrice = cleanBarber(settings.barberPrice, SETTINGS_DEFAULT.barberPrice);
if (typeof settings.camera !== "boolean") settings.camera = true;
// v1.4.0 รูปไอคอนจากคลังรูปของ Portkey_Bag: วงล้อ F4 (ทีละช่อง) + ชุดเซตในกระเป๋า · "" = ใช้อีโมจิ
const IMG_RX = /^img\/[A-Za-z0-9_\-\/. ]{1,160}\.(png|webp|jpe?g|gif)$/i;
const okImg = (v) => { const x = String(v || ""); return IMG_RX.test(x) && !x.includes("..") ? x : ""; };
if (!settings.icons || typeof settings.icons !== "object") settings.icons = {};
if (!settings.icons.wheel || typeof settings.icons.wheel !== "object") settings.icons.wheel = {};
settings.icons.set = okImg(settings.icons.set);
for (const k of Object.keys(settings.icons.wheel)) { const v = okImg(settings.icons.wheel[k]); if (![...SLOT_IDS, "Ears", "Wings"].includes(k) || !v) delete settings.icons.wheel[k]; else settings.icons.wheel[k] = v; }
// รูปในหน้าของผู้เล่น (ร้านชุด/ตู้/วงล้อ) เปิดไฟล์ของ Portkey_Bag ตรง ๆ
const bagImgUrl = (p) => (p ? `fw://resources/Portkey_Bag/ui/${p}` : "");

// จุดตู้เสื้อผ้า / ร้านตัดผม: { id, kind: "wardrobe"|"barber", name, x, y, z (ระดับเท้า), yaw, areaId, rangeCm, seat?: { x, y, z, yaw }, by, at }
// ร้านชุดไม่มีจุดของตัวเอง ใช้ NPC ของ Portkey_Shop
const POINT_KINDS = ["wardrobe", "barber"];
const KIND_TH = { wardrobe: "ตู้เสื้อผ้า", barber: "ร้านตัดผม" };
const pointsData = store("points", { list: [] });
if (!Array.isArray(pointsData.list)) pointsData.list = [];
pointsData.list = pointsData.list.filter((x) => x && POINT_KINDS.includes(x.kind) && [x.x, x.y, x.z].every(Number.isFinite));
// ชุดที่วางขาย แยกตามร้าน (id ร้านของ Portkey_Shop): { <shopId>: [{ id (gear), name, price, houses: [] (ว่าง = ทุกบ้าน) }] }
const HOUSES = ["Gryffindor", "Hufflepuff", "Ravenclaw", "Slytherin"];
const HOUSE_TH = { Gryffindor: "กริฟฟินดอร์", Hufflepuff: "ฮัฟเฟิลพัฟ", Ravenclaw: "เรเวนคลอ", Slytherin: "สลิธีริน" };
const cleanHouses = (v) => (Array.isArray(v) ? HOUSES.filter((h) => v.includes(h)) : []);
// v1.1.0 ชั้นปี 1-7 · 8 = จบแล้ว (เลขเดียวกับ Portkey_School)
const YEARS = [1, 2, 3, 4, 5, 6, 7, 8];
const yearTh = (y) => (Number(y) === 8 ? "จบแล้ว" : `ปี ${y}`);
const cleanYears = (v) => (Array.isArray(v) ? YEARS.filter((y) => v.map(Number).includes(y)) : []);
const clean = (v, n) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);
const MAX_PRICE = 10000000;
const cleanPrice = (v) => Math.max(0, Math.min(MAX_PRICE, Math.trunc(Number(v) || 0)));
const linesData = store("lines", {});
for (const k of Object.keys(linesData)) {
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(k) || !Array.isArray(linesData[k])) { delete linesData[k]; continue; }
  const seen = new Set();
  linesData[k] = linesData[k].filter((x) => x && isItem(x.id) && !seen.has(x.id) && seen.add(x.id))
    .map((x) => ({ id: x.id, name: clean(x.name, 40) || prettyGear(x.id), price: cleanPrice(x.price), houses: cleanHouses(x.houses), years: cleanYears(x.years) }));
}
// v1.6.0 ต่อท้ายคีย์ด้วย ":M" / ":F" = ทับเฉพาะเพศนั้น เช่น "all:F" · ข้อมูลเดิมที่ไม่มีเพศ = ใช้ทั้งชายและหญิง
const YEAR_KEY = (k) => { const m = /^([A-Za-z]+)(:[MF])?$/.exec(String(k)); return !!m && (m[1] === "all" || HOUSES.includes(m[1])); };
// v1.1.0 ชุดประจำปี: { "<ปี>": { all: { slot: gear }, <บ้าน>: { slot: gear } } } · บ้านทับ all ทีละช่อง
const yearData = store("years", {});
for (const k of Object.keys(yearData)) {
  if (!YEARS.includes(Number(k)) || !yearData[k] || typeof yearData[k] !== "object") { delete yearData[k]; continue; }
  for (const h of Object.keys(yearData[k])) {
    const m = yearData[k][h];
    if (!YEAR_KEY(h) || !m || typeof m !== "object") { delete yearData[k][h]; continue; }
    for (const sl of Object.keys(m)) if (!isGear(m[sl]) || slotOf(m[sl]) !== sl) delete m[sl];
  }
}
// v1.2.0 ชุดการบิน: { M: { slot: gear }, F: { slot: gear } } · ใส่จากไอเท็ม "ชุดการบิน" ในกระเป๋า เปลี่ยนเฉพาะช่องที่ตั้ง
const FLY_ITEM = "clothes_flying";
const flyData = store("flying", { M: {}, F: {} });
for (const g of ["M", "F"]) {
  if (!flyData[g] || typeof flyData[g] !== "object") flyData[g] = {};
  for (const sl of Object.keys(flyData[g])) if (!isGear(flyData[g][sl]) || slotOf(flyData[g][sl]) !== sl) delete flyData[g][sl];
}
for (const k of Object.keys(flyData)) if (k !== "M" && k !== "F") delete flyData[k];
// ลิงก์รูปชุดที่แอดมินวางเอง: { <gear id>: "https://....webp" } (ใช้ก่อนรูปอัตโนมัติจากเว็บ)
const picsData = store("pics", {});
const PIC_RX = /^https:\/\/[^\s"'<>]{4,380}\.(webp|png|jpe?g)(\?[^\s"'<>]{0,80})?$/i;
const picOf = (id) => (typeof picsData[id] === "string" && PIC_RX.test(picsData[id]) ? picsData[id] : "");
// ตัวละคร: "c:<character id>" -> { name, owned: [gear], trial: { id, had } | null, lastSet }
const playersData = store("players", {});
// เซตชุด: setId -> { owner: "c:<character id>", name, gear: { slot: id | "" }, at, bag: bool }
const setsData = store("sets", {});
const SET_RX = /^s[a-z0-9]{6,20}$/;
for (const k of Object.keys(setsData)) if (!SET_RX.test(k) || !setsData[k] || typeof setsData[k].gear !== "object") delete setsData[k];

const newId = (p) => p + Date.now().toString(36).slice(-6) + Math.floor(Math.random() * 46656).toString(36).padStart(3, "0");
const pointById = (id) => pointsData.list.find((x) => x.id === id) || null;
const linesOf = (shopId) => linesData[shopId] || [];
function gearName(id) {
  for (const list of Object.values(linesData)) { const l = list.find((x) => x.id === id); if (l && l.name) return l.name; }
  const md = MOD.get(String(id || ""));
  if (md && md.name) return md.name;
  if (MOD_NAMES[id]) return MOD_NAMES[id];
  return prettyGear(id);
}

// ร้านชุดของ Portkey_Shop (ประเภท "clothes")
function clothesShops() {
  const s = shopApi();
  if (!s) return [];
  try { return (s.shops() || []).filter((x) => x && x.kind === "clothes").map((x) => ({ id: String(x.id), name: String(x.name || "ร้านชุด") })); } catch { return []; }
}
const shopById = (id) => clothesShops().find((x) => x.id === id) || null;
function nearShop(player, shopId) {
  const s = shopApi();
  if (!s || typeof s.inRange !== "function") return false;
  try { return !!s.inRange(player, shopId); } catch { return false; }
}

// ---------------------------------------------------------------------
// ใครเป็นใคร: ผูกข้อมูลกับตัวละครของ HMP Foundations (character id)
// ไม่มี Foundations เลย = ใช้บัญชี (accountId) แทน · ไม่ใช้ player id ที่เซิร์ฟแจก
// ---------------------------------------------------------------------
const charOf = new Map();   // player.id -> character id (จาก hmp:character:loaded) ใช้แค่ระหว่างออนไลน์
function charId(player) {
  if (!player) return "";
  const c = charOf.get(player.id);
  if (c) return c;
  try { const core = hmpCore(); const ch = core && core.characters && typeof core.characters.active === "function" ? core.characters.active(player) : null; if (ch && ch.id !== undefined && ch.id !== null) return String(ch.id); } catch { /* ไม่เป็นไร */ }
  return "";
}
function recKey(player) {
  const c = charId(player);
  if (c) return `c:${c}`;
  if (hmpCore()) return "";   // มี Foundations แต่ยังไม่ได้เลือกตัวละคร = ยังไม่รู้ว่าเป็นใคร
  let acc = "";
  try { acc = String(player.accountId || ""); } catch { acc = ""; }
  return acc ? `a:${acc}` : "";
}
function rec(player) {
  const k = recKey(player);
  if (!k) return null;
  let r = playersData[k];
  if (!r) { r = playersData[k] = { name: nameOf(player), owned: [], trial: null }; save("players"); }
  if (!Array.isArray(r.owned)) r.owned = [];
  const n = nameOf(player);
  if (n && r.name !== n) { r.name = n; save("players"); }
  return r;
}
// เพศ (M/F) + บ้าน ของผู้เล่น ใช้เลือกรูปชุดจากเว็บ เช่น UI_T_GA_Back_003_M_Hufflepuff
function genderOf(player) { try { return String(player.gender || "") === "female" ? "F" : "M"; } catch { return "M"; } }
function houseOf(player) {
  const d = dorm();
  if (d) { try { const h = String(d.houseOf(player) || ""); return HOUSES.includes(h) ? h : ""; } catch { /* ไม่เป็นไร */ } }
  try { const h = String(player.house || ""); return HOUSES.includes(h) ? h : ""; } catch { return ""; }
}
const whoOf = (player) => ({ g: genderOf(player), house: houseOf(player) });
const forHouse = (line, house) => !line.houses || !line.houses.length || (!!house && line.houses.includes(house));
// v1.1.0 ชั้นปีจาก Portkey_School (1-7 · 8 = จบแล้ว) · 0 = ไม่รู้ (ไม่มีระบบลงทะเบียนเรียน)
function yearOf(player) {
  const s = school();
  if (!s) return 0;
  try { const y = Math.trunc(Number(s.yearOf(player))); return YEARS.includes(y) ? y : 0; } catch { return 0; }
}
// ไม่รู้ปี (ไม่มีระบบลงทะเบียนเรียน) = ขายให้ทุกคนตามปกติ
const forYear = (line, year) => !line.years || !line.years.length || !year || line.years.includes(year);
const forPlayer = (line, player) => forHouse(line, houseOf(player)) && forYear(line, yearOf(player));
// แอดมินที่จัดการร้านได้ เห็นชุดของทุกบ้าน / ทุกปีในร้าน (มีป้ายบอก)
// v1.5.0 ของตกแต่งที่มีแบบแยกเพศ: เห็น / ซื้อ / ใส่ได้เฉพาะแบบที่ตรงกับตัวละคร
// v1.7.0 ชุดจากม็อดที่ตั้งเพศไว้ (เช่น กอธิค = ชาย) ก็เหมือนกัน
const genderOnly = (id) => (isCharm(id) ? CHARMS.get(id).g : isLook(id) ? LOOKS.get(id) || "" : (MOD.get(String(id || "")) || {}).g) || "";
const fitsBody = (player, id) => { const g = genderOnly(id); return !g || g === genderOf(player); };
// v1.13.0 ชุดเอี๊ยม ผ้าคลุม เบเรต์: โมเดลใหม่มีแต่ของผู้หญิง v1.14.0 มีของผู้ชายแล้ว (portkey_models 1.0.22) = ขายทั้งสองเพศ
const shopFits = (player, id) => fitsBody(player, id) && !(LONG.rx.test(String(id || "")) && genderOf(player) !== "F");   // v1.16.0 ชุด 054 ขายเฉพาะหญิง (ชายได้เสื้อไหมพรมเดิม) · คนที่มีอยู่แล้วยังใส่ได้
const shopSees = (player, line) => shopFits(player, line.id) && (forPlayer(line, player) || can(player, "manage"));
// ชุดประจำปีของปีนี้ + บ้านนี้: { slot: gear }
// ทับกันทีละช่อง: ทุกบ้าน › ทุกบ้าน เฉพาะเพศ › บ้าน › บ้าน เฉพาะเพศ
function yearOutfit(year, house, g) {
  const d = yearData[String(year)] || {};
  return { ...(d.all || {}), ...((g && d["all:" + g]) || {}), ...((house && d[house]) || {}), ...((house && g && d[`${house}:${g}`]) || {}) };
}

// ---------------------------------------------------------------------
// ตำแหน่ง
// ---------------------------------------------------------------------
const FEET = 95;
function posOf(player) {
  let loc = null, p = null;
  try { loc = typeof player.location === "function" ? player.location() : null; } catch { /* ยังไม่พร้อม */ }
  try { p = player.position; } catch { /* ยังไม่พร้อม */ }
  const src = (p && typeof p.x === "number" ? p : null) || (loc && loc.position && typeof loc.position.x === "number" ? loc.position : null) || loc;
  if (!src || typeof src.x !== "number") return null;
  return { x: src.x, y: src.y, z: src.z, yaw: (loc && loc.yaw) || 0, areaId: (loc && loc.areaId) || "Overland" };
}
function distTo(player, pt) {
  const p = posOf(player);
  if (!p || !pt) return Infinity;
  if (pt.areaId && p.areaId && pt.areaId !== p.areaId) return Infinity;
  if (Math.abs(p.z - FEET - pt.z) >= 300) return Infinity;
  return Math.hypot(p.x - pt.x, p.y - pt.y);
}
// เผื่อระยะตอนส่งข้อมูลช้า 150 ซม.
const nearPoint = (player, pt) => distTo(player, pt) <= rangeOf(pt) + 150;

// ทำคำสั่งเปลี่ยนชุดของแต่ละคนทีละอัน (ลองดู / ถอดคืน ไม่ซ้อนกัน)
const chains = new Map();
function queued(player, fn) {
  const prev = chains.get(player.id) || Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  chains.set(player.id, next);
  next.finally(() => { if (chains.get(player.id) === next) chains.delete(player.id); }).catch(() => {});
  return next;
}

// ---------------------------------------------------------------------
// ใส่ / ถอด gear ของเกม (ทุกอย่างเป็น Promise)
// ---------------------------------------------------------------------
const errText = (e) => (e && (e.code || e.message)) || String(e || "");
const rawNative = (player, slot) => { try { return player.gear.available(slot) || []; } catch { return []; } };
// v1.12.0 ชุดตัวแทนที่ถืออยู่ = นับเป็นชุดหน้าตา (ดู LOOKS)
const nativeOf = (player, slot) => rawNative(player, slot).map((g) => (g && lookOfHost(g.itemId) ? { ...g, itemId: lookOfHost(g.itemId) } : g));
function equippedMap(player) { try { return player.gear.equipped() || {}; } catch { return {}; } }
function wornId(player, slot) {
  const m = equippedMap(player);
  const key = Object.keys(m).find((k) => k.toLowerCase() === slot.toLowerCase());
  const g = key ? m[key] : null;
  if (!g || !g.itemId) return null;
  const lk = lookOfHost(g.itemId);
  return lk ? { ...g, itemId: lk } : g;
}
const ownsNative = (player, id) => nativeOf(player, slotOf(id)).some((g) => g && g.itemId === id);
const gearReady = (player) => { try { return !!player.gear && player.gear.slots().length > 0; } catch { return false; } };
function giveNative(player, id) {
  if (isLook(id)) { if (!hostOf(id)) return Promise.reject(new Error(LOOK_WAIT)); id = hostOf(id); }
  return new Promise((resolve, reject) => {
    try {
      player.inventory.give(id, 1, { identified: true }, async (e, r) => {
        if (e) return reject(e);
        try { if (r && r.revision) await player.inventory.waitForRevision(r.revision); } catch { /* ใส่ต่อได้ */ }
        resolve();
      });
    } catch (e) { reject(e); }
  });
}
function equipP(player, id, variation) {
  return new Promise((resolve, reject) => {
    try { player.gear.equip(id, variation ? { variation } : {}, (e) => (e ? reject(e) : resolve())); } catch (e) { reject(e); }
  });
}
function unequipP(player, slot) {
  return new Promise((resolve, reject) => {
    try { player.gear.unequip(slot, (e) => (e && e.code !== "GEAR_SLOT_EMPTY" ? reject(e) : resolve())); } catch (e) { reject(e); }
  });
}
// v1.8.1 ถอดชุดช่องนี้ · คืนรหัสชุดที่ยังอยู่ในช่องหลังถอด = ชุดตั้งต้นที่เกมใส่ให้เอง (ช่องชุดว่างไม่ได้) หรือ "" ถ้าว่างจริง
async function takeOff(player, slot) {
  await unequipP(player, slot);
  const w = wornId(player, slot);
  return w ? w.itemId : "";
}
function removeOne(player, id) {
  if (isLook(id)) return removeAll(player, hostOf(id));
  return new Promise((resolve) => { try { player.inventory.remove(id, 1, {}, () => resolve()); } catch { resolve(); } });
}
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
// ---------------------------------------------------------------------
// v1.12.0 ชุดหน้าตา: เกมไม่ยอมให้ถือชุดรหัสนี้ตรง ๆ (GEAR_NOT_OWNED) = ให้ชุดอื่นที่ไม่มีใครใช้เป็นตัวแทน
// แล้วสั่งให้ตัวแทนโชว์หน้าตาเป็นชุดนี้ (appearanceOverride ของ ArcaneMP) · ข้อมูลร้าน ตู้ เซต จำเป็นรหัสชุดหน้าตาเสมอ
// ตัวแทนหาให้ตอนแอดมินลองครั้งแรก (ลองใส่ในเมนู หรือ /vesttest) แล้วจำใน settings.lookHosts
// ---------------------------------------------------------------------
const VEST = "Outfit_076_Legendary";
const LOOKS = new Map([[VEST, ""]]);   // รหัส -> เพศที่ใส่ได้ ("" = ทั้งสองเพศ) · v1.15.0 076 มีแบบผู้ชายแล้ว (portkey_models 1.0.23)
// v1.13.0 ชุดเอี๊ยม + ผ้าคลุมไหล่ + เบเรต์ (portkey_models 1.0.18 วางทับชุดเดิมของเกม): ใส่แบบเดียวกับชุดกั๊ก (รอให้ขึ้นบนตัว ลองซ้ำ ขึ้นแล้วค่อยหักเงิน)
// ยังไม่เคยลอง = ใช้รหัสจริงไปก่อน คนที่มีชุดเดิมอยู่แล้วใส่ได้ตามปกติ
const SET = [{ slot: "Outfit", rx: /^Outfit_106_[A-Za-z]+$/, en: "Dress" }, { slot: "Back", rx: /^Back_006_[A-Za-z]+$/, en: "Cape" }, { slot: "Head", rx: /^Head_046_[A-Za-z]+$/, en: "Beret" }];
// v1.16.0 ชุดแขนยาว + ถุงน่อง (portkey_models 1.0.24 วางทับ Outfit_054 หญิง · ชายได้เสื้อไหมพรมเดิมของเกม)
const LONG = { slot: "Outfit", rx: /^Outfit_054_[A-Za-z]+$/, en: "Dress" };
// เลขชุดของคำสั่ง /dress1 /dress2 /dress3 (ชุดใหม่เพิ่มต่อท้ายที่นี่)
const DRESS = {
  1: { items: [{ slot: "Outfit", id: VEST, en: "Dress" }], F: "summer vest dress, short sleeves, socks", M: "summer vest, short sleeves, plain shorts" },
  2: { items: SET, F: "tartan skirt dress, short cape, beret", M: "vest + tie + tartan trousers, black cape, beret" },
  3: { items: [LONG], F: "vest dress, long sleeves, tights", M: "the game's own winter sweater (dress 3 is for girls)" },
};
const dressNo = (id) => Object.keys(DRESS).find((k) => DRESS[k].items.some((x) => (x.id ? x.id === id : x.rx.test(String(id || ""))))) || "";
function setPiece(id) { return [...SET, LONG].find((x) => x.rx.test(String(id || ""))) || null; }
const LOOK_WAIT = "ชุดนี้ยังใส่ไม่ได้ รอแอดมินลองใส่ให้ผ่านก่อน";
if (!settings.lookHosts || typeof settings.lookHosts !== "object") settings.lookHosts = {};
for (const k of Object.keys(settings.lookHosts)) if (!isLook(k) || !isGear(settings.lookHosts[k]) || slotOf(settings.lookHosts[k]) !== slotOf(k)) delete settings.lookHosts[k];
function isLook(id) { return LOOKS.has(String(id || "")) || !!setPiece(id); }
const lookTested = (id) => !!settings.lookHosts[id];
function hostOf(id) { return settings.lookHosts[id] || (setPiece(id) ? String(id) : ""); }
function lookOfHost(id) { return id ? Object.keys(settings.lookHosts).find((k) => settings.lookHosts[k] === id) || "" : ""; }
const rowsOf = (player, id) => { try { return (player.inventory.list() || []).filter((x) => x && x.itemId === id); } catch { return []; } };
// เอาออกทุกตัว (ชุดซ้ำนับแยกตัว)
async function removeAll(player, id) {
  if (!id) return;
  const n = Math.max(rowsOf(player, id).length, rawNative(player, slotOf(id)).filter((g) => g && g.itemId === id).length);
  if (n) await new Promise((resolve) => { try { player.inventory.remove(id, n, {}, () => resolve()); } catch { resolve(); } });
}
const rawWorn = (player, slot) => { const m = equippedMap(player), k = Object.keys(m).find((x) => x.toLowerCase() === slot.toLowerCase()); return (k && m[k] && m[k].itemId) || ""; };
// ใส่ตัวแทนอยู่ และโชว์หน้าตาถูกตัว
function lookShown(player, id, h = hostOf(id)) {
  if (!h || rawWorn(player, slotOf(id)) !== h) return false;
  return h === id || rowsOf(player, h).some((x) => x.equipped && String(x.appearanceOverride || "").toLowerCase() === id.toLowerCase());
}
// v1.12.1 เครื่องผู้เล่นบอกว่าใส่อยู่ไหม: true / false / null = ไม่รู้ (อ่านไม่ได้)
function lookOnGame(player, id, h) {
  let rows = null;
  try { rows = player.inventory.native(); } catch { return null; }
  if (!Array.isArray(rows) || !rows.length) return null;
  return rows.some((x) => x && x.itemId === h && x.equipped !== false && (h === id || x.appearanceOverride === undefined || String(x.appearanceOverride).toLowerCase() === id.toLowerCase()));
}
// รอจนชุดขึ้นบนตัว (เกมตอบช้าได้หลายวินาที) · refused = เกมเพิ่งตอบว่าไม่สำเร็จ ต้องถามเครื่องผู้เล่นด้วยว่าขึ้นจริง
async function waitLook(player, id, h, refused, ms) {
  for (let i = 0; i <= ms / LOOK_STEP; i++) {
    if (i) await wait(LOOK_STEP);
    if (player.connected === false) return false;
    if (lookShown(player, id, h) && (!refused || lookOnGame(player, id, h) !== false)) return true;
  }
  return false;
}
const LOOK_STEP = 250, LOOK_MS = 4000;
let lookFail = "";   // ครั้งล่าสุดที่ใส่ไม่ขึ้น (อ่านด้วย /vesttest)
// ให้ชิ้นใหม่แบบใส่มาเลย + โชว์หน้าตา (หน้าตาตั้งได้เฉพาะชิ้นที่ใส่อยู่) · คืน "" ถ้าสำเร็จ หรือข้อความผิดพลาด
// v1.12.1 เกมตอบว่าไม่สำเร็จ (NATIVE_APPLY_FAILED / TIMEOUT) ไม่ได้แปลว่าไม่ขึ้นเสมอไป = ดูบนตัวก่อนตัดสิน
async function dressLook(player, id, h, ms = LOOK_MS) {
  await removeAll(player, h);
  let sent = false;
  let bad = await new Promise((resolve) => {
    try {
      player.inventory.give(h, 1, { identified: true, equipped: true, ...(h === id ? {} : { appearanceOverride: id }) }, async (e, r) => {
        if (e) return resolve(errText(e));
        sent = true;
        try { if (r && r.revision) await player.inventory.waitForRevision(r.revision); resolve(""); } catch (x) { resolve(errText(x) || "NOT_APPLIED"); }
      });
    } catch (e) { resolve(errText(e)); }
  });
  if (!sent) return bad;
  const refused = !!bad;
  if (await waitLook(player, id, h, refused, ms)) return "";
  // ได้ชุดแล้วแต่ยังไม่ได้ใส่ = สั่งใส่ตรง ๆ
  if (player.connected !== false && rawWorn(player, slotOf(id)) !== h && rowsOf(player, h).length) {
    try { await equipP(player, h); if (await waitLook(player, id, h, refused, 1500)) return ""; } catch (e) { bad = bad || errText(e); }
  }
  return bad || (rawWorn(player, slotOf(id)) === h ? "LOOK_NOT_SHOWN" : "NOT_WORN");
}
// v1.12.1 ใส่ไม่ขึ้น = ลองซ้ำให้เอง 1 รอบ (เกมไม่รับของ = เผื่อช่องเก็บชุดเต็ม 20 ขยายให้ก่อน)
async function dressTwice(player, id, h) {
  let bad = await dressLook(player, id, h);
  if (!bad || player.connected === false) return bad;
  const first = bad;
  if (/^NATIVE_/.test(bad)) { try { const c = player.inventory.gearCapacity; if (c === null || c < 200) player.inventory.gearCapacity = 200; } catch { /* รุ่นเก่า */ } }
  await wait(1000);
  bad = await dressLook(player, id, h);
  if (bad) {
    const on = lookOnGame(player, id, h);
    lookFail = `${nameOf(player)}: ${first}, then ${bad} · server says worn: ${rawWorn(player, slotOf(id)) || "none"} · game shows it: ${on === null ? "unknown" : on ? "yes" : "no"} · gear held: ${rawNative(player, slotOf(id)).length}`;
    console.warn(`[${RES}] look ${id} not worn: ${lookFail}`);
  }
  return bad;
}
async function wearLook(player, id) {
  const h = hostOf(id);
  if (!h) throw new Error(LOOK_WAIT);
  if (lookShown(player, id, h)) return;
  const before = wornId(player, slotOf(id));
  const bad = await dressTwice(player, id, h);
  if (!bad) return;
  // ไม่ขึ้นจริง = เก็บชิ้นที่ให้ไปออก แล้วใส่ชุดเดิมคืน
  await removeAll(player, h);
  if (before && before.itemId !== id) { try { await equipP(player, before.itemId, before.variation); } catch { /* ไม่เป็นไร */ } }
  throw Object.assign(new Error(bad), { th: "เกมของคุณยังใส่ชุดนี้ไม่ขึ้น รอสักครู่แล้วกดใหม่ ถ้ายังไม่ได้ให้ออกเกมแล้วเข้าใหม่" });
}
// รหัสที่มีคนใช้อยู่แล้ว (ขาย ซื้อ จำไว้ เซต ชุดประจำปี ชุดบิน ชุดพื้นฐาน) เอามาเป็นตัวแทนไม่ได้
function usedGear(slot) {
  const used = new Set(), eat = (x) => { if (typeof x === "string") used.add(x); else if (x && typeof x === "object") Object.values(x).forEach(eat); };
  [linesData, playersData, setsData, yearData, flyData].forEach(eat);
  try { const d = dorm(); if (d && typeof d.baseOutfit === "function") { eat(d.baseOutfit("M")); eat(d.baseOutfit("F")); } } catch { /* ไม่มีชุดพื้นฐาน */ }
  for (const p of allOnline()) for (const g of rawNative(p, slot)) if (g) used.add(g.itemId);
  return used;
}
function hostChoices(id) {
  const slot = slotOf(id), used = usedGear(slot), off = new Set([...hiddenOf("M"), ...hiddenOf("F")]);
  return ((gameGear() || {})[slot] || []).filter((x) => /^[A-Za-z]+_\d{3}_[A-Za-z]+$/.test(x) && !/_001_/.test(x) && !isLook(x) && !used.has(x) && !off.has(x))
    .sort((a, b) => /_Legendary$/.test(a) - /_Legendary$/.test(b));
}
// หาตัวแทนที่เกมยอมใส่และยอมโชว์หน้าตา (แอดมินลอง) · ลองรหัสจริงก่อน แล้วค่อยตัวแทน ไม่เกิน 6 ตัว · ชุดเดิมใส่คืนให้
async function findHost(player, id, note = () => {}) {
  if (lookTested(id)) return hostOf(id);
  const slot = slotOf(id), before = wornId(player, slot);
  let found = "";
  for (const h of [id, ...hostChoices(id).slice(0, 6)]) {
    const bad = h === id ? await dressTwice(player, id, h) : await dressLook(player, id, h, 2000);
    note(h, bad);
    if (!bad) found = h;
    await removeAll(player, h);
    if (found || player.connected === false) break;
  }
  if (before) { try { await equipP(player, before.itemId, before.variation); } catch { /* ไม่เป็นไร */ } }
  if (found) { settings.lookHosts[id] = found; save("settings"); ownCatalog = null; console.log(`[${RES}] look ${id}: worn through ${found}`); }
  return found;
}
// ชุดที่กำลังลอง (ยังไม่ได้ซื้อ) อยู่ในกระเป๋าเกมชั่วคราว: ไม่นับว่ามีแล้ว
const trials = new Map();   // player.id -> { id, slot, prev, had }
const trialOnly = (player, id) => { const t = trials.get(player.id); return !!(t && t.id === id && !t.had); };
const ownedList = (player) => { const r = rec(player); return r ? r.owned : []; };
// ชิ้นของชุดการบินที่ให้ไว้ชั่วคราว (ไม่ได้ซื้อ) ไม่นับว่ามี ไม่ขึ้นในตู้
const flyOnly = (player, id) => { const r = rec(player); return !!(r && r.fly && Array.isArray(r.fly.given) && r.fly.given.includes(id)); };
const owns = (player, id) => ownedList(player).includes(id) || (!isCharm(id) && ownsNative(player, id) && !trialOnly(player, id) && !flyOnly(player, id));
// ---------------------------------------------------------------------
// v1.5.0 ของตกแต่ง: ที่ใส่อยู่จดไว้กับตัวละคร (rec.charms = { Ears, Wings, Mask }) · เกมลืมตอนหลุด/ออก เข้าใหม่ใส่ให้ใหม่
// ---------------------------------------------------------------------
const charmOn = new Map();   // player.id -> { slot: id } ที่สั่งเกมให้แสดงอยู่ตอนนี้
const canCharm = (player) => { try { return typeof player.setCosmetic === "function"; } catch { return false; } };
function charmsOf(player) { const r = rec(player); return (r && r.charms && typeof r.charms === "object" && r.charms) || {}; }
const charmWorn = (player, slot) => { const id = charmsOf(player)[slot]; return isCharm(id) && slotOf(id) === slot && owns(player, id) && fitsBody(player, id) ? id : ""; };
// ให้ตัวละครแสดงตรงกับที่จดไว้ (ชิ้นที่กำลังลองมาก่อน) · force = สั่งใหม่ทุกช่อง (เพิ่งเข้าเกม / resource เพิ่งเริ่ม)
function applyCharms(player, force) {
  if (!canCharm(player)) return false;
  const t = trials.get(player.id), on = force ? {} : charmOn.get(player.id) || {}, now = {};
  let fail = null;
  for (const s of CHARM_SLOTS) {
    // กำลังลองชุดของเกมช่องเดียวกัน = ซ่อนชุดม็อดช่องนั้นไว้ก่อน
    const id = t && t.charm && t.slot === s.id ? t.id : t && !t.charm && s.nat && t.slot === s.nat ? "" : charmWorn(player, s.id);
    if (!force && (on[s.id] || "") === id) { now[s.id] = id; continue; }
    try { player.setCosmetic(s.key, id ? { gear: id } : null); now[s.id] = id; } catch (e) { fail = e; now[s.id] = ""; }
  }
  charmOn.set(player.id, now);
  if (fail) throw fail;
  return true;
}
function applyCharmsQuiet(player, force) { try { return applyCharms(player, force); } catch (e) { console.warn(`[${RES}] accessories for ${nameOf(player)} failed: ${errText(e)}`); return false; } }
function clearCharms(player) {
  charmOn.delete(player.id);
  if (!canCharm(player)) return;
  for (const s of CHARM_SLOTS) { try { player.setCosmetic(s.key, null); } catch { /* ออกไปแล้ว */ } }
}
// v1.8.0 ชุดม็อดที่แสดงอยู่ช่องไหน = ถอดชุดของเกมช่องเดียวกันออก (จำไว้ใน rec.natHide) · เลิกแสดงแล้ว = ใส่คืน
async function syncNat(player) {
  const r = rec(player);
  if (!r || !gearReady(player)) return false;
  const shown = charmOn.get(player.id) || {}, t = trials.get(player.id);
  const hide = (r.natHide && typeof r.natHide === "object") ? r.natHide : {};
  let changed = false, lookChanged = false;
  for (const s of CHARM_SLOTS) {
    if (!s.nat) continue;
    const w = wornId(player, s.nat);
    if (shown[s.id]) {
      if (!w) continue;
      if (hide[s.nat] && hide[s.nat].auto && hide[s.nat].auto === w.itemId) continue;   // v1.8.1 ชุดตั้งต้นที่เกมใส่แทน ไม่ใช่ชุดของผู้เล่น
      const keep = !(t && !t.charm && t.slot === s.nat);
      if (keep) hide[s.nat] = { itemId: w.itemId, variation: w.variation || undefined };
      changed = true;
      try {
        const auto = await takeOff(player, s.nat); lookChanged = true;
        if (keep && auto && auto !== w.itemId) hide[s.nat].auto = auto;
      } catch (e) { console.warn(`[${RES}] hide ${s.nat} under mod gear: ${errText(e)}`); }
    } else if (hide[s.nat]) {
      if (t && !t.charm && t.slot === s.nat) continue;   // กำลังลองชุดของเกมช่องนี้อยู่
      const back = hide[s.nat]; delete hide[s.nat]; changed = true;
      if ((w && w.itemId !== back.auto) || !owns(player, back.itemId)) continue;
      try { await wear(player, back.itemId); lookChanged = true; } catch (e) { console.warn(`[${RES}] put ${back.itemId} back: ${errText(e)}`); }
    }
  }
  if (changed) { r.natHide = hide; save("players"); }
  if (lookChanged) snapLook(player);
  return changed;
}
const syncNatQuiet = (player) => syncNat(player).catch((e) => console.warn(`[${RES}] syncNat ${nameOf(player)}: ${errText(e)}`));
// ใส่ (id) หรือถอด ("") ของตกแต่งช่องนี้ แล้วจำไว้กับตัวละคร
function setCharm(player, slot, id) {
  const r = rec(player);
  if (!r) throw new Error("ตัวละครยังโหลดไม่เสร็จ");
  if (id && !canCharm(player)) throw new Error("เซิร์ฟนี้ยังใส่ของตกแต่งไม่ได้ (ต้องอัปเดต ArcaneMP)");
  const next = { ...charmsOf(player) };
  if (id) next[slot] = id; else delete next[slot];
  r.charms = next; save("players");
  applyCharms(player);
  return syncNatQuiet(player);
}
// ใส่ชิ้นที่เป็นของผู้เล่น (ถ้าในเกมหายไป เช่น เพิ่งเข้าเซิร์ฟ ให้คืนก่อนแล้วใส่)
async function wear(player, id) {
  if (isLook(id)) return wearLook(player, id);
  if (!ownsNative(player, id)) await giveNative(player, id);
  await equipP(player, id);
}
// ---------------------------------------------------------------------
// v1.4.0 จำชุดที่ใส่อยู่ทุกช่องไว้กับตัวละคร (รวมช่องที่ตั้งใจถอดไว้ = "")
// เข้าเกมใหม่ใส่ให้ตรงตามนี้ · Portkey_Dormitory เห็นว่ามีชุดที่จำไว้ = ไม่เติมชุดประจำบ้านทับ
// ---------------------------------------------------------------------
function snapLook(player) {
  const r = rec(player);
  if (!r || trials.has(player.id) || (r.fly && r.fly.on) || !gearReady(player)) return false;
  const look = {};
  for (const s of SLOTS) { const w = wornId(player, s.id); look[s.id] = w && isGear(w.itemId) ? w.itemId : ""; }
  r.look = look; r.lookAt = Date.now(); save("players");
  return true;
}
// ใส่ให้ตรงกับที่จำไว้ คืนจำนวนช่องที่เปลี่ยน · ชิ้นที่ไม่มีแล้ว = ปล่อยไว้แบบที่เป็นอยู่
async function restoreLook(player) {
  const r = rec(player);
  if (!r || !r.look || trials.has(player.id) || (r.fly && r.fly.on) || !gearReady(player)) return 0;
  let n = 0;
  for (const s of SLOTS) {
    if (!(s.id in r.look)) continue;
    const id = r.look[s.id], w = wornId(player, s.id), cur = w ? w.itemId : "";
    if (cur === id && !(isLook(id) && !lookShown(player, id))) continue;   // เข้าเกมใหม่แล้วหน้าตาหาย = ใส่ให้ใหม่
    try {
      if (!id) { await unequipP(player, s.id); n++; }
      else if (owns(player, id)) { await wear(player, id); n++; }
    } catch (e) { console.warn(`[${RES}] restore ${s.id} for ${nameOf(player)} failed: ${errText(e)}`); }
  }
  return n;
}

// ---------------------------------------------------------------------
// v1.18.0 ชุดที่คนอื่นเห็นต้องตรงกับชุดที่ใส่จริง
// เจ้าตัวเห็นชุดจากของในกระเป๋าเกม แต่คนอื่นเห็นจาก look.gear · ใส่หน้าตาที่บันทึกไว้กลับ (setLook) = ชุดเก่าที่ติดมากับหน้าตาไปโผล่ให้คนอื่นเห็น
// ไม่ตรง = ถอดแล้วใส่ชิ้นเดิมคืน เกมจะส่งชุดจริงให้ทุกคนใหม่ · แบบเดิมแก้แล้วไม่หาย 2 ครั้ง = หยุด (ไม่ถอดใส่วน)
// ---------------------------------------------------------------------
const SHOWN_MS = 2500, SHOWN_TRIES = 2, shownState = new Map();   // player.id -> { timer, tried: Map, fixed, fail }
const shownOf = (p) => { let s = shownState.get(p.id); if (!s) shownState.set(p.id, (s = { timer: null, tried: new Map(), fixed: 0, fail: "" })); return s; };
// "GA_Outfit_014_F" / "Outfit_014_Common" -> { slot: "outfit", n: 14 } · อ่านไม่ออก = null (ไม่ตัดสิน)
const gearNo = (id) => { const m = /^(?:GA_)?([A-Za-z]+)_(\d+)(?:_|$)/.exec(String(id || "")); return m ? { slot: m[1].toLowerCase(), n: Number(m[2]) } : null; };
/** ช่องที่คนอื่นเห็นไม่ตรงกับที่ใส่จริง [{ slot, real, seen }] · null = ยังอ่านไม่ได้ */
function shownDiff(player) {
  let look = null;
  try { look = typeof player.getLook === "function" ? player.getLook() : null; } catch { look = null; }
  if (!look || !look.presets || !Object.keys(look.presets).length || !Array.isArray(look.gear) || !gearReady(player)) return null;
  const seen = {}; for (const g of look.gear) { const k = gearNo(g); if (k) seen[k.slot] = { n: k.n, id: g }; }
  const out = [];
  for (const { id: slot } of SLOTS) {
    const w = wornId(player, slot), s = seen[slot.toLowerCase()];
    if (w && w.itemId) {
      const k = gearNo(w.itemId); if (!k || k.slot !== slot.toLowerCase()) continue;   // ชุดม็อดที่รหัสไม่มีเลข = เทียบไม่ได้
      if (!s || s.n !== k.n) out.push({ slot, real: w.itemId, seen: s ? s.id : "" });
    } else if (s && slot !== "Face" && !(slot === "Outfit" && s.n === 1)) out.push({ slot, real: "", seen: s.id });   // แว่นของหน้าตา / ชุดชั้นในตั้งต้น = ปกติ
  }
  return out;
}
const creatorBusy = (player) => { try { const c = Exports.get("Portkey_creator", "api"); return !!(c && typeof c.editing === "function" && c.editing(player)); } catch { return false; } };
const animalNow = (player) => { try { return typeof player.getAnimalForm === "function" && !!player.getAnimalForm(); } catch { return false; } };
function checkShownSoon(player) {
  if (!player || player.connected === false) return;
  const s = shownOf(player);
  clearTimeout(s.timer);
  s.timer = setTimeout(() => { s.timer = null; queued(player, () => fixShown(player)).catch((e) => console.error(`[${RES}] check shown outfit of ${nameOf(player)} failed: ${errText(e)}`)); }, SHOWN_MS);
}
async function fixShown(player) {
  if (player.connected === false || !recKey(player)) return false;
  if (trials.has(player.id) || busy.has(player.id) || openUi.has(player.id) || pendingLook.has(player.id) || creatorBusy(player) || animalNow(player)) return false;   // กำลังแต่งตัวอยู่: ปิดแล้วเช็กใหม่เอง
  const s = shownOf(player), diff = shownDiff(player);
  if (!diff) return false;
  if (!diff.length) { s.fail = ""; return false; }
  const key = JSON.stringify(diff), n = s.tried.get(key) || 0;
  const what = diff.map((d) => `${d.slot}: wears ${d.real || "nothing"}, others saw ${d.seen || "nothing"}`).join(" / ");
  if (n >= SHOWN_TRIES) { if (s.fail !== what) { s.fail = what; console.error(`[${RES}] ${nameOf(player)}: outfit still differs for other players after ${n} tries (${what})`); } return false; }
  s.tried.set(key, n + 1);
  // ถอดใส่เฉพาะช่องที่ต่าง · ต่างแค่ช่องที่ไม่ได้ใส่อะไร = ขยับชิ้นอื่นหนึ่งชิ้น เกมส่งชุดทั้งตัวใหม่
  let slots = diff.filter((d) => d.real).map((d) => d.slot);
  if (!slots.length) slots = SLOTS.map((x) => x.id).filter((x) => wornId(player, x)).sort((a, b) => (a === "Outfit") - (b === "Outfit")).slice(0, 1);
  let done = 0;
  for (const slot of slots) {
    const w = wornId(player, slot); if (!w) continue;
    try { await unequipP(player, slot); } catch (e) { console.warn(`[${RES}] resend ${slot} of ${nameOf(player)}: take off failed: ${errText(e)}`); continue; }
    const back = () => (isLook(w.itemId) ? wear(player, w.itemId) : equipP(player, w.itemId, w.variation));
    try { await back(); done++; } catch { await wait(700); try { await back(); done++; } catch (e) { console.error(`[${RES}] resend ${slot} of ${nameOf(player)}: could not put ${w.itemId} back: ${errText(e)}`); } }
  }
  if (done) { s.fixed++; console.log(`[${RES}] ${nameOf(player)}: sent the real outfit to other players again (${what})`); checkShownSoon(player); }
  return done > 0;
}
for (const ev of ["playerAppearanceChanged", "playerGearChanged"]) Events.on(ev, checkShownSoon);

// ---------------------------------------------------------------------
// ลองใส่ (ร้านชุด / แอดมินลองก่อนวางขาย): ใส่ชั่วคราว ปิดร้านแล้วคืนชิ้นเดิม
// ---------------------------------------------------------------------
async function endTrial(player, keep) {
  const t = trials.get(player.id);
  if (!t) return;
  trials.delete(player.id);
  const r = rec(player);
  if (r) { r.trial = null; save("players"); }
  if (t.charm) { if (keep) await setCharm(player, t.slot, t.id); else { applyCharmsQuiet(player); await syncNatQuiet(player); } return; }
  // v1.8.0 ซื้อชุดของเกมที่ลองอยู่ = เลิกใส่ชุดม็อดช่องเดียวกัน
  const ms = MOD_SLOT_OF(t.slot);
  if (keep) { if (charmsOf(player)[ms]) await setCharm(player, ms, ""); else applyCharmsQuiet(player); return; }
  try { if (t.prev && isLook(t.prev.itemId)) await wear(player, t.prev.itemId); else if (t.prev) await equipP(player, t.prev.itemId, t.prev.variation); else await unequipP(player, t.slot); } catch { /* ไม่เป็นไร */ }
  applyCharmsQuiet(player);
  await syncNatQuiet(player);
  const mine = () => ownedList(player).includes(t.id);
  if (!t.had && !mine()) {
    await removeOne(player, t.id);
    // เอาออกไม่สำเร็จ (เกมยังไม่อัปเดต) = ลองอีกครั้ง
    if (ownsNative(player, t.id)) { await wait(1000); if (!mine() && ownsNative(player, t.id)) await removeOne(player, t.id); }
  }
}
async function tryOn(player, id) {
  await endTrial(player, false);
  const slot = slotOf(id);
  if (isCharm(id)) {
    if (!canCharm(player)) throw new Error("เซิร์ฟนี้ยังใส่ของตกแต่งไม่ได้ (ต้องอัปเดต ArcaneMP)");
    trials.set(player.id, { id, slot, charm: true, prev: null, had: owns(player, id) });
    try { applyCharms(player); } catch (e) { trials.delete(player.id); applyCharmsQuiet(player, true); throw e; }
    await syncNatQuiet(player);
    return;
  }
  const had = owns(player, id);
  const prev = wornId(player, slot);
  const t = { id, slot, prev: prev ? { itemId: prev.itemId, variation: prev.variation } : null, had };
  trials.set(player.id, t);
  const r = rec(player);
  if (r) { r.trial = { id, had }; save("players"); }
  try {
    await wear(player, id);
    applyCharmsQuiet(player);
  } catch (e) {
    await endTrial(player, false);
    throw e;
  }
}
// ออกเกมระหว่างลองใส่: เข้ามาใหม่ เอาชิ้นที่ลองออก
function cleanupTrial(player) {
  const r = rec(player);
  if (!r || !r.trial) return;
  const t = r.trial;
  r.trial = null; save("players");
  if (!t.had && !r.owned.includes(t.id) && ownsNative(player, t.id)) { unequipP(player, slotOf(t.id)).catch(() => {}).then(() => removeOne(player, t.id)); }
}

// ---------------------------------------------------------------------
// หน้าร้าน / หน้าตู้
// ---------------------------------------------------------------------
const openUi = new Map();   // player.id -> { mode: "shop"|"wardrobe"|"barber", shopId?, pointId? }
const slotsView = () => SLOTS.map((s) => ({ id: s.id, th: s.th, icon: s.icon, img: bagImgUrl(settings.icons.wheel[s.id]) }));
const charmSlotsView = () => CHARM_SLOTS.map((s) => ({ id: s.id, th: s.th, icon: s.icon, ...(s.nat ? { nat: s.nat } : {}) }));
function shopView(player, shopId) {
  const b = bag(), shop = shopById(shopId), house = houseOf(player);
  const t = trials.get(player.id);
  let money = 0, currency = "";
  try { money = b ? b.money(player) : 0; currency = b && b.currency ? b.currency() : ""; } catch { /* ไม่เป็นไร */ }
  return {
    mode: "shop", title: shop ? shop.name : "ร้านชุด", slots: slotsView(), charmSlots: charmSlotsView(), money, currency, house, year: yearOf(player), who: whoOf(player),
    items: linesOf(shopId).filter((x) => shopSees(player, x)).map((x) => ({ id: x.id, slot: slotOf(x.id), name: x.name || prettyGear(x.id), price: x.price, owned: owns(player, x.id), houses: x.houses, years: x.years || [], pic: picOf(x.id), other: !forPlayer(x, player) })),
    trying: t ? t.id : "",
  };
}
function wardrobeItems(player) {
  const mine = ownedList(player);
  const out = [];
  for (const s of SLOTS) {
    const ids = new Set([...nativeOf(player, s.id).map((g) => g && g.itemId).filter((id) => isGear(id) && !trialOnly(player, id) && !flyOnly(player, id)), ...mine.filter((id) => slotOf(id) === s.id)].filter((id) => fitsBody(player, id)));
    const worn = wornId(player, s.id);
    for (const id of ids) out.push({ id, slot: s.id, name: gearName(id), worn: !!(worn && worn.itemId === id), pic: picOf(id) });
  }
  for (const id of CHARMS.keys()) if (mine.includes(id) && fitsBody(player, id)) out.push({ id, slot: slotOf(id), name: gearName(id), worn: charmWorn(player, slotOf(id)) === id, pic: picOf(id) });
  return out;
}
function setsOf(player) {
  const k = recKey(player);
  if (!k) return [];
  return Object.entries(setsData).filter(([, s]) => s.owner === k)
    .map(([id, s]) => ({ id, name: s.name, count: Object.values(s.gear).filter(Boolean).length, inBag: !!s.bag, at: s.at || 0 }))
    .sort((a, b) => a.at - b.at);
}
function wardrobeView(player, pt) {
  return { mode: "wardrobe", who: whoOf(player), title: pt ? pt.name : "ตู้เสื้อผ้า", slots: slotsView(), charmSlots: charmSlotsView(), items: wardrobeItems(player), sets: setsOf(player), maxSets: settings.maxSets };
}
function pushUi(player) {
  const o = openUi.get(player.id);
  if (!o || o.mode === "barber") return;
  send(player, "pkclo:ui", o.mode === "shop" ? shopView(player, o.shopId) : wardrobeView(player, pointById(o.pointId)));
}
function pushShopViewers(shopId) { for (const pl of allOnline()) { const o = openUi.get(pl.id); if (o && o.mode === "shop" && (!shopId || o.shopId === shopId)) pushUi(pl); } }
// ยังเปิดหน้านี้อยู่ และยืนอยู่ที่ร้าน/ตู้จริงไหม
function uiAt(player, mode) {
  const o = openUi.get(player.id);
  if (!o || o.mode !== mode) return null;
  if (mode === "shop") {
    if (!shopById(o.shopId) || !nearShop(player, o.shopId)) { toast(player, "ต้องอยู่ที่ร้านชุดถึงจะทำได้", false); return null; }
    return o;
  }
  const pt = pointById(o.pointId);
  if (!pt || !nearPoint(player, pt)) { toast(player, "ต้องอยู่ที่ตู้เสื้อผ้าถึงจะทำได้", false); return null; }
  return o;
}
const busy = new Set();     // player.id ที่กำลังเปลี่ยนชุด (กันกดรัว)
async function guarded(player, fn) {
  if (busy.has(player.id)) return toast(player, "รอสักครู่ กำลังเปลี่ยนชุด", false);
  busy.add(player.id);
  try { await fn(); } catch (e) { toast(player, (e && e.th) || `ทำไม่ได้: ${errText(e)}`, false); } finally { busy.delete(player.id); pushUi(player); }
}
// เปิดร้านชุด (Portkey_Shop เรียกตอนผู้เล่นกด E ที่ NPC ร้านประเภท "ร้านชุด") คืนข้อความผิดพลาด หรือ null
function openShop(player, shopId) {
  shopId = String(shopId || "");
  if (!shopById(shopId)) return "ร้านนี้ไม่ใช่ร้านชุดแล้ว";
  if (!recKey(player)) return "ตัวละครยังโหลดไม่เสร็จ ลองใหม่อีกครั้ง";
  if (!gearReady(player)) return "ตัวละครยังโหลดไม่เสร็จ ลองใหม่อีกครั้ง";
  if (openUi.has(player.id) && openUi.get(player.id).mode === "barber") return "ลุกจากเก้าอี้ร้านตัดผมก่อน";
  openUi.set(player.id, { mode: "shop", shopId });
  pushUi(player);
  return null;
}

onClient("pkclo:hello", (player) => pushMe(player));
onClient("pkclo:open", (player, p) => {
  const pt = pointById(String(p.id || ""));
  if (!pt) return;
  if (!nearPoint(player, pt)) return toast(player, "อยู่ไกลเกินไป", false);
  if (!recKey(player)) return toast(player, "ตัวละครยังโหลดไม่เสร็จ ลองใหม่อีกครั้ง", false);
  if (pt.kind === "barber") return openBarber(player, pt);
  if (!gearReady(player)) return toast(player, "ตัวละครยังโหลดไม่เสร็จ ลองใหม่อีกครั้ง", false);
  openUi.set(player.id, { mode: pt.kind, pointId: pt.id });
  pushUi(player);
});
onClient("pkclo:closed", (player) => {
  const o = openUi.get(player.id);
  openUi.delete(player.id);
  if (o && o.mode === "barber") { freeSeat(player); return; }
  queued(player, () => endTrial(player, false)).catch(() => {}).then(() => checkShownSoon(player));
});

// ---- ร้านตัดผม: นั่งเก้าอี้ แล้วแก้ผม หนวด ผิวหน้า คิ้ว (ทำบนเครื่องผู้เล่นด้วย Creator ของ ArcaneMP) ----
const seatTaken = new Map();   // pointId -> player.id
function freeSeat(player) { for (const [k, v] of seatTaken) if (v === player.id) seatTaken.delete(k); }
function seatBusy(pt, player) {
  const who = seatTaken.get(pt.id);
  if (who === undefined || who === player.id) return false;
  const still = allOnline().some((x) => x.id === who) && openUi.get(who) && openUi.get(who).pointId === pt.id;
  if (!still) { seatTaken.delete(pt.id); return false; }
  return true;
}
function purse(player) {
  const b = bag();
  try { return { money: b ? b.money(player) : 0, currency: (b && b.currency && b.currency()) || "" }; } catch { return { money: 0, currency: "" }; }
}
function openBarber(player, pt) {
  if (!pt.seat) return toast(player, "แอดมินยังไม่ได้ตั้งที่นั่งของจุดนี้", false);
  if (seatBusy(pt, player)) return toast(player, "มีคนนั่งเก้าอี้ตัวนี้อยู่ รอสักครู่นะ", false);
  freeSeat(player);
  seatTaken.set(pt.id, player.id);
  openUi.set(player.id, { mode: "barber", pointId: pt.id });
  const w = purse(player);
  send(player, "pkclo:barber", { id: pt.id, title: pt.name, seat: pt.seat, price: settings.barberPrice, money: w.money, currency: w.currency });
}
// กดบันทึกในร้าน: หน้าตาที่เปลี่ยนครั้งต่อไป (ภายใน 25 วิ) เก็บลงตัวละครของ Foundations (ที่เดียวกับ Portkey_creator)
// v1.10.0 เก็บค่าตัดผมตอนกดบันทึก: จ่ายผ่านแล้วค่อยตอบ pkclo:barberOk ให้เครื่องผู้เล่นใช้หน้าตาใหม่ · จ่ายไม่ผ่าน = ยังนั่งอยู่ แก้ต่อหรือยกเลิกได้
const pendingLook = new Map();   // player.id -> { until, cid, paid }
onClient("pkclo:barberSave", (player) => {
  const o = openUi.get(player.id);
  if (!o || o.mode !== "barber") return;
  const no = (msg) => { toast(player, msg, false); send(player, "pkclo:barberOk", { ok: false }); };
  if (!o.paid) {
    const price = settings.barberPrice;
    if (price > 0) {
      const b = bag(); if (!b) return no("ระบบเงินยังไม่พร้อม (ไม่พบ Portkey_Bag)");
      const w = purse(player), cur = w.currency || "เงิน";
      if (w.money < price || !b.takeMoney(player, price)) return no(`${cur}ไม่พอ ค่าตัดผม ${price} (มี ${w.money})`);
    }
    o.paid = { n: price };
    pendingLook.set(player.id, { until: Date.now() + 25000, cid: charId(player), paid: price });
    log("clothesBarber", player, null, { point: (pointById(o.pointId) || {}).name || "", price });
  }
  send(player, "pkclo:barberOk", { ok: true });
});
/** จ่ายแล้วแต่เครื่องผู้เล่นใช้หน้าตาใหม่ไม่ได้ (หน้าต่างโดนปิดไปก่อน) = คืนเงิน และไม่บันทึกหน้าตา */
onClient("pkclo:barberCancel", (player) => {
  const pend = pendingLook.get(player.id); if (!pend) return;
  pendingLook.delete(player.id);
  const t = refundBarber(player, pend.paid); if (t) toast(player, `ยังไม่ได้เปลี่ยนหน้าตา${t}`);
});
/** บันทึกหน้าตาไม่ได้ = คืนค่าตัดผม · คืนข้อความต่อท้าย */
function refundBarber(player, n) {
  if (!(n > 0)) return "";
  try { const b = bag(); if (b) { b.addMoney(player, n, "คืนค่าตัดผม"); return ` · คืนเงิน ${n} แล้ว`; } } catch (e) { console.error(`[${RES}] barber refund failed: ${errText(e)}`); }
  return "";
}
async function saveLook(player, cid, look) {
  const core = hmpCore();
  if (!cid || !core || !core.metadata || typeof core.metadata.setCharacter !== "function") return false;
  // v1.14.0 แปลงร่างอยู่ (Portkey_creator 1.13.0) = เก็บลงร่างแปลง ไม่ทับหน้าตาจริง
  try { const cr = Exports.get("Portkey_creator", "api"); if (cr && typeof cr.saveFormLook === "function" && cr.saveFormLook(player, look)) return true; } catch { /* ไม่มี Portkey_creator */ }
  let next = look;
  // หน้าตาใหม่ไม่มีเพศตัวละคร (pronoun) ที่ Portkey_creator เก็บไว้ = ใส่ของเดิมคืน
  try {
    if (!next.pronoun && typeof core.metadata.getCharacter === "function") {
      const prev = await core.metadata.getCharacter(Number(cid), "look");
      if (prev && prev.pronoun && Number(next.version) >= 5) next = { ...next, pronoun: prev.pronoun };
    }
  } catch { /* ไม่เป็นไร */ }
  await core.metadata.setCharacter(Number(cid), "look", next);
  return true;
}
Events.on("playerAppearanceChanged", (player, look) => {
  const pend = player && pendingLook.get(player.id);
  if (!pend) return;
  if (Date.now() > pend.until) { pendingLook.delete(player.id); return; }
  if (!look || typeof look !== "object" || !look.presets || !Object.keys(look.presets).length) return;
  pendingLook.delete(player.id);
  Promise.resolve().then(() => saveLook(player, pend.cid, look))
    .then((ok) => toast(player, ok ? `บันทึกหน้าตาใหม่แล้ว ✂️${pend.paid > 0 ? ` (-${pend.paid})` : ""}` : `เปลี่ยนหน้าตาแล้ว (แต่ไม่พบ Foundations จึงยังไม่ได้บันทึกติดตัวละคร)${refundBarber(player, pend.paid)}`, ok))
    .catch((e) => { console.error(`[${RES}] save look for character ${pend.cid} failed: ${errText(e)}`); toast(player, `เปลี่ยนหน้าตาแล้ว แต่บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง${refundBarber(player, pend.paid)}`, false); });
});

// ---- ร้านชุด ----
function shopLine(player) {
  const o = uiAt(player, "shop");
  return o ? (id) => linesOf(o.shopId).find((x) => x.id === id) || null : null;
}
onClient("pkclo:try", (player, p) => {
  const find = shopLine(player); if (!find) return;
  const line = find(String(p.id || ""));
  if (!line || !shopSees(player, line)) return toast(player, "ร้านไม่มีชุดนี้แล้ว", false);
  const t = trials.get(player.id);
  if (t && t.id === line.id) return guarded(player, () => queued(player, () => endTrial(player, false)));   // กดซ้ำ = เลิกลอง
  guarded(player, () => queued(player, () => tryOn(player, line.id)));
});
onClient("pkclo:buy", (player, p) => {
  const o = uiAt(player, "shop"); if (!o) return;
  const line = linesOf(o.shopId).find((x) => x.id === String(p.id || ""));
  if (!line) return toast(player, "ร้านไม่มีชุดนี้แล้ว", false);
  if (!shopFits(player, line.id)) return toast(player, "ชิ้นนี้ใส่กับตัวละครของคุณไม่ได้", false);
  if (isCharm(line.id) && !canCharm(player)) return toast(player, "ตอนนี้ยังซื้อของตกแต่งไม่ได้ (เซิร์ฟต้องอัปเดต ArcaneMP)", false);
  if (isLook(line.id) && !hostOf(line.id)) return toast(player, LOOK_WAIT, false);
  if (!shopSees(player, line)) return toast(player, !forHouse(line, houseOf(player)) ? "ชุดนี้ขายเฉพาะบ้านอื่น" : `ชุดนี้ขายเฉพาะ${line.years.map(yearTh).join(" / ")}`, false);
  const b = bag();
  if (!b) return toast(player, "ระบบเงินยังไม่พร้อม (ไม่พบ Portkey_Bag)", false);
  const r = rec(player);
  if (!r) return toast(player, "ตัวละครยังโหลดไม่เสร็จ ลองใหม่อีกครั้ง", false);
  if (owns(player, line.id)) return toast(player, "คุณมีชุดนี้แล้ว (ชุดเดียวกันซื้อได้ครั้งเดียว)", false);
  const cur = b.currency ? b.currency() : "";
  if (b.money(player) < line.price) return toast(player, `${cur || "เงิน"}ไม่พอ ต้องใช้ ${line.price} (มี ${b.money(player)})`, false);
  guarded(player, () => queued(player, async () => {
    if (owns(player, line.id)) throw new Error("คุณมีชุดนี้แล้ว");
    // v1.12.1 ชุดหน้าตา: ต้องขึ้นบนตัวก่อนถึงหักเงิน
    if (isLook(line.id)) {
      const on = trials.get(player.id);
      if (!on || on.id !== line.id || !lookShown(player, line.id)) await tryOn(player, line.id);
      if (player.connected === false) return;
    }
    if (line.price > 0 && !b.takeMoney(player, line.price)) throw new Error("เงินไม่พอ");
    r.owned.push(line.id); save("players");
    const t = trials.get(player.id);
    try {
      if (t && t.id === line.id) { await endTrial(player, true); snapLook(player); forgetOff(player, slotOf(line.id)); }   // ลองอยู่ = ใส่ต่อเลย
      else if (!isCharm(line.id) && !ownsNative(player, line.id)) await giveNative(player, line.id);
    } catch (e) { console.warn(`[${RES}] give ${line.id} after buy failed: ${errText(e)} (will give again at the wardrobe)`); }
    log("clothesBuy", player, null, { shop: (shopById(o.shopId) || {}).name || o.shopId, gear: line.id, name: line.name, price: line.price });
    toast(player, `ซื้อ${line.name || prettyGear(line.id)}แล้ว (-${line.price}${cur ? " " + cur : ""}) · อยู่ในตู้เสื้อผ้า`);
  }));
});

// ---- ตู้เสื้อผ้า ----
onClient("pkclo:wear", (player, p) => {
  if (!uiAt(player, "wardrobe")) return;
  const id = String(p.id || "");
  if (!isItem(id) || !owns(player, id)) return toast(player, "คุณไม่มีชุดนี้", false);
  if (!fitsBody(player, id)) return toast(player, "ชิ้นนี้ใส่กับตัวละครของคุณไม่ได้", false);
  forgetOff(player, slotOf(id));   // ใส่ชิ้นใหม่แทน ให้ลืมชิ้นที่ถอดไว้ของช่องนั้น
  guarded(player, () => queued(player, async () => {
    if (isCharm(id)) return setCharm(player, slotOf(id), id);
    const ms = MOD_SLOT_OF(slotOf(id)), r = rec(player);
    if (r && r.natHide) { delete r.natHide[slotOf(id)]; save("players"); }
    if (charmsOf(player)[ms]) await setCharm(player, ms, "");
    await wear(player, id); snapLook(player);
  }));
});
onClient("pkclo:off", (player, p) => {
  const cs = CHARM_SLOT_IDS.find((s) => s === String(p.slot || ""));
  if (cs) return guarded(player, () => queued(player, async () => {
    const id = charmWorn(player, cs);
    if (!id) return;
    setOff(player, { ...offOf(player), [cs]: id });
    await setCharm(player, cs, "");
    pushWheel(player);
  }));
  const slot = SLOT_IDS.find((s) => s === String(p.slot || ""));
  if (!slot) return;
  guarded(player, () => queued(player, async () => {
    const w = wornId(player, slot);
    if (!w) return;
    const memo = offOf(player);
    memo[slot] = w.itemId;
    noteAuto(memo, slot, w.itemId, await takeOff(player, slot));
    snapLook(player);
    pushWheel(player);
  }));
});
onClient("pkclo:on", (player, p) => {
  const cs = CHARM_SLOT_IDS.find((s) => s === String(p.slot || ""));
  if (cs) return guarded(player, () => queued(player, async () => {
    const memo = offOf(player), id = memo[cs];
    if (!id || charmWorn(player, cs)) return;
    delete memo[cs];
    saveOff(player);
    if (!owns(player, id) || !fitsBody(player, id)) return toast(player, "คุณไม่มีชุดนี้แล้ว", false);
    await setCharm(player, cs, id);
    pushWheel(player);
  }));
  const slot = SLOT_IDS.find((s) => s === String(p.slot || ""));
  const memo = slot ? (offOf(player)) : {};
  const id = slot ? memo[slot] : null;
  if (!id) return;
  guarded(player, () => queued(player, async () => {
    if (wheelWorn(player, slot, memo)) return;
    if (!owns(player, id)) { delete memo[slot]; saveOff(player); return toast(player, "คุณไม่มีชุดนี้แล้ว", false); }
    await wear(player, id);
    delete memo[slot]; if (memo.auto) delete memo.auto[slot];
    snapLook(player);
    pushWheel(player);
  }));
});
// 2 แบบ: bag=true "บันทึกชุดเซต" (โชว์ในกระเป๋าด้วย คลิกขวาใส่ได้) · bag=false "บันทึก" (เก็บไว้ในตู้อย่างเดียว)
onClient("pkclo:setSave", (player, p) => {
  if (!uiAt(player, "wardrobe")) return;
  const k = recKey(player);
  if (!k) return toast(player, "ตัวละครยังโหลดไม่เสร็จ", false);
  const toBag = p.bag === true;
  if (toBag && !bagVirtualOk) return toast(player, "ต้องมี Portkey_Bag 2.7.0 ขึ้นไป ถึงจะเก็บเซตเข้ากระเป๋าได้", false);
  const name = clean(p.name, 24);
  if (!name) return toast(player, "ตั้งชื่อเซตก่อน", false);
  if (setsOf(player).length >= settings.maxSets) return toast(player, `เก็บเซตได้สูงสุด ${settings.maxSets} เซต ลบเซตเก่าก่อน`, false);
  const gear = {};
  for (const s of SLOTS) { const w = wornId(player, s.id); gear[s.id] = w && isGear(w.itemId) ? w.itemId : ""; }
  if (!Object.values(gear).some(Boolean)) return toast(player, "ยังไม่ได้ใส่อะไรเลย", false);
  const id = newId("s");
  setsData[id] = { owner: k, name, gear, at: Date.now(), bag: toBag };
  save("sets");
  log("clothesSet", player, null, { create: name, gear, bag: toBag });
  if (toBag) refreshBag(player);
  toast(player, toBag ? `บันทึกชุดเซต "${name}" แล้ว · อยู่ในกระเป๋า คลิกขวา > ใส่ชุดนี้` : `บันทึกชุด "${name}" แล้ว (ไม่ได้เก็บเข้ากระเป๋า)`);
  pushUi(player);
});
const mySet = (player, id) => { const s = setsData[id]; const k = recKey(player); return s && k && s.owner === k ? s : null; };
onClient("pkclo:setWear", (player, p) => {
  if (!uiAt(player, "wardrobe")) return;
  const id = String(p.id || "");
  if (!mySet(player, id)) return;
  guarded(player, () => queued(player, () => wearSet(player, id)));
});
onClient("pkclo:setDel", (player, p) => {
  if (!uiAt(player, "wardrobe")) return;
  const id = String(p.id || "");
  const s = mySet(player, id);
  if (!s) return;
  delete setsData[id]; save("sets");
  const r = rec(player);
  if (r && r.lastSet === id) { delete r.lastSet; save("players"); }
  if (s.bag) refreshBag(player);
  toast(player, `ลบเซต "${s.name}" แล้ว`);
  pushUi(player);
});
// ใส่ทั้งเซต: ชิ้นที่ไม่มีแล้วข้าม · ช่องที่เซตว่าง = ถอด
async function wearSet(player, setId, quiet) {
  const s = setsData[setId];
  if (!s) throw new Error("ไม่พบเซตนี้");
  let skipped = 0;
  for (const slot of SLOT_IDS) {
    const id = s.gear[slot] || "";
    const w = wornId(player, slot);
    if (quiet !== "load") forgetOff(player, slot);   // v1.16.1 ผู้เล่นเลือกใส่เซต = ลืมชิ้นที่ถอดค้างไว้
    if (!id) { if (w) { try { await unequipP(player, slot); } catch { /* ไม่เป็นไร */ } } continue; }
    if (w && w.itemId === id) continue;
    if (!owns(player, id)) { skipped++; continue; }
    try { await wear(player, id); } catch { skipped++; }
  }
  snapLook(player);
  // จำเซตที่ใส่ล่าสุด
  const r = rec(player);
  if (r && r.lastSet !== setId) { r.lastSet = setId; save("players"); }
  if (!quiet) toast(player, skipped ? `ใส่เซต "${s.name}" แล้ว (ข้าม ${skipped} ชิ้นที่คุณไม่มี)` : `ใส่เซต "${s.name}" แล้ว`);
  else if (quiet === "load") toast(player, `ใส่เซตชุดล่าสุด "${s.name}" ให้แล้ว`);
}
async function restoreLastSet(player) {
  const r = rec(player);
  const id = r && r.lastSet;
  if (!id) return;
  if (!mySet(player, id)) { delete r.lastSet; save("players"); return; }
  await wearSet(player, id, "load");
}

// ---------------------------------------------------------------------
// v1.1.0 ชุดประจำปี: ชุดของปีที่อยู่เข้าตู้ให้เอง · เลื่อนชั้น (ปีในบัตรเปลี่ยน) = ใส่ชุดประจำปีใหม่ให้ทันที
// ปีที่เห็นล่าสุดจดไว้ที่ตัวละคร (rec.year) · ครั้งแรกที่เห็น = ใส่เข้าตู้อย่างเดียว ไม่เปลี่ยนชุดที่ใส่อยู่
// ---------------------------------------------------------------------
// ใส่ชิ้นของชุดประจำปีเข้าตู้ (นับว่าเป็นของตัวละครนี้) คืนจำนวนชิ้นที่เพิ่งได้
function grantYear(player, year) {
  const r = rec(player);
  if (!r || !year) return 0;
  let n = 0;
  for (const id of Object.values(yearOutfit(year, houseOf(player), genderOf(player)))) if (!r.owned.includes(id)) { r.owned.push(id); n++; }
  if (n) save("players");
  return n;
}
// v1.6.0 ช่องที่ชุดปีเก่าตั้งไว้แต่ปีใหม่ไม่ได้ตั้ง = กลับไปใช้ชุดนักเรียนพื้นฐาน (หน้า ชุดนักเรียน › ทุกปี)
function yearFit(player, year, prev) {
  const h = houseOf(player), g = genderOf(player), fit = yearOutfit(year, h, g), old = prev ? yearOutfit(prev, h, g) : {};
  let base = {};
  try { const d = dorm(); if (h && d && typeof d.baseOutfit === "function") base = d.baseOutfit(g) || {}; } catch { /* ไม่มีชุดพื้นฐาน */ }
  const out = {};
  for (const sl of SLOT_IDS) { const w = old[sl] && !fit[sl] ? wornId(player, sl) : null; if (w && w.itemId === old[sl] && isGear(base[sl])) out[sl] = base[sl]; }
  return { ...out, ...fit };
}
async function wearYear(player, fit) {
  let skipped = 0;
  for (const id of Object.values(fit)) { forgetOff(player, slotOf(id)); try { await wear(player, id); } catch { skipped++; } }
  snapLook(player);
  // เซตล่าสุดเป็นชุดของปีเก่า = ไม่ใส่คืนตอนเข้าเกมครั้งหน้า
  const r = rec(player);
  if (r && r.lastSet) { delete r.lastSet; save("players"); }
  return { count: Object.keys(fit).length, skipped };
}
const yearBusy = new Set();
async function checkYear(player) {
  if (!player || player.connected === false || yearBusy.has(player.id)) return;
  if (!gearReady(player) || !recKey(player) || trials.has(player.id)) return;
  const y = yearOf(player), r = rec(player);
  if (!y || !r) return;
  const prev = Number(r.year) || 0;
  const got = grantYear(player, y);
  if (prev === y) { if (got) toast(player, `ชุดประจำ${yearTh(y)}เพิ่ม ${got} ชิ้น อยู่ในตู้เสื้อผ้าแล้ว`); return; }
  r.year = y; save("players");
  if (!prev) { if (got) say(player, `ชุดประจำ${yearTh(y)} ${got} ชิ้น อยู่ในตู้เสื้อผ้าแล้ว`); return; }
  const fit = yearFit(player, y, prev);
  if (!Object.keys(fit).length) { if (y > prev) say(player, `เลื่อนเป็น${yearTh(y)} แล้ว (ยังไม่มีชุดประจำปีนี้)`); return; }
  yearBusy.add(player.id);
  try {
    const res = await queued(player, () => wearYear(player, fit));
    log("clothesYear", player, null, { from: prev, to: y, gear: fit });
    say(player, `${y > prev ? "เลื่อน" : "เปลี่ยน"}เป็น${yearTh(y)} แล้ว เปลี่ยนเป็นชุดประจำ${yearTh(y)} ให้แล้ว${res.skipped ? ` (ใส่ไม่ได้ ${res.skipped} ชิ้น)` : ""} 🎓`);
    pushUi(player);
  } catch (e) { console.warn(`[${RES}] year outfit for ${nameOf(player)} failed: ${errText(e)}`); }
  finally { yearBusy.delete(player.id); }
}
// เช็กปีของทุกคนที่ออนไลน์ทุก 5 วินาที (Portkey_School ไม่มีเหตุการณ์ตอนเลื่อนชั้น · แอดมินแก้ปีในบัตรก็เปลี่ยนให้)
setInterval(() => { if (!school()) return; for (const p of allOnline()) checkYear(p).catch(() => {}); }, 5000);

// ---------------------------------------------------------------------
// v1.2.0 ชุดการบิน: ไอเท็มในกระเป๋า คลิกขวา > ใส่ชุดการบิน (จำชุดเดิมของช่องที่ตั้งไว้) · อีกครั้ง = ถอด ใส่ชุดเดิมคืน
// ชิ้นที่ผู้เล่นไม่มี ให้ในเกมชั่วคราว ถอดแล้วเอาคืน · ไอเท็มหายจากกระเป๋า = ถอดให้เอง
// ---------------------------------------------------------------------
const flyOutfit = (player) => flyData[genderOf(player)] || {};
const flying = (player) => { const r = rec(player); return !!(r && r.fly && r.fly.on); };
async function flyOn(player) {
  const r = rec(player);
  if (!r) throw new Error("ตัวละครยังโหลดไม่เสร็จ");
  if (r.fly && r.fly.on) return;
  const fit = flyOutfit(player);
  if (!Object.keys(fit).length) throw new Error(`แอดมินยังไม่ได้ตั้งชุดการบินของ${genderOf(player) === "F" ? "ผู้หญิง" : "ผู้ชาย"}`);
  await endTrial(player, false);
  const prev = {}, given = [];
  for (const [slot, id] of Object.entries(fit)) { const w = wornId(player, slot); prev[slot] = w && isGear(w.itemId) ? w.itemId : ""; if (!owns(player, id)) given.push(id); }
  r.fly = { on: true, prev, given }; save("players");
  let bad = 0;
  for (const id of Object.values(fit)) { try { await wear(player, id); } catch { bad++; } }
  log("clothesFly", player, null, { on: true, gear: fit });
  toast(player, `ใส่ชุดการบินแล้ว 🧹${bad ? ` (ใส่ไม่ได้ ${bad} ชิ้น)` : ""} · คลิกขวาที่ไอเท็มอีกครั้งเพื่อถอด`);
}
async function flyOff(player, why) {
  const r = rec(player);
  if (!r || !r.fly) return;
  const f = r.fly;
  r.fly = null; save("players");
  for (const [slot, id] of Object.entries(f.prev || {})) {
    try { if (id && owns(player, id)) await wear(player, id); else await unequipP(player, slot); } catch { /* ไม่เป็นไร */ }
  }
  // ชิ้นที่ให้ยืม (ตอนใส่ยังไม่มี) และยังไม่ได้ซื้อระหว่างนั้น = เอาคืน
  for (const id of f.given || []) if (!ownedList(player).includes(id) && ownsNative(player, id)) { const w = wornId(player, slotOf(id)); if (w && w.itemId === id) { try { await unequipP(player, slotOf(id)); } catch { /* ไม่เป็นไร */ } } await removeOne(player, id); }
  snapLook(player);
  log("clothesFly", player, null, { on: false, why: why || "" });
  toast(player, why === "item" ? "ไม่มีไอเท็มชุดการบินแล้ว ถอดชุดการบินให้แล้ว" : "ถอดชุดการบินแล้ว ใส่ชุดเดิมคืนให้แล้ว");
  pushUi(player);
}
function flyToggle(player) {
  if (!gearReady(player) || !recKey(player)) { toast(player, "ตัวละครยังโหลดไม่เสร็จ", false); return false; }
  try { const b = bag(); b && b.closeBag && b.closeBag(player); } catch { /* ไม่เป็นไร */ }
  const on = flying(player);
  guarded(player, () => queued(player, () => (on ? flyOff(player) : flyOn(player))));
  return true;
}
const flyCount = (player) => { try { const b = bag(); return b && typeof b.count === "function" ? Number(b.count(player, FLY_ITEM)) || 0 : 0; } catch { return 0; } };
// ทุก 15 วินาที: ใส่ชุดการบินอยู่ แต่ไอเท็มหายจากกระเป๋าแล้ว (ขาย / ให้คนอื่น / แอดมินยึด) = ถอดให้
setInterval(() => {
  if (!bag()) return;
  for (const p of allOnline()) if (gearReady(p) && recKey(p) && flying(p) && flyCount(p) <= 0) queued(p, () => flyOff(p, "item")).catch(() => {});
}, 15000);

// ---- วงล้อถอดชุด ----
// ชิ้นที่เพิ่งถอดจากวงล้อ (ต่อผู้เล่น ต่อช่อง) กดอีกครั้งเพื่อใส่คืน
// v1.16.1 จำกับตัวละคร (rec.off) ไม่ลืมตอนออกเกม · { ช่อง: รหัสที่ถอดไว้, auto: { ช่อง: ชุดตั้งต้นที่เกมใส่แทน } }
function offOf(player) {
  const r = rec(player);
  if (!r) return {};
  if (!r.off || typeof r.off !== "object" || Array.isArray(r.off)) r.off = {};
  return r.off;
}
function setOff(player, m) { const r = rec(player); if (!r) return; r.off = m; save("players"); }
function saveOff(player) { if (rec(player)) save("players"); }
// ผู้เล่นเลือกใส่ชุดใหม่ช่องนี้เอง = ลืมชุดที่ถอดค้างไว้ของช่องนั้น (รวมช่องชุดม็อดคู่กัน)
function forgetOff(player, slot) {
  const m = offOf(player), nat = natOf(slot) || slot;
  let ch = false;
  for (const k of [nat, MOD_SLOT_OF(nat), slot]) {
    if (m[k]) { delete m[k]; ch = true; }
    if (m.auto && m.auto[k]) { delete m.auto[k]; ch = true; }
  }
  if (ch) saveOff(player);
}
// ชุดที่เกม / หอพักใส่ให้เองตอนช่องว่าง (ชุดตั้งต้น Outfit_001 หรือชุดนักเรียนพื้นฐานของหอพัก)
function autoFill(player, slot, id) {
  if (!id) return false;
  if (slot === "Outfit" && /^Outfit_001_/.test(id)) return true;
  try { const d = dorm(); if (d && typeof d.baseOutfit === "function") { const b = d.baseOutfit(genderOf(player)) || {}; if (b[slot] === id) return true; } } catch { /* ไม่มีชุดพื้นฐาน */ }
  return false;
}
// v1.8.0 วงล้อ 8 ช่องตายตัว · ช่องหนึ่งรวมหลายชิ้น (ชุดของเกม + ชุดม็อด + ของตกแต่ง) · img = รูปที่แอดมินตั้ง หรือไอคอนเริ่มต้น ui/img/wheel
const WHEEL_SEGS = [
  { id: "Outfit", th: "ถอดชุด", name: "ชุด", parts: ["Outfit", "ModOutfit"], img: "outfit" },
  { id: "Back", th: "ถอดผ้าคลุม", name: "ผ้าคลุม", parts: ["Back", "ModBack"], img: "cape" },
  { id: "Head", th: "ถอดหมวก", name: "หมวก", parts: ["Head"], img: "hat" },
  { id: "Neck", th: "ถอดผ้าพันคอ", name: "ผ้าพันคอ", parts: ["Neck", "ModNeck"], img: "scarf" },
  { id: "Hand", th: "ถอดถุงมือ", name: "ถุงมือ", parts: ["Hand", "ModHand"], img: "hand" },
  { id: "Face", th: "ถอดแว่นตา", name: "แว่นตา / หน้ากาก", parts: ["Face", "ModFace", "Mask"], img: "glasses" },
  { id: "Ears", th: "ถอดหูแมว / เครื่องประดับหัว", name: "หูแมว / เครื่องประดับหัว", parts: ["Ears", "ModHead"], img: "ears" },
  { id: "Wings", th: "ถอดปีก / อุปกรณ์หลัง", name: "ปีก / อุปกรณ์หลัง", parts: ["Wings"], img: "wings" },
];
const WHEEL_IDS = WHEEL_SEGS.map((x) => x.id);
const isCharmSlot = (id) => CHARM_SLOT_IDS.includes(id);
const partWorn = (player, part) => (isCharmSlot(part) ? charmWorn(player, part) : ((wornId(player, part) || {}).itemId || ""));
// v1.8.1 ถอดชุดแล้วเกมใส่ชุดตั้งต้นให้เอง (memo.auto) = นับว่าช่องว่าง วงล้อขึ้น "กดเพื่อใส่คืน" และใส่ชุดเดิมทับได้
function noteAuto(memo, slot, removed, auto) {
  memo.auto = { ...(memo.auto || {}) };
  if (auto && auto !== removed) memo.auto[slot] = auto; else delete memo.auto[slot];
}
const wheelWorn = (player, part, memo) => {
  const id = partWorn(player, part);
  // v1.16.1 ชุดตั้งต้นที่เกม / หอพักใส่ให้ทีหลัง (ไม่ทันตอนถอด) ก็นับว่าช่องว่าง
  const off = memo && memo[part];
  return id && !isCharmSlot(part) && off && off !== id && owns(player, off) && fitsBody(player, off) && ((memo.auto && memo.auto[part] === id) || autoFill(player, part, id)) ? "" : id;
};
function pushWheel(player) {
  const memo = offOf(player);
  saveOff(player);   // v1.16.1 ทุกครั้งที่ถอด / ใส่คืน จบที่นี่ = เซฟที่จำไว้
  send(player, "pkclo:wheel", { slots: WHEEL_SEGS.map((g) => {
    const def = `img/wheel/${g.img}.png`, img = bagImgUrl(settings.icons.wheel[g.id]) || def;
    const on = g.parts.map((pt) => wheelWorn(player, pt, memo)).filter(Boolean);
    if (on.length) return { id: g.id, th: g.th, name: g.name, img, def, item: { id: on[0], name: on.map(gearName).join(" + ") } };
    const back = g.parts.map((pt) => memo[pt]).filter((id) => id && owns(player, id) && fitsBody(player, id));
    return { id: g.id, th: g.th, name: g.name, img, def, item: back.length ? { id: back[0], name: back.map(gearName).join(" + "), back: true } : null };
  }) });
}
// ถอดทุกชิ้นของช่องวงล้อนี้ (จำไว้ กดอีกครั้ง = ใส่คืน)
onClient("pkclo:segOff", (player, p) => {
  const g = WHEEL_SEGS.find((x) => x.id === String((p && p.slot) || ""));
  if (!g) return;
  guarded(player, () => queued(player, async () => {
    const memo = { ...(offOf(player)) };
    // ชุดม็อดก่อน (ถอดแล้วชุดของเกมที่ซ่อนไว้กลับมา) แล้วค่อยชุดของเกม = ช่องว่างจริง
    let did = false;
    for (const pt of g.parts.filter(isCharmSlot)) { const id = charmWorn(player, pt); if (!id) continue; memo[pt] = id; did = true; await setCharm(player, pt, ""); }
    if (!did) for (const pt of g.parts.filter((x) => !isCharmSlot(x))) {
      const w = wornId(player, pt);
      if (!w || !wheelWorn(player, pt, memo)) continue;   // ชุดตั้งต้นที่เกมใส่แทน ไม่ถอดซ้ำ (ไม่ให้ทับชุดที่จำไว้)
      memo[pt] = w.itemId;
      noteAuto(memo, pt, w.itemId, await takeOff(player, pt)); snapLook(player);
    }
    setOff(player, memo);
    pushWheel(player);
  }));
});
onClient("pkclo:segOn", (player, p) => {
  const g = WHEEL_SEGS.find((x) => x.id === String((p && p.slot) || ""));
  if (!g) return;
  guarded(player, () => queued(player, async () => {
    const memo = offOf(player);
    for (const pt of g.parts) {
      const id = memo[pt];
      if (!id || wheelWorn(player, pt, memo)) continue;
      delete memo[pt]; if (memo.auto) delete memo.auto[pt];
      if (!owns(player, id) || !fitsBody(player, id)) continue;
      if (isCharmSlot(pt)) await setCharm(player, pt, id);
      else { await wear(player, id); snapLook(player); }
    }
    pushWheel(player);
  }));
});
onClient("pkclo:wheelOpen", (player) => { if (gearReady(player)) pushWheel(player); else toast(player, "ตัวละครยังโหลดไม่เสร็จ", false); });

// ---------------------------------------------------------------------
// ข้อมูลให้ฝั่งผู้เล่น
// ---------------------------------------------------------------------
function meState() {
  return { keys: settings.keys, rangeCm: settings.rangeCm, camera: settings.camera,
    points: pointsData.list.map((x) => ({ id: x.id, kind: x.kind, name: x.name, x: x.x, y: x.y, z: x.z, areaId: x.areaId || "", r: rangeOf(x) })) };
}
function pushMe(player) { send(player, "pkclo:me", meState()); }
function pushAll() { for (const p of allOnline()) pushMe(p); }

// ---------------------------------------------------------------------
// กระเป๋า: เซตชุดที่เลือก "บันทึกชุดเซต" โชว์เป็นไอเท็มเฉพาะชิ้น (Portkey_Bag 2.7.0+) คลิกขวา > ใส่ชุดนี้
// ไม่สร้างไอเท็มใหม่ในคลังของกระเป๋า · ไม่มีน้ำหนัก ให้คนอื่น/ทิ้งไม่ได้
// ---------------------------------------------------------------------
let bagVirtualOk = false, bagHooked = null;
function refreshBag(player) { try { const b = bag(); if (b && typeof b.refreshBag === "function") b.refreshBag(player); } catch { /* ไม่เป็นไร */ } }
function registerWithBag() {
  const b = bag();
  bagVirtualOk = false;
  if (!b) { console.warn(`[${RES}] ${BAG} not found: shop money and outfit sets in the bag are off until it starts`); return false; }
  if (bagHooked === b) { bagVirtualOk = typeof b.registerVirtualItems === "function"; return true; }
  if (typeof b.registerVirtualItems !== "function") { console.warn(`[${RES}] ${BAG} ${b.version || "?"} has no registerVirtualItems (needs 2.7.0+): outfit sets stay in the wardrobe only`); return false; }
  try { if (typeof b.ensureCategory === "function") b.ensureCategory({ id: "clothes", label: "ชุด", icon: "👔" }); } catch { /* ไม่เป็นไร */ }
  // v1.2.0 ไอเท็มชุดการบิน + เมนูคลิกขวา + ผล "🧹 ใส่ / ถอดชุดการบิน" ให้ไอเท็มอื่นใช้ได้
  try {
    if (typeof b.ensureItem === "function") b.ensureItem(FLY_ITEM, { label: "ชุดการบิน", icon: "🧹", category: "clothes", maxStack: 1, weight: 1, desc: "คลิกขวา > ใส่ชุดการบิน (เปลี่ยนเฉพาะช่องที่แอดมินตั้ง) · อีกครั้ง = ถอด ใส่ชุดเดิมคืน · ใช้แล้วไม่หาย" });
    if (typeof b.registerItemMenu === "function") b.registerItemMenu("pkclothes_fly", {
      list(player, itemId) { return itemId === FLY_ITEM ? [{ key: "fly", name: flying(player) ? "🧹 ถอดชุดการบิน" : "🧹 ใส่ชุดการบิน" }] : []; },
      run(player, itemId) { if (itemId === FLY_ITEM) flyToggle(player); },
    });
    if (typeof b.registerEffect === "function") b.registerEffect({ type: "clothesFly", label: "ใส่ / ถอดชุดการบิน", icon: "🧹", resource: RES, fields: [], check(player) { return Object.keys(flyOutfit(player)).length ? null : "แอดมินยังไม่ได้ตั้งชุดการบิน"; }, run(player) { flyToggle(player); } });
  } catch (e) { console.warn(`[${RES}] flying outfit item: ${e.message}`); }
  bagVirtualOk = b.registerVirtualItems("clothes", {
    list(player) {
      const k = recKey(player);
      if (!k) return [];
      return Object.entries(setsData).filter(([, s]) => s.owner === k && s.bag).sort((x, y) => (x[1].at || 0) - (y[1].at || 0)).map(([id, s]) => ({
        key: id, label: s.name, icon: "👔", image: settings.icons.set || "", category: "clothes",
        desc: `เซตชุดจากตู้เสื้อผ้า ${Object.values(s.gear).filter(Boolean).length} ชิ้น · คลิกขวา > ใส่ชุดนี้`,
        cmds: [{ key: "wear", name: "👔 ใส่ชุดนี้" }, { key: "unbag", name: "เอาออกจากกระเป๋า" }],
      }));
    },
    run(player, key, cmd) {
      const s = mySet(player, key);
      if (!s) { toast(player, "ไม่พบเซตนี้แล้ว", false); return false; }
      if (cmd === "unbag") { s.bag = false; save("sets"); toast(player, `เอาเซต "${s.name}" ออกจากกระเป๋าแล้ว (ยังอยู่ในตู้เสื้อผ้า)`); return true; }
      if (cmd !== "wear") return false;
      if (!gearReady(player)) { toast(player, "ตัวละครยังโหลดไม่เสร็จ", false); return false; }
      try { b.closeBag(player); } catch { /* ไม่เป็นไร */ }
      guarded(player, () => queued(player, () => wearSet(player, key)));
      return true;
    },
  }) === true;
  bagHooked = b;
  return bagVirtualOk;
}

// ---------------------------------------------------------------------
// เข้าเกม: ล้างชุดที่ลองค้างไว้ + ใส่เซตล่าสุด
// ---------------------------------------------------------------------
function afterLoad(player, tries = 0) {
  if (!player || player.connected === false) return;
  if (!gearReady(player) || !recKey(player)) { if (tries < 20) setTimeout(() => afterLoad(player, tries + 1), 1500); return; }
  cleanupTrial(player);
  applyCharmsQuiet(player, true);
  // v1.4.0 มีชุดที่จำไว้ = ใส่ให้ตรงตามนั้น (ช่องที่ถอดไว้ก็ถอด) · ยังไม่มี = ใส่เซตล่าสุดแบบเดิม
  queued(player, async () => { const r = rec(player); if (r && r.look) await restoreLook(player); else await restoreLastSet(player); await syncNat(player); })
    .catch((e) => console.warn(`[${RES}] restore outfit failed: ${errText(e)}`))
    .then(() => checkYear(player)).catch(() => {}).then(() => checkShownSoon(player));
  // เกมเปลี่ยนชุดตามบ้านช้า (hmp-houses) = เช็กอีกรอบ ถ้าผู้เล่นยังไม่ได้เปิดตู้/ร้าน
  setTimeout(() => {
    if (player.connected === false || busy.has(player.id) || openUi.has(player.id)) return;
    queued(player, () => restoreLook(player)).then((n) => { if (n) console.log(`[${RES}] ${nameOf(player)}: put back ${n} slot(s) of the saved outfit`); }).catch(() => {}).then(() => checkShownSoon(player));
  }, LOOK_RECHECK_MS);
}
const LOOK_RECHECK_MS = 9000;
const foundations = { seen: false };
// HMP Foundations: โหลดตัวละครเสร็จ (ของในกระเป๋าเกมกลับมาแล้ว)
Events.on("hmp:character:loaded", (payload) => {
  const player = payload && payload.session && payload.session.player;
  const cid = payload && payload.character && payload.character.id;
  if (!player) return;
  foundations.seen = true;
  if (cid !== undefined && cid !== null) charOf.set(player.id, String(cid));
  openUi.delete(player.id); trials.delete(player.id);
  pushMe(player);
  setTimeout(() => afterLoad(player), 2500);
});
Events.on("hmp:character:unloading", (payload) => {
  const player = payload && (payload.player || (payload.session && payload.session.player));
  if (!player) return;
  charOf.delete(player.id); openUi.delete(player.id); trials.delete(player.id); freeSeat(player);
  clearCharms(player);   // เปลี่ยนตัวละคร = ของตกแต่งของตัวเก่าไม่ติดไป
});
// ไม่มี Foundations: ใช้ตอนโหลดหน้าจอเสร็จ
Events.on("loadingFinished", (player) => {
  pushMe(player);
  setTimeout(() => { if (!foundations.seen && !charOf.has(player.id)) afterLoad(player); }, 8000);
});
Events.on("playerDisconnect", (player) => {
  try { testing.delete(player.id); } catch { /* ไม่เป็นไร */ }
  // ออกระหว่างลองใส่: rec.trial ยังอยู่ เข้ามาใหม่จะเอาออกให้
  { const s = shownState.get(player.id); if (s) clearTimeout(s.timer); shownState.delete(player.id); }
  trials.delete(player.id); openUi.delete(player.id); busy.delete(player.id); charOf.delete(player.id); charmOn.delete(player.id);
  freeSeat(player); pendingLook.delete(player.id); seatEditing.delete(player.id); fitG.delete(player.id); yearBusy.delete(player.id);
  schemaWait.delete(player.id);
});

// ---------------------------------------------------------------------
// รายชื่อชุดของเกม: ใช้ของ Portkey_Dormitory (เมนูชุดประจำบ้าน) ก่อน ไม่มีค่อยอ่านเอง
// ชุดที่ซ่อนไว้ (ใส่แล้วไม่ขึ้น) ใช้รายการเดียวกับหอพัก แยกชาย/หญิง
// ---------------------------------------------------------------------
// v1.7.0 รหัสที่เกมมีจริง (ม็อดลงติด = มีในรายชื่อของเกม) · อ่านใหม่ทุก 60 วินาที
let rawGear = null, rawAt = 0;
function gameHas() {
  if (rawGear && Date.now() - rawAt < 60000) return rawGear;
  let list = [];
  try { list = (InventoryCatalog.list({ kind: "gear" }) || []).map((x) => String((x && x.itemId) || "")); } catch { list = []; }
  rawGear = list.length ? new Set(list) : null; rawAt = Date.now();
  return rawGear;
}
const modList = () => [...MOD.entries()].map(([id, v]) => ({ id, ...v }));
// รายชื่อชุดจากม็อดเปลี่ยน: จัดรายชื่อชุดของเกมใหม่ (ของเราเอง + ของหอพัก)
function modsChanged() {
  rebuildMods();
  ownCatalog = null;
  const d = dorm();
  try { if (d && typeof d.refreshGear === "function") d.refreshGear(); } catch (e) { console.warn(`[${RES}] Dormitory refreshGear: ${errText(e)}`); }
}
let ownCatalog = null;
function gameGear() {
  const d = dorm();
  if (d && typeof d.gearCatalog === "function") { try { const c = d.gearCatalog(); if (c && typeof c === "object") return c; } catch { /* ใช้ของเอง */ } }
  if (ownCatalog) return ownCatalog;
  let list = [];
  try { list = InventoryCatalog.list({ kind: "gear" }).map((x) => String((x && x.itemId) || "")); } catch { list = []; }
  list = [...new Set(list.filter(isGear))].sort();
  if (!list.length) return null;
  const by = {};
  for (const s of SLOT_IDS) by[s] = [];
  for (const id of list) by[slotOf(id)].push(id);
  ownCatalog = by;
  return ownCatalog;
}
const ownHidden = { M: [], F: [] };   // ไม่มีหอพัก = ซ่อนไว้แค่ตอนเซิร์ฟเปิดอยู่
const hiddenOf = (g) => hiddenRaw(g).filter((id) => !isLook(id));   // ชุดหน้าตาไม่ถูกซ่อน (รอบก่อนใส่ไม่ได้เลยโดนซ่อนไว้)
function hiddenRaw(g) {
  const d = dorm();
  if (d && typeof d.gearHidden === "function") { try { const h = d.gearHidden(g); if (Array.isArray(h)) return h; } catch { /* ใช้ของเอง */ } }
  return ownHidden[g];
}
function hideGear(g, id) {
  const d = dorm();
  if (d && typeof d.hideGear === "function") { try { return !!d.hideGear(g, id); } catch { /* ใช้ของเอง */ } }
  if (ownHidden[g].includes(id)) return false;
  ownHidden[g].push(id);
  return true;
}
function unhideAll(g) {
  const d = dorm();
  if (d && typeof d.unhideGear === "function") { try { return Number(d.unhideGear(g)) || 0; } catch { /* ใช้ของเอง */ } }
  const n = ownHidden[g].length; ownHidden[g] = []; return n;
}

// ---------------------------------------------------------------------
// เมนู ADMIN (sixski-admin) › หน้า 👗 ร้านชุด
// ---------------------------------------------------------------------
const err = (e) => ({ error: e });
// v1.1.0 แอดมินเลือกเพศตอนลองชุด (👦/👧): รายชื่อชุด/ชุดที่ซ่อนใช้เพศนี้ · เครื่องแอดมินลองสลับร่างให้ (ถ้าเกมทำได้)
const fitG = new Map();       // player.id -> "M" | "F" (แค่ระหว่างลองชุด)
let swapCap = null;           // เครื่องล่าสุดที่ลองสลับร่าง: true = ได้ · false = เกมยังไม่มีตัวเลือก · null = ยังไม่เคยลอง
const listG = (me) => fitG.get(me.id) || genderOf(me);
const need = (player) => (can(player, "manage") ? null : err("คุณไม่มีสิทธิ์"));
function adminState(player) {
  const me = selfOf(player), b = bag();
  let currency = "";
  try { currency = b && b.currency ? b.currency() : ""; } catch { /* ไม่เป็นไร */ }
  const shops = clothesShops();
  return {
    version: VERSION, perms: { manage: can(player, "manage") }, slots: slotsView(), houses: HOUSES.map((h) => [h, HOUSE_TH[h]]),
    shops: shops.map((s) => ({ ...s, lines: linesOf(s.id).map((x) => ({ ...x, slot: slotOf(x.id), pic: picOf(x.id), rec: recOf(x.id) })) })), recPrice: REC_PRICE,
    shopOk: !!shopApi(), bagOk: !!b, dormOk: !!(dorm() && typeof dorm().gearCatalog === "function"), coreOk: !!hmpCore(), currency,
    charmSlots: charmSlotsView(), charms: [...CHARMS].map(([id, c]) => ({ id, name: c.name, slot: c.slot, g: c.g, ...(c.mod ? { mod: true, nat: natOf(c.slot) } : {}) })), charmOk: canCharm(me),
    gear: gameGear(), hidden: { M: hiddenOf("M"), F: hiddenOf("F") }, myG: listG(me), realG: genderOf(me), swapCap, who: { ...whoOf(me), g: listG(me) },
    schoolOk: !!school(), years: YEARS.map((y) => [y, yearTh(y)]), yearOutfits: yearData, flying: flyData, flyItem: FLY_ITEM,
    points: pointsData.list.map((x) => ({ ...x, r: rangeOf(x) })),
    settings: { keys: settings.keys, useKey: fpKind("wardrobe").key, maxSets: settings.maxSets, camera: settings.camera, barberPrice: settings.barberPrice, icons: settings.icons },
    mods: modsView(me),
    wheelSegs: WHEEL_SEGS.map((g) => ({ id: g.id, th: g.name, icon: { Outfit: "👕", Back: "🧙", Head: "🎩", Neck: "🧣", Hand: "🧤", Face: "👓", Ears: "🐱", Wings: "🕊️" }[g.id] })),
    bagImages: bagImages(),
    trying: (trials.get(me.id) || {}).id || "", seatEditing: seatEditing.get(me.id) || "",
  };
}
// v1.4.0 รูปในคลังของ Portkey_Bag ให้แอดมินเลือกเป็นไอคอน
function bagImages() {
  const b = bag();
  try { return b && typeof b.images === "function" ? (b.images() || []).filter((x) => x && okImg(x.path)).map((x) => ({ path: x.path, name: x.name || "", cat: x.cat || "" })) : []; } catch { return []; }
}
// v1.7.0 แถวรหัสชุดจากม็อดในหน้าตั้งค่า · v1.8.0 ใส่แบบของตกแต่งทั้งหมด (เกมไม่มีในรายชื่อของ) · charmOk = ArcaneMP ใส่ของตกแต่งได้
function modsView(me) {
  const off = new Set(modStore.off);
  const rows = modList().map((x) => ({ ...x, builtin: MOD_BUILTIN.has(x.id), edited: MOD_BUILTIN.has(x.id) && !!modStore.add[x.id] }));
  const removed = [...MOD_BUILTIN.entries()].filter(([id]) => off.has(id)).map(([id, v]) => ({ id, ...v, builtin: true, removed: true }));
  return { rows, removed, charmOk: me ? canCharm(me) : true };
}
const refreshAdmin = () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
function pointHere(actor, kind) {
  const me = selfOf(actor), p = posOf(me);
  if (!p) return err("อ่านตำแหน่งของคุณไม่ได้");
  const n = pointsData.list.filter((x) => x.kind === kind).length + 1;
  const pt = { id: newId("p"), kind, name: `${KIND_TH[kind]} ${n}`, x: p.x, y: p.y, z: p.z - FEET, yaw: p.yaw, areaId: p.areaId,
    rangeCm: Math.round(fpKind(kind).rangeM * 100), by: nameOf(me), at: Date.now() };
  if (kind === "barber") pt.seat = { x: p.x, y: p.y, z: p.z - FEET, yaw: p.yaw };
  pointsData.list.push(pt);
  save("points"); pushAll();
  log("clothesPoint", actor, null, { create: pt.name, kind });
  return kind === "barber" ? `สร้าง${pt.name}แล้ว · กด "🪑 ลองนั่ง" เพื่อจัดให้นั่งพอดีเก้าอี้` : `สร้าง${pt.name}ตรงที่คุณยืนแล้ว`;
}
// แอดมินลองใส่ก่อนวางขาย: ใส่ไม่ได้ / ใส่แล้วไม่ติดตัว = ซ่อนชิ้นนี้จากรายการของเพศนี้ (รายการเดียวกับหอพัก)
function adminTry(actor, id) {
  const me = selfOf(actor);
  // ของตกแต่ง: ถามเกมไม่ได้ว่าขึ้นจริงไหม (ม็อดไม่โหลด = มองไม่เห็นเฉย ๆ) ให้แอดมินดูบนตัวเอง
  if (isCharm(id)) return queued(me, async () => {
    try {
      await tryOn(me, id);
      if (!fitsBody(me, id) && swapCap !== true) adminToast(actor, `${prettyGear(id)} ทำมาสำหรับตัวละครอีกเพศ อาจมองไม่เห็นบนตัวคุณ`, false);
    } catch (e) { adminToast(actor, `ลองใส่ ${prettyGear(id)} ไม่ได้ (${errText(e)})`, false); }
    refreshAdmin();
  });
  return queued(me, async () => {
    let bad = "";
    try {
      // v1.12.0 ชุดหน้าตา: ครั้งแรกหาตัวแทนให้ก่อน
      if (isLook(id) && !lookTested(id)) { await endTrial(me, false); if (!(await findHost(me, id))) throw new Error(`เกมยังไม่รับชุดนี้ พิมพ์ /dress${dressNo(id)} ดูรายละเอียด`); }
      await tryOn(me, id);
      if (!isLook(id)) { await wait(400); const w = wornId(me, slotOf(id)); if (!w || w.itemId !== id) bad = "ใส่แล้วไม่ติดตัว"; }
      else if (!shopFits(me, id)) adminToast(actor, `ชุดนี้ขายเฉพาะตัวละครหญิง บนตัวผู้ชายจะเห็นเป็นชุดเดิมของเกม`, false); } catch (e) { bad = errText(e); }
    if (bad) {
      await endTrial(me, false).catch(() => {});
      // v1.12.0 ไม่ซ่อนให้เองแล้ว (บางครั้งใส่ไม่ได้แค่ชั่วคราว ชุดดี ๆ เลยหายไปจากรายการ)
      adminToast(actor, `ลองใส่ ${id} ไม่ได้ (${bad}) · ถ้าไม่ใช้ชุดนี้ กด 🙈 ซ่อนเองได้`, false);
    }
    refreshAdmin();
  });
}
const seatEditing = new Map();   // player.id (แอดมิน) -> pointId
onClient("pkclo:seatSave", (player, p) => {
  const pid = seatEditing.get(player.id);
  seatEditing.delete(player.id);
  if (!pid || !can(player, "manage")) return;
  const pt = pointById(pid);
  const s = p.seat;
  if (!pt || !s || ![s.x, s.y, s.z, s.yaw].every(Number.isFinite)) return;
  if (Math.hypot(s.x - pt.x, s.y - pt.y) > 600 || Math.abs(s.z - pt.z) > 400) return adminToast(player, "ที่นั่งห่างจากจุดเกินไป ไม่ได้บันทึก", false);
  pt.seat = { x: +s.x.toFixed(1), y: +s.y.toFixed(1), z: +s.z.toFixed(1), yaw: +s.yaw.toFixed(1) };
  save("points");
  log("clothesPoint", player, null, { seat: pt.name });
  adminToast(player, `บันทึกที่นั่ง${pt.name}แล้ว`);
  refreshAdmin();
});
// ลองชุดในเมนู: เครื่องแอดมินถอยกล้องดูทั้งตัว (หน้าต่างเมนูหดไปขวา) ปิดแล้วคืนชุดเดิม
onClient("pkclo:fitEnd", (player) => { fitG.delete(player.id); queued(player, () => endTrial(player, false)).catch(() => {}); });
// เครื่องแอดมินบอกผลการสลับร่าง: { g, ok }
onClient("pkclo:fitGender", (player, p) => {
  if (!can(player, "manage")) return;
  swapCap = p.ok === true;
  if (p.ok !== true && fitG.has(player.id) && fitG.get(player.id) !== genderOf(player)) adminToast(player, `เกมยังสลับเพศตัวละครไม่ได้ · รายชื่อชุดเปลี่ยนเป็นของ${fitG.get(player.id) === "F" ? "หญิง" : "ชาย"}ให้แล้ว แต่ลองใส่บนตัวคุณจะเป็นร่างเดิม`, false);
  refreshAdmin();
});

function lineFrom(p) {
  const id = String(p.id || "").trim();
  if (!isItem(id)) return null;
  return { id, name: clean(p.name, 40) || prettyGear(id), price: cleanPrice(p.price), houses: cleanHouses(p.houses), years: cleanYears(p.years) };
}
// v1.11.0 ราคาเริ่มต้นที่แนะนำตามช่อง (ตัวที่สวยหรือหรู แอดมินปรับขึ้นเอง)
const REC_PRICE = { Outfit: 3000, Back: 1500, Head: 600, Neck: 500, Hand: 400, Face: 400, Mask: 400, Ears: 5000, Wings: 5000 };
const recOf = (id) => REC_PRICE[slotOf(id)] || REC_PRICE[slotOf(id).replace(/^Mod/, "")] || 0;
const actions = {
  /** v1.11.0 ใส่ราคาที่แนะนำให้แถวที่เลือก: { items: ["ร้าน|รหัสชุด"] } · ราคาคิดที่เซิร์ฟ */
  lineRec(actor, p) {
    const e = need(actor); if (e) return e;
    const want = new Set(Array.isArray(p.items) ? p.items.map(String) : []), done = [];
    for (const s of clothesShops()) {
      let n = 0;
      for (const l of linesOf(s.id)) { const price = recOf(l.id); if (!price || price === l.price || !want.has(`${s.id}|${l.id}`)) continue; done.push({ shop: s.name, id: l.id, before: l.price, after: price }); l.price = price; n++; }
      if (n) pushShopViewers(s.id);
    }
    if (!done.length) return err("ยังไม่ได้เลือกรายการ");
    save("lines"); log("clothesShop", actor, null, { recommended: done });
    return `ใส่ราคาที่แนะนำแล้ว ${done.length} ชิ้น`;
  },
  // ---- ชุดที่วางขาย ----
  lineSave(actor, p) {
    const e = need(actor); if (e) return e;
    const shop = shopById(String(p.shop || "")); if (!shop) return err("ไม่พบร้านชุดนี้ (ตั้งประเภทร้านเป็น ร้านชุด ที่หน้า 🏪 ร้านค้า ก่อน)");
    const line = lineFrom(p); if (!line) return err("รหัสชุดไม่ถูกต้อง (ตัวอย่าง Outfit_001_Basic)");
    if (lookOfHost(line.id) && !isLook(line.id)) return err(`รหัสนี้ใช้เป็นตัวแทนของ ${gearName(lookOfHost(line.id))} อยู่ วางขายไม่ได้`);
    if (isLook(line.id) && !lookTested(line.id)) return err("กด 👁 ลองใส่ชุดนี้ให้ผ่านก่อน แล้วค่อยวางขาย");
    const list = linesData[shop.id] = linesOf(shop.id).slice();
    const i = list.findIndex((x) => x.id === line.id);
    const before = i >= 0 ? { ...list[i] } : null;
    if (i >= 0) list[i] = line; else list.push(line);
    save("lines");
    log("clothesShop", actor, null, { shop: shop.name, [before ? "edit" : "add"]: line.id, before, after: line });
    pushShopViewers(shop.id);
    return before ? `แก้${line.name}แล้ว` : `วางขาย${line.name} ราคา ${line.price} ที่${shop.name}แล้ว`;
  },
  lineDel(actor, p) {
    const e = need(actor); if (e) return e;
    const shop = shopById(String(p.shop || "")); if (!shop) return err("ไม่พบร้านชุดนี้");
    const line = linesOf(shop.id).find((x) => x.id === String(p.id || "")); if (!line) return err("ไม่พบชุดนี้ในร้าน");
    linesData[shop.id] = linesOf(shop.id).filter((x) => x !== line);
    save("lines");
    log("clothesShop", actor, null, { shop: shop.name, remove: line.id, before: line });
    pushShopViewers(shop.id);
    return `เอา${line.name}ออกจากร้านแล้ว (คนที่ซื้อไปแล้วยังมีอยู่)`;
  },
  lineMove(actor, p) {
    const e = need(actor); if (e) return e;
    const list = linesOf(String(p.shop || "")); const i = list.findIndex((x) => x.id === p.id), j = i + (p.dir === "up" ? -1 : 1);
    if (i < 0 || j < 0 || j >= list.length) return null;
    [list[i], list[j]] = [list[j], list[i]];
    save("lines"); pushShopViewers(p.shop);
    return null;
  },
  // ---- ลองใส่ ----
  tryOn(actor, p) {
    const e = need(actor); if (e) return e;
    const id = String(p.id || "").trim();
    if (!isItem(id)) return err("รหัสชุดไม่ถูกต้อง");
    const me = selfOf(actor);
    if (!gearReady(me)) return err("ตัวละครยังโหลดไม่เสร็จ");
    adminTry(actor, id);
    return null;
  },
  tryEnd(actor) { const me = selfOf(actor); queued(me, () => endTrial(me, false)).then(refreshAdmin).catch(() => {}); return null; },
  fitView(actor, p) {
    const e = need(actor); if (e) return e;
    const m = {};
    if (p.on === true || p.on === false) m.on = p.on;
    const t = Number(p.turn); if (Number.isFinite(t) && t) m.turn = Math.max(-180, Math.min(180, t));
    const me = selfOf(actor);
    if (m.on === false) { fitG.delete(me.id); queued(me, () => endTrial(me, false)).then(refreshAdmin).catch(() => {}); }
    send(me, "pkclo:fit", m);
    return null;
  },
  gearHide(actor, p) {
    const e = need(actor); if (e) return e;
    const id = String(p.id || "").trim(), g = p.g === "F" || p.g === "M" ? p.g : listG(selfOf(actor));
    if (!isGear(id)) return err("รหัสชุดไม่ถูกต้อง");
    return hideGear(g, id) ? `ซ่อน ${id} จากรายการ${g === "F" ? "หญิง" : "ชาย"}แล้ว` : null;
  },
  gearUnhide(actor, p) {
    const e = need(actor); if (e) return e;
    const g = p.g === "F" ? "F" : "M";
    return `คืนชุดที่ซ่อนไว้ ${unhideAll(g)} ชิ้นในรายการ${g === "F" ? "หญิง" : "ชาย"}แล้ว`;
  },
  // v1.1.0 👦/👧 ลองชุดเป็นเพศนี้ (ชั่วคราว ปิดเมนู/ขยายกลับ = ร่างเดิม)
  fitGender(actor, p) {
    const e = need(actor); if (e) return e;
    const me = selfOf(actor), g = p.g === "F" ? "F" : "M";
    if (g === genderOf(me)) fitG.delete(me.id); else fitG.set(me.id, g);
    send(me, "pkclo:fit", { gender: g, real: genderOf(me) });
    return null;
  },
  // v1.1.0 ชุดประจำปี: ตั้ง/ล้างชิ้นของช่องนี้ { year, house ("" = ทุกบ้าน), slot, id ("" = ล้าง) }
  yearSet(actor, p) {
    const e = need(actor); if (e) return e;
    const y = Math.trunc(Number(p.year)); if (!YEARS.includes(y)) return err("ชั้นปีไม่ถูกต้อง");
    const hs = p.house ? String(p.house) : "all"; if (hs !== "all" && !HOUSES.includes(hs)) return err("บ้านไม่ถูกต้อง");
    const g = p.g === "M" || p.g === "F" ? p.g : "", h = hs + (g ? ":" + g : "");
    const id = String(p.id || "").trim();
    const slot = id ? slotOf(id) : SLOT_IDS.find((x) => x === String(p.slot || ""));
    if (id && !isGear(id)) return err("รหัสชุดไม่ถูกต้อง");
    if (!slot) return err("ไม่รู้ว่าเป็นช่องไหน");
    const d = yearData[String(y)] = yearData[String(y)] || {};
    const m = d[h] = d[h] || {};
    const before = m[slot] || "";
    if (id) m[slot] = id; else delete m[slot];
    if (!Object.keys(m).length) delete d[h];
    if (!Object.keys(d).length) delete yearData[String(y)];
    save("years");
    log("clothesYear", actor, null, { year: y, house: h, slot, before, after: id });
    refreshAdmin();
    const who = (hs === "all" ? "ทุกบ้าน" : HOUSE_TH[hs]) + (g ? (g === "F" ? " หญิง" : " ชาย") : "");
    return id ? `ชุดประจำ${yearTh(y)} (${who}) ช่อง${(SLOTS.find((x) => x.id === slot) || {}).th}: ${gearName(id)} · คนที่อยู่ปีนี้ได้เข้าตู้ภายใน 5 วินาที` : `ล้างช่อง${(SLOTS.find((x) => x.id === slot) || {}).th}ของชุดประจำ${yearTh(y)} (${who}) แล้ว`;
  },
  // v1.2.0 ชุดการบิน: { g: "M"|"F", slot, id ("" = ล้าง) }
  flySet(actor, p) {
    const e = need(actor); if (e) return e;
    const g = p.g === "F" ? "F" : "M", id = String(p.id || "").trim();
    const slot = id ? slotOf(id) : SLOT_IDS.find((x) => x === String(p.slot || ""));
    if (id && !isGear(id)) return err("รหัสชุดไม่ถูกต้อง");
    if (!slot) return err("ไม่รู้ว่าเป็นช่องไหน");
    const before = flyData[g][slot] || "";
    if (id) flyData[g][slot] = id; else delete flyData[g][slot];
    save("flying");
    log("clothesFly", actor, null, { set: g, slot, before, after: id });
    refreshAdmin();
    const th = (SLOTS.find((x) => x.id === slot) || {}).th, who = g === "F" ? "ผู้หญิง" : "ผู้ชาย";
    return id ? `ชุดการบิน${who} ช่อง${th}: ${gearName(id)}` : `ล้างช่อง${th}ของชุดการบิน${who}แล้ว`;
  },
  // วางลิงก์รูปของชุด (ว่าง = กลับไปใช้รูปอัตโนมัติ)
  picSave(actor, p) {
    const e = need(actor); if (e) return e;
    const id = String(p.id || ""); if (!isItem(id)) return err("ไม่พบชุดนี้");
    const url = String(p.url || "").trim();
    if (!url) { delete picsData[id]; save("pics"); pushShopViewers(); return `ลบลิงก์รูปของ ${gearName(id)} แล้ว (ใช้รูปอัตโนมัติ)`; }
    if (!PIC_RX.test(url)) return err("ลิงก์ต้องขึ้นต้นด้วย https:// และเป็นไฟล์รูป .webp .png หรือ .jpg");
    picsData[id] = url; save("pics");
    pushShopViewers();
    return `ใส่รูปให้ ${gearName(id)} แล้ว`;
  },
  // ---- จุดตู้เสื้อผ้า / ร้านตัดผม ----
  here(actor, p) { const e = need(actor); if (e) return e; return pointHere(actor, POINT_KINDS.includes(p.kind) ? p.kind : "wardrobe"); },
  ptSave(actor, p) {
    const e = need(actor); if (e) return e;
    const pt = pointById(String(p.id || "")); if (!pt) return err("ไม่พบจุดนี้");
    const name = clean(p.name, 30); if (name) pt.name = name;
    if (p.rangeCm !== undefined) pt.rangeCm = Math.max(50, Math.min(3000, Math.trunc(Number(p.rangeCm) || rangeOf(pt))));
    save("points"); pushAll();
    return `บันทึก${pt.name}แล้ว`;
  },
  ptMove(actor, p) {
    const e = need(actor); if (e) return e;
    const pt = pointById(String(p.id || "")); if (!pt) return err("ไม่พบจุดนี้");
    const me = posOf(selfOf(actor)); if (!me) return err("อ่านตำแหน่งของคุณไม่ได้");
    Object.assign(pt, { x: me.x, y: me.y, z: me.z - FEET, yaw: me.yaw, areaId: me.areaId });
    if (pt.kind === "barber") pt.seat = { x: me.x, y: me.y, z: me.z - FEET, yaw: me.yaw };   // ย้ายจุด = ต้องจัดที่นั่งใหม่
    save("points"); pushAll();
    log("clothesPoint", actor, null, { move: pt.name });
    return `ย้าย${pt.name}มาตรงที่คุณยืนแล้ว`;
  },
  ptDel(actor, p) {
    const e = need(actor); if (e) return e;
    const pt = pointById(String(p.id || "")); if (!pt) return err("ไม่พบจุดนี้");
    pointsData.list = pointsData.list.filter((x) => x !== pt);
    seatTaken.delete(pt.id);
    save("points"); pushAll();
    log("clothesPoint", actor, null, { remove: pt.name });
    return `ลบ${pt.name}แล้ว`;
  },
  ptGo(actor, p) {
    const e = need(actor); if (e) return e;
    const pt = pointById(String(p.id || "")); if (!pt) return err("ไม่พบจุดนี้");
    const me = selfOf(actor);
    try { me.teleport(pt.x, pt.y, pt.z + FEET, { snapToGround: true }); } catch { try { me.position = { x: pt.x, y: pt.y, z: pt.z + FEET }; } catch { return err("วาร์ปไม่ได้"); } }
    return `ไปที่${pt.name}แล้ว`;
  },
  // จัดที่นั่งร้านตัดผม: เครื่องแอดมินนั่งให้ดู ขยับด้วยปุ่ม แล้วกด ✅ เสร็จ (เครื่องแอดมินส่ง pkclo:seatSave กลับมา)
  seatEdit(actor, p) {
    const e = need(actor); if (e) return e;
    const pt = pointById(String(p.id || "")); if (!pt || pt.kind !== "barber") return err("ไม่พบจุดร้านตัดผมนี้");
    const me = selfOf(actor), at = posOf(me);
    if (at && pt.areaId && at.areaId !== pt.areaId) return err("จุดนี้อยู่คนละแผนที่");
    if (at && Math.hypot(at.x - pt.x, at.y - pt.y) > 1500) return err("ไปใกล้ ๆ เก้าอี้ก่อน (กด 📍 ไปดู)");
    if (!pt.seat) pt.seat = { x: pt.x, y: pt.y, z: pt.z, yaw: pt.yaw || 0 };
    seatEditing.set(me.id, pt.id);
    send(me, "pkclo:seatEdit", { id: pt.id, name: pt.name, seat: pt.seat });
    refreshAdmin();
    return null;
  },
  seatEnd(actor) { const me = selfOf(actor); send(me, "pkclo:seatEditEnd", {}); return null; },
  // ปรับที่นั่งด้วยปุ่ม: side = ซ้าย(-)/ขวา(+) · fwd = หลัง(-)/หน้า(+) · up = ลง(-)/ขึ้น(+) (ซม.) · turn = องศา
  seatNudge(actor, p) {
    const e = need(actor); if (e) return e;
    const pt = pointById(String(p.id || "")); if (!pt || pt.kind !== "barber") return err("ไม่พบจุดร้านตัดผมนี้");
    if (!pt.seat) pt.seat = { x: pt.x, y: pt.y, z: pt.z, yaw: pt.yaw || 0 };
    const lim = (v) => Math.max(-50, Math.min(50, Number(v) || 0));
    const side = lim(p.side), fwd = lim(p.fwd), up = lim(p.up), turn = Math.max(-90, Math.min(90, Number(p.turn) || 0));
    const s0 = pt.seat, r = ((s0.yaw || 0) * Math.PI) / 180;
    const next = { x: s0.x + Math.cos(r) * fwd - Math.sin(r) * side, y: s0.y + Math.sin(r) * fwd + Math.cos(r) * side, z: s0.z + up, yaw: (((s0.yaw || 0) + turn) % 360 + 360) % 360 };
    if (Math.hypot(next.x - pt.x, next.y - pt.y) > 600 || Math.abs(next.z - pt.z) > 400) return err("ขยับไกลจากจุดเกินไปแล้ว");
    pt.seat = { x: +next.x.toFixed(1), y: +next.y.toFixed(1), z: +next.z.toFixed(1), yaw: +next.yaw.toFixed(1) };
    save("points");
    const me = selfOf(actor);
    if (seatEditing.get(me.id) === pt.id) send(me, "pkclo:seatEdit", { id: pt.id, name: pt.name, seat: pt.seat });   // กำลังลองนั่ง = นั่งตำแหน่งใหม่ให้ดูทันที
    return null;
  },
  /** v1.4.0 รูปไอคอน: { kind: "wheel", slot, path } หรือ { kind: "set", path } · path "" = กลับไปใช้อีโมจิ */
  iconSet(actor, p) {
    const e = need(actor); if (e) return e;
    const raw = String(p.path || ""), path = okImg(raw);
    if (raw && !path) return err("รูปนี้ใช้ไม่ได้");
    if (path && !bagImages().some((x) => x.path === path)) return err("ไม่พบรูปนี้ในคลังรูปของกระเป๋า");
    const before = JSON.parse(JSON.stringify(settings.icons));
    let what = "";
    if (p.kind === "wheel") {
      const slot = WHEEL_IDS.find((x) => x === String(p.slot || ""));
      if (!slot) return err("ไม่พบช่องนี้");
      if (path) settings.icons.wheel[slot] = path; else delete settings.icons.wheel[slot];
      what = `ไอคอนวงล้อช่อง${WHEEL_SEGS.find((x) => x.id === slot).name}`;
    } else if (p.kind === "set") {
      settings.icons.set = path;
      what = "รูปชุดเซตในกระเป๋า";
      for (const pl of allOnline()) refreshBag(pl);
    } else return err("ไม่รู้จักไอคอนนี้");
    save("settings");
    for (const pl of allOnline()) pushUi(pl);
    log("settings", actor, null, { resource: RES, before: { icons: before }, after: { icons: settings.icons } });
    return path ? `ตั้ง${what}แล้ว` : `${what} กลับไปใช้อีโมจิแล้ว`;
  },
  /** v1.7.0 เพิ่ม / แก้รหัสชุดจากม็อด: { id, slot, g: ""|"M"|"F", name } */
  modSave(actor, p) {
    const e = need(actor); if (e) return e;
    const id = String(p.id || "").trim();
    if (!GEAR_RX.test(id)) return err("รหัสชุดไม่ถูกต้อง (ตัวอย่าง Varsity_Gryff1_Common)");
    if (isCharm(id) && !isModItem(id)) return err("รหัสนี้เป็นของตกแต่ง (หูแมว / ปีก / หน้ากากวิกตอเรียน) ตั้งช่องเองไม่ได้");
    const slot = SLOT_IDS.find((x) => x === String(p.slot || ""));
    if (!slot) return err("เลือกช่องก่อน");
    const g = MOD_G.includes(p.g) ? p.g : "";
    const name = clean(p.name, 40);
    const before = MOD.get(id) || null;
    modStore.add[id] = { slot, g, name };
    modStore.off = modStore.off.filter((x) => x !== id);
    save("modgear"); modsChanged();
    log("clothesMod", actor, null, { resource: RES, id, before, after: modStore.add[id] });
    return `${before ? "แก้" : "เพิ่ม"} ${name || id} (ช่อง${SLOTS.find((x) => x.id === slot).th}${g ? ` · เฉพาะ${g === "F" ? "หญิง" : "ชาย"}` : ""}) แล้ว · ใส่แบบของตกแต่ง`;
  },
  /** ลบรหัสชุดจากม็อด · รายชื่อตั้งต้น = ซ่อนไว้ (คืนได้) */
  modDel(actor, p) {
    const e = need(actor); if (e) return e;
    const id = String(p.id || "");
    if (!MOD.has(id)) return err("ไม่พบรหัสนี้");
    const before = MOD.get(id);
    delete modStore.add[id];
    if (MOD_BUILTIN.has(id) && !modStore.off.includes(id)) modStore.off.push(id);
    save("modgear"); modsChanged();
    log("clothesMod", actor, null, { resource: RES, id, before, after: null });
    return `ลบ ${before.name || id} ออกจากรายชื่อชุดจากม็อดแล้ว`;
  },
  /** คืนรหัสตั้งต้นที่ลบไป (หรือที่แก้ไว้ ให้กลับเป็นแบบตั้งต้น) */
  modRestore(actor, p) {
    const e = need(actor); if (e) return e;
    const id = String(p.id || "");
    if (!MOD_BUILTIN.has(id)) return err("รหัสนี้ไม่ได้อยู่ในรายชื่อตั้งต้น");
    delete modStore.add[id];
    modStore.off = modStore.off.filter((x) => x !== id);
    save("modgear"); modsChanged();
    log("clothesMod", actor, null, { resource: RES, id, restore: true });
    return `คืน ${MOD_BUILTIN.get(id).name || id} เป็นแบบตั้งต้นแล้ว`;
  },
  settingsSave(actor, p) {
    const e = need(actor); if (e) return e;
    const k = p.keys || {};
    const use = settings.keys.use, wheel = String(k.wheel || "").toLowerCase().trim();
    let shopKey = "e";
    try { const s = shopApi(); if (s && typeof s.shopKey === "function") shopKey = String(s.shopKey() || "e"); } catch { /* ไม่เป็นไร */ }
    const bad = (x) => !KEY_RX.test(x) || x === "t" || x === shopKey;
    if (bad(wheel)) return err(`ปุ่มนี้ใช้ไม่ได้ (T = แชท · ${shopKey.toUpperCase()} = เปิดร้านค้า)`);
    if ([use, fpKind("wardrobe").key, fpKind("barber").key].includes(wheel)) return err("ปุ่มเปิดตู้/ร้านตัดผม กับปุ่มวงล้อ ต้องไม่ซ้ำกัน");
    const before = JSON.parse(JSON.stringify(settings));
    settings.keys = { use, wheel };
    settings.maxSets = Math.max(1, Math.min(30, Math.trunc(Number(p.maxSets) || settings.maxSets)));
    if (typeof p.camera === "boolean") settings.camera = p.camera;
    settings.barberPrice = cleanBarber(p.barberPrice, settings.barberPrice);
    save("settings"); pushAll();
    log("settings", actor, null, { resource: RES, before, after: settings });
    return "บันทึกการตั้งค่าแล้ว";
  },
};
function registerWithAdmin() {
  const h = host();
  if (!h) return false;
  try {
    h.registerPerms(RES, PERMS, "ร้านชุด");
    h.registerPage({
      id: PAGE_ID, name: "ร้านชุด", resource: RES,
      script: `/${RES}/ui/admin-clothes.js`, style: `/${RES}/ui/admin-clothes.css`,
      show: (p) => can(p, "manage"),
      state: (p) => adminState(p),
      act(p, type, data) { const fn = actions[type]; return fn ? fn(p, data || {}) : null; },
    });
    return true;
  } catch (e) { console.warn(`[${RES}] admin page: ${e.message}`); return false; }
}

// ---------------------------------------------------------------------
// /clothescheck: เช็กระบบชุดของตัวเอง (ผลขึ้นในแชท)
// ---------------------------------------------------------------------
function checkLines(player) {
  const ok = (x) => (x ? "✅" : "❌");
  const k = recKey(player), r = k ? playersData[k] : null;
  const b = bag(), s = shopApi(), d = dorm();
  const out = [`👗 clothescheck · Portkey_Clothes v${VERSION}`];
  out.push(`ตัวละคร: ${k ? (k.startsWith("c:") ? `ตัวละคร #${k.slice(2)} ✅` : "ใช้บัญชี (ไม่พบ Foundations)") : "ยังโหลดไม่เสร็จ ❌"} · ชุดในตัวพร้อม ${ok(gearReady(player))}`);
  out.push(`เชื่อมระบบ: กระเป๋า ${ok(b)}${b && !bagVirtualOk ? " (เซตเข้ากระเป๋าไม่ได้ ต้อง 2.7.0+)" : ""} · ร้านค้า ${ok(s && typeof s.inRange === "function")} · หอพัก ${ok(d && typeof d.gearCatalog === "function")} · ลงทะเบียนเรียน ${ok(school())} · Foundations ${ok(hmpCore())} · เมนูแอดมิน ${ok(host())}`);
  const worn = SLOTS.map((x) => { const w = wornId(player, x.id); return w ? `${x.th}: ${gearName(w.itemId)}` : null; }).filter(Boolean);
  const y = yearOf(player);
  if (!school()) out.push("ชั้นปี: ไม่พบ Portkey_School (ชุดที่จำกัดปีขายให้ทุกคน · ชุดประจำปีปิดอยู่)");
  else if (!y) out.push("ชั้นปี: ยังอ่านไม่ได้ ❌");
  else {
    const fit = Object.values(yearOutfit(y, houseOf(player), genderOf(player))), have = fit.filter((id) => owns(player, id)).length;
    out.push(`ชั้นปี: ${yearTh(y)} · ชุดประจำปี ${fit.length ? `${fit.length} ชิ้น เข้าตู้แล้ว ${have}/${fit.length} ${ok(have === fit.length)}` : "ยังไม่ได้ตั้ง"}`);
  }
  if (can(player, "manage")) out.push(`ลองชุดเป็นเพศอื่น (แอดมิน): ${swapCap === true ? "สลับร่างได้ ✅" : swapCap === false ? "เกมยังสลับร่างไม่ได้ (สลับแค่รายชื่อชุด)" : "ยังไม่เคยลอง"}`);
  const fl = Object.keys(flyOutfit(player)).length;
  out.push(`ชุดการบิน: ไอเท็มในกระเป๋า ${flyCount(player)} ชิ้น · ${flying(player) ? "ใส่อยู่ 🧹" : "ไม่ได้ใส่"} · ชุดของ${genderOf(player) === "F" ? "ผู้หญิง" : "ผู้ชาย"} ${fl ? `${fl} ช่อง` : "ยังไม่ได้ตั้ง"}`);
  out.push(`ชุดที่ซื้อแล้ว ${r ? r.owned.length : 0} ชิ้น · ในตู้ทั้งหมด ${wardrobeItems(player).length} ชิ้น · ใส่อยู่: ${worn.join(", ") || "ไม่มี"}`);
  // v1.18.0 คนอื่นเห็นชุดตรงกับที่ใส่จริงไหม (แชทในเกมไม่มีฟอนต์ไทย)
  { const d = shownDiff(player), s = shownOf(player); out.push(`Others see: ${!d ? "not readable yet, try again in a few seconds" : d.length ? `DIFFERENT ❌ ${d.map((x) => `${x.slot} you ${x.real || "none"} / others ${x.seen || "none"}`).join(" · ")}` : "same as you wear ✅"} · fixed ${s.fixed} time(s) this visit`); if (d && d.length) { s.tried.clear(); checkShownSoon(player); } }
  // v1.4.0 ชุดที่จำไว้ (เข้าเกมใหม่ใส่ให้ตามนี้ · หอพักไม่เติมชุดประจำบ้านทับ)
  if (r && r.look) {
    const diff = SLOTS.filter((x) => { const w = wornId(player, x.id); return (w ? w.itemId : "") !== (r.look[x.id] || ""); }).length;
    out.push(`ชุดที่จำไว้: ${SLOTS.map((x) => `${x.th} ${r.look[x.id] ? gearName(r.look[x.id]) : "ถอดไว้"}`).join(" · ")} ${diff ? `(ตอนนี้ต่างจากที่จำ ${diff} ช่อง)` : "✅"}`);
  } else out.push("ชุดที่จำไว้: ยังไม่มี (ใส่หรือถอดชุดที่ตู้เสื้อผ้าหรือวงล้อ F4 ครั้งแรกแล้วจะจำให้)");
  // v1.5.0 ของตกแต่งจากม็อด (แชทในเกมไม่มีฟอนต์ไทย บรรทัดใหม่ใช้อังกฤษ)
  let shown = null;
  try { shown = typeof player.getCosmetics === "function" ? Object.keys(player.getCosmetics() || {}).map((x) => x.toLowerCase()) : null; } catch { shown = null; }
  const ch = CHARM_SLOTS.map((s) => { const id = charmWorn(player, s.id); return id ? `${s.id}=${id}${shown ? (shown.includes(s.key) ? " (on)" : " (NOT ON) ❌") : ""}` : null; }).filter(Boolean);
  out.push(`Accessories: ${canCharm(player) ? "OK ✅" : "NOT AVAILABLE, update ArcaneMP ❌"} · owned ${ownedList(player).filter(isCharm).length} · wearing: ${ch.join(", ") || "none"}`);
  out.push(`Vest (076 look): ${hostOf(VEST) ? `ready, worn through ${hostOf(VEST)}` : "not ready, an admin must type /dress1"}${ownedList(player).includes(VEST) ? " · owned" : ""}${wornId(player, "Outfit")?.itemId === VEST ? ` · wearing ${lookShown(player, VEST) ? "✅" : "but the look is lost ❌"}` : ""}`);
  out.push(`Pinafore set: ${SET.map((x) => { const id = setId(x); return !id ? `${x.en} not in the game list ❌` : `${x.en} ${id} ${lookTested(id) ? "ready" : "not tested, type /dress2"}${ownedList(player).includes(id) ? ", owned" : ""}${wornId(player, x.slot)?.itemId === id ? `, wearing ${lookShown(player, id) ? "✅" : "but the look is lost ❌"}` : ""}`; }).join(" · ")}`);
  { const id = setId(LONG), w = wornId(player, "Outfit"); out.push(`Long sleeve dress: ${!id ? "not in the game list ❌" : `${id} ${lookTested(id) ? "ready" : "not tested, type /dress3"}${ownedList(player).includes(id) ? ", owned" : ""}${w && w.itemId === id ? `, wearing ${lookShown(player, id) ? "✅" : "but the look is lost ❌"}` : ""}`}`); }
  const icn = Object.keys(settings.icons.wheel).length;
  // v1.8.0 ชุดจากม็อดใส่แบบของตกแต่ง (เกมไม่มีในรายชื่อของ) · บอกชิ้นที่ใส่อยู่ + ชุดของเกมที่ซ่อนไว้ข้างใต้
  const mods = [...CHARMS.values()].filter((c) => c.mod).length;
  const modOn = CHARM_SLOTS.filter((x) => x.nat).map((x) => charmWorn(player, x.id)).filter(Boolean);
  const nh = r && r.natHide ? Object.entries(r.natHide).map(([k, v]) => `${k}=${v.itemId}`) : [];
  out.push(`Mod gear: ${mods} codes, worn as accessories ${canCharm(player) ? "✅" : "❌ update ArcaneMP"} · wearing: ${modOn.join(", ") || "none"}${nh.length ? ` · game clothes hidden under it: ${nh.join(", ")}` : ""}`);
  // v1.8.1 ชิ้นที่ถอดจากวงล้อ / ตู้ รอใส่คืน (+ ชุดตั้งต้นที่เกมใส่แทน)
  const om = offOf(player);
  const pend = SLOT_IDS.concat(CHARM_SLOT_IDS).filter((x) => om[x]).map((x) => `${(SLOTS.find((y) => y.id === x) || CHARM_SLOTS.find((y) => y.id === x) || { th: x }).th} ${gearName(om[x])}${om.auto && om.auto[x] ? ` (เกมใส่ ${gearName(om.auto[x])} แทน)` : ""}`);
  out.push(`ถอดค้างไว้รอใส่คืน: ${pend.join(" · ") || "ไม่มี"}`);
  out.push(`รูปไอคอน: วงล้อ F4 ตั้งแล้ว ${icn}/${WHEEL_SEGS.length} ช่อง · ชุดเซตในกระเป๋า ${settings.icons.set ? "ตั้งรูปแล้ว" : "ใช้อีโมจิ 👔"}`);
  const sets = setsOf(player), last = r && r.lastSet && setsData[r.lastSet];
  out.push(`เซต ${sets.length}/${settings.maxSets} (ในกระเป๋า ${sets.filter((x) => x.inBag).length}) · เซตล่าสุด: ${last ? last.name : "ไม่มี"}`);
  const shops = clothesShops();
  out.push(`ร้านชุด ${shops.length} ร้าน (ชุดที่ขายรวม ${shops.reduce((n, x) => n + linesOf(x.id).length, 0)}) · ตู้เสื้อผ้า ${pointsData.list.filter((x) => x.kind === "wardrobe").length} จุด · ร้านตัดผม ${pointsData.list.filter((x) => x.kind === "barber").length} จุด`);
  let best = null;
  for (const pt of pointsData.list) { const dd = distTo(player, pt); if (dd < Infinity && (!best || dd < best.d)) best = { pt, d: dd }; }
  out.push(best ? `จุดที่ใกล้สุด: ${best.pt.name} ${(best.d / 100).toFixed(1)} ม. (${best.d <= rangeOf(best.pt) ? `อยู่ในระยะ กด ${fpKind(best.pt.kind).key.toUpperCase()} ได้` : `ต้องเข้าไปใกล้กว่า ${((best.pt.rangeCm || settings.rangeCm) / 100).toFixed(1)} ม.`})` : "ไม่มีตู้เสื้อผ้า/ร้านตัดผมในแผนที่นี้");
  out.push(`ปุ่ม: ${fpKind("wardrobe").key.toUpperCase()} = ตู้ · ${fpKind("barber").key.toUpperCase()} = ร้านตัดผม · ${settings.keys.wheel.toUpperCase()} = วงล้อถอดชุด · /barbercheck = ดูหมวดหน้าตาที่เกมมี`);
  return out;
}
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "clothescheck") return;
  const lines = checkLines(player);
  for (const l of lines) say(player, l, !/❌/.test(l));
  console.log(`[${RES}] clothescheck ${nameOf(player)}: ${lines.slice(1).join(" | ")}`);
});

// ---------------------------------------------------------------------
// v1.5.0 /wear (แอดมินที่จัดการร้านชุดได้): เสกของตกแต่งให้ตัวเอง ใส่ทันที + เข้าตู้ · /wear off = ถอดหมด
// ไม่ใส่ m / f = ใช้แบบที่ตรงกับตัวละคร
// ---------------------------------------------------------------------
const WEAR_HELP = "Use: /wear cat white|black|red|brown · /wear wings white|black [m|f] · /wear mask [m|f] · /wear off";
function findCharm(words, g) {
  const sex = words.includes("m") ? "M" : words.includes("f") ? "F" : g;
  const key = words.filter((x) => x !== "m" && x !== "f").join(" ");
  for (const [id, c] of CHARMS) if (c.cmd === key && (!c.g || c.g === sex)) return id;
  return "";
}
Events.on("chatCommand", (player, message, command, args) => {
  if (String(command || "").toLowerCase() !== "wear") return;
  if (!can(player, "manage")) return say(player, "/wear is for admins only", false);
  const words = (Array.isArray(args) ? args.join(" ") : String(message || "").replace(/^\s*\/?wear\b/i, "")).toLowerCase().split(/\s+/).filter(Boolean);
  if (!recKey(player)) return say(player, "Your character is still loading, try again", false);
  const off = words.length === 1 && words[0] === "off";
  const id = off ? "" : findCharm(words, genderOf(player));
  if (!off && !id) return say(player, WEAR_HELP, false);
  if (id && !fitsBody(player, id)) return say(player, `That one is for ${CHARMS.get(id).g === "F" ? "female" : "male"} characters. Leave out m / f to get yours`, false);
  if (busy.has(player.id)) return say(player, "Please wait a moment and try again", false);
  return queued(player, async () => {
    await endTrial(player, false);
    if (off) { for (const s of CHARM_SLOT_IDS) if (charmsOf(player)[s]) setCharm(player, s, ""); }
    else {
      if (!canCharm(player)) throw new Error("update ArcaneMP first");
      const r = rec(player);
      if (!r.owned.includes(id)) r.owned.push(id);
      setCharm(player, slotOf(id), id);
    }
    log("clothesWear", player, null, { gear: id || "off" });
    say(player, off ? "Accessories taken off" : `Wearing ${id} (saved in your wardrobe)`);
    pushUi(player);
  }).catch((e) => say(player, `Could not do that: ${errText(e)}`, false));
});

// ---------------------------------------------------------------------
// v1.7.1 /weartest <รหัส>: แอดมินลองแสดงชุดจากม็อดบนตัวแบบของตกแต่ง (setCosmetic) · ไม่เก็บ ไม่จำ
// ไว้ดูว่าชุดที่เกมไม่มีในรายชื่อของ (เช่น NifflerOutfit_Common) ขึ้นบนตัวได้ไหม · /weartest off = ถอด
// แชทในเกมไม่มีฟอนต์ไทย ข้อความเป็นภาษาอังกฤษ
// ---------------------------------------------------------------------
const TEST_KEY = "pkclo_test";
const testing = new Map(); // player.id → รหัสที่ลองอยู่
function wearTest(player, raw) {
  if (!can(player, "manage")) return say(player, "/weartest is for admins only", false);
  const arg = String(raw || "").trim().split(/\s+/).filter(Boolean)[0] || "";
  if (!arg) return say(player, "Use: /weartest <code> (example: /weartest NifflerOutfit_Common) · /weartest off", false);
  if (!canCharm(player)) return say(player, "This server's ArcaneMP has no setCosmetic, update ArcaneMP first", false);
  if (arg.toLowerCase() === "off") {
    try { player.setCosmetic(TEST_KEY, null); } catch { /* ไม่เป็นไร */ }
    testing.delete(player.id);
    return say(player, "weartest: taken off");
  }
  if (!GEAR_RX.test(arg)) return say(player, `weartest: "${arg}" is not a gear code (example: Varsity_Gryff1_Common)`, false);
  const has = gameHas(), inList = has ? has.has(arg) : null;
  try { player.setCosmetic(TEST_KEY, { gear: arg }); }
  catch (e) { log("clothesWearTest", player, null, { gear: arg, error: errText(e) }); return say(player, `weartest: the game said no to ${arg}: ${errText(e)}`, false); }
  testing.set(player.id, arg);
  let shown = null;
  try { shown = typeof player.getCosmetics === "function" ? Object.keys(player.getCosmetics() || {}).map((x) => x.toLowerCase()).includes(TEST_KEY) : null; } catch { shown = null; }
  log("clothesWearTest", player, null, { gear: arg, inList, shown });
  say(player, `weartest: sent ${arg} to your character${shown === false ? " but the game did not keep it" : ""} · in the game's item list: ${inList === null ? "unknown" : inList ? "yes" : "no"}`, shown !== false);
  say(player, "Take a picture: does it show? Does it sit on top of your clothes? Type /weartest off to take it off");
}
Events.on("chatCommand", (player, message, command, args) => {
  if (String(command || "").toLowerCase() !== "weartest") return;
  wearTest(player, Array.isArray(args) ? args.join(" ") : String(message || "").replace(/^\s*\/?weartest\b/i, ""));
});

// v1.12.0 /vesttest: แอดมินลองชุดกั๊ก (หน้าตา 076) ใส่จริงบนตัว · /vesttest off ถอด · /vesttest reset หาตัวแทนใหม่ (แชทในเกมไม่มีฟอนต์ไทย)
Events.on("chatCommand", (player, message, command, args) => {
  if (String(command || "").toLowerCase() !== "vesttest") return;
  if (!can(player, "manage")) return say(player, "/vesttest is for admins only", false);
  const arg = String((Array.isArray(args) ? args[0] : String(message || "").replace(/^\s*\/?vesttest\b/i, "").trim()) || "").toLowerCase();
  if (!gearReady(player) || !rec(player)) return say(player, "vesttest: your character is still loading, try again", false);
  queued(player, async () => {
    await endTrial(player, false);
    if (arg === "off") return say(player, "vesttest: taken off");
    if (arg === "reset" && [linesData, playersData, setsData].some((x) => JSON.stringify(x).includes(`"${VEST}"`))) return say(player, "vesttest: the vest is already on sale or owned, reset is not allowed", false);
    if (arg === "reset") { delete settings.lookHosts[VEST]; save("settings"); return say(player, "vesttest: forgot the stand-in, type /vesttest to search again"); }
    if (testing.has(player.id)) { try { player.setCosmetic(TEST_KEY, null); } catch { /* ไม่เป็นไร */ } testing.delete(player.id); }
    say(player, `vesttest: Portkey_Clothes v${VERSION}, please wait (up to 15 seconds)`);
    if (lookFail) say(player, `vesttest: last failure = ${lookFail.replace(/[^\x20-\x7e]+/g, "-")}`, false);
    const h = await findHost(player, VEST, (id, bad) => say(player, `vesttest: ${id === VEST ? "real 076" : `stand-in ${id}`}: ${bad || "OK"}`, !bad));
    if (!h) return say(player, "vesttest: FAILED, the game refused every way. Take a picture of these lines", false);
    try { await tryOn(player, VEST); } catch (e) { return say(player, `vesttest: FAILED while wearing (${errText(e)}) ${lookFail.replace(/[^\x20-\x7e]+/g, "-")}. Take a picture of these lines`, false); }
    say(player, `vesttest: OK, worn through ${h}. Take a full body picture. Type /vesttest off to take it off`);
  }).catch((e) => say(player, `vesttest: FAILED (${errText(e)})`, false));
});

// v1.16.0 /dress1 /dress2 /dress3: แอดมินใส่ชุดของเซิร์ฟทั้งชุดในคำสั่งเดียว (ดู DRESS) · /dress1 off ถอดแล้วใส่ของเดิมคืน · /settest = /dress2
// ชิ้นที่ยังไม่มีจะเข้าตู้ให้ชั่วคราว (จำใน rec.setTest) ออกเกมกลางคันก็ยังถอดคืนได้ · ได้ลองเข้าเกมใหม่ด้วยว่าชุดยังอยู่
function setId(x) {
  if (x.id) return x.id;
  const ids = ((gameGear() || {})[x.slot] || []).filter((id) => x.rx.test(id)), sold = new Set(Object.values(linesData).flat().map((l) => l && l.id));
  return ids.find(lookTested) || ids.find((id) => sold.has(id)) || ids.find((id) => !/_Legendary$/.test(id)) || ids[0] || "";
}
async function setTestOff(player) {
  const r = rec(player), t = r && r.setTest;
  if (!t) return false;
  for (const x of SLOTS.map((v) => ({ slot: v.id }))) {
    const id = t.on[x.slot];
    if (!id) continue;
    const mine = (wornId(player, x.slot) || {}).itemId === id, old = t.prev[x.slot];
    if (t.added.includes(id)) { r.owned = r.owned.filter((o) => o !== id); await removeOne(player, id); }
    if (!mine) continue;   // เปลี่ยนเป็นชุดอื่นไปแล้ว ไม่ต้องยุ่ง
    try { if (old && owns(player, old)) await wear(player, old); else await unequipP(player, x.slot); } catch (e) { console.warn(`[${RES}] dress off ${x.slot}: ${errText(e)}`); }
  }
  delete r.setTest; save("players"); snapLook(player);
  return true;
}
Events.on("chatCommand", (player, message, command, args) => {
  const cmd = String(command || "").toLowerCase();
  if (!/^(settest|dress\d*)$/.test(cmd)) return;
  if (!can(player, "manage")) return say(player, `/${cmd} is for admins only`, false);
  // "/dress1 off" · "/dress 1 off" (เว้นวรรคก็ได้)
  const words = (Array.isArray(args) ? args.map(String) : String(message || "").replace(/^\s*\/?[a-z]+\d*/i, "").trim().split(/\s+/)).filter(Boolean).map((x) => x.toLowerCase());
  const no = cmd === "settest" ? "2" : cmd.slice(5) || (/^\d+$/.test(words[0] || "") ? words.shift() : ""), arg = words[0] || "", dress = DRESS[no], tag = cmd === "settest" ? cmd : `dress${no}`;
  if (!dress && !(no === "" && arg === "off")) return say(player, `Type ${Object.keys(DRESS).map((k) => `/dress${k} (${DRESS[k].F})`).join(" · ")} · /dress off takes it off`, false);
  if (!gearReady(player) || !rec(player)) return say(player, `${tag}: your character is still loading, try again`, false);
  queued(player, async () => {
    const r = rec(player);
    await endTrial(player, false);
    const had = await setTestOff(player);
    if (arg === "off") return say(player, had ? `${tag}: taken off` : `${tag}: nothing to take off`);
    if (r.fly && r.fly.on) return say(player, `${tag}: take off your flying outfit first`, false);
    if (testing.has(player.id)) { try { player.setCosmetic(TEST_KEY, null); } catch { /* ไม่เป็นไร */ } testing.delete(player.id); }
    say(player, `${tag}: Portkey_Clothes v${VERSION}, please wait (up to 30 seconds)`);
    say(player, `${tag}: ${genderOf(player) === "F" ? "girls'" : "boys'"} set: ${dress[genderOf(player) === "F" ? "F" : "M"]}`);
    const t = r.setTest = { on: {}, prev: {}, added: [] };
    let ok = 0;
    for (const x of dress.items) {
      if (player.connected === false) return;
      const id = setId(x);
      if (!id) { say(player, `${tag}: ${x.en}: FAILED, not in the game's item list`, false); continue; }
      const before = (wornId(player, x.slot) || {}).itemId || "";
      if (!(await findHost(player, id, (h, bad) => { if (bad) say(player, `${tag}: ${x.en}: ${h === id ? "real" : "stand-in"} ${h}: ${bad}`, false); }))) { say(player, `${tag}: ${x.en}: FAILED, the game refused every way`, false); continue; }
      // จดก่อนใส่ ออกเกมกลางคันจะได้ถอดคืนได้
      t.on[x.slot] = id; t.prev[x.slot] = before === id ? "" : before;
      if (!owns(player, id)) { t.added.push(id); r.owned.push(id); }
      save("players");
      try {
        if (charmsOf(player)[MOD_SLOT_OF(x.slot)]) await setCharm(player, MOD_SLOT_OF(x.slot), "");
        await wear(player, id); ok++;
        say(player, `${tag}: ${x.en}: OK, ${id}${hostOf(id) === id ? "" : ` worn through ${hostOf(id)}`}`);
      } catch (e) { say(player, `${tag}: ${x.en}: FAILED while wearing (${errText(e)})`, false); }
    }
    snapLook(player);
    say(player, `${tag}: ${ok} of ${dress.items.length} worn. Take a full body picture, front and back. Type /${tag} off to take it off`, ok === dress.items.length);
  }).catch((e) => say(player, `${tag}: FAILED (${errText(e)})`, false));
});

// ---------------------------------------------------------------------
// v1.2.1 /barbercheck: ถามเครื่องผู้เล่นว่าหน้าสร้างตัวละครของเกมมีหมวดหน้าตาอะไรบ้าง (ไว้หาหมวดสีปาก / แต่งหน้าจากมอด)
// ---------------------------------------------------------------------
const BARBER_KEYS = new Set(["hairStyle", "hairColour", "marking1", "marking0", "marking2", "facialHair", "facialHairColor", "browShape", "browColour"]);
const MAKEUP_RX = /lip|mouth|makeup|make_up|blush|liner|shadow|gloss|rouge|cosmetic|paint|lash|complex/i;
const schemaWait = new Map(); // player.id → เวลาที่ถาม (ตอบกลับได้ภายใน 15 วินาที)
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "barbercheck") return;
  const t0 = schemaWait.get(player.id);
  if (t0 && Date.now() - t0 < 5000) { say(player, "กำลังอ่านอยู่ รอสักครู่นะ"); return; }
  schemaWait.set(player.id, Date.now());
  say(player, `💇 barbercheck · Portkey_Clothes v${VERSION} · กำลังอ่านหมวดหน้าตาจากเกม... (ถ้าไม่มีผลขึ้นใน 5 วินาที ให้ออกเกมแล้วเข้าใหม่)`);
  send(player, "pkclo:schemaDump", {});
});
function schemaLines(p) {
  const out = [];
  const caps = Array.isArray(p.caps) ? p.caps.map((x) => String(x).slice(0, 24)).slice(0, 20) : [];
  if (p.err) {
    const why = { busy: "มีหน้าต่างแต่งตัว / ร้านตัดผม / เมนู ADMIN เปิดอยู่ ปิดก่อนแล้วลองใหม่", nosession: "เกมไม่ยอมเปิดโหมดแต่งหน้า", noschema: "เกมไม่ส่งรายชื่อหมวดมา" }[p.err] || "อ่านไม่ได้";
    out.push([`อ่านหมวดหน้าตาไม่ได้ ❌ ${why}`, false]);
    if (caps.length) out.push([`ความสามารถของหน้าแต่งตัว: ${caps.join(", ")}`, true]);
    return out;
  }
  const cats = (Array.isArray(p.cats) ? p.cats : []).slice(0, 120).map((c) => ({
    k: String((c && c.k) || "").slice(0, 48), n: Math.max(0, Math.trunc(Number(c && c.n) || 0)),
    s: Array.isArray(c && c.s) ? c.s.slice(0, 3).map((x) => String(x).slice(0, 40)) : [],
  })).filter((c) => c.k);
  out.push([`หมวดหน้าตาในเกมมี ${cats.length} หมวด (✂️ = อยู่ในร้านตัดผมแล้ว)`, true]);
  for (let i = 0; i < cats.length; i += 4) {
    out.push([cats.slice(i, i + 4).map((c) => `${BARBER_KEYS.has(c.k) ? "✂️" : "•"} ${c.k} (${c.n} แบบ)`).join(" · "), true]);
  }
  const mk = cats.filter((c) => MAKEUP_RX.test(c.k) && !BARBER_KEYS.has(c.k));
  if (mk.length) {
    out.push([`💋 หมวดที่น่าจะเป็นสีปาก / แต่งหน้า ที่ร้านตัดผมยังไม่มี ${mk.length} หมวด:`, true]);
    for (const c of mk.slice(0, 10)) out.push([`💋 ${c.k} (${c.n} แบบ) เช่น ${c.s.join(", ") || "-"}`, true]);
  } else {
    out.push(["💋 ไม่เจอหมวดสีปาก / แต่งหน้าเพิ่ม (ร้านตัดผมเพิ่มแท็บสีปากไม่ได้)", false]);
  }
  if (caps.length) out.push([`ความสามารถของหน้าแต่งตัว: ${caps.join(", ")}`, true]);
  return out;
}
onClient("pkclo:schema", (player, p) => {
  const t = schemaWait.get(player.id);
  schemaWait.delete(player.id);
  if (!t || Date.now() - t > 15000) return;
  const lines = schemaLines(p);
  for (const [l, good] of lines) say(player, l, good);
  console.log(`[${RES}] barbercheck ${nameOf(player)}: ${lines.map((x) => x[0]).join(" | ")}`);
});

// ---------------------------------------------------------------------
// API ให้ resource อื่น: Exports.get("Portkey_Clothes", "api")
// ---------------------------------------------------------------------
const api = {
  version: VERSION,
  /** Portkey_Shop เรียกตอนผู้เล่นกด E ที่ NPC ร้านประเภท "ร้านชุด": เปิดหน้าร้านชุด · คืนข้อความผิดพลาด หรือ null */
  openShop: (player, shopId) => openShop(player, shopId),
  /** ร้านนี้มีชุดวางขายกี่ชิ้น (หน้าแอดมินของร้านค้าใช้โชว์) */
  lineCount: (shopId) => linesOf(String(shopId || "")).length,
  /** ชุดที่ตัวละครนี้ซื้อแล้ว [gear id] */
  owned: (player) => ownedList(player).slice(),
  /** v1.2.0 ใส่ชุดการบินอยู่ไหม */
  flying: (player) => flying(player),
  /** v1.4.0 ตัวละครนี้มีชุดที่ร้านชุดจำไว้ไหม (มี = Portkey_Dormitory ไม่ต้องเติมชุดประจำบ้านตอนเข้าเกม) */
  /** v1.7.0 ช่องของชุดจากม็อด { รหัส: ช่อง } (Portkey_Dormitory ใช้จัดรายชื่อชุดของเกม) */
  modSlots: () => { const o = {}; for (const [id, v] of MOD) o[id] = v.slot; return o; },
  /** v1.7.0 เพศที่ใส่ได้ของชิ้นนี้ ("" = ทุกเพศ) */
  genderOnly: (id) => genderOnly(id),
  keepsLook: (player) => { const r = player ? rec(player) : null; return !!(r && r.look); },
  /** v1.4.0 resource อื่นเปลี่ยนชุดให้แล้ว (เช่น ได้บ้าน) ให้จำชุดที่ใส่อยู่ตอนนี้แทน */
  noteLook: (player) => snapLook(player),
};
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] export api failed: ${e.message}`); }

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false;
function startUp() {
  if (started) return;
  started = true;
  if (!registerWithAdmin()) { let n = 0; const t = setInterval(() => { if (registerWithAdmin() || ++n > 30) clearInterval(t); }, 2000); }
  registerWithBag();
  pushAll();
  for (const p of allOnline()) if (recKey(p)) applyCharmsQuiet(p, true);   // restart ระหว่างมีคนเล่น = ใส่ของตกแต่งให้ใหม่
  const g = gameGear(), n = g ? Object.values(g).reduce((a, x) => a + x.length, 0) : 0;
  const nLines = Object.values(linesData).reduce((a, x) => a + x.length, 0);
  console.log(`[${RES}] v${VERSION} ready: ${clothesShops().length} clothes shops, ${nLines} outfits for sale, ${pointsData.list.length} points, ${Object.keys(setsData).length} sets, game gear ${n} (data: ${DATA_DIR})`);
  if (!shopApi()) console.warn(`[${RES}] ${SHOP} not found: clothes shops are closed until it starts`);
  if (!hmpCore()) console.warn(`[${RES}] hmp-core not found: data is saved per account instead of per character`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) setTimeout(registerWithAdmin, 500);
  if (name === BAG) { bagHooked = null; setTimeout(registerWithBag, 500); }
  if (name === DORM || name === SHOP || name === SCHOOL) setTimeout(refreshAdmin, 500);
});
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  for (const p of allOnline()) { if (trials.has(p.id)) endTrial(p, false).catch(() => {}); clearCharms(p); }
  flushAll();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  try { const b = bag(); if (b && typeof b.unregisterVirtualItems === "function") b.unregisterVirtualItems("clothes"); } catch { /* ไม่เป็นไร */ }
  try { const b = bag(); if (b) { if (typeof b.unregisterItemMenu === "function") b.unregisterItemMenu("pkclothes_fly"); if (typeof b.unregisterEffect === "function") b.unregisterEffect("clothesFly"); } } catch { /* ไม่เป็นไร */ }
  started = false;
});
