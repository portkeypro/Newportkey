// =====================================================================
// Portkey_FishLab (ฝั่งผู้เล่น) v1.4.0: ปรับทางปลาลอยในเกม แบบลากลูกศรเหมือนตั้งบัวรดน้ำ (Portkey_Farm)
//  ในฉาก: เส้นโค้งทางลอย + 3 จุด (💧 น้ำ สีฟ้า · ⛰ สูงสุด สีขาว · ✋ มือ สีทอง) · คลิกจุด = เลือก
//  จุดที่เลือก: ลูกศร แดง = หน้า/หลัง · เขียว = ซ้าย/ขวา · น้ำเงิน = ขึ้น/ลง · วงทอง = หันปลา · ล้อเมาส์ = ขนาด
//  v1.1.0 วงแดงตั้งตรง = ตะแคงปลา · เสียงตามช่วง (หน้า sound.html มองไม่เห็น) · ท่าตอนปลาถึงมือ (LocalPlayer.playClip)
//  Tab = สลับ 🚶 เดิน กับ 🖱️ คลิก-ลาก · Shift ค้าง = ลากช้า · คลิกขวาค้าง = หมุนกล้อง · Backspace = ยกเลิก
// =====================================================================
(() => {
  const RES = "Portkey_FishLab";
  const VERSION = "1.9.0";   // v1.3.1 ต่อท้ายไฟล์หน้าจอ (?v=) เกมจะได้ไม่เปิดหน้าเก่าที่จำไว้
  const UI = `fw://resources/${RES}/ui/gizmo.html?v=${VERSION}`;
  const PREFIX = `${RES}:gz:`;
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  // แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
  const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
  const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, quiet: true, ...d })); return true; } catch { return false; } };
  const notify = (t, ok) => { if (note({ text: String(t), ok })) return; try { Game.notify(t); } catch { /* ไม่เป็นไร */ } };
  const toServer = (ev, d) => { try { Events.emitServer(ev, JSON.stringify(d || {})); } catch (e) { console.warn(`[${RES}] emitServer ${ev}:`, e && e.message ? e.message : e); } };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const wrapDeg = (d) => { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; };
  const R2 = Math.PI / 180;
  const POINTS = ["start", "peak", "end"];
  // v1.3.0 จุดเอฟเฟกต์ (ลากได้แบบจุดปลา) = จุดของช่วง + off · ตามทาง แก้ที่จุดสูงสุด
  const FXK = ["start", "peak", "trail", "end"], ANCHOR = { start: "start", peak: "peak", trail: "peak", end: "end" };
  const isFx = (k) => typeof k === "string" && k.startsWith("fx:") && FXK.includes(k.slice(3));
  const fxOn = (m) => !!(gz.cfg.fx && gz.cfg.fx[m] && gz.cfg.fx[m].set);
  const offOf = (m) => (gz.cfg.fx && gz.cfg.fx[m] && gz.cfg.fx[m].off) || { f: 0, r: 0, u: 0 };
  const absOf = (k) => { if (!isFx(k)) return gz.cfg[k]; const m = k.slice(3), a = gz.cfg[ANCHOR[m]], o = offOf(m); return { f: a.f + o.f, r: a.r + o.r, u: a.u + o.u }; };
  const rawOf = (k) => (isFx(k) ? offOf(k.slice(3)) : gz.cfg[k]);
  function setRaw(k, v) {
    if (!isFx(k)) { gz.cfg = { ...gz.cfg, [k]: v }; return; }
    const m = k.slice(3); gz.cfg = { ...gz.cfg, fx: { ...gz.cfg.fx, [m]: { ...gz.cfg.fx[m], off: v } } };
  }
  const fxKeys = () => FXK.filter(fxOn).map((m) => `fx:${m}`);
  const MAG = { r: 1, g: 0.4, b: 0.9, a: 1 };

  let gz = null;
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

  // ---- ตำแหน่ง: นับจากตัวผู้เล่นตอนเริ่ม + ทิศที่หัน (เหมือนฝั่งเซิร์ฟ) ----
  function dirs() {
    const y = (gz.base.yaw || 0) * R2, c = Math.cos(y), s = Math.sin(y);
    return { f: { x: c, y: s, z: 0 }, r: { x: -s, y: c, z: 0 }, u: { x: 0, y: 0, z: 1 } };
  }
  function toWorld(p) { const D = dirs(); return { x: gz.base.x + D.f.x * p.f + D.r.x * p.r, y: gz.base.y + D.f.y * p.f + D.r.y * p.r, z: gz.base.z + p.u }; }
  function curveAt(S, P, E, t) {
    const C = { x: 2 * P.x - (S.x + E.x) / 2, y: 2 * P.y - (S.y + E.y) / 2, z: 2 * P.z - (S.z + E.z) / 2 };
    const a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t;
    return { x: a * S.x + b * C.x + d * E.x, y: a * S.y + b * C.y + d * E.y, z: a * S.z + b * C.z + d * E.z };
  }
  const center = () => toWorld(absOf(gz.sel));
  const add = (p, d, s) => ({ x: p.x + d.x * s, y: p.y + d.y * s, z: p.z + d.z * s });
  const AX = { f: { r: 1, g: 0.2, b: 0.2, a: 1 }, r: { r: 0.25, g: 1, b: 0.3, a: 1 }, u: { r: 0.3, g: 0.5, b: 1, a: 1 } };
  const GOLD = { r: 1, g: 0.82, b: 0.35, a: 1 }, HOT = { r: 1, g: 0.95, b: 0.2, a: 1 }, CYAN = { r: 0.37, g: 0.83, b: 0.91, a: 1 }, WHITE = { r: 1, g: 1, b: 1, a: 1 };
  const PCOL = { start: { r: 0.3, g: 0.65, b: 1, a: 1 }, peak: WHITE, end: GOLD };
  const SEG = 28, CURVE = 24;
  const ringPt = (c, R, t) => ({ x: c.x + Math.cos(t) * R, y: c.y + Math.sin(t) * R, z: c.z });
  const RED = { r: 1, g: 0.35, b: 0.35, a: 1 };
  const faceYaw = () => ((gz.base.yaw || 0) + 90 + (gz.cfg.yaw || 0)) * R2;   // ทิศหัวปลา (แบบเดียวกับฝั่งเซิร์ฟ)
  // v1.1.0 วงแดง = ตะแคง: วงตั้งตรง ขวางทิศหัวปลา (หมุนรอบแนวตัวปลา)
  const rollPt = (c, R, t) => { const fy = faceYaw() + Math.PI / 2; return { x: c.x + Math.cos(fy) * Math.cos(t) * R, y: c.y + Math.sin(fy) * Math.cos(t) * R, z: c.z + Math.sin(t) * R }; };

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
  const gizOn = () => !!gz && !gz.walk && !gz.playing;
  function draw() {
    if (!gz || !gz.base || !gz.cfg) return;
    const cam = camInfo(); const L = size(cam); gz.L = L;
    const th = clamp(L * 0.05, 1.5, 10);
    // เส้นโค้งทางลอย + 3 จุด
    const S = toWorld(gz.cfg.start), P = toWorld(gz.cfg.peak), E = toWorld(gz.cfg.end);
    let prev = S;
    for (let i = 1; i <= CURVE; i++) { const q = curveAt(S, P, E, i / CURVE); line(`cv:${i}`, prev, q, CYAN, th * 0.6); prev = q; }
    for (const k of POINTS) {
      const on = k === gz.sel, hot = gz.hover === `pt:${k}`, col = hot ? HOT : PCOL[k];
      shapeSet(`pt:${k}`, { type: "sphere", center: toWorld(gz.cfg[k]), radius: th * (on ? 3.2 : 2.4), color: col, fill: { ...col, a: on ? 0.9 : 0.5 }, thickness: 1, segments: 12 });
    }
    // จุดเอฟเฟกต์ (ชมพู) + เส้นบางจากจุดของช่วง
    const fk = fxKeys();
    for (const m of FXK) {
      const k = `fx:${m}`;
      if (!fk.includes(k)) { dropShape(PREFIX + `fxp:${m}`); dropShape(PREFIX + `fxl:${m}`); continue; }
      const on = k === gz.sel, hot = gz.hover === `pt:${k}`, col = hot ? HOT : MAG, w = toWorld(absOf(k));
      shapeSet(`fxp:${m}`, { type: "sphere", center: w, radius: th * (on ? 2.6 : 1.8), color: col, fill: { ...col, a: on ? 0.9 : 0.45 }, thickness: 1, segments: 10 });
      line(`fxl:${m}`, toWorld(gz.cfg[ANCHOR[m]]), w, MAG, th * 0.4);
    }
    // ลูกศร + วงหมุนที่จุดที่เลือก (ซ่อนตอนเดิน / ตอนเล่นดู)
    if (!gizOn()) return clearShapes((k) => /:(cv|pt|fxp|fxl):/.test(k));
    const c = center(), D = dirs();
    for (const k of ["f", "r", "u"]) {
      const hot = gz.hover === k || (gz.drag && gz.drag.axis === k), col = hot ? HOT : AX[k];
      const tip = add(c, D[k], L);
      line(`ax:${k}`, c, tip, col, hot ? th * 1.6 : th);
      shapeSet(`tip:${k}`, { type: "sphere", center: tip, radius: th * 2.2, color: col, fill: { ...col, a: 0.85 }, thickness: 1, segments: 12 });
    }
    if (isFx(gz.sel)) { for (let i = 0; i < SEG; i++) { dropShape(PREFIX + `ring:${i}`); dropShape(PREFIX + `roll:${i}`); } dropShape(PREFIX + "face"); return; }   // จุดเอฟเฟกต์มีแค่ลูกศร
    const hotR = gz.hover === "rot" || (gz.drag && gz.drag.ring), colR = hotR ? HOT : GOLD, R = L * 0.75;
    for (let i = 0; i < SEG; i++) line(`ring:${i}`, ringPt(c, R, (i / SEG) * Math.PI * 2), ringPt(c, R, ((i + 1) / SEG) * Math.PI * 2), colR, hotR ? th * 1.3 : th * 0.7);
    const fy = faceYaw();
    line("face", c, { x: c.x + Math.cos(fy) * R, y: c.y + Math.sin(fy) * R, z: c.z }, colR, th * 0.7);
    const hotS = gz.hover === "roll" || (gz.drag && gz.drag.roll), colS = hotS ? HOT : RED, RS = L * 0.55;
    for (let i = 0; i < SEG; i++) line(`roll:${i}`, rollPt(c, RS, (i / SEG) * Math.PI * 2), rollPt(c, RS, ((i + 1) / SEG) * Math.PI * 2), colS, hotS ? th * 1.3 : th * 0.7);
  }

  // ---- เมาส์: เลือกจุด / ลากลูกศร / ลากวง ----
  function pick(m) {
    const cam = camInfo(), scr = screenSize(), L = gz.L || size(cam), c = center(), D = dirs();
    let best = null, bestD = 14;
    const c2 = project(c, cam, scr);
    if (c2) {
      for (const k of ["f", "r", "u"]) {
        const t2 = project(add(c, D[k], L), cam, scr); if (!t2) continue;
        const d = Math.min(distToSeg(m, c2, t2), Math.hypot(m.x - t2.x, m.y - t2.y) - 4);
        if (d < bestD) { bestD = d; best = k; }
      }
      const R = L * 0.75; let prev = null;
      if (!isFx(gz.sel)) {
      for (let i = 0; i <= SEG; i++) {
        const p2 = project(ringPt(c, R, (i / SEG) * Math.PI * 2), cam, scr);
        if (p2 && prev) { const d = distToSeg(m, prev, p2); if (d < bestD) { bestD = d; best = "rot"; gz.grabT = ((i - 0.5) / SEG) * Math.PI * 2; } }
        prev = p2;
      }
      const RS = L * 0.55; let pv = null;
      for (let i = 0; i <= SEG; i++) {
        const p2 = project(rollPt(c, RS, (i / SEG) * Math.PI * 2), cam, scr);
        if (p2 && pv) { const d = distToSeg(m, pv, p2); if (d < bestD) { bestD = d; best = "roll"; gz.grabT = ((i - 0.5) / SEG) * Math.PI * 2; } }
        pv = p2;
      }
      }
    }
    for (const k of [...POINTS, ...fxKeys()]) {   // จุดอื่น (ไม่ใช่จุดที่เลือก) คลิกได้ถ้าใกล้กว่า 22 px
      if (k === gz.sel) continue;
      const p2 = project(toWorld(absOf(k)), cam, scr); if (!p2) continue;
      const d = Math.hypot(m.x - p2.x, m.y - p2.y) - 8;
      if (d < Math.max(bestD, 14)) { bestD = d; best = `pt:${k}`; }
    }
    return best;
  }
  function ringGrab(m, c2, a2, b2, eps) {
    const ang = (p) => Math.atan2(p.y - c2.y, p.x - c2.x);
    let dA = ang(b2) - ang(a2); if (dA > Math.PI) dA -= 2 * Math.PI; if (dA < -Math.PI) dA += 2 * Math.PI;
    const r = Math.hypot(m.x - c2.x, m.y - c2.y);
    if (Math.abs(dA / eps) < 0.35 || r < 12) return null;
    return { c2, sgn: dA > 0 ? 1 : -1, last: ang(m), acc: 0 };
  }
  function ringDelta(g, m) {
    const a = Math.atan2(m.y - g.c2.y, m.x - g.c2.x);
    let d = a - g.last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    g.last = a; g.acc += d;
    return (g.acc * g.sgn * 180) / Math.PI;
  }
  function beginDrag(m) {
    const hit = pick(m); if (!hit) return;
    if (hit.startsWith("pt:")) return select(hit.slice(3));
    const cam = camInfo(), scr = screenSize(), c = center(), c2 = project(c, cam, scr); if (!c2) return;
    if (hit === "roll") {
      const RS = gz.L * 0.55, t = gz.grabT || 0, eps = 0.05;
      const a2 = project(rollPt(c, RS, t), cam, scr), b2 = project(rollPt(c, RS, t + eps), cam, scr); if (!a2 || !b2) return;
      const tx = b2.x - a2.x, ty = b2.y - a2.y, len = Math.hypot(tx, ty); if (len < 0.01) return;
      gz.drag = { roll: true, m0: m, roll0: gz.cfg.roll || 0, tan: { x: tx / len, y: ty / len }, pxPerRad: Math.max(20, len / eps), g: ringGrab(m, c2, a2, b2, eps) };
    } else if (hit !== "rot") {
      const t2 = project(add(c, dirs()[hit], gz.L), cam, scr); if (!t2) return;
      gz.drag = { axis: hit, m0: m, start: { ...rawOf(gz.sel) }, v: { x: t2.x - c2.x, y: t2.y - c2.y }, L: gz.L };
    } else {
      const R = gz.L * 0.75, t = gz.grabT || 0, eps = 0.05;
      const a2 = project(ringPt(c, R, t), cam, scr), b2 = project(ringPt(c, R, t + eps), cam, scr); if (!a2 || !b2) return;
      const tx = b2.x - a2.x, ty = b2.y - a2.y, len = Math.hypot(tx, ty); if (len < 0.01) return;
      gz.drag = { ring: true, m0: m, yaw0: gz.cfg.yaw || 0, tan: { x: tx / len, y: ty / len }, pxPerRad: Math.max(20, len / eps), g: ringGrab(m, c2, a2, b2, eps) };
    }
    draw(); panel();
  }
  function dragTo(m, fine) {
    const d = gz.drag; if (!d) return;
    const k = fine ? 0.2 : 1;
    if (d.axis) {
      const len2 = d.v.x * d.v.x + d.v.y * d.v.y; if (len2 < 4) return;
      const t = (((m.x - d.m0.x) * d.v.x + (m.y - d.m0.y) * d.v.y) / len2) * d.L * k;
      setRaw(gz.sel, { ...rawOf(gz.sel), [d.axis]: Math.round(d.start[d.axis] + t) });
    } else {
      const along = (m.x - d.m0.x) * d.tan.x + (m.y - d.m0.y) * d.tan.y;
      const deg = (d.g ? ringDelta(d.g, m) : (along / d.pxPerRad) * (180 / Math.PI)) * k;
      if (d.roll) gz.cfg = { ...gz.cfg, roll: Math.round(wrapDeg(d.roll0 + deg)) };
      else gz.cfg = { ...gz.cfg, yaw: Math.round(wrapDeg(d.yaw0 + deg)) };
    }
    push(false); panel(); draw();
  }
  function endDrag() { if (!gz || !gz.drag) return; gz.drag = null; push(true); panel(); draw(); }
  function select(k) { if (!gz || !(POINTS.includes(k) || (isFx(k) && fxOn(k.slice(3)))) || k === gz.sel) return; gz.sel = k; gz.hover = ""; toServer("pkflab:op", { op: "sel", v: k }); panel(); draw(); }

  // ---- ส่งค่าให้เซิร์ฟ (ทุก 120 ms ตอนลาก) ----
  function push(force) {
    if (!gz) return;
    const now = Date.now();
    if (!force && now - gz.sentAt < 120) { gz.dirty = true; return; }
    gz.sentAt = now; gz.dirty = false;
    toServer("pkflab:op", { op: "set", v: isFx(gz.sel) ? { fx: gz.cfg.fx } : { [gz.sel]: gz.cfg[gz.sel], yaw: gz.cfg.yaw, roll: gz.cfg.roll, scale: gz.cfg.scale } });
  }
  function panel() {
    if (!gz || gz.view === null || !gz.ready) return;
    Web.emit(gz.view, "g:state", { defaults: gz.defaults || null, cfg: gz.cfg, sel: gz.sel, models: gz.models, eases: gz.eases, walk: !!gz.walk, hover: gz.hover || "", drag: !!gz.drag, cam: !!gz.camLook, playing: !!gz.playing, setId: gz.setId, sets: gz.sets || [], poses: gz.poses || [], soundFiles: gz.soundFiles || [], fxSets: gz.fxSets || [], effects: !!gz.effects });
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
    if (!gz || !!gz.walk === on) return;
    gz.walk = on; gz.lastToggle = Date.now();
    gz.drag = null; gz.hover = ""; gz.camLook = false;
    setInput(!on); panel(); draw();
  }
  const toggleWalk = () => { if (gz && Date.now() - (gz.lastToggle || 0) > 300) setWalk(!gz.walk); };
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
    if (name === "sel") return select(String(v || ""));
    if (name === "set" && v && typeof v === "object") { gz.cfg = { ...gz.cfg, ...v }; if (isFx(gz.sel) && !fxOn(gz.sel.slice(3))) { gz.sel = ANCHOR[gz.sel.slice(3)]; panel(); } draw(); }
    if (name === "play") { gz.playing = true; gz.drag = null; draw(); panel(); }
    toServer("pkflab:op", { op: name, v });
  }

  // ---- เปิด / ปิด ----
  function apply(d) {
    gz.base = d.base || gz.base;
    if (!gz.drag) gz.cfg = d.cfg || gz.cfg;
    gz.sel = POINTS.includes(d.sel) || isFx(d.sel) ? d.sel : gz.sel || "start";
    if (isFx(gz.sel) && !fxOn(gz.sel.slice(3))) gz.sel = ANCHOR[gz.sel.slice(3)];   // เลิกเลือกเอฟเฟกต์ของช่วงนั้นแล้ว
    gz.models = d.models || gz.models || ["A", "B", "C"];
    gz.eases = d.eases || gz.eases || ["line", "slow", "hang"];
    gz.playing = !!d.playing;
    if (d.defaults) gz.defaults = d.defaults;
    for (const k of ["setId", "sets", "poses", "soundFiles", "soundNames", "fxSets", "effects"]) if (d[k] !== undefined) gz[k] = d[k];
  }
  function start(d) {
    if (gz) { apply(d); panel(); draw(); return; }
    gz = { walk: false, view: null, ready: false, drag: null, hover: "", camLook: false, L: 60, timer: null, sentAt: 0, dirty: false, camKey: null, keys: [], lastToggle: 0, sel: "start" };
    apply(d);
    Events.emit("portkey:uiOpen", true);
    try { gz.view = Web.createView(UI, { focus: true, zIndex: 160 }); } catch (e) {
      notify(`[${RES}] เปิดหน้าปรับไม่ได้: ${e && e.message ? e.message : e}`);
      toServer("pkflab:op", { op: "cancel" });
      Events.emit("portkey:uiOpen", false);
      gz = null; return;
    }
    setInput(true);
    const id = gz.view;
    Web.on(id, "g:ready", () => { if (!gz || gz.view !== id) return; gz.ready = true; panel(); });
    Web.on(id, "g:move", (raw) => {
      if (!gz || gz.camLook || !gizOn()) return;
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
      if (Number(d2.button) !== 0 || gz.camLook || !gizOn()) return;
      const scr = screenSize();
      beginDrag({ x: Number(d2.x) * scr.W, y: Number(d2.y) * scr.H });
    });
    Web.on(id, "g:up", () => endDrag());
    Web.on(id, "g:op", (raw) => { const d2 = parse(raw) || {}; op(String(d2.op || ""), d2.v); });
    Web.on(id, "g:scale", (raw) => {
      if (!gz || !gizOn()) return;
      const v = Number((parse(raw) || {}).v); if (!Number.isFinite(v)) return;
      gz.cfg = { ...gz.cfg, scale: Math.round(clamp((gz.cfg.scale || 1) + v, 0.2, 5) * 100) / 100 };
      push(true); panel();
    });
    const bind = (k, fn) => { try { Key.bind(k, "both", fn); gz.keys.push([k, fn]); } catch { /* ไม่เป็นไร */ } };
    const isDown = (s) => s === "down" || s === true || s === 1;
    // โหมดเดิน: หน้าเว็บไม่ได้รับคีย์ ใช้ Key.bind แทน
    bind("tab", (k, s) => { if (gz && gz.walk && isDown(s)) toggleWalk(); });
    bind("backspace", (k, s) => { if (gz && gz.walk && isDown(s)) op("cancel"); });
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
    if (g.view !== null) { try { Web.destroyView(g.view); } catch { /* ปิดไปแล้ว */ } }
    clearShapes(); setLock(false);
    try { LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ }
    Events.emit("portkey:uiOpen", false);
  }

  // ---- v1.1.0 เสียง + ท่าตอนถึงมือ ----
  let snd = null, sndReady = false, sndQueue = [];
  function playSound(s) {
    if (!s || !s.file) return;
    // v1.5.0 เสียงของเกม (wwise:<ชื่อ>) = ให้เกมเล่นที่ตัวเรา (ปรับดังไม่ได้)
    if (/^wwise:[A-Za-z0-9_]{1,120}$/.test(String(s.file))) { try { Audio.playSound(String(s.file).slice(6), { duration: 10 }); } catch { /* เกมไม่รองรับ */ } return; }
    if (snd === null) {
      try { snd = Web.createView(`fw://resources/${RES}/ui/sound.html?v=${VERSION}`, { focus: false, zIndex: 1 }); } catch (e) { snd = null; return console.warn(`[${RES}] sound view:`, e && e.message ? e.message : e); }
      const id = snd;
      Web.on(id, "s:ready", () => { if (snd !== id) return; sndReady = true; for (const q of sndQueue.splice(0)) Web.emit(id, "s:play", q); });
      Web.on(id, "s:err", (raw) => { const d = parse(raw) || {}; console.warn(`[${RES}] sound ${d.file}: ${d.msg}`); });
    }
    const q = { file: s.file, vol: s.vol };
    if (sndReady) { try { Web.emit(snd, "s:play", q); } catch { /* ไม่เป็นไร */ } } else { sndQueue.push(q); if (sndQueue.length > 6) sndQueue.shift(); }
  }
  let poseTimer = null;
  function playPose(ps) {
    if (!ps || !ps.in) return;
    if (poseTimer) { clearTimeout(poseTimer); poseTimer = null; }
    try { LocalPlayer.playClip(ps.in, { loop: false }); } catch (e) { return console.warn(`[${RES}] pose:`, e && e.message ? e.message : e); }
    const ms = Math.max(800, Number(ps.ms) || 0);
    if (ps.loop) poseTimer = setTimeout(() => { try { LocalPlayer.playClip(ps.loop, { loop: true }); } catch { /* ข้าม */ } poseTimer = setTimeout(stopPose, Math.max(0, ms - 700)); }, 700);
    else poseTimer = setTimeout(stopPose, Math.max(ms, 1500));
  }
  function stopPose() { poseTimer = null; try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }
  Events.on("pkflab:moment", (raw) => { const d = parse(raw) || {}; if (d.sound) playSound(d.sound); if (d.pose) playPose(d.pose); });

  Events.on("pkflab:giz", (raw) => { const d = parse(raw) || {}; if (d.on && d.base && d.cfg) start(d); else stop(); });
  Events.on("pkflab:notify", (raw) => {
    const d = parse(raw) || {}; if (!d.msg) return;
    if (gz && gz.view !== null && gz.ready) { try { Web.emit(gz.view, "g:toast", { msg: d.msg }); return; } catch { /* ใช้ notify */ } }
    notify(d.msg);
  });
  Events.on("resourceStop", (name) => {
    if (name !== RES) return;
    stop();
    if (poseTimer) { clearTimeout(poseTimer); stopPose(); }
    if (snd !== null) { try { Web.destroyView(snd); } catch { /* ปิดไปแล้ว */ } snd = null; }
  });
})();
