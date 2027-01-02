// =====================================================================
// Portkey_Props (ฝั่งผู้เล่น)  v1.25.0
// - v1.11.0 kind "seat" = ปรับที่นั่ง: แกนตามทิศที่นั่งหัน + วงหมุนวงเดียวพร้อมกัน ตัวละครที่นั่งอยู่ขยับตาม (seats.js)
// โหมดจัดวางพร็อพของแอดมิน: gizmo ในโลก (เส้นแกน X/Y/Z + วงหมุน 3 วง) ลากด้วยเมาส์
// - หน้าเว็บใสทั้งจอ (ui/gizmo.html) รับเมาส์/ปุ่ม แล้วส่งมาที่นี่
// - ระหว่างจัดวาง ตัวละครเดินไม่ได้
// - v1.0.1 กล้องจัดวาง: กล้องหลุดจากตัวละครไปมองพร็อพ (คลิกขวาลาก = หมุนรอบ, ล้อเมาส์ = ซูม)
// - v1.0.1 โหมด 👁 ดูตัวอย่าง: กล้องหมุนรอบพร็อพช้า ๆ เปลี่ยนชิ้นก่อน/ถัดไปได้
// =====================================================================

const RES = "Portkey_Props";
const UI = `fw://resources/${RES}/ui/gizmo.html`;

let ed = null;          // โหมดจัดวางที่เปิดอยู่
let lineMode = 0;       // 0 = ยังไม่รู้, 1 = { start, end }, 2 = { from, to } (ชื่อช่องของเส้นใน Shapes)
const SHAPE_PREFIX = `${RES}:g:`;

function parse(p) { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } }
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrapDeg = (d) => { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; };
const roundTo = (v, step) => (step > 0 ? Math.round(v / step) * step : v);
const r2 = (v) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------------
// จอ / กล้อง / แปลงตำแหน่งในโลกเป็นพิกเซลบนจอ
// ---------------------------------------------------------------------
function screenSize() {
  try { const s = Web.getScreenSize(); if (s && s.width) return { W: s.width, H: s.height }; } catch { /* ค่าเริ่มต้น */ }
  return { W: 1920, H: 1080 };
}
function camInfo() {
  if (ed && ed.orbit && ed.orbit.on && ed.orbit.pose) return { position: ed.orbit.pose.position, rotation: ed.orbit.pose.rotation, lens: { fov: ORBIT_FOV } };
  try { return Camera.capture(); } catch { return null; }
}
let useNativeProject = true;
function project(p, cam, scr) {
  if (useNativeProject) {
    try {
      if (typeof Camera.worldToScreen === "function") {
        const f = Camera.worldToScreen(p);
        if (f === null) return null;
        if (f && Number.isFinite(f.x)) return { x: f.x * scr.W, y: f.y * scr.H };
      } else useNativeProject = false;
    } catch { useNativeProject = false; }
  }
  // สำรอง: คำนวณเองจากตำแหน่ง/มุมกล้อง (แบบเดียวกับป้ายของ Portkey_Farm)
  if (!cam || !cam.position || !cam.rotation) return null;
  const RAD = Math.PI / 180;
  const yaw = cam.rotation.yaw * RAD, pitch = cam.rotation.pitch * RAD;
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const fwd = { x: cp * cy, y: cp * sy, z: sp }, right = { x: -sy, y: cy, z: 0 }, up = { x: -sp * cy, y: -sp * sy, z: cp };
  const d = { x: p.x - cam.position.x, y: p.y - cam.position.y, z: p.z - cam.position.z };
  const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z;
  if (depth < 5) return null;
  const focal = (scr.W / 2) / Math.tan((((cam.lens && cam.lens.fov) || 90) * RAD) / 2);
  return { x: scr.W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth, y: scr.H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth };
}
function distToSeg(m, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y, len2 = vx * vx + vy * vy;
  let t = len2 > 0 ? ((m.x - a.x) * vx + (m.y - a.y) * vy) / len2 : 0;
  t = clamp(t, 0, 1);
  return Math.hypot(m.x - (a.x + vx * t), m.y - (a.y + vy * t));
}

