// =====================================================================
// sixski-dungeon (ฝั่งเซิร์ฟเวอร์)  v1.5.0 — ⚔️ ดันเจียน + เลเวล
// ⚔️ ดันเจียน: เขต (กลาง + รัศมี) · จุดเกิดมอน (NPC.create ของ ArcaneMP) · บอส (เกิดตามเวลา) · ทางเข้ากด F วาร์ป
//    มอนเกิดเฉพาะตอนมีผู้เล่นใกล้ · ไม่มีใครนานเกินกำหนด = เก็บมอนทิ้ง (เซิร์ฟไม่หน่วง)
// 🏆 รางวัล: รางวัลปกติของเกม + EXP ของเรา (แบ่งตามดาเมจ) + ของดรอปเข้ากระเป๋า F5 (สุ่มคนได้ตามดาเมจ)
// 📈 เลเวล: ตาราง EXP ต่อเลเวลตั้งเองได้ · เลเวลเพิ่มเลือดสูงสุด / ดาเมจ · เลเวลขั้นต่ำเข้าดันเจียน
// ข้อมูล: data\sixski-dungeon\ (dungeons.json, levels.json, settings.json, places.json)
// ทุกคำสั่งของเกมอยู่ใน try: ถ้า ArcaneMP เวอร์ชันนี้ไม่มีคำสั่งไหน จะเขียน log แทนการพัง
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "sixski-dungeon";
const VERSION = "1.15.0";

// ---------------------------------------------------------------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+ หน้า "ป้าย F"): ปุ่ม ชื่อป้าย ความสูง ระยะ มาจากตัวกลาง
// ครั้งแรกที่ลงทะเบียน ตัวกลางจำค่าเดิมของระบบนี้ไว้ · ไม่มี sixski-hud = ใช้ค่าเดิมและป้ายเดิม
// ---------------------------------------------------------------------
const FP_DEF = {
  "sixski-dungeon.enter": () => ({ name: "ทางเข้าดันเจียน", key: "f", text: "{ชื่อ}", zCm: 90, rangeM: num(settings.enterRangeM, 1, 20, 2.5) }),
};
const fpLive = {};   // id -> ค่าจากตัวกลาง
const fpOf = (id) => fpLive[id] || FP_DEF[id]();
function fpChanged() { pushEntrances(); }
const enterM = () => fpOf("sixski-dungeon.enter").rangeM;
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
// v1.6.0 ส่งสัญญาณภารกิจให้สมุดเวทมนตร์ (Portkey_Book) · ไม่มีสมุด = ไม่ทำอะไร
function questEvent(p, type, data) { try { const b = Exports.get("Portkey_Book", "api"); if (b && typeof b.event === "function") b.event(p, type, data); } catch { /* ไม่มีสมุด */ } }

// v1.5.1 กันโกง: คำสั่งจากเครื่องผู้เล่น (pkdun:*) ผ่านด่านนี้ก่อน · จำกัดความถี่ต่อคำสั่ง
// เกิน / ส่งค่าแปลก = แจ้งระบบเฝ้าระวังของ sixski-admin (1.10.0+) · ไม่มี = เขียน console
const guardApi = () => { try { const g = Exports.get("sixski-admin", "api"); return g && typeof g.report === "function" ? g : null; } catch { return null; } };
function watch(player, what, pts, detail) {
  const g = guardApi();
  try { if (g) return g.report(player, what, { res: RES, pts, detail }); } catch (e) { console.error(`[${RES}] watch report failed: ${e && e.message}`); }
  console.error(`[${RES}] WATCH ${(() => { try { return player.nickname; } catch { return "?"; } })()}: ${what}${detail ? ` (${detail})` : ""}`);
}
const RATE = { "pkdun:pick": [40, 5000], "pkdun:enter": [10, 10000] };
const rateSeen = new Map();
function rateOk(player, name) {
  const [max, ms] = RATE[name] || [60, 5000];
  const g = guardApi();
  try { if (g && typeof g.rate === "function") return g.rate(player, name, max, ms, { res: RES }); } catch (e) { console.error(`[${RES}] rate failed: ${e && e.message}`); }
  const k = `${player && player.id}|${name}`, t = Date.now(), a = (rateSeen.get(k) || []).filter((x) => x > t - ms); a.push(t); rateSeen.set(k, a);
  if (a.length === max + 1) watch(player, `ส่ง "${name}" ถี่ผิดปกติ`, 1);
  return a.length <= max;
}
function onClient(name, fn) {
  Events.onClient(name, (player, ...rest) => {
    try { if (!rateOk(player, name)) return; } catch (e) { console.error(`[${RES}] guard ${name} failed: ${e && e.message}`); }
    return fn(player, ...rest);
  });
}
const HOST = "sixski-admin";
const BAG = "Portkey_Bag";
const PAGE_ID = "dungeon";
const MONEY = "__money";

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
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; } }
function writeJson(file, v) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file); }
const FILES = { dungeons: path.join(DATA_DIR, "dungeons.json"), levels: path.join(DATA_DIR, "levels.json"), settings: path.join(DATA_DIR, "settings.json"), places: path.join(DATA_DIR, "places.json") };
const defTable = (n) => Array.from({ length: n - 1 }, (_, i) => 500 + i * 100);
// v1.7.0 ตารางเลือด / มานา: เก็บเฉพาะเลเวลที่ใส่เอง (1–1000) · เลเวลระหว่างกลางคิดไล่ระดับ
const STAT_MAX = 1000;
function cleanStatTable(t) {
  const out = { hp: {}, mp: {} };
  for (const k of ["hp", "mp"]) {
    const src = t && t[k] && typeof t[k] === "object" ? t[k] : {};
    for (const [l, v] of Object.entries(src)) {
      const lvN = Math.round(Number(l)), n = Math.round(Number(v));
      if (lvN >= 1 && lvN <= 999 && n >= 1 && n <= STAT_MAX) out[k][lvN] = n;
    }
  }
  return out;
}
// ค่าของเลเวล l จากตาราง: ตรงกับที่ใส่ = ค่านั้น · ระหว่างสองค่า = ไล่ระดับ · ต่ำ/สูงกว่าทุกค่า = ใช้ค่าที่ใกล้สุด · ตารางว่าง = null
function statAt(kind, l) {
  const t = settings.statTable && settings.statTable[kind]; if (!t) return null;
  const keys = Object.keys(t).map(Number).filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  if (!keys.length) return null;
  if (t[l] != null) return t[l];
  if (l <= keys[0]) return t[keys[0]];
  if (l >= keys[keys.length - 1]) return t[keys[keys.length - 1]];
  let a = keys[0], b = keys[keys.length - 1];
  for (const k of keys) { if (k < l) a = k; if (k > l) { b = k; break; } }
  return Math.round(t[a] + (t[b] - t[a]) * (l - a) / (b - a));
}
const DEFAULT_SETTINGS = {
  maxMobs: 60,            // มอนสูงสุดทั้งเซิร์ฟ (ทุกดันเจียนรวมกัน)
  spawnRangeM: 60,        // ผู้เล่นอยู่ห่างขอบดันเจียนไม่เกินนี้ = เริ่มเสกมอน
  idleDespawnSec: 120,    // ไม่มีผู้เล่นใกล้นานเท่านี้ = เก็บมอนทิ้ง
  minSharePct: 5,         // ตีไม่ถึง % นี้ของดาเมจทั้งหมด = ไม่ได้รางวัลของเรา
  expMult: 1,             // ตัวคูณ EXP ทั้งเซิร์ฟ (อีเวนต์)
  maxLevel: 50,
  expTable: defTable(50), // expTable[n-1] = EXP เต็มหลอดของ Lv n
  hpOn: true, hpPerLevel: 5,
  // v1.7.0 ตารางเลือด / มานาตามเลเวล (ตั้งเอง) · { hp: { "1": 100, "20": 300 }, mp: {...} } · ว่าง = ใช้แบบเดิม (เลือดเกม + hpPerLevel · มานาค่ากลางของ sixski-hud)
  statTable: { hp: {}, mp: {} },
  dmgOn: true, dmgPerLevelPct: 1, dmgCapPct: 50,
  bar: { on: true, widthPct: 50, bottomPx: 8, text: true },
  enterRangeM: 2.5,
  // 🎁 ของดรอปบนพื้น (v1.1.0)
  groundOn: true,         // false = ของเข้ากระเป๋าทันทีแบบ v1.0.0
  groundSec: 60,          // ไม่มีใครเก็บภายในเวลานี้ = หายทันที
  ownerSec: 15,           // ช่วงแรก เจ้าของเก็บได้คนเดียว (0 = ใครก็เก็บได้ตั้งแต่แรก)
  pickRangeM: 2,          // ระยะกด F เก็บ
  pickSound: true,        // เสียงเก็บ (ได้ยินแค่คนเก็บ)
  beam: "game",           // ลำแสง: "game" = ลำแสงของดรอปในเกม · "fx" = เอฟเฟกต์ที่ใส่ path เอง · "none" = ไม่มี
  beamFx: "",
  dropZCm: 0,             // ปรับความสูงของบนพื้น (ซม.) ถ้าลอย / จม
  autoLoot: true,         // v1.5.0 จุดเกิดที่ยังไม่ตั้งของดรอป = ใช้ของดรอปเริ่มต้นตามชนิดมอน (LOOT_DEFAULTS)
  gameDropOff: true,      // ปิดของดรอปจากเกมของมอนดันเจียน (gameReward: false)
  dropModels: {},         // itemId -> { path, scale } · ไม่ตั้ง = ถุง / กองเหรียญ
  // v1.10.0 🎯 มอนเลือกเป้าเอง: ไม่ตีกันเอง · ตีผู้เล่นใกล้สุดในระยะ · หนีพ้นระยะ = กลับจุดเกิด
  aggroOn: true,
  aggroM: 15,             // ผู้เล่นเข้าใกล้มอนไม่เกินนี้ = มอนเข้าตี
  leashM: 50,             // ผู้เล่นห่างจุดเกิดของมอนเกินนี้ = มอนเลิกตามแล้วกลับ
  bossAggroM: 25,
  bossLeashM: 80,
  healOnReturn: true,     // กลับถึงจุดเกิด = เลือดเต็ม
  mobTeam: "Goblin",      // ทีมของเกมที่มอนดันเจียนทุกตัวอยู่ด้วยกัน (ไม่ตีกันเอง) · ว่าง = ไม่ตั้ง
  // v1.10.0 ❤️ หลอดเลือดบนหัวมอน
  mobHp: { on: true, bossOnly: false, numbers: true, rangeM: 30, zCm: 0 },
};
const settings = { ...DEFAULT_SETTINGS, ...readJson(FILES.settings, {}) };
settings.statTable = cleanStatTable(settings.statTable);
settings.bar = { ...DEFAULT_SETTINGS.bar, ...(settings.bar || {}) };
settings.mobHp = { ...DEFAULT_SETTINGS.mobHp, ...(settings.mobHp || {}) };
if (!Array.isArray(settings.expTable) || !settings.expTable.length) settings.expTable = defTable(settings.maxLevel || 50);
const dun = readJson(FILES.dungeons, {});
if (!Array.isArray(dun.list)) dun.list = [];
const lv = readJson(FILES.levels, {});
if (!lv.byAcc || typeof lv.byAcc !== "object") lv.byAcc = {};
const gp = readJson(FILES.places, {}); // v1.3.0 พิกัดจริงของดันเจียนเกม + จุดที่จดเอง
if (!gp.real || typeof gp.real !== "object") gp.real = {};
if (!Array.isArray(gp.list)) gp.list = [];
if (typeof gp.swap !== "boolean") gp.swap = false;
const timers = {};
const dataOf = (n) => (n === "dungeons" ? dun : n === "levels" ? lv : n === "places" ? gp : settings);
function save(name) {
  if (timers[name]) return;
  timers[name] = setTimeout(() => { timers[name] = null; try { writeJson(FILES[name], dataOf(name)); } catch (e) { console.error(`[${RES}] save ${name}: ${e.message}`); } }, 1000);
}
function saveAllNow() { for (const n of Object.keys(FILES)) { if (timers[n]) { clearTimeout(timers[n]); timers[n] = null; } try { writeJson(FILES[n], dataOf(n)); } catch { /* ไม่เป็นไร */ } } }

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
let hostApi = null, bagApi = null;
function host() { if (!hostApi) { try { hostApi = Exports.get(HOST, "api"); } catch { hostApi = null; } } return hostApi && typeof hostApi.registerPage === "function" ? hostApi : null; }
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = host(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = host(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
let partyApiRef = null;
// v1.13.0 การแบ่งที่หัวหน้าปาร์ตี้ตั้ง (sixski-party 1.1.0+) · ปาร์ตี้รุ่นเก่าที่ไม่มี shareOf = แบ่งทั้งคู่แบบเดิม
function partyShare(PT, p) { try { const s = PT && typeof PT.shareOf === "function" ? PT.shareOf(p) : null; return s ? { loot: s.loot !== false, exp: s.exp !== false } : { loot: true, exp: true }; } catch (e) { dbg("shareOf:", e.message); return { loot: true, exp: true }; } }
function partyApi() { if (!partyApiRef) { try { partyApiRef = Exports.get("sixski-party", "api"); } catch { partyApiRef = null; } } return partyApiRef && typeof partyApiRef.partyIdOf === "function" ? partyApiRef : null; }
function bag() { if (!bagApi) { try { bagApi = Exports.get(BAG, "api"); } catch { bagApi = null; } } return bagApi && typeof bagApi.give === "function" ? bagApi : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch { /* ออกไปแล้ว */ } }
const notify = (p, msg, ok = true) => send(p, "pkdun:notify", { msg, ok });
const refreshAdmin = () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const accOf = (p) => String((p && (p.accountId || p.nickname)) || "");
const nameOf = (p) => charOf(p, String((p && p.nickname) || "ผู้เล่น")); // ชื่อที่กรอกตอนสร้างตัวละคร
const sidOf = (p) => { try { return host() ? host().sidOf(p) : p.id; } catch { return p.id; } };
const byId = (id) => all().find((p) => p.id === id) || null;
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d));
const clip = (v, n) => String(v == null ? "" : v).replace(/[<>]/g, "").trim().slice(0, n);
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const parseD = (d) => (typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {});
const dbg = (...a) => { try { console.log(`[${RES}]`, ...a); } catch { /* ไม่เป็นไร */ } };
function posOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; if (l && Number.isFinite(Number(l.x))) return { x: +l.x, y: +l.y, z: +l.z, yaw: +l.yaw || 0, areaId: String(l.areaId || "Overland") }; } catch { /* ไม่มี */ }
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z, yaw: 0, areaId: "Overland" }; } catch { /* ไม่มี */ }
  return null;
}
const sameArea = (a, b) => !a || !b || !a.areaId || !b.areaId || a.areaId === b.areaId;
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const hasNpcApi = () => typeof NPC !== "undefined" && NPC && typeof NPC.create === "function";

