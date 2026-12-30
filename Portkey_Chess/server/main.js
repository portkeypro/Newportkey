// =====================================================================
// Portkey_Chess (ฝั่งเซิร์ฟ)  v1.5.0: หมากรุกพ่อมด
// - แอดมินเปิดใช้โต๊ะไหนก็ได้ (มีกระดานอยู่แล้ว หรือโต๊ะเปล่า) ในเมนู Home › หมากรุกพ่อมด
// - กด Alt มองโต๊ะ › ตั้งเกม / รับคำท้า › ตัวละครเดินไปนั่งเอง › นั่งครบสองคนเริ่มเกม
// - เล่นเฉยๆ หรือเดิมพัน (เงินพักที่กองกลาง เซิร์ฟปิดกลางเกม = คืนทั้งคู่) · หลุดเกิน 2 นาที = คืนเงิน ไม่นับผล
// - เล่นกับบอทได้ 3 ระดับ (server/bot.js) ตัวละครของเกมมานั่งแทน ไม่มีเงิน ไม่นับสถิติ
// - กติกาและเวลาตัดสินที่เซิร์ฟทั้งหมด (server/rules.js) · /chesscheck ตรวจ
// ข้อมูล: data/Portkey_Chess/ (config, ledger, stats, daily, log .json) ผูกกับเลขตัวละคร
// =====================================================================
"use strict";
const fs = require("fs");
const path = require("path");

const RES = "Portkey_Chess";
const VERSION = "1.5.0";
const HOST = "sixski-admin";
const PAGE = "chess", PERM = "chess", OWNER = "pkchess";
const FEET = 95;                          // จุดกลางตัวละครสูงจากพื้น (ซม.)
const USE_CM = 350, WATCH_CM = 700, LEAVE_CM = 400, FLOOR_CM = 200, APART_CM = 330;
const AWAY_MS = 120000, OVER_MS = 90000, DROP_MAX = 2;
const MINUTES = [3, 10, 20], MAX_TABLES = 60, MAX_LOG = 1000, WALK_TRIES = 4;
const PIECE = { k: "King", q: "Queen", r: "Rook", b: "Bishop", n: "Knight", p: "Pawn" };
const DIR = "/Game/Gameplay/Sanctuary/Meshes/Props/";
const mesh = (n) => `${DIR}${n}.${n}`;
const pieceModel = (p) => mesh(`SM_Sanc_WizardingChess${PIECE[p.toLowerCase()]}${p === p.toUpperCase() ? "WHITE" : "BLACK"}_01A`);
const BOARD_MODEL = mesh("SM_Sanc_TableTopGameWizardingChessBoard_01A");
const DUST = "/Game/VFX/Niagara/Basic/Dust/VFX_NS_Dust_Poof_Omni_Small.VFX_NS_Dust_Poof_Omni_Small";
const SIT = "/Game/Animation/Human/Stations/Sitting/";
const POSES = [
  ["desk", "นั่งโต๊ะ", "STU_STN_SIT_Desk_Idle_Standard_ANM"], ["study", "โน้มตัวดูกระดาน", "STUM_STN_SIT_Bench_Study_LeanForward_v01_anm"], ["bench", "นั่งเฉยๆ", "HU_STN_SIT_Bench_Idle_ANM"], ["cards", "ท่าเล่นไพ่", "HU_STN_SIT_TableChair_CardGame_A1_anm"],
  ["relax", "นั่งสบาย", "STUM_STN_SIT_Couch_Study_Relaxed_v01_anm"], ["watch", "เอนหลังมอง", "STUM_STN_SIT_Couch_Observe_Relaxed_ANM"], ["lean", "นั่งเอนตัว", "STUM_STN_SIT_Bench_Observe_Lean_anm"], ["look", "นั่งมองรอบๆ", "HU_STN_SIT_Bench_Idle_Looking_ANM"],
  ["tea", "จิบชา", "HU_STN_Sit_DrinkTea_Loop_V2_ANM"], ["focus", "ตั้งใจเรียน", "STU_STN_SIT_Desk_MMI_Study_Idle_ANM"], ["sleepy", "ง่วง", "STU_STN_SIT_Desk_Idle_Sleepy_ANM"], ["chin", "หลับเท้าคาง", "STU_STN_SIT_ArmChair_Sleep_HeadInHand_ANM"],
];
// ท่านั่งพื้นตอนใช้ชุดหมากรุกพกพา
const FLOOR_POSES = [["relax", "นั่งพื้น (ชาย)", "HUM_STN_SIT_RelaxOnFloor_Loop_ANM"], ["relaxf", "นั่งพื้น (หญิง)", "HUF_STN_SIT_RelaxOnFloor_Loop_ANM"]];
const isFloorPose = (id) => FLOOR_POSES.some(([k]) => k === id);
const floorPose = (id) => { const p = FLOOR_POSES.find(([k]) => k === id) || FLOOR_POSES[0]; return `${SIT}${p[2]}.${p[2]}`; };
const FOOT_GAP = 8, FRAME_CM = 3;          // เท้าต้องห่างขอบกระดานอย่างน้อยเท่านี้ · ขอบไม้รอบช่องหมาก (ซม.)
const KIT = "chess_set";                  // ไอเท็มชุดหมากรุกพกพา
const isPose = (id) => POSES.some(([k]) => k === id);
const posePath = (id) => { const p = POSES.find(([k]) => k === id) || POSES[0]; return `${SIT}${p[2]}.${p[2]}`; };
// เสียงของเกม: [id, ชื่อไทย (ตั้งจากชื่อไฟล์), ชื่อเสียงในเกม, จังหวะที่แนะนำ]
const SOUNDS = [
  ["place", "วางหมาก", "TransfigObs_WizardChess_Piece_Place_Play", "move"], ["slide1", "ลากหมาก แบบ 1", "CIV_WEK_04_02_Imelda_chess_slide_01", "move"], ["slide2", "ลากหมาก แบบ 2", "CIV_WEK_04_02_Imelda_chess_slide_02", "move"], ["slide3", "ลากหมาก แบบ 3", "CIV_WEK_04_02_Imelda_chess_slide_03", "move"],
  ["stone", "หมากหินขยับ", "zzt_Chess_Piece", "move"], ["gplace", "วางหินก็อบสโตน", "Stations_Gobstones_Place_Stones_Play", "move"], ["gslide", "ลากหินก็อบสโตน", "Stations_Gobstones_Slide_Stones_Play", "move"],
  ["hit", "หมากหินกระแทก", "zzt_Chess_Piece_impact", "take"], ["gbreak", "ก็อบสโตนแตก", "TransfigObs_Gobstones_Break_Play", "take"], ["ghit", "ก็อบสโตนชนแรง", "TransfigObs_Gobstones_Hit_Hard_Play", "take"], ["rock1", "หินกระแทกเล็ก", "stone_block_impact_small", "take"], ["rock2", "หินกระแทกใหญ่", "stone_block_impact_large", "take"], ["statue", "รูปปั้นพัง", "Puzzle_Reparo_Statues_Destroyed", "take"],
  ["turn", "เปลี่ยนตา", "TransfigObs_WizardChess_Turn_Play", "turn"], ["light", "แสงหมากรุกพ่อมด", "TransfigObs_WizardChess_Light_Play", "turn"], ["right", "หมากถูกช่อง", "chess_piece_correct", "turn"],
  ["into", "เปิดกระดาน", "TransfigObs_WizardChess_Into_Play", "start"], ["box", "เปิดกล่องหมากรุก", "zzt_chess_box_enter", "start"],
  ["mate", "รุกฆาต", "TransfigObs_WizardChess_Checkmate_Play", "end"], ["gwin", "ชนะก็อบสโตน", "TransfigObs_Gobstones_Winner_Play", "end"],
];
const MOMENTS = [["move", "เดินหมาก"], ["take", "กินหมาก"], ["turn", "ถึงตาเรา"], ["start", "เริ่มเกม"], ["end", "จบเกม"]];
const soundOf = (id) => SOUNDS.find(([k]) => k === id) || null;
// ตัวละครที่มานั่งแทนบอทได้ (ของเกม)
const BOT_BODIES = [["AlbieWeekes", "Albie Weekes"], ["GerboldOllivander", "Gerbold Ollivander"], ["PercivalPippin", "Percival Pippin"], ["NearlyHeadlessNick", "Nearly Headless Nick (ผี)"], ...Array.from({ length: 14 }, (_, i) => [`T3TownspersonMale${i + 1}`, `ชาวบ้านชาย ${i + 1}`]), ...Array.from({ length: 13 }, (_, i) => [`T3TownspersonFemale${i + 1}`, `ชาวบ้านหญิง ${i + 1}`])];
const HEAR_CM = 1200;                     // คนรอบโต๊ะได้ยินไกลแค่นี้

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
const R = require(path.join(RES_DIR, "server", "rules.js"));
const BOT = require(path.join(RES_DIR, "server", "bot.js"));
const DATA_DIR = process.env.PKCHESS_DATA_DIR || path.join(path.resolve(RES_DIR, "..", ".."), "data", RES);
const stores = {};
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + ".tmp", JSON.stringify(value, null, 1));
  fs.renameSync(file + ".tmp", file);
}
function store(name, fallback) {
  const file = path.join(DATA_DIR, name + ".json");
  let data = fallback;
  if (fs.existsSync(file)) {
    try { data = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); }
    catch (e) {
      console.warn(`[${RES}] ${name}.json is broken (${e.message}), kept as ${name}.broken.json`);
      try { fs.copyFileSync(file, path.join(DATA_DIR, name + ".broken.json")); } catch { /* ไม่เป็นไร */ }
    }
  }
  if (!data || typeof data !== "object" || Array.isArray(data) !== Array.isArray(fallback)) data = fallback;
  stores[name] = { file, data, timer: null };
  return data;
}
function saveNow(name) {
  const s = stores[name];
  if (s.timer) { clearTimeout(s.timer); s.timer = null; }
  try { writeJson(s.file, s.data); return true; } catch (e) { console.error(`[${RES}] save ${name} failed: ${e.message}`); return false; }
}
function save(name) { const s = stores[name]; if (!s.timer) s.timer = setTimeout(() => { s.timer = null; saveNow(name); }, 1000); }
function flushAll() { for (const n of Object.keys(stores)) if (stores[n].timer) saveNow(n); }

const fin = (v) => typeof v === "number" && Number.isFinite(v);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
const wrap = (a) => { a = ((a % 360) + 360) % 360; return r1(a > 180 ? a - 360 : a); };
const rad = (a) => (a * Math.PI) / 180;
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const plain = (v) => v && typeof v === "object" && !Array.isArray(v);

// ค่าที่แอดมินปรับได้: [ค่าเริ่มต้น, ต่ำสุด, สูงสุด]
const LIMITS = {
  betMax: [500, 1, 1000000],
  cell: [7.05, 1, 100], cellY: [6.85, 1, 100], top: [2.5, -50, 100], pieceScale: [1, 0.05, 20], boardTurn: [0, 0, 270], pieceTurn: [0, 0, 270],
  camDist: [2.4, 1, 6], camPitch: [66, 35, 88], boardX: [-0.8, -20, 20], boardY: [0, -20, 20], botZ: [0, -80, 80], near: [250, 100, USE_CM],
  camDistF: [2.4, 1, 6], camPitchF: [66, 35, 88], floorZ: [0, -80, 80], botFloorZ: [0, -80, 80],
  turnF: [45, -90, 90], seatF: [108, 85, 130],   // นั่งพื้น: ตัวเฉียงกี่องศา และห่างกลางกระดานกี่ ซม.
};
const cfg = store("config", { settings: {}, tables: [] });
if (!plain(cfg.settings)) cfg.settings = {};
const S = cfg.settings;
// v1.2.1 ช่องของกระดานในเกมกว้างกับลึกไม่เท่ากัน: ค่าเดิมมีค่าเดียว จึงตั้งใหม่ทั้งคู่ตามที่วัดได้
if (!fin(S.cellY)) S.cell = LIMITS.cell[0];
for (const [k, [d, lo, hi]] of Object.entries(LIMITS)) S[k] = fin(S[k]) ? clamp(S[k], lo, hi) : d;
delete S.reward; delete S.rewardMax;   // v1.3.1 เล่นเฉยๆ ไม่มีเงิน
if (typeof S.betOn !== "boolean") S.betOn = true;
if (typeof S.botOn !== "boolean") S.botOn = true;
if (typeof S.kitOn !== "boolean") S.kitOn = true;
for (const k of ["floorPose", "botPose"]) if (!isFloorPose(S[k])) S[k] = FLOOR_POSES[0][0];
if (!BOT_BODIES.some(([k]) => k === S.bot)) S.bot = "PercivalPippin";
if (!isPose(S.pose)) S.pose = POSES[0][0];
// "" = ปิดเสียงจังหวะนั้น · ยังไม่เคยเลือก = เสียงแรกที่แนะนำ
if (!plain(S.snd)) S.snd = {};
S.snd = Object.fromEntries(MOMENTS.map(([m]) => [m, S.snd[m] === "" || soundOf(S.snd[m]) ? S.snd[m] : SOUNDS.find((x) => x[3] === m)[0]]));
const okSeat = (s) => s && [s.x, s.y, s.z, s.yaw].every(fin);
cfg.tables = (Array.isArray(cfg.tables) ? cfg.tables : []).filter((t) => t && t.id && [t.x, t.y, t.z, t.yaw].every(fin) && Array.isArray(t.seats) && t.seats.every(okSeat) && Array.isArray(t.pair) && t.pair.length === 2 && t.pair.every((i) => t.seats[i]));
// เงินที่พักไว้: escrow = เกมที่กำลังเดิมพัน · owed = เงินที่ต้องจ่ายแต่เจ้าตัวไม่อยู่
const ledger = store("ledger", { escrow: {}, owed: {} });
if (!plain(ledger.escrow)) ledger.escrow = {};
if (!plain(ledger.owed)) ledger.owed = {};
const stats = store("stats", {});         // "c<เลขตัวละคร>" -> { name, w, l, d, drop, rw, rl, rd }  (r* = นับอันดับ คู่เดิมวันละครั้ง)
const poses = store("poses", {});         // "c<เลขตัวละคร>" -> ท่านั่งพื้นที่เลือกไว้
const daily = store("daily", { day: "" });
const history = store("log", []);

