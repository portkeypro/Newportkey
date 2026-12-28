// =====================================================================
// Portkey_Letter (ฝั่งเซิร์ฟเวอร์)  v1.5.0
// ✉️ จดหมายส่งหากัน (ผูกกับตัวละคร ไม่ใช่ player id)
// - คลิกขวาไอเท็ม "จดหมาย" (จดหมายเปล่า) ในกระเป๋า › เขียนจดหมาย = เปิดหน้าเขียน
// - กดตราครั่ง = ส่ง · หักจดหมายเปล่า 1 ใบต่อ 1 ฉบับ (หักเฉพาะตอนส่งสำเร็จ)
// - ผู้รับเห็นนกฮูกใต้นาฬิกา ค้างไว้จนกด G · ออฟไลน์อยู่ = ขึ้นตอนเข้าเกม
// - กด G แล้วจดหมายเข้ากระเป๋า ฉบับละช่อง (Portkey_Bag 2.7.0+ registerVirtualItems)
//   "จดหมายที่ยังไม่เปิด จาก …" › อ่านแล้วเป็น "จดหมายที่เปิดแล้ว จาก …" · ให้คนอื่น/ทิ้งผ่านกระเป๋าไม่ได้ (ทิ้งในหน้าอ่าน)
// - วันเวลาบนจดหมาย = เวลาจริงตอนกดส่ง (เวลาไทย)
// - คำสั่งแชท /lettercheck
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Letter";
const VERSION = "1.5.0";
// v1.2.0 ส่งสัญญาณภารกิจให้สมุดเวทมนตร์ (Portkey_Book) · ไม่มีสมุด = ไม่ทำอะไร
function questEvent(p, type, data) { try { const b = Exports.get("Portkey_Book", "api"); if (b && typeof b.event === "function") b.event(p, type, data); } catch { /* ไม่มีสมุด */ } }
const VID = "letter";                       // รหัสในกระเป๋า v:letter:<id>
const BLANK_LABEL = "จดหมาย";
const BLANK_ID = "letter_paper";            // ใช้ตอนเซิร์ฟยังไม่มีไอเท็มชื่อ "จดหมาย"
const IMG = `fw://resources/${RES}/ui/img`;   // รูปเดิม v1.0.0 (เปลี่ยนเป็นรูปในคลังกระเป๋าให้อัตโนมัติ)
// v1.1.0 รูปจดหมาย 3 แบบอยู่ในคลังรูปของกระเป๋า แอดมินเปลี่ยนเองได้ที่ ADMIN › 🎒 กระเป๋า › ตั้งค่าไอเท็ม
const BAG_IMG = { blank: "img/items/letter-blank.webp", sealed: "img/items/letter-sealed.webp", open: "img/items/letter-open.webp" };
// ไอเท็มแม่แบบ (ไว้ตั้งรูป/ไอคอน/ชื่อ/คำอธิบายของจดหมายที่ได้รับ ไม่มีใครได้รับจริง)
const TPL = {
  sealed: { id: "letter_sealed", label: "จดหมายที่ยังไม่เปิด", image: BAG_IMG.sealed },
  open: { id: "letter_open", label: "จดหมายที่เปิดแล้ว", image: BAG_IMG.open },
};
const TZ_OFFSET_MS = 7 * 3600 * 1000;       // เวลาไทย (UTC+7)
const DEF_SETTINGS = { itemId: "", maxInBag: 20, maxPending: 30, maxLen: 800, cooldownSec: 5 };

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
const getApi = (res, name = "api") => { try { return Exports.get(res, name) || null; } catch { return null; } };
function bag() { return getApi("Portkey_Bag"); }
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function toast(player, msg, ok = true) { send(player, "pkletter:msg", { msg, ok }); }
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "✉️ จดหมาย", color: 0xd9b46aff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
function onlinePlayers() {
  try { const all = PlayerManager.getAll(); return all ? [...all].filter(Boolean) : []; } catch { return []; }
}
const parse = (raw) => { if (raw == null) return {}; if (typeof raw === "object") return raw; try { return JSON.parse(raw) || {}; } catch { return {}; } };

