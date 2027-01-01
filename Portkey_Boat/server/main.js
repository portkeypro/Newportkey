// =====================================================================
// Portkey_Boat (ฝั่งเซิร์ฟเวอร์)  v0.2.2 — ⛵ พาเด็กใหม่จากสถานีฮอกส์มี้ดไปโรงเรียน
// 1) สถานี: พี่พรีเฟ็คชูไม้กายสิทธิ์ (Lumos) ยืนรอ กด F เข้ากลุ่ม · ครบเวลาหรือครบที่นั่ง = ออกเดิน แล้วพี่คนใหม่มายืนแทน
// 2) ระหว่างเดิน: พูดตามระยะทาง (server/plan.js) · ถามบ้าน กด 1-4 · กด K สองครั้ง = ข้ามไปท่าเรือ
// 3) ท่าเรือ: ปกติว่าง · มีเด็กใหม่มาถึง เรือแล่นเข้ามารับ กด F ขึ้น · แล่นเองถึงโรงเรือ
// 4) ขึ้นฝั่ง: แสงทองของเกมนำไปจุดลงทะเบียนคัดสรร (ไม่ได้ = ป้ายบอกระยะ)
// ใช้ได้ครั้งเดียวต่อตัวละคร (ผูกกับรหัสตัวละครของ Portkey_Bag) · คนมีบ้านแล้ว = เคยมาแล้ว
// หน้า ⛵ รับเด็กใหม่ ในเมนู ADMIN · /checkboat เช็กสถานะ · ข้อมูล data/Portkey_Boat/
// =====================================================================
const fs = require("fs");
const path = require("path");
const P = require("./plan.js");

const RES = "Portkey_Boat", VERSION = "0.2.2", PAGE_ID = "boat";
const HOUSES = ["gryffindor", "hufflepuff", "ravenclaw", "slytherin"];
const env = (d, n) => `/Game/Environment/${d}/${n}.${n}`;
const BOATS = [
  ["castle", "เรือโรงเรือฮอกวอตส์", env("Hogwarts/SUB_Boathouse/Static_Mesh", "SM_HW_BH_Boat_A")],
  ["row", "เรือพายฮอกส์มี้ด", env("Hogsmeade/Common/Meshes/MiscProps", "SM_HM_HogsHead_RowBoat")],
  ["old", "เรือไม้เก่า", env("Overland_Common/Objects/Coast/Static_Meshes", "SM_OL_OldBoat")],
];
const balloon = (n) => env("Hogsmeade/Common/Meshes/Balloons", `SM_HM_Zonkos_Balloon_${n}_Glow`);
// ดวงไฟปลายไม้: โมเดลที่เรืองแสงในเกม ย่อให้เล็ก แล้วติดกับมือ (ขยับตามแขน)
const GLOWS = [["b2", "ดวงไฟ 1", balloon("02")], ["b5", "ดวงไฟ 2", balloon("05")], ["b6", "ดวงไฟ 3", balloon("06")], ["b7", "ดวงไฟ 4", balloon("07")], ["b8", "ดวงไฟ 5", balloon("08")],
  ["bulb", "หลอดไฟ", env("Hogwarts/Meshes/Props", "SM_HW_Muggle_LightBulbs_A")], ["candle", "เปลวเทียน", env("Lighting/LightFixtures/LanternPieces", "SM_Light_Candle_1")], ["none", "ไม่มีดวงไฟ", ""]];
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];      // ทิศที่ไม้ชี้ออกจากมือ
const patrol = (n) => `/Game/Animation/Human/Stations/Standing/STU_STN_STND_FS_PrefectPatrol_Lumos_${n}_anm.STU_STN_STND_FS_PrefectPatrol_Lumos_${n}_anm`;
const STAND = patrol("Stand");
const GAITS = [["r1", "ชูไม้ แบบ 1", patrol("PaceF_v01"), 120], ["r2", "ชูไม้ แบบ 2", patrol("PaceF_v02"), 120], ["r3", "ชูไม้ แบบ 3", patrol("PaceF_v03"), 120], ["walk", "เดินปกติ ปล่อยแขน", "/Game/Animation/Human/Hu_BM_Walk_Loop_Fwd_anm.Hu_BM_Walk_Loop_Fwd_anm", 150]];   // ตัวท้าย = ความเร็ว (ซม./วิ) ที่ท่านี้ดูพอดี
const TRAIN_SOUNDS = ["we_hogwartsexpress_engine_lp_start", "we_hogwartsexpress_whistle_lp_start", "we_hogwartsexpress_car_lp_start"];
const MOON = "/Game/Portkey/MoonLantern/SK_MoonLantern.SK_MoonLantern";
const HAT_MAT = "/Game/RiggedObjects/Props/SortingHat/Materials/MI_SortingHat.MI_SortingHat";   // วัสดุของเกมที่เปลี่ยนรูปได้ (แบบเดียวกับ Portkey_Bag)
const MOON_SKIN = { "Diffuse Map": "/Game/Portkey/MoonLantern/T_MoonLantern_D.T_MoonLantern_D", "Normal Map": "/Game/Portkey/MoonLantern/T_MoonLantern_N.T_MoonLantern_N", "MROA Map": "/Game/Portkey/Shared/T_Flat_MROA.T_Flat_MROA" };
const GLOW = { temperature: 2000, sourceRadius: 4, specular: 0, shadows: false };
const SIT = "/Game/Animation/Human/Stations/Sitting/";
const POSES = [["bench", "นั่งม้านั่ง", "HU_STN_SIT_Bench_Idle_ANM"], ["stool", "นั่งเก้าอี้เตี้ย", "Hu_Stn_Sit_Stool_Loop_anm"], ["floor", "นั่งพื้น", "HUM_STN_SIT_RelaxOnFloor_Loop_ANM"]];
const GUIDES = { m: ["GenericGryffindorPrefectBoy", "T3StudentMale4", "T3TownspersonMale3"], f: ["GenericRavenclawPrefectGirl", "T3StudentFemale4", "T3TownspersonFemale3"] };
const LOOK_BODY = "GerboldOllivander";         // ร่างที่ใส่หน้าตา/ชุดจากตัวละครผู้เล่นได้
const GUIDE_NAME = { m: "พี่พรีเฟ็ค กริฟฟินดอร์", f: "พี่พรีเฟ็ค เรเวนคลอ" };
const LINES = require("./lines.json"), lineOf = (id) => LINES.find((l) => l.id === id);

const JOIN_M = 4, LEAVE_M = 12, NEXT_GUIDE_MS = 4000, LATE_MS = 5000, LATE_MAX_MS = 10000;
const FAR_M = 18, WAIT_MAX_MS = 30000, LOST_MS = 180000;
const DOCK_M = 20, BOARD_M = 8, ARRIVE_MS = 5000, IDLE_MS = 60000, LAST_CALL_MS = 30000, RESTORE_MS = 12000;
const ASK_MS = 15000, MAX_POINTS = 64, STEP = 100;

// ---------------------------------------------------------------------
// ไฟล์ข้อมูล
// ---------------------------------------------------------------------
function findResDir() {
  const tries = []; try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  return tries.find((d) => fs.existsSync(path.join(d, "package.json"))) || tries[tries.length - 1];
}
const DATA_DIR = path.join(path.resolve(findResDir(), "..", ".."), "data", RES);
function readJson(name) {
  const file = path.join(DATA_DIR, `${name}.json`);
  try { const v = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  catch (e) {
    if (e && e.code === "ENOENT") return {};
    console.error(`[${RES}] read ${name}.json: ${e.message}`);
    try { fs.copyFileSync(file, `${file}.bad`); } catch { /* อ่านไม่ได้เลย */ }   // เก็บไฟล์เสียไว้กู้ ก่อนเขียนทับ
    return {};
  }
}
const SEATS = [[95, 0], [30, 0], [-35, 0], [-100, 0]].map(([x, y]) => ({ x, y, z: 20, yaw: 0 }));
const DEFAULTS = {
  on: true, train: true, night: true, waitSec: 15, boatSpeed: 450, stand: null, walk: [], dock: null, route: [], land: null, titleS: null, target: null, via: [],
  boat: "castle", fwd: 0, seats: SEATS, pose: "bench", lantern: { on: true, x: 190, y: 0, z: 60, yaw: 0, scale: 1, power: 1 }, wand: { glow: "b2", dir: 0, tip: 28, x: 0, y: 0, z: 0, scale: 0.15, gait: "r1", up: 0, light: false, power: 1 },
  voice: 50, trainAlways: false, trainFrom: 17, trainTo: 20, trainShift: 0, trainMute: true,
  lines: {}, looks: {}, title: "HOGWHAT LEGAZU", sub: "ยินดีต้อนรับ",
};
const cfg = (() => {
  const c = readJson("config"), d = JSON.parse(JSON.stringify(DEFAULTS)), o = { ...d, ...c };
  delete o.hand;                                        // โคมในมือของ 0.1.0 เลิกใช้แล้ว
  for (const k of ["lantern", "wand"]) o[k] = { ...d[k], ...(c[k] || {}) };
  for (const k of ["walk", "route", "via"]) if (!Array.isArray(o[k])) o[k] = [];
  for (const k of ["lines", "looks"]) if (!o[k] || typeof o[k] !== "object") o[k] = {};
  if (!Array.isArray(o.seats) || !o.seats.length) o.seats = d.seats;
  // ค่าจากรุ่นก่อน 0.2.2: ความเร็วและก้าวไม่ใช้แล้ว (พี่เดินตามจังหวะที่บันทึก) · ดวงไฟเดิมเล็กจนมองไม่เห็น
  delete o.wand.lift; delete o.wand.rate; for (const l of Object.values(o.lines)) if (l) delete l.at;
  if ("walkSpeed" in o) { if (o.wand.scale === 0.06) o.wand.scale = d.wand.scale; }
  // ทางเดินเดิมไม่มีเวลา: ใส่จังหวะคงที่ให้ใช้ไปก่อนจนกว่าจะบันทึกใหม่
  if (o.walk.length && !o.walk.every((q) => Number.isFinite(q.t))) o.walk = o.stand ? P.steady([o.stand, ...o.walk], Number(o.walkSpeed) || 150) : [];
  delete o.walkSpeed;
  return o;
})();
const people = (() => { const v = readJson("players"); return { done: v.done || {}, stage: v.stage || {}, again: v.again || {} }; })();   // ผูกกับรหัสตัวละคร
const timers = {};
function saveNow(name) {
  clearTimeout(timers[name]); timers[name] = null;
  const file = path.join(DATA_DIR, `${name}.json`);
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(`${file}.tmp`, JSON.stringify(name === "config" ? cfg : people, null, 1)); fs.renameSync(`${file}.tmp`, file); } catch (e) { console.error(`[${RES}] save ${name}: ${e.message}`); }
}
const save = (name) => { if (!timers[name]) timers[name] = setTimeout(() => saveNow(name), 800); };

