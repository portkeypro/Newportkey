// =====================================================================
// SIXSKI_Admin (ฝั่งเซิร์ฟเวอร์)  v1.9.1  สำหรับ ArcaneMP (Hogwarts Legacy)
// เมนูแอดมินลัด กด Home เปิด/ปิด
// - ยศ: ระบบยศของตัวเอง (Head_Admin + ยศที่ Head สร้าง) · ไฟล์ data\sixski-admin\ranks.json
// - ข้อมูล: data\sixski-admin\config.json, ranks.json, bans.json
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "sixski-admin";
const VERSION = "1.39.0";

// ---------------------------------------------------------------------
// ที่เก็บไฟล์
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี __dirname */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const dir of tries) if (fs.existsSync(path.join(dir, "package.json"))) return dir;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const DATA_DIR = path.join(path.resolve(RES_DIR, "..", ".."), "data", RES);
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return fallback; } }
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, file);
}
const CONFIG_FILE = path.join(DATA_DIR, "config.json");
// v1.10.0 ความปลอดภัย: Discord webhook + ตัวเฝ้าระวังโกง (ไฟล์ data/sixski-admin/security.json)
const { createSecurity } = require(path.join(RES_DIR, "server", "security.js"));
const { createSnapshots } = require(path.join(RES_DIR, "server", "snapshots.js"));
// v1.23.0 Log รายวันให้หน้า Log ของเว็บ (data/sixski-admin/log/)
const SL = require(path.join(RES_DIR, "server", "serverlog.js"));
const WX = require(path.join(RES_DIR, "server", "weather.js"));
const slog = SL.createServerLog({ dir: path.join(DATA_DIR, "log"), res: RES });
const snaps = createSnapshots({ dataRoot: path.dirname(DATA_DIR), keep: 10, err: (m) => console.error(m) });
// v1.11.9 คืนค่าแล้วรอระบบ stop / start: เขียนไฟล์ชุดที่คืนซ้ำหลังระบบเขียนค่าเก่าตอนปิด
let lastRestore = null;
const snapData = () => ({ list: snaps.list(), keep: 10, pending: snaps.pendingList(), restored: lastRestore });
function pushSnaps() { for (const p of allPlayers()) if (isHead(p)) sendData(p, "snaps", snapData()); }
function tellHeads(msg, ok) { for (const p of allPlayers()) if (isHead(p)) notify(p, msg, ok); }
Events.on("resourceStop", (name) => {
  if (!snaps.isPending(name)) return;
  const done = () => {
    try {
      const r = snaps.afterStop(name);
      if (!r) return;
      console.log(`[${RES}] restore: ${name} stopped, wrote ${r.count} restored file(s)${r.failed.length ? ` - FAILED: ${r.failed.join(", ")}` : ""} - now start ${name}`);
      if (name !== RES) { tellHeads(r.failed.length ? `คืนค่า ${name}: เขียนไม่ได้ ${r.failed.length} ไฟล์ (ดู console)` : `คืนค่า ${name}: เขียนไฟล์แล้ว · start ${name} ได้เลย`, !r.failed.length); pushSnaps(); }
    } catch (e) { console.error(`[${RES}] restore after stop ${name} failed: ${e.message}`); }
  };
  // ตัวเองปิด: เขียนเลย (ปิดแล้วตั้งเวลาไม่ได้) · ระบบอื่น: รอให้มันเขียนไฟล์ตอนปิดเสร็จก่อน
  if (name === RES) done(); else setTimeout(done, 0);
});
Events.on("resourceStart", (name) => {
  try {
    const r = snaps.onStart(name);
    if (!r) return;
    if (r.done) { console.log(`[${RES}] restore: ${name} started with the restored settings`); tellHeads(`คืนค่า ${name} ครบแล้ว ✅`); }
    else {
      console.error(`[${RES}] restore: ${name} started before the restored files were written (restart too fast?) - it still has the OLD settings. stop ${name}, then start ${name}`);
      tellHeads(`คืนค่า ${name} ยังไม่ติด: เปิดเร็วเกินไป · พิมพ์ stop ${name} แล้วค่อย start ${name} อีกครั้ง`, false);
    }
    pushSnaps();
  } catch (e) { console.error(`[${RES}] restore check on start ${name} failed: ${e.message}`); }
});
const sec = createSecurity({
  dataDir: DATA_DIR, res: RES, log: (m) => console.log(m), err: (m) => console.error(m),
  fetchFn: typeof fetch === "function" ? (...a) => fetch(...a) : null,
  timers: { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (h) => clearTimeout(h) },
});
const BANS_FILE = path.join(DATA_DIR, "bans.json");
const DEFAULT_CONFIG = {
  // (เลิกใช้ตั้งแต่ v1.3.0) รายชื่อเดิม ถูกย้ายไปเป็นยศ Admin ใน ranks.json ตอนเปิดครั้งแรก
  admins: [],
  // ปุ่มเปิดเมนู: home, pageup, pagedown, insert, delete, end, f1-f12, a-z ...
  key: "home",
};
if (!fs.existsSync(CONFIG_FILE)) writeJson(CONFIG_FILE, DEFAULT_CONFIG);
const config = { ...DEFAULT_CONFIG, ...readJson(CONFIG_FILE, DEFAULT_CONFIG) };
if (!Array.isArray(config.admins)) config.admins = [];
config.key = String(config.key || "home").toLowerCase();
const bans = readJson(BANS_FILE, {}); // { accountId: { name, reason, by, at, ids?: { steam, epic, hw, ip }, alts?: [accountId] } }
// v1.9.2 ตำแหน่งหน้าต่างเมนูที่ลากไว้ (% ของจอ) ต่อบัญชี
const UIPOS_FILE = path.join(DATA_DIR, "uipos.json");
const uiPos = readJson(UIPOS_FILE, {});
let uiPosTimer = null;
// v1.9.9 ตำแหน่ง / ขนาด / ซูม / ย่อเก็บ ของหน้าต่าง ADMIN ต่อบัญชี · คืน null = ค่าเริ่มต้นทั้งหมด
function cleanWin(d) {
  if (!d || typeof d !== "object") return null;
  const n = (v, lo, hi) => { const x = Number(v); return v != null && v !== "" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : null; };
  const o = {};
  const x = n(d.x, 0, 100), y = n(d.y, 0, 100);
  if (x != null && y != null) { o.x = Math.round(x * 10) / 10; o.y = Math.round(y * 10) / 10; }
  const w = n(d.w, 640, 4000), h = n(d.h, 420, 3000);
  if (w != null && h != null) { o.w = Math.round(w); o.h = Math.round(h); }
  const z = n(d.zoom, 70, 130); if (z != null && Math.round(z) !== 100) o.zoom = Math.round(z / 10) * 10;
  if (d.mini === true) o.mini = true;
  if (d.dark === true) o.dark = true; // v1.16.0 โหมดมืด
  return Object.keys(o).length ? o : null;
}
const saveUiPos = () => { if (uiPosTimer) return; uiPosTimer = setTimeout(() => { uiPosTimer = null; try { writeJson(UIPOS_FILE, uiPos); } catch (e) { console.warn(`[${RES}] uipos: ${e.message}`); } }, 1500); };
// v1.11.8 ปิด / restart resource ภายใน 1.5 วินาทีหลังลากหรือปรับขนาด = เขียนไฟล์ทันที (เดิมค่าล่าสุดหาย)
Events.on("resourceStop", (name) => {
  if (name !== RES || !uiPosTimer) return;
  clearTimeout(uiPosTimer); uiPosTimer = null;
  try { writeJson(UIPOS_FILE, uiPos); } catch (e) { console.error(`[${RES}] uipos flush failed: ${e.message}`); }
});
const saveBans = () => { try { writeJson(BANS_FILE, bans); } catch (e) { console.error(`[${RES}] save bans failed: ${e.message}`); } };
const saveConfig = () => { try { writeJson(CONFIG_FILE, config); } catch (e) { console.error(`[${RES}] save config failed: ${e.message}`); } };

// ---------------------------------------------------------------------
// ยศและสิทธิ์ (v1.3.0) — ระบบยศของ sixski-admin เอง
// - Head_Admin: ยศสูงสุด ใช้ได้ทุกอย่าง ตั้งจาก console เท่านั้น (sixski-head <ID>)
// - ยศอื่น: Head สร้าง/เรียง/ติ๊กสิทธิ์ได้ในเมนู 👑 จัดการยศ
// - สิทธิ์ = "<resource>.<ฟังก์ชัน>" · resource อื่นเพิ่มสิทธิ์ของตัวเองได้ด้วย api.registerPerms
// - ไฟล์: data\sixski-admin\ranks.json
// ---------------------------------------------------------------------
const RANKS_FILE = path.join(DATA_DIR, "ranks.json");
const HEAD = { id: "head", name: "Head_Admin", color: "#b8860b" };
const COLORS = ["#b8860b", "#7a2e1c", "#a0522d", "#2f5d3a", "#2c4a6e", "#5b3a75", "#8a6d1f", "#3d3d3d"];

// ทะเบียนฟังก์ชัน: key -> { key, resource, id, label, group }
// group = ชื่อหัวข้อย่อยในไฟล์เดียวกัน (ไม่ใส่ = ใช้ชื่อไฟล์)
const registry = new Map();
const FRIENDLY = { [RES]: "เมนูแอดมิน" };
function registerPerms(resource, list, group) {
  resource = String(resource || "").trim();
  if (!resource) return 0;
  let n = 0;
  for (const item of list || []) {
    const id = String(Array.isArray(item) ? item[0] : item && item.id || "").trim();
    const label = String(Array.isArray(item) ? item[1] : item && item.label || id).trim();
    const grp = String((Array.isArray(item) ? item[2] : item && item.group) || group || "").trim();
    if (!id) continue;
    const key = `${resource}.${id}`;
    if (!registry.has(key)) n++;
    registry.set(key, { key, resource, id, label: label || id, group: grp });
  }
  return n;
}
// ฟังก์ชันของเมนูนี้
const SETTINGS_GROUP = "ตั้งค่าเซิร์ฟ";
const OWN = [
  ["dash", "แดชบอร์ด + คำสั่งผู้เล่นทั้งหมด (ไม่ติ๊ก = ทำได้แค่ 6 อย่างแบบ Helper)"],
  ["revive", "ช่วยชีวิต (ตอนสลบ)"], ["heal", "เติมเลือด"], ["needs", "ฟื้นฟู (อาหาร + น้ำ)"],
  ["godmode", "อมตะ"], ["invisible", "ล่องหน"], ["fly", "บิน"],
  ["warp", "วาร์ป"], ["goto", "ไปหาผู้เล่น"], ["bring", "ดึงผู้เล่นมาหา"],
  ["kick", "เตะ"], ["ban", "แบน / ปลดแบน"], ["warn", "เตือนผู้เล่น (ใบเตือน)"], ["announce", "ประกาศ"],
  ["time", "เวลา", SETTINGS_GROUP], ["weather", "สภาพอากาศ", SETTINGS_GROUP], ["season", "ฤดู", SETTINGS_GROUP], ["tags", "ป้ายบนหัว", SETTINGS_GROUP], ["voices", "เสียงพูดของเกม", SETTINGS_GROUP],
  ["needsCfg", "ตั้งค่าสถานะตัวละคร (อาหาร น้ำ มานา HUD)", SETTINGS_GROUP],
  ["security", "ความปลอดภัย (Discord · ระบบเฝ้าระวัง)", SETTINGS_GROUP], // v1.10.0
];
registerPerms(RES, OWN);
// v1.13.0 📷 กล้องผู้กำกับของ latchDirector (/director) ให้สิทธิ์ผ่านหน้าสิทธิ์ยศ (ตามยศ + รายคน) · /photo ใช้ได้ทุกคนเหมือนเดิม
const DIRECTOR = "latchDirector", DIRECTOR_KEY = `${DIRECTOR}.director`;
FRIENDLY[DIRECTOR] = "📷 กล้อง";
registerPerms(DIRECTOR, [["director", "กล้องผู้กำกับ (/director)"]]);
const own = (what) => `${RES}.${what}`;

// v1.34.0 คนที่ไม่มีสิทธิ์ dash (เช่น Helper) ทำกับผู้เล่นได้แค่ 6 อย่างนี้ · สิทธิ์ใน FULL_ONLY ใช้ไม่ได้แม้ติ๊กไว้
const HELPER_ACTS = ["revive", "heal", "goto", "bring", "warn", "kick"];
const FULL_ONLY = new Set([...["needs", "ban", "godmode", "invisible", "fly"].map(own), "Portkey_Bag.items", "Portkey_Bag.money", "Portkey_Bag.viewBag", "Portkey_Mic.manage"]);
let rk = readJson(RANKS_FILE, null);
let migrated = false, firstRun = false;
if (!rk || typeof rk !== "object") {
  firstRun = true;
  // ครั้งแรก: สร้างยศ Admin (ทุกปุ่มของเมนูนี้) และย้ายแอดมินเดิมใน config.json มาเป็น Admin
  rk = { ranks: [{ id: "admin", name: "Admin", color: "#7a2e1c", perms: OWN.map(([k]) => own(k)) }], members: {}, topics: [], topicOf: {} };
  for (const acc of config.admins || []) rk.members[String(acc)] = { rank: "admin", name: "" };
  migrated = true;
}
rk.ranks = Array.isArray(rk.ranks) ? rk.ranks.filter((r) => r && r.id && r.id !== HEAD.id) : [];
rk.members = rk.members && typeof rk.members === "object" ? rk.members : {};
rk.topics = Array.isArray(rk.topics) ? rk.topics : [];
rk.topicOf = rk.topicOf && typeof rk.topicOf === "object" ? rk.topicOf : {};
for (const r of rk.ranks) { r.perms = Array.isArray(r.perms) ? r.perms : []; r.color = r.color || COLORS[1]; }
if (!rk.v || rk.v < 14) { rk.v = 14; migrated = true; }
// v1.32.0 ลบหน้ากิจกรรมแอดมิน: เอาสิทธิ์ที่ไม่ใช้แล้วออกจากยศ
for (const r of rk.ranks) if (r.perms.includes(`${RES}.logs`)) { r.perms = r.perms.filter((p) => p !== `${RES}.logs`); migrated = true; }
// อัปเกรดเป็น v1.5.0: "ฟื้นฟู" เดิม -> ฮีล · มีวาร์ป -> ได้ ไปหา + ดึงมา
if (rk.v < 15) {
  for (const r of rk.ranks) {
    const has = (k) => r.perms.includes(own(k));
    if (has("restore") && !has("heal")) r.perms.push(own("heal"));
    r.perms = r.perms.filter((k) => k !== own("restore"));
    if (has("warp")) for (const k of ["goto", "bring"]) if (!has(k)) r.perms.push(own(k));
  }
  rk.v = 15; migrated = true;
}
// v1.14.0 ยศที่เตะหรือแบนได้อยู่แล้ว ได้สิทธิ์ เตือน ด้วย
if (rk.v < 16) {
  for (const r of rk.ranks) if ((r.perms.includes(own("ban")) || r.perms.includes(own("kick"))) && !r.perms.includes(own("warn"))) r.perms.push(own("warn"));
  rk.v = 16; migrated = true;
}
// v1.34.0 แดชบอร์ดและหน้าผู้เล่นแบบเต็ม = Head_Admin กับยศ Admin · Helper ได้ 6 คำสั่งในหน้าผู้เล่น
if (rk.v < 17) {
  const give = (r, l) => { for (const k of l) if (!r.perms.includes(own(k))) r.perms.push(own(k)); };
  for (const r of rk.ranks) { if (r.id === "admin" || /^admin$/i.test(r.name || "")) give(r, ["dash"]); else if (/helper|เฮลเปอร์/i.test(r.name || "")) give(r, HELPER_ACTS); }
  rk.v = 17; migrated = true;
}
const saveRanks = () => { try { writeJson(RANKS_FILE, rk); } catch (e) { console.error(`[${RES}] save ranks failed: ${e.message}`); } };
if (migrated) saveRanks();

const newId = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const accOf = (p) => { try { return String(p.accountId || ""); } catch { return ""; } };
function rankOf(playerOrAcc) {
  const acc = typeof playerOrAcc === "string" ? playerOrAcc : accOf(playerOrAcc);
  const m = acc && rk.members[acc];
  if (!m) return null;
  if (m.rank === HEAD.id) return HEAD;
  return rk.ranks.find((r) => r.id === m.rank) || null;
}
const isHead = (p) => rankOf(p) === HEAD;
// ลำดับยศ: 0 = Head, 1.. = ตามรายการ, Infinity = ไม่มียศ
function levelOf(playerOrAcc) {
  const r = rankOf(playerOrAcc);
  if (!r) return Infinity;
  return r === HEAD ? 0 : rk.ranks.indexOf(r) + 1;
}
// can(player, "heal") = ฟังก์ชันของเมนูนี้ · can(player, "Portkey_Farm.plant") = ของ resource อื่น
// v1.12.0 สิทธิ์รายคน: members[acc].allow / deny ทับสิทธิ์ของยศ (ปิด > เปิด > ตามยศ)
function can(player, what) {
  const r = rankOf(player);
  if (!r) return false;
  if (r === HEAD) return true;
  const key = String(what).includes(".") ? String(what) : own(what);
  if (FULL_ONLY.has(key) && !can(player, "dash")) return false;
  const m = rk.members[typeof player === "string" ? player : accOf(player)];
  if (m && Array.isArray(m.deny) && m.deny.includes(key)) return false;
  if (m && Array.isArray(m.allow) && m.allow.includes(key)) return true;
  return r.perms.includes(key);
}
const isFull = (player) => can(player, "dash");
const canAny = (player) => !!rankOf(player); // มียศ = เปิดเมนูได้
function outranks(player, target) {
  const t = typeof target === "string" ? target : accOf(target);
  if (levelOf(t) === 0) return false; // Head ถูกจัดการจากเมนูไม่ได้
  return levelOf(player) < levelOf(t);
}
/** v1.38.0 ยศเท่ากันหรือต่ำกว่า (Head กับ Head ด้วย): ใช้กับคำสั่งช่วยงานกัน เช่น ดึงมา ให้เงิน ดูกระเป๋า ให้ไอเท็ม */
function notAbove(player, target) {
  const me = levelOf(player);
  return Number.isFinite(me) && me <= levelOf(typeof target === "string" ? target : accOf(target));
}

// Portkey_Admin (ถ้ามี) ใช้แค่บันทึก log
// v1.11.7 ไม่เก็บ api ของ resource อื่นไว้: restart resource นั้นแล้วตัวเก่าใช้ไม่ได้ ("belongs to a resource that has stopped")
function portkey() { try { return Exports.get("Portkey_Admin", "api") || null; } catch { return null; } }
// กิจกรรมแอดมิน (v1.14.0): ของแอดมิน 2,000 รายการล่าสุด (activity.json)
// ที่ระบบทำเอง + การเล่นปกติของผู้เล่น (ซื้อ ใช้ ปลูก ตกปลา ...) เก็บแยก 500 รายการ (activity-system.json) ไม่ดันของแอดมินหาย
const ACT_FILE = path.join(DATA_DIR, "activity.json"), ACT_SYS_FILE = path.join(DATA_DIR, "activity-system.json");
const ACT_MAX = 2000, ACT_SYS_MAX = 500;
const ACT_PUNISH = new Set(["kick", "ban", "unban", "warn"]); // ลงโทษเก็บรวมกับของแอดมินเสมอ แม้ระบบเป็นคนทำ
const ACT_PLAY = new Set(["giftOpen", "giftUse", "buy", "sell", "use", "drop", "give", "giveMoney", "clothesBarber", "clothesBuy", "clothesSet", "clothesWear", "farmGone", "farmHarvest", "farmPlant", "fishBaitBuy", "fishCatch", "fishSell",
  "potionBrew", "potionCancel", "potionCollect", "potionDrink", "potionForage", "potionKit", "treasureChest", "treasureDeliver", "treasureDrop", "treasureFail", "treasureOpen", "treasurePick", "treasureReward"]);
const isPlayAct = (a) => { const d = a.d || {}; return ACT_PLAY.has(a.type) || (a.type === "money" && !a.target) || (a.type === "skills" && d.learn != null) || (a.type === "dungeon" && (d.levelUp != null || d.boss != null)) || (a.type === "clothesYear" && d.from != null) || (a.type === "clothesPoint" && d.seat != null); };
const isSysAct = (a) => !ACT_PUNISH.has(a.type) && (a.by === "console" || a.s === 1 || isPlayAct(a));
const activity = [], activitySys = [];
for (const f of [ACT_FILE, ACT_SYS_FILE]) { const l = readJson(f, []); for (const a of Array.isArray(l) ? l : []) if (a && a.type) (isSysAct(a) ? activitySys : activity).push(a); }
function trimAct() {
  if (activity.length > ACT_MAX) activity.splice(0, activity.length - ACT_MAX);
  if (activitySys.length > ACT_SYS_MAX) activitySys.splice(0, activitySys.length - ACT_SYS_MAX);
}
trimAct();
let actTimer = null;
function saveAct() {
  if (actTimer) clearTimeout(actTimer);
  actTimer = null;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    for (const [f, l] of [[ACT_FILE, activity], [ACT_SYS_FILE, activitySys]]) { fs.writeFileSync(f + ".tmp", JSON.stringify(l)); fs.renameSync(f + ".tmp", f); }
  } catch (e) { console.error(`[${RES}] save activity failed: ${e && e.message}`); }
}
Events.on("resourceStop", (name) => { if (name === RES && actTimer) saveAct(); if (name === RES) slog.flush(); });
// v1.23.0 จดลงหน้า Log ของเว็บอย่างเดียว: ไม่ขึ้นหน้ากิจกรรมแอดมินและ Discord (จะไปดันรายการของแอดมินหาย)
const WEB_ONLY = new Set(["banTry", "cheat", "down", "join", "leave", "duel", "letter", "charNew", "questDone", "points", "sorted", "boardNote"]);
function log(type, actor, target, detail) {
  try {
    const a = { t: Date.now(), type, by: actor ? nameOf(actor) : "console", target: target ? (typeof target === "string" ? target : nameOf(target)) : null, d: detail || {} };
    // ผูกกับบัญชีถาวรของผู้เล่น (ไม่ใช่ ID ที่เซิร์ฟแจก) ให้ดูประวัติรายคนได้แม้เปลี่ยนชื่อ
    const acc = target && typeof target === "object" ? accOf(target) : String((detail && detail.acc) || "");
    if (acc) a.acc = acc;
    if (actor && accOf(actor)) a.ba = accOf(actor); // v1.21.0 ใช้หาชื่อ Discord ของคนทำ
    if (actor && !rankOf(actor)) a.s = 1; // คนทำไม่ใช่แอดมิน = การเล่นปกติ
    if (a.d.acc) { a.d = { ...a.d }; delete a.d.acc; }
    try { slogAdd(a, actor, target); } catch (e) { console.error(`[${RES}] server log "${type}" failed: ${e && e.message}`); }
    if (WEB_ONLY.has(type)) return;
    (isSysAct(a) ? activitySys : activity).push(a);
    trimAct();
    if (!actTimer) actTimer = setTimeout(saveAct, 2000);
  } catch { /* ไม่เป็นไร */ }
  if (WEB_ONLY.has(type)) return;
  const api = portkey();
  try { if (api) api.log(type, actor, target && typeof target === "object" ? { name: target.nickname, accountId: accOf(target) } : null, { by: RES, ...detail }); } catch { /* ไม่เป็นไร */ }
  try { discordLog(type, actor, target, detail); } catch (e) { console.error(`[${RES}] discord log failed: ${e && e.message}`); }
}
// v1.10.0 กิจกรรมแอดมิน -> Discord (เลือกหัวข้อได้ในหน้า ความปลอดภัย)
const LOG_KIND = { ban: "ban", unban: "ban", kick: "kick", rank: "rank", ranks: "rank" };
const LOG_ICON = { warn: "⚠️ เตือน", ban: "🚫 แบน", unban: "✅ ปลดแบน", kick: "👢 เตะ", rank: "🎖 ตั้งยศ", ranks: "🎖 แก้ยศ", boxBurn: "🔥 ทำลายของทั้งกล่องแอดมิน", heal: "💚 เติมเลือด", revive: "💫 ช่วยชีวิต", needs: "🍞 ฟื้นฟู", goto: "🏃 ไปหา", bring: "🧲 ดึงมา", bringAll: "🧲 ดึงทุกคน", teleport: "🌀 วาร์ป", announce: "📢 ประกาศ", time: "🕒 เวลา", day: "🕒 ความยาววัน", freeze: "🕒 หยุดเวลา", weather: "🌦 อากาศ", season: "🍂 ฤดู", tags: "🏷 ป้าย", menu: "🗂 เมนู", snapSave: "💾 บันทึกค่าทั้งเซิร์ฟ", snapRestore: "↩ คืนค่าทั้งเซิร์ฟ", needsCfg: "⚙️ สถานะตัวละคร", preset: "⚙️ ค่าสำเร็จรูป", self: "🪄 คำสั่งตัวเอง" };
function discordLog(type, actor, target, detail) {
  const kind = LOG_KIND[type] || "admin";
  const who = actor ? nameOf(actor) : "console";
  const tg = target ? (typeof target === "string" ? target : nameOf(target)) : "";
  const extra = Object.entries(detail || {}).filter(([k, v]) => k !== "acc" && v != null && v !== "" && typeof v !== "object").map(([k, v]) => (k === "len" ? `นาน: ${v}` : k === "reason" ? `เหตุผล: ${v}` : k === "rank" ? `ยศ: ${v}` : k === "msg" || k === "what" || k === "text" ? String(v) : `${k}: ${v}`)).join(" · ");
  sec.discord(kind, `${LOG_ICON[type] || "🛠 " + type} ${tg ? `**${sec.safe(tg)}** ` : ""}โดย ${sec.safe(who)}${extra ? ` · ${sec.safe(extra)}` : ""}`);
}

