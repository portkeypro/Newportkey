// =====================================================================
// Portkey_FishLab (ฝั่งเซิร์ฟเวอร์)  v1.0.0 — ตัวทดลองปลาลอย (แยกจาก Portkey_Fishing)
// - ปรับทางที่ปลาเด้งจากน้ำมาถึงมือ ในเกม แบบลากลูกศรเหมือนตั้งบัวรดน้ำของ Portkey_Farm
//   3 จุด: 💧 โผล่จากน้ำ · ⛰ จุดสูงสุด · ✋ ถึงมือ (นับจากตัวผู้เล่น + ทิศที่หัน = ทิศน้ำ)
//   ทางลอย = เส้นโค้งที่ผ่านทั้ง 3 จุด · ปลาตัวอย่างค้างอยู่ที่จุดที่เลือก (หมุน/ย่อขยายได้)
// - หน้า 🧪 ทดลองปลาลอย ในเมนู ADMIN (sixski-admin) · สิทธิ์ Portkey_FishLab › lab
// - คำสั่งแชท (อังกฤษ เพราะแชทเกมไม่มีฟอนต์ไทย): /fishlab /fishlabplay /fishlabcheck
// - ไม่แตะ Portkey_Fishing · ค่าที่ปรับเก็บแยกที่ data\Portkey_FishLab\config.json
//   ระบบอื่นอ่านค่าได้: Exports.get("Portkey_FishLab", "api").config()
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "Portkey_FishLab";
const VERSION = "1.0.0";
const HOST = "sixski-admin";
const PAGE_ID = "fishlab";
const TROLL_FISH = "/Game/Environment/Troll_Camps/Static_Meshes/SM_Troll_Camp_Fish_";
const MODELS = ["A", "B", "C"];
const modelPath = (m) => `${TROLL_FISH}${m}.SM_Troll_Camp_Fish_${m}`;
const POINTS = ["start", "peak", "end"];
const EASES = ["line", "slow", "hang"];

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
  };
}
let config = clean(readJson(CONFIG_FILE, null) || {});
let saveTimer = null;
function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400); }
function saveNow() { clearTimeout(saveTimer); saveTimer = null; try { writeJson(CONFIG_FILE, config); } catch (e) { console.error(`[${RES}] save config failed: ${e.message}`); } }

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
function refreshPage() { const H = host(); try { if (H && typeof H.refreshPage === "function") H.refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } }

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
// เล่นปลาลอย 1 รอบตามค่า cfg จากจุด base · คืน "ok" หรือเหตุที่เล่นไม่ได้
function fly(p, cfg, base, done) {
  if (!hasWO()) return "no WorldObject API";
  stopFlight(p.id);
  const S = toWorld(base, cfg.start), P = toWorld(base, cfg.peak), E = toWorld(base, cfg.end);
  const key = `pkflab_fly_${p.id}_${++seq}`;
  let o = null;
  try { o = placeObj(key, cfg, base, S, base.areaId); } catch (e) { return `create failed: ${e && e.message}`; }
  if (!o) return "create gave nothing";
  const steps = Math.max(4, Math.round(cfg.ms / cfg.stepMs)), linger = Math.round(600 / cfg.stepMs);
  let i = 0;
  const timer = setInterval(() => {
    i++;
    if (i > steps + linger) { stopFlight(p.id); if (typeof done === "function") done(); return; }
    if (i > steps) return;   // ค้างที่มือครู่หนึ่ง
    const t = i / steps, at = curveAt(S, P, E, easeK(t, cfg.ease, cfg.hang));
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
  try { e.obj = placeObj(e.key, e.draft, e.base, toWorld(e.base, e.draft[e.sel]), e.base.areaId); } catch (err) { e.obj = null; warnOnce("prev", `preview fish failed: ${err && err.message}`); }
}
function movePreview(p, e) {
  if (!hasWO() || e.playing) return;
  const o = e.obj;
  if (!o) return showPreview(p, e);
  const at = toWorld(e.base, e.draft[e.sel]), R = fishRot(e.draft, e.base);
  try { o.position = vec(at.x, at.y, at.z); o.rotation = vec(R.pitch, R.yaw, R.roll); } catch { showPreview(p, e); }
}
function dropPreview(e) { e.obj = null; try { WorldObject.destroy(e.key); } catch { /* ไม่มีแล้ว */ } }
function gizState(e) { return { on: true, base: e.base, cfg: e.draft, sel: e.sel, playing: !!e.playing, models: MODELS, eases: EASES, defaults: DEFAULTS }; }
function startEdit(p) {
  const at = locOf(p); if (!at) return "อ่านตำแหน่งตัวละครไม่ได้";
  const old = edits.get(p.id); if (old) dropPreview(old);
  const e = { base: { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), yaw: Math.round(at.yaw), areaId: at.areaId }, draft: clean(config), sel: "start", key: previewKey(p.id), playing: false };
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
  if (reopen) send(p, "sixski:reopen", { page: PAGE_ID });
}
const OPS = {
  set(p, e, v) {   // ค่าที่ลาก/เลื่อนในเกม
    const prev = e.draft;
    e.draft = clean({ ...e.draft, ...(v && typeof v === "object" ? v : {}) }, e.draft);
    if (prev.model !== e.draft.model || prev.scale !== e.draft.scale) showPreview(p, e); else movePreview(p, e);
    return false;   // ไม่ต้องส่งหน้าจอกลับ (หน้าจอมีค่าล่าสุดแล้ว)
  },
  sel(p, e, v) { if (!POINTS.includes(v)) return false; e.sel = v; movePreview(p, e); return true; },
  model(p, e, v) { if (!MODELS.includes(v)) return false; e.draft = { ...e.draft, model: v }; showPreview(p, e); return true; },
  here(p, e) { const at = locOf(p); if (!at) return false; e.base = { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), yaw: Math.round(at.yaw), areaId: at.areaId }; showPreview(p, e); return true; },
  play(p, e) {
    dropPreview(e); e.playing = true;
    const r = fly(p, e.draft, e.base, () => { const cur = edits.get(p.id); if (cur !== e) return; e.playing = false; showPreview(p, e); send(p, "pkflab:giz", gizState(e)); });
    if (r !== "ok") { e.playing = false; showPreview(p, e); notify(p, `เล่นปลาลอยไม่ได้: ${r}`); }
    return true;
  },
  reset(p, e) { e.draft = clean({ ...DEFAULTS, model: e.draft.model }); showPreview(p, e); return true; },
  save(p, e) { config = clean(e.draft); saveNow(); notify(p, "💾 บันทึกค่าปลาลอยแล้ว"); endEdit(p, true); refreshPage(); return false; },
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
function pageState() { return { version: VERSION, cfg: config, defaults: DEFAULTS, models: MODELS, worldObject: hasWO(), path: pathPoints(config, { x: 0, y: 0, z: 0, yaw: 0 }, 12) }; }
const ADMIN = {
  edit(p) { const m = startEdit(p); return m ? { ok: false, msg: m } : { ok: true, msg: "เปิดโหมดปรับในเกมแล้ว" }; },
  play(p) { const at = locOf(p); if (!at) return { ok: false, msg: "อ่านตำแหน่งไม่ได้" }; const r = fly(p, config, at); return r === "ok" ? { ok: true, msg: "▶ ปลาลอยตรงหน้าแล้ว" } : { ok: false, msg: `เล่นไม่ได้: ${r}` }; },
  model(p, d) { if (!MODELS.includes(d.v)) return null; config = clean({ ...config, model: d.v }); saveSoon(); return { ok: true }; },
  set(p, d) { if (!d || typeof d.k !== "string" || !["ms", "hang", "ease", "wiggle", "scale", "pitch", "roll", "yaw"].includes(d.k)) return null; config = clean({ ...config, [d.k]: d.v }); saveSoon(); return { ok: true }; },
  reset() { config = clean(DEFAULTS); saveNow(); return { ok: true, msg: "↩ กลับเป็นค่าเริ่มต้นแล้ว" }; },
};
function registerPerms() {
  if (permsDone) return;
  const H = host(); if (!H || typeof H.registerPerms !== "function") return;
  try { H.registerPerms(RES, [["lab", "หน้า 🧪 ทดลองปลาลอย: ปรับทางปลาเด้งในเกม (+ /fishlab /fishlabplay)"]]); permsDone = true; } catch (e) { warnOnce("perms", `registerPerms failed: ${e && e.message}`); }
}
function registerPage() {
  if (pageDone) return;
  const H = host(); if (!H || typeof H.registerPage !== "function") return;
  try {
    pageDone = !!H.registerPage({
      id: PAGE_ID, name: "🧪 ทดลองปลาลอย", resource: RES, script: `/${RES}/ui/admin-page.js`, style: `/${RES}/ui/admin-page.css`,
      show: (p) => can(p, "lab"), state: pageState,
      act(p, type, data) {
        if (!can(p, "lab")) return { ok: false, msg: "คุณไม่มีสิทธิ์ (ยศต้องมี ทดลองปลาลอย › lab)" };
        const fn = Object.prototype.hasOwnProperty.call(ADMIN, type) ? ADMIN[type] : null; if (!fn) return null;
        const r = fn(p, data && typeof data === "object" ? data : {});
        refreshPage();
        return r;
      },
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
    `[FishLab] Edit mode: ${e ? `ON (point ${e.sel})` : "off"} - flying: ${flights.has(p.id) ? "YES" : "no"}`,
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
Events.on("resourceStart", (name) => { if (name === HOST) { forgetHost(); setTimeout(() => { registerPerms(); registerPage(); }, 500); } });
Events.on("resourceStop", (name) => {
  if (name === HOST) return forgetHost();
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
  config: () => JSON.parse(JSON.stringify(config)),
  modelPath: (m) => modelPath(MODELS.includes(m) ? m : config.model),
  pathAt: (base, t) => { const b = { yaw: 0, ...base }; const S = toWorld(b, config.start), P = toWorld(b, config.peak), E = toWorld(b, config.end); return curveAt(S, P, E, easeK(num(t, 0, 1, 0), config.ease, config.hang)); },
});
console.log(`[${RES}] v${VERSION} ready`);