// ---------------------------------------------------------------------
// เครื่องมือ
// ---------------------------------------------------------------------
const now = () => Date.now();
const apiOf = (res) => { try { return Exports.get(res, "api") || null; } catch { return null; } };
const host = () => { const h = apiOf("sixski-admin"); return h && typeof h.registerPage === "function" ? h : null; };
const can = (p) => { try { return !!(host() && host().can(p, `${RES}.boatManage`)); } catch { return false; } };
const log = (type, a, d) => { try { host() && host().log(type, a, null, d); } catch { /* ไม่เป็นไร */ } };
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const byId = (id) => all().find((p) => p.id === id) || null;
const send = (p, ev, data) => { try { p.emit(ev, JSON.stringify(data || {})); } catch { /* ออกไปแล้ว */ } };
const notify = (p, text, ok = true) => send(p, "pkboat:notify", { text, ok });
const warn = (what, e) => console.warn(`[${RES}] ${what}: ${e && e.message ? e.message : e}`);
const tryDo = (what, fn, d) => { try { return fn(); } catch (e) { warn(what, e); return d; } };
const quiet = (fn) => { try { return fn(); } catch { return undefined; } };
const parseD = (d) => { if (typeof d !== "string") return d || {}; try { return JSON.parse(d) || {}; } catch { return {}; } };
const num = (v, lo, hi, d) => { const n = Number(v); return v !== null && v !== "" && Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const clip = (v, n) => String(v == null ? "" : v).replace(/[<>{}]/g, "").trim().slice(0, n);
const vec = (v) => (typeof Vector3 === "function" ? new Vector3(v.x, v.y, v.z) : { x: v.x, y: v.y, z: v.z });
const quat = (yaw, pitch, roll) => { const q = P.quat(yaw, pitch, roll); return typeof Quaternion === "function" ? new Quaternion(q.w, q.x, q.y, q.z) : q; };
const r1 = (v) => Math.round(v * 10) / 10;
function posOf(p) {
  try { const l = p.location(); if (l && Number.isFinite(l.x)) return { x: l.x, y: l.y, z: l.z, yaw: Number(l.yaw) || 0, areaId: String(l.areaId || "Overland") }; } catch { /* ยังไม่เกิด */ }
  return null;
}
const distM = (a, b) => (!a || !b || (a.areaId || "Overland") !== (b.areaId || "Overland") ? Infinity : P.dist3(a, b) / 100);
const charKey = (p) => { const b = apiOf("Portkey_Bag"); try { const k = b && typeof b.accountKey === "function" ? b.accountKey(p) : ""; if (k) return String(k); } catch { /* ใช้แบบสำรอง */ } return p.accountId ? String(p.accountId) : `nick:${p.nickname || "?"}`; };
const nameOf = (p) => { try { const h = host(); return (h && typeof h.charName === "function" && h.charName(p, p.nickname)) || String(p.nickname || "?"); } catch { return String(p.nickname || "?"); } };
const say = (p, text) => { try { Chat.sendToPlayer(p, text, { author: "⛵ เรือเด็กใหม่", color: 0xe0b04fff }); } catch { try { p.sendChat(text); } catch { /* ออกไปแล้ว */ } } };
const inArea = (o, areaId) => { if (o && areaId && areaId !== "Overland") quiet(() => o.setVirtualWorld(0, areaId)); return o; };
const houseOf = (p) => { const d = apiOf("Portkey_Dormitory"); try { return d && typeof d.houseOf === "function" ? String(d.houseOf(p) || "") : ""; } catch { return ""; } };
const walkOk = () => !!(cfg.stand && cfg.walk.length), boatOk = () => !!(cfg.dock && cfg.route.length && cfg.land && cfg.walk.length);
const ready = () => cfg.on && walkOk() && boatOk();
const missing = () => [[!cfg.stand, "จุดยืนพี่พรีเฟ็ค"], [!cfg.walk.length, "ทางเดิน"], [!cfg.dock, "จุดจอดเรือ"], [!cfg.route.length, "เส้นทางเรือ"], [!cfg.land, "จุดขึ้นฝั่ง"]].filter(([x]) => x).map(([, n]) => n);
const dockSpot = () => (cfg.walk.length ? { ...cfg.walk[cfg.walk.length - 1], areaId: cfg.stand ? cfg.stand.areaId : "Overland" } : null);      // จุดยืนที่ท่าเรือ = ปลายทางเดิน
/** เด็กใหม่ที่ยังไม่เคยนั่งเรือถึงโรงเรียน */
function isNew(p, key = charKey(p)) { if (people.again[key]) return true; return !people.done[key] && !houseOf(p); }
function setStage(key, stage) { if (stage) people.stage[key] = { stage, at: now() }; else delete people.stage[key]; save("players"); }
const stageOf = (key) => (people.stage[key] || {}).stage || "";
function toDock(p) {
  const d = dockSpot(); if (!d) return false;
  const at = { x: d.x + (Math.random() - 0.5) * 120, y: d.y + (Math.random() - 0.5) * 120, z: d.z };
  return tryDo("teleport to dock", () => p.teleport(at.x, at.y, at.z, { yaw: cfg.dock ? yawTo(d, cfg.dock) : 0, snapToGround: true }) !== false, false);
}
const yawTo = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

// ---------------------------------------------------------------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+)
// ---------------------------------------------------------------------
const FP = { [`${RES}.guide`]: { name: "พี่พรีเฟ็ค (เด็กใหม่)", key: "f", text: "{ชื่อ}", zCm: 60, rangeM: JOIN_M }, [`${RES}.boat`]: { name: "เรือเด็กใหม่", key: "f", text: "{ชื่อ}", zCm: 60, rangeM: BOARD_M } };
function fpJoin() {
  const h = apiOf("sixski-hud"), f = h && h.fprompt; if (!f || typeof f.register !== "function") return;
  for (const id of Object.keys(FP)) tryDo(`register F prompt ${id}`, () => f.register(id, { ...FP[id], res: RES, onChange: () => {} }));
}

// ---------------------------------------------------------------------
// พี่พรีเฟ็ค
// ---------------------------------------------------------------------
let seq = 0, station = null, nextGuideAt = 0;
const walks = new Set();
function makeGuide(at, gender) {
  const key = `${RES}-guide-${++seq}`, look = cfg.looks[gender], g = { key, gender, name: GUIDE_NAME[gender], char: null, label: null, light: null, carry: null, area: at.areaId || "Overland" };
  const tries = (look ? [[LOOK_BODY, { look }]] : []).concat(GUIDES[gender].map((id) => [id, {}]));
  for (const [id, more] of tries) {
    try {
      if (typeof Character.isAllowed === "function" && !Character.isAllowed(id)) continue;
      const c = Character.create(key, id, { x: at.x, y: at.y, z: at.z, yaw: at.yaw || 0, ...more }); if (!c) continue;
      g.char = inArea(c, g.area); g.body = id; break;
    } catch (e) { warn(`guide "${id}"`, e); }
  }
  if (!g.char) { console.error(`[${RES}] could not create any guide character`); return null; }
  dressHand(g); pose(g);
  g.label = tryDo("head label", () => inArea(TextLabel.create(at.x, at.y, at.z, " ", { attachTo: g.char, attachBone: "head", offset: { x: 0, y: 0, z: 34 }, anchor: "bottom", align: "center", markup: true, font: RES, fontSize: 17, style: "none", background: { padding: 8, radius: 8, color: "#0E0E10B3" }, drawDistance: 2500 }), g.area), null);
  return g;
}
/** ไม้กายสิทธิ์ + ดวงไฟที่ปลายไม้ (ติดกับมือ) · แสงส่องรอบตัวเปิดเพิ่มได้ */
function dressHand(g) {
  const h = cfg.wand, mesh = (GLOWS.find(([id]) => id === h.glow) || GLOWS[0])[2], d = DIRS[h.dir] || DIRS[0];
  if (mesh) tryDo("wand glow", () => g.char.equipProp(mesh, { socket: "WandSocket", offset: { x: d[0] * h.tip + h.x, y: d[1] * h.tip + h.y, z: d[2] * h.tip + h.z, pitch: 0, yaw: 0, roll: 0, scale: h.scale } }));
  else quiet(() => g.char.clearProp());
  if (g.light) { quiet(() => Light.destroy(`${g.key}-light`)); g.light = null; }
  if (h.light) g.light = tryDo("guide light", () => { const at = guidePos(g), l = Light.create(`${g.key}-light`, "point", { x: at.x, y: at.y, z: at.z, ...GLOW, temperature: 5500, radius: 600, intensity: h.power }); inArea(l, g.area); l.attachTo(g.char, { x: 45, y: 25, z: 40 }); return l; }, null);
}
/** ยืนชูไม้ */
const pose = (g) => { wandFor(g, STAND); tryDo("guide pose", () => g.char.playClip(STAND, { loop: true })); };
/** ท่าชูไม้ของเกมมีไม้ติดมาในตัว ใส่เพิ่มจะเป็น 2 อัน · ใส่ให้เฉพาะตอนเดินปกติ */
const wandFor = (g, clip_) => tryDo("wand", () => g.char.setWand(!/PrefectPatrol_Lumos/.test(clip_ || "")));
const guidePos = (g) => { const c = g.carry; return c ? { x: c.x, y: c.y, z: c.z } : quiet(() => g.char.position); };

// เดินชูไม้: ตัวละครที่เดินเองเล่นท่าค้างไม่ได้ จึงให้ยืนบนของชิ้นจิ๋วใต้เท้าที่เลื่อนไปตามทาง แล้วเล่นท่าเดินของพรีเฟ็ค
// ตำแหน่งยึดของ Character คือกลางตัว (สูงจากพื้นราว 90 ซม.) ไม่ใช่เท้าแบบผู้เล่น
const BODY_MID = 90;
function carryPose(g, clip_, rate = 1) {
  const c = g.carry; c.clip = clip_; c.rate = rate; wandFor(g, clip_);
  quiet(() => g.char.stopClip());                                  // ท่าที่วนอยู่จะทับท่าใหม่ (0.2.0: ตัวเลื่อนแต่ขาไม่ก้าว)
  const ok = tryDo("guide ride", () => g.char.attachTo(c.obj, { offset: { x: 0, y: 0, z: 0 }, yaw: 0, pose: clip_ }) !== false, false);
  if (ok) tryDo("guide clip", () => g.char.playClip(clip_, { loop: true, rate }));
  return ok;
}
function carryStart(g, path_) {
  const a = path_.pts[0], key = `${g.key}-step`, yaw = a.yaw || 0;
  const obj = tryDo("guide step", () => inArea(WorldObject.create(key, GLOWS[6][2], { x: a.x, y: a.y, z: a.z + cfg.wand.up, yaw, scale: 0.01, collision: false, streamRange: 30000 }), g.area), null); if (!obj) return false;
  g.carry = { obj, key, path: path_, t: 0, x: a.x, y: a.y, z: a.z, yaw, clip: "", rate: 1, rateAt: 0 };
  if (carryPose(g, STAND)) return true;
  g.carry = null; quiet(() => WorldObject.destroy(key)); return false;
}
/** เดินตามรอยที่บันทึก: ตำแหน่ง ทิศของตัว และการหยุด ตรงตามเวลา · ขาก้าวช้าเร็วตามความเร็วจริงตอนนั้น */
function tickCarry(w, dt) {
  const c = w.g.carry; if (!c || w.paused || w.over) return;
  c.t = Math.min(c.path.T, c.t + dt); Object.assign(c, P.atTime(c.path, c.t));
  tryDo("move guide", () => { c.obj.position = vec({ x: c.x, y: c.y, z: c.z + cfg.wand.up }); c.obj.rotation = quat(c.yaw); });
  if (c.t >= c.path.T) { w.over = true; carryPose(w.g, STAND); return; }
  const gait = GAITS.find(([id]) => id === cfg.wand.gait) || GAITS[0], v = P.speedAt(c.path, c.t), go = v > (c.clip === STAND ? 25 : 12);
  const clip_ = go ? gait[2] : STAND, rate = go ? Math.round(Math.max(0.5, Math.min(1.8, v / gait[3])) * 10) / 10 : 1;
  if (clip_ !== c.clip) { c.rateAt = now(); carryPose(w.g, clip_, rate); }
  else if (Math.abs(rate - c.rate) >= 0.3 && now() - c.rateAt > 1000) { c.rate = rate; c.rateAt = now(); tryDo("guide pace", () => w.g.char.playClip(clip_, { loop: true, rate })); }
}
function killGuide(g) { if (!g) return; quiet(() => g.label && g.label.destroy()); quiet(() => Light.destroy(`${g.key}-light`)); quiet(() => Character.destroy(g.key)); if (g.carry) quiet(() => WorldObject.destroy(g.carry.key)); g.carry = null; }
function setLabel(g, head, body) {
  const t = `{#e9c46a}${head}{#}\n${body}`; if (!g.label || g.text === t) return; g.text = t;
  tryDo("label text", () => g.label.setText(t));
}
function stationOff() { if (station) killGuide(station.g); station = null; }
function stationOn() {
  if (station || !cfg.on || !cfg.stand || now() < nextGuideAt) return;
  const g = makeGuide(cfg.stand, Math.random() < 0.5 ? "m" : "f"); if (!g) { nextGuideAt = now() + 60000; return; }
  station = { g, members: new Map(), startAt: 0, endAt: 0, draft: !ready(), seen: null };
  if (station.draft) draftLabel();
}
/** ยังตั้งจุดไม่ครบ: พี่ยืนให้เห็นตำแหน่ง แต่กด F ไม่ได้ · ป้ายบนหัวเห็นเฉพาะแอดมิน */
function draftLabel() {
  const s = station, to = all().filter(can), ids = to.map((p) => p.id).join();
  if (s.seen !== ids && s.g.label) { s.seen = ids; tryDo("label audience", () => s.g.label.update({ showTo: to })); }
  setLabel(s.g, "ยังตั้งไม่ครบ", `ขาด: ${missing().join(", ")}`);
}
function joinStation(p) {
  const s = station; if (!s || s.draft) return;
  const key = charKey(p);
  if (s.members.has(p.id)) { s.members.delete(p.id); notify(p, "ออกจากกลุ่มแล้ว"); return tickStation(); }
  if (!isNew(p, key)) return notify(p, "เรือนี้สำหรับเด็กปี 1 ที่เพิ่งมาถึง", false);
  if (walkOfPlayer(p.id) || boatOfPlayer(p.id)) return;
  if (s.members.size >= cfg.seats.length) return notify(p, "กลุ่มนี้เต็มแล้ว รอพี่คนต่อไปแป๊บเดียวนะ", false);
  const t = now();
  if (!s.members.size) { s.startAt = t; s.endAt = t + cfg.waitSec * 1000; }
  else if (s.endAt - t < LATE_MS) s.endAt = Math.max(s.endAt, Math.min(t + LATE_MS, s.startAt + cfg.waitSec * 1000 + LATE_MAX_MS));
  s.members.set(p.id, key); tickStation();
}
function tickStation() {
  if (station && (!cfg.on || !cfg.stand || station.draft !== !ready())) { stationOff(); nextGuideAt = 0; }
  stationOn(); const s = station; if (!s) return;
  if (s.draft) return draftLabel();
  const t = now();
  for (const [id, key] of [...s.members]) { const p = byId(id); if (!p || charKey(p) !== key || distM(posOf(p), cfg.stand) > LEAVE_M) { s.members.delete(id); if (p) notify(p, "เดินออกห่าง ออกจากกลุ่มแล้ว"); } }
  const n = s.members.size, max = cfg.seats.length;
  if (!n) { s.startAt = s.endAt = 0; return setLabel(s.g, "คนนำทางปี 1", "กด F เพื่อไปฮอกวอตส์"); }
  if (n >= max || t >= s.endAt) return depart();
  setLabel(s.g, "รอเพื่อนร่วมทาง", `${n}/${max} คน · ออกใน ${Math.ceil((s.endAt - t) / 1000)} วิ\nกด F เพื่อร่วมกลุ่ม`);
}
function depart() {
  const s = station; station = null; nextGuideAt = now() + NEXT_GUIDE_MS;
  if (!startWalk(s.g, s.members, false)) { for (const id of s.members.keys()) { const p = byId(id); if (p) { setStage(s.members.get(id), "dock"); toDock(p); } } }
}

// ---------------------------------------------------------------------
// เดินไปท่าเรือ
// ---------------------------------------------------------------------
const lineCfg = (id) => cfg.lines[id] || {};
const textOf = (id, g) => lineCfg(id)[g] || lineOf(id)[g].text;
/** รอยเดินเต็มเส้น: จากจุดยืนรอ ต่อด้วยรอยที่บันทึก */
let walkCache = null;
const walkPath = () => walkCache || (walkCache = P.timed(cfg.stand, cfg.walk));
/** วางบทพูดตามเวลาเดินจริง · หน่วยใน plan: s = เวลา (วิ) x 100 */
function walkPlan(gender) {
  // พี่ผู้ชายทักว่า "นั่งรถไฟมาเหนื่อยไหม" เฉพาะตอนมีรถไฟจอดอยู่
  const path_ = walkPath(), total = Math.max(1, path_.T * 100);
  const ls = P.WALK.filter((id) => P.MUST.has(id) || lineCfg(id).on !== false).filter((id) => id !== "train" || gender !== "m" || trainState === "parked").map((id) => { const c = lineCfg(id); return { id, sec: lineOf(id)[gender].ms / 1000, pin: Number.isFinite(c.atM) ? P.timeAtDist(path_, c.atM * 100) * 100 : null }; });
  return { path: path_, total, m: Math.round(path_.dist / 100), sec: Math.round(path_.T), ...P.planLines(ls, total, 100) };
}
const metersAt = (pl, s_) => Math.round(P.distAt(pl.path, s_ / 100) / 100);
const walkOfPlayer = (id) => [...walks].find((w) => w.members.has(id)) || null;
function startWalk(g, members, test) {
  const plan = walkPlan(g.gender), w = { g, members: new Map(members), test, plan, queue: plan.list.slice(), i: 0, s: 0, busyUntil: 0, waiting: 0, skipWait: new Set(), lost: new Map(), phase: "walk", ask: 0, asked: new Map(), at: now() };
  setLabel(g, "ออกเดินทางแล้ว", "ตามแสงไม้กายสิทธิ์มาเลย");
  const ok = carryStart(g, plan.path) || tryDo("guide walk", () => { wandFor(g, ""); return g.char.moveAlong(P.simplify(plan.path.pts, 15, MAX_POINTS + 1).slice(1).map((q) => ({ x: q.x, y: q.y, z: q.z })), { speed: 130, loop: "once" }) !== false; }, false);   // สำรอง: เดินเองตามทาง ไม่มีจังหวะ
  if (!ok) { killGuide(g); return false; }
  walks.add(w);
  for (const [id, key] of w.members) { if (!test) setStage(key, "walk"); const p = byId(id); if (p) send(p, "pkboat:walk", { on: true, test }); }
  return true;
}
const walkers = (w) => [...w.members.keys()].map(byId).filter(Boolean);
function speak(w, id, only) {
  const l = lineOf(id)[w.g.gender], at = guidePos(w.g);
  w.busyUntil = now() + l.ms + 800; w.said = id;
  for (const p of only ? [only] : walkers(w)) send(p, "pkboat:say", { file: l.file, text: textOf(id, w.g.gender), ms: l.ms, name: w.g.name, gain: cfg.voice / 100, at: at ? { x: r1(at.x), y: r1(at.y), z: r1(at.z) } : null });
}
function dropWalker(w, id, silent) { w.members.delete(id); w.lost.delete(id); w.skipWait.delete(id); const p = byId(id); if (p && !silent) send(p, "pkboat:walk", { on: false }); }
function endWalk(w) { walks.delete(w); for (const id of [...w.members.keys()]) dropWalker(w, id); killGuide(w.g); }
function pauseWalk(w, on) { if (!!w.paused === on) return; w.paused = on; if (w.g.carry) { if (on) carryPose(w.g, STAND); return; } tryDo("guide pause", () => (on ? w.g.char.pause() : w.g.char.resume())); }
function tickWalk(w) {
  const t = now(), at = guidePos(w.g);
  for (const [id, key] of [...w.members]) { const p = byId(id); if (!p || charKey(p) !== key) dropWalker(w, id, !p); }
  if (!w.members.size || !at) return endWalk(w);
  const list = walkers(w), gpos = { x: at.x, y: at.y, z: at.z, areaId: w.g.area };
  for (const p of list) send(p, "pkboat:npc", { x: r1(at.x), y: r1(at.y), z: r1(at.z), gain: cfg.voice / 100 });
  if (w.phase === "walk") {
    // ระยะที่เดินมาแล้ว (หยุดรอเพื่อน = บทหยุดด้วย)
    w.s = w.over ? w.plan.total : w.g.carry ? w.g.carry.t * 100 : Math.max(w.s, P.timeNear(w.plan.path, at, w.s / 100) * 100);
    // มีคนตามไม่ทัน = รอ ไม่เกิน 30 วิ · คนที่เดินนำหน้าไม่นับ
    const end = dockSpot(), behind = list.filter((p) => { const q = posOf(p), d = distM(q, gpos); if (d <= FAR_M) { w.skipWait.delete(p.id); w.lost.delete(p.id); return false; } return !(q && P.dist3(q, end) < P.dist3(at, end) && d < 80); });
    for (const p of behind) { const a = w.lost.get(p.id) || t; w.lost.set(p.id, a); if (t - a > LOST_MS) { notify(p, "หลงทางนานแล้ว พาไปท่าเรือให้เลยนะ"); skipWalk(p); } }
    if (!walks.has(w)) return;
    const hold = behind.filter((p) => w.members.has(p.id) && !w.skipWait.has(p.id));
    if (!hold.length) { w.waiting = 0; pauseWalk(w, false); }
    else if (!w.waiting) { w.waiting = t; pauseWalk(w, true); for (const p of hold) notify(p, "พี่หยุดรออยู่ ตามแสงมานะ"); }
    else if (t - w.waiting > WAIT_MAX_MS) { for (const p of hold) w.skipWait.add(p.id); w.waiting = 0; pauseWalk(w, false); }
    if (w.over) arrive(w);
  }
  if (t < w.busyUntil) return;
  const q = w.queue[w.i];
  if (q && (w.phase === "dock" || w.s >= q.s)) {
    w.i++;
    if (w.phase === "dock" && !P.MUST.has(q.id)) return tickWalk(w);      // ถึงท่าเรือแล้ว ตัดเรื่องเล่าที่เหลือ
    speak(w, q.id);
    if (q.id === "ask") { w.ask = t + lineOf("ask")[w.g.gender].ms + ASK_MS; for (const p of list) send(p, "pkboat:ask", { ms: w.ask - t }); }
    return;
  }
  if (w.phase === "dock" && !w.final) { w.final = true; speak(w, "boat"); return; }
  if (w.phase === "dock" && (w.test ? w.final : t - w.dockAt > 20000 && !list.some((p) => distM(posOf(p), dockSpot()) < DOCK_M && stageOf(charKey(p)) === "dock" && !boatOfPlayer(p.id)))) endWalk(w);
  else if (w.phase === "dock" && t - w.dockAt > 240000) endWalk(w);
}
function arrive(w) {
  w.phase = "dock"; w.dockAt = now(); if (!w.g.carry) pose(w.g); setLabel(w.g, "ถึงท่าเรือแล้ว", "รอเรือแล้วกด F เพื่อขึ้น");
  for (const [id, key] of w.members) { const p = byId(id); if (!p) continue; if (!w.test && stageOf(key) === "walk") setStage(key, "dock"); send(p, "pkboat:walk", { on: false, keep: true }); }
}
function skipWalk(p) {
  const w = walkOfPlayer(p.id); if (!w || w.phase !== "walk") return;
  const key = w.members.get(p.id); dropWalker(w, p.id); if (!w.test) setStage(key, "dock");
  toDock(p); if (!w.members.size) endWalk(w);
}
function answer(p, house) {
  const w = walkOfPlayer(p.id); if (!w || !w.ask || now() > w.ask + 1500 || w.asked.has(p.id) || !HOUSES.includes(house)) return;
  w.asked.set(p.id, house); const was = w.busyUntil, wasSaid = w.said; speak(w, house, p); w.busyUntil = Math.max(was, w.busyUntil); w.said = wasSaid;
}

// ---------------------------------------------------------------------
// เรือ
// ---------------------------------------------------------------------
const boats = new Set(); let dockBoat = null, callBlocked = false, trail = {};
const boatOfPlayer = (id) => [...boats].find((b) => b.seats.some((s) => s && s.id === id)) || null;
let routeCache = null;
const routePath = () => routeCache || (routeCache = P.smooth([cfg.dock, ...cfg.route], cfg.dock.z));
const seatAt = (i) => { const s = cfg.seats[i], v = P.toMesh(s, cfg.fwd); return { offset: { x: r1(v.x), y: r1(v.y), z: r1(v.z) }, yaw: r1(P.wrap(s.yaw - cfg.fwd)), pose: posePath() }; };
const posePath = () => { const n = (POSES.find(([id]) => id === cfg.pose) || POSES[0])[2]; return `${SIT}${n}.${n}`; };
function makeBoat(at, yaw, tag) {
  const key = `${RES}-${tag}-${++seq}`, model = (BOATS.find(([id]) => id === cfg.boat) || BOATS[0])[2], area = cfg.dock.areaId;
  const obj = tryDo("boat", () => inArea(WorldObject.create(key, model, { x: at.x, y: at.y, z: at.z, yaw: yaw + cfg.fwd, collision: false, streamRange: 60000 }), area), null);
  if (!obj) return null;
  const b = { key, obj, area, x: at.x, y: at.y, z: at.z, yaw, seats: Array(cfg.seats.length).fill(null) };
  hangLantern(b); return b;
}
function hangLantern(b) {
  for (const k of ["lan", "lit"]) { quiet(() => (k === "lan" ? WorldObject : Light).destroy(`${b.key}-${k}`)); }
  const l = cfg.lantern; if (!l.on) return;
  const v = P.toMesh(l, cfg.fwd), at = { x: b.x, y: b.y, z: b.z };
  tryDo("boat lantern", () => {
    const o = inArea(WorldObject.create(`${b.key}-lan`, MOON, { ...at, yaw: 0, scale: l.scale, collision: false, streamRange: 30000, material: HAT_MAT }), b.area); if (!o) throw new Error("create refused");
    for (const [n, tex] of Object.entries(MOON_SKIN)) tryDo(`lantern ${n}`, () => o.setMaterialParam(0, n, tex));
    if (o.attachTo(b.obj, { x: v.x, y: v.y, z: v.z }, { pitch: 0, yaw: P.wrap(l.yaw - cfg.fwd), roll: 0 }) === false) throw new Error("attach refused");
  });
  tryDo("boat light", () => { const o = inArea(Light.create(`${b.key}-lit`, "point", { ...at, ...GLOW, radius: 900, intensity: l.power }), b.area); o.attachTo(b.obj, { x: v.x, y: v.y, z: v.z + 15 }); });
}
function killBoat(b) {
  if (!b) return; boats.delete(b); if (dockBoat === b) dockBoat = null;
  for (const s of b.seats) if (s) { const p = byId(s.id); if (p) send(p, "pkboat:ride", { on: false }); }
  quiet(() => Light.destroy(`${b.key}-lit`)); quiet(() => WorldObject.destroy(`${b.key}-lan`)); quiet(() => WorldObject.destroy(b.key));
}
/** ขยับเรือ + โคลงเบา ๆ ตามน้ำ */
function place(b) {
  const t = now() / 1000, pos = { x: b.x, y: b.y, z: b.z + Math.sin(t * 1.1) * 3 };
  tryDo("move boat", () => { b.obj.position = vec(pos); const a = P.toMesh({ x: Math.sin(t * 0.9) * 1.2, y: Math.sin(t * 0.7 + 1) * 1.8, z: 0 }, cfg.fwd); b.obj.rotation = quat(b.yaw + cfg.fwd, a.x, a.y); });
}
const waiting = (m = DOCK_M) => { const d = dockSpot(); return d ? all().filter((p) => stageOf(charKey(p)) === "dock" && !boatOfPlayer(p.id) && isNew(p) && distM(posOf(p), d) < m) : []; };
function callBoat(test) {
  if (dockBoat || !boatOk()) return null;
  dropSample();
  const path_ = routePath(), d = cfg.dock, q = P.along(path_, Math.min(2500, path_.total)), b = makeBoat(q, d.yaw, "boat"); if (!b) return null;
  Object.assign(b, { phase: "in", at: now(), from: { x: q.x, y: q.y }, firstAt: 0, idleAt: now() + ARRIVE_MS, test: !!test });
  boats.add(b); dockBoat = b; return b;
}
function seat(b, p) {
  const i = b.seats.indexOf(null); if (i < 0) return false;
  const s = seatAt(i); send(p, "pkboat:flash", {});
  if (tryDo("seat player", () => p.attachTo(b.obj, s), false) === false) { notify(p, "ขึ้นเรือไม่ได้ ลงจากไม้กวาดหรือพาหนะก่อนนะ", false); return false; }
  b.seats[i] = { id: p.id, key: charKey(p) }; if (!b.firstAt) b.firstAt = now(); return true;
}
const aboard = (b) => b.seats.filter(Boolean);
function board(p) {
  const mine = boatOfPlayer(p.id), key = charKey(p);
  if (mine) {
    if (mine.phase !== "wait" || mine.test) return;
    mine.seats[mine.seats.findIndex((s) => s && s.id === p.id)] = null; const d = dockSpot();
    tryDo("leave boat", () => p.detach({ x: d.x, y: d.y, z: d.z, yaw: yawTo(d, cfg.dock) }));
    if (!aboard(mine).length) { mine.firstAt = 0; mine.idleAt = now(); }
    return;
  }
  if (!isNew(p, key)) return notify(p, "เรือนี้สำหรับเด็กปี 1 ที่เพิ่งมาถึง", false);
  if (!dockSpot() || distM(posOf(p), dockSpot()) > DOCK_M) return;
  const w = walkOfPlayer(p.id); if (w && w.phase === "walk") { dropWalker(w, p.id); }   // เดินนำมาถึงก่อนพี่
  if (stageOf(key) !== "dock") setStage(key, "dock");
  if (!dockBoat) { callBlocked = false; if (ready() && callBoat()) notify(p, "เรือกำลังมารับแล้ว"); return; }
  if (dockBoat.phase !== "wait" || dockBoat.test) return notify(p, "รอเรือเข้าเทียบท่าแป๊บนึงนะ", false);
  if (!seat(dockBoat, p)) { if (!dockBoat.seats.includes(null)) notify(p, "ลำนี้เต็มแล้ว รอลำต่อไปนะ", false); }
}
function leaveDock(b) {
  b.phase = "sail"; b.s = 0; b.v = 0; b.sailAt = now(); b.path = routePath(); dockBoat = dockBoat === b ? null : dockBoat;
  for (const s of aboard(b)) { if (!b.test) setStage(s.key, "ride"); const p = byId(s.id); if (p) { const w = walkOfPlayer(s.id); if (w) dropWalker(w, s.id); send(p, "pkboat:ride", { on: true, night: cfg.night }); } }
}
function tickBoat(b, dt) {
  const t = now(), d = cfg.dock;
  for (let i = 0; i < b.seats.length; i++) { const s = b.seats[i]; if (!s) continue; const p = byId(s.id); if (!p || charKey(p) !== s.key) { b.seats[i] = null; if (p) { send(p, "pkboat:ride", { on: false }); quiet(() => p.detach()); } } }
  if (!d) return killBoat(b);
  if (b.phase === "in") {
    const f = Math.min(1, (t - b.at) / ARRIVE_MS), e = 1 - (1 - f) ** 3; b.x = b.from.x + (d.x - b.from.x) * e; b.y = b.from.y + (d.y - b.from.y) * e; b.z = d.z;
    if (f >= 1) b.phase = "wait";
  } else if (b.phase === "wait") {
    const n = aboard(b).length;
    if (n) { const left = waiting(60).length; if (n >= b.seats.length || !left || t - b.firstAt > LAST_CALL_MS) { if (!b.goAt) b.goAt = t + 1500; if (t >= b.goAt) leaveDock(b); } else b.goAt = 0; }
    else { b.goAt = 0; if (t - b.idleAt > IDLE_MS) { callBlocked = true; return killBoat(b); } }
  } else if (b.phase === "sail") {
    if (!aboard(b).length) return killBoat(b);
    const left = b.path.total - b.s, want = Math.min(cfg.boatSpeed, Math.max(60, Math.sqrt(2 * 60 * left))); b.v = Math.min(want, b.v + 90 * dt); b.s += b.v * dt;
    const q = P.along(b.path, b.s), ahead = P.along(b.path, b.s + 250);
    b.x = q.x; b.y = q.y; b.z = d.z; if (left > 260) b.yaw = P.turnTo(b.yaw, yawTo(q, ahead), 30 * dt);
    const ts = cfg.titleS == null ? 0.55 : cfg.titleS;
    if (!b.titled && b.s >= ts * b.path.total) { b.titled = true; for (const s of aboard(b)) { const p = byId(s.id); if (p) send(p, "pkboat:title", { title: cfg.title, sub: cfg.sub }); } }
    if (b.s >= b.path.total - 5) return land(b);
  } else if (b.phase === "done") { if (t > b.goneAt) return killBoat(b); }
  place(b);
}
function land(b) {
  b.phase = "done"; b.goneAt = now() + 4000; const l = cfg.land;
  aboard(b).forEach((s, i) => {
    const p = byId(s.id); if (!p) return; const r = (((l.yaw || 0) + 90) * Math.PI) / 180, o = (i - 1.5) * 70;
    send(p, "pkboat:flash", {}); send(p, "pkboat:ride", { on: false });
    tryDo("land player", () => p.detach({ x: l.x + Math.cos(r) * o, y: l.y + Math.sin(r) * o, z: l.z, yaw: l.yaw || 0 }));
    if (!b.test) { people.done[s.key] = { at: now(), name: nameOf(p) }; delete people.again[s.key]; setStage(s.key, ""); log("boatArrive", p, {}); console.log(`[${RES}] ${nameOf(p)} arrived`); }
    guideTo(p);
  });
  b.seats.fill(null); refreshAdmin();
}
/** จุดลงทะเบียนคัดสรร: แอดมินตั้งเอง หรืออ่านจากระบบคัดสรรบ้าน */
function targetOf() {
  if (cfg.target) return cfg.target;
  try { const q = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "..", "Portkey_Dormitory", "config.json"), "utf8").replace(/^\uFEFF/, "")).points.register; return q && Number.isFinite(Number(q.x)) ? { x: +q.x, y: +q.y, z: +q.z, areaId: q.areaId || "Overland" } : null; } catch { return null; }
}
function guideTo(p) { const q = targetOf(); if (q && !(houseOf(p) && !can(p))) send(p, "pkboat:guide", { x: q.x, y: q.y, z: q.z, via: cfg.via.map((v) => ({ x: v.x, y: v.y, z: v.z })) }); }

