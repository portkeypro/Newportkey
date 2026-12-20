// =====================================================================
// Portkey_studenid (ฝั่งเซิร์ฟเวอร์)  v1.1.0
// 🪪 บัตรนักเรียน (IDENTITY CARD) เป็นไอเท็มในกระเป๋า Portkey_Bag
// - ได้บัตรอัตโนมัติตอนหมวกคัดสรรบ้าน (Portkey_Dormitory) หรือตอนเข้าเกมถ้ามีบ้านแล้วแต่ยังไม่เคยได้บัตร
// - คลิกขวาที่บัตร: "🪪 ใช้" = โชว์บัตร (คนที่ยืนใกล้ในระยะ 1 เมตรเห็นด้วย) · "✏️ แก้ไขบัตร" = เปลี่ยนรูป
// - v1.1.0 บัตรให้คนอื่นไม่ได้ และทิ้งไม่ได้
// - บนบัตร: รูป · ชื่อตัวละคร · บ้าน · วันเกิด / สัญชาติ / ตำแหน่ง = Unknown (ไว้ก่อน)
//   ชั้นปี (แอดมินตั้งในเมนู Home) · OWL POST เลข 4 หลักไม่ซ้ำ · ลายเซ็นสร้างจากชื่อ
// - เมนู Home (sixski-admin) หน้า 🪪 บัตรนักเรียน: จัดชั้นปีทีละหลายคน / บัตรทั้งหมด / ตั้งค่าบัตร
// - คำสั่งแชท /checkid ตรวจบัตรของตัวเองและการเชื่อมต่อ
// v1.1.1 เปิดก่อน sixski-admin / Portkey_Bag / Portkey_Dormitory ได้: ลองเชื่อมซ้ำทุก 2 วินาทีจนได้ (สูงสุด 2 นาที)
// v1.1.0 ย้ายมาจาก PortkeyProj: Portkey_Admin -> sixski-admin · Portkey_house -> Portkey_Dormitory
//        ข้อมูลบัตรผูกกับตัวละคร (เลขตัวละครของ Foundations) ไม่ใช่ player id
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_studenid";
const VERSION = "1.1.1";
const HOST = "sixski-admin";
const PAGE_ID = "studenid";
const ITEM_ID = "student_id_card";
const HOUSES = ["Gryffindor", "Ravenclaw", "Hufflepuff", "Slytherin"];
const MAX_YEAR = 7, GRADUATED = 8;
const RANGE_MIN = 50, RANGE_MAX = 1000;   // ระยะโชว์บัตร (ซม.)
const POSITIONS = ["tl", "tc", "tr", "ml", "mc", "mr", "bl", "bc", "br"];   // ตำแหน่งบัตรบนจอ (แถว t/m/b + คอลัมน์ l/c/r)
const SIZE_MIN = 15, SIZE_MAX = 70;   // ขนาดบัตร (% ความกว้างจอ)
const ITEM_DEF = { label: "บัตรนักเรียน", icon: "🪪", desc: "IDENTITY CARD · คลิกขวา > ใช้ เพื่อโชว์ (คนใกล้ๆ เห็นด้วย) · แก้ไขบัตร เพื่อเปลี่ยนรูป · ให้คนอื่นหรือทิ้งไม่ได้",
  maxStack: 1, weight: 0, noGive: true, noDrop: true, managedBy: RES };

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
const getApi = (res, name = "api") => { try { return Exports.get(res, name) || null; } catch { return null; } };
function admin() { const a = getApi(HOST); return a && typeof a.registerPage === "function" ? a : null; }
function bag() { return getApi("Portkey_Bag"); }
function dorm() { const d = getApi("Portkey_Dormitory"); return d && typeof d.houseOf === "function" ? d : null; }
const can = (player, perm) => { try { const a = admin(); return !!(a && a.can(player, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, actor, target, detail) => { try { admin() && admin().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } };
const refreshPage = () => { try { admin() && admin().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
const sidOf = (p) => { try { const a = admin(); if (a && typeof a.sidOf === "function") return a.sidOf(p); } catch { /* ไม่มี */ } return p ? p.id : 0; };
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function toast(player, msg, ok = true) { send(player, "pksid:msg", { msg, ok }); }
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "🪪 บัตรนักเรียน", color: 0xd9b46aff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
function onlinePlayers() {
  try { const all = PlayerManager.getAll(); return all ? [...all].filter(Boolean) : []; } catch { return []; }
}

// ---------------------------------------------------------------------
// ที่เก็บไฟล์ (data/Portkey_studenid/)
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const DATA_DIR = process.env.PKSID_DATA_DIR || path.join(path.resolve(RES_DIR, "..", ".."), "data", RES);

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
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
  s.timer = setTimeout(() => { s.timer = null; try { writeJson(s.file, s.data); } catch (e) { console.warn(`[${RES}] save ${name} failed: ${e.message}`); } }, 1000);
}
function flushAll() {
  for (const s of Object.values(stores)) {
    if (s.timer) { clearTimeout(s.timer); s.timer = null; }
    try { writeJson(s.file, s.data); } catch { /* ไม่เป็นไร */ }
  }
}

// บัตรของแต่ละตัวละคร { "c<เลขตัวละคร>": { name, owl, year, photo, house, given, at } }
const cards = store("cards", {});
const settings = store("settings", { range: 100, autoGive: true, pos: "tr", size: 34 });
if (!Number.isFinite(Number(settings.range))) settings.range = 100;
if (settings.autoGive === undefined) settings.autoGive = true;
if (!POSITIONS.includes(settings.pos)) settings.pos = "tr";
if (!(Number(settings.size) >= SIZE_MIN && Number(settings.size) <= SIZE_MAX)) settings.size = 34;
const look = () => ({ pos: settings.pos, size: settings.size });

// ---------------------------------------------------------------------
// ตัวละคร: ผูกบัตรกับเลขตัวละครของ Foundations (ไม่เปลี่ยนเมื่อออกแล้วเข้าใหม่)
// ---------------------------------------------------------------------
const charId = new Map();     // player.id -> เลขตัวละคร (จาก hmp:character:loaded)
const charName = new Map();   // player.id -> ชื่อตัวละคร
function characterIdOf(player) {
  if (!player) return null;
  const c = charId.get(player.id);
  if (c) return c;
  try {
    const core = Imports.get("hmp-core");
    const ch = core && core.characters && core.characters.active(player);
    if (ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "") return String(ch.id);
  } catch { /* ยังไม่มี */ }
  return null;
}
/** กุญแจบัตร: "c<เลขตัวละคร>" · ยังไม่รู้ตัวละคร = null (ยังไม่สร้าง/แจกบัตร) */
function cardKey(player) {
  const cid = characterIdOf(player);
  return cid ? `c${cid}` : null;
}
function nameOf(player) {
  const c = player && charName.get(player.id);
  if (c) return c;
  try { return String(player.nickname || player.name || ""); } catch { return ""; }
}
function houseOf(player) {
  const d = dorm();
  let v = "";
  try { v = d ? String(d.houseOf(player) || "") : ""; } catch { v = ""; }
  return HOUSES.includes(v) ? v : "";
}
function newOwl() {
  const used = new Set(Object.values(cards).map((c) => c.owl));
  if (used.size >= 9000) return String(Date.now() % 100000);
  for (;;) { const n = String(1000 + Math.floor(Math.random() * 9000)); if (!used.has(n)) return n; }
}
// บัตรจากเวอร์ชันเก่า (v1.0.x ผูกกับ accountId): ย้ายมาเป็นของตัวละครแรกของบัญชีที่เข้าเกม
function legacyKey(player) {
  let a = "";
  try { a = String(player.accountId || ""); } catch { a = ""; }
  return a && !/^c\d/.test(a) && Object.prototype.hasOwnProperty.call(cards, a) ? a : null;
}
function cardOf(player, create) {
  const k = cardKey(player);
  if (!k) return null;
  if (!cards[k]) { const old = legacyKey(player); if (old) { cards[k] = cards[old]; delete cards[old]; save("cards"); } }
  let c = cards[k];
  if (!c && create) { c = cards[k] = { name: nameOf(player), owl: newOwl(), year: 1, photo: "", house: houseOf(player), given: false, at: Date.now() }; save("cards"); }
  return c || null;
}
// อัปเดตชื่อ/บ้านล่าสุด (รายชื่อในเมนูแอดมินใช้ตอนผู้เล่นออฟไลน์)
function touch(player) {
  const c = cardOf(player, false);
  if (!c) return null;
  const n = nameOf(player), h = houseOf(player);
  if ((n && c.name !== n) || (h && c.house !== h)) { if (n) c.name = n; if (h) c.house = h; save("cards"); }
  return c;
}
const yearText = (y) => (Number(y) >= GRADUATED ? "Graduated" : `Year ${Math.max(1, Math.min(MAX_YEAR, Number(y) || 1))}`);
function view(player, c) {
  return { name: c.name || nameOf(player), house: houseOf(player) || c.house || "", year: yearText(c.year), owl: c.owl,
    photo: c.photo || "", dob: "Unknown", nationality: "Unknown", position: "Unknown" };
}
function cleanPhoto(url) {
  const s = String(url || "").trim().slice(0, 600);
  if (!s) return "";
  if (!/^https?:\/\/[^\s"'<>\\]+$/i.test(s)) return null;
  return s;
}

// ---------------------------------------------------------------------
// แจกบัตร (ไอเท็มในกระเป๋า) · v1.1.0 ให้คนอื่นไม่ได้ / ทิ้งไม่ได้
// ---------------------------------------------------------------------
function ensureItem() {
  const b = bag();
  if (!b) return false;
  if (typeof b.registerItem === "function") return !!b.registerItem(ITEM_ID, ITEM_DEF);
  if (typeof b.ensureItem === "function") return !!b.ensureItem(ITEM_ID, ITEM_DEF);
  return false;
}
/** ให้บัตร: force = แจกซ้ำแม้เคยได้แล้ว (แอดมินกด) คืน { ok, msg } */
function giveCard(player, force) {
  if (!houseOf(player)) return { ok: false, msg: "ยังไม่มีบ้าน" };
  if (!cardKey(player)) return { ok: false, msg: "ตัวละครยังโหลดไม่เสร็จ" };
  const b = bag();
  if (!b || !ensureItem()) return { ok: false, msg: "ไม่พบ Portkey_Bag" };
  const c = cardOf(player, true);
  touch(player);
  if (!force && c.given) return { ok: false, msg: "เคยได้บัตรแล้ว" };
  if (b.count(player, ITEM_ID) > 0) { if (!c.given) { c.given = true; save("cards"); } return { ok: false, msg: "มีบัตรในกระเป๋าอยู่แล้ว" }; }
  const r = b.give(player, ITEM_ID, 1);
  if (!r || !r.ok) return { ok: false, msg: (r && r.msg) || "ใส่กระเป๋าไม่ได้" };
  c.given = true; save("cards");
  toast(player, "🪪 ได้รับบัตรนักเรียนแล้ว (ดูในกระเป๋า)");
  return { ok: true };
}
function autoGive(player) {
  if (!settings.autoGive || !player) return;
  try { const r = giveCard(player, false); if (r.ok) log("studentCard", null, player, { give: "auto" }); } catch (e) { console.warn(`[${RES}] auto give failed: ${e && e.message}`); }
}

// ---------------------------------------------------------------------
// โชว์บัตร: คนที่ยืนใกล้ในระยะ settings.range ซม. เห็นด้วย
// ---------------------------------------------------------------------
function posOf(player) {
  let loc = null, p = null;
  try { loc = player.location(); } catch { /* ยังไม่พร้อม */ }
  try { p = player.position; } catch { /* ยังไม่พร้อม */ }
  const src = p || loc;
  if (!src || typeof src.x !== "number") return null;
  let world = 0;
  try { world = Number(player.virtualWorld) || 0; } catch { world = 0; }
  return { x: src.x, y: src.y, z: src.z, area: (loc && loc.areaId) || "", world };
}
const showing = new Map();   // owner player.id -> Set ของ player.id ที่เห็นบัตร
function nearby(player) {
  const me = posOf(player);
  if (!me) return [];
  const r = Math.max(RANGE_MIN, Math.min(RANGE_MAX, Number(settings.range) || 100));
  return onlinePlayers().filter((o) => {
    if (!o || o.id === player.id) return false;
    const p = posOf(o);
    if (!p || p.world !== me.world || (me.area && p.area && me.area !== p.area)) return false;
    return Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z) <= r;
  });
}
function showCard(player) {
  const c = touch(player) || cardOf(player, false);
  if (!c) return toast(player, "ยังไม่มีข้อมูลบัตร", false);
  if (!houseOf(player)) return toast(player, "ยังไม่มีบ้าน ใช้บัตรไม่ได้", false);
  hideCard(player);
  const v = view(player, c);
  const near = nearby(player);
  showing.set(player.id, new Set(near.map((o) => o.id)));
  send(player, "pksid:show", { mode: "own", from: player.id, card: v, seen: near.length, ...look() });
  for (const o of near) send(o, "pksid:show", { mode: "seen", from: player.id, card: v, by: v.name, ...look() });
}
function hideCard(player) {
  const set = showing.get(player.id);
  if (!set) return;
  showing.delete(player.id);
  for (const o of onlinePlayers()) if (set.has(o.id)) send(o, "pksid:hide", { from: player.id });
}
function openEdit(player) {
  const c = touch(player) || cardOf(player, false);
  if (!c) return toast(player, "ยังไม่มีข้อมูลบัตร", false);
  if (!houseOf(player)) return toast(player, "ยังไม่มีบ้าน ใช้บัตรไม่ได้", false);
  hideCard(player);
  send(player, "pksid:edit", { card: view(player, c) });
}

function onClose(player) { hideCard(player); }
function onPhoto(player, raw) {
  let p = raw;
  if (typeof p === "string") { try { p = JSON.parse(p); } catch { p = {}; } }
  const c = cardOf(player, false);
  if (!c) return toast(player, "ยังไม่มีบัตร", false);
  const b = bag();
  if (!b || !(b.count(player, ITEM_ID) > 0)) return toast(player, "ต้องมีบัตรนักเรียนในกระเป๋า", false);
  const url = cleanPhoto(p && p.url);
  if (url === null) return toast(player, "ลิงก์รูปต้องขึ้นต้นด้วย http:// หรือ https://", false);
  c.photo = url; c.at = Date.now(); save("cards");
  log("studentCard", player, player, { photo: url ? "set" : "clear" });
  toast(player, url ? "บันทึกรูปบนบัตรแล้ว 🪪" : "ลบรูปบนบัตรแล้ว");
  send(player, "pksid:saved", { card: view(player, c) });
  refreshPage();
}
Events.onClient("pksid:close", onClose);
Events.onClient("pksid:photo", onPhoto);

// ---------------------------------------------------------------------
// กระเป๋า: คลิกขวาที่บัตร
// ---------------------------------------------------------------------
const itemMenu = {
  list(player, itemId) { return itemId === ITEM_ID ? [{ key: "use", name: "🪪 ใช้" }, { key: "edit", name: "✏️ แก้ไขบัตร" }] : []; },
  run(player, itemId, key) {
    if (itemId !== ITEM_ID) return;
    const b = bag();
    try { b && b.closeBag(player); } catch { /* ไม่เป็นไร */ }
    if (!cardOf(player, false)) cardOf(player, true);
    if (key === "use") showCard(player);
    else if (key === "edit") openEdit(player);
  },
};
let bagOk = false;
function registerWithBag(quiet) {
  const b = bag();
  if (!b || typeof b.registerItemMenu !== "function") { bagOk = false; if (!quiet) console.error(`[${RES}] Portkey_Bag not found! Start Portkey_Bag first.`); return false; }
  ensureItem();
  try { b.unregisterItemMenu("studenid"); } catch { /* ไม่เป็นไร */ }
  b.registerItemMenu("studenid", itemMenu);
  bagOk = true;
  return true;
}

// ---------------------------------------------------------------------
// เมนู Home (sixski-admin): หน้า 🪪 บัตรนักเรียน
// ---------------------------------------------------------------------
const PERMS = [["studentCard", "บัตรนักเรียน: ตั้งชั้นปี / แจกบัตร / ตั้งค่าบัตร"]];
const err = (e) => ({ error: e });

function onlineByKey() {
  const m = {};
  for (const p of onlinePlayers()) { try { const k = cardKey(p); if (k) { m[k] = p; touch(p); } } catch { /* ไม่เป็นไร */ } }
  return m;
}
function pageState(player) {
  if (!can(player, "studentCard")) return null;
  const on = onlineByKey();
  const list = Object.entries(cards).map(([k, c]) => {
    const o = on[k];
    return { key: k, name: c.name || "?", house: (o && houseOf(o)) || c.house || "", owl: c.owl, year: Number(c.year) || 1,
      online: !!o, sid: o ? sidOf(o) : 0, given: !!c.given, photo: !!c.photo };
  }).sort((a, b) => a.name.localeCompare(b.name));
  return { version: VERSION, list, settings: { range: settings.range, autoGive: !!settings.autoGive, pos: settings.pos, size: settings.size }, maxYear: MAX_YEAR, sizeMin: SIZE_MIN, sizeMax: SIZE_MAX };
}
const keyOk = (k) => (Object.prototype.hasOwnProperty.call(cards, String(k || "")) ? String(k) : null);
function playerByKey(k) { return onlinePlayers().find((p) => cardKey(p) === k) || null; }

const ADMIN = {
  setYear(actor, p) {
    const y = Math.trunc(Number(p.year));
    if (!(y >= 1 && y <= GRADUATED)) return err("ชั้นปีไม่ถูกต้อง");
    const keys = (Array.isArray(p.keys) ? p.keys : []).slice(0, 1000).map(keyOk).filter(Boolean);
    if (!keys.length) return err("ยังไม่ได้เลือกใคร");
    const names = [];
    for (const k of keys) {
      const c = cards[k];
      if (!c || Number(c.year) === y) continue;
      c.year = y; names.push(c.name || "?");
      const pl = playerByKey(k);
      if (pl) toast(pl, `🎓 ชั้นปีบนบัตรของคุณเปลี่ยนเป็น ${yearText(y)}`);
    }
    save("cards");
    log("studentCard", actor, null, { year: yearText(y), count: names.length, names: names.slice(0, 50).join(", ") });
    refreshPage();
    return names.length ? `🎓 ตั้ง ${names.length} คนเป็น ${yearText(y)} แล้ว` : `ทุกคนที่เลือกเป็น ${yearText(y)} อยู่แล้ว`;
  },
  give(actor, p) {
    const k = keyOk(p.key);
    const pl = k ? playerByKey(k) : null;
    if (!pl) return err("ผู้เล่นต้องออนไลน์อยู่จึงแจกบัตรได้");
    const r = giveCard(pl, true);
    if (!r.ok) return err(`แจกบัตรไม่ได้: ${r.msg}`);
    log("studentCard", actor, pl, { give: "admin" });
    refreshPage();
    return `🪪 แจกบัตรให้ ${nameOf(pl)} แล้ว`;
  },
  clearPhoto(actor, p) {
    const k = keyOk(p.key);
    if (!k) return err("ไม่พบบัตรนี้");
    cards[k].photo = ""; save("cards");
    log("studentCard", actor, null, { name: cards[k].name, photo: "clear (admin)" });
    refreshPage();
    return `ลบรูปบนบัตรของ ${cards[k].name} แล้ว`;
  },
  settings(actor, p) {
    if (p.range !== undefined) settings.range = Math.max(RANGE_MIN, Math.min(RANGE_MAX, Math.round(Number(p.range) || 100)));
    if (p.autoGive !== undefined) settings.autoGive = !!p.autoGive;
    if (p.pos !== undefined && POSITIONS.includes(String(p.pos))) settings.pos = String(p.pos);
    if (p.size !== undefined) settings.size = Math.max(SIZE_MIN, Math.min(SIZE_MAX, Math.round(Number(p.size) || 34)));
    save("settings");
    log("studentCard", actor, null, { settings: `range ${settings.range} cm, autoGive ${settings.autoGive}, pos ${settings.pos}, size ${settings.size}%` });
    refreshPage();
    return `บันทึกแล้ว: โชว์บัตรในระยะ ${settings.range / 100} เมตร · ตำแหน่งและขนาดใหม่ใช้ตั้งแต่ครั้งต่อไปที่กดใช้บัตร`;
  },
  // ลองดูตำแหน่ง/ขนาดบัตรบนจอของแอดมินเอง (ยังไม่บันทึก)
  preview(actor, p) {
    const pos = POSITIONS.includes(String(p.pos)) ? String(p.pos) : settings.pos;
    const size = Math.max(SIZE_MIN, Math.min(SIZE_MAX, Math.round(Number(p.size) || settings.size)));
    const c = cardOf(actor, false);
    const v = c ? view(actor, c) : { name: nameOf(actor) || "Student Name", house: houseOf(actor) || "Gryffindor", year: "Year 1", owl: "0000", photo: "", dob: "Unknown", nationality: "Unknown", position: "Unknown" };
    if (!v.house) v.house = "Gryffindor";
    send(actor, "pksid:show", { preview: true, mode: "own", card: v, pos, size, ms: 8000 });
    return null;
  },
  previewStop(actor) { send(actor, "pksid:hide", { preview: true }); return null; },
  giveAll(actor) {
    let n = 0;
    for (const pl of onlinePlayers()) { try { if (houseOf(pl) && giveCard(pl, false).ok) n++; } catch { /* ไม่เป็นไร */ } }
    log("studentCard", actor, null, { give: `all online (${n})` });
    refreshPage();
    return n ? `🪪 แจกบัตรให้ ${n} คนที่มีบ้านแต่ยังไม่เคยได้บัตร` : "ทุกคนที่ออนไลน์และมีบ้าน ได้บัตรแล้ว";
  },
};

let adminOk = false;
function registerWithAdmin(quiet) {
  const a = admin();
  if (!a) { adminOk = false; if (!quiet) console.error(`[${RES}] ${HOST} not found! Start ${HOST} first (admin page off).`); return false; }
  try {
    a.registerPerms(RES, PERMS, "บัตรนักเรียน");
    adminOk = !!a.registerPage({
      id: PAGE_ID, name: "บัตรนักเรียน", resource: RES,
      script: `/${RES}/ui/admin-page.js?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`,
      show: (p) => can(p, "studentCard"),
      state: pageState,
      act(p, type, data) {
        const fn = Object.prototype.hasOwnProperty.call(ADMIN, type) ? ADMIN[type] : null;
        if (!fn) return null;
        if (!can(p, "studentCard")) return err("คุณไม่มีสิทธิ์จัดบัตรนักเรียน");
        return fn(p, data || {});
      },
    });
  } catch (e) { adminOk = false; console.warn(`[${RES}] register admin page failed: ${e && e.message}`); }
  return adminOk;
}

// ---------------------------------------------------------------------
// เข้าเกม / ตัวละคร / ถูกคัดสรรบ้าน
// ---------------------------------------------------------------------
function playerOf(x) { return x && typeof x === "object" ? (x.player || (x.session && x.session.player) || null) : null; }
function nameFromCharacter(ch) {
  if (!ch || typeof ch !== "object") return "";
  const full = [ch.firstName || ch.firstname || ch.first_name, ch.middleName || ch.middlename || ch.middle_name, ch.lastName || ch.lastname || ch.last_name].filter(Boolean).join(" ");
  return String(full || ch.name || ch.fullName || ch.displayName || "").trim().slice(0, 60);
}
function onCharacterLoaded(payload) {
  const player = playerOf(payload);
  if (!player) return;
  const ch = payload && payload.character;
  if (ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "") charId.set(player.id, String(ch.id));
  const n = nameFromCharacter(ch);
  if (n) charName.set(player.id, n);
  setTimeout(() => { touch(player); autoGive(player); }, 4000);
}
Events.on("hmp:character:loaded", onCharacterLoaded);
Events.on("playerConnect", (player) => { setTimeout(() => { if (player && player.connected !== false) { touch(player); autoGive(player); } }, 8000); });
Events.on("playerDisconnect", (player) => { if (!player) return; hideCard(player); charId.delete(player.id); charName.delete(player.id); });

// Portkey_Dormitory เรียกตอนหมวกประกาศบ้าน ("" = แอดมินล้างผล ไม่ต้องทำอะไรกับบัตร)
function onSorted(player, h) {
  if (!player || !h || !HOUSES.includes(h)) return;
  setTimeout(() => {
    const c = cardOf(player, true);
    if (c && c.house !== h) { c.house = h; save("cards"); }
    autoGive(player);
    refreshPage();
  }, 500);
}
let houseHooked = false;
function hookHouse() {
  const d = dorm();
  if (!d || typeof d.onSorted !== "function") { houseHooked = false; return false; }
  try { d.onSorted(RES, onSorted); houseHooked = true; } catch { houseHooked = false; }
  return houseHooked;
}

// ---------------------------------------------------------------------
// คำสั่งแชท /checkid : ตรวจบัตรของตัวเอง (แอดมินเห็นการตั้งค่าด้วย)
// ---------------------------------------------------------------------
const yn = (v) => (v ? "✅" : "❌");
function checkLines(p) {
  const b = bag();
  const k = cardKey(p), c = k ? cards[k] : null, h = houseOf(p);
  let inBag = 0;
  try { inBag = b ? b.count(p, ITEM_ID) : 0; } catch { inBag = 0; }
  const it = b && typeof b.item === "function" ? b.item(ITEM_ID) : null;
  const lines = [
    `Portkey_studenid v${VERSION} · กระเป๋า ${yn(!!b)} · หอพัก (บ้าน) ${yn(!!dorm())} ${houseHooked ? "" : "(ยังไม่เชื่อมตอนคัดสรร)"} · เมนู Home ${yn(adminOk)}`,
    `ตัวละคร: ${k ? `เลข ${k.slice(1)}` : "ยังโหลดไม่เสร็จ"} · ชื่อ ${nameOf(p) || "-"} · บ้าน ${h || "ยังไม่มี"}`,
    c ? `บัตรของคุณ: OWL POST ${c.owl} · ${yearText(c.year)} · ${c.given ? "ได้บัตรแล้ว" : "ยังไม่ได้บัตร"} · ในกระเป๋า ${inBag} ใบ · รูป ${c.photo ? "มี" : "ไม่มี"}`
      : `บัตรของคุณ: ยังไม่มี${h ? "" : " (ต้องมีบ้านก่อน)"}`,
    `ไอเท็มบัตร: ${it ? "มีในระบบ" : "ยังไม่มี"} · ล็อกไม่ให้ให้คนอื่น/ทิ้ง ${yn(!!(b && typeof b.registerItem === "function"))}`,
  ];
  if (can(p, "studentCard")) {
    lines.push(`[แอดมิน] บัตรทั้งหมด ${Object.keys(cards).length} ใบ · แจกอัตโนมัติ ${yn(settings.autoGive)} · ระยะเห็นบัตร ${settings.range / 100} เมตร · ตำแหน่ง ${settings.pos} · ขนาด ${settings.size}%`);
  }
  return lines;
}
function onChat(player, message, command) {
  if (String(command || "").toLowerCase() !== "checkid") return;
  for (const l of checkLines(player)) say(player, l);
}
Events.on("chatCommand", onChat);

// ---------------------------------------------------------------------
// คำสั่ง console: pksid list / pksid year <ID> <1-8> / pksid give <ID>  (ID = เลขผู้เล่นในเมนู Home)
// ---------------------------------------------------------------------
function findBySid(id) {
  const a = admin();
  try { if (a && typeof a.findPlayer === "function") return a.findPlayer(String(id)); } catch { /* ไม่มี */ }
  return onlinePlayers().find((p) => String(p.id) === String(id)) || null;
}
Events.on("consoleCommand", (cmd, args) => {
  if (String(cmd).toLowerCase() !== "pksid") return;
  const a = Array.isArray(args) ? args : String(args || "").split(/\s+/).filter(Boolean);
  const sub = String(a[0] || "").toLowerCase();
  if (sub === "list") {
    for (const p of onlinePlayers()) { const c = cardOf(p, false); console.log(`[${RES}] [${sidOf(p)}] ${nameOf(p)}: ${c ? `OWL ${c.owl} ${yearText(c.year)}${c.given ? "" : " (no card yet)"}` : "no card"}`); }
    return;
  }
  const t = (sub === "year" || sub === "give") ? findBySid(a[1]) : null;
  if ((sub === "year" || sub === "give") && !t) { console.log(`[${RES}] player ID ${a[1]} not found`); return; }
  if (sub === "year") {
    const y = Math.trunc(Number(a[2]));
    if (!(y >= 1 && y <= GRADUATED)) { console.log(`[${RES}] year must be 1-7 (8 = graduated)`); return; }
    const c = cardOf(t, true);
    if (!c) { console.log(`[${RES}] character of ${nameOf(t)} not loaded yet`); return; }
    c.year = y; save("cards"); refreshPage();
    console.log(`[${RES}] [${sidOf(t)}] ${nameOf(t)} -> ${yearText(y)}`);
    return;
  }
  if (sub === "give") { const r = giveCard(t, true); console.log(`[${RES}] give [${sidOf(t)}]: ${r.ok ? "ok" : r.msg}`); return; }
  console.log(`[${RES}] v${VERSION}: pksid list | pksid year <ID> <1-8> | pksid give <ID>`);
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false;
const RETRY_MS = 2000, RETRY_MAX = 60;   // v1.1.1 ลองเชื่อมซ้ำทุก 2 วินาที สูงสุด 2 นาที
let retryTimer = null;
const linkText = () => `bag ${bagOk ? "ok" : "MISSING"}, dormitory ${houseHooked ? "ok" : "MISSING"}, admin page ${adminOk ? "ok" : "MISSING"}`;
const allLinked = () => adminOk && bagOk && houseHooked;
/** ลองเชื่อมตัวที่ยังไม่ได้ (quiet = ไม่ขึ้น error ระหว่างรอ) */
function linkMissing(quiet) {
  if (!adminOk) registerWithAdmin(quiet);
  if (!bagOk) registerWithBag(quiet);
  if (!houseHooked) hookHouse();
  return allLinked();
}
function stopRetry() { if (retryTimer) { clearInterval(retryTimer); retryTimer = null; } }
function startRetry() {
  stopRetry();
  let tries = 0;
  retryTimer = setInterval(() => {
    tries++;
    const last = tries >= RETRY_MAX;
    if (linkMissing(!last)) {
      stopRetry();
      console.log(`[${RES}] linked after ${Math.round((tries * RETRY_MS) / 1000)}s: ${linkText()}`);
      for (const p of onlinePlayers()) { try { touch(p); autoGive(p); } catch { /* ไม่เป็นไร */ } }
    } else if (last) {
      stopRetry();
      console.error(`[${RES}] still not linked after ${Math.round((RETRY_MAX * RETRY_MS) / 1000)}s: ${linkText()} · start the missing resource, then: restart ${RES}`);
    }
  }, RETRY_MS);
}
function startUp() {
  if (started) return;
  started = true;
  linkMissing(true);
  console.log(`[${RES}] v${VERSION} ready: ${Object.keys(cards).length} cards, ${linkText()}${allLinked() ? "" : " (waiting for the missing ones, retry every 2s)"} (data: ${DATA_DIR})`);
  if (!allLinked()) startRetry();
  for (const p of onlinePlayers()) { try { touch(p); autoGive(p); } catch { /* ไม่เป็นไร */ } }
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) setTimeout(registerWithAdmin, 500);
  if (name === "Portkey_Bag") setTimeout(registerWithBag, 500);
  if (name === "Portkey_Dormitory") setTimeout(hookHouse, 500);
});
setTimeout(startUp, 1500);

Events.on("resourceStop", (name) => {
  if (name === HOST) { adminOk = false; if (started && !retryTimer) startRetry(); return; }
  if (name === "Portkey_Bag") { bagOk = false; if (started && !retryTimer) startRetry(); return; }
  if (name === "Portkey_Dormitory") { houseHooked = false; if (started && !retryTimer) startRetry(); return; }
  if (name !== RES) return;
  stopRetry();
  flushAll();
  for (const id of [...showing.keys()]) { const pl = onlinePlayers().find((p) => p.id === id); if (pl) hideCard(pl); }
  try { admin() && admin().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  try { bag() && bag().unregisterItemMenu("studenid"); } catch { /* ไม่เป็นไร */ }
  try { const d = dorm(); if (d && typeof d.offSorted === "function") d.offSorted(RES); } catch { /* ไม่เป็นไร */ }
  started = false;
});

// ให้ชุดทดสอบเรียกใช้ตรรกะได้ (ในเกมไม่มีผล)
if (typeof module === "object" && module && module.exports) {
  module.exports = { VERSION, ITEM_ID, ITEM_DEF, cards, settings, cardKey, cardOf, giveCard, autoGive, showCard, hideCard, onPhoto, onSorted, onCharacterLoaded, onChat, checkLines,
    pageState, ADMIN, linkMissing, linkState: () => ({ adminOk, bagOk, houseHooked, retrying: !!retryTimer }), registerWithAdmin, registerWithBag, hookHouse, itemMenu, startUp, flushAll, yearText };
}
