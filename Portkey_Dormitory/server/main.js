// =====================================================================
// Portkey_Dormitory (ฝั่งเซิร์ฟเวอร์)  v0.1.0
// 🎩 คัดสรรบ้าน (ตัวทดสอบ คนเดียว ยังไม่มีกลุ่ม และยังไม่มีขอตามเพื่อน)
// ลำดับ: ลงทะเบียน > แบบทดสอบ 10 ข้อ > รอคิว > หมวกประกาศบ้าน
// - เริ่มด้วยคำสั่งแชต /sorting (ยังไม่มีพิกัดโต๊ะลงทะเบียน)
// - เซิร์ฟเป็นคนสุ่มคำถาม เก็บคำตอบ และคิดคะแนน ผู้เล่นส่งมาแค่ "เลือกตัวเลือกที่เท่าไหร่"
// - ทำงานได้ด้วยตัวเอง ไม่เรียกและไม่พึ่ง resource อื่น
// - ผลคัดสรรเก็บใน data\\Portkey_Dormitory\\sortings.json · resource อื่นถามบ้านได้ทาง Exports.get("Portkey_Dormitory", "api")
// - เวลาในเกมคิดเองจากเวลาไทย ตามสเปก: 1 วันในเกม = 2 ชั่วโมงจริง และ 06:00 เวลาไทย = 06:00 ในเกม
// - ค่าทั้งหมดอยู่ใน data\Portkey_Dormitory\config.json แก้แล้วพิมพ์ pkdorm reload
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Dormitory";
const VERSION = "0.1.0";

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
  turnTimeoutSec: 60,            // ถึงคิวแล้วไม่กด "พร้อมแล้ว" ภายในกี่วินาที ไปต่อท้ายคิว
  hatSpeechSec: 7,               // หมวกพูดกี่วินาทีก่อนประกาศบ้าน
  announceSec: 8,                // ข้อความประกาศบ้านค้างกลางจอกี่วินาที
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

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}