// ---------------------------------------------------------------------
// รอบการทำงาน
// ---------------------------------------------------------------------
const spotSent = new Map(), strayAt = new Map();
function spotsFor(p) {
  const key = charKey(p), out = { guide: null, boat: null }, at = posOf(p); if (!at || !ready()) return out;
  const inWalk = walkOfPlayer(p.id), mine = boatOfPlayer(p.id);
  if (mine) { if (mine.phase === "wait" && !mine.test) out.boat = { x: r1(at.x), y: r1(at.y), z: r1(at.z), r: 99, text: `ลงจากเรือ · ${aboard(mine).length}/${mine.seats.length}` }; return out; }
  if (station && !station.draft && !inWalk && distM(at, cfg.stand) < 30) out.guide = { x: cfg.stand.x, y: cfg.stand.y, z: cfg.stand.z, r: JOIN_M, text: station.members.has(p.id) ? "ออกจากกลุ่ม" : "ไปฮอกวอตส์กับพี่" };
  const d = dockSpot();
  if (isNew(p, key) && distM(at, d) < 40) {
    const b = dockBoat && !dockBoat.test ? dockBoat : null;
    if (b && b.phase === "wait") out.boat = { x: d.x, y: d.y, z: d.z, r: BOARD_M, text: `ขึ้นเรือ · ${aboard(b).length}/${b.seats.length}` };
    else if (!b && (callBlocked || stageOf(key) !== "dock") && !dockBoat && (!inWalk || inWalk.phase === "dock")) out.boat = { x: d.x, y: d.y, z: d.z, r: BOARD_M, text: "เรียกเรือ" };
  }
  return out;
}
/** หลุดเกมกลางทาง (เดินหรืออยู่บนเรือ) = กลับมาเริ่มที่ท่าเรือ */
function restore(p, key) {
  const st = stageOf(key); if (st !== "walk" && st !== "ride") return strayAt.delete(p.id);
  if (walkOfPlayer(p.id) || boatOfPlayer(p.id) || !posOf(p)) return strayAt.delete(p.id);
  const a = strayAt.get(p.id) || now(); strayAt.set(p.id, a);
  if (now() - a < RESTORE_MS || !boatOk()) return undefined;
  strayAt.delete(p.id); setStage(key, "dock");
  if (isNew(p, key) && toDock(p)) notify(p, "พากลับมาที่ท่าเรือ รอเรือมารับได้เลย");
  return undefined;
}
function slowTick() {
  tickStation();
  for (const w of [...walks]) tickWalk(w);
  const near = ready() ? waiting() : [];
  if (!near.length) callBlocked = false;
  else if (!dockBoat && !callBlocked) callBoat();
  const list = all(), live = new Set(list.map((p) => p.id));
  for (const p of list) {
    const key = charKey(p); restore(p, key);
    const s = JSON.stringify(spotsFor(p)); if (spotSent.get(p.id) !== s) { spotSent.set(p.id, s); send(p, "pkboat:spots", JSON.parse(s)); }
  }
  for (const m of [spotSent, strayAt]) for (const id of m.keys()) if (!live.has(id)) m.delete(id);
  if (sample && now() > sample.until) dropSample();
}
let lastStep = now();
function fastTick() { const t = now(), dt = Math.min(0.5, (t - lastStep) / 1000); lastStep = t; for (const b of [...boats]) tickBoat(b, dt); for (const w of [...walks]) if (w.phase === "walk") tickCarry(w, dt); tickRecs(t); }

