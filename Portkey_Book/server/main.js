// =====================================================================
// Portkey_Book (ฝั่งเซิร์ฟเวอร์)  v3.0.0 (สมุดพลิกหน้า · ภารกิจบนจอ · ภารกิจกลุ่ม · ประกาศนักเรียนดีเด่นบนบอร์ด)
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
// - v2.0.0 แต้มขยัน (รายคน เริ่มนับใหม่ทุกเดือน) · นักเรียนดีเด่นบ้านละ 1 คนต่อเดือน · แต้มบ้านจากภารกิจเดี่ยวไม่เกินวันละ settings.dil.cap
// - คำสั่งแชท /checkbook ตรวจสมุดของตัวเองและการเชื่อมต่อ · แอดมิน /questsetup /questplace /questcheck (server/pack.js)
// =====================================================================

const fs = require("fs");
const path = require("path");
const { makePack } = require("./pack.js");
const { makeParty, NOT_PARTY } = require("./party.js");

const RES = "Portkey_Book";
const VERSION = "3.3.0";
const SND0 = { table: "CIN_ZZD_01_01_DADAIntro_PT02_2_SFX_Play", win: "UI_DuelTechnique_MarkTaskSuccess", lose: "UI_DuelTechnique_MarkTaskFailure", hop: "WE_living_book_start_burst", pick: "Tomb_Protector_Sword_Blocks", sec: 4 };   // v1.5.0 เสียงดวลเวท · hop / pick = เสียงสุ่มคู่ (v1.7.0)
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
  // v1.7.0 ใช้ได้เฉพาะภารกิจบทเรียน (อาจารย์เปิดคาบจากหน้าการเรียน) ระบบอื่นส่งสัญญาณมานับแทนไม่ได้
  draw: { n: "🪄 ฝึกวาดคาถา / Talent", tgt: "skill", unit: "ครั้ง", src: RES, lesson: true, h: "อาจารย์กด \"เริ่มฝึก\" ที่ภารกิจ นักเรียนในห้องได้มินิเกมวาดคาถา · ได้คาถาจริงเมื่อภารกิจผ่านและได้ตราบทนี้" },
  duel: { n: "⚔️ ดวลเวท", tgt: "none", unit: "ครั้ง", src: RES, lesson: true, h: "เฉพาะวิชาการป้องกันตัวจากศาสตร์มืด · อาจารย์กด \"เปิดคาบดวล\" ที่ภารกิจ แล้วเลือกคู่หรือสุ่มคู่" },
  stamp: { n: "ได้ตราประทับเข้าเรียน", tgt: "subject", unit: "ตรา", src: RES, h: "นับเองเมื่ออาจารย์ประทับตราให้" },
};
const conds = new Map(Object.entries(BUILTIN).map(([k, v]) => [k, { ...v }]));
const LESSON_ONLY = ["draw", "duel"], LEVELS = ["easy", "normal", "hard"];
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

