// =====================================================================
// Portkey_FishLab (ฝั่งเซิร์ฟเวอร์)  v1.4.0 — ตัวทดลองปลาลอย (แยกจาก Portkey_Fishing)
// - ปรับทางที่ปลาเด้งจากน้ำมาถึงมือ ในเกม แบบลากลูกศรเหมือนตั้งบัวรดน้ำของ Portkey_Farm
//   3 จุด: 💧 โผล่จากน้ำ · ⛰ จุดสูงสุด · ✋ ถึงมือ (นับจากตัวผู้เล่น + ทิศที่หัน = ทิศน้ำ)
//   ทางลอย = เส้นโค้งที่ผ่านทั้ง 3 จุด · ปลาตัวอย่างค้างอยู่ที่จุดที่เลือก (หมุน/ย่อขยายได้)
// - หน้า 🧪 ทดลองปลาลอย ในเมนู ADMIN (sixski-admin) · สิทธิ์ Portkey_FishLab › lab
// - คำสั่งแชท (อังกฤษ เพราะแชทเกมไม่มีฟอนต์ไทย): /fishlab /fishlabplay /fishlabcheck
// - v1.1.0 บันทึกได้หลายชุด (ตั้งชื่อเอง เช่น "A เล็ก" "A ใหญ่") · วงแดงตะแคงปลา · ท่าตอนปลาถึงมือ · เสียงเอง 3 ช่วง (ui/sounds/)
// - v1.2.0 ✨ เอฟเฟกต์ 3 ช่วง (โผล่จากน้ำ / ตามทางที่ลอย / ถึงมือ) = ชุดเอฟเฟกต์หรือชุดรวมจากหน้า 🎬 ของ Portkey_Effects
// - v1.3.0 กล่องช่วง 4 ช่วง (โผล่จากน้ำ / จุดสูงสุด / ตามทาง / ถึงมือ) แต่ละช่วงเลือกเสียง + เอฟเฟกต์ · 👁 ลองดูเล่นทั้งคู่
// - ไม่แตะ Portkey_Fishing · ค่าที่ปรับเก็บแยกที่ data\Portkey_FishLab\config.json
//   ระบบอื่นอ่านค่าได้: Exports.get("Portkey_FishLab", "api").config()
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "Portkey_FishLab";
const VERSION = "1.9.0";
const EFFECTS = "Portkey_Effects";
const FX_MOMENTS = ["start", "peak", "trail", "end"];
const FXREF_RX = /^(fx|combo):[A-Za-z0-9_-]{1,40}$/;
const HOST = "sixski-admin";
const FISHING = "Portkey_Fishing"; // v1.5.0 Portkey_Fishing 1.14+ โชว์หน้านี้เป็นแท็บ 🧪 ปลาลอย ในหน้า 🎣 ตกปลา
const PAGE_ID = "fishlab";
const TROLL_FISH = "/Game/Environment/Troll_Camps/Static_Meshes/SM_Troll_Camp_Fish_";
const MODELS = ["A", "B", "C"];
const modelPath = (m) => `${TROLL_FISH}${m}.SM_Troll_Camp_Fish_${m}`;
const POINTS = ["start", "peak", "end"];
const EASES = ["line", "slow", "hang"];
// v1.1.0 ท่าตอนปลาถึงมือ (ท่าของเกม) · in = เข้าท่า · loop = ค้างท่า (วน) จนหมดเวลาค้างที่มือ
const AH = "/Game/Animation/Human/";
const clip = (dir, n) => `${AH}${dir}${n}.${n}`;
const POSES = [
  { id: "", label: "ไม่ใช้ท่า" },
  { id: "examine", label: "ถือสองมือส่องดู", in: clip("Stations/Silver/Hogsmeade/Vendor/", "HUM_STN_Vendor_ExamineQuaffle_Tr_Base2Examine_anm"), loop: clip("Stations/Silver/Hogsmeade/Vendor/", "HUM_STN_Vendor_ExamineQuaffle_anm") },
  { id: "cheer", label: "ชูสองมือดีใจ", in: clip("Stations/Standing/", "HU_Stn_Stnd_FreeStanding_DragonFight_Cheer_2Hands_v02_anm") },
  { id: "offer", label: "ยื่นให้ดู", in: clip("", "Hu_BM_Inv_Mallowsweet_Offer_anm") },
  { id: "receive", label: "รับเข้ามือ", in: clip("", "Hu_BM_Inv_FieldGuide_Receive_RF_anm") },
  { id: "accio", label: "ท่าเรียกปลา (ตกปลา)", in: clip("Stations/Silver/Hamlets/", "HUM_STN_STND_FS_AccioFish_Tr_Base2Fish_anm"), loop: clip("Stations/Silver/Hamlets/", "HUM_STN_STND_FS_AccioFish_v01_anm") },
];
const CLIP_RX = /^\/Game\/[A-Za-z0-9_/-]{1,200}\.[A-Za-z0-9_-]{1,120}$/;
const MOMENTS = ["start", "peak", "trail", "end"];   // 💦 โผล่จากน้ำ · ⛰️ จุดสูงสุด · 🌊 ตามทาง (เสียงเล่นครั้งเดียวตอนเริ่มลอย) · ✨ ถึงมือ
const SOUND_RX = /^[A-Za-z0-9 _().-]{1,80}\.(mp3|ogg|wav)$/i;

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
// v1.4.0 เสียงมาจาก 📚 คลังกลางของหน้า 🎬 (Portkey_Effects/ui/sounds) ที่เดียว · ชื่อไทยจาก api.sounds() ของ Portkey_Effects
const SOUND_DIR = (typeof globalThis.__PKFLAB_SOUND_DIR === "string" && globalThis.__PKFLAB_SOUND_DIR) || path.join(path.resolve(findResDir(), ".."), "Portkey_Effects", "ui", "sounds");
// v1.5.0 + เสียงของเกม (wwise:<ชื่อ>) ที่เอาเข้าคลังเสียงของ Portkey_Effects แล้ว (ต่อท้ายไฟล์)
const GSND_RX = /^wwise:[A-Za-z0-9_]{1,120}$/;
function gameSounds() { const E = effects(); if (!E || typeof E.sounds !== "function") return []; try { return (E.sounds({ game: true }) || []).map((x) => x && String(x.file || "")).filter((f) => GSND_RX.test(f)); } catch { return []; } }
function soundFiles() { let L = []; try { L = fs.readdirSync(SOUND_DIR).filter((f) => SOUND_RX.test(f)).sort(); } catch { L = []; } return L.concat(gameSounds()); }
function soundNames() {
  const out = {}, E = effects();
  if (E && typeof E.sounds === "function") { try { for (const x of E.sounds({ game: true }) || []) if (x && typeof x.file === "string" && typeof x.name === "string") out[x.file] = x.name.slice(0, 50); } catch { /* ใช้ชื่อไฟล์ */ } }
  return out;
}
const DATA_DIR = (typeof globalThis.__PKFLAB_DATA_DIR === "string" && globalThis.__PKFLAB_DATA_DIR) || path.join(path.resolve(findResDir(), "..", ".."), "data", RES);
const CONFIG_FILE = path.join(DATA_DIR, "config.json");
function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); }
  catch (e) { console.error(`[${RES}] read ${path.basename(file)} failed (file kept, using defaults): ${e.message}`); return fallback; }
}
function writeJson(file, v) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file); }

