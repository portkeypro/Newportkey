// =====================================================================
// Portkey_Treasure (ฝั่งผู้เล่น)  v1.6.1
// - v1.6.1 รอยเท้าตรงไปหยุดหน้าหีบ ไม่เดินวน ทิศไม่ส่าย · เลี่ยงเฉพาะกำแพงที่ขวางจริง · ส่งระยะให้หน้าจอเล่นเสียงนาฬิกา
// - v1.6.0 เข็มทิศ = รอยเท้าเรืองแสงบนพื้น เดินนำไปทางหีบทีละก้าว (แทนเส้นทอง ละออง และหมุดบนแผนที่ใหญ่)
//   ธรรมดา: คมชัด · หายาก: จาง ขาดเป็นช่วง
// - v1.4.0 หีบแบบไม่ใช้คาถา: ป้าย "F เปิดหีบ" ใช้ปุ่ม F ร่วมกับห่อสมบัติ (ใกล้สุดได้ก่อน)
// - v1.1.0 เข็มทิศเวทมนตร์ (แบบ Charmed Compass): กด V → ท่าเปิดหนังสือของเกม + เส้นทาง
//   วาดบน ui/hud.html (ไม่รับเมาส์ เดินได้) จากจุดในโลกตามพื้น · เห็นคนเดียว · ระหว่างล่าอยู่ ปุ่ม V ของเกมถูกปิดไว้
// - ร่ายเวท (localSpellCast) → บอกเซิร์ฟเฉพาะตอนล่าอยู่ (หรือ 60 วิหลัง /treasurecheck)
// - ห่อสมบัติบนพื้น: ป้าย "F เก็บ" · ใช้ปุ่ม F ร่วมกับ resource อื่น (portkey:fClaim ใกล้สุดได้ก่อน)
// - หิ้วห่อสมบัติ = ลงจากไม้กวาด / พาหนะเอง
// ทุกอย่างอยู่ใน try: คำสั่งไหนไม่มีในเกมเวอร์ชันนี้ ส่วนนั้นหยุดเงียบ ๆ
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Treasure";
  const URL = `fw://resources/${RES}/ui/hud.html`;
  const INV = "/Game/Animation/Human/Hu_BM_Inv_MapHelp_";
  const BOOK = { take: `${INV}Equip_anm.Hu_BM_Inv_MapHelp_Equip_anm`, hold: `${INV}Idle_anm.Hu_BM_Inv_MapHelp_Idle_anm`, put: `${INV}Release_02_anm.Hu_BM_Inv_MapHelp_Release_02_anm` };
  const TAKE_MS = 900, PUT_MS = 800;
  // รอยเท้า: ระยะก้าว / เยื้องซ้ายขวา (ซม.) · จำนวนก้าวที่เดินนำ (~25 ม.) · เวลาต่อก้าว · อายุ / เวลาจาง (มิลลิวินาที)
  const STRIDE = 68, SIDE = 10, LEAD = 37, LAY_MS = 160, LAY_FAST_MS = 55, LIFE_MS = 9000, FADE_MS = 1200, HOLD_MS = 1200, PASS_CM = 120, LOST_CM = 900, STOP_CM = 100; // หยุดหน้าหีบ
  const STEP_CM = 250, HIDDEN_A = 0.5, DEMO_MS = 5000, TURNS = [0, 25, -25, 50, -50, 75, -75, 100, -100];
  const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };
  const warn = (label, e) => console.warn(`[${RES}] ${label}:`, e && e.message ? e.message : e);
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { warn(label, e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { warn(`listen ${name}`, e); } };
  const toServer = (ev, d) => { try { Events.emitServer(ev, JSON.stringify(d || {})); } catch (e) { warn(`emitServer ${ev}`, e); } };

  // ---------------- หน้าจอ ----------------
  let view = null, ready = false, queue = [];
  function flush(id) { if (view !== id || ready) return; ready = true; for (const [ev, d] of queue.splice(0)) { try { Web.emit(id, ev, d); } catch { /* ไม่เป็นไร */ } } }
  function ensureView() {
    if (view !== null) return;
    let id = null;
    try { id = Web.createView(URL, { focus: false, zIndex: 8 }); } catch (e) { warn("hud", e); }
    if (id === null || id === undefined || (typeof id === "number" && id < 0)) return;
    view = id;
    try { Web.on(id, "tr:ready", () => flush(id)); } catch (e) { warn("Web.on", e); }
    setTimeout(() => flush(id), 2000); // สำรอง: สัญญาณ ready มาไม่ถึง
  }
  function emit(ev, d) {
    ensureView();
    if (view !== null && ready) { try { Web.emit(view, ev, d); } catch { /* ไม่เป็นไร */ } }
    else { queue.push([ev, d]); if (queue.length > 30) queue.shift(); }
  }

  // ---------------- สถานะ ----------------
  let hunt = null, carry = null, nav = null, drops = [], pickCm = 250, watchUntil = 0;
  let otherUi = false, otherUiAt = 0, near = "", lastPrompt = "", lastCast = 0;
  const uiBusy = () => { if (otherUi && Date.now() - otherUiAt > 60000) otherUi = false; return otherUi; };
  const myPos = () => { try { return LocalPlayer.getPosition(); } catch { return null; } };

  // ---------------- ปุ่ม V ของเกม: ปิดไว้เฉพาะตอนล่าอยู่ (กันเส้นภารกิจของเกมขึ้นซ้อน) ----------------
  let keyLocked = false, keyOk = null;
  function lockKey(v) {
    if (v === keyLocked) return;
    keyLocked = v;
    try { Game.setKeySwallowed("v", v); keyOk = true; } catch (e) { keyOk = false; warn("lock key v", e); }
  }
  const mounts = () => [typeof Broom !== "undefined" ? Broom : null, typeof FlyingMount !== "undefined" ? FlyingMount : null, typeof GroundMount !== "undefined" ? GroundMount : null].filter((M) => { try { return !!(M && M.isMounted()); } catch { return false; } });
  const onV = safe("key v", () => { if (hunt && hunt.phase === "hunt" && !uiBusy()) toServer("pktr:compass", { riding: mounts().length > 0 }); });

  // ---------------- ท่าเปิดหนังสือ: หยิบ → ถือ → เก็บ · ออกเดิน = เลิกท่า (รอยเท้ายังอยู่) ----------------
  let clip = null; // { from, timers }
  const play = (c, o) => { try { return LocalPlayer.playClip(c, o) !== false; } catch { return false; } };
  function clipStop() {
    if (!clip) return;
    for (const t of clip.timers) clearTimeout(t);
    clip = null;
    try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ }
  }
  function clipStart(ms) {
    clipStop();
    const from = myPos();
    if (!from || !play(BOOK.take, { loop: false, hold: true })) return;
    clip = { from, timers: [
      setTimeout(() => play(BOOK.hold, { loop: true }), TAKE_MS),
      setTimeout(() => play(BOOK.put, { loop: false, hold: true }), Math.max(TAKE_MS, ms - PUT_MS)),
      setTimeout(clipStop, ms),
    ] };
  }

  // ---------------- รอยเท้านำทาง ----------------
  // trail = { start, until, prints, walk } · prints = รอยที่เหยียบแล้ว (อยู่กับที่ในโลก) · walk = คนเดินล่องหนที่เดินนำหน้าผู้เล่น
  let trail = null;
  function project(p) {
    try {
      if (typeof Camera.worldToScreen === "function") { const f = Camera.worldToScreen(p); if (f === null) return null; if (f && Number.isFinite(f.x)) return { x: f.x, y: f.y }; }
    } catch { /* คำนวณเอง */ }
    let W = 1920, H = 1080, cam = null;
    try { const z = Web.getScreenSize(); if (z && z.width) { W = z.width; H = z.height; } } catch { /* ค่าเริ่มต้น */ }
    try { cam = Camera.capture(); } catch { cam = null; }
    if (!cam || !cam.position || !cam.rotation) return null;
    const R = Math.PI / 180, cy = Math.cos(cam.rotation.yaw * R), sy = Math.sin(cam.rotation.yaw * R), cp = Math.cos(cam.rotation.pitch * R), sp = Math.sin(cam.rotation.pitch * R);
    const dx = p.x - cam.position.x, dy = p.y - cam.position.y, dz = p.z - cam.position.z, depth = dx * cp * cy + dy * cp * sy + dz * sp;
    if (depth < 30) return null;
    const focal = (W / 2) / Math.tan((((cam.lens && cam.lens.fov) || 90) * R) / 2);
    return { x: 0.5 + ((dy * cy - dx * sy) * focal) / depth / W, y: 0.5 - ((dz * cp - dx * sp * cy - dy * sp * sy) * focal) / depth / H };
  }
  const ray = (a, b) => World.lineTrace(a, b, { objectTypes: ["worldStatic"] });
  /** เดินหน้า 1 ก้าวตามทิศนี้ได้ไหม · คืนจุดใหม่ (z = พื้น) หรือ null ถ้ามีกำแพง */
  function stepTo(n, yaw) {
    const x = n.x + Math.cos(yaw) * STEP_CM, y = n.y + Math.sin(yaw) * STEP_CM;
    const g = ray({ x, y, z: n.z + 220 }, { x, y, z: n.z - 700 });
    if (g && g.startPenetrating) return null;
    const z = g && g.location ? g.location.z : n.z;
    // ขวางจริง = ติดทั้งระดับอกและเหนือหัว (ก้อนหิน พุ่ม รั้วเตี้ย เนิน ไม่นับ)
    const hit = (up) => ray({ x: n.x, y: n.y, z: n.z + up }, { x, y, z: z + up });
    return hit(110) && hit(210) ? null : { x, y, z };
  }
  const isPt = (q) => !!q && [q.x, q.y, q.z].every(Number.isFinite);
  const flat = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  /** ทางเดินจริงของเกม จากตัวเราไปจุดนี้ (คำสั่งทดสอบของ ArcaneMP อาจไม่มีหรือเปลี่ยนได้) · คืนจุดทุก ~1 ม. หรือ null */
  function gameRoute(at, to) {
    let r = null;
    try { if (typeof LocalPlayer._navPath !== "function") return null; r = LocalPlayer._navPath(to.x, to.y, to.z); } catch { return null; }
    if (!r || typeof r !== "object" || r.partial === true || r.isPartial === true || r.valid === false) return null;
    const raw = Array.isArray(r) ? r : Object.values(r).find((v) => Array.isArray(v) && v.length > 1 && isPt(v[0]));
    if (!raw || raw.length < 2 || !raw.every(isPt) || flat(raw[0], at) > 400) return null;
    const out = [];
    for (let i = 1; i < raw.length && out.length < 60; i++) {
      const a = raw[i - 1], b = raw[i], n = Math.max(1, Math.ceil(flat(a, b) / 100));
      for (let k = 1; k <= n && out.length < 60; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
    }
    return out;
  }
  const bearing = (nav, from) => (trail.goal && !trail.demo ? Math.atan2(trail.goal.y - from.y, trail.goal.x - from.x) : (nav.b * Math.PI) / 180);
  /** จุดถัดไปที่คนเดินนำจะไป: ทางเดินของเกมก่อน · ไม่มี = ชี้ตามทิศ เจอกำแพงเบี่ยงข้างทีละนิด · ตันทุกทาง = ตรงไป */
  function nextNode(w, nav, at, t) {
    const G = trail.demo ? null : trail.goal;
    if (G && flat(G, w) <= STEP_CM * 1.2) { w.way = []; return { x: G.x, y: G.y, z: w.z }; } // ถึงแล้ว: ตรงเข้าหาหีบ (ตัวหีบไม่นับเป็นกำแพง)
    if (!w.way.length && t >= w.wayAt) {
      w.wayAt = t + 1000;
      const yaw = bearing(nav, at), far = { x: at.x + Math.cos(yaw) * 4000, y: at.y + Math.sin(yaw) * 4000, z: at.z };
      try { const g = ray({ ...far, z: at.z + 1500 }, { ...far, z: at.z - 3000 }); if (g && g.location) far.z = g.location.z; } catch { /* ใช้ระดับเดิม */ }
      const route = (G && flat(G, at) < 15000 ? gameRoute(at, G) : null) || gameRoute(at, far);
      if (route) {
        let best = 0; route.forEach((q, i) => { if (flat(q, w) < flat(route[best], w)) best = i; });
        if (flat(route[best], w) < 300) { w.way = route.slice(best + 1); trail.route = true; }
      }
    }
    if (w.way.length) return w.way.shift();
    const yaw = bearing(nav, w);
    try {
      for (const turn of TURNS) {
        const d = w.side ? Math.abs(turn) * w.side * (turn < 0 ? -1 : 1) : turn; // เลี้ยวข้างเดิมก่อน กันส่ายไปมา
        const n = stepTo(w, yaw + (d * Math.PI) / 180);
        if (n) { w.side = Math.sign(d); return n; }
      }
    } catch { /* ตรวจกำแพงไม่ได้ */ }
    return { x: w.x + Math.cos(yaw) * STEP_CM, y: w.y + Math.sin(yaw) * STEP_CM, z: w.z };
  }
  /** เริ่มเดินใหม่จากตัวผู้เล่น · รอยชุดเก่าค่อย ๆ จาง */
  function walkStart(nav, at, t) {
    for (const p of trail.prints) p.die = Math.min(p.die, t + FADE_MS);
    const yaw = bearing(nav, at), room = trail.goal && !trail.demo ? Math.max(0, flat(trail.goal, at) - STOP_CM - STRIDE) : Infinity;
    const lead = Math.min(room, Math.max(160, Math.min(1500, trail.speed * 0.8))); // วิ่ง / ขี่เร็ว = เริ่มไกลขึ้น จะได้ทันเห็น · ไม่เลยหีบ
    let z = at.z - 95;
    try { const g = ray({ x: at.x, y: at.y, z: at.z }, { x: at.x, y: at.y, z: at.z - 20000 }); if (g && g.location) z = g.location.z; } catch { /* ใช้ระดับเท้า */ }
    trail.walk = { x: at.x + Math.cos(yaw) * lead, y: at.y + Math.sin(yaw) * lead, z, yaw, side: 0, to: null, way: [], wayAt: 0, run: ++trail.runs, n: 0, passed: 0, next: t, full: 0 };
  }
  /** เหยียบ 1 รอย: วางตามความเอียงของพื้น */
  function stamp(t, life, gain) {
    const w = trail.walk, right = w.n % 2 === 0, k = right ? SIDE : -SIDE, c = Math.cos(w.yaw), s = Math.sin(w.yaw);
    const p = { x: w.x - s * k, y: w.y + c * k, z: w.z, c, s, sf: 0, sr: 0, right, born: t, die: t + life, gain, see: 1, run: w.run, i: w.n };
    try {
      const h = ray({ x: p.x, y: p.y, z: w.z + 150 }, { x: p.x, y: p.y, z: w.z - 400 });
      if (h && h.location && !h.startPenetrating) {
        p.z = w.z = h.location.z;
        const n = h.normal; if (isPt(n) && n.z > 0.5) { p.sf = -(n.x * c + n.y * s) / n.z; p.sr = -(-n.x * s + n.y * c) / n.z; }
      }
    } catch { /* ใช้ระดับเดิม */ }
    p.z += 2;
    trail.prints.push(p);
  }
  /** เดินหน้า 1 ก้าว · คืน false = หยุดยืน (ถึงแถวหีบแล้ว) */
  function stride(nav, at, t) {
    const w = trail.walk;
    const room = trail.goal && !trail.demo ? flat(trail.goal, w) - STOP_CM : Infinity;
    if (room < STRIDE / 2) return false;
    for (let left = Math.min(STRIDE, room), guard = 0; left > 0.5 && guard < 8; guard++) {
      if (!w.to) w.to = nextNode(w, nav, at, t);
      const d = flat(w.to, w), m = Math.min(d, left), dir = Math.atan2(w.to.y - w.y, w.to.x - w.x);
      if (d > 1) {
        w.yaw += Math.atan2(Math.sin(dir - w.yaw), Math.cos(dir - w.yaw)) * 0.5;
        w.z += ((w.to.z - w.z) * m) / d; w.x += Math.cos(dir) * m; w.y += Math.sin(dir) * m; left -= m;
      }
      if (d - m < 1) w.to = null;
    }
    const rare = !trail.demo && hunt && hunt.type === "rare";
    if (!rare || w.n % 9 < 5) stamp(t, LIFE_MS, rare ? 0.55 : 1); // หายาก: จางและขาดเป็นช่วง
    w.n++;
    return true;
  }
  function walkTick(nav, at, t) {
    let w = trail.walk;
    if (!w) { walkStart(nav, at, t); w = trail.walk; }
    // เดินผ่านรอยไหนแล้ว รอยนั้นกับรอยก่อนหน้าจางหายไล่หลัง
    let closest = flat(w, at);
    for (const p of trail.prints) { if (p.run !== w.run) continue; const d = flat(p, at); closest = Math.min(closest, d); if (d < PASS_CM) w.passed = Math.max(w.passed, p.i); }
    for (const p of trail.prints) if (p.run === w.run && p.i < w.passed) p.die = Math.min(p.die, t + FADE_MS);
    if (closest > LOST_CM || (w.full && t - w.full > HOLD_MS)) { walkStart(nav, at, t); w = trail.walk; }
    for (let guard = 0; t >= w.next && guard < 12; guard++) {
      if (w.n - w.passed >= LEAD) { w.next = t; if (!w.full) w.full = t; break; }
      if (!stride(nav, at, Math.min(t, w.next))) { w.next = t; if (!w.full) w.full = t; break; }
      w.full = 0;
      w.next += w.n - w.passed < 6 ? LAY_FAST_MS : LAY_MS;
    }
  }
  const newTrail = (ms, more) => { const t = Date.now(); return { start: t, until: t + ms, prints: [], walk: null, runs: 0, look: 0, speed: 0, was: null, goal: null, route: false, stat: null, ...more }; };
  function trailStop() { if (!trail) return; const demo = trail.demo; trail = null; if (!demo) nav = nav ? { ...nav, mode: "off" } : null; emit("tr:steps", { off: true }); }
  const navNow = () => nav;
  function trailTick() {
    if (!trail) return;
    const t = Date.now(), nav = trail.demo || navNow();
    if (t >= trail.until || (!trail.demo && (!hunt || hunt.phase !== "hunt"))) return trailStop();
    if (nav && nav.mode === "area") return trailStop();
    const at = myPos(); if (!at || !nav || nav.mode !== "point") return;
    if (trail.was && t > trail.was.t) trail.speed += (Math.min(6000, (flat(at, trail.was) * 1000) / (t - trail.was.t)) - trail.speed) * 0.2;
    trail.was = { x: at.x, y: at.y, t };
    walkTick(nav, at, t);
    trail.prints = trail.prints.filter((p) => t < p.die);
    let cam = null; try { cam = Camera.capture().position; } catch { cam = null; }
    // กำแพงบังไหม: ตรวจครั้งละไม่กี่รอย วนไปเรื่อย ๆ
    const L = trail.prints;
    if (cam) for (let i = 0; i < Math.min(4, L.length); i++) {
      const p = L[trail.look++ % L.length], q = { x: p.x, y: p.y, z: p.z + 15 };
      try { const h = ray(cam, q); p.see = h && Number.isFinite(h.distance) && h.distance < Math.hypot(q.x - cam.x, q.y - cam.y, q.z - cam.z) - 60 ? HIDDEN_A : 1; } catch { p.see = 1; }
    }
    const end = Math.min(1, (trail.until - t) / 900), r4 = (v) => Math.round(v * 1e4) / 1e4, r2 = (v) => Math.round(v * 100) / 100;
    const inView = (s) => !!s && s.x > -0.1 && s.x < 1.1 && s.y > -0.1 && s.y < 1.1, out = [];
    // กรอบตัวละครเราบนจอ: รอยที่อยู่ข้างหลังตัว (มองจากกล้อง) วาดจาง ๆ ไม่ให้ดูเหมือนแปะบนตัว
    const feet = project({ x: at.x, y: at.y, z: at.z - 95 }), head = project({ x: at.x, y: at.y, z: at.z + 70 }), me = cam ? Math.hypot(at.x - cam.x, at.y - cam.y) : 0;
    const half = feet && head ? Math.abs(feet.y - head.y) * 0.05 : 0; // จอกว้าง 16:9 → กว้างราว 1/5 ของความสูงตัว
    let seen = 0;
    for (const p of L) {
      const s = project(p); if (!inView(s)) continue;
      const d = cam ? Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) : 600, big = 1 + Math.min(0.6, Math.max(0, (d - 800) / 2000)); // ไกล = ใหญ่ขึ้นเล็กน้อย จะได้ยังมองเห็น
      const F = 30 * big * (1.2 + Math.min(0.6, d / 2500)), R = 15 * big, f = project({ x: p.x + p.c * F, y: p.y + p.s * F, z: p.z + p.sf * F }), r = project({ x: p.x - p.s * R, y: p.y + p.c * R, z: p.z + p.sr * R });
      if (!f || !r) continue;
      const a = Math.min(1, (t - p.born) / 250, (p.die - t) / FADE_MS) * p.gain * p.see * end * (half && s.y > head.y && s.y < feet.y && Math.abs(s.x - head.x) < half && Math.hypot(p.x - cam.x, p.y - cam.y) > me ? 0.4 : 1);
      seen++;
      if (a > 0.01) out.push([r4(s.x), r4(s.y), r4(f.x - s.x), r4(f.y - s.y), r4(r.x - s.x), r4(r.y - s.y), r2(a), r2(Math.exp((p.born - t) / 330)), p.right ? 1 : 0]);
    }
    trail.stat = { all: L.length, seen, dim: L.filter((p) => p.see < 1).length, route: trail.route };
    emit("tr:steps", { c: trail.color || "", p: out });
  }

  // ---------------- หีบ / ห่อบนพื้น + ปุ่ม F ----------------
  const claims = {};
  on("portkey:fClaim", (raw) => { const c = parse(raw); if (c.res && c.res !== RES) claims[c.res] = { d: Number(c.d), t: Date.now() }; });
  function scan() {
    const box = hunt && hunt.phase === "hunt" && nav && nav.close && nav.f ? nav.f : null;
    const at = (drops.length || box) && !uiBusy() ? myPos() : null;
    let best = null, what = "";
    if (at) for (const b of drops) { const d = Math.hypot(b.x - at.x, b.y - at.y); if (d <= pickCm && Math.abs(at.z - 95 - b.z) < 400 && (best === null || d < best)) { best = d; what = "drop"; } }
    if (at && box) { const d = Math.hypot(box.x - at.x, box.y - at.y); if (best === null || d < best) { best = d; what = "chest"; } }
    near = "";
    if (best !== null) {
      try { Events.emit("portkey:fClaim", { res: RES, d: best }); } catch { /* ไม่เป็นไร */ }
      if (!Object.values(claims).some((c) => Date.now() - c.t < 250 && c.d < best)) near = what;
    }
    if (near !== lastPrompt) { lastPrompt = near; emit("tr:prompt", { on: !!near, chest: near === "chest" }); }
  }
  const onF = safe("key f", () => { if (near && !uiBusy()) { const ev = near === "chest" ? "pktr:open" : "pktr:pick"; near = ""; toServer(ev); } });

  // ---------------- หิ้วห่อ = ห้ามขี่ ----------------
  function offMounts() {
    if (!carry) return;
    for (const M of mounts()) {
      let off = false; try { off = M.dismount(true) !== false; } catch { off = false; }
      if (!off) { try { M.dismount(); } catch { /* ไม่เป็นไร */ } }
      emit("tr:toast", { msg: "หิ้วห่อสมบัติอยู่ ขี่พาหนะไม่ได้", kind: "bad" });
    }
  }

  // ---------------- จากเซิร์ฟ ----------------
  let clockDemo = 0; // เสียงนาฬิกาตัวอย่างของ /treasurecheck: เดินเข้าใกล้ใน 5 วิ
  function clockTry(vol, d) { emit("tr:clock", { d, vol }); clockDemo = d < 0 ? 0 : setTimeout(() => clockTry(vol, d <= 2 ? -1 : Math.max(2, d - 8)), 500); }
  on("pktr:state", (raw) => {
    const d = parse(raw), was = hunt;
    hunt = d.hunt || null; carry = d.carry || null;
    if (!hunt || !was) nav = null;
    lockKey(!!hunt);
    if (!hunt || hunt.phase !== "hunt") { trailStop(); clipStop(); }
    emit("tr:state", { hunt, carry, house: d.house || "" });
  });
  on("pktr:nav", (raw) => { nav = parse(raw); emit("tr:nav", { mode: nav.mode, far: nav.far || "", close: !!nav.close }); });
  on("pktr:compass", (raw) => {
    const d = parse(raw), ms = Number(d.ms) || 0;
    if (ms <= 0) { trailStop(); clipStop(); emit("tr:compass", { ms: 0 }); return; }
    trail = newTrail(ms, { color: d.c, goal: d.goal && [d.goal.x, d.goal.y].every(Number.isFinite) ? { x: d.goal.x, y: d.goal.y, z: Number(d.goal.z) || 0 } : null });
    emit("tr:compass", { ms });
    if (d.book) clipStart(ms);
  });
  on("pktr:clock", (raw) => { clearTimeout(clockDemo); emit("tr:clock", parse(raw)); });
  on("pktr:drops", (raw) => { const d = parse(raw); drops = Array.isArray(d.list) ? d.list : []; pickCm = Number(d.r) || 250; });
  on("pktr:notify", (raw) => emit("tr:toast", parse(raw)));
  on("pktr:got", (raw) => emit("tr:got", parse(raw)));
  on("pktr:sound", (raw) => emit("tr:sound", parse(raw)));
  on("pktr:bite", () => emit("tr:bite", {}));
  on("pktr:poison", (raw) => emit("tr:poison", parse(raw)));
  on("pktr:watch", (raw) => {
    const W = parse(raw);
    watchUntil = Date.now() + (Number(W.ms) || 0);
    // เช็กของที่เข็มทิศใช้ แล้วบอกเซิร์ฟ (ขึ้นในแชท)
    const at = myPos(), was = keyLocked;
    if (!was) { lockKey(true); lockKey(false); }
    let ground = false, screen = false;
    if (at) {
      try { const h = World.lineTrace({ x: at.x, y: at.y, z: at.z }, { x: at.x, y: at.y, z: at.z - 1000 }, { objectTypes: ["worldStatic"] }); ground = !!(h && h.location); } catch { ground = false; }
      for (let a = 0; a < 8 && !screen; a++) screen = !!project({ x: at.x + Math.cos(a * 0.785) * 1500, y: at.y + Math.sin(a * 0.785) * 1500, z: at.z });
    }
    const played = play(BOOK.hold, { loop: true });
    if (played && !clip) setTimeout(() => { if (!clip) { try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } } }, 2000);
    // ลองแสดงรอยเท้าตรงหน้ากล้อง (ถ้ากำลังใช้เข็มทิศอยู่ ใช้รอยนั้นเลย) แล้วรายงานว่าอยู่บนจอกี่รอย
    if (!trail) {
      let b = 0; try { b = Camera.capture().rotation.yaw; } catch { b = 0; }
      trail = newTrail(DEMO_MS, { color: W.c, demo: { mode: "point", b: Number(b) || 0 } });
    }
    if (!hunt && Number(W.vol) > 0) { clearTimeout(clockDemo); clockTry(Number(W.vol), 74); }
    setTimeout(safe("report", () => toServer("pktr:report", { key: keyOk === true, clip: played, screen, ground, line: { ...((trail && trail.stat) || { all: 0, seen: 0, dim: 0, route: false }), page: view !== null && ready } })), 2000);
  });
  on("portkey:uiOpen", (v) => { otherUi = !!v && v !== "false"; otherUiAt = Date.now(); });
  on("resourceStop", (name) => {
    if (name !== RES) return;
    hunt = null; carry = null; drops = []; clearTimeout(clockDemo);
    lockKey(false); trailStop(); clipStop();
    try { Key.unbind("f", "down", onF); Key.unbind("v", "down", onV); } catch { /* ไม่เป็นไร */ }
    if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } view = null; }
  });
  on("localSpellCast", (spell) => {
    const t = Date.now();
    if (!(hunt && nav && nav.close) && t >= watchUntil) return;
    if (t - lastCast < 200) return;
    lastCast = t; toServer("pktr:cast", { spell: String(spell || "") });
  });

  setTimeout(safe("start", () => {
    try { Blips.remove("pktr:guide"); } catch { /* หมุดค้างจาก v1.5 (restart กลางเกม) ไม่มีก็ไม่เป็นไร */ }
    ensureView();
    try { Key.bind("f", "down", onF); } catch { try { Key.bind("f", onF); } catch (e) { warn("bind f", e); } }
    try { Key.bind("v", "down", onV); } catch { try { Key.bind("v", onV); } catch (e) { warn("bind v", e); } }
    setInterval(safe("trail", trailTick), 33);
    setInterval(safe("scan", scan), 100);
    setInterval(safe("walk", () => { const p = clip && myPos(); if (p && Math.hypot(p.x - clip.from.x, p.y - clip.from.y) > 40) clipStop(); }), 100);
    setInterval(safe("mounts", offMounts), 500);
    toServer("pktr:hello");
  }), 3000);
 } catch (e) { console.warn("[Portkey_Treasure] client off:", e && e.message ? e.message : e); }
})();
