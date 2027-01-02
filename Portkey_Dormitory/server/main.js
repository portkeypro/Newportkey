// =====================================================================
// Portkey_Dormitory (ฝั่งเซิร์ฟเวอร์)  v0.8.0
// 🎩 คัดสรรบ้าน (ตัวทดสอบ คนเดียว ยังไม่มีกลุ่ม และยังไม่มีขอตามเพื่อน)
// ลำดับ: ลงทะเบียน > แบบทดสอบ 10 ข้อ > รอคิว > หมวกประกาศบ้าน
// - เริ่มด้วยการกด F ที่จุดลงทะเบียน (v0.3.0) หรือคำสั่งแชต /sorting
// - v0.3.0 คิวลอยเหนือหัว · ถึงคิวแล้ววาร์ปไปจุดเริ่มเดิน แล้วเดินไปที่หมวกเอง
// - v0.5.0 เก้าอี้ หมวก คำพูด และเสียงของหมวกอยู่ที่นี่ทั้งหมด (server/chair.js, server/hat.js, server/rite.js, server/voice.js) ไม่ผูกกับ Portkey_Props
// - เซิร์ฟเป็นคนสุ่มคำถาม เก็บคำตอบ และคิดคะแนน ผู้เล่นส่งมาแค่ "เลือกตัวเลือกที่เท่าไหร่"
// - ทำงานได้ด้วยตัวเอง ไม่เรียกและไม่พึ่ง resource อื่น
// - ผลคัดสรรเก็บใน data\\Portkey_Dormitory\\sortings.json · resource อื่นถามบ้านได้ทาง Exports.get("Portkey_Dormitory", "api")
// - เวลาในเกมคิดเองจากเวลาไทย ตามสเปก: 1 วันในเกม = 2 ชั่วโมงจริง และ 06:00 เวลาไทย = 06:00 ในเกม
// - ค่าทั้งหมดอยู่ใน data\Portkey_Dormitory\config.json แก้แล้วพิมพ์ pkdorm reload
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Dormitory";
const VERSION = "0.17.0";

// ---------------------------------------------------------------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+ หน้า "ป้าย F"): ปุ่ม ชื่อป้าย ความสูง ระยะ มาจากตัวกลาง
// ครั้งแรกที่ลงทะเบียน ตัวกลางจำค่าเดิมของระบบนี้ไว้ · ไม่มี sixski-hud = ใช้ค่าเดิมและป้ายเดิม
// ---------------------------------------------------------------------
const FP_DEF = {
  "Portkey_Dormitory.register": () => ({ name: "โต๊ะลงทะเบียนคัดสรร", key: "f", text: "ลงทะเบียนคัดสรร", zCm: 100, rangeM: Math.min(30, Math.max(1, Number(cfg.pointRadiusM) || 5)) }),
};
const fpLive = {};   // id -> ค่าจากตัวกลาง
const fpOf = (id) => fpLive[id] || FP_DEF[id]();
function fpChanged() { refreshAdminPage(); }   // ค่าใหม่ไปกับ dorm:conf รอบถัดไป (ทุก 1 วิ)
function fpJoin() {
  let f = null; try { const h = Exports.get("sixski-hud", "api"); f = h && h.fprompt; } catch { f = null; }
  if (!f || typeof f.register !== "function") return;
  for (const id of Object.keys(FP_DEF)) {
    try { const c = f.register(id, { ...FP_DEF[id](), res: RES, onChange: (v) => { fpLive[id] = v; fpChanged(id); } }); if (c) { fpLive[id] = c; fpChanged(id); } }
    catch (e) { console.error(`[${RES}] register F prompt ${id} failed: ${e && e.message}`); }
  }
}
setTimeout(fpJoin, 3000);
Events.on("resourceStart", (name) => { if (name === "sixski-hud") setTimeout(fpJoin, 1000); });
Events.on("resourceStop", (name) => { if (name === "sixski-hud") for (const id of Object.keys(fpLive)) { delete fpLive[id]; fpChanged(id); } });
const HOST = "sixski-admin";       // เมนูแอดมินของทีม (ไม่มีก็ทำงานได้ ใช้คำสั่ง console แทน)
const PAGE_ID = "dorm";

// ---------------------------------------------------------------------
// ค่าเริ่มต้น (ค่าจริงอ่านจาก config.json ห้ามแก้ตัวเลขในโค้ด)
// ---------------------------------------------------------------------
const DEFAULTS = {
  command: "sorting",            // คำสั่งแชตที่ใช้เริ่มลงทะเบียน
  openFrom: "17:00",             // ช่วงเปิดลงทะเบียน (เวลาในเกม)
  openTo: "19:00",
  forceOpen: false,              // true = เปิดรับตลอด (ไว้ทดสอบ)
  realMinutesPerGameDay: 120,    // 1 วันในเกม = กี่นาทีจริง
  anchorRealThai: "06:00",       // เวลาไทยที่เซิร์ฟรีสตาร์ท
  anchorGame: "06:00",           // เวลาในเกมตอนเซิร์ฟกลับมา
  activeDays: 7,                 // "ยังเล่นอยู่" นับย้อนหลังกี่วัน (ใช้ตอนคะแนนเสมอ)
  rejoinGraceSec: 120,           // หลุดระหว่างรอคิว กลับมาภายในกี่วินาทีจึงต่อท้ายคิวได้
  turnTimeoutSec: 60,            // ยังไม่ตั้งเก้าอี้หมวก: ถึงคิวแล้วไม่กด "พร้อมแล้ว" ภายในกี่วินาที ไปต่อท้ายคิว
  hatSpeechSec: 7,               // หมวกพูดกี่วินาทีก่อนประกาศบ้าน (ตอนเสียงยังไม่ครบ ขึ้นเป็นตัวหนังสืออย่างเดียว)
  sitSec: 15,                    // v0.5.0 นั่งเก้าอี้หมวกอย่างน้อยกี่วินาที (เสียงยาวกว่านี้ = นั่งจนพูดจบ)
  hat: null,                     // v0.8.0 หมวกอยู่ตรงไหนของหัว { f, r, u, q, scale } (จัดด้วยเมาส์ในเมนู 🎩 จัดหมวก)
  voice: { volume: 80, gapMs: 300, thinkMs: 1000, shoutM: 45 },   // v0.12.2 เว้นช้าลง + หยุดคิด · ประกาศได้ยินทั้งโถง (เดิม gapMs 120, shoutM 40)
    // v0.5.0 เสียงหมวก: ความดัง % · เว้นระหว่างคำ · ประกาศบ้านได้ยินกี่เมตร
  announceSec: 8,                // ข้อความประกาศบ้านค้างกลางจอกี่วินาที
  ribbonSec: 4,                  // v0.3.39 ริบบิ้นประกาศบ้านสำหรับคนอื่น ค้างกี่วินาที
  // จุดในเกม (ตั้งจากเมนูแอดมิน: ไปยืนตรงจุดแล้วกดปุ่ม) · null = ยังไม่ตั้ง = ไม่ตรวจตำแหน่ง
  points: { register: null, hat: null, start: null },   // start = จุดเริ่มเดิน (v0.3.0) ถึงคิวแล้ววาร์ปมาที่นี่ · hat = เก้าอี้หมวก มี yaw ด้วย (v0.5.0)
  pointRadiusM: 5,               // ต้องอยู่ห่างจุดไม่เกินกี่เมตร
  queueTagHeightCm: 85,          // v0.3.34 ป้ายคิวลอยสูงจากกลางตัวผู้เล่นกี่ซม. ให้อยู่ใต้ชื่อ (เดิม 105)
  queueTagRangeM: 8,             // v0.3.34 ป้ายคิวของคนอื่นเริ่มโผล่ที่กี่เมตร (เดิม 40)
  queueTagClearM: 5,             // v0.3.34 ใกล้กว่ากี่เมตร ป้ายคิวของคนอื่นชัดเต็มที่ (ระหว่างนี้ค่อยๆ ชัดขึ้น)
  groupMax: 4,                   // v0.3.35 มาเป็นกลุ่ม: คนในกลุ่มสูงสุด (รวมหัวหน้า)
  groupInviteRadiusM: 2,         // v0.3.35 คนที่ถูกเชิญต้องอยู่ห่างโต๊ะลงทะเบียนไม่เกินกี่เมตร
  groupInviteSec: 60,            // v0.3.35 คำเชิญหมดอายุในกี่วินาที
  hatLines: {
    normal: "หมวกนิ่งคิดอยู่ครู่หนึ่ง… \"เจ้าเป็นคน{t1}และ{t2} ข้ารู้แล้วว่าเจ้าควรอยู่ที่ไหน\"",
    tie: "หมวกลังเลนานกว่าปกติ… \"เจ้าเป็นคน{t1}และ{t2} เจ้าเหมาะทั้ง{tied}… แต่{house}ต้องการคนอย่างเจ้ามากกว่า\"",
    announce: "{house}!",
  },
};

// ---------------------------------------------------------------------
// บ้านและนิสัย (ตามสเปก 2.4)
// ---------------------------------------------------------------------
const HOUSES = ["Gryffindor", "Slytherin", "Ravenclaw", "Hufflepuff"];
const HOUSE_TH = { Gryffindor: "กริฟฟินดอร์", Slytherin: "สลิธีริน", Ravenclaw: "เรเวนคลอ", Hufflepuff: "ฮัฟเฟิลพัฟ" };
// นิสัย: [ชื่อ, บ้านหลัก (+2), บ้านรอง (+1)]
const TRAITS = {
  B: ["กล้าเสี่ยง", "Gryffindor", "Hufflepuff"],
  D: ["ตรงไปตรงมา", "Gryffindor", "Hufflepuff"],
  A: ["ทะเยอทะยาน", "Slytherin", "Gryffindor"],
  F: ["มองการณ์ไกล", "Slytherin", "Ravenclaw"],
  C: ["อยากรู้", "Ravenclaw", "Gryffindor"],
  K: ["ช่างคิด", "Ravenclaw", "Slytherin"],
  L: ["ภักดี", "Hufflepuff", "Slytherin"],
  P: ["อดทน", "Hufflepuff", "Ravenclaw"],
};

// ---------------------------------------------------------------------
// ที่เก็บไฟล์ (data/Portkey_Dormitory/)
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
const CONFIG_FILE = path.join(DATA_DIR, "config.json");
const RECORDS_FILE = path.join(DATA_DIR, "sortings.json");
const OUTFITS_FILE = path.join(DATA_DIR, "outfits.json");          // v0.3.22 ชุดประจำบ้าน (แอดมินตั้ง)
const GEAR_HIDDEN_FILE = path.join(DATA_DIR, "gear-hidden.json");     // v0.3.29 ชุดที่ใส่แล้วไม่ขึ้น แยกเพศ { M: [], F: [] }
const TRYSNAP_FILE = path.join(DATA_DIR, "try-snapshot.json");   // v0.3.33 ชุดเดิมก่อนลองชุด (คืนได้แม้ restart/หลุด)
const STARTER_FILE = path.join(DATA_DIR, "outfit-starter.json");   // v0.3.32 ตัวละครที่ได้ชุดเริ่มต้น (ไม่มีบ้าน) ไปแล้ว
const OUTFIT_PENDING_FILE = path.join(DATA_DIR, "outfit-pending.json"); // v0.3.22 ล้างบ้านตอนออฟไลน์ เปลี่ยนชุดตอนเข้าเกม

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}

const merged = (s) => ({ ...DEFAULTS, ...s, hatLines: { ...DEFAULTS.hatLines, ...(s.hatLines || {}) }, points: { ...DEFAULTS.points, ...(s.points || {}) }, voice: { ...DEFAULTS.voice, ...(s.voice || {}) } });
let cfg = merged({});
function saveConfig() { try { writeJson(CONFIG_FILE, cfg); return true; } catch (e) { console.warn(`[${RES}] เขียน config ไม่ได้: ${e.message}`); return false; } }
function loadConfig() {
  let saved = null;
  try { if (fs.existsSync(CONFIG_FILE)) saved = readJson(CONFIG_FILE, null); } catch { saved = null; }
  const s = saved && typeof saved === "object" ? saved : {};
  if ([60, 100, 105, 120].includes(s.queueTagHeightCm)) s.queueTagHeightCm = DEFAULTS.queueTagHeightCm; // v0.3.34 ย้ายค่าเริ่มต้นเดิม (60, 100, 105, 120) → 85 (ถ้าเคยตั้งเป็นค่าอื่นไว้ จะไม่แตะ)
  if (s.queueTagRangeM === 40) s.queueTagRangeM = DEFAULTS.queueTagRangeM; // v0.3.34 ค่าเริ่มต้นเดิม 40 → 8
  if (s.voice && typeof s.voice === "object") {   // v0.12.2 ค่าเริ่มต้นเดิมของเสียงหมวก → ค่าใหม่ (ถ้าเคยตั้งเป็นค่าอื่นไว้ จะไม่แตะ)
    if (s.voice.gapMs === 120) s.voice.gapMs = DEFAULTS.voice.gapMs;
    if (s.voice.shoutM === 40 || s.voice.shoutM === 80) s.voice.shoutM = DEFAULTS.voice.shoutM;   // v0.12.5 80 → 45 (มีกรอบห้องโถงแล้วใช้กรอบแทน)
  }
  cfg = merged(s);
  // เขียนกลับ เพื่อให้ไฟล์มีทุกค่า (ค่าใหม่ที่เพิ่มในเวอร์ชันถัดไปจะโผล่ให้แก้ได้)
  try { writeJson(CONFIG_FILE, cfg); } catch (e) { console.warn(`[${RES}] เขียน config ไม่ได้: ${e.message}`); }
}

// คลังคำถาม (server/questions.json)
let BANK = { categories: [] };
function loadBank() {
  const b = readJson(path.join(RES_DIR, "server", "questions.json"), null);
  if (!b || !Array.isArray(b.categories) || !b.categories.length) {
    console.error(`[${RES}] อ่าน server/questions.json ไม่ได้ ระบบคัดสรรจะยังใช้ไม่ได้`);
    return false;
  }
  BANK = b;
  return true;
}

// ผลคัดสรร { accountKey: { name, house, scores, traits, answers, tied, at, lastSeen } }
let records = readJson(RECORDS_FILE, {});
let saveTimer = null;
function saveRecords() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; try { writeJson(RECORDS_FILE, records); } catch (e) { console.warn(`[${RES}] save failed: ${e.message}`); } }, 1000);
}
function flush() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  try { writeJson(RECORDS_FILE, records); } catch { /* ไม่เป็นไร */ }
}

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
const accKey = (p) => String(p.accountId || p.nickname || p.id);
// v0.3.5: สถานะลงทะเบียนผูกกับชื่อตัวละคร (คงที่เมื่อเข้าเซิร์ฟใหม่) ไม่ใช่เลข ID ที่เซิร์ฟรันให้
// v0.3.36 จำชื่อตัวละครไว้กับตัวผู้เล่น: คนที่หลุดไปแล้ว ชื่อหายเหลือแต่เลขไอดี (คิวผี "20") แต่ยังจับคู่ได้ถูกคน
const keyCache = new WeakMap();
const sk = (p) => {
  if (!p || typeof p !== "object") return String(p);
  let n = "";
  try { n = String(p.nickname || p.name || ""); } catch { n = ""; }
  if (n) { keyCache.set(p, n); return n; }   // มีชื่อ = ใช้ชื่อตอนนี้ (เปลี่ยนตัวละครก็ตาม)
  const c = keyCache.get(p); if (c) return c;
  try { return String(accKey(p)); } catch { return String(p.id); }
};
/** ผู้เล่นคนเดียวกันไหม (ตัวเดิม หรือชื่อตัวละครเดียวกัน เช่น เข้าเกมใหม่) */
const same = (a, b) => !!a && !!b && (a === b || (!a.fake && !b.fake && sk(a) === sk(b)));
const isCer = (p) => !!(ceremony && same(ceremony.player, p));
const qIndex = (p) => queue.findIndex((x) => same(x, p));
function nameOf(p) {
  try { return String(p.nickname || p.name || p.id || "?"); } catch { return "?"; }
}
/** v0.7.0 ชื่อที่กรอกตอนสร้างตัวละคร ("" = ตัวละครยังโหลดไม่เสร็จ) */
function characterName(p) {
  try {
    const core = Imports.get("hmp-core"), ch = core && core.characters && core.characters.active(p); if (!ch) return "";
    const full = [ch.firstName, ch.middleName, ch.lastName].map((x) => String(x || "").trim()).filter(Boolean).join(" ");
    return full || String(ch.name || ch.fullName || ch.displayName || "").trim();
  } catch { return ""; }
}
/** ชื่อที่ผู้เล่นเห็น: ชื่อตัวละคร ยังไม่โหลด = ชื่อบัญชี · nameOf ใช้กับ log และรหัสในระบบเท่านั้น */
const roleName = (p) => characterName(p) || nameOf(p);
/** ชื่อบัญชีไว้ต่อท้ายในหน้าแอดมิน ซ้ำกับชื่อตัวละคร = ไม่ต้องแสดง */
const accOf = (acc, name) => (acc && acc !== name ? acc : "");
// v0.3.6: ส่งข้อความถึงผู้เล่น · ถ้าตัวที่ได้รับมาส่งไม่ได้ ลองตัวออนไลน์ที่ชื่อตัวละครเดียวกัน และบันทึก error ไว้ (เดิมเงียบ)
function send(p, event, payload) {
  const data = JSON.stringify(payload);
  try { p.emit(event, data); return; } catch (e) { console.log(`[${RES}] ส่ง ${event} ถึง ${nameOf(p)} ไม่ได้: ${e && e.message ? e.message : e}`); }
  for (const x of online) {
    if (x === p || sk(x) !== sk(p)) continue;
    try { x.emit(event, data); console.log(`[${RES}] ส่ง ${event} ถึง ${nameOf(p)} ผ่านตัวออนไลน์แทน`); return; } catch { /* ลองตัวถัดไป */ }
  }
}
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "🎩 คัดสรรบ้าน", color: 0xe0b04fff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
const parse = (raw) => { if (typeof raw !== "string") return raw || {}; try { return JSON.parse(raw) || {}; } catch { return {}; } };

// ---------------------------------------------------------------------
// ตำแหน่งและจุด (หน่วยของเกม = เซนติเมตร · วิธีอ่านตำแหน่งเหมือน sixski-admin)
// ---------------------------------------------------------------------
function posOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; const at = l && (l.position && Number.isFinite(Number(l.position.x)) ? { ...l.position, areaId: l.areaId } : l); if (at && Number.isFinite(Number(at.x))) return { x: +at.x, y: +at.y, z: +at.z, yaw: Number(l.yaw ?? at.yaw ?? (l.rotation && l.rotation.yaw)) || 0, areaId: String(at.areaId || "") }; } catch { /* ไม่มี */ }
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z, yaw: 0, areaId: "" }; } catch { /* ไม่มี */ }
  return null;
}
const pointOf = (which) => { const pt = cfg.points && cfg.points[which]; return pt && Number.isFinite(Number(pt.x)) ? pt : null; };
/** v0.6.0 เก้าอี้หมวกที่วางแล้ว พร้อมท่านั่งของแบบนั้น (จุดจากรุ่นก่อนไม่มีตัวเก้าอี้ ต้องวางใหม่ 1 ครั้ง) */
function chairOf() {
  const c = pointOf("hat"), k = c && c.obj && chairs.byId(c.obj.id);
  return k && typeof c.yaw === "number" && Number.isFinite(c.yaw) ? { ...c, clip: k.clip } : null;
}
const radiusM = () => fpOf("Portkey_Dormitory.register").rangeM;
/** ระยะจากผู้เล่นถึงจุด (เมตร) · null = ยังไม่ตั้งจุด หรืออ่านตำแหน่งไม่ได้ · Infinity = คนละพื้นที่ */
function distToPoint(p, which) {
  const pt = pointOf(which); if (!pt) return null;
  const at = posOf(p); if (!at) return null;
  if (pt.areaId && at.areaId && pt.areaId !== at.areaId) return Infinity;
  return Math.hypot(at.x - pt.x, at.y - pt.y, at.z - pt.z) / 100;
}
/** อยู่ที่จุดไหม · ยังไม่ตั้งจุดหรืออ่านตำแหน่งไม่ได้ = ผ่าน (ไม่กันผู้เล่นเพราะระบบอ่านตำแหน่งไม่ได้) */
function atPoint(p, which) { const d = distToPoint(p, which); return d === null || d <= radiusM(); }
/** v0.3.0 วาร์ปผู้เล่นไปที่จุด (วิธีเดียวกับ sixski-admin) · คืน true ถ้าสำเร็จ */
// v0.3.18 เอฟเฟกต์ตอนวาร์ปไปจุดเริ่มเดิน (ตัวเดียวกับตอนสวมหมวก)
const WARP_FX = "/Game/VFX/Particles/Magic/Apparition/P_Apparition_In.P_Apparition_In";
const WARP_DELAY_MS = 1000;      // วาร์ปถึงแล้ว พักก่อนเริ่มเดิน
const WARP_MAX_MS = 12000;       // v0.4.2 ฉากโหลดช้า: รอวาร์ปถึงไม่เกินเท่านี้
function playWarpFx(pos, tag) {
  if (!pos || typeof Fx === "undefined" || !Fx || typeof Fx.create !== "function") return;
  const key = `${RES}-warp-${tag}-${Date.now()}`;
  try {
    const e = Fx.create(key, WARP_FX, { x: pos.x, y: pos.y, z: pos.z, scale: 1, ttl: 3000, streamRange: 15000 });
    try { if (e && pos.areaId && pos.areaId !== "Overland" && typeof e.setVirtualWorld === "function") e.setVirtualWorld(0, pos.areaId); } catch { /* ไม่เป็นไร */ }
  } catch (e) { console.warn(`[${RES}] เล่นเอฟเฟกต์วาร์ปไม่ได้: ${e && e.message}`); }
  setTimeout(() => { try { Fx.destroy(key); } catch { /* หมดเวลาเองแล้ว */ } }, 3500);
}
let teleportId = 0;   // เลขคำสั่งวาร์ปล่าสุด (เกมส่งกลับมาใน playerTeleportCompleted)
function teleportTo(p, pt) {
  if (!pt) return false;
  try { teleportId = Number(p.teleport(pt.x, pt.y, pt.z, { snapToGround: true })) || 0; return true; }
  catch { try { p.position = { x: pt.x, y: pt.y, z: pt.z }; return true; } catch { return false; } }
}

/** มีบ้านแล้วหรือยัง: ดูจากผลคัดสรรของ resource นี้เท่านั้น */
function currentHouse(p) {
  const r = records[accKey(p)];
  return r && HOUSES.includes(r.house) ? r.house : "";
}

