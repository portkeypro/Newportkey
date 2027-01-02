// =====================================================================
// Portkey_Mounts (ฝั่งเซิร์ฟเวอร์)  v1.0.0
// 🐎 ขี่พาหนะของเกม: ฮิปโปกริฟฟ์ / ฮิปโปกริฟฟ์สีนิล / เทสตรัล / กราฟอร์น / ไม้กวาด
// - ไอเทมพาหนะอยู่ในกระเป๋า Portkey_Bag (หมวด 🐎 พาหนะ) · ใช้ = เรียกขี่ · ใช้อีกครั้ง = ลง
// - ไอเทมอื่นก็ขี่ได้: ใส่ผล "🐎 ขี่พาหนะ" ในตั้งค่าคำสั่งคลิกขวาของไอเทม
// - ของในคลังเกมให้ตอนจะขี่ และเอาคืนเมื่อไอเทมในกระเป๋าหมด (คลังเกมไม่ถูกบันทึก ออกเกมแล้วหาย)
// - 📍 เขตห้ามขี่: เข้าเขตแล้วลงจากพาหนะเอง ขี่ใหม่ไม่ได้จนกว่าจะออกจากเขต
// - หน้า 🐎 พาหนะ ในเมนู ADMIN (sixski-admin v1.9.0+) · /checkmount เช็กสถานะ
// - v1.1.0 ปุ่มลัด: กด Tab ค้าง = ขึ้นช่องทรงเพชร 2 ช่อง · Tab+2 ขี่สัตว์ · Tab+3 ขี่ไม้กวาด (กดอีกครั้ง = ลง)
//   ใช้ตัวที่ใช้ล่าสุดของตัวละคร ถ้าไม่มีใช้ตัวแรกที่เจอในกระเป๋า
// - v1.2.0 หน้าเลือกไม้กวาด / สัตว์ขี่ (Tab+1 หรือ /brooms): รูปของเกม · คลิก = ตั้งช่อง Tab แล้วขี่ · ⭐ โปรด
// - v1.1.1 ช่อง Tab เห็นพาหนะที่อยู่ในคลังของเกมแล้วด้วย (เช่น ได้จาก resource อื่น) · ของพวกนี้ไม่ยึดคืน
// - v1.4.0 หน้า ADMIN › พาหนะ แบ่ง 3 แท็บ: 🐉 สัตว์วิเศษ · 🧹 ไม้กวาด · 🏁 สนามแข่ง (หน้าของ Portkey_BroomRace)
// - v1.3.0 ไอเทมไม้กวาดในกระเป๋าของระบบอื่น (รหัส broom_… หรือชื่อมีคำว่า ไม้กวาด) ขึ้นในหน้าเลือก + ช่อง Tab+3
//   เลือก = ใช้ไอเทมนั้นเหมือนกดในกระเป๋า แล้วขึ้นไม้กวาดที่ได้ในคลังเกม (ต้องมี Portkey_Bag 2.12.1+)
// ข้อมูลอยู่ที่ data/Portkey_Mounts/zones.json และ quick.json (ตัวที่ใช้ล่าสุด)
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Mounts";
const VERSION = "1.6.0";
const HOST = "sixski-admin";
const BAG = "Portkey_Bag";
const PAGE_ID = "mounts";
const CATEGORY = { id: "mount", label: "พาหนะ", icon: "🐎" };

// พาหนะของเกม: kind = broom / fly / ground (ฝั่ง client ใช้ Broom / FlyingMount / GroundMount)
const BROOMS = ["BroomHouse", "BroomFamilyAntique", "BroomFlyingClass1", "BroomFlyingClass2", "BroomFlyingClass3", "BroomAeromancer", "BroomBrightSpark",
  "BroomDarkWizard1", "BroomDarkWizard2", "BroomEmberDash", "BroomInfiltrator", "BroomLicketySwift", "BroomMoonTrimmer", "BroomNightDancer", "BroomSilverArrow",
  "BroomSkyScythe", "BroomWildFire", "BroomWindWisp", "BroomYewWeaver"];
const GAME = {
  HippogriffMount: { kind: "fly", th: "ฮิปโปกริฟฟ์" },
  OnyxHippogriffMount: { kind: "fly", th: "ฮิปโปกริฟฟ์สีนิล (ต้องมี DLC)" },
  ThestralMount: { kind: "fly", th: "เทสตรัล (ต้องมี DLC)" },
  GraphornMount: { kind: "ground", th: "กราฟอร์น" },
};
for (const b of BROOMS) GAME[b] = { kind: "broom", th: `ไม้กวาด ${b.replace(/^Broom/, "")}` };
GAME.BroomHouse.th = "ไม้กวาดประจำบ้าน";