// ---------------------------------------------------------------------
// รายชื่อมอน (รหัสจาก ArcaneMPServer.exe) · ใส่รหัสอื่นเองได้ในหน้าแอดมิน
// ---------------------------------------------------------------------
const ENEMY_GROUPS = [
  ["🕷️ แมงมุม", ["SpiderVenomous", "SpiderVenomousTank", "SpiderVenomousSniper", "SpiderVenomousSpitter", "SpiderVenomousBaby", "SpiderWoodlouse", "SpiderWoodlouseTank", "SpiderWoodlouseSniper", "SpiderWoodlouseSpitter", "SpiderWoodlouseBaby", "SpiderLuminous", "SpiderLuminousTank", "SpiderLuminousSniper", "SpiderLuminousBaby", "SpiderAccromantula", "SpiderEggsac"]],
  ["👹 โทรล", ["Troll_Forest", "Troll_Mountain", "Troll_River", "Troll_Armored"]],
  ["🧟 อินเฟอริอุส", ["Inferius", "Inferius1", "Inferius2", "Inferius3"]],
  ["🐺 หมาป่า", ["Wolf", "WolfBlack", "WolfWhite", "WolfCorrupted"]],
  ["🐸 ดักบ็อก", ["Dugbog", "Dugbog_Coast", "Dugbog_Lake", "Dugbog_Marsh", "Dugbog_Currupted"]],
  ["👺 ก็อบลิน", ["GoblinMelee", "GoblinMage", "GoblinSniper", "GoblinAssassin", "GoblinShielded", "GoblinChieftain"]],
  ["🧙 พ่อมดมาร", ["DW_Poacher_Grunt", "DW_Poacher_Mage", "DW_Poacher_Sniper", "DW_Poacher_Soldier", "DW_Poacher_Tank", "DW_Poacher_Captain", "DW_Extortionist_Grunt", "DW_Extortionist_Mage", "DW_Extortionist_Sniper", "DW_Extortionist_Soldier", "DW_Extortionist_Tank", "DW_Extortionist_Captain", "DW_Thief_Soldier_L1", "DW_Thief_Soldier_L2", "DW_Thief_Soldier_L3"]],
  ["🗿 ผู้พิทักษ์สุสาน", ["TombProtector1", "TombProtector2", "TombProtector3", "TombProtector4", "TombProtector5", "TombProtectorBoss", "TombProtectorMinion", "TombProtectorGruntMelee", "TombProtectorGruntRanged"]],
  ["⭐ ตัวมีชื่อ", ["Named_Troll_Mountain_1", "Named_Troll_River_1", "Named_Troll_Armored_1", "Named_Spider_Acromantula_1", "Named_Spider_Woodlouse_Tank_1", "Named_Inferius_1", "Named_Inferius_3", "Named_Wolf_1", "Named_Wolf_2", "Named_Dugbog_Coastal_1"]],
  ["🐉 บอส", ["Dragon_HungarianHorntail", "Dragon_HebrideanBlack", "Dragon_GreenWelsh", "RanrakBoss", "Quest_ACS_BossSpider", "Quest_TTR_Troll"]],
  ["🎯 ฝึกซ้อม", ["TrainingDummy", "TrainingDummyMetal", "TrainingDummyCaptain"]],
  ["🌱 พืช", ["VenomousTentacula_Enemy", "Flitterbloom_Enemy"]],
];
const iconOf = (enemy) => { const g = ENEMY_GROUPS.find(([, l]) => l.includes(enemy)); return g ? g[0].split(" ")[0] : "👾"; };
const cleanEnemy = (s) => String(s || "").replace(/[^A-Za-z0-9_/.]/g, "").slice(0, 120);

// ---------------------------------------------------------------------
// เลเวล + EXP
// ---------------------------------------------------------------------
const maxLv = () => int(settings.maxLevel, 1, 999, 50);
// v1.8.0 เลเวลตันตามชั้นปี (Portkey_Skills: ปี 1 = 20) · ไม่มีระบบสกิล = ใช้เลเวลสูงสุดของเซิร์ฟ
function capOf(p) { try { const a = Exports.get("Portkey_Skills", "api"); const c = a && typeof a.levelCap === "function" ? Number(a.levelCap(p)) || 0 : 0; return c > 0 ? Math.min(maxLv(), c) : maxLv(); } catch { return maxLv(); } }
const needOf = (l) => { const t = settings.expTable; return Math.max(1, Math.round(Number(t[Math.min(t.length, l) - 1]) || Number(t[t.length - 1]) || 500)); };
function recOf(p) {
  const a = accOf(p); if (!a) return null;
  let r = lv.byAcc[a];
  if (!r) { r = lv.byAcc[a] = { lv: 1, exp: 0, name: nameOf(p) }; save("levels"); }
  if (r.name !== nameOf(p)) { r.name = nameOf(p); save("levels"); }
  return r;
}
const levelOf = (p) => { const r = recOf(p); return r ? r.lv : 1; };
function mePayload(p) {
  const r = recOf(p) || { lv: 1, exp: 0 };
  const max = r.lv >= capOf(p);
  return { lv: r.lv, exp: max ? needOf(r.lv) : r.exp, need: needOf(r.lv), max, bar: settings.bar, enterKey: "f" };
}
const pushMe = (p) => send(p, "pkdun:me", mePayload(p));
// ใส่ EXP (ติดลบได้) · เลื่อนเลเวลอัตโนมัติ · คืน { lv, up }
function addExp(p, n, why) {
  const r = recOf(p); if (!r) return null;
  n = Math.round(Number(n) || 0); if (!n) return { lv: r.lv, up: 0 };
  const before = r.lv, cap = capOf(p);
  // ตันตามชั้นปี: ไม่ได้ EXP เพิ่ม เลเวลที่มีอยู่ไม่ลด · เลื่อนชั้นแล้วเก็บต่อได้
  if (n > 0 && cap < maxLv() && r.lv >= cap) { pushMe(p); return { lv: r.lv, up: 0 }; }
  r.exp += n;
  while (r.lv < cap && r.exp >= needOf(r.lv)) { r.exp -= needOf(r.lv); r.lv++; }
  while (r.exp < 0 && r.lv > 1) { r.lv--; r.exp += needOf(r.lv); }
  if (r.exp < 0) r.exp = 0;
  if (r.lv >= maxLv()) r.exp = Math.min(r.exp, needOf(r.lv));
  else if (n > 0 && r.lv >= cap) r.exp = 0;
  save("levels");
  if (n > 0) send(p, "pkdun:gain", { n, why: why || "" });
  if (r.lv !== before) {
    applyPerks(p);
    if (r.lv > before) { send(p, "pkdun:levelup", { lv: r.lv }); levelFx(p); log("dungeon", p, null, { levelUp: r.lv }); }
  }
  pushMe(p);
  return { lv: r.lv, up: r.lv - before };
}
function setLevel(p, l, exp) {
  const r = recOf(p); if (!r) return;
  r.lv = int(l, 1, maxLv(), 1); r.exp = Math.max(0, Math.min(needOf(r.lv) - 1, int(exp, 0, 1e9, 0)));
  save("levels"); applyPerks(p); pushMe(p);
}
// เอฟเฟกต์เลเวลอัป (ทุกคนเห็น)
function levelFx(p) {
  try {
    if (typeof Fx === "undefined" || !Fx || typeof Fx.create !== "function") return;
    const at = posOf(p); if (!at) return;
    const key = `${RES}-lvup-${p.id}`;
    try { Fx.destroy(key); } catch { /* ไม่เป็นไร */ }
    const fx = Fx.create(key, "/Game/VFX/Particles/Magic/Apparition/P_Apparition_In.P_Apparition_In", { x: at.x, y: at.y, z: at.z });
    try { if (fx && typeof fx.attachTo === "function") fx.attachTo(p, { z: 0 }); } catch { /* ไม่เป็นไร */ }
    setTimeout(() => { try { Fx.destroy(key); } catch { /* ไม่เป็นไร */ } }, 3000);
  } catch { /* ไม่เป็นไร */ }
}
// พลังจากเลเวล: เลือดสูงสุด + ดาเมจ
const baseHp = new Map(); // player.id -> เลือดสูงสุดเดิมของตัวละคร
function applyPerks(p) {
  const l = levelOf(p);
  const fixed = statAt("hp", l); // v1.7.0 ตารางเลือดตามเลเวล (ใส่เอง) มาก่อน · ใช้แม้ปิดเลือดเพิ่มตามเลเวล
  if ((settings.hpOn !== false || fixed != null) && typeof p.setMaxHealth === "function") {
    let base = baseHp.get(p.id);
    if (!base) { let m = 0; try { m = Number(p.maxHealth) || 0; } catch { m = 0; } if (m > 0) { base = m; baseHp.set(p.id, m); } }
    const want = fixed != null ? fixed : base ? Math.round(base + num(settings.hpPerLevel, 0, 1000, 5) * (l - 1)) : 0;
    if (want > 0) { try { p.setMaxHealth(want); } catch (e) { console.error(`[${RES}] setMaxHealth(${want}) failed for ${nameOf(p)}: ${e.message}`); } }
  }
  if (typeof p.setDamageGivenMultiplier === "function") {
    const bonus = settings.dmgOn !== false ? Math.min(num(settings.dmgCapPct, 0, 1000, 50), num(settings.dmgPerLevelPct, 0, 100, 1) * (l - 1)) : 0;
    try { p.setDamageGivenMultiplier(1 + bonus / 100); } catch (e) { dbg("setDamageGivenMultiplier:", e.message); }
  }
}
function clearPerks(p) {
  const base = baseHp.get(p.id);
  if (base && typeof p.setMaxHealth === "function") { try { p.setMaxHealth(base); } catch { /* ไม่เป็นไร */ } }
  if (typeof p.setDamageGivenMultiplier === "function") { try { p.setDamageGivenMultiplier(1); } catch { /* ไม่เป็นไร */ } }
}

// ---------------------------------------------------------------------
// ดันเจียน: ข้อมูล
// ---------------------------------------------------------------------
const dunById = (id) => dun.list.find((d) => d.id === id) || null;
const cleanDrops = (a) => (Array.isArray(a) ? a.slice(0, 20).map((x) => ({ item: String(x.item || "").slice(0, 60), min: int(x.min, 1, 9999, 1), max: int(x.max, 1, 9999, 1), chance: num(x.chance, 0, 100, 100) })).filter((x) => x.item).map((x) => ({ ...x, max: Math.max(x.min, x.max) })) : []);
function mobDefaults(o) {
  return {
    enemy: cleanEnemy(o.enemy) || "SpiderVenomous", count: int(o.count, 1, 20, 3), respawnSec: int(o.respawnSec, 5, 86400, 90),
    scale: num(o.scale, 0.2, 5, 1), hpMult: num(o.hpMult, 0.1, 50, 1), dmgMult: num(o.dmgMult, 0.1, 50, 1), exp: int(o.exp, 0, 1e6, 20), drops: cleanDrops(o.drops),
  };
}
// ---------------------------------------------------------------------
// v1.5.0 🕷️ ไอเทมของดรอปจากมอน: ลงทะเบียนเข้า Portkey_Bag เอง (หมวด ⚔️ ดันเจียน)
// ---------------------------------------------------------------------
const LOOT_CAT = { id: "dungeon", label: "ดันเจียน", icon: "⚔️" };
const LOOT_ITEMS = {
  dun_spider_fang: { label: "เขี้ยวแมงมุม", icon: "🦷", weight: 0.2, maxStack: 50, desc: "ของดรอปจากแมงมุม · เอาไปขายที่ร้านรับซื้อ" },
  dun_spider_silk: { label: "ใยแมงมุม", icon: "🕸️", weight: 0.1, maxStack: 50, desc: "ของดรอปจากแมงมุม · เอาไปขายที่ร้านรับซื้อ" },
  dun_acromantula_venom: { label: "พิษอะโครแมนทูลา", icon: "🧪", weight: 0.3, maxStack: 20, desc: "ของหายากจากแมงมุมยักษ์อะโครแมนทูลา · ราคาสูง" },
};
// ของดรอปเริ่มต้นตามรหัสมอน (ใช้เมื่อจุดเกิดยังไม่ได้ตั้งของดรอปเอง และเปิด autoLoot)
const SPIDERS = ENEMY_GROUPS.find((g) => /แมงมุม/.test(g[0]))[1];
const LOOT_DEFAULTS = Object.fromEntries(SPIDERS.map((id) => [id, id === "SpiderAccromantula"
  ? [{ item: "dun_spider_fang", min: 2, max: 4, chance: 100 }, { item: "dun_acromantula_venom", min: 1, max: 1, chance: 15 }]
  : id === "SpiderEggsac" ? [{ item: "dun_spider_silk", min: 1, max: 2, chance: 60 }]
  : [{ item: "dun_spider_fang", min: 1, max: 2, chance: 50 }, { item: "dun_spider_silk", min: 1, max: 2, chance: 40 }]]));
let lootRegistered = false;
function registerLoot() {
  if (lootRegistered) return true;
  const B = bag(); if (!B) return false;
  if (typeof B.registerItem !== "function") { console.error(`[${RES}] Portkey_Bag has no registerItem (needs v1.3.1+): monster loot items are not created`); lootRegistered = true; return true; }
  try {
    if (typeof B.ensureCategory === "function") B.ensureCategory(LOOT_CAT);
    let n = 0;
    for (const [id, d] of Object.entries(LOOT_ITEMS)) { if (B.registerItem(id, { ...d, category: LOOT_CAT.id, managedBy: RES })) n++; else console.error(`[${RES}] registerItem ${id} failed`); }
    lootRegistered = true;
    console.log(`[${RES}] loot items registered in Portkey_Bag: ${n}/${Object.keys(LOOT_ITEMS).length}`);
    return true;
  } catch (e) { console.error(`[${RES}] registerLoot failed: ${e.message}`); return false; }
}
/** ของดรอปของจุดเกิด / บอส: ตั้งเอง > ค่าเริ่มต้นตามชนิดมอน */
function dropsFor(def) {
  if (def && Array.isArray(def.drops) && def.drops.length) return def.drops;
  if (settings.autoLoot === false || !def) return [];
  return LOOT_DEFAULTS[def.enemy] || [];
}

// v1.14.0 🎁 ของดรอปที่แนะนำ: ของทำยาตามตระกูลมอน + เงินเฉพาะบอส · ใส่ให้เฉพาะจุดที่ยังไม่ได้ตั้งของดรอปเอง
const REC_DROPS = [[/Wolf/i, "ing_mongrel", 40], [/Troll/i, "ing_trollbogey", 30], [/Dugbog/i, "ing_dugbog", 40], [/Inferius/i, "ing_stench", 40]];
const REC_BOSS_MONEY = { item: MONEY, min: 100, max: 200, chance: 100 };
function recDropsOf(enemy, boss) {
  const out = [], m = REC_DROPS.find(([rx]) => rx.test(enemy));
  if (m) out.push({ item: m[1], min: 1, max: 1, chance: m[2] });
  else if (/Spider/i.test(enemy) && (boss || !LOOT_DEFAULTS[enemy])) out.push(...(LOOT_DEFAULTS[enemy] || LOOT_DEFAULTS[/Acc?romantula|Boss/i.test(enemy) ? "SpiderAccromantula" : "SpiderVenomous"]).map((x) => ({ ...x })));   // จุดเกิดแมงมุมธรรมดามีของเริ่มต้นอยู่แล้ว
  if (boss) out.push({ ...REC_BOSS_MONEY });
  return out;
}
/** { rows: จุดที่ใส่ให้ได้, own: จุดที่ตั้งเองไว้แล้ว (ไม่แตะ), lost: ไอเท็มที่ยังไม่มีในกระเป๋า } */
function recDrops() {
  const B = bag(), have = new Set(B && typeof B.items === "function" ? B.items().map((x) => x.id) : []), rows = [], lost = new Set(); let own = 0;
  for (const d of dun.list) for (const s of [...d.spawns, ...(d.boss ? [d.boss] : [])]) {
    const boss = s === d.boss, all = recDropsOf(String(s.enemy || ""), boss); if (!all.length) continue;
    if (Array.isArray(s.drops) && s.drops.length) { own++; continue; }
    const drops = all.filter((x) => x.item === MONEY || have.has(x.item) || !lost.add(x.item));
    if (drops.length) rows.push({ key: `${d.id}|${boss ? "boss" : s.id}`, dun: d.name, enemy: boss ? s.name || s.enemy : s.enemy, boss, drops });
  }
  return { rows, own, lost: [...lost] };
}

