// =====================================================================
// sixski-warp (ฝั่งเซิร์ฟเวอร์)  v1.7.0 — วาร์ป 2 แบบ (ในเมนูแอดมินชื่อ "สถานีวาร์ป")
// 🔥 เตาผงฟลู (สถานีที่ floo: true): ผู้เล่นกด Alt ที่เตา เลือกไปเตาอื่นที่เคยเดินไปถึง · "เฉพาะบ้าน" = บ้านอื่นไม่เห็นและไม่ค้นพบ
//    เตาของเกม 84 จุดอยู่ใน server/flames.json ใส่ให้ครั้งแรกครั้งเดียว (ft = รหัสเตาในเกม ใช้ fastTravel ไปโผล่หน้าเตา)
// 🛡️ แอดมิน: เสา (สถานีที่ไม่ใช่เตา) กด F ไปได้ทุกที่ ไม่ใช้ผงฟลู · สถานที่ที่ปักไว้ (places) ผู้เล่นไม่เห็น
// แผนที่ของเกม: ผู้เล่นกดวาร์ปไม่ได้ (settings.mapTravel) แอดมินกดได้
// ค้นพบ: เดินไปถึงในรัศมีที่ตั้ง = ปลดล็อก · สวิตช์ปลดล็อกทุกที่ (โหมดทดสอบ) ปิดแล้วความคืบหน้าไม่หาย
// ผงฟลู: ใช้ไอเทมในกระเป๋า (Portkey_Bag) ครั้งละ 1 อันเท่ากันทุกที่ · หักก่อนเดินทาง ไม่สำเร็จ = คืนให้
// จุดบนแผนที่ (server/areas.js): ชื่อสถานที่ตอนเดินเข้า หมุดบนแผนที่ และที่ใหม่ที่รอแอดมินอนุมัติ
// ข้อมูล: data\sixski-warp\ (stations.json, places.json, found.json, settings.json, areas.json)
// ทุกคำสั่งของเกมอยู่ใน try: ถ้า ArcaneMP เวอร์ชันนี้ไม่มีคำสั่งไหน จะเขียน log แทนการพัง
// =====================================================================
const fs = require("fs");
const path = require("path");
const { makeAreas } = require("./areas.js");

const RES = "sixski-warp";
const VERSION = "1.7.0";