// ---------------------------------------------------------------------
// ที่เก็บไฟล์ (data/Portkey_Letter/)
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const DATA_DIR = process.env.PKLETTER_DATA_DIR || path.join(path.resolve(RES_DIR, "..", ".."), "data", RES);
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
  const data = readJson(file, fallback);
  stores[name] = { file, data: data && typeof data === "object" ? data : fallback, timer: null };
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
// letters: { inbox: { "<เลขตัวละคร>": [จดหมายในกระเป๋า] }, pending: { "<เลขตัวละคร>": [รอกด G] } }
// จดหมาย = { id, from, fromName, to, toName, body, at, opened }
const letters = store("letters", { inbox: {}, pending: {} });
if (!letters.inbox || typeof letters.inbox !== "object") letters.inbox = {};
if (!letters.pending || typeof letters.pending !== "object") letters.pending = {};
// book: สมุดรายชื่อตัวละคร { "<เลขตัวละคร>": { name, t } } (จดทุกครั้งที่ตัวละครเข้าเกม)
const book = store("book", {});
const settings = store("settings", { ...DEF_SETTINGS });
for (const [k, v] of Object.entries(DEF_SETTINGS)) if (typeof settings[k] !== typeof v) settings[k] = v;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const CID_RX = /^[A-Za-z0-9_-]{1,40}$/;

// ---------------------------------------------------------------------
// ตัวละคร (เลขตัวละครของ hmp-core ไม่เปลี่ยนเมื่อออกแล้วเข้าใหม่)
// ---------------------------------------------------------------------
const charId = new Map();     // player.id -> เลขตัวละคร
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
function nameFromCharacter(ch) {
  if (!ch || typeof ch !== "object") return "";
  const full = [ch.firstName || ch.firstname || ch.first_name, ch.middleName || ch.middlename || ch.middle_name, ch.lastName || ch.lastname || ch.last_name].filter(Boolean).join(" ");
  return String(full || ch.name || ch.fullName || ch.displayName || "").trim().slice(0, 60);
}
function nameOf(player) {
  const n = player && charName.get(player.id);
  if (n) return n;
  try {
    const core = Imports.get("hmp-core");
    const ch = core && core.characters && core.characters.active(player);
    const v = nameFromCharacter(ch);
    if (v) return v;
  } catch { /* ยังไม่มี */ }
  const cid = characterIdOf(player);
  if (cid && book[cid] && book[cid].name) return book[cid].name;
  try { return String(player.nickname || player.name || "").slice(0, 60); } catch { return ""; }
}
function remember(player) {
  const cid = characterIdOf(player);
  if (!cid || !CID_RX.test(cid)) return null;
  const name = nameOf(player);
  if (name && (!book[cid] || book[cid].name !== name)) { book[cid] = { name, t: Date.now() }; save("book"); }
  return cid;
}
function playerOfCid(cid) {
  for (const p of onlinePlayers()) if (characterIdOf(p) === cid) return p;
  return null;
}
const listOf = (box, cid) => (own(letters[box], cid) && Array.isArray(letters[box][cid]) ? letters[box][cid] : []);