// หัวข้อ: หัวข้อที่ Head สร้างเอง (เรียงก่อน) + หัวข้อของแต่ละไฟล์ (ฟังก์ชันที่ไม่ได้ย้ายไปไว้หัวข้ออื่น)
function topicView() {
  const custom = rk.topics.map((t) => ({ id: t.id, name: t.name, custom: true, perms: [] }));
  const files = new Map();
  for (const p of registry.values()) {
    const into = custom.find((t) => t.id === rk.topicOf[p.key]);
    if (into) { into.perms.push(p); continue; }
    const fid = `file:${p.resource}${p.group ? ":" + p.group : ""}`;
    if (!files.has(fid)) files.set(fid, { id: fid, name: p.group || FRIENDLY[p.resource] || p.resource, file: p.resource, custom: false, perms: [] });
    files.get(fid).perms.push(p);
  }
  const fileList = [...files.values()].sort((a, b) => (a.file === RES) !== (b.file === RES) ? (a.file === RES ? -1 : 1) : a.id.localeCompare(b.id));
  return [...custom, ...fileList].map((t) => ({ ...t, perms: t.perms.map(({ key, label, resource }) => ({ key, label, resource: FRIENDLY[resource] || resource })) }));
}

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
const notify = (player, msg, ok = true, res) => send(player, "sixski:notify", { msg, ok, ...(res ? { res: String(res) } : {}) });
function allPlayers() { try { return PlayerManager.getAll(); } catch { return []; } }
// ---------------------------------------------------------------------
// 👤 ชื่อผู้เล่น (v1.21.0): ชื่อที่กรอกตอนสร้างตัวละคร + ชื่อ Discord (บรรทัดสอง เห็นเฉพาะแอดมิน)
// จำล่าสุดของแต่ละบัญชีไว้ใน people.json { accountId: { c: ชื่อตัวละคร, d: Discord, g: ชื่อบัญชีเกม, ids: [เลขตัวละคร] } }
// ชื่อ Discord มาจากเครื่องผู้เล่น ใช้แสดงผลเท่านั้น ห้ามใช้ตัดสินสิทธิ์
// ---------------------------------------------------------------------
const PEOPLE_FILE = path.join(DATA_DIR, "people.json");
const people = (() => { const x = readJson(PEOPLE_FILE, {}); return Object.assign(Object.create(null), x && typeof x === "object" && !Array.isArray(x) ? x : {}); })();
const accByChar = new Map(); // เลขตัวละคร -> accountId
for (const [acc, r] of Object.entries(people)) for (const id of (r && r.ids) || []) accByChar.set(String(id), acc);
const charNames = new Map(); // player.id -> ชื่อตัวละครล่าสุด (ตอนออกเกม ระบบตัวละครอาจลบไปก่อนแล้ว)
let peopleTimer = null;
const savePeople = () => { clearTimeout(peopleTimer); peopleTimer = null; try { writeJson(PEOPLE_FILE, people); } catch (e) { console.error(`[${RES}] save people failed: ${e.message}`); } };
Events.on("resourceStop", (name) => { if (name === RES && peopleTimer) savePeople(); });
/** วันที่แบบต่างๆ ของฐานข้อมูล -> ms (0 = ไม่รู้) */
function timeOf(v) { const n = typeof v === "number" ? (v < 1e12 ? v * 1000 : v) : v ? new Date(v).getTime() : 0; return Number.isFinite(n) ? n : 0; }
function activeChar(p) {
  try {
    const core = typeof Imports === "object" && Imports ? Imports.get("hmp-core") : null, ch = core && core.characters && core.characters.active(p);
    if (!ch) return null;
    const name = [ch.firstName, ch.middleName, ch.lastName].map((x) => String(x || "").trim()).filter(Boolean).join(" ") || String(ch.name || "").trim();
    return name ? { id: ch.id == null ? "" : String(ch.id), name: name.slice(0, 60), at: timeOf(ch.createdAt || ch.created_at || ch.created) } : null;
  } catch { return null; }
}
const gameName = (p) => { try { return String((p && (p.nickname || p.name)) || ""); } catch { return ""; } };
const discordOf = (p) => { try { return String(p.discordName || "").trim().slice(0, 40); } catch { return ""; } };
/** จำชื่อล่าสุดของคนที่ออนไลน์ */
function notePerson(p) {
  const acc = accOf(p), ch = activeChar(p);
  if (ch) charNames.set(p.id, ch.name);
  if (!acc) return;
  const old = people[acc] || {}, d = discordOf(p) || old.d || "", g = gameName(p) || old.g || "", c = (ch && ch.name) || old.c || "";
  const at = (ch && ch.at) || old.at || 0, ids = old.ids || [], more = ch && ch.id && ids[ids.length - 1] !== ch.id;   // ตัวท้าย = ตัวละครที่เล่นล่าสุด
  if (ch && ch.id) accByChar.set(ch.id, acc);
  if (!more && old.c === c && old.d === d && old.g === g && (old.at || 0) === at) return;
  people[acc] = { ...old, c, d, g, ids: more ? ids.filter((x) => x !== ch.id).concat(ch.id) : ids, ...(at ? { at } : {}) };
  if (!peopleTimer) peopleTimer = setTimeout(savePeople, 2000);
}
/** ชื่อที่แสดง: ชื่อตัวละคร · ยังโหลดไม่เสร็จ = ชื่อบัญชีเกม · รับเป้าหมายที่ระบบอื่นส่งมาเป็น { sid, name, accountId } ได้ */
function nameOf(p) {
  if (!p) return "ผู้เล่น";
  const live = typeof p.emit === "function" ? p : allPlayers().find((x) => accOf(x) && accOf(x) === accOf(p)) || p;
  const ch = typeof live.emit === "function" ? activeChar(live) : null;
  return (ch && ch.name) || (live.id != null && charNames.get(live.id)) || gameName(p) || "ผู้เล่น";
}
/** คีย์ที่ระบบต่างๆ ใช้ -> accountId: ตัวผู้เล่น / accountId / "accountId|ชื่อ" / "c<เลขตัวละคร>" */
function accFrom(x) {
  if (x && typeof x === "object") return accOf(x);
  const k = String(x || "").split("|")[0];
  return people[k] ? k : (/^c\d+$/.test(k) && accByChar.get(k.slice(1))) || k;
}
/** ชื่อสั้นไว้ต่อท้าย: Discord · ไม่มี = ชื่อบัญชีเกม */
function tagOf(x) {
  const r = people[accFrom(x)] || {}, on = x && typeof x === "object";
  return (on && discordOf(x)) || r.d || (on && gameName(x)) || r.g || "";
}
/** บรรทัดสองในหน้าแอดมิน */
function subOf(x, game) {
  const r = people[accFrom(x)] || {}, on = x && typeof x === "object";
  const d = (on && discordOf(x)) || r.d, g = (on && gameName(x)) || r.g || game;
  return d ? `Discord: ${d}` : g ? `บัญชีเกม: ${g}` : "ไม่พบ Discord";
}
/** ชื่อตัวละครล่าสุดของบัญชีนี้ (คนออฟไลน์) · ไม่เคยเห็น = ชื่อที่เก็บไว้เดิม */
const lastName = (acc, name) => (people[acc] && people[acc].c) || name || String(acc || "").slice(0, 8);
/** "ชื่อ (discord)" ไว้ในประโยค */
const withTag = (name, acc) => { const t = acc ? tagOf(acc) : ""; return t && t !== name ? `${name} (${t})` : String(name || ""); };
// ---------------------------------------------------------------------
// ID ผู้เล่น (v1.5.0): รันเลขตามคิวที่เข้า 1, 2, 3 … รวมแอดมิน · รีสตาร์ทเซิร์ฟ = เริ่ม 1 ใหม่ · ออกแล้วเข้าใหม่ = เลขใหม่
// ---------------------------------------------------------------------
let nextSid = 1;
const sids = new Map(); // player.id -> เลข ID
function sidOf(p) {
  if (!p) return 0;
  if (!sids.has(p.id)) sids.set(p.id, nextSid++);
  return sids.get(p.id);
}
// คนที่ออนไลน์อยู่ตอนเปิด resource: ให้เลขตามลำดับ player.id
for (const p of allPlayers().slice().sort((a, b) => Number(a.id) - Number(b.id))) sidOf(p);
function playerList() {
  return allPlayers().map((p) => { const r = rankOf(p); const lv = levelOf(p); return { id: String(sidOf(p)), nickname: nameOf(p), sub: subOf(p), rank: r ? r.name : "", color: r ? r.color : "", lv: Number.isFinite(lv) ? lv : 99, warns: warnCount(accOf(p)), house: houseOfP(p), down: isDown(p) }; }).sort((a, b) => Number(a.id) - Number(b.id));
}
function findPlayer(id) { return allPlayers().find((p) => String(sidOf(p)) === String(id)) || null; }
const state = new Map(); // player.id -> { god, invisible, fly }
const st = (p) => { if (!state.has(p.id)) state.set(p.id, { god: false, invisible: false, fly: false }); return state.get(p.id); };
function pushState(p) { send(p, "sixski:state", st(p)); }

/** v1.34.0 สลบอยู่ไหม: ล้มในระบบ sixski-hud หรือตายในเกม */
function isDead(p) { try { return typeof p.isDead === "function" && !!p.isDead(); } catch { return false; } }
function isDown(p) { const h = hudApi(); try { if (h && typeof h.isDown === "function" && h.isDown(p)) return true; } catch { /* กำลังเปิดใหม่ */ } return isDead(p); }
/** ช่วยชีวิตแล้วยังนอนอยู่ = สั่งซ้ำให้เอง (สูงสุด 2 รอบ ห่างกัน 4 วิ) */
function ensureUp(t, left = 2) {
  setTimeout(() => {
    if (!allPlayers().some((p) => p.id === t.id)) return;
    let lying = false; try { lying = typeof t.isRagdoll === "function" && !!t.isRagdoll(); } catch { /* ไม่มี */ }
    if (!isDown(t) && !lying) return;
    console.warn(`[${RES}] ${nameOf(t)} is still down after revive, trying again`);
    if (!wakeDown(t) && isDead(t)) doRevive(t); else standUp(t);
    if (left > 1) ensureUp(t, left - 1);
  }, 4000);
}
function standUp(p) { try { if (typeof p.setRagdoll !== "function" || isDead(p)) return false; p.setRagdoll(false); return true; } catch { return false; } }
function dormApi() { try { return Exports.get("Portkey_Dormitory", "api") || null; } catch { return null; } }
function houseOfP(p) { const a = dormApi(); try { return (a && typeof a.houseOf === "function" && a.houseOf(p)) || ""; } catch { return ""; } }
function micApi() { try { return Exports.get("Portkey_Mic", "api") || null; } catch { return null; } }
function fullHeal(p) { try { p.setHealth(Number(p.maxHealth) || 1000); return true; } catch { return false; } }
// v1.9.12 ล้มเพราะหิว/กระหาย (sixski-hud) ไม่ได้ตายในเกม p.revive จึงใช้ไม่ได้: ปลุกผ่าน sixski-hud ให้ลุกตรงนั้นพร้อมเลือดเต็ม
function wakeDown(p) {
  const hd = hudApi();
  if (!hd || typeof hd.wake !== "function") return false;
  try { return hd.wake(p, { here: true }) === true; } catch (e) { console.error(`[${RES}] sixski-hud wake ${nameOf(p)} failed: ${e && e.message}`); return false; }
}
// ไม่เก็บไว้: Portkey_Bag รีสตาร์ทแล้วจะได้ตัวใหม่เสมอ
function bagApi() { try { return Exports.get("Portkey_Bag", "api") || null; } catch { return null; } }
// เรียกคำสั่งแอดมินของกระเป๋า (หน้าเสริม "bag") แล้วแจ้งผลกลับ
function bagAct(player, type, data) {
  const x = exts.get("bag");
  if (!x || typeof x.act !== "function") return notify(player, "ไม่พบระบบกระเป๋า (Portkey_Bag)", false);
  let r;
  try { r = x.act(player, type, data); } catch (e) { console.error(`[${RES}] Portkey_Bag ${type} failed: ${e && e.message}`); return notify(player, `เกิดข้อผิดพลาด: ${e && e.message}`, false); }
  if (r && typeof r === "object" && r.error) return notify(player, String(r.error), false);
  if (typeof r === "string") {
    const t = findPlayer(data.sid);
    sec.discord("give", `🎁 ${sec.safe(nameOf(player))} → **${sec.safe(t ? (t === player || accOf(t) === accOf(player) ? "ตัวเอง" : nameOf(t)) : "#" + data.sid)}** · ${sec.safe(type === "money" ? `${data.amount} ${data.cur === "g" ? "เกลเลียน" : "ซิกเกิ้ล"}` : `${data.itemId} x${data.qty}`)} · ${sec.safe(r)}`);
    notify(player, r);
    return true;
  }
}
/** ส่งกระเป๋าของผู้เล่น (+ กล่องแอดมิน) ให้หน้าต่างที่เปิดอยู่ · done = สิ่งที่เพิ่งย้าย/ให้ */
function pushBox(player, t, mode, done) {
  const b = bagApi();
  if (!b || typeof b.boxView !== "function") return notify(player, "ต้องใช้ Portkey_Bag 2.34.0 ขึ้นไป", false);
  const v = b.boxView(player, sidOf(t), mode === "give" ? "items" : "viewBag");
  if (v && v.error) return notify(player, v.error, false);
  sendData(player, "plBag", { ...v, mode, done: done || null });
}
function doRevive(p) { try { return p.revive({ health: "max" }) !== false; } catch (e) { console.error(`[${RES}] revive ${nameOf(p)} failed: ${e && e.message}`); return false; } }
function setGod(p, on) {
  try { p.setDamageTakenMultiplier(on ? 0 : 1); } catch { try { p.setInvulnerable(on); } catch { return false; } }
  st(p).god = on;
  // v1.11.11 อมตะ = ข้าวน้ำไม่ลดด้วย (rp-needs 1.8.0+)
  freezeNeeds(p, on);
  return true;
}
// คืน "" = สั่งได้หรือไม่มี rp-needs · "old" = rp-needs เก่า หยุดข้าวน้ำไม่ได้
function freezeNeeds(p, on) {
  try {
    const n = rpNeeds(); if (!n) return "";
    if (typeof n.setFrozen !== "function") return "old";
    n.setFrozen(p, on);
  } catch { /* rp-needs กำลังปิด/เปิดใหม่ รอบหน้าสั่งใหม่เอง */ }
  return "";
}
// v1.14.0 rp-needs จำสถานะหยุดไว้ในหน่วยความจำ restart แล้วลืม ข้าวน้ำเลยลดต่อทั้งที่ยังอมตะ: สั่งซ้ำทุก 5 วิระหว่างอมตะ
function keepFrozen() { for (const p of allPlayers()) { const x = state.get(p.id); if (x && x.god) freezeNeeds(p, true); } }
setInterval(keepFrozen, 5000);
function setInvisible(p, on) { try { p.setVisible(!on); } catch { return false; } st(p).invisible = on; return true; }
function setFly(p, on) { st(p).fly = on; send(p, "sixski:fly", { on }); return true; }
function posOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; const at = l && (l.position || l); if (at && Number.isFinite(Number(at.x))) return { x: +at.x, y: +at.y, z: +at.z }; } catch { /* ไม่มี */ }
  try { const at = p.position; if (at && Number.isFinite(Number(at.x))) return { x: +at.x, y: +at.y, z: +at.z }; } catch { /* ไม่มี */ }
  return null;
}
function moveTo(p, at) {
  let ok = false;
  try { p.teleport(at.x, at.y, at.z, { snapToGround: true }); ok = true; }
  catch { try { p.position = at; ok = true; } catch { ok = false; } }
  if (ok) send(p, "sixski:warped", at);
  return ok;
}
function annRuns(st, text) { const h = hudApi(); if (!Array.isArray(st) || !h || typeof h.cleanRuns !== "function") return null; try { return h.cleanRuns(st, text.length); } catch { return null; } }
/** ส่งประกาศถึงทุกคน (ริบบิ้น + แชท) และจดประวัติ · by = คนประกาศ (อาจไม่ออนไลน์ ถ้าสั่งจากเว็บ) */
function announceAll(by, d, extra) {
  const text = String(d.text || "").trim().slice(0, 300), st = annRuns(d.st, text);
  if (!text) return false;
  const line = text.replace(/\s*\n\s*/g, " ");   // แชทเป็นบรรทัดเดียว
  try { Chat.sendToAll(line, { author: "📢 ประกาศ", color: "#facc15" }); }
  catch { for (const p of allPlayers()) { try { p.sendChat(`📢 ${line}`); } catch { /* ไม่เป็นไร */ } } }
  for (const p of allPlayers()) send(p, "sixski:announce", { sender: nameOf(by), message: text, st });
  log("announce", by, null, { text: line, ...extra });
  return true;
}
function hudApi() { try { return Exports.get("sixski-hud", "api") || null; } catch { return null; } }
function rpNeeds() {
  let a = null;
  try { a = Exports.get("rp-needs", "api") || null; } catch { a = null; }
  return a || globalThis.rpNeeds || null;
}

