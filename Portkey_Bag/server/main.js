// =====================================================================
// Portkey_Bag (ฝั่งเซิร์ฟเวอร์)
// กระเป๋า / เงิน / ไอเท็ม / คลังรูป (ร้านค้า NPC ย้ายไป Portkey_Shop ตั้งแต่ v2.1.0)
// v1.1.0: คำสั่งคลิกขวา (action builder) / หมวดหมู่ / คลังท่าทางและของในมือ
// v2.0.0: ย้ายกระเป๋า v1.9.1 จาก PortkeyProj มาใช้กับเมนู ADMIN ของ sixski-admin (v1.9.1+) หน้า 🎒 กระเป๋า · ไม่ต้องมี Portkey_Admin
// v2.1.0: แยกร้านค้าไป Portkey_Shop · น้ำหนักต่อชิ้นเป็นเลขเต็ม (ค่าเริ่มต้น 1) · ช่องในกระเป๋าโชว์ จำนวน/สแตค
// v2.2.0: ผลคำสั่งคลิกขวา กิน / ดื่ม (หลอดอาหาร / น้ำ ของ rp-needs) · มานา (sixski-hud) · ▶ ลองทั้งคำสั่ง = แผงหดที่ตั้งค่าท่า / ของในมือได้
// v2.7.0: ไอเท็มเฉพาะชิ้น (ช่องละชิ้น ชื่อของตัวเอง) จาก resource อื่น เช่น จดหมายของ Portkey_Letter · registerVirtualItems()
// เซิร์ฟเวอร์เป็นคนตัดสินทุกอย่าง ฝั่งผู้เล่นแค่แสดงผลและส่งคำขอมา
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Bag";
const VERSION = "2.39.0";

// ---------------------------------------------------------------------
// เชื่อมกับเมนู ADMIN ของ sixski-admin (v1.4.0)
// admin() คืนตัวแปลงที่มีคำสั่งชุดเดียวกับ Portkey_Admin เดิม โค้ดส่วนอื่นจึงไม่ต้องเปลี่ยน
// ---------------------------------------------------------------------
const HOST = "sixski-admin";
const PAGE_ID = "bag", BOX_PAGE = "adminbox", NEW_PAGE = "newplayer", GIVE_PAGE = "give";   // v2.33.0 หน้า ไอเท็มผู้เล่นใหม่
let hostApi = null;
function host() {
  if (!hostApi) { try { hostApi = Exports.get(HOST, "api"); } catch { hostApi = null; } }
  return hostApi && typeof hostApi.registerPage === "function" ? hostApi : null;
}
const allOnline = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const sidOfP = (p) => { try { return host() ? Number(host().sidOf(p)) : p.id; } catch { return p.id; } };
const BAG_DEFAULT_BUILD_KEYS = { add: "num0", undo: "backspace", rotL: "num4", rotR: "num6" };
let pageDef = null;
// v2.5.2 ผู้เล่นคนเดียวกันอาจเป็นคนละตัวแปร (findPlayer / getAll คืนตัวใหม่) -> เทียบด้วย id ไม่ใช่ ===
const samePlayer = (a, b) => !!(a && b && (a === b || (a.id != null && a.id === b.id)));
const adapter = {
  session: (p) => (p ? { name: String(p.nickname || ""), accountId: String(p.accountId || p.nickname || ""), sid: sidOfP(p) } : null),
  can: (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } },
  log: (type, actor, target, detail) => { try { host() && host().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } },
  say: (p, text, ok = true) => { try { host() && host().notify(p, text, ok, RES); } catch { /* ไม่เป็นไร */ } },
  toast: (p, text, ok = true) => { try { host() && host().notify(p, text, ok, RES); } catch { /* ไม่เป็นไร */ } },
  online: () => allOnline().map((player) => ({ player, sid: sidOfP(player), name: String(player.nickname || "") })),
  warpNames: () => [],
  warpTo: () => "จุดวาร์ปของ Portkey_Admin ไม่มีแล้ว",
  bySid(sid) { const p = host() && host().findPlayer(sid); return p ? { player: p, sid: sidOfP(p), name: String(p.nickname || ""), accountId: String(p.accountId || p.nickname || "") } : null; },
  // ยศเท่ากันให้ของ / เงิน / ดูกระเป๋ากันได้ (sixski-admin 1.38.0) · รุ่นเก่า = ต้องยศสูงกว่า
  outranks(actor, accountId) {
    const t = allOnline().find((x) => String(x.accountId || x.nickname || "") === String(accountId));
    if (!t || samePlayer(t, actor)) return true;
    try { const h = host(); return !!(typeof h.notAbove === "function" ? h.notAbove(actor, t) : h.outranks(actor, t)); } catch { return false; }
  },
  sendToAdminUI: (p, event, data) => { try { host() && host().pageEvent(p, PAGE_ID, event, data); } catch { /* ไม่เป็นไร */ } },
  buildKeys: () => ({ ...BAG_DEFAULT_BUILD_KEYS }),
  miniDone: (p) => { try { host() && host().release(p, PAGE_ID); } catch { /* ไม่เป็นไร */ } },
  refreshMenus: () => { try { host() && host().refreshPage(PAGE_ID); host().refreshPage(NEW_PAGE); host().refreshPage(BOX_PAGE); host().refreshPage(GIVE_PAGE); } catch { /* ไม่เป็นไร */ } },
  registerPerms(list) { try { host().registerPerms(RES, (list || []).map(([k, l]) => [k, l]), "กระเป๋า"); } catch (e) { console.warn(`[${RES}] perms: ${e.message}`); } },
  registerExtension(def) {
    pageDef = def;
    const perms = (p) => Object.fromEntries(BAG_PERMS.map(([k]) => [k, adapter.can(p, k)]));
    const done = host().registerPage({
      id: PAGE_ID, name: "กระเป๋า", resource: RES,
      script: `/${RES}/ui/sixski-bridge.js?v=${VERSION}`, style: `/${RES}/ui/sixski-bridge.css?v=${VERSION}`,
      // v2.32.0 หน้าจัดชุดเอฟเฟกต์อยู่ในหน้านี้: คนที่มีแค่สิทธิ์ชุดเอฟเฟกต์ก็เปิดได้ (เห็นเฉพาะชุดกับคลังเสียง/เอฟเฟกต์)
      show: (p) => BAG_PERMS.some(([k]) => adapter.can(p, k)) || fxCanEdit(p),
      state: (p) => ({ ext: def.state(p), perms: perms(p), me: adapter.session(p), players: allOnline().map((x) => ({ sid: sidOfP(x), name: charOf(x, String(x.nickname || "")), sub: subOf(x), self: x === p })).sort((a, b) => a.sid - b.sid), buildKeys: adapter.buildKeys(), menuKey: host().menuKey() }),
      act(p, type, data) {
        return def.act(p, type, data);
      },
    });
    host().registerPage({
      id: NEW_PAGE, name: "ไอเท็มผู้เล่นใหม่", resource: RES,
      script: `/${RES}/ui/newplayer.js?v=${VERSION}`, style: `/${RES}/ui/newplayer.css?v=${VERSION}`,
      show: (p) => adapter.can(p, "bagSettings"), state: newPlayerState,
      act: (p, type, data) => (type === "save" ? newPlayerSave(p, data || {}) : null),
    });
    host().registerPage({
      id: BOX_PAGE, name: "กล่องแอดมิน", resource: RES,
      script: `/${RES}/ui/adminbox.js?v=${VERSION}`, style: `/${RES}/ui/adminbox.css?v=${VERSION}`,
      show: (p) => adapter.can(p, "boxLog"), state: boxPage,
      act: (p, type, data) => (type === "burn" ? boxBurn(p, data || {}) : null),
    });
    host().registerPage({   // v2.35.0 แพ็กเกจ · แจกทั้งเซิร์ฟ · โค้ด (server/gifts.js)
      id: GIVE_PAGE, name: "แจกของ", resource: RES,
      script: `/${RES}/ui/give.js?v=${VERSION}`, style: `/${RES}/ui/give.css?v=${VERSION}`,
      show: (p) => adapter.can(p, "items"), state: (p) => gifts.state(p), act: (p, type, data) => gifts.act(p, type, data),
    });
    return done;
  },
  unregisterExtension: () => { try { host() && host().unregisterPage(PAGE_ID); host().unregisterPage(NEW_PAGE); host().unregisterPage(BOX_PAGE); host().unregisterPage(GIVE_PAGE); } catch { /* ไม่เป็นไร */ } },
};
const fxCanEdit = (p) => { try { const e = Exports.get("Portkey_Effects", "api"); return !!(e && typeof e.canEdit === "function" && e.canEdit(p)); } catch { return false; } };
function admin() { return host() ? adapter : null; }
const adminBagView = (t) => ({ ...bagView(t.player), name: charOf(t.player, t.name), sub: subOf(t.player) });
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = host(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = host(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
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
  maxWeight: 200, startMoney: 500, currency: "ซิกเกิ้ล", giveRangeM: 3,
  // v1.7.0: เงินสกุลที่ 2 (เกลเลียน) / ระยะให้เงิน / ขนาดหน้ากระเป๋า (% ของจอสูง 1080)
  galleonName: "เกลเลียน", moneyRangeM: 1, bagScale: 60, bagTone: "dark",
  keys: { bag: "f5", hot: ["ctrl+1", "ctrl+2", "ctrl+3", "ctrl+4", "ctrl+5"] }, // v2.6.1 เดิม numpad1-5
  openAnim: true,
  // v2.6.0 กดช่องลัดแล้วรอกี่วินาทีก่อนกดช่องลัดได้อีก (ทุกช่องรวมกัน · 0 = ไม่รอ) · HUD ของ sixski-hud แสดงวงนับถอยหลัง
  hotCd: 3,
  // v2.21.0 ของที่ผู้เล่นใหม่ได้รับพร้อมเงินเริ่มต้น (ครั้งเดียวตอนกระเป๋าถูกสร้าง · ไม่ย้อนหลังให้คนเก่า)
  starter: { items: [] },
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
if (!Array.isArray(settings.keys.hot) || settings.keys.hot.length !== HOT_SLOTS) settings.keys.hot = [...SETTINGS_DEFAULT.keys.hot];
// v2.6.1 ปุ่มช่องลัดเริ่มต้นเปลี่ยนเป็น Ctrl+1-5 · เซิร์ฟที่ยังใช้ค่าเริ่มต้นเดิม (numpad1-5) เปลี่ยนให้ครั้งเดียว · ที่แอดมินตั้งเองไม่แตะ
if (!settings.hotKeysV261) {
  if (settings.keys.hot.join(",") === "numpad1,numpad2,numpad3,numpad4,numpad5") { settings.keys.hot = [...SETTINGS_DEFAULT.keys.hot]; console.log(`[${RES}] hotbar keys changed to Ctrl+1..5 (was the old default numpad1..5)`); }
  settings.hotKeysV261 = true;
  save("settings");
}
// v2.16.0 ทิศมือ/กลางของที่จำจากวิธีเก่า (คลิกกลางของเอง) อาจผิด: ล้างครั้งเดียว ให้หาใหม่ด้วยลูกบอล (ค่าการถือในคลังไม่แตะ)
if (!settings.handAxesV2160) {
  delete settings.handAxes; delete settings.holdMids;
  settings.handAxesV2160 = true; delete settings.handAxesV2151;
  save("settings");
}

const catalog = store("items", {});
// v2.6.2 กันโกง: ทุกคำสั่งจากเครื่องผู้เล่น (pkbag:*) ผ่านด่านนี้ก่อน
// - itemId ต้องเป็นข้อความธรรมดา ไม่ใช่ชื่อพิเศษของ JavaScript (__proto__ constructor ...) ที่ทำให้ข้อมูลกระเป๋าเสีย
// - จำกัดความถี่ต่อคำสั่ง · เกิน / ส่งค่าแปลก = แจ้งระบบเฝ้าระวังของ sixski-admin (1.10.0+) · ไม่มี = เขียน console
const ownKey = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const BAD_KEYS = new Set(Object.getOwnPropertyNames(Object.prototype).concat(["prototype"]));
const okItemId = (id) => typeof id === "string" && id.length > 0 && id.length <= 80 && !BAD_KEYS.has(id);
const guardApi = () => { try { const g = Exports.get("sixski-admin", "api"); return g && typeof g.report === "function" ? g : null; } catch { return null; } };
function watch(player, what, pts, detail) {
  const g = guardApi();
  try { if (g) return g.report(player, what, { res: RES, pts, detail }); } catch (e) { console.error(`[${RES}] watch report failed: ${e && e.message}`); }
  console.error(`[${RES}] WATCH ${(() => { try { return player.nickname; } catch { return "?"; } })()}: ${what}${detail ? ` (${detail})` : ""}`);
}
const RATE = { "pkbag:give": [10, 10000], "pkbag:giveMoney": [10, 10000], "pkbag:drop": [20, 10000], "pkbag:use": [15, 5000], "pkbag:useHot": [15, 5000] };
const rateSeen = new Map();
function rateOk(player, name) {
  const [max, ms] = RATE[name] || [60, 5000];
  const g = guardApi();
  try { if (g && typeof g.rate === "function") return g.rate(player, name, max, ms, { res: RES }); } catch (e) { console.error(`[${RES}] rate failed: ${e && e.message}`); }
  const k = `${player.id}|${name}`, t = Date.now(), a = (rateSeen.get(k) || []).filter((x) => x > t - ms); a.push(t); rateSeen.set(k, a);
  if (a.length === max + 1) watch(player, `ส่ง "${name}" ถี่ผิดปกติ`, 1);
  return a.length <= max;
}
function onClient(name, fn) {
  Events.onClient(name, (player, p, ...rest) => {
    try {
      if (!rateOk(player, name)) return;
      if (p && typeof p === "object" && ownKey(p, "itemId") && !okItemId(p.itemId)) {
        return watch(player, `ส่งรหัสไอเท็มผิดรูปแบบมาที่ "${name}"`, 3, JSON.stringify(p.itemId).slice(0, 60));
      }
    } catch (e) { console.error(`[${RES}] guard ${name} failed: ${e && e.message}`); }
    return fn(player, p, ...rest);
  });
}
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
const imageNames = store("images", {});
const webSrc = store("websrc", {});   // v1.8.0 รูปในคลังที่มาจากเว็บ: "img/items/web_…" -> "icons/…"
const library = store("library", { anims: [], props: [] });   // คลังท่าทาง / ของในมือของเซิร์ฟ
if (!Array.isArray(library.anims)) library.anims = [];
if (!Array.isArray(library.props)) library.props = [];

// หมวดหมู่: ต้องมี "other" เสมอ และทุกหมวดมีรายการคำสั่ง
if (!Array.isArray(settings.categories)) settings.categories = [];
if (!settings.categories.some((c) => c.id === "other")) settings.categories.push({ id: "other", label: "อื่น ๆ", icon: "📦" });
for (const c of settings.categories) if (!Array.isArray(c.cmds)) c.cmds = [];

// v2.1.0 น้ำหนักต่อชิ้นเป็นเลขเต็มเสมอ: ทศนิยม (0.1 0.2 …) = 1 · 0 = ไม่นับน้ำหนัก · ไม่ใส่ = 1
function intWeight(v) {
  const n = Number(v ?? 1);
  if (!Number.isFinite(n)) return 1;
  if (n <= 0) return 0;
  return Math.min(1000, Math.max(1, Math.round(n)));
}
// เติมช่องใหม่ให้สินค้าเดิม
let migratedCmds = 0, fixedWeights = 0;
for (const [id, it] of Object.entries(catalog)) {
  if (it.weight !== intWeight(it.weight)) { it.weight = intWeight(it.weight); fixedWeights++; }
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
// v2.13.0 ป้ายแจ้งเตือนกลาง: ev = gain | gift | taken · text = ใช้เมื่อเซิร์ฟไม่มีแจ้งเตือนกลาง
function noteTo(player, ev, d, text, ok = true) { send(player, "pkbag:note", { ev, d, text, ok }); }
const itemNote = (id, qty) => ({ items: [{ label: catalog[id]?.label || id, qty, img: imgUrl(catalog[id]?.image) }] });
const moneyNote = (name, qty) => ({ items: [{ label: name, qty, money: true }] });
function chat(player, text, ok = true) { try { admin().say(player, text, ok); } catch { /* ไม่เป็นไร */ } }
// v2.38.1 คำตอบของคำสั่ง: ขึ้นในแชทให้ก๊อบได้ (chat() ข้างบน = แจ้งเตือน)
function reply(player, text, ok = true) { try { player.sendChat(text); } catch { chat(player, text, ok); } }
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
  if (!a) { a = accounts[k] = { name: String(player.nickname || ""), money: settings.startMoney, items: {} }; giveStarter(a); save("players"); }
  if (!Array.isArray(a.fav)) a.fav = [];
  if (!Array.isArray(a.hot) || a.hot.length !== HOT_SLOTS) a.hot = Array(HOT_SLOTS).fill(null);
  if (typeof a.galleon !== "number") a.galleon = 0;   // v1.7.0 เงินสกุลที่ 2
  a.name = String(player.nickname || a.name);
  return a;
}
const itemWeight = (id) => intWeight(catalog[id]?.weight);
function weightOf(a) { return Object.entries(a.items).reduce((t, [id, n]) => t + n * itemWeight(id), 0); }
const MAX_STARTER = 20;
/** v2.21.0 รายการของผู้เล่นใหม่ [{ itemId, n }] : ไอเท็มที่มีจริง ไม่ซ้ำ */
function cleanStarter(v) {
  const seen = new Set();
  return { items: (v && Array.isArray(v.items) ? v.items : []).filter((x) => x && okItemId(x.itemId) && ownKey(catalog, x.itemId) && !seen.has(x.itemId) && seen.add(x.itemId))
    .slice(0, MAX_STARTER).map((x) => ({ itemId: String(x.itemId), n: clampInt(x.n, 1, 999, 1) })) };
}
/** ใส่ของเริ่มต้นลงกระเป๋าใหม่ · เกินสแตคหรือน้ำหนัก = ให้เท่าที่ใส่ได้ */
function giveStarter(a) {
  for (const x of cleanStarter(settings.starter).items) {
    const r = canAdd(a, x.itemId, x.n), n = r.ok ? x.n : Math.max(0, Math.min(x.n, Number(r.room) || 0));
    if (n > 0) a.items[x.itemId] = (a.items[x.itemId] || 0) + n;
    if (n < x.n) console.warn(`[${RES}] starter item ${x.itemId}: gave ${n} of ${x.n} (${r.msg})`);
  }
}
// เช็กว่าใส่ไอเท็มเพิ่มได้ไหม (ทั้งหมดหรือไม่ได้เลย)
function canAdd(a, id, n) {
  const def = okItemId(id) && ownKey(catalog, id) ? catalog[id] : null; // v2.6.2
  if (!def) return { ok: false, msg: "ไม่มีไอเท็มนี้" };
  const max = Math.max(1, Number(def.maxStack) || 10);
  const have = a.items[id] || 0;
  if (have + n > max) return { ok: false, full: "stack", room: Math.max(0, max - have), msg: `${def.label} เต็มสแตค (สแตคละ ${max} มีอยู่ ${have})` };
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
  if (!okItemId(id) || !ownKey(a.items, id) || !(a.items[id] >= n)) return false; // v2.6.2
  if (a.items[id] - n <= 0 && storeCount(a, id) > 0) return false;   // v2.28.0 กระเป๋าที่ยังมีของอยู่ ออกจากกระเป๋าหลักไม่ได้
  a.items[id] -= n;
  if (a.items[id] <= 0) {
    delete a.items[id];
    if (a.store && ownKey(a.store, id)) delete a.store[id];   // v2.28.0 กระเป๋าว่างที่ออกไปแล้ว ไม่ต้องจด
    a.fav = a.fav.filter((x) => x !== id);
    a.hot = a.hot.map((x) => (x === id ? null : x));
  }
  save("players");
  return true;
}

// ---------------------------------------------------------------------
// v2.28.0 กระเป๋าแยกเก็บของ: ไอเท็มที่ตั้งความจุ (bagCap > 0) = กระเป๋า
// ของข้างในจดที่ a.store[รหัสกระเป๋า] = { รหัสไอเท็ม: จำนวน } (ผูกกับตัวละคร) · ไม่นับน้ำหนักกระเป๋าหลัก
// ของในกระเป๋าแยกใช้ไม่ได้ (ระบบอื่นนับแค่ a.items) จนกว่าจะย้ายกลับ
// ---------------------------------------------------------------------
const MAX_BAG_CAP = 10000, BAG_OPEN = "bag:open";
function bagCap(id) { return okItemId(id) && ownKey(catalog, id) ? clampInt(catalog[id].bagCap, 0, MAX_BAG_CAP, 0) : 0; }
function storeOf(a, bag, make) {
  if (!a.store || typeof a.store !== "object" || Array.isArray(a.store)) { if (!make) return null; a.store = {}; }
  if (!okItemId(bag)) return null;
  if (!ownKey(a.store, bag) || !a.store[bag] || typeof a.store[bag] !== "object") { if (!make) return null; a.store[bag] = {}; }
  return a.store[bag];
}
function storeWeight(st) { return st ? Object.entries(st).reduce((t, [id, n]) => t + n * itemWeight(id), 0) : 0; }
function storeCount(a, bag) { const st = storeOf(a, bag); return st ? Object.values(st).reduce((t, n) => t + (Number(n) || 0), 0) : 0; }
const subOpen = new Map();   // player.id -> รหัสกระเป๋าแยกที่เปิดอยู่ (เปิดได้ทีละใบ)
/** ข้อมูลหน้าต่างกระเป๋าแยกที่เปิดอยู่ (null = ไม่ได้เปิด / กระเป๋าหายไปแล้ว) */
function subView(player, a) {
  const bag = subOpen.get(player.id);
  if (!bag) return null;
  const cap = bagCap(bag);
  if (!cap || !(a.items[bag] > 0)) { subOpen.delete(player.id); return null; }
  const d = catalog[bag], st = storeOf(a, bag) || {};
  const items = Object.entries(st).filter(([, n]) => n > 0).map(([id, n]) => {
    const x = catalog[id] || {};
    return { id, count: n, label: x.label || id, icon: x.icon || "📦", image: x.image || "", desc: x.desc || "", weight: itemWeight(id), max: Number(x.maxStack) || 10 };
  });
  const cells = Math.ceil(Math.max(10, Math.min(30, Math.ceil(cap / 5)), items.length) / 5) * 5;
  return { id: bag, label: d.label || bag, icon: d.icon || "🎒", image: d.image || "", cap, weight: storeWeight(st), cells, items };
}
/** ย้ายของ dir "in" = กระเป๋าหลัก → กระเป๋าแยก · "out" = กลับกระเป๋าหลัก · คืนข้อความผิด หรือ null ถ้าสำเร็จ */
function storeMove(a, bag, id, n, dir) {
  const cap = bagCap(bag);
  if (!cap) return "ไอเท็มนี้ไม่ใช่กระเป๋าเก็บของ";
  if (!(a.items[bag] > 0)) return "ไม่มีกระเป๋าใบนี้แล้ว";
  if (typeof id !== "string" || id.startsWith("v:")) return "บัตรนักเรียน สมุดเวทมนตร์ และไม้กายสิทธิ์ ใส่ในกระเป๋าแยกไม่ได้";
  if (!okItemId(id) || !ownKey(catalog, id)) return "ไม่มีไอเท็มนี้";
  if (!(n >= 1)) return "ใส่จำนวนอย่างน้อย 1";
  const def = catalog[id], bl = catalog[bag].label || bag;
  if (dir === "in") {
    if (bagCap(id)) return "ใส่กระเป๋าไว้ในกระเป๋าไม่ได้";
    const have = a.items[id] || 0;
    if (have < n) return `มี ${def.label} อยู่แค่ ${have}`;
    const st = storeOf(a, bag, true), inBag = st[id] || 0, max = Math.max(1, Number(def.maxStack) || 10);
    if (inBag + n > max) return `${def.label} เต็มสแตคใน${bl} (สแตคละ ${max} มีอยู่ ${inBag})`;
    const w = itemWeight(id), used = storeWeight(st);
    if (w > 0 && used + w * n > cap) return `${bl}เต็ม ใส่ ${def.label} ได้อีกแค่ ${Math.max(0, Math.floor((cap - used) / w))} ชิ้น (${used} / ${cap})`;
    if (!takeItem(a, id, n)) return "ย้ายไม่ได้";
    st[id] = inBag + n;
  } else {
    const st = storeOf(a, bag), inBag = st ? st[id] || 0 : 0;
    if (inBag < n) return `ใน${bl}มี ${def.label} อยู่แค่ ${inBag}`;
    const r = canAdd(a, id, n);
    if (!r.ok) return `ย้ายกลับไม่ได้: ${r.msg}`;
    st[id] = inBag - n;
    if (st[id] <= 0) delete st[id];
    a.items[id] = (a.items[id] || 0) + n;
  }
  save("players");
  return null;
}
/** v2.28.0 ตั้งเป้นักเดินทางเป็นกระเป๋าเก็บของครั้งแรกครั้งเดียว (แอดมินแก้ทีหลังได้) */
function storeSetup() {
  if (settings.storeInit || !catalog.travel_pack) return;
  Object.assign(catalog.travel_pack, { bagCap: 100, weight: 1, maxStack: 1 });
  settings.storeInit = true;
  save("items"); save("settings");
  console.log(`[${RES}] v2.28.0 travel_pack is a storage bag now (capacity 100, weight 1)`);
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
// v2.20.2 ชื่อของรูปที่มากับ resource (แอดมินตั้งชื่อเองทับได้)
const IMG_NAMES = { "img/items/snap_deck_black.webp": "กล่องไพ่ไฟ (ดำ)", "img/items/snap_deck_white.webp": "กล่องไพ่ไฟ (ขาว)", "img/items/chess_set.webp": "ชุดหมากรุกพกพา",
  "shipped/daisy_bouquet.webp": "ช่อเดซี่", "shipped/lace_parasol.webp": "ร่มลูกไม้", "shipped/black_umbrella.webp": "ร่มสุภาพบุรุษ", "shipped/lace_fan.webp": "พัดลูกไม้", "shipped/moon_lantern.webp": "โคมไฟดาวจันทร์", "shipped/travel_pack.webp": "เป้นักเดินทาง",
  "shipped/book_satchel.webp": "กระเป๋าตำราเวท", "shipped/doctor_bag.webp": "กระเป๋าหนังทรงหมอ", "shipped/velvet_bag.webp": "กระเป๋ากำมะหยี่ดาว",
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`shipped/withered_leaf_${String(i + 1).padStart(2, "0")}.webp`, `ใบเหี่ยว ${i + 1}`])),   // v2.30.0 รูปใบเหี่ยว 12 แบบ
  ...Object.fromEntries(["เบจ", "เขียว", "ฟ้า", "ม่วง", "แดง", "ทอง"].map((c, i) => [`shipped/fertilizer_bag_${String(i + 1).padStart(2, "0")}.webp`, `ถุงปุ๋ย ${c}`])) };   // v2.31.0 รูปถุงปุ๋ย 6 สี
