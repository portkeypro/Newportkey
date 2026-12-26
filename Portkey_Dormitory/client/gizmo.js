// =====================================================================
// Portkey_Dormitory v0.6.0 (ฝั่งแอดมิน): 🪑 วางเก้าอี้หมวก · 🎩 ตำแหน่งหมวกคัดสรร ลากด้วยเมาส์
// - ตัวแอดมินนั่งเป็นแบบ เห็นผลจริงทันที · ยังไม่บันทึกจนกว่าจะกดบันทึก
// - เก้าอี้: เปลี่ยนแบบ ลาก หมุน คนนั่งตามไปด้วย · ปรับเฉพาะคนนั่งได้ และกลับด้านคนนั่งได้
// - หมวก: ลูกศร 3 แกน + วงหันและวงตะแคง (วงก้ม/เงยกดเปิด) + จุดขาวลากขนาด
// - คลิกขวาลาก = หมุนกล้อง · ล้อเมาส์ = ซูม · Shift ค้าง = ละเอียด
// =====================================================================
(() => {
  const RES = "Portkey_Dormitory";
  const UI = `fw://resources/${RES}/ui/gizmo.html`;
  const FLOOR_CM = 95, FOV = 70, SEG = 28, RAD = Math.PI / 180;
  const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const wrap = (d) => { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; };
  const r1 = (v) => Math.round(v * 10) / 10;
  const quiet = (fn) => { try { return fn(); } catch { return undefined; } };
  const RED = { r: 1, g: 0.2, b: 0.2, a: 1 }, GREEN = { r: 0.25, g: 1, b: 0.3, a: 1 }, BLUE = { r: 0.3, g: 0.5, b: 1, a: 1 }, HOT = { r: 1, g: 0.92, b: 0.15, a: 1 }, WHITE = { r: 1, g: 1, b: 1, a: 1 }, GOLD = { r: 1, g: 0.72, b: 0.2, a: 1 };
  const AX = { f: RED, r: GREEN, u: BLUE };
  const RINGS = { yaw: ["f", "r", BLUE], pitch: ["f", "u", GREEN], roll: ["u", "r", RED] };   // วง: หมุนจากแกนแรกไปแกนที่สอง
  // ช่องของหมวกที่ลูกศรแต่ละอันขยับ: กระดูกหัวแต่ละโมเดลวางแกนไม่เหมือนกัน เลือกแบบได้ (gz.turn: 0-359 หมุนรอบตัว · ทีละ 360 = สลับแกนตั้ง)
  const FIELDS = [{ f: "x", r: "y", u: "z" }, { f: "y", r: "z", u: "x" }, { f: "z", r: "x", u: "y" }], SPIN = { x: "roll", y: "pitch", z: "yaw" };
  const field = (k) => FIELDS[Math.floor(gz.turn / 360) % 3][k];
  const spin = (k) => SPIN[field({ yaw: "u", pitch: "r", roll: "f" }[k])];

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
  function target() { if (!gz.drag || !gz.focus) gz.focus = gz.part === "hat" ? center() : (({ x, y, z }) => ({ x, y, z }))(body()); return gz.focus; }
  function camApply(first) {
    const c = gz.cam, t = target(), cp = Math.cos(c.pitch * RAD);
    c.at = { x: t.x - cp * Math.cos(c.yaw * RAD) * c.dist, y: t.y - cp * Math.sin(c.yaw * RAD) * c.dist, z: t.z - Math.sin(c.pitch * RAD) * c.dist };
    const pose = { position: c.at, rotation: { pitch: c.pitch, yaw: c.yaw, roll: 0 } }, js = JSON.stringify(pose);
    if (!first && js === c.last) return;
    c.last = js;
    try { if (first) Camera.activate({ ...pose, lens: { fov: FOV } }); else Camera.setPose(pose); } catch (e) { console.warn(`[${RES}] gizmo camera`, e && e.message ? e.message : e); }
  }

  // ---- ทิศของลูกศร ----
  /** คนนั่งจริงอยู่ตรงไหน (กลางตัว) = เก้าอี้ + ที่นั่งเทียบกับเก้าอี้ */
  function body() {
    const o = gz.obj, s = gz.seat, a = o.yaw * RAD, c = Math.cos(a), n = Math.sin(a);
    return { x: o.x + s.f * c - s.r * n, y: o.y + s.f * n + s.r * c, z: o.z + s.u + FLOOR_CM, yaw: r1(wrap(o.yaw + s.yaw)) };
  }
  function dirs() {
    const y = (gz.part === "hat" ? body().yaw + gz.turn : gz.obj.yaw) * RAD, c = Math.cos(y), s = Math.sin(y);
    return { f: { x: c, y: s, z: 0 }, r: { x: -s, y: c, z: 0 }, u: { x: 0, y: 0, z: 1 } };
  }
  /** ทิศของที่จับ: ลูกศร 3 แกน หรือจุดลากขนาด (เฉียงขึ้น) */
  const way = (k) => { const D = dirs(); return k === "size" ? { x: D.r.x * 0.7, y: D.r.y * 0.7, z: 0.7 } : D[k]; };
  const reach = (k) => gz.L * (k === "size" ? 1.15 : 1);
  const handles = () => (gz.part === "hat" ? ["f", "r", "u", "size"] : ["f", "r", "u"]);
  const add = (p, d, s) => ({ x: p.x + d.x * s, y: p.y + d.y * s, z: p.z + d.z * s });
  function head() { const h = quiet(() => LocalPlayer.getBonePosition("head")); return h && Number.isFinite(h.x) ? h : (({ x, y, z }) => ({ x, y, z: z + 33 }))(body()); }
  function center() {
    if (gz.part === "chair") return { x: gz.obj.x, y: gz.obj.y, z: gz.obj.z + FLOOR_CM + 65 };   // เหนือหัว ไม่จมในตัว
    if (gz.part === "seat") { const b = body(); return { x: b.x, y: b.y, z: b.z + 65 }; }
    const D = dirs(), h = gz.hat;
    return add(add(add(head(), D.f, h[field("f")]), D.r, h[field("r")]), D.u, h[field("u")]);
  }
  const ringPt = (c, k, R, t) => { const D = dirs(), [a, b] = RINGS[k]; return add(add(c, D[a], Math.cos(t) * R), D[b], Math.sin(t) * R); };
  const ringKeys = () => (gz.part !== "hat" ? ["yaw"] : gz.tilt ? ["yaw", "roll", "pitch"] : ["yaw", "roll"]);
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
    const c = center();
    gz.L = clamp(gz.cam.dist * 0.16, 14, 120);
    const th = clamp(gz.L * 0.045, 0.6, 6), hot = (k) => gz.hover === k || (gz.drag && gz.drag.k === k);
    shape("hub", { type: "sphere", center: c, radius: th * 1.5, color: WHITE, fill: { ...WHITE, a: 0.7 }, thickness: 1, segments: 12 });
    for (const k of handles()) {
      const col = hot(k) ? HOT : AX[k] || WHITE, tip = add(c, way(k), reach(k));
      if (AX[k]) line(`ax:${k}`, c, tip, col, hot(k) ? th * 1.6 : th);
      shape(`tip:${k}`, { type: "sphere", center: tip, radius: th * 2.1, color: col, fill: { ...col, a: 0.85 }, thickness: 1, segments: 12 });
    }
    for (const k of ringKeys()) {
      const col = hot(k) ? HOT : RINGS[k][2], R = ringR(k);
      for (let i = 0; i < SEG; i++) line(`ring:${k}:${i}`, ringPt(c, k, R, (i / SEG) * 2 * Math.PI), ringPt(c, k, R, ((i + 1) / SEG) * 2 * Math.PI), col, hot(k) ? th * 1.2 : th * 0.65);
    }
    faceArrow();
  }

  /** ลูกศรทองบนพื้น: คนนั่งหันไปทางไหน */
  function faceArrow() {
    if (gz.part === "hat") return;
    const b = body(), a = b.yaw * RAD, at = (len, side) => ({ x: b.x + Math.cos(a) * len - Math.sin(a) * side, y: b.y + Math.sin(a) * len + Math.cos(a) * side, z: b.z - FLOOR_CM + 6 });
    line("face", at(35, 0), at(130, 0), GOLD, 3); line("face:l", at(130, 0), at(108, 16), GOLD, 3); line("face:r", at(130, 0), at(108, -16), GOLD, 3);
    const p = project(at(145, 0)), s = screen(), l = p ? { x: Math.round((p.x / s.W) * 1000) / 1000, y: Math.round((p.y / s.H) * 1000) / 1000 } : { off: true }, js = JSON.stringify(l);
    if (js !== gz.label && gz.ready) { gz.label = js; Web.emit(gz.view, "g:label", l); }
  }

  // ---- เมาส์ ----
  function segDist(m, a, b) {
    const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy, t = clamp(l2 > 0 ? ((m.x - a.x) * vx + (m.y - a.y) * vy) / l2 : 0, 0, 1);
    return Math.hypot(m.x - a.x - vx * t, m.y - a.y - vy * t);
  }
  function pick(m) {
    const c = center(), c2 = project(c); if (!c2) return null;
    let best = null, bd = 14;
    for (const k of handles()) { const t2 = project(add(c, way(k), reach(k))); if (!t2) continue; const tip = Math.hypot(m.x - t2.x, m.y - t2.y) - 5, d = k === "size" ? tip : Math.min(segDist(m, c2, t2), tip); if (d < bd) { bd = d; best = { k }; } }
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
  const part = () => (gz.part === "hat" ? gz.hat : gz.part === "seat" ? gz.seat : gz.obj);
  function grab(m) {
    const hit = pick(m); if (!hit) return;
    const c = center(), c2 = project(c), d = { k: hit.k, last: m, sum: 0, start: { ...part() } };
    if (!RINGS[hit.k]) {
      const L = reach(hit.k), t2 = project(add(c, way(hit.k), L)); if (!t2) return;
      const v = { x: t2.x - c2.x, y: t2.y - c2.y }, l2 = v.x * v.x + v.y * v.y; if (l2 < 9) return;   // ลูกศรชี้เข้าหากล้อง ลากไม่ได้ ให้หมุนกล้องก่อน
      // ของใกล้กล้องดูใหญ่กว่า: เทียบระยะบนจอทั้งสองฝั่งของจุดกลาง ลูกศรจะได้อยู่ใต้เมาส์ตลอดที่ลาก
      const len = Math.sqrt(l2), b2 = project(add(c, way(hit.k), -L)), back = b2 ? -((b2.x - c2.x) * v.x + (b2.y - c2.y) * v.y) / len : len;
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
    const k = d.k, turned = RINGS[k];
    if (gz.part === "hat") {
      if (k === "size") gz.hat = { ...gz.hat, scale: Math.round(clamp(d.start.scale * (1 + d.sum / gz.L), 0.3, 3) * 100) / 100 };
      else { const f = turned ? spin(k) : field(k); gz.hat = { ...gz.hat, [f]: r1(turned ? wrap(d.start[f] + d.sum) : clamp(d.start[f] + d.sum, -100, 100)) }; }
    } else if (gz.part === "seat") gz.seat = { ...gz.seat, [k]: r1(turned ? wrap(d.start.yaw + d.sum) : clamp(d.start[k] + d.sum, -100, 100)) };
    else if (turned) gz.obj = { ...gz.obj, yaw: r1(wrap(d.start.yaw + d.sum)) };
    else { const p = add(d.start, dirs()[k], clamp(d.sum, -500, 500)); gz.obj = { ...gz.obj, x: r1(p.x), y: r1(p.y), z: r1(p.z) }; }
    show();
  }

  // ---- ให้ตัวละครเป็นแบบ ----
  const seatOf = () => { const b = body(); return { x: b.x, y: b.y, z: b.z - FLOOR_CM, yaw: b.yaw, seated: true }; };
  const model = () => gz.chairs.find((c) => c.id === gz.obj.id) || gz.chairs[0];
  const sitClip = () => { const c = model().clip; if (c === gz.clip) return; gz.clip = c; quiet(() => LocalPlayer.playClip(c, { loop: true })); };
  const hatOf = () => ({ x: gz.hat.x, y: gz.hat.y, z: gz.hat.z, pitch: gz.hat.pitch, yaw: gz.hat.yaw, roll: gz.hat.roll, scale: gz.hat.scale });
  function show() { gz.dirty = true; tell(); }
  function apply() {
    if (!gz.dirty) return;
    gz.dirty = false;
    const seat = JSON.stringify(seatOf()), hat = JSON.stringify(hatOf());
    if (seat !== gz.seatJs) { if (quiet(() => LocalPlayer.anchor(seatOf())) !== false) gz.seatJs = seat; else gz.dirty = true; }
    if (hat !== gz.hatJs) { if (quiet(() => LocalPlayer.setPropOffset(gz.key, hatOf())) || quiet(() => LocalPlayer.equipProp(gz.path, { key: gz.key, socket: "head", offset: hatOf() }))) gz.hatJs = hat; else gz.dirty = true; }
  }
  /** บอกเซิร์ฟให้ขยับเก้าอี้จริงตาม (ไม่เกิน 10 ครั้งต่อวินาที) */
  function sendObj() {
    const js = JSON.stringify(gz.obj), now = Date.now();
    if (js === gz.objJs || now - gz.objAt < 100) return;
    gz.objJs = js; gz.objAt = now; Events.emitServer("dorm:tuneMove", gz.obj);
  }
  const snap = () => JSON.stringify([gz.obj, gz.seat, gz.hat, gz.turn]);
  function tell() { if (gz && gz.ready) Web.emit(gz.view, "g:state", { mode: gz.mode, part: gz.part, model: model().name, tilt: gz.tilt, turn: Math.floor(gz.turn / 90) + 1, hover: gz.hover, drag: gz.drag ? gz.drag.k : "", moved: snap() !== gz.saved }); }

  function op(name, v) {
    const chair = gz.mode === "chair";
    if (name === "part" && chair) { gz.part = v === "seat" ? "seat" : "chair"; gz.drag = null; gz.hover = ""; wipe(); }
    else if (name === "model" && chair) {   // เปลี่ยนแบบ: คนนั่งกลับไปที่กลางเก้าอี้ เพราะแต่ละแบบขนาดไม่เท่ากัน
      const n = gz.chairs.length, i = gz.chairs.indexOf(model());
      gz.obj = { ...gz.obj, id: gz.chairs[(i + (Number(v) < 0 ? n - 1 : 1)) % n].id }; gz.seat = { f: 0, r: 0, u: 0, yaw: 0 }; sitClip();
    }
    else if (name === "flip" && chair) gz.seat = { f: -gz.seat.f || 0, r: -gz.seat.r || 0, u: gz.seat.u, yaw: wrap(gz.seat.yaw + 180) };
    else if (name === "view") { gz.cam.yaw = wrap(body().yaw + { front: 180, back: 0, left: 90, right: -90 }[v]); gz.cam.pitch = -10; }
    else if (name === "tilt" && !chair) { gz.tilt = !gz.tilt; wipe("ring"); }
    else if (name === "turn" && !chair) gz.turn = (gz.turn + 90) % 1080;
    else if (name === "zero" && !chair) gz.hat = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, scale: 1 };
    else if (name === "undo") { [gz.obj, gz.seat, gz.hat, gz.turn] = JSON.parse(gz.saved); sitClip(); }
    else if (name === "save") { Events.emitServer("dorm:tuneSave", chair ? { obj: gz.obj, seat: gz.seat } : { hat: gz.hat, turn: gz.turn }); return; }
    else if (name === "cancel") { Events.emitServer("dorm:tuneCancel", {}); return; }
    show();
  }

  function start(d) {
    stop();
    const hat = d.mode === "hat";
    gz = { mode: hat ? "hat" : "chair", part: hat ? "hat" : "chair", obj: d.obj, seat: d.seat, chairs: d.chairs, hat: d.hat, turn: Number(d.turn) || 0, tilt: false, path: d.hatPath, key: d.hatKey, view: null, ready: false, hover: "", drag: null, L: 40, dirty: true, seatJs: "", hatJs: "", clip: "", label: "", objJs: JSON.stringify(d.obj), objAt: 0, timer: null,
      cam: { yaw: 0, pitch: -12, dist: hat ? 130 : 360, at: { x: 0, y: 0, z: 0 }, last: "" } };
    gz.cam.yaw = wrap(body().yaw + 150);
    gz.saved = snap();
    try { gz.view = Web.createView(UI, { focus: true, zIndex: 150 }); }
    catch (e) { console.warn(`[${RES}] gizmo view`, e && e.message ? e.message : e); gz = null; Events.emitServer("dorm:tuneCancel", {}); return; }
    const id = gz.view, mine = () => !!gz && gz.view === id;
    Events.emit("portkey:uiOpen", true);
    quiet(() => LocalPlayer.stopPlayerInput()); quiet(() => Game.lockControls(true));
    quiet(() => Events.emit("portkey:clipStart", JSON.stringify({ by: RES })));
    quiet(() => LocalPlayer.stopEmote());
    apply();
    sitClip();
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
    gz.timer = setInterval(() => { if (!mine()) return; apply(); sendObj(); camApply(false); draw(); }, 33);
  }
  function stop() {
    if (!gz) return;
    const g = gz, b = body(); gz = null;
    clearInterval(g.timer);
    wipe();
    quiet(() => Web.destroyView(g.view));
    quiet(() => Camera.restore());
    quiet(() => LocalPlayer.clearProp(g.key));
    quiet(() => LocalPlayer.stopEmote());
    const a = b.yaw * RAD;
    quiet(() => LocalPlayer.releaseAnchor({ x: b.x + Math.cos(a) * 70, y: b.y + Math.sin(a) * 70, z: b.z - FLOOR_CM, yaw: b.yaw }));
    quiet(() => Game.lockControls(false)); quiet(() => LocalPlayer.restorePlayerInput());
    Events.emit("portkey:uiOpen", false);
  }
  Events.on("dorm:tune", (raw) => { const d = parse(raw); if (d.obj && Number.isFinite(d.obj.x) && d.seat && d.hat && Array.isArray(d.chairs)) start(d); });
  Events.on("dorm:tuneOff", stop);
  Events.on("resourceStop", (name) => { if (name === RES) stop(); });
})();