// ไอเทมตั้งต้นในกระเป๋า (สร้างให้ถ้ายังไม่มี · แอดมินแก้ชื่อ/รูปได้ตามปกติ)
const ITEMS = {
  mount_hippogriff: { game: "HippogriffMount", label: "นกหวีดฮิปโปกริฟฟ์", icon: "🦅", desc: "ใช้เพื่อเรียกฮิปโปกริฟฟ์มาขี่ · ใช้อีกครั้งเพื่อลง" },
  mount_onyx: { game: "OnyxHippogriffMount", label: "นกหวีดฮิปโปกริฟฟ์สีนิล", icon: "🦅", desc: "ใช้เพื่อเรียกฮิปโปกริฟฟ์สีนิลมาขี่ (ผู้เล่นต้องมี DLC ของเกม)" },
  mount_thestral: { game: "ThestralMount", label: "นกหวีดเทสตรัล", icon: "🐴", desc: "ใช้เพื่อเรียกเทสตรัลมาขี่ (ผู้เล่นต้องมี DLC ของเกม)" },
  mount_graphorn: { game: "GraphornMount", label: "นกหวีดกราฟอร์น", icon: "🐂", desc: "ใช้เพื่อเรียกกราฟอร์นมาขี่ (วิ่งบนพื้น)" },
  mount_broom: { game: "BroomHouse", label: "ไม้กวาดบิน", icon: "🧹", desc: "ใช้เพื่อขึ้นไม้กวาด · ใช้อีกครั้งเพื่อลง" },
};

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
const ZONES_FILE = path.join(DATA_DIR, "zones.json");
const QUICK_FILE = path.join(DATA_DIR, "quick.json");
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; } }
function writeJson(file, v) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file); }
const store = readJson(ZONES_FILE, {});
if (!Array.isArray(store.zones)) store.zones = [];   // [{ id, name, x, y, z, areaId, r (ม.) }]
let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; try { writeJson(ZONES_FILE, store); } catch (e) { console.error(`[${RES}] save zones: ${e.message}`); } }, 500);
}
// v1.1.0 ปุ่มลัด: last[ตัวละคร] = { animal, broom } (ไอเทมที่ใช้ล่าสุด) · known[itemId] = gameId (ไอเทมที่ใส่ผล "ขี่พาหนะ")
const quick = readJson(QUICK_FILE, {});
if (!quick.last || typeof quick.last !== "object") quick.last = {};
if (!quick.known || typeof quick.known !== "object") quick.known = {};
if (!quick.fav || typeof quick.fav !== "object") quick.fav = {};   // v1.2.0 fav[ตัวละคร] = [itemId]
if (!quick.useGame || typeof quick.useGame !== "object") quick.useGame = {};   // v1.3.0 useGame[itemId] = ไม้กวาดของเกมที่ได้ตอนใช้ไอเทมนั้น
let quickTimer = null;
function saveQuick() {
  if (quickTimer) return;
  quickTimer = setTimeout(() => { quickTimer = null; try { writeJson(QUICK_FILE, quick); } catch (e) { console.error(`[${RES}] save quick: ${e.message}`); } }, 1000);
}
function saveQuickNow() { if (quickTimer) { clearTimeout(quickTimer); quickTimer = null; } try { writeJson(QUICK_FILE, quick); } catch (e) { console.error(`[${RES}] save quick: ${e.message}`); } }
function saveNow() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; } try { writeJson(ZONES_FILE, store); } catch (e) { console.error(`[${RES}] save zones: ${e.message}`); } }

// ---------------------------------------------------------------------
// เครื่องมือ
// ---------------------------------------------------------------------
const apiOf = (res) => { try { return Exports.get(res, "api") || null; } catch { return null; } };
function host() { const h = apiOf(HOST); return h && typeof h.registerPage === "function" ? h : null; }
function bag() { const b = apiOf(BAG); return b && typeof b.ensureItem === "function" ? b : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch { /* ออกไปแล้ว */ } }
const notify = (p, msg, ok = true) => { try { if (host()) return host().notify(p, msg, ok, RES); } catch { /* ไม่เป็นไร */ } send(p, "pkmount:notify", { msg, ok }); };
const chat = (p, text) => { try { p.sendChat(`[mounts] ${text}`); } catch { /* ออกไปแล้ว */ } };
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const clip = (v, n) => String(v == null ? "" : v).replace(/[<>]/g, "").trim().slice(0, n);
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const parseD = (d) => (typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {});
const warned = new Set();
const warnOnce = (k, text) => { if (warned.has(k)) return; warned.add(k); console.warn(`[${RES}] ${text}`); };
function posOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; if (l && Number.isFinite(Number(l.x))) return { x: +l.x, y: +l.y, z: +l.z, yaw: +l.yaw || 0, areaId: String(l.areaId || "Overland") }; } catch { /* ไม่มี */ }
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z, yaw: 0, areaId: "Overland" }; } catch { /* ไม่มี */ }
  return null;
}

