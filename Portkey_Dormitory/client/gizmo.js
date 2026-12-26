// =====================================================================
// Portkey_Dormitory v0.5.0 (ฝั่งแอดมิน): 🎯 จัดตำแหน่งเก้าอี้หมวกและหมวก ลากด้วยเมาส์
// - ตัวแอดมินนั่งเป็นแบบ เห็นผลจริงทันที · ยังไม่บันทึกจนกว่าจะกดบันทึก
// - เก้าอี้: ลูกศร 3 แกน + วงหมุนซ้ายขวา · หมวก: ลูกศร 3 แกน + วงหมุน 3 วง
// - คลิกขวาลาก = หมุนกล้อง · ล้อเมาส์ = ซูม · Shift ค้าง = ละเอียด
// =====================================================================
(() => {
  const RES = "Portkey_Dormitory";
  const UI = `fw://resources/${RES}/ui/gizmo.html`;
  const SIT = "/Game/Animation/Human/AnimForge/Body/SittingPoseGroups/Player/YF/SitChair/Idle/HU_YF_SitChair_Idle_anm.HU_YF_SitChair_Idle_anm";
  const FLOOR_CM = 95, FOV = 70, SEG = 28, RAD = Math.PI / 180;
  const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const wrap = (d) => { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; };
  const r1 = (v) => Math.round(v * 10) / 10;
  const quiet = (fn) => { try { return fn(); } catch { return undefined; } };
  const RED = { r: 1, g: 0.2, b: 0.2, a: 1 }, GREEN = { r: 0.25, g: 1, b: 0.3, a: 1 }, BLUE = { r: 0.3, g: 0.5, b: 1, a: 1 }, HOT = { r: 1, g: 0.92, b: 0.15, a: 1 }, WHITE = { r: 1, g: 1, b: 1, a: 1 };
  const AX = { f: RED, r: GREEN, u: BLUE };
  const RINGS = { yaw: ["f", "r", BLUE], pitch: ["f", "u", GREEN], roll: ["u", "r", RED] };   // วง: หมุนจากแกนแรกไปแกนที่สอง
  const FIELD = { f: "x", r: "y", u: "z" };

  let gz = null;

  // ---- จอและกล้อง ----
  function screen() { const s = quiet(() => Web.getScreenSize()); return s && s.width ? { W: s.width, H: s.height } : { W: 1920, H: 1080 }; }
  function project(p) {
    const { W, H } = screen(), f = quiet(() => Camera.worldToScreen(p));
    if (f === null) return null;
    if (f && Number.isFinite(f.x)) return { x: f.x * W, y: f.y * H };
    const c = gz.cam, y = c.yaw * RAD, t = c.pitch * RAD, cp = Math.cos(t), sp = Math.sin(t), cy = Math.cos(y), sy = Math.sin(y);
    const d = { x: p.x - c.at.x, y: p.y - c.at.y, z: p.z - c.at.z }, depth = d.x * cp * cy + d.y * cp * sy + d.z * sp;
    if (depth < 5) return null;
    const k = W / 2 / Math.tan((FOV * RAD) / 2) / depth;
    return { x: W / 2 + (d.y * cy - d.x * sy) * k, y: H / 2 - (d.z * cp - (d.x * cy + d.y * sy) * sp) * k };
  }
  // ระหว่างลาก กล้องอยู่นิ่ง (ไม่งั้นของที่ลากดูเหมือนไม่ขยับ)
  function target() { if (!gz.drag || !gz.focus) gz.focus = gz.part === "hat" ? center() : { x: gz.chair.x, y: gz.chair.y, z: gz.chair.z }; return gz.focus; }
  function camApply(first) {
    const c = gz.cam, t = target(), cp = Math.cos(c.pitch * RAD);
    c.at = { x: t.x - cp * Math.cos(c.yaw * RAD) * c.dist, y: t.y - cp * Math.sin(c.yaw * RAD) * c.dist, z: t.z - Math.sin(c.pitch * RAD) * c.dist };
    const pose = { position: c.at, rotation: { pitch: c.pitch, yaw: c.yaw, roll: 0 } }, js = JSON.stringify(pose);
    if (!first && js === c.last) return;
    c.last = js;
    try { if (first) Camera.activate({ ...pose, lens: { fov: FOV } }); else Camera.setPose(pose); } catch (e) { console.warn(`[${RES}] gizmo camera`, e && e.message ? e.message : e); }
  }

  // ---- ทิศของลูกศร ----
  function dirs() {
    const y = (gz.chair.yaw + (gz.part === "hat" ? gz.turn : 0)) * RAD, c = Math.cos(y), s = Math.sin(y);
    return { f: { x: c, y: s, z: 0 }, r: { x: -s, y: c, z: 0 }, u: { x: 0, y: 0, z: 1 } };
  }
  const add = (p, d, s) => ({ x: p.x + d.x * s, y: p.y + d.y * s, z: p.z + d.z * s });
  function head() { const h = quiet(() => LocalPlayer.getBonePosition("head")); return h && Number.isFinite(h.x) ? h : { x: gz.chair.x, y: gz.chair.y, z: gz.chair.z + 33 }; }
  function center() {
    if (gz.part !== "hat") return { x: gz.chair.x, y: gz.chair.y, z: gz.chair.z + 65 };   // เหนือหัว ไม่จมในตัว
    const D = dirs(), h = gz.hat;
    return add(add(add(head(), D.f, h.x), D.r, h.y), D.u, h.z);
  }
  const ringPt = (c, k, R, t) => { const D = dirs(), [a, b] = RINGS[k]; return add(add(c, D[a], Math.cos(t) * R), D[b], Math.sin(t) * R); };
  const ringKeys = () => (gz.part === "hat" ? ["yaw", "pitch", "roll"] : ["yaw"]);
  const ringR = (k) => gz.L * (k === "yaw" ? 0.8 : k === "pitch" ? 0.66 : 0.52);

  // ---- วาด ----
  const live = new Map(); let lineAlt = false;
  function shape(key, o) {
    const k = `${RES}:gz:${key}`, js = JSON.stringify(o);
    if (live.get(k) === js) return;
    const put = (v) => { if (live.has(k) && typeof Shapes.update === "function") { const { type, ...rest } = v; Shapes.update(k, rest); } else Shapes.create(k, v); };
    try { put(o); live.set(k, js); } catch (e) {
      if (o.type !== "line" || lineAlt) { console.warn(`[${RES}] shape`, e && e.message ? e.message : e); return; }
      lineAlt = true;   // เกมบางรุ่นใช้ชื่อช่องของเส้นอีกแบบ
    }
  }
  const line = (k, a, b, color, thickness) => shape(k, lineAlt ? { type: "line", from: a, to: b, color, thickness } : { type: "line", start: a, end: b, color, thickness });
  function wipe(prefix = "") { for (const k of [...live.keys()]) if (k.startsWith(`${RES}:gz:${prefix}`)) { quiet(() => Shapes.destroy(k)); live.delete(k); } }
  function draw() {
    const c = center(), D = dirs();
    gz.L = clamp(gz.cam.dist * 0.16, 14, 120);
    const th = clamp(gz.L * 0.045, 0.6, 6), hot = (k) => gz.hover === k || (gz.drag && gz.drag.k === k);
    shape("hub", { type: "sphere", center: c, radius: th * 1.5, color: WHITE, fill: { ...WHITE, a: 0.7 }, thickness: 1, segments: 12 });
    for (const k of ["f", "r", "u"]) {
      const col = hot(k) ? HOT : AX[k], tip = add(c, D[k], gz.L);
      line(`ax:${k}`, c, tip, col, hot(k) ? th * 1.6 : th);
      shape(`tip:${k}`, { type: "sphere", center: tip, radius: th * 2.1, color: col, fill: { ...col, a: 0.85 }, thickness: 1, segments: 12 });
    }
    for (const k of ringKeys()) {
      const col = hot(k) ? HOT : RINGS[k][2], R = ringR(k);
      for (let i = 0; i < SEG; i++) line(`ring:${k}:${i}`, ringPt(c, k, R, (i / SEG) * 2 * Math.PI), ringPt(c, k, R, ((i + 1) / SEG) * 2 * Math.PI), col, hot(k) ? th * 1.2 : th * 0.65);
    }
    if (gz.part !== "hat") line("face", c, add(c, D.f, ringR("yaw")), BLUE, th * 0.65);
  }

  // ---- เมาส์ ----
  function segDist(m, a, b) {
    const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy, t = clamp(l2 > 0 ? ((m.x - a.x) * vx + (m.y - a.y) * vy) / l2 : 0, 0, 1);
    return Math.hypot(m.x - a.x - vx * t, m.y - a.y - vy * t);
  }
  function pick(m) {
    const c = center(), D = dirs(), c2 = project(c); if (!c2) return null;
    let best = null, bd = 14;
    for (const k of ["f", "r", "u"]) { const t2 = project(add(c, D[k], gz.L)); if (!t2) continue; const d = Math.min(segDist(m, c2, t2), Math.hypot(m.x - t2.x, m.y - t2.y) - 5); if (d < bd) { bd = d; best = { k }; } }
    for (const k of ringKeys()) {
      let prev = null;
      for (let i = 0; i <= SEG; i++) {
        const p = project(ringPt(c, k, ringR(k), (i / SEG) * 2 * Math.PI));
        if (p && prev) { const d = segDist(m, prev, p); if (d < bd) { bd = d; best = { k, t: ((i - 0.5) / SEG) * 2 * Math.PI }; } }
        prev = p;
      }
    }
    return best;
  }
  const part = () => (gz.part === "hat" ? gz.hat : gz.chair);
  function grab(m) {
    const hit = pick(m); if (!hit) return;
    const c = center(), c2 = project(c), d = { k: hit.k, last: m, sum: 0, start: { ...part() } };
    if (AX[hit.k]) {
      const t2 = project(add(c, dirs()[hit.k], gz.L)); if (!t2) return;
      const v = { x: t2.x - c2.x, y: t2.y - c2.y }, l2 = v.x * v.x + v.y * v.y; if (l2 < 9) return;   // ลูกศรชี้เข้าหากล้อง ลากไม่ได้ ให้หมุนกล้องก่อน
      // ของใกล้กล้องดูใหญ่กว่า: เทียบระยะบนจอทั้งสองฝั่งของจุดกลาง ลูกศรจะได้อยู่ใต้เมาส์ตลอดที่ลาก
      const L = gz.L, len = Math.sqrt(l2), b2 = project(add(c, dirs()[hit.k], -L)), back = b2 ? -((b2.x - c2.x) * v.x + (b2.y - c2.y) * v.y) / len : len;
      const A = 2 / (L * (1 / len + 1 / Math.max(1, back))), E = (A * (1 / len - 1 / Math.max(1, back))) / 2;
      const cm = (p) => { const f = ((p.x - c2.x) * v.x + (p.y - c2.y) * v.y) / len; return f / Math.max(A * 0.05, A - E * f); };
      d.step = (p, q) => cm(q) - cm(p);
    } else {
      const R = ringR(hit.k), a = project(ringPt(c, hit.k, R, hit.t)), b = project(ringPt(c, hit.k, R, hit.t + 0.05)); if (!a || !b) return;
      const ang = (p) => Math.atan2(p.y - c2.y, p.x - c2.x), turn = (p, q) => { let x = ang(q) - ang(p); if (x > Math.PI) x -= 2 * Math.PI; if (x < -Math.PI) x += 2 * Math.PI; return x; };
      const rate = turn(a, b) / 0.05;
      if (Math.abs(rate) >= 0.35) d.step = (p, q) => (turn(p, q) * Math.sign(rate)) / RAD;   // เห็นเป็นวง: หมุนตามเมาส์รอบจุดกลาง
      else { const tx = b.x - a.x, ty = b.y - a.y, len = Math.hypot(tx, ty) || 1, per = Math.max(20, len / 0.05); d.step = (p, q) => (((q.x - p.x) * tx + (q.y - p.y) * ty) / len / per) / RAD; }   // เห็นเป็นเส้น: ลากตามเส้น
    }
    gz.drag = d; tell();
  }
  function drag(m, fine) {
    const d = gz.drag;
    d.sum += d.step(d.last, m) * (fine ? 0.2 : 1); d.last = m;
    if (gz.part === "hat") {
      const f = FIELD[d.k] || d.k;
      gz.hat = { ...gz.hat, [f]: FIELD[d.k] ? r1(clamp(d.start[f] + d.sum, -100, 100)) : r1(wrap(d.start[f] + d.sum)) };
    } else if (FIELD[d.k]) { const p = add(d.start, dirs()[d.k], clamp(d.sum, -500, 500)); gz.chair = { ...gz.chair, x: r1(p.x), y: r1(p.y), z: r1(p.z) }; }
    else gz.chair = { ...gz.chair, yaw: r1(wrap(d.start.yaw + d.sum)) };
    show();
  }

  // ---- ให้ตัวละครเป็นแบบ ----
  const seatOf = () => ({ x: gz.chair.x, y: gz.chair.y, z: gz.chair.z - FLOOR_CM, yaw: gz.chair.yaw, seated: true });
  const hatOf = () => ({ x: gz.hat.x, y: gz.hat.y, z: gz.hat.z, pitch: gz.hat.pitch, yaw: gz.hat.yaw, roll: gz.hat.roll, scale: gz.hat.scale });
  function show() { gz.dirty = true; tell(); }
  function apply() {
    if (!gz.dirty) return;
    gz.dirty = false;
    const seat = JSON.stringify(seatOf()), hat = JSON.stringify(hatOf());
    if (seat !== gz.seatJs) { if (quiet(() => LocalPlayer.anchor(seatOf())) !== false) gz.seatJs = seat; else gz.dirty = true; }
    if (hat !== gz.hatJs) { if (quiet(() => LocalPlayer.setPropOffset(gz.key, hatOf())) || quiet(() => LocalPlayer.equipProp(gz.path, { key: gz.key, socket: "head", offset: hatOf() }))) gz.hatJs = hat; else gz.dirty = true; }
  }
  function tell() { if (gz && gz.ready) Web.emit(gz.view, "g:state", { part: gz.part, chair: gz.chair, hat: gz.hat, hover: gz.hover, drag: gz.drag ? gz.drag.k : "", moved: JSON.stringify([gz.chair, gz.hat, gz.turn]) !== gz.saved }); }

  function op(name, v) {
    if (name === "part") { gz.part = v === "hat" ? "hat" : "chair"; gz.drag = null; gz.hover = ""; gz.cam.dist = gz.part === "hat" ? 130 : 330; wipe(); }
    else if (name === "view") { gz.cam.yaw = wrap(gz.chair.yaw + { front: 180, back: 0, left: 90, right: -90 }[v]); gz.cam.pitch = -10; }
    else if (name === "scale" && gz.part === "hat") gz.hat = { ...gz.hat, scale: Math.round(clamp(gz.hat.scale + Number(v), 0.3, 3) * 100) / 100 };
    else if (name === "turn") gz.turn = (gz.turn + 90) % 360;
    else if (name === "undo") { [gz.chair, gz.hat, gz.turn] = JSON.parse(gz.saved); }
    else if (name === "zero") gz.hat = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, scale: 1 };
    else if (name === "save") { Events.emitServer("dorm:tuneSave", { chair: gz.chair, hat: gz.hat, turn: gz.turn }); return; }
    else if (name === "cancel") { Events.emitServer("dorm:tuneCancel", {}); return; }
    show();
  }

  function start(d) {
    stop();
    gz = { part: "chair", chair: d.chair, hat: d.hat, turn: Number(d.turn) || 0, path: d.hatPath, key: d.hatKey, view: null, ready: false, hover: "", drag: null, L: 40, dirty: true, seatJs: "", hatJs: "", timer: null,
      cam: { yaw: wrap(d.chair.yaw + 150), pitch: -12, dist: 330, at: { x: 0, y: 0, z: 0 }, last: "" } };
    gz.saved = JSON.stringify([gz.chair, gz.hat, gz.turn]);
    try { gz.view = Web.createView(UI, { focus: true, zIndex: 150 }); }
    catch (e) { console.warn(`[${RES}] gizmo view`, e && e.message ? e.message : e); gz = null; Events.emitServer("dorm:tuneCancel", {}); return; }
    const id = gz.view, mine = () => !!gz && gz.view === id;
    Events.emit("portkey:uiOpen", true);
    quiet(() => LocalPlayer.stopPlayerInput()); quiet(() => Game.lockControls(true));
    quiet(() => Events.emit("portkey:clipStart", JSON.stringify({ by: RES })));
    quiet(() => LocalPlayer.stopEmote());
    apply();
    quiet(() => LocalPlayer.playClip(SIT, { loop: true }));
    const at = (raw) => { const m = parse(raw), s = screen(); return { x: Number(m.x) * s.W, y: Number(m.y) * s.H, shift: !!m.shift }; };
    Web.on(id, "g:ready", () => { if (mine()) { gz.ready = true; tell(); } });
    Web.on(id, "g:move", (raw) => {
      if (!mine()) return;
      const m = at(raw); if (!Number.isFinite(m.x)) return;
      if (gz.drag) { drag(m, m.shift); return; }
      const h = pick(m), k = h ? h.k : ""; if (k !== gz.hover) { gz.hover = k; tell(); }
    });
    Web.on(id, "g:down", (raw) => { if (mine()) grab(at(raw)); });
    Web.on(id, "g:up", () => { if (mine() && gz.drag) { gz.drag = null; tell(); } });
    Web.on(id, "g:orbit", (raw) => { if (!mine()) return; const m = parse(raw); gz.cam.yaw = wrap(gz.cam.yaw + (Number(m.dx) || 0) * 0.3); gz.cam.pitch = clamp(gz.cam.pitch - (Number(m.dy) || 0) * 0.3, -85, 60); });
    Web.on(id, "g:zoom", (raw) => { if (mine()) gz.cam.dist = clamp(gz.cam.dist * (Number(parse(raw).d) > 0 ? 1.12 : 1 / 1.12), 50, 1200); });
    Web.on(id, "g:op", (raw) => { if (!mine()) return; const m = parse(raw); op(String(m.op || ""), m.v); });
    camApply(true);
    gz.timer = setInterval(() => { if (!mine()) return; apply(); camApply(false); draw(); }, 33);
  }
  function stop() {
    if (!gz) return;
    const g = gz; gz = null;
    clearInterval(g.timer);
    wipe();
    quiet(() => Web.destroyView(g.view));
    quiet(() => Camera.restore());
    quiet(() => LocalPlayer.clearProp(g.key));
    quiet(() => LocalPlayer.stopEmote());
    const a = g.chair.yaw * RAD;
    quiet(() => LocalPlayer.releaseAnchor({ x: g.chair.x + Math.cos(a) * 70, y: g.chair.y + Math.sin(a) * 70, z: g.chair.z - FLOOR_CM, yaw: g.chair.yaw }));
    quiet(() => Game.lockControls(false)); quiet(() => LocalPlayer.restorePlayerInput());
    Events.emit("portkey:uiOpen", false);
  }
  Events.on("dorm:tune", (raw) => { const d = parse(raw); if (d.chair && Number.isFinite(d.chair.x) && d.hat) start(d); });
  Events.on("dorm:tuneOff", stop);
  Events.on("resourceStop", (name) => { if (name === RES) stop(); });
})();
