// =====================================================================
// Portkey_Props (ฝั่งเซิร์ฟเวอร์)  v1.4.1
// เสกพร็อพจากไฟล์เกม แล้วจัดวางด้วยเมาส์ (ย้าย X/Y/Z, หมุน, เอียง) เฉพาะแอดมิน
// v1.3.0 ใช้เมนู ADMIN ของ sixski-admin v1.8.0 ขึ้นไป (หน้า 🪑 พร็อพ) · ไม่ต้องมี Portkey_Admin แล้ว
// ข้อมูลเก็บที่ data\Portkey_Props\ (props.json, settings.json, recent.json …)
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_Props";
const VERSION = "1.25.0";

// ---------------------------------------------------------------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+ หน้า "ป้าย F"): ปุ่ม ชื่อป้าย ความสูง ระยะ มาจากตัวกลาง
// ครั้งแรกที่ลงทะเบียน ตัวกลางจำค่าเดิมของระบบนี้ไว้ · ไม่มี sixski-hud = ใช้ค่าเดิมและป้ายเดิม
// ---------------------------------------------------------------------
const FP_DEF = {
  "Portkey_Props.rite": () => ({ name: "จุดพิธีหมวกคัดสรร", key: "f", text: "เริ่ม {ชื่อ}", zCm: 70, rangeM: num(settings.riteRangeCm, 80, 600, 200) / 100 }),
};
const fpLive = {};   // id -> ค่าจากตัวกลาง
const fpOf = (id) => fpLive[id] || FP_DEF[id]();
function fpChanged() { schedulePushRites(); }
const riteCm = () => fpOf("Portkey_Props.rite").rangeM * 100;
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

// ---------------------------------------------------------------------
// เชื่อมกับเมนู ADMIN (sixski-admin v1.8.0+) · ยศ/สิทธิ์ใช้ของ sixski-admin
// ---------------------------------------------------------------------
const HOST = "sixski-admin";
const PAGE_ID = "props", HALL_ID = "hall";   // v1.12.0 หน้า 🏛 ห้องโถงใหญ่ (อาหาร / ที่นั่ง / อีเวนต์)
let hostApi = null;
function host() {
  if (!hostApi) { try { hostApi = Exports.get(HOST, "api"); } catch { hostApi = null; } }
  return hostApi && typeof hostApi.registerPage === "function" ? hostApi : null;
}
const can = (player, perm) => { try { return !!(host() && host().can(player, `${RES}.${perm}`)); } catch { return false; } };
const sessionOf = (player) => (player ? { name: String(player.nickname || ""), accountId: String(player.accountId || "") } : null);
const log = (type, actor, target, detail) => { try { host() && host().log(type, actor, target, detail); } catch { /* ไม่เป็นไร */ } };
function send(player, event, payload) { try { player.emit(event, JSON.stringify(payload)); } catch { /* ออกไปแล้ว */ } }
function toast(player, text, ok = true) { try { if (host()) host().notify(player, text, ok, RES); else player.sendChat(`[Props] ${text}`); } catch { /* ไม่เป็นไร */ } }
function refreshMenus() { try { host() && host().refreshPage(PAGE_ID); host() && host().refreshPage(HALL_ID); } catch { /* ไม่เป็นไร */ } }
const menuKey = () => { try { return String((host() && host().menuKey()) || "home"); } catch { return "home"; } };
// ระหว่างจัดวาง: ปิดเมนู ADMIN · เสร็จแล้วเปิดกลับมาที่หน้าที่กดเข้ามา
const lastPage = new Map();   // player.id -> หน้าที่กดล่าสุด
function hold(player) { try { host() && host().hold(player); } catch { /* ไม่เป็นไร */ } }
function release(player, back = true) { try { host() && host().release(player, back ? lastPage.get(player.id) || PAGE_ID : ""); } catch { /* ไม่เป็นไร */ } }

// ---------------------------------------------------------------------
// ที่เก็บไฟล์ (แบบเดียวกับ Portkey_Farm)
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
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^﻿/, "")); } catch { return fallback; } }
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
const saveHooks = {}; // v1.4.0 ชื่อ store -> ฟังก์ชันที่เรียกเมื่อข้อมูลเปลี่ยน
function save(name) {
  if (saveHooks[name]) { try { saveHooks[name](); } catch (e) { console.warn(`[${RES}] hook ${name}: ${e.message}`); } }
  const s = stores[name];
  if (!s || s.timer) return;
  s.timer = setTimeout(() => { s.timer = null; writeJson(s.file, s.data); }, 1000);
}
function flushAll() { for (const s of Object.values(stores)) { if (s.timer) { clearTimeout(s.timer); s.timer = null; } writeJson(s.file, s.data); } }

// ---------------------------------------------------------------------
// ข้อมูล
// ---------------------------------------------------------------------
const DEFAULT_SETTINGS = {
  // ปุ่มในโหมดจัดวาง (ชื่อปุ่มแบบเดียวกับ Portkey_Admin)
  keys: { place: "num0", cancel: "backspace", mode: "r" },
  moveSteps: [0.1, 1, 5, 10, 50],     // ซม.
  rotSteps: [1, 5, 15, 45, 90],        // องศา
  moveStep: 1,
  rotStep: 15,
  fineDivisor: 10,                     // กด Shift ค้าง = ก้าวเล็กลงกี่เท่า
  spawnAheadCm: 200,                   // พร็อพใหม่โผล่ห่างตัวกี่ ซม.
  groundOffsetCm: 95,                  // ความสูงตัวละครถึงพื้น
  maxProps: 2000,
  maxEditRangeM: 100,                  // ลากพร็อพไปไกลจากตัวได้กี่เมตร
  streamRangeM: 300,                   // ผู้เล่นเห็นพร็อพจากระยะกี่เมตร
  // วิธีส่งค่าเอียงให้เกม: "euler" = Vector3(pitch, yaw, roll) / "eulerRPY" = Vector3(roll, pitch, yaw) / "quat" = Quaternion
  // ถ้าเอียงแล้วแกนสลับ ลองเปลี่ยนค่านี้ในเมนู ADMIN > 🪑 พร็อพ > ⚙️ ตั้งค่า
  rotationMode: "euler",
  // v1.2.0
  editStyle: "simple",      // v1.2.1 "simple" = ลูกศร/วง + R + Enter · "blender" = G/R/S แบบ Blender
  autoSeats: true,          // v1.4.0 เก้าอี้/ม้านั่งในหมวดแนะนำ วางแล้วมีจุดนั่งให้เลย
  seatRangeCm: 150,         // v1.4.0 เข้าใกล้จุดนั่งแค่ไหนถึงขึ้นเพชร (v1.9.0 คลิกขวาค้างเลือกจุด)
  seatBarFadeSec: 5,        // v1.6.16 แถบท่านั่ง (← → เปลี่ยนท่า · E ลุก) จางหายหลังนั่ง / เปลี่ยนท่า กี่วินาที · 0 = โชว์ตลอด
  riteRangeCm: 200,         // v1.5.0 เข้าใกล้จุดพิธีแค่ไหนถึงกด F ได้
  riteDebug: true,          // v1.6.1 เขียน log ทุกขั้นของจุดพิธี / หมวกคัดสรร
  // v1.6.4 👁 ระยะมองเห็นป้ายลอยทุกระบบ (ม.) · npc = null ใช้ค่าเดิมของหน้าสัตว์เลี้ยง · fade = % ของระยะที่เริ่มจาง
  labels: { rite: 30, say: 40, npc: null, pet: 30, shop: 25, dun: 40, warp: 30, fade: 50 },
  levelEdit: true,          // เปิดระบบแก้ไขของตัวเกม (ซ่อน / หยิบมาแก้ / ปิดปุ่ม F)
  selectLight: true,        // ไฟส่องชิ้นที่เลือกในโหมดจัดฉาก (ผู้เล่นใกล้ ๆ เห็นด้วย)
  sceneKeys: { finish: "" }, // ว่าง = ใช้ปุ่มเปิดเมนูแอดมิน
};
const settings = store("settings", DEFAULT_SETTINGS);
for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) if (settings[k] === undefined) settings[k] = JSON.parse(JSON.stringify(v));
for (const [k, v] of Object.entries(DEFAULT_SETTINGS.keys)) if (!settings.keys[k]) settings.keys[k] = v;
const propsData = store("props", { list: [] });
// v1.1.0 ⭐ ใช้ได้ (1) / 🚫 ซ่อน (-1) ของแต่ละโมเดล ใช้ร่วมกันทุกแอดมิน
const flagsData = store("catalog-flags", { flags: {} });
if (!flagsData.flags || typeof flagsData.flags !== "object") flagsData.flags = {};
// v1.2.0 ของตัวเกมที่แก้ไข: hidden = ซ่อน (รวมชิ้นที่ "หยิบมาแก้"), noF = ปิดปุ่ม F
const levelData = store("level-edits", { hidden: {}, noF: {} });
if (!levelData.hidden || typeof levelData.hidden !== "object") levelData.hidden = {};
if (!levelData.noF || typeof levelData.noF !== "object") levelData.noF = {};
const LEVEL_KEY_RX = /^[A-Za-z0-9_\-]{1,120}:[A-Za-z0-9_\-.]{1,200}(#\d{1,6})?$/;
const hasLevelApi = () => typeof LevelObjects !== "undefined" && LevelObjects && typeof LevelObjects.hide === "function";
function levelHide(key, info) {
  if (!LEVEL_KEY_RX.test(key) || !hasLevelApi()) return false;
  let ok = false; try { ok = LevelObjects.hide(key) !== false; } catch (e) { console.warn(`[${RES}] LevelObjects.hide ${key}: ${e.message}`); return false; }
  if (ok) { levelData.hidden[key] = { ...(levelData.hidden[key] || {}), ...(info || {}), at: (levelData.hidden[key] || {}).at || Date.now() }; save("level-edits"); }
  return ok;
}
function levelShow(key) {
  if (!levelData.hidden[key]) return false;
  try { if (hasLevelApi() && !hall.tables.holds(key)) LevelObjects.show(key); } catch { /* ไม่เป็นไร */ }   // v1.15.0 โต๊ะที่เก็บอยู่ยังซ่อนต่อ
  delete levelData.hidden[key]; save("level-edits");
  return true;
}
function levelNoF(key, off, info) {
  if (!LEVEL_KEY_RX.test(key) || !hasLevelApi()) return false;
  try {
    if (off) { LevelObjects.disableInteraction(key); levelData.noF[key] = { ...(info || {}), at: Date.now() }; }
    else { if (!hall.tables.holdsF(key)) LevelObjects.enableInteraction(key); delete levelData.noF[key]; }
  } catch (e) { console.warn(`[${RES}] interaction ${key}: ${e.message}`); return false; }
  save("level-edits");
  return true;
}
function applyLevelEdits() {
  if (!hasLevelApi()) { if (Object.keys(levelData.hidden).length) console.warn(`[${RES}] LevelObjects API not found: game objects stay visible`); return; }
  if (settings.levelEdit === false) return;
  let n = 0, f = 0;
  for (const key of Object.keys(levelData.hidden)) { try { if (LevelObjects.hide(key) !== false) n++; } catch { /* ไม่เป็นไร */ } }
  for (const key of Object.keys(levelData.noF)) { try { LevelObjects.disableInteraction(key); f++; } catch { /* ไม่เป็นไร */ } }
  if (n || f) console.log(`[${RES}] level edits applied: ${n} hidden, ${f} F prompts off`);
}
function setFlag(path, v) {
  if (!isGamePath(path)) return false;
  v = Number(v);
  if (v === 1 || v === -1) flagsData.flags[path] = v; else delete flagsData.flags[path];
  save("catalog-flags");
  return true;
}
if (!Array.isArray(propsData.list)) propsData.list = [];
// v1.3.0 🕘 ใช้ล่าสุด (แยกต่อแอดมิน 20 ชิ้น)
const recentData = store("recent", { byAcc: {} });
if (!recentData.byAcc || typeof recentData.byAcc !== "object") recentData.byAcc = {};
function addRecent(player, model, name) {
  const acc = String((player && player.accountId) || (player && player.nickname) || "");
  if (!acc || !isGamePath(model)) return;
  const list = (recentData.byAcc[acc] || []).filter((x) => x.p !== model);
  list.unshift({ p: model, n: String(name || shortName(model)).slice(0, 40), at: Date.now() });
  recentData.byAcc[acc] = list.slice(0, 20);
  save("recent");
}

const num = (v, lo, hi, def) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def; };
const round = (v, d = 2) => Math.round(Number(v) * 10 ** d) / 10 ** d;
const isGamePath = (p) => typeof p === "string" && /^\/[A-Za-z0-9_]+(\/[A-Za-z0-9_\-. ]+)+\.[A-Za-z0-9_]+$/.test(p) && p.length < 300;
const wrapDeg = (d) => { d = ((Number(d) || 0) % 360 + 360) % 360; return round(d > 180 ? d - 360 : d, 2); };
const KEY_RX = /^(?:[a-z0-9]|f(?:[1-9]|1[0-2])|num[0-9]|backspace|delete|insert|home|end|pageup|pagedown|enter|space|tab|shift|ctrl|alt)$/;
let idSeq = 0;
const newId = () => `p${Date.now().toString(36)}${(idSeq++ % 1296).toString(36).padStart(2, "0")}`;
const shortName = (p) => (p ? p.slice(p.lastIndexOf("/") + 1).split(".")[0].replace(/^SM_/, "").replace(/_/g, " ") : "");
const propById = (id) => propsData.list.find((x) => x.id === id) || null;

function cleanPose(p, base) {
  base = base || { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, scale: 1 };
  return {
    x: round(num(p.x, -1e7, 1e7, base.x), 2), y: round(num(p.y, -1e7, 1e7, base.y), 2), z: round(num(p.z, -1e7, 1e7, base.z), 2),
    pitch: wrapDeg(p.pitch ?? base.pitch), yaw: wrapDeg(p.yaw ?? base.yaw), roll: wrapDeg(p.roll ?? base.roll),
    scale: round(num(p.scale, 0.05, 20, base.scale), 3),
  };
}

function posOf(player) {
  let loc = null, p = null;
  try { loc = player.location(); } catch { /* ยังไม่พร้อม */ }
  try { p = player.position; } catch { /* ยังไม่พร้อม */ }
  const src = (loc && Number.isFinite(loc.x) ? loc : null) || p;
  if (!src || !Number.isFinite(src.x)) return null;
  return { x: src.x, y: src.y, z: src.z, yaw: (loc && loc.yaw) || 0, areaId: (loc && loc.areaId) || "Overland" };
}

// ---------------------------------------------------------------------
// วัตถุในโลก (WorldObject)
// ---------------------------------------------------------------------
let warnedWO = false;
function vec(x, y, z) { try { if (typeof Vector3 === "function") return new Vector3(x, y, z); } catch { /* ใช้แบบ object */ } return { x, y, z }; }
// FRotator -> FQuat ตามสูตรของ Unreal (องศา)
function quatOf(pitch, yaw, roll) {
  const R = Math.PI / 360;
  const SP = Math.sin(pitch * R), CP = Math.cos(pitch * R), SY = Math.sin(yaw * R), CY = Math.cos(yaw * R), SR = Math.sin(roll * R), CR = Math.cos(roll * R);
  const x = CR * SP * SY - SR * CP * CY, y = -CR * SP * CY - SR * CP * SY, z = CR * CP * SY - SR * SP * CY, w = CR * CP * CY + SR * SP * SY;
  try { if (typeof Quaternion === "function") return new Quaternion(w, x, y, z); } catch { /* ใช้แบบ object */ }
  return { w, x, y, z };
}
function rotValue(pose) {
  const m = settings.rotationMode;
  if (m === "quat") return quatOf(pose.pitch, pose.yaw, pose.roll);
  if (m === "eulerRPY") return vec(pose.roll, pose.pitch, pose.yaw);
  return vec(pose.pitch, pose.yaw, pose.roll);
}
const tilted = (pose) => Math.abs(pose.pitch) > 0.001 || Math.abs(pose.roll) > 0.001;

function spawnObject(key, model, pose, areaId, collision) {
  if (typeof WorldObject === "undefined") { if (!warnedWO) { warnedWO = true; console.error(`[${RES}] WorldObject API not found: props cannot be shown`); } return null; }
  if (!isGamePath(model)) return null;
  let o = null;
  try {
    o = WorldObject.create(key, model, { x: pose.x, y: pose.y, z: pose.z, yaw: pose.yaw, scale: pose.scale, collision: !!collision, streamRange: num(settings.streamRangeM, 10, 2000, 300) * 100 });
  } catch (e) { console.warn(`[${RES}] cannot place ${model}: ${e.message}`); return null; }
  try { if (o && areaId && areaId !== "Overland") o.setVirtualWorld(0, areaId); } catch { /* ไม่เป็นไร */ }
  if (o && tilted(pose)) { try { o.rotation = rotValue(pose); } catch (e) { console.warn(`[${RES}] rotation not applied: ${e.message}`); } }
  return o;
}
const dropObject = (key) => { try { WorldObject.destroy(key); } catch { /* ไม่มีอยู่แล้ว */ } };
// ขยับวัตถุที่มีอยู่ (เกมเลื่อนให้ลื่นทุกเครื่อง) ถ้าไม่ได้ -> สร้างใหม่ทับ key เดิม
// v1.2.1 กันเอียงเพี้ยนตอนลาก: พร็อพที่ไม่ได้เอียง ใช้วิธีเดียวกับตอนวาง (สร้างด้วย yaw) เมื่อหมุน
// และเลื่อนแค่ตำแหน่งเมื่อขยับเฉย ๆ · พร็อพที่เอียงอยู่จึงจะส่งค่าหมุนครบ 3 แกน (ตามตั้งค่า rotationMode)
const lastRot = new Map(); // key -> "pitch,yaw,roll,scale" ที่วัตถุแสดงอยู่
const rotSig = (p) => `${p.pitch},${p.yaw},${p.roll},${p.scale}`;
function movePose(obj, key, model, pose, areaId, collision) {
  const sig = rotSig(pose);
  if (obj && lastRot.get(key) === sig) {
    try { obj.position = vec(pose.x, pose.y, pose.z); return obj; } catch { /* สร้างใหม่ด้านล่าง */ }
  }
  if (obj && tilted(pose)) {
    try { obj.position = vec(pose.x, pose.y, pose.z); obj.rotation = rotValue(pose); lastRot.set(key, sig); return obj; } catch { /* สร้างใหม่ด้านล่าง */ }
  }
  const o = spawnObject(key, model, pose, areaId, collision);
  if (o) lastRot.set(key, sig);
  return o;
}
const propKey = (p) => `${RES}-prop-${p.id}`;
const ghostKey = (pl) => `${RES}-ghost-${pl.id}`;
const objects = new Map(); // prop id -> WorldObject
function showProp(p) { const o = spawnObject(propKey(p), p.model, p, p.areaId, true); if (o) { objects.set(p.id, o); lastRot.set(propKey(p), rotSig(cleanPose(p))); } else objects.delete(p.id); }
const eidOf = (id) => { const o = objects.get(id); try { return o ? Number(o.id) || 0 : 0; } catch { return 0; } };
function hideProp(p) { dropObject(propKey(p)); objects.delete(p.id); }

// ---------------------------------------------------------------------
// โหมดจัดวาง: player.id -> { kind: "new"|"edit", id, model, name, pose, orig, areaId, key, obj, start }
// ---------------------------------------------------------------------
const edits = new Map();
function clientConf() {
  return {
    keys: { ...settings.keys }, moveSteps: settings.moveSteps, rotSteps: settings.rotSteps, moveStep: settings.moveStep, rotStep: settings.rotStep,
    fine: num(settings.fineDivisor, 2, 100, 10),
  };
}
function startEdit(player, ed) {
  endEdit(player, "replace");
  if (scenes.has(player.id)) sceneStop(player, true);
  edits.set(player.id, ed);
  hold(player);
  send(player, "pkprops:edit", { on: true, kind: ed.kind, name: ed.name, model: ed.model, pose: ed.pose, adminKey: ed.adminKey || menuKey(), keepCam: !!ed.keepCam,
    index: ed.index || 0, total: ed.items ? ed.items.length : 0, ok: ed.kind === "preview" ? !!ed.obj : true, like: ed.like || 0,
    flag: ed.kind === "preview" ? flagsData.flags[ed.model] || 0 : 0, ...clientConf() });
  if (ed.kind === "preview" || ed.kind === "seat") return;
  log("props", player, null, { editStart: ed.kind === "edit" ? ed.id : "new", model: ed.model });
}
const SEAT_DRAG_CM = 500;   // ลากที่นั่งได้ไม่เกิน 5 ม. จากจุดเดิม
const editPerm = (ed) => (ed.kind === "seat" ? "propsSeats" : "propsPlace");
// how: "place" = บันทึก / "placeAll" = บันทึก + ใช้กับที่นั่งแบบเดียวกัน / "cancel" = ยกเลิก / "replace" | "gone" = ปิดเงียบ ๆ
function endEdit(player, how) {
  const ed = edits.get(player.id);
  if (!ed) return null;
  edits.delete(player.id);
  let msg = null;
  if (ed.kind === "preview") {
    dropObject(ed.key);
    if (how !== "replace") { send(player, "pkprops:edit", { on: false }); release(player, how !== "gone"); }
    refreshMenus();
    return null;
  }
  if (ed.kind === "seat") {
    const s = seatById(ed.id), w = s && seatWorld(s);
    if (how === "place" || how === "placeAll") {
      if (!s || !w) msg = { error: "จุดนั่งนี้ถูกลบไปแล้ว" };
      else {
        seatPut(s, ed.pose); save("seats"); log("props", player, null, { seatEdit: s.id });
        msg = how === "placeAll" ? seatActions.seatPullFix(player, { id: s.id }) : "บันทึกที่นั่งแล้ว";
      }
    } else {
      const v = sitting.get(player.id);   // กลับไปนั่งตรงจุดเดิม
      if (w && v && v.seatId === s.id) send(player, "pkprops:sitok", { ...seatPayload(s), pose: v.pose, again: true, lock: !!v.lock });
      if (how === "cancel") msg = "ยกเลิกแล้ว ที่นั่งอยู่ที่เดิม";
    }
  } else if (how === "place") {
    if (ed.kind === "new") {
      dropObject(ed.key);
      if (propsData.list.length >= num(settings.maxProps, 1, 100000, 2000)) msg = { error: `วางพร็อพได้สูงสุด ${settings.maxProps} ชิ้น` };
      else {
        const s = sessionOf(player);
        const p = { id: newId(), name: ed.name || shortName(ed.model), model: ed.model, ...ed.pose, areaId: ed.areaId, by: s ? s.name : String(player.nickname || ""), byAcc: s ? s.accountId : "", at: Date.now() };
        propsData.list.push(p);
        save("props");
        showProp(p);
        log("props", player, null, { place: p.id, name: p.name, model: p.model, pose: ed.pose });
        addRecent(player, p.model, p.name);
        const ns = settings.autoSeats !== false ? autoSeats(p, false) : 0;
        msg = `วาง ${p.name} แล้ว${ns ? ` · มีจุดนั่ง ${ns} จุด` : ""}`;
      }
    } else {
      const p = propById(ed.id);
      if (!p) msg = { error: "พร็อพนี้ถูกลบไปแล้ว" };
      else {
        Object.assign(p, ed.pose, { editedBy: (sessionOf(player) || {}).name || "", editedAt: Date.now() });
        save("props");
        showProp(p); // สร้างใหม่ให้กล่องชนตรงกับตำแหน่งสุดท้ายแน่นอน
        log("props", player, null, { edit: p.id, name: p.name, before: ed.orig, after: ed.pose });
        msg = `บันทึก ${p.name} แล้ว`;
      }
    }
  } else if (ed.kind === "new") dropObject(ed.key);
  else { const p = propById(ed.id); if (p) showProp(p); if (how === "cancel") msg = "ยกเลิกแล้ว พร็อพกลับที่เดิม"; }
  if (how === "cancel" && ed.kind === "new") msg = "ยกเลิกแล้ว";
  if (how !== "replace") {
    send(player, "pkprops:edit", { on: false });
    release(player, how !== "gone");
  }
  if (msg) toast(player, typeof msg === "object" ? msg.error : msg, typeof msg !== "object");
  refreshMenus();
  return msg;
}

