// =====================================================================
// Portkey_Props (ฝั่งผู้เล่น)  v1.3.0 — 🎬 โหมดจัดฉาก
// v1.2.1 มี 2 แบบ (เลือกใน ⚙️ ตั้งค่า): "แบบง่าย" (ค่าเริ่มต้น) / "แบบ Blender"
// แบบง่าย: คลิกเลือก → ลากลูกศร X/Y/Z = ขยับ · R = สลับเป็นวงหมุน (ทีละ 15°, Shift = ละเอียด) → Enter = วาง · Esc = ยกเลิก
// - กล้องอิสระ: เมาส์กลางลาก = หมุน · Shift+เมาส์กลาง = เลื่อน · ล้อ = ซูม · Alt+คลิกซ้ายลาก = หมุน
//   Num1/3/7 (+Ctrl) มุมหน้า/ขวา/บน · Num5 ortho · Num. ซูมไปที่ชิ้นที่เลือก · Num2/4/6/8 หมุนทีละ 15°
// - คลิก = เลือก (Shift = เพิ่ม) · A / Alt+A · G / R / S + X/Y/Z (Shift = ยกเว้นแกน) + พิมพ์ตัวเลข
//   Ctrl = เป็นช่อง · Shift = ละเอียด · คลิกซ้าย/Enter = ยืนยัน · คลิกขวา/Esc = ยกเลิก
//   Alt+G วางลงพื้น · Alt+R รีเซ็ตการเอียง · Alt+S ขนาด 1 · Shift+A เพิ่ม · Shift+D ก๊อป · X/Delete ลบ
//   Ctrl+Z / Ctrl+Shift+Z ย้อน / ทำซ้ำ
// - ของตัวเกม (สิทธิ์ propsLevel): เล็งแล้วกรอบฟ้า · X ซ่อน · G/R/S หยิบมาแก้ · ปุ่ม 🚪 ปิดปุ่ม F
// =====================================================================

(() => {
const SRES = "Portkey_Props";
const SUI = `fw://resources/${SRES}/ui/scene.html`;
const SP = `${SRES}:s:`;
const FOV = 75;

let sc = null;
function sparse(p) { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } }
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const snoteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const snote = (d) => { if (!snoteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: SRES, quiet: true, ...d })); return true; } catch { return false; } };
function snotify(t, ok) { if (snote({ text: String(t), ok })) return; try { Game.notify(t); } catch { /* ไม่เป็นไร */ } }
const sclamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const swrap = (d) => { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; };
const sr2 = (v) => Math.round(v * 100) / 100;
const vadd = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const vsub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const vdot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const vlen = (a) => Math.hypot(a.x, a.y, a.z);
const AX = { x: { x: 1, y: 0, z: 0 }, y: { x: 0, y: 1, z: 0 }, z: { x: 0, y: 0, z: 1 } };
const AXCOL = { x: { r: 3, g: 0.3, b: 0.3, a: 1 }, y: { r: 0.4, g: 3, b: 0.5, a: 1 }, z: { r: 0.5, g: 0.8, b: 3.5, a: 1 } };
const ROTFIELD = { x: "roll", y: "pitch", z: "yaw" };

function sscreen() { try { const s = Web.getScreenSize(); if (s && s.width) return { W: s.width, H: s.height }; } catch { /* ค่าเริ่มต้น */ } return { W: 1920, H: 1080 }; }

// ---------------------------------------------------------------------
// กล้อง
// ---------------------------------------------------------------------
function camBasis(c) {
  const R = Math.PI / 180, cp = Math.cos(c.pitch * R), sp = Math.sin(c.pitch * R), cy = Math.cos(c.yaw * R), sy = Math.sin(c.yaw * R);
  return { fwd: { x: cp * cy, y: cp * sy, z: sp }, right: { x: -sy, y: cy, z: 0 }, up: { x: -sp * cy, y: -sp * sy, z: cp } };
}
function camPose() {
  const c = sc.cam, b = camBasis(c);
  return { position: vadd(c.target, b.fwd, -c.dist), rotation: { pitch: c.pitch, yaw: c.yaw, roll: 0 } };
}
function camApply(first) {
  if (!sc || sc.camFailed) return;
  const pose = camPose();
  const js = JSON.stringify(pose);
  if (!first && js === sc.camLast) return;
  sc.camLast = js; sc.camPoseNow = pose;
  try {
    if (first) { try { Camera.activate({ ...pose, lens: { fov: FOV } }); } catch { Camera.activate(pose); } }
    else Camera.setPose(pose);
    if (sc.cam.ortho) { try { Camera.setLens({ projection: "orthographic", orthographicWidth: sc.cam.dist * 1.6 }); } catch { /* ไม่รองรับ */ } }
  } catch (e) {
    console.warn(`[${SRES}] scene camera failed`, e);
    sc.camFailed = true;
    snotify("ใช้กล้องอิสระไม่ได้ จะใช้กล้องตัวละครแทน");
  }
}
function camInfoNow() {
  if (sc && !sc.camFailed && sc.camPoseNow) return { position: sc.camPoseNow.position, rotation: sc.camPoseNow.rotation };
  try { return Camera.capture(); } catch { return null; }
}
function setOrtho(on) {
  sc.cam.ortho = on;
  try {
    if (on) Camera.setLens({ projection: "orthographic", orthographicWidth: sc.cam.dist * 1.6 });
    else Camera.setLens({ projection: "perspective", fov: FOV });
  } catch { sc.cam.ortho = false; snotify("มุมมอง orthographic ใช้ไม่ได้ในเครื่องนี้"); }
  sc.camLast = ""; camApply(false);
}

// ---------------------------------------------------------------------
// แปลงตำแหน่ง <-> จอ
// ---------------------------------------------------------------------
let nativeW2S = true, nativeRay = true;
function proj(p) {
  const scr = sscreen();
  if (nativeW2S && !(sc && sc.cam.ortho)) {
    try {
      if (typeof Camera.worldToScreen === "function") { const f = Camera.worldToScreen(p); if (f === null) return null; if (f && Number.isFinite(f.x)) return { x: f.x * scr.W, y: f.y * scr.H }; }
      else nativeW2S = false;
    } catch { nativeW2S = false; }
  }
  const cam = camInfoNow(); if (!cam || !cam.position) return null;
  const b = camBasis(cam.rotation), d = vsub(p, cam.position);
  const depth = vdot(d, b.fwd);
  if (sc && sc.cam.ortho) {
    const ow = sc.cam.dist * 1.6, k = scr.W / ow;
    return { x: scr.W / 2 + vdot(d, b.right) * k, y: scr.H / 2 - vdot(d, b.up) * k };
  }
  if (depth < 5) return null;
  const f = (scr.W / 2) / Math.tan((FOV * Math.PI) / 360);
  return { x: scr.W / 2 + (vdot(d, b.right) * f) / depth, y: scr.H / 2 - (vdot(d, b.up) * f) / depth };
}
function rayAt(fx, fy) {
  if (nativeRay && !(sc && sc.cam.ortho) && typeof Camera.screenToRay === "function") {
    try {
      let r = null;
      try { r = Camera.screenToRay(fx, fy); } catch { r = Camera.screenToRay({ x: fx, y: fy }); }
      if (r && r.origin && r.dir) return { o: { x: r.origin.x, y: r.origin.y, z: r.origin.z }, d: { x: r.dir.x, y: r.dir.y, z: r.dir.z } };
    } catch { nativeRay = false; }
  }
  const cam = camInfoNow(); if (!cam || !cam.position) return null;
  const scr = sscreen(), b = camBasis(cam.rotation), nx = fx * 2 - 1, ny = 1 - fy * 2, asp = scr.H / scr.W;
  if (sc && sc.cam.ortho) {
    const hw = (sc.cam.dist * 1.6) / 2;
    return { o: vadd(vadd(cam.position, b.right, nx * hw), b.up, ny * hw * asp), d: b.fwd };
  }
  const t = Math.tan((FOV * Math.PI) / 360);
  const d = vadd(vadd(b.fwd, b.right, nx * t), b.up, ny * t * asp), L = vlen(d);
  return { o: cam.position, d: { x: d.x / L, y: d.y / L, z: d.z / L } };
}
function trace(ray, ignore) {
  if (!ray) return null;
  const end = vadd(ray.o, ray.d, 60000);
  try { return World.lineTrace(ray.o, end, ignore && ignore.length ? { ignore } : undefined); }
  catch { try { return World.lineTrace(ray.o, end); } catch { return null; } }
}
function planeHit(ray, p0, n) {
  const den = vdot(ray.d, n); if (Math.abs(den) < 1e-4) return null;
  const t = vdot(vsub(p0, ray.o), n) / den; if (t < 0) return null;
  return vadd(ray.o, ray.d, t);
}