function scanImages() {
  const out = [];
  const add = (cat, rel) => out.push({ path: rel, cat, file: rel.split("/").pop(), name: imageNames[rel] || IMG_NAMES[rel] || "" });
  try { for (const f of fs.readdirSync(IMG_ROOT)) if (IMG_EXT.test(f)) add("items", `img/${f}`); } catch { /* ไม่มีโฟลเดอร์ */ }
  for (const c of IMG_CATS) {
    try { for (const f of fs.readdirSync(path.join(IMG_ROOT, c))) if (IMG_EXT.test(f)) add(c, `img/${c}/${f}`); } catch { /* ไม่มีโฟลเดอร์ */ }
  }
  try { for (const f of fs.readdirSync(path.join(RES_DIR, "ui", "shipped"))) if (IMG_EXT.test(f)) add("items", `shipped/${f}`); } catch { /* ไม่มีโฟลเดอร์ */ }   // v2.25.0 รูปที่มากับอัปเดต (ตัวอัปเดตไม่แตะ ui/img เพราะเป็นรูปที่แอดมินใส่เอง)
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
// ข้อมูลที่ส่งให้ฝั่งผู้เล่น
// ---------------------------------------------------------------------
function pushBag(player) {
  send(player, "pkbag:me", { keys: { bag: settings.keys.bag, hot: settings.keys.hot }, openAnim: settings.openAnim !== false });
}
function broadcastMe() { for (const p of onlinePlayers()) pushBag(p); }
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
function lookOf() {
  const l = settings.look && typeof settings.look === "object" ? settings.look : {};
  const show = {};
  for (const k of LOOK_SHOW) show[k] = !(l.show && l.show[k] === false);
  const pct = (v) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.max(60, Math.min(200, n)) : 100; };
  return {
    posMode: ["center", "session", "save"].includes(l.posMode) ? l.posMode : "center",
    itemDrag: l.itemDrag !== false,
    show,
    dSize: pct(l.dSize),
    mSize: pct(l.mSize),
  };
}
// v1.7.3: ลำดับช่องไอเท็มที่ผู้เล่นลากจัดไว้ (a.slots = [itemId|null...]) · ไม่มี = เรียงอัตโนมัติ
const MAX_SLOTS = 240;
// v2.9.0 ช่องหน้าล็อกไว้เสมอ (ไม่ต้องกดไอเท็มโปรด): 🪪 บัตรนักเรียน (Portkey_studenid) › 📖 สมุดเวทมนตร์ (Portkey_Book) › 🪄 ไม้กายสิทธิ์ (Portkey_School)
const PIN_PREFIX = ["v:studenid:", "v:book:", "v:school:wand"];
const pinRank = (id) => { const i = PIN_PREFIX.findIndex((p) => String(id).startsWith(p)); return i < 0 ? 99 : i; };
const isPinned = (id) => pinRank(id) < 99;
const hasId = (a, vmap, id) => !!id && (!!a.items[id] || !!(vmap && vmap[id]));
/** v2.9.0 กลุ่มหน้า = ของล็อก 3 อย่าง (ตามลำดับ) + ไอเท็มโปรด (ตามลำดับที่กด ⭐ / ลากสลับ) · ของอื่นวางทับช่องเหล่านี้ไม่ได้ */
function headOf(a, vmap) {
  const all = [...Object.keys(a.items), ...Object.keys(vmap || {})];
  const pins = all.filter(isPinned).sort((x, y) => pinRank(x) - pinRank(y));
  return [...pins, ...a.fav.filter((id) => !isPinned(id) && hasId(a, vmap, id))];
}
/** เรียงอัตโนมัติ (ปุ่ม 🧹 จัดกระเป๋า): กลุ่มหน้า → ตามลำดับหมวด → ตามชื่อ · vmap = ของเฉพาะตัว { id: { label, category } } */
function autoOrder(a, vmap) {
  vmap = vmap || {};
  const head = headOf(a, vmap), inHead = new Set(head);
  const info = (id) => vmap[id] || { label: (catalog[id] || {}).label || id, category: (catalog[id] || {}).category };
  const catIx = (c) => { const i = settings.categories.findIndex((x) => x.id === c); return i < 0 ? settings.categories.length : i; };
  return [...head, ...[...Object.keys(a.items), ...Object.keys(vmap)].filter((id) => !inHead.has(id)).sort((x, y) => (catIx(info(x).category) - catIx(info(y).category))
    || String(info(x).label).localeCompare(String(info(y).label), "th"))];
}
function vmapOf(player) { const m = {}; if (player) for (const x of virtualView(player)) m[x.id] = { label: x.label, category: x.category }; return m; }
/** ช่องทั้งหมด = กลุ่มหน้า + ช่องที่ผู้เล่นลากจัดไว้ (a.slots เก็บเฉพาะส่วนหลังกลุ่มหน้า) */
function slotsOf(a, vmap) {
  if (!lookOf().itemDrag || !Array.isArray(a.slots)) return null;
  const head = headOf(a, vmap), seen = new Set(head);
  // ของในกลุ่มหน้าตัดออกจากส่วนหลังไปเลย (ไม่เว้นช่องว่างไว้) · ข้อมูลเก่า 2.8.0 ที่มีสมุด/บัตรอยู่ใน a.slots ก็ใช้ได้
  const rest = a.slots.slice(0, MAX_SLOTS).filter((id) => !seen.has(id)).map((id) => (hasId(a, vmap, id) && !seen.has(id) ? (seen.add(id), id) : null));
  for (const id of autoOrder(a, vmap)) if (!seen.has(id)) rest.push(id);   // ของใหม่ต่อท้าย (ไม่แทรกช่องที่จัดไว้)
  const slots = [...head, ...rest];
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
    look: lookOf(), custom: Array.isArray(a.slots) && lookOf().itemDrag,
    categories: cats,
    hot: a.hot.map((id, i) => ({ slot: i, key: settings.keys.hot[i], itemId: id && a.items[id] ? id : null })),
    items: Object.entries(a.items).map(([id, n]) => {
      const d = catalog[id] || {};
      const cat = cats.find((c) => c.id === d.category) || cats[cats.length - 1];
      return {
        id, count: n, label: d.label || id, icon: d.icon || "📦", image: d.image || "", desc: d.desc || "",
        weight: itemWeight(id), max: Number(d.maxStack) || 10, category: cat ? cat.id : "",
        cmds: catalog[id] ? [...(bagCap(id) ? [{ key: BAG_OPEN, name: "👜 เปิดกระเป๋า" }] : []), ...dynamicCmds(player, id), ...cmdsFor(id).map((c) => ({ key: c.key, name: c.name }))] : [],
        usable: !!catalog[id] && (cmdsFor(id).length > 0 || dynamicCmds(player, id).length > 0), fav: a.fav.includes(id), hot: a.hot.indexOf(id),
        bag: bagCap(id) > 0, stored: bagCap(id) ? storeCount(a, id) : 0,
      };
    }).concat(virtualView(player).map((x) => ({ ...x, fav: a.fav.includes(x.id), pinned: isPinned(x.id) }))),
    subBag: subView(player, a),   // v2.28.0 หน้าต่างกระเป๋าแยก
  };
}
// เรียงตามที่ผู้เล่นจัดไว้ + ใส่เลขช่อง (slot) ให้แต่ละไอเท็ม
// v2.8.0 ของเฉพาะตัว (สมุด/บัตร/จดหมาย/ชุด) อยู่ในช่องที่จัดไว้ได้เหมือนของทั่วไป · ไม่ได้จัดเอง = เรียงตาม autoOrder
function withSlots(view, a) {
  const vmap = {}; for (const x of view.items) if (x.virtual) vmap[x.id] = { label: x.label, category: x.category };
  view.headN = headOf(a, vmap).length;   // v2.9.0 จำนวนช่องหน้าที่ล็อกไว้ (บัตร/สมุด/ไม้ + ของโปรด)
  const slots = slotsOf(a, vmap);
  if (!slots) {
    const ix = new Map(autoOrder(a, vmap).map((id, i) => [id, i]));
    view.items.sort((x, y) => (ix.has(x.id) ? ix.get(x.id) : 9999) - (ix.has(y.id) ? ix.get(y.id) : 9999));
    return view;
  }
  const pos = new Map(slots.map((id, i) => [id, i]));
  view.items.forEach((x) => { x.slot = pos.has(x.id) ? pos.get(x.id) : 9999; });
  view.items.sort((x, y) => x.slot - y.slot);
  return view;
}
function openBag(player) { send(player, "pkbag:ui", { view: "bag", data: withSlots(bagView(player), acct(player)) }); }
const openBags = new Set();   // player.id ที่เปิดกระเป๋าอยู่
const changeHooks = [];       // v2.1.0 resource อื่นที่อยากรู้ว่าเงิน/ของของผู้เล่นเปลี่ยน (เช่น หน้าร้านของ Portkey_Shop)
// v2.10.0 ถือของค้าง: player.id -> { itemId, label, watch } · watch = ของหมดจากกระเป๋าแล้วเลิกถือเอง
const holding = new Map();
const propTimers = new Map();
function clearPropTimer(player) { const t = propTimers.get(player.id); if (t) { clearTimeout(t); propTimers.delete(player.id); } }
function holdStop(player) {
  if (!holding.delete(player.id)) return false;
  bare(player);
  send(player, "pkbag:hold", { on: false });
  return true;
}
function refreshBag(player) {
  const h = holding.get(player.id);
  if (h && h.watch && !(acct(player).items[h.itemId] > 0)) holdStop(player);
  if (acct(player).pack && !(acct(player).items[acct(player).pack] > 0)) pack.sync(player);   // v2.25.0 เป้ออกจากกระเป๋าแล้ว = ถอด
  if (openBags.has(player.id)) openBag(player);
  for (const fn of changeHooks) { try { fn(player); } catch (e) { console.warn(`[${RES}] onChange failed: ${e.message}`); } }
}
// v2.1.0 ร้านค้าอยู่ที่ Portkey_Shop
const retired = {};
function shopApi() { try { const a = Exports.get("Portkey_Shop", "api"); return a && typeof a.dropItems === "function" ? a : null; } catch { return null; } }


// ---------------------------------------------------------------------
// คำสั่งคลิกขวา (action builder)
// ไอเท็มหนึ่งชิ้นมีคำสั่งของตัวเอง (key "i:<id>") + คำสั่งของหมวด (key "c:<id>")
// ผลแต่ละอย่าง: anim (ท่า + ของในมือ) / eat / drink / heal / mana / give / money / random (สุ่มรางวัล) / msg / warp
// ---------------------------------------------------------------------
const MAX_CMDS = 8, MAX_EFFECTS = 10;
// v2.2.0 กิน / ดื่ม -> หลอดอาหาร / น้ำ (rp-needs) · มานา -> sixski-hud
const BUILTIN_FX = ["anim", "eat", "drink", "energy", "heal", "mana", "cure", "give", "money", "random", "msg", "warp"];
const NEED_OF = { eat: "food", drink: "water", energy: "energy" };   // v2.18.0 energy = หลอดพลังงานของ rp-needs
function needsApi() { try { const a = Exports.get("rp-needs", "api"); return a && typeof a.add === "function" ? a : null; } catch { return null; } }
function hudApi() { try { const a = Exports.get("sixski-hud", "api"); return a && typeof a.addMana === "function" ? a : null; } catch { return null; } }
function treasureApi() { try { const a = Exports.get("Portkey_Treasure", "api"); return a && typeof a.cure === "function" ? a : null; } catch { return null; } }
function healBonus(p) { try { const a = Exports.get("Portkey_Skills", "api"); return a && typeof a.healBonus === "function" ? Math.max(0, Number(a.healBonus(p)) || 0) : 0; } catch { return 0; } }
const fxWarned = new Set();
const fxWarn = (k, text) => { if (fxWarned.has(k)) return; fxWarned.add(k); console.warn(`[${RES}] ${text}`); };
const isGamePath = (p) => /^\/Game\/[A-Za-z0-9_\/.\-]+$/.test(String(p || ""));
const clampInt = (v, lo, hi, d) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

// v2.17.0 🎲 สุ่มรางวัล: { rounds, pool: [{ kind: money | item | none, itemId, min, max, w }] }
//   สุ่ม rounds รอบ รอบละ 1 แถว · โอกาส = w ของแถว / w รวม · จำนวนสุ่มระหว่าง min ถึง max
const MAX_PRIZES = 20, MAX_ROUNDS = 10;
function cleanPrize(r) {
  if (!r || typeof r !== "object") return null;
  const w = Number.isFinite(Number(r.w)) ? Math.round(Math.max(0, Math.min(100000, Number(r.w))) * 100) / 100 : 0;
  if (r.kind === "none") return { kind: "none", w };
  const item = r.kind === "item";
  if (!item && r.kind !== "money") return null;
  if (item && !(okItemId(r.itemId) && ownKey(catalog, r.itemId))) return null;
  const hi = item ? 999 : 1e9, a = clampInt(r.min, 1, hi, 1), z = clampInt(r.max, 1, hi, a);
  return { kind: r.kind, ...(item ? { itemId: String(r.itemId) } : {}), min: Math.min(a, z), max: Math.max(a, z), w };
}
// แถวที่ออกได้จริง (ไอเท็มที่ถูกลบไปแล้วไม่นับ)
const livePool = (e) => (e.pool || []).filter((r) => r.w > 0 && (r.kind !== "item" || ownKey(catalog, r.itemId)));
function rollPrizes(e) {
  const pool = livePool(e), total = pool.reduce((t, r) => t + r.w, 0);
  const got = { money: 0, items: {} };
  for (let n = 0; n < e.rounds && total > 0; n++) {
    let x = Math.random() * total;
    const r = pool.find((p) => (x -= p.w) < 0) || pool[pool.length - 1];
    if (r.kind === "none") continue;
    const qty = r.min + Math.floor(Math.random() * (r.max - r.min + 1));
    if (r.kind === "money") got.money += qty; else got.items[r.itemId] = (got.items[r.itemId] || 0) + qty;
  }
  return got;
}
// กระเป๋าต้องรับรางวัลที่ใหญ่ที่สุดได้ทุกแบบก่อนสุ่ม (ถ้าสุ่มก่อนแล้วค่อยปฏิเสธ คนจะทำของล้นไว้เพื่อสุ่มใหม่เรื่อย ๆ ได้)
function randomBlock(a, itemId, cmd) {
  const rnd = cmd.effects.filter((e) => e.type === "random");
  if (!rnd.length) return "";
  const items = { ...a.items };
  items[itemId] = Math.max(0, (items[itemId] || 0) - cmd.consume);
  for (const e of cmd.effects) if (e.type === "give") items[e.itemId] = (items[e.itemId] || 0) + e.qty;
  let weight = weightOf({ items }), heavy = false;
  for (const e of rnd) {
    const pool = livePool(e), most = {};
    if (!pool.length) return "ไอเท็มนี้ยังไม่ได้ตั้งรางวัล (แจ้งแอดมิน)";
    for (const r of pool) if (r.kind === "item") most[r.itemId] = Math.max(most[r.itemId] || 0, r.max * e.rounds);
    let top = 0;
    for (const [id, n] of Object.entries(most)) {
      items[id] = (items[id] || 0) + n;
      const max = Math.max(1, Number(catalog[id].maxStack) || 10);
      if (items[id] > max) return `เปิดไม่ได้: ต้องมีที่ว่างให้ ${catalog[id].label || id} อีก ${n} ชิ้น (ถือได้สูงสุด ${max})`;
      top = Math.max(top, n * itemWeight(id));
    }
    weight += top; if (top > 0) heavy = true;
  }
  return heavy && weight > settings.maxWeight ? `เปิดไม่ได้: กระเป๋าหนักเกินไป ต้องเหลือที่ว่างให้รางวัลอีก ${Math.ceil(weight - settings.maxWeight)}` : "";
}
function givePrizes(player, a, e) {
  const got = rollPrizes(e), items = [], names = [];
  if (got.money > 0) {
    a.money += got.money; save("players");
    items.push(...moneyNote(settings.currency, got.money).items); names.push(`${got.money} ${settings.currency}`);
  }
  for (const [id, n] of Object.entries(got.items)) {
    const r = addItem(a, id, n);
    if (!r.ok) { console.warn(`[${RES}] random prize ${id} x${n} did not fit`); continue; }
    items.push(...itemNote(id, n).items); names.push(`${catalog[id].label || id} x${n}`);
  }
  if (items.length) noteTo(player, "gain", { items }, `ได้รับ ${names.join(", ")}`); else chat(player, "ไม่ได้อะไรเลย", false);
  return names.join(", ") || "ไม่ได้อะไร";
}

