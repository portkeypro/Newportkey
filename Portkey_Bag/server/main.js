// =====================================================================
// Portkey_Bag (ฝั่งเซิร์ฟเวอร์)
// กระเป๋า / เงิน / ไอเท็ม / ร้านค้า NPC + ป้ายภาษาไทย / คลังรูป
// v1.1.0: คำสั่งคลิกขวา (action builder) / หมวดหมู่ / คลังท่าทางและของในมือ
// v2.0.0: ย้ายกระเป๋า v1.9.1 จาก PortkeyProj มาใช้กับเมนู ADMIN ของ sixski-admin (v1.9.1+) หน้า 🎒 กระเป๋า · ไม่ต้องมี Portkey_Admin
// เซิร์ฟเวอร์เป็นคนตัดสินทุกอย่าง ฝั่งผู้เล่นแค่แสดงผลและส่งคำขอมา
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Bag";
const VERSION = "2.0.1";

// ---------------------------------------------------------------------
// เชื่อมกับเมนู ADMIN ของ sixski-admin (v1.4.0)
// admin() คืนตัวแปลงที่มีคำสั่งชุดเดียวกับ Portkey_Admin เดิม โค้ดส่วนอื่นจึงไม่ต้องเปลี่ยน
// ---------------------------------------------------------------------
const HOST = "sixski-admin";
const PAGE_ID = "bag";
let hostApi = null;
function host() {
  if (!hostApi) { try { hostApi = Exports.get(HOST, "api"); } catch { hostApi = null; } }
  return hostApi && typeof hostApi.registerPage === "function" ? hostApi : null;
}
const allOnline = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const sidOfP = (p) => { try { return host() ? Number(host().sidOf(p)) : p.id; } catch { return p.id; } };
const BAG_DEFAULT_BUILD_KEYS = { add: "num0", undo: "backspace", rotL: "num4", rotR: "num6" };
let pageDef = null;
const adapter = {
  session: (p) => (p ? { name: String(p.nickname || ""), accountId: String(p.accountId || p.nickname || ""), sid: sidOfP(p) } : null),
  can: (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } },
  log: (type, actor, target, detail) => { try { host() && host().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } },
  say: (p, text, ok = true) => { try { host() && host().notify(p, text, ok); } catch { /* ไม่เป็นไร */ } },
  toast: (p, text, ok = true) => { try { host() && host().notify(p, text, ok); } catch { /* ไม่เป็นไร */ } },
  online: () => allOnline().map((player) => ({ player, sid: sidOfP(player), name: String(player.nickname || "") })),
  warpNames: () => [],
  warpTo: () => "จุดวาร์ปของ Portkey_Admin ไม่มีแล้ว",
  bySid(sid) { const p = host() && host().findPlayer(sid); return p ? { player: p, sid: sidOfP(p), name: String(p.nickname || ""), accountId: String(p.accountId || p.nickname || "") } : null; },
  outranks(actor, accountId) {
    const t = allOnline().find((x) => String(x.accountId || x.nickname || "") === String(accountId));
    if (!t || t === actor) return true;
    try { return !!host().outranks(actor, t); } catch { return false; }
  },
  sendToAdminUI: (p, event, data) => { try { host() && host().pageEvent(p, PAGE_ID, event, data); } catch { /* ไม่เป็นไร */ } },
  buildKeys: () => ({ ...BAG_DEFAULT_BUILD_KEYS }),
  miniDone: (p) => { try { host() && host().release(p, PAGE_ID); } catch { /* ไม่เป็นไร */ } },
  refreshMenus: () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } },
  registerPerms(list) { try { host().registerPerms(RES, (list || []).map(([k, l]) => [k, l]), "กระเป๋า"); } catch (e) { console.warn(`[${RES}] perms: ${e.message}`); } },
  registerExtension(def) {
    pageDef = def;
    const perms = (p) => Object.fromEntries(BAG_PERMS.map(([k]) => [k, adapter.can(p, k)]));
    return host().registerPage({
      id: PAGE_ID, name: "กระเป๋า", resource: RES,
      script: `/${RES}/ui/sixski-bridge.js`, style: `/${RES}/ui/sixski-bridge.css`,
      show: (p) => BAG_PERMS.some(([k]) => adapter.can(p, k)),
      state: (p) => ({ ext: def.state(p), perms: perms(p), me: adapter.session(p), players: allOnline().map((x) => ({ sid: sidOfP(x), name: String(x.nickname || ""), self: x === p })).sort((a, b) => a.sid - b.sid), buildKeys: adapter.buildKeys(), menuKey: host().menuKey() }),
      act(p, type, data) {
        // ย่อหน้าต่าง (วางร้าน / ลองท่า): ปิดเมนูชั่วคราว · กดปุ่มเมนู = หยุด แล้วเปิดกลับมา
        if (type === "__mini") {
          const stop = String((data && data.stop) || "");
          host().hold(p, { onMenuKey: (pl) => { try { if (stop && extActions[stop]) extActions[stop](pl, {}); } catch { /* ไม่เป็นไร */ } host().release(pl, PAGE_ID); } });
          const sec = Number(data && data.seconds) || 0;
          if (sec > 0) setTimeout(() => { try { host().release(p, PAGE_ID); } catch { /* ไม่เป็นไร */ } }, Math.min(60, sec) * 1000 + 300);
          return null;
        }
        return def.act(p, type, data);
      },
    });
  },
  unregisterExtension: () => { try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } },
};
function admin() { return host() ? adapter : null; }
const sessionOf = (player) => adapter.session(player);
const can = (player, perm) => adapter.can(player, perm);
const log = (type, actor, target, detail) => adapter.log(type, actor, target, detail);

// ---------------------------------------------------------------------
// ที่เก็บไฟล์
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

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}

// ย้ายข้อมูลจากเวอร์ชันเก่า (AdminandBag / portkey) ครั้งแรกที่เปิด
if (!fs.existsSync(DATA_DIR)) {
  const old = ["AdminandBag", "portkey"].map((n) => path.join(SERVER_DIR, "data", n)).find((d) => fs.existsSync(d));
  if (old) {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      for (const f of ["players.json", "items.json", "shops.json", "images.json"]) {
        if (fs.existsSync(path.join(old, f))) fs.copyFileSync(path.join(old, f), path.join(DATA_DIR, f));
      }
      const os = readJson(path.join(old, "settings.json"), {});
      writeJson(path.join(DATA_DIR, "settings.json"), {
        startMoney: os.startMoney ?? 500, currency: os.currency || "ซิกเกิ้ล",
        giveRangeM: os.giveRangeM ?? 3, shopRangeM: os.shopRangeM ?? 4,
        keys: { bag: (os.keys && os.keys.bag) || "f5", shop: (os.keys && os.keys.shop) || "e" },
      });
      console.log(`[${RES}] migrated bag data from ${old}`);
    } catch (e) { console.error(`[${RES}] migrate failed: ${e.message}`); }
  }
}
// คัดลอกรูปจาก resource เก่ามาให้ (ไม่ทับรูปที่มีอยู่แล้ว)
for (const oldRes of ["AdminandBag", "portkey"]) {
  const src = path.join(SERVER_DIR, "resources", oldRes, "ui", "img");
  if (!fs.existsSync(src)) continue;
  try {
    const walk = (dir, rel = "") => {
      for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
        const from = path.join(dir, f.name), to = path.join(RES_DIR, "ui", "img", rel, f.name);
        if (f.isDirectory()) walk(from, path.join(rel, f.name));
        else if (/\.(png|webp|jpe?g|gif)$/i.test(f.name) && !fs.existsSync(to)) {
          fs.mkdirSync(path.dirname(to), { recursive: true });
          fs.copyFileSync(from, to);
          console.log(`[${RES}] copied image ${rel}/${f.name} (run "ensure ${RES}" once so players get it)`);
        }
      }
    };
    walk(src);
  } catch (e) { console.warn(`[${RES}] copy images failed: ${e.message}`); }
}