// ---------------------------------------------------------------------
// วาดเงาเรืองแสง / gizmo
// ---------------------------------------------------------------------
const slive = new Map();
let sLineMode = 0;
function sshape(key, o) {
  const k = SP + key, js = JSON.stringify(o);
  if (slive.get(k) === js) return;
  try {
    if (slive.has(k) && typeof Shapes.update === "function") { const { type, ...rest } = o; Shapes.update(k, rest); }
    else Shapes.create(k, o);
    slive.set(k, js);
  } catch (e) {
    if (o.type === "line" && sLineMode !== 2) {
      sLineMode = 2;
      const alt = { type: "line", from: o.start, to: o.end, color: o.color, thickness: o.thickness };
      try { Shapes.create(k, alt); slive.set(k, JSON.stringify(alt)); } catch { /* ไม่เป็นไร */ }
    }
  }
}
function sline(key, a, b, color, th) { sshape(key, sLineMode === 2 ? { type: "line", from: a, to: b, color, thickness: th } : { type: "line", start: a, end: b, color, thickness: th }); }
function sclear(prefix) { for (const k of [...slive.keys()]) { if (prefix && !k.startsWith(SP + prefix)) continue; try { Shapes.destroy(k); } catch { /* ไม่เป็นไร */ } slive.delete(k); } }
const used = new Set();
function mark(k) { used.add(SP + k); }
function glowCol(c, k) { return { r: c.r * k, g: c.g * k, b: c.b * k, a: c.a }; }
const COL_HOVER = { r: 4, g: 3.2, b: 0.4, a: 1 }, COL_SEL = { r: 4.5, g: 1.6, b: 0.15, a: 1 }, COL_LEVEL = { r: 0.5, g: 1.8, b: 5, a: 1 }, COL_LEVELSEL = { r: 0.3, g: 3.5, b: 4.5, a: 1 };

function propBox(p) {
  const r = 45 * (p.scale || 1);
  return { center: { x: p.x, y: p.y, z: p.z + r }, extent: { x: r, y: r, z: r } };
}
function drawBox(key, b, color, th, fillA) {
  mark(key);
  sshape(key, { type: "box", center: b.center, size: { x: b.extent.x * 2 + 6, y: b.extent.y * 2 + 6, z: b.extent.z * 2 + 6 }, yaw: 0, color, fill: fillA ? { ...color, a: fillA } : null, thickness: th });
}
function draw() {
  if (!sc) return;
  used.clear();
  const t = Date.now() / 1000, pulse = 0.55 + 0.45 * Math.sin(t * 5);
  const cam = camInfoNow();
  const dist = cam && cam.position ? vlen(vsub(sc.cam.target, cam.position)) : 600;
  const th = sclamp(dist * 0.004, 1.5, 10);
  // ชิ้นที่เลือก
  for (const id of sc.sel) {
    const p = sc.props.get(id); if (!p) continue;
    const b = sc.bounds.get(id) || propBox(p);
    drawBox(`sel:${id}`, { center: b.center || propBox(p).center, extent: b.extent }, glowCol(COL_SEL, 0.9), th * 1.3, 0.06);
  }
  if (sc.selLevel && sc.selLevel.bounds) drawBox("lsel", sc.selLevel.bounds, COL_LEVELSEL, th * 1.3, 0.08);
  // ชี้อยู่
  const h = sc.hover;
  if (h && !sc.tf) {
    if (h.kind === "prop" && !sc.sel.has(h.id)) { const p = sc.props.get(h.id); if (p) drawBox("hover", sc.bounds.get(h.id) || propBox(p), glowCol(COL_HOVER, pulse + 0.4), th, 0.05 + 0.05 * pulse); }
    else if (h.kind === "level" && h.bounds && !(sc.selLevel && sc.selLevel.key === h.key)) drawBox("hover", h.bounds, glowCol(COL_LEVEL, pulse + 0.4), th, 0.05 + 0.06 * pulse);
  }
  // gizmo ลูกศร (ชิ้นที่เลือก) / เส้นล็อกแกนตอนแปลง
  const c = selCenter();
  if (c) {
    const L = sclamp(dist * 0.14, 25, 400);
    const base = { x: c.x, y: c.y, z: c.z + L * 0.9 };
    if (sc.tf && sc.tf.mode === "RING") {
      drawRings(sc.tf.base, sc.tf.L, sc.tf.ring, th);
    } else if (sc.tf && sc.tf.axis) {
      const a = AX[sc.tf.axis];
      if (sc.tf.excl) { for (const k of Object.keys(AX)) if (k !== sc.tf.axis) { mark(`cons:${k}`); sline(`cons:${k}`, vadd(c, AX[k], -20000), vadd(c, AX[k], 20000), AXCOL[k], th); } }
      else { mark("cons"); sline("cons", vadd(c, a, -20000), vadd(c, a, 20000), AXCOL[sc.tf.axis], th); }
    } else if (!sc.tf && sc.sel.size && sc.style === "simple" && sc.gmode === "rotate") {
      mark("stem"); sline("stem", c, base, { r: 2, g: 2, b: 2, a: 0.7 }, th * 0.5);
      drawRings(base, L, sc.gizHover.startsWith("ring:") ? sc.gizHover.slice(5) : "", th);
      sc.giz = { base, L, rings: true };
    } else if (!sc.tf && sc.sel.size) {
      mark("stem"); sline("stem", c, base, { r: 2, g: 2, b: 2, a: 0.7 }, th * 0.5);
      for (const k of Object.keys(AX)) {
        const hot = sc.gizHover === k;
        const col = hot ? COL_HOVER : AXCOL[k], tip = vadd(base, AX[k], L);
        mark(`ax:${k}`); sline(`ax:${k}`, base, tip, col, hot ? th * 2 : th * 1.3);
        mark(`tip:${k}`); sshape(`tip:${k}`, { type: "sphere", center: tip, radius: th * 3, color: col, fill: { ...col, a: 0.9 }, thickness: 1, segments: 10 });
      }
      sc.giz = { base, L };
    }
  }
  if (!sc.sel.size || sc.tf) sc.giz = null;
  for (const k of [...slive.keys()]) if (!used.has(k)) { try { Shapes.destroy(k); } catch { /* ไม่เป็นไร */ } slive.delete(k); }
}

