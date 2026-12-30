// =====================================================================
// Portkey_Snap (ฝั่งเซิร์ฟ)  v1.3.0: ไพ่ไฟตำนาน (เกมตบไพ่ของเซิร์ฟเราเอง)
// - สำรับไพ่เป็นไอเท็มในกระเป๋า 2 แบบ ใช้แล้วไม่หาย · กางเล่นได้ทุกที่: เจ้าของนั่งลงตรงที่ยืน คนอื่นนั่งล้อมวงบนพื้น
// - คนอื่นกด Alt ที่กองไพ่เพื่อร่วมวง · 2-6 คน · เล่นเฉยๆ (ไม่มีเงิน) เดิมพัน หรือเล่นกับบอท
// - กติกาอยู่ที่ server/rules.js เวลา เงิน และผลตัดสินที่นี่ทั้งหมด · /snapcheck ตรวจ
// ข้อมูล: data/Portkey_Snap/ (config, ledger, stats, log .json) ผูกกับเลขตัวละคร
// =====================================================================
"use strict";
const fs = require("fs");
const path = require("path");

const RES = "Portkey_Snap";
const VERSION = "1.3.0";
const HOST = "sixski-admin";
const PAGE = "snap", PERM = "snap", OWNER = "pksnap";
const FEET = 95;                          // จุดกลางตัวละครสูงจากพื้น (ซม.)
const USE_CM = 350, LEAVE_CM = 400, FLOOR_CM = 200, APART_CM = 450, CHESS_CM = 330, HEAR_CM = 1000;
const MAX_SEATS = 6, WALK_TRIES = 4, MAX_LOG = 1000, IDLE_MS = 600000;
// จังหวะในเกม (มิลลิวินาที)
const T = { deal: 2600, gap: 1000, gapHit: 2200, auto: 4000, grace: 700, cap: 1600, capHit: 2400, won: 1900, burn: 3900, game: 360000, hard: 480000, human: 120, lagMax: 500, show: 150 };
const SIT = "/Game/Animation/Human/Stations/Sitting/";
const anim = (n) => `${SIT}${n}.${n}`;
const POSES = [["relax", "นั่งพื้น (ชาย)", "HUM_STN_SIT_RelaxOnFloor_Loop_ANM"], ["relaxf", "นั่งพื้น (หญิง)", "HUF_STN_SIT_RelaxOnFloor_Loop_ANM"]];
const isPose = (id) => POSES.some(([k]) => k === id);
const posePath = (id) => anim((POSES.find(([k]) => k === id) || POSES[0])[2]);
const FOOT_GAP = 8, PILE_CM = 13;          // เท้าต้องห่างกองไพ่อย่างน้อยเท่านี้ · กองไพ่กว้างจากกลาง (ซม.)
const DECK_ITEM = { snap_deck_black: "b", snap_deck_white: "w" };
const PILE_MODEL = "/Game/Environment/Hogsmeade/BLDG_Zonkos/Meshes/SM_HM_Card_Deck_Stack.SM_HM_Card_Deck_Stack";
// เสียงที่คนรอบวงได้ยิน (คนเล่นมีเสียงของหน้าจอเอง)
const SND = { flip: "Stations_Gobstones_Place_Stones_Play", burn: "TransfigObs_Gobstones_Break_Play" };
const BOT_BODIES = ["PercivalPippin", "GerboldOllivander", "T3TownspersonMale3", "T3TownspersonFemale4", "T3TownspersonMale7", "T3TownspersonFemale9"];
// บอท: ตบเร็วช้า [ต่ำสุด, สูงสุด] · เห็นรูปซ้ำกี่ส่วน · เผลอตบผิดกี่ส่วน
const BOTS = { easy: { name: "ง่าย", ms: [1300, 2100], see: 0.6, slip: 0.04 }, mid: { name: "กลาง", ms: [950, 1600], see: 0.85, slip: 0.015 }, hard: { name: "ยาก", ms: [650, 1100], see: 0.97, slip: 0.004 } };
const BOT_NAMES = ["เปลวเทียน", "ขี้เถ้า", "ประกายไฟ"];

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
const DATA_DIR = process.env.PKSNAP_DATA_DIR || path.join(path.resolve(RES_DIR, "..", ".."), "data", RES);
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

const LIMITS = { betMax: [500, 1, 1000000], near: [250, 100, USE_CM], floorZ: [0, -80, 80], botZ: [0, -80, 80], turn: [45, -90, 90], ring: [105, 90, 140] };   // turn = ตัวเฉียงกี่องศา · ring = ห่างกองไพ่กี่ ซม.
const cfg = store("config", { settings: {}, zones: [] });
if (!plain(cfg.settings)) cfg.settings = {};
const S = cfg.settings;
for (const [k, [d, lo, hi]] of Object.entries(LIMITS)) S[k] = fin(S[k]) ? clamp(S[k], lo, hi) : d;
for (const k of ["on", "betOn", "botOn", "sound"]) if (typeof S[k] !== "boolean") S[k] = true;
for (const k of ["floor", "botPose"]) if (!isPose(S[k])) S[k] = POSES[0][0];
delete S.chair; delete S.chairZ;            // นั่งพื้นอย่างเดียว
// เขตห้ามเล่น: { id, name, x, y, z, r, areaId, world }
cfg.zones = (Array.isArray(cfg.zones) ? cfg.zones : []).filter((z) => z && z.id && [z.x, z.y, z.z, z.r].every(fin));
const ledger = store("ledger", { escrow: {}, owed: {} });   // escrow = เงินในวงที่กำลังเล่น · owed = ต้องจ่ายแต่เจ้าตัวไม่อยู่
if (!plain(ledger.escrow)) ledger.escrow = {};
if (!plain(ledger.owed)) ledger.owed = {};
const stats = store("stats", {});         // "c<เลขตัวละคร>" -> { name, w, l, fast }
const poses = store("poses", {});         // "c<เลขตัวละคร>" -> ท่านั่งที่เลือกไว้
const history = store("log", []);

// ---------------------------------------------------------------------
// เชื่อมกับ resource อื่น
// ---------------------------------------------------------------------
function admin() { try { const a = Exports.get(HOST, "api"); return a && typeof a.registerPage === "function" ? a : null; } catch { return null; } }
function bag() { try { const b = Exports.get("Portkey_Bag", "api"); return b && typeof b.addMoney === "function" ? b : null; } catch { return null; } }
const can = (player) => { try { const a = admin(); return !!(a && a.can(player, `${RES}.${PERM}`)); } catch { return false; } };
const adminLog = (actor, detail) => { try { const a = admin(); if (a) a.log("snap", actor, null, detail); } catch { /* ไม่เป็นไร */ } };
const refreshPage = () => { try { const a = admin(); if (a) a.refreshPage(PAGE); } catch { /* ไม่เป็นไร */ } };
const online = () => { try { return [...(PlayerManager.getAll() || [])].filter(Boolean); } catch { return []; } };
const byId = (id) => online().find((p) => p.id === id) || null;
const byKey = (key) => (key ? online().find((p) => keyOf(p) === key) || null : null);
function send(player, event, payload) { if (!player) return; try { player.emit(event, JSON.stringify(payload || {})); } catch { /* ออกไปแล้ว */ } }
const toast = (player, msg, ok = false) => send(player, "pksnap:msg", { msg, ok });
function say(p, text) {
  try { Chat.sendToPlayer(p, text, { author: "ไพ่ไฟตำนาน", color: 0xd9b46aff }); }
  catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } }
}
const coin = () => { try { return String(bag().currency() || "ซิกเกิล"); } catch { return "ซิกเกิล"; } };
const moneyOf = (p) => { try { return Math.floor(Number(bag().money(p)) || 0); } catch { return 0; } };
/** เพิ่ม/หักเงิน · คืน "" หรือข้อความว่าทำไมไม่ได้ */
function pay(p, n, why) {
  const b = bag(); if (!b) return "ระบบกระเป๋าเงินยังไม่พร้อม";
  try { const r = b.addMoney(p, n, why); return r && r.ok === false ? String(r.msg || "เงินไม่พอ") : ""; } catch (e) { console.error(`[${RES}] money failed: ${e && e.message}`); return "ระบบกระเป๋าเงินมีปัญหา"; }
}


