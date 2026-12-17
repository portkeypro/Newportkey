// =====================================================================
// sixski-dungeon (ฝั่งเซิร์ฟเวอร์)  v1.0.0 — ⚔️ ดันเจียน + เลเวล
// ⚔️ ดันเจียน: เขต (กลาง + รัศมี) · จุดเกิดมอน (NPC.create ของ ArcaneMP) · บอส (เกิดตามเวลา) · ทางเข้ากด F วาร์ป
//    มอนเกิดเฉพาะตอนมีผู้เล่นใกล้ · ไม่มีใครนานเกินกำหนด = เก็บมอนทิ้ง (เซิร์ฟไม่หน่วง)
// 🏆 รางวัล: รางวัลปกติของเกม + EXP ของเรา (แบ่งตามดาเมจ) + ของดรอปเข้ากระเป๋า F5 (สุ่มคนได้ตามดาเมจ)
// 📈 เลเวล: ตาราง EXP ต่อเลเวลตั้งเองได้ · เลเวลเพิ่มเลือดสูงสุด / ดาเมจ · เลเวลขั้นต่ำเข้าดันเจียน
// ข้อมูล: data\sixski-dungeon\ (dungeons.json, levels.json, settings.json)
// ทุกคำสั่งของเกมอยู่ใน try: ถ้า ArcaneMP เวอร์ชันนี้ไม่มีคำสั่งไหน จะเขียน log แทนการพัง
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "sixski-dungeon";
const VERSION = "1.0.0";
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
const FILES = { dungeons: path.join(DATA_DIR, "dungeons.json"), levels: path.join(DATA_DIR, "levels.json"), settings: path.join(DATA_DIR, "settings.json") };
const defTable = (n) => Array.from({ length: n - 1 }, (_, i) => 500 + i * 100);
const DEFAULT_SETTINGS = {
  maxMobs: 60,            // มอนสูงสุดทั้งเซิร์ฟ (ทุกดันเจียนรวมกัน)
  spawnRangeM: 60,        // ผู้เล่นอยู่ห่างขอบดันเจียนไม่เกินนี้ = เริ่มเสกมอน
  idleDespawnSec: 120,    // ไม่มีผู้เล่นใกล้นานเท่านี้ = เก็บมอนทิ้ง
  minSharePct: 5,         // ตีไม่ถึง % นี้ของดาเมจทั้งหมด = ไม่ได้รางวัลของเรา
  expMult: 1,             // ตัวคูณ EXP ทั้งเซิร์ฟ (อีเวนต์)
  maxLevel: 50,
  expTable: defTable(50), // expTable[n-1] = EXP เต็มหลอดของ Lv n
  hpOn: true, hpPerLevel: 5,
  dmgOn: true, dmgPerLevelPct: 1, dmgCapPct: 50,
  bar: { on: true, widthPct: 50, bottomPx: 8, text: true },
  enterRangeM: 2.5,
};
const settings = { ...DEFAULT_SETTINGS, ...readJson(FILES.settings, {}) };
settings.bar = { ...DEFAULT_SETTINGS.bar, ...(settings.bar || {}) };
if (!Array.isArray(settings.expTable) || !settings.expTable.length) settings.expTable = defTable(settings.maxLevel || 50);
const dun = readJson(FILES.dungeons, {});
if (!Array.isArray(dun.list)) dun.list = [];
const lv = readJson(FILES.levels, {});
if (!lv.byAcc || typeof lv.byAcc !== "object") lv.byAcc = {};
const timers = {};
const dataOf = (n) => (n === "dungeons" ? dun : n === "levels" ? lv : settings);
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
function bag() { if (!bagApi) { try { bagApi = Exports.get(BAG, "api"); } catch { bagApi = null; } } return bagApi && typeof bagApi.give === "function" ? bagApi : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch { /* ออกไปแล้ว */ } }
const notify = (p, msg, ok = true) => send(p, "pkdun:notify", { msg, ok });
const refreshAdmin = () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const accOf = (p) => String((p && (p.accountId || p.nickname)) || "");
const nameOf = (p) => String((p && p.nickname) || "ผู้เล่น");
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
  const max = r.lv >= maxLv();
  return { lv: r.lv, exp: max ? needOf(r.lv) : r.exp, need: needOf(r.lv), max, bar: settings.bar, enterKey: "f" };
}
const pushMe = (p) => send(p, "pkdun:me", mePayload(p));
// ใส่ EXP (ติดลบได้) · เลื่อนเลเวลอัตโนมัติ · คืน { lv, up }
function addExp(p, n, why) {
  const r = recOf(p); if (!r) return null;
  n = Math.round(Number(n) || 0); if (!n) return { lv: r.lv, up: 0 };
  const before = r.lv;
  r.exp += n;
  while (r.lv < maxLv() && r.exp >= needOf(r.lv)) { r.exp -= needOf(r.lv); r.lv++; }
  while (r.exp < 0 && r.lv > 1) { r.lv--; r.exp += needOf(r.lv); }
  if (r.exp < 0) r.exp = 0;
  if (r.lv >= maxLv()) r.exp = Math.min(r.exp, needOf(r.lv));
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
  if (settings.hpOn !== false && typeof p.setMaxHealth === "function") {
    let base = baseHp.get(p.id);
    if (!base) { let m = 0; try { m = Number(p.maxHealth) || 0; } catch { m = 0; } if (m > 0) { base = m; baseHp.set(p.id, m); } }
    if (base) { try { p.setMaxHealth(Math.round(base + num(settings.hpPerLevel, 0, 1000, 5) * (l - 1))); } catch (e) { dbg("setMaxHealth:", e.message); } }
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
// ดันเจียน: มอนที่เกิดอยู่
// ---------------------------------------------------------------------
const live = new Map();  // npcId -> { d, slot ("s:<spawnId>" | "boss"), enemy, npc, dmg: Map(playerId -> amount), at }
const slots = new Map(); // "<dunId>:<slot>" -> { next: เวลาเกิดได้อีก, ids: Set(npcId) }
const idleSince = new Map(); // dunId -> เวลาที่ไม่มีผู้เล่นใกล้
const slotOf = (d, s) => { const k = `${d.id}:${s}`; let v = slots.get(k); if (!v) { v = { next: 0, ids: new Set() }; slots.set(k, v); } return v; };
const npcIdOf = (n) => { for (const k of ["id", "networkId", "netId"]) { try { const v = n && n[k]; if (v != null && Number.isFinite(Number(v))) return Number(v); } catch { /* ไม่มี */ } } return null; };
function npcGone(n) { for (const m of ["destroy", "despawn", "remove"]) { try { if (n && typeof n[m] === "function") { n[m](); return true; } } catch { /* ลองอันถัดไป */ } } return false; }
function npcPos(e) { try { const p = e.npc && e.npc.position; if (p && Number.isFinite(Number(p.x))) return { x: +p.x, y: +p.y, z: +p.z }; } catch { /* ไม่มี */ } return null; }
function spawnOne(d, slot, def, at) {
  if (!hasNpcApi()) return { error: "เซิร์ฟไม่มี NPC.create" };
  if (live.size >= int(settings.maxMobs, 1, 1000, 60)) return { error: "มอนเต็มทั้งเซิร์ฟแล้ว (ตั้งค่า › มอนสูงสุด)" };
  const r = slot === "boss" ? 0 : 250;
  const a = Math.random() * Math.PI * 2, rr = Math.random() * r;
  let n = null;
  try { n = NPC.create(def.enemy, { x: at.x + Math.cos(a) * rr, y: at.y + Math.sin(a) * rr, z: at.z, yaw: at.yaw || 0, disposition: "hostile" }); }
  catch (e) { dbg(`NPC.create ${def.enemy}:`, e.message); return { error: `เสก ${def.enemy} ไม่ได้: ${e.message}` }; }
  if (!n) return { error: `เสก ${def.enemy} ไม่ได้` };
  const id = npcIdOf(n);
  if (id == null) { npcGone(n); return { error: "อ่าน id ของมอนไม่ได้" }; }
  try { if (def.scale && def.scale !== 1 && typeof n.setScale === "function") n.setScale(def.scale); } catch (e) { dbg("setScale:", e.message); }
  try { if (def.dmgMult && def.dmgMult !== 1 && typeof n.setDamageGivenMultiplier === "function") n.setDamageGivenMultiplier(def.dmgMult); } catch (e) { dbg("dmgMult:", e.message); }
  try { if (def.hpMult && def.hpMult !== 1 && typeof n.setDamageTakenMultiplier === "function") n.setDamageTakenMultiplier(1 / def.hpMult); } catch (e) { dbg("hpMult:", e.message); }
  try { if (at.areaId && at.areaId !== "Overland" && typeof n.setVirtualWorld === "function") n.setVirtualWorld(0, at.areaId); } catch { /* ไม่เป็นไร */ }
  live.set(id, { d: d.id, slot, enemy: def.enemy, npc: n, dmg: new Map(), at: Date.now() });
  slotOf(d, slot).ids.add(id);
  return { id };
}
function clearDungeon(d) {
  let n = 0;
  for (const [id, e] of [...live]) if (e.d === d.id) { npcGone(e.npc); live.delete(id); n++; }
  for (const [k, v] of slots) if (k.startsWith(d.id + ":")) v.ids.clear();
  return n;
}
function playersNear(d, extraM) {
  const out = [];
  for (const p of all()) { const at = posOf(p); if (at && sameArea(at, d) && dist2(at, d) <= (d.radiusM + extraM) * 100) out.push(p); }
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
    if (b) { try { const h = Number(b.npc.health), m = Number(b.npc.maxHealth); if (m > 0) hp = Math.max(0, Math.min(100, Math.round((h / m) * 100))); } catch { /* ไม่มี */ } }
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
function entrancesData() {
  const L = propsLook();
  const list = [];
  for (const d of dun.list) if (d.on !== false) for (const e of d.entrances || []) list.push({ id: e.id, dun: d.id, name: d.name, icon: d.icon || "⚔️", minLv: d.minLevel || 0, x: e.x, y: e.y, z: e.z, areaId: e.areaId });
  return { list, range: num(settings.enterRangeM, 1, 20, 2.5), look: { rangeM: L && Number.isFinite(Number(L.dun)) ? Number(L.dun) : 40, fade: L && Number.isFinite(Number(L.fade)) ? Number(L.fade) : 50 } };
}
const pushEntrances = (p) => { const d = entrancesData(); if (p) send(p, "pkdun:entrances", d); else for (const pl of all()) send(pl, "pkdun:entrances", d); };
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
  } catch (err) { dbg("npcDamaged:", err.message); }
});
function pickWeighted(list) { const t = list.reduce((s, x) => s + x.w, 0); let r = Math.random() * t; for (const x of list) { r -= x.w; if (r <= 0) return x; } return list[list.length - 1]; }
Events.on("npcDied", (npcId, enemyId, killerId, damagerIds) => {
  try {
    const e = live.get(Number(npcId)); if (!e) return;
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
    const got = [];
    for (const [pid, sh] of share) {
      const p = byId(pid); if (!p || sh < minShare) continue;
      if (levelOf(p) < (d.minLevel || 0)) { notify(p, `${d.name}: ต้อง Lv ${d.minLevel}+ ถึงได้ EXP และของดรอป`, false); continue; }
      got.push({ p, w: sh });
    }
    if (!got.length) return;
    const wsum = got.reduce((s, x) => s + x.w, 0);
    // EXP ตามสัดส่วน
    const exp = (def.exp || 0) * num(settings.expMult, 0, 100, 1);
    if (exp > 0) for (const g of got) addExp(g.p, Math.max(1, Math.round((exp * g.w) / wsum)), isBoss ? "boss" : "mob");
    // ของดรอป: ทอยทีละรายการ · สุ่มคนได้ตามดาเมจ · กระเป๋าเต็ม = คนถัดไป
    const B = bag();
    for (const dr of def.drops || []) {
      if (Math.random() * 100 >= dr.chance) continue;
      const n = dr.min + Math.floor(Math.random() * (dr.max - dr.min + 1));
      const pool = got.slice();
      while (pool.length) {
        const g = pickWeighted(pool); pool.splice(pool.indexOf(g), 1);
        if (dr.item === MONEY) { if (B && typeof B.addMoney === "function") { try { B.addMoney(g.p, n, `ดันเจียน ${d.name}`); notify(g.p, `💰 +${n} ${B.currency ? B.currency() : ""} (${d.name})`); } catch (err) { dbg("addMoney:", err.message); } } break; }
        if (!B) break;
        let r = null; try { r = B.give(g.p, dr.item, n); } catch (err) { r = { ok: false, msg: err.message }; }
        if (r && r.ok) { const it = (typeof B.items === "function" ? B.items() : []).find((x) => x.id === dr.item); notify(g.p, `🎁 ได้ ${it ? `${it.icon} ${it.label}` : dr.item} ×${n}`); break; }
        notify(g.p, "กระเป๋าเต็ม · ของดรอปไปให้คนอื่น", false);
      }
    }
    if (isBoss) {
      for (const g of got) send(g.p, "pkdun:cleared", { name: d.name, boss: d.boss.name || d.boss.enemy });
      log("dungeon", got[0].p, null, { boss: d.boss.enemy, dungeon: d.name, players: got.length });
    }
  } catch (err) { dbg("npcDied:", err.message); }
});