// ---------------------------------------------------------------------
// รูปร่างของ gizmo
// ---------------------------------------------------------------------
const AXES = {
  x: { dir: { x: 1, y: 0, z: 0 }, color: { r: 1, g: 0.15, b: 0.15, a: 1 } },
  y: { dir: { x: 0, y: 1, z: 0 }, color: { r: 0.2, g: 1, b: 0.25, a: 1 } },
  z: { dir: { x: 0, y: 0, z: 1 }, color: { r: 0.25, g: 0.45, b: 1, a: 1 } },
};
// วงหมุน: yaw หมุนรอบแกน Z (น้ำเงิน) / pitch รอบแกน Y (เขียว) / roll รอบแกน X (แดง)
const RINGS = { yaw: "z", pitch: "y", roll: "x" };
const isSeat = () => !!ed && ed.kind === "seat";
// v1.25.0 kind "ext" = resource อื่นยืมตัวลาก: ตำแหน่งเทียบกับกรอบ (frame) ของเขา แกนหันตามกรอบ ส่งผลกลับทางอีเวนต์ ed.ext
const isExt = () => !!ed && ed.kind === "ext";
/** ตำแหน่งในโลกของชิ้นที่ปรับ */
function wpose() {
  const f = ed.frame, p = ed.pose; if (!f) return p;
  const a = (f.yaw * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return { ...p, x: f.x + p.x * c - p.y * s, y: f.y + p.x * s + p.y * c, z: f.z + p.z, yaw: wrapDeg(f.yaw + p.yaw) };
}
// ที่นั่ง: หน้า/ขวา ตามทิศที่นั่งหัน · พร็อพ: แกนโลก
function axisDir(ax) {
  if ((!isSeat() && !isExt()) || ax === "z") return AXES[ax].dir;
  const a = ((isExt() ? ed.frame.yaw : ed.pose.yaw) * Math.PI) / 180;
  return ax === "x" ? { x: Math.cos(a), y: Math.sin(a), z: 0 } : { x: -Math.sin(a), y: Math.cos(a), z: 0 };
}
const axesOn = () => isSeat() || ed.mode === "move";
const ringsOn = () => (isSeat() ? [["yaw", "z"]] : ed.mode === "move" ? [] : isExt() ? [["yaw", "z"]] : Object.entries(RINGS));
const HOVER = { r: 1, g: 0.9, b: 0.1, a: 1 };
const RING_SEG = 28;
const live = new Map(); // key -> JSON ล่าสุด

function lineOpts(a, b, color, thickness) {
  return lineMode === 2 ? { type: "line", from: a, to: b, color, thickness } : { type: "line", start: a, end: b, color, thickness };
}
function shapeSet(key, opts) {
  const k = SHAPE_PREFIX + key;
  const js = JSON.stringify(opts);
  if (live.get(k) === js) return;
  try {
    if (live.has(k) && typeof Shapes.update === "function") { const { type, ...rest } = opts; Shapes.update(k, rest); }
    else Shapes.create(k, opts);
    live.set(k, js);
  } catch (e) {
    // ครั้งแรกที่วาดเส้น: ลองชื่อช่องอีกแบบ
    if (opts.type === "line" && lineMode !== 2) {
      lineMode = 2;
      const alt = lineOpts(opts.start, opts.end, opts.color, opts.thickness);
      try { Shapes.create(k, alt); live.set(k, JSON.stringify(alt)); return; } catch (e2) { console.warn(`[${RES}] line shape failed`, e2); }
    } else console.warn(`[${RES}] shape ${key} failed`, e);
  }
}
function line(key, a, b, color, thickness) { if (!lineMode) lineMode = 1; shapeSet(key, lineOpts(a, b, color, thickness)); }
function clearShapes(prefix) {
  for (const k of [...live.keys()]) {
    if (prefix && !k.startsWith(SHAPE_PREFIX + prefix)) continue;
    try { Shapes.destroy(k); } catch { /* ไม่เป็นไร */ }
    live.delete(k);
  }
}

function gizmoSize(cam) {
  if (!ed || !cam || !cam.position) return 80;
  const p = wpose();
  return clamp(Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z) * 0.16, 25, 450);
}
const add = (p, d, s) => ({ x: p.x + d.x * s, y: p.y + d.y * s, z: p.z + d.z * s });
// v1.0.1 ตัวจับลอยเหนือจุดหมุนของพร็อพ (ไม่จมพื้น) แต่พร็อพยังหมุนรอบจุดเดิม
const gcenter = (L) => { const p = wpose(); return { x: p.x, y: p.y, z: p.z + (L || ed.L || 80) * 0.9 }; };
// จุดบนวงหมุนรอบแกน axis
function ringPoint(c, axis, R, t) {
  const cs = Math.cos(t) * R, sn = Math.sin(t) * R;
  if (axis === "z") return { x: c.x + cs, y: c.y + sn, z: c.z };
  if (axis === "y") return { x: c.x + cs, y: c.y, z: c.z + sn };
  return { x: c.x, y: c.y + cs, z: c.z + sn };
}