let cfg = { ...DEFAULTS, hatLines: { ...DEFAULTS.hatLines } };
function loadConfig() {
  let saved = null;
  try { if (fs.existsSync(CONFIG_FILE)) saved = readJson(CONFIG_FILE, null); } catch { saved = null; }
  const s = saved && typeof saved === "object" ? saved : {};
  cfg = { ...DEFAULTS, ...s, hatLines: { ...DEFAULTS.hatLines, ...(s.hatLines || {}) } };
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
function nameOf(p) {
  try { return String(p.nickname || p.name || p.id || "?"); } catch { return "?"; }
}
function send(p, event, payload) { try { p.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "🎩 คัดสรรบ้าน", color: 0xe0b04fff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
const parse = (raw) => { if (typeof raw !== "string") return raw || {}; try { return JSON.parse(raw) || {}; } catch { return {}; } };

/** มีบ้านแล้วหรือยัง: ดูจากผลคัดสรรของ resource นี้เท่านั้น */
function currentHouse(p) {
  const r = records[accKey(p)];
  return r && HOUSES.includes(r.house) ? r.house : "";
}

// ---------------------------------------------------------------------
// เวลาในเกม: คิดเองจากเวลาไทย (UTC+7) ไม่ถาม resource อื่น
// ---------------------------------------------------------------------
const toMin = (hhmm) => { const m = /^(\d{1,2})[:.](\d{2})$/.exec(String(hhmm || "").trim()); return m ? (Number(m[1]) % 24) * 60 + Number(m[2]) : null; };
const fmtMin = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(Math.floor(min % 60)).padStart(2, "0")}`;
/** นาทีในเกม (0-1439) ณ เวลาจริง now */
function gameMinutes(now = Date.now()) {
  const perDay = Math.max(1, Number(cfg.realMinutesPerGameDay) || 120);
  const aReal = toMin(cfg.anchorRealThai), aGame = toMin(cfg.anchorGame);
  const thaiMin = ((now / 60000 + 7 * 60) % 1440 + 1440) % 1440;                    // นาทีของวันตามเวลาไทย
  const sinceAnchor = ((thaiMin - (aReal === null ? 360 : aReal)) % 1440 + 1440) % 1440;
  return Math.floor(((aGame === null ? 360 : aGame) + sinceAnchor * (1440 / perDay)) % 1440);
}
function isOpen(min) {
  if (cfg.forceOpen) return true;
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
// สถานะของผู้เล่น
// ---------------------------------------------------------------------
const online = new Set();                 // ผู้เล่นที่ออนไลน์
const sessions = new Map();               // player -> { phase, quiz, idx, tally, answers, result }
const queue = [];                         // ผู้เล่นที่ตอบครบแล้ว รอขึ้นพิธี
const waiting = new Map();                // accountKey -> { result, until } (หลุดระหว่างรอคิว)
let ceremony = null;                      // { player, stage: "turn"|"speech", timer }

function questionPayload(s) {
  const item = s.quiz[s.idx];
  const cat = BANK.categories[item.ci];
  const q = cat.questions[item.qi];
  return { no: s.idx + 1, total: s.quiz.length, category: cat.name, q: q.q, options: item.order.map((oi) => q.options[oi].t) };
}

function openRegistration(p) {
  if (!BANK.categories.length) { say(p, "ระบบคัดสรรยังไม่พร้อม แจ้งแอดมินให้ตรวจ console"); return; }
  const have = currentHouse(p);
  if (have) { say(p, `คุณอยู่บ้าน${HOUSE_TH[have]}แล้ว ลงทะเบียนคัดสรรซ้ำไม่ได้`); return; }
  const s = sessions.get(p);
  if (s && s.phase === "quiz") { send(p, "dorm:question", questionPayload(s)); return; }
  if (s && (s.phase === "queue" || s.phase === "turn" || s.phase === "speech")) { say(p, "คุณตอบแบบทดสอบครบแล้ว รอคิวพิธีสวมหมวกอยู่"); pushQueue(); return; }
  // หลุดระหว่างรอคิว แล้วกลับมาทันเวลา: ต่อท้ายคิว ไม่ต้องทำแบบทดสอบใหม่
  const w = waiting.get(accKey(p));
  if (w) {
    waiting.delete(accKey(p));
    if (w.until >= Date.now()) { sessions.set(p, { phase: "queue", result: w.result }); queue.push(p); say(p, "กลับมาทันเวลา คุณไปต่อท้ายคิวพิธีสวมหมวก"); pushQueue(); pump(); return; }
    say(p, "กลับมาไม่ทันเวลา ต้องทำแบบทดสอบใหม่");
  }
  const min = gameMinutes();
  const open = isOpen(min);
  sessions.set(p, { phase: open ? "register" : "closed" });
  send(p, "dorm:register", { open, name: nameOf(p), now: fmtMin(min), from: cfg.openFrom, to: cfg.openTo, total: BANK.categories.length });
}

function startQuiz(p) {
  const s = sessions.get(p);
  if (!s || s.phase !== "register") return;      // ต้องผ่านหน้าลงทะเบียนตอนเปิดรับเท่านั้น
  if (currentHouse(p)) return;
  const fresh = { phase: "quiz", quiz: buildQuiz(), idx: 0, tally: emptyTally(), answers: [] };
  sessions.set(p, fresh);
  console.log(`[${RES}] ${nameOf(p)} ลงทะเบียนและเริ่มทำแบบทดสอบ`);
  send(p, "dorm:question", questionPayload(fresh));
}

function answer(p, d) {
  const s = sessions.get(p);
  if (!s || s.phase !== "quiz") return;
  if (Number(d.no) !== s.idx + 1) { send(p, "dorm:question", questionPayload(s)); return; }   // กันกดซ้ำ/ข้อไม่ตรง
  const pick = Math.floor(Number(d.pick));
  const item = s.quiz[s.idx];
  if (!(pick >= 0 && pick < item.order.length)) return;
  const oi = item.order[pick];
  const q = BANK.categories[item.ci].questions[item.qi];
  applyAnswer(s.tally, q.options[oi].traits);
  s.answers.push({ category: item.ci, question: item.qi, option: oi });
  s.idx += 1;
  if (s.idx < s.quiz.length) { send(p, "dorm:question", questionPayload(s)); return; }
  // ตอบครบ: เก็บคะแนนไว้ รอคิว (ตัดสินบ้านตอนขึ้นพิธี เพื่อใช้จำนวนสมาชิกล่าสุด)
  sessions.set(p, { phase: "queue", result: { scores: s.tally.scores, traits: s.tally.traits, answers: s.answers } });
  queue.push(p);
  console.log(`[${RES}] ${nameOf(p)} ตอบครบแล้ว เข้าคิวลำดับ ${queue.length + (ceremony ? 1 : 0)}`);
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
function clearCeremony() { if (ceremony && ceremony.timer) clearTimeout(ceremony.timer); ceremony = null; }

function pump() {
  if (ceremony || !queue.length) return;
  const p = queue.shift();
  const s = sessions.get(p);
  if (!s || !online.has(p)) { pump(); return; }
  s.phase = "turn";
  ceremony = { player: p, stage: "turn", timer: null };
  send(p, "dorm:turn", { timeoutSec: Number(cfg.turnTimeoutSec) || 60 });
  ceremony.timer = setTimeout(() => {
    // ไม่กดพร้อมทันเวลา: ไปต่อท้ายคิว
    if (!ceremony || ceremony.player !== p || ceremony.stage !== "turn") return;
    clearCeremony();
    if (online.has(p) && sessions.get(p)) { sessions.get(p).phase = "queue"; queue.push(p); say(p, "คุณไม่ได้กดพร้อมทันเวลา จึงไปต่อท้ายคิว"); }
    pushQueue(); pump();
  }, (Number(cfg.turnTimeoutSec) || 60) * 1000);
  pushQueue();
}

function ready(p) {
  if (!ceremony || ceremony.player !== p || ceremony.stage !== "turn") return;
  const s = sessions.get(p);
  if (!s || !s.result) return;
  clearTimeout(ceremony.timer);
  const r = s.result;
  const decided = decideHouse(r.scores, activeCounts());
  r.house = decided.house; r.tied = decided.tied; r.rule = decided.rule; r.top = topTraits(r.traits);
  s.phase = "speech";
  ceremony.stage = "speech";
  const speech = hatSpeech(r);
  const who = nameOf(p);
  for (const q of online) send(q, "dorm:hat", { name: who, speech, mine: q === p });
  ceremony.timer = setTimeout(() => announce(p), (Number(cfg.hatSpeechSec) || 7) * 1000);
}

function announce(p) {
  if (!ceremony || ceremony.player !== p) return;
  const s = sessions.get(p);
  clearCeremony();
  if (!s || !s.result || !s.result.house) { pushQueue(); pump(); return; }
  const r = s.result;
  const who = nameOf(p);
  const now = Date.now();
  records[accKey(p)] = { name: who, house: r.house, scores: r.scores, traits: r.traits, top: r.top, tied: r.tied, rule: r.rule, answers: r.answers, at: now, lastSeen: now };
  saveRecords();
  for (const [name, fn] of sortedListeners) { try { fn(p, r.house); } catch (e) { console.warn(`[${RES}] onSorted ${name} failed: ${e && e.message}`); } }
  console.log(`[${RES}] 🎩 ${who} -> ${r.house} (${HOUSES.map((h) => `${h[0]}${r.scores[h]}`).join(" ")}, rule=${r.rule})`);
  const text = String(cfg.hatLines.announce).replace("{house}", HOUSE_TH[r.house]);
  for (const q of online) send(q, "dorm:announce", { name: who, house: r.house, houseTh: HOUSE_TH[r.house], text, holdSec: Number(cfg.announceSec) || 8, mine: q === p });
  sessions.delete(p);
  pushQueue();
  pump();
}

// ---------------------------------------------------------------------
// API ให้ resource อื่นถามผล (ไม่บังคับใช้): Exports.get("Portkey_Dormitory", "api")
// ---------------------------------------------------------------------
const sortedListeners = new Map();        // ชื่อ -> fn(player, house) ("" = ล้างผล)
const api = {
  version: VERSION,
  houses: HOUSES.slice(),
  /** บ้านจากการคัดสรร: "Gryffindor" | "Slytherin" | "Ravenclaw" | "Hufflepuff" | "" (ยังไม่มีบ้าน) */
  houseOf(player) { try { return currentHouse(player); } catch { return ""; } },
  label(house) { return HOUSE_TH[house] || "ยังไม่มีบ้าน"; },
  /** วันเวลาที่ได้บ้าน (ms) หรือ 0 */
  sortedAt(player) { try { const r = records[accKey(player)]; return r ? Number(r.at) || 0 : 0; } catch { return 0; } },
  onSorted(name, fn) { if (name && typeof fn === "function") sortedListeners.set(String(name), fn); },
  offSorted(name) { sortedListeners.delete(String(name)); },
};
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] register api failed: ${e && e.message}`); }