// ---------------------------------------------------------------------
// ผู้เล่น
// ---------------------------------------------------------------------
Events.onClient("pkdun:hello", (p) => { pushMe(p); pushEntrances(p); applyPerks(p); lastStatus.delete(p.id); });
Events.onClient("pkdun:enter", (p, data) => {
  const d0 = parseD(data);
  const d = dun.list.find((x) => (x.entrances || []).some((e) => e.id === d0.id)); if (!d || d.on === false) return notify(p, "ไม่พบทางเข้านี้", false);
  const e = d.entrances.find((x) => x.id === d0.id), at = posOf(p);
  if (!at || !sameArea(at, e) || dist2(at, e) > (num(settings.enterRangeM, 1, 20, 2.5) + 2) * 100) return notify(p, "อยู่ไกลทางเข้าเกินไป", false);
  if (levelOf(p) < (d.minLevel || 0)) return notify(p, `ต้อง Lv ${d.minLevel} ขึ้นไป (ตอนนี้ Lv ${levelOf(p)})`, false);
  const s = d.start || d;
  try { p.teleport(s.x, s.y, s.z, { snapToGround: true }); } catch (err) { return notify(p, `วาร์ปไม่ได้: ${err.message}`, false); }
  notify(p, `⚔️ เข้าสู่ ${d.name}`);
});
Events.on("playerDisconnect", (p) => { baseHp.delete(p.id); lastStatus.delete(p.id); });