function draw() {
  if (!ed || ed.kind === "preview") return;
  const cam = camInfo();
  const L = gizmoSize(cam);
  ed.L = L;
  const c = gcenter(L);
  const wp = wpose(), base = { x: wp.x, y: wp.y, z: wp.z };
  const thick = clamp(L * 0.05, 2, 14);
  // จุดหมุนจริงของพร็อพ (กล่องเล็ก) + เส้นโยงขึ้นไปหาตัวจับ
  if (!isSeat()) shapeSet("pivot", { type: "box", center: base, size: { x: thick * 2.5, y: thick * 2.5, z: thick * 2.5 }, yaw: wp.yaw, color: { r: 1, g: 1, b: 1, a: 1 }, fill: { r: 1, g: 1, b: 1, a: 0.5 }, thickness: 2 });
  if (!isSeat()) line("stem", base, c, { r: 1, g: 1, b: 1, a: 0.6 }, Math.max(1.5, thick * 0.4));
  shapeSet("hub", { type: "sphere", center: c, radius: thick * 1.6, color: { r: 1, g: 1, b: 1, a: 1 }, fill: { r: 1, g: 1, b: 1, a: 0.7 }, thickness: 1, segments: 12 });
  if (axesOn()) {
    for (const [ax, def] of Object.entries(AXES)) {
      const hot = ed.hover === ax || (ed.drag && ed.drag.axis === ax);
      const color = hot ? HOVER : def.color;
      const tip = add(c, axisDir(ax), L);
      line(`ax:${ax}`, c, tip, color, hot ? thick * 1.6 : thick);
      shapeSet(`tip:${ax}`, { type: "sphere", center: tip, radius: thick * 2.2, color, fill: { ...color, a: 0.85 }, thickness: 1, segments: 12 });
    }
  }
  if (ringsOn().length) {
    const R = L * 0.85;
    for (const [field, ax] of ringsOn()) {
      const hot = ed.hover === field || (ed.drag && ed.drag.ring === field);
      const color = hot ? HOVER : AXES[ax].color;
      for (let i = 0; i < RING_SEG; i++) {
        const a = ringPoint(c, ax, R, (i / RING_SEG) * Math.PI * 2), b = ringPoint(c, ax, R, ((i + 1) / RING_SEG) * Math.PI * 2);
        line(`ring:${field}:${i}`, a, b, color, hot ? thick * 1.4 : thick * 0.8);
      }
    }
  }
}

// ---------------------------------------------------------------------
// เมาส์: ชี้ / ลาก
// ---------------------------------------------------------------------
function pick(m) {
  const cam = camInfo(), scr = screenSize();
  const L = ed.L || gizmoSize(cam);
  const c = gcenter(L);
  const c2 = project(c, cam, scr);
  if (!c2) return null;
  let best = null, bestD = 14;
  if (axesOn()) {
    for (const ax of Object.keys(AXES)) {
      const t2 = project(add(c, axisDir(ax), L), cam, scr); if (!t2) continue;
      const d = Math.min(distToSeg(m, c2, t2), Math.hypot(m.x - t2.x, m.y - t2.y) - 4);
      if (d < bestD) { bestD = d; best = ax; }
    }
  }
  if (ringsOn().length) {
    const R = L * 0.85;
    for (const [field, ax] of ringsOn()) {
      let prev = null;
      for (let i = 0; i <= RING_SEG; i++) {
        const p2 = project(ringPoint(c, ax, R, (i / RING_SEG) * Math.PI * 2), cam, scr);
        if (p2 && prev) { const d = distToSeg(m, prev, p2); if (d < bestD) { bestD = d; best = field; ed.grabT = ((i - 0.5) / RING_SEG) * Math.PI * 2; } }
        prev = p2;
      }
    }
  }
  return best;
}