// ---------------------------------------------------------------------
// เวลาในเกม: คิดเองจากเวลาไทย (UTC+7) ไม่ถาม resource อื่น
// ---------------------------------------------------------------------
const toMin = (hhmm) => { const m = /^(\d{1,2})[:.](\d{2})$/.exec(String(hhmm || "").trim()); return m ? (Number(m[1]) % 24) * 60 + Number(m[2]) : null; };
const fmtMin = (min) => min === null ? "ไม่ทราบ (sixski-admin ไม่ทำงาน)" : `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(Math.floor(min % 60)).padStart(2, "0")}`;
/** นาทีในเกม (0-1439) ณ เวลาจริง now */
function gameMinutes(now = Date.now()) {
  // ใช้เวลาจาก sixski-admin อย่างเดียว (มาตรฐานเดียวกับเมนูแอดมิน รวมการหยุด/ปรับเวลา)
  // ถ้า sixski-admin ไม่ทำงาน คืน null และปิดรับลงทะเบียน
  try {
    const sx = Exports.get("sixski-admin", "api");
    if (sx && typeof sx.gameMinutes === "function") { const v = sx.gameMinutes(now); if (Number.isFinite(Number(v))) return Math.floor(Number(v)) % 1440; }
  } catch { /* ไม่มี sixski-admin */ }
  return null;
}
function isOpen(min) {
  if (cfg.forceOpen) return true;
  if (min === null) return false;   // ไม่มีนาฬิกาจาก sixski-admin = ปิดรับ
  const a = toMin(cfg.openFrom), b = toMin(cfg.openTo);
  if (a === null || b === null) return true;
  return a <= b ? (min >= a && min < b) : (min >= a || min < b);   // รองรับช่วงที่ข้ามเที่ยงคืน
}