const RATES = { slap: [40, 10000], ack: [40, 10000], flip: [30, 10000], hello: [6, 10000] };
const rateSeen = new Map();
function onClient(name, fn) {
  const [max, ms] = RATES[name] || [15, 10000];
  Events.onClient(`pksnap:${name}`, (player, raw) => {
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
const distTo = (t, at) => (!sameArea(t, at) || Math.abs(at.z - t.z) > FLOOR_CM ? Infinity : Math.hypot(at.x - t.x, at.y - t.y));

// ---------------------------------------------------------------------
// เงินที่พักไว้ และสถิติ
// ---------------------------------------------------------------------
function owe(key, amount, why) { if (amount > 0) (ledger.owed[key] = ledger.owed[key] || []).push({ n: amount, why, t: Date.now() }); }
/** จ่ายเงินค้างให้คนที่ออนไลน์ · เอาออกจากบัญชีก่อนแล้วค่อยจ่าย จ่ายไม่ได้ค่อยใส่คืน (ไม่จ่ายซ้ำ) */
function payOwed(player) {
  const key = player && keyOf(player), list = key && ledger.owed[key];
  if (!list || !list.length || !bag()) return 0;
  delete ledger.owed[key];
  if (!saveNow("ledger")) { ledger.owed[key] = list; return 0; }
  const fail = []; let sum = 0;
  for (const o of list) { if (pay(player, o.n, `ไพ่ไฟตำนาน: ${o.why}`)) fail.push(o); else sum += o.n; }
  if (fail.length) { ledger.owed[key] = fail.concat(ledger.owed[key] || []); saveNow("ledger"); }
  return sum;
}
const payAllOwed = () => { if (Object.keys(ledger.owed).length) for (const p of online()) payLate(p); };
function payLate(p) { const n = payOwed(p); if (n) toast(p, `ได้รับเงินจากไพ่ไฟตำนาน ${n} ${coin()}`, true); }
/** เซิร์ฟปิดกลางเกม: คืนเงินทุกคน */
function refundOrphans() {
  let n = 0;
  for (const [gid, e] of Object.entries(ledger.escrow)) {
    for (const k of e.keys || []) owe(k, Number(e.bet) || 0, "คืนเงินเดิมพัน");
    delete ledger.escrow[gid]; n++;
    logGame({ t: Date.now(), names: e.names || [], bet: e.bet, win: "", why: "restart" });
  }
  if (n) saveNow("ledger");
  return n;
}
function logGame(h) { history.push(h); if (history.length > MAX_LOG) history.splice(0, history.length - MAX_LOG); save("log"); }
const statOf = (key) => ({ w: 0, l: 0, fast: 0, ...(plain(stats[key]) ? stats[key] : {}) });
const ranking = () => Object.entries(stats).filter(([, s]) => plain(s) && (s.w || s.l)).sort(([, a], [, b]) => (b.w || 0) - (a.w || 0) || (a.l || 0) - (b.l || 0) || (a.fast || 1e9) - (b.fast || 1e9));
function topData(player) {
  const key = keyOf(player), all = ranking(), row = ([k, s], i) => ({ n: i + 1, name: s.name, w: s.w || 0, l: s.l || 0, fast: s.fast || 0, me: k === key }), i = all.findIndex(([k]) => k === key);
  return { list: all.slice(0, 10).map(row), me: i >= 10 ? row(all[i], i) : null };
}

// ---------------------------------------------------------------------
// วงไพ่: ของบนโต๊ะ ที่นั่ง
// ---------------------------------------------------------------------
const circles = new Map();                // id -> วงไพ่ที่กางอยู่
const pending = new Map();                // player.id -> ที่ที่จะกางไพ่ รอเลือกแบบเล่น
const scans = new Map();                  // player.id -> { tok, deck, t }
const who = (c) => c.seats.map((s) => s.who).filter(Boolean);
const people = (c) => who(c).filter((w) => !w.bot);
const playerOf = (w) => (w && !w.bot && w.pid !== null ? byId(w.pid) : null);
const hostOf = (c) => people(c).find((w) => w.key === c.host) || null;
function seatedAt(key) { if (key) for (const c of circles.values()) { const s = c.seats.find((x) => x.who && x.who.key === key); if (s) return { c, s, w: s.who }; } return null; }
const mine = (player) => { const x = seatedAt(keyOf(player)); return x && x.w.pid === player.id ? x : null; };
function later(c, ms, fn) { const h = setTimeout(() => { c.timers.delete(h); if (circles.get(c.id) !== c) return; try { fn(); } catch (e) { console.error(`[${RES}] timer: ${e && e.stack}`); } }, ms); c.timers.add(h); return h; }

let objSeq = 0;
function place(c, model, x, y, z, yaw) {
  const key = `${RES}-${c.id}-${++objSeq}`; let obj = null;
  try { obj = WorldObject.create(key, model, { x: r2(x), y: r2(y), z: r2(z), yaw: wrap(yaw), scale: 1, collision: false, streamRange: 4000 }) || null; } catch (e) { console.warn(`[${RES}] object failed: ${e && e.message}`); }
  if (obj) { try { obj.setVirtualWorld(c.world || 0, c.areaId); } catch { /* โลกปกติ */ } }
  c.objs.push(key); if (obj) c.shown++; return key;
}
const unplace = (key) => { try { WorldObject.destroy(key); } catch { /* ไม่มีแล้ว */ } };
/** กองกลางบนพื้น วางครั้งเดียวอยู่จนเก็บวง */
function lay(c) { if (!c.objs.length) place(c, PILE_MODEL, c.x, c.y, c.z, c.seats[0].yaw); }
function heard(c, name) { if (!S.sound) return; try { Audio.playSoundAt(name, r2(c.x), r2(c.y), r2(c.z), { range: HEAR_CM, duration: 4, virtualWorld: c.world || 0, map: c.areaId }); } catch (e) { console.warn(`[${RES}] sound failed: ${e && e.message}`); } }

const botKey = (c, i) => `${RES}-bot-${c.id}-${i}`;
function putBot(c, i, label) {
  const s = c.seats[i];
  for (const id of new Set([BOT_BODIES[Math.floor(Math.random() * BOT_BODIES.length)], ...BOT_BODIES])) {
    try {
      if (typeof Character.isAllowed === "function" && !Character.isAllowed(id)) continue;
      const b = Character.create(botKey(c, i), id, { x: s.x, y: s.y, z: r2(s.z + FEET + S.botZ), yaw: wrap(s.yaw + S.turn), label }); if (!b) continue;
      try { b.setVirtualWorld(c.world || 0, c.areaId); } catch { /* โลกปกติ */ }
      try { b.playClip(posePath(S.botPose), { loop: true }); } catch (e) { console.warn(`[${RES}] bot pose: ${e && e.message}`); }
      return;
    } catch (e) { console.warn(`[${RES}] bot body ${id}: ${e && e.message}`); }
  }
}
const seatTaken = (c, s, me) => !!s.who || online().some((p) => { if (p.id === me) return false; const at = posOf(p); return at && sameArea(c, at) && Math.hypot(at.x - s.x, at.y - s.y) < 50 && Math.abs(at.z - s.z) < 200; });
/** ที่ว่างใกล้ตัวสุด · เต็ม = -1 */
function freeSeat(c, player) {
  const at = posOf(player); let best = -1, bd = Infinity;
  c.seats.forEach((s, i) => { const d = at ? Math.hypot(at.x - s.x, at.y - s.y) : 0; if (d < bd && !seatTaken(c, s, player.id)) { best = i; bd = d; } });
  return best;
}
/** จุดยืนก่อนนั่งและหลังลุก = จุดที่นั่งเลย (เช็กแล้วว่าพื้นราบ ไม่ติดกำแพง) */
const standAt = (s) => ({ x: s.x, y: s.y, z: s.z, yaw: s.yaw });

// ---------------------------------------------------------------------
// กางไพ่: ใช้ไอเท็ม › เครื่องผู้เล่นหาที่ › เลือกแบบเล่น › วาง
// ---------------------------------------------------------------------
const zoneAt = (at) => cfg.zones.find((z) => sameArea(z, at) && Math.hypot(at.x - z.x, at.y - z.y) <= z.r && Math.abs(at.z - z.z) <= Math.max(300, z.r)) || null;
const crowd = (at) => [...circles.values()].some((c) => sameArea(c, at) && Math.abs(c.z - at.z) < 300 && Math.hypot(c.x - at.x, c.y - at.y) < APART_CM);
/** มีกระดานหมากรุกอยู่ใกล้ไหม (Portkey_Chess 1.4.0 ขึ้นไป) */
function chessNear(at) { try { const c = Exports.get("Portkey_Chess", "api"); return !!(c && typeof c.near === "function" && c.near(at, CHESS_CM)); } catch { return false; } }
/** กางตรงนี้ไม่ได้เพราะอะไร · "" = ได้ */
function whyNot(player, at) {
  if (!S.on) return "ตอนนี้ปิดไพ่ไฟตำนานอยู่";
  if (!keyOf(player)) return "ตัวละครยังโหลดไม่เสร็จ รอสักครู่";
  if (seatedAt(keyOf(player))) return "คุณอยู่ในวงไพ่แล้ว";
  try { const c = Exports.get("Portkey_Chess", "api"); if (c && typeof c.playing === "function" && c.playing(player)) return "ลุกจากโต๊ะหมากรุกก่อน"; } catch { /* ไม่มีหมากรุก */ }
  if (!at) return "อ่านตำแหน่งไม่ได้ ลองใหม่อีกครั้ง";
  const z = zoneAt(at); if (z) return `ตรงนี้ห้ามเล่นไพ่ (${z.name})`;
  if (crowd(at)) return "ใกล้วงไพ่อื่นเกินไป ขยับออกไปอีกหน่อย";
  return chessNear(at) ? "ใกล้กระดานหมากรุกเกินไป ขยับออกไปอีกหน่อย" : "";
}
function useDeck(player, deck) {
  const at = posOf(player), no = whyNot(player, at); if (no) return toast(player, no);
  const q = scans.get(player.id); if (q && Date.now() - q.t < 1500) return;
  const tok = newId();
  scans.set(player.id, { tok, deck, t: Date.now() });
  send(player, "pksnap:scan", { tok, far: S.ring });
}
onClient("scan", (player, d) => {
  const q = scans.get(player.id); if (!q || q.tok !== d.tok || Date.now() - q.t > 15000) return;
  scans.delete(player.id);
  const at = posOf(player), no = whyNot(player, at); if (no) return toast(player, no);
  if (d.no) return toast(player, d.no === "water" ? "กางในน้ำไม่ได้ ขึ้นมาบนพื้นก่อน" : d.no === "steep" ? "พื้นตรงนี้เอียงเกินไป ลองที่ราบกว่านี้" : d.no === "wall" ? "ข้างหน้าติดกำแพงหรือแคบไป หันไปทางโล่งแล้วลองใหม่" : "หาที่วางไพ่ไม่ได้ ลองขยับไปที่อื่น");
  const feet = at.z - FEET;
  if (![d.x, d.y, d.z].every(fin) || Math.hypot(d.x - at.x, d.y - at.y) > 400 || d.z < feet - 60 || d.z > feet + 60) return toast(player, "หาที่วางไพ่ไม่ได้ ลองขยับไปที่อื่น");
  const seats = [];
  for (const s of (Array.isArray(d.seats) ? d.seats : []).slice(0, 40)) {
    if (!Array.isArray(s) || s.length < 4 || !s.slice(0, 4).every(fin)) continue;
    const far = Math.hypot(s[0] - d.x, s[1] - d.y);
    if (seats.length < MAX_SEATS && far >= 25 && far <= 260 && Math.abs(s[2] - feet) < 90 && !seats.some((x) => Math.hypot(x.x - s[0], x.y - s[1]) < 40)) seats.push({ x: r1(s[0]), y: r1(s[1]), z: r1(s[2]), yaw: wrap(s[3]), who: null });
  }
  if (seats.length < 2) return toast(player, "ที่นั่งไม่พอ ลองขยับไปที่กว้างกว่านี้");
  pending.set(player.id, { deck: q.deck, t: Date.now(), x: r2(d.x), y: r2(d.y), z: r2(d.z), areaId: at.areaId, world: at.world, seats });
  send(player, "pksnap:setup", { deck: q.deck, name: R.DECKS[q.deck].name, seats: seats.length, money: moneyOf(player), coin: coin(), betOn: S.betOn, betMax: S.betMax, bots: S.botOn ? Object.entries(BOTS).map(([k, b]) => [k, b.name]) : [] });
});
onClient("open", (player, d) => {
  const q = pending.get(player.id); pending.delete(player.id);
  if (!q || Date.now() - q.t > 180000) return send(player, "pksnap:end", {});
  const bail = (m) => { send(player, "pksnap:end", {}); toast(player, m); };
  const at = posOf(player), no = whyNot(player, at) || (crowd(q) ? "มีวงไพ่อื่นกางตรงนี้ไปแล้ว" : ""); if (no) return bail(no);
  if (distTo(q, at) > USE_CM + 100) return bail("อยู่ไกลจากที่วางไพ่แล้ว ใช้สำรับไพ่ใหม่อีกครั้ง");
  const bot = d.bot ? String(d.bot) : null, bet = bot || !d.bet ? 0 : Number(d.bet);
  if (bot && (!S.botOn || !Object.hasOwn(BOTS, bot))) return bail("ตอนนี้เล่นกับบอทไม่ได้");
  if (!Number.isInteger(bet) || bet < 0) return bail("ใส่จำนวนเงินเป็นตัวเลขเต็ม");
  if (bet && (!S.betOn || bet > S.betMax)) return bail(S.betOn ? `วางได้ไม่เกิน ${S.betMax} ${coin()}` : "ตอนนี้ปิดเดิมพันอยู่");
  if (bet && moneyOf(player) < bet) return bail(`${coin()}ไม่พอ`);
  const c = { ...q, id: newId(), host: keyOf(player), hostName: nameOf(player), bet, bot, phase: "lobby", objs: [], shown: 0, timers: new Set(), g: null, result: null, since: Date.now() };
  const i = freeSeat(c, player); if (i < 0) return bail("ที่นั่งไม่ว่าง มีคนอยู่ตรงนั้น");
  circles.set(c.id, c); sitDown(c, i, player);
  if (bot) {
    const want = clamp(Math.trunc(Number(d.count)) || 1, 1, 3), free = c.seats.map((_, k) => k).filter((k) => !seatTaken(c, c.seats[k], player.id)).slice(0, want);
    if (!free.length) { closeCircle(c); return toast(player, "ไม่มีที่ว่างให้บอทนั่ง"); }
    free.forEach((k, n) => { const name = `${BOT_NAMES[n]} (บอท)`; c.seats[k].who = { bot: true, key: `bot${n}`, pid: null, name, phase: "sit", timers: [] }; putBot(c, k, name); });
  }
  lay(c); pushListAll(); refreshPage();
});
onClient("cancel", (player) => pending.delete(player.id));

// ---- ร่วมวง ----
function gate(player, id) {
  const c = circles.get(String(id || "")), key = keyOf(player); if (!c || distTo(c, posOf(player)) > USE_CM) return null;
  if (!key) { toast(player, "ตัวละครยังโหลดไม่เสร็จ รอสักครู่"); return null; }
  if (seatedAt(key)) return null;
  if (c.bot) { toast(player, `${c.hostName} กำลังเล่นกับบอทอยู่`); return null; }
  if (c.phase === "play") { toast(player, "กำลังเล่นอยู่ รอจบตานี้แล้วมาร่วมวงได้"); return null; }
  return c;
}
onClient("look", (player, d) => {
  const c = gate(player, d.id); if (!c) return;
  if (freeSeat(c, player) < 0) return toast(player, "วงนี้เต็มแล้ว");
  const money = moneyOf(player);
  send(player, "pksnap:join", { id: c.id, host: c.hostName, deck: c.deck, name: R.DECKS[c.deck].name, names: who(c).map((w) => w.name), seats: c.seats.length, bet: c.bet, money, coin: coin(), no: c.bet && money < c.bet ? "เงินไม่พอร่วมวงนี้" : "" });
});
onClient("accept", (player, d) => {
  const c = gate(player, d.id); if (!c) return;
  if (Number(d.bet) !== c.bet) return toast(player, "เงินเดิมพันเปลี่ยนไปแล้ว มองใหม่อีกครั้ง");
  if (c.bet && moneyOf(player) < c.bet) return toast(player, `${coin()}ไม่พอ`);
  const i = freeSeat(c, player); if (i < 0) return toast(player, "วงนี้เต็มแล้ว");
  sitDown(c, i, player); lay(c); push(c); pushListAll(); refreshPage();
});

// ---- เดินไปนั่ง ----
function stopWalk(w) { for (const h of w.timers) clearTimeout(h); w.timers = []; const p = w.phase === "walk" ? playerOf(w) : null; if (p) { try { p.stopMoving(OWNER); } catch { /* ไม่ได้เดินอยู่ */ } } }
const walking = (s, w) => s.who === w && w.phase === "walk";
function sitDown(c, i, player) {
  const s = c.seats[i], w = s.who = { key: keyOf(player), pid: player.id, name: nameOf(player), phase: "walk", timers: [], tries: 0, sent: false, lags: [], farAt: 0 };
  c.since = Date.now(); pending.delete(player.id); send(player, "pksnap:go", {}); walk(c, s, w);
}
function walk(c, s, w) {
  if (!walking(s, w)) return;
  const p = playerOf(w), at = p && posOf(p); if (!p) return;
  const to = standAt(s), d = at ? Math.hypot(at.x - to.x, at.y - to.y) : 1000;
  if (d <= 80 || typeof p.moveTo !== "function" || w.tries >= WALK_TRIES) return arrive(c, s, w);
  const ttl = Math.round(Math.min(15000, (d / 140) * 1000 + 4000)); let ok = false; w.tries++;
  try { ok = p.moveTo(to.x, to.y, to.z + FEET, { owner: OWNER, gait: "walk", acceptRadius: 50, lockInput: true, ttlMs: ttl }) !== false; } catch (e) { console.warn(`[${RES}] moveTo: ${e && e.message}`); }
  if (!walking(s, w) || w.sent) return;
  for (const h of w.timers) clearTimeout(h);
  w.timers = [ok ? setTimeout(() => arrive(c, s, w), ttl + 1500) : setTimeout(() => walk(c, s, w), 700)];
}
function arrive(c, s, w) {
  if (!walking(s, w) || w.sent) return;
  const p = playerOf(w); if (!p) return;
  for (const h of w.timers) clearTimeout(h);
  try { p.stopMoving(OWNER); } catch { /* หยุดแล้ว */ }
  w.sent = true; sendSit(c, s, p, w.key);
  w.timers = [setTimeout(() => { if (walking(s, w)) { toast(p, "นั่งไม่ได้ตอนนี้ ลองใหม่อีกครั้ง"); leave(c, w); } }, 8000)];
}
/** ท่าของตัวละครนี้ · ยังไม่เคยเลือก = ท่าเริ่มต้นของแอดมิน */
const poseOfKey = (key) => (key && Object.hasOwn(poses, key) && isPose(poses[key]) ? poses[key] : S.floor);
/** นั่งตัวเฉียง ขาพ้นไปข้างกองไพ่ ทุกคนเฉียงทางเดียวกัน ขาจะไม่ชนกัน */
function sendSit(c, s, p, key) {
  send(p, "pksnap:sit", { id: c.id, x: s.x, y: s.y, z: r2(s.z + S.floorZ), yaw: wrap(s.yaw + S.turn), pose: posePath(poseOfKey(key)), exit: standAt(s), guard: { x: c.x, y: c.y, hu: PILE_CM, hv: PILE_CM, gap: FOOT_GAP } });
}
/** เปลี่ยนท่านั่ง จำไว้กับตัวละคร */
onClient("pose", (player) => {
  const x = mine(player); if (!x || x.w.phase !== "sit" || !x.w.key) return;
  const i = POSES.findIndex(([k]) => k === poseOfKey(x.w.key)), [id, name] = POSES[(i + 1) % POSES.length];
  poses[x.w.key] = id; save("poses"); sendSit(x.c, x.s, player, x.w.key); toast(player, name, true);
});
Events.on("playerMoveEnded", (player, owner, reason) => {
  try {
    if (!player || owner !== OWNER || reason === "disconnect") return;
    const x = mine(player); if (!x || x.w.phase !== "walk" || x.w.sent) return;
    if (reason === "died") return leave(x.c, x.w);
    if (reason === "arrived" || reason === "expired") return arrive(x.c, x.s, x.w);
    for (const h of x.w.timers) clearTimeout(h);
    x.w.timers = [setTimeout(() => walk(x.c, x.s, x.w), 700)];
  } catch (e) { console.warn(`[${RES}] playerMoveEnded: ${e && e.message}`); }
});
onClient("sat", (player, d) => {
  const x = mine(player); if (!x || x.w.phase !== "walk" || !x.w.sent) return;
  if (d.ok === false) { toast(player, "นั่งไม่ได้ตอนนี้ ลองใหม่อีกครั้ง"); return leave(x.c, x.w); }
  for (const h of x.w.timers) clearTimeout(h);
  Object.assign(x.w, { timers: [], phase: "sit", sent: false }); push(x.c);
});

// ---------------------------------------------------------------------
// ส่งสถานะให้เครื่องผู้เล่น
// ---------------------------------------------------------------------
const areaSent = new Map(), areaKey = (at) => (at ? `${at.areaId}|${at.world}` : "");
function pushList(p) { const at = posOf(p); areaSent.set(p.id, areaKey(at)); send(p, "pksnap:list", { near: S.near, list: [...circles.values()].filter((c) => sameArea(c, at)).map((c) => ({ id: c.id, x: r1(c.x), y: r1(c.y), z: r1(c.z) })) }); }
const pushListAll = () => { for (const p of online()) pushList(p); };
const each = (c, fn) => { for (const w of people(c)) { const p = w.phase === "sit" ? playerOf(w) : null; if (p) fn(p, w); } };
const cast = (c, event, d) => each(c, (p) => send(p, event, d));
const counts = (c) => c.g.hands.map((h) => h.length);
function stateFor(c, w) {
  const g = c.g, now = Date.now(), d = R.DECKS[c.deck], base = { id: c.id, phase: c.phase, deck: c.deck, bet: c.bet, coin: coin(), bot: !!c.bot, sound: S.sound };
  if (c.phase === "lobby") return { ...base, name: d.name, host: w.key === c.host, hostName: c.hostName, seats: c.seats.length, list: who(c).map((x) => ({ name: x.name, sit: x.phase === "sit", me: x === w })), result: c.result ? { ...c.result, keys: undefined, you: c.result.keys.includes(w.key) ? "win" : c.result.all.includes(w.key) ? "lose" : null, all: undefined } : null };
  return { ...base, gid: c.gid, cards: c.kinds.map((k) => ({ img: `${c.deck}${String(k).padStart(2, "0")}`, name: d.names[k], from: d.from ? d.from[k] : "" })), ps: c.ps.map((x, i) => ({ name: x.name, n: g.hands[i].length, out: g.out[i] })), me: c.ps.indexOf(w), turn: g.turn, pile: g.pile.length, top: g.pile.length ? g.pile[g.pile.length - 1] : -1, seq: c.seq, pot: c.pot, cap: R.CAP, canIn: Math.max(0, c.canAt - now), auto: T.auto, left: Math.max(0, T.game - (now - c.startAt)) };
}
const push = (c) => each(c, (p, w) => send(p, "pksnap:state", stateFor(c, w)));

// ---------------------------------------------------------------------
// เริ่มเกม
// ---------------------------------------------------------------------
/** เก็บเงินทุกคนเข้ากอง · คนไหนไม่สำเร็จ คืนคนก่อนหน้าทั้งหมด · คืน "" หรือข้อความปัญหา */
function takeBets(c) {
  const list = c.ps.map((w) => [w, playerOf(w)]);
  for (const [w, p] of list) if (!p || moneyOf(p) < c.bet) return `${w.name} มีเงินไม่พอ`;
  const paid = []; let e = "";
  for (const [w, p] of list) { e = pay(p, -c.bet, "ไพ่ไฟตำนาน: วางเดิมพัน"); if (e) { e = `${w.name}: ${e}`; break; } paid.push(p); }
  if (!e) { ledger.escrow[c.gid] = { bet: c.bet, keys: c.ps.map((w) => w.key), names: c.ps.map((w) => w.name), t: Date.now() }; if (saveNow("ledger")) return ""; delete ledger.escrow[c.gid]; e = "เซิร์ฟเก็บเงินกองกลางไม่ได้"; }
  for (const p of paid) pay(p, c.bet, "ไพ่ไฟตำนาน: คืนเงินเดิมพัน");
  return e;
}
onClient("start", (player) => {
  const x = mine(player); if (!x || x.c.phase !== "lobby" || x.w.key !== x.c.host) return;
  const c = x.c, list = who(c);
  if (list.length < 2) return toast(player, "ต้องมีอย่างน้อย 2 คน");
  if (list.some((w) => w.phase !== "sit")) return toast(player, "รอให้ทุกคนนั่งก่อน");
  begin(c);
});
function begin(c) {
  c.gid = newId(); c.ps = who(c); c.pot = 0;
  if (c.bet) { const e = takeBets(c); if (e) return each(c, (p) => toast(p, `เริ่มเกมไม่ได้: ${e}`)); c.pot = c.bet * c.ps.length; }
  Object.assign(c, { phase: "play", result: null, g: R.create(c.ps.length), kinds: R.pick(c.deck), seq: 0, open: null, prev: null, hold: false, burnAt: 0, startAt: Date.now(), fast: null });
  ready(c, T.deal); lay(c); push(c); refreshPage();
}

// ---------------------------------------------------------------------
// ระหว่างเล่น
// ---------------------------------------------------------------------
/** ให้คนที่ถึงตาเปิดไพ่ได้หลังจากนี้ ms · มีเวลากดเต็ม 4 วินาที ไม่กด = เปิดเอง */
function ready(c, ms) {
  c.canAt = Date.now() + ms; c.autoAt = c.canAt + T.auto;
  const w = c.ps[c.g.turn], seq = c.seq, gid = c.gid;
  if (w.bot) later(c, ms + 250 + Math.random() * 900, () => { if (c.gid === gid && c.seq === seq && c.ps[c.g.turn] === w) flip(c); });
}
const playing = (c) => c.phase === "play" && !!c.g;
/** ตัดคนไพ่หมด ดูว่าจบหรือยัง · คืน true = จบแล้ว */
function settle(c) {
  const g = c.g, gone = R.sweep(g);
  if (gone.length) cast(c, "pksnap:out", { who: gone });
  const live = R.alive(g);
  if (live.length <= 1) { finish(c, live, "last"); return true; }
  const age = Date.now() - c.startAt;
  if (age >= T.game) { const top = R.leaders(g); if (top.length === 1 || age >= T.hard) { finish(c, top, "time"); return true; } }
  if (g.out[g.turn]) { R.next(g); ready(c, 300); cast(c, "pksnap:turn", { turn: g.turn, canIn: 300 }); }
  return false;
}
function flip(c) {
  if (!playing(c) || c.hold || c.burnAt || Date.now() < c.canAt) return;
  if (settle(c) || Date.now() < c.canAt) return;
  const g = c.g, p = g.turn, k = R.flip(g); if (k < 0) return;
  c.prev = c.open; c.seq++; if (c.prev) c.prev.coverAt = Date.now();
  const op = c.open = { n: c.seq, at: Date.now(), match: R.matched(g), claims: [], did: new Set(), done: false };
  R.next(g);
  const wait = op.match ? T.gapHit : T.gap;      // รูปซ้ำ เว้นนานขึ้นให้ทุกคนมีเวลาตบ
  if (R.full(g)) armBurn(c); else ready(c, wait);
  cast(c, "pksnap:card", { n: op.n, k, p, turn: g.turn, hands: counts(c), pile: g.pile.length, canIn: wait, full: R.full(g) });
  heard(c, SND.flip); botsSee(c, op);
}
onClient("flip", (player) => { const x = mine(player); if (x && playing(x.c) && x.c.ps[x.c.g.turn] === x.w) flip(x.c); });
/** เครื่องผู้เล่นตอบทันทีที่ไพ่มาถึง: ใช้รู้ว่าเน็ตเขาช้าแค่ไหน */
onClient("ack", (player, d) => {
  const x = mine(player); if (!x || !playing(x.c)) return;
  const op = x.c.open; if (!op || op.n !== d.n || x.w.acked === `${x.c.gid}|${op.n}`) return;
  x.w.acked = `${x.c.gid}|${op.n}`; x.w.lags.push(Math.min(T.lagMax, Date.now() - op.at)); if (x.w.lags.length > 7) x.w.lags.shift();
});
const lagOf = (w) => { const l = (w.lags || []).slice().sort((a, b) => a - b); return l.length ? l[Math.floor(l.length / 2)] : 150; };

onClient("slap", (player, d) => {
  const x = mine(player); if (!x || !playing(x.c)) return;
  const i = x.c.ps.indexOf(x.w), op = [x.c.open, x.c.prev].find((o) => o && o.n === d.n), q = x.c.prev; if (i < 0 || !op) return;
  // เวลาที่เครื่องบอกมา เชื่อได้ไม่เกินความช้าของเน็ตที่วัดไว้
  const el = Date.now() - op.at, said = fin(d.ms) && d.ms >= 0 ? d.ms : el;
  const ms = Math.round(Math.max(T.human, el - lagOf(x.w) - T.show - 80, Math.min(said, el)));
  // ใบซ้ำเพิ่งโดนทับ: นับว่าตั้งใจตบใบนั้น ไม่ปรับ
  if (op === x.c.open && !op.match && q && q.match && !q.done && ms <= T.grace) return slap(x.c, i, q, ms + op.at - q.at);
  slap(x.c, i, op, ms);
});
function slap(c, i, op, ms) {
  const g = c.g; if (op.done || g.out[i] || op.did.has(i)) return;
  if (op !== c.open && Date.now() - op.coverAt > T.grace + T.show + T.lagMax) return;
  op.did.add(i);
  if (!op.match) {
    const n = R.fine(g, i); if (!n) return;
    cast(c, "pksnap:wrong", { p: i, n, hands: counts(c), pile: g.pile.length });
    if (R.full(g)) armBurn(c);
    return;
  }
  op.claims.push({ i, ms }); if (op.claims.length > 1) return;
  // รอคนเน็ตช้ากว่าแป๊บเดียว แล้วตัดสินจากเวลาที่ใช้จริง
  c.hold = true; const gid = c.gid;
  later(c, Math.min(450, 120 + Math.max(...c.ps.filter((w) => !w.bot).map(lagOf))), () => { if (c.gid === gid && playing(c)) decide(c, op); });
}
function decide(c, op) {
  const g = c.g, ok = op.claims.filter((x) => !g.out[x.i]).sort((a, b) => a.ms - b.ms)[0];
  c.hold = false; if (!ok) { op.claims = []; return; }   // คนที่ตบออกไปก่อน คนอื่นยังตบได้
  op.done = true; if (c.open) c.open.done = true; c.burnAt = 0;
  const n = R.take(g, ok.i), w = c.ps[ok.i];
  if (!w.bot && !c.bot) { const s = stats[w.key] = { ...statOf(w.key), name: w.name }; if (!s.fast || ok.ms < s.fast) s.fast = ok.ms; save("stats"); }
  if (!c.fast || ok.ms < c.fast.ms) c.fast = { name: w.name, ms: ok.ms };
  cast(c, "pksnap:won", { on: op.n, p: ok.i, ms: ok.ms, n, hands: counts(c), turn: g.turn, canIn: T.won });
  if (!settle(c)) ready(c, T.won);
}
/** กองครบแล้ว: เหลือเวลาตบอีกนิดเดียว ไม่มีใครได้ = ไหม้ */
function armBurn(c) {
  if (c.burnAt) return;
  const cap = c.open && c.open.match ? T.capHit : T.cap; c.burnAt = Date.now() + cap; const gid = c.gid, wait = () => later(c, 200, tryBurn);
  function tryBurn() {
    if (c.gid !== gid || !playing(c) || !c.burnAt) return;
    if (c.hold) return wait();
    c.burnAt = 0; c.open.done = true; if (c.prev) c.prev.done = true;
    const n = R.burn(c.g);
    cast(c, "pksnap:burn", { n, hands: counts(c), turn: c.g.turn, canIn: T.burn }); heard(c, SND.burn);
    if (!settle(c)) ready(c, T.burn);
  }
  later(c, cap, tryBurn);
}
function botsSee(c, op) {
  if (!c.bot) return; const b = BOTS[c.bot], gid = c.gid;
  c.ps.forEach((w, i) => {
    if (!w.bot || c.g.out[i] || Math.random() >= (op.match ? b.see : b.slip)) return;
    const ms = Math.round(b.ms[0] + Math.random() * (b.ms[1] - b.ms[0]));
    later(c, ms + T.show, () => { if (c.gid === gid && playing(c)) slap(c, i, op, ms); });
  });
}

// ---------------------------------------------------------------------
// จบเกม ลุก ปิดวง
// ---------------------------------------------------------------------
/** win = เลขคนชนะ (หลายคน = แบ่งกอง) */
function finish(c, win, why) {
  if (!playing(c)) return;
  c.phase = "lobby"; c.hold = false; c.burnAt = 0; c.since = Date.now();
  const names = c.ps.map((w) => w.name), keys = win.map((i) => c.ps[i].key), share = win.length ? Math.floor(c.pot / win.length) : 0;
  if (c.bet) {
    delete ledger.escrow[c.gid];
    if (why === "stop" || !win.length) c.ps.forEach((w) => owe(w.key, c.bet, "คืนเงินเดิมพัน"));
    else keys.forEach((k, n) => owe(k, share + (n === 0 ? c.pot - share * win.length : 0), "ชนะเดิมพัน"));
    saveNow("ledger");
  }
  if (!c.bot && why !== "stop") { c.ps.forEach((w, i) => { const s = stats[w.key] = { ...statOf(w.key), name: w.name }; s[win.includes(i) ? "w" : "l"]++; }); save("stats"); }
  logGame({ t: Date.now(), names, bet: c.bet, win: why === "stop" ? "" : win.map((i) => names[i]).join(", "), why });
  c.result = why === "stop" ? null : { names: win.map((i) => names[i]), why, pot: c.pot, fast: c.fast, keys, all: c.ps.map((w) => w.key) };
  c.g = null;
  for (const w of c.ps) { const p = playerOf(w); if (p) payLate(p); }
  if (!hostOf(c)) {     // เจ้าของไพ่ไม่อยู่แล้ว: เก็บวง แต่บอกผลก่อน
    const seen = people(c).map(playerOf).filter(Boolean); closeCircle(c);
    if (why !== "stop") for (const p of seen) toast(p, `${win.map((i) => names[i]).join(" และ ")} ชนะ · เจ้าของไพ่ออกไปแล้ว เก็บไพ่ให้แล้ว`, true);
    return;
  }
  lay(c); push(c); pushListAll(); refreshPage();
}
function leave(c, w) {
  const s = c.seats.find((x) => x.who === w); if (!s) return;
  stopWalk(w); s.who = null; send(playerOf(w), "pksnap:end", {});
  const i = playing(c) ? c.ps.indexOf(w) : -1;
  if (i >= 0) {
    R.drop(c.g, i); cast(c, "pksnap:out", { who: [i], left: true });
    if (!people(c).length || R.alive(c.g).length <= 1) finish(c, R.alive(c.g), "left");
    else if (c.g.turn === i) { R.next(c.g); ready(c, 500); push(c); }
    if (circles.get(c.id) === c) { lay(c); refreshPage(); }
    return;
  }
  if (!hostOf(c) || w.key === c.host) { cast(c, "pksnap:msg", { msg: `${w.name} เก็บไพ่แล้ว`, ok: true }); return closeCircle(c); }
  lay(c); push(c); pushListAll(); refreshPage();
}
function closeCircle(c) {
  if (circles.get(c.id) !== c) return;
  if (playing(c)) finish(c, [], "stop");
  if (circles.get(c.id) !== c) return;
  circles.delete(c.id);
  for (const h of c.timers) clearTimeout(h);
  c.seats.forEach((s, i) => { const w = s.who; if (!w) return; stopWalk(w); if (w.bot) { try { Character.destroy(botKey(c, i)); } catch { /* ไม่มีแล้ว */ } } else send(playerOf(w), "pksnap:end", {}); s.who = null; });
  for (const k of c.objs) unplace(k);
  pushListAll(); refreshPage();
}
onClient("leave", (player) => { const x = mine(player); if (x) leave(x.c, x.w); });
onClient("top", (player) => send(player, "pksnap:top", topData(player)));

/** ทุกครึ่งวินาที: เปิดไพ่แทนคนที่ไม่กด คนวาร์ปหนี และวงที่ทิ้งไว้ */
function tick() {
  const now = Date.now();
  for (const c of [...circles.values()]) {
    for (const w of people(c)) {
      const p = w.phase === "sit" ? playerOf(w) : null; if (!p) continue;
      if (distTo(c, posOf(p)) <= LEAVE_CM) w.farAt = 0; else if (!w.farAt) w.farAt = now; else if (now - w.farAt > 4000) { leave(c, w); break; }
    }
    if (circles.get(c.id) !== c) continue;
    if (playing(c)) { if (now >= c.autoAt) flip(c); } else if (now - c.since > IDLE_MS) { cast(c, "pksnap:msg", { msg: "ไม่ได้เริ่มเล่นนานเกินไป เก็บไพ่ให้แล้ว", ok: true }); closeCircle(c); }
  }
  for (const [id, q] of pending) if (now - q.t > 180000) pending.delete(id);
}
function watchAreas() { for (const p of online()) if (areaSent.get(p.id) !== areaKey(posOf(p))) pushList(p); }
onClient("hello", (player) => { pushList(player); payLate(player); });

// ---------------------------------------------------------------------
// ไอเท็มในกระเป๋า
// ---------------------------------------------------------------------
const MENU = {
  list: (p, id) => (Object.hasOwn(DECK_ITEM, id) ? [{ key: "open", name: "กางไพ่เล่น" }] : []),
  run(p, id) { if (!Object.hasOwn(DECK_ITEM, id)) return; try { const b = bag(); if (b && b.closeBag) b.closeBag(p); } catch { /* ไม่เป็นไร */ } useDeck(p, DECK_ITEM[id]); },
};
let bagOk = false;
function registerWithBag() {
  const b = bag(); bagOk = false; if (!b || typeof b.registerItemMenu !== "function") return false;
  try {
    for (const [id, deck] of Object.entries(DECK_ITEM)) b.ensureItem(id, { label: deck === "b" ? "สำรับไพ่ไฟ (ดำ)" : "สำรับไพ่ไฟ (ขาว)", icon: "🃏", image: `fw://resources/${RES}/ui/img/item-${deck}.webp`, desc: `${R.DECKS[deck].name} กางเล่นที่ไหนก็ได้ 2-6 คน ใช้แล้วไม่หาย`, category: "other", maxStack: 1, weight: 1 });
    b.registerItemMenu(OWNER, MENU); bagOk = true;
  } catch (e) { console.warn(`[${RES}] register with bag: ${e && e.message}`); }
  return bagOk;
}

// ---------------------------------------------------------------------
// เมนู Home (sixski-admin)
// ---------------------------------------------------------------------
const err = (error) => ({ error });
const ACT = {
  set(p, d) {
    if (["on", "betOn", "botOn", "sound"].includes(d.k)) S[d.k] = !!d.v;
    else if (d.k === "floor" || d.k === "botPose") { if (!isPose(d.v)) return err("ไม่มีท่านี้"); S[d.k] = d.v; }
    else if (Object.hasOwn(LIMITS, String(d.k))) { const v = Number(d.v), [, lo, hi] = LIMITS[d.k]; if (d.v === "" || !Number.isInteger(v) || v < lo || v > hi) return err(`ใส่ตัวเลข ${lo} ถึง ${hi}`); S[d.k] = v; }
    else return null;
    save("config"); adminLog(p, { set: d.k, to: S[d.k] });
    if (d.k === "near") pushListAll();
    // ปรับท่าหรือความสูงแล้วเห็นผลทันที ถ้าแอดมินนั่งอยู่
    const x = mine(p); if (x && x.w.phase === "sit" && ["floor", "floorZ", "turn"].includes(d.k)) sendSit(x.c, x.s, p, x.w.key);
    return "บันทึกแล้ว";
  },
  zoneAdd(p, d) {
    const at = posOf(p), r = Number(d.r), name = String(d.name || "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, 40);
    if (!at) return err("อ่านตำแหน่งไม่ได้ ลองใหม่อีกครั้ง"); if (!name) return err("ใส่ชื่อเขตก่อน"); if (!Number.isInteger(r) || r < 2 || r > 200) return err("ใส่รัศมี 2 ถึง 200 เมตร"); if (cfg.zones.length >= 60) return err("มีได้ไม่เกิน 60 เขต");
    cfg.zones.push({ id: newId(), name, x: r1(at.x), y: r1(at.y), z: r1(at.z), r: r * 100, areaId: at.areaId, world: at.world }); saveNow("config"); adminLog(p, { zone: name, r }); return `ห้ามเล่นไพ่และกางหมากรุกใน "${name}" แล้ว`;
  },
  zoneDel(p, d) { const i = cfg.zones.findIndex((z) => z.id === d.id); if (i < 0) return err("ไม่พบเขตนี้"); const [z] = cfg.zones.splice(i, 1); saveNow("config"); adminLog(p, { zoneDel: z.name }); return `ลบเขต "${z.name}" แล้ว`; },
  stop(p, d) { const c = circles.get(String(d.id || "")); if (!c) return err("วงนี้ปิดไปแล้ว"); each(c, (q) => toast(q, "แอดมินเก็บวงไพ่นี้ ถ้าเดิมพันไว้ได้เงินคืน")); adminLog(p, { stop: who(c).map((w) => w.name) }); closeCircle(c); return "เก็บวงไพ่แล้ว คืนเงินให้ทุกคน"; },
  give(p, d) { const b = bag(); if (!b || !Object.hasOwn(DECK_ITEM, String(d.id))) return err("ระบบกระเป๋ายังไม่พร้อม"); try { const r = b.give(p, d.id, 1); return r === false || (r && r.ok === false) ? err((r && r.msg) || "ใส่กระเป๋าไม่ได้") : "ใส่กระเป๋าคุณแล้ว"; } catch (e) { return err(`ใส่กระเป๋าไม่ได้: ${e.message}`); } },
};
function adminState(p) {
  const at = posOf(p);
  return { v: VERSION, coin: coin(), set: { ...S }, poses: POSES.map(([a, b]) => [a, b]), items: Object.entries(DECK_ITEM).map(([id, k]) => ({ id, name: R.DECKS[k].name, n: R.DECKS[k].names.length })), bag: bagOk,
    circles: [...circles.values()].map((c) => { const m = distTo(c, at); return { id: c.id, host: c.hostName, names: who(c).map((w) => w.name), phase: c.phase, bet: c.bet, away: Number.isFinite(m) ? Math.round(m / 10) / 10 : null }; }),
    zones: cfg.zones.map((z) => ({ id: z.id, name: z.name, r: z.r / 100, inside: zoneAt(at || {}) === z })), log: history.slice(-200).reverse() };
}
let adminOk = false;
function registerWithAdmin() {
  const a = admin(); adminOk = false;
  if (!a) return false;
  try {
    a.registerPerms(RES, [[PERM, "ไพ่ไฟตำนาน: ตั้งค่า เขตห้ามเล่น เก็บวงไพ่ ดูประวัติ"]], "ไพ่ไฟตำนาน");
    adminOk = !!a.registerPage({
      id: PAGE, name: "ไพ่ไฟตำนาน", resource: RES, script: `/${RES}/ui/admin-page.js?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`,
      show: (p) => can(p), state: adminState,
      act(p, type, d) {
        if (!Object.prototype.hasOwnProperty.call(ACT, type)) return null;
        if (!can(p)) return err("คุณไม่มีสิทธิ์ทำสิ่งนี้");
        const r = ACT[type](p, plain(d) ? d : {});
        refreshPage(); return r;
      },
    });
  } catch (e) { console.warn(`[${RES}] register admin page: ${e && e.message}`); }
  return adminOk;
}

// ---------------------------------------------------------------------
// /snapcheck
// ---------------------------------------------------------------------
const yn = (v) => (v ? "✅" : "❌");
function checkLines(player, c) {
  const key = keyOf(player), s = statOf(key), at = posOf(player), x = seatedAt(key), no = x ? "" : whyNot(player, at), b = bag(); let have = [];
  try { have = Object.keys(DECK_ITEM).filter((id) => b && typeof b.count === "function" && b.count(player, id) > 0); } catch { /* ไม่มีคำสั่งนี้ */ }
  const out = [`Portkey_Snap v${VERSION} · เมนู Home ${yn(adminOk)} · กระเป๋า ${yn(bagOk)} · ตัวละคร ${key ? `เลข ${key.slice(1)} ✅` : "❌"}`,
    `วงไพ่ที่กางอยู่ ${circles.size} · คุณชนะ ${s.w} แพ้ ${s.l}${s.fast ? ` · ตบเร็วสุด ${(s.fast / 1000).toFixed(2)} วิ` : ""}${have.length ? ` · มีสำรับไพ่ ${have.length} แบบ` : ""}`,
    x ? `คุณอยู่ในวงของ ${x.c.hostName} · ${x.w.phase === "sit" ? "นั่งแล้ว ✅" : "กำลังเดินไปนั่ง"} · กองไพ่ ${x.c.shown}/${x.c.objs.length} ${yn(x.c.shown === x.c.objs.length)}` : `กางไพ่ตรงนี้: ${no ? `ไม่ได้ เพราะ${no}` : "ได้ ✅"}`];
  if (c) out.push(`เครื่องคุณ: เห็นวงไพ่ ${Number(c.list) || 0} · ใกล้ตัว ${Number(c.near) || 0} · จอเพชร ${yn(c.view)} · ปุ่ม Alt ${yn(c.alt)}${c.scan ? ` · หาที่วางครั้งล่าสุด: ${String(c.scan).slice(0, 120)}` : ""}${c.fps ? ` · ไฟไหม้ไพ่ครั้งล่าสุด ${Number(c.fps)} ภาพต่อวินาที` : ""}${` · ปุ่มล่าสุดตอนเล่น: ${c.key ? String(c.key).slice(0, 60) : "ยังไม่มี"}`}${c.feet ? ` · เท้า: ${String(c.feet).slice(0, 60)}` : ""}`);
  return out;
}
const checks = new Map();
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").toLowerCase() !== "snapcheck") return;
  send(player, "pksnap:check", {}); clearTimeout(checks.get(player.id));
  checks.set(player.id, setTimeout(() => { checks.delete(player.id); for (const l of checkLines(player)) say(player, l); say(player, "เครื่องคุณ ❌ ไม่ตอบ ออกเกมแล้วเข้าใหม่"); }, 1500));
});
onClient("check", (player, d) => { if (!checks.has(player.id)) return; clearTimeout(checks.get(player.id)); checks.delete(player.id); for (const l of checkLines(player, d)) say(player, l); });

// ---------------------------------------------------------------------
// เข้า / ออก / เริ่ม / หยุด
// ---------------------------------------------------------------------
function left(player) {
  if (!player) return;
  for (const c of [...circles.values()]) for (const w of people(c)) if (w.pid === player.id) { w.pid = null; leave(c, w); }
  clearTimeout(checks.get(player.id));
  for (const m of [scans, pending, areaSent, charId, charName, checks]) m.delete(player.id);
  for (const k of [...rateSeen.keys()]) if (k.startsWith(`${player.id}|`)) rateSeen.delete(k);
}
Events.on("hmp:character:loaded", (payload) => {
  const player = payload && (payload.player || (payload.session && payload.session.player));
  if (!player) return;
  const ch = payload.character || {}, old = charId.get(player.id), id = ch.id !== undefined && ch.id !== null ? String(ch.id) : "";
  if (old && old !== id) left(player);     // สลับตัวละคร
  charId.delete(player.id); charName.delete(player.id);
  if (id) charId.set(player.id, id);
  const full = [ch.firstName || ch.firstname || ch.first_name, ch.middleName || ch.middlename || ch.middle_name, ch.lastName || ch.lastname || ch.last_name].filter(Boolean).join(" ") || ch.name || ch.fullName || ch.displayName || "";
  if (full) charName.set(player.id, String(full).trim().slice(0, 40));
  setTimeout(() => { if (!byId(player.id) || player.connected === false) return; pushList(player); payLate(player); }, 4000);
});
Events.on("playerDisconnect", left);
Events.on("playerDisconnected", left);
let started = false, timers = [];
const guard = (fn) => () => { try { fn(); } catch (e) { console.error(`[${RES}] loop: ${e && e.stack}`); } };
function startUp() {
  if (started) return;
  started = true;
  const back = refundOrphans(); registerWithAdmin(); registerWithBag(); payAllOwed(); pushListAll();
  console.log(`[${RES}] v${VERSION} ready: ${back} bets refunded, admin ${adminOk ? "ok" : "waiting"}, bag ${bagOk ? "ok" : "waiting"} (data: ${DATA_DIR})`);
  let tries = 0;
  const link = setInterval(() => { if (!adminOk) registerWithAdmin(); if (!bagOk) registerWithBag(); if ((adminOk && bagOk) || ++tries >= 60) clearInterval(link); }, 2000);
  timers = [link, setInterval(guard(tick), 250), setInterval(guard(watchAreas), 2000), setInterval(guard(payAllOwed), 15000)];
}
Events.on("resourceStart", (name) => { if (name === RES) startUp(); else if (started && name === HOST) setTimeout(registerWithAdmin, 500); else if (started && name === "Portkey_Bag") setTimeout(registerWithBag, 1000); });
setTimeout(startUp, 1500);
Events.on("resourceStop", (name) => {
  if (name === HOST) adminOk = false;
  if (name === "Portkey_Bag") bagOk = false;
  if (name !== RES) return;
  for (const h of timers) clearInterval(h);
  timers = [];
  for (const c of [...circles.values()]) { try { closeCircle(c); } catch (e) { console.error(`[${RES}] stop: ${e && e.message}`); } }
  flushAll(); started = false;
  try { const a = admin(); if (a) a.unregisterPage(PAGE); } catch { /* ไม่เป็นไร */ }
  try { const b = bag(); if (b && b.unregisterItemMenu) b.unregisterItemMenu(OWNER); } catch { /* ไม่เป็นไร */ }
});

/** at = { x, y, z, areaId, world } · zone = ชื่อเขตห้ามเล่นหรือ "" · near = มีวงไพ่ในระยะ cm ไหม (หมากรุกใช้ร่วมกัน) */
const api = {
  version: VERSION, playing: (player) => !!mine(player), stats: (player) => statOf(keyOf(player)),
  zone: (at) => { const z = at && zoneAt(at); return z ? z.name : ""; },
  near: (at, cm) => !!at && [...circles.values()].some((c) => sameArea(c, at) && Math.abs(c.z - at.z) < 300 && Math.hypot(c.x - at.x, c.y - at.y) < cm),
};
try { Exports.register("api", api); } catch (e) { console.warn(`[${RES}] register api failed: ${e && e.message}`); }

if (typeof module === "object" && module && module.exports) module.exports = { VERSION, cfg, S, T, ledger, stats, history, circles, ACT, adminState, checkLines, tick, flushAll, topData, R, MENU };
