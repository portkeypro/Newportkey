// =====================================================================
// Portkey_Treasure (ฝั่งผู้เล่น)  v1.1.0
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
  const TRAIL_CM = 2500, STEP_CM = 125, GROUND_MS = 250;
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
  let otherUi = false, otherUiAt = 0, nearDrop = false, lastPrompt = "", lastCast = 0;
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

  // ---------------- เส้นแสงทอง ----------------
  let trail = null; // { start, until, yaw, ground: [z...], groundAt }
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
  /** ความสูงพื้นตามแนวเส้น (ไล่จากใกล้ไปไกล · หาพื้นไม่เจอ = ใช้ของจุดก่อนหน้า) */
  function groundLine(at, yaw) {
    const out = []; let z = at.z - 95;
    for (let d = STEP_CM; d <= TRAIL_CM; d += STEP_CM * 2) {
      const x = at.x + Math.cos(yaw) * d, y = at.y + Math.sin(yaw) * d;
      try { const h = World.lineTrace({ x, y, z: z + 180 }, { x, y, z: z - 600 }, { objectTypes: ["worldStatic"] }); if (h && h.location && !h.startPenetrating) z = h.location.z; } catch { /* ใช้ค่าเดิม */ }
      out.push(z);
    }
    return out;
  }
  function trailStop() { if (!trail) return; trail = null; nav = nav ? { ...nav, mode: "off" } : null; emit("tr:trail", { off: true }); }
  function trailTick() {
    if (!trail) return;
    const t = Date.now();
    if (t >= trail.until || !hunt || hunt.phase !== "hunt") return trailStop();
    if (nav && nav.mode === "area") return trailStop();
    const at = myPos(); if (!at || !nav || (nav.mode !== "point" && nav.mode !== "spin")) return;
    const age = (t - trail.start) / 1000, fade = Math.min(1, age / 0.4, (trail.until - t) / 900);
    let cam = null; try { cam = Camera.capture().position; } catch { cam = null; }
    const size = (p) => { const d = cam ? Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z) : 600; return Math.round(Math.max(0.15, Math.min(1.6, 500 / Math.max(120, d))) * 100) / 100; };
    const pt = (p) => { const s = project(p); return s && s.x > -0.5 && s.x < 1.5 && s.y > -0.5 && s.y < 1.5 ? [Math.round(s.x * 1e4) / 1e4, Math.round(s.y * 1e4) / 1e4, size(p)] : null; };
    const pts = [];
    if (nav.mode === "spin") {
      // ใกล้หีบ: ละอองทองวนรอบตัว ไม่บอกทิศ
      for (let i = 0; i < 26; i++) { const a = i * 2.4 + age * (0.5 + (i % 3) * 0.25), d = 90 + ((i * 53) % 260); pts.push(pt({ x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d, z: at.z - 60 + ((i * 37) % 170) + Math.sin(age * 2 + i) * 15 })); }
      emit("tr:trail", { dust: true, a: fade, pts });
      return;
    }
    const goal = (nav.b * Math.PI) / 180;
    if (trail.yaw === null) trail.yaw = goal;
    trail.yaw += Math.atan2(Math.sin(goal - trail.yaw), Math.cos(goal - trail.yaw)) * 0.12; // เส้นเลี้ยวนุ่ม ๆ
    if (t - trail.groundAt > GROUND_MS) { trail.groundAt = t; trail.ground = groundLine(at, trail.yaw); }
    const reach = Math.min(TRAIL_CM, 200 + age * 2200), c = Math.cos(trail.yaw), s = Math.sin(trail.yaw), G = trail.ground;
    for (let d = 0; d <= reach; d += STEP_CM) {
      const k = Math.max(0, d / STEP_CM - 1) / 2, i = Math.min(G.length - 1, Math.floor(k)), z = d === 0 ? at.z - 95 : G[i] + (G[Math.min(G.length - 1, i + 1)] - G[i]) * (k - i);
      const grow = Math.min(1, d / 400), side = Math.sin(d / 260 - age * 3) * 28 * grow;
      pts.push(pt({ x: at.x + c * d - s * side, y: at.y + s * d + c * side, z: z + 85 + Math.sin(d / 190 - age * 2.4) * 18 * grow }));
    }
    emit("tr:trail", { a: fade, pts });
  }

  // ---------------- ห่อบนพื้น + ปุ่ม F ----------------
  const claims = {};
  on("portkey:fClaim", (raw) => { const c = parse(raw); if (c.res && c.res !== RES) claims[c.res] = { d: Number(c.d), t: Date.now() }; });
  function scan() {
    const at = drops.length && !uiBusy() ? myPos() : null;
    let best = null;
    if (at) for (const b of drops) { const d = Math.hypot(b.x - at.x, b.y - at.y); if (d <= pickCm && Math.abs(at.z - 95 - b.z) < 400 && (best === null || d < best)) best = d; }
    nearDrop = false;
    if (best !== null) {
      try { Events.emit("portkey:fClaim", { res: RES, d: best }); } catch { /* ไม่เป็นไร */ }
      nearDrop = !Object.values(claims).some((c) => Date.now() - c.t < 250 && c.d < best);
    }
    const k = String(nearDrop);
    if (k !== lastPrompt) { lastPrompt = k; emit("tr:prompt", { on: nearDrop }); }
  }
  const onF = safe("key f", () => { if (nearDrop && !uiBusy()) { nearDrop = false; toServer("pktr:pick"); } });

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
    if (!hunt || hunt.phase !== "hunt") { trailStop(); clipStop(); }
    emit("tr:state", { hunt, carry });
  });
  on("pktr:nav", (raw) => { nav = parse(raw); emit("tr:nav", { mode: nav.mode, far: nav.far || "", close: !!nav.close }); });
  on("pktr:compass", (raw) => {
    const d = parse(raw), ms = Number(d.ms) || 0, t = Date.now();
    if (ms <= 0) { trailStop(); clipStop(); emit("tr:compass", { ms: 0 }); return; }
    trail = { start: t, until: t + ms, yaw: null, ground: [], groundAt: 0 };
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
    toServer("pktr:report", { key: keyOk === true, clip: played, screen, ground });
  });
  on("portkey:uiOpen", (v) => { otherUi = !!v && v !== "false"; otherUiAt = Date.now(); });
  on("resourceStop", (name) => {
    if (name !== RES) return;
    hunt = null; carry = null; drops = [];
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