// ---------------------------------------------------------------------
// เวลาไทย "14:30:44 | 20/12/2026"
// ---------------------------------------------------------------------
const p2 = (n) => String(n).padStart(2, "0");
function timeText(at) {
  const d = new Date(Number(at) + TZ_OFFSET_MS);
  return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())} | ${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

// ---------------------------------------------------------------------
// ไอเท็มจดหมายเปล่า "จดหมาย" (หาจากชื่อในกระเป๋า ถ้าไม่มีสร้างให้)
// ---------------------------------------------------------------------
function blankId() {
  const b = bag();
  if (!b) return "";
  try {
    if (settings.itemId && typeof b.item === "function" && b.item(settings.itemId)) return settings.itemId;
    const found = (typeof b.items === "function" ? b.items() : []).find((x) => String(x.label || "").trim() === BLANK_LABEL);
    if (found) { settings.itemId = found.id; save("settings"); return found.id; }
    if (typeof b.ensureItem === "function" && b.ensureItem(BLANK_ID, { label: BLANK_LABEL, icon: "✉️", image: BAG_IMG.blank, desc: "คลิกขวา › เขียนจดหมาย ส่งหาเพื่อน (ส่ง 1 ฉบับใช้ 1 ใบ)", maxStack: 20, weight: 0 })) {
      settings.itemId = BLANK_ID; save("settings"); return BLANK_ID;
    }
  } catch (e) { console.warn(`[${RES}] find blank letter failed: ${e.message}`); }
  return "";
}
function blankCount(player) {
  const b = bag(), id = blankId();
  try { return b && id ? Number(b.count(player, id)) || 0 : 0; } catch { return 0; }
}
function blankCategory() {
  const b = bag(), id = blankId();
  try { const it = b && id && typeof b.item === "function" ? b.item(id) : null; return (it && it.category) || ""; } catch { return ""; }
}

// ---------------------------------------------------------------------
// เขียน / ค้นชื่อ / ส่ง
// ---------------------------------------------------------------------
const lastSend = new Map();   // เลขตัวละคร -> เวลาที่ส่งล่าสุด
function openWrite(player) {
  const cid = remember(player);
  if (!cid) return toast(player, "ตัวละครยังโหลดไม่เสร็จ ลองใหม่อีกครั้ง", false);
  const n = blankCount(player);
  if (n < 1) return toast(player, `ต้องมี "${BLANK_LABEL}" ในกระเป๋าอย่างน้อย 1 ใบ`, false);
  try { bag() && bag().closeBag(player); } catch { /* ไม่เป็นไร */ }
  send(player, "pkletter:write", { me: nameOf(player), blanks: n, maxLen: settings.maxLen });
}
function find(player, raw) {
  const p = parse(raw);
  const q = String(p.q || "").trim().toLowerCase().slice(0, 40);
  const me = characterIdOf(player);
  const online = new Set(onlinePlayers().map((x) => characterIdOf(x)).filter(Boolean));
  const list = [];
  if (q) {
    for (const [cid, v] of Object.entries(book)) {
      if (cid === me || !v || !v.name) continue;
      const nm = String(v.name).toLowerCase();
      if (!nm.includes(q)) continue;
      list.push({ cid, name: v.name, online: online.has(cid), starts: nm.startsWith(q) });
    }
  }
  list.sort((a, b) => (b.starts - a.starts) || (b.online - a.online) || a.name.localeCompare(b.name));
  send(player, "pkletter:found", { q: p.q || "", list: list.slice(0, 8).map(({ cid, name, online: on }) => ({ cid, name, online: on })) });
}
function newId() {
  for (;;) {
    const id = (Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).slice(-14);
    if (!Object.values(letters.inbox).some((l) => l.some((x) => x.id === id)) && !Object.values(letters.pending).some((l) => l.some((x) => x.id === id))) return id;
  }
}
const lenOf = (s) => Array.from(s).length;
function cleanBody(s) {
  return String(s == null ? "" : s).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").replace(/\n{4,}/g, "\n\n\n").replace(/^\s+|\s+$/g, "");
}
/** ส่งจดหมาย { to: เลขตัวละคร, body } คืน { ok, msg } */
function sendLetter(player, raw) {
  const p = parse(raw);
  const result = (ok, msg) => { send(player, "pkletter:result", { ok, msg }); return { ok, msg }; };
  const me = remember(player);
  if (!me) return result(false, "ตัวละครยังโหลดไม่เสร็จ");
  const to = String(p.to || "");
  if (!CID_RX.test(to) || !own(book, to) || !book[to].name) return result(false, "เลือกชื่อผู้รับจากรายชื่อก่อนนะ");
  if (to === me) return result(false, "ส่งถึงตัวเองไม่ได้");
  const body = cleanBody(p.body);
  if (!body) return result(false, "ยังไม่ได้เขียนข้อความ");
  if (lenOf(body) > settings.maxLen) return result(false, `ข้อความยาวเกิน ${settings.maxLen} ตัวอักษร`);
  const wait = (lastSend.get(me) || 0) + settings.cooldownSec * 1000 - Date.now();
  if (wait > 0) return result(false, `รออีก ${Math.ceil(wait / 1000)} วินาทีค่อยส่งฉบับต่อไป`);
  if (listOf("pending", to).length >= settings.maxPending) return result(false, `${book[to].name} มีจดหมายรอรับเยอะเกินแล้ว ลองใหม่ทีหลังนะ`);
  const b = bag(), id = blankId();
  if (!b || !id) return result(false, "ไม่พบระบบกระเป๋า (แจ้งแอดมิน)");
  if (!(blankCount(player) >= 1)) return result(false, `ไม่มี "${BLANK_LABEL}" ในกระเป๋าแล้ว`);
  let took = false;
  try { took = !!b.take(player, id, 1); } catch { took = false; }
  if (!took) return result(false, `หัก "${BLANK_LABEL}" ไม่ได้ ลองใหม่อีกครั้ง`);
  const letter = { id: newId(), from: me, fromName: nameOf(player), to, toName: book[to].name, body, at: Date.now(), opened: false };
  if (!own(letters.pending, to) || !Array.isArray(letters.pending[to])) letters.pending[to] = [];
  letters.pending[to].push(letter);
  save("letters");
  lastSend.set(me, Date.now());
  // v1.5.0 Log ของเว็บ: ใครส่งถึงใคร ไม่ส่งเนื้อความ
  try { getApi("sixski-admin").log("letter", player, letter.toName, { who: `c${to}` }); } catch { /* ไม่ได้เปิด */ }
  questEvent(player, "letter", { id: to, name: letter.toName, n: 1 });   // v1.2.0 ภารกิจ: ส่งจดหมาย
  const rp = playerOfCid(to);
  if (rp) pushOwl(rp);
  return result(true, `ส่งจดหมายถึง ${letter.toName} แล้ว`);
}

// ---------------------------------------------------------------------
// นกฮูก / กด G รับจดหมาย
// ---------------------------------------------------------------------
function pushOwl(player) {
  const cid = characterIdOf(player);
  const list = cid ? listOf("pending", cid) : [];
  const last = list[list.length - 1];
  send(player, "pkletter:owl", { count: list.length, from: last ? last.fromName : "" });
}
function claim(player) {
  const cid = remember(player);
  if (!cid) return toast(player, "ตัวละครยังโหลดไม่เสร็จ", false);
  const pend = listOf("pending", cid);
  if (!pend.length) return pushOwl(player);
  if (!bag() || typeof bag().registerVirtualItems !== "function") { pushOwl(player); return toast(player, "ระบบกระเป๋ายังไม่รองรับจดหมาย (ต้องมี Portkey_Bag 2.7.0+)", false); }
  if (!own(letters.inbox, cid) || !Array.isArray(letters.inbox[cid])) letters.inbox[cid] = [];
  const box = letters.inbox[cid];
  const room = Math.max(0, settings.maxInBag - box.length);
  const moved = pend.splice(0, room);
  box.push(...moved);
  if (!pend.length) delete letters.pending[cid];
  save("letters");
  if (moved.length) say(player, `✉️ ได้รับจดหมาย ${moved.length} ฉบับ (ดูในกระเป๋า)`);
  if (pend.length) toast(player, `จดหมายในกระเป๋าเต็ม (${settings.maxInBag} ฉบับ) ทิ้งฉบับเก่าก่อนแล้วกด G อีกครั้ง`, false);
  pushOwl(player);
  try { bag().refreshBag(player); } catch { /* ไม่เป็นไร */ }
}

// ---------------------------------------------------------------------
// อ่าน / ทิ้ง (จากกระเป๋า)
// ---------------------------------------------------------------------
function letterView(l) {
  return { id: l.id, fromName: l.fromName, toName: l.toName, body: l.body, time: timeText(l.at) };
}
function findInbox(player, id) {
  const cid = characterIdOf(player);
  const box = cid ? listOf("inbox", cid) : [];
  return { box, l: box.find((x) => x.id === id) || null };
}
function readLetter(player, id) {
  const { l } = findInbox(player, id);
  if (!l) { toast(player, "ไม่พบจดหมายฉบับนี้แล้ว", false); return false; }
  if (!l.opened) { l.opened = true; save("letters"); }
  try { bag() && bag().closeBag(player); } catch { /* ไม่เป็นไร */ }
  send(player, "pkletter:read", { letter: letterView(l) });
  return true;
}
function discard(player, raw) {
  const id = String(parse(raw).id || "");
  const { box, l } = findInbox(player, id);
  if (!l) return toast(player, "ไม่พบจดหมายฉบับนี้แล้ว", false);
  box.splice(box.indexOf(l), 1);
  save("letters");
  toast(player, `ทิ้งจดหมายจาก ${l.fromName} แล้ว`);
  send(player, "pkletter:close", {});
  try { bag() && bag().refreshBag(player); } catch { /* ไม่เป็นไร */ }
}
// ---------------------------------------------------------------------
// v1.1.0 รูปจดหมายในคลังรูปกระเป๋า + ไอเท็มแม่แบบ
// ---------------------------------------------------------------------
const BAG_DIR = process.env.PKLETTER_BAG_DIR || path.resolve(RES_DIR, "..", "Portkey_Bag");
let copiedImages = 0;
function copyImagesToBag() {
  copiedImages = 0;
  for (const [file, rel] of [["letter-blank.webp", BAG_IMG.blank], ["letter-sealed.webp", BAG_IMG.sealed], ["letter-open.webp", BAG_IMG.open]]) {
    try {
      const from = path.join(RES_DIR, "ui", "img", file), to = path.join(BAG_DIR, "ui", ...rel.split("/"));
      if (!fs.existsSync(path.join(BAG_DIR, "package.json")) || !fs.existsSync(from) || fs.existsSync(to)) continue;   // มีอยู่แล้ว = ไม่ทับ
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to);
      copiedImages++;
    } catch (e) { console.warn(`[${RES}] copy ${file} to Portkey_Bag failed: ${e.message}`); }
  }
  if (copiedImages) console.log(`[${RES}] copied ${copiedImages} letter image(s) to Portkey_Bag/ui/img/items · type "restart Portkey_Bag" once so players see them`);
  return copiedImages;
}
function setupItems() {
  const b = bag();
  if (!b) return;
  try {
    for (const t of Object.values(TPL)) {
      if (typeof b.ensureItem === "function") b.ensureItem(t.id, { label: t.label, icon: "✉️", image: t.image, desc: "ทิ้งได้ในหน้าอ่าน", category: blankCategory() || "other", maxStack: 1, weight: 0 });
    }
    // จดหมายเปล่าที่ยังใช้รูปเดิมจาก Portkey_Letter (หน้าตั้งค่าไอเท็มเปิดไม่ได้) › เปลี่ยนเป็นรูปในคลัง · รูปที่แอดมินตั้งเองไม่แตะ
    const id = blankId(), it = id && typeof b.item === "function" ? b.item(id) : null;
    if (it && String(it.image || "").startsWith(IMG) && typeof b.setItem === "function") b.setItem(id, { image: BAG_IMG.blank });
  } catch (e) { console.warn(`[${RES}] setup letter items failed: ${e.message}`); }
}
function tplOf(kind) {
  const t = TPL[kind], b = bag();
  let it = null;
  try { it = b && typeof b.item === "function" ? b.item(t.id) : null; } catch { /* ไม่เป็นไร */ }
  return {
    label: String((it && it.label) || t.label).trim() || t.label,
    icon: (it && it.icon) || "✉️",
    image: it ? String(it.image || "") : t.image,
    desc: it ? String(it.desc || "") : "ทิ้งได้ในหน้าอ่าน",
  };
}

