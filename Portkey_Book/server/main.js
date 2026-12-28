// =====================================================================
// Portkey_Book (ฝั่งเซิร์ฟเวอร์)  v1.0.2
// 📖 สมุดเวทมนตร์ + ภารกิจบ้าน + ตราประทับการเรียน + หน้าอาจารย์
// - สมุดเป็นไอเท็มเฉพาะตัวในกระเป๋า (Portkey_Bag 2.7.0+) คลิกขวา "📖 เปิด" หรือพิมพ์ /book
//   ปกและที่คั่นเป็นสีบ้านของเจ้าของ (ยังไม่มีบ้าน = สีม่วงเดิม)
// - แท็บในสมุด: ข้อมูลนักเรียน · การเรียน · ภารกิจบ้าน · โน้ตส่วนตัว (แอดมินเปิด/ปิด เปลี่ยนชื่อ เรียงได้ สูงสุด 6 แท็บ)
// - ภารกิจ: คลังภารกิจ (เดี่ยว / ร่วมของบ้าน) · สุ่มประจำวัน/สัปดาห์ · บันทึกภารกิจ (สำเร็จ / ไม่สำเร็จ) · รอยืนยัน
//   นับเฉพาะสิ่งที่ผู้เล่นทำเองหลังภารกิจเปิด (ระบบอื่นส่งสัญญาณมาที่ api.event) ของที่คนอื่นให้ ซื้อมา หรือมีอยู่แล้วไม่นับ
// - หน้าอาจารย์: ตั้งจำนวนบทของวิชาตัวเอง · ภารกิจบทเรียน (หลายภารกิจต่อบท) · ประทับตรา · ยกเลิก
//   ดองได้: ภารกิจบทก่อนยังไม่เสร็จก็ประทับบทต่อไปได้ ค้างได้ไม่เกิน settings.limit บท (เริ่มต้น 2)
//   บทจะ "ผ่าน" (1 หน่วยกิต) เมื่อได้ตราและภารกิจของบทนั้นเสร็จครบ
// - ข้อมูลผูกกับตัวละคร (เลขตัวละครของ hmp-core) ไม่ใช่ player id
// - คำสั่งแชท /checkbook ตรวจสมุดของตัวเองและการเชื่อมต่อ
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Book";
const VERSION = "1.6.0";
const SND0 = { table: "CIN_ZZD_01_01_DADAIntro_PT02_2_SFX_Play", win: "UI_DuelTechnique_MarkTaskSuccess", lose: "UI_DuelTechnique_MarkTaskFailure", sec: 4 };   // v1.5.0 เสียงดวลเวท
const sndName = (v, d) => (typeof v === "string" && /^[A-Za-z0-9_]{0,80}$/.test(v.trim()) ? v.trim() : d);
const HOST = "sixski-admin";
const PG_QUEST = "bookQuest", PG_TEACH = "bookTeach", PG_SET = "bookSet";
const HOUSES = ["Gryffindor", "Hufflepuff", "Ravenclaw", "Slytherin"];
const HOUSE_TH = { Gryffindor: "กริฟฟินดอร์", Hufflepuff: "ฮัฟเฟิลพัฟ", Ravenclaw: "เรเวนคลอ", Slytherin: "สลิธีริน" };
const DEFAULT_SUBJECTS = ["คาถา", "ปรุงยา", "สมุนไพรศาสตร์", "การป้องกันตัวจากศาสตร์มืด", "แปลงร่าง", "ดาราศาสตร์", "การดูแลสัตว์วิเศษ", "การบินด้วยไม้กวาด"];
const MAX_TABS = 6, MAX_CH = 30, DEF_CH = 10;
const DAY = 86400000;
const VID = "book", BOOK_KEY = "book";
const BOOK_CMDS = [{ key: "open", name: "📖 เปิด" }];

// ---------------------------------------------------------------------
// เงื่อนไขภารกิจ (resource อื่นเพิ่มเองได้ด้วย api.registerCondition)
//   tgt: item = เลือกไอเท็มในกระเป๋า · text = พิมพ์/เลือกชื่อ · subject = วิชา · place = จุดบนแผนที่ · none = ไม่มี
// ---------------------------------------------------------------------
const BUILTIN = {
  manual: { n: "แอดมิน/อาจารย์กดยืนยันเอง", tgt: "none", unit: "ครั้ง", src: RES, h: "ผู้เล่นกด \"แจ้งว่าทำเสร็จ\" ในสมุด แล้วคนมีสิทธิ์กด ✓ ในกล่องรอยืนยัน (ภารกิจบทเรียน อาจารย์กดให้ผ่านในหน้าอาจารย์)" },
  fish: { n: "ตกปลา", tgt: "item", unit: "ตัว", src: "Portkey_Fishing", h: "นับเองตอนตกปลาได้" },
  farm: { n: "เก็บผลผลิตฟาร์ม", tgt: "item", unit: "ชิ้น", src: "Portkey_Farm", h: "นับเองตอนเก็บผลผลิต" },
  plant: { n: "ปลูกพืช", tgt: "item", unit: "ครั้ง", src: "Portkey_Farm", h: "นับเองตอนลงเมล็ด" },
  brew: { n: "ปรุงยา", tgt: "item", unit: "ขวด", src: "Portkey_Potion", h: "นับเองตอนปรุงยาสำเร็จ" },
  craft: { n: "คราฟไอเทม", tgt: "item", unit: "ชิ้น", src: "Portkey_Potion", h: "นับเฉพาะของที่คราฟออกจากเครื่องคราฟเอง (หม้อปรุงยา และเครื่องทำปุ๋ยในอนาคต)" },
  loot: { n: "เก็บไอเทมได้เอง", tgt: "item", unit: "ชิ้น", src: RES, h: "นับเฉพาะของที่ตกได้ เก็บเอง หรือดรอปจากมอนสเตอร์ หลังภารกิจเปิด ของที่คนอื่นให้ ซื้อมา หรือมีอยู่ก่อนไม่นับ" },
  herb: { n: "เก็บสมุนไพรในป่า", tgt: "item", unit: "ชิ้น", src: "(ระบบสมุนไพรในอนาคต)", h: "นับเองตอนเก็บสมุนไพรตามแผนที่" },
  give: { n: "ส่งไอเทม", tgt: "item", unit: "ชิ้น", src: RES, h: "ผู้เล่นกด \"ส่งของ\" ในสมุด ระบบหักของจากกระเป๋าให้เอง" },
  buy: { n: "ซื้อของ", tgt: "item", unit: "ชิ้น", src: "Portkey_Shop", h: "นับเองจากร้านค้า" },
  sell: { n: "ขายของ", tgt: "item", unit: "ชิ้น", src: "Portkey_Shop", h: "นับเองจากร้านค้า" },
  spell: { n: "ใช้คาถา", tgt: "text", unit: "ครั้ง", src: "Portkey_Skills", h: "นับเองตอนร่ายคาถา" },
  pet: { n: "เลี้ยงสัตว์", tgt: "text", unit: "ครั้ง", src: "sixski-pets", h: "นับเองจากระบบสัตว์เลี้ยง" },
  dungeon: { n: "ผ่านดันเจี้ยน", tgt: "text", unit: "รอบ", src: "sixski-dungeon", h: "นับเองเมื่อผ่านดันเจี้ยน" },
  kill: { n: "ปราบมอนสเตอร์", tgt: "text", unit: "ตัว", src: "sixski-dungeon", h: "นับเองจากระบบต่อสู้/ดันเจี้ยน" },
  dine: { n: "นั่งโต๊ะอาหาร", tgt: "text", unit: "นาที", src: "Portkey_Props", h: "นับนาทีที่นั่งโต๊ะอาหารในห้องโถงช่วงมื้ออาหาร · เลือกมื้อเช้า / มื้อเย็น หรือเว้นว่าง = มื้อไหนก็ได้", options: () => ["มื้อเช้า", "มื้อเย็น"] },   // v1.6.0
  letter: { n: "ส่งจดหมาย", tgt: "none", unit: "ฉบับ", src: "Portkey_Letter", h: "นับเองตอนส่งจดหมาย" },
  mount: { n: "ขี่พาหนะ / บิน", tgt: "text", unit: "เมตร", src: "Portkey_Mounts", h: "นับระยะทางที่ขี่ (เมตร)" },
  place: { n: "ไปถึงสถานที่", tgt: "place", unit: "ครั้ง", src: RES, h: "เดินเข้าไปในรัศมีแล้วนับว่าสำเร็จ (ภารกิจร่วม = นับคนที่ไปถึง)" },
  online: { n: "ออนไลน์ / อยู่ในพื้นที่", tgt: "place", unit: "นาที", src: RES, h: "นับนาทีที่ออนไลน์ (ตั้งจุดไว้ = นับเฉพาะตอนอยู่ในรัศมี)" },
  stamp: { n: "ได้ตราประทับเข้าเรียน", tgt: "subject", unit: "ตรา", src: RES, h: "นับเองเมื่ออาจารย์ประทับตราให้" },
};
const conds = new Map(Object.entries(BUILTIN).map(([k, v]) => [k, { ...v }]));
const condSeen = {};   // type -> เวลาที่ได้สัญญาณล่าสุด (ไว้บอกแอดมินว่าระบบนั้นต่อแล้วหรือยัง)
const LOOT_FROM = ["fish", "farm", "herb"];   // ของที่ได้จากสิ่งเหล่านี้นับเป็น "เก็บไอเทมได้เอง" ด้วย

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
const getApi = (res, name = "api") => { try { return Exports.get(res, name) || null; } catch { return null; } };
function admin() { const a = getApi(HOST); return a && typeof a.registerPage === "function" ? a : null; }
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = admin(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = admin(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
function bag() { return getApi("Portkey_Bag"); }
function dorm() { const d = getApi("Portkey_Dormitory"); return d && typeof d.houseOf === "function" ? d : null; }
function housesPts() {
  try { const m = Imports.get("hmp-houses"); if (m && m.points && typeof m.points.award === "function") return m.points; } catch { /* ไม่มี */ }
  const p = getApi("hmp-houses", "points");
  return p && typeof p.award === "function" ? p : null;
}
const can = (player, perm) => { try { const a = admin(); return !!(a && a.can(player, `${RES}.${perm}`)); } catch { return false; } };
const alog = (type, actor, target, detail) => { try { admin() && admin().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } };
const refresh = (id) => { try { admin() && admin().refreshPage(id); } catch { /* ไม่เป็นไร */ } };
const refreshAll = () => { refresh(PG_QUEST); refresh(PG_TEACH); refresh(PG_SET); };
const sidOf = (p) => { try { const a = admin(); if (a && typeof a.sidOf === "function") return a.sidOf(p); } catch { /* ไม่มี */ } return p ? p.id : 0; };
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function toast(player, msg, ok = true) { send(player, "pkbook:msg", { msg, ok }); }
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "📖 สมุดเวทมนตร์", color: 0xc9a24aff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
function onlinePlayers() { try { const all = PlayerManager.getAll(); return all ? [...all].filter(Boolean) : []; } catch { return []; } }

// ข้อมูลโรงเรียน (Portkey_School ลงทะเบียนเองด้วย api.setSource("school", {...}))
const sources = {};
function srcCall(fn, ...args) {
  for (const s of Object.values(sources)) {
    if (s && typeof s[fn] === "function") { try { const v = s[fn](...args); if (v !== undefined && v !== null) return v; } catch { /* ไม่เป็นไร */ } }
  }
  return undefined;
}
const hasSrc = (fn) => Object.values(sources).some((s) => s && typeof s[fn] === "function");

// ---------------------------------------------------------------------
// ที่เก็บไฟล์ (data/Portkey_Book/)
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const DATA_ROOT = process.env.PKBOOK_DATA_ROOT || path.join(path.resolve(RES_DIR, "..", ".."), "data");
const DATA_DIR = process.env.PKBOOK_DATA_DIR || path.join(DATA_ROOT, RES);
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; } }
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 1));
  fs.renameSync(tmp, file);
}
const stores = {};
function store(name, fallback) {
  const file = path.join(DATA_DIR, name + ".json");
  let data = readJson(file, null);
  if (!data || typeof data !== "object") { data = fallback; try { writeJson(file, data); } catch (e) { console.warn(`[${RES}] write ${name} failed: ${e.message}`); } }
  stores[name] = { file, data, timer: null };
  return data;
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

const TAB_TYPES = { info: "ข้อมูลนักเรียน", study: "การเรียน", hq: "ภารกิจบ้าน", notes: "โน้ตส่วนตัว", coll: "ของสะสม (ยังไม่มีหน้า)", other: "อื่นๆ (ยังไม่มีหน้า)" };
const WHO = { all: "ทุกคน", house: "มีบ้านแล้ว", y2: "ปี 2 ขึ้นไป", y5: "ปี 5 ขึ้นไป", admin: "เฉพาะแอดมิน (ทดสอบ)" };
const DEF_TABS = [
  { n: "ข้อมูลนักเรียน", t: "info", on: true, who: "all" },
  { n: "การเรียน", t: "study", on: true, who: "house" },
  { n: "ภารกิจบ้าน", t: "hq", on: true, who: "house" },
  { n: "ของสะสม", t: "coll", on: false, who: "all" },
  { n: "อื่นๆ", t: "other", on: false, who: "all" },
];
const settings = store("settings", {});
function fixSettings() {
  const s = settings;
  if (!Array.isArray(s.tabs) || !s.tabs.length) s.tabs = DEF_TABS.map((t) => ({ ...t }));
  s.tabs = s.tabs.filter((t) => t && TAB_TYPES[t.t]).slice(0, MAX_TABS).map((t) => ({ n: String(t.n || TAB_TYPES[t.t]).slice(0, 24), t: t.t, on: !!t.on, who: WHO[t.who] ? t.who : "all" }));
  let on = 0; for (const t of s.tabs) { if (t.on && ++on > MAX_TABS) t.on = false; }
  s.limit = clampInt(s.limit, 0, 10, 2);
  s.tz = clampNum(s.tz, -12, 14, 7);
  s.dailyAt = timeOk(s.dailyAt) ? s.dailyAt : "06:00";
  s.weeklyDay = clampInt(s.weeklyDay, 0, 6, 1);
  s.weeklyAt = timeOk(s.weeklyAt) ? s.weeklyAt : "06:00";
  s.classRadius = clampInt(s.classRadius, 3, 100, 15);
  // v1.0.2 หน้าตาสมุด: ขนาด (% ของสูงสุดที่จอรับได้) · ความดังเสียงพลิกหน้า (0 = ปิด)
  if (!s.look || typeof s.look !== "object") s.look = {};
  s.look = { size: clampInt(s.look.size, 50, 100, 100), sfx: clampInt(s.look.sfx, 0, 100, 60) };
  if (!s.caps || typeof s.caps !== "object") s.caps = {};
  s.caps = { hp: clampInt(s.caps.hp, 0, 1000, 20), sickle: clampInt(s.caps.sickle, 0, 100000, 100), galleon: clampInt(s.caps.galleon, 0, 1000, 0), item: clampInt(s.caps.item, 0, 99, 5) };
  if (!Array.isArray(s.subjects) || !s.subjects.length) s.subjects = DEFAULT_SUBJECTS.slice();
  s.subjects = [...new Set(s.subjects.map((x) => String(x || "").trim().slice(0, 40)).filter(Boolean))].slice(0, 40);
  if (!s.chapters || typeof s.chapters !== "object") s.chapters = {};
  if (!s.teachers || typeof s.teachers !== "object") s.teachers = {};
  for (const [k, t] of Object.entries(s.teachers)) { if (!t || typeof t !== "object") { delete s.teachers[k]; continue; } t.name = String(t.name || "?").slice(0, 60); t.subjects = Array.isArray(t.subjects) ? t.subjects.map(String).slice(0, 40) : []; }
  if (!s.rnd || typeof s.rnd !== "object") s.rnd = {};
  const snd = (s.cls && s.cls.snd) || {};   // v1.5.0 ชื่อเสียงของเกม (Wwise) · "" = ปิด
  if (!s.cls || typeof s.cls !== "object") s.cls = {};   // v1.3.0 คาบฝึก: แต้มบ้านตอนผ่าน · เปิดสอนศาสตร์มืด · คาถาไหนอยู่วิชาไหน (ไม่มี = ค่าเริ่มต้น)
  s.cls = { hp: clampInt(s.cls.hp, 0, 1000, 5), win: clampInt(s.cls.win, 0, 1000, 5), lose: clampInt(s.cls.lose, 0, 1000, 2), dark: s.cls.dark === true, map: s.cls.map && typeof s.cls.map === "object" && !Array.isArray(s.cls.map) ? s.cls.map : {},
    snd: { table: sndName(snd.table, SND0.table), win: sndName(snd.win, SND0.win), lose: sndName(snd.lose, SND0.lose), sec: clampInt(snd.sec, 1, 60, SND0.sec) } };
  s.rnd.solo = { n: clampInt(s.rnd.solo && s.rnd.solo.n, 0, 20, 3), same: !!(s.rnd.solo && s.rnd.solo.same), norep: !(s.rnd.solo && s.rnd.solo.norep === false) };
  s.rnd.team = { n: clampInt(s.rnd.team && s.rnd.team.n, 0, 10, 1), same: true, norep: !(s.rnd.team && s.rnd.team.norep === false) };
}
function clampInt(v, lo, hi, d) { const n = Math.round(Number(v)); return Number.isFinite(n) && v !== null && v !== "" ? Math.min(hi, Math.max(lo, n)) : d; }
function clampNum(v, lo, hi, d) { const n = Number(v); return Number.isFinite(n) && v !== null && v !== "" ? Math.min(hi, Math.max(lo, n)) : d; }
function timeOk(t) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || "")); }
fixSettings();
save("settings");