/** วันตามเวลาไทย */
const today = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
function day() {
  const d = today();
  if (daily.day !== d || !plain(daily.win)) { Object.assign(daily, { day: d, win: {}, pair: {}, rank: {}, drops: {} }); save("daily"); }
  return daily;
}

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
function admin() { try { const a = Exports.get(HOST, "api"); return a && typeof a.registerPage === "function" ? a : null; } catch { return null; } }
function bag() { try { const b = Exports.get("Portkey_Bag", "api"); return b && typeof b.addMoney === "function" ? b : null; } catch { return null; } }
const can = (player) => { try { const a = admin(); return !!(a && a.can(player, `${RES}.${PERM}`)); } catch { return false; } };
const adminLog = (actor, detail) => { try { const a = admin(); if (a) a.log("chess", actor, null, detail); } catch { /* ไม่เป็นไร */ } };
const refreshPage = () => { try { const a = admin(); if (a) a.refreshPage(PAGE); } catch { /* ไม่เป็นไร */ } };
const online = () => { try { return [...(PlayerManager.getAll() || [])].filter(Boolean); } catch { return []; } };
const byId = (id) => online().find((p) => p.id === id) || null;
const byKey = (key) => (key ? online().find((p) => keyOf(p) === key) || null : null);
function send(player, event, payload) { if (!player) return; try { player.emit(event, JSON.stringify(payload || {})); } catch { /* ออกไปแล้ว */ } }
const toast = (player, msg, ok = false) => send(player, "pkchess:msg", { msg, ok });
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "♞ หมากรุกพ่อมด", color: 0xd9b46aff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
const coin = () => { try { return String(bag().currency() || "ซิกเกิล"); } catch { return "ซิกเกิล"; } };
const moneyOf = (p) => { try { return Math.floor(Number(bag().money(p)) || 0); } catch { return 0; } };
/** เพิ่ม/หักเงิน · คืน "" หรือข้อความว่าทำไมไม่ได้ */
function pay(p, n, why) {
  const b = bag(); if (!b) return "ระบบกระเป๋าเงินยังไม่พร้อม";
  try { const r = b.addMoney(p, n, why); return r && r.ok === false ? String(r.msg || "เงินไม่พอ") : ""; } catch (e) { console.error(`[${RES}] money failed: ${e && e.message}`); return "ระบบกระเป๋าเงินมีปัญหา"; }
}

const RATES = { "pkchess:cam": [120, 10000], "pkchess:move": [30, 10000], "pkchess:look": [15, 10000], "pkchess:hello": [6, 10000], "pkchess:sat": [15, 10000] };
const rateSeen = new Map();
function onClient(name, fn) {
  const [max, ms] = RATES[name] || [15, 10000];
  Events.onClient(name, (player, raw) => {
    if (!player) return;
    const k = `${player.id}|${name}`, t = Date.now(), list = (rateSeen.get(k) || []).filter((x) => x > t - ms);
    if (list.length >= max) return;
    list.push(t); rateSeen.set(k, list);
    let d = raw;
    if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } }
    try { fn(player, plain(d) ? d : {}); } catch (e) { console.error(`[${RES}] ${name} failed: ${e && e.stack}`); }
  });
}

// ---------------------------------------------------------------------
// ตัวละครและตำแหน่ง
// ---------------------------------------------------------------------
const charId = new Map(), charName = new Map();
function keyOf(player) {
  const c = charId.get(player.id);
  if (c) return `c${c}`;
  try {
    const core = Imports.get("hmp-core"), ch = core && core.characters && core.characters.active(player);
    if (ch && ch.id !== undefined && ch.id !== null && String(ch.id) !== "") return `c${ch.id}`;
  } catch { /* ยังไม่มี */ }
  return null;
}
function nameOf(player) {
  let n = charName.get(player.id) || "";
  if (!n) { try { const a = admin(); if (a && typeof a.charName === "function") n = a.charName(player, player.nickname) || ""; } catch { /* ไม่มี */ } }
  try { return String(n || player.nickname || player.name || "?").slice(0, 40); } catch { return "?"; }
}
const worldOf = (p) => { try { return Number(p.virtualWorld) || 0; } catch { return 0; } };
function posOf(p) {
  try {
    const l = typeof p.location === "function" ? p.location() : null;
    const at = l && l.position && Number.isFinite(Number(l.position.x)) ? l.position : l;
    if (at && Number.isFinite(Number(at.x))) return { x: +at.x, y: +at.y, z: +at.z, yaw: Number(l.yaw ?? at.yaw ?? (l.rotation && l.rotation.yaw)) || 0, areaId: String(l.areaId || "Overland"), world: worldOf(p) };
  } catch { /* ไม่มี */ }
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z, yaw: 0, areaId: "Overland", world: worldOf(p) }; } catch { /* ไม่มี */ }
  return null;
}
const sameArea = (t, at) => !!at && t.areaId === at.areaId && (t.world || 0) === at.world;
/** ห่างจากจุดกี่ ซม. (แนวราบ) · คนละแผนที่หรือคนละชั้น = ไกลมาก */
const distTo = (t, at) => (!sameArea(t, at) || Math.abs(at.z - t.z) > FLOOR_CM ? Infinity : Math.hypot(at.x - t.x, at.y - t.y));
const vec = (x, y, z) => (typeof Vector3 === "function" ? new Vector3(x, y, z) : { x, y, z });
/** มุมหัน + เอียงข้าง (องศา) เป็น Quaternion: ส่งเป็น Vector3 แล้วเกมหมุนผิดแกน กระดานตั้งขึ้น (v1.0.1) */
function turned(yaw, roll = 0) {
  const y = rad(yaw) / 2, r = rad(roll) / 2, w = Math.cos(r) * Math.cos(y), x = -Math.sin(r) * Math.cos(y), j = -Math.sin(r) * Math.sin(y), z = Math.cos(r) * Math.sin(y);
  return typeof Quaternion === "function" ? new Quaternion(w, x, j, z) : { w, x, y: j, z };
}

// ---------------------------------------------------------------------
// เงินที่พักไว้
// ---------------------------------------------------------------------
function owe(key, amount, why) { if (amount > 0) (ledger.owed[key] = ledger.owed[key] || []).push({ n: amount, why, t: Date.now() }); }
/** จ่ายเงินค้างให้คนที่ออนไลน์ · เอาออกจากบัญชีก่อนแล้วค่อยจ่าย จ่ายไม่ได้ค่อยใส่คืน (ไม่จ่ายซ้ำ) */
function payOwed(player) {
  const key = player && keyOf(player), list = key && ledger.owed[key];
  if (!list || !list.length || !bag()) return 0;
  delete ledger.owed[key];
  if (!saveNow("ledger")) { ledger.owed[key] = list; return 0; }
  const fail = []; let sum = 0;
  for (const o of list) { if (pay(player, o.n, `หมากรุก: ${o.why}`)) fail.push(o); else sum += o.n; }
  if (fail.length) { ledger.owed[key] = fail.concat(ledger.owed[key] || []); saveNow("ledger"); }
  return sum;
}
const payAllOwed = () => { if (Object.keys(ledger.owed).length) for (const p of online()) payLate(p); };
function payLate(p) { const n = payOwed(p); if (n) toast(p, `ได้รับเงินจากหมากรุก ${n} ${coin()}`, true); }
/** เซิร์ฟปิดกลางเกม: คืนเงินทั้งคู่ */
function refundOrphans() {
  let n = 0;
  for (const [gid, e] of Object.entries(ledger.escrow)) {
    for (const k of e.keys || []) owe(k, Number(e.bet) || 0, "คืนเงินเดิมพัน");
    delete ledger.escrow[gid]; n++;
    logGame({ t: Date.now(), table: e.table, names: e.names, bet: e.bet, win: "", why: "restart" });
  }
  if (n) saveNow("ledger");
  return n;
}
function logGame(h) { history.push(h); if (history.length > MAX_LOG) history.splice(0, history.length - MAX_LOG); save("log"); }

// ---------------------------------------------------------------------
// สถิติและอันดับ
// ---------------------------------------------------------------------
const NOSTAT = { w: 0, l: 0, d: 0, drop: 0, rw: 0, rl: 0, rd: 0 };
const statOf = (key) => ({ ...NOSTAT, ...(plain(stats[key]) ? stats[key] : {}) });
function addStat(key, name, ...fields) { const s = stats[key] = { ...statOf(key), name }; for (const f of fields) s[f]++; save("stats"); }
const ranking = () => Object.entries(stats).filter(([, s]) => plain(s) && (s.rw || s.rl || s.rd)).sort(([, a], [, b]) => (b.rw || 0) - (a.rw || 0) || (a.rl || 0) - (b.rl || 0) || (b.rd || 0) - (a.rd || 0));
function topData(player) {
  const key = keyOf(player), all = ranking(), row = ([k, s], i) => ({ n: i + 1, name: s.name, w: s.rw || 0, l: s.rl || 0, d: s.rd || 0, me: k === key });
  const i = all.findIndex(([k]) => k === key);
  return { list: all.slice(0, 10).map(row), me: i >= 10 ? row(all[i], i) : null };
}
const betBlocked = (key) => (Number(day().drops[key]) || 0) >= DROP_MAX;

// ---------------------------------------------------------------------
// โต๊ะ: ตำแหน่งช่อง เก้าอี้ และของบนโต๊ะ
// ---------------------------------------------------------------------
const floors = new Map();                 // กระดานจากชุดพกพาที่กางอยู่ (ไม่เก็บลงไฟล์ จบแล้วหาย)
const allTables = () => [...cfg.tables, ...floors.values()];
const tableById = (id) => cfg.tables.find((t) => t.id === String(id || "")) || floors.get(String(id || "")) || null;
const seatOf = (t, side) => t.seats[t.pair[side]];
const live = new Map();                   // table id -> สถานะเกมบนโต๊ะ
function rtOf(t) {
  let rt = live.get(t.id);
  if (!rt) { rt = { id: t.id, phase: "idle", sides: [null, null], bet: 0, mins: 10, g: null, white: 0, clock: [0, 0], turnAt: 0, offer: null, watchers: new Set(), rematch: new Set(), objs: new Map(), all: new Map(), hid: [], shrunk: [], timers: new Set(), over: null, edit: false }; live.set(t.id, rt); }
  return rt;
}
/** ขนาดช่อง: w = แนวซ้ายขวาของคนเล่น d = แนวหน้าหลัง · หมุนลายกระดาน 90 องศา = สลับกัน */
const cellsOf = (t) => { const k = t.scale || 1, side = S.boardTurn % 180 !== 0; return { w: (side ? S.cellY : S.cell) * k, d: (side ? S.cell : S.cellY) * k }; };
const topOf = (t) => t.z + S.top * (t.scale || 1);
/** จุดกลางของช่อง · turn = ทิศที่หมากขาวหันไป */
function squareAt(t, sq, turn) {
  const a = rad(turn), c = cellsOf(t), f = ((sq & 7) - 3.5) * c.w, r = ((sq >> 3) - 3.5) * c.d;
  return { x: t.x + Math.cos(a) * r - Math.sin(a) * f, y: t.y + Math.sin(a) * r + Math.cos(a) * f, z: topOf(t) };
}
/** กระดานถูกหมุนจนกลับหัวเทียบกับเก้าอี้ = สลับฝั่งวาง หมากขาวจะได้อยู่หน้าคนถือขาวเสมอ */
const turnedOver = (t) => apart(t.yaw, lineYaw(t)) > 90;
const whiteYaw = (t, rt) => wrap(t.yaw + ((rt.white === 1) !== (!rt.edit && turnedOver(t)) ? 180 : 0));
const geo = (t) => ({ x: r2(t.x), y: r2(t.y), z: r2(topOf(t)), yaw: t.yaw, cell: r2(cellsOf(t).w), deep: r2(cellsOf(t).d), dist: t.floor ? S.camDistF : S.camDist, pitch: t.floor ? S.camPitchF : S.camPitch });

/** จุดวางกระดาน: จุดกลางของโมเดลไม่อยู่กลางกระดานจริง จึงชดเชยตามแกนของโมเดล */
function boardAt(t) { const a = rad(t.yaw + S.boardTurn), k = t.scale || 1; return { x: t.x + (Math.cos(a) * S.boardY - Math.sin(a) * S.boardX) * k, y: t.y + (Math.sin(a) * S.boardY + Math.cos(a) * S.boardX) * k, z: t.z }; }
/** เสียงของเกมที่โต๊ะ คนเดินผ่านได้ยินด้วย */
function playAt(t, moment) {
  const s = soundOf(S.snd[moment]); if (!s) return;
  try { Audio.playSoundAt(s[2], r2(t.x), r2(t.y), r2(topOf(t)), { range: HEAR_CM, duration: 6, virtualWorld: t.world || 0, map: t.areaId }); } catch (e) { console.warn(`[${RES}] sound failed: ${e && e.message}`); }
}
function playFor(player, id) { const s = soundOf(id); if (!s || !player) return false; try { Audio.playSoundForPlayer(player, s[2], { duration: 6 }); return true; } catch (e) { console.warn(`[${RES}] sound failed: ${e && e.message}`); return false; } }