const stores = {};
function store(name, fallback) {
  const file = path.join(DATA_DIR, name + ".json");
  if (!fs.existsSync(file)) {
    const def = readJson(path.join(RES_DIR, "defaults", name + ".json"), null);
    writeJson(file, def !== null ? def : fallback);
  }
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

// ---------------------------------------------------------------------
// ตั้งค่า
// ---------------------------------------------------------------------
const HOT_SLOTS = 5;
const settings = store("settings", {});
const SETTINGS_DEFAULT = {
  maxWeight: 200, startMoney: 500, currency: "ซิกเกิ้ล", giveRangeM: 3, shopRangeM: 4,
  // v1.7.0: เงินสกุลที่ 2 (เกลเลียน) / ระยะให้เงิน / ขนาดหน้ากระเป๋า (% ของจอสูง 1080)
  galleonName: "เกลเลียน", moneyRangeM: 1, bagScale: 60, bagTone: "dark",
  keys: { bag: "f5", shop: "e", hot: ["numpad1", "numpad2", "numpad3", "numpad4", "numpad5"] },
  openAnim: true,
  // v1.7.3: หน้าตากระเป๋า (ADMIN › 🎒 กระเป๋า › ⚙️ ตั้งค่า › หน้าตากระเป๋า)
  look: {},
  categories: [
    { id: "food", label: "อาหาร", icon: "🍽️" },
    { id: "drink", label: "เครื่องดื่ม", icon: "🥤" },
    { id: "herb", label: "สมุนไพร", icon: "🌿" },
    { id: "other", label: "อื่น ๆ", icon: "📦" },
  ],
};
for (const [k, v] of Object.entries(SETTINGS_DEFAULT)) if (settings[k] === undefined) settings[k] = JSON.parse(JSON.stringify(v));
if (!settings.keys.bag) settings.keys.bag = "f5";
if (!settings.keys.shop) settings.keys.shop = "e";
if (!Array.isArray(settings.keys.hot) || settings.keys.hot.length !== HOT_SLOTS) settings.keys.hot = [...SETTINGS_DEFAULT.keys.hot];

const catalog = store("items", {});
// v1.4.2: เติมไอเท็มจากค่าเริ่มต้นที่ยังไม่มีในเซิร์ฟ โดยไม่ทับของเดิม
// v2.0.0: เติมแต่ละรหัสแค่ครั้งเดียว (จำไว้ที่ settings.seededIds) · ของที่แอดมินลบแล้วไม่เติมกลับ
//         เซิร์ฟที่มีไอเท็มอยู่แล้วตอนอัปเป็น 2.0.0: ถือว่าเติมครบแล้ว (ไม่ปลุกของที่เคยลบไปกลับมา)
{
  const seed = readJson(path.join(RES_DIR, "defaults", "items.json"), {});
  if (!Array.isArray(settings.seededIds)) settings.seededIds = Object.keys(catalog).length ? Object.keys(seed) : [];
  let added = 0;
  for (const [id, def] of Object.entries(seed)) {
    if (settings.seededIds.includes(id)) continue;
    settings.seededIds.push(id);
    if (!catalog[id] && !(settings.goneIds || []).includes(id)) { catalog[id] = JSON.parse(JSON.stringify(def)); added++; }
  }
  if (added) { save("items"); console.log(`[${RES}] เพิ่มไอเท็มจากค่าเริ่มต้น ${added} รายการ`); }
  save("settings");
}
const accounts = store("players", {});
const shopsData = store("shops", { list: [] });
// v2.0.0 ร้านรับซื้อของ Portkey_Bag 1.5.0 (Newportkey) เก็บที่ shop.buyback → ย้ายมาที่ shop.buy (จำกัดต่อวันยังอยู่)
{
  let moved = 0;
  for (const shop of shopsData.list) {
    if (!Array.isArray(shop.buyback)) continue;
    const buy = Array.isArray(shop.buy) ? shop.buy : [];
    for (const x of shop.buyback) if (x && x.itemId && !buy.some((y) => y.itemId === x.itemId)) { buy.push({ itemId: x.itemId, price: x.price, dayLimit: x.dayLimit || 0 }); moved++; }
    shop.buy = buy;
    delete shop.buyback;
  }
  if (moved) { save("shops"); console.log(`[${RES}] moved ${moved} buy-back lines (v1.5.0 → v2.0.0)`); }
}
const imageNames = store("images", {});
const webSrc = store("websrc", {});   // v1.8.0 รูปในคลังที่มาจากเว็บ: "img/items/web_…" -> "icons/…"
const library = store("library", { anims: [], props: [] });   // คลังท่าทาง / ของในมือของเซิร์ฟ
if (!Array.isArray(library.anims)) library.anims = [];
if (!Array.isArray(library.props)) library.props = [];

// หมวดหมู่: ต้องมี "other" เสมอ และทุกหมวดมีรายการคำสั่ง
if (!Array.isArray(settings.categories)) settings.categories = [];
if (!settings.categories.some((c) => c.id === "other")) settings.categories.push({ id: "other", label: "อื่น ๆ", icon: "📦" });
for (const c of settings.categories) if (!Array.isArray(c.cmds)) c.cmds = [];

// เติมช่องใหม่ให้สินค้าเดิม
let migratedCmds = 0;
for (const [id, it] of Object.entries(catalog)) {
  if (it.weight === undefined) it.weight = 1;
  if (it.desc === undefined) it.desc = "";
  if (!it.category) it.category = id === "water" ? "drink" : id === "rice" ? "food" : "other";
  if (!settings.categories.some((c) => c.id === it.category)) it.category = "other";
  // v1.1.0: แปลงท่า/ของในมือ/ข้อความแบบเก่าเป็นคำสั่ง "ใช้" (ของเดิมยังเก็บไว้ในไฟล์ ไม่ลบ)
  if (!Array.isArray(it.cmds)) {
    const effects = [];
    const clips = (Array.isArray(it.anim) ? it.anim : []).filter((x) => String(x).startsWith("/Game/"));
    if (clips.length || it.prop) effects.push({ type: "anim", clips, prop: it.prop || "", seconds: Number(it.animSeconds) || 3 });
    if (it.useText) effects.push({ type: "msg", text: it.useText, mode: "chat" });
    it.cmds = [{ id: "use", name: "ใช้", effects, consume: 1, cooldown: 0, closeBag: true }];
    migratedCmds++;
  }
}

// ---------------------------------------------------------------------
// ตัวช่วยทั่วไป
// ---------------------------------------------------------------------
function hex(color, fallback = "#ffffff") {
  return /^#[0-9a-fA-F]{6}$/.test(String(color)) ? String(color).toLowerCase() : fallback;
}
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function msg(player, text, ok = true) { send(player, "pkbag:msg", { ok, msg: text }); }
function chat(player, text, ok = true) { try { admin().say(player, text, ok); } catch { /* ไม่เป็นไร */ } }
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

// ---------------------------------------------------------------------
// บัญชีผู้เล่น: เงิน + กระเป๋า + ติดดาว + ช่องลัด (ผูกกับ accountId)
// ---------------------------------------------------------------------
function acctKey(player) {
  const s = sessionOf(player);
  const acc = (s && s.accountId) || String(player.accountId || "");
  return acc || "nick:" + String(player.nickname || "?");
}
function acct(player) {
  const k = acctKey(player);
  let a = accounts[k];
  if (!a) { a = accounts[k] = { name: String(player.nickname || ""), money: settings.startMoney, items: {} }; save("players"); }
  if (!Array.isArray(a.fav)) a.fav = [];
  if (!Array.isArray(a.hot) || a.hot.length !== HOT_SLOTS) a.hot = Array(HOT_SLOTS).fill(null);
  if (typeof a.galleon !== "number") a.galleon = 0;   // v1.7.0 เงินสกุลที่ 2
  a.name = String(player.nickname || a.name);
  return a;
}
const itemWeight = (id) => Math.max(0, Number(catalog[id]?.weight ?? 1));
function weightOf(a) { return Object.entries(a.items).reduce((t, [id, n]) => t + n * itemWeight(id), 0); }
// เช็กว่าใส่ไอเท็มเพิ่มได้ไหม (ทั้งหมดหรือไม่ได้เลย)
function canAdd(a, id, n) {
  const def = catalog[id];
  if (!def) return { ok: false, msg: "ไม่มีไอเท็มนี้" };
  const max = Math.max(1, Number(def.maxStack) || 10);
  const have = a.items[id] || 0;
  if (have + n > max) return { ok: false, full: "stack", room: Math.max(0, max - have), msg: `${def.label} ถือได้สูงสุด ${max} (มีอยู่ ${have})` };
  const w = itemWeight(id);
  const left = settings.maxWeight - weightOf(a);
  // v1.4.3: ไอเท็มน้ำหนัก 0 (เช่น ลูกกุญแจ farm_key) ไม่นับน้ำหนักกระเป๋า
  if (w > 0 && w * n > left) {
    const room = w > 0 ? Math.floor(left / w) : 0;
    return { ok: false, full: "weight", room, msg: `กระเป๋าเต็ม ถือได้อีกแค่ ${room} ชิ้น (${weightOf(a)} / ${settings.maxWeight})` };
  }
  return { ok: true };
}
function addItem(a, id, n) {
  const r = canAdd(a, id, n);
  if (!r.ok) return r;
  a.items[id] = (a.items[id] || 0) + n;
  save("players");
  return { ok: true };
}
function takeItem(a, id, n) {
  if (!a.items[id] || a.items[id] < n) return false;
  a.items[id] -= n;
  if (a.items[id] <= 0) {
    delete a.items[id];
    a.fav = a.fav.filter((x) => x !== id);
    a.hot = a.hot.map((x) => (x === id ? null : x));
  }
  save("players");
  return true;
}

// ---------------------------------------------------------------------
// คลังรูป: ui/img/items, ui/img/signs, ui/img/icons
// ---------------------------------------------------------------------
const IMG_CATS = ["items", "signs", "icons"];
const IMG_EXT = /\.(png|webp|jpe?g|gif)$/i;
const IMG_ROOT = path.join(RES_DIR, "ui", "img");
for (const c of IMG_CATS) { try { fs.mkdirSync(path.join(IMG_ROOT, c), { recursive: true }); } catch { /* ไม่เป็นไร */ } }
let imageList = [];
let shippedImages = null;
function scanImages() {
  const out = [];
  const add = (cat, rel) => out.push({ path: rel, cat, file: rel.split("/").pop(), name: imageNames[rel] || "" });
  try { for (const f of fs.readdirSync(IMG_ROOT)) if (IMG_EXT.test(f)) add("items", `img/${f}`); } catch { /* ไม่มีโฟลเดอร์ */ }
  for (const c of IMG_CATS) {
    try { for (const f of fs.readdirSync(path.join(IMG_ROOT, c))) if (IMG_EXT.test(f)) add(c, `img/${c}/${f}`); } catch { /* ไม่มีโฟลเดอร์ */ }
  }
  out.sort((a, b) => a.file.localeCompare(b.file));
  if (!shippedImages) shippedImages = new Set(out.map((x) => x.path));
  for (const x of out) x.isNew = !shippedImages.has(x.path);
  imageList = out;
  return out;
}
const imageInLib = (rel, cat) => imageList.some((x) => x.path === rel && (!cat || x.cat === cat));

// ---------------------------------------------------------------------
// v1.8.0 🌐 รูปจากเว็บ cdn.tools.deniz.cyou: ค้นในเมนู แล้ว ⭐ เพิ่มเข้าคลัง = ดาวน์โหลดไฟล์มาเก็บที่ ui/img/items
// เว็บล่มก็ยังมีรูปอยู่กับเรา · เซิร์ฟโหลดไม่ได้ (ไม่มีเน็ต/ไม่มีคำสั่ง) → ให้หน้าเมนูโหลดแล้วส่งมาเก็บแทน
// ---------------------------------------------------------------------
const WEB_IMG = "https://cdn.tools.deniz.cyou/";
const WEB_MAX = 2 * 1024 * 1024;   // ไฟล์ละไม่เกิน 2 MB
const webOk = (rel) => /^icons\/[A-Za-z0-9_\-\/]+\.(webp|png|jpe?g)$/i.test(String(rel || "")) && !String(rel).includes("..");
const webFile = (rel) => "web_" + String(rel).replace(/^icons\//, "").replace(/\//g, "_").replace(/[^A-Za-z0-9_.\-]/g, "").slice(-110);
const webLocal = (rel) => `img/items/${webFile(rel)}`;
function webImgOf() { const out = {}; for (const [k, v] of Object.entries(webSrc)) if (imageInLib(k)) out[k] = v; return out; }
function saveWebImg(rel, buf, name) {
  if (!buf || !buf.length || buf.length > WEB_MAX) throw new Error("ไฟล์ใหญ่เกิน 2 MB หรือว่าง");
  const head = buf.slice(0, 12).toString("latin1");
  if (!(head.startsWith("RIFF") && head.slice(8, 12) === "WEBP") && !head.startsWith("\x89PNG") && !(buf[0] === 0xff && buf[1] === 0xd8)) throw new Error("ไม่ใช่ไฟล์รูป");
  const dir = path.join(IMG_ROOT, "items"); try { fs.mkdirSync(dir, { recursive: true }); } catch { /* มีอยู่แล้ว */ }
  const file = path.join(dir, webFile(rel));
  fs.writeFileSync(file, buf);
  const local = webLocal(rel);
  webSrc[local] = rel; save("websrc");
  if (name && !imageNames[local]) { imageNames[local] = String(name).trim().slice(0, 40); save("images"); }
  return local;
}
async function fetchWeb(rel) {
  const url = WEB_IMG + rel;
  if (typeof fetch === "function") {
    let r; try { r = await fetch(url); } catch (e) { const x = new Error(`ต่อเว็บไม่ได้ (${e && e.message})`); x.noNet = true; throw x; }
    if (!r.ok) throw new Error(`เว็บตอบ ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
  }
  let https = null; try { https = require("https"); } catch { https = null; }
  if (!https) { const e = new Error("เซิร์ฟดาวน์โหลดเองไม่ได้"); e.noNet = true; throw e; }
  return new Promise((ok, bad) => {
    const req = https.get(url, (res) => {
      if (res.statusCode !== 200) { res.resume(); bad(new Error(`เว็บตอบ ${res.statusCode}`)); return; }
      const chunks = []; let n = 0;
      res.on("data", (c) => { n += c.length; if (n > WEB_MAX) { req.destroy(); bad(new Error("ไฟล์ใหญ่เกิน 2 MB")); } else chunks.push(c); });
      res.on("end", () => ok(Buffer.concat(chunks)));
    });
    req.on("error", (e) => { const x = new Error(`ต่อเว็บไม่ได้ (${e && e.message})`); x.noNet = true; bad(x); });
    req.setTimeout(15000, () => { req.destroy(new Error("หมดเวลา")); });
  });
}

// ---------------------------------------------------------------------
// ป้ายเหนือหัว NPC (วาดเองฝั่งผู้เล่น จึงใช้ภาษาไทยได้)
// ---------------------------------------------------------------------
function signOf(shop) {
  const g = shop.signCfg || {};
  return {
    style: g.style === "image" ? "image" : "plain", image: g.image || "", overlay: g.overlay !== false,
    text: g.text !== undefined ? g.text : shop.name, sub: g.sub !== undefined ? g.sub : (!(shop.stock || []).length && (shop.buy || []).length ? "รับซื้อของ" : "ซื้อของ"),
    icon: g.icon || "", color: hex(g.color, "#f3d98a"), height: Math.max(0, Math.min(300, Number(g.height ?? 40))),
  };
}
function cleanSign(p, prev) {
  const g = { ...(prev || {}) };
  if (!p || typeof p !== "object") return g;
  if (p.style !== undefined) g.style = p.style === "image" ? "image" : "plain";
  if (p.image !== undefined) g.image = p.image && imageInLib(p.image, "signs") ? p.image : "";
  if (p.overlay !== undefined) g.overlay = !!p.overlay;
  if (p.text !== undefined) g.text = String(p.text).slice(0, 40);
  if (p.sub !== undefined) g.sub = String(p.sub).slice(0, 40);
  if (p.icon !== undefined) g.icon = p.icon && imageInLib(p.icon) ? p.icon : "";
  if (p.color !== undefined) g.color = hex(p.color, "#f3d98a");
  if (p.height !== undefined) g.height = Math.max(0, Math.min(300, Math.trunc(Number(p.height) || 0)));
  return g;
}

// ---------------------------------------------------------------------
// ตัวเลือก NPC สำหรับเมนูแอดมิน (ท่าทาง/ของในมืออยู่ในคลัง data/Portkey_Bag/library.json)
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
  console.log(`[${RES}] NPC choices: ${npcList.length}/${NPC_CANDIDATES.length} allowed`);
}

// ---------------------------------------------------------------------
// ร้านค้า (NPC)
// ---------------------------------------------------------------------
const npcKey = (shop) => `${RES}-shop-${shop.id}`;
function spawnShop(shop) {
  try { Character.destroy(npcKey(shop)); } catch { /* ยังไม่มี */ }
  for (const m of [shop.npc, "T3TownspersonMale3"].filter(Boolean)) {
    try {
      if (typeof Character.isAllowed === "function" && !Character.isAllowed(m)) continue;
      // ไม่ใส่ label/promptText ของเกม (ฟอนต์ไม่มีภาษาไทย) ป้ายวาดเองที่ฝั่งผู้เล่นแทน
      const c = Character.create(npcKey(shop), m, { x: shop.x, y: shop.y, z: shop.z, yaw: shop.yaw || 0 });
      try { c.setVirtualWorld(0, shop.areaId || "Overland"); } catch { /* ไม่เป็นไร */ }
      return true;
    } catch (e) { console.warn(`[${RES}] NPC "${m}" failed: ${e.message}`); }
  }
  console.error(`[${RES}] shop ${shop.id}: could not spawn any NPC`);
  return false;
}
function shopsForClient() {
  return shopsData.list.map((s) => ({ id: s.id, x: s.x, y: s.y, z: s.z, areaId: s.areaId, sign: signOf(s) }));
}
function shopView(shop, player) {
  const a = acct(player);
  return {
    id: shop.id, name: shop.name, currency: settings.currency, money: a.money,
    weight: weightOf(a), maxWeight: settings.maxWeight,
    stock: (shop.stock || []).filter((x) => catalog[x.itemId]).map((x) => {
      const d = catalog[x.itemId];
      return { itemId: x.itemId, label: d.label, icon: d.icon || "📦", image: d.image || "", desc: d.desc || "",
        price: x.price, limited: !!x.limited, qty: x.qty, owned: a.items[x.itemId] || 0, maxStack: Number(d.maxStack) || 10, weight: itemWeight(x.itemId) };
    }),
    // v1.6.0 รายการรับซื้อ (ผู้เล่นขายของให้ร้าน)
    buy: (shop.buy || []).filter((x) => catalog[x.itemId]).map((x) => {
      const d = catalog[x.itemId];
      return { itemId: x.itemId, label: d.label, icon: d.icon || "📦", image: d.image || "", desc: d.desc || "", price: x.price, owned: a.items[x.itemId] || 0,
        dayLimit: x.dayLimit || 0, left: x.dayLimit ? Math.max(0, x.dayLimit - soldToday(a, shop.id, x.itemId)) : null };
    }),
  };
}
/** v1.6.0 ทำความสะอาดรายการรับซื้อ: ไอเท็มต้องมีจริง ไม่ซ้ำ ราคา 0 ขึ้นไป */
function cleanBuyList(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).filter((x) => x && catalog[x.itemId] && !seen.has(x.itemId) && seen.add(x.itemId))
    .map((x) => ({ itemId: String(x.itemId), price: Math.max(0, Math.min(1e9, Math.trunc(Number(x.price) || 0))), dayLimit: Math.max(0, Math.min(1e6, Math.trunc(Number(x.dayLimit) || 0))) }));
}
// ร้านรับซื้อ: นับที่ขายวันนี้ต่อตัวละคร (วันตามเวลาเครื่องเซิร์ฟ) · dayLimit 0 = ไม่จำกัด
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
function soldBook(a) { if (!a.sold || a.sold.day !== today()) a.sold = { day: today(), n: {} }; return a.sold; }
const soldToday = (a, shopId, itemId) => soldBook(a).n[`${shopId}:${itemId}`] || 0;

// ---------------------------------------------------------------------
// ข้อมูลที่ส่งให้ฝั่งผู้เล่น
// ---------------------------------------------------------------------
// v1.4.1 ระยะมองเห็นป้ายร้าน: ตั้งที่ Portkey_Props › ⚙️ ตั้งค่า › 👁 ระยะมองเห็นป้าย (ไม่มี Portkey_Props = 25 ม. · จาง 70%)
let signLook = { rangeM: 25, fadePct: 72 };
function readSignLook() {
  try {
    const api = Exports.get("Portkey_Props", "api");
    const l = api && typeof api.labelRanges === "function" ? api.labelRanges() : null;
    if (l && Number.isFinite(Number(l.shop))) return { rangeM: Number(l.shop), fadePct: Number.isFinite(Number(l.fade)) ? Number(l.fade) : 50 };
  } catch { /* ไม่มี Portkey_Props */ }
  return { rangeM: 25, fadePct: 72 };
}
setInterval(() => { const n = readSignLook(); if (n.rangeM !== signLook.rangeM || n.fadePct !== signLook.fadePct) { signLook = n; broadcastShops(); } }, 5000);
function pushBag(player) {
  send(player, "pkbag:me", {
    keys: settings.keys, shops: shopsForClient(), shopRangeCm: settings.shopRangeM * 100, openAnim: settings.openAnim !== false,
    signRangeCm: Math.round(signLook.rangeM * 100), signFadePct: signLook.fadePct,
  });
}
function broadcastShops() { for (const p of onlinePlayers()) pushBag(p); }
function onlinePlayers() { return allOnline(); }

// v1.7.0: บ้านของผู้เล่น ใช้เปลี่ยนสีคริสตัลและตราบ้านบนกระเป๋า
// v2.0.0: อ่านจาก hmp-houses (ตั้ง player.house ให้ตัวละคร) · ไม่มีบ้าน / ไม่มี hmp-houses = "none"
const HOUSE_KEYS = { Gryffindor: "gryffindor", Ravenclaw: "ravenclaw", Hufflepuff: "hufflepuff", Slytherin: "slytherin" };
function houseKey(player) {
  try { const k = HOUSE_KEYS[String((player && player.house) || "")]; if (k) return k; } catch { /* ไม่มีบ้าน */ }
  try { const h = Exports.get("Portkey_house", "api"); return (h && HOUSE_KEYS[h.houseOf(player)]) || "none"; } catch { return "none"; }
}
// v1.7.3: ค่าหน้าตากระเป๋า (เติมค่าเริ่มต้นให้ครบเสมอ)
const LOOK_SHOW = ["pic", "name", "desc", "cat", "count", "weight", "cmds", "hint"];
const FONTS = ["taviraj", "sarabun"];
function lookOf() {
  const l = settings.look && typeof settings.look === "object" ? settings.look : {};
  const show = {};
  for (const k of LOOK_SHOW) show[k] = !(l.show && l.show[k] === false);
  const font = (v, d) => (FONTS.includes(v) ? v : d);
  const pct = (v) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.max(60, Math.min(200, n)) : 100; };
  return {
    posMode: ["center", "session", "save"].includes(l.posMode) ? l.posMode : "center",
    itemDrag: l.itemDrag !== false,
    show,
    dSize: pct(l.dSize), dHead: font(l.dHead, "taviraj"), dBody: font(l.dBody, "sarabun"),
    mSize: pct(l.mSize), mHead: font(l.mHead, "taviraj"), mBody: font(l.mBody, "taviraj"),
  };
}
// v1.7.3: ลำดับช่องไอเท็มที่ผู้เล่นลากจัดไว้ (a.slots = [itemId|null...]) · ไม่มี = เรียงอัตโนมัติ
const MAX_SLOTS = 240;
function autoOrder(a) {
  return Object.keys(a.items).sort((x, y) => ((a.fav.includes(y) ? 1 : 0) - (a.fav.includes(x) ? 1 : 0))
    || String((catalog[x] || {}).label || x).localeCompare(String((catalog[y] || {}).label || y), "th"));
}
function slotsOf(a) {
  if (!lookOf().itemDrag || !Array.isArray(a.slots)) return null;
  const seen = new Set();
  const slots = a.slots.slice(0, MAX_SLOTS).map((id) => (id && a.items[id] && !seen.has(id) ? (seen.add(id), id) : null));
  for (const id of autoOrder(a)) if (!seen.has(id)) slots.push(id);   // ของใหม่ต่อท้าย
  while (slots.length && slots[slots.length - 1] == null) slots.pop();
  return slots;
}

function bagView(player) {
  const a = acct(player);
  const s = sessionOf(player);
  const cats = settings.categories;
  return {
    sid: s ? s.sid : 0, name: s ? s.name : String(player.nickname || ""),
    money: a.money, currency: settings.currency, weight: weightOf(a), maxWeight: settings.maxWeight, giveRangeM: settings.giveRangeM,
    galleon: a.galleon || 0, galleonName: settings.galleonName, moneyRangeM: settings.moneyRangeM, bagScale: settings.bagScale, bagTone: settings.bagTone || "dark",
    house: houseKey(player),
    look: lookOf(), custom: !!slotsOf(a),
    categories: cats,
    hot: a.hot.map((id, i) => ({ slot: i, key: settings.keys.hot[i], itemId: id && a.items[id] ? id : null })),
    items: Object.entries(a.items).map(([id, n]) => {
      const d = catalog[id] || {};
      const cat = cats.find((c) => c.id === d.category) || cats[cats.length - 1];
      return {
        id, count: n, label: d.label || id, icon: d.icon || "📦", image: d.image || "", desc: d.desc || "",
        weight: itemWeight(id), max: Number(d.maxStack) || 10, category: cat ? cat.id : "",
        cmds: catalog[id] ? [...dynamicCmds(player, id), ...cmdsFor(id).map((c) => ({ key: c.key, name: c.name }))] : [],
        usable: !!catalog[id] && (cmdsFor(id).length > 0 || dynamicCmds(player, id).length > 0), fav: a.fav.includes(id), hot: a.hot.indexOf(id),
      };
    }).sort((x, y) => (y.fav - x.fav) || x.label.localeCompare(y.label, "th")),
  };
}
// เรียงตามที่ผู้เล่นจัดไว้ + ใส่เลขช่อง (slot) ให้แต่ละไอเท็ม
function withSlots(view, a) {
  const slots = slotsOf(a);
  if (!slots) return view;
  const pos = new Map(slots.map((id, i) => [id, i]));
  view.items.forEach((x) => { x.slot = pos.has(x.id) ? pos.get(x.id) : 9999; });
  view.items.sort((x, y) => x.slot - y.slot);
  return view;
}
function openBag(player) { send(player, "pkbag:ui", { view: "bag", data: withSlots(bagView(player), acct(player)) }); }
const openBags = new Set();   // player.id ที่เปิดกระเป๋าอยู่
const openShops = new Map();  // player.id -> shopId
function refreshBag(player) {
  if (openBags.has(player.id)) openBag(player);
  const shopId = openShops.get(player.id);
  if (shopId) { const shop = shopsData.list.find((x) => x.id === shopId); if (shop) send(player, "pkbag:ui", { view: "shop", data: shopView(shop, player) }); }
}


// ---------------------------------------------------------------------
// คำสั่งคลิกขวา (action builder)
// ไอเท็มหนึ่งชิ้นมีคำสั่งของตัวเอง (key "i:<id>") + คำสั่งของหมวด (key "c:<id>")
// ผลแต่ละอย่าง: anim (ท่า + ของในมือ) / heal / give / money / msg / warp
// ---------------------------------------------------------------------
const MAX_CMDS = 8, MAX_EFFECTS = 10;
const isGamePath = (p) => /^\/Game\/[A-Za-z0-9_\/.\-]+$/.test(String(p || ""));
const clampInt = (v, lo, hi, d) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

function cleanEffect(e) {
  if (!e || typeof e !== "object") return null;
  switch (e.type) {
    case "anim": {
      const clips = (Array.isArray(e.clips) ? e.clips : [e.clip]).map((x) => String(x || "").trim()).filter(isGamePath).slice(0, 5);
      const prop = isGamePath(e.prop) ? String(e.prop).trim() : "";
      if (!clips.length && !prop) return null;
      return { type: "anim", clips, prop, seconds: Math.max(0.5, Math.min(30, Number(e.seconds) || 3)) };
    }
    case "heal": return { type: "heal", amount: clampInt(e.amount, 1, 1000000, 100) };
    case "give": return catalog[e.itemId] ? { type: "give", itemId: String(e.itemId), qty: clampInt(e.qty, 1, 999, 1) } : null;
    case "money": { const amount = clampInt(e.amount, -1e9, 1e9, 0); return amount ? { type: "money", amount } : null; }
    case "msg": { const text = String(e.text || "").trim().slice(0, 200); return text ? { type: "msg", text, mode: e.mode === "popup" ? "popup" : "chat" } : null; }
    case "warp": { const warp = String(e.warp || "").trim().slice(0, 40); return warp ? { type: "warp", warp } : null; }
    default: {
      // ผลที่ resource อื่นเพิ่มเข้ามา (เช่น Portkey_Farm: ปลูก / ถือเครื่องมือ)
      const def = customEffects.get(e.type);
      if (!def) {
        // resource ที่เป็นเจ้าของผลนี้ยังไม่เปิด: เก็บค่าเดิมไว้ ไม่ให้หายตอนบันทึก
        if (!/^[a-z][a-zA-Z0-9_]{1,30}$/.test(String(e.type))) return null;
        const keep = { type: e.type };
        for (const [k, v] of Object.entries(e)) if (k !== "type" && /^[a-zA-Z0-9_]{1,30}$/.test(k) && ["string", "number", "boolean"].includes(typeof v)) keep[k] = typeof v === "string" ? v.slice(0, 200) : v;
        return keep;
      }
      const out = { type: e.type };
      for (const f of def.fields || []) {
        const v = e[f.key] !== undefined ? e[f.key] : f.default;
        out[f.key] = f.kind === "number" ? (Number.isFinite(Number(v)) ? Number(v) : Number(f.default) || 0)
          : f.kind === "checkbox" ? !!v : String(v ?? "").slice(0, 200);
      }
      return out;
    }
  }
}
function cleanCmds(list) {
  const used = new Set();
  return (Array.isArray(list) ? list : []).slice(0, MAX_CMDS).map((c, i) => {
    let id = c && typeof c.id === "string" && /^[a-z0-9_]{1,20}$/.test(c.id) ? c.id : `c${i + 1}`;
    while (used.has(id)) id = `${id}_${i}`;
    used.add(id);
    return {
      id, name: String((c && c.name) || "").trim().slice(0, 20) || "ใช้",
      effects: (Array.isArray(c && c.effects) ? c.effects : []).map(cleanEffect).filter(Boolean).slice(0, MAX_EFFECTS),
      consume: clampInt(c && c.consume, 0, 99, 1),
      cooldown: clampInt(c && c.cooldown, 0, 86400, 0),
      closeBag: !(c && c.closeBag === false),
    };
  });
}
const catById = (id) => settings.categories.find((c) => c.id === id) || null;

// ---------------------------------------------------------------------
// ส่วนต่อขยายจาก resource อื่น (v1.2.0)
// customEffects: ผลแบบใหม่ในตัวแก้คำสั่งคลิกขวา
// itemMenus: เมนูคลิกขวาที่ขึ้นตามสถานะ (เช่น "เก็บบัวรดน้ำ" ตอนกำลังถือ)
// ---------------------------------------------------------------------
const customEffects = new Map();   // type -> { type, label, icon, resource, fields:[{key,label,kind,options(),default}], check(player,e,ctx), run(player,e,ctx) }
const itemMenus = new Map();       // id -> { list(player, itemId) -> [{ key, name }], run(player, itemId, key) }
function customEffectsForUI() {
  return [...customEffects.values()].map((d) => ({
    type: d.type, label: d.label, icon: d.icon || "✨", resource: d.resource || "",
    fields: (d.fields || []).map((f) => {
      let options = null;
      try { options = typeof f.options === "function" ? f.options() : f.options || null; } catch { options = []; }
      return { key: f.key, label: f.label || f.key, kind: f.kind || "text", default: f.default ?? "", options };
    }),
  }));
}
function dynamicCmds(player, itemId) {
  const out = [];
  for (const [id, m] of itemMenus) {
    try { for (const c of m.list(player, itemId) || []) out.push({ key: `x:${id}:${c.key}`, name: String(c.name || "").slice(0, 20), dynamic: true }); } catch (e) { console.warn(`[${RES}] item menu ${id} failed: ${e.message}`); }
  }
  return out;
}
function cmdsFor(itemId) {
  const def = catalog[itemId];
  if (!def) return [];
  const own = (def.cmds || []).map((c) => ({ ...c, key: `i:${c.id}`, from: "item" }));
  const cat = catById(def.category);
  const shared = cat ? (cat.cmds || []).map((c) => ({ ...c, key: `c:${c.id}`, from: "cat" })) : [];
  return [...own, ...shared];
}

const cooldowns = new Map();   // "บัญชี|ไอเท็ม|คำสั่ง" -> เวลาที่ใช้ได้อีกครั้ง
function runCmd(player, itemId, key) {
  const a = acct(player);
  const def = catalog[itemId];
  if (!def) return msg(player, "ไอเท็มนี้ใช้ไม่ได้แล้ว", false);
  if (key && key.startsWith("x:")) {
    const parts = key.split(":"), id = parts[1], sub = parts.slice(2).join(":");
    const m = itemMenus.get(id);
    if (!m || !(a.items[itemId] > 0)) return msg(player, "ใช้ไม่ได้แล้ว", false);
    try { m.run(player, itemId, sub); } catch (e) { console.warn(`[${RES}] item menu ${id} run failed: ${e.message}`); }
    refreshBag(player);
    return;
  }
  const list = cmdsFor(itemId);
  // v1.3.1 ไม่มีคำสั่งของตัวเอง แต่มีเมนูจาก resource อื่น (เช่น สัตว์เลี้ยง): กดใช้/ช่องลัด = เมนูแรกนั้น
  if (!key && !list.length) { const dyn = dynamicCmds(player, itemId); if (dyn.length) return runCmd(player, itemId, dyn[0].key); }
  const cmd = key ? list.find((c) => c.key === key) : list[0];
  if (!cmd) return msg(player, "ไอเท็มนี้ไม่มีคำสั่งให้ใช้", false);
  const have = a.items[itemId] || 0;
  const need = Math.max(1, cmd.consume);
  if (have < need) return msg(player, have ? `ต้องมี ${def.label} อย่างน้อย ${need} ชิ้น` : "คุณไม่มีของนี้", false);
  const cdKey = `${acctKey(player)}|${itemId}|${cmd.key}`;
  const ready = cooldowns.get(cdKey) || 0;
  if (ready > Date.now()) return msg(player, `${cmd.name}${def.label} ได้อีกครั้งใน ${Math.ceil((ready - Date.now()) / 1000)} วินาที`, false);

  // ตรวจก่อนทำจริง: เงินพอไหม / ของที่จะได้ใส่กระเป๋าได้ไหม / จุดวาร์ปมีอยู่ไหม
  const lose = cmd.effects.filter((e) => e.type === "money" && e.amount < 0).reduce((t, e) => t - e.amount, 0);
  if (lose > a.money) return msg(player, `${settings.currency}ไม่พอ ต้องใช้ ${lose} (มีอยู่ ${a.money})`, false);
  for (const e of cmd.effects) {
    if (e.type === "give") {
      const r = canAdd(a, e.itemId, e.qty);
      if (!r.ok) return msg(player, `ใช้ไม่ได้: ${r.msg}`, false);
    }
    if (e.type === "warp" && admin() && typeof admin().warpNames === "function" && !admin().warpNames().includes(e.warp)) {
      return msg(player, `ไม่พบจุดวาร์ป "${e.warp}" แจ้งแอดมินด้วย`, false);
    }
    const cdef = customEffects.get(e.type);
    if (cdef && cdef.check) {
      let why = null;
      try { why = cdef.check(player, e, { itemId, cmd: cmd.name }); } catch (ex) { why = `ใช้ไม่ได้: ${ex.message}`; }
      if (why) return msg(player, why, false);
    }
    if (!customEffects.has(e.type) && !["anim", "heal", "give", "money", "msg", "warp"].includes(e.type)) {
      return msg(player, "คำสั่งนี้ต้องใช้ resource ที่ยังไม่ได้เปิด (แจ้งแอดมิน)", false);
    }
  }

  if (cmd.consume > 0) takeItem(a, itemId, cmd.consume);
  if (cmd.cooldown > 0) cooldowns.set(cdKey, Date.now() + cmd.cooldown * 1000);
  let anim = null;
  for (const e of cmd.effects) {
    try {
      if (e.type === "anim" && !anim) anim = e;
      else if (e.type === "heal") {
        const max = Number(player.maxHealth) || 1000;
        const cur = Number(player.health);
        // อ่านเลือดปัจจุบันไม่ได้ -> ฮีลเต็ม (กันไม่ให้เลือดลดลง)
        player.setHealth(Number.isFinite(cur) && cur > 0 ? Math.min(max, cur + e.amount) : max);
      } else if (e.type === "give") {
        addItem(a, e.itemId, e.qty);
        chat(player, `ได้รับ ${catalog[e.itemId]?.label || e.itemId} x${e.qty}`, true);
      } else if (e.type === "money") {
        a.money = Math.max(0, a.money + e.amount);
        save("players");
        chat(player, `${e.amount > 0 ? "ได้รับ" : "เสีย"} ${Math.abs(e.amount)} ${settings.currency} (คงเหลือ ${a.money})`, e.amount > 0);
      } else if (e.type === "msg") {
        if (e.mode === "popup") send(player, "pkbag:popup", { text: e.text }); else chat(player, e.text, true);
      } else if (e.type === "warp") {
        const errText = adapter.warpTo(player, e.warp);
        if (errText) chat(player, errText, false);
      } else if (customEffects.has(e.type)) {
        customEffects.get(e.type).run(player, e, { itemId, cmd: cmd.name });
      }
    } catch (ex) { console.warn(`[${RES}] effect ${e.type} failed: ${ex.message}`); }
  }
  if (anim && anim.prop) {
    try { equipWith(player, anim.prop, holdOf(anim.prop)); } catch { /* ไม่เป็นไร */ }
    setTimeout(() => { try { player.clearProp(); } catch { /* ออกไปแล้ว */ } }, anim.seconds * 1000 + 300);
  }
  log("use", player, null, { itemId, label: def.label, cmd: cmd.name, consume: cmd.consume });
  if (cmd.closeBag) openBags.delete(player.id);
  send(player, "pkbag:used", { label: def.label, cmd: cmd.name, clips: anim ? anim.clips : [], seconds: anim ? anim.seconds : 0, close: cmd.closeBag });
  if (!cmd.closeBag) refreshBag(player);
}

// ---------------------------------------------------------------------
// รายชื่อท่าทาง / ของในมือทั้งหมดจากไฟล์เกม (gamedata/*.tsv อ่านครั้งเดียว)
// ---------------------------------------------------------------------
const game = { anims: [], props: [] };
function loadGameList(kind) {
  const file = path.join(RES_DIR, "gamedata", `${kind}.tsv`);
  const out = [];
  try {
    for (const line of fs.readFileSync(file, "utf8").replace(/^﻿/, "").split(/\r?\n/)) {
      if (!line || line.startsWith("#")) continue;
      const tab = line.indexOf("\t");
      if (tab < 0) continue;
      const p = line.slice(tab + 1).trim();
      const name = p.slice(p.lastIndexOf("/") + 1).split(".")[0];
      out.push({ cat: line.slice(0, tab), path: p, name, low: name.toLowerCase() });
    }
  } catch (e) { console.warn(`[${RES}] cannot read gamedata/${kind}.tsv: ${e.message}`); }
  game[kind] = out;
  return out;
}
const CAT_ORDER = ["กิน", "ดื่ม", "นั่ง", "นอน", "ยืน", "อารมณ์", "ทำงาน", "อาหาร", "ยา", "วัตถุดิบ", "หนังสือ", "ของเล่น", "ของมีค่า", "ภารกิจ"];
const catRank = (c) => { const i = CAT_ORDER.indexOf(c); return i < 0 ? (c === "อื่น ๆ" ? 999 : 500) : i; };
const gameCats = (kind) => [...new Set(game[kind].map((x) => x.cat))].sort((a, b) => catRank(a) - catRank(b));
const LIB_KINDS = ["anims", "props"];

// ---------------------------------------------------------------------
// หน้า 🎒 กระเป๋า ในเมนู ADMIN (sixski-admin)
// ---------------------------------------------------------------------
const BAG_PERMS = [
  ["viewBag", "ดูกระเป๋าและเงินผู้เล่น", ["admin"]],
  ["money", "ให้ / หักเงิน", []],
  ["items", "ให้ / หักไอเท็ม", []],
  ["shopManage", "สร้าง / แก้ / ลบร้านค้า", []],
  ["restock", "เติมสินค้าในร้าน", ["admin"]],
  ["catalog", "จัดการไอเท็ม หมวดหมู่ และคำสั่งคลิกขวา", []],
  ["library", "จัดการคลังท่าทางและของในมือ", []],
  ["images", "จัดการคลังรูป (ตั้งชื่อเล่นรูป)", []],
  ["bagSettings", "แก้ตั้งค่ากระเป๋าและร้าน", []],
];

function extState(player) {
  let warps = [];
  try { warps = admin() && typeof admin().warpNames === "function" ? admin().warpNames() : []; } catch { warps = []; }
  return {
    catalog, categories: settings.categories,
    shops: shopsData.list.map((x) => ({ id: x.id, name: x.name, sign: signOf(x), npc: x.npc, stock: x.stock || [], buy: x.buy || [] })),
    npcList, images: imageList, library, warps, webImg: webImgOf(), webBase: WEB_IMG, holdPose: settings.holdPose || "", idCount: settings.idCount || {}, goneIds: settings.goneIds || [],
    customEffects: customEffectsForUI(),
    gameTotals: { anims: game.anims.length, props: game.props.length },
    gameCats: { anims: gameCats("anims"), props: gameCats("props") },
    imgFolder: `resources\\${RES}\\ui\\img`, base: `/${RES}/ui/`,
    settings: { maxWeight: settings.maxWeight, startMoney: settings.startMoney, currency: settings.currency,
      giveRangeM: settings.giveRangeM, shopRangeM: settings.shopRangeM, keys: settings.keys, openAnim: settings.openAnim !== false,
      galleonName: settings.galleonName, moneyRangeM: settings.moneyRangeM, bagScale: settings.bagScale, bagTone: settings.bagTone || "dark",
      look: lookOf() },
  };
}
const err = (e) => ({ error: e });
function target(actor, sid, perm) {
  if (!can(actor, perm)) return err("คุณไม่มีสิทธิ์ทำสิ่งนี้");
  const t = admin().bySid(sid);
  if (!t) return err(`ไม่พบผู้เล่น ID ${sid}`);
  if (t.player !== actor && !admin().outranks(actor, t.accountId)) return err("จัดการคนที่ยศเท่าหรือสูงกว่าคุณไม่ได้");
  return t;
}
const ID_RX = /^[a-z0-9_]{2,30}$/;
const ID_MSG = "รหัสต้องเป็นภาษาอังกฤษตัวเล็ก ตัวเลข หรือ _ (2-30 ตัว)";
const previewTimers = new Map();   // player.id -> timer ลองถือของ
const browsing = new Set();        // v1.9.0 player.id ที่กำลังไล่ดูในจอเกม
// v1.7.5 🖐️ ปรับการถือ: มือ ขนาด เลื่อน X/Y (ซม.) หมุน 2 แกน (องศา) · ต่อชิ้นในคลัง
const HOLD_SOCKET = { r: "SKT_RightHandSocket", l: "SKT_LeftHandSocket" };
const hnum = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const holdNums = (h) => ({ scale: hnum(h.scale, 0.1, 5, 1), ox: hnum(h.ox, -50, 50, 0), oy: hnum(h.oy, -50, 50, 0), rp: hnum(h.rp, -180, 180, 0), ry: hnum(h.ry, -180, 180, 0) });
// v1.9.0 hand "b" = 🙌 สองมือ · l2 = มือซ้าย { prop: "" (ชิ้นเดียวกัน) หรือพาธของอีกชิ้น, ขนาด/เลื่อน/หมุน แยก }
function cleanHold(h) {
  h = h || {};
  const hand = h.hand === "l" || h.hand === "b" ? h.hand : "r";
  const out = { hand, ...holdNums(h) };
  if (hand === "b") { const l = h.l2 || {}; out.l2 = { prop: isGamePath(l.prop) ? l.prop : "", ...holdNums(l) }; }
  return out;
}
// v1.9.0 ท่าตอนถือ: ท่าของชิ้นนั้น หรือ 🖐️ ท่าถือเริ่มต้น
const poseOf = (path) => { const e = (library.props || []).find((x) => x.path === path); return (e && e.pose) || settings.holdPose || ""; };
const holdOf = (path) => { const e = (library.props || []).find((x) => x.path === path); return cleanHold(e && e.hold); };
// เกมอาจไม่รับ offset/rotation: ลองแบบเต็มก่อน ถ้าไม่ได้ ถือแบบมือ + ขนาดอย่างเดียว
function equipWith(pl, prop, hold) {
  const h = cleanHold(hold);
  if (h.hand === "b") {   // v1.9.0 🙌 สองมือ: ขวาก่อน แล้วซ้าย (ถ้าเกมถือได้ทีละชิ้น ชิ้นซ้ายจะแทนที่ชิ้นขวา)
    equipOne(pl, prop, h, "r");
    try { equipOne(pl, h.l2.prop || prop, h.l2, "l"); } catch (e) { console.warn(`[${RES}] ถือมือซ้ายไม่ได้: ${e && e.message}`); }
    return;
  }
  equipOne(pl, prop, h, h.hand);
}
function equipOne(pl, prop, h, hand) {
  const base = { socket: HOLD_SOCKET[hand] };
  if (h.scale !== 1) base.scale = h.scale;
  if (h.ox || h.oy || h.rp || h.ry) {
    try { pl.equipProp(prop, { ...base, offset: { x: h.ox, y: h.oy, z: 0 }, rotation: { pitch: h.rp, yaw: h.ry, roll: 0 } }); return; } catch { /* ใช้แบบพื้นฐาน */ }
  }
  pl.equipProp(prop, base);
}

// v1.9.1 รันเลขรหัสไอเท็มตามหมวด: ตัวนับเดินหน้าอย่างเดียว (ไม่เอาเลขที่ลบไปกลับมาใช้)
const PREFIX_RX = /^[a-z][a-z0-9]{0,15}$/;
function bumpIdCount(id) {
  const m = /^([a-z][a-z0-9]{0,15})_(\d{1,6})$/.exec(id); if (!m) return;
  settings.idCount = settings.idCount || {};
  settings.idCount[m[1]] = Math.max(settings.idCount[m[1]] || 0, Number(m[2]));
}
function rememberGone(ids) {
  settings.goneIds = [...new Set([...(settings.goneIds || []), ...ids])].slice(-2000);
}

// v1.9.0 รูป / ไอเท็ม ใช้อยู่ที่ไหน (ใช้เตือนก่อนลบ)
function farmApi() { try { return Exports.get("Portkey_Farm", "api"); } catch { return null; } }
function imageUses(paths) {
  const out = [];
  for (const rel of paths) {
    const nm = imageNames[rel] || rel.split("/").pop(), at = [];
    for (const [id, it] of Object.entries(catalog)) if (it.image === rel) at.push(`ไอเท็ม ${it.label || id}`);
    for (const c of settings.categories || []) if (c.image === rel) at.push(`หมวด ${c.label}`);
    for (const s of shopsData.list) if (s.sign && s.sign.image === rel) at.push(`ป้ายร้าน ${s.name}`);
    try { const f = farmApi(); if (f && typeof f.imageUses === "function") for (const x of f.imageUses(rel) || []) at.push(`ฟาร์ม ${x}`); } catch { /* ไม่เป็นไร */ }
    if (at.length) out.push(`${nm}: ${at.slice(0, 4).join(", ")}${at.length > 4 ? ` และอีก ${at.length - 4} ที่` : ""}`);
  }
  return out;
}
function itemUses(ids) {
  const out = [];
  for (const id of ids) {
    const it = catalog[id]; if (!it) continue;
    const at = [];
    for (const s of shopsData.list) {
      if ((s.stock || []).some((x) => x.itemId === id)) at.push(`ขายในร้าน ${s.name}`);
      if ((s.buy || []).some((x) => x.itemId === id)) at.push(`ร้าน ${s.name} รับซื้อ`);
    }
    const gives = (cmds) => (cmds || []).some((c) => (c.effects || []).some((e) => e.type === "give" && e.itemId === id));
    for (const [oid, o] of Object.entries(catalog)) if (oid !== id && gives(o.cmds)) at.push(`คำสั่งของ ${o.label || oid}`);
    for (const c of settings.categories || []) if (gives(c.cmds)) at.push(`คำสั่งของหมวด ${c.label}`);
    try { const f = farmApi(); if (f && typeof f.itemUses === "function") for (const x of f.itemUses(id) || []) at.push(`ฟาร์ม ${x}`); } catch { /* ไม่เป็นไร */ }
    if (at.length) out.push(`${it.label || id}: ${at.slice(0, 4).join(", ")}${at.length > 4 ? ` และอีก ${at.length - 4} ที่` : ""}`);
  }
  return out;
}

const extActions = {
  // ---------------- ผู้เล่น ----------------
  viewBag(actor, p) {
    const t = target(actor, p.sid, "viewBag"); if (t.error) return t;
    log("viewBag", actor, { sid: t.sid, name: t.name, accountId: t.accountId }, {});
    admin().sendToAdminUI(actor, "bag.view", bagView(t.player));
    return null;
  },
  money(actor, p) {
    const t = target(actor, p.sid, "money"); if (t.error) return t;
    const amount = Math.trunc(Number(p.amount));
    if (!amount || Math.abs(amount) > 1e9) return err("จำนวนเงินไม่ถูกต้อง");
    // v1.7.0: cur "g" = เกลเลียน (ไม่ส่ง = ซิกเกิ้ลแบบเดิม)
    const field = p.cur === "g" ? "galleon" : "money";
    const name = p.cur === "g" ? settings.galleonName : settings.currency;
    const a = acct(t.player), before = a[field] || 0;
    a[field] = Math.max(0, before + amount);
    save("players");
    log("money", actor, { sid: t.sid, name: t.name, accountId: t.accountId }, { amount, currency: name, before, after: a[field] });
    chat(t.player, `${amount > 0 ? "ได้รับ" : "ถูกหัก"} ${Math.abs(amount)} ${name} (คงเหลือ ${a[field]})`, amount > 0);
    admin().sendToAdminUI(actor, "bag.view", bagView(t.player));
    refreshBag(t.player);
    return `${amount > 0 ? "ให้" : "หัก"} ${Math.abs(amount)} ${name} ${t.name}: ${before} → ${a[field]}`;
  },
  item(actor, p) {
    const t = target(actor, p.sid, "items"); if (t.error) return t;
    const id = String(p.itemId || ""), n = Math.trunc(Number(p.qty));
    if (!catalog[id]) return err("ไม่มีไอเท็มนี้");
    if (!n || Math.abs(n) > 999) return err("จำนวนไม่ถูกต้อง");
    const a = acct(t.player);
    const before = a.items[id] || 0;
    if (n > 0) {
      const r = addItem(a, id, n);
      if (!r.ok) { msg(t.player, r.msg, false); return err(`ให้ไม่ได้: ${r.msg}`); }
    } else if (!takeItem(a, id, Math.min(before, -n)) || before === 0) return err("เป้าหมายไม่มีของพอ");
    const after = a.items[id] || 0;
    log("item", actor, { sid: t.sid, name: t.name, accountId: t.accountId }, { itemId: id, label: catalog[id].label, qty: after - before, before, after });
    chat(t.player, `${after > before ? "ได้รับ" : "ถูกหัก"} ${catalog[id].label} x${Math.abs(after - before)}`, after > before);
    admin().sendToAdminUI(actor, "bag.view", bagView(t.player));
    refreshBag(t.player);
    return `${after > before ? "ให้" : "หัก"} ${catalog[id].label} x${Math.abs(after - before)} ${t.name}: ${before} → ${after}`;
  },

  // ---------------- ร้านค้า ----------------
  shopCreate(actor, p) {
    if (!can(actor, "shopManage")) return err("คุณไม่มีสิทธิ์");
    const at = posOf(actor);
    if (!at) return err("อ่านตำแหน่งไม่ได้");
    const name = String(p.name || "ร้านค้า").slice(0, 40);
    const shop = { id: "s" + Date.now().toString(36), name, npc: String(p.npc || "T3TownspersonMale3").slice(0, 60), ...at, stock: [], signCfg: cleanSign({ text: name }) };
    shopsData.list.push(shop);
    save("shops");
    spawnShop(shop);
    broadcastShops();
    log("shop", actor, null, { create: shop.name, npc: shop.npc });
    return `สร้างร้าน ${shop.name} แล้ว ถอยออกมาเล็กน้อยจะเห็น NPC`;
  },
  shopEdit(actor, p) {
    if (!can(actor, "shopManage")) return err("คุณไม่มีสิทธิ์");
    const shop = shopsData.list.find((x) => x.id === p.id);
    if (!shop) return err("ไม่พบร้าน");
    const before = { name: shop.name, sign: signOf(shop), npc: shop.npc, stock: shop.stock, buy: shop.buy || [] };
    if (p.signCfg) shop.signCfg = cleanSign(p.signCfg, shop.signCfg);
    if (p.name) shop.name = String(p.name).slice(0, 40);
    const npcChanged = p.npc && p.npc !== shop.npc;
    if (p.npc) shop.npc = String(p.npc).slice(0, 60);
    if (Array.isArray(p.stock)) {
      shop.stock = p.stock.filter((x) => x && catalog[x.itemId]).map((x) => ({
        itemId: x.itemId, price: Math.max(0, Math.trunc(Number(x.price) || 0)), limited: !!x.limited, qty: Math.max(0, Math.trunc(Number(x.qty) || 0)),
      }));
    }
    if (Array.isArray(p.buy)) shop.buy = cleanBuyList(p.buy);   // v1.6.0 รับซื้อ
    let moved = false;
    if (p.moveHere) { const at = posOf(actor); if (at) { Object.assign(shop, at); moved = true; } }
    save("shops");
    if (npcChanged || moved) spawnShop(shop);
    broadcastShops();
    for (const pl of onlinePlayers()) if (openShops.get(pl.id) === shop.id) refreshBag(pl);   // v1.6.0 หน้าร้านที่เปิดอยู่เห็นราคาใหม่
    log("shop", actor, null, { edit: shop.name, before, after: { name: shop.name, sign: signOf(shop), npc: shop.npc, stock: shop.stock, buy: shop.buy || [] } });
    return `บันทึกร้าน ${shop.name}`;
  },
  shopRestock(actor, p) {
    if (!can(actor, "restock")) return err("คุณไม่มีสิทธิ์");
    const shop = shopsData.list.find((x) => x.id === p.id);
    const line = shop && (shop.stock || []).find((x) => x.itemId === p.itemId);
    if (!line || !line.limited) return err("สินค้านี้ไม่ได้จำกัดจำนวน");
    const add = Math.trunc(Number(p.add));
    if (!add || add < 0 || add > 100000) return err("จำนวนไม่ถูกต้อง");
    const before = line.qty;
    line.qty += add;
    save("shops");
    log("restock", actor, null, { shop: shop.name, itemId: line.itemId, before, after: line.qty });
    return `เติม ${catalog[line.itemId]?.label || line.itemId} +${add} (เหลือ ${line.qty})`;
  },
  // v1.3.0 สร้าง / ย้ายร้านแบบย่อหน้าต่าง: มีเงา NPC ลอยตรงหน้า เดินไปจุดที่ต้องการแล้วกดปุ่ม
  shopBuild(actor, p) {
    if (!can(actor, "shopManage")) return err("คุณไม่มีสิทธิ์");
    const move = p.mode === "move";
    const shop = move ? shopsData.list.find((x) => x.id === p.id) : null;
    if (move && !shop) return err("ไม่พบร้าน");
    startShopBuild(actor, { mode: move ? "move" : "create", shopId: shop ? shop.id : "", name: String((shop ? shop.name : p.name) || "ร้านค้า").slice(0, 40),
      npc: String((shop ? shop.npc : p.npc) || "T3TownspersonMale3").slice(0, 60), rot: 180 });
    return null;
  },
  buildStop(actor) { stopShopBuild(actor); return null; },
  shopDelete(actor, p) {
    if (!can(actor, "shopManage")) return err("คุณไม่มีสิทธิ์");
    const shop = shopsData.list.find((x) => x.id === p.id);
    if (!shop) return err("ไม่พบร้าน");
    shopsData.list = shopsData.list.filter((x) => x !== shop);
    save("shops");
    try { Character.destroy(npcKey(shop)); } catch { /* ไม่เป็นไร */ }
    broadcastShops();
    log("shop", actor, null, { delete: shop.name });
    return `ลบร้าน ${shop.name}`;
  },

  // ---------------- หมวดหมู่ ----------------
  catCreate(actor, p) {
    if (!can(actor, "catalog")) return err("คุณไม่มีสิทธิ์");
    const id = String(p.id || "").trim().toLowerCase();
    if (!ID_RX.test(id)) return err(ID_MSG);
    if (catById(id)) return err("รหัสหมวดนี้มีอยู่แล้ว");
    const label = String(p.label || "").trim().slice(0, 30) || id;
    // หมวดใหม่ไปอยู่ก่อน "อื่น ๆ"
    const i = settings.categories.findIndex((c) => c.id === "other");
    settings.categories.splice(i < 0 ? settings.categories.length : i, 0, { id, label, icon: "📁", cmds: [] });
    save("settings");
    log("category", actor, null, { create: id, label });
    return `เพิ่มหมวด ${label}`;
  },
  catSave(actor, p) {
    if (!can(actor, "catalog")) return err("คุณไม่มีสิทธิ์");
    const c = catById(p.id);
    if (!c) return err("ไม่พบหมวด");
    const before = JSON.parse(JSON.stringify(c));
    if (p.label !== undefined) c.label = String(p.label).trim().slice(0, 30) || c.label;
    if (p.icon !== undefined) c.icon = String(p.icon).trim().slice(0, 8);
    if (p.prefix !== undefined) {   // v1.9.1 คำนำหน้ารหัส เช่น plant → plant_001
      const px = String(p.prefix || "").trim().toLowerCase();
      if (px && !PREFIX_RX.test(px)) return err("คำนำหน้ารหัสใช้ได้แค่ a-z และตัวเลข (ขึ้นต้นด้วยตัวอักษร ไม่เกิน 16 ตัว)");
      c.prefix = px;
      if (px) for (const id of Object.keys(catalog)) bumpIdCount(id);   // ครั้งแรก: ต่อจากเลขสูงสุดที่มีอยู่
    }
    if (p.cmds !== undefined) c.cmds = cleanCmds(p.cmds);
    const pos = Math.trunc(Number(p.pos));
    if (pos >= 1 && pos <= settings.categories.length) {
      settings.categories.splice(settings.categories.indexOf(c), 1);
      settings.categories.splice(pos - 1, 0, c);
    }
    save("settings");
    log("category", actor, null, { edit: c.id, before, after: c });
    return `บันทึกหมวด ${c.label}`;
  },
  catDelete(actor, p) {
    if (!can(actor, "catalog")) return err("คุณไม่มีสิทธิ์");
    const c = catById(p.id);
    if (!c) return err("ไม่พบหมวด");
    if (c.id === "other") return err("ลบหมวด \"อื่น ๆ\" ไม่ได้ (ใช้รับของจากหมวดที่ถูกลบ)");
    let moved = 0;
    for (const it of Object.values(catalog)) if (it.category === c.id) { it.category = "other"; moved++; }
    settings.categories = settings.categories.filter((x) => x !== c);
    save("settings"); save("items");
    log("category", actor, null, { delete: c.id, label: c.label, moved });
    return `ลบหมวด ${c.label}${moved ? ` (ย้ายของ ${moved} ชิ้นไป "อื่น ๆ")` : ""}`;
  },

  // ---------------- ไอเท็ม ----------------
  itemCreate(actor, p) {
    if (!can(actor, "catalog")) return err("คุณไม่มีสิทธิ์");
    const id = String(p.id || "").trim().toLowerCase();
    if (!ID_RX.test(id)) return err(ID_MSG);
    if (catalog[id]) return err("รหัสไอเท็มนี้มีอยู่แล้ว");
    const category = catById(p.category) ? p.category : "other";
    // v1.9.1 ไม่ใส่ชื่อ = แสดงเป็นรหัสไปก่อน (ไปตั้งชื่อในหน้าตั้งค่าไอเท็ม)
    catalog[id] = { label: String(p.label || "").trim().slice(0, 40) || id, icon: "📦", image: "", desc: "", category, weight: 1, maxStack: 10, cmds: [] };
    bumpIdCount(id);
    const reused = (settings.goneIds || []).includes(id);
    save("items"); save("settings");
    log("catalog", actor, null, { create: id, label: catalog[id].label, category });
    return `สร้างไอเท็ม ${catalog[id].label}${reused ? " · ⚠️ รหัสนี้เคยถูกลบไปแล้ว ผู้เล่นที่ยังมีของเก่าจะกลายเป็นไอเท็มนี้" : ""}`;
  },
  itemSave(actor, p) {
    if (!can(actor, "catalog")) return err("คุณไม่มีสิทธิ์");
    const it = catalog[p.id];
    if (!it) return err("ไม่พบไอเท็ม");
    const before = JSON.parse(JSON.stringify(it));
    if (p.label !== undefined) it.label = String(p.label).trim().slice(0, 40) || p.id;   // v1.9.1 ว่าง = แสดงเป็นรหัส
    if (p.icon !== undefined) it.icon = String(p.icon).slice(0, 8);
    if (p.image !== undefined) it.image = String(p.image || "").slice(0, 300);
    if (p.desc !== undefined) it.desc = String(p.desc || "").slice(0, 400);
    if (p.weight !== undefined) it.weight = Math.max(0, Math.min(1000, Number(p.weight) || 0));
    if (p.maxStack !== undefined) it.maxStack = clampInt(p.maxStack, 1, 9999, 10);
    if (p.category !== undefined && catById(p.category)) it.category = p.category;
    if (p.cmds !== undefined) it.cmds = cleanCmds(p.cmds);
    save("items");
    log("catalog", actor, null, { id: p.id, before, after: it });
    try { admin().sendToAdminUI(actor, "bag.saved", { id: p.id }); } catch { /* ไม่เป็นไร */ }   // v1.9.1 กลับหน้าจัดหมวดหมู่
    return `บันทึกไอเท็ม ${it.label}`;
  },
  itemMove(actor, p) {
    if (!can(actor, "catalog")) return err("คุณไม่มีสิทธิ์");
    const it = catalog[p.id];
    const c = catById(p.category);
    if (!it || !c) return err("ไม่พบไอเท็มหรือหมวด");
    if (it.category === c.id) return null;
    const from = it.category;
    it.category = c.id;
    save("items");
    log("catalog", actor, null, { move: p.id, from, to: c.id });
    return `ย้าย ${it.label} ไปหมวด ${c.label}`;
  },
  catalogDelete(actor, p) {
    if (!can(actor, "catalog")) return err("คุณไม่มีสิทธิ์");
    if (!catalog[p.id]) return err("ไม่พบไอเท็ม");
    const before = catalog[p.id];
    delete catalog[p.id];
    for (const shop of shopsData.list) { shop.stock = (shop.stock || []).filter((x) => x.itemId !== p.id); if (Array.isArray(shop.buy)) shop.buy = shop.buy.filter((x) => x.itemId !== p.id); }   // v2.0.0 ออกจากรายการรับซื้อด้วย
    rememberGone([p.id]); save("settings");
    save("items"); save("shops");
    log("catalog", actor, null, { delete: p.id, before });
    return `ลบไอเท็ม ${before.label} (ของที่ผู้เล่นมีอยู่ยังอยู่ แต่ใช้ไม่ได้)`;
  },

  // ---------------- คลังท่าทาง / ของในมือ ----------------
  libSearch(actor, p) {
    if (!(can(actor, "library") || can(actor, "catalog"))) return err("คุณไม่มีสิทธิ์");
    const kind = LIB_KINDS.includes(p.kind) ? p.kind : "anims";
    const words = String(p.q || "").toLowerCase().split(/\s+/).filter(Boolean);
    const cat = String(p.cat || "");
    const inLib = new Set(library[kind].map((x) => x.path));
    const all = game[kind].filter((x) => (!cat || x.cat === cat) && words.every((w) => x.low.includes(w)));
    const offset = Math.max(0, clampInt(p.offset, 0, 1e6, 0));
    const rows = all.slice(offset, offset + 60).map((x) => ({ name: x.name, path: x.path, cat: x.cat, inLib: inLib.has(x.path) }));
    admin().sendToAdminUI(actor, "bag.lib", { kind, q: p.q || "", cat, offset, total: all.length, rows });
    return null;
  },
  libAdd(actor, p) {
    if (!can(actor, "library")) return err("คุณไม่มีสิทธิ์");
    const kind = LIB_KINDS.includes(p.kind) ? p.kind : null;
    const pth = String(p.path || "").trim().replace(/^Phoenix\/Content\//, "/Game/");
    if (!kind || !isGamePath(pth)) return err("พาธต้องขึ้นต้นด้วย /Game/");
    if (library[kind].some((x) => x.path === pth)) return err("มีอยู่ในคลังแล้ว");
    const name = String(p.name || "").trim().slice(0, 40);
    if (!name) return err("ต้องตั้งชื่อก่อน");
    const g = game[kind].find((x) => x.path === pth);
    const entry = { id: kind[0] + Date.now().toString(36), name, cat: String(p.cat || (g && g.cat) || "อื่น ๆ").slice(0, 20), path: pth };
    library[kind].push(entry);
    save("library");
    log("library", actor, null, { add: kind, name, path: pth });
    return `เพิ่ม "${name}" เข้าคลัง`;
  },
  libSave(actor, p) {
    if (!can(actor, "library")) return err("คุณไม่มีสิทธิ์");
    const kind = LIB_KINDS.includes(p.kind) ? p.kind : null;
    const e = kind && library[kind].find((x) => x.id === p.id);
    if (!e) return err("ไม่พบรายการนี้");
    if (p.name !== undefined) e.name = String(p.name).trim().slice(0, 40) || e.name;
    if (p.cat !== undefined) e.cat = String(p.cat).trim().slice(0, 20) || e.cat;
    if (kind === "props" && p.pose !== undefined) e.pose = isGamePath(p.pose) ? p.pose : "";   // v1.5.0 🖐️ ท่าตอนถือ
    if (kind === "props" && p.hold !== undefined) { if (p.hold === null) delete e.hold; else e.hold = cleanHold(p.hold); }   // v1.7.5 🖐️ ปรับการถือ
    save("library");
    return `บันทึก "${e.name}"`;
  },
  libDelete(actor, p) {
    if (!can(actor, "library")) return err("คุณไม่มีสิทธิ์");
    const kind = LIB_KINDS.includes(p.kind) ? p.kind : null;
    const e = kind && library[kind].find((x) => x.id === p.id);
    if (!e) return err("ไม่พบรายการนี้");
    library[kind] = library[kind].filter((x) => x !== e);
    save("library");
    log("library", actor, null, { delete: kind, name: e.name, path: e.path });
    return `ลบ "${e.name}" ออกจากคลัง (ไอเท็มที่ใช้อยู่ยังเล่นได้)`;
  },
  // ลองเล่นท่า / ลองถือของ บนตัวแอดมินเอง
  preview(actor, p) {
    if (!(can(actor, "library") || can(actor, "catalog"))) return err("คุณไม่มีสิทธิ์");
    const clips = (Array.isArray(p.clips) ? p.clips : [p.clip]).filter(isGamePath).slice(0, 5);
    const prop = isGamePath(p.prop) ? p.prop : "";
    const seconds = Math.max(1, Math.min(30, Number(p.seconds) || 6));
    if (!clips.length && !prop) return err("ไม่มีอะไรให้ลอง");
    if (prop && !clips.length) { const pose = poseOf(prop); if (isGamePath(pose)) clips.push(pose); }   // v1.9.0 ของในมือ = อยู่ในท่าถือเสมอ
    const browse = !!p.browse;   // v1.9.0 ไล่ดูในจอเกม: ค้างไว้จนกว่าจะสั่งหยุด
    clearTimeout(previewTimers.get(actor.id)); previewTimers.delete(actor.id);
    try { actor.clearProp(); } catch { /* ไม่เป็นไร */ }
    if (prop) { try { equipWith(actor, prop, p.hold || holdOf(prop)); } catch (e) { return err(`ถือของนี้ไม่ได้: ${e.message}`); } }
    if (clips.length) send(actor, "pkbag:preview", { clips, seconds, keep: browse }); else send(actor, "pkbag:previewStop", {});
    if (browse) browsing.add(actor.id);   // v2.0.0 ปุ่ม ← → ↑ กดที่หน้าเมนู ADMIN (เมนูหดอยู่ ไม่ได้ปิด) ไม่ต้องผูกปุ่มในเกม
    else previewTimers.set(actor.id, setTimeout(() => { previewTimers.delete(actor.id); try { actor.clearProp(); } catch { /* ไม่เป็นไร */ } }, seconds * 1000 + 300));
    return null;
  },
  // v1.9.0 ไล่ดูรูปในจอเกม (ไม่ต้องเล่นท่า แค่เปิดปุ่ม ← → ↑)
  browseKeys(actor) {
    if (!(can(actor, "library") || can(actor, "catalog") || can(actor, "images"))) return err("คุณไม่มีสิทธิ์");
    browsing.add(actor.id);   // v2.0.0 ปุ่มอยู่ที่หน้าเมนู ADMIN
    return null;
  },
  previewStop(actor) {
    clearTimeout(previewTimers.get(actor.id)); previewTimers.delete(actor.id);
    try { actor.clearProp(); } catch { /* ไม่เป็นไร */ }
    send(actor, "pkbag:previewStop", {});
    if (browsing.delete(actor.id)) send(actor, "pkbag:browse", { on: false });
    return null;
  },
  // v1.9.0 🖐️ ท่าถือเริ่มต้น (ใช้กับของในมือที่ยังไม่ได้ตั้งท่าถือ)
  holdPoseSave(actor, p) {
    if (!can(actor, "library")) return err("คุณไม่มีสิทธิ์");
    settings.holdPose = isGamePath(p.pose) ? p.pose : "";
    save("settings");
    return settings.holdPose ? "ตั้งท่าถือเริ่มต้นแล้ว" : "ไม่ใช้ท่าถือเริ่มต้น";
  },

  // ---------------- คลังรูป ----------------
  imagesRescan(actor) {
    if (!(can(actor, "images") || can(actor, "catalog") || can(actor, "shopManage"))) return err("คุณไม่มีสิทธิ์");
    const before = imageList.length;
    scanImages();
    const fresh = imageList.filter((x) => x.isNew).length;
    return `โหลดรายการรูปแล้ว: ${imageList.length} รูป${imageList.length !== before ? ` (เดิม ${before})` : ""}${fresh ? ` · ใหม่ ${fresh} รูป ต้องพิมพ์ ensure ${RES} ก่อนผู้เล่นจะเห็น` : ""}`;
  },
  // v1.8.0 🌐 ⭐ เพิ่มรูปจากเว็บเข้าคลัง (หลายรูปพร้อมกัน สูงสุด 50) · items = [{ rel, name }]
  webImgAdd(actor, p) {
    if (!can(actor, "images")) return err("คุณไม่มีสิทธิ์");
    const list = (Array.isArray(p.items) ? p.items : []).filter((x) => x && webOk(x.rel)).slice(0, 50);
    if (!list.length) return err("ยังไม่ได้เลือกรูป");
    const todo = list.filter((x) => !imageInLib(webLocal(x.rel)));
    if (!todo.length) return "รูปที่เลือกอยู่ในคลังแล้วทั้งหมด";
    (async () => {
      const done = [], fail = [], upload = [];
      for (const x of todo) {
        try { done.push(saveWebImg(x.rel, await fetchWeb(x.rel), x.name)); }
        catch (e) { if (e && e.noNet) upload.push(x); else fail.push(`${x.rel.split("/").pop()} (${e && e.message})`); }
      }
      if (upload.length) { try { admin().sendToAdminUI(actor, "bag.webUpload", { items: upload }); } catch { /* ไม่เป็นไร */ } }
      scanImages();
      if (done.length) log("images", actor, null, { webAdd: done.length, files: done.slice(0, 10) });
      try { admin().refreshMenus(); } catch { /* ไม่เป็นไร */ }
      const msg = [done.length ? `เพิ่มเข้าคลังแล้ว ${done.length} รูป · พิมพ์ ensure ${RES} ให้ผู้เล่นเห็นรูปใหม่` : "", fail.length ? `โหลดไม่ได้ ${fail.length} รูป: ${fail.slice(0, 3).join(", ")}` : ""].filter(Boolean).join(" · ");
      if (msg) { try { admin().toast(actor, msg, !fail.length); } catch { /* ไม่เป็นไร */ } }
    })();
    return `กำลังดาวน์โหลด ${todo.length} รูปเข้าคลัง…`;
  },
  // v1.8.0 สำรอง: หน้าเมนูโหลดรูปจากเว็บแล้วส่งมา (base64) เมื่อเซิร์ฟดาวน์โหลดเองไม่ได้
  webImgUpload(actor, p) {
    if (!can(actor, "images")) return err("คุณไม่มีสิทธิ์");
    if (!webOk(p.rel)) return err("ที่อยู่รูปไม่ถูกต้อง");
    try {
      const local = saveWebImg(p.rel, Buffer.from(String(p.b64 || ""), "base64"), p.name);
      scanImages();
      log("images", actor, null, { webAdd: 1, files: [local], via: "menu" });
      return p.last ? `เพิ่มเข้าคลังแล้ว · พิมพ์ ensure ${RES} ให้ผู้เล่นเห็นรูปใหม่` : null;
    } catch (e) { return err(`เก็บรูปไม่ได้: ${e.message}`); }
  },
  // v1.9.0 เปลี่ยนชื่อรูปหลายรูปพร้อมกัน · items = [{ path, name }]
  imageRenameMany(actor, p) {
    if (!can(actor, "images")) return err("คุณไม่มีสิทธิ์");
    const list = (Array.isArray(p.items) ? p.items : []).filter((x) => x && imageInLib(x.path)).slice(0, 500);
    if (!list.length) return err("ยังไม่ได้เลือกรูป");
    for (const x of list) { const name = String(x.name || "").trim().slice(0, 40); if (name) imageNames[x.path] = name; else delete imageNames[x.path]; }
    save("images"); scanImages();
    log("images", actor, null, { renameMany: list.length });
    return `บันทึกชื่อ ${list.length} รูปแล้ว`;
  },
  // v1.9.0 ก่อนลบ: บอกว่ารูป / ไอเท็มใช้อยู่ที่ไหน (ส่งกลับเป็น event bag.usage)
  imageUsage(actor, p) {
    if (!can(actor, "images")) return err("คุณไม่มีสิทธิ์");
    const paths = (Array.isArray(p.paths) ? p.paths : []).filter((x) => imageInLib(x)).slice(0, 500);
    admin().sendToAdminUI(actor, "bag.usage", { for: "images", paths, lines: imageUses(paths) });
    return null;
  },
  imageDelete(actor, p) {
    if (!can(actor, "images")) return err("คุณไม่มีสิทธิ์");
    const paths = (Array.isArray(p.paths) ? p.paths : []).filter((x) => imageInLib(x)).slice(0, 500);
    if (!paths.length) return err("ยังไม่ได้เลือกรูป");
    const uiDir = path.join(RES_DIR, "ui"), fail = [];
    let n = 0;
    for (const rel of paths) {
      const file = path.resolve(uiDir, rel);
      if (!file.startsWith(path.resolve(IMG_ROOT) + path.sep)) { fail.push(rel); continue; }
      try { fs.unlinkSync(file); n++; delete imageNames[rel]; delete webSrc[rel]; } catch { fail.push(rel.split("/").pop()); }
    }
    save("images"); save("websrc"); scanImages();
    log("images", actor, null, { delete: n, files: paths.slice(0, 20) });
    try { admin().refreshMenus(); } catch { /* ไม่เป็นไร */ }
    return `ลบรูป ${n} รูปแล้ว${fail.length ? ` · ลบไม่ได้ ${fail.length} รูป: ${fail.slice(0, 3).join(", ")}` : ""}`;
  },
  itemUsage(actor, p) {
    if (!can(actor, "catalog")) return err("คุณไม่มีสิทธิ์");
    const ids = (Array.isArray(p.ids) ? p.ids : []).filter((x) => catalog[x]).slice(0, 500);
    admin().sendToAdminUI(actor, "bag.usage", { for: "items", ids, lines: itemUses(ids) });
    return null;
  },
  catalogDeleteMany(actor, p) {
    if (!can(actor, "catalog")) return err("คุณไม่มีสิทธิ์");
    const ids = (Array.isArray(p.ids) ? p.ids : []).filter((x) => catalog[x]).slice(0, 500);
    if (!ids.length) return err("ยังไม่ได้เลือกไอเท็ม");
    const gone = new Set(ids), before = ids.map((id) => ({ id, ...catalog[id] }));
    for (const id of ids) delete catalog[id];
    rememberGone(ids); save("settings");
    for (const shop of shopsData.list) { shop.stock = (shop.stock || []).filter((x) => !gone.has(x.itemId)); if (Array.isArray(shop.buy)) shop.buy = shop.buy.filter((x) => !gone.has(x.itemId)); }
    save("items"); save("shops");
    log("catalog", actor, null, { deleteMany: ids, before: before.slice(0, 20) });
    return `ลบไอเท็ม ${ids.length} ชิ้น (ของที่ผู้เล่นมีอยู่ยังอยู่ แต่ใช้ไม่ได้)`;
  },
  imageRename(actor, p) {
    if (!can(actor, "images")) return err("คุณไม่มีสิทธิ์");
    if (!imageInLib(p.path)) return err("ไม่พบรูปนี้");
    const name = String(p.name || "").trim().slice(0, 40);
    const before = imageNames[p.path] || "";
    if (name) imageNames[p.path] = name; else delete imageNames[p.path];
    save("images");
    scanImages();
    log("images", actor, null, { path: p.path, before, after: name });
    return `ตั้งชื่อรูปแล้ว: ${name || "(ลบชื่อเล่น)"}`;
  },

  // ---------------- ตั้งค่า ----------------
  settingsSave(actor, p) {
    if (!can(actor, "bagSettings")) return err("คุณไม่มีสิทธิ์");
    const before = JSON.parse(JSON.stringify(settings));
    const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
    settings.maxWeight = Math.trunc(num(p.maxWeight, 1, 100000, settings.maxWeight));
    settings.startMoney = Math.trunc(num(p.startMoney, 0, 1e9, settings.startMoney));
    settings.currency = String(p.currency || settings.currency).slice(0, 20);
    settings.giveRangeM = num(p.giveRangeM, 1, 100, settings.giveRangeM);
    settings.shopRangeM = num(p.shopRangeM, 1, 30, settings.shopRangeM);
    if (p.galleonName !== undefined) settings.galleonName = String(p.galleonName || settings.galleonName).slice(0, 20);
    if (p.moneyRangeM !== undefined) settings.moneyRangeM = num(p.moneyRangeM, 0.5, 20, settings.moneyRangeM);
    if (p.bagScale !== undefined) settings.bagScale = Math.trunc(num(p.bagScale, 30, 100, settings.bagScale));
    if (p.bagTone === "dark" || p.bagTone === "house") settings.bagTone = p.bagTone;
    if (p.look && typeof p.look === "object") { settings.look = p.look; settings.look = lookOf(); }
    settings.openAnim = p.openAnim !== false;
    const okKey = (v) => /^[a-z0-9]{1,10}$/.test(v);
    if (p.keys && typeof p.keys === "object") {
      for (const k of ["bag", "shop"]) { const v = String(p.keys[k] || "").trim().toLowerCase(); if (okKey(v)) settings.keys[k] = v; }
      if (Array.isArray(p.keys.hot)) {
        settings.keys.hot = settings.keys.hot.map((old, i) => { const v = String(p.keys.hot[i] || "").trim().toLowerCase(); return okKey(v) ? v : old; });
      }
    }
    save("settings");
    log("settings", actor, null, { resource: RES, before, after: settings });
    broadcastShops();
    return "บันทึกตั้งค่ากระเป๋าแล้ว";
  },
};

// ---------------------------------------------------------------------
// โหมดวางร้านในโลก (v1.3.0)
// ---------------------------------------------------------------------
const shopBuilds = new Map();   // player.id -> { mode, shopId, name, npc, rot, ghost, timer }
const ghostKey = (pl) => `${RES}-ghost-${pl.id}`;
function buildKeys() { try { return admin().buildKeys(); } catch { return { add: "num0", undo: "backspace", rotL: "num4", rotR: "num6" }; } }
function ghostSpot(player, b) {
  const at = posOf(player); if (!at) return null;
  const yaw = (at.yaw * Math.PI) / 180;
  return { x: at.x + Math.cos(yaw) * 200, y: at.y + Math.sin(yaw) * 200, z: at.z, yaw: at.yaw + b.rot, areaId: at.areaId };
}
function updateShopGhost(player, force) {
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
function startShopBuild(player, b) {
  stopShopBuild(player);
  shopBuilds.set(player.id, b);
  updateShopGhost(player, true);
  b.timer = setInterval(() => updateShopGhost(player, false), 400);
  send(player, "pkbag:build", { on: true, keys: buildKeys(), mode: b.mode, name: b.name, menuKey: (() => { try { return String(host().menuKey() || "home"); } catch { return "home"; } })() });   // v2.0.1 mode/name = แผงเล็กมุมขวาจอ
}
function stopShopBuild(player) {
  const b = shopBuilds.get(player.id); if (!b) return;
  clearInterval(b.timer);
  shopBuilds.delete(player.id);
  try { Character.destroy(ghostKey(player)); } catch { /* ไม่เป็นไร */ }
  send(player, "pkbag:build", { on: false });
}
// v1.9.0 ปุ่ม ← → ↑ ระหว่างไล่ดูในจอเกม → ส่งต่อให้หน้าเมนู
Events.onClient("pkbag:browseOp", (player, d) => {
  if (!browsing.has(player.id) || !d || !["prev", "next", "search"].includes(d.op)) return;
  try { admin().sendToAdminUI(player, "bag.browse", { op: d.op }); } catch { /* ไม่เป็นไร */ }
});
Events.onClient("pkbag:buildOp", (player, d) => {
  const b = shopBuilds.get(player.id); if (!b || !d) return;
  if (!can(player, "shopManage")) return stopShopBuild(player);
  if (d.op === "rotL" || d.op === "rotR") { b.rot += d.op === "rotL" ? -15 : 15; updateShopGhost(player, true); return; }
  if (d.op !== "add") return;
  const g = ghostSpot(player, b); if (!g) return;
  const at = { x: g.x, y: g.y, z: g.z, yaw: g.yaw, areaId: g.areaId };
  let text;
  if (b.mode === "move") {
    const shop = shopsData.list.find((x) => x.id === b.shopId);
    if (!shop) { stopShopBuild(player); return; }
    Object.assign(shop, at);
    save("shops");
    log("shop", player, null, { move: shop.name });
    text = `ย้ายร้าน ${shop.name} แล้ว`;
    stopShopBuild(player);
    spawnShop(shop);
  } else {
    const shop = { id: "s" + Date.now().toString(36), name: b.name, npc: b.npc, ...at, stock: [], signCfg: cleanSign({ text: b.name }) };
    shopsData.list.push(shop);
    save("shops");
    log("shop", player, null, { create: shop.name, npc: shop.npc });
    text = `สร้างร้าน ${shop.name} แล้ว`;
    stopShopBuild(player);
    spawnShop(shop);
  }
  broadcastShops();
  chat(player, text, true);
  try { admin().toast(player, text, true); admin().miniDone(player); admin().refreshMenus(); } catch { /* ไม่เป็นไร */ }
});

// ---------------------------------------------------------------------
// คำขอจากฝั่งผู้เล่น
// ---------------------------------------------------------------------
Events.onClient("pkbag:hello", (player) => { acct(player); pushBag(player); });
Events.onClient("pkbag:open", (player) => { openBags.add(player.id); openBag(player); });
Events.onClient("pkbag:closed", (player) => { openBags.delete(player.id); openShops.delete(player.id); });

// ใช้คำสั่งคลิกขวา { itemId, cmd: "i:use" } (ไม่ส่ง cmd = คำสั่งแรก)
Events.onClient("pkbag:use", (player, p) => { if (p && typeof p.itemId === "string") runCmd(player, p.itemId, typeof p.cmd === "string" ? p.cmd : ""); });
Events.onClient("pkbag:useHot", (player, p) => {
  const slot = Math.trunc(Number(p && p.slot));
  if (!(slot >= 0 && slot < HOT_SLOTS)) return;
  const a = acct(player);
  const id = a.hot[slot];
  if (!id || !a.items[id]) return msg(player, `ช่องลัด ${slot + 1} ว่าง`, false);
  runCmd(player, id, "");
});

Events.onClient("pkbag:drop", (player, p) => {
  if (!p) return;
  if (catalog[p.itemId] && catalog[p.itemId].noDrop) return msg(player, `${catalog[p.itemId].label} ทิ้งไม่ได้`, false);
  const a = acct(player);
  const n = Math.max(1, Math.trunc(Number(p.qty) || 1));
  if (!takeItem(a, p.itemId, n)) return msg(player, "จำนวนไม่พอ", false);
  const label = catalog[p.itemId]?.label || p.itemId;
  log("drop", player, null, { itemId: p.itemId, label, qty: n });
  msg(player, `ทิ้ง ${label} x${n}`);
  refreshBag(player);
});

Events.onClient("pkbag:give", (player, p) => {
  if (!p) return;
  if (catalog[p.itemId] && catalog[p.itemId].noGive) return msg(player, `${catalog[p.itemId].label} ให้คนอื่นไม่ได้`, false);
  const t = admin() && admin().bySid(p.sid);
  if (!t || !t.player) return msg(player, "ไม่พบผู้เล่น ID นี้", false);
  if (t.player.id === player.id) return msg(player, "ให้ตัวเองไม่ได้", false);
  if (dist(posOf(player), posOf(t.player)) > settings.moneyRangeM * 100) return msg(player, `ผู้รับต้องยืนใกล้ไม่เกิน ${settings.moneyRangeM} เมตร`, false);
  const a = acct(player), b = acct(t.player);
  const n = Math.max(1, Math.trunc(Number(p.qty) || 1));
  if ((a.items[p.itemId] || 0) < n) return msg(player, "จำนวนไม่พอ", false);
  const r = canAdd(b, p.itemId, n);
  if (!r.ok) { msg(t.player, `มีคนจะให้ของคุณ แต่${r.msg}`, false); return msg(player, `ให้ไม่ได้: ${t.name} ${r.full === "weight" ? "กระเป๋าเต็ม" : r.msg}`, false); }
  takeItem(a, p.itemId, n);
  addItem(b, p.itemId, n);
  const label = catalog[p.itemId]?.label || p.itemId;
  log("give", player, { sid: t.sid, name: t.name, accountId: t.accountId }, { itemId: p.itemId, label, qty: n });
  chat(player, `ให้ ${label} x${n} แก่ ${t.name}`);
  chat(t.player, `ได้รับ ${label} x${n} จาก ${sessionOf(player)?.name || "ผู้เล่น"}`);
  openBags.delete(player.id);
  send(player, "pkbag:close", {});
  refreshBag(t.player);
});

// v1.7.0: รายชื่อผู้เล่นที่ยืนใกล้ (ให้เงินและให้ของใช้ระยะเดียวกัน = moneyRangeM)
function nearbyPlayers(player, rangeM) {
  const me = posOf(player), out = [];
  for (const s of (admin() ? admin().online() : [])) {
    if (!s || !s.player || s.player.id === player.id) continue;   // v1.7.2: ไม่รวมตัวเอง
    const d = dist(me, posOf(s.player));
    if (d <= rangeM * 100) out.push({ sid: s.sid, name: s.name, distM: Math.round(d / 10) / 10 });
  }
  return out.sort((x, y) => x.distM - y.distM);
}
Events.onClient("pkbag:nearby", (player, p) => {
  const kind = p && p.kind === "item" ? "item" : "money";
  const rangeM = settings.moneyRangeM;
  send(player, "pkbag:nearby", { kind, rangeM, list: nearbyPlayers(player, rangeM) });
});
// v1.7.0: ให้เงินผู้เล่นที่ยืนใกล้ { cur: "s" ซิกเกิ้ล | "g" เกลเลียน, sid, amount }
Events.onClient("pkbag:giveMoney", (player, p) => {
  if (!p) return;
  const cur = p.cur === "g" ? "g" : "s";
  const field = cur === "g" ? "galleon" : "money";
  const name = cur === "g" ? settings.galleonName : settings.currency;
  const t = admin() && admin().bySid(p.sid);
  if (!t || !t.player) return msg(player, "ไม่พบผู้เล่น ID นี้", false);
  if (t.player.id === player.id) return msg(player, "ให้ตัวเองไม่ได้", false);
  if (dist(posOf(player), posOf(t.player)) > settings.moneyRangeM * 100) return msg(player, `ผู้รับต้องยืนใกล้ไม่เกิน ${settings.moneyRangeM} เมตร`, false);
  const n = Math.trunc(Number(p.amount) || 0);
  if (!(n >= 1 && n <= 1e9)) return msg(player, "ใส่จำนวนอย่างน้อย 1", false);
  const a = acct(player), b = acct(t.player);
  if ((a[field] || 0) < n) return msg(player, `${name}ไม่พอ มีอยู่ ${(a[field] || 0).toLocaleString()}`, false);
  a[field] -= n;
  b[field] = (b[field] || 0) + n;
  save("players");
  log("giveMoney", player, { sid: t.sid, name: t.name, accountId: t.accountId }, { currency: name, amount: n });
  chat(player, `ให้ ${n.toLocaleString()} ${name} แก่ ${t.name}`);
  chat(t.player, `ได้รับ ${n.toLocaleString()} ${name} จาก ${sessionOf(player)?.name || "ผู้เล่น"}`);
  msg(player, `ให้ ${n.toLocaleString()} ${name} แก่ ${t.name} แล้ว`);
  refreshBag(player);
  refreshBag(t.player);
});

// v1.7.3: ลากจัดเรียงไอเท็ม { itemId, to: เลขช่องในแท็บทั้งหมด } หรือ { itemId, swap: itemId } · { reset: true } = เรียงอัตโนมัติ
Events.onClient("pkbag:move", (player, p) => {
  const a = acct(player);
  if (!p) return;
  if (p.reset) { delete a.slots; save("players"); return refreshBag(player); }
  if (!lookOf().itemDrag || !a.items[p.itemId]) return;
  const slots = Array.isArray(a.slots) ? slotsOf(a) : autoOrder(a);
  const from = slots.indexOf(p.itemId);
  if (from < 0) return;
  let to = -1;
  if (p.swap && a.items[p.swap]) to = slots.indexOf(p.swap);
  else if (Number.isInteger(p.to) && p.to >= 0 && p.to < MAX_SLOTS) to = p.to;
  if (to < 0 || to === from) return refreshBag(player);
  while (slots.length <= to) slots.push(null);
  [slots[from], slots[to]] = [slots[to] ?? null, slots[from]];
  a.slots = slots;
  save("players");
  refreshBag(player);
});

Events.onClient("pkbag:fav", (player, p) => {
  const a = acct(player);
  if (!p || !a.items[p.itemId]) return;
  a.fav = a.fav.includes(p.itemId) ? a.fav.filter((x) => x !== p.itemId) : [...a.fav, p.itemId];
  save("players");
  refreshBag(player);
});
Events.onClient("pkbag:hot", (player, p) => {
  const a = acct(player);
  if (!p) return;
  const slot = Math.trunc(Number(p.slot));
  a.hot = a.hot.map((x) => (x === p.itemId ? null : x));     // ไอเท็มหนึ่งอยู่ได้ช่องเดียว
  if (slot >= 0 && slot < HOT_SLOTS && a.items[p.itemId]) a.hot[slot] = p.itemId;
  save("players");
  refreshBag(player);
});

// ร้านค้า
Events.onClient("pkbag:shop", (player, p) => {
  const shop = p && shopsData.list.find((x) => x.id === p.id);
  if (!shop) return;
  if (dist(posOf(player), shop) > settings.shopRangeM * 100) return msg(player, "อยู่ไกลร้านเกินไป", false);
  openShops.set(player.id, shop.id);
  send(player, "pkbag:ui", { view: "shop", data: shopView(shop, player) });
});
Events.onClient("pkbag:buy", (player, p) => {
  if (!p) return;
  const shop = shopsData.list.find((x) => x.id === p.shopId);
  if (!shop || dist(posOf(player), shop) > settings.shopRangeM * 100) return msg(player, "ต้องอยู่ที่ร้านถึงจะซื้อได้", false);
  const line = (shop.stock || []).find((x) => x.itemId === p.itemId);
  if (!line || !catalog[line.itemId]) return msg(player, "ร้านนี้ไม่มีสินค้านี้", false);
  const qty = Math.max(1, Math.min(999, Math.trunc(Number(p.qty) || 1)));
  if (line.limited && line.qty < qty) return send(player, "pkbag:alert", { title: "สินค้าไม่พอ", text: line.qty > 0 ? `ร้านเหลือแค่ ${line.qty} ชิ้น` : "สินค้าหมดแล้ว" });
  const a = acct(player);
  const cost = line.price * qty;
  if (a.money < cost) return send(player, "pkbag:alert", { title: `${settings.currency}ไม่พอ`, text: `ต้องใช้ ${cost} ${settings.currency} (มีอยู่ ${a.money})` });
  const label = catalog[line.itemId].label;
  const r = canAdd(a, line.itemId, qty);
  if (!r.ok) return send(player, "pkbag:alert", { title: r.full === "weight" ? "⚠ กระเป๋าเต็ม" : "⚠ ถือเพิ่มไม่ได้", text: `ซื้อ${label} x${qty} ไม่ได้ ${r.full === "weight" ? `ถือได้อีกแค่ ${r.room} ชิ้น (${weightOf(a)} / ${settings.maxWeight})` : r.msg}` });
  addItem(a, line.itemId, qty);
  a.money -= cost;
  if (line.limited) line.qty -= qty;
  save("players"); save("shops");
  log("buy", player, null, { shop: shop.name, itemId: line.itemId, label, qty, cost });
  msg(player, `ซื้อ${label} x${qty} (-${cost} ${settings.currency})`);
  refreshBag(player);
});
// v1.6.0 ขายของให้ร้าน (ร้านรับซื้อ)
Events.onClient("pkbag:sell", (player, p) => {
  if (!p) return;
  const shop = shopsData.list.find((x) => x.id === p.shopId);
  if (!shop) { console.warn(`[${RES}] sell: shop ${p.shopId} not found (${player.nickname})`); return msg(player, "ไม่พบร้านนี้", false); }
  if (dist(posOf(player), shop) > settings.shopRangeM * 100) return msg(player, "ต้องอยู่ที่ร้านถึงจะขายได้", false);
  const line = (shop.buy || []).find((x) => x.itemId === p.itemId);
  if (!line || !catalog[line.itemId]) return msg(player, "ร้านนี้ไม่รับซื้อของชิ้นนี้", false);
  const a = acct(player), label = catalog[line.itemId].label, have = a.items[line.itemId] || 0;
  if (have <= 0) return send(player, "pkbag:alert", { title: "ไม่มีของ", text: `ไม่มี${label}ในกระเป๋า` });
  const book = soldBook(a), key = `${shop.id}:${line.itemId}`;
  const left = line.dayLimit ? Math.max(0, line.dayLimit - (book.n[key] || 0)) : Infinity;
  if (left <= 0) return send(player, "pkbag:alert", { title: "ขายครบแล้ววันนี้", text: `ร้านนี้รับซื้อ${label}วันละ ${line.dayLimit} ชิ้นต่อคน พรุ่งนี้มาใหม่นะ` });
  const want = p.qty === "all" ? have : Math.max(1, Math.min(9999, Math.trunc(Number(p.qty) || 1)));
  if (want > have) return send(player, "pkbag:alert", { title: "ของไม่พอ", text: `มี${label}อยู่แค่ ${have} ชิ้น` });
  const qty = Math.min(want, left);
  if (!takeItem(a, line.itemId, qty)) { console.error(`[${RES}] sell: takeItem failed ${line.itemId} x${qty} (${player.nickname})`); return msg(player, "ขายไม่ได้", false); }
  const gain = line.price * qty;
  a.money = (a.money || 0) + gain;
  if (line.dayLimit) book.n[key] = (book.n[key] || 0) + qty;
  save("players");
  log("sell", player, null, { shop: shop.name, itemId: line.itemId, label, qty, gain });
  msg(player, `ขาย${label} x${qty} (+${gain} ${settings.currency})${qty < want ? ` · ขายได้แค่ ${qty} ชิ้น (ครบจำนวนต่อวัน)` : ""}`);
  refreshBag(player);
});


// ---------------------------------------------------------------------
// API ให้ resource อื่นใช้: Exports.get("Portkey_Bag", "api")  (v1.2.0)
// ---------------------------------------------------------------------
const bagApi = {
  version: VERSION,
  /** ไอเท็มทั้งหมด [{ id, label, icon, image, category }] */
  items() { return Object.entries(catalog).map(([id, it]) => ({ id, label: it.label, icon: it.icon || "📦", image: it.image || "", category: it.category })); },
  itemLabel(id) { return catalog[id] ? catalog[id].label : id; },
  count(player, id) { return acct(player).items[id] || 0; },
  /** หักไอเท็ม คืน true ถ้าสำเร็จ */
  take(player, id, n = 1) { const ok = takeItem(acct(player), id, Math.max(1, Math.trunc(n))); if (ok) refreshBag(player); return ok; },
  /** ใส่ไอเท็ม คืน { ok, msg, room } */
  give(player, id, n = 1) { const r = addItem(acct(player), id, Math.max(1, Math.trunc(n))); if (r.ok) refreshBag(player); return r; },
  canAdd(player, id, n = 1) { return canAdd(acct(player), id, Math.max(1, Math.trunc(n))); },
  /** ใส่หลายอย่างพร้อมกัน (ทั้งหมดหรือไม่ใส่เลย): [{ itemId, qty }] -> { ok, msg } */
  giveMany(player, list) {
    const a = acct(player);
    const want = {};
    for (const x of list || []) if (catalog[x.itemId] && x.qty > 0) want[x.itemId] = (want[x.itemId] || 0) + Math.trunc(x.qty);
    const ids = Object.keys(want);
    let w = 0;
    for (const id of ids) {
      const max = Math.max(1, Number(catalog[id].maxStack) || 10);
      if ((a.items[id] || 0) + want[id] > max) return { ok: false, msg: `${catalog[id].label} ถือได้สูงสุด ${max}` };
      w += want[id] * itemWeight(id);
    }
    if (w > 0 && w > settings.maxWeight - weightOf(a)) return { ok: false, msg: `กระเป๋าเต็ม (${weightOf(a)} / ${settings.maxWeight})` };
    for (const id of ids) a.items[id] = (a.items[id] || 0) + want[id];
    save("players");
    refreshBag(player);
    return { ok: true };
  },
  refreshBag(player) { refreshBag(player); },
  closeBag(player) { openBags.delete(player.id); send(player, "pkbag:close", {}); },
  /** รูปในคลังรูป [{ path, cat, file, name }] และพาธเต็มสำหรับหน้าเว็บ */
  images() { return imageList; },
  imageBase: `/${RES}/ui/`,
  library() { return library; },
  /** v1.7.5 ค่าการถือของชิ้นนี้ในคลัง { hand, scale, ox, oy, rp, ry } และถือตามค่านั้น (override ทับได้) */
  holdOf(path) { return holdOf(path); },
  /** v1.9.0 ท่าตอนถือของชิ้นนี้ (ของชิ้นนั้น หรือท่าถือเริ่มต้น) · "" = ไม่มี */
  poseOf(path) { return poseOf(path); },
  equip(player, prop, override) { equipWith(player, prop, { ...holdOf(prop), ...(override || {}) }); },
  /** เพิ่มผลแบบใหม่ให้ตัวแก้คำสั่งคลิกขวา */
  registerEffect(def) { if (def && def.type && !["anim", "heal", "give", "money", "msg", "warp"].includes(def.type)) { customEffects.set(def.type, def); try { admin() && admin().refreshMenus(); } catch { /* ไม่เป็นไร */ } } },
  unregisterEffect(type) { customEffects.delete(type); },
  /** เพิ่มเมนูคลิกขวาที่ขึ้นตามสถานะ: { list(player, itemId) -> [{ key, name }], run(player, itemId, key) } */
  // ---------------- v1.3.1 ให้ resource อื่นสร้างไอเท็ม / ใช้เงิน ----------------
  /** สร้างหรืออัปเดตไอเท็ม: registerItem("pet_food", { label, icon, category, weight, maxStack, desc, noGive, noDrop, managedBy }) */
  registerItem(id, def) {
    id = String(id || ""); if (!/^[a-z0-9_]{2,40}$/.test(id) || !def || !def.label) return false;
    const old = catalog[id] || {};
    catalog[id] = { ...old, label: String(def.label).slice(0, 40), icon: def.icon || old.icon || "📦", image: def.image || old.image || "",
      category: catById(def.category) ? def.category : old.category || "other", weight: Math.max(0, Number(def.weight ?? old.weight ?? 1)),
      maxStack: Math.max(1, Math.trunc(Number(def.maxStack ?? old.maxStack ?? 10))), desc: String(def.desc ?? old.desc ?? "").slice(0, 200),
      cmds: Array.isArray(old.cmds) ? old.cmds : [], noGive: !!def.noGive, noDrop: !!def.noDrop, managedBy: String(def.managedBy || old.managedBy || "") };
    save("items");
    return true;
  },
  /** สร้างหมวดถ้ายังไม่มี (ใส่ก่อน "อื่น ๆ"): ensureCategory({ id, label, icon }) */
  ensureCategory(c) {
    if (!c || !/^[a-z0-9_]{2,30}$/.test(String(c.id || ""))) return false;
    if (settings.categories.some((x) => x.id === c.id)) return true;
    const i = settings.categories.findIndex((x) => x.id === "other");
    settings.categories.splice(i < 0 ? settings.categories.length : i, 0, { id: c.id, label: String(c.label || c.id).slice(0, 24), icon: c.icon || "📁", cmds: [] });
    save("settings");
    return true;
  },
  /** เพิ่ม (+) / หัก (-) เงิน: คืน { ok, balance, msg } · หักไม่พอ = ไม่หักเลย */
  addMoney(player, amount, reason) {
    const a = acct(player), n = Math.trunc(Number(amount) || 0);
    if (n < 0 && a.money < -n) return { ok: false, balance: a.money, msg: `${settings.currency}ไม่พอ ต้องใช้ ${-n} (มีอยู่ ${a.money})` };
    const before = a.money; a.money = Math.max(0, a.money + n); save("players");
    if (n) log("money", player, null, { amount: n, before, after: a.money, reason: String(reason || "api") });
    refreshBag(player);
    return { ok: true, balance: a.money };
  },
  /** ข้อความแจ้งในหน้าต่างกระเป๋า / บนจอ */
  msg(player, text, ok = true) { msg(player, text, ok); },
  registerItemMenu(id, m) { if (id && m) itemMenus.set(id, m); },
  unregisterItemMenu(id) { itemMenus.delete(id); },
  // ---- v1.4.0 ให้ resource อื่นสร้าง/แก้ไอเท็มเอง (เช่น ฟาร์มสร้างเมล็ดและผลผลิตให้อัตโนมัติ) ----
  /** สร้างไอเท็มถ้ายังไม่มี: def = { label, image?, icon?, desc?, category?, maxStack?, weight? } คืน true ถ้ามีอยู่แล้วหรือสร้างได้ */
  ensureItem(id, def) {
    id = String(id || "").trim().toLowerCase();
    if (!ID_RX.test(id)) return false;
    if (catalog[id]) return true;
    const d = def || {};
    catalog[id] = { label: String(d.label || id).trim().slice(0, 40) || id, icon: String(d.icon || "📦").slice(0, 8), image: String(d.image || "").slice(0, 300), desc: String(d.desc || "").slice(0, 400),
      category: catById(d.category) ? d.category : "other", weight: Math.max(0, Math.min(1000, Number(d.weight ?? 1) || 0)), maxStack: clampInt(d.maxStack, 1, 9999, 10), cmds: [] };
    save("items");
    log("catalog", null, null, { create: id, label: catalog[id].label, by: "api" });
    return true;
  },
  /** แก้ชื่อ/รูปไอเท็ม: { label?, image?, icon? } */
  setItem(id, p) {
    const it = catalog[id]; if (!it || !p) return false;
    if (p.label !== undefined) it.label = String(p.label).trim().slice(0, 40) || it.label;
    if (p.image !== undefined) it.image = String(p.image || "").slice(0, 300);
    if (p.icon !== undefined) it.icon = String(p.icon).slice(0, 8);
    save("items");
    return true;
  },
  /** เงินของผู้เล่น */
  money(player) { return acct(player).money || 0; },
  currency() { return settings.currency; },
  /** v1.7.0 เกลเลียนของผู้เล่น / ชื่อเงินสกุลที่ 2 */
  galleon(player) { return acct(player).galleon || 0; },
  galleonName() { return settings.galleonName; },
  /** v1.7.0 เพิ่ม/หักเกลเลียน (ติดลบ = หัก) คืน false ถ้าไม่พอ */
  addGalleon(player, n) {
    n = Math.trunc(Number(n) || 0);
    const a = acct(player);
    if ((a.galleon || 0) + n < 0) return false;
    a.galleon = (a.galleon || 0) + n; save("players"); refreshBag(player);
    return true;
  },
  /** หักเงิน คืน true ถ้าสำเร็จ */
  takeMoney(player, n) {
    n = Math.max(0, Math.trunc(Number(n) || 0));
    const a = acct(player);
    if (n > (a.money || 0)) return false;
    a.money -= n; save("players"); refreshBag(player);
    return true;
  },
  /** ร้านค้าทั้งหมด [{ id, name, stock: [{ itemId, price, limited, qty }], buy: [{ itemId, price }] }] (v1.4.1 · buy v1.6.0) */
  shops() { return shopsData.list.map((x) => ({ id: x.id, name: x.name, stock: (x.stock || []).map((y) => ({ ...y })), buy: (x.buy || []).map((y) => ({ ...y })) })); },
  /** v1.6.0 ตั้งราคารับซื้อ / เอาออก (price = null) ไอเท็มหนึ่งในร้าน · คืน true ถ้าสำเร็จ */
  setShopBuyItem(shopId, itemId, price, actorName) {
    const shop = shopsData.list.find((x) => x.id === shopId);
    if (!shop || !catalog[itemId]) return false;
    const before = (shop.buy || []).map((y) => ({ ...y }));
    let list = before.map((y) => ({ ...y }));
    if (price === null || price === undefined) list = list.filter((x) => x.itemId !== itemId);
    else {
      const line = list.find((x) => x.itemId === itemId);
      if (line) line.price = price; else list.push({ itemId, price, dayLimit: 0 });
    }
    shop.buy = cleanBuyList(list);
    save("shops");
    for (const pl of onlinePlayers()) if (openShops.get(pl.id) === shop.id) refreshBag(pl);
    log("shop", null, null, { edit: shop.name, by: String(actorName || "api"), before: { buy: before }, after: { buy: shop.buy } });
    return true;
  },
  /** วางขาย / แก้ราคา / เอาออก ไอเท็มหนึ่งในร้าน · price = null เอาออก (v1.4.1) */
  setShopItem(shopId, itemId, price, actorName) {
    const shop = shopsData.list.find((x) => x.id === shopId);
    if (!shop || !catalog[itemId]) return false;
    shop.stock = shop.stock || [];
    const before = shop.stock.map((y) => ({ ...y }));
    const line = shop.stock.find((x) => x.itemId === itemId);
    if (price === null || price === undefined) shop.stock = shop.stock.filter((x) => x.itemId !== itemId);
    else if (line) line.price = Math.max(0, Math.trunc(Number(price) || 0));
    else shop.stock.push({ itemId, price: Math.max(0, Math.trunc(Number(price) || 0)), limited: false, qty: 0 });
    save("shops");
    broadcastShops();
    log("shop", null, null, { edit: shop.name, by: String(actorName || "api"), before: { stock: before }, after: { stock: shop.stock } });
    return true;
  },
};
Exports.register("api", bagApi);

// ---------------------------------------------------------------------
// ลงทะเบียนกับเมนู ADMIN (sixski-admin)
// ---------------------------------------------------------------------
function registerWithAdmin() {
  const api = admin();
  if (!api) { if (!registerWithAdmin.warned) console.warn(`[${RES}] ${HOST} v1.9.1+ not found: admin page off (bag / shops still work)`); registerWithAdmin.warned = true; return false; }
  registerWithAdmin.warned = false;
  api.registerPerms(BAG_PERMS);
  api.registerExtension({
    id: "bag", resource: RES,
    state: extState,
    act(player, type, data) {
      const fn = extActions[type];
      if (!fn) return null;
      return fn(player, data || {});
    },
  });
  return true;
}

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
if (migratedCmds) { save("items"); console.log(`[${RES}] converted ${migratedCmds} items to right-click commands`); }
save("settings");
let started = false;
function startUp() {
  if (started) return;
  started = true;
  buildNpcList();
  scanImages();
  loadGameList("anims");
  loadGameList("props");
  if (!registerWithAdmin()) { let n = 0; const t = setInterval(() => { if (registerWithAdmin() || ++n > 30) clearInterval(t); }, 2000); }
  shopsData.list.forEach(spawnShop);
  for (const p of onlinePlayers()) pushBag(p);
  console.log(`[${RES}] v${VERSION} ready: ${Object.keys(catalog).length} items, ${settings.categories.length} categories, ${shopsData.list.length} shops, library ${library.anims.length} anims / ${library.props.length} props (game list ${game.anims.length} / ${game.props.length}) (data: ${DATA_DIR})`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  // ถ้า sixski-admin ถูกรีสตาร์ท ให้ลงทะเบียนหน้ากระเป๋าใหม่
  if (name === HOST && started) { hostApi = null; setTimeout(registerWithAdmin, 500); }
});
setTimeout(startUp, 1500);

Events.on("playerDisconnect", (player) => {
  openBags.delete(player.id); openShops.delete(player.id); browsing.delete(player.id);
  const b = shopBuilds.get(player.id); if (b) { clearInterval(b.timer); shopBuilds.delete(player.id); try { Character.destroy(ghostKey(player)); } catch { /* ไม่เป็นไร */ } }
});
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  flushAll();
  try { admin() && admin().unregisterExtension("bag"); } catch { /* ไม่เป็นไร */ }
  started = false;
});