// ---------------------------------------------------------------------
// ดันเจียน: มอนที่เกิดอยู่
// ---------------------------------------------------------------------
const live = new Map();  // npcId -> { d, slot ("s:<spawnId>" | "boss"), enemy, npc, dmg: Map(playerId -> amount), at }
const slots = new Map(); // "<dunId>:<slot>" -> { next: เวลาเกิดได้อีก, ids: Set(npcId) }
const idleSince = new Map(); // dunId -> เวลาที่ไม่มีผู้เล่นใกล้
const slotOf = (d, s) => { const k = `${d.id}:${s}`; let v = slots.get(k); if (!v) { v = { next: 0, ids: new Set() }; slots.set(k, v); } return v; };
const npcIdOf = (n) => { for (const k of ["id", "networkId", "netId"]) { try { const v = n && n[k]; if (v != null && Number.isFinite(Number(v))) return Number(v); } catch { /* ไม่มี */ } } return null; };
// v1.2.1: handle ของ NPC เก็บแค่เลข id · เลข id ถูกใช้ซ้ำได้หลังมอนหาย → ต้องเช็กก่อนลบทุกครั้ง
const testMobs = new Map(); // npcId -> { n, at } มอนจาก 🧪 ลองเสก (ไม่นับในดันเจียน)
const pauseUntil = new Map(); // dunId -> ห้ามเสกจนถึงเวลานี้ (หลังล้างมอน)
function npcDespawned(n) {
  try { if (n && "alive" in n && n.alive === false) return true; } catch { /* ไม่มี */ }
  try { if (n && "disposition" in n && n.disposition === undefined) return true; } catch { /* ไม่มี */ }
  return false;
}
function npcGone(n, why) {
  const id = npcIdOf(n);
  if (npcDespawned(n)) { dbg(`skip remove #${id} (${why || "?"}): หายไปแล้ว`); return false; }
  for (const m of ["destroy", "despawn", "remove"]) { try { if (n && typeof n[m] === "function") { n[m](); dbg(`remove #${id} (${why || "?"})`); return true; } } catch { /* ลองอันถัดไป */ } }
  return false;
}
// เกมให้เลข id นี้กับมอนตัวใหม่แล้ว → ทิ้งทุกอย่างที่ค้างของเลขเดิม (กันคำสั่งเก่ามาลบตัวใหม่)
function claimId(id) {
  if (testMobs.delete(id)) dbg(`id #${id} ถูกใช้ใหม่: ยกเลิกเวลาลบของตัวลองเสกเดิม`);
  const old = live.get(id);
  if (old) { live.delete(id); for (const v of slots.values()) v.ids.delete(id); dbg(`id #${id} ถูกใช้ใหม่: ลบรายการมอนเก่า (${old.enemy})`); }
}
function npcPos(e) { try { const p = e.npc && e.npc.position; if (p && Number.isFinite(Number(p.x))) return { x: +p.x, y: +p.y, z: +p.z }; } catch { /* ไม่มี */ } return null; }
function spawnOne(d, slot, def, at) {
  if (!hasNpcApi()) return { error: "เซิร์ฟไม่มี NPC.create" };
  if (live.size >= int(settings.maxMobs, 1, 1000, 60)) return { error: "มอนเต็มทั้งเซิร์ฟแล้ว (ตั้งค่า › มอนสูงสุด)" };
  const r = slot === "boss" ? 0 : 250;
  const a = Math.random() * Math.PI * 2, rr = Math.random() * r;
  let n = null;
  const home = { x: at.x + Math.cos(a) * rr, y: at.y + Math.sin(a) * rr, z: at.z };
  try { n = NPC.create(def.enemy, { ...home, yaw: at.yaw || 0, disposition: "hostile" }); }
  catch (e) { dbg(`NPC.create ${def.enemy}:`, e.message); return { error: `เสก ${def.enemy} ไม่ได้: ${e.message}` }; }
  if (!n) return { error: `เสก ${def.enemy} ไม่ได้` };
  const id = npcIdOf(n);
  if (id == null) { npcGone(n, "no id"); return { error: "อ่าน id ของมอนไม่ได้" }; }
  claimId(id);
  dbg(`spawn #${id} ${def.enemy} (${d.name}${slot === "boss" ? " · บอส" : ""})`);
  try { if (def.scale && def.scale !== 1 && typeof n.setScale === "function") n.setScale(def.scale); } catch (e) { dbg("setScale:", e.message); }
  try { if (def.dmgMult && def.dmgMult !== 1 && typeof n.setDamageGivenMultiplier === "function") n.setDamageGivenMultiplier(def.dmgMult); } catch (e) { dbg("dmgMult:", e.message); }
  try { if (def.hpMult && def.hpMult !== 1 && typeof n.setDamageTakenMultiplier === "function") n.setDamageTakenMultiplier(1 / def.hpMult); } catch (e) { dbg("hpMult:", e.message); }
  try { if (at.areaId && at.areaId !== "Overland" && typeof n.setVirtualWorld === "function") n.setVirtualWorld(0, at.areaId); } catch { /* ไม่เป็นไร */ }
  if (settings.gameDropOff !== false) { try { if (typeof n.setRewardPolicy === "function") n.setRewardPolicy({ gameReward: false }); } catch (e) { dbg("setRewardPolicy:", e.message); } }
  const e = { d: d.id, slot, enemy: def.enemy, npc: n, dmg: new Map(), at: Date.now(), home, hpMult: def.hpMult || 1, scale: def.scale || 1, tgt: 0, tgtAt: 0, back: false, backAt: 0 };
  live.set(id, e);
  slotOf(d, slot).ids.add(id);
  aggroSetup(id, e);
  return { id };
}
// ---------------------------------------------------------------------
// v1.10.2 🎯 มอนไม่ตีกันเอง + ระยะกลับ (มอนสู้ด้วย AI ของเกมตามปกติ)
// - 1.10.0 ปิดการมองหาเป้าของเกมแล้วให้เซิร์ฟสั่งเอง → มอนไม่ตี / เดินหนี · 1.10.2 เปิดคืน
// - มอนดันเจียนทุกตัวอยู่ทีมเดียวกัน (settings.mobTeam) → ไม่ตีกันเอง
// - ทุก 0.5 วิ: มอนว่าง + มีผู้เล่นในระยะไล่ (aggroM) = ชี้ให้ตีคนที่ใกล้สุด
// - ผู้เล่นที่มอนตีอยู่ห่างจุดเกิดเกินระยะกลับ (leashM) / มอนไล่ไกลจากจุดเกิดเกิน 1.5 เท่า = เลิกตาม เดินกลับ
//   (ระหว่างทางปิดการมองหาเป้า) · ถึงแล้วเปิดคืน + เลือดเต็ม · โดนตีระหว่างกลับจากคนในระยะ = หันมาสู้
// ---------------------------------------------------------------------
const aggroRanges = (e) => (e.slot === "boss" ? [num(settings.bossAggroM, 1, 200, 25), num(settings.bossLeashM, 5, 500, 80)] : [num(settings.aggroM, 1, 200, 15), num(settings.leashM, 5, 500, 50)]);
const isDead = (p) => { try { return typeof p.isDead === "function" ? !!p.isDead() : false; } catch { return false; } };
const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const mStr = (cm) => `${(cm / 100).toFixed(1)} ม.`;
const TEAM_RE = /^[A-Za-z_]{0,40}$/;
function npcTry(e, what, fn) { try { return fn(e.npc); } catch (err) { dbg(`${what} #${npcIdOf(e.npc)} ${e.enemy}: ${err && err.message}`); return undefined; } }
const setPerception = (e, on) => npcTry(e, "perception", (n) => { if ("perceptionEnabled" in n || !on) n.perceptionEnabled = on; });
function aggroSetup(id, e) {
  const on = settings.aggroOn !== false, team = on && TEAM_RE.test(String(settings.mobTeam || "")) ? String(settings.mobTeam || "") : "";
  npcTry(e, "setTeam", (n) => { if (typeof n.setTeam === "function") n.setTeam(team || null); });
  if (e.tgt) { npcTry(e, "forceTarget", (n) => n.forceTarget(0)); e.tgt = 0; }
  if (e.back) { npcTry(e, "stop", (n) => { if (typeof n.stop === "function") n.stop(); }); e.back = false; }
  setPerception(e, true);
}
const aggroAll = () => { for (const [id, e] of live) aggroSetup(id, e); };
function setTarget(e, p, why) {
  if (!npcTry(e, "forceTarget", (n) => { if (typeof n.forceTarget !== "function") return false; n.forceTarget(p.id); return true; })) return false;
  if (e.tgt !== p.id) dbg(`aggro #${npcIdOf(e.npc)} ${e.enemy} → ${nameOf(p)} (${why})`);
  e.tgt = p.id; e.tgtAt = Date.now();
  return true;
}
function goHome(e, why) {
  npcTry(e, "forceTarget", (n) => n.forceTarget(0));
  e.tgt = 0; e.back = true; e.backAt = Date.now();
  setPerception(e, false);
  dbg(`leash #${npcIdOf(e.npc)} ${e.enemy}: ${why} → กลับจุดเกิด`);
  npcTry(e, "moveTo", (n) => { if (typeof n.moveTo === "function") n.moveTo(e.home.x, e.home.y, e.home.z, { gait: "jog", radius: 150, then: "native" }); });
}
function backHome(e, why) {
  e.back = false;
  setPerception(e, true);
  dbg(`home #${npcIdOf(e.npc)} ${e.enemy}: ${why}`);
  if (settings.healOnReturn === false) return;
  const m = Number(npcTry(e, "maxHealth", (n) => n.maxHealth)) || 0;
  if (m > 0) { npcTry(e, "setHealth", (n) => n.setHealth(m)); e.dmg.clear(); }
}
// ผู้เล่นที่ยังเล่นอยู่ + ตำแหน่ง (ไม่ตาย · พื้นที่เดียวกับดันเจียน · แผนที่ตรงถ้ารู้)
function inDunAt(p, d) {
  if (!p || isDead(p)) return null;
  const m = mapOf(p); if (d.map && m && m !== d.map) return null;
  const at = posOf(p); return at && sameArea(at, d) ? at : null;
}
function aggroTick() {
  if (settings.aggroOn === false || !live.size) return;
  const now = Date.now(), ps = all();
  for (const [, e] of live) {
    const d = dunById(e.d); if (!d || !e.home) continue;
    if (npcDespawned(e.npc)) continue;
    const pos = npcPos(e); if (!pos) continue;
    const [ag, lg] = aggroRanges(e), AG = ag * 100, LG = lg * 100;
    if (e.back) {
      const dh = dist2(pos, e.home);
      if (dh <= 300) backHome(e, "ถึงจุดเกิด");
      else if (now - e.backAt > 20000) backHome(e, `เดินกลับไม่ถึงใน 20 วิ (ห่าง ${mStr(dh)}) · ถือว่าถึงแล้ว`);
      continue;
    }
    // เป้าตอนนี้: ที่เกมกำลังตี (targetType 1) หรือที่เราชี้ไว้
    let cur = 0, type = 0; try { cur = Number(e.npc.targetPlayerId) || 0; type = Number(e.npc.targetType) || 0; } catch { /* ยังไม่มีข้อมูล */ }
    const tid = (type === 1 && cur) || e.tgt;
    if (tid) {
      const p = byId(tid), at = inDunAt(p, d);
      if (!at) { if (e.tgt === tid) { npcTry(e, "forceTarget", (n) => n.forceTarget(0)); e.tgt = 0; } continue; } // ตาย / ออก = ให้เกมเลือกคนต่อไปเอง
      const pd = dist2(at, e.home), md = dist2(pos, e.home);
      if (pd > LG) { goHome(e, `${nameOf(p)} ห่างจุดเกิด ${mStr(pd)} เกินระยะกลับ ${lg} ม.`); continue; }
      if (md > LG * 1.5) { goHome(e, `มอนไล่ไกลจากจุดเกิด ${mStr(md)} เกิน ${(lg * 1.5).toFixed(0)} ม.`); continue; }
      continue;
    }
    // ว่าง: ชี้คนที่ใกล้สุดในระยะไล่
    let best = null, bd = Infinity;
    for (const p of ps) { const at = inDunAt(p, d); if (!at) continue; const dd = dist3(at, pos); if (dd <= AG && dist2(at, e.home) <= LG && dd < bd) { bd = dd; best = p; } }
    if (best) { setTarget(e, best, `ใกล้สุด ${mStr(bd)}`); continue; }
    // ว่าง + ไม่มีใครในระยะ + อยู่ห่างจุดเกิด = เดินกลับ
    const md = dist2(pos, e.home);
    if (md > 1000) goHome(e, `ไม่มีผู้เล่นในระยะ · ห่างจุดเกิด ${mStr(md)}`);
  }
}
// โดนตี: ว่างอยู่ = หันไปตีคนตี · กำลังเดินกลับ = หยุดกลับแล้วสู้ (ถ้าคนตียังอยู่ในระยะกลับ)
function aggroOnHit(e, attackerId) {
  if (settings.aggroOn === false || e.tgt || !e.home) return;
  const d = dunById(e.d), p = byId(Number(attackerId)), at = d && inDunAt(p, d); if (!at) return;
  if (dist2(at, e.home) > aggroRanges(e)[1] * 100) return;
  if (e.back) { npcTry(e, "stop", (n) => { if (typeof n.stop === "function") n.stop(); }); e.back = false; setPerception(e, true); dbg(`leash #${npcIdOf(e.npc)} ${e.enemy}: โดน ${nameOf(p)} ตีระหว่างเดินกลับ → หันมาสู้`); }
  setTarget(e, p, "โดนตี");
}
// ออกเกม: ปล่อยคำสั่งตี (เกมไม่ปล่อยให้เอง) · ไม่มีใครในระยะ = รอบถัดไปมอนเดินกลับเอง
function aggroRelease(p) { for (const [, e] of live) if (e.tgt === p.id) { npcTry(e, "forceTarget", (n) => n.forceTarget(0)); e.tgt = 0; dbg(`aggro #${npcIdOf(e.npc)} ${e.enemy}: ${nameOf(p)} ออกเกม → ปล่อยเป้า`); } }

// ---------------------------------------------------------------------
// v1.10.0 ❤️ หลอดเลือดบนหัวมอน: ส่งมอนใกล้ตัว (สูงสุด 12) ให้เครื่องผู้เล่นวาดเอง ทุก 0.25 วิ
// ---------------------------------------------------------------------
const MOB_MAX = 12;
// v1.10.1 เกมจบชีวิตมอนเองตอนเลือดเหลือ 12% ของเต็ม → นับ 12% นั้นเป็นศูนย์ หลอดจึงหมดพอดีตอนตาย
const KILL_AT = 0.12;
function shownHp(h, m, k) {
  const floor = m * KILL_AT, full = m - floor;
  return { h: Math.max(0, Math.min(Math.round(full * k), Math.round((h - floor) * k))), m: Math.max(1, Math.round(full * k)) };
}
const MOB_H = [[/^Spider|Named_Spider|Quest_ACS/, 140], [/Troll/, 430], [/Inferius/, 220], [/Wolf/, 150], [/Dugbog/, 130], [/^Goblin/, 170], [/^DW_/, 220], [/^TombProtector/, 260], [/^Dragon_|Ranrak/, 650], [/^TrainingDummy/, 210], [/Tentacula|Flitterbloom/, 190]];
const mobHeight = (e) => { const h = (MOB_H.find(([re]) => re.test(e.enemy)) || [null, 220])[1]; return Math.round(h * (e.scale || 1)); };
function mobName(e, d) {
  if (e.slot === "boss") return clip((d && d.boss && d.boss.name) || e.enemy, 40);
  const g = ENEMY_GROUPS.find(([, l]) => l.includes(e.enemy));
  return g ? g[0].replace(/^\S+\s+/, "") : clip(e.enemy, 40);
}
const mobHpOff = (p) => { const r = recOf(p); return !!(r && r.mobHpOff); };
const lastMobs = new Map(); // player.id -> สตริงที่ส่งล่าสุด
function mobsFor(p) {
  const S = settings.mobHp; if (S.on === false || mobHpOff(p)) return [];
  const at = posOf(p); if (!at) return [];
  const R = num(S.rangeM, 5, 100, 30) * 100, here = mapOf(p), out = [];
  for (const [id, e] of live) {
    if (S.bossOnly && e.slot !== "boss") continue;
    const d = dunById(e.d); if (!d || (d.map || null) !== here || !sameArea(at, d)) continue;
    const pos = npcPos(e); if (!pos) continue;
    const dd = dist3(pos, at); if (dd > R) continue;
    let h = 0, m = 0; try { h = Number(e.npc.health) || 0; m = Number(e.npc.maxHealth) || 0; } catch { /* ยังไม่โหลด */ }
    if (m <= 0) continue;
    try { if (e.npc.alive === false) continue; } catch { /* ไม่มี */ }
    const hv = shownHp(h, m, e.hpMult || 1);
    out.push({ dd, v: { id, x: Math.round(pos.x), y: Math.round(pos.y), z: Math.round(pos.z + mobHeight(e) + num(S.zCm, -500, 500, 0)), h: hv.h, m: hv.m, n: mobName(e, d), b: e.slot === "boss" ? 1 : 0 } });
  }
  return out.sort((a, b) => a.dd - b.dd).slice(0, MOB_MAX).map((x) => x.v);
}
function mobHpTick() {
  const S = settings.mobHp;
  for (const p of all()) {
    const list = mobsFor(p), key = JSON.stringify(list);
    if (lastMobs.get(p.id) === key) continue;
    lastMobs.set(p.id, key);
    send(p, "pkdun:mobs", { list, num: S.numbers !== false });
  }
}