// ---------------------------------------------------------------------
// บันทึกเส้นทางจากการเดินหรือบินจริงของแอดมิน
// ---------------------------------------------------------------------
const recs = new Map(), REC_MAX = 20000, REC_SEC = 900;                          // รหัสผู้เล่น → { list, pts, m, mark, t0 }
const REC_NAME = { walk: "ทางเดิน", route: "เส้นทางเรือ" };
const stepOf = (q, ms) => ({ x: r1(q.x), y: r1(q.y), z: r1(q.z), yaw: r1(q.yaw), t: Math.round(ms) / 1000, areaId: q.areaId });
const spotOf = (q) => ({ x: r1(q.x), y: r1(q.y), z: r1(q.z), areaId: q.areaId });
function recEnd(id, text, ok) { const p = byId(id); recs.delete(id); if (p) { send(p, "pkboat:rec", { on: false }); if (text) notify(p, text, ok); } refreshAdmin(); }
function tickRecs(t) {
  for (const [id, r] of [...recs]) {
    const p = byId(id); if (!p) { recs.delete(id); continue; }
    const q = posOf(p); if (!q) continue;
    const last = r.pts[r.pts.length - 1], far = distM(q, last);
    if (far > 40) { recEnd(id, "หยุดบันทึกแล้ว เพราะคุณวาร์ปหรือเปลี่ยนแผนที่ · ของเดิมยังอยู่", false); continue; }
    if (r.list === "walk") r.pts.push(stepOf(q, t - r.t0));           // ทุก 0.1 วิ เก็บการหยุดและการหันด้วย
    else if (far >= 0.4) r.pts.push(spotOf(q));
    const gone = distM(q, r.mark); if (gone >= 0.4) { r.m += gone; r.mark = q; }
    { if (r.pts.length > REC_MAX || t - r.t0 > REC_SEC * 1000) { recEnd(id, "บันทึกนานเกินไป หยุดแล้ว · ของเดิมยังอยู่", false); continue; } }
    if (t - r.sent >= 500) { r.sent = t; send(p, "pkboat:rec", { on: true, name: REC_NAME[r.list], m: Math.round(r.m), sec: Math.round((t - r.t0) / 1000) }); }
  }
}