// คลังภารกิจ { seq, list: { id: quest }, lessons: { "วิชา|บท": [id] } }
const QDB = store("quests", { seq: 1, list: {}, lessons: {} });
if (!QDB.list || typeof QDB.list !== "object") QDB.list = {};
if (!QDB.lessons || typeof QDB.lessons !== "object") QDB.lessons = {};
QDB.seq = Math.max(1, Number(QDB.seq) || 1);
// สถานะกลาง: รอบสุ่ม / ความคืบหน้าภารกิจร่วม / รอยืนยัน / ประวัติประทับตรา
const ST = store("state", {});
function fixState() {
  if (!ST.rnd || typeof ST.rnd !== "object") ST.rnd = {};
  for (const k of ["solo", "team"]) { const r = ST.rnd[k]; ST.rnd[k] = { round: r && r.round || "", cur: Array.isArray(r && r.cur) ? r.cur : [], last: Array.isArray(r && r.last) ? r.last : [] }; }
  if (!ST.team || typeof ST.team !== "object") ST.team = {};
  if (!Array.isArray(ST.pend)) ST.pend = [];
  if (!Array.isArray(ST.hist)) ST.hist = [];
  ST.seq = Math.max(1, Number(ST.seq) || 1);
}
fixState();
// ข้อมูลตัวละคร { "c<เลขตัวละคร>": { name, house, first, notes, stamps, sq, once, lq, pick, pts, owed } }
const PL = store("players", {});
// บันทึกภารกิจ (สำเร็จ / ไม่สำเร็จ) เก็บ 30 วัน ไม่เกิน 3000 รายการ
let LOG = store("log", []);
if (!Array.isArray(LOG)) { LOG = []; stores.log.data = LOG; }
const LOG_DAYS = 30, LOG_MAX = 3000;
function addLog(e) {
  LOG.push({ t: Date.now(), ...e });
  const cut = Date.now() - LOG_DAYS * DAY;
  let drop = 0; while (drop < LOG.length && (LOG[drop].t < cut || LOG.length - drop > LOG_MAX)) drop++;
  if (drop) LOG.splice(0, drop);
  save("log");
}

// ---------------------------------------------------------------------
// ตัวละคร
// ---------------------------------------------------------------------
const charId = new Map(), charName = new Map();   // player.id -> เลขตัวละคร / ชื่อตัวละคร
function characterIdOf(player) {
  if (!player) return null;
  if (charId.has(player.id)) return charId.get(player.id);
  try {
    const core = Imports.get("hmp-core");
    const ch = core && core.characters && typeof core.characters.active === "function" ? core.characters.active(player) : null;
    if (ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "") { charId.set(player.id, String(ch.id)); return String(ch.id); }
  } catch { /* hmp-core ยังไม่พร้อม */ }
  return null;
}
function keyOf(player) { const c = characterIdOf(player); return c ? `c${c}` : null; }
const nameOf = (p) => (p && (charName.get(p.id) || String(p.nickname || ""))) || "ผู้เล่น";
function houseOf(player) { const d = dorm(); try { const h = d ? d.houseOf(player) : ""; return HOUSES.includes(h) ? h : ""; } catch { return ""; } }
function recOf(player, create = true) {
  const k = keyOf(player);
  if (!k) return null;
  let r = PL[k];
  if (!r) { if (!create) return null; r = PL[k] = { name: nameOf(player), house: "", first: Date.now() }; }
  fixRec(r);
  const n = nameOf(player), h = houseOf(player);
  if (n && n !== "ผู้เล่น" && r.name !== n) { r.name = n; save("players"); }
  if (h && r.house !== h) { r.house = h; save("players"); }
  return r;
}
function fixRec(r) {
  if (!r.stamps || typeof r.stamps !== "object") r.stamps = {};
  if (!r.sq || typeof r.sq !== "object") r.sq = {};
  if (!r.once || typeof r.once !== "object") r.once = {};
  if (!r.lq || typeof r.lq !== "object") r.lq = {};
  if (!Array.isArray(r.owed)) r.owed = [];
  if (!r.cls || typeof r.cls !== "object") r.cls = {};   // v1.3.0 คาถาที่ได้แต้มบ้านจากคาบฝึกแล้ว
  if (typeof r.notes !== "string") r.notes = "";
  r.pts = Number(r.pts) || 0;
  if (!r.first) r.first = Date.now();
  return r;
}
for (const r of Object.values(PL)) if (r && typeof r === "object") fixRec(r);
function playerByKey(k) { return onlinePlayers().find((p) => keyOf(p) === k) || null; }
function onlineByKey() { const m = {}; for (const p of onlinePlayers()) { const k = keyOf(p); if (k) m[k] = p; } return m; }
// ชั้นปี: Portkey_School (setSource) > ไฟล์บัตรนักเรียน (Portkey_studenid) > 1
let sidCards = null, sidCardsAt = 0;
function yearOf(player) {
  const v = Number(srcCall("yearOf", player));
  if (v >= 1 && v <= 8) return Math.trunc(v);
  const k = keyOf(player);
  if (!k) return 1;
  if (!sidCards || Date.now() - sidCardsAt > 30000) { sidCards = readJson(path.join(DATA_ROOT, "Portkey_studenid", "cards.json"), {}); sidCardsAt = Date.now(); }
  const y = Number(sidCards && sidCards[k] && sidCards[k].year);
  return y >= 1 && y <= 8 ? Math.trunc(y) : 1;
}
const yearText = (y) => (Number(y) >= 8 ? "จบการศึกษา" : `ปี ${Number(y) || 1}`);
function subjects() { const v = srcCall("subjects"); return Array.isArray(v) && v.length ? v.map(String) : settings.subjects; }
/** v1.0.1 ดึงข้อมูลจาก Portkey_School เองด้วย (เผื่อเปิดกันคนละลำดับ) */
function linkSchool() {
  if (sources.school) return true;
  const s = getApi("Portkey_School");
  if (!s || typeof s.subjectsOf !== "function") return false;
  sources.school = { subjects: s.subjects, subjectsOf: s.subjectsOf, yearOf: s.yearOf, wandOf: s.wandOf };
  return true;
}
/** วิชาที่ลงทะเบียนแล้ว · ยังไม่มีระบบลงทะเบียน = ยังไม่มีวิชา */
function subjectsOf(player) {
  if (!hasSrc("subjectsOf") && !linkSchool()) return [];
  const v = srcCall("subjectsOf", player);
  return Array.isArray(v) ? v.map(String) : [];
}
function wandOf(player) { const v = srcCall("wandOf", player); return v ? String(v).slice(0, 80) : ""; }
const nCh = (sub) => clampInt(settings.chapters[sub], 1, MAX_CH, DEF_CH);

// ---------------------------------------------------------------------
// เวลา: รอบวัน / รอบสัปดาห์ (ตามเวลาไทย settings.tz)
// ---------------------------------------------------------------------
const minOf = (t) => { const [h, m] = String(t).split(":").map(Number); return h * 60 + m; };
function dayIndex(now, at) { return Math.floor((now + settings.tz * 3600000 - minOf(at) * 60000) / DAY); }
function dayRound(now = Date.now()) { return "d" + dayIndex(now, settings.dailyAt); }
function weekRound(now = Date.now()) { return "w" + Math.floor((dayIndex(now, settings.weeklyAt) + 4 - settings.weeklyDay) / 7); }   // 1 ม.ค. 1970 = วันพฤหัส
function endOf(dateStr) {   // หมดเขต = สิ้นวันนั้น (เวลาไทย)
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ""));
  if (!m) return 0;
  return Date.UTC(+m[1], +m[2] - 1, +m[3] + 1) - settings.tz * 3600000;
}

// ---------------------------------------------------------------------
// ภารกิจ
// ---------------------------------------------------------------------
const TIMES = ["always", "daily", "weekly", "until"];
const RW_TYPES = ["hp", "sickle", "galleon", "item"];
function cleanReward(list, cap) {
  const out = [];
  for (const r of Array.isArray(list) ? list.slice(0, 8) : []) {
    if (!r || !RW_TYPES.includes(r.t)) continue;
    let n = clampInt(r.n, 1, 1000000, 0);
    if (!n) continue;
    if (cap) { const c = r.t === "item" ? cap.item : cap[r.t]; n = Math.min(n, c); if (!n) continue; }
    if (r.t === "item") { const id = String(r.id || "").trim(); if (!/^[a-z0-9_]{2,40}$/.test(id)) continue; out.push({ t: "item", id, n }); }
    else out.push({ t: r.t, n });
  }
  return out;
}
function cleanQuest(p, old, cap) {
  const q = { ...(old || {}) };
  q.kind = p.kind === "team" ? "team" : (old && old.kind) || "solo";
  q.name = String(p.name || "").trim().slice(0, 80) || "ภารกิจใหม่";
  q.desc = String(p.desc || "").slice(0, 300);
  q.house = HOUSES.includes(p.house) ? p.house : "";
  q.year = clampInt(p.year, 1, 7, 1);
  const type = conds.has(String(p.cond && p.cond.type)) ? String(p.cond.type) : "manual";
  const c = p.cond || {};
  q.cond = { type, v: String(c.v || "").trim().slice(0, 60), n: clampInt(c.n, 1, 100000, 1) };
  if (c.place && typeof c.place === "object" && Number.isFinite(Number(c.place.x))) {
    q.cond.place = { x: Number(c.place.x), y: Number(c.place.y) || 0, z: Number(c.place.z) || 0, r: clampInt(c.place.r, 1, 500, 5), label: String(c.place.label || "").slice(0, 40), world: Number(c.place.world) || 0 };
  }
  if (type === "place" && !q.cond.place) q.cond.place = null;
  q.rw = cleanReward(p.rw, cap);
  q.time = TIMES.includes(p.time) ? p.time : "always";
  q.end = /^\d{4}-\d{2}-\d{2}$/.test(String(p.end || "")) ? String(p.end) : "";
  q.repeat = !!p.repeat;
  q.pool = !!p.pool;
  q.teamRw = p.teamRw === "helpers" ? "helpers" : "house";
  q.on = p.on !== false;
  if (p.lesson !== undefined) q.lesson = !!p.lesson;
  return q;
}
const goalOf = (q) => Math.max(1, Number(q.cond && q.cond.n) || 1);
const condName = (t) => (conds.get(t) || { n: t }).n;
function rwText(rw) {
  if (!rw || !rw.length) return "-";
  const b = bag();
  return rw.map((r) => r.t === "hp" ? `${r.n} แต้มบ้าน` : r.t === "sickle" ? `${r.n} ${(b && b.currency && b.currency()) || "ซิกเกิ้ล"}` : r.t === "galleon" ? `${r.n} ${(b && b.galleonName && b.galleonName()) || "เกลเลียน"}` : `${itemLabel(r.id)} ×${r.n}`).join(" + ");
}
function itemLabel(id) { const b = bag(); try { return (b && b.itemLabel(id)) || id; } catch { return id; } }
function condText(q) {
  const c = q.cond || {}, d = conds.get(c.type) || { n: c.type, unit: "ครั้ง", tgt: "none" };
  if (c.type === "manual") return "รอแอดมิน/อาจารย์ยืนยัน";
  const what = c.v ? ` ${d.tgt === "item" ? itemLabel(c.v) : c.v}` : "";
  if (c.type === "place") return `ไปถึง ${(c.place && c.place.label) || "จุดที่กำหนด"}${q.kind === "team" ? ` ${goalOf(q)} คน` : ""}`;
  if (c.type === "online") return `${c.place ? `อยู่ที่ ${c.place.label || "จุดที่กำหนด"}` : "ออนไลน์"} ${goalOf(q)} นาที`;
  return `${d.n}${what} ${goalOf(q)} ${d.unit || "ครั้ง"}`;
}

// รอบของภารกิจ (ข้อมูลรอบเก่า = เริ่มใหม่)
function roundOf(q, now = Date.now()) {
  if (q.pool) return q.kind === "team" ? weekRound(now) : dayRound(now);
  if (q.time === "daily") return dayRound(now);
  if (q.time === "weekly") return weekRound(now);
  return "a";
}
const expired = (q, now = Date.now()) => q.time === "until" && q.end && now > endOf(q.end);
const yearOk = (q, y) => y >= (Number(q.year) || 1);

// สุ่มภารกิจ
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function poolOf(kind) { return Object.values(QDB.list).filter((q) => q.kind === kind && q.pool && q.on !== false && !q.lesson && !expired(q)); }
function pick(kind, last) {
  const r = settings.rnd[kind], pool = poolOf(kind);
  let c = pool;
  if (r.norep && pool.length > r.n) c = pool.filter((q) => !last.includes(q.id));
  return shuffle(c).slice(0, r.n).map((q) => q.id);
}
function roll(kind, force) {
  const want = kind === "team" ? weekRound() : dayRound();
  const R = ST.rnd[kind];
  if (!force && R.round === want) return false;
  const last = R.cur.length ? R.cur : R.last;
  R.last = last; R.cur = pick(kind, last); R.round = want;
  save("state");
  return true;
}
/** ภารกิจเดี่ยวที่สุ่มได้ของคนนี้ (แบบสุ่มแยกคน เก็บไว้ที่ตัวละคร) */
function soloPicks(r) {
  const R = ST.rnd.solo;
  if (settings.rnd.solo.same) return R.cur;
  const want = dayRound();
  if (!r.pick || r.pick.round !== want) {
    const last = r.pick ? r.pick.ids : [];
    r.pick = { round: want, ids: pick("solo", last) };
    save("players");
  }
  return r.pick.ids;
}

/** ภารกิจเดี่ยวที่ผู้เล่นคนนี้เห็นตอนนี้ */
function activeSolo(r, h, y) {
  if (!h) return [];
  const picks = soloPicks(r);
  const now = Date.now();
  return Object.values(QDB.list).filter((q) => q.kind === "solo" && !q.lesson && q.on !== false && (!q.house || q.house === h) && yearOk(q, y) && !expired(q, now)
    && (q.pool ? picks.includes(q.id) : true) && (q.repeat || !r.once[q.id] || soloRec(r, q).done));
}
function activeTeam(h) {
  if (!h) return [];
  const now = Date.now();
  return Object.values(QDB.list).filter((q) => q.kind === "team" && q.on !== false && (!q.house || q.house === h) && !expired(q, now) && (q.pool ? ST.rnd.team.cur.includes(q.id) : true));
}
function soloRec(r, q) {
  const want = roundOf(q);
  let s = r.sq[q.id];
  if (!s || s.r !== want) { s = r.sq[q.id] = { r: want, c: 0, done: 0 }; }
  return s;
}
const teamKey = (q, h) => `${q.id}|${roundOf(q)}|${h}`;
function teamRec(q, h) {
  const k = teamKey(q, h);
  if (!ST.team[k]) ST.team[k] = { c: 0, done: 0, helpers: {} };
  return ST.team[k];
}
// ภารกิจบทเรียน: ใช้ได้ตั้งแต่ได้ตราบทนั้น
function lessonIds(sub, ch) { return (QDB.lessons[`${sub}|${ch}`] || []).filter((id) => QDB.list[id]); }
const lqKey = (sub, ch, id) => `${sub}|${ch}|${id}`;
function lessonRec(r, sub, ch, id) { const k = lqKey(sub, ch, id); if (!r.lq[k]) r.lq[k] = { c: 0, done: 0 }; return r.lq[k]; }
function chapterDone(r, sub, ch) { return lessonIds(sub, ch).every((id) => { const x = r.lq[lqKey(sub, ch, id)]; return x && x.done; }); }
function pendingOf(r, sub) { const out = []; const n = Number(r.stamps[sub]) || 0; for (let c = 1; c <= n; c++) if (!chapterDone(r, sub, c)) out.push(c); return out; }
function passedOf(r, sub) { const n = Number(r.stamps[sub]) || 0; let p = 0; for (let c = 1; c <= n; c++) if (chapterDone(r, sub, c)) p++; return p; }
function creditsOf(r) { let t = 0; for (const s of Object.keys(r.stamps)) t += passedOf(r, s); return t; }
function activeLessons(r) {
  const out = [];
  for (const [sub, n] of Object.entries(r.stamps)) for (let c = 1; c <= n; c++) for (const id of lessonIds(sub, c)) out.push({ sub, ch: c, q: QDB.list[id] });
  return out;
}

