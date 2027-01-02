// =====================================================================
// Portkey_Shop (ฝั่งเซิร์ฟเวอร์)  v1.3.0
// ร้านค้า NPC + ป้ายภาษาไทยเหนือหัว + ซื้อ / ขาย (รับซื้อ จำกัดต่อวัน) + โหมดวางร้านในเกม
// v1.1.0 ประเภทร้าน "ร้านชุด" (kind = "clothes"): กด E ที่ NPC แล้วเปิดหน้าร้านชุดของ Portkey_Clothes แทนหน้าร้านปกติ
// v1.3.0 ประเภทร้าน "ร้านไม้กายสิทธิ์" (kind = "wand"): กด E แล้วเปิดหน้าไม้เลือกเจ้าของของ Portkey_School · ประเภทร้านในหน้าแอดมินเป็นดรอปดาวน์
// แยกออกมาจาก Portkey_Bag 2.0.1 · เงิน ไอเท็ม น้ำหนัก สแตค ยังเป็นของ Portkey_Bag (ต้องมี Portkey_Bag 2.1.0+)
// v1.11.0 ประเภทร้าน "ตลาดกลาง" (kind = "market"): ผู้เล่นลงขายของให้กันเอง (ต้องมี Portkey_Bag 2.19.0+)
// v1.14.0 ร้านทุกแบบตั้งที่นี่ที่เดียว: ประเภท "ร้านค้าสัตว์" (kind = "pets") = ร้านขายของ + แลกน้ำผึ้งฟีนิกซ์ · รับร้านเดิมของตกปลาและสัตว์เลี้ยงเข้ามา (importShops) · ปุ่มขายทั้งหมด
// หน้าแอดมิน: เมนู ADMIN (sixski-admin) › 🏪 ร้านค้า
// เซิร์ฟเวอร์เป็นคนตัดสินทุกอย่าง ฝั่งผู้เล่นแค่แสดงผลและส่งคำขอมา
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Shop";
const VERSION = "1.16.0";

// ---------------------------------------------------------------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+ หน้า "ป้าย F"): ปุ่ม ชื่อป้าย ความสูง ระยะ มาจากตัวกลาง
// ครั้งแรกที่ลงทะเบียน ตัวกลางจำค่าเดิมของระบบนี้ไว้ · ไม่มี sixski-hud = ใช้ค่าเดิมและป้ายเดิม
// ---------------------------------------------------------------------
const FP_DEF = {
  "Portkey_Shop.shop": () => ({ name: "ร้านค้า", key: settings.keys.shop, text: "{ชื่อ}", zCm: 100, rangeM: settings.shopRangeM }),
};
const fpLive = {};   // id -> ค่าจากตัวกลาง
const fpOf = (id) => fpLive[id] || FP_DEF[id]();
function fpChanged() { broadcast(); }
const fpShop = () => fpOf("Portkey_Shop.shop");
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
// v1.2.0 ส่งสัญญาณภารกิจให้สมุดเวทมนตร์ (Portkey_Book) · ไม่มีสมุด = ไม่ทำอะไร
function questEvent(p, type, data) { try { const b = Exports.get("Portkey_Book", "api"); if (b && typeof b.event === "function") b.event(p, type, data); } catch { /* ไม่มีสมุด */ } }

// v1.0.2 กันโกง: คำสั่งจากเครื่องผู้เล่น (pkshop:*) ผ่านด่านนี้ก่อน · จำกัดความถี่ต่อคำสั่ง
// เกิน / ส่งค่าแปลก = แจ้งระบบเฝ้าระวังของ sixski-admin (1.10.0+) · ไม่มี = เขียน console
const guardApi = () => { try { const g = Exports.get("sixski-admin", "api"); return g && typeof g.report === "function" ? g : null; } catch { return null; } };
function watch(player, what, pts, detail) {
  const g = guardApi();
  try { if (g) return g.report(player, what, { res: RES, pts, detail }); } catch (e) { console.error(`[${RES}] watch report failed: ${e && e.message}`); }
  console.error(`[${RES}] WATCH ${(() => { try { return player.nickname; } catch { return "?"; } })()}: ${what}${detail ? ` (${detail})` : ""}`);
}
const RATE = { "pkshop:buildOp": [400, 5000], "pkshop:buy": [20, 10000], "pkshop:sell": [20, 10000], "pkshop:sellAll": [10, 10000], "pkshop:mk": [30, 10000] };
const rateSeen = new Map();
function rateOk(player, name) {
  const [max, ms] = RATE[name] || [60, 5000];
  const g = guardApi();
  try { if (g && typeof g.rate === "function") return g.rate(player, name, max, ms, { res: RES }); } catch (e) { console.error(`[${RES}] rate failed: ${e && e.message}`); }
  const k = `${player && player.id}|${name}`, t = Date.now(), a = (rateSeen.get(k) || []).filter((x) => x > t - ms); a.push(t); rateSeen.set(k, a);
  if (a.length === max + 1) watch(player, `ส่ง "${name}" ถี่ผิดปกติ`, 1);
  return a.length <= max;
}
function onClient(name, fn) {
  Events.onClient(name, (player, ...rest) => {
    try { if (!rateOk(player, name)) return; } catch (e) { console.error(`[${RES}] guard ${name} failed: ${e && e.message}`); }
    return fn(player, ...rest);
  });
}
const BAG = "Portkey_Bag";
const HOST = "sixski-admin";
const PAGE_ID = "shop";

// ---------------------------------------------------------------------
// resource ที่ต้องใช้: Portkey_Bag (เงิน/ไอเท็ม) และ sixski-admin (เมนู ADMIN)
// ---------------------------------------------------------------------
let bagApi = null, hostApi = null;
function bag() {
  if (!bagApi) { try { bagApi = Exports.get(BAG, "api"); } catch { bagApi = null; } }
  return bagApi && typeof bagApi.item === "function" ? bagApi : null;
}
function host() {
  if (!hostApi) { try { hostApi = Exports.get(HOST, "api"); } catch { hostApi = null; } }
  return hostApi && typeof hostApi.registerPage === "function" ? hostApi : null;
}
const allOnline = () => { try { return PlayerManager.getAll(); } catch { return []; } };
// สิทธิ์ใหม่อยู่หัวข้อ "ร้านค้า" · ยศที่เคยติ๊กสิทธิ์ร้านไว้ตอนอยู่ในกระเป๋า (Portkey_Bag.*) ยังใช้ได้เหมือนเดิม
const PERMS = [
  ["shopManage", "สร้าง / แก้ / ลบร้านค้า"],
  ["restock", "เติมสินค้าในร้าน"],
  ["shopSettings", "แก้ตั้งค่าร้าน (ปุ่มเปิดร้าน / ระยะซื้อ)"],
];
const OLD_PERM = { shopManage: "shopManage", restock: "restock", shopSettings: "bagSettings" };
function can(player, perm) {
  const h = host(); if (!h) return false;
  try { return !!(h.can(player, `${RES}.${perm}`) || (OLD_PERM[perm] && h.can(player, `${BAG}.${OLD_PERM[perm]}`))); } catch { return false; }
}
const log = (type, actor, target, detail) => { try { host() && host().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } };
const toast = (p, text, ok = true) => { try { host() && host().notify(p, text, ok, RES); } catch { /* ไม่เป็นไร */ } };

// ---------------------------------------------------------------------
// ที่เก็บไฟล์ (data\Portkey_Shop)
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const SERVER_DIR = path.resolve(RES_DIR, "..", "..");
const DATA_DIR = path.join(SERVER_DIR, "data", RES);
const BAG_DATA = path.join(SERVER_DIR, "data", BAG);

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// เปิดครั้งแรก: ก๊อปร้านทั้งหมดจาก data\Portkey_Bag\shops.json (ไฟล์เดิมไม่ลบ)
// + ปุ่มเปิดร้าน / ระยะซื้อ จากตั้งค่ากระเป๋า + ยอดขายวันนี้ของร้านรับซื้อ
let migrated = "";
if (!fs.existsSync(path.join(DATA_DIR, "shops.json"))) {
  const old = readJson(path.join(BAG_DATA, "shops.json"), null);
  if (old && Array.isArray(old.list)) {
    try {
      const os = readJson(path.join(BAG_DATA, "settings.json"), {});
      writeJson(path.join(DATA_DIR, "shops.json"), old);
      writeJson(path.join(DATA_DIR, "settings.json"), {
        shopRangeM: Number(os.shopRangeM) > 0 ? Number(os.shopRangeM) : 4,
        keys: { shop: (os.keys && os.keys.shop) || "e" },
      });
      const players = readJson(path.join(BAG_DATA, "players.json"), {}), sold = {};
      for (const [k, a] of Object.entries(players || {})) if (a && a.sold && a.sold.day === today() && a.sold.n) sold[k] = a.sold;
      writeJson(path.join(DATA_DIR, "sold.json"), sold);
      migrated = `copied ${old.list.length} shops from data/${BAG}/shops.json`;
    } catch (e) { console.error(`[${RES}] copy shops from ${BAG} failed: ${e.message}`); }
  }
}

const stores = {};
function store(name, fallback) {
  const file = path.join(DATA_DIR, name + ".json");
  if (!fs.existsSync(file)) writeJson(file, fallback);
  stores[name] = { file, data: readJson(file, fallback), timer: null };
  return stores[name].data;
}
function save(name) {
  const s = stores[name];
  if (!s || s.timer) return;
  s.timer = setTimeout(() => { s.timer = null; writeJson(s.file, s.data); }, 1500);
}
function flushAll() {
  for (const s of Object.values(stores)) {
    if (s.timer) { clearTimeout(s.timer); s.timer = null; }
    writeJson(s.file, s.data);
  }
}

const settings = store("settings", {});
if (!(Number(settings.shopRangeM) > 0)) settings.shopRangeM = 4;
if (!settings.keys || typeof settings.keys !== "object") settings.keys = {};
if (!settings.keys.shop) settings.keys.shop = "e";
const shopsData = store("shops", { list: [] });
if (!Array.isArray(shopsData.list)) shopsData.list = [];
// ร้านรับซื้อของ Portkey_Bag 1.5.0 เก็บที่ shop.buyback → shop.buy (จำกัดต่อวันยังอยู่)
for (const shop of shopsData.list) {
  if (!Array.isArray(shop.buyback)) continue;
  const buy = Array.isArray(shop.buy) ? shop.buy : [];
  for (const x of shop.buyback) if (x && x.itemId && !buy.some((y) => y.itemId === x.itemId)) buy.push({ itemId: x.itemId, price: x.price, dayLimit: x.dayLimit || 0 });
  shop.buy = buy;
  delete shop.buyback;
  save("shops");
}
// v1.1.0 ประเภทร้าน: "" = ร้านขายของ (เดิม) · "clothes" = ร้านชุด (หน้าร้านเป็นของ Portkey_Clothes)
// v1.3.0 "wand" = ร้านไม้กายสิทธิ์ (หน้าร้านเป็นของ Portkey_School: ไม้เลือกเจ้าของ + สกินไม้)
// v1.11.0 "market" = ตลาดกลาง
// v1.14.0 "pets" = ร้านค้าสัตว์ (ซื้อขายเหมือนร้านขายของ + แลกน้ำผึ้งด้วยของหายาก shop.honey ชิ้น · 0 = ปิดแลก)
const KINDS = ["", "clothes", "wand", "market", "pets"];
const KIND_NAME = { clothes: "ร้านชุด", wand: "ร้านไม้กายสิทธิ์", market: "ตลาดกลาง" };
const cleanKind = (v) => (KINDS.includes(String(v || "")) ? String(v || "") : "");
for (const shop of shopsData.list) { if (shop && shop.kind !== undefined && !cleanKind(shop.kind)) delete shop.kind; }
const kindOf = (shop) => cleanKind(shop && shop.kind);
const CLOTHES = "Portkey_Clothes";
function clothes() { try { const a = Exports.get(CLOTHES, "api"); return a && typeof a.openShop === "function" ? a : null; } catch { return null; } }
const SCHOOL = "Portkey_School";
function school() { try { const a = Exports.get(SCHOOL, "api"); return a && typeof a.openWandShop === "function" ? a : null; } catch { return null; } }
const PETS = "sixski-pets", TRADE_ID = "honeyTrade";
function pets() { try { const a = Exports.get(PETS, "api"); return a && typeof a.honeyTrade === "function" ? a : null; } catch { return null; } }
const cleanHoney = (v) => Math.max(0, Math.min(100, Math.trunc(Number(v) || 0)));
const soldData = store("sold", {});   // ตัวละคร -> { day, n: { "ร้าน:ไอเท็ม": จำนวน } }

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function msg(player, text, ok = true) { send(player, "pkshop:msg", { ok, msg: text }); }
function noteMsg(player, text, ok = true) { send(player, "pkshop:msg", { ok, msg: text, note: true }); }   // v1.11.0 แจ้งเตือนที่ไม่ใช่คำตอบของปุ่ม
function alertBox(player, title, text) { send(player, "pkshop:alert", { title, text }); }
function posOf(player) {
  let loc = null, p = null;
  try { loc = player.location(); } catch { /* ยังไม่พร้อม */ }
  try { p = player.position; } catch { /* ยังไม่พร้อม */ }
  const src = p || loc;
  if (!src || typeof src.x !== "number") return null;
  return { x: src.x, y: src.y, z: src.z, yaw: (loc && loc.yaw) || 0, areaId: (loc && loc.areaId) || "Overland" };
}
function dist(a, b) {
  if (!a || !b || (a.areaId && b.areaId && a.areaId !== b.areaId)) return Infinity;
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}
const itemOf = (id) => { try { return bag() ? bag().item(id) : null; } catch { return null; } };
const currency = () => { try { return bag().currency(); } catch { return "ซิกเกิ้ล"; } };
const acctKey = (player) => { try { return bag().accountKey(player); } catch { return "nick:" + String(player.nickname || "?"); } };
const IMG_BASE = `/${BAG}/ui/`;
const imgUrl = (p) => (!p || /^(https?:|fw:|\/|data:)/.test(p) ? p || "" : IMG_BASE + p);
function soldBook(player) {
  const k = acctKey(player);
  let b = soldData[k];
  if (!b || b.day !== today()) b = soldData[k] = { day: today(), n: {} };
  return b;
}
const soldToday = (player, shopId, itemId) => soldBook(player).n[`${shopId}:${itemId}`] || 0;

