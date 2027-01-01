// =====================================================================
// Portkey_Farm (ฝั่งผู้เล่น) v2.3.2: กำหนดจุดปลูกในเกม + ลากด้วยเมาส์ + ตั้งบัวรดน้ำ + วางกระถางแบบวางพร็อพ
//  pkfarm:setup = 3 ขั้น: 1 เลือกกระถาง (วงเรือง + F / คลิก) › 2 ช่องปลูก (วงบนดิน คลิกเพิ่ม/เลือก/ย้าย) › 3 ลากพืช (ลูกศร + วงหมุน + ล้อเมาส์)
//  pkfarm:giz   = ลากย้ายกระถาง (ลูกศร) · mode "can" = ตั้งบัวลอยรดน้ำ (ลูกศร + วงหมุน + ล้อเมาส์)
//  Tab = สลับ 🚶 เดิน (เดิน/หมุนกล้องได้ปกติ) กับ 🖱️ คลิก-ลาก (ตัวละครหยุด เมาส์ใช้ในฉาก)
// ใช้วิธีเดียวกับโหมดจัดฉากของ Portkey_Props: หน้าเว็บใสทั้งจอรับเมาส์ แล้ววาดลูกศรด้วย Shapes
// =====================================================================
(() => {
  const RES = "Portkey_Farm";
  const UI = `fw://resources/${RES}/ui/gizmo.html`;
  const PREFIX = `${RES}:gz:`;
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  // แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
  const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
  const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, quiet: true, ...d })); return true; } catch { return false; } };
  const notify = (t, ok) => { if (note({ text: String(t), ok })) return; try { Game.notify(t); } catch { /* ไม่เป็นไร */ } };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const wrapDeg = (d) => { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; };
  const R2 = Math.PI / 180;

  let gz = null;        // { setup, step, walk, base, anchor, pose, rings, sel, view, ready, drag, hover, camLook, L, timer, sentAt, dirty, d }
  let lineMode = 0;     // 1 = { start, end }, 2 = { from, to }
  const live = new Map();

  // ---- จอ / กล้อง ----
  function screenSize() { try { const s = Web.getScreenSize(); if (s && s.width) return { W: s.width, H: s.height }; } catch { /* ค่าเริ่มต้น */ } return { W: 1920, H: 1080 }; }
  function camInfo() { try { return Camera.capture(); } catch { return null; } }
  let nativeProject = true;
  function project(p, cam, scr) {
    if (nativeProject) {
      try {
        if (typeof Camera.worldToScreen === "function") { const f = Camera.worldToScreen(p); if (f === null) return null; if (f && Number.isFinite(f.x)) return { x: f.x * scr.W, y: f.y * scr.H }; }
        else nativeProject = false;
      } catch { nativeProject = false; }
    }
    if (!cam || !cam.position || !cam.rotation) return null;
    const yaw = cam.rotation.yaw * R2, pitch = cam.rotation.pitch * R2;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const fwd = { x: cp * cy, y: cp * sy, z: sp }, right = { x: -sy, y: cy, z: 0 }, up = { x: -sp * cy, y: -sp * sy, z: cp };
    const d = { x: p.x - cam.position.x, y: p.y - cam.position.y, z: p.z - cam.position.z };
    const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z;
    if (depth < 5) return null;
    const focal = (scr.W / 2) / Math.tan((((cam.lens && cam.lens.fov) || 90) * R2) / 2);
    return { x: scr.W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth, y: scr.H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth };
  }
  function distToSeg(m, a, b) {
    const vx = b.x - a.x, vy = b.y - a.y, len2 = vx * vx + vy * vy;
    const t = clamp(len2 > 0 ? ((m.x - a.x) * vx + (m.y - a.y) * vy) / len2 : 0, 0, 1);
    return Math.hypot(m.x - (a.x + vx * t), m.y - (a.y + vy * t));
  }

  // ---- ลูกศร: ทิศตามกระถาง ----
  const dragMode = () => !!gz && !!gz.base && !(gz.d && gz.d.mode === "hp") && (!gz.setup || gz.step === 3);
  function dirs() {
    const y = (gz.base.yaw || 0) * R2, c = Math.cos(y), s = Math.sin(y);
    return { f: { x: c, y: s, z: 0 }, r: { x: -s, y: c, z: 0 }, u: { x: 0, y: 0, z: 1 } };
  }
  function center() {
    const D = dirs(), a = gz.anchor, p = gz.pose;
    const f = a.f + p.f, r = a.r + p.r, u = a.u + p.u;
    return { x: gz.base.x + D.f.x * f + D.r.x * r, y: gz.base.y + D.f.y * f + D.r.y * r, z: gz.base.z + u };
  }
  const add = (p, d, s) => ({ x: p.x + d.x * s, y: p.y + d.y * s, z: p.z + d.z * s });
  const AX = { f: { r: 1, g: 0.2, b: 0.2, a: 1 }, r: { r: 0.25, g: 1, b: 0.3, a: 1 }, u: { r: 0.3, g: 0.5, b: 1, a: 1 } };
  const GOLD = { r: 1, g: 0.82, b: 0.35, a: 1 }, HOT = { r: 1, g: 0.95, b: 0.2, a: 1 }, CYAN = { r: 0.37, g: 0.83, b: 0.91, a: 1 }, ROSE = { r: 1, g: 0.45, b: 0.75, a: 1 };
  const SEG = 28;
  const ringPt = (c, R, t) => ({ x: c.x + Math.cos(t) * R, y: c.y + Math.sin(t) * R, z: c.z });
  // v2.6.3 วงฟ้า (โหมดบัว): วงตั้งฉากกับพื้นตามทิศที่หันอยู่ ลากเพื่อเอียงหัวบัว/สายน้ำ
  const noRot = () => !!gz && !!gz.d && !!gz.d.noRot;   // v3.14.0 ตั้งฝน: ลูกศรอย่างเดียว ไม่มีวงหมุน
  const canMode = () => !!gz && !gz.setup && !!gz.d && gz.d.mode === "can" && !!gz.d.can;
  const tiltKey = () => (gz.d.target === "water" ? "wTilt" : "tilt");
  const faceYaw = () => ((gz.base.yaw || 0) + (gz.pose.rot || 0)) * R2;
  // v2.7.8 วงแดง = เอียงข้าง (ระนาบตั้งฉากกับหน้าบัว)
  const sRingPt = (c, R, t) => { const fy = faceYaw() + Math.PI / 2; return { x: c.x + Math.cos(fy) * Math.cos(t) * R, y: c.y + Math.sin(fy) * Math.cos(t) * R, z: c.z + Math.sin(t) * R }; };
  const rollOn = () => canMode() && gz.d.target !== "water";
  const vRingPt = (c, R, t) => { const fy = faceYaw(); return { x: c.x + Math.cos(fy) * Math.cos(t) * R, y: c.y + Math.sin(fy) * Math.cos(t) * R, z: c.z + Math.sin(t) * R }; };

  // ---- วาด ----
  function shapeSet(key, opts) {
    const k = PREFIX + key, js = JSON.stringify(opts);
    if (live.get(k) === js) return;
    try {
      if (live.has(k) && typeof Shapes.update === "function") { const { type, ...rest } = opts; Shapes.update(k, rest); }
      else Shapes.create(k, opts);
      live.set(k, js);
    } catch (e) {
      if (opts.type === "line" && lineMode !== 2) {
        lineMode = 2;
        const alt = { type: "line", from: opts.start, to: opts.end, color: opts.color, thickness: opts.thickness };
        try { Shapes.create(k, alt); live.set(k, JSON.stringify(alt)); } catch (e2) { console.warn(`[${RES}] line failed`, e2); }
      } else console.warn(`[${RES}] shape failed`, e);
    }
  }
  function line(key, a, b, color, thickness) { if (!lineMode) lineMode = 1; shapeSet(key, lineMode === 2 ? { type: "line", from: a, to: b, color, thickness } : { type: "line", start: a, end: b, color, thickness }); }
  function dropShape(k) { try { Shapes.destroy(k); } catch { /* ไม่เป็นไร */ } live.delete(k); }
  function clearShapes(keep) { for (const k of [...live.keys()]) if (!keep || !keep(k)) dropShape(k); }
  function size(cam) { if (!cam || !cam.position) return 60; const c = center(); return clamp(Math.hypot(c.x - cam.position.x, c.y - cam.position.y, c.z - cam.position.z) * 0.14, 20, 300); }
  // วงช่องปลูกบนดิน (ขั้น 2)
  function drawRings() {
    const rings = gz.rings || [];
    rings.forEach((r, i) => {
      const on = i === gz.sel, col = on ? GOLD : CYAN;
      shapeSet(`slot:${i}`, { type: "ring", center: { x: r.x, y: r.y, z: r.z + 2 }, radius: r.r, ground: false, color: col, fill: { ...col, a: on ? 0.3 : 0.12 }, thickness: on ? 4 : 3 });
      shapeSet(`slotc:${i}`, { type: "cylinder", center: { x: r.x, y: r.y, z: r.z }, radius: 0.8, height: on ? 60 : 30, color: col });
    });
    clearShapes((k) => { const m = /:(slot|slotc):(\d+)$/.exec(k); return !m || Number(m[2]) < rings.length; });
  }
  // v2.3.1 ขอบเขตต้นไม้: สี่เหลี่ยมแบนบนพื้น + ลูกศรด้านหน้า (แทนต้นตัวอย่างทุกต้น)
  const GREEN = { r: 0.35, g: 1, b: 0.45, a: 1 }, RED = { r: 1, g: 0.3, b: 0.3, a: 1 };
  function drawArea(tag, c, yawDeg, a, col) {
    const y = yawDeg * R2, cs = Math.cos(y), sn = Math.sin(y), z = c.z + (a.u || 0) + 2;
    const P = (f, r) => ({ x: c.x + f * cs - r * sn, y: c.y + f * sn + r * cs, z });
    const k = [P(a.f0, a.r0), P(a.f1, a.r0), P(a.f1, a.r1), P(a.f0, a.r1)];
    for (let i = 0; i < 4; i++) line(`${tag}:e${i}`, k[i], k[(i + 1) % 4], col, 3);
    const faint = { ...col, a: 0.35 };
    for (let i = 1; i < 6; i++) { const f = a.f0 + ((a.f1 - a.f0) * i) / 6; line(`${tag}:h${i}`, P(f, a.r0), P(f, a.r1), faint, 1); }
    const fm = (a.f0 + a.f1) / 2, rm = (a.r0 + a.r1) / 2, tip = P(a.f1 + 25, rm);
    line(`${tag}:fw`, P(fm, rm), tip, col, 3);
    line(`${tag}:fa`, tip, P(a.f1 + 10, rm - 10), col, 3);
    line(`${tag}:fb`, tip, P(a.f1 + 10, rm + 10), col, 3);
    shapeSet(`${tag}:c`, { type: "cylinder", center: P(fm, rm), radius: 1.2, height: 40, color: col });
  }
  const dropTag = (tag) => clearShapes((k) => !k.startsWith(PREFIX + tag + ":"));
  function draw() {
    if (!gz) return;
    if (!gz.setup && gz.d && gz.d.area && gz.base) { const c = center(); drawArea("ar", c, (gz.base.yaw || 0) + (gz.pose.rot || 0), gz.d.area, GOLD); }
    if (gz.setup && gz.step === 2) { clearShapes((k) => /:(slot|slotc):/.test(k)); return drawRings(); }
    if (!dragMode()) return clearShapes();
    clearShapes((k) => !/:(slot|slotc):/.test(k));
    const cam = camInfo(); const L = size(cam); gz.L = L;
    const c = center(), D = dirs(), th = clamp(L * 0.05, 1.5, 10);
    shapeSet("hub", { type: "sphere", center: c, radius: th * 1.6, color: { r: 1, g: 1, b: 1, a: 1 }, fill: { r: 1, g: 1, b: 1, a: 0.7 }, thickness: 1, segments: 12 });
    for (const k of ["f", "r", "u"]) {
      const hot = gz.hover === k || (gz.drag && gz.drag.axis === k), col = hot ? HOT : AX[k];
      const tip = add(c, D[k], L);
      line(`ax:${k}`, c, tip, col, hot ? th * 1.6 : th);
      shapeSet(`tip:${k}`, { type: "sphere", center: tip, radius: th * 2.2, color: col, fill: { ...col, a: 0.85 }, thickness: 1, segments: 12 });
    }
    if (!noRot()) {
      const hotR = gz.hover === "rot" || (gz.drag && gz.drag.ring), colR = hotR ? HOT : GOLD, R = L * 0.75;
      for (let i = 0; i < SEG; i++) line(`ring:${i}`, ringPt(c, R, (i / SEG) * Math.PI * 2), ringPt(c, R, ((i + 1) / SEG) * Math.PI * 2), colR, hotR ? th * 1.3 : th * 0.7);
      const fy = ((gz.base.yaw || 0) + (gz.pose.rot || 0)) * R2;
      line("face", c, { x: c.x + Math.cos(fy) * R, y: c.y + Math.sin(fy) * R, z: c.z }, colR, th * 0.7);
    }
    if (canMode()) {
      const hotT = gz.hover === "tilt" || (gz.drag && gz.drag.tilt), colT = hotT ? HOT : CYAN, RT = L * 0.6;
      for (let i = 0; i < SEG; i++) line(`tring:${i}`, vRingPt(c, RT, (i / SEG) * Math.PI * 2), vRingPt(c, RT, ((i + 1) / SEG) * Math.PI * 2), colT, hotT ? th * 1.3 : th * 0.7);
      const tv = -(Number(gz.d.can[tiltKey()]) || 0) * R2;   // เอียงลง = ค่าบวก
      line("tface", c, vRingPt(c, RT, tv), colT, th);
    }
    if (rollOn()) {
      const hotS = gz.hover === "roll" || (gz.drag && gz.drag.roll), colS = hotS ? HOT : ROSE, RS = L * 0.5;
      for (let i = 0; i < SEG; i++) line(`sring:${i}`, sRingPt(c, RS, (i / SEG) * Math.PI * 2), sRingPt(c, RS, ((i + 1) / SEG) * Math.PI * 2), colS, hotS ? th * 1.3 : th * 0.7);
      line("sface", c, sRingPt(c, RS, Math.PI / 2 + (Number(gz.d.can.roll) || 0) * R2), colS, th);
    }
  }

  // ---- เมาส์ลากลูกศร ----
  function pick(m) {
    const cam = camInfo(), scr = screenSize(), L = gz.L || size(cam), c = center(), D = dirs();
    const c2 = project(c, cam, scr); if (!c2) return null;
    let best = null, bestD = 14;
    for (const k of ["f", "r", "u"]) {
      const t2 = project(add(c, D[k], L), cam, scr); if (!t2) continue;
      const d = Math.min(distToSeg(m, c2, t2), Math.hypot(m.x - t2.x, m.y - t2.y) - 4);
      if (d < bestD) { bestD = d; best = k; }
    }
    const R = L * 0.75; let prev = null;
    if (!noRot()) for (let i = 0; i <= SEG; i++) {
      const p2 = project(ringPt(c, R, (i / SEG) * Math.PI * 2), cam, scr);
      if (p2 && prev) { const d = distToSeg(m, prev, p2); if (d < bestD) { bestD = d; best = "rot"; gz.grabT = ((i - 0.5) / SEG) * Math.PI * 2; } }
      prev = p2;
    }
    if (canMode()) {
      const RT = L * 0.6; let pv = null;
      for (let i = 0; i <= SEG; i++) {
        const p2 = project(vRingPt(c, RT, (i / SEG) * Math.PI * 2), cam, scr);
        if (p2 && pv) { const d = distToSeg(m, pv, p2); if (d < bestD) { bestD = d; best = "tilt"; gz.grabT = ((i - 0.5) / SEG) * Math.PI * 2; } }
        pv = p2;
      }
    }
    if (rollOn()) {
      const RS = L * 0.5; let pv = null;
      for (let i = 0; i <= SEG; i++) {
        const p2 = project(sRingPt(c, RS, (i / SEG) * Math.PI * 2), cam, scr);
        if (p2 && pv) { const d = distToSeg(m, pv, p2); if (d < bestD) { bestD = d; best = "roll"; gz.grabT = ((i - 0.5) / SEG) * Math.PI * 2; } }
        pv = p2;
      }
    }
    return best;
  }
  // v2.6.11 ลากวงหมุนตามมุมรอบจุดกลางบนจอ (เดิมใช้เส้นสัมผัสจุดที่จับ ลากไกลแล้วหมุนกลับทาง/ช้าลง)
  // วงที่เห็นเกือบเป็นเส้นตรง (มองจากด้านข้าง) ยังใช้แบบเส้นสัมผัส
  function ringGrab(m, c2, a2, b2, eps) {
    const ang = (p) => Math.atan2(p.y - c2.y, p.x - c2.x);
    let dA = ang(b2) - ang(a2); if (dA > Math.PI) dA -= 2 * Math.PI; if (dA < -Math.PI) dA += 2 * Math.PI;
    const r = Math.hypot(m.x - c2.x, m.y - c2.y);
    if (Math.abs(dA / eps) < 0.35 || r < 12) return null;
    return { c2, sgn: dA > 0 ? 1 : -1, rate: Math.min(1, Math.abs(dA / eps)), last: ang(m), acc: 0 };
  }
  function ringDelta(g, m) {   // องศาโลกที่หมุนไปตั้งแต่เริ่มลาก
    const a = Math.atan2(m.y - g.c2.y, m.x - g.c2.x);
    let d = a - g.last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    g.last = a; g.acc += d;
    return (g.acc * g.sgn * 180) / Math.PI;
  }
  function beginDrag(m) {
    const hit = pick(m); if (!hit) return;
    const cam = camInfo(), scr = screenSize(), c = center(), c2 = project(c, cam, scr); if (!c2) return;
    if (hit === "roll") {
      const RS = gz.L * 0.5, t = gz.grabT || 0, eps = 0.05;
      const a2 = project(sRingPt(c, RS, t), cam, scr), b2 = project(sRingPt(c, RS, t + eps), cam, scr); if (!a2 || !b2) return;
      const tx = b2.x - a2.x, ty = b2.y - a2.y, len = Math.hypot(tx, ty); if (len < 0.01) return;
      gz.drag = { roll: true, m0: m, t0: Number(gz.d.can.roll) || 0, tan: { x: tx / len, y: ty / len }, pxPerRad: Math.max(20, len / eps), sent: 0, g: ringGrab(m, c2, a2, b2, eps) };
    } else if (hit === "tilt") {
      const RT = gz.L * 0.6, t = gz.grabT || 0, eps = 0.05;
      const a2 = project(vRingPt(c, RT, t), cam, scr), b2 = project(vRingPt(c, RT, t + eps), cam, scr); if (!a2 || !b2) return;
      const tx = b2.x - a2.x, ty = b2.y - a2.y, len = Math.hypot(tx, ty); if (len < 0.01) return;
      gz.drag = { tilt: true, m0: m, t0: Number(gz.d.can[tiltKey()]) || 0, tan: { x: tx / len, y: ty / len }, pxPerRad: Math.max(20, len / eps), sent: 0, g: ringGrab(m, c2, a2, b2, eps) };
    } else if (hit !== "rot") {
      const t2 = project(add(c, dirs()[hit], gz.L), cam, scr); if (!t2) return;
      gz.drag = { axis: hit, m0: m, start: { ...gz.pose }, v: { x: t2.x - c2.x, y: t2.y - c2.y }, L: gz.L };
    } else {
      const R = gz.L * 0.75, t = gz.grabT || 0, eps = 0.05;
      const a2 = project(ringPt(c, R, t), cam, scr), b2 = project(ringPt(c, R, t + eps), cam, scr); if (!a2 || !b2) return;
      const tx = b2.x - a2.x, ty = b2.y - a2.y, len = Math.hypot(tx, ty); if (len < 0.01) return;
      gz.drag = { ring: true, m0: m, start: { ...gz.pose }, tan: { x: tx / len, y: ty / len }, pxPerRad: Math.max(20, len / eps), g: ringGrab(m, c2, a2, b2, eps) };
    }
    draw(); panel();
  }
  function dragTo(m, fine) {
    const d = gz.drag; if (!d) return;
    const k = fine ? 0.2 : 1;
    if (d.roll) {
      const along = (m.x - d.m0.x) * d.tan.x + (m.y - d.m0.y) * d.tan.y;
      const turn = d.g ? ringDelta(d.g, m) : (along / d.pxPerRad) * (180 / Math.PI);
      const val = Math.max(-90, Math.min(90, Math.round(d.t0 + turn * k)));
      if (val !== gz.d.can.roll) {
        gz.d.can = { ...gz.d.can, roll: val };
        const now = Date.now(); if (now - d.sent > 120) { d.sent = now; Events.emitServer("pkfarm:gizOp", { op: "set", v: { k: "roll", val } }); }
      }
      panel(); draw(); return;
    }
    if (d.tilt) {
      const along = (m.x - d.m0.x) * d.tan.x + (m.y - d.m0.y) * d.tan.y;
      const turn = d.g ? ringDelta(d.g, m) : (along / d.pxPerRad) * (180 / Math.PI);   // องศาตามทิศวง (มุมวงเพิ่ม = เงยขึ้น)
      const val = Math.max(-90, Math.min(90, Math.round(d.t0 - turn * k)));
      if (val !== gz.d.can[tiltKey()]) {
        gz.d.can = { ...gz.d.can, [tiltKey()]: val };
        const now = Date.now(); if (now - d.sent > 120) { d.sent = now; Events.emitServer("pkfarm:gizOp", { op: "set", v: { k: tiltKey(), val } }); }
      }
      panel(); draw(); return;
    }
    if (d.axis) {
      const len2 = d.v.x * d.v.x + d.v.y * d.v.y; if (len2 < 4) return;
      const t = (((m.x - d.m0.x) * d.v.x + (m.y - d.m0.y) * d.v.y) / len2) * d.L * k;
      gz.pose = { ...gz.pose, [d.axis]: Math.round(d.start[d.axis] + t) };
    } else {
      const along = (m.x - d.m0.x) * d.tan.x + (m.y - d.m0.y) * d.tan.y;
      const deg = (d.g ? ringDelta(d.g, m) : (along / d.pxPerRad) * (180 / Math.PI)) * k;
      gz.pose = { ...gz.pose, rot: Math.round(wrapDeg(d.start.rot + deg)) };
    }
    push(false); panel(); draw();
  }
  function endDrag() {
    if (!gz || !gz.drag) return;
    const d = gz.drag; gz.drag = null;
    if (d.tilt) Events.emitServer("pkfarm:gizOp", { op: "set", v: { k: tiltKey(), val: gz.d.can[tiltKey()] } });
    else if (d.roll) Events.emitServer("pkfarm:gizOp", { op: "set", v: { k: "roll", val: gz.d.can.roll || 0 } });
    else push(true);
    panel(); draw();
  }

  // ---- คลิกในฉาก: เส้นจากกล้องผ่านจุดที่คลิก ----
  function rayAt(fx, fy) {
    try {
      if (typeof Camera.screenToRay === "function") {
        let r = null; try { r = Camera.screenToRay(fx, fy); } catch { r = Camera.screenToRay({ x: fx, y: fy }); }
        if (r && r.origin && r.dir) return { o: r.origin, d: r.dir };
      }
    } catch { /* คำนวณเอง */ }
    const cam = camInfo(); if (!cam || !cam.position || !cam.rotation) return null;
    const scr = screenSize(), yaw = cam.rotation.yaw * R2, pitch = cam.rotation.pitch * R2;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const fwd = { x: cp * cy, y: cp * sy, z: sp }, right = { x: -sy, y: cy, z: 0 }, up = { x: -sp * cy, y: -sp * sy, z: cp };
    const t = Math.tan((((cam.lens && cam.lens.fov) || 90) * R2) / 2), nx = fx * 2 - 1, ny = (1 - fy * 2) * (scr.H / scr.W);
    const d = { x: fwd.x + right.x * nx * t + up.x * ny * t, y: fwd.y + right.y * nx * t + up.y * ny * t, z: fwd.z + up.z * ny * t };
    const L = Math.hypot(d.x, d.y, d.z) || 1;
    return { o: cam.position, d: { x: d.x / L, y: d.y / L, z: d.z / L } };
  }
  function aimClick(fx, fy) {
    const r = rayAt(fx, fy); if (!r) return notify("คลิกไม่ได้ (อ่านกล้องไม่ได้)");
    const end = { x: r.o.x + r.d.x * 60000, y: r.o.y + r.d.y * 60000, z: r.o.z + r.d.z * 60000 };
    let hit = null; try { hit = World.lineTrace(r.o, end); } catch { hit = null; }
    const at = hit && (hit.location || hit.position || hit.point);
    if (!at) return Events.emitServer("pkfarm:aimHit", { x: null });
    Events.emitServer("pkfarm:aimHit", { x: at.x, y: at.y, z: at.z });
  }

  // ---- ส่งค่าให้เซิร์ฟ ----
  function push(force) {
    if (!gz || !gz.base) return;
    const now = Date.now();
    if (!force && now - gz.sentAt < 120) { gz.dirty = true; return; }
    gz.sentAt = now; gz.dirty = false;
    Events.emitServer("pkfarm:gizSet", { pose: gz.pose });
  }
  function panel() {
    if (!gz || gz.view === null || !gz.ready) return;
    Web.emit(gz.view, "g:state", { ...gz.d, pose: gz.pose, walk: !!gz.walk, hover: gz.hover || "", drag: !!gz.drag, cam: !!gz.camLook });
  }

  // ---- 🚶 เดิน / 🖱️ คลิก-ลาก ----
  let locked = false;
  function setLock(on) { if (on === locked) return; try { Game.lockControls(on); } catch { /* ไม่เป็นไร */ } locked = on; }
  function setInput(click) {
    setLock(click);
    try { if (click) LocalPlayer.stopPlayerInput(); else LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ }
    try { Web.focusView(gz.view, click); } catch { /* ไม่เป็นไร */ }
  }
  function setWalk(on) {
    if (!gz || !gz.setup || !!gz.walk === on) return;
    gz.walk = on; gz.lastToggle = Date.now();
    gz.drag = null; gz.hover = "";
    if (gz.camLook) gz.camLook = false;
    setInput(!on); panel(); draw();
  }
  const toggleWalk = () => { if (gz && gz.setup && Date.now() - (gz.lastToggle || 0) > 300) setWalk(!gz.walk); };
  function setCamLook(on) {
    if (!gz || gz.walk || gz.camLook === on) return;
    gz.camLook = on;
    if (on) { gz.drag = null; gz.hover = ""; }
    try { Web.focusView(gz.view, !on); } catch { /* ไม่เป็นไร */ }
    setLock(!on); panel(); draw();
  }
  function op(name, v) {
    if (!gz) return;
    if (name === "walk") return toggleWalk();
    if (gz.setup) return void Events.emitServer("pkfarm:setupOp", { op: name, v });
    Events.emitServer("pkfarm:gizOp", { op: name, v });
  }

  // ---- เปิด / ปิด ----
  function apply(d, setup) {
    const prevStep = gz.step;
    gz.d = d;
    gz.setup = setup;
    gz.step = setup ? Number(d.step) || 1 : 0;
    gz.rings = d.rings || [];
    gz.sel = Number.isFinite(Number(d.sel)) ? Number(d.sel) : -1;
    gz.base = d.base || null;
    gz.anchor = d.anchor || { u: 0, r: 0, f: 0 };
    if (!gz.drag) gz.pose = { u: 0, r: 0, f: 0, rot: 0, scale: 1, ...(d.pose || {}) };
    // เปลี่ยนขั้น: ขั้น 1 เริ่มที่โหมดเดิน (เดินไปหากระถาง) · ขั้น 2-3 เริ่มที่โหมดคลิก
    if (setup && prevStep !== gz.step) setWalk(gz.step === 1);
  }
  function start(d, setup) {
    if (gz && gz.setup !== setup) stop();
    if (gz) { apply(d, setup); panel(); draw(); return; }
    gz = { setup, step: 0, walk: false, view: null, ready: false, drag: null, hover: "", camLook: false, L: 60, timer: null, sentAt: 0, dirty: false, camKey: null, keys: [], lastToggle: 0 };
    Events.emit("portkey:uiOpen", true);
    try { gz.view = Web.createView(UI, { focus: true, zIndex: 160 }); Events.emit("pkfarm:gzPanel", true); } catch (e) {
      notify(`[${RES}] เปิดหน้าลากไม่ได้: ${e && e.message ? e.message : e}`);
      Events.emitServer(setup ? "pkfarm:setupOp" : "pkfarm:gizOp", { op: "done" });
      gz = null; return;
    }
    setInput(true);
    apply(d, setup);
    const id = gz.view;
    Web.on(id, "g:ready", () => { if (!gz || gz.view !== id) return; gz.ready = true; panel(); });
    Web.on(id, "g:move", (raw) => {
      if (!gz || gz.camLook || gz.walk || !dragMode()) return;
      const d2 = parse(raw) || {}, scr = screenSize(), m = { x: Number(d2.x) * scr.W, y: Number(d2.y) * scr.H };
      if (!Number.isFinite(m.x)) return;
      if (gz.drag) return dragTo(m, !!d2.shift);
      const h = pick(m) || "";
      if (h !== gz.hover) { gz.hover = h; draw(); panel(); }
    });
    Web.on(id, "g:down", (raw) => {
      if (!gz || gz.walk) return;
      const d2 = parse(raw) || {};
      if (Number(d2.button) === 2) return setCamLook(true);
      if (Number(d2.button) !== 0 || gz.camLook) return;
      if (gz.setup && gz.step < 3) return aimClick(Number(d2.x), Number(d2.y));
      if (!dragMode()) return;
      const scr = screenSize();
      beginDrag({ x: Number(d2.x) * scr.W, y: Number(d2.y) * scr.H });
    });
    Web.on(id, "g:up", () => endDrag());
    Web.on(id, "g:op", (raw) => { const d2 = parse(raw) || {}; op(String(d2.op || ""), d2.v); });
    Web.on(id, "g:scale", (raw) => {
      if (!gz || !dragMode() || (!gz.setup && !(gz.d && (gz.d.mode === "can" || gz.d.scaleOk)))) return;   // v3.20.0 scaleOk = ถังหมัก
      const v = Number((parse(raw) || {}).v); if (!Number.isFinite(v)) return;
      gz.pose = { ...gz.pose, scale: Math.round(clamp((gz.pose.scale || 1) + v, 0.1, 5) * 100) / 100 };
      push(true); panel();
    });
    const bind = (k, fn) => { try { Key.bind(k, "both", fn); gz.keys.push([k, fn]); } catch { /* ไม่เป็นไร */ } };
    const isDown = (s) => s === "down" || s === true || s === 1;
    // โหมดเดิน: หน้าเว็บไม่ได้รับคีย์ ใช้ Key.bind แทน
    bind("tab", (k, s) => { if (gz && gz.walk && isDown(s)) toggleWalk(); });
    bind("f", (k, s) => { if (gz && gz.walk && gz.setup && gz.step === 1 && isDown(s)) op("pickNear"); });
    bind("backspace", (k, s) => { if (gz && gz.walk && isDown(s)) op("cancel"); });
    bind("v", (k, s) => { if (gz && !gz.setup && gz.d && gz.d.ground) { const on = isDown(s); if (on !== gz.vOn) { gz.vOn = on; op("plants", on); } } });
    gz.camKey = (key, state) => { if (!gz || !gz.camLook) return; if (!isDown(state)) setCamLook(false); };
    try { Key.bind("mouse2", "both", gz.camKey); } catch { gz.camKey = null; }
    gz.timer = setInterval(() => {
      if (!gz) return;
      if (gz.camLook) { let held = true; try { held = Key.isDown("mouse2"); } catch { held = true; } if (!held) setCamLook(false); }
      if (gz.dirty) push(false);
      draw();
    }, 33);
    draw();
  }
  function stop() {
    if (!gz) return;
    const g = gz; gz = null;
    clearInterval(g.timer);
    for (const [k, fn] of g.keys) { try { Key.unbind(k, "both", fn); } catch { /* ไม่เป็นไร */ } }
    if (g.camKey) { try { Key.unbind("mouse2", "both", g.camKey); } catch { /* ไม่เป็นไร */ } }
    if (g.view !== null) { try { Web.destroyView(g.view); } catch { /* ปิดไปแล้ว */ } Events.emit("pkfarm:gzPanel", false); }
    clearShapes(); setLock(false);
    try { LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ }
    Events.emit("portkey:uiOpen", false);
  }

  // ---- v2.3.0 วางกระถางแบบวางพร็อพ: เดินได้ · กระถางตามจุดที่มอง · Q/E หมุน (Shift = ช้า) · G วาง · Backspace ยกเลิก ----
  let pl = null;
  function placeStop() {
    if (!pl) return;
    const p = pl; pl = null;
    clearInterval(p.timer);
    for (const [k, fn] of p.keys) { try { Key.unbind(k, "both", fn); } catch { /* ไม่เป็นไร */ } }
    if (p.view !== null) { try { Web.destroyView(p.view); } catch { /* ปิดไปแล้ว */ } Events.emit("pkfarm:gzPanel", false); }
    dropTag("pa");
  }
  // v3.2.0 วงหมุนตอนเล็งก่อนกด G: วงทองรอบจุดกลาง + เส้นชี้ทิศหน้า · กด Q/E อยู่ = สีสว่าง
  function drawPlaceRing(cur, area, hot) {
    const a = area || { f0: -40, f1: 40, r0: -40, r1: 40, u: 0 };
    const y = cur.yaw * R2, cs = Math.cos(y), sn = Math.sin(y);
    const fm = (a.f0 + a.f1) / 2, rm = (a.r0 + a.r1) / 2;
    const c = { x: cur.x + fm * cs - rm * sn, y: cur.y + fm * sn + rm * cs, z: cur.z + (a.u || 0) + 6 };
    const R = Math.max(40, Math.hypot(a.f1 - a.f0, a.r1 - a.r0) / 2 + 20), col = hot ? HOT : GOLD, th = hot ? 4 : 3;
    for (let i = 0; i < SEG; i++) line(`pa:ring:${i}`, ringPt(c, R, (i / SEG) * Math.PI * 2), ringPt(c, R, ((i + 1) / SEG) * Math.PI * 2), col, th);
    line("pa:face", c, { x: c.x + cs * R, y: c.y + sn * R, z: c.z }, col, th);
    shapeSet("pa:knob", { type: "sphere", center: { x: c.x + cs * R, y: c.y + sn * R, z: c.z }, radius: 5, color: col, fill: { ...col, a: 0.85 }, thickness: 1, segments: 12 });
  }
  function placeStart(d) {
    if (gz) stop();
    placeStop();
    pl = { d, yaw: Number(d.yaw) || 0, view: null, timer: null, keys: [], q: false, e: false, shift: false, sent: 0, last: null };
    try { pl.view = Web.createView(UI, { focus: false, zIndex: 160 }); Events.emit("pkfarm:gzPanel", true); } catch { pl.view = null; }
    const id = pl.view;
    if (id !== null) Web.on(id, "g:ready", () => { if (pl && pl.view === id) Web.emit(id, "g:state", { setup: false, mode: "place", walk: true, ground: !!d.ground, title: d.title || "📍 วางกระถาง", pose: {}, multi: d.multi || null }); });
    const isDown = (s) => s === "down" || s === true || s === 1;
    const bind = (k, fn) => { try { Key.bind(k, "both", fn); pl.keys.push([k, fn]); } catch { /* ไม่เป็นไร */ } };
    bind("q", (k, s) => { if (pl) pl.q = isDown(s); });
    bind("e", (k, s) => { if (pl) pl.e = isDown(s); });
    bind("shift", (k, s) => { if (pl) pl.shift = isDown(s); });
    bind("leftshift", (k, s) => { if (pl) pl.shift = isDown(s); });
    bind("g", (k, s) => { if (!pl || !isDown(s)) return; if (pl.d.area && !pl.ok) return notify("มองไม่เจอพื้น (สี่เหลี่ยมสีแดง) · มองลงที่พื้นหรือโต๊ะก่อนกด G"); Events.emitServer("pkfarm:placeOp", { op: "drop" }); });
    bind("backspace", (k, s) => { if (pl && isDown(s)) Events.emitServer("pkfarm:placeOp", { op: "cancel" }); });
    if (d.multi) {   // v3.3.0 🔁 วางหลายจุด: Z/C เปลี่ยนแม่แบบ · X ข้ามขั้นลากปรับ
      bind("z", (k, s) => { if (pl && isDown(s)) Events.emitServer("pkfarm:placeOp", { op: "tpl", v: -1 }); });
      bind("c", (k, s) => { if (pl && isDown(s)) Events.emitServer("pkfarm:placeOp", { op: "tpl", v: 1 }); });
      bind("x", (k, s) => { if (pl && isDown(s)) Events.emitServer("pkfarm:placeOp", { op: "skip" }); });
    }
    bind("v", (k, s) => { if (pl && pl.d.ground) { const on = isDown(s); if (on !== pl.vOn) { pl.vOn = on; Events.emitServer("pkfarm:placeOp", { op: "plants", v: on }); } } });
    pl.timer = setInterval(() => {
      if (!pl) return;
      const step = pl.shift ? 1 : 4;
      if (pl.q) pl.yaw = wrapDeg(pl.yaw - step);
      if (pl.e) pl.yaw = wrapDeg(pl.yaw + step);
      const r = rayAt(0.5, 0.5); if (!r) return;
      const end = { x: r.o.x + r.d.x * 3000, y: r.o.y + r.d.y * 3000, z: r.o.z + r.d.z * 3000 };
      let hit = null; try { hit = World.lineTrace(r.o, end, { objectTypes: ["worldStatic"] }); } catch { try { hit = World.lineTrace(r.o, end); } catch { hit = null; } }
      let at = hit && (hit.location || hit.position || hit.point);
      pl.ok = !!at;
      if (!at) { let me = null; try { me = LocalPlayer.getPosition(); } catch { me = null; } if (!me) return; const L = Math.hypot(r.d.x, r.d.y) || 1; at = { x: me.x + (r.d.x / L) * 300, y: me.y + (r.d.y / L) * 300, z: me.z - 95 }; }
      const now = Date.now(), cur = { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), yaw: Math.round(pl.yaw) };
      if (pl.d.area) drawArea("pa", cur, cur.yaw, pl.d.area, pl.ok ? GREEN : RED);   // วาดที่เครื่องเรา: ตามที่มองทันที ไม่ต้องรอเซิร์ฟ
      drawPlaceRing(cur, pl.d.area, pl.q || pl.e);   // v3.2.0 วงหมุนสีทอง + เส้นชี้ทิศหน้า (หมุนตาม Q/E)
      const same = pl.last && cur.x === pl.last.x && cur.y === pl.last.y && cur.z === pl.last.z && cur.yaw === pl.last.yaw;
      if (same || now - pl.sent < 80) return;
      pl.sent = now; pl.last = cur;
      Events.emitServer("pkfarm:placeAim", cur);
    }, 33);
  }
  Events.on("pkfarm:place", (raw) => { const d = parse(raw) || {}; if (d.on) placeStart(d); else placeStop(); });
  Events.on("pkfarm:placeMulti", (raw) => { const m = parse(raw); if (pl && m) { pl.d.multi = m; if (pl.view !== null) Web.emit(pl.view, "g:state", { multi: m }); } });   // v3.3.0
  Events.on("pkfarm:giz", (raw) => { const d = parse(raw) || {}; if (d.on && d.base) start(d, false); else if (gz && !gz.setup) stop(); });
  Events.on("pkfarm:setup", (raw) => { const d = parse(raw) || {}; if (d.on) start(d, true); else if (gz && gz.setup) stop(); });
  Events.on("resourceStop", (name) => { if (name === RES) { stop(); placeStop(); } });
})();