// ---------------------------------------------------------------------
// รางวัล
// ---------------------------------------------------------------------
function awardHouse(h, n, ref, reason) {
  if (!h || !n) return false;
  const P = housesPts();
  if (!P) return false;
  try {
    const r = P.award(h.toLowerCase(), n, { reference: `${RES}:${ref}`, resource: RES, reason: String(reason || "quest").slice(0, 120) });
    if (r && typeof r.catch === "function") r.catch((e) => console.warn(`[${RES}] house points ${h} +${n} failed: ${e && e.message}`));
    return true;
  } catch (e) { console.warn(`[${RES}] house points failed: ${e && e.message}`); return false; }
}
/** ให้ของ/เงิน คนออฟไลน์หรือกระเป๋าเต็ม = เก็บไว้ให้ตอนเข้าเกม / มีที่ว่าง */
function payOne(player, rec, r) {
  const b = bag();
  if (!player || !b) return false;
  try {
    if (r.t === "sickle") return !!(b.addMoney(player, r.n, `${RES} quest`).ok);
    if (r.t === "galleon") return !!b.addGalleon(player, r.n);
    if (r.t === "item") { const g = b.give(player, r.id, r.n); return !!(g && g.ok); }
  } catch (e) { console.warn(`[${RES}] pay ${r.t} failed: ${e && e.message}`); }
  return false;
}
function grant(key, rw, why, opts = {}) {
  const rec = PL[key];
  if (!rec || !rw || !rw.length) return;
  const player = playerByKey(key);
  let owed = 0;
  for (const r of rw) {
    if (r.t === "hp") {
      if (opts.noHouse) continue;
      rec.pts += r.n;
      awardHouse(rec.house, r.n, `${why.ref}:${key}`, why.text);
      continue;
    }
    if (!payOne(player, rec, r)) { rec.owed.push({ ...r, why: why.text, at: Date.now() }); owed++; }
  }
  if (rec.owed.length > 50) rec.owed.splice(0, rec.owed.length - 50);
  save("players");
  if (player && owed) toast(player, `🎁 กระเป๋าเต็มหรือยังไม่พร้อม: รางวัล ${owed} อย่างจะเข้าให้เองเมื่อมีที่ว่าง`, false);
}
function payOwed(player) {
  const rec = recOf(player, false);
  if (!rec || !rec.owed.length) return 0;
  let n = 0;
  rec.owed = rec.owed.filter((r) => { if (payOne(player, rec, r)) { n++; return false; } return true; });
  if (n) { save("players"); toast(player, `🎁 ได้รับรางวัลที่ค้างไว้ ${n} อย่าง`); }
  return n;
}

// ---------------------------------------------------------------------
// นับความคืบหน้า
// ---------------------------------------------------------------------
function match(cond, data) {
  if (!cond.v) return true;
  const v = String(cond.v).toLowerCase();
  return [data.id, data.name, data.item].some((x) => x !== undefined && x !== null && String(x).toLowerCase() === v);
}
function finishSolo(player, rec, q, by) {
  const s = soloRec(rec, q);
  s.done = Date.now(); s.c = Math.max(s.c, goalOf(q));
  rec.once[q.id] = s.done;
  const key = keyOf(player) || Object.keys(PL).find((k) => PL[k] === rec);
  grant(key, q.rw, { ref: `solo:${q.id}:${s.r}:${s.done}`, text: q.name });
  addLog({ key, name: rec.name, h: rec.house, q: q.name, kind: "solo", st: "done", rw: rwText(q.rw), by: by || "ระบบ" });
  if (q.repeat && q.time === "always" && !q.pool) delete rec.sq[q.id];   // เปิดตลอด + ทำซ้ำได้ = เริ่มนับใหม่เลย
  if (player) toast(player, `✅ ภารกิจสำเร็จ: ${q.name}${q.rw.length ? ` · ได้ ${rwText(q.rw)}` : ""}`);
  save("players");
}
function addSolo(player, rec, q, n) {
  const s = soloRec(rec, q);
  if (s.done) return false;
  s.c = Math.min(goalOf(q), s.c + n);
  if (s.c >= goalOf(q)) finishSolo(player, rec, q);
  save("players");
  return true;
}
function finishTeam(h, q, t) {
  t.done = Date.now();
  const helpers = Object.keys(t.helpers);
  const hp = q.rw.filter((r) => r.t === "hp").reduce((a, r) => a + r.n, 0);
  if (hp) awardHouse(h, hp, `team:${q.id}:${roundOf(q)}:${h}`, q.name);
  const rest = q.rw.filter((r) => r.t !== "hp");
  const who = q.teamRw === "helpers" ? helpers : Object.keys(PL).filter((k) => PL[k].house === h);
  if (rest.length) for (const k of who) grant(k, rest, { ref: `team:${q.id}:${roundOf(q)}`, text: q.name }, { noHouse: true });
  addLog({ key: "", name: `บ้าน${HOUSE_TH[h] || h}`, h, q: q.name, kind: "team", st: "done", rw: rwText(q.rw), by: `ระบบ · ช่วยกัน ${helpers.length} คน` });
  for (const p of onlinePlayers()) if (houseOf(p) === h) toast(p, `🏰 บ้านของคุณทำภารกิจร่วมสำเร็จ: ${q.name}`);
}
function addTeam(player, h, q, n, distinct) {
  const t = teamRec(q, h);
  if (t.done) return false;
  const k = keyOf(player);
  if (distinct && k && t.helpers[k]) return false;
  t.c = Math.min(goalOf(q), t.c + n);
  if (k) t.helpers[k] = (t.helpers[k] || 0) + n;
  if (t.c >= goalOf(q)) finishTeam(h, q, t);
  save("state");
  return true;
}
function finishLesson(player, key, rec, L, by) {
  const x = lessonRec(rec, L.sub, L.ch, L.q.id);
  if (x.done) return false;
  x.done = Date.now(); x.c = Math.max(x.c, goalOf(L.q));
  grant(key, L.q.rw, { ref: `lesson:${L.sub}:${L.ch}:${L.q.id}`, text: L.q.name });
  addLog({ key, name: rec.name, h: rec.house, q: `${L.q.name} (${L.sub} บท ${L.ch})`, kind: "lesson", st: "done", rw: rwText(L.q.rw), by: by || "ระบบ" });
  if (player) toast(player, `✅ ภารกิจบทเรียนสำเร็จ: ${L.q.name}${chapterDone(rec, L.sub, L.ch) ? ` · ผ่าน ${L.sub} บท ${L.ch} แล้ว (+1 หน่วยกิต)` : ""}`);
  save("players");
  return true;
}
function addLesson(player, key, rec, L, n) {
  const x = lessonRec(rec, L.sub, L.ch, L.q.id);
  if (x.done) return false;
  x.c = Math.min(goalOf(L.q), x.c + n);
  if (x.c >= goalOf(L.q)) finishLesson(player, key, rec, L);
  save("players");
  return true;
}
/** สัญญาณจากระบบอื่น: event(player, "fish", { id: "fish_gold", name: "ปลาทอง", n: 1 }) */
function onEvent(player, type, data, depth = 0) {
  type = String(type || "");
  if (!player || !conds.has(type) || type === "manual" || type === "place") return 0;
  condSeen[type] = Date.now();
  const d = data && typeof data === "object" ? data : {};
  const n = Math.max(1, Math.min(100000, Math.trunc(Number(d.n) || 1)));
  const key = keyOf(player), rec = recOf(player);
  if (!key || !rec) return 0;
  const h = houseOf(player), y = yearOf(player);
  let hit = 0;
  for (const q of activeSolo(rec, h, y)) if (q.cond.type === type && match(q.cond, d) && addSolo(player, rec, q, n)) hit++;
  for (const q of activeTeam(h)) if (q.cond.type === type && match(q.cond, d) && addTeam(player, h, q, n)) hit++;
  for (const L of activeLessons(rec)) if (L.q.cond.type === type && match(L.q.cond, d) && addLesson(player, key, rec, L, n)) hit++;
  if (!depth && LOOT_FROM.includes(type)) hit += onEvent(player, "loot", d, 1);
  if (hit) pushBook(player);
  return hit;
}

// จุดบนแผนที่ / นาทีออนไลน์
function posOf(player) {
  let loc = null, p = null;
  try { loc = player.location(); } catch { /* ยังไม่พร้อม */ }
  try { p = player.position; } catch { /* ยังไม่พร้อม */ }
  const src = p || loc;
  if (!src || typeof src.x !== "number") return null;
  let world = 0;
  try { world = Number(player.virtualWorld) || 0; } catch { world = 0; }
  return { x: src.x, y: src.y, z: src.z, world };
}
function inPlace(pos, pl) { return !!(pos && pl && (Number(pl.world) || 0) === pos.world && Math.hypot(pos.x - pl.x, pos.y - pl.y, pos.z - pl.z) <= pl.r * 100); }
function placeTick() {
  for (const p of onlinePlayers()) {
    const key = keyOf(p), rec = key && PL[key] ? recOf(p) : null;
    if (!rec) continue;
    const h = houseOf(p), pos = posOf(p);
    if (!pos) continue;
    let hit = 0;
    for (const q of activeSolo(rec, h, yearOf(p))) if (q.cond.type === "place" && inPlace(pos, q.cond.place) && addSolo(p, rec, q, goalOf(q))) hit++;
    for (const q of activeTeam(h)) if (q.cond.type === "place" && inPlace(pos, q.cond.place) && addTeam(p, h, q, 1, true)) hit++;
    for (const L of activeLessons(rec)) if (L.q.cond.type === "place" && inPlace(pos, L.q.cond.place) && addLesson(p, key, rec, L, goalOf(L.q))) hit++;
    if (hit) pushBook(p);
  }
}
function minuteTick() {
  for (const p of onlinePlayers()) {
    const key = keyOf(p), rec = key ? recOf(p) : null;
    if (!rec) continue;
    const h = houseOf(p), pos = posOf(p);
    const ok = (c) => !c.place || inPlace(pos, c.place);
    let hit = 0;
    for (const q of activeSolo(rec, h, yearOf(p))) if (q.cond.type === "online" && ok(q.cond) && addSolo(p, rec, q, 1)) hit++;
    for (const q of activeTeam(h)) if (q.cond.type === "online" && ok(q.cond) && addTeam(p, h, q, 1)) hit++;
    for (const L of activeLessons(rec)) if (L.q.cond.type === "online" && ok(L.q.cond) && addLesson(p, key, rec, L, 1)) hit++;
    if (hit) pushBook(p);
    if (rec.owed.length) payOwed(p);
  }
}
/** ขึ้นรอบใหม่: สุ่มใหม่ · ภารกิจรอบเก่าที่ทำค้างไว้ลงบันทึกว่าไม่สำเร็จ แล้วล้างทิ้ง */
let lastDay = "", lastWeek = "";
function rollover(force) {
  const d = dayRound(), w = weekRound();
  if (!force && d === lastDay && w === lastWeek) return false;
  lastDay = d; lastWeek = w;
  roll("solo"); roll("team");
  const now = Date.now();
  for (const [key, r] of Object.entries(PL)) {
    let ch = false;
    for (const [id, s] of Object.entries(r.sq || {})) {
      const q = QDB.list[id];
      if (!q) { delete r.sq[id]; ch = true; continue; }
      const stale = s.r !== roundOf(q, now) || expired(q, now);
      if (!stale) continue;
      if (s.c > 0 && !s.done) addLog({ key, name: r.name, h: r.house, q: q.name, kind: "solo", st: "fail", rw: "-", by: "หมดเวลา" });
      if (s.r !== roundOf(q, now)) { delete r.sq[id]; ch = true; }
    }
    if (ch) save("players");
  }
  for (const [k, t] of Object.entries(ST.team)) {
    const [id, round, h] = k.split("|");
    const q = QDB.list[id];
    if (q && round === roundOf(q, now) && !expired(q, now)) continue;
    if (q && t.c > 0 && !t.done) addLog({ key: "", name: `บ้าน${HOUSE_TH[h] || h}`, h, q: q.name, kind: "team", st: "fail", rw: "-", by: `หมดเวลา · ได้ ${t.c}/${goalOf(q)}` });
    if (!q || round !== roundOf(q, now)) delete ST.team[k];
  }
  ST.pend = ST.pend.filter((x) => QDB.list[x.qid]);
  save("state");
  for (const p of onlinePlayers()) pushBook(p);
  refresh(PG_QUEST);
  return true;
}

// ---------------------------------------------------------------------
// ข้อมูลที่ส่งให้หน้าสมุด
// ---------------------------------------------------------------------
function tabSees(t, ctx) {
  if (!t.on) return false;
  if (t.who === "house") return !!ctx.h;
  if (t.who === "y2") return ctx.y >= 2;
  if (t.who === "y5") return ctx.y >= 5;
  if (t.who === "admin") return ctx.admin;
  return true;
}
function bookView(player) {
  const key = keyOf(player), rec = recOf(player);
  if (!key || !rec) return null;
  const h = houseOf(player), y = yearOf(player), d = dorm();
  const ctx = { h, y, admin: can(player, "settings") || can(player, "quests") };
  const mine = h ? subjectsOf(player) : [];
  const subs = mine.map((s) => {
    const n = Number(rec.stamps[s]) || 0, tot = nCh(s), pd = pendingOf(rec, s);
    const cur = Math.min(tot, n + (pd.length ? 0 : 1));
    const qs = [];
    const chs = pd.slice(); if (n > 0 && !chs.includes(n)) chs.push(n);
    for (const c of chs) for (const id of lessonIds(s, c)) {
      const q = QDB.list[id], x = rec.lq[lqKey(s, c, id)] || { c: 0, done: 0 };
      qs.push({ id, ch: c, name: q.name, text: condText(q), c: x.c, g: goalOf(q), done: !!x.done, give: q.cond.type === "give", manual: q.cond.type === "manual", asked: ST.pend.some((p) => p.key === key && p.qid === id && p.lesson === `${s}|${c}`) });
    }
    return { name: s, stamps: n, total: tot, passed: passedOf(rec, s), pend: pd, quests: qs, cur };
  });
  const solo = activeSolo(rec, h, y).map((q) => {
    const s = soloRec(rec, q);
    return { id: q.id, name: q.name, desc: q.desc, text: condText(q), rw: rwText(q.rw), hp: q.rw.filter((r) => r.t === "hp").reduce((a, r) => a + r.n, 0), c: s.c, g: goalOf(q), done: !!s.done,
      give: q.cond.type === "give", manual: q.cond.type === "manual", asked: ST.pend.some((p) => p.key === key && p.qid === q.id && !p.lesson), time: q.time, pool: !!q.pool };
  });
  const team = activeTeam(h).map((q) => {
    const t = ST.team[teamKey(q, h)] || { c: 0, done: 0, helpers: {} };
    return { id: q.id, name: q.name, desc: q.desc, text: condText(q), rw: rwText(q.rw), hp: q.rw.filter((r) => r.t === "hp").reduce((a, r) => a + r.n, 0), c: t.c, g: goalOf(q), done: !!t.done,
      mine: Number(t.helpers[key]) || 0, give: q.cond.type === "give", manual: q.cond.type === "manual", asked: ST.pend.some((p) => p.key === key && p.qid === q.id) };
  });
  let sortedAt = 0; try { sortedAt = d && typeof d.sortedAt === "function" ? Number(d.sortedAt(player)) || 0 : 0; } catch { sortedAt = 0; }
  const pw = srcCall("passwordOf", player);
  if (!rec.seen) rec.seen = Date.now();
  return {
    v: VERSION,
    tabs: settings.tabs.filter((t) => tabSees(t, ctx)).map((t) => ({ n: t.n, t: t.t })).concat(isTeacher(player) ? [{ n: "ห้องเรียน", t: "class" }] : []),
    name: rec.name || nameOf(player), house: h, houseTh: h ? HOUSE_TH[h] : "", year: yearText(y), wand: wandOf(player), pts: rec.pts, credits: creditsOf(rec),
    password: pw ? String(pw).slice(0, 40) : "", first: rec.first, sorted: sortedAt, registered: hasSrc("subjectsOf"), subjects: subs, solo, team, notes: rec.notes, limit: settings.limit, look: settings.look,
  };
}
const openBooks = new Set();   // player.id ที่เปิดสมุดอยู่
const pushTimers = new Map();
function pushBook(player) {
  if (!player || !openBooks.has(player.id) || pushTimers.has(player.id)) return;
  pushTimers.set(player.id, setTimeout(() => {
    pushTimers.delete(player.id);
    if (!openBooks.has(player.id)) return;
    const v = bookView(player);
    if (v) send(player, "pkbook:data", v);
  }, 250));
}
function openBook(player) {
  const v = bookView(player);
  if (!v) return toast(player, "ตัวละครยังโหลดไม่เสร็จ ลองใหม่อีกครั้ง", false);
  openBooks.add(player.id);
  try { const b = bag(); b && b.closeBag(player); } catch { /* ไม่เป็นไร */ }
  send(player, "pkbook:open", v);
  payOwed(player);
}
// คำสั่งจากหน้าสมุด
const BOOK_OPS = {
  close(player) { openBooks.delete(player.id); clsSel.delete(player.id); },
  /** v1.3.0 หน้าห้องเรียน (อาจารย์): { a: get|start|add|end|makeup, ... } */
  cls(player, d) {
    const x = d.data && typeof d.data === "object" ? d.data : {};
    if (!isTeacher(player) || !ownProp(CLS_ACTS, String(x.a))) return;
    const e = CLS_ACTS[x.a](player, x);
    if (e) toast(player, e, false);
    if (!clsSel.has(player.id)) clsSel.set(player.id, {});
    send(player, "pkbook:cls", clsState(player));
  },
  notes(player, d) { const r = recOf(player); if (!r) return; r.notes = String(d.text || "").slice(0, 2000); save("players"); toast(player, "บันทึกโน้ตแล้ว ✓"); },
  /** ส่งของ: หักของจากกระเป๋าไม่เกินที่ยังขาด */
  give(player, d) {
    const key = keyOf(player), rec = recOf(player), b = bag();
    if (!key || !rec || !b) return toast(player, "ส่งของไม่ได้ตอนนี้", false);
    const h = houseOf(player);
    const L = d.lesson ? activeLessons(rec).find((x) => `${x.sub}|${x.ch}` === d.lesson && x.q.id === d.qid) : null;
    const q = L ? L.q : activeSolo(rec, h, yearOf(player)).concat(activeTeam(h)).find((x) => x.id === d.qid);
    if (!q || q.cond.type !== "give" || !q.cond.v) return toast(player, "ภารกิจนี้ส่งของไม่ได้", false);
    const cur = L ? lessonRec(rec, L.sub, L.ch, q.id) : q.kind === "team" ? teamRec(q, h) : soloRec(rec, q);
    if (cur.done) return toast(player, "ภารกิจนี้สำเร็จแล้ว");
    const need = goalOf(q) - cur.c, have = Number(b.count(player, q.cond.v)) || 0, n = Math.min(need, have);
    if (n <= 0) return toast(player, `ไม่มี ${itemLabel(q.cond.v)} ในกระเป๋า`, false);
    if (!b.take(player, q.cond.v, n)) return toast(player, "หักของจากกระเป๋าไม่ได้", false);
    if (L) addLesson(player, key, rec, L, n); else if (q.kind === "team") addTeam(player, h, q, n); else addSolo(player, rec, q, n);
    toast(player, `📦 ส่ง ${itemLabel(q.cond.v)} ×${n} แล้ว`);
    pushBook(player);
  },
  /** แจ้งว่าทำเสร็จ (ภารกิจที่ต้องให้แอดมินยืนยัน) */
  ask(player, d) {
    const key = keyOf(player), rec = recOf(player);
    if (!key || !rec) return;
    const h = houseOf(player);
    const q = activeSolo(rec, h, yearOf(player)).concat(activeTeam(h)).find((x) => x.id === d.qid);
    if (!q || q.cond.type !== "manual") return toast(player, "ภารกิจนี้ไม่ต้องแจ้ง", false);
    if ((q.kind === "team" ? teamRec(q, h) : soloRec(rec, q)).done) return toast(player, "ภารกิจนี้สำเร็จแล้ว");
    if (ST.pend.some((p) => p.key === key && p.qid === q.id)) return toast(player, "แจ้งไปแล้ว รอแอดมินยืนยัน");
    if (ST.pend.length >= 500) ST.pend.shift();
    ST.pend.push({ id: `p${ST.seq++}`, key, name: rec.name, h, qid: q.id, kind: q.kind, t: Date.now() });
    save("state");
    toast(player, "📨 แจ้งแล้ว รอแอดมินยืนยัน");
    pushBook(player);
    refresh(PG_QUEST);
  },
};
Events.onClient("pkbook:act", (player, raw) => {
  let d = raw;
  if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } }
  if (!d || typeof d !== "object") return;
  const fn = Object.prototype.hasOwnProperty.call(BOOK_OPS, d.op) ? BOOK_OPS[d.op] : null;
  if (!fn) return;
  try { const a = admin(); if (a && typeof a.rate === "function" && !a.rate(player, "pkbook:act", 20, 5000, { res: RES })) return; } catch { /* ไม่เป็นไร */ }
  fn(player, { qid: String(d.qid || "").slice(0, 20), lesson: d.lesson ? String(d.lesson).slice(0, 60) : "", text: d.text, data: d.data });
});