// ช่องจดหมายในกระเป๋า (ใหม่สุดขึ้นก่อน)
const virtualProvider = {
  list(player) {
    const cid = characterIdOf(player);
    if (!cid) return [];
    const cat = blankCategory();
    const tp = { sealed: tplOf("sealed"), open: tplOf("open") };
    return listOf("inbox", cid).slice().reverse().map((l) => {
      const t = l.opened ? tp.open : tp.sealed;
      return {
        key: l.id,
        label: `${t.label} จาก ${l.fromName}`,
        icon: t.icon, image: t.image,
        desc: `ส่งเมื่อ ${timeText(l.at)}${t.desc ? ` · ${t.desc}` : ""}`, category: cat,
        cmds: [{ key: "read", name: "อ่าน" }],
      };
    });
  },
  run(player, key, cmd) { if (cmd === "read") return readLetter(player, key); return false; },
};
// คลิกขวาที่จดหมายเปล่า › เขียนจดหมาย
const blankMenu = {
  list(player, itemId) { return itemId && itemId === blankId() ? [{ key: "write", name: "เขียนจดหมาย" }] : []; },
  run(player, itemId, key) { if (key === "write" && itemId === blankId()) openWrite(player); },
};

// ---------------------------------------------------------------------
// เชื่อมกระเป๋า (ลองซ้ำจนกว่า Portkey_Bag เปิด)
// ---------------------------------------------------------------------
let bagOk = false, virtualOk = false;
function registerWithBag() {
  const b = bag();
  if (!b || typeof b.registerItemMenu !== "function") { bagOk = false; virtualOk = false; return false; }
  try {
    b.registerItemMenu(VID, blankMenu);
    virtualOk = typeof b.registerVirtualItems === "function" && b.registerVirtualItems(VID, virtualProvider) !== false;
    if (!virtualOk) console.error(`[${RES}] Portkey_Bag ${b.version || "?"} has no registerVirtualItems: update Portkey_Bag to 2.7.0+ so received letters show in the bag`);
    blankId();
    setupItems();
    bagOk = true;
  } catch (e) { console.warn(`[${RES}] bag link failed: ${e.message}`); bagOk = false; }
  return bagOk;
}