Events.onClient("pkprops:pose", (player, d) => {
  const ed = edits.get(player.id);
  if (!ed || !d || ed.kind === "preview") return;
  if (!can(player, editPerm(ed))) { endEdit(player, "cancel"); return; }
  const pose = cleanPose(d, ed.pose);
  const lim = ed.kind === "seat" ? SEAT_DRAG_CM : num(settings.maxEditRangeM, 5, 5000, 100) * 100;
  if (Math.hypot(pose.x - ed.start.x, pose.y - ed.start.y, pose.z - ed.start.z) > lim) { send(player, "pkprops:pose", ed.pose); return; }
  ed.pose = pose;
  if (ed.kind === "seat") return;   // ยังไม่บันทึก ตัวละครขยับที่เครื่องแอดมิน
  ed.obj = movePose(ed.obj, ed.key, ed.model, pose, ed.areaId, ed.kind === "edit");
});
Events.onClient("pkprops:op", (player, d) => {
  const ed = edits.get(player.id);
  if (!ed || !d) return;
  const op = String(d.op || "");
  if (ed.kind === "preview") { previewOp(player, ed, op); return; }
  if (d.pose) {
    const pose = cleanPose(d.pose, ed.pose);
    if (ed.kind !== "seat" || Math.hypot(pose.x - ed.start.x, pose.y - ed.start.y, pose.z - ed.start.z) <= SEAT_DRAG_CM) ed.pose = pose;
  }
  if (op === "place" || (op === "placeAll" && ed.kind === "seat")) {
    if (!can(player, editPerm(ed))) { endEdit(player, "cancel"); return; }
    endEdit(player, op);
  } else if (op === "cancel") endEdit(player, "cancel");
});
Events.on("playerDisconnect", (player) => { if (edits.has(player.id)) endEdit(player, "gone"); if (scenes.has(player.id)) sceneStop(player, true); });

// ---------------------------------------------------------------------
// 🎬 โหมดจัดฉากแบบ Blender (v1.2.0)
// เซิร์ฟเก็บแค่ว่าใครอยู่ในโหมด ส่วนการเลือก / ย้อนกลับ ทำที่ฝั่งผู้เล่น
// ทุกคำสั่งตรวจสิทธิ์ที่นี่อีกครั้ง
// ---------------------------------------------------------------------
const scenes = new Map(); // player.id -> { start, adminKey }
function sceneProp(p) { return { id: p.id, name: p.name, model: p.model, x: p.x, y: p.y, z: p.z, pitch: p.pitch, yaw: p.yaw, roll: p.roll, scale: p.scale, eid: eidOf(p.id), tag: p.tag || "", areaId: p.areaId }; }
function sceneList() { return propsData.list.map(sceneProp); }
function scenePush(only) {
  const list = sceneList();
  for (const [pid] of scenes) { if (only && only !== pid) continue; const pl = onlineById(pid); if (pl) send(pl, "pkprops:sprops", { list }); }
}
function sceneConf(player) {
  return { ...clientConf(), canDelete: can(player, "propsDelete"), canLevel: can(player, "propsLevel") && settings.levelEdit !== false && hasLevelApi(),
    selectLight: settings.selectLight !== false, flags: flagsData.flags, editStyle: settings.editStyle === "blender" ? "blender" : "simple" };
}
function sceneStart(player, adminKey) {
  if (edits.has(player.id)) endEdit(player, "replace");
  const at = posOf(player);
  hold(player);
  scenes.set(player.id, { start: at, adminKey: String(adminKey || menuKey()) });
  send(player, "pkprops:scene", { on: true, adminKey: String(adminKey || menuKey()), list: sceneList(), level: levelSummary(), ...sceneConf(player) });
  log("props", player, null, { scene: "start" });
}
function sceneStop(player, silent) {
  if (!scenes.has(player.id)) return;
  scenes.delete(player.id);
  glowOff(player);
  if (!silent) { send(player, "pkprops:scene", { on: false }); release(player); }
  refreshMenus();
}
function levelSummary() { return { hidden: Object.keys(levelData.hidden), noF: Object.keys(levelData.noF) }; }
function newProp(player, o) {
  const s = sessionOf(player);
  const p = { id: newId(), name: String(o.name || shortName(o.model)).slice(0, 40), model: o.model, ...cleanPose(o), areaId: o.areaId || (posOf(player) || {}).areaId || "Overland",
    tag: o.tag ? String(o.tag).slice(0, 200) : "", by: s ? s.name : String(player.nickname || ""), byAcc: s ? s.accountId : "", at: Date.now() };
  propsData.list.push(p);
  showProp(p);
  addRecent(player, p.model, p.name);
  if (settings.autoSeats !== false) autoSeats(p, false);
  return p;
}
// ไฟส่องชิ้นที่เลือก
let lightOk = true;
const glowKey = (pl) => `${RES}-glow-${pl.id}`;
function glowOff(player) { try { if (typeof Light !== "undefined") Light.destroy(glowKey(player)); } catch { /* ไม่มีอยู่แล้ว */ } }
function glowAt(player, pos, radius) {
  if (!lightOk || settings.selectLight === false || typeof Light === "undefined" || !pos) { glowOff(player); return; }
  const r = num(radius, 50, 3000, 400);
  const base = { color: "#ffd98a", intensity: 40, radius: r * 1.6, sourceRadius: 20, shadows: false, ttl: 900, streamRange: 5000 };
  const at = { x: num(pos.x, -1e7, 1e7, 0), y: num(pos.y, -1e7, 1e7, 0), z: num(pos.z, -1e7, 1e7, 0) + r * 0.6 };
  try { Light.create(glowKey(player), "point", { ...base, ...at }); }
  catch {
    try { Light.create(glowKey(player), "point", { ...base, position: at }); }
    catch (e) { lightOk = false; console.warn(`[${RES}] select light disabled: ${e.message}`); }
  }
}
Events.onClient("pkprops:sop", (player, d) => {
  if (!scenes.has(player.id) || !d) return;
  const op = String(d.op || "");
  const reply = (extra) => send(player, "pkprops:sres", { req: d.req || 0, op, ...extra });
  const place = can(player, "propsPlace");
  if (op === "stop") { sceneStop(player); return; }
  if (!place) { sceneStop(player); return; }
  const lim = num(settings.maxEditRangeM, 5, 5000, 100) * 100 * 3;
  const here = posOf(player) || scenes.get(player.id).start || { x: 0, y: 0, z: 0 };
  const near = (q) => Math.hypot(q.x - here.x, q.y - here.y) <= lim;
  if (op === "move") {
    // ลากอยู่: เลื่อนวัตถุจริงให้ทุกคนเห็น (ยังไม่บันทึก)
    for (const it of (Array.isArray(d.items) ? d.items : []).slice(0, 200)) {
      const p = propById(it.id); if (!p) continue;
      const pose = cleanPose(it, p); if (!near(pose)) continue;
      const o = movePose(objects.get(p.id), propKey(p), p.model, pose, p.areaId, true); if (o) objects.set(p.id, o);
    }
  } else if (op === "commit") {
    const done = [];
    for (const it of (Array.isArray(d.items) ? d.items : []).slice(0, 500)) {
      const p = propById(it.id); if (!p) continue;
      const pose = cleanPose(it, p); if (!near(pose)) { showProp(p); continue; }
      Object.assign(p, pose, { editedBy: (sessionOf(player) || {}).name || "", editedAt: Date.now() });
      showProp(p); done.push(p.id);
    }
    if (done.length) { save("props"); log("props", player, null, { sceneEdit: done.length }); }
    scenePush(); reply({ ids: done });
  } else if (op === "add") {
    const out = [];
    for (const it of (Array.isArray(d.items) ? d.items : []).slice(0, 200)) {
      if (!isGamePath(it.model)) continue;
      if (propsData.list.length >= num(settings.maxProps, 1, 100000, 2000)) { toast(player, `วางพร็อพได้สูงสุด ${settings.maxProps} ชิ้น`, false); break; }
      const pose = cleanPose(it); if (!near(pose)) continue;
      const p = newProp(player, { ...it, ...pose });
      if (!objects.get(p.id)) { propsData.list = propsData.list.filter((x) => x !== p); toast(player, `เสก ${p.name} ไม่ได้`, false); continue; }
      out.push(p.id);
    }
    if (out.length) { save("props"); log("props", player, null, { sceneAdd: out.length }); }
    scenePush(); reply({ ids: out });
  } else if (op === "delete") {
    if (!can(player, "propsDelete")) { toast(player, "คุณไม่มีสิทธิ์ลบพร็อพ", false); reply({ ids: [] }); return; }
    const gone = [];
    for (const id of (Array.isArray(d.ids) ? d.ids : []).slice(0, 500)) {
      const p = propById(id); if (!p) continue;
      hideProp(p); propsData.list = propsData.list.filter((x) => x !== p); gone.push({ ...p });
    }
    if (gone.length) { save("props"); log("props", player, null, { sceneDelete: gone.map((x) => ({ id: x.id, name: x.name, model: x.model })) }); }
    scenePush(); reply({ records: gone });
  } else if (op === "restore") {
    // ย้อนการลบ: คืนชิ้นเดิม id เดิม
    if (!can(player, "propsDelete")) { reply({ ids: [] }); return; }
    const out = [];
    for (const r of (Array.isArray(d.records) ? d.records : []).slice(0, 500)) {
      if (!r || !isGamePath(r.model) || propById(r.id) || !/^p[a-z0-9]{4,20}$/.test(String(r.id))) continue;
      const p = { ...r, ...cleanPose(r), name: String(r.name || shortName(r.model)).slice(0, 40) };
      propsData.list.push(p); showProp(p); out.push(p.id);
    }
    if (out.length) save("props");
    scenePush(); reply({ ids: out });
  } else if (op === "glow") {
    glowAt(player, d.pos, d.radius);
  } else if (op.startsWith("l")) {
    // ---- ของตัวเกม ----
    if (!can(player, "propsLevel") || settings.levelEdit === false || !hasLevelApi()) { toast(player, "แก้ไขของตัวเกมไม่ได้ (ไม่มีสิทธิ์ หรือปิดอยู่ในตั้งค่า)", false); reply({ ok: false }); return; }
    const keys = (Array.isArray(d.keys) ? d.keys : [d.key]).map(String).filter((k) => LEVEL_KEY_RX.test(k)).slice(0, 200);
    const info = (k) => { const i = (d.info && d.info[k]) || {}; return { name: String(i.name || "").slice(0, 80), mesh: isGamePath(i.mesh) ? i.mesh : "", x: Number(i.x) || 0, y: Number(i.y) || 0, z: Number(i.z) || 0, by: (sessionOf(player) || {}).name || "" }; };
    if (op === "lhide") {
      const ok = keys.filter((k) => levelHide(k, info(k)));
      if (ok.length) log("props", player, null, { levelHide: ok });
      reply({ keys: ok, level: levelSummary() });
    } else if (op === "lshow") {
      const ok = keys.filter((k) => levelShow(k));
      if (ok.length) log("props", player, null, { levelShow: ok });
      reply({ keys: ok, level: levelSummary() });
    } else if (op === "lgrab") {
      // หยิบมาแก้: ซ่อนของเดิม แล้วเสกชิ้นเหมือนกันแทนที่ (tag = level:<key>)
      const out = [], hid = [];
      for (const k of keys) {
        const i = info(k);
        if (!i.mesh) { toast(player, "ชิ้นนี้ไม่มีโมเดลให้หยิบ (ซ่อนได้อย่างเดียว)", false); continue; }
        const pose = cleanPose({ x: i.x, y: i.y, z: i.z, yaw: Number((d.yaw || {})[k]) || 0 });
        if (!near(pose)) continue;
        const p = newProp(player, { model: i.mesh, name: i.name || shortName(i.mesh), tag: `level:${k}`, ...pose });
        if (!objects.get(p.id)) { propsData.list = propsData.list.filter((x) => x !== p); toast(player, "เสกชิ้นแทนไม่ได้", false); continue; }
        if (!levelHide(k, { ...i, grabbed: p.id })) { hideProp(p); propsData.list = propsData.list.filter((x) => x !== p); toast(player, "ซ่อนของเดิมไม่ได้", false); continue; }
        out.push(p.id); hid.push(k);
      }
      if (out.length) { save("props"); log("props", player, null, { levelGrab: hid, props: out }); }
      scenePush(); reply({ ids: out, keys: hid, level: levelSummary() });
    } else if (op === "lnof" || op === "lyesf") {
      const ok = keys.filter((k) => levelNoF(k, op === "lnof", info(k)));
      if (ok.length) log("props", player, null, { [op === "lnof" ? "levelNoF" : "levelYesF"]: ok });
      reply({ keys: ok, level: levelSummary() });
    }
  }
});

// ---------------------------------------------------------------------
// 👁 ดูตัวอย่าง (v1.0.1): เสกชิ้นชั่วคราวตรงหน้า เปลี่ยนชิ้นก่อน/ถัดไปได้ เลือกแล้วเข้าโหมดจัดวางต่อ
// ---------------------------------------------------------------------
function previewShow(player, ed) {
  const it = ed.items[ed.index];
  dropObject(ed.key);
  ed.obj = spawnObject(ed.key, it.p, ed.pose, ed.areaId, false);
  send(player, "pkprops:preview", { name: it.n, model: it.p, index: ed.index, total: ed.items.length, ok: !!ed.obj, pose: ed.pose, flag: flagsData.flags[it.p] || 0 });
}
function previewOp(player, ed, op) {
  if (!can(player, "propsPlace")) { endEdit(player, "cancel"); return; }
  if (op === "fav" || op === "hide") {
    const it = ed.items[ed.index];
    const want = op === "fav" ? 1 : -1;
    const v = (flagsData.flags[it.p] || 0) === want ? 0 : want;
    setFlag(it.p, v);
    toast(player, v === 1 ? `⭐ ${it.n} ใช้ได้` : v === -1 ? `🚫 ซ่อน ${it.n}` : `ล้างเครื่องหมาย ${it.n}`, true);
    refreshMenus();
    // ซ่อนแล้วไปชิ้นถัดไปเลย
    if (v === -1 && ed.items.length > 1) { ed.index = (ed.index + 1) % ed.items.length; previewShow(player, ed); }
    else send(player, "pkprops:preview", { name: it.n, model: it.p, index: ed.index, total: ed.items.length, ok: !!ed.obj, flag: v });
  } else if (op === "next" || op === "prev") {
    ed.index = (ed.index + (op === "next" ? 1 : -1) + ed.items.length) % ed.items.length;
    previewShow(player, ed);
  } else if (op === "place") {
    // เลือกชิ้นนี้ -> โหมดจัดวางต่อจากตำแหน่งเดิม
    const it = ed.items[ed.index];
    if (!ed.obj) { toast(player, "โมเดลนี้เสกไม่ได้ เลือกชิ้นอื่น", false); return; }
    edits.delete(player.id);
    const key = ghostKey(player);
    dropObject(ed.key);
    const obj = spawnObject(key, it.p, ed.pose, ed.areaId, false);
    if (!obj) { toast(player, "โมเดลนี้เสกไม่ได้", false); send(player, "pkprops:edit", { on: false }); release(player); return; }
    startEdit(player, { kind: "new", model: it.p, name: String(it.n || shortName(it.p)).slice(0, 40), pose: ed.pose, orig: ed.pose, areaId: ed.areaId, key, obj, start: ed.pose, adminKey: ed.adminKey, keepCam: true });
  } else if (op === "cancel") endEdit(player, "cancel");
}