// ---------------------------------------------------------------------
// NPC คนขาย
// ---------------------------------------------------------------------
const NPC_CANDIDATES = [
  ["AlbieWeekes", "Albie Weekes"],
  ["GerboldOllivander", "Gerbold Ollivander (ร้านไม้กายสิทธิ์)"],
  ["PercivalPippin", "Percival Pippin"],
  ["NearlyHeadlessNick", "Nearly Headless Nick (ผี)"],
  ["SortingHat", "หมวกคัดสรร"],
  ...Array.from({ length: 14 }, (_, i) => [`T3TownspersonMale${i + 1}`, `ชาวบ้านชาย ${i + 1}`]),
  ...Array.from({ length: 13 }, (_, i) => [`T3TownspersonFemale${i + 1}`, `ชาวบ้านหญิง ${i + 1}`]),
];
let npcList = NPC_CANDIDATES;
function buildNpcList() {
  if (typeof Character.isAllowed !== "function") return;
  npcList = NPC_CANDIDATES.filter(([id]) => { try { return Character.isAllowed(id); } catch { return false; } });
}
// ใช้ชื่อเดียวกับตอนอยู่ในกระเป๋า: NPC ที่ Portkey_Bag 2.0 สร้างไว้ถูกแทนที่ ไม่ซ้อนกัน
const npcKey = (shop) => `${BAG}-shop-${shop.id}`;
// v1.4.0 ร้านไม้กายสิทธิ์ใช้ Gerbold Ollivander เสมอ (แอดมินเปลี่ยนไม่ได้)
const WAND_NPC = "GerboldOllivander";
const npcOf = (shop) => (kindOf(shop) === "wand" ? WAND_NPC : shop.npc);
const npcNow = new Map();   // shop id -> NPC ที่ยืนอยู่จริง (สร้างตัวที่เลือกไม่ได้ = ใช้ชาวบ้านแทน)
function spawnShop(shop) {
  try { Character.destroy(npcKey(shop)); } catch { /* ยังไม่มี */ }
  npcNow.delete(shop.id);
  for (const m of [npcOf(shop), "T3TownspersonMale3"].filter(Boolean)) {
    try {
      if (typeof Character.isAllowed === "function" && !Character.isAllowed(m)) continue;
      const c = Character.create(npcKey(shop), m, { x: shop.x, y: shop.y, z: shop.z, yaw: shop.yaw || 0 });
      try { c.setVirtualWorld(0, shop.areaId || "Overland"); } catch { /* ไม่เป็นไร */ }
      npcNow.set(shop.id, m);
      return true;
    } catch (e) { console.warn(`[${RES}] NPC "${m}" failed: ${e.message}`); }
  }
  console.error(`[${RES}] shop ${shop.id}: could not spawn any NPC`);
  return false;
}

// ---------------------------------------------------------------------
// ข้อมูลที่ส่งให้ฝั่งผู้เล่น
// ---------------------------------------------------------------------
const findShop = (id) => shopsData.list.find((x) => x.id === id) || null;
function shopView(shop, player) {
  const B = bag();
  const w = B ? B.weight(player) : { weight: 0, max: 0 };
  const count = (id) => (B ? B.count(player, id) : 0);
  const card = (x) => { const d = itemOf(x.itemId); return d ? { d, x } : null; };
  const stock = (shop.stock || []).map(card).filter(Boolean).map(({ d, x }) => ({ itemId: x.itemId, label: d.label, icon: d.icon || "📦", image: imgUrl(d.image), desc: d.desc || "",
    price: x.price, limited: !!x.limited, qty: x.qty, owned: count(x.itemId), maxStack: d.maxStack, weight: d.weight }));
  const buy = (shop.buy || []).map(card).filter(Boolean).map(({ d, x }) => ({ itemId: x.itemId, label: d.label, icon: d.icon || "📦", image: imgUrl(d.image), desc: d.desc || "",
    price: x.price, owned: count(x.itemId), dayLimit: x.dayLimit || 0, left: x.dayLimit ? Math.max(0, x.dayLimit - soldToday(player, shop.id, x.itemId)) : null }));
  // v1.14.0 ร้านค้าสัตว์: แลกน้ำผึ้งด้วยของหายาก (จ่ายด้วยของแทนเงิน)
  const P = kindOf(shop) === "pets" && shop.honey > 0 ? pets() : null, H = P && itemOf(P.honeyItem);
  if (H) stock.push({ itemId: TRADE_ID, label: `แลก${H.label}`, icon: H.icon || "🍯", image: imgUrl(H.image), desc: "ใช้ของหายากที่สัตว์หามา ชนิดไหนก็ได้ ระบบใช้ชิ้นราคาถูกก่อน",
    price: shop.honey, limited: false, qty: 0, maxQty: 20, cur: "ของหายาก", curHave: P.rareCount(player), owned: count(P.honeyItem), maxStack: H.maxStack, weight: H.weight });
  return { id: shop.id, name: shop.name, currency: currency(), money: B ? B.money(player) : 0, weight: w.weight, maxWeight: w.max, stock, buy, ...(buy.length > 1 ? { sellAll: true } : {}) };
}
function cleanBuyList(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter((x) => x && itemOf(x.itemId) && !seen.has(x.itemId) && seen.add(x.itemId))
    .map((x) => ({ itemId: String(x.itemId), price: Math.max(0, Math.min(1e9, Math.trunc(Number(x.price) || 0))), dayLimit: Math.max(0, Math.min(1e6, Math.trunc(Number(x.dayLimit) || 0))) }));
}
function pushMe(player) {
  send(player, "pkshop:me", {
    key: fpShop().key, shopRangeCm: fpShop().rangeM * 100,
    shops: shopsData.list.map((s) => ({ id: s.id, name: s.name, x: s.x, y: s.y, z: s.z, areaId: s.areaId })),
  });
}
function broadcast() { for (const p of allOnline()) pushMe(p); }
const openShops = new Map();   // player.id -> shopId ที่เปิดหน้าร้านอยู่
function refreshShop(player) {
  const shop = findShop(openShops.get(player.id));
  if (shop && kindOf(shop) === "market") return sendMarket(player, true);
  if (shop) send(player, "pkshop:ui", { data: shopView(shop, player) });
}
function refreshShopFor(shopId) { for (const pl of allOnline()) if (openShops.get(pl.id) === shopId) refreshShop(pl); }

