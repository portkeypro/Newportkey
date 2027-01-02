// =====================================================================
// Portkey_Boat (ฝั่งเซิร์ฟเวอร์)  v0.7.0 — ⛵ พาเด็กใหม่จากสถานีฮอกส์มี้ดไปโรงเรียน
// 1) มาถึงสถานี: รายการหน้า 1 "เริ่มต้นใช้งาน" (ลองกดปุ่ม) ครบแล้วหรือข้าม = หน้า 2 "แนะนำการเล่น"
// 2) แสงทองของเกมนำไปท่าเรือ → เรือแล่นมารับ กด F ขึ้น → ขึ้นฝั่ง → แสงทองไปคัดสรรบ้าน → ดูบัตรนักเรียน → แสงทองไปร้านไม้กายสิทธิ์
// 3) ครบทุกข้อ: รายการจางหาย ข้อความต้อนรับไล่ขึ้น (ให้รางวัลได้)
// ใช้ได้ครั้งเดียวต่อตัวละคร (ผูกกับรหัสตัวละครของ Portkey_Bag) ออกเกมแล้วทำต่อจากเดิม · คนมีบ้านแล้ว = เคยมาแล้ว
// หน้า ⛵ รับเด็กใหม่ ในเมนู ADMIN · /checkboat เช็กสถานะ · ข้อมูล data/Portkey_Boat/
// =====================================================================
const fs = require("fs");
const path = require("path");
const P = require("./plan.js");

const RES = "Portkey_Boat", VERSION = "0.7.0", PAGE_ID = "boat";
const env = (d, n) => `/Game/Environment/${d}/${n}.${n}`;
const BOATS = [
  ["moor", "เรือที่ผูกอยู่ท่าเรือ", "/Game/Cinematics/Props/Meshes/SM_HW_Rowboat.SM_HW_Rowboat"],   // โมเดลเปล่าของ BP_Boat (ตัว Blueprint ลอยด้วยแรงน้ำของเกม คนเกาะไม่ติด) · ลำเดียวกับที่เกมผูกไว้ริมท่า ม้านั่ง 2 ตัว + ที่นั่งท้าย หัวเรือ = ปลายแหลม
  ["castle", "เรือโรงเรือฮอกวอตส์", env("Hogwarts/SUB_Boathouse/Static_Mesh", "SM_HW_BH_Boat_A")],
  ["row", "เรือพายฮอกส์มี้ด", env("Hogsmeade/Common/Meshes/MiscProps", "SM_HM_HogsHead_RowBoat")],
  ["old", "เรือไม้เก่า", env("Overland_Common/Objects/Coast/Static_Meshes", "SM_OL_OldBoat")],
  ["row2", "เรือพายฮอกส์มี้ด แบบ 2", "/Game/Gameplay/Stations/Custom/Props/SM_HM_HogsHead_RowBoat_1P.SM_HM_HogsHead_RowBoat_1P"],
];
const TRAIN_SOUNDS = ["we_hogwartsexpress_engine_lp_start", "we_hogwartsexpress_whistle_lp_start", "we_hogwartsexpress_car_lp_start"];
const MOON = "/Game/Portkey/MoonLantern/SK_MoonLantern.SK_MoonLantern";
const HAT_MAT = "/Game/RiggedObjects/Props/SortingHat/Materials/MI_SortingHat.MI_SortingHat";   // วัสดุของเกมที่เปลี่ยนรูปได้ (แบบเดียวกับ Portkey_Bag)
const MOON_SKIN = { "Diffuse Map": "/Game/Portkey/MoonLantern/T_MoonLantern_D.T_MoonLantern_D", "Normal Map": "/Game/Portkey/MoonLantern/T_MoonLantern_N.T_MoonLantern_N", "MROA Map": "/Game/Portkey/Shared/T_Flat_MROA.T_Flat_MROA" };
const GLOW = { temperature: 2000, sourceRadius: 4, specular: 0, shadows: false };
const SIT = "/Game/Animation/Human/Stations/Sitting/";
const POSES = [["bench", "นั่งม้านั่ง", "HU_STN_SIT_Bench_Idle_ANM"], ["stool", "นั่งเก้าอี้เตี้ย", "Hu_Stn_Sit_Stool_Loop_anm"], ["floor", "นั่งพื้น", "HUM_STN_SIT_RelaxOnFloor_Loop_ANM"]];
const DOLLS = ["GenericGryffindorPrefectBoy", "GenericRavenclawPrefectGirl", "T3StudentMale4", "T3StudentFemale4"];   // หุ่นนั่งเรือตัวอย่าง
const BODY_MID = 90;                             // ตำแหน่งยึดของตัวละครเซิร์ฟคือกลางตัว (สูงจากพื้นราว 90 ซม.) ไม่ใช่เท้าแบบผู้เล่น
// รายการแนะนำ: [รหัส, ข้อความ, ปุ่ม] · ปุ่ม 2 ตัว = ต้องกดครบทั้งคู่
const LIST = {
  1: [["bag", "เปิดกระเป๋า", "F5"], ["chat", "พิมพ์ข้อความ", "T"], ["book", "เปิดสมุดคาถา", "I"], ["emote", "เปิดเมนูท่าทาง", "F3"], ["view", "ปรับมุมมอง", "C K"], ["voice", "กดค้างเพื่อพูด", "V"], ["wheel", "เปิดวงล้อชุด", "F4"]],
  2: [["dock", "เดินตามแสงไปท่าเรือ"], ["boat", "ขึ้นเรือไปฮอกวอตส์"], ["sort", "เดินตามแสงไปคัดสรรบ้าน"], ["card", "กด F5 ดูบัตรนักเรียน"], ["wand", "ซื้อไม้กายสิทธิ์ที่ฮอกส์มี้ด"]],
};
const HEAD = { 1: "เริ่มต้นใช้งาน", 2: "แนะนำการเล่น" }, MUST = new Set(["dock", "boat"]);

const START_M = 60, PIER_M = 10, DOCK_M = 20, AWAY_M = 60, BOARD_M = 8, ARRIVE_MS = 5000, IDLE_MS = 60000, LAST_CALL_MS = 30000, GAP_CM = 5000, RESTORE_MS = 12000;
const MAX_POINTS = 64, STEP = 33;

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
/** การจัดเรือของแต่ละแบบ (ทิศโมเดล เลื่อนตัวเรือ ที่นั่ง โคม) จำแยกกัน สลับแบบแล้วไม่ต้องจัดใหม่ */
const LAYOUT = ["fwd", "hull", "seats", "lantern"];
const layoutOf = (id) => JSON.parse(JSON.stringify(id === "moor"
  ? { fwd: 0, hull: { x: 0, y: 0, z: 0 }, seats: [[120, 0], [-10, 0], [-170, 0]].map(([x, y]) => ({ x, y, z: 68, yaw: 0 })), lantern: { on: true, x: 325, y: 0, z: 190, yaw: 0, scale: 1, power: 1 } }
  : { fwd: 0, hull: { x: 0, y: 0, z: 0 }, seats: SEATS, lantern: { on: true, x: 190, y: 0, z: 60, yaw: 0, scale: 1, power: 1 } }));