// ---------------------------------------------------------------------
// แบบทดสอบ
// ---------------------------------------------------------------------
const rnd = (n) => Math.floor(Math.random() * n);
function shuffled(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** สุ่มหมวดละ 1 ข้อ เรียงหมวดตามลำดับเรื่อง และสลับตัวเลือกของแต่ละข้อ */
function buildQuiz() {
  return BANK.categories.map((cat, ci) => {
    const qi = rnd(cat.questions.length);
    return { ci, qi, order: shuffled(cat.questions[qi].options.map((_, i) => i)) };
  });
}
function emptyTally() {
  const scores = {}; for (const h of HOUSES) scores[h] = 0;
  const traits = {}; for (const t of Object.keys(TRAITS)) traits[t] = 0;
  return { scores, traits };
}
function applyAnswer(tally, optionTraits) {
  for (const t of optionTraits) {
    const def = TRAITS[t]; if (!def) continue;
    tally.scores[def[1]] += 2;
    tally.scores[def[2]] += 1;
    tally.traits[t] += 1;
  }
}
/** นิสัย 2 อย่างที่เลือกบ่อยที่สุด (เท่ากันสุ่ม) */
function topTraits(traits) {
  return shuffled(Object.keys(TRAITS)).sort((a, b) => traits[b] - traits[a]).slice(0, 2);
}

// สมาชิกที่ยังเล่นอยู่ของแต่ละบ้าน (นับจากผลคัดสรรของ resource นี้)
function activeCounts(now = Date.now()) {
  const out = {}; for (const h of HOUSES) out[h] = 0;
  const since = now - Number(cfg.activeDays || 7) * 86400000;
  for (const r of Object.values(records)) {
    if (r && HOUSES.includes(r.house) && Number(r.lastSeen || r.at || 0) >= since) out[r.house] += 1;
  }
  return out;
}
/** กฎตัดสินบ้าน (สเปก 2.7 ข้อ 2-4): คะแนนสูงสุด > เสมอไปบ้านที่คนน้อยกว่า > ยังเท่ากันสุ่ม */
function decideHouse(scores, counts) {
  const top = Math.max(...HOUSES.map((h) => scores[h]));
  const tied = HOUSES.filter((h) => scores[h] === top);
  if (tied.length === 1) return { house: tied[0], tied, rule: "top" };
  const fewest = Math.min(...tied.map((h) => counts[h] || 0));
  const least = tied.filter((h) => (counts[h] || 0) === fewest);
  if (least.length === 1) return { house: least[0], tied, rule: "fewer" };
  return { house: least[rnd(least.length)], tied, rule: "random" };
}
function joinTh(list) { return list.length <= 1 ? (list[0] || "") : `${list.slice(0, -1).join(" ")}และ${list[list.length - 1]}`; }
function hatSpeech(result) {
  const [t1, t2] = result.top.map((t) => TRAITS[t][0]);
  const tpl = result.tied.length > 1 ? cfg.hatLines.tie : cfg.hatLines.normal;
  return String(tpl).replace("{t1}", t1).replace("{t2}", t2)
    .replace("{tied}", joinTh(result.tied.map((h) => HOUSE_TH[h]))).replace("{house}", HOUSE_TH[result.house]);
}

// ---------------------------------------------------------------------
// v0.5.0 เก้าอี้หมวก และเสียงหมวก
// ---------------------------------------------------------------------
const chairs = require(path.join(RES_DIR, "server", "chair.js"));
const { createRite } = require(path.join(RES_DIR, "server", "rite.js"));
const { createVoice } = require(path.join(RES_DIR, "server", "voice.js"));
const warnLine = (t) => console.warn(`[${RES}] ${t}`);
const chair3d = chairs.createChair({ WorldObject: typeof WorldObject === "undefined" ? null : WorldObject, Vector3: typeof Vector3 === "function" ? Vector3 : null, warn: warnLine });
/** วางเก้าอี้หมวกตามที่บันทึกไว้ · ยังไม่ตั้ง = ไม่มีเก้าอี้ */
function chairShow() { const c = chairOf(); if (c) chair3d.show(c.obj, c.areaId, true); else chair3d.hide(); }
const hats = require(path.join(RES_DIR, "server", "hat.js"));
const hat3d = hats.createHat({ WorldObject: typeof WorldObject === "undefined" ? null : WorldObject, Vector3: typeof Vector3 === "function" ? Vector3 : null, Quaternion: typeof Quaternion === "function" ? Quaternion : null, warn: warnLine });
const hatPose = () => hats.cleanPose(cfg.hat) || { ...hats.DEFAULT };
const hatOnHead = { on: (chair, head) => hat3d.show(hats.place(hats.headOf(chair, head), chair.yaw, hatPose()), chair.areaId), off: () => hat3d.hide() };
const rite = createRite({ hat: hatOnHead, setTimeout, clearTimeout, Fx: typeof Fx === "undefined" ? null : Fx, posOf, nameOf, send, warn: warnLine, teleport: (p, pt) => teleportTo(p, pt), pass: (p, on) => chair3d.pass(p, on) });
const voice = createVoice({ dir: path.join(DATA_DIR, "voice"), defaultDir: path.join(RES_DIR, "voice-default"), traits: Object.fromEntries(Object.entries(TRAITS).map(([k, v]) => [k, v[0]])), houses: HOUSE_TH, warn: warnLine });
const inRange = (v, lo, hi, def) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
const voiceGap = () => inRange(cfg.voice.gapMs, 0, 2000, 300);
const voiceThink = () => inRange(cfg.voice.thinkMs, 0, 4000, 1000);   // v0.12.2 หยุดคิดตรงจุดสำคัญของประโยค และก่อนตะโกนชื่อบ้าน
const voiceVol = () => inRange(cfg.voice.volume, 0, 100, 80) / 100;
const voiceSent = new WeakMap();          // ผู้เล่น -> Set(ไฟล์เสียงที่ส่งไปแล้ว)
/** ส่งไฟล์เสียงที่เครื่องนี้ยังไม่มี */
function voiceGive(p, segs) {
  if (!voiceSent.has(p)) voiceSent.set(p, new Set());
  const had = voiceSent.get(p);
  for (const s of segs) { if (had.has(s.ver)) continue; had.add(s.ver); send(p, "dorm:clip", { ver: s.ver, b64: voice.data(s.ver) }); }
}
/** สั่งเล่นเสียงต่อกัน · o.show = ขึ้นตัวหนังสือตามเสียงด้วย · o.house = ขึ้นเป็นชื่อบ้านตัวใหญ่ · o.cut = หยุดเสียงเก่าก่อน */
function voicePlay(p, segs, o = {}) {
  voiceGive(p, segs);
  const gap = voiceGap(), think = voiceThink();
  send(p, "dorm:say", { segs: segs.map((s) => ({ ver: s.ver, text: s.text, sec: s.sec, after: s.think ? think : gap })), gapMs: gap, vol: voiceVol(), ...o });
}
/** คนที่อยู่ใกล้เก้าอี้พอจะได้ยินประกาศบ้าน (รวมคนที่นั่ง) */
/** v0.12.5 ขอบเขตห้องโถงใหญ่ที่ปักไว้ในเมนูห้องโถงใหญ่ของ Portkey_Props (v1.12.0+) · ไม่มี Props = null */
function propsInHall() { try { const a = Exports.get("Portkey_Props", "api"); return a && typeof a.inHall === "function" ? (q) => { try { return !!a.inHall(q); } catch { return false; } } : null; } catch { return null; } }
const SHOUT_UP_CM = 600;   // v0.12.5 แบบวัดระยะ: นับเฉพาะคนชั้นเดียวกับเก้าอี้ (สูงต่ำไม่เกิน 6 ม.)
function hearers(p) {
  const out = [p];
  // v0.12.5 คนที่นั่งอยู่ในกรอบห้องโถงใหญ่ (Props) = ได้ยินทุกคนที่อยู่ในกรอบ คนนอกกรอบไม่ได้ยิน
  const inHall = propsInHall();
  if (inHall && inHall(p)) {
    for (const q of livePlayers() || []) if (q !== p && !same(q, p) && inHall(q)) out.push(q);
    return out;
  }
  // ยังไม่ได้ปักกรอบ / เก้าอี้อยู่นอกกรอบ = วัดระยะจากเก้าอี้ ชั้นเดียวกัน
  const c = chairOf() || posOf(p), m = inRange(cfg.voice.shoutM, 5, 200, 45) * 100;
  for (const q of livePlayers() || []) {
    if (q === p || same(q, p)) continue;
    const at = posOf(q);
    if (!c || !at || (c.areaId && at.areaId && c.areaId !== at.areaId)) continue;
    if (Math.abs(at.z - c.z) > SHOUT_UP_CM) continue;
    if (Math.hypot(at.x - c.x, at.y - c.y, at.z - c.z) <= m) out.push(q);
  }
  return out;
}

// ---------------------------------------------------------------------
// สถานะของผู้เล่น
// ---------------------------------------------------------------------
const online = new Set();                 // ผู้เล่นที่ออนไลน์
const sessions = new Map();               // player -> { phase, quiz, idx, tally, answers, result }
const queue = [];                         // ผู้เล่นที่ตอบครบแล้ว รอขึ้นพิธี
const waiting = new Map();                // accountKey -> { result, until } (หลุดระหว่างรอคิว)
let ceremony = null;                      // { player, stage: "turn"|"speech"|"sit"|"test", timer, chair (นั่งเก้าอี้หมวก), test (แอดมินลอง) }

function questionPayload(s) {
  const item = s.quiz[s.idx];
  const cat = BANK.categories[item.ci];
  const q = cat.questions[item.qi];
  return { no: s.idx + 1, total: s.quiz.length, q: q.q, options: item.order.map((oi) => q.options[oi].t) };
}

function openRegistration(p) {
  if (!BANK.categories.length) { say(p, "ระบบคัดสรรยังไม่พร้อม แจ้งแอดมินให้ตรวจ console"); return; }
  const have = currentHouse(p);
  if (have) { say(p, `คุณอยู่บ้าน${HOUSE_TH[have]}แล้ว ลงทะเบียนคัดสรรซ้ำไม่ได้`); return; }
  { const why = gateWhy(p); if (why) { say(p, why); return; } }   // v0.3.42 เงื่อนไขจาก resource อื่น (เช่น ต้องมีไม้กายสิทธิ์ก่อน)
  const s = sessions.get(sk(p));
  if (s && s.gid && groups.has(s.gid)) { const g = groups.get(s.gid); if (s.phase === "quiz" && !g.vote) send(p, "dorm:question", questionPayload(s)); else pushGroup(g); return; }   // v0.3.35 อยู่ในกลุ่ม
  if (s && s.phase === "quiz") { send(p, "dorm:question", questionPayload(s)); return; }
  if (s && (s.phase === "queue" || s.phase === "turn" || s.phase === "speech")) { say(p, "คุณตอบแบบทดสอบครบแล้ว รอคิวพิธีสวมหมวกอยู่"); pushQueue(); return; }
  // หลุดระหว่างรอคิว แล้วกลับมาทันเวลา: ต่อท้ายคิว ไม่ต้องทำแบบทดสอบใหม่
  const w = waiting.get(accKey(p));
  if (w) {
    waiting.delete(accKey(p));
    if (w.until >= Date.now()) { sessions.set(sk(p), { phase: "queue", result: w.result }); queue.push(p); say(p, "กลับมาทันเวลา คุณไปต่อท้ายคิวพิธีสวมหมวก"); pushQueue(); pump(); return; }
    say(p, "กลับมาไม่ทันเวลา ต้องทำแบบทดสอบใหม่");
  }
  if (inviteOf(sk(p))) { const iv = inviteOf(sk(p)); sendInvite(iv.g, sk(p)); return; }   // v0.3.35 มีคำเชิญค้างอยู่
  if (!atPoint(p, "register")) { say(p, "ต้องไปที่โต๊ะลงทะเบียนก่อน จึงจะลงทะเบียนคัดสรรได้"); return; }
  const min = gameMinutes();
  const open = isOpen(min);
  sessions.set(sk(p), { phase: open ? "register" : "closed" });
  send(p, "dorm:register", { open, name: roleName(p), now: fmtMin(min), from: cfg.openFrom, to: cfg.openTo, total: BANK.categories.length, groupMax: groupMax() });
}

function startQuiz(p) {
  const s = sessions.get(sk(p));
  if (currentHouse(p)) return;
  if (!s || s.phase !== "register") {            // v0.3.2 บอกสาเหตุแทนการเงียบ
    console.log(`[${RES}] ${nameOf(p)} กดเริ่มแบบทดสอบแต่สถานะ=${s ? s.phase : "ไม่มี"} (ต้องกด F ที่โต๊ะก่อน)`);
    say(p, "ยังไม่ได้เปิดหน้าลงทะเบียน กด F ที่โต๊ะลงทะเบียนก่อนแล้วค่อยกดปุ่มอีกครั้ง");
    return;
  }
  const fresh = { phase: "quiz", quiz: buildQuiz(), idx: 0, tally: emptyTally(), answers: [] };
  sessions.set(sk(p), fresh);
  console.log(`[${RES}] ${nameOf(p)} ลงทะเบียนและเริ่มทำแบบทดสอบ`);
  send(p, "dorm:question", questionPayload(fresh));
}

function answer(p, d) {
  const s = sessions.get(sk(p));
  if (!s || s.phase !== "quiz") return;
  const g = s.gid ? groups.get(s.gid) : null;
  if (g && g.vote) { pushGroup(g); return; }   // v0.3.35 รอสมาชิกตัดสินเรื่องคนหลุดก่อน
  if (Number(d.no) !== s.idx + 1) { send(p, "dorm:question", questionPayload(s)); return; }   // กันกดซ้ำ/ข้อไม่ตรง
  const pick = Math.floor(Number(d.pick));
  const item = s.quiz[s.idx];
  if (!(pick >= 0 && pick < item.order.length)) return;
  const oi = item.order[pick];
  const q = BANK.categories[item.ci].questions[item.qi];
  applyAnswer(s.tally, q.options[oi].traits);
  s.answers.push({ category: item.ci, question: item.qi, option: oi });
  s.idx += 1;
  if (s.idx < s.quiz.length) { send(p, "dorm:question", questionPayload(s)); if (g) pushGroup(g, true); return; }
  if (g) { groupMemberDone(g, p, s); return; }   // v0.3.35 กลุ่ม: รอทุกคนตอบครบก่อน แล้วรวมคะแนน
  // ตอบครบ: เก็บคะแนนไว้ รอคิว (ตัดสินบ้านตอนขึ้นพิธี เพื่อใช้จำนวนสมาชิกล่าสุด)
  sessions.set(sk(p), { phase: "queue", result: { scores: s.tally.scores, traits: s.tally.traits, answers: s.answers } });
  queue.push(p);
  console.log(`[${RES}] ${nameOf(p)} ตอบครบแล้ว เข้าคิวลำดับ ${queue.length + (ceremony ? 1 : 0)}`);
  pushQueue();
  pump();
}

// ---------------------------------------------------------------------
// v0.3.35 มาเป็นกลุ่ม (สเปก 2.5)
// หัวหน้าเลือก "มาเป็นกลุ่ม" ที่โต๊ะ > เชิญเพื่อนด้วยไอดี (ต้องอยู่ใกล้โต๊ะ ยังไม่มีบ้าน) > เพื่อนกดเข้ากลุ่ม
// > สมาชิกลงนาม (= พร้อม) > หัวหน้าลงนามคนสุดท้าย แล้วทุกคนเริ่มแบบทดสอบพร้อมกัน
// > ทุกคนตอบของตัวเอง หมวกรวมคะแนนทั้งกลุ่ม ส่งทุกคนไปบ้านเดียวกัน แล้วเข้าคิวพิธีต่อกัน
// คนหลุดระหว่างทำแบบทดสอบ: คนที่เหลือเลือก "ไปต่อโดยไม่รอ" หรือ "ยกเลิกแล้วเริ่มใหม่" ต้องเลือกเหมือนกันทุกคน
// ---------------------------------------------------------------------
const groups = new Map();     // gid -> { id, leader, members: [sk], names: { sk: ชื่อ }, signed: Set, invites: Map(sk -> { until, timer, name }), phase: "lobby"|"quiz", done: Map(sk -> result), dropped: [ชื่อ], vote: bool, votes: Map(sk -> "go"|"restart") }
const groupOfKey = new Map(); // sk -> gid
let groupSeq = 0;
const groupMax = () => Math.min(8, Math.max(2, Number(cfg.groupMax) || 4));
const liveOf = (key) => [...online].find((x) => sk(x) === key) || null;
function inviteOf(key) { for (const g of groups.values()) if (g.invites.has(key)) return { g, iv: g.invites.get(key) }; return null; }
function groupSize(g) { return g.members.length + g.invites.size; }

function groupState(g, key) {
  const lead = g.leader === key;
  const all = g.members.filter((k) => k !== g.leader).concat([g.leader]);   // หัวหน้าอยู่ล่างสุด (ลงนามคนสุดท้าย)
  const members = all.map((k) => {
    const s = sessions.get(k);
    const prog = s && s.phase === "quiz" && s.quiz ? { no: s.idx, total: s.quiz.length } : null;
    return { name: g.names[k] || k, me: k === key, leader: k === g.leader, signed: g.signed.has(k), done: g.done.has(k), prog, vote: g.votes.get(k) || "" };
  });
  const others = g.members.filter((k) => k !== g.leader);
  return {
    gid: g.id, phase: g.phase, lead, me: g.names[key] || key, leaderName: g.names[g.leader] || "", members,
    invites: [...g.invites.values()].map((iv) => ({ name: iv.name, sec: Math.max(0, Math.ceil((iv.until - Date.now()) / 1000)) })),
    free: Math.max(0, groupMax() - groupSize(g)), max: groupMax(),
    leaderCanSign: others.length > 0 && others.every((k) => g.signed.has(k)),
    vote: g.vote, dropped: g.dropped.slice(), myVote: g.votes.get(key) || "",
  };
}
/** ส่งหน้ากลุ่มให้ทุกคน · quietQuiz = ไม่ส่งให้คนที่กำลังตอบอยู่ (แค่อัปเดตความคืบหน้าให้คนที่รอ) */
function pushGroup(g, quietQuiz) {
  for (const k of g.members) {
    const p = liveOf(k); if (!p) continue;
    const s = sessions.get(k);
    if (g.phase === "quiz" && !g.vote && s && s.phase === "quiz") { if (!quietQuiz) send(p, "dorm:question", questionPayload(s)); continue; }
    send(p, "dorm:group", groupState(g, k));
  }
}
function sendInvite(g, key) {
  const iv = g.invites.get(key), p = liveOf(key); if (!iv || !p) return;
  send(p, "dorm:invite", { from: g.names[g.leader] || "", sec: Math.max(0, Math.ceil((iv.until - Date.now()) / 1000)), members: g.members.map((k) => ({ name: g.names[k] || k, leader: k === g.leader })), me: roleName(p) });
}
function groupNote(g, text, except) { for (const k of g.members) { if (k === except) continue; const p = liveOf(k); if (p) say(p, text); } }
function groupDelete(g) {
  for (const [k, iv] of g.invites) { clearTimeout(iv.timer); const p = liveOf(k); if (p) send(p, "dorm:inviteEnd", {}); }
  g.invites.clear();
  for (const k of g.members) groupOfKey.delete(k);
  groups.delete(g.id);
}

/** หัวหน้าเลือก "มาเป็นกลุ่ม" */
function groupCreate(p) {
  const key = sk(p), s = sessions.get(key);
  if (currentHouse(p)) return;
  if (!s || s.phase !== "register") { say(p, "ยังไม่ได้เปิดหน้าลงทะเบียน กด F ที่โต๊ะลงทะเบียนก่อน"); return; }
  if (groupOfKey.has(key)) { pushGroup(groups.get(groupOfKey.get(key))); return; }
  const g = { id: `g${++groupSeq}`, leader: key, members: [key], names: { [key]: roleName(p) }, signed: new Set(), invites: new Map(), phase: "lobby", done: new Map(), dropped: [], vote: false, votes: new Map() };
  groups.set(g.id, g); groupOfKey.set(key, g.id);
  sessions.set(key, { phase: "group", gid: g.id });
  console.log(`[${RES}] ${nameOf(p)} ตั้งกลุ่มคัดสรร ${g.id}`);
  pushGroup(g);
}
/** หัวหน้าเชิญด้วยไอดีผู้เล่น */
function groupInvite(p, rawId) {
  const key = sk(p), g = groups.get(groupOfKey.get(key));
  if (!g || g.leader !== key || g.phase !== "lobby") return;
  const id = String(rawId == null ? "" : rawId).trim();
  const t = id ? [...online].find((x) => sidOf(x) === id) : null;
  const fail = (m) => { send(p, "dorm:groupMsg", { text: m }); };
  if (!t) return fail(`ไม่พบผู้เล่นไอดี ${id || "-"} ที่ออนไลน์อยู่`);
  const tk = sk(t);
  if (tk === key) return fail("เชิญตัวเองไม่ได้");
  if (g.members.includes(tk)) return fail(`${roleName(t)} อยู่ในกลุ่มแล้ว`);
  if (g.invites.has(tk)) return fail(`เชิญ ${roleName(t)} ไปแล้ว รอตอบอยู่`);
  if (groupSize(g) >= groupMax()) return fail(`กลุ่มเต็มแล้ว (ไม่เกิน ${groupMax()} คน)`);
  if (currentHouse(t)) return fail(`${roleName(t)} มีบ้านแล้ว`);
  if (groupOfKey.has(tk) || inviteOf(tk)) return fail(`${roleName(t)} อยู่ในกลุ่มอื่นหรือมีคำเชิญอื่นค้างอยู่`);
  const ts = sessions.get(tk);
  if (ts && !(ts.phase === "register" || ts.phase === "closed")) return fail(`${roleName(t)} กำลังทำแบบทดสอบหรือรอคิวอยู่`);
  const d = distToPoint(t, "register"), lim = Math.max(0.5, Number(cfg.groupInviteRadiusM) || 2);
  if (d !== null && d > lim) return fail(`${roleName(t)} ต้องอยู่ใกล้โต๊ะลงทะเบียน (ไม่เกิน ${lim} เมตร)`);
  const sec = Math.max(10, Number(cfg.groupInviteSec) || 60);
  const iv = { name: roleName(t), until: Date.now() + sec * 1000, timer: null };
  iv.timer = setTimeout(() => {
    if (g.invites.get(tk) !== iv) return;
    g.invites.delete(tk);
    const x = liveOf(tk); if (x) send(x, "dorm:inviteEnd", {});
    const lp = liveOf(g.leader); if (lp) say(lp, `คำเชิญถึง ${iv.name} หมดเวลาแล้ว`);
    pushGroup(g);
  }, sec * 1000);
  g.invites.set(tk, iv);
  if (ts) sessions.delete(tk);   // ปิดหน้าลงทะเบียนของเขา (ถ้าเปิดค้างไว้)
  sendInvite(g, tk);
  say(t, `${roleName(p)} ชวนคุณมาคัดสรรบ้านเป็นกลุ่ม`);
  pushGroup(g);
}
function inviteAnswer(p, accept) {
  const key = sk(p), found = inviteOf(key);
  if (!found) { send(p, "dorm:inviteEnd", {}); return; }
  const { g, iv } = found;
  clearTimeout(iv.timer); g.invites.delete(key);
  const lp = liveOf(g.leader);
  if (!accept) { send(p, "dorm:inviteEnd", {}); if (lp) say(lp, `${roleName(p)} ไม่เข้ากลุ่ม`); pushGroup(g); return; }
  if (g.phase !== "lobby" || currentHouse(p) || groupOfKey.has(key)) { send(p, "dorm:inviteEnd", {}); say(p, "เข้ากลุ่มไม่ได้แล้ว"); pushGroup(g); return; }
  g.members.push(key); g.names[key] = roleName(p); groupOfKey.set(key, g.id);
  sessions.set(key, { phase: "group", gid: g.id });
  groupNote(g, `${roleName(p)} เข้ากลุ่มแล้ว`, key);
  pushGroup(g);
}
/** ลงนาม = พร้อม · หัวหน้าลงนามได้เมื่อทุกคนลงนามครบ แล้วเริ่มทันที */
function groupSign(p) {
  const key = sk(p), g = groups.get(groupOfKey.get(key));
  if (!g || g.phase !== "lobby") return;
  if (g.leader !== key) { g.signed.add(key); pushGroup(g); return; }
  const others = g.members.filter((k) => k !== key);
  if (!others.length) { send(p, "dorm:groupMsg", { text: "ต้องมีเพื่อนในกลุ่มอย่างน้อย 1 คน" }); pushGroup(g); return; }
  if (!others.every((k) => g.signed.has(k))) { send(p, "dorm:groupMsg", { text: "รอให้ทุกคนลงนามครบก่อน" }); pushGroup(g); return; }
  g.signed.add(key);
  groupStart(g);
}
function groupStart(g) {
  for (const [k, iv] of g.invites) { clearTimeout(iv.timer); const x = liveOf(k); if (x) send(x, "dorm:inviteEnd", {}); }
  g.invites.clear();
  g.phase = "quiz"; g.done.clear(); g.dropped = []; g.vote = false; g.votes.clear();
  for (const k of g.members) sessions.set(k, { phase: "quiz", gid: g.id, quiz: buildQuiz(), idx: 0, tally: emptyTally(), answers: [] });
  console.log(`[${RES}] กลุ่ม ${g.id} (${g.members.map((k) => g.names[k]).join(", ")}) เริ่มทำแบบทดสอบ`);
  pushGroup(g);
}
/** สมาชิกออกจากกลุ่มเอง (ก่อนหัวหน้าลงนาม) · หัวหน้ากด = ยกเลิกทั้งกลุ่ม */
function groupLeave(p) {
  const key = sk(p), g = groups.get(groupOfKey.get(key));
  if (!g) { sessions.delete(key); return; }
  if (g.phase !== "lobby") { pushGroup(g); return; }
  if (g.leader === key) {
    groupNote(g, `${g.names[key]} ยกเลิกกลุ่มแล้ว`, key);
    for (const k of g.members) { sessions.delete(k); const x = liveOf(k); if (x) send(x, "dorm:left", {}); }
    groupDelete(g);
    return;
  }
  removeMember(g, key);
  sessions.delete(key);
  send(p, "dorm:left", {});
  groupNote(g, `${roleName(p)} ออกจากกลุ่มแล้ว`);
  pushGroup(g);
}
function removeMember(g, key) {
  g.members = g.members.filter((k) => k !== key);
  g.signed.delete(key); g.done.delete(key); g.votes.delete(key);
  groupOfKey.delete(key);
  if (g.leader === key && g.members.length) { g.leader = g.members[0]; groupNote(g, `${g.names[g.leader]} เป็นหัวหน้ากลุ่มแทน`); }
}
/** หลุดเกม: ลบคำเชิญ / ออกจากกลุ่ม · ระหว่างทำแบบทดสอบ = ถามคนที่เหลือ */
function groupDrop(key, why) {
  why = why || "หลุดจากเกม";
  const inv = inviteOf(key);
  if (inv) { clearTimeout(inv.iv.timer); inv.g.invites.delete(key); pushGroup(inv.g); }
  const g = groups.get(groupOfKey.get(key));
  if (!g) return;
  const name = g.names[key] || key;
  removeMember(g, key);
  if (!g.members.length) { groupDelete(g); return; }
  if (g.phase === "lobby") { groupNote(g, `${name} ${why} ออกจากกลุ่มแล้ว`); pushGroup(g); return; }
  g.dropped.push(name); g.vote = true; g.votes.clear();
  groupNote(g, `${name} ${why} เลือก "ไปต่อโดยไม่รอ" หรือ "ยกเลิกแล้วเริ่มใหม่"`);
  pushGroup(g);
}
/** คนที่เหลือเลือกเรื่องคนหลุด: ต้องเลือกเหมือนกันทุกคน */
function groupVote(p, choice) {
  const key = sk(p), g = groups.get(groupOfKey.get(key));
  if (!g || !g.vote || (choice !== "go" && choice !== "restart")) return;
  g.votes.set(key, choice);
  const all = g.members.map((k) => g.votes.get(k));
  if (all.some((v) => !v) || new Set(all).size > 1) { pushGroup(g); return; }
  g.vote = false; g.votes.clear(); g.dropped = [];
  if (choice === "restart") {
    g.phase = "lobby"; g.signed.clear(); g.done.clear();
    for (const k of g.members) sessions.set(k, { phase: "group", gid: g.id });
    groupNote(g, "ยกเลิกแบบทดสอบของกลุ่มแล้ว ลงนามใหม่เพื่อเริ่มอีกครั้ง");
    pushGroup(g);
    return;
  }
  groupNote(g, "กลุ่มไปต่อโดยไม่รอ");
  pushGroup(g);
  groupCheckDone(g);
}
function groupMemberDone(g, p, s) {
  const key = sk(p);
  const result = { scores: s.tally.scores, traits: s.tally.traits, answers: s.answers };
  g.done.set(key, result);
  sessions.set(key, { phase: "gwait", gid: g.id, result });
  console.log(`[${RES}] ${nameOf(p)} ตอบครบแล้ว (กลุ่ม ${g.id} ${g.done.size}/${g.members.length})`);
  pushGroup(g, true);
  groupCheckDone(g);
}
/** ทุกคนตอบครบ: รวมคะแนนทั้งกลุ่ม ตัดสินบ้านเดียว แล้วเข้าคิวพิธีต่อกัน */
function groupCheckDone(g) {
  if (g.vote || g.phase !== "quiz" || !g.members.length || !g.members.every((k) => g.done.has(k))) return;
  const sum = {}; for (const h of HOUSES) sum[h] = 0;
  for (const k of g.members) for (const h of HOUSES) sum[h] += Number(g.done.get(k).scores[h]) || 0;
  const dec = decideHouse(sum, activeCounts());
  console.log(`[${RES}] กลุ่ม ${g.id} -> ${dec.house} (รวม ${HOUSES.map((h) => `${h[0]}${sum[h]}`).join(" ")})`);
  const order = g.members.slice();
  groupDelete(g);
  for (const k of order) {
    const p = liveOf(k); if (!p) continue;
    const r = { ...g.done.get(k), groupHouse: dec.house, groupScores: sum };
    sessions.set(k, { phase: "queue", result: r });
    queue.push(p);
  }
  pushQueue();
  pump();
}

// ---------------------------------------------------------------------
// คิวและพิธีสวมหมวก (ขึ้นทีละคน)
// ---------------------------------------------------------------------
function pushQueue() {
  const ahead = ceremony ? 1 : 0;
  queue.forEach((p, i) => send(p, "dorm:queue", { pos: i + 1 + ahead, size: queue.length + ahead }));
}
function clearCeremony() {
  if (ceremony && ceremony.timer) clearTimeout(ceremony.timer);
  const chair = ceremony && ceremony.chair;
  ceremony = null;
  if (chair) rite.stop();   // ลุก ถอดหมวก
}
/** v0.3.36 คนที่ยังไม่เข้าคิว: กำลังทำแบบทดสอบ รวมกลุ่มในห้องรอ หรือรอเพื่อนในกลุ่มตอบ */
const TEST_PHASE = { quiz: "กำลังทำแบบทดสอบ", group: "รวมกลุ่มอยู่ในห้องรอ", gwait: "ตอบครบแล้ว รอเพื่อนในกลุ่ม" };
function testingList() {
  const out = [];
  for (const [key, s] of sessions) {
    if (!TEST_PHASE[s.phase]) continue;
    const g = s.gid ? groups.get(s.gid) : null, p = liveOf(key);
    const name = (p && roleName(p)) || (g && g.names[key]) || key;
    let note = TEST_PHASE[s.phase];
    if (s.phase === "quiz" && s.quiz) note += ` ข้อ ${Math.min(s.idx + 1, s.quiz.length)}/${s.quiz.length}`;
    if (g) note += g.leader === key ? ` · หัวหน้ากลุ่ม ${g.members.length} คน` : ` · กลุ่มของ ${g.names[g.leader] || "?"}`;
    out.push({ key, name, acc: p ? accOf(nameOf(p), name) : "", sub: p ? subOf(p) : "", note, online: !!p });
  }
  return out;
}
function cancelTest(key, quiet) {
  const s = sessions.get(key);
  if (!s || !TEST_PHASE[s.phase]) return "";
  const g = s.gid ? groups.get(s.gid) : null, p = liveOf(key);
  const name = (p && roleName(p)) || (g && g.names[key]) || key;
  if (g && g.phase === "lobby" && g.leader === key) {
    // หัวหน้าถูกยกเลิกในห้องรอ = ยุบกลุ่ม แบบเดียวกับหัวหน้ากดยกเลิกเอง
    groupNote(g, `แอดมินยกเลิกกลุ่มของ ${name} แล้ว`, key);
    for (const k of g.members) { if (k === key) continue; sessions.delete(k); const x = liveOf(k); if (x) send(x, "dorm:left", {}); }
    groupDelete(g);
  } else if (g) groupDrop(key, "ถูกแอดมินเอาออก");
  sessions.delete(key);
  if (p) send(p, "dorm:left", {});
  if (p && !quiet) say(p, `แอดมินยกเลิกการลงทะเบียนคัดสรรของคุณแล้ว ลงทะเบียนใหม่ได้ด้วย /${cfg.command}`);
  return name;
}

/** v0.3.32 ออกจากคิว (ผู้เล่นกดเอง หรือแอดมินเอาออก) · ต้องลงทะเบียนและทำแบบทดสอบใหม่ */
const qKey = (x) => (x && x.fake ? String(x.id) : accKey(x));
function leaveQueue(p, byAdmin, quiet) {
  const qi = qIndex(p);
  // v0.3.36 ถึงคิวแล้วก็เอาออกได้ (ยกเว้นหมวกเริ่มพูดแล้ว)
  const inTurn = !!(isCer(p) && ceremony.stage === "turn" && !ceremony.announced);
  if (qi < 0 && !inTurn) return false;
  if (qi >= 0) queue.splice(qi, 1);
  if (inTurn) clearCeremony();
  if (!p.fake) {
    sessions.delete(sk(p));
    waiting.delete(accKey(p));
    send(p, "dorm:left", {});
    if (!quiet) say(p, byAdmin ? `แอดมินเอาคุณออกจากคิวคัดสรรแล้ว ลงทะเบียนใหม่ได้ด้วย /${cfg.command}` : `ออกจากคิวคัดสรรแล้ว ลงทะเบียนใหม่ได้ด้วย /${cfg.command}`);
  }
  pushQueue(); pump();
  return true;
}

/** v0.3.17 คนจำลองในคิว (สำหรับทดสอบ): กินเวลาเท่าเทิร์นจริงแล้วข้ามไป ไม่มีตัวละคร */
const FAKE_TURN_SEC = 30;
let fakeSeq = 0;
function makeFake() {
  fakeSeq += 1;
  const name = `คนจำลอง ${fakeSeq}`;
  return { fake: true, id: `fake-${fakeSeq}`, nickname: name, name, emit() {}, location() { return null; } };
}
function pump() {
  if (ceremony || tuning.size || !queue.length) return;
  const first = queue.shift();
  if (first && first.fake) {
    ceremony = { player: first, stage: "turn", timer: null, fake: true, until: Date.now() + FAKE_TURN_SEC * 1000 };
    ceremony.timer = setTimeout(() => { if (isCer(first)) { clearCeremony(); pushQueue(); pump(); } }, FAKE_TURN_SEC * 1000);
    pushQueue();
    return;
  }
  const key = sk(first);
  // v0.3.11 เช็คออนไลน์ด้วยชื่อตัวละคร (object ของผู้เล่นเปลี่ยนเมื่อเข้าเกมใหม่)
  const live = [...online].find((x) => sk(x) === key) || null;
  const s = sessions.get(key);
  if (!s || !live) {
    // ถูกดึงออกจากคิวแล้วแต่ไม่ได้ออนไลน์ ต้องล้างสถานะ queue ที่ค้างทิ้ง ไม่งั้นติดสถานะ queue ตลอด
    if (s && s.phase === "queue") sessions.delete(key);
    pump(); return;
  }
  const p = live;
  s.phase = "turn";
  // v0.3.0 ตั้งจุดเริ่มเดินไว้: วาร์ปผู้เล่นมาเริ่มที่จุดนั้นก่อน
  // v0.3.18 เล่นเอฟเฟกต์ Apparition ที่ตำแหน่งเดิมและจุดเริ่มเดิน แล้วรอ 1 วินาทีก่อนเริ่มเดิน
  //         (กันตัวละครเดินกลับไปกลับมา เพราะสั่งเดินในจังหวะเดียวกับวาร์ป เส้นทางคิดจากตำแหน่งเก่า)
  const start = pointOf("start");
  if (start) {
    playWarpFx(posOf(p), "from");
    if (teleportTo(p, start)) {
      playWarpFx(start, "to");
      // v0.4.2 รอเกมบอกว่าวาร์ปถึงจริงก่อนค่อยสั่งเดิน (เดิมรอ 1 วินาทีตายตัว ฉากโหลดช้ากว่านั้น = คำสั่งเดินถูกวาร์ปยกเลิก)
      ceremony = { player: p, stage: "turn", timer: null, warping: true, warpId: teleportId, until: Date.now() + WARP_MAX_MS + 1000 };
      ceremony.timer = setTimeout(() => warpDone(p), WARP_MAX_MS);
      pushQueue();
      return;
    }
    console.warn(`[${RES}] วาร์ป ${nameOf(p)} ไปจุดเริ่มเดินไม่สำเร็จ`);
  }
  startTurn(p, s);
}

function warpDone(p) {
  if (!isCer(p) || !ceremony.warping) return;
  clearCeremony();
  if (!online.has(p) || !sessions.get(sk(p))) { pushQueue(); pump(); return; }
  startTurn(p, sessions.get(sk(p)));
}
Events.on("playerTeleportCompleted", (p, requestId) => {
  if (!p || !isCer(p) || !ceremony.warping || ceremony.landed) return;
  if (ceremony.warpId && Number(requestId) !== ceremony.warpId) return;
  ceremony.landed = true;
  clearTimeout(ceremony.timer);
  ceremony.timer = setTimeout(() => warpDone(ceremony ? ceremony.player : p), WARP_DELAY_MS);
});

/** เริ่มเทิร์นของผู้เล่นที่ถึงคิว (หลังวาร์ปเสร็จ): เดินไปนั่งเก้าอี้หมวกเอง · ยังไม่ตั้งเก้าอี้ = กดปุ่ม "พร้อมแล้ว" */
const RITE_MAX_SEC = 180;                 // พิธีนานสุด (เดิน + พูด + นั่ง) เกินนี้ sweepGhosts เลิกพิธีให้
function startTurn(p, s) {
  decide(s.result);                       // v0.3.14 คิดบ้านครั้งเดียวตรงนี้
  const chair = chairOf();
  if (chair) {
    ceremony = { player: p, stage: "turn", timer: null, chair: true, until: Date.now() + RITE_MAX_SEC * 1000 };
    hatPrepare(p, s.result);
    rite.start(p, chair, () => { if (ceremony && ceremony.chair && isCer(p)) hatSpeak(ceremony.player, sessions.get(sk(p)) && sessions.get(sk(p)).result, false); });
    say(p, "ถึงคิวของคุณแล้ว ตัวละครจะเดินไปนั่งที่เก้าอี้หมวกคัดสรร");
    pushQueue();
    return;
  }
  const sec = Number(cfg.turnTimeoutSec) || 60;
  ceremony = { player: p, stage: "turn", timer: null, until: Date.now() + sec * 1000 };
  send(p, "dorm:turn", { timeoutSec: sec });
  ceremony.timer = setTimeout(() => {
    // ไม่กดพร้อมทันเวลา: ไปต่อท้ายคิว
    if (!isCer(p) || ceremony.stage !== "turn") return;
    clearCeremony();
    if (online.has(p) && sessions.get(sk(p))) { sessions.get(sk(p)).phase = "queue"; queue.push(p); say(p, "คุณไม่ได้กดพร้อมทันเวลา จึงไปต่อท้ายคิว"); }
    pushQueue(); pump();
  }, sec * 1000);
  pushQueue();
}
/** คิดบ้านของผลนี้ (ครั้งเดียว) และนิสัยเด่น 2 อย่าง */
function decide(r) {
  if (!r.house) {
    if (r.groupHouse) { r.house = r.groupHouse; r.tied = [r.groupHouse]; r.rule = "group"; }   // v0.3.35 กลุ่ม: บ้านตัดสินจากคะแนนรวมแล้ว
    else { const dec = decideHouse(r.scores, activeCounts()); r.house = dec.house; r.tied = dec.tied; r.rule = dec.rule; }
  }
  if (!r.top) r.top = topTraits(r.traits);
}

// ---------------------------------------------------------------------
// v0.5.0 หมวกพูด แล้วประกาศบ้าน (นั่งเก้าอี้หมวก กดพร้อม และปุ่มลองของแอดมิน ใช้ชุดเดียวกัน)
// ประโยคยาว: ได้ยินและเห็นแค่คนที่นั่ง · ชื่อบ้าน: ได้ยินพร้อมกันทุกคนใกล้เก้าอี้
// ---------------------------------------------------------------------
/** ส่งไฟล์เสียงไปรอไว้ก่อน จะได้พูดตรงเวลา */
function hatPrepare(p, r) { const segs = voice.speech(r); if (segs) voiceGive(p, segs); const sh = voice.shout(r.house); if (sh) voiceGive(p, sh); }
const later = (sec, fn) => { const c = ceremony; clearTimeout(c.timer); c.timer = setTimeout(() => { if (ceremony === c) fn(c); }, Math.round(sec * 1000)); };
function hatSpeak(p, r, test) {
  if (!isCer(p) || !r || !r.house) return;
  const s = sessions.get(sk(p));
  if (!test) { if (!s) return; s.phase = "speech"; ceremony.stage = "speech"; }
  ceremony.hatAt = Date.now();
  ceremony.until = ceremony.hatAt + RITE_MAX_SEC * 1000;   // เดินนานแค่ไหนก็ยังมีเวลาพูดและนั่งครบ
  const segs = voice.speech(r), sh = voice.shout(r.house);
  send(p, "dorm:hat", { name: roleName(p), speech: segs ? "" : hatSpeech(r), mine: true });
  const near = sh ? (test ? [p] : hearers(p)) : [];
  for (const q of near) voiceGive(q, sh);
  let sec = Number(cfg.hatSpeechSec) || 7;
  if (segs) { voicePlay(p, segs, { show: true }); sec = voice.seconds(segs, voiceGap(), voiceThink()) + 0.8; }
  if (sh) sec += voiceThink() / 1000;   // v0.12.2 เงียบครุ่นคิดก่อนตะโกนชื่อบ้าน
  later(sec, () => hatShout(p, r, test, sh));
}
function hatShout(p, r, test, sh) {
  if (!sh) { hatDone(p, r, test); return; }
  const near = test ? [p] : hearers(p);
  for (const q of near) voicePlay(q, sh, same(q, p) ? { show: true, house: r.house } : {});
  hatDone(p, r, test, voice.seconds(sh, 0) + 0.5);   // v0.12.4 ม้วนกระดาษ (และริบบิ้นของคนอื่น) ขึ้นพร้อมเสียงตะโกนชื่อบ้าน
}
/** ประกาศบ้านแล้ว: บันทึกผล ขึ้นม้วนกระดาษ แล้วนั่งต่อจนครบเวลา */
function hatDone(p, r, test, minSit = 0) {
  const s = sessions.get(sk(p)), chair = ceremony.chair;
  if (test) send(p, "dorm:announce", { name: roleName(p), house: r.house, houseTh: HOUSE_TH[r.house], mine: true });
  else {
    if (!s || !s.result) { clearCeremony(); pushQueue(); pump(); return; }
    ceremony.announced = true;
    publishHouse(p, s);
  }
  if (!chair) { clearCeremony(); finishTurn(p); return; }
  ceremony.stage = test ? "test" : "sit";
  const sat = (Date.now() - ceremony.hatAt) / 1000;
  later(Math.max(3, minSit, inRange(cfg.sitSec, 3, 120, 15) - sat), () => { clearCeremony(); if (test) { pushQueue(); pump(); } else finishTurn(p); });
}

/** 🧪 ลองพิธี (แอดมิน): เดิน นั่ง ใส่หมวก พูด ประกาศ ให้ดูคนเดียว · ไม่บันทึกบ้าน ไม่เข้าคิว */
const TRY_FAR_M = 30;
function tryRite(p, opt = {}) {
  const chair = chairOf();
  if (!chair) return "ยังไม่ได้ตั้งเก้าอี้หมวก";
  if (ceremony) return ceremony.test ? "กำลังลองอยู่" : "มีคนอยู่ในพิธี รอให้จบก่อน";
  const s = sessions.get(sk(p));
  if (s && s.phase !== "register" && s.phase !== "closed") return "คุณกำลังลงทะเบียนหรืออยู่ในคิว ออกก่อนแล้วค่อยลอง";
  const at = posOf(p); if (!at) return "อ่านตำแหน่งของคุณไม่ได้ ลองขยับตัวแล้วกดใหม่";
  if ((chair.areaId && at.areaId && chair.areaId !== at.areaId) || Math.hypot(at.x - chair.x, at.y - chair.y, at.z - chair.z) > TRY_FAR_M * 100) return `ต้องยืนห่างเก้าอี้ไม่เกิน ${TRY_FAR_M} ม.`;
  const r = sample(opt);
  ceremony = { player: p, stage: "test", timer: null, chair: true, test: true, until: Date.now() + RITE_MAX_SEC * 1000 };
  hatPrepare(p, r);
  rite.start(p, chair, () => hatSpeak(p, r, true));
  return "";
}
/** ผลสมมติสำหรับลอง: เลือกนิสัย 2 อย่าง บ้าน และคะแนนเสมอได้ ไม่เลือก = สุ่ม */
function sample(o) {
  const ks = Object.keys(TRAITS), mix = shuffled(ks);
  const a = TRAITS[o.t1] ? o.t1 : mix.find((k) => k !== o.t2), b = TRAITS[o.t2] && o.t2 !== a ? o.t2 : mix.find((k) => k !== a);
  const house = HOUSES.includes(o.house) ? o.house : HOUSES[rnd(HOUSES.length)];
  const other = HOUSES.includes(o.tie) && o.tie !== house ? o.tie : "";
  return { top: [a, b], house, tied: other ? HOUSES.filter((h) => h === house || h === other) : [house] };
}

// ---------------------------------------------------------------------
// v0.3.36 กันคิวผี: คนที่ออกจากเกมไปแล้วแต่ยังค้างในคิวหรือในพิธี (ชื่อหาย เหลือเลขไอดี)
// ---------------------------------------------------------------------
/** ตัวผู้เล่นที่ออนไลน์อยู่จริงตอนนี้ · null = อ่านรายชื่อจากเกมไม่ได้ */
function livePlayers() {
  try { const all = PlayerManager.getAll(); return all ? [...all] : null; } catch { return null; }
}
/** ตัวนี้ยังอยู่ในเกมไหม (ตัวเดิม หรือไอดีเดียวกันและชื่อตัวละครเดียวกัน เผื่อเกมให้ object ใหม่ทุกครั้ง) */
const inGame = (all, x) => all.some((y) => y === x || (String(y.id) === String(x.id) && same(x, y)));
/** มีตัวใหม่ของคนเดียวกัน (เข้าเกมใหม่) → ใช้ตัวใหม่แทนตัวเก่าในคิวและในพิธี */
function adoptLive(p) {
  if (!p || p.fake) return;
  // แทนเฉพาะตัวเก่าที่ไม่อยู่ในเกมแล้ว (ทดสอบด้วย 2 เครื่องที่ชื่อตัวละครเดียวกัน = ไม่แย่งกัน)
  const all = livePlayers(), gone = (x) => !!all && !inGame(all, x);
  for (let i = 0; i < queue.length; i++) if (queue[i] !== p && same(queue[i], p) && gone(queue[i])) queue[i] = p;
  if (ceremony && ceremony.player !== p && same(ceremony.player, p) && gone(ceremony.player)) cerSwap(p);
  for (const x of [...online]) if (x !== p && same(x, p) && gone(x)) online.delete(x);
}
/** คนในพิธีได้ตัวใหม่ (เข้าเกมใหม่) */
function cerSwap(p) { ceremony.player = p; if (ceremony.chair) rite.swap(p); }
/** หลุดจากคิว/พิธีแบบเดียวกับตอนออกจากเกม: เก็บคะแนนไว้ตามเวลาผ่อนผัน */
function keepForRejoin(p) {
  const s = sessions.get(sk(p));
  sessions.delete(sk(p));
  if (s && s.result) {
    const { house, tied, rule, top, ...keep } = s.result;
    waiting.set(accKey(p), { result: keep, until: Date.now() + (Number(cfg.rejoinGraceSec) || 120) * 1000 });
  }
}
function sweepGhosts() {
  const all = livePlayers();
  if (!all) return;
  const isLive = (x) => inGame(all, x);
  for (const x of [...online]) if (!x.fake && !isLive(x)) online.delete(x);
  let changed = false;
  for (let i = queue.length - 1; i >= 0; i--) {
    const x = queue[i];
    if (x.fake || isLive(x)) continue;
    const n = all.find((y) => same(x, y));
    if (n) { queue[i] = n; continue; }
    console.log(`[${RES}] ล้างคิวผี: ${nameOf(x)} ไม่ได้อยู่ในเกมแล้ว`);
    queue.splice(i, 1); keepForRejoin(x); changed = true;
  }
  if (ceremony && !ceremony.fake && !isLive(ceremony.player)) {
    const n = all.find((y) => same(ceremony.player, y));
    if (n) cerSwap(n);
    else if (!ceremony.announced) {
      const x = ceremony.player;
      console.log(`[${RES}] ล้างพิธีที่ค้าง: ${nameOf(x)} ไม่ได้อยู่ในเกมแล้ว`);
      clearCeremony(); keepForRejoin(x); changed = true;
    }
  }
  // กันพิธีค้างตลอดไป: เกินเวลาที่ตั้งไว้ 30 วินาทีแล้วยังไม่จบ = เลิกพิธี แล้วให้ไปต่อท้ายคิว
  if (ceremony && !ceremony.fake && !ceremony.announced && ceremony.until && Date.now() > ceremony.until + 30000) {
    const x = ceremony.player;
    console.log(`[${RES}] พิธีของ ${nameOf(x)} ค้างเกินเวลา เลิกพิธีแล้วไปต่อท้ายคิว`);
    clearCeremony();
    const st = sessions.get(sk(x));
    if (st && st.result) { st.phase = "queue"; queue.push(x); say(x, "พิธีของคุณค้างเกินเวลา จึงไปต่อท้ายคิว"); }
    changed = true;
  }
  if (changed) { pushQueue(); pump(); }
}

/** กดปุ่ม "พร้อมแล้ว" (ตอนยังไม่ได้ตั้งเก้าอี้หมวก) */
function ready(p) {
  if (!isCer(p) || ceremony.stage !== "turn" || ceremony.chair || ceremony.warping) return;
  const s = sessions.get(sk(p));
  if (!s || !s.result) return;
  decide(s.result);
  hatSpeak(p, s.result, false);
}

function publishHouse(p, s) {
  const r = s.result;
  const who = roleName(p);
  const now = Date.now();
  records[accKey(p)] = { name: who, acc: nameOf(p), house: r.house, scores: r.scores, traits: r.traits, top: r.top, tied: r.tied, rule: r.rule, answers: r.answers, at: now, lastSeen: now };
  saveRecords();
  { const cid = characterIdOf(p); if (cid) records[accKey(p)].cid = cid; }
  hostLog("sorted", p, null, { house: r.house, at: now });   // v0.12.0 Log ของเว็บ
  houseSet(p, r.house, "Dormitory: หมวกคัดสรร").finally(() => outfitAfterHouse(p, r.house));   // v0.3.28 ตั้งบ้านในเกมก่อน แล้วใส่ชุด (สีตามบ้าน)
  for (const [name, fn] of sortedListeners) { try { fn(p, r.house); } catch (e) { console.warn(`[${RES}] onSorted ${name} failed: ${e && e.message}`); } }
  console.log(`[${RES}] 🎩 ${who} -> ${r.house} (${HOUSES.map((h) => `${h[0]}${r.scores[h]}`).join(" ")}, rule=${r.rule})`);
  const text = String(cfg.hatLines.announce).replace("{house}", HOUSE_TH[r.house]);
  // v0.3.37 คนที่ได้บ้าน: ม้วนกระดาษกลางจอ
  send(p, "dorm:announce", { name: who, house: r.house, houseTh: HOUSE_TH[r.house], text, holdSec: Number(cfg.announceSec) || 8, mine: true });
  // v0.3.39 คนอื่นที่ออนไลน์ทั้งเซิร์ฟ: ริบบิ้นด้านบนกลางจอ (คนที่ได้บ้านไม่เห็นริบบิ้น)
  const others = livePlayers() || [];
  for (const q of others) {
    if (q === p || (String(q.id) === String(p.id) && same(q, p))) continue;
    send(q, "dorm:announce", { name: who, house: r.house, houseTh: HOUSE_TH[r.house], holdSec: Number(cfg.ribbonSec) || 4, ribbon: true });
  }
}
/** v0.3.16 จบเทิร์น: ลบสถานะ แล้วดึงคนถัดไป */
function finishTurn(p) {
  sessions.delete(sk(p));
  refreshSoon();
  pushQueue();
  pump();
}
// ---------------------------------------------------------------------
// API ให้ resource อื่นถามผล (ไม่บังคับใช้): Exports.get("Portkey_Dormitory", "api")
// ---------------------------------------------------------------------
const sortedListeners = new Map();        // ชื่อ -> fn(player, house) ("" = ล้างผล)
// v0.3.42 เงื่อนไขก่อนลงทะเบียนคัดสรร: ชื่อ -> fn(player) คืนข้อความเหตุผล ("" = ผ่าน)
const gates = new Map();
function gateWhy(p) {
  for (const [name, fn] of gates) {
    try { const why = fn(p); if (why) return String(why); } catch (e) { console.warn(`[${RES}] gate ${name} failed: ${e && e.message}`); }
  }
  return "";
}
const api = {
  version: VERSION,
  houses: HOUSES.slice(),
  /** บ้านจากการคัดสรร: "Gryffindor" | "Slytherin" | "Ravenclaw" | "Hufflepuff" | "" (ยังไม่มีบ้าน) */
  houseOf(player) { try { return currentHouse(player); } catch { return ""; } },
  /** v0.4.3 นักเรียนที่คัดสรรแล้วทั้งหมด (รวมคนออฟไลน์) ต่อบ้าน { Gryffindor: 12, ... } */
  houseCounts() { const o = {}; for (const h of HOUSES) o[h] = 0; for (const r of Object.values(records)) if (r && HOUSES.includes(r.house)) o[r.house]++; return o; },
  /** v0.14.0 ทุกคนที่คัดสรรแล้ว (รวมคนออฟไลน์) ให้หน้าผู้เล่นของ sixski-admin กรองตามบ้าน */
  members() { return Object.entries(records).filter(([, r]) => r && HOUSES.includes(r.house)).map(([key, r]) => ({ key, name: r.name || "", house: r.house, at: Number(r.at) || 0, lastSeen: Number(r.lastSeen) || 0 })); },
  label(house) { return HOUSE_TH[house] || "ยังไม่มีบ้าน"; },
  /** วันเวลาที่ได้บ้าน (ms) หรือ 0 */
  sortedAt(player) { try { const r = records[accKey(player)]; return r ? Number(r.at) || 0 : 0; } catch { return 0; } },
  onSorted(name, fn) { if (name && typeof fn === "function") sortedListeners.set(String(name), fn); },
  offSorted(name) { sortedListeners.delete(String(name)); },
  /** v0.3.42 เพิ่มเงื่อนไขก่อนลงทะเบียนคัดสรร fn(player) คืนข้อความบอกเหตุผล หรือ "" = ผ่าน */
  addGate(name, fn) { if (name && typeof fn === "function") gates.set(String(name), fn); },
  removeGate(name) { gates.delete(String(name)); },
  // v0.3.43 รายชื่อชุดของเกม + ชุดที่ซ่อนไว้ ให้ Portkey_Clothes (ร้านชุด) ใช้รายการเดียวกับเมนูชุดประจำบ้าน
  /** ชุดทั้งหมดของเกม แยกตามช่อง { Outfit: [...], Back: [...], ... } หรือ null (เกมยังไม่ส่งรายการมา) */
  /** v0.4.1 Portkey_Clothes เปลี่ยนรายชื่อชุดจากม็อด: อ่านใหม่ + จัดรายชื่อชุดของเกมใหม่ */
  refreshGear() { modAt = 0; refreshModSlots(); gearCatalog = null; return true; },
  gearCatalog() { const c = gameGear(); if (!c) return null; const o = {}; for (const k of Object.keys(c)) o[k] = c[k].slice(); return o; },
  /** ชุดที่ซ่อนไว้ (ใส่แล้วไม่ขึ้น) ของเพศนี้ ("M" / "F") */
  gearHidden(g) { return (gearHidden[g === "F" ? "F" : "M"] || []).slice(); },
  /** ซ่อนชุดนี้จากรายการของเพศนี้ คืน true ถ้าเพิ่งซ่อน */
  hideGear(g, id) { return hideGear(g === "F" ? "F" : "M", String(id || "")); },
  /** v0.4.0 ชุดนักเรียนพื้นฐาน (ทุกปี ทุกบ้าน) ของเพศนี้ { slot: gear } · Portkey_Clothes ใช้กับช่องที่ชุดประจำปีไม่ได้ตั้ง */
  baseOutfit(g) { const m = (outfits[SCHOOL] || {})[g === "F" ? "F" : "M"] || {}, o = {}; for (const s of OUTFIT_SLOT_IDS) if (isGear(m[s])) o[s] = m[s]; return o; },
  /** คืนชุดที่ซ่อนไว้ทั้งหมดของเพศนี้ คืนจำนวนที่คืน */
  unhideGear(g) { const k = g === "F" ? "F" : "M", n = gearHidden[k].length; gearHidden[k] = []; saveHidden(); return n; },
};
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] register api failed: ${e && e.message}`); }

// ---------------------------------------------------------------------
// ล้างผลคัดสรร (ใช้ทั้งเมนูแอดมินและ console)
// ---------------------------------------------------------------------
function resetRecord(key) {
  const r = records[key];
  if (!r) return null;
  delete records[key];
  delete starterGiven[key]; saveStarter();   // v0.3.32 ล้างผล = นับเป็นคนไม่มีบ้านใหม่
  waiting.delete(key);
  saveRecords();
  const t = [...online].find((x) => accKey(x) === key);
  // v0.3.35 ล้างบ้านในเกมก่อน รอเกมสร้างชุดใหม่เสร็จ แล้วค่อยถอดชุดบ้านและใส่ชุด "ไม่มีบ้าน" (เดิมใส่ก่อน แล้วเกมดึงของเก่ากลับมา)
  if (t) houseClear(t, null, "Dormitory: ล้างผลคัดสรร").finally(() => setTimeout(() => outfitOnReset(key, r, t), RESET_WEAR_DELAY_MS));
  else {
    outfitOnReset(key, r, null);   // ออฟไลน์: จดไว้ทำตอนเข้าเกม
    if (r.cid) houseClear(r.cid, null, "Dormitory: ล้างผลคัดสรร");
  }
  if (t) {
    // v0.3.14 ล้างสถานะในเครื่องของตัวละครนั้นด้วย (ไม่ต้องรีสตาร์ต)
    sessions.delete(sk(t));
    const qi = qIndex(t); if (qi >= 0) queue.splice(qi, 1);
    if (isCer(t)) { clearCeremony(); pushQueue(); pump(); }
    pushQueue();
  }
  if (t) for (const [name, fn] of sortedListeners) { try { fn(t, ""); } catch (e) { console.warn(`[${RES}] onSorted ${name} failed: ${e && e.message}`); } }
  return r;
}

// ---------------------------------------------------------------------
// v0.3.22 ชุดประจำบ้าน (ย้ายมาจาก Portkey_character v1.2.4 เฉพาะส่วนนี้)
// ใส่ด้วย gear ของเกม: player.inventory.give แล้ว player.gear.equip
// outfits.json: { School|None: { M: { Outfit: "Outfit_..." , ... }, F: {...} } } (v0.3.28 ชุดนักเรียนชุดเดียว สีตามบ้านในเกม)
// ---------------------------------------------------------------------
const NO_HOUSE = "None";
// v0.3.28 ชุดนักเรียนชุดเดียวใช้ทุกบ้าน (เกมเปลี่ยนสีตามบ้านของตัวละครเอง) + ชุด "ไม่มีบ้าน"
const SCHOOL = "School";
const OUTFIT_SETS = [SCHOOL, NO_HOUSE];
const OUTFIT_SLOTS = [["Outfit", "ชุด", "🧥"], ["Back", "ผ้าคลุม", "🧙"], ["Head", "หมวก", "🎩"], ["Neck", "ผ้าพันคอ", "🧣"], ["Hand", "ถุงมือ", "🧤"], ["Face", "แว่นตา", "👓"]];
const OUTFIT_SLOT_IDS = OUTFIT_SLOTS.map((s) => s[0]);
const slotTh = (slot) => (OUTFIT_SLOTS.find((s) => s[0] === slot) || [slot, slot])[1];
const GEAR_RX = /^[A-Za-z0-9][A-Za-z0-9-]{0,40}_[A-Za-z0-9_-]{1,60}$/;
// ชุดจากม็อด: รหัสที่ไม่ได้ขึ้นต้นด้วยชื่อช่อง (เช่น Varsity_Gryff1_Common) ต้องบอกช่องเอง
// v0.4.1 รายชื่อหลักอยู่ที่ Portkey_Clothes 1.7.0+ (แอดมินเพิ่ม/แก้/ลบได้ที่ ADMIN › ร้านชุด › ⚙️ ตั้งค่า) · จำล่าสุดไว้ใน data
// ไม่มี Portkey_Clothes / ยังไม่เปิด = ใช้ที่จำไว้ + รายชื่อตั้งต้นข้างล่าง ชุดที่ตั้งไว้ในชุดประจำบ้านจะได้ไม่หาย
const MOD_SLOTS_BUILTIN = (() => {
  const o = {};
  for (const id of ["Casual-vest1_Common", "Casual-vest2_Common", "Jacket-pants1_Common", "Jacket-pants2_Common", "Jacket-skirt_Common", "Jacket1_Common", "Jacket2_Common", "Vest-pants_Common", "Vest-skirt1_Common", "Vest-skirt2_Common", "Vest1_Common", "Vest2_Common",
    "NifflerOutfit_Common", "NifflerOutfitGold_Common", "NifflerOutfitWhite_Common", "NifflerPerry_Common", "Gothicoutfit_male01_Common", "Gothicoutfit_male02_Common"]) o[id] = "Outfit";
  for (const h of ["Gryff", "Huff", "Rav", "Sly", "Hog"]) for (const n of [1, 2, 3]) o[`Varsity_${h}${n}_Common`] = "Back";
  o.FlowerCrown_Dark_Common = "Head";
  for (const id of ["SkullMask_Common", "MaskPS_male_Common", "Sleep_Token_Mask_male_Common"]) o[id] = "Face";
  return o;
})();
const MODSLOT_FILE = path.join(DATA_DIR, "modslots.json");
function cleanModSlots(m) { const o = {}; for (const [k, v] of Object.entries(m || {})) if (GEAR_RX.test(k) && OUTFIT_SLOT_IDS.includes(v)) o[k] = v; return o; }
let modSlots = { ...MOD_SLOTS_BUILTIN, ...cleanModSlots(readJson(MODSLOT_FILE, {})) };
let modAt = 0;
let gearCatalog = null;   // รายชื่อชุดของเกมแยกตามช่อง (อ่านครั้งแรกตอนใช้)
function refreshModSlots() {
  modAt = Date.now();
  let a = null;
  try { a = Exports.get("Portkey_Clothes", "api"); } catch { a = null; }
  if (!a || typeof a.modSlots !== "function") return;
  let m = null;
  try { m = cleanModSlots(a.modSlots()); } catch { return; }
  if (!m || JSON.stringify(m) === JSON.stringify(modSlots)) return;
  modSlots = m;
  gearCatalog = null;   // รายชื่อชุดของเกมจัดช่องใหม่
  try { writeJson(MODSLOT_FILE, m); } catch (e) { console.warn(`[${RES}] save modslots failed: ${e && e.message}`); }
}
function slotOf(id) {
  const k = String(id || "");
  if (Date.now() - modAt > 5000) refreshModSlots();
  if (modSlots[k]) return modSlots[k];
  const p = k.split("_")[0].toLowerCase();
  return OUTFIT_SLOT_IDS.find((s) => s.toLowerCase() === p) || "";
}
const isGear = (id) => GEAR_RX.test(String(id || "")) && !!slotOf(id);

function cleanSet(v) { const o = {}; for (const slot of OUTFIT_SLOT_IDS) { const id = String((v && v[slot]) || ""); if (isGear(id) && slotOf(id) === slot) o[slot] = id; } return o; }
function loadOutfits() {
  let raw = readJson(OUTFITS_FILE, null), imported = false;
  if (!raw) {
    // ครั้งแรก: ดึงชุดประจำบ้านเดิมของ Portkey_character ถ้ายังมีไฟล์อยู่ (เฉพาะชุดที่ใส่ทันที ไม่รวมชุดเสริม)
    const old = readJson(path.join(SERVER_DIR, "data", "Portkey_character", "houseOutfits.json"), null);
    if (old && typeof old === "object") { raw = {}; for (const h of HOUSES) raw[h] = { M: ((old[h] || {}).M || {}).main, F: ((old[h] || {}).F || {}).main }; imported = true; }   // แปลงเป็นชุดนักเรียนด้านล่าง
  }
  const out = {};
  // v0.3.28 ไฟล์เดิมแยกบ้าน: ย้ายชุดของบ้านแรกที่ตั้งไว้ (กริฟฟินดอร์ก่อน) มาเป็นชุดนักเรียน
  if (raw && !raw[SCHOOL]) {
    for (const g of ["M", "F"]) {
      const h = HOUSES.find((x) => Object.keys(cleanSet(((raw[x] || {})[g]))).length);
      raw[SCHOOL] = raw[SCHOOL] || {};
      raw[SCHOOL][g] = h ? raw[h][g] : {};
    }
  }
  for (const k of OUTFIT_SETS) out[k] = { M: cleanSet(((raw || {})[k] || {}).M), F: cleanSet(((raw || {})[k] || {}).F) };
  if (imported) console.log(`[${RES}] ดึงชุดประจำบ้านจาก data/Portkey_character/houseOutfits.json มาแล้ว`);
  try { writeJson(OUTFITS_FILE, out); } catch (e) { console.warn(`[${RES}] เขียน outfits.json ไม่ได้: ${e.message}`); }
  return out;
}
let outfits = loadOutfits();
function saveOutfits() { try { writeJson(OUTFITS_FILE, outfits); return true; } catch (e) { console.warn(`[${RES}] เขียน outfits.json ไม่ได้: ${e.message}`); return false; } }
let outfitPending = readJson(OUTFIT_PENDING_FILE, {});   // accKey -> { remove: [gear] }
function savePending() { try { writeJson(OUTFIT_PENDING_FILE, outfitPending); } catch (e) { console.warn(`[${RES}] เขียน outfit-pending.json ไม่ได้: ${e.message}`); } }
const gearLists = new Map();   // accKey ของแอดมิน -> { slot: [gear] } (ปุ่มดึงรหัสชุดที่ฉันมี)

const genderOf = (p) => { try { return String(p.gender || "") === "female" ? "F" : "M"; } catch { return "M"; } };
const setIds = (set, g) => OUTFIT_SLOT_IDS.map((s) => ((outfits[set] || {})[g] || {})[s]).filter(isGear);
const errText = (e) => (e && (e.code || e.message)) || String(e || "");
// v0.3.23 รายชื่อชุดทั้งหมดของเกม (แบบเดียวกับ Portkey_character: InventoryCatalog)
function gameGear() {
  if (gearCatalog) return gearCatalog;
  let list = [];
  try { list = InventoryCatalog.list({ kind: "gear" }).map((d) => String((d && d.itemId) || "")); } catch { list = []; }
  list = [...new Set(list.filter(isGear))].sort();
  if (!list.length) return null;
  const by = {};
  for (const slot of OUTFIT_SLOT_IDS) by[slot] = [];
  for (const id of list) by[slotOf(id)].push(id);
  gearCatalog = by;
  console.log(`[${RES}] อ่านรายชื่อชุดของเกมได้ ${list.length} ชิ้น`);
  logCatalogSample();
  return gearCatalog;
}
// v0.3.29 ชุดที่ซ่อนจากรายการ (ใส่แล้วเกมไม่รับ / ใส่แล้วมองไม่เห็น) แยกตามเพศของตัวที่ลอง
let gearHidden = (() => { const r = readJson(GEAR_HIDDEN_FILE, {}) || {}; const o = { M: [], F: [] }; for (const g of ["M", "F"]) o[g] = [...new Set((Array.isArray(r[g]) ? r[g] : []).filter(isGear))]; return o; })();
function saveHidden() { try { writeJson(GEAR_HIDDEN_FILE, gearHidden); } catch (e) { console.warn(`[${RES}] เขียน gear-hidden.json ไม่ได้: ${e.message}`); } }
function hideGear(g, id) { if (!isGear(id) || gearHidden[g].includes(id)) return false; gearHidden[g].push(id); saveHidden(); return true; }
let catalogLogged = false;
function logCatalogSample() {
  if (catalogLogged) return; catalogLogged = true;
  // ดูว่าเกมให้ข้อมูลอะไรมากับชุดแต่ละชิ้นบ้าง (หาข้อมูลเพศไว้กรองอัตโนมัติ)
  try { const all = InventoryCatalog.list({ kind: "gear" }) || []; const x = all.find((d) => d && isGear(d.itemId)); if (x) console.log(`[${RES}] ตัวอย่างข้อมูลชุดจากเกม: ${JSON.stringify(x).slice(0, 600)}`); } catch { /* ไม่เป็นไร */ }
}
function nativeOf(p, slot) { try { return p.gear.available(slot) || []; } catch { return []; } }
function equippedMap(p) { try { return p.gear.equipped() || {}; } catch { return {}; } }
function wornId(p, slot) { const m = equippedMap(p); const k = Object.keys(m).find((x) => x.toLowerCase() === slot.toLowerCase()); const g = k ? m[k] : null; return g && g.itemId ? String(g.itemId) : ""; }
const gearReady = (p) => { try { return !!p.gear && p.gear.slots().length > 0; } catch { return false; } };
const ownsNative = (p, id) => nativeOf(p, slotOf(id)).some((g) => g && g.itemId === id);
function giveNative(p, id) {
  return new Promise((resolve, reject) => {
    try { p.inventory.give(id, 1, { identified: true }, async (e, r) => { if (e) return reject(e); try { if (r && r.revision) await p.inventory.waitForRevision(r.revision); } catch { /* ใส่ต่อได้ */ } resolve(); }); }
    catch (e) { reject(e); }
  });
}
function equipP(p, id) { return new Promise((resolve, reject) => { try { p.gear.equip(id, {}, (e) => (e ? reject(e) : resolve())); } catch (e) { reject(e); } }); }
function unequipP(p, slot) { return new Promise((resolve, reject) => { try { p.gear.unequip(slot, (e) => (e && e.code !== "GEAR_SLOT_EMPTY" ? reject(e) : resolve())); } catch (e) { reject(e); } }); }
function removeOne(p, id) { return new Promise((resolve) => { try { p.inventory.remove(id, 1, {}, () => resolve()); } catch { resolve(); } }); }
// v0.3.31 ลองชุด: จดชุดที่ใส่อยู่ก่อนลอง และชิ้นที่ให้ไปตอนลอง · ออกจากโหมดลองชุด = ใส่ชุดเดิมคืน เอาชิ้นที่ลองออกจากกระเป๋า
// v0.3.33 เก็บลงไฟล์: restart Dormitory หรือหลุดระหว่างลอง = เข้าเกมครั้งหน้าคืนชุดเดิมให้
const trySnap = new Map();   // accKey -> { worn: { slot: id }, gave: Set }
(() => { const raw = readJson(TRYSNAP_FILE, {}) || {}; for (const [k, v] of Object.entries(raw)) if (v && v.worn) trySnap.set(k, { worn: v.worn, gave: new Set(Array.isArray(v.gave) ? v.gave : []) }); })();
function saveTrySnap() {
  const o = {}; for (const [k, v] of trySnap) o[k] = { worn: v.worn, gave: [...v.gave] };
  try { writeJson(TRYSNAP_FILE, o); } catch (e) { console.warn(`[${RES}] เขียน try-snapshot.json ไม่ได้: ${e.message}`); }
}
function trySnapOf(p) {
  const k = accKey(p);
  if (!trySnap.has(k)) { const worn = {}; for (const s of OUTFIT_SLOT_IDS) worn[s] = wornId(p, s); trySnap.set(k, { worn, gave: new Set() }); saveTrySnap(); }
  return trySnap.get(k);
}
function tryGave(snap, id) { snap.gave.add(id); saveTrySnap(); }
function tryRestore(p) {
  const k = accKey(p), s = trySnap.get(k);
  if (!s) return;
  if (!online.has(p) || !gearReady(p)) return;   // ยังคืนไม่ได้ = เก็บไว้คืนตอนเข้าเกมครั้งหน้า
  trySnap.delete(k); saveTrySnap();
  queued(p, async () => {
    for (const slot of OUTFIT_SLOT_IDS) {
      const was = s.worn[slot] || "";
      if (wornId(p, slot) === was) continue;
      try { if (was) await equipP(p, was); else await unequipP(p, slot); } catch (e) { console.warn(`[${RES}] คืนชุดเดิม ${slot} ให้ ${nameOf(p)} ไม่ได้: ${errText(e)}`); }
    }
    const keep = new Set(Object.values(s.worn).filter(Boolean));
    let n = 0;
    for (const id of s.gave) { if (keep.has(id) || wornId(p, slotOf(id)) === id) continue; await removeOne(p, id); n++; }
    say(p, n ? `ใส่ชุดเดิมคืนแล้ว และเอาชุดที่ลอง ${n} ชิ้นออกจากกระเป๋า` : "ใส่ชุดเดิมคืนแล้ว");
  });
}
/** ใส่ชิ้นนี้ · คืน true ถ้าเราเป็นคนให้ของชิ้นนี้ (ผู้เล่นยังไม่มีมาก่อน) */
async function wear(p, id) { let gave = false; if (!ownsNative(p, id)) { await giveNative(p, id); gave = true; } await equipP(p, id); return gave; }
// งานใส่/ถอดชุดของแต่ละคน ทำทีละงานตามลำดับ
const chains = new Map();
function queued(p, fn) {
  const k = accKey(p);
  const next = (chains.get(k) || Promise.resolve()).then(fn, fn);
  chains.set(k, next);
  next.finally(() => { if (chains.get(k) === next) chains.delete(k); }).catch(() => {});
  return next;
}
/** รอให้ระบบชุดของผู้เล่นพร้อม (เพิ่งเข้าเกม) สูงสุดราว 30 วินาที */
function whenGearReady(p, fn, tries = 0) {
  if (!online.has(p)) return;
  if (gearReady(p)) { fn(); return; }
  if (tries >= 30) { console.warn(`[${RES}] ชุดของ ${nameOf(p)} ยังไม่พร้อม ข้ามการเปลี่ยนชุด`); return; }
  setTimeout(() => whenGearReady(p, fn, tries + 1), 1000);
}
async function wearSet(p, set, strict) {
  const g = genderOf(p), ids = setIds(set, g), given = [];
  // v0.3.34 strict = ถอดของเดิมในช่องที่ชุดนี้ไม่ได้ตั้ง (เช่น ผ้าคลุมสีน้ำตาล) เกมจะได้ไม่ดึงของเก่ากลับมา · ผู้เล่นเปลี่ยนเองทีหลังได้
  if (strict && ids.length) {
    const have = new Set(ids.map(slotOf));
    for (const slot of OUTFIT_SLOT_IDS) {
      if (have.has(slot)) continue;
      try { if (wornId(p, slot)) await unequipP(p, slot); } catch (e) { console.warn(`[${RES}] ถอดช่อง ${slot} ของ ${nameOf(p)} ไม่ได้: ${errText(e)}`); }
    }
  }
  for (const id of ids) { try { if (await wear(p, id)) given.push(id); } catch (e) { console.warn(`[${RES}] ใส่ ${id} ให้ ${nameOf(p)} ไม่ได้: ${errText(e)}`); } }
  if (ids.length) clothesNoteLook(p);   // v0.3.46 ให้ร้านชุดจำชุดใหม่นี้ (เข้าเกมครั้งหน้าใส่ชุดนี้)
  return { ids, given };
}
// v0.3.46 Portkey_Clothes 1.4.0+ จำชุดที่ผู้เล่นใส่/ถอดเองไว้กับตัวละคร → ตัวละครที่มีชุดที่จำไว้ ไม่ต้องเติมชุดตอนเข้าเกม
function clothesApi() { try { const a = Exports.get("Portkey_Clothes", "api"); return a && typeof a.keepsLook === "function" ? a : null; } catch { return null; } }
function clothesKeepsLook(p) { const a = clothesApi(); try { return !!(a && a.keepsLook(p)); } catch { return false; } }
function clothesNoteLook(p) { const a = clothesApi(); try { if (a && typeof a.noteLook === "function") a.noteLook(p); } catch (e) { console.warn(`[${RES}] Portkey_Clothes noteLook: ${errText(e)}`); } }
/** v0.3.31 ถอดทุกชิ้นของชุดนักเรียนที่ยังใส่อยู่ (ไม่ใช่แค่ชิ้นที่เราให้ไป) */
async function stripSchool(p) {
  for (const g of ["M", "F"]) for (const id of setIds(SCHOOL, g)) {
    try { if (wornId(p, slotOf(id)) === id) await unequipP(p, slotOf(id)); } catch (e) { console.warn(`[${RES}] ถอด ${id} ไม่ได้: ${errText(e)}`); }
  }
}
async function stripGiven(p, ids) {
  for (const id of ids || []) {
    if (!isGear(id)) continue;
    try { if (wornId(p, slotOf(id)) === id) await unequipP(p, slotOf(id)); } catch (e) { console.warn(`[${RES}] ถอด ${id} ไม่ได้: ${errText(e)}`); }
    await removeOne(p, id);
  }
}
/** ได้บ้านแล้ว: เอฟเฟกต์ แล้วใส่ชุดของบ้าน · จดชิ้นที่เราให้ไว้ ไว้เอาคืนตอนล้างบ้าน */
function outfitOnSorted(p, house) {
  if (!p || p.fake || !setIds(SCHOOL, genderOf(p)).length) return;
  whenGearReady(p, () => queued(p, async () => {
    playWarpFx(posOf(p), "robe");
    const { ids, given } = await wearSet(p, SCHOOL, true);
    const r = records[accKey(p)];
    if (r && r.house === house) { r.gave = [...new Set([...(r.gave || []), ...given])]; saveRecords(); }
    if (ids.length) say(p, `ได้รับชุดประจำบ้าน${HOUSE_TH[house]}แล้ว`);
  }));
}
/** v0.12.5 ตั้งบ้านแล้ว เกมบนเครื่องผู้เล่นสร้างชุดตามบ้านใหม่ · ถ้าเราใส่ชุดพร้อมกัน เครื่องผู้เล่นอาจทับชุดเรา (เห็นชุดนอน) หรือแครช
 *  → รอให้เกมเปลี่ยนชุดเสร็จก่อน แล้วใส่ชุดนักเรียน · อีกรอบหลังจากนั้นถอดแล้วใส่ใหม่ ให้เครื่องผู้เล่นได้รับคำสั่งใหม่แน่ๆ */
const SORT_WEAR_MS = [1500, 7500];
function outfitAfterHouse(p, house) {
  setTimeout(() => { if (online.has(p) && currentHouse(p) === house) outfitOnSorted(p, house); }, SORT_WEAR_MS[0]);
  setTimeout(() => { if (online.has(p) && currentHouse(p) === house) rewearSchool(p, false); }, SORT_WEAR_MS[1]);
}
/** v0.12.5 ถอดแล้วใส่ชุดนักเรียนใหม่ทุกชิ้น (ไม่ใส่ทับเฉยๆ) · fx = เล่นเอฟเฟกต์และแจ้งผู้เล่น · คืนจำนวนชิ้นที่ใส่ */
function rewearSchool(p, fx) {
  if (!p || p.fake || !online.has(p)) return Promise.resolve(0);
  const ids = setIds(SCHOOL, genderOf(p));
  if (!ids.length) return Promise.resolve(0);
  return queued(p, async () => {
    if (fx) playWarpFx(posOf(p), "robe");
    const key = accKey(p), r = records[key]; let n = 0;
    for (const id of ids) {
      const slot = slotOf(id);
      try { if (wornId(p, slot)) await unequipP(p, slot); } catch (e) { console.warn(`[${RES}] ถอดช่อง ${slot} ของ ${nameOf(p)} ไม่ได้: ${errText(e)}`); }
      try { const gave = await wear(p, id); n++; if (gave && r) { r.gave = [...new Set([...(Array.isArray(r.gave) ? r.gave : []), id])]; saveRecords(); } }
      catch (e) { console.warn(`[${RES}] ใส่ ${id} ให้ ${nameOf(p)} ไม่ได้: ${errText(e)}`); }
    }
    if (n) clothesNoteLook(p);
    if (fx && n && r && HOUSES.includes(r.house)) say(p, `แอดมินใส่ชุดประจำบ้าน${HOUSE_TH[r.house]}ให้ใหม่แล้ว`);
    return n;
  });
}
const RESET_WEAR_DELAY_MS = 1500;   // v0.3.35 ล้างบ้านแล้วรอเกมเปลี่ยนชุดเสร็จก่อนใส่ชุดไม่มีบ้าน
const JOIN_FILL_MS = [2500, 8000];  // v0.3.35 หลังตั้งบ้านตอนเข้าเกม เติมชุดช่องที่ว่าง 2 รอบ (เกมอาจถอดผ้าคลุมช้า)
/** v0.3.35 เข้าเกมใหม่: hmp-houses ตั้งบ้าน เกมสร้างชุดตามบ้านใหม่ ผ้าคลุมที่เราใส่ไว้หลุด
 *  → เติมชิ้นของชุดนักเรียน (มีบ้าน) หรือชุดไม่มีบ้าน (เคยได้ชุดเริ่มต้นแล้ว) เฉพาะช่องที่ว่าง ไม่ทับของที่ผู้เล่นเปลี่ยนเอง */
function fillOnJoin(p) {
  const key = accKey(p);
  if (!p || p.fake || !online.has(p) || trySnap.has(key) || outfitPending[key] || !gearReady(p)) return;
  if (clothesKeepsLook(p)) return;   // v0.3.46 ร้านชุดจำชุดของตัวละครนี้ไว้ (เช่น ตั้งใจถอดผ้าคลุม) = ไม่เติมทับ
  const house = currentHouse(p);
  const set = house ? SCHOOL : (hasStarter(p) ? NO_HOUSE : null);
  if (!set) return;
  const ids = setIds(set, genderOf(p));
  if (!ids.length) return;
  queued(p, async () => {
    if (!online.has(p) || currentHouse(p) !== house) return;
    const filled = [];
    for (const id of ids) {
      if (wornId(p, slotOf(id))) continue;
      try {
        const gave = await wear(p, id);
        filled.push(id);
        const r = records[key];
        if (gave && house && r) { r.gave = [...new Set([...(Array.isArray(r.gave) ? r.gave : []), id])]; saveRecords(); }
      } catch (e) { console.warn(`[${RES}] เติม ${id} ให้ ${nameOf(p)} ไม่ได้: ${errText(e)}`); }
    }
    if (filled.length) console.log(`[${RES}] เข้าเกม: เติมชุดช่องที่ว่างให้ ${nameOf(p)} (${filled.join(", ")})`);
  });
}
function fillOnJoinSoon(p) { for (const ms of JOIN_FILL_MS) setTimeout(() => fillOnJoin(p), ms); }
/** ล้างบ้าน: ถอดและเอาชิ้นที่ให้ไปคืน แล้วใส่ชุด "ไม่มีบ้าน" · ออฟไลน์อยู่ = ทำตอนเข้าเกมครั้งหน้า */
function outfitOnReset(key, r, t) {
  const remove = Array.isArray(r && r.gave) ? r.gave.slice() : [];
  if (!t) { outfitPending[key] = { remove }; savePending(); return; }
  whenGearReady(t, () => queued(t, async () => {
    await stripGiven(t, remove);
    await stripSchool(t);
    const { ids } = await wearSet(t, NO_HOUSE, true);
    if (ids.length) markStarter(key, t);
    say(t, ids.length ? "ล้างบ้านแล้ว เปลี่ยนเป็นชุดของคนที่ยังไม่มีบ้าน" : "ล้างบ้านแล้ว ถอดชุดประจำบ้านออกแล้ว");
  }));
}
// ---------------------------------------------------------------------
// v0.3.28 ตั้งบ้านในเกมจริงผ่าน hmp-houses (player.house → เกมเปลี่ยนสีเสื้อคลุมและตราให้เอง)
// ผลคัดสรรของ Dormitory เป็นหลัก: คัดสรร = set · ล้างผล = clear · เข้าเกม = แก้ให้ตรงกับของเรา
// ---------------------------------------------------------------------
let housesApi = null, housesWarned = false;
function houses() {
  if (housesApi) return housesApi;
  try { if (typeof Imports === "object" && Imports && typeof Imports.get === "function") housesApi = Imports.get("hmp-houses") || null; } catch { housesApi = null; }
  if (!housesApi || !housesApi.membership || typeof housesApi.membership.set !== "function") {
    housesApi = null;
    if (!housesWarned) { housesWarned = true; console.warn(`[${RES}] ไม่พบ hmp-houses: ผลคัดสรรจะไม่ตั้งบ้านในเกม (สีชุดไม่เปลี่ยน)`); }
  }
  return housesApi;
}
const HOUSE_KEY = (h) => String(h || "").toLowerCase();
// v0.3.33 ตัวละครใหม่ในบัญชีเดิม (ลบแล้วสร้างใหม่): ผลคัดสรรของตัวเก่าไม่ใช่ของตัวนี้ = ล้างทิ้ง นับเป็นคนไม่มีบ้าน
function dropIfRecreated(p) {
  const key = accKey(p), r = records[key], cid = characterIdOf(p);
  if (!r || !r.cid || !cid || r.cid === cid) return false;
  console.log(`[${RES}] ${nameOf(p)} เป็นตัวละครใหม่ (เดิม ${r.cid} ตอนนี้ ${cid}) ล้างผลคัดสรรของตัวเก่า`);
  resetRecord(key);
  return true;
}
/** v0.7.0 ชื่อในผลคัดสรรให้ตรงกับชื่อตัวละครตอนนี้ */
function renameRecord(p) {
  const r = records[accKey(p)], name = r && characterName(p), acc = nameOf(p);
  if (!name || (r.name === name && r.acc === acc)) return;
  r.name = name; r.acc = acc; saveRecords();
}
function characterIdOf(p) { try { const c = Imports.get("hmp-core"); const ch = c && c.characters && c.characters.active(p); return ch && Number(ch.id) ? Number(ch.id) : null; } catch { return null; } }
async function houseSet(p, house, why) {
  const H = houses(); if (!H || !p || p.fake) return;
  try { await H.membership.set(p, HOUSE_KEY(house), { resource: RES, actor: p, reason: why }); }
  catch (e) { console.warn(`[${RES}] ตั้งบ้าน ${house} ให้ ${nameOf(p)} ไม่ได้: ${errText(e)}`); }
}
async function houseClear(target, actor, why) {
  const H = houses(); if (!H || target == null) return false;
  try { await H.membership.clear(target, { resource: RES, actor: actor || null, reason: why }); return true; }
  catch (e) { console.warn(`[${RES}] ล้างบ้านใน hmp-houses ไม่ได้: ${errText(e)}`); return false; }
}
/** เข้าเกม: บ้านใน hmp-houses ต้องตรงกับผลคัดสรรของเรา */
function houseSyncOnJoin(p, tries = 0, clearPending = !!(p && outfitPending[accKey(p)])) {
  if (!p || p.fake || !online.has(p)) return;
  if (!houses()) { whenCharReady(p, () => fillOnJoinSoon(p)); return; }   // v0.3.35 ไม่มี hmp-houses ก็ยังเติมชุดช่องที่ว่าง
  // รอให้ตัวละครโหลดเสร็จ (hmp-core) สูงสุดราว 60 วินาที
  if (!characterIdOf(p)) { if (tries < 30) setTimeout(() => houseSyncOnJoin(p, tries + 1, clearPending), 2000); else if (clearPending) outfitOnJoin(p); return; }
  // ให้ hmp-houses ตั้งบ้านของมันก่อน · v0.3.35 จากนั้นเติมชุดช่องที่ว่าง / ทำงานล้างบ้านตอนออฟไลน์
  setTimeout(() => { houseSyncNow(p, clearPending).catch(() => {}).finally(() => { if (clearPending) setTimeout(() => outfitOnJoin(p), RESET_WEAR_DELAY_MS); else fillOnJoinSoon(p); }); }, 1500);
}
async function houseSyncNow(p, clearPending) {
  const H = houses(); if (!H || !online.has(p)) return;
  const r = records[accKey(p)];
  if (r && !r.cid) { const cid = characterIdOf(p); if (cid) { r.cid = cid; saveRecords(); } }
  if (dropIfRecreated(p)) return;
  renameRecord(p);
  let cur = null;
  try { const m = await H.membership.get(p); cur = m && m.house ? HOUSE_KEY(m.house) : null; } catch { return; }
  const want = r && HOUSES.includes(r.house) ? HOUSE_KEY(r.house) : null;
  if (want && cur !== want) await houseSet(p, r.house, "Dormitory: ตรงกับผลคัดสรร");
  else if (!want && cur && clearPending) await houseClear(p, null, "Dormitory: ล้างผลคัดสรรตอนออฟไลน์");
}
// v0.3.32 ชุดเริ่มต้น: ตัวละครที่ยังไม่มีบ้าน ได้ชุด "ไม่มีบ้าน" ตอนเข้าเกม ครั้งแรกครั้งเดียว (เปลี่ยนเองทีหลังได้)
// v0.3.33 จดรหัสตัวละครไว้ด้วย: ลบตัวละครแล้วสร้างใหม่ในบัญชีเดิม = ตัวใหม่ ได้ชุดเริ่มต้นอีกครั้ง
let starterGiven = readJson(STARTER_FILE, {}) || {};   // accKey -> { at, cid } (ของเก่า v0.3.32 = ตัวเลขเวลา ไม่มี cid)
function saveStarter() { try { writeJson(STARTER_FILE, starterGiven); } catch (e) { console.warn(`[${RES}] เขียน outfit-starter.json ไม่ได้: ${e.message}`); } }
function markStarter(key, p) { starterGiven[key] = { at: Date.now(), cid: (p && characterIdOf(p)) || null }; saveStarter(); }
function hasStarter(p) {
  const v = starterGiven[accKey(p)];
  if (!v) return false;
  const cid = characterIdOf(p);
  if (!cid) return true;                           // ยังไม่รู้ว่าตัวไหน: ถือว่าได้แล้วไปก่อน
  return !!(v && typeof v === "object" && v.cid === cid);   // คนละตัว (หรือของเก่าไม่มี cid) = ยังไม่ได้
}
/** รอจนตัวละครโหลดเสร็จจริง (hmp-core + ระบบชุดพร้อม) ไม่จำกัดเวลาตราบที่ยังออนไลน์ (เช่น อยู่หน้าสร้างตัวละครนาน ๆ) */
function whenCharReady(p, fn) {
  if (!online.has(p)) return;
  const core = (() => { try { return !!Imports.get("hmp-core"); } catch { return false; } })();
  if ((!core || characterIdOf(p)) && gearReady(p)) { fn(); return; }
  setTimeout(() => whenCharReady(p, fn), 2000);
}
function outfitStarterOnJoin(p) {
  const key = accKey(p);
  if (!p || p.fake || outfitPending[key]) return;
  whenCharReady(p, () => queued(p, async () => {
    if (dropIfRecreated(p)) return;   // ล้างผลแล้วใส่ชุดไม่มีบ้านให้เอง
    if (trySnap.has(key) || hasStarter(p) || currentHouse(p) || !setIds(NO_HOUSE, genderOf(p)).length) return;   // ยังไม่ได้ตั้งชุด = ไว้ให้ทีหลัง
    const { ids } = await wearSet(p, NO_HOUSE, true);
    if (!ids.length) return;
    markStarter(key, p);
    say(p, "ได้รับชุดเริ่มต้นของนักเรียนที่ยังไม่มีบ้านแล้ว");
  }));
}
// v0.3.33 แอดมินบันทึกชุดไม่มีบ้าน: ใส่ให้คนที่ออนไลน์ ยังไม่มีบ้าน และยังไม่เคยได้ ทันที (รอ 2 วินาที ให้บันทึกครบทุกช่องก่อน)
let starterSweep = null;
function starterSweepSoon() { clearTimeout(starterSweep); starterSweep = setTimeout(() => { for (const p of online) outfitStarterOnJoin(p); }, 2000); }
function outfitOnJoin(p) {
  const key = accKey(p), job = outfitPending[key];
  if (!job || currentHouse(p)) { if (job) { delete outfitPending[key]; savePending(); } return; }
  whenGearReady(p, () => queued(p, async () => {
    await stripGiven(p, job.remove);
    await stripSchool(p);
    if ((await wearSet(p, NO_HOUSE, true)).ids.length) markStarter(key, p);
    delete outfitPending[key]; savePending();
  }));
}

// ---------------------------------------------------------------------
// หน้า "คัดสรรบ้าน" ในเมนู ADMIN ของ sixski-admin (v1.9.1+)
// สิทธิ์อยู่ที่ จัดการยศ > หัวข้อ "คัดสรรบ้าน" · Head ใช้ได้ทุกอย่าง
// ---------------------------------------------------------------------
const PERMS = [["view", "ดูผลคัดสรรและคิว"], ["setpoint", "กำหนดจุดลงทะเบียน / เก้าอี้หมวก / เสียงหมวก"], ["open", "เปิดปิดรับลงทะเบียน"], ["reset", "ล้างผลคัดสรร / ย้ายบ้าน"], ["outfit", "ตั้งชุดประจำบ้าน"]];
let hostApi = null;
function host() { if (!hostApi) { try { hostApi = Exports.get(HOST, "api"); } catch { hostApi = null; } } return hostApi && typeof hostApi.registerPage === "function" ? hostApi : null; }
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = host(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = host(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const anyPerm = (p) => PERMS.some(([k]) => can(p, k));
const hostLog = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
const sidOf = (p) => { try { const h = host(); if (h && typeof h.sidOf === "function") return String(h.sidOf(p)); } catch { /* ไม่มี */ } return String(p.id); };
const err = (m) => ({ error: m });
const POINT_TH = { register: "จุดลงทะเบียน", hat: "เก้าอี้หมวกคัดสรร", start: "จุดเริ่มเดิน" };

/** v0.15.0 คนที่เปิดดูจากหน้าผู้เล่น (sixski-admin 1.35.0+) · w = { sid, acc, key } */
function whoState(w) {
  if (w.gone) return { gone: true };
  const t = w.sid ? [...online].find((x) => x && !x.fake && String(sidOf(x)) === String(w.sid)) : null;
  const key = t ? accKey(t) : [w.acc, w.key].map((k) => String(k || "")).find((k) => k && records[k]) || "", r = records[key];
  const has = !!(r && HOUSES.includes(r.house)), wait = t && !has ? noHouseList().find((x) => x.key === key) : null;
  return { key, online: !!t, house: has ? r.house : "", at: has ? Number(r.at) || 0 : 0, given: !!(r && r.given), scores: has && !r.given ? r.scores || null : null, note: wait ? wait.note : "", busy: !!(wait && wait.busy) };
}
function pageState(p, opts) {
  const perms = {}; for (const [k] of PERMS) perms[k] = can(p, k);
  const min = gameMinutes();
  const points = {};
  for (const k of Object.keys(POINT_TH)) {
    const pt = pointOf(k), d = distToPoint(p, k);
    points[k] = pt ? { set: true, x: Math.round(pt.x), y: Math.round(pt.y), z: Math.round(pt.z), area: pt.areaId || "", by: pt.by || "", dist: d === null ? null : (Number.isFinite(d) ? Math.round(d * 10) / 10 : -1) } : { set: false };
  }
  const out = { version: VERSION, perms, clock: fmtMin(min), open: isOpen(min), forceOpen: !!cfg.forceOpen, from: cfg.openFrom, to: cfg.openTo, command: cfg.command, points, radiusM: radiusM(), turnSec: Number(cfg.turnTimeoutSec) || 60, canRead: !!posOf(p), questions: BANK.categories.length };
  const chair = chairOf();
  out.chairOk = !!chair;
  out.hatOk = !!hats.cleanPose(cfg.hat);
  if (chair) out.points.hat.name = chairs.byId(chair.obj.id).name;
  out.chairOld = !!pointOf("hat") && !out.chairOk;   // จุดจากรุ่นก่อน ต้องวางเก้าอี้ใหม่ 1 ครั้ง
  out.sitSec = inRange(cfg.sitSec, 3, 120, 15);
  if (perms.setpoint) out.voice = { slots: voice.state(), volume: voiceVol() * 100, gapMs: voiceGap(), thinkMs: voiceThink(), shoutM: inRange(cfg.voice.shoutM, 5, 200, 45), hall: !!propsInHall(), dir: voice.dir, traits: Object.entries(TRAITS).map(([k, v]) => [k, v[0]]) };
  if (perms.view || perms.reset) {
    out.counts = activeCounts();
    out.total = Object.keys(records).length;
    out.now = ceremony ? { name: roleName(ceremony.player), sub: ceremony.player && ceremony.player.fake ? "" : subOf(ceremony.player), stage: ceremony.stage } : null;
    out.queue = queue.map((x) => roleName(x));
    out.queueList = [...(ceremony && ceremony.stage === "turn" && !ceremony.announced ? [{ key: qKey(ceremony.player), name: roleName(ceremony.player), acc: accOf(nameOf(ceremony.player), roleName(ceremony.player)), sub: subOf(ceremony.player), turn: true }] : []), ...queue.map((x) => ({ key: qKey(x), name: roleName(x), acc: accOf(nameOf(x), roleName(x)), sub: x && x.fake ? "" : subOf(x) }))];   // v0.3.32
    out.testing = [...sessions.values()].filter((s) => s.phase === "quiz").length;
    out.testingList = testingList();   // v0.3.36
    if (opts && opts.who) out.who = whoState(opts.who);
  }
  if (perms.outfit) {
    out.outfits = outfits;
    out.outfitSlots = OUTFIT_SLOTS;
    out.outfitSets = [[SCHOOL, "🎓 ชุดนักเรียน (ทุกบ้าน)"], [NO_HOUSE, "ไม่มีบ้าน"]];
    out.colorHouses = [...HOUSES.map((h) => [h, HOUSE_TH[h]]), [NO_HOUSE, "ไม่มีบ้าน"]];
    out.gearList = gameGear() || gearLists.get(accKey(p)) || null;
    out.gearAll = !!gameGear();
    out.gearHidden = gearHidden;
    out.myG = genderOf(selfOf(p));   // v0.3.31 เพศของตัวที่ลอง (ลองได้แค่ชุดของเพศนี้)
  }
  return out;
}

// v0.3.28 ตัวผู้เล่นของ resource นี้ (ตัวที่ sixski-admin ส่งมาเป็นคนละตัว)
const selfOf = (a) => [...online].find((x) => sk(x) === sk(a)) || a;
const NATIVE_HOUSE = (h) => (HOUSES.includes(h) ? h : "Unaffiliated");
const previewOrig = new Map();   // accKey ของแอดมิน -> player.house เดิม
function previewHouse(p, h) {
  const k = accKey(p);
  if (h === null) {
    if (!previewOrig.has(k)) return;
    try { p.house = previewOrig.get(k); } catch (e) { console.warn(`[${RES}] คืนบ้านเดิมให้ ${nameOf(p)} ไม่ได้: ${errText(e)}`); }
    previewOrig.delete(k);
    return;
  }
  if (!previewOrig.has(k)) { let cur = "Unaffiliated"; try { cur = String(p.house || "") || "Unaffiliated"; } catch { /* ไม่เป็นไร */ } previewOrig.set(k, cur); }
  try { p.house = NATIVE_HOUSE(h); } catch (e) { say(p, `เปลี่ยนสีบ้านชั่วคราวไม่ได้: ${errText(e)}`); }
}
const closeMenu = (a) => { try { a.emit("sixski:close", "{}"); } catch { /* ไม่เป็นไร */ } };

// ---------------------------------------------------------------------
// v0.5.0 🎯 จัดตำแหน่งเก้าอี้และหมวกด้วยเมาส์ (แอดมินนั่งเป็นแบบเอง) · เซิร์ฟบันทึกเฉพาะตอนกดบันทึก
// ---------------------------------------------------------------------
const tuning = new Map();                 // ผู้เล่น -> { a: ตัวที่ sixski-admin ส่งมา, mode: "chair" | "hat", areaId, obj: เก้าอี้ตอนเริ่ม }
/** d.mode = "hat" ปรับหมวก · "chair" ปรับเก้าอี้ (d.place = วางตรงหน้าแอดมิน) */
function tuneStart(p, a, d) {
  const c = chairOf(), mode = d.mode === "hat" ? "hat" : "chair", place = mode === "chair" && (!!d.place || !c);
  if (mode === "hat" && !c) return "วางเก้าอี้หมวกก่อน แล้วค่อยจัดหมวก";
  if (ceremony) return "มีคนอยู่ในพิธี รอให้จบก่อน";
  if (tuning.size) return tunerOf(p) ? "กำลังจัดตำแหน่งอยู่" : "แอดมินอีกคนกำลังจัดตำแหน่งอยู่";
  const s = sessions.get(sk(p));
  if (s && s.phase !== "register" && s.phase !== "closed") return "คุณกำลังลงทะเบียนหรืออยู่ในคิว ออกก่อนแล้วค่อยจัด";
  const at = posOf(p); if (!at) return "อ่านตำแหน่งของคุณไม่ได้ ลองขยับตัวแล้วกดใหม่";
  if (!place && ((c.areaId && at.areaId && c.areaId !== at.areaId) || Math.hypot(at.x - c.x, at.y - c.y, at.z - c.z) > TRY_FAR_M * 100)) return `ต้องยืนห่างเก้าอี้ไม่เกิน ${TRY_FAR_M} ม.`;
  // วางใหม่: ห่างจากตัวแอดมิน 1.2 ม. หันหน้าเก้าอี้มาหาแอดมิน · เคยตั้งแล้ว = แบบเดิมและท่าเดิม
  const w = (at.yaw * Math.PI) / 180, areaId = place ? at.areaId : c.areaId || at.areaId;
  const obj = place ? chairs.cleanObj({ id: c ? c.obj.id : chairs.CHAIRS[0].id, x: at.x + Math.cos(w) * 120, y: at.y + Math.sin(w) * 120, z: at.z - chairs.FLOOR_CM, yaw: at.yaw + 180 }) : { ...c.obj };
  if (!chair3d.show(obj, areaId, false)) { chairShow(); return "วางเก้าอี้ในเกมไม่ได้ ดู console เซิร์ฟ"; }
  tuning.set(p, { a, mode, areaId, obj });
  try { host() && host().hold(a); } catch { /* ไม่เป็นไร */ }
  send(p, "dorm:tune", { mode, obj, seat: chairs.cleanSeat(c && c.seat), chairs: chairs.CHAIRS.map((k) => ({ id: k.id, name: k.name, clip: k.clip })), hat: hatPose(), hat0: hats.DEFAULT });
  return "";
}
const tunerOf = (p) => [...tuning.keys()].find((k) => same(k, p)) || null;
const TUNE_FAR_CM = 1000;
const nearStart = (t, o) => Math.hypot(o.x - t.obj.x, o.y - t.obj.y, o.z - t.obj.z) <= TUNE_FAR_CM;
/** แอดมินลากอยู่: ขยับเก้าอี้หรือหมวกจริงตาม (ยังไม่บันทึก) */
function tuneMove(q, d) {
  const p = tunerOf(q), t = p && tuning.get(p); if (!t) return;
  if (t.mode === "hat") {
    const v = hats.cleanPose({ f: 0, r: 0, u: 0, q: d.q, scale: d.scale });
    if (v && [d.x, d.y, d.z].every(Number.isFinite) && nearStart(t, d) && !hat3d.show({ x: d.x, y: d.y, z: d.z, q: v.q, scale: v.scale }, t.areaId) && !t.told) { t.told = true; say(p, "เกมวางหมวกคัดสรรไม่ได้ แจ้งผู้ดูแลให้ดู console เซิร์ฟ"); }
    return;
  }
  const o = chairs.cleanObj(d); if (o && nearStart(t, o)) chair3d.show(o, t.areaId, false);
}
function tuneEnd(p, back) {
  const { a } = tuning.get(p); tuning.delete(p);
  send(p, "dorm:tuneOff", {});
  hat3d.hide();
  chairShow();                            // บันทึก = ที่ใหม่ · ยกเลิก = ที่เดิม
  try { host() && host().release(a, back ? PAGE_ID : ""); } catch { /* ไม่เป็นไร */ }
  pump();
}
function tuneSave(q, d) {
  const p = tunerOf(q); if (!p) return;
  const t = tuning.get(p);
  if (!can(t.a, "setpoint")) { tuneEnd(p, true); return; }
  if (t.mode === "hat") {
    const v = hats.cleanPose(d.hat); if (!v) { say(p, "บันทึกไม่ได้: ค่าหมวกไม่ถูกต้อง ลองกดล้างค่าแล้วจัดใหม่"); return; }
    cfg.hat = v;
  } else {
    const o = chairs.cleanObj(d.obj), seat = chairs.cleanSeat(d.seat);
    if (!o || !nearStart(t, o)) { say(p, "บันทึกไม่ได้: เก้าอี้ถูกลากไกลเกิน 10 ม. ให้ยกเลิก แล้วไปยืนที่ใหม่ค่อยกดวางเก้าอี้"); return; }
    cfg.points = { ...cfg.points, hat: { ...chairs.sitPoint(o, seat), areaId: t.areaId, by: nameOf(p), at: Date.now(), obj: o, seat } };
  }
  const what = t.mode === "hat" ? "ตำแหน่งหมวก" : "เก้าอี้หมวก";
  say(p, saveConfig() ? `บันทึก${what}แล้ว` : "บันทึกไม่ได้ ดู console เซิร์ฟ");
  hostLog("dormPoint", t.a, t.mode === "hat" ? "ตำแหน่งหมวกคัดสรร" : POINT_TH.hat, { tune: true });
  tuneEnd(p, true);
}
/** ย้ายบ้าน: เปลี่ยนในผลคัดสรร ในเกม และชุด (คนออฟไลน์ บ้านในเกมปรับให้ตอนเข้าเกม) */
function moveHouse(key, to) {
  records[key].house = to;
  records[key].rule = "moved";
  saveRecords();
  const t = [...online].find((x) => accKey(x) === key);
  if (!t) return;
  houseSet(t, to, "Dormitory: แอดมินย้ายบ้าน").finally(() => outfitAfterHouse(t, to));
  for (const [name, fn] of sortedListeners) { try { fn(t, to); } catch (e) { console.warn(`[${RES}] onSorted ${name} failed: ${e && e.message}`); } }
  say(t, `แอดมินย้ายคุณไปอยู่บ้าน${HOUSE_TH[to]}แล้ว`);
}
/** v0.10.0 ตัวละครยังโหลดหรือสร้างไม่เสร็จ (มี hmp-core แต่ยังไม่มีตัวละคร) = ยังให้บ้านไม่ได้ */
function charPending(p) {
  try { const c = Imports.get("hmp-core"); return !!(c && c.characters && typeof c.characters.active === "function") && !characterIdOf(p); } catch { return false; }
}
/** v0.10.0 คนออนไลน์ที่ยังไม่มีบ้าน */
function noHouseList() {
  const all = livePlayers(), seen = new Set(), out = [];
  for (const p of online) {
    if (!p || p.fake || (all && !inGame(all, p)) || currentHouse(p)) continue;
    const key = accKey(p); if (seen.has(key)) continue;
    seen.add(key);
    const s = sessions.get(sk(p)), name = roleName(p);
    const wait = charPending(p) ? "ยังสร้างตัวละครไม่เสร็จ" : isCer(p) && !(ceremony.stage === "turn" && !ceremony.announced) ? "กำลังสวมหมวกอยู่ รอพิธีจบก่อน" : "";
    const note = wait || (isCer(p) ? "ถึงคิวอยู่" : qIndex(p) >= 0 ? "รอคิวอยู่" : (s && TEST_PHASE[s.phase]) || "ยังไม่ได้คัดสรร");
    out.push({ key, name, acc: accOf(nameOf(p), name), sub: subOf(p), id: sidOf(p), note, busy: !!wait });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "th"));
}
/** v0.10.0 แอดมินให้บ้านโดยไม่ต้องคัดสรร: ได้บ้าน ชุด และบัตรเหมือนคัดสรรจริง · เห็นม้วนกระดาษคนเดียว ไม่ประกาศทั้งเซิร์ฟ */
function giveHouse(p, house) {
  const key = accKey(p), now = Date.now();
  // เอาออกจากคิว / แบบทดสอบ / กลุ่ม / คำเชิญ ก่อน (ไม่ส่งข้อความว่าถูกเอาออก)
  if (!leaveQueue(p, true, true) && !cancelTest(sk(p), true)) { groupDrop(sk(p)); if (sessions.delete(sk(p))) send(p, "dorm:left", {}); }
  waiting.delete(key);
  const scores = {}; for (const h of HOUSES) scores[h] = 0;
  const r = records[key] = { name: roleName(p), acc: nameOf(p), house, scores, traits: {}, top: [], tied: [], rule: "given", given: true, answers: [], at: now, lastSeen: now };
  const cid = characterIdOf(p); if (cid) r.cid = cid;
  saveRecords();
  houseSet(p, house, "Dormitory: แอดมินให้บ้าน").finally(() => outfitOnSorted(p, house));
  for (const [name, fn] of sortedListeners) { try { fn(p, house); } catch (e) { console.warn(`[${RES}] onSorted ${name} failed: ${e && e.message}`); } }
  send(p, "dorm:announce", { name: r.name, house, houseTh: HOUSE_TH[house], text: String(cfg.hatLines.announce).replace("{house}", HOUSE_TH[house]), holdSec: Number(cfg.announceSec) || 8, mine: true });
  say(p, `แอดมินให้คุณอยู่บ้าน${HOUSE_TH[house]}แล้ว`);
  refreshSoon();
}
const ADMIN = {
  setPoint(a, d) {
    if (!can(a, "setpoint")) return err("คุณไม่มีสิทธิ์กำหนดจุด");
    const which = String(d.which || ""); if (!POINT_TH[which] || which === "hat") return err("ไม่รู้จักจุดนี้");   // เก้าอี้หมวกวางผ่าน tune
    const at = posOf(a); if (!at) return err("อ่านตำแหน่งของคุณไม่ได้ ลองขยับตัวแล้วกดใหม่");
    cfg.points = { ...cfg.points, [which]: { x: at.x, y: at.y, z: at.z, areaId: at.areaId, by: nameOf(a), at: Date.now() } };
    if (!saveConfig()) return err("บันทึกไม่ได้ ดู console เซิร์ฟ");
    hostLog("dormPoint", a, POINT_TH[which], { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z) });
    return `ตั้ง${POINT_TH[which]}ไว้ตรงที่คุณยืนแล้ว`;
  },
  clearPoint(a, d) {
    if (!can(a, "setpoint")) return err("คุณไม่มีสิทธิ์กำหนดจุด");
    const which = String(d.which || ""); if (!POINT_TH[which]) return err("ไม่รู้จักจุดนี้");
    if (which === "hat" && (ceremony || tuning.size)) return err("มีคนใช้เก้าอี้หมวกอยู่ รอให้จบก่อน");
    cfg.points = { ...cfg.points, [which]: null };
    if (which === "hat") chairShow();
    if (!saveConfig()) return err("บันทึกไม่ได้ ดู console เซิร์ฟ");
    hostLog("dormPoint", a, POINT_TH[which], { cleared: true });
    if (which === "start") return `ลบ${POINT_TH[which]}แล้ว ถึงคิวแล้วผู้เล่นเดินจากที่ที่ยืนอยู่`;
    return which === "register" ? `ลบ${POINT_TH[which]}แล้ว ผู้เล่นพิมพ์ /${cfg.command} ได้ทุกที่` : `ลบ${POINT_TH[which]}แล้ว ผู้เล่นกดปุ่ม "พร้อมแล้ว" แทนการเดินไปนั่ง`;
  },
  turnSec(a, d) {
    if (!can(a, "setpoint")) return err("คุณไม่มีสิทธิ์กำหนดจุด");
    const n = Number(d.sec); if (!Number.isFinite(n) || n < 10 || n > 600) return err("เวลาต้องเป็น 10 ถึง 600 วินาที");
    cfg.turnTimeoutSec = Math.round(n);
    if (!saveConfig()) return err("บันทึกไม่ได้ ดู console เซิร์ฟ");
    return `เวลาให้กด "พร้อมแล้ว" = ${cfg.turnTimeoutSec} วินาที (มีผลกับคิวถัดไป)`;
  },
  // v0.5.0 เก้าอี้หมวก
  sitSec(a, d) {
    if (!can(a, "setpoint")) return err("คุณไม่มีสิทธิ์กำหนดจุด");
    const n = Number(d.sec); if (!Number.isFinite(n) || n < 3 || n > 120) return err("เวลานั่งต้องเป็น 3 ถึง 120 วินาที");
    cfg.sitSec = Math.round(n);
    if (!saveConfig()) return err("บันทึกไม่ได้ ดู console เซิร์ฟ");
    return `นั่งเก้าอี้หมวกอย่างน้อย ${cfg.sitSec} วินาที`;
  },
  tryRite(a, d) {
    if (!can(a, "setpoint")) return err("คุณไม่มีสิทธิ์ลองพิธี");
    const me = selfOf(a);
    if (tunerOf(me)) return err("ออกจากโหมดจัดตำแหน่งก่อน");
    const why = tryRite(me, d); if (why) return err(why);
    closeMenu(a);
    return null;
  },
  tune(a, d) {
    if (!can(a, "setpoint")) return err("คุณไม่มีสิทธิ์กำหนดจุด");
    const why = tuneStart(selfOf(a), a, d || {}); return why ? err(why) : null;
  },
  // v0.5.0 เสียงหมวก
  voicePut(a, d) {
    if (!can(a, "setpoint")) return err("คุณไม่มีสิทธิ์ตั้งเสียงหมวก");
    const slot = String(d.slot || "") || voice.slotOfFile(d.name);
    if (!slot) return err(`${String(d.name || "ไฟล์นี้").slice(0, 60)}: ชื่อไม่ตรงช่องไหน กดอัปโหลดที่ช่องนั้นแทน`);
    const why = voice.put(slot, d.b64); if (why) return err(`${String(d.name || slot).slice(0, 60)}: ${why}`);
    hostLog("dormVoice", a, slot, { put: true });
    return d.quiet ? null : "บันทึกเสียงแล้ว";
  },
  voiceDel(a, d) {
    if (!can(a, "setpoint")) return err("คุณไม่มีสิทธิ์ตั้งเสียงหมวก");
    const why = voice.remove(String(d.slot || "")); if (why) return err(why);
    hostLog("dormVoice", a, String(d.slot), { del: true });
    return "ลบเสียงแล้ว";
  },
  voiceLoad(a) {
    if (!can(a, "setpoint")) return err("คุณไม่มีสิทธิ์ตั้งเสียงหมวก");
    const r = voice.load();
    return r.bad.length ? err(`โหลดได้ ${r.ok} จาก ${voice.total} เสียง · ใช้ไม่ได้: ${r.bad.slice(0, 3).join(" / ")}${r.bad.length > 3 ? ` และอีก ${r.bad.length - 3} ไฟล์` : ""}`) : `โหลดเสียงแล้ว ${r.ok} จาก ${voice.total} เสียง`;
  },
  voicePlay(a, d) {   // slot = ฟังช่องเดียว · ไม่มี slot = ฟังทั้งประโยค
    if (!can(a, "setpoint")) return err("คุณไม่มีสิทธิ์ตั้งเสียงหมวก");
    const me = selfOf(a);
    if (d.slot) { const one = voice.one(String(d.slot)); if (!one) return err("ช่องนี้ยังไม่มีเสียง"); voicePlay(me, one, { cut: true }); return null; }
    const r = sample(d), segs = voice.sentence(r), sh = voice.shout(r.house), full = voice.ready(segs);
    if (!full || !sh) { const have = new Set(voice.state().filter((x) => x.sec).map((x) => x.id)); const miss = [...new Set(segs.filter((x) => !have.has(x.slot)).map((x) => x.text))]; if (!sh) miss.push(`${HOUSE_TH[r.house]}! (ประกาศ)`); return err(`ยังขาดเสียง: ${miss.join(", ")}`); }
    voicePlay(me, [...full, ...sh], { cut: true });
    return null;
  },
  voiceSet(a, d) {
    if (!can(a, "setpoint")) return err("คุณไม่มีสิทธิ์ตั้งเสียงหมวก");
    const lim = { volume: [0, 100], gapMs: [0, 2000], thinkMs: [0, 4000], shoutM: [5, 200] }[d.k], n = Number(d.v);
    if (!lim) return err("ไม่รู้จักค่านี้");
    if (!Number.isFinite(n) || n < lim[0] || n > lim[1]) return err(`ต้องเป็นตัวเลข ${lim[0]} ถึง ${lim[1]}`);
    cfg.voice = { ...cfg.voice, [d.k]: Math.round(n) };
    return saveConfig() ? "บันทึกแล้ว" : err("บันทึกไม่ได้ ดู console เซิร์ฟ");
  },
  // v0.10.0 ให้บ้านคนที่ยังไม่มีบ้าน
  give(a, d) {
    if (!can(a, "reset")) return err("คุณไม่มีสิทธิ์ให้บ้าน");
    const key = String(d.key || ""), to = String(d.house || "");
    if (!HOUSES.includes(to)) return err("ไม่รู้จักบ้านนี้");
    if (records[key] && HOUSES.includes(records[key].house)) return err(`${records[key].name} มีบ้านแล้ว ใช้ปุ่มย้ายบ้านแทน`);
    const all = livePlayers(), t = [...online].find((x) => !x.fake && accKey(x) === key && (!all || inGame(all, x)));
    if (!t) return err("ไม่พบคนนี้แล้ว ผู้เล่นต้องออนไลน์อยู่");
    if (charPending(t)) return err("คนนี้ยังสร้างตัวละครไม่เสร็จ");
    if (isCer(t) && !(ceremony.stage === "turn" && !ceremony.announced)) return err("คนนี้กำลังสวมหมวกอยู่ รอพิธีจบก่อน");
    giveHouse(t, to);
    hostLog("dormGive", a, roleName(t), { to });
    return `ให้ ${roleName(t)} อยู่บ้าน${HOUSE_TH[to]}แล้ว`;
  },
  // v0.12.5 ใส่ชุดบ้านใหม่ให้คนเดียว (ชุดค้างเป็นชุดนอนบนเครื่องผู้เล่น)
  rewear(a, d) {   // sixski-admin ไม่รอ Promise → ตอบทันที แล้วใส่ชุดตามหลัง
    if (!can(a, "outfit")) return err("คุณไม่มีสิทธิ์ตั้งชุดประจำบ้าน");
    const key = String(d.key || ""), r = records[key];
    if (!r || !HOUSES.includes(r.house)) return err("คนนี้ยังไม่มีบ้าน");
    const t = [...online].find((x) => accKey(x) === key);
    if (!t) return err(`${r.name} ต้องออนไลน์อยู่`);
    if (!gearReady(t)) return err(`ชุดของ ${r.name} ยังโหลดไม่เสร็จ ลองใหม่อีกครั้ง`);
    if (!setIds(SCHOOL, genderOf(t)).length) return err("ยังไม่ได้ตั้งชุดนักเรียน ดูแท็บ 🧥 ชุดประจำบ้าน");
    rewearSchool(t, true).then((n) => { if (!n) say(a, `ใส่ชุดให้ ${r.name} ไม่ได้ ดู console เซิร์ฟ`); }).catch(() => {});
    hostLog("dormRewear", a, String(r.name || ""), { house: r.house });
    return `กำลังใส่ชุดประจำบ้านให้ ${r.name} ใหม่ (ถอดแล้วใส่ทุกชิ้น)`;
  },
  // v0.5.0 ย้ายบ้าน (เดิมอยู่ในเมนูพร็อพ)
  move(a, d) {
    if (!can(a, "reset")) return err("คุณไม่มีสิทธิ์ย้ายบ้าน");
    const key = String(d.key || ""), to = String(d.house || ""), r = records[key];
    if (!r) return err("ไม่พบผลคัดสรรของคนนี้");
    if (!HOUSES.includes(to)) return err("ไม่รู้จักบ้านนี้");
    if (r.house === to) return err(`${r.name} อยู่บ้าน${HOUSE_TH[to]}อยู่แล้ว`);
    const from = r.house;
    moveHouse(key, to);
    hostLog("dormMove", a, String(r.name || ""), { from, to });
    return `ย้าย ${r.name} จาก${HOUSE_TH[from] || from}ไป${HOUSE_TH[to]}แล้ว`;
  },
  forceOpen(a, d) {
    if (!can(a, "open")) return err("คุณไม่มีสิทธิ์เปิดปิดรับลงทะเบียน");
    cfg.forceOpen = !!d.on;
    if (!saveConfig()) return err("บันทึกไม่ได้ ดู console เซิร์ฟ");
    hostLog("dormOpen", a, null, { forceOpen: cfg.forceOpen });
    return cfg.forceOpen ? "เปิดรับลงทะเบียนตลอดเวลาแล้ว" : `กลับไปเปิดรับตามเวลา ${cfg.openFrom} ถึง ${cfg.openTo} ในเกม`;
  },
  hours(a, d) {
    if (!can(a, "open")) return err("คุณไม่มีสิทธิ์เปิดปิดรับลงทะเบียน");
    const f = toMin(d.from), t = toMin(d.to);
    if (f === null || t === null) return err("เวลาต้องเป็นรูปแบบ 17:00");
    cfg.openFrom = fmtMin(f); cfg.openTo = fmtMin(t);
    if (!saveConfig()) return err("บันทึกไม่ได้ ดู console เซิร์ฟ");
    hostLog("dormOpen", a, null, { from: cfg.openFrom, to: cfg.openTo });
    return `เปิดรับลงทะเบียน ${cfg.openFrom} ถึง ${cfg.openTo} ในเกม`;
  },
  // v0.3.22 ชุดประจำบ้าน
  outfitSet(a, d) {
    if (!can(a, "outfit")) return err("คุณไม่มีสิทธิ์ตั้งชุดประจำบ้าน");
    const set = String(d.set || ""), g = d.g === "F" ? "F" : "M", slot = String(d.slot || ""), id = String(d.id || "").trim();
    if (!OUTFIT_SETS.includes(set)) return err("ไม่รู้จักชุดนี้");
    if (!OUTFIT_SLOT_IDS.includes(slot)) return err("ไม่รู้จักช่องนี้");
    if (id && !isGear(id)) return err("รหัสชุดไม่ถูกต้อง (ตัวอย่าง Outfit_001_Basic)");
    if (id && slotOf(id) !== slot) return err(`รหัสนี้เป็นของช่อง ${slotTh(slotOf(id))} ไม่ใช่ช่อง ${slotTh(slot)}`);
    if (id) outfits[set][g][slot] = id; else delete outfits[set][g][slot];
    if (!saveOutfits()) return err("บันทึกไม่ได้ ดู console เซิร์ฟ");
    hostLog("dormOutfit", a, `${set}/${g}/${slot}`, { id });
    if (set === NO_HOUSE && id) starterSweepSoon();   // v0.3.33
    return id ? `ตั้งช่อง${slotTh(slot)}แล้ว` : `ลบช่อง${slotTh(slot)}แล้ว`;
  },
  outfitList(a) {
    if (!can(a, "outfit")) return err("คุณไม่มีสิทธิ์ตั้งชุดประจำบ้าน");
    if (!gearReady(a)) return err("เซิร์ฟอ่านรายการชุดของคุณไม่ได้ในตอนนี้ ใส่รหัสเองได้");
    const lists = {};
    let n = 0;
    for (const slot of OUTFIT_SLOT_IDS) { lists[slot] = [...new Set(nativeOf(a, slot).map((x) => String((x && x.itemId) || "")).filter(isGear))].sort().slice(0, 300); n += lists[slot].length; }
    gearLists.set(accKey(a), lists);
    return n ? `ดึงรายการชุดที่คุณมีแล้ว ${n} ชิ้น เลือกได้จากช่องด้านล่าง` : err("ไม่พบชุดในตัวคุณ ใส่รหัสเองได้");
  },
  // v0.3.25 กล้องลองชุดบนเครื่องแอดมินเอง: on / หมุน / สลับเพศชั่วคราว
  fitView(a, d) {
    if (!can(a, "outfit")) return err("คุณไม่มีสิทธิ์ตั้งชุดประจำบ้าน");
    const m = {};
    if (d.on === true || d.on === false) m.on = d.on;
    const t = Number(d.turn); if (Number.isFinite(t) && t) m.turn = Math.max(-180, Math.min(180, t));
    if (d.g !== undefined) m.g = d.g === "F" || d.g === "M" ? d.g : "";
    const me = selfOf(a);
    if (m.turn || m.on !== undefined) console.log(`[${RES}] ลองชุด ${nameOf(me)}: ${JSON.stringify(m)} ${me === a ? "(ใช้ตัวที่ admin ส่งมา)" : ""}`);   // v0.3.29 ตามรอยปุ่มหมุน
    // v0.3.28 ดูสีบ้าน: เปลี่ยน player.house ของแอดมินชั่วคราว (เกมเปลี่ยนสีชุดให้) · ปิดโหมด = คืนบ้านเดิม
    if (d.house !== undefined) previewHouse(me, String(d.house || ""));
    if (m.on === false) { previewHouse(me, null); tryRestore(me); }
    send(me, "dorm:fit", m);   // v0.3.28 ส่งผ่านตัวผู้เล่นของ Dormitory (ตัวที่ sixski-admin ส่งมา ส่งไม่ถึงเครื่อง)
    return null;
  },
  outfitWear(a, d) {
    if (!can(a, "outfit")) return err("คุณไม่มีสิทธิ์ตั้งชุดประจำบ้าน");
    const id = String(d.id || "").trim();
    if (!isGear(id)) return err("รหัสชุดไม่ถูกต้อง");
    if (!gearReady(a)) return err("เซิร์ฟใส่ชุดให้คุณไม่ได้ในตอนนี้");
    const me = selfOf(a), g = genderOf(me), snap = trySnapOf(me);
    // v0.3.29 ใส่ไม่ได้ / ใส่แล้วไม่ติดตัว = ซ่อนชิ้นนี้จากรายการของเพศนี้
    queued(me, async () => {
      let bad = "";
      try { if (await wear(me, id)) tryGave(snap, id); await new Promise((r) => setTimeout(r, 400)); if (wornId(me, slotOf(id)) !== id) bad = "ใส่แล้วไม่ติดตัว"; } catch (e) { bad = errText(e); }
      if (bad && hideGear(g, id)) { say(me, `ซ่อน ${id} จากรายการ${g === "F" ? "หญิง" : "ชาย"}แล้ว (${bad})`); }   // รายการอัปเดตตอนกดครั้งถัดไป
    });
    return null;
  },
  gearHide(a, d) {
    if (!can(a, "outfit")) return err("คุณไม่มีสิทธิ์ตั้งชุดประจำบ้าน");
    const id = String(d.id || "").trim(), g = genderOf(selfOf(a));
    if (!isGear(id)) return err("รหัสชุดไม่ถูกต้อง");
    return hideGear(g, id) ? `ซ่อน ${id} จากรายการ${g === "F" ? "หญิง" : "ชาย"}แล้ว` : null;
  },
  gearUnhide(a, d) {
    if (!can(a, "outfit")) return err("คุณไม่มีสิทธิ์ตั้งชุดประจำบ้าน");
    const g = d.g === "F" ? "F" : "M", n = gearHidden[g].length;
    gearHidden[g] = []; saveHidden();
    return `คืนชุดที่ซ่อนไว้ ${n} ชิ้นในรายการ${g === "F" ? "หญิง" : "ชาย"}แล้ว`;
  },
  outfitTry(a, d) {
    if (!can(a, "outfit")) return err("คุณไม่มีสิทธิ์ตั้งชุดประจำบ้าน");
    const set = String(d.set || ""), g = d.g === "F" ? "F" : "M";
    if (!OUTFIT_SETS.includes(set)) return err("ไม่รู้จักชุดนี้");
    const ids = setIds(set, g);
    if (!ids.length) return err("ชุดนี้ยังไม่ได้ตั้งสักช่อง");
    if (!gearReady(a)) return err("เซิร์ฟใส่ชุดให้คุณไม่ได้ในตอนนี้");
    const me = selfOf(a), snap = trySnapOf(me);
    queued(me, async () => { for (const id of ids) { try { if (await wear(me, id)) tryGave(snap, id); } catch (e) { say(me, `ใส่ ${id} ไม่ได้: ${errText(e)}`); } } });
    return `กำลังใส่ชุด ${ids.length} ชิ้นให้คุณ (ของที่ยังไม่มีจะเข้ากระเป๋าคุณด้วย)`;
  },
  cancelTest(a, d) {   // v0.3.36 ยกเลิกคนที่กำลังทำแบบทดสอบ / รวมกลุ่มอยู่
    if (!can(a, "reset")) return err("คุณไม่มีสิทธิ์จัดการคิว");
    const name = cancelTest(String(d.key || ""));
    return name ? `ยกเลิกการลงทะเบียนของ ${name} แล้ว` : err("ไม่พบคนนี้แล้ว (อาจทำแบบทดสอบเสร็จหรือออกไปแล้ว)");
  },
  leaveQueue(a, d) {   // v0.3.32 เอาออกจากคิว
    if (!can(a, "reset")) return err("คุณไม่มีสิทธิ์จัดการคิว");
    const key = String(d.key || "");
    const t = [...queue, ...(ceremony ? [ceremony.player] : [])].find((x) => qKey(x) === key);
    if (!t) return err("ไม่พบคนนี้ในคิวแล้ว");
    return leaveQueue(t, true) ? `เอา ${roleName(t)} ออกจากคิวแล้ว` : err("หมวกประกาศบ้านคนนี้ไปแล้ว เอาออกตอนนี้ไม่ได้");
  },
  reset(a, d) {
    if (!can(a, "reset")) return err("คุณไม่มีสิทธิ์ล้างผลคัดสรร");
    const r = resetRecord(String(d.key || ""));
    if (!r) return err("ไม่พบผลคัดสรรของคนนี้");
    hostLog("dormReset", a, String(r.name || ""), { house: r.house });
    return `ล้างผลคัดสรรของ ${r.name} แล้ว (เดิม${HOUSE_TH[r.house] || r.house}) ลงทะเบียนใหม่ได้`;
  },
};

let refTimer = null;
function refreshSoon() { if (refTimer) return; refTimer = setTimeout(() => { refTimer = null; try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } }, 300); }
let hostWarned = false;
function registerWithHost() {
  const h = host();
  if (!h) { if (!hostWarned) console.warn(`[${RES}] ไม่พบ ${HOST} v1.9.1+ : ยังไม่มีหน้าในเมนูแอดมิน (ใช้คำสั่ง pkdorm ใน console ได้)`); hostWarned = true; return false; }
  hostWarned = false;
  try {
    h.registerPerms(RES, PERMS, "คัดสรรบ้าน");
    h.registerPage({ id: PAGE_ID, name: "คัดสรรบ้าน", resource: RES, script: `/${RES}/ui/admin-page.js`, style: `/${RES}/ui/admin-page.css`, show: anyPerm, state: pageState,
      act(p, type, data) { const fn = Object.prototype.hasOwnProperty.call(ADMIN, type) ? ADMIN[type] : null; return fn ? fn(p, data || {}) : null; } });
  } catch (e) { console.warn(`[${RES}] ลงทะเบียนหน้าแอดมินไม่ได้: ${e && e.message}`); return false; }
  // v0.12.0 Log ของเว็บ: ผลคัดบ้านที่มีอยู่แล้ว (ส่งซ้ำได้ sixski-admin ไม่เพิ่มซ้ำ)
  try {
    const rows = Object.entries(records).filter(([, r]) => r && r.house && r.at).map(([acc, r]) => ({ at: r.at, name: r.name, acc, cid: r.cid, house: r.house, given: !!r.given, moved: r.rule === "moved" }));
    const n = typeof h.logHouses === "function" ? h.logHouses(rows) : 0; if (n) console.log(`[${RES}] web log: added ${n} earlier sortings`);
  } catch (e) { console.warn(`[${RES}] web log failed: ${e && e.message}`); }
  return true;
}

// ---------------------------------------------------------------------
// v0.3.0 ส่งให้เครื่องผู้เล่น: ป้ายกด F ที่จุดลงทะเบียน และป้ายคิวลอยเหนือหัว
// ---------------------------------------------------------------------
const confSent = new Map();               // player -> ข้อความล่าสุดที่ส่ง (ส่งเฉพาะตอนเปลี่ยน)
/** ป้าย F ขึ้นเฉพาะคนที่ยังไม่มีบ้าน และยังไม่ได้เริ่มทำแบบทดสอบหรือรอคิว */
function confFor(p) {
  const pt = pointOf("register");
  const s = sessions.get(sk(p));
  const idle = !s || s.phase === "register" || s.phase === "closed";
  return { key: "F", radiusCm: radiusM() * 100, point: pt ? { x: pt.x, y: pt.y, z: pt.z } : null, show: !!pt && idle && !currentHouse(p) && BANK.categories.length > 0 };
}
function syncConf() {
  for (const p of online) {
    const js = JSON.stringify(confFor(p));
    if (confSent.get(p) === js) continue;
    confSent.set(p, js);
    try { p.emit("dorm:conf", js); } catch { /* ออกไปแล้ว */ }
  }
}
let tagsShown = false;
/** ตำแหน่งและข้อความของทุกคนที่รอคิว ส่งให้ทุกคนที่ออนไลน์ (เครื่องผู้เล่นวาดป้ายเหนือหัวเอง) */
const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
// v0.3.35 ป้ายลื่นตามตัว: เซิร์ฟวัดความเร็วของแต่ละคนเอง (เวลาเซิร์ฟเที่ยงกว่าเวลาที่ข้อความไปถึงเครื่องผู้เล่น)
const tagVel = new Map();   // key -> { x, y, z, t, vx, vy, vz } หน่วย ซม./มิลลิวินาที
function tagVelocity(key, at) {
  const now = Date.now(), prev = tagVel.get(key);
  let vx = 0, vy = 0, vz = 0;
  if (prev && now - prev.t >= 20 && now - prev.t < 600) {
    const dt = now - prev.t, k = 0.6;   // เฉลี่ยกับค่าเดิมเล็กน้อย กันป้ายสั่น
    vx = prev.vx * (1 - k) + ((at.x - prev.x) / dt) * k;
    vy = prev.vy * (1 - k) + ((at.y - prev.y) / dt) * k;
    vz = prev.vz * (1 - k) + ((at.z - prev.z) / dt) * k;
    if (Math.hypot(at.x - prev.x, at.y - prev.y, at.z - prev.z) < 0.5) { vx = 0; vy = 0; vz = 0; }   // หยุดแล้ว = หยุดเดาทันที
    if (Math.hypot(vx, vy, vz) > 3) { vx = 0; vy = 0; vz = 0; }   // เร็วเกิน 30 ม./วิ = วาร์ป ไม่เดา
  } else if (prev && now - prev.t < 20) return prev;
  const v = { x: at.x, y: at.y, z: at.z, t: now, vx, vy, vz };
  tagVel.set(key, v);
  return v;
}
function syncTags() {
  const ahead = ceremony ? 1 : 0;
  const entries = queue.map((p, i) => ({ p, n: i + 1 + ahead, text: `คิว ${i + 1 + ahead}` }));   // v0.3.22 id = ชื่อตัวละคร ให้เครื่องผู้เล่นคำนวณความเร็วต่อคน
  // v0.3.20: ไม่แสดงป้าย "ถึงคิวแล้ว" (มีคำพูดหมวกและกล่องลำดับคิวบอกอยู่แล้ว)
  if (!entries.length && !tagsShown) return;
  tagsShown = entries.length > 0;
  const lift = Number(cfg.queueTagHeightCm) || 85;
  const placed = entries.map((e) => ({ ...e, at: posOf(e.p) })).filter((e) => e.at);
  const live = new Set();
  for (const e of placed) { const k = sk(e.p); live.add(k); e.v = tagVelocity(k, e.at); }
  for (const k of [...tagVel.keys()]) if (!live.has(k)) tagVel.delete(k);
  for (const q of online) {
    const me = posOf(q);
    const list = [];
    for (const e of placed) {
      const mine = same(e.p, q);
      if (!mine && (!e.at || (me && me.areaId && e.at.areaId && me.areaId !== e.at.areaId))) continue;
      list.push({ x: e.at ? e.at.x : 0, y: e.at ? e.at.y : 0, z: e.at ? e.at.z : 0, t: e.text, n: e.n || 0, id: sk(e.p), me: mine,
        vx: r3(e.v.vx), vy: r3(e.v.vy), vz: r3(e.v.vz) });
    }
    send(q, "dorm:tags", { list, lift, rangeCm: (Number(cfg.queueTagRangeM) || 8) * 100, clearCm: (Number(cfg.queueTagClearM) || 0) * 100 });
  }
}

// ---------------------------------------------------------------------
// รับจากเครื่องผู้เล่น
// ---------------------------------------------------------------------
Events.onClient("dorm:open", (p) => { online.add(p); openRegistration(p); });
Events.onClient("dorm:start", (p) => startQuiz(p));
Events.onClient("dorm:fitEnd", (p) => { previewHouse(p, null); tryRestore(p); });   // v0.3.28 ปิดเมนูแล้ว: คืนบ้านเดิม
Events.onClient("dorm:fitNote", (p, raw) => { if (can(p, "outfit")) say(p, String(parse(raw).text || "").slice(0, 160)); });
Events.onClient("dorm:answer", (p, raw) => answer(p, parse(raw)));
Events.onClient("dorm:ready", (p) => ready(p));
// v0.17.0 📍 จุดเล่นเสียง: แอดมินเลือกเสียงจากคลังเสียง (Portkey_Effects 3.7.0+) แทนเสียงเดิมได้ (เสียงหมวกคัดสรรใช้ระบบอัปโหลดของตัวเองเหมือนเดิม)
const SND_SLOTS = [{ k: "ribbon", name: "ริบบิ้นบ้านโผล่", def: `/${RES}/ui/sfx/ribbon.mp3` }, { k: "announce", name: "ประกาศบ้าน", def: `/${RES}/ui/sfx/house-announce.mp3` }, { k: "flip", name: "พลิกหน้าคำถามคัดสรร", def: `/${RES}/ui/sfx/page-flip.mp3` }];
let sndMap = {}, sndJ = "{}";
function sndSlots() {
  let e = null; try { e = Exports.get("Portkey_Effects", "api"); } catch { e = null; } if (!e || typeof e.soundSlots !== "function") return;
  let m = {}; try { m = e.soundSlots(RES, SND_SLOTS) || {}; } catch { return; }
  const j = JSON.stringify(m); if (j === sndJ) return;
  sndJ = j; sndMap = m; for (const p of online) send(p, "dorm:snds", sndMap);
}
const sndTimer = setInterval(sndSlots, 5000), sndFirst = setTimeout(sndSlots, 1500);
Events.onClient("dorm:sndask", (p) => send(p, "dorm:snds", sndMap));
Events.onClient("dorm:leave", (p) => { if (!leaveQueue(p, false)) say(p, "คุณไม่ได้อยู่ในคิว หรือหมวกกำลังพิจารณาอยู่ ออกตอนนี้ไม่ได้"); });   // v0.3.32
// v0.5.0 นั่งเก้าอี้หมวกแล้ว / เดินไปเก้าอี้จบ
Events.onClient("dorm:seated", (p, raw) => rite.seated(p, parse(raw)));
Events.on("playerMoveEnded", (p, owner, reason) => rite.moveEnded(p, owner, reason));
Events.onClient("dorm:noAudio", (p) => { if (can(p, "setpoint")) say(p, "เกมในเครื่องคุณเล่นไฟล์เสียงหมวกไม่ได้ (.mp3) ตัวหนังสือยังขึ้นตามปกติ"); });
Events.onClient("dorm:tuneMove", (p, raw) => tuneMove(p, parse(raw)));
Events.onClient("dorm:tuneSave", (p, raw) => tuneSave(p, parse(raw)));
Events.onClient("dorm:tuneCancel", (q) => { const p = tunerOf(q); if (p) tuneEnd(p, true); });
Events.onClient("dorm:cancel", (p) => {
  const s = sessions.get(sk(p));
  if (s && (s.phase === "register" || s.phase === "closed")) sessions.delete(sk(p));
});
// v0.3.35 มาเป็นกลุ่ม
Events.onClient("dorm:group", (p) => groupCreate(p));
Events.onClient("dorm:ginvite", (p, raw) => groupInvite(p, parse(raw).id));
Events.onClient("dorm:ganswer", (p, raw) => inviteAnswer(p, !!parse(raw).accept));
Events.onClient("dorm:gsign", (p) => groupSign(p));
Events.onClient("dorm:gleave", (p) => groupLeave(p));
Events.onClient("dorm:gvote", (p, raw) => groupVote(p, String(parse(raw).choice || "")));

const WALK_TH = { blocked: "มีของขวางทาง", interrupted: "โดนขัด (ขี่ไม้กวาด ว่ายน้ำ ล้ม)", travel: "โดนวาร์ประหว่างเดิน", replaced: "ระบบอื่นสั่งเดินทับ", released: "ระบบอื่นสั่งหยุด", timeout: "เดินไม่ทันเวลา", expired: "เดินไม่ทันเวลา", nobody: "ตัวละครยังโหลดไม่เสร็จ" };
// คำสั่งแชต /sorting: เปิดโต๊ะลงทะเบียน
// /checkdormi: ตรวจสถานะของตัวเองในแชต (ไม่ต้องเปิดคอนโซลเซิร์ฟ)
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "checkdormi") return;
  const min = gameMinutes();
  const s = sessions.get(sk(player));
  const house = currentHouse(player);
  const pos = qIndex(player);
  say(player, `เวลาในเกม ${fmtMin(min)} · ${min === null ? "ไม่มีนาฬิกาจาก sixski-admin" : isOpen(min) ? "เปิดรับ" : "ปิดรับ"} (${cfg.openFrom}-${cfg.openTo}) · คิววันนี้ ${queue.length} คน`);
  say(player, `สถานะคุณ: ${house ? "มีบ้านแล้ว" : s ? s.phase : "ยังไม่ได้เริ่ม"}${pos >= 0 ? ` · คิวที่ ${pos + 1}` : ""}`);
  // v0.3.13 บอกสาเหตุที่ป้าย F ที่โต๊ะลงทะเบียนไม่ขึ้น
  const c = confFor(player);
  const why = [];
  if (!c.point) why.push("ยังไม่ได้ตั้งจุดลงทะเบียน");
  if (house) why.push(`มีบ้านแล้ว (${HOUSE_TH[house] || house}) ต้องรีเซ็ตในหน้าแอดมินก่อน`);
  if (s && !(s.phase === "register" || s.phase === "closed")) why.push(`สถานะ ${s.phase} ยังไม่จบ`);
  if (BANK.categories.length === 0) why.push("ยังไม่มีคำถาม");
  // v0.5.0 เก้าอี้หมวกและเสียงหมวก
  say(player, `เก้าอี้หมวก: ${chairOf() ? "เดินไปนั่งเอง" : pointOf("hat") ? "ต้องวางเก้าอี้ใหม่ 1 ครั้ง (เมนูแอดมิน › คัดสรรบ้าน › จุดและเวลา)" : "ยังไม่ได้ตั้ง (เมนูแอดมิน › คัดสรรบ้าน › จุดและเวลา)"}`);
  say(player, `เสียงหมวก: มี ${voice.count()} จาก ${voice.total} เสียง${voice.count() < voice.total ? " · ประโยคที่เสียงขาดจะขึ้นเป็นตัวหนังสืออย่างเดียว" : ""}`);
  say(player, `หมวกคัดสรร: ${hats.cleanPose(cfg.hat) ? "จัดตำแหน่งแล้ว" : "ยังไม่ได้จัด (เมนูแอดมิน › คัดสรรบ้าน › 🎩 จัดหมวก)"}`);
  const w = rite.last();
  if (w) say(player, `เดินครั้งล่าสุด: ${w.name} ${w.warped ? "เดินไม่ถึง จึงวาร์ปไปให้" : "เดินถึงเก้าอี้"} · สั่งเดิน ${w.tries} ครั้ง${w.warped || w.tries > 1 ? ` · เหตุ ${WALK_TH[w.why] || w.why}` : ""}`);
  say(player, `ป้าย F: ${c.show ? "แสดงอยู่" : "ซ่อนอยู่"}${why.length ? " · เพราะ " + why.join(", ") : ""}`);
});

// v0.3.17 /fakequeue เพิ่มคนจำลองเข้าคิว · /fakeclear ลบคนจำลองทั้งหมดออกจากคิว (ต้องมีสิทธิ์เปิดปิดรับ)
Events.on("chatCommand", (player, message, command) => {
  const c = String(command || "").toLowerCase();
  if (c !== "fakequeue" && c !== "fakeclear") return;
  if (!can(player, "open")) return say(player, "คุณไม่มีสิทธิ์ใช้คำสั่งทดสอบคิว");
  if (c === "fakequeue") {
    queue.push(makeFake());
    say(player, `เพิ่มคนจำลองเข้าคิวแล้ว (คิวตอนนี้ ${queue.length} คน) แต่ละคนกินเวลา ${FAKE_TURN_SEC} วินาที`);
  } else {
    const before = queue.length;
    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].fake) queue.splice(i, 1);
    say(player, `ลบคนจำลองออกจากคิวแล้ว ${before - queue.length} คน`);
  }
  pushQueue();
  if (!ceremony) pump();
});

// /ออกคิว: ผู้เล่นที่อยู่ในคิวลาออกจากคิวได้ (ต้องทำแบบทดสอบใหม่ถ้าจะลงทะเบียนอีก)
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "ออกคิว") return;
  const s = sessions.get(sk(player));
  const qi = qIndex(player);
  if (qi < 0 || !s || s.phase !== "queue") { say(player, "คุณไม่ได้อยู่ในคิวพิธีสวมหมวก"); return; }
  if (isCer(player)) { say(player, "ตอนนี้ถึงคิวของคุณแล้ว ออกคิวไม่ได้"); return; }
  queue.splice(qi, 1);
  sessions.delete(sk(player));
  say(player, "ออกจากคิวแล้ว ถ้าต้องการลงทะเบียนอีก ให้เริ่มทำแบบทดสอบใหม่");
  pushQueue();
});

Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== String(cfg.command || "sorting").toLowerCase()) return;
  online.add(player);
  openRegistration(player);
});

Events.on("playerConnect", (p) => {
  online.add(p);
  adoptLive(p);   // v0.3.36 ตัวเก่าที่ค้างในคิว/พิธี = เปลี่ยนเป็นตัวใหม่
  confSent.delete(p);
  const r = records[accKey(p)];
  if (r) { r.lastSeen = Date.now(); saveRecords(); }
  houseSyncOnJoin(p);   // v0.3.28 บ้านในเกมให้ตรงกับผลคัดสรร (อ่านงานค้างก่อน outfitOnJoin ลบ)
  if (trySnap.has(accKey(p))) whenCharReady(p, () => tryRestore(p));   // v0.3.33 หลุด/restart ระหว่างลองชุด = คืนชุดเดิม
  outfitStarterOnJoin(p);   // v0.3.32 ชุดเริ่มต้น (ยังไม่มีบ้าน ครั้งแรก)
  if (!houses()) outfitOnJoin(p);   // v0.3.22 ล้างบ้านตอนออฟไลน์ → เปลี่ยนชุดตอนเข้าเกม · v0.3.35 มี hmp-houses = ทำหลังล้างบ้านในเกม (houseSyncOnJoin)
});
Events.on("playerDisconnect", (p) => {
  previewOrig.delete(accKey(p));
  groupDrop(sk(p));   // v0.3.35 ออกจากกลุ่ม / คำเชิญ
  online.delete(p);
  { const all = livePlayers(); if (all) for (const x of [...online]) if (same(x, p) && !inGame(all, x)) online.delete(x); }   // v0.3.36 ตัวเก่าที่ค้างอยู่ของคนเดียวกัน
  confSent.delete(p);
  const s = sessions.get(sk(p));
  sessions.delete(sk(p));
  const qi = qIndex(p);
  if (qi >= 0) queue.splice(qi, 1);
  const inCeremony = isCer(p);
  // หลุดระหว่างรอคิว/ถึงคิว: เก็บคะแนนไว้ตามเวลาผ่อนผัน · หลุดระหว่างทำแบบทดสอบ: เริ่มใหม่ตั้งแต่ข้อแรก
  if (s && s.result && (qi >= 0 || (inCeremony && !ceremony.announced))) {
    const { house, tied, rule, top, ...keep } = s.result;   // groupHouse อยู่ใน keep (v0.3.35 กลุ่มยังไปบ้านเดิม)
    waiting.set(accKey(p), { result: keep, until: Date.now() + (Number(cfg.rejoinGraceSec) || 120) * 1000 });
  }
  if (inCeremony) clearCeremony();
  if (tunerOf(p)) tuneEnd(tunerOf(p), false);
  pushQueue();
  pump();
});

// ---------------------------------------------------------------------
// คำสั่ง console: pkdorm status | reload | open on/off | reset <ID>
// ---------------------------------------------------------------------
Events.on("consoleCommand", (cmd, args) => {
  if (String(cmd).toLowerCase() !== "pkdorm") return;
  const a = Array.isArray(args) ? args : String(args || "").split(/\s+/).filter(Boolean);
  const sub = String(a[0] || "").toLowerCase();
  if (sub === "status") {
    const c = activeCounts();
    console.log(`[${RES}] เวลาในเกมตอนนี้ ${fmtMin(gameMinutes())} (${isOpen(gameMinutes()) ? "เปิดรับ" : "ปิดรับ"})`);
    console.log(`[${RES}] v${VERSION} เปิดรับ ${cfg.openFrom}-${cfg.openTo}${cfg.forceOpen ? " (forceOpen)" : ""} · กำลังทำ/รอ ${sessions.size} · คิว ${queue.length}${ceremony ? " + ขึ้นพิธี 1" : ""} · คัดสรรแล้ว ${Object.keys(records).length}`);
    console.log(`[${RES}] สมาชิกที่ยังเล่นอยู่: ${HOUSES.map((h) => `${h} ${c[h]}`).join(" · ")}`);
    return;
  }
  if (sub === "reload") { loadConfig(); loadBank(); if (!tuning.size) chairShow(); console.log(`[${RES}] โหลด config และคลังคำถามใหม่แล้ว`); refreshSoon(); return; }
  if (sub === "open") { cfg.forceOpen = String(a[1] || "").toLowerCase() === "on"; saveConfig(); console.log(`[${RES}] forceOpen = ${cfg.forceOpen}`); refreshSoon(); return; }
  if (sub === "reset") {
    // ล้างผลคัดสรรของผู้เล่นที่ออนไลน์ เพื่อทดสอบซ้ำ
    const t = [...online].find((x) => sidOf(x) === String(a[1]));
    if (!t) { console.log(`[${RES}] ไม่พบผู้เล่น ID ${a[1] || ""} (ต้องออนไลน์ ดู ID ได้จาก pkdorm players)`); return; }
    console.log(resetRecord(accKey(t)) ? `[${RES}] ล้างผลคัดสรรของ [${sidOf(t)}] ${nameOf(t)} แล้ว` : `[${RES}] [${sidOf(t)}] ${nameOf(t)} ยังไม่มีผลคัดสรร`);
    refreshSoon();
    return;
  }
  if (sub === "players") {
    for (const x of online) console.log(`[${RES}] [${sidOf(x)}] ${nameOf(x)}: ${currentHouse(x) || "ยังไม่มีบ้าน"}`);
    return;
  }
  console.log(`[${RES}] v${VERSION}: pkdorm status | pkdorm players | pkdorm reload | pkdorm open on|off | pkdorm reset <ID> · ตั้งจุดและดูผลได้ในเมนู ADMIN > คัดสรรบ้าน`);
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, confTimer = null, tagTimer = null, ghostTimer = null;
function startUp() {
  if (started) return;
  started = true;
  loadConfig();
  const ok = loadBank();
  voice.load();
  chairShow();
  // v0.3.0 คนที่ออนไลน์อยู่ตอนเปิด resource (เช่นหลัง restart) ให้นับว่าออนไลน์เลย ไม่ต้องรอเข้าเกมใหม่
  try { for (const p of PlayerManager.getAll()) online.add(p); } catch { /* ไม่มีรายชื่อ */ }
  // v0.3.33 restart ระหว่างมีคนลองชุดอยู่: คืนชุดเดิมให้ (เครื่องผู้เล่นออกจากโหมดลองชุดเองตอน resource หยุด)
  setTimeout(() => { for (const p of online) if (trySnap.has(accKey(p))) whenCharReady(p, () => tryRestore(p)); }, 3000);
  confTimer = setInterval(() => { try { syncConf(); } catch (e) { console.warn(`[${RES}] conf: ${e && e.message}`); } }, 1000);
  tagTimer = setInterval(() => { try { syncTags(); } catch (e) { console.warn(`[${RES}] tags: ${e && e.message}`); } }, 50);   // v0.3.35 เดิม 100 (0.3.22 เดิม 200)
  if (!registerWithHost()) { let k = 0; const t = setInterval(() => { if (registerWithHost() || ++k > 30) clearInterval(t); }, 2000); }
  ghostTimer = setInterval(() => { try { sweepGhosts(); } catch (e) { console.warn(`[${RES}] ghosts: ${e && e.message}`); } }, 3000);   // v0.3.36
  console.log(`[${RES}] v${VERSION} ready: คำถาม ${ok ? BANK.categories.reduce((n, c) => n + c.questions.length, 0) : 0} ข้อ ${BANK.categories.length} หมวด · เปิดรับ ${cfg.openFrom}-${cfg.openTo} ในเกม · เวลาในเกมตอนนี้ ${fmtMin(gameMinutes())} · กด F ที่จุดลงทะเบียน หรือพิมพ์ /${cfg.command} (data: ${DATA_DIR})`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (started && name === HOST) { hostApi = null; setTimeout(registerWithHost, 500); }   // sixski-admin เปิดใหม่ ต้องลงทะเบียนหน้าใหม่
  if (name === "Portkey_Clothes") setTimeout(() => { modAt = 0; refreshModSlots(); }, 2000);   // v0.4.1 รายชื่อชุดจากม็อด
});
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  clearCeremony(); clearInterval(sndTimer); clearTimeout(sndFirst);
  for (const p of [...tuning.keys()]) tuneEnd(p, false);
  chair3d.hide(); hat3d.hide();
  if (confTimer) { clearInterval(confTimer); confTimer = null; }
  if (tagTimer) { clearInterval(tagTimer); tagTimer = null; }
  if (ghostTimer) { clearInterval(ghostTimer); ghostTimer = null; }
  for (const p of online) { send(p, "dorm:tags", { list: [] }); try { p.emit("dorm:conf", JSON.stringify({ show: false, point: null })); } catch { /* ออกไปแล้ว */ } }
  confSent.clear();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  flush();
  started = false;
});

// ให้ชุดทดสอบเรียกใช้ตรรกะได้ (ในเกมไม่มีผล)
if (typeof module === "object" && module && module.exports) {
  module.exports = { api, _slotOf: (id) => slotOf(id), testingList, cancelTest, publishHouse, sweepGhosts, adoptLive, _ceremony: () => ceremony, _sessions: () => sessions, fillOnJoin, _groups: () => groups, groupCreate, groupInvite, inviteAnswer, groupSign, groupLeave, groupDrop, groupVote, leaveQueue, outfitStarterOnJoin, _starter: () => starterGiven, _queue: () => queue, outfitOnSorted, outfitAfterHouse, rewearSchool, outfitOnReset, outfitOnJoin, resetRecord, _trySnapOf: trySnapOf, _tryRestore: tryRestore, _wear: wear, _outfits: () => outfits, _records: () => records, _online: () => online, _pending: () => outfitPending, _gameGear: () => gameGear(), _houseSyncNow: houseSyncNow, confFor, syncTags, teleportTo, HOUSES, TRAITS, buildQuiz, emptyTally, applyAnswer, decideHouse, topTraits, isOpen, toMin, gameMinutes, hatSpeech, loadBank, loadConfig, ADMIN, pageState, distToPoint, startTurn, tryRite, sample, _voice: () => voice, _rite: () => rite, _tuning: () => tuning, _cfg: () => cfg, _bank: () => BANK };
}