// ---------------------------------------------------------------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+ หน้า "ป้าย F"): ปุ่ม ชื่อป้าย ความสูง ระยะ มาจากตัวกลาง
// ครั้งแรกที่ลงทะเบียน ตัวกลางจำค่าเดิมของระบบนี้ไว้ · ไม่มี sixski-hud = ใช้ค่าเดิมและป้ายเดิม
// ความสูง 0 = ระดับเดียวกับป้ายชื่อเสา
// ---------------------------------------------------------------------
const FP_DEF = {
  "sixski-warp.post": () => ({ name: "เสาวาร์ปของแอดมิน", key: "f", text: "{ชื่อ}", zCm: 0, rangeM: num(settings.useRangeM, 1, 20, 2.5) }),
};
const fpLive = {};   // id -> ค่าจากตัวกลาง
const fpOf = (id) => fpLive[id] || FP_DEF[id]();
function fpChanged() { pushStations(); }
const useM = (s) => (isFloo(s) ? num(settings.useRangeM, 1, 20, 2.5) : fpOf("sixski-warp.post").rangeM);   // เตา = ปุ่ม Alt · เสา = ป้าย F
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
const HOST = "sixski-admin";
const BAG = "Portkey_Bag";
const DORM = "Portkey_Dormitory";
// ไอเทมผงฟลู: สร้างให้ครั้งแรกเท่านั้น แอดมินแก้ชื่อ รูป น้ำหนักในเมนูกระเป๋าได้ ไม่ถูกเขียนทับ
const POWDER = "floo_powder";
const POWDER_DEF = { label: "ผงฟลู", icon: "🟢", image: `fw://resources/${RES}/ui/img/powder.png`, desc: "ใช้เดินทางที่เตาผงฟลู ครั้งละ 1 อัน", category: "other", weight: 1, maxStack: 10 };
const PAGE_ID = "warp";
const POOF = "/Game/VFX/Particles/Magic/Apparition/P_Apparition_In.P_Apparition_In";
const GROUND_CM = 95; // ตำแหน่งผู้เล่นอยู่สูงจากพื้นประมาณนี้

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
const FILES = { stations: path.join(DATA_DIR, "stations.json"), places: path.join(DATA_DIR, "places.json"), found: path.join(DATA_DIR, "found.json"), settings: path.join(DATA_DIR, "settings.json"), areas: path.join(DATA_DIR, "areas.json") };
const DEFAULT_CATS = ["🏰 ปราสาท", "🏘️ หมู่บ้าน", "🌲 ธรรมชาติ", "⚔️ ดันเจียน", "✨ อื่น ๆ"];
const DEFAULT_SETTINGS = {
  discoverM: 5,        // เดินเข้าใกล้สถานที่ในรัศมีนี้ = ค้นพบ
  hideLocked: false,   // false = ที่ยังไม่ค้นพบขึ้นเป็น ??? · true = ซ่อน
  mapTravel: false,    // ผู้เล่นวาร์ปจากแผนที่ของเกมได้ไหม (แอดมินได้เสมอ)
  testAll: false,      // 🧪 ปลดล็อกทุกที่ (โหมดทดสอบ)
  useRangeM: 2.5,      // ระยะกด F / Alt ที่สถานี
  hereM: 20,           // อยู่ใกล้สถานที่เท่านี้ = "คุณอยู่ที่นี่" (วาร์ปไม่ได้)
  cooldownSec: 5,      // วาร์ปซ้ำได้หลังกี่วินาที
  fx: true,            // ควันวิเศษตอนหาย / โผล่ (คนรอบข้างเห็น)
  notifyFound: true,   // แจ้งเตือนตอนค้นพบสถานที่ใหม่
  labelM: 30,          // ระยะมองเห็นป้าย (ใช้เมื่อไม่มี Portkey_Props v1.6.6+)
  streamRangeM: 300,   // ระยะโหลดพร็อพของสถานี
};
const savedSettings = readJson(FILES.settings, {});
const settings = { ...DEFAULT_SETTINGS, ...savedSettings };
// v1.1.0 ลดรัศมีค้นพบเป็น 5 ม. ครั้งเดียว (ไฟล์เดิมจำ 15 ไว้) · หลังจากนี้ใช้ค่าที่แอดมินตั้ง
if (!(Number(savedSettings.rev) >= 2)) { settings.discoverM = DEFAULT_SETTINGS.discoverM; settings.rev = 2; }
const st = readJson(FILES.stations, {}); if (!Array.isArray(st.list)) st.list = [];
const pl = readJson(FILES.places, {}); if (!Array.isArray(pl.list)) pl.list = []; if (!Array.isArray(pl.cats) || !pl.cats.length) pl.cats = DEFAULT_CATS.slice();
const fd = readJson(FILES.found, {}); if (!fd.byAcc || typeof fd.byAcc !== "object") fd.byAcc = {}; if (!fd.uiPos || typeof fd.uiPos !== "object") fd.uiPos = {};
const FLAMES = (() => { const l = readJson(path.join(findResDir(), "server", "flames.json"), []); return Array.isArray(l) ? l : []; })();
const FLOO_CATS = ["หอพัก", "ห้องเรียน", "ในปราสาท", "หอคอย", "ลานและทางออก", "ฮอกส์มี้ด", "นอกปราสาท", "เตาอื่น"];
const ad = (() => { const v = readJson(FILES.areas, {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; })();
const timers = {};
const dataOf = (n) => (n === "stations" ? st : n === "places" ? pl : n === "found" ? fd : n === "areas" ? ad : settings);
function save(name) {
  if (timers[name]) return;
  timers[name] = setTimeout(() => { timers[name] = null; try { writeJson(FILES[name], dataOf(name)); } catch (e) { console.error(`[${RES}] save ${name}: ${e.message}`); } }, 1000);
}
const flameStation = (f) => ({ id: `g-${f.id}`, ft: f.id, name: f.name, en: f.en, cat: f.cat, house: f.house || "", floo: true, look: "label", npc: "T3TownspersonMale3", scale: 1, labelCm: 130, on: true, x: f.x, y: f.y, gz: f.z, yaw: 0, areaId: "Overland" });
// v1.4.0 ย้ายข้อมูลเดิมครั้งเดียว: ใส่เตาของเกม · สถานีเดิมที่อยู่ใกล้เตาของเกม 10 ม. รวมเป็นเตานั้น (ใช้ตำแหน่งและชื่อเดิม) · การค้นพบตามสถานที่เดิม → เตาที่อยู่ใกล้ 10 ม.
let migrated = null;
function migrateNet() {
  if (Number(settings.net) >= 1) return;
  if (!FLAMES.length) { console.error(`[${RES}] server/flames.json missing: fireplaces not added`); return; }
  const stamp = path.join(DATA_DIR, "backup-1.3.0");
  try { fs.mkdirSync(stamp, { recursive: true }); for (const n of Object.keys(FILES)) if (fs.existsSync(FILES[n]) && !fs.existsSync(path.join(stamp, `${n}.json`))) fs.copyFileSync(FILES[n], path.join(stamp, `${n}.json`)); }
  catch (e) { console.error(`[${RES}] backup failed, not migrating: ${e.message}`); return; }
  const NEAR = 1000, UP = 400, near = (a, az, b, bz) => ((a.areaId || "Overland") === (b.areaId || "Overland") && Math.abs(az - bz) <= UP ? Math.hypot(a.x - b.x, a.y - b.y) : Infinity);
  const pairs = [];
  for (const s of st.list) for (const f of FLAMES) { const d = near(s, s.gz, f, f.z); if (d <= NEAR) pairs.push([d, s, f]); }
  pairs.sort((a, b) => a[0] - b[0]);
  const used = new Set(), old = st.list.length; let merged = 0;
  for (const [, s, f] of pairs) {
    if (s.ft || used.has(f.id)) continue;
    used.add(f.id); merged++;
    Object.assign(s, { ft: f.id, moved: true, en: f.en, cat: f.cat, house: f.house || "", floo: true });
  }
  for (const f of FLAMES) if (!used.has(f.id)) st.list.push(flameStation(f));
  for (const s of st.list) if (s.floo === true) {
    const by = pl.list.filter((x) => near(s, s.gz + 95, x, x.z) <= NEAR);
    if (!s.house) { const h = by.find((x) => x.house); s.house = h ? h.house : ""; }
    if (!s.cat) s.cat = s.house ? "หอพัก" : "เตาอื่น";
    if (by.some((x) => x.start)) s.start = true;
    s._by = by.map((x) => x.id);
  }
  for (const r of Object.values(fd.byAcc)) {
    const ids = new Set(Array.isArray(r.ids) ? r.ids : []);
    r.ids = st.list.filter((s) => s.floo === true && (s._by || []).some((id) => ids.has(id))).map((s) => s.id);
  }
  for (const s of st.list) delete s._by;
  settings.testAll = false; settings.net = 1; migrated = { old, merged, total: st.list.filter((s) => s.floo === true).length };
}
migrateNet();
function saveAllNow() { for (const n of Object.keys(FILES)) { if (timers[n]) { clearTimeout(timers[n]); timers[n] = null; } try { writeJson(FILES[n], dataOf(n)); } catch { /* ไม่เป็นไร */ } } }

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
let hostApi = null, bagApi = null;
function host() { if (!hostApi) { try { hostApi = Exports.get(HOST, "api"); } catch { hostApi = null; } } return hostApi && typeof hostApi.registerPage === "function" ? hostApi : null; }
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = host(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = host(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
function bag() {
  if (bagApi) return bagApi;
  let b = null; try { b = Exports.get(BAG, "api"); } catch { b = null; }
  if (!b || !["ensureItem", "count", "take", "give"].every((k) => typeof b[k] === "function")) return null;
  try { if (!b.ensureItem(POWDER, { ...POWDER_DEF })) console.warn(`[${RES}] create item ${POWDER} failed`); } catch (e) { console.warn(`[${RES}] create item ${POWDER}: ${e.message}`); }
  return (bagApi = b);
}
function dorm() { try { const d = Exports.get(DORM, "api"); return d && typeof d.houseOf === "function" ? d : null; } catch { return null; } }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch { /* ออกไปแล้ว */ } }
const notify = (p, msg, ok = true) => send(p, "pkwarp:notify", { msg, ok });
const sayTo = (p, t) => { try { p.sendChat(`[Floo] ${t}`); } catch { /* ออกไปแล้ว */ } };
const refreshAdmin = () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const accOf = (p) => String((p && (p.accountId || p.nickname)) || "");
const nameOf = (p) => charOf(p, String((p && p.nickname) || "ผู้เล่น")); // ชื่อที่กรอกตอนสร้างตัวละคร
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d));
const clip = (v, n) => String(v == null ? "" : v).replace(/[<>]/g, "").trim().slice(0, n);
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const parseD = (d) => (typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {});
const dbg = (...a) => { try { console.log(`[${RES}]`, ...a); } catch { /* ไม่เป็นไร */ } };
const EMO = /[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu;
const plain = (t) => String(t || "").replace(EMO, "").trim(); // ชื่อที่ผู้เล่นเห็นไม่มีอีโมจิ
const tryCall = (label, fn) => { try { return fn(); } catch (e) { dbg(`${label}: ${e && e.message ? e.message : e}`); return undefined; } };
function posOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; const at = l && (l.position && Number.isFinite(Number(l.position.x)) ? { ...l.position, yaw: l.yaw, areaId: l.areaId, regionId: l.regionId } : l); if (at && Number.isFinite(Number(at.x))) return { x: +at.x, y: +at.y, z: +at.z, yaw: +at.yaw || 0, areaId: String(at.areaId || "Overland"), region: String(at.regionId || "") }; } catch { /* ไม่มี */ }
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z, yaw: 0, areaId: "Overland" }; } catch { /* ไม่มี */ }
  return null;
}
const sameArea = (a, b) => !a || !b || !a.areaId || !b.areaId || a.areaId === b.areaId;
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const placeById = (id) => pl.list.find((x) => x.id === id) || null;
const stationById = (id) => st.list.find((x) => x.id === id) || null;
const isFloo = (s) => !!s && s.floo === true;
const fires = () => st.list.filter((s) => isFloo(s) && s.on !== false); // เตาที่เปิดอยู่ = ปลายทางของผู้เล่น
const fireById = (id) => { const s = stationById(id); return isFloo(s) ? s : null; };
const spotOf = (x) => (x && x.gz !== undefined ? { x: x.x, y: x.y, z: x.gz + GROUND_CM, areaId: x.areaId } : x); // จุดของเตาหรือสถานที่
/** แอดมินที่จัดการวาร์ปได้: เห็นทุกเตา ใช้เสา และวาร์ปจากแผนที่ของเกม */
const isStaff = (p) => can(p, "warpManage");