const DEFAULTS = {
  on: true, train: true, night: true, boatSpeed: 450, stand: null, pier: null, dock: null, route: [], land: null, titleS: null, titleBoat: true, target: null, shop: null, viaDock: [], via: [], viaShop: [], walks: {}, fly: "gold",
  boat: "moor", ...layoutOf("moor"), boatSets: {}, pose: "bench",
  trainAlways: false, trainFrom: 17, trainTo: 20, trainShift: 0, trainMute: true,
  todo: {}, tickVol: 20, reward: 0, title: "HOGWHAT LEGAZU", sub: "ยินดีต้อนรับ",
};
const cfg = (() => {
  const c = readJson("config"), d = JSON.parse(JSON.stringify(DEFAULTS)), o = { ...d, ...c };
  if (!o.boatSets || typeof o.boatSets !== "object" || Array.isArray(o.boatSets)) o.boatSets = {};
  // ก่อน 0.3.1: เก็บการจัดของเรือแบบเดิมไว้ แล้วเปลี่ยนมาใช้ลำใหม่
  if (c.boat && !c.boatSets) { const old = { ...layoutOf(c.boat) }; for (const k of LAYOUT) if (c[k] !== undefined) old[k] = c[k]; o.boatSets[c.boat] = old; Object.assign(o, { boat: "moor" }, layoutOf("moor")); }
  // ก่อน 0.6.0 เรือลำนี้เป็น Blueprint: ตัวเรือลอยต่ำกว่าจุดยึดราว 1.9 ม. โมเดลเปล่าอยู่ตรงจุดยึดพอดี
  if (c.boat && c.boatV !== 2) { delete o.boatSets.moor; if (o.boat === "moor") { Object.assign(o, layoutOf("moor")); if (c.boat === "moor" && o.dock) o.dock = { ...o.dock, z: Math.round((Number(o.dock.z) - 190) * 10) / 10 }; } }
  o.boatV = 2;
  const base = layoutOf(o.boat); o.lantern = { ...base.lantern, ...(o.lantern || {}) }; o.hull = { ...base.hull, ...(o.hull || {}) };
  for (const k of ["route", "viaDock", "via", "viaShop"]) if (!Array.isArray(o[k])) o[k] = [];
  if (!o.walks || typeof o.walks !== "object" || Array.isArray(o.walks)) o.walks = {};
  for (const [k, w] of Object.entries(o.walks)) if (!w || !Array.isArray(w.pts) || w.pts.length < 2 || !w.pts.every((q) => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite))) delete o.walks[k];
  if (!o.todo || typeof o.todo !== "object" || Array.isArray(o.todo)) o.todo = {};
  if (!Array.isArray(o.seats) || !o.seats.length) o.seats = base.seats;
  // รุ่นก่อน 0.3.0 มีพี่พรีเฟ็คเดินนำ: จุดยืนรอเรือเดิม = ปลายทางเดิน
  if (!o.pier && Array.isArray(c.walk) && c.walk.length) { const q = c.walk[c.walk.length - 1]; o.pier = { x: q.x, y: q.y, z: q.z, areaId: (o.stand && o.stand.areaId) || "Overland" }; }
  for (const k of ["walk", "walkSpeed", "wand", "hand", "lines", "looks", "waitSec", "voice"]) delete o[k];
  return o;
})();
// ผูกกับรหัสตัวละคร · todo = ความคืบหน้าของรายการ { page, hit, card, done } · paid = ได้รางวัลแล้ว
const people = (() => { const v = readJson("players"), o = {}; for (const k of ["done", "stage", "again", "todo", "paid"]) o[k] = v[k] && typeof v[k] === "object" ? v[k] : {}; return o; })();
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
const boatOk = () => !!(cfg.dock && cfg.route.length && cfg.land);
const ready = () => !!(cfg.on && cfg.stand && boatOk());
const missing = () => [[!cfg.stand, "จุดเริ่มที่สถานี"], [!cfg.dock, "จุดจอดเรือ"], [!cfg.route.length, "เส้นทางเรือ"], [!cfg.land, "จุดขึ้นฝั่ง"]].filter(([x]) => x).map(([, n]) => n);
/** จุดยืนรอเรือบนท่า · ยังไม่เคยตั้ง = 3 ม. หลังเรือ (ตรงที่แอดมินยืนตอนวางเรือ) */
function dockSpot() {
  if (cfg.pier) return cfg.pier; if (!cfg.dock) return null;
  const d = cfg.dock, r = (d.yaw * Math.PI) / 180; return { x: d.x - Math.cos(r) * 300, y: d.y - Math.sin(r) * 300, z: d.z + 90, areaId: d.areaId };
}
/** เด็กใหม่ที่ยังไม่เคยนั่งเรือถึงโรงเรียน */
function isNew(p, key = charKey(p)) { if (people.again[key]) return true; return !people.done[key] && !houseOf(p); }
function setStage(key, stage) { if (stage) people.stage[key] = { stage, at: now() }; else delete people.stage[key]; save("players"); }
const stageOf = (key) => (people.stage[key] || {}).stage || "";
function toDock(p) {
  const d = dockSpot(); if (!d) return false;
  const at = { x: d.x + (Math.random() - 0.5) * 120, y: d.y + (Math.random() - 0.5) * 120, z: d.z };
  return tryDo("teleport to dock", () => p.teleport(at.x, at.y, at.z, { yaw: cfg.dock ? yawTo(d, cfg.dock) : 0, snapToGround: true }) !== false, false);
}
const areaOf = (q) => (q && q.areaId) || "Overland";
const yawTo = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

// ---------------------------------------------------------------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+)
// ---------------------------------------------------------------------
const FP = { [`${RES}.boat`]: { name: "เรือเด็กใหม่", key: "f", text: "{ชื่อ}", zCm: 60, rangeM: BOARD_M } };
function fpJoin() {
  const h = apiOf("sixski-hud"), f = h && h.fprompt; if (!f || typeof f.register !== "function") return;
  for (const id of Object.keys(FP)) tryDo(`register F prompt ${id}`, () => f.register(id, { ...FP[id], res: RES, onChange: () => {} }));
}