// ---------------------------------------------------------------------
// ค่าปลาลอย (หน่วย ซม. / องศา / มิลลิวินาที)
//  f = ไปข้างหน้า (ทิศน้ำ) · r = ไปทางขวา · u = สูงจากเท้าผู้เล่น
// ---------------------------------------------------------------------
const DEFAULTS = Object.freeze({
  model: "A",
  start: { f: 400, r: 0, u: -60 },
  peak: { f: 235, r: 0, u: 300 },
  end: { f: 70, r: 0, u: 60 },
  pitch: 0, roll: 90, yaw: 0, scale: 1.5,
  ms: 2500, hang: 0.8, ease: "slow", wiggle: 0, stepMs: 33,
  pose: "", poseClip: "", holdMs: 600,
  sounds: { start: { file: "", vol: 0.8 }, peak: { file: "", vol: 0.8 }, trail: { file: "", vol: 0.8 }, end: { file: "", vol: 0.8 } },
  fx: { start: { set: "", off: { f: 0, r: 0, u: 0 } }, peak: { set: "", off: { f: 0, r: 0, u: 0 } }, trail: { set: "", everyMs: 400, off: { f: 0, r: 0, u: 0 } }, end: { set: "", off: { f: 0, r: 0, u: 0 } } },
});
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
function cleanPoint(p, d) { const o = p && typeof p === "object" ? p : {}; return { f: Math.round(num(o.f, -3000, 3000, d.f)), r: Math.round(num(o.r, -3000, 3000, d.r)), u: Math.round(num(o.u, -1000, 2000, d.u)) }; }
const wrapDeg = (d) => { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; };
function clean(c, base = DEFAULTS) {
  const o = c && typeof c === "object" ? c : {};
  const pick = (k) => (o[k] === undefined ? base[k] : o[k]);
  return {
    model: MODELS.includes(pick("model")) ? pick("model") : base.model,
    start: cleanPoint(pick("start"), base.start), peak: cleanPoint(pick("peak"), base.peak), end: cleanPoint(pick("end"), base.end),
    pitch: Math.round(wrapDeg(num(pick("pitch"), -360, 360, base.pitch))), roll: Math.round(wrapDeg(num(pick("roll"), -360, 360, base.roll))), yaw: Math.round(wrapDeg(num(pick("yaw"), -360, 360, base.yaw))),
    scale: r2(num(pick("scale"), 0.2, 5, base.scale)),
    ms: Math.round(num(pick("ms"), 500, 8000, base.ms)), hang: r2(num(pick("hang"), 0, 0.95, base.hang)),
    ease: EASES.includes(pick("ease")) ? pick("ease") : base.ease,
    wiggle: Math.round(num(pick("wiggle"), 0, 45, base.wiggle)), stepMs: Math.round(num(pick("stepMs"), 16, 100, base.stepMs)),
    pose: typeof pick("pose") === "string" && (pick("pose") === "custom" || POSES.some((x) => x.id === pick("pose"))) ? pick("pose") : base.pose,
    poseClip: typeof pick("poseClip") === "string" && (pick("poseClip") === "" || CLIP_RX.test(pick("poseClip"))) ? pick("poseClip") : base.poseClip,
    holdMs: Math.round(num(pick("holdMs"), 0, 8000, base.holdMs)),
    sounds: cleanSounds(pick("sounds"), base.sounds || DEFAULTS.sounds),
    fx: cleanFx(pick("fx"), base.fx || DEFAULTS.fx),
  };
}
const ZERO = Object.freeze({ f: 0, r: 0, u: 0 }), OFF_MAX = 1000;
// จุดของช่วง: ตามทาง = แก้ที่จุดสูงสุด (ตอนเล่นจริงตามตัวปลา)
const ANCHOR = { start: "start", peak: "peak", trail: "peak", end: "end" };
const SELS = [...POINTS, ...FX_MOMENTS.map((k) => `fx:${k}`)];
const anchorOf = (sel) => (sel.startsWith("fx:") ? ANCHOR[sel.slice(3)] : sel);
const plus = (a, b) => ({ f: a.f + b.f, r: a.r + b.r, u: a.u + b.u });
// เลื่อน off (หน้า/ขวา/บน) ตามทิศของจุดตั้ง base
function offWorld(base, at, off) { const d = toWorld({ x: 0, y: 0, z: 0, yaw: base.yaw }, off); return { x: at.x + d.x, y: at.y + d.y, z: at.z + d.z }; }
function fxAt(base, cfg, k) { return toWorld(base, plus(cfg[ANCHOR[k]], cfg.fx[k].off)); }
function cleanFx(v, base) {
  const o = v && typeof v === "object" ? v : {}, out = {};
  for (const k of FX_MOMENTS) {
    const a = o[k] && typeof o[k] === "object" ? o[k] : {}, b = base[k] || DEFAULTS.fx[k];
    out[k] = { set: typeof a.set === "string" && (a.set === "" || FXREF_RX.test(a.set)) ? a.set : b.set };
    if (k === "trail") out[k].everyMs = Math.round(num(a.everyMs, 100, 3000, b.everyMs || 400));
    const bo = b.off || ZERO, ao = a.off && typeof a.off === "object" ? a.off : {};   // v1.3.0 เลื่อนจุดเอฟเฟกต์ (หน้า/ขวา/บน จากจุดของช่วง)
    out[k].off = { f: Math.round(num(ao.f, -OFF_MAX, OFF_MAX, bo.f)), r: Math.round(num(ao.r, -OFF_MAX, OFF_MAX, bo.r)), u: Math.round(num(ao.u, -OFF_MAX, OFF_MAX, bo.u)) };
  }
  return out;
}
function cleanSounds(v, base) {
  const o = v && typeof v === "object" ? v : {}, out = {};
  for (const k of MOMENTS) {
    const a = o[k] && typeof o[k] === "object" ? o[k] : {}, b = base[k] || { file: "", vol: 0.8 };
    out[k] = { file: typeof a.file === "string" && (a.file === "" || SOUND_RX.test(a.file) || GSND_RX.test(a.file)) ? a.file : b.file, vol: r2(num(a.vol, 0, 1, b.vol)) };
  }
  return out;
}
// v1.1.0 หลายชุด: { sets: [{ id, name, ...ค่า }], cur } · ไฟล์ของ 1.0.0 (ค่าชุดเดียว) = ชุดแรก "ชุด 1"
const NAME_MAX = 30;
const cleanName = (v, d) => { const t = String(v == null ? "" : v).replace(/[\u0000-\u001f<>"]/g, "").trim().slice(0, NAME_MAX); return t || d; };
function cleanSet(x, i) { const o = x && typeof x === "object" ? x : {}; return { id: /^s[0-9]{1,6}$/.test(o.id) ? o.id : `s${i + 1}`, name: cleanName(o.name, `ชุด ${i + 1}`), ...clean(o) }; }
function loadStore() {
  const f = readJson(CONFIG_FILE, null);
  let sets = f && Array.isArray(f.sets) ? f.sets.slice(0, 50).map(cleanSet) : f && typeof f === "object" ? [cleanSet({ ...f, id: "s1", name: "ชุด 1" }, 0)] : [cleanSet({ id: "s1", name: "ชุด 1" }, 0)];
  const seen = new Set(); sets = sets.filter((x) => (seen.has(x.id) ? false : seen.add(x.id)));
  if (!sets.length) sets = [cleanSet({ id: "s1", name: "ชุด 1" }, 0)];
  const cur = f && sets.some((x) => x.id === f.cur) ? f.cur : sets[0].id;
  return { sets, cur };
}
const store = loadStore();
const setById = (id) => store.sets.find((x) => x.id === id) || null;
const curSet = () => setById(store.cur) || store.sets[0];
const cfgOf = (x) => { const { id, name, ...c } = x; return clean(c); };
let config = cfgOf(curSet());   // ค่าของชุดที่เลือกอยู่ (ใช้เล่นดูจากหน้าแอดมิน / คำสั่งแชท)
function nextId() { let n = 1; while (setById(`s${n}`)) n++; return `s${n}`; }
function putSet(id, cfg, name) { const i = store.sets.findIndex((x) => x.id === id); const row = { id, name: cleanName(name, i >= 0 ? store.sets[i].name : "ชุดใหม่"), ...clean(cfg) }; if (i >= 0) store.sets[i] = row; else store.sets.push(row); if (id === store.cur) config = cfgOf(row); return row; }
function pickSet(id) { if (!setById(id)) return false; store.cur = id; config = cfgOf(curSet()); return true; }
let saveTimer = null;
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); }
function saveNow() { clearTimeout(saveTimer); saveTimer = null; try { writeJson(CONFIG_FILE, store); } catch (e) { console.error(`[${RES}] save config failed: ${e.message}`); } }

// ---------------------------------------------------------------------
// เส้นทาง: เส้นโค้งที่ผ่าน 3 จุด (จุดสูงสุด = ตรงกลางทาง) + ความเร็วตามแบบที่เลือก
// ---------------------------------------------------------------------
function toWorld(base, p) {
  const y = (base.yaw * Math.PI) / 180, c = Math.cos(y), s = Math.sin(y);
  return { x: base.x + c * p.f - s * p.r, y: base.y + s * p.f + c * p.r, z: base.z + p.u };
}
function curveAt(S, P, E, t) {   // จุดควบคุม C ทำให้เส้นผ่านจุดสูงสุดตอน t = 0.5
  const C = { x: 2 * P.x - (S.x + E.x) / 2, y: 2 * P.y - (S.y + E.y) / 2, z: 2 * P.z - (S.z + E.z) / 2 };
  const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t;
  return { x: a * S.x + b * C.x + d * E.x, y: a * S.y + b * C.y + d * E.y, z: a * S.z + b * C.z + d * E.z };
}
// line = เร็วเท่ากันตลอด · slow = ค่อย ๆ ช้าลงตอนใกล้มือ · hang = ค้างตรงจุดสูงสุด (แบบ Portkey_Fishing) + ช้าลงตอนท้าย
function easeK(t, ease, hang) {
  if (ease === "line") return t;
  if (ease === "slow") return 1 - Math.pow(1 - t, 2.2);
  const k = t + (hang * Math.sin(2 * Math.PI * t)) / (2 * Math.PI);
  return k * 0.5 + (1 - Math.pow(1 - k, 3)) * 0.5;
}
function pathPoints(cfg, base, n = 24) {
  const S = toWorld(base, cfg.start), P = toWorld(base, cfg.peak), E = toWorld(base, cfg.end), out = [];
  for (let i = 0; i <= n; i++) out.push(curveAt(S, P, E, i / n));
  return out;
}

// ---------------------------------------------------------------------
// ผู้เล่น / ส่งข้อความ
// ---------------------------------------------------------------------
const warned = new Set();
function warnOnce(key, msg) { if (warned.has(key)) return; warned.add(key); console.error(`[${RES}] ${msg}`); }
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch (e) { warnOnce(`emit:${ev}`, `send ${ev} failed: ${e && e.message}`); } }
function chat(p, msg) { try { p.sendChat(msg); } catch (e) { warnOnce("chat", `sendChat failed: ${e && e.message}`); } }
function notify(p, msg) { send(p, "pkflab:notify", { msg }); }
function locOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; if (l && Number.isFinite(Number(l.x))) return { x: +l.x, y: +l.y, z: +l.z, yaw: Number(l.yaw) || 0, areaId: l.areaId || "Overland" }; } catch { /* ยังไม่พร้อม */ }
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z, yaw: 0, areaId: "Overland" }; } catch { /* ไม่มี */ }
  return null;
}
const parse = (d) => { if (typeof d !== "string") return d && typeof d === "object" ? d : {}; try { const o = JSON.parse(d); return o && typeof o === "object" ? o : {}; } catch { return {}; } };
const hasWO = () => typeof WorldObject !== "undefined" && WorldObject && typeof WorldObject.create === "function";
function vec(x, y, z) { try { if (typeof Vector3 === "function") return new Vector3(x, y, z); } catch { /* ใช้แบบ object */ } return { x, y, z }; }