let objSeq = 0;
function place(rt, t, model, at, yaw, scale) {
  const key = `${RES}-${t.id}-${++objSeq}`; let obj = null;
  try { obj = WorldObject.create(key, model, { x: r2(at.x), y: r2(at.y), z: r2(at.z), yaw: wrap(yaw), scale, collision: false, streamRange: 6000 }) || null; }
  catch (e) { console.warn(`[${RES}] object failed: ${e && e.message}`); }
  if (obj) { try { obj.setVirtualWorld(t.world || 0, t.areaId); } catch { /* โลกปกติ */ } }
  rt.all.set(key, obj);
  return { key, obj };
}
function drop(rt, key) { rt.all.delete(key); try { WorldObject.destroy(key); } catch { /* ไม่มีแล้ว */ } }
const pieceYaw = (p, turn) => turn + (R.colorOf(p) === "w" ? 0 : 180) + S.pieceTurn;
function putPiece(rt, t, sq, p) { rt.objs.set(sq, place(rt, t, pieceModel(p), squareAt(t, sq, whiteYaw(t, rt)), pieceYaw(p, whiteYaw(t, rt)), r2(S.pieceScale * (t.scale || 1)))); }
function later(rt, ms, fn) { const h = setTimeout(() => { rt.timers.delete(h); try { fn(); } catch (e) { console.error(`[${RES}] timer: ${e && e.stack}`); } }, ms); rt.timers.add(h); return h; }
/** เก็บของบนโต๊ะ · keep = ไม่คืนของเดิม (กำลังจะวางใหม่) */
function clearTable(rt, keep) {
  for (const h of rt.timers) clearTimeout(h);
  rt.timers.clear();
  for (const k of [...rt.all.keys()]) drop(rt, k);
  rt.objs.clear();
  if (keep) return;
  for (const k of rt.hid) { try { LevelObjects.show(k); } catch { /* ไม่เป็นไร */ } }
  for (const [o, s] of rt.shrunk) { try { o.setScale(s); } catch { /* ถูกลบไปแล้ว */ } }
  rt.hid = []; rt.shrunk = []; dropBot(rt);
}
// ---- ตัวละครบอท ----
const botKey = (rt) => `${RES}-bot-${rt.id}`;
function dropBot(rt) { if (!rt.body) return; rt.body = null; try { Character.destroy(botKey(rt)); } catch { /* ไม่มีแล้ว */ } }
/** วางตัวละครบอทที่เก้าอี้ · สร้างไม่ได้ก็ยังเล่นได้ แค่เก้าอี้ว่าง */
function putBot(t, rt, side, label) {
  dropBot(rt); const s = seatOf(t, side);
  for (const id of new Set([S.bot, "PercivalPippin", "T3TownspersonMale3"])) {
    try {
      if (typeof Character.isAllowed === "function" && !Character.isAllowed(id)) continue;
      const c = Character.create(botKey(rt), id, { x: s.x, y: s.y, z: r2(s.z + FEET + (t.floor ? S.botFloorZ : S.botZ)), yaw: sitYaw(t, s), ...(label ? { label } : {}) }); if (!c) continue;
      rt.body = { c, side };
      try { c.setVirtualWorld(t.world || 0, t.areaId); } catch { /* โลกปกติ */ }
      try { c.playClip(t.floor ? floorPose(S.botPose) : poseAt(t, s), { loop: true }); } catch (e) { console.warn(`[${RES}] bot pose: ${e && e.message}`); }
      return true;
    } catch (e) { console.warn(`[${RES}] bot body ${id}: ${e && e.message}`); }
  }
  return false;
}
function objectsNear(at, cm, re) {
  let list = []; try { list = [...(WorldObjectManager.getAll() || [])]; } catch { return []; }
  const out = [];
  for (const o of list) {
    try {
      const m = String(o.modelPath || ""), p = o.position, name = m.split(".").pop();
      if (!p || !re.test(name) || (Number(o.virtualWorld) || 0) !== (at.world || 0)) continue;
      const d = Math.hypot(p.x - at.x, p.y - at.y); if (d <= cm && Math.abs(p.z - at.z) <= 200) out.push({ o, name, x: p.x, y: p.y, z: p.z, d });
    } catch { /* หายระหว่างอ่าน */ }
  }
  return out.sort((a, b) => a.d - b.d);
}
/** วางกระดานและหมากชุดของเรา (ซ่อนของเดิมก่อน) */
function layTable(t, rt, board) {
  if (!t.floor && !rt.hid.length && !rt.shrunk.length) {
    for (const k of t.native || []) { try { if (!LevelObjects.isHidden(k) && LevelObjects.hide(k)) rt.hid.push(k); } catch (e) { console.warn(`[${RES}] hide failed: ${e && e.message}`); } }
    // กระดานที่แอดมินวางเองเป็นพร็อพ: ย่อจนมองไม่เห็นแล้วค่อยคืนขนาด
    const ours = new Set([...live.values()].flatMap((x) => [...x.all.values()]));
    for (const x of objectsNear(t, 60, /chess/i)) if (Math.abs(x.z - t.z) < 40 && !ours.has(x.o)) { try { const s = typeof x.o.getScale === "function" ? x.o.getScale() : x.o.scale || 1; if (x.o.setScale(0.001) !== false) rt.shrunk.push([x.o, s]); } catch { /* ย่อไม่ได้ */ } }
  }
  clearTable(rt, true);
  rt.board = place(rt, t, BOARD_MODEL, boardAt(t), t.yaw + S.boardTurn, t.scale || 1);
  board.forEach((p, sq) => { if (p) putPiece(rt, t, sq, p); });
}
/** แอดมินกำลังจัด: ขยับของเดิม ไม่สร้างใหม่ทุกครั้งที่กด */
function moveAll(t, rt) {
  const turn = whiteYaw(t, rt), put = (o, at, yaw, scale) => { o.position = vec(r2(at.x), r2(at.y), r2(at.z)); o.rotation = turned(yaw); o.setScale(scale); };
  try {
    put(rt.board.obj, boardAt(t), t.yaw + S.boardTurn, t.scale || 1);
    for (const [sq, o] of rt.objs) put(o.obj, squareAt(t, sq, turn), pieceYaw(rt.setup[sq], turn), r2(S.pieceScale * (t.scale || 1)));
  } catch { layTable(t, rt, rt.setup); }
}
function dust(t, at) {
  try { const f = Fx.create(`${RES}-fx-${++objSeq}`, DUST, { x: at.x, y: at.y, z: at.z + 2, scale: 0.35, ttl: 2, streamRange: 5000 }); if (f && f.setVirtualWorld) f.setVirtualWorld(t.world || 0, t.areaId); } catch { /* ไม่มีเอฟเฟกต์ก็เล่นได้ */ }
}
/** ขยับหมากจริงตามที่เดิน */
function showMove(t, rt, m) {
  const gone = m.taken >= 0 ? rt.objs.get(m.taken) : null, me = rt.objs.get(m.from), turn = whiteYaw(t, rt);
  if (gone) { rt.objs.delete(m.taken); const at = squareAt(t, m.taken, turn); later(rt, 350, () => { drop(rt, gone.key); dust(t, at); playAt(t, "take"); }); }
  const slide = (from, to, p) => {
    const o = rt.objs.get(from); rt.objs.delete(from); const at = squareAt(t, to, turn);
    try { if (!o || !o.obj) throw 0; o.obj.position = vec(r2(at.x), r2(at.y), r2(at.z)); rt.objs.set(to, o); } catch { if (o) drop(rt, o.key); putPiece(rt, t, to, p); }
  };
  slide(m.from, m.to, m.piece); playAt(t, "move");
  if (m.rook) slide(m.rook[0], m.rook[1], rt.g.board[m.rook[1]]);
  if (m.promo && me) { const now = rt.g.board[m.to], gen = rt.gid; later(rt, 450, () => { const o = rt.objs.get(m.to); if (rt.gid !== gen || !o || o !== me) return; drop(rt, o.key); putPiece(rt, t, m.to, now); dust(t, squareAt(t, m.to, turn)); }); }
}
function fellKing(t, rt, color) {
  const sq = R.kingAt(rt.g.board, color), o = rt.objs.get(sq); if (!o || !o.obj) return;
  const at = squareAt(t, sq, whiteYaw(t, rt));
  try { o.obj.position = vec(r2(at.x), r2(at.y), r2(at.z + cellsOf(t).w * 0.25)); o.obj.rotation = turned(pieceYaw(color === "w" ? "K" : "k", whiteYaw(t, rt)), 90); } catch { /* ไม่ล้มก็ไม่เป็นไร */ }
}