// ---------------------------------------------------------------------
// รายการแนะนำ 2 หน้า + แสงทองนำทาง
// ---------------------------------------------------------------------
const itemCfg = (id) => cfg.todo[id] || {};
const itemOn = (id) => MUST.has(id) || itemCfg(id).on !== false;
const itemsOf = (page) => LIST[page].filter(([id]) => itemOn(id)).map(([id, text, key]) => ({ id, text: itemCfg(id).text || text, ...(key ? { key: itemCfg(id).key || key } : {}) }));
const listOfPage = (page, hit) => ({ on: true, page, head: HEAD[page], v: cfg.tickVol / 100, items: itemsOf(page).map((x) => ({ ...x, ok: hit.includes(x.id) })) });
const listSent = new Map(), goalSent = new Map();
const hasWand = (p) => { const s = apiOf("Portkey_School"); return !!(s && typeof s.hasWand === "function" && quiet(() => s.hasWand(p))); };
const dressing = (p) => { const c = apiOf("Portkey_creator"); return !!(c && typeof c.editing === "function" && quiet(() => c.editing(p))); };      // กำลังสร้างตัวละคร
const openTodo = (key) => { const t = people.todo[key]; return t && !t.done ? t : null; };
function startTodo(key, page) { const t = (people.todo[key] = { page, hit: [], at: now() }); save("players"); return t; }
function hitTodo(t, id) { if (t.hit.includes(id)) return false; t.hit.push(id); save("players"); return true; }
/** จุดที่ระบบอื่นตั้งไว้ (อ่านไฟล์ทุก 5 วิ) */
const fileMemo = new Map();
function otherFile(res, name) {
  const k = `${res}/${name}`, m = fileMemo.get(k); if (m && now() - m.at < 5000) return m.v;
  let v = null; try { v = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "..", res, `${name}.json`), "utf8").replace(/^\uFEFF/, "")); } catch { /* ไม่มีระบบนี้ */ }
  fileMemo.set(k, { at: now(), v }); return v;
}
const spotFrom = (q) => (q && q.x != null && [q.x, q.y, q.z].every((n) => Number.isFinite(Number(n))) ? { x: +q.x, y: +q.y, z: +q.z, areaId: q.areaId || "Overland" } : null);
/** จุดลงทะเบียนคัดสรร: แอดมินตั้งเอง หรืออ่านจากระบบคัดสรรบ้าน */
const targetOf = () => cfg.target || spotFrom(((otherFile("Portkey_Dormitory", "config") || {}).points || {}).register);
/** ร้านไม้กายสิทธิ์: แอดมินตั้งเอง หรือร้านชนิดไม้กายสิทธิ์ที่ใกล้สถานีที่สุด */
function shopOf() {
  if (cfg.shop) return cfg.shop;
  const v = otherFile("Portkey_Shop", "shops"), l = (v && Array.isArray(v.list) ? v.list : []).filter((x) => x && x.kind === "wand").map(spotFrom).filter(Boolean);
  return cfg.stand ? l.sort((a, b) => distM(a, cfg.stand) - distM(b, cfg.stand))[0] || null : l[0] || null;
}
const GOALS = {
  dock: [() => dockSpot(), "viaDock", "ท่าเรือ", "ตามแสงสีทองไปท่าเรือ"],
  sort: [targetOf, "via", "คัดสรรบ้าน", "ตามแสงสีทองไปคัดสรรบ้าน"],
  wand: [shopOf, "viaShop", "ร้านไม้กายสิทธิ์", "ตามแสงสีทองไปร้านไม้กายสิทธิ์"],
};
/** แบบหิ่งห้อย: gold = ดวงกลมเรืองแสงที่วาดเอง (ขึ้นแน่นอน) · ที่เหลือ = เอฟเฟกต์ในไฟล์เกม */
const FLIES = [["gold", "ดวงทองลอย"], ["fire", "หิ่งห้อยในเกม 1", "/Game/VFX/Niagara/AmbientFX/VFX_NS_Fireflies.VFX_NS_Fireflies"], ["grotto", "หิ่งห้อยในเกม 2 (ในถ้ำ)", "/Game/VFX/Niagara/SanctumFX/VFX_NS_Grotto_Fireflies.VFX_NS_Grotto_Fireflies"], ["swarm", "หิ่งห้อยในเกม 3 (ฝูงเล็ก)", "/Game/VFX/Niagara/AmbientFX/SwarmingEffects/VFX_NS_Lacewing_Fireflies_Captured.VFX_NS_Lacewing_Fireflies_Captured"], ["old", "หิ่งห้อยในเกม 4", "/Game/VFX/Particles/Ambient/Outdoor/P_fireflies.P_fireflies"]];
const flyFx = () => (FLIES.find(([id]) => id === cfg.fly) || [])[2] || "";
const WALK_END_M = 30, WALK_MAX = 300;
/** ทางเดินที่บันทึกไว้ ใช้ได้เมื่อปลายทางยังอยู่ที่เดิม */
function walkOf(id) {
  const w = cfg.walks[id], q = GOALS[id][0](); if (!w || !q) return null; const e = w.pts[w.pts.length - 1];
  return distM({ x: e[0], y: e[1], z: e[2], areaId: w.areaId }, q) <= WALK_END_M ? w : null;
}
const walkMsg = (id) => { const w = walkOf(id); return w ? { walk: w.pts, fx: flyFx() } : {}; };
function goalMsg(id) {
  const [at, via, label, hint] = GOALS[id], q = at(); if (!q) return null;
  return { id, x: r1(q.x), y: r1(q.y), z: r1(q.z), area: areaOf(q), via: cfg[via].filter((v) => areaOf(v) === areaOf(q)).map((v) => ({ x: v.x, y: v.y, z: v.z })), label, hint, ...walkMsg(id) };
}
function sendOnce(map, p, ev, data) { const s = JSON.stringify(data); if (map.get(p.id) === s) return; const first = !map.has(p.id); map.set(p.id, s); if (!(first && (data.off || data.on === false))) send(p, ev, data); }
/** ความคืบหน้าของผู้เล่นหนึ่งคน · เรียกทุกครึ่งวินาที */
function tickTodo(p, key) {
  const at = posOf(p), on = ready(); let t = openTodo(key), goal = null;
  if (on && at) {
    const fresh = isNew(p, key), pier = distM(at, dockSpot());
    if (!t && fresh && !people.todo[key] && !dressing(p)) { if (pier <= PIER_M) t = startTodo(key, 2); else if (distM(at, cfg.stand) <= START_M) t = startTodo(key, 1); }
    if (t && t.page === 1 && (itemsOf(1).every((x) => t.hit.includes(x.id)) || (fresh && pier <= PIER_M))) { t.page = 2; save("players"); }
    if (t && t.page === 2) {
      if (!fresh) { hitTodo(t, "dock"); hitTodo(t, "boat"); }                                  // ถึงฝั่งแล้ว หรือได้บ้านมาก่อนโดยไม่นั่งเรือ
      else if (pier <= PIER_M && !boatOfPlayer(p.id)) { hitTodo(t, "dock"); if (!stageOf(key)) setStage(key, "dock"); }
      if (houseOf(p)) hitTodo(t, "sort"); if (t.card) hitTodo(t, "card"); if (hasWand(p)) hitTodo(t, "wand");
      const need = (id) => itemOn(id) && !t.hit.includes(id);
      if (boatOfPlayer(p.id)) goal = null;
      else if (fresh) goal = stageOf(key) && pier <= AWAY_M ? null : "dock";
      else goal = need("sort") ? "sort" : need("card") ? null : need("wand") ? "wand" : null;
      if (!fresh && !itemsOf(2).some((x) => need(x.id))) return finish(p, key, t);
    }
  }
  sendOnce(listSent, p, "pkboat:list", on && t ? { ...listOfPage(t.page, t.hit), ...(t.skip ? { skipped: true } : {}) } : { on: false });
  const g = on && goal ? goalMsg(goal) : null;
  sendOnce(goalSent, p, "pkboat:guide", g && g.area === areaOf(at) ? g : { off: true });
}
function finish(p, key, t) {
  t.done = now(); save("players"); send(p, "pkboat:list", listOfPage(2, t.hit));
  listSent.set(p.id, JSON.stringify({ on: false })); sendOnce(goalSent, p, "pkboat:guide", { off: true });
  send(p, "pkboat:finale", { title: cfg.title, sub: cfg.sub, v: cfg.tickVol / 100 }); log("boatList", p, {});
  if (!cfg.reward || people.paid[key]) return refreshAdmin();
  const b = apiOf("Portkey_Bag"), r = b && typeof b.addMoney === "function" ? tryDo("reward", () => b.addMoney(p, cfg.reward, "รับเด็กใหม่ ทำรายการครบ"), null) : null;
  if (r && r.ok !== false) { people.paid[key] = now(); notify(p, `ทำครบทุกข้อแล้ว ได้รับ ${cfg.reward} ซิกเกิ้ล`); }
  return refreshAdmin();
}
function pressed(p, id) { const key = charKey(p), t = openTodo(key); if (!t || t.page !== 1 || !itemsOf(1).some((x) => x.id === id)) return; if (hitTodo(t, id)) tickTodo(p, key); }
function skipList(p) { const key = charKey(p), t = openTodo(key); if (!t || t.page !== 1) return; t.page = 2; t.skip = true; save("players"); tickTodo(p, key); }
function sawCard(p) { const key = charKey(p), t = openTodo(key); if (!t || t.card || !houseOf(p)) return; t.card = true; save("players"); tickTodo(p, key); }