// ---------------------------------------------------------------------
// sixski-admin: สิทธิ์ + หน้า 🧪
// ---------------------------------------------------------------------
let hostApi = null, permsDone = false, pageDone = false;
function host() { if (!hostApi) { try { hostApi = Exports.get(HOST, "api") || null; } catch { hostApi = null; } } return hostApi && typeof hostApi.can === "function" ? hostApi : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
function refreshPage() { const H = host(); try { if (H && typeof H.refreshPage === "function") { if (pageDone) H.refreshPage(PAGE_ID); H.refreshPage("fishing"); } } catch { /* ไม่เป็นไร */ } }
// v1.5.0 ตกปลารุ่นใหม่รับหน้านี้ไปเป็นแท็บ = ไม่ลงหน้าแยกในเมนูแอดมิน (ไม่มีตกปลา = ลงหน้าแยกเหมือนเดิม)
function fishingHasTab() { try { const F = Exports.get(FISHING, "api"); return !!(F && F.labTab === true); } catch { return false; } }

// ---------------------------------------------------------------------
// v1.2.0 ชุดเอฟเฟกต์ของ Portkey_Effects (หน้า 🎬) · ไม่มี = ช่องเอฟเฟกต์ใช้ไม่ได้ ที่เหลือทำงานปกติ
// ---------------------------------------------------------------------
let fxApi = null;
function effects() { if (!fxApi) { try { fxApi = Exports.get(EFFECTS, "api") || null; } catch { fxApi = null; } } return fxApi && typeof fxApi.play === "function" ? fxApi : null; }
function fxSets() {
  const E = effects(); if (!E || typeof E.list !== "function") return [];
  // v1.7.0 ชุดแบบเดียว (Portkey_Effects 3.0.0): รายการเดียว · ค่าเดิม "fx:<id>" ที่เลือกไว้ยังใช้ได้และขึ้นชื่อเดิม
  if (E.oneKind) {
    let l = []; try { l = E.list() || []; } catch { l = []; }
    const all = l.filter((x) => x && FXREF_RX.test(`combo:${x.id}`)).map((x) => ({ ref: `combo:${x.id}`, name: String(x.name || x.id).slice(0, 40) }));
    const used = store.sets.flatMap((c) => FX_MOMENTS.map((k) => c.fx[k].set)), old = new Set(used.filter((r) => r.startsWith("fx:")));
    for (const ref of old) { let s = null; try { s = E.get("fx", ref.slice(3)); } catch { s = null; } if (!s) continue; const i = all.findIndex((x) => x.ref === `combo:${s.id}`); if (i < 0) continue; if (used.includes(all[i].ref)) all.splice(i + 1, 0, { ...all[i], ref }); else all[i] = { ...all[i], ref }; }
    return all;
  }
  const out = [];
  for (const [kind, icon] of [["fx", "✨"], ["combo", "🧩"]]) { let l = []; try { l = E.list(kind) || []; } catch { l = []; } for (const x of l) if (x && FXREF_RX.test(`${kind}:${x.id}`)) out.push({ ref: `${kind}:${x.id}`, name: `${icon} ${String(x.name || x.id).slice(0, 40)}` }); }
  return out;
}
function playFx(p, ref, at) {
  const E = effects(); if (!E || !ref) return false;
  const [kind, id] = ref.split(":");
  try { E.play(p, { [kind]: id }, { at: { x: at.x, y: at.y, z: at.z, areaId: at.areaId || "Overland" } }); return true; } catch (e) { warnOnce(`fx:${ref}`, `play effect ${ref} failed: ${e && e.message}`); return false; }
}

// ---------------------------------------------------------------------
// ปลาลอย (WorldObject ทุกคนเห็น)
// ---------------------------------------------------------------------
const flights = new Map();   // pid -> { timer, key }
let seq = 0;
function fishRot(cfg, base, extraYaw = 0) { return { pitch: cfg.pitch, yaw: base.yaw + 90 + cfg.yaw + extraYaw, roll: cfg.roll }; }
function placeObj(key, cfg, base, at, areaId, extraYaw = 0) {
  const R = fishRot(cfg, base, extraYaw);
  const o = WorldObject.create(key, modelPath(cfg.model), { x: at.x, y: at.y, z: at.z, yaw: R.yaw, scale: cfg.scale, collision: false, streamRange: 30000 });
  if (!o) return null;
  try { o.rotation = vec(R.pitch, R.yaw, R.roll); } catch (e) { warnOnce("rot", `turn fish failed: ${e && e.message}`); }
  try { if (areaId && areaId !== "Overland" && typeof o.setVirtualWorld === "function") o.setVirtualWorld(0, areaId); } catch { /* ไม่เป็นไร */ }
  return o;
}
function stopFlight(pid) {
  const f = flights.get(pid); if (!f) return;
  clearInterval(f.timer); flights.delete(pid);
  try { WorldObject.destroy(f.key); } catch { /* ไม่มีแล้ว */ }
}
// v1.1.0 บอกเครื่องผู้เล่นว่าถึงช่วงไหน: เล่นเสียงของช่วงนั้น · ถึงมือ = เล่นท่า
function poseOf(cfg) {
  if (cfg.pose === "custom") return cfg.poseClip ? { in: cfg.poseClip, loop: "" } : null;
  const x = POSES.find((q) => q.id === cfg.pose); return x && x.in ? { in: x.in, loop: x.loop || "" } : null;
}
function moment(p, cfg, k) {
  const snd = cfg.sounds[k], d = { k, sound: snd && snd.file ? { file: snd.file, vol: snd.vol } : null };
  if (k === "end") { const ps = poseOf(cfg); if (ps) d.pose = { ...ps, ms: cfg.holdMs }; }
  if (d.sound || d.pose) send(p, "pkflab:moment", d);
}
// เล่นปลาลอย 1 รอบตามค่า cfg จากจุด base · คืน "ok" หรือเหตุที่เล่นไม่ได้
function fly(p, cfg, base, done) {
  if (!hasWO()) return "no WorldObject API";
  stopFlight(p.id);
  const S = toWorld(base, cfg.start), P = toWorld(base, cfg.peak), E = toWorld(base, cfg.end);
  const key = `pkflab_fly_${p.id}_${++seq}`;
  let o = null;
  try { o = placeObj(key, cfg, base, S, base.areaId); } catch (e) { return `create failed: ${e && e.message}`; }
  if (!o) return "create gave nothing";
  const steps = Math.max(4, Math.round(cfg.ms / cfg.stepMs)), linger = Math.round(cfg.holdMs / cfg.stepMs);
  let i = 0, peaked = false, trailAt = 0;
  const area = { areaId: base.areaId };
  moment(p, cfg, "start");
  playFx(p, cfg.fx.start.set, { ...fxAt(base, cfg, "start"), ...area });
  const timer = setInterval(() => {
    i++;
    if (i > steps + linger) { stopFlight(p.id); if (typeof done === "function") done(); return; }
    if (i > steps) return;   // ค้างที่มือ (ระหว่างเล่นท่า)
    if (i === steps) { moment(p, cfg, "end"); playFx(p, cfg.fx.end.set, { ...fxAt(base, cfg, "end"), ...area }); }
    const t = i / steps, k = easeK(t, cfg.ease, cfg.hang), at = curveAt(S, P, E, k);
    if (i === 1) moment(p, cfg, "trail");
    if (!peaked && k >= 0.5) { peaked = true; moment(p, cfg, "peak"); playFx(p, cfg.fx.peak.set, { ...fxAt(base, cfg, "peak"), ...area }); }
    if (cfg.fx.trail.set && i < steps && i * cfg.stepMs >= trailAt) { trailAt = i * cfg.stepMs + cfg.fx.trail.everyMs; playFx(p, cfg.fx.trail.set, { ...offWorld(base, at, cfg.fx.trail.off), ...area }); }
    try { o.position = vec(at.x, at.y, at.z); } catch (e) { warnOnce("move", `move fish failed: ${e && e.message}`); }
    if (cfg.wiggle) {
      const w = Math.sin(t * Math.PI * 8) * cfg.wiggle * (1 - t * 0.6), R = fishRot(cfg, base, w);
      try { o.rotation = vec(R.pitch, R.yaw, R.roll); } catch { /* ไม่เป็นไร */ }
    }
  }, cfg.stepMs);
  flights.set(p.id, { timer, key });
  return "ok";
}

// ---------------------------------------------------------------------
// โหมดปรับในเกม (ลากลูกศร)
// ---------------------------------------------------------------------
const edits = new Map();   // pid -> { base, draft, sel, key, playing }
const previewKey = (pid) => `pkflab_prev_${pid}`;
function showPreview(p, e) {
  if (!hasWO() || e.playing) return;
  try { e.obj = placeObj(e.key, e.draft, e.base, toWorld(e.base, e.draft[anchorOf(e.sel)]), e.base.areaId); } catch (err) { e.obj = null; warnOnce("prev", `preview fish failed: ${err && err.message}`); }
}
function movePreview(p, e) {
  if (!hasWO() || e.playing) return;
  const o = e.obj;
  if (!o) return showPreview(p, e);
  const at = toWorld(e.base, e.draft[anchorOf(e.sel)]), R = fishRot(e.draft, e.base);
  try { o.position = vec(at.x, at.y, at.z); o.rotation = vec(R.pitch, R.yaw, R.roll); } catch { showPreview(p, e); }
}
function dropPreview(e) { e.obj = null; try { WorldObject.destroy(e.key); } catch { /* ไม่มีแล้ว */ } }
const setList = () => store.sets.map((x) => ({ id: x.id, name: x.name, model: x.model, scale: x.scale }));
const poseList = () => POSES.map((x) => ({ id: x.id, label: x.label })).concat([{ id: "custom", label: "พิมพ์ชื่อท่าเอง" }]);
function gizState(e) { return { on: true, base: e.base, cfg: e.draft, sel: e.sel, playing: !!e.playing, models: MODELS, eases: EASES, defaults: DEFAULTS, setId: e.setId, sets: setList(), poses: poseList(), soundFiles: soundFiles(), soundNames: soundNames(), fxSets: fxSets(), effects: !!effects() }; }
function startEdit(p) {
  const at = locOf(p); if (!at) return "อ่านตำแหน่งตัวละครไม่ได้";
  const old = edits.get(p.id); if (old) dropPreview(old);
  const e = { base: { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), yaw: Math.round(at.yaw), areaId: at.areaId }, draft: clean(config), setId: curSet().id, sel: "start", key: previewKey(p.id), playing: false };
  edits.set(p.id, e);
  send(p, "sixski:close", {});
  showPreview(p, e);
  send(p, "pkflab:giz", gizState(e));
  return null;
}
function endEdit(p, reopen) {
  const e = edits.get(p.id); if (!e) return;
  edits.delete(p.id); dropPreview(e); stopFlight(p.id);
  send(p, "pkflab:giz", { on: false });
  if (reopen) send(p, "sixski:reopen", { page: pageDone ? PAGE_ID : "fishing" });
}
const OPS = {
  set(p, e, v) {   // ค่าที่ลาก/เลื่อนในเกม
    const prev = e.draft;
    e.draft = clean({ ...e.draft, ...(v && typeof v === "object" ? v : {}) }, e.draft);
    if (prev.model !== e.draft.model || prev.scale !== e.draft.scale) showPreview(p, e); else movePreview(p, e);
    return false;   // ไม่ต้องส่งหน้าจอกลับ (หน้าจอมีค่าล่าสุดแล้ว)
  },
  sel(p, e, v) { if (!SELS.includes(v)) return false; e.sel = v; movePreview(p, e); return true; },
  model(p, e, v) { if (!MODELS.includes(v)) return false; e.draft = { ...e.draft, model: v }; showPreview(p, e); return true; },
  here(p, e) { const at = locOf(p); if (!at) return false; e.base = { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), yaw: Math.round(at.yaw), areaId: at.areaId }; showPreview(p, e); return true; },
  play(p, e) {
    dropPreview(e); e.playing = true;
    const r = fly(p, e.draft, e.base, () => { const cur = edits.get(p.id); if (cur !== e) return; e.playing = false; showPreview(p, e); send(p, "pkflab:giz", gizState(e)); });
    if (r !== "ok") { e.playing = false; showPreview(p, e); notify(p, `เล่นปลาลอยไม่ได้: ${r}`); }
    return true;
  },
  reset(p, e) { e.draft = clean({ ...DEFAULTS, model: e.draft.model }); showPreview(p, e); return true; },
  save(p, e) {
    const id = setById(e.setId) ? e.setId : nextId(), row = putSet(id, e.draft, setById(id) ? null : "ชุดใหม่");
    pickSet(id); saveNow(); notify(p, `💾 บันทึกชุด "${row.name}" แล้ว`); endEdit(p, true); refreshPage(); return false;
  },
  // v1.1.0 ชุด: เลือกชุดอื่นมาปรับ (ค่าที่ยังไม่บันทึกหาย) · ชุดใหม่ = คัดลอกค่าที่ปรับอยู่ · เปลี่ยนชื่อ · ลบ
  setPick(p, e, v) { const x = setById(v); if (!x) return false; e.setId = x.id; e.draft = cfgOf(x); showPreview(p, e); return true; },
  setNew(p, e, v) {
    if (store.sets.length >= 50) { notify(p, "ชุดเต็มแล้ว (สูงสุด 50 ชุด)"); return false; }
    const id = nextId(), row = putSet(id, e.draft, cleanName(v, `ชุด ${store.sets.length + 1}`));
    e.setId = id; pickSet(id); saveNow(); refreshPage(); notify(p, `＋ สร้างชุด "${row.name}" แล้ว`); return true;
  },
  setRename(p, e, v) { const x = setById(e.setId); if (!x) return false; x.name = cleanName(v, x.name); saveNow(); refreshPage(); return true; },
  setDel(p, e) {
    if (store.sets.length <= 1) { notify(p, "ต้องเหลืออย่างน้อย 1 ชุด"); return false; }
    const i = store.sets.findIndex((x) => x.id === e.setId); if (i < 0) return false;
    const gone = store.sets.splice(i, 1)[0];
    if (store.cur === gone.id) pickSet(store.sets[0].id);
    e.setId = store.cur; e.draft = cfgOf(curSet()); showPreview(p, e); saveNow(); refreshPage();
    notify(p, `🗑 ลบชุด "${gone.name}" แล้ว`); return true;
  },
  fxTry(p, e, v) {
    // v1.3.0 👁 ลองดูของกล่องช่วง = เล่นเสียง + เอฟเฟกต์ของช่วงนั้นพร้อมกัน
    if (!FX_MOMENTS.includes(v)) return false;
    const ref = e.draft.fx[v].set, snd = e.draft.sounds[v];
    if (!ref && !(snd && snd.file)) { notify(p, "ช่วงนี้ยังไม่ได้เลือกเสียงหรือเอฟเฟกต์"); return false; }
    if (snd && snd.file) send(p, "pkflab:moment", { k: v, sound: { file: snd.file, vol: snd.vol } });
    if (ref) {
      if (!effects()) { notify(p, "ไม่พบ Portkey_Effects (ต้อง ensure ก่อน)"); return false; }
      playFx(p, ref, { ...fxAt(e.base, e.draft, v), areaId: e.base.areaId });
    }
    return false;
  },
  pose(p) { const ps = poseOf(edits.get(p.id).draft); if (!ps) { notify(p, "ยังไม่ได้เลือกท่า"); return false; } send(p, "pkflab:moment", { k: "pose", pose: { ...ps, ms: Math.max(1500, edits.get(p.id).draft.holdMs) } }); return false; },
  cancel(p) { endEdit(p, true); return false; },
};
function onClient(name, fn) { Events.onClient(name, (player, raw) => { try { fn(player, parse(raw)); } catch (e) { console.error(`[${RES}] ${name} failed: ${e && e.stack || e}`); } }); }
onClient("pkflab:op", (p, d) => {
  const e = edits.get(p.id); if (!e) return;
  if (!can(p, "lab")) return endEdit(p, false);
  const fn = Object.prototype.hasOwnProperty.call(OPS, d.op) ? OPS[d.op] : null; if (!fn) return;
  if (fn(p, e, d.v) && edits.get(p.id) === e) send(p, "pkflab:giz", gizState(e));
});