// ---- เก้าอี้ ----
const poseAt = (t, s, key) => (t.floor ? floorPose(poseOfKey(key)) : posePath(isPose(s.pose) ? s.pose : S.pose));
/** ท่านั่งพื้นของตัวละครนี้ · ยังไม่เคยเลือก = ท่าเริ่มต้นของแอดมิน */
const poseOfKey = (key) => (key && Object.hasOwn(poses, key) && isFloorPose(poses[key]) ? poses[key] : S.floorPose);
/** นั่งพื้นตัวเฉียง ขาจะพ้นไปข้างกระดาน · s.yaw ยังหันตรงเข้ากระดานเสมอ */
const sitYaw = (t, s) => (t.floor ? wrap(s.yaw + S.turnF) : s.yaw);
/** กรอบกระดานที่เท้าห้ามเข้า วัดจากกลางกระดาน: hu = ทางเข้าหาคนนั่ง hv = ทางข้าง */
const guardOf = (t) => { const c = cellsOf(t); return { x: t.x, y: t.y, hu: r2(c.d * 4 + FRAME_CM), hv: r2(c.w * 4 + FRAME_CM), gap: FOOT_GAP }; };
const apart = (a, b) => Math.abs(wrap(a - b));
const bearing = (t, s) => (Math.atan2(s.y - t.y, s.x - t.x) * 180) / Math.PI;
/** คู่เก้าอี้ เรียงจากเหมาะสุด: ตรงข้ามกันก่อน แล้วใกล้กระดานสุด */
function pairsOf(t) {
  const out = [], d = (s) => Math.hypot(s.x - t.x, s.y - t.y);
  for (let i = 0; i < t.seats.length; i++) for (let j = i + 1; j < t.seats.length; j++) {
    const a = t.seats[i], b = t.seats[j]; if (Math.hypot(a.x - b.x, a.y - b.y) < 35) continue;
    const face = apart(bearing(t, a), bearing(t, b)) >= 140; out.push({ pair: [i, j], face, d: d(a) + d(b) });
  }
  return out.sort((a, b) => b.face - a.face || a.d - b.d);
}
/** แนวจากเก้าอี้ตัวที่ 1 ไปตัวที่ 2 */
const lineYaw = (t) => { const a = seatOf(t, 0), b = seatOf(t, 1); return wrap((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI); };
/** กระดานหันตรงเก้าอี้ทั้งสองตัว ไม่ว่าตรงข้ามกันพอดีหรือเยื้องกัน */
function turnToPair(t) { t.yaw = lineYaw(t); }
/** มีใครนั่งหรือยืนทับเก้าอี้อยู่ไหม */
const seatTaken = (t, s, me) => online().some((p) => { if (p.id === me) return false; const at = posOf(p); return at && sameArea(t, at) && Math.hypot(at.x - s.x, at.y - s.y) < 60 && Math.abs(at.z - s.z) < 200; });
/** จุดยืนข้างเก้าอี้ (หน้าเก้าอี้เป็นโต๊ะ เดินเข้าไม่ได้) ฝั่งที่ใกล้ผู้เล่นกว่า */
function besideSeat(s, at) {
  if (s.floor) return { x: s.x, y: s.y, z: s.z, yaw: s.yaw };   // นั่งพื้น: ยืนตรงไหนนั่งตรงนั้น
  const a = rad(s.yaw + 90), pts = [1, -1].map((k) => ({ x: s.x + Math.cos(a) * 70 * k, y: s.y + Math.sin(a) * 70 * k, z: s.z, yaw: s.yaw }));
  return at && Math.hypot(at.x - pts[1].x, at.y - pts[1].y) < Math.hypot(at.x - pts[0].x, at.y - pts[0].y) ? pts[1] : pts[0];
}

// ---------------------------------------------------------------------
// ส่งสถานะให้เครื่องผู้เล่น
// ---------------------------------------------------------------------
const areaSent = new Map();               // player.id -> แผนที่ตอนส่งโต๊ะล่าสุด
const areaKey = (at) => (at ? `${at.areaId}|${at.world}` : "");
function pushTables(player) {
  const at = posOf(player); areaSent.set(player.id, areaKey(at));
  send(player, "pkchess:tables", { near: S.near, list: allTables().filter((t) => sameArea(t, at)).map((t) => ({ id: t.id, x: r1(t.x), y: r1(t.y), z: r1(topOf(t)), off: !!(live.get(t.id) || {}).edit })) });
}
const pushTablesAll = () => { for (const p of online()) pushTables(p); };
function watchAreas() { for (const p of online()) if (areaSent.get(p.id) !== areaKey(posOf(p))) pushTables(p); }

const colorSide = (rt, c) => (c === "w" ? rt.white : 1 - rt.white);
const sideColor = (rt, side) => (side === rt.white ? "w" : "b");
const playerOf = (s) => (s && s.pid !== null ? byId(s.pid) : null);
const away = (rt) => rt.sides.find((s) => s && s.phase !== "sit") || null;
const running = (rt) => rt.phase === "play" && !away(rt);
/** เวลาที่เหลือของแต่ละฝั่ง ณ ตอนนี้ */
function clocks(rt) {
  const c = rt.clock.slice();
  if (running(rt)) c[colorSide(rt, rt.g.turn)] -= Date.now() - rt.turnAt;
  return c.map((x) => Math.max(0, Math.round(x)));
}
/** หยุด/เดินนาฬิกาต่อ: เก็บเวลาที่ใช้ไปแล้วก่อนเปลี่ยนสถานะ */
function stampClock(rt) { if (rt.phase === "play") { rt.clock = clocks(rt); rt.turnAt = Date.now(); } }
function stateFor(t, rt, side) {
  const g = rt.g, c = clocks(rt), a = rt.phase === "play" ? away(rt) : null, mine = side !== null && rt.phase === "play" && !a && sideColor(rt, side) === g.turn;
  const seen = new Set();
  return {
    id: rt.id, gid: rt.gid, phase: rt.phase, side: side === null ? null : sideColor(rt, side), geo: { ...geo(t), yaw: whiteYaw(t, rt) },
    board: g.board.map((p) => p || ".").join(""), turn: g.turn, last: rt.last || null, taken: rt.took || false, ply: rt.ply, check: R.inCheck(g) ? R.kingAt(g.board, g.turn) : -1,
    legal: mine ? R.legal(g).map((m) => [m.from, m.to, m.promo ? 1 : 0]).filter((m) => { const k = m.join(); return !seen.has(k) && seen.add(k); }) : [],
    names: { w: nameAt(rt, "w"), b: nameAt(rt, "b") }, clock: { w: c[colorSide(rt, "w")], b: c[colorSide(rt, "b")] }, run: running(rt),
    floor: !!t.floor, bet: rt.bet, bot: !!rt.bot, coin: coin(), watchers: rt.watchers.size,
    away: a ? { me: side !== null && rt.sides[side] === a, name: a.name, left: Math.max(0, AWAY_MS - (Date.now() - a.awayAt)) } : null,
    offer: rt.offer === null || rt.phase !== "play" ? null : side === null ? null : rt.offer === side ? "me" : "them",
    over: rt.over ? overFor(rt, side) : null,
  };
}
const nameAt = (rt, c) => rt.names[colorSide(rt, c)];
function overFor(rt, side) {
  const o = rt.over, w = o.win;
  return { why: o.why, win: w === null ? null : sideColor(rt, w), you: side === null ? null : o.why === "drop" ? "void" : w === null ? "draw" : w === side ? "win" : "lose", gain: side === null ? 0 : o.gain[side], pot: o.pot, plies: rt.ply, ms: o.ms,
    rank: side === null || rt.bot ? 0 : ranking().findIndex(([k]) => k === o.keys[side]) + 1, bet: rt.bet, can: !!(rt.sides[0] && rt.sides[1]), asked: side !== null && rt.rematch.has(side), other: side !== null && rt.rematch.has(1 - side) };
}
function push(t, rt) {
  if (!rt.g) return;
  rt.sides.forEach((s, i) => { if (s && s.phase === "sit") send(playerOf(s), "pkchess:state", stateFor(t, rt, i)); });
  if (rt.watchers.size) { const d = stateFor(t, rt, null); for (const id of rt.watchers) send(byId(id), "pkchess:state", d); }
}

// ---------------------------------------------------------------------
// ที่นั่ง: เดินไปเอง › นั่ง
// ---------------------------------------------------------------------
/** ผู้เล่นคนนี้อยู่โต๊ะไหน ฝั่งไหน */
function seatedAt(key) {
  if (key) for (const rt of live.values()) { const side = rt.sides.findIndex((s) => s && s.key === key); if (side >= 0) return { rt, side, s: rt.sides[side], t: tableById(rt.id) }; }
  return null;
}
const mine = (player) => { const x = seatedAt(keyOf(player)); return x && x.t && x.s.pid === player.id ? x : null; };
function stopWalk(s) { if (!s) return; for (const h of s.timers) clearTimeout(h); s.timers = []; const p = s.phase === "walk" ? playerOf(s) : null; if (p) { try { p.stopMoving(OWNER); } catch { /* ไม่ได้เดินอยู่ */ } } }
function seat(rt, side, player) {
  stopWalk(rt.sides[side]);
  const s = { key: keyOf(player), pid: player.id, name: nameOf(player), phase: "walk", timers: [], tries: 0, blocked: 0, awayAt: Date.now() };
  rt.sides[side] = s; return s;
}
const stillWalking = (rt, side, s) => rt.sides[side] === s && s.phase === "walk";
function goSit(t, rt, side) {
  const s = rt.sides[side], p = playerOf(s); if (!p) return;
  const at = posOf(p), to = besideSeat(seatOf(t, side), at);
  send(p, "pkchess:go", { id: t.id });     // ปล่อยท่านั่งเดิมก่อน ไม่งั้นเดินไม่ออก
  if (!at || !sameArea(t, at) || Math.hypot(at.x - to.x, at.y - to.y) <= 80 || typeof p.moveTo !== "function") return arrive(t, rt, side, s);
  walk(t, rt, side, s);
}
function walk(t, rt, side, s) {
  if (!stillWalking(rt, side, s)) return;
  const p = playerOf(s), at = p && posOf(p); if (!p) return;
  const to = besideSeat(seatOf(t, side), at), d = at ? Math.hypot(at.x - to.x, at.y - to.y) : 1000;
  if (d <= 80) return arrive(t, rt, side, s);
  const ttl = Math.round(Math.min(20000, (d / 140) * 1000 + 4000)); let ok = false; s.tries++;
  try { ok = p.moveTo(to.x, to.y, to.z + FEET, { owner: OWNER, gait: "walk", acceptRadius: 50, lockInput: true, ttlMs: ttl }) !== false; } catch (e) { console.warn(`[${RES}] moveTo: ${e && e.message}`); }
  if (!stillWalking(rt, side, s)) return;
  if (!ok) return retry(t, rt, side, s, "nobody");
  for (const h of s.timers) clearTimeout(h);
  s.timers = [setTimeout(() => arrive(t, rt, side, s), ttl + 1500)];
}
function retry(t, rt, side, s, why) {
  if (s.tries >= WALK_TRIES || (why === "blocked" && ++s.blocked >= 2)) return arrive(t, rt, side, s);
  for (const h of s.timers) clearTimeout(h);
  s.timers = [setTimeout(() => walk(t, rt, side, s), 700)];
}
const sitData = (t, side, at, key) => { const s = seatOf(t, side); return { x: s.x, y: s.y, z: t.floor ? r2(s.z + S.floorZ) : s.z, yaw: sitYaw(t, s), pose: poseAt(t, s, key), exit: besideSeat(s, at), ...(t.floor ? { guard: guardOf(t) } : {}) }; };
/** ถึงเก้าอี้ (หรือเดินติดนานเกิน): สั่งนั่ง แล้วรอเครื่องผู้เล่นตอบว่านั่งได้ */
function arrive(t, rt, side, s) {
  if (!stillWalking(rt, side, s) || s.sent) return;
  const p = playerOf(s); if (!p) return;
  for (const h of s.timers) clearTimeout(h);
  try { p.stopMoving(OWNER); } catch { /* หยุดแล้ว */ }
  s.sent = true;
  send(p, "pkchess:sit", { id: t.id, ...sitData(t, side, posOf(p), s.key), wait: rt.phase === "open" });
  s.timers = [setTimeout(() => { if (stillWalking(rt, side, s)) { toast(p, "นั่งไม่ได้ตอนนี้ ลองใหม่อีกครั้ง"); noSeat(t, rt, side); } }, 8000)];
}
function noSeat(t, rt, side) { if (rt.phase === "play") { const s = rt.sides[side]; stopWalk(s); s.phase = "away"; s.sent = false; const p = playerOf(s); if (p) s.timers = [setTimeout(() => { if (rt.sides[side] === s && s.phase === "away" && playerOf(s)) { s.phase = "walk"; s.tries = 0; goSit(t, rt, side); } }, 5000)]; push(t, rt); } else leave(t, rt, side); }
Events.on("playerMoveEnded", (player, owner, reason) => {
  try {
    if (!player || owner !== OWNER) return;
    const x = mine(player); if (!x || x.s.phase !== "walk" || x.s.sent) return;
    if (reason === "disconnect") return;
    if (reason === "died") return noSeat(x.t, x.rt, x.side);
    if (reason === "arrived" || reason === "expired") return arrive(x.t, x.rt, x.side, x.s);
    retry(x.t, x.rt, x.side, x.s, String(reason));
  } catch (e) { console.warn(`[${RES}] playerMoveEnded: ${e && e.message}`); }
});
onClient("pkchess:sat", (player, d) => {
  const x = mine(player); if (!x || x.s.phase !== "walk" || !x.s.sent) return;
  const { t, rt, side, s } = x;
  if (d.ok === false) { toast(player, "นั่งไม่ได้ตอนนี้ ลองใหม่อีกครั้ง"); return noSeat(t, rt, side); }
  stampClock(rt);
  for (const h of s.timers) clearTimeout(h);
  Object.assign(s, { timers: [], phase: "sit", sent: false, farAt: 0 });
  if (rt.phase === "open") { if (rt.sides.every((q) => q && q.phase === "sit")) return begin(t, rt); return send(player, "pkchess:wait", { bet: rt.bet, mins: rt.mins, coin: coin() }); }
  push(t, rt); botTurn(t, rt);
});
/** เปลี่ยนท่านั่งพื้นระหว่างเล่น จำไว้กับตัวละคร */
onClient("pkchess:pose", (player) => {
  const x = mine(player); if (!x || !x.t.floor || x.s.phase !== "sit" || !x.s.key) return;
  const i = FLOOR_POSES.findIndex(([k]) => k === poseOfKey(x.s.key)), [id, name] = FLOOR_POSES[(i + 1) % FLOOR_POSES.length];
  poses[x.s.key] = id; save("poses"); send(player, "pkchess:repose", sitData(x.t, x.side, posOf(player), x.s.key)); toast(player, name, true);
});

// ---------------------------------------------------------------------
// เปิดโต๊ะ › รับคำท้า › เริ่ม › จบ
// ---------------------------------------------------------------------
const betWhy = (key) => (betBlocked(key) ? `วันนี้หลุดกลางเกมเดิมพันครบ ${DROP_MAX} ครั้งแล้ว เดิมพันได้อีกทีพรุ่งนี้` : !S.betOn ? "ตอนนี้ปิดเดิมพันอยู่" : "");
function near(player, t, cm) { return distTo(t, posOf(player)) <= cm; }
/** ตัวที่กดได้ตอนนี้ · คืน { key, t, rt } หรือส่งข้อความบอกแล้วคืน null */
function gate(player, id) {
  const t = tableById(id), key = keyOf(player); if (!t || !near(player, t, USE_CM)) return null;
  if (!key) { toast(player, "ตัวละครยังโหลดไม่เสร็จ รอสักครู่"); return null; }
  if (seatedAt(key)) return null;
  const rt = rtOf(t); if (rt.edit) { toast(player, "แอดมินกำลังจัดโต๊ะนี้อยู่"); return null; }
  return { key, t, rt };
}
/** ฝั่งที่คนแรกจะนั่ง: ใกล้ตัวสุดก่อน · เก้าอี้ว่างไม่ครบสองตัว = -1 */
function freeSide(player, t, bot) {
  // ชุดพกพา: เจ้าของนั่งที่ 1 เสมอ เพื่อนยืนรออยู่อีกฝั่งได้ แต่ถ้าบอทจะนั่งต้องว่าง
  if (t.floor) return bot && seatTaken(t, seatOf(t, 1), player.id) ? -1 : 0;
  const at = posOf(player); if ([0, 1].some((i) => seatTaken(t, seatOf(t, i), player.id))) return -1;
  const d = [0, 1].map((i) => Math.hypot(at.x - seatOf(t, i).x, at.y - seatOf(t, i).y));
  return d[1] < d[0] ? 1 : 0;
}
const sendSetup = (player, t, key) => send(player, "pkchess:setup", { id: t.id, kit: !!t.floor, money: moneyOf(player), coin: coin(), noBet: betWhy(key), betMax: S.betMax, mins: MINUTES, bots: S.botOn ? Object.entries(BOT.LEVELS).map(([k, l]) => [k, l.name]) : [] });
onClient("pkchess:look", (player, d) => {
  const x = gate(player, d.id); if (!x) return;
  const { key, t, rt } = x;
  if (rt.phase === "idle") {
    if (freeSide(player, t) < 0) return toast(player, "โต๊ะไม่ว่าง มีคนอยู่ที่เก้าอี้");
    return sendSetup(player, t, key);
  }
  if (rt.phase === "open") {
    const i = rt.sides.findIndex(Boolean), host = rt.sides[i];
    if (rt.sides[1 - i]) return toast(player, "โต๊ะนี้กำลังจะเริ่มเล่น รอสักครู่แล้วมองใหม่เพื่อดู", true);
    const st = statOf(host.key), money = moneyOf(player);
    return send(player, "pkchess:challenge", { id: t.id, name: host.name, w: st.w, l: st.l, d: st.d, drop: st.drop, bet: rt.bet, mins: rt.mins, money, coin: coin(), no: !rt.bet ? "" : betWhy(key) || (money < rt.bet ? "เงินไม่พอรับคำท้านี้" : "") });
  }
  rt.watchers.add(player.id); push(t, rt);
});
onClient("pkchess:open", (player, d) => {
  const q = kits.get(player.id); if (!q || q.id !== String(d.id)) return openTable(player, d);
  if (Date.now() - q.t > KIT_MS) { kits.delete(player.id); send(player, "pkchess:end", {}); return toast(player, "รอนานเกินไป กดใช้ชุดหมากรุกใหม่อีกครั้ง"); }
  const no = whyNot(player, posOf(player)) || (crowd(q.table) ? "มีคนกางตรงนี้ไปแล้ว ขยับออกไปอีกหน่อย" : ""); if (no) return toast(player, no);
  floors.set(q.id, q.table); openTable(player, d);
  if (!live.get(q.id) || live.get(q.id).phase === "idle") { packUp(q.table); return; }   // เปิดไม่ได้ (บอกเหตุผลไปแล้ว) แก้แล้วกดใหม่ได้
  kits.delete(player.id); pushTablesAll();
});
function openTable(player, d) {
  const x = gate(player, d.id); if (!x) return;
  const { key, t, rt } = x, mins = Number(d.mins), bot = d.bot ? String(d.bot) : null, bet = bot || d.bet === undefined || d.bet === null ? 0 : Number(d.bet);
  if (bot && (!S.botOn || !Object.hasOwn(BOT.LEVELS, bot))) return toast(player, "ตอนนี้เล่นกับบอทไม่ได้");
  if (rt.phase !== "idle") return toast(player, "มีคนเปิดโต๊ะนี้ไปก่อนแล้ว มองใหม่อีกครั้ง");
  if (!MINUTES.includes(mins) || !Number.isInteger(bet) || bet < 0) return toast(player, "ใส่จำนวนเงินเป็นตัวเลขเต็ม");
  if (bet) { const no = betWhy(key); if (no) return toast(player, no); if (bet > S.betMax) return toast(player, `วางได้ไม่เกิน ${S.betMax} ${coin()}`); if (moneyOf(player) < bet) return toast(player, `${coin()}ไม่พอ`); }
  const side = freeSide(player, t, bot); if (side < 0) return toast(player, t.floor ? "มีคนยืนอยู่ฝั่งตรงข้าม บอทนั่งไม่ได้" : "โต๊ะไม่ว่าง มีคนอยู่ที่เก้าอี้");
  endWatch(player.id);
  Object.assign(rt, { phase: "open", bet, bot, mins, over: null, white: Math.random() < 0.5 ? 0 : 1 });
  layTable(t, rt, R.create().board); seat(rt, side, player).host = true;
  if (bot) { const name = `บอท (${BOT.LEVELS[bot].name})`; rt.sides[1 - side] = { bot: true, key: "bot", pid: null, name, phase: "sit", timers: [], awayAt: 0 }; putBot(t, rt, 1 - side, name); }
  goSit(t, rt, side); refreshPage();
}
onClient("pkchess:accept", (player, d) => {
  const x = gate(player, d.id); if (!x) return;
  const { key, t, rt } = x, i = rt.sides.findIndex(Boolean);
  if (rt.phase !== "open" || rt.sides[1 - i]) return toast(player, "คำท้านี้ไม่ว่างแล้ว");
  if (Number(d.bet) !== rt.bet || Number(d.mins) !== rt.mins) return toast(player, "คำท้าเปลี่ยนไปแล้ว มองใหม่อีกครั้ง");
  if (rt.bet) { const no = betWhy(key); if (no) return toast(player, no); if (moneyOf(player) < rt.bet) return toast(player, `${coin()}ไม่พอ`); }
  if (seatTaken(t, seatOf(t, 1 - i), player.id)) return toast(player, t.floor ? "มีคนยืนอยู่ตรงที่นั่งอีกฝั่ง รอสักครู่" : "มีคนอยู่ที่เก้าอี้อีกตัว รอสักครู่");
  endWatch(player.id);
  seat(rt, 1 - i, player); goSit(t, rt, 1 - i);
  toast(playerOf(rt.sides[i]), `${nameOf(player)} รับคำท้าแล้ว`, true); refreshPage();
});
onClient("pkchess:decline", (player, d) => {
  const t = tableById(d.id), rt = t && live.get(t.id); if (!rt || rt.phase !== "open" || !near(player, t, USE_CM) || seatedAt(keyOf(player))) return;
  const host = rt.sides.find(Boolean); if (host) toast(playerOf(host), `${nameOf(player)} ไม่รับคำท้า`);
});

/** หักเงินสองฝั่งเข้ากองกลาง · คืน "" หรือข้อความปัญหา */
function takeBets(rt) {
  const ps = rt.sides.map(playerOf);
  if (!ps[0] || !ps[1]) return "คู่แข่งไม่อยู่แล้ว";
  for (const s of rt.sides) { const no = betWhy(s.key); if (no) return `${s.name}: ${no}`; }
  for (let i = 0; i < 2; i++) if (moneyOf(ps[i]) < rt.bet) return `${rt.sides[i].name} มีเงินไม่พอ`;
  const why = `หมากรุก: วางเดิมพันกับ `;
  let e = pay(ps[0], -rt.bet, why + rt.sides[1].name); if (e) return `${rt.sides[0].name}: ${e}`;
  e = pay(ps[1], -rt.bet, why + rt.sides[0].name);
  if (!e) { ledger.escrow[rt.gid] = { table: rt.id, bet: rt.bet, keys: rt.sides.map((s) => s.key), names: rt.sides.map((s) => s.name), t: Date.now() }; if (saveNow("ledger")) return ""; delete ledger.escrow[rt.gid]; pay(ps[1], rt.bet, "หมากรุก: คืนเงินเดิมพัน"); e = "เซิร์ฟเก็บเงินกองกลางไม่ได้"; }
  pay(ps[0], rt.bet, "หมากรุก: คืนเงินเดิมพัน");
  return e;
}
function begin(t, rt, swap) {
  rt.gid = newId();
  if (rt.bet) {
    const e = takeBets(rt);
    if (e) { for (const s of rt.sides) toast(playerOf(s), `เริ่มเกมไม่ได้: ${e}`); if (swap) { rt.rematch.clear(); return push(t, rt); } return closeTable(t, rt); }
  }
  rt.white = swap ? 1 - rt.white : Math.random() < 0.5 ? 0 : 1;
  Object.assign(rt, { phase: "play", g: R.create(), clock: [rt.mins * 60000, rt.mins * 60000], turnAt: Date.now(), startAt: Date.now(), offer: null, offered: [-1, -1], last: null, took: false, ply: 0, over: null, names: rt.sides.map((s) => s.name) });
  rt.rematch.clear();
  layTable(t, rt, rt.g.board); playAt(t, "start"); push(t, rt); refreshPage(); botTurn(t, rt);
}
/** จบเกม: win = ฝั่งที่ชนะ (0/1) หรือ null */
function finish(t, rt, win, why) {
  if (rt.phase !== "play") return;
  stampClock(rt);
  const keys = rt.sides.map((s) => s.key), pot = rt.bet * 2, gain = [0, 0], pair = keys.slice().sort().join("|"), D = day();
  rt.phase = "over"; rt.offer = null;
  if (why !== "drop" && !rt.bot) {
    const ranked = !D.rank[pair], f = (i) => (win === null ? "d" : win === i ? "w" : "l");
    D.rank[pair] = 1; save("daily");
    keys.forEach((k, i) => addStat(k, rt.names[i], f(i), ...(ranked ? ["r" + f(i)] : [])));
  }
  if (rt.bet) {
    delete ledger.escrow[rt.gid];
    if (win === null) keys.forEach((k, i) => { gain[i] = rt.bet; owe(k, rt.bet, "คืนเงินเดิมพัน"); });
    else { gain[win] = pot; owe(keys[win], pot, `ชนะเดิมพัน ${rt.names[1 - win]}`); }
    saveNow("ledger");
  }
  rt.over = { win, why, gain, pot, keys, ms: Date.now() - rt.startAt, at: Date.now() };
  logGame({ t: Date.now(), table: t.name, names: rt.names, bet: rt.bet, win: win === null ? "" : rt.names[win], why });
  for (const s of rt.sides) { const p = playerOf(s); if (p) payOwed(p); }
  if (win !== null) fellKing(t, rt, sideColor(rt, 1 - win));
  if (why !== "drop") later(rt, 700, () => playAt(t, "end"));
  // คนที่ไม่อยู่ตอนจบไม่ต้องรอ
  rt.sides.forEach((s, i) => { if (s && s.phase !== "sit") { stopWalk(s); rt.sides[i] = null; const p = playerOf(s); if (p) send(p, "pkchess:end", {}); } });
  push(t, rt); refreshPage();
  if (!rt.sides.some((s) => s && !s.bot)) closeTable(t, rt);
}
/** ลุก / ออก */
function leave(t, rt, side, why) {
  const s = rt.sides[side]; if (!s) return;
  if (rt.phase === "play") { finish(t, rt, 1 - side, why || "left"); if (!rt.sides[side]) return; }
  stopWalk(s); rt.sides[side] = null; rt.rematch.clear();
  send(playerOf(s), "pkchess:end", {});
  const rest = rt.sides[1 - side];
  if (!rest || rest.bot) return closeTable(t, rt);
  if (rt.phase === "open") {
    // คนเปิดโต๊ะลุก = ปิดโต๊ะ · คนรับคำท้าลุก = กลับไปรอคนใหม่
    if (rest.host) toast(playerOf(rest), `${s.name} ไม่ได้มานั่ง รอคนใหม่ต่อได้เลย`); else { toast(playerOf(rest), `${s.name} ลุกไปแล้ว`); return closeTable(t, rt); }
  } else push(t, rt);
  refreshPage();
}
function endWatch(pid) { for (const rt of live.values()) if (rt.watchers.delete(pid)) { send(byId(pid), "pkchess:end", {}); const t = tableById(rt.id); if (t) push(t, rt); } }
function closeTable(t, rt) {
  for (const s of rt.sides) if (s) { stopWalk(s); send(playerOf(s), "pkchess:end", {}); }
  for (const id of rt.watchers) send(byId(id), "pkchess:end", {});
  rt.watchers.clear(); rt.rematch.clear();
  Object.assign(rt, { phase: "idle", sides: [null, null], g: null, over: null, bet: 0, bot: null, offer: null });
  clearTable(rt); if (t.floor) { packUp(t); pushTablesAll(); } refreshPage();
}
/** ยกเลิกเกมกลางทาง (แอดมิน / ปิด resource): คืนเงิน ไม่นับผล */
function cancel(t, rt) { if (rt.phase === "play") finish(t, rt, null, "drop"); if (rt.phase !== "idle") closeTable(t, rt); }

// ---------------------------------------------------------------------
// ชุดหมากรุกพกพา: ใช้ไอเท็ม › เครื่องผู้เล่นเช็กพื้น › เลือกแบบเล่น › นั่งลงตรงที่ยืน
// ---------------------------------------------------------------------
const KIT_MS = 180000, kits = new Map(), kitScans = new Map();   // player.id -> { id, table, t } รอเลือกแบบเล่น · player.id -> { tok, test, t }
const snap = () => { try { return Exports.get("Portkey_Snap", "api") || null; } catch { return null; } };
/** ลบกระดานที่กางไว้ (ของบนพื้นต้องเก็บไปแล้ว) */
function packUp(t) { floors.delete(t.id); live.delete(t.id); }
const nearBoard = (at, cm) => allTables().some((t) => sameArea(t, at) && Math.abs(t.z - at.z) < 300 && Math.hypot(t.x - at.x, t.y - at.y) < cm);
function crowd(at) {
  if (nearBoard(at, APART_CM)) return "ใกล้กระดานหมากรุกอื่นเกินไป ขยับออกไปอีกหน่อย";
  try { const s = snap(); if (s && typeof s.near === "function" && s.near(at, APART_CM)) return "ใกล้วงไพ่เกินไป ขยับออกไปอีกหน่อย"; } catch { /* ไม่มีเกมไพ่ */ }
  return "";
}
/** กางตรงนี้ไม่ได้เพราะอะไร · "" = ได้ · เขตห้ามเล่นตั้งที่ Home › ไพ่ไฟตำนาน ใช้ร่วมกัน */
function whyNot(player, at) {
  const key = keyOf(player);
  if (!S.kitOn) return "ตอนนี้ปิดชุดหมากรุกพกพาอยู่";
  if (!key) return "ตัวละครยังโหลดไม่เสร็จ รอสักครู่";
  if (seatedAt(key)) return "คุณอยู่ที่กระดานหมากรุกแล้ว";
  if (!at) return "อ่านตำแหน่งไม่ได้ ลองใหม่อีกครั้ง";
  const s = snap();
  try { if (s && s.playing(player)) return "ลุกจากวงไพ่ก่อน"; } catch { /* ไม่มีเกมไพ่ */ }
  try { const z = s && typeof s.zone === "function" ? s.zone(at) : ""; if (z) return `ตรงนี้ห้ามเล่น (${z})`; } catch { /* ไม่มีเกมไพ่ */ }
  return crowd(at);
}
function useKit(player, test) {
  const no = whyNot(player, posOf(player)); if (no) return no;
  const q = kitScans.get(player.id); if (q && Date.now() - q.t < 1500) return "";
  endWatch(player.id);
  const tok = newId(); kitScans.set(player.id, { tok, test: !!test, t: Date.now() }); send(player, "pkchess:kit", { tok, far: S.seatF }); return "";
}
onClient("pkchess:kit", (player, d) => {
  const q = kitScans.get(player.id); if (!q || q.tok !== d.tok || Date.now() - q.t > 15000) return;
  kitScans.delete(player.id);
  const at = posOf(player), no = whyNot(player, at); if (no) return toast(player, no);
  if (d.no) return toast(player, d.no === "water" ? "กางในน้ำไม่ได้ ขึ้นมาบนพื้นก่อน" : d.no === "steep" ? "พื้นตรงนี้เอียงหรือไม่เรียบ ลองที่ราบกว่านี้" : d.no === "wall" ? "ข้างหน้าติดกำแพงหรือแคบไป หันไปทางโล่งแล้วลองใหม่" : "หาที่วางกระดานไม่ได้ ลองขยับไปที่อื่น");
  const bad = () => toast(player, "หาที่วางกระดานไม่ได้ ลองขยับไปที่อื่น"), feet = at.z - FEET;
  const seats = (Array.isArray(d.seats) ? d.seats : []).slice(0, 2).filter((s) => Array.isArray(s) && s.length >= 4 && s.slice(0, 4).every(fin)).map((s) => ({ x: r1(s[0]), y: r1(s[1]), z: r1(s[2]), yaw: wrap(s[3]), floor: true }));
  if (![d.x, d.y, d.z].every(fin) || Math.abs(d.z - feet) > 60 || seats.length < 2 || Math.hypot(seats[0].x - at.x, seats[0].y - at.y) > 80) return bad();
  if (seats.some((s) => { const far = Math.hypot(s.x - d.x, s.y - d.y); return far < 60 || far > LIMITS.seatF[2] + 5 || Math.abs(s.z - feet) > 60; }) || Math.hypot(seats[0].x - seats[1].x, seats[0].y - seats[1].y) < 140) return bad();
  const t = { id: `kit-${newId()}`, floor: true, name: `ชุดพกพาของ ${nameOf(player)}`, x: r2(d.x), y: r2(d.y), z: r2(d.z), yaw: 0, scale: 1, areaId: at.areaId, world: at.world, native: [], seats, pair: [0, 1] };
  turnToPair(t);
  if (q.test) return can(player) ? startTry(player, t) : undefined;
  kits.set(player.id, { id: t.id, table: t, t: Date.now() }); sendSetup(player, t, keyOf(player));
});
const KIT_MENU = {
  list: (p, id) => (id === KIT ? [{ key: "open", name: "กางหมากรุก" }] : []),
  run(p, id) { if (id !== KIT) return; try { const b = bag(); if (b && b.closeBag) b.closeBag(p); } catch { /* ไม่เป็นไร */ } const no = useKit(p); if (no) toast(p, no); },
};
let bagOk = false;
function registerWithBag() {
  const b = bag(); bagOk = false; if (!b || typeof b.registerItemMenu !== "function") return false;
  try {
    b.ensureItem(KIT, { label: "ชุดหมากรุกพกพา", icon: "♟️", image: `fw://resources/${RES}/ui/img/item-chess.webp`, desc: "กางเล่นหมากรุกตรงไหนก็ได้ เล่นกับเพื่อนหรือบอท ใช้แล้วไม่หาย", category: "other", maxStack: 1, weight: 2 });
    b.registerItemMenu(OWNER, KIT_MENU); bagOk = true;
  } catch (e) { console.warn(`[${RES}] register with bag: ${e && e.message}`); }
  return bagOk;
}
// ---- แอดมินลองกาง เพื่อปรับมุมกล้องและความสูง ----
const tries = new Map();                  // player.id -> { t, peek }
function startTry(p, t) {
  stopTry(p.id); stopEdit(p.id); floors.set(t.id, t); tries.set(p.id, { t, peek: true });
  const rt = rtOf(t); rt.edit = true; rt.white = 0; layTable(t, rt, R.create().board); showTry(p); pushTablesAll(); refreshPage();
}
/** ขยับที่นั่งทั้งสองฝั่งให้ห่างกลางกระดานตามที่ตั้ง */
function spread(t) { for (const s of t.seats) { const l = Math.hypot(s.x - t.x, s.y - t.y) || 1; s.x = r1(t.x + ((s.x - t.x) / l) * S.seatF); s.y = r1(t.y + ((s.y - t.y) / l) * S.seatF); } }
/** cam = ปรับแค่กล้อง ไม่ต้องวางตัวละครใหม่ */
function showTry(p, cam) { const q = tries.get(p.id); if (!q) return; if (!cam) { putBot(q.t, rtOf(q.t), 1, "บอท"); send(p, "pkchess:trysit", { on: true, ...sitData(q.t, 0, posOf(p), keyOf(p)) }); } send(p, "pkchess:peek", { on: q.peek, geo: geo(q.t) }); }
function stopTry(pid) {
  const q = tries.get(pid); if (!q) return;
  tries.delete(pid); const p = byId(pid), rt = live.get(q.t.id); send(p, "pkchess:peek", { on: false }); send(p, "pkchess:trysit", { on: false });
  if (rt) clearTable(rt); packUp(q.t); pushTablesAll();
}

// ---------------------------------------------------------------------
// ระหว่างเล่น
// ---------------------------------------------------------------------
function playing(player) { const x = mine(player); return x && x.rt.phase === "play" && x.s.phase === "sit" ? x : null; }
/** หมดเวลา: อีกฝั่งเหลือคิงตัวเดียว = เสมอ */
function flag(t, rt) {
  if (!running(rt)) return false;
  const side = colorSide(rt, rt.g.turn); if (clocks(rt)[side] > 0) return false;
  if (R.bareKing(rt.g.board, sideColor(rt, 1 - side))) finish(t, rt, null, "timebare"); else finish(t, rt, 1 - side, "time");
  return true;
}
onClient("pkchess:move", (player, d) => {
  const x = playing(player); if (!x) return;
  const { t, rt, side } = x;
  if (!running(rt) || sideColor(rt, side) !== rt.g.turn || flag(t, rt)) return push(t, rt);
  const left = clocks(rt), m = R.move(rt.g, Number(d.from), Number(d.to), d.promo ? String(d.promo) : null);
  if (!m) return push(t, rt);
  moved(t, rt, side, m, left);
});
/** เดินแล้ว (คนหรือบอท): ขยับหมากจริง ตรวจจบเกม แล้วส่งต่อให้อีกฝั่ง */
function moved(t, rt, side, m, left) {
  rt.clock = left; rt.turnAt = Date.now(); rt.ply++;
  if (rt.offer === 1 - side) rt.offer = null;
  rt.last = [m.from, m.to]; rt.took = m.taken >= 0;
  showMove(t, rt, m);
  const r = R.result(rt.g);
  if (r) finish(t, rt, r.win ? colorSide(rt, r.win) : null, r.why);
  else {
    push(t, rt);
    const { gid, ply } = rt; later(rt, 800, () => { if (rt.gid === gid && rt.ply === ply && rt.phase === "play") playFor(playerOf(rt.sides[1 - side]), S.snd.turn); });
    botTurn(t, rt);
  }
}
/** ถึงตาบอท: คิดแล้วรอให้ครบ 1-3 วินาทีก่อนเดิน · คนหลุดระหว่างคิด = รอเขากลับมาแล้วคิดใหม่ */
function botTurn(t, rt) {
  if (!rt.bot || !running(rt)) return;
  const side = rt.sides.findIndex((s) => s && s.bot), id = `${rt.gid}|${rt.ply}`;
  if (side < 0 || sideColor(rt, side) !== rt.g.turn || rt.thinking === id) return;
  rt.thinking = id;
  const from = Date.now(), wait = Math.min(1000 + Math.random() * 2000, clocks(rt)[side] / 30), same = () => rt.phase === "play" && rt.thinking === id && `${rt.gid}|${rt.ply}` === id;
  BOT.think(rt.g, rt.bot, () => !same(), (b) => later(rt, Math.max(0, wait - (Date.now() - from)), () => {
    if (!same()) return;
    rt.thinking = null;
    if (!running(rt) || flag(t, rt)) return;
    const left = clocks(rt), m = b && R.move(rt.g, b.from, b.to, b.promo || null);
    if (!m) return console.error(`[${RES}] bot has no move`);
    moved(t, rt, side, m, left);
  }));
}
onClient("pkchess:draw", (player) => {
  const x = playing(player); if (!x || x.rt.offer !== null) return;
  // ขอได้ครั้งเดียวต่อตาที่เดิน กันกดกวน
  if (x.rt.ply - x.rt.offered[x.side] < 2 && x.rt.offered[x.side] >= 0) return toast(player, "เพิ่งขอไป เดินต่อก่อนแล้วขอใหม่ได้");
  x.rt.offer = x.side; x.rt.offered[x.side] = x.rt.ply; push(x.t, x.rt);
  // บอทรับเสมอเฉพาะตอนไม่ได้เปรียบ และเล่นไปพอสมควรแล้ว
  if (x.rt.bot) { const { t, rt, side } = x, gid = rt.gid; later(rt, 1200, () => {
    if (rt.gid !== gid || rt.phase !== "play" || rt.offer !== side) return;
    if (rt.ply >= 20 && BOT.evalFor(rt.g, sideColor(rt, 1 - side)) <= 0) return finish(t, rt, null, "agree");
    rt.offer = null; toast(playerOf(rt.sides[side]), "บอทขอเล่นต่อ"); push(t, rt);
  }); }
});
onClient("pkchess:answer", (player, d) => {
  const x = playing(player); if (!x || x.rt.offer !== 1 - x.side) return;
  if (d.ok === true) return finish(x.t, x.rt, null, "agree");
  x.rt.offer = null; toast(playerOf(x.rt.sides[1 - x.side]), `${x.s.name} ขอเล่นต่อ`); push(x.t, x.rt);
});
onClient("pkchess:resign", (player, d) => { const x = playing(player); if (x && d.gid === x.rt.gid) finish(x.t, x.rt, 1 - x.side, "resign"); });
onClient("pkchess:rematch", (player) => {
  const x = mine(player); if (!x || x.rt.phase !== "over" || !x.rt.sides[1 - x.side] || x.rt.rematch.has(x.side)) return;
  x.rt.rematch.add(x.side); if (x.rt.bot) x.rt.rematch.add(1 - x.side);
  if (x.rt.rematch.size === 2) return begin(x.t, x.rt, true);
  push(x.t, x.rt);
});
/** ปุ่มลุก: ระหว่างเล่นต้องใช้ปุ่มยอมแพ้แทน */
onClient("pkchess:leave", (player) => { const x = mine(player); if (x) { if (x.rt.phase !== "play") leave(x.t, x.rt, x.side); } else endWatch(player.id); });
onClient("pkchess:top", (player) => send(player, "pkchess:top", topData(player)));

/** ทุกครึ่งวินาที: หมดเวลา หลุดเกินเวลา เดินออกจากโต๊ะ และปิดโต๊ะที่จบแล้ว */
function tick() {
  const now = Date.now();
  for (const [id, q] of kits) if (now - q.t > KIT_MS) kits.delete(id);
  for (const [id, q] of [...tries]) { const p = byId(id); if (!p || distTo(q.t, posOf(p)) > LEAVE_CM) { stopTry(id); refreshPage(); } }
  for (const rt of [...live.values()]) {
    const t = tableById(rt.id); if (!t) continue;
    for (const id of [...rt.watchers]) { const p = byId(id); if (!p || distTo(t, posOf(p)) > WATCH_CM) { rt.watchers.delete(id); send(p, "pkchess:end", {}); } }
    if (rt.phase === "play") {
      if (flag(t, rt)) continue;
      const out = rt.sides.filter((s) => s.phase !== "sit" && now - s.awayAt >= AWAY_MS);
      if (out.length) {
        for (const s of rt.sides) if (s.phase !== "sit") { const i = rt.sides.indexOf(s); if (rt.bot) continue; addStat(s.key, rt.names[i], "drop"); if (rt.bet) { const D = day(); D.drops[s.key] = (D.drops[s.key] || 0) + 1; save("daily"); } }
        finish(t, rt, null, "drop"); continue;
      }
    }
    if (rt.phase === "over" && now - rt.over.at >= OVER_MS) { closeTable(t, rt); continue; }
    // นั่งอยู่แต่ตัวไปอยู่ไกลโต๊ะ (วาร์ป) เกิน 4 วินาที = ลุกเอง
    for (let i = 0; i < 2; i++) {
      const s = rt.sides[i], p = s && s.phase === "sit" ? playerOf(s) : null; if (!p) continue;
      if (distTo({ ...t, z: seatOf(t, i).z + FEET }, posOf(p)) <= LEAVE_CM) s.farAt = 0;
      else if (!s.farAt) s.farAt = now;
      else if (now - s.farAt > 4000) { leave(t, rt, i); break; }
    }
  }
}

// ---- หลุด / กลับมา ----
function gone(player, key) {
  endWatch(player.id);
  const x = seatedAt(key); if (!x || x.s.pid !== player.id || !x.t) return;
  const { t, rt, side, s } = x;
  if (rt.phase !== "play") { s.pid = null; return leave(t, rt, side); }
  stampClock(rt); stopWalk(s);
  if (s.phase === "sit") s.awayAt = Date.now();     // กลับมาแล้วยังไม่ได้นั่ง หลุดซ้ำ = นับเวลาต่อจากเดิม
  Object.assign(s, { phase: "away", pid: null, sent: false }); rt.offer = null; push(t, rt);
}
function comeBack(player) {
  const x = seatedAt(keyOf(player)); if (!x || !x.t || x.rt.phase !== "play" || x.s.phase !== "away" || x.s.pid !== null) return;
  const { t, rt, side, s } = x, at = posOf(player);
  Object.assign(s, { pid: player.id, phase: "walk", tries: 0, blocked: 0, sent: false });
  toast(player, "กลับเข้าเกมหมากรุกที่ค้างไว้", true);
  if (at && at.areaId === t.areaId && (Math.hypot(at.x - t.x, at.y - t.y) > 1500 || Math.abs(at.z - t.z) > FLOOR_CM)) { const to = besideSeat(seatOf(t, side), at); try { player.teleport(to.x, to.y, to.z + FEET, { yaw: to.yaw }); } catch { /* นั่งเลย */ } s.timers = [setTimeout(() => arrive(t, rt, side, s), 2500)]; return; }
  goSit(t, rt, side);
}
onClient("pkchess:hello", (player) => { pushTables(player); payLate(player); comeBack(player); });

// ---------------------------------------------------------------------
// เมนู Home (sixski-admin)
// ---------------------------------------------------------------------
const err = (error) => ({ error });
const scans = new Map(), editing = new Map(), peeks = new Set();   // player.id -> ...
const busy = (rt) => rt && rt.phase !== "idle";
function relay(t) { const rt = rtOf(t); if (rt.edit) { rt.white = 0; rt.setup = R.create().board; if (rt.all.size) moveAll(t, rt); else layTable(t, rt, rt.setup); if (rt.body) putBot(t, rt, rt.body.side, "บอท"); for (const id of peeks) if (editing.get(id) === t.id) send(byId(id), "pkchess:peek", { on: true, geo: geo(t) }); } }
function changed(t) { save("config"); relay(t); pushTablesAll(); }
function stopEdit(pid) {
  const id = editing.get(pid); if (!id) return;
  editing.delete(pid); undos.delete(pid); cams.delete(pid); send(byId(pid), "pkchess:edit", { on: false }); if (peeks.delete(pid)) send(byId(pid), "pkchess:peek", { on: false });
  send(byId(pid), "pkchess:trysit", { on: false });
  const t = tableById(id), rt = t && live.get(id); if (!rt || [...editing.values()].includes(id)) return;
  rt.edit = false; clearTable(rt); pushTablesAll();
}
function startEdit(p, t) { stopEdit(p.id); editing.set(p.id, t.id); undos.set(p.id, { list: [], first: { t: tableNow(t), s: tuneNow() } }); send(p, "pkchess:edit", { on: true }); rtOf(t).edit = true; relay(t); pushTablesAll(); }
// ย้อนกลับ: จำค่าก่อนกดแต่ละครั้ง (หายเมื่อกดบันทึก)
const undos = new Map(), cams = new Map(), MAX_UNDO = 30;   // player.id -> { list, first } · player.id -> ทิศกล้อง
const TUNES = ["cell", "cellY", "top", "pieceScale", "boardTurn", "pieceTurn", "camDist", "camPitch", "boardX", "boardY", "botZ"];
const tableNow = (t) => JSON.stringify({ x: t.x, y: t.y, z: t.z, yaw: t.yaw, scale: t.scale || 1, pair: t.pair, seats: t.seats });
const tuneNow = () => JSON.stringify(Object.fromEntries(TUNES.map((k) => [k, S[k]])));
/** ทำแล้วจำค่าเดิมไว้ เฉพาะส่วนที่เปลี่ยนจริง */
function remember(p, t, fn) {
  const before = { t: tableNow(t), s: tuneNow() }, r = fn(), u = undos.get(p.id), step = {};
  if (before.t !== tableNow(t)) step.t = before.t; if (before.s !== tuneNow()) step.s = before.s;
  if (u && (step.t || step.s)) { u.list.push(step); if (u.list.length > MAX_UNDO) u.list.shift(); }
  return r;
}
function restore(p, t, step) {
  if (step.t) Object.assign(t, JSON.parse(step.t));
  if (step.s) Object.assign(S, JSON.parse(step.s));
  save("config"); for (const x of step.s ? cfg.tables : [t]) relay(x); pushTablesAll(); tryPush(p, t);
}
/** ทิศที่ปุ่มเลื่อนใช้: ตามกล้องของแอดมิน ถ้ายังไม่รู้ใช้ทิศของสิ่งที่เลื่อน */
const pushYaw = (p, own) => cams.get(p.id) ?? own;
onClient("pkchess:cam", (player, d) => { if (editing.has(player.id) && fin(d.yaw)) cams.set(player.id, wrap(d.yaw)); });
/** โต๊ะที่กำลังจัดอยู่ */
const edited = (p) => tableById(editing.get(p.id));

onClient("pkchess:scan", (player, d) => {
  const q = scans.get(player.id); if (!can(player) || !q || q.tok !== d.tok || Date.now() - q.t > 15000) return;
  scans.delete(player.id);
  const at = posOf(player), f = plain(d.found) ? d.found : null, no = (m) => { toast(player, m); };
  if (!at) return no("อ่านตำแหน่งไม่ได้ ลองใหม่อีกครั้ง");
  if (!f || ![f.x, f.y, f.z].every(fin) || Math.hypot(f.x - at.x, f.y - at.y) > 500 || Math.abs(f.z - at.z) > 250) return no("หาโต๊ะไม่เจอ ยืนชิดโต๊ะ หันหน้าเข้าโต๊ะ แล้วกดเพิ่มใหม่");
  if (cfg.tables.length >= MAX_TABLES) return no(`เปิดได้ไม่เกิน ${MAX_TABLES} โต๊ะ`);
  if (cfg.tables.some((t) => sameArea(t, at) && Math.abs(t.z - f.z) < 100 && Math.hypot(t.x - f.x, t.y - f.y) < 50)) return no("โต๊ะนี้เพิ่มไว้แล้ว");
  const t = { id: newId(), name: `โต๊ะ ${cfg.tables.reduce((m, x) => Math.max(m, Number((/^โต๊ะ (\d+)$/.exec(x.name) || [])[1]) || 0), 0) + 1}`, x: r2(f.x), y: r2(f.y), z: r2(f.z), yaw: 0, scale: 1, areaId: at.areaId, world: at.world, native: [], seats: [], pair: [0, 1] };
  t.native = (Array.isArray(f.native) ? f.native : []).filter((k) => typeof k === "string" && k && k.length < 400).slice(0, 80);
  const floor = at.z - FEET, chairs = (Array.isArray(d.seats) ? d.seats : []).slice(0, 40).filter((s) => Array.isArray(s) && s.length >= 4 && s.slice(0, 4).every(fin)).map(([x, y, z, yaw]) => ({ x: r1(x), y: r1(y), z: r1(z), yaw: wrap(yaw) }));
  // เก้าอี้ที่แอดมินวางเป็นพร็อพ ไม่รู้ว่าหันทางไหน: ให้หันหาโต๊ะ
  for (const o of objectsNear({ ...t, z: floor }, 200, /chair|stool|bench|armchair/i)) chairs.push({ x: r1(o.x), y: r1(o.y), z: r1(floor), yaw: wrap(bearing(t, o) + 180) });
  for (const s of chairs.map((c) => ({ c, d: Math.hypot(c.x - t.x, c.y - t.y) })).filter((x) => x.d >= 25 && x.d <= 200 && Math.abs(x.c.z - floor) < 80).sort((a, b) => a.d - b.d)) if (t.seats.length < 10 && !t.seats.some((q2) => Math.hypot(q2.x - s.c.x, q2.y - s.c.y) < 35)) t.seats.push(s.c);
  const best = pairsOf(t)[0]; if (!best) return no(`เจอเก้าอี้ ${t.seats.length} ตัว ต้องมีอย่างน้อย 2 ตัว วางเก้าอี้เพิ่มจากหน้าพร็อพก่อน`);
  t.pair = best.pair; turnToPair(t);
  // กระดานของเกมบอกขนาดได้: ใช้ตั้งความสูงให้ครั้งแรก (แอดมินปรับเองแล้วไม่ทับ)
  if (!S.tuned && fin(f.side) && fin(f.high) && f.side > 15 && f.side < 200 && f.high >= 0 && f.high < 30) S.top = r2(f.high);
  cfg.tables.push(t); startEdit(player, t); save("config"); adminLog(player, { add: t.name });
  toast(player, `เพิ่ม${t.name}แล้ว ${t.native.length ? "เจอกระดานเดิม" : "โต๊ะเปล่า"} เก้าอี้ ${t.seats.length} ตัว ปรับให้ตรงแล้วกดบันทึก`, true); refreshPage();
});
const DIRS = { l: [0, -1, 0], r: [0, 1, 0], u: [0, 0, 1], d: [0, 0, -1], f: [1, 0, 0], b: [-1, 0, 0] };
/** เลื่อนตามทิศ yaw (หน้า = ออกห่างจากกล้อง) */
function shift(o, yaw, dir, cm) { const v = Object.hasOwn(DIRS, dir) ? DIRS[dir] : null; if (!v) return false; const a = rad(yaw), n = clamp(Number(cm) || 1, 0.1, 50); o.x = r2(o.x + (Math.cos(a) * v[0] - Math.sin(a) * v[1]) * n); o.y = r2(o.y + (Math.sin(a) * v[0] + Math.cos(a) * v[1]) * n); o.z = r2(o.z + v[2] * n); return true; }
const trying = new Map();                 // player.id -> ฝั่งที่แอดมินลองนั่ง
const tryPush = (p, t) => { if (trying.has(p.id)) send(p, "pkchess:trysit", { on: true, ...sitData(t, trying.get(p.id), posOf(p)) }); };
const ACT = {
  add(p) {
    const at = posOf(p); if (!at) return err("อ่านตำแหน่งไม่ได้ ลองใหม่อีกครั้ง");
    if (seatedAt(keyOf(p))) return err("ลุกจากโต๊ะหมากรุกก่อน");
    const tok = newId(), floor = { ...at, z: at.z - FEET };
    scans.set(p.id, { tok, t: Date.now() });
    send(p, "pkchess:scan", { tok, props: objectsNear(floor, 300, /table|desk|chess/i).filter((o) => !/cloth|chair|lamp|tablet/i.test(o.name)).slice(0, 20).map((o) => ({ x: o.x, y: o.y, z: o.z, chess: /chess/i.test(o.name) })) });
    return "กำลังหาโต๊ะและเก้าอี้รอบตัว";
  },
  edit(p, d) { const t = tableById(d.id); if (!t || t.floor) return err("ไม่พบโต๊ะนี้"); if (busy(live.get(t.id))) return err("มีคนเล่นอยู่ รอให้จบหรือกดหยุดเกมก่อน"); startEdit(p, t); return null; },
  done(p) { trying.delete(p.id); stopEdit(p.id); saveNow("config"); return "บันทึกแล้ว"; },
  nudge(p, d) { const t = edited(p); if (!t || !remember(p, t, () => shift(t, pushYaw(p, t.yaw), d.dir, d.cm))) return null; changed(t); return null; },
  turn(p, d) { const t = edited(p); if (!t) return null; remember(p, t, () => { t.yaw = wrap(t.yaw + clamp(Number(d.deg) || 0, -180, 180)); }); changed(t); return null; },
  align(p) { const t = edited(p); if (!t) return null; remember(p, t, () => turnToPair(t)); changed(t); return "หันกระดานตรงเก้าอี้แล้ว"; },
  undo(p) { const t = edited(p), u = undos.get(p.id); if (!t || !u) return null; const step = u.list.pop(); if (!step) return err("ไม่มีอะไรให้ย้อนแล้ว"); restore(p, t, step); return null; },
  reset(p) {
    const t = edited(p), u = undos.get(p.id); if (!t || !u) return null;
    remember(p, t, () => restore(p, t, u.first)); return "กลับไปเหมือนตอนเริ่มแล้ว กดย้อน 1 ขั้นได้ถ้าเปลี่ยนใจ";
  },
  scale(p, d) { const t = edited(p); if (!t) return null; remember(p, t, () => { t.scale = clamp(r2((t.scale || 1) + (Number(d.by) || 0)), 0.2, 5); }); changed(t); return null; },
  pair(p) {
    const t = edited(p); if (!t) return null;
    const list = pairsOf(t), i = list.findIndex((x) => x.pair.join() === t.pair.join()), next = list[(i + 1) % list.length];
    if (list.length < 2) return err("โต๊ะนี้มีเก้าอี้คู่เดียว");
    remember(p, t, () => { t.pair = next.pair.slice(); turnToPair(t); }); changed(t); tryPush(p, t);
    return `ใช้เก้าอี้คู่ที่ ${((i + 1) % list.length) + 1} จาก ${list.length} (${next.face ? "ตรงข้ามกัน" : "ไม่ได้ตรงข้ามกัน"})`;
  },
  trySit(p, d) { const t = edited(p); if (!t) return null; { const side = Number(d.side) === 1 ? 1 : 0, rt = rtOf(t); trying.set(p.id, side); if (rt.body && rt.body.side === side) putBot(t, rt, 1 - side, "บอท"); } tryPush(p, t); return null; },
  tryStop(p) { trying.delete(p.id); send(p, "pkchess:trysit", { on: false }); return null; },
  seat(p, d) {
    const t = edited(p), side = trying.get(p.id); if (!t || side === undefined) return err("กดลองนั่งก่อน");
    const s = seatOf(t, side);
    if (!remember(p, t, () => { if (!d.deg) return shift(s, pushYaw(p, s.yaw), d.dir, d.cm); s.yaw = wrap(s.yaw + clamp(Number(d.deg) || 0, -180, 180)); return true; })) return null;
    save("config"); relay(t); tryPush(p, t); return null;
  },
  peek(p) { const t = edited(p); if (!t) return null; const on = !peeks.has(p.id); if (on) peeks.add(p.id); else peeks.delete(p.id); send(p, "pkchess:peek", { on, geo: geo(t) }); return null; },
  /** ลองวางบอทที่เก้าอี้อีกตัว (ตัวที่แอดมินไม่ได้นั่ง) */
  tryBot(p) {
    const t = edited(p); if (!t) return null;
    const rt = rtOf(t); if (rt.body) { dropBot(rt); return null; }
    return putBot(t, rt, trying.get(p.id) === 1 ? 0 : 1, "บอท") ? null : err("วางตัวละครบอทไม่ได้ ลองเลือกตัวอื่นในแท็บตั้งค่า");
  },
  /** ท่านั่งของเก้าอี้ตัวที่ลองนั่งอยู่ · ว่าง = ใช้ท่าปกติ */
  pose(p, d) {
    const t = edited(p), side = trying.get(p.id); if (!t || side === undefined) return err("กดลองนั่งก่อน");
    if (d.v && !isPose(d.v)) return err("ไม่มีท่านี้");
    remember(p, t, () => { const s = seatOf(t, side); if (d.v) s.pose = d.v; else delete s.pose; });
    save("config"); relay(t); tryPush(p, t); return null;
  },
  /** เลื่อนเฉพาะลายกระดาน หมากและเส้นอยู่ที่เดิม (ใช้กับทุกโต๊ะ) */
  board(p, d) {
    const t0 = edited(p), v = "lrfb".includes(d.dir) && Object.hasOwn(DIRS, d.dir) ? DIRS[d.dir] : null; if (!t0 || !v) return null;
    const a = rad(pushYaw(p, t0.yaw) - t0.yaw - S.boardTurn), n = clamp(Number(d.cm) || 0.1, 0.05, 5) / (t0.scale || 1), [, lo, hi] = LIMITS.boardX;
    remember(p, t0, () => { S.boardY = clamp(r2(S.boardY + (Math.cos(a) * v[0] - Math.sin(a) * v[1]) * n), lo, hi); S.boardX = clamp(r2(S.boardX + (Math.sin(a) * v[0] + Math.cos(a) * v[1]) * n), lo, hi); });
    save("config"); for (const t of cfg.tables) relay(t); return null;
  },
  listen(p, d) { const s = soundOf(d.v); if (!s) return err("ไม่มีเสียงนี้"); return playFor(p, d.v) ? null : err("เล่นเสียงไม่ได้"); },
  sound(p, d) {
    const m = MOMENTS.find(([k]) => k === d.k), s = soundOf(d.v); if (!m || (d.v !== "" && !s)) return err("ไม่มีเสียงนี้");
    S.snd[d.k] = d.v; save("config"); adminLog(p, { sound: m[1], to: s ? s[1] : "ปิด" }); if (s) playFor(p, d.v);
    return s ? `${m[1]}: ${s[1]}` : `ปิดเสียง${m[1]}แล้ว`;
  },
  /** ค่ากลางของกระดานและหมาก ใช้กับทุกโต๊ะ */
  tune(p, d) {
    const t0 = edited(p); if (!t0 || !TUNES.includes(d.k)) return null;
    const [, lo, hi] = LIMITS[d.k], v = S[d.k] + (Number(d.by) || 0);
    remember(p, t0, () => { S[d.k] = /Turn$/.test(d.k) ? ((Math.round(v / 90) * 90) % 360 + 360) % 360 : clamp(r2(v), lo, hi); }); S.tuned = true;
    save("config"); for (const t of cfg.tables) relay(t); pushTablesAll(); return null;
  },
  set(p, d) {
    if (d.k === "betOn" || d.k === "botOn" || d.k === "kitOn") S[d.k] = !!d.v;
    else if (d.k === "floorPose" || d.k === "botPose") { if (!isFloorPose(d.v)) return err("ไม่มีท่านี้"); S[d.k] = d.v; showTry(p); }
    else if (d.k === "bot") { if (!BOT_BODIES.some(([k]) => k === d.v)) return err("ไม่มีตัวละครนี้"); S.bot = d.v; const t = edited(p); if (t) relay(t); }
    else if (d.k === "pose") { if (!isPose(d.v)) return err("ไม่มีท่านี้"); S.pose = d.v; const t = edited(p); if (t) tryPush(p, t); }
    else if (["betMax", "near"].includes(d.k)) { const v = Number(d.v), [, lo, hi] = LIMITS[d.k]; if (d.v === "" || !Number.isInteger(v) || v < lo || v > hi) return err(`ใส่ตัวเลข ${lo} ถึง ${hi}`); S[d.k] = v; }
    else return null;
    save("config"); adminLog(p, { set: d.k, to: S[d.k] }); if (d.k === "near") pushTablesAll(); return "บันทึกแล้ว";
  },
  /** ชุดพกพา: ค่ากล้องและความสูงตอนนั่งพื้น เห็นผลทันทีทั้งคนลองและคนที่กำลังเล่น */
  kitTune(p, d) {
    if (!["camDistF", "camPitchF", "floorZ", "botFloorZ", "turnF", "seatF"].includes(d.k)) return null;
    const [, lo, hi] = LIMITS[d.k]; S[d.k] = clamp(r2(S[d.k] + (Number(d.by) || 0)), lo, hi); save("config");
    if (d.k === "seatF") { const q = tries.get(p.id); if (q) spread(q.t); }
    showTry(p, d.k.startsWith("cam"));
    if (d.k.startsWith("cam")) for (const t of floors.values()) { const rt = live.get(t.id); if (rt) push(t, rt); }
    return null;
  },
  kitTry(p) { if (tries.has(p.id)) { stopTry(p.id); return null; } const no = useKit(p, true); return no ? err(no) : "กำลังกางตรงหน้าคุณ"; },
  kitPeek(p) { const q = tries.get(p.id); if (!q) return null; q.peek = !q.peek; send(p, "pkchess:peek", { on: q.peek, geo: geo(q.t) }); return null; },
  kitGive(p) { const b = bag(); if (!b || typeof b.give !== "function") return err("ระบบกระเป๋ายังไม่พร้อม"); try { const r = b.give(p, KIT, 1); return r === false || (r && r.ok === false) ? err((r && r.msg) || "ใส่กระเป๋าไม่ได้") : "ใส่กระเป๋าคุณแล้ว"; } catch (e) { return err(`ใส่กระเป๋าไม่ได้: ${e.message}`); } },
  rename(p, d) { const t = tableById(d.id), n = String(d.name || "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, 40); if (!t || t.floor || !n) return err("ใส่ชื่อโต๊ะก่อน"); t.name = n; save("config"); return "เปลี่ยนชื่อแล้ว"; },
  stop(p, d) { const t = tableById(d.id), rt = t && live.get(t.id); if (!busy(rt)) return err("โต๊ะนี้ไม่มีคนเล่น"); for (const s of rt.sides) toast(playerOf(s), "แอดมินหยุดเกมนี้ ถ้าเดิมพันไว้ได้เงินคืน"); adminLog(p, { stop: t.name, names: rt.sides.filter(Boolean).map((s) => s.name) }); cancel(t, rt); return "หยุดเกมแล้ว คืนเงินให้ทั้งคู่"; },
  del(p, d) {
    const t = tableById(d.id); if (!t || t.floor) return err("ไม่พบโต๊ะนี้");
    const rt = live.get(t.id); if (rt) cancel(t, rt);
    for (const [pid, id] of [...editing]) if (id === t.id) { trying.delete(pid); stopEdit(pid); }
    if (rt) clearTable(rt);
    live.delete(t.id); cfg.tables.splice(cfg.tables.indexOf(t), 1); saveNow("config"); pushTablesAll(); adminLog(p, { del: t.name });
    return `ลบ${t.name}แล้ว`;
  },
  goto(p, d) {
    const t = tableById(d.id), at = posOf(p); if (!t) return err("ไม่พบโต๊ะนี้");
    if (!sameArea(t, at)) return err("โต๊ะอยู่คนละแผนที่ ไปที่แผนที่นั้นก่อน");
    const to = besideSeat(seatOf(t, 0), at);
    try { p.teleport(to.x, to.y, to.z + FEET, { yaw: to.yaw, snapToGround: true }); } catch (e) { return err(`วาร์ปไม่ได้: ${e.message}`); }
    return `ไปที่${t.name}`;
  },
};
function adminState(p) {
  const at = posOf(p), t = edited(p), list = t ? pairsOf(t) : [];
  return {
    v: VERSION, coin: coin(), poses: POSES.map(([k, n]) => [k, n]), sounds: SOUNDS.map(([k, n, , m]) => [k, n, m]), moments: MOMENTS, bodies: BOT_BODIES.filter(([k]) => { try { return Character.isAllowed(k); } catch { return true; } }), set: { ...S },
    edit: t ? { id: t.id, name: t.name, scale: t.scale || 1, native: t.native.length, chairs: t.seats.length, pairs: list.length, pairAt: list.findIndex((x) => x.pair.join() === t.pair.join()) + 1, face: !!(list.find((x) => x.pair.join() === t.pair.join()) || {}).face, trying: trying.has(p.id) ? trying.get(p.id) : null, pose: trying.has(p.id) ? seatOf(t, trying.get(p.id)).pose || "" : "", peek: peeks.has(p.id), bot: !!(live.get(t.id) || {}).body, undo: (undos.get(p.id) || { list: [] }).list.length, moved: !!undos.get(p.id) && (undos.get(p.id).first.t !== tableNow(t) || undos.get(p.id).first.s !== tuneNow()) } : null,
    floorPoses: FLOOR_POSES.map(([k, n]) => [k, n]), kit: { bag: bagOk, trying: tries.has(p.id), peek: !!(tries.get(p.id) || {}).peek },
    tables: allTables().filter((x) => !(live.get(x.id) || {}).edit || !x.floor).map((x) => { const rt = live.get(x.id), m = distTo(x, at); return { id: x.id, name: x.name, floor: !!x.floor, native: x.native.length > 0, away: Number.isFinite(m) ? Math.round(m / 10) / 10 : null, phase: rt ? (rt.edit ? "edit" : rt.phase) : "idle", names: rt ? rt.sides.filter(Boolean).map((s) => s.name) : [], bet: rt ? rt.bet : 0 }; }),
    log: history.slice(-200).reverse(),
  };
}
let adminOk = false;
function registerWithAdmin() {
  const a = admin(); adminOk = false;
  if (!a) return false;
  try {
    a.registerPerms(RES, [[PERM, "หมากรุกพ่อมด: จัดโต๊ะ ตั้งเดิมพัน หยุดเกม ดูประวัติ"]], "หมากรุกพ่อมด");
    adminOk = !!a.registerPage({
      id: PAGE, name: "หมากรุกพ่อมด", resource: RES, script: `/${RES}/ui/admin-page.js?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`,
      show: (p) => can(p), state: adminState,
      act(p, type, d) {
        if (!Object.prototype.hasOwnProperty.call(ACT, type)) return null;
        if (!can(p)) return err("คุณไม่มีสิทธิ์ทำสิ่งนี้");
        const r = ACT[type](p, plain(d) ? d : {}); refreshPage(); return r;
      },
    });
  } catch (e) { console.warn(`[${RES}] register admin page failed: ${e && e.message}`); }
  return adminOk;
}

// ---------------------------------------------------------------------
// /chesscheck
// ---------------------------------------------------------------------
const yn = (v) => (v ? "✅" : "❌");
const PHASE = { idle: "ว่าง", open: "รอคู่แข่ง", play: "กำลังเล่น", over: "เพิ่งจบ" };
function checkLines(p, c) {
  const key = keyOf(p), at = posOf(p), n = allTables().map((t) => ({ t, d: distTo(t, at) })).filter((x) => Number.isFinite(x.d)).sort((a, b) => a.d - b.d)[0];
  const owed = (ledger.owed[key] || []).reduce((s, o) => s + o.n, 0), st = statOf(key);
  const out = [
    `${RES} v${VERSION} · เมนู Home ${yn(adminOk)} · กระเป๋าเงิน ${yn(bag())} · ตัวละคร ${key ? `เลข ${key.slice(1)} ✅` : "ยังโหลดไม่เสร็จ ❌"}`,
    `โต๊ะ ${cfg.tables.length} โต๊ะ · กำลังเล่น ${[...live.values()].filter((r) => r.phase === "play").length} · คุณชนะ ${st.w} แพ้ ${st.l} เสมอ ${st.d} หลุด ${st.drop}${owed ? ` · เงินค้างรับ ${owed} ${coin()}` : ""}`,
  ];
  { const no = seatedAt(key) ? "" : whyNot(p, at); out.push(`ชุดพกพา: อยู่ในคลังไอเท็ม ${yn(bagOk)} · กางอยู่ ${floors.size} · ${seatedAt(key) ? "คุณเล่นอยู่" : no ? `กางตรงนี้ไม่ได้ เพราะ${no}` : "กางตรงนี้ได้ ✅"}${c && c.kit ? ` · เช็กพื้นล่าสุด: ${String(c.kit).slice(0, 60)}` : ""}${c && c.feet ? ` · เท้า: ${String(c.feet).slice(0, 60)}` : ""}`); }
  if (!n) out.push(cfg.tables.length ? "ไม่มีโต๊ะในห้องหรือชั้นนี้" : "ยังไม่มีโต๊ะ (เมนู Home › หมากรุกพ่อมด)");
  else {
    const rt = live.get(n.t.id), taken = [0, 1].filter((i) => seatTaken(n.t, seatOf(n.t, i), null)).length;
    out.push(`ใกล้สุด: ${n.t.name} ห่าง ${(n.d / 100).toFixed(1)} ม. (ใช้ได้ใน ${S.near / 100} ม. ${yn(n.d <= S.near)}) · ${rt && rt.edit ? "แอดมินกำลังจัด" : PHASE[rt ? rt.phase : "idle"]} · เก้าอี้มีคน ${taken}/2`);
    if (rt && rt.all.size) { const all = [...rt.objs.values()]; out.push(`ของบนโต๊ะ: หมาก ${all.filter((o) => o.obj).length}/${all.length} ${yn(all.every((o) => o.obj))} · ซ่อนของเดิม ${rt.hid.length}/${n.t.native.length} ชิ้น`); }
  }
  { const rt = n && live.get(n.t.id); out.push(`เล่นกับบอท: ${S.botOn ? "เปิดอยู่" : "ปิดอยู่"} · ตัวละคร ${(BOT_BODIES.find(([k]) => k === S.bot) || ["", S.bot])[1]}${rt && rt.bot ? ` · โต๊ะนี้บอทนั่งอยู่ ${yn(rt.body)}` : ""}`); }
  if (c) out.push(`เครื่องคุณ: เห็นโต๊ะ ${Number(c.tables) || 0} · ใกล้ตัว ${Number(c.near) || 0} · จอเพชร ${yn(c.view)} · ปุ่ม Alt ${yn(c.alt)}${c.why ? ` · ตอนนี้กดไม่ได้เพราะ${String(c.why).slice(0, 80)}` : ""}`);
  if (c && plain(c.cam)) {
    const m = c.cam, k = (v) => Number(v) || 0;
    out.push(`กล้องมองกระดานครั้งล่าสุด: ${m.on ? "ขึ้นจอ ✅" : "ไม่ขึ้นจอ ❌"} · ดึงกล้องซ้ำ ${k(m.pulls)} ครั้ง${k(m.no) ? ` · เกมไม่ให้เปิดกล้อง ${k(m.no)} ครั้ง` : ""}${k(m.stolen) ? ` · โดนดึงออก ${k(m.stolen)} ครั้ง` : ""}${m.flat ? " · เคยใช้กระดานบนจอแทน" : ""} · สีบนกระดาน ${yn(m.shapes)}`);
  } else if (c) out.push("กล้องมองกระดาน: ยังไม่ได้เปิดตั้งแต่เข้าเกม");
  return out;
}
const checks = new Map();
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "chesscheck") return;
  // ถามเครื่องผู้เล่นก่อน ไม่ตอบใน 1.5 วินาที = เครื่องยังไม่โหลดไฟล์ใหม่
  send(player, "pkchess:check", {}); clearTimeout(checks.get(player.id));
  checks.set(player.id, setTimeout(() => { checks.delete(player.id); for (const l of checkLines(player)) say(player, l); say(player, "เครื่องคุณ ❌ ไม่ตอบ ออกเกมแล้วเข้าใหม่"); }, 1500));
});
onClient("pkchess:check", (player, d) => { if (!checks.has(player.id)) return; clearTimeout(checks.get(player.id)); checks.delete(player.id); for (const l of checkLines(player, d)) say(player, l); });