// วงหมุน 3 วง: yaw = รอบแกน Z (น้ำเงิน) · pitch = รอบแกน Y (เขียว) · roll = รอบแกน X (แดง)
const RINGS = { yaw: "z", pitch: "y", roll: "x" };
const RSEG = 32;
function ringPt(c, axis, R, t) {
  const cs = Math.cos(t) * R, sn = Math.sin(t) * R;
  if (axis === "z") return { x: c.x + cs, y: c.y + sn, z: c.z };
  if (axis === "y") return { x: c.x + cs, y: c.y, z: c.z + sn };
  return { x: c.x, y: c.y + cs, z: c.z + sn };
}
function drawRings(base, L, hot, th) {
  const Rr = L * 0.85;
  for (const [field, ax] of Object.entries(RINGS)) {
    const on = hot === field, col = on ? COL_HOVER : AXCOL[ax];
    for (let i = 0; i < RSEG; i++) {
      const a = ringPt(base, ax, Rr, (i / RSEG) * Math.PI * 2), b = ringPt(base, ax, Rr, ((i + 1) / RSEG) * Math.PI * 2);
      mark(`ring:${field}:${i}`); sline(`ring:${field}:${i}`, a, b, col, on ? th * 1.8 : th * 1.1);
    }
  }
}
function pickRing(mp) {
  const g = sc.giz; if (!g || !g.rings) return null;
  const Rr = g.L * 0.85;
  let best = null, bd = 12;
  for (const [field, ax] of Object.entries(RINGS)) {
    let prev = null;
    for (let i = 0; i <= RSEG; i++) {
      const p2 = proj(ringPt(g.base, ax, Rr, (i / RSEG) * Math.PI * 2));
      if (p2 && prev) {
        const vx = p2.x - prev.x, vy = p2.y - prev.y, l2 = vx * vx + vy * vy; let t = l2 ? ((mp.x - prev.x) * vx + (mp.y - prev.y) * vy) / l2 : 0; t = sclamp(t, 0, 1);
        const d = Math.hypot(mp.x - (prev.x + vx * t), mp.y - (prev.y + vy * t));
        if (d < bd) { bd = d; best = { field, t: ((i - 1 + t) / RSEG) * Math.PI * 2 }; }
      }
      prev = p2;
    }
  }
  return best;
}
function ringBegin(hit) {
  const g = sc.giz; if (!g || !hit) return;
  const ax = RINGS[hit.field], Rr = g.L * 0.85, eps = 0.05;
  const a2 = proj(ringPt(g.base, ax, Rr, hit.t)), b2 = proj(ringPt(g.base, ax, Rr, hit.t + eps));
  if (!a2 || !b2) return;
  const tx = b2.x - a2.x, ty = b2.y - a2.y, len = Math.hypot(tx, ty); if (len < 0.01) return;
  const start = new Map();
  for (const id of sc.sel) { const p = sc.props.get(id); if (p) start.set(id, poseOf(p)); }
  sc.tf = { mode: "RING", ring: hit.field, start, c: selCenter(), m0: { ...sc.mouse }, tan: { x: tx / len, y: ty / len }, pxPerRad: Math.max(20, len / eps), dragConfirm: true, base: g.base, L: g.L };
  sc.hover = null;
}

