// =====================================================================
// Portkey_School (ฝั่งเซิร์ฟเวอร์)  v1.0.0
// 📚 ลงทะเบียนเรียน + 🎓 เลื่อนชั้นปี + 🪄 ร้านไม้กายสิทธิ์
// - จุดลงทะเบียน (โต๊ะกด F หรือ NPC) แอดมินวางได้หลายจุด ผู้เล่นเดินไปกด F แล้วลงทีละวิชา
// - หลักสูตร: แอดมินติ๊กว่าปีไหนลงวิชาอะไรได้ · ลงแล้วถอนไม่ได้ · ไม่เสียเงิน
// - ช่วงเปิดลง: แอดมินกดเปิด/ปิดเอง หรือตั้งรอบล่วงหน้า (วันเวลาเปิด-ปิด)
// - เลื่อนชั้นที่จุดลงทะเบียน: เรียนจบทุกวิชาที่ลงในปีนั้น (ดูจาก Portkey_Book) · ตั้งให้รอแอดมินอนุมัติได้
//   ชั้นปีเก็บที่บัตรนักเรียน (Portkey_studenid 1.4.0+)
// - ร้านไม้กายสิทธิ์: มีไม้ได้ 1 อันต่อตัวละคร เป็นของเฉพาะตัวในกระเป๋า (ให้/ทิ้งไม่ได้)
//   ตั้งให้ต้องมีไม้ก่อนเข้าพิธีคัดสรร (Portkey_Dormitory 0.3.42+) หรือก่อนลงทะเบียนเรียนได้
// - ข้อมูลผูกกับตัวละคร (เลขตัวละคร) ไม่ใช่ player id
// - หน้าแอดมิน: เมนู Home (sixski-admin) › 📚 ลงทะเบียนเรียน / 🪄 ร้านไม้กายสิทธิ์
// - ส่งข้อมูลให้สมุดเวทมนตร์: Portkey_Book api.setSource("school", { subjects, subjectsOf, yearOf, wandOf })
// - คำสั่งแชท /checkschool
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_School";
const VERSION = "1.0.0";
const HOST = "sixski-admin";
const PAGE_REG = "school", PAGE_WAND = "wand";
const VID = "school", WAND_KEY = "wand";
const MAX_YEAR = 7, GRADUATED = 8;
const HOUSES = ["Gryffindor", "Ravenclaw", "Hufflepuff", "Slytherin"];
const CORES = ["ขนหางยูนิคอร์น", "ขนนกฟีนิกซ์", "เอ็นหัวใจมังกร"];
const SLACK_CM = 150;   // เผื่อระยะตอนเซิร์ฟตรวจซ้ำ (ตำแหน่งเครื่องผู้เล่นกับเซิร์ฟต่างกันนิดหน่อย)
const NPC_CANDIDATES = [
  ["GerboldOllivander", "Gerbold Ollivander (ร้านไม้กายสิทธิ์)"], ["AlbieWeekes", "Albie Weekes"], ["PercivalPippin", "Percival Pippin"],
  ["NearlyHeadlessNick", "Nearly Headless Nick (ผี)"], ["SortingHat", "หมวกคัดสรร"],
  ...Array.from({ length: 14 }, (_, i) => [`T3TownspersonMale${i + 1}`, `ชาวบ้านชาย ${i + 1}`]),
  ...Array.from({ length: 13 }, (_, i) => [`T3TownspersonFemale${i + 1}`, `ชาวบ้านหญิง ${i + 1}`]),
];

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
const getApi = (res, name = "api") => { try { return Exports.get(res, name) || null; } catch { return null; } };
function admin() { const a = getApi(HOST); return a && typeof a.registerPage === "function" ? a : null; }
function bag() { const b = getApi("Portkey_Bag"); return b && typeof b.item === "function" ? b : null; }
function dorm() { const d = getApi("Portkey_Dormitory"); return d && typeof d.houseOf === "function" ? d : null; }
function sid() { const s = getApi("Portkey_studenid"); return s && typeof s.yearOfKey === "function" ? s : null; }
function book() { const b = getApi("Portkey_Book"); return b && typeof b === "object" ? b : null; }
const can = (player, perm) => { try { const a = admin(); return !!(a && a.can(player, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, actor, target, detail) => { try { admin() && admin().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } };
const refreshPages = () => { try { const a = admin(); if (a) { a.refreshPage(PAGE_REG); a.refreshPage(PAGE_WAND); } } catch { /* ไม่เป็นไร */ } };
const sidOf = (p) => { try { const a = admin(); if (a && typeof a.sidOf === "function") return a.sidOf(p); } catch { /* ไม่มี */ } return p ? p.id : 0; };
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function toast(player, msg, ok = true) { send(player, "pkschool:msg", { msg, ok }); }
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "📚 โรงเรียน", color: 0xd9b46aff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
function sayAll(text) {
  try { if (typeof Chat.broadcast === "function") { Chat.broadcast(text, { author: "📚 โรงเรียน", color: 0xd9b46aff }); return; } } catch { /* ใช้ทีละคน */ }
  for (const p of onlinePlayers()) say(p, text);
}
function onlinePlayers() {
  try { const all = PlayerManager.getAll(); return all ? [...all].filter(Boolean) : []; } catch { return []; }
}

// กันส่งถี่ (ใช้ระบบเฝ้าระวังของ sixski-admin ถ้ามี)
const RATE = { "pkschool:use": [20, 10000], "pkschool:enroll": [30, 10000], "pkschool:promote": [10, 10000], "pkschool:buy": [10, 10000], "pkschool:close": [30, 10000] };
const rateSeen = new Map();
function rateOk(player, name) {
  const [max, ms] = RATE[name] || [30, 10000];
  const a = admin();
  try { if (a && typeof a.rate === "function") return a.rate(player, name, max, ms, { res: RES }); } catch { /* ใช้ของตัวเอง */ }
  const k = `${player && player.id}|${name}`, t = Date.now(), list = (rateSeen.get(k) || []).filter((x) => x > t - ms);
  list.push(t); rateSeen.set(k, list);
  return list.length <= max;
}
function onClient(name, fn) {
  Events.onClient(name, (player, raw) => {
    if (!player || !rateOk(player, name)) return;
    let d = raw;
    if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } }
    try { fn(player, d && typeof d === "object" ? d : {}); } catch (e) { console.error(`[${RES}] ${name} failed: ${e && e.message}`); }
  });
}

// ---------------------------------------------------------------------
// ที่เก็บไฟล์ (data/Portkey_School/)
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const DATA_DIR = process.env.PKSCHOOL_DATA_DIR || path.join(path.resolve(RES_DIR, "..", ".."), "data", RES);
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; } }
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

