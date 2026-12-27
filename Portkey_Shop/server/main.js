// =====================================================================
// Portkey_Shop (ฝั่งเซิร์ฟเวอร์)  v1.3.0
// ร้านค้า NPC + ป้ายภาษาไทยเหนือหัว + ซื้อ / ขาย (รับซื้อ จำกัดต่อวัน) + โหมดวางร้านในเกม
// v1.1.0 ประเภทร้าน "ร้านชุด" (kind = "clothes"): กด E ที่ NPC แล้วเปิดหน้าร้านชุดของ Portkey_Clothes แทนหน้าร้านปกติ
// v1.3.0 ประเภทร้าน "ร้านไม้กายสิทธิ์" (kind = "wand"): กด E แล้วเปิดหน้าไม้เลือกเจ้าของของ Portkey_School · ประเภทร้านในหน้าแอดมินเป็นดรอปดาวน์
// แยกออกมาจาก Portkey_Bag 2.0.1 · เงิน ไอเท็ม น้ำหนัก สแตค ยังเป็นของ Portkey_Bag (ต้องมี Portkey_Bag 2.1.0+)
// หน้าแอดมิน: เมนู ADMIN (sixski-admin) › 🏪 ร้านค้า
// เซิร์ฟเวอร์เป็นคนตัดสินทุกอย่าง ฝั่งผู้เล่นแค่แสดงผลและส่งคำขอมา
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Shop";
const VERSION = "1.9.0";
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
const RATE = { "pkshop:buildOp": [400, 5000], "pkshop:buy": [20, 10000], "pkshop:sell": [20, 10000] };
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
const KINDS = ["", "clothes", "wand"];
const KIND_NAME = { clothes: "ร้านชุด", wand: "ร้านไม้กายสิทธิ์" };
const cleanKind = (v) => (KINDS.includes(String(v || "")) ? String(v || "") : "");
for (const shop of shopsData.list) { if (shop && shop.kind !== undefined && !cleanKind(shop.kind)) delete shop.kind; }
const kindOf = (shop) => cleanKind(shop && shop.kind);
const CLOTHES = "Portkey_Clothes";
function clothes() { try { const a = Exports.get(CLOTHES, "api"); return a && typeof a.openShop === "function" ? a : null; } catch { return null; } }
const SCHOOL = "Portkey_School";
function school() { try { const a = Exports.get(SCHOOL, "api"); return a && typeof a.openWandShop === "function" ? a : null; } catch { return null; } }
const soldData = store("sold", {});   // ตัวละคร -> { day, n: { "ร้าน:ไอเท็ม": จำนวน } }

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
function hex(color, fallback = "#ffffff") { return /^#[0-9a-fA-F]{6}$/.test(String(color)) ? String(color).toLowerCase() : fallback; }
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function msg(player, text, ok = true) { send(player, "pkshop:msg", { ok, msg: text }); }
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
function images() { try { return (bag() && bag().images()) || []; } catch { return []; } }
const imageInLib = (rel, cat) => images().some((x) => x.path === rel && (!cat || x.cat === cat));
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
// ป้ายเหนือหัว NPC (วาดเองฝั่งผู้เล่น จึงใช้ภาษาไทยได้)
// ---------------------------------------------------------------------
function signOf(shop) {
  const g = shop.signCfg || {};
  return {
    show: g.show !== false,   // v1.4.1 ปิดป้ายเหนือหัวได้ (กระดาษ "E ชื่อร้าน" ยังขึ้น)
    style: g.style === "image" ? "image" : "plain", image: imgUrl(g.image || ""), overlay: g.overlay !== false,
    text: g.text !== undefined ? g.text : shop.name, sub: g.sub !== undefined ? g.sub : (KIND_NAME[kindOf(shop)] ? KIND_NAME[kindOf(shop)] : !(shop.stock || []).length && (shop.buy || []).length ? "รับซื้อของ" : "ซื้อของ"),
    icon: imgUrl(g.icon || ""), color: hex(g.color, "#f3d98a"), height: Math.max(0, Math.min(300, Number(g.height ?? 40))),
  };
}
// ค่าป้ายแบบดิบ (พาธในคลังรูปของกระเป๋า) ใช้ในหน้าแอดมิน
function signRaw(shop) { const s = signOf(shop), g = shop.signCfg || {}; return { ...s, image: g.image || "", icon: g.icon || "" }; }
function cleanSign(p, prev) {
  const g = { ...(prev || {}) };
  if (!p || typeof p !== "object") return g;
  if (p.style !== undefined) g.style = p.style === "image" ? "image" : "plain";
  if (p.image !== undefined) g.image = p.image && imageInLib(p.image, "signs") ? p.image : "";
  if (p.overlay !== undefined) g.overlay = !!p.overlay;
  if (p.show !== undefined) g.show = !!p.show;
  if (p.text !== undefined) g.text = String(p.text).slice(0, 40);
  if (p.sub !== undefined) g.sub = String(p.sub).slice(0, 40);
  if (p.icon !== undefined) g.icon = p.icon && imageInLib(p.icon) ? p.icon : "";
  if (p.color !== undefined) g.color = hex(p.color, "#f3d98a");
  if (p.height !== undefined) g.height = Math.max(0, Math.min(300, Math.trunc(Number(p.height) || 0)));
  return g;
}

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
  return {
    id: shop.id, name: shop.name, currency: currency(), money: B ? B.money(player) : 0, weight: w.weight, maxWeight: w.max,
    stock: (shop.stock || []).map(card).filter(Boolean).map(({ d, x }) => ({ itemId: x.itemId, label: d.label, icon: d.icon || "📦", image: imgUrl(d.image), desc: d.desc || "",
      price: x.price, limited: !!x.limited, qty: x.qty, owned: count(x.itemId), maxStack: d.maxStack, weight: d.weight })),
    buy: (shop.buy || []).map(card).filter(Boolean).map(({ d, x }) => ({ itemId: x.itemId, label: d.label, icon: d.icon || "📦", image: imgUrl(d.image), desc: d.desc || "",
      price: x.price, owned: count(x.itemId), dayLimit: x.dayLimit || 0, left: x.dayLimit ? Math.max(0, x.dayLimit - soldToday(player, shop.id, x.itemId)) : null })),
  };
}
function cleanBuyList(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter((x) => x && itemOf(x.itemId) && !seen.has(x.itemId) && seen.add(x.itemId))
    .map((x) => ({ itemId: String(x.itemId), price: Math.max(0, Math.min(1e9, Math.trunc(Number(x.price) || 0))), dayLimit: Math.max(0, Math.min(1e6, Math.trunc(Number(x.dayLimit) || 0))) }));
}
// ระยะมองเห็นป้าย: ตั้งที่ Portkey_Props › ⚙️ ตั้งค่า › 👁 ระยะมองเห็นป้าย (ไม่มี Portkey_Props = 25 ม.)
let signLook = { rangeM: 25, fadePct: 72 };
function readSignLook() {
  try {
    const api = Exports.get("Portkey_Props", "api");
    const l = api && typeof api.labelRanges === "function" ? api.labelRanges() : null;
    if (l && Number.isFinite(Number(l.shop))) return { rangeM: Number(l.shop), fadePct: Number.isFinite(Number(l.fade)) ? Number(l.fade) : 50 };
  } catch { /* ไม่มี Portkey_Props */ }
  return { rangeM: 25, fadePct: 72 };
}
function pushMe(player) {
  send(player, "pkshop:me", {
    key: settings.keys.shop, shopRangeCm: settings.shopRangeM * 100,
    shops: shopsData.list.map((s) => { const g = signOf(s); return { id: s.id, name: s.name, x: s.x, y: s.y, z: s.z, areaId: s.areaId, sign: g.show ? g : null }; }),
    signRangeCm: Math.round(signLook.rangeM * 100), signFadePct: signLook.fadePct,
  });
}
function broadcast() { for (const p of allOnline()) pushMe(p); }
const openShops = new Map();   // player.id -> shopId ที่เปิดหน้าร้านอยู่
function refreshShop(player) {
  const shop = findShop(openShops.get(player.id));
  if (shop) send(player, "pkshop:ui", { data: shopView(shop, player) });
}
function refreshShopFor(shopId) { for (const pl of allOnline()) if (openShops.get(pl.id) === shopId) refreshShop(pl); }