function beginDrag(m, fine) {
  const hit = pick(m);
  if (!hit) return;
  const cam = camInfo(), scr = screenSize();
  const c = gcenter();
  const c2 = project(c, cam, scr);
  if (!c2) return;
  if (AXES[hit]) {
    const dir = axisDir(hit), t2 = project(add(c, dir, ed.L), cam, scr);
    if (!t2) return;
    ed.drag = { axis: hit, dir, m0: m, start: { ...ed.pose }, v: { x: t2.x - c2.x, y: t2.y - c2.y }, L: ed.L };
  } else {
    // ลากตามแนวสัมผัสของวงตรงจุดที่จับ: ลากไปทางที่วงวิ่ง = หมุนบวก
    const ax = RINGS[hit], R = ed.L * 0.85, t = ed.grabT || 0, eps = 0.05;
    const a2 = project(ringPoint(c, ax, R, t), cam, scr), b2 = project(ringPoint(c, ax, R, t + eps), cam, scr);
    if (!a2 || !b2) return;
    const tx = b2.x - a2.x, ty = b2.y - a2.y, len = Math.hypot(tx, ty);
    if (len < 0.01) return;
    ed.drag = { ring: hit, m0: m, start: { ...ed.pose }, tan: { x: tx / len, y: ty / len }, pxPerRad: Math.max(20, len / eps) };
  }
  ed.fine = !!fine;
  draw();
}
function dragTo(m, fine) {
  const d = ed.drag;
  if (!d) return;
  if (d.axis) {
    const len2 = d.v.x * d.v.x + d.v.y * d.v.y;
    if (len2 < 4) return;
    const t = (((m.x - d.m0.x) * d.v.x + (m.y - d.m0.y) * d.v.y) / len2) * d.L;
    const step = ed.moveStep / (fine ? ed.fineDiv : 1);
    const dist = roundTo(t, step);
    const dir = isExt() ? AXES[d.axis].dir : d.dir;   // กรอบของ resource อื่น: ค่าที่เก็บเป็นค่าในกรอบ
    ed.pose = { ...ed.pose, x: r2(d.start.x + dir.x * dist), y: r2(d.start.y + dir.y * dist), z: r2(d.start.z + dir.z * dist) };
  } else {
    const along = (m.x - d.m0.x) * d.tan.x + (m.y - d.m0.y) * d.tan.y;
    const deg = (along / d.pxPerRad) * (180 / Math.PI);
    const step = ed.rotStep / (fine ? ed.fineDiv : 1);
    ed.pose = { ...ed.pose, [d.ring]: r2(wrapDeg(d.start[d.ring] + roundTo(deg, step))) };
  }
  changed();
}
function endDrag() {
  if (!ed || !ed.drag) return;
  ed.drag = null;
  pushPose(true);
  draw();
}

// ---------------------------------------------------------------------
// ส่งตำแหน่งให้เซิร์ฟ (เลื่อนพร็อพจริงให้ทุกคนเห็น) และให้หน้าแผง
// ---------------------------------------------------------------------
function pushPose(force) {
  if (!ed) return;
  const now = Date.now();
  if (!force && now - ed.sentAt < 80) { ed.dirty = true; return; }
  ed.sentAt = now; ed.dirty = false;
  if (isExt()) extOut("pose"); else Events.emitServer("pkprops:pose", ed.pose);
}
const extOut = (name) => { try { Events.emit(ed.ext, JSON.stringify({ op: name, tab: ed.tab, pose: ed.pose })); } catch { /* ปลายทางปิดไปแล้ว */ } };
function panel() {
  if (!ed || ed.view === null || !ed.ready) return;
  Web.emit(ed.view, "g:state", { pose: ed.pose, mode: ed.mode, moveStep: ed.moveStep, rotStep: ed.rotStep, hover: ed.hover || "", drag: !!ed.drag, cam: !!ed.camLook,
    orbit: !!(ed.orbit && ed.orbit.on), kind: ed.kind, name: ed.name, index: ed.index, total: ed.total, ok: ed.ok !== false, flag: ed.flag || 0 });
}
const seatLive = () => { if (isSeat()) Events.emit("pkprops:seatlive", JSON.stringify({ x: ed.pose.x, y: ed.pose.y, z: ed.pose.z, yaw: ed.pose.yaw })); };
function changed() { pushPose(false); seatLive(); panel(); draw(); }