// ---------------------------------------------------------------------
// ผู้เล่น: เปิดร้าน / ซื้อ / ขาย
// ---------------------------------------------------------------------
const inRange = (player, shop) => dist(posOf(player), shop) <= fpShop().rangeM * 100;
onClient("pkshop:hello", (player) => pushMe(player));
onClient("pkshop:open", (player, p) => {
  const shop = p && findShop(p.id);
  if (!shop) return;
  if (!bag()) return msg(player, "ร้านปิดอยู่ (ไม่พบ Portkey_Bag 2.1.0)", false);
  if (!inRange(player, shop)) return msg(player, "อยู่ไกลร้านเกินไป", false);
  // v1.1.0 ร้านชุด: เปิดหน้าร้านชุดของ Portkey_Clothes (ลองใส่ได้) แทนหน้าร้านปกติ
  if (kindOf(shop) === "clothes") {
    const c = clothes();
    if (!c) return msg(player, "ร้านชุดปิดอยู่ (ไม่พบ Portkey_Clothes แจ้งแอดมิน)", false);
    let r = null;
    try { r = c.openShop(player, shop.id); } catch (e) { console.error(`[${RES}] ${CLOTHES} openShop failed: ${e && e.message}`); r = "เปิดร้านชุดไม่ได้ ลองใหม่อีกครั้ง"; }
    if (r) msg(player, String(r), false);
    return;
  }
  // v1.3.0 ร้านไม้กายสิทธิ์: เปิดหน้าไม้เลือกเจ้าของของ Portkey_School
  if (kindOf(shop) === "wand") {
    const w = school();
    if (!w) return msg(player, "ร้านไม้ปิดอยู่ (ไม่พบ Portkey_School 1.4.0 แจ้งแอดมิน)", false);
    let r = null;
    try { r = w.openWandShop(player, shop.id); } catch (e) { console.error(`[${RES}] ${SCHOOL} openWandShop failed: ${e && e.message}`); r = "เปิดร้านไม้ไม่ได้ ลองใหม่อีกครั้ง"; }
    if (r) msg(player, String(r), false);
    return;
  }
  openShops.set(player.id, shop.id);
  if (kindOf(shop) === "market") return sendMarket(player);   // v1.11.0
  send(player, "pkshop:ui", { data: shopView(shop, player) });
});
onClient("pkshop:closed", (player) => { openShops.delete(player.id); });
onClient("pkshop:buy", (player, p) => {
  if (!p) return;
  const B = bag(); if (!B) return msg(player, "ร้านปิดอยู่", false);
  const shop = findShop(p.shopId);
  if (!shop || !inRange(player, shop)) return msg(player, "ต้องอยู่ที่ร้านถึงจะซื้อได้", false);
  if (KIND_NAME[kindOf(shop)]) return msg(player, `ร้านนี้เป็น${KIND_NAME[kindOf(shop)]}`, false);
  if (p.itemId === TRADE_ID) {   // v1.14.0 แลกน้ำผึ้ง: ของเข้าออกทำที่ sixski-pets
    const P = kindOf(shop) === "pets" && shop.honey > 0 ? pets() : null;
    if (!P) return msg(player, "ร้านนี้ไม่เปิดแลก", false);
    const r = P.honeyTrade(player, p.qty, shop.honey) || {};
    msg(player, r.msg || "แลกไม่ได้", !!r.ok);
    return refreshShop(player);
  }
  const line = (shop.stock || []).find((x) => x.itemId === p.itemId);
  const d = line && itemOf(line.itemId);
  if (!d) return msg(player, "ร้านนี้ไม่มีสินค้านี้", false);
  const qty = Math.max(1, Math.min(999, Math.trunc(Number(p.qty) || 1)));
  if (line.limited && line.qty < qty) return alertBox(player, "สินค้าไม่พอ", line.qty > 0 ? `ร้านเหลือแค่ ${line.qty} ชิ้น` : "สินค้าหมดแล้ว");
  const cost = line.price * qty, money = B.money(player), cur = currency();
  if (money < cost) return alertBox(player, `${cur}ไม่พอ`, `ต้องใช้ ${cost} ${cur} (มีอยู่ ${money})`);
  const r = B.canAdd(player, line.itemId, qty);
  if (!r.ok) {
    const w = B.weight(player);
    return alertBox(player, r.full === "weight" ? "⚠ กระเป๋าเต็ม" : "⚠ ถือเพิ่มไม่ได้", `ซื้อ${d.label} x${qty} ไม่ได้ ${r.full === "weight" ? `ถือได้อีกแค่ ${r.room} ชิ้น (${w.weight} / ${w.max})` : r.msg}`);
  }
  if (cost > 0 && !B.takeMoney(player, cost)) return alertBox(player, `${cur}ไม่พอ`, `ต้องใช้ ${cost} ${cur}`);
  const g = B.give(player, line.itemId, qty);
  if (!g || !g.ok) { if (cost > 0) B.addMoney(player, cost, "คืนเงิน (ซื้อไม่สำเร็จ)", true); return alertBox(player, "⚠ ถือเพิ่มไม่ได้", (g && g.msg) || "ซื้อไม่สำเร็จ"); }
  if (line.limited) line.qty -= qty;
  save("shops");
  log("buy", player, null, { shop: shop.name, itemId: line.itemId, label: d.label, qty, cost });
  questEvent(player, "buy", { id: line.itemId, name: d.label, shop: shop.name, n: qty });   // v1.2.0 ภารกิจ: ซื้อของ
  msg(player, `ซื้อ${d.label} x${qty} (-${cost} ${cur})`);
  refreshShop(player);
});
onClient("pkshop:sell", (player, p) => {
  if (!p) return;
  const B = bag(); if (!B) return msg(player, "ร้านปิดอยู่", false);
  const shop = findShop(p.shopId);
  if (!shop) return msg(player, "ไม่พบร้านนี้", false);
  if (!inRange(player, shop)) return msg(player, "ต้องอยู่ที่ร้านถึงจะขายได้", false);
  if (KIND_NAME[kindOf(shop)]) return msg(player, `ร้านนี้เป็น${KIND_NAME[kindOf(shop)]} ไม่รับซื้อของ`, false);
  const line = (shop.buy || []).find((x) => x.itemId === p.itemId);
  const d = line && itemOf(line.itemId);
  if (!d) return msg(player, "ร้านนี้ไม่รับซื้อของชิ้นนี้", false);
  const have = B.count(player, line.itemId);
  if (have <= 0) return alertBox(player, "ไม่มีของ", `ไม่มี${d.label}ในกระเป๋า`);
  const book = soldBook(player), key = `${shop.id}:${line.itemId}`;
  const left = line.dayLimit ? Math.max(0, line.dayLimit - (book.n[key] || 0)) : Infinity;
  if (left <= 0) return alertBox(player, "ขายครบแล้ววันนี้", `ร้านนี้รับซื้อ${d.label}วันละ ${line.dayLimit} ชิ้นต่อคน พรุ่งนี้มาใหม่นะ`);
  const want = p.qty === "all" ? have : Math.max(1, Math.min(9999, Math.trunc(Number(p.qty) || 1)));
  if (want > have) return alertBox(player, "ของไม่พอ", `มี${d.label}อยู่แค่ ${have} ชิ้น`);
  const qty = Math.min(want, left);
  if (!B.take(player, line.itemId, qty)) return msg(player, "ขายไม่ได้", false);
  const gain = line.price * qty;
  if (gain > 0) B.addMoney(player, gain, `ขายให้ร้าน ${shop.name}`, true);
  if (line.dayLimit) { book.n[key] = (book.n[key] || 0) + qty; save("sold"); }
  log("sell", player, null, { shop: shop.name, itemId: line.itemId, label: d.label, qty, gain });
  questEvent(player, "sell", { id: line.itemId, name: d.label, shop: shop.name, n: qty });  // v1.2.0 ภารกิจ: ขายของ
  msg(player, `ขาย${d.label} x${qty} (+${gain} ${currency()})${qty < want ? ` · ขายได้แค่ ${qty} ชิ้น (ครบจำนวนต่อวัน)` : ""}`);
  refreshShop(player);
});
// v1.14.0 ขายทุกอย่างที่ร้านนี้รับซื้อ (เคารพจำนวนต่อวัน)
onClient("pkshop:sellAll", (player, p) => {
  const B = bag(); if (!B) return msg(player, "ร้านปิดอยู่", false);
  const shop = p && findShop(p.shopId);
  if (!shop || !inRange(player, shop)) return msg(player, "ต้องอยู่ที่ร้านถึงจะขายได้", false);
  if (KIND_NAME[kindOf(shop)]) return msg(player, `ร้านนี้เป็น${KIND_NAME[kindOf(shop)]} ไม่รับซื้อของ`, false);
  const book = soldBook(player); let n = 0, gain = 0; const did = [];
  for (const line of shop.buy || []) {
    const d = itemOf(line.itemId); if (!d) continue;
    const key = `${shop.id}:${line.itemId}`, left = line.dayLimit ? Math.max(0, line.dayLimit - (book.n[key] || 0)) : Infinity;
    const qty = Math.min(B.count(player, line.itemId), left);
    if (!(qty > 0) || !B.take(player, line.itemId, qty)) continue;
    const got = line.price * qty;
    if (got > 0) B.addMoney(player, got, `ขายให้ร้าน ${shop.name}`, true);
    if (line.dayLimit) { book.n[key] = (book.n[key] || 0) + qty; save("sold"); }
    n += qty; gain += got; did.push({ itemId: line.itemId, label: d.label, qty, gain: got });
    questEvent(player, "sell", { id: line.itemId, name: d.label, shop: shop.name, n: qty });
  }
  if (!n) return msg(player, "ไม่มีของที่ร้านนี้รับซื้อ", false);
  for (const x of did) log("sell", player, null, { shop: shop.name, itemId: x.itemId, label: x.label, qty: x.qty, gain: x.gain });
  msg(player, `ขายของ ${n} ชิ้น (+${gain} ${currency()})`);
  refreshShop(player);
});

