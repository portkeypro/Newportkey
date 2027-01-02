// =====================================================================
// Portkey_studenid (ฝั่งเซิร์ฟเวอร์)  v1.12.0
// v1.10.0 ตำแหน่งบนบัตร Student / Prefect (แอดมินตั้ง) · 🎓 บัตรอาจารย์อัตโนมัติ: ตัวละครที่อยู่ใน
//         "ตั้งค่าสมุด › อาจารย์ประจำวิชา" (Portkey_Book 1.8.0+) ได้บัตรอาจารย์ สีน้ำตาล ช่อง SUBJECT = วิชาที่สอน
//         ถอดออกจากอาจารย์ = กลับเป็นบัตรนักเรียนเดิม (ไม่เคยมี = ไม่มีบัตร) · ชื่อบนบัตรมาจากตัวละครเสมอ (ไม่ใช่ชื่อบัญชี)
//         มุมบัตรโค้งตามขอบ · เตือนลิงก์รูปที่จะหาย (Discord หมดอายุ / ลิงก์หน้าเว็บ)
// v1.4.0 มี api ให้ resource อื่นอ่าน/ตั้งชั้นปี (Portkey_School เลื่อนชั้นที่จุดลงทะเบียน)
// 🪪 บัตรนักเรียน (IDENTITY CARD) เป็นไอเท็มในกระเป๋า Portkey_Bag
// - ได้บัตรอัตโนมัติตอนหมวกคัดสรรบ้าน (Portkey_Dormitory) หรือตอนเข้าเกมถ้ามีบ้านแล้วแต่ยังไม่เคยได้บัตร
// - คลิกขวาที่บัตร: "🪪 ใช้" = โชว์บัตร (คนที่ยืนใกล้ในระยะ 1 เมตรเห็นด้วย) · "✏️ แก้ไขบัตร" = เปลี่ยนรูป
// - v1.1.0 บัตรให้คนอื่นไม่ได้ และทิ้งไม่ได้
// - บนบัตร: รูป · ชื่อตัวละคร · บ้าน · ตำแหน่ง = Unknown (ไว้ก่อน)
// - v1.9.0 วันเกิด / สัญชาติ มาจากหน้าสร้างตัวละคร (Portkey_creator 1.6.0+ api.profileOf) ยังไม่กรอก = Unknown
//   ชั้นปี (แอดมินตั้งในเมนู Home) · ลายเซ็นสร้างจากชื่อ · v1.2.0 ไม่มี OWL POST แล้ว
// - เมนู Home (sixski-admin) หน้า 🪪 บัตรนักเรียน: จัดชั้นปีทีละหลายคน / บัตรทั้งหมด / ตั้งค่าบัตร
// - v1.6.0 STUDENT ID เลข 6 หลักใต้รูป (ตัวละครละเลข ไม่ซ้ำ) · กรอบรูปสั้นลงถึงใต้แขน
// - คำสั่งแชท /checkid ตรวจบัตรของตัวเองและการเชื่อมต่อ
// v1.3.0 รูปบัตรในกระเป๋าตามบ้านของเจ้าของ (ไอเท็มเฉพาะตัวของ Portkey_Bag 2.7.0+) แอดมินเลือกรูปแต่ละบ้านจากคลังรูปกระเป๋าได้
//        บัตรแบบเดิมในกระเป๋าเปลี่ยนเป็นแบบใหม่ให้เอง
// v1.1.1 เปิดก่อน sixski-admin / Portkey_Bag / Portkey_Dormitory ได้: ลองเชื่อมซ้ำทุก 2 วินาทีจนได้ (สูงสุด 2 นาที)
// v1.1.0 ย้ายมาจาก PortkeyProj: Portkey_Admin -> sixski-admin · Portkey_house -> Portkey_Dormitory
//        ข้อมูลบัตรผูกกับตัวละคร (เลขตัวละครของ Foundations) ไม่ใช่ player id
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_studenid";
const VERSION = "1.13.0";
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
// v1.3.0 บัตรในกระเป๋าเป็นไอเท็มเฉพาะตัว (Portkey_Bag 2.7.0+) รูปตามบ้านของเจ้าของ
//   รหัสในกระเป๋า v:studenid:card · ไอเท็มแม่แบบ 4 บ้าน ไว้ตั้งรูป/ชื่อ/คำอธิบาย (ไม่มีใครได้รับจริง)
//   รูปเริ่มต้นคัดลอกไปไว้ในคลังรูปกระเป๋า img/items/studenid-<บ้าน>.png
const VID = "studenid";
const CARD_KEY = "card";
const PROF = "Professor";   // v1.10.0 บัตรอาจารย์ ใช้แม่แบบ/รูปในกระเป๋าแยกจาก 4 บ้าน
const KINDS = [...HOUSES, PROF];
const TPL_ID = {}, BAG_IMG = {}, OWN_IMG = {};
for (const h of KINDS) {
  const l = h.toLowerCase();
  TPL_ID[h] = `${ITEM_ID}_${l}`;
  BAG_IMG[h] = `img/items/studenid-${l}.png`;
  OWN_IMG[h] = `fw://resources/${RES}/ui/img/bag-${l}.png`;   // ใช้ระหว่างที่กระเป๋ายังไม่ได้ restart (ยังไม่เห็นรูปในคลัง)
}
const OLD_IDS = [ITEM_ID, ...KINDS.map((h) => TPL_ID[h])];
const PROF_DESC = "IDENTITY CARD ของอาจารย์ · คลิกขวา > ใช้ เพื่อโชว์ (คนใกล้ๆ เห็นด้วย) · แก้ไขบัตร เพื่อเปลี่ยนรูป · ให้คนอื่นหรือทิ้งไม่ได้";
// v1.10.0 ตำแหน่งบนบัตร: student / prefect เก็บในบัตร · professor มาจากรายชื่ออาจารย์ในสมุด (ไม่เก็บ)
const ROLES = { student: "Student", prefect: "Prefect", professor: "Professor" };
const CARD_CMDS = [{ key: "use", name: "🪪 ใช้" }, { key: "edit", name: "✏️ แก้ไขบัตร" }];

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
const getApi = (res, name = "api") => { try { return Exports.get(res, name) || null; } catch { return null; } };
function admin() { const a = getApi(HOST); return a && typeof a.registerPage === "function" ? a : null; }
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = admin(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = admin(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
function bag() { return getApi("Portkey_Bag"); }
function bookApi() { const a = getApi("Portkey_Book"); return a && typeof a.teacherOf === "function" ? a : null; }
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

// บัตรของแต่ละตัวละคร { "c<เลขตัวละคร>": { name, year, photo, house, given, at } }
const cards = store("cards", {});
// v1.2.0 เอา OWL POST ออก: ลบเลขเก่าที่เคยสุ่มไว้ในไฟล์
{ let n = 0; for (const c of Object.values(cards)) if (c && typeof c === "object" && "owl" in c) { delete c.owl; n++; } if (n) save("cards"); }
// v1.6.0 STUDENT ID เลข 6 หลักบนบัตร: ตัวละครละเลข ไม่ซ้ำกัน ใช้เลขเดิมตลอด
const SID_RX = /^[1-9]\d{5}$/;
function newStudentId() {
  const used = new Set(Object.values(cards).map((c) => c && c.studentId).filter(Boolean));
  for (let i = 0; i < 2000; i++) { const n = String(100000 + Math.floor(Math.random() * 900000)); if (!used.has(n)) return n; }
  for (let n = 100000; n <= 999999; n++) if (!used.has(String(n))) return String(n);
  return "";
}
/** บัตรที่ยังไม่มีเลข (หรือเลขซ้ำ/ผิดรูปแบบ) ได้เลขใหม่ · คืนจำนวนที่ให้ */
function assignStudentIds() {
  const seen = new Set();
  let n = 0;
  for (const c of Object.values(cards)) {
    if (!c || typeof c !== "object") continue;
    const v = String(c.studentId || "");
    if (SID_RX.test(v) && !seen.has(v)) { seen.add(v); continue; }
    c.studentId = "";
    c.studentId = newStudentId();
    seen.add(c.studentId); n++;
  }
  if (n) save("cards");
  return n;
}
assignStudentIds();
// v1.10.0 บัตรที่มีอยู่แล้วยังไม่มีตำแหน่ง = Student
{ let n = 0; for (const c of Object.values(cards)) if (c && typeof c === "object" && c.pos !== "student" && c.pos !== "prefect") { c.pos = "student"; n++; } if (n) save("cards"); }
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
/** ชื่อตัวละครเท่านั้น ("" = ยังไม่รู้) · v1.10.0 หลังรีสตาร์ทถามจาก hmp-core เอง ไม่ตกไปเป็นชื่อบัญชี */
function charNameOf(player) {
  if (!player) return "";
  const c = charName.get(player.id);
  if (c) return c;
  try {
    const core = Imports.get("hmp-core");
    const n = nameFromCharacter(core && core.characters && core.characters.active(player));
    if (n) { charName.set(player.id, n); return n; }
  } catch { /* ยังไม่มี */ }
  return "";
}
/** ชื่อที่แสดง: ชื่อตัวละคร · ยังไม่รู้ = ชื่อบัญชี (ไม่บันทึกลงบัตร) */
function nameOf(player) {
  const c = charNameOf(player);
  if (c) return c;
  try { return String(player.nickname || player.name || ""); } catch { return ""; }
}
function houseOf(player) {
  const d = dorm();
  let v = "";
  try { v = d ? String(d.houseOf(player) || "") : ""; } catch { v = ""; }
  return HOUSES.includes(v) ? v : "";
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
  if (!c && create) { c = cards[k] = { name: charNameOf(player) || nameOf(player), year: 1, photo: "", house: houseOf(player), given: false, studentId: newStudentId(), pos: "student", at: Date.now() }; save("cards"); }
  if (c && !c.studentId) { c.studentId = newStudentId(); save("cards"); }
  return c || null;
}
// อัปเดตชื่อ/บ้านล่าสุด (รายชื่อในเมนูแอดมินใช้ตอนผู้เล่นออฟไลน์)
function touch(player) {
  const c = cardOf(player, false);
  if (!c) return null;
  const n = charNameOf(player), h = houseOf(player);   // v1.10.0 บันทึกเฉพาะชื่อตัวละคร
  if ((n && c.name !== n) || (h && c.house !== h)) { if (n) c.name = n; if (h) c.house = h; save("cards"); }
  return c;
}
// ---------------------------------------------------------------------
// v1.10.0 บัตรอาจารย์: ตัวละครที่อยู่ใน "ตั้งค่าสมุด › อาจารย์ประจำวิชา" (Portkey_Book 1.8.0+ api.teacherOf)
// ---------------------------------------------------------------------
/** { subjects: [...] } ของอาจารย์ key "c<เลขตัวละคร>" · ไม่ใช่อาจารย์ = null */
function profOfKey(k) {
  const a = bookApi();
  if (!a || !/^c[\w-]{1,40}$/.test(String(k || ""))) return null;
  let t = null;
  try { t = a.teacherOf(String(k)); } catch { t = null; }
  if (!t || typeof t !== "object") return null;
  const subjects = (Array.isArray(t.subjects) ? t.subjects : []).map((x) => String(x).replace(/[\u0000-\u001f<>]/g, "").trim()).filter(Boolean).slice(0, 20);
  return { subjects, name: String(t.name || "").slice(0, 60) };
}
const isProfKey = (k) => !!profOfKey(k);
/** "student" / "prefect" / "professor" */
function roleOfKey(k) {
  if (isProfKey(k)) return "professor";
  const c = cards[String(k || "")];
  return c && c.pos === "prefect" ? "prefect" : "student";
}
const subjectText = (pr) => (pr && pr.subjects.length ? pr.subjects.join(", ") : "-");
/** บัตรของคนนี้ (อาจารย์ที่ยังไม่มีข้อมูลบัตร = สร้างให้) */
function cardFor(player) {
  const k = cardKey(player);
  if (!k) return null;
  return cardOf(player, isProfKey(k));
}
/** ใช้บัตรได้ไหม: มีบ้าน หรือเป็นอาจารย์ */
const canUse = (player) => !!houseOf(player) || isProfKey(cardKey(player));
const yearText = (y) => (Number(y) >= GRADUATED ? "Graduated" : `Year ${Math.max(1, Math.min(MAX_YEAR, Number(y) || 1))}`);
// v1.9.0 วันเกิด / สัญชาติ จากหน้าสร้างตัวละคร (Portkey_creator 1.6.0+)
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function creatorApi() { const a = getApi("Portkey_creator"); return a && typeof a.profileOf === "function" ? a : null; }
/** { dob, nationality, found } ของบัตร key "c<เลขตัวละคร>" · ไม่มีข้อมูล = Unknown */
function profileOfKey(k) {
  const out = { dob: "Unknown", nationality: "Unknown", found: false };
  const a = creatorApi(), cid = /^c\d+$/.test(String(k || "")) ? Number(String(k).slice(1)) : NaN;
  if (!a || !Number.isFinite(cid)) return out;
  let pr = null;
  try { pr = a.profileOf(cid); } catch { pr = null; }
  if (!pr || typeof pr !== "object") return out;
  const d = Math.trunc(Number(pr.birthDay)), m = Math.trunc(Number(pr.birthMonth));
  if (d >= 1 && d <= 31 && m >= 1 && m <= 12) { out.dob = `${d} ${MONTHS[m - 1]}`; out.found = true; }
  const n = String(pr.nationality || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 40);
  if (n) { out.nationality = n; out.found = true; }
  return out;
}
function view(player, c) {
  const k = cardKey(player), pr = profileOfKey(k), role = roleOfKey(k), prof = role === "professor" ? profOfKey(k) : null;
  const house = houseOf(player) || c.house || "";
  return { name: charNameOf(player) || c.name || nameOf(player), house, year: yearText(c.year),
    photo: c.photo || "", dob: pr.dob, nationality: pr.nationality, position: ROLES[role], role,
    theme: prof ? "professor" : house, subject: prof ? subjectText(prof) : "", studentId: prof ? "" : c.studentId || "" };
}
// v1.10.0 ลิงก์รูปที่ขึ้นได้ไม่นาน / ไม่ใช่ไฟล์รูป (ยังบันทึกได้ แต่เตือน) · ตรงกับใน ui/card.html
function photoWarn(url) {
  let u = null;
  try { u = new URL(String(url || "")); } catch { return ""; }
  const h = u.hostname.toLowerCase(), is = (d) => h === d || h.endsWith("." + d);
  if (is("discordapp.com") || is("discordapp.net") || is("discord.com")) return "ลิงก์ Discord หมดอายุในประมาณ 1 วัน แล้วรูปจะหายไป";
  if (is("fbcdn.net") || is("facebook.com") || is("instagram.com") || is("cdninstagram.com")) return "ลิงก์ Facebook / Instagram หมดอายุ แล้วรูปจะหายไป";
  if (is("drive.google.com") || is("photos.google.com") || is("photos.app.goo.gl") || h === "pin.it" || is("pinterest.com") || h === "imgur.com" || h === "www.imgur.com" || is("postimg.cc") && !h.startsWith("i.")) return "ลิงก์นี้เป็นหน้าเว็บ ไม่ใช่ไฟล์รูป";
  return "";
}
const PHOTO_TIP = "แนะนำฝากรูปที่ postimages.org แล้วก๊อป Direct link (ลงท้าย .jpg / .png)";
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
  if (useVirtual()) {   // v1.3.0 บัตรเฉพาะตัว: หายไม่ได้ ให้/ทิ้งไม่ได้ มีใบเดียวเสมอ
    migrate(player);
    if (c.given) return { ok: false, msg: force ? "มีบัตรในกระเป๋าอยู่แล้ว" : "เคยได้บัตรแล้ว" };
    c.given = true; save("cards");
    try { b.refreshBag(player); } catch { /* ไม่เป็นไร */ }
    toast(player, "🪪 ได้รับบัตรนักเรียนแล้ว (ดูในกระเป๋า)");
    return { ok: true };
  }
  if (!force && c.given) return { ok: false, msg: "เคยได้บัตรแล้ว" };
  if (b.count(player, ITEM_ID) > 0) { if (!c.given) { c.given = true; save("cards"); } return { ok: false, msg: "มีบัตรในกระเป๋าอยู่แล้ว" }; }
  const r = b.give(player, ITEM_ID, 1);
  if (!r || !r.ok) return { ok: false, msg: (r && r.msg) || "ใส่กระเป๋าไม่ได้" };
  c.given = true; save("cards");
  toast(player, "🪪 ได้รับบัตรนักเรียนแล้ว (ดูในกระเป๋า)");
  return { ok: true };
}
/** มีบัตรอยู่ในกระเป๋าไหม */
function hasCard(player) {
  const b = bag();
  if (!b) return false;
  if (useVirtual()) { const c = cardFor(player); return !!(c && ((c.given && houseOf(player)) || isProfKey(cardKey(player)))); }
  try { return b.count(player, ITEM_ID) > 0; } catch { return false; }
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
  const c = cardFor(player) && touch(player);
  if (!c) return toast(player, "ยังไม่มีข้อมูลบัตร", false);
  if (!canUse(player)) return toast(player, "ยังไม่มีบ้าน ใช้บัตรไม่ได้", false);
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
  const c = cardFor(player) && touch(player);
  if (!c) return toast(player, "ยังไม่มีข้อมูลบัตร", false);
  if (!canUse(player)) return toast(player, "ยังไม่มีบ้าน ใช้บัตรไม่ได้", false);
  hideCard(player);
  send(player, "pksid:edit", { card: view(player, c) });
}

function onClose(player) { hideCard(player); }
function onPhoto(player, raw) {
  let p = raw;
  if (typeof p === "string") { try { p = JSON.parse(p); } catch { p = {}; } }
  const c = cardFor(player);
  if (!c) return toast(player, "ยังไม่มีบัตร", false);
  const b = bag();
  if (!b || !hasCard(player)) return toast(player, "ต้องมีบัตรในกระเป๋า", false);
  const url = cleanPhoto(p && p.url);
  if (url === null) return toast(player, "ลิงก์รูปต้องขึ้นต้นด้วย http:// หรือ https://", false);
  c.photo = url; c.at = Date.now(); save("cards");
  log("studentCard", player, player, { photo: url ? "set" : "clear" });
  const warn = url ? photoWarn(url) : "";
  if (warn) toast(player, `บันทึกแล้ว แต่ ${warn} · ${PHOTO_TIP}`, false);
  else toast(player, url ? "บันทึกรูปบนบัตรแล้ว 🪪" : "ลบรูปบนบัตรแล้ว");
  send(player, "pksid:saved", { card: view(player, c), ...(warn ? { msg: `⚠️ ${warn} · ${PHOTO_TIP}`, ok: false } : {}) });
  refreshPage();
}
Events.onClient("pksid:close", onClose);
Events.onClient("pksid:photo", onPhoto);

// ---------------------------------------------------------------------
// กระเป๋า: คลิกขวาที่บัตร
// ---------------------------------------------------------------------
const itemMenu = {   // บัตรแบบเดิม (ไอเท็มธรรมดา) ใช้ตอนกระเป๋าเก่ากว่า 2.7.0 / บัตรที่ยังไม่ได้ย้าย
  list(player, itemId) { return OLD_IDS.includes(itemId) ? CARD_CMDS : []; },
  run(player, itemId, key) {
    if (!OLD_IDS.includes(itemId)) return;
    const b = bag();
    try { b && b.closeBag(player); } catch { /* ไม่เป็นไร */ }
    if (!cardFor(player)) cardOf(player, true);
    if (key === "use") showCard(player);
    else if (key === "edit") openEdit(player);
  },
};
// ---------------------------------------------------------------------
// v1.3.0 บัตรเฉพาะตัว รูปตามบ้าน
// ---------------------------------------------------------------------
function useVirtual() { const b = bag(); return !!(b && typeof b.registerVirtualItems === "function" && virtualOk); }
const BAG_DIR = process.env.PKSID_BAG_DIR || path.resolve(RES_DIR, "..", "Portkey_Bag");
let copiedImages = 0;
/** คัดลอกรูปเริ่มต้น 4 บ้านไปไว้ในคลังรูปกระเป๋า (มีอยู่แล้ว = ไม่ทับ) */
function copyImagesToBag() {
  copiedImages = 0;
  for (const h of KINDS) {
    try {
      const from = path.join(RES_DIR, "ui", "img", `bag-${h.toLowerCase()}.png`), to = path.join(BAG_DIR, "ui", ...BAG_IMG[h].split("/"));
      if (!fs.existsSync(path.join(BAG_DIR, "package.json")) || !fs.existsSync(from) || fs.existsSync(to)) continue;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      fs.copyFileSync(from, to);
      copiedImages++;
    } catch (e) { console.warn(`[${RES}] copy card image ${h} to Portkey_Bag failed: ${e.message}`); }
  }
  if (copiedImages) console.log(`[${RES}] copied ${copiedImages} card image(s) to Portkey_Bag/ui/img/items · type "restart Portkey_Bag" once so they show in the picture library`);
  return copiedImages;
}
/** ไอเท็มแม่แบบ 4 บ้าน (ตั้งรูปได้ที่ ADMIN › 🎒 กระเป๋า › ไอเท็ม หรือหน้าบัตรนักเรียน) */
function setupTemplates() {
  const b = bag();
  if (!b || typeof b.ensureItem !== "function") return false;
  for (const h of KINDS) {
    const prof = h === PROF;
    try { b.ensureItem(TPL_ID[h], { label: prof ? "บัตรอาจารย์" : `บัตรนักเรียน ${h}`, icon: "🪪", image: BAG_IMG[h], desc: prof ? PROF_DESC : ITEM_DEF.desc, maxStack: 1, weight: 0 }); } catch { /* ไม่เป็นไร */ }
  }
  return true;
}
const inLib = (b, p) => { try { return typeof b.images === "function" && (b.images() || []).some((x) => x && x.path === p); } catch { return false; } };
/** รูป/ชื่อของบัตรบ้านนี้: { label, icon, desc, category, path, url, custom } */
function tplOf(h) {
  const b = bag();
  let it = null;
  try { it = b && typeof b.item === "function" ? b.item(TPL_ID[h]) : null; } catch { it = null; }
  const p = String((it && it.image) || "").trim() || BAG_IMG[h];
  const url = p === BAG_IMG[h] && !(b && inLib(b, p)) ? OWN_IMG[h] : p;
  const prof = h === PROF;
  return {
    label: String((it && it.label) || "").trim() || (prof ? "บัตรอาจารย์" : "บัตรนักเรียน"),
    icon: (it && it.icon) || "🪪",
    desc: String((it && it.desc) || (prof ? PROF_DESC : ITEM_DEF.desc)),
    category: (it && it.category) || "",
    path: p, url, custom: p !== BAG_IMG[h],
  };
}
/** ย้ายบัตรแบบเดิม (ไอเท็มธรรมดา) ออกจากกระเป๋า แล้วให้เป็นบัตรเฉพาะตัวแทน */
function migrate(player) {
  const b = bag();
  if (!b || !useVirtual() || typeof b.take !== "function" || !cardKey(player) || !houseOf(player)) return false;
  let moved = 0;
  for (const id of OLD_IDS) {
    let n = 0;
    try { n = Number(b.count(player, id)) || 0; } catch { n = 0; }
    if (n > 0) { try { if (b.take(player, id, n)) moved += n; } catch { /* ไม่เป็นไร */ } }
  }
  if (!moved) return false;
  const c = cardOf(player, true);
  if (c && !c.given) { c.given = true; save("cards"); }
  return true;
}
function oldInBag(b, player) {
  let n = 0;
  for (const id of OLD_IDS) { try { n += Number(b.count(player, id)) || 0; } catch { /* ไม่เป็นไร */ } }
  return n;
}
const virtualProvider = {
  list(player) {
    const b = bag();
    if (b && oldInBag(b, player) > 0) setTimeout(() => { try { migrate(player); } catch { /* ไม่เป็นไร */ } }, 0);
    const k = cardKey(player), h = houseOf(player), c = cardFor(player);
    if (!c) return [];
    const prof = isProfKey(k);   // v1.10.0 อาจารย์ = บัตรอาจารย์ (ไม่ต้องมีบ้าน)
    if (!prof && (!h || !c.given)) return [];
    const t = tplOf(prof ? PROF : h);
    return [{ key: CARD_KEY, label: t.label, icon: t.icon, image: t.url, desc: t.desc, category: t.category, cmds: CARD_CMDS }];
  },
  run(player, key, cmd) {
    if (key !== CARD_KEY) return false;
    return itemMenu.run(player, ITEM_ID, cmd) !== false;
  },
};
let bagOk = false, virtualOk = false;
function registerWithBag(quiet) {
  const b = bag();
  if (!b || typeof b.registerItemMenu !== "function") { bagOk = false; virtualOk = false; if (!quiet) console.error(`[${RES}] Portkey_Bag not found! Start Portkey_Bag first.`); return false; }
  ensureItem();
  copyImagesToBag();
  setupTemplates();
  try { b.unregisterItemMenu("studenid"); } catch { /* ไม่เป็นไร */ }
  b.registerItemMenu("studenid", itemMenu);
  virtualOk = false;
  if (typeof b.registerVirtualItems === "function") {
    try { if (typeof b.unregisterVirtualItems === "function") b.unregisterVirtualItems(VID); } catch { /* ไม่เป็นไร */ }
    try { virtualOk = !!b.registerVirtualItems(VID, virtualProvider); } catch { virtualOk = false; }
  }
  if (!virtualOk) console.warn(`[${RES}] Portkey_Bag is older than 2.7.0: card image per house off (using the old card item)`);
  bagOk = true;
  for (const p of onlinePlayers()) { try { migrate(p); } catch { /* ไม่เป็นไร */ } }
  return true;
}

// ---------------------------------------------------------------------
// เมนู Home (sixski-admin): หน้า 🪪 บัตรนักเรียน
// ---------------------------------------------------------------------
const PERMS = [["studentCard", "บัตรนักเรียน: ตั้งชั้นปี / ตำแหน่ง / แจกบัตร / ตั้งค่าบัตร"]];
const err = (e) => ({ error: e });

function onlineByKey() {
  const m = {};
  for (const p of onlinePlayers()) { try { const k = cardKey(p); if (k) { m[k] = p; touch(p); } } catch { /* ไม่เป็นไร */ } }
  return m;
}
function pageState(player, opts) {
  if (!can(player, "studentCard")) return null;
  const on = onlineByKey();
  const row = (k, c, o) => {
    const role = roleOfKey(k), prof = role === "professor" ? profOfKey(k) : null;
    return { key: k, name: c.name || "?", sub: subOf(o || k), house: (o && houseOf(o)) || c.house || "", year: Number(c.year) || 1,
      online: !!o, sid: o ? sidOf(o) : 0, given: !!c.given || !!prof, photo: !!c.photo, studentId: prof ? "" : c.studentId || "",
      role, subject: prof ? subjectText(prof) : "", ...((pr) => ({ dob: pr.dob, nationality: pr.nationality }))(profileOfKey(k)) };
  };
  const list = Object.entries(cards).map(([k, c]) => row(k, c, on[k]));
  // v1.10.0 อาจารย์ในสมุดที่ยังไม่เคยเข้าเกมหลังอัปเดต (ยังไม่มีข้อมูลบัตร) ก็ขึ้นในรายชื่อ
  for (const t of bookTeachers()) if (!cards[t.key]) list.push(row(t.key, { name: t.name, year: 1, pos: "student" }, on[t.key]));
  list.sort((a, b) => a.name.localeCompare(b.name));
  // v1.12.0 คนที่เปิดดูจากหน้าผู้เล่น (sixski-admin 1.35.0+)
  const w = opts && opts.who, who = w ? (w.gone ? { gone: true } : list.find((x) => x.key === w.key) || { key: "" }) : null;
  const undo = lastYear ? { by: lastYear.by, at: lastYear.at, text: changeText(lastYear.list) } : null;
  return { version: VERSION, list, who, undo, bag: bagView(), settings: { range: settings.range, autoGive: !!settings.autoGive, pos: settings.pos, size: settings.size }, maxYear: MAX_YEAR, sizeMin: SIZE_MIN, sizeMax: SIZE_MAX };
}
/** รูปบัตร 4 บ้าน + คลังรูปของกระเป๋า สำหรับหน้าแอดมิน */
function bagView() {
  const b = bag();
  if (!b) return { ok: false, virtual: false, houses: [], lib: [], base: "/Portkey_Bag/ui/" };
  const base = String(b.imageBase || "/Portkey_Bag/ui/");
  const houses = KINDS.map((h) => {
    const t = tplOf(h);
    const url = t.url.startsWith("fw://") ? `/${RES}/ui/img/bag-${h.toLowerCase()}.png` : /^(https?:|data:|\/)/.test(t.url) ? t.url : base + t.url;
    return { house: h, path: t.path, url, custom: t.custom, label: t.label, item: TPL_ID[h] };
  });
  let lib = [];
  try { lib = (typeof b.images === "function" ? b.images() || [] : []).slice(0, 600).map((x) => ({ path: x.path, name: x.name || x.file || "", cat: x.cat || "" })); } catch { lib = []; }
  return { ok: true, virtual: useVirtual(), houses, lib, base };
}
/** รายชื่ออาจารย์ทั้งหมดในสมุด [{ key, name }] */
function bookTeachers() {
  const a = bookApi();
  if (!a || typeof a.teachers !== "function") return [];
  try { return (a.teachers() || []).filter((t) => t && /^c[\w-]{1,40}$/.test(String(t.key || ""))).map((t) => ({ key: String(t.key), name: String(t.name || "?").slice(0, 60) })); } catch { return []; }
}
const keyOk = (k) => (Object.prototype.hasOwnProperty.call(cards, String(k || "")) ? String(k) : null);
function playerByKey(k) { return onlinePlayers().find((p) => cardKey(p) === k) || null; }

// v1.5.0 แก้ชั้นปีครั้งล่าสุด (ไว้กดย้อนกลับ) { at, by, list: [{ key, name, from, to }] }
let lastYear = null;
const changeText = (list) => list.slice(0, 50).map((u) => `${u.name} ${yearText(u.from)} → ${yearText(u.to)}`).join(" · ") + (list.length > 50 ? ` และอีก ${list.length - 50} คน` : "");
// แก้ปีด้วยมือแล้ว คำขอเลื่อนชั้นที่ค้างใน Portkey_School ใช้ไม่ได้อีก (ไม่งั้นกดอนุมัติทีหลังจะเปลี่ยนปีกลับ)
function cancelPromote(keys) {
  try { const s = Exports.get("Portkey_School", "api"); return s && typeof s.cancelPending === "function" ? Number(s.cancelPending(keys)) || 0 : 0; } catch { return 0; }
}
// ผู้เล่นที่แอดมินเลือก: sid = เลข ID ในเมนูแอดมิน (หน้า แจกของ) · key = ตัวละคร
function pickPlayer(p) {
  if (p.sid != null && p.sid !== "") { const a = admin(); try { return (a && typeof a.findPlayer === "function" && a.findPlayer(p.sid)) || null; } catch { return null; } }
  const k = keyOk(p.key); return k ? playerByKey(k) : null;
}
function applyYears(list) {
  for (const u of list) {
    cards[u.key].year = u.to;
    const pl = playerByKey(u.key);
    if (pl) toast(pl, `🎓 ชั้นปีบนบัตรของคุณเปลี่ยนเป็น ${yearText(u.to)}`);
  }
  save("cards");
  return cancelPromote(list.map((u) => u.key));
}

const ADMIN = {
  setYear(actor, p) {
    const y = Math.trunc(Number(p.year));
    if (!(y >= 1 && y <= GRADUATED)) return err("ชั้นปีไม่ถูกต้อง");
    const keys = (Array.isArray(p.keys) ? p.keys : []).slice(0, 1000).map(keyOk).filter(Boolean);
    if (!keys.length) return err("ยังไม่ได้เลือกใคร");
    const list = [...new Set(keys)].filter((k) => cards[k] && Number(cards[k].year) !== y).map((k) => ({ key: k, name: cards[k].name || "?", from: Number(cards[k].year) || 1, to: y }));
    if (!list.length) return `ทุกคนที่เลือกเป็น ${yearText(y)} อยู่แล้ว`;
    const gone = applyYears(list);
    lastYear = { at: Date.now(), by: nameOf(actor), list };
    log("studentCard", actor, null, { year: yearText(y), count: list.length, changes: changeText(list) });
    refreshPage();
    return `🎓 ตั้ง ${list.length} คนเป็น ${yearText(y)} แล้ว${gone ? ` · ยกเลิกคำขอเลื่อนชั้นที่ค้าง ${gone} คน` : ""}`;
  },
  // v1.5.0 ย้อนการแก้ชั้นปีครั้งล่าสุด (คนที่ปีเปลี่ยนไปอีกหลังจากนั้น ไม่แตะ)
  undoYear(actor) {
    if (!lastYear) return err("ไม่มีรายการให้ย้อนกลับ");
    const list = lastYear.list.filter((u) => cards[u.key] && Number(cards[u.key].year) === u.to).map((u) => ({ key: u.key, name: u.name, from: u.to, to: u.from }));
    lastYear = null;
    if (!list.length) { refreshPage(); return err("ย้อนกลับไม่ได้ ชั้นปีของทุกคนเปลี่ยนไปหลังจากนั้นแล้ว"); }
    applyYears(list);
    log("studentCard", actor, null, { undo: true, count: list.length, changes: changeText(list) });
    refreshPage();
    return `↩️ ย้อนกลับ ${list.length} คนแล้ว`;
  },
  give(actor, p) {
    const pl = pickPlayer(p);
    if (!pl) return err("ผู้เล่นต้องออนไลน์อยู่จึงแจกบัตรได้");
    const r = giveCard(pl, true);
    if (!r.ok) return err(`แจกบัตรไม่ได้: ${r.msg}`);
    log("studentCard", actor, pl, { give: "admin" });
    refreshPage();
    return `🪪 แจกบัตรให้ ${nameOf(pl)} แล้ว`;
  },
  // v1.3.0 รูปบัตรในกระเป๋าของบ้านนี้ (path ว่าง = รูปเริ่มต้น)
  setBagImage(actor, p) {
    const h = KINDS.includes(String(p.house)) ? String(p.house) : "";
    if (!h) return err("ไม่รู้จักบ้านนี้");
    const b = bag();
    if (!b || typeof b.setItem !== "function") return err("ไม่พบ Portkey_Bag");
    setupTemplates();
    const want = String(p.path || "").trim();
    if (want && !inLib(b, want)) return err("ไม่พบรูปนี้ในคลังรูปของกระเป๋า");
    if (!b.setItem(TPL_ID[h], { image: want || BAG_IMG[h] })) return err("ตั้งรูปไม่ได้");
    log("studentCard", actor, null, { bagImage: `${h}: ${want || "default"}` });
    for (const pl of onlinePlayers()) { if (h === PROF ? isProfKey(cardKey(pl)) : houseOf(pl) === h) { try { b.refreshBag(pl); } catch { /* ไม่เป็นไร */ } } }
    refreshPage();
    const what = h === PROF ? "บัตรอาจารย์" : `บัตร ${h}`;
    return want ? `🖼️ ตั้งรูป${what}ในกระเป๋าแล้ว` : `↩️ ${what} กลับไปใช้รูปเริ่มต้นแล้ว`;
  },
  // v1.10.0 ตำแหน่งบนบัตร Student / Prefect (อาจารย์มาจากรายชื่อในสมุด เปลี่ยนตรงนี้ไม่ได้)
  setPos(actor, p) {
    const pos = String(p.pos || "");
    if (pos !== "student" && pos !== "prefect") return err("ตำแหน่งต้องเป็น Student หรือ Prefect");
    const keys = [...new Set((Array.isArray(p.keys) ? p.keys : [p.key]).slice(0, 1000).map(keyOk).filter(Boolean))];
    if (!keys.length) return err("ไม่พบบัตรนี้");
    const prof = keys.filter(isProfKey), list = keys.filter((k) => !isProfKey(k) && cards[k].pos !== pos);
    for (const k of list) {
      cards[k].pos = pos;
      const pl = playerByKey(k);
      if (pl) { toast(pl, `🪪 ตำแหน่งบนบัตรของคุณเป็น ${ROLES[pos]} แล้ว`); if (showing.has(pl.id)) { try { showCard(pl); } catch { /* ไม่เป็นไร */ } } }
    }
    if (list.length) save("cards");
    const names = list.map((k) => cards[k].name || "?");
    if (list.length) log("studentCard", actor, null, { position: ROLES[pos], count: list.length, changes: names.slice(0, 50).join(", ") });
    refreshPage();
    const note = prof.length ? ` · ข้าม ${prof.length} คนที่เป็นอาจารย์ (ตำแหน่งมาจากรายชื่ออาจารย์ในสมุด)` : "";
    if (!list.length) return prof.length ? err(`เปลี่ยนไม่ได้${note}`) : `ทุกคนที่เลือกเป็น ${ROLES[pos]} อยู่แล้ว`;
    return `🪪 ตั้ง ${list.length === 1 ? names[0] : `${list.length} คน`} เป็น ${ROLES[pos]} แล้ว${note}`;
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
    const v = c ? view(actor, c) : { name: nameOf(actor) || "Student Name", house: houseOf(actor) || "Gryffindor", year: "Year 1", photo: "", dob: "Unknown", nationality: "Unknown", position: "Student", role: "student", studentId: "123456" };
    if (!v.house) v.house = "Gryffindor";
    if (!v.theme) v.theme = v.house;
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
  setTimeout(() => { touch(player); try { migrate(player); } catch { /* ไม่เป็นไร */ } autoGive(player); }, 4000);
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
    try { const b = bag(); if (b) b.refreshBag(player); } catch { /* ไม่เป็นไร */ }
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
// v1.4.0 api ให้ resource อื่น (Portkey_School ใช้เลื่อนชั้น): Exports.get("Portkey_studenid", "api")
// กุญแจ = "c<เลขตัวละคร>" (ตัวเดียวกับในไฟล์ cards.json)
// ---------------------------------------------------------------------
const api = {
  version: VERSION,
  keyOf(player) { return cardKey(player); },
  /** v1.10.0 ตำแหน่งบนบัตร "student" / "prefect" / "professor" */
  roleOfKey(k) { return roleOfKey(String(k || "")); },
  roleOf(player) { const k = cardKey(player); return k ? roleOfKey(k) : "student"; },
  /** ชั้นปี 1-7 (8 = จบแล้ว) · ยังไม่มีบัตร = 1 */
  yearOfKey(k) { const c = cards[String(k || "")]; return c ? Math.max(1, Math.min(GRADUATED, Number(c.year) || 1)) : 1; },
  yearOf(player) { const k = cardKey(player); return k ? api.yearOfKey(k) : 1; },
  /** ตั้งชั้นปี (ผู้เล่นออฟไลน์ก็ได้ ถ้ามีบัตรแล้ว) คืน true ถ้าสำเร็จ */
  setYearKey(k, y, by) {
    k = String(k || ""); y = Math.trunc(Number(y));
    if (!(y >= 1 && y <= GRADUATED)) return false;
    if (!cards[k]) { const pl = playerByKey(k); if (pl) cardOf(pl, true); }
    const c = cards[k];
    if (!c) return false;
    if (Number(c.year) !== y) {
      c.year = y; save("cards");
      const pl = playerByKey(k);
      if (pl) toast(pl, `🎓 ชั้นปีบนบัตรของคุณเปลี่ยนเป็น ${yearText(y)}`);
      log("studentCard", by || null, pl, { name: c.name, year: yearText(y), by: by ? "admin" : "Portkey_School" });
      refreshPage();
    }
    return true;
  },
};
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] register api failed: ${e && e.message}`); }

// ---------------------------------------------------------------------
// คำสั่งแชท /checkid : ตรวจบัตรของตัวเอง (แอดมินเห็นการตั้งค่าด้วย)
// ---------------------------------------------------------------------
const yn = (v) => (v ? "✅" : "❌");
function checkLines(p) {
  const b = bag();
  const k = cardKey(p), h = houseOf(p);
  const have = hasCard(p), virt = useVirtual(), prof = profOfKey(k), c = k ? cards[k] : null;
  const t = h && b ? tplOf(h) : null;
  const lines = [
    `Portkey_studenid v${VERSION} · กระเป๋า ${yn(!!b)} · หอพัก (บ้าน) ${yn(!!dorm())} ${houseHooked ? "" : "(ยังไม่เชื่อมตอนคัดสรร)"} · เมนู Home ${yn(adminOk)}`,
    `ตัวละคร: ${k ? `เลข ${k.slice(1)}` : "ยังโหลดไม่เสร็จ"} · ชื่อ ${charNameOf(p) || `${nameOf(p) || "-"} (ยังไม่ได้ชื่อตัวละคร)`} · บ้าน ${h || "ยังไม่มี"}`,
    prof ? `บัตรของคุณ: บัตรอาจารย์ · ตำแหน่ง Professor · SUBJECT ${subjectText(prof)} (จาก ตั้งค่าสมุด › อาจารย์ประจำวิชา) · อยู่ในกระเป๋า ${yn(have)} · รูปบนบัตร ${c && c.photo ? "มี" : "ไม่มี"}`
      : c ? `บัตรของคุณ: STUDENT ID ${c.studentId || "-"} · ตำแหน่ง ${ROLES[roleOfKey(k)]} · ${yearText(c.year)} · ${c.given ? "ได้บัตรแล้ว" : "ยังไม่ได้บัตร"} · อยู่ในกระเป๋า ${yn(have)} · รูปบนบัตร ${c.photo ? "มี" : "ไม่มี"}`
      : `บัตรของคุณ: ยังไม่มี${h ? "" : " (ต้องมีบ้านก่อน)"}`,
    c && c.photo && photoWarn(c.photo) ? `⚠️ รูปบนบัตร: ${photoWarn(c.photo)} · ${PHOTO_TIP}` : "",
    ((pr) => `วันเกิด ${pr.dob} · เชื้อชาติ ${pr.nationality} · ${!creatorApi() ? "ไม่พบ Portkey_creator 1.6.0+" : pr.found ? "จากหน้าสร้างตัวละคร ✅" : "ยังไม่ได้ใส่ (เข้าหน้าแต่งตัวแล้วใส่วันเกิด/เชื้อชาติ)"}`)(profileOfKey(k)),
    `บัตรในกระเป๋า: ${virt ? "รูปตามบ้าน ✅" : "แบบเดิม รูปเดียวทุกบ้าน (ต้องใช้ Portkey_Bag 2.7.0+)"}${t ? ` · รูปบ้าน ${h}: ${t.custom ? "แอดมินตั้งเอง" : "รูปเริ่มต้น"}` : ""} · ให้คนอื่น/ทิ้งไม่ได้ ${yn(!!b)}`,
  ];
  if (can(p, "studentCard")) {
    if (b) lines.push(`[แอดมิน] รูปบัตรในกระเป๋า: ${KINDS.map((x) => `${x} ${tplOf(x).custom ? "ตั้งเอง" : "เริ่มต้น"}`).join(" · ")}${copiedImages ? " · มีรูปใหม่ในคลัง พิมพ์ restart Portkey_Bag ใน console หนึ่งครั้ง" : ""}`);
    lines.push(`[แอดมิน] อาจารย์ในสมุด ${bookApi() ? `${bookTeachers().length} คน (ได้บัตรอาจารย์)` : "ไม่พบ Portkey_Book 1.8.0+ (ยังไม่มีบัตรอาจารย์)"} · Prefect ${Object.keys(cards).filter((x) => roleOfKey(x) === "prefect").length} คน`);
    lines.push(`[แอดมิน] บัตรทั้งหมด ${Object.keys(cards).length} ใบ · แจกอัตโนมัติ ${yn(settings.autoGive)} · ระยะเห็นบัตร ${settings.range / 100} เมตร · ตำแหน่ง ${settings.pos} · ขนาด ${settings.size}%`);
  }
  return lines.filter(Boolean);
}
function onChat(player, message, command) {
  if (String(command || "").toLowerCase() !== "checkid") return;
  for (const l of checkLines(player)) say(player, l);
}
Events.on("chatCommand", onChat);

// v1.9.0 แก้วันเกิด/เชื้อชาติที่หน้าสร้างตัวละคร: บัตรที่โชว์อยู่และหน้าแอดมินเปลี่ยนตามทันที
function onProfile(p) {
  let d = p;
  if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } }
  const k = d && d.characterId !== undefined ? `c${Math.trunc(Number(d.characterId))}` : "";
  if (!/^c\d+$/.test(k)) return;
  const pl = playerByKey(k);
  if (pl && showing.has(pl.id)) { try { showCard(pl); } catch { /* ไม่เป็นไร */ } }
  refreshPage();
}
Events.on("pkcreator:profile", onProfile);

// v1.10.0 แก้รายชื่ออาจารย์ในสมุด (Portkey_Book 1.8.0+ ส่ง "pkbook:teachers"): บัตรในกระเป๋า บัตรที่โชว์อยู่ และหน้าแอดมิน เปลี่ยนตาม
function onTeachers() {
  const b = bag();
  for (const pl of onlinePlayers()) {
    try {
      if (isProfKey(cardKey(pl))) cardFor(pl);
      if (b) b.refreshBag(pl);
      if (showing.has(pl.id)) { if (hasCard(pl)) showCard(pl); else hideCard(pl); }
    } catch { /* ไม่เป็นไร */ }
  }
  refreshPage();
}
Events.on("pkbook:teachers", onTeachers);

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
    for (const p of onlinePlayers()) { const c = cardOf(p, false); console.log(`[${RES}] [${sidOf(p)}] ${nameOf(p)}: ${c ? `ID ${c.studentId || "-"} · ${yearText(c.year)}${c.given ? "" : " (no card yet)"}` : "no card"}`); }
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
  if (name === "Portkey_Book") setTimeout(onTeachers, 1500);
});
setTimeout(startUp, 1500);

Events.on("resourceStop", (name) => {
  if (name === HOST) { adminOk = false; if (started && !retryTimer) startRetry(); return; }
  if (name === "Portkey_Bag") { bagOk = false; virtualOk = false; if (started && !retryTimer) startRetry(); return; }
  if (name === "Portkey_Dormitory") { houseHooked = false; if (started && !retryTimer) startRetry(); return; }
  if (name !== RES) return;
  stopRetry();
  flushAll();
  for (const id of [...showing.keys()]) { const pl = onlinePlayers().find((p) => p.id === id); if (pl) hideCard(pl); }
  try { admin() && admin().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  try { bag() && bag().unregisterItemMenu("studenid"); } catch { /* ไม่เป็นไร */ }
  try { const b = bag(); if (b && typeof b.unregisterVirtualItems === "function") b.unregisterVirtualItems(VID); } catch { /* ไม่เป็นไร */ }
  try { const d = dorm(); if (d && typeof d.offSorted === "function") d.offSorted(RES); } catch { /* ไม่เป็นไร */ }
  started = false;
});

// ให้ชุดทดสอบเรียกใช้ตรรกะได้ (ในเกมไม่มีผล)
if (typeof module === "object" && module && module.exports) {
  module.exports = { VERSION, profileOfKey, profOfKey, roleOfKey, onTeachers, photoWarn, charNameOf, nameOf, view, PROF, KINDS, onProfile, assignStudentIds, newStudentId, ITEM_ID, ITEM_DEF, cards, settings, cardKey, cardOf, giveCard, autoGive, showCard, hideCard, onPhoto, onSorted, onCharacterLoaded, onChat, checkLines,
    pageState, ADMIN, api, linkMissing, linkState: () => ({ adminOk, bagOk, virtualOk, houseHooked, retrying: !!retryTimer }),
    VID, TPL_ID, BAG_IMG, OWN_IMG, OLD_IDS, virtualProvider, migrate, hasCard, tplOf, bagView, copyImagesToBag, registerWithAdmin, registerWithBag, hookHouse, itemMenu, startUp, flushAll, yearText };
}