// ---------------------------------------------------------------------
// 🔥 สถานี: หน้าตา
// ---------------------------------------------------------------------
const NPC_CANDIDATES = [
  ["AlbieWeekes", "Albie Weekes"], ["GerboldOllivander", "Gerbold Ollivander"], ["PercivalPippin", "Percival Pippin"],
  ...Array.from({ length: 14 }, (_, i) => [`T3TownspersonMale${i + 1}`, `ชาวบ้านชาย ${i + 1}`]),
  ...Array.from({ length: 13 }, (_, i) => [`T3TownspersonFemale${i + 1}`, `ชาวบ้านหญิง ${i + 1}`]),
];
const npcLooks = () => NPC_CANDIDATES.filter(([id]) => { try { return typeof Character === "undefined" || typeof Character.isAllowed !== "function" || Character.isAllowed(id); } catch { return false; } });
const lookName = (id) => (NPC_CANDIDATES.find(([k]) => k === id) || [0, id])[1];
// โมเดลแนะนำ (จากคลังพร็อพ Portkey_Props) · ใส่ path เองได้ในหน้าแอดมิน
const PROP_PRESETS = [
  ["/Game/Environment/Hogwarts/Meshes/Props/SM_HW_Brazier_EagleBronze.SM_HW_Brazier_EagleBronze", "🔥 เตาไฟทองเหลือง (นกอินทรี)", 120],
  ["/Game/Environment/Hogwarts/Meshes/Props/SM_HW_Brazier_Boar.SM_HW_Brazier_Boar", "🔥 เตาไฟหัวหมูป่า", 120],
  ["/Game/Environment/BanditCamps/CampA/Meshes/Props/SM_CampA_Brazier_A.SM_CampA_Brazier_A", "🔥 เตาไฟค่าย", 110],
  ["/Game/Environment/Hogwarts/Meshes/Props/SM_HW_Lamp_Floor_C.SM_HW_Lamp_Floor_C", "🏮 โคมไฟตั้งพื้น", 200],
  ["/Game/Environment/Hogwarts/Meshes/Props/SM_HW_Lamp_Floor_H.SM_HW_Lamp_Floor_H", "🏮 โคมไฟตั้งพื้น (สูง)", 230],
  ["/Game/Environment/Hogwarts/Meshes/Props/SM_HW_Cauldron_A.SM_HW_Cauldron_A", "⚗️ หม้อปรุงยา", 90],
];
const isGamePath = (s) => /^\/Game\/[A-Za-z0-9_/.\-]+$/.test(String(s || ""));
const LOOKS = ["npc", "prop", "label"];
const LOOK_LABEL_CM = { npc: 215, prop: 160, label: 130 }; // ความสูงป้ายจากพื้น (เริ่มต้น)
const stKey = (s) => `${RES}-st-${s.id}`;
let warnedChar = false, warnedWO = false;
function despawnStation(s) {
  tryCall("char destroy", () => { if (typeof Character !== "undefined") Character.destroy(stKey(s)); });
  tryCall("obj destroy", () => { if (typeof WorldObject !== "undefined") WorldObject.destroy(stKey(s)); });
}
function spawnStation(s) {
  despawnStation(s);
  if (s.on === false) return;
  if (s.look === "npc") {
    if (typeof Character === "undefined" || typeof Character.create !== "function") { if (!warnedChar) { warnedChar = true; console.warn(`[${RES}] Character API not found: NPC stations show label only`); } return; }
    for (const m of [s.npc, "T3TownspersonMale3"].filter(Boolean)) {
      try {
        if (typeof Character.isAllowed === "function" && !Character.isAllowed(m)) continue;
        const c = Character.create(stKey(s), m, { x: s.x, y: s.y, z: s.gz + GROUND_CM, yaw: s.yaw || 0 });
        tryCall("npc world", () => { if (s.areaId && s.areaId !== "Overland") c.setVirtualWorld(0, s.areaId); });
        return;
      } catch (e) { console.warn(`[${RES}] NPC "${m}": ${e.message}`); }
    }
  } else if (s.look === "prop") {
    if (typeof WorldObject === "undefined" || typeof WorldObject.create !== "function") { if (!warnedWO) { warnedWO = true; console.warn(`[${RES}] WorldObject API not found: prop stations show label only`); } return; }
    if (!isGamePath(s.prop)) return;
    try {
      const o = WorldObject.create(stKey(s), s.prop, { x: s.x, y: s.y, z: s.gz, yaw: s.yaw || 0, scale: s.scale || 1, collision: true, streamRange: num(settings.streamRangeM, 10, 2000, 300) * 100 });
      tryCall("obj world", () => { if (o && s.areaId && s.areaId !== "Overland") o.setVirtualWorld(0, s.areaId); });
    } catch (e) { console.warn(`[${RES}] prop ${s.prop}: ${e.message}`); }
  }
}

// ---------------------------------------------------------------------
// 🔓 การค้นพบ
// ---------------------------------------------------------------------
function recOf(p) {
  const a = accOf(p); if (!a) return null;
  let r = fd.byAcc[a];
  if (!r) { r = fd.byAcc[a] = { name: nameOf(p), ids: [] }; save("found"); }
  if (r.name !== nameOf(p)) { r.name = nameOf(p); save("found"); }
  if (!Array.isArray(r.ids)) r.ids = [];
  return r;
}
// เฉพาะบ้าน: "" = ทุกบ้าน · แอดมินที่จัดการวาร์ปได้เห็นทุกบ้าน
const HOUSES = { Gryffindor: "กริฟฟินดอร์", Slytherin: "สลิธีริน", Ravenclaw: "เรเวนคลอ", Hufflepuff: "ฮัฟเฟิลพัฟ" };
const houseOf = (p) => { const d = dorm(); try { return d ? String(d.houseOf(p) || "") : ""; } catch { return ""; } };
const visible = (p, place) => !place.house || houseOf(p) === place.house || isStaff(p);
const hasFound = (p, place) => { const r = recOf(p); return !!(r && r.ids.includes(place.id)); };
const unlocked = (p, place) => visible(p, place) && !!(settings.testAll || place.start || isStaff(p) || hasFound(p, place));
function discover(p, place) {
  const r = recOf(p); if (!r || r.ids.includes(place.id)) return false;
  r.ids.push(place.id); save("found");
  if (!place.start && !settings.testAll && !isStaff(p) && settings.notifyFound !== false) send(p, "pkwarp:found", { name: plain(place.name) });
  return true;
}
// ทุก 1 วิ: เช็กว่าใครเดินถึงเตาใหม่
function discoverTick() {
  const R = num(settings.discoverM, 1, 500, 5) * 100, up = Math.max(300, Math.min(1500, R)); // ชั้นบนชั้นล่างของตึกไม่นับ
  const on = fires();
  if (!on.length) return;
  for (const p of all()) {
    const at = posOf(p); if (!at) continue;
    let any = false;
    for (const place of on) if (sameArea(at, place) && dist2(at, place) <= R && Math.abs(at.z - spotOf(place).z) <= up && visible(p, place) && discover(p, place)) any = true;
    if (any && openFor.has(p.id)) pushList(p);
  }
}

// ---------------------------------------------------------------------
// 📍 จุดบนแผนที่ (ผูกกับตัวละคร)
// ---------------------------------------------------------------------
const charKey = (p) => { try { const c = Imports.get("hmp-core").characters.active(p); return c && c.id ? `c${c.id}` : ""; } catch { return ""; } };
let badgeN = -1;
/** จุดแดงหลังชื่อเมนู = จำนวนที่รออนุมัติ */
function pushBadge() { const n = areas.waiting(); if (n === badgeN) return; badgeN = n; try { const h = host(); if (h && typeof h.badgeChanged === "function") h.badgeChanged(PAGE_ID); } catch { /* ไม่เป็นไร */ } }
const areas = makeAreas({ data: ad, FLAMES, all, posOf, send, keyOf: charKey, nameOf, save: () => save("areas"), clip, num, newId, onWait: () => { pushBadge(); refreshSoon(); } });
Events.onClient("pkwarp:region", (p, data) => areas.region(p, parseD(data).r));
Events.on("playerLocationChanged", (p, cur) => { if (cur && cur.regionId) areas.region(p, cur.regionId); });