// ---------------------------------------------------------------------
// เรือ
// ---------------------------------------------------------------------
const boats = new Set(); let seq = 0, dockBoat = null, callBlocked = false, trail = {};
const boatOfPlayer = (id) => [...boats].find((b) => b.seats.some((s) => s && s.id === id)) || null;
let routeCache = null;
const routePath = () => routeCache || (routeCache = P.smooth([cfg.dock, ...cfg.route], cfg.dock.z));
/** จุดในกรอบหัวเรือ → กรอบของโมเดล (หักส่วนที่เลื่อนตัวเรือไว้ ที่นั่งกับโคมจึงอยู่ที่เดิม) */
const onModel = (v) => P.toMesh({ x: v.x - cfg.hull.x, y: v.y - cfg.hull.y, z: v.z - cfg.hull.z }, cfg.fwd);
/** ที่อยู่ของโมเดล เมื่อจุดกลางเรืออยู่ที่ at หันไป yaw */
const hullAt = (at, yaw) => { const v = P.toMesh(cfg.hull, -yaw); return { x: at.x + v.x, y: at.y + v.y, z: at.z + v.z }; };
const seatAt = (i) => { const s = cfg.seats[i], v = onModel(s); return { offset: { x: r1(v.x), y: r1(v.y), z: r1(v.z) }, yaw: r1(P.wrap(s.yaw - cfg.fwd)), pose: posePath() }; };
const posePath = () => { const n = (POSES.find(([id]) => id === cfg.pose) || POSES[0])[2]; return `${SIT}${n}.${n}`; };
function makeBoat(at, yaw, tag) {
  const key = `${RES}-${tag}-${++seq}`, model = (BOATS.find(([id]) => id === cfg.boat) || BOATS[0])[2], area = cfg.dock.areaId;
  const obj = tryDo("boat", () => inArea(WorldObject.create(key, model, { ...hullAt(at, yaw), yaw: yaw + cfg.fwd, collision: false, streamRange: 60000 }), area), null);
  if (!obj) return null;
  const b = { key, obj, area, x: at.x, y: at.y, z: at.z, yaw, seats: Array(cfg.seats.length).fill(null) };
  hangLantern(b); return b;
}
/** โคมและแสงเกาะตัวเรือตามค่าที่ตั้ง */
function aimLantern(b) {
  const l = cfg.lantern, v = onModel(l);
  if (b.lan && b.lan.attachTo(b.obj, { x: v.x, y: v.y, z: v.z }, { pitch: 0, yaw: P.wrap(l.yaw - cfg.fwd), roll: 0 }) === false) throw new Error("attach refused");
  if (b.lit) b.lit.attachTo(b.obj, { x: v.x, y: v.y, z: v.z + 15 });
}
function hangLantern(b) {
  b.lan = b.lit = null; for (const k of ["lan", "lit"]) { quiet(() => (k === "lan" ? WorldObject : Light).destroy(`${b.key}-${k}`)); }
  const l = cfg.lantern; if (!l.on) return;
  const at = { x: b.x, y: b.y, z: b.z };
  tryDo("boat lantern", () => {
    const o = inArea(WorldObject.create(`${b.key}-lan`, MOON, { ...at, yaw: 0, scale: l.scale, collision: false, streamRange: 30000, material: HAT_MAT }), b.area); if (!o) throw new Error("create refused");
    for (const [n, tex] of Object.entries(MOON_SKIN)) tryDo(`lantern ${n}`, () => o.setMaterialParam(0, n, tex));
    b.lan = o;
  });
  tryDo("boat light", () => { const o = inArea(Light.create(`${b.key}-lit`, "point", { ...at, ...GLOW, radius: 900, intensity: l.power }), b.area); b.lit = o; });
  tryDo("hang lantern", () => aimLantern(b));
}
function killBoat(b) {
  if (!b) return; boats.delete(b); if (dockBoat === b) dockBoat = null;
  for (const s of b.seats) if (s) { const p = byId(s.id); if (p) send(p, "pkboat:ride", { on: false }); }
  quiet(() => Light.destroy(`${b.key}-lit`)); quiet(() => WorldObject.destroy(`${b.key}-lan`)); quiet(() => WorldObject.destroy(b.key));
}
/** ขยับเรือ: แล่นนิ่ง ไม่โยก · คนและโคมเกาะตัวเรือ เลี้ยวไปด้วยกัน */
function place(b) {
  const k = [b.x, b.y, b.z, b.yaw, cfg.fwd, cfg.hull.x, cfg.hull.y, cfg.hull.z].join(); if (b.placed === k) return; b.placed = k;   // จอดนิ่ง = ไม่ต้องส่งซ้ำ
  tryDo("move boat", () => { b.obj.position = vec(hullAt(b, b.yaw)); b.obj.rotation = quat(b.yaw + cfg.fwd); });
}
const waiting = (m = DOCK_M) => { const d = dockSpot(); return d ? all().filter((p) => stageOf(charKey(p)) === "dock" && !boatOfPlayer(p.id) && isNew(p) && distM(posOf(p), d) < m) : []; };
/** ลำที่เพิ่งออกยังไปไม่ไกลพอ: ลำใหม่ยังไม่โผล่ (ไม่ซ้อนหรือสวนกันหน้าท่า) */
const leaving = () => [...boats].some((b) => (b.phase === "sail" && b.s < GAP_CM) || (b.phase === "done" && b.path.total < GAP_CM));
const NEXT = "เรือลำต่อไปกำลังมา";
function callBoat(test) {
  if (dockBoat || drag || !boatOk() || leaving()) return null;   // แอดมินกำลังลากปรับ: เรือจริงรอก่อน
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
  if (stageOf(key) !== "dock") setStage(key, "dock");
  if (!dockBoat && leaving()) return notify(p, `${NEXT} รอแป๊บนึงนะ`);
  if (!dockBoat) { callBlocked = false; if (ready() && callBoat()) notify(p, "เรือกำลังมารับแล้ว"); return; }
  if (dockBoat.phase !== "wait" || dockBoat.test) return notify(p, "รอเรือเข้าเทียบท่าแป๊บนึงนะ", false);
  if (!seat(dockBoat, p)) { if (!dockBoat.seats.includes(null)) notify(p, "ลำนี้เต็มแล้ว รอลำต่อไปนะ", false); }
}
function leaveDock(b) {
  b.phase = "sail"; b.s = 0; b.v = 0; b.sailAt = now(); b.path = routePath(); dockBoat = dockBoat === b ? null : dockBoat;
  for (const s of aboard(b)) { if (!b.test) setStage(s.key, "ride"); const p = byId(s.id); if (p) { send(p, "pkboat:ride", { on: true, night: cfg.night }); } }
  if (!b.test) for (const p of waiting(60)) notify(p, `${NEXT} รอที่ท่าแป๊บนึงนะ`);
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
    b.x = q.x; b.y = q.y; b.z = d.z; if (left > 260) Object.assign(b, P.steer(b.yaw, b.turn || 0, yawTo(q, ahead), dt));
    const ts = cfg.titleS == null ? 0.55 : cfg.titleS;
    if (cfg.titleBoat && !b.titled && b.s >= ts * b.path.total) { b.titled = true; for (const s of aboard(b)) { const p = byId(s.id); if (p) send(p, "pkboat:title", { title: cfg.title, sub: cfg.sub }); } }
    if (b.s >= b.path.total - 5) return land(b);
  } else if (b.phase === "done") { if (t > b.goneAt) return killBoat(b); }
  place(b);
}
function land(b) {
  b.phase = "done"; b.goneAt = now() + 4000; const l = cfg.land;
  aboard(b).forEach((s, i) => {
    const p = byId(s.id); if (!p) return; const r = (((l.yaw || 0) + 90) * Math.PI) / 180, o = (i - (b.seats.length - 1) / 2) * 70;
    send(p, "pkboat:flash", {}); send(p, "pkboat:ride", { on: false });
    tryDo("land player", () => p.detach({ x: l.x + Math.cos(r) * o, y: l.y + Math.sin(r) * o, z: l.z, yaw: l.yaw || 0 }));
    if (!b.test) { people.done[s.key] = { at: now(), name: nameOf(p) }; delete people.again[s.key]; setStage(s.key, ""); log("boatArrive", p, {}); console.log(`[${RES}] ${nameOf(p)} arrived`); }
    else { const g = goalMsg("sort"); if (g) send(p, "pkboat:guide", { ...g, ttl: TEST_MS }); }
  });
  b.seats.fill(null); refreshAdmin();
}
const TEST_MS = 300000;

// ---------------------------------------------------------------------
// รอบการทำงาน
// ---------------------------------------------------------------------
const spotSent = new Map(), strayAt = new Map();
function spotsFor(p) {
  const key = charKey(p), out = { boat: null }, at = posOf(p); if (!at || !ready()) return out;
  const mine = boatOfPlayer(p.id);
  if (mine) { if (mine.phase === "wait" && !mine.test) out.boat = { x: r1(at.x), y: r1(at.y), z: r1(at.z), r: 99, text: `ลงจากเรือ · ${aboard(mine).length}/${mine.seats.length}` }; return out; }
  const d = dockSpot();
  if (isNew(p, key) && distM(at, d) < 40) {
    const b = dockBoat && !dockBoat.test ? dockBoat : null;
    if (b && b.phase === "wait") out.boat = { x: d.x, y: d.y, z: d.z, r: BOARD_M, text: `ขึ้นเรือ · ${aboard(b).length}/${b.seats.length}` };
    else if (!b && callBlocked && !dockBoat) out.boat = { x: d.x, y: d.y, z: d.z, r: BOARD_M, text: "เรียกเรือ" };
    else if (!b && !dockBoat && leaving()) out.boat = { x: d.x, y: d.y, z: d.z, r: BOARD_M, text: NEXT };
  }
  return out;
}
/** หลุดเกมกลางทาง (อยู่บนเรือ) = กลับมาเริ่มที่ท่าเรือ */
function restore(p, key) {
  const st = stageOf(key); if (st !== "ride") return strayAt.delete(p.id);
  if (boatOfPlayer(p.id) || !posOf(p)) return strayAt.delete(p.id);
  const a = strayAt.get(p.id) || now(); strayAt.set(p.id, a);
  if (now() - a < RESTORE_MS || !boatOk()) return undefined;
  strayAt.delete(p.id); setStage(key, "dock");
  if (isNew(p, key) && toDock(p)) notify(p, "พากลับมาที่ท่าเรือ รอเรือมารับได้เลย");
  return undefined;
}
function slowTick() {
  const near = ready() ? waiting() : [];
  if (!near.length) callBlocked = false;
  else if (!dockBoat && !callBlocked) callBoat();
  const list = all(), live = new Set(list.map((p) => p.id));
  for (const p of list) {
    const key = charKey(p); restore(p, key); tickTodo(p, key);
    const s = JSON.stringify(spotsFor(p)); if (spotSent.get(p.id) !== s) { spotSent.set(p.id, s); send(p, "pkboat:spots", JSON.parse(s)); }
  }
  for (const m of [spotSent, strayAt, listSent, goalSent]) for (const id of m.keys()) if (!live.has(id)) m.delete(id);
  if (drag) { const p = byId(drag.id); if (!p || charKey(p) !== drag.key || now() > drag.until) endDrag("cancel"); }
  if (sample && now() > sample.until) dropSample();
}
let lastStep = now();
function fastTick() { const t = now(), dt = Math.min(0.5, (t - lastStep) / 1000); lastStep = t; for (const b of [...boats]) tickBoat(b, dt); tickRecs(t); }