// ---------------------------------------------------------------------
// รถไฟด่วนฮอกวอตส์ (ของเกม) จอดที่ชานชาลาตามเวลาในเกม
// ---------------------------------------------------------------------
let trainMine = false, trainState = "off", trainAt = "";
const clockNow = () => { const h = typeof World !== "undefined" && World ? Number(World.hour) : NaN; return Number.isFinite(h) ? h + (Number(World.minute) || 0) / 60 : null; };
/** อยู่ในช่วงเวลาที่รถไฟจอดไหม (ข้ามเที่ยงคืนได้) · อ่านเวลาเกมไม่ได้ = จอดตลอด */
function trainDue() {
  const h = clockNow(), a = cfg.trainFrom, b = cfg.trainTo; if (!cfg.on || !cfg.train) return false;
  return cfg.trainAlways || h === null || a === b || (a < b ? h >= a && h < b : h >= a || h < b);
}
function trainTick() {
  tryDo("train sounds", muteTrain);
  const x = typeof World !== "undefined" && World ? World.hogwartsExpress : null; if (!x) { trainState = "unsupported"; return; }
  tryDo("train", () => {
    const out = !!(x.get() || {}).spawned;
    if (trainDue()) {
      const want = String(cfg.trainShift);
      if (!out || (trainMine && trainAt !== want)) {
        const st = cfg.trainShift ? (x.stops || []).find((q) => q.id === "hogsmeade") : null, len = Number(x.length) || 0;
        trainMine = x.spawn(st && len ? Math.min(1, Math.max(0, st.t + cfg.trainShift / len)) : "hogsmeade") !== false; trainAt = want;
      }
      trainState = out || trainMine ? "parked" : "refused";
    } else { if (out && (trainMine || trainState === "parked")) x.despawn(); trainMine = false; trainState = cfg.on && cfg.train ? "away" : "off"; }
  });
}
/** ปิดเสียงรถไฟทั้งเซิร์ฟ · รายการนี้ใช้ร่วมกับ resource อื่น จึงเพิ่ม/ลบเฉพาะชื่อของรถไฟ */
let muteState = "";
function muteTrain() {
  const a = typeof Audio !== "undefined" ? Audio : null; if (!a || typeof a.setMutedEvents !== "function") { muteState = "ไม่รองรับ"; return; }
  const cur = (Array.isArray(a.mutedEvents) ? a.mutedEvents : []).map((v) => String(v).toLowerCase()), has = TRAIN_SOUNDS.filter((n) => cur.includes(n));
  if (cfg.trainMute) {
    if (has.length < TRAIN_SOUNDS.length) { const list = [...new Set([...cur, ...TRAIN_SOUNDS])]; if (list.length > 64) { muteState = "รายการปิดเสียงเต็ม"; return; } a.setMutedEvents(list); }
    muteState = "ปิดอยู่";
  } else { if (has.length && muteState !== "เปิดอยู่") a.setMutedEvents(cur.filter((n) => !TRAIN_SOUNDS.includes(n))); muteState = "เปิดอยู่"; }
}
const hhmm = (h) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`;
function trainText() {
  const h = clockNow(), sp = typeof World !== "undefined" && World && Number.isFinite(Number(World.timeScale)) ? Number(World.timeScale) : 1;
  if (trainState === "parked") return cfg.trainAlways || h === null ? "จอดอยู่ (จอดตลอด)" : `จอดอยู่ ถึง ${hhmm(cfg.trainTo)}`;
  if (trainState === "away") return `ยังไม่มา · มาตอน ${hhmm(cfg.trainFrom)}${h === null || !(sp > 0) ? "" : ` (อีกราว ${Math.ceil((((cfg.trainFrom - h + 24) % 24) * 60) / sp / 60)} นาทีจริง)`}`;
  return { off: "ปิด", refused: "เกมไม่ยอมให้จอด", unsupported: "ไม่รองรับ" }[trainState] || trainState;
}

// ---------------------------------------------------------------------
// เรือตัวอย่างของแอดมิน (จัดโคม ที่นั่ง ความสูง)
// ---------------------------------------------------------------------
let sample = null;
function dropSample() { if (!sample) return; const s = sample; sample = null; for (const k of s.dolls) quiet(() => Character.destroy(k)); killBoat(s.b); }
function showSample() {
  if (!cfg.dock || dockBoat) return false; dropSample();
  const b = makeBoat(cfg.dock, cfg.dock.yaw, "sample"); if (!b) return false;
  sample = { b, dolls: [], until: now() + 600000 };
  cfg.seats.forEach((_, i) => tryDo("doll", () => {
    const key = `${b.key}-doll-${i}`, id = GUIDES[i % 2 ? "f" : "m"].find((x) => typeof Character.isAllowed !== "function" || Character.isAllowed(x)); if (!id) return;
    const c = inArea(Character.create(key, id, { x: b.x, y: b.y, z: b.z + 50 }), b.area); sample.dolls.push(key); const s = seatAt(i); c.attachTo(b.obj, { ...s, offset: { ...s.offset, z: s.offset.z + BODY_MID } });   // หุ่นยึดกลางตัว ผู้เล่นยึดที่เท้า
  }));
  return true;
}

// ---------------------------------------------------------------------
// จากเครื่องผู้เล่น
// ---------------------------------------------------------------------
Events.onClient("pkboat:hello", (p) => { spotSent.delete(p.id); const b = boatOfPlayer(p.id); if (b && b.phase === "sail") send(p, "pkboat:ride", { on: true, night: cfg.night }); });
Events.onClient("pkboat:press", (p, raw) => { const d = parseD(raw); if (d.what === "guide") { if (station && distM(posOf(p), cfg.stand) <= JOIN_M + 2) joinStation(p); } else if (d.what === "boat") board(p); });
Events.onClient("pkboat:skip", (p) => skipWalk(p));
Events.onClient("pkboat:house", (p, raw) => answer(p, String(parseD(raw).house || "")));
Events.onClient("pkboat:trail", (p, raw) => { const m = clip(parseD(raw).mode, 12); trail = { mode: m, at: now(), name: nameOf(p) }; console.log(`[${RES}] guide trail for ${nameOf(p)}: ${m}`); });
Events.on("characterMoveEnded", (c, reason) => { for (const w of walks) if (c && w.g.char && c.id === w.g.char.id && w.phase === "walk") { if (reason !== "finished" && reason !== "completed" && reason !== "arrived" && reason !== "end") console.log(`[${RES}] guide walk ended: ${reason}`); w.over = true; } });
Events.on("playerDetached", (p, obj, reason) => {
  if (reason === "script" || reason === "disconnect" || !p) return;
  const b = boatOfPlayer(p.id); if (!b) return;
  const i = b.seats.findIndex((s) => s && s.id === p.id); b.seats[i] = null; send(p, "pkboat:ride", { on: false });   // ตายหรือโดนวาร์ปออก: รอบหน้า restore() พากลับท่าเรือ
});

// ---------------------------------------------------------------------
// /checkboat
// ---------------------------------------------------------------------
const checks = new Map();
Events.on("chatCommand", (p, message, command) => {
  if (String(command || "").toLowerCase() !== "checkboat") return;
  const key = charKey(p), miss = missing(), at = posOf(p), w = walkOfPlayer(p.id);
  say(p, `Portkey_Boat v${VERSION} · ${cfg.on ? "เปิด" : "ปิด"}${miss.length ? ` · ยังขาด: ${miss.join(", ")}` : " · จุดครบ"}`);
  say(p, `คุณ: ${isNew(p, key) ? "เด็กใหม่ นั่งเรือได้" : people.done[key] ? "เคยนั่งเรือแล้ว" : `มีบ้านแล้ว (${houseOf(p)})`}${stageOf(key) ? ` · ค้างอยู่ช่วง ${stageOf(key)}` : ""}${cfg.stand ? ` · ห่างพี่พรีเฟ็ค ${Number.isFinite(distM(at, cfg.stand)) ? Math.round(distM(at, cfg.stand)) + " ม." : "คนละแผนที่"}` : ""}`);
  say(p, `พี่ที่สถานี: ${station ? station.draft ? "ยืนให้ดูตำแหน่ง (จุดยังไม่ครบ)" : `${station.g.body} รออยู่ ${station.members.size}/${cfg.seats.length}` : "ไม่มี"} · กำลังเดิน ${walks.size} กลุ่ม${w ? ` · กลุ่มคุณเดินแล้ว ${metersAt(w.plan, w.s)}/${w.plan.m} ม.` : ""} · เรือ ${boats.size} ลำ${dockBoat ? ` (ที่ท่า: ${dockBoat.phase})` : ""}`);
  if (walkOk()) { const pl = walkPlan("m"); say(p, `ทางเดิน ${pl.m} ม. ${pl.sec} วิ หยุด ${pl.path.stops} ครั้ง · พูด ${pl.list.length + 1} ประโยค · เงียบนานสุด ${pl.gap} วิ${pl.more ? ` · ควรอัดเพิ่ม ${pl.more} ประโยค` : ""}${pl.dropped.length ? ` · ทางสั้น ตัดออก ${pl.dropped.length}` : ""}`); }
  say(p, `รถไฟ: ${trainText()} · เสียงรถไฟ: ${muteState} · เวลาเกม ${clockNow() === null ? "?" : hhmm(clockNow())}`);
  say(p, `เสียงพูด ${cfg.voice}% · ท่าเดิน: ${(GAITS.find(([id]) => id === cfg.wand.gait) || GAITS[0])[1]} · จุดลงทะเบียน: ${targetOf() ? (cfg.target ? "ตั้งเอง" : "จากระบบคัดสรรบ้าน") : "ไม่พบ"} · นำทางล่าสุด: ${trail.mode ? `${trail.mode === "gold" ? "แสงทอง" : "ป้ายบอกระยะ"} (${trail.name})` : "ยังไม่มี"}`);
  send(p, "pkboat:check", {}); clearTimeout(checks.get(p.id));
  checks.set(p.id, setTimeout(() => { checks.delete(p.id); say(p, "เครื่องคุณ: ไม่ตอบ (ออกเกมแล้วเข้าใหม่)"); }, 4000));
});
Events.onClient("pkboat:checked", (p, raw) => {
  if (!checks.has(p.id)) return; clearTimeout(checks.get(p.id)); checks.delete(p.id); const d = parseD(raw);
  say(p, `เครื่องคุณ: v${clip(d.v, 10)} · หน้าจอ ${d.hud ? "OK" : "ยังไม่เปิด"} · เสียง ${d.audio === false ? "เล่นไม่ได้" : "OK"} · แสงทอง ${d.guide ? "รองรับ" : "ไม่รองรับ"}`);
});

// ---------------------------------------------------------------------
// หน้า ⛵ รับเด็กใหม่ ในเมนู ADMIN
// ---------------------------------------------------------------------
const err = (e) => ({ error: e });
const refreshAdmin = () => { quiet(() => host() && host().refreshPage(PAGE_ID)); };
function pageState(p) {
  if (!can(p)) return null;
  const at = posOf(p), d = (q) => { const m = distM(at, q); return q && Number.isFinite(m) ? Math.round(m) : null; }, pl = walkOk() ? walkPlan("m") : null;
  return {
    version: VERSION, missing: missing(), ready: ready(), maxPoints: MAX_POINTS, sample: !!sample, train: trainState, trainText: trainText(), rec: recs.has(p.id) ? recs.get(p.id).list : "", target: targetOf() ? (cfg.target ? "set" : "auto") : "",
    cfg: { on: cfg.on, train: cfg.train, night: cfg.night, waitSec: cfg.waitSec, boatSpeed: cfg.boatSpeed, boat: cfg.boat, fwd: cfg.fwd, pose: cfg.pose, seats: cfg.seats, lantern: cfg.lantern, wand: cfg.wand, voice: cfg.voice, trainAlways: cfg.trainAlways, trainFrom: cfg.trainFrom, trainTo: cfg.trainTo, trainShift: cfg.trainShift, trainMute: cfg.trainMute, title: cfg.title, sub: cfg.sub, titleS: cfg.titleS, looks: { m: !!cfg.looks.m, f: !!cfg.looks.f } },
    d: { stand: d(cfg.stand), dock: d(cfg.dock), land: d(cfg.land), target: d(targetOf()) }, route: cfg.route.map(d), via: cfg.via.map(d),
    plan: pl && { m: pl.m, sec: pl.sec, stops: pl.path.stops, gap: pl.gap, more: pl.more, dropped: pl.dropped, at: Object.fromEntries(pl.list.map((x) => [x.id, metersAt(pl, x.s)])) },
    ride: boatOk() ? { m: Math.round(routePath().total / 100), sec: Math.round(routePath().total / cfg.boatSpeed) } : null,
    lines: LINES.map((l) => ({ id: l.id, m: textOf(l.id, "m"), f: textOf(l.id, "f"), must: P.MUST.has(l.id) || HOUSES.includes(l.id), walk: P.WALK.includes(l.id), on: lineCfg(l.id).on !== false, pin: Number.isFinite(lineCfg(l.id).atM) })),
    boats: BOATS.map(([id, n]) => [id, n]), glows: GLOWS.map(([id, n]) => [id, n]), gaits: GAITS.map(([id, n]) => [id, n]), poses: POSES.map(([id, n]) => [id, n]),
    players: all().map((o) => { const k = charKey(o); return { id: o.id, name: nameOf(o), isNew: isNew(o, k), stage: boatOfPlayer(o.id) ? "ride" : stageOf(k) }; }),
  };
}
const here = (a) => { const q = posOf(a); return q ? { x: r1(q.x), y: r1(q.y), z: r1(q.z), yaw: r1(q.yaw), areaId: q.areaId } : null; };
const NOPOS = "อ่านตำแหน่งของคุณไม่ได้";
const NUMS = { waitSec: [3, 120], boatSpeed: [100, 1500], voice: [10, 100], trainFrom: [0, 23], trainTo: [0, 23], trainShift: [-300, 300] };
const AXES = { dock: ["x", "y", "z", "yaw"], lantern: ["x", "y", "z", "yaw", "scale", "power"], seat: ["x", "y", "z", "yaw"], wand: ["tip", "x", "y", "z", "scale", "up", "power"] };
const guides = () => [...(station ? [station.g] : []), ...[...walks].map((w) => w.g)];
const listOf = (k) => (k === "route" ? cfg.route : k === "via" ? cfg.via : null);
/** ค่าเปลี่ยน: พี่ที่ยืนรอและเรือตัวอย่างขึ้นใหม่ตามค่าล่าสุด */
function changed(what) {
  routeCache = null; walkCache = null; save("config");
  if (what === "guide") { stationOff(); nextGuideAt = 0; }
  if (what === "boat" && sample) showSample();
  spotSent.clear();
}
const ADMIN = {
  set(a, d) {
    for (const [k, [lo, hi]] of Object.entries(NUMS)) if (d[k] !== undefined) { const n = Number(d[k]); if (d[k] === "" || !Number.isFinite(n) || n < lo || n > hi) return err(`ต้องเป็นตัวเลข ${lo}–${hi}`); cfg[k] = Math.round(n); }
    for (const k of ["on", "train", "night", "trainAlways", "trainMute"]) if (d[k] !== undefined) cfg[k] = !!d[k];
    if (d.title !== undefined) { const v = clip(d.title, 30); if (!v) return err("ใส่ข้อความก่อน"); cfg.title = v; }
    if (d.sub !== undefined) cfg.sub = clip(d.sub, 60);
    if (d.pose !== undefined && POSES.some(([id]) => id === d.pose)) cfg.pose = d.pose;
    if (d.boat !== undefined && BOATS.some(([id]) => id === d.boat)) cfg.boat = d.boat;
    if (d.glow !== undefined && GLOWS.some(([id]) => id === d.glow)) cfg.wand.glow = d.glow;
    if (d.gait !== undefined && GAITS.some(([id]) => id === d.gait)) cfg.wand.gait = d.gait;
    if (Number.isInteger(d.dir) && DIRS[d.dir]) cfg.wand.dir = d.dir;
    if (d.light !== undefined) cfg.wand.light = !!d.light;
    if (["glow", "dir", "light"].some((k) => d[k] !== undefined)) guides().forEach(dressHand);
    changed(d.boat !== undefined || d.pose !== undefined ? "boat" : ""); trainTick(); return "บันทึกแล้ว";
  },
  stand(a) { const q = here(a); if (!q) return err(NOPOS); cfg.stand = q; changed("guide"); return cfg.on ? "วางพี่พรีเฟ็คแล้ว · ต่อไปบันทึกทางเดิน" : "วางพี่พรีเฟ็คแล้ว · เปิดระบบก่อน พี่ถึงจะโผล่มา"; },
  rec(a, d) {
    const k = d.list, q = posOf(a), ref = k === "walk" ? cfg.stand : k === "route" ? cfg.dock : null; if (k !== "walk" && k !== "route") return err("ไม่รู้จักรายการนี้"); if (!q) return err(NOPOS);
    if (!ref) return err(k === "walk" ? "วางพี่พรีเฟ็คก่อน" : "วางเรือก่อน"); if (walkOfPlayer(a.id) || boatOfPlayer(a.id)) return err("หยุดทดสอบก่อน");
    const m = distM(q, ref), max = k === "walk" ? 10 : 60; if (m > max) return err(k === "walk" ? `ไปยืนใกล้พี่พรีเฟ็คก่อน (ไม่เกิน ${max} ม.)` : `ไปที่เรือก่อน (ไม่เกิน ${max} ม.)`);
    const t = now(); recs.set(a.id, { list: k, pts: k === "walk" ? [stepOf(q, 0)] : [spotOf(ref), spotOf(q)], m: 0, mark: q, t0: t, sent: 0 });
    return k === "walk" ? "⏺ กำลังบันทึก ปิดเมนูแล้วเดินเหมือนเป็นพี่พรีเฟ็คได้เลย" : "⏺ กำลังบันทึก ปิดเมนูแล้วขี่ไม้กวาดไปโรงเรือได้เลย";
  },
  recStop(a) {
    const r = recs.get(a.id); if (!r) return err("ไม่ได้บันทึกอยู่"); if (r.m < 3) return err("ยังเดินไม่ถึง 3 ม. เดินต่อก่อน หรือกดยกเลิก");
    const q = here(a), near = q && distM(q, r.pts[r.pts.length - 1]) < 40;
    if (r.list === "route") {
      if (near) r.pts.push(spotOf(q)); const pts = P.simplify(P.trimStart(r.pts, 800), 100, MAX_POINTS + 1, true).slice(1); if (!pts.length) return err("บันทึกไม่ได้ ลองใหม่อีกครั้ง");
      cfg.route = pts; recEnd(a.id); changed(); return `บันทึกเส้นทางเรือแล้ว ${Math.round(r.m)} ม.`;
    }
    if (near) r.pts.push(stepOf(q, now() - r.t0));
    const pts = P.packSteps(r.pts, cfg.stand); if (pts.length < 2) return err("บันทึกไม่ได้ ลองใหม่อีกครั้ง");
    cfg.walk = pts.map(({ areaId, ...v }) => v); recEnd(a.id); changed(); const w = walkPath();
    return `บันทึกทางเดินแล้ว ${Math.round(w.dist / 100)} ม. ${Math.round(w.T)} วิ หยุด ${w.stops} ครั้ง${w.fast > 250 ? " · มีช่วงที่คุณวิ่ง เด็กใหม่อาจตามไม่ทัน" : ""}`;
  },
  recCancel(a) { if (!recs.has(a.id)) return err("ไม่ได้บันทึกอยู่"); recEnd(a.id); return "ยกเลิกแล้ว · เส้นทางเดิมยังอยู่"; },
  hear(a, d) { const g = d.g === "f" ? "f" : "m", l = lineOf("follow")[g], q = posOf(a); send(a, "pkboat:say", { file: l.file, text: textOf("follow", g), ms: l.ms, name: GUIDE_NAME[g], gain: cfg.voice / 100, at: q && { x: q.x, y: q.y, z: q.z } }); return null; },
  add(a, d) {
    const l = listOf(d.list), q = here(a); if (!l) return err("ไม่รู้จักรายการนี้"); if (!q) return err(NOPOS);
    if (l.length >= MAX_POINTS) return err(`ปักได้ไม่เกิน ${MAX_POINTS} จุด`);
    const ref = cfg.dock; if (d.list !== "via" && !ref) return err("วางเรือก่อน");
    if (ref && d.list !== "via" && q.areaId !== ref.areaId) return err("ต้องอยู่แผนที่เดียวกัน");
    const last = l[l.length - 1] || (d.list === "via" ? null : ref), flat = d.list === "route";
    if (last && Math.hypot(last.x - q.x, last.y - q.y, flat ? 0 : last.z - q.z) < 100) return err("ใกล้จุดก่อนหน้าเกินไป (ห่างอย่างน้อย 1 ม.)");
    l.push({ x: q.x, y: q.y, z: q.z, areaId: q.areaId }); changed(); return `📍 ปักจุดที่ ${l.length} แล้ว`;
  },
  undo(a, d) { const l = listOf(d.list); if (!l || !l.length) return err("ไม่มีจุดให้ลบ"); l.pop(); changed(); return "ลบจุดล่าสุดแล้ว"; },
  clear(a, d) { const l = listOf(d.list); if (!l) return err("ไม่รู้จักรายการนี้"); l.length = 0; changed(); return "ล้างจุดแล้ว"; },
  dock(a) { const q = here(a); if (!q) return err(NOPOS); if (dockBoat) return err("มีเรือจริงจอดอยู่ รอเรือออกก่อน"); const r = (q.yaw * Math.PI) / 180; cfg.dock = { ...q, x: r1(q.x + Math.cos(r) * 300), y: r1(q.y + Math.sin(r) * 300), z: r1(q.z - 90) }; changed(); showSample(); return "วางเรือตัวอย่างข้างหน้าคุณแล้ว · เลื่อนให้พอดีน้ำ"; },
  sample(a) { if (sample) { dropSample(); return "เก็บเรือตัวอย่างแล้ว"; } if (!cfg.dock) return err("วางเรือก่อน"); return showSample() ? "เรือตัวอย่างจอดที่ท่าแล้ว (หายเองใน 10 นาที)" : err(dockBoat ? "มีเรือจริงจอดอยู่ รอเรือออกก่อน" : "สร้างเรือไม่ได้ ลองเปลี่ยนแบบเรือ"); },
  nudge(a, d) {
    const what = String(d.what || ""), i = Math.round(num(d.i, 0, 3, 0)), o = what === "seat" ? cfg.seats[i] : ["dock", "lantern", "wand"].includes(what) ? cfg[what] : null, v = num(d.v, -500, 500, 0);
    if (!o || !AXES[what].includes(d.k) || !v) return err("ปรับไม่ได้");
    if (what === "dock" && (d.k === "x" || d.k === "y")) { const r = ((o.yaw + (d.k === "y" ? 90 : 0)) * Math.PI) / 180; o.x = r1(o.x + Math.cos(r) * v); o.y = r1(o.y + Math.sin(r) * v); }   // หน้า-หลัง / ซ้าย-ขวา ตามหัวเรือ
    else if (d.k === "scale" || d.k === "power") o[d.k] = Math.round(num(o[d.k] + v, what === "wand" && d.k === "scale" ? 0.01 : 0.05, 20, 1) * 100) / 100;
    else if (["yaw", "pitch", "roll"].includes(d.k)) o[d.k] = r1(P.wrap(o[d.k] + v));
    else o[d.k] = r1(num(o[d.k] + v, what === "dock" ? -1e7 : -1000, what === "dock" ? 1e7 : 1000, 0));
    save("config"); routeCache = null;
    if (what === "wand") { if (d.k !== "up") guides().forEach(dressHand); } else if (sample) showSample();
    return null;
  },
  fwd() { cfg.fwd = P.wrap(cfg.fwd + 90); changed("boat"); return "หมุนโมเดลเรือ 90° แล้ว"; },
  lanternOn() { cfg.lantern.on = !cfg.lantern.on; changed("boat"); return null; },
  seats(a, d) { const n = Math.round(num(d.n, 1, 4, 4)); while (cfg.seats.length < n) cfg.seats.push({ ...SEATS[cfg.seats.length] }); cfg.seats.length = n; changed("boat"); return `ที่นั่ง ${n} ที่${n < 4 ? " · เสียงพูดยังบอกว่าลำละ 4 คน" : ""}`; },
  land(a) { const q = here(a); if (!q) return err(NOPOS); cfg.land = q; changed(); return "ตั้งจุดขึ้นฝั่งแล้ว"; },
  target(a, d) { if (d.auto) { cfg.target = null; changed(); return targetOf() ? "ใช้จุดลงทะเบียนของระบบคัดสรรบ้าน" : err("ยังไม่ได้ตั้งจุดลงทะเบียนในระบบคัดสรรบ้าน"); } const q = here(a); if (!q) return err(NOPOS); cfg.target = q; changed(); return "ตั้งปลายทางแสงทองแล้ว"; },
  titleHere(a) { const q = here(a); if (!q) return err(NOPOS); if (!cfg.dock || !cfg.route.length) return err("วางเรือและปักเส้นทางเรือก่อน"); const n = P.nearestS(routePath(), q); cfg.titleS = Math.round((n.s / routePath().total) * 1000) / 1000; changed(); return `ข้อความขึ้นตอนเรือแล่นได้ ${Math.round(cfg.titleS * 100)}% ของทาง`; },
  line(a, d) {
    const l = lineOf(String(d.id)); if (!l) return err("ไม่พบประโยค"); const c = (cfg.lines[l.id] = cfg.lines[l.id] || {});
    for (const g of ["m", "f"]) if (d[g] !== undefined) { const t = clip(d[g], 200); if (t && t !== l[g].text) c[g] = t; else delete c[g]; }
    if (d.on !== undefined) c.on = !!d.on;
    if (d.atM !== undefined) { const n = Number(d.atM), max = walkOk() ? walkPlan("m").m : 0; if (d.atM === null || d.atM === "") delete c.atM; else if (!Number.isFinite(n) || n < 0 || n > max) return err(`ใส่ระยะ 0–${max} ม. (เว้นว่าง = อัตโนมัติ)`); else c.atM = Math.round(n); }
    save("config"); return "บันทึกแล้ว";
  },
  look(a, d) { const g = d.g === "f" ? "f" : "m"; if (d.clear) { delete cfg.looks[g]; changed("guide"); return "กลับไปใช้ชุดพรีเฟ็คของเกมแล้ว"; } const l = quiet(() => a.getLook()); if (!l) return err("อ่านหน้าตาตัวละครของคุณไม่ได้"); cfg.looks[g] = JSON.parse(JSON.stringify(l)); changed("guide"); return "ใช้หน้าตาและชุดของคุณตอนนี้แล้ว"; },
  testWalk(a) {
    if (!walkOk()) return err("วางพี่พรีเฟ็คและทางเดินก่อน"); if (walkOfPlayer(a.id) || boatOfPlayer(a.id)) return err("คุณอยู่ระหว่างทดสอบแล้ว"); if (distM(posOf(a), cfg.stand) > 60) return err("ไปที่จุดยืนพี่พรีเฟ็คก่อน");
    recs.delete(a.id); send(a, "pkboat:rec", { on: false });
    if (station && !station.members.size) { stationOff(); nextGuideAt = now() + NEXT_GUIDE_MS; }      // ไม่ให้พี่สองคนยืนทับกัน
    const g = makeGuide(cfg.stand, Math.random() < 0.5 ? "m" : "f"); if (!g) return err("สร้างพี่พรีเฟ็คไม่ได้");
    return startWalk(g, new Map([[a.id, charKey(a)]]), true) ? "▶ เดินตามพี่ไปเลย" : err("พี่เดินไม่ได้ ดู console");
  },
  testRide(a) {
    if (!boatOk()) return err(`ยังขาด: ${missing().join(", ")}`); if (walkOfPlayer(a.id) || boatOfPlayer(a.id)) return err("คุณอยู่ระหว่างทดสอบแล้ว"); if (dockBoat) return err("มีเรือจริงจอดอยู่ รอเรือออกก่อน");
    if (distM(posOf(a), dockSpot()) > 60) return err("ไปที่ท่าเรือก่อน");
    const b = callBoat(true); if (!b) return err("สร้างเรือไม่ได้ ลองเปลี่ยนแบบเรือ");
    Object.assign(b, { phase: "wait", x: cfg.dock.x, y: cfg.dock.y }); place(b); if (!seat(b, a)) { killBoat(b); return err("ขึ้นเรือไม่ได้ ลงจากไม้กวาดก่อน"); }
    return "▶ เรือกำลังออก";
  },
  stop(a) { const w = walkOfPlayer(a.id), b = boatOfPlayer(a.id); if (w && w.test) endWalk(w); else if (b && b.test) { b.seats.fill(null); send(a, "pkboat:ride", { on: false }); const d = dockSpot(); quiet(() => a.detach({ x: d.x, y: d.y, z: d.z, yaw: 0 })); killBoat(b); } else return err("ไม่ได้ทดสอบอยู่"); return "หยุดทดสอบแล้ว"; },
  reset(a, d) { const p = byId(d.id) || all().find((o) => String(o.id) === String(d.id)); if (!p) return err("ผู้เล่นออกไปแล้ว"); const k = charKey(p); delete people.done[k]; people.again[k] = true; setStage(k, ""); spotSent.delete(p.id); log("boatReset", a, { who: nameOf(p) }); return `${nameOf(p)} นั่งเรือได้อีกครั้งแล้ว`; },
  goto(a, d) { const q = { stand: cfg.stand, dock: dockSpot() || cfg.dock, land: cfg.land, target: targetOf() }[d.to]; if (!q) return err("ยังไม่ได้ตั้งจุดนี้"); return tryDo("admin warp", () => { a.teleport(q.x, q.y, q.z, { snapToGround: true }); return null; }, err("วาร์ปไม่ได้")); },
};
let warnedHost = false;
function registerAdmin() {
  const h = host(); if (!h) { if (!warnedHost) console.warn(`[${RES}] sixski-admin not found: admin page off`); warnedHost = true; return false; }
  return tryDo("register admin page", () => {
    h.registerPerms(RES, [["boatManage", "ตั้งค่าเรือรับเด็กใหม่"]], "เรือเด็กใหม่");
    h.registerPage({ id: PAGE_ID, name: "⛵ รับเด็กใหม่", resource: RES, inMenu: true, script: `/${RES}/ui/admin-page.js?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`, show: can, state: pageState,
      act(p, type, data) { if (!can(p)) return err("คุณไม่มีสิทธิ์"); const fn = Object.hasOwn(ADMIN, type) ? ADMIN[type] : null; if (!fn) return err("ไม่รู้จักคำสั่งนี้"); const r = fn(p, data && typeof data === "object" ? data : {}); refreshAdmin(); return r; } });
    return true;
  }, false);
}

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, tries = 0;
function start() {
  if (started) return; started = true;
  const reg = () => { if (!registerAdmin() && ++tries < 30) setTimeout(reg, 2000); }; reg();
  setTimeout(fpJoin, 3000); trainTick();
  setInterval(() => { try { slowTick(); } catch (e) { console.error(`[${RES}] tick: ${e && e.stack}`); } }, 500);
  setInterval(() => { try { fastTick(); } catch (e) { console.error(`[${RES}] boat tick: ${e && e.stack}`); } }, STEP);
  setInterval(trainTick, 5000);
  const m = missing(); console.log(`[${RES}] v${VERSION} ready · ${m.length ? `not set yet: ${m.length} point(s), open ADMIN > ⛵` : "all points set"}`);
}
Events.on("resourceStart", (n) => { if (n === RES) start(); if (n === "sixski-admin") setTimeout(registerAdmin, 1000); if (n === "sixski-hud") setTimeout(fpJoin, 1000); });
setTimeout(start, 2000);
Events.on("resourceStop", (n) => {
  if (n !== RES) return;
  stationOff(); for (const w of [...walks]) endWalk(w);
  for (const b of [...boats]) { for (const s of aboard(b)) { const p = byId(s.id), d = dockSpot(); if (p && d) quiet(() => p.detach({ x: d.x, y: d.y, z: d.z, yaw: 0 })); } killBoat(b); }
  dropSample(); if (trainMine) quiet(() => World.hogwartsExpress.despawn());
  quiet(() => host() && host().unregisterPage(PAGE_ID)); saveNow("config"); saveNow("players");
});
try { Exports.register("api", { version: VERSION, hasArrived: (p) => !isNew(p), stageOf: (p) => stageOf(charKey(p)) }); } catch (e) { warn("export api", e); }