// ---------------------------------------------------------------------
// หน้า 🧪 ทดลองปลาลอย
// ---------------------------------------------------------------------
function pageState() { return { version: VERSION, cfg: config, cur: curSet().id, curName: curSet().name, sets: setList(), defaults: DEFAULTS, models: MODELS, poses: poseList(), soundFiles: soundFiles(), soundNames: soundNames(), fxSets: fxSets(), effects: !!effects(), worldObject: hasWO(), path: pathPoints(config, { x: 0, y: 0, z: 0, yaw: 0 }, 12) }; }
const setCur = (c) => putSet(store.cur, c);
const ADMIN = {
  edit(p) { const m = startEdit(p); return m ? { ok: false, msg: m } : { ok: true, msg: "เปิดโหมดปรับในเกมแล้ว" }; },
  play(p) { const at = locOf(p); if (!at) return { ok: false, msg: "อ่านตำแหน่งไม่ได้" }; const r = fly(p, config, at); return r === "ok" ? { ok: true, msg: "▶ ปลาลอยตรงหน้าแล้ว" } : { ok: false, msg: `เล่นไม่ได้: ${r}` }; },
  model(p, d) { if (!MODELS.includes(d.v)) return null; setCur({ ...config, model: d.v }); saveSoon(); return { ok: true }; },
  set(p, d) { if (!d || typeof d.k !== "string" || !["ms", "hang", "ease", "wiggle", "scale", "pitch", "roll", "yaw"].includes(d.k)) return null; setCur({ ...config, [d.k]: d.v }); saveSoon(); return { ok: true }; },
  reset() { setCur(DEFAULTS); saveNow(); return { ok: true, msg: `↩ ชุด "${curSet().name}" กลับเป็นค่าเริ่มต้นแล้ว` }; },
  // v1.5.0 กล่องละช่วงในหน้าแอดมิน: เสียง · ระดับเสียง · เอฟเฟกต์ · ถี่ของช่วงลอย · 👁 ลองดูในเกม
  snd(p, d) {
    if (!FX_MOMENTS.includes(d.k)) return null;
    const f = typeof d.file === "string" ? d.file : null;
    if (f === null || (f !== "" && !((SOUND_RX.test(f) || GSND_RX.test(f)) && soundFiles().includes(f)))) return { ok: false, msg: "ไม่พบไฟล์เสียงนี้ในคลังกลาง" };
    setCur({ ...config, sounds: { ...config.sounds, [d.k]: { ...config.sounds[d.k], file: f } } }); saveSoon();
    return { ok: true, msg: f ? `🔊 ตั้งเสียง ${soundNames()[f] || f} แล้ว` : "🔇 ปิดเสียงช่วงนี้แล้ว" };
  },
  vol(p, d) {
    if (!FX_MOMENTS.includes(d.k)) return null;
    const step = Math.sign(Number(d.d) || 0), cur = config.sounds[d.k].vol;
    const v = Number.isFinite(Number(d.v)) ? Number(d.v) : cur + step * 0.1;
    setCur({ ...config, sounds: { ...config.sounds, [d.k]: { ...config.sounds[d.k], vol: Math.round(Math.max(0, Math.min(1, v)) * 10) / 10 } } }); saveSoon();
    return { ok: true };
  },
  fx(p, d) {
    if (!FX_MOMENTS.includes(d.k)) return null;
    const r = typeof d.set === "string" ? d.set : null;
    if (r === null || (r !== "" && !fxSets().some((x) => x.ref === r))) return { ok: false, msg: "ไม่พบชุดเอฟเฟกต์นี้" };
    setCur({ ...config, fx: { ...config.fx, [d.k]: { ...config.fx[d.k], set: r } } }); saveSoon();
    return { ok: true, msg: r ? "✨ ตั้งเอฟเฟกต์แล้ว" : "ปิดเอฟเฟกต์ช่วงนี้แล้ว" };
  },
  every(p, d) {
    const cur = config.fx.trail.everyMs, v = Number.isFinite(Number(d.v)) ? Number(d.v) : cur + Math.sign(Number(d.d) || 0) * 100;
    setCur({ ...config, fx: { ...config.fx, trail: { ...config.fx.trail, everyMs: Math.round(Math.max(100, Math.min(3000, v))) } } }); saveSoon();
    return { ok: true };
  },
  try(p, d) {
    if (!FX_MOMENTS.includes(d.k)) return null;
    const snd = config.sounds[d.k], ref = config.fx[d.k].set;
    if (!snd.file && !ref) return { ok: false, msg: "ช่วงนี้ยังไม่ได้เลือกเสียงหรือเอฟเฟกต์" };
    if (snd.file) send(p, "pkflab:moment", { k: d.k, sound: { file: snd.file, vol: snd.vol } });
    if (ref) {
      if (!effects()) return { ok: false, msg: "ไม่พบ Portkey_Effects (ต้อง ensure ก่อน)" };
      const at = locOf(p); if (!at) return { ok: false, msg: "อ่านตำแหน่งไม่ได้" };
      playFx(p, ref, { ...fxAt(at, config, d.k), areaId: at.areaId });
    }
    return { ok: true, msg: "👁 เล่นในเกมตรงหน้าคุณแล้ว" };
  },
  pick(p, d) { if (!pickSet(d.id)) return null; saveSoon(); return { ok: true, msg: `เลือกชุด "${curSet().name}" แล้ว` }; },
};
function registerPerms() {
  if (permsDone) return;
  const H = host(); if (!H || typeof H.registerPerms !== "function") return;
  try { H.registerPerms(RES, [["lab", "หน้า 🧪 ทดลองปลาลอย: ปรับทางปลาเด้งในเกม (+ /fishlab /fishlabplay)"]]); permsDone = true; } catch (e) { warnOnce("perms", `registerPerms failed: ${e && e.message}`); }
}
function labAct(p, type, data) {
  if (!can(p, "lab")) return { ok: false, msg: "คุณไม่มีสิทธิ์ (ยศต้องมี ทดลองปลาลอย › lab)" };
  const fn = Object.prototype.hasOwnProperty.call(ADMIN, type) ? ADMIN[type] : null; if (!fn) return null;
  const r = fn(p, data && typeof data === "object" ? data : {});
  refreshPage();
  return r;
}
function dropOwnPage() { if (!pageDone) return; try { const H = host(); if (H && typeof H.unregisterPage === "function") H.unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } pageDone = false; }
function registerPage() {
  if (fishingHasTab()) return dropOwnPage();
  if (pageDone) return;
  const H = host(); if (!H || typeof H.registerPage !== "function") return;
  try {
    pageDone = !!H.registerPage({
      id: PAGE_ID, name: "🧪 ทดลองปลาลอย", resource: RES, script: `/${RES}/ui/admin-page.js`, style: `/${RES}/ui/admin-page.css`,
      show: (p) => can(p, "lab"), state: pageState,
      act: labAct,
    });
  } catch (e) { warnOnce("page", `registerPage failed: ${e && e.message}`); }
}
function forgetHost() { hostApi = null; permsDone = false; pageDone = false; }
registerPerms(); registerPage();
const regTimer = setInterval(() => { registerPerms(); registerPage(); }, 5000);