// ---------------------------------------------------------------------
// หน้า 🪑 พร็อพ ในเมนู ADMIN (sixski-admin) · หัวข้อสิทธิ์ "พร็อพ" ในหน้า 👑 จัดการยศ
// ---------------------------------------------------------------------
const PERMS = [
  ["propsPlace", "วางพร็อพ (เสก / ย้าย / หมุน / โหมดฉาก)"],
  ["propsDelete", "ลบพร็อพ"],
  ["propsLevel", "แก้ของในเกม (ซ่อน / ย้าย / ปิดปุ่ม F)"],
  ["propsSettings", "ตั้งค่าพร็อพ"],
  ["propsSeats", "จัดการจุดนั่ง (เพิ่ม / ปรับ / เลือกท่า)"],
  ["propsRites", "จัดการจุดพิธี 🎩 (กด F เดินไปนั่ง + หมวก)"],
  ["propsMeals", "ตั้งค่าอาหารในห้องโถง"],
  ["propsEvents", "จัดอีเวนต์ในห้องโถง + ขอบเขตห้อง + เก็บโต๊ะ"],
];
const HALL_PERMS = ["propsMeals", "propsSeats", "propsEvents"];
const anyPerm = (player) => PERMS.some(([k]) => k !== "propsMeals" && k !== "propsEvents" && can(player, k));   // หน้าพร็อพ
const hallPerm = (player) => HALL_PERMS.some((k) => can(player, k));
// opts จากหน้าเมนู: { q: ค้นหาในรายการวางแล้ว, limit }
function pageState(player, opts) {
  const inHallPage = !!(opts && opts.page === HALL_ID);
  if (!(inHallPage ? hallPerm : anyPerm)(player)) return null;
  const at = posOf(player);
  const q = String((opts && opts.q) || "").trim().toLowerCase().slice(0, 60);
  const limit = Math.round(num(opts && opts.limit, 20, 2000, 150));
  const near = inHallPage ? [] : propsData.list
    .filter((p) => !q || String(p.name).toLowerCase().includes(q) || String(p.model).toLowerCase().includes(q) || String(p.by || "").toLowerCase().includes(q))
    .map((p) => {
      const other = at && p.areaId && at.areaId && p.areaId !== at.areaId;
      const d = at && !other ? Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z) / 100 : null;
      return { id: p.id, seats: seatsData.list.filter((x) => x.propId === p.id).length, canSeat: !!autoOf(p.model), name: p.name, model: p.model, x: Math.round(p.x), y: Math.round(p.y), z: Math.round(p.z), yaw: Math.round(p.yaw || 0), tilt: !!(p.pitch || p.roll), scale: p.scale, by: p.by || "", at: p.at || 0, d: d == null ? null : Math.round(d * 10) / 10, other: !!other };
    })
    .sort((a, b) => (a.d == null) - (b.d == null) || (a.d || 0) - (b.d || 0) || (b.at || 0) - (a.at || 0));
  const acc = String(player.accountId || player.nickname || "");
  return {
    version: VERSION,
    perms: Object.fromEntries(PERMS.map(([k]) => [k, can(player, k)])),
    total: propsData.list.length, max: settings.maxProps,
    near: near.slice(0, limit), found: near.length,
    recent: recentData.byAcc[acc] || [],
    flags: flagsData.flags,
    settings,
    key: menuKey(),
    editing: edits.has(player.id), scene: scenes.has(player.id),
    rangeM: num(settings.maxEditRangeM, 5, 5000, 100),
    seats: can(player, "propsSeats") ? seatsState(player, opts || {}) : null,
    rites: !inHallPage && can(player, "propsRites") ? ritesState(player) : null,
    meal: inHallPage && can(player, "propsMeals") ? mealState(player, opts) : null,
    tablesOut: inHallPage && hall.tables.isOut(),
    hall: inHallPage && can(player, "propsEvents") ? hall.state(player, opts) : null,
    level: !inHallPage && can(player, "propsLevel") ? {
      api: hasLevelApi(),
      hidden: Object.entries(levelData.hidden).map(([key, v]) => ({ key, ...v })),
      noF: Object.entries(levelData.noF).map(([key, v]) => ({ key, ...v })),
    } : null,
  };
}
const err = (e) => ({ error: e });
const need = (player, perm) => (can(player, perm) ? null : err("คุณไม่มีสิทธิ์"));
const extActions = {
  // เริ่มวางพร็อพใหม่ตรงหน้า
  newStart(actor, p) {
    const e = need(actor, "propsPlace"); if (e) return e;
    if (!isGamePath(p.model)) return err("ยังไม่ได้เลือกโมเดล (ต้องเป็น path แบบ /Game/.../SM_X.SM_X)");
    if (propsData.list.length >= num(settings.maxProps, 1, 100000, 2000)) return err(`วางพร็อพได้สูงสุด ${settings.maxProps} ชิ้น`);
    const at = posOf(actor); if (!at) return err("อ่านตำแหน่งตัวละครไม่ได้");
    const yr = (at.yaw * Math.PI) / 180, ahead = num(settings.spawnAheadCm, 0, 2000, 200);
    const pose = cleanPose({ x: at.x + Math.cos(yr) * ahead, y: at.y + Math.sin(yr) * ahead, z: at.z - num(settings.groundOffsetCm, 0, 300, 95), pitch: 0, yaw: wrapDeg(at.yaw + 180), roll: 0, scale: num(p.scale, 0.05, 20, 1) });
    const key = ghostKey(actor);
    const obj = spawnObject(key, p.model, pose, at.areaId, false);
    if (!obj) return err("เสกโมเดลนี้ไม่ได้ (ลองเลือกชิ้นอื่น หรือกด 👁 ดูก่อน)");
    startEdit(actor, { kind: "new", model: p.model, name: String(p.name || "").slice(0, 40) || shortName(p.model), pose, orig: pose, areaId: at.areaId, key, obj, start: pose, adminKey: String(p.adminKey || menuKey()) });
    return null;
  },
  // 👁 ดูตัวอย่าง: items = [{ p: path, n: ชื่อ }] (รายการที่ค้นหาอยู่) index = ชิ้นที่กด
  previewStart(actor, p) {
    const e = need(actor, "propsPlace"); if (e) return e;
    const items = (Array.isArray(p.items) ? p.items : []).filter((x) => x && isGamePath(x.p)).slice(0, 1000).map((x) => ({ p: x.p, n: String(x.n || shortName(x.p)).slice(0, 40) }));
    if (!items.length) return err("ไม่มีรายการให้ดู");
    const at = posOf(actor); if (!at) return err("อ่านตำแหน่งตัวละครไม่ได้");
    const yr = (at.yaw * Math.PI) / 180, ahead = num(settings.spawnAheadCm, 0, 2000, 200);
    const pose = cleanPose({ x: at.x + Math.cos(yr) * ahead, y: at.y + Math.sin(yr) * ahead, z: at.z - num(settings.groundOffsetCm, 0, 300, 95), pitch: 0, yaw: wrapDeg(at.yaw + 180), roll: 0, scale: 1 });
    const ed = { kind: "preview", items, index: Math.max(0, Math.min(items.length - 1, Math.round(Number(p.index) || 0))), pose, areaId: at.areaId, key: `${RES}-preview-${actor.id}`, obj: null, adminKey: String(p.adminKey || menuKey()) };
    const it = ed.items[ed.index];
    ed.obj = spawnObject(ed.key, it.p, pose, at.areaId, false);
    ed.name = it.n; ed.model = it.p;
    startEdit(actor, ed);
    return null;
  },
  // แก้ไขพร็อพที่วางแล้ว
  editStart(actor, p) {
    const e = need(actor, "propsPlace"); if (e) return e;
    const prop = propById(p.id); if (!prop) return err("ไม่พบพร็อพ");
    for (const [pid, ed] of edits) if (ed.kind === "edit" && ed.id === prop.id && pid !== actor.id) return err("มีแอดมินคนอื่นกำลังแก้ชิ้นนี้อยู่");
    const pose = cleanPose(prop);
    const at = posOf(actor);
    if (at && Math.hypot(at.x - pose.x, at.y - pose.y) > num(settings.maxEditRangeM, 5, 5000, 100) * 100) return err("อยู่ไกลเกินไป กด 📍 วาร์ปไปดูก่อน");
    startEdit(actor, { kind: "edit", id: prop.id, model: prop.model, name: prop.name, pose, orig: pose, areaId: prop.areaId, key: propKey(prop), obj: objects.get(prop.id) || null, start: pose, adminKey: String(p.adminKey || menuKey()) });
    return null;
  },
  // กดปุ่มเปิดเมนู ADMIN ระหว่างจัดวาง = เสร็จ (บันทึก)
  editFinish(actor) { if (edits.has(actor.id) && edits.get(actor.id).kind === "preview") { endEdit(actor, "cancel"); return null; } if (edits.has(actor.id)) { const r = endEdit(actor, can(actor, editPerm(edits.get(actor.id))) ? "place" : "cancel"); return r && r.error ? r : null; } return null; },
  editCancel(actor) { if (edits.has(actor.id)) endEdit(actor, "cancel"); return null; },
  // 🎬 โหมดจัดฉาก
  sceneStart(actor, p) {
    const e = need(actor, "propsPlace"); if (e) return e;
    sceneStart(actor, p.adminKey);
    return null;
  },
  sceneStop(actor) { sceneStop(actor); return null; },
  // 🪄 ของตัวเกมที่แก้แล้ว
  levelShow(actor, p) {
    const e = need(actor, "propsLevel"); if (e) return e;
    const key = String(p.key || "");
    const h = levelData.hidden[key];
    if (h && h.grabbed && p.removeCopy) { const cp = propById(h.grabbed); if (cp) { hideProp(cp); propsData.list = propsData.list.filter((x) => x !== cp); save("props"); } }
    if (!levelShow(key)) return err("ไม่ได้ซ่อนอยู่");
    log("props", actor, null, { levelShow: [key] });
    scenePush();
    return "คืนของเดิมแล้ว";
  },
  levelYesF(actor, p) {
    const e = need(actor, "propsLevel"); if (e) return e;
    if (!levelNoF(String(p.key || ""), false)) return err("ทำไม่ได้");
    return "เปิดปุ่ม F คืนแล้ว";
  },
  levelShowAll(actor, p) {
    const e = need(actor, "propsLevel"); if (e) return e;
    let n = 0, f = 0;
    for (const key of Object.keys(levelData.hidden)) { if (p.removeCopies) { const cp = propById(levelData.hidden[key].grabbed); if (cp) { hideProp(cp); propsData.list = propsData.list.filter((x) => x !== cp); } } if (levelShow(key)) n++; }
    for (const key of Object.keys(levelData.noF)) { if (levelNoF(key, false)) f++; }
    if (p.removeCopies) save("props");
    log("props", actor, null, { levelShowAll: n, levelYesFAll: f });
    scenePush();
    return `คืนของตัวเกมแล้ว ${n} ชิ้น · เปิดปุ่ม F คืน ${f} จุด`;
  },
  levelGoto(actor, p) {
    if (!can(actor, "propsLevel")) return err("คุณไม่มีสิทธิ์");
    const h = levelData.hidden[p.key] || levelData.noF[p.key];
    if (!h || !Number.isFinite(h.x) || (!h.x && !h.y)) return err("ไม่รู้ตำแหน่งของชิ้นนี้");
    try { actor.teleport(h.x - 150, h.y, h.z + num(settings.groundOffsetCm, 0, 300, 95), { snapToGround: true }); } catch (e2) { return err(`วาร์ปไม่ได้: ${e2.message}`); }
    return null;
  },
  // ⭐ / 🚫 จากรายการ: v = 1 ใช้ได้ / -1 ซ่อน / 0 ล้าง
  flag(actor, p) {
    const e = need(actor, "propsPlace"); if (e) return e;
    if (!setFlag(String(p.p || ""), p.v)) return err("path ไม่ถูกต้อง");
    return null;
  },
  goto(actor, p) {
    if (!can(actor, "propsPlace") && !can(actor, "propsDelete")) return err("คุณไม่มีสิทธิ์");
    const prop = propById(p.id); if (!prop) return err("ไม่พบพร็อพ");
    const at = posOf(actor);
    if (at && prop.areaId && at.areaId !== prop.areaId) return err("พร็อพนี้อยู่คนละแผนที่");
    try { actor.teleport(prop.x - 150, prop.y, prop.z + num(settings.groundOffsetCm, 0, 300, 95), { snapToGround: true }); } catch (e2) { return err(`วาร์ปไม่ได้: ${e2.message}`); }
    return null;
  },
  rename(actor, p) {
    const e = need(actor, "propsPlace"); if (e) return e;
    const prop = propById(p.id); if (!prop) return err("ไม่พบพร็อพ");
    const name = String(p.name || "").trim().slice(0, 40); if (!name) return err("ใส่ชื่อก่อน");
    prop.name = name; save("props");
    return `เปลี่ยนชื่อเป็น ${name}`;
  },
  remove(actor, p) {
    const e = need(actor, "propsDelete"); if (e) return e;
    const prop = propById(p.id); if (!prop) return err("ไม่พบพร็อพ");
    for (const [pid, ed] of edits) if (ed.kind === "edit" && ed.id === prop.id) { const pl = onlineById(pid); if (pl) endEdit(pl, "gone"); else edits.delete(pid); }
    hideProp(prop);
    propsData.list = propsData.list.filter((x) => x !== prop);
    save("props");
    log("props", actor, null, { remove: prop.id, name: prop.name, model: prop.model, pose: cleanPose(prop) });
    scenePush();
    return `ลบ ${prop.name} แล้ว`;
  },
  settingsSave(actor, p) {
    const e = need(actor, "propsSettings"); if (e) return e;
    if (p.keys) for (const k of Object.keys(DEFAULT_SETTINGS.keys)) { const v = String(p.keys[k] || "").trim().toLowerCase(); if (KEY_RX.test(v)) settings.keys[k] = v; }
    const list = (v, lo, hi) => (Array.isArray(v) ? [...new Set(v.map(Number).filter((n) => Number.isFinite(n) && n >= lo && n <= hi))].sort((a, b) => a - b).slice(0, 8) : null);
    const ms = list(p.moveSteps, 0.01, 1000); if (ms && ms.length) settings.moveSteps = ms;
    const rs = list(p.rotSteps, 0.1, 180); if (rs && rs.length) settings.rotSteps = rs;
    if (p.moveStep !== undefined) settings.moveStep = num(p.moveStep, 0.01, 1000, 1);
    if (p.rotStep !== undefined) settings.rotStep = num(p.rotStep, 0.1, 180, 15);
    if (p.fineDivisor !== undefined) settings.fineDivisor = num(p.fineDivisor, 2, 100, 10);
    if (p.spawnAheadCm !== undefined) settings.spawnAheadCm = num(p.spawnAheadCm, 0, 2000, 200);
    if (p.groundOffsetCm !== undefined) settings.groundOffsetCm = num(p.groundOffsetCm, 0, 300, 95);
    if (p.maxProps !== undefined) settings.maxProps = Math.round(num(p.maxProps, 1, 100000, 2000));
    if (p.maxEditRangeM !== undefined) settings.maxEditRangeM = num(p.maxEditRangeM, 5, 5000, 100);
    if (p.streamRangeM !== undefined) settings.streamRangeM = num(p.streamRangeM, 10, 2000, 300);
    const oldMode = settings.rotationMode;
    if (["euler", "eulerRPY", "quat"].includes(p.rotationMode)) settings.rotationMode = p.rotationMode;
    if (p.levelEdit !== undefined) {
      const was = settings.levelEdit !== false; settings.levelEdit = !!p.levelEdit;
      if (hasLevelApi() && was !== settings.levelEdit) {
        if (settings.levelEdit) applyLevelEdits();
        else { for (const k of Object.keys(levelData.hidden)) { try { if (!hall.tables.holds(k)) LevelObjects.show(k); } catch { /* ไม่เป็นไร */ } } for (const k of Object.keys(levelData.noF)) { try { if (!hall.tables.holdsF(k)) LevelObjects.enableInteraction(k); } catch { /* ไม่เป็นไร */ } } }
      }
    }
    if (p.selectLight !== undefined) settings.selectLight = !!p.selectLight;
    if (p.editStyle === "simple" || p.editStyle === "blender") settings.editStyle = p.editStyle;
    if (p.autoSeats !== undefined) settings.autoSeats = !!p.autoSeats;
    if (p.seatRangeCm !== undefined) { settings.seatRangeCm = num(p.seatRangeCm, 50, 500, 150); schedulePushSeats(); }
    if (p.seatBarFadeSec !== undefined) { settings.seatBarFadeSec = Math.round(num(p.seatBarFadeSec, 0, 120, 5)); schedulePushSeats(); } // v1.6.16
    if (p.riteDebug !== undefined) settings.riteDebug = !!p.riteDebug;
    if (p.labels && typeof p.labels === "object") {
      const L = labelLook();
      for (const k of ["rite", "say", "npc", "pet", "shop", "dun", "warp"]) if (p.labels[k] !== undefined) L[k] = p.labels[k] === null ? null : Math.round(num(p.labels[k], 1, 200, 30) * 10) / 10;
      if (p.labels.fade !== undefined) L.fade = Math.round(num(p.labels.fade, 0, 100, 50));
      settings.labels = L; schedulePushRites();
    }
    save("settings");
    if (oldMode !== settings.rotationMode) propsData.list.forEach(showProp);
    log("props", actor, null, { settings: true });
    return "บันทึกตั้งค่าพร็อพแล้ว";
  },
};
function onlineById(id) { try { return PlayerManager.getAll().find((pl) => pl.id === id) || null; } catch { return null; } }

let warned = false;
function registerWithHost() {
  const api = host();
  if (!api) { if (!warned) console.error(`[${RES}] ${HOST} v1.8.0+ not found! Install / ensure sixski-admin first (props page lives in its ADMIN menu).`); warned = true; return false; }
  warned = false;
  api.registerPerms(RES, PERMS, "พร็อพ");
  const act = (id) => (player, type, data) => { lastPage.set(player.id, id); const fn = Object.prototype.hasOwnProperty.call(extActions, type) ? extActions[type] : null; return fn ? fn(player, data || {}) : null; };
  api.registerPage({
    id: HALL_ID, name: "ห้องโถงใหญ่", resource: RES, script: `/${RES}/ui/sixski-props.js`, style: `/${RES}/ui/sixski-props.css`,
    show: hallPerm, state: (player, opts) => pageState(player, { ...opts, page: HALL_ID }), act: act(HALL_ID),
  });
  api.registerPage({
    id: PAGE_ID, resource: RES, script: `/${RES}/ui/sixski-props.js`, style: `/${RES}/ui/sixski-props.css`,
    show: anyPerm,
    state: pageState,
    act: act(PAGE_ID),
  });
  return true;
}