function clearDungeon(d) {
  let n = 0;
  for (const [id, e] of [...live]) if (e.d === d.id) { live.delete(id); npcGone(e.npc, `clear ${d.name}`); n++; }
  for (const [k, v] of slots) if (k.startsWith(d.id + ":")) v.ids.clear();
  if (n) pauseUntil.set(d.id, Date.now() + 2000); // ให้เกมลบของเก่าให้เสร็จก่อนเสกใหม่
  return n;
}
function playersNear(d, extraM) {
  const out = [];
  for (const p of all()) { if ((d.map || null) !== mapOf(p)) continue; const at = posOf(p); if (at && sameArea(at, d) && dist2(at, d) <= (d.radiusM + extraM) * 100) out.push(p); }
  return out;
}
// ทุก 2 วิ: เสกมอนที่ขาด · เก็บมอนตอนไม่มีคน · ส่งสถานะ
function tick() {
  const now = Date.now();
  for (const d of dun.list) {
    if (d.on === false) { if ([...live.values()].some((e) => e.d === d.id)) clearDungeon(d); continue; }
    const near = playersNear(d, num(settings.spawnRangeM, 0, 500, 60));
    if (!near.length) {
      if (!idleSince.has(d.id)) idleSince.set(d.id, now);
      if (now - idleSince.get(d.id) > num(settings.idleDespawnSec, 10, 86400, 120) * 1000 && [...live.values()].some((e) => e.d === d.id)) { clearDungeon(d); dbg(`despawn ${d.name} (ไม่มีผู้เล่น)`); }
      continue;
    }
    idleSince.delete(d.id);
    if ((pauseUntil.get(d.id) || 0) > now) continue;
    for (const s of d.spawns) {
      const sl = slotOf(d, "s:" + s.id);
      for (const id of [...sl.ids]) if (!live.has(id)) sl.ids.delete(id);
      if (sl.ids.size < s.count && now >= sl.next) { const r = spawnOne(d, "s:" + s.id, s, s); if (r.error) { sl.next = now + 15000; dbg(r.error); } else if (sl.ids.size < s.count) sl.next = now + 400; }
    }
    if (d.boss) {
      const sl = slotOf(d, "boss");
      for (const id of [...sl.ids]) if (!live.has(id)) sl.ids.delete(id);
      if (!sl.ids.size && now >= sl.next) { const r = spawnOne(d, "boss", d.boss, d.boss); if (r.error) { sl.next = now + 30000; dbg(r.error); } }
    }
  }
  pushStatus();
}
// สถานะให้ผู้เล่นในเขต + ป้ายบอส
const lastStatus = new Map();
function statusFor(d) {
  const mine = [...live.values()].filter((e) => e.d === d.id);
  const total = d.spawns.reduce((t, s) => t + s.count, 0);
  const alive = mine.filter((e) => e.slot !== "boss").length;
  let boss = null;
  if (d.boss) {
    const b = mine.find((e) => e.slot === "boss"), sl = slotOf(d, "boss");
    let hp = null;
    if (b) { try { const h = Number(b.npc.health), m = Number(b.npc.maxHealth); if (m > 0) { const v = shownHp(h, m, 1); hp = Math.max(0, Math.min(100, Math.round((v.h / v.m) * 100))); } } catch { /* ไม่มี */ } }
    boss = { name: d.boss.name || d.boss.enemy, alive: !!b, hp, nextIn: b ? 0 : Math.max(0, Math.ceil((sl.next - Date.now()) / 1000)) };
  }
  return { id: d.id, name: d.name, icon: d.icon || "⚔️", alive, total, boss, minLv: d.minLevel || 0 };
}
function pushStatus() {
  const bosses = [];
  for (const [id, e] of live) if (e.slot === "boss") { const d = dunById(e.d); const p = npcPos(e) || (d && d.boss); if (d && p) bosses.push({ id: String(id), name: d.boss.name || d.boss.enemy, x: p.x, y: p.y, z: p.z, hp: statusFor(d).boss.hp, areaId: d.areaId }); }
  for (const p of all()) {
    const at = posOf(p);
    const d = at && dun.list.find((x) => x.on !== false && sameArea(at, x) && dist2(at, x) <= x.radiusM * 100);
    const st = d ? statusFor(d) : null;
    if (st) st.lowLv = levelOf(p) < (d.minLevel || 0);
    const key = JSON.stringify(st) + JSON.stringify(bosses);
    if (lastStatus.get(p.id) === key) continue;
    lastStatus.set(p.id, key);
    send(p, "pkdun:status", { st, bosses: bosses.filter((b) => !at || !b.areaId || b.areaId === at.areaId) });
  }
}
// ทางเข้า (ป้ายไทยลอย + กด F)
function propsLook() { try { const api = Exports.get("Portkey_Props", "api"); const l = api && typeof api.labelRanges === "function" ? api.labelRanges() : null; return l && typeof l === "object" ? l : null; } catch { return null; } }
function entrancesData(p) {
  const L = propsLook();
  const list = [], here = p ? mapOf(p) : null;
  for (const d of dun.list) if (d.on !== false) for (const e of d.entrances || []) if (!p || (e.map || null) === here) list.push({ id: e.id, dun: d.id, name: e.exit ? `ทางออก ${d.name}` : d.name, icon: e.exit ? "🚪" : d.icon || "⚔️", minLv: e.exit ? 0 : d.minLevel || 0, x: e.x, y: e.y, z: e.z, areaId: e.areaId });
  return { list, range: enterM(), look: { rangeM: L && Number.isFinite(Number(L.dun)) ? Number(L.dun) : 40, fade: L && Number.isFinite(Number(L.fade)) ? Number(L.fade) : 50 } };
}
const pushEntrances = (p) => { if (p) send(p, "pkdun:entrances", entrancesData(p)); else for (const pl of all()) send(pl, "pkdun:entrances", entrancesData(pl)); };
let lookSig = "";
setInterval(() => { const s = JSON.stringify(propsLook()); if (s !== lookSig) { lookSig = s; pushEntrances(); } }, 5000);

// ---------------------------------------------------------------------
// ดาเมจ + ตาย → รางวัล
// ---------------------------------------------------------------------
Events.on("npcDamaged", (npcId, attackerId, amount) => {
  try {
    const e = live.get(Number(npcId)); if (!e || attackerId == null) return;
    const a = Math.max(0, Math.min(100000, Number(amount) || 0)); if (!a) return;
    e.dmg.set(Number(attackerId), (e.dmg.get(Number(attackerId)) || 0) + a);
    aggroOnHit(e, attackerId);
  } catch (err) { dbg("npcDamaged:", err.message); }
});
function pickWeighted(list) { const t = list.reduce((s, x) => s + x.w, 0); let r = Math.random() * t; for (const x of list) { r -= x.w; if (r <= 0) return x; } return list[list.length - 1]; }