// ---------------------------------------------------------------------
// คำสั่งแชท
// ---------------------------------------------------------------------
function checkLines(p) {
  const c = config, e = edits.get(p.id);
  const pt = (q) => `f ${q.f} r ${q.r} u ${q.u}`;
  return [
    `[FishLab] Portkey_FishLab v${VERSION}`,
    `[FishLab] Admin (sixski-admin): ${host() ? "OK" : "MISSING"} - page: ${pageDone ? "OK" : "NO"} - you can use it: ${can(p, "lab") ? "YES" : "NO"}`,
    `[FishLab] WorldObject: ${hasWO() ? "OK" : "MISSING"} - Position: ${locOf(p) ? "OK" : "NO"}`,
    `[FishLab] Fish ${c.model} scale ${c.scale} - turn pitch ${c.pitch} roll ${c.roll} yaw ${c.yaw}`,
    `[FishLab] Water ${pt(c.start)} | Peak ${pt(c.peak)} | Hand ${pt(c.end)}`,
    `[FishLab] Time ${r1(c.ms / 1000)}s - speed ${c.ease} - hang ${c.hang} - wiggle ${c.wiggle} - steps ${c.stepMs}ms`,
    `[FishLab] Sets: ${store.sets.length} - current ${curSet().id} (#${store.sets.indexOf(curSet()) + 1})`,
    `[FishLab] Hand pose: ${c.pose || "none"}${c.pose === "custom" ? ` ${c.poseClip ? "set" : "EMPTY"}` : ""} - hold ${r1(c.holdMs / 1000)}s`,
    `[FishLab] Sound library (Portkey_Effects): ${soundFiles().length} files - water ${c.sounds.start.file || "-"} | peak ${c.sounds.peak.file || "-"} | trail ${c.sounds.trail.file || "-"} | hand ${c.sounds.end.file || "-"}`,
    `[FishLab] Effects (Portkey_Effects): ${effects() ? `OK - ${fxSets().length} sets` : "MISSING"} - water ${c.fx.start.set || "-"} | peak ${c.fx.peak.set || "-"} | trail ${c.fx.trail.set || "-"} every ${c.fx.trail.everyMs}ms | hand ${c.fx.end.set || "-"}`,
    `[FishLab] Edit mode: ${e ? `ON (point ${e.sel}, set ${e.setId})` : "off"} - flying: ${flights.has(p.id) ? "YES" : "no"}`,
  ];
}
Events.on("chatCommand", (player, message, command) => {
  const cmd = String(command || "").toLowerCase().replace(/^\//, "");
  if (!["fishlab", "fishlabplay", "fishlabcheck"].includes(cmd)) return;
  if (cmd === "fishlabcheck") { for (const l of checkLines(player)) chat(player, l); return; }
  if (!can(player, "lab")) return chat(player, "[FishLab] No permission (rank needs Portkey_FishLab > lab)");
  if (cmd === "fishlab") { const m = startEdit(player); if (m) chat(player, "[FishLab] Cannot start: position not ready"); return; }
  const at = locOf(player); if (!at) return chat(player, "[FishLab] Position not ready");
  const r = fly(player, config, at);
  chat(player, r === "ok" ? "[FishLab] Fish leap played in front of you" : `[FishLab] Cannot play: ${r}`);
});

// ---------------------------------------------------------------------
// ออก / หยุด resource
// ---------------------------------------------------------------------
function playerGone(p) { const e = edits.get(p && p.id); if (e) { edits.delete(p.id); dropPreview(e); } stopFlight(p && p.id); }
Events.on("playerLeave", playerGone);
Events.on("playerDisconnect", playerGone);
Events.on("resourceStart", (name) => { if (name === EFFECTS) fxApi = null; if (name === FISHING) setTimeout(registerPage, 500); if (name === HOST) { forgetHost(); setTimeout(() => { registerPerms(); registerPage(); }, 500); } });
Events.on("resourceStop", (name) => {
  if (name === EFFECTS) { fxApi = null; return; }
  if (name === HOST) return forgetHost();
  if (name === FISHING) { setTimeout(registerPage, 300); return; } // ตกปลาหยุด = ลงหน้าแยกกลับมา
  if (name !== RES) return;
  clearInterval(regTimer);
  if (saveTimer) saveNow();
  for (const [pid, e] of edits) { dropPreview(e); try { const p = (PlayerManager.getAll() || []).find((x) => x.id === pid); if (p) send(p, "pkflab:giz", { on: false }); } catch { /* ไม่เป็นไร */ } }
  edits.clear();
  for (const pid of [...flights.keys()]) stopFlight(pid);
  try { const H = host(); if (H && typeof H.unregisterPage === "function") H.unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
});

Exports.register("api", {
  version: VERSION,
  config: (idOrName) => { const x = idOrName == null ? curSet() : store.sets.find((q) => q.id === idOrName || q.name === idOrName); return x ? JSON.parse(JSON.stringify(cfgOf(x))) : null; },
  sets: () => JSON.parse(JSON.stringify(store.sets)),
  pose: (idOrName) => { const x = idOrName == null ? curSet() : store.sets.find((q) => q.id === idOrName || q.name === idOrName); return x ? poseOf(cfgOf(x)) : null; },
  modelPath: (m) => modelPath(MODELS.includes(m) ? m : config.model),
  // v1.5.0 แท็บ 🧪 ปลาลอย ในหน้า 🎣 ตกปลา (Portkey_Fishing 1.14+)
  labPage: { show: (p) => can(p, "lab"), state: () => pageState(), act: (p, type, data) => labAct(p, type, data) },
  pathAt: (base, t) => { const b = { yaw: 0, ...base }; const S = toWorld(b, config.start), P = toWorld(b, config.peak), E = toWorld(b, config.end); return curveAt(S, P, E, easeK(num(t, 0, 1, 0), config.ease, config.hang)); },
});
console.log(`[${RES}] v${VERSION} ready`);