// ---------------------------------------------------------------------
// เข้า / ออก / เริ่ม / หยุด
// ---------------------------------------------------------------------
Events.on("hmp:character:loaded", (payload) => {
  const player = payload && (payload.player || (payload.session && payload.session.player));
  if (!player) return;
  const ch = payload.character || {}, old = charId.get(player.id), id = ch.id !== undefined && ch.id !== null ? String(ch.id) : "";
  if (old && old !== id) gone(player, `c${old}`);        // เปลี่ยนตัวละคร = ตัวเก่าหลุดจากโต๊ะ
  charId.delete(player.id); charName.delete(player.id);
  if (id) charId.set(player.id, id);
  const full = [ch.firstName || ch.firstname || ch.first_name, ch.middleName || ch.middlename || ch.middle_name, ch.lastName || ch.lastname || ch.last_name].filter(Boolean).join(" ") || ch.name || ch.fullName || ch.displayName || "";
  if (full) charName.set(player.id, String(full).trim().slice(0, 40));
  setTimeout(() => { if (!byId(player.id) || player.connected === false) return; pushTables(player); payLate(player); comeBack(player); }, 4000);
});
function left(player) {
  if (!player) return;
  gone(player, keyOf(player));
  // อ่านเลขตัวละครไม่ได้แล้ว (ออกไปก่อน): หาจากเลขผู้เล่น
  for (const rt of live.values()) for (const s of rt.sides) if (s && s.pid === player.id) gone(player, s.key);
  trying.delete(player.id); stopEdit(player.id); stopTry(player.id);
  clearTimeout(checks.get(player.id));
  for (const m of [scans, kits, kitScans, areaSent, charId, charName, checks]) m.delete(player.id);
  for (const k of [...rateSeen.keys()]) if (k.startsWith(`${player.id}|`)) rateSeen.delete(k);
}
Events.on("playerDisconnect", left);
Events.on("playerDisconnected", left);
let started = false, timers = [];
const guard = (fn) => () => { try { fn(); } catch (e) { console.error(`[${RES}] loop: ${e && e.stack}`); } };
function startUp() {
  if (started) return;
  started = true;
  const back = refundOrphans(); registerWithAdmin(); registerWithBag(); payAllOwed(); pushTablesAll();
  console.log(`[${RES}] v${VERSION} ready: ${cfg.tables.length} tables, ${back} bets refunded, admin ${adminOk ? "ok" : "waiting"} (data: ${DATA_DIR})`);
  let n = 0;
  const link = setInterval(() => { if (!adminOk) registerWithAdmin(); if (!bagOk) registerWithBag(); if ((adminOk && bagOk) || ++n >= 60) clearInterval(link); }, 2000);
  timers = [link, setInterval(guard(tick), 500), setInterval(guard(watchAreas), 2000), setInterval(guard(payAllOwed), 15000)];
}
Events.on("resourceStart", (name) => { if (name === RES) startUp(); else if (name === HOST && started) setTimeout(registerWithAdmin, 500); else if (name === "Portkey_Bag" && started) setTimeout(registerWithBag, 1000); });
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name === HOST) adminOk = false;
  if (name === "Portkey_Bag") bagOk = false;
  if (name !== RES) return;
  for (const h of timers) clearInterval(h);
  timers = [];
  for (const rt of [...live.values()]) { const t = tableById(rt.id); try { if (t) cancel(t, rt); clearTable(rt); } catch (e) { console.error(`[${RES}] stop: ${e && e.message}`); } }
  for (const id of [...editing.keys()]) stopEdit(id);
  for (const id of [...tries.keys()]) stopTry(id);
  kits.clear(); kitScans.clear();
  try { const b = bag(); if (b && b.unregisterItemMenu) b.unregisterItemMenu(OWNER); } catch { /* ไม่เป็นไร */ }
  flushAll(); started = false;
  try { const a = admin(); if (a) a.unregisterPage(PAGE); } catch { /* ไม่เป็นไร */ }
});

/** ให้ resource อื่นถามได้ว่าคนนี้กำลังอยู่ที่โต๊ะหมากรุกไหม */
const api = { version: VERSION, near: (at, cm) => !!at && nearBoard(at, cm), playing: (player) => !!mine(player), stats: (player) => statOf(keyOf(player)), top: () => ranking().slice(0, 10).map(([, s]) => ({ ...s })) };
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] register api failed: ${e && e.message}`); }

if (typeof module === "object" && module && module.exports) module.exports = { VERSION, cfg, S, ledger, stats, daily, history, live, floors, ACT, adminState, checkLines, squareAt, pairsOf, turnToPair, tick, flushAll, tableById, topData, seatOf, whiteYaw, posePath, R };
