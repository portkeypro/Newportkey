// =====================================================================
// Portkey_Treasure (ฝั่งผู้เล่น)  v1.5.0
// - v1.5.0 เส้นนำทาง = Charmed Compass ตัวจริงของเกม (Blips.startGuide ของ ArcaneMP 1.19+) · ใช้ไม่ได้ / เกิน 3 วิยังไม่ขึ้น = เส้นที่วาดเอง
// - v1.4.1 วาดเส้นเองเสมอ · ช่วงหลังกำแพงยังเห็นครึ่งหนึ่ง · /treasurecheck ลองแสดงเส้นตรงหน้า 5 วิ
// - v1.4.0 หีบแบบไม่ใช้คาถา: ป้าย "F เปิดหีบ" ใช้ปุ่ม F ร่วมกับห่อสมบัติ (ใกล้สุดได้ก่อน)
// - v1.3.0 ถ้าแอดมินเลือกเอฟเฟกต์ของเกมไว้: ส่งจุดตามทางให้เซิร์ฟวางเสริม
// - v1.2.0 สายละอองทองแบบในเกม: ลอยเลาะพื้น เลี่ยงกำแพง / สิ่งกีดขวางใกล้ ๆ · ช่วงที่กำแพงบังจะจางหาย
// - v1.1.0 เข็มทิศเวทมนตร์ (แบบ Charmed Compass): กด V → ท่าเปิดหนังสือของเกม + เส้นแสงทองลอยไปทางหีบ
//   เส้นวาดบน ui/hud.html (ไม่รับเมาส์ เดินได้) จากจุดในโลกตามพื้น · เห็นคนเดียว · ระหว่างล่าอยู่ ปุ่ม V ของเกมถูกปิดไว้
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
  const STEP_CM = 250, STEPS = 10, HIDDEN_A = 0.5, DEMO_MS = 5000, SUB = 4, PATH_MS = 250, TURNS = [0, 25, -25, 50, -50, 75, -75, 100, -100];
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

  // ---------------- ท่าเปิดหนังสือ: หยิบ → ถือ → เก็บ · ออกเดิน = เลิกท่า (เส้นยังอยู่) ----------------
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

  // ---------------- Charmed Compass ของเกม ----------------
  // เกมพาไปได้เฉพาะหมุดบนแผนที่: วางหมุดชั่วคราวเฉพาะตอนนำทาง แล้วเอาออก
  const GUIDE_KEY = "pktr:guide", GUIDE_PATH_MS = 10000, GUIDE_WAIT_MS = 3000;
  let guide = null; // { t, ms, goal, active, done }
  function guideStop() {
    if (!guide) return;
    guide = null;
    try { Blips.stopGuide(); } catch { /* จบไปแล้ว */ }
    try { if (Blips.route() === GUIDE_KEY) Blips.clearRoute(); } catch { /* ไม่เป็นไร */ }
    try { Blips.remove(GUIDE_KEY); } catch { /* ไม่เป็นไร */ }
  }
  /** คืน "" = สั่งแล้ว · "old" = เกมไม่มีคำสั่งนี้ · "refused" = เกมไม่รับ */
  function guideStart(goal, ms, done) {
    guideStop();
    if (typeof Blips === "undefined" || !Blips || typeof Blips.startGuide !== "function") return "old";
    guide = { t: Date.now(), ms, goal, active: 0, done: done || null };
    let ok = false;
    try { ok = Blips.setMarker(GUIDE_KEY, goal.x, goal.y, goal.z, undefined, "Treasure", false, false) !== false && Blips.setRoute(GUIDE_KEY, "Treasure") === true && Blips.startGuide({ duration: Math.max(1, Math.round(ms / 1000)) }) === true; }
    catch (e) { ok = false; warn("charmed compass", e); }
    if (!ok) { guideStop(); return "refused"; }
    return "";
  }
  function guideTick() {
    if (!guide) return;
    const t = Date.now(), G = guide; let on2 = false;
    try { on2 = Blips.isGuideActive() === true; } catch { on2 = false; }
    if (on2 && !G.active) { G.active = t; if (G.done) G.done("ok", (t - G.t) / 1000); }
    const at = myPos(), here = at && G.goal.r > 0 && Math.hypot(at.x - G.goal.x, at.y - G.goal.y) <= G.goal.r;
    const over = G.active ? !on2 || t - G.active > G.ms + 1500 : t - G.t > GUIDE_PATH_MS + 1000;
    if (!over && !here) return;
    if (!G.active && G.done) G.done("nopath", 0);
    guideStop();
  }
  /** เส้นของเกมขึ้นแล้ว หรือกำลังรอเกมหาทาง = ยังไม่ต้องวาดเอง */
  const guideCovers = () => !!guide && (guide.active > 0 || Date.now() - guide.t < GUIDE_WAIT_MS);

  // ---------------- เส้นแสงทอง (วาดเอง: สำรอง + ละอองตอนใกล้หีบ) ----------------
  let trail = null; // { start, until, yaw, nodes: [{ x, y, z, a }], goal: [...], pathAt }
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
    return ray({ x: n.x, y: n.y, z: n.z + 110 }, { x, y, z: z + 110 }) ? null : { x, y, z };
  }
  /** ทางไปหาหีบ: ชี้ตามทิศ · เจอกำแพง = เบี่ยงข้างทีละนิดแล้ววกกลับ · ตันทุกทาง = ชี้ตรง */
  function findPath(at, goal, cam) {
    const out = [{ x: at.x, y: at.y, z: at.z - 95, a: 1 }];
    let side = 0;
    for (let i = 0; i < STEPS; i++) {
      const n = out[out.length - 1]; let next = null;
      try {
        for (const turn of TURNS) {
          const d = side ? Math.abs(turn) * side * (turn < 0 ? -1 : 1) : turn; // เลี้ยวข้างเดิมก่อน กันส่ายไปมา
          next = stepTo(n, goal + (d * Math.PI) / 180);
          if (next) { side = Math.sign(d); break; }
        }
      } catch { next = null; }
      if (!next) next = { x: n.x + Math.cos(goal) * STEP_CM, y: n.y + Math.sin(goal) * STEP_CM, z: n.z };
      next.a = 1;
      if (cam) { try { const p = { x: next.x, y: next.y, z: next.z + 90 }, h = ray(cam, p); if (h && Number.isFinite(h.distance) && h.distance < Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) - 60) next.a = HIDDEN_A; } catch { /* ถือว่าเห็น */ } }
      out.push(next);
    }
    return out;
  }
  function trailStop() { if (!trail) return; const demo = trail.demo; trail = null; if (!demo) nav = nav ? { ...nav, mode: "off" } : null; emit("tr:trail", { off: true }); }
  /** เอฟเฟกต์ของเกม: ส่งจุดให้เซิร์ฟวาง · ส่งใหม่เมื่อเดินไปไกล หรือเข้าใกล้หีบ */
  function gamePath(at, pts) {
    const t = Date.now(), s = trail.sent;
    if (s && (t - s.t < 1500 || (s.mode === nav.mode && Math.hypot(at.x - s.x, at.y - s.y) < 800))) return;
    trail.sent = { t, x: at.x, y: at.y, mode: nav.mode };
    toServer("pktr:path", { pts: pts().map((q) => q.map(Math.round)) });
  }
  const navNow = () => nav;
  function trailTick() {
    if (!trail) return;
    const t = Date.now();
    const nav = trail.demo || navNow();
    if (t >= trail.until || (!trail.demo && (!hunt || hunt.phase !== "hunt"))) return trailStop();
    if (nav && nav.mode === "area") return trailStop();
    if (nav && nav.mode === "point" && guideCovers()) { if (trail.shown) { trail.shown = false; emit("tr:trail", { off: true }); } return; }
    trail.shown = true;
    const at = myPos(); if (!at || !nav || (nav.mode !== "point" && nav.mode !== "spin")) return;
    const age = (t - trail.start) / 1000, fade = Math.min(1, age / 0.4, (trail.until - t) / 900);
    let cam = null; try { cam = Camera.capture().position; } catch { cam = null; }
    const size = (p) => { const d = cam ? Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) : 600; return Math.round(Math.max(0.15, Math.min(1.6, 500 / Math.max(120, d))) * 100) / 100; };
    const pt = (p) => { const s = project(p); return s && s.x > -0.5 && s.x < 1.5 && s.y > -0.5 && s.y < 1.5 ? [Math.round(s.x * 1e4) / 1e4, Math.round(s.y * 1e4) / 1e4, size(p)] : null; };
    const pts = [];
    if (trail.game && nav.mode === "spin") gamePath(at, () => [0, 1, 2, 3, 4, 5].map((i) => [at.x + Math.cos(i * 1.05) * 260, at.y + Math.sin(i * 1.05) * 260, at.z]));
    if (nav.mode === "spin") {
      // ใกล้หีบ: ละอองทองวนรอบตัว ไม่บอกทิศ
      for (let i = 0; i < 26; i++) { const a = i * 2.4 + age * (0.5 + (i % 3) * 0.25), d = 90 + ((i * 53) % 260); pts.push(pt({ x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d, z: at.z - 60 + ((i * 37) % 170) + Math.sin(age * 2 + i) * 15 })); }
      emit("tr:trail", { dust: true, a: fade, pts });
      return;
    }
    const goal = (nav.b * Math.PI) / 180;
    if (trail.game) gamePath(at, () => findPath(at, goal, null).slice(1).map((n) => [n.x, n.y, n.z + 95]));
    if (trail.yaw === null) trail.yaw = goal;
    trail.yaw += Math.atan2(Math.sin(goal - trail.yaw), Math.cos(goal - trail.yaw)) * 0.12; // เส้นเลี้ยวนุ่ม ๆ
    if (t - trail.pathAt >= PATH_MS) { trail.pathAt = t; trail.goal = findPath(at, trail.yaw, cam); if (!trail.nodes) trail.nodes = trail.goal.map((n) => ({ ...n })); }
    trail.nodes.forEach((n, i) => { const g = i ? trail.goal[i] : { x: at.x, y: at.y, z: at.z - 95, a: 1 }, k = i ? 0.18 : 1; for (const f of ["x", "y", "z", "a"]) n[f] += (g[f] - n[f]) * k; });
    const N = trail.nodes, last = N.length - 1, reach = Math.min(last, 0.8 + age * 8);
    // เส้นโค้งผ่านทุกจุด (Catmull-Rom) + พลิ้วซ้ายขวาขึ้นลง
    const cr = (a, b, c, d, k) => 0.5 * (2 * b + (c - a) * k + (2 * a - 5 * b + 4 * c - d) * k * k + (3 * b - a - 3 * c + d) * k * k * k);
    for (let u = 0; u <= reach + 1e-6; u += 1 / SUB) {
      const i = Math.min(last - 1, Math.floor(u)), k = u - i, q = [N[Math.max(0, i - 1)], N[i], N[i + 1], N[Math.min(last, i + 2)]], v = (f) => cr(q[0][f], q[1][f], q[2][f], q[3][f], k);
      const grow = Math.min(1, u / 1.6), dx = q[2].x - q[1].x, dy = q[2].y - q[1].y, len = Math.hypot(dx, dy) || 1, side = Math.sin(u * 0.95 - age * 2.6) * 26 * grow;
      const s = pt({ x: v("x") - (dy / len) * side, y: v("y") + (dx / len) * side, z: v("z") + 95 + Math.sin(u * 1.3 - age * 2.1) * 20 * grow });
      if (s) s.push(Math.round((q[1].a + (q[2].a - q[1].a) * k) * 100) / 100);
      pts.push(s);
    }
    trail.stat = { all: pts.length, seen: pts.filter((q) => q && q[0] >= 0 && q[0] <= 1 && q[1] >= 0 && q[1] <= 1).length, dim: pts.filter((q) => q && q[3] < 0.9).length };
    emit("tr:trail", { a: fade, pts });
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
      emit("tr:toast", { msg: "หิ้วห่อสมบัติอยู่ ขี่ไม่ได้", kind: "bad" });
    }
  }

  // ---------------- จากเซิร์ฟ ----------------
  on("pktr:state", (raw) => {
    const d = parse(raw), was = hunt;
    hunt = d.hunt || null; carry = d.carry || null;
    if (!hunt || !was) nav = null;
    lockKey(!!hunt);
    if (!hunt || hunt.phase !== "hunt") { trailStop(); clipStop(); guideStop(); }
    emit("tr:state", { hunt, carry });
  });
  on("pktr:nav", (raw) => { nav = parse(raw); emit("tr:nav", { mode: nav.mode, far: nav.far || "", close: !!nav.close }); });
  on("pktr:compass", (raw) => {
    const d = parse(raw), ms = Number(d.ms) || 0, t = Date.now();
    guideStop();
    if (ms <= 0) { trailStop(); clipStop(); emit("tr:compass", { ms: 0 }); return; }
    trail = { start: t, until: t + ms, yaw: null, nodes: null, goal: null, pathAt: 0, game: d.game === true, sent: null };
    if (d.goal && [d.goal.x, d.goal.y, d.goal.z].every(Number.isFinite)) guideStart(d.goal, ms);
    emit("tr:compass", { ms });
    if (d.book) clipStart(ms);
  });
  on("pktr:drops", (raw) => { const d = parse(raw); drops = Array.isArray(d.list) ? d.list : []; pickCm = Number(d.r) || 250; });
  on("pktr:notify", (raw) => emit("tr:toast", parse(raw)));
  on("pktr:got", (raw) => emit("tr:got", parse(raw)));
  on("pktr:sound", (raw) => emit("tr:sound", parse(raw)));
  on("pktr:bite", () => emit("tr:bite", {}));
  on("pktr:poison", (raw) => emit("tr:poison", parse(raw)));
  on("pktr:watch", (raw) => {
    watchUntil = Date.now() + (Number(parse(raw).ms) || 0);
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
    // ลองแสดงเส้นตรงหน้ากล้อง (ถ้ากำลังใช้เข็มทิศอยู่ ใช้เส้นนั้นเลย) แล้วรายงานว่าอยู่บนจอกี่จุด
    if (!trail) {
      let b = 0; try { b = Camera.capture().rotation.yaw; } catch { b = 0; }
      const t = Date.now();
      trail = { start: t, until: t + DEMO_MS, yaw: null, nodes: null, goal: null, pathAt: 0, game: false, sent: null, demo: { mode: "point", b: Number(b) || 0 } };
      if (at && !guide) {
        const tell = (g, sec) => toServer("pktr:report", { guide: g, sec }), r = ((Number(b) || 0) * Math.PI) / 180;
        const bad = guideStart({ x: at.x + Math.cos(r) * 6000, y: at.y + Math.sin(r) * 6000, z: at.z, r: 0 }, 8000, tell);
        if (bad) tell(bad, 0);
      }
    }
    setTimeout(safe("report", () => toServer("pktr:report", { key: keyOk === true, clip: played, screen, ground, line: { ...((trail && trail.stat) || { all: 0, seen: 0, dim: 0 }), page: view !== null && ready } })), 2000);
  });
  on("portkey:uiOpen", (v) => { otherUi = !!v && v !== "false"; otherUiAt = Date.now(); });
  on("resourceStop", (name) => {
    if (name !== RES) return;
    hunt = null; carry = null; drops = [];
    lockKey(false); trailStop(); clipStop(); guideStop();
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
    ensureView();
    try { Key.bind("f", "down", onF); } catch { try { Key.bind("f", onF); } catch (e) { warn("bind f", e); } }
    try { Key.bind("v", "down", onV); } catch { try { Key.bind("v", onV); } catch (e) { warn("bind v", e); } }
    setInterval(safe("trail", trailTick), 33);
    setInterval(safe("guide", guideTick), 200);
    setInterval(safe("scan", scan), 100);
    setInterval(safe("walk", () => { const p = clip && myPos(); if (p && Math.hypot(p.x - clip.from.x, p.y - clip.from.y) > 40) clipStop(); }), 100);
    setInterval(safe("mounts", offMounts), 500);
    toServer("pktr:hello");
  }), 3000);
 } catch (e) { console.warn("[Portkey_Treasure] client off:", e && e.message ? e.message : e); }
})();