// ---------------------------------------------------------------------
// 🪑 จุดนั่ง + ท่านั่ง (v1.4.0)
// - จุดนั่งติดพร็อพ: เก็บเป็นระยะจากพร็อพ (ox, oy, oz, oyaw) → ย้าย/หมุนพร็อพ จุดตามไปด้วย
// - จุดนั่งลอย: เก็บตำแหน่งจริง (x, y, z, yaw, areaId)
// - ตำแหน่ง = ระดับพื้นใต้ที่นั่ง (ท่านั่งในเกมยกตัวขึ้นเก้าอี้เอง) · ผู้เล่นนั่งด้วย LocalPlayer.anchor + playClip
// - ไฟล์: data\Portkey_Props\seats.json
// ---------------------------------------------------------------------
const POSES = [ // [id, กลุ่ม, ชื่อไทย, path ท่า]
  ["bench_idle", "bench", "นั่งเฉย ๆ", "/Game/Animation/Human/Stations/Sitting/HU_STN_SIT_Bench_Idle_ANM.HU_STN_SIT_Bench_Idle_ANM"],
  ["bench_look", "bench", "นั่งมองรอบ ๆ", "/Game/Animation/Human/Stations/Sitting/HU_STN_SIT_Bench_Idle_Looking_ANM.HU_STN_SIT_Bench_Idle_Looking_ANM"],
  ["bench_read", "bench", "อ่านหนังสือ", "/Game/Animation/Human/Stations/Sitting/HU_STN_SIT_Bench_Idle_Reading_ANM.HU_STN_SIT_Bench_Idle_Reading_ANM"],
  ["bench_apple", "bench", "กินแอปเปิล", "/Game/Animation/Human/Stations/Sitting/HU_STN_SIT_Bench_Idle_EatingApple_ANM.HU_STN_SIT_Bench_Idle_EatingApple_ANM"],
  ["bench_lean", "bench", "นั่งเอนตัว", "/Game/Animation/Human/Stations/Sitting/STUM_STN_SIT_Bench_Observe_Lean_anm.STUM_STN_SIT_Bench_Observe_Lean_anm"],
  ["bench_study", "bench", "โน้มตัวอ่าน", "/Game/Animation/Human/Stations/Sitting/STUM_STN_SIT_Bench_Study_LeanForward_v01_anm.STUM_STN_SIT_Bench_Study_LeanForward_v01_anm"],
  ["bench_tea", "bench", "จิบชา", "/Game/Animation/Human/Stations/Sitting/HU_STN_Sit_DrinkTea_Loop_V2_ANM.HU_STN_Sit_DrinkTea_Loop_V2_ANM"],
  ["bench_chat", "bench", "คุยไปกินไป", "/Game/Animation/Human/Stations/Sitting/HU_STN_SIT_Bench_Conversation_Eating_A1_anm.HU_STN_SIT_Bench_Conversation_Eating_A1_anm"],
  ["table_eat", "table", "กินข้าว", "/Game/Animation/Human/Stations/Sitting/STUM_STN_SIT_TableBench_Eat_Generic_V01_anm.STUM_STN_SIT_TableBench_Eat_Generic_V01_anm"],
  ["table_look", "table", "กินไปมองไป", "/Game/Animation/Human/Stations/Sitting/STUM_STN_SIT_TableBench_Eat_Look_V01_anm.STUM_STN_SIT_TableBench_Eat_Look_V01_anm"],
  ["table_drink", "table", "ดื่ม", "/Game/Animation/Human/Stations/Sitting/HU_STN_SIT_Table_Drinking_v01_anm.HU_STN_SIT_Table_Drinking_v01_anm"],
  ["tavern_eat", "table", "กินแบบโรงเตี๊ยม", "/Game/Animation/Human/Stations/Sitting/HUM_STN_SIT_TavernTable_Eating_ANM.HUM_STN_SIT_TavernTable_Eating_ANM"],
  ["table_sausage", "table", "หั่นไส้กรอก", "/Game/Animation/Human/Stations/Sitting/HUM_STN_SIT_TavernTable_Eating_ANM.HUM_STN_SIT_TavernTable_Eating_ANM"],   // v1.6.9 ถือมีด (POSE_HOLD)
  ["tavern_drink", "table", "ดื่มแบบโรงเตี๊ยม", "/Game/Animation/Human/Stations/Sitting/HUM_STN_SIT_TavernTable_Drinking_ANM.HUM_STN_SIT_TavernTable_Drinking_ANM"],
  ["desk_idle", "desk", "นั่งโต๊ะเรียน", "/Game/Animation/Human/Stations/Sitting/STU_STN_SIT_Desk_Idle_Standard_ANM.STU_STN_SIT_Desk_Idle_Standard_ANM"],
  ["desk_study", "desk", "ตั้งใจเรียน", "/Game/Animation/Human/Stations/Sitting/STU_STN_SIT_Desk_MMI_Study_Idle_ANM.STU_STN_SIT_Desk_MMI_Study_Idle_ANM"],
  ["desk_sleepy", "desk", "ง่วง", "/Game/Animation/Human/Stations/Sitting/STU_STN_SIT_Desk_Idle_Sleepy_ANM.STU_STN_SIT_Desk_Idle_Sleepy_ANM"],
  ["desk_snack", "desk", "แอบกินขนม", "/Game/Animation/Human/Stations/Sitting/STU_STN_SIT_Desk_MMI_Snack_Idle_ANM.STU_STN_SIT_Desk_MMI_Snack_Idle_ANM"],
  ["desk_goof", "desk", "เล่นซน", "/Game/Animation/Human/Stations/Sitting/STU_STN_SIT_Desk_SOC_Goofing_Idle_ANM.STU_STN_SIT_Desk_SOC_Goofing_Idle_ANM"],
  ["desk_bored", "desk", "เบื่อสุด ๆ", "/Game/Animation/Human/Stations/Activities/Classes/HofM/STU_STN_SIT_Desk_SuperBored_Idle_v01_anm.STU_STN_SIT_Desk_SuperBored_Idle_v01_anm"],
  ["desk_read", "desk", "อ่านหนังสือที่โต๊ะ", "/Game/Animation/Human/Stations/Sitting/HUM_STN_SIT_TableChair_Read_v01_anm.HUM_STN_SIT_TableChair_Read_v01_anm"],
  ["desk_nap", "desk", "ฟุบหลับ", "/Game/Animation/Human/Stations/Sitting/STUM_STN_SIT_TableChair_Nap_anm.STUM_STN_SIT_TableChair_Nap_anm"],
  ["couch_relax", "couch", "นั่งสบาย", "/Game/Animation/Human/Stations/Sitting/STUM_STN_SIT_Couch_Study_Relaxed_v01_anm.STUM_STN_SIT_Couch_Study_Relaxed_v01_anm"],
  ["couch_watch", "couch", "เอนหลังมอง", "/Game/Animation/Human/Stations/Sitting/STUM_STN_SIT_Couch_Observe_Relaxed_ANM.STUM_STN_SIT_Couch_Observe_Relaxed_ANM"],
  ["couch_nap", "couch", "งีบ", "/Game/Animation/Human/Stations/Sitting/STUM_STN_SIT_Couch_Nap_Lazy_ANM.STUM_STN_SIT_Couch_Nap_Lazy_ANM"],
  ["arm_sleep", "couch", "หลับเท้าคาง", "/Game/Animation/Human/Stations/Sitting/STU_STN_SIT_ArmChair_Sleep_HeadInHand_ANM.STU_STN_SIT_ArmChair_Sleep_HeadInHand_ANM"],
  ["floor_relax", "floor", "นั่งพื้นชิล ๆ", "/Game/Animation/Human/Stations/Sitting/HUM_STN_SIT_RelaxOnFloor_Loop_ANM.HUM_STN_SIT_RelaxOnFloor_Loop_ANM"],
  ["floor_wall", "floor", "นั่งพิงกำแพง", "/Game/Animation/Human/Stations/Sitting/HU_STN_SIT_Wall_Idle_CrossLegsUpright_ANM.HU_STN_SIT_Wall_Idle_CrossLegsUpright_ANM"],
  ["floor_stairs", "floor", "นั่งบันไดเอนหลัง", "/Game/Animation/Human/Stations/Sitting/HUM_STN_SIT_Stairs_Observe_LeanBack_anm.HUM_STN_SIT_Stairs_Observe_LeanBack_anm"],
  ["floor_hand", "floor", "นั่งเท้าคาง", "/Game/Animation/Human/Stations/Sitting/HUM_STN_SIT_Stairs_Observe_LeanOnHand_anm.HUM_STN_SIT_Stairs_Observe_LeanOnHand_anm"],
  ["floor_doze", "floor", "หลับพิงกำแพง", "/Game/Animation/Human/Stations/Sitting/HUM_STN_SIT_Wall_DrunkSleep_anm.HUM_STN_SIT_Wall_DrunkSleep_anm"],
  ["floor_layread", "floor", "นอนอ่านหนังสือ", "/Game/Animation/Human/Stations/Sitting/HU_STN_SIT_FreeSit_LayRead_anm.HU_STN_SIT_FreeSit_LayRead_anm"],
  ["bed_sleep", "lean", "นอนหลับ (เตียง)", "/Game/Animation/Human/Stations/Sitting/HU_STN_SIT_Bed_Sleeping_SideA_v1_ANM.HU_STN_SIT_Bed_Sleeping_SideA_v1_ANM"],
  ["lean_wall", "lean", "ยืนพิงกำแพง", "/Game/Animation/Human/Stations/Standing/HU_STN_STND_Wall_Lean_Idle_v2_ANM.HU_STN_STND_Wall_Lean_Idle_v2_ANM"],
  ["lean_rail", "lean", "ยืนพิงราว", "/Game/Animation/Human/Stations/Standing/HUM_STN_STND_Rail_Lean_v01_anm.HUM_STN_STND_Rail_Lean_v01_anm"],
  ["lean_bar", "lean", "ยืนพิงบาร์", "/Game/Animation/Human/Stations/Standing/HUM_STN_STND_Bar_Lean_v01_anm.HUM_STN_STND_Bar_Lean_v01_anm"]
];
const POSE = new Map(POSES.map(([id, group, th, path]) => [id, { id, group, th, path }]));
// v1.6.9 ของในมือของท่านั่ง: เซิร์ฟให้ถือตอนนั่ง/เปลี่ยนเป็นท่านี้ เก็บตอนเปลี่ยนท่า ลุก ออกเกม (คนอื่นเห็นด้วย)
// เกมไม่รู้จักจุดมือซ้าย (ลองแล้วของไปกองมือขวา) จึงใช้มือขวาอย่างเดียว
const POSE_HOLD = {
  table_sausage: [{ socket: "SKT_RightHandSocket", prop: "/Game/Gameplay/Stations/ChildProps/Dishes/SM_HW_Dishes_Knife_Cprop.SM_HW_Dishes_Knife_Cprop" }],
};
const seatHolding = new Map();   // player.id -> จำนวนชิ้นที่ถือจากท่านั่ง (เก็บแค่ตอนออนไลน์)
function seatUnhold(player) {
  const n = seatHolding.get(player.id); if (!n) return;
  seatHolding.delete(player.id);
  for (let i = 0; i < n; i++) { try { player.clearProp(); } catch { /* ออกไปแล้ว */ } }   // เกมเก็บทีละชิ้น
}
function seatHold(player, poseId) {
  seatUnhold(player);
  let n = 0;
  for (const h of POSE_HOLD[poseId] || []) { try { player.equipProp(h.prop, { socket: h.socket }); n++; } catch (e) { console.warn(`[${RES}] equipProp failed: ${e && e.message}`); } }
  if (n) seatHolding.set(player.id, n);
}
const SEAT_GROUPS = [["bench", "🪑 ม้านั่ง / เก้าอี้"], ["table", "🍽 โต๊ะอาหาร"], ["desk", "📖 โต๊ะเรียน"], ["couch", "🛋 โซฟา / อาร์มแชร์"], ["floor", "🧘 พื้น / บันได"], ["lean", "🧱 พิง / นอน"]];
const firstPose = (g) => (POSES.find((p) => p[1] === g) || POSES[0])[0];
// จุดนั่งอัตโนมัติของเก้าอี้ / ม้านั่ง ในหมวด ✨ แนะนำ: [ox, oy] หน่วย ซม. (หน้า = +X ของพร็อพ)
const AUTO_SEATS = (() => {
  const m = {}, add = (file, group, pts) => { m[file] = { group, pts }; };
  const one = [[0, 0]], two = [[0, -45], [0, 45]];
  for (const f of ["SM_HM_3Broom_Chair_A_2", "SM_BCProps_Stool_001_D_BREAKABLE", "SM_Chair_GRF_Common", "SM_HW_HB_Chair_A", "SM_HW_L_Chair_A", "SM_HW_L_Chair_B", "SM_HW_L_Chair_B_Green", "SM_HW_L_Chair_C", "SM_HW_RT_ChairA", "SM_HW_StoneBench_A_1P", "SM_HW_Storage_Draped_Chair_A"]) add(f, "bench", one);
  for (const f of ["SM_HW_Chair_Leather_A", "SM_DeskChair_Propless_1s_ConvSocket_L", "SM_HW_L_Chair_B_NoArms", "SM_HW_L_Chair_B_NoArms_Green", "SM_HW_TableChair_C", "SM_HW_TableChair_C_ConvSocket_L"]) add(f, "desk", one);
  add("SM_ArmChair_Leather", "couch", one);
  for (const f of ["SM_HM_Bench_A", "SM_HW_Bench_A1_2P", "SM_HW_StoneBench_A", "SM_HW_StoneBench_B", "SM_HW_WoodenBench_A_2P", "SM_HW_WoodenBench_AC_2P"]) add(f, "bench", two);
  add("SM_Bed_HM_Twin_B", "lean", one);
  return m;
})();
const fileOf = (p) => (typeof p === "string" ? p.slice(p.lastIndexOf("/") + 1).split(".")[0] : "");
const autoOf = (model) => AUTO_SEATS[fileOf(model)] || null;
const seatsData = store("seats", { list: [] });
if (!Array.isArray(seatsData.list)) seatsData.list = [];
const seatById = (id) => seatsData.list.find((s) => s.id === id) || null;
const seatsOfProp = (pid) => seatsData.list.filter((s) => s.propId === pid);
function seatWorld(s) {
  if (s.propId) {
    const p = propById(s.propId); if (!p) return null;
    const r = ((Number(p.yaw) || 0) * Math.PI) / 180, sc = Number(p.scale) || 1;
    return { x: round(p.x + (s.ox * Math.cos(r) - s.oy * Math.sin(r)) * sc, 1), y: round(p.y + (s.ox * Math.sin(r) + s.oy * Math.cos(r)) * sc, 1), z: round(p.z + s.oz * sc, 1), yaw: wrapDeg((Number(p.yaw) || 0) + s.oyaw), areaId: p.areaId || "Overland" };
  }
  return { x: s.x, y: s.y, z: s.z, yaw: wrapDeg(s.yaw), areaId: s.areaId || "Overland" };
}
function newSeat(o) {
  const group = POSE.has(o.pose) ? POSE.get(o.pose).group : SEAT_GROUPS.some(([g]) => g === o.group) ? o.group : "bench";
  const s = { id: "s" + newId(), propId: o.propId || "", group, pose: POSE.has(o.pose) && POSE.get(o.pose).group === group ? o.pose : firstPose(group), auto: !!o.auto, by: String(o.by || ""), at: Date.now() };
  if (s.propId) Object.assign(s, { ox: round(num(o.ox, -5000, 5000, 0), 1), oy: round(num(o.oy, -5000, 5000, 0), 1), oz: round(num(o.oz, -500, 500, 0), 1), oyaw: wrapDeg(o.oyaw) });
  else Object.assign(s, { x: round(num(o.x, -1e7, 1e7, 0), 1), y: round(num(o.y, -1e7, 1e7, 0), 1), z: round(num(o.z, -1e7, 1e7, 0), 1), yaw: wrapDeg(o.yaw), areaId: String(o.areaId || "Overland") });
  // v1.10.0 เพิ่มที่นั่งในโซนที่ปิด "ได้อาหาร" ไว้ = ปิดตาม
  if (s.group === "table") {
    const w = seatWorld(s); let bd = SEAT_LINK, best = null;
    if (w) for (const x of seatsData.list) { if (x.group !== "table") continue; const v = seatWorld(x); if (!v || v.areaId !== w.areaId || Math.abs(v.z - w.z) > SEAT_LINK_Z) continue; const d = Math.hypot(v.x - w.x, v.y - w.y); if (d < bd) { bd = d; best = x; } }
    if (best && best.noMeal) s.noMeal = true;
  }
  seatsData.list.push(s);
  return s;
}
// v1.10.0 รวมที่นั่งหมวดเดียวกันที่อยู่ต่อเนื่องกัน (ห่างที่ถัดไปไม่เกิน 4 ม.) เป็นกลุ่มเดียว · คืน [[{ s, w }]]
const SEAT_LINK = 400, SEAT_LINK_Z = 200;
function seatClusters() {
  const grid = new Map(), all = [];
  const cell = (g, a, x, y) => `${g}|${a}|${x}|${y}`;
  for (const s of seatsData.list) {
    const w = seatWorld(s); if (!w) continue;
    const o = { s, w, cx: Math.floor(w.x / SEAT_LINK), cy: Math.floor(w.y / SEAT_LINK), seen: false }, k = cell(s.group, w.areaId, o.cx, o.cy);
    all.push(o); if (grid.has(k)) grid.get(k).push(o); else grid.set(k, [o]);
  }
  const out = [];
  for (const o of all) {
    if (o.seen) continue;
    o.seen = true; const c = [o];
    for (let i = 0; i < c.length; i++) {
      const a = c[i];
      for (let x = a.cx - 1; x <= a.cx + 1; x++) for (let y = a.cy - 1; y <= a.cy + 1; y++) for (const b of grid.get(cell(a.s.group, a.w.areaId, x, y)) || []) {
        if (!b.seen && Math.abs(b.w.z - a.w.z) <= SEAT_LINK_Z && Math.hypot(b.w.x - a.w.x, b.w.y - a.w.y) <= SEAT_LINK) { b.seen = true; c.push(b); }
      }
    }
    out.push(c);
  }
  return out;
}
const clusterOf = (id) => seatClusters().find((c) => c.some((o) => o.s.id === id)) || null;
// ใส่จุดนั่งอัตโนมัติ (ถ้าเป็นเก้าอี้/ม้านั่งที่รู้จัก และยังไม่มีจุด) · force = ลบจุดอัตโนมัติเดิมแล้วใส่ใหม่
function autoSeats(p, force) {
  const a = autoOf(p && p.model); if (!a) return 0;
  if (force) seatsData.list = seatsData.list.filter((s) => !(s.propId === p.id && s.auto));
  else if (seatsOfProp(p.id).length) return 0;
  for (const [ox, oy] of a.pts) newSeat({ propId: p.id, ox, oy, oz: 0, oyaw: 0, group: a.group, auto: true, by: "อัตโนมัติ" });
  save("seats");
  return a.pts.length;
}
// ใครนั่งที่ไหน
const sitting = new Map(); // player.id -> { seatId, pose, at }
const seatTaker = (seatId) => { for (const [pid, v] of sitting) if (v.seatId === seatId) return pid; return null; };
function seatPayload(s) {
  const w = seatWorld(s); if (!w) return null;
  return { id: s.id, x: w.x, y: w.y, z: w.z, yaw: w.yaw, areaId: w.areaId, group: s.group, pose: s.pose };
}
// v1.6.3 เก้าอี้ที่ผูกกับจุดพิธี: ไม่ขึ้นเพชร · นั่งเองไม่ได้ · ต้องเข้าผ่านจุดพิธี
const riteSeatOf = (seatId) => { try { return ritesData.list.find((r) => r.seatId === seatId) || null; } catch { return null; } };
function seatsClientData() {
  return {
    list: seatsData.list.filter((x) => !riteSeatOf(x.id) && !hall.tables.seatOff(x.id)).map(seatPayload).filter(Boolean),
    busy: [...sitting.values()].map((v) => v.seatId).concat([...riting.values()].map((v) => v.seatId)),
    poses: POSES.map(([id, group, th, path]) => ({ id, group, th, path })),
    groups: SEAT_GROUPS, range: num(settings.seatRangeCm, 50, 500, 150), barFadeSec: num(settings.seatBarFadeSec, 0, 120, 5),
  };
}
let seatsTimer = null;
const lastSeatPos = new Map();
let lastSeatsList = "";   // รายการที่นั่งที่ส่งไปล่าสุด (ไม่เปลี่ยน = ส่งแค่ว่าที่ไหนมีคนนั่ง)
function pushSeats() {
  // จุดที่พร็อพถูกลบไปแล้ว: ลบทิ้ง
  const before = seatsData.list.length;
  seatsData.list = seatsData.list.filter((s) => !s.propId || propById(s.propId));
  if (seatsData.list.length !== before) save("seats");
  const data = seatsClientData(), { busy, ...fixed } = data, key = JSON.stringify(fixed);
  const same = key === lastSeatsList; lastSeatsList = key;
  for (const pl of PlayerManager.getAll()) same ? send(pl, "pkprops:seatbusy", { busy }) : send(pl, "pkprops:seats", data);
  // คนที่นั่งอยู่: ที่นั่งหาย = ลุก · ที่นั่งขยับ = นั่งใหม่ตรงจุดใหม่
  for (const [pid, v] of [...sitting]) {
    const pl = onlineById(pid); const s = seatById(v.seatId);
    if (!pl) { sitting.delete(pid); continue; }
    if (!s) { sitting.delete(pid); if ((edits.get(pid) || {}).kind === "seat") endEdit(pl, "cancel"); send(pl, "pkprops:sitend", { reason: "gone" }); continue; }
    const w = seatWorld(s), key = `${w.x},${w.y},${w.z},${w.yaw}`;
    if (lastSeatPos.get(s.id) !== key) { lastSeatPos.set(s.id, key); send(pl, "pkprops:sitok", { ...seatPayload(s), pose: v.pose, again: true, lock: !!v.lock }); }
  }
}
function schedulePushSeats() { if (typeof schedulePushRites === "function") schedulePushRites(); if (seatsTimer) return; seatsTimer = setTimeout(() => { seatsTimer = null; pushSeats(); }, 300); }
saveHooks.props = schedulePushSeats;
saveHooks.seats = () => { hall.tables.seatsChanged(); schedulePushSeats(); };   // v1.15.0 ที่นั่งเปลี่ยน = ดูใหม่ว่าอันไหนเป็นของโต๊ะที่เก็บอยู่
function standUp(player, reason) {
  const v = sitting.get(player.id); if (!v) return false;
  sitting.delete(player.id);
  if ((edits.get(player.id) || {}).kind === "seat") endEdit(player, "cancel");   // หลุดจากที่นั่งระหว่างปรับ
  seatUnhold(player);
  if (riting.has(player.id)) riteEnd(player, "stand");   // v1.5.0 ลุกจากจุดพิธี = ถอดหมวก
  if (reason !== "client") send(player, "pkprops:sitend", { reason: reason || "server" });
  schedulePushSeats();
  return true;
}
function sitDown(player, s, opts = {}) {
  const w = seatWorld(s); if (!w) return "ไม่พบจุดนั่งนี้";
  if (edits.has(player.id) || scenes.has(player.id)) return "ออกจากโหมดจัดวางก่อน";
  const at = posOf(player); if (!at) return "อ่านตำแหน่งไม่ได้";
  if (at.areaId && w.areaId && at.areaId !== w.areaId) return "จุดนั่งอยู่คนละแผนที่";
  const lim = opts.far ? 3000 : num(settings.seatRangeCm, 50, 500, 150) + 150;
  // พิธี: เพิ่งเดินหรือวาร์ปมาถึง ตำแหน่งที่เซิร์ฟเห็นอาจยังเก่า จึงไม่เช็กระยะ
  if (!opts.rite && (Math.hypot(at.x - w.x, at.y - w.y) > lim || Math.abs(at.z - num(settings.groundOffsetCm, 0, 300, 95) - w.z) > (opts.far ? 3000 : 250))) return "อยู่ไกลจุดนั่งเกินไป";
  if (hall.tables.seatOff(s.id)) return "โต๊ะในห้องโถงถูกเก็บอยู่";
  const taker = seatTaker(s.id);
  if (taker != null && taker !== player.id && onlineById(taker)) return "มีคนนั่งแล้ว";
  if (!opts.rite && riteReserved(s.id, player.id)) return "มีคนกำลังเดินมานั่ง";
  if (!opts.rite && riting.has(player.id)) return "กำลังเดินไปนั่งที่จุดพิธี";
  if (!opts.rite && !opts.far && riteSeatOf(s.id)) return "เก้าอี้นี้ใช้ในพิธี · กด F ที่ป้ายสีม่วง";
  const mine = sitting.get(player.id);
  const pose = POSE.has(opts.pose) && POSE.get(opts.pose).group === s.group ? opts.pose : s.pose;
  const lock = !!opts.rite;
  sitting.set(player.id, { seatId: s.id, pose, at: Date.now(), lock });
  seatHold(player, pose);
  lastSeatPos.set(s.id, `${w.x},${w.y},${w.z},${w.yaw}`);
  send(player, "pkprops:sitok", { ...seatPayload(s), pose, again: !!(mine && mine.seatId === s.id), lock });
  schedulePushSeats();
  return null;
}
Events.onClient("pkprops:hello", (player) => { send(player, "pkprops:seats", seatsClientData()); send(player, "pkprops:rites", ritesClientData()); });
Events.onClient("pkprops:sit", (player, d) => {
  d = typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {};
  const s = seatById(String(d.id || "")); if (!s) { send(player, "pkprops:sitno", { msg: "ไม่พบจุดนั่งนี้" }); return; }
  const e = sitDown(player, s, {}); if (e) send(player, "pkprops:sitno", { msg: e });
});
// v1.9.0 /seatcheck: ถามเครื่องผู้เล่นว่าระบบนั่งพร้อมไหม แล้วตอบในแชทของคนนั้น
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").replace(/^\//, "").toLowerCase() !== "seatcheck") return;
  send(player, "pkprops:seatcheck", {});
});
Events.onClient("pkprops:seatcheck", (player, d) => {
  d = typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {};
  const n = (v) => Math.max(0, Math.round(Number(v) || 0));
  try { player.sendChat(`Portkey_Props v${VERSION} · ที่นั่งทั้งหมด ${n(d.all)} · ว่างใกล้ตัว ${n(d.near)} (ระยะ ${n(d.rangeCm)} ซม.) · กันคลิกขวา ${d.swallow ? "เปิด" : "ปิด"} · ป้ายบนจอ ${d.view ? "พร้อม" : "ยังไม่โหลด"} · NPC นั่งอยู่ ${n(d.npc)} · ${String(d.why || "").slice(0, 120)}`) } catch { /* ออกไปแล้ว */ }
});
Events.onClient("pkprops:gameseats", (player, d) => {
  if (!can(player, "propsSeats") || !pulls.has(player.id) || pulls.get(player.id).tok) return;   // รับเฉพาะตอนที่กดขอไว้
  d = typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {};
  const at = posOf(player), raw = Array.isArray(d.list) ? d.list.slice(0, 500) : [], list = [];
  let dup = 0, tagged = 0;
  if (at) {
    const floor = at.z - num(settings.groundOffsetCm, 0, 300, 95), area = at.areaId || "Overland";
    const rows = raw.filter((r) => Array.isArray(r) && r.length >= 4 && r.slice(0, 4).every((v) => typeof v === "number" && Number.isFinite(v)))
      .map((r) => ({ x: r[0], y: r[1], z: r[2], yaw: r[3], key: String(r[4] || "").slice(0, 400), kind: String(r[5] || "").slice(0, 40), prop: String(r[6] || "").slice(0, 300), d: Math.hypot(r[0] - at.x, r[1] - at.y) / 100 }))
      .filter((x) => x.d <= 60 && Math.abs(x.z - floor) <= 300);   // คนละชั้นไม่เอา
    pullTypes(rows);
    const have = seatsData.list.map((s) => ({ s, w: seatWorld(s) })).filter((o) => o.w && o.w.areaId === area && Math.hypot(o.w.x - at.x, o.w.y - at.y) < 7000);
    const hit = (x, w, cm) => Math.hypot(w.x - x.x, w.y - x.y) < cm && Math.abs(w.z - x.z) < 100;
    for (const x of rows) {
      // เคยดึงแล้ว (ขยับไปแล้วก็จำจากต้นทาง) · ที่ดึงมาด้วย v1.10.0 ยังไม่ได้จำต้นทางไว้: ตำแหน่งตรงเป๊ะ = จำให้ตอนนี้
      if (have.some((o) => o.s.pull && hit(x, o.s.pull, 5))) { dup++; continue; }
      const old = have.find((o) => !o.s.propId && !o.s.pull && hit(x, o.w, 1) && Math.abs(wrapDeg(o.w.yaw - x.yaw)) < 1);
      if (old) { old.s.pull = pullFrom(x); dup++; tagged++; continue; }
      const f = fixOf(x), w = f ? pullAt(x, f) : x;
      if (list.some((y) => hit(y, x, 5) || (y.f && f && hit(y.w, w, PULL_SAME)))) { dup++; continue; }
      if (f && have.some((o) => hit(o.w, w, PULL_SAME))) { dup++; continue; }
      list.push({ ...x, f, w });
    }
    if (tagged) save("seats");
  }
  pulls.set(player.id, { at: Date.now(), tok: newId(), areaId: at ? at.areaId : "", list, dup, tagged, full: raw.length >= 500, err: at ? String(d.err || "").slice(0, 80) : "อ่านตำแหน่งไม่ได้" });
  refreshMenus();
});
Events.onClient("pkprops:stand", (player) => standUp(player, "client"));
Events.onClient("pkprops:sitpose", (player, d) => {
  d = typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {};
  const v = sitting.get(player.id); if (!v || v.lock) return;
  const s = seatById(v.seatId); const p = POSE.get(String(d.pose || ""));
  if (s && p && p.group === s.group && v.pose !== p.id) { v.pose = p.id; seatHold(player, p.id); }
});
Events.on("playerDisconnect", (player) => { pulls.delete(player.id); tplRows.delete(player.id); sitting.delete(player.id); seatHolding.delete(player.id); schedulePushSeats(); });
// ข้อมูลหน้า 💺 จุดนั่ง
function seatsState(player, opts) {
  const at = posOf(player);
  const propOnly = String((opts && opts.seatProp) || ""), openId = propOnly ? "" : String((opts && opts.seatGroup) || "");
  const dist = (w) => (at && !(at.areaId && w.areaId !== at.areaId) ? Math.round(Math.hypot(w.x - at.x, w.y - at.y) / 10) / 10 : null);
  const near = (a, b) => (a.d == null) - (b.d == null) || (a.d || 0) - (b.d || 0);
  const info = (s, w) => {
    const p = s.propId ? propById(s.propId) : null, d = dist(w);
    const taker = seatTaker(s.id), tp = taker != null ? onlineById(taker) : null, rt = riteSeatOf(s.id);
    return { id: s.id, rite: rt ? rt.name : "", propId: s.propId, prop: p ? p.name : "", group: s.group, pose: s.pose, auto: !!s.auto, d, other: d == null, who: tp ? String(tp.nickname || "") : "", oz: s.propId ? s.oz : 0, ...(s.pull ? { pull: s.fixed ? 2 : 1 } : {}) };
  };
  const summary = (c) => { const ds = c.map((o) => dist(o.w)).filter((d) => d != null); return { id: c[0].s.id, group: c[0].s.group, n: c.length, d: ds.length ? Math.min(...ds) : null, meal: c[0].s.group !== "table" ? null : c.every((o) => !o.s.noMeal) ? 1 : c.every((o) => o.s.noMeal) ? 0 : 0.5 }; };
  let list = [], clusters = [], open = null;
  if (propOnly) list = seatsData.list.filter((s) => s.propId === propOnly).map((s) => { const w = seatWorld(s); return w ? info(s, w) : null; }).filter(Boolean).sort(near).slice(0, 200);
  else {
    const all = seatClusters(), c = openId ? all.find((x) => x.some((o) => o.s.id === openId)) : null;
    if (c) { open = summary(c); list = c.map((o) => info(o.s, o.w)).sort(near).slice(0, 500); }
    else clusters = all.map(summary).sort(near);
  }
  return { list, clusters, open, total: seatsData.list.length, prop: propOnly ? (propById(propOnly) || {}).name || "" : "", propAuto: propOnly ? !!autoOf((propById(propOnly) || {}).model) : false,
    poses: POSES.map(([id, group, th]) => ({ id, group, th })), groups: SEAT_GROUPS, mine: (sitting.get(player.id) || {}).seatId || "",
    // like[ที่นั่ง] = มีแบบเดียวกันกี่ที่ (เฉพาะกลุ่มที่เปิดดู)
    like: open ? pullCounts(list) : null, undo: seatsData.undo ? String(seatsData.undo.text || "") : "",
    copy: seatCopyOf(), pull: pullState(player), tpls: tplState(), row: tplRowState(player) };
}
// v1.10.0 🏛 ดึงที่นั่งของแมพ: เครื่องแอดมินอ่านเก้าอี้ของเกมรอบตัว (LevelObjects.seats) ส่งมาให้เซิร์ฟเลือกเอาเฉพาะที่ยังไม่มี
function pullCounts(list) {
  const n = new Map(), key = (s) => `${s.areaId}|${s.pull.t}`, out = {};
  for (const s of seatsData.list) if (s.pull) n.set(key(s), (n.get(key(s)) || 0) + 1);
  for (const x of list) if (x.pull) out[x.id] = n.get(key(seatById(x.id)));
  return out;
}
const PULL_R = [5, 10, 15, 20, 30, 40, 60], PULL_SAME = 45, PULL_KEEP = 5 * 60 * 1000;
const pulls = new Map();   // player.id -> { at, tok, areaId, list: [{ x, y, z, yaw, d }], dup, full, err }
function pullState(player) {
  const p = pulls.get(player.id); if (!p) return null;
  if (Date.now() - p.at > PULL_KEEP) { pulls.delete(player.id); return null; }
  return { tok: p.tok, err: p.err || "", dup: p.dup, tagged: p.tagged || 0, full: p.full, r: PULL_R.map((r) => [r, p.list.filter((x) => x.d <= r).length]).filter(([, n], i, a) => n && (!i || n !== a[i - 1][1])) };
}
// v1.10.1 ที่นั่งที่ดึงมา: s.pull = { x, y, z, yaw, t } ตำแหน่งที่เกมให้มา + แบบเก้าอี้ (เก้าอี้แบบเดียวกัน ฝั่งเดียวกัน = ต้องขยับเท่ากัน)
// seatsData.fixes[แบบ] = [หน้า, ขวา, สูง, หมุน] ระยะจากจุดที่เกมให้มาถึงเบาะ (แอดมินปรับไว้ 1 ที่) · ดึงครั้งต่อไปใช้ให้เลย
if (!seatsData.fixes || typeof seatsData.fixes !== "object" || Array.isArray(seatsData.fixes)) seatsData.fixes = {};
/** แบบเก้าอี้: ชนิด | รูปทรง | ฝั่ง (ที่นั่งบนเก้าอี้ตัวเดียวกันที่หันทางเดียวกัน = ฝั่งเดียวกัน) */
function pullTypes(rows) {
  const st = new Map(), split = (k) => { const m = /^(.*?)(\d+)$/s.exec(k); return m ? [m[1], Number(m[2])] : [k, 0]; };
  for (const x of rows) { const [k, i] = split(x.key); x.i = i; const g = `${k}|${x.prop}`; if (x.key && st.has(g)) st.get(g).push(x); else { st.set(x.key ? g : x, [x]); } }
  for (const l of st.values()) for (const x of l) {
    const side = Math.min(...l.filter((y) => Math.abs(wrapDeg(y.yaw - x.yaw)) < 30).map((y) => y.i));
    x.t = `${x.kind}|${fileOf(x.prop)}|${side}`.slice(0, 160);
  }
}
const pullFrom = (x) => ({ x: x.x, y: x.y, z: x.z, yaw: x.yaw, t: x.t });
const fixOf = (x) => (Object.hasOwn(seatsData.fixes, x.t) ? seatsData.fixes[x.t] : null);
/** ต้นทาง + ระยะ → ตำแหน่งที่นั่ง */
function pullAt(o, [f, r, z, yaw]) {
  const a = (o.yaw * Math.PI) / 180;
  return { x: round(o.x + f * Math.cos(a) - r * Math.sin(a), 1), y: round(o.y + f * Math.sin(a) + r * Math.cos(a), 1), z: round(o.z + z, 1), yaw: wrapDeg(o.yaw + yaw) };
}
/** ตำแหน่งปัจจุบันของที่นั่ง → ระยะจากต้นทาง */
function pullFix(s) {
  const o = s.pull, a = (o.yaw * Math.PI) / 180, dx = s.x - o.x, dy = s.y - o.y;
  return [round(dx * Math.cos(a) + dy * Math.sin(a), 1), round(-dx * Math.sin(a) + dy * Math.cos(a), 1), round(s.z - o.z, 1), wrapDeg(s.yaw - o.yaw)];
}
const pulledLike = (s) => seatsData.list.filter((x) => x.pull && x.pull.t === s.pull.t && x.areaId === s.areaId);
/** จำไว้ย้อนกลับ (ครั้งล่าสุดครั้งเดียว บันทึกลงไฟล์) */
function seatUndo(text, gone, moved, fix, added) { seatsData.undo = { text, gone, moved, fix: fix || null, ...(added ? { added } : {}) }; }

