// =====================================================================
// Portkey_Snap (ฝั่งผู้เล่น)  v1.0.0
// - ใช้สำรับไพ่: หาโต๊ะกับเก้าอี้รอบตัว ไม่มีก็หาที่ราบบนพื้น แล้วบอกเซิร์ฟ
// - กด Alt ค้างใกล้กองไพ่ = เพชรขึ้น ปล่อย = ร่วมวง (ui/overlay.html ไม่รับเมาส์)
// - หน้าต่างตั้งวง รอเพื่อน เล่น จบเกม (ui/snap.html รับเมาส์และปุ่ม F / Space)
// แสดงผลและส่งปุ่มอย่างเดียว กติกา เงิน และเวลาตัดสินที่เซิร์ฟ
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Snap", FEET = 95, PICK_R = 0.42, FLOOR_CM = 200;
  const UI = (p) => `fw://resources/${RES}/ui/${p}.html`;
  const warn = (what, e) => console.warn(`[${RES}] ${what}:`, e && e.message ? e.message : e);
  const quiet = (fn) => { try { return fn(); } catch { return undefined; } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { warn(label, e); return undefined; } };
  const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { warn(`listen ${name}`, e); } };
  const tell = (name, d) => quiet(() => Events.emitServer(`pksnap:${name}`, d || {}));
  const every = (ms, label, fn) => setInterval(safe(label, fn), ms);
  const rad = (a) => (a * Math.PI) / 180, r4 = (v) => Math.round(v * 1e4) / 1e4, r1 = (v) => Math.round(v * 10) / 10;
  const myPos = () => quiet(() => LocalPlayer.getPosition()) || null;
  const myYaw = () => rad(Number((quiet(() => LocalPlayer.getRotation()) || {}).yaw) || 0);
  function notify(text, ok) {
    if (quiet(() => Events.listenerCount("portkey:note") > 0) && quiet(() => { Events.emit("portkey:note", JSON.stringify({ res: RES, text: String(text), ok })); return true; })) return;
    quiet(() => Game.notify(String(text)));
  }

  let list = [], nearCm = 250, near = [], otherUi = false, hudHid = false, walking = false;
  let page = null;      // { id, ready, queue }
  let chair = null;     // ที่นั่ง: { x, y, z, yaw, pose, exit, at, lost }
  let game = false;     // อยู่ในวงแล้ว (ปิดหน้าต่างเองไม่ได้ ต้องกดลุก)
  let lastScan = "", fps = 0;
  on("portkey:uiOpen", (v) => { if (!page) otherUi = v === true || v === "true" || !!(v && v.open === true); });
  on("portkey:adminOpen", (v) => { otherUi = v === true || v === "true"; });

  // ---------------- จอใส: เพชรบนกองไพ่ ----------------
  let ov = null, ovReady = false, ovLast = "", aspect = 16 / 9;
  function overlay() {
    try { ov = Web.createView(UI("overlay"), { focus: false, zIndex: 7 }); } catch (e) { warn("overlay", e); ov = null; return; }
    Web.on(ov, "ov:ready", (raw) => { const a = Number(parse(raw).aspect); if (a > 0) aspect = a; ovReady = true; ovLast = ""; draw(); });
  }
  function draw() {
    if (!ovReady) return;
    const st = { pts: hold ? pts : [], on: hold ? target : null }, j = JSON.stringify(st);
    if (j !== ovLast) { ovLast = j; quiet(() => Web.emit(ov, "ov:set", st)); }
  }
  let hold = false, target = null, pts = [], upSince = 0, swallowed = false, altOk = false, lookAt = 0;
  const isDown = () => !!quiet(() => Key.isDown("alt"));
  const busy = () => !!(page || chair || walking || otherUi || hudHid);
  function swallow(v) { if (swallowed === v) return; if (quiet(() => { Game.setKeySwallowed("alt", v); return true; })) swallowed = v; }
  function scan() { const at = busy() ? null : myPos(); near = at ? list.filter((t) => Math.hypot(t.x - at.x, t.y - at.y) <= nearCm && Math.abs(t.z - at.z) < FLOOR_CM) : []; }
  function aim() {
    if (hold && !isDown()) { const t = Date.now(); if (!upSince) upSince = t; else if (t - upSince > 200) hold = false; } else upSince = 0;   // สลับจอระหว่างกด = ยกเลิก
    if (busy()) { hold = false; near = []; }
    pts = []; target = null; let best = PICK_R;
    for (const t of near) {
      const p = quiet(() => Camera.worldToScreen({ x: t.x, y: t.y, z: t.z + 10 })); if (!p || !Number.isFinite(p.x)) continue;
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
    if (ok && id && !busy() && Date.now() - lookAt > 500) { lookAt = Date.now(); tell("look", { id }); }
  }

  // ---------------- หน้าต่าง ----------------
  function toPage(ev, d) { if (!page) return; if (page.ready) quiet(() => Web.emit(page.id, ev, d)); else page.queue.push([ev, d]); }
  function openPage(ev, d) {
    if (page) return toPage(ev, d);
    let id = null; try { id = Web.createView(UI("snap"), { focus: true, zIndex: 118 }); } catch (e) { warn("page", e); }
    if (id === null || id === undefined) { notify("เปิดหน้าต่างไพ่ไม่ได้ ลองใหม่อีกครั้ง", false); if (game) tell("leave"); return; }
    page = { id, ready: false, queue: [[ev, d]] };
    quiet(() => Web.focusView(id, true)); quiet(() => Events.emit("portkey:uiOpen", true));
    const hear = (n, fn) => Web.on(id, `s:${n}`, safe(n, (raw) => { if (page && page.id === id) fn(parse(raw)); }));
    hear("ready", () => { page.ready = true; for (const [e, x] of page.queue.splice(0)) quiet(() => Web.emit(id, e, x)); });
    hear("close", () => { if (!game) { tell("cancel"); closePage(); } });
    for (const n of ["open", "accept", "start", "leave", "top", "flip", "slap"]) hear(n, (x) => tell(n, x));
    hear("fps", (x) => { fps = Math.round(Number(x.v) || 0); });
  }
  function closePage() {
    if (!page) return;
    const p = page; page = null;
    quiet(() => Web.focusView(p.id, false)); quiet(() => Web.destroyView(p.id)); quiet(() => Events.emit("portkey:uiOpen", false));
  }

  // ---------------- นั่ง / ลุก ----------------
  function hold1(c) { try { return LocalPlayer.anchor({ x: c.x, y: c.y, z: c.z, yaw: c.yaw, camera: false, seated: true }) !== false; } catch (e) { warn("anchor", e); return false; } }
  function pose(c) { quiet(() => Events.emit("portkey:clipStart", JSON.stringify({ by: RES }))); try { LocalPlayer.playClip(c.pose, { loop: true }); } catch (e) { warn("clip", e); } }
  function release(exit) { quiet(() => LocalPlayer.stopEmote()); try { LocalPlayer.releaseAnchor(exit); } catch { quiet(() => LocalPlayer.releaseAnchor()); } }
  let sitSeq = 0;
  function sit(d, tries, seq) {
    if (seq !== sitSeq) return;
    if (!hold1(d)) { if (tries > 0) setTimeout(safe("sit", () => sit(d, tries - 1, seq)), 400); else { walking = false; tell("sat", { ok: false }); } return; }
    walking = false; chair = { ...d, at: Date.now(), lost: 0 }; pose(chair); tell("sat", { ok: true });
  }
  function stand() { sitSeq++; walking = false; if (!chair) return; const c = chair; chair = null; if (quiet(() => LocalPlayer.getAnchor()) !== null) release(c.exit); else quiet(() => LocalPlayer.stopEmote()); }
  /** โดนดึงออกจากที่นั่ง: นั่งใหม่ */
  function watch() {
    if (!chair || Date.now() - chair.at < 800) return;
    if (quiet(() => LocalPlayer.getAnchor()) !== null) { chair.lost = 0; return; }
    const at = myPos(); if (!at || Math.hypot(at.x - chair.x, at.y - chair.y) > 300) return;   // ไปไกลแล้ว เซิร์ฟตัดสิน
    if (Date.now() - chair.lost > 1000) { chair.lost = Date.now(); if (hold1(chair)) pose(chair); }
  }

  // ---------------- หาที่กางไพ่ ----------------
  const label = (o) => [o.mesh, o.class, o.actor, o.component].map((v) => String(v || "").split(".").pop()).join(" ");
  const trace = (a, b) => { const h = quiet(() => World.lineTrace(a, b)), p = h && (h.location || h.position); return p && Number.isFinite(p.z) ? p : null; };
  const drop = (x, y, top, bottom) => { const p = trace({ x, y, z: top }, { x, y, z: bottom }); return p ? p.z : null; };
  const toward = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  /** โต๊ะตรงหน้าที่มีเก้าอี้อย่างน้อย 2 ตัว */
  function findTable(at, d) {
    const feet = at.z - FEET, yaw = myYaw(), front = { x: at.x + Math.cos(yaw) * 60, y: at.y + Math.sin(yaw) * 60 }, okTop = (z) => z !== null && z > feet + 30 && z < feet + 140;
    let all = []; try { all = LevelObjects.near({ radius: 300, instances: true, hidden: false, limit: 500 }) || []; } catch (e) { warn("near", e); }
    const spots = [];
    for (const o of all) {
      const b = o.bounds, n = label(o); if (!b || !b.center || !b.extent || !/table|desk/i.test(n) || /cloth|lamp|chair|bench|stool|tabletop|book|food|plate/i.test(n)) continue;
      const { x, y } = b.center, ex = b.extent.x, ey = b.extent.y, hi = b.center.z + b.extent.z; if (!okTop(hi) || ex < 20 || ey < 20) continue;
      const far = Math.hypot(Math.max(0, Math.abs(x - front.x) - ex), Math.max(0, Math.abs(y - front.y) - ey)); if (far > 130) continue;
      // โต๊ะยาว: ใช้จุดตรงหน้าแทนกลางโต๊ะ
      const mid = (c, e, f) => (e > 90 ? Math.min(c + e - 40, Math.max(c - e + 40, f)) : c); spots.push({ x: mid(x, ex, front.x), y: mid(y, ey, front.y), hi, far });
    }
    for (const p of Array.isArray(d.tables) ? d.tables : []) if (p && [p.x, p.y, p.z].every(Number.isFinite) && Math.hypot(p.x - front.x, p.y - front.y) < 200) spots.push({ x: p.x, y: p.y, hi: p.z + 110, far: Math.hypot(p.x - front.x, p.y - front.y), prop: true });
    for (const s of spots.sort((a, b) => a.far - b.far).slice(0, 4)) {
      const top = drop(s.x, s.y, s.hi + 50, feet), z = okTop(top) ? top : s.prop ? null : s.hi; if (z === null) continue;
      let seats = []; try { seats = (LevelObjects.seats({ radius: 260, center: { x: s.x, y: s.y, z }, limit: 40 }) || []).filter((q) => !q.bed && q.position).map((q) => [q.position.x, q.position.y, q.position.z, Number(q.yaw) || 0]); } catch (e) { warn("seats", e); }
      for (const p of Array.isArray(d.chairs) ? d.chairs : []) if (p && [p.x, p.y].every(Number.isFinite)) seats.push([p.x, p.y, feet, toward(p, s)]);
      seats = seats.map((q) => ({ q, d: Math.hypot(q[0] - s.x, q[1] - s.y) })).filter((q) => q.d >= 25 && q.d <= 200 && Math.abs(q.q[2] - feet) < 90).sort((a, b) => a.d - b.d).map((q) => q.q.map(r1));
      if (seats.filter((q, i) => !seats.slice(0, i).some((w) => Math.hypot(w[0] - q[0], w[1] - q[1]) < 40)).length >= 2) return { kind: "table", x: s.x, y: s.y, z, seats };
    }
    return null;
  }
  /** วงบนพื้นตรงหน้า: 6 ที่รอบกอง ต้องราบและไม่มีกำแพงคั่น */
  function findFloor(at) {
    const feet = at.z - FEET, yaw = myYaw(); let steep = false;
    for (const dist of [110, 60, 150]) {
      const x = at.x + Math.cos(yaw) * dist, y = at.y + Math.sin(yaw) * dist, z = drop(x, y, feet + 90, feet - 60); if (z === null) continue;
      if (Math.abs(z - feet) > 30 || trace({ x: at.x, y: at.y, z: feet + 60 }, { x, y, z: z + 60 })) { steep = true; continue; }
      const seats = [];
      for (let i = 0; i < 6; i++) {
        const a = yaw + Math.PI + (i * Math.PI) / 3, sx = x + Math.cos(a) * 105, sy = y + Math.sin(a) * 105, sz = drop(sx, sy, z + 90, z - 60);
        if (sz === null || Math.abs(sz - z) > 18 || trace({ x, y, z: z + 45 }, { x: x + Math.cos(a) * 140, y: y + Math.sin(a) * 140, z: z + 45 })) continue;
        seats.push([r1(sx), r1(sy), r1(sz), r1(toward({ x: sx, y: sy }, { x, y }))]);
      }
      if (seats.length >= 2) return { kind: "floor", x, y, z, seats };
      steep = true;
    }
    return { no: steep ? "steep" : "none" };
  }
  on("pksnap:scan", (raw) => {
    const d = parse(raw), at = myPos(), f = (at && ((quiet(() => findTable(at, d))) || quiet(() => findFloor(at)))) || { no: "none" };
    lastScan = f.no ? (f.no === "steep" ? "พื้นเอียงหรือแคบ" : "ไม่เจอพื้น") : `${f.kind === "table" ? "โต๊ะ" : "พื้น"} ที่นั่ง ${f.seats.length}`;
    tell("scan", { ...f, tok: d.tok });
  });

  // ---------------- จากเซิร์ฟ ----------------
  on("pksnap:list", (raw) => { const d = parse(raw); list = (Array.isArray(d.list) ? d.list : []).filter((t) => t && [t.x, t.y, t.z].every(Number.isFinite)); nearCm = Number(d.near) || 250; });
  on("pksnap:setup", (raw) => { if (!game) openPage("s:setup", parse(raw)); });
  on("pksnap:join", (raw) => { if (!game) openPage("s:join", parse(raw)); });
  on("pksnap:msg", (raw) => { const d = parse(raw); if (!d.msg) return; if (page) toPage("s:msg", d); else notify(d.msg, d.ok); });
  on("pksnap:go", () => { sitSeq++; closePage(); game = true; walking = true; chair = null; if (quiet(() => LocalPlayer.getAnchor())) release(); });
  on("pksnap:sit", (raw) => { sit(parse(raw), 7, ++sitSeq); });
  on("pksnap:state", (raw) => { game = true; openPage("s:state", parse(raw)); });
  on("pksnap:card", (raw) => { const d = parse(raw); tell("ack", { n: d.n }); toPage("s:card", d); });
  for (const n of ["won", "wrong", "burn", "out", "turn", "top"]) on(`pksnap:${n}`, (raw) => toPage(`s:${n}`, parse(raw)));
  on("pksnap:end", () => { game = false; closePage(); stand(); });
  on("pksnap:check", () => { scan(); tell("check", { list: list.length, near: near.length, view: ovReady, alt: altOk, scan: lastScan, fps }); });
  on("portkey:hudHide", (raw) => { hudHid = raw === true || raw === "true"; draw(); });

  // ---------------- เริ่ม / หยุด ----------------
  overlay();
  for (const [dir, v] of [["down", true], ["up", false]]) { try { altOk = Key.bind("alt", dir, safe("alt", () => onAlt(v))) !== false; } catch (e) { altOk = false; warn("bind alt", e); } }
  every(250, "scan", scan);
  every(16, "aim", () => { if (hold || near.length || swallowed) aim(); });
  every(120, "watch", watch);
  on("resourceStop", (name) => { if (name !== RES) return; swallow(false); game = false; closePage(); stand(); if (ov !== null) quiet(() => Web.destroyView(ov)); ov = null; });
  tell("hello");
 } catch (e) { try { console.error("[Portkey_Snap] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