// ---------------------------------------------------------------------
// รับจากเครื่องผู้เล่น
// ---------------------------------------------------------------------
Events.onClient("dorm:open", (p) => { online.add(p); openRegistration(p); });
Events.onClient("dorm:start", (p) => startQuiz(p));
Events.onClient("dorm:answer", (p, raw) => answer(p, parse(raw)));
Events.onClient("dorm:ready", (p) => ready(p));
Events.onClient("dorm:cancel", (p) => {
  const s = sessions.get(p);
  if (s && (s.phase === "register" || s.phase === "closed")) sessions.delete(p);
});

// คำสั่งแชต /sorting: เปิดโต๊ะลงทะเบียน
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== String(cfg.command || "sorting").toLowerCase()) return;
  online.add(player);
  openRegistration(player);
});

Events.on("playerConnect", (p) => {
  online.add(p);
  const r = records[accKey(p)];
  if (r) { r.lastSeen = Date.now(); saveRecords(); }
});
Events.on("playerDisconnect", (p) => {
  online.delete(p);
  const s = sessions.get(p);
  sessions.delete(p);
  const qi = queue.indexOf(p);
  if (qi >= 0) queue.splice(qi, 1);
  const inCeremony = ceremony && ceremony.player === p;
  // หลุดระหว่างรอคิว/ถึงคิว: เก็บคะแนนไว้ตามเวลาผ่อนผัน · หลุดระหว่างทำแบบทดสอบ: เริ่มใหม่ตั้งแต่ข้อแรก
  if (s && s.result && (qi >= 0 || inCeremony)) {
    const { house, tied, rule, top, ...keep } = s.result;
    waiting.set(accKey(p), { result: keep, until: Date.now() + (Number(cfg.rejoinGraceSec) || 120) * 1000 });
  }
  if (inCeremony) clearCeremony();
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
  if (sub === "reload") { loadConfig(); loadBank(); console.log(`[${RES}] โหลด config และคลังคำถามใหม่แล้ว`); return; }
  if (sub === "open") { cfg.forceOpen = String(a[1] || "").toLowerCase() === "on"; try { writeJson(CONFIG_FILE, cfg); } catch { /* ไม่เป็นไร */ } console.log(`[${RES}] forceOpen = ${cfg.forceOpen}`); return; }
  if (sub === "reset") {
    // ล้างผลคัดสรรของผู้เล่นที่ออนไลน์ เพื่อทดสอบซ้ำ
    const t = [...online].find((x) => String(x.id) === String(a[1]));
    if (!t) { console.log(`[${RES}] ไม่พบผู้เล่น ID ${a[1] || ""} (ต้องออนไลน์ ดู ID ได้จาก pkdorm players)`); return; }
    delete records[accKey(t)];
    waiting.delete(accKey(t));
    saveRecords();
    for (const [name, fn] of sortedListeners) { try { fn(t, ""); } catch (e) { console.warn(`[${RES}] onSorted ${name} failed: ${e && e.message}`); } }
    console.log(`[${RES}] ล้างผลคัดสรรของ [${t.id}] ${nameOf(t)} แล้ว`);
    return;
  }
  if (sub === "players") {
    for (const x of online) console.log(`[${RES}] [${x.id}] ${nameOf(x)}: ${currentHouse(x) || "ยังไม่มีบ้าน"}`);
    return;
  }
  console.log(`[${RES}] v${VERSION}: pkdorm status | pkdorm players | pkdorm reload | pkdorm open on|off | pkdorm reset <ID>`);
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false;
function startUp() {
  if (started) return;
  started = true;
  loadConfig();
  const ok = loadBank();
  console.log(`[${RES}] v${VERSION} ready: คำถาม ${ok ? BANK.categories.reduce((n, c) => n + c.questions.length, 0) : 0} ข้อ ${BANK.categories.length} หมวด · เปิดรับ ${cfg.openFrom}-${cfg.openTo} ในเกม · เวลาในเกมตอนนี้ ${fmtMin(gameMinutes())} · พิมพ์ /${cfg.command} เพื่อลงทะเบียน (data: ${DATA_DIR})`);
}
Events.on("resourceStart", (name) => { if (name === RES) startUp(); });
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  clearCeremony();
  flush();
  started = false;
});

// ให้ชุดทดสอบเรียกใช้ตรรกะได้ (ในเกมไม่มีผล)
if (typeof module === "object" && module && module.exports) {
  module.exports = { HOUSES, TRAITS, buildQuiz, emptyTally, applyAnswer, decideHouse, topTraits, isOpen, toMin, gameMinutes, hatSpeech, loadBank, loadConfig, api, _cfg: () => cfg, _bank: () => BANK };
}