// ---------------------------------------------------------------------
// v1.11.0 ⚖️ ตลาดกลาง (kind = "market"): ผู้เล่นลงขายของในกระเป๋าให้กันเอง · ทุกจุดเห็นของชุดเดียวกัน
// ของที่ลงขายย้ายจากกระเป๋ามาฝากที่ตลาด · เงินที่ขายได้พักเป็นยอดรวมต่อตัวละคร (bal) รอกดรับที่ตลาด
// ค่าวาง + ส่วนที่หักตอนขาย หายออกจากระบบ · ข้อมูลผูกกับตัวละคร (accountKey) ไม่ใช้ player id
// ---------------------------------------------------------------------
const MK_DONE = 10, MK_LOG = 300, DAY = 86400000;
const marketData = store("market", { next: 1, list: [], bal: {}, done: {}, log: [] });
if (!Array.isArray(marketData.list)) marketData.list = [];
if (!Array.isArray(marketData.log)) marketData.log = [];
for (const k of ["bal", "done"]) if (!marketData[k] || typeof marketData[k] !== "object") marketData[k] = {};
marketData.next = Math.max(Number(marketData.next) || 1, ...marketData.list.map((x) => (Number(x.id) || 0) + 1));
const MK_DEF = { on: true, fee: 2, feeMin: 20, cut: 3, days: 3, slots: 10 };
const mkNum = (v, lo, hi, def, dec = 0) => { const n = v === "" || v === null || v === undefined ? NaN : Number(v); if (!Number.isFinite(n)) return def; const m = 10 ** dec; return Math.max(lo, Math.min(hi, Math.round(n * m) / m)); };
function cleanMarket(p, old = MK_DEF) {
  const o = p && typeof p === "object" ? p : {}, seen = new Set();
  return {
    on: o.on === undefined ? old.on !== false : !!o.on,
    fee: mkNum(o.fee, 0, 50, old.fee, 2), feeMin: mkNum(o.feeMin, 0, 1e6, old.feeMin), cut: mkNum(o.cut, 0, 50, old.cut, 2),
    days: mkNum(o.days, 1, 30, old.days), slots: mkNum(o.slots, 1, 50, old.slots),
    rules: (Array.isArray(o.rules) ? o.rules : old.rules || []).filter((r) => r && r.itemId && !seen.has(String(r.itemId)) && seen.add(String(r.itemId))).slice(0, 2000).map((r) => {
      const lo = mkNum(r.lo, 0, 1e9, 0), hi = mkNum(r.hi, 0, 1e9, 0);
      return { itemId: String(r.itemId).slice(0, 60), lo: hi && lo > hi ? hi : lo, hi: hi && lo > hi ? lo : hi, ban: !!r.ban };   // 0 = ไม่กำหนด
    }),
  };
}
settings.market = cleanMarket(settings.market);
const mk = () => settings.market;
const mkRule = (id) => mk().rules.find((r) => r.itemId === id) || null;
const fmt = (n) => String(Math.trunc(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const leftOf = (l) => Math.max(0, l.n - l.sold);
const liveNow = (l, t = Date.now()) => !l.down && leftOf(l) > 0 && t < l.end;
const mkFee = (total) => (total > 0 ? Math.max(mk().feeMin, Math.ceil(Math.round(total * mk().fee * 100) / 10000)) : 0);
// เงินที่คนขายได้หลังหัก · คิดจากยอดสะสมของรายการ (ขายทีละชิ้นหรือทีเดียวหมด หักเท่ากัน) · l.cut = อัตราตอนลงขาย
const mkGot = (l, sold = l.sold) => { const gross = sold * l.price; return gross - Math.floor(Math.round(gross * l.cut * 100) / 10000); };
// ต้องมี Portkey_Bag 2.19.0 (บอกได้ว่าของไหนให้คนอื่นไม่ได้) · รุ่นเก่า = ปิดการลงขาย ไม่เดา
const mkBagOk = () => { const B = bag(); return !!(B && typeof B.tradable === "function"); };
function banWhy(id) {
  if (!itemOf(id)) return "ไม่มีไอเท็มนี้";
  const r = mkRule(id); if (r && r.ban) return "ห้ามขาย";
  try { return bag().tradable(id) ? "" : "ห้ามขาย"; } catch { return "ห้ามขาย"; }
}
function mkLog(type, who, itemId, n, v, to) {
  const d = itemOf(itemId);
  marketData.log.push({ t: Date.now(), type, who: String(who || ""), itemId: itemId || "", label: d ? d.label : itemId || "", n: n || 0, v: v || 0, ...(to ? { to: String(to) } : {}) });
  if (marketData.log.length > MK_LOG) marketData.log.splice(0, marketData.log.length - MK_LOG);
}
const mkOnline = (key) => allOnline().find((p) => acctKey(p) === key) || null;
const isMarket = (id) => { const s = findShop(id); return s && kindOf(s) === "market" ? s : null; };
function marketView(shop, player) {
  const B = bag(), me = acctKey(player), t = Date.now(), w = B.weight(player), items = {};
  const see = (id) => {
    if (items[id]) return true;
    const d = itemOf(id); if (!d) return false;
    const r = mkRule(id);
    items[id] = { label: d.label, icon: d.icon || "📦", image: imgUrl(d.image), category: d.category || "", maxStack: d.maxStack, weight: d.weight, owned: B.count(player, id), lo: r ? r.lo : 0, hi: r ? r.hi : 0 };
    return true;
  };
  const offers = marketData.list.filter((l) => liveNow(l, t) && see(l.itemId)).map((l) => ({ id: l.id, k: l.itemId, who: l.who, n: leftOf(l), p: l.price, at: l.at, ...(l.by === me ? { mine: true } : {}) }));
  const have = [];
  for (const x of B.items()) { const n = B.count(player, x.id); if (n > 0 && see(x.id)) have.push({ k: x.id, ban: banWhy(x.id) }); }
  const mine = marketData.list.filter((l) => l.by === me && leftOf(l) > 0).map((l) => {
    see(l.itemId);
    return { id: l.id, k: l.itemId, n: l.n, sold: l.sold, p: l.price, got: l.sold ? mkGot(l) : 0, left: Math.max(0, l.end - t), st: l.down ? "down" : t >= l.end ? "over" : "" };
  });
  const done = (marketData.done[me] || []).map((x) => { see(x.k); return { ...x }; });
  const cats = typeof B.categories === "function" ? B.categories().map((c) => ({ id: c.id, label: c.label })) : [];
  const { on, fee, feeMin, cut, days, slots } = mk();
  return { id: shop.id, name: shop.name, currency: currency(), money: B.money(player), weight: w.weight, maxWeight: w.max, on: on && mkBagOk(), rule: { fee, feeMin, cut, days, slots },
    cats, items, offers, bag: have, mine, done, wait: marketData.bal[me] || 0 };
}
function sendMarket(player, upd) { const shop = isMarket(openShops.get(player.id)); if (shop && bag()) send(player, "pkshop:market", { data: marketView(shop, player), ...(upd ? { upd: true } : {}) }); }
function refreshMarket() { for (const p of allOnline()) if (openShops.has(p.id)) sendMarket(p, true); }

const MK_OPS = {
  /** ลงขาย: { itemId, qty, price } */
  list(player, p, B, me) {
    if (!mkBagOk()) return "ตลาดยังรับลงขายไม่ได้ (Portkey_Bag เก่าเกินไป แจ้งแอดมิน)";
    if (!mk().on) return "ตลาดปิดรับลงขายชั่วคราว";
    const id = String(p.itemId || ""), d = itemOf(id);
    if (!d) return "ไม่พบของชิ้นนี้";
    if (banWhy(id)) return `${d.label} ลงขายในตลาดไม่ได้`;
    if (marketData.list.filter((l) => l.by === me && leftOf(l) > 0).length >= mk().slots) return `ลงขายครบ ${mk().slots} รายการแล้ว`;
    const qty = Math.trunc(Number(p.qty)), price = Math.trunc(Number(p.price));
    if (!(qty >= 1)) return "ใส่จำนวนที่จะลงขาย";
    if (qty > B.count(player, id)) return `มี${d.label}ไม่พอ`;
    if (!(price >= 1 && price <= 1e9)) return "ใส่ราคาต่อชิ้น";
    const r = mkRule(id);
    if (r && ((r.lo && price < r.lo) || (r.hi && price > r.hi))) return `ราคา${d.label}ต้องอยู่ในช่วงที่ตั้งได้ (${r.lo ? fmt(r.lo) : 1}${r.hi ? ` ถึง ${fmt(r.hi)}` : " ขึ้นไป"})`;
    const fee = mkFee(qty * price);
    if (B.money(player) < fee) return `${currency()}ไม่พอจ่ายค่าวาง ${fmt(fee)}`;
    if (!B.take(player, id, qty)) return `มี${d.label}ไม่พอ`;
    if (fee > 0 && !B.takeMoney(player, fee)) { B.give(player, id, qty); return `${currency()}ไม่พอจ่ายค่าวาง ${fmt(fee)}`; }
    const t = Date.now();
    marketData.list.push({ id: marketData.next++, by: me, who: String(player.nickname || "?"), itemId: id, n: qty, sold: 0, price, cut: mk().cut, at: t, end: t + mk().days * DAY });
    mkLog("list", player.nickname, id, qty, fee);
    log("shopMarket", player, null, { text: `ลงขาย ${d.label} x${qty} ชิ้นละ ${price} (ค่าวาง ${fee})`, itemId: id, qty, price, fee });
    msg(player, `ลงขาย ${d.label} x${qty} แล้ว (ค่าวาง ${fmt(fee)} ${currency()})`);
    return null;
  },
  /** ซื้อ: { offer, qty } */
  buy(player, p, B, me) {
    if (!mk().on) return "ตลาดปิดชั่วคราว";
    const l = marketData.list.find((x) => x.id === Number(p.offer));
    if (!l || !liveNow(l)) return "รายการนี้ขายไปแล้วหรือหมดเวลาแล้ว";
    if (l.by === me) return "ซื้อของที่ตัวเองลงขายไม่ได้";
    const d = itemOf(l.itemId); if (!d) return "ไม่พบของชิ้นนี้";
    if (banWhy(l.itemId)) return `${d.label} ซื้อขายในตลาดไม่ได้แล้ว`;
    const qty = Math.trunc(Number(p.qty));
    if (!(qty >= 1)) return "ใส่จำนวนที่จะซื้อ";
    if (qty > leftOf(l)) return `เหลือแค่ ${leftOf(l)} ชิ้น`;
    const cost = qty * l.price, cur = currency();
    if (B.money(player) < cost) return `${cur}ไม่พอ ต้องใช้ ${fmt(cost)}`;
    const r = B.canAdd(player, l.itemId, qty);
    if (!r.ok) return r.full === "weight" ? `กระเป๋าเต็ม ถือได้อีก ${r.room} ชิ้น` : r.msg || "กระเป๋าเต็ม";
    if (!B.takeMoney(player, cost)) return `${cur}ไม่พอ ต้องใช้ ${fmt(cost)}`;
    const g = B.give(player, l.itemId, qty);
    if (!g || !g.ok) { B.addMoney(player, cost, "คืนเงิน (ซื้อในตลาดไม่สำเร็จ)", true); return (g && g.msg) || "ซื้อไม่สำเร็จ"; }
    const gain = settle(l, qty, player.nickname);
    log("shopMarket", player, null, { text: `ซื้อ ${d.label} x${qty} จาก ${l.who} (${cost})`, itemId: l.itemId, qty, cost, seller: l.who, gain });
    msg(player, `ได้รับ ${d.label} x${qty} (-${fmt(cost)} ${cur})`);
    return null;
  },
  /** รับของคืน (เฉพาะชิ้นที่เหลือ): { id } */
  back(player, p, B, me) {
    const l = marketData.list.find((x) => x.id === Number(p.id) && x.by === me);
    const n = l ? leftOf(l) : 0;
    if (!n) return "รายการนี้ไม่มีของเหลือแล้ว";
    const d = itemOf(l.itemId); if (!d) return "ไอเท็มนี้ถูกลบออกจากเซิร์ฟแล้ว แจ้งแอดมิน";
    const g = B.give(player, l.itemId, n);
    if (!g || !g.ok) return `รับคืน ${d.label} x${n} ไม่ได้: ${(g && g.msg) || "กระเป๋าเต็ม"}`;
    marketData.list = marketData.list.filter((x) => x !== l);
    mkLog("back", player.nickname, l.itemId, n, 0);
    log("shopMarket", player, null, { text: `รับของคืน ${d.label} x${n}`, itemId: l.itemId, qty: n });
    msg(player, `ได้ของคืน ${d.label} x${n}`);
    return null;
  },
  /** รับเงินทั้งหมดที่ขายได้ */
  claim(player, p, B, me) {
    const amt = Math.trunc(marketData.bal[me] || 0);
    if (!(amt > 0)) return "ยังไม่มีเงินให้รับ";
    delete marketData.bal[me];
    const r = B.addMoney(player, amt, "ขายของในตลาดกลาง", true);
    if (!r || !r.ok) { marketData.bal[me] = amt; return "รับเงินไม่ได้ ลองใหม่อีกครั้ง"; }
    mkLog("claim", player.nickname, "", 0, amt);
    log("shopMarket", player, null, { text: `รับเงินขายของในตลาด ${amt}`, amount: amt });
    msg(player, `รับเงิน ${fmt(amt)} ${currency()}`);
    return null;
  },
};
/** ขายได้ qty ชิ้น: เงินเข้ายอดของคนขายทันที · ขายหมด = ย้ายไปรายการ "ขายหมดแล้ว" · คนขายออนไลน์ = แจ้งเตือน */
function settle(l, qty, buyer) {
  const before = mkGot(l); l.sold += qty;
  const gain = mkGot(l) - before, d = itemOf(l.itemId), label = d ? d.label : l.itemId;
  marketData.bal[l.by] = (marketData.bal[l.by] || 0) + gain;
  if (leftOf(l) <= 0) {
    marketData.list = marketData.list.filter((x) => x !== l);
    marketData.done[l.by] = [{ k: l.itemId, n: l.n, p: l.price, got: mkGot(l) }, ...(marketData.done[l.by] || [])].slice(0, MK_DONE);
  }
  mkLog("sale", l.who, l.itemId, qty, qty * l.price, buyer);
  const s = mkOnline(l.by);
  if (s) noteMsg(s, `⚖️ ขาย ${label} x${qty} ได้แล้ว รอรับ ${fmt(marketData.bal[l.by])} ${currency()}ที่ตลาดกลาง`);
  return gain;
}
onClient("pkshop:mk", (player, p) => {
  const fn = p && Object.prototype.hasOwnProperty.call(MK_OPS, String(p.op)) ? MK_OPS[p.op] : null;
  if (!fn) return;
  const B = bag(); if (!B) return msg(player, "ตลาดปิดอยู่", false);
  const shop = isMarket(p.shopId);
  if (!shop || !inRange(player, shop)) return msg(player, "ต้องอยู่ที่ตลาดกลางถึงจะทำได้", false);
  const why = fn(player, p, B, acctKey(player));
  if (why) msg(player, why, false); else save("market");
  refreshMarket();
});
// หมดเวลาขาย: ลงประวัติครั้งเดียว แล้วอัปเดตหน้าที่เปิดอยู่
function sweepMarket() {
  const t = Date.now(); let n = 0;
  for (const l of marketData.list) if (!l.over && !l.down && leftOf(l) > 0 && t >= l.end) { l.over = true; mkLog("expire", l.who, l.itemId, leftOf(l), 0); n++; }
  if (n) { save("market"); refreshMarket(); }
  return n;
}
setInterval(sweepMarket, 60000);

// ---------------------------------------------------------------------
// โหมดวางร้านในโลก: เงา NPC ลอยตรงหน้า เดินไปจุดที่ต้องการแล้วกดปุ่ม
// เมนู ADMIN ปิดชั่วคราว (เดินได้) · กดปุ่มเมนู = ยกเลิก แล้วเปิดเมนูกลับมา
// ---------------------------------------------------------------------
const BUILD_KEYS = { add: "num0", rotL: "num4", rotR: "num6" };
const shopBuilds = new Map();   // player.id -> { mode, shopId, name, npc, rot, ghost, timer }
const ghostKey = (pl) => `${RES}-ghost-${pl.id}`;
function ghostSpot(player, b) {
  const at = posOf(player); if (!at) return null;
  const yaw = (at.yaw * Math.PI) / 180;
  return { x: at.x + Math.cos(yaw) * 200, y: at.y + Math.sin(yaw) * 200, z: at.z, yaw: at.yaw + b.rot, areaId: at.areaId };
}
function updateGhost(player, force) {
  const b = shopBuilds.get(player.id); if (!b) return;
  const g = ghostSpot(player, b); if (!g) return;
  if (!force && b.ghost && Math.hypot(g.x - b.ghost.x, g.y - b.ghost.y) < 30 && Math.abs(g.yaw - b.ghost.yaw) < 5) return;
  b.ghost = g;
  try { Character.destroy(ghostKey(player)); } catch { /* ยังไม่มี */ }
  try {
    const c = Character.create(ghostKey(player), b.npc, { x: g.x, y: g.y, z: g.z, yaw: g.yaw });
    try { c.setVirtualWorld(0, g.areaId || "Overland"); } catch { /* ไม่เป็นไร */ }
  } catch { /* NPC นี้สร้างไม่ได้ ไม่มีเงาให้ดู */ }
}
const menuKey = () => { try { return String(host().menuKey() || "home"); } catch { return "home"; } };
function startBuild(player, b) {
  stopBuild(player, false);
  shopBuilds.set(player.id, b);
  updateGhost(player, true);
  b.timer = setInterval(() => updateGhost(player, false), 400);
  send(player, "pkshop:build", { on: true, keys: { ...BUILD_KEYS }, mode: b.mode, name: b.name, menuKey: menuKey() });
  try { host().hold(player, { onMenuKey: (pl) => { stopBuild(pl, false); try { host().release(pl, PAGE_ID); } catch { /* ไม่เป็นไร */ } } }); } catch { /* ไม่มีเมนู */ }
}
function stopBuild(player, reopen) {
  const b = shopBuilds.get(player.id); if (!b) return;
  clearInterval(b.timer);
  shopBuilds.delete(player.id);
  try { Character.destroy(ghostKey(player)); } catch { /* ไม่เป็นไร */ }
  send(player, "pkshop:build", { on: false });
  if (reopen) { try { host().release(player, PAGE_ID); } catch { /* ไม่เป็นไร */ } }
}
onClient("pkshop:buildOp", (player, d) => {
  const b = shopBuilds.get(player.id); if (!b || !d) return;
  if (!can(player, "shopManage")) return stopBuild(player, true);
  if (d.op === "rotL" || d.op === "rotR") { b.rot += d.op === "rotL" ? -15 : 15; updateGhost(player, true); return; }
  if (d.op !== "add") return;
  const g = ghostSpot(player, b); if (!g) return;
  const at = { x: g.x, y: g.y, z: g.z, yaw: g.yaw, areaId: g.areaId };
  let shop, text;
  if (b.mode === "move") {
    shop = findShop(b.shopId);
    if (!shop) return stopBuild(player, true);
    Object.assign(shop, at);
    log("shop", player, null, { move: shop.name });
    text = `ย้ายร้าน ${shop.name} แล้ว`;
  } else {
    shop = { id: "s" + Date.now().toString(36), name: b.name, npc: b.kind === "wand" ? WAND_NPC : b.npc, ...at, stock: [], buy: [], ...(b.kind ? { kind: b.kind } : {}) };
    if (b.kind === "pets") fillPets(shop);
    shopsData.list.push(shop);
    log("shop", player, null, { create: shop.name, npc: shop.npc, ...(shop.kind ? { kind: shop.kind } : {}) });
    text = `สร้างร้าน ${shop.name} แล้ว`;
  }
  save("shops");
  stopBuild(player, true);
  spawnShop(shop);
  broadcast();
  toast(player, text, true);
  refreshAdmin();
});

// ---------------------------------------------------------------------
// หน้า 🏪 ร้านค้า ในเมนู ADMIN
// ---------------------------------------------------------------------
const err = (e) => ({ error: e });
function clothesLines(id) { try { const c = clothes(); return c && typeof c.lineCount === "function" ? Number(c.lineCount(id)) || 0 : 0; } catch { return 0; } }
/** v1.14.0 ร้านค้าสัตว์ที่ยังว่าง: ใส่สินค้าและราคารับซื้อให้เลย (เหมือนร้านสัตว์ที่มีอยู่ · ยังไม่มีร้าน = ชุดเริ่มต้นของ sixski-pets) */
function fillPets(shop) {
  if ((shop.stock || []).length || (shop.buy || []).length) return;
  const from = shopsData.list.find((s) => s !== shop && kindOf(s) === "pets" && (s.stock || []).length && (s.buy || []).length), P = pets();
  let seed = from ? { stock: from.stock, buy: from.buy, honey: from.honey } : null;
  if (!seed) { try { seed = P && typeof P.shopSeed === "function" ? P.shopSeed() : null; } catch (e) { console.error(`[${RES}] ${PETS} shopSeed failed: ${e && e.message}`); } }
  if (!seed) return;
  shop.stock = (seed.stock || []).filter((x) => itemOf(x.itemId)).map((x) => ({ itemId: x.itemId, price: x.price, limited: false, qty: 0 }));
  shop.buy = cleanBuyList(seed.buy);
  shop.honey = cleanHoney(seed.honey);
}
function adminState(player) {
  const B = bag();
  const perms = Object.fromEntries(PERMS.map(([k]) => [k, can(player, k)]));
  const catalog = {};
  if (B) for (const x of B.items()) { const d = itemOf(x.id); if (d) catalog[x.id] = { label: d.label, icon: d.icon || "📦", image: d.image || "", category: d.category || "" }; }
  return {
    perms, bagOk: !!B, currency: currency(), catalog, npcList,
    cats: B && typeof B.categories === "function" ? B.categories() : [], // v1.5.0 ปุ่มหมวด
    imgBase: IMG_BASE,
    shops: shopsData.list.map((s) => ({ id: s.id, name: s.name, npc: npcOf(s), npcNow: npcNow.get(s.id) || "", kind: kindOf(s), lines: kindOf(s) === "clothes" ? clothesLines(s.id) : 0, ...(kindOf(s) === "pets" ? { honey: s.honey || 0 } : {}), stock: (s.stock || []).map((y) => ({ ...y })), buy: (s.buy || []).map((y) => ({ ...y })) })),
    clothesOk: !!clothes(), schoolOk: !!school(), petsOk: !!pets(),
    settings: { shopRangeM: fpShop().rangeM, key: fpShop().key },
    buildKeys: { ...BUILD_KEYS }, menuKey: menuKey(),
    // v1.11.0 ตลาดกลาง: กฎ (หน้าตั้งค่า) + ของที่วางขายอยู่ + ประวัติ
    market: { ...mk(), bagOk: mkBagOk() },
    rec: perms.shopManage ? recState() : null,   // v1.13.0 ราคาที่แนะนำ
    ...(perms.shopManage ? { marketList: marketData.list.filter((l) => leftOf(l) > 0).map((l) => ({ id: l.id, itemId: l.itemId, who: l.who, n: leftOf(l), p: l.price, left: Math.max(0, l.end - Date.now()), down: !!l.down })), marketLog: marketData.log.slice(-100).reverse() } : {}),
  };
}
const actions = {
  shopBuild(actor, p) {
    if (!can(actor, "shopManage")) return err("คุณไม่มีสิทธิ์");
    const move = p.mode === "move";
    const shop = move ? findShop(p.id) : null;
    if (move && !shop) return err("ไม่พบร้าน");
    startBuild(actor, { mode: move ? "move" : "create", shopId: shop ? shop.id : "", name: String((shop ? shop.name : p.name) || "ร้านค้า").slice(0, 40),
      npc: String((shop ? npcOf(shop) : cleanKind(p.kind) === "wand" ? WAND_NPC : p.npc) || "T3TownspersonMale3").slice(0, 60), rot: 180, kind: move ? kindOf(shop) : cleanKind(p.kind) });
    return null;
  },
  buildStop(actor) { stopBuild(actor, true); return null; },
  shopEdit(actor, p) {
    if (!can(actor, "shopManage")) return err("คุณไม่มีสิทธิ์");
    const shop = findShop(p.id);
    if (!shop) return err("ไม่พบร้าน");
    const before = { name: shop.name, kind: kindOf(shop), npc: shop.npc, stock: shop.stock, buy: shop.buy || [] };
    if (p.kind !== undefined) { const k = cleanKind(p.kind); if (k) shop.kind = k; else delete shop.kind; if (k !== before.kind) for (const [pid, sid] of openShops) if (sid === shop.id) openShops.delete(pid); }
    if (p.name) shop.name = String(p.name).slice(0, 40);
    if (p.npc) shop.npc = String(p.npc).slice(0, 60);
    if (kindOf(shop) === "wand") shop.npc = WAND_NPC;
    const npcChanged = shop.npc !== before.npc;
    if (Array.isArray(p.stock)) {
      const seen = new Set();   // v1.0.1 ของเดียวกันในร้านเดียว = เก็บแถวแรก
      shop.stock = p.stock.filter((x) => x && itemOf(x.itemId) && !seen.has(x.itemId) && seen.add(x.itemId)).map((x) => ({
        itemId: String(x.itemId), price: Math.max(0, Math.trunc(Number(x.price) || 0)), limited: !!x.limited, qty: Math.max(0, Math.trunc(Number(x.qty) || 0)),
      }));
    }
    if (Array.isArray(p.buy)) shop.buy = cleanBuyList(p.buy);
    if (kindOf(shop) !== "pets") delete shop.honey;
    else { if (p.honey !== undefined) shop.honey = cleanHoney(p.honey); if (before.kind !== "pets") fillPets(shop); }
    save("shops");
    if (npcChanged) spawnShop(shop);
    broadcast();
    refreshShopFor(shop.id);
    log("shop", actor, null, { edit: shop.name, before, after: { name: shop.name, kind: kindOf(shop), npc: shop.npc, stock: shop.stock, buy: shop.buy || [] } });
    return `บันทึกร้าน ${shop.name}`;
  },
  /** v1.10.0 วาร์ปไปหน้าร้าน (ยืนห่าง NPC 2 เมตร) */
  shopGoto(actor, p) {
    if (!can(actor, "shopManage") && !can(actor, "restock")) return err("คุณไม่มีสิทธิ์");
    const shop = findShop(p.id);
    if (!shop) return err("ไม่พบร้าน");
    const at = posOf(actor);
    if (at && at.areaId !== (shop.areaId || "Overland")) return err("ร้านอยู่คนละแผนที่ ไปที่แผนที่นั้นก่อน");
    const yaw = ((shop.yaw || 0) * Math.PI) / 180;
    try { actor.teleport(shop.x + Math.cos(yaw) * 200, shop.y + Math.sin(yaw) * 200, shop.z, { snapToGround: true }); } catch (e) { return err(`วาร์ปไม่ได้: ${e.message}`); }
    return `ไปที่ร้าน ${shop.name}`;
  },
  shopRestock(actor, p) {
    if (!can(actor, "restock")) return err("คุณไม่มีสิทธิ์");
    const shop = findShop(p.id);
    const line = shop && (shop.stock || []).find((x) => x.itemId === p.itemId);
    if (!line || !line.limited) return err("สินค้านี้ไม่ได้จำกัดจำนวน");
    const add = Math.trunc(Number(p.add));
    if (!add || add < 0 || add > 100000) return err("จำนวนไม่ถูกต้อง");
    const before = line.qty;
    line.qty += add;
    save("shops");
    refreshShopFor(shop.id);
    log("restock", actor, null, { shop: shop.name, itemId: line.itemId, before, after: line.qty });
    return `เติม ${(itemOf(line.itemId) || {}).label || line.itemId} +${add} (เหลือ ${line.qty})`;
  },
  shopDelete(actor, p) {
    if (!can(actor, "shopManage")) return err("คุณไม่มีสิทธิ์");
    const shop = findShop(p.id);
    if (!shop) return err("ไม่พบร้าน");
    shopsData.list = shopsData.list.filter((x) => x !== shop);
    save("shops");
    try { Character.destroy(npcKey(shop)); } catch { /* ไม่เป็นไร */ }
    for (const [pid, sid] of openShops) if (sid === shop.id) openShops.delete(pid);
    broadcast();
    log("shop", actor, null, { delete: shop.name });
    return `ลบร้าน ${shop.name}`;
  },
  /** v1.11.0 กฎตลาดกลาง: { on, fee, feeMin, cut, days, slots, rules: [{ itemId, lo, hi, ban }] } */
  marketSave(actor, p) {
    if (!can(actor, "shopSettings")) return err("คุณไม่มีสิทธิ์");
    const before = settings.market;
    settings.market = cleanMarket(p, before);
    save("settings");
    log("settings", actor, null, { resource: RES, before: { market: before }, after: { market: settings.market } });
    refreshMarket();
    return "บันทึกตลาดกลางแล้ว";
  },
  /** ถอดของออกจากตลาด: ของรอคนขายรับคืนที่แท็บของฉัน · ไม่คืนค่าวาง */
  marketDown(actor, p) {
    if (!can(actor, "shopManage")) return err("คุณไม่มีสิทธิ์");
    const l = marketData.list.find((x) => x.id === Number(p.id));
    if (!l || l.down || !leftOf(l)) return err("รายการนี้ไม่อยู่ในตลาดแล้ว");
    l.down = true;
    const label = (itemOf(l.itemId) || {}).label || l.itemId;
    mkLog("down", l.who, l.itemId, leftOf(l), 0, actor.nickname);
    log("shopMarket", actor, null, { text: `ถอด ${label} x${leftOf(l)} ของ ${l.who} ออกจากตลาด`, itemId: l.itemId, qty: leftOf(l), seller: l.who });
    save("market");
    const s = mkOnline(l.by); if (s) noteMsg(s, `${label} ถูกถอดออกจากตลาดกลาง รับของคืนได้ที่แท็บของฉัน`, false);
    refreshMarket();
    return `ถอด ${label} ออกจากตลาดแล้ว`;
  },
  marketView() { return null; },   // เปิดหน้าของในตลาด = ขอข้อมูลล่าสุด
};
function refreshAdmin() { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } }
function registerWithAdmin() {
  const h = host();
  if (!h) return false;
  try {
    h.registerPerms(RES, PERMS, "ร้านค้า");
    h.registerPage({
      id: PAGE_ID, name: "ร้านค้า", resource: RES,
      script: `/${RES}/ui/admin-shop.js`, style: `/${RES}/ui/admin-shop.css`,
      show: (p) => PERMS.some(([k]) => can(p, k)),
      state: (p) => adminState(p),
      act(p, type, data) { const fn = actions[type]; return fn ? fn(p, data || {}) : null; },
    });
    return true;
  } catch (e) { console.warn(`[${RES}] admin page: ${e.message}`); return false; }
}

// ---------------------------------------------------------------------
// API ให้ resource อื่น (Portkey_Bag ใช้เตือนก่อนลบไอเท็ม/รูป และเอาไอเท็มที่ลบออกจากร้าน)
// ---------------------------------------------------------------------
const shopApi = {
  /** v1.12.0 ผลการใส่ราคาปรับสมดุล -> { status, data } */
  economy: () => econ.view(),
  version: VERSION,
  /** ร้านทั้งหมด [{ id, name, kind ("" = ร้านขายของ · "clothes" = ร้านชุด · "wand" = ร้านไม้กายสิทธิ์ · "market" = ตลาดกลาง · "pets" = ร้านค้าสัตว์), stock: [{ itemId, price, limited, qty }], buy: [{ itemId, price, dayLimit }] }] */
  shops() { return shopsData.list.map((x) => ({ id: x.id, name: x.name, kind: kindOf(x), npc: npcOf(x), npcNow: npcNow.get(x.id) || "", stock: (x.stock || []).map((y) => ({ ...y })), buy: (x.buy || []).map((y) => ({ ...y })) })); },
  /** v1.14.0 รับร้านเดิมของระบบอื่นเข้ามา (ตกปลา / สัตว์เลี้ยง) ครั้งเดียวต่อร้าน: ลบแล้วไม่กลับมาอีก
   * importShops("sixski-pets", [{ id, name, npc, x, y, z, yaw, areaId, kind, honey, stock: [{ itemId, price }], buy: [{ itemId, price }] }]) -> จำนวนที่เพิ่ม · null = ยังไม่พร้อม (ลองใหม่ทีหลัง) */
  importShops(from, list) {
    if (!started || !bag()) return null;
    const ids = (Array.isArray(list) ? list : []).filter((x) => x && Number.isFinite(x.x) && Number.isFinite(x.y) && Number.isFinite(x.z));
    const done = shopsData.imported && typeof shopsData.imported === "object" ? shopsData.imported : (shopsData.imported = {});
    const seen = new Set(done[from] || []), made = [], ok = (y) => y && !!itemOf(y.itemId);
    const all = ids.filter((x) => !seen.has(String(x.id))).flatMap((x) => [...(x.stock || []), ...(x.buy || [])]);
    if (all.length && !all.some(ok)) return null;   // ไอเท็มยังไม่ลงทะเบียน
    for (const x of ids) {
      if (seen.has(String(x.id))) continue;
      seen.add(String(x.id));
      const kind = cleanKind(x.kind);
      made.push({ id: `${String(from).replace(/[^A-Za-z0-9]/g, "").toLowerCase()}${x.id}`, name: String(x.name || "ร้านค้า").slice(0, 40), npc: String(x.npc || "T3TownspersonMale3").slice(0, 60), x: x.x, y: x.y, z: x.z, yaw: Number(x.yaw) || 0, areaId: x.areaId || "Overland",
        stock: (x.stock || []).filter(ok).map((y) => ({ itemId: String(y.itemId), price: Math.max(0, Math.trunc(Number(y.price) || 0)), limited: false, qty: 0 })), buy: cleanBuyList(x.buy), ...(kind ? { kind } : {}), ...(kind === "pets" ? { honey: cleanHoney(x.honey) } : {}) });
    }
    done[from] = [...seen];
    shopsData.list.push(...made);
    save("shops"); flushAll();
    if (!made.length) return 0;
    made.forEach(spawnShop); broadcast(); refreshAdmin();
    log("shop", null, null, { import: from, shops: made.map((x) => x.name) });
    console.log(`[${RES}] ${made.length} shops moved here from ${from}`);
    return made.length;
  },
  /** v1.14.0 ราคารับซื้อที่ดีที่สุดจากทุกร้าน (ไม่มีร้านรับซื้อ = null) */
  buyPrice(itemId) { const l = shopsData.list.filter((s) => !KIND_NAME[kindOf(s)]).flatMap((s) => (s.buy || []).filter((x) => x.itemId === itemId).map((x) => x.price)); return l.length ? Math.max(...l) : null; },
  /** v1.1.0 ผู้เล่นยืนอยู่ที่ร้านนี้ไหม (ระยะเดียวกับตอนกด E) */
  inRange(player, shopId) { const s = findShop(shopId); return !!(s && player && inRange(player, s)); },
  /** v1.1.0 ปุ่มเปิดร้าน (เช่น "e") */
  shopKey() { return fpShop().key; },
  /** วางขาย / แก้ราคา / เอาออก (price = null) */
  setShopItem(shopId, itemId, price, actorName) {
    const shop = findShop(shopId);
    if (!shop || !itemOf(itemId)) return false;
    shop.stock = shop.stock || [];
    const before = shop.stock.map((y) => ({ ...y }));
    const line = shop.stock.find((x) => x.itemId === itemId);
    if (price === null || price === undefined) shop.stock = shop.stock.filter((x) => x.itemId !== itemId);
    else if (line) line.price = Math.max(0, Math.trunc(Number(price) || 0));
    else shop.stock.push({ itemId, price: Math.max(0, Math.trunc(Number(price) || 0)), limited: false, qty: 0 });
    save("shops"); broadcast(); refreshShopFor(shop.id);
    log("shop", null, null, { edit: shop.name, by: String(actorName || "api"), before: { stock: before }, after: { stock: shop.stock } });
    return true;
  },
  /** ตั้งราคารับซื้อ / เอาออก (price = null) */
  setShopBuyItem(shopId, itemId, price, actorName) {
    const shop = findShop(shopId);
    if (!shop || !itemOf(itemId)) return false;
    const before = (shop.buy || []).map((y) => ({ ...y }));
    let list = before.map((y) => ({ ...y }));
    if (price === null || price === undefined) list = list.filter((x) => x.itemId !== itemId);
    else { const line = list.find((x) => x.itemId === itemId); if (line) line.price = price; else list.push({ itemId, price, dayLimit: 0 }); }
    shop.buy = cleanBuyList(list);
    save("shops"); broadcast(); refreshShopFor(shop.id);
    log("shop", null, null, { edit: shop.name, by: String(actorName || "api"), before: { buy: before }, after: { buy: shop.buy } });
    return true;
  },
  /** v1.13.0 ห้ามลงขายในตลาดกลาง (ของแจกฟรี เช่น อาหารห้องโถง): banMarket(["hall_soup"]) */
  banMarket(ids) {
    const set = new Set((ids || []).map(String).filter((id) => itemOf(id))); if (!set.size) return false;
    mk().rules = [...mk().rules.filter((r) => !set.has(r.itemId)), ...[...set].map((itemId) => ({ itemId, lo: 0, hi: 0, ban: true }))];
    save("settings"); refreshMarket(); refreshAdmin();
    return true;
  },
  /** ไอเท็มนี้อยู่ในร้านไหนบ้าง ["ขายในร้าน …", "ร้าน … รับซื้อ"] */
  itemUses(id) {
    const at = [];
    for (const s of shopsData.list) {
      if ((s.stock || []).some((x) => x.itemId === id)) at.push(`ขายในร้าน ${s.name}`);
      if ((s.buy || []).some((x) => x.itemId === id)) at.push(`ร้าน ${s.name} รับซื้อ`);
    }
    if (marketData.list.some((l) => l.itemId === id && leftOf(l) > 0)) at.push("มีคนวางขายในตลาดกลาง");
    return at;
  },
  /** v1.10.0 ป้ายเหนือหัว NPC เลิกใช้แล้ว ไม่มีร้านไหนใช้รูปในคลัง (คงไว้ให้ Portkey_Bag รุ่นเดิมเรียกได้) */
  imageUses() { return []; },
  /** เอาไอเท็มที่ถูกลบออกจากทุกร้าน (ทั้งขายและรับซื้อ) */
  /** v1.12.0 ไอเท็มเปลี่ยนรหัสถาวร { เก่า: ใหม่ }: ของที่ฝากขายในตลาดกลายเป็นรหัสใหม่ จำนวนและราคาเดิม */
  swapItems: (map) => swapListed(map),
  dropItems(ids) {
    const gone = new Set(ids || []);
    let n = 0;
    for (const s of shopsData.list) {
      const a = (s.stock || []).length + (s.buy || []).length;
      s.stock = (s.stock || []).filter((x) => !gone.has(x.itemId));
      s.buy = (s.buy || []).filter((x) => !gone.has(x.itemId));
      n += a - s.stock.length - s.buy.length;
    }
    if (n) { save("shops"); broadcast(); }
    // v1.11.0 ของที่ฝากขายในตลาด: ไอเท็มหายจากเซิร์ฟแล้ว คืนไม่ได้ เอาออกจากตลาดด้วย (เงินที่ขายได้แล้วยังอยู่)
    const m = marketData.list.filter((l) => gone.has(l.itemId)).length;
    if (m) { marketData.list = marketData.list.filter((l) => !gone.has(l.itemId)); save("market"); refreshMarket(); }
    return n + m;
  },
};
Exports.register("api", shopApi);

// ---------------------------------------------------------------------
// v1.11.0 คำสั่งแชท (ภาษาอังกฤษ แชทเกมไม่มีฟอนต์ไทย)
// ---------------------------------------------------------------------
function say(p, text) { try { p.sendChat(`[Market] ${text}`); } catch (e) { console.warn(`[${RES}] sendChat failed: ${e && e.message}`); } }
const TEST_BY = "test:market";
const COMMANDS = {
  /** /marketcheck ดูสถานะตลาดและของตัวเอง */
  marketcheck(p) {
    const B = bag(), me = acctKey(p), m = mk(), L = marketData.list;
    say(p, `v${VERSION} - ${!B ? "Portkey_Bag not running" : !mkBagOk() ? "Portkey_Bag 2.19.0+ needed: restart Portkey_Bag" : m.on ? "open" : "closed in ADMIN"} - market NPCs: ${shopsData.list.filter((s) => kindOf(s) === "market").length}`);
    say(p, `listing fee ${m.fee}% (min ${m.feeMin}), sale fee ${m.cut}%, ${m.days} days, ${m.slots} slots, item rules ${m.rules.length}`);
    say(p, `on sale: ${L.filter((l) => liveNow(l)).length} - yours: ${L.filter((l) => l.by === me && leftOf(l) > 0).length}/${m.slots} - money waiting: ${marketData.bal[me] || 0}`);
  },
  /** แอดมินลองคนเดียว: /markettest add <item id> · buy · expire · clear */
  markettest(p, a) {
    if (!can(p, "shopManage")) return say(p, "No permission.");
    const me = acctKey(p), t = Date.now(), op = String(a[0] || "").toLowerCase();
    const mine = marketData.list.filter((l) => l.by === me && liveNow(l, t));
    if (op === "add") {
      const id = String(a[1] || (bag() && (bag().items().find((x) => !banWhy(x.id)) || {}).id) || "");
      if (!itemOf(id)) return say(p, `No item "${id}". Use /markettest add <item id>`);
      marketData.list.push({ id: marketData.next++, by: TEST_BY, who: "Market Tester", itemId: id, n: 5, sold: 0, price: 10, cut: mk().cut, at: t, end: t + mk().days * DAY, test: true });
      say(p, `Added a test listing: ${id} x5 at 10 each. Buy it at the market.`);
    } else if (op === "buy") {
      if (!mine.length) return say(p, "You have nothing on sale. List an item first.");
      const l = mine[0]; settle(l, 1, "Market Tester");
      say(p, `Sold 1 ${l.itemId} from your listing. Money waiting: ${marketData.bal[me] || 0}`);
    } else if (op === "expire") {
      if (!mine.length) return say(p, "You have nothing on sale. List an item first.");
      mine[0].end = t; sweepMarket();
      say(p, `Your ${mine[0].itemId} listing has expired. Take it back in the My items tab.`);
    } else if (op === "clear") {
      const n = marketData.list.length; marketData.list = marketData.list.filter((l) => l.by !== TEST_BY);
      delete marketData.bal[TEST_BY]; delete marketData.done[TEST_BY];
      say(p, `Removed ${n - marketData.list.length} test listings.`);
    } else return say(p, "Use /markettest add <item id> | buy | expire | clear");
    log("shopMarket", p, null, { text: `ทดสอบตลาด: ${op}` });
    save("market"); refreshMarket();
  },
};
Events.on("chatCommand", (player, message, command, args) => {
  const c = String(command || "").toLowerCase(), fn = Object.prototype.hasOwnProperty.call(COMMANDS, c) ? COMMANDS[c] : null;
  if (!fn) return;
  const a = Array.isArray(args) && args.length ? args.map(String) : String(message || "").trim().split(/\s+/).slice(1);
  try { fn(player, a); } catch (e) { console.error(`[${RES}] /${c} failed: ${e && e.message}`); say(player, `/${c} failed: ${e && e.message}`); }
});

// ---------------------------------------------------------------------
// v1.12.0 ไอเท็มที่เลิกใช้ในตลาดกลาง (Portkey_Bag retireItems เรียก หรือร้านเปิดทีหลังแล้วถามเอง)
function swapListed(map) {
  let n = 0;
  for (const l of marketData.list) if (map && Object.prototype.hasOwnProperty.call(map, l.itemId)) { l.itemId = map[l.itemId]; n++; }
  if (n) { save("market"); refreshMarket(); }
  return n;
}
// v1.12.0 ปรับสมดุลเศรษฐกิจ: ใส่ราคาให้ครั้งเดียว สำรองของเดิมก่อน (ดู server/economy.js) · แก้ในเกมทีหลังได้
// ราคาขาย: แก้เฉพาะร้านที่วางขายของนั้นอยู่แล้ว · ราคารับซื้อ: ร้านที่รับซื้ออยู่แล้ว ไม่มีเลย = เพิ่มในร้านสมุนไพร
// ---------------------------------------------------------------------
const createEconomy = (() => {
  try { return require("./economy.js"); } catch { /* ลองทางเต็ม */ }
  try { return require(path.join(RES_DIR, "server", "economy.js")); }
  catch (e) { console.error(`[${RES}] server/economy.js not found (${e && e.message}): economy values are not applied`); return () => ({ start() {}, stop() {}, run() {}, view: () => ({ status: "failed", data: null }), status: () => "failed", notes: () => [] }); }
})();
const ECO_SELL = { floo_powder: 500, potion_007: 70, potion_008: 150, potion_009: 450, potion_003: 80, potion_005: 150, potion_006: 300, potion_010: 250 };
const ECO_MAPS = { tmap_normal: 50, tmap_mid: 250, tmap_rare: 600 }, ECO_BUY = { dun_spider_silk: 10, dun_acromantula_venom: 150 };
const ECO_SEED = 5, ECO_FERT = 3, ECO_WAIT_MS = 120000, ecoFrom = Date.now();
const ecoOf = (res) => { try { const a = Exports.get(res, "api"); return a && typeof a.economy === "function" ? a.economy() : null; } catch { return null; } };
const ecoShops = () => shopsData.list.filter((s) => !kindOf(s));   // ร้านขายของธรรมดา (ไม่ใช่ร้านชุด ไม้ ตลาดกลาง)
const ecoHas = (list, id) => (list || []).some((x) => x.itemId === id);
/** ราคาทั้งหมดที่จะใส่: sell / buy = { ไอเท็ม: ราคา } · noSell / noBuy = เอาออกจากร้าน */
function ecoPlan() {
  const farm = (ecoOf("Portkey_Farm") || {}).data, gnome = (ecoOf("Portkey_Gnome") || {}).data;
  const pouch = (gnome && gnome.pouch) || (bag().items().find((x) => String(x.label || "").includes("ถุงเงิน")) || {}).id || "";
  const sell = { ...ECO_SELL, ...ECO_MAPS }, buy = { ...ECO_BUY }, herbs = [];
  if (farm) {
    for (const id of farm.seeds || []) sell[id] = ECO_SEED;
    if (farm.fertBasic) sell[farm.fertBasic] = ECO_FERT;
    for (const c of farm.crops || []) { buy[c.itemId] = c.price; herbs.push(c.itemId); }
  }
  const magic = (farm && farm.fertMagic) || "";
  return { farm, pouch, magic, sell, buy, herbs, noSell: [magic].filter(Boolean), noBuy: [...Object.keys(ECO_SELL).filter((x) => x.startsWith("potion_")), pouch, magic].filter(Boolean) };
}
const ecoIds = (P) => new Set([...Object.keys(P.sell), ...Object.keys(P.buy), ...P.noSell, ...P.noBuy]);
const ecoLines = (list, ids) => (list || []).filter((x) => ids.has(x.itemId)).map((x) => ({ ...x }));
/** ใส่บรรทัดเดิมคืนเฉพาะไอเท็มใน ids ที่เหลือไม่แตะ */
function ecoRestore(list, old, ids) {
  const left = new Map(old.map((x) => [x.itemId, x])), out = [];
  for (const x of list || []) { if (!ids.has(x.itemId)) out.push(x); else if (left.has(x.itemId)) { out.push({ ...left.get(x.itemId) }); left.delete(x.itemId); } }
  return [...out, ...[...left.values()].map((x) => ({ ...x }))];
}
function ecoSave() { save("shops"); save("settings"); flushAll(); broadcast(); refreshAdmin(); refreshMarket(); for (const s of shopsData.list) refreshShopFor(s.id); }
function ecoBefore() {
  const P = ecoPlan(), ids = ecoIds(P);
  return { ids: [...ids], shops: ecoShops().map((s) => ({ id: s.id, stock: ecoLines(s.stock, ids), buy: ecoLines(s.buy, ids) })), pouch: P.pouch, rule: P.pouch ? { ...(mkRule(P.pouch) || {}) } : null };
}
function ecoApply() {
  const P = ecoPlan(), list = ecoShops(), notes = [], count = { sell: 0, buy: 0, out: 0 };
  for (const s of list) {
    const n0 = (s.stock || []).length + (s.buy || []).length;
    s.stock = (s.stock || []).filter((x) => !P.noSell.includes(x.itemId)); s.buy = (s.buy || []).filter((x) => !P.noBuy.includes(x.itemId));
    count.out += n0 - s.stock.length - s.buy.length;
    if (itemOf("tmap_mid") && !ecoHas(s.stock, "tmap_mid") && (ecoHas(s.stock, "tmap_normal") || ecoHas(s.stock, "tmap_rare"))) s.stock.push({ itemId: "tmap_mid", price: 0, limited: false, qty: 0 });
    for (const x of s.stock) if (P.sell[x.itemId] !== undefined) { x.price = P.sell[x.itemId]; count.sell++; }
  }
  const herbShop = list.map((s) => [s, s.buy.filter((x) => P.herbs.includes(x.itemId)).length]).sort((a, b) => b[1] - a[1]).filter((x) => x[1])[0];
  const home = (herbShop && herbShop[0]) || (P.farm && list.find((s) => s.stock.some((x) => (P.farm.seeds || []).includes(x.itemId)))) || null, homeless = [];
  for (const [id, price] of Object.entries(P.buy)) {
    if (!itemOf(id)) continue;
    const at = list.filter((s) => ecoHas(s.buy, id));
    if (at.length) for (const s of at) { s.buy.find((x) => x.itemId === id).price = price; count.buy++; }
    else if (home) { home.buy.push({ itemId: id, price, dayLimit: 0 }); count.buy++; } else homeless.push(id);
  }
  notes.push(`${count.sell} sell prices, ${count.buy} buy-back prices, ${count.out} lines removed (magic fertiliser, potions and pouch buy-back)`);
  if (home) notes.push(`herbs are bought at shop ${home.id}`);
  if (homeless.length) notes.push(`no shop buys herbs or sells seeds, buy-back prices not set: ${homeless.join(", ")}`);
  const nowhere = Object.keys(P.sell).filter((id) => !list.some((s) => ecoHas(s.stock, id)));
  if (nowhere.length) notes.push(`not on sale in any shop, skipped: ${nowhere.join(", ")}`);
  if (!P.farm) notes.push("Portkey_Farm values not found: seed, fertiliser and herb prices skipped");
  if (P.pouch) { mk().rules = [...mk().rules.filter((r) => r.itemId !== P.pouch), { itemId: P.pouch, lo: 0, hi: 0, ban: true }]; notes.push(`money pouch ${P.pouch} cannot be listed on the market`); }
  ecoSave(); return { notes, data: null };
}
function ecoUndo(b) {
  const ids = new Set(b.ids);
  for (const o of b.shops) { const s = findShop(o.id); if (s) { s.stock = ecoRestore(s.stock, o.stock, ids); s.buy = ecoRestore(s.buy, o.buy, ids); } }
  if (b.pouch) mk().rules = [...mk().rules.filter((r) => r.itemId !== b.pouch), ...(b.rule && b.rule.itemId ? [{ ...b.rule }] : [])];
  ecoSave();
}
const econ = createEconomy({ res: RES, name: "shop", dir: DATA_DIR, on: (n, f) => Events.on(n, f), host,
  ready() {
    if (!started) return "shop is starting";
    if (!bag()) return "Portkey_Bag is not running";
    if (!shopsData.list.length) return "no shops yet";
    const w = Date.now() - ecoFrom < ECO_WAIT_MS ? ["Portkey_Farm", "Portkey_Gnome", "Portkey_Treasure"].filter((r) => { const x = ecoOf(r); return !x || x.status === "pending"; }) : [];
    return w.length ? `waiting for ${w.join(", ")} (up to 2 minutes)` : "";
  },
  before: ecoBefore, apply: ecoApply, undo: ecoUndo });

// ---------------------------------------------------------------------
// v1.13.0 💰 ใช้ราคาที่แนะนำ (หน้าร้านค้า): ราคาชุดเดียวกับข้างบน + อาหารคิดจากแต้มที่เพิ่ม · กดซ้ำได้ทุกครั้งที่มีของใหม่
// เซิร์ฟคิดราคาเองทั้งหมด หน้าเว็บส่งมาแค่ว่าเลือกแถวไหน
// ---------------------------------------------------------------------
const REC_FOOD = [[0, 0], [10, 14], [20, 25], [35, 40], [50, 50], [75, 70], [100, 85], [200, 145]], REC_BOTH = [[0, 0], [20, 25], [50, 48], [75, 68], [100, 85], [200, 145]];
function recCurve(t, x) { for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i]; return Math.max(1, Math.round(p + ((q - p) * (x - a)) / (b - a))); } return t[t.length - 1][1]; }
const recFoodOf = (id) => { try { const f = bag().foodOf(id); return f && !f.mixed ? f : null; } catch { return null; } };
const recPrice = (f) => recCurve(f.food && f.water ? REC_BOTH : REC_FOOD, f.food + f.water);
// ของกินที่ร้านควรมีอย่างน้อย: [รหัส, ชื่อ, ไอคอน, อาหาร, น้ำ, ใช้ทำอะไร, มีของแบบนี้หรือยัง]
const REC_MEALS = [
  ["food_bread_s", "ขนมปังอบ", "🍞", 20, 0, "ข้าวชิ้นเล็ก ราคาถูกสำหรับผู้เล่นใหม่", (f) => !f.water && f.food >= 10 && f.food <= 35],
  ["food_juice_s", "น้ำฟักทองแก้วเล็ก", "🥤", 0, 20, "น้ำแก้วเล็ก ราคาถูกสำหรับผู้เล่นใหม่", (f) => !f.food && f.water >= 10 && f.water <= 35],
  ["food_roast_l", "ไก่อบทั้งจาน", "🍗", 100, 0, "ข้าวชิ้นใหญ่ คุ้มกว่าสำหรับคนเล่นนาน", (f) => !f.water && f.food >= 75],
  ["food_juice_l", "น้ำฟักทองเหยือกใหญ่", "🍹", 0, 100, "น้ำเหยือกใหญ่ คุ้มกว่าสำหรับคนเล่นนาน", (f) => !f.food && f.water >= 75],
];
const recBanned = (id) => { const r = mkRule(id); return !!(r && r.ban); };
function recState() {
  const B = bag(); if (!B || !started) return null;
  const P = ecoPlan(), shops = ecoShops(), sell = { ...P.sell }, foods = [], note = {}, name = (id) => (itemOf(id) || {}).label || id;
  for (const x of B.items()) {
    if (sell[x.id] !== undefined || P.buy[x.id] !== undefined || P.noSell.includes(x.id)) continue;
    const f = recFoodOf(x.id); if (!f) continue;
    sell[x.id] = recPrice(f); note[x.id] = [f.food ? `อาหาร +${Math.round(f.food)}` : "", f.water ? `น้ำ +${Math.round(f.water)}` : ""].filter(Boolean).join(" · ");
    if (!recBanned(x.id)) foods.push([x.id, f]);   // ของแจกฟรีในห้องโถง (ห้ามขายในตลาด) ไม่นับว่าเป็นของในร้าน
  }
  const rows = [], add = [], make = [], warn = []; let same = 0;
  const line = (s, x, kind, price) => { if (price === undefined || !itemOf(x.itemId)) return; if (x.price === price) { same++; return; } rows.push({ key: `${kind}|${s.id}|${x.itemId}`, kind, shop: s.id, itemId: x.itemId, now: x.price, price, note: note[x.itemId] || "" }); };
  for (const s of shops) { for (const x of s.stock || []) line(s, x, "sell", sell[x.itemId]); for (const x of s.buy || []) line(s, x, "buy", P.buy[x.itemId]); }
  for (const [kind, list, box] of [["sell", sell, "stock"], ["buy", P.buy, "buy"]]) for (const [id, price] of Object.entries(list)) {
    if (!itemOf(id) || shops.some((s) => ecoHas(s[box], id)) || (kind === "sell" && note[id] && recBanned(id))) continue;
    // ร้านที่น่าจะใช่: ร้านที่ขาย/รับซื้อของกลุ่มเดียวกันมากที่สุด
    const mates = (P.farm && (P.farm.seeds || []).includes(id)) ? P.farm.seeds : P.herbs.includes(id) ? P.herbs : foods.some((x) => x[0] === id) ? foods.map((x) => x[0]) : Object.keys(kind === "buy" ? ECO_BUY : ECO_MAPS[id] ? ECO_MAPS : ECO_SELL);
    const best = shops.map((s) => [s.id, (s[box] || []).filter((x) => mates.includes(x.itemId)).length]).sort((a, b) => b[1] - a[1])[0];
    add.push({ kind, itemId: id, price, note: note[id] || "", shop: best ? best[0] : "" });
  }
  // ยังไม่มีไอเท็ม
  const need = (id, label, icon, use, price, by) => { if (id && !itemOf(id)) make.push({ id, label, icon, use, price, by: by || "" }); };
  for (const [id, label, icon, food, water, use, ok] of REC_MEALS) if (!foods.some((x) => ok(x[1]))) need(id, label, icon, use, recPrice({ food, water }));
  if (P.farm) {
    const root = (P.farm.crops || []).find((c) => c.key === "Roses" && c.price === 24);
    need(P.farm.leaf, "ใบเหี่ยว", "🍂", "ใช้หมักปุ๋ยวิเศษ ได้ตอนเก็บพืช", null);
    if (root) need(root.itemId, "รากกุหลาบ", "🌹", "ใช้หมักปุ๋ยวิเศษ ได้ตอนเก็บกุหลาบ", root.price);
    if (!P.farm.leaf || !itemOf(P.farm.leaf)) warn.push("ไม่มีใบเหี่ยว ผู้เล่นหมักปุ๋ยวิเศษไม่ได้");
    if (!root || !itemOf(root.itemId)) warn.push(`ไม่มีรากกุหลาบ ผู้เล่นหมักปุ๋ยวิเศษไม่ได้${root ? "" : " · ตั้งผลผลิตของกุหลาบที่หน้าฟาร์ม"}`);
    if (!P.magic || !itemOf(P.magic)) warn.push("ไม่พบปุ๋ยวิเศษ · ตั้งที่หน้าฟาร์ม › ปุ๋ย");
    if (!P.farm.fertBasic || !itemOf(P.farm.fertBasic)) warn.push("ไม่พบปุ๋ยธรรมดา ผู้เล่นปลูกพืชไม่ได้ · ตั้งที่หน้าฟาร์ม › ปุ๋ย");
    for (const id of P.farm.seeds || []) need(id, "เมล็ดพืช", "🌱", "ใช้ปลูกพืช", ECO_SEED);
  } else warn.push("ยังไม่ได้ค่าจาก Portkey_Farm · ราคาเมล็ด ปุ๋ย และสมุนไพรยังไม่ขึ้น");
  need("floo_powder", "ผงฟลู", "🟢", "ใช้เดินทางที่เตาผงฟลู", ECO_SELL.floo_powder, "sixski-warp");
  for (const [id, label] of [["tmap_normal", "แผนที่สมบัติ"], ["tmap_mid", "แผนที่สมบัติชั้นดี"], ["tmap_rare", "แผนที่สมบัติหายาก"]]) need(id, label, "🗺️", "ใช้หาหีบสมบัติ", ECO_MAPS[id], "Portkey_Treasure");
  for (const [id, label] of [["potion_007", "น้ำยาเพิ่มเลือด(เล็ก)"], ["potion_008", "น้ำยาเพิ่มเลือด(กลาง)"], ["potion_009", "น้ำยาเพิ่มเลือด(ใหญ่)"], ["potion_003", "น้ำยาเพิ่มพลังเวท(เล็ก)"], ["potion_005", "น้ำยาเพิ่มพลังเวท(กลาง)"], ["potion_006", "น้ำยาเพิ่มพลังเวท(ใหญ่)"], ["potion_010", "ยาแก้พิษ"]]) need(id, label, "🧪", "ยาที่ได้จากหม้อปรุงยา", ECO_SELL[id], "item");
  // ของที่ทำให้เศรษฐกิจรั่ว (คิดจากราคาหลังใส่ราคาแนะนำ)
  for (const s of shops) {
    if ((s.stock || []).some((x) => P.noSell.includes(x.itemId))) warn.push(`${s.name} ขาย${name(P.magic)}อยู่ แนะนำให้เอาออก ผู้เล่นจะได้หมักขายกันเอง`);
    for (const x of s.buy || []) {
      const get = P.buy[x.itemId] !== undefined ? P.buy[x.itemId] : x.price, at = shops.filter((o) => ecoHas(o.stock, x.itemId)).map((o) => (sell[x.itemId] !== undefined ? sell[x.itemId] : o.stock.find((y) => y.itemId === x.itemId).price));
      if (at.length && get > 0 && get >= Math.min(...at)) warn.push(`${s.name} รับซื้อ${name(x.itemId)} ${get} ไม่ต่ำกว่าราคาที่ร้านขาย ${Math.min(...at)} ผู้เล่นซื้อแล้วขายคืนวนได้`);
    }
  }
  return { rows, same, add, make, warn, old: typeof B.foodOf !== "function" };
}
Object.assign(actions, {
  recApply(actor, p) {
    if (!can(actor, "shopManage")) return err("คุณไม่มีสิทธิ์");
    const R = recState(); if (!R) return err("ร้านปิดอยู่: ไม่พบ Portkey_Bag");
    const want = new Set(Array.isArray(p.keys) ? p.keys.map(String) : []), done = R.rows.filter((r) => want.has(r.key));
    if (!done.length) return err("ยังไม่ได้เลือกรายการ");
    for (const r of done) { const s = findShop(r.shop); s[r.kind === "buy" ? "buy" : "stock"].find((x) => x.itemId === r.itemId).price = r.price; }
    save("shops"); broadcast(); for (const id of new Set(done.map((r) => r.shop))) refreshShopFor(id);
    log("shop", actor, null, { recommended: done.map((r) => ({ shop: (findShop(r.shop) || {}).name, kind: r.kind, itemId: r.itemId, before: r.now, after: r.price })) });
    return `ใส่ราคาที่แนะนำแล้ว ${done.length} รายการ`;
  },
  /** เพิ่มของที่ยังไม่วางขาย / ยังไม่รับซื้อ ลงร้านที่เลือก ด้วยราคาที่แนะนำ */
  recAdd(actor, p) {
    if (!can(actor, "shopManage")) return err("คุณไม่มีสิทธิ์");
    const R = recState(), x = R && R.add.find((r) => r.itemId === String(p.itemId) && r.kind === p.kind), s = ecoShops().find((o) => o.id === String(p.shop));
    if (!x) return err("ของนี้อยู่ในร้านแล้ว หรือไม่มีราคาที่แนะนำ");
    if (!s) return err("เลือกร้านขายของก่อน");
    if (x.kind === "buy") s.buy = [...(s.buy || []), { itemId: x.itemId, price: x.price, dayLimit: 0 }]; else s.stock = [...(s.stock || []), { itemId: x.itemId, price: x.price, limited: false, qty: 0 }];
    save("shops"); broadcast(); refreshShopFor(s.id);
    log("shop", actor, null, { edit: s.name, recommendedAdd: x });
    return `${x.kind === "buy" ? "รับซื้อ" : "วางขาย"} ${itemOf(x.itemId).label} ราคา ${x.price} ที่ ${s.name} แล้ว`;
  },
  recMake(actor, p) {
    if (!can(actor, "shopManage")) return err("คุณไม่มีสิทธิ์");
    const R = recState(), x = R && R.make.find((r) => r.id === String(p.id)); if (!x) return err("มีไอเท็มนี้แล้ว");
    if (x.by) return err("ระบบอื่นเป็นคนสร้างไอเท็มนี้");
    const m = REC_MEALS.find((r) => r[0] === x.id), B = bag(), d = { label: x.label, icon: x.icon };
    const ok = m ? typeof B.ensureFood === "function" && B.ensureFood(x.id, { ...d, food: m[3], water: m[4], maxStack: 10 }) : B.ensureItem(x.id, { ...d, category: "farm", maxStack: 99, desc: x.use });
    if (!ok) return err(m ? "สร้างไม่ได้ ต้องใช้ Portkey_Bag 2.22.0" : "สร้างไม่ได้");
    broadcast(); log("shop", actor, null, { recommendedItem: x.id, label: x.label });
    return `สร้าง ${x.label} แล้ว · เลือกรูปได้ที่ กระเป๋า › ไอเท็ม`;
  },
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, bagHooked = null;
function hookBag() {
  const B = bag();
  if (!B || bagHooked === B) return !!B;
  bagHooked = B;
  // ของ/เงินในกระเป๋าเปลี่ยน → หน้าร้านที่เปิดอยู่เห็นตัวเลขใหม่
  try { B.onChange((player) => { if (openShops.has(player.id)) refreshShop(player); }); } catch { /* ไม่เป็นไร */ }
  return true;
}
function startUp() {
  if (started) return;
  started = true;
  if (migrated) console.log(`[${RES}] ${migrated}`);
  buildNpcList();
  if (!bag()) console.warn(`[${RES}] ${BAG} 2.1.0+ not found: shops are closed until it starts`);
  hookBag();
  if (!registerWithAdmin()) { let n = 0; const t = setInterval(() => { if (registerWithAdmin() || ++n > 30) clearInterval(t); }, 2000); }
  // v1.4.0 ร้านไม้ที่สร้างไว้ก่อน = เปลี่ยน NPC เป็นโอลิแวนเดอร์
  let fixed = 0;
  for (const s of shopsData.list) if (kindOf(s) === "wand" && s.npc !== WAND_NPC) { s.npc = WAND_NPC; fixed++; }
  if (fixed) save("shops");
  shopsData.list.forEach(spawnShop);
  broadcast();
  console.log(`[${RES}] v${VERSION} ready: ${shopsData.list.length} shops (data: ${DATA_DIR})`);
  try { const B = bag(); if (B && typeof B.retired === "function") swapListed(B.retired()); } catch { /* กระเป๋ารุ่นเก่า */ }
  econ.start();
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) { hostApi = null; setTimeout(registerWithAdmin, 500); }
  if (name === BAG) { bagApi = null; setTimeout(() => { hookBag(); broadcast(); refreshAdmin(); }, 500); }
});
setTimeout(startUp, 1500);

Events.on("playerDisconnect", (player) => {
  openShops.delete(player.id);
  const b = shopBuilds.get(player.id); if (b) { clearInterval(b.timer); shopBuilds.delete(player.id); try { Character.destroy(ghostKey(player)); } catch { /* ไม่เป็นไร */ } }
});
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  econ.stop();
  flushAll();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  started = false;
});