// ---------------------------------------------------------------------
// ผู้เล่น: ป้ายสถานี + หน้าต่างรายชื่อสถานที่
// ---------------------------------------------------------------------
function propsLook() { try { const api = Exports.get("Portkey_Props", "api"); const l = api && typeof api.labelRanges === "function" ? api.labelRanges() : null; return l && typeof l === "object" ? l : null; } catch { return null; } }
function lookNow() {
  const L = propsLook();
  return {
    rangeM: L && Number.isFinite(Number(L.warp)) ? Number(L.warp) : num(settings.labelM, 1, 200, 30),
    fade: L && Number.isFinite(Number(L.fade)) ? Number(L.fade) : 50,
    fromProps: !!(L && L.warp !== undefined),
  };
}
function stationsData(staff) {
  return {
    list: st.list.filter((s) => s.on !== false && (staff || isFloo(s))).map((s) => ({ id: s.id, name: plain(s.name), x: s.x, y: s.y, z: s.gz, lz: s.gz + (s.labelCm || LOOK_LABEL_CM[s.look] || 150), areaId: s.areaId, alt: isFloo(s), r: useM(s) * 100 })),
    range: num(settings.useRangeM, 1, 20, 2.5), look: lookNow(),
  };
}
const staffSeen = new Map(); // player.id -> ส่งเสาแอดมินให้แล้วไหม + วาร์ปจากแผนที่ได้ไหม
function mapGate(p, staff) { const on = staff || !!settings.mapTravel; tryCall("map travel", () => { if (typeof p.setFastTravelEnabled === "function") p.setFastTravelEnabled(on); }); return on; }
function pushStations(p) {
  const both = [stationsData(false), stationsData(true)];
  for (const x of p ? [p] : all()) { const staff = isStaff(x); staffSeen.set(x.id, `${staff}:${mapGate(x, staff)}`); send(x, "pkwarp:stations", both[staff ? 1 : 0]); }
}
/** ยศเปลี่ยนระหว่างเล่น หรือเมนูแอดมินเพิ่งพร้อม */
function staffTick() { for (const p of all()) { const staff = isStaff(p); if (staffSeen.has(p.id) && staffSeen.get(p.id) !== `${staff}:${staff || !!settings.mapTravel}`) pushStations(p); } }
let lookSig = "";
setInterval(() => { staffTick(); const s = JSON.stringify(lookNow()); if (s !== lookSig) { lookSig = s; pushStations(); } }, 5000);

const openFor = new Map();   // player.id -> station id ที่เปิดหน้าต่างอยู่
const lastWarp = new Map();  // player.id -> เวลาวาร์ปล่าสุด
function nearStation(p, s, extraM) {
  const at = posOf(p); if (!at || !s) return false;
  return sameArea(at, s) && dist2(at, s) <= (useM(s) + (extraM || 0)) * 100 && Math.abs(at.z - (s.gz + GROUND_CM)) < 400;
}
const catIndex = (c) => { const i = FLOO_CATS.concat(pl.cats).indexOf(c); return i < 0 ? 999 : i; };
/** ปลายทางจากสถานีนี้: เตา = เตาอื่น · เสาแอดมิน = เตาทุกจุด + สถานที่ที่ปักไว้ */
const destsOf = (p, s) => (isFloo(s) ? fires() : isStaff(p) ? fires().concat(pl.list.filter((x) => x.on !== false)) : []);
const destById = (p, s, id) => destsOf(p, s).find((x) => x.id === id) || null;
function isHere(at, s, x) {
  if (s && s.id === x.id) return true;
  const to = spotOf(x), r = isFloo(x) ? 500 : num(settings.hereM, 0, 500, 20) * 100; // เตาในปราสาทอยู่ใกล้กันและซ้อนชั้นกัน
  return !!(at && sameArea(at, to) && dist2(at, to) <= r && Math.abs(at.z - to.z) < 400);
}
function listFor(p, s) {
  const at = posOf(p), B = bag(), shown = destsOf(p, s).filter((x) => visible(p, x)), rows = [];
  for (const x of shown) {
    const ok = unlocked(p, x);
    if (!ok && settings.hideLocked) continue;
    rows.push([x, ok ? { id: x.id, name: plain(x.name), en: x.en || "", cat: x.cat || "", state: isHere(at, s, x) ? "here" : "ok" } : { id: x.id, name: "???", cat: x.cat || "", state: "lock" }]);
  }
  // ที่ยังไม่ค้นพบอยู่ท้ายรายชื่อ
  rows.sort(([a, x], [b, y]) => (x.state === "lock") - (y.state === "lock") || catIndex(a.cat) - catIndex(b.cat) || (a.order || 0) - (b.order || 0) || (a.ft && b.ft ? FLAMES.findIndex((f) => f.id === a.ft) - FLAMES.findIndex((f) => f.id === b.ft) : String(a.name).localeCompare(String(b.name), "th")));
  const out = rows.map((r) => r[1]), total = shown.length;
  const it = B && typeof B.item === "function" ? tryCall("item", () => B.item(POWDER)) : null;
  return {
    station: { id: s.id, name: plain(s.name) }, free: !isFloo(s), places: out.map((x) => ({ ...x, cat: plain(x.cat) })), cats: [...new Set(FLOO_CATS.concat(pl.cats).filter((c) => out.some((x) => x.cat === c)).map(plain))],
    powder: B ? tryCall("count", () => B.count(p, POWDER)) || 0 : 0, item: { label: (it && it.label) || POWDER_DEF.label, image: (it && it.image) || "" }, bag: !!B,
    found: shown.filter((x) => unlocked(p, x)).length, total, testAll: !!settings.testAll, pos: fd.uiPos[accOf(p)] || null,
  };
}
function pushList(p) { const s = stationById(openFor.get(p.id)); if (!s) { openFor.delete(p.id); return; } send(p, "pkwarp:list", listFor(p, s)); }