// ---------------------------------------------------------------------
// 📍 เขตห้ามขี่ (รัศมีวัดแนวราบ หน่วยเมตร · พิกัดเกมเป็นเซนติเมตร)
// ---------------------------------------------------------------------
const distCm = (z, at) => Math.hypot(z.x - at.x, z.y - at.y);
function zoneAt(at) {
  if (!at) return null;
  return store.zones.find((z) => (z.areaId || "Overland") === (at.areaId || "Overland") && distCm(z, at) <= z.r * 100) || null;
}
const inZone = new Map();   // player.id -> ชื่อเขตที่อยู่ (ไม่มี = นอกเขต)
function checkZones() {
  for (const p of all()) {
    const z = zoneAt(posOf(p));
    const was = inZone.get(p.id);
    if (z && was !== z.name) {
      inZone.set(p.id, z.name);
      send(p, "pkmount:zone", { in: true, name: z.name });
      // ฝั่ง client ลงจากพาหนะก่อน แล้วค่อยเอาของในคลังเกมคืน (กันเรียกจากวงล้อเครื่องมือ)
      setTimeout(() => revokeAll(p, "zone"), 1500);
    } else if (!z && was) {
      inZone.delete(p.id);
      send(p, "pkmount:zone", { in: false, name: was });
    }
  }
}

// ---------------------------------------------------------------------
// ของในคลังเกม: ให้ตอนจะขี่ · เอาคืนเมื่อไอเทมในกระเป๋าหมด หรือเข้าเขตห้ามขี่
// ---------------------------------------------------------------------
const given = new Map();   // player.id -> Map(gameId -> bag itemId ที่ใช้เรียก)
function givenOf(p) { let m = given.get(p.id); if (!m) { m = new Map(); given.set(p.id, m); } return m; }
function invHas(p, id) { try { return !!p.inventory.has(id); } catch { return false; } }
// คืนค่า "had" = มีในคลังเกมอยู่แล้ว (ไม่ได้มาจากเรา) · true = เราให้ · false = ให้ไม่ได้
function giveGame(p, id) {
  return new Promise((resolve) => {
    if (invHas(p, id)) return resolve("had");
    try {
      p.inventory.give(id, 1, {}, async (e, r) => {
        if (e) { console.warn(`[${RES}] give ${id} to ${p.nickname || p.id} failed: ${e.message || e.code || e}`); return resolve(false); }
        try { if (r && r.revision && typeof p.inventory.waitForRevision === "function") await p.inventory.waitForRevision(r.revision); } catch { /* ขี่ต่อได้ */ }
        resolve(true);
      });
    } catch (e) { console.warn(`[${RES}] give ${id}: ${e.message}`); resolve(false); }
  });
}
function removeGame(p, id) {
  if (!invHas(p, id)) return;
  try { p.inventory.remove(id, 1, {}, (e) => { if (e) console.warn(`[${RES}] remove ${id} from ${p.nickname || p.id} failed: ${e.message || e.code || e}`); }); } catch (e) { console.warn(`[${RES}] remove ${id}: ${e.message}`); }
}
function revoke(p, gameId, why) {
  const g = GAME[gameId]; if (!g) return;
  send(p, "pkmount:revoke", { kind: g.kind, why });
  setTimeout(() => removeGame(p, gameId), 1200);
  givenOf(p).delete(gameId);
}
function revokeAll(p, why) { for (const id of [...givenOf(p).keys()]) revoke(p, id, why); }
// ทุก 15 วิ: ไอเทมในกระเป๋าหมดแล้ว (ขาย / ให้คนอื่น / แอดมินยึด) -> เอาพาหนะในคลังเกมคืน
function sweep() {
  const B = bag(); if (!B) return;
  for (const p of all()) {
    for (const [gameId, itemId] of [...givenOf(p)]) {
      let n = 0; try { n = Number(B.count(p, itemId)) || 0; } catch { n = 0; }
      if (n <= 0) revoke(p, gameId, "item");
    }
  }
}

// ---------------------------------------------------------------------
// ขี่ / ลง
// ---------------------------------------------------------------------
const pending = new Set();   // player.id ที่กำลังให้ของในคลังเกมอยู่ (กันกดรัว)
// v1.5.1 เป็นสัตว์จากกบแปลงร่าง (Portkey_NPC) = ห้ามขี่
function isAnimal(p) { try { const N = apiOf("Portkey_NPC"); return !!(N && typeof N.formOf === "function" && N.formOf(p)); } catch { return false; } }
const ANIMAL_NO = "เป็นสัตว์อยู่ ขึ้นพาหนะไม่ได้";
function refuseReason(p, gameId) {
  if (isAnimal(p)) return ANIMAL_NO;
  if (!GAME[gameId]) return "ไม่รู้จักพาหนะนี้ แจ้งแอดมินด้วย";
  const z = zoneAt(posOf(p));
  if (z) return `ขี่พาหนะในเขต "${z.name}" ไม่ได้`;
  if (pending.has(p.id)) return "กำลังเรียกพาหนะอยู่ รอสักครู่";
  return null;
}
async function ride(p, gameId, itemId) {
  const why = refuseReason(p, gameId);
  if (why) { notify(p, why, false); return false; }
  pending.add(p.id);
  try {
    const ok = await giveGame(p, gameId);
    if (!ok) { notify(p, "เรียกพาหนะไม่ได้ (เกมไม่รับของ) แจ้งแอดมินด้วย", false); return false; }
    // เรียกผ่าน api โดยไม่มีไอเทม = ไม่เอาคืนเอง
    // v1.4.2 มีในคลังเกมอยู่แล้วก่อนเรียก (ได้จากที่อื่น) = ไม่ผูกกับไอเทม · ไอเทมหมดก็ไม่ยึดของเดิมของผู้เล่นไป
    if (itemId) { if (ok !== "had" || givenOf(p).has(gameId)) givenOf(p).set(gameId, itemId); remember(p, gameId, itemId); }
    send(p, "pkmount:ride", { id: gameId, kind: GAME[gameId].kind, name: prettyName(gameId) });
    return true;
  } finally { pending.delete(p.id); }
}