// ---------------------------------------------------------------------
// 🎁 ของดรอปบนพื้น: โมเดล + ลำแสง · เจ้าของจองไว้ X วิแรก · กด F เก็บ · หมดเวลา = หาย
// ---------------------------------------------------------------------
const DROP_MODELS_DEF = { item: ["/Game/Gameplay/InventoryObjects/Loot/Meshes/SM_Loot_Pouch_01.SM_Loot_Pouch_01", 1], money: ["/Game/Gameplay/InventoryObjects/Loot/Meshes/SM_Loot_SilverCoin_MEDstack.SM_Loot_SilverCoin_MEDstack", 1] };
const LOOT_BEAM_BP = "/Game/Gameplay/Blueprints/Universal/BP_LootDrop_Container.BP_LootDrop_Container_C";
const POOF_SMALL = "/Game/VFX/Niagara/Basic/Dust/VFX_NS_Dust_Poof_Omni_Generic.VFX_NS_Dust_Poof_Omni_Generic";
const isGamePath = (x) => /^\/Game\/[A-Za-z0-9_/.\-]+$/.test(String(x || ""));
const ground = new Map(); // dropId -> { id, item, n, owner, ownerName, x, y, z, areaId, born, until, ownerUntil, keys: [] }
let dropSeq = 0, warnedObj = false;
// รูปไอเทมเป็นที่อยู่เต็ม (หน้าจอแจ้งเตือนอยู่คนละ resource กับกระเป๋า)
const bagImg = (p) => (!p ? "" : /^(https?:|data:|fw:)/.test(p) ? p : `fw://resources/Portkey_Bag/ui/${String(p).replace(/^\/+/, "")}`);
function itemInfo(id) {
  if (id === MONEY) { const B = bag(); return { icon: "💰", label: B && B.currency ? B.currency() : "ซิกเกิ้ล" }; }
  const B = bag(); const it = B && typeof B.items === "function" ? B.items().find((x) => x.id === id) : null;
  return it ? { icon: it.icon || "🎁", label: it.label || id, image: it.image || "" } : { icon: "🎁", label: id };
}
function modelOf(item) {
  const m = settings.dropModels && settings.dropModels[item];
  const def = DROP_MODELS_DEF[item === MONEY ? "money" : "item"];
  return m && isGamePath(m.path) ? [m.path, num(m.scale, 0.05, 20, 1)] : [def[0], m ? num(m.scale, 0.05, 20, 1) : def[1]];
}
function objCreate(key, model, o) {
  if (typeof WorldObject === "undefined" || typeof WorldObject.create !== "function") { if (!warnedObj) { warnedObj = true; console.warn(`[${RES}] WorldObject API not found: ground drops are invisible (F still works)`); } return false; }
  try { const w = WorldObject.create(key, model, o); try { if (w && o.areaId && o.areaId !== "Overland" && typeof w.setVirtualWorld === "function") w.setVirtualWorld(0, o.areaId); } catch { /* ไม่เป็นไร */ } return true; }
  catch (e) { dbg(`drop model ${model}:`, e.message); return false; }
}
function fxAt(path, at, ms) {
  try { if (typeof Fx === "undefined" || !Fx || typeof Fx.create !== "function" || !isGamePath(path)) return null; const key = `${RES}-fx-${++dropSeq}`; Fx.create(key, path, { x: at.x, y: at.y, z: at.z }); if (ms) setTimeout(() => { try { Fx.destroy(key); } catch { /* ไม่เป็นไร */ } }, ms); return key; } catch (e) { dbg("fx:", e.message); return null; }
}
function groundZ(owner, corpse, def) {
  const op = owner ? posOf(owner) : null;
  if (op && corpse && Math.hypot(op.x - corpse.x, op.y - corpse.y) < 1500) return op.z - 95;
  if (def && Number.isFinite(Number(def.z))) return Number(def.z) - 95;
  return corpse ? corpse.z - 95 : op ? op.z - 95 : 0;
}
function dropOnGround(d, item, n, owner, corpse, def, partyId) {
  if (ground.size >= 300) { const oldest = [...ground.values()].sort((a, b) => a.born - b.born)[0]; if (oldest) removeDrop(oldest, false); }
  const base = corpse || (def && { x: def.x, y: def.y, z: def.z }) || posOf(owner); if (!base) return;
  const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 90, now = Date.now();
  const PT = partyId != null ? partyApi() : null;
  const x = { id: ++dropSeq, item, n, owner: owner.id, party: PT ? partyId : null, ownerName: PT ? `ปาร์ตี้ ${PT.leaderName(partyId) || nameOf(owner)}` : nameOf(owner), dun: d.name,
    x: Math.round(base.x + Math.cos(a) * r), y: Math.round(base.y + Math.sin(a) * r), z: Math.round(groundZ(owner, corpse, def) + num(settings.dropZCm, -500, 500, 0)),
    areaId: (def && def.areaId) || d.areaId || "Overland", born: now, until: now + num(settings.groundSec, 5, 600, 60) * 1000, ownerUntil: now + num(settings.ownerSec, 0, 600, 15) * 1000, keys: [], fx: null };
  const [model, scale] = modelOf(item);
  const k1 = `${RES}-drop-${x.id}`;
  if (objCreate(k1, model, { x: x.x, y: x.y, z: x.z, yaw: Math.round(Math.random() * 360), scale, collision: false, streamRange: 15000, areaId: x.areaId })) x.keys.push(k1);
  if (settings.beam === "game") { const k2 = `${RES}-beam-${x.id}`; if (objCreate(k2, LOOT_BEAM_BP, { x: x.x, y: x.y, z: x.z, yaw: 0, scale: 1, collision: false, streamRange: 15000, areaId: x.areaId })) x.keys.push(k2); }
  else if (settings.beam === "fx" && isGamePath(settings.beamFx)) x.fx = fxAt(settings.beamFx, x, 0);
  ground.set(x.id, x);
  pushDrops();
}
function removeDrop(x, poofIt) {
  if (!ground.delete(x.id)) return;
  for (const k of x.keys) { try { WorldObject.destroy(k); } catch { /* ไม่เป็นไร */ } }
  if (x.fx) { try { Fx.destroy(x.fx); } catch { /* ไม่เป็นไร */ } }
  if (poofIt) fxAt(POOF_SMALL, { x: x.x, y: x.y, z: x.z + 20 }, 2500);
  pushDrops();
}
let dropsDirty = false;
const pushDrops = () => { dropsDirty = true; };
function flushDrops() {
  if (!dropsDirty) return; dropsDirty = false;
  const list = [...ground.values()].map((x) => ({ id: x.id, x: x.x, y: x.y, z: x.z, areaId: x.areaId }));
  const range = num(settings.pickRangeM, 0.5, 10, 2);
  for (const p of all()) send(p, "pkdun:drops", { list, range });
}
function dropTick() {
  const now = Date.now();
  for (const x of [...ground.values()]) if (now >= x.until) removeDrop(x, true);
  flushDrops();
}
// v1.4.2 เก็บไม่ได้ = บอกเหตุจริง "ไม่สามารถเก็บได้ · …" + log console ทุกครั้ง
const PICK_FAIL = "ไม่สามารถเก็บได้";
const pickFail = (p, why, logWhy) => { console.warn(`[${RES}] pick failed for ${nameOf(p)}: ${logWhy || why}`); notify(p, `${PICK_FAIL} · ${why}`, false); };
function pickRadius() { return (num(settings.pickRangeM, 0.5, 10, 2) + 1) * 100; }
function nearDrops(at) { return [...ground.values()].filter((x) => sameArea(at, x)).map((x) => ({ x, d: Math.hypot(at.x - x.x, at.y - x.y), dz: at.z - 95 - x.z })).sort((a, b) => a.d - b.d); }
function bagWhy(B, p, x) {
  // เหตุที่ใส่กระเป๋าไม่ได้ (ไทย, อังกฤษ) · ใช้ canAdd ของ Portkey_Bag ถ้ามี
  if (x.item === MONEY) return null;
  const known = typeof B.items === "function" ? B.items().some((i) => i.id === x.item) : true;
  if (!known) return ["ไม่มีไอเทมนี้ในระบบกระเป๋า (ถูกลบหรือเปลี่ยนรหัส)", `item "${x.item}" is not in the Portkey_Bag catalog`];
  if (typeof B.canAdd === "function") { try { const r = B.canAdd(p, x.item, x.n); if (r && r.ok === false) return [r.msg || "กระเป๋าเต็ม", `canAdd: ${r.full || "?"} ${r.msg || ""}`.trim()]; } catch (e) { return ["ระบบกระเป๋าผิดพลาด", `canAdd threw: ${e.message}`]; } }
  return null;
}
function pick(p) {
  const at = posOf(p); if (!at) return pickFail(p, "อ่านตำแหน่งตัวละครไม่ได้", "cannot read player position");
  const R = pickRadius(), now = Date.now();
  const all0 = nearDrops(at);
  const near = all0.filter((o) => o.d <= R && Math.abs(o.dz) < 400).map((o) => o.x);
  if (!near.length) {
    const c = all0[0];
    return pickFail(p, "ไม่มีของอยู่ใกล้พอ", c ? `nearest drop #${c.x.id} is ${(c.d / 100).toFixed(1)} m away, height diff ${Math.round(c.dz)} cm (limit ${(R / 100).toFixed(1)} m / 400 cm)` : `no drops in area ${at.areaId}`);
  }
  const PT = partyApi(), myParty = PT ? PT.partyIdOf(p) : null;
  const mine = (x) => x.owner === p.id || now >= x.ownerUntil || (x.party != null && myParty != null && x.party === myParty);
  const x = near.find(mine);
  if (!x) { const l = near[0]; return notify(p, `🔒 ของ ${l.ownerName} · อีก ${Math.ceil((l.ownerUntil - now) / 1000)} วิ`, false); }
  const B = bag(); if (!B) return pickFail(p, "ระบบกระเป๋า (Portkey_Bag) ไม่ทำงาน", "Portkey_Bag api not found");
  // v1.13.0 ปาร์ตี้เปิด "แบ่งของดรอป" = สุ่มคนในปาร์ตี้ที่อยู่ใกล้คนเก็บ (ในระยะได้ส่วนแบ่ง) และกระเป๋ายังรับได้
  let to = p;
  if (myParty != null && partyShare(PT, p).loot) {
    const R2 = num(PT.shareM ? PT.shareM() : 60, 1, 2000, 60) * 100;
    let mates = []; try { mates = (PT.membersOf(p) || [p]).filter((m) => { const mp = m.id === p.id ? at : posOf(m); return mp && sameArea(mp, at) && Math.hypot(mp.x - at.x, mp.y - at.y, mp.z - at.z) <= R2; }); } catch (e) { dbg("membersOf:", e.message); }
    const ok = mates.filter((m) => !bagWhy(B, m, x));
    if (ok.length) to = ok[Math.floor(Math.random() * ok.length)];
    dbg(`pick share: ${nameOf(p)} picked drop #${x.id}, ${mates.length} mate(s) near, ${ok.length} can take it -> ${nameOf(to)}`);
  }
  const why = bagWhy(B, to, x);
  if (why) return pickFail(p, why[0], `${why[1]} (drop #${x.id} ${x.item} x${x.n})`);
  let r = null;
  try { r = x.item === MONEY ? B.addMoney(to, x.n, `ดันเจียน ${x.dun}`) : B.give(to, x.item, x.n); } catch (err) { r = { ok: false, msg: err.message }; }
  if (!r || r.ok === false) return pickFail(p, (r && r.msg) || "ระบบกระเป๋าไม่ตอบ", `${x.item === MONEY ? "addMoney" : "give"} returned ${JSON.stringify(r)} (drop #${x.id} ${x.item} x${x.n} to ${nameOf(to)})`);
  removeDrop(x, false);
  flushDrops();
  if (settings.pickSound !== false) { try { if (typeof Audio !== "undefined" && typeof Audio.playSoundForPlayer === "function") Audio.playSoundForPlayer(p, "ui_loot_pickup"); } catch (err) { dbg("sound:", err.message); } }
  const it = itemInfo(x.item);
  if (x.item !== MONEY) questEvent(to, "loot", { id: x.item, name: it.label, dungeon: x.dun, n: x.n });   // v1.6.0 ภารกิจ: เก็บไอเทมได้เอง (ของดรอปจากมอนสเตอร์) · v1.13.0 นับให้คนที่ได้ของ
  dbg(`pick ${nameOf(p)} <- ${x.item} x${x.n} (drop #${x.id})${to !== p ? ` -> shared to ${nameOf(to)}` : ""}`);
  send(to, "pkdun:picked", { icon: it.icon, label: it.label, n: x.n, money: x.item === MONEY, image: bagImg(it.image) });
  if (to !== p) {
    const label = x.item === MONEY ? `💰 ${x.n}` : `${it.icon || "🎁"} ${it.label} ×${x.n}`;
    notify(p, `🎁 แบ่งของปาร์ตี้: ${label} สุ่มไปให้ ${nameOf(to)}`);
    notify(to, `🎁 แบ่งของปาร์ตี้: ${nameOf(p)} เก็บ ${label} ได้ สุ่มมาให้คุณ`);
  }
}
// /duncheck ในแชท (อังกฤษ เพราะแชทเกมไม่มีฟอนต์ไทย): ของดรอปใกล้ตัว + ติดอะไร
function sayChat(p, t) { try { p.sendChat(`[DUN] ${t}`); } catch (e) { console.warn(`[${RES}] sendChat failed: ${e && e.message}`); } }
function dunCheck(p) {
  const at = posOf(p), B = bag(), R = pickRadius(), now = Date.now();
  sayChat(p, `sixski-dungeon v${VERSION} - bag: ${B ? "OK" : "FAIL (Portkey_Bag not running)"} - pick range ${(R / 100).toFixed(1)} m - beam: ${settings.beam || "game"} - ground drops: ${settings.groundOn !== false ? "on" : "off"}`);
  if (!at) return sayChat(p, "FAIL - cannot read your position");
  { const S = settings.mobHp, mine = mobsFor(p), chasing = [...live.values()].filter((e) => e.tgt === p.id).length;
    sayChat(p, `Monster AI: ${settings.aggroOn !== false ? `on (aggro ${settings.aggroM} m, leash ${settings.leashM} m, boss ${settings.bossAggroM}/${settings.bossLeashM} m, team "${settings.mobTeam || "-"}")` : "off"} - ${chasing} monster(s) chasing you - HP bars: ${S.on === false ? "off server-wide" : mobHpOff(p) ? "off for you (/mobhp)" : `on, ${mine.length} in range`}`); }
  { const PT0 = partyApi(), pid0 = PT0 ? PT0.partyIdOf(p) : null; if (pid0 != null) { const sh = partyShare(PT0, p); sayChat(p, `Party #${pid0}: loot share ${sh.loot ? "ON (picked items go to a random nearby member)" : "OFF (picker keeps)"} - EXP share ${sh.exp ? "ON (split equally)" : "OFF (by own damage)"}`); } }
  const list = nearDrops(at).slice(0, 5);
  sayChat(p, `Area ${at.areaId}: ${ground.size} drop(s) on the server, ${list.length ? `nearest ${list.length}:` : "none in your area"}`);
  const PT = partyApi(), myParty = PT ? PT.partyIdOf(p) : null;
  for (const o of list) {
    const x = o.x, it = itemInfo(x.item);
    const probs = [];
    if (o.d > R) probs.push(`too far (${(o.d / 100).toFixed(1)} m)`);
    if (Math.abs(o.dz) >= 400) probs.push(`height diff ${Math.round(o.dz)} cm`);
    const mine = x.owner === p.id || now >= x.ownerUntil || (x.party != null && myParty != null && x.party === myParty);
    if (!mine) probs.push(`locked to another player for ${Math.ceil((x.ownerUntil - now) / 1000)} s`);
    if (B) { const w = bagWhy(B, p, x); if (w) probs.push(w[1]); }
    sayChat(p, `#${x.id} ${x.item === MONEY ? "money" : x.item} x${x.n} (${it.label === x.item ? "unknown item" : "ok item"}) - ${(o.d / 100).toFixed(1)} m - expires ${Math.max(0, Math.ceil((x.until - now) / 1000))} s - ${probs.length ? `PROBLEM: ${probs.join("; ")}` : "can pick (press F)"}`);
  }
}
Events.on("chatCommand", (player, message, command) => {
  const c = String(command || "").toLowerCase();
  if (c === "mobhp") {
    try {
      const r = recOf(player); if (!r) return sayChat(player, "FAIL - cannot read your character");
      r.mobHpOff = !r.mobHpOff; if (!r.mobHpOff) delete r.mobHpOff; save("levels");
      lastMobs.delete(player.id);
      sayChat(player, `Monster HP bars: ${r.mobHpOff ? "OFF" : "ON"}${settings.mobHp.on === false ? " (but turned off server-wide in ADMIN > Dungeon)" : ""} - type /mobhp to switch`);
    } catch (e) { console.error(`[${RES}] /mobhp failed: ${e && e.message}`); }
    return;
  }
  if (c !== "duncheck") return;
  try { dunCheck(player); } catch (e) { console.error(`[${RES}] /duncheck failed: ${e && e.message}`); }
});
Events.on("npcDied", (npcId, enemyId, killerId, damagerIds) => {
  if (testMobs.delete(Number(npcId))) dbg(`died #${npcId} (ลองเสก)`);
  if (live.has(Number(npcId))) dbg(`died #${npcId} ${enemyId || ""}`);
  try {
    const e = live.get(Number(npcId)); if (!e) return;
    const corpse = npcPos(e);
    live.delete(Number(npcId));
    const d = dunById(e.d); if (!d) return;
    const isBoss = e.slot === "boss";
    const def = isBoss ? d.boss : d.spawns.find((s) => "s:" + s.id === e.slot);
    const sl = slotOf(d, e.slot); sl.ids.delete(Number(npcId));
    sl.next = Date.now() + (isBoss ? num(d.boss && d.boss.respawnMin, 0.1, 10080, 30) * 60000 : num(def && def.respawnSec, 5, 86400, 90) * 1000);
    if (!def) return;
    // ส่วนแบ่งดาเมจ (ไม่มีข้อมูลดาเมจ = แบ่งเท่ากันตาม damagerIds / ผู้ฆ่า)
    const share = new Map();
    let total = 0; for (const v of e.dmg.values()) total += v;
    if (total > 0) for (const [pid, v] of e.dmg) share.set(pid, v / total);
    else { const ids = (Array.isArray(damagerIds) && damagerIds.length ? damagerIds : killerId != null ? [killerId] : []).map(Number); for (const pid of ids) share.set(pid, 1 / ids.length); }
    const minShare = num(settings.minSharePct, 0, 100, 5) / 100;
    // ปาร์ตี้ (sixski-party v1.0.0+): ดาเมจของสมาชิกรวมเป็นกลุ่มเดียว · EXP หารเท่าทุกคนในปาร์ตี้ที่อยู่ใกล้ (แม้ไม่ได้ตี)
    const PT = partyApi();
    const units = new Map(); // key -> { w, party, ps: Player[] }
    for (const [pid, sh] of share) {
      const p = byId(pid); if (!p) continue;
      const pidParty = PT ? PT.partyIdOf(p) : null;
      const key = pidParty != null ? "p" + pidParty : "s" + p.id;
      let u = units.get(key);
      if (!u) {
        let ps = [p];
        if (pidParty != null) {
          const R = num(PT.shareM ? PT.shareM() : 60, 1, 2000, 60) * 100, c = corpse || posOf(p);
          ps = (PT.membersOf(p) || [p]).filter((m) => { const mp = posOf(m); return m.id === p.id || (mp && c && sameArea(mp, c) && Math.hypot(mp.x - c.x, mp.y - c.y, mp.z - c.z) <= R); });
          if (!ps.some((m) => m.id === p.id)) ps.push(p);
        }
        u = { w: 0, party: pidParty, ps }; units.set(key, u);
      }
      if (!u.ps.some((m) => m.id === p.id)) u.ps.push(p);
      u.w += sh;
    }
    const got = [];
    for (const u of units.values()) {
      if (u.w < minShare) continue;
      const ps = u.ps.filter((p) => { if (levelOf(p) < (d.minLevel || 0)) { notify(p, `${d.name}: ต้อง Lv ${d.minLevel}+ ถึงได้ EXP และของดรอป`, false); return false; } return true; });
      if (ps.length) got.push({ w: u.w, party: u.party, ps, p: ps[0] });
    }
    if (!got.length) return;
    const wsum = got.reduce((s, x) => s + x.w, 0);
    // EXP ตามสัดส่วนดาเมจของกลุ่ม → หารเท่าในกลุ่ม
    const exp = (def.exp || 0) * num(settings.expMult, 0, 100, 1);
    // v1.13.0 ปาร์ตี้ปิด "แบ่ง EXP" = สมาชิกได้ตามดาเมจที่ตีเอง (คนไม่ได้ตีไม่ได้)
    if (exp > 0) for (const g of got) {
      const groupExp = (exp * g.w) / wsum;
      if (g.party != null && !partyShare(PT, g.p).exp) {
        const hit = g.ps.filter((p) => (share.get(p.id) || 0) > 0), hsum = hit.reduce((s, p) => s + (share.get(p.id) || 0), 0);
        for (const p of hit) addExp(p, Math.max(1, Math.round((groupExp * (share.get(p.id) || 0)) / hsum)), isBoss ? "boss" : "mob");
        continue;
      }
      const each = Math.max(1, Math.round(groupExp / g.ps.length)); for (const p of g.ps) addExp(p, each, isBoss ? "boss" : "mob");
    }
    // ของดรอป: ทอยทีละรายการ · สุ่มกลุ่มที่ได้ตามดาเมจ
    const B = bag();
    const ground = settings.groundOn !== false && !!B;
    for (const dr of dropsFor(def)) {
      if (Math.random() * 100 >= dr.chance) continue;
      const n = dr.min + Math.floor(Math.random() * (dr.max - dr.min + 1));
      if (ground) { const g = pickWeighted(got.slice()); const top = g.ps.slice().sort((a, b) => (share.get(b.id) || 0) - (share.get(a.id) || 0))[0]; dropOnGround(d, dr.item, n, top, corpse, isBoss ? d.boss : def, g.party); continue; }
      const pool = got.slice();
      let done = false;
      while (pool.length && !done) {
        const g = pickWeighted(pool); pool.splice(pool.indexOf(g), 1);
        // v1.13.0 ปาร์ตี้ปิด "แบ่งของดรอป" = คนตีมากสุดได้ก่อน · เปิด = สุ่มในปาร์ตี้
        const order = g.party != null && !partyShare(PT, g.p).loot ? g.ps.slice().sort((a, b) => (share.get(b.id) || 0) - (share.get(a.id) || 0)) : g.ps.slice().sort(() => Math.random() - 0.5);
        for (const p of order) {
          if (dr.item === MONEY) { if (B && typeof B.addMoney === "function") { try { B.addMoney(p, n, `ดันเจียน ${d.name}`); notify(p, `💰 +${n} ${B.currency ? B.currency() : ""} (${d.name})`); } catch (err) { dbg("addMoney:", err.message); } } done = true; break; }
          if (!B) { done = true; break; }
          let r = null; try { r = B.give(p, dr.item, n); } catch (err) { r = { ok: false, msg: err.message }; }
          if (r && r.ok) { const it = (typeof B.items === "function" ? B.items() : []).find((x) => x.id === dr.item); notify(p, `🎁 ได้ ${it ? `${it.icon} ${it.label}` : dr.item} ×${n}`); done = true; break; }
          notify(p, "กระเป๋าเต็ม · ของดรอปไปให้คนอื่น", false);
        }
      }
    }
    if (isBoss) {
      const everyone = got.flatMap((g) => g.ps);
      for (const p of everyone) send(p, "pkdun:cleared", { name: d.name, boss: d.boss.name || d.boss.enemy });
      log("dungeon", everyone[0], null, { boss: d.boss.enemy, dungeon: d.name, players: everyone.length });
    }
  } catch (err) { dbg("npcDied:", err.message); }
});

// ---------------------------------------------------------------------
// ผู้เล่น
// ---------------------------------------------------------------------
onClient("pkdun:hello", (p) => { pushMe(p); pushEntrances(p); applyPerks(p); lastStatus.delete(p.id); pushDrops(); });
onClient("pkdun:pick", (p) => { try { pick(p); } catch (err) { dbg("pick:", err.message); } });
onClient("pkdun:enter", (p, data) => {
  const d0 = parseD(data);
  const d = dun.list.find((x) => (x.entrances || []).some((e) => e.id === d0.id));
  dbg(`enter ${nameOf(p)} → ${d ? d.name : `?? (${d0.id})`} · อยู่ ${mapOf(p) || "แผนที่ใหญ่"} · ดันเจียนอยู่ ${d ? d.map || "แผนที่ใหญ่" : "-"}`);
  if (!d || d.on === false) return notify(p, "ไม่พบทางเข้านี้", false);
  const e = d.entrances.find((x) => x.id === d0.id), at = posOf(p);
  if ((e.map || null) !== mapOf(p) || !at || !sameArea(at, e) || dist2(at, e) > (enterM() + 2) * 100) return notify(p, "อยู่ไกลทางเข้าเกินไป", false);
  // v1.4.0 ป้ายทางออก: กลับหน้าประตูดันเจียนของเกม (หรือแผนที่ใหญ่)
  if (e.exit) {
    const r = d.fromTag ? travelByTag(p, d.fromTag, d.name) : travelMap(p, OVERLAND, {}, "แผนที่ใหญ่");
    return r ? notify(p, `ออกไม่ได้: ${r}`, false) : notify(p, `🚪 กำลังออกจาก ${d.name}…`);
  }
  if (levelOf(p) < (d.minLevel || 0)) return notify(p, `ต้อง Lv ${d.minLevel} ขึ้นไป (ตอนนี้ Lv ${levelOf(p)})`, false);
  const s = d.start || d;
  // v1.4.0 ดันเจียนอยู่คนละแผนที่ (เช่น ข้างในถ้ำของเกม) = โหลดแผนที่นั้นก่อน แล้ววาร์ปไปจุดเริ่ม
  if ((d.map || null) !== mapOf(p)) {
    const r = d.map ? travelMap(p, d.map, {}, d.name, () => tpXY(p, s.x, s.y, s.z + 50)) : travelMap(p, OVERLAND, {}, d.name, () => tpXY(p, s.x, s.y, s.z + 50));
    return r ? notify(p, `วาร์ปไม่ได้: ${r}`, false) : notify(p, `⚔️ กำลังพาเข้า ${d.name} (โหลดแผนที่)…`);
  }
  try { p.teleport(s.x, s.y, s.z, { snapToGround: true }); } catch (err) { return notify(p, `วาร์ปไม่ได้: ${err.message}`, false); }
  notify(p, `⚔️ เข้าสู่ ${d.name}`);
});
Events.on("playerDisconnect", (p) => { try { aggroRelease(p); } catch (e) { console.error(`[${RES}] aggro release failed: ${e && e.message}`); } lastMobs.delete(p.id); baseHp.delete(p.id); lastStatus.delete(p.id); inMap.delete(p.id); for (const [id, t] of [...travels]) if (t.p === p || t.p.id === p.id) travels.delete(id); });