function poof(at) {
  if (settings.fx === false || !at) return;
  try {
    if (typeof Fx === "undefined" || !Fx || typeof Fx.create !== "function") return;
    const key = `${RES}-fx-${newId()}`;
    Fx.create(key, POOF, { x: at.x, y: at.y, z: at.z });
    setTimeout(() => { try { Fx.destroy(key); } catch { /* ไม่เป็นไร */ } }, 3000);
  } catch (e) { dbg("fx:", e.message); }
}
// คืน false = ย้ายไม่ได้ · ตัวเลข = รอผลจาก playerTeleportCompleted · true = เกมรุ่นที่ไม่บอกผล
function teleport(p, to) {
  try { const id = p.teleport(to.x, to.y, to.z, { snapToGround: true }); return typeof id === "number" ? (id > 0 ? id : false) : id !== false; }
  catch (e) { dbg("teleport:", e.message); try { p.position = { x: to.x, y: to.y, z: to.z }; return true; } catch { return false; } }
}
const pending = new Map(); // `player.id:t|f:requestId` -> { x: ที่ที่กำลังไป, paid: ใช้ผงฟลูไหม }
const arrived = (p, x) => notify(p, `ถึง${plain(x.name)}แล้ว`, true);
function failMsg(p, x, paid) {
  if (!paid) return "เกมพาไปไม่ได้ ลองใหม่อีกครั้ง";
  const B = bag(); let ok = false;
  try { const r = B && B.give(p, POWDER, 1); ok = !!(r && r.ok); } catch (e) { dbg("refund:", e.message); }
  if (!ok) log("warp", p, null, { refundFailed: x.name });
  return ok ? "เกมพาไปไม่ได้ (ผงฟลูยังอยู่ครบ)" : "เกมพาไปไม่ได้ และคืนผงฟลูไม่ได้ แจ้งทีมงานได้เลย";
}
// v1.5.1 เตาที่อยู่ไม่เกิน 10 ม. จากเตาของเกม (รวมเตาเดิมที่รวมเข้าด้วยกัน) = ให้เกมพาไปเองพร้อมคัตซีน
const GAME_NEAR = 1000;
function byGame(x) {
  if (!x.ft) return false;
  if (!x.moved) return true;
  const f = FLAMES.find((v) => v.id === x.ft);
  return !!f && sameArea(f, x) && dist2(f, x) <= GAME_NEAR && Math.abs(f.z - Number(x.gz)) <= GAME_NEAR;
}
/** จุดยืนหน้าสถานี: มี NPC / พร็อพวางอยู่ = ห่างออกมาข้างหน้า (cm ติดลบ = ข้างหลัง) · ไม่มีของวาง = ตรงจุดที่ปัก */
function standAt(x, cm) {
  const o = spotOf(x); if (x.gz === undefined || !x.look || x.look === "label") return o;
  const r = (Number(x.yaw || 0) * Math.PI) / 180; return { ...o, x: o.x + Math.cos(r) * cm, y: o.y + Math.sin(r) * cm };
}
/** วิธีพาไปเรียงตามลำดับ: อันแรกไม่ได้ลองอันถัดไป · "game" = เกมพาไป · พิกัด = ย้ายไปตรงนั้น */
function waysTo(x) {
  const can = !!x.ft, first = standAt(x, 200);
  if (byGame(x)) return ["game", first];
  if (can) return [first, "game"];
  const o = standAt(x, -200); return [first, o.x === first.x && o.y === first.y ? { ...o, z: o.z + 100 } : o];
}
const FAILS = { game: ["", "newer trip", "game not ready", "unknown place", "no answer"], move: ["", "newer trip", "game not ready", "world changed", "game refused", "timed out"] };
const lastTrip = new Map(); // player.id -> { to, steps: ["game trip: OK"] } ไว้ให้ /checkfloo บอก
function step(p, kind, text) { const t = lastTrip.get(p.id); if (t) t.steps.push(`${kind === "f" ? "game trip" : "move"}: ${text}`); }
/** ลองวิธีที่เหลือทีละอัน · false = ไปไม่ได้สักวิธี */
function travel(p, x, paid, ways = waysTo(x)) {
  while (ways.length) {
    const [w, ...rest] = ways; ways = rest;
    if (w === "game") {
      const id = typeof p.fastTravel === "function" ? tryCall("fastTravel", () => p.fastTravel(x.ft)) : 0;
      if (typeof id === "number" && id > 0) { pending.set(`${p.id}:f:${id}`, { x, paid, ways: rest }); return true; }
      step(p, "f", "unknown place");
    } else {
      const id = teleport(p, w);
      if (id !== false) {
        if (typeof id === "number") pending.set(`${p.id}:t:${id}`, { x, paid, ways: rest }); else { step(p, "t", "OK"); arrived(p, x); }
        return true;
      }
      step(p, "t", "refused");
    }
  }
  return false;
}
function done(p, kind, requestId, status) {
  const k = `${p && p.id}:${kind}:${requestId}`, t = pending.get(k); if (!t) return;
  pending.delete(k);
  step(p, kind, status === 0 ? "OK" : `${FAILS[kind === "f" ? "game" : "move"][status] || "failed"} (${status})`);
  if (status === 0) return arrived(p, t.x);
  dbg(`${kind === "f" ? "fastTravel" : "teleport"} to "${t.x.name}" failed: status ${status}`);
  if (status !== 1 && travel(p, t.x, t.paid, t.ways)) return; // วิธีนี้ไม่ได้ = ลองวิธีถัดไป (1 = มีการเดินทางใหม่กว่ามาแทน)
  lastWarp.delete(p.id);
  notify(p, failMsg(p, t.x, t.paid), false);
}
Events.on("playerTeleportCompleted", (p, requestId, status) => done(p, "t", requestId, status));
Events.on("playerFastTravelCompleted", (p, requestId, status) => done(p, "f", requestId, status));
// เดินทาง: เช็กทุกอย่าง → หักผงฟลู 1 อัน (เตา) → ย้าย (ไม่สำเร็จ = คืนให้)
function doWarp(p, placeId) {
  const s = stationById(openFor.get(p.id));
  if (!s || s.on === false) return { ok: false, msg: "เตานี้ปิดอยู่" };
  const free = !isFloo(s);
  if (free && !isStaff(p)) return { ok: false, msg: "จุดนี้ใช้ได้เฉพาะแอดมิน" };
  if (!nearStation(p, s, 3)) return { ok: false, msg: free ? "อยู่ไกลจุดวาร์ปเกินไป" : "อยู่ไกลเตาผงฟลูเกินไป" };
  const x = destById(p, s, placeId); if (!x || !visible(p, x)) return { ok: false, msg: "ไม่พบสถานที่นี้แล้ว" };
  if (!unlocked(p, x)) return { ok: false, msg: "ยังไม่ค้นพบเตานี้ เดินไปให้ถึงก่อน" };
  const at = posOf(p);
  if (isHere(at, s, x)) return { ok: false, msg: "คุณอยู่ที่นี่แล้ว" };
  const cd = free ? 0 : num(settings.cooldownSec, 0, 3600, 5) * 1000, last = lastWarp.get(p.id) || 0;
  if (Date.now() - last < cd) return { ok: false, msg: `รออีก ${Math.ceil((cd - (Date.now() - last)) / 1000)} วินาทีก่อนเดินทางอีกครั้ง` };
  if (!free) {
    const B = bag(); if (!B) return { ok: false, msg: "ระบบกระเป๋ายังไม่พร้อม เดินทางไม่ได้" };
    let paid = false; try { paid = B.take(p, POWDER, 1) === true; } catch (e) { dbg("take:", e.message); }
    if (!paid) return { ok: false, msg: "ไม่มีผงฟลูในกระเป๋า" };
  }
  lastTrip.set(p.id, { to: x.en || x.name, steps: [] });
  if (!travel(p, x, !free)) return { ok: false, msg: failMsg(p, x, !free) };
  poof(at);
  lastWarp.set(p.id, Date.now());
  setTimeout(() => poof(standAt(x, 200)), 350);
  if (isFloo(x)) discover(p, x);
  log("warp", p, null, { to: x.name });
  return { ok: true };
}

Events.onClient("pkwarp:hello", (p) => { pushStations(p); recOf(p); areas.pushPins(p, true); });
Events.onClient("pkwarp:open", (p, data) => {
  const d = parseD(data), s = stationById(String(d.id || ""));
  if (!s || s.on === false) return notify(p, "เตานี้ปิดอยู่", false);
  if (!isFloo(s) && !isStaff(p)) return notify(p, "จุดนี้ใช้ได้เฉพาะแอดมิน", false);
  if (!nearStation(p, s, 2)) return notify(p, "อยู่ไกลเตาผงฟลูเกินไป", false);
  openFor.set(p.id, s.id);
  send(p, "pkwarp:list", listFor(p, s));
});
Events.onClient("pkwarp:close", (p) => { openFor.delete(p.id); });
Events.onClient("pkwarp:go", (p, data) => {
  const d = parseD(data);
  const r = doWarp(p, String(d.id || ""));
  if (r.ok) { openFor.delete(p.id); send(p, "pkwarp:done", {}); }
  else {
    notify(p, r.msg, false);
    const s = stationById(openFor.get(p.id));
    if (s && s.on !== false) pushList(p); else { openFor.delete(p.id); send(p, "pkwarp:done", {}); }
  }
});
Events.onClient("pkwarp:pos", (p, data) => {
  const d = parseD(data), a = accOf(p); if (!a) return;
  if (d.x == null) delete fd.uiPos[a];
  else fd.uiPos[a] = { x: Math.round(num(d.x, 0, 100, 50) * 10) / 10, y: Math.round(num(d.y, 0, 100, 50) * 10) / 10 };
  save("found");
});
Events.on("playerDisconnect", (p) => { openFor.delete(p.id); lastWarp.delete(p.id); lastTrip.delete(p.id); staffSeen.delete(p.id); areas.leave(p); for (const k of [...pending.keys()]) if (k.startsWith(`${p.id}:`)) pending.delete(k); });