const DEFAULT_SUBJECTS = ["คาถา", "ปรุงยา", "สมุนไพรศาสตร์", "การป้องกันตัวจากศาสตร์มืด", "แปลงร่าง", "ดาราศาสตร์", "บินด้วยไม้กวาด", "ดูแลสัตว์วิเศษ"];
const DEFAULT_CUR = { 1: [0, 1, 2, 3, 4, 5, 6], 2: [0, 1, 2, 3, 4, 5], 3: [0, 1, 2, 3, 4, 5, 7], 4: [0, 1, 2, 3, 4, 7], 5: [0, 1, 2, 3, 4], 6: [0, 1, 3, 4], 7: [0, 1, 3, 4] };
const DEFAULT_WANDS = [
  { id: "w1", wood: "โอ๊ก", core: CORES[0], len: 11, flex: "ค่อนข้างยืดหยุ่น", price: 7, cur: "g", image: "" },
  { id: "w2", wood: "ฮอลลี", core: CORES[1], len: 11.5, flex: "ยืดหยุ่น", price: 7, cur: "g", image: "" },
  { id: "w3", wood: "ยู", core: CORES[2], len: 13.5, flex: "แข็ง", price: 7, cur: "g", image: "" },
];
const cfg = store("config", {});
function fixConfig() {
  if (!Array.isArray(cfg.subjects)) cfg.subjects = DEFAULT_SUBJECTS.slice();
  cfg.subjects = [...new Set(cfg.subjects.map(cleanName).filter(Boolean))];
  if (!cfg.curriculum || typeof cfg.curriculum !== "object") {
    cfg.curriculum = {};
    for (let y = 1; y <= MAX_YEAR; y++) cfg.curriculum[y] = (DEFAULT_CUR[y] || []).map((i) => DEFAULT_SUBJECTS[i]).filter((n) => cfg.subjects.includes(n));
  }
  for (let y = 1; y <= MAX_YEAR; y++) cfg.curriculum[y] = (Array.isArray(cfg.curriculum[y]) ? cfg.curriculum[y] : []).filter((n) => cfg.subjects.includes(n));
  if (!Array.isArray(cfg.points)) cfg.points = [];
  if (typeof cfg.open !== "boolean") cfg.open = false;
  if (!Array.isArray(cfg.rounds)) cfg.rounds = [];
  const pr = cfg.promote && typeof cfg.promote === "object" ? cfg.promote : {};
  cfg.promote = { needAll: pr.needAll !== false, minSubjects: clampInt(pr.minSubjects, 0, 20, 1), needApprove: !!pr.needApprove, onlyOpen: !!pr.onlyOpen };
  const sh = cfg.shop && typeof cfg.shop === "object" ? cfg.shop : {};
  cfg.shop = { name: cleanName(sh.name) || "Ollivanders", kind: sh.kind === "desk" ? "desk" : "npc", npc: String(sh.npc || "GerboldOllivander").slice(0, 60),
    x: num(sh.x), y: num(sh.y), z: num(sh.z), yaw: num(sh.yaw), areaId: String(sh.areaId || ""), set: !!sh.set, radiusM: clampNum(sh.radiusM, 1, 10, 2), on: sh.on !== false };
  if (!Array.isArray(cfg.wands)) cfg.wands = DEFAULT_WANDS.map((w) => ({ ...w }));
  const r = cfg.wandRule && typeof cfg.wandRule === "object" ? cfg.wandRule : {};
  cfg.wandRule = { mode: r.mode === "random" ? "random" : "buy", randomPrice: clampInt(r.randomPrice, 0, 100000, 7), randomCur: r.randomCur === "s" ? "s" : "g",
    needForSorting: r.needForSorting !== false, needForEnroll: !!r.needForEnroll };
}
const students = store("students", {});   // "c<เลขตัวละคร>" -> { name, year, enrolled: { "1": [วิชา] }, wand, pending }
const pending = store("pending", {});     // "c<เลขตัวละคร>" -> { name, from, to, at, why }
function num(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
function clampInt(v, lo, hi, d) { const n = Math.trunc(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; }
function clampNum(v, lo, hi, d) { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; }
function cleanName(s) { return String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 60); }
fixConfig();

// ---------------------------------------------------------------------
// ตัวละคร (ผูกข้อมูลกับเลขตัวละคร ไม่ใช่ player id)
// ---------------------------------------------------------------------
const charId = new Map(), charName = new Map();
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
function keyOf(player) { const c = characterIdOf(player); return c ? `c${c}` : null; }
function nameOf(player) {
  const c = player && charName.get(player.id);
  if (c) return c;
  try { return String(player.nickname || player.name || ""); } catch { return ""; }
}
function houseOf(player) { const d = dorm(); let v = ""; try { v = d ? String(d.houseOf(player) || "") : ""; } catch { v = ""; } return HOUSES.includes(v) ? v : ""; }
function stu(player, create) {
  const k = keyOf(player);
  if (!k) return null;
  let s = students[k];
  if (!s && create) { s = students[k] = { name: nameOf(player), year: 1, enrolled: {}, wand: null }; save("students"); }
  if (s) {
    if (!s.enrolled || typeof s.enrolled !== "object") s.enrolled = {};
    const n = nameOf(player);
    if (n && s.name !== n) { s.name = n; save("students"); }
  }
  return s || null;
}
function playerByKey(k) { return onlinePlayers().find((p) => keyOf(p) === k) || null; }

// ชั้นปี: อ่าน/เขียนที่บัตรนักเรียน (ไม่มี Portkey_studenid = เก็บในไฟล์ของตัวเอง)
function yearOfKey(k) {
  const s = sid();
  if (s) { try { const y = Number(s.yearOfKey(k)); if (y >= 1) return Math.min(GRADUATED, y); } catch { /* ใช้ของตัวเอง */ } }
  const st = students[k];
  return st ? Math.max(1, Math.min(GRADUATED, Number(st.year) || 1)) : 1;
}
function yearOf(player) { const k = keyOf(player); return k ? yearOfKey(k) : 1; }
function setYearKey(k, y, by) {
  const st = students[k];
  if (st) { st.year = y; save("students"); }
  const s = sid();
  if (s && typeof s.setYearKey === "function") { try { return !!s.setYearKey(k, y, by); } catch { return !!st; } }
  return !!st;
}
const yearText = (y) => (Number(y) >= GRADUATED ? "จบแล้ว" : `Year ${y}`);

// ---------------------------------------------------------------------
// ช่วงเปิดลงทะเบียน
// ---------------------------------------------------------------------
function parseTime(s) { const t = new Date(String(s || "").replace(" ", "T")).getTime(); return Number.isFinite(t) ? t : NaN; }
function roundYears(r) { return Array.isArray(r.years) ? r.years.map(Number).filter((y) => y >= 1 && y <= MAX_YEAR) : []; }
function activeRounds(now = Date.now(), year) {
  return cfg.rounds.filter((r) => {
    const a = parseTime(r.start), b = parseTime(r.end);
    if (!(a <= now && now <= b)) return false;
    const ys = roundYears(r);
    return year === undefined || !ys.length || ys.includes(year);
  });
}
function isOpen(year, now = Date.now()) { return cfg.open || activeRounds(now, year).length > 0; }
function nextRound(year, now = Date.now()) {
  const list = cfg.rounds.filter((r) => parseTime(r.start) > now && (!roundYears(r).length || roundYears(r).includes(year)))
    .sort((a, b) => parseTime(a.start) - parseTime(b.start));
  return list[0] || null;
}
function fmtTime(s) {
  const t = parseTime(s);
  if (!Number.isFinite(t)) return String(s || "");
  const d = new Date(t), p = (n) => String(n).padStart(2, "0");
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
let lastActive = new Set(activeRounds().map((r) => r.id));
function tickRounds() {
  const now = new Set(activeRounds().map((r) => r.id));
  for (const id of now) {
    if (lastActive.has(id)) continue;
    const r = cfg.rounds.find((x) => x.id === id);
    if (r) { sayAll(`📚 เปิดลงทะเบียนเรียน "${r.name}" แล้ว ถึง ${fmtTime(r.end)} · ไปลงทะเบียนที่จุดลงทะเบียนได้เลย`); log("school", null, null, { round: `open ${r.name}` }); }
  }
  lastActive = now;
}

// ---------------------------------------------------------------------
// ไม้กายสิทธิ์
// ---------------------------------------------------------------------
const wandText = (w) => (w ? `ไม้${w.wood} แกน${w.core} ${w.len} นิ้ว${w.flex ? ` ${w.flex}` : ""}` : "");
function wandOf(player) { const s = stu(player, false); return s && s.wand ? s.wand : null; }
const curName = (c) => { const b = bag(); try { return c === "s" ? String(b.currency()) : String(b.galleonName()); } catch { return c === "s" ? "ซิกเกิ้ล" : "เกลเลียน"; } };
function pay(player, price, cur) {
  if (!price) return { ok: true };
  const b = bag();
  if (!b) return { ok: false, msg: "ร้านปิดอยู่ (ไม่พบ Portkey_Bag)" };
  if (cur === "s") return b.takeMoney(player, price) ? { ok: true } : { ok: false, msg: `${curName("s")}ไม่พอ (ต้องใช้ ${price})` };
  if (typeof b.addGalleon !== "function") return { ok: false, msg: "กระเป๋ายังไม่มีเกลเลียน" };
  return b.addGalleon(player, -price) ? { ok: true } : { ok: false, msg: `${curName("g")}ไม่พอ (ต้องใช้ ${price})` };
}
/** หอพักเรียกก่อนเปิดลงทะเบียนคัดสรร คืนเหตุผล หรือ "" = ผ่าน */
function wandGate(player) {
  if (!cfg.wandRule.needForSorting || wandOf(player)) return "";
  if (!cfg.shop.set || !cfg.shop.on) return "";   // ร้านยังไม่ตั้ง/ปิดอยู่ = ไม่บังคับ (ไม่งั้นไม่มีใครคัดสรรได้)
  return `ต้องมีไม้กายสิทธิ์ก่อนเข้าพิธีคัดสรร ไปซื้อที่ร้าน ${cfg.shop.name} ก่อนนะ`;
}

// ---------------------------------------------------------------------
// จุดในโลก: จุดลงทะเบียน + ร้านไม้
// ---------------------------------------------------------------------
function posOf(player) {
  let loc = null, p = null;
  try { loc = player.location(); } catch { /* ยังไม่พร้อม */ }
  try { p = player.position; } catch { /* ยังไม่พร้อม */ }
  const src = p || loc;
  if (!src || typeof src.x !== "number") return null;
  return { x: src.x, y: src.y, z: src.z, yaw: (loc && loc.yaw) || 0, areaId: (loc && loc.areaId) || "" };
}
function near(player, spot) {
  if (!spot || !spot.set) return false;
  const me = posOf(player);
  if (!me) return false;
  if (me.areaId && spot.areaId && me.areaId !== spot.areaId) return false;
  return Math.hypot(me.x - spot.x, me.y - spot.y, me.z - spot.z) <= spot.radiusM * 100 + SLACK_CM;
}
const npcKey = (id) => `${RES}-${id}`;
function despawn(id) { try { Character.destroy(npcKey(id)); } catch { /* ยังไม่มี */ } }
function spawn(id, spot) {
  despawn(id);
  if (!spot || !spot.set || spot.on === false || spot.kind !== "npc") return false;
  for (const m of [spot.npc, "T3TownspersonMale3"].filter(Boolean)) {
    try {
      if (typeof Character.isAllowed === "function" && !Character.isAllowed(m)) continue;
      const c = Character.create(npcKey(id), m, { x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw || 0 });
      try { c.setVirtualWorld(0, spot.areaId || "Overland"); } catch { /* ไม่เป็นไร */ }
      return true;
    } catch (e) { console.warn(`[${RES}] NPC "${m}" failed: ${e.message}`); }
  }
  return false;
}
function spawnAll() { for (const pt of cfg.points) spawn(pt.id, pt); spawn("shop", cfg.shop); }
function spots() {
  const list = cfg.points.filter((p) => p.set && p.on !== false).map((p) => ({ id: p.id, x: p.x, y: p.y, z: p.z, r: p.radiusM * 100, label: p.promote ? "ลงทะเบียนเรียน / เลื่อนชั้น" : "ลงทะเบียนเรียน" }));
  if (cfg.shop.set && cfg.shop.on) list.push({ id: "shop", x: cfg.shop.x, y: cfg.shop.y, z: cfg.shop.z, r: cfg.shop.radiusM * 100, label: `ร้าน ${cfg.shop.name}` });
  return list;
}
function pushSpots(player) { send(player, "pkschool:spots", { spots: spots(), key: "F" }); }
function broadcastSpots() { for (const p of onlinePlayers()) pushSpots(p); }

// ---------------------------------------------------------------------
// หน้าผู้เล่น
// ---------------------------------------------------------------------
const openAt = new Map();   // player.id -> id จุดที่เปิดหน้าอยู่
function finishedOf(player) {
  const b = book();
  if (!b || typeof b.finishedOf !== "function") return null;
  try { const r = b.finishedOf(player); return Array.isArray(r) ? r.map(String) : []; } catch { return null; }
}
function pointSubjects(pt, year) {
  const list = cfg.curriculum[year] || [];
  return pt.subjects === "all" || !Array.isArray(pt.subjects) ? list : list.filter((n) => pt.subjects.includes(n));
}
function enrolledIn(s, year) { return s && Array.isArray(s.enrolled[year]) ? s.enrolled[year] : []; }
function allEnrolled(s) { const out = []; if (s) for (const y of Object.keys(s.enrolled).sort()) for (const n of s.enrolled[y] || []) if (!out.includes(n)) out.push(n); return out; }

/** เลื่อนชั้นได้ไหม: { ok, msg, approve, to } */
function promoteCheck(player) {
  const k = keyOf(player);
  if (!k) return { ok: false, msg: "ตัวละครยังโหลดไม่เสร็จ" };
  const y = yearOfKey(k);
  if (y >= GRADUATED) return { ok: false, msg: "คุณเรียนจบแล้ว" };
  if (pending[k]) return { ok: false, msg: `ส่งคำขอเลื่อนชั้นแล้ว รอแอดมินอนุมัติ (${yearText(pending[k].from)} → ${yearText(pending[k].to)})`, waiting: true };
  const s = stu(player, false), mine = enrolledIn(s, y);
  const P = cfg.promote;
  if (P.onlyOpen && !isOpen(y)) return { ok: false, msg: "เลื่อนชั้นได้เฉพาะช่วงเปิดลงทะเบียน" };
  if (mine.length < P.minSubjects) return { ok: false, msg: `ต้องลงทะเบียนอย่างน้อย ${P.minSubjects} วิชาใน ${yearText(y)} ก่อน (ลงแล้ว ${mine.length})` };
  let approve = P.needApprove;
  if (P.needAll && mine.length) {
    const fin = finishedOf(player);
    if (fin === null) approve = true;   // ไม่มีสมุด = ไม่รู้ว่าจบวิชาไหน ให้แอดมินดู
    else {
      const left = mine.filter((n) => !fin.includes(n));
      if (left.length) return { ok: false, msg: `ยังเรียนไม่จบ: ${left.join(", ")}` };
    }
  }
  return { ok: true, approve, to: y + 1 >= GRADUATED ? GRADUATED : y + 1, from: y };
}
function regView(player, pt) {
  const s = stu(player, true), k = keyOf(player), y = yearOfKey(k);
  const open = isOpen(y), nx = open ? null : nextRound(y);
  const fin = finishedOf(player) || [];
  const mine = enrolledIn(s, y);
  const here = y >= GRADUATED ? [] : pointSubjects(pt, y);
  const needWand = cfg.wandRule.needForEnroll && !(s && s.wand);
  const pc = pt.promote ? promoteCheck(player) : null;
  return {
    mode: "reg", point: pt.name, name: nameOf(player), year: y, yearText: yearText(y), open,
    next: nx ? `${nx.name} เปิด ${fmtTime(nx.start)}` : "",
    closes: open && !cfg.open ? (activeRounds(Date.now(), y)[0] ? fmtTime(activeRounds(Date.now(), y)[0].end) : "") : "",
    needWand: needWand ? `ต้องมีไม้กายสิทธิ์ก่อนลงทะเบียน (ร้าน ${cfg.shop.name})` : "",
    subjects: here.map((n) => ({ name: n, enrolled: mine.includes(n), finished: fin.includes(n) })),
    others: mine.filter((n) => !here.includes(n)).map((n) => ({ name: n, finished: fin.includes(n) })),
    promote: pc ? { ok: pc.ok, msg: pc.msg || "", approve: !!pc.approve, waiting: !!pc.waiting, to: pc.to ? yearText(pc.to) : "" } : null,
  };
}
function wandView(player) {
  const w = wandOf(player);
  const b = bag();
  let money = 0, galleon = 0;
  try { money = b ? b.money(player) : 0; galleon = b && typeof b.galleon === "function" ? b.galleon(player) : 0; } catch { /* ไม่เป็นไร */ }
  return {
    mode: "wand", shop: cfg.shop.name, have: wandText(w), rule: cfg.wandRule.mode,
    random: { price: cfg.wandRule.randomPrice, cur: curName(cfg.wandRule.randomCur) },
    wands: cfg.wandRule.mode === "buy" ? cfg.wands.map((x) => ({ id: x.id, text: wandText(x), price: x.price, cur: curName(x.cur) })) : [],
    money, galleon, sName: curName("s"), gName: curName("g"),
  };
}
function openPanel(player, id) {
  if (id === "shop") {
    if (!cfg.shop.on || !near(player, cfg.shop)) return toast(player, "ต้องอยู่ที่ร้านไม้กายสิทธิ์", false);
    if (!keyOf(player)) return toast(player, "ตัวละครยังโหลดไม่เสร็จ", false);
    openAt.set(player.id, "shop");
    return send(player, "pkschool:open", wandView(player));
  }
  const pt = cfg.points.find((p) => p.id === id);
  if (!pt || pt.on === false || !near(player, pt)) return toast(player, "ต้องอยู่ที่จุดลงทะเบียนเรียน", false);
  if (!keyOf(player)) return toast(player, "ตัวละครยังโหลดไม่เสร็จ", false);
  openAt.set(player.id, pt.id);
  send(player, "pkschool:open", regView(player, pt));
}
function refreshPanel(player) {
  const id = openAt.get(player.id);
  if (!id) return;
  if (id === "shop") return send(player, "pkschool:open", wandView(player));
  const pt = cfg.points.find((p) => p.id === id);
  if (pt) send(player, "pkschool:open", regView(player, pt));
}
function currentPoint(player) {
  const id = openAt.get(player.id);
  const pt = id && id !== "shop" ? cfg.points.find((p) => p.id === id) : null;
  return pt && pt.on !== false && near(player, pt) ? pt : null;
}

/** ลงทะเบียนวิชา คืน { ok, msg } */
function enroll(player, subject) {
  const pt = currentPoint(player);
  if (!pt) return { ok: false, msg: "ต้องอยู่ที่จุดลงทะเบียนเรียน" };
  const k = keyOf(player);
  if (!k) return { ok: false, msg: "ตัวละครยังโหลดไม่เสร็จ" };
  const y = yearOfKey(k);
  if (y >= GRADUATED) return { ok: false, msg: "คุณเรียนจบแล้ว" };
  if (!isOpen(y)) return { ok: false, msg: "ยังไม่เปิดลงทะเบียน" };
  const name = cleanName(subject);
  if (!pointSubjects(pt, y).includes(name)) return { ok: false, msg: `วิชา ${name} ลงที่จุดนี้ไม่ได้ หรือไม่อยู่ในหลักสูตร ${yearText(y)}` };
  const s = stu(player, true);
  if (cfg.wandRule.needForEnroll && !s.wand) return { ok: false, msg: `ต้องมีไม้กายสิทธิ์ก่อน (ร้าน ${cfg.shop.name})` };
  const list = s.enrolled[y] = enrolledIn(s, y).slice();
  if (list.includes(name)) return { ok: false, msg: `ลงวิชา ${name} ไปแล้ว` };
  list.push(name); s.enrolled[y] = list; save("students");
  log("school", player, player, { enroll: name, year: yearText(y) });
  refreshPages();
  return { ok: true, msg: `📚 ลงทะเบียนวิชา ${name} แล้ว` };
}
function promote(player) {
  const pt = currentPoint(player);
  if (!pt || !pt.promote) return { ok: false, msg: "จุดนี้เลื่อนชั้นไม่ได้" };
  const r = promoteCheck(player);
  if (!r.ok) return { ok: false, msg: r.msg };
  const k = keyOf(player);
  if (r.approve) {
    pending[k] = { name: nameOf(player), from: r.from, to: r.to, at: Date.now(), house: houseOf(player) };
    save("pending");
    log("school", player, player, { promoteRequest: `${yearText(r.from)} → ${yearText(r.to)}` });
    refreshPages();
    return { ok: true, msg: "📨 ส่งคำขอเลื่อนชั้นแล้ว รอแอดมินอนุมัติ" };
  }
  setYearKey(k, r.to, null);
  log("school", player, player, { promote: `${yearText(r.from)} → ${yearText(r.to)}` });
  refreshPages();
  return { ok: true, msg: r.to >= GRADUATED ? "🎓 ยินดีด้วย คุณเรียนจบแล้ว" : `🎓 เลื่อนเป็น ${yearText(r.to)} แล้ว (บัตรนักเรียนเปลี่ยนตาม)` };
}
function buyWand(player, id) {
  if (openAt.get(player.id) !== "shop" || !cfg.shop.on || !near(player, cfg.shop)) return { ok: false, msg: "ต้องอยู่ที่ร้านไม้กายสิทธิ์" };
  const s = stu(player, true);
  if (!s) return { ok: false, msg: "ตัวละครยังโหลดไม่เสร็จ" };
  if (s.wand) return { ok: false, msg: "คุณมีไม้กายสิทธิ์แล้ว (มีได้อันเดียว)" };
  let w, price, cur;
  if (cfg.wandRule.mode === "random") {
    if (!cfg.wands.length) return { ok: false, msg: "ร้านยังไม่มีไม้" };
    w = cfg.wands[Math.floor(Math.random() * cfg.wands.length)];
    price = cfg.wandRule.randomPrice; cur = cfg.wandRule.randomCur;
  } else {
    w = cfg.wands.find((x) => x.id === String(id || ""));
    if (!w) return { ok: false, msg: "ไม่มีไม้นี้ในร้าน" };
    price = w.price; cur = w.cur;
  }
  const r = pay(player, price, cur);
  if (!r.ok) return r;
  s.wand = { id: w.id, wood: w.wood, core: w.core, len: w.len, flex: w.flex, image: w.image || "", at: Date.now() };
  save("students");
  try { const b = bag(); if (b) b.refreshBag(player); } catch { /* ไม่เป็นไร */ }
  log("school", player, player, { wand: wandText(s.wand), price: `${price} ${curName(cur)}` });
  refreshPages();
  return { ok: true, msg: cfg.wandRule.mode === "random" ? `🪄 ไม้เลือกคุณแล้ว: ${wandText(s.wand)}` : `🪄 ได้ ${wandText(s.wand)} แล้ว (ดูในกระเป๋า)` };
}
function reply(player, r) { toast(player, r.msg, r.ok); refreshPanel(player); }
onClient("pkschool:use", (p, d) => openPanel(p, String(d.id || "")));
onClient("pkschool:enroll", (p, d) => reply(p, enroll(p, d.subject)));
onClient("pkschool:promote", (p) => reply(p, promote(p)));
onClient("pkschool:buy", (p, d) => reply(p, buyWand(p, d.id)));
onClient("pkschool:close", (p) => { openAt.delete(p.id); });

// ---------------------------------------------------------------------
// กระเป๋า: ไม้กายสิทธิ์เป็นของเฉพาะตัว (ให้/ทิ้งไม่ได้)
// ---------------------------------------------------------------------
const virtualProvider = {
  list(player) {
    const w = wandOf(player);
    if (!w) return [];
    return [{ key: WAND_KEY, label: "ไม้กายสิทธิ์", icon: "🪄", image: w.image || "", desc: `${wandText(w)} · ของเฉพาะตัว ให้คนอื่นหรือทิ้งไม่ได้`, category: "", cmds: [{ key: "info", name: "🔍 ดูไม้" }] }];
  },
  run(player, key) {
    if (key !== WAND_KEY) return false;
    const w = wandOf(player);
    if (w) say(player, `🪄 ไม้ของคุณ: ${wandText(w)}`);
    return true;
  },
};
let bagOk = false;
function registerWithBag() {
  const b = bag();
  bagOk = false;
  if (!b || typeof b.registerVirtualItems !== "function") return false;
  try { if (typeof b.unregisterVirtualItems === "function") b.unregisterVirtualItems(VID); } catch { /* ไม่เป็นไร */ }
  try { bagOk = !!b.registerVirtualItems(VID, virtualProvider); } catch { bagOk = false; }
  return bagOk;
}

// ---------------------------------------------------------------------
// หอพัก: ต้องมีไม้ก่อนเข้าพิธีคัดสรร
// ---------------------------------------------------------------------
let dormOk = false;
function hookDorm() {
  const d = dorm();
  dormOk = false;
  if (!d || typeof d.addGate !== "function") return false;
  try { d.addGate(RES, wandGate); dormOk = true; } catch { dormOk = false; }
  return dormOk;
}

// ---------------------------------------------------------------------
// สมุดเวทมนตร์ + api ให้ resource อื่น
// ---------------------------------------------------------------------
const api = {
  version: VERSION,
  /** รายชื่อวิชาทั้งหมดในหลักสูตร */
  subjects() { return cfg.subjects.slice(); },
  /** วิชาที่ตัวละครนี้ลงทะเบียนแล้ว (ทุกชั้นปี) */
  subjectsOf(player) { return allEnrolled(stu(player, false)); },
  /** วิชาที่ลงในชั้นปีนั้น */
  enrolledOf(player, year) { return enrolledIn(stu(player, false), Number(year) || yearOf(player)).slice(); },
  /** ชั้นปี 1-7 (8 = จบแล้ว) */
  yearOf(player) { return yearOf(player); },
  /** ข้อความไม้กายสิทธิ์ หรือ "" */
  wandOf(player) { return wandText(wandOf(player)); },
  hasWand(player) { return !!wandOf(player); },
  isOpen(player) { return isOpen(yearOf(player)); },
};
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] register api failed: ${e && e.message}`); }
let bookOk = false;
function hookBook() {
  const b = book();
  bookOk = false;
  if (!b || typeof b.setSource !== "function") return false;
  try { b.setSource("school", { subjects: api.subjects, subjectsOf: api.subjectsOf, yearOf: api.yearOf, wandOf: api.wandOf }); bookOk = true; } catch { bookOk = false; }
  return bookOk;
}

// ---------------------------------------------------------------------
// เมนู Home (sixski-admin)
// ---------------------------------------------------------------------
const PERMS = [["school", "ลงทะเบียนเรียน: จุดลงทะเบียน / หลักสูตร / ช่วงเปิดลง / อนุมัติเลื่อนชั้น"], ["wand", "ร้านไม้กายสิทธิ์: จุดร้าน / รายการไม้ / กติกา"]];
const err = (e) => ({ error: e });
const newId = (p) => p + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
function npcList() {
  try { if (typeof Character.isAllowed === "function") return NPC_CANDIDATES.filter(([id]) => { try { return Character.isAllowed(id); } catch { return false; } }); } catch { /* ใช้ทั้งหมด */ }
  return NPC_CANDIDATES;
}
function listStudents() {
  const on = {};
  for (const p of onlinePlayers()) { const k = keyOf(p); if (k) { on[k] = p; stu(p, true); } }
  return Object.entries(students).map(([k, s]) => ({ key: k, name: s.name || "?", year: yearOfKey(k), online: !!on[k], sid: on[k] ? sidOf(on[k]) : 0,
    house: on[k] ? houseOf(on[k]) : "", enrolled: s.enrolled || {}, wand: wandText(s.wand) })).sort((a, b) => a.name.localeCompare(b.name));
}
function bagLib() {
  const b = bag();
  if (!b) return { base: "/Portkey_Bag/ui/", lib: [] };
  let lib = [];
  try { lib = (typeof b.images === "function" ? b.images() || [] : []).slice(0, 600).map((x) => ({ path: x.path, name: x.name || x.file || x.path })); } catch { lib = []; }
  return { base: String(b.imageBase || "/Portkey_Bag/ui/"), lib };
}
function regState(player) {
  if (!can(player, "school")) return null;
  return { version: VERSION, maxYear: MAX_YEAR, points: cfg.points, subjects: cfg.subjects, curriculum: cfg.curriculum, open: cfg.open,
    rounds: cfg.rounds.map((r) => ({ ...r, active: activeRounds().some((x) => x.id === r.id) })), openNow: activeRounds().length > 0 || cfg.open,
    promote: cfg.promote, pending: Object.entries(pending).map(([k, v]) => ({ key: k, ...v })), students: listStudents(), npcs: npcList(),
    links: { book: !!book() && typeof (book() || {}).finishedOf === "function", studenid: !!sid() } };
}
function wandState(player) {
  if (!can(player, "wand")) return null;
  return { version: VERSION, shop: cfg.shop, wands: cfg.wands, rule: cfg.wandRule, cores: CORES, npcs: npcList(), ...bagLib(),
    owners: Object.entries(students).filter(([, s]) => s.wand).map(([k, s]) => ({ key: k, name: s.name || "?", wand: wandText(s.wand) })),
    links: { bag: bagOk, dorm: dormOk }, sName: curName("s"), gName: curName("g") };
}
function cleanYears(a) { return [...new Set((Array.isArray(a) ? a : []).map(Number).filter((y) => y >= 1 && y <= MAX_YEAR))].sort(); }
function placeAt(spot, actor) {
  const at = posOf(actor);
  if (!at) return false;
  Object.assign(spot, { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), yaw: Math.round(at.yaw || 0), areaId: at.areaId || "", set: true });
  return true;
}
function changed() { save("config"); broadcastSpots(); refreshPages(); }

const REG_ACT = {
  addPoint(actor, p) {
    const pt = { id: newId("p"), name: cleanName(p.name) || `จุดลงทะเบียน ${cfg.points.length + 1}`, kind: "desk", npc: "AlbieWeekes", radiusM: 2, subjects: "all", promote: true, on: true, set: false, x: 0, y: 0, z: 0, yaw: 0, areaId: "" };
    placeAt(pt, actor);
    cfg.points.push(pt); spawn(pt.id, pt); changed();
    log("school", actor, null, { addPoint: pt.name });
    return pt.set ? `📍 เพิ่ม "${pt.name}" ตรงที่คุณยืนแล้ว` : `📍 เพิ่ม "${pt.name}" แล้ว (ยังไม่มีตำแหน่ง กด "ใช้จุดที่ฉันยืน")`;
  },
  pointHere(actor, p) {
    const pt = cfg.points.find((x) => x.id === p.id);
    if (!pt) return err("ไม่พบจุดนี้");
    if (!placeAt(pt, actor)) return err("หาตำแหน่งของคุณไม่เจอ");
    spawn(pt.id, pt); changed();
    log("school", actor, null, { pointHere: pt.name });
    return `📍 ย้าย "${pt.name}" มาตรงที่คุณยืนแล้ว`;
  },
  savePoint(actor, p) {
    const pt = cfg.points.find((x) => x.id === p.id);
    if (!pt) return err("ไม่พบจุดนี้");
    if (p.name !== undefined) pt.name = cleanName(p.name) || pt.name;
    if (p.kind !== undefined) pt.kind = p.kind === "npc" ? "npc" : "desk";
    if (p.npc !== undefined) pt.npc = String(p.npc || "").slice(0, 60);
    if (p.radiusM !== undefined) pt.radiusM = clampNum(p.radiusM, 1, 10, 2);
    if (p.subjects !== undefined) pt.subjects = p.subjects === "all" ? "all" : (Array.isArray(p.subjects) ? p.subjects.map(cleanName).filter((n) => cfg.subjects.includes(n)) : "all");
    if (p.promote !== undefined) pt.promote = !!p.promote;
    if (p.on !== undefined) pt.on = !!p.on;
    spawn(pt.id, pt); changed();
    log("school", actor, null, { savePoint: pt.name });
    return `💾 บันทึก "${pt.name}" แล้ว`;
  },
  delPoint(actor, p) {
    const i = cfg.points.findIndex((x) => x.id === p.id);
    if (i < 0) return err("ไม่พบจุดนี้");
    const [pt] = cfg.points.splice(i, 1);
    despawn(pt.id); changed();
    log("school", actor, null, { delPoint: pt.name });
    return `🗑 ลบ "${pt.name}" แล้ว`;
  },
  addSubject(actor, p) {
    const n = cleanName(p.name);
    if (!n) return err("ใส่ชื่อวิชาก่อน");
    if (cfg.subjects.includes(n)) return err("มีวิชานี้แล้ว");
    cfg.subjects.push(n); changed();
    log("school", actor, null, { addSubject: n });
    return `📚 เพิ่มวิชา ${n} แล้ว (ติ๊กในหลักสูตรว่าปีไหนลงได้)`;
  },
  renameSubject(actor, p) {
    const from = cleanName(p.from), to = cleanName(p.to);
    const i = cfg.subjects.indexOf(from);
    if (i < 0) return err("ไม่พบวิชานี้");
    if (!to || cfg.subjects.includes(to)) return err("ชื่อใหม่ว่างหรือซ้ำ");
    cfg.subjects[i] = to;
    for (const y of Object.keys(cfg.curriculum)) cfg.curriculum[y] = cfg.curriculum[y].map((n) => (n === from ? to : n));
    for (const pt of cfg.points) if (Array.isArray(pt.subjects)) pt.subjects = pt.subjects.map((n) => (n === from ? to : n));
    for (const s of Object.values(students)) for (const y of Object.keys(s.enrolled || {})) s.enrolled[y] = s.enrolled[y].map((n) => (n === from ? to : n));
    save("students"); changed();
    log("school", actor, null, { renameSubject: `${from} → ${to}` });
    return `✏️ เปลี่ยนชื่อ ${from} เป็น ${to} แล้ว (คนที่ลงไว้เปลี่ยนตาม)`;
  },
  delSubject(actor, p) {
    const n = cleanName(p.name);
    if (!cfg.subjects.includes(n)) return err("ไม่พบวิชานี้");
    cfg.subjects = cfg.subjects.filter((x) => x !== n);
    for (const y of Object.keys(cfg.curriculum)) cfg.curriculum[y] = cfg.curriculum[y].filter((x) => x !== n);
    for (const pt of cfg.points) if (Array.isArray(pt.subjects)) pt.subjects = pt.subjects.filter((x) => x !== n);
    changed();
    log("school", actor, null, { delSubject: n });
    return `🗑 เอาวิชา ${n} ออกจากหลักสูตรแล้ว (คนที่ลงไว้แล้วยังเห็นในสมุด)`;
  },
  setCurriculum(actor, p) {
    const y = clampInt(p.year, 1, MAX_YEAR, 0);
    if (!y) return err("ชั้นปีไม่ถูกต้อง");
    cfg.curriculum[y] = cfg.subjects.filter((n) => (Array.isArray(p.subjects) ? p.subjects : []).includes(n));
    changed();
    log("school", actor, null, { curriculum: `${yearText(y)}: ${cfg.curriculum[y].join(", ")}` });
    return `💾 บันทึกหลักสูตร ${yearText(y)} แล้ว (${cfg.curriculum[y].length} วิชา)`;
  },
  setOpen(actor, p) {
    const was = isOpen(undefined);
    cfg.open = !!p.on; changed();
    if (cfg.open && !was) sayAll("📚 เปิดลงทะเบียนเรียนแล้ว ไปลงทะเบียนที่จุดลงทะเบียนได้เลย");
    log("school", actor, null, { open: cfg.open });
    return cfg.open ? "เปิดลงทะเบียนแล้ว" : "ปิดลงทะเบียนแล้ว (ยกเว้นรอบที่ตั้งเวลาไว้)";
  },
  addRound(actor, p) {
    const a = parseTime(p.start), b = parseTime(p.end);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return err("ใส่วันเวลาเปิดและปิดให้ครบ");
    if (b <= a) return err("เวลาปิดต้องหลังเวลาเปิด");
    const r = { id: newId("r"), name: cleanName(p.name) || `รอบ ${cfg.rounds.length + 1}`, start: String(p.start).slice(0, 16), end: String(p.end).slice(0, 16), years: cleanYears(p.years) };
    cfg.rounds.push(r); changed();
    log("school", actor, null, { addRound: `${r.name} ${r.start} - ${r.end}` });
    return `🗓 เพิ่มรอบ "${r.name}" แล้ว`;
  },
  delRound(actor, p) {
    const i = cfg.rounds.findIndex((x) => x.id === p.id);
    if (i < 0) return err("ไม่พบรอบนี้");
    const [r] = cfg.rounds.splice(i, 1); changed();
    log("school", actor, null, { delRound: r.name });
    return `🗑 ลบรอบ "${r.name}" แล้ว`;
  },
  savePromote(actor, p) {
    cfg.promote = { needAll: !!p.needAll, minSubjects: clampInt(p.minSubjects, 0, 20, 1), needApprove: !!p.needApprove, onlyOpen: !!p.onlyOpen };
    changed();
    log("school", actor, null, { promoteRule: JSON.stringify(cfg.promote) });
    return "💾 บันทึกเงื่อนไขเลื่อนชั้นแล้ว";
  },
  approve(actor, p) {
    const k = String(p.key || ""), r = pending[k];
    if (!r) return err("ไม่พบคำขอนี้");
    delete pending[k]; save("pending");
    const ok = !!p.ok;
    if (ok) setYearKey(k, r.to, actor);
    const pl = playerByKey(k);
    if (pl) toast(pl, ok ? `🎓 แอดมินอนุมัติแล้ว คุณเป็น ${yearText(r.to)}` : "คำขอเลื่อนชั้นไม่ผ่าน ติดต่อแอดมินหรืออาจารย์", ok);
    log("school", actor, pl, { promote: `${r.name} ${yearText(r.from)} → ${yearText(r.to)} ${ok ? "อนุมัติ" : "ไม่อนุมัติ"}` });
    refreshPages();
    return ok ? `🎓 ${r.name} เป็น ${yearText(r.to)} แล้ว` : `ไม่อนุมัติ ${r.name}`;
  },
  // แอดมินแก้กรณีลงผิด (ผู้เล่นถอนเองไม่ได้)
  unenroll(actor, p) {
    const s = students[String(p.key || "")];
    const y = clampInt(p.year, 1, MAX_YEAR, 0), n = cleanName(p.subject);
    if (!s || !y || !enrolledIn(s, y).includes(n)) return err("ไม่พบวิชานี้ของนักเรียนคนนี้");
    s.enrolled[y] = s.enrolled[y].filter((x) => x !== n); save("students");
    log("school", actor, null, { unenroll: `${s.name}: ${n} (${yearText(y)})` });
    refreshPages();
    return `เอาวิชา ${n} ออกจาก ${s.name} แล้ว`;
  },
};
const WAND_ACT = {
  shopHere(actor) {
    if (!placeAt(cfg.shop, actor)) return err("หาตำแหน่งของคุณไม่เจอ");
    spawn("shop", cfg.shop); changed();
    log("school", actor, null, { shopHere: cfg.shop.name });
    return "📍 ตั้งร้านไม้ตรงที่คุณยืนแล้ว";
  },
  saveShop(actor, p) {
    const s = cfg.shop;
    if (p.name !== undefined) s.name = cleanName(p.name) || s.name;
    if (p.kind !== undefined) s.kind = p.kind === "desk" ? "desk" : "npc";
    if (p.npc !== undefined) s.npc = String(p.npc || "").slice(0, 60);
    if (p.radiusM !== undefined) s.radiusM = clampNum(p.radiusM, 1, 10, 2);
    if (p.on !== undefined) s.on = !!p.on;
    spawn("shop", s); changed();
    log("school", actor, null, { saveShop: s.name });
    return "💾 บันทึกร้านแล้ว";
  },
  saveWand(actor, p) {
    let w = cfg.wands.find((x) => x.id === p.id);
    if (!w) { w = { id: newId("w") }; cfg.wands.push(w); }
    w.wood = cleanName(p.wood) || "ไม่ระบุ";
    w.core = CORES.includes(p.core) ? p.core : cleanName(p.core) || CORES[0];
    w.len = clampNum(p.len, 5, 20, 11);
    w.flex = cleanName(p.flex);
    w.price = clampInt(p.price, 0, 100000, 0);
    w.cur = p.cur === "s" ? "s" : "g";
    w.image = String(p.image || "").slice(0, 200);
    changed();
    log("school", actor, null, { saveWand: wandText(w) });
    return `🪄 บันทึก ${wandText(w)} แล้ว`;
  },
  delWand(actor, p) {
    const i = cfg.wands.findIndex((x) => x.id === p.id);
    if (i < 0) return err("ไม่พบไม้นี้");
    const [w] = cfg.wands.splice(i, 1); changed();
    log("school", actor, null, { delWand: wandText(w) });
    return `🗑 เอา ${wandText(w)} ออกจากร้านแล้ว (คนที่ซื้อไปแล้วยังมีอยู่)`;
  },
  saveRule(actor, p) {
    cfg.wandRule = { mode: p.mode === "random" ? "random" : "buy", randomPrice: clampInt(p.randomPrice, 0, 100000, 7), randomCur: p.randomCur === "s" ? "s" : "g",
      needForSorting: !!p.needForSorting, needForEnroll: !!p.needForEnroll };
    changed();
    log("school", actor, null, { wandRule: JSON.stringify(cfg.wandRule) });
    return "💾 บันทึกกติกาแล้ว";
  },
  takeWand(actor, p) {
    const s = students[String(p.key || "")];
    if (!s || !s.wand) return err("คนนี้ไม่มีไม้");
    const t = wandText(s.wand);
    s.wand = null; save("students");
    const pl = playerByKey(String(p.key));
    if (pl) { try { const b = bag(); if (b) b.refreshBag(pl); } catch { /* ไม่เป็นไร */ } }
    log("school", actor, pl, { takeWand: `${s.name}: ${t}` });
    refreshPages();
    return `เอาไม้ของ ${s.name} คืนแล้ว (ซื้อใหม่ได้)`;
  },
};

let adminOk = false;
function registerWithAdmin() {
  const a = admin();
  adminOk = false;
  if (!a) return false;
  try {
    a.registerPerms(RES, PERMS, "โรงเรียน");
    const mk = (id, name, perm, state, acts, script) => a.registerPage({
      id, name, resource: RES, script: `/${RES}/ui/${script}?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`,
      show: (p) => can(p, perm), state,
      act(p, type, data) {
        const fn = Object.prototype.hasOwnProperty.call(acts, type) ? acts[type] : null;
        if (!fn) return null;
        if (!can(p, perm)) return err("คุณไม่มีสิทธิ์ทำสิ่งนี้");
        return fn(p, data || {});
      },
    });
    adminOk = !!mk(PAGE_REG, "ลงทะเบียนเรียน", "school", regState, REG_ACT, "admin-school.js") && !!mk(PAGE_WAND, "ร้านไม้กายสิทธิ์", "wand", wandState, WAND_ACT, "admin-wand.js");
  } catch (e) { adminOk = false; console.warn(`[${RES}] register admin page failed: ${e && e.message}`); }
  return adminOk;
}

// ---------------------------------------------------------------------
// คำสั่งแชท /checkschool
// ---------------------------------------------------------------------
const yn = (v) => (v ? "✅" : "❌");
function checkLines(p) {
  const k = keyOf(p), s = k ? students[k] : null, y = k ? yearOfKey(k) : 1;
  const fin = finishedOf(p);
  const mine = enrolledIn(s, y);
  const nx = nextRound(y);
  const lines = [
    `Portkey_School v${VERSION} · เมนู Home ${yn(adminOk)} · กระเป๋า ${yn(bagOk)} · บัตรนักเรียน ${yn(!!sid())} · สมุด ${yn(bookOk)} · หอพัก ${yn(dormOk)}`,
    `ตัวละคร: ${k ? `เลข ${k.slice(1)}` : "ยังโหลดไม่เสร็จ"} · ${yearText(y)} · ลงทะเบียน${isOpen(y) ? "เปิดอยู่ ✅" : `ปิดอยู่${nx ? ` (รอบถัดไป ${fmtTime(nx.start)})` : ""}`}`,
    `วิชาที่ลงใน ${yearText(y)}: ${mine.length ? mine.map((n) => (fin && fin.includes(n) ? `${n} ✓` : n)).join(", ") : "ยังไม่ได้ลง"}`,
    `ไม้กายสิทธิ์: ${wandText(s && s.wand) || "ยังไม่มี"}${cfg.wandRule.needForSorting ? " · ต้องมีไม้ก่อนคัดสรร" : ""}`,
  ];
  if (k && pending[k]) lines.push(`คำขอเลื่อนชั้น: รอแอดมินอนุมัติ (${yearText(pending[k].from)} → ${yearText(pending[k].to)})`);
  if (can(p, "school") || can(p, "wand")) {
    lines.push(`[แอดมิน] จุดลงทะเบียน ${cfg.points.length} จุด (ตั้งตำแหน่งแล้ว ${cfg.points.filter((x) => x.set).length}) · ร้านไม้ ${cfg.shop.set ? "ตั้งแล้ว" : "ยังไม่ตั้งตำแหน่ง"} · รอบเปิดลง ${cfg.rounds.length} รอบ · รออนุมัติเลื่อนชั้น ${Object.keys(pending).length} คน`);
  }
  return lines;
}
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "checkschool") return;
  for (const l of checkLines(player)) say(player, l);
});

// ---------------------------------------------------------------------
// เข้าเกม / ออก
// ---------------------------------------------------------------------
function playerOf(x) { return x && typeof x === "object" ? (x.player || (x.session && x.session.player) || null) : null; }
function nameFromCharacter(ch) {
  if (!ch || typeof ch !== "object") return "";
  const full = [ch.firstName || ch.firstname || ch.first_name, ch.middleName || ch.middlename || ch.middle_name, ch.lastName || ch.lastname || ch.last_name].filter(Boolean).join(" ");
  return String(full || ch.name || ch.fullName || ch.displayName || "").trim().slice(0, 60);
}
Events.on("hmp:character:loaded", (payload) => {
  const player = playerOf(payload);
  if (!player) return;
  const ch = payload && payload.character;
  if (ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "") charId.set(player.id, String(ch.id));
  const n = nameFromCharacter(ch);
  if (n) charName.set(player.id, n);
  setTimeout(() => { stu(player, true); pushSpots(player); }, 3000);
});
Events.on("playerConnect", (player) => { setTimeout(() => { if (player && player.connected !== false) pushSpots(player); }, 8000); });
Events.on("playerDisconnect", (player) => { if (!player) return; openAt.delete(player.id); charId.delete(player.id); charName.delete(player.id); });

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, retryTimer = null, roundTimer = null;
const linkText = () => `admin ${adminOk ? "ok" : "MISSING"}, bag ${bagOk ? "ok" : "MISSING"}, studenid ${sid() ? "ok" : "MISSING"}, dormitory ${dormOk ? "ok" : "MISSING"}, book ${bookOk ? "ok" : "waiting"}`;
function linkMissing() {
  if (!adminOk) registerWithAdmin();
  if (!bagOk) registerWithBag();
  if (!dormOk) hookDorm();
  if (!bookOk) hookBook();
  return adminOk && bagOk && dormOk;
}
function startUp() {
  if (started) return;
  started = true;
  linkMissing();
  spawnAll();
  broadcastSpots();
  console.log(`[${RES}] v${VERSION} ready: ${cfg.points.length} points, ${cfg.subjects.length} subjects, ${Object.keys(students).length} students · ${linkText()} (data: ${DATA_DIR})`);
  let tries = 0;
  if (!linkMissing()) retryTimer = setInterval(() => { if (linkMissing() || ++tries >= 60) { clearInterval(retryTimer); retryTimer = null; console.log(`[${RES}] links: ${linkText()}`); } }, 2000);
  roundTimer = setInterval(tickRounds, 30000);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) setTimeout(registerWithAdmin, 500);
  if (name === "Portkey_Bag") setTimeout(registerWithBag, 500);
  if (name === "Portkey_Dormitory") setTimeout(hookDorm, 500);
  if (name === "Portkey_Book") setTimeout(hookBook, 500);
});
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name === HOST) adminOk = false;
  if (name === "Portkey_Bag") bagOk = false;
  if (name === "Portkey_Dormitory") dormOk = false;
  if (name === "Portkey_Book") bookOk = false;
  if (name !== RES) return;
  if (retryTimer) clearInterval(retryTimer);
  if (roundTimer) clearInterval(roundTimer);
  flushAll();
  for (const pt of cfg.points) despawn(pt.id);
  despawn("shop");
  try { const a = admin(); if (a) { a.unregisterPage(PAGE_REG); a.unregisterPage(PAGE_WAND); } } catch { /* ไม่เป็นไร */ }
  try { const b = bag(); if (b && typeof b.unregisterVirtualItems === "function") b.unregisterVirtualItems(VID); } catch { /* ไม่เป็นไร */ }
  try { const d = dorm(); if (d && typeof d.removeGate === "function") d.removeGate(RES); } catch { /* ไม่เป็นไร */ }
  started = false;
});

// ให้ชุดทดสอบเรียกใช้ตรรกะได้ (ในเกมไม่มีผล)
if (typeof module === "object" && module && module.exports) {
  module.exports = { VERSION, cfg, students, pending, api, keyOf, yearOf, isOpen, activeRounds, tickRounds, enroll, promote, promoteCheck, buyWand, openPanel, regView, wandView,
    wandGate, virtualProvider, REG_ACT, WAND_ACT, regState, wandState, checkLines, spots, linkMissing, startUp, flushAll,
    links: () => ({ adminOk, bagOk, dormOk, bookOk }) };
}