// ---------------------------------------------------------------------
// กระเป๋า: สมุดเป็นไอเท็มเฉพาะตัว (ทุกคนมี 1 เล่ม ให้/ทิ้งไม่ได้)
// ---------------------------------------------------------------------
const skin = (h) => (h ? `-${h.toLowerCase()}` : "");
const virtualProvider = {
  list(player) {
    if (!keyOf(player)) return [];
    const h = houseOf(player);
    return [{ key: BOOK_KEY, label: "สมุดเวทมนตร์", icon: "📖", image: `fw://resources/${RES}/ui/img/closed${skin(h)}.webp`, desc: "สมุดส่วนตัว: ข้อมูลนักเรียน การเรียน และภารกิจบ้าน · คลิกขวา > เปิด (หรือพิมพ์ /book)", category: "", cmds: BOOK_CMDS }];
  },
  run(player, key, cmd) { if (key !== BOOK_KEY) return false; if (cmd === "open") openBook(player); return true; },
};
let bagOk = false;
function registerWithBag(quiet) {
  const b = bag();
  if (!b || typeof b.registerVirtualItems !== "function") { bagOk = false; if (!quiet) console.error(`[${RES}] Portkey_Bag 2.7.0+ not found: the book is not in the bag (/book still works)`); return false; }
  try { if (typeof b.unregisterVirtualItems === "function") b.unregisterVirtualItems(VID); } catch { /* ไม่เป็นไร */ }
  try { bagOk = !!b.registerVirtualItems(VID, virtualProvider); } catch { bagOk = false; }
  return bagOk;
}

// ---------------------------------------------------------------------
// เมนู Home (sixski-admin): 📜 ภารกิจ · 👩‍🏫 การเรียน (อาจารย์) · 📖 สมุดเวทมนตร์
// ---------------------------------------------------------------------
const PERMS = [
  ["quests", "ภารกิจ: คลังภารกิจ / สุ่ม / บันทึก / กดยืนยัน"],
  ["teacher", "อาจารย์: หน้าการเรียนของวิชาที่ตัวเองสอน"],
  ["admin", "ดูแทนอาจารย์ทุกคน (เข้าใช้เป็น)"],
  ["settings", "ตั้งค่าสมุด: แท็บ / กติกา / อาจารย์ประจำวิชา"],
];
const err = (e) => ({ error: e });
const ownProp = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
function condList() {
  return [...conds.entries()].map(([k, v]) => ({ k, n: v.n, tgt: v.tgt, unit: v.unit || "ครั้ง", h: v.h || "", src: v.src || "", seen: condSeen[k] || 0,
    opts: typeof v.options === "function" ? (() => { try { return (v.options() || []).slice(0, 300).map((o) => (typeof o === "object" ? { id: String(o.id), label: String(o.label || o.id) } : { id: String(o), label: String(o) })); } catch { return []; } })() : [] }));
}
function itemList() { const b = bag(); try { return b ? b.items().slice(0, 2000).map((i) => ({ id: i.id, label: i.label })) : []; } catch { return []; } }
const qView = (q) => ({ ...q, ctext: condText(q), rwt: rwText(q.rw) });