// ---------------------------------------------------------------------
// เชื่อมกับกระเป๋า: หมวด + ไอเทมตั้งต้น + เมนู "ขี่" + ผล "🐎 ขี่พาหนะ"
// ---------------------------------------------------------------------
const EFFECT = {
  type: "mount", label: "ขี่พาหนะ", icon: "🐎", resource: RES,
  fields: [{ key: "mount", label: "พาหนะ", kind: "select", default: "HippogriffMount", options: () => Object.entries(GAME).map(([id, g]) => [id, g.th]) }],
  check(p, e) { return refuseReason(p, e.mount); },
  run(p, e, ctx) {
    const itemId = ctx && ctx.itemId;
    if (itemId && GAME[e.mount] && !ITEMS[itemId] && quick.known[itemId] !== e.mount) { quick.known[itemId] = e.mount; saveQuick(); }
    ride(p, e.mount, itemId);
  },
};
const MENU = {
  list(p, itemId) { return ITEMS[itemId] ? [{ key: "ride", name: "ขี่ / ลง" }] : []; },
  run(p, itemId) { const it = ITEMS[itemId]; if (!it) return; try { const B = bag(); B && B.closeBag && B.closeBag(p); } catch { /* ไม่เป็นไร */ } ride(p, it.game, itemId); },
};
let bagReady = false;
function registerWithBag() {
  const B = bag(); if (!B) return false;
  try {
    if (typeof B.ensureCategory === "function") B.ensureCategory(CATEGORY);
    for (const [id, it] of Object.entries(ITEMS)) B.ensureItem(id, { label: it.label, icon: it.icon, desc: it.desc, category: CATEGORY.id, maxStack: 1, weight: 1 });
    if (typeof B.registerItemMenu === "function") B.registerItemMenu("pkmounts", MENU);
    if (typeof B.registerEffect === "function") B.registerEffect(EFFECT);
    bagReady = true;
    return true;
  } catch (e) { console.warn(`[${RES}] register with ${BAG}: ${e.message}`); return false; }
}