// ---------------------------------------------------------------------
// คำสั่งจากเมนู
// ---------------------------------------------------------------------
function target(player, d, what, selfOk) {
  if (!d.targetId) return selfOk ? player : null;
  const t = findPlayer(d.targetId);
  if (!t) { notify(player, "ไม่พบผู้เล่นนี้ (อาจออกไปแล้ว)", false); return null; }
  if (t !== player && !isFull(player) && !HELPER_ACTS.includes(what)) { notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false); return null; }
  if (t !== player && (what === "mute" || what === "kick" || what === "ban" || what === "warn") && !outranks(player, t)) { notify(player, "จัดการคนที่ยศเท่าหรือสูงกว่าคุณไม่ได้", false); return null; }
  if (t !== player && what === "bring" && !notAbove(player, t)) { notify(player, "ดึงคนที่ยศสูงกว่าคุณไม่ได้", false); return null; }
  return t;
}
const ACTIONS = {
  players(player) { send(player, "sixski:players", playerList()); },
  // v1.34.0 เติมเลือด = เลือดเต็มอย่างเดียว · คนสลบต้องกดช่วยชีวิต (เดิมเติมเลือดทับตอนสลบ เลือดเต็มแต่ไม่ลุก แล้วชุบต่อไม่ได้)
  heal(player, d) {
    const t = target(player, d, "heal", true); if (!t) return;
    if (isDown(t)) return notify(player, `${t === player ? "คุณ" : nameOf(t)}สลบอยู่ กด ช่วยชีวิต แทน`, false);
    if (!fullHeal(t)) return notify(player, "เติมเลือดไม่ได้", false);
    log("heal", player, t, {});
    if (t !== player) notify(t, "แอดมินเติมเลือดให้คุณแล้ว");
    notify(player, t === player ? "เติมเลือดเต็มแล้ว" : `เติมเลือดให้ ${nameOf(t)} แล้ว`);
  },
  // v1.5.0 ฟื้นฟู = อาหาร + น้ำ เต็ม 100 (ระบบ rp-needs)
  needs(player, d) {
    const t = target(player, d, "needs", true); if (!t) return;
    const rn = rpNeeds();
    if (!rn) return notify(player, "ไม่พบระบบอาหาร/น้ำ (rp-needs v1.2.0 ขึ้นไป)", false);
    let ok = false;
    try { ok = typeof rn.refill === "function" ? rn.refill(t, ["food", "water"]) !== false : (rn.add(t, "food", 100), rn.add(t, "water", 100), true); } catch (e) { ok = false; }
    if (!ok) return notify(player, "ฟื้นฟูไม่ได้ (ผู้เล่นยังไม่โหลดระบบอาหาร/น้ำ)", false);
    log("needs", player, t, {});
    if (t !== player) notify(t, "แอดมินเติมอาหารและน้ำให้คุณแล้ว");
    notify(player, t === player ? "เติมอาหาร + น้ำ เต็มแล้ว" : `เติมอาหาร + น้ำ ให้ ${nameOf(t)} แล้ว`);
  },
  // v1.5.0 ไปหา / ดึงมา (ห่างกันประมาณ 1 เมตร วางลงพื้น)
  goto(player, d) {
    if (!d.targetId) return notify(player, "เลือกผู้เล่นก่อน", false);
    const t = target(player, d, "goto", false); if (!t) return;
    if (t === player) return notify(player, "ไปหาตัวเองไม่ได้", false);
    const at = posOf(t); if (!at) return notify(player, "อ่านตำแหน่งผู้เล่นไม่ได้", false);
    if (!moveTo(player, { x: at.x + 100, y: at.y, z: at.z })) return notify(player, "วาร์ปไม่ได้", false);
    log("goto", player, t, {});
    notify(player, `ไปหา ${nameOf(t)} แล้ว`);
  },
  bring(player, d) {
    if (!d.targetId) return notify(player, "เลือกผู้เล่นก่อน", false);
    const t = target(player, d, "bring", false); if (!t) return;
    if (t === player) return notify(player, "ดึงตัวเองไม่ได้", false);
    const at = posOf(player); if (!at) return notify(player, "อ่านตำแหน่งของคุณไม่ได้", false);
    if (!moveTo(t, { x: at.x + 100, y: at.y, z: at.z })) return notify(player, "ดึงไม่ได้", false);
    log("bring", player, t, {});
    notify(t, `แอดมิน ${nameOf(player)} ดึงคุณมาหา`);
    notify(player, `ดึง ${nameOf(t)} มาหาแล้ว`);
  },
  // v1.9.14 ให้ไอเทม / เงิน จากหน้า ผู้เล่น: ส่งต่อให้ Portkey_Bag ทำ (สิทธิ์ · ยศสูงกว่า · log · ข้อความผู้รับ ของกระเป๋าเหมือนเดิม)
  giveList(player) {
    const b = bagApi();
    if (!b || typeof b.items !== "function") return sendData(player, "give", { available: false });
    let items = [], cats = [];
    try { items = b.items(); } catch (e) { console.error(`[${RES}] Portkey_Bag items() failed: ${e && e.message}`); }
    try { cats = typeof b.categories === "function" ? b.categories() : []; } catch (e) { console.error(`[${RES}] Portkey_Bag categories() failed: ${e && e.message}`); }
    const cur = (fn, dflt) => { try { return typeof b[fn] === "function" ? b[fn]() : dflt; } catch { return dflt; } };
    sendData(player, "give", { available: true, items, cats, currency: cur("currency", "ซิกเกิ้ล"), galleonName: cur("galleonName", "เกลเลียน") });
  },
  giveMoney(player, d) {
    const t = target(player, d, "give", true); if (!t) return;
    bagAct(player, "money", { quiet: true, sid: sidOf(t), cur: d.cur === "g" ? "g" : "s", amount: Math.trunc(Number(d.amount) || 0) });
  },
  revive(player, d) {
    const t = target(player, d, "revive", true); if (!t) return;
    const was = isDown(t), ok = wakeDown(t) || (isDead(t) && doRevive(t)) || (!was && standUp(t));
    if (!ok && !was) return notify(player, `${t === player ? "คุณ" : nameOf(t)}ไม่ได้สลบอยู่`, false);
    ensureUp(t);
    log("revive", player, t, {});
    if (t !== player) notify(t, "แอดมินช่วยชีวิตคุณแล้ว");
    notify(player, ok ? (t === player ? "ช่วยชีวิตตัวเองแล้ว" : `ช่วยชีวิต ${nameOf(t)} แล้ว`) : "กำลังลุกอยู่ ถ้ายังนอนอยู่จะสั่งซ้ำให้เอง");
  },
  // v1.34.0 หน้า ผู้เล่น / แดชบอร์ด
  sendTo(player, d) {
    const t = target(player, d, "warp", true); if (!t) return;
    const pin = (warpPins() || []).find((x) => String(x.id) === String(d.place || ""));
    if (!pin) return notify(player, "ไม่พบสถานที่นี้ อาจถูกลบไปแล้ว", false);
    if (!moveTo(t, { x: pin.x, y: pin.y, z: pin.z })) return notify(player, "ส่งไปไม่ได้", false);
    log("teleport", player, t === player ? null : t, { x: pin.x, y: pin.y, z: pin.z, place: pin.name });
    if (t !== player) notify(t, `แอดมินพาคุณไป ${pin.name}`);
    notify(player, t === player ? `ไป ${pin.name} แล้ว` : `ส่ง ${nameOf(t)} ไป ${pin.name} แล้ว`);
  },
  mute(player, d) {
    const t = target(player, d, "mute", false); if (!t) return;
    const m = micApi(); if (!m || typeof m.setMuted !== "function") return notify(player, "ไม่พบระบบไมค์ (Portkey_Mic)", false);
    if (!m.setMuted(t, !!d.on, player)) return notify(player, "ตัวละครของผู้เล่นยังโหลดไม่เสร็จ", false);
    notify(player, `${d.on ? "ใบ้ไมค์" : "เลิกใบ้ไมค์"} ${nameOf(t)} แล้ว`);
    INFO_ACTIONS.plInfo[1](player, { targetId: d.targetId });
  },
  // หน้าต่าง ดูกระเป๋า / ให้ไอเท็ม · กล่องแอดมินอยู่ที่ Portkey_Bag 2.34.0+
  bagOpen(player, d) { const t = target(player, d, "bag", true); if (t) { if (d.mode !== "give") log("viewBag", player, t, {}); pushBox(player, t, d.mode === "give" ? "give" : "box"); } },
  bagMove(player, d) {
    const t = target(player, d, "bag", true), b = bagApi(); if (!t || !b || typeof b.boxMove !== "function") return;
    const r = b.boxMove(player, { sid: sidOf(t), dir: d.dir === "out" ? "out" : "in", itemId: String(d.itemId || ""), qty: d.qty });
    if (r && r.error) notify(player, r.error, false);
    else if (r) { notify(player, r.text); sec.discord("give", `📦 ${sec.safe(nameOf(player))} ${d.dir === "out" ? "ให้จากกล่องแอดมิน →" : "เก็บเข้ากล่องแอดมิน ←"} **${sec.safe(t === player ? "ตัวเอง" : nameOf(t))}** · ${sec.safe(`${r.label} x${r.n}`)}`); }
    pushBox(player, t, "box", r && !r.error ? { id: String(d.itemId), n: r.n, dir: d.dir } : null);
  },
  bagGive(player, d) {
    const t = target(player, d, "give", true); if (!t) return;
    const n = Math.trunc(Number(d.qty) || 0), id = String(d.itemId || "");
    if (!(n > 0)) return notify(player, "จำนวนไม่ถูกต้อง", false);
    const ok = bagAct(player, "item", { quiet: true, sid: sidOf(t), itemId: id, qty: n });
    pushBox(player, t, "give", ok ? { id, n } : null);
  },
  godmode(player) { const on = !st(player).god; setGod(player, on); pushState(player); log("self", player, null, { god: on });
    const rn = on ? rpNeeds() : null;
    if (rn && typeof rn.setFrozen !== "function") return notify(player, "อมตะ = เปิด · แต่ข้าวน้ำยังลดอยู่ เพราะ rp-needs เป็นตัวเก่า (ต้อง 1.8.0 ขึ้นไป)", false);
    notify(player, `อมตะ = ${on ? "เปิด" : "ปิด"}`); },
  invisible(player) { const on = !st(player).invisible; setInvisible(player, on); pushState(player); log("self", player, null, { invisible: on }); notify(player, `ล่องหน = ${on ? "เปิด" : "ปิด"}`); },
  fly(player) { const on = !st(player).fly; setFly(player, on); pushState(player); log("self", player, null, { fly: on }); notify(player, on ? "บิน = เปิด (W/A/S/D · Space ขึ้น · Ctrl ลง · Shift เร็ว)" : "บิน = ปิด"); },
  kick(player, d) {
    const t = target(player, d, "kick", false); if (!t) return;
    if (t === player) return notify(player, "เตะตัวเองไม่ได้", false);
    const reason = String(d.reason || "").trim().slice(0, 200) || "ถูกเตะโดยแอดมิน";
    log("kick", player, t, { reason });
    setTimeout(() => { try { t.kick(`ถูกเตะออก: ${reason}`); } catch { /* ออกไปแล้ว */ } }, 50);
    notify(player, `เตะ ${nameOf(t)} ออกจากเซิร์ฟเวอร์แล้ว`);
    setTimeout(() => ACTIONS.players(player), 400);
  },
  ban(player, d) {
    const t = target(player, d, "ban", false); if (!t) return;
    if (t === player || (accOf(t) && accOf(t) === accOf(player))) return notify(player, "แบนตัวเองไม่ได้", false);
    const acc = accOf(t);
    if (!acc) return notify(player, "ผู้เล่นนี้ไม่มี accountId แบนไม่ได้", false);
    const reason = String(d.reason || "").trim().slice(0, 200) || "ถูกแบนโดยแอดมิน";
    // v1.9.20 แบนทุกช่องทาง: Steam / Epic / เครื่อง (+ IP ถ้าเลือก) · ค่าที่ไม่มีข้ามไป
    const mins = banMins(d.mins);
    const ids = banPlayer(t, reason, player, !!d.ip, mins);
    notify(player, `แบน ${nameOf(t)} ${lenText(mins)} แล้ว (เหตุผล: ${reason}) · ${idsText(ids, true) || "แบนบัญชีอย่างเดียว (ไม่มีค่าอื่น)"}`);
    setTimeout(() => ACTIONS.players(player), 400);
  },
  // v1.14.0 แบนคนที่เพิ่งออกจากเซิร์ฟไป (เลือกจากหน้า รายชื่อแบน › เพิ่งออกไป)
  banLeft(player, d) {
    const key = String(d.acc || ""), x = left.find((l) => l.acc === key) || (people[key] && { acc: key, name: lastName(key, ""), ids: {} });
    if (!x) return notify(player, "ไม่พบคนนี้ในรายชื่อผู้เล่น", false);
    const on = allPlayers().find((p) => accOf(p) === x.acc);
    if (on) return ACTIONS.ban(player, { ...d, targetId: String(sidOf(on)) }); // กลับเข้ามาแล้ว = แบนแบบปกติ
    if (x.acc === accOf(player)) return notify(player, "แบนตัวเองไม่ได้", false);
    if (!outranks(player, x.acc)) return notify(player, "จัดการคนที่ยศเท่าหรือสูงกว่าคุณไม่ได้", false);
    const reason = String(d.reason || "").trim().slice(0, 200) || "ถูกแบนโดยแอดมิน", mins = banMins(d.mins);
    addBan(x.acc, x.name, x.ids, reason, player, false, mins);
    notify(player, `แบน ${x.name} ${lenText(mins)} แล้ว (เหตุผล: ${reason})`);
    INFO_ACTIONS.bans[1](player);
  },
  // v1.14.0 ใบเตือน: ขึ้นบนจอผู้เล่น + เก็บเป็นประวัติผูกกับบัญชีถาวร
  warn(player, d) {
    const t = target(player, d, "warn", false); if (!t) return;
    if (t === player) return notify(player, "เตือนตัวเองไม่ได้", false);
    const acc = accOf(t), reason = String(d.reason || "").trim().slice(0, 200);
    if (!acc) return notify(player, "ผู้เล่นนี้ไม่มี accountId เก็บใบเตือนไม่ได้", false);
    if (!reason) return notify(player, "ใส่เหตุผลก่อน", false);
    const w = warns[acc] || (warns[acc] = { name: nameOf(t), list: [] });
    w.name = nameOf(t); w.list.push({ t: Date.now(), reason, by: nameOf(player), ...(accOf(player) ? { ba: accOf(player) } : {}) });
    if (w.list.length > 50) w.list.splice(0, w.list.length - 50);
    saveWarns();
    log("warn", player, t, { reason, n: w.list.length });
    const msg = `⚠️ ใบเตือนครั้งที่ ${w.list.length}: ${reason}`;
    notify(t, msg, false);
    try { t.sendChat(`[แอดมิน] ${msg}`); } catch { /* ไม่มีแชต */ }
    notify(player, `เตือน ${nameOf(t)} แล้ว (ครั้งที่ ${w.list.length})`);
  },
  // v1.2.0 วาร์ปไปพิกัด (ตัวเอง หรือผู้เล่นที่เลือก) แล้ววางลงพื้น
  warp(player, d) {
    const x = Number(d.x), y = Number(d.y), z = Number(d.z);
    if (![x, y, z].every((v) => Number.isFinite(v) && Math.abs(v) < 1e7)) return notify(player, "พิกัดไม่ถูกต้อง ใส่แบบ x, y, z", false);
    const t = target(player, d, "warp", true); if (!t) return;
    if (!moveTo(t, { x, y, z })) return notify(player, "วาร์ปไม่ได้", false);
    const where = `${Math.round(x)}, ${Math.round(y)}, ${Math.round(z)}`;
    log("teleport", player, t === player ? null : t, { x, y, z });
    if (t !== player) notify(t, `แอดมินวาร์ปคุณไปที่ ${where}`);
    notify(player, t === player ? `วาร์ปไป ${where} แล้ว` : `วาร์ป ${nameOf(t)} ไป ${where} แล้ว`);
  },
  // v1.18.0 st = รูปแบบตัวอักษรเป็นช่วง (ตรวจด้วย sixski-hud) · ในแชทเป็นข้อความธรรมดา
  announce(player, d) {
    notify(player, ...(announceAll(player, d) ? ["ส่งประกาศแล้ว"] : ["ข้อความว่าง", false]));
  },
  annTry(player, d) {
    const text = String(d.text || "").trim().slice(0, 300);
    if (text) send(player, "sixski:announce", { sender: nameOf(player), message: text, st: annRuns(d.st, text) });
  },
};
// ---------------------------------------------------------------------
// 👑 จัดการยศ (เฉพาะ Head_Admin)
// ---------------------------------------------------------------------
const cleanName = (v, max = 24) => String(v || "").replace(/[<>]/g, "").trim().slice(0, max);
const cleanColor = (v) => (/^#[0-9a-f]{6}$/i.test(String(v || "")) ? String(v) : COLORS[1]);
function rankData() {
  const online = new Map(allPlayers().map((p) => [accOf(p), p]));
  const members = Object.entries(rk.members).map(([acc, m]) => {
    const p = online.get(acc);
    return { acc, rank: m.rank, name: p ? nameOf(p) : lastName(acc, m.name), sub: subOf(p || acc), online: !!p, id: p ? String(sidOf(p)) : null, allow: Array.isArray(m.allow) ? m.allow : [], deny: Array.isArray(m.deny) ? m.deny : [] };
  });
  return {
    head: HEAD, colors: COLORS,
    ranks: rk.ranks.map((r) => ({ id: r.id, name: r.name, color: r.color, perms: r.perms })),
    topics: topicView(),
    members,
    players: playerList(),
  };
}
// ส่งสิทธิ์ใหม่ให้ทุกคนที่ออนไลน์ (เมนูที่เปิดอยู่จะอัปเดตปุ่มเอง)
const OUT_PERMS = [["bagItems", "Portkey_Bag.items"], ["bagMoney", "Portkey_Bag.money"], ["bagView", "Portkey_Bag.viewBag"], ["mute", "Portkey_Mic.manage"],
  // v1.35.0 ปุ่มรายคนของระบบอื่นในหน้าผู้เล่น
  ["whoDorm", "Portkey_Dormitory.reset"], ["whoLevel", "sixski-dungeon.dunLevels"], ["whoSkill", "Portkey_Skills.skillsGrant"], ["whoScroll", "Portkey_Skills.skillsScroll"], ["whoDress", "Portkey_creator.open"],
  ["whoCard", "Portkey_studenid.studentCard"], ["whoSchool", "Portkey_School.school"], ["whoWand", "Portkey_School.wand"], ["whoFloo", "sixski-warp.warpPlayers"], ["whoPets", "sixski-pets.petsManage"]];
function permsFor(player) {
  const perms = {};
  for (const [k] of OWN) perms[k] = can(player, k);
  // v1.9.14 ปุ่ม 🎁 ให้ไอเทม / 💰 ให้เงิน ในหน้า ผู้เล่น ใช้สิทธิ์ของกระเป๋า
  for (const [k, key] of OUT_PERMS) perms[k] = can(player, key);
  const lv = levelOf(player);
  return { perms, head: isHead(player), lv: Number.isFinite(lv) ? lv : 99, rank: rankOf(player) ? { name: rankOf(player).name, color: rankOf(player).color } : null };
}
function broadcastPerms() { for (const p of allPlayers()) send(p, "sixski:perms", permsFor(p)); }
function rankChanged(player, msg) {
  saveRanks();
  setTimeout(() => { applyAllTags(); pushMenu(); }, 50);
  if (msg) log("ranks", player, null, { msg });
  for (const p of allPlayers()) if (isHead(p)) send(p, "sixski:ranks", rankData());
  broadcastPerms();
  setTimeout(syncDirectorAll, 0); // v1.13.0 กล้องผู้กำกับมีผลทันที
  if (msg) notify(player, msg);
}
const findRank = (id) => rk.ranks.find((r) => r.id === String(id)) || null;
const findTopic = (id) => rk.topics.find((t) => t.id === String(id)) || null;
function move(list, item, dir) {
  const i = list.indexOf(item), j = i + (Number(dir) < 0 ? -1 : 1);
  if (i < 0 || j < 0 || j >= list.length) return false;
  [list[i], list[j]] = [list[j], list[i]];
  return true;
}
const RANK_ACTIONS = {
  rkGet(player) { send(player, "sixski:ranks", rankData()); },
  rkAdd(player, d) {
    const name = cleanName(d.name);
    if (!name) return notify(player, "ตั้งชื่อยศก่อน", false);
    if (name.toLowerCase() === HEAD.name.toLowerCase() || rk.ranks.some((r) => r.name.toLowerCase() === name.toLowerCase())) return notify(player, "มียศชื่อนี้แล้ว", false);
    if (rk.ranks.length >= 30) return notify(player, "ยศเต็มแล้ว (30)", false);
    rk.ranks.push({ id: newId("r"), name, color: cleanColor(d.color), perms: [] });
    rankChanged(player, `เพิ่มยศ ${name} แล้ว`);
  },
  rkEdit(player, d) {
    const r = findRank(d.id); if (!r) return notify(player, "ไม่พบยศนี้", false);
    const name = cleanName(d.name) || r.name;
    if (name.toLowerCase() === HEAD.name.toLowerCase() || rk.ranks.some((x) => x !== r && x.name.toLowerCase() === name.toLowerCase())) return notify(player, "มียศชื่อนี้แล้ว", false);
    r.name = name; r.color = cleanColor(d.color || r.color);
    rankChanged(player, `บันทึกยศ ${name} แล้ว`);
  },
  rkDel(player, d) {
    const r = findRank(d.id); if (!r) return notify(player, "ไม่พบยศนี้", false);
    rk.ranks.splice(rk.ranks.indexOf(r), 1);
    let n = 0;
    for (const [acc, m] of Object.entries(rk.members)) if (m.rank === r.id) { delete rk.members[acc]; n++; }
    rankChanged(player, `ลบยศ ${r.name} แล้ว${n ? ` (ถอดยศสมาชิก ${n} คน)` : ""}`);
  },
  rkMove(player, d) {
    const r = findRank(d.id); if (!r) return;
    if (move(rk.ranks, r, d.dir)) rankChanged(player);
  },
  rkPerm(player, d) {
    const r = findRank(d.id); if (!r) return notify(player, "ไม่พบยศนี้", false);
    const keys = (Array.isArray(d.keys) ? d.keys : [d.keys]).map(String).filter((k) => registry.has(k));
    const set = new Set(r.perms);
    for (const k of keys) if (d.on) set.add(k); else set.delete(k);
    r.perms = [...set];
    rankChanged(player);
  },
  rkTopicAdd(player, d) {
    const name = cleanName(d.name, 32);
    if (!name) return notify(player, "ตั้งชื่อหัวข้อก่อน", false);
    if (rk.topics.length >= 30) return notify(player, "หัวข้อเต็มแล้ว (30)", false);
    rk.topics.push({ id: newId("t"), name });
    rankChanged(player, `สร้างหัวข้อ ${name} แล้ว`);
  },
  rkTopicEdit(player, d) {
    const t = findTopic(d.id); if (!t) return;
    t.name = cleanName(d.name, 32) || t.name;
    rankChanged(player);
  },
  rkTopicDel(player, d) {
    const t = findTopic(d.id); if (!t) return;
    rk.topics.splice(rk.topics.indexOf(t), 1);
    for (const k of Object.keys(rk.topicOf)) if (rk.topicOf[k] === t.id) delete rk.topicOf[k]; // ฟังก์ชันกลับไปหัวข้อไฟล์เดิม
    rankChanged(player, `ลบหัวข้อ ${t.name} แล้ว (ฟังก์ชันกลับไปหัวข้อไฟล์เดิม)`);
  },
  rkTopicMove(player, d) {
    const t = findTopic(d.id); if (!t) return;
    if (move(rk.topics, t, d.dir)) rankChanged(player);
  },
  // ย้ายฟังก์ชันเข้าหัวข้อที่สร้างเอง (topicId ว่าง = กลับไปหัวข้อไฟล์เดิม)
  rkAssign(player, d) {
    const key = String(d.key || "");
    if (!registry.has(key)) return;
    if (d.topicId && findTopic(d.topicId)) rk.topicOf[key] = String(d.topicId); else delete rk.topicOf[key];
    rankChanged(player);
  },
  rkMemberSet(player, d) {
    const r = findRank(d.rankId); if (!r) return notify(player, "ไม่พบยศนี้", false);
    const t = findPlayer(d.targetId); if (!t || !accOf(t)) return notify(player, "ไม่พบผู้เล่นนี้ (อาจออกไปแล้ว)", false);
    if (levelOf(t) === 0) return notify(player, "Head_Admin เปลี่ยนยศจากเมนูไม่ได้ (ใช้ console sixski-unhead)", false);
    const old = rk.members[accOf(t)]; // v1.12.0 เปลี่ยนยศแล้วสิทธิ์รายคนยังอยู่
    rk.members[accOf(t)] = { rank: r.id, name: nameOf(t), ...(old && old.allow && old.allow.length ? { allow: old.allow } : {}), ...(old && old.deny && old.deny.length ? { deny: old.deny } : {}) };
    notify(t, `คุณได้รับยศ ${r.name} · กด ${config.key.toUpperCase()} เพื่อเปิดเมนู`);
    log("rank", player, t, { rank: r.name });
    rankChanged(player, `ให้ยศ ${r.name} กับ ${nameOf(t)} แล้ว`);
  },
  // v1.12.0 สิทธิ์รายคน: mode "rank" = ตามยศ · "on" = เปิดให้คนนี้ · "off" = ปิดสำหรับคนนี้
  rkMemberPerm(player, d) {
    const acc = String(d.acc || "");
    const m = rk.members[acc]; if (!m) return notify(player, "ไม่พบสมาชิกนี้", false);
    if (m.rank === HEAD.id) return notify(player, "Head_Admin ใช้ได้ทุกอย่างอยู่แล้ว", false);
    const mode = ["rank", "on", "off"].includes(d.mode) ? d.mode : null; if (!mode) return;
    const keys = (Array.isArray(d.keys) ? d.keys : []).map(String).filter((k) => registry.has(k)).slice(0, 200);
    if (!keys.length) return;
    const allow = new Set(Array.isArray(m.allow) ? m.allow : []), deny = new Set(Array.isArray(m.deny) ? m.deny : []);
    for (const k of keys) { allow.delete(k); deny.delete(k); if (mode === "on") allow.add(k); if (mode === "off") deny.add(k); }
    if (allow.size) m.allow = [...allow]; else delete m.allow;
    if (deny.size) m.deny = [...deny]; else delete m.deny;
    const label = keys.length === 1 ? (registry.get(keys[0]) || {}).label || keys[0] : `${keys.length} อย่าง`;
    const word = { rank: "ตามยศ", on: "เปิดให้", off: "ปิดสำหรับ" }[mode];
    log("ranks", player, null, { msg: `สิทธิ์รายคน ${m.name || acc.slice(0, 8)}: ${label} → ${word}` });
    console.log(`[${RES}] member perm ${m.name || acc.slice(0, 8)}: ${keys.join(",")} -> ${mode} by ${nameOf(player)}`);
    rankChanged(player);
  },
  rkMemberDel(player, d) {
    const acc = String(d.acc || "");
    const m = rk.members[acc]; if (!m) return;
    if (m.rank === HEAD.id) return notify(player, "Head_Admin ถอดยศจากเมนูไม่ได้ (ใช้ console sixski-unhead)", false);
    delete rk.members[acc];
    const t = allPlayers().find((p) => accOf(p) === acc);
    if (t) { notify(t, "คุณถูกถอดยศแล้ว"); send(t, "sixski:close", {}); }
    rankChanged(player, `ถอดยศ ${m.name || acc.slice(0, 8)} แล้ว`);
  },
  // v1.11.0 💾 บันทึก / ↩ คืนค่า ตั้งค่าทุกระบบ (เฉพาะ Head_Admin · ไม่รวมข้อมูลผู้เล่น)
  snapList(player) { sendData(player, "snaps", snapData()); },
  snapSave(player, d) {
    const s = snaps.save(nameOf(player), d.label);
    console.log(`[${RES}] snapshot ${s.id} saved by ${nameOf(player)} (${s.count} files)`);
    log("snapSave", player, null, { msg: `${s.label ? s.label + " · " : ""}${s.count} ไฟล์ จาก ${s.res.length} ระบบ` });
    notify(player, `บันทึกค่าแล้ว (${s.count} ไฟล์ จาก ${s.res.length} ระบบ)`);
    pushSnaps();
  },
  snapRestore(player, d) {
    const r = snaps.restore(d.id, nameOf(player));
    console.log(`[${RES}] snapshot ${r.id} restored by ${nameOf(player)} (${r.count} files) · restart: ${r.res.join(", ")}${r.failed.length ? ` · FAILED: ${r.failed.join(", ")}` : ""}`);
    log("snapRestore", player, null, { msg: `ชุด ${r.meta.label || r.id} · ${r.count} ไฟล์${r.failed.length ? ` · เขียนไม่ได้ ${r.failed.length}` : ""}` });
    notify(player, r.failed.length ? `คืนค่าแล้วบางส่วน เขียนไม่ได้ ${r.failed.length} ไฟล์ (ดู console)` : `คืนค่าแล้ว ${r.count} ไฟล์ · stop แล้วค่อย start ระบบตามรายการ (อย่าใช้ restart)`, !r.failed.length);
    lastRestore = { id: r.id, failed: r.failed, backup: r.backup };
    pushSnaps();
  },
  snapCancel(player) { snaps.cancelPending(); lastRestore = null; log("snapRestore", player, null, { msg: "ยกเลิกรายการรอคืนค่า" }); notify(player, "ยกเลิกรายการรอคืนค่าแล้ว"); pushSnaps(); },
};

// ---------------------------------------------------------------------
// ⚙️ ตั้งค่าเซิร์ฟ (v1.4.0): เวลา / ความเร็วเวลา / สภาพอากาศ / ฤดู — มีผลทั้งเซิร์ฟ เปลี่ยนเงียบ ๆ และจำไว้หลังรีสตาร์ท
// ไฟล์: data\sixski-admin\settings.json
// ---------------------------------------------------------------------
const SETTINGS_FILE = path.join(DATA_DIR, "settings.json");
// ชื่อรูปแบบอากาศ (template) ดึงจากไฟล์เกม · ถ้าอันไหนไม่เปลี่ยนในเกม แก้ชื่อใน settings.json ช่อง "weathers" ได้
const DEFAULT_WEATHERS = [
  { name: "Clear", label: "แจ่มใส" },
  { name: "LightClouds_01", label: "เมฆบาง" },
  { name: "Overcast_01", label: "ครึ้ม" },
  { name: "Misty_01", label: "หมอก" },
  { name: "LightRain_01", label: "ฝนปรอย" },
  { name: "Rainy", label: "ฝนตก" },
  { name: "Stormy_01", label: "พายุ" },
  { name: "SnowLight_01", label: "หิมะเบา" },
  { name: "Snow_01", label: "หิมะ" },
];
const SEASONS = ["ใบไม้ผลิ", "ฤดูร้อน", "ใบไม้ร่วง", "ฤดูหนาว"];
const sv = Object.assign({ weathers: DEFAULT_WEATHERS, weather: null, season: null, scale: null, dayMinutes: null, frozen: false, clock: null, tags: "all", timeOffset: 0 }, readJson(SETTINGS_FILE, {}));
const SETTING_PERMS = ["time", "weather", "season", "tags", "voices"]; // มีอย่างใดอย่างหนึ่ง = เปิดหน้า ตั้งค่าเซิร์ฟ ได้
// v1.19.0 เสียงพูดและซับของเกม (มีผลทั้งเซิร์ฟ): true = เปิด · ศัตรูเปิดไว้ให้รู้ตัวตอนโดนโจมตี · ไม่แตะเสียงของผู้เล่น
const VOICES = { floo: ["เตาผงฟลู", false], world: ["NPC ของเกม", false], characters: ["NPC ที่เราวางเอง", false], npcs: ["ศัตรู", true] };
const voicesNow = () => Object.fromEntries(Object.entries(VOICES).map(([k, [, d]]) => [k, sv.voices && typeof sv.voices[k] === "boolean" ? sv.voices[k] : d]));
function applyVoices(v = voicesNow()) {
  try { if (typeof Audio !== "undefined" && typeof Audio.setDialoguePolicy === "function" && Audio.setDialoguePolicy(v) !== false) return true; } catch (e) { console.warn(`[${RES}] dialogue policy: ${e.message}`); return false; }
  console.warn(`[${RES}] dialogue policy not supported by this ArcaneMP version`); return false;
}
applyVoices();
if (!Array.isArray(sv.weathers) || !sv.weathers.length) sv.weathers = DEFAULT_WEATHERS;
// v1.33.0 สุ่มอากาศตามฤดู: เปิดไว้ตั้งแต่แรก · แอดมินเลือกอากาศเอง = ปิดสุ่ม
sv.wx = { auto: !sv.wx || sv.wx.auto !== false, mins: WX.mins(sv.wx), at: Number(sv.wx && sv.wx.at) || 0, then: (sv.wx && sv.wx.then) || null };
const saveSettings = () => { try { writeJson(SETTINGS_FILE, sv); } catch (e) { console.error(`[${RES}] save settings failed: ${e.message}`); } };
const W = () => (typeof World !== "undefined" ? World : null);
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
// นาฬิกาเดินเอง (ใช้เมื่อเกมไม่รับความเร็วแบบทศนิยม): เก็บเวลาฐาน + เวลาจริงที่ตั้ง
let manual = null; // { base: นาทีของวัน, at: ms, scale }
function manualNow() { return manual ? (manual.base + ((Date.now() - manual.at) / 1000) * manual.scale) % 1440 : null; }
function readClock() {
  if (manual && !sv.frozen) { const t = manualNow(); const c = readClockNative(); return { ...c, h: Math.floor(t / 60), m: Math.floor(t % 60), s: Math.floor((t * 60) % 60), scale: manual.scale }; }
  return readClockNative();
}
function readClockNative() {
  const w = W();
  let h = 12, m = 0, sec = 0, scale = 1, weather = "", season = null;
  try { h = num(w.hour, 12); m = num(w.minute, 0); sec = num(w.second, 0); } catch { /* ไม่มี */ }
  try { scale = num(w.timeScale, 1); } catch { /* ไม่มี */ }
  try { weather = String(w.weather || ""); } catch { /* ไม่มี */ }
  try { season = w.season == null ? null : num(w.season, null); } catch { /* ไม่มี */ }
  return { h, m, s: sec, scale, weather, season };
}
const weatherLabel = (name) => { const w = sv.weathers.find((x) => String(x.name).toLowerCase() === String(name || "").toLowerCase()); return w ? w.label : String(name || ""); };
function clockPayload() {
  const c = readClock();
  const dm = sv.dayMinutes || (sv.scale ? Math.round(1440 / sv.scale / 60) : 24);
  return { h: c.h, m: c.m, s: c.s, scale: sv.frozen ? 0 : c.scale, weather: c.weather, weatherLabel: weatherLabel(c.weather), season: c.season, frozen: !!sv.frozen, day: dm % 60 === 0 ? `${dm / 60} ชม.` : `${dm} นาที` };
}
function callWorld(fn, ...args) {
  const w = W();
  if (!w || typeof w[fn] !== "function") return false;
  try { return w[fn](...args) !== false; } catch (e) { console.warn(`[${RES}] World.${fn} failed: ${e.message}`); return false; }
}
// ส่งนาฬิกาให้ทุกคน (นาฬิกามุมขวาบน)
function pushClock(to) {
  const c = clockPayload();
  for (const p of to ? [to] : allPlayers()) send(p, "sixski:clock", c);
}
setInterval(() => pushClock(), 10000);
// จำเวลาทุก 1 นาที เพื่อกลับมาที่เดิมหลังรีสตาร์ท
setInterval(() => { const c = readClock(); sv.clock = { h: c.h, m: c.m }; saveSettings(); }, 60000);
// ความยาว 1 วันในเกม (นาทีจริง) -> ความเร็ว (นาทีในเกมต่อ 1 วินาทีจริง): 24 นาที = 1 (ปกติของเกม), 120 นาที = 0.2
const scaleOfDay = (min) => 1440 / (Math.max(1, min) * 60);
function currentScale() { if (REAL_CLOCK.on) return scaleOfDay(REAL_CLOCK.dayMinutes); return sv.dayMinutes ? scaleOfDay(sv.dayMinutes) : sv.scale == null ? 1 : sv.scale; }
function applyScale() {
  const keep = readClock();
  manual = null;
  if (sv.frozen) { callWorld("setTimeScale", 0); return true; }
  const v = currentScale();
  const ok = callWorld("setTimeScale", v);
  let got = null; try { got = Number(W().timeScale); } catch { got = null; }
  if (ok && (got == null || !Number.isFinite(got) || Math.abs(got - v) < 0.001)) return true;
  // เกมไม่รับค่านี้ (เช่นทศนิยม): หยุดนาฬิกาเกม แล้วเดินเวลาเองทุก 10 วินาที
  callWorld("setTimeScale", 0);
  manual = { base: keep.h * 60 + keep.m + keep.s / 60, at: Date.now(), scale: v };
  return true;
}
setInterval(() => {
  if (!manual || sv.frozen) return;
  const t = manualNow();
  callWorld("setTime", Math.floor(t / 60), Math.floor(t % 60), Math.floor((t * 60) % 60));
}, 10000);
// v1.9.4 เวลาในเกมตามเวลาไทยจริง (ตามสเปก): 1 วันในเกม = 120 นาทีจริง · 06:00 เวลาไทย = 06:00 ในเกม
// รีสตาร์ทแล้วเวลาไม่คลาด เพราะคำนวณจากเวลาจริงทุกครั้ง (เดิมกลับไปใช้เวลาที่เซฟไว้ทุกนาที)
// ปิดได้ด้วย REAL_CLOCK.on = false (ย้อนกลับไปใช้เวลาที่เซฟไว้เหมือนเดิม)
const REAL_CLOCK = { on: true, dayMinutes: 120, anchorThai: 360, anchorGame: 360 };
/** นาทีของวันในเกม (0-1439) ณ เวลาจริง now */
function realGameMinutes(now = Date.now(), noFreeze = false) {
  // ตอนหยุดเวลา ใช้เวลาที่หยุดไว้ (ให้ Portkey_Dormitory หยุดตามด้วย)
  if (!noFreeze && sv.frozen && sv.clock) return sv.clock.h * 60 + sv.clock.m;
  const thai = ((now / 60000 + 420) % 1440 + 1440) % 1440;               // เวลาไทย (UTC+7) เป็นนาทีของวัน
  const since = ((thai - REAL_CLOCK.anchorThai) % 1440 + 1440) % 1440;   // นาทีจริงตั้งแต่ 06:00 ไทย
  const base = (REAL_CLOCK.anchorGame + since * (1440 / REAL_CLOCK.dayMinutes)) % 1440;
  return ((base + (Number(sv.timeOffset) || 0)) % 1440 + 1440) % 1440;   // + ค่าปรับเวลาทดสอบ (ตั้งจากเมนู เวลา)
}
/** ตั้งเวลาในเกมให้ตรงเวลาจริง (ไม่แตะตอนหยุดเวลา) */
function syncRealTime() {
  if (!REAL_CLOCK.on || sv.frozen) return;
  const t = realGameMinutes();
  if (manual) manual = { ...manual, base: t, at: Date.now() };
  callWorld("setTime", Math.floor(t / 60), Math.floor(t % 60), Math.floor((t * 60) % 60));
}
function applySaved() {
  if (sv.season != null) callWorld("setSeason", sv.season);
  if (sv.weather) callWorld("setWeather", sv.weather);
  if (REAL_CLOCK.on) sv.dayMinutes = REAL_CLOCK.dayMinutes;
  else if (sv.clock) callWorld("setTime", sv.clock.h, sv.clock.m, 0);
  applyScale();
  syncRealTime();
  applyAllTags();
}
/** สุ่มอากาศเมื่อถึงเวลา · force = สุ่มใหม่ทันที (กดสุ่ม / เปลี่ยนฤดู) */
function wxTick(force) {
  if (!sv.wx.auto || (!force && Date.now() < sv.wx.at)) return false;
  const c = readClock(), r = WX.step(force ? { ...sv.wx, then: null } : sv.wx, c.season == null ? 1 : c.season, c.weather, sv.weathers.map((x) => x && x.name), Date.now());
  Object.assign(sv.wx, { at: r.at, then: r.then });
  if (callWorld("setWeather", r.weather)) sv.weather = r.weather;
  saveSettings(); pushClock();
  return true;
}
const wxManual = (name) => { sv.weather = name; Object.assign(sv.wx, { auto: false, at: 0, then: null }); };
const wxAuto = () => { sv.wx.auto = true; return wxTick(true); };
setTimeout(applySaved, 1000);
setTimeout(() => setInterval(() => wxTick(), 15000), 5000);
setInterval(syncRealTime, 60000);
function settingsData() {
  return { ...clockPayload(), dayMinutes: sv.dayMinutes || (sv.scale ? Math.round(1440 / sv.scale / 60) : 24), weathers: sv.weathers, seasons: SEASONS, savedWeather: sv.weather, wx: { auto: sv.wx.auto, mins: sv.wx.mins, list: WX.MINS }, tags: sv.tags, voices: voicesNow() };
}
const SETTING_ACTIONS = {
  setGet: [null, (player) => sendData(player, "settings", settingsData())],
  setTime: ["time", (player, d) => {
    const h = Math.floor(num(d.h, -1)), m = Math.floor(num(d.m, -1));
    if (h < 0 || h > 23 || m < 0 || m > 59) return notify(player, "เวลาไม่ถูกต้อง ใส่แบบ ชั่วโมง:นาที เช่น 22:00", false);
    if (REAL_CLOCK.on && sv.frozen) {
      // หยุดเวลาอยู่: ตั้งเวลาในโลกทันที และเก็บค่าปรับไว้ให้ตรงตอนปลดหยุด
      const base = realGameMinutes(Date.now(), true) - (Number(sv.timeOffset) || 0);
      sv.timeOffset = ((h * 60 + m - base) % 1440 + 1440) % 1440;
      sv.clock = { h, m };
      callWorld("setTime", h, m, 0);
      saveSettings(); pushClock();
    } else if (REAL_CLOCK.on) {
      // v1.9.4 เวลาตามจริง: ตั้งเป็น "ค่าปรับ" แทน เพื่อให้เวลาเดินต่อจากเวลาที่ตั้ง (ใช้ทดสอบได้โดยไม่ต้องรอ)
      const base = realGameMinutes() - (Number(sv.timeOffset) || 0);
      sv.timeOffset = ((h * 60 + m - base) % 1440 + 1440) % 1440;
      saveSettings(); syncRealTime(); pushClock();
    } else {
      if (!callWorld("setTime", h, m, 0)) return notify(player, "ตั้งเวลาไม่ได้ (เซิร์ฟไม่รองรับ)", false);
      if (manual) manual = { ...manual, base: h * 60 + m, at: Date.now() };
      sv.clock = { h, m }; saveSettings();
    }
    log("time", player, null, { time: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` });
    notify(player, `ตั้งเวลาเป็น ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} แล้ว`);
  }],
  // ซิงกับเวลาจริงไทย: ล้างค่าปรับเวลาทดสอบ · ถ้าหยุดเวลาอยู่ ให้หยุดที่เวลาจริงตอนนี้
  syncReal: ["time", (player) => {
    if (!REAL_CLOCK.on) return notify(player, "ปิดระบบเวลาตามจริงอยู่ ซิงไม่ได้", false);
    sv.timeOffset = 0;
    const t = realGameMinutes(Date.now(), true);
    if (sv.frozen) { sv.clock = { h: Math.floor(t / 60), m: Math.floor(t % 60) }; callWorld("setTime", sv.clock.h, sv.clock.m, 0); }
    else syncRealTime();
    if (manual) manual = { ...manual, base: t, at: Date.now() };
    saveSettings(); pushClock();
    log("time", player, null, { sync: "real" });
    notify(player, `ซิงเวลาตามจริงแล้ว (${String(Math.floor(t / 60)).padStart(2, "0")}:${String(Math.floor(t % 60)).padStart(2, "0")})`);
  }],
  // v1.5.0 ความยาว 1 วันในเกม เป็นนาทีจริง (24 = ปกติของเกม, 120 = 2 ชม.)
  setDay: ["time", (player, d) => {
    const min = Math.round(num(d.minutes, -1));
    if (min < 3 || min > 10080) return notify(player, "ความยาววันต้องอยู่ระหว่าง 3 นาที ถึง 7 วัน", false);
    sv.dayMinutes = min; sv.scale = null; saveSettings();
    applyScale();
    const txt = min % 60 === 0 ? `${min / 60} ชม.` : `${min} นาที`;
    log("day", player, null, { day: txt });
    notify(player, sv.frozen ? `ตั้ง 1 วันในเกม = ${txt} แล้ว (ยังหยุดเวลาอยู่)` : `ตั้ง 1 วันในเกม = ${txt} แล้ว`);
  }],
  setFreeze: ["time", (player, d) => {
    const on = !!d.on;
    const c = readClock();
    sv.frozen = on;
    if (on) { sv.clock = { h: c.h, m: c.m }; sv.frozenAt = Date.now(); callWorld("setTime", c.h, c.m, 0); }
    applyScale();
    if (!on && manual) manual = { ...manual, base: c.h * 60 + c.m, at: Date.now() };
    saveSettings();
    log("freeze", player, null, { on });
    notify(player, on ? "หยุดเวลาแล้ว" : "ให้เวลาเดินต่อแล้ว");
  }],
  // v1.5.0 ใครเห็นป้ายบนหัว: all = ทุกคน · admins = เฉพาะคนที่มียศ · off = ปิด
  setTags: ["tags", (player, d) => {
    const mode = ["all", "admins", "off"].includes(d.mode) ? d.mode : null;
    if (!mode) return;
    sv.tags = mode; saveSettings();
    applyAllTags();
    const txt = { all: "ทุกคนเห็น", admins: "เฉพาะแอดมินเห็น", off: "ปิด" }[mode];
    log("tags", player, null, { mode: txt });
    notify(player, `ป้ายบนหัว: ${txt}`);
  }],
  // v1.19.0 เปิดปิดเสียงพูดและซับของเกม ทีละแบบ
  setVoice: ["voices", (player, d) => {
    const k = String(d.k || ""); if (!Object.prototype.hasOwnProperty.call(VOICES, k)) return;
    const next = { ...voicesNow(), [k]: d.on === true };
    if (!applyVoices(next)) return notify(player, "เปลี่ยนเสียงพูดไม่ได้ ArcaneMP รุ่นนี้ไม่รองรับ", false);
    sv.voices = next; saveSettings();
    log("voices", player, null, { name: VOICES[k][0], on: next[k] });
    notify(player, `เสียงพูด${VOICES[k][0]}: ${next[k] ? "เปิด" : "ปิด"}`);
  }],
  setWeather: ["weather", (player, d) => {
    const name = String(d.name || "").trim().slice(0, 64);
    if (!name) return notify(player, "เลือกสภาพอากาศก่อน", false);
    if (name === "auto") {
      wxAuto(); log("weather", player, null, { weather: "สุ่มเปลี่ยนเอง" });
      return notify(player, `อากาศสุ่มเปลี่ยนเองแล้ว · ตอนนี้ ${weatherLabel(sv.weather)}`);
    }
    if (!callWorld("setWeather", name)) return notify(player, "เปลี่ยนสภาพอากาศไม่ได้", false);
    wxManual(name); saveSettings();
    log("weather", player, null, { weather: weatherLabel(name) });
    notify(player, `เปลี่ยนสภาพอากาศเป็น ${weatherLabel(name)} แล้ว`);
  }],
  setWeatherMins: ["weather", (player, d) => {
    if (!WX.MINS.includes(Number(d.n))) return notify(player, "เลือกความถี่ก่อน", false);
    sv.wx.mins = Number(d.n); if (sv.wx.auto && !sv.wx.then) sv.wx.at = Math.min(sv.wx.at || Infinity, Date.now() + sv.wx.mins * 60000);
    saveSettings(); notify(player, `อากาศเปลี่ยนทุกประมาณ ${sv.wx.mins} นาที`);
  }],
  setSeason: ["season", (player, d) => {
    const n = Math.floor(num(d.n, -1));
    if (n < 0 || n > 3) return notify(player, "เลือกฤดูก่อน", false);
    if (!callWorld("setSeason", n)) return notify(player, "เปลี่ยนฤดูไม่ได้ (เซิร์ฟไม่รองรับ)", false);
    sv.season = n; saveSettings(); wxTick(true);
    log("season", player, null, { season: SEASONS[n] });
    notify(player, `เปลี่ยนฤดูเป็น ${SEASONS[n]} แล้ว`);
  }],
};

// ---------------------------------------------------------------------
// ต้องจัดการ (ในหน้า แดชบอร์ด) · 🚫 รายชื่อแบน · ข้อความกิจกรรม
// ---------------------------------------------------------------------
function sendData(player, kind, data) { send(player, "sixski:data", { kind, data }); }
const isToday = (iso) => { const d = new Date(iso); const n = new Date(); return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate(); };
function banList() {
  expireBans();
  return Object.entries(bans).map(([acc, b]) => ({ acc, name: lastName(acc, b.name), sub: subOf(acc), reason: b.reason || "", by: withTag(b.by || "", b.ba), at: b.at || null, has: Object.keys(b.ids || {}), alts: (b.alts || []).length, ipBan: !!b.ipBan, tries: b.tries || 0, until: b.until || 0 })).sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
/** v1.32.0 เรื่องค้างที่คนนี้จัดการได้ · ว่าง = ไม่ขึ้นอะไร (เดิมอยู่หน้าภาพรวม) */
function todoOf(player) {
  const todo = [];
  if (isHead(player)) {
    const granted = new Set(rk.ranks.flatMap((r) => r.perms));
    const lonely = [...registry.values()].filter((p) => !granted.has(p.key));
    if (lonely.length && rk.ranks.length) todo.push({ kind: "perms", tag: "ยังไม่ตั้งสิทธิ์", color: "y", title: "ฟังก์ชันที่ยังไม่มียศไหนใช้ได้", sub: lonely.slice(0, 4).map((p) => p.label).join(" · ") + (lonely.length > 4 ? " …" : ""), count: `${lonely.length} อย่าง`, page: "ranks", go: "ไปจัดการยศ" });
    if (!rk.ranks.length) todo.push({ kind: "ranks", tag: "ยังไม่มียศ", color: "y", title: "ยังไม่ได้สร้างยศ", sub: "สร้างยศแล้วให้ยศกับแอดมิน", count: "", page: "ranks", go: "ไปจัดการยศ" });
  }
  const bannedToday = can(player, "ban") ? banList().filter((b) => b.at && isToday(b.at)) : [];
  if (bannedToday.length) todo.push({ kind: "bans", tag: "แบนวันนี้", color: "r", title: "ผู้เล่นถูกแบนวันนี้", sub: `ล่าสุด: ${bannedToday[0].name} โดย ${bannedToday[0].by}`, count: `${bannedToday.length} คน`, page: "bans", go: "ดูรายชื่อ" });
  if (sv.frozen && can(player, "time")) {
    const c = readClock();
    todo.push({ kind: "frozen", tag: "ตั้งค่าค้าง", color: "b", title: "เวลาในเกมหยุดอยู่", sub: `หยุดที่ ${String(c.h).padStart(2, "0")}:${String(c.m).padStart(2, "0")}`, count: "", page: "settings", go: "ไปตั้งค่า" });
  }
  // v1.34.0 งานรอของหน้าอื่น = เลขแดงหลังชื่อเมนู
  for (const x of extsFor(player)) if (x.n) { const i = menu.items.find((m) => m.kind === "page" && m.page === x.id); todo.push({ kind: "ext", tag: "รออยู่", color: "y", title: (i && i.name) || (exts.get(x.id) || {}).name || x.id, sub: "มีเรื่องรอแอดมินจัดการ", count: String(x.n), page: x.id, go: "เปิดหน้า" }); }
  return todo;
}
// ---------------------------------------------------------------------
// v1.34.0 แดชบอร์ด + หน้าผู้เล่น
// ---------------------------------------------------------------------
const HOUSE_IDS = ["Gryffindor", "Slytherin", "Ravenclaw", "Hufflepuff"];
const MAX_PLAYERS = (() => { const n = Number((readJson(path.join(path.resolve(RES_DIR, "..", ".."), "server.json"), {}) || {}).maxplayers); return n > 0 ? Math.floor(n) : 0; })();
function houseBook() {   // accountId -> บ้าน (รวมคนออฟไลน์)
  const a = dormApi(), m = new Map();
  try { if (a && typeof a.members === "function") for (const r of a.members()) m.set(accFrom(r.key), r); } catch (e) { console.error(`[${RES}] Portkey_Dormitory members() failed: ${e && e.message}`); }
  return m;
}
/** ทุกบัญชีที่เคยเข้าเซิร์ฟและมีตัวละคร (ตั้งแต่ v1.21.0) + คนที่คัดสรรแล้ว */
function everyone() {
  const book = houseBook(), on = new Map(allPlayers().map((p) => [accOf(p), p])), out = [];
  for (const acc of new Set([...Object.keys(people), ...book.keys()])) {
    const r = people[acc] || {}, h = book.get(acc), p = on.get(acc); if (!p && !r.c && !h) continue;
    const rank = rankOf(acc), lv = levelOf(acc);
    out.push({ acc, id: p ? String(sidOf(p)) : "", nickname: p ? nameOf(p) : lastName(acc, h && h.name), sub: subOf(p || acc), house: p ? houseOfP(p) : (h && h.house) || "", seen: p ? 0 : Math.max(r.seen || 0, (h && h.lastSeen) || 0), rank: rank ? rank.name : "", color: rank ? rank.color : "", lv: Number.isFinite(lv) ? lv : 99, warns: warnCount(acc), banned: !!bans[acc] });
  }
  for (const p of allPlayers()) if (!accOf(p)) out.push({ acc: "", id: String(sidOf(p)), nickname: nameOf(p), sub: subOf(p), house: houseOfP(p), seen: 0, rank: "", color: "", lv: 99, warns: 0 });
  return out.sort((a, b) => (b.id ? 1 : 0) - (a.id ? 1 : 0) || b.seen - a.seen || a.nickname.localeCompare(b.nickname, "th"));
}
function dashData(player) {
  expireBans();
  const all = everyone(), n = (fn) => all.filter(fn).length;
  return { online: allPlayers().length, max: MAX_PLAYERS, total: all.length, noHouse: n((x) => !x.house), banned: Object.keys(bans).length, wxAuto: !!sv.wx.auto,
    houses: HOUSE_IDS.map((id) => ({ id, online: n((x) => x.house === id && x.id), members: n((x) => x.house === id) })), todo: todoOf(player) };
}
/** เลือดเป็น % · เกมให้อ่านจาก Pvp.getVitals (player.health ว่าง) · ยังไม่รู้ = null */
function hpPct(t) {
  const pct = (h, mx) => (h != null && Number.isFinite(Number(h)) && Number(mx) > 0 ? Math.max(0, Math.min(100, Math.round((h / mx) * 100))) : null);
  let v = null;
  try { const x = typeof Pvp !== "undefined" && Pvp && typeof Pvp.getVitals === "function" ? Pvp.getVitals(t.id) : null; if (x) v = pct(x.hp, x.max); } catch { /* ไม่มี */ }
  if (v == null) { try { v = pct(t.health, t.maxHealth); } catch { /* ไม่มี */ } }
  return v;
}
/** ข้อมูลในแถบที่กางใต้ชื่อ · คนที่ไม่มีสิทธิ์เต็มไม่เห็นเงิน */
function playerInfo(player, t) {
  const o = { id: String(sidOf(t)), down: isDown(t), warns: warnCount(accOf(t)), house: houseOfP(t), hp: null, food: null, water: null };
  o.hp = hpPct(t);
  try { const n = rpNeeds() && rpNeeds().get(t); if (n) { o.food = Math.round(n.food); o.water = Math.round(n.water); } } catch { /* ไม่มี */ }
  try { const D = dunApi(), e = D && typeof D.expOf === "function" ? D.expOf(t) : null; if (e && e.lv) o.level = e.lv; } catch { /* ไม่มี */ }
  const ch = activeChar(t); if (ch && ch.at) o.created = ch.at;
  if (!isFull(player)) return o;
  const b = bagApi(); try { if (b && typeof b.money === "function") { o.money = b.money(t); o.galleon = typeof b.galleon === "function" ? b.galleon(t) : 0; } } catch { /* ไม่มี */ }
  const m = micApi(); try { if (m && typeof m.setMuted === "function") o.muted = !!m.isMuted(t); } catch { /* ไม่มี */ }
  return o;
}
// ---------------------------------------------------------------------
// 📜 ข้อความกิจกรรมภาษาไทย + ค้นหา (v1.14.0) · รายการเก็บเป็นข้อมูลดิบ แปลงเป็นข้อความตอนส่ง
// ---------------------------------------------------------------------
// ประเภทของระบบอื่น (ขึ้นต้นด้วย): [คำขึ้นต้น, หมวด, ไอคอน, ชื่อระบบ]
const ACT_FROM = [
  ["studentCard", "school", "🪪", "บัตรนักเรียน"], ["school", "school", "🏫", "โรงเรียน"], ["dorm", "school", "🏠", "หอพัก"], ["book", "school", "📖", "หนังสือ"], ["clothesYear", "school", "🎓", "ชุดนักเรียน"],
  ["catalog", "world", "📦", "ไอเท็ม"], ["category", "world", "🗂", "หมวดไอเท็ม"], ["images", "world", "🖼", "คลังรูป"], ["library", "world", "🗃", "คลังท่า / ของถือ"], ["settings", "world", "⚙️", "ตั้งค่า"], ["restock", "world", "🏪", "เติมสต็อก"], ["shop", "world", "🏪", "ร้านค้า"],
  ["buy", "world", "🛒", "ซื้อของ"], ["sell", "world", "💱", "ขายของ"], ["use", "world", "🖐", "ใช้ของ"], ["drop", "world", "🗑", "ทิ้งของ"],
  ["clothes", "world", "👗", "ชุด"], ["skills", "world", "🪄", "คาถา"], ["farm", "world", "🌱", "ฟาร์ม"], ["fish", "world", "🎣", "ตกปลา"], ["pets", "world", "🐾", "สัตว์เลี้ยง"], ["mounts", "world", "🧹", "พาหนะ"],
  ["dungeon", "world", "🕷", "ดันเจี้ยน"], ["treasure", "world", "🗺", "สมบัติ"], ["potion", "world", "🧪", "ปรุงยา"], ["props", "world", "🪑", "พร็อพ"], ["npc", "world", "🧍", "NPC"], ["fx", "world", "✨", "เอฟเฟกต์"], ["emote", "world", "🕺", "ท่าทาง"], ["mic", "player", "🎙", "ไมค์"],
  ["morph", "player", "🎭", "แปลงร่าง"], ["pkcreator", "player", "🧑", "สร้างตัวละคร"],
];
const actFrom = (type) => ACT_FROM.find(([k]) => String(type).startsWith(k)) || null;
const actVerb = (k) => (/Add$/.test(k) ? "เพิ่ม" : /Del$/.test(k) ? "ลบ" : /(Edit|Set)$/.test(k) ? "แก้" : "");
const ACT_WORD = { name: "ชื่อ", label: "ชื่อ", item: "ไอเท็ม", itemId: "ไอเท็ม", qty: "จำนวน", count: "จำนวน", n: "จำนวน", amount: "จำนวน", price: "ราคา", cost: "ราคา", gain: "ได้เงิน", total: "รวม", cur: "สกุลเงิน", currency: "สกุลเงิน", shop: "ร้าน",
  create: "เพิ่ม", add: "เพิ่ม", delete: "ลบ", remove: "ลบ", edit: "แก้", update: "แก้", set: "ตั้ง", move: "ย้าย", moveHere: "ย้ายมาที่ตัว", copy: "ทำสำเนา", apply: "ใช้แม่แบบ", enable: "เปิด", disable: "ปิด", give: "ให้", got: "ได้", from: "จาก", to: "เป็น", moved: "ย้าย", category: "หมวด",
  house: "บ้าน", year: "ปี", slot: "ช่อง", after: "หลังแก้", before: "ก่อนแก้", plant: "ต้นไม้", point: "จุด", spot: "จุด", grade: "ระดับ", act: "คำสั่ง", id: "รหัส", type: "ชนิด", kind: "ชนิด", key: "รหัส", names: "ชื่อ", changes: "รายชื่อ", owner: "เจ้าของ", refund: "คืนของ",
  addPoint: "เพิ่มจุดลงทะเบียน", delPoint: "ลบจุดลงทะเบียน", addRound: "เพิ่มรอบลงทะเบียน", delRound: "ลบรอบลงทะเบียน", addSubject: "เพิ่มวิชา", delSubject: "ลบวิชา", curriculum: "หลักสูตร", promote: "เลื่อนชั้น", promoteRule: "กติกาเลื่อนชั้น", unenroll: "ถอนวิชา", giveSkin: "ให้สกินไม้",
  savePart: "แก้แบบไม้", delPart: "ลบแบบไม้", wandRule: "กติกาไม้", wandQuestion: "แก้คำถาม", bagImage: "รูปบัตร", photo: "รูปบนบัตร", settings: "ตั้งค่า", grant: "ให้สกิล", revoke: "ถอนสกิล", scroll: "ให้คัมภีร์", bulk: "ทั้งหมวด", learn: "เรียน", levelUp: "เลเวลเป็น", setLv: "ตั้งเลเวล", exp: "ให้ EXP",
  mute: "ไมค์", ranges: "ระยะเสียง", transmog: "ร่าง", place: "ที่", reason: "เหตุผล", why: "เพราะ", preset: "ค่าชุด", snapshot: "บันทึกค่า" };
const actWord = (k) => ACT_WORD[k] || actVerb(k) || k;
const actVal = (v) => (v === true ? "เปิด" : v === false ? "ปิด" : v && typeof v === "object" ? "" : String(v).slice(0, 120));
const actDetail = (d) => Object.entries(d || {}).filter(([k, v]) => v != null && v !== "" && typeof v !== "object" && !["by", "x", "y", "z"].includes(k)).map(([k, v]) => (["msg", "what", "text"].includes(k) ? actVal(v) : `${actWord(k)}: ${actVal(v)}`)).join(" · ");
const ACT_TEXT = {
  heal: ["player", "💚", (t) => `เติมเลือด ${t}`], needs: ["player", "🍞", (t) => `ฟื้นฟูอาหาร + น้ำ ${t}`], revive: ["player", "💫", (t) => `ช่วยชีวิต ${t}`],
  self: ["player", "🛡", (t, d) => { const k = Object.keys(d).find((x) => x !== "by"); return `${{ god: "อมตะ", invisible: "ล่องหน", fly: "บิน" }[k] || k} ${d[k] ? "เปิด" : "ปิด"}`; }],
  teleport: ["player", "🌀", (t, d) => `วาร์ป ${t || "ตัวเอง"} → ${d.place || `${Math.round(d.x)}, ${Math.round(d.y)}, ${Math.round(d.z)}`}`],
  goto: ["player", "🏃", (t) => `ไปหา ${t}`], bring: ["player", "🧲", (t) => `ดึง ${t} มาหา`], bringAll: ["player", "🧲", (t, d) => `ดึงผู้เล่น ${d.n} คนไป ${d.place || ""}`],
  announce: ["player", "📢", (t, d) => `ประกาศ "${String(d.text || "").slice(0, 60)}"${d.web ? " (จากเว็บ)" : ""}`],
  warn: ["punish", "⚠️", (t, d) => `เตือน ${t}${d.n ? ` (ครั้งที่ ${d.n})` : ""}`], kick: ["punish", "👢", (t) => `เตะ ${t}`],
  ban: ["punish", "🚫", (t, d) => `แบน ${t}${d.len ? ` ${d.len}` : ""}`], unban: ["punish", "✅", (t, d) => `ปลดแบน ${t}${d.auto ? " (ครบกำหนด)" : ""}`],
  rank: ["world", "🎖", (t, d) => `ให้ยศ ${d.rank} → ${t}`], ranks: ["world", "🎖", (t, d) => d.msg || "แก้ยศ"], menu: ["world", "📋", (t, d) => d.msg || "แก้เมนู"],
  time: ["world", "🕒", (t, d) => `ตั้งเวลา ${d.time}`], day: ["world", "🕒", (t, d) => `1 วันในเกม = ${d.day}`], freeze: ["world", "🕒", (t, d) => (d.on ? "หยุดเวลา" : "ให้เวลาเดินต่อ")],
  timeScale: ["world", "🕒", (t, d) => `ความเร็วเวลา ${d.scale}`], weather: ["world", "⛅", (t, d) => `สภาพอากาศ → ${d.weather}`], season: ["world", "🍂", (t, d) => `ฤดู → ${d.season}`],
  voices: ["world", "🔊", (t, d) => `เสียงพูด${d.name} → ${d.on ? "เปิด" : "ปิด"}`],
  tags: ["world", "🏷", (t, d) => `ป้ายบนหัว → ${{ all: "ทุกคนเห็น", admins: "เฉพาะแอดมินเห็น", off: "ปิด" }[d.mode] || d.mode}`], preset: ["world", "⚙️", (t, d) => `ใช้ชุด ${d.name}${d.done ? ` (${d.done})` : ""}`],
  item: ["give", "🎁", (t, d) => `${d.qty < 0 ? "หัก" : "ให้"} ${d.label || d.itemId} x${Math.abs(d.qty)} ${d.qty < 0 ? "จาก" : "แก่"} ${t}${d.box ? " (กล่องแอดมิน)" : ""}`],
  giftPack: ["give", "📦", (t, d) => `${d.del ? "ลบ" : d.edit ? "แก้" : "สร้าง"}แพ็กเกจ ${d.name}`],
  giftSend: ["give", "🌍", (t, d) => (d.stop ? `หยุดแจก ${d.what}` : `แจก ${d.what} ${d.all ? "ให้ทุกคนที่เข้าเกม" : `ให้ ${d.n} คน`}`)],
  giftCode: ["give", "🎟️", (t, d) => `${d.del ? "ลบ" : d.edit ? "แก้" : "สร้าง"}โค้ด ${d.code}${d.name ? ` (${d.name})` : ""}`],
  giftOpen: ["give", "🎁", (t, d) => `เปิดกล่อง ${d.name}`], giftUse: ["give", "🎟️", (t, d) => `ใช้โค้ด ${d.code} ได้ ${d.name}`],
  boxBurn: ["give", "🔥", (t, d) => `ทำลายของทั้งกล่องแอดมิน ${d.n} ชิ้น`],
  money: ["give", "💰", (t, d) => (t ? `${d.amount < 0 ? "หักเงิน" : "ให้เงิน"} ${Math.abs(d.amount)} ${d.currency || ""} ${d.amount < 0 ? "จาก" : "แก่"} ${t}` : `เงินเปลี่ยน ${d.amount}`)],
  viewBag: ["player", "🎒", (t) => `ดูกระเป๋าของ ${t}`], give: ["give", "🤝", (t, d) => `ผู้เล่นให้ ${d.label || d.itemId} x${d.qty} แก่ ${t}`], giveMoney: ["give", "🤝", (t, d) => `ผู้เล่นให้เงิน ${d.amount} ${d.currency || ""} แก่ ${t}`],
  needsCfg: ["world", "🍗", (t, d) => `ตั้งค่าสถานะตัวละคร${d.what ? `: ${d.what}` : ""}`], snapSave: ["world", "💾", () => "บันทึกค่าทั้งเซิร์ฟ"], snapRestore: ["world", "⏪", () => "คืนค่าทั้งเซิร์ฟ"],
};
/** รายการดิบ -> { t, by, cat, icon, text, sub } */
function actView(a) {
  const d = a.d || {}, t = a.target ? withTag(String(a.target), a.acc) : "", f = ACT_TEXT[a.type], x = actFrom(a.type);
  const o = { t: a.t, by: a.by === "console" && ACT_PUNISH.has(a.type) ? d.by || "ระบบ" : withTag(a.by, a.ba), sys: isSysAct(a), cat: "world", icon: "🛠", text: "", sub: "" };
  try {
    if (f) { o.cat = f[0]; o.icon = f[1]; o.text = f[2](t, d); if (d.reason) o.sub = `เหตุผล: ${d.reason}`; } else if (a.type === "studentCard" && d.changes) {
      o.cat = "school"; o.icon = "🎓"; o.text = `${d.undo ? "ย้อนกลับชั้นปี" : "แก้ชั้นปี"} ${d.count} คน`; o.sub = String(d.changes);
    } else {
      const giving = t && ["scroll", "give", "giveSkin", "exp"].some((k) => d[k] != null) || (a.type === "studentCard" && d.give != null) || (a.type === "school" && d.giveSkin != null);
      const verb = actVerb(a.type);
      o.cat = giving ? "give" : x ? x[1] : "world"; o.icon = x ? x[2] : "🛠";
      o.text = `${verb ? verb + " " : ""}${x ? x[3] : `รายการอื่น (${a.type})`}${t ? ` · ${t}` : ""}`; o.sub = actDetail(d);
    }
  } catch { o.text = String(a.type); }
  return o;
}
// ---------------------------------------------------------------------
// 📒 Log รายวัน (v1.23.0): แปลงรายการดิบเป็นข้อความ แล้วให้ serverlog.js เขียนไฟล์
// ---------------------------------------------------------------------
const nameMaps = new Map(); // ชนิด -> { at, map } ชื่อไทยของรหัสจากระบบอื่น จำ 1 นาที
const NAME_FROM = {
  item: () => Exports.get("Portkey_Bag", "api").items().map((x) => [x.id, x.label]),
  spell: () => Exports.get("Portkey_Skills", "api").lessonList().map((x) => [x.key, x.en || x.th]),
  pet: () => Exports.get("sixski-pets", "api").species().map((x) => [x.sp, x.th]),
  morph: () => Exports.get("Portkey_NPC", "api").morphs().map((x) => [x.id, x.th]),
};
const pretty = (id) => String(id || "").replace(/^[a-z]+_(?=[a-z])/, "").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").trim() || String(id || "");
function nameFrom(kind, id) {
  id = String(id || "");
  let c = nameMaps.get(kind);
  if (!c || Date.now() - c.at > 60000) { c = { at: Date.now(), map: new Map() }; try { c.map = new Map(NAME_FROM[kind]()); } catch { /* ระบบนั้นไม่ได้เปิด */ } nameMaps.set(kind, c); }
  return c.map.get(id) || "";
}
const slogName = (kind, id) => (kind === "potion" ? nameFrom("item", `potion_${id}`) || nameFrom("item", id) : kind === "talent" ? nameFrom("spell", id) : nameFrom(kind, id)) || pretty(id);
const small = (v) => (v === true ? "เปิด" : v === false ? "ปิด" : v == null || v === "" ? "ว่าง" : String(v).slice(0, 40));
function slogDiff(b, a) {
  if (!b || !a || typeof b !== "object" || typeof a !== "object" || Array.isArray(a)) return "";
  const out = [];
  for (const k of Object.keys(a)) if ((a[k] === null || typeof a[k] !== "object") && (b[k] == null || typeof b[k] !== "object") && a[k] !== b[k] && !(a[k] == null && b[k] == null)) out.push(`${actWord(k)}: ${small(b[k])} → ${small(a[k])}`);
  return out.length > 4 ? `${out.slice(0, 4).join(" · ")} และอีก ${out.length - 4} อย่าง` : out.join(" · ");
}
/** ร้านค้า: ราคาไหนเปลี่ยน เพิ่มหรือเอาอะไรออก */
function slogStock(b, a) {
  const out = [];
  for (const k of ["stock", "buy"]) {
    if (!b || !a || !Array.isArray(b[k]) || !Array.isArray(a[k])) continue;
    const old = new Map(b[k].map((x) => [x.itemId, x])), to = new Set(a[k].map((x) => x.itemId)), w = k === "buy" ? "รับซื้อ " : "";
    for (const x of a[k]) { const y = old.get(x.itemId), nm = w + slogName("item", x.itemId); if (!y) out.push(`เพิ่ม ${nm} ราคา ${x.price}`); else if (y.price !== x.price) out.push(`${nm} ${y.price} → ${x.price}`); }
    for (const x of b[k]) if (!to.has(x.itemId)) out.push(`เอา ${w}${slogName("item", x.itemId)} ออก`);
  }
  return out.length > 4 ? `${out.slice(0, 4).join(" · ")} และอีก ${out.length - 4} อย่าง` : out.join(" · ");
}
/** คนนี้คือใครแบบถาวร: เลขตัวละคร · ไม่มี = บัญชี */
const slogId = (p) => { if (!p || typeof p !== "object") return ""; const ch = activeChar(p); return ch && ch.id ? `c${ch.id}` : accOf(p); };
function slogAdd(a, actor, target) {
  const d = a.d || {}, t = a.target ? withTag(String(a.target), a.acc) : "", sys = a.by === "console", x = actFrom(a.type), verb = actVerb(a.type);
  const f = SL.describe(a.type, d, {
    t, admin: !a.s && !sys, byPlayer: a.s === 1, item: (id) => slogName("item", id), name: slogName, gear: pretty, things: (g) => (typeof g === "string" ? g : Array.isArray(g) ? g.map((y) => (y && y.itemId ? `${slogName("item", y.itemId)} x${y.qty || y.n || 1}` : typeof y === "string" ? y : "")).filter(Boolean).join(", ") : ""),
    rest: (y) => actDetail(y), diff: slogDiff, stock: slogStock, sys: (r) => { for (const e of exts.values()) if (e.resource === r && e.name) return e.name; return FRIENDLY[r] || r || "ระบบ"; },
    head: `${verb ? verb + " " : ""}${x ? x[3] : `รายการอื่น (${a.type})`}${t ? ` ${t}` : ""}`,
  });
  if (!f) return false;
  return slog.add({ t: (a.type === "sorted" && Number(d.at)) || a.t, k: f.k, n: !sys ? withTag(a.by, a.ba) : f.who || (f.self && t) || "ระบบ", x: f.x, s: f.s, h: f.h, g: f.g, a: (a.type !== "letter" && /^c\d+$/.test(d.who) && d.who) || (actor && slogId(actor)) || a.ba || (sys && d.who) || "", b: (a.type === "letter" && d.who) || (target && slogId(target)) || a.acc || a.target || "" });
}
/** ครั้งแรกที่ใช้: เอากิจกรรมเดิมที่ยังไม่เกิน 30 วันใส่ให้ด้วย */
function slogImport() {
  if (!slog.fresh) return 0;
  let k = 0;
  for (const a of activity.concat(activitySys).sort((x, y) => x.t - y.t)) { try { if (a.t > Date.now() - slog.keepMs && slogAdd(a)) k++; } catch { /* ข้ามรายการที่อ่านไม่ได้ */ } }
  slog.flush();
  return k;
}
/** ผลคัดบ้านที่มีอยู่แล้ว (Portkey_Dormitory): [{ at, name, acc, cid, house, given, moved }] ส่งซ้ำได้ ไม่เพิ่มซ้ำ */
function slogHouses(list) {
  let k = 0;
  for (const r of Array.isArray(list) ? list : []) {
    const at = Number(r && r.at) || 0, acc = accFrom(r && r.acc), who = r && r.cid ? `c${r.cid}` : acc;
    if (!at || !r.name || slog.hasHouse(at, [who, acc, r.name])) continue;
    if (slogAdd({ t: at, type: "sorted", by: String(r.name), target: null, ba: acc, s: 1, d: { house: r.house, given: r.given === true, moved: r.moved === true, at } }, null, null)) k++;
  }
  return k;
}
/** v1.24.0 บอร์ดประกาศ (Portkey_Board): { at, name, cid, act, scope, title, text, days, owner, img, pic: { id, full, thumb } }
 *  actor = ผู้เล่นที่ทำตอนนี้ · null = รายการเก่า ใช้ชื่อกับเวลาในรายการ · คืน true = รับไว้แล้ว ไม่ต้องส่งซ้ำ */
function slogBoard(actor, r) {
  if (!r || typeof r !== "object") return false;
  const at = Number(r.at) || 0; if (!actor && !(at > Date.now() - slog.keepMs)) return true;   // เก่าเกิน 30 วัน ไม่ต้องเก็บ
  const s = (v, max) => String(v == null ? "" : v).slice(0, max);
  const d = { act: s(r.act, 12), scope: s(r.scope, 20), title: s(r.title, 60), text: s(r.text, 500), days: Number(r.days) || 0, owner: s(r.owner, 60), img: !!r.img, pic: slog.keepPic(r.pic), who: /^\w+$/.test(r.cid || "") ? `c${r.cid}` : "" };
  if (actor) log("boardNote", actor, null, d);
  else slogAdd({ t: at, type: "boardNote", by: s(r.name, 60) || "?", target: null, s: 1, d }, null, null);
  return true;
}
const INFO_ACTIONS = {
  // v1.10.0 หน้า ความปลอดภัย
  secGet: ["security", (player) => sendData(player, "security", sec.view())],
  secUrl: ["security", (player, d) => {
    const r = sec.setUrl(d.url);
    if (!r.ok) return notify(player, r.error, false);
    log("menu", player, null, { msg: d.url ? "ตั้ง Discord webhook" : "ลบ Discord webhook" });
    notify(player, d.url ? "บันทึก Webhook แล้ว · กด ทดสอบส่ง เพื่อเช็ก" : "ลบ Webhook แล้ว ไม่ส่งไป Discord");
    sendData(player, "security", sec.view());
  }],
  secOn: ["security", (player, d) => {
    const r = sec.setOn(String(d.kind || ""), !!d.on);
    if (!r.ok) return notify(player, r.error, false);
    notify(player, `${sec.EVENTS[d.kind]}: ${d.on ? "ส่ง" : "ไม่ส่ง"}`);
    sendData(player, "security", sec.view());
  }],
  secWatch: ["security", (player, d) => {
    const p = d.patch && typeof d.patch === "object" ? d.patch : {};
    const r = sec.setWatch({ ...(typeof p.on === "boolean" ? { on: p.on } : {}), ...(p.windowMin != null ? { windowMin: p.windowMin } : {}), ...(p.kickAt != null ? { kickAt: p.kickAt } : {}), ...(p.banAt != null ? { banAt: p.banAt } : {}) });
    if (!r.ok) return notify(player, r.error, false);
    log("menu", player, null, { msg: `ระบบเฝ้าระวัง: ${JSON.stringify(sec.get().watch)}` });
    notify(player, "บันทึกแล้ว");
    sendData(player, "security", sec.view());
  }],
  secTest: ["security", (player) => {
    sec.test(nameOf(player)).then((r) => {
      notify(player, r.ok ? "ส่งข้อความทดสอบแล้ว ดูในห้อง Discord ได้เลย" : `ส่งไม่ได้: ${r.error}`, r.ok);
      sendData(player, "security", sec.view());
    }).catch((e) => notify(player, `ส่งไม่ได้: ${e && e.message}`, false));
  }],
  // v1.14.0 หน้ารายชื่อแบน = แบนอยู่ + ใบเตือน + เพิ่งออกไป (แต่ละส่วนตามสิทธิ์)
  bans: [null, (player) => {
    const b = can(player, "ban"), w = can(player, "warn") && isFull(player);
    if (!b && !w) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    sendData(player, "mods", { warns: warnList(), left: b ? leftList() : [] });
    if (b) sendData(player, "bans", banList());
  }],
  dash: ["dash", (player) => sendData(player, "dash", dashData(player))],
  plAll: ["dash", (player) => sendData(player, "plAll", everyone())],
  plPins: ["warp", (player) => sendData(player, "plPins", (warpPins() || []).map((x) => ({ id: x.id, name: x.name, cat: x.cat || x.group || "" })))],
  plInfo: [null, (player, d) => {
    if (d.acc && !d.targetId) { if (!isFull(player)) return; const acc = String(d.acc), r = people[acc] || {}, h = houseBook().get(acc); return sendData(player, "plInfo", { acc, off: true, warns: warnCount(acc), house: (h && h.house) || "", created: r.at || 0, seen: Math.max(r.seen || 0, (h && h.lastSeen) || 0), banned: !!bans[acc] }); }
    const t = d.targetId ? findPlayer(d.targetId) : player; if (t) sendData(player, "plInfo", playerInfo(player, t));
  }],
  // ประวัติรายคน (เตือน เตะ แบน ปลดแบน): ออนไลน์ใช้ targetId · ออกไปแล้วใช้ acc
  hist: [null, (player, d) => {
    if (!isFull(player) || !["ban", "warn", "kick"].some((k) => can(player, k))) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    const t = d.targetId ? findPlayer(d.targetId) : null, acc = t ? accOf(t) : String(d.acc || "");
    if (!acc) return notify(player, "ไม่พบผู้เล่นนี้ (อาจออกไปแล้ว)", false);
    const w = warns[acc], name = t ? nameOf(t) : (w && w.name) || (bans[acc] && bans[acc].name) || (left.find((l) => l.acc === acc) || {}).name || acc.slice(0, 8);
    const rows = activity.filter((a) => a.acc === acc && ACT_PUNISH.has(a.type) && a.type !== "warn").map((a) => ({ t: a.t, by: withTag(a.by, a.ba), type: a.type, text: actView(a).text, reason: (a.d && a.d.reason) || "" }))
      .concat(((w && w.list) || []).map((x) => ({ t: x.t, by: withTag(x.by, x.ba), type: "warn", text: "เตือน", reason: x.reason }))).sort((a, b) => b.t - a.t).slice(0, 100);
    sendData(player, "hist", { acc, name, sub: subOf(t || acc), targetId: t ? String(sidOf(t)) : "", warns: w ? w.list.length : 0, rows });
  }],
  unban: ["ban", (player, d) => {
    const acc = String(d.acc || "");
    const b = bans[acc]; if (!b) return notify(player, "ไม่พบในรายชื่อแบน", false);
    delete bans[acc]; saveBans();
    log("unban", player, b.name || acc.slice(0, 8), { acc });
    notify(player, `ปลดแบน ${b.name || acc.slice(0, 8)} แล้ว`);
    sendData(player, "bans", banList());
  }],
};

// ---------------------------------------------------------------------
// 🏷 ป้ายบนหัว (v1.5.0): "[ID] ชื่อ" สีตามยศ + แถบเลือด · sixski-admin เป็นคนคุม (เขียนทับทุก 5 วินาที เผื่อ Portkey_Admin)
// ---------------------------------------------------------------------
const tagColor = (hex) => (0xff000000 + parseInt(String(hex || "#ffffff").replace("#", "").padEnd(6, "f").slice(0, 6), 16)) >>> 0;
/** ตัดให้ไม่เกินจำนวนไบต์ที่เกมรับ โดยไม่ตัดกลางตัวอักษรไทย (ตัวละ 3 ไบต์) */
function fitBytes(text, max) { let out = "", n = 0; for (const c of text) { n += Buffer.byteLength(c); if (n > max) break; out += c; } return out; }
function applyTag(p) {
  if (!p) return;
  const r = rankOf(p);
  try { p.setNametagText(fitBytes(`[${sidOf(p)}] ${nameOf(p)}`, 64)); } catch { /* ไม่มีป้าย */ }
  try { p.setNametagColor(tagColor(r ? (r === HEAD ? "#f2c94c" : r.color) : "#ffffff")); } catch { /* ไม่มีป้าย */ }
  try { p.setNametagVisible(true); p.setNametagHealthVisible(true); } catch { /* ไม่มีป้าย */ }
}
// ใครเห็นป้าย: ส่งให้แต่ละคนเปิด/ปิดบนจอตัวเอง
function tagViewFor(p) {
  const m = rk.members[accOf(p)];
  const ranked = !!rankOf(p);
  let show = sv.tags === "all" || (sv.tags === "admins" && ranked);
  if (ranked && m && m.tags === false) show = false;
  return { show, health: show, mine: !(m && m.tags === false), mode: sv.tags };
}
// v1.21.0 ชื่อ Discord ใต้ป้ายชื่อ: เห็นเฉพาะแอดมินที่เปิดดูป้ายอยู่ · เกมวาดป้ายแบบนี้ทับหน้าต่าง จึงไม่ส่งให้คนที่เปิดเมนูแอดมินอยู่
// บรรทัดแรกของข้อความเว้นว่างไว้ให้แถบเลือด · ปรับความสูงในเกม: /tagheight <ซม.> (Head_Admin)
const covered = new Set();     // player.id ที่เปิดเมนูแอดมินเต็มจออยู่
const discordTags = new Map(); // player.id -> { label, key }
let discordTagError = "";
function dropDiscordTag(id) { const x = discordTags.get(id); discordTags.delete(id); if (x) { try { x.label.destroy(); } catch { /* หายไปกับผู้เล่นแล้ว */ } } }
function syncDiscordTags() {
  if (typeof TextLabel === "undefined") return;
  const all = allPlayers(), viewers = all.filter((v) => rankOf(v) && !covered.has(v.id) && tagViewFor(v).show);
  const on = new Set(all.map((p) => p.id));
  for (const id of [...discordTags.keys()]) if (!on.has(id)) dropDiscordTag(id);
  for (const p of all) {
    const name = discordOf(p) || (people[accOf(p)] || {}).d || (gameName(p) ? `บัญชีเกม: ${gameName(p)}` : "");
    const showTo = viewers.filter((v) => v.id !== p.id).map((v) => v.id), z = Number(sv.tagHeight) || 0, key = JSON.stringify([name, z, showTo]);
    const cur = discordTags.get(p.id);
    if (cur && cur.key === key) continue;
    try {
      if (!name || (!cur && !showTo.length)) { dropDiscordTag(p.id); continue; }
      const text = `\n${name}`;
      if (cur) { cur.label.update({ text, showTo, offset: { x: 0, y: 0, z } }); cur.key = key; } else {
        const at = posOf(p);
        const label = TextLabel.create((at && at.x) || 0, (at && at.y) || 0, (at && at.z) || 0, text, { attachTo: p, offset: { x: 0, y: 0, z }, anchor: "top", align: "center", font: "PortkeyChat", fontSize: 14, color: "#E4DFD0", hideForTarget: true, showTo });
        discordTags.set(p.id, { label, key });
      }
      discordTagError = "";
    } catch (e) { dropDiscordTag(p.id); const m = String((e && e.message) || e); if (m !== discordTagError) console.error(`[${RES}] discord tag failed: ${m}`); discordTagError = m; }
  }
}
Events.onClient("sixski:cover", (player, raw) => {
  let d = raw; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  const on = !!(d && d.on); if (on === covered.has(player.id)) return;
  if (on) covered.add(player.id); else covered.delete(player.id);
  if (rankOf(player)) syncDiscordTags();
});
Events.on("resourceStop", (name) => { if (name === RES) for (const id of [...discordTags.keys()]) dropDiscordTag(id); });
function applyAllTags() { for (const p of allPlayers()) { notePerson(p); applyTag(p); send(p, "sixski:tags", tagViewFor(p)); } syncDiscordTags(); }
setInterval(applyAllTags, 5000);

// ---------------------------------------------------------------------
// 📋 เมนูซ้าย + หน้าปุ่มลัด (v1.5.0) — Head แก้ได้ · data\sixski-admin\menu.json
// item: { id, kind: "page"|"group"|"short", page?, name, ranks: [rankId…] (ว่าง = ทุกยศ), hidden }
// ปุ่มลัด: { id, k: "w"|"a"|"s", icon, name, x,y,z, who:"me"|"all", text, time, day, weather, season }
// ---------------------------------------------------------------------
const MENU_FILE = path.join(DATA_DIR, "menu.json");
// v1.14.0 เมนูซ้ายจัดเป็นหมวด · หน้าของ resource อื่นรู้หมวดของตัวเองจากตารางนี้ (ไม่อยู่ในตาราง = ท้ายหมวด โลกในเกม)
const GROUPS = [
  ["", "", ["dash"]],
  ["mg1", "ผู้เล่น", ["players", "give", "adminbox", "warp", "announce", "bans", "needscfg", "skills", "morph", "pkcreator"]],
  ["mg2", "โรงเรียน", ["dorm", "fit", "school", "studenid", "bookSet", "bookTeach", "bookQuest"]],
  ["mg3", "ร้านค้าและไอเท็ม", ["bag", "newplayer", "shop", "clothes", "wand"]],
  ["mg4", "กิจกรรม", ["farm", "fishing", "potion", "treasure", "pets", "mounts", "dungeon", "dance"]],
  ["mg5", "โลกในเกม", ["settings", "wandstow", "props", "npc", "effects", "mic", "fishlab"]],
  ["mg6", "ดูแลระบบ", ["ranks", "security"]],
];
const PAGE_NAMES = { fit: "ชุดนักเรียน", dash: "แดชบอร์ด", players: "ผู้เล่น", warp: "สถานที่", announce: "ประกาศ", bans: "รายชื่อแบน", needscfg: "สถานะตัวละคร", settings: "ตั้งค่าเซิร์ฟ", props: "พร็อพ", ranks: "จัดการยศ", security: "ความปลอดภัย" };
const BUILTIN = GROUPS.flatMap(([gid, name, pages]) => (gid ? [["#" + gid, name]] : []).concat(pages.filter((id) => PAGE_NAMES[id]).map((id) => [id, PAGE_NAMES[id]])));
const pageItem = (id, name) => ({ id, kind: "page", page: id, name, ranks: [] });
const MENU_LAYOUT = 2;
const defaultMenu = () => ({ layout: MENU_LAYOUT, items: BUILTIN.map(([id, name]) => (id.startsWith("#") ? { id: id.slice(1), kind: "group", name } : pageItem(id, name))), shortcuts: {} });
// ใส่หน้าใหม่ลงหมวดของมัน: ต่อจากหน้าก่อนหน้าในหมวดเดียวกัน › ใต้หัวข้อหมวด › ท้ายหมวด โลกในเกม › ท้ายเมนู
function placeItem(items, item) {
  const isPage = (id) => (i) => i.kind === "page" && i.page === id;
  const g = GROUPS.find(([, , pages]) => pages.includes(item.page));
  if (g && !g[0]) return void items.unshift(item);   // แดชบอร์ด = บนสุด
  let at = -1;
  if (g) {
    for (const pid of g[2].slice(0, g[2].indexOf(item.page)).reverse()) { at = items.findIndex(isPage(pid)); if (at >= 0) break; }
    if (at < 0 && g[0]) at = items.findIndex((i) => i.kind === "group" && i.id === g[0]);
    if (at < 0 && g[0]) { const next = g[2].slice(g[2].indexOf(item.page) + 1).map((pid) => items.findIndex(isPage(pid))).find((n) => n >= 0); if (next != null) at = next - 1; }
  }
  if (at < 0) {
    const w = items.findIndex((i) => i.kind === "group" && i.id === "mg5");
    if (w >= 0) { at = w; while (at + 1 < items.length && items[at + 1].kind !== "group") at++; }
  }
  if (at < 0) for (const pid of ["props", "needscfg", "settings"]) { at = items.findIndex(isPage(pid)); if (at >= 0) break; }
  if (at >= 0) items.splice(at + 1, 0, item); else items.push(item);
}
// เมนูที่บันทึกไว้ก่อน v1.14.0: จัดเข้าหมวดใหม่ครั้งเดียว · ชื่อที่ตั้งเอง การซ่อน ยศที่เห็น และปุ่มลัด อยู่ครบ
function regroupMenu(old) {
  const rest = old.items.filter((i) => i && i.kind !== "group"), items = [], used = new Set();
  const take = (i) => { used.add(i); items.push(i); };
  const known = new Set(GROUPS.flatMap(([, , pages]) => pages));
  for (const [gid, name, pages] of GROUPS) {
    if (gid === "mg6") { const sc = rest.filter((i) => i.kind === "short"); if (sc.length) { items.push({ id: "mgs", kind: "group", name: "ปุ่มลัด" }); sc.forEach(take); } }
    if (gid) items.push({ id: gid, kind: "group", name });
    for (const pid of pages) { const i = rest.find((x) => x.kind === "page" && x.page === pid); if (i) take(i); }
    if (gid === "mg5") rest.filter((i) => i.kind === "page" && !known.has(i.page)).forEach(take);
  }
  rest.filter((i) => !used.has(i)).forEach(take);
  return { ...old, layout: MENU_LAYOUT, items };
}
let menuGrew = false;
const menu = (() => {
  const m = readJson(MENU_FILE, null);
  if (!m || !Array.isArray(m.items)) return defaultMenu();
  if (m.layout === MENU_LAYOUT) return m;
  try { writeJson(path.join(DATA_DIR, "menu.before-1.14.json"), m); } catch (e) { console.error(`[${RES}] menu backup failed: ${e.message}`); }
  menuGrew = true;
  return regroupMenu(m);
})();
// v1.32.0 ลบหน้า ภาพรวม และ กิจกรรมแอดมิน · v1.34.0 คำสั่งตัวเอง (รวมเข้าแดชบอร์ด) ออกจากเมนูที่บันทึกไว้
{ const n = menu.items.length; menu.items = menu.items.filter((i) => !(i && i.kind === "page" && ["overview", "activity", "self"].includes(i.page))); if (menu.items.length !== n) menuGrew = true; }
menu.shortcuts = menu.shortcuts && typeof menu.shortcuts === "object" ? menu.shortcuts : {};
for (const i of menu.items) if (i.page === "needscfg" && i.name === "อาหาร / น้ำ") i.name = "สถานะตัวละคร"; // v1.7.0 เปลี่ยนชื่อ
for (const i of menu.items) if (i.page === "warp" && ["วาร์ป", "สถานีวาร์ป"].includes(i.name)) i.name = "สถานที่"; // v1.27.1 เปลี่ยนชื่อ (ชื่อที่ตั้งเองคงเดิม)
// หน้าในตัวที่เพิ่มในเวอร์ชันหลัง ๆ
for (const [id, name] of BUILTIN) {
  if (id.startsWith("#") || menu.items.some((i) => i.kind === "page" && i.page === id)) continue;
  placeItem(menu.items, pageItem(id, name)); menuGrew = true;
}
const saveMenu = () => { try { writeJson(MENU_FILE, menu); } catch (e) { console.error(`[${RES}] save menu failed: ${e.message}`); } };
if (menuGrew && fs.existsSync(MENU_FILE)) saveMenu();
const rankIdOf = (p) => { const r = rankOf(p); return r ? r.id : null; };
function menuSees(p, item) {
  if (item.page === "ranks") return isHead(p);
  if (isHead(p)) return true;
  if (item.hidden) return false;
  return !Array.isArray(item.ranks) || !item.ranks.length || item.ranks.includes(rankIdOf(p));
}
// เมนูที่ส่งให้ผู้เล่นคนนั้น (Head ได้ทั้งหมดไว้แก้)
function menuFor(p) {
  const items = menu.items.filter((i) => i.kind === "group" || menuSees(p, i)).map((i) => ({ ...i, hidden: !!i.hidden }));
  const shortcuts = {};
  for (const i of items) if (i.kind === "short") shortcuts[i.id] = withPins(menu.shortcuts[i.id] || []);
  return { items, shortcuts, head: isHead(p) };
}
function pushMenu() { for (const p of allPlayers()) if (rankOf(p)) send(p, "sixski:menu", menuFor(p)); }
const clip = (v, n) => String(v == null ? "" : v).replace(/[<>]/g, "").trim().slice(0, n);
/** สถานที่ที่แอดมินปักไว้ในหน้าสถานที่ (sixski-warp 1.7.0) · null = อ่านไม่ได้ */
function warpPins() { try { const a = Exports.get("sixski-warp", "api"); const l = a && typeof a.pins === "function" ? a.pins() : null; return Array.isArray(l) ? l : null; } catch { return null; } }
/** ปุ่มวาร์ปที่ผูกกับสถานที่: ใส่ชื่อสถานที่ตอนนี้ให้หน้าเมนู (ว่าง = ถูกลบแล้ว) */
function withPins(btns) {
  if (!btns.some((b) => b.place)) return btns;
  const pins = warpPins() || [];
  return btns.map((b) => (b.place ? { ...b, pn: (pins.find((p) => p.id === b.place) || {}).name || "" } : b));
}
function cleanButton(b) {
  const k = ["w", "a", "s"].includes(b.k) ? b.k : null;
  if (!k) return null;
  const out = { id: clip(b.id, 24) || newId("b"), k, icon: clip(b.icon, 4) || { w: "📍", a: "📢", s: "⚙️" }[k], name: clip(b.name, 40) };
  if (!out.name) return null;
  if (k === "w" && b.place) {
    Object.assign(out, { place: clip(b.place, 32), who: b.who === "all" ? "all" : "me" });
  } else if (k === "w") {
    const [x, y, z] = [num(b.x, NaN), num(b.y, NaN), num(b.z, NaN)];
    if (![x, y, z].every((v) => Number.isFinite(v) && Math.abs(v) < 1e7)) return null;
    Object.assign(out, { x, y, z, who: b.who === "all" ? "all" : "me" });
  } else if (k === "a") {
    out.text = clip(b.text, 300); if (!out.text) return null;
  } else {
    const t = b.time && /^\d{1,2}:\d{2}$/.test(b.time) ? b.time : null;
    Object.assign(out, { time: t, day: b.day === "freeze" ? "freeze" : b.day ? Math.round(num(b.day, 0)) || null : null, weather: clip(b.weather, 64) || null, season: b.season === "" || b.season == null ? null : Math.max(0, Math.min(3, Math.round(num(b.season, 0)))) });
    if (!out.time && !out.day && !out.weather && out.season == null) return null;
  }
  return out;
}
// ---------------------------------------------------------------------
// 🧩 หน้าเสริมจาก resource อื่น (v1.8.0) เช่น 🪑 พร็อพ (Portkey_Props)
// api.registerPage({ id, resource, script, style, show(player), state(player, opts), act(player, type, data) })
// - script / style = ไฟล์ใน ui ของ resource นั้น (โหลดเข้าหน้าเมนูนี้)
// - act คืน: ข้อความ = แจ้งสำเร็จ · { error } = แจ้งไม่สำเร็จ · null = เงียบ
// ---------------------------------------------------------------------
const exts = new Map();      // id -> def
const watchers = new Map();  // id -> Map(player.id -> opts) คนที่เปิดหน้านั้นอยู่
const held = new Map();      // v1.9.1 player.id -> { onMenuKey } (เดิมเป็น Set)      // player.id ที่ resource อื่นยืมจออยู่ (เช่น กำลังจัดวางพร็อพ) เปิดเมนูไม่ได้ชั่วคราว
function extSees(p, x) { try { return !!(x && (x.show ? x.show(p) : true)); } catch { return false; } }
function extsFor(p) { return [...exts.values()].filter((x) => extSees(p, x)).map((x) => ({ id: x.id, script: x.script || "", style: x.style || "", n: extN(p, x) })); }
/** v1.28.0 จุดแดงหลังชื่อเมนู: registerPage({ badge(player) → จำนวน }) · จำนวนเปลี่ยน = เรียก api.badgeChanged(id) */
function extN(p, x) { try { return typeof x.badge === "function" ? Math.max(0, Math.min(999, Math.trunc(Number(x.badge(p))) || 0)) : 0; } catch { return 0; } }
function extPush(p, id, opts) {
  const x = exts.get(id);
  if (!x) return sendData(p, "ext", { id, missing: true });
  if (!extSees(p, x)) return sendData(p, "ext", { id, denied: true });
  let data = null;
  try { data = x.state(p, opts || {}); } catch (e) { console.warn(`[${RES}] ext ${id} state failed: ${e.message}`); }
  sendData(p, "ext", { id, data });
}
function extRefresh(id, only) {
  const w = watchers.get(id); if (!w) return;
  for (const p of allPlayers()) if (w.has(p.id) && (!only || only === p)) extPush(p, id, w.get(p.id));
}
// v1.35.0 คำสั่งรายคนของระบบอื่น (กดจากหน้าผู้เล่น): ใช้ได้เฉพาะคนที่เห็นหน้าผู้เล่นเต็ม (Helper ทำไม่ได้แม้ติ๊กสิทธิ์ของระบบนั้นไว้)
const WHO_ACTS = { dorm: ["give", "move", "reset", "rewear"], dungeon: ["expAdd", "lvSet"], skills: ["set", "bulk", "scroll", "scrollMissing"], pkcreator: ["openFor"], studenid: ["setYear", "setPos", "clearPhoto", "give"],
  school: ["unenroll"], wand: ["giveSkin", "takeWand"], warp: ["pToggle", "pUnlockAll", "pReset"], pets: ["compKill"] };
/** คนที่กำลังเปิดดู { sid } หรือ { acc } → { sid, acc, key } ให้ระบบอื่นใช้ (key = c<เลขตัวละคร>) */
function whoOf(player, w) {
  if (!w || typeof w !== "object" || !isFull(player)) return null;
  const t = w.sid ? findPlayer(w.sid) : w.acc ? allPlayers().find((p) => accOf(p) === String(w.acc)) : null;
  if (w.sid && !t) return { gone: true, sid: "", acc: "", key: "" };
  const acc = t ? accOf(t) : String(w.acc || ""), ch = t ? activeChar(t) : null, ids = (people[acc] || {}).ids || [], id = (ch && ch.id) || (t ? "" : ids[ids.length - 1]) || "";
  return { sid: t ? String(sidOf(t)) : "", acc, key: id ? `c${id}` : "" };
}
const MENU_ACTIONS = {
  // หน้าเสริม: ขอข้อมูล / สั่งงาน
  xGet: [false, (player, d) => {
    const id = clip(d.ext, 24);
    if (!watchers.has(id)) watchers.set(id, new Map());
    const opts = d.opts && typeof d.opts === "object" ? { ...d.opts } : {};
    if (opts.who) { const w = whoOf(player, opts.who); if (w) opts.who = w; else delete opts.who; }
    watchers.get(id).set(player.id, opts);
    extPush(player, id, opts);
  }],
  // v1.9.2 จำตำแหน่งหน้าต่าง (x == null = กลางจอ) · v1.9.9 + ขนาด (w/h px) ซูม (70–130%) ย่อเก็บ · reset = คืนค่าเริ่มต้นทั้งหมด
  uiPos: [false, (player, d) => {
    const acc = accOf(player); if (!acc) return;
    const w = cleanWin(d.reset ? { dark: d.dark } : d); // v1.16.0 คืนค่าเริ่มต้น = โหมดสีคงเดิม
    const fold = uiPos[acc] && Array.isArray(uiPos[acc].fold) && uiPos[acc].fold.length ? uiPos[acc].fold : null; // v1.12.0 กลุ่มที่หุบไว้ไม่หายตอนย้ายหน้าต่าง
    if (!w) { if (fold) uiPos[acc] = { fold }; else delete uiPos[acc]; } else uiPos[acc] = fold ? { ...w, fold } : w;
    saveUiPos();
    // v1.18.0 โหมดมืดเป็นค่าเดียวกับ /ondark /offdark
    const h = hudApi(); if (h && typeof h.setDark === "function" && h.getDark(player) !== !!(w && w.dark)) h.setDark(player, !!(w && w.dark));
  }],
  // v1.12.0 หัวข้อกลุ่มในเมนูซ้ายที่หุบไว้ (ต่อบัญชี)
  uiFold: [false, (player, d) => {
    const acc = accOf(player); if (!acc) return;
    const fold = [...new Set((Array.isArray(d.fold) ? d.fold : []).map((x) => clip(x, 24)).filter(Boolean))].slice(0, 40);
    const cur = { ...(uiPos[acc] || {}) };
    if (fold.length) cur.fold = fold; else delete cur.fold;
    if (Object.keys(cur).length) uiPos[acc] = cur; else delete uiPos[acc];
    saveUiPos();
  }],
  xAct: [false, (player, d) => {
    const id = clip(d.ext, 24), x = exts.get(id);
    if (!x) return notify(player, "ไม่พบระบบนี้ (resource อาจปิดอยู่)", false);
    if (!extSees(player, x)) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    if ((WHO_ACTS[id] || []).includes(String(d.t)) && !isFull(player)) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    const r = x.act(player, String(d.t || ""), d.data && typeof d.data === "object" ? d.data : {});
    if (typeof r === "string" && r) notify(player, r);
    else if (r && r.error) notify(player, String(r.error), false);
    const w = watchers.get(id);
    if (w && w.has(player.id)) extPush(player, id, w.get(player.id));
  }],
  mnGet: [false, (player) => send(player, "sixski:menu", menuFor(player))],
  // Head ส่งรายการเมนูทั้งหมดมาบันทึก
  mnSave: [true, (player, d) => {
    const list = Array.isArray(d.items) ? d.items.slice(0, 150) : null;
    if (!list) return;
    const seen = new Set(), out = [];
    for (const i of list) {
      const kind = ["page", "group", "short"].includes(i.kind) ? i.kind : null;
      if (!kind) continue;
      const id = clip(i.id, 24) || newId(kind[0]);
      if (seen.has(id)) continue; seen.add(id);
      const name = clip(i.name, 24) || (kind === "group" ? "หัวข้อ" : "เมนู");
      if (kind === "page") { const b = BUILTIN.find(([pid]) => pid === i.page) || (exts.has(i.page) || menu.items.some((m) => m.kind === "page" && m.page === i.page && !BUILTIN.some(([pid]) => pid === m.page)) ? [i.page] : null); if (!b) continue; out.push({ id, kind, page: i.page, name, ranks: Array.isArray(i.ranks) ? i.ranks.map(String).slice(0, 30) : [], hidden: i.page === "ranks" ? false : !!i.hidden }); }
      else if (kind === "group") out.push({ id, kind, name });
      else out.push({ id, kind, name, ranks: Array.isArray(i.ranks) ? i.ranks.map(String).slice(0, 30) : [], hidden: !!i.hidden });
    }
    // หน้าในตัวที่หายไป (ลบไม่ได้ ซ่อนได้) ใส่คืนท้ายสุดแบบซ่อน
    for (const [pid, name] of BUILTIN) if (!pid.startsWith("#") && !out.some((i) => i.kind === "page" && i.page === pid)) out.push({ id: pid, kind: "page", page: pid, name, ranks: [], hidden: pid !== "ranks" });
    for (const x of exts.values()) if (!out.some((i) => i.kind === "page" && i.page === x.id)) out.push({ id: x.id, kind: "page", page: x.id, name: clip(x.name || x.id, 24), ranks: [], hidden: true });
    for (const k of Object.keys(menu.shortcuts)) if (!out.some((i) => i.kind === "short" && i.id === k)) delete menu.shortcuts[k];
    menu.items = out; saveMenu(); pushMenu();
    log("menu", player, null, { msg: "แก้เมนูซ้าย" });
    notify(player, "บันทึกเมนูซ้ายแล้ว");
  }],
  mnReset: [true, (player) => { const m = defaultMenu(); for (const x of exts.values()) if (x.inMenu !== false) placeItem(m.items, pageItem(x.id, clip(x.name || x.id, 24))); menu.items = m.items; menu.shortcuts = {}; saveMenu(); pushMenu(); log("menu", player, null, { msg: "รีเซ็ตเมนูซ้าย" }); notify(player, "กลับเป็นเมนูเริ่มต้นแล้ว"); }],
  // Head บันทึกปุ่มทั้งหน้า
  scSave: [true, (player, d) => {
    const page = menu.items.find((i) => i.kind === "short" && i.id === String(d.page));
    if (!page) return notify(player, "ไม่พบหน้านี้", false);
    const btns = (Array.isArray(d.buttons) ? d.buttons : []).slice(0, 40).map(cleanButton).filter(Boolean);
    menu.shortcuts[page.id] = btns; saveMenu(); pushMenu();
    log("menu", player, null, { msg: `แก้หน้าปุ่มลัด ${page.name}` });
    notify(player, `บันทึกหน้า ${page.name} แล้ว (${btns.length} ปุ่ม)`);
  }],
  // v1.31.0 รายชื่อสถานที่ให้ปุ่มลัดเลือก
  scPins: [true, (player) => sendData(player, "warpPins", warpPins())],
  // ใช้ปุ่มลัด
  scRun: [false, (player, d) => {
    const page = menu.items.find((i) => i.kind === "short" && i.id === String(d.page));
    if (!page || !menuSees(player, page)) return notify(player, "คุณไม่มีสิทธิ์ใช้หน้านี้", false);
    let b = (menu.shortcuts[page.id] || []).find((x) => x.id === String(d.btn));
    if (!b) return notify(player, "ไม่พบปุ่มนี้", false);
    if (b.place) {   // ตำแหน่งล่าสุดของสถานที่ ย้ายที่หน้าสถานที่แล้วปุ่มไปที่ใหม่เอง
      const pins = warpPins(), pin = pins && pins.find((x) => x.id === b.place);
      if (!pin) return notify(player, pins ? "สถานที่ของปุ่มนี้ถูกลบแล้ว กดแก้หน้านี้เพื่อเลือกใหม่" : "ต้องใช้ sixski-warp v1.7.0 ขึ้นไป", false);
      b = { ...b, x: pin.x, y: pin.y, z: pin.z };
    }
    if (b.k === "w") {
      if (b.who === "all") {
        if (!can(player, "bring")) return notify(player, "ต้องมีสิทธิ์ ดึงผู้เล่นมาหา", false);
        let n = 0; for (const p of allPlayers()) if (p === player || outranks(player, p)) { if (moveTo(p, { x: b.x + (n % 5) * 100, y: b.y + Math.floor(n / 5) * 100, z: b.z })) n++; if (p !== player) notify(p, `แอดมินพาคุณไป ${b.name}`); }
        log("bringAll", player, null, { place: b.name, n });
        return notify(player, `ดึงผู้เล่น ${n} คนไป ${b.name} แล้ว`);
      }
      if (!can(player, "warp")) return notify(player, "ต้องมีสิทธิ์ วาร์ป", false);
      const t = d.targetId ? target(player, d, "warp", true) : player; if (!t) return;
      if (!moveTo(t, { x: b.x, y: b.y, z: b.z })) return notify(player, "วาร์ปไม่ได้", false);
      log("teleport", player, t === player ? null : t, { x: b.x, y: b.y, z: b.z, place: b.name });
      return notify(player, t === player ? `วาร์ปไป ${b.name} แล้ว` : `วาร์ป ${nameOf(t)} ไป ${b.name} แล้ว`);
    }
    if (b.k === "a") {
      if (!can(player, "announce")) return notify(player, "ต้องมีสิทธิ์ ประกาศ", false);
      return ACTIONS.announce(player, { text: b.text });
    }
    // ตั้งค่าชุด: ทำเฉพาะส่วนที่มีสิทธิ์
    const done = [], miss = [];
    const run = (perm, fn, label) => { if (can(player, perm)) { fn(); done.push(label); } else miss.push(label); };
    if (b.season != null) run("season", () => { callWorld("setSeason", b.season); sv.season = b.season; if (!b.weather) wxTick(true); }, SEASONS[b.season]);
    if (b.weather) run("weather", () => { if (b.weather === "auto") wxAuto(); else { callWorld("setWeather", b.weather); wxManual(b.weather); } }, b.weather === "auto" ? "สุ่มอากาศ" : weatherLabel(b.weather));
    if (b.time) run("time", () => { const [h, m] = b.time.split(":").map(Number); callWorld("setTime", h, m, 0); sv.clock = { h, m }; if (manual) manual = { ...manual, base: h * 60 + m, at: Date.now() }; }, b.time);
    if (b.day) run("time", () => { if (b.day === "freeze") { sv.frozen = true; } else { sv.frozen = false; sv.dayMinutes = b.day; sv.scale = null; } applyScale(); }, b.day === "freeze" ? "หยุดเวลา" : `1 วัน = ${b.day} นาที`);
    saveSettings(); pushClock();
    log("preset", player, null, { name: b.name, done: done.join(" · ") });
    notify(player, `ใช้ชุด ${b.name} แล้ว${miss.length ? ` (ข้าม: ${miss.join(", ")} ไม่มีสิทธิ์)` : ""}`, !!done.length);
  }],
  // ป้ายบนจอของฉัน (เปิด/ปิดเฉพาะตัวเอง)
  myTags: [false, (player, d) => {
    const m = rk.members[accOf(player)]; if (!m) return;
    m.tags = d.on === false ? false : undefined; saveRanks();
    send(player, "sixski:tags", tagViewFor(player));
    notify(player, `ป้ายบนจอของฉัน = ${m.tags === false ? "ปิด" : "เปิด"}`);
  }],
  // v1.6.0 ตั้งค่าอาหาร / น้ำ (rp-needs v1.3.0)
  ndGet: [false, (player) => {
    if (!can(player, "needsCfg")) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    const rn = rpNeeds();
    const cfg = rn && typeof rn.getConfig === "function" ? rn.getConfig() : null;
    sendData(player, "needsCfg", { available: !!cfg, cfg });
  }],
  ndSet: [false, (player, d) => {
    if (!can(player, "needsCfg")) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    const rn = rpNeeds();
    if (!rn || typeof rn.setConfig !== "function") return notify(player, "ต้องใช้ rp-needs v1.3.0 ขึ้นไป", false);
    const r = rn.setConfig(d.patch || {});
    if (!r || r.ok === false) return notify(player, (r && r.error) || "บันทึกไม่ได้", false);
    log("needsCfg", player, null, { what: clip(d.what, 60) || "ตั้งค่าอาหาร/น้ำ" });
    notify(player, "บันทึกการตั้งค่าอาหาร / น้ำ แล้ว");
    const cfg = rn.getConfig();
    for (const p of allPlayers()) if (can(p, "needsCfg")) sendData(p, "needsCfg", { available: true, cfg });
  }],
  // v1.6.0 Head ดูเมนูในมุมมองยศอื่น (ดูอย่างเดียว)
  asView: [true, (player, d) => {
    const r = rk.ranks.find((x) => x.id === String(d.rank));
    if (!r) return notify(player, "ไม่พบยศนี้", false);
    const perms = {};
    const has = (key) => r.perms.includes(key) && (!FULL_ONLY.has(key) || r.perms.includes(own("dash")));
    for (const [k] of OWN) perms[k] = has(own(k));
    for (const [k, key] of OUT_PERMS) perms[k] = has(key);
    const items = menu.items.filter((i) => i.kind === "group" || (i.page !== "ranks" && !i.hidden && (!Array.isArray(i.ranks) || !i.ranks.length || i.ranks.includes(r.id))));
    const shortcuts = {};
    for (const i of items) if (i.kind === "short") shortcuts[i.id] = withPins(menu.shortcuts[i.id] || []);
    send(player, "sixski:viewAs", { rank: { id: r.id, name: r.name, color: r.color }, perms, lv: rk.ranks.indexOf(r) + 1, menu: { items, shortcuts } });
  }],
  // v1.7.0 ตั้งค่ามานา + HUD (sixski-hud)
  hdGet: [false, (player) => {
    if (!can(player, "needsCfg")) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    const h = hudApi();
    sendData(player, "hudCfg", { available: !!h, cfg: h ? h.getConfig() : null });
  }],
  hdSet: [false, (player, d) => {
    if (!can(player, "needsCfg")) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    const h = hudApi();
    if (!h) return notify(player, "ไม่พบ sixski-hud", false);
    const r = h.setConfig(d.patch || {}, player); // v1.9.18 ส่งแอดมินที่กดไปด้วย (ปุ่ม "ใช้จัดวางของฉัน")
    if (!r || r.ok === false) return notify(player, (r && r.error) || "บันทึกไม่ได้", false);
    log("needsCfg", player, null, { what: clip(d.what, 60) || "ตั้งค่ามานา / HUD" });
    notify(player, "บันทึกแล้ว");
    const cfg = h.getConfig();
    for (const p of allPlayers()) if (can(p, "needsCfg")) sendData(p, "hudCfg", { available: true, cfg });
  }],
  // v1.39.0 ปุ่ม "จัดวาง": ปิดเมนู เปิดโหมดลากบนจอ · กด เสร็จ = ใช้กับทุกคน (sixski-hud 3.18.0)
  hdLayout: [false, (player) => {
    if (!can(player, "needsCfg")) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    const h = hudApi();
    if (!h || typeof h.editForAll !== "function") return notify(player, "ต้องใช้ sixski-hud v3.18.0 ขึ้นไป", false);
    send(player, "sixski:close", {});
    h.editForAll(player);
    log("needsCfg", player, null, { what: "จัดวาง HUD ของทุกคน" });
  }],
  // v1.17.0 ปุ่ม "ฟัง" เสียงเจ็บ: HUD เล่นให้แอดมินที่กดได้ยินคนเดียว
  hdSound: [false, (player, d) => {
    if (!can(player, "needsCfg")) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    const h = hudApi();
    if (!h || typeof h.previewSound !== "function" || !h.previewSound(player, String(d.set || ""))) notify(player, "เล่นเสียงไม่ได้ ต้องใช้ sixski-hud v3.1.0 ขึ้นไป", false);
  }],
  // v1.11.5 📈 ตารางเลือด / มานาตามเลเวล (sixski-dungeon 1.7.0)
  lvtGet: [false, (player) => {
    if (!can(player, "needsCfg")) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    sendData(player, "lvTable", lvTableData());
  }],
  lvtSet: [false, (player, d) => {
    if (!can(player, "needsCfg")) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    const D = dunApi();
    if (!D || typeof D.setStatTable !== "function") return notify(player, "ไม่พบ sixski-dungeon 1.7.0 ขึ้นไป", false);
    let r;
    try { r = D.setStatTable(d && typeof d.patch === "object" ? d.patch : {}, player); } catch (e) { console.error(`[sixski-admin] setStatTable failed: ${e && e.message}`); r = { ok: false, error: e && e.message }; }
    if (!r || r.ok === false) { sendData(player, "lvTable", lvTableData()); return notify(player, (r && r.error) || "บันทึกไม่ได้", false); }
    log("needsCfg", player, null, { what: clip(d.what, 60) || "ตารางเลือด / มานาตามเลเวล" });
    notify(player, "บันทึกแล้ว");
    const data = lvTableData();
    for (const p of allPlayers()) if (can(p, "needsCfg")) sendData(p, "lvTable", data);
  }],
};
function dunApi() { try { return Exports.get("sixski-dungeon", "api") || null; } catch { return null; } }
function lvTableData() {
  const D = dunApi();
  if (!D || typeof D.statTable !== "function") return { available: false, reason: D ? "old" : "missing" };
  try { return { available: true, ...D.statTable() }; } catch (e) { console.error(`[sixski-admin] statTable failed: ${e && e.message}`); return { available: false, reason: "error" }; }
}

const NEED = { mute: "Portkey_Mic.manage", sendTo: "warp", bagOpen: "menu", bagMove: "menu", bagGive: "Portkey_Bag.items", annTry: "announce", players: "menu", giveList: "menu", giveMoney: "menu", heal: "heal", needs: "needs", goto: "goto", bring: "bring", revive: "revive", godmode: "godmode", invisible: "invisible", fly: "fly", kick: "kick", ban: "ban", banLeft: "ban", warn: "warn", announce: "announce", warp: "warp" };

Events.onClient("sixski:act", (player, d) => {
  d = typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {};
  const type = String(d.type || "").slice(0, 40);
  // v1.10.0 เฝ้าระวัง: ส่งคำสั่งถี่ผิดปกติ · คนที่ไม่ใช่แอดมินเรียกคำสั่งแอดมิน (เมนูไม่เปิดให้คนทั่วไป = ส่งเองจากโปรแกรม)
  if (!sec.rate(player, "sixski:act", 40, 5000, { res: RES })) return;
  if (!canAny(player) && (RANK_ACTIONS[type] || MENU_ACTIONS[type] || SETTING_ACTIONS[type] || INFO_ACTIONS[type] || ACTIONS[type])) {
    sec.report(player, `เรียกคำสั่งแอดมิน "${type}" โดยไม่มีสิทธิ์`, { res: RES, pts: 3 });
    return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
  }
  if (RANK_ACTIONS[type]) {
    if (!isHead(player)) {
      if (type.startsWith("snap")) sec.report(player, `เรียกคำสั่งบันทึก/คืนค่า "${type}" โดยไม่ใช่ Head_Admin`, { res: RES, pts: 3 });
      return notify(player, "เฉพาะ Head_Admin เท่านั้น", false);
    }
    try { RANK_ACTIONS[type](player, d); } catch (e) { console.warn(`[${RES}] ${type} failed: ${e.message}`); notify(player, `เกิดข้อผิดพลาด: ${e.message}`, false); }
    return;
  }
  if (MENU_ACTIONS[type]) {
    const [headOnly, run] = MENU_ACTIONS[type];
    if (!canAny(player)) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    if (headOnly && !isHead(player)) return notify(player, "เฉพาะ Head_Admin เท่านั้น", false);
    try { run(player, d); } catch (e) { console.warn(`[${RES}] ${type} failed: ${e.message}`); notify(player, `เกิดข้อผิดพลาด: ${e.message}`, false); }
    return;
  }
  const extra = SETTING_ACTIONS[type] || INFO_ACTIONS[type];
  if (extra) {
    const [perm, run] = extra;
    if (!canAny(player)) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    if (perm && !can(player, perm)) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    if (type === "setGet" && !SETTING_PERMS.some((k) => can(player, k))) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
    try { run(player, d); } catch (e) { console.warn(`[${RES}] ${type} failed: ${e.message}`); notify(player, `เกิดข้อผิดพลาด: ${e.message}`, false); }
    if (type.startsWith("set") && type !== "setGet") { pushClock(); for (const p of allPlayers()) if (SETTING_PERMS.some((k) => can(p, k))) sendData(p, "settings", settingsData()); }
    return;
  }
  const fn = ACTIONS[type];
  if (!fn) return;
  const need = NEED[type];
  if (!(need === "menu" ? canAny(player) : can(player, need))) return notify(player, "คุณไม่มีสิทธิ์ใช้คำสั่งนี้", false);
  try { fn(player, d); } catch (e) { console.warn(`[${RES}] ${type} failed: ${e.message}`); notify(player, `เกิดข้อผิดพลาด: ${e.message}`, false); }
});
// v1.18.0 ตำแหน่งหน้าต่าง + โหมดมืดของตัวละคร (ครั้งแรกหลังอัปเดต ใช้ค่าที่เคยเลือกไว้ในเมนูแอดมิน)
function posFor(player) {
  const pos = uiPos[accOf(player)] || null, h = hudApi();
  if (!h || typeof h.getDark !== "function") return pos;
  if (pos && pos.dark && !h.darkChosen(player)) h.setDark(player, true);
  const dark = h.getDark(player); return pos || dark ? { ...(pos || {}), dark } : null;
}
// เปิดเมนู: ส่งสิทธิ์ + สถานะ + รายชื่อผู้เล่นกลับไป
Events.onClient("sixski:open", (player) => {
  if (!canAny(player)) return send(player, "sixski:denied", {});
  if (held.has(player.id)) { const h = held.get(player.id); try { h && typeof h.onMenuKey === "function" && h.onMenuKey(player); } catch (e) { console.warn(`[${RES}] onMenuKey: ${e.message}`); } return; } // กำลังจัดวางพร็อพ ฯลฯ: ปุ่มเปิดเมนูใช้เป็นปุ่ม "เสร็จ" ของหน้านั้นแทน
  const m = rk.members[accOf(player)]; if (m && m.name !== nameOf(player)) { m.name = nameOf(player); saveRanks(); }
  send(player, "sixski:opened", { ...permsFor(player), me: { name: nameOf(player), sub: subOf(player), id: String(sidOf(player)) }, state: st(player), players: playerList(), bans: (expireBans(), Object.keys(bans).length), clock: clockPayload(), exts: extsFor(player), pos: posFor(player) });
  pushClock(player);
  send(player, "sixski:menu", menuFor(player));
  send(player, "sixski:tags", tagViewFor(player));
});
// ผู้เล่นโหลดสคริปต์เสร็จ: บอกปุ่มเปิดเมนู
Events.onClient("sixski:hello", (player) => { covered.delete(player.id); send(player, "sixski:config", { key: config.key, version: VERSION }); pushClock(player); sidOf(player); noteSeen(player); applyTag(player); send(player, "sixski:tags", tagViewFor(player)); });

// ---------------------------------------------------------------------
// แบน: ปฏิเสธตอนเข้าเซิร์ฟ
// ---------------------------------------------------------------------
// v1.9.20 แบนทุกช่องทาง: ตรง accountId / Steam / Epic / เครื่อง / IP (ถ้าแบน IP ไว้) อย่างใดอย่างหนึ่ง = ไม่ให้เข้า
const ID_NAMES = { steam: "Steam", epic: "Epic", hw: "เครื่อง", ip: "IP" };
// by = แอดมิน (player) หรือ ชื่อ (string) เช่น "ระบบเฝ้าระวัง"
// mins = กี่นาที · 0 = ถาวร (v1.14.0)
const banMins = (v) => { const n = Math.round(Number(v)); return n > 0 ? Math.min(n, 525600) : 0; };
const lenText = (m) => (!m ? "ถาวร" : m % 1440 === 0 ? `${m / 1440} วัน` : m % 60 === 0 ? `${m / 60} ชม.` : `${m} นาที`);
const thTime = (ms) => { const d = new Date(ms + 7 * 3600e3), z = (n) => String(n).padStart(2, "0"); return `${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()} ${z(d.getUTCHours())}:${z(d.getUTCMinutes())} น.`; };
function addBan(acc, name, ids, reason, by, withIp, mins) {
  const byName = typeof by === "string" ? by : nameOf(by);
  bans[acc] = { name, reason, by: byName, ...(typeof by !== "string" && accOf(by) ? { ba: accOf(by) } : {}), at: new Date().toISOString(), ids, ipBan: !!withIp, ...(mins ? { until: Date.now() + mins * 60000 } : {}) };
  saveBans();
  log("ban", typeof by === "string" ? null : by, name, { acc, reason, len: lenText(mins), ...(typeof by === "string" ? { by: byName } : {}) });
  console.log(`[${RES}] ban ${name} (${acc}) by ${byName}${mins ? ` for ${mins} min` : ""} - ${idsText(ids) || "account only (no other ids reported)"}`);
}
// ครบกำหนดแล้วปลดเอง (เช็กทุก 30 วิ + ตอนมีคนเข้า + ตอนเปิดรายชื่อ)
function expireBans() {
  let n = 0;
  for (const [acc, b] of Object.entries(bans)) if (b.until && b.until <= Date.now()) { delete bans[acc]; n++; log("unban", null, b.name || acc.slice(0, 8), { acc, auto: true, by: "ระบบ" }); }
  if (n) saveBans();
  return n;
}
setInterval(expireBans, 30000);

// ใบเตือน (v1.14.0): { accountId: { name, list: [{ t, reason, by }] } }
const WARNS_FILE = path.join(DATA_DIR, "warns.json");
const warns = (() => { const w = readJson(WARNS_FILE, {}); return w && typeof w === "object" && !Array.isArray(w) ? w : {}; })();
const saveWarns = () => { try { writeJson(WARNS_FILE, warns); } catch (e) { console.error(`[${RES}] save warns failed: ${e.message}`); } };
const warnCount = (acc) => (acc && warns[acc] ? warns[acc].list.length : 0);
const warnList = () => Object.entries(warns).flatMap(([acc, w]) => (w.list || []).map((x) => ({ acc, name: lastName(acc, w.name), sub: subOf(acc), n: w.list.length, t: x.t, reason: x.reason, by: withTag(x.by, x.ba) }))).sort((a, b) => b.t - a.t).slice(0, 100);

// คนที่เพิ่งออกไป (v1.14.0): เก็บค่าบัญชีไว้ 24 ชม. เผื่อแบนย้อนหลัง · จำค่าไว้ตั้งแต่ตอนอยู่ในเซิร์ฟ เผื่อตอนออกอ่านไม่ได้แล้ว
const LEFT_FILE = path.join(DATA_DIR, "left.json"), LEFT_MS = 24 * 3600e3;
const left = (() => { const l = readJson(LEFT_FILE, []); return Array.isArray(l) ? l.filter((x) => x && x.acc) : []; })();
const seen = new Map(); // player.id -> { acc, name, ids }
const saveLeft = () => { try { writeJson(LEFT_FILE, left); } catch (e) { console.error(`[${RES}] save left failed: ${e.message}`); } };
function noteSeen(p) { notePerson(p); const acc = accOf(p); if (acc) seen.set(p.id, { acc, name: nameOf(p), ids: { ...((seen.get(p.id) || {}).ids || {}), ...idsOf(p, false) } }); }
function noteLeft(p) {
  noteSeen(p);
  const x = seen.get(p.id); seen.delete(p.id);
  if (!x) return;
  if (people[x.acc]) { people[x.acc].seen = Date.now(); if (!peopleTimer) peopleTimer = setTimeout(savePeople, 2000); }
  const i = left.findIndex((l) => l.acc === x.acc); if (i >= 0) left.splice(i, 1);
  left.unshift({ ...x, t: Date.now() });
  if (left.length > 60) left.length = 60;
  saveLeft();
}
function leftList() {
  const on = new Set(allPlayers().map(accOf));
  return left.filter((l) => Date.now() - l.t < LEFT_MS && !on.has(l.acc) && !bans[l.acc]).map((l) => ({ acc: l.acc, name: l.name, sub: subOf(l.acc), t: l.t, warns: warnCount(l.acc) }));
}
function banPlayer(t, reason, by, withIp, mins) {
  const ids = idsOf(t, !!withIp);
  addBan(accOf(t), nameOf(t), ids, reason, by, withIp, mins || 0);
  setTimeout(() => { try { t.kick(`คุณถูกแบน${mins ? ` ${lenText(mins)}` : ""}: ${reason}${mins ? ` (เข้าได้อีกครั้ง ${thTime(Date.now() + mins * 60000)})` : ""}`); } catch { /* ออกไปแล้ว */ } }, 50);
  return ids;
}
const okId = (v) => { v = String(v == null ? "" : v).trim(); return v.length >= 3 && !/^0+$/.test(v) ? v.slice(0, 128) : ""; };
function idsOf(x, withIp) {
  const read = (k) => { try { return okId(x[k]); } catch { return ""; } };
  const ip = withIp ? (read("ip") || (() => { try { return okId(typeof x.getIP === "function" ? x.getIP() : ""); } catch { return ""; } })()) : "";
  const o = { steam: read("steamId"), epic: read("epicId"), hw: read("hardwareId"), ip };
  for (const k of Object.keys(o)) if (!o[k]) delete o[k];
  return o;
}
const idsText = (ids, th) => Object.keys(ids || {}).map((k) => (th ? ID_NAMES[k] : k)).join(th ? " · " : ", ");
function findBan(acc, ids) {
  if (acc && bans[acc]) return { acc, b: bans[acc], by: "account" };
  for (const [a, b] of Object.entries(bans)) {
    if (acc && (b.alts || []).includes(acc)) return { acc: a, b, by: "account (alt)" };
    const bi = b.ids || {};
    for (const k of ["steam", "epic", "hw"]) if (ids[k] && bi[k] === ids[k]) return { acc: a, b, by: k };
    if (b.ipBan && bi.ip && ids.ip === bi.ip) return { acc: a, b, by: "ip" };
  }
  return null;
}
Events.on("playerConnecting", (connection) => {
  try {
    const acc = String(connection.accountId || "");
    const ids = idsOf(connection, true);
    expireBans();
    const hit = findBan(acc, ids);
    if (!hit) return;
    const b = hit.b;
    let changed = false;
    // บัญชีใหม่ของคนที่โดนแบน: จำไว้ด้วย · แบนเก่าที่ยังไม่มีค่า Steam/Epic/เครื่อง: เก็บเพิ่มตอนนี้
    if (acc && acc !== hit.acc && !(b.alts || []).includes(acc)) { b.alts = [...(b.alts || []), acc].slice(-20); changed = true; }
    b.ids = b.ids || {};
    for (const k of ["steam", "epic", "hw"]) if (ids[k] && !b.ids[k]) { b.ids[k] = ids[k]; changed = true; }
    if (b.ipBan && ids.ip && !b.ids.ip) { b.ids.ip = ids.ip; changed = true; }
    b.tries = (b.tries || 0) + 1; b.lastTry = new Date().toISOString();
    saveBans();
    console.log(`[${RES}] refused ${connection.nickname || "?"} (${acc || "no account"}): banned as ${b.name} - matched by ${hit.by}${changed ? " - saved new ids/account for this ban" : ""}`);
    log("banTry", null, String(connection.nickname || "?"), { acc, as: lastName(hit.acc, b.name), n: b.tries, reason: b.reason });
    sec.discord("banTry", `⛔ **${sec.safe(connection.nickname || "?")}** พยายามเข้า แต่ถูกแบนอยู่ (ตรงกับ ${sec.safe(b.name)} · ด้วย ${sec.safe({ account: "บัญชี", "account (alt)": "บัญชีที่เคยใช้", steam: "Steam", epic: "Epic", hw: "เครื่อง", ip: "IP" }[hit.by] || hit.by)}) · ครั้งที่ ${b.tries}`);
    connection.reject(`คุณถูกแบนจากเซิร์ฟนี้\nเหตุผล: ${b.reason}${b.until ? `\nเข้าได้อีกครั้ง: ${thTime(b.until)}` : ""}`);
  } catch (e) { console.error(`[${RES}] ban check failed: ${e && e.message}`); }
});
// ---------------------------------------------------------------------
// 📷 latchDirector: ซิงก์สิทธิ์ทุก 5 วิ + ตอนเข้าเกม / เปลี่ยนสิทธิ์ / latchDirector เปิดใหม่
// สิทธิ์ของ latchDirector อยู่ในหน่วยความจำ (หายเมื่อมันรีสตาร์ท) ตรงนี้ตั้งให้ใหม่เอง · ไม่มี latchDirector = ข้ามเงียบ ๆ
// ---------------------------------------------------------------------
function directorApi() {
  try { const m = typeof Imports === "object" && Imports && typeof Imports.get === "function" ? Imports.get(DIRECTOR) : null; return m && typeof m.setAllowed === "function" && typeof m.isAllowed === "function" ? m : null; } catch { return null; }
}
const dirWarned = new Set();
const dirWarn = (key, msg) => { if (dirWarned.has(key)) return; dirWarned.add(key); console.warn(`[${RES}] ${msg}`); };
function syncDirector(p, api) {
  api = api || directorApi(); if (!api) return null;
  try {
    const want = can(p, DIRECTOR_KEY);
    const has = !!api.isAllowed(p);
    if (want === has) return has;
    if (!want && api.isActive && api.isActive(p) && typeof api.close === "function") { try { api.close(p); } catch { /* ปิดเองตอนถอดสิทธิ์ */ } notify(p, "คุณไม่มีสิทธิ์ใช้กล้องผู้กำกับแล้ว", false); }
    api.setAllowed(p, want);
    const now = !!api.isAllowed(p);
    if (now !== want) dirWarn(`cfg:${accOf(p)}`, `latchDirector: ${nameOf(p)} is in latchDirector config.json "accounts" - remove it there so the rank page decides (/director stays ${now ? "allowed" : "blocked"})`);
    else { console.log(`[${RES}] latchDirector: ${want ? "allow" : "revoke"} /director for ${nameOf(p)}`); dirWarned.delete(`cfg:${accOf(p)}`); }
    return now;
  } catch (e) { dirWarn(`err:${e && e.message}`, `latchDirector sync failed: ${e && e.message}`); return null; }
}
function syncDirectorAll() { const api = directorApi(); if (!api) return; for (const p of allPlayers()) syncDirector(p, api); }
setInterval(syncDirectorAll, 5000);
Events.on("resourceStart", (name) => { if (name === DIRECTOR) setTimeout(syncDirectorAll, 1000); });
Events.on("playerConnect", (player) => { setTimeout(() => syncDirector(player), 2000); });
for (const p of allPlayers()) noteSeen(p);
Events.on("playerConnect", (player) => { sidOf(player); noteSeen(player); setTimeout(() => applyTag(player), 1500); sec.discord("join", `➡️ ${sec.safe(nameOf(player))} เข้าเซิร์ฟ`); });
// v1.23.0 เข้า / ออก / หมดสติ ลง Log ของเว็บ
const joined = new Map(); // player.id -> { at: เข้ามาตอนไหน (0 = อยู่ก่อน resource เปิด), ch: ตัวละครที่จดแล้ว }
for (const p of allPlayers()) joined.set(p.id, { at: 0, ch: (activeChar(p) || {}).id || "" });
Events.on("playerConnect", (player) => { if (!joined.has(player.id)) joined.set(player.id, { at: Date.now(), ch: "" }); });
Events.on("hmp:character:loaded", (payload) => {
  const p = payload && payload.player, ch = p && activeChar(p), j = p && joined.get(p.id);
  if (!ch || !j || j.ch === (ch.id || ch.name)) return;
  notePerson(p); log("join", p, null, { swap: !!j.ch }); j.ch = ch.id || ch.name;
});
function logLeave(p) {
  const j = joined.get(p.id); joined.delete(p.id); downNow.delete(p.id);
  if (j) log("leave", p, null, { min: j.at ? Math.round((Date.now() - j.at) / 60000) : null, noChar: !j.ch, who: /^\d+$/.test(j.ch) ? `c${j.ch}` : "" }); // ตอนนี้ตัวละครอาจถูกปิดไปแล้ว ใช้เลขที่จำไว้
}
const beaten = new Map(), downNow = new Map(); // player.id -> { by, t } คนที่ทำให้ล้ม · player.id -> ล้มอยู่ไหม
Events.on("pvpDefeat", (victim, killer, kind) => { if (victim && killer && kind === "death") beaten.set(victim.id, { by: nameOf(killer), t: Date.now() }); });
Events.on("playerDied", (p, npc) => {
  if (!p) return;
  downNow.set(p.id, true);
  setTimeout(() => { // รอ pvpDefeat ที่อาจมาทีหลัง
    const b = beaten.get(p.id); beaten.delete(p.id);
    log("down", p, null, { why: b && Date.now() - b.t < 5000 ? `โดย ${b.by}` : npc != null ? "โดนมอนสเตอร์หรือ NPC" : "" });
  }, 500);
});
// ล้มเพราะหิว / กระหาย: เกมไม่ส่งเหตุการณ์ ถาม sixski-hud ทุก 5 วินาที (รอบแรกหลังเข้าเกมแค่จำไว้)
function watchDown() {
  let hud = null; try { hud = Exports.get("sixski-hud", "api"); } catch { /* ไม่ได้เปิด */ }
  if (!hud || typeof hud.isDown !== "function") return;
  for (const p of allPlayers()) {
    let on = false; try { on = !!hud.isDown(p); } catch { continue; }
    if (on && downNow.get(p.id) === false) log("down", p, null, { why: "หิวหรือกระหาย" });
    downNow.set(p.id, on);
  }
}
setInterval(watchDown, 5000);
// คะแนนบ้าน: hmp-houses บอกทุกครั้งที่คะแนนเปลี่ยน ไม่ว่าระบบไหนให้
Events.on("hmp:houses:points", (e) => {
  const x = e && e.transaction; if (!x || !x.amount) return;
  const cid = x.actorCharacterId || (/:c(\d+)$/.exec(String(x.reference || "")) || [])[1], acc = cid && accByChar.get(String(cid));
  const p = acc && allPlayers().find((y) => accOf(y) === acc && (activeChar(y) || {}).id === String(cid)), nm = p ? nameOf(p) : acc && (people[acc].ids || []).length === 1 ? lastName(acc, "") : "";
  log("points", null, null, { house: x.house, amount: x.amount, after: x.balanceAfter, reason: x.reason, who: cid ? `c${cid}` : "", name: nm ? withTag(nm, acc) : `บ้าน${SL.houseOf(x.house)[1]}`, self: !nm });
});
Events.on("playerDisconnect", (player) => { logLeave(player); sec.discord("join", `⬅️ ${sec.safe(nameOf(player))} ออกจากเซิร์ฟ`); noteLeft(player); sec.forget(player); state.delete(player.id); charNames.delete(player.id); dropDiscordTag(player.id); covered.delete(player.id); sids.delete(player.id); held.delete(player.id); for (const w of watchers.values()) w.delete(player.id); });

// ---------------------------------------------------------------------
// คำสั่งแชต / console
// ---------------------------------------------------------------------
// v1.14.0 /admincheck: ดูสถานะเมนูแอดมินในแชท (เฉพาะคนที่มียศ · แชทเกมไม่มีฟอนต์ไทย)
const PARTNERS = [["Portkey_Bag", "2.34.0"], ["Portkey_Shop", "1.14.0"], ["Portkey_Fishing", "1.18.0"], ["Portkey_Clothes", "1.6.0"], ["Portkey_Dormitory", "0.14.0"], ["Portkey_School", "1.5.0"], ["Portkey_Skills", "1.8.0"], ["Portkey_studenid", "1.5.0"], ["sixski-pets", "1.20.0"]];
const verNum = (v) => String(v || "0").split(".").reduce((n, x) => n * 1000 + (parseInt(x, 10) || 0), 0);
function checkLines(player) {
  const old = PARTNERS.map(([name, need]) => {
    let v = ""; try { v = JSON.parse(fs.readFileSync(path.join(process.cwd(), "resources", name, "package.json"), "utf8")).version; } catch { return null; }
    return verNum(v) < verNum(need) ? `${name} ${v} (need ${need})` : null;
  }).filter(Boolean);
  const rn = rpNeeds();
  const x = state.get(player.id);
  return [`[ADMIN] sixski-admin v${VERSION} - pages: ${exts.size} - bans: ${Object.keys(bans).length} - activity: ${activity.length}/2000 (system ${activitySys.length})`,
    `[ADMIN] God mode: ${x && x.god ? "ON" : "off"} - food/water stop: ${rn && typeof rn.setFrozen === "function" ? "OK" : "FAIL (rp-needs missing or older than 1.8.0)"}`,
    `[ADMIN] Game voices: ${applyVoices() ? "OK" : "FAIL (ArcaneMP too old)"} - ${Object.entries({ floo: "Floo", world: "game NPCs", characters: "our NPCs", npcs: "enemies" }).map(([k, n]) => `${n} ${voicesNow()[k] ? "ON" : "off"}`).join(", ")}`,
    `[ADMIN] Names: ${allPlayers().filter(activeChar).length}/${allPlayers().length} online from character creation - Discord: ${allPlayers().filter(discordOf).length}/${allPlayers().length} read, ${Object.values(people).filter((r) => r.d).length} remembered - head tags: ${typeof TextLabel === "undefined" ? "FAIL (ArcaneMP too old)" : discordTagError ? "FAIL " + discordTagError : discordTags.size}`,
    `[ADMIN] Dashboard: ${isFull(player) ? "YES" : "no (Helper: 6 player commands)"} - players known: ${everyone().length} - admin box: ${(() => { const b = bagApi(); return b && typeof b.boxView === "function" ? "OK" : "FAIL (Portkey_Bag older than 2.34.0)"; })()} - house list: ${(() => { const a = dormApi(); return a && typeof a.members === "function" ? "OK" : "FAIL (Portkey_Dormitory older than 0.14.0)"; })()}`,
    `[ADMIN] Weather: ${sv.wx.auto ? `RANDOM every ~${sv.wx.mins} min, next in ${Math.max(0, Math.ceil((sv.wx.at - Date.now()) / 60000))} min` : "FIXED by admin"} - now ${readClock().weather || "?"} - season ${["spring", "summer", "autumn", "winter"][readClock().season] || "?"}`,
    `[ADMIN] Web log: ${slog.status().ok ? `OK (${slog.status().days} days)` : "FAIL " + slog.status().error}`,
    `[ADMIN] Other systems: ${old.length ? "OLD " + old.join(", ") : "OK"}`];
}
Events.on("chatCommand", (player, message, command) => {
  if (String(command).toLowerCase() === "admincheck") {
    if (rankOf(player)) for (const l of checkLines(player)) { try { player.sendChat(l); } catch { /* ออกไปแล้ว */ } }
    return;
  }
  if (String(command).toLowerCase() === "tagheight") {
    if (!isHead(player)) return;
    const n = Number(String(message).trim().split(/\s+/).pop()), good = Number.isFinite(n) && Math.abs(n) <= 100;
    if (good) { sv.tagHeight = Math.round(n); saveSettings(); syncDiscordTags(); }
    try { player.sendChat(`[ADMIN] Discord name height: ${Number(sv.tagHeight) || 0} cm${good ? " - saved" : " - usage: /tagheight -10 (lower) or /tagheight 10 (higher), -100 to 100"}`); } catch { /* ออกไปแล้ว */ }
    return;
  }
  if (String(command).toLowerCase() !== "sixskiid") return;
  try { player.sendChat(`[SIXSKI_Admin] ID: ${sidOf(player)} | accountId: ${accOf(player) || "(ไม่มี)"}`); } catch { /* ไม่เป็นไร */ }
});
Events.on("consoleCommand", (command, args) => {
  const cmd = String(command).toLowerCase();
  if (cmd === "sixski-add") {
    // ให้ยศจาก console: sixski-add <ID ผู้เล่น> [ชื่อยศ] (ไม่ใส่ชื่อยศ = ยศบนสุดรองจาก Head)
    const p = findPlayer(args && args[0]);
    const r = args && args[1] ? rk.ranks.find((x) => x.name.toLowerCase() === String(args.slice(1).join(" ")).toLowerCase()) : rk.ranks[0];
    if (!p || !accOf(p)) { console.log(`[${RES}] usage: sixski-add <online player ID> [rank name]`); console.log(`[${RES}] online: ${allPlayers().map((x) => `${sidOf(x)}=${nameOf(x)}`).join(", ") || "(none)"}`); return; }
    if (!r) return console.log(`[${RES}] rank not found · ranks: ${rk.ranks.map((x) => x.name).join(", ") || "(none, ask Head_Admin to create one)"}`);
    if (levelOf(p) === 0) return console.log(`[${RES}] ${nameOf(p)} is Head_Admin (use sixski-unhead first)`);
    rk.members[accOf(p)] = { rank: r.id, name: nameOf(p) };
    saveRanks(); broadcastPerms(); applyAllTags(); pushMenu();
    notify(p, `คุณได้รับยศ ${r.name} · กด ${config.key.toUpperCase()} เพื่อเปิดเมนู`);
    console.log(`[${RES}] ${nameOf(p)} (${accOf(p)}) -> ${r.name}`);
  } else if (cmd === "sixski-head") {
    // ตั้ง Head_Admin: sixski-head <ID ผู้เล่นที่ออนไลน์>
    const p = findPlayer(args && args[0]);
    if (!p || !accOf(p)) { console.log(`[${RES}] usage: sixski-head <online player ID>`); console.log(`[${RES}] online: ${allPlayers().map((x) => `${sidOf(x)}=${nameOf(x)}`).join(", ") || "(none)"}`); return; }
    rk.members[accOf(p)] = { rank: HEAD.id, name: nameOf(p) };
    saveRanks(); broadcastPerms(); applyAllTags(); pushMenu();
    notify(p, `คุณเป็น Head_Admin แล้ว · กด ${config.key.toUpperCase()} แล้วกด 👑 เพื่อจัดการยศ`);
    console.log(`[${RES}] ${nameOf(p)} (${accOf(p)}) -> Head_Admin`);
  } else if (cmd === "sixski-unhead") {
    // ปลด Head_Admin: sixski-unhead <ID ผู้เล่น หรือ accountId 8 ตัวแรกขึ้นไป>
    const key = String((args && args[0]) || "");
    const p = findPlayer(key);
    const acc = p ? accOf(p) : key.length >= 8 ? Object.keys(rk.members).find((a) => a.startsWith(key) && rk.members[a].rank === HEAD.id) : null;
    if (!acc || !rk.members[acc] || rk.members[acc].rank !== HEAD.id) {
      console.log(`[${RES}] usage: sixski-unhead <player ID | accountId (8+ chars)>`);
      console.log(`[${RES}] heads: ${Object.entries(rk.members).filter(([, m]) => m.rank === HEAD.id).map(([a, m]) => `${m.name || "?"}=${a}`).join(", ") || "(none)"}`);
      return;
    }
    const name = rk.members[acc].name;
    delete rk.members[acc];
    saveRanks(); broadcastPerms(); applyAllTags(); pushMenu();
    console.log(`[${RES}] removed Head_Admin ${name} (${acc})`);
  } else if (cmd === "sixski-ranks") {
    console.log(`[${RES}] Head_Admin: ${Object.values(rk.members).filter((m) => m.rank === HEAD.id).map((m) => m.name || "?").join(", ") || "(none)"}`);
    for (const r of rk.ranks) console.log(`[${RES}] ${r.name}: ${Object.values(rk.members).filter((m) => m.rank === r.id).map((m) => m.name || "?").join(", ") || "-"} · ${r.perms.length} perms`);
  } else if (cmd === "sixski-unban") {
    // ปลดแบน: sixski-unban <accountId 8 ตัวแรกขึ้นไป>
    const key = String((args && args[0]) || "");
    const acc = key.length >= 8 ? Object.keys(bans).find((a) => a.startsWith(key)) : null;
    if (!acc) { console.log(`[${RES}] usage: sixski-unban <accountId (8+ chars)>`); console.log(`[${RES}] banned: ${Object.entries(bans).map(([a, b]) => `${b.name}=${a}`).join(", ") || "(none)"}`); return; }
    console.log(`[${RES}] unbanned ${bans[acc].name} (${acc}) - all ids (${idsText(bans[acc].ids) || "account only"}) and ${(bans[acc].alts || []).length} other account(s) released`);
    log("unban", null, bans[acc].name || acc.slice(0, 8), { acc, by: "console" });
    delete bans[acc]; saveBans();
  }
});

// ---------------------------------------------------------------------
// API ให้ resource อื่น: Exports.get("sixski-admin", "api")
//   api.registerPerms("Portkey_Farm", [["plant", "วางจุดปลูก"], ["remove", "ลบจุดปลูก"]])
//   api.can(player, "Portkey_Farm.plant") · api.rankOf(player) · api.isHead(player) · api.outranks(a, b)
// ---------------------------------------------------------------------
sec.setActions({
  keyOf: (p) => accOf(p) || `id${p.id}`,
  nameOf: (p) => nameOf(p),
  exempt: (p) => canAny(p), // แอดมินถูกบันทึก แต่ไม่ถูกเตะ/แบนอัตโนมัติ
  kick: (p, why) => { log("kick", null, p, { reason: why, by: "ระบบเฝ้าระวัง" }); try { p.kick(why); } catch (e) { console.error(`[${RES}] watch kick: ${e && e.message}`); } },
  ban: (p, why) => { if (accOf(p)) banPlayer(p, why, "ระบบเฝ้าระวัง", false); },
  report: (p, x) => log("cheat", p, null, x), // v1.23.0
});
const api = {
  version: VERSION,
  /** v1.22.0 ประกาศจากเว็บ (Portkey_Status): by = { acc, name } ต้องมีสิทธิ์ "ประกาศ" · คืน true เมื่อส่งแล้ว */
  announce(by, d) {
    const acc = String((by && by.acc) || "");
    if (!acc || !can(acc, "announce")) return false;
    const p = allPlayers().find((x) => accOf(x) === acc) || { accountId: acc, nickname: lastName(acc, cleanName(by.name, 40)) };
    return announceAll(p, d || {}, { web: true });
  },
  // v1.10.0 ให้ resource อื่นแจ้งเฝ้าระวัง / จำกัดความถี่ / ส่ง Discord
  //   api.report(player, "เก็บของไกลเกิน 50 ม.", { res: "sixski-dungeon", pts: 2, detail: "..." })
  //   if (!api.rate(player, "pkdun:pick", 10, 5000, { res: "sixski-dungeon" })) return;
  //   api.discord("cheat", "ข้อความ")  (หัวข้อ: ban kick banTry cheat give rank admin join)
  report: (player, what, o) => sec.report(player, what, o),
  rate: (player, name, max, perMs, o) => sec.rate(player, name, max, perMs, o),
  discord: (kind, text) => sec.discord(kind, text),
  /** v1.9.4 นาทีของวันในเกม (0-1439) ตามเวลาจริง + ค่าปรับเวลาทดสอบ · resource อื่นใช้เป็นเวลาเดียวกับนาฬิกาเกม */
  gameMinutes: (now) => (REAL_CLOCK.on ? Math.floor(realGameMinutes(now)) : null),
  registerPerms(resource, list, group) { const n = registerPerms(resource, list, group); if (n) for (const p of allPlayers()) if (isHead(p)) send(p, "sixski:ranks", rankData()); return n; },
  can: (player, perm) => can(player, perm),
  /** v1.9.3 รายชื่อยศทั้งหมด (Head ก่อน): [{ id, name, color }] */
  ranks: () => [{ id: HEAD.id, name: HEAD.name, color: HEAD.color }].concat(rk.ranks.map((r) => ({ id: r.id, name: r.name, color: r.color }))),
  rankOf: (player) => { const r = rankOf(player); return r ? { id: r.id, name: r.name, color: r.color, level: levelOf(player) } : null; },
  isHead: (player) => isHead(player),
  /** v1.36.0 เลขตัวละครที่เล่นอยู่ ("" = ยังเลือกตัวละครไม่เสร็จ) */
  charId: (player) => (activeChar(player) || {}).id || "",
  findPlayer: (id) => findPlayer(id), // v1.9.0 หาผู้เล่นจาก ID เมนู
  playerList: () => playerList(),     // v1.9.0
  // v1.21.0 ชื่อผู้เล่นในหน้าแอดมิน (ให้แอดมินเห็นเท่านั้น): x = ตัวผู้เล่น / accountId / "accountId|ชื่อ" / "c<เลขตัวละคร>"
  subOf: (x, game) => subOf(x, game),                       // บรรทัดสอง เช่น "Discord: pepm8etter"
  tagOf: (x) => tagOf(x),                       // ชื่อ Discord สั้นๆ ไว้ต่อท้ายชื่อ
  charName: (x, name) => (x && typeof x === "object" ? nameOf(x) : lastName(accFrom(x), name)), // ชื่อตัวละคร (ล่าสุดที่บัญชีนี้ใช้)
  sidOf: (player) => sidOf(player), // v1.7.1 ID ผู้เล่น (เลขรันตามคิว) ให้ sixski-hud แสดง
  outranks: (player, target) => outranks(player, target),
  notAbove: (player, target) => notAbove(player, target), // v1.38.0
  // v1.8.0 หน้าเสริมในเมนู (ดูคำอธิบายที่ "หน้าเสริมจาก resource อื่น")
  registerPage(def) {
    if (!def || !/^[a-z][a-zA-Z0-9]{1,23}$/.test(String(def.id || "")) || typeof def.state !== "function" || typeof def.act !== "function") return false;
    exts.set(def.id, { ...def });
    // v1.17.1 inMenu: false = หน้าที่อยู่ในหน้าอื่น (เช่น สนามแข่ง เป็นแท็บในหน้าพาหนะ) ไม่ขึ้นในเมนูซ้าย · เอาออกถ้าเคยอยู่
    if (def.inMenu === false) {
      const before = menu.items.length;
      menu.items = menu.items.filter((i) => !(i.kind === "page" && i.page === def.id));
      if (menu.items.length !== before) { saveMenu(); pushMenu(); console.log(`[${RES}] menu: page "${def.id}" now lives inside another page, removed from the side menu`); }
    } else if (!menu.items.some((i) => i.kind === "page" && i.page === def.id)) {
      // v1.9.0 หน้าเสริมใหม่: ใส่ในเมนูซ้ายให้เอง ในหมวดของมัน (v1.14.0) · Head ย้าย/ซ่อนได้ในเมนูซ้าย
      placeItem(menu.items, pageItem(def.id, clip(def.name || def.id, 24)));
      saveMenu(); pushMenu();
    }
    for (const p of allPlayers()) if (rankOf(p)) send(p, "sixski:exts", extsFor(p));
    extRefresh(def.id);
    console.log(`[${RES}] page "${def.id}" from ${def.resource || "?"} registered`);
    return true;
  },
  unregisterPage(id) {
    if (!exts.delete(id)) return false;
    for (const p of allPlayers()) if (rankOf(p)) send(p, "sixski:exts", extsFor(p));
    return true;
  },
  /** ส่งข้อมูลหน้าใหม่ให้คนที่เปิดหน้านั้นอยู่ (only = เฉพาะคนนี้) */
  refreshPage: (id, only) => extRefresh(id, only),
  badgeChanged(id) { const x = exts.get(id); if (!x) return false; for (const p of allPlayers()) if (rankOf(p) && extSees(p, x)) send(p, "sixski:extn", { id, n: extN(p, x) }); return true; },
  // v1.18.0 res = resource ที่ฝากส่ง (ให้แจ้งเตือนขึ้นเป็นของระบบนั้น)
  notify: (player, msg, ok = true, res) => notify(player, String(msg || ""), ok, res),
  /** v1.18.0 โหมดมืดของตัวละครเปลี่ยน (/ondark /offdark ใน sixski-hud) */
  darkChanged(player, on) {
    const acc = accOf(player); if (!acc) return;
    const w = { ...(uiPos[acc] || {}) }; if (on) w.dark = true; else delete w.dark;
    if (Object.keys(w).length) uiPos[acc] = w; else delete uiPos[acc];
    saveUiPos(); send(player, "sixski:dark", { on: !!on });
  },
  log: (type, actor, target, detail) => log(type, actor, target, detail),
  /** v1.23.0 Log ของเว็บ: ผลคัดบ้านที่มีอยู่แล้ว (Portkey_Dormitory) · สถานะไว้เช็กใน /statuscheck */
  logHouses: (list) => slogHouses(list),
  /** v1.24.0 Log ของเว็บ: บอร์ดประกาศ (Portkey_Board) */
  logBoard: (actor, r) => slogBoard(actor, r),
  serverLog: () => slog.status(),
  /** v1.25.0 ข้อมูลผู้เล่นให้หน้าต่างในเว็บ (Portkey_Status) · มีข้อมูลส่วนตัว คนเรียกต้องเช็กสิทธิ์เอง · นอกจาก acc แล้วเครื่องผู้เล่นเป็นคนแจ้งมา ปลอมได้ */
  playerInfo(player) {
    const acc = accOf(player); if (!acc) return null;
    const ch = activeChar(player), r = rankOf(player), ids = idsOf(player, true), list = (warns[acc] || {}).list || [], j = joined.get(player.id);
    let dc = ""; try { dc = okId(player.discordId); } catch { /* ไม่มี */ }
    return { acc, char: ch, rank: r ? r.name : "", since: (j && j.at) || 0, discord: discordOf(player), discordId: dc, steam: ids.steam || "", epic: ids.epic || "", ip: ids.ip || "",
      warns: list.length, warnAt: list.length ? Number(list[list.length - 1].t) || 0 : 0 };
  },
  /** ปุ่มเปิดเมนู เช่น "home" */
  menuKey: () => config.key,
  /** ยืมจอ: ปิดเมนู และกันไม่ให้เปิดจนกว่าจะ release */
  hold(player, opts) { if (!player) return; held.set(player.id, opts && typeof opts === "object" ? opts : {}); send(player, "sixski:close", {}); },
  /** v1.9.1 ส่งเหตุการณ์ไปให้หน้าเสริมของผู้เล่นคนนี้ (สคริปต์หน้า: def.event(name, data)) */
  pageEvent: (player, id, event, data) => sendData(player, "ext", { id: String(id), event: String(event), data }),
  /** คืนจอ: เปิดเมนูกลับมาที่หน้า page (ไม่ใส่ = ไม่เปิด) */
  release(player, page) { if (!player) return; held.delete(player.id); if (page && rankOf(player)) send(player, "sixski:reopen", { page: String(page) }); },
};
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] export api failed: ${e.message}`); }

{ const k = slogImport(); if (k) console.log(`[${RES}] server log: added ${k} older activities`); }
const heads = Object.values(rk.members).filter((m) => m.rank === HEAD.id).length;
console.log(`[${RES}] v${VERSION} ready · key ${config.key.toUpperCase()} · ranks ${rk.ranks.length} · members ${Object.keys(rk.members).length} · Head_Admin ${heads}${firstRun ? " · (moved config.json admins to rank Admin)" : ""} · data: ${DATA_DIR}`);
if (!heads) console.log(`[${RES}] no Head_Admin yet: type  sixski-head <player ID>  while the player is online`);