function cleanEffect(e) {
  if (!e || typeof e !== "object") return null;
  switch (e.type) {
    case "anim": {
      const clips = (Array.isArray(e.clips) ? e.clips : [e.clip]).map((x) => String(x || "").trim()).filter(isGamePath).slice(0, 5);
      const prop = isGamePath(e.prop) ? String(e.prop).trim() : "";
      if (!clips.length && !prop) return null;
      return { type: "anim", clips, prop, seconds: Math.max(0.5, Math.min(30, Number(e.seconds) || 3)), ...(e.keep && prop ? { keep: true, ...(e.still === true || e.still === "1" ? { still: true } : {}) } : {}) };   // v2.10.0 keep = ถือค้างจนกด X · v2.26.0 still = ค้างนิ่ง (ไม่ใส่ = ขยับตามท่า)
    }
    case "heal": return { type: "heal", amount: clampInt(e.amount, 1, 1000000, 100) };
    case "eat": case "drink": case "energy": { const amount = clampInt(e.amount, -100, 100, 20); return amount ? { type: e.type, amount } : null; }
    case "cure": return { type: "cure" };   // v2.18.0 แก้พิษ (พิษจากหีบต้องคำสาปของ Portkey_Treasure)
    case "mana": { const amount = clampInt(e.amount, -100000, 100000, 20); return amount ? { type: "mana", amount } : null; }
    case "give": return catalog[e.itemId] ? { type: "give", itemId: String(e.itemId), qty: clampInt(e.qty, 1, 999, 1) } : null;
    case "money": { const amount = clampInt(e.amount, -1e9, 1e9, 0); return amount ? { type: "money", amount } : null; }
    case "random": { const pool = (Array.isArray(e.pool) ? e.pool : []).map(cleanPrize).filter(Boolean).slice(0, MAX_PRIZES); return pool.length ? { type: "random", rounds: clampInt(e.rounds, 1, MAX_ROUNDS, 1), pool } : null; }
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
// v2.7.0 ไอเท็มเฉพาะชิ้น: resource อื่นเก็บของเอง กระเป๋าแค่โชว์ช่องละชิ้นและส่งคำสั่งคลิกขวากลับไป
//   id -> { list(player) -> [{ key, label, icon, image, desc, category, cmds: [{ key, name }] }], run(player, key, cmdKey) }
//   รหัสในกระเป๋า = "v:<id>:<key>" · ไม่มีน้ำหนัก / สแตค / ช่องลัด · ให้คนอื่นและทิ้งผ่านกระเป๋าไม่ได้
const virtualItems = new Map();
const VKEY_RX = /^[A-Za-z0-9_-]{1,40}$/;
function virtualView(player) {
  const out = [];
  for (const [vid, prov] of virtualItems) {
    let list = [];
    try { list = prov.list(player) || []; } catch (e) { console.warn(`[${RES}] virtual items ${vid} failed: ${e.message}`); continue; }
    for (const x of list.slice(0, 100)) {
      if (!x || !VKEY_RX.test(String(x.key || ""))) continue;
      const cat = catById(x.category) ? x.category : (settings.categories[settings.categories.length - 1] || {}).id || "";
      const cmds = (Array.isArray(x.cmds) ? x.cmds : []).filter((c) => c && VKEY_RX.test(String(c.key || ""))).slice(0, 6).map((c) => ({ key: `v:${c.key}`, name: String(c.name || c.key).slice(0, 20) }));
      out.push({ id: `v:${vid}:${x.key}`, count: 1, label: String(x.label || "").slice(0, 60) || vid, icon: String(x.icon || "📦").slice(0, 8), image: String(x.image || "").slice(0, 300),
        desc: String(x.desc || "").slice(0, 200), weight: 0, max: 1, category: cat, cmds, usable: false, fav: false, hot: -1, virtual: true });
    }
  }
  return out;
}
function runVirtual(player, itemId, key) {
  const m = /^v:([a-z0-9_]{2,40}):([A-Za-z0-9_-]{1,40})$/.exec(itemId);
  const prov = m && virtualItems.get(m[1]);
  const cmd = String(key || "").replace(/^v:/, "");
  if (!prov || !VKEY_RX.test(cmd)) return msg(player, "ใช้ไม่ได้แล้ว", false);
  let r;
  try { r = prov.run(player, m[2], cmd); } catch (e) { console.warn(`[${RES}] virtual items ${m[1]} run failed: ${e.message}`); r = false; }
  refreshBag(player);
  return r !== false;
}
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
  if (typeof itemId === "string" && itemId.startsWith("v:")) return runVirtual(player, itemId, key);
  const a = acct(player);
  const def = catalog[itemId];
  if (!def) return msg(player, "ไอเท็มนี้ใช้ไม่ได้แล้ว", false);
  if (key === BAG_OPEN) {   // v2.28.0 เปิดหน้าต่างกระเป๋าแยก (เปิดใบใหม่ = ใบเดิมปิด)
    if (!bagCap(itemId) || !(a.items[itemId] > 0)) return msg(player, "เปิดกระเป๋าใบนี้ไม่ได้", false);
    subOpen.set(player.id, itemId);
    refreshBag(player);
    return true;
  }
  if (key && key.startsWith("x:")) {
    const parts = key.split(":"), id = parts[1], sub = parts.slice(2).join(":");
    const m = itemMenus.get(id);
    if (!m || !(a.items[itemId] > 0)) return msg(player, "ใช้ไม่ได้แล้ว", false);
    try { m.run(player, itemId, sub); } catch (e) { console.warn(`[${RES}] item menu ${id} run failed: ${e.message}`); refreshBag(player); return false; }
    refreshBag(player);
    return true;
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
    if (!customEffects.has(e.type) && !BUILTIN_FX.includes(e.type)) {
      return msg(player, "คำสั่งนี้ต้องใช้ resource ที่ยังไม่ได้เปิด (แจ้งแอดมิน)", false);
    }
  }

  const full = randomBlock(a, itemId, cmd);   // v2.17.0
  if (full) return msg(player, full, false);

  const won = [];
  // v2.18.0 ใช้ไอเท็มแล้วเกมอาจส่งสัญญาณร่ายเวทตามมา (เช่น ท่าดื่มยา) · บอก sixski-hud ไม่ให้หักมานาช่วงนี้
  try { const h = hudApi(), an = cmd.effects.find((e) => e.type === "anim"); if (h && typeof h.skipCast === "function") h.skipCast(player, 1500 + (an ? an.seconds * 1000 : 0), def.label || itemId); } catch { /* sixski-hud รุ่นเก่า */ }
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
        // v2.12.0 Talent Wiggenweld Potency (Portkey_Skills) ทำให้ยาเพิ่มเลือดแรงขึ้น
        const pct = e.amount > 0 ? healBonus(player) : 0, add = pct ? Math.round(e.amount * (1 + pct / 100)) : e.amount;
        player.setHealth(Number.isFinite(cur) && cur > 0 ? Math.min(max, cur + add) : max);
        if (pct) chat(player, `เลือด +${add} (Talent +${pct}%)`, true);
      } else if (NEED_OF[e.type]) {
        const n = needsApi();
        if (n) n.add(player, NEED_OF[e.type], e.amount); else fxWarn("needs", `item ${itemId}: rp-needs is not running, ${e.type} effect skipped`);
      } else if (e.type === "mana") {
        const h = hudApi();
        if (h) h.addMana(player, e.amount); else fxWarn("mana", `item ${itemId}: sixski-hud is not running, mana effect skipped`);
      } else if (e.type === "cure") {
        const t = treasureApi();
        if (t) t.cure(player); else fxWarn("cure", `item ${itemId}: Portkey_Treasure is not running, cure effect skipped`);
      } else if (e.type === "give") {
        addItem(a, e.itemId, e.qty);
        noteTo(player, "gain", itemNote(e.itemId, e.qty), `ได้รับ ${catalog[e.itemId]?.label || e.itemId} x${e.qty}`);
      } else if (e.type === "money") {
        a.money = Math.max(0, a.money + e.amount);
        save("players");
        if (e.amount > 0) noteTo(player, "gain", moneyNote(settings.currency, e.amount), `ได้รับ ${e.amount} ${settings.currency} (คงเหลือ ${a.money})`);
        else chat(player, `เสีย ${Math.abs(e.amount)} ${settings.currency} (คงเหลือ ${a.money})`, false);
      } else if (e.type === "random") {
        won.push(givePrizes(player, a, e));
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
  const keep = !!(anim && anim.prop && anim.keep);
  if (anim && anim.prop) {
    clearPropTimer(player);
    if (!keep && holding.has(player.id)) { holding.delete(player.id); send(player, "pkbag:hold", { on: false }); }
    try { carry(player, anim.prop, holdOf(anim.prop)); } catch { /* ไม่เป็นไร */ }
    if (keep) {   // v2.10.0 ถือค้าง: ไม่มีเวลาหมด เดินได้ · กด X เลิกถือ
      holding.set(player.id, { itemId, cmd: cmd.id, label: def.label, watch: !(cmd.consume > 0) });
      send(player, "pkbag:hold", { on: true, label: def.label, icon: def.icon || "", image: imgUrl(def.image), clips: anim.clips, still: !!anim.still });
    } else propTimers.set(player.id, setTimeout(() => { propTimers.delete(player.id); bare(player); }, anim.seconds * 1000 + 300));
  }
  log("use", player, null, { itemId, label: def.label, cmd: cmd.name, consume: cmd.consume, ...(won.length ? { got: won.join(", ") } : {}) });
  if (cmd.closeBag) openBags.delete(player.id);
  send(player, "pkbag:used", { label: def.label, cmd: cmd.name, clips: anim && !keep ? anim.clips : [], seconds: anim && !keep ? anim.seconds : 0, close: cmd.closeBag });
  if (!cmd.closeBag) refreshBag(player);
  return true; // v2.6.0 ใช้สำเร็จ (ช่องลัดเริ่มนับคูลดาวน์)
}

// ---------------------------------------------------------------------
// รายชื่อท่าทาง / ของในมือทั้งหมดจากไฟล์เกม (gamedata/*.tsv อ่านครั้งเดียว)
// ---------------------------------------------------------------------
const game = { anims: [], props: [] };
const nameWords = (n) => n.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/([A-Za-z])(\d)/g, "$1 $2").replace(/[_\W]+/g, " ").toLowerCase();
function loadGameList(kind) {
  const file = path.join(RES_DIR, "gamedata", `${kind}.tsv`);
  const out = [];
  try {
    for (const line of fs.readFileSync(file, "utf8").replace(/^﻿/, "").split(/\r?\n/)) {
      if (!line || line.startsWith("#")) continue;
      const tab = line.indexOf("\t");
      if (tab < 0) continue;
      const [p, hold, th] = line.slice(tab + 1).split("\t").map((v) => v.trim());   // v2.20.0 ของในมือ: + 1 = น่าจะถือได้ · คำค้นไทย
      const name = p.slice(p.lastIndexOf("/") + 1).split(".")[0], cat = line.slice(0, tab);
      out.push({ cat, path: p, name, low: name.toLowerCase(), ...(kind === "props" ? { hold: hold === "1", w: `${name.toLowerCase()} ${nameWords(name)} ${th || (hold === "1" ? cat : "")}` } : {}) });
    }
  } catch (e) { console.warn(`[${RES}] cannot read gamedata/${kind}.tsv: ${e.message}`); }
  game[kind] = out;
  delete catCache[kind];
  return out;
}
const PROP_REST = "🧱 ของอื่นในเกม", PROP_CATS = ["🍺", "🧪", "🍞", "🍽️", "📖", "🪄", "🌿", "🔧", "⚔️", "🔭", "🕯️", "💎", "🎸", "👜", "🎒", "🧱"];
const catCache = {};
const CAT_ORDER = ["กิน", "ดื่ม", "นั่ง", "นอน", "ยืน", "อารมณ์", "ทำงาน", "อาหาร", "ยา", "วัตถุดิบ", "หนังสือ", "ของเล่น", "ของมีค่า", "ภารกิจ"];
const catRank = (c) => { const k = PROP_CATS.indexOf(c.split(" ")[0]); if (k >= 0) return k; const i = CAT_ORDER.indexOf(c); return i < 0 ? (c === "อื่น ๆ" ? 999 : 500) : i; };
const gameCats = (kind) => (catCache[kind] = catCache[kind] || [...new Set(game[kind].map((x) => x.cat))].sort((a, b) => catRank(a) - catRank(b)));
const LIB_KINDS = ["anims", "props"];
// v2.20.0 บัญชีท่าอยู่ที่ Portkey_Emote v1.7.0+ (สแกน + ที่คนยืนยัน) · ไม่มี = ค้นด้วยชื่อไฟล์อย่างเดียว
function poseBook() { try { const a = Exports.get("Portkey_Emote", "api"); return a && typeof a.poseSearch === "function" ? a : null; } catch { return null; } }
// ของในมือที่คนยืนยัน: พาธ -> { v: "ok" ถือได้ | "big" ใหญ่ไป | "no" ไม่ใช่ของถือ, name, by, byId, at }
const propNotes = store("propnotes", {});
/** หมวดในคลังของเซิร์ฟ: "📖 หนังสือ / กระดาษ" -> "หนังสือ" */
const libCat = (c) => { c = String(c || ""); return (c === PROP_REST ? "" : PROP_CATS.includes(c.split(" ")[0]) ? c.replace(/^\S+ /, "").split(" / ")[0] : c).slice(0, 20) || "อื่น ๆ"; };
const propBad = (n) => !!n && (n.v === "big" || n.v === "no");
function propView(x) {
  const n = propNotes[x.path] || {};
  return { path: x.path, name: x.name, cat: x.cat, th: n.name || "", v: n.v || "", by: n.by || "", hold: n.v ? n.v === "ok" : x.hold };
}
/** p = { q, cat, f: ["hold"], check, offset, only } */
function propSearch(p) {
  const words = String(p.q || "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8), cat = String(p.cat || ""), only = Array.isArray(p.f) && p.f.includes("hold");
  const notes = Object.values(propNotes), offset = Math.max(0, clampInt(p.offset, 0, 1e6, 0));
  const out = game.props.filter((x) => {
    const n = propNotes[x.path], v = (n && n.v) || "";
    if (p.only && x.path !== p.only) return false;
    if (p.check === "bad" ? !propBad(n) : propBad(n)) return false;
    if ((p.check === "todo" && v) || (p.check === "ok" && v !== "ok")) return false;
    if (only && p.check !== "bad" && !(x.hold || v === "ok")) return false;
    return (!cat || x.cat === cat) && words.every((w) => x.w.includes(w) || (n && n.name && n.name.toLowerCase().includes(w)));
  });
  return { total: out.length, offset, rows: out.slice(offset, offset + 60).map(propView), count: { ok: notes.filter((n) => n.v === "ok").length, bad: notes.filter(propBad).length, hold: game.props.filter((x) => x.hold && !propBad(propNotes[x.path])).length, all: game.props.length } };
}
function propNote(who, pth, d) {
  const x = game.props.find((y) => y.path === pth);
  if (!x) return null;
  const n = { ...(propNotes[x.path] || {}) };
  if (d.name !== undefined) { const t = String(d.name || "").trim().slice(0, 40); if (t) n.name = t; else delete n.name; }
  if (d.v !== undefined) { if (["ok", "big", "no"].includes(d.v)) n.v = d.v; else delete n.v; }
  if (n.v || n.name) propNotes[x.path] = { ...n, by: who.name, byId: who.id, at: new Date().toISOString() }; else delete propNotes[x.path];
  save("propnotes");
  return propView(x);
}
function libFind(kind, p) {
  const f = (Array.isArray(p.f) ? p.f : []).map(String).slice(0, 20), check = ["todo", "ok", "bad"].includes(p.check) ? p.check : "";
  const ask = { q: String(p.q || "").slice(0, 80), cat: String(p.cat || ""), f, check, offset: Math.max(0, clampInt(p.offset, 0, 1e6, 0)), ...(p.only ? { only: Array.isArray(p.only) ? p.only.map(String) : String(p.only) } : {}), ...(isGamePath(p.after) ? { after: p.after } : isGamePath(p.before) ? { before: p.before } : {}) };
  if (kind === "props") return { ...propSearch(ask), book: true };
  const bk = poseBook();
  if (bk) { try { return { ...bk.poseSearch(ask), book: true }; } catch (e) { console.warn(`[${RES}] poseSearch failed: ${e && e.message}`); } }
  const words = ask.q.toLowerCase().split(/\s+/).filter(Boolean);
  const all = game.anims.filter((x) => (!ask.cat || x.cat === ask.cat) && words.every((w) => x.low.includes(w)));
  return { total: all.length, offset: ask.offset, rows: all.slice(ask.offset, ask.offset + 60).map((x) => ({ name: x.name, path: x.path, cat: x.cat })), book: false };
}

// ---------------------------------------------------------------------
// หน้า 🎒 กระเป๋า ในเมนู ADMIN (sixski-admin)
// ---------------------------------------------------------------------
const BAG_PERMS = [
  ["viewBag", "ดูกระเป๋าและเงินผู้เล่น", ["admin"]],
  ["money", "ให้ / หักเงิน", []],
  ["items", "ให้ / หักไอเท็ม", []],
  ["catalog", "จัดการไอเท็ม หมวดหมู่ และคำสั่งคลิกขวา", []],
  ["library", "จัดการคลังท่าทางและของในมือ", []],
  ["images", "จัดการคลังรูป (ตั้งชื่อเล่นรูป)", []],
  ["bagSettings", "แก้ตั้งค่ากระเป๋า", []],
  ["boxLog", "ดูหน้ากล่องแอดมิน (ประวัติและของในกล่อง)", []],
];

function extState(player) {
  let warps = [];
  try { warps = admin() && typeof admin().warpNames === "function" ? admin().warpNames() : []; } catch { warps = []; }
  return {
    catalog, categories: settings.categories,
    images: imageList, library, warps, webImg: webImgOf(), webBase: WEB_IMG, holdPose: settings.holdPose || "", idCount: settings.idCount || {}, goneIds: settings.goneIds || [],
    customEffects: customEffectsForUI(),
    fxReady: { needs: !!needsApi(), mana: !!hudApi(), cure: !!treasureApi() },
    gameTotals: { anims: game.anims.length, props: game.props.length },
    gameCats: { anims: gameCats("anims"), props: gameCats("props") },
    imgFolder: `resources\\${RES}\\ui\\img`, base: `/${RES}/ui/`,
    settings: { maxWeight: settings.maxWeight, currency: settings.currency,
      giveRangeM: settings.giveRangeM, keys: settings.keys, openAnim: settings.openAnim !== false,
      galleonName: settings.galleonName, moneyRangeM: settings.moneyRangeM, bagScale: settings.bagScale, bagTone: settings.bagTone || "dark",
      look: lookOf() },
  };
}
const err = (e) => ({ error: e });
// v2.33.0 หน้า ไอเท็มผู้เล่นใหม่ (แยกจากตั้งค่ากระเป๋า · ใช้ค่า startMoney / starter เดิมใน settings.json)
function newPlayerState() {
  const web = webImgOf(), fresh = new Set(imageList.filter((x) => x.isNew).map((x) => x.path));
  const pic = (p) => (p && web[p] && fresh.has(p) ? WEB_IMG + web[p] : p || "");   // รูปจากเว็บที่ยังไม่ restart แสดงจากเว็บไปก่อน
  return { money: settings.startMoney, currency: settings.currency, maxWeight: settings.maxWeight, items: cleanStarter(settings.starter).items, categories: settings.categories.map((c) => ({ id: c.id, label: c.label, icon: c.icon || "" })),
    catalog: Object.fromEntries(Object.entries(catalog).map(([id, it]) => [id, { label: it.label, icon: it.icon || "", image: pic(it.image), category: it.category, maxStack: Number(it.maxStack) || 10, weight: Number(it.weight) || 0 }])) };
}
function newPlayerSave(actor, p) {
  if (!can(actor, "bagSettings")) return err("คุณไม่มีสิทธิ์");
  const view = () => ({ startMoney: settings.startMoney, starter: cleanStarter(settings.starter) }), before = view();
  settings.startMoney = clampInt(p.money, 0, 1e9, settings.startMoney);
  if (Array.isArray(p.items)) settings.starter = cleanStarter({ items: p.items });
  save("settings");
  log("settings", actor, null, { resource: RES, page: NEW_PAGE, before, after: view() });
  return "บันทึกของผู้เล่นใหม่แล้ว";
}
function target(actor, sid, perm) {
  if (!can(actor, perm)) return err("คุณไม่มีสิทธิ์ทำสิ่งนี้");
  const t = admin().bySid(sid);
  if (!t) return err(`ไม่พบผู้เล่น ID ${sid}`);
  if (!samePlayer(t.player, actor) && !admin().outranks(actor, t.accountId)) return err("จัดการคนที่ยศสูงกว่าคุณไม่ได้");
  return t;
}
// ---------------------------------------------------------------------
// v2.34.0 📦 กล่องแอดมิน: กล่องกลางใช้ร่วมกันทุกคน ไม่จำกัดน้ำหนัก (data/Portkey_Bag/adminbox.json)
// เก็บเข้า = สิทธิ์ viewBag · เอาออกให้ผู้เล่น = สิทธิ์ items · ทำลายทั้งกล่อง = Head_Admin · ทุกครั้งลงประวัติ
// ---------------------------------------------------------------------
const BOX_LOG_MAX = 1000;
const box = store("adminbox", { items: {}, log: [] });
if (!box.items || typeof box.items !== "object" || Array.isArray(box.items)) box.items = {};
if (!Array.isArray(box.log)) box.log = [];
const isHeadP = (p) => { try { return !!host().isHead(p); } catch { return false; } };
const picOf = () => {   // รูปจากเว็บที่ยังไม่ restart แสดงจากเว็บไปก่อน
  const web = webImgOf(), fresh = new Set(imageList.filter((x) => x.isNew).map((x) => x.path));
  return (p) => (p && web[p] && fresh.has(p) ? WEB_IMG + web[p] : p || "");
};
function boxItems() {
  const pic = picOf();
  return Object.entries(box.items).filter(([, n]) => n > 0).map(([id, n]) => { const d = (ownKey(catalog, id) && catalog[id]) || {}; return { id, count: n, label: d.label || id, icon: d.icon || "📦", image: pic(d.image), gone: !d.label }; });
}
function boxNote(k, actor, t, id, n, more) {
  box.log.unshift({ t: Date.now(), k, by: charOf(actor, String(actor.nickname || "")), ba: String(actor.accountId || ""), ...(t ? { to: charOf(t.player, t.name), sid: t.sid, acc: t.accountId } : {}), ...(id ? { id, label: (catalog[id] || {}).label || id } : {}), n, ...more });
  if (box.log.length > BOX_LOG_MAX) box.log.length = BOX_LOG_MAX;
  save("adminbox");
  try { host().refreshPage(BOX_PAGE); } catch { /* ไม่เป็นไร */ }
}
/** ใส่ได้กี่ชิ้นจาก n (เต็มสแตค / น้ำหนัก) */
function fitCount(a, id, n) {
  for (let i = 0; i < 3 && n > 0; i++) { const r = canAdd(a, id, n); if (r.ok) return n; n = Math.max(0, Math.min(n - 1, Number(r.room) || 0)); }
  return 0;
}
function boxPage(p) { const pic = picOf(); return { items: boxItems(), head: isHeadP(p), log: box.log.slice(0, 500).map(({ ba, acc, ...x }) => { const d = (x.id && ownKey(catalog, x.id) && catalog[x.id]) || {}; return { ...x, icon: d.icon || "📦", image: pic(d.image) }; }) }; }
/** หน้าต่าง ดูกระเป๋า / ให้ไอเท็ม: กระเป๋าของผู้เล่น + กล่องแอดมิน */
function boxView(actor, sid, perm) {
  const t = target(actor, sid, perm || "viewBag"); if (t.error) return t;
  const v = adminBagView(t), pic = picOf();
  return { sid: t.sid, name: v.name, weight: v.weight, maxWeight: v.maxWeight, canTake: can(actor, "viewBag"), canGive: can(actor, "items"), box: boxItems(),
    items: v.items.map((x) => ({ id: x.id, count: x.count, label: x.label, icon: x.icon, image: pic(x.image), fixed: !!x.virtual, max: x.max })) };
}
/** dir "in" = จากผู้เล่นเข้ากล่อง · "out" = จากกล่องให้ผู้เล่น (ใส่ไม่หมด = ให้เท่าที่ใส่ได้) */
function boxMove(actor, p) {
  const out = p.dir === "out", t = target(actor, p.sid, out ? "items" : "viewBag"); if (t.error) return t;
  const id = String(p.itemId || ""), a = acct(t.player); let n = Math.trunc(Number(p.qty));
  if (!okItemId(id) || !(n > 0) || n > 1e6) return err("จำนวนไม่ถูกต้อง");
  const label = (ownKey(catalog, id) && catalog[id].label) || id, have = out ? (ownKey(box.items, id) ? box.items[id] : 0) : (ownKey(a.items, id) ? a.items[id] : 0);
  if (!have) return err(out ? `ในกล่องไม่มี ${label} แล้ว` : `${t.name} ไม่มี ${label} ให้ย้าย`);
  const want = n = Math.min(n, have);
  const before = ownKey(a.items, id) ? a.items[id] : 0;
  if (out) {
    if (!ownKey(catalog, id)) return err("ไอเท็มนี้ถูกลบออกจากระบบแล้ว ให้ผู้เล่นไม่ได้");
    n = fitCount(a, id, n);
    if (!n) return err(`ให้ไม่ได้: ${canAdd(a, id, 1).msg || "กระเป๋าเต็ม"}`);
    if (!addItem(a, id, n).ok) return err("ให้ไม่ได้");
    box.items[id] = have - n; if (box.items[id] <= 0) delete box.items[id];
  } else {
    if (!takeItem(a, id, n)) return err(storeCount(a, id) > 0 ? `ในกระเป๋า ${label} ยังมีของอยู่ ต้องเอาของออกก่อน` : "ย้ายไม่ได้");
    box.items[id] = (ownKey(box.items, id) ? box.items[id] : 0) + n;
  }
  save("adminbox");
  boxNote(out ? "out" : "in", actor, t, id, n);
  const after = ownKey(a.items, id) ? a.items[id] : 0;
  log("item", actor, { sid: t.sid, name: t.name, accountId: t.accountId }, { itemId: id, label, qty: after - before, before, after, box: true });
  if (out) noteTo(t.player, "gain", itemNote(id, n), `ได้รับ ${label} x${n}`);
  else chat(t.player, `แอดมินเก็บ ${label} x${n} ไป`, false);
  refreshBag(t.player);
  return { n, label, text: `${out ? "ให้" : "เก็บ"} ${label} x${n} ${out ? `แก่ ${charOf(t.player, t.name)}` : "เข้ากล่องแล้ว"}${n < want ? ` · ใส่ได้แค่นี้ เหลือ ${want - n} ในกล่อง` : ""}` };
}
function boxBurn(actor, p) {
  if (!isHeadP(actor)) return err("เฉพาะ Head_Admin เท่านั้น");
  if (String(p.word || "").trim() !== "ทำลาย") return err('พิมพ์คำว่า "ทำลาย" เพื่อยืนยัน');
  const list = boxItems(), n = list.reduce((s, x) => s + x.count, 0);
  if (!n) return err("กล่องว่างอยู่แล้ว");
  box.items = {};
  save("adminbox");
  const what = list.map((x) => `${x.label} x${x.count}`).join(", ");
  boxNote("burn", actor, null, "", n, { what: what.slice(0, 2000) });
  log("boxBurn", actor, null, { kinds: list.length, n, what: what.slice(0, 900) });
  return `ทำลายของในกล่อง ${list.length} ชนิด รวม ${n} ชิ้นแล้ว`;
}
const ID_RX = /^[a-z0-9_]{2,30}$/;
const ID_MSG = "รหัสต้องเป็นภาษาอังกฤษตัวเล็ก ตัวเลข หรือ _ (2-30 ตัว)";
const previewTimers = new Map();   // player.id -> timer ลองถือของ
const browsing = new Set();        // v1.9.0 player.id ที่กำลังไล่ดูในจอเกม
const camOn = new Set();           // v2.5.0 player.id ที่กล้องไล่ดูเปิดอยู่ (ชั่วคราว ไม่ผูกตัวละคร)
// v1.7.5 🖐️ ปรับการถือ: มือ ขนาด เลื่อน X/Y (ซม.) หมุน 2 แกน (องศา) · ต่อชิ้นในคลัง
const HOLD_SOCKET = { r: "SKT_RightHandSocket", l: "SKT_LeftHandSocket" };
const hnum = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
// v2.5.0 + oz เลื่อน Z (ขึ้น-ลง) · rr หมุน Z (ตะแคง)
const holdNums = (h) => ({ scale: hnum(h.scale, 0.1, 5, 1), ox: hnum(h.ox, -50, 50, 0), oy: hnum(h.oy, -50, 50, 0), oz: hnum(h.oz, -50, 50, 0), rp: hnum(h.rp, -180, 180, 0), ry: hnum(h.ry, -180, 180, 0), rr: hnum(h.rr, -180, 180, 0) });
// v1.9.0 hand "b" = 🙌 สองมือ · l2 = มือซ้าย { prop: "" (ชิ้นเดียวกัน) หรือพาธของอีกชิ้น, ขนาด/เลื่อน/หมุน แยก }
function cleanHold(h) {
  h = h || {};
  const hand = h.hand === "l" || h.hand === "b" ? h.hand : "r";
  const out = { hand, ...holdNums(h) };
  if (hand === "b") { const l = h.l2 || {}; out.l2 = { prop: isGamePath(l.prop) ? l.prop : "", ...holdNums(l) }; }
  return out;
}
// v1.9.0 ท่าตอนถือ: ท่าของชิ้นนั้น หรือ 🖐️ ท่าถือเริ่มต้น
// v2.4.0 ยังไม่ได้ตั้งท่าถือเลย: ไล่ดู/ลองถือใช้ท่าตั้งต้น (ไม่ยืนมือห้อย)
// v2.5.0 เปลี่ยนจากท่ายืนถือแก้ว (มีแก้วติดมากับท่า) เป็นท่ายื่นมือของตัวละครผู้เล่น
const DEFAULT_HOLD_POSE = "/Game/Animation/Human/Hu_BM_Inv_Mallowsweet_Offer_anm.Hu_BM_Inv_Mallowsweet_Offer_anm";
const NO_POSE = "none";   // v2.5.0 🖐️ มือเปล่า: ถือของโดยไม่เล่นท่า
const poseOk = (v) => v === NO_POSE || isGamePath(v);
const poseOf = (path) => { const e = (library.props || []).find((x) => x.path === path); return itemPose(path) || (e && e.pose) || settings.holdPose || ""; };
/** v2.27.0 ท่าที่ไอเท็มใช้ถือของชิ้นนี้จริง ("none" = มือเปล่า) · ไม่มีไอเท็มถือค้าง หรือแต่ละไอเท็มใช้คนละท่า = "" */
function itemPose(path) {
  const l = new Set();
  for (const it of Object.values(catalog)) for (const c of it.cmds || []) for (const e of c.effects || []) if (e.type === "anim" && e.keep && e.prop === path) l.add((e.clips || [])[0] || NO_POSE);
  return l.size === 1 ? [...l][0] : "";
}
const holdOf = (path) => { const e = (library.props || []).find((x) => x.path === path); return cleanHold(e && e.hold); };
// v2.5.0 ส่งตำแหน่ง/องศา/ขนาดรวมใน offset ช่องเดียว (แบบ Portkey_Fishing / หมวกของ Portkey_Props ที่หมุนได้จริงในเกม)
//        เดิมส่งองศาแยกในช่อง rotation เกมไม่อ่าน ของเลยไม่หมุน
// เกมไม่รับ offset: ถือแบบมือ + ขนาดอย่างเดียว
// v2.23.0 โมเดลของเราเอง (ไฟล์อยู่ใน portkey_models): สีของชุดนี้ต้องสั่งใส่เอง
const ownModel = (n) => `/Game/Portkey/${n}/SK_${n}.SK_${n}`, ROSE = ownModel("RoseBouquet");
/** v2.24.0 ไอเท็มถือที่สร้างให้ · จุดจับและทิศตั้งของทุกโมเดลตรงกับช่อกุหลาบ ค่าการถือจึงใช้ร่วมกันได้ */
const HANDHELD = [
  { id: "daisy_bouquet", n: "DaisyBouquet", label: "ช่อเดซี่", icon: "🌼", desc: "ช่อดอกเดซี่ขาวผูกโบว์ฟ้า สดใสเหมือนเช้าวันแรกของฤดูใบไม้ผลิ" },
  { id: "lace_parasol", n: "LaceParasol", label: "ร่มลูกไม้", icon: "🌂", desc: "ร่มลูกไม้สีครีมผูกโบว์ ของคู่ใจยามเดินเล่นริมทะเลสาบ" },
  { id: "black_umbrella", n: "BlackUmbrella", label: "ร่มสุภาพบุรุษ", icon: "☂️", desc: "ร่มผ้าดำขอบเงิน ด้ามไม้วอลนัตโค้ง เรียบหรูทุกสภาพอากาศ" },
  { id: "lace_fan", n: "LaceFan", label: "พัดลูกไม้", icon: "🪭", desc: "พัดผ้าสีน้ำเงินเข้มปักลายทอง ห้อยพู่ เหมาะกับค่ำคืนงานเต้นรำ" },
  { id: "moon_lantern", n: "MoonLantern", label: "โคมไฟดาวจันทร์", icon: "🏮", desc: "โคมทองเหลืองฉลุลายดาวและพระจันทร์ มีเทียนอยู่ข้างใน" },
  // v2.29.0 กระเป๋าถือ: hang = ห้อยตรงใต้มือ ถือแบบมือเปล่า (แขนแกว่งตามการเดิน)
  { id: "doctor_bag", n: "DoctorBag", hang: true, label: "กระเป๋าหนังทรงหมอ", icon: "💼", desc: "กระเป๋าหนังปากโครงทองเหลืองมีกุญแจล็อก แบบที่หมอและนักปรุงยาหิ้วไปเยี่ยมคนไข้" },
  { id: "velvet_bag", n: "VelvetBag", hang: true, label: "กระเป๋ากำมะหยี่ดาว", icon: "👛", desc: "กระเป๋าถือกำมะหยี่สีน้ำเงินเข้ม ปักดาวและพระจันทร์สีทอง สายโซ่ทองเหลือง" },
];
const HANG = new Set(HANDHELD.filter((x) => x.hang).map((x) => ownModel(x.n)));
const MODELS = Object.fromEntries(["RoseBouquet", ...HANDHELD.map((x) => x.n)].map((n) => { const f = (k) => `/Game/Portkey/${n}/${k}.${k}`; return [ownModel(n), { mat: f(`MI_${n}`), skin: { "Diffuse Map": f(`T_${n}_D`), "Normal Map": f(`T_${n}_N`) } }]; }));
// v2.27.0 วัสดุของหมวกมีรูปเงาของหมวกอีกแผ่น ไม่เปลี่ยน = เงาหมวกทาบบนของเราเป็นรอยดำ · รูปนี้เรียบทั้งแผ่น ใช้ร่วมกันทุกชิ้น
const FLAT = "/Game/Portkey/Shared/T_Flat_MROA.T_Flat_MROA";
/** ใส่สีให้ตัวในโลก · รูปเงาใส่ไม่ได้ = ยังใช้ได้ แค่มีรอยดำ */
function paint(o, skin) {
  for (const [n, tex] of Object.entries(skin)) if (o.setMaterialParam(0, n, tex) === false) throw new Error(`${n} refused`);
  try { if (o.setMaterialParam(0, "MROA Map", FLAT) === false) throw new Error("refused"); } catch (e) { console.warn(`[${RES}] flat shading map: ${e && e.message}`); }
}
const HAT_MAT = "/Game/RiggedObjects/Props/SortingHat/Materials/MI_SortingHat.MI_SortingHat";   // วัสดุของเกมที่เปลี่ยนรูปได้
/** ของที่ถือแบบเป็นตัวในโลกเกาะมือ (แบบโนมของ Portkey_Gnome v0.2.4): ของในมือแบบ equipProp คนอื่นเห็นโมเดลเราเป็นสีเทา */
const rides = new Map(); let rideSeq = 0;   // player.id -> { p, prop, h, area, keys, lamp }
// v2.25.0 โคมไฟส่องแสงจริง: แสงเทียนส้มอุ่นรัศมี 5 เมตร ไม่มีเงา (เงากินเครื่องที่สุด)
// v2.27.0 ดวงไฟลอยหน้าคนถือครึ่งเมตร (เดิมอยู่ในโคม: โคมมืด เสื้อกับหน้าขาวโพลน) · เทียนในเกม = 1 · แอดมินปรับด้วย /lamp
const LAMPS = { [ownModel("MoonLantern")]: { at: { x: 55, y: 15, z: 20 }, look: { temperature: 2000, radius: 500, sourceRadius: 4, specular: 0, shadows: false } } };
const LAMP = { base: 1, min: 0.1, max: 10 }, lampPower = () => { const v = Number(settings.lamp); return v >= LAMP.min && v <= LAMP.max ? v : LAMP.base; };
const areaOf = (pl) => { const at = pl.location(); return { x: at.x, y: at.y, z: at.z, area: String(at.areaId || "Overland") }; };
function rideOff(id) { const r = rides.get(id); if (!r) return; rides.delete(id); for (const k of r.keys) { try { WorldObject.destroy(k); } catch { /* หายไปแล้ว */ } } if (r.lamp) { try { Light.destroy(r.lamp); } catch { /* หายไปพร้อมโคมแล้ว */ } } }
/** ให้ของที่ถือส่องแสง · ทำไม่ได้ = ถือได้ปกติแค่ไม่มีแสง */
function lampOn(r, at) {
  const l = LAMPS[r.prop]; if (!l) return;
  const id = `${RES}-lamp-${rideSeq}`;
  try {
    const light = Light.create(id, "point", { x: at.x, y: at.y, z: at.z, ...l.look, intensity: lampPower() }); r.lamp = id; r.light = light;
    if (at.area !== "Overland") light.setVirtualWorld(0, at.area);
    if (light.attachTo(r.p, { ...l.at }) === false) throw new Error("attach refused");
  } catch (e) { console.warn(`[${RES}] lantern light: ${e && e.message}`); if (r.lamp) { try { Light.destroy(id); } catch { /* ไม่เคยเกิด */ } r.lamp = ""; r.light = null; } }
}
/** v2.27.0 /lamp 1 ความสว่างของโคม: เห็นผลทันทีทุกคนที่ถืออยู่ และจำไว้ */
function lampSet(args) {
  const v = args.length ? Number(args[0]) : NaN;
  if (!(v >= LAMP.min && v <= LAMP.max)) return [[`ความสว่างโคมไฟตอนนี้ ${lampPower()} · ปรับด้วย /lamp ตามด้วยเลข ${LAMP.min} ถึง ${LAMP.max} เช่น /lamp 2 (เทียนในเกม = 1)`, !args.length]];
  settings.lamp = Math.round(v * 100) / 100; save("settings");
  let n = 0; for (const r of rides.values()) if (r.light) { try { r.light.intensity = settings.lamp; n++; } catch (e) { console.warn(`[${RES}] lamp: ${e && e.message}`); } }
  return [[`ความสว่างโคมไฟเป็น ${settings.lamp} แล้ว${n ? ` · เห็นผลกับโคมที่ถืออยู่ ${n} อัน` : " · ถือโคมแล้วจะเห็นผล"}`, true]];
}
/** ถอดของในมือทุกแบบ */
function bare(pl) { rideOff(pl.id); try { pl.clearProp(); } catch { /* ออกไปแล้ว */ } }
/** องศาที่บันทึกไว้นับแบบของในมือ แปลงเป็นแบบของในโลก · รหัสและสูตรเดียวกับ ROTS ใน client/holdgizmo.js */
function worldAngles(h, rot) {
  const sign = { a: [-1, -1, -1], p: [-1, 1, -1], y: [1, -1, 1] }[rot] || [1, 1, 1];
  if (rot !== "b") return { pitch: h.rp * sign[0], yaw: h.ry * sign[1], roll: h.rr * sign[2] };
  const R = Math.PI / 180, cp = Math.cos(h.rp * R), sp = Math.sin(h.rp * R), cy = Math.cos(h.ry * R), sy = Math.sin(h.ry * R), cr = Math.cos(h.rr * R), sr = Math.sin(h.rr * R);
  const m = [[cp * cy, cp * sy, sp], [sr * sp * cy - cr * sy, sr * sp * sy + cr * cy, -sr * cp], [-(cr * sp * cy + sr * sy), cy * sr - cr * sp * sy, cr * cp]];
  const [x, y, z] = [0, 1, 2].map((i) => m.map((a) => a[i])), yaw = Math.atan2(x[1], x[0]), side = [-Math.sin(yaw), Math.cos(yaw)];
  return { pitch: Math.atan2(x[2], Math.hypot(x[0], x[1])) / R, yaw: yaw / R, roll: Math.atan2(z[0] * side[0] + z[1] * side[1], y[0] * side[0] + y[1] * side[1]) / R };
}
function ride(pl, prop, h) {
  rideOff(pl.id);
  const at = areaOf(pl), keys = [], base = `${RES}-hold-${++rideSeq}`, r = { p: pl, prop, h, area: at.area, keys, n: rideSeq };
  rides.set(pl.id, r);
  const make = (n, mesh, more) => {
    keys.push(`${base}-${n}`);
    const o = WorldObject.create(`${base}-${n}`, mesh, { x: at.x, y: at.y, z: at.z, yaw: 0, collision: false, streamRange: 15000, ...more });
    if (!o) throw new Error("create gave nothing");
    if (at.area !== "Overland" && typeof o.setVirtualWorld === "function") o.setVirtualWorld(0, at.area);
    return o;
  };
  try {
    const root = make("root", KIT_MESH, { scale: 0.01, physics: true, massKg: 0.1 }), o = make("item", prop, { scale: h.scale || 1, material: HAT_MAT });
    paint(o, MODELS[prop].skin);
    if (root.attachTo(pl, HOLD_SOCKET[h.hand]) === false) throw new Error("attach to hand refused");
    if (o.attachTo(root, { x: h.ox, y: h.oy, z: h.oz }, worldAngles(h, bagApi.holdRot())) === false) throw new Error("attach to root refused");
    r.root = root; r.make = make;
    lampOn(r, at);
  } catch (e) { rideOff(pl.id); throw e; }
}
// ---- v2.29.0 กระเป๋าถือห้อยตรงใต้มือ ----
// มุมมือตอนปล่อยแขนไม่มีบอกไว้: ให้เครื่องคนถือวัดเอง (client/pack.js) · แอดมินถือครั้งแรก = จำลงคลังให้ทุกคน · คนอื่นวัดได้ก่อน = ใช้กับตัวเองจนออกเกม
const hangK = new Map(); let hangWhy = "";   // player.id -> { r, l } (ชั่วคราว)
const hangDone = (prop) => !!(settings.hang && ownKey(settings.hang, prop));
function hangSet(prop, on) {
  if (!HANG.has(prop)) return;
  settings.hang = settings.hang && typeof settings.hang === "object" ? settings.hang : {};
  if (on) settings.hang[prop] = 1; else delete settings.hang[prop];
  save("settings");
}
/** หน้ากระเป๋าหันออกข้างตัว หูหิ้วอยู่บน · k = [หน้า, ขวา, บน] ของตัวคนในกรอบมือ */
function hangHold(h, k) {
  const m = h.hand === "l" ? [k[0].map((v) => -v), k[1].map((v) => -v), k[2]] : k, a = createPack.propAngles(m, bagApi.holdRot());
  return cleanHold({ ...h, rp: a.pitch, ry: a.yaw, rr: a.roll });
}
/** ติดของจิ๋ว 3 แกนเพิ่มที่จุดยึดเดิม แล้วขอให้เครื่องคนถือวัด (หายไปพร้อมของที่ถือ) */
function hangAsk(pl) {
  const r = rides.get(pl.id); if (!r || !r.root || !createPack.propAngles) return;
  try {
    const ids = [Number(r.root.id)];
    for (const [i, off] of [{ x: 45, y: 0, z: 0 }, { x: 0, y: 45, z: 0 }, { x: 0, y: 0, z: 45 }].entries()) { const o = r.make(`axis${i}`, KIT_MESH, { scale: 0.01 }); if (o.attachTo(r.root, off, { pitch: 0, yaw: 0, roll: 0 }) === false) throw new Error("attach refused"); ids.push(Number(o.id)); }
    r.ask = true; send(pl, "pkbag:hangKit", { on: true, ids, hand: r.h.hand, n: r.n });
  } catch (e) { hangWhy = String(e && e.message); console.warn(`[${RES}] hand bag kit: ${hangWhy}`); }
}
onClient("pkbag:hangFrame", (player, d) => {
  const r = rides.get(player.id); if (!r || !d || !r.ask || d.n !== r.n) return;
  r.ask = false;
  if (!createPack.okFrame(d.k)) { hangWhy = /^[a-z]{2,12}$/.test(String(d.why)) ? d.why : "odd"; for (const k of r.keys.filter((x) => /-axis\d$/.test(x))) { try { WorldObject.destroy(k); } catch { /* หายไปแล้ว */ } } return; }
  hangK.set(player.id, { ...hangK.get(player.id), [r.h.hand]: d.k }); hangWhy = "";
  const e = library.props.find((x) => x.path === r.prop);
  if (e && !hangDone(r.prop) && can(player, "library")) {
    e.hold = hangHold(cleanHold(e.hold), d.k); e.pose = itemPose(r.prop) || NO_POSE; save("library"); hangSet(r.prop, true);
    chat(player, `ตั้งมุม${e.name}ให้ห้อยตรงใต้มือแล้ว ทุกคนใช้มุมนี้ · ปรับต่อได้ด้วย 🎯`, true); holdMove(r.prop);
  }
  if (rides.get(player.id) === r) { try { carry(player, r.prop, hangDone(r.prop) ? holdOf(r.prop) : r.h); } catch { /* ถือแบบเดิมต่อ */ } }
});
/** ผู้เล่นถือไอเท็มจริง: โมเดลของเรา = ตัวในโลกเกาะมือ · ไม่ได้ หรือของในเกม = ของในมือแบบเดิม */
function carry(pl, prop, hold) {
  let h = cleanHold(hold);
  if (MODELS[prop] && h.hand !== "b") {
    const auto = HANG.has(prop) && !hangDone(prop), k = auto && (hangK.get(pl.id) || {})[h.hand];
    if (k) h = hangHold(h, k);
    try { ride(pl, prop, h); try { pl.clearProp(); } catch { /* ไม่มีของเดิม */ } if (auto && !k) hangAsk(pl); return; }
    catch (e) { console.warn(`[${RES}] hand object failed, using a prop: ${e && e.message}`); }
  }
  equipWith(pl, prop, h);
}
/** ย้ายแผนที่: ของในโลกไม่ตามไปเอง สร้างใหม่ที่แผนที่นั้น */
function rideFollow() {
  for (const r of [...rides.values()]) {
    try { if (areaOf(r.p).area !== r.area) carry(r.p, r.prop, r.h); } catch { /* กำลังโหลด รอบหน้าลองใหม่ */ }
  }
}
setInterval(() => { rideFollow(); pack.follow(); }, 2000);
function equipWith(pl, prop, hold) {
  rideOff(pl.id);
  const h = cleanHold(hold);
  if (h.hand === "b") {   // v1.9.0 🙌 สองมือ: ขวาก่อน แล้วซ้าย (ถ้าเกมถือได้ทีละชิ้น ชิ้นซ้ายจะแทนที่ชิ้นขวา)
    equipOne(pl, prop, h, "r");
    try { equipOne(pl, h.l2.prop || prop, h.l2, "l"); } catch (e) { console.warn(`[${RES}] ถือมือซ้ายไม่ได้: ${e && e.message}`); }
    return;
  }
  equipOne(pl, prop, h, h.hand);
}
function equipOne(pl, prop, h, hand) {
  const base = { socket: HOLD_SOCKET[hand], ...(MODELS[prop] ? { materials: { 0: MODELS[prop].mat } } : {}) };
  const scale = h.scale || 1;
  if (h.ox || h.oy || h.oz || h.rp || h.ry || h.rr || scale !== 1) {
    try { pl.equipProp(prop, { ...base, offset: { x: h.ox || 0, y: h.oy || 0, z: h.oz || 0, pitch: h.rp || 0, yaw: h.ry || 0, roll: h.rr || 0, scale } }); return; } catch { /* ใช้แบบพื้นฐาน */ }
    if (scale !== 1) base.scale = scale;
  }
  pl.equipProp(prop, base);
}

// v2.15.0 🎯 ถือข้างเดียวสำหรับแกนลาก (สองมือ = จับที่มือขวา)
function equipSide(pl, prop, hold, hand) {
  bare(pl);
  equipOne(pl, prop, hold, hand === "l" ? "l" : "r");
}
const gizmos = new Map();   // player.id -> { prop } กำลังปรับด้วยแกนลาก (ชั่วคราว ไม่ผูกตัวละคร)
/** v2.16.3 ของจิ๋ว (มองไม่เห็น) 4 ชิ้นติดมือ: จุดถือ + ห่างไปแกน x y z อย่างละ 45 ซม. เครื่องแอดมินอ่านตำแหน่งได้ทิศมือเอง */
const KIT_MESH = "/Game/Gameplay/Nurturing/Creatures/Meshes/Toys/SM_Sanc_BeastToy_QuidditchQuaffle.SM_Sanc_BeastToy_QuidditchQuaffle";
const kits = new Map(); let kitSeq = 0;   // player.id -> [key]
function kitDrop(id) { for (const k of kits.get(id) || []) { try { WorldObject.destroy(k); } catch { /* หายไปแล้ว */ } } kits.delete(id); }
function kitGive(player, hand) {
  kitDrop(player.id);
  const side = hand === "l" ? "l" : "r", keys = [], ids = [];
  try {
    const at = player.location(), base = `${RES}-axis-${++kitSeq}`; kits.set(player.id, keys);
    const make = (n, more) => {
      keys.push(`${base}-${n}`);
      const o = WorldObject.create(`${base}-${n}`, KIT_MESH, { x: at.x, y: at.y, z: at.z, yaw: 0, scale: 0.01, collision: false, streamRange: 3000, ...more });
      if (!o) throw new Error("create gave nothing");
      if (at.areaId && at.areaId !== "Overland" && typeof o.setVirtualWorld === "function") o.setVirtualWorld(0, at.areaId);
      ids.push(Number(o.id)); return o;
    };
    const root = make(0, { physics: true, massKg: 0.1 });
    if (root.attachTo(player, side === "l" ? "SKT_LeftHandSocket" : "SKT_RightHandSocket") === false) throw new Error("attach to hand refused");
    [{ x: 45, y: 0, z: 0 }, { x: 0, y: 45, z: 0 }, { x: 0, y: 0, z: 45 }].forEach((off, i) => { if (make(i + 1).attachTo(root, off, { pitch: 0, yaw: 0, roll: 0 }) === false) throw new Error("attach to root refused"); });
    return { hand: side, ids };
  } catch (e) { console.warn(`[${RES}] hand axis kit: ${e && e.message}`); kitDrop(player.id); return null; }   // ไม่ได้ก็คลิกลูกบอลแบบเดิม
}
const nums = (v, n, max) => (Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(x) && Math.abs(x) <= max) ? v : null);
/** ทิศมือที่เครื่องแอดมินส่งมา: เก็บเฉพาะช่องที่รู้จัก */
function cleanAxes(a) {
  if (!a || typeof a !== "object") return null;
  const rot = (v) => (["a", "s", "p", "y", "b"].includes(v) ? v : null), k = (v) => (Array.isArray(v) && v.length === 3 && v.every((x) => nums(x, 3, 1.01)) ? v : null);
  const out = {}, b = a.bones;
  if (a.loose) out.loose = true;
  if (b && Array.isArray(b.names) && b.names.length === 3 && b.names.every((n) => typeof n === "string" && /^\w{1,40}$/.test(n)) && nums(b.d, 3, 100) && k(b.k) && rot(b.rot)) out.bones = { names: b.names, d: b.d, k: b.k, rot: b.rot, pose: String(b.pose || "-").slice(0, 300) };
  const poses = Object.entries(a.poses && typeof a.poses === "object" ? a.poses : {}).filter(([p, v]) => (p === "-" || poseOk(p)) && v && k(v.k) && rot(v.rot)).slice(-200).map(([p, v]) => [p, { k: v.k, rot: v.rot }]);
  if (poses.length) out.poses = Object.fromEntries(poses);
  return out.bones || out.poses ? out : null;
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
    const nm = imageNames[rel] || IMG_NAMES[rel] || rel.split("/").pop(), at = [];
    for (const [id, it] of Object.entries(catalog)) if (it.image === rel) at.push(`ไอเท็ม ${it.label || id}`);
    for (const c of settings.categories || []) if (c.image === rel) at.push(`หมวด ${c.label}`);
    try { const sh = shopApi(); if (sh) for (const x of sh.imageUses(rel) || []) at.push(x); } catch { /* ไม่เป็นไร */ }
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
    try { const sh = shopApi(); if (sh) for (const x of sh.itemUses(id) || []) at.push(x); } catch { /* ไม่เป็นไร */ }
    const gives = (cmds) => (cmds || []).some((c) => (c.effects || []).some((e) => (e.type === "give" && e.itemId === id) || (e.type === "random" && (e.pool || []).some((r) => r.kind === "item" && r.itemId === id))));
    for (const [oid, o] of Object.entries(catalog)) if (oid !== id && gives(o.cmds)) at.push(`คำสั่งของ ${o.label || oid}`);
    for (const c of settings.categories || []) if (gives(c.cmds)) at.push(`คำสั่งของหมวด ${c.label}`);
    try { const f = farmApi(); if (f && typeof f.itemUses === "function") for (const x of f.itemUses(id) || []) at.push(`ฟาร์ม ${x}`); } catch { /* ไม่เป็นไร */ }
    if (at.length) out.push(`${it.label || id}: ${at.slice(0, 4).join(", ")}${at.length > 4 ? ` และอีก ${at.length - 4} ที่` : ""}`);
  }
  return out;
}