// ---------------------------------------------------------------------
// v1.1.0 ปุ่มลัด Tab+2 (สัตว์ขี่) / Tab+3 (ไม้กวาด) + ช่องทรงเพชร
// ---------------------------------------------------------------------
const SLOT_KINDS = { animal: ["fly", "ground"], broom: ["broom"] };
const slotOfKind = (kind) => (kind === "broom" ? "broom" : "animal");
// รูปของเกมที่ติดมากับ resource (ui/img) · ไม่มีรูปเฉพาะตัว = ใช้รูปไม้กวาดทั่วไป
const GAME_IMG = {
  HippogriffMount: "UI_T_Mount_Hippogriff_M_Default", OnyxHippogriffMount: "UI_T_Mount_Onyxhippogriff", ThestralMount: "UI_T_Thestral_M_Default", GraphornMount: "UI_T_Graphorn",
  BroomFlyingClass1: "UI_T_Broom8", BroomFlyingClass2: "UI_T_Broom9", BroomFlyingClass3: "UI_T_Broom10", BroomHouse: "UI_T_Item_BroomWindWisp", BroomInfiltrator: "UI_T_Item_BroomWindWisp",
};
for (const b of BROOMS) if (!GAME_IMG[b]) GAME_IMG[b] = `UI_T_Item_${b}`;
const EMPTY_IMG = { animal: "UI_T_Empty_FlyingMount", broom: "UI_T_Empty_Broom" };
const ownImg = (n) => `fw://resources/${RES}/ui/img/${n}.webp`;
// รูปของไอเทมในกระเป๋า (แอดมินตั้งไว้) แปลงแบบเดียวกับ Portkey_Bag
const bagImg = (p) => (!p ? "" : /^(https?:|data:|fw:)/.test(p) ? p : `fw://resources/${BAG}/ui/${String(p).replace(/^\/+/, "")}`);
function charKey(p) {
  try { const B = bag(); if (B && typeof B.accountKey === "function") { const k = B.accountKey(p); if (k) return String(k); } } catch { /* ใช้ค่าสำรอง */ }
  return String(p.accountId || "") || `nick:${p.nickname || "?"}`;
}
function remember(p, gameId, itemId) {
  const g = GAME[gameId]; if (!g || !itemId) return;
  const k = charKey(p), slot = slotOfKind(g.kind);
  const m = quick.last[k] || (quick.last[k] = {});
  if (m[slot] !== itemId) { m[slot] = itemId; saveQuick(); }
}
// v1.1.1 "game:<รหัสเกม>" = พาหนะที่อยู่ในคลังของเกมแล้ว (ไม่ได้มาจากไอเทมในกระเป๋า)
const GAME_KEY = "game:";
const isGameKey = (id) => String(id || "").startsWith(GAME_KEY);
// v1.3.0 "use:<ไอเทม>" = ไอเทมไม้กวาดของระบบอื่นในกระเป๋า · ขี่ = ใช้ไอเทมนั้น
const USE_KEY = "use:";
const isUseKey = (id) => String(id || "").startsWith(USE_KEY);
const useItemOf = (key) => String(key).slice(USE_KEY.length);
const useGameOf = (itemId) => (GAME[quick.useGame[itemId]] ? quick.useGame[itemId] : "BroomHouse");
function isBroomItem(it) {
  if (!it || !it.id || ITEMS[it.id] || quick.known[it.id]) return false;
  return /^broom[_-]/i.test(it.id) || /ไม้กวาด/.test(String(it.label || ""));
}
function bagBrooms(p) {
  const B = bag(); if (!B || typeof B.items !== "function" || typeof B.use !== "function") return [];
  let list = []; try { list = B.items().filter(isBroomItem); } catch (e) { warnOnce("items", `bag items(): ${e.message}`); return []; }
  return list.filter((it) => { try { return Number(B.count(p, it.id)) > 0; } catch { return false; } }).map((it) => USE_KEY + it.id);
}
function gameOfItem(itemId) {
  if (isGameKey(itemId)) { const g = String(itemId).slice(GAME_KEY.length); return GAME[g] ? g : null; }
  if (isUseKey(itemId)) return useGameOf(useItemOf(itemId));
  return ITEMS[itemId] ? ITEMS[itemId].game : GAME[quick.known[itemId]] ? quick.known[itemId] : null;
}
// พาหนะในคลังของเกมที่ไม่ได้มาจากไอเทมในกระเป๋าของเรา
function gameOwned(p, slot) {
  const ours = givenOf(p);
  return Object.keys(GAME).filter((g) => (!slot || SLOT_KINDS[slot].includes(GAME[g].kind)) && !ours.has(g) && invHas(p, g)).map((g) => GAME_KEY + g);
}
const prettyName = (g) => GAME[g].th.replace(/([a-z])([A-Z0-9])/g, "$1 $2");
// ไอเทมพาหนะที่ผู้เล่นมีในช่องนั้น (เรียงตามรายการไอเทมพาหนะ)
function ownedFor(p, slot) {
  const B = bag();
  const ids = [...Object.keys(ITEMS), ...Object.keys(quick.known).filter((id) => !ITEMS[id])];
  const inBag = !B ? [] : ids.filter((id) => {
    const g = GAME[gameOfItem(id)];
    if (!g || !SLOT_KINDS[slot].includes(g.kind)) return false;
    try { return Number(B.count(p, id)) > 0; } catch { return false; }
  });
  return [...inBag, ...(slot === "broom" ? bagBrooms(p) : []), ...gameOwned(p, slot)];
}
function pickFor(p, slot) {
  const owned = ownedFor(p, slot); if (!owned.length) return null;
  const last = (quick.last[charKey(p)] || {})[slot];
  return owned.includes(last) ? last : owned[0];
}
// ข้อมูลแสดงผลของไอเทมพาหนะ 1 ชิ้น (ช่อง Tab + หน้าเลือก)
function entryView(itemId) {
  const gameId = gameOfItem(itemId), slot = slotOfKind(GAME[gameId].kind);
  const base = { has: true, itemId, kind: GAME[gameId].kind, gameId, src: isGameKey(itemId) ? "game" : "bag" };
  if (isGameKey(itemId)) return { ...base, name: prettyName(gameId), img: ownImg(GAME_IMG[gameId] || EMPTY_IMG[slot]) };
  if (isUseKey(itemId)) {
    const id = useItemOf(itemId); let label = id, image = "";
    try { const it = bag().items().find((x) => x.id === id); if (it) { label = it.label || id; image = it.image || ""; } } catch { /* ใช้ค่าตั้งต้น */ }
    return { ...base, src: "use", name: label, img: bagImg(image) || ownImg(quick.useGame[id] ? GAME_IMG[quick.useGame[id]] : EMPTY_IMG[slot]) };
  }
  let label = ITEMS[itemId] ? ITEMS[itemId].label : itemId, image = "";
  try { const B = bag(); const it = B && typeof B.items === "function" ? B.items().find((x) => x.id === itemId) : null; if (it) { label = it.label || label; image = it.image || ""; } } catch { /* ใช้ค่าตั้งต้น */ }
  return { ...base, name: label, img: bagImg(image) || ownImg(GAME_IMG[gameId] || EMPTY_IMG[slot]) };
}
function slotView(p, slot) {
  const itemId = pickFor(p, slot);
  if (!itemId) return { has: false, name: slot === "broom" ? "ไม่มีไม้กวาด" : "ไม่มีสัตว์ขี่", img: ownImg(EMPTY_IMG[slot]) };
  const { gameId, src, ...v } = entryView(itemId);   // ช่อง Tab ไม่ต้องใช้ 2 ค่านี้
  return v;
}
const slotsOf = (p) => ({ animal: slotView(p, "animal"), broom: slotView(p, "broom") });
Events.onClient("pkmount:slots", (p) => send(p, "pkmount:slots", slotsOf(p)));
Events.onClient("pkmount:quick", (p, raw) => {
  const d = parseD(raw);
  const slot = d.slot === "broom" ? "broom" : d.slot === "animal" ? "animal" : null;
  if (!slot) return;
  // กำลังขี่ชนิดนี้อยู่ (client บอกมา) = ลง · ฝั่ง client ลงเองแล้ว ไม่ต้องทำอะไร
  const itemId = pickFor(p, slot);
  if (!itemId) return notify(p, slot === "broom" ? "ไม่มีไม้กวาดในกระเป๋า" : "ไม่มีสัตว์ขี่ในกระเป๋า", false);
  return rideKey(p, itemId);
});
// พาหนะจากคลังเกม: ขี่โดยไม่ผูกไอเทม (ไม่ยึดคืน) แต่จำว่าใช้ตัวนี้ล่าสุด
const BROOM_IDS = () => Object.keys(GAME).filter((g) => GAME[g].kind === "broom");
function rideKey(p, itemId) {
  const g = gameOfItem(itemId);
  if (isGameKey(itemId)) return ride(p, g, null).then((ok) => { if (ok) remember(p, g, itemId); return ok; });
  if (isUseKey(itemId)) return rideUse(p, itemId);
  return ride(p, g, itemId);
}