// ---------------------------------------------------------------------
// 📷 กล้องจัดวาง (v1.0.1): กล้องหลุดจากตัวละคร หมุนรอบพร็อพ
// ---------------------------------------------------------------------
const ORBIT_FOV = 75;
function orbitTarget() {
  const p = wpose();
  return { x: p.x, y: p.y, z: p.z + (ed.kind === "preview" ? 60 : (ed.L || 80) * 0.5) };
}
function orbitPose() {
  const o = ed.orbit, t = orbitTarget(), R = Math.PI / 180;
  const cp = Math.cos(o.pitch * R), fwd = { x: cp * Math.cos(o.yaw * R), y: cp * Math.sin(o.yaw * R), z: Math.sin(o.pitch * R) };
  return { position: { x: t.x - fwd.x * o.dist, y: t.y - fwd.y * o.dist, z: t.z - fwd.z * o.dist }, rotation: { pitch: o.pitch, yaw: o.yaw, roll: 0 } };
}
function orbitApply(first) {
  if (!ed || !ed.orbit || !ed.orbit.on) return;
  const pose = orbitPose();
  const js = JSON.stringify(pose);
  if (!first && js === ed.orbit.last) return;
  ed.orbit.last = js; ed.orbit.pose = pose;
  try {
    if (first) { try { Camera.activate({ ...pose, lens: { fov: ORBIT_FOV } }); } catch { Camera.activate(pose); } }
    else Camera.setPose(pose);
  } catch (e) {
    console.warn(`[${RES}] custom camera failed`, e);
    ed.orbit.on = false; ed.orbit.failed = true;
    notify("ใช้กล้องจัดวางไม่ได้ ใช้กล้องตัวละครแทน");
    panel();
  }
}
function orbitStart(keep) {
  if (!ed) return;
  let yaw = 0;
  const cam = (() => { try { return Camera.capture(); } catch { return null; } })();
  if (cam && cam.rotation) yaw = cam.rotation.yaw;
  else yaw = ed.pose.yaw + 180;
  ed.orbit = { on: true, yaw: keep ? keep.yaw : yaw, pitch: keep ? keep.pitch : -22, dist: keep ? keep.dist : (ed.kind === "preview" ? 320 : 380), last: "", pose: null, auto: ed.kind === "preview" };
  orbitApply(true);
}
function orbitStop() {
  if (!ed || !ed.orbit || !ed.orbit.on) return;
  ed.orbit.on = false;
  try { Camera.restore(); } catch (e) { console.warn(`[${RES}] camera restore failed`, e); }
}
function orbitToggle() {
  if (!ed) return;
  if (ed.orbit && ed.orbit.on) orbitStop(); else orbitStart(ed.orbit && !ed.orbit.failed ? ed.orbit : null);
  ed.hover = ""; panel(); draw();
}
// มุมลัด: หน้า / หลัง / ซ้าย / ขวา / บน (อิงทิศที่พร็อพหันอยู่)
function orbitView(v) {
  if (!ed) return;
  if (!ed.orbit || !ed.orbit.on) orbitStart(null);
  if (!ed.orbit || !ed.orbit.on) return;
  const y = isExt() ? ed.frame.yaw : ed.pose.yaw;
  const map = { front: [y + 180, -15], back: [y, -15], left: [y + 90, -15], right: [y - 90, -15], top: [ed.orbit.yaw, -88] };
  const m = map[v]; if (!m) return;
  ed.orbit.yaw = wrapDeg(m[0]); ed.orbit.pitch = m[1]; ed.orbit.auto = false;
  orbitApply(false); draw();
}