const TAB_TYPES = { info: "ข้อมูลนักเรียน", study: "การเรียน", hq: "ภารกิจ", dil: "แต้มขยัน", notes: "โน้ตส่วนตัว", coll: "ของสะสม (ยังไม่มีหน้า)", other: "อื่นๆ (ยังไม่มีหน้า)" };
const WHO = { all: "ทุกคน", house: "มีบ้านแล้ว", y2: "ปี 2 ขึ้นไป", y5: "ปี 5 ขึ้นไป", admin: "เฉพาะแอดมิน (ทดสอบ)" };
const DEF_TABS = [
  { n: "ข้อมูลนักเรียน", t: "info", on: true, who: "all" },
  { n: "การเรียน", t: "study", on: true, who: "house" },
  { n: "ภารกิจ", t: "hq", on: true, who: "house" },
  { n: "แต้มขยัน", t: "dil", on: true, who: "house" },
  { n: "ของสะสม", t: "coll", on: false, who: "all" },
  { n: "อื่นๆ", t: "other", on: false, who: "all" },
];
const settings = store("settings", {});
function fixSettings() {
  const s = settings;
  if (!Array.isArray(s.tabs) || !s.tabs.length) s.tabs = DEF_TABS.map((t) => ({ ...t }));
  if (!s.v3) {   // v3.0.0 ครั้งเดียว: แต้มขยันแยกเป็นที่คั่นของตัวเอง · ที่คั่นเต็ม = แทนอันที่ปิดอยู่อันท้ายสุด
    s.v3 = true;
    const i = s.tabs.findIndex((t) => t && t.t === "hq");
    if (i >= 0 && s.tabs[i].n === "ภารกิจบ้าน") s.tabs[i].n = "ภารกิจ";
    if (i >= 0 && !s.tabs.some((t) => t && t.t === "dil")) {
      if (s.tabs.length >= MAX_TABS) { const k = s.tabs.map((t) => !!(t && t.on)).lastIndexOf(false); if (k >= 0) s.tabs.splice(k, 1); }
      if (s.tabs.length < MAX_TABS) s.tabs.splice(s.tabs.findIndex((t) => t && t.t === "hq") + 1, 0, { n: "แต้มขยัน", t: "dil", on: true, who: s.tabs.find((t) => t && t.t === "hq").who || "house" });
    }
  }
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
  // v2.0.0 แต้มขยัน: cap = แต้มบ้านจากภารกิจเดี่ยวต่อบ้านต่อวัน (0 = ไม่จำกัด) · min = ขั้นต่ำนักเรียนดีเด่น · cls = เข้าเรียนครั้งละ · clsMax = นับกี่คาบต่อสัปดาห์
  const dl = s.dil && typeof s.dil === "object" ? s.dil : {};
  s.dil = { cap: clampInt(dl.cap, 0, 100000, 200), min: clampInt(dl.min, 0, 100000, 600), cls: clampInt(dl.cls, 0, 1000, 40), clsMax: clampInt(dl.clsMax, 0, 50, 3), days: clampInt(dl.days, 1, 31, 30) };   // days = ประกาศนักเรียนดีเด่นอยู่บนบอร์ดกี่วัน
  if (!Array.isArray(s.subjects) || !s.subjects.length) s.subjects = DEFAULT_SUBJECTS.slice();
  s.subjects = [...new Set(s.subjects.map((x) => String(x || "").trim().slice(0, 40)).filter(Boolean))].slice(0, 40);
  if (!s.chapters || typeof s.chapters !== "object") s.chapters = {};
  if (!s.teachers || typeof s.teachers !== "object") s.teachers = {};
  for (const [k, t] of Object.entries(s.teachers)) { if (!t || typeof t !== "object") { delete s.teachers[k]; continue; } t.name = String(t.name || "?").slice(0, 60); t.subjects = Array.isArray(t.subjects) ? t.subjects.map(String).slice(0, 40) : []; }
  if (!s.rnd || typeof s.rnd !== "object") s.rnd = {};
  const snd = (s.cls && s.cls.snd) || {}, chase = (s.cls && s.cls.chase) || {};   // v1.5.0 ชื่อเสียงของเกม (Wwise) · "" = ปิด
  if (!s.cls || typeof s.cls !== "object") s.cls = {};   // คาบเรียน: เปิดสอนศาสตร์มืด · คาถาไหนอยู่วิชาไหน (ไม่มี = ค่าเริ่มต้น) · chase = วินาทีก่อนไฟแดงไล่ · roll = สุ่มคู่กี่วินาที
  s.cls = { chase: { easy: clampInt(chase.easy, 1, 30, 9), normal: clampInt(chase.normal, 1, 30, 6), hard: clampInt(chase.hard, 1, 30, 4) }, roll: clampInt(s.cls.roll, 0, 30, 10), dark: s.cls.dark === true, map: s.cls.map && typeof s.cls.map === "object" && !Array.isArray(s.cls.map) ? s.cls.map : {},
    snd: { table: sndName(snd.table, SND0.table), win: sndName(snd.win, SND0.win), lose: sndName(snd.lose, SND0.lose), hop: sndName(snd.hop, SND0.hop), pick: sndName(snd.pick, SND0.pick), sec: clampInt(snd.sec, 1, 60, SND0.sec) } };
  s.rnd.solo = { n: clampInt(s.rnd.solo && s.rnd.solo.n, 0, 20, 3), same: !!(s.rnd.solo && s.rnd.solo.same), norep: !(s.rnd.solo && s.rnd.solo.norep === false) };
  s.rnd.team = { n: clampInt(s.rnd.team && s.rnd.team.n, 0, 10, 1), same: true, norep: !(s.rnd.team && s.rnd.team.norep === false) };
  s.rnd.party = { n: clampInt(s.rnd.party && s.rnd.party.n, 0, 10, 2), same: true, norep: !(s.rnd.party && s.rnd.party.norep === false) };   // ขึ้นรอบใหม่พร้อมภารกิจร่วมของบ้าน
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
  for (const k of ["solo", "team", "party"]) { const r = ST.rnd[k]; ST.rnd[k] = { round: r && r.round || "", cur: Array.isArray(r && r.cur) ? r.cur : [], last: Array.isArray(r && r.last) ? r.last : [] }; }
  if (!ST.team || typeof ST.team !== "object") ST.team = {};
  if (!Array.isArray(ST.pend)) ST.pend = [];
  ST.runs = (Array.isArray(ST.runs) ? ST.runs : []).filter((r) => r && Array.isArray(r.keys) && r.names && r.q);   // ปาร์ตี้ที่กำลังทำภารกิจกลุ่ม
  if (!Array.isArray(ST.hist)) ST.hist = [];
  ST.seq = Math.max(1, Number(ST.seq) || 1);
  if (!ST.stars || typeof ST.stars !== "object") ST.stars = {};   // นักเรียนดีเด่น { "2026-12": { Gryffindor: { key, name, p } } }
  if (!ST.hday || typeof ST.hday !== "object" || !ST.hday.h) ST.hday = { r: "", h: {} };   // แต้มบ้านจากภารกิจเดี่ยววันนี้
}
fixState();
// ข้อมูลตัวละคร { "c<เลขตัวละคร>": { name, house, first, notes, stamps, sq, once, lq, pick, pts, owed, dil: { m, p, at }, dcw, dcs } }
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
/** ชื่อในเกมของตัวละคร (v1.7.0 หลังรีสตาร์ทก็ถามจาก hmp-core เองได้ ไม่ตกไปเป็นชื่อ Discord) */
function nameOf(p) {
  if (!p) return "ผู้เล่น";
  if (!charName.has(p.id)) { try { const ch = Imports.get("hmp-core").characters.active(p), n = nameFromCharacter(ch); if (n) charName.set(p.id, n); } catch { /* hmp-core ยังไม่พร้อม */ } }
  return charName.get(p.id) || String(p.nickname || "") || "ผู้เล่น";
}
/** ผู้เล่นออนไลน์จากเลขบนหัว หรือชื่อในเกม */
function findOnline(text, list = onlinePlayers()) {
  const q = String(text || "").trim().toLowerCase().replace(/^#/, ""); if (!q) return null;
  if (/^\d+$/.test(q)) return list.find((p) => String(sidOf(p)) === q) || null;
  const nm = (p) => nameOf(p).toLowerCase();
  return list.find((p) => nm(p) === q) || list.find((p) => nm(p).startsWith(q)) || list.find((p) => nm(p).includes(q)) || null;
}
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
const monthKey = (now = Date.now()) => new Date(now + settings.tz * 3600000).toISOString().slice(0, 7);
const weekSet = (now = Date.now()) => (((Number(weekRound(now).slice(1)) % 2) + 2) % 2) + 1;   // ภารกิจรายสัปดาห์ชุด 1 / 2 สลับกัน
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
const RW_TYPES = ["hp", "dp", "sickle", "galleon", "item"];   // dp = แต้มขยัน (v2.0.0)
function cleanReward(list, cap) {
  const out = [];
  for (const r of Array.isArray(list) ? list.slice(0, 8) : []) {
    if (!r || !RW_TYPES.includes(r.t)) continue;
    let n = clampInt(r.n, 1, 1000000, 0);
    if (!n) continue;
    if (cap) { const c = Number(r.t === "item" ? cap.item : cap[r.t]) || 0; n = Math.min(n, c); if (!n) continue; }
    if (r.t === "item") { const id = String(r.id || "").trim(); if (!/^[a-z0-9_]{2,40}$/.test(id)) continue; out.push({ t: "item", id, n }); }
    else out.push({ t: r.t, n });
  }
  return out;
}
const cleanArea = (v) => String(v || "").replace(/[^A-Za-z0-9_]/g, "").slice(0, 40);
function cleanPlace(p) {
  if (!p || typeof p !== "object" || !Number.isFinite(Number(p.x))) return null;
  const o = { x: Number(p.x), y: Number(p.y) || 0, z: Number(p.z) || 0, r: clampInt(p.r, 1, 500, 5), label: String(p.label || "").slice(0, 40), world: Number(p.world) || 0 }, a = cleanArea(p.area);
  if (a) o.area = a;
  return o;
}
const placeKey = (p) => p.area || `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)}`;
/** จุดบนแผนที่ที่แอดมินอนุมัติแล้ว (sixski-warp 1.5.0+) */
function warpApi() { const a = getApi("sixski-warp"); return a && typeof a.areas === "function" && typeof a.inArea === "function" ? a : null; }
function areaList() { try { const a = warpApi(); return a ? a.areas() : []; } catch { return []; } }
const placeName = (p) => { const a = p && p.area ? areaList().find((x) => x.id === p.area) : null; return (a && a.name) || (p && p.label) || "จุดที่กำหนด"; };
function cleanQuest(p, old, cap) {
  const q = { ...(old || {}) };
  q.kind = p.kind === "team" || p.kind === "party" ? p.kind : (old && old.kind) || "solo";
  if (q.kind === "party") { q.pmin = clampInt(p.pmin, 2, 20, 2); q.pmax = Math.max(q.pmin, clampInt(p.pmax, 2, 20, 4)); }   // v3.0.0 ปาร์ตี้กี่คนถึงทำได้
  q.name = String(p.name || "").trim().slice(0, 80) || "ภารกิจใหม่";
  q.desc = String(p.desc || "").slice(0, 300);
  q.house = HOUSES.includes(p.house) ? p.house : "";
  q.year = clampInt(p.year, 1, 7, 1);
  const type = conds.has(String(p.cond && p.cond.type)) ? String(p.cond.type) : "manual";
  const c = p.cond || {};
  q.cond = { type, v: String(c.v || "").trim().slice(0, 60), n: clampInt(c.n, 1, 100000, 1) };
  if (c.place && typeof c.place === "object" && Number.isFinite(Number(c.place.x))) {
    q.cond.place = cleanPlace(c.place);
  }
  if (type === "place" && !q.cond.place) q.cond.place = null;
  // v3.1.0 ภารกิจเดี่ยวไปหลายที่ (ที่ไหนก่อนก็ได้) · area = จุดจากหน้า "สถานที่" ของแอดมิน
  if (type === "place" && q.kind === "solo" && Array.isArray(c.places)) {
    const seen = new Set(), l = c.places.slice(0, 10).map((x) => cleanPlace(x)).filter((x) => x && !seen.has(placeKey(x)) && seen.add(placeKey(x)));
    if (l.length) { q.cond.place = l[0]; if (l.length > 1) q.cond.places = l; q.cond.n = l.length; }
  }
  // v1.7.0 lv = ความยากมินิเกม · win = ต้องชนะถึงนับ · size = เวที · ok = ผ่านเลย / รออาจารย์อนุมัติ
  if (type === "draw") q.cond = { type, v: /^(spell|talent):\w{1,40}$/.test(q.cond.v) ? q.cond.v : "", n: 1, lv: LEVELS.includes(c.lv) ? c.lv : "normal", ok: c.ok === "teacher" ? "teacher" : "auto", en: String(c.en || "").slice(0, 60) };
  if (type === "duel") q.cond = { type, v: "", n: Math.min(50, q.cond.n), win: !!c.win, size: c.size === "short" ? "short" : "long", ok: c.ok === "teacher" ? "teacher" : "auto" };
  q.rw = cleanReward(p.rw, cap);
  q.time = TIMES.includes(p.time) ? p.time : "always";
  q.end = /^\d{4}-\d{2}-\d{2}$/.test(String(p.end || "")) ? String(p.end) : "";
  q.repeat = !!p.repeat;
  if (p.wk !== undefined) q.wk = clampInt(p.wk, 0, 2, 0);   // รายสัปดาห์: 0 = ทุกสัปดาห์ · 1 / 2 = สลับสัปดาห์เว้นสัปดาห์
  q.pool = !!p.pool;
  q.teamRw = p.teamRw === "helpers" ? "helpers" : "house";
  q.on = p.on !== false;
  if (p.lesson !== undefined) q.lesson = !!p.lesson;
  if (LESSON_ONLY.includes(type)) Object.assign(q, { lesson: true, kind: "solo", pool: false });
  return q;
}
const goalOf = (q) => Math.max(1, Number(q.cond && q.cond.n) || 1);
const condName = (t) => (conds.get(t) || { n: t }).n;
function rwText(rw) {
  if (!rw || !rw.length) return "-";
  const b = bag();
  return rw.map((r) => r.t === "hp" ? `${r.n} แต้มบ้าน` : r.t === "dp" ? `${r.n} แต้มขยัน` : r.t === "sickle" ? `${r.n} ${(b && b.currency && b.currency()) || "ซิกเกิ้ล"}` : r.t === "galleon" ? `${r.n} ${(b && b.galleonName && b.galleonName()) || "เกลเลียน"}` : `${itemLabel(r.id)} ×${r.n}`).join(" + ");
}
// v2.0.0 เป้าเป็นทั้งหมวด: "cat:food" หรือหลายหมวด "cat:food,drink"
const catIds = (v) => (/^cat:/.test(String(v || "")) ? String(v).slice(4).toLowerCase().split(",").filter(Boolean) : null);
function catList() { const b = bag(); try { return (b && typeof b.categories === "function" && b.categories()) || []; } catch { return []; } }
function catItems(v) { const c = catIds(v), b = bag(); if (!c || !b) return []; try { return b.items().filter((i) => c.includes(String(i.category || "").toLowerCase())); } catch { return []; } }
function itemLabel(id) { const cs = catIds(id); if (cs) { const all = catList(); return cs.map((c) => `หมวด${(all.find((x) => x.id === c) || { label: c }).label}`).join("หรือ"); } const b = bag(); try { return (b && b.itemLabel(id)) || id; } catch { return id; } }
/** ชื่อไทยของเป้าที่เป็นรหัส (เช่น hatch › ฟักไข่) */
const V_TH = { hatch: "ฟักไข่", feed: "ให้อาหาร", play: "เล่นด้วย", brush: "แปรงขน", collect: "เก็บของจากสัตว์", breakfast: "มื้อเช้า", dinner: "มื้อเย็น" };
function optLabel(d, v) { try { const o = typeof d.options === "function" ? (d.options() || []).find((x) => x && x.id !== undefined && String(x.id) === v) : null; if (o && o.label) return String(o.label); } catch { /* ไม่เป็นไร */ } return ownProp(V_TH, v) ? V_TH[v] : v; }
function condText(q) {
  const c = q.cond || {}, d = conds.get(c.type) || { n: c.type, unit: "ครั้ง", tgt: "none" };
  if (c.type === "manual") return "รอแอดมิน/อาจารย์ยืนยัน";
  const wait = c.ok === "teacher" ? " · รออาจารย์อนุมัติ" : "";
  if (c.type === "draw") return `วาด ${c.en || "คาถา"} ให้ผ่าน${wait}`;
  if (c.type === "duel") return `${c.win ? "ชนะดวลเวท" : "ดวลเวท"} ${goalOf(q)} ครั้ง${wait}`;
  const what = c.v ? ` ${d.tgt === "item" ? itemLabel(c.v) : optLabel(d, c.v)}` : "";
  if (c.places) return `ไปให้ครบ ${c.places.length} ที่: ${c.places.map(placeName).join(" ")}`;
  if (c.type === "place") return `ไปถึง ${placeName(c.place)}${q.kind === "team" ? ` ${goalOf(q)} คน` : ""}`;
  if (c.type === "online") return `${c.place ? `อยู่ที่ ${placeName(c.place)}` : "ออนไลน์"}${q.kind === "party" ? "พร้อมกัน" : ""} ${goalOf(q)} นาที`;
  if (c.type === "dine" && q.kind === "party") return `${d.n}${what}พร้อมกัน ${goalOf(q)} นาที`;
  return `${d.n}${what} ${q.kind === "party" ? "รวมกัน " : ""}${goalOf(q)} ${d.unit || "ครั้ง"}`;
}

// รอบของภารกิจ (ข้อมูลรอบเก่า = เริ่มใหม่)
function roundOf(q, now = Date.now()) {
  if (q.pool) return q.kind === "solo" ? dayRound(now) : weekRound(now);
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
  const want = kind === "solo" ? dayRound() : weekRound();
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

/** v3.0.0 ภารกิจกลุ่มของสัปดาห์นี้ */
function activeParty() {
  const now = Date.now();
  return Object.values(QDB.list).filter((q) => q.kind === "party" && q.on !== false && !expired(q, now) && (q.pool ? ST.rnd.party.cur.includes(q.id) : true));
}
/** ภารกิจเดี่ยวที่ผู้เล่นคนนี้เห็นตอนนี้ */
function activeSolo(r, h, y) {
  if (!h) return [];
  const picks = soloPicks(r);
  const now = Date.now();
  return Object.values(QDB.list).filter((q) => q.kind === "solo" && !q.lesson && q.on !== false && (!q.house || q.house === h) && yearOk(q, y) && !expired(q, now) && !(q.wk && q.time === "weekly" && !q.pool && q.wk !== weekSet(now))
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
/** v2.0.0 แต้มบ้านจากภารกิจเดี่ยว: วันนี้บ้านนี้รับได้อีกเท่าไร */
function houseRoom(h) {
  const cap = settings.dil.cap, r = dayRound();
  if (ST.hday.r !== r) ST.hday = { r, h: {} };
  return cap ? Math.max(0, cap - (Number(ST.hday.h[h]) || 0)) : Infinity;
}
// ---- แต้มขยัน / นักเรียนดีเด่น (v2.0.0) ----
const dilOf = (r, m = monthKey()) => (r && r.dil && r.dil.m === m ? Number(r.dil.p) || 0 : 0);
function addDil(key, n) {
  const rec = PL[key]; if (!rec || !(n > 0)) return;
  monthTick();   // ขึ้นเดือนใหม่พอดี: สรุปเดือนเก่าก่อน แต้มเดิมจะได้ไม่หาย
  const m = monthKey();
  if (!rec.dil || rec.dil.m !== m) rec.dil = { m, p: 0, at: 0 };
  rec.dil.p += n; rec.dil.at = Date.now();
  save("players");
}
/** อันดับแต้มขยันของบ้าน (เท่ากัน = คนที่ถึงก่อนอยู่บน) */
function dilRank(h, m = monthKey()) {
  return Object.entries(PL).filter(([, r]) => r && r.house === h && dilOf(r, m) > 0).map(([key, r]) => ({ key, name: r.name, p: dilOf(r, m), at: Number(r.dil.at) || 0 })).sort((a, b) => b.p - a.p || a.at - b.at);
}
const TH_MON = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const monthText = (m) => `${TH_MON[Number(String(m).slice(5)) - 1] || m} ${String(m).slice(0, 4)}`;
/** ขึ้นเดือนใหม่: ประกาศนักเรียนดีเด่นของเดือนที่แล้ว บ้านละ 1 คน */
function monthTick() {
  const m = monthKey();
  if (ST.month === m) return false;
  const old = ST.month; ST.month = m; save("state");
  if (!old || old > m) return false;
  const win = {};
  for (const h of HOUSES) { const t = dilRank(h, old)[0]; if (t && t.p >= settings.dil.min) win[h] = { key: t.key, name: t.name, p: t.p }; }
  ST.stars[old] = win;
  for (const k of Object.keys(ST.stars).sort().slice(0, -12)) delete ST.stars[k];
  for (const [h, w] of Object.entries(win)) {
    addLog({ key: w.key, name: w.name, h, q: `นักเรียนดีเด่น ${monthText(old)}`, kind: "star", st: "done", rw: `${w.p} แต้มขยัน`, by: "ระบบ" });
    alog("quest", null, null, { msg: `นักเรียนดีเด่น ${monthText(old)} บ้าน${HOUSE_TH[h]}: ${w.name} (${w.p} แต้มขยัน)` });
  }
  if (Object.keys(win).length) for (const p of onlinePlayers()) toast(p, `🏅 นักเรียนดีเด่น ${monthText(old)}: ${Object.entries(win).map(([h, w]) => `${w.name} (${HOUSE_TH[h]})`).join(" · ")}`);
  if (Object.keys(win).length) { ST.post = old; postStars(); }
  for (const p of onlinePlayers()) pushBook(p);
  return true;
}
/** v3.0.0 ประกาศนักเรียนดีเด่นบนบอร์ด HOGWARTS (ส่วนรวม) เดือนละ 1 แผ่น · บอร์ดยังไม่เปิด = ค้างไว้ ลองใหม่เอง */
const boardApi = () => { const b = getApi("Portkey_Board"); return b && typeof b.notice === "function" ? b : null; };
function postStars() {
  const m = ST.post, win = m && ST.stars[m]; if (!m) return false;
  if (win) {
    const b = boardApi(); if (!b) return false;
    const text = HOUSES.map((h) => `${HOUSE_TH[h]}: ${win[h] ? `${win[h].name} (${win[h].p} แต้มขยัน)` : "ยังไม่มีผู้ได้"}`).join("\n");
    try { if (!b.notice("stars", { title: `นักเรียนดีเด่น ${monthText(m)}`, text, days: settings.dil.days })) return false; } catch (e) { console.warn(`[${RES}] board notice failed: ${e && e.message}`); return false; }
  }
  delete ST.post; save("state");
  return true;
}
/** เข้าเรียนกับอาจารย์ (ได้ตราประทับ): บทละครั้งเดียว ไม่เกิน clsMax คาบต่อสัปดาห์ คืนแต้มที่ได้ */
function classDil(key, r, sub, ch) {
  const D = settings.dil, id = `${sub}|${ch}`, w = weekRound();
  if (!r.dcs || typeof r.dcs !== "object") r.dcs = {};
  if (!r.dcw || r.dcw.w !== w) r.dcw = { w, n: 0 };
  if (!D.cls || r.dcs[id] || r.dcw.n >= D.clsMax) return 0;
  r.dcs[id] = Date.now(); r.dcw.n++;
  addDil(key, D.cls);
  return D.cls;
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
  let owed = 0, cut = 0;
  for (const r of rw) {
    if (r.t === "hp") {
      if (opts.noHouse) continue;
      rec.pts += r.n;
      const n = opts.cap ? Math.min(r.n, houseRoom(rec.house)) : r.n;
      cut += r.n - n;
      if (awardHouse(rec.house, n, `${why.ref}:${key}`, why.text) && opts.cap) { ST.hday.h[rec.house] = (Number(ST.hday.h[rec.house]) || 0) + n; save("state"); }
      continue;
    }
    if (r.t === "dp") { addDil(key, r.n); continue; }
    if (!payOne(player, rec, r)) { rec.owed.push({ ...r, why: why.text, at: Date.now() }); owed++; }
  }
  if (rec.owed.length > 50) rec.owed.splice(0, rec.owed.length - 50);
  save("players");
  if (player && owed) toast(player, `🎁 กระเป๋าเต็มหรือยังไม่พร้อม: รางวัล ${owed} อย่างจะเข้าให้เองเมื่อมีที่ว่าง`, false);
  if (player && cut) toast(player, `🏰 วันนี้บ้านได้แต้มจากภารกิจครบ ${settings.dil.cap} แล้ว รางวัลอื่นของคุณได้ครบเหมือนเดิม`);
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
  if (catIds(cond.v)) return catItems(cond.v).some((i) => i.id === data.id || i.id === data.item);
  const v = String(cond.v).toLowerCase();
  return [data.id, data.name, data.item].some((x) => x !== undefined && x !== null && String(x).toLowerCase() === v);
}
/** v1.9.0 Log ของเว็บ: ใครทำภารกิจอะไรเสร็จ */
const doneLog = (player, name, key, quest, kind, rw, by) => alog("questDone", player, null, { name, who: key || "", quest, kind, reward: rwText(rw), by: by && by !== "ระบบ" ? `ให้ผ่านโดย ${by}` : "" });
function finishSolo(player, rec, q, by) {
  const s = soloRec(rec, q);
  s.done = Date.now(); s.c = Math.max(s.c, goalOf(q));
  rec.once[q.id] = s.done;
  const key = keyOf(player) || Object.keys(PL).find((k) => PL[k] === rec);
  grant(key, q.rw, { ref: `solo:${q.id}:${s.r}:${s.done}`, text: q.name }, { cap: true });
  addLog({ key, name: rec.name, h: rec.house, q: q.name, kind: "solo", st: "done", rw: rwText(q.rw), by: by || "ระบบ" });
  doneLog(player, rec.name, key, q.name, "ภารกิจเดี่ยว", q.rw, by);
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
  doneLog(null, `บ้าน${HOUSE_TH[h] || h}`, "", q.name, `ภารกิจร่วมของบ้าน ช่วยกัน ${helpers.length} คน`, q.rw);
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
  for (const p of onlinePlayers()) if (p !== player && houseOf(p) === h) pushHud(p);   // คนอื่นในบ้านที่ปักข้อนี้ไว้บนจอ
  return true;
}
function finishLesson(player, key, rec, L, by) {
  const x = lessonRec(rec, L.sub, L.ch, L.q.id);
  if (x.done) return false;
  x.done = Date.now(); x.c = Math.max(x.c, goalOf(L.q)); delete x.wait;
  grant(key, L.q.rw, { ref: `lesson:${L.sub}:${L.ch}:${L.q.id}`, text: L.q.name });
  addLog({ key, name: rec.name, h: rec.house, q: `${L.q.name} (${L.sub} บท ${L.ch})`, kind: "lesson", st: "done", rw: rwText(L.q.rw), by: by || "ระบบ" });
  doneLog(player, rec.name, key, L.q.name, `บทเรียน ${L.sub} บท ${L.ch}`, L.q.rw, by);
  if (player) toast(player, `✅ ภารกิจบทเรียนสำเร็จ: ${L.q.name}${(Number(rec.stamps[L.sub]) || 0) >= L.ch && chapterDone(rec, L.sub, L.ch) ? ` · ผ่าน ${L.sub} บท ${L.ch} แล้ว (+1 หน่วยกิต)` : ""}`);
  save("players");
  if (player) giveSpells(player);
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
  if (!player || !conds.has(type) || type === "manual" || type === "place" || LESSON_ONLY.includes(type)) return 0;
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
  hit += party.hit(player, n, (q) => q.cond.type === type && match(q.cond, d));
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
/** จุดจากหน้า "สถานที่" ใช้ตำแหน่งล่าสุดที่แอดมินตั้ง · จุดนั้นไม่มีแล้วหรือระบบปิดอยู่ = ใช้พิกัดที่จำไว้ */
function atPlace(p, pos, pl) {
  if (pl && pl.area) { try { const a = warpApi(), r = a ? a.inArea(p, pl.area) : null; if (typeof r === "boolean") return r; } catch { /* ใช้พิกัดที่จำไว้ */ } }
  return inPlace(pos, pl);
}
/** ไปถึงที่ใหม่กี่ที่: s.at = ที่ที่ไปมาแล้วของรอบนี้ */
function reach(p, pos, q, s) {
  if (!q.cond.places) return atPlace(p, pos, q.cond.place) ? goalOf(q) : 0;
  if (s.done) return 0;
  const keys = q.cond.places.map(placeKey), old = (Array.isArray(s.at) ? s.at : []).filter((k) => keys.includes(k));
  const add = q.cond.places.filter((pl) => !old.includes(placeKey(pl)) && atPlace(p, pos, pl)).map(placeKey);
  if (add.length) { s.at = old.concat(add); s.c = old.length; }   // นับจากที่ที่ไปจริง แม้แอดมินเปลี่ยนรายการกลางทาง
  return add.length;
}
function inPlace(pos, pl) { return !!(pos && pl && (Number(pl.world) || 0) === pos.world && Math.hypot(pos.x - pl.x, pos.y - pl.y, pos.z - pl.z) <= pl.r * 100); }
function placeTick() {
  for (const p of onlinePlayers()) {
    const key = keyOf(p), rec = key && PL[key] ? recOf(p) : null;
    if (!rec) continue;
    const h = houseOf(p), pos = posOf(p);
    if (!pos) continue;
    let hit = 0;
    for (const q of activeSolo(rec, h, yearOf(p))) if (q.cond.type === "place") { const n = reach(p, pos, q, soloRec(rec, q)); if (n && addSolo(p, rec, q, n)) hit++; }
    for (const q of activeTeam(h)) if (q.cond.type === "place" && atPlace(p, pos, q.cond.place) && addTeam(p, h, q, 1, true)) hit++;
    for (const L of activeLessons(rec)) if (L.q.cond.type === "place") { const n = reach(p, pos, L.q, lessonRec(rec, L.sub, L.ch, L.q.id)); if (n && addLesson(p, key, rec, L, n)) hit++; }
    if (hit) pushBook(p);
  }
}
function minuteTick() {
  for (const p of onlinePlayers()) {
    const key = keyOf(p), rec = key ? recOf(p) : null;
    if (!rec) continue;
    const h = houseOf(p), pos = posOf(p);
    const ok = (c) => !c.place || atPlace(p, pos, c.place);
    let hit = 0;
    for (const q of activeSolo(rec, h, yearOf(p))) if (q.cond.type === "online" && ok(q.cond) && addSolo(p, rec, q, 1)) hit++;
    for (const q of activeTeam(h)) if (q.cond.type === "online" && ok(q.cond) && addTeam(p, h, q, 1)) hit++;
    for (const L of activeLessons(rec)) if (L.q.cond.type === "online" && ok(L.q.cond) && addLesson(p, key, rec, L, 1)) hit++;
    hit += party.hit(p, 1, (q) => q.cond.type === "online" && ok(q.cond));
    if (hit) pushBook(p);
    if (rec.owed.length) payOwed(p);
    giveSpells(p);
  }
}
/** ขึ้นรอบใหม่: สุ่มใหม่ · ภารกิจรอบเก่าที่ทำค้างไว้ลงบันทึกว่าไม่สำเร็จ แล้วล้างทิ้ง */
let lastDay = "", lastWeek = "";
function rollover(force) {
  const d = dayRound(), w = weekRound();
  if (!force && d === lastDay && w === lastWeek) return false;
  lastDay = d; lastWeek = w;
  roll("solo"); roll("team"); roll("party");
  party.tick();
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
const grpOf = (q) => (q.pool || q.time === "daily" ? "day" : q.time === "weekly" ? "week" : q.grp === "new" || q.grp === "rare" ? q.grp : "etc");
/** ได้แต้มขยันจากอะไรบ้าง (ค่าที่ใช้บ่อยสุดของแต่ละกลุ่ม ตามภารกิจที่เปิดอยู่จริง) */
function dilHow() {
  const seen = {};
  for (const q of Object.values(QDB.list)) {
    if (q.on === false || q.lesson || q.kind === "team") continue;
    const n = q.rw.filter((r) => r.t === "dp").reduce((a, r) => a + r.n, 0); if (!n) continue;
    const g = q.kind === "party" ? "party" : grpOf(q); (seen[g] = seen[g] || {})[n] = (seen[g][n] || 0) + 1;
  }
  const out = [["day", "ภารกิจรายวัน"], ["week", "ภารกิจรายสัปดาห์"], ["party", "ภารกิจกลุ่ม"], ["rare", "ของหายาก"], ["new", "ภารกิจคนใหม่"], ["etc", "ภารกิจทั่วไป"]].filter(([g]) => seen[g]).map(([g, n]) => [`${n} ข้อละ`, Number(Object.entries(seen[g]).sort((a, b) => b[1] - a[1])[0][0])]);
  if (settings.dil.cls && settings.dil.clsMax) out.push([`เข้าเรียนกับอาจารย์ (${settings.dil.clsMax} คาบ/สัปดาห์)`, settings.dil.cls]);
  return out;
}
/** ชื่อ · ต้องทำอะไร · ทำไปเท่าไร ของ 1 ภารกิจ (ใช้ทั้งในสมุดและกล่องบนจอ) */
function questLine(key, rec, h, q) {
  const s = q.kind === "team" ? ST.team[teamKey(q, h)] || { c: 0, done: 0 } : q.kind === "party" ? party.questOf(key, rec, q) : soloRec(rec, q);
  return { id: q.id, name: q.name, text: condText(q), c: s.c, g: goalOf(q), done: !!s.done };
}
// ---- v3.0.0 ภารกิจบนจอ: rec.hud = { pins: [ภารกิจ], x, y (0-1 ของที่ว่างบนจอ), min } จำแยกตามตัวละคร ----
const MAX_PINS = 5;
const hudRec = (rec) => { if (!rec.hud || typeof rec.hud !== "object") rec.hud = {}; if (!Array.isArray(rec.hud.pins)) rec.hud.pins = []; return rec.hud; };
/** ภารกิจที่ปักไว้ · ข้อที่ไม่มีแล้ว หรือเสร็จตั้งแต่วันก่อน เอาออกให้เอง */
function pinsOf(player, rec, h = houseOf(player), y = yearOf(player)) {
  const H = hudRec(rec), key = keyOf(player); if (!H.pins.length || !h) return [];
  const can = new Map([...activeSolo(rec, h, y), ...activeTeam(h), ...activeParty()].map((q) => [q.id, q])), today = dayRound(), out = [];
  for (const id of H.pins) {
    const q = can.get(id); if (!q) continue;
    const at = q.kind === "team" ? (ST.team[teamKey(q, h)] || {}).done : q.kind === "party" ? party.questOf(key, rec, q).done : soloRec(rec, q).done;
    if (at && dayRound(at) !== today) continue;
    out.push(questLine(key, rec, h, q));
  }
  if (out.length !== H.pins.length) { H.pins = out.map((q) => q.id); save("players"); }
  return out;
}
const hudSent = new Map(), hudTimers = new Map();   // player.id -> ข้อความล่าสุดที่ส่ง (ไม่เปลี่ยน = ไม่ส่งซ้ำ)
function sendHud(player, force) {
  const rec = keyOf(player) ? recOf(player) : null; if (!rec) return;
  const pins = pinsOf(player, rec), H = rec.hud, js = JSON.stringify({ pins, x: H.x, y: H.y, min: !!H.min }), old = hudSent.get(player.id);
  if (!force && (js === old || (!pins.length && !old))) return;
  hudSent.set(player.id, js); send(player, "pkbook:hud", JSON.parse(js));
}
function pushHud(player) {
  if (!player || hudTimers.has(player.id)) return;
  hudTimers.set(player.id, setTimeout(() => { hudTimers.delete(player.id); sendHud(player); }, 250));
}
function bookView(player) {
  const key = keyOf(player), rec = recOf(player);
  if (!key || !rec) return null;
  const h = houseOf(player), y = yearOf(player), d = dorm();
  const ctx = { h, y, admin: can(player, "settings") || can(player, "quests") };
  // ภารกิจครั้งเดียวที่ทำเสร็จแล้ว หายจากสมุดเมื่อขึ้นวันใหม่ · ภารกิจคนใหม่หายทันที (v3.0.0) · เรียงตามกลุ่ม
  const today = dayRound(), GO = ["day", "week", "new", "etc", "rare"];
  const pins = pinsOf(player, rec, h, y), pinned = (id) => pins.some((q) => q.id === id);
  /** ส่งของแบบทั้งหมวด: ของในกระเป๋าที่ส่งได้ */
  const optsOf = (q) => { const b = bag(); if (q.cond.type !== "give" || !b || !catIds(q.cond.v)) return undefined; return catItems(q.cond.v).map((i) => ({ id: i.id, label: i.label, n: Number(b.count(player, i.id)) || 0 })).filter((i) => i.n > 0).slice(0, 12); };
  const mine = h ? subjectsOf(player) : [];
  const subs = mine.map((s) => {
    const n = Number(rec.stamps[s]) || 0, tot = nCh(s), pd = pendingOf(rec, s);
    const cur = Math.min(tot, n + (pd.length ? 0 : 1));
    const qs = [];
    const chs = pd.slice(); if (n > 0 && !chs.includes(n)) chs.push(n);
    if (n < tot) chs.push(n + 1);   // v1.7.0 บทถัดไป: เห็นเฉพาะภารกิจวาด / ดวล (ทำในคาบได้ก่อนได้ตรา)
    for (const c of chs) for (const id of lessonIds(s, c)) {
      const q = QDB.list[id], only = LESSON_ONLY.includes(q.cond.type); if (c > n && !only) continue;
      const x = rec.lq[lqKey(s, c, id)] || { c: 0, done: 0 };
      qs.push({ id, ch: c, name: q.name, text: condText(q) + (!only ? "" : x.wait ? " · ส่งแล้ว รอตรวจ" : x.done ? (c > n ? " · รอตราประทับ" : "") : " · ทำในคาบที่อาจารย์เปิด"), c: x.c, g: goalOf(q), done: !!x.done, opts: optsOf(q), give: q.cond.type === "give", manual: q.cond.type === "manual", asked: ST.pend.some((p) => p.key === key && p.qid === id && p.lesson === `${s}|${c}`) });
    }
    return { name: s, stamps: n, total: tot, passed: passedOf(rec, s), pend: pd, quests: qs, cur };
  });
  const asked = (id) => ST.pend.some((p) => p.key === key && p.qid === id && !p.lesson);
  const item = (q) => ({ ...questLine(key, rec, h, q), pin: pinned(q.id), desc: q.desc, rw: rwText(q.rw), hp: q.rw.filter((r) => r.t === "hp").reduce((a, r) => a + r.n, 0), opts: optsOf(q), give: q.cond.type === "give", manual: q.cond.type === "manual", asked: asked(q.id) });
  const solo = activeSolo(rec, h, y).filter((q) => { const s = soloRec(rec, q); return !(s.done && (grpOf(q) === "new" || (s.r === "a" && dayRound(s.done) !== today))); }).sort((a, b) => GO.indexOf(grpOf(a)) - GO.indexOf(grpOf(b)))
    .map((q) => ({ ...item(q), grp: grpOf(q), time: q.time, pool: !!q.pool }));
  const team = activeTeam(h).map((q) => ({ ...item(q), mine: Number((ST.team[teamKey(q, h)] || { helpers: {} }).helpers[key]) || 0 }));
  const group = h ? activeParty().map((q) => ({ ...item(q), grp: "party", note: party.questOf(key, rec, q).note })) : [];
  const mon = monthKey(), rank = h ? dilRank(h, mon) : [];
  let sortedAt = 0; try { sortedAt = d && typeof d.sortedAt === "function" ? Number(d.sortedAt(player)) || 0 : 0; } catch { sortedAt = 0; }
  const pw = srcCall("passwordOf", player);
  if (!rec.seen) rec.seen = Date.now();
  return {
    v: VERSION,
    tabs: settings.tabs.filter((t) => tabSees(t, ctx)).map((t) => ({ n: t.n, t: t.t })),
    name: rec.name || nameOf(player), house: h, houseTh: h ? HOUSE_TH[h] : "", year: yearText(y), wand: wandOf(player), pts: rec.pts, credits: creditsOf(rec),
    dil: { me: dilOf(rec, mon), rank: rank.findIndex((x) => x.key === key) + 1, month: monthText(mon), how: dilHow() },
    pins, maxPins: MAX_PINS, party: h ? party.view(player, key) : null,
    password: pw ? String(pw).slice(0, 40) : "", first: rec.first, sorted: sortedAt, registered: hasSrc("subjectsOf"), subjects: subs, solo, team, group, notes: rec.notes, limit: settings.limit, look: settings.look, snds: sndMap,
  };
}
const openBooks = new Set();   // player.id ที่เปิดสมุดอยู่
const pushTimers = new Map();
function pushBook(player) {
  pushHud(player);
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
  close(player) { openBooks.delete(player.id); bookStamp.delete(player.id); },
  /** v3.0.0 ภารกิจบนจอ: ปัก / เอาออก */
  pin(player, d) {
    const rec = recOf(player), h = houseOf(player); if (!rec || !h) return;
    const H = hudRec(rec); pinsOf(player, rec, h);
    if (H.pins.includes(d.qid)) H.pins = H.pins.filter((id) => id !== d.qid);
    else {
      if (![...activeSolo(rec, h, yearOf(player)), ...activeTeam(h), ...activeParty()].some((q) => q.id === d.qid)) return pushBook(player);
      if (H.pins.length >= MAX_PINS) return toast(player, `แสดงบนจอได้พร้อมกัน ${MAX_PINS} ข้อ เอาข้ออื่นออกก่อน`, false);
      H.pins.push(d.qid);
    }
    save("players"); pushBook(player);
  },
  /** กล่องบนจอ: ตำแหน่ง และหุบ/กาง */
  hud(player, d) {
    const rec = recOf(player); if (!rec) return;
    const H = hudRec(rec), at = (v) => (typeof v === "number" && v >= 0 && v <= 1 ? Math.round(v * 10000) / 10000 : undefined), x = at(d.x), y = at(d.y);
    if (x !== undefined && y !== undefined) { H.x = x; H.y = y; }
    H.min = !!d.min; save("players");
    hudSent.set(player.id, JSON.stringify({ pins: pinsOf(player, rec), x: H.x, y: H.y, min: H.min }));
  },
  hello(player) { sendHud(player, true); },
  start(player) { if (houseOf(player)) party.start(player); },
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
    let id = q.cond.v;
    if (catIds(id)) {   // v2.0.0 ทั้งหมวด: ผู้เล่นเลือกเองว่าจะส่งชิ้นไหน
      const can = catItems(id).map((i) => i.id).filter((i) => (Number(b.count(player, i)) || 0) > 0);
      if (!can.length) return toast(player, `ไม่มีของใน${itemLabel(id)}ในกระเป๋า`, false);
      if (d.item ? !can.includes(d.item) : can.length > 1) { pushBook(player); return toast(player, "เลือกก่อนว่าจะส่งของชิ้นไหน", false); }
      id = d.item || can[0];
    }
    const need = goalOf(q) - cur.c, have = Number(b.count(player, id)) || 0, n = Math.min(need, have);
    if (n <= 0) return toast(player, `ไม่มี ${itemLabel(id)} ในกระเป๋า`, false);
    if (!b.take(player, id, n)) return toast(player, "หักของจากกระเป๋าไม่ได้", false);
    if (L) addLesson(player, key, rec, L, n); else if (q.kind === "team") addTeam(player, h, q, n); else addSolo(player, rec, q, n);
    toast(player, `📦 ส่ง ${itemLabel(id)} ×${n} แล้ว`);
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
  fn(player, { qid: String(d.qid || "").slice(0, 20), lesson: d.lesson ? String(d.lesson).slice(0, 60) : "", text: d.text, item: d.item ? String(d.item).slice(0, 40) : "", x: d.x, y: d.y, min: d.min === true });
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
  return [...conds.entries()].map(([k, v]) => ({ k, n: v.n, tgt: v.tgt, unit: v.unit || "ครั้ง", h: v.h || "", src: v.src || "", lesson: !!v.lesson, seen: condSeen[k] || 0,
    opts: typeof v.options === "function" ? (() => { try { return (v.options() || []).slice(0, 300).map((o) => (typeof o === "object" ? { id: String(o.id), label: String(o.label || o.id) } : { id: String(o), label: String(o) })); } catch { return []; } })() : [] }));
}
function itemList() { const b = bag(); try { return b ? b.items().slice(0, 2000).map((i) => ({ id: i.id, label: i.label })) : []; } catch { return []; } }
/** หมวดไอเท็ม (เลือกได้ในเงื่อนไข) + อาหารหรือเครื่องดื่มรวมกัน */
function catOpts() { const c = catList().map((x) => ({ id: `cat:${x.id}`, label: `ทั้งหมวด ${x.label}` })), ids = catList().map((x) => x.id); if (ids.includes("food") && ids.includes("drink")) c.push({ id: "cat:food,drink", label: "ทั้งหมวดอาหารและเครื่องดื่ม" }); return c; }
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
    version: VERSION, subjects: subjects(), quests: Object.values(QDB.list).map(qView), conds: condList(), areas: areaList(), skills: clsItems().map(skillView), chase: settings.cls.chase, items: itemList(), cats: catOpts(), dpOk: true, weekSet: weekSet(), houses: HOUSES.map((h) => ({ id: h, th: HOUSE_TH[h] })),
    rnd: { solo: { ...settings.rnd.solo, cur: ST.rnd.solo.cur, at: settings.dailyAt }, team: { ...settings.rnd.team, cur: ST.rnd.team.cur, at: settings.weeklyAt, day: settings.weeklyDay }, party: { ...settings.rnd.party, cur: ST.rnd.party.cur, at: settings.weeklyAt, day: settings.weeklyDay } }, notParty: NOT_PARTY,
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
    const opened = pack.settle(q);   // v2.0.0 ภารกิจจาก /questsetup ที่รอจุด / ไอเท็ม: ครบแล้วเปิดให้เอง
    if (q.on !== false || !q.wait) {
      if (q.cond.type === "place" && !q.cond.place) return err("ภารกิจไปถึงสถานที่ ต้องตั้งจุดก่อน (กด 📍 ใช้จุดที่ฉันยืน)");
      if (q.cond.type === "give" && !q.cond.v) return err("ภารกิจส่งไอเทม ต้องเลือกไอเทม");
      if (q.wait) return err(q.wait === "place" ? "ภารกิจนี้ยังไม่ได้ตั้งจุด (กด 📍 ใช้จุดที่ฉันยืน)" : "ภารกิจนี้ยังไม่ได้เลือกไอเทม");
    }
    if (q.kind === "party" && NOT_PARTY.includes(q.cond.type)) return err(`ภารกิจกลุ่มใช้เงื่อนไข "${condName(q.cond.type)}" ไม่ได้`);
    if (q.on !== false) delete q.hold;
    delete q.missRw;
    const used = Object.keys(QDB.lessons).filter((k) => QDB.lessons[k].includes(q.id)).map((k) => k.slice(0, k.lastIndexOf("|")));
    for (const sub of ["", ...used]) { const e = lessonCondErr(q, sub); if (e) return err(e); }
    QDB.list[q.id] = q; cls.check();
    save("quests");
    alog("quest", actor, null, { msg: `${old ? "แก้" : "สร้าง"}ภารกิจ ${q.name}` });
    for (const pl of onlinePlayers()) pushBook(pl);
    refresh(PG_QUEST); refresh(PG_TEACH);
    try { admin().pageEvent(actor, PG_QUEST, "saved", { id: q.id }); } catch { /* ไม่เป็นไร */ }
    return `บันทึกภารกิจ "${q.name}" แล้ว${opened ? " และเปิดใช้แล้ว" : ""}`;
  },
  del(actor, p) {
    const q = QDB.list[String(p.id || "")];
    if (!q) return err("ไม่พบภารกิจนี้");
    delete QDB.list[q.id];
    for (const [k, ids] of Object.entries(QDB.lessons)) { QDB.lessons[k] = ids.filter((x) => x !== q.id); if (!QDB.lessons[k].length) delete QDB.lessons[k]; }
    for (const r of ST.runs) delete r.q[q.id];
    for (const k of ["solo", "team", "party"]) ST.rnd[k].cur = ST.rnd[k].cur.filter((x) => x !== q.id);
    ST.pend = ST.pend.filter((x) => x.qid !== q.id);
    save("quests"); save("state"); cls.check();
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
    const k = p.k === "team" || p.k === "party" ? p.k : "solo";
    const r = settings.rnd[k];
    if (p.n !== undefined) r.n = clampInt(p.n, 0, k === "solo" ? 20 : 10, r.n);
    if (p.same !== undefined && k === "solo") r.same = !!p.same;
    if (p.norep !== undefined) r.norep = !!p.norep;
    if (p.at !== undefined && timeOk(p.at)) { if (k === "solo") settings.dailyAt = p.at; else settings.weeklyAt = p.at; }
    if (p.day !== undefined && k === "team") settings.weeklyDay = clampInt(p.day, 0, 6, settings.weeklyDay);
    save("settings");
    return null;
  },
  reroll(actor, p) {
    const k = p.k === "team" || p.k === "party" ? p.k : "solo";
    roll(k, true);
    if (k === "solo") for (const r of Object.values(PL)) if (r.pick) delete r.pick;
    save("players");
    alog("quest", actor, null, { msg: `สุ่มภารกิจ${k === "team" ? "ร่วมของบ้าน" : k === "party" ? "กลุ่ม" : "เดี่ยว"}ใหม่` });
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
    const qs = lids.map((id) => { const x = r.lq[lqKey(sub, ch, id)]; const qq = QDB.list[id]; const t = LESSON_ONLY.includes(qq.cond.type) ? qq.cond.type : ""; return { id, done: !!(x && x.done), c: x ? x.c : 0, g: goalOf(qq), manual: qq.cond.type === "manual", t, wait: !!(t && x && x.wait), live: t === "draw" ? cls.liveText(k, id, sub, ch) : "" }; });
    list.push({ key: k, name: r.name, sub: subOf(p || k), house: r.house, sid, online: !!p, near: near(p), stamps: Number(r.stamps[sub]) || 0, pend: pendingOf(r, sub), st, qs });
    if (list.length >= 200) break;
  }
  list.sort((a, b) => (b.online - a.online) || String(a.name).localeCompare(String(b.name)));
  const myKey = keyOf(player), dr = cls.drawOf(myKey), dl = cls.duelCls();
  return {
    // v1.7.0 คาบที่เปิดอยู่: draw = คาบวาดของฉัน · duel = คาบดวล (มีคาบเดียวทั้งเซิร์ฟ)
    skills: sub ? itemsOfSubject(sub).map(skillView) : [], dada: sub === S_DADA, duelWhy: sub === S_DADA ? duel.why() : "", roll: settings.cls.roll, chase: settings.cls.chase,
    draw: dr ? { qid: dr.qid, sub: dr.sub, ch: dr.ch, en: dr.item.en, n: Object.values(dr.stu).filter((x) => x.st !== "out").length } : null, duel: dl ? { ...cls.duelView(dl, myKey), can: dl.tk === myKey || isAdm(player) } : null,
    version: VERSION, admin: isAdm(player), as: S.as, label: S.label, me: nameOf(player), subs: S.subs, sub, ch, chapters: tot, minCh: Math.max(1, sub ? maxStamp(sub) : 1), limit: settings.limit,
    teachers: isAdm(player) ? Object.entries(settings.teachers).map(([k, t]) => ({ key: k, name: t.name, subjects: t.subjects })) : [],
    lessons: lids.map((id) => qView(QDB.list[id])), lib: Object.values(QDB.list).filter((x) => x.kind === "solo").map((x) => ({ id: x.id, name: x.name, ctext: condText(x), by: x.by || "", lesson: !!x.lesson, no: !!lessonCondErr(x, sub) })).filter((x) => !x.no),
    conds: condList().filter((c) => c.k !== "duel" || sub === S_DADA), areas: areaList(), items: itemList(), cats: catOpts(), caps: settings.caps, list, all: !!o.all, q: o.q || "", classRadius: settings.classRadius,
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
/** ประทับตรา 1 คน · ภารกิจของบทนี้เสร็จไปก่อนแล้ว (วาด / ดวลในคาบ) = ผ่านบทเลย */
function stampOne(k, r, pl, sub, ch, by) {
  const dp = classDil(k, r, sub, ch);
  const ids = lessonIds(sub, ch);
  r.stamps[sub] = ch;
  for (const id of ids) lessonRec(r, sub, ch, id);
  const left = !chapterDone(r, sub, ch);
  addLog({ key: k, name: r.name, h: r.house, q: `ตราประทับ ${sub} บทที่ ${ch}`, kind: "stamp", st: "done", rw: left ? "รอทำภารกิจบทนี้" : "+1 หน่วยกิต", by });
  if (!pl) return;
  toast(pl, `🖋 ได้ตราประทับ ${sub} บทที่ ${ch}${left ? " · มีภารกิจบทเรียนในสมุด" : ids.length ? " · ผ่านบทนี้แล้ว (+1 หน่วยกิต)" : ""}${dp ? ` · +${dp} แต้มขยัน` : ""}`);
  onEvent(pl, "stamp", { id: sub, name: sub }); giveSpells(pl); pushBook(pl);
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
      const e = lessonCondErr(q, g.sub); if (e) return err(e);
    } else {
      const d = p.quest || {};
      q = cleanQuest({ ...d, kind: "solo", house: "", year: 1, time: "always", pool: false, repeat: false, lesson: true }, null, isAdm(actor) ? null : settings.caps);
      if (q.cond.type === "place" && !q.cond.place) return err("ภารกิจไปถึงสถานที่ ต้องตั้งจุดก่อน (กด 📍 ใช้จุดที่ฉันยืน)");
      if (q.cond.type === "give" && !q.cond.v) return err("ภารกิจส่งไอเทม ต้องเลือกไอเทม");
      const e = lessonCondErr(q, g.sub); if (e) return err(e);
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
    save("quests"); cls.check();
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
      for (const lk of Object.keys(r.lq)) if (lk.startsWith(`${h.sub}|${h.ch}|`) && !LESSON_ONLY.includes(((QDB.list[lk.slice(lk.lastIndexOf("|") + 1)] || {}).cond || {}).type)) delete r.lq[lk];   // ผลวาด / ดวลได้มาก่อนตรา เก็บไว้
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
// v1.7.0 🎓 คาบเรียนในหน้าอาจารย์: ฝึกวาดคาถา (Portkey_Skills 1.19.0+) และดวลเวท · ตัวคุมอยู่ใน server/lesson.js
// ---------------------------------------------------------------------
const POTION_T = ["wiggenweld_1", "wiggenweld_2", "edurus_potency", "invisibility_potency", "maxima_potency", "thunderbrew_potency", "focus_potency"];
const PLANT_T = ["fertiliser", "headache", "noxious"];
const S_SPELL = "คาถา", S_POTION = "ปรุงยา", S_HERB = "สมุนไพรศาสตร์", S_DADA = "การป้องกันตัวจากศาสตร์มืด";
function skillsApi() { const s = getApi("Portkey_Skills"); if (!s || typeof s.lessonOpen !== "function") return null; const [a, b] = String(s.version || "0").split(".").map(Number); return a > 1 || (a === 1 && b >= 19) ? s : null; }   // รุ่นเก่ากว่านี้ให้คาถาทันทีที่วาดผ่าน
const itemId = (x) => `${x.kind}:${x.key}`;
const defSubject = (x) => (x.dark ? S_DADA : x.kind === "talent" && POTION_T.includes(x.key) ? S_POTION : x.kind === "talent" && PLANT_T.includes(x.key) ? S_HERB : S_SPELL);
const subjectOf = (x) => settings.cls.map[itemId(x)] || defSubject(x);
function clsItems() { const s = skillsApi(); try { return s ? s.lessonList() : []; } catch { return []; } }
/** ของที่วิชานี้สอนได้ · วิชาที่ตั้งไว้ไม่มีในโรงเรียน = ทุกวิชาสอนได้ (กันไม่มีใครสอนได้) */
function itemsOfSubject(sub) { const all = subjects(); return clsItems().filter((x) => (!x.dark || settings.cls.dark) && (subjectOf(x) === sub || !all.includes(subjectOf(x)))); }
const skillView = (x) => ({ id: itemId(x), kind: x.kind, en: x.en, th: x.th, img: x.img, y1: !!x.y1 });
/** ภารกิจวาด / ดวล ตั้งครบและใช้กับวิชานี้ได้ไหม (sub ว่าง = ยังไม่ผูกวิชา) · null = ได้ */
function lessonCondErr(q, sub) {
  const c = q.cond;
  if (c.type === "duel") return sub && sub !== S_DADA ? `ดวลเวทใช้ได้เฉพาะวิชา${S_DADA}` : null;
  if (c.type !== "draw") return null;
  if (!c.v) return "เลือกคาถาหรือ Talent ที่จะให้วาดก่อน";
  if (!skillsApi()) return "ระบบสกิล (Portkey_Skills 1.19.0+) ยังไม่ทำงาน";
  const x = (sub ? itemsOfSubject(sub) : clsItems()).find((i) => itemId(i) === c.v);
  if (!x) return sub ? `วิชา${sub}ไม่ได้สอน ${c.en || "คาถานี้"} (แอดมินย้ายวิชาได้ที่ตั้งค่าสมุด)` : "ไม่พบคาถานี้";
  c.en = x.en; return null;
}
/** ให้คาถาจากภารกิจวาดที่ผ่านแล้วและได้ตราบทนั้นแล้ว · ออฟไลน์ / เลเวลไม่ถึง = ให้ตอนพร้อม */
function giveSpells(player) {
  const s = skillsApi(), r = s && recOf(player, false); if (!r) return 0;
  let n = 0;
  for (const L of activeLessons(r)) {
    const x = L.q.cond.type === "draw" && r.lq[lqKey(L.sub, L.ch, L.q.id)]; if (!x || !x.done || x.sk) continue;
    const [kind, key] = String(L.q.cond.v).split(":");
    try {
      if (!s.lessonOwns(player, kind, key)) { if (s.lessonBlock(player, kind, key) || s.grant(player, kind, key)) continue; toast(player, `🪄 ได้${kind === "talent" ? " Talent" : "คาถา"} ${L.q.cond.en || key} แล้ว`); }
      x.sk = Date.now(); n++;
    } catch (e) { console.warn(`[${RES}] grant ${L.q.cond.v}: ${e && e.message}`); }
  }
  if (n) save("players");
  return n;
}
let teachTimer = null;
const refreshTeach = () => { if (!teachTimer) teachTimer = setTimeout(() => { teachTimer = null; refresh(PG_TEACH); }, 200); };
const duel = require(path.join(RES_DIR, "server", "duel.js"))({ RES, send, nameOf, posOf, log: (win, lose, score) => alog("duel", win, lose, { score }), sound: (p, won) => {
  const ev = won ? settings.cls.snd.win : settings.cls.snd.lose;
  if (ev && typeof Audio !== "undefined" && Audio && typeof Audio.playSoundForPlayer === "function") Audio.playSoundForPlayer(p, ev);
} });
const cls = require(path.join(RES_DIR, "server", "lesson.js"))({ RES, send, toast, nameOf, posOf, keyOf, recOf, playerByKey, onlineByKey, onlinePlayers, PL, QDB, settings, save, refreshTeach, skillsApi, items: clsItems, regOf, lessonIds, lessonRec, goalOf, finishLesson, pushBook, duel });
Events.onClient("pkbook:duel", (p, raw) => { let d = raw; if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { d = null; } } if (d && typeof d === "object") duel.onClient(p, d); });
Events.on("pvpDefeat", (v, k) => duel.onDefeat(v, k));
Events.on("playerDied", (p) => duel.onDied(p));
Events.on("wandLinkEnded", (l, w, r) => duel.onLinkEnded(l, w, r));
/** ปุ่มของภารกิจวาด / ดวลในบทนี้ */
function clsGuard(actor, p, type) {
  const g = teachGuard(actor, p); if (g.e) return g;
  const ch = clampInt(p.ch, 1, nCh(g.sub), 1), q = QDB.list[String(p.id || "")];
  if (!q || q.cond.type !== type || !lessonIds(g.sub, ch).includes(q.id)) return { e: err("ไม่พบภารกิจนี้ในบทนี้") };
  const bad = lessonCondErr(q, g.sub); return bad ? { e: err(bad) } : { ...g, ch, q };
}
const mineDuel = (actor) => { const S = cls.duelCls(); return S && (S.tk === keyOf(actor) || isAdm(actor)) ? S : null; };
const errOr = (e) => (e ? err(e) : null);
Object.assign(TEACH_ACTS, {
  drawStart(actor, p) {
    const g = clsGuard(actor, p, "draw"); if (g.e) return g.e;
    const e = cls.drawStart(actor, g.S.by, g.sub, g.ch, g.q); if (e) return err(e);
    alog("bookTeach", actor, null, { msg: `เปิดฝึกวาด ${g.sub} บท ${g.ch}: ${g.q.cond.en}`, by: g.S.by }); return null;
  },
  drawEnd(actor) { if (!isTeacher(actor)) return err("คุณไม่มีสิทธิ์หน้าอาจารย์"); const S = cls.drawOf(keyOf(actor)); if (!S) return err("ไม่มีการฝึกที่เปิดอยู่"); cls.drawEnd(S); return "ปิดการฝึกแล้ว"; },
  /** อนุมัติ / ให้ทำใหม่ (ภารกิจที่ตั้งว่ารออาจารย์อนุมัติ) */
  ok(actor, p) { return judge(actor, p, true); },
  redo(actor, p) { return judge(actor, p, false); },
  duelOpen(actor, p) {
    const g = clsGuard(actor, p, "duel"); if (g.e) return g.e;
    const e = cls.duelOpen(actor, g.S.by, g.sub, g.ch, g.q); if (e) return err(e);
    alog("bookTeach", actor, null, { msg: `เปิดคาบดวลเวท บท ${g.ch}`, by: g.S.by }); return null;
  },
  duelPair(actor, p) { const S = mineDuel(actor); return S ? errOr(cls.duelPair(S, String(p.x || ""), String(p.y || ""))) : err("ยังไม่ได้เปิดคาบดวล"); },
  duelRandom(actor) { const S = mineDuel(actor); return S ? errOr(cls.duelRandom(S)) : err("ยังไม่ได้เปิดคาบดวล"); },
  duelStop(actor) { const S = mineDuel(actor); return S ? errOr(cls.duelStop(S)) : err("ยังไม่ได้เปิดคาบดวล"); },
  duelEnd(actor) { const S = mineDuel(actor); if (!S) return err("ไม่มีคาบดวลที่เปิดอยู่"); const n = S.res.length; cls.duelEnd(); return `จบคาบดวลแล้ว ดวลไป ${n} คู่`; },
});
function judge(actor, p, pass) {
  const g = teachGuard(actor, p); if (g.e) return g.e;
  const ch = clampInt(p.ch, 1, MAX_CH, 1), key = String(p.key || ""), r = ownProp(PL, key) ? PL[key] : null, q = QDB.list[String(p.id || "")];
  if (!r || !q || !lessonIds(g.sub, ch).includes(q.id)) return err("ไม่พบนักเรียนหรือภารกิจนี้");
  const x = r.lq[lqKey(g.sub, ch, q.id)];
  if (!x || x.done || !x.wait) return err("รายการนี้ถูกจัดการไปแล้ว");
  const pl = playerByKey(key);
  if (pass) finishLesson(pl, key, r, { sub: g.sub, ch, q }, g.S.by);
  else { delete r.lq[lqKey(g.sub, ch, q.id)]; save("players"); if (pl) toast(pl, `🔁 อาจารย์ให้ทำใหม่อีกครั้ง: ${q.name}`, false); cls.redo(key, g.sub, ch, q.id); }
  if (pl) pushBook(pl);
  return pass ? `✓ อนุมัติ ${r.name}: ${q.name}` : `ให้ ${r.name} ทำใหม่แล้ว`;
}

// ---- 📖 ตั้งค่าสมุด ----
function setState(player) {
  if (!can(player, "settings")) return null;
  const on = onlineByKey();
  const cands = onlinePlayers().filter((p) => isTeacher(p) && keyOf(p)).map((p) => ({ key: keyOf(p), name: nameOf(p), sub: subOf(p), sid: sidOf(p) }));
  return {
    version: VERSION, tabs: settings.tabs, types: TAB_TYPES, who: WHO, max: MAX_TABS, limit: settings.limit, caps: settings.caps, dil: settings.dil, classRadius: settings.classRadius, tz: settings.tz, look: settings.look,
    subjects: subjects(), fromSchool: hasSrc("subjects"), chapters: Object.fromEntries(subjects().map((s) => [s, nCh(s)])),
    teachers: Object.entries(settings.teachers).map(([k, t]) => ({ key: k, name: t.name, sub: subOf(on[k] || k), subjects: t.subjects, online: !!on[k], sid: on[k] ? sidOf(on[k]) : 0 })), cands,
    money: { sickle: (bag() && bag().currency && bag().currency()) || "ซิกเกิ้ล", galleon: (bag() && bag().galleonName && bag().galleonName()) || "เกลเลียน" },
    cls: { chase: settings.cls.chase, roll: settings.cls.roll, snd: settings.cls.snd, dark: settings.cls.dark, ready: !!skillsApi(), items: clsItems().map((x) => ({ id: itemId(x), kind: x.kind, en: x.en, th: x.th, dark: !!x.dark, sub: subjectOf(x) })) },
  };
}
const SET_ACTS = {
  // คาบเรียน: { chase, roll, snd, dark } หรือ { id, sub } = ย้ายคาถา/Talent ไปวิชาอื่น
  cls(actor, p) {
    if (p.snd && typeof p.snd === "object") {
      const S = settings.cls.snd;
      for (const k of ["table", "win", "lose", "hop", "pick"]) if (p.snd[k] !== undefined && sndName(p.snd[k], null) === null) return err("ชื่อเสียงใช้ได้แค่ A-Z 0-9 และขีดล่าง");
      for (const k of ["table", "win", "lose", "hop", "pick"]) if (p.snd[k] !== undefined) S[k] = sndName(p.snd[k], S[k]);
      if (p.snd.sec !== undefined) S.sec = clampInt(p.snd.sec, 1, 60, S.sec);
    }
    if (p.chase && typeof p.chase === "object") for (const k of LEVELS) settings.cls.chase[k] = clampInt(p.chase[k], 1, 30, settings.cls.chase[k]);
    if (p.roll !== undefined) settings.cls.roll = clampInt(p.roll, 0, 30, settings.cls.roll);
    if (p.dark !== undefined) settings.cls.dark = !!p.dark;
    if (p.id !== undefined) {
      const x = clsItems().find((i) => itemId(i) === p.id); if (!x || !subjects().includes(p.sub)) return err("ไม่พบคาถาหรือวิชานี้");
      if (p.sub === defSubject(x)) delete settings.cls.map[p.id]; else settings.cls.map[p.id] = p.sub;
    }
    save("settings");
    alog("bookSet", actor, null, { msg: `คาบเรียน: ${p.id !== undefined ? `${p.id} › ${p.sub}` : `ไฟแดงไล่ ง่าย ${settings.cls.chase.easy} ปกติ ${settings.cls.chase.normal} ยาก ${settings.cls.chase.hard} วิ · สุ่มคู่ ${settings.cls.roll} วิ · ศาสตร์มืด ${settings.cls.dark ? "เปิด" : "ปิด"}`}` });
    refreshTeach();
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
    const days0 = settings.dil.days;
    if (p.limit !== undefined) settings.limit = clampInt(p.limit, 0, 10, settings.limit);
    if (p.classRadius !== undefined) settings.classRadius = clampInt(p.classRadius, 3, 100, settings.classRadius);
    if (p.tz !== undefined) settings.tz = clampNum(p.tz, -12, 14, settings.tz);
    if (p.look && typeof p.look === "object") settings.look = { ...settings.look, ...p.look };
    if (p.caps && typeof p.caps === "object") settings.caps = { ...settings.caps, ...p.caps };
    if (p.dil && typeof p.dil === "object") settings.dil = { ...settings.dil, ...p.dil };
    fixSettings(); save("settings");
    if (settings.dil.days !== days0) { try { const b = boardApi(); if (b) b.noticeDays("stars", settings.dil.days); } catch { /* บอร์ดปิดอยู่ */ } }   // แผ่นที่ติดอยู่ เปลี่ยนวันหมดเวลาตาม
    alog("bookSet", actor, null, { msg: `กติกา: ดองได้ ${settings.limit} บท · ห้องเรียน ${settings.classRadius} ม. · เพดานรางวัลอาจารย์ ${settings.caps.hp} แต้ม ${settings.caps.sickle}/${settings.caps.galleon} เงิน ไอเทม ${settings.caps.item} · แต้มบ้านจากภารกิจวันละ ${settings.dil.cap} · ดีเด่นขั้นต่ำ ${settings.dil.min} · เข้าเรียน ${settings.dil.cls} ×${settings.dil.clsMax} · สมุด ${settings.look.size}% เสียง ${settings.look.sfx}%` });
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
    refresh(PG_TEACH); teachersChanged();
    return `บันทึกวิชาของ ${t.name} แล้ว · อย่าลืมให้ยศที่มีสิทธิ์ "อาจารย์" ในหน้า ยศ & สิทธิ์`;
  },
  teacherDel(actor, p) {
    const t = settings.teachers[String(p.key || "")];
    if (!t) return err("ไม่พบอาจารย์คนนี้");
    delete settings.teachers[p.key]; save("settings");
    alog("bookSet", actor, null, { msg: `เอา ${t.name} ออกจากอาจารย์ประจำวิชา` });
    refresh(PG_TEACH); teachersChanged();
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
  hudSent.delete(player.id); openBooks.delete(player.id); bookStamp.delete(player.id);
  const ch = payload && payload.character;
  if (ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "") charId.set(player.id, String(ch.id));
  const n = nameFromCharacter(ch);
  if (n) charName.set(player.id, n);
  setTimeout(() => { if (recOf(player)) { cls.back(); sendHud(player, true); payOwed(player); giveSpells(player); try { const b = bag(); b && b.refreshBag(player); } catch { /* ไม่เป็นไร */ } } }, 4000);
}
Events.on("hmp:character:loaded", onCharacterLoaded);
Events.on("playerDisconnect", (player) => {
  if (!player) return;
  duel.cancel(player, `${nameOf(player)} หลุดจากเกม`); cls.gone(charId.has(player.id) ? `c${charId.get(player.id)}` : "");
  hudSent.delete(player.id); bookStamp.delete(player.id);
  { const t = hudTimers.get(player.id); if (t) { clearTimeout(t); hudTimers.delete(player.id); } }
  openBooks.delete(player.id); charId.delete(player.id); charName.delete(player.id);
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
    lines.push(`สมุดของคุณ: หน่วยกิต ${creditsOf(r)} · แต้มส่วนตัว ${r.pts} · แต้มขยันเดือนนี้ ${dilOf(r)} · ตรา: ${subs || "ยังไม่มี"}`);
    const solo = activeSolo(r, h, yearOf(p));
    lines.push(`ภารกิจเดี่ยวตอนนี้ ${solo.length} (เสร็จ ${solo.filter((q) => soloRec(r, q).done).length}) · ภารกิจร่วมของบ้าน ${activeTeam(h).length}${r.owed.length ? ` · รางวัลค้างรับ ${r.owed.length}` : ""}`);
  }
  if (isTeacher(p)) { const S = cls.duelCls(); lines.push(`คาบเรียน: วาดคาถา (Portkey_Skills 1.19.0+) ${yn(!!skillsApi())} · กำลังฝึกอยู่ ${cls.draws.size} คาบ · ดวลเวท ${duel.why() ? `❌ ${duel.why()}` : S ? `เปิดคาบอยู่ (${S.by})` : "✅"} · สุ่มคู่ ${settings.cls.roll} วิ · ศาสตร์มืด ${settings.cls.dark ? "เปิดสอน" : "ปิด"}`); }
  if (can(p, "quests") || can(p, "settings")) {
    const seen = Object.keys(condSeen);
    lines.push(`[แอดมิน] ภารกิจในคลัง ${Object.keys(QDB.list).length} · รอยืนยัน ${ST.pend.length} · บันทึก ${LOG.length} · อาจารย์ ${Object.keys(settings.teachers).length} คน · สัญญาณที่ได้รับแล้ว: ${seen.length ? seen.map(condName).join(", ") : "ยังไม่มี"}`);
  }
  return lines;
}
/** v1.4.0 ทดสอบระบบดวล (แอดมินเท่านั้น · ไม่ให้ตราหรือแต้มจริง) */
function duelCmd(player, c, text) {
  if (!isAdm(player)) return toast(player, "คำสั่งนี้ใช้ได้เฉพาะแอดมิน", false);
  if (c === "pairtest") { const e = cls.fxTest(player); return say(player, e ? `[duel] ❌ ${e}` : `[duel] เริ่มสุ่มคู่ ${Math.max(1, settings.cls.roll)} วินาที ดูบนหัวคนที่อยู่ใกล้ (ดูอย่างเดียว ไม่มีการดวลจริง)`); }
  if (cls.duelCls()) return say(player, "[duel] ตอนนี้มีคาบดวลจริงเปิดอยู่ รอจบคาบก่อนนะคะ");
  if (c === "dueltable") {
    const v = ["long", "short", "game"].includes(text.toLowerCase()) ? text.toLowerCase() : duel.table() === "game" ? "long" : "game";
    const ok = cls.moveTable(v, posOf(player));
    return say(player, ok ? `[duel] ${v === "game" ? "เก็บเวทีลงแล้ว" : `ยกเวที${v === "long" ? "ยาว" : "สั้น"}ขึ้นแล้ว ดูที่ห้องเรียนป้องกันตัวจากศาสตร์มืด (พิมพ์ /dueltable อีกครั้งเพื่อเก็บ)`}` : "[duel] ❌ เกมไม่ยอมเปลี่ยนเวที");
  }
  if (!text) return say(player, `[duel] พิมพ์ชื่อผู้เล่นด้วย เช่น /${c} Harry หรือ /${c} 2 (เลขบนหัว)`);
  const others = onlinePlayers().filter((p) => p.id !== player.id), t = findOnline(text, others);
  if (!t) return say(player, `[duel] ไม่พบ "${text.slice(0, 40)}" · ออนไลน์อยู่: ${others.map((p) => `${sidOf(p)} ${nameOf(p)}`).join(", ").slice(0, 300) || "ไม่มีคนอื่น"}`);
  const e = duel.start(player, t, { test: true, linkOnly: c === "linktest", onEnd: (m, w, reason) => { say(player, `[duel] ${w === null ? `ยกเลิก: ${reason}` : `จบ: ${nameOf(m.p[w])} ชนะ ${m.score[w]}:${m.score[1 - w]}`}`); return ["ทดสอบเท่านั้น ไม่ได้ตราหรือแต้ม", "ทดสอบเท่านั้น ไม่ได้ตราหรือแต้ม"]; } });
  return say(player, e ? `[duel] ❌ ${e}` : `[duel] ส่งคำท้าให้ ${nameOf(t)} แล้ว กด F ทั้งคู่เพื่อเริ่ม`);
}
/** v2.0.0 ชุดภารกิจสำเร็จรูป (แชทเกมแสดงไทยไม่ครบ จึงตอบเป็นอังกฤษ) */
const pack = makePack({ QDB, bag, cleanQuest, clampInt });
const party = makeParty({ ST, PL, QDB, getApi, onlinePlayers, keyOf, recOf, nameOf, playerByKey, goalOf, toast, pushBook, addLog, doneLog, save, weekRound, grant, rwText, active: activeParty, unitOf: (q) => (conds.get(q.cond.type) || {}).unit || "ครั้ง" });
const bookStamp = new Map();   // player.id -> สถานะปาร์ตี้ล่าสุดที่หน้าสมุดเห็น
/** ทุก 3 วินาที: ปาร์ตี้ครบไหม · สมุดที่เปิดอยู่เห็นปุ่มและข้อความตามปาร์ตี้จริง */
function partyTick() {
  party.tick();
  for (const p of onlinePlayers()) {
    if (!openBooks.has(p.id)) continue;
    const key = keyOf(p), rec = key && PL[key]; if (!rec) continue;
    const js = JSON.stringify([{ ...party.view(p, key), left: 0 }, activeParty().map((q) => party.questOf(key, rec, q).note)]);
    if (bookStamp.get(p.id) !== js) { bookStamp.set(p.id, js); pushBook(p); }
  }
}
/** v3.0.0 อัปเดตชุดภารกิจของคนที่เคย /questsetup แล้ว: เพิ่มภารกิจกลุ่ม และพักข้อที่ต้องไปตามจุด */
function packUpdate() {
  if (!pack.needUpdate()) return false;
  const r = pack.setup(); if (r.error) return false;   // กระเป๋ายังไม่พร้อม ลองใหม่รอบหน้า
  refill();
  console.log(`[${RES}] quest pack updated: ${r.added} added, ${r.held} place quests closed${r.tour ? ", Lost in the Castle now has 3 places" : ""}`);
  return true;
}
function questLines() {
  const s = pack.status(), uniq = (a) => [...new Set(a)];
  const out = [`[quest] v${VERSION} - pack quests in book: ${s.inBook}/${s.total}, open: ${s.on}, weekly set now: ${weekSet()}`];
  out.push(s.places.length ? `[quest] places not set (${s.places.length}): ${s.places.join(", ")} - stand there and type /questplace <name>` : "[quest] places: all needed ones are set");
  if (s.held) out.push(`[quest] place quests closed for now: ${s.held} (open any of them in ADMIN)`);
  out.push(`[quest] party quests: ${poolOf("party").length} in the pool, ${activeParty().length} this week, groups running: ${ST.runs.length}, sixski-party ${party.ok() ? "ok" : "MISSING"}`);
  out.push(`[quest] Outstanding Student notice: Portkey_Board ${boardApi() ? "ok" : "MISSING (needs 1.2.0)"}, stays ${settings.dil.days} days${ST.post ? `, waiting to post ${ST.post}` : ""}`);
  if (s.items.length) out.push(`[quest] items not found in the bag list: ${uniq(s.items).join(", ")} - add the item then /questsetup again, or pick one in ADMIN`);
  if (s.rewards.length) out.push(`[quest] reward items not found (quest works without them): ${uniq(s.rewards).join(", ")}`);
  out.push(`[quest] places page (sixski-warp 1.5.0): ${warpApi() ? `ok, ${areaList().length} places to pick from` : "MISSING (saved positions are used)"}`);
  out.push(`[quest] daily house cap ${settings.dil.cap || "off"} - today: ${HOUSES.map((h) => `${h} ${houseRoom(h) >= 0 ? Number(ST.hday.h[h]) || 0 : 0}`).join(", ")}`);
  out.push(`[quest] diligence ${monthKey()}: ${HOUSES.map((h) => { const t = dilRank(h)[0]; return `${h} ${t ? t.p : 0}`; }).join(", ")} (needs ${settings.dil.min} for Outstanding Student)`);
  return out;
}
/** หลังเพิ่มภารกิจ: คนที่วันนี้ยังสุ่มได้ไม่ครบ สุ่มให้ใหม่ */
function refill() {
  const R = ST.rnd;
  /** เก็บข้อที่ยังใช้ได้ไว้ เติมให้ครบจำนวน (v3.0.0 ข้อที่กำลังทำอยู่ไม่ถูกสุ่มทิ้ง) */
  const top = (kind, ids) => { const pool = poolOf(kind).map((q) => q.id), keep = ids.filter((id) => pool.includes(id)); return keep.concat(shuffle(pool.filter((id) => !keep.includes(id))).slice(0, Math.max(0, settings.rnd[kind].n - keep.length))); };
  for (const k of ["solo", "team", "party"]) { R[k].cur = top(k, R[k].cur); if (!R[k].round) R[k].round = k === "solo" ? dayRound() : weekRound(); }
  for (const r of Object.values(PL)) if (r.pick && Array.isArray(r.pick.ids)) r.pick.ids = top("solo", r.pick.ids);
  save("quests"); save("state"); save("players");
  for (const p of onlinePlayers()) pushBook(p);
  refresh(PG_QUEST); refresh(PG_TEACH);
}
function questCmd(player, c, text) {
  if (!can(player, "quests")) return say(player, "[quest] admin only (needs the quests permission)");
  if (c === "questsetup") {
    const r = pack.setup();
    if (r.error) return say(player, `[quest] ${r.error}`);
    refill();
    alog("quest", player, null, { msg: `/questsetup: เพิ่ม ${r.added} ข้อ` });
    say(player, `[quest] added ${r.added} of ${r.total}${r.same ? `, ${r.same} already made by you (kept)` : ""}${r.fixed ? `, ${r.fixed} fixed` : ""}${!r.added && !r.fixed ? " - nothing new, your edits are untouched" : ""}`);
  }
  if (c === "questplace") {
    const [k, r] = text.toLowerCase().split(/\s+/);
    if (!k || !ownProp(pack.places, k)) { say(player, `[quest] usage: /questplace <name> [radius in meters] - names: ${Object.keys(pack.places).join(", ")}`); if (k) return; }
    else {
      if (r !== undefined && !/^\d+$/.test(r)) return say(player, "[quest] radius must be a number, for example /questplace library 25");
      const pos = posOf(player);
      if (!pos) return say(player, "[quest] cannot read your position, try again");
      const o = pack.setPlace(k, pos, r);
      refill();
      alog("quest", player, null, { msg: `/questplace ${k}: รัศมี ${o.r} ม. ใช้กับ ${o.n} ภารกิจ` });
      return say(player, `[quest] ${k} saved (${Math.round(pos.x)}, ${Math.round(pos.y)}, ${Math.round(pos.z)}, radius ${o.r} m) - used by ${o.n} quests, opened ${o.opened}. Places left: ${pack.status().places.join(", ") || "none"}`);
    }
  }
  for (const l of questLines()) say(player, l);
}
function onChat(player, message, command) {
  const c = String(command || "").toLowerCase();
  if (["questsetup", "questplace", "questcheck"].includes(c)) return questCmd(player, c, String(message || "").trim().replace(/^\/?(questsetup|questplace|questcheck)\s*/i, "").trim());
  if (c === "book") return openBook(player);
  if (["dueltable", "dueltest", "linktest", "pairtest"].includes(c)) return duelCmd(player, c, String(message || "").trim().replace(/^\/?(dueltable|dueltest|linktest|pairtest)\s*/i, "").trim());
  if (c === "checkbook") for (const l of checkLines(player)) say(player, l);
}
Events.on("chatCommand", onChat);

// ---------------------------------------------------------------------
// v3.3.0 📍 จุดเล่นเสียง: แอดมินเลือกเสียงจากคลังเสียง (Portkey_Effects 3.7.0+) แทนเสียงพลิกหน้าได้ · ส่งไปกับข้อมูลหนังสือ
const SND_SLOTS = [{ k: "flip", name: "พลิกหน้าหนังสือ", def: `/${RES}/ui/page-flip.mp3` }];
let sndMap = {};
function sndSlots() { const e = getApi("Portkey_Effects"); if (!e || typeof e.soundSlots !== "function") return; try { sndMap = e.soundSlots(RES, SND_SLOTS) || {}; } catch { /* ไว้รอบหน้า */ } }
const sndTimer = setInterval(sndSlots, 5000), sndFirst = setTimeout(sndSlots, 1500);
// API ให้ resource อื่น: Exports.get("Portkey_Book", "api")
// ---------------------------------------------------------------------
// v1.8.0 แก้รายชื่ออาจารย์ประจำวิชา: บอก resource อื่น (Portkey_studenid ทำบัตรอาจารย์) ผ่าน Events "pkbook:teachers"
function teachersChanged() {
  try { Promise.resolve(Events.emit("pkbook:teachers", {})).catch(() => {}); } catch { /* ไม่มีใครฟัง */ }
}
const teacherView = (k, t) => ({ key: k, name: t.name, subjects: t.subjects.filter((s) => subjects().includes(s)) });
const api = {
  version: VERSION,
  /** v1.8.0 อาจารย์ประจำวิชา (ตั้งค่าสมุด) ของตัวละคร "c<เลขตัวละคร>": { key, name, subjects } หรือ null · เปลี่ยนแล้วมี Events "pkbook:teachers" */
  teacherOf(k) { k = String(k || ""); const t = Object.prototype.hasOwnProperty.call(settings.teachers, k) ? settings.teachers[k] : null; return t ? teacherView(k, t) : null; },
  /** รายชื่ออาจารย์ทั้งหมด [{ key, name, subjects }] */
  teachers() { return Object.entries(settings.teachers).map(([k, t]) => teacherView(k, t)); },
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
  /** คาบเรียน: จำนวนคาบวาดที่เปิดอยู่ · คาบดวลเปิดอยู่ไหม · ระบบสกิลพร้อมไหม */
  classInfo: () => ({ live: cls.draws.size, duel: !!cls.duelCls(), ready: !!skillsApi() }),
};
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] export api failed: ${e && e.message}`); }

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, partyTimer = null, retryTimer = null, placeTimer = null, minTimer = null, rollTimer = null, clsTimer = null;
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
  party.boot();
  monthTick(); postStars();
  rollover(true);
  packUpdate();
  partyTimer = setInterval(() => { try { partyTick(); } catch (e) { console.warn(`[${RES}] party tick: ${e && e.message}`); } }, 3000);
  placeTimer = setInterval(() => { try { placeTick(); } catch (e) { console.warn(`[${RES}] place tick: ${e && e.message}`); } }, 5000);
  minTimer = setInterval(() => { try { minuteTick(); } catch (e) { console.warn(`[${RES}] minute tick: ${e && e.message}`); } }, 60000);
  clsTimer = setInterval(() => { try { cls.tick(); } catch (e) { console.warn(`[${RES}] class tick: ${e && e.message}`); } }, 15000);
  rollTimer = setInterval(() => { try { monthTick(); postStars(); rollover(false); packUpdate(); } catch (e) { console.warn(`[${RES}] rollover: ${e && e.message}`); } }, 30000);
  console.log(`[${RES}] v${VERSION} ready: ${Object.keys(QDB.list).length} quests, ${Object.keys(PL).length} characters, ${linkText()}${allLinked() ? "" : " (waiting for the missing ones, retry every 2s)"} (data: ${DATA_DIR})`);
  if (!allLinked()) startRetry();
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) setTimeout(registerWithAdmin, 500);
  if (name === "Portkey_Bag") setTimeout(registerWithBag, 500);
  // ระบบสกิลเปิดใหม่กลางคาบ: ส่งการ์ดให้คนที่ยังไม่ผ่านอีกครั้ง
  if (name === "Portkey_Skills") setTimeout(() => { cls.reinvite(); for (const p of onlinePlayers()) giveSpells(p); refresh(PG_TEACH); }, 5000);
  if (name === "Portkey_School") setTimeout(() => { delete sources.school; if (linkSchool()) { for (const p of onlinePlayers()) pushBook(p); refreshAll(); } }, 1000);
});
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name === RES) { clearInterval(sndTimer); clearTimeout(sndFirst); }
  if (name === HOST) { adminOk = false; if (started && !retryTimer) startRetry(); return; }
  if (name === "Portkey_School") { delete sources.school; return; }
  if (name === "Portkey_Bag") { bagOk = false; if (started && !retryTimer) startRetry(); return; }
  if (name !== RES) return;
  stopRetry();
  cls.stop(); duel.stop();
  for (const t of [placeTimer, minTimer, rollTimer, clsTimer, partyTimer]) if (t) clearInterval(t);
  flushAll();
  for (const p of onlinePlayers()) if (openBooks.has(p.id)) send(p, "pkbook:close", {});
  try { const a = admin(); if (a) for (const id of [PG_QUEST, PG_TEACH, PG_SET]) a.unregisterPage(id); } catch { /* ไม่เป็นไร */ }
  try { const b = bag(); if (b && typeof b.unregisterVirtualItems === "function") b.unregisterVirtualItems(VID); } catch { /* ไม่เป็นไร */ }
  started = false;
});

// ให้ชุดทดสอบเรียกใช้ตรรกะได้ (ในเกมไม่มีผล)
if (typeof module === "object" && module && module.exports) {
  module.exports = { VERSION, settings, QDB, ST, PL, LOG: () => LOG, conds, api, bookView, openBook, BOOK_OPS, QUEST_ACTS, TEACH_ACTS, SET_ACTS, cls, duel, giveSpells, nameOf, findOnline, questState, teachState, setState,
    onEvent, placeTick, minuteTick, rollover, dayRound, weekRound, endOf, keyOf, recOf, pendingOf, passedOf, creditsOf, checkLines, onChat, onCharacterLoaded, virtualProvider,
    linkMissing, registerWithAdmin, registerWithBag, startUp, flushAll, payOwed, activeSolo, activeTeam, activeParty, party, partyTick, packUpdate, postStars, pinsOf, soloRec, scopeOf, cleanQuest, pack, monthTick, monthKey, weekSet, dilOf, dilRank, houseRoom, addDil, linkState: () => ({ adminOk, bagOk }) };
}