// v1.3.0 ใช้ไอเทมไม้กวาดของระบบอื่น แล้วขึ้นไม้กวาดที่ได้ในคลังเกม
function rideUse(p, key) {
  if (isAnimal(p)) { notify(p, ANIMAL_NO, false); return Promise.resolve(false); }   // ก่อนใช้ไอเทม ไม่งั้นของหายฟรี
  const id = useItemOf(key), B = bag();
  if (!B || typeof B.use !== "function") { notify(p, "ต้องใช้ Portkey_Bag 2.12.1 ขึ้นไป", false); return Promise.resolve(false); }
  const before = new Set(BROOM_IDS().filter((g) => invHas(p, g)));
  let ok = false;
  try { ok = B.use(p, id) === true; } catch (e) { console.warn(`[${RES}] use ${id} for ${p.nickname || p.id}: ${e.message}`); }
  if (!ok) return Promise.resolve(false);   // กระเป๋าแจ้งเหตุผลเองแล้ว
  remember(p, useGameOf(id), key);
  return new Promise((resolve) => setTimeout(() => {
    const now = BROOM_IDS().filter((g) => invHas(p, g));
    const got = now.find((g) => !before.has(g)) || (now.includes(quick.useGame[id]) ? quick.useGame[id] : null) || now[0] || null;
    if (!got) { console.warn(`[${RES}] used ${id} but no game broom appeared for ${p.nickname || p.id}`); notify(p, "ใช้ไอเทมแล้ว แต่ไม่พบไม้กวาดในคลังเกม", false); return resolve(false); }
    if (quick.useGame[id] !== got) { quick.useGame[id] = got; saveQuick(); }
    send(p, "pkmount:ride", { id: got, kind: "broom", name: prettyName(got), keep: true });
    resolve(true);
  }, 1500));
}

// ---------------------------------------------------------------------
// v1.2.0 หน้าเลือกไม้กวาด / สัตว์ขี่ (ui/picker.html)
// ---------------------------------------------------------------------
const favOf = (p) => { const k = charKey(p); return Array.isArray(quick.fav[k]) ? quick.fav[k] : []; };
function pickerData(p) {
  const last = quick.last[charKey(p)] || {};
  const list = (slot) => { const cur = pickFor(p, slot); return ownedFor(p, slot).map((id) => ({ ...entryView(id), cur: id === cur })); };
  return { broom: list("broom"), animal: list("animal"), fav: favOf(p).slice(), last: { broom: last.broom || "", animal: last.animal || "" } };
}
const sendPicker = (p, open) => send(p, "pkmount:picker", { open: !!open, ...pickerData(p) });
Events.onClient("pkmount:pickerOpen", (p) => sendPicker(p, true));
Events.onClient("pkmount:pick", (p, raw) => {
  const d = parseD(raw);
  const itemId = clip(d.itemId, 60), g = GAME[gameOfItem(itemId)];
  if (!g) return notify(p, "ไม่รู้จักพาหนะนี้", false);
  const slot = slotOfKind(g.kind);
  if (!ownedFor(p, slot).includes(itemId)) return notify(p, "ไม่มีพาหนะนี้แล้ว", false);
  remember(p, gameOfItem(itemId), itemId);   // ตั้งช่อง Tab ทันที แม้ขี่ไม่ได้ (เช่น อยู่ในเขตห้ามขี่)
  if (d.ride === false) return sendPicker(p, false);
  return rideKey(p, itemId);
});
Events.onClient("pkmount:fav", (p, raw) => {
  const d = parseD(raw);
  const itemId = clip(d.itemId, 60);
  if (!GAME[gameOfItem(itemId)]) return;
  const k = charKey(p), list = favOf(p).filter((x) => x !== itemId);
  if (d.on) list.unshift(itemId);
  quick.fav[k] = list.slice(0, 40); saveQuick();
  sendPicker(p, false);
});
Events.on("chatCommand", (p, message, command) => {
  const c = String(command || "").toLowerCase();
  if (c === "brooms" || c === "mounts") send(p, "pkmount:pickerKey", { tab: c === "mounts" ? "animal" : "broom" });
});