// ---------------------------------------------------------------------
// เปิด / ปิดโหมดจัดวาง
// ---------------------------------------------------------------------
let locked = false;
function setLock(on) {
  if (on === locked) return;
  try { Game.lockControls(on); locked = on; } catch { locked = on; }
}
// กล้องตัวละคร (ปิดกล้องจัดวาง): คลิกขวาค้าง = ปล่อยเมาส์ให้เกมหมุนกล้องเอง
function setCamLook(on) {
  if (!ed || ed.camLook === on) return;
  ed.camLook = on;
  if (on) { ed.drag = null; ed.hover = ""; }
  try { Web.focusView(ed.view, !on); } catch { /* ไม่เป็นไร */ }
  setLock(!on);
  panel(); draw();
}
function op(name) {
  if (!ed) return;
  if (ed.kind === "preview") {
    if (name === "next" || name === "prev" || name === "fav" || name === "hide") { Events.emitServer("pkprops:op", { op: name }); return; }
    if (name === "place" || name === "choose") { if (ed.ok === false) { notify("ชิ้นนี้เสกไม่ได้ เลือกชิ้นอื่น"); return; } Events.emitServer("pkprops:op", { op: "place" }); return; }
    if (name === "cancel" || name === "finish") { Events.emitServer("pkprops:op", { op: "cancel" }); return; }
    if (name === "cam") return orbitToggle();
    if (name.startsWith("view:")) return orbitView(name.slice(5));
    if (name === "spin" && ed.orbit) { ed.orbit.auto = !ed.orbit.auto; return; }
    return;
  }
  if (isSeat()) {
    if (name === "flip") { ed.pose = { ...ed.pose, yaw: r2(wrapDeg(ed.pose.yaw + 180)) }; pushPose(true); changed(); return; }
    if (name === "reset") { ed.drag = null; ed.pose = { ...ed.start }; pushPose(true); changed(); return; }
    if (name === "placeAll" && ed.like > 1) { Events.emitServer("pkprops:op", { op: "placeAll", pose: ed.pose }); return; }
    if (!["place", "finish", "cancel"].includes(name) && !name.startsWith("view:")) return;
  }
  if (isExt()) {
    if (name.startsWith("tab:")) { if (name.slice(4) !== ed.tab) { ed.drag = null; pushPose(true); extOut(name); } return; }
    if (name === "reset") { ed.drag = null; ed.pose = { ...ed.start }; pushPose(true); changed(); return; }
    if (name === "place" || name === "finish" || name === "cancel") { ed.drag = null; extOut(name === "cancel" ? "cancel" : "place"); return; }
    if (!["mode", "cam"].includes(name) && !name.startsWith("view:")) return;
  }
  if (name === "mode") { ed.mode = ed.mode === "move" ? "rotate" : "move"; ed.hover = ""; ed.drag = null; clearShapes(ed.mode === "move" ? "ring:" : "ax:"); clearShapes(ed.mode === "move" ? "ring" : "tip:"); changed(); return; }
  if (name === "place" || name === "finish") { Events.emitServer("pkprops:op", { op: "place", pose: ed.pose }); return; }
  if (name === "cancel") { Events.emitServer("pkprops:op", { op: "cancel" }); return; }
  if (name === "cam") return orbitToggle();
  if (name.startsWith("view:")) return orbitView(name.slice(5));
  if (name === "resetTilt") { ed.pose = { ...ed.pose, pitch: 0, roll: 0 }; pushPose(true); changed(); return; }
  if (name === "dropToGround") {
    try {
      const p = ed.pose;
      const hit = World.lineTrace({ x: p.x, y: p.y, z: p.z + 50 }, { x: p.x, y: p.y, z: p.z - 5000 }, { objectTypes: ["worldStatic"] });
      if (hit && hit.location) { ed.pose = { ...p, z: r2(hit.location.z) }; pushPose(true); changed(); }
      else notify("ไม่เจอพื้นด้านล่าง");
    } catch { notify("วางลงพื้นไม่ได้"); }
  }
}

