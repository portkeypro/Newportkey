// =====================================================================
// Portkey_Dormitory v0.7.1 (ฝั่งแอดมิน): 🪑 วางเก้าอี้หมวก · 🎩 ตำแหน่งหมวกคัดสรร ลากด้วยเมาส์
// - ตัวแอดมินนั่งเป็นแบบ เห็นผลจริงทันที · ยังไม่บันทึกจนกว่าจะกดบันทึก
// - เก้าอี้: เปลี่ยนแบบ ลาก หมุน คนนั่งตามไปด้วย · ปรับเฉพาะคนนั่งได้ และกลับด้านคนนั่งได้
// - หมวก: ลูกศร 3 แกน + วงหันและวงตะแคง (วงก้ม/เงยกดเปิด) + จุดขาวลากขนาด
// - v0.7.0 เกมไม่บอกว่ากระดูกหัวหันแกนไปทางไหน: ครั้งแรกให้แอดมินคลิกกลางหมวก แล้วคำนวณเอง (gz.axes) จำไว้ในเซิร์ฟ
// - v0.7.1 คลิกที่ 4 วัดว่าเกมนับทิศหมุนของหมวกแบบไหน (gz.axes.rot)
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
  // ---- เวกเตอร์และการหมุน (แกน f หน้า · r ขวา · u ขึ้น) ----
  const vec = (o) => [o.x, o.y, o.z], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const plus = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
  /** m = 3 แกนของกรอบลูก เขียนในกรอบแม่ · out = ลูก→แม่ · into = แม่→ลูก */
  const out = (m, v) => [0, 1, 2].map((i) => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2]);
  const into = (m, v) => m.map((a) => dot(a, v));
  /** หมุน v รอบแกน a (ยาว 1) ไป t เรเดียน */
  const about = (a, t, v) => { const c = Math.cos(t), k = dot(a, v) * (1 - c), x = cross(a, v); return v.map((n, i) => n * c + x[i] * Math.sin(t) + a[i] * k); };
  /** ค่าก้ม/หัน/ตะแคงของเกม → 3 แกน และกลับ */
  function axesOf({ pitch, yaw, roll }) {
    const [p, y, r] = [pitch * RAD, yaw * RAD, roll * RAD], cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(y), sy = Math.sin(y), cr = Math.cos(r), sr = Math.sin(r);
    return [[cp * cy, cp * sy, sp], [sr * sp * cy - cr * sy, sr * sp * sy + cr * cy, -sr * cp], [-(cr * sp * cy + sr * sy), cy * sr - cr * sp * sy, cr * cp]];
  }
  function anglesOf([x, y, z]) {
    const yaw = Math.atan2(x[1], x[0]), side = [-Math.sin(yaw), Math.cos(yaw), 0];
    return { pitch: r1(Math.atan2(x[2], Math.hypot(x[0], x[1])) / RAD), yaw: r1(yaw / RAD), roll: r1(Math.atan2(dot(z, side), dot(y, side)) / RAD) };
  }

  /** เกมนับก้ม/หัน/ตะแคงของของที่ติดบนตัวแบบไหน: s ปกติ · a กลับทั้งสามค่า · p กลับก้มกับตะแคง · y กลับหัน · b หมุนย้อนทั้งชุด */
  const signed = (p, y, r) => { const f = (h) => ({ pitch: h.pitch * p, yaw: h.yaw * y, roll: h.roll * r }); return { to: (h) => axesOf(f(h)), from: (m) => f(anglesOf(m)) }; };
  const flipM = (m) => [0, 1, 2].map((i) => m.map((a) => a[i]));
  const ROTS = { a: signed(-1, -1, -1), s: signed(1, 1, 1), p: signed(-1, 1, -1), y: signed(1, -1, 1), b: { to: (h) => flipM(axesOf(h)), from: (m) => anglesOf(flipM(m)) } };
  const rot = () => ROTS[gz.axes.rot];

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
  function target() { if (!gz.focus || !(gz.drag || (gz.cal && gz.cal.hits.length))) gz.focus = gz.cal ? head() : gz.part === "hat" ? center() : (({ x, y, z }) => ({ x, y, z }))(body()); return gz.focus; }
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
    const y = (gz.part === "hat" ? body().yaw : gz.obj.yaw) * RAD, c = Math.cos(y), s = Math.sin(y);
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
    return offHead(out(gz.axes.m, hatMid(gz.hat)));
  }
  /** จุดที่ห่างจากหัว v (หน้า ขวา ขึ้น) */
  const offHead = (v) => { const D = dirs(); return add(add(add(head(), D.f, v[0]), D.r, v[1]), D.u, v[2]); };
  /** กลางหมวก เทียบกับกระดูกหัว (ในกรอบของกระดูก) */
  const hatMid = (h) => plus([h.x, h.y, h.z], out(rot().to(h), gz.axes.mid), h.scale);
  /** ค่าหมวกใหม่ที่หมุน/ย่อขยายแล้ว แต่กลางหมวกอยู่ที่ c */
  function hatAt(h, c) { const p = plus(c, out(rot().to(h), gz.axes.mid), -h.scale); ["x", "y", "z"].forEach((k, i) => { h[k] = r1(clamp(p[i], -100, 100)); }); return h; }

  // ---- หาทิศของกระดูกหัว: หมวกอยู่ที่ 0 แล้วเลื่อนตามแกน x และ y ของกระดูก แอดมินคลิกกลางหมวกทั้ง 3 ที่ แล้วเอียงให้ดู 1 ท่า ----
  const CAL_CM = 25, CAL_MS = 400;
  const SPIN_POSE = { pitch: 90, yaw: 60, roll: 0, scale: 2 };   // ท่านี้กลางหมวกไปอยู่คนละที่ในทุกแบบของ ROTS
  const calPose = () => { const n = gz.cal.hits.length; if (n === 3) return { x: 0, y: 0, z: 0, ...SPIN_POSE }; return { x: n === 1 ? CAL_CM : 0, y: n === 2 ? CAL_CM : 0, z: 0, pitch: 0, yaw: 0, roll: 0, scale: 1 }; };
  function calStart(bad) {
    gz.cal = { hits: [], at: Date.now(), bad: !!bad }; gz.drag = null; gz.hover = ""; gz.focus = null;
    // มองเฉียงจากบน: แกนหน้า ขวา ขึ้น ห่างกันบนจอเท่าๆ กัน แยกออกง่ายที่สุด
    Object.assign(gz.cam, { yaw: wrap(body().yaw + 135), pitch: -35, dist: 190 });
    wipe(); show();
  }
  function calDone() { gz.cal = null; gz.focus = null; Object.assign(gz.cam, { yaw: wrap(body().yaw + 150), pitch: -12, dist: 130 }); show(); }
  function calClick(m) {
    const now = Date.now(); if (!Number.isFinite(m.x) || now - gz.cal.at < CAL_MS) return;   // กดย้ำ
    gz.cal.hits.push({ x: m.x, y: m.y }); gz.cal.at = now;
    const n = gz.cal.hits.length;
    if (n === 3 && !(gz.cal.found = solveAxes(gz.cal.hits))) { calStart(true); return; }
    if (n < 4) { show(); return; }
    const a = gz.cal.found; a.rot = solveSpin(a, gz.cal.hits[3]);
    if (!a.rot) { calStart(true); return; }
    gz.axes = a; Events.emitServer("dorm:tuneAxes", a); calDone();
  }
  /** คลิกตอนหมวกเอียง → แบบใน ROTS ที่กลางหมวกตกใกล้จุดคลิกที่สุด · แยกไม่ออก = "" */
  function solveSpin(a, hit) {
    if (Math.hypot(...a.mid) < 4) return "a";   // จุดยึดอยู่กลางหมวกพอดี วัดจากกลางหมวกไม่ได้: ใช้แบบที่เห็นในเกม
    const miss = Object.keys(ROTS).map((k) => { const q = project(offHead(out(a.m, out(ROTS[k].to(SPIN_POSE), a.mid)).map((v) => v * SPIN_POSE.scale))); return { k, d: q ? Math.hypot(q.x - hit.x, q.y - hit.y) : Infinity }; }).sort((x, y) => x.d - y.d);
    return miss[0].d < miss[1].d * 0.7 ? miss[0].k : "";
  }
  /** จาก 3 คลิก → { m: แกน x y z ของกระดูกหัว (หน้า ขวา ขึ้น), mid: กลางหมวกเทียบกับจุดยึด } · คลิกไม่เข้าเค้า = null */
  function solveAxes(hits) {
    const at = (v) => project(offHead(v)), o = at([0, 0, 0]); if (!o) return null;
    const b = body().yaw * RAD, y = gz.cam.yaw * RAD - b, p = gz.cam.pitch * RAD, cp = Math.cos(p), sp = Math.sin(p);
    const right = [-Math.sin(y), Math.cos(y), 0], up = [-sp * Math.cos(y), -sp * Math.sin(y), cp];
    const px = at(right.map((v) => v * 10)); if (!px) return null;
    const k = Math.hypot(px.x - o.x, px.y - o.y) / 10, len = CAL_CM * k;
    let mid = plus(right.map((v) => (v * (hits[0].x - o.x)) / k), up, -(hits[0].y - o.y) / k);
    const miss = (m) => [0, 1].reduce((sum, i) => { const q = at(plus(mid, m[i], CAL_CM)), h = hits[i + 1]; return sum + (q ? ((q.x - h.x) ** 2 + (q.y - h.y) ** 2) / len ** 2 : 9); }, 0);
    // กระดูกวางแกนเกือบตรงกับตัวแบบใดแบบหนึ่งใน 24 แบบ: เลือกแบบที่ใกล้สุดก่อน
    const unit = []; for (let i = 0; i < 3; i++) for (const s of [1, -1]) unit.push([0, 1, 2].map((n) => (n === i ? s : 0)));
    let best = null, err = Infinity;
    for (const x of unit) for (const yy of unit) if (!dot(x, yy)) { const m = [x, yy, cross(x, yy)], e = miss(m); if (e < err) { err = e; best = m; } }
    if (!best || err > 0.4) return null;
    // แล้วเอียงทีละนิดให้ตรงคลิก (หัวก้มอยู่เล็กน้อย)
    const tune = () => {
      const base = best, lean = (m) => m.reduce((s, a, i) => s + 1 - dot(a, base[i]), 0) * 0.05; let cost = miss(best) + lean(best);
      for (let step = 8 * RAD; step > 0.2 * RAD; step /= 2) for (let n = 0, moved = true; moved && n < 12; n++) {
        moved = false;
        for (const a of unit) { const m = best.map((v) => about(a, step, v)), c = miss(m) + lean(m); if (c < cost - 1e-9) { cost = c; best = m; moved = true; } }
      }
    };
    tune();
    // ความลึกอ่านจากจอไม่ได้: หมวกตั้งตามแกน z ของจุดยึด เลื่อนจุดกลางตามแนวสายตาไปหาแกนนั้น
    const cam = [-cp * Math.cos(y) * gz.cam.dist, -cp * Math.sin(y) * gz.cam.dist, -sp * gz.cam.dist], d0 = plus(mid, cam, -1), l = Math.hypot(...d0), d = d0.map((v) => v / l);
    const z = best[2], c = dot(d, z), den = 1 - c * c;
    if (den > 0.1) { mid = plus(mid, d, clamp((c * dot(mid, z) - dot(mid, d)) / den, -60, 60)); tune(); }
    return { m: best.map((v) => v.map((n) => Math.round(n * 1e4) / 1e4)), mid: into(best, mid).map(r1) };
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
    if (gz.cal) return;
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
      // จุดบนวงที่ใกล้เมาส์สุด (หาแถวๆ จุดเดิม ไม่กระโดดไปอีกฝั่งของวง): จุดที่จับอยู่ใต้เมาส์ตลอด
      const R = ringR(hit.k); let t = hit.t;
      const near = (m) => {
        const from = t, off = (x) => { const p = project(ringPt(c, hit.k, R, x)); return p ? Math.hypot(p.x - m.x, p.y - m.y) + Math.abs(x - from) * 2 : Infinity; };
        let best = off(t);
        for (const [step, n] of [[6, 8], [1.5, 3], [0.4, 3], [0.1, 3]]) { const mid = t; for (let i = -n; i <= n; i++) { const x = mid + i * step * RAD, v = off(x); if (v < best) { best = v; t = x; } } }
        return t;
      };
      near(m);
      d.step = (p, q) => { const was = t; return (near(q) - was) / RAD; };
    }
    gz.drag = d; tell();
  }
  function drag(m, fine) {
    const d = gz.drag;
    d.sum += d.step(d.last, m) * (fine ? 0.2 : 1); d.last = m;
    const k = d.k, turned = RINGS[k];
    if (gz.part === "hat") {
      const h = { ...d.start }, c = hatMid(d.start), m = gz.axes.m, unit = (n) => ["f", "r", "u"].map((x) => (x === n ? 1 : 0));
      if (k === "size") h.scale = Math.round(clamp(h.scale * (1 + d.sum / gz.L), 0.3, 3) * 100) / 100;
      else if (turned) { const a = into(m, cross(unit(turned[0]), unit(turned[1]))); Object.assign(h, rot().from(rot().to(h).map((v) => about(a, d.sum * RAD, v)))); }
      gz.hat = hatAt(h, turned || k === "size" ? c : plus(c, into(m, unit(k)), d.sum));   // หมุนและย่อขยายรอบกลางหมวก
    } else if (gz.part === "seat") gz.seat = { ...gz.seat, [k]: r1(turned ? wrap(d.start.yaw + d.sum) : clamp(d.start[k] + d.sum, -100, 100)) };
    else if (turned) gz.obj = { ...gz.obj, yaw: r1(wrap(d.start.yaw + d.sum)) };
    else { const p = add(d.start, dirs()[k], clamp(d.sum, -500, 500)); gz.obj = { ...gz.obj, x: r1(p.x), y: r1(p.y), z: r1(p.z) }; }
    show();
  }

  // ---- ให้ตัวละครเป็นแบบ ----
  const seatOf = () => { const b = body(); return { x: b.x, y: b.y, z: b.z - FLOOR_CM, yaw: b.yaw, seated: true }; };
  const model = () => gz.chairs.find((c) => c.id === gz.obj.id) || gz.chairs[0];
  const sitClip = () => { const c = model().clip; if (c === gz.clip) return; gz.clip = c; quiet(() => LocalPlayer.playClip(c, { loop: true, rate: 0.01 })); };
  const hatOf = () => { const { x, y, z, pitch, yaw, roll, scale } = gz.cal ? calPose() : gz.hat; return { x, y, z, pitch, yaw, roll, scale }; };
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
  const snap = () => JSON.stringify([gz.obj, gz.seat, gz.hat]);
  function tell() { if (gz && gz.ready) Web.emit(gz.view, "g:state", { mode: gz.mode, part: gz.part, model: model().name, tilt: gz.tilt, cal: gz.cal ? gz.cal.hits.length + 1 : 0, calBad: !!(gz.cal && gz.cal.bad), known: !!gz.axes, hover: gz.hover, drag: gz.drag ? gz.drag.k : "", moved: snap() !== gz.saved }); }

  function op(name, v) {
    const chair = gz.mode === "chair";
    if (gz.cal && name !== "cancel" && name !== "axes") return;
    if (name === "part" && chair) { gz.part = v === "seat" ? "seat" : "chair"; gz.drag = null; gz.hover = ""; wipe(); }
    else if (name === "model" && chair) {   // เปลี่ยนแบบ: คนนั่งกลับไปที่กลางเก้าอี้ เพราะแต่ละแบบขนาดไม่เท่ากัน
      const n = gz.chairs.length, i = gz.chairs.indexOf(model());
      gz.obj = { ...gz.obj, id: gz.chairs[(i + (Number(v) < 0 ? n - 1 : 1)) % n].id }; gz.seat = { f: 0, r: 0, u: 0, yaw: 0 }; sitClip();
    }
    else if (name === "flip" && chair) gz.seat = { f: -gz.seat.f || 0, r: -gz.seat.r || 0, u: gz.seat.u, yaw: wrap(gz.seat.yaw + 180) };
    else if (name === "view") { gz.cam.yaw = wrap(body().yaw + { front: 180, back: 0, left: 90, right: -90 }[v]); gz.cam.pitch = -10; }
    else if (name === "tilt" && !chair) { gz.tilt = !gz.tilt; wipe("ring"); }
    else if (name === "axes" && !chair) { if (!gz.cal) calStart(); else if (gz.axes) calDone(); return; }
    else if (name === "zero" && !chair) gz.hat = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, scale: 1 };
    else if (name === "undo") { [gz.obj, gz.seat, gz.hat] = JSON.parse(gz.saved); sitClip(); }
    else if (name === "save") { Events.emitServer("dorm:tuneSave", chair ? { obj: gz.obj, seat: gz.seat } : { hat: gz.hat }); return; }
    else if (name === "cancel") { Events.emitServer("dorm:tuneCancel", {}); return; }
    show();
  }

  function start(d) {
    stop();
    const hat = d.mode === "hat";
    gz = { mode: hat ? "hat" : "chair", part: hat ? "hat" : "chair", obj: d.obj, seat: d.seat, chairs: d.chairs, hat: d.hat, axes: d.axes && Array.isArray(d.axes.m) && Array.isArray(d.axes.mid) && ROTS[d.axes.rot] ? d.axes : null, cal: null, tilt: false, path: d.hatPath, key: d.hatKey, view: null, ready: false, hover: "", drag: null, L: 40, dirty: true, seatJs: "", hatJs: "", clip: "", label: "", objJs: JSON.stringify(d.obj), objAt: 0, timer: null,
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
    if (hat && !gz.axes) calStart();
    apply();
    sitClip();
    const at = (raw) => { const m = parse(raw), s = screen(); return { x: Number(m.x) * s.W, y: Number(m.y) * s.H, shift: !!m.shift }; };
    Web.on(id, "g:ready", () => { if (mine()) { gz.ready = true; tell(); } });
    Web.on(id, "g:move", (raw) => {
      if (!mine()) return;
      const m = at(raw); if (!Number.isFinite(m.x)) return;
      if (gz.cal) return;
      if (gz.drag) { drag(m, m.shift); return; }
      const h = pick(m), k = h ? h.k : ""; if (k !== gz.hover) { gz.hover = k; tell(); }
    });
    Web.on(id, "g:down", (raw) => { if (!mine()) return; if (gz.cal) calClick(at(raw)); else grab(at(raw)); });
    Web.on(id, "g:up", () => { if (mine() && gz.drag) { gz.drag = null; tell(); } });
    Web.on(id, "g:orbit", (raw) => { if (!mine() || gz.cal) return; const m = parse(raw); gz.cam.yaw = wrap(gz.cam.yaw + (Number(m.dx) || 0) * 0.3); gz.cam.pitch = clamp(gz.cam.pitch - (Number(m.dy) || 0) * 0.3, -85, 60); });
    Web.on(id, "g:zoom", (raw) => { if (mine() && !gz.cal) gz.cam.dist = clamp(gz.cam.dist * (Number(parse(raw).d) > 0 ? 1.12 : 1 / 1.12), 50, 1200); });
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