// ---------------------------------------------------------------------
// หน้า 🐎 พาหนะ ในเมนู ADMIN
// ---------------------------------------------------------------------
const PERMS = [["mountsZones", "ตั้งเขตห้ามขี่พาหนะ"]];
const anyPerm = (p) => PERMS.some(([k]) => can(p, k));
// v1.4.0 แท็บ 🏁 สนามแข่ง: สิทธิ์ของ Portkey_BroomRace เอง
const RACE = "Portkey_BroomRace";
const raceOn = () => !!apiOf(RACE);
const raceCan = (p) => { try { return raceOn() && !!(host() && host().can(p, `${RACE}.raceManage`)); } catch { return false; } };
const pageSees = (p) => anyPerm(p) || raceCan(p);
const err = (e) => ({ error: e });
const refreshAdmin = () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
function pageState(p) {
  if (!pageSees(p)) return null;
  const tabs = (anyPerm(p) ? ["animal", "broom"] : []).concat(raceCan(p) ? ["race"] : []);
  if (!anyPerm(p)) return { version: VERSION, tabs, bag: !!bag(), zones: [], items: [], game: [] };
  const me = posOf(p);
  const riders = (z) => all().filter((pl) => inZone.get(pl.id) === z.name).length;
  return {
    version: VERSION, bag: !!bag(),
    zones: store.zones.map((z) => ({ id: z.id, name: z.name, r: z.r, here: riders(z),
      d: me && (z.areaId || "Overland") === me.areaId ? Math.round(Math.max(0, distCm(z, me) / 100 - z.r)) : null })),
    items: Object.entries(ITEMS).map(([id, it]) => ({ id, label: it.label, icon: it.icon, game: GAME[it.game].th, slot: slotOfKind(GAME[it.game].kind) })),
    // v1.4.0 พาหนะทั้งหมดของเกม พร้อมรูป
    game: Object.entries(GAME).map(([id, g]) => ({ id, name: prettyName(id), slot: slotOfKind(g.kind), kind: g.kind, img: ownImg(GAME_IMG[id] || EMPTY_IMG[slotOfKind(g.kind)]) })),
    tabs,
  };
}
const ACTS = {
  zoneAdd(a, d) {
    if (!can(a, "mountsZones")) return err("คุณไม่มีสิทธิ์");
    const at = posOf(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    const z = { id: newId(), name: clip(d.name, 30) || `เขตห้ามขี่ ${store.zones.length + 1}`, x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), areaId: at.areaId, r: num(d.r, 3, 500, 30) };
    store.zones.push(z); save(); refreshAdmin();
    log("mounts", a, null, { zoneAdd: z.name, r: z.r });
    return `สร้าง "${z.name}" รัศมี ${z.r} ม. แล้ว`;
  },
  zoneSet(a, d) {
    if (!can(a, "mountsZones")) return err("คุณไม่มีสิทธิ์");
    const z = store.zones.find((x) => x.id === d.id); if (!z) return err("ไม่พบเขต");
    if (d.name !== undefined) z.name = clip(d.name, 30) || z.name;
    if (d.r !== undefined) z.r = num(d.r, 3, 500, z.r);
    if (d.here) { const at = posOf(a); if (!at) return err("อ่านตำแหน่งไม่ได้"); Object.assign(z, { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), areaId: at.areaId }); }
    save(); refreshAdmin();
    log("mounts", a, null, { zoneSet: z.name, r: z.r });
    return "บันทึกเขตแล้ว";
  },
  zoneDel(a, d) {
    if (!can(a, "mountsZones")) return err("คุณไม่มีสิทธิ์");
    const z = store.zones.find((x) => x.id === d.id); if (!z) return err("ไม่พบเขต");
    store.zones = store.zones.filter((x) => x !== z); save(); refreshAdmin();
    log("mounts", a, null, { zoneDel: z.name });
    return `ลบ "${z.name}" แล้ว`;
  },
  zoneGoto(a, d) {
    if (!can(a, "mountsZones")) return err("คุณไม่มีสิทธิ์");
    const z = store.zones.find((x) => x.id === d.id); if (!z) return err("ไม่พบเขต");
    try { a.teleport(z.x, z.y, z.z, { snapToGround: true }); } catch (e) { return err(`วาร์ปไม่ได้: ${e.message}`); }
    return null;
  },
};
let hostWarned = false;
function registerWithHost() {
  const api = host();
  if (!api) { if (!hostWarned) console.warn(`[${RES}] ${HOST} v1.9.0+ not found: admin page off`); hostWarned = true; return false; }
  hostWarned = false;
  try {
    api.registerPerms(RES, PERMS, "พาหนะ");
    api.registerPage({ id: PAGE_ID, name: "พาหนะ", resource: RES, script: `/${RES}/ui/admin-page.js?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`, show: pageSees, state: pageState,
      act(p, type, data) { const fn = ACTS[type]; return fn ? fn(p, data || {}) : null; } });
    return true;
  } catch (e) { console.warn(`[${RES}] register with ${HOST}: ${e.message}`); return false; }
}