function startEdit(d) {
  // เปลี่ยนจาก 👁 ดูตัวอย่าง -> จัดวาง: เก็บมุมกล้องเดิมไว้ ไม่ต้องกระตุก
  const keepOrbit = d.keepCam && ed && ed.orbit && ed.orbit.on ? { yaw: ed.orbit.yaw, pitch: ed.orbit.pitch, dist: ed.orbit.dist } : null;
  stopEdit(!!keepOrbit);
  ed = {
    kind: d.kind, name: d.name || "", model: d.model, pose: { ...d.pose }, mode: "move", hover: "", drag: null, camLook: false,
    moveStep: Number(d.moveStep) || 1, rotStep: Number(d.rotStep) || 15, fineDiv: Number(d.fine) || 10,
    moveSteps: d.moveSteps || [0.1, 1, 5, 10, 50], rotSteps: d.rotSteps || [1, 5, 15, 45, 90],
    keys: d.keys || {}, adminKey: String(d.adminKey || "home").toLowerCase(),
    start: { ...d.pose }, like: Number(d.like) || 0,
    index: Number(d.index) || 0, total: Number(d.total) || 0, ok: d.ok !== false, flag: Number(d.flag) || 0,
    ext: String(d.ext || ""), frame: d.frame || null, tab: String(d.tab || ""), tabs: d.tabs || [], title: String(d.title || ""), scale: !!d.scale,
    view: null, ready: false, sentAt: 0, dirty: false, L: 80, timer: null, camKey: null, orbit: null,
  };
  if (isSeat()) { ed.moveStep = 1; ed.rotStep = 5; Events.emit("pkprops:seatlive", JSON.stringify({ on: true })); }
  try { LocalPlayer.stopPlayerInput(); } catch { /* ไม่เป็นไร */ }
  Events.emit("portkey:uiOpen", true);
  try { ed.view = Web.createView(UI, { focus: true, zIndex: 150 }); } catch (e) {
    notify(`[${RES}] เปิดหน้าจัดวางไม่ได้: ${e && e.message ? e.message : e}`);
    if (isExt()) extOut("cancel"); else Events.emitServer("pkprops:op", { op: "cancel" });
    return;
  }
  setLock(true);
  const id = ed.view;
  Web.on(id, "g:ready", () => {
    if (!ed || ed.view !== id) return;
    ed.ready = true;
    Web.emit(id, "g:boot", { name: ed.name, kind: ed.kind, keys: ed.keys, adminKey: ed.adminKey, moveSteps: ed.moveSteps, rotSteps: ed.rotSteps, fine: ed.fineDiv, like: ed.like, dark, ...extInfo() });
    panel();
  });
  Web.on(id, "g:move", (raw) => {
    if (!ed || ed.camLook || ed.kind === "preview") return;
    const d2 = parse(raw) || {};
    const scr = screenSize();
    const m = { x: Number(d2.x) * scr.W, y: Number(d2.y) * scr.H };
    if (!Number.isFinite(m.x)) return;
    if (ed.drag) { dragTo(m, !!d2.shift); return; }
    const h = pick(m) || "";
    if (h !== ed.hover) { ed.hover = h; draw(); panel(); }
  });
  Web.on(id, "g:down", (raw) => {
    if (!ed) return;
    const d2 = parse(raw) || {};
    if (Number(d2.button) === 2) { if (!(ed.orbit && ed.orbit.on)) setCamLook(true); else ed.orbit.auto = false; return; }
    if (Number(d2.button) !== 0 || ed.camLook || ed.kind === "preview") return;
    const scr = screenSize();
    beginDrag({ x: Number(d2.x) * scr.W, y: Number(d2.y) * scr.H }, !!d2.shift);
  });
  Web.on(id, "g:up", () => endDrag());
  // คลิกขวาลาก (กล้องจัดวาง) = หมุนรอบพร็อพ
  Web.on(id, "g:orbit", (raw) => {
    if (!ed || !ed.orbit || !ed.orbit.on) return;
    const d2 = parse(raw) || {};
    const dx = Number(d2.dx) || 0, dy = Number(d2.dy) || 0;
    ed.orbit.yaw = wrapDeg(ed.orbit.yaw + dx * 0.3);
    ed.orbit.pitch = clamp(ed.orbit.pitch - dy * 0.3, -89, 60);
    ed.orbit.auto = false;
    orbitApply(false); draw();
  });
  Web.on(id, "g:zoom", (raw) => {
    if (!ed || !ed.orbit || !ed.orbit.on) return;
    const d2 = parse(raw) || {};
    ed.orbit.dist = clamp(ed.orbit.dist * (Number(d2.d) > 0 ? 1.12 : 1 / 1.12), 60, 4000);
    orbitApply(false); draw();
  });
  Web.on(id, "g:op", (raw) => { const d2 = parse(raw) || {}; op(String(d2.op || "")); });
  Web.on(id, "g:set", (raw) => {
    if (!ed || ed.kind === "preview") return;
    const d2 = parse(raw) || {};
    const f = String(d2.field || ""), v = Number(d2.value);
    if (!Number.isFinite(v)) return;
    if (["x", "y", "z"].includes(f)) ed.pose = { ...ed.pose, [f]: r2(v) };
    else if (["pitch", "yaw", "roll"].includes(f)) ed.pose = { ...ed.pose, [f]: r2(wrapDeg(v)) };
    else if (f === "scale") ed.pose = { ...ed.pose, scale: Math.round(clamp(v, 0.05, 20) * 1000) / 1000 };
    else if (f === "dx" || f === "dy" || f === "dz") { const k = f.slice(1); ed.pose = { ...ed.pose, [k]: r2(ed.pose[k] + v) }; }
    else if (f === "dpitch" || f === "dyaw" || f === "droll") { const k = f.slice(1); ed.pose = { ...ed.pose, [k]: r2(wrapDeg(ed.pose[k] + v)) }; }
    else if (f === "moveStep") ed.moveStep = clamp(v, 0.01, 1000);
    else if (f === "rotStep") ed.rotStep = clamp(v, 0.1, 180);
    else return;
    pushPose(true); changed();
  });
  // กล้องตัวละคร: คลิกขวาค้าง = หมุนกล้องของเกม ตอนปล่อยหน้าเว็บไม่มีโฟกัส จึงฟังจากปุ่มของเกม
  ed.camKey = (key, state) => { if (!ed || !ed.camLook) return; const down = state === "down" || state === true || state === 1; if (!down) setCamLook(false); };
  try { Key.bind("mouse2", "both", ed.camKey); } catch { ed.camKey = null; }
  ed.timer = setInterval(() => {
    if (!ed) return;
    if (ed.camLook) { let held = true; try { held = Key.isDown("mouse2"); } catch { held = true; } if (!held) setCamLook(false); }
    if (ed.dirty) pushPose(false);
    if (ed.orbit && ed.orbit.on) { if (ed.orbit.auto) ed.orbit.yaw = wrapDeg(ed.orbit.yaw + 0.5); orbitApply(false); }
    draw();
  }, 33);
  orbitStart(keepOrbit);
  draw();
}
const extInfo = () => (isExt() ? { title: ed.title, tabs: ed.tabs, tab: ed.tab, scale: ed.scale } : {});
function stopEdit(keepCam) {
  if (!ed) return;
  if (!keepCam) orbitStop();
  const e = ed; ed = null;
  clearInterval(e.timer);
  if (e.camKey) { try { Key.unbind("mouse2", "both", e.camKey); } catch { /* ไม่เป็นไร */ } }
  if (e.view !== null) { try { Web.destroyView(e.view); } catch { /* ปิดไปแล้ว */ } }
  clearShapes();
  if (e.kind === "seat") Events.emit("pkprops:seatlive", JSON.stringify({ on: false }));
  setLock(false);
  try { LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ }
  Events.emit("portkey:uiOpen", false);
}