// v1.24.0 แบบที่นั่งที่บันทึกไว้ (seats.json › tpls): ท่า ความสูง ระยะห่าง ได้อาหารไหม · ที่นั่งที่วางจากแบบจำ tpl ไว้ แก้แบบ = แก้ทุกที่ที่ใช้
// ระยะห่างใช้ตอนวางแถวใหม่เท่านั้น ไม่ขยับแถวที่วางแล้ว
const TPL_MAX = 30, ROW_MAX = 100;
if (!Array.isArray(seatsData.tpls)) seatsData.tpls = [];
seatsData.tpls = seatsData.tpls.filter((t) => t && t.id && POSE.has(t.pose)).map((t) => tplClean(t));
const tplRows = new Map();   // player.id -> { id, a } กำลังวางเป็นแถว · a = หัวแถว
function tplClean(t) {
  const group = POSE.get(t.pose).group;
  return { id: String(t.id), name: String(t.name || "").trim().slice(0, 30) || POSE.get(t.pose).th, pose: t.pose, group, lift: round(num(t.lift, -200, 200, 0), 1), gap: Math.round(num(t.gap, 30, 500, 60)), meal: group === "table" && t.meal !== false };
}
const tplById = (id) => seatsData.tpls.find((t) => t.id === String(id || "")) || null;
function tplState() {
  const n = new Map(); for (const s of seatsData.list) if (s.tpl) n.set(s.tpl, (n.get(s.tpl) || 0) + 1);
  return seatsData.tpls.map((t) => ({ ...t, n: n.get(t.id) || 0 }));
}
function rowPlan(t, a, b) { const m = Math.hypot(b.x - a.x, b.y - a.y); return { m, n: Math.floor(m / t.gap + 0.05) + 1 }; }
function tplRowState(player) {
  const r = tplRows.get(player.id), t = r && tplById(r.id); if (!t) return null;
  const at = r.a && posOf(player), ok = at && at.areaId === r.a.areaId, p = ok ? rowPlan(t, r.a, at) : null;
  return { id: t.id, name: t.name, head: !!r.a, n: p ? p.n : 0 };
}
/** วาง 1 ที่จากแบบ (o = ตำแหน่งระดับพื้น) */
function tplPut(t, o, by) {
  const s = newSeat({ ...o, z: o.z + t.lift, pose: t.pose, group: t.group, by });
  s.lift = t.lift; s.tpl = t.id; if (t.group === "table" && !t.meal) s.noMeal = true; else delete s.noMeal;
  return s;
}

// v1.6.11 📋 คัดลอกจุดนั่ง: ที่คัดลอกกลางของเซิร์ฟ (บันทึกใน settings.json ไม่ผูกกับผู้เล่น) · เก็บค่า ไม่อ้างจุดเดิม
function seatCopyOf() {
  const c = settings.seatCopy;
  if (!c || !POSE.has(c.pose) || POSE.get(c.pose).group !== c.group) return null;
  return { group: c.group, pose: c.pose, lift: num(c.lift, -500, 500, 0), from: String(c.from || ""), by: String(c.by || ""), at: Number(c.at) || 0 };
}
// ความสูงของจุดจากพื้นที่ยืนตอนสร้าง (ซม.): จุดบนพร็อพ = oz × ขนาด · จุดลอย = ที่ปรับ ⤒⤓ สะสม (จุดลอยก่อน v1.6.11 ไม่ได้จำ = 0)
function seatLift(s) {
  if (s.propId) { const p = propById(s.propId); return round(num(s.oz, -500, 500, 0) * ((p && Number(p.scale)) || 1), 1); }
  return round(num(s.lift, -500, 500, 0), 1);
}
// ตำแหน่งตัวเอง (ระดับพื้น) → ค่าของจุดนั่ง (ติดพร็อพ = ระยะจากพร็อพ)
function seatFromMe(actor, propId) {
  const at = posOf(actor); if (!at) return null;
  const floor = { x: at.x, y: at.y, z: at.z - num(settings.groundOffsetCm, 0, 300, 95), yaw: at.yaw };
  if (!propId) return { ...floor, areaId: at.areaId };
  const p = propById(propId); if (!p) return null;
  const r = ((Number(p.yaw) || 0) * Math.PI) / 180, sc = Number(p.scale) || 1;
  const dx = floor.x - p.x, dy = floor.y - p.y;
  return { propId, ox: (dx * Math.cos(r) + dy * Math.sin(r)) / sc, oy: (-dx * Math.sin(r) + dy * Math.cos(r)) / sc, oz: 0, oyaw: wrapDeg(floor.yaw - (Number(p.yaw) || 0)) };
}
/** ตั้งตำแหน่งในโลกให้จุดนั่ง (จุดบนพร็อพ = แปลงเป็นระยะจากพร็อพ) */
function seatPut(s, w) {
  if (s.propId) {
    const p = propById(s.propId), r = ((Number(p.yaw) || 0) * Math.PI) / 180, sc = Number(p.scale) || 1, dx = w.x - p.x, dy = w.y - p.y;
    Object.assign(s, { ox: round((dx * Math.cos(r) + dy * Math.sin(r)) / sc, 1), oy: round((-dx * Math.sin(r) + dy * Math.cos(r)) / sc, 1), oz: round(num((w.z - p.z) / sc, -500, 500, 0), 1), oyaw: wrapDeg(w.yaw - (Number(p.yaw) || 0)) });
  } else { s.lift = round(num(num(s.lift, -500, 500, 0) + w.z - s.z, -500, 500, 0), 1); Object.assign(s, { x: round(w.x, 1), y: round(w.y, 1), z: round(w.z, 1), yaw: wrapDeg(w.yaw) }); }
  s.auto = false;
}
const seatActions = {
  // ＋ จุดนั่งตรงที่ฉันยืน (propId ว่าง = จุดลอย)
  seatAdd(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    if (p.propId && !propById(p.propId)) return err("ไม่พบพร็อพ");
    if (seatsData.list.length >= 3000) return err("จุดนั่งเต็มแล้ว (3,000)");
    const o = seatFromMe(actor, p.propId || ""); if (!o) return err("อ่านตำแหน่งไม่ได้");
    if (p.propId) { const pr = propById(p.propId); if (Math.hypot(o.ox, o.oy) * (Number(pr.scale) || 1) > 1000) return err("ยืนห่างพร็อพเกิน 10 ม. ไปยืนตรงที่นั่งก่อน"); }
    const a = p.propId ? autoOf(propById(p.propId).model) : null;
    const s = newSeat({ ...o, group: p.group || (a ? a.group : "bench"), by: sessionOf(actor).name });
    save("seats"); log("props", actor, null, { seatAdd: s.id, prop: s.propId || "-" });
    return `เพิ่มจุดนั่งแล้ว · กด 🧪 ลองนั่ง เพื่อดู`;
  },
  seatAuto(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    if (p.all) {
      let n = 0, k = 0; for (const pr of propsData.list) { const c = autoSeats(pr, false); if (c) { n += c; k++; } }
      log("props", actor, null, { seatAutoAll: n });
      return n ? `ใส่จุดนั่งอัตโนมัติ ${n} จุด ให้พร็อพ ${k} ชิ้น` : "ไม่มีเก้าอี้/ม้านั่งที่ยังไม่มีจุดนั่ง";
    }
    const pr = propById(p.propId); if (!pr) return err("ไม่พบพร็อพ");
    if (!autoOf(pr.model)) return err("ชิ้นนี้ไม่มีจุดนั่งอัตโนมัติ · ใช้ ＋ ตรงที่ฉันยืน");
    const n = autoSeats(pr, true);
    return `ใส่จุดนั่งอัตโนมัติ ${n} จุด`;
  },
  // v1.11.0 ปรับในเกมด้วยแกนลาก: ไปนั่งที่นั้นให้ก่อน แล้วเปิดโหมดลาก (บันทึกตอนกดใช้)
  seatEdit(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const s = seatById(p.id), w = s && seatWorld(s); if (!w) return err("ไม่พบจุดนั่ง");
    for (const [pid, ed] of edits) if (ed.kind === "seat" && ed.id === s.id && pid !== actor.id) return err("มีแอดมินคนอื่นกำลังปรับที่นี่อยู่");
    if (edits.has(actor.id)) endEdit(actor, "replace");
    if (scenes.has(actor.id)) sceneStop(actor, true);
    const r = sitDown(actor, s, { far: true }); if (r) return err(r === "อยู่ไกลจุดนั่งเกินไป" ? "อยู่ไกลเกินไป กด 📍 ไปหาก่อน" : r);
    const pose = cleanPose(w);
    startEdit(actor, { kind: "seat", id: s.id, model: "", name: POSE.get(s.pose).th, pose, start: pose, areaId: w.areaId, like: s.pull && !s.propId ? pulledLike(s).length : 0, adminKey: String(p.adminKey || menuKey()) });
    return null;
  },
  // ปรับทีละนิด: dx = หน้า/หลัง · dy = ซ้าย/ขวา (ตามทิศที่นั่ง) · dz = ขึ้น/ลง · dyaw = หมุน
  seatNudge(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const s = seatById(p.id); if (!s) return err("ไม่พบจุดนั่ง");
    const dx = num(p.dx, -200, 200, 0), dy = num(p.dy, -200, 200, 0), dz = num(p.dz, -200, 200, 0), dyaw = num(p.dyaw, -180, 180, 0);
    const w = seatWorld(s); if (!w) return err("ไม่พบพร็อพ");
    const r = (w.yaw * Math.PI) / 180;
    const wx = dx * Math.cos(r) - dy * Math.sin(r), wy = dx * Math.sin(r) + dy * Math.cos(r);
    if (s.propId) {
      const pr = propById(s.propId), pr2 = ((Number(pr.yaw) || 0) * Math.PI) / 180, sc = Number(pr.scale) || 1;
      s.ox = round(s.ox + (wx * Math.cos(pr2) + wy * Math.sin(pr2)) / sc, 1); s.oy = round(s.oy + (-wx * Math.sin(pr2) + wy * Math.cos(pr2)) / sc, 1);
      s.oz = round(num(s.oz + dz / sc, -500, 500, 0), 1); s.oyaw = wrapDeg(s.oyaw + dyaw);
    } else { s.x = round(s.x + wx, 1); s.y = round(s.y + wy, 1); s.z = round(s.z + dz, 1); s.yaw = wrapDeg(s.yaw + dyaw); if (dz) s.lift = round(num(s.lift, -500, 500, 0) + dz, 1); }
    s.auto = false; save("seats");
    return null;
  },
  // ย้ายจุดมาตรงที่ฉันยืน
  seatHere(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const s = seatById(p.id); if (!s) return err("ไม่พบจุดนั่ง");
    const o = seatFromMe(actor, s.propId); if (!o) return err("อ่านตำแหน่งไม่ได้");
    Object.assign(s, o, { auto: false }); if (!s.propId) s.lift = 0; save("seats");
    return "ย้ายจุดนั่งมาตรงที่ยืนแล้ว";
  },
  seatSet(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const s = seatById(p.id); if (!s) return err("ไม่พบจุดนั่ง");
    if (p.pose && POSE.has(p.pose)) { s.pose = p.pose; s.group = POSE.get(p.pose).group; }
    else if (SEAT_GROUPS.some(([g]) => g === p.group)) { s.group = p.group; if (!POSE.has(s.pose) || POSE.get(s.pose).group !== s.group) s.pose = firstPose(s.group); }
    for (const [pid, v] of sitting) if (v.seatId === s.id && POSE.get(v.pose).group !== s.group) { v.pose = s.pose; const pl = onlineById(pid); if (pl) send(pl, "pkprops:sitok", { ...seatPayload(s), pose: s.pose, again: true }); }
    save("seats");
    return `ท่า: ${POSE.get(s.pose).th}`;
  },
  // v1.6.11 📋 คัดลอกค่าของจุดนี้ (หมวด ท่า ความสูง) ไว้วางซ้ำหลายจุด
  seatCopy(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const s = seatById(p.id); if (!s) return err("ไม่พบจุดนั่ง");
    const pr = s.propId ? propById(s.propId) : null;
    settings.seatCopy = { group: s.group, pose: s.pose, lift: seatLift(s), from: `${POSE.get(s.pose).th}${pr ? ` · ${pr.name}` : " · จุดลอย"}`, by: sessionOf(actor).name, at: Date.now() };
    save("settings");
    return `คัดลอกแล้ว: ${POSE.get(s.pose).th} · ไปยืนจุดใหม่แล้วกด 📌 วาง`;
  },
  // 📌 วางที่คัดลอกตรงที่ฉันยืน (เป็นจุดลอย หันตามตัว)
  seatPaste(actor) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const c = seatCopyOf(); if (!c) return err("ยังไม่ได้คัดลอกจุดนั่ง · กด 📋 ที่จุดต้นแบบก่อน");
    if (seatsData.list.length >= 3000) return err("จุดนั่งเต็มแล้ว (3,000)");
    const o = seatFromMe(actor, ""); if (!o) return err("อ่านตำแหน่งไม่ได้");
    const s = newSeat({ ...o, z: o.z + c.lift, group: c.group, pose: c.pose, by: sessionOf(actor).name });
    s.lift = c.lift;
    save("seats"); log("props", actor, null, { seatPaste: s.id, pose: s.pose });
    return `วางจุดนั่งแล้ว (${POSE.get(s.pose).th}) · กด 🧪 ลองนั่ง เพื่อดู`;
  },
  // v1.24.0 แบบที่บันทึกไว้: บันทึกจากที่นั่งที่ฉันนั่งอยู่
  seatTplNew(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const v = sitting.get(actor.id), s = v && seatById(v.seatId); if (!s) return err("ไปนั่งที่นั่งที่อยากบันทึกก่อน แล้วกดอีกครั้ง");
    if (!String(p.name || "").trim()) return err("ใส่ชื่อแบบก่อน");
    if (seatsData.tpls.length >= TPL_MAX) return err(`บันทึกได้ไม่เกิน ${TPL_MAX} แบบ`);
    const t = tplClean({ id: "t" + newId(), name: p.name, pose: POSE.has(v.pose) ? v.pose : s.pose, lift: seatLift(s), gap: 60, meal: !s.noMeal });
    seatsData.tpls.push(t); save("seats"); log("props", actor, null, { seatTplNew: t.name });
    return `บันทึกแบบ ${t.name} แล้ว`;
  },
  seatTplSet(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const t = tplById(p.id); if (!t) return err("ไม่พบแบบนี้");
    const was = { ...t }, x = {}; for (const k of ["name", "lift", "gap", "meal"]) if (p[k] !== undefined) x[k] = p[k];
    if (p.pose !== undefined) { if (!POSE.has(p.pose)) return err("ไม่รู้จักท่านี้"); x.pose = p.pose; }
    Object.assign(t, tplClean({ ...t, ...x }));
    const mine = seatsData.list.filter((s) => s.tpl === t.id && !s.propId), dz = t.lift - was.lift;
    for (const s of mine) {
      if (dz) { s.z = round(s.z + dz, 1); s.lift = round(num(num(s.lift, -500, 500, 0) + dz, -500, 500, 0), 1); }
      if (t.pose !== was.pose) { s.pose = t.pose; s.group = t.group; }
      if (t.meal !== was.meal || t.group !== was.group) { if (t.group === "table" && !t.meal) s.noMeal = true; else delete s.noMeal; }
    }
    const ids = new Set(mine.map((s) => s.id));
    if (t.pose !== was.pose) for (const [pid, v] of sitting) if (ids.has(v.seatId)) { v.pose = t.pose; const pl = onlineById(pid); if (pl) send(pl, "pkprops:sitok", { ...seatPayload(seatById(v.seatId)), pose: t.pose, again: true }); }
    save("seats"); log("props", actor, null, { seatTplSet: t.name, n: mine.length });
    return `แก้แบบ ${t.name} แล้ว${mine.length ? ` · ที่นั่งที่ใช้แบบนี้ ${mine.length} ที่เปลี่ยนตาม` : ""}`;
  },
  // ลบแบบ: ที่นั่งที่วางไปแล้วยังอยู่
  seatTplDel(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const t = tplById(p.id); if (!t) return err("ไม่พบแบบนี้");
    seatsData.tpls = seatsData.tpls.filter((x) => x !== t); for (const s of seatsData.list) if (s.tpl === t.id) delete s.tpl;
    for (const [pid, r] of tplRows) if (r.id === t.id) tplRows.delete(pid);
    save("seats"); log("props", actor, null, { seatTplDel: t.name });
    return `ลบแบบ ${t.name} แล้ว`;
  },
  seatTplPut(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const t = tplById(p.id); if (!t) return err("ไม่พบแบบนี้");
    if (seatsData.list.length >= 3000) return err("จุดนั่งเต็มแล้ว (3,000)");
    const o = seatFromMe(actor, ""); if (!o) return err("อ่านตำแหน่งไม่ได้");
    const s = tplPut(t, o, sessionOf(actor).name);
    seatUndo(`วาง ${t.name} 1 ที่`, [], [], null, [s.id]); save("seats"); log("props", actor, null, { seatTplPut: t.name });
    return `วาง ${t.name} แล้ว`;
  },
  // วางเป็นแถว: op = start (เลือกแบบ) / head (ปักหัวแถว) / tail (ปักท้ายแถว = วางจริง) / cancel
  seatTplRow(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    if (p.op === "cancel") { tplRows.delete(actor.id); return null; }
    if (p.op === "start") { if (!tplById(p.id)) return err("ไม่พบแบบนี้"); tplRows.set(actor.id, { id: String(p.id), a: null }); return null; }
    const r = tplRows.get(actor.id), t = r && tplById(r.id); if (!t) return err("กดวางเป็นแถวใหม่อีกครั้ง");
    const o = seatFromMe(actor, ""); if (!o) return err("อ่านตำแหน่งไม่ได้");
    if (p.op === "head") { r.a = o; return "ปักหัวแถวแล้ว เดินไปท้ายแถว"; }
    if (p.op !== "tail" || !r.a) return err("ปักหัวแถวก่อน");
    if (o.areaId !== r.a.areaId || Math.abs(o.z - r.a.z) > 300) return err("หัวแถวกับท้ายแถวอยู่คนละที่กัน");
    const { m, n } = rowPlan(t, r.a, o); if (n < 2) return err("ท้ายแถวใกล้หัวแถวเกินไป");
    if (n > ROW_MAX) return err(`แถวยาวเกินไป วางได้ครั้งละไม่เกิน ${ROW_MAX} ที่`);
    if (seatsData.list.length + n > 3000) return err(`จุดนั่งจะเกิน 3,000 (มีอยู่ ${seatsData.list.length})`);
    const by = sessionOf(actor).name, ids = [];
    for (let i = 0; i < n; i++) { const k = (i * t.gap) / m; ids.push(tplPut(t, { x: r.a.x + (o.x - r.a.x) * k, y: r.a.y + (o.y - r.a.y) * k, z: r.a.z + (o.z - r.a.z) * k, yaw: r.a.yaw, areaId: r.a.areaId }, by).id); }
    tplRows.delete(actor.id); seatUndo(`วาง ${t.name} ${n} ที่`, [], [], null, ids); save("seats"); log("props", actor, null, { seatTplRow: t.name, n });
    return `วาง ${t.name} ${n} ที่แล้ว`;
  },
  seatCopyClear(actor) {
    const e = need(actor, "propsSeats"); if (e) return e;
    delete settings.seatCopy; save("settings");
    return "ล้างที่คัดลอกแล้ว";
  },
  // v1.10.0 🏛 ดึงที่นั่งของแมพ: ขั้น 1 ขอให้เครื่องแอดมินอ่านเก้าอี้รอบตัว · ขั้น 2 เลือกระยะ + หมวด แล้วเพิ่ม
  seatScan(actor) {
    const e = need(actor, "propsSeats"); if (e) return e;
    pulls.set(actor.id, { at: Date.now(), tok: "", list: [], dup: 0 });
    send(actor, "pkprops:gameseats", {});
    return null;
  },
  seatPull(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const u = pulls.get(actor.id); if (!u || !u.tok || u.tok !== p.tok || Date.now() - u.at > PULL_KEEP) return err("กดดึงที่นั่งใหม่อีกครั้ง");
    const group = SEAT_GROUPS.some(([g]) => g === p.group) ? p.group : "table", r = num(p.r, 1, 60, 20);
    const pick = u.list.filter((x) => x.d <= r); if (!pick.length) return err("ไม่มีที่นั่งใหม่ในระยะนี้");
    if (seatsData.list.length + pick.length > 3000) return err(`จุดนั่งจะเกิน 3,000 (มีอยู่ ${seatsData.list.length})`);
    const by = sessionOf(actor).name;
    pulls.delete(actor.id);
    for (const x of pick) { const s = newSeat({ ...x.w, areaId: u.areaId, group, by }); s.pull = pullFrom(x); if (x.f) s.fixed = true; }
    save("seats"); log("props", actor, null, { seatPull: pick.length, group, r });
    return `เพิ่มที่นั่ง ${pick.length} ที่แล้ว ${pick.every((x) => x.f) ? "" : "· ลองนั่ง 1 ที่ ปรับให้ตรงเบาะ แล้วกดใช้กับแบบเดียวกัน"}`;
  },
  // v1.10.1 ปรับ 1 ที่ให้ตรงแล้ว: ที่ดึงมาแบบเดียวกันขยับตาม · ที่นั่งอื่นที่ทับกับอันใหม่ถูกลบ (ไม่ลบเก้าอี้พร็อพ / จุดพิธี)
  seatPullFix(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const ref = seatById(p.id); if (!ref || !ref.pull || ref.propId) return err("ใช้ได้กับที่นั่งที่ดึงมาเท่านั้น");
    const t = ref.pull.t, f = pullFix(ref), like = pulledLike(ref), before = Object.hasOwn(seatsData.fixes, t) ? seatsData.fixes[t] : null;
    if (Math.hypot(f[0], f[1]) > 500) return err("ที่นี่ขยับไปไกลเกิน 5 ม. จากเก้าอี้เดิม");
    const moved = like.map((s) => [s.id, s.x, s.y, s.z, s.yaw, !!s.fixed, s.pose, s.group, s.lift || 0]);
    for (const s of like) { if (s !== ref) Object.assign(s, pullAt(s.pull, f), { group: ref.group, pose: ref.pose, lift: ref.lift || 0 }); s.fixed = true; }
    seatsData.fixes[t] = f;
    // ใหม่ชนะเก่า · ใหม่ทับกันเอง (เก้าอี้ตัวเดียวเกมให้มาสองทาง) เก็บอันที่ปรับแล้ว ถ้าปรับแล้วทั้งคู่เก็บอันแรก
    const kept = [ref, ...like.filter((s) => s !== ref)], gone = new Set();
    const on = (a, b) => a.areaId === b.areaId && Math.hypot(a.x - b.x, a.y - b.y) < PULL_SAME && Math.abs(a.z - b.z) < 100;
    const others = seatsData.list.filter((s) => !s.propId && !riteSeatOf(s.id) && !(s.pull && s.pull.t === t));
    kept.forEach((s, i) => {
      if (gone.has(s.id)) return;
      for (const o of others) if (!gone.has(o.id) && on(s, o)) gone.add(o.id);
      for (const o of kept.slice(i + 1)) if (!riteSeatOf(o.id) && on(s, o)) gone.add(o.id);
    });
    const dead = seatsData.list.filter((s) => gone.has(s.id));
    seatsData.list = seatsData.list.filter((s) => !gone.has(s.id));
    seatUndo(`ขยับ ${like.length} ที่${dead.length ? ` ลบที่ทับ ${dead.length} ที่` : ""}`, dead, moved, [t, before]);
    save("seats"); log("props", actor, null, { seatPullFix: t, n: like.length, gone: dead.length });
    return `ขยับ ${like.length} ที่แล้ว${dead.length ? ` · ลบที่ทับกัน ${dead.length} ที่` : ""}`;
  },
  // ลบที่ดึงมา: แบบเดียวกับที่เลือก (like) หรือทุกที่ที่ดึงมาในกลุ่มนี้
  seatPullDel(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const s = seatById(p.id); if (!s) return err("ไม่พบจุดนั่ง");
    if (p.like && !s.pull) return err("ใช้ได้กับที่นั่งที่ดึงมาเท่านั้น");
    const list = (p.like ? pulledLike(s) : (clusterOf(s.id) || []).map((o) => o.s).filter((x) => x.pull)).filter((x) => !riteSeatOf(x.id));
    if (!list.length) return err("ไม่มีที่นั่งที่ดึงมา");
    const ids = new Set(list.map((x) => x.id)); seatsData.list = seatsData.list.filter((x) => !ids.has(x.id));
    seatUndo(`ลบที่ดึงมา ${list.length} ที่`, list, []);
    save("seats"); log("props", actor, null, { seatPullDel: list.length });
    return `ลบที่ดึงมา ${list.length} ที่แล้ว`;
  },
  seatUndo(actor) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const u = seatsData.undo; if (!u) return err("ไม่มีอะไรให้ย้อนกลับ");
    if (seatsData.list.length + u.gone.length > 3000) return err("จุดนั่งจะเกิน 3,000");
    if (Array.isArray(u.added)) { const ids = new Set(u.added); seatsData.list = seatsData.list.filter((s) => !ids.has(s.id) || riteSeatOf(s.id)); }
    for (const s of u.gone) if (!seatById(s.id)) seatsData.list.push(s);
    for (const [id, x, y, z, yaw, fixed, pose, group, lift] of u.moved) { const s = seatById(id); if (!s) continue; Object.assign(s, { x, y, z, yaw, pose, group, lift }); if (fixed) s.fixed = true; else delete s.fixed; }
    if (u.fix) { if (u.fix[1]) seatsData.fixes[u.fix[0]] = u.fix[1]; else delete seatsData.fixes[u.fix[0]]; }
    delete seatsData.undo; save("seats"); log("props", actor, null, { seatUndo: u.text });
    return "ย้อนกลับแล้ว";
  },
  // ทั้งกลุ่ม: ได้อาหาร / ท่า / ปรับตำแหน่ง / ลบ (id = ที่ไหนก็ได้ในกลุ่ม)
  seatGroup(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const c = clusterOf(String(p.id || "")); if (!c) return err("ไม่พบกลุ่มนี้");
    const n = c.length;
    if (p.meal !== undefined) {
      if (c[0].s.group !== "table") return err("ใช้ได้กับโต๊ะอาหารเท่านั้น");
      for (const { s } of c) { if (p.meal) delete s.noMeal; else s.noMeal = true; }
      save("seats"); log("props", actor, null, { seatGroupMeal: !!p.meal, n });
      return `${n} ที่ ${p.meal ? "นั่งแล้วได้อาหาร" : "นั่งแล้วไม่ได้อาหาร"}`;
    }
    if (p.del) {
      const ids = new Set(c.map((o) => o.s.id)); seatsData.list = seatsData.list.filter((s) => !ids.has(s.id));
      save("seats"); log("props", actor, null, { seatGroupDel: n }); return `ลบ ${n} ที่แล้ว`;
    }
    if (p.nudge) { for (const { s } of c) seatActions.seatNudge(actor, { ...p.nudge, id: s.id }); return null; }
    if (POSE.has(p.pose)) { for (const { s } of c) seatActions.seatSet(actor, { id: s.id, pose: p.pose }); log("props", actor, null, { seatGroupPose: p.pose, n }); return `${n} ที่: ${POSE.get(p.pose).th}`; }
    return err("ไม่รู้จักคำสั่งนี้");
  },
  seatDel(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const s = seatById(p.id); if (!s) return err("ไม่พบจุดนั่ง");
    seatsData.list = seatsData.list.filter((x) => x !== s); save("seats");
    log("props", actor, null, { seatDel: s.id });
    return "ลบจุดนั่งแล้ว";
  },
  // 🧪 ลองนั่ง (แอดมิน: นั่งได้จากไกล 30 ม.)
  seatTry(actor, p) {
    const e = need(actor, "propsSeats"); if (e) return e;
    const s = seatById(p.id); if (!s) return err("ไม่พบจุดนั่ง");
    const r = sitDown(actor, s, { far: true, pose: p.pose }); return r ? err(r) : null;
  },
  seatStand(actor) { standUp(actor, "server"); return null; },
  seatGoto(actor, p) {
    if (!can(actor, "propsSeats")) return err("คุณไม่มีสิทธิ์");
    const s = seatById(p.id); const w = s && seatWorld(s); if (!w) return err("ไม่พบจุดนั่ง");
    const r = (w.yaw * Math.PI) / 180;
    try { actor.teleport(w.x + Math.cos(r) * 120, w.y + Math.sin(r) * 120, w.z + num(settings.groundOffsetCm, 0, 300, 95), { snapToGround: true }); } catch (e2) { return err(`วาร์ปไม่ได้: ${e2.message}`); }
    return null;
  },
};
Object.assign(extActions, seatActions);