// ---------------------------------------------------------------------
// บันทึกเส้นทางเรือ และทางเดินของหิ่งห้อย จากการเดินหรือบินจริงของแอดมิน
// ---------------------------------------------------------------------
const recs = new Map(), REC_MAX = 20000, REC_SEC = 900;                          // รหัสผู้เล่น → { pts, m, mark, t0 }
const spotOf = (q) => ({ x: r1(q.x), y: r1(q.y), z: r1(q.z), areaId: q.areaId });
const recName = (l) => (l === "route" ? "เส้นทางเรือ" : `ทางไป${GOALS[l][2]}`);
function recEnd(id, text, ok) { const p = byId(id); recs.delete(id); if (p) { send(p, "pkboat:rec", { on: false }); if (text) notify(p, text, ok); } refreshAdmin(); }
function tickRecs(t) {
  for (const [id, r] of [...recs]) {
    const p = byId(id); if (!p) { recs.delete(id); continue; }
    const q = posOf(p); if (!q) continue;
    const last = r.pts[r.pts.length - 1], far = distM(q, last);
    if (far > 40) { recEnd(id, "หยุดบันทึกแล้ว เพราะคุณวาร์ปหรือเปลี่ยนแผนที่ · ของเดิมยังอยู่", false); continue; }
    if (far >= 0.4) r.pts.push(spotOf(q));
    const gone = distM(q, r.mark); if (gone >= 0.4) { r.m += gone; r.mark = q; }
    { if (r.pts.length > REC_MAX || t - r.t0 > REC_SEC * 1000) { recEnd(id, "บันทึกนานเกินไป หยุดแล้ว · ของเดิมยังอยู่", false); continue; } }
    if (t - r.sent >= 500) { r.sent = t; send(p, "pkboat:rec", { on: true, name: recName(r.list), m: Math.round(r.m), sec: Math.round((t - r.t0) / 1000) }); }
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
  sample = { b, dolls: [], chars: [], until: now() + 600000 };
  cfg.seats.forEach((_, i) => tryDo("doll", () => {
    const key = `${b.key}-doll-${i}`, id = DOLLS.slice(i % 2).find((x) => typeof Character.isAllowed !== "function" || Character.isAllowed(x)); if (!id) return;
    const c = inArea(Character.create(key, id, { x: b.x, y: b.y, z: b.z + 50 }), b.area); sample.dolls.push(key); sample.chars[i] = c; sitDoll(i);
  }));
  return true;
}
/** หุ่นยึดกลางตัว ผู้เล่นยึดที่เท้า */
function sitDoll(i) { const c = sample.chars[i], s = seatAt(i); if (c) c.attachTo(sample.b.obj, { ...s, offset: { ...s.offset, z: s.offset.z + BODY_MID } }); }

// ---------------------------------------------------------------------
// 🎯 ลากปรับด้วยลูกศร X Y Z (ยืมตัวลากของ Portkey_Props 1.25.0 ขึ้นไป) · ค่าเทียบกับหัวเรือเหมือนในเมนู
// ---------------------------------------------------------------------
let drag = null;   // { id, key, tab, base, until } ทีละคน
const DRAG_MS = 600000, NO_PROPS = "ต้องอัปเดต Portkey_Props เป็น 1.25.0 ขึ้นไป แล้วออกเกมเข้าใหม่";
const copy = (v) => JSON.parse(JSON.stringify(v));
const dragTabs = () => [...cfg.seats.map((_, i) => [`seat${i}`, `คนที่ ${i + 1}`]), ...(cfg.lantern.on ? [["lantern", "โคมไฟ"]] : []), ["dock", "ตัวเรือ"]];
const seatNo = (tab) => (/^seat[0-3]$/.test(tab) && cfg.seats[Number(tab[4])] ? Number(tab[4]) : -1);
/** ตัวเรือ: ค่า = ระยะที่เลื่อนไปจากจุดจอดเดิม · อย่างอื่น: ค่าบนเรือ */
function dragView() {
  const t = drag.tab, b = t === "dock" ? drag.base.dock : cfg.dock, o = t === "dock" ? null : t === "lantern" ? cfg.lantern : cfg.seats[seatNo(t)];
  const v = o || { ...P.toMesh({ x: cfg.dock.x - b.x, y: cfg.dock.y - b.y, z: cfg.dock.z - b.z }, b.yaw), yaw: P.wrap(cfg.dock.yaw - b.yaw) };
  return { tab: t, scale: t === "lantern", frame: { x: b.x, y: b.y, z: b.z, yaw: b.yaw }, pose: { x: r1(v.x), y: r1(v.y), z: r1(v.z), yaw: r1(v.yaw), pitch: 0, roll: 0, scale: t === "lantern" ? cfg.lantern.scale : 1 } };
}
function startDrag(a, tab) {
  if (!cfg.dock) return err("วางเรือก่อน"); if (dockBoat) return err("มีเรือจริงจอดอยู่ รอเรือออกก่อน"); if (drag) return err("มีแอดมินกำลังลากปรับเรืออยู่");
  const d = distM(posOf(a), cfg.dock); if (!(d < 100)) return err("ไปที่ท่าเรือก่อน"); if (boatOfPlayer(a.id)) return err("หยุดทดสอบก่อน");
  if (!sample && !showSample()) return err("สร้างเรือไม่ได้ ลองเปลี่ยนแบบเรือ");
  const tabs = dragTabs(); drag = { id: a.id, key: charKey(a), tab: tabs.some(([id]) => id === tab) ? tab : tabs[0][0], base: copy({ dock: cfg.dock, seats: cfg.seats, lantern: cfg.lantern }) }; keepDrag();
  quiet(() => host().hold(a)); send(a, "pkboat:drag", { on: true, ext: "pkboat:dragOut", title: "⛵ จัดเรือ", tabs, adminKey: quiet(() => host().menuKey()) || "home", ...dragView() }); return null;
}
function keepDrag() { drag.until = now() + DRAG_MS; if (sample) sample.until = drag.until + 60000; }
function dragTo(tab, q) {
  const i = seatNo(tab), o = tab === "lantern" ? cfg.lantern : cfg.seats[i], v = {}, lim = tab === "dock" ? 5000 : 1000; if (!q || typeof q !== "object" || (tab !== "dock" && !o)) return;
  for (const k of ["x", "y", "z"]) { const n = num(q[k], -lim, lim, null); if (n === null) return; v[k] = n; } const yaw = num(q.yaw, -360, 360, 0);
  if (tab === "dock") { const b = drag.base.dock, w = P.toMesh(v, -b.yaw); Object.assign(cfg.dock, { x: r1(b.x + w.x), y: r1(b.y + w.y), z: r1(b.z + w.z), yaw: r1(P.wrap(b.yaw + yaw)) }); routeCache = null; }
  else { for (const k of ["x", "y", "z"]) o[k] = r1(v[k]); o.yaw = r1(P.wrap(yaw)); }
  const s = sample; if (!s) return;
  tryDo("drag", () => {
    if (tab === "dock") { Object.assign(s.b, { x: cfg.dock.x, y: cfg.dock.y, z: cfg.dock.z, yaw: cfg.dock.yaw }); place(s.b); }
    else if (i >= 0) sitDoll(i);
    else { const n = Math.round(num(q.scale, 0.05, 20, 1) * 100) / 100; if (n !== o.scale) { o.scale = n; if (s.b.lan) s.b.lan.setScale(n); } aimLantern(s.b); }
  });
}
function endDrag(how) {
  const d = drag; if (!d) return; drag = null; const p = byId(d.id);
  if (how !== "place") { Object.assign(cfg, d.base); routeCache = null; }
  save("config"); spotSent.clear(); if (sample) { if (how === "stop") dropSample(); else showSample(); }
  if (!p || charKey(p) !== d.key) return;
  send(p, "pkboat:drag", { on: false }); quiet(() => host().release(p, how === "stop" ? "" : PAGE_ID)); if (how === "stop") return;
  if (how === "none") notify(p, NO_PROPS, false); else notify(p, how === "place" ? "บันทึกแล้ว" : "ยกเลิกแล้ว ทุกชิ้นกลับค่าเดิม");
}
Events.onClient("pkboat:drag", (p, raw) => {
  if (!drag || drag.id !== p.id || charKey(p) !== drag.key) return; if (!can(p)) return endDrag("cancel");
  const d = parseD(raw), op = String(d.op || ""); keepDrag();
  if (op === "pose" || op === "place") { if (d.tab === drag.tab) dragTo(drag.tab, d.pose); if (op === "place") endDrag("place"); }
  else if (op === "cancel" || op === "none") endDrag(op);
  else if (op.startsWith("tab:") && dragTabs().some(([id]) => id === op.slice(4))) { drag.tab = op.slice(4); send(p, "pkboat:drag", { set: true, ...dragView() }); }
});

// ---------------------------------------------------------------------
// จากเครื่องผู้เล่น
// ---------------------------------------------------------------------
// v0.5.0 📍 จุดเล่นเสียง: แอดมินเลือกเสียงจากคลังเสียง (Portkey_Effects 3.7.0+) แทนเสียงเดิมได้
const SND_SLOTS = [{ k: "water", name: "เสียงน้ำตอนพายเรือ (วน)", def: `/${RES}/ui/voice/water.mp3` }, { k: "done", name: "ทำครบทุกข้อ", def: `/${RES}/ui/voice/all-done.mp3` }];
let sndMap = {}, sndJ = "{}";
function sndSlots() {
  const e = apiOf("Portkey_Effects"); if (!e || typeof e.soundSlots !== "function") return;
  let m = {}; try { m = e.soundSlots(RES, SND_SLOTS) || {}; } catch { return; }
  const j = JSON.stringify(m); if (j === sndJ) return;
  sndJ = j; sndMap = m; for (const p of all()) send(p, "pkboat:snds", sndMap);
}
setInterval(sndSlots, 5000); setTimeout(sndSlots, 1500);
Events.onClient("pkboat:hello", (p) => { for (const m of [spotSent, listSent, goalSent]) m.delete(p.id); send(p, "pkboat:snds", sndMap); const b = boatOfPlayer(p.id); if (b && b.phase === "sail") send(p, "pkboat:ride", { on: true, night: cfg.night }); });
Events.onClient("pkboat:press", (p, raw) => { if (parseD(raw).what === "boat") board(p); });
Events.onClient("pkboat:key", (p, raw) => pressed(p, String(parseD(raw).id || "")));
Events.onClient("pkboat:skipList", (p) => skipList(p));
Events.onClient("pkboat:card", (p) => sawCard(p));
Events.onClient("pkboat:trail", (p, raw) => { const m = clip(parseD(raw).mode, 12); trail = { mode: m, bad: !!parseD(raw).bad, to: clip(parseD(raw).id, 12), at: now(), name: nameOf(p) }; console.log(`[${RES}] guide trail for ${nameOf(p)}: ${m}`); });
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
  const key = charKey(p), miss = missing(), at = posOf(p), t = people.todo[key], m = (q) => { const v = distM(at, q); return Number.isFinite(v) ? `${Math.round(v)} ม.` : "คนละแผนที่"; };
  say(p, `Portkey_Boat v${VERSION} · ${cfg.on ? "เปิด" : "ปิด"}${miss.length ? ` · ยังขาด: ${miss.join(", ")}` : " · จุดครบ"}`);
  say(p, `คุณ: ${isNew(p, key) ? "เด็กใหม่ นั่งเรือได้" : people.done[key] ? "เคยนั่งเรือแล้ว" : `มีบ้านแล้ว (${houseOf(p)})`}${stageOf(key) ? ` · ${{ dock: "รอเรือ", ride: "อยู่บนเรือ" }[stageOf(key)] || ""}` : ""}${cfg.stand ? ` · ห่างจุดเริ่ม ${m(cfg.stand)}` : ""}${dockSpot() ? ` · ห่างท่าเรือ ${m(dockSpot())}` : ""}`);
  say(p, `รายการแนะนำ: ${!t ? "ยังไม่เริ่ม" : t.done ? "ทำครบแล้ว" : `หน้า ${t.page} · ${itemsOf(t.page).filter((x) => t.hit.includes(x.id)).length}/${itemsOf(t.page).length} ข้อ`} · เรือ ${boats.size} ลำ${dockBoat ? ` (ที่ท่า: ${dockBoat.phase})` : ""}`);
  say(p, `รถไฟ: ${trainText()} · เสียงรถไฟ: ${muteState} · เวลาเกม ${clockNow() === null ? "?" : hhmm(clockNow())}`);
  say(p, `ทางหิ่งห้อย: ${Object.keys(GOALS).map((id) => `${GOALS[id][2]} ${walkOf(id) ? `${cfg.walks[id].m} ม.` : cfg.walks[id] ? "ปลายทางย้าย" : "ยังไม่บันทึก"}`).join(" · ")}`);
  say(p, `จุดคัดสรร: ${targetOf() ? (cfg.target ? "ตั้งเอง" : "จากระบบคัดสรรบ้าน") : "ไม่พบ"} · ร้านไม้: ${shopOf() ? (cfg.shop ? "ตั้งเอง" : "จากระบบร้านค้า") : "ไม่พบ"} · นำทางล่าสุด: ${trail.mode ? `${({ gold: "แสงของเกม", fly: trail.bad ? "ดวงทอง (แบบที่เลือกขึ้นไม่ได้)" : "หิ่งห้อย" })[trail.mode] || "ป้ายบอกระยะ"} ไป${(GOALS[trail.to] || [])[2] || "?"} (${trail.name})` : "ยังไม่มี"}`);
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
  const at = posOf(p), d = (q) => { const m = distM(at, q); return q && Number.isFinite(m) ? Math.round(m) : null; }, from = (own, q) => (q ? (own ? "set" : "auto") : "");
  return {
    version: VERSION, missing: missing(), ready: ready(), sample: !!sample, trainText: trainText(), rec: (recs.get(p.id) || {}).list || "", flies: FLIES.map(([id, n]) => [id, n]), walks: Object.fromEntries(Object.keys(GOALS).map((id) => [id, cfg.walks[id] ? { m: cfg.walks[id].m, ok: !!walkOf(id) } : null])), target: from(cfg.target, targetOf()), shop: from(cfg.shop, shopOf()),
    cfg: Object.fromEntries(["on", "train", "night", "boatSpeed", "boat", "fwd", "hull", "pose", "seats", "lantern", "trainAlways", "trainFrom", "trainTo", "trainShift", "trainMute", "title", "sub", "titleS", "titleBoat", "tickVol", "reward", "fly"].map((k) => [k, cfg[k]])),
    d: { stand: d(cfg.stand), pier: d(dockSpot()), dock: d(cfg.dock), land: d(cfg.land), target: d(targetOf()), shop: d(shopOf()) }, route: cfg.route.map(d), viaDock: cfg.viaDock.map(d), via: cfg.via.map(d), viaShop: cfg.viaShop.map(d),
    ride: boatOk() ? { m: Math.round(routePath().total / 100), sec: Math.round(routePath().total / cfg.boatSpeed) } : null,
    list: [1, 2].map((page) => ({ page, head: HEAD[page], items: LIST[page].map(([id, text, key]) => ({ id, text: itemCfg(id).text || text, key: key ? itemCfg(id).key || key : "", on: itemOn(id), must: MUST.has(id) })) })),
    boats: BOATS.map(([id, n]) => [id, n]), poses: POSES.map(([id, n]) => [id, n]),
    players: all().map((o) => { const k = charKey(o), t = people.todo[k]; return { id: o.id, name: nameOf(o), isNew: isNew(o, k), page: t ? (t.done ? 3 : t.page) : 0, stage: boatOfPlayer(o.id) ? "ride" : stageOf(k) }; }),
  };
}
const here = (a) => { const q = posOf(a); return q ? { x: r1(q.x), y: r1(q.y), z: r1(q.z), yaw: r1(q.yaw), areaId: q.areaId } : null; };
const NOPOS = "อ่านตำแหน่งของคุณไม่ได้";
const NUMS = { boatSpeed: [100, 1500], tickVol: [0, 100], reward: [0, 100000], trainFrom: [0, 23], trainTo: [0, 23], trainShift: [-300, 300] };
const AXES = { dock: ["x", "y", "z", "yaw"], lantern: ["x", "y", "z", "yaw", "scale", "power"], hull: ["x", "y", "z"], seatAll: ["x", "y", "z"], seat: ["x", "y", "z", "yaw"] };
const listOf = (k) => (["route", "viaDock", "via", "viaShop"].includes(k) ? cfg[k] : null);
const KEYS_OK = /^(F([1-9]|1[0-2])|[A-Z0-9])( (F([1-9]|1[0-2])|[A-Z0-9])){0,2}$/;
/** ค่าเปลี่ยน: เรือตัวอย่างขึ้นใหม่ตามค่าล่าสุด */
function changed(what) {
  routeCache = null; save("config");
  if (what === "boat" && sample) showSample();
  spotSent.clear();
}
/** เริ่มบันทึกทางเดินของหิ่งห้อย: ต้องเริ่มใกล้จุดที่เด็กใหม่เริ่มเดินจริง */
function recWalk(a, id) {
  if (!Object.hasOwn(GOALS, id)) return err("ไม่รู้จักทางนี้"); const q = posOf(a); if (!q) return err(NOPOS); if (boatOfPlayer(a.id)) return err("หยุดทดสอบก่อน");
  const [from, name, max] = { dock: [cfg.stand, "จุดเริ่มที่สถานี", START_M], sort: [cfg.land, "จุดขึ้นฝั่ง", 60], wand: [targetOf(), "จุดคัดสรรบ้าน", 100] }[id];
  if (!from) return err(`ตั้ง${name}ก่อน`); if (!GOALS[id][0]()) return err(`ตั้ง${GOALS[id][2]}ก่อน`); if (distM(q, from) > max) return err(`ไปที่${name}ก่อน (ไม่เกิน ${max} ม.)`);
  send(a, "pkboat:guide", { off: true }); goalSent.delete(a.id);
  recs.set(a.id, { list: id, pts: [spotOf(q)], m: 0, mark: q, t0: now(), sent: 0 }); return `⏺ กำลังบันทึก ปิดเมนูแล้วเดินไป${GOALS[id][2]} (เดินบนพื้น ไม่ขี่ไม้กวาด)`;
}
function saveWalk(a, r) {
  const e = r.pts[r.pts.length - 1], d = distM(e, GOALS[r.list][0]()); if (!(d <= WALK_END_M)) return err(`ยังไม่ถึง${GOALS[r.list][2]}${Number.isFinite(d) ? ` เหลืออีก ${Math.round(d)} ม.` : ""} · เดินต่อแล้วกดจบใหม่`);
  const pts = P.simplify(r.pts, 25, WALK_MAX); if (pts.length < 2) return err("บันทึกไม่ได้ ลองใหม่อีกครั้ง");
  cfg.walks[r.list] = { areaId: e.areaId, m: Math.round(r.m), pts: pts.map((q) => [Math.round(q.x), Math.round(q.y), Math.round(q.z)]) }; recEnd(a.id); changed(); return `บันทึก${recName(r.list)}แล้ว ${Math.round(r.m)} ม. · กด ✨ ลองแสง เพื่อดู`;
}
const ADMIN = {
  set(a, d) {
    for (const [k, [lo, hi]] of Object.entries(NUMS)) if (d[k] !== undefined) { const n = Number(d[k]); if (d[k] === "" || !Number.isFinite(n) || n < lo || n > hi) return err(`ต้องเป็นตัวเลข ${lo}–${hi}`); cfg[k] = Math.round(n); }
    for (const k of ["on", "train", "night", "trainAlways", "trainMute", "titleBoat"]) if (d[k] !== undefined) cfg[k] = !!d[k];
    if (d.title !== undefined) { const v = clip(d.title, 30); if (!v) return err("ใส่ข้อความก่อน"); cfg.title = v; }
    if (d.sub !== undefined) cfg.sub = clip(d.sub, 60);
    if (d.fly !== undefined && FLIES.some(([id]) => id === d.fly)) cfg.fly = d.fly;
    if (d.pose !== undefined && POSES.some(([id]) => id === d.pose)) cfg.pose = d.pose;
    if (d.boat !== undefined && d.boat !== cfg.boat && BOATS.some(([id]) => id === d.boat)) {
      cfg.boatSets[cfg.boat] = JSON.parse(JSON.stringify(Object.fromEntries(LAYOUT.map((k) => [k, cfg[k]]))));
      Object.assign(cfg, layoutOf(d.boat), cfg.boatSets[d.boat] || {}); delete cfg.boatSets[d.boat]; cfg.boat = d.boat;
    }
    changed(d.boat !== undefined || d.pose !== undefined ? "boat" : ""); trainTick(); return "บันทึกแล้ว";
  },
  stand(a) { const q = here(a); if (!q) return err(NOPOS); cfg.stand = q; changed(); return `ตั้งจุดเริ่มแล้ว · เด็กใหม่ที่เกิดในระยะ ${START_M} ม. จะเห็นรายการเอง`; },
  pier(a) { const q = here(a); if (!q) return err(NOPOS); if (!cfg.dock) return err("วางเรือก่อน"); if (distM(q, cfg.dock) > 30) return err("ต้องอยู่ใกล้เรือ ไม่เกิน 30 ม."); cfg.pier = q; changed(); return "ตั้งจุดยืนรอเรือแล้ว · แสงทองจะพามาตรงนี้"; },
  drag(a, d) { return startDrag(a, String(d.tab || "")); },
  rec(a, d) {
    if (d.list && d.list !== "route") return recWalk(a, String(d.list));
    const q = posOf(a); if (!q) return err(NOPOS); if (!cfg.dock) return err("วางเรือก่อน"); if (boatOfPlayer(a.id)) return err("หยุดทดสอบก่อน");
    if (distM(q, cfg.dock) > 60) return err("ไปที่เรือก่อน (ไม่เกิน 60 ม.)");
    recs.set(a.id, { list: "route", pts: [spotOf(cfg.dock), spotOf(q)], m: 0, mark: q, t0: now(), sent: 0 });
    return "⏺ กำลังบันทึก ปิดเมนูแล้วขี่ไม้กวาดไปโรงเรือได้เลย";
  },
  recStop(a) {
    const r = recs.get(a.id); if (!r) return err("ไม่ได้บันทึกอยู่"); if (r.m < 3) return err("ยังไปไม่ถึง 3 ม. ไปต่อก่อน หรือกดยกเลิก");
    const q = here(a); if (q && distM(q, r.pts[r.pts.length - 1]) < 40) r.pts.push(spotOf(q));
    if (r.list !== "route") return saveWalk(a, r);
    const pts = P.simplify(P.trimStart(r.pts, 800), 100, MAX_POINTS + 1, true).slice(1); if (!pts.length) return err("บันทึกไม่ได้ ลองใหม่อีกครั้ง");
    cfg.route = pts; recEnd(a.id); changed(); return `บันทึกเส้นทางเรือแล้ว ${Math.round(r.m)} ม.`;
  },
  recCancel(a) { if (!recs.has(a.id)) return err("ไม่ได้บันทึกอยู่"); recEnd(a.id); return "ยกเลิกแล้ว · เส้นทางเดิมยังอยู่"; },
  walkClear(a, d) { if (!Object.hasOwn(cfg.walks, d.list)) return err("ยังไม่ได้บันทึกทางนี้"); delete cfg.walks[d.list]; changed(); return "ลบทางเดินแล้ว · กลับไปใช้แสงของเกม"; },
  flyShow(a) {
    const q = here(a); if (!q) return err(NOPOS); const r = (q.yaw * Math.PI) / 180, at = (m) => [r1(q.x + Math.cos(r) * m * 100), r1(q.y + Math.sin(r) * m * 100), q.z], e = at(25);
    goalSent.delete(a.id); send(a, "pkboat:guide", { id: "demo", x: e[0], y: e[1], z: e[2], area: areaOf(q), via: [], label: "ตัวอย่าง", hint: "ตัวอย่างหิ่งห้อย เดินตามไปข้างหน้า", walk: [at(2), e], fx: flyFx(), ttl: 60000 }); return "ปิดเมนูแล้วดูข้างหน้าคุณ · หายเองใน 1 นาที";
  },
  add(a, d) {
    const l = listOf(d.list), q = here(a); if (!l) return err("ไม่รู้จักรายการนี้"); if (!q) return err(NOPOS);
    if (l.length >= MAX_POINTS) return err(`ปักได้ไม่เกิน ${MAX_POINTS} จุด`);
    const flat = d.list === "route", ref = flat ? cfg.dock : null; if (flat && !ref) return err("วางเรือก่อน");
    if (ref && q.areaId !== ref.areaId) return err("ต้องอยู่แผนที่เดียวกัน");
    const last = l[l.length - 1] || ref;
    if (last && Math.hypot(last.x - q.x, last.y - q.y, flat ? 0 : last.z - q.z) < 100) return err("ใกล้จุดก่อนหน้าเกินไป (ห่างอย่างน้อย 1 ม.)");
    l.push({ x: q.x, y: q.y, z: q.z, areaId: q.areaId }); changed(); return `📍 ปักจุดที่ ${l.length} แล้ว`;
  },
  undo(a, d) { const l = listOf(d.list); if (!l || !l.length) return err("ไม่มีจุดให้ลบ"); l.pop(); changed(); return "ลบจุดล่าสุดแล้ว"; },
  clear(a, d) { const l = listOf(d.list); if (!l) return err("ไม่รู้จักรายการนี้"); l.length = 0; changed(); return "ล้างจุดแล้ว"; },
  dock(a) { const q = here(a); if (!q) return err(NOPOS); if (dockBoat) return err("มีเรือจริงจอดอยู่ รอเรือออกก่อน"); const r = (q.yaw * Math.PI) / 180; cfg.pier = q; cfg.dock = { ...q, x: r1(q.x + Math.cos(r) * 300), y: r1(q.y + Math.sin(r) * 300), z: r1(q.z - 90 - (cfg.boat === "moor" ? 150 : 0)) }; changed(); showSample(); return "วางเรือตัวอย่างข้างหน้าคุณแล้ว · เลื่อนให้พอดีน้ำ"; },
  sample(a) { if (sample) { dropSample(); return "เก็บเรือตัวอย่างแล้ว"; } if (!cfg.dock) return err("วางเรือก่อน"); return showSample() ? "เรือตัวอย่างจอดที่ท่าแล้ว (หายเองใน 10 นาที)" : err(dockBoat ? "มีเรือจริงจอดอยู่ รอเรือออกก่อน" : "สร้างเรือไม่ได้ ลองเปลี่ยนแบบเรือ"); },
  nudge(a, d) {
    const what = String(d.what || ""), i = Math.round(num(d.i, 0, 3, 0)), o = what === "seat" ? cfg.seats[i] : ["dock", "lantern", "hull"].includes(what) ? cfg[what] : what === "seatAll" ? cfg.seats[0] : null, v = num(d.v, -500, 500, 0);
    if (!o || !AXES[what].includes(d.k) || !v) return err("ปรับไม่ได้");
    if (what === "seatAll") for (const s of cfg.seats) s[d.k] = r1(num(s[d.k] + v, -1000, 1000, 0));
    else if (what === "dock" && (d.k === "x" || d.k === "y")) { const r = ((o.yaw + (d.k === "y" ? 90 : 0)) * Math.PI) / 180; o.x = r1(o.x + Math.cos(r) * v); o.y = r1(o.y + Math.sin(r) * v); }   // หน้า-หลัง / ซ้าย-ขวา ตามหัวเรือ
    else if (d.k === "scale" || d.k === "power") o[d.k] = Math.round(num(o[d.k] + v, 0.05, 20, 1) * 100) / 100;
    else if (["yaw", "pitch", "roll"].includes(d.k)) o[d.k] = r1(P.wrap(o[d.k] + v));
    else o[d.k] = r1(num(o[d.k] + v, what === "dock" ? -1e7 : -1000, what === "dock" ? 1e7 : 1000, 0));
    save("config"); routeCache = null;
    if (sample) showSample();
    return null;
  },
  fwd() { cfg.fwd = P.wrap(cfg.fwd + 90); changed("boat"); return "หมุนโมเดลเรือ 90° แล้ว"; },
  lanternOn() { cfg.lantern.on = !cfg.lantern.on; changed("boat"); return null; },
  seats(a, d) { const n = Math.round(num(d.n, 1, 4, 4)); while (cfg.seats.length < n) cfg.seats.push({ ...(layoutOf(cfg.boat).seats[cfg.seats.length] || { ...cfg.seats[cfg.seats.length - 1], x: r1(cfg.seats[cfg.seats.length - 1].x - 60) }) }); cfg.seats.length = n; changed("boat"); return `ที่นั่ง ${n} ที่`; },
  land(a) { const q = here(a); if (!q) return err(NOPOS); cfg.land = q; changed(); return "ตั้งจุดขึ้นฝั่งแล้ว"; },
  target(a, d) { if (d.auto) { cfg.target = null; changed(); return targetOf() ? "ใช้จุดลงทะเบียนของระบบคัดสรรบ้าน" : err("ยังไม่ได้ตั้งจุดลงทะเบียนในระบบคัดสรรบ้าน"); } const q = here(a); if (!q) return err(NOPOS); cfg.target = q; changed(); return "ตั้งปลายทางแสงทองแล้ว"; },
  shop(a, d) { if (d.auto) { cfg.shop = null; changed(); return shopOf() ? "ใช้ร้านไม้กายสิทธิ์ของระบบร้านค้า" : err("ยังไม่มีร้านไม้กายสิทธิ์ในระบบร้านค้า"); } const q = here(a); if (!q) return err(NOPOS); cfg.shop = q; changed(); return "ตั้งจุดร้านไม้กายสิทธิ์แล้ว"; },
  titleHere(a) { const q = here(a); if (!q) return err(NOPOS); if (!cfg.dock || !cfg.route.length) return err("วางเรือและปักเส้นทางเรือก่อน"); const n = P.nearestS(routePath(), q); cfg.titleS = Math.round((n.s / routePath().total) * 1000) / 1000; changed(); return `ข้อความขึ้นตอนเรือแล่นได้ ${Math.round(cfg.titleS * 100)}% ของทาง`; },
  item(a, d) {
    const o = [...LIST[1], ...LIST[2]].find(([id]) => id === d.id); if (!o) return err("ไม่พบข้อนี้"); const c = { ...itemCfg(d.id) };
    if (d.on !== undefined) { if (MUST.has(d.id)) return err("ข้อนี้ปิดไม่ได้ เพราะเป็นทางไปโรงเรียน"); c.on = !!d.on; }
    if (d.text !== undefined) { const v = clip(d.text, 40); if (v && v !== o[1]) c.text = v; else delete c.text; }
    if (d.key !== undefined) { const v = clip(d.key, 12).toUpperCase().replace(/[\s,+]+/g, " "); if (!o[2]) return err("ข้อนี้ไม่ใช้ปุ่ม"); if (v && !KEYS_OK.test(v)) return err("ใส่ชื่อปุ่ม เช่น F5 หรือ C K"); if (v && v !== o[2]) c.key = v; else delete c.key; }
    cfg.todo[d.id] = c; save("config"); return "บันทึกแล้ว";
  },
  preview(a, d) {
    if (d.what === "end") { send(a, "pkboat:finale", { title: cfg.title, sub: cfg.sub, v: cfg.tickVol / 100, preview: true }); return "ปิดเมนูเพื่อดู"; }
    const page = d.what === "2" ? 2 : 1, l = itemsOf(page); send(a, "pkboat:list", { ...listOfPage(page, l.slice(0, 1).map((x) => x.id)), preview: true }); return "ปิดเมนูเพื่อดู · หายเองใน 20 วิ";
  },
  testTrail(a, d) {
    if (!Object.hasOwn(GOALS, d.to)) return err("ไม่รู้จักปลายทาง"); const g = goalMsg(d.to); if (!g) return err("ยังไม่ได้ตั้งปลายทางนี้"); const at = posOf(a);
    if (at && areaOf(at) !== g.area) return err("ปลายทางอยู่คนละแผนที่"); send(a, "pkboat:guide", { ...g, ttl: TEST_MS }); return "✨ เรียกแสงทองแล้ว ปิดเมนูแล้วเดินตามได้เลย";
  },
  testRide(a) {
    if (!boatOk()) return err(`ยังขาด: ${missing().join(", ")}`); if (boatOfPlayer(a.id)) return err("คุณอยู่ระหว่างทดสอบแล้ว"); if (dockBoat) return err("มีเรือจริงจอดอยู่ รอเรือออกก่อน"); if (leaving()) return err("เรือเพิ่งออกจากท่า รอให้แล่นไปไกลกว่านี้ก่อน");
    if (distM(posOf(a), dockSpot()) > 60) return err("ไปที่ท่าเรือก่อน");
    const b = callBoat(true); if (!b) return err("สร้างเรือไม่ได้ ลองเปลี่ยนแบบเรือ");
    Object.assign(b, { phase: "wait", x: cfg.dock.x, y: cfg.dock.y }); place(b); if (!seat(b, a)) { killBoat(b); return err("ขึ้นเรือไม่ได้ ลงจากไม้กวาดก่อน"); }
    return "▶ เรือกำลังออก";
  },
  stop(a) {
    const b = boatOfPlayer(a.id); goalSent.delete(a.id); send(a, "pkboat:guide", { off: true });
    if (b && b.test) { b.seats.fill(null); send(a, "pkboat:ride", { on: false }); const d = dockSpot(); quiet(() => a.detach({ x: d.x, y: d.y, z: d.z, yaw: 0 })); killBoat(b); }
    return "หยุดทดสอบแล้ว";
  },
  reset(a, d) { const p = byId(d.id) || all().find((o) => String(o.id) === String(d.id)); if (!p) return err("ผู้เล่นออกไปแล้ว"); const k = charKey(p); delete people.done[k]; people.again[k] = true; delete people.todo[k]; setStage(k, ""); spotSent.delete(p.id); log("boatReset", a, { who: nameOf(p) }); return `${nameOf(p)} เริ่มใหม่ได้แล้ว · ไปที่จุดเริ่มแล้วรายการจะขึ้น`; },
  goto(a, d) { const q = { stand: cfg.stand, dock: dockSpot(), shop: shopOf(), land: cfg.land, target: targetOf() }[d.to]; if (!q) return err("ยังไม่ได้ตั้งจุดนี้"); return tryDo("admin warp", () => { a.teleport(q.x, q.y, q.z, { snapToGround: true }); return null; }, err("วาร์ปไม่ได้")); },
};
let warnedHost = false;
function registerAdmin() {
  const h = host(); if (!h) { if (!warnedHost) console.warn(`[${RES}] sixski-admin not found: admin page off`); warnedHost = true; return false; }
  return tryDo("register admin page", () => {
    h.registerPerms(RES, [["boatManage", "ตั้งค่าเรือรับเด็กใหม่"]], "เรือเด็กใหม่");
    h.registerPage({ id: PAGE_ID, name: "⛵ รับเด็กใหม่", resource: RES, inMenu: true, script: `/${RES}/ui/admin-page.js?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`, show: can, state: pageState,
      act(p, type, data) { if (!can(p)) return err("คุณไม่มีสิทธิ์"); const fn = Object.hasOwn(ADMIN, type) ? ADMIN[type] : null; if (!fn) return err("ไม่รู้จักคำสั่งนี้"); if (drag && ["set", "dock", "sample", "nudge", "fwd", "lanternOn", "seats", "testRide"].includes(type)) return err("มีแอดมินกำลังลากปรับเรืออยู่"); const r = fn(p, data && typeof data === "object" ? data : {}); refreshAdmin(); return r; } });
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
  if (drag) endDrag("stop");
  for (const b of [...boats]) { for (const s of aboard(b)) { const p = byId(s.id), d = dockSpot(); if (p && d) quiet(() => p.detach({ x: d.x, y: d.y, z: d.z, yaw: 0 })); } killBoat(b); }
  dropSample(); if (trainMine) quiet(() => World.hogwartsExpress.despawn());
  quiet(() => host() && host().unregisterPage(PAGE_ID)); saveNow("config"); saveNow("players");
});