// ---- 📜 ภารกิจ ----
function questState(player, o) {
  if (!can(player, "quests")) return null;
  const on = onlineByKey(), sidByKey = {};
  for (const [k, p] of Object.entries(on)) sidByKey[k] = sidOf(p);
  const lf = ["done", "fail"].includes(o.lf) ? o.lf : "";
  const qs = String(o.q || "").trim().toLowerCase().replace(/^#/, "");
  let rows = LOG.slice().reverse().filter((l) => !lf || l.st === lf);
  if (qs) rows = rows.filter((l) => (/^\d+$/.test(qs) ? String(sidByKey[l.key] || "") === qs : `${l.name} ${subOf(l.key)} ${l.q}`.toLowerCase().includes(qs)));
  const teams = {};
  for (const q of Object.values(QDB.list)) if (q.kind === "team") { teams[q.id] = {}; for (const h of HOUSES) { const t = ST.team[teamKey(q, h)]; if (t) teams[q.id][h] = { c: t.c, done: !!t.done }; } }
  return {
    version: VERSION, subjects: subjects(), quests: Object.values(QDB.list).map(qView), conds: condList(), items: itemList(), houses: HOUSES.map((h) => ({ id: h, th: HOUSE_TH[h] })),
    rnd: { solo: { ...settings.rnd.solo, cur: ST.rnd.solo.cur, at: settings.dailyAt }, team: { ...settings.rnd.team, cur: ST.rnd.team.cur, at: settings.weeklyAt, day: settings.weeklyDay } },
    pend: ST.pend.map((p) => ({ ...p, sub: subOf(p.key), sid: sidByKey[p.key] || 0, q: (QDB.list[p.qid] || {}).name || "?", rw: rwText((QDB.list[p.qid] || {}).rw) })),
    log: rows.slice(0, 300).map((l) => ({ ...l, sub: subOf(l.key), sid: sidByKey[l.key] || 0 })), logTotal: LOG.length, teams,
    caps: settings.caps, hpOk: !!housesPts(), money: { sickle: (bag() && bag().currency && bag().currency()) || "ซิกเกิ้ล", galleon: (bag() && bag().galleonName && bag().galleonName()) || "เกลเลียน" },
  };
}
const QUEST_ACTS = {
  save(actor, p) {
    const id = String(p.id || "");
    const old = id && QDB.list[id];
    if (id && !old) return err("ไม่พบภารกิจนี้ (อาจถูกลบไปแล้ว)");
    const q = cleanQuest(p, old);
    if (!old) { q.id = `q${QDB.seq++}`; q.by = ""; q.at = Date.now(); }
    if (q.cond.type === "place" && !q.cond.place) return err("ภารกิจไปถึงสถานที่ ต้องตั้งจุดก่อน (กด 📍 ใช้จุดที่ฉันยืน)");
    if (q.cond.type === "give" && !q.cond.v) return err("ภารกิจส่งไอเทม ต้องเลือกไอเทม");
    QDB.list[q.id] = q;
    save("quests");
    alog("quest", actor, null, { msg: `${old ? "แก้" : "สร้าง"}ภารกิจ ${q.name}` });
    for (const pl of onlinePlayers()) pushBook(pl);
    refresh(PG_QUEST); refresh(PG_TEACH);
    try { admin().pageEvent(actor, PG_QUEST, "saved", { id: q.id }); } catch { /* ไม่เป็นไร */ }
    return `บันทึกภารกิจ "${q.name}" แล้ว`;
  },
  del(actor, p) {
    const q = QDB.list[String(p.id || "")];
    if (!q) return err("ไม่พบภารกิจนี้");
    delete QDB.list[q.id];
    for (const [k, ids] of Object.entries(QDB.lessons)) { QDB.lessons[k] = ids.filter((x) => x !== q.id); if (!QDB.lessons[k].length) delete QDB.lessons[k]; }
    for (const k of ["solo", "team"]) ST.rnd[k].cur = ST.rnd[k].cur.filter((x) => x !== q.id);
    ST.pend = ST.pend.filter((x) => x.qid !== q.id);
    save("quests"); save("state");
    alog("quest", actor, null, { msg: `ลบภารกิจ ${q.name}` });
    for (const pl of onlinePlayers()) pushBook(pl);
    refresh(PG_TEACH);
    return `ลบภารกิจ "${q.name}" แล้ว`;
  },
  pool(actor, p) {
    const q = QDB.list[String(p.id || "")];
    if (!q) return err("ไม่พบภารกิจนี้");
    q.pool = !!p.on; save("quests");
    return null;
  },
  rnd(actor, p) {
    const k = p.k === "team" ? "team" : "solo";
    const r = settings.rnd[k];
    if (p.n !== undefined) r.n = clampInt(p.n, 0, k === "team" ? 10 : 20, r.n);
    if (p.same !== undefined && k === "solo") r.same = !!p.same;
    if (p.norep !== undefined) r.norep = !!p.norep;
    if (p.at !== undefined && timeOk(p.at)) { if (k === "solo") settings.dailyAt = p.at; else settings.weeklyAt = p.at; }
    if (p.day !== undefined && k === "team") settings.weeklyDay = clampInt(p.day, 0, 6, settings.weeklyDay);
    save("settings");
    return null;
  },
  reroll(actor, p) {
    const k = p.k === "team" ? "team" : "solo";
    roll(k, true);
    if (k === "solo") for (const r of Object.values(PL)) if (r.pick) delete r.pick;
    save("players");
    alog("quest", actor, null, { msg: `สุ่มภารกิจ${k === "team" ? "ร่วมของบ้าน" : "เดี่ยว"}ใหม่` });
    for (const pl of onlinePlayers()) pushBook(pl);
    return "🎲 สุ่มใหม่แล้ว";
  },
  approve(actor, p) {
    const i = ST.pend.findIndex((x) => x.id === p.id);
    if (i < 0) return err("รายการนี้ถูกจัดการไปแล้ว");
    const x = ST.pend.splice(i, 1)[0];
    save("state");
    const q = QDB.list[x.qid], rec = PL[x.key];
    if (!q || !rec) return err("ไม่พบภารกิจหรือตัวละครนี้แล้ว");
    const pl = playerByKey(x.key);
    if (q.kind === "team") {
      const t = teamRec(q, x.h);
      if (t.done) return "ภารกิจร่วมนี้สำเร็จไปแล้ว";
      t.c = Math.min(goalOf(q), t.c + 1); t.helpers[x.key] = (t.helpers[x.key] || 0) + 1;
      if (t.c >= goalOf(q)) finishTeam(x.h, q, t);
      save("state");
    } else {
      const s = soloRec(rec, q);
      if (s.done) return "ภารกิจนี้สำเร็จไปแล้ว";
      finishSolo(pl, rec, q, nameOf(actor));
    }
    if (pl) pushBook(pl);
    return `✓ ${rec.name}: ${q.name}`;
  },
  reject(actor, p) {
    const i = ST.pend.findIndex((x) => x.id === p.id);
    if (i < 0) return err("รายการนี้ถูกจัดการไปแล้ว");
    const x = ST.pend.splice(i, 1)[0];
    save("state");
    const q = QDB.list[x.qid];
    addLog({ key: x.key, name: x.name, h: x.h, q: q ? q.name : "?", kind: x.kind, st: "fail", rw: "-", by: nameOf(actor) });
    const pl = playerByKey(x.key);
    if (pl) { toast(pl, `✕ ภารกิจ ${q ? q.name : ""} ยังไม่ผ่าน ลองใหม่อีกครั้ง`, false); pushBook(pl); }
    return "บันทึกว่าไม่สำเร็จแล้ว";
  },
  /** จุดที่แอดมินยืนอยู่ (ไว้ตั้งภารกิจไปถึงสถานที่) */
  here(actor) {
    const pos = posOf(actor);
    if (!pos) return err("หาตำแหน่งของคุณไม่ได้");
    try { admin().pageEvent(actor, PG_QUEST, "pos", pos); } catch { /* ไม่เป็นไร */ }
    return null;
  },
};

// ---- 👩‍🏫 การเรียน (อาจารย์) ----
const isAdm = (p) => can(p, "admin");
const isTeacher = (p) => can(p, "teacher") || isAdm(p);
/** วิชาที่คนนี้จัดการได้ (as = แอดมินดูแทน: "*" = ทุกวิชา, "c123" = อาจารย์คนนั้น) */
function scopeOf(actor, as) {
  const k = keyOf(actor);
  if (isAdm(actor) && as) {
    if (as === "*") return { subs: subjects(), as: "*", label: "ทุกวิชา", by: `${nameOf(actor)} (แอดมิน)` };
    const t = settings.teachers[as];
    if (t) return { subs: t.subjects.filter((s) => subjects().includes(s)), as, label: t.name, by: `${nameOf(actor)} (แทน ${t.name})` };
  }
  const t = k && settings.teachers[k];
  if (t) return { subs: t.subjects.filter((s) => subjects().includes(s)), as: "", label: t.name, by: nameOf(actor) };
  if (isAdm(actor)) return { subs: subjects(), as: "*", label: "ทุกวิชา", by: `${nameOf(actor)} (แอดมิน)` };
  return { subs: [], as: "", label: nameOf(actor), by: nameOf(actor) };
}
function maxStamp(sub) { let m = 0; for (const r of Object.values(PL)) m = Math.max(m, Number(r.stamps && r.stamps[sub]) || 0); return m; }
function stuStatus(r, sub, ch, registered) {
  const n = Number(r.stamps[sub]) || 0;
  if (!r.house) return "nohouse";
  if (registered === false) return "noreg";
  if (n >= ch) return "got";
  if (n < ch - 1) return "prev";
  if (pendingOf(r, sub).length >= settings.limit) return "full";
  return "ok";
}
function regOf(key, player, sub) {
  if (!hasSrc("subjectsOf") && !linkSchool()) return false;
  if (!player) { const r = PL[key]; return r && Array.isArray(r.reg) ? r.reg.includes(sub) : null; }
  const list = subjectsOf(player);
  const r = PL[key]; if (r) r.reg = list;
  return list.includes(sub);
}
function teachState(player, o) {
  if (!isTeacher(player)) return null;
  const S = scopeOf(player, o.as);
  const sub = S.subs.includes(o.sub) ? o.sub : S.subs[0] || "";
  const tot = sub ? nCh(sub) : 1;
  const ch = clampInt(o.ch, 1, tot, 1);
  const on = onlineByKey();
  const me = posOf(player);
  const q = String(o.q || "").trim().toLowerCase().replace(/^#/, "");
  const lids = sub ? lessonIds(sub, ch) : [];
  const near = (p) => { const x = p && posOf(p); return !!(x && me && x.world === me.world && Math.hypot(x.x - me.x, x.y - me.y, x.z - me.z) <= settings.classRadius * 100); };
  const list = [];
  if (sub) for (const [k, r] of Object.entries(PL)) {
    if (!r || !r.house) continue;
    const p = on[k] || null, sid = p ? sidOf(p) : 0;
    if (q) { if (!(/^\d+$/.test(q) ? String(sid) === q : `${r.name || ""} ${subOf(p || k)}`.toLowerCase().includes(q))) continue; }
    else if (!o.all && !near(p)) continue;
    const reg = regOf(k, p, sub);
    const st = stuStatus(r, sub, ch, reg);
    const qs = lids.map((id) => { const x = r.lq[lqKey(sub, ch, id)]; const qq = QDB.list[id]; return { id, done: !!(x && x.done), c: x ? x.c : 0, g: goalOf(qq), manual: qq.cond.type === "manual" }; });
    list.push({ key: k, name: r.name, sub: subOf(p || k), house: r.house, sid, online: !!p, near: near(p), stamps: Number(r.stamps[sub]) || 0, pend: pendingOf(r, sub), st, qs });
    if (list.length >= 200) break;
  }
  list.sort((a, b) => (b.online - a.online) || String(a.name).localeCompare(String(b.name)));
  return {
    version: VERSION, admin: isAdm(player), as: S.as, label: S.label, me: nameOf(player), subs: S.subs, sub, ch, chapters: tot, minCh: Math.max(1, sub ? maxStamp(sub) : 1), limit: settings.limit,
    teachers: isAdm(player) ? Object.entries(settings.teachers).map(([k, t]) => ({ key: k, name: t.name, subjects: t.subjects })) : [],
    lessons: lids.map((id) => qView(QDB.list[id])), lib: Object.values(QDB.list).filter((x) => x.kind === "solo").map((x) => ({ id: x.id, name: x.name, ctext: condText(x), by: x.by || "", lesson: !!x.lesson })),
    conds: condList(), items: itemList(), caps: settings.caps, list, all: !!o.all, q: o.q || "", classRadius: settings.classRadius,
    hist: ST.hist.filter((h) => S.as === "*" || S.subs.includes(h.sub)).slice(-5).reverse().map((h) => ({ id: h.id, t: h.t, sub: h.sub, ch: h.ch, n: h.keys.length, by: h.by })),
    money: { sickle: (bag() && bag().currency && bag().currency()) || "ซิกเกิ้ล", galleon: (bag() && bag().galleonName && bag().galleonName()) || "เกลเลียน" },
  };
}
function teachGuard(actor, p) {
  if (!isTeacher(actor)) return { e: err("คุณไม่มีสิทธิ์หน้าอาจารย์") };
  const S = scopeOf(actor, p.as);
  const sub = String(p.sub || "");
  if (!S.subs.includes(sub)) return { e: err("คุณไม่ได้สอนวิชานี้") };
  return { S, sub };
}
/** ประทับตรา 1 คน (หน้าอาจารย์ และคาบฝึก) · quiet = ไม่ขึ้นข้อความ (การ์ดฝึกบอกแล้ว) */
function stampOne(k, r, pl, sub, ch, by, quiet) {
  const ids = lessonIds(sub, ch);
  r.stamps[sub] = ch;
  for (const id of ids) lessonRec(r, sub, ch, id);
  addLog({ key: k, name: r.name, h: r.house, q: `ตราประทับ ${sub} บทที่ ${ch}`, kind: "stamp", st: "done", rw: ids.length ? "รอทำภารกิจบทนี้" : "+1 หน่วยกิต", by });
  if (!pl) return;
  if (!quiet || ids.length) toast(pl, `🖋 ได้ตราประทับ ${sub} บทที่ ${ch}${ids.length ? " · มีภารกิจบทเรียนในสมุด" : ""}`);
  onEvent(pl, "stamp", { id: sub, name: sub }); pushBook(pl);
}
const TEACH_ACTS = {
  chapters(actor, p) {
    const g = teachGuard(actor, p); if (g.e) return g.e;
    const want = clampInt(p.n, 1, MAX_CH, DEF_CH), mn = maxStamp(g.sub);
    if (want < mn) return err(`ลดต่ำกว่า ${mn} บทไม่ได้ เพราะมีนักเรียนได้ตราถึงบท ${mn} แล้ว`);
    settings.chapters[g.sub] = want; save("settings");
    alog("bookTeach", actor, null, { msg: `${g.sub}: ตั้งเป็น ${want} บท`, by: g.S.by });
    for (const pl of onlinePlayers()) pushBook(pl);
    return `${g.sub} มี ${want} บทแล้ว`;
  },
  lessonAdd(actor, p) {
    const g = teachGuard(actor, p); if (g.e) return g.e;
    const ch = clampInt(p.ch, 1, nCh(g.sub), 1), k = `${g.sub}|${ch}`;
    const cur = QDB.lessons[k] || [];
    if (cur.length >= 10) return err("บทนี้มีภารกิจครบ 10 ภารกิจแล้ว");
    let q;
    if (p.lib) {
      q = QDB.list[String(p.lib)];
      if (!q || q.kind !== "solo") return err("ไม่พบภารกิจนี้ในคลัง");
      if (cur.includes(q.id)) return err("บทนี้มีภารกิจนี้แล้ว");
    } else {
      const d = p.quest || {};
      q = cleanQuest({ ...d, kind: "solo", house: "", year: 1, time: "always", pool: false, repeat: false, lesson: true }, null, isAdm(actor) ? null : settings.caps);
      if (q.cond.type === "place" && !q.cond.place) return err("ภารกิจไปถึงสถานที่ ต้องตั้งจุดก่อน (กด 📍 ใช้จุดที่ฉันยืน)");
      if (q.cond.type === "give" && !q.cond.v) return err("ภารกิจส่งไอเทม ต้องเลือกไอเทม");
      q.id = `q${QDB.seq++}`; q.by = g.S.as === "*" ? nameOf(actor) : g.S.label; q.at = Date.now();
      QDB.list[q.id] = q;
    }
    QDB.lessons[k] = cur.concat(q.id);
    save("quests");
    alog("bookTeach", actor, null, { msg: `${g.sub} บท ${ch}: มอบภารกิจ ${q.name}`, by: g.S.by });
    for (const pl of onlinePlayers()) pushBook(pl);
    refresh(PG_QUEST);
    return `มอบภารกิจ "${q.name}" ให้ ${g.sub} บท ${ch} แล้ว`;
  },
  lessonDel(actor, p) {
    const g = teachGuard(actor, p); if (g.e) return g.e;
    const ch = clampInt(p.ch, 1, MAX_CH, 1), k = `${g.sub}|${ch}`;
    const cur = QDB.lessons[k] || [];
    if (!cur.includes(p.id)) return err("ไม่พบภารกิจนี้ในบทนี้");
    QDB.lessons[k] = cur.filter((x) => x !== p.id);
    if (!QDB.lessons[k].length) delete QDB.lessons[k];
    save("quests");
    alog("bookTeach", actor, null, { msg: `${g.sub} บท ${ch}: เอาภารกิจ ${(QDB.list[p.id] || {}).name || p.id} ออก`, by: g.S.by });
    for (const pl of onlinePlayers()) pushBook(pl);
    return "เอาภารกิจออกจากบทนี้แล้ว (ยังอยู่ในคลัง)";
  },
  stamp(actor, p) {
    const g = teachGuard(actor, p); if (g.e) return g.e;
    const ch = clampInt(p.ch, 1, nCh(g.sub), 1);
    const keys = [...new Set((Array.isArray(p.keys) ? p.keys : []).map(String))].slice(0, 200).filter((k) => ownProp(PL, k));
    if (!keys.length) return err("ยังไม่ได้เลือกนักเรียน");
    const on = onlineByKey(), done = [], skip = [];
    for (const k of keys) {
      const r = PL[k], pl = on[k] || null;
      const st = stuStatus(r, g.sub, ch, regOf(k, pl, g.sub));
      if (st !== "ok") { skip.push(r.name); continue; }
      stampOne(k, r, pl, g.sub, ch, g.S.by);
      done.push(k);
    }
    if (!done.length) return err(`ประทับไม่ได้: ${skip.slice(0, 5).join(", ")}${skip.length > 5 ? " …" : ""}`);
    ST.hist.push({ id: `h${ST.seq++}`, t: Date.now(), sub: g.sub, ch, keys: done, by: g.S.by });
    if (ST.hist.length > 50) ST.hist.splice(0, ST.hist.length - 50);
    save("players"); save("state");
    alog("bookTeach", actor, null, { msg: `ประทับตรา ${g.sub} บท ${ch} ให้ ${done.length} คน`, by: g.S.by });
    return `🖋 ประทับตรา ${g.sub} บทที่ ${ch} ให้ ${done.length} คนแล้ว${skip.length ? ` (ข้าม ${skip.length} คน)` : ""}`;
  },
  undo(actor, p) {
    const i = ST.hist.findIndex((h) => h.id === p.id);
    if (i < 0) return err("ไม่พบรายการนี้ (ยกเลิกไปแล้ว?)");
    const h = ST.hist[i];
    const g = teachGuard(actor, { ...p, sub: h.sub }); if (g.e) return g.e;
    let n = 0;
    for (const k of h.keys) {
      const r = PL[k];
      if (!r || Number(r.stamps[h.sub]) !== h.ch) continue;
      if (h.ch - 1 > 0) r.stamps[h.sub] = h.ch - 1; else delete r.stamps[h.sub];
      for (const lk of Object.keys(r.lq)) if (lk.startsWith(`${h.sub}|${h.ch}|`)) delete r.lq[lk];
      n++;
      const pl = playerByKey(k); if (pl) pushBook(pl);
    }
    const tag = `ตราประทับ ${h.sub} บทที่ ${h.ch}`;
    for (let j = LOG.length - 1; j >= 0; j--) if (LOG[j].q === tag && h.keys.includes(LOG[j].key) && LOG[j].t >= h.t - 1000) LOG.splice(j, 1);
    ST.hist.splice(i, 1);
    save("players"); save("state"); save("log");
    alog("bookTeach", actor, null, { msg: `ยกเลิกตรา ${h.sub} บท ${h.ch} (${n} คน)`, by: g.S.by });
    return `↺ ยกเลิกตรา ${h.sub} บทที่ ${h.ch} ของ ${n} คนแล้ว (รางวัลที่ได้ไปแล้วไม่ถูกดึงคืน)`;
  },
  pass(actor, p) {
    const g = teachGuard(actor, p); if (g.e) return g.e;
    const ch = clampInt(p.ch, 1, MAX_CH, 1), r = ownProp(PL, String(p.key)) ? PL[p.key] : null;
    if (!r) return err("ไม่พบนักเรียนคนนี้");
    if ((Number(r.stamps[g.sub]) || 0) < ch) return err("นักเรียนยังไม่ได้ตราบทนี้");
    const q = QDB.list[p.id];
    if (!q || !lessonIds(g.sub, ch).includes(q.id)) return err("ไม่พบภารกิจนี้ในบทนี้");
    const pl = playerByKey(p.key);
    if (!finishLesson(pl, p.key, r, { sub: g.sub, ch, q }, g.S.by)) return "ภารกิจนี้ผ่านแล้ว";
    if (pl) pushBook(pl);
    return `✓ ${r.name}: ${q.name}`;
  },
  here(actor) {
    const pos = posOf(actor);
    if (!pos) return err("หาตำแหน่งของคุณไม่ได้");
    try { admin().pageEvent(actor, PG_TEACH, "pos", pos); } catch { /* ไม่เป็นไร */ }
    return null;
  },
};

// ---------------------------------------------------------------------
// v1.3.0 🎓 ห้องเรียน: อาจารย์เปิดคาบฝึกคาถา / Talent (มินิเกมและการปลดคาถาอยู่ใน Portkey_Skills 1.18.0+)
// - นักเรียนที่ลงวิชานี้และอยู่ในห้อง ได้การ์ดชวนพร้อมกัน · ผ่าน = คาถา + ตราบทนี้ + แต้มบ้าน ทันที
// - ประวัติคาบเก็บใน classes.json · สอบซ่อม = กดชื่อคนที่ขาด / ไม่ผ่านในประวัติ
// ---------------------------------------------------------------------
const CL = store("classes", { seq: 1, list: [] });
if (!Array.isArray(CL.list)) CL.list = [];
CL.seq = Math.max(1, Number(CL.seq) || 1);
const CLS_KEEP = 300, CLS_ITEMS = 6, CLS_MAX_MS = 2 * 3600000, CLS_AWAY_MS = 5 * 60000, NEXT_MS = 6000;
for (const c of CL.list) if (c.open) { c.open = false; c.end = c.end || Date.now(); for (const x of Object.values(c.stu)) if (!["pass", "absent"].includes(x.st)) x.st = "fail"; }   // เซิร์ฟปิดกลางคาบ = ถือว่าจบคาบ
const live = new Map();        // teacher key -> คาบที่เปิดอยู่ (สอบซ่อมอยู่ในนี้ด้วย แต่ไม่ลงเป็นคาบใหม่)
const clsSel = new Map();      // player.id ของอาจารย์ -> สิ่งที่เลือกค้างไว้ในหน้า
const POTION_T = ["wiggenweld_1", "wiggenweld_2", "edurus_potency", "invisibility_potency", "maxima_potency", "thunderbrew_potency", "focus_potency"];
const PLANT_T = ["fertiliser", "headache", "noxious"];
const S_SPELL = "คาถา", S_POTION = "ปรุงยา", S_HERB = "สมุนไพรศาสตร์", S_DADA = "การป้องกันตัวจากศาสตร์มืด";
function skillsApi() { const s = getApi("Portkey_Skills"); return s && typeof s.lessonOpen === "function" ? s : null; }
const itemId = (x) => `${x.kind}:${x.key}`;
const defSubject = (x) => (x.dark ? S_DADA : x.kind === "talent" && POTION_T.includes(x.key) ? S_POTION : x.kind === "talent" && PLANT_T.includes(x.key) ? S_HERB : S_SPELL);
const subjectOf = (x) => settings.cls.map[itemId(x)] || defSubject(x);
function clsItems() { const s = skillsApi(); try { return s ? s.lessonList() : []; } catch { return []; } }
/** ของที่วิชานี้สอนได้ · วิชาที่ตั้งไว้ไม่มีในโรงเรียน = ทุกวิชาสอนได้ (กันไม่มีใครสอนได้) */
function itemsOfSubject(sub) { const all = subjects(); return clsItems().filter((x) => (!x.dark || settings.cls.dark) && (subjectOf(x) === sub || !all.includes(subjectOf(x)))); }
function nearTo(a, b) { const x = a && posOf(a), y = b && posOf(b); return !!(x && y && x.world === y.world && Math.hypot(x.x - y.x, x.y - y.y, x.z - y.z) <= settings.classRadius * 100); }
const liveOf = (key) => { for (const c of live.values()) if (c.stu[key] && c.stu[key].st !== "absent") return c; return null; };
const itemsText = (c) => c.items.map((i) => i.en).join(", ");
const clsSave = () => save("classes");

// อัปเดตหน้าห้องเรียนของอาจารย์ (รวมหลายครั้งติดกันเป็นครั้งเดียว)
const clsTimers = new Map();
function clsPush(player) {
  if (!player || !openBooks.has(player.id) || !clsSel.has(player.id) || clsTimers.has(player.id)) return;
  clsTimers.set(player.id, setTimeout(() => { clsTimers.delete(player.id); if (openBooks.has(player.id) && isTeacher(player)) send(player, "pkbook:cls", clsState(player)); }, 200));
}
const clsPushOf = (c) => clsPush(playerByKey(c.tk));

/** นักเรียนคนนี้เข้าคาบได้ไหม: null = ได้ */
function clsWhy(teacher, p, key, sub, items) {
  if (!p) return "ออฟไลน์";
  if (regOf(key, p, sub) !== true) return "ยังไม่ได้ลงวิชานี้";
  if (!nearTo(teacher, p)) return "ไม่อยู่ในห้อง";
  if (liveOf(key)) return "อยู่ในคาบอื่น";
  if (duel.busy(p)) return "กำลังดวลอยู่";
  const s = skillsApi(); if (!s) return "ระบบสกิลไม่พร้อม";
  let why = null;
  for (const it of items) { const w = s.lessonBlock(p, it.kind, it.key); if (!w) return null; why = why || w; }
  return why;
}
const mkStu = (name, house) => ({ name, house: house || "", st: "wait", tries: 0, done: [], stamped: false, hp: 0 });

function clsInvite(c, key, state) {
  const p = playerByKey(key), s = skillsApi(), x = c.stu[key];
  if (!p || !s || !x || !live.has(c.tk) || live.get(c.tk) !== c) return false;
  const it = c.items.find((i) => !x.done.includes(itemId(i)) && !s.lessonBlock(p, i.kind, i.key));
  if (!it) { x.st = x.done.length ? "pass" : "fail"; clsSaved(c, key); return false; }
  const n = c.items.length > 1 ? ` (${c.items.indexOf(it) + 1}/${c.items.length})` : "";
  const e = s.lessonOpen(p, { kind: it.kind, key: it.key, state, sub: `${c.mk ? "สอบซ่อม" : "อาจารย์เปิดฝึก" + (it.kind === "talent" ? " Talent" : "คาถา")} · วิชา${c.sub} บทที่ ${c.ch}${n}` }, (ev, d) => clsEvent(c, key, it, ev, d));
  if (e) { x.st = "err"; x.err = e; return false; }
  return true;
}
/** สอบซ่อม: ผลกลับไปลงในคาบเดิม */
function clsSaved(c, key) {
  if (c.mk) {
    const o = CL.list.find((h) => h.id === c.mk), x = c.stu[key];
    if (o && x) { const y = o.stu[key] || (o.stu[key] = mkStu(x.name, x.house)); for (const id of x.done) if (!y.done.includes(id)) y.done.push(id); y.stamped = y.stamped || x.stamped; y.hp = Math.max(Number(y.hp) || 0, x.hp0 + x.hp); if (y.done.length >= o.items.length) y.st = "pass"; if (x.done.length) y.mk = Date.now(); }
  }
  clsSave(); clsPushOf(c);
}
function clsEvent(c, key, it, ev, d) {
  const x = c.stu[key];
  if (!x || live.get(c.tk) !== c) return null;
  if (ev === "start") { x.st = "run"; x.tries++; }
  else if (ev === "later") x.st = "later";
  else if (ev === "fail") x.st = "fail";
  else if (ev === "err") { x.st = "err"; x.err = String((d && d.reason) || "").slice(0, 80); }
  else if (ev === "left") x.st = "left";
  else if (ev === "pass") {
    const id = itemId(it), out = [];
    if (!x.done.includes(id)) x.done.push(id);
    const p = playerByKey(key), rec = p ? recOf(p) : PL[key];
    if (rec) {
      const s = skillsApi();
      // แต้มบ้านให้ครั้งแรกที่ผ่านคาถานี้เท่านั้น (คนที่มีคาถาอยู่ก่อนแล้วฝึกทบทวน = ไม่ได้)
      const first = !rec.cls[id] && (d.gained || (s && s.lessonAlways(it.kind, it.key)));
      if (!x.stamped && stuStatus(rec, c.sub, c.ch, regOf(key, p, c.sub)) === "ok") { stampOne(key, rec, p, c.sub, c.ch, c.by, true); clsHist(c, key); x.stamped = true; out.push(`ประทับตราวิชา${c.sub} บทที่ ${c.ch} แล้ว`); }
      if (first) {
        rec.cls[id] = Date.now();
        if (settings.cls.hp > 0 && rec.house && awardHouse(rec.house, settings.cls.hp, `class:${key}:${id}`, `ฝึกผ่าน ${it.en}`)) { rec.pts += settings.cls.hp; x.hp += settings.cls.hp; out.push(`+${settings.cls.hp} แต้มบ้าน`); }
      }
      save("players"); if (p) pushBook(p);
    }
    const s = skillsApi(), left = c.items.some((i) => !x.done.includes(itemId(i)) && s && p && !s.lessonBlock(p, i.kind, i.key));
    x.st = left ? "next" : "pass";
    clsSaved(c, key);
    if (left) setTimeout(() => { if (live.get(c.tk) === c && x.st === "next") { x.st = "wait"; clsInvite(c, key); clsPushOf(c); } }, NEXT_MS);
    else if (c.mk) setTimeout(() => { if (live.get(c.tk) === c && Object.values(c.stu).every((y) => y.st === "pass")) clsEnd(c); }, NEXT_MS);
    return { t: out.join(" · ") || (d.gained ? "" : "มีอยู่แล้ว ฝึกทบทวนผ่าน") };
  }
  if (!c.mk) clsSave();
  clsPushOf(c);
  return null;
}
// ตราที่ได้ในคาบรวมเป็นรายการเดียวในหน้า "การเรียน (อาจารย์)" (ยกเลิกได้เหมือนประทับมือ)
function clsHist(c, key) {
  let h = c.hist && ST.hist.find((x) => x.id === c.hist);
  if (!h) { h = { id: `h${ST.seq++}`, t: Date.now(), sub: c.sub, ch: c.ch, keys: [], by: c.by }; c.hist = h.id; ST.hist.push(h); if (ST.hist.length > 50) ST.hist.splice(0, ST.hist.length - 50); }
  h.keys.push(key); save("state"); refresh(PG_TEACH);
}
function clsEnd(c, msg) {
  if (live.get(c.tk) !== c) return;
  live.delete(c.tk);
  const s = skillsApi();
  for (const [k, x] of Object.entries(c.stu)) { const p = playerByKey(k); if (p && s && !["pass", "absent"].includes(x.st)) s.lessonClose(p, msg || "🎓 จบคาบแล้ว"); }
  if (!c.mk) { c.open = false; c.end = Date.now(); for (const x of Object.values(c.stu)) if (!["pass", "absent"].includes(x.st)) x.st = "fail"; }
  clsSave(); clsPushOf(c);
}
/** นักเรียนออกแล้วกลับเข้ามา: คาบยังเปิดอยู่ = ได้การ์ดคืน */
function clsBack(player) {
  const key = keyOf(player), c = key && liveOf(key), x = c && c.stu[key];
  if (!x || !["left", "wait", "next", "run", "later", "fail"].includes(x.st)) return;
  x.st = "wait"; clsInvite(c, key, "later"); clsPushOf(c);
}
function clsTick() {
  const now = Date.now(), dc = duelCls;
  if (dc) {
    const T = playerByKey(dc.tk); if (T) { dc.away = 0; duelJoin(T, dc); } else if (!dc.away) dc.away = now;
    if (now - dc.t > CLS_MAX_MS || (dc.away && now - dc.away > CLS_AWAY_MS)) duelEnd();
  }
  for (const c of [...live.values()]) {
    if (playerByKey(c.tk)) c.away = 0; else if (!c.away) c.away = now;
    if (now - c.t > CLS_MAX_MS || (c.away && now - c.away > CLS_AWAY_MS)) clsEnd(c);
  }
}

const HOLD = { wait: "ยังไม่กดเข้าฝึก", later: "ไว้ก่อน", run: "กำลังฝึก", next: "กำลังไปคาถาถัดไป", pass: "ผ่าน", fail: "ยังไม่ผ่าน", left: "หลุดจากเกม", err: "เปิดมินิเกมไม่ได้", absent: "ไม่ได้เข้าเรียน" };
function stuView(c, k, x) {
  const n = c.items.length, d = x.done.length;
  let txt = HOLD[x.st] || x.st;
  if (x.st === "run") txt += ` · ครั้งที่ ${x.tries}`;
  if (x.st === "err" && x.err) txt += ` (${x.err})`;
  if (n > 1 && x.st !== "absent") txt += ` ${d}/${n}`;
  if (x.stamped) txt += " · ได้ตรา";
  if (x.mk) txt += " · สอบซ่อม";
  if (c.duel) txt = x.st === "absent" ? HOLD.absent : x.w + x.l ? `ชนะ ${x.w} แพ้ ${x.l}${x.stamped ? " · ได้ตรา" : ""}` : "มาเรียน ยังไม่ได้ดวล";
  return { key: k, name: x.name, house: x.house, st: x.st, txt };
}
const clsView = (c) => ({ id: c.id || "", t: c.t, end: c.end || 0, sub: c.sub, ch: c.ch, by: c.by, mk: !!c.mk, open: live.get(c.tk) === c, items: c.items, stu: Object.entries(c.stu).map(([k, x]) => stuView(c, k, x)) });
const clsPassed = (c) => Object.values(c.stu).filter((x) => x.st === "pass").length;
const mayView = (player, h) => isAdm(player) || h.tk === keyOf(player);

function clsState(player) {
  const o = clsSel.get(player.id) || {}, S = scopeOf(player, o.as), sk = skillsApi();
  const sub = S.subs.includes(o.sub) ? o.sub : S.subs[0] || "";
  const tot = sub ? nCh(sub) : 1, ch = clampInt(o.ch, 1, tot, 1), k = keyOf(player);
  const items = sub ? itemsOfSubject(sub) : [];
  const sel = (Array.isArray(o.items) ? o.items : []).filter((id) => items.some((x) => itemId(x) === id)).slice(0, CLS_ITEMS);
  const pick = items.filter((x) => sel.includes(itemId(x)));
  const c = k && live.get(k), dc = duelCls, on = onlineByKey(), list = [], out = [];
  if (sub && sk) {
    const useSub = c ? c.sub : sub, useItems = c ? c.items : pick;
    for (const [key, p] of Object.entries(on)) {
      if (key === k || (c && c.stu[key] && c.stu[key].st !== "absent")) continue;
      const reg = regOf(key, p, useSub), near = nearTo(player, p);
      if (!near && !reg) continue;
      const why = clsWhy(player, p, key, useSub, useItems);
      const own = useItems.length > 0 && useItems.every((x) => sk.lessonOwns(p, x.kind, x.key));
      (near ? list : out).push({ key, name: nameOf(p), ok: !why && useItems.length > 0, txt: why || (own ? "มีแล้ว ฝึกทบทวนได้" : "พร้อม") });
    }
    for (const [key, r] of Object.entries(PL)) if (!on[key] && key !== k && Array.isArray(r.reg) && r.reg.includes(useSub) && out.length < 40) out.push({ key, name: r.name, ok: false, txt: "ออฟไลน์" });
  }
  list.sort((a, b) => (b.ok - a.ok) || (a.txt === "ยังไม่ได้ลงวิชานี้") - (b.txt === "ยังไม่ได้ลงวิชานี้") || String(a.name).localeCompare(String(b.name)));
  const rows = CL.list.filter((h) => !h.open && mayView(player, h));
  const h = o.hist ? rows.find((x) => x.id === o.hist) : null;
  return {
    ready: !!sk, subs: S.subs, sub, ch, chapters: tot, max: CLS_ITEMS, hp: settings.cls.hp, items: items.map((x) => ({ id: itemId(x), kind: x.kind, en: x.en, th: x.th, img: x.img, y1: x.y1, lv: x.lv || 0 })), sel,
    duel: sub === S_DADA || dc ? { live: dc && dc.tk === k ? duelView(player, dc) : null, busy: !!dc && dc.tk !== k, why: duel.why() } : null,
    list: list.slice(0, 60), out: out.slice(0, 40), live: c ? clsView(c) : null,
    hist: rows.slice(-40).reverse().map((x) => ({ id: x.id, t: x.t, sub: x.sub, ch: x.ch, by: x.by, items: itemsText(x), n: clsPassed(x), all: Object.keys(x.stu).length })),
    rec: h ? { ...clsView(h), stu: Object.entries(h.stu).map(([key, x]) => ({ ...stuView(h, key, x), can: !h.duel && x.st !== "pass" && !c && !!on[key] && nearTo(player, on[key]) && !liveOf(key) })) } : null,
  };
}
// ---------------------------------------------------------------------
// v1.4.0 ⚔️ คาบดวลเวท (วิชาป้องกันตัวจากศาสตร์มืด) · ตัวคุมคู่ดวลอยู่ใน server/duel.js
// - เวทีมีอันเดียวทั้งเซิร์ฟ = เปิดได้ทีละคาบ ดวลทีละคู่ · จบคาบเวทีเก็บลงเอง
// ---------------------------------------------------------------------
let duelCls = null;      // คาบดวลที่เปิดอยู่ (รายการเดียวกับใน classes.json)
let duelAt = null;       // จุดที่อาจารย์ยืนตอนเปิดคาบ (ไว้เล่นเสียงเก็บเวทีตอนอาจารย์หลุด)
let duelM = null;        // คู่ที่กำลังดวลในคาบ { a, b, m }
const DUEL_ITEM = { kind: "duel", key: "duel", en: "คาบดวลเวท" };
const mkDuelStu = (r, st) => ({ ...mkStu(r.name, r.house), st, w: 0, l: 0 });
/** นักเรียนที่ลงวิชานี้และอยู่ในห้องตอนนี้ */
function duelRoom(player, c) {
  const out = [];
  for (const [key, p] of Object.entries(onlineByKey())) if (key !== c.tk && nearTo(player, p) && regOf(key, p, c.sub) === true) out.push([key, p]);
  return out;
}
function duelJoin(player, c) {
  let n = 0;
  for (const [key, p] of duelRoom(player, c)) if (!c.stu[key] || c.stu[key].st === "absent") { c.stu[key] = mkDuelStu(recOf(p), "fail"); n++; }
  if (n) clsSave();
}
const DUEL_PH = { ask: "รอทั้งคู่กด F", count: "กำลังนับถอยหลัง", fight: "กำลังดวล", rest: "พักระหว่างยก", link: "ลำแสงชนกัน" };
function duelView(player, c) {
  duelJoin(player, c);
  const here = new Set(duelRoom(player, c).map(([k]) => k)), D = duelM;
  return {
    size: c.size, sub: c.sub, ch: c.ch, t: c.t, table: duel.table() !== "game", win: settings.cls.win, lose: settings.cls.lose,
    m: D ? { a: c.stu[D.a].name, b: c.stu[D.b].name, sa: D.m ? D.m.score[0] : 0, sb: D.m ? D.m.score[1] : 0, round: D.m ? D.m.round : 0, txt: DUEL_PH[D.m ? D.m.phase : "ask"] || "" } : null,
    res: c.res.slice(-6).reverse(),
    stu: Object.entries(c.stu).filter(([, x]) => x.st !== "absent").map(([key, x]) => ({ key, name: x.name, st: x.st, ok: here.has(key) && !liveOf(key), txt: D && (D.a === key || D.b === key) ? "กำลังดวล" : !here.has(key) ? "ไม่อยู่ในห้อง" : liveOf(key) ? "อยู่ในคาบอื่น" : stuView(c, key, x).txt })),
  };
}
const duelPush = () => { if (duelCls) clsPush(playerByKey(duelCls.tk)); };
/** ผลของนักเรียน 1 คน: ตราบทนี้ + แต้มบ้าน (แต้มเฉพาะครั้งแรกของคาบ กันปั๊ม) */
function duelReward(c, key, won) {
  const x = c.stu[key], p = playerByKey(key), rec = p ? recOf(p) : PL[key], out = [];
  if (won) x.w++; else x.l++;
  x.st = "pass"; if (!x.done.includes("duel:duel")) x.done.push("duel:duel");
  if (!rec) return "";
  if (!x.stamped && stuStatus(rec, c.sub, c.ch, regOf(key, p, c.sub)) === "ok") { stampOne(key, rec, p, c.sub, c.ch, c.by, true); clsHist(c, key); x.stamped = true; out.push(`ประทับตราบทที่ ${c.ch} แล้ว`); }
  const pts = won ? settings.cls.win : settings.cls.lose;
  if (!x.paid) {
    x.paid = true;
    if (pts > 0 && rec.house && awardHouse(rec.house, pts, `duel:${c.id}:${key}`, won ? "ชนะดวลเวท" : "ดวลเวท")) { rec.pts += pts; x.hp += pts; out.push(`+${pts} แต้มบ้าน`); }
  }
  save("players"); if (p) pushBook(p);
  return out.join(" · ");
}
function duelPair(player, a, b) {
  const c = duelCls;
  if (duelM) return "มีคู่ที่กำลังดวลอยู่ รอให้จบก่อน";
  if (a === b) return "เลือกนักเรียน 2 คน";
  duelJoin(player, c);
  const on = onlineByKey();
  for (const k of [a, b]) {
    const x = ownProp(c.stu, k) ? c.stu[k] : null, p = ownProp(on, k) ? on[k] : null;
    if (!x || !p) return "ไม่พบนักเรียนคนนี้ในห้อง";
    if (!nearTo(player, p)) return `${x.name}: ไม่อยู่ในห้อง`;
    if (liveOf(k)) return `${x.name}: อยู่ในคาบอื่น`;
  }
  const D = { a, b, m: null }; duelM = D;
  const e = duel.start(on[a], on[b], {
    onState: (m) => { D.m = m; duelPush(); },
    onEnd: (m, w, reason) => {
      if (duelM === D) duelM = null;
      let t = [reason, reason];
      const T = playerByKey(c.tk), names = [c.stu[a].name, c.stu[b].name];
      if (w === null) { if (T) toast(T, `การดวลถูกยกเลิก: ${reason}`, false); }
      else {
        t = [duelReward(c, a, w === 0), duelReward(c, b, w === 1)];
        const s = { w: names[w], l: names[1 - w], s: m.score[w] === 2 ? `2:${m.score[1 - w]}` : "อีกฝ่ายหมดสติ" }; c.res.push(s); if (c.res.length > 60) c.res.shift();
        for (const p of onlinePlayers()) { const k = keyOf(p); if (k !== a && k !== b && (k === c.tk || (k && ownProp(c.stu, k) && c.stu[k].st !== "absent"))) toast(p, `⚔️ ${s.w} ชนะ ${s.l} ${s.s}`); }
      }
      clsSave(); clsPush(T); return t;
    },
  });
  if (e) duelM = null;
  return e;
}
function duelEnd(msg) {
  const c = duelCls; if (!c) return;
  if (duelM) duel.cancel(playerByKey(duelM.a) || playerByKey(duelM.b) || (duelM.m && duelM.m.p[0]), msg || "จบคาบแล้ว");
  duelM = null; duelCls = null; c.open = false; c.end = Date.now();
  const T = playerByKey(c.tk);
  moveTable("game", (T && posOf(T)) || duelAt); duelAt = null; clsSave(); clsPush(T);
}
const duel = require(path.join(RES_DIR, "server", "duel.js"))({ RES, send, nameOf, posOf, sound: (p, won) => {
  const ev = won ? settings.cls.snd.win : settings.cls.snd.lose;
  if (ev && typeof Audio !== "undefined" && Audio && typeof Audio.playSoundForPlayer === "function") Audio.playSoundForPlayer(p, ev);
} });
/** ยก / เก็บเวทีพร้อมเสียง (ดังรอบจุด at 30 เมตร) */
const TABLE_RANGE = 3000;
function moveTable(v, at) {
  const same = duel.table() === v, ok = duel.setTable(v), S = settings.cls.snd;
  if (!ok || same || !at || !S.table) return ok;
  try { if (typeof Audio !== "undefined" && Audio && typeof Audio.playSoundAt === "function") Audio.playSoundAt(S.table, at.x, at.y, at.z, { range: TABLE_RANGE, duration: S.sec, virtualWorld: at.world }); }
  catch (e) { console.warn(`[${RES}] table sound: ${e && e.message}`); }
  return ok;
}
Events.onClient("pkbook:duel", (p, raw) => { let d = raw; if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { d = null; } } if (d && typeof d === "object") duel.onClient(p, d); });
Events.on("pvpDefeat", (v, k) => duel.onDefeat(v, k));
Events.on("playerDied", (p) => duel.onDied(p));
Events.on("wandLinkEnded", (l, w, r) => duel.onLinkEnded(l, w, r));
const isDuelT = (player) => !!duelCls && duelCls.tk === keyOf(player);

const CLS_ACTS = {
  dopen(player, d) {
    const k = keyOf(player), g = teachGuard(player, { sub: S_DADA }); if (g.e) return g.e.error;
    if (!k) return "ตัวละครยังโหลดไม่เสร็จ";
    if (live.has(k)) return "คุณมีคาบที่เปิดอยู่แล้ว จบคาบเดิมก่อน";
    if (duelCls) return "มีคาบดวลเปิดอยู่แล้ว";
    const e = duel.why(); if (e) return e;
    const c = { id: `c${CL.seq++}`, t: Date.now(), end: 0, open: true, duel: true, tk: k, by: g.S.by, sub: S_DADA, ch: clampInt(d.ch, 1, nCh(S_DADA), 1), size: d.size === "short" ? "short" : "long", items: [DUEL_ITEM], stu: {}, res: [] };
    let n = 0; const on = onlineByKey();
    for (const [x, r] of Object.entries(PL)) if (x !== k && n < 100 && regOf(x, on[x], S_DADA) === true) { c.stu[x] = mkDuelStu(r, "absent"); n++; }
    CL.list.push(c); if (CL.list.length > CLS_KEEP) CL.list.splice(0, CL.list.length - CLS_KEEP);
    duelCls = c; duelM = null; duelJoin(player, c); clsSave();
    duelAt = posOf(player); const ok = moveTable(c.size, duelAt);
    alog("bookTeach", player, null, { msg: `เปิดคาบดวลเวท บท ${c.ch}`, by: c.by });
    toast(player, ok ? "⚔️ เปิดคาบดวลแล้ว เวทีกำลังขึ้น" : "เปิดคาบแล้ว แต่เกมไม่ยอมยกเวทีขึ้น ดวลบนพื้นได้ตามปกติ", ok);
    return null;
  },
  dpair(player, d) { return isDuelT(player) ? duelPair(player, String(d.x || ""), String(d.y || "")) : "ยังไม่ได้เปิดคาบดวล"; },
  drnd(player) {
    if (!isDuelT(player)) return "ยังไม่ได้เปิดคาบดวล";
    // คนที่ดวลน้อยที่สุดได้ก่อน
    const s = duelView(player, duelCls).stu.filter((x) => x.ok).map((x) => ({ k: x.key, n: duelCls.stu[x.key].w + duelCls.stu[x.key].l, r: Math.random() })).sort((a, b) => a.n - b.n || a.r - b.r);
    return s.length < 2 ? "ต้องมีนักเรียนในห้องอย่างน้อย 2 คน" : duelPair(player, s[0].k, s[1].k);
  },
  dstop(player) { if (!isDuelT(player) || !duelM) return "ไม่มีคู่ที่กำลังดวล"; const D = duelM; duel.cancel(playerByKey(D.a) || playerByKey(D.b), "อาจารย์หยุดการดวล"); return null; },
  dend(player) { if (!isDuelT(player)) return "ไม่มีคาบดวลที่เปิดอยู่"; const n = duelCls.res.length; duelEnd(); toast(player, `จบคาบดวลแล้ว ดวลไป ${n} คู่`); return null; },
  get(player, d) {
    const o = clsSel.get(player.id) || {};
    for (const k of ["sub", "ch", "items", "hist"]) if (d[k] !== undefined) o[k] = d[k];
    clsSel.set(player.id, o);
    return null;
  },
  start(player, d) {
    const s = skillsApi(), k = keyOf(player); if (!s) return "ระบบสกิล (Portkey_Skills 1.18.0+) ยังไม่ทำงาน";
    if (!k) return "ตัวละครยังโหลดไม่เสร็จ";
    if (live.has(k) || (duelCls && duelCls.tk === k)) return "คุณมีคาบที่เปิดอยู่แล้ว จบคาบเดิมก่อน";
    const g = teachGuard(player, { sub: d.sub }); if (g.e) return g.e.error;
    const ch = clampInt(d.ch, 1, nCh(g.sub), 1);
    const items = itemsOfSubject(g.sub).filter((x) => Array.isArray(d.items) && d.items.includes(itemId(x))).slice(0, CLS_ITEMS).map((x) => ({ kind: x.kind, key: x.key, en: x.en }));
    if (!items.length) return "เลือกคาถาที่จะสอนก่อน";
    const on = onlineByKey(), keys = [...new Set((Array.isArray(d.keys) ? d.keys : []).map(String))].slice(0, 60).filter((x) => x !== k && ownProp(on, x));
    const good = keys.filter((x) => !clsWhy(player, on[x], x, g.sub, items));
    if (!good.length) return "ยังไม่มีนักเรียนที่เข้าฝึกได้";
    const c = { id: `c${CL.seq++}`, t: Date.now(), end: 0, open: true, tk: k, by: g.S.by, sub: g.sub, ch, items, stu: {} };
    for (const x of good) { const r = recOf(on[x]); c.stu[x] = mkStu(r.name, r.house); }
    // คนที่ลงวิชานี้แต่ไม่ได้เข้าฝึก = ลงว่าขาด (ไว้สอบซ่อม)
    let n = 0;
    for (const [x, r] of Object.entries(PL)) if (!c.stu[x] && x !== k && n < 100 && regOf(x, on[x], g.sub) === true) { c.stu[x] = { ...mkStu(r.name, r.house), st: "absent" }; n++; }
    CL.list.push(c); if (CL.list.length > CLS_KEEP) CL.list.splice(0, CL.list.length - CLS_KEEP);
    live.set(k, c); clsSave();
    for (const x of good) clsInvite(c, x);
    alog("bookTeach", player, null, { msg: `เปิดคาบ ${g.sub} บท ${ch}: ${itemsText(c)} (${good.length} คน)`, by: g.S.by });
    toast(player, `🎓 เปิดคาบแล้ว ส่งให้นักเรียน ${good.length} คน`);
    return null;
  },
  add(player, d) {
    const k = keyOf(player), c = k && live.get(k), key = String(d.key || "");
    if (!c || c.mk) return "ยังไม่ได้เปิดคาบ";
    if (c.stu[key] && c.stu[key].st !== "absent") return "นักเรียนคนนี้อยู่ในคาบแล้ว";
    const p = playerByKey(key), why = clsWhy(player, p, key, c.sub, c.items);
    if (why) return why;
    const r = recOf(p); c.stu[key] = mkStu(r.name, r.house); clsSave(); clsInvite(c, key);
    return null;
  },
  end(player) { const c = live.get(keyOf(player)); if (!c) return "ไม่มีคาบที่เปิดอยู่"; clsEnd(c); toast(player, c.mk ? "จบสอบซ่อมแล้ว" : `จบคาบแล้ว ผ่าน ${clsPassed(c)} คน`); return null; },
  makeup(player, d) {
    const k = keyOf(player), h = CL.list.find((x) => x.id === d.id), key = String(d.key || "");
    if (!k || !h || h.open || h.duel || !mayView(player, h) || !ownProp(h.stu, key)) return "ไม่พบคาบนี้ในประวัติ";
    if (live.has(k) || (duelCls && duelCls.tk === k)) return "คุณมีคาบที่เปิดอยู่แล้ว จบคาบเดิมก่อน";
    if (!skillsApi()) return "ระบบสกิล (Portkey_Skills 1.18.0+) ยังไม่ทำงาน";
    const old = h.stu[key]; if (old.st === "pass") return "คนนี้ผ่านแล้ว";
    const items = h.items.filter((i) => !old.done.includes(itemId(i)) && (settings.cls.dark || !clsItems().some((x) => itemId(x) === itemId(i) && x.dark)));
    if (!items.length) return "คาถานี้ปิดการสอนอยู่";
    const p = playerByKey(key), why = clsWhy(player, p, key, h.sub, items); if (why) return `${old.name}: ${why}`;
    const c = { t: Date.now(), tk: k, by: nameOf(player), sub: h.sub, ch: h.ch, items, mk: h.id, stu: { [key]: { ...mkStu(old.name, old.house), stamped: !!old.stamped, hp0: Number(old.hp) || 0 } } };
    live.set(k, c); clsInvite(c, key);
    toast(player, `เปิดสอบซ่อมให้ ${old.name} แล้ว`);
    return null;
  },
};

// ---- 📖 ตั้งค่าสมุด ----
function setState(player) {
  if (!can(player, "settings")) return null;
  const on = onlineByKey();
  const cands = onlinePlayers().filter((p) => isTeacher(p) && keyOf(p)).map((p) => ({ key: keyOf(p), name: nameOf(p), sub: subOf(p), sid: sidOf(p) }));
  return {
    version: VERSION, tabs: settings.tabs, types: TAB_TYPES, who: WHO, max: MAX_TABS, limit: settings.limit, caps: settings.caps, classRadius: settings.classRadius, tz: settings.tz, look: settings.look,
    subjects: subjects(), fromSchool: hasSrc("subjects"), chapters: Object.fromEntries(subjects().map((s) => [s, nCh(s)])),
    teachers: Object.entries(settings.teachers).map(([k, t]) => ({ key: k, name: t.name, sub: subOf(on[k] || k), subjects: t.subjects, online: !!on[k], sid: on[k] ? sidOf(on[k]) : 0 })), cands,
    money: { sickle: (bag() && bag().currency && bag().currency()) || "ซิกเกิ้ล", galleon: (bag() && bag().galleonName && bag().galleonName()) || "เกลเลียน" },
    cls: { hp: settings.cls.hp, win: settings.cls.win, lose: settings.cls.lose, snd: settings.cls.snd, dark: settings.cls.dark, ready: !!skillsApi(), items: clsItems().map((x) => ({ id: itemId(x), kind: x.kind, en: x.en, th: x.th, dark: !!x.dark, sub: subjectOf(x) })) },
  };
}
const SET_ACTS = {
  // v1.3.0 คาบฝึก: { hp, dark } หรือ { id, sub } = ย้ายคาถา/Talent ไปวิชาอื่น
  cls(actor, p) {
    if (p.snd && typeof p.snd === "object") {
      const S = settings.cls.snd;
      for (const k of ["table", "win", "lose"]) if (p.snd[k] !== undefined && sndName(p.snd[k], null) === null) return err("ชื่อเสียงใช้ได้แค่ A-Z 0-9 และขีดล่าง");
      for (const k of ["table", "win", "lose"]) if (p.snd[k] !== undefined) S[k] = sndName(p.snd[k], S[k]);
      if (p.snd.sec !== undefined) S.sec = clampInt(p.snd.sec, 1, 60, S.sec);
    }
    if (p.win !== undefined) settings.cls.win = clampInt(p.win, 0, 1000, settings.cls.win);
    if (p.lose !== undefined) settings.cls.lose = clampInt(p.lose, 0, 1000, settings.cls.lose);
    if (p.hp !== undefined) settings.cls.hp = clampInt(p.hp, 0, 1000, settings.cls.hp);
    if (p.dark !== undefined) settings.cls.dark = !!p.dark;
    if (p.id !== undefined) {
      const x = clsItems().find((i) => itemId(i) === p.id); if (!x || !subjects().includes(p.sub)) return err("ไม่พบคาถาหรือวิชานี้");
      if (p.sub === defSubject(x)) delete settings.cls.map[p.id]; else settings.cls.map[p.id] = p.sub;
    }
    save("settings");
    alog("bookSet", actor, null, { msg: `คาบฝึก: ${p.id !== undefined ? `${p.id} › ${p.sub}` : `${settings.cls.hp} แต้ม · ดวลชนะ ${settings.cls.win} แพ้ ${settings.cls.lose} · ศาสตร์มืด ${settings.cls.dark ? "เปิด" : "ปิด"}`}` });
    for (const pl of onlinePlayers()) clsPush(pl);
    return "บันทึกแล้ว";
  },
  tabs(actor, p) {
    const list = Array.isArray(p.tabs) ? p.tabs : [];
    if (!list.length) return err("ต้องมีอย่างน้อย 1 แท็บ");
    if (list.length > MAX_TABS) return err(`มีได้สูงสุด ${MAX_TABS} แท็บ`);
    settings.tabs = list; fixSettings(); save("settings");
    alog("bookSet", actor, null, { msg: `แท็บสมุด: ${settings.tabs.filter((t) => t.on).map((t) => t.n).join(", ")}` });
    for (const pl of onlinePlayers()) pushBook(pl);
    return "บันทึกแท็บแล้ว สมุดของทุกคนเปลี่ยนตามทันที";
  },
  rules(actor, p) {
    if (p.limit !== undefined) settings.limit = clampInt(p.limit, 0, 10, settings.limit);
    if (p.classRadius !== undefined) settings.classRadius = clampInt(p.classRadius, 3, 100, settings.classRadius);
    if (p.tz !== undefined) settings.tz = clampNum(p.tz, -12, 14, settings.tz);
    if (p.look && typeof p.look === "object") settings.look = { ...settings.look, ...p.look };
    if (p.caps && typeof p.caps === "object") settings.caps = { ...settings.caps, ...p.caps };
    fixSettings(); save("settings");
    alog("bookSet", actor, null, { msg: `กติกา: ดองได้ ${settings.limit} บท · ห้องเรียน ${settings.classRadius} ม. · เพดานรางวัลอาจารย์ ${settings.caps.hp} แต้ม ${settings.caps.sickle}/${settings.caps.galleon} เงิน ไอเทม ${settings.caps.item} · สมุด ${settings.look.size}% เสียง ${settings.look.sfx}%` });
    for (const pl of onlinePlayers()) pushBook(pl);
    return "บันทึกกติกาแล้ว";
  },
  teacher(actor, p) {
    let k = String(p.key || "");
    if (!k && p.sid) { const pl = onlinePlayers().find((x) => String(sidOf(x)) === String(p.sid).replace(/^#/, "")); k = pl ? keyOf(pl) || "" : ""; if (pl && k && !settings.teachers[k]) settings.teachers[k] = { name: nameOf(pl), subjects: [] }; }
    if (!/^c[\w-]{1,40}$/.test(k)) return err("ไม่พบผู้เล่น ID นี้ (ต้องออนไลน์อยู่)");
    const t = settings.teachers[k] || (settings.teachers[k] = { name: (PL[k] && PL[k].name) || "?", subjects: [] });
    if (Array.isArray(p.subjects)) t.subjects = p.subjects.map(String).filter((s) => subjects().includes(s)).slice(0, 40);
    fixSettings(); save("settings");
    alog("bookSet", actor, null, { msg: `อาจารย์ ${t.name}: ${t.subjects.join(", ") || "(ยังไม่มีวิชา)"}` });
    refresh(PG_TEACH);
    return `บันทึกวิชาของ ${t.name} แล้ว · อย่าลืมให้ยศที่มีสิทธิ์ "อาจารย์" ในหน้า ยศ & สิทธิ์`;
  },
  teacherDel(actor, p) {
    const t = settings.teachers[String(p.key || "")];
    if (!t) return err("ไม่พบอาจารย์คนนี้");
    delete settings.teachers[p.key]; save("settings");
    alog("bookSet", actor, null, { msg: `เอา ${t.name} ออกจากอาจารย์ประจำวิชา` });
    refresh(PG_TEACH);
    return `เอา ${t.name} ออกแล้ว`;
  },
  subjects(actor, p) {
    if (hasSrc("subjects")) return err("รายวิชามาจากระบบลงทะเบียนเรียน แก้ที่หน้านั้นนะคะ");
    const list = Array.isArray(p.list) ? p.list : [];
    const clean = [...new Set(list.map((x) => String(x || "").trim().slice(0, 40)).filter(Boolean))];
    if (!clean.length) return err("ต้องมีอย่างน้อย 1 วิชา");
    settings.subjects = clean.slice(0, 40); save("settings");
    for (const pl of onlinePlayers()) pushBook(pl);
    return "บันทึกรายวิชาแล้ว";
  },
};

let adminOk = false;
function registerWithAdmin(quiet) {
  const a = admin();
  if (!a) { adminOk = false; if (!quiet) console.error(`[${RES}] ${HOST} not found! Start ${HOST} first (admin pages off).`); return false; }
  try {
    a.registerPerms(RES, PERMS, "สมุดเวทมนตร์");
    const page = (id, name, show, state, acts) => a.registerPage({
      id, name, resource: RES, script: `/${RES}/ui/admin.js?v=${VERSION}`, style: `/${RES}/ui/admin.css?v=${VERSION}`,
      show, state,
      act(p, type, data) {
        const fn = ownProp(acts, type) ? acts[type] : null;
        if (!fn) return null;
        if (!show(p)) return err("คุณไม่มีสิทธิ์ใช้หน้านี้");
        return fn(p, data || {});
      },
    });
    adminOk = !!page(PG_QUEST, "ภารกิจ", (p) => can(p, "quests"), questState, QUEST_ACTS)
      & !!page(PG_TEACH, "การเรียน (อาจารย์)", (p) => isTeacher(p), teachState, TEACH_ACTS)
      & !!page(PG_SET, "สมุดเวทมนตร์", (p) => can(p, "settings"), setState, SET_ACTS);
    adminOk = !!adminOk;
  } catch (e) { adminOk = false; console.warn(`[${RES}] register admin pages failed: ${e && e.message}`); }
  return adminOk;
}

// ---------------------------------------------------------------------
// เข้าเกม / ตัวละคร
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
  setTimeout(() => { if (recOf(player)) { clsBack(player); payOwed(player); try { const b = bag(); b && b.refreshBag(player); } catch { /* ไม่เป็นไร */ } } }, 4000);
}
Events.on("hmp:character:loaded", onCharacterLoaded);
Events.on("playerDisconnect", (player) => {
  if (!player) return;
  duel.cancel(player, `${nameOf(player)} หลุดจากเกม`);
  openBooks.delete(player.id); clsSel.delete(player.id); charId.delete(player.id); charName.delete(player.id);
  const t = pushTimers.get(player.id); if (t) { clearTimeout(t); pushTimers.delete(player.id); }
});

// ---------------------------------------------------------------------
// คำสั่งแชท /book (เปิดสมุด) · /checkbook (ตรวจ)
// ---------------------------------------------------------------------
const yn = (v) => (v ? "✅" : "❌");
function checkLines(p) {
  const k = keyOf(p), r = k ? PL[k] : null, h = houseOf(p);
  const lines = [
    `Portkey_Book v${VERSION} · กระเป๋า ${yn(bagOk)} · หอพัก ${yn(!!dorm())} · เมนู Home ${yn(adminOk)} · แต้มบ้าน (hmp-houses) ${yn(!!housesPts())} · ระบบลงทะเบียน (Portkey_School) ${yn(hasSrc("subjectsOf") || linkSchool())}`,
    `ตัวละคร: ${k ? `เลข ${k.slice(1)}` : "ยังโหลดไม่เสร็จ"} · ${nameOf(p)} · บ้าน ${h ? HOUSE_TH[h] : "ยังไม่มี"} · ${yearText(yearOf(p))}`,
  ];
  if (r) {
    const subs = Object.entries(r.stamps).map(([s, n]) => `${s} ${passedOf(r, s)}/${nCh(s)}${pendingOf(r, s).length ? ` (ค้าง ${pendingOf(r, s).length})` : ""}`).join(" · ");
    lines.push(`สมุดของคุณ: หน่วยกิต ${creditsOf(r)} · แต้มส่วนตัว ${r.pts} · ตรา: ${subs || "ยังไม่มี"}`);
    const solo = activeSolo(r, h, yearOf(p));
    lines.push(`ภารกิจเดี่ยวตอนนี้ ${solo.length} (เสร็จ ${solo.filter((q) => soloRec(r, q).done).length}) · ภารกิจร่วมของบ้าน ${activeTeam(h).length}${r.owed.length ? ` · รางวัลค้างรับ ${r.owed.length}` : ""}`);
  }
  if (isTeacher(p)) lines.push(`ห้องเรียน: มินิเกมฝึกคาถา (Portkey_Skills 1.18.0+) ${yn(!!skillsApi())} · คาบที่เปิดอยู่ ${live.size} · ประวัติ ${CL.list.length} คาบ · ผ่านได้ ${settings.cls.hp} แต้มบ้าน · ดวลเวท ${duel.why() ? `❌ ${duel.why()}` : duelCls ? "เปิดคาบอยู่" : "✅"} (ชนะ ${settings.cls.win} แพ้ ${settings.cls.lose}) · ศาสตร์มืด ${settings.cls.dark ? "เปิดสอน" : "ปิด"}`);
  if (can(p, "quests") || can(p, "settings")) {
    const seen = Object.keys(condSeen);
    lines.push(`[แอดมิน] ภารกิจในคลัง ${Object.keys(QDB.list).length} · รอยืนยัน ${ST.pend.length} · บันทึก ${LOG.length} · อาจารย์ ${Object.keys(settings.teachers).length} คน · สัญญาณที่ได้รับแล้ว: ${seen.length ? seen.map(condName).join(", ") : "ยังไม่มี"}`);
  }
  return lines;
}
/** v1.4.0 ทดสอบระบบดวล (แอดมินเท่านั้น · ไม่ให้ตราหรือแต้มจริง) */
function duelCmd(player, c, text) {
  if (!isAdm(player)) return toast(player, "คำสั่งนี้ใช้ได้เฉพาะแอดมิน", false);
  if (duelCls) return say(player, "[duel] ตอนนี้มีคาบดวลจริงเปิดอยู่ รอจบคาบก่อนนะคะ");
  if (c === "dueltable") {
    const v = ["long", "short", "game"].includes(text.toLowerCase()) ? text.toLowerCase() : duel.table() === "game" ? "long" : "game";
    const ok = moveTable(v, posOf(player));
    return say(player, ok ? `[duel] ${v === "game" ? "เก็บเวทีลงแล้ว" : `ยกเวที${v === "long" ? "ยาว" : "สั้น"}ขึ้นแล้ว ดูที่ห้องเรียนป้องกันตัวจากศาสตร์มืด (พิมพ์ /dueltable อีกครั้งเพื่อเก็บ)`}` : "[duel] ❌ เกมไม่ยอมเปลี่ยนเวที");
  }
  if (!text) return say(player, `[duel] พิมพ์ชื่อผู้เล่นด้วย เช่น /${c} Harry`);
  const q = text.toLowerCase(), others = onlinePlayers().filter((p) => p.id !== player.id), nm = (p) => nameOf(p).toLowerCase();
  const t = others.find((p) => nm(p) === q) || others.find((p) => nm(p).startsWith(q)) || others.find((p) => nm(p).includes(q)) || others.find((p) => String(p.nickname || "").toLowerCase() === q);
  if (!t) return say(player, `[duel] ไม่พบผู้เล่นชื่อ "${text.slice(0, 40)}"`);
  const e = duel.start(player, t, { test: true, linkOnly: c === "linktest", onEnd: (m, w, reason) => { say(player, `[duel] ${w === null ? `ยกเลิก: ${reason}` : `จบ: ${nameOf(m.p[w])} ชนะ ${m.score[w]}:${m.score[1 - w]}`}`); return ["ทดสอบเท่านั้น ไม่ได้ตราหรือแต้ม", "ทดสอบเท่านั้น ไม่ได้ตราหรือแต้ม"]; } });
  return say(player, e ? `[duel] ❌ ${e}` : `[duel] ส่งคำท้าให้ ${nameOf(t)} แล้ว กด F ทั้งคู่เพื่อเริ่ม`);
}
function onChat(player, message, command) {
  const c = String(command || "").toLowerCase();
  if (c === "book") return openBook(player);
  if (["dueltable", "dueltest", "linktest"].includes(c)) return duelCmd(player, c, String(message || "").trim().replace(/^\/?(dueltable|dueltest|linktest)\s*/i, "").trim());
  if (c === "checkbook") for (const l of checkLines(player)) say(player, l);
}
Events.on("chatCommand", onChat);

// ---------------------------------------------------------------------
// API ให้ resource อื่น: Exports.get("Portkey_Book", "api")
// ---------------------------------------------------------------------
const api = {
  version: VERSION,
  /** สัญญาณภารกิจ: event(player, "fish", { id: "<รหัสไอเท็ม>", name: "ปลาทอง", n: 1 }) คืนจำนวนภารกิจที่นับ */
  event: (player, type, data) => { try { return onEvent(player, type, data); } catch (e) { console.warn(`[${RES}] event ${type} failed: ${e && e.message}`); return 0; } },
  /** เพิ่มเงื่อนไขใหม่: registerCondition("quidditch", { n: "ชนะควิดดิช", tgt: "text", unit: "ครั้ง", h: "...", options: () => ["..."] }) */
  registerCondition(type, def) {
    type = String(type || ""); if (!/^[a-z][a-zA-Z0-9_]{1,23}$/.test(type) || !def || !def.n) return false;
    const old = conds.get(type) || {};
    conds.set(type, { ...old, n: String(def.n).slice(0, 40), tgt: ["item", "text", "none", "subject", "place"].includes(def.tgt) ? def.tgt : old.tgt || "text", unit: String(def.unit || old.unit || "ครั้ง").slice(0, 12), h: String(def.h || old.h || "").slice(0, 200), src: String(def.src || old.src || ""), options: typeof def.options === "function" ? def.options : old.options });
    refresh(PG_QUEST); refresh(PG_TEACH);
    return true;
  },
  unregisterCondition(type) { if (BUILTIN[type]) { conds.set(type, { ...BUILTIN[type] }); return true; } return conds.delete(type); },
  /** ข้อมูลโรงเรียน: setSource("school", { subjects(), subjectsOf(player), yearOf(player), wandOf(player), passwordOf(player) }) */
  setSource(name, src) { name = String(name || ""); if (!name) return false; if (src && typeof src === "object") sources[name] = src; else delete sources[name]; for (const p of onlinePlayers()) pushBook(p); refreshAll(); return true; },
  /** วิชาที่ผ่านครบทุกบทแล้ว (ได้ตราครบและภารกิจของทุกบทเสร็จ) */
  finishedOf(player) { const r = recOf(player, false); return r ? Object.keys(r.stamps).filter((s) => passedOf(r, s) >= nCh(s)) : []; },
  /** { "คาถา": { passed, stamped, total, pending } } */
  progressOf(player) { const r = recOf(player, false); const o = {}; if (r) for (const s of Object.keys(r.stamps)) o[s] = { passed: passedOf(r, s), stamped: Number(r.stamps[s]) || 0, total: nCh(s), pending: pendingOf(r, s).length }; return o; },
  creditsOf(player) { const r = recOf(player, false); return r ? creditsOf(r) : 0; },
  open: (player) => openBook(player),
  /** v1.3.0 คาบฝึก: จำนวนคาบที่เปิดอยู่ / ในประวัติ */
  classInfo: () => ({ live: live.size, history: CL.list.length, ready: !!skillsApi() }),
};
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] export api failed: ${e && e.message}`); }

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, retryTimer = null, placeTimer = null, minTimer = null, rollTimer = null, clsTimer = null;
const RETRY_MS = 2000, RETRY_MAX = 60;
const linkText = () => `bag ${bagOk ? "ok" : "MISSING"}, dormitory ${dorm() ? "ok" : "MISSING"}, admin pages ${adminOk ? "ok" : "MISSING"}, house points ${housesPts() ? "ok" : "off"}`;
const allLinked = () => adminOk && bagOk;
function linkMissing(quiet) { linkSchool(); if (!adminOk) registerWithAdmin(quiet); if (!bagOk) registerWithBag(quiet); return allLinked(); }
function stopRetry() { if (retryTimer) { clearInterval(retryTimer); retryTimer = null; } }
function startRetry() {
  stopRetry();
  let tries = 0;
  retryTimer = setInterval(() => {
    tries++;
    const last = tries >= RETRY_MAX;
    if (linkMissing(!last)) { stopRetry(); console.log(`[${RES}] linked after ${Math.round((tries * RETRY_MS) / 1000)}s: ${linkText()}`); }
    else if (last) { stopRetry(); console.error(`[${RES}] still not linked after ${Math.round((RETRY_MAX * RETRY_MS) / 1000)}s: ${linkText()} · start the missing resource, then: restart ${RES}`); }
  }, RETRY_MS);
}
function startUp() {
  if (started) return;
  started = true;
  linkMissing(true);
  rollover(true);
  placeTimer = setInterval(() => { try { placeTick(); } catch (e) { console.warn(`[${RES}] place tick: ${e && e.message}`); } }, 5000);
  minTimer = setInterval(() => { try { minuteTick(); } catch (e) { console.warn(`[${RES}] minute tick: ${e && e.message}`); } }, 60000);
  clsTimer = setInterval(() => { try { clsTick(); } catch (e) { console.warn(`[${RES}] class tick: ${e && e.message}`); } }, 15000);
  rollTimer = setInterval(() => { try { rollover(false); } catch (e) { console.warn(`[${RES}] rollover: ${e && e.message}`); } }, 30000);
  console.log(`[${RES}] v${VERSION} ready: ${Object.keys(QDB.list).length} quests, ${Object.keys(PL).length} characters, ${linkText()}${allLinked() ? "" : " (waiting for the missing ones, retry every 2s)"} (data: ${DATA_DIR})`);
  if (!allLinked()) startRetry();
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) setTimeout(registerWithAdmin, 500);
  if (name === "Portkey_Bag") setTimeout(registerWithBag, 500);
  // ระบบสกิลเปิดใหม่กลางคาบ: ส่งการ์ดให้คนที่ยังไม่ผ่านอีกครั้ง
  if (name === "Portkey_Skills") setTimeout(() => { for (const c of live.values()) for (const [k, x] of Object.entries(c.stu)) if (!["pass", "absent", "left"].includes(x.st)) { x.st = "wait"; clsInvite(c, k, "later"); } }, 5000);
  if (name === "Portkey_School") setTimeout(() => { delete sources.school; if (linkSchool()) { for (const p of onlinePlayers()) pushBook(p); refreshAll(); } }, 1000);
});
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name === HOST) { adminOk = false; if (started && !retryTimer) startRetry(); return; }
  if (name === "Portkey_School") { delete sources.school; return; }
  if (name === "Portkey_Bag") { bagOk = false; if (started && !retryTimer) startRetry(); return; }
  if (name !== RES) return;
  stopRetry();
  for (const c of [...live.values()]) clsEnd(c);
  duelEnd("ระบบสมุดปิดชั่วคราว"); duel.stop();
  for (const t of [placeTimer, minTimer, rollTimer, clsTimer]) if (t) clearInterval(t);
  flushAll();
  for (const p of onlinePlayers()) if (openBooks.has(p.id)) send(p, "pkbook:close", {});
  try { const a = admin(); if (a) for (const id of [PG_QUEST, PG_TEACH, PG_SET]) a.unregisterPage(id); } catch { /* ไม่เป็นไร */ }
  try { const b = bag(); if (b && typeof b.unregisterVirtualItems === "function") b.unregisterVirtualItems(VID); } catch { /* ไม่เป็นไร */ }
  started = false;
});

// ให้ชุดทดสอบเรียกใช้ตรรกะได้ (ในเกมไม่มีผล)
if (typeof module === "object" && module && module.exports) {
  module.exports = { VERSION, settings, QDB, ST, PL, LOG: () => LOG, conds, api, bookView, openBook, BOOK_OPS, QUEST_ACTS, TEACH_ACTS, SET_ACTS, CLS_ACTS, CL, live, clsState, clsTick, duel, duelCls: () => duelCls, questState, teachState, setState,
    onEvent, placeTick, minuteTick, rollover, dayRound, weekRound, endOf, keyOf, recOf, pendingOf, passedOf, creditsOf, checkLines, onChat, onCharacterLoaded, virtualProvider,
    linkMissing, registerWithAdmin, registerWithBag, startUp, flushAll, payOwed, activeSolo, activeTeam, soloRec, scopeOf, cleanQuest, linkState: () => ({ adminOk, bagOk }) };
}