// ---------------------------------------------------------------------
// v1.5.0 🎩 จุดพิธี: กด F ตรงจุด → ตัวละครเดินไปนั่งเก้าอี้ที่กำหนด → หมวกหล่นลงบนหัว
//   นั่งครบเวลา (ค่าเริ่ม 10 วิ) = ลุกเอง · ลุก = หมวกยกขึ้นแล้วหาย
// - ไฟล์: data\Portkey_Props\rites.json
// - เดิน: player.moveTo (ท่าเดินของเกม · ล็อกปุ่ม) · ติด/ช้าเกิน = วาร์ปไปหน้าเก้าอี้
// - หมวก: player.setCosmetic (ติดกระดูกหัว ไม่ยุ่งกับกระเป๋า/ชุด) · โมเดลพร็อพ หรือ GearID ของเกม
// ---------------------------------------------------------------------
const ritesData = store("rites", { list: [] });
if (!Array.isArray(ritesData.list)) ritesData.list = [];
// v1.7.1 หมวกคัดสรรอยู่ที่ Portkey_Dormitory ที่เดียว: จุดพิธีหมวกคัดสรรเก่าที่ยังค้างอยู่ ลบทิ้ง
if (ritesData.list.some((r) => r && r.hat && r.hat.kind === "sorting")) { ritesData.list = ritesData.list.filter((r) => !(r && r.hat && r.hat.kind === "sorting")); save("rites"); }
const riteById = (id) => ritesData.list.find((r) => r.id === id) || null;
const HAT_SLOT = "pkprops_hat";
const MOVE_OWNER = "Portkey_Props";
const HAT_PRESETS = [
  ["/Game/Environment/WorldEvents/OneManBand/Meshes/SM_WE_BuskerTopHat_01.SM_WE_BuskerTopHat_01", "🎩 หมวกทรงสูง (นักดนตรีเปิดหมวก)"],
];
const gearLists = new Map(); // player.id -> { list, slot } (📥 ดึงรายชื่อหมวกจากตัวแอดมิน)
const riting = new Map(); // player.id -> { riteId, seatId, phase: "walk" | "sit", timers: [], hat: bool, from }
const riteReserved = (seatId, except) => { for (const [pid, v] of riting) if (v.seatId === seatId && pid !== except) return pid; return null; };
function cleanHat(h) {
  h = h || {};
  const kind = h.kind === "gear" ? "gear" : h.kind === "none" ? "none" : "mesh";
  return {
    kind,
    path: isGamePath(h.path) ? h.path : HAT_PRESETS[0][0],
    gear: String(h.gear || "").replace(/["'\u0000-\u001f]/g, "").slice(0, 96),
    ox: round(num(h.ox, -100, 100, 0), 1), oy: round(num(h.oy, -100, 100, 0), 1), oz: round(num(h.oz, -100, 100, 0), 1),
    // v1.6.2 หมุน / ขนาด (ตามแกนกระดูกหัว) · ใส่ด้วย equipProp
    pitch: wrapDeg(num(h.pitch, -360, 360, 0)), yaw: wrapDeg(num(h.yaw, -360, 360, 0)), roll: wrapDeg(num(h.roll, -360, 360, 0)),
    scale: round(num(h.scale, 0.2, 3, 1), 2),
  };
}
// v1.7.0 หมวกคัดสรร คำพูดหมวก และบ้านของผู้เล่น อยู่ที่ Portkey_Dormitory ที่เดียว
// v1.6.1 log ทุกขั้นของจุดพิธี (ปิดได้ที่ ⚙️ ตั้งค่า › log จุดพิธี)
const rdbg = (...a) => { if (settings.riteDebug !== false) { try { console.log(`[${RES}] 🎩`, ...a); } catch { /* ไม่เป็นไร */ } } };
const pname = (pl) => `${(pl && pl.nickname) || "?"}#${pl && pl.id}`;
function riteNew(o) {
  const r = {
    id: "r" + newId(), name: String(o.name || "🎩 นั่งเก้าอี้").slice(0, 30),
    x: round(o.x, 1), y: round(o.y, 1), z: round(o.z, 1), areaId: String(o.areaId || "Overland"),
    seatId: o.seatId || "", sitSec: Math.round(num(o.sitSec, 3, 120, 10)), hat: cleanHat(o.hat), by: String(o.by || ""), at: Date.now(),
  };
  ritesData.list.push(r);
  return r;
}
// ---------------- ส่งจุดให้ผู้เล่น (ป้ายไทยลอย + กด F) ----------------
// v1.6.4 ระยะมองเห็นป้าย (ระบบอื่นอ่านผ่าน api.labelRanges())
function labelLook() {
  const d = { rite: 30, say: 40, npc: null, pet: 30, shop: 25, dun: 40, warp: 30, fade: 50 }, L = settings.labels && typeof settings.labels === "object" ? settings.labels : {};
  return { ...d, ...L };
}
function ritesClientData() {
  const L = labelLook();
  return {
    look: { riteM: L.rite, sayM: L.say, fade: L.fade },
    list: ritesData.list.filter((r) => seatById(r.seatId)).map((r) => ({ id: r.id, name: r.name, x: r.x, y: r.y, z: r.z, areaId: r.areaId, busy: !!(riteReserved(r.seatId) || seatTaker(r.seatId) != null) })),
    range: riteCm(),
  };
}
let ritesTimer = null;
function pushRites() { ritesTimer = null; const d = ritesClientData(); for (const pl of PlayerManager.getAll()) send(pl, "pkprops:rites", d); }
function schedulePushRites() { if (!ritesTimer) ritesTimer = setTimeout(pushRites, 300); }
saveHooks.rites = () => { hall.tables.seatsChanged(); schedulePushRites(); schedulePushSeats(); };
// ---------------- หมวก ----------------
const hatKey = (pl) => `${RES}-hat-${pl.id}`;
function headSpot(s) { const w = seatWorld(s); return w ? { x: w.x, y: w.y, z: w.z + 128, yaw: w.yaw, areaId: w.areaId } : null; }
// v1.6.2 หมวกโมเดล (พร็อพ / หมวกคัดสรร) ใส่ด้วย player.equipProp ที่กระดูกหัว (หมุน/ย่อขยายได้) · หมวกชุดเกม (GearID) ใช้ setCosmetic
const PROP_KEY = "pkprops_hat";
function unequipHat(player) {
  for (const m of ["unequipProp", "removeProp", "clearProp"]) { try { if (typeof player[m] === "function") { player[m](PROP_KEY); break; } } catch { /* ลองอันถัดไป */ } }
  try { if (typeof player.setCosmetic === "function") player.setCosmetic(HAT_SLOT, null); } catch { /* ไม่เป็นไร */ }
}
function setHat(player, hat) {
  try {
    if (!hat || hat.kind === "none") { unequipHat(player); return true; }
    if (hat.kind === "gear") {
      if (!hat.gear || typeof player.setCosmetic !== "function") return false;
      player.setCosmetic(HAT_SLOT, { gear: hat.gear }); return true;
    }
    const path = hat.path;
    if (typeof player.equipProp === "function") {
      try { if (typeof player.setCosmetic === "function") player.setCosmetic(HAT_SLOT, null); } catch { /* ไม่เป็นไร */ }
      player.equipProp(path, { key: PROP_KEY, socket: "head", offset: { x: hat.ox || 0, y: hat.oy || 0, z: hat.oz || 0, pitch: hat.pitch || 0, yaw: hat.yaw || 0, roll: hat.roll || 0, scale: hat.scale || 1 } });
      rdbg("equipProp", pname(player), shortName(path), JSON.stringify({ x: hat.ox, y: hat.oy, z: hat.oz, p: hat.pitch, yw: hat.yaw, r: hat.roll, s: hat.scale }));
      return true;
    }
    if (typeof player.setCosmetic !== "function") { console.warn(`[${RES}] equipProp/setCosmetic not found: hat skipped`); return false; }
    player.setCosmetic(HAT_SLOT, { meshes: [{ path, socket: "head", offset: { x: hat.ox, y: hat.oy, z: hat.oz } }] });
    return true;
  } catch (e) { console.warn(`[${RES}] hat: ${e.message}`); rdbg("hat ERROR", e.message); return false; }
}
// ควันวิเศษ (Apparition) ที่หัวผู้เล่น · ทุกคนเห็น
const POOF_FX = "/Game/VFX/Particles/Magic/Apparition/P_Apparition_In.P_Apparition_In";
function poof(player, tag) {
  try {
    if (typeof Fx === "undefined" || !Fx || typeof Fx.create !== "function") return "no Fx";
    const at = posOf(player); if (!at) return "no pos";
    const key = `${RES}-poof-${player.id}-${tag || "x"}`;
    try { Fx.destroy(key); } catch { /* ไม่เป็นไร */ }
    const fx = Fx.create(key, POOF_FX, { x: at.x, y: at.y, z: at.z + 80 });
    let a = "-"; try { if (fx && typeof fx.attachTo === "function") a = String(fx.attachTo(player, { z: 80 })); } catch (e) { a = "ERR " + e.message; }
    setTimeout(() => { try { Fx.destroy(key); } catch { /* ไม่เป็นไร */ } }, 3000);
    return `fx ${fx ? "ok" : "none"} attach=${a}`;
  } catch (e) { return "fx ERROR " + e.message; }
}
// หมวกโมเดลพร็อพ: โผล่เหนือหัว 1.5 ม. แล้วหล่นลงมา (ทุกคนเห็น) → ติดหัวจริง
function hatOn(player, rite, s) {
  const v = riting.get(player.id); if (!v) return;
  const hat = rite.hat, h = headSpot(s);
  const wear = () => { const cur = riting.get(player.id); if (cur !== v) return; v.hat = setHat(player, hat); };
  if (hat.kind !== "mesh" || !h) return wear();
  const key = hatKey(player);
  const obj = spawnObject(key, hat.path, { x: h.x, y: h.y, z: h.z + 150, pitch: 0, yaw: h.yaw, roll: 0, scale: 1 }, h.areaId, false);
  if (!obj) return wear();
  v.timers.push(setTimeout(() => { try { obj.position = vec(h.x, h.y, h.z + hat.oz); } catch { /* ไม่เป็นไร */ } }, 60));
  v.timers.push(setTimeout(() => { dropObject(key); wear(); }, 700));
}
// ถอดหมวก: ยกขึ้นแล้วหาย
function hatOff(player, rite, seatId) {
  setHat(player, null);
  if (rite && rite.hat.kind === "gear") poof(player, "off");
  const s = seatById(seatId), h = s && headSpot(s);
  if (!rite || rite.hat.kind !== "mesh" || !h) return;
  const key = hatKey(player) + "-up";
  const obj = spawnObject(key, rite.hat.path, { x: h.x, y: h.y, z: h.z + rite.hat.oz, pitch: 0, yaw: h.yaw, roll: 0, scale: 1 }, h.areaId, false);
  if (!obj) return;
  setTimeout(() => { try { obj.position = vec(h.x, h.y, h.z + 170); } catch { /* ไม่เป็นไร */ } }, 60);
  setTimeout(() => dropObject(key), 650);
}
function riteEnd(player, why) {
  const v = riting.get(player.id); if (!v) return;
  riting.delete(player.id);
  for (const t of v.timers) clearTimeout(t);
  dropObject(hatKey(player));
  if (v.phase === "walk") { try { player.stopMoving(MOVE_OWNER); } catch { /* ไม่เป็นไร */ } }
  if (v.phase === "sit" || v.hat) hatOff(player, riteById(v.riteId), v.seatId);
  if (why === "fail") send(player, "pkprops:riteend", {});
  schedulePushRites();
}
// ---------------- เดิน → นั่ง ----------------
function frontOf(s) {
  const w = seatWorld(s); if (!w) return null;
  const r = (w.yaw * Math.PI) / 180, g = num(settings.groundOffsetCm, 0, 300, 95);
  return { x: w.x + Math.cos(r) * 70, y: w.y + Math.sin(r) * 70, z: w.z + g, areaId: w.areaId };
}
function riteArrive(player, how) {
  const v = riting.get(player.id); if (!v || v.phase !== "walk") return;
  rdbg("arrive", pname(player), how);
  const rite = riteById(v.riteId), s = seatById(v.seatId);
  if (!rite || !s) return riteEnd(player, "fail");
  for (const t of v.timers) clearTimeout(t); v.timers = [];
  v.phase = "sit";   // ตั้งก่อน stopMoving: playerMoveEnded ที่ตามมาจะได้ไม่ทำซ้ำ
  try { player.stopMoving(MOVE_OWNER); } catch { /* ไม่เป็นไร */ }
  const f = frontOf(s), at = posOf(player);
  // ไม่ถึงหน้าเก้าอี้ (ติดของ / ช้าเกิน) = วาร์ปไปให้
  const warped = !!f && (!at || Math.hypot(at.x - f.x, at.y - f.y) > 150 || Math.abs(at.z - f.z) > 200);
  if (!warped) return riteSit(player, v, rite, s);
  try { player.teleport(f.x, f.y, f.z, { snapToGround: true }); } catch { /* ไม่เป็นไร */ }
  // v1.6.19 รอวาร์ปถึงก่อนค่อยนั่ง ไม่งั้นวาร์ปที่มาทีหลังดึงออกจากเก้าอี้
  v.timers.push(setTimeout(() => { if (riting.get(player.id) === v) riteSit(player, v, rite, s); }, 1200));
}
function riteSit(player, v, rite, s) {
  const e = sitDown(player, s, { far: true, rite: true });
  if (e) { send(player, "pkprops:sitno", { msg: e }); return riteEnd(player, "fail"); }
  v.timers.push(setTimeout(() => hatOn(player, rite, s), 450));
  v.timers.push(setTimeout(() => { if (riting.get(player.id) === v) standUp(player, "server"); }, (rite.sitSec || 10) * 1000 + 450));
  // กันค้าง: เกินเวลา 10 วิแล้วยังนั่งอยู่ → สั่งลุกอีกรอบ (นอก v.timers เพราะ riteEnd ล้าง timers)
  setTimeout(() => { const cur = sitting.get(player.id); if (cur && cur.seatId === s.id && cur.lock) { rdbg("force stand", pname(player)); sitting.delete(player.id); send(player, "pkprops:sitend", { reason: "server" }); schedulePushSeats(); } }, (rite.sitSec || 10) * 1000 + 10450);
  log("props", player, null, { rite: rite.id });
}
function riteStart(player, rite, opts = {}) {
  const s = seatById(rite.seatId); if (!s) return "จุดนี้ยังไม่ได้เลือกเก้าอี้";
  if (riting.has(player.id)) return "กำลังทำอยู่";
  if (sitting.has(player.id)) return "ลุกจากที่นั่งก่อน";
  if (edits.has(player.id) || scenes.has(player.id)) return "ออกจากโหมดจัดวางก่อน";
  const at = posOf(player); if (!at) return "อ่านตำแหน่งไม่ได้";
  if (!opts.far) {
    if (at.areaId && rite.areaId && at.areaId !== rite.areaId) return "อยู่คนละแผนที่";
    if (Math.hypot(at.x - rite.x, at.y - rite.y) > riteCm() + 150 || Math.abs(at.z - rite.z) > 300) return "อยู่ไกลจุดเกินไป";
  }
  const taker = seatTaker(s.id);
  if ((taker != null && onlineById(taker)) || riteReserved(s.id, player.id)) return "มีคนนั่งอยู่ รอสักครู่";
  const f = frontOf(s); if (!f) return "ไม่พบเก้าอี้";
  if (at.areaId && f.areaId && at.areaId !== f.areaId) return "เก้าอี้อยู่คนละแผนที่";
  const v = { riteId: rite.id, seatId: s.id, phase: "walk", timers: [], hat: false };
  riting.set(player.id, v);
  schedulePushRites();
  const here = Math.hypot(at.x - f.x, at.y - f.y) <= 80 || typeof player.moveTo !== "function";
  // บอกเครื่องผู้เล่นก่อนสั่งเดิน: เลิกท่า/ปล่อยตัวที่ตรึงอยู่ ไม่งั้นเดินไม่ออก
  send(player, "pkprops:ritego", { name: rite.name, id: rite.id, here });
  if (here) riteArrive(player, "direct");
  else riteWalk(player, v);
  return null;
}
// v1.6.19 สั่งเดิน · เดินไม่ออกหรือโดนขัด = สั่งใหม่ (ไม่เกิน RITE_TRIES ครั้ง) · ครบแล้วยังไม่ถึง = วาร์ปไปให้
const RITE_TRIES = 4;
function riteWalkLater(player, v, ms) {
  for (const t of v.timers) clearTimeout(t);
  v.timers = [setTimeout(() => { if (riting.get(player.id) === v && v.phase === "walk") riteWalk(player, v); }, ms)];
}
function riteWalk(player, v) {
  const s = seatById(v.seatId), f = s && frontOf(s), at = posOf(player);
  if (!f) return riteEnd(player, "fail");
  if (at && at.areaId && f.areaId && at.areaId !== f.areaId) return riteEnd(player, "fail");
  v.tries = (v.tries || 0) + 1;
  const dist = at ? Math.hypot(at.x - f.x, at.y - f.y) : 1000;
  if (at && dist <= 80) return riteArrive(player, "arrived");
  const ttl = Math.round(Math.min(60000, (dist / 140) * 1000 + 6000));
  let ok = false;
  try { ok = player.moveTo(f.x, f.y, f.z, { owner: MOVE_OWNER, gait: "walk", acceptRadius: 60, lockInput: true, ttlMs: ttl }) !== false; } catch (e) { console.warn(`[${RES}] moveTo: ${e.message}`); }
  if (riting.get(player.id) !== v || v.phase !== "walk") return;
  if (!ok) return riteRetry(player, v, "nobody");
  for (const t of v.timers) clearTimeout(t);
  v.timers = [setTimeout(() => riteArrive(player, "timeout"), ttl + 1500)];
}
function riteRetry(player, v, reason) {
  rdbg("walk stopped", pname(player), reason, `${v.tries}/${RITE_TRIES}`);
  if (v.tries >= RITE_TRIES || (reason === "blocked" && (v.blocked = (v.blocked || 0) + 1) >= 2)) return riteArrive(player, reason);
  riteWalkLater(player, v, 1000);
}
// เกมบอกว่าเดินจบ: (player, owner, reason)
// v1.6.19 เดิมอ่านชื่อเจ้าของเป็นเหตุผล ทุกครั้งที่เดินโดนขัดจึงนับว่า "ถึงแล้ว" แล้ววาร์ปไปนั่งทันที
Events.on("playerMoveEnded", (player, owner, reason) => {
  try {
    if (!player || owner !== MOVE_OWNER) return;
    const v = riting.get(player.id); if (!v || v.phase !== "walk") return;
    if (reason === "died" || reason === "disconnect") return riteEnd(player, "fail");
    if (reason === "arrived" || reason === "expired") return riteArrive(player, reason);
    riteRetry(player, v, String(reason));   // travel / interrupted / blocked / replaced / released
  } catch (e) { console.warn(`[${RES}] playerMoveEnded: ${e.message}`); }
});
Events.onClient("pkprops:rite", (player, d) => {
  d = typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {};
  const rite = riteById(String(d.id || "")); if (!rite) { rdbg("F from", pname(player), "unknown rite", d.id); return send(player, "pkprops:sitno", { msg: "ไม่พบจุดนี้" }); }
  const tryMode = !!d.try && can(player, "propsRites");
  const e = riteStart(player, rite, { far: tryMode });
  rdbg("F from", pname(player), "rite", rite.id, "hat", rite.hat.kind, "=>", e || "start");
  if (e) send(player, "pkprops:sitno", { msg: e });
});
Events.onClient("pkprops:ritesHello", (player) => { const d = ritesClientData(); send(player, "pkprops:rites", d); rdbg("hello", pname(player), "rites sent:", d.list.length, "of", ritesData.list.length, d.list.length < ritesData.list.length ? "(บางจุดยังไม่ได้เลือกเก้าอี้)" : ""); });
function riteGone(player) { const v = riting.get(player.id); if (v) { for (const t of v.timers) clearTimeout(t); riting.delete(player.id); dropObject(hatKey(player)); schedulePushRites(); } }
// ชื่อ event ในคู่มือคือ playerDisconnected · ฟังทั้งสองชื่อ (ทำซ้ำได้)
Events.on("playerDisconnect", riteGone);
Events.on("playerDisconnected", riteGone);
// ---------------- หน้าแอดมิน 🎩 จุดพิธี ----------------
function ritesState(player) {
  const at = posOf(player);
  const dist = (o) => (at && o && (!o.areaId || !at.areaId || o.areaId === at.areaId) ? Math.round(Math.hypot(o.x - at.x, o.y - at.y) / 10) / 10 : null);
  const list = ritesData.list.map((r) => {
    const s = seatById(r.seatId), w = s && seatWorld(s), p = s && s.propId ? propById(s.propId) : null;
    const who = [...riting].find(([, v]) => v.riteId === r.id);
    const pl = who ? onlineById(who[0]) : null;
    return { id: r.id, name: r.name, sitSec: r.sitSec, hat: r.hat, d: dist(r), seat: s ? { id: s.id, name: p ? p.name : "จุดนั่งลอย", pose: s.pose, d: w ? Math.round(Math.hypot(w.x - r.x, w.y - r.y) / 10) / 10 : null } : null, who: pl ? String(pl.nickname || "") : "" };
  }).sort((a, b) => (a.d == null) - (b.d == null) || (a.d || 0) - (b.d || 0));
  // เก้าอี้ใกล้ตัวแอดมิน (ไว้เลือกผูก)
  const seats = at ? seatsData.list.map((s) => { const w = seatWorld(s); if (!w || (w.areaId && at.areaId && w.areaId !== at.areaId)) return null; const d = Math.hypot(w.x - at.x, w.y - at.y) / 100; if (d > 40) return null; const p = s.propId ? propById(s.propId) : null; return { id: s.id, name: p ? p.name : "จุดนั่งลอย", pose: s.pose, d: Math.round(d * 10) / 10 }; }).filter(Boolean).sort((a, b) => a.d - b.d).slice(0, 40) : [];
  return { list, seats, presets: HAT_PRESETS, gear: gearLists.get(player.id) || null, mine: riting.has(player.id), cosmetic: typeof player.setCosmetic === "function", walk: typeof player.moveTo === "function" };
}
const riteActions = {
  riteAdd(actor) {
    const e = need(actor, "propsRites"); if (e) return e;
    if (ritesData.list.length >= 200) return err("จุดพิธีเต็มแล้ว (200)");
    const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
    // ผูกเก้าอี้ที่ใกล้ที่สุด (ภายใน 30 ม.) ให้ก่อน
    let best = null, bd = 3000;
    for (const s of seatsData.list) { const w = seatWorld(s); if (!w || (w.areaId && at.areaId && w.areaId !== at.areaId)) continue; const d = Math.hypot(w.x - at.x, w.y - at.y); if (d < bd) { bd = d; best = s; } }
    const r = riteNew({ x: at.x, y: at.y, z: at.z, areaId: at.areaId, seatId: best ? best.id : "", by: sessionOf(actor).name });
    save("rites"); log("props", actor, null, { riteAdd: r.id });
    return best ? "เพิ่มจุดพิธีแล้ว · ผูกเก้าอี้ที่ใกล้ที่สุดให้แล้ว (เปลี่ยนได้ที่ 💺)" : "เพิ่มจุดพิธีแล้ว · ยังไม่มีเก้าอี้ใกล้ ๆ กด 💺 เลือกเก้าอี้";
  },
  riteSet(actor, p) {
    const e = need(actor, "propsRites"); if (e) return e;
    const r = riteById(p.id); if (!r) return err("ไม่พบจุด");
    if (p.name !== undefined) { const n = String(p.name).trim().slice(0, 30); if (n) r.name = n; }
    if (p.sitSec !== undefined) r.sitSec = Math.round(num(p.sitSec, 3, 120, 10));
    if (p.seatId !== undefined) { if (p.seatId && !seatById(p.seatId)) return err("ไม่พบจุดนั่ง"); r.seatId = p.seatId; }
    if (p.hat) r.hat = cleanHat({ ...r.hat, ...p.hat });
    save("rites");
    return "บันทึกแล้ว";
  },
  riteHere(actor, p) {
    const e = need(actor, "propsRites"); if (e) return e;
    const r = riteById(p.id); if (!r) return err("ไม่พบจุด");
    const at = posOf(actor); if (!at) return err("อ่านตำแหน่งไม่ได้");
    Object.assign(r, { x: round(at.x, 1), y: round(at.y, 1), z: round(at.z, 1), areaId: at.areaId || "Overland" }); save("rites");
    return "ย้ายจุดมาตรงที่ยืนแล้ว";
  },
  riteDel(actor, p) {
    const e = need(actor, "propsRites"); if (e) return e;
    const r = riteById(p.id); if (!r) return err("ไม่พบจุด");
    for (const [pid, v] of [...riting]) if (v.riteId === r.id) { const pl = onlineById(pid); if (pl) { if (v.phase === "sit") standUp(pl, "server"); else riteEnd(pl, "fail"); } else riting.delete(pid); }
    ritesData.list = ritesData.list.filter((x) => x !== r); save("rites");
    log("props", actor, null, { riteDel: r.id });
    return "ลบจุดพิธีแล้ว";
  },
  riteGoto(actor, p) {
    if (!can(actor, "propsRites")) return err("คุณไม่มีสิทธิ์");
    const r = riteById(p.id); if (!r) return err("ไม่พบจุด");
    try { actor.teleport(r.x, r.y, r.z, { snapToGround: true }); } catch (e2) { return err(`วาร์ปไม่ได้: ${e2.message}`); }
    return null;
  },
  // 🧪 ลอง: แอดมินเดินไปนั่งเอง (กดจากไกลได้ 30 ม.)
  riteTry(actor, p) {
    const e = need(actor, "propsRites"); if (e) return e;
    const r = riteById(p.id); if (!r) return err("ไม่พบจุด");
    const at = posOf(actor), s = seatById(r.seatId), w = s && seatWorld(s);
    if (at && w && Math.hypot(at.x - w.x, at.y - w.y) > 3000) return err("อยู่ไกลเก้าอี้เกิน 30 ม.");
    const x = riteStart(actor, r, { far: true });
    return x ? err(x) : null;
  },
  // 🎩 ลองใส่หมวก (ใส่ / ถอด) โดยไม่ต้องนั่ง
  riteHatTry(actor, p) {
    const e = need(actor, "propsRites"); if (e) return e;
    const r = riteById(p.id); if (!r) return err("ไม่พบจุด");
    if (p.off) { setHat(actor, null); return "ถอดหมวกแล้ว"; }
    if (r.hat.kind === "none") return err("จุดนี้ตั้งเป็นไม่มีหมวก");
    if (r.hat.kind === "gear" && !r.hat.gear) return err("ยังไม่ได้ใส่ GearID");
    return setHat(actor, r.hat) ? "ใส่หมวกให้แล้ว (ดูที่ตัวเอง) · ปรับแล้วเห็นผลทันที · กด ถอด เพื่อเอาออก" : err("เซิร์ฟใส่หมวกไม่ได้ (ไม่มี equipProp / setCosmetic)");
  },
  // 📥 ดึงรายชื่อหมวกที่ตัวแอดมินใส่ได้ (จากเกม) · ใช้เป็น GearID
  riteGearList(actor) {
    const e = need(actor, "propsRites"); if (e) return e;
    let g = null; try { g = actor.gear; } catch { g = null; }
    if (!g || typeof g.available !== "function") { gearLists.set(actor.id, { list: [] }); return err("เซิร์ฟนี้อ่านรายการชุดไม่ได้ · ใส่ GearID เองได้"); }
    for (const slot of ["Head", "Hat", "Headwear", "HeadWear", "HAT", "HEAD"]) {
      let a = null; try { a = g.available(slot); } catch { a = null; }
      const list = (Array.isArray(a) ? a : []).map((x) => (typeof x === "string" ? x : x && (x.itemId || x.id || x.gearId || x.name))).filter(Boolean).map(String);
      if (list.length) { gearLists.set(actor.id, { list: [...new Set(list)].slice(0, 300), slot }); return `พบหมวก ${list.length} แบบ (ช่อง ${slot})`; }
    }
    gearLists.set(actor.id, { list: [] });
    return err("ไม่พบรายการหมวกจากตัวคุณ · ใส่ GearID เองได้");
  },
};
Object.assign(extActions, riteActions);

// ---------------------------------------------------------------------
// 🍽 อาหารในห้องโถง (v1.10.0)
// - นั่งที่นั่งหมวด "โต๊ะอาหาร" ช่วงมื้ออาหาร (นาฬิกาของเซิร์ฟ) → สะสมเวลา → สุ่มของเข้ากระเป๋า (ทุกอย่างโอกาสเท่ากัน)
// - ที่นั่งที่ไม่ให้ได้อาหาร (เช่นร้านในหมู่บ้าน) ปิดสวิตช์ "ได้อาหาร" ของกลุ่มนั้นในแท็บจุดนั่ง (s.noMeal)
// - เวลาสะสมของแต่ละมื้อผูกกับตัวละคร (accountKey) ลุกแล้วกลับมานั่งนับต่อ · ไฟล์ data\Portkey_Props\meals.json
// - นั่งครบทุก 1 นาที ส่งสัญญาณภารกิจ "dine" ให้ Portkey_Book (id = breakfast / dinner)
// ---------------------------------------------------------------------
const MEAL_NAME = { breakfast: "มื้อเช้า", dinner: "มื้อเย็น" };
const MEAL_GAME_PER_REAL = 12;          // 1 นาทีจริง = กี่นาทีในเกม (1 วันในเกม = 2 ชั่วโมงจริง)
const MEAL_LEN = [30, 360];             // มื้อหนึ่งสั้นสุด / ยาวสุด (นาทีในเกม)
const MEAL_DEFAULT = {
  on: true,
  first: 2, every: 3, max: 3,          // ชิ้นแรกครบกี่นาที · ชิ้นต่อไปทุกกี่นาที · มื้อละไม่เกินกี่ชิ้น
  items: ["rice", "water"],            // id ไอเทมที่สุ่ม
  food: true, idle: "none",            // v1.17.0 อาหารบนโต๊ะขึ้นตามเวลามื้อ · นอกมื้อ: none = โต๊ะกับผ้าคลุม, prep = จานกับแก้วเปล่า
  seatHide: true,                      // v1.20.0 นอกเวลามื้อ ไม่มี NPC ในห้องโถง (ใช้ได้เมื่อเปิดอาหารตามเวลามื้อ)
  times: { breakfast: [420, 540], dinner: [1080, 1200] },   // v1.13.0 เวลาในเกม [เริ่ม, จบ] นาทีของวัน (จบน้อยกว่าเริ่ม = ข้ามเที่ยงคืน)
};
if (!settings.meal || typeof settings.meal !== "object") settings.meal = {};
const mealCfg = settings.meal;
for (const [k, v] of Object.entries(MEAL_DEFAULT)) if (mealCfg[k] === undefined) mealCfg[k] = JSON.parse(JSON.stringify(v));
if (!Array.isArray(mealCfg.items)) mealCfg.items = [];
const mealLen = ([a, b]) => (b - a + 1440) % 1440;                       // ยาวกี่นาทีในเกม
const mealIn = ([a, b], m) => (m - a + 1440) % 1440 < mealLen([a, b]);   // นาทีนี้อยู่ในมื้อไหม
/** ตรวจเวลาทั้งสองมื้อ · คืนข้อความผิด หรือ "" */
function mealTimesBad(t) {
  for (const k of Object.keys(MEAL_NAME)) {
    const r = t && t[k];
    if (!Array.isArray(r) || r.length !== 2 || !r.every((m) => Number.isInteger(m) && m >= 0 && m < 1440)) return "ใส่เวลาแบบ 07:00";
    if (mealLen(r) < MEAL_LEN[0] || mealLen(r) > MEAL_LEN[1]) return `${MEAL_NAME[k]}ต้องยาว 30 นาที ถึง 6 ชั่วโมงในเกม`;
  }
  return mealIn(t.breakfast, t.dinner[0]) || mealIn(t.dinner, t.breakfast[0]) ? "เวลามื้อเช้ากับมื้อเย็นทับกัน" : "";
}
if (mealTimesBad(mealCfg.times)) mealCfg.times = JSON.parse(JSON.stringify(MEAL_DEFAULT.times));   // ไฟล์เสีย = กลับค่าเริ่ม
const mealData = store("meals", { cur: null, byAcc: {} });
if (!mealData.byAcc || typeof mealData.byAcc !== "object") mealData.byAcc = {};
const apiOf = (res) => { try { return Exports.get(res, "api") || null; } catch { return null; } };
const mealKey = (player) => { const b = apiOf("Portkey_Bag"); try { if (b && typeof b.accountKey === "function") return String(b.accountKey(player)); } catch { /* ใช้แบบล่าง */ } return String(player.accountId || "") || "nick:" + String(player.nickname || "?"); };
/** นาทีของวันในเกม (0-1439) · อ่านไม่ได้ = null */
function gameMin() {
  try { const h = host(), m = h && typeof h.gameMinutes === "function" ? h.gameMinutes() : null; if (m !== null && Number.isFinite(Number(m))) return Math.floor(Number(m)) % 1440; } catch { /* ใช้นาฬิกาเกม */ }
  try { const h = Number(World.hour), m = Number(World.minute) || 0; return Number.isFinite(h) ? h * 60 + m : null; } catch { return null; }
}
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
/** มื้อที่เปิดอยู่ตอนนี้ ("" = ไม่ใช่เวลาอาหาร) */
function mealNow(m = gameMin()) {
  if (m === null || mealCfg.on === false) return "";
  return Object.keys(MEAL_NAME).find((k) => mealIn(mealCfg.times[k], m)) || "";
}
// v1.17.0 อาหารที่เห็นบนโต๊ะ (คำสั่งของเกม มีผลกับห้องครัวด้วย): เก็บโต๊ะ = โล่ง · ปิดสวิตช์ = ปล่อยตามเวลาของเกม
let foodSet = "";   // ค่าที่เราสั่งไว้ล่าสุด
function foodSync(off) {
  const W = typeof World === "undefined" ? null : World; if (!W || typeof W.setMeal !== "function") return;
  try {
    const now = String(W.meal || "game"), m = gameMin();
    let want = "";
    if (!off || hall.tables.bare()) want = hall.tables.bare() ? "none" : mealCfg.food !== false && m !== null ? Object.keys(MEAL_NAME).find((k) => mealIn(mealCfg.times[k], m)) || (mealCfg.idle === "prep" ? "prep" : "none") : "";
    if (want) { if (now !== want) W.setMeal(want); foodSet = want; } else { if (foodSet && now === foodSet) W.setMeal("game"); foodSet = ""; }
  } catch (e) { console.warn(`[${RES}] hall food: ${e.message}`); }
}
/** v1.20.0 ตอนนี้ต้องซ่อน NPC ในห้องโถงเพราะไม่ใช่เวลามื้อไหม · อ่านเวลาไม่ได้ = ไม่ซ่อน */
function offMeal() {
  if (mealCfg.food === false || mealCfg.seatHide === false) return false;
  const m = gameMin(); return m !== null && !Object.keys(MEAL_NAME).some((k) => mealIn(mealCfg.times[k], m));
}
const isMealSeat = (s) => !!s && s.group === "table" && !s.noMeal && !riteSeatOf(s.id);
// ของที่ยังมีในกระเป๋าจริง (แอดมินลบไอเทมไปแล้ว = ข้าม)
function mealItems() { const b = apiOf("Portkey_Bag"); return b && typeof b.item === "function" ? mealCfg.items.filter((id) => b.item(id)) : []; }
const mealNeedSec = (given) => (mealCfg.first + given * mealCfg.every) * 60;
const MEAL_GAP = 60 * 60 * 1000;       // เซิร์ฟหยุดนานเกินนี้ = เป็นมื้อใหม่แน่นอน (มื้อเดิมกลับมาห่างกันเกือบ 2 ชั่วโมงจริง)
const mealSaid = new Map();            // player.id -> เตือนไปแล้วในมื้อนี้ { round, full (เวลาที่เตือนกระเป๋าเต็มล่าสุด) }
let mealLast = 0;
/** ระเบียนของตัวละครในมื้อนี้ · make = สร้างถ้ายังไม่มี */
function mealRec(key, make) {
  if (!mealData.cur) return null;
  const r = mealData.byAcc[key];
  if (r) return r;
  return make ? (mealData.byAcc[key] = { sec: 0, given: 0, min: 0 }) : null;
}
function mealTick(now = Date.now()) {
  const dt = mealLast ? Math.min(15, Math.max(0, (now - mealLast) / 1000)) : 0;
  mealLast = now;
  const id = mealNow(), cur = mealData.cur;
  if (!id) { if (cur) { mealData.cur = null; mealData.byAcc = {}; mealSaid.clear(); save("meals"); } return; }
  if (!cur || cur.id !== id || now - cur.seen > MEAL_GAP) { mealData.cur = { id, round: now, seen: now }; mealData.byAcc = {}; mealSaid.clear(); save("meals"); }
  else if (now - cur.seen > 30000) { cur.seen = now; save("meals"); }
  const name = MEAL_NAME[id];
  for (const [pid, v] of sitting) {
    if (v.lock || !isMealSeat(seatById(v.seatId))) continue;
    const player = onlineById(pid); if (!player) continue;
    const rec = mealRec(mealKey(player), true);
    const said = mealSaid.get(pid) || {}; mealSaid.set(pid, said);
    const items = mealItems();
    if (!said.hi) {
      said.hi = true;
      if (items.length && rec.given < mealCfg.max) toast(player, `${name} · นั่งครบ ${mealCfg.first} นาทีได้รับอาหาร`);
    }
    rec.sec += Math.min(dt, Math.max(0, (now - v.at) / 1000));
    save("meals");
    const min = Math.floor(rec.sec / 60);
    if (min > rec.min) {
      const b = apiOf("Portkey_Book");
      try { if (b && typeof b.event === "function") b.event(player, "dine", { id, name, n: min - rec.min }); } catch (e) { console.warn(`[${RES}] dine quest: ${e.message}`); }
      rec.min = min;
    }
    if (!items.length || rec.given >= mealCfg.max || rec.sec < mealNeedSec(rec.given)) continue;
    const x = items[Math.floor(Math.random() * items.length)], b = apiOf("Portkey_Bag");
    let r = null; try { r = b.give(player, x, 1); } catch (e) { console.warn(`[${RES}] meal give ${x}: ${e.message}`); }
    if (r && r.ok) {
      rec.given++; said.full = 0;
      toast(player, `ได้รับ ${b.itemLabel(x)} · ${name} ชิ้นที่ ${rec.given}/${mealCfg.max}`);
    } else if (now - (said.full || 0) > 60000) { said.full = now; toast(player, "กระเป๋าใส่ไม่ได้ ทำที่ว่างแล้วนั่งต่อเพื่อรับอาหาร", false); }
  }
}
setInterval(() => { foodSync(); try { mealTick(); } catch (e) { console.warn(`[${RES}] meal: ${e.message}`); } }, 5000);
function mealState(player, opts) {
  const b = apiOf("Portkey_Bag"), m = gameMin();
  const all = b && typeof b.items === "function" ? b.items() : [], byId = new Map(all.map((x) => [x.id, x]));
  const slim = (x) => ({ id: x.id, label: x.label, icon: x.icon, image: x.image || "", cat: x.category });
  return {
    on: mealCfg.on !== false, food: mealCfg.food !== false, idle: mealCfg.idle === "prep" ? "prep" : "none", seatHide: mealCfg.seatHide !== false, npcNeeds: hall.npcNeeds(), first: mealCfg.first, every: mealCfg.every, max: mealCfg.max,
    times: Object.keys(MEAL_NAME).map((k) => ({ id: k, name: MEAL_NAME[k], from: hhmm(mealCfg.times[k][0]), to: hhmm(mealCfg.times[k][1]), long: Math.round((mealLen(mealCfg.times[k]) / MEAL_GAME_PER_REAL) * 10) / 10 })),
    seats: seatsData.list.filter(isMealSeat).length,
    now: m === null ? "" : hhmm(m), open: MEAL_NAME[mealNow(m)] || "", bag: !!b, book: !!apiOf("Portkey_Book"),
    items: mealItems().map((id) => slim(byId.get(id) || { id, label: id, icon: "📦" })),
    // รายการไอเทมทั้งกระเป๋า ส่งเฉพาะตอนเปิดหน้าต่างเลือกของ
    all: opts && opts.mealAll ? all.map(slim) : null,
    cats: opts && opts.mealAll && b && typeof b.categories === "function" ? b.categories() : null,
  };
}
// v1.14.0 ของแจกที่แนะนำ: ชิ้นเล็ก +20 แจกฟรี ห้ามขายในตลาดกลาง · [รหัส, ชื่อ, ไอคอน, อาหาร, น้ำ]
const MEAL_REC = [
  ["hall_pumpkin", "น้ำฟักทองห้องโถง", "🎃", 0, 20], ["hall_tea", "ชาร้อนห้องโถง", "🍵", 0, 20], ["hall_milk", "นมอุ่นห้องโถง", "🥛", 0, 20],
  ["hall_toast", "ขนมปังปิ้งห้องโถง", "🍞", 20, 0], ["hall_soup", "ซุปห้องโถง", "🍲", 20, 0],
];
const MEAL_REC_SET = { first: 0.5, every: 1, max: 10 };
const mealActions = {
  /** สร้างของแจก 5 อย่าง แล้วตั้งให้แจกแค่ 5 อย่างนี้ (มีไอเท็มอยู่แล้ว = ใช้ของเดิม) */
  mealRec(actor) {
    const e = need(actor, "propsMeals"); if (e) return e;
    const b = apiOf("Portkey_Bag"), shop = apiOf("Portkey_Shop");
    if (!b) return err("ไม่พบ Portkey_Bag");
    if (typeof b.ensureFood !== "function") return err("ต้องใช้ Portkey_Bag 2.22.0 (พิมพ์ restart Portkey_Bag ที่หน้าต่างเซิร์ฟ)");
    if (!shop || typeof shop.banMarket !== "function") return err("ต้องใช้ Portkey_Shop 1.13.0 เพื่อห้ามเอาของแจกไปขายในตลาด (พิมพ์ restart Portkey_Shop ที่หน้าต่างเซิร์ฟ)");
    for (const [id, label, icon, food, water] of MEAL_REC) if (!b.ensureFood(id, { label, icon, food, water, weight: 1, maxStack: 10, desc: "ของแจกจากห้องโถงใหญ่ · ลงขายในตลาดกลางไม่ได้" })) return err(`สร้าง ${label} ไม่สำเร็จ`);
    const ids = MEAL_REC.map((x) => x[0]), before = { items: mealCfg.items, first: mealCfg.first, every: mealCfg.every, max: mealCfg.max };
    shop.banMarket(ids);
    Object.assign(mealCfg, MEAL_REC_SET, { items: ids });
    save("settings"); log("props", actor, null, { mealRec: ids, before });
    return "สร้างของแจก 5 อย่างแล้ว · เลือกรูปได้ที่ กระเป๋า › ไอเท็ม";
  },
  mealSet(actor, p) {
    const e = need(actor, "propsMeals"); if (e) return e;
    // เวลามื้อ { id, from } = เลื่อนทั้งมื้อ (ยาวเท่าเดิม) · { id, to } = เปลี่ยนเวลาจบ
    if (p.time !== undefined) {
      const t = p.time || {}, at = (v) => { const x = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(v)); return x ? Number(x[1]) * 60 + Number(x[2]) : NaN; };
      if (!Object.hasOwn(MEAL_NAME, String(t.id))) return err("ไม่พบมื้อนี้");
      const old = mealCfg.times[t.id], from = t.from === undefined ? old[0] : at(t.from);
      const next = { ...mealCfg.times, [t.id]: [from, t.to === undefined ? (from + mealLen(old)) % 1440 : at(t.to)] }, bad = mealTimesBad(next);
      if (bad) return err(bad);
      mealCfg.times = next;
    }
    if (p.on !== undefined) mealCfg.on = !!p.on;
    if (p.food !== undefined) mealCfg.food = !!p.food;
    if (p.seatHide !== undefined) mealCfg.seatHide = !!p.seatHide;
    if (p.idle !== undefined) mealCfg.idle = p.idle === "prep" ? "prep" : "none";
    if (p.first !== undefined) mealCfg.first = num(p.first, 0.5, 60, 2);
    if (p.every !== undefined) mealCfg.every = num(p.every, 0.5, 60, 3);
    if (p.max !== undefined) mealCfg.max = Math.round(num(p.max, 1, 20, 3));
    save("settings"); log("props", actor, null, { meal: { ...p } }); foodSync();
    return p.on === undefined ? null : p.on ? "เปิดแจกอาหารแล้ว" : "ปิดแจกอาหารแล้ว";
  },
  // จิ้มรูป = ใส่ / เอาออก
  mealItem(actor, p) {
    const e = need(actor, "propsMeals"); if (e) return e;
    const id = String(p.id || "");
    if (!p.on) mealCfg.items = mealCfg.items.filter((x) => x !== id);
    else {
      const b = apiOf("Portkey_Bag"); if (!b || !b.item(id)) return err("ไม่พบไอเทมนี้ในกระเป๋า");
      if (!mealCfg.items.includes(id)) { if (mealItems().length >= 50) return err("ใส่ได้ไม่เกิน 50 อย่าง"); mealCfg.items.push(id); }
    }
    save("settings"); log("props", actor, null, { mealItem: id, on: !!p.on });
    return null;
  },
};
Object.assign(extActions, mealActions);
// /mealcheck ในแชท: บอกว่าทำไมได้ / ไม่ได้อาหาร
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").replace(/^\//, "").toLowerCase() !== "mealcheck") return;
  const m = gameMin(), id = mealNow(m), v = sitting.get(player.id), rec = id ? mealRec(mealKey(player), false) : null;
  const seat = v ? (isMealSeat(seatById(v.seatId)) ? "นั่งโต๊ะอาหารอยู่" : "นั่งอยู่ แต่ที่นี่ไม่ได้อาหาร") : "ยังไม่ได้นั่ง";
  const say = (t) => { try { player.sendChat(t); } catch { /* ออกไปแล้ว */ } };
  say(`อาหารห้องโถง v${VERSION} · ${mealCfg.on === false ? "ปิดอยู่" : "เปิดอยู่"} · เวลาในเกม ${m === null ? "อ่านไม่ได้" : hhmm(m)} · ${id ? `ตอนนี้${MEAL_NAME[id]}` : "ไม่ใช่เวลาอาหาร"} (${Object.entries(MEAL_NAME).map(([k, n]) => `${n} ${mealCfg.times[k].map(hhmm).join("-")}`).join(" · ")})`);
  say(`${seat} · ที่นั่งที่ได้อาหาร ${seatsData.list.filter(isMealSeat).length} ที่ · ของที่สุ่มได้ ${mealItems().length} อย่าง · สมุดภารกิจ ${apiOf("Portkey_Book") ? "พร้อม" : "ไม่พบ"}`);
  if (id) say(`มื้อนี้นั่งแล้ว ${rec ? `${Math.floor(rec.sec / 60)} นาที ${Math.floor(rec.sec % 60)} วินาที · ได้ ${rec.given}/${mealCfg.max} ชิ้น` : "0 นาที"}`);
});