// /checkfloo ในแชทเกม: เช็กว่าระบบพร้อมไหม
Events.on("chatCommand", (p, message, command) => {
  if (String(command || "").toLowerCase() !== "checkfloo") return;
  const B = bag(), h = houseOf(p), vis = fires().filter((x) => visible(p, x)), staff = isStaff(p);
  sayTo(p, `sixski-warp v${VERSION} - powder item: ${B && (typeof B.item !== "function" || B.item(POWDER)) ? "OK" : "FAIL"} - you have ${B ? B.count(p, POWDER) : 0}`);
  sayTo(p, `Your house: ${h || "none"}${staff ? " (staff: sees all)" : ""} - fireplaces you can see: ${vis.length} - walked to: ${vis.filter((x) => hasFound(p, x)).length}`);
  sayTo(p, `Discover range: ${settings.discoverM} m - test mode: ${settings.testAll ? "ON" : "OFF"} - house system: ${dorm() ? "OK" : "FAIL"} - game map travel for you: ${staff || settings.mapTravel ? "ON" : "OFF"}`);
  const live = st.list.filter((s) => s.on !== false && (staff || isFloo(s))), at = posOf(p);
  const nst = at ? live.filter((s) => sameArea(at, s)).map((s) => [s, dist2(at, s)]).sort((x, y) => x[1] - y[1])[0] : null;
  sayTo(p, `Fireplaces (Alt): ${live.filter(isFloo).length}${staff ? ` - admin posts (F): ${live.filter((s) => !isFloo(s)).length} - pinned places: ${pl.list.length}` : ""} - nearest: ${nst ? `${(nst[1] / 100).toFixed(1)} m (height ${((at.z - spotOf(nst[0]).z) / 100).toFixed(1)} m), key ${isFloo(nst[0]) ? "Alt" : "F"}` : "none"} - use range: ${settings.useRangeM} m`);
  const T = lastTrip.get(p.id);
  sayTo(p, `Last trip: ${T ? `${T.to} - ${T.steps.join(" > ") || "waiting for the game"}` : "none yet"}`);
  const A = areas.status(p);
  sayTo(p, `Places: ${A.ok} approved, ${A.wait} waiting - game area here: ${A.region || "none"} - you are in: ${A.here.join(", ") || "none"} - pins on your map: ${A.pins}`);
});

