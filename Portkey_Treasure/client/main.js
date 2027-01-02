// =====================================================================
// Portkey_Treasure (ฝั่งผู้เล่น)  v1.6.2
// - v1.6.2 รอยเท้าหาทางเดินทั้งบริเวณก่อนวาง (planner) อ้อมกำแพง / ตึก / ซอกตัน ไม่ทะลุ · รอยหลังกำแพงซ่อนสนิท · ไปไม่ถึง = หยุดหน้าสิ่งกีดขวางและบอก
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
  const DEMO_MS = 5000;
  // หาทาง: ก้าวตรวจ / ตาราง (ซม.) · ไกลสุดต่อครั้ง · จำนวนช่องที่ค้น · เส้นตรวจต่อรอบ (33 มิลลิวินาที)
  const STEP_CM = 120, GRIDS = [200, 100], AHEAD_CM = 4500, MAX_CELLS = 1200, RAYS_PER_TICK = 260, FLOOR_CM = 300, BODY_CM = 30, MAZE_MS = 60000;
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
    try { Web.on(id, "tr:gsnd", (raw) => { try { Events.emit("portkey:gsnd", typeof raw === "string" ? raw : JSON.stringify(raw || {})); } catch { /* ไม่มี Portkey_Effects */ } }); } catch (e) { warn("Web.on gsnd", e); }
    setTimeout(() => flush(id), 2000); // สำรอง: สัญญาณ ready มาไม่ถึง
  }
  // แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
  const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
  const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
  const tell = (ev, d) => { if (!note({ ev, d })) emit(ev, d); };
  function emit(ev, d) {
    ensureView();
    if (view !== null && ready) { try { Web.emit(view, ev, d); } catch { /* ไม่เป็นไร */ } }
    else { queue.push([ev, d]); if (queue.length > 30) queue.shift(); }
  }

  // เรื่องที่หน้าของระบบนี้ต้องรู้ด้วย (เสียงนาฬิกา / ม่านพิษ): ส่งทั้งสองที่ แล้วซ่อนภาพเดิม
  let extOn = null;
  const both = (ev, d) => { const c = note({ ev, d }); if (c !== extOn) { extOn = c; emit("pk:ext", { on: c }); } emit(ev, d); };
  // กด H = ซ่อนของบนจอ ยกเว้นม่านพิษ
  on("portkey:hudHide", (raw) => emit("pk:hud", { hide: raw === true || raw === "true" }));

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
  const isPt = (q) => !!q && [q.x, q.y, q.z].every(Number.isFinite);
  const flat = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  // ---------------- หาทางเดิน (แบ่งทำทีละนิด ไม่ให้เกมกระตุก) ----------------
  let rays = 0, chest = null; // เส้นตรวจที่ใช้ไปในรอบนี้ · จุดหีบของแผนที่กำลังทำ
  const probe = (a, b) => { rays++; return ray(a, b); };
  /** เดินจาก n ไปจุด x,y ได้ไหม · คืน { x, y, z, pen } (pen = ของเตี้ยต้องปีน / ตกจากที่สูง / ไม่เห็นพื้น) หรือ null = กำแพง */
  function edge(n, x, y, first) {
    const g = probe({ x, y, z: n.z + 220 }, { x, y, z: n.z - 700 });
    if (g && g.startPenetrating) return null;
    const seen = !!(g && g.location), z = seen ? g.location.z : n.z;
    // first = จุดเริ่ม: ยืนชิดของจนเส้นเริ่มอยู่ข้างใน ไม่นับว่าติด
    const d = Math.hypot(x - n.x, y - n.y) || 1, sx = (-(y - n.y) / d) * BODY_CM, sy = ((x - n.x) / d) * BODY_CM;
    const hit = (up, k) => { const h = probe({ x: n.x + sx * k, y: n.y + sy * k, z: n.z + up }, { x: x + sx * k, y: y + sy * k, z: z + up });
      if (!h || (first && h.startPenetrating)) return false;
      if (chest && h.location && flat(h.location, chest) < (k ? 60 : 25)) { hug = true; return false; } // หีบวางชิดกำแพง
      return true;
    };
    let pen = seen ? (n.z - z > 300 ? 1000 : 0) : 1500, low = false, hug = false;
    for (const k of first ? [0] : [-1, 1]) if (hit(110, k)) { if (hit(210, k)) return null; low = true; } // กว้างเท่าตัวคน: ไม่เฉียดกำแพง
    if (hug && !first && hit(110, 0)) { if (hit(210, 0)) return null; low = true; }
    if (low) pen += 600; else if (hit(40, 0)) pen += 150;
    return { x, y, z, pen };
  }
  /** เดินตรงจาก a ไป b · คืน { pts, clear } (clear = ถึงโดยไม่มีอะไรขวางเลย) */
  function* line(a, b, first) {
    const n = Math.max(1, Math.ceil(flat(a, b) / STEP_CM)), pts = []; let at = a;
    for (let i = 1; i <= n; i++) {
      const q = edge(at, a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, first && i === 1);
      if (!q || q.pen) return { pts, clear: false };
      pts.push(q); at = q; yield;
    }
    return { pts, clear: true };
  }
  /** ค้นทางบนตาราง (A*) จาก S ไป T · คืน { path, end: goal | more | stuck } · more = คืบหน้าพอแล้ว หาต่อทีหลัง */
  function* search(S, T, C, maze) {
    const heapV = [], heapF = [];
    const push = (v, f) => { let i = heapV.length; heapV.push(v); heapF.push(f); while (i) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapV[i] = heapV[p]; heapF[i] = heapF[p]; i = p; } heapV[i] = v; heapF[i] = f; };
    const pop = () => { const top = heapV[0], v = heapV.pop(), f = heapF.pop(), n = heapV.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && heapF[c + 1] < heapF[c]) c++; if (heapF[c] >= f) break; heapV[i] = heapV[c]; heapF[i] = heapF[c]; i = c; } heapV[i] = v; heapF[i] = f; } return top; };
    const h = (x, y, z) => { const dx = Math.abs(x - T.x), dy = Math.abs(y - T.y); return Math.max(dx, dy) + 0.4142 * Math.min(dx, dy) + (T.loose ? 0 : Math.max(0, Math.abs(z - T.z) - FLOOR_CM)); };
    const key = (ix, iy, z) => `${ix},${iy},${Math.round(z / 200)}`, best = new Map(), h0 = h(S.x, S.y, S.z);
    const add = (from, q, ix, iy, cost) => { const k = key(ix, iy, q.z), g = from.g + cost + q.pen, o = best.get(k); if (o && o.g <= g) return; const v = { x: q.x, y: q.y, z: q.z, ix, iy, k, g, from }; best.set(k, v); push(v, g + 1.05 * h(q.x, q.y, q.z)); };
    const root = { ...S, g: 0, from: null }, bx = Math.floor((S.x - T.x) / C), by = Math.floor((S.y - T.y) / C);
    for (let ix = bx - 1; ix <= bx + 2; ix++) for (let iy = by - 1; iy <= by + 2; iy++) { const x = T.x + ix * C, y = T.y + iy * C, d = Math.hypot(x - S.x, y - S.y); if (d > C * 1.5) continue; const q = edge(S, x, y, true); if (q) add(root, q, ix, iy, d); yield; }
    const done = new Set(); let near = root, nearH = h0, end = "stuck";
    while (heapV.length && done.size < MAX_CELLS) {
      const v = pop(); if (done.has(v.k)) continue; done.add(v.k);
      const hv = h(v.x, v.y, v.z); if (hv < nearH) { near = v; nearH = hv; }
      if (!v.ix && !v.iy && (T.loose || Math.abs(v.z - T.z) < FLOOR_CM)) { near = v; end = "goal"; break; }
      if (hv <= h0 - AHEAD_CM) { near = v; end = "more"; break; }
      let out = maze.get(C + v.k);
      if (!out) {
        out = [];
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (dx || dy) {
          // ช่องข้าง ๆ เคยตรวจเส้นเดียวกันจากอีกฝั่งแล้ว = ใช้ผลนั้น
          const back = maze.get(`${C}${key(v.ix + dx, v.iy + dy, v.z)}`), b = back && back.find((o) => o[1] === -dx && o[2] === -dy);
          if (back && !b) continue;
          const q = b && Math.abs(b[0].z - v.z) < 60 ? { ...b[3], pen: b[0].pen } : edge(v, T.x + (v.ix + dx) * C, T.y + (v.iy + dy) * C);
          if (q) out.push([q, dx, dy, { x: v.x, y: v.y, z: v.z }]); yield;
        }
        maze.set(C + v.k, out);
      }
      for (const [q, dx, dy] of out) add(v, q, v.ix + dx, v.iy + dy, dx && dy ? C * 1.4142 : C);
    }
    const path = []; for (let v = near; v; v = v.from) path.unshift(v);
    return { path, end };
  }
  /** ดึงทางให้ตรง: ข้ามจุดที่เดินตรงถึงกันได้ */
  function* smooth(path) {
    const out = []; let i = 0;
    while (i < path.length - 1) {
      let j = i + 1, got = null;
      for (let step = Math.min(16, path.length - 1 - i); step > 1; step = step >> 1) { const L = yield* line(path[i], path[i + step], !i); if (L.clear) { j = i + step; got = L.pts; break; } }
      if (got) out.push(...got); else out.push({ x: path[j].x, y: path[j].y, z: path[j].z });
      i = j;
    }
    return out;
  }
  /** ทางเดินของเกม (คำสั่งทดสอบของ ArcaneMP อาจไม่มีหรือเปลี่ยนได้) · ใช้เมื่อไปถึงปลายทางจริงและไม่ทะลุกำแพงเท่านั้น */
  function* gameRoute(S, T) {
    let r = null; const to = { x: T.x, y: T.y, z: T.z + 95 };
    try { if (typeof LocalPlayer._navPath !== "function") return null; r = LocalPlayer._navPath(to.x, to.y, to.z); } catch { return null; }
    if (!r || typeof r !== "object" || r.partial === true || r.isPartial === true || r.valid === false) return null;
    const raw = Array.isArray(r) ? r : Object.values(r).find((v) => Array.isArray(v) && v.length > 1 && isPt(v[0]));
    if (!raw || raw.length < 2 || !raw.every(isPt)) return null;
    const last = raw[raw.length - 1]; if (flat(last, to) > 200 || Math.abs(last.z - to.z) > FLOOR_CM) return null;
    const all = [];
    for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], n = Math.max(1, Math.ceil(flat(a, b) / STEP_CM)); for (let k = i > 1 ? 1 : 0; k <= n; k++) all.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n }); }
    let from = 0; all.forEach((q, i) => { if (flat(q, S) < flat(all[from], S)) from = i; });
    if (flat(all[from], S) > 300) return null;
    const pts = []; let at = S;
    for (const q of all.slice(from + 1)) { if (flat(q, at) < 30) continue; const e = edge(at, q.x, q.y, !pts.length); if (!e) return null; pts.push(e); at = e; if (pts.length >= 60) return { pts, end: "more" }; yield; }
    return { pts, end: "goal" };
  }
  /** วางแผนจาก S ไป T: ทางของเกม → เดินตรง → ค้นทางอ้อม (ตารางหยาบ แล้วละเอียด) → ไปให้ใกล้ที่สุดแล้วหยุด */
  function* planner(S, T, maze) {
    const d = flat(S, T);
    if (!T.loose && d < 15000) { const r = yield* gameRoute(S, T); if (r) return { ...r, by: "game" }; }
    const k = Math.min(1, AHEAD_CM / Math.max(1, d)), L = yield* line(S, { x: S.x + (T.x - S.x) * k, y: S.y + (T.y - S.y) * k }, true);
    const z = L.pts.length ? L.pts[L.pts.length - 1].z : S.z;
    if (L.clear && (k < 1 || T.loose || Math.abs(z - T.z) < FLOOR_CM)) return { pts: L.pts, end: k < 1 ? "more" : "goal", by: "own" };
    let R = null;
    for (const C of GRIDS) { const r = yield* search(S, T, C, maze); if (!R || r.end !== "stuck") R = r; if (R.end !== "stuck") break; }
    return { pts: yield* smooth(R.path), end: R.end, by: "own" };
  }
  let maze = null; // ผลตรวจกำแพงที่จำไว้ต่อหีบ (กด V ใหม่ไม่ต้องค้นซ้ำ)
  function mazeOf(T, t) {
    const k = `${Math.round(T.x)},${Math.round(T.y)},${Math.round(T.z)}`;
    if (!maze || maze.k !== k || t - maze.t > MAZE_MS || maze.m.size > 20000) maze = { k, t, m: new Map() };
    return maze.m;
  }
  /** หีบ หรือจุดตรงหน้า 40 ม. (ลองแสดง / ยังไม่รู้จุด) · z = ระดับพื้น */
  function target(nav, at) {
    if (trail.goal && !trail.demo) return { x: trail.goal.x, y: trail.goal.y, z: trail.goal.z - 95 };
    const b = (nav.b * Math.PI) / 180;
    return { x: at.x + Math.cos(b) * 4000, y: at.y + Math.sin(b) * 4000, z: at.z - 95, loose: true };
  }
  function plan(w, from, t) { w.plan = planner(from, w.T, mazeOf(w.T, t)); }
  /** ทำแผนต่ออีกนิด · เสร็จแล้วต่อท้ายทางเดิน */
  function planTick(w) {
    if (!w.plan) return;
    rays = 0; chest = w.T.loose ? null : w.T; const t0 = Date.now(); let r = null;
    try { do r = w.plan.next(); while (!r.done && rays < RAYS_PER_TICK && Date.now() - t0 < 5); } catch { r = null; }
    if (r && !r.done) return;
    w.plan = null;
    const R = r ? r.value : { pts: Array.from({ length: 33 }, (_, i) => ({ x: w.tail.x + ((w.T.x - w.tail.x) * (i + 1)) / 33, y: w.tail.y + ((w.T.y - w.tail.y) * (i + 1)) / 33, z: w.tail.z })), end: "goal", by: "own" }; // ตรวจกำแพงไม่ได้เลย = ชี้ตรง
    if (!w.route && !trail.route) trail.route = R.end === "stuck" ? "stuck" : R.by;
    w.route = R.by; let pts = R.pts;
    if (R.end === "goal" && !w.T.loose) { // หยุดหน้าหีบ
      while (pts.length && flat(pts[pts.length - 1], w.T) < STOP_CM) { const q = pts[pts.length - 1], p = pts.length > 1 ? pts[pts.length - 2] : w.tail, dp = flat(p, w.T); pts = pts.slice(0, -1); if (dp > STOP_CM) { const m = (dp - STOP_CM) / dp; pts.push({ x: p.x + (w.T.x - p.x) * m, y: p.y + (w.T.y - p.y) * m, z: p.z + (q.z - p.z) * m }); break; } }
    }
    if (!w.way.length && !w.n) { let sum = 0, a = w.tail; for (const q of pts) { sum += flat(a, q); a = q; } w.skip = Math.min(w.skip, sum * 0.4); }
    w.way.push(...pts); if (pts.length) w.tail = pts[pts.length - 1];
    if (R.end !== "more" || !pts.length) w.end = true;
    if (R.end === "stuck" && !trail.demo && !trail.told) { trail.told = true; tell("tr:toast", { msg: "มีสิ่งกีดขวาง ลองหาทางเข้าอื่น", kind: "warn" }); }
  }
  /** เริ่มเดินใหม่จากเท้าผู้เล่น · รอยชุดเก่าค่อย ๆ จาง */
  function walkStart(nav, at, t) {
    for (const p of trail.prints) p.die = Math.min(p.die, t + FADE_MS);
    let z = at.z - 95;
    try { const g = ray({ x: at.x, y: at.y, z: at.z }, { x: at.x, y: at.y, z: at.z - 20000 }); if (g && g.location) z = g.location.z; } catch { /* ใช้ระดับเท้า */ }
    const w = { x: at.x, y: at.y, z, yaw: null, T: target(nav, at), way: [], tail: { x: at.x, y: at.y, z }, plan: null, end: false, route: "",
      skip: Math.max(100, Math.min(1500, trail.speed * 0.8)), // วิ่ง / ขี่เร็ว = เริ่มไกลขึ้นตามทาง จะได้ทันเห็น
      run: ++trail.runs, n: 0, passed: 0, next: t, full: 0 };
    trail.walk = w; plan(w, w.tail, t);
  }
  /** เหยียบ 1 รอย: วางตามความเอียงของพื้น */
  function stamp(t, life, gain) {
    const w = trail.walk, right = w.n % 2 === 0, k = right ? SIDE : -SIDE, c = Math.cos(w.yaw), s = Math.sin(w.yaw);
    const p = { x: w.x - s * k, y: w.y + c * k, z: w.z, c, s, sf: 0, sr: 0, right, born: t, die: t + life, gain, see: null, run: w.run, i: w.n };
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
  /** เดินหน้าตามทางนี้ dist ซม. · คืน false = หมดทาง */
  function advance(w, dist) {
    let left = dist;
    while (left > 0.5 && w.way.length) {
      const to = w.way[0], d = flat(to, w), m = Math.min(d, left);
      if (d > 1) { const dir = Math.atan2(to.y - w.y, to.x - w.x); w.yaw = w.yaw === null ? dir : w.yaw + Math.atan2(Math.sin(dir - w.yaw), Math.cos(dir - w.yaw)) * 0.6; w.z += ((to.z - w.z) * m) / d; w.x += Math.cos(dir) * m; w.y += Math.sin(dir) * m; left -= m; }
      if (d - m < 1) w.way.shift();
    }
    return left < dist * 0.5;
  }
  /** เหยียบก้าวต่อไป · คืน false = หยุดยืน (ถึงแล้ว ตัน หรือรอหาทาง) */
  function stride(at, t) {
    const w = trail.walk;
    if (w.skip > 0 && w.way.length) { const k = w.skip; w.skip = 0; advance(w, k); w.yaw = null; }
    if (!w.way.length || !advance(w, STRIDE)) return false;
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
    if ((closest > LOST_CM + w.skip) || (w.full && t - w.full > HOLD_MS)) { walkStart(nav, at, t); w = trail.walk; }
    if (!w.plan && !w.end && w.way.length < 12) plan(w, w.tail, t); // ใกล้หมดทาง: หาต่อจากปลายทางเดิม
    planTick(w);
    for (let guard = 0; t >= w.next && guard < 12; guard++) {
      const lead = w.n - w.passed >= LEAD;
      if (lead || !stride(at, Math.min(t, w.next))) { w.next = t; if (!w.full && (lead || w.end)) w.full = t; break; }
      w.full = 0;
      w.next += w.n - w.passed < 6 ? LAY_FAST_MS : LAY_MS;
    }
  }
  const newTrail = (ms, more) => { const t = Date.now(); return { start: t, until: t + ms, prints: [], walk: null, runs: 0, look: 0, speed: 0, was: null, goal: null, told: false, route: "", stat: null, ...more }; };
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
    // กำแพงบังไหม: รอยใหม่ตรวจทันที ที่เหลือวนตรวจครั้งละไม่กี่รอย · บังทั้งพื้นและเหนือพื้น 60 ซม. = ซ่อนสนิท (เนินเตี้ยไม่นับ)
    const L = trail.prints;
    const hidden = (p, up) => { const q = { x: p.x, y: p.y, z: p.z + up }, h = ray(cam, q); return !!h && Number.isFinite(h.distance) && h.distance < Math.hypot(q.x - cam.x, q.y - cam.y, q.z - cam.z) - 60; };
    const look = (p) => { try { p.see = hidden(p, 15) && hidden(p, 60) ? 0 : 1; } catch { p.see = 1; } };
    if (cam) { for (const p of L) if (p.see === null) look(p); for (let i = 0; i < Math.min(6, L.length); i++) look(L[trail.look++ % L.length]); }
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
      const a = Math.min(1, (t - p.born) / 250, (p.die - t) / FADE_MS) * p.gain * (p.see === 0 ? 0 : 1) * end * (half && s.y > head.y && s.y < feet.y && Math.abs(s.x - head.x) < half && Math.hypot(p.x - cam.x, p.y - cam.y) > me ? 0.4 : 1);
      seen++;
      if (a > 0.01) out.push([r4(s.x), r4(s.y), r4(f.x - s.x), r4(f.y - s.y), r4(r.x - s.x), r4(r.y - s.y), r2(a), r2(Math.exp((p.born - t) / 330)), p.right ? 1 : 0]);
    }
    trail.stat = { all: L.length, seen, dim: L.filter((p) => p.see === 0).length, route: trail.route };
    emit("tr:steps", { c: trail.color || "", p: out });
  }

  // ---------------- หีบ / ห่อบนพื้น + ปุ่ม F ----------------
  const claims = {};
  on("portkey:fClaim", (raw) => { const c = parse(raw); if (c.res && c.res !== RES) claims[c.res] = { d: Number(c.d), t: Date.now() }; });
  // ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+ หน้า "ป้าย F"): ตัวกลางวาดป้ายและรับปุ่ม แล้วส่ง portkey:fPress กลับมา · ไม่มี = ป้ายและปุ่มเดิม
  let fpOn = false;
  const fpHub = () => { try { return Events.listenerCount("portkey:fShow") > 0; } catch { return false; } };
  /** ส่งป้ายที่ยืนใกล้อยู่ (null = ไม่มี) · คืน true ถ้าตัวกลางดูแลให้ */
  function fpShow(d) {
    if (!fpHub()) { fpOn = false; return false; }
    if (d || fpOn) { try { Events.emit("portkey:fShow", JSON.stringify(d ? { res: RES, ...d } : { res: RES, off: true })); } catch { /* ไม่เป็นไร */ } }
    fpOn = !!d;
    return true;
  }
  function scan() {
    const box = hunt && hunt.phase === "hunt" && nav && nav.close && nav.f ? nav.f : null;
    const at = (drops.length || box) && !uiBusy() ? myPos() : null;
    let best = null, what = "", spot = null;
    if (at) for (const b of drops) { const d = Math.hypot(b.x - at.x, b.y - at.y); if (d <= pickCm && Math.abs(at.z - 95 - b.z) < 400 && (best === null || d < best)) { best = d; what = "drop"; spot = b; } }
    if (at && box) { const d = Math.hypot(box.x - at.x, box.y - at.y); if (best === null || d < best) { best = d; what = "chest"; spot = { x: box.x, y: box.y, z: Number.isFinite(box.z) ? box.z : at.z - 95 }; } }
    near = "";
    if (best !== null) {
      try { Events.emit("portkey:fClaim", { res: RES, d: best }); } catch { /* ไม่เป็นไร */ }
      if (fpHub() || !Object.values(claims).some((c) => Date.now() - c.t < 250 && c.d < best)) near = what;
    }
    const hub = fpShow(near ? { id: `Portkey_Treasure.${near}`, x: spot.x, y: spot.y, z: spot.z, d: best, text: near === "chest" ? "เปิดหีบ" : "เก็บห่อสมบัติ", zCm: near === "chest" ? 90 : 60 } : null);
    const own = hub ? "" : near;
    if (own !== lastPrompt) { lastPrompt = own; emit("tr:prompt", { on: !!own, chest: own === "chest" }); }
  }
  on("portkey:fPress", (id) => { if (id === `Portkey_Treasure.${near}`) useF(); });
  const onF = () => { if (!fpHub()) useF(); };
  const useF = safe("key f", () => { if (near && !uiBusy()) { const ev = near === "chest" ? "pktr:open" : "pktr:pick"; near = ""; toServer(ev); } });

  // ---------------- หิ้วห่อ = ห้ามขี่ ----------------
  function offMounts() {
    if (!carry) return;
    for (const M of mounts()) {
      let off = false; try { off = M.dismount(true) !== false; } catch { off = false; }
      if (!off) { try { M.dismount(); } catch { /* ไม่เป็นไร */ } }
      tell("tr:toast", { msg: "หิ้วห่อสมบัติอยู่ ขี่พาหนะไม่ได้", kind: "bad" });
    }
  }

  // ---------------- จากเซิร์ฟ ----------------
  let clockDemo = 0; // เสียงนาฬิกาตัวอย่างของ /treasurecheck: เดินเข้าใกล้ใน 5 วิ
  function clockTry(vol, d) { emit("tr:clock", { d, vol }); clockDemo = d < 0 ? 0 : setTimeout(() => clockTry(vol, d <= 2 ? -1 : Math.max(2, d - 8)), 500); }
  on("pktr:state", (raw) => {
    const d = parse(raw), was = hunt;
    hunt = d.hunt || null; carry = d.carry || null;
    if (!hunt || !was) nav = null;
    if (!hunt) maze = null;
    lockKey(!!hunt);
    if (!hunt || hunt.phase !== "hunt") { trailStop(); clipStop(); }
    both("tr:state", { hunt, carry, house: d.house || "" });
  });
  on("pktr:nav", (raw) => { nav = parse(raw); both("tr:nav", { mode: nav.mode, far: nav.far || "", close: !!nav.close }); });
  on("pktr:compass", (raw) => {
    const d = parse(raw), ms = Number(d.ms) || 0;
    if (ms <= 0) { trailStop(); clipStop(); both("tr:compass", { ms: 0 }); return; }
    trail = newTrail(ms, { color: d.c, goal: d.goal && [d.goal.x, d.goal.y].every(Number.isFinite) ? { x: d.goal.x, y: d.goal.y, z: Number(d.goal.z) || 0 } : null });
    both("tr:compass", { ms });
    if (d.book) clipStart(ms);
  });
  on("pktr:clock", (raw) => { clearTimeout(clockDemo); emit("tr:clock", parse(raw)); });
  // แอดมินกด "วางแนบพื้น": หาพื้นใต้หีบตัวอย่าง
  on("pktr:ground", (raw) => {
    const d = parse(raw); if (!isPt(d)) return;
    let z = null; try { const h = ray({ x: d.x, y: d.y, z: d.z + 200 }, { x: d.x, y: d.y, z: d.z - 3000 }); if (h && h.location && !h.startPenetrating) z = h.location.z; } catch { z = null; }
    toServer("pktr:ground", { z });
  });
  on("pktr:drops", (raw) => { const d = parse(raw); drops = Array.isArray(d.list) ? d.list : []; pickCm = Number(d.r) || 250; });
  on("pktr:notify", (raw) => tell("tr:toast", parse(raw)));
  on("pktr:got", (raw) => tell("tr:got", parse(raw)));
  on("pktr:sound", (raw) => emit("tr:sound", parse(raw)));
  // v1.13.0 📍 เสียงที่แอดมินเลือก · เสียงของเกม = ให้ Portkey_Effects เล่น
  let snds = {};
  on("pktr:snds", (raw) => { snds = parse(raw) || {}; emit("tr:snds", snds); });
  on("pktr:bite", () => emit("tr:bite", {}));
  on("pktr:poison", (raw) => both("tr:poison", parse(raw)));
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
    setTimeout(safe("report", () => toServer("pktr:report", { key: keyOk === true, clip: played, screen, ground, line: { ...((trail && trail.stat) || { all: 0, seen: 0, dim: 0, route: "" }), page: view !== null && ready } })), 2000);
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
