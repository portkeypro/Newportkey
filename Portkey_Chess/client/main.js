// =====================================================================
// Portkey_Chess (ฝั่งผู้เล่น)  v1.5.1
// - กด Alt ค้างใกล้โต๊ะ = เพชรขึ้นบนกระดาน มองแล้วเต็มสี ปล่อย = เลือก (ui/overlay.html ไม่รับเมาส์)
// - หน้าต่างตั้งเกม รับคำท้า เล่น จบเกม อันดับ (ui/chess.html รับเมาส์)
// - นั่งเก้าอี้ กล้องมองกระดาน และแปลงคลิกบนจอเป็นช่องบนกระดานจริง · กล้องไม่ขึ้นจอ = มีกระดานบนจอให้คลิกแทน
// - สีช่องวาดในฉากจริง (Shapes) อยู่ใต้ตัวหมาก เห็นเฉพาะเครื่องเรา
// แสดงผลและส่งปุ่มอย่างเดียว กติกา เงิน และเวลาตัดสินที่เซิร์ฟ
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Chess", FEET = 95, FOV = 50, PICK_R = 0.42, FLOOR_CM = 200;
  const UI = (p) => `fw://resources/${RES}/ui/${p}.html`;
  const warn = (what, e) => console.warn(`[${RES}] ${what}:`, e && e.message ? e.message : e);
  const quiet = (fn) => { try { return fn(); } catch { return undefined; } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { warn(label, e); return undefined; } };
  const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { warn(`listen ${name}`, e); } };
  const tell = (name, d) => quiet(() => Events.emitServer(`pkchess:${name}`, d || {}));
  const every = (ms, label, fn) => setInterval(safe(label, fn), ms);
  const rad = (a) => (a * Math.PI) / 180, r4 = (v) => Math.round(v * 1e4) / 1e4;
  const myPos = () => quiet(() => LocalPlayer.getPosition()) || null;
  const project = (p) => { const s = quiet(() => Camera.worldToScreen(p)); return s && Number.isFinite(s.x) ? s : null; };
  function notify(text, ok) {
    if (quiet(() => Events.listenerCount("portkey:note") > 0) && quiet(() => { Events.emit("portkey:note", JSON.stringify({ res: RES, text: String(text), ok })); return true; })) return;
    quiet(() => Game.notify(String(text)));
  }

  let tables = [], nearCm = 250, near = [];
  let otherUi = false, hudHid = false, walking = false;
  let page = null;      // { id, ready, queue }
  let chair = null;     // นั่งอยู่: { x, y, z, yaw, pose, exit, wait, test, at }
  let game = null;      // สถานะเกมล่าสุดจากเซิร์ฟ
  let sel = -1, promo = null, flip = false;
  on("portkey:uiOpen", (v) => { if (!page) otherUi = v === true || v === "true" || !!(v && v.open === true); });
  on("portkey:adminOpen", (v) => { otherUi = v === true || v === "true"; });

  // ---------------- จอใส: เพชร ป้ายรอคู่แข่ง ตารางของแอดมิน ----------------
  let ov = null, ovReady = false, ovLast = "";
  function overlay() {
    if (ov !== null) return;
    try { ov = Web.createView(UI("overlay"), { focus: false, zIndex: 7 }); } catch (e) { warn("overlay", e); ov = null; return; }
    const id = ov;
    Web.on(id, "ov:ready", (raw) => { if (ov !== id) return; const a = Number(parse(raw).aspect); if (a > 0) aspect = a; ovReady = true; ovLast = ""; draw(); });
  }
  let aspect = 16 / 9, wait = null;
  function draw() {
    if (!ovReady) return;
    const st = { pts: hold ? pts : [], on: hold ? target : null, wait: hudHid || page ? null : wait }, j = JSON.stringify(st);
    if (j !== ovLast) { ovLast = j; quiet(() => Web.emit(ov, "ov:set", st)); }
  }

  // ---------------- กด Alt มองโต๊ะ ----------------
  let hold = false, target = null, pts = [], upSince = 0, swallowed = false, altOk = false, lookAt = 0;
  const isDown = () => !!quiet(() => Key.isDown("alt"));
  const why = () => (page ? "มีหน้าต่างหมากรุกเปิดอยู่" : chair ? "กำลังนั่งอยู่ที่โต๊ะ" : walking ? "กำลังเดินไปนั่ง" : otherUi ? "มีหน้าต่างอื่นเปิดอยู่" : hudHid ? "ซ่อนหน้าจออยู่" : "");
  function swallow(v) { if (swallowed === v) return; if (quiet(() => { Game.setKeySwallowed("alt", v); return true; })) swallowed = v; }
  function scan() {
    const at = why() ? null : myPos();
    near = at ? tables.filter((t) => !t.off && Math.hypot(t.x - at.x, t.y - at.y) <= nearCm && Math.abs(t.z - at.z) < FLOOR_CM) : [];
  }
  function aim() {
    if (hold && !isDown()) { const t = Date.now(); if (!upSince) upSince = t; else if (t - upSince > 200) hold = false; } else upSince = 0;   // สลับจอระหว่างกด = ยกเลิก
    if (why()) { hold = false; near = []; }
    pts = []; target = null; let best = PICK_R;
    for (const t of near) {
      const p = project({ x: t.x, y: t.y, z: t.z + 14 }); if (!p) continue;
      pts.push({ id: t.id, x: r4(p.x), y: r4(p.y) });
      const d = Math.hypot((p.x - 0.5) * aspect, p.y - 0.5); if (d < best) { best = d; target = t.id; }
    }
    if (!isDown()) swallow(!!target);
    draw();
  }
  function onAlt(down) {
    if (down) { scan(); if (!near.length) return; hold = true; upSince = 0; return aim(); }
    if (!hold) return;
    aim(); const id = target, ok = hold; hold = false; draw();
    if (ok && id && !why() && Date.now() - lookAt > 500) { lookAt = Date.now(); tell("look", { id }); }
  }

  // ---------------- หน้าต่าง ----------------
  function toPage(ev, d) { if (!page) return; if (page.ready) quiet(() => Web.emit(page.id, ev, d)); else page.queue.push([ev, d]); }
  function openPage(ev, d) {
    if (page) return toPage(ev, d);
    let id = null; try { id = Web.createView(UI("chess"), { focus: true, zIndex: 118 }); } catch (e) { warn("page", e); }
    if (id === null || id === undefined) { notify("เปิดหน้าต่างหมากรุกไม่ได้ ลองใหม่อีกครั้ง", false); return; }
    page = { id, ready: false, queue: [[ev, d]] };
    quiet(() => Web.focusView(id, true)); quiet(() => Events.emit("portkey:uiOpen", true));
    const hear = (n, fn) => Web.on(id, `c:${n}`, safe(n, (raw) => { if (page && page.id === id) fn(parse(raw)); }));
    hear("ready", () => { page.ready = true; for (const [e, x] of page.queue.splice(0)) quiet(() => Web.emit(id, e, x)); hiLast = ""; });
    hear("close", () => { if (!game) closePage(); });
    hear("open", (x) => tell("open", x)); hear("accept", (x) => tell("accept", x));
    hear("decline", (x) => { tell("decline", x); closePage(); });
    for (const n of ["top", "draw", "answer", "resign", "rematch", "leave", "pose"]) hear(n, (x) => tell(n, x));
    hear("flip", () => { if (!game || game.side) return; flip = !flip; camera(); });
    hear("click", (x) => { if (!flat) click(hitAt(Number(x.x), Number(x.y))); });
    hear("pick", (x) => { const q = Number(x.sq); if (Number.isInteger(q) && q >= 0 && q < 64) click({ ground: q, piece: q }); });
    hear("clear", () => { sel = -1; promo = null; marks(); });
    hear("promo", (x) => { const m = promo; promo = null; if (m && "qrbn".includes(String(x.p)) && String(x.p).length === 1) play(m[0], m[1], x.p); });
  }
  function closePage() {
    if (!page) return;
    const p = page; page = null; hiLast = "";
    quiet(() => Web.focusView(p.id, false)); quiet(() => Web.destroyView(p.id)); quiet(() => Events.emit("portkey:uiOpen", false));
  }

  // ---------------- กล้องมองกระดาน ----------------
  const LOST_MS = 3000, BACK_MS = 1000;
  let cam = null;       // { g, yaw, pose, j, step, next, tries, seenAt, okFrom }
  let camLog = null;    // ครั้งล่าสุด ให้ /chesscheck
  let flat = false;     // กล้องไม่ขึ้นจอนาน = ใช้กระดานบนจอแทน
  const deepOf = (g) => g.deep || g.cell;                 // cell = ช่องกว้าง deep = ช่องลึก
  function camPose(g, yaw) {
    const D = Math.max(g.cell, deepOf(g)) * 8 * g.dist, p = rad(g.pitch), a = rad(yaw);
    return { position: { x: g.x - Math.cos(a) * D * Math.cos(p), y: g.y - Math.sin(a) * D * Math.cos(p), z: g.z + D * Math.sin(p) }, rotation: { pitch: -g.pitch, yaw, roll: 0 } };
  }
  function activate(ms) {
    quiet(() => Camera.clearLookAt());
    let ok = false; try { ok = Camera.activate({ ...cam.pose, lens: { fov: FOV } }, { duration: ms / 1000 }) !== false; } catch (e) { warn("camera", e); }
    if (!ok) camLog.no++;
    cam.step = "on"; cam.next = Date.now() + ms + Math.min(5000, 400 + cam.tries * 300);
  }
  function look(g, yaw, ms) {
    const pose = camPose(g, yaw), j = JSON.stringify(pose); if (cam && cam.j === j) return;
    const t = Date.now();
    if (!cam) { cam = { tries: 0, seenAt: t, okFrom: 0 }; camLog = { on: false, pulls: 0, no: 0, stolen: 0, flat: false }; Object.assign(cam, { g, yaw, pose, j }); return activate(ms); }
    Object.assign(cam, { g, yaw, pose, j });
    if (cam.step === "gap") return;                       // กำลังเว้นจังหวะ เดี๋ยวเปิดที่ตำแหน่งใหม่เอง
    if (quiet(() => Camera.setPose(pose)) !== true) activate(0);
  }
  function camOff() { if (!cam) return; cam = null; setFlat(false); quiet(() => Camera.restore({ duration: 0.4 })); }
  const viewYaw = () => game.geo.yaw + ((game.side || (flip ? "b" : "w")) === "b" ? 180 : 0);
  function camera() { if (game) look(game.geo, viewYaw(), 800); }
  function setFlat(v) { if (flat === v) return; flat = v; if (v && camLog) camLog.flat = true; marks(); }
  /** กล้องของเราอยู่บนจอจริงไหม: กลางกระดานและจุดครึ่งทางถึงกล้องต้องอยู่กลางจอทั้งคู่ */
  function camOn() {
    if (quiet(() => Camera.active) === false) return false;
    const c = cam.pose.position, half = { x: (cam.g.x + c.x) / 2, y: (cam.g.y + c.y) / 2, z: (cam.g.z + c.z) / 2 };
    return [cam.g, half].every((q) => { const s = project(q); return s && Math.abs(s.x - 0.5) < 0.06 && Math.abs(s.y - 0.5) < 0.08; });
  }
  /** กล้องไม่ขึ้นจอ (นั่งเก้าอี้หรือระบบอื่นดึงไป): เปิดซ้ำ › ปิด เว้นจังหวะ เปิดใหม่ วนไปจนขึ้น */
  function camGuard() {
    if (!cam) return;
    const t = Date.now();
    if (cam.step === "gap") { if (t >= cam.next) activate(0); return; }
    if (camOn()) {
      cam.seenAt = t; camLog.on = true; if (!cam.okFrom) cam.okFrom = t;
      if (t - cam.okFrom >= BACK_MS) { cam.tries = 0; if (game) setFlat(false); }
      return;
    }
    if (cam.okFrom) { cam.okFrom = 0; camLog.stolen++; }
    if (t - cam.seenAt >= LOST_MS) { camLog.on = false; if (game) setFlat(true); }
    if (t < cam.next) return;
    camLog.pulls++;
    if (cam.tries++ % 2 === 0) return activate(0);
    quiet(() => Camera.restore({ duration: 0 })); cam.step = "gap"; cam.next = t + 200;
  }

  // ---------------- ช่องบนกระดาน ----------------
  const axes = (g) => { const a = rad(g.yaw); return { fx: Math.cos(a), fy: Math.sin(a), rx: -Math.sin(a), ry: Math.cos(a) }; };
  /** มุมกระดาน: f, r นับเป็นช่องจากมุม a1 (0-8) */
  const point = (g, f, r) => { const v = axes(g), a = (r - 4) * deepOf(g), b = (f - 4) * g.cell; return { x: g.x + v.fx * a + v.rx * b, y: g.y + v.fy * a + v.ry * b, z: g.z }; };
  // ---- สีในฉาก ----
  const YELLOW = { r: 1, g: 0.62, b: 0.04 }, BLUE = { r: 0.04, g: 0.45, b: 0.9 }, RED = { r: 0.85, g: 0.03, b: 0.02 };
  const PAINT = { last: [YELLOW, 0.2, 0], check: [RED, 0.6, 0.8], sel: [YELLOW, 0.55, 1], go: [BLUE, 0.45, 1], take: [RED, 0.5, 1] };
  const drawn = new Map(); let shapesOk = true;
  /** ให้สีในฉากตรงกับ want (ชื่อ -> รูป) · แตะเฉพาะอันที่เปลี่ยน */
  function paint(prefix, want) {
    for (const k of [...drawn.keys()]) if (k.startsWith(prefix) && !want.has(k)) { drawn.delete(k); quiet(() => Shapes.destroy(k)); }
    for (const [k, v] of want) {
      const j = JSON.stringify(v); if (drawn.get(k) === j) continue;
      try { Shapes.create(k, v); drawn.set(k, j); shapesOk = true; } catch (e) { if (shapesOk) warn("shapes", e); shapesOk = false; return; }
    }
  }
  /** สี่เหลี่ยมเต็มช่อง ลอยเหนือผิวกระดานนิดเดียว ตัวหมากจึงบังได้ */
  function tile(g, sq, [c, a, edge]) {
    const f = sq & 7, r = sq >> 3, i = 0.04, points = [[f + i, r + i], [f + 1 - i, r + i], [f + 1 - i, r + 1 - i], [f + i, r + 1 - i]].map(([x, y]) => { const p = point(g, x, y); return { x: r4(p.x), y: r4(p.y) }; });
    return { type: "polygon", points, minZ: r4(g.z + g.cell * 0.03), color: edge ? { ...c, a: edge } : null, fill: { ...c, a }, thickness: r4(g.cell * 0.04) };
  }
  const TALL = { k: 1.6, q: 1.45, b: 1.25, n: 1.15, r: 1.05, p: 0.95 };
  const mineAt = (sq) => { const p = game.board[sq]; return !!p && p !== "." && (p < "a" ? "w" : "b") === game.side; };
  /** คลิกโดนอะไร: { ground: ช่องใต้เมาส์, piece: ช่องของตัวหมากที่เมาส์ชี้โดน } */
  function hitAt(x, y) {
    if (!game) return null;
    const ray = quiet(() => Camera.screenToRay(x, y)), g = game.geo, v = axes(g); if (!ray || !(ray.dir.z < -0.01)) return null;
    const at = (h) => { const t = (g.z + h - ray.origin.z) / ray.dir.z; if (t < 0) return null; const dx = ray.origin.x + ray.dir.x * t - g.x, dy = ray.origin.y + ray.dir.y * t - g.y, r = (dx * v.fx + dy * v.fy) / deepOf(g) + 4, f = (dx * v.rx + dy * v.ry) / g.cell + 4; return f >= 0 && f < 8 && r >= 0 && r < 8 ? { sq: Math.floor(r) * 8 + Math.floor(f), off: Math.hypot((f % 1) - 0.5, (r % 1) - 0.5) } : null; };
    const ground = at(0); let piece = -1;
    for (let h = 1.6; h > 0 && piece < 0; h -= 0.1) { const q = at(h * g.cell), p = q && game.board[q.sq]; if (p && p !== "." && q.off < 0.33 && h <= TALL[p.toLowerCase()]) piece = q.sq; }
    return { ground: ground ? ground.sq : -1, piece };
  }
  const canGo = (from, to) => game.legal.find((m) => m[0] === from && m[1] === to);
  function click(h) {
    if (!h || !game || !game.side || game.phase !== "play" || promo || !game.legal.length) return;
    if (sel >= 0) { const to = [h.ground, h.piece].find((q) => q >= 0 && canGo(sel, q)); if (to !== undefined) { const m = canGo(sel, to); if (m[2]) { promo = [sel, to]; toPage("c:promo", { side: game.side }); return marks(); } return play(sel, to); } }
    const pick = [h.piece, h.ground].find((q) => q >= 0 && mineAt(q));
    sel = pick === undefined || pick === sel ? -1 : pick; marks();
  }
  function play(from, to, p) { tell("move", { from, to, promo: p || null }); sel = -1; game.legal = []; marks(); }
  let hiLast = "";
  /** ไฮไลต์: วาดในฉาก · ใช้กระดานบนจออยู่ (หรือเกมวาดในฉากไม่ได้) = ให้หน้าต่างวาดเอง */
  function marks() {
    const at = new Map(), add = (k, sq) => { if (sq >= 0) at.set(sq, k); };
    if (game) {
      for (const s of game.last || []) add("last", s);
      if (game.phase === "play") {
        add("check", game.check); add("sel", sel);
        if (sel >= 0) for (const m of game.legal) if (m[0] === sel) add(game.board[m[1]] !== "." || (game.board[sel].toLowerCase() === "p" && (m[0] & 7) !== (m[1] & 7)) ? "take" : "go", m[1]);
      }
    }
    paint("m:", new Map([...at].map(([sq, k]) => [`m:${k}:${sq}`, tile(game.geo, sq, PAINT[k])])));
    if (!page || !game) return;
    const d = { flat: flat || !shapesOk, list: [] }; if (d.flat) d.list = [...at].map(([sq, k]) => ({ k, sq }));
    const j = JSON.stringify(d); if (j !== hiLast) { hiLast = j; toPage("c:marks", d); }
  }

  // ---------------- นั่ง / ลุก ----------------
  function hold1(c) { const o = { x: c.x, y: c.y, z: c.z, yaw: c.yaw, camera: false, seated: true }; try { return LocalPlayer.anchor(o) !== false; } catch (e) { warn("anchor", e); return false; } }
  function pose(c) { quiet(() => Events.emit("portkey:clipStart", JSON.stringify({ by: RES }))); try { LocalPlayer.playClip(c.pose, { loop: true }); } catch (e) { warn("clip", e); } }
  function release(exit) { quiet(() => LocalPlayer.stopEmote()); try { LocalPlayer.releaseAnchor(exit); } catch { quiet(() => LocalPlayer.releaseAnchor()); } }
  function stand() { sitSeq++; if (!chair) return; const c = chair; chair = null; if (quiet(() => LocalPlayer.getAnchor()) !== null) release(c.exit); else quiet(() => LocalPlayer.stopEmote()); }
  let sitSeq = 0;
  function sit(d, tries, seq) {
    if (seq !== sitSeq) return;
    if (!hold1(d)) { if (tries > 0) setTimeout(safe("sit", () => sit(d, tries - 1, seq)), 400); else { walking = false; if (!d.test) tell("sat", { ok: false }); } return; }
    walking = false; chair = { ...d, at: Date.now(), lost: 0 }; pose(chair); checkFeet();
    if (!d.test) tell("sat", { ok: true });
  }
  /** เปลี่ยนท่าโดยไม่ต้องลุก */
  function repose(d) { if (!chair || chair.test) return; sitSeq++; if (!hold1(d)) return; chair = { ...d, at: Date.now(), lost: 0 }; pose(chair); checkFeet(); }
  /** โดนดึงออกจากเก้าอี้: ลองนั่งใหม่ · ตอนรอคู่แข่ง กด E หรือเดิน = ลุก */
  function watch() {
    if (!chair || Date.now() - chair.at < 800) return;
    if (wait && !otherUi && ["w", "a", "s", "d"].some((k) => quiet(() => Key.isDown(k)))) { chair.at = Date.now(); return tell("leave"); }
    if (quiet(() => LocalPlayer.getAnchor()) !== null) { chair.lost = 0; return; }
    if (chair.test) { chair = null; return; }
    const at = myPos(); if (!at || Math.hypot(at.x - chair.x, at.y - chair.y) > 300) return;   // ไปไกลแล้ว เซิร์ฟตัดสิน
    if (Date.now() - chair.lost > 1000) { chair.lost = Date.now(); if (hold1(chair)) pose(chair); }
  }

  // ---------------- เท้าไม่ทับของตรงกลาง ----------------
  // ชื่อกระดูกเท้าของแต่ละโครงตัวไม่เหมือนกัน ลองไปทีละชื่อ · ไม่เจอเลย = ใช้ระยะที่เซิร์ฟคำนวณไว้
  const ANKLE = [["foot_l", "LeftFoot", "L_Foot", "Foot_L", "l_foot", "lFoot", "SKT_LeftFootSocket"], ["foot_r", "RightFoot", "R_Foot", "Foot_R", "r_foot", "rFoot", "SKT_RightFootSocket"]];
  const TOE = [["ball_l", "LeftToeBase", "LeftToe", "L_Toe", "Toe_L", "l_toe", "toe_l", "L_Ball"], ["ball_r", "RightToeBase", "RightToe", "R_Toe", "Toe_R", "r_toe", "toe_r", "R_Ball"]];
  const bone = (names) => { for (const n of names) { const v = quiet(() => LocalPlayer.getBonePosition(n)); if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) return v; } return null; };
  let feetLog = "";
  /** ข้อเท้า โคนนิ้ว และปลายรองเท้าของทั้งสองข้าง */
  function feet(c) {
    const out = [];
    for (const i of [0, 1]) {
      const a = bone(ANKLE[i]), t = bone(TOE[i]); if (a) out.push(a); if (t) out.push(t);
      let dx = Math.cos(rad(c.yaw)), dy = Math.sin(rad(c.yaw)); if (a && t) { const l = Math.hypot(t.x - a.x, t.y - a.y); if (l > 3) { dx = (t.x - a.x) / l; dy = (t.y - a.y) / l; } }
      const from = t || a, far = t ? 9 : 22; if (from) out.push({ x: from.x + dx * far, y: from.y + dy * far });
    }
    return out;
  }
  /** วัดเท้าจริงหลังนั่ง ใกล้ของตรงกลางไป = ถอยออกเอง (ไม่ถอยลงเหวหรือเข้ากำแพง) */
  function clearFeet(seq) {
    const c = chair; if (seq !== sitSeq || !c || !c.guard) return;
    const q = c.guard, l = Math.hypot(c.x - q.x, c.y - q.y); if (!(l > 1)) return;
    const ux = (c.x - q.x) / l, uy = (c.y - q.y) / l, pts2 = feet(c).filter((p) => Math.hypot(p.x - c.x, p.y - c.y) < 200); if (!pts2.length) { feetLog = "อ่านเท้าไม่ได้ ใช้ระยะที่คำนวณไว้"; return; }
    let need = 0; for (const p of pts2) { const x = p.x - q.x, y = p.y - q.y, u = x * ux + y * uy, v = Math.abs(y * ux - x * uy); if (v < q.hv + q.gap) need = Math.max(need, q.hu + q.gap - u); }
    if (need < 1) { feetLog = `เท้าพ้นแล้ว${c.moved ? ` ถอยไป ${Math.round(c.moved)} ซม.` : ""}`; return; }
    const by = Math.min(need + 1, 45 - (c.moved || 0)), to = { x: c.x + ux * by, y: c.y + uy * by };
    if (by < 1 || hits({ x: c.x, y: c.y, z: c.z + 45 }, { x: to.x + ux * 25, y: to.y + uy * 25, z: c.z + 45 })) { feetLog = "เท้ายังใกล้ แต่ข้างหลังไม่มีที่ถอย"; return; }
    const z = drop(to.x, to.y, c.z + 60, c.z - 60); if (z === null || Math.abs(z - c.z) > 40) { feetLog = "เท้ายังใกล้ แต่พื้นข้างหลังไม่เรียบ"; return; }
    if (!hold1({ ...c, ...to })) return;
    Object.assign(c, to, { moved: (c.moved || 0) + by }); pose(c); feetLog = `ถอยออก ${Math.round(c.moved)} ซม. ให้เท้าพ้น`;
  }
  /** ท่าต้องโหลดก่อน เท้าจึงอยู่ที่จริง: วัดหลายรอบ */
  function checkFeet() { const seq = sitSeq; feetLog = ""; for (const ms of [900, 1900, 3500]) setTimeout(safe("feet", () => clearFeet(seq)), ms); }

  // ---------------- จากเซิร์ฟ ----------------
  on("pkchess:tables", (raw) => { const d = parse(raw); tables = (Array.isArray(d.list) ? d.list : []).filter((t) => t && [t.x, t.y, t.z].every(Number.isFinite)); nearCm = Number(d.near) || 250; });
  on("pkchess:setup", (raw) => { if (!chair && !game) openPage("c:setup", parse(raw)); });
  on("pkchess:challenge", (raw) => { if (!chair && !game) openPage("c:challenge", parse(raw)); });
  on("pkchess:top", (raw) => toPage("c:top", parse(raw)));
  on("pkchess:msg", (raw) => { const d = parse(raw); if (!d.msg) return; if (page) toPage("c:msg", d); else notify(d.msg, d.ok); });
  on("pkchess:go", () => { sitSeq++; closePage(); walking = true; chair = null; if (quiet(() => LocalPlayer.getAnchor())) release(); });
  on("pkchess:sit", (raw) => { closePage(); sit(parse(raw), 7, ++sitSeq); });
  on("pkchess:repose", (raw) => repose(parse(raw)));
  on("pkchess:wait", (raw) => { wait = parse(raw); draw(); });
  on("pkchess:state", (raw) => {
    const d = parse(raw), fresh = !game || game.gid !== d.gid; if (!d.geo) return;
    if (fresh) { flip = false; promo = null; }
    if (fresh || game.ply !== d.ply || game.phase !== d.phase) { sel = -1; if (promo) { promo = null; toPage("c:nopromo", {}); } }
    game = d; wait = null; openPage("c:state", d); camera(); marks(); draw();
  });
  on("pkchess:end", () => { game = null; wait = null; walking = false; sel = -1; promo = null; closePage(); marks(); camOff(); stand(); draw(); });
  on("pkchess:trysit", (raw) => { const d = parse(raw); if (!d.on) { if (chair && chair.test) stand(); return; } if (chair && !chair.test) return; sit({ ...d, test: true }, 3, ++sitSeq); });
  on("pkchess:peek", (raw) => { const d = parse(raw); if (!d.on) { peek = null; drawGrid(); if (!game) camOff(); return; } if (game) return; peek = d.geo; drawGrid(); look(d.geo, d.geo.yaw, 400); });
  let peek = null, kitLog = "";
  // แอดมินกำลังจัดโต๊ะ: บอกเซิร์ฟว่ากล้องหันทางไหน ปุ่มเลื่อนจะได้ตรงกับที่ตาเห็น
  let editing = false, camSent = null;
  on("pkchess:edit", (raw) => { editing = !!parse(raw).on; camSent = null; });
  function tellCam() {
    if (!editing) return;
    const ray = quiet(() => Camera.screenToRay(0.5, 0.5)), d = ray && ray.dir; if (!d || !(Math.hypot(d.x, d.y) > 0.02)) return;
    const yaw = Math.round((Math.atan2(d.y, d.x) * 1800) / Math.PI) / 10;
    if (camSent !== null && Math.abs(((yaw - camSent + 540) % 360) - 180) < 1) return;
    camSent = yaw; tell("cam", { yaw });
  }
  /** ตาราง 8x8 ทับกระดานจริง ให้แอดมินเทียบว่าตรงไหม */
  function drawGrid() {
    const w = new Map();
    if (peek) {
      const g = peek, z = r4(g.z + g.cell * 0.04), end = (f, r) => { const p = point(g, f, r); return { x: r4(p.x), y: r4(p.y), z }; };
      const line = (k, a, b) => w.set(`g:${k}`, { type: "line", from: a, to: b, thickness: r4(g.cell * 0.035), color: YELLOW });
      for (let i = 0; i <= 8; i++) { line(`f${i}`, end(i, 0), end(i, 8)); line(`r${i}`, end(0, i), end(8, i)); }
      w.set("g:a1", tile(g, 0, [RED, 0.5, 0]));
    }
    paint("g:", w);
  }
  on("pkchess:check", () => { scan(); tell("check", { tables: tables.length, near: near.length, view: ovReady, alt: altOk, why: why(), kit: kitLog, feet: feetLog, cam: camLog ? { ...camLog, shapes: shapesOk } : null }); });
  on("portkey:hudHide", (raw) => { hudHid = raw === true || raw === "true"; draw(); });

  // ---------------- แอดมินเพิ่มโต๊ะ: หาโต๊ะ กระดานเดิม และเก้าอี้รอบตัว ----------------
  const label = (o) => [o.mesh, o.class, o.actor, o.component].map((v) => String(v || "").split(".").pop()).join(" ");
  const drop = (x, y, top, bottom) => { const h = quiet(() => World.lineTrace({ x, y, z: top }, { x, y, z: bottom })); const p = h && (h.location || h.position); return p && Number.isFinite(p.z) ? p.z : null; };
  function findTable(props) {
    const at = myPos(); if (!at) return null;
    const feet = at.z - FEET, yaw = rad((quiet(() => LocalPlayer.getRotation()) || {}).yaw || 0), front = { x: at.x + Math.cos(yaw) * 70, y: at.y + Math.sin(yaw) * 70 };
    const okTop = (z) => z !== null && z > feet + 30 && z < feet + 140;
    let all = []; try { all = LevelObjects.near({ radius: 300, instances: true, hidden: false, limit: 500 }) || []; } catch (e) { warn("near", e); }
    const box = (o) => { const b = o.bounds; return b && b.center && b.extent ? { x: b.center.x, y: b.center.y, lo: b.center.z - b.extent.z, hi: b.center.z + b.extent.z, ex: b.extent.x, ey: b.extent.y } : { x: o.position.x, y: o.position.y, lo: o.position.z, hi: o.position.z, ex: 0, ey: 0 }; };
    const chess = all.filter((o) => o.position && /chess/i.test(label(o))).map((o) => ({ o, b: box(o) })).filter((x) => okTop(x.b.lo) || okTop(x.b.hi));
    if (chess.length) {
      const near1 = (l) => l.sort((a, b) => Math.hypot(a.b.x - front.x, a.b.y - front.y) - Math.hypot(b.b.x - front.x, b.b.y - front.y))[0];
      const main = near1(chess.filter((x) => /chess_?board/i.test(label(x.o)))) || chess.slice().sort((a, b) => b.b.ex * b.b.ey - a.b.ex * a.b.ey)[0], flat = main.b.hi - main.b.lo <= 35, exact = /WizardingChessBoard_01A/i.test(label(main.o)) && main.b.ex > 0;
      return { x: main.b.x, y: main.b.y, z: flat ? main.b.lo : drop(main.b.x, main.b.y, main.b.hi + 40, feet) ?? main.b.hi, side: exact ? main.b.ex + main.b.ey : null, high: exact ? main.b.hi - main.b.lo : null,
        native: chess.filter((x) => Math.hypot(x.b.x - main.b.x, x.b.y - main.b.y) < 70 && x.b.hi - x.b.lo <= 35).map((x) => x.o.key).filter(Boolean) };
    }
    const mine = (Array.isArray(props) ? props : []).filter((p) => p && [p.x, p.y, p.z].every(Number.isFinite)).sort((a, b) => (b.chess ? 1 : 0) - (a.chess ? 1 : 0) || Math.hypot(a.x - front.x, a.y - front.y) - Math.hypot(b.x - front.x, b.y - front.y));
    if (mine[0] && mine[0].chess && okTop(mine[0].z)) return { x: mine[0].x, y: mine[0].y, z: mine[0].z, native: [] };
    const gap = (b) => Math.hypot(Math.max(0, Math.abs(b.x - front.x) - b.ex), Math.max(0, Math.abs(b.y - front.y) - b.ey));
    const t = all.filter((o) => o.bounds && /table|desk/i.test(label(o)) && !/cloth|lamp|chair|bench|stool|tabletop|book|food|plate/i.test(label(o))).map(box).filter((b) => okTop(b.hi) && b.ex >= 20 && b.ey >= 20 && gap(b) < 120).sort((a, b) => gap(a) - gap(b))[0];
    if (t) {
      // โต๊ะยาว: ใช้จุดตรงหน้าแทนกลางโต๊ะ
      const mid = (c, e, f) => (e > 90 ? Math.min(c + e - 40, Math.max(c - e + 40, f)) : c), x = mid(t.x, t.ex, front.x), y = mid(t.y, t.ey, front.y), z = drop(x, y, t.hi + 60, feet);
      return { x, y, z: okTop(z) ? z : t.hi, native: [] };
    }
    for (const p of mine) { const z = drop(p.x, p.y, p.z + 150, feet); if (okTop(z)) return { x: p.x, y: p.y, z, native: [] }; }
    for (const d of [70, 90, 50, 110]) { const x = at.x + Math.cos(yaw) * d, y = at.y + Math.sin(yaw) * d, z = drop(x, y, at.z + 40, feet); if (okTop(z)) return { x, y, z, native: [] }; }
    return null;
  }
  on("pkchess:scan", (raw) => {
    const d = parse(raw), found = quiet(() => findTable(d.props)) || null; let seats = [];
    if (found) try { seats = LevelObjects.seats({ radius: 350, center: { x: found.x, y: found.y, z: found.z }, limit: 40 }).filter((s) => !s.bed && s.position).map((s) => [s.position.x, s.position.y, s.position.z, Number(s.yaw) || 0]); } catch (e) { warn("seats", e); }
    tell("scan", { tok: d.tok, found, seats });
  });

  // ---------------- ชุดพกพา: นั่งลงตรงที่ยืน กระดานอยู่ข้างหน้า อีกฝั่งต้องมีที่นั่ง ----------------
  const KIT_NO = { none: "ไม่เจอพื้น", steep: "พื้นเอียงหรือไม่เรียบ", wall: "ติดกำแพงหรือแคบ", water: "อยู่ในน้ำ" };
  const hits = (a, b) => { const h = quiet(() => World.lineTrace(a, b)); return !!(h && (h.location || h.position)); };
  /** จุดนี้มีน้ำเหนือพื้นไหม */
  const wet = (p, z) => { const h = quiet(() => World.lineTrace({ x: p.x, y: p.y, z: z + 250 }, { x: p.x, y: p.y, z: z - 5 }, { objectTypes: ["shallowWater", "deepWater"] })); return !!(h && /water/i.test(String(h.objectType || ""))); };
  function findFloor(at, SEAT_CM) {
    const feet = at.z - FEET, deg = Number((quiet(() => LocalPlayer.getRotation()) || {}).yaw) || 0, a = rad(deg), fx = Math.cos(a), fy = Math.sin(a), go = (f, s) => ({ x: at.x + fx * f - fy * s, y: at.y + fy * f + fx * s });
    const ground = (p) => drop(p.x, p.y, feet + 60, feet - 40), me = ground(at); if (me === null) return { no: "none" };
    if (wet(at, me) || wet(go(SEAT_CM, 0), me)) return { no: "water" };
    // เช็กที่ระดับตัวและเหนือพื้นเล็กน้อย: ขอบบันไดหรือของเตี้ยๆ ก็วางกระดานไม่ได้
    if ([60, 25].some((h) => hits({ x: at.x, y: at.y, z: me + h }, { ...go(SEAT_CM * 2 + 35, 0), z: me + h }))) return { no: "wall" };
    const mid = go(SEAT_CM, 0), other = go(SEAT_CM * 2, 0), oz = ground(other), under = [mid, go(SEAT_CM - 30, -30), go(SEAT_CM - 30, 30), go(SEAT_CM + 30, -30), go(SEAT_CM + 30, 30)].map(ground);
    if (oz === null || under.some((z) => z === null)) return { no: "steep" };
    const top = Math.max(...under); if (top - Math.min(...under) > 6 || Math.abs(top - me) > 15 || Math.abs(oz - top) > 15) return { no: "steep" };
    return { x: mid.x, y: mid.y, z: top, seats: [[at.x, at.y, me, deg], [other.x, other.y, oz, deg + 180]] };
  }
  on("pkchess:kit", (raw) => { const at = myPos(), far = Number(parse(raw).far) || 108, f = (at && quiet(() => findFloor(at, far))) || { no: "none" }; kitLog = f.no ? KIT_NO[f.no] : "กางได้"; tell("kit", { ...f, tok: parse(raw).tok }); });

  // ---------------- เริ่ม / หยุด ----------------
  overlay();
  for (const [dir, v] of [["down", true], ["up", false]]) { try { altOk = Key.bind("alt", dir, safe("alt", () => onAlt(v))) !== false; } catch (e) { altOk = false; warn("bind alt", e); } }
  try { Key.bind("e", "down", safe("e", () => { if (wait && chair && !page && !otherUi && Date.now() - chair.at > 800) tell("leave"); })); } catch (e) { warn("bind e", e); }
  every(250, "scan", scan);
  every(16, "aim", () => { if (hold || near.length || swallowed) aim(); });
  every(120, "watch", watch);
  every(120, "marks", () => { camGuard(); if (game) marks(); if (peek) drawGrid(); tellCam(); });
  on("resourceStop", (name) => { if (name !== RES) return; swallow(false); game = null; peek = null; marks(); drawGrid(); closePage(); camOff(); stand(); if (ov !== null) quiet(() => Web.destroyView(ov)); ov = null; });
  tell("hello");
 } catch (e) { try { console.error("[Portkey_Chess] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