// ---------------------------------------------------------------------
// ผู้เล่น: เปิดร้าน / ซื้อ / ขาย
// ---------------------------------------------------------------------
const inRange = (player, shop) => dist(posOf(player), shop) <= settings.shopRangeM * 100;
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
  send(player, "pkshop:ui", { data: shopView(shop, player) });
});
onClient("pkshop:closed", (player) => { openShops.delete(player.id); });
onClient("pkshop:buy", (player, p) => {
  if (!p) return;
  const B = bag(); if (!B) return msg(player, "ร้านปิดอยู่", false);
  const shop = findShop(p.shopId);
  if (!shop || !inRange(player, shop)) return msg(player, "ต้องอยู่ที่ร้านถึงจะซื้อได้", false);
  if (KIND_NAME[kindOf(shop)]) return msg(player, `ร้านนี้เป็น${KIND_NAME[kindOf(shop)]}`, false);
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
    shop = { id: "s" + Date.now().toString(36), name: b.name, npc: b.kind === "wand" ? WAND_NPC : b.npc, ...at, stock: [], buy: [], signCfg: cleanSign({ text: b.name }), ...(b.kind ? { kind: b.kind } : {}) };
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
function adminState(player) {
  const B = bag();
  const perms = Object.fromEntries(PERMS.map(([k]) => [k, can(player, k)]));
  const catalog = {};
  if (B) for (const x of B.items()) { const d = itemOf(x.id); if (d) catalog[x.id] = { label: d.label, icon: d.icon || "📦", image: d.image || "", category: d.category || "" }; }
  return {
    perms, bagOk: !!B, currency: currency(), catalog, npcList,
    cats: B && typeof B.categories === "function" ? B.categories() : [], // v1.5.0 ปุ่มหมวด
    images: images().filter((x) => x.cat === "signs" || x.cat === "icons").map((x) => ({ path: x.path, cat: x.cat, file: x.file, name: x.name || "", isNew: !!x.isNew })),
    imgBase: IMG_BASE, imgFolder: `resources\\${BAG}\\ui\\img`,
    shops: shopsData.list.map((s) => ({ id: s.id, name: s.name, npc: npcOf(s), npcNow: npcNow.get(s.id) || "", kind: kindOf(s), lines: kindOf(s) === "clothes" ? clothesLines(s.id) : 0, sign: signRaw(s), stock: (s.stock || []).map((y) => ({ ...y })), buy: (s.buy || []).map((y) => ({ ...y })) })),
    clothesOk: !!clothes(), schoolOk: !!school(),
    settings: { shopRangeM: settings.shopRangeM, key: settings.keys.shop },
    buildKeys: { ...BUILD_KEYS }, menuKey: menuKey(),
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
    const before = { name: shop.name, kind: kindOf(shop), sign: signRaw(shop), npc: shop.npc, stock: shop.stock, buy: shop.buy || [] };
    if (p.signCfg) shop.signCfg = cleanSign(p.signCfg, shop.signCfg);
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
    save("shops");
    if (npcChanged) spawnShop(shop);
    broadcast();
    refreshShopFor(shop.id);
    log("shop", actor, null, { edit: shop.name, before, after: { name: shop.name, kind: kindOf(shop), sign: signRaw(shop), npc: shop.npc, stock: shop.stock, buy: shop.buy || [] } });
    return `บันทึกร้าน ${shop.name}`;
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
  settingsSave(actor, p) {
    if (!can(actor, "shopSettings")) return err("คุณไม่มีสิทธิ์");
    const before = JSON.parse(JSON.stringify(settings));
    const n = Number(p.shopRangeM);
    if (Number.isFinite(n)) settings.shopRangeM = Math.max(1, Math.min(30, n));
    const k = String(p.key || "").trim().toLowerCase();
    if (/^[a-z0-9]{1,10}$/.test(k)) settings.keys.shop = k;
    save("settings");
    log("settings", actor, null, { resource: RES, before, after: settings });
    broadcast();
    return "บันทึกตั้งค่าร้านแล้ว";
  },
  imagesRescan(actor) {
    if (!can(actor, "shopManage")) return err("คุณไม่มีสิทธิ์");
    try { bag().rescanImages(); } catch { return err("ต้องมี Portkey_Bag 2.1.0"); }
    return `โหลดรายการรูปแล้ว (${images().length} รูป)`;
  },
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
  version: VERSION,
  /** ร้านทั้งหมด [{ id, name, kind ("" = ร้านขายของ · "clothes" = ร้านชุด · "wand" = ร้านไม้กายสิทธิ์), stock: [{ itemId, price, limited, qty }], buy: [{ itemId, price, dayLimit }] }] */
  shops() { return shopsData.list.map((x) => ({ id: x.id, name: x.name, kind: kindOf(x), npc: npcOf(x), npcNow: npcNow.get(x.id) || "", stock: (x.stock || []).map((y) => ({ ...y })), buy: (x.buy || []).map((y) => ({ ...y })) })); },
  /** v1.1.0 ผู้เล่นยืนอยู่ที่ร้านนี้ไหม (ระยะเดียวกับตอนกด E) */
  inRange(player, shopId) { const s = findShop(shopId); return !!(s && player && inRange(player, s)); },
  /** v1.1.0 ปุ่มเปิดร้าน (เช่น "e") */
  shopKey() { return settings.keys.shop; },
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
  /** ไอเท็มนี้อยู่ในร้านไหนบ้าง ["ขายในร้าน …", "ร้าน … รับซื้อ"] */
  itemUses(id) {
    const at = [];
    for (const s of shopsData.list) {
      if ((s.stock || []).some((x) => x.itemId === id)) at.push(`ขายในร้าน ${s.name}`);
      if ((s.buy || []).some((x) => x.itemId === id)) at.push(`ร้าน ${s.name} รับซื้อ`);
    }
    return at;
  },
  /** รูปนี้เป็นป้าย/ไอคอนของร้านไหนบ้าง */
  imageUses(rel) {
    return shopsData.list.filter((s) => s.signCfg && (s.signCfg.image === rel || s.signCfg.icon === rel)).map((s) => `ป้ายร้าน ${s.name}`);
  },
  /** เอาไอเท็มที่ถูกลบออกจากทุกร้าน (ทั้งขายและรับซื้อ) */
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
    return n;
  },
};
Exports.register("api", shopApi);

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
  signLook = readSignLook();
  setInterval(() => { const n = readSignLook(); if (n.rangeM !== signLook.rangeM || n.fadePct !== signLook.fadePct) { signLook = n; broadcast(); } }, 5000);
  broadcast();
  console.log(`[${RES}] v${VERSION} ready: ${shopsData.list.length} shops (data: ${DATA_DIR})`);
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
  flushAll();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  started = false;
});