// ---------------------------------------------------------------------
// กันส่งถี่จากเครื่องผู้เล่น
// ---------------------------------------------------------------------
const RATE = { "pkletter:find": [20, 5000], "pkletter:send": [5, 10000], "pkletter:claim": [10, 5000], "pkletter:discard": [10, 5000] };
const rateSeen = new Map();
function rateOk(player, name) {
  const [max, ms] = RATE[name] || [30, 5000];
  const k = `${player && player.id}|${name}`, t = Date.now(), a = (rateSeen.get(k) || []).filter((x) => x > t - ms);
  a.push(t); rateSeen.set(k, a);
  return a.length <= max;
}
function onClient(name, fn) {
  Events.onClient(name, (player, raw) => {
    if (!player || !rateOk(player, name)) return;
    try { fn(player, raw); } catch (e) { console.warn(`[${RES}] ${name} failed: ${e && e.message}`); }
  });
}
onClient("pkletter:find", find);
onClient("pkletter:send", sendLetter);
onClient("pkletter:claim", claim);
onClient("pkletter:discard", discard);
onClient("pkletter:hello", (player) => { remember(player); pushOwl(player); });

// ---------------------------------------------------------------------
// เข้า / ออกเกม
// ---------------------------------------------------------------------
function playerOf(x) { return x && typeof x === "object" ? (x.player || (x.session && x.session.player) || null) : null; }
function onCharacterLoaded(payload) {
  const player = playerOf(payload);
  if (!player) return;
  const ch = payload && payload.character;
  if (ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "") charId.set(player.id, String(ch.id));
  const n = nameFromCharacter(ch);
  if (n) charName.set(player.id, n);
  remember(player);
  setTimeout(() => { if (player.connected !== false) pushOwl(player); }, 4000);
}
Events.on("hmp:character:loaded", onCharacterLoaded);
Events.on("playerConnect", (player) => { setTimeout(() => { if (player && player.connected !== false) { remember(player); pushOwl(player); } }, 8000); });
Events.on("playerDisconnect", (player) => { if (!player) return; charId.delete(player.id); charName.delete(player.id); for (const k of [...rateSeen.keys()]) if (k.startsWith(`${player.id}|`)) rateSeen.delete(k); });