// ---------------------------------------------------------------------
// หน้าแอดมิน 🌀 วาร์ป
// ---------------------------------------------------------------------
const PERMS = [["warpManage", "จัดการสถานีวาร์ป + สถานที่ (วาง / แก้ / ลบ / ไปได้ทุกบ้าน)"], ["warpPlayers", "ปลดล็อก / รีเซ็ตการค้นพบของผู้เล่น"], ["warpSettings", "ตั้งค่าวาร์ป (โหมดทดสอบ / รัศมีค้นพบ / ฯลฯ)"]];
const anyPerm = (p) => PERMS.some(([k]) => can(p, k));
const err = (m) => ({ error: m });
const need = (p, k) => (can(p, k) ? null : err("คุณไม่มีสิทธิ์"));
function placeAt(actor, aheadCm) {
  const at = posOf(actor); if (!at) return null;
  const r = (at.yaw * Math.PI) / 180, a = aheadCm || 0;
  return { x: Math.round(at.x + Math.cos(r) * a), y: Math.round(at.y + Math.sin(r) * a), z: Math.round(at.z), yaw: Math.round(at.yaw), areaId: at.areaId };
}
function stationPose(actor, look) {
  // NPC / พร็อพ: วางข้างหน้า 1.5 ม. หันหน้าเข้าหาคนวาง · ป้ายอย่างเดียว: วางตรงที่ยืน
  const at = placeAt(actor, look === "label" ? 0 : 150); if (!at) return null;
  return { x: at.x, y: at.y, gz: at.z - GROUND_CM, yaw: look === "label" ? at.yaw : (at.yaw + 180) % 360, areaId: at.areaId };
}
function foundCount(id) { let n = 0; for (const r of Object.values(fd.byAcc)) if (Array.isArray(r.ids) && r.ids.includes(id)) n++; return n; }
function pageState(p, opts) {
  if (!anyPerm(p)) return null;
  const at = posOf(p);
  const dm = (o) => (at && o && sameArea(at, o) ? Math.round(dist2(at, o) / 10) / 10 : null);
  const q = String((opts && opts.q) || "").toLowerCase();
  const online = new Map(all().map((x) => [accOf(x), x]));
  const total = fires().length;
  const players = Object.entries(fd.byAcc).map(([acc, r]) => ({ acc, name: charOf(acc, r.name), sub: subOf(acc), n: (r.ids || []).filter((id) => { const s = fireById(id); return s && s.on !== false; }).length, on: online.has(acc) }))
    .filter((r) => !q || `${r.name} ${r.sub}`.toLowerCase().includes(q)).sort((a, b) => b.on - a.on || b.n - a.n).slice(0, 150);
  return {
    version: VERSION, bag: !!bag(), dorm: !!dorm(), houses: Object.entries(HOUSES),
    charApi: typeof Character !== "undefined", objApi: typeof WorldObject !== "undefined",
    perms: Object.fromEntries(PERMS.map(([k]) => [k, can(p, k)])),
    stations: st.list.map((s) => ({ ...s, d: dm(s), lookName: s.look === "npc" ? lookName(s.npc) : s.look === "prop" ? ((PROP_PRESETS.find(([k]) => k === s.prop) || [0, s.prop])[1]) : "", found: isFloo(s) ? foundCount(s.id) : 0 })).sort((a, b) => (a.d == null) - (b.d == null) || (a.d || 0) - (b.d || 0)),
    places: pl.list.map((x) => ({ ...x, d: dm(x) })).sort((a, b) => catIndex(a.cat) - catIndex(b.cat) || (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(String(b.name), "th")),
    cats: pl.cats, flooCats: FLOO_CATS, gone: FLAMES.filter((f) => !st.list.some((s) => s.ft === f.id)).map((f) => ({ id: f.id, name: f.name, en: f.en, cat: f.cat })), looks: npcLooks(), presets: PROP_PRESETS.map(([k, n]) => [k, n]),
    settings, look: lookNow(), players, total, areas: can(p, "warpManage") ? areas.view(dm) : [], wait: areas.waiting(),
    pdetail: opts && opts.pd && fd.byAcc[String(opts.pd)] ? { acc: String(opts.pd), name: charOf(String(opts.pd), fd.byAcc[String(opts.pd)].name), sub: subOf(String(opts.pd)), ids: (fd.byAcc[String(opts.pd)].ids || []).slice() } : null,
  };
}
function setKind(s, floo) { s.floo = floo; if (floo && !FLOO_CATS.includes(s.cat)) s.cat = s.house ? "หอพัก" : "เตาอื่น"; }
/** หน้าต่างที่เปิดค้างอยู่เห็นรายชื่อใหม่ทันที · เตาถูกลบ ปิด หรือกลายเป็นของแอดมิน = ปิดหน้าต่างให้ */
function pushOpen() {
  for (const [pid, sid] of [...openFor]) {
    const q = all().find((y) => y.id === pid), s = stationById(sid);
    if (!q) openFor.delete(pid);
    else if (!s || s.on === false || (!isFloo(s) && !isStaff(q))) { openFor.delete(pid); send(q, "pkwarp:done", {}); }
    else pushList(q);
  }
}
const ADMIN = {
  // ---------- 🔥 สถานี ----------
  stAdd(a, p) {
    const e = need(a, "warpManage"); if (e) return e;
    const look = LOOKS.includes(p.look) ? p.look : "npc";
    const pose = stationPose(a, look); if (!pose) return err("อ่านตำแหน่งไม่ได้");
    const s = { id: "s" + newId(), name: clip(p.name, 30) || "สถานีวาร์ป", look, npc: "T3TownspersonMale3", prop: PROP_PRESETS[0][0], scale: 1, labelCm: LOOK_LABEL_CM[look], on: true, floo: p.floo === true, house: "", ...pose };
    if (s.floo) s.cat = FLOO_CATS.includes(p.cat) ? p.cat : "เตาอื่น";
    st.list.push(s); save("stations"); spawnStation(s); pushStations();
    log("warp", a, null, { stationAdd: s.name });
    return `วาง "${s.name}" แล้ว${look === "label" ? "" : " (ข้างหน้าคุณ 1.5 ม.)"}`;
  },
  stSet(a, p) {
    const e = need(a, "warpManage"); if (e) return e;
    const s = stationById(String(p.id || "")); if (!s) return err("ไม่พบสถานี");
    let respawn = false;
    if (p.name !== undefined) s.name = clip(p.name, 30) || s.name;
    if (p.look !== undefined && LOOKS.includes(p.look) && p.look !== s.look) { s.look = p.look; s.labelCm = LOOK_LABEL_CM[s.look]; respawn = true; }
    if (p.npc !== undefined) { s.npc = String(p.npc).replace(/[^A-Za-z0-9_]/g, "").slice(0, 60) || s.npc; respawn = true; }
    if (p.prop !== undefined) { if (!isGamePath(p.prop)) return err("path ต้องขึ้นต้นด้วย /Game/ เช่น /Game/…/SM_X.SM_X"); s.prop = String(p.prop).slice(0, 300); const pre = PROP_PRESETS.find(([k]) => k === s.prop); if (pre) s.labelCm = pre[2] + 40; respawn = true; }
    if (p.scale !== undefined) { s.scale = num(p.scale, 0.1, 10, 1); respawn = true; }
    if (p.labelCm !== undefined) s.labelCm = int(p.labelCm, 0, 2000, 150);
    if (p.floo !== undefined) setKind(s, p.floo === true);
    if (p.house !== undefined) s.house = Object.prototype.hasOwnProperty.call(HOUSES, p.house) ? p.house : "";
    if (p.cat !== undefined && FLOO_CATS.includes(p.cat)) s.cat = p.cat;
    if (p.start !== undefined) s.start = p.start === true;
    if (p.on !== undefined) { s.on = !!p.on; respawn = true; }
    if (p.here) { const pose = stationPose(a, s.look); if (pose) { Object.assign(s, pose); if (s.ft) s.moved = true; respawn = true; } }
    if (p.turn !== undefined) { s.yaw = ((Math.round(Number(s.yaw || 0) + num(p.turn, -360, 360, 0)) % 360) + 360) % 360; respawn = true; }
    save("stations"); if (respawn) spawnStation(s); pushStations(); pushOpen();
    return "บันทึกแล้ว";
  },
  /** หลายจุดพร้อมกัน: do = floo | post | on | off | del */
  stBulk(a, p) {
    const e = need(a, "warpManage"); if (e) return e;
    const want = new Set((Array.isArray(p.ids) ? p.ids : []).slice(0, 1000).map(String)), list = st.list.filter((s) => want.has(s.id)), k = String(p.do || "");
    if (!list.length) return err("ยังไม่ได้เลือกจุด");
    const say = { floo: "ย้ายไปเป็นเตาผงฟลู", post: "ย้ายไปเป็นของแอดมิน", on: "เปิดใช้งาน", off: "ปิดใช้งาน", del: "ลบ" };
    if (!Object.prototype.hasOwnProperty.call(say, k)) return err("ไม่รู้จักคำสั่งนี้");
    for (const s of list) {
      if (k === "floo" || k === "post") setKind(s, k === "floo");
      else if (k === "del") despawnStation(s);
      else { s.on = k === "on"; spawnStation(s); }
    }
    if (k === "del") st.list = st.list.filter((s) => !want.has(s.id));
    save("stations"); pushStations(); pushOpen();
    log("warp", a, null, { stationBulk: k, n: list.length });
    return `${say[k]} ${list.length} จุดแล้ว`;
  },
  /** ใส่เตาของเกมที่ลบไปแล้วกลับมา */
  flAdd(a, p) {
    const e = need(a, "warpManage"); if (e) return e;
    const want = new Set((Array.isArray(p.ids) ? p.ids : []).map(String)), add = FLAMES.filter((f) => want.has(f.id) && !st.list.some((s) => s.ft === f.id));
    if (!add.length) return err("ไม่มีเตาให้เพิ่ม");
    for (const f of add) st.list.push(flameStation(f));
    save("stations"); pushStations(); pushOpen();
    log("warp", a, null, { stationAdd: `${add.length} fireplaces` });
    return `เพิ่มเตาของเกม ${add.length} จุดแล้ว`;
  },
  stDel(a, p) {
    const e = need(a, "warpManage"); if (e) return e;
    const s = stationById(String(p.id || "")); if (!s) return err("ไม่พบสถานี");
    despawnStation(s); st.list = st.list.filter((x) => x !== s); save("stations"); pushStations(); pushOpen();
    log("warp", a, null, { stationDel: s.name });
    return `ลบ "${s.name}" แล้ว`;
  },
  stGoto(a, p) { if (!can(a, "warpManage")) return err("คุณไม่มีสิทธิ์"); const s = stationById(String(p.id || "")); if (!s) return err("ไม่พบสถานี"); const r = (Number(s.yaw || 0) * Math.PI) / 180; if (!teleport(a, { x: s.x + Math.cos(r) * 200, y: s.y + Math.sin(r) * 200, z: s.gz + GROUND_CM })) return err("วาร์ปไม่ได้"); return null; },
  // ---------- 📍 สถานที่ ----------
  plAdd(a, p) {
    const e = need(a, "warpManage"); if (e) return e;
    let at = null;
    if (p.coords) {
      const c = p.coords, x = Number(c.x), y = Number(c.y), z = Number(c.z);
      if (![x, y, z].every((v) => Number.isFinite(v) && Math.abs(v) < 1e7)) return err("พิกัดไม่ถูกต้อง ใส่แบบ x, y, z");
      at = { x: Math.round(x), y: Math.round(y), z: Math.round(z), yaw: 0, areaId: "Overland" };
    } else at = placeAt(a, 0);
    if (!at) return err("อ่านตำแหน่งไม่ได้");
    if (pl.list.length >= 300) return err("สถานที่เต็ม (300)");
    const x = { id: "p" + newId(), name: clip(p.name, 30) || "สถานที่ใหม่", icon: clip(p.icon, 4) || "📍", cat: pl.cats.includes(p.cat) ? p.cat : pl.cats[0], order: 0, on: true, ...at };
    pl.list.push(x); save("places");
    log("warp", a, null, { placeAdd: x.name });
    return `เพิ่ม "${x.name}" แล้ว · เฉพาะแอดมินเห็น`;
  },
  plSet(a, p) {
    const e = need(a, "warpManage"); if (e) return e;
    const x = placeById(String(p.id || "")); if (!x) return err("ไม่พบสถานที่");
    if (p.name !== undefined) x.name = clip(p.name, 30) || x.name;
    if (p.icon !== undefined) x.icon = clip(p.icon, 4) || "📍";
    if (p.cat !== undefined && pl.cats.includes(p.cat)) x.cat = p.cat;
    if (p.order !== undefined) x.order = int(p.order, -999, 999, 0);
    if (p.on !== undefined) x.on = !!p.on;
    if (p.here) { const at = placeAt(a, 0); if (at) Object.assign(x, at); }
    save("places"); pushOpen();
    return null;
  },
  plDel(a, p) {
    const e = need(a, "warpManage"); if (e) return e;
    const x = placeById(String(p.id || "")); if (!x) return err("ไม่พบสถานที่");
    pl.list = pl.list.filter((y) => y !== x); save("places"); pushOpen();
    log("warp", a, null, { placeDel: x.name });
    return `ลบ "${x.name}" แล้ว`;
  },
  plGoto(a, p) { if (!can(a, "warpManage")) return err("คุณไม่มีสิทธิ์"); const x = placeById(String(p.id || "")); if (!x) return err("ไม่พบสถานที่"); if (!teleport(a, x)) return err("วาร์ปไม่ได้"); return null; },
  cats(a, p) {
    const e = need(a, "warpManage"); if (e) return e;
    const list = (Array.isArray(p.cats) ? p.cats : []).map((c) => clip(c, 24)).filter(Boolean);
    const uniq = [...new Set(list)].slice(0, 12); if (!uniq.length) return err("ต้องมีอย่างน้อย 1 หมวด");
    if (p.rename) { const [from, to] = p.rename; for (const x of pl.list) if (x.cat === from) x.cat = clip(to, 24); }
    pl.cats = uniq; for (const x of pl.list) if (!pl.cats.includes(x.cat)) x.cat = pl.cats[0];
    save("places");
    return "บันทึกหมวดแล้ว";
  },
  // ---------- 📍 จุดบนแผนที่ (server/areas.js) ----------
  ...Object.fromEntries(Object.entries(areas.act).map(([k, fn]) => [k, (a, p) => {
    const e = need(a, "warpManage"); if (e) return e;
    const x = areas.get(p.id), r = fn(a, p);
    if (typeof r === "string" && (k !== "arSet" || p.st !== undefined)) log("warp", a, null, { [k === "arAdd" ? "placeAdd" : k === "arDel" ? "placeDel" : p.st === "ok" ? "placeOk" : "placeNo"]: k === "arAdd" ? clip(p.th, 40) : x ? x.th : "" });
    return r;
  }])),
  arGoto(a, p) { const e = need(a, "warpManage"); if (e) return e; const x = areas.get(p.id); if (!x) return err("ไม่พบสถานที่นี้"); return teleport(a, x) ? null : err("วาร์ปไม่ได้"); },
  // ---------- 👤 ผู้เล่น ----------
  pUnlockAll(a, p) {
    const e = need(a, "warpPlayers"); if (e) return e;
    const r = fd.byAcc[String(p.acc)]; if (!r) return err("ไม่พบผู้เล่น");
    r.ids = st.list.filter(isFloo).map((x) => x.id); save("found");
    log("warp", a, null, { unlockAll: r.name });
    return `${r.name}: ปลดล็อกครบ ${r.ids.length} ที่`;
  },
  pReset(a, p) {
    const e = need(a, "warpPlayers"); if (e) return e;
    const r = fd.byAcc[String(p.acc)]; if (!r) return err("ไม่พบผู้เล่น");
    r.ids = []; save("found");
    log("warp", a, null, { resetFound: r.name });
    return `${r.name}: รีเซ็ตการค้นพบแล้ว`;
  },
  pToggle(a, p) {
    const e = need(a, "warpPlayers"); if (e) return e;
    const r = fd.byAcc[String(p.acc)]; if (!r) return err("ไม่พบผู้เล่น");
    const id = String(p.place || ""); if (!fireById(id)) return err("ไม่พบเตา");
    r.ids = r.ids.includes(id) ? r.ids.filter((x) => x !== id) : r.ids.concat(id); save("found");
    return null;
  },
  // ---------- ⚙️ ตั้งค่า ----------
  settings(a, p) {
    const e = need(a, "warpSettings"); if (e) return e;
    for (const [k, lo, hi] of [["discoverM", 1, 500], ["useRangeM", 1, 20], ["hereM", 0, 500], ["cooldownSec", 0, 3600], ["labelM", 1, 200], ["streamRangeM", 10, 2000]]) if (p[k] !== undefined) settings[k] = num(p[k], lo, hi, settings[k]);
    for (const k of ["hideLocked", "fx", "notifyFound", "mapTravel"]) if (p[k] !== undefined) settings[k] = !!p[k];
    if (p.testAll !== undefined) { settings.testAll = !!p.testAll; log("warp", a, null, { testAll: settings.testAll }); }
    save("settings"); pushStations(); pushOpen();
    if (p.testAll !== undefined) for (const q of all()) notify(q, settings.testAll ? "ผงฟลู: เปิดโหมดทดสอบ เดินทางได้ทุกที่" : "ผงฟลู: ปิดโหมดทดสอบ ต้องค้นพบก่อน", true);
    return p.testAll !== undefined ? (settings.testAll ? "🧪 เปิดโหมดทดสอบแล้ว · ทุกคนไปได้ทุกที่ (เตาเฉพาะบ้านยังกันอยู่)" : "ปิดโหมดทดสอบแล้ว · ความคืบหน้าผู้เล่นยังอยู่ครบ") : "บันทึกแล้ว";
  },
};
let warned = false;
function registerWithHost() {
  const api = host();
  if (!api) { if (!warned) console.warn(`[${RES}] ${HOST} v1.9.1+ not found: admin page off`); warned = true; return false; }
  warned = false;
  api.registerPerms(RES, PERMS, "วาร์ป");
  api.registerPage({ id: PAGE_ID, name: "สถานที่", resource: RES, script: `/${RES}/ui/admin-page.js`, style: `/${RES}/ui/admin-page.css`, show: anyPerm, state: pageState, badge: (p) => (can(p, "warpManage") ? areas.waiting() : 0),
    act(p, type, data) { const fn = ADMIN[type]; const r = fn ? fn(p, data || {}) : null; refreshSoon(); return r; } });
  return true;
}
let refTimer = null;
const refreshSoon = () => { if (!refTimer) refTimer = setTimeout(() => { refTimer = null; refreshAdmin(); }, 300); };

// ---------------------------------------------------------------------
// API ให้ resource อื่น: Exports.get("sixski-warp", "api")
// ---------------------------------------------------------------------
Exports.register("api", {
  version: VERSION,
  /** รายชื่อเตาผงฟลูที่เปิดอยู่ [{ id, name, icon, cat, house }] */
  places: () => fires().map((x) => ({ id: x.id, name: x.name, icon: "🔥", cat: x.cat, house: x.house || "" })),
  /** v1.7.0 สถานที่ที่แอดมินปักไว้ [{ id, name, icon, cat, x, y, z }] (ปุ่มลัดของ sixski-admin เลือกจากรายชื่อนี้) */
  pins: () => pl.list.map((x) => ({ id: x.id, name: x.name, icon: x.icon || "📍", cat: x.cat || "", x: x.x, y: x.y, z: x.z })),
  /** ผู้เล่นไปที่นี่ได้ไหม (ค้นพบแล้ว และไม่ใช่เตาของบ้านอื่น) */
  isUnlocked: (p, id) => { const x = fireById(id); return !!(x && unlocked(p, x)); },
  /** ปลดล็อกสถานที่ให้ผู้เล่น (เช่น จบเควส) */
  unlock: (p, id) => { const x = fireById(id); return x ? discover(p, x) : false; },
  /** v1.5.0 จุดบนแผนที่ที่อนุมัติแล้ว [{ id, name, en, x, y, z, r }] (ภารกิจในสมุดเลือกจากรายชื่อนี้) */
  areas: () => areas.list(),
  /** ยืนอยู่ในที่นี้ไหม true/false · null = ไม่มีที่นี้แล้วหรือไม่ได้ใช้ */
  inArea: (p, id) => areas.isIn(p, id),
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, discTimer = null, adminTimer = null;
function startUp() {
  if (started) return;
  started = true;
  if (!registerWithHost()) { let k = 0; const t = setInterval(() => { if (registerWithHost() || ++k > 30) clearInterval(t); }, 2000); }
  if (migrated) { saveAllNow(); console.log(`[${RES}] v1.4.0: ${migrated.total} fireplaces (${migrated.merged} of ${migrated.old} old stations merged), test mode off, backup in data/${RES}/backup-1.3.0`); }
  if (savedSettings.rev !== settings.rev) save("settings");
  for (const s of st.list) spawnStation(s);
  discTimer = setInterval(() => { try { discoverTick(); } catch (e) { console.warn(`[${RES}] discover: ${e.message}`); } try { areas.tick(); } catch (e) { console.warn(`[${RES}] areas: ${e.message}`); } }, 1000);
  adminTimer = setInterval(() => { if (started) refreshAdmin(); }, 5000);
  for (const p of all()) pushStations(p);
  console.log(`[${RES}] v${VERSION} ready · ${st.list.length} station(s) · ${pl.list.length} place(s) · Bag ${bag() ? "OK" : "missing"}${settings.testAll ? " · 🧪 TEST MODE (all unlocked)" : ""}`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) { hostApi = null; setTimeout(registerWithHost, 500); }
  if (name === BAG) { bagApi = null; setTimeout(bag, 1000); } // สร้างไอเทมผงฟลูถ้ายังไม่มี
});
setTimeout(startUp, 2000);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  for (const s of st.list) despawnStation(s);
  for (const p of all()) tryCall("map travel", () => { if (typeof p.setFastTravelEnabled === "function") p.setFastTravelEnabled(true); });
  saveAllNow();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  if (discTimer) clearInterval(discTimer);
  if (adminTimer) clearInterval(adminTimer);
  started = false;
});