const extActions = {
  // ---------------- ผู้เล่น ----------------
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
    noteTo(t.player, amount > 0 ? "gain" : "taken", amount > 0 ? moneyNote(name, amount) : { label: name, qty: before - a[field] }, `${amount > 0 ? "ได้รับ" : "ถูกหัก"} ${Math.abs(amount)} ${name} (คงเหลือ ${a[field]})`, amount > 0);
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
    if (after > before) noteTo(t.player, "gain", itemNote(id, after - before), `ได้รับ ${catalog[id].label} x${after - before}`);
    else chat(t.player, `ถูกหัก ${catalog[id].label} x${before - after}`, false);
    refreshBag(t.player);
    return `${after > before ? "ให้" : "หัก"} ${catalog[id].label} x${Math.abs(after - before)} ${t.name}: ${before} → ${after}`;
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
    if (p.weight !== undefined) it.weight = intWeight(Number(p.weight) || 0);   // v2.1.0 เลขเต็ม
    if (p.maxStack !== undefined) it.maxStack = clampInt(p.maxStack, 1, 9999, 10);
    if (p.bagCap !== undefined) it.bagCap = clampInt(p.bagCap, 0, MAX_BAG_CAP, 0);   // v2.28.0 ความจุกระเป๋าแยก
    if (it.bagCap > 0) it.maxStack = 1;   // กระเป๋า = ทีละใบ
    if (p.category !== undefined && catById(p.category)) it.category = p.category;
    if (p.cmds !== undefined) it.cmds = cleanCmds(p.cmds);
    save("items");
    if (p.cmds !== undefined && JSON.stringify(before.cmds) !== JSON.stringify(it.cmds)) holdRefresh(p.id);   // v2.26.0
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
    try { const sh = shopApi(); if (sh) sh.dropItems([p.id]); } catch { /* ไม่เป็นไร */ }   // ออกจากร้าน (ขาย + รับซื้อ) ด้วย
    rememberGone([p.id]); save("settings");
    save("items");
    log("catalog", actor, null, { delete: p.id, before });
    return `ลบไอเท็ม ${before.label} (ของที่ผู้เล่นมีอยู่ยังอยู่ แต่ใช้ไม่ได้)`;
  },

  // ---------------- คลังท่าทาง / ของในมือ ----------------
  libSearch(actor, p) {
    if (!(can(actor, "library") || can(actor, "catalog"))) return err("คุณไม่มีสิทธิ์");
    const kind = LIB_KINDS.includes(p.kind) ? p.kind : "anims";
    const inLib = new Set(library[kind].map((x) => x.path)), r = libFind(kind, p);
    admin().sendToAdminUI(actor, "bag.lib", { kind, q: p.q || "", cat: String(p.cat || ""), offset: r.offset, total: r.total, count: r.count || null, book: r.book, rows: r.rows.map((x) => ({ ...x, inLib: inLib.has(x.path) })) });
    return null;
  },
  // v2.20.0 ✔ ✎ ✖ ยืนยัน / แก้ข้อมูลท่าหรือของ 1 ชิ้น · d = เฉพาะช่องที่เปลี่ยน · keep = ยังตรงตัวกรองที่เปิดอยู่ไหม
  libMark(actor, p) {
    if (!can(actor, "library")) return err("คุณไม่มีสิทธิ์");
    const kind = LIB_KINDS.includes(p.kind) ? p.kind : null, d = p.d && typeof p.d === "object" ? p.d : null, bk = kind === "anims" ? poseBook() : null;
    if (!kind || !d || !isGamePath(p.path)) return err("ข้อมูลไม่ครบ");
    if (kind === "anims" && !bk) return err("ต้องเปิด Portkey_Emote v1.7.0 ขึ้นไปก่อน");
    const who = { name: String(actor.nickname || ""), id: String(actor.accountId || actor.nickname || "") };
    const row = kind === "anims" ? bk.poseNote(who, p.path, d) : propNote(who, p.path, d);
    if (!row) return err("ไม่พบรายการนี้ในไฟล์เกม");
    // v2.20.1 also = ท่าอื่นในชุดที่ได้คำตอบเดียวกัน (Portkey_Emote v1.7.1)
    const also = Array.isArray(row.also) ? row.also.slice(0, 59) : []; delete row.also;
    const r = libFind(kind, { ...(p.find && typeof p.find === "object" ? p.find : {}), offset: 0, only: also.length ? [row.path, ...also] : row.path, after: "", before: "" });
    const keep = new Set(r.rows.map((x) => x.path)), out = (x) => ({ row: { ...x, inLib: library[kind].some((y) => y.path === x.path) }, keep: keep.has(x.path) });
    admin().sendToAdminUI(actor, "bag.libRow", { kind, ...out(row), count: r.count || null, more: also.map((q) => bk.poseInfo(q)).filter(Boolean).map(out) });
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
    const entry = { id: kind[0] + Date.now().toString(36), name, cat: libCat(p.cat || (g && g.cat)), path: pth };
    if (kind === "props" && p.hold) entry.hold = cleanHold(p.hold);   // v2.4.0 เก็บพร้อมตำแหน่ง/องศาที่ปรับในแผงไล่ดู
    if (kind === "props" && poseOk(p.pose)) entry.pose = p.pose;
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
    const was = e.pose || "";
    if (kind === "props" && p.pose !== undefined) e.pose = poseOk(p.pose) ? p.pose : "";   // v1.5.0 🖐️ ท่าตอนถือ · v2.5.0 "none" = มือเปล่า
    if (kind === "props" && p.hold !== undefined) { if (p.hold === null) delete e.hold; else e.hold = cleanHold(p.hold); hangSet(e.path, p.hold !== null); }   // v1.7.5 🖐️ ปรับการถือ · v2.29.0 แอดมินปรับกระเป๋าถือเอง = เลิกวัดมุมให้
    save("library"); if (kind === "props" && p.hold !== undefined) holdMove(e.path);
    const fit = kind === "props" && e.pose && (p.fit === true || e.pose !== was) ? holdPoseFit(e.path, e.pose) : [];   // v2.26.0
    return `บันทึก "${e.name}"${fit.length ? ` · ท่าถือของไอเท็ม ${fit.join(", ")} เปลี่ยนตามแล้ว` : ""}`;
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
    if (prop && !clips.length) { const pose = (poseOk(p.pose) && p.pose) || poseOf(prop) || DEFAULT_HOLD_POSE; if (pose !== NO_POSE && isGamePath(pose)) clips.push(pose); }   // v1.9.0 ของในมือ = อยู่ในท่าถือเสมอ · v2.4.0 ไม่มีท่า = ท่าตั้งต้น
    // v2.4.0 ลากแถบปรับการถือในแผงไล่ดู: ถือใหม่อย่างเดียว ไม่เริ่มท่าใหม่ (ท่าไม่กระตุก)
    if (prop && p.reequip && browsing.has(actor.id)) {
      bare(actor);
      try { equipWith(actor, prop, p.hold || holdOf(prop)); } catch (e) { return err(`ถือของนี้ไม่ได้: ${e.message}`); }
      return null;
    }
    const browse = !!p.browse;   // v1.9.0 ไล่ดูในจอเกม: ค้างไว้จนกว่าจะสั่งหยุด
    clearTimeout(previewTimers.get(actor.id)); previewTimers.delete(actor.id);
    bare(actor);
    if (prop) { try { equipWith(actor, prop, p.hold || holdOf(prop)); } catch (e) { return err(`ถือของนี้ไม่ได้: ${e.message}`); } }
    // v2.5.1 ⏸ ค้างท่า (freeze) = ท่าถือเล่นรอบเดียวแล้วค้าง
    if (clips.length) send(actor, "pkbag:preview", { clips, seconds, keep: browse, ...(prop && p.freeze ? { freeze: true } : {}) }); else send(actor, "pkbag:previewStop", {});
    if (browse && !camOn.has(actor.id)) { camOn.add(actor.id); send(actor, "pkbag:cam", { on: true }); }   // v2.5.0 กล้องหันหน้าตัวละคร
    if (browse) browsing.add(actor.id);   // v2.0.0 ปุ่ม ← → ↑ กดที่หน้าเมนู ADMIN (เมนูหดอยู่ ไม่ได้ปิด) ไม่ต้องผูกปุ่มในเกม
    else previewTimers.set(actor.id, setTimeout(() => { previewTimers.delete(actor.id); bare(actor); holdBack(actor); }, seconds * 1000 + 300));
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
    bare(actor);
    kitDrop(actor.id); if (gizmos.delete(actor.id)) send(actor, "pkbag:gizmo", { on: false });
    send(actor, "pkbag:previewStop", {});
    if (browsing.delete(actor.id)) send(actor, "pkbag:browse", { on: false });
    if (camOn.delete(actor.id)) send(actor, "pkbag:cam", { on: false });
    holdBack(actor);   // v2.27.0 ลองของเสร็จ = ของที่ถือค้างอยู่กลับมาในมือ ตามค่าที่เพิ่งบันทึก
    return null;
  },
  // v2.5.0 🎥 กล้องในแผงไล่ดู: ทั้งตัว / ครึ่งตัว · ซูม · หมุนตัว
  cam(actor, p) {
    if (!(can(actor, "library") || can(actor, "catalog"))) return err("คุณไม่มีสิทธิ์");
    const d = {};
    if (p.mode === "full" || p.mode === "half") d.mode = p.mode;
    if (Number.isFinite(Number(p.zoom)) && p.zoom !== undefined && p.zoom !== "") d.zoom = Math.max(0.4, Math.min(2, Number(p.zoom)));
    const turn = Number(p.turn) || 0;
    if (turn) d.turn = Math.max(-90, Math.min(90, turn));
    camOn.add(actor.id);
    send(actor, "pkbag:cam", { on: true, ...d });
    return null;
  },
  // v2.15.0 🎯 ปรับด้วยแกนลากในเกม (เปิดจากแผงไล่ดูของในมือ · client/holdgizmo.js)
  gizmoStart(actor, p) {
    if (!can(actor, "library")) return err("คุณไม่มีสิทธิ์");
    if (!isGamePath(p.prop) || !browsing.has(actor.id)) return err("ต้องเปิดไล่ดูของในมือก่อน");
    const hold = cleanHold(p.hold), pose = poseOk(p.pose) ? p.pose : "", ent = library.props.find((x) => x.path === p.prop);
    try { equipSide(actor, p.prop, hold, hold.hand); } catch (e) { return err(`ถือของนี้ไม่ได้: ${e.message}`); }
    gizmos.set(actor.id, { prop: p.prop });
    const mids = settings.holdMids || {}, defPose = poseOf(p.prop) || DEFAULT_HOLD_POSE;   // v2.27.0 ท่าตั้งต้น = ท่าที่ไอเท็มใช้จริง
    send(actor, "pkbag:gizmo", { on: true, name: String(p.name || (ent && ent.name) || "").slice(0, 80), inLib: !!ent, hold, pose, defPose: defPose === NO_POSE ? "" : defPose, kit: kitGive(actor, hold.hand), frozen: !!p.frozen,
      poses: (library.anims || []).map((a) => ({ path: a.path, name: a.name })), axes: settings.handAxes || {}, mid: ownKey(mids, p.prop) ? mids[p.prop] : null });
    admin().sendToAdminUI(actor, "bag.gizmo", { on: true });   // ซ่อนแผงไล่ดูระหว่างปรับ
    return null;
  },
  // v1.9.0 🖐️ ท่าถือเริ่มต้น (ใช้กับของในมือที่ยังไม่ได้ตั้งท่าถือ)
  holdPoseSave(actor, p) {
    if (!can(actor, "library")) return err("คุณไม่มีสิทธิ์");
    settings.holdPose = poseOk(p.pose) ? p.pose : "";
    save("settings");
    return settings.holdPose ? "ตั้งท่าถือเริ่มต้นแล้ว" : "ไม่ใช้ท่าถือเริ่มต้น";
  },

  // ---------------- คลังรูป ----------------
  imagesRescan(actor) {
    if (!(can(actor, "images") || can(actor, "catalog"))) return err("คุณไม่มีสิทธิ์");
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
    try { const sh = shopApi(); if (sh) sh.dropItems([...gone]); } catch { /* ไม่เป็นไร */ }
    save("items");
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
    settings.currency = String(p.currency || settings.currency).slice(0, 20);
    settings.giveRangeM = num(p.giveRangeM, 1, 100, settings.giveRangeM);
    if (p.galleonName !== undefined) settings.galleonName = String(p.galleonName || settings.galleonName).slice(0, 20);
    if (p.moneyRangeM !== undefined) settings.moneyRangeM = num(p.moneyRangeM, 0.5, 20, settings.moneyRangeM);
    if (p.bagScale !== undefined) settings.bagScale = Math.trunc(num(p.bagScale, 30, 100, settings.bagScale));
    if (p.bagTone === "dark" || p.bagTone === "house") settings.bagTone = p.bagTone;
    if (p.look && typeof p.look === "object") { settings.look = p.look; settings.look = lookOf(); }
    settings.openAnim = p.openAnim !== false;
    if (p.hotCd !== undefined) settings.hotCd = num(p.hotCd, 0, 600, settings.hotCd);
    const okKey = (v) => /^((ctrl|shift)\+)?[a-z0-9]{1,10}$/.test(v); // v2.6.1 ปุ่มคู่ ctrl+1 / shift+1
    // v2.8.1 ปุ่มที่ใช้ไม่ได้ (เช่นพิมพ์ตอนคีย์บอร์ดเป็นภาษาไทย / alt+) คงค่าเดิม แต่แจ้งแอดมินว่าช่องไหนไม่ถูกบันทึก (เดิมเงียบ)
    const rejected = [];
    if (p.keys && typeof p.keys === "object") {
      for (const k of ["bag"]) {
        const v = String(p.keys[k] || "").trim().toLowerCase();
        if (okKey(v)) settings.keys[k] = v; else if (v !== settings.keys[k]) rejected.push(`ปุ่มเปิดกระเป๋า "${v}"`);
      }
      if (Array.isArray(p.keys.hot)) {
        settings.keys.hot = settings.keys.hot.map((old, i) => {
          const v = String(p.keys.hot[i] || "").trim().toLowerCase();
          if (okKey(v)) return v;
          if (v !== old) rejected.push(`ช่อง ${i + 1} "${v}"`);
          return old;
        });
      }
    }
    save("settings");
    log("settings", actor, null, { resource: RES, before, after: settings, ...(rejected.length ? { rejectedKeys: rejected } : {}) });
    broadcastMe();
    if (rejected.length) {
      console.log(`[${RES}] settingsSave: key value(s) rejected, kept old: ${rejected.join(", ")}`);
      return err(`บันทึกแล้ว แต่ปุ่มนี้ใช้ไม่ได้ คงค่าเดิมไว้: ${rejected.join(", ")} · ใช้ได้แค่ a-z 0-9 ctrl+X shift+X (สลับคีย์บอร์ดเป็นภาษาอังกฤษก่อนพิมพ์)`);
    }
    return "บันทึกตั้งค่ากระเป๋าแล้ว";
  },
};