// ---------------------------------------------------------------------
// หน้าแอดมิน ⚔️ ดันเจียน
// ---------------------------------------------------------------------
const PERMS = [["dunManage", "จัดการดันเจียน (สร้าง / จุดเกิด / บอส / ดรอป / ทางเข้า)"], ["dunLevels", "ให้ / หัก EXP · ตั้งเลเวลผู้เล่น"], ["dunSettings", "ตั้งค่าดันเจียน + ตาราง EXP + พลังจากเลเวล"]];
const anyPerm = (p) => PERMS.some(([k]) => can(p, k));
const err = (m) => ({ error: m });
const need = (p, k) => (can(p, k) ? null : err("คุณไม่มีสิทธิ์"));
function pageState(p, opts) {
  if (!anyPerm(p)) return null;
  const at = posOf(p), B = bag();
  const dm = (o) => (at && o && sameArea(at, o) ? Math.round(dist2(at, o) / 10) / 10 : null);
  const q = String((opts && opts.q) || "").toLowerCase();
  const online = new Set(all().map(accOf));
  const levels = Object.entries(lv.byAcc).map(([acc, r]) => ({ acc, name: r.name, lv: r.lv, exp: r.exp, need: needOf(r.lv), on: online.has(acc) }))
    .filter((r) => !q || String(r.name).toLowerCase().includes(q)).sort((a, b) => b.on - a.on || b.lv - a.lv || b.exp - a.exp).slice(0, 150);
  return {
    version: VERSION, npcApi: hasNpcApi(), bag: !!B, currency: B && typeof B.currency === "function" ? B.currency() : "ซิกเกิ้ล",
    perms: Object.fromEntries(PERMS.map(([k]) => [k, can(p, k)])),
    list: dun.list.map((d) => ({ ...d, d: dm(d), st: statusFor(d), spawns: d.spawns.map((s) => ({ ...s, icon: iconOf(s.enemy), alive: slotOf(d, "s:" + s.id).ids.size, d: dm(s) })), boss: d.boss ? { ...d.boss, icon: iconOf(d.boss.enemy), d: dm(d.boss) } : null, entrances: (d.entrances || []).map((e) => ({ ...e, d: dm(e) })) })).sort((a, b) => (a.d == null) - (b.d == null) || (a.d || 0) - (b.d || 0)),
    groups: ENEMY_GROUPS, items: B && typeof B.items === "function" ? B.items().map((x) => ({ id: x.id, label: x.label, icon: x.icon })) : [],
    settings, levels, maxLv: maxLv(), live: live.size,
  };
}
function findDun(p) { const d = dunById(String(p.id || p.dun || "")); return d; }
function placeAt(actor) { const at = posOf(actor); return at ? { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), yaw: Math.round(at.yaw), areaId: at.areaId } : null; }
const ADMIN = {
  dunAdd(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    const at = placeAt(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    const d = { id: "d" + newId(), name: clip(p.name, 30) || "ดันเจียนใหม่", icon: "⚔️", ...at, radiusM: 40, on: true, minLevel: 0, spawns: [], boss: null, entrances: [], start: { ...at } };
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
    if (p.center) { const at = placeAt(a); if (at) Object.assign(d, { x: at.x, y: at.y, z: at.z, areaId: at.areaId }); }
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
  dunGoto(a, p) { if (!can(a, "dunManage")) return err("คุณไม่มีสิทธิ์"); const t = p.spawn ? (findDun(p) || { spawns: [] }).spawns.find((s) => s.id === p.spawn) : p.boss ? (findDun(p) || {}).boss : p.ent ? ((findDun(p) || {}).entrances || []).find((x) => x.id === p.ent) : findDun(p); if (!t) return err("ไม่พบ"); try { a.teleport(t.x, t.y, t.z, { snapToGround: true }); } catch (x) { return err(x.message); } return null; },
  dunTest(a, p) {
    const e = need(a, "dunManage"); if (e) return e;
    const d = findDun(p); if (!d) return err("ไม่พบดันเจียน");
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
    setTimeout(() => npcGone(n), 60000);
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
    if (p.spawn === "boss") { for (const [id, x] of [...live]) if (x.d === d.id && x.slot === "boss") { npcGone(x.npc); live.delete(id); } d.boss = null; }
    else { for (const [id, x] of [...live]) if (x.d === d.id && x.slot === "s:" + p.spawn) { npcGone(x.npc); live.delete(id); } d.spawns = d.spawns.filter((x) => x.id !== p.spawn); }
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
    d.entrances.push({ id: "e" + newId(), x: at.x, y: at.y, z: at.z, areaId: at.areaId }); save("dungeons"); pushEntrances();
    return "เพิ่มป้ายทางเข้าแล้ว (กด F วาร์ปไปจุดเริ่มของดันเจียน)";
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
    for (const [k, lo, hi] of [["maxMobs", 1, 1000], ["spawnRangeM", 0, 500], ["idleDespawnSec", 10, 86400], ["minSharePct", 0, 100], ["expMult", 0, 100], ["hpPerLevel", 0, 1000], ["dmgPerLevelPct", 0, 100], ["dmgCapPct", 0, 1000], ["enterRangeM", 1, 20]]) if (p[k] !== undefined) s[k] = num(p[k], lo, hi, s[k]);
    for (const k of ["hpOn", "dmgOn"]) if (p[k] !== undefined) s[k] = !!p[k];
    if (p.bar) { const b = p.bar; s.bar = { on: b.on !== undefined ? !!b.on : s.bar.on, widthPct: b.widthPct !== undefined ? num(b.widthPct, 10, 100, 50) : s.bar.widthPct, bottomPx: b.bottomPx !== undefined ? num(b.bottomPx, 0, 600, 8) : s.bar.bottomPx, text: b.text !== undefined ? !!b.text : s.bar.text }; }
    if (p.maxLevel !== undefined) { const n = int(p.maxLevel, 2, 999, 50); const t = s.expTable.slice(0, n - 1); while (t.length < n - 1) t.push(t.length ? t[t.length - 1] + 100 : 500); s.expTable = t; s.maxLevel = n; }
    if (p.expRow) { const i = int(p.expRow.lv, 1, s.maxLevel - 1, 1) - 1; s.expTable[i] = int(p.expRow.need, 1, 1e9, 500); }
    if (p.expFill) { const st = int(p.expFill.start, 1, 1e9, 500), inc = int(p.expFill.step, 0, 1e9, 100); s.expTable = Array.from({ length: s.maxLevel - 1 }, (_, i) => st + i * inc); }
    save("settings");
    for (const pl of all()) { applyPerks(pl); pushMe(pl); }
    if (p.enterRangeM !== undefined) pushEntrances();
    return "บันทึกแล้ว";
  },
};
// ของดรอป (ทั้งจุดเกิดและบอส)
ADMIN.dropSet = (a, p) => {
  const e = need(a, "dunManage"); if (e) return e;
  const d = findDun(p); if (!d) return err("ไม่พบดันเจียน");
  const s = p.spawn === "boss" ? d.boss : d.spawns.find((x) => x.id === p.spawn); if (!s) return err("ไม่พบจุดเกิด");
  s.drops = cleanDrops(p.drops); save("dungeons");
  return null;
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
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, tickTimer = null;
function startUp() {
  if (started) return;
  started = true;
  if (!registerWithHost()) { let k = 0; const t = setInterval(() => { if (registerWithHost() || ++k > 30) clearInterval(t); }, 2000); }
  tickTimer = setInterval(() => { try { tick(); } catch (e) { console.warn(`[${RES}] tick: ${e.message}`); } }, 2000);
  setInterval(() => { if (started) refreshAdmin(); }, 5000);
  for (const p of all()) { pushMe(p); pushEntrances(p); applyPerks(p); }
  console.log(`[${RES}] v${VERSION} ready · ${dun.list.length} dungeon(s) · NPC API ${hasNpcApi() ? "OK" : "MISSING"} · Bag ${bag() ? "OK" : "missing"}`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) { hostApi = null; setTimeout(registerWithHost, 500); }
  if (name === BAG) bagApi = null;
});
setTimeout(startUp, 2000);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  for (const d of dun.list) clearDungeon(d);
  for (const p of all()) clearPerks(p);
  saveAllNow();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  if (tickTimer) clearInterval(tickTimer);
  started = false;
});