// ---------------------------------------------------------------------
// 🎉 อีเวนต์ในห้องโถงใหญ่ + ขอบเขตห้อง (v1.12.0) · อยู่ใน server/hall.js
// ---------------------------------------------------------------------
const hall = require(path.join(RES_DIR, "server", "hall.js"))({
  RES, store, save, need, err, log, toast, send, posOf, onlineById, keyOf: mealKey, sitting, isMealSeat, seatById, apiOf, hold, release, refresh: refreshMenus,
  clock: () => Date.now(), onFood: () => foodSync(), standUp: (p) => standUp(p, "server"),
  loaded: (p) => { try { const l = p.location(); return !!l && Number.isFinite(l.x); } catch { return false; } },
  online: () => { try { return PlayerManager.getAll(); } catch { return []; } },
  // v1.15.0 เก็บโต๊ะ: ของที่ซ่อนไว้ในหน้า 🪄 ไม่ไปคืนให้ · จุดนั่งที่ติดพร็อพและจุดพิธีไม่ปิด
  level: {
    api: () => (hasLevelApi() ? LevelObjects : null), rx: LEVEL_KEY_RX, hidden: (k) => settings.levelEdit !== false && !!levelData.hidden[k], noF: (k) => settings.levelEdit !== false && !!levelData.noF[k],
    seats: () => seatsData.list.filter((s) => !s.propId && !riteSeatOf(s.id)).map((s) => ({ ...seatWorld(s), id: s.id })),
    onSeats: () => { for (const [pid, v] of [...sitting]) if (!v.lock && hall.tables.seatOff(v.seatId)) { const p = onlineById(pid); if (p) standUp(p, "tables"); } schedulePushSeats(); },
  },
  // /findblock: ตัวที่พิสูจน์แล้วว่าขวาง เข้ารายการของเดิมในเกม · คืนจำนวนที่ซ่อนได้
  keepFree: (p, list) => {
    const by = (sessionOf(p) || {}).name || "", ok = list.filter((c) => levelHide(c.key, { name: c.label, mesh: "", x: c.n[0], y: c.n[1], z: c.n[2], by }));
    if (ok.length) { log("props", p, null, { findBlock: ok.map((c) => c.key) }); scenePush(); refreshMenus(); }
    return ok.length;
  },
  offMeal, audio: () => (typeof Audio === "undefined" ? null : Audio),
  world: () => (typeof World === "undefined" ? null : World),
  busy: (player) => edits.has(player.id) || scenes.has(player.id),
});
Object.assign(extActions, hall.actions);
setInterval(() => { try { hall.tick(); } catch (e) { console.warn(`[${RES}] hall event: ${e.message}`); } }, 5000);
setInterval(() => { try { hall.quietTick(); } catch (e) { console.warn(`[${RES}] hall npc: ${e.message}`); } }, 1000);   // v1.16.0 ซ่อน NPC ระหว่างงาน
Events.onClient("pkprops:zoneop", (player, raw) => { let d = raw; if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { return; } } hall.pinOp(player, String((d && d.op) || "")); });
Events.onClient("pkprops:tscan", (player, raw) => { let d = raw; if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { return; } } hall.tables.scanned(player, d); });
Events.onClient("pkprops:hblock", (player, raw) => {
  if (!can(player, "propsEvents") && !can(player, "propsLevel")) return;
  let d = raw; if (typeof raw === "string") { try { d = JSON.parse(raw); } catch { return; } }
  hall.tables.probe.answer(player, d);
});
// ใช้ผงฟลูระหว่างซ่อน NPC: ซ่อนไว้ก่อน 1 นาที เผื่อปลายทางคือห้องโถง (เตาของ sixski-warp บอกแค่ว่าเกมรับแล้ว ไม่บอกปลายทาง)
Events.on("playerFastTravelRequest", (player) => { if (player) hall.coming(player); });
Events.on("playerFastTravelCompleted", (player, id, status) => { if (player && status === 0) hall.coming(player); });
Events.on("chatCommand", (player, message, command) => {
  const c = String(command || "").replace(/^\//, "").toLowerCase(), free = c === "findblock"; if (!free && c !== "hallblock") return;   // v1.21.0 /findblock ใช้ได้ทุกที่
  const e = need(player, free ? "propsLevel" : "propsEvents"); if (e) { try { player.sendChat(e.error); } catch { /* ออกไปแล้ว */ } return; }
  const t = free && settings.levelEdit === false ? "ระบบแก้ของในเกมปิดอยู่ เปิดในหน้าตั้งค่าของพร็อพก่อน" : hall.findBlock(player, free); if (t) { try { player.sendChat(t); } catch { /* ออกไปแล้ว */ } }
});
Events.on("playerDisconnect", (player) => { if (player) { hall.leave(player.id); lastPage.delete(player.id); } });
Events.on("chatCommand", (player, message, command) => {
  if (String(command || "").replace(/^\//, "").toLowerCase() !== "hallcheck") return;
  for (const t of [`ห้องโถงใหญ่ v${VERSION}`, ...hall.check(player)]) { try { player.sendChat(t); } catch { /* ออกไปแล้ว */ } }
});

// ---------------------------------------------------------------------
// API ให้ resource อื่นใช้ (เช่น ระบบฟาร์มในอนาคต): Exports.get("Portkey_Props", "api")
// ---------------------------------------------------------------------
const api = {
  version: VERSION,
  /** รายการพร็อพทั้งหมด (สำเนา) */
  list() { return propsData.list.map((p) => ({ ...p })); },
  get(id) { const p = propById(id); return p ? { ...p } : null; },
  /** เสกพร็อพถาวร: { model, x, y, z, pitch?, yaw?, roll?, scale?, areaId?, name?, tag? } คืน id หรือ null */
  spawn(o) {
    if (!o || !isGamePath(o.model)) return null;
    const p = { id: newId(), name: String(o.name || shortName(o.model)).slice(0, 40), model: o.model, ...cleanPose(o), areaId: o.areaId || "Overland", tag: o.tag ? String(o.tag).slice(0, 40) : "", by: String(o.by || "api"), byAcc: "", at: Date.now() };
    propsData.list.push(p); save("props"); showProp(p);
    if (o.seats !== false && settings.autoSeats !== false) autoSeats(p, false);
    return p.id;
  },
  /** ย้าย/หมุนพร็อพ: pose = { x?, y?, z?, pitch?, yaw?, roll?, scale? } */
  move(id, pose) { const p = propById(id); if (!p) return false; Object.assign(p, cleanPose(pose || {}, p)); save("props"); showProp(p); return true; },
  remove(id) { const p = propById(id); if (!p) return false; hideProp(p); propsData.list = propsData.list.filter((x) => x !== p); save("props"); return true; },
  /** พร็อพที่มี tag นี้ (resource อื่นใช้แยกของตัวเอง) */
  byTag(tag) { return propsData.list.filter((p) => p.tag === tag).map((p) => ({ ...p })); },
  /** v1.6.4 ระยะมองเห็นป้าย (ม.): { rite, say, npc (null = ค่าของระบบนั้นเอง), pet, shop, fade (%) } */
  labelRanges() { return labelLook(); },
  /** v1.12.0 ผู้เล่นอยู่ในขอบเขตห้องโถงใหญ่ที่แอดมินปักไว้ไหม (ยังไม่ได้ปัก = false) */
  inHall(player) { return hall.inHall(player); },
};
Exports.register("api", api);

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, stopped = false;
function startUp() {
  if (started || stopped) return;
  started = true;
  if (!registerWithHost()) { let n = 0; const t = setInterval(() => { if (registerWithHost() || ++n > 30) clearInterval(t); }, 2000); }
  propsData.list.forEach(showProp);
  applyLevelEdits();
  hall.start();
  console.log(`[${RES}] v${VERSION} ready: ${propsData.list.length} props (data: ${DATA_DIR})`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) { stopped = false; startUp(); }
  if (started && name === HOST) { hostApi = null; setTimeout(registerWithHost, 500); }
});
setTimeout(startUp, 2000);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  for (const [pid] of [...scenes]) { const pl = onlineById(pid); if (pl) { sceneStop(pl, true); send(pl, "pkprops:scene", { on: false }); release(pl, false); } else scenes.delete(pid); }
  for (const [pid, ed] of [...edits]) { const pl = onlineById(pid); if (pl) { endEdit(pl, "gone"); release(pl, false); } else { if (ed.kind === "new") dropObject(ed.key); edits.delete(pid); } }
  for (const [pid] of [...riting]) { const pl = onlineById(pid); if (pl) riteEnd(pl, "fail"); else riting.delete(pid); }
  for (const [pid] of [...seatHolding]) { const pl = onlineById(pid); if (pl) seatUnhold(pl); else seatHolding.delete(pid); }   // v1.6.9 ไม่ให้มีดค้าง
  hall.stop(); foodSync(true);
  flushAll();
  try { host() && host().unregisterPage(HALL_ID); host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  started = false; stopped = true;
});