// v1.9.0 ปุ่ม ← → ↑ ระหว่างไล่ดูในจอเกม → ส่งต่อให้หน้าเมนู
onClient("pkbag:browseOp", (player, d) => {
  if (!browsing.has(player.id) || !d || !["prev", "next", "search"].includes(d.op)) return;
  try { admin().sendToAdminUI(player, "bag.browse", { op: d.op }); } catch { /* ไม่เป็นไร */ }
});
// v2.15.0 🎯 แกนลากของในมือ: รับเฉพาะแอดมินที่เปิดอยู่
const gizmoOf = (player) => (can(player, "library") ? gizmos.get(player.id) : null);
onClient("pkbag:gizmoHand", (player, d) => {   // เปลี่ยนมือ = ถือใหม่ที่อีกข้าง
  const g = gizmoOf(player); if (!g || !d) return;
  try { equipSide(player, g.prop, cleanHold(d.hold), d.hand); } catch (e) { console.warn(`[${RES}] gizmo hand: ${e && e.message}`); }
  send(player, "pkbag:gizmoKit", kitGive(player, d.hand) || {});
});
onClient("pkbag:gizmoAxes", (player, d) => {   // จำทิศมือ / กลางของ จากที่แอดมินคลิก
  const g = gizmoOf(player); if (!g || !d) return;
  const axes = (d.hand === "r" || d.hand === "l") && cleanAxes(d.axes), mid = nums(d.mid, 3, 150);
  if (axes) settings.handAxes = { ...(settings.handAxes || {}), [d.hand]: axes };
  if (mid) { const rest = Object.entries(settings.holdMids || {}).filter(([k]) => k !== g.prop).slice(-499); settings.holdMids = Object.fromEntries([...rest, [g.prop, mid]]); }
  if (axes || mid) save("settings");
});
onClient("pkbag:gizmoDone", (player, d) => {
  const g = gizmos.get(player.id); if (!g || !d) return;
  gizmos.delete(player.id); kitDrop(player.id);
  const out = { on: false, prop: g.prop, save: false };
  if (d.save === true && can(player, "library")) {
    const hold = cleanHold(d.hold), pose = poseOk(d.pose) ? d.pose : "", ent = library.props.find((x) => x.path === g.prop);
    if (hold.hand === "b") hold.l2 = { prop: "", ...holdNums(hold) };   // สองมือ = ค่าเดียวกันทั้งสองข้าง (แบบแผงไล่ดู)
    Object.assign(out, { save: true, hold, pose });
    if (ent) { extActions.libSave(player, { kind: "props", id: ent.id, hold, pose, fit: true }); out.saved = ent.name; }
  } else if (d.failed) out.failed = true;
  try { admin().sendToAdminUI(player, "bag.gizmo", out); admin().refreshMenus(); } catch { /* ปิดเมนูไปแล้ว */ }
});
// ---------------------------------------------------------------------
// v2.23.0 ช่อกุหลาบ: ใส่โมเดลเข้าคลังของในมือ + ผูกกับไอเท็ม "ดอกกุหลาบ" ที่มีอยู่ (ครั้งเดียว สำรองคำสั่งเดิมไว้ก่อน)
// ---------------------------------------------------------------------
const ROSE_FILE = path.join(DATA_DIR, "before-rose.json");
let roseWhy = "";
function roseItem() {
  let l = Object.entries(catalog).filter(([, it]) => it && String(it.label || "").trim() === "ดอกกุหลาบ");
  if (l.length > 1) l = l.filter(([, it]) => String(it.desc || "").includes("คนพิเศษ"));
  return l.length === 1 ? l[0][0] : (roseWhy = l.length ? "มีไอเท็มชื่อ ดอกกุหลาบ หลายชิ้น" : "ไม่พบไอเท็มชื่อ ดอกกุหลาบ ชิ้นเดียวที่แน่ใจ", "");
}
function roseSetup() {
  if (settings.rose) return;   // ใส่แล้ว หรือแอดมินคืนค่าเดิมแล้ว = ไม่ทำซ้ำ
  const id = roseItem(), old = id ? catalog[id].cmds || [] : [], only = (c) => c.effects.every((e) => e.type === "anim" || e.type === "msg");
  // คำสั่งถือ/เล่นท่าที่มีอยู่ (หรือคำสั่งเปล่า) = เปลี่ยนเป็นถือช่อนี้ · คำสั่งที่มีผลอื่น (เพิ่มเลือด ให้ของ) ไม่แตะ
  const at = old.findIndex((c) => only(c) && (!c.effects.length || c.effects.some((e) => e.type === "anim"))), was = at >= 0 ? old[at].effects.find((e) => e.type === "anim") : null;
  if (!library.props.some((x) => x.path === ROSE)) {
    const h = holdOf((was && was.prop) || "");   // ดอกเดิมเคยปรับองศาไว้ = เริ่มจากมือและองศานั้น
    library.props.push({ id: "p_rosebouquet", name: "ช่อกุหลาบ", cat: "อื่น ๆ", path: ROSE, hold: cleanHold({ hand: h.hand === "l" ? "l" : "r", rp: h.rp, ry: h.ry, rr: h.rr }) });
    save("library");
  }
  if (!id) return;
  if (old.some((c) => c.effects.some((e) => e.prop === ROSE))) { settings.rose = { item: id, status: "on" }; save("settings"); return; }   // ผูกไว้แล้ว: ไม่ทับไฟล์สำรอง
  if (at < 0 && old.length >= MAX_CMDS) { roseWhy = "ไอเท็มมีคำสั่งเต็มแล้ว"; return; }
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(ROSE_FILE, JSON.stringify({ at: new Date().toISOString(), itemId: id, cmds: old }, null, 1)); }
  catch (e) { roseWhy = `สำรองค่าเดิมไม่ได้ (${e && e.message})`; console.error(`[${RES}] rose: backup failed, nothing changed: ${e && e.message}`); return; }
  const fx = { type: "anim", clips: was && was.keep && was.clips.length ? was.clips : [DEFAULT_HOLD_POSE], prop: ROSE, seconds: 10, keep: true };
  const cmd = at >= 0 ? { ...old[at], name: "ถือ", consume: 0, effects: [fx, ...old[at].effects.filter((e) => e.type === "msg")] } : { id: "rosehold", name: "ถือ", consume: 0, cooldown: 0, closeBag: true, effects: [fx] };
  catalog[id].cmds = cleanCmds(at >= 0 ? old.map((c, i) => (i === at ? cmd : c)) : [cmd, ...old]);
  settings.rose = { item: id, status: "on" };
  save("items"); save("settings");
  console.log(`[${RES}] rose bouquet set on item ${id}`);
}
function roseCheck() {
  const st = settings.rose, it = st && catalog[st.item], on = !!it && (it.cmds || []).some((c) => (c.effects || []).some((e) => e.type === "anim" && e.prop === ROSE && e.keep));
  let mv = ""; try { mv = String(Exports.get("portkey_models", "api").version || ""); } catch { /* รุ่นเก่า หรือยังไม่เปิด */ }
  const h = holdOf(ROSE), ent = library.props.some((x) => x.path === ROSE);
  return [
    [`Portkey_Bag v${VERSION} · portkey_models ${mv ? `v${mv} พร้อม` : "ยังไม่ใช่รุ่นที่มีช่อกุหลาบ พิมพ์ restart portkey_models"}`, !!mv],
    st && st.status === "undone" ? ["ไอเท็มดอกกุหลาบ: คืนค่าเดิมแล้ว", true] : on ? [`ไอเท็ม ${it.label}: คลิกขวา > ถือ ได้แล้ว`, true] : [`ไอเท็มดอกกุหลาบ: ยังไม่ได้ใส่ช่อ${st ? " (คำสั่งถูกแก้ทีหลัง)" : ` (${roseWhy})`}`, false],
    [`คลังของในมือ: ${ent ? `มี ช่อกุหลาบ · มือ${h.hand === "l" ? "ซ้าย" : h.hand === "b" ? "สองข้าง" : "ขวา"} ขนาด ${h.scale}` : "ไม่มี ช่อกุหลาบ"} · ถืออยู่ตอนนี้ ${[...rides.values()].filter((r) => r.prop === ROSE).length} คน`, ent],
  ];
}
function roseUndo() {
  if (!settings.rose || settings.rose.status !== "on") return [["ไม่มีอะไรให้คืนค่า", false]];
  const b = readJson(ROSE_FILE, null), it = b && catalog[b.itemId];
  if (!it || !Array.isArray(b.cmds)) return [["คืนค่าไม่ได้: ไม่พบไฟล์สำรองหรือไอเท็ม", false]];
  it.cmds = cleanCmds(b.cmds); settings.rose.status = "undone";
  save("items"); save("settings");
  for (const p of allOnline()) { const h = holding.get(p.id); if (h && h.itemId === b.itemId) holdStop(p); }
  try { admin().refreshMenus(); } catch { /* เมนูยังไม่พร้อม */ }
  return [["คืนคำสั่งเดิมของดอกกุหลาบแล้ว", true]];
}
/** v2.26.0 เปลี่ยนท่าของคำสั่ง "ถือค้าง" ทุกไอเท็มที่ถือของชิ้นนี้ให้ตรงกับท่าที่ใช้ปรับตำแหน่ง · คืนชื่อไอเท็มที่เปลี่ยน */
function holdPoseFit(prop, pose) {
  const clips = pose === NO_POSE ? [] : [pose], names = [];
  for (const [id, it] of Object.entries(catalog)) {
    let hit = false;
    for (const c of it.cmds || []) for (const e of c.effects || []) if (e.type === "anim" && e.keep && e.prop === prop && String(e.clips) !== String(clips)) { e.clips = [...clips]; hit = true; }
    if (hit) { names.push(it.label || id); holdRefresh(id); }
  }
  if (names.length) save("items");
  return names;
}
/** v2.27.0 คนที่ถือของชิ้นนี้ค้างอยู่ได้ตำแหน่งใหม่ทันที (คนที่กำลังไล่ดู / ลากแกนอยู่ไม่แตะ) */
function holdMove(prop) { for (const p of allOnline()) holdBack(p, prop); }
/** วางของที่ถือค้างอยู่กลับเข้ามือตามค่าล่าสุดในคลัง (only = เฉพาะของชิ้นนี้) */
function holdBack(p, only) {
  const h = holding.get(p.id); if (!h || browsing.has(p.id) || gizmos.has(p.id)) return;
  const c = ((catalog[h.itemId] || {}).cmds || []).find((x) => x.id === h.cmd), fx = c && c.effects.find((e) => e.type === "anim" && e.keep && e.prop);
  if (fx && (!only || fx.prop === only)) { try { carry(p, fx.prop, holdOf(fx.prop)); } catch (e) { console.warn(`[${RES}] hold move: ${e && e.message}`); } }
}
/** คนที่ถือไอเท็มนี้อยู่ได้ท่าใหม่ทันที ไม่ต้องกด X แล้วถือใหม่ */
function holdRefresh(id) {
  const it = catalog[id]; if (!it) return;
  for (const p of allOnline()) {
    const h = holding.get(p.id), c = h && h.itemId === id && (it.cmds || []).find((x) => x.id === h.cmd), fx = c && c.effects.find((e) => e.type === "anim" && e.keep);
    if (fx) send(p, "pkbag:hold", { on: true, label: it.label, icon: it.icon || "", image: imgUrl(it.image), clips: fx.clips, still: !!fx.still });
  }
}
/** v2.26.0 ของถือ 6 ชิ้นที่ยังเป็นท่ายื่นมือ (ท่าที่ระบบตั้งให้): ใช้ท่าที่แอดมินบันทึกไว้ในคลัง ไม่มีก็ใช้ท่าเดียวกับดอกกุหลาบ · ทำครั้งเดียว */
function handheldPose() {
  if (settings.handheldPose) return;
  const own = (l) => l.length === 1 && l[0] !== DEFAULT_HOLD_POSE, it = settings.rose && catalog[settings.rose.item];
  const rose = ((it && it.cmds) || []).flatMap((c) => c.effects).find((e) => e.type === "anim" && e.keep && e.prop === ROSE);
  let n = 0;
  for (const x of HANDHELD) {
    const prop = ownModel(x.n), lib = library.props.find((e) => e.path === prop), saved = lib && lib.pose && lib.pose !== NO_POSE ? [lib.pose] : [];
    const clips = own(saved) ? saved : rose && own(rose.clips) ? rose.clips : null;
    if (!clips) continue;
    for (const c of (catalog[x.id] || {}).cmds || []) for (const e of c.effects) if (e.type === "anim" && e.keep && e.prop === prop && String(e.clips) === DEFAULT_HOLD_POSE) { e.clips = [...clips]; n++; }
  }
  if (n) save("items");
  if (rose && own(rose.clips)) { settings.handheldPose = 1; save("settings"); }
}
/** v2.30.0 ไอเท็มใบเหี่ยว (ฟาร์มสร้างให้ ใช้อีโมจิ 🍂) ยังไม่มีรูป = ใส่รูปใบเหี่ยวแบบที่ 1 ให้ (ครั้งเดียว · แอดมินเปลี่ยนรูปแล้ว = ไม่แตะ) */
const LEAF_ITEM = "herb_withered_leaf", LEAF_IMG = "shipped/withered_leaf_01.webp";
function leafImageSetup() {
  const done = settings.leafImg = settings.leafImg === true;
  if (done) return;
  const it = catalog[LEAF_ITEM];
  if (!it) return;   // ยังไม่มีไอเท็ม: รอฟาร์มสร้าง (ฟาร์ม 3.15.0 ใส่รูปให้ตอนสร้าง)
  if (!it.image) { it.image = LEAF_IMG; save("items"); log("catalog", null, null, { item: LEAF_ITEM, image: LEAF_IMG, by: "update" }); }
  settings.leafImg = true; save("settings");
}
/** v2.24.0 สร้างไอเท็มถือ 6 ชิ้น + ใส่คลังของในมือ ชิ้นละครั้งเดียว (แอดมินลบหรือแก้แล้ว = ไม่ทำซ้ำ) */
function handheldSetup() {
  // v2.25.0 v2.24.0 ใส่รูปไว้ใน ui/img ซึ่งตัวอัปเดตไม่ก๊อปไปที่เซิร์ฟ: ชี้ไปที่ใหม่ (รูปที่แอดมินเปลี่ยนเองไม่แตะ)
  let moved = 0; for (const x of HANDHELD) { const it = catalog[x.id], old = `img/items/${x.id}.webp`; if (it && it.image === old && !imageInLib(old)) { it.image = `shipped/${x.id}.webp`; moved++; } }
  if (moved) save("items");
  const done = settings.handheld = settings.handheld && typeof settings.handheld === "object" ? settings.handheld : {};
  let n = 0;
  for (const x of HANDHELD) {
    if (ownKey(done, x.id)) continue;
    const prop = ownModel(x.n), isNew = !catalog[x.id];
    if (!library.props.some((e) => e.path === prop)) { library.props.push({ id: `p_${x.id}`, name: x.label, cat: "อื่น ๆ", path: prop, hold: cleanHold({ ...holdOf(ROSE), scale: 1 }), ...(x.hang ? { pose: NO_POSE } : {}) }); save("library"); }   // เริ่มจากค่าของช่อกุหลาบที่ปรับไว้
    if (isNew) {
      if (!bagApi.ensureItem(x.id, { label: x.label, icon: x.icon, image: `shipped/${x.id}.webp`, desc: x.desc })) continue;
      catalog[x.id].cmds = cleanCmds([{ id: "hold", name: "ถือ", consume: 0, effects: [{ type: "anim", clips: x.hang ? [] : [DEFAULT_HOLD_POSE], prop, seconds: 10, keep: true }] }]);
      n++;
    } else console.warn(`[${RES}] item ${x.id} already exists: left as it is`);
    done[x.id] = 1;
  }
  if (n) { save("items"); console.log(`[${RES}] ${n} hand-held items added`); }
  save("settings");
}
/** v2.27.0 เลิกใช้นาฬิกาพก (โซ่แกว่งไม่ได้): เอาไอเท็มที่ระบบสร้าง ของในมือ และของที่ผู้เล่นมีออก ครั้งเดียว · รหัสนี้เป็นไอเท็มอื่นของแอดมิน = ไม่แตะ */
function watchGone() {
  if (settings.watchGone) return;
  const id = "pocket_watch", prop = ownModel("PocketWatch"), it = catalog[id], ours = !!it && !!(settings.handheld || {})[id] && (it.cmds || []).some((c) => c.effects.some((e) => e.prop === prop));
  library.props = library.props.filter((x) => x.path !== prop); save("library");
  if (ours) {
    delete catalog[id]; let n = 0;
    for (const a of Object.values(accounts)) {
      if (!a || !a.items || !ownKey(a.items, id)) continue;
      n += Math.max(0, Number(a.items[id]) || 0); delete a.items[id];
      if (Array.isArray(a.fav)) a.fav = a.fav.filter((x) => x !== id);
      if (Array.isArray(a.hot)) a.hot = a.hot.map((x) => (x === id ? null : x));
    }
    try { const sh = shopApi(); if (sh) sh.dropItems([id]); } catch { /* ร้านยังไม่เปิด */ }
    rememberGone([id]); save("items"); save("players");
    log("catalog", null, null, { delete: id, before: it, moved: n });
    console.log(`[${RES}] pocket watch removed (players had ${n})`);
  }
  settings.watchGone = 1; save("settings");
}
const poseName = (c) => (!c ? "มือเปล่า" : (library.anims.find((a) => a.path === c) || {}).name || (c === DEFAULT_HOLD_POSE ? "ยื่นมือ" : c.split(".").pop()));
function handheldCheck() {
  let mv = ""; try { mv = String(Exports.get("portkey_models", "api").version || ""); } catch { /* ยังไม่เปิด */ }
  const [a, b, c] = mv.split(".").map(Number), fresh = a > 1 || (a === 1 && (b > 0 || c >= 11));
  // v2.27.0 ตำแหน่งที่ลาก 🎯 ไว้ใช้คนละท่ากับไอเท็ม = ของเอียงตอนถือจริง
  const off = library.props.filter((e) => e.pose && MODELS[e.path] && itemPose(e.path) && itemPose(e.path) !== e.pose);
  const bad = HANDHELD.filter((x) => !(catalog[x.id] && (catalog[x.id].cmds || []).some((k) => k.effects.some((e) => e.prop === ownModel(x.n) && e.keep)))), pic = HANDHELD.filter((x) => !imageInLib(`shipped/${x.id}.webp`));
  return [
    [`Portkey_Bag v${VERSION} · portkey_models ${mv ? `v${mv}` : "ไม่พบ"}${fresh ? " พร้อม" : " ต้องเป็น 1.0.11 พิมพ์ restart portkey_models"}`, fresh],
    [bad.length ? `ไอเท็มที่ถือไม่ได้ (ถูกลบหรือแก้คำสั่ง): ${bad.map((x) => x.label).join(", ")}` : `ไอเท็มถือได้ครบ ${HANDHELD.length} ชิ้น: ${HANDHELD.map((x) => x.label).join(", ")}`, !bad.length],
    ...HANDHELD.concat(settings.rose && catalog[settings.rose.item] ? [{ id: settings.rose.item, label: catalog[settings.rose.item].label }] : []).flatMap((x) => { const fx = ((catalog[x.id] || {}).cmds || []).flatMap((k) => k.effects).find((e) => e.type === "anim" && e.keep); return fx ? [[x.label, `${poseName(fx.clips[0])} (${fx.still ? "ค้างนิ่ง" : "ขยับ"})`]] : []; })
      .reduce((l, [name, t]) => { const g = l.find((y) => y[0] === t); if (g) g[1].push(name); else l.push([t, [name]]); return l; }, []).map(([t, l]) => [`ท่า ${t}: ${l.join(", ")}`, true]),   // v2.26.0
    ...off.map((e) => [`${e.name}: ปรับตำแหน่งไว้ด้วยท่า ${poseName(e.pose === NO_POSE ? "" : e.pose)} แต่ไอเท็มใช้ท่า ${poseName(itemPose(e.path) === NO_POSE ? "" : itemPose(e.path))} ของอาจเอียง เปิด 🎯 แล้วบันทึกใหม่`, false]),
    ...HANDHELD.filter((x) => x.hang && catalog[x.id]).map((x) => (hangDone(ownModel(x.n)) ? [`${x.label}: ตั้งมุมห้อยใต้มือแล้ว`, true] : [`${x.label}: ยังไม่ได้ตั้งมุม ให้แอดมินถือแล้วยืนนิ่ง 3 วินาที${hangWhy ? ` (รอบก่อนวัดไม่ได้: ${hangWhy})` : ""}`, false])),   // v2.29.0
    [`ความสว่างโคมไฟ ${lampPower()} (ปรับด้วย /lamp)`, true],
    [pic.length ? `ไม่พบรูป: ${pic.map((x) => x.label).join(", ")}` : "รูปไอเท็มครบ", !pic.length],
  ];
}
const KIT_TXT = { ok: "ได้", nokit: "ไม่ได้ (เซิร์ฟสร้างของจิ๋วไม่ได้)", missing: "ไม่ได้ (ของจิ๋วไม่มาถึงเครื่อง)", far: "ไม่ได้ (ของจิ๋วไม่ติดมือ)", odd: "ไม่ได้ (ระยะเพี้ยน)", still: "ไม่ได้ (ไม่หมุนตามมือ)", differs: "ไม่ตรงกับที่คลิก ใช้ที่คลิก" };
// /holdcheck: เครื่องนี้ปรับของในมือได้ไหม และจำทิศมือไว้หรือยัง
Events.on("chatCommand", (player, message, command, args) => {
  const c = String(command || "").replace(/^\//, "").toLowerCase();
  if (c === "code") {   // v2.35.0 · v2.39.0 พิมพ์ /code เฉยๆ = เปิดหน้าต่างกรอกโค้ด
    const word = String((Array.isArray(args) && args.length ? args[0] : String(message || "").trim().split(/\s+/)[1]) || "").trim();
    if (word) { const [t, good] = gifts.redeem(player, word); chat(player, t, good); } else send(player, "pkbag:ui", { view: "code", data: {} });
  }
  if (c === "holdcheck") send(player, "pkbag:holdcheck", {});
  if ((c === "rosecheck" || c === "roseundo") && can(player, "catalog")) { for (const [t, good] of c === "rosecheck" ? roseCheck() : roseUndo()) reply(player, t, good); }
  if (c === "fashioncheck" && can(player, "catalog")) for (const [t, good] of handheldCheck()) reply(player, t, good);
  if (c === "lamp" && can(player, "catalog")) for (const [t, good] of lampSet(Array.isArray(args) && args.length ? args.map(String) : String(message || "").trim().split(/\s+/).slice(1))) reply(player, t, good);
  if (c === "bagstore") {   // v2.28.0 เช็กกระเป๋าแยกของตัวเอง
    const ac = acct(player), bags = Object.keys(ac.items).filter((id) => bagCap(id) > 0);
    reply(player, `[Portkey_Bag v${VERSION}] กระเป๋าแยก: ${bags.length ? `${bags.length} ใบ` : "ยังไม่มี"} · เป้นักเดินทาง ${catalog.travel_pack ? `ความจุ ${bagCap("travel_pack")} หนัก ${itemWeight("travel_pack")}` : "ไม่มีในคลังไอเท็ม"}`, bags.length > 0 || bagCap("travel_pack") > 0);
    for (const id of bags) {
      const st = storeOf(ac, id) || {}, list = Object.entries(st).filter(([, n]) => n > 0).map(([x, n]) => `${catalog[x]?.label || x} x${n}`);
      reply(player, `${catalog[id].label}: ${storeWeight(st)} / ${bagCap(id)} · ${list.length ? list.join(", ") : "ว่าง"}`, true);
    }
  }
  if (c === "packcheck" && can(player, "catalog")) for (const [t, good] of pack.check(player)) reply(player, t, good);
  if (c === "pack" && can(player, "library")) for (const [t, good] of pack.adjust(player, Array.isArray(args) && args.length ? args.map(String) : String(message || "").trim().split(/\s+/).slice(1))) reply(player, t, good);
});
onClient("pkbag:holdcheck", (player, d) => {
  d = d || {};
  const hand = (k, t) => { const a = (settings.handAxes || {})[k]; return `${t}: ${d[k] ? "พบ" : "ไม่พบ"} · กระดูก ${Math.max(0, Math.round(Number(d[`b${k}`]) || 0))}/5 · ทิศ ${a ? (a.bones ? "จำแล้ว 1 ท่า" : `จำแล้ว ${Object.keys(a.poses || {}).length} ท่า`) : "ยังไม่ได้หา"}`; };
  for (const t of [`Portkey_Bag v${VERSION} · ขยับของ ${d.move ? "ได้" : "ไม่ได้"} · กล้อง ${d.cam ? "ได้" : "ไม่ได้"} · แกนลาก ${d.open ? "เปิดอยู่" : "ปิดอยู่"}`, `กล้องแกนลาก: ${d.saw === "yes" ? "ขึ้นจอแล้ว" : d.saw === "no" ? "ไม่ขึ้นจอ" : "ยังไม่เคยเปิด"} · ดึงกลับ ${Math.max(0, Math.round(Number(d.pulls) || 0))} ครั้ง${d.cal && typeof d.cal === "object" ? ` · หาทิศล่าสุดคลาด ${Math.abs(Number(d.cal.off) || 0).toFixed(1)} ซม. แบบ ${String(d.cal.rot || "?").slice(0, 2)}${d.cal.flip ? " กลับด้าน" : ""}` : ""} · เกมบอกทิศเอง: ${KIT_TXT[d.auto] || "ยังไม่ได้ลอง"}`, hand("r", "มือขวา"), hand("l", "มือซ้าย")]) { try { player.sendChat(t); } catch { /* ออกไปแล้ว */ } }
});
// ---------------------------------------------------------------------
// คำขอจากฝั่งผู้เล่น
// ---------------------------------------------------------------------
onClient("pkbag:hello", (player) => { acct(player); pushBag(player); });
onClient("pkbag:open", (player) => { openBags.add(player.id); openBag(player); });
onClient("pkbag:closed", (player) => { openBags.delete(player.id); subOpen.delete(player.id); });
// v2.28.0 ย้ายของระหว่างกระเป๋าหลักกับกระเป๋าแยก { bag, itemId, qty, dir: "in" | "out" }
onClient("pkbag:store", (player, p) => {
  if (!p) return;
  const a = acct(player), bag = String(p.bag || ""), id = String(p.itemId || ""), n = clampInt(p.qty, 0, 1e6, 0), dir = p.dir === "out" ? "out" : "in";
  const why = storeMove(a, bag, id, n, dir);
  if (why) { msg(player, why, false); return refreshBag(player); }
  const label = catalog[id].label || id, bl = catalog[bag].label || bag;
  msg(player, dir === "in" ? `ย้าย ${label} x${n} ไป${bl}` : `ย้าย ${label} x${n} กลับกระเป๋าหลัก`);
  refreshBag(player);
});
onClient("pkbag:subClose", (player) => { if (subOpen.delete(player.id)) refreshBag(player); });

// ใช้คำสั่งคลิกขวา { itemId, cmd: "i:use" } (ไม่ส่ง cmd = คำสั่งแรก)
onClient("pkbag:code", (player, d) => {   // v2.39.0 ปุ่ม "รับของ" ในหน้าต่างกรอกโค้ด
  const [text, ok, name] = gifts.redeem(player, String((d && d.code) || "").slice(0, 40));
  send(player, "pkbag:codeDone", { ok, text: ok ? `ได้รับ ${name} แล้ว` : text });
});
onClient("pkbag:holdStop", (player) => { holdStop(player); });   // v2.10.0 กด X เลิกถือ
onClient("pkbag:use", (player, p) => { if (p && typeof p.itemId === "string") runCmd(player, p.itemId, typeof p.cmd === "string" ? p.cmd : ""); });
onClient("pkbag:useHot", (player, p) => {
  const slot = Math.trunc(Number(p && p.slot));
  if (!(slot >= 0 && slot < HOT_SLOTS)) return;
  const a = acct(player);
  const id = a.hot[slot];
  if (!id || !a.items[id]) return msg(player, `ช่องลัด ${slot + 1} ว่าง`, false);
  // v2.6.0 คูลดาวน์ของช่องลัด (รวมทุกช่อง)
  const k = acctKey(player), wait = (hotReady.get(k) || 0) - Date.now();
  if (wait > 0) return msg(player, `ช่องลัดใช้ได้อีกครั้งใน ${Math.ceil(wait / 1000)} วินาที`, false);
  if (runCmd(player, id, "") === true && settings.hotCd > 0) hotReady.set(k, Date.now() + settings.hotCd * 1000);
  hudRefresh(player);
});
// v2.6.0 บอก HUD (sixski-hud 2.5.0+) ให้วาดช่องลัดใหม่ทันที
function hudRefresh(player) { try { const h = hudApi(); if (h && typeof h.refresh === "function") h.refresh(player); } catch (e) { console.warn(`[${RES}] HUD refresh failed: ${e.message}`); } }
const hotReady = new Map(); // "บัญชี" -> เวลาที่กดช่องลัดได้อีก
// v2.6.0 ข้อมูลช่องลัดให้ HUD (sixski-hud): รูป จำนวน ปุ่ม และเวลาคูลดาวน์ที่เหลือ
function imgUrl(p) { return !p ? "" : /^(https?:|data:|fw:)/.test(p) ? p : `fw://resources/${RES}/ui/${String(p).replace(/^\/+/, "")}`; }
function hotView(player) {
  const a = acct(player), k = acctKey(player), now = Date.now();
  const hotLeft = Math.max(0, (hotReady.get(k) || 0) - now);
  return a.hot.map((id, i) => {
    const key = settings.keys.hot[i] || "";
    if (!id || !(a.items[id] > 0)) return { slot: i, key, itemId: null };
    const d = catalog[id] || {}, cmd = cmdsFor(id)[0];
    const own = cmd && cmd.cooldown > 0 ? Math.max(0, (cooldowns.get(`${k}|${id}|${cmd.key}`) || 0) - now) : 0;
    const left = Math.max(hotLeft, own), total = own > hotLeft ? cmd.cooldown * 1000 : settings.hotCd * 1000;
    return { slot: i, key, itemId: id, label: d.label || id, icon: d.icon || "📦", image: imgUrl(d.image), count: a.items[id], cdLeft: Math.ceil(left / 100) * 100, cdTotal: left ? total : 0 };
  });
}

onClient("pkbag:drop", (player, p) => {
  if (!p) return;
  if (String(p.itemId).startsWith("v:")) return msg(player, "ของชิ้นนี้ทิ้งจากกระเป๋าไม่ได้ (คลิกขวาดูคำสั่งของมัน)", false);   // v2.7.0
  if (catalog[p.itemId] && catalog[p.itemId].noDrop) return msg(player, `${catalog[p.itemId].label} ทิ้งไม่ได้`, false);
  const a = acct(player);
  const n = Math.max(1, Math.trunc(Number(p.qty) || 1));
  if ((a.items[p.itemId] || 0) >= n && (a.items[p.itemId] - n) <= 0 && storeCount(a, p.itemId) > 0) return msg(player, "เอาของออกจากกระเป๋าใบนี้ให้หมดก่อนถึงจะทิ้งได้", false);   // v2.28.0
  if (!takeItem(a, p.itemId, n)) return msg(player, "จำนวนไม่พอ", false);
  const label = catalog[p.itemId]?.label || p.itemId;
  log("drop", player, null, { itemId: p.itemId, label, qty: n });
  msg(player, `ทิ้ง ${label} x${n}`);
  refreshBag(player);
});

onClient("pkbag:give", (player, p) => {
  if (!p) return;
  if (String(p.itemId).startsWith("v:")) return msg(player, "ของชิ้นนี้ให้คนอื่นไม่ได้", false);   // v2.7.0
  if (catalog[p.itemId] && catalog[p.itemId].noGive) return msg(player, `${catalog[p.itemId].label} ให้คนอื่นไม่ได้`, false);
  const t = admin() && admin().bySid(p.sid);
  if (!t || !t.player) return msg(player, "ไม่พบผู้เล่น ID นี้", false);
  if (t.player.id === player.id) return msg(player, "ให้ตัวเองไม่ได้", false);
  if (dist(posOf(player), posOf(t.player)) > settings.moneyRangeM * 100) return msg(player, `ผู้รับต้องยืนใกล้ไม่เกิน ${settings.moneyRangeM} เมตร`, false);
  const a = acct(player), b = acct(t.player);
  const n = Math.max(1, Math.trunc(Number(p.qty) || 1));
  if ((a.items[p.itemId] || 0) < n) return msg(player, "จำนวนไม่พอ", false);
  if (a.items[p.itemId] - n <= 0 && storeCount(a, p.itemId) > 0) return msg(player, "เอาของออกจากกระเป๋าใบนี้ให้หมดก่อนถึงจะให้คนอื่นได้", false);   // v2.28.0
  const r = canAdd(b, p.itemId, n);
  if (!r.ok) return msg(player, `ให้ไม่ได้: ${t.name} ${r.full === "weight" ? "กระเป๋าเต็ม" : r.msg}`, false);
  if (!takeItem(a, p.itemId, n)) return msg(player, "จำนวนไม่พอ", false);
  addItem(b, p.itemId, n);
  const label = catalog[p.itemId]?.label || p.itemId;
  log("give", player, { sid: t.sid, name: t.name, accountId: t.accountId }, { itemId: p.itemId, label, qty: n });
  noteTo(t.player, "gift", itemNote(p.itemId, n), `มีคนให้ของคุณ: ${label} x${n}`);   // v2.13.0 ไม่บอกชื่อคนให้ · คนให้ไม่ต้องแจ้ง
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
onClient("pkbag:nearby", (player, p) => {
  const kind = p && p.kind === "item" ? "item" : "money";
  const rangeM = settings.moneyRangeM;
  send(player, "pkbag:nearby", { kind, rangeM, list: nearbyPlayers(player, rangeM) });
});
// v1.7.0: ให้เงินผู้เล่นที่ยืนใกล้ { cur: "s" ซิกเกิ้ล | "g" เกลเลียน, sid, amount }
onClient("pkbag:giveMoney", (player, p) => {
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
  noteTo(t.player, "gift", moneyNote(name, n), `มีคนให้เงินคุณ: ${n.toLocaleString()} ${name}`);
  refreshBag(player);
  refreshBag(t.player);
});

// v1.7.3: ลากจัดเรียงไอเท็ม { itemId, to: เลขช่องในแท็บทั้งหมด } หรือ { itemId, swap: itemId } · { reset: true } = เรียงอัตโนมัติ
onClient("pkbag:move", (player, p) => {
  const a = acct(player);
  if (!p) return;
  if (p.reset) { delete a.slots; save("players"); return refreshBag(player); }
  const vmap = vmapOf(player);   // v2.8.0 ของเฉพาะตัวลากย้ายได้
  if (!lookOf().itemDrag || !hasId(a, vmap, p.itemId)) return;
  const slots = Array.isArray(a.slots) ? slotsOf(a, vmap) : autoOrder(a, vmap);
  const n = headOf(a, vmap).length;
  const from = slots.indexOf(p.itemId);
  if (from < 0) return;
  let to = -1;
  if (p.swap && hasId(a, vmap, p.swap)) to = slots.indexOf(p.swap);
  else if (Number.isInteger(p.to) && p.to >= 0 && p.to < MAX_SLOTS) to = p.to;
  if (to < 0 || to === from) return refreshBag(player);
  // v2.9.0 ของล็อก (บัตร/สมุด/ไม้) ขยับไม่ได้ · ของโปรดสลับได้เฉพาะในกลุ่มของโปรด · ของทั่วไปวางทับกลุ่มหน้าไม่ได้
  if (isPinned(p.itemId)) return refreshBag(player);
  const isFav = from < n;
  if (isFav) {
    const target = slots[to];
    if (to >= n || !target || isPinned(target)) return refreshBag(player);
    const i = a.fav.indexOf(p.itemId), j = a.fav.indexOf(target);
    if (i < 0 || j < 0) return refreshBag(player);
    [a.fav[i], a.fav[j]] = [a.fav[j], a.fav[i]];
    save("players");
    return refreshBag(player);
  }
  if (to < n) return refreshBag(player);
  while (slots.length <= to) slots.push(null);
  [slots[from], slots[to]] = [slots[to] ?? null, slots[from]];
  a.slots = slots.slice(n);
  save("players");
  refreshBag(player);
});

onClient("pkbag:fav", (player, p) => {
  const a = acct(player);
  if (!p || !hasId(a, String(p.itemId || "").startsWith("v:") ? vmapOf(player) : null, p.itemId)) return;   // v2.8.0 ของเฉพาะตัวกดโปรดได้
  const was = a.fav.includes(p.itemId);
  a.fav = was ? a.fav.filter((x) => x !== p.itemId) : [...a.fav, p.itemId];
  // v2.9.0 เอา ⭐ ออก = ลงมาต่อหลังกลุ่มหน้าทันที (ถ้าลากจัดไว้)
  if (was && Array.isArray(a.slots) && !isPinned(p.itemId)) a.slots = [p.itemId, ...a.slots.filter((x) => x !== p.itemId)];
  save("players");
  refreshBag(player);
});
onClient("pkbag:hot", (player, p) => {
  const a = acct(player);
  if (!p) return;
  const slot = Math.trunc(Number(p.slot));
  a.hot = a.hot.map((x) => (x === p.itemId ? null : x));     // ไอเท็มหนึ่งอยู่ได้ช่องเดียว
  if (slot >= 0 && slot < HOT_SLOTS && a.items[p.itemId]) a.hot[slot] = p.itemId;
  save("players");
  refreshBag(player);
  hudRefresh(player);
});

// ---------------------------------------------------------------------
// API ให้ resource อื่นใช้: Exports.get("Portkey_Bag", "api")  (v1.2.0)
// ---------------------------------------------------------------------
const bagApi = {
  version: VERSION,
  /** ไอเท็มทั้งหมด [{ id, label, icon, image, category }] */
  items() { return Object.entries(catalog).map(([id, it]) => ({ id, label: it.label, icon: it.icon || "📦", image: it.image || "", category: it.category, desc: it.desc || "", max: Math.max(1, Number(it.maxStack) || 10) })); },
  /** v2.2.2 หมวดไอเท็ม [{ id, label, icon }] (หน้า ผู้เล่น › 🎁 ให้ไอเทม ของ sixski-admin ใช้ทำแท็บ) */
  categories() { return settings.categories.map((c) => ({ id: c.id, label: c.label, icon: c.icon || "" })); },
  /** v2.34.0 หน้า ผู้เล่น ของ sixski-admin: กระเป๋าผู้เล่น + กล่องแอดมิน (ตรวจสิทธิ์และยศที่นี่) */
  boxView(actor, sid, perm) { return boxView(actor, sid, perm === "items" ? "items" : "viewBag"); },
  boxMove(actor, d) { return boxMove(actor, d || {}); },
  itemLabel(id) { return catalog[id] ? catalog[id].label : id; },
  count(player, id) { return acct(player).items[id] || 0; },
  /** v2.12.1 ใช้ไอเทมแทนผู้เล่น (เหมือนกดใช้ในกระเป๋า: คำสั่งแรก · เช็กจำนวน คูลดาวน์ ผล) คืน true ถ้าใช้สำเร็จ */
  use(player, id) { try { return runCmd(player, String(id || ""), null) === true; } catch (e) { console.warn(`[${RES}] api.use ${id} failed: ${e.message}`); return false; } },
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
      if ((a.items[id] || 0) + want[id] > max) return { ok: false, msg: `${catalog[id].label} เต็มสแตค (สแตคละ ${max})` };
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
  /** v2.32.0 ท่าที่บันทึกไว้กับของชิ้นนี้ (ไอเท็มที่ถือค้าง ก่อน แล้วค่อยคลังของในมือ) · "" = ไม่ได้บันทึก · "none" = มือเปล่า */
  savedPose(path) { const e = (library.props || []).find((x) => x.path === path); return itemPose(path) || (e && e.pose) || ""; },
  /** v2.32.0 ไอเท็มทั้งหมด { รหัส: { label, cmds, ... } } (สำเนา) */
  catalog() { return JSON.parse(JSON.stringify(catalog)); },
  /** v1.9.0 ท่าตอนถือของชิ้นนี้ (ของชิ้นนั้น หรือท่าถือเริ่มต้น) · "" = ไม่มี */
  poseOf(path) { const v = poseOf(path); return v === NO_POSE ? "" : v; },
  /** v2.16.2 เกมนับก้ม/หัน/ตะแคงของในมือแบบไหน (จากการหาทิศมือในแกนลาก) "" = ยังไม่เคยหา */
  holdRot() { for (const a of Object.values(settings.handAxes || {})) { const k = a && (a.bones || Object.values(a.poses || {})[0]); if (k && k.rot) return String(k.rot); } return ""; },
  equip(player, prop, override) { equipWith(player, prop, { ...holdOf(prop), ...(override || {}) }); },
  /** เพิ่มผลแบบใหม่ให้ตัวแก้คำสั่งคลิกขวา */
  registerEffect(def) { if (def && def.type && !BUILTIN_FX.includes(def.type)) { customEffects.set(def.type, def); try { admin() && admin().refreshMenus(); } catch { /* ไม่เป็นไร */ } } },
  unregisterEffect(type) { customEffects.delete(type); },
  /** v2.6.0 ช่องลัด 5 ช่องของผู้เล่น: [{ slot, key, itemId, label, icon, image, count, cdLeft, cdTotal }] (ช่องว่าง = itemId null) */
  hotView(player) { return hotView(player); },
  /** เพิ่มเมนูคลิกขวาที่ขึ้นตามสถานะ: { list(player, itemId) -> [{ key, name }], run(player, itemId, key) } */
  // ---------------- v1.3.1 ให้ resource อื่นสร้างไอเท็ม / ใช้เงิน ----------------
  /** สร้างหรืออัปเดตไอเท็ม: registerItem("pet_food", { label, icon, category, weight, maxStack, desc, noGive, noDrop, managedBy }) */
  registerItem(id, def) {
    id = String(id || ""); if (!/^[a-z0-9_]{2,40}$/.test(id) || !def || !def.label) return false;
    const old = catalog[id] || {};
    catalog[id] = { ...old, label: String(def.label).slice(0, 40), icon: def.icon || old.icon || "📦", image: def.image || old.image || "",
      category: catById(def.category) ? def.category : old.category || "other", weight: intWeight(def.weight ?? old.weight ?? 1),
      maxStack: Math.max(1, Math.trunc(Number(def.maxStack ?? old.maxStack ?? 10))), desc: String(def.desc ?? old.desc ?? "").slice(0, 200),
      cmds: Array.isArray(old.cmds) ? old.cmds : [], noGive: !!def.noGive, noDrop: !!def.noDrop, managedBy: String(def.managedBy || old.managedBy || "") };
    save("items");
    return true;
  },
  /** v2.21.0 เลิกใช้ไอเท็มถาวร { รหัสเก่า: รหัสใหม่ }: ลบออกจากคลังและร้าน · ของที่ผู้เล่นทุกคนมี (รวมคนออฟไลน์) กลายเป็นรหัสใหม่จำนวนเท่าเดิม แม้เกินสแตค · คืน { items, moved } */
  retireItems(map) {
    const pairs = Object.entries(map || {}).filter(([a, b]) => okItemId(a) && okItemId(b) && a !== b && catalog[b]), gone = pairs.map((x) => x[0]).filter((id) => catalog[id]);
    let moved = 0;
    for (const a of Object.values(accounts)) {
      if (!a || !a.items) continue;
      for (const [old, next] of pairs) {
        if (!ownKey(a.items, old)) continue;
        const n = Math.max(0, Math.trunc(Number(a.items[old]) || 0)); delete a.items[old];
        if (n) { a.items[next] = (a.items[next] || 0) + n; moved += n; }
        if (Array.isArray(a.fav)) a.fav = a.fav.filter((x) => x !== old);
        if (Array.isArray(a.hot)) a.hot = a.hot.map((x) => (x === old ? null : x));
      }
      // v2.28.0 ของในกระเป๋าแยกก็เปลี่ยนรหัสด้วย · กระเป๋าที่ถูกเลิกใช้ ย้ายของข้างในไปไว้ใบใหม่
      if (a.store && typeof a.store === "object") {
        for (const st of Object.values(a.store)) {
          if (!st || typeof st !== "object") continue;
          for (const [old, next] of pairs) {
            if (!ownKey(st, old)) continue;
            const n = Math.max(0, Math.trunc(Number(st[old]) || 0)); delete st[old];
            if (n) { st[next] = (st[next] || 0) + n; moved += n; }
          }
        }
        for (const [old, next] of pairs) {
          if (!ownKey(a.store, old)) continue;
          const st = a.store[old]; delete a.store[old];
          const to = storeOf(a, next, true);
          for (const [id, n] of Object.entries(st || {})) to[id] = (to[id] || 0) + n;
        }
      }
    }
    Object.assign(retired, Object.fromEntries(pairs));
    try { const sh = shopApi(); if (sh && typeof sh.swapItems === "function") sh.swapItems(Object.fromEntries(pairs)); } catch (e) { console.error(`[${RES}] market items not converted: ${e && e.message}`); }
    if (moved) { save("players"); for (const p of PlayerManager.getAll()) refreshBag(p); }
    if (gone.length) {
      for (const id of gone) delete catalog[id];
      try { const sh = shopApi(); if (sh) sh.dropItems(gone); } catch { /* ไม่เป็นไร */ }
      rememberGone(gone); save("settings"); save("items");
    }
    if (gone.length || moved) log("catalog", null, null, { deleteMany: gone, moved });
    return { items: gone.length, moved };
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
  addMoney(player, amount, reason, quiet) {   // v2.1.0 quiet = ไม่ลง log (ร้านค้าลง log ซื้อ/ขายเองแล้ว)
    const a = acct(player), n = Math.trunc(Number(amount) || 0);
    if (n < 0 && a.money < -n) return { ok: false, balance: a.money, msg: `${settings.currency}ไม่พอ ต้องใช้ ${-n} (มีอยู่ ${a.money})` };
    const before = a.money; a.money = Math.max(0, a.money + n); save("players");
    if (n && !quiet) log("money", player, null, { amount: n, before, after: a.money, reason: String(reason || "api") });
    refreshBag(player);
    return { ok: true, balance: a.money };
  },
  /** ข้อความแจ้งในหน้าต่างกระเป๋า / บนจอ */
  msg(player, text, ok = true) { msg(player, text, ok); },
  registerItemMenu(id, m) { if (id && m) itemMenus.set(id, m); },
  /** v2.18.0 คำสั่งคลิกขวาของไอเท็ม [{ id, name, effects, consume, cooldown, closeBag }] · withCat = รวมคำสั่งของหมวดด้วย · ไม่มีไอเท็มนี้ = null */
  itemCmds(id, withCat) { id = String(id || ""); const d = catalog[id]; if (!d) return null; return JSON.parse(JSON.stringify(withCat ? cmdsFor(id) : d.cmds || [])); },
  /** v2.18.0 ตั้งคำสั่งคลิกขวาของไอเท็ม (ทับทั้งชุด ผ่านตัวตรวจเดียวกับหน้าแอดมิน) · คืน true ถ้าตั้งได้ */
  setItemCmds(id, cmds, by) {
    const d = catalog[String(id || "")]; if (!d) return false;
    d.cmds = cleanCmds(cmds); save("items");
    log("itemCmds", null, null, { itemId: String(id), by: String(by || "api"), cmds: d.cmds.map((c) => c.name) });
    return true;
  },
  /** v2.21.0 รหัสที่เลิกใช้ { เก่า: ใหม่ } · Portkey_Shop ที่เปิดทีหลังใช้แปลงของในตลาด */
  retired: () => ({ ...retired }),
  /** v2.21.0 ค่าเศรษฐกิจที่ใส่ให้แล้ว -> { status, data: { pouch } } */
  economy: () => econ.view(),
  /** v2.7.0 ไอเท็มเฉพาะชิ้น (ช่องละชิ้น ชื่อของตัวเอง): registerVirtualItems("letter", { list(player) -> [{ key, label, icon, image, desc, category, cmds }], run(player, key, cmdKey) }) */
  registerVirtualItems(id, p) { if (/^[a-z0-9_]{2,40}$/.test(String(id || "")) && p && typeof p.list === "function" && typeof p.run === "function") { virtualItems.set(id, p); return true; } return false; },
  unregisterVirtualItems(id) { virtualItems.delete(id); },
  unregisterItemMenu(id) { itemMenus.delete(id); },
  // ---- v1.4.0 ให้ resource อื่นสร้าง/แก้ไอเท็มเอง (เช่น ฟาร์มสร้างเมล็ดและผลผลิตให้อัตโนมัติ) ----
  /** สร้างไอเท็มถ้ายังไม่มี: def = { label, image?, icon?, desc?, category?, maxStack?, weight? } คืน true ถ้ามีอยู่แล้วหรือสร้างได้ */
  ensureItem(id, def) {
    id = String(id || "").trim().toLowerCase();
    if (!ID_RX.test(id)) return false;
    if (catalog[id]) return true;
    const d = def || {};
    catalog[id] = { label: String(d.label || id).trim().slice(0, 40) || id, icon: String(d.icon || "📦").slice(0, 8), image: String(d.image || "").slice(0, 300), desc: String(d.desc || "").slice(0, 400),
      category: catById(d.category) ? d.category : "other", weight: intWeight(d.weight ?? 1), maxStack: clampInt(d.maxStack, 1, 9999, 10), cmds: [] };
    save("items");
    log("catalog", null, null, { create: id, label: catalog[id].label, by: "api" });
    return true;
  },
  /** v2.22.0 กิน/ดื่มหนึ่งชิ้นได้อาหารและน้ำเท่าไหร่ { food, water, mixed } · mixed = ให้อย่างอื่นด้วย (เลือด พลังเวท เงิน ของ) · กินไม่ได้ / ไม่มีไอเท็ม = null */
  foodOf(id) {
    let best = null;
    for (const c of cmdsFor(String(id || ""))) {
      const use = Number(c.consume) || 0, sum = (t) => (c.effects || []).reduce((n, x) => n + (x.type === t ? Number(x.amount) || 0 : 0), 0);
      if (use < 1) continue;   // ใช้แล้วไม่หมด = ไม่ใช่ของกินปกติ
      const food = Math.max(0, sum("eat")) / use, water = Math.max(0, sum("drink")) / use;
      if (food + water > (best ? best.food + best.water : 0)) best = { food, water, mixed: (c.effects || []).some((x) => !["eat", "drink", "energy", "anim", "msg"].includes(x.type)) };
    }
    return best;
  },
  /** v2.22.0 สร้างของกินใหม่ (มีอยู่แล้ว = ไม่แตะ): ensureFood("hall_soup", { label, icon, desc, food, water, weight }) คืน true ถ้ามีอยู่แล้วหรือสร้างได้ */
  ensureFood(id, def) {
    id = String(id || "").trim().toLowerCase();
    if (catalog[id]) return true;
    const food = clampInt(def && def.food, 0, 100, 0), water = clampInt(def && def.water, 0, 100, 0), drink = water > food;
    if (!(food + water) || !bagApi.ensureItem(id, { ...def, category: catById(drink ? "drink" : "food") ? (drink ? "drink" : "food") : "other" })) return false;
    const clip = (n) => `/Game/Animation/Human/${n}.${n.split("/").pop()}`;
    catalog[id].cmds = cleanCmds([{ id: "use", name: drink ? "ดื่ม" : "กิน", consume: 1, effects: [
      { type: "anim", clips: [clip(drink ? "Human_F/HuF_Env_InterAct_Drink_Beer_anm" : "Stations/Standing/HU_STN_STND_FS_EatSnacks_Generic_v01_anm")], seconds: 4 },
      { type: "eat", amount: food }, { type: "drink", amount: water }].filter((x) => x.amount !== 0) }]);
    save("items");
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
  // ---------------- v2.1.0 ร้านค้าย้ายไป Portkey_Shop: 3 คำสั่งนี้ส่งต่อให้ร้าน (ไม่มีร้าน = [] / false) ----------------
  shops() { const sh = shopApi(); return sh ? sh.shops() : []; },
  setShopBuyItem(shopId, itemId, price, actorName) { const sh = shopApi(); return sh ? sh.setShopBuyItem(shopId, itemId, price, actorName) : false; },
  setShopItem(shopId, itemId, price, actorName) { const sh = shopApi(); return sh ? sh.setShopItem(shopId, itemId, price, actorName) : false; },
  // ---------------- v2.1.0 ให้ Portkey_Shop ใช้ ----------------
  /** ข้อมูลไอเท็มหนึ่งชิ้น { id, label, icon, image, desc, category, weight (เลขเต็ม), maxStack } · ไม่มี = null */
  item(id) {
    const it = catalog[id]; if (!it) return null;
    return { id, label: it.label, icon: it.icon || "📦", image: it.image || "", desc: it.desc || "", category: it.category || "", weight: itemWeight(id), maxStack: Math.max(1, Number(it.maxStack) || 10) };
  },
  /** v2.19.0 ไอเท็มนี้ส่งต่อให้คนอื่นได้ไหม (ไม่ได้ตั้งว่าให้คนอื่นไม่ได้) · ตลาดกลางของ Portkey_Shop ใช้ */
  tradable(id) { const it = catalog[String(id || "")]; return !!it && !it.noGive; },
  /** น้ำหนักกระเป๋า { weight, max } */
  weight(player) { return { weight: weightOf(acct(player)), max: settings.maxWeight }; },
  /** รหัสบัญชีตัวละคร (ใช้ผูกข้อมูลกับตัวละคร ไม่ใช่ player id ที่เปลี่ยนทุกครั้งที่เข้าเกม) */
  accountKey(player) { return acctKey(player); },
  /** เรียก fn(player) ทุกครั้งที่เงิน/ของของผู้เล่นเปลี่ยน */
  onChange(fn) { if (typeof fn === "function") changeHooks.push(fn); },
  /** โหลดรายการรูปในคลังใหม่ */
  rescanImages() { scanImages(); try { admin() && admin().refreshMenus(); } catch { /* ไม่เป็นไร */ } return imageList.length; },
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
// v2.21.0 ปรับสมดุลเศรษฐกิจ: ใส่ค่าให้ครั้งเดียว สำรองของเดิมก่อน (ดู server/economy.js) · ไม่แตะเงินและของของผู้เล่น
// ---------------------------------------------------------------------
const createEconomy = (() => {
  try { return require("./economy.js"); } catch { /* ลองทางเต็ม */ }
  try { return require(path.join(RES_DIR, "server", "economy.js")); }
  catch (e) { console.error(`[${RES}] server/economy.js not found (${e && e.message}): economy values are not applied`); return () => ({ start() {}, stop() {}, run() {}, view: () => ({ status: "failed", data: null }), status: () => "failed", notes: () => [] }); }
})();
const POUCH_WORD = "ถุงเงิน", ECO_START_MONEY = 3000, ECO_WAIT_MS = 120000, ecoFrom = Date.now();
const POUCH_POOL = [[10, 15, 55], [16, 30, 30], [31, 50, 12], [100, 150, 3]].map(([min, max, w]) => ({ kind: "money", min, max, w }));
const gnomeEcon = () => { try { const g = Exports.get("Portkey_Gnome", "api"); return g && typeof g.economy === "function" ? g.economy() : null; } catch { return null; } };
/** ถุงเงิน = ตัวที่สวนโนมใช้ · ไม่มีข้อมูลจากโนม = ไอเท็มที่ชื่อมีคำว่า ถุงเงิน */
function pouchId() {
  const g = gnomeEcon(), id = g && g.data && g.data.pouch;
  if (id && ownKey(catalog, id)) return id;
  return Object.keys(catalog).find((k) => String(catalog[k].label || "").includes(POUCH_WORD)) || "";
}
const econ = createEconomy({ res: RES, name: "bag", dir: DATA_DIR, on: (n, f) => Events.on(n, f), host,
  ready: () => { const g = gnomeEcon(); return !started ? "bag is starting" : (!g || g.status === "pending") && Date.now() - ecoFrom < ECO_WAIT_MS ? "waiting for Portkey_Gnome (up to 2 minutes)" : ""; },
  before: () => { const id = pouchId(); return { startMoney: settings.startMoney, pouch: id, cmds: id ? JSON.parse(JSON.stringify(catalog[id].cmds || [])) : [] }; },
  apply(b) {
    const notes = [`new players start with ${ECO_START_MONEY}`, "starter food and drinks: choose them in the admin page New player items"], it = b.pouch && catalog[b.pouch];
    settings.startMoney = ECO_START_MONEY;
    if (it) {
      const list = JSON.parse(JSON.stringify(it.cmds || [])), prize = { type: "random", rounds: 1, pool: POUCH_POOL };
      const c = list.find((x) => (x.effects || []).some((e) => e.type === "random")) || list.find((x) => (x.effects || []).some((e) => e.type === "money"));
      if (c) { const i = c.effects.findIndex((e) => e.type === "random" || e.type === "money"); c.effects = c.effects.filter((e, k) => k === i || (e.type !== "random" && e.type !== "money")).map((e) => (e.type === "random" || e.type === "money" ? prize : e)); }
      else list.push({ id: "pouch", name: "เปิดถุงเงิน", effects: [prize], consume: 1, cooldown: 0, closeBag: false });
      it.cmds = cleanCmds(list); notes.push(`money pouch ${b.pouch}: random 10-150`);
    } else notes.push("no item named money pouch, its prize was not set");
    save("settings"); save("items"); flushAll(); broadcastMe(); return { notes, data: { pouch: b.pouch } };
  },
  undo(b) { settings.startMoney = b.startMoney; if (b.pouch && catalog[b.pouch]) catalog[b.pouch].cmds = cleanCmds(b.cmds); save("settings"); save("items"); flushAll(); broadcastMe(); } });

// ---------------------------------------------------------------------
// v2.25.0 เป้สะพายหลัง (ดู server/pack.js)
// ---------------------------------------------------------------------
const createPack = (() => {
  try { return require("./pack.js"); } catch { /* ลองทางเต็ม */ }
  try { return require(path.join(RES_DIR, "server", "pack.js")); }
  catch (e) { console.error(`[${RES}] server/pack.js not found (${e && e.message}): backpacks are off`); return () => ({ setup() {}, sync() {}, hide() {}, follow() {}, stop() {}, menu: { list: () => [], run: () => false }, check: () => [["ไม่พบไฟล์ server/pack.js", false]], adjust: () => [["ไม่พบไฟล์ server/pack.js", false]] }); }
})();
const pack = createPack({ RES, VERSION, KIT_MESH, HAT_MAT, paint, WorldObject: typeof WorldObject === "undefined" ? null : WorldObject, areaOf, acct, save, send, onClient, settings, catalog, ensureItem: bagApi.ensureItem, rot: () => bagApi.holdRot(), modelsVersion: () => String(Exports.get("portkey_models", "api").version || "") });
const packSync = (p) => { try { pack.sync(p); } catch (e) { console.warn(`[${RES}] pack: ${e && e.message}`); } };
Events.on("loadingFinished", (player) => { packSync(player); });   // มีตัวละครแล้วค่อยสะพาย

// ---------------------------------------------------------------------
// v2.35.0 หน้า แจกของ: แพ็กเกจ แจกทั้งเซิร์ฟ โค้ด (ดู server/gifts.js)
// ---------------------------------------------------------------------
const createGifts = (() => {
  try { return require("./gifts.js"); } catch { /* ลองทางเต็ม */ }
  try { return require(path.join(RES_DIR, "server", "gifts.js")); }
  catch (e) { console.error(`[${RES}] server/gifts.js not found (${e && e.message}): packages and codes are off`); return () => ({ menu: { list: () => [], run: () => false }, state: () => null, act: () => err("ไม่พบไฟล์ server/gifts.js"), tick: () => 0, redeem: () => ["ระบบโค้ดยังไม่เปิด", false], setup() {} }); }
})();
const gifts = createGifts({ store, save, catalog, settings, accounts, acct, acctKey, canAdd, takeItem, refreshBag, noteTo, itemNote, moneyNote, chat, log, can, clampInt,
  outranks: (actor, acc) => adapter.outranks(actor, acc), online: allOnline, bySid: (sid) => adapter.bySid(sid), nameOf: (p) => charOf(p, String(p.nickname || "")),
  // เลขตัวละคร (sixski-admin 1.36.0+) · รุ่นเก่า = ใช้บัญชีแทน
  charId: (p) => { const h = host(); try { if (h && typeof h.charId === "function") { const id = h.charId(p); return id ? `c${id}` : ""; } } catch { return ""; } return acctKey(p); },
  label: (id) => (catalog[id] ? catalog[id].label : String(id || "")), pic: (p) => picOf()(p), registerItem: (id, d) => bagApi.registerItem(id, d), giveMany: (p, l) => bagApi.giveMany(p, l),
  refresh: () => { try { host().refreshPage(GIVE_PAGE); } catch { /* ไม่เป็นไร */ } } });
setInterval(() => { try { gifts.tick(); } catch (e) { console.warn(`[${RES}] gifts: ${e && e.message}`); } }, 15000);

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
if (migratedCmds) { save("items"); console.log(`[${RES}] converted ${migratedCmds} items to right-click commands`); }
if (fixedWeights) { save("items"); console.log(`[${RES}] v2.1.0 weight per piece is a whole number now: fixed ${fixedWeights} items (0.1 / 0.2 … → 1)`); }
save("settings");
let started = false;
function startUp() {
  if (started) return;
  started = true;
  scanImages();
  loadGameList("anims");
  loadGameList("props");
  if (!registerWithAdmin()) { let n = 0; const t = setInterval(() => { if (registerWithAdmin() || ++n > 30) clearInterval(t); }, 2000); }
  try { roseSetup(); } catch (e) { roseWhy = String(e && e.message); console.error(`[${RES}] rose setup failed: ${roseWhy}`); }
  try { handheldSetup(); } catch (e) { console.error(`[${RES}] handheld setup failed: ${e && e.message}`); }
  try { leafImageSetup(); } catch (e) { console.error(`[${RES}] leaf image failed: ${e && e.message}`); }   // v2.30.0
  try { watchGone(); } catch (e) { console.error(`[${RES}] pocket watch cleanup failed: ${e && e.message}`); }
  try { handheldPose(); } catch (e) { console.error(`[${RES}] handheld pose failed: ${e && e.message}`); }
  try { pack.setup(); itemMenus.set("pack", pack.menu); } catch (e) { console.error(`[${RES}] pack setup failed: ${e && e.message}`); }
  try { gifts.setup(); itemMenus.set("gift", gifts.menu); } catch (e) { console.error(`[${RES}] gifts setup failed: ${e && e.message}`); }
  try { storeSetup(); } catch (e) { console.error(`[${RES}] storage bag setup failed: ${e && e.message}`); }
  for (const p of onlinePlayers()) { pushBag(p); packSync(p); }
  console.log(`[${RES}] v${VERSION} ready: ${Object.keys(catalog).length} items, ${settings.categories.length} categories, library ${library.anims.length} anims / ${library.props.length} props (game list ${game.anims.length} / ${game.props.length}) (data: ${DATA_DIR})`);
  econ.start();
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  // ถ้า sixski-admin ถูกรีสตาร์ท ให้ลงทะเบียนหน้ากระเป๋าใหม่
  if (name === HOST && started) { hostApi = null; setTimeout(registerWithAdmin, 500); }
});
setTimeout(startUp, 1500);

Events.on("playerDisconnect", (player) => {
  openBags.delete(player.id); subOpen.delete(player.id); browsing.delete(player.id); gizmos.delete(player.id); kitDrop(player.id); camOn.delete(player.id); holding.delete(player.id); rideOff(player.id); hangK.delete(player.id); pack.hide(player.id); clearPropTimer(player);
});
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  econ.stop(); flushAll(); for (const id of [...kits.keys()]) kitDrop(id); for (const id of [...rides.keys()]) rideOff(id); pack.stop();
  try { admin() && admin().unregisterExtension("bag"); } catch { /* ไม่เป็นไร */ }
  started = false;
});