// ---------------------------------------------------------------------
// หน้าแอดมิน ⚔️ ดันเจียน
// ---------------------------------------------------------------------
const PERMS = [["dunManage", "จัดการดันเจียน (สร้าง / จุดเกิด / บอส / ดรอป / ทางเข้า)"], ["dunLevels", "ให้ / หัก EXP · ตั้งเลเวลผู้เล่น"], ["dunSettings", "ตั้งค่าดันเจียน + ตาราง EXP + พลังจากเลเวล"]];
const anyPerm = (p) => PERMS.some(([k]) => can(p, k));
const err = (m) => ({ error: m });
const need = (p, k) => (can(p, k) ? null : err("คุณไม่มีสิทธิ์"));

// ---------------------------------------------------------------------
// 🗺 v1.3.0 ดันเจียนของเกม (ข้อมูลจาก hogwarts.th.gl ซึ่งดึงจากไฟล์เกม)
// web = เลข 2 ตัวจากเว็บ (ยังไม่ยืนยันลำดับแกน · ไม่มี z) · mobs = รหัสมอนที่แนะนำ (เทียบชื่อเอง)
// ---------------------------------------------------------------------
const OVERLAND = "/Game/Levels/Overland/Overland";
const GAME_DUNGEONS = [
  ["Cairn_Dungeon_8", "The Collector's Cave", "North Hogwarts", [-521896.38, 356361.72], "Ashwinder Scout, Poacher Tracker, Inferius", ["DW_Extortionist_Grunt", "DW_Poacher_Sniper", "Inferius"]],
  ["Cairn_Dungeon_5", "Dale Family Tomb", "Hogwarts Valley", [-382071.41, 456525], "Mountain Troll", ["Troll_Mountain"]],
  ["Cairn_Dungeon_3", "Feldcroft Catacomb", "Feldcroft", [-245865.7, 281702.03], "Ashwinder Scout, Poacher Tracker, Venomous Scurriour", ["DW_Extortionist_Grunt", "DW_Poacher_Sniper", "SpiderVenomous"]],
  ["Cairn_Dungeon_2", "Tomb of Treachery", "Northwest Highlands", [-246671, 409862], "Venomous Scurriour, Hatchling, Matriarch, Inferius", ["SpiderVenomous", "SpiderVenomousBaby", "SpiderVenomousTank", "Inferius"]],
  ["Cairn_Dungeon_13", "Moonstone Garden", "Feldcroft", [-244624.2, 327266.78], "Venomous Scurriour, Hatchling, Matriarch", ["SpiderVenomous", "SpiderVenomousBaby", "SpiderVenomousTank"]],
  ["Cavern_Dungeon_21", "Mary Portman's Cellar", "South Hogwarts", [-452520.53, 406200.62], "Venomous Scurriour, Hatchling, Matriarch", ["SpiderVenomous", "SpiderVenomousBaby", "SpiderVenomousTank"]],
  ["GobMine_Dungeon_06", "The Coastal Mine", "Marunweem Lake", [-209115.5, 533321.88], "Loyalist Commander, Sentinel, Warrior", ["GoblinMelee", "GoblinShielded", "GoblinChieftain"]],
  ["GobMine_Dungeon_07", "The Mine's Eye", "Hogwarts Valley", [-279385.06, 407147.16], "Loyalist Commander, Sentinel, Warrior", ["GoblinMelee", "GoblinShielded", "GoblinChieftain"]],
  ["Castle_Dungeon_1", "Korrow Ruins", "North Hogwarts", [-517247.06, 277417.03], "Loyalist Commander, Sentinel, Warrior", ["GoblinMelee", "GoblinShielded", "GoblinChieftain"]],
  ["Cav_Dungeon_03", "Spinners Cavern", "Forbidden Forest", [-561215.88, 379389.31], "(เว็บไม่ระบุ · ไกด์อื่นบอกว่าแมงมุมยักษ์)", ["SpiderVenomous", "SpiderAccromantula"]],
  ["Cav_Dungeon_05", "Overlook Mine", "Hogsmeade Valley", [-593110.12, 420189.22], "(เว็บไม่ระบุ · มีใยแมงมุม)", ["SpiderVenomous", "SpiderVenomousBaby"]],
  ["Cav_Dungeon_06", "Phoenix Mountain Cave", "Poidsear Coast", [-238495.31, 459653.81], "(เว็บไม่ระบุ)", []],
  ["Cav_Dungeon_12", "Horklump Hollow", "Forbidden Forest", [-554391.56, 388634.41], "(เว็บไม่ระบุ)", []],
  ["PercivalTower_Dungeon", "Tower Tunnel", "Marunweem Lake", [-162114.61, 539151.88], "(เว็บไม่ระบุ)", []],
  ["Sanctum_Dungeon_Cavern2", "Jackdaw's Tomb", "Forbidden Forest", [-549863.75, 339697.47], "(เว็บไม่ระบุ)", []],
];
const gameDun = (tag) => GAME_DUNGEONS.find((g) => g[0] === tag) || null;
// v1.4.0 แผนที่ข้างในของดันเจียนเกม (จาก DT_DungeonListTable ในไฟล์เกม: DungeonLevel)
const GAME_DUN_MAPS = {
  Cairn_Dungeon_8: "/Game/Environment/Cairn_Dungeon/Maps/Cairn_Dungeon_8/Cairn_Dungeon_8",
  Cairn_Dungeon_5: "/Game/Environment/Cairn_Dungeon/Maps/Cairn_Dungeon_5/Cairn_Dungeon_5",
  Cairn_Dungeon_3: "/Game/Environment/Cairn_Dungeon/Maps/Cairn_Dungeon_3/Cairn_Dungeon_3",
  Cairn_Dungeon_2: "/Game/Environment/Cairn_Dungeon/Maps/Cairn_Dungeon_2/Cairn_Dungeon_2",
  Cairn_Dungeon_13: "/Game/Environment/Cairn_Dungeon/Maps/Cairn_Dungeon_13/Cairn_Dungeon_13",
  Cavern_Dungeon_21: "/Game/Environment/Cavern_Dungeon/Maps/Cavern_Dungeon_21/Cavern_Dungeon_21",
  GobMine_Dungeon_06: "/Game/Environment/Mines_Dungeon/Maps/GobMine_Dungeon_06/GobMine_Dungeon_06",
  GobMine_Dungeon_07: "/Game/Environment/Mines_Dungeon/Maps/GobMine_Dungeon_07/GobMine_Dungeon_07",
  Castle_Dungeon_1: "/Game/Environment/Castle_Dungeon/Maps/Castle_Dungeon_1/Castle_Dungeon_1",
  Cav_Dungeon_03: "/Game/Environment/Cavern_Dungeon/Maps/Cav_Dungeon_03/Cav_Dungeon_03",
  Cav_Dungeon_05: "/Game/Environment/Cavern_Dungeon/Maps/Cav_Dungeon_05/Cav_Dungeon_05",
  Cav_Dungeon_06: "/Game/Environment/Cavern_Dungeon/Maps/Cav_Dungeon_06/Cav_Dungeon_06",
  Cav_Dungeon_12: "/Game/Environment/Cavern_Dungeon/Maps/Cav_dungeon_12/Cav_Dungeon_12",
  PercivalTower_Dungeon: "/Game/Environment/PercivalTower_Dungeon/PercivalTower_Dungeon",
  Sanctum_Dungeon_Cavern2: "/Game/Environment/Sanctum_Dungeon/Maps/Sanctum_Dungeon_Cavern/Sanctum_Dungeon_Cavern2",
};
// แผนที่ที่ผู้เล่นอยู่ (รู้จากการวาร์ปของเรา) · null = แผนที่ใหญ่ (Overland)
const inMap = new Map(); // player.id -> map path
const mapOf = (p) => (p && inMap.get(p.id)) || null;
const webXY = (g) => (gp.swap ? { x: g[3][1], y: g[3][0] } : { x: g[3][0], y: g[3][1] });
const travels = new Map(); // requestId -> { p, label }
// โหลดแผนที่ map ให้ผู้เล่น · then = ทำต่อเมื่อถึง (status 0) · คืนข้อความ error หรือ null
function travelMap(p, map, opts, label, then) {
  if (typeof p.travelToMap !== "function") return "เซิร์ฟไม่มีคำสั่ง travelToMap";
  try {
    const id = p.travelToMap(map, opts || {});
    if (id != null) travels.set(Number(id), { p, label, map, then, at: Date.now() });
    dbg(`travel ${nameOf(p)} → ${map}${opts && opts.playerStart ? ` @${opts.playerStart}` : ""} (#${id})`);
    return null;
  } catch (e) { return e.message; }
}
const travelByTag = (p, tag, label) => travelMap(p, OVERLAND, { playerStart: tag }, label);
const TRAVEL_STATUS = ["ถึงแล้ว", "ถูกคำสั่งใหม่แทน", "ไปไม่ได้ (เกมไม่รู้จักชื่อนี้หรือแผนที่ไม่พร้อม)", "เครื่องผู้เล่นไม่มีแผนที่นี้", "หมดเวลา", "ไปโผล่แผนที่อื่น", "โหลดบางส่วนไม่ครบ"];
Events.on("playerMapTravelCompleted", (p, requestId, status) => {
  try {
    const id = Number(requestId); const t = travels.get(id); if (!t) return;
    travels.delete(id);
    const st = Number(status);
    const inside = t.map && t.map !== OVERLAND;
    if (st === 0) {
      if (inside) inMap.set(p.id, t.map); else inMap.delete(p.id);
      if (t.then) setTimeout(() => { try { const r = t.then(); if (r) notify(p, `ถึงแล้ว แต่วาร์ปไปจุดเริ่มไม่ได้: ${r}`, false); } catch (e) { dbg("travel then:", e.message); } }, 1500);
      pushEntrances(p); lastStatus.delete(p.id);
    }
    notify(p, st === 0 ? (inside ? `🕳️ เข้า ${t.label} แล้ว` : `🚪 ถึง${t.label === "แผนที่ใหญ่" ? "" : "หน้า "}${t.label} แล้ว`) : `🚪 ${t.label}: ${TRAVEL_STATUS[st] || `สถานะ ${st}`}${inside ? "" : " · ลองปุ่ม 📍 (วาร์ปด้วยพิกัด) แทน"}`, st === 0);
    dbg(`travel #${id} ${t.label}: status ${st}`);
  } catch (e) { dbg("travelCompleted:", e.message); }
});
function tpXY(p, x, y, z) {
  try { p.teleport(x, y, z, { snapToGround: true, groundSnapDistance: 100000 }); return null; }
  catch (e) { try { p.teleport(x, y, z, { snapToGround: true }); return null; } catch (e2) { return e2.message; } }
}
function createAt(at, name, mobs, map, fromTag) {
  const d = { id: "d" + newId(), name: clip(name, 30) || "ดันเจียนใหม่", icon: "⚔️", ...at, map: map || null, fromTag: fromTag || null, radiusM: 40, on: true, minLevel: 0, spawns: [], boss: null, entrances: [], start: { ...at } };
  const list = (mobs || []).slice(0, 6);
  list.forEach((enemy, i) => {
    const ang = (i / Math.max(1, list.length)) * Math.PI * 2, r = list.length > 1 ? 600 : 0;
    d.spawns.push({ id: "s" + newId() + i, x: Math.round(at.x + Math.cos(ang) * r), y: Math.round(at.y + Math.sin(ang) * r), z: at.z, yaw: at.yaw || 0, areaId: at.areaId, ...mobDefaults({ enemy, count: 3 }) });
  });
  dun.list.push(d); save("dungeons");
  return d;
}
function pageState(p, opts) {
  if (!anyPerm(p)) return null;
  const at = posOf(p), B = bag();
  const dm = (o) => (at && o && sameArea(at, o) ? Math.round(dist2(at, o) / 10) / 10 : null);
  const q = String((opts && opts.q) || "").toLowerCase();
  const online = new Set(all().map(accOf));
  const levels = Object.entries(lv.byAcc).map(([acc, r]) => ({ acc, name: charOf(acc, r.name), sub: subOf(acc), lv: r.lv, exp: r.exp, need: needOf(r.lv), on: online.has(acc) }))
    .filter((r) => !q || `${r.name} ${r.sub}`.toLowerCase().includes(q)).sort((a, b) => b.on - a.on || b.lv - a.lv || b.exp - a.exp).slice(0, 150);
  return {
    version: VERSION, npcApi: hasNpcApi(), bag: !!B, currency: B && typeof B.currency === "function" ? B.currency() : "ซิกเกิ้ล",
    perms: Object.fromEntries(PERMS.map(([k]) => [k, can(p, k)])),
    list: dun.list.map((d) => ({ ...d, d: (d.map || null) === mapOf(p) ? dm(d) : null, st: statusFor(d), spawns: d.spawns.map((s) => ({ ...s, icon: iconOf(s.enemy), alive: slotOf(d, "s:" + s.id).ids.size, d: dm(s) })), boss: d.boss ? { ...d.boss, icon: iconOf(d.boss.enemy), d: dm(d.boss) } : null, entrances: (d.entrances || []).map((e) => ({ ...e, d: (e.map || null) === mapOf(p) ? dm(e) : null })) })).sort((a, b) => (a.d == null) - (b.d == null) || (a.d || 0) - (b.d || 0)),
    rec: can(p, "dunManage") ? recDrops() : null,
    lootDefaults: LOOT_DEFAULTS, groups: ENEMY_GROUPS, items: B && typeof B.items === "function" ? B.items().map((x) => ({ id: x.id, label: x.label, icon: x.icon })) : [],
    settings, levels, maxLv: maxLv(), live: live.size, groundN: ground.size,
    modelDef: { item: DROP_MODELS_DEF.item[0], money: DROP_MODELS_DEF.money[0] },
    game: GAME_DUNGEONS.map((g) => { const real = gp.real[g[0]] || null; const w = webXY(g); return { tag: g[0], name: g[1], region: g[2], web: w, enemies: g[4], mobs: g[5], inner: !!GAME_DUN_MAPS[g[0]], real, d: real ? dm(real) : at && sameArea(at, { areaId: "Overland" }) ? Math.round(Math.hypot(at.x - w.x, at.y - w.y) / 100) : null }; }),
    points: gp.list.map((x) => ({ ...x, d: dm(x) })), swap: gp.swap, here: at ? { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), areaId: at.areaId, map: mapOf(p) } : null,
  };
}
function findDun(p) { const d = dunById(String(p.id || p.dun || "")); return d; }
function placeAt(actor) { const at = posOf(actor); return at ? { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), yaw: Math.round(at.yaw), areaId: at.areaId } : null; }
const ADMIN = {
  // ---------- 🗺 v1.3.0 ดันเจียนของเกม ----------
  gdGo(a, p) {
    if (!can(a, "dunManage")) return err("คุณไม่มีสิทธิ์");
    const g = gameDun(String(p.tag || "")); if (!g) return err("ไม่พบดันเจียน");
    const r = travelByTag(a, g[0], g[1]); if (r) return err(`วาร์ปด้วยชื่อไม่ได้: ${r} · ลองปุ่ม 📍`);
    return `🚪 กำลังพาไปหน้า ${g[1]} (โหลดแผนที่ใหม่ อาจใช้เวลาสักครู่)`;
  },
  // v1.4.0 วาร์ปเข้าข้างในถ้ำ (โหลดแผนที่ข้างในของดันเจียนเกม · ทดลอง)
  gdGoIn(a, p) {
    if (!can(a, "dunManage")) return err("คุณไม่มีสิทธิ์");
    const g = gameDun(String(p.tag || "")); if (!g) return err("ไม่พบดันเจียน");
    const map = GAME_DUN_MAPS[g[0]]; if (!map) return err("ยังไม่มีชื่อแผนที่ข้างในของดันเจียนนี้");
    const r = travelMap(a, map, {}, g[1]); if (r) return err(`เข้าไม่ได้: ${r}`);
    return `🕳️ กำลังพาเข้าข้างใน ${g[1]} (โหลดแผนที่) · ออกด้วยปุ่ม 🚪 วาร์ปไปหน้าทางเข้า`;
  },
  gdGoXY(a, p) {
    if (!can(a, "dunManage")) return err("คุณไม่มีสิทธิ์");
    const g = gameDun(String(p.tag || "")); if (!g) return err("ไม่พบดันเจียน");
    const real = gp.real[g[0]];
    const t = real ? { x: real.x, y: real.y, z: real.z + 50 } : { ...webXY(g), z: 30000 };
    const r = tpXY(a, t.x, t.y, t.z); if (r) return err(`วาร์ปไม่ได้: ${r}`);
    return real ? `📍 วาร์ปไป ${g[1]} (พิกัดที่จดไว้)` : `📍 วาร์ปไป ${g[1]} ด้วยพิกัดจากเว็บ · ถ้าผิดที่ ลองกด "สลับแกน x/y"`;
  },
  gdSave(a, p) {
    if (!can(a, "dunManage")) return err("คุณไม่มีสิทธิ์");
    const g = gameDun(String(p.tag || "")); if (!g) return err("ไม่พบดันเจียน");
    const at = placeAt(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    if (p.clear) { delete gp.real[g[0]]; save("places"); return `ล้างพิกัดที่จดของ ${g[1]} แล้ว`; }
    gp.real[g[0]] = { ...at, by: nameOf(a), t: Date.now() }; save("places");
    // เดาลำดับแกนจากพิกัดจริง (ถ้าใกล้แบบสลับมากกว่า = สลับ)
    const d0 = Math.hypot(at.x - g[3][0], at.y - g[3][1]), d1 = Math.hypot(at.x - g[3][1], at.y - g[3][0]);
    const hint = Math.min(d0, d1) < 20000 ? ` · เทียบกับเว็บ: ${d1 < d0 ? "แกนสลับกัน (กด สลับแกน x/y)" : "ลำดับแกนถูกแล้ว"}` : "";
    return `📍 จดพิกัด ${g[1]} แล้ว (${at.x}, ${at.y}, ${at.z})${hint}`;
  },
  gdCreate(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    const g = gameDun(String(p.tag || "")); if (!g) return err("ไม่พบดันเจียน");
    const at = placeAt(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    const d = createAt(at, g[1], g[5], mapOf(a), g[0]);
    log("dungeon", a, null, { dunAdd: d.name, from: g[0] });
    return `⚔️ สร้าง "${d.name}" ตรงที่คุณยืนแล้ว${d.map ? " (ข้างในถ้ำ)" : ""} · จุดเกิด ${d.spawns.length} จุด (${g[5].join(", ") || "ยังไม่มีมอน"}) · แก้ต่อที่แท็บดันเจียน`;
  },
  gdSwap(a) { if (!can(a, "dunManage")) return err("คุณไม่มีสิทธิ์"); gp.swap = !gp.swap; save("places"); return `ลำดับแกนพิกัดเว็บ: ${gp.swap ? "สลับ (เลขที่ 2 = x)" : "ตามเว็บ (เลขที่ 1 = x)"}`; },
  ptAdd(a, p) {
    if (!can(a, "dunManage")) return err("คุณไม่มีสิทธิ์");
    const at = placeAt(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    if (gp.list.length >= 200) return err("จุดเต็ม (200)");
    const x = { id: "p" + newId(), name: clip(p.name, 40) || "จุดใหม่", ...at, map: mapOf(a), by: nameOf(a), t: Date.now() };
    gp.list.push(x); save("places");
    return `📍 จด "${x.name}" แล้ว (${x.x}, ${x.y}, ${x.z} · ${x.areaId})`;
  },
  ptDel(a, p) { if (!can(a, "dunManage")) return err("คุณไม่มีสิทธิ์"); const x = gp.list.find((y) => y.id === p.id); if (!x) return err("ไม่พบจุด"); gp.list = gp.list.filter((y) => y !== x); save("places"); return `ลบ "${x.name}" แล้ว`; },
  ptGo(a, p) {
    if (!can(a, "dunManage")) return err("คุณไม่มีสิทธิ์");
    const x = gp.list.find((y) => y.id === p.id); if (!x) return err("ไม่พบจุด");
    const at = posOf(a);
    if ((x.map || null) !== mapOf(a)) { const r = travelMap(a, x.map || OVERLAND, {}, x.name, () => tpXY(a, x.x, x.y, x.z + 50)); return r ? err(`วาร์ปไม่ได้: ${r}`) : `📍 กำลังโหลดแผนที่ของ "${x.name}"…`; }
    if (at && x.areaId && at.areaId && at.areaId !== x.areaId) return err(`จุดนี้อยู่ในแผนที่ ${x.areaId} (คุณอยู่ ${at.areaId}) · เข้าแผนที่นั้นก่อน`);
    const r = tpXY(a, x.x, x.y, x.z + 50); return r ? err(`วาร์ปไม่ได้: ${r}`) : null;
  },
  ptCreate(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    const x = gp.list.find((y) => y.id === p.id); if (!x) return err("ไม่พบจุด");
    const d = createAt({ x: x.x, y: x.y, z: x.z, yaw: x.yaw, areaId: x.areaId }, x.name, [], x.map || null);
    return `⚔️ สร้าง "${d.name}" ที่จุดนี้แล้ว · ไปเพิ่มจุดเกิดมอนที่แท็บดันเจียน`;
  },
  dunAdd(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    const at = placeAt(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    const d = { id: "d" + newId(), name: clip(p.name, 30) || "ดันเจียนใหม่", icon: "⚔️", ...at, map: mapOf(a), radiusM: 40, on: true, minLevel: 0, spawns: [], boss: null, entrances: [], start: { ...at } };
    dun.list.push(d); save("dungeons"); log("dungeon", a, null, { dunAdd: d.name });
    return `สร้าง "${d.name}" แล้ว · ไปยืนตรงจุดเกิดแล้วกด ＋ จุดเกิดมอน`;
  },
  dunSet(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    const d = findDun(p); if (!d) return err("ไม่พบดันเจียน");
    if (p.name !== undefined) d.name = clip(p.name, 30) || d.name;
    if (p.icon !== undefined) d.icon = clip(p.icon, 4) || "⚔️";
    if (p.radiusM !== undefined) d.radiusM = num(p.radiusM, 5, 1000, 40);
    if (p.minLevel !== undefined) d.minLevel = int(p.minLevel, 0, 999, 0);
    if (p.on !== undefined) { d.on = !!p.on; if (!d.on) clearDungeon(d); }
    if (p.center) { const at = placeAt(a); if (at) { Object.assign(d, { x: at.x, y: at.y, z: at.z, areaId: at.areaId, map: mapOf(a) }); clearDungeon(d); } }
    if (p.start) { const at = placeAt(a); if (at) d.start = at; }
    save("dungeons"); pushEntrances();
    return "บันทึกแล้ว";
  },
  dunDel(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    const d = findDun(p); if (!d) return err("ไม่พบดันเจียน");
    clearDungeon(d); dun.list = dun.list.filter((x) => x !== d); save("dungeons"); pushEntrances();
    log("dungeon", a, null, { dunDel: d.name });
    return `ลบ "${d.name}" แล้ว`;
  },
  dunGoto(a, p) { if (!can(a, "dunManage")) return err("คุณไม่มีสิทธิ์"); const t = p.spawn ? (findDun(p) || { spawns: [] }).spawns.find((s) => s.id === p.spawn) : p.boss ? (findDun(p) || {}).boss : p.ent ? ((findDun(p) || {}).entrances || []).find((x) => x.id === p.ent) : findDun(p); if (!t) return err("ไม่พบ"); const tm = p.ent ? t.map || null : (findDun(p) || {}).map || null; if (tm !== mapOf(a)) { const r = travelMap(a, tm || OVERLAND, {}, (findDun(p) || {}).name || "", () => tpXY(a, t.x, t.y, t.z + 50)); return r ? err(`วาร์ปไม่ได้: ${r}`) : "กำลังโหลดแผนที่…"; } try { a.teleport(t.x, t.y, t.z, { snapToGround: true }); } catch (x) { return err(x.message); } return null; },
  dunTest(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    const d = findDun(p); if (!d) return err("ไม่พบดันเจียน");
    if ((pauseUntil.get(d.id) || 0) > Date.now()) return err("เพิ่งล้างมอน รอสักครู่ (2 วิ) แล้วกดใหม่");
    idleSince.delete(d.id);
    let n = 0, fail = "";
    for (const s of d.spawns) { const sl = slotOf(d, "s:" + s.id); sl.next = 0; while (sl.ids.size < s.count) { const r = spawnOne(d, "s:" + s.id, s, s); if (r.error) { fail = r.error; break; } n++; } }
    if (d.boss) { const sl = slotOf(d, "boss"); sl.next = 0; if (!sl.ids.size) { const r = spawnOne(d, "boss", d.boss, d.boss); if (r.error) fail = r.error; else n++; } }
    return fail ? err(`เสกได้ ${n} ตัว · ${fail}`) : `เสกครบ ${n} ตัว`;
  },
  dunClear(a, p) { const e = need(a, "dunManage"); if (e) return e; const d = findDun(p); if (!d) return err("ไม่พบดันเจียน"); const n = clearDungeon(d); for (const [k, v] of slots) if (k.startsWith(d.id + ":")) v.next = Date.now() + 10000; return `ล้างมอน ${n} ตัว (เกิดใหม่ใน 10 วิ ถ้ามีคนอยู่)`; },
  // 🧪 ลองเสกมอน 1 ตัวตรงหน้า (ไม่นับในดันเจียน · หาย 60 วิ)
  mobTry(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    if (!hasNpcApi()) return err("เซิร์ฟไม่มี NPC.create");
    const at = posOf(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    const r = (at.yaw * Math.PI) / 180; let n = null;
    try { n = NPC.create(cleanEnemy(p.enemy), { x: at.x + Math.cos(r) * 600, y: at.y + Math.sin(r) * 600, z: at.z, yaw: at.yaw + 180, disposition: p.friendly ? "friendly" : "hostile" }); } catch (x) { return err(`เสกไม่ได้: ${x.message}`); }
    if (!n) return err("เสกไม่ได้ (ไม่มีผลลัพธ์)");
    const tid = npcIdOf(n);
    if (tid != null) {
      claimId(tid); testMobs.set(tid, { n, at: Date.now() });
      dbg(`spawn #${tid} ${p.enemy} (ลองเสก)`);
      setTimeout(() => { const t = testMobs.get(tid); if (t && t.n === n) { testMobs.delete(tid); npcGone(n, "ลองเสก ครบ 60 วิ"); } }, 60000);
    }
    return `เสก ${p.enemy} แล้ว (ห่าง 6 ม. · หายใน 60 วิ)`;
  },
  spawnAdd(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    const d = findDun(p); if (!d) return err("ไม่พบดันเจียน");
    if (d.spawns.length >= 40) return err("จุดเกิดเต็ม (40)");
    const at = placeAt(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    d.spawns.push({ id: "s" + newId(), ...at, ...mobDefaults({ enemy: p.enemy }) }); save("dungeons");
    return `เพิ่มจุดเกิด ${p.enemy} แล้ว`;
  },
  spawnSet(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    const d = findDun(p); if (!d) return err("ไม่พบดันเจียน");
    const isBoss = p.spawn === "boss";
    const s = isBoss ? d.boss : d.spawns.find((x) => x.id === p.spawn); if (!s) return err("ไม่พบจุดเกิด");
    const m = mobDefaults({ ...s, ...p.set });
    Object.assign(s, m);
    if (isBoss) { if (p.set && p.set.name !== undefined) s.name = clip(p.set.name, 30); if (p.set && p.set.respawnMin !== undefined) s.respawnMin = num(p.set.respawnMin, 0.1, 10080, 30); }
    if (p.here) { const at = placeAt(a); if (at) Object.assign(s, at); }
    save("dungeons");
    return null;
  },
  spawnDel(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    const d = findDun(p); if (!d) return err("ไม่พบดันเจียน");
    if (p.spawn === "boss") { for (const [id, x] of [...live]) if (x.d === d.id && x.slot === "boss") { npcGone(x.npc, "ลบบอส"); live.delete(id); } d.boss = null; }
    else { for (const [id, x] of [...live]) if (x.d === d.id && x.slot === "s:" + p.spawn) { npcGone(x.npc, "ลบจุดเกิด"); live.delete(id); } d.spawns = d.spawns.filter((x) => x.id !== p.spawn); }
    save("dungeons");
    return "ลบแล้ว";
  },
  bossSet(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    const d = findDun(p); if (!d) return err("ไม่พบดันเจียน");
    const at = placeAt(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    d.boss = { ...at, ...mobDefaults({ enemy: p.enemy, count: 1, exp: 200, scale: 1.3, hpMult: 3, dmgMult: 1.5 }), name: clip(p.name, 30) || "บอส", respawnMin: 30 };
    slotOf(d, "boss").next = 0; save("dungeons");
    return `ตั้งบอส ${p.enemy} แล้ว · เกิดทันทีที่มีคนอยู่ · ตายแล้วเกิดใหม่ใน 30 นาที (แก้ได้)`;
  },
  entAdd(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    const d = findDun(p); if (!d) return err("ไม่พบดันเจียน");
    const at = placeAt(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    d.entrances = d.entrances || []; if (d.entrances.length >= 10) return err("ทางเข้าเต็ม (10)");
    const exit = !!p.exit;
    if (exit && (d.map || null) !== mapOf(a)) return err("ป้ายทางออกต้องอยู่ในแผนที่เดียวกับดันเจียน (เข้าไปข้างในก่อน)");
    d.entrances.push({ id: "e" + newId(), x: at.x, y: at.y, z: at.z, areaId: at.areaId, map: mapOf(a), exit }); save("dungeons"); pushEntrances();
    return exit ? `เพิ่มป้ายทางออกแล้ว (กด F กลับ${d.fromTag ? "หน้าประตูดันเจียน" : "แผนที่ใหญ่"})` : (d.map || null) !== mapOf(a) ? "เพิ่มป้ายทางเข้าแล้ว (กด F โหลดแผนที่ดันเจียนแล้ววาร์ปไปจุดเริ่ม)" : "เพิ่มป้ายทางเข้าแล้ว (กด F วาร์ปไปจุดเริ่มของดันเจียน)";
  },
  entDel(a, p) { const e = need(a, "dunManage"); if (e) return e; const d = findDun(p); if (!d) return err("ไม่พบดันเจียน"); d.entrances = (d.entrances || []).filter((x) => x.id !== p.ent); save("dungeons"); pushEntrances(); return "ลบทางเข้าแล้ว"; },
  // 📈 เลเวลผู้เล่น
  expAdd(a, p) {
    const e = need(a, "dunLevels"); if (e) return e;
    const n = int(p.n, -1e7, 1e7, 0);
    const pl = all().find((x) => accOf(x) === String(p.acc));
    if (pl) { const r = addExp(pl, n, "admin"); log("dungeon", a, pl, { exp: n }); return `${nameOf(pl)}: ${n >= 0 ? "+" : ""}${n} EXP → Lv ${r.lv}`; }
    const r = lv.byAcc[String(p.acc)]; if (!r) return err("ไม่พบผู้เล่น");
    r.exp += n; while (r.lv < maxLv() && r.exp >= needOf(r.lv)) { r.exp -= needOf(r.lv); r.lv++; } while (r.exp < 0 && r.lv > 1) { r.lv--; r.exp += needOf(r.lv); } if (r.exp < 0) r.exp = 0; save("levels");
    return `${r.name}: ${n >= 0 ? "+" : ""}${n} EXP → Lv ${r.lv} (ออฟไลน์)`;
  },
  lvSet(a, p) {
    const e = need(a, "dunLevels"); if (e) return e;
    const pl = all().find((x) => accOf(x) === String(p.acc));
    if (pl) { setLevel(pl, p.lv, 0); log("dungeon", a, pl, { setLv: p.lv }); return `${nameOf(pl)} → Lv ${levelOf(pl)}`; }
    const r = lv.byAcc[String(p.acc)]; if (!r) return err("ไม่พบผู้เล่น");
    r.lv = int(p.lv, 1, maxLv(), 1); r.exp = 0; save("levels"); return `${r.name} → Lv ${r.lv} (ออฟไลน์)`;
  },
  // ⚙️ ตั้งค่า
  settings(a, p) {
    const e = need(a, "dunSettings"); if (e) return e;
    const s = settings;
    for (const [k, lo, hi] of [["maxMobs", 1, 1000], ["spawnRangeM", 0, 500], ["idleDespawnSec", 10, 86400], ["minSharePct", 0, 100], ["expMult", 0, 100], ["hpPerLevel", 0, 1000], ["dmgPerLevelPct", 0, 100], ["dmgCapPct", 0, 1000]]) if (p[k] !== undefined) s[k] = num(p[k], lo, hi, s[k]);
    for (const k of ["hpOn", "dmgOn", "groundOn", "pickSound", "gameDropOff", "autoLoot"]) if (p[k] !== undefined) s[k] = !!p[k];
    for (const [k, lo, hi] of [["groundSec", 5, 600], ["ownerSec", 0, 600], ["pickRangeM", 0.5, 10], ["dropZCm", -500, 500]]) if (p[k] !== undefined) s[k] = num(p[k], lo, hi, s[k]);
    if (p.beam !== undefined && ["game", "fx", "none"].includes(p.beam)) s.beam = p.beam;
    // v1.10.0 🎯 มอนเลือกเป้า + ❤️ หลอดเลือดมอน
    let aggroChanged = false;
    for (const [k, lo, hi] of [["aggroM", 1, 200], ["leashM", 5, 500], ["bossAggroM", 1, 200], ["bossLeashM", 5, 500]]) if (p[k] !== undefined) s[k] = num(p[k], lo, hi, s[k]);
    for (const k of ["aggroOn", "healOnReturn"]) if (p[k] !== undefined) { s[k] = !!p[k]; aggroChanged = aggroChanged || k === "aggroOn"; }
    if (p.mobTeam !== undefined) { const t = String(p.mobTeam || "").trim(); if (!TEAM_RE.test(t)) return err("ชื่อทีมใช้ได้แค่ A–Z และ _ (เช่น Goblin)"); s.mobTeam = t; aggroChanged = true; }
    if (p.mobHp) { const m = p.mobHp, o = s.mobHp; s.mobHp = { on: m.on !== undefined ? !!m.on : o.on, bossOnly: m.bossOnly !== undefined ? !!m.bossOnly : o.bossOnly, numbers: m.numbers !== undefined ? !!m.numbers : o.numbers, rangeM: m.rangeM !== undefined ? num(m.rangeM, 5, 100, 30) : o.rangeM, zCm: m.zCm !== undefined ? num(m.zCm, -500, 500, 0) : o.zCm }; lastMobs.clear(); }
    if (aggroChanged) aggroAll();
    if (p.beamFx !== undefined) { if (p.beamFx && !isGamePath(p.beamFx)) return err("path ต้องขึ้นต้นด้วย /Game/"); s.beamFx = String(p.beamFx || "").slice(0, 300); }
    if (p.pickRangeM !== undefined) pushDrops();
    if (p.bar) { const b = p.bar; s.bar = { on: b.on !== undefined ? !!b.on : s.bar.on, widthPct: b.widthPct !== undefined ? num(b.widthPct, 10, 100, 50) : s.bar.widthPct, bottomPx: b.bottomPx !== undefined ? num(b.bottomPx, 0, 600, 8) : s.bar.bottomPx, text: b.text !== undefined ? !!b.text : s.bar.text }; }
    if (p.maxLevel !== undefined) { const n = int(p.maxLevel, 2, 999, 50); const t = s.expTable.slice(0, n - 1); while (t.length < n - 1) t.push(t.length ? t[t.length - 1] + 100 : 500); s.expTable = t; s.maxLevel = n; }
    if (p.expRow) { const i = int(p.expRow.lv, 1, s.maxLevel - 1, 1) - 1; s.expTable[i] = int(p.expRow.need, 1, 1e9, 500); }
    if (p.expFill) { const st = int(p.expFill.start, 1, 1e9, 500), inc = int(p.expFill.step, 0, 1e9, 100); s.expTable = Array.from({ length: s.maxLevel - 1 }, (_, i) => st + i * inc); }
    save("settings");
    for (const pl of all()) { applyPerks(pl); pushMe(pl); }
    return "บันทึกแล้ว";
  },
};
// 🎨 โมเดลบนพื้นแยกตามไอเทม (path ว่าง = กลับเป็นค่าเริ่ม)
ADMIN.dropModel = (a, p) => {
  const e = need(a, "dunManage"); if (e) return e;
  const id = String(p.item || "").slice(0, 60); if (!id) return err("ไม่พบไอเทม");
  if (!settings.dropModels || typeof settings.dropModels !== "object") settings.dropModels = {};
  const cur = settings.dropModels[id] || {};
  if (p.path !== undefined) { if (p.path && !isGamePath(p.path)) return err("path ต้องขึ้นต้นด้วย /Game/ เช่น /Game/…/SM_X.SM_X"); cur.path = String(p.path || "").slice(0, 300); }
  if (p.scale !== undefined) cur.scale = num(p.scale, 0.05, 20, 1);
  if (!cur.path && (cur.scale == null || cur.scale === 1)) delete settings.dropModels[id]; else settings.dropModels[id] = cur;
  save("settings");
  return p.path !== undefined ? (cur.path ? "ตั้งโมเดลแล้ว · ของที่ดรอปครั้งถัดไปจะใช้โมเดลนี้" : "กลับไปใช้โมเดลค่าเริ่มแล้ว") : null;
};
ADMIN.dropTest = (a, p) => {
  const e = need(a, "dunManage"); if (e) return e;
  const at = posOf(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
  const id = String(p.item || MONEY);
  dropOnGround({ name: "ทดสอบ", areaId: at.areaId }, id, 1, a, { x: at.x + 150, y: at.y, z: at.z }, null);
  return "ทิ้งของทดสอบไว้ข้างหน้าแล้ว · กด F เก็บ";
};
// ของดรอป (ทั้งจุดเกิดและบอส)
ADMIN.dropSet = (a, p) => {
  const e = need(a, "dunManage"); if (e) return e;
  const d = findDun(p); if (!d) return err("ไม่พบดันเจียน");
  const s = p.spawn === "boss" ? d.boss : d.spawns.find((x) => x.id === p.spawn); if (!s) return err("ไม่พบจุดเกิด");
  s.drops = cleanDrops(p.drops); save("dungeons");
  return null;
};
/** v1.14.0 ใส่ของดรอปที่แนะนำให้จุดที่เลือก: { keys: ["ดันเจียน|จุดเกิด"] } */
ADMIN.dropRec = (a, p) => {
  const e = need(a, "dunManage"); if (e) return e;
  const want = new Set(Array.isArray(p.keys) ? p.keys.map(String) : []), done = recDrops().rows.filter((r) => want.has(r.key));
  if (!done.length) return err("ยังไม่ได้เลือกจุดเกิด");
  for (const r of done) { const [id, sid] = r.key.split("|"), d = dunById(id); (sid === "boss" ? d.boss : d.spawns.find((x) => x.id === sid)).drops = cleanDrops(r.drops); }
  save("dungeons"); log("dungeon", a, null, { recommendedDrops: done.map((r) => ({ dungeon: r.dun, enemy: r.enemy, drops: r.drops })) });
  return `ใส่ของดรอปที่แนะนำแล้ว ${done.length} จุด`;
};
let warned = false;
function registerWithHost() {
  const api = host();
  if (!api) { if (!warned) console.warn(`[${RES}] ${HOST} v1.9.1+ not found: admin page off`); warned = true; return false; }
  warned = false;
  api.registerPerms(RES, PERMS, "ดันเจียน");
  api.registerPage({ id: PAGE_ID, name: "ดันเจียน", resource: RES, script: `/${RES}/ui/admin-page.js`, style: `/${RES}/ui/admin-page.css`, show: anyPerm, state: pageState,
    act(p, type, data) { const fn = ADMIN[type]; const r = fn ? fn(p, data || {}) : null; refreshSoon(); return r; } });
  return true;
}
let refTimer = null;
const refreshSoon = () => { if (!refTimer) refTimer = setTimeout(() => { refTimer = null; refreshAdmin(); }, 300); };

// ---------------------------------------------------------------------
// API ให้ resource อื่น: Exports.get("sixski-dungeon", "api")
// ---------------------------------------------------------------------
Exports.register("api", {
  version: VERSION,
  /** เลเวลของผู้เล่น */
  levelOf: (p) => levelOf(p),
  /** { lv, exp, need, max } */
  expOf: (p) => { const m = mePayload(p); return { lv: m.lv, exp: m.exp, need: m.need, max: m.max }; },
  /** ให้ EXP (ติดลบ = หัก) · why = ข้อความสั้น ๆ */
  addExp: (p, n, why) => addExp(p, n, why),
  /** v1.7.0 มานาเต็มของผู้เล่นจากตาราง (null = ไม่ได้ตั้ง ใช้ค่าของ sixski-hud) */
  mpOf: (p) => statAt("mp", levelOf(p)),
  /** v1.7.0 เลือดเต็มจากตาราง (null = ไม่ได้ตั้ง) */
  hpOf: (p) => statAt("hp", levelOf(p)),
  /** v1.7.0 ตารางทั้งหมดสำหรับหน้าแอดมิน: { maxLv, set: { hp, mp }, rows: [{ lv, hp, mp, hpSet, mpSet }] } */
  statTable: () => statView(),
  /** v1.7.0 แก้ตาราง: { set: { kind, lv, value|null } } · { fill: { kind, start, step } } · { clear: kind|"all" } */
  setStatTable: (patch, actor) => setStatTable(patch, actor),
});
function statView() {
  const t = settings.statTable, rows = [];
  for (let l = 1; l <= maxLv(); l++) rows.push({ lv: l, hp: statAt("hp", l), mp: statAt("mp", l), hpSet: t.hp[l] != null, mpSet: t.mp[l] != null });
  return { maxLv: maxLv(), max: STAT_MAX, set: JSON.parse(JSON.stringify(t)), rows, hpPerLevel: settings.hpPerLevel, hpOn: settings.hpOn !== false };
}
function setStatTable(patch, actor) {
  try {
    patch = patch || {};
    const t = JSON.parse(JSON.stringify(settings.statTable));
    const kindOk = (k) => k === "hp" || k === "mp";
    if (patch.set) {
      const { kind, lv: l, value } = patch.set;
      if (!kindOk(kind)) return { ok: false, error: "kind ต้องเป็น hp หรือ mp" };
      const L = Math.round(Number(l));
      if (!(L >= 1 && L <= maxLv())) return { ok: false, error: `เลเวลต้องอยู่ระหว่าง 1–${maxLv()}` };
      if (value === null || value === "") delete t[kind][L];
      else { const n = Math.round(Number(value)); if (!(n >= 1 && n <= STAT_MAX)) return { ok: false, error: `ใส่ได้ 1–${STAT_MAX}` }; t[kind][L] = n; }
    }
    if (patch.fill) {
      const { kind, start, step } = patch.fill;
      if (!kindOk(kind)) return { ok: false, error: "kind ต้องเป็น hp หรือ mp" };
      const a = Math.round(Number(start)), b = Number(step);
      if (!(a >= 1 && a <= STAT_MAX) || !Number.isFinite(b)) return { ok: false, error: `ค่าเริ่มต้องอยู่ระหว่าง 1–${STAT_MAX}` };
      t[kind] = {};
      for (let l = 1; l <= maxLv(); l++) t[kind][l] = Math.max(1, Math.min(STAT_MAX, Math.round(a + b * (l - 1))));
    }
    if (patch.clear) { if (patch.clear === "all") { t.hp = {}; t.mp = {}; } else if (kindOk(patch.clear)) t[patch.clear] = {}; }
    settings.statTable = cleanStatTable(t);
    save("settings");
    for (const p of all()) { try { applyPerks(p); } catch (e) { console.error(`[${RES}] applyPerks after table change failed: ${e.message}`); } }
    try { const h = Exports.get("sixski-hud", "api"); if (h && typeof h.refreshMana === "function") h.refreshMana(); } catch (e) { console.error(`[${RES}] sixski-hud refreshMana failed: ${e.message}`); }
    console.log(`[${RES}] HP/MP table changed${actor ? ` by ${nameOf(actor)}` : ""}: hp ${Object.keys(settings.statTable.hp).length} levels, mp ${Object.keys(settings.statTable.mp).length} levels`);
    return { ok: true };
  } catch (e) { console.error(`[${RES}] setStatTable failed: ${e.message}`); return { ok: false, error: e.message }; }
}

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, tickTimer = null, dropTimer = null, refreshTimer = null, aggroTimer = null, mobTimer = null;
function startUp() {
  if (started) return;
  started = true;
  if (!registerWithHost()) { let k = 0; const t = setInterval(() => { if (registerWithHost() || ++k > 30) clearInterval(t); }, 2000); }
  tickTimer = setInterval(() => { try { tick(); } catch (e) { console.warn(`[${RES}] tick: ${e.message}`); } }, 2000);
  dropTimer = setInterval(() => { try { dropTick(); } catch (e) { console.warn(`[${RES}] drops: ${e.message}`); } }, 500);
  aggroTimer = setInterval(() => { try { aggroTick(); } catch (e) { console.warn(`[${RES}] aggro: ${e.message}`); } }, 500);
  mobTimer = setInterval(() => { try { mobHpTick(); } catch (e) { console.warn(`[${RES}] mob hp: ${e.message}`); } }, 250);
  if (refreshTimer) clearInterval(refreshTimer);
  refreshTimer = setInterval(() => { if (started) refreshAdmin(); }, 5000);
  if (!registerLoot()) { let k = 0; const t = setInterval(() => { if (registerLoot()) clearInterval(t); else if (++k > 30) { clearInterval(t); console.error(`[${RES}] Portkey_Bag not found after 60 s: monster loot items are not created`); } }, 2000); }
  for (const p of all()) { pushMe(p); pushEntrances(p); applyPerks(p); }
  console.log(`[${RES}] v${VERSION} ready · ${dun.list.length} dungeon(s) · NPC API ${hasNpcApi() ? "OK" : "MISSING"} · Bag ${bag() ? "OK" : "missing"} · monster AI ${settings.aggroOn !== false ? `on (${settings.aggroM}/${settings.leashM} m)` : "off"} · HP bars ${settings.mobHp.on !== false ? "on" : "off"}`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) { hostApi = null; setTimeout(registerWithHost, 500); }
  if (name === BAG) bagApi = null;
  if (name === "sixski-party") partyApiRef = null;
});
setTimeout(startUp, 2000);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  for (const d of dun.list) clearDungeon(d);
  for (const x of [...ground.values()]) removeDrop(x, false);
  for (const [id, t] of [...testMobs]) { testMobs.delete(id); npcGone(t.n, "หยุด resource"); }
  if (dropTimer) clearInterval(dropTimer);
  if (aggroTimer) { clearInterval(aggroTimer); aggroTimer = null; }
  if (mobTimer) { clearInterval(mobTimer); mobTimer = null; }
  for (const p of all()) { clearPerks(p); send(p, "pkdun:mobs", { list: [] }); }
  saveAllNow();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  if (tickTimer) clearInterval(tickTimer);
  if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
  started = false;
});