Events.on("pkprops:edit", (raw) => { const d = parse(raw) || {}; if (d.on) startEdit(d); else stopEdit(false); });
// v1.25.0 resource อื่นยืมตัวลาก: { on, ext, title, tabs: [[รหัส, ชื่อ]], tab, frame: {x,y,z,yaw}, pose, scale } · { set: true, ... } = เปลี่ยนชิ้นโดยไม่เปิดหน้าจอใหม่ · { on: false } = ปิด
Events.on("pkprops:ext", (raw) => {
  const d = parse(raw) || {};
  if (d.on) return startEdit({ ...d, kind: "ext" });
  if (!isExt()) return undefined;
  if (!d.set) return stopEdit(false);
  const pose = { pitch: 0, roll: 0, scale: 1, ...d.pose }, moved = String(d.tab) !== ed.tab;
  Object.assign(ed, { pose, frame: d.frame || ed.frame, tab: String(d.tab), scale: !!d.scale, drag: null, dirty: false });
  if (moved) { ed.start = { ...pose }; ed.hover = ""; }
  if (ed.view !== null && ed.ready) Web.emit(ed.view, "g:ext", extInfo());
  panel(); draw(); return undefined;
});
// เซิร์ฟปฏิเสธตำแหน่ง (เช่น ลากไกลเกิน) -> กลับไปค่าที่เซิร์ฟถือไว้
Events.on("pkprops:pose", (raw) => { const d = parse(raw); if (!ed || !d) return; ed.pose = { ...ed.pose, ...d }; ed.drag = null; notify(isSeat() ? "ลากได้ไม่เกิน 5 เมตรจากจุดเดิม" : "ลากไกลเกินระยะที่ตั้งไว้"); seatLive(); panel(); draw(); });
let dark = false;
Events.on("portkey:dark", (raw) => { dark = raw === true || raw === "true"; if (ed && ed.view !== null && ed.ready) Web.emit(ed.view, "g:dark", { on: dark }); });
try { Events.emit("portkey:darkWho", "1"); } catch { /* ไม่เป็นไร */ }
// 👁 เปลี่ยนชิ้นตัวอย่าง
Events.on("pkprops:preview", (raw) => {
  const d = parse(raw); if (!ed || !d || ed.kind !== "preview") return;
  ed.name = d.name; ed.model = d.model; ed.index = d.index; ed.total = d.total; ed.ok = d.ok !== false; ed.flag = Number(d.flag) || 0;
  if (d.pose) ed.pose = { ...ed.pose, ...d.pose };
  panel();
});

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  stopEdit(false);
});