// ---------------------------------------------------------------------
// คำสั่งแชท /lettercheck
// ---------------------------------------------------------------------
const yn = (v) => (v ? "✅" : "❌");
function checkLines(p) {
  const b = bag(), cid = characterIdOf(p), id = blankId();
  const pend = cid ? listOf("pending", cid) : [], box = cid ? listOf("inbox", cid) : [];
  const unread = box.filter((l) => !l.opened).length;
  const total = (o) => Object.values(o).reduce((t, l) => t + (Array.isArray(l) ? l.length : 0), 0);
  return [
    `Portkey_Letter v${VERSION} · กระเป๋า ${yn(!!b)}${b && b.version ? ` v${b.version}` : ""} · โชว์จดหมายฉบับละช่อง ${yn(virtualOk)}`,
    `ตัวละคร: ${cid ? `เลข ${cid}` : "ยังโหลดไม่เสร็จ"} · ชื่อ ${nameOf(p) || "-"}`,
    `จดหมายเปล่า: ${id ? `"${(b && typeof b.item === "function" && b.item(id) && b.item(id).label) || BLANK_LABEL}" (${id}) มี ${blankCount(p)} ใบ` : "ยังไม่พบในกระเป๋า"}`,
    `รูปจดหมาย: ${["blank", "sealed", "open"].map((k) => `${k === "blank" ? "เปล่า" : k === "sealed" ? "ยังไม่เปิด" : "เปิดแล้ว"} ${yn(fs.existsSync(path.join(BAG_DIR, "ui", ...BAG_IMG[k].split("/"))))}`).join(" · ")} · แม่แบบ ${yn(!!(b && typeof b.item === "function" && b.item(TPL.sealed.id) && b.item(TPL.open.id)))} (ตั้งรูปได้ที่ ADMIN › 🎒 กระเป๋า › ตั้งค่าไอเท็ม)`,
    `จดหมายของคุณ: รอกด G ${pend.length} ฉบับ · ในกระเป๋า ${box.length}/${settings.maxInBag} ฉบับ (ยังไม่เปิด ${unread})`,
    `ทั้งเซิร์ฟ: รายชื่อตัวละคร ${Object.keys(book).length} คน · รอรับ ${total(letters.pending)} ฉบับ · ในกระเป๋า ${total(letters.inbox)} ฉบับ`,
  ];
}
function onChat(player, message, command) {
  if (String(command || "").toLowerCase() !== "lettercheck") return;
  for (const l of checkLines(player)) say(player, l);
  pushOwl(player);
}
Events.on("chatCommand", onChat);

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, retryTimer = null;
const RETRY_MS = 2000, RETRY_MAX = 60;
function stopRetry() { if (retryTimer) { clearInterval(retryTimer); retryTimer = null; } }
function startRetry() {
  stopRetry();
  let tries = 0;
  retryTimer = setInterval(() => {
    tries++;
    if (registerWithBag()) { stopRetry(); console.log(`[${RES}] linked to Portkey_Bag after ${Math.round((tries * RETRY_MS) / 1000)}s`); }
    else if (tries >= RETRY_MAX) { stopRetry(); console.error(`[${RES}] Portkey_Bag not found after ${Math.round((RETRY_MAX * RETRY_MS) / 1000)}s · start Portkey_Bag, then: restart ${RES}`); }
  }, RETRY_MS);
}
function startUp() {
  if (started) return;
  started = true;
  copyImagesToBag();
  registerWithBag();
  console.log(`[${RES}] v${VERSION} ready: bag ${bagOk ? "ok" : "waiting"}, letters in bag ${virtualOk ? "ok" : "NEED Portkey_Bag 2.7.0+"}, blank item "${blankId() || "-"}", images ${copiedImages ? `copied ${copiedImages} (restart Portkey_Bag)` : "ok"} (data: ${DATA_DIR})`);
  if (!bagOk) startRetry();
  for (const p of onlinePlayers()) { try { remember(p); pushOwl(p); } catch { /* ไม่เป็นไร */ } }
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (started && name === "Portkey_Bag") setTimeout(() => { if (!registerWithBag() && !retryTimer) startRetry(); }, 500);
});
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name === "Portkey_Bag") { bagOk = false; virtualOk = false; if (started && !retryTimer) startRetry(); return; }
  if (name !== RES) return;
  stopRetry();
  flushAll();
  try { const b = bag(); if (b) { b.unregisterItemMenu && b.unregisterItemMenu(VID); b.unregisterVirtualItems && b.unregisterVirtualItems(VID); } } catch { /* ไม่เป็นไร */ }
  started = false;
});

// ให้ชุดทดสอบเรียกใช้ตรรกะได้ (ในเกมไม่มีผล)
if (typeof module === "object" && module && module.exports) {
  module.exports = { VERSION, letters, book, settings, timeText, blankId, openWrite, find, sendLetter, claim, readLetter, discard, virtualProvider, blankMenu, copyImagesToBag, setupItems, TPL, BAG_IMG,
    onCharacterLoaded, onChat, checkLines, registerWithBag, startUp, flushAll, cleanBody, linkState: () => ({ bagOk, virtualOk, retrying: !!retryTimer }) };
}