// ---------------------------------------------------------------------
// /checkmount (ข้อความภาษาอังกฤษ: แชทในเกมไม่มีฟอนต์ไทย)
// ---------------------------------------------------------------------
const checks = new Map();   // player.id -> timer รอคำตอบจาก client
function checkLines(p) {
  const B = bag();
  const owned = B ? Object.keys(ITEMS).filter((id) => { try { return Number(B.count(p, id)) > 0; } catch { return false; } }) : [];
  const z = zoneAt(posOf(p));
  return [
    `Portkey_Mounts v${VERSION} · Bag ${B ? (bagReady ? "OK" : "found, not registered") : "MISSING"} · admin page ${host() ? "OK" : "MISSING"}`,
    `Mount items in bag: ${owned.length ? owned.join(", ") : "none"} · game mounts given: ${[...givenOf(p).keys()].join(", ") || "none"}`,
    `Mounts in game inventory: ${gameOwned(p).map((k) => k.slice(GAME_KEY.length)).join(", ") || "none"}`,
    `Broom items from other resources in bag: ${bagBrooms(p).map(useItemOf).join(", ") || "none"}${B && typeof B.use !== "function" ? " (Portkey_Bag too old: need 2.12.1+)" : ""}`,
    `Hotkeys: Tab+2 animal = ${pickFor(p, "animal") || "none"} · Tab+3 broom = ${pickFor(p, "broom") || "none"}`,
    `No-ride zones: ${store.zones.length} · ${z ? `you are INSIDE "${z.name}" (riding blocked)` : "you are outside all zones"}`,
  ];
}
Events.on("chatCommand", (p, message, command) => {
  if (String(command || "").toLowerCase() !== "checkmount") return;
  for (const l of checkLines(p)) chat(p, l);
  send(p, "pkmount:check", {});
  clearTimeout(checks.get(p.id));
  checks.set(p.id, setTimeout(() => { checks.delete(p.id); chat(p, "Client: no answer (Portkey_Mounts client script not running?)"); }, 4000));
});
Events.onClient("pkmount:state", (p, raw) => {
  const d = parseD(raw);
  if (!checks.has(p.id)) return;
  clearTimeout(checks.get(p.id)); checks.delete(p.id);
  const yn = (v) => (v === true ? "yes" : v === false ? "no" : "?");
  chat(p, `Client: broom ${yn(d.broom)} · flying mount ${yn(d.fly)} · ground mount ${yn(d.ground)} · can mount here ${yn(d.canMount)} · tool wheel ${d.wheel === false ? "OFF" : "on"}`);
});
// ฝั่ง client เรียกไม่ขึ้น: บันทึกไว้ให้แอดมินดู
Events.onClient("pkmount:fail", (p, raw) => {
  const d = parseD(raw);
  console.warn(`[${RES}] ${p.nickname || p.id}: cannot ride ${clip(d.id, 40)} (${clip(d.reason, 80)})`);
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
Events.on("playerDisconnected", (p) => { given.delete(p.id); inZone.delete(p.id); pending.delete(p.id); clearTimeout(checks.get(p.id)); checks.delete(p.id); });
let started = false, zoneTimer = null, sweepTimer = null;
function startUp() {
  if (started) return; started = true;
  if (!registerWithHost()) { let k = 0; const t = setInterval(() => { if (registerWithHost() || ++k > 30) clearInterval(t); }, 2000); }
  if (!registerWithBag()) { console.warn(`[${RES}] ${BAG} not found: mount items off until it starts`); let k = 0; const t = setInterval(() => { if (registerWithBag() || ++k > 30) clearInterval(t); }, 2000); }
  zoneTimer = setInterval(checkZones, 1000);
  sweepTimer = setInterval(sweep, 15000);
  console.log(`[${RES}] v${VERSION} ready · ${Object.keys(ITEMS).length} mount items · ${store.zones.length} no-ride zones · Bag ${bag() ? "OK" : "MISSING"} · data: ${DATA_DIR}`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) setTimeout(registerWithHost, 500);
  if (name === BAG) setTimeout(registerWithBag, 500);
});
setTimeout(startUp, 2000);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  clearInterval(zoneTimer); clearInterval(sweepTimer);
  saveNow(); saveQuickNow();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  try { const B = bag(); if (B) { B.unregisterItemMenu && B.unregisterItemMenu("pkmounts"); B.unregisterEffect && B.unregisterEffect("mount"); } } catch { /* ไม่เป็นไร */ }
});

Exports.register("api", {
  version: VERSION,
  /** สั่งให้ขี่พาหนะของเกม (gameId เช่น "HippogriffMount") · itemId = ไอเทมกระเป๋าที่ใช้เรียก (หมดแล้วเอาคืน) */
  ride: (p, gameId, itemId) => ride(p, gameId, itemId),
  zones: () => store.zones.map((z) => ({ ...z })),
  inNoRideZone: (p) => !!zoneAt(posOf(p)),
});