// ---------------------------------------------------------------------
// การเลือก
// ---------------------------------------------------------------------
function selCenter() {
  if (!sc) return null;
  const ps = [...sc.sel].map((id) => sc.props.get(id)).filter(Boolean);
  if (!ps.length) return sc.selLevel && sc.selLevel.bounds ? sc.selLevel.bounds.center : null;
  const c = { x: 0, y: 0, z: 0 };
  for (const p of ps) { c.x += p.x; c.y += p.y; c.z += p.z; }
  return { x: c.x / ps.length, y: c.y / ps.length, z: c.z / ps.length };
}
const actorKey = (k) => String(k || "").replace(/\.[^.:]+#\d+$/, "");
function describeLevel(key) {
  try { const i = LevelObjects.describe(key); if (i) return i; } catch { /* ไม่เป็นไร */ }
  return null;
}
function pickAt(fx, fy, ctrl) {
  const ray = rayAt(fx, fy);
  const hit = trace(ray);
  let res = null;
  if (hit && hit.entity && hit.entity.type === "worldObject") {
    for (const p of sc.props.values()) if (p.eid && p.eid === hit.entity.id) { res = { kind: "prop", id: p.id, at: hit.location }; break; }
  }
  if (!res) {
    // สำรอง: จุดหมุนของพร็อพที่ใกล้เมาส์ที่สุดบนจอ
    const scr = sscreen(), m = { x: fx * scr.W, y: fy * scr.H };
    let best = null, bd = 28;
    for (const p of sc.props.values()) {
      const s2 = proj({ x: p.x, y: p.y, z: p.z + 30 * (p.scale || 1) }); if (!s2) continue;
      const d = Math.hypot(s2.x - m.x, s2.y - m.y); if (d < bd) { bd = d; best = p; }
    }
    if (best && (!hit || !hit.location || vlen(vsub(hit.location, ray.o)) + 50 > vlen(vsub(best, ray.o)))) res = { kind: "prop", id: best.id, at: best };
  }
  if (!res && sc.canLevel && hit && hit.levelObject) {
    const key = ctrl ? String(hit.levelObject) : actorKey(hit.levelObject);
    const info = describeLevel(key) || describeLevel(hit.levelObject);
    res = { kind: "level", key, info, bounds: info && info.bounds ? info.bounds : { center: hit.location, extent: { x: 40, y: 40, z: 40 } }, at: hit.location };
  }
  sc.lastHit = hit;
  return res;
}
function setSel(ids, add) {
  commitPending(true);
  if (!add) sc.sel.clear();
  for (const id of ids) { if (add && sc.sel.has(id)) sc.sel.delete(id); else sc.sel.add(id); }
  if (sc.sel.size) sc.selLevel = null;
  glowSync(); panel();
}
function glowSync() {
  const c = selCenter();
  const key = c ? `${Math.round(c.x / 20)},${Math.round(c.y / 20)},${Math.round(c.z / 20)}` : "";
  if (key === sc.glowKey) return;
  sc.glowKey = key;
  if (!sc.selectLight) return;
  Events.emitServer("pkprops:sop", { op: "glow", pos: c, radius: 300 });
}

// ---------------------------------------------------------------------
// ส่งคำสั่งให้เซิร์ฟ
// ---------------------------------------------------------------------
let reqSeq = 1;
function sop(data, cb) { const req = reqSeq++; if (cb) sc.pending.set(req, cb); Events.emitServer("pkprops:sop", { ...data, req }); }
function poseOf(p) { return { x: p.x, y: p.y, z: p.z, pitch: p.pitch, yaw: p.yaw, roll: p.roll, scale: p.scale }; }
function pushUndo(e) { sc.undo.push(e); if (sc.undo.length > 100) sc.undo.shift(); sc.redo.length = 0; panel(); }
function commitPoses(items) { sop({ op: "commit", items: items.map((it) => ({ id: it.id, ...it.pose })) }); }

// ---------------------------------------------------------------------
// การแปลง G / R / S
// ---------------------------------------------------------------------
function tfBegin(mode, opts) {
  if (!sc.sel.size) {
    if (sc.selLevel) { levelGrab(mode); return; }
    snotify("เลือกพร็อพก่อน"); return;
  }
  const start = new Map();
  for (const id of sc.sel) { const p = sc.props.get(id); if (p) start.set(id, poseOf(p)); }
  const c = selCenter();
  const m = sc.mouse;
  const cam = camInfoNow(), b = cam ? camBasis(cam.rotation) : camBasis(sc.cam);
  const ray = rayAt(m.fx, m.fy);
  sc.tf = { mode, axis: (opts && opts.axis) || null, excl: false, start, c, m0: { ...m }, typed: "", viewN: b.fwd,
    p0: ray ? planeHit(ray, c, b.fwd) : null, dragConfirm: !!(opts && opts.dragConfirm), center2: proj(c) };
  sc.hover = null;
  tfUpdate();
}
function tfUpdate() {
  const tf = sc.tf; if (!tf) return;
  const m = sc.mouse, fine = m.shift ? 0.1 : 1, snap = m.ctrl;
  const typedNum = tf.typed !== "" && tf.typed !== "-" && tf.typed !== "." ? Number(tf.typed) : NaN;
  const out = new Map();
  if (tf.mode === "RING") {
    const scr = sscreen();
    const along = (m.fx - tf.m0.fx) * scr.W * tf.tan.x + (m.fy - tf.m0.fy) * scr.H * tf.tan.y;
    let deg = (along / tf.pxPerRad) * (180 / Math.PI);
    deg = m.shift ? Math.round(deg) : Math.round(deg / (sc.rotStep || 15)) * (sc.rotStep || 15);
    for (const [id, s0] of tf.start) out.set(id, { ...s0, [tf.ring]: sr2(swrap(s0[tf.ring] + deg)) });
    tf.info = `หมุน · ${tf.ring === "yaw" ? "ซ้าย-ขวา" : tf.ring === "pitch" ? "ก้ม-เงย" : "เอียงข้าง"} ${deg > 0 ? "+" : ""}${deg}°${m.shift ? " (ละเอียด)" : ` (ทีละ ${sc.rotStep || 15}°)`}`;
  } else if (tf.mode === "G") {
    let delta = { x: 0, y: 0, z: 0 };
    if (Number.isFinite(typedNum)) {
      const a = AX[tf.axis || "x"]; delta = { x: a.x * typedNum, y: a.y * typedNum, z: a.z * typedNum };
      if (tf.excl) delta = { x: 0, y: 0, z: 0 };
    } else if (sc.snapSurface && !tf.axis) {
      const ignore = [...tf.start.keys()].map((id) => (sc.props.get(id) || {}).eid).filter(Boolean);
      const hit = trace(rayAt(m.fx, m.fy), ignore);
      if (hit && hit.location) {
        const first = tf.start.values().next().value;
        delta = vsub(hit.location, { x: first.x, y: first.y, z: first.z });
      }
    } else {
      const ray = rayAt(m.fx, m.fy);
      if (tf.axis && !tf.excl) {
        // เลื่อนตามแกน: ใช้ทิศของแกนบนจอ
        const a = AX[tf.axis], s0 = proj(tf.c), s1 = proj(vadd(tf.c, a, 100));
        if (s0 && s1) {
          const v = { x: s1.x - s0.x, y: s1.y - s0.y }, l2 = v.x * v.x + v.y * v.y;
          const scr = sscreen();
          if (l2 > 1) { const t = (((m.fx - tf.m0.fx) * scr.W * v.x + (m.fy - tf.m0.fy) * scr.H * v.y) / l2) * 100 * fine; delta = { x: a.x * t, y: a.y * t, z: a.z * t }; }
        }
      } else if (ray && tf.p0) {
        let n = tf.viewN;
        if (tf.excl) n = AX[tf.axis];
        const p1 = planeHit(ray, tf.c, n), p0 = tf.excl ? planeHit(rayAt(tf.m0.fx, tf.m0.fy), tf.c, n) : tf.p0;
        if (p1 && p0) { delta = vsub(p1, p0); delta = { x: delta.x * fine, y: delta.y * fine, z: delta.z * fine }; if (tf.excl) delta[tf.axis] = 0; }
      }
      if (snap || sc.style === "simple") {
        // แบบง่าย: ขยับเป็นช่องตามก้าว (ค่าเริ่มต้น 1 ซม.) · Shift = 0.1 ซม.
        const st = sc.style === "simple" && m.shift ? 0.1 : sc.moveStep || 1;
        delta = { x: Math.round(delta.x / st) * st, y: Math.round(delta.y / st) * st, z: Math.round(delta.z / st) * st };
      }
    }
    for (const [id, s] of tf.start) out.set(id, { ...s, x: sr2(s.x + delta.x), y: sr2(s.y + delta.y), z: sr2(s.z + delta.z) });
    tf.info = `ย้าย${tf.axis ? ` · ${tf.excl ? "ยกเว้นแกน" : "แกน"} ${tf.axis.toUpperCase()}` : sc.snapSurface ? " · 🧲 ติดผิว" : ""} · ${tf.typed !== "" ? tf.typed + " ซม. (พิมพ์)" : `X ${delta.x.toFixed(1)} Y ${delta.y.toFixed(1)} Z ${delta.z.toFixed(1)} ซม.`}`;
  } else if (tf.mode === "R") {
    const axis = tf.axis || "z", field = ROTFIELD[axis];
    let deg = 0;
    if (Number.isFinite(typedNum)) deg = typedNum;
    else if (tf.center2) {
      const scr = sscreen();
      const a0 = Math.atan2(tf.m0.fy * scr.H - tf.center2.y, tf.m0.fx * scr.W - tf.center2.x), a1 = Math.atan2(m.fy * scr.H - tf.center2.y, m.fx * scr.W - tf.center2.x);
      let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      tf.acc = (tf.accBase || 0) + da;
      deg = (-tf.acc * 180) / Math.PI * fine;
      if (snap) deg = Math.round(deg / (sc.rotStep || 15)) * (sc.rotStep || 15);
    }
    const rad = (deg * Math.PI) / 180;
    for (const [id, s] of tf.start) {
      const p = { ...s, [field]: sr2(swrap(s[field] + deg)) };
      if (axis === "z" && tf.start.size > 1) {
        const dx = s.x - tf.c.x, dy = s.y - tf.c.y;
        p.x = sr2(tf.c.x + dx * Math.cos(rad) - dy * Math.sin(rad)); p.y = sr2(tf.c.y + dx * Math.sin(rad) + dy * Math.cos(rad));
      }
      out.set(id, p);
    }
    tf.info = `หมุน · ${axis === "z" ? "Yaw (รอบแกน Z)" : axis === "y" ? "Pitch (รอบแกน Y)" : "Roll (รอบแกน X)"} · ${tf.typed !== "" ? tf.typed : deg.toFixed(1)}°`;
  } else if (tf.mode === "S") {
    let k = 1;
    if (Number.isFinite(typedNum)) k = typedNum;
    else if (tf.center2) {
      const scr = sscreen();
      const d0 = Math.hypot(tf.m0.fx * scr.W - tf.center2.x, tf.m0.fy * scr.H - tf.center2.y), d1 = Math.hypot(m.fx * scr.W - tf.center2.x, m.fy * scr.H - tf.center2.y);
      k = d0 > 5 ? d1 / d0 : 1; k = 1 + (k - 1) * fine;
      if (snap) k = Math.round(k * 10) / 10;
    }
    k = sclamp(k, 0.01, 100);
    for (const [id, s] of tf.start) {
      const p = { ...s, scale: Math.round(sclamp(s.scale * k, 0.05, 20) * 1000) / 1000 };
      if (tf.start.size > 1) { p.x = sr2(tf.c.x + (s.x - tf.c.x) * k); p.y = sr2(tf.c.y + (s.y - tf.c.y) * k); p.z = sr2(tf.c.z + (s.z - tf.c.z) * k); }
      out.set(id, p);
    }
    tf.info = `ขนาด · ×${tf.typed !== "" ? tf.typed : k.toFixed(2)}`;
  }
  for (const [id, pose] of out) { const p = sc.props.get(id); if (p) Object.assign(p, pose); }
  tf.out = out;
  const now = Date.now();
  if (now - (sc.moveSent || 0) > 80) { sc.moveSent = now; sop({ op: "move", items: [...out].map(([id, pose]) => ({ id, ...pose })) }); }
  else sc.moveDirty = true;
  panel();
}
function tfConfirm() {
  const tf = sc.tf; if (!tf) return;
  sc.tf = null;
  if (sc.style === "simple" && !tf.onConfirm) {
    // แบบง่าย: ยังไม่บันทึก เก็บไว้จนกด Enter
    for (const [id, s0] of tf.start) if (!sc.pend.has(id)) sc.pend.set(id, s0);
    const items = [...tf.start.keys()].map((id) => sc.props.get(id)).filter(Boolean).map((p) => ({ id: p.id, ...poseOf(p) }));
    if (items.length) sop({ op: "move", items });
    panel(); return;
  }
  const items = [];
  for (const [id, before] of tf.start) { const p = sc.props.get(id); if (p) items.push({ id, before, after: poseOf(p) }); }
  if (tf.onConfirm) tf.onConfirm(items);
  else if (items.length) pushUndo({ t: "pose", items });
  commitPoses(items.map((it) => ({ id: it.id, pose: it.after })));
  glowSync(); panel();
}
function tfCancel() {
  const tf = sc.tf; if (!tf) return;
  sc.tf = null;
  for (const [id, s] of tf.start) { const p = sc.props.get(id); if (p) Object.assign(p, s); }
  if (tf.onCancel) tf.onCancel();
  else if (sc.style === "simple") sop({ op: "move", items: [...tf.start].map(([id, s]) => ({ id, ...s })) });
  else sop({ op: "commit", items: [...tf.start].map(([id, s]) => ({ id, ...s })) });
  panel();
}
function quickPose(fn, label) {
  if (!sc.sel.size) return;
  commitPending(true);
  const items = [];
  for (const id of sc.sel) { const p = sc.props.get(id); if (!p) continue; const before = poseOf(p); Object.assign(p, fn(p)); items.push({ id, before, after: poseOf(p) }); }
  if (!items.length) return;
  pushUndo({ t: "pose", items });
  commitPoses(items.map((it) => ({ id: it.id, pose: it.after })));
  snotify(label); glowSync(); panel();
}

// แบบง่าย: Enter = วาง (บันทึกที่ขยับ/หมุนค้างไว้) · Esc = ยกเลิก (กลับที่เดิม)
function commitPending(silent) {
  if (!sc || !sc.pend || !sc.pend.size) return false;
  const items = [];
  for (const [id, before] of sc.pend) { const p = sc.props.get(id); if (p) items.push({ id, before, after: poseOf(p) }); }
  sc.pend.clear();
  if (!items.length) return false;
  pushUndo({ t: "pose", items });
  commitPoses(items.map((it) => ({ id: it.id, pose: it.after })));
  if (!silent) snotify(`✅ วางแล้ว ${items.length} ชิ้น`);
  glowSync(); panel();
  return true;
}
function cancelPending() {
  if (!sc.pend.size) return false;
  const items = [];
  for (const [id, before] of sc.pend) { const p = sc.props.get(id); if (p) { Object.assign(p, before); items.push({ id, pose: before }); } }
  sc.pend.clear();
  commitPoses(items);
  snotify("↩ ยกเลิกแล้ว กลับที่เดิม");
  glowSync(); panel();
  return true;
}

// ---------------------------------------------------------------------
// เพิ่ม / ก๊อป / ลบ / ย้อน
// ---------------------------------------------------------------------
// ทำต่อเมื่อรายการพร็อพจากเซิร์ฟมีชิ้นใหม่แล้ว (เซิร์ฟส่งรายการก่อนคำตอบ แต่กันไว้ทั้งสองแบบ)
function whenSynced(ids, fn) {
  if (ids.every((id) => sc.props.has(id))) { fn(); return; }
  sc.afterSync = () => { if (ids.every((id) => sc.props.has(id))) fn(); else sc.afterSync = () => fn(); };
}
function addProps(items, thenGrab) {
  sop({ op: "add", items }, (r) => {
    const ids = r.ids || [];
    if (!ids.length) return;
    whenSynced(ids, () => {
      const recs = ids.map((id) => sc.props.get(id)).filter(Boolean).map((p) => ({ ...p }));
      setSel(ids, false);
      if (thenGrab && sc.style !== "simple") {
        tfBegin("G");
        if (sc.tf) {
          sc.tf.onConfirm = () => pushUndo({ t: "add", ids, records: ids.map((id) => ({ ...sc.props.get(id) })) });
          sc.tf.onCancel = () => { sop({ op: "delete", ids }); sc.sel.clear(); };
        }
      } else pushUndo({ t: "add", ids, records: recs });
    });
  });
}
function duplicate() {
  if (!sc.sel.size) { snotify("เลือกพร็อพก่อน"); return; }
  commitPending(true);
  const off = sc.style === "simple" ? 40 : 0; // แบบง่าย: ก๊อปแล้วขยับออกข้าง ๆ นิดหน่อยให้เห็น
  const items = [...sc.sel].map((id) => sc.props.get(id)).filter(Boolean).map((p) => ({ model: p.model, name: p.name, ...poseOf(p), y: p.y + off }));
  addProps(items, true);
}
function addFromSearch(model, name) {
  const m = sc.mouse, hit = trace(rayAt(m.fx, m.fy));
  let at = hit && hit.location ? hit.location : null;
  if (!at) { const r = rayAt(0.5, 0.5); at = r ? vadd(r.o, r.d, sc.cam.dist) : sc.cam.target; }
  const cam = camInfoNow();
  addProps([{ model, name, x: sr2(at.x), y: sr2(at.y), z: sr2(at.z), pitch: 0, yaw: cam && cam.rotation ? swrap(cam.rotation.yaw + 180) : 0, roll: 0, scale: 1 }], true);
}
function askDelete() {
  commitPending(true);
  if (sc.sel.size) {
    if (!sc.canDelete) { snotify("คุณไม่มีสิทธิ์ลบพร็อพ"); return; }
    sc.confirmAct = "delete";
    sui("s:confirm", { text: `ลบพร็อพ ${sc.sel.size} ชิ้น? (Ctrl+Z ย้อนได้)` });
  } else if (sc.selLevel) {
    sc.confirmAct = "lhide";
    sui("s:confirm", { text: `ซ่อน "${sc.selLevel.name}" ของตัวเกม สำหรับทุกคน? (Ctrl+Z ย้อนได้ หรือคืนค่าในเมนู ADMIN > 🪑 พร็อพ)` });
  }
}
function doDelete() {
  const ids = [...sc.sel];
  sop({ op: "delete", ids }, (r) => { if (r.records && r.records.length) pushUndo({ t: "del", records: r.records }); });
  sc.sel.clear(); glowSync(); panel();
}
function levelInfoPayload(l) {
  const i = l.info || {};
  const pos = i.position || (l.bounds && l.bounds.center) || {};
  return { [l.key]: { name: l.name, mesh: i.mesh || "", x: pos.x, y: pos.y, z: pos.z } };
}
function levelHide() {
  const l = sc.selLevel; if (!l) return;
  const info = levelInfoPayload(l);
  sop({ op: "lhide", keys: [l.key], info }, (r) => { if ((r.keys || []).length) { pushUndo({ t: "lhide", keys: r.keys, info }); snotify(`🙈 ซ่อน ${l.name} แล้ว`); } else snotify("ซ่อนชิ้นนี้ไม่ได้"); });
  sc.selLevel = null; glowSync(); panel();
}
function levelGrab(mode) {
  const l = sc.selLevel; if (!l) return;
  if (!l.info || !l.info.mesh) { snotify("ชิ้นนี้ไม่มีโมเดลให้หยิบ (ซ่อนได้อย่างเดียว)"); return; }
  const info = levelInfoPayload(l);
  sop({ op: "lgrab", keys: [l.key], info }, (r) => {
    const ids = r.ids || [];
    if (!ids.length) return;
    sc.selLevel = null;
    whenSynced(ids, () => {
      setSel(ids, false);
      pushUndo({ t: "lgrab", keys: r.keys, ids, info });
      if (sc.style !== "simple") tfBegin(mode); else snotify("🔁 หยิบมาแล้ว ลากลูกศรเพื่อขยับ · R หมุน · Enter วาง");
    });
  });
}
function levelToggleF() {
  const l = sc.selLevel; if (!l) { snotify("เลือกของตัวเกมก่อน (กรอบฟ้า)"); return; }
  const off = !sc.level.noF.includes(l.key);
  sop({ op: off ? "lnof" : "lyesf", keys: [l.key], info: levelInfoPayload(l) }, (r) => {
    if ((r.keys || []).length) { snotify(off ? "🚪 ปิดปุ่ม F ของชิ้นนี้แล้ว" : "🚪 เปิดปุ่ม F คืนแล้ว"); pushUndo({ t: off ? "lnof" : "lyesf", keys: r.keys, info: levelInfoPayload(l) }); }
  });
}
function undoRedo(redo) {
  if (!redo && cancelPending()) return;
  commitPending(true);
  const from = redo ? sc.redo : sc.undo, to = redo ? sc.undo : sc.redo;
  const e = from.pop(); if (!e) { snotify(redo ? "ไม่มีให้ทำซ้ำ" : "ไม่มีให้ย้อน"); return; }
  to.push(e);
  if (e.t === "pose") {
    const items = e.items.map((it) => ({ id: it.id, pose: redo ? it.after : it.before }));
    for (const it of items) { const p = sc.props.get(it.id); if (p) Object.assign(p, it.pose); }
    commitPoses(items);
  } else if (e.t === "add") {
    if (redo) sop({ op: "restore", records: e.records });
    else { sop({ op: "delete", ids: e.ids }); for (const id of e.ids) sc.sel.delete(id); }
  } else if (e.t === "del") {
    if (redo) sop({ op: "delete", ids: e.records.map((r) => r.id) });
    else sop({ op: "restore", records: e.records });
  } else if (e.t === "lhide") {
    sop({ op: redo ? "lhide" : "lshow", keys: e.keys, info: e.info });
  } else if (e.t === "lnof" || e.t === "lyesf") {
    const off = (e.t === "lnof") === !!redo;
    sop({ op: off ? "lnof" : "lyesf", keys: e.keys, info: e.info });
  } else if (e.t === "lgrab") {
    if (redo) sop({ op: "lgrab", keys: e.keys, info: e.info }, (r) => { e.ids = r.ids || []; });
    else { sop({ op: "delete", ids: e.ids }); sop({ op: "lshow", keys: e.keys }); for (const id of e.ids) sc.sel.delete(id); }
  }
  snotify(redo ? "↷ ทำซ้ำ" : "↶ ย้อนกลับ");
  glowSync(); panel();
}

// ---------------------------------------------------------------------
// มุมกล้องลัด
// ---------------------------------------------------------------------
function frameSel() {
  const c = selCenter(); if (!c) return;
  sc.cam.target = { ...c, z: c.z + 40 };
  let r = 150;
  for (const id of sc.sel) { const p = sc.props.get(id); if (p) r = Math.max(r, vlen(vsub(p, c)) * 2 + 150 * (p.scale || 1)); }
  if (sc.selLevel && sc.selLevel.bounds) r = Math.max(r, vlen(sc.selLevel.bounds.extent) * 2.5);
  sc.cam.dist = sclamp(r * 1.8, 80, 6000);
  camApply(false);
}
function viewPreset(name, ctrl) {
  const v = { front: [0, -5], right: [90, -5], top: [sc.cam.yaw, -89] }[name]; if (!v) return;
  sc.cam.yaw = swrap(v[0] + (ctrl && name !== "top" ? 180 : 0));
  sc.cam.pitch = name === "top" && ctrl ? 89 : v[1];
  camApply(false);
}

// ---------------------------------------------------------------------
// หน้าแผง
// ---------------------------------------------------------------------
function sui(name, data) { if (sc && sc.view !== null && sc.ready) Web.emit(sc.view, name, data); }
function panel() {
  if (!sc) return;
  const now = Date.now();
  if (now - (sc.panelAt || 0) < 50) { sc.panelDirty = true; return; }
  sc.panelAt = now; sc.panelDirty = false;
  const one = sc.sel.size === 1 ? sc.props.get([...sc.sel][0]) : null;
  const h = sc.hover;
  let hoverLabel = "";
  if (h && !sc.tf) hoverLabel = h.kind === "prop" ? (sc.props.get(h.id) || {}).name || "" : `🏛️ ${h.name || ""}`;
  sui("s:state", {
    status: sc.tf ? sc.tf.info || "" : sc.pend.size ? `ขยับ/หมุนแล้ว ${sc.pend.size} ชิ้น (ยังไม่บันทึก) · Enter = วาง · Esc = ยกเลิก` : "",
    selCount: sc.sel.size, one: one ? { name: one.name, model: one.model, ...poseOf(one) } : null,
    level: sc.selLevel ? { name: sc.selLevel.name, key: sc.selLevel.key, mesh: (sc.selLevel.info || {}).mesh || "", noF: sc.level.noF.includes(sc.selLevel.key) } : null,
    hover: hoverLabel, mx: sc.mouse.fx, my: sc.mouse.fy, snap: sc.snapSurface, ortho: sc.cam.ortho, undo: sc.undo.length, redo: sc.redo.length,
    total: sc.props.size, canLevel: sc.canLevel, canDelete: sc.canDelete, tf: !!sc.tf, camFailed: !!sc.camFailed,
    style: sc.style, gmode: sc.gmode, pend: sc.pend.size,
  });
}

// ---------------------------------------------------------------------
// เมาส์ / ปุ่ม
// ---------------------------------------------------------------------
function onMouse(d) {
  const m = sc.mouse;
  m.fx = Number(d.x); m.fy = Number(d.y); m.shift = !!d.shift; m.ctrl = !!d.ctrl; m.alt = !!d.alt;
  const dx = Number(d.dx) || 0, dy = Number(d.dy) || 0, btn = Number(d.buttons) || 0;
  // กล้อง: เมาส์กลาง (หรือ Alt+คลิกซ้าย) ลาก
  if (!sc.tf && ((btn & 4) || ((btn & 1) && m.alt && sc.navAlt))) {
    if (m.shift && (btn & 4)) {
      const b = camBasis(sc.cam), k = sc.cam.dist * 0.0018;
      sc.cam.target = vadd(vadd(sc.cam.target, b.right, -dx * k), b.up, dy * k);
    } else {
      sc.cam.yaw = swrap(sc.cam.yaw + dx * 0.35);
      sc.cam.pitch = sclamp(sc.cam.pitch - dy * 0.35, -89, 89);
    }
    camApply(false); sc.dragMoved = true;
    return;
  }
  if (sc.tf) { if (sc.tf.dragConfirm && !(btn & 1)) { tfConfirm(); return; } tfUpdate(); return; }
  if (btn & 1) { if (Math.hypot(m.fx - sc.downAt.fx, m.fy - sc.downAt.fy) > 0.004) sc.dragMoved = true; return; }
  // ชี้: gizmo ก่อน แล้วค่อยวัตถุ
  sc.gizHover = "";
  if (sc.giz && sc.giz.rings) {
    const scr = sscreen(), hit = pickRing({ x: m.fx * scr.W, y: m.fy * scr.H });
    if (hit) { sc.gizHover = `ring:${hit.field}`; sc.ringHit = hit; }
  } else if (sc.giz) {
    const scr = sscreen(), mp = { x: m.fx * scr.W, y: m.fy * scr.H }, b2 = proj(sc.giz.base);
    if (b2) for (const k of Object.keys(AX)) {
      const t2 = proj(vadd(sc.giz.base, AX[k], sc.giz.L)); if (!t2) continue;
      const vx = t2.x - b2.x, vy = t2.y - b2.y, l2 = vx * vx + vy * vy; let t = l2 ? ((mp.x - b2.x) * vx + (mp.y - b2.y) * vy) / l2 : 0; t = sclamp(t, 0, 1);
      if (Math.hypot(mp.x - (b2.x + vx * t), mp.y - (b2.y + vy * t)) < 12) { sc.gizHover = k; break; }
    }
  }
  const now = Date.now();
  if (!sc.gizHover && now - (sc.pickAt || 0) > 60) {
    sc.pickAt = now;
    const h = pickAt(m.fx, m.fy, m.ctrl);
    sc.hover = h ? { ...h, name: h.kind === "level" ? levelName(h) : "" } : null;
  } else if (sc.gizHover) sc.hover = null;
  panel();
}
function levelName(h) {
  const i = h.info || {};
  const mesh = i.mesh ? String(i.mesh).split("/").pop().split(".")[0] : "";
  return (mesh || i.actor || h.key || "").replace(/^SM_/, "").replace(/_/g, " ");
}
function onDown(d) {
  const m = sc.mouse; m.fx = Number(d.x); m.fy = Number(d.y); m.shift = !!d.shift; m.ctrl = !!d.ctrl; m.alt = !!d.alt;
  const b = Number(d.button);
  sc.downAt = { fx: m.fx, fy: m.fy }; sc.dragMoved = false;
  if (b === 0) {
    if (sc.tf) { tfConfirm(); sc.skipClick = true; return; }
    if (m.alt) { sc.navAlt = true; return; }
    if (sc.gizHover.startsWith("ring:")) { ringBegin(sc.ringHit); sc.skipClick = true; return; }
    if (sc.gizHover) { tfBegin("G", { axis: sc.gizHover, dragConfirm: true }); sc.skipClick = true; return; }
  } else if (b === 2) {
    if (sc.tf) { tfCancel(); return; }
  }
}
function onUp(d) {
  const b = Number(d.button);
  if (b === 0) {
    sc.navAlt = false;
    if (sc.tf && sc.tf.dragConfirm) { tfConfirm(); return; }
    if (sc.skipClick) { sc.skipClick = false; return; }
    if (sc.dragMoved) return;
    // คลิก = เลือก
    const h = pickAt(sc.mouse.fx, sc.mouse.fy, sc.mouse.ctrl);
    if (!h) { if (!sc.mouse.shift) { sc.sel.clear(); sc.selLevel = null; glowSync(); panel(); } return; }
    if (h.kind === "prop") setSel([h.id], sc.mouse.shift);
    else { sc.sel.clear(); sc.selLevel = { key: h.key, info: h.info, bounds: h.bounds, name: levelName(h) }; glowSync(); panel(); }
  }
}
function onWheel(d) {
  if (sc.tf) return;
  sc.cam.dist = sclamp(sc.cam.dist * (Number(d.d) > 0 ? 1.15 : 1 / 1.15), 40, 20000);
  camApply(false);
}
function onKey(d) {
  const code = String(d.code || ""), key = String(d.key || ""), shift = !!d.shift, ctrl = !!d.ctrl, alt = !!d.alt;
  sc.mouse.shift = shift; sc.mouse.ctrl = ctrl;
  const tf = sc.tf;
  if (code === sc.finishCode) { if (tf) tfConfirm(); sceneExit(); return; }
  if (tf) {
    if (code === "Escape") return tfCancel();
    if (code === "Enter" || code === "NumpadEnter") return tfConfirm();
    if (["KeyX", "KeyY", "KeyZ"].includes(code)) {
      const a = code.slice(3).toLowerCase();
      if (tf.axis === a && tf.excl === shift) { tf.axis = null; tf.excl = false; } else { tf.axis = a; tf.excl = shift && tf.mode !== "R"; }
      tf.accBase = 0; tf.acc = 0; tf.m0 = { ...sc.mouse }; tfUpdate(); return;
    }
    // เลข จุด ลบ อ่านจากตำแหน่งปุ่มก่อน แป้นไทยก็พิมพ์ได้
    const dg = /^Digit(\d)$/.exec(code), ch = dg && !shift ? dg[1] : { Period: ".", Minus: "-", NumpadDecimal: ".", NumpadSubtract: "-" }[code] || key;
    if (/^[0-9]$/.test(ch) || ch === "." || ch === "-") { tf.typed += ch; tfUpdate(); return; }
    if (code === "Backspace") { tf.typed = tf.typed.slice(0, -1); tfUpdate(); return; }
    if (code === "KeyG" || code === "KeyR" || code === "KeyS") { const mode = code.slice(3); if (mode !== tf.mode) { tfCancel(); tfBegin(mode); } return; }
    if (code === "ShiftLeft" || code === "ShiftRight" || code === "ControlLeft" || code === "ControlRight") { tfUpdate(); return; }
    return;
  }
  if (sc.style === "simple") {
    if (code === "KeyR" && !ctrl && !alt) { sc.gmode = sc.gmode === "rotate" ? "move" : "rotate"; sc.gizHover = ""; snotify(sc.gmode === "rotate" ? "⟳ โหมดหมุน (ลากวง)" : "✥ โหมดขยับ (ลากลูกศร)"); panel(); return; }
    if (code === "Enter" || code === "NumpadEnter") { if (!commitPending(false)) snotify("ยังไม่มีอะไรเปลี่ยน"); return; }
    if (code === "Escape") { if (!cancelPending() && (sc.sel.size || sc.selLevel)) { sc.sel.clear(); sc.selLevel = null; glowSync(); panel(); } return; }
    if (!ctrl && !alt && !shift && (code === "KeyG" || code === "KeyS" || code === "KeyY" || code === "KeyZ")) return;
  }
  if (ctrl && code === "KeyZ") return undoRedo(shift);
  if (ctrl && code === "KeyY") return undoRedo(true);
  if (alt && code === "KeyG") return dropToGround();
  if (alt && code === "KeyR") return quickPose(() => ({ pitch: 0, roll: 0 }), "รีเซ็ตการเอียงแล้ว");
  if (alt && code === "KeyS") return quickPose(() => ({ scale: 1 }), "ขนาดกลับเป็น 1 แล้ว");
  if (alt && code === "KeyA") { sc.sel.clear(); sc.selLevel = null; glowSync(); panel(); return; }
  if (shift && code === "KeyA") return sui("s:search", { open: true });
  if (shift && code === "KeyD") return duplicate();
  if (code === "KeyG" || code === "KeyR" || code === "KeyS") return tfBegin(code.slice(3));
  if (code === "KeyA") {
    const c = sc.cam.target, ids = [...sc.props.values()].filter((p) => vlen(vsub(p, c)) < 3000).map((p) => p.id);
    setSel(ids, false); snotify(`เลือก ${ids.length} ชิ้น (ในระยะ 30 ม.)`); return;
  }
  if (code === "KeyX" || code === "Delete") return askDelete();
  if (code === "Escape") { if (sc.sel.size || sc.selLevel) { sc.sel.clear(); sc.selLevel = null; glowSync(); panel(); } return; }
  if (code === "Numpad1") return viewPreset("front", ctrl);
  if (code === "Numpad3") return viewPreset("right", ctrl);
  if (code === "Numpad7") return viewPreset("top", ctrl);
  if (code === "Numpad5") return setOrtho(!sc.cam.ortho);
  if (code === "NumpadDecimal") return frameSel();
  if (code === "Numpad4" || code === "Numpad6") { sc.cam.yaw = swrap(sc.cam.yaw + (code === "Numpad4" ? -15 : 15)); return camApply(false); }
  if (code === "Numpad8" || code === "Numpad2") { sc.cam.pitch = sclamp(sc.cam.pitch + (code === "Numpad8" ? 15 : -15), -89, 89); return camApply(false); }
  if (code === "NumpadAdd" || code === "NumpadSubtract") { sc.cam.dist = sclamp(sc.cam.dist * (code === "NumpadAdd" ? 0.85 : 1.18), 40, 20000); return camApply(false); }
}
function dropToGround() {
  quickPose((p) => {
    try {
      const hit = World.lineTrace({ x: p.x, y: p.y, z: p.z + 20 }, { x: p.x, y: p.y, z: p.z - 10000 }, { objectTypes: ["worldStatic"] });
      if (hit && hit.location) return { z: sr2(hit.location.z) };
    } catch { /* ไม่เป็นไร */ }
    return {};
  }, "วางลงพื้นแล้ว");
}
function onUi(d) {
  const a = String(d.act || "");
  if (a === "add") return addFromSearch(String(d.model || ""), String(d.name || ""));
  if (a === "confirm") { const act = sc.confirmAct; sc.confirmAct = ""; if (!d.yes) return; if (act === "delete") doDelete(); else if (act === "lhide") levelHide(); return; }
  if (a === "snap") { sc.snapSurface = !sc.snapSurface; panel(); return; }
  if (a === "ortho") return setOrtho(!sc.cam.ortho);
  if (a === "view") return viewPreset(String(d.v || ""), !!d.ctrl);
  if (a === "frame") return frameSel();
  if (a === "undo") return undoRedo(false);
  if (a === "redo") return undoRedo(true);
  if (a === "delete") return askDelete();
  if (a === "dup") return duplicate();
  if (a === "grab" || a === "rotate" || a === "scale") return tfBegin({ grab: "G", rotate: "R", scale: "S" }[a]);
  if (a === "ground") return dropToGround();
  if (a === "resetTilt") return quickPose(() => ({ pitch: 0, roll: 0 }), "รีเซ็ตการเอียงแล้ว");
  if (a === "levelF") return levelToggleF();
  if (a === "exit") return sceneExit();
  if (a === "gmode") { sc.gmode = sc.gmode === "rotate" ? "move" : "rotate"; sc.gizHover = ""; panel(); return; }
  if (a === "place") { if (!commitPending(false)) snotify("ยังไม่มีอะไรเปลี่ยน"); return; }
  if (a === "cancelPend") { if (!cancelPending()) snotify("ไม่มีอะไรให้ยกเลิก"); return; }
  if (a === "set") {
    const f = String(d.field || ""), v = Number(d.value);
    if (!Number.isFinite(v) || sc.sel.size !== 1) return;
    quickPose((p) => (["pitch", "yaw", "roll"].includes(f) ? { [f]: sr2(swrap(v)) } : f === "scale" ? { scale: sclamp(v, 0.05, 20) } : ["x", "y", "z"].includes(f) ? { [f]: sr2(v) } : {}), "แก้ค่าแล้ว");
  }
}

// ---------------------------------------------------------------------
// เปิด / ปิด
// ---------------------------------------------------------------------
function codeOfKey(k) {
  k = String(k || "").toLowerCase();
  if (/^f\d{1,2}$/.test(k)) return k.toUpperCase();
  if (/^[a-z]$/.test(k)) return "Key" + k.toUpperCase();
  if (/^num\d$/.test(k)) return "Numpad" + k.slice(3);
  return ({ home: "Home", end: "End", insert: "Insert", delete: "Delete", pageup: "PageUp", pagedown: "PageDown" })[k] || "Home"; // v1.3.0 ค่าเริ่มต้น = ปุ่มเปิดเมนู ADMIN (Home)
}
function sceneStart(d) {
  sceneStop(true);
  let yaw = 0, target = null;
  try { const c = Camera.capture(); if (c && c.rotation) yaw = c.rotation.yaw; } catch { /* ไม่เป็นไร */ }
  try { const p = LocalPlayer.getPosition(); if (p) { const R = Math.PI / 180; target = { x: p.x + Math.cos(yaw * R) * 300, y: p.y + Math.sin(yaw * R) * 300, z: p.z - 40 }; } } catch { /* ไม่เป็นไร */ }
  sc = {
    props: new Map(), bounds: new Map(), sel: new Set(), selLevel: null, hover: null, gizHover: "", giz: null, tf: null,
    cam: { target: target || { x: 0, y: 0, z: 0 }, yaw, pitch: -30, dist: 650, ortho: false }, camLast: "", camPoseNow: null, camFailed: false,
    mouse: { fx: 0.5, fy: 0.5, shift: false, ctrl: false, alt: false }, downAt: { fx: 0, fy: 0 },
    undo: [], redo: [], pending: new Map(), snapSurface: false,
    moveStep: Number(d.moveStep) || 1, rotStep: Number(d.rotStep) || 15,
    canDelete: !!d.canDelete, canLevel: !!d.canLevel, selectLight: d.selectLight !== false, level: d.level || { hidden: [], noF: [] },
    style: d.editStyle === "blender" ? "blender" : "simple", gmode: "move", pend: new Map(), ringHit: null,
    finishCode: codeOfKey(d.adminKey || "home"), view: null, ready: false, timer: null, glowKey: "",
  };
  for (const p of d.list || []) sc.props.set(p.id, { ...p });
  try { LocalPlayer.stopPlayerInput(); } catch { /* ไม่เป็นไร */ }
  Events.emit("portkey:uiOpen", true);
  try { sc.view = Web.createView(SUI, { focus: true, zIndex: 150 }); } catch (e) {
    snotify(`[${SRES}] เปิดโหมดจัดฉากไม่ได้: ${e && e.message ? e.message : e}`);
    Events.emitServer("pkprops:sop", { op: "stop" }); return;
  }
  try { Game.lockControls(true); sc.locked = true; } catch { /* ไม่เป็นไร */ }
  const id = sc.view;
  Web.on(id, "s:ready", () => {
    if (!sc || sc.view !== id) return;
    sc.ready = true;
    sui("s:boot", { adminKey: d.adminKey || "home", canLevel: sc.canLevel, canDelete: sc.canDelete, flags: d.flags || {}, style: sc.style });
    panel();
  });
  Web.on(id, "s:mouse", (raw) => { if (sc) onMouse(sparse(raw) || {}); });
  Web.on(id, "s:down", (raw) => { if (sc) onDown(sparse(raw) || {}); });
  Web.on(id, "s:up", (raw) => { if (sc) onUp(sparse(raw) || {}); });
  Web.on(id, "s:wheel", (raw) => { if (sc) onWheel(sparse(raw) || {}); });
  Web.on(id, "s:key", (raw) => { if (sc) onKey(sparse(raw) || {}); });
  Web.on(id, "s:ui", (raw) => { if (sc) onUi(sparse(raw) || {}); });
  sc.timer = setInterval(() => {
    if (!sc) return;
    if (sc.moveDirty && sc.tf && sc.tf.out) { sc.moveDirty = false; sc.moveSent = Date.now(); sop({ op: "move", items: [...sc.tf.out].map(([pid, pose]) => ({ id: pid, ...pose })) }); }
    if (sc.panelDirty) panel();
    draw();
  }, 33);
  camApply(true);
  panel();
}
function sceneExit() { commitPending(true); Events.emitServer("pkprops:sop", { op: "stop" }); }
function sceneStop(silent) {
  if (!sc) return;
  const s = sc; sc = null;
  clearInterval(s.timer);
  if (s.view !== null) { try { Web.destroyView(s.view); } catch { /* ไม่เป็นไร */ } }
  sclear();
  if (s.locked) { try { Game.lockControls(false); } catch { /* ไม่เป็นไร */ } }
  if (!s.camFailed) {
    if (s.cam.ortho) { try { Camera.setLens({ projection: "perspective", fov: FOV }); } catch { /* ไม่เป็นไร */ } }
    try { Camera.restore(); } catch { /* ไม่เป็นไร */ }
  }
  try { LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ }
  Events.emit("portkey:uiOpen", false);
  if (!silent) snotify("ออกจากโหมดจัดฉากแล้ว");
}

Events.on("pkprops:scene", (raw) => { const d = sparse(raw) || {}; if (d.on) sceneStart(d); else sceneStop(false); });
Events.on("pkprops:sprops", (raw) => {
  const d = sparse(raw); if (!sc || !d) return;
  const keep = sc.tf ? sc.tf.start : null;
  const next = new Map();
  for (const p of d.list || []) {
    const cur = sc.props.get(p.id);
    next.set(p.id, keep && keep.has(p.id) && cur ? { ...p, ...poseOf(cur) } : { ...p });
  }
  sc.props = next;
  for (const id of [...sc.sel]) if (!sc.props.has(id)) sc.sel.delete(id);
  if (sc.afterSync) { const f = sc.afterSync; sc.afterSync = null; try { f(); } catch (e) { console.warn(`[${SRES}] afterSync`, e); } }
  panel();
});
Events.on("pkprops:sres", (raw) => {
  const d = sparse(raw); if (!sc || !d) return;
  if (d.level) sc.level = d.level;
  const cb = sc.pending.get(d.req); sc.pending.delete(d.req);
  if (cb) { try { cb(d); } catch (e) { console.warn(`[${SRES}] sres`, e); } }
  panel();
});
Events.on("resourceStop", (name) => { if (name === SRES) sceneStop(true); });
})();
