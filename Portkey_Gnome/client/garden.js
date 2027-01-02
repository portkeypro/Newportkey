// =====================================================================
// Portkey_Gnome (ฝั่งผู้เล่น) — สวนโนม (v0.5.0)
// - F จับโนมที่อยู่ใกล้ · G เก็บเข้ากระเป๋า (ไม่มีป้ายบอกปุ่ม) · เสียงโนมร้อง
// - แอดมิน: ปักมุมเขตและรู (G ปัก · Backspace ถอน · Enter บันทึก · X ยกเลิก) และวัดความสูงพื้นให้เซิร์ฟ
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Gnome", KEY = "pkgn:", FEET = 95;
  const GOLD = { r: 1, g: 0.62, b: 0.16, a: 1 }, SOFT = { r: 1, g: 0.62, b: 0.16, a: 0.45 }, HOLE = { r: 0.25, g: 0.1, b: 0.03, a: 1 };
  const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };
  const warn = (l, e) => console.warn(`[${RES}] ${l}:`, e && e.message ? e.message : e);
  const safe = (l, fn) => (...a) => { try { return fn(...a); } catch (e) { warn(l, e); return undefined; } };
  const toServer = (n, d) => { try { Events.emitServer(n, JSON.stringify(d || {})); } catch (e) { warn(n, e); } };
  const me = () => { try { return LocalPlayer.getPosition(); } catch { return null; } };
  const ground = (x, y, top, low) => { try { const h = World.lineTrace({ x, y, z: top }, { x, y, z: low }, { objectTypes: ["worldStatic"] }); return h && !h.startPenetrating && h.location ? h.location.z : null; } catch { return null; } };

  let near = { id: 0, bag: false }, held = null, pin = null, dark = false, otherUi = false, view = null, ready = false, last = "", drawn = new Set(), timer = null, scanning = null;

  // ---------------- หน้าจอ ----------------
  function open() { if (view !== null) return; view = Web.createView(`fw://resources/${RES}/ui/garden.html`, { focus: false, zIndex: 9 }); const id = view; Web.on(id, "gn:gsnd", (raw) => { try { Events.emit("portkey:gsnd", typeof raw === "string" ? raw : JSON.stringify(raw || {})); } catch { /* ไม่มี Portkey_Effects */ } }); Web.on(id, "gn:ready", () => { if (view === id) { ready = true; last = ""; paint(); if (snds) Web.emit(view, "gn:snds", snds); else toServer("pkgn:sndask", {}); if (cry && Date.now() - cry.t < 3000) Web.emit(view, "gn:cry", cry.q); cry = null; } }); }
  const CRY_STEP = 60;
  let cry = null;   // เสียงที่รอหน้าจอเปิดเสร็จ
  function paint() {
    const s = pin ? { pin: { name: pin.name, corners: pin.pts.length, holes: pin.holes.length, closed: pin.closed, wait: pin.wait }, dark } : {};
    keys();
    if (view === null) { if (!pin && !held && !near.id) return; open(); }
    const js = JSON.stringify(s); if (!ready || js === last) return;
    last = js; Web.emit(view, "gn:set", s);
  }
  // เอาปุ่มมาจากเกมเฉพาะตอนที่ใช้
  const taken = new Set();
  function keys() {
    const want = new Set(pin ? ["g", "backspace", "enter", "x"] : held ? ["g"] : near.id && !otherUi ? ["f"] : []);
    for (const k of ["f", "g", "backspace", "enter", "x"]) if (want.has(k) !== taken.has(k)) { if (want.has(k)) taken.add(k); else taken.delete(k); try { Game.setKeySwallowed(k, want.has(k)); } catch { /* เกมเก่าไม่มี */ } }
  }
  let lastF = 0;
  function press(k) {
    if (pin) {
      const op = { g: "pin", backspace: "undo", enter: "save", x: "cancel" }[k]; if (!op) return;
      const d = { op }; if (op === "pin") { const p = me(), z = p && ground(p.x, p.y, p.z + 50, p.z - 400); if (z !== null) d.z = z; }
      return toServer("pkgn:pinop", d);
    }
    if (otherUi) return;
    if (k === "g" && held && held.bag) return toServer("pkgn:keep");
    // v0.5.0 กด F แถวโนมแต่เอื้อมไม่ถึง = คว้าพลาด (เซิร์ฟเป็นคนตัดสิน)
    if (k === "f" && (near.id || near.zone) && !held && Date.now() - lastF > 200) { lastF = Date.now(); if (near.id) toServer("pkgn:grab", { id: near.id }); else toServer("pkgn:miss"); }
  }
  for (const k of ["f", "g", "backspace", "enter", "x"]) try { Key.bind(k, "down", safe(`key ${k}`, () => press(k))); } catch (e) { warn(`bind ${k}`, e); }

  // ---------------- เส้นเขต ----------------
  function line(key, from, to, color, thickness, used) {
    if (Math.hypot(from.x - to.x, from.y - to.y, from.z - to.z) < 2) return;
    used.add(key);
    try { if (drawn.has(key) && Shapes.update(KEY + key, { from, to })) return; Shapes.create(KEY + key, { type: "line", from, to, color, thickness }); drawn.add(key); } catch (e) { warn("line", e); }
  }
  const up = (p, z) => ({ x: p.x, y: p.y, z: p.z + z });
  function draw() {
    const used = new Set();
    if (pin) {
      const P = pin.pts, n = P.length, p = me(), feet = p && { x: p.x, y: p.y, z: p.z - FEET };
      P.forEach((q, i) => { line(`post${i}`, q, up(q, i === 0 && !pin.closed ? 260 : 160), GOLD, i === 0 && !pin.closed ? 14 : 8, used); const r = P[i + 1] || (pin.closed ? P[0] : null); if (r) line(`edge${i}`, up(q, 12), up(r, 12), GOLD, 8, used); });
      if (feet && n && !pin.closed) { line("me", up(P[n - 1], 12), up(feet, 12), SOFT, 5, used); if (n > 1) line("back", up(feet, 12), up(P[0], 12), SOFT, 5, used); }
      pin.holes.forEach((h, i) => { for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, b = a + Math.PI / 4; line(`h${i}-${k}`, { x: h.x + Math.cos(a) * 35, y: h.y + Math.sin(a) * 35, z: h.z + 6 }, { x: h.x + Math.cos(b) * 35, y: h.y + Math.sin(b) * 35, z: h.z + 6 }, k % 2 ? GOLD : HOLE, 8, used); } });
    }
    for (const k of [...drawn]) if (!used.has(k)) { try { Shapes.destroy(KEY + k); } catch { /* ไม่เป็นไร */ } drawn.delete(k); }
  }

  // ---------------- วัดพื้นทั้งสวน (ทีละนิด ไม่ให้เกมสะดุด) ----------------
  Events.on("pkgn:scan", safe("scan", (raw) => {
    const d = parse(raw), h = [], all = d.nx * d.ny; clearInterval(scanning); if (!(all > 0 && all < 2000)) return;
    const t = scanning = setInterval(safe("scan step", () => {
      for (let k = 0; k < 40 && h.length < all; k++) { const i = h.length; h.push(ground(d.x + (i % d.nx) * d.cell, d.y + Math.floor(i / d.nx) * d.cell, d.top, d.low)); }
      if (h.length < all) return;
      clearInterval(t); toServer("pkgn:map", { h: h.map((v) => (v === null ? null : Math.round(v))) });
    }), 30);
  }));

  // โนมร้อง: ยิ่งไกลยิ่งเบา และตามระดับเสียงเอฟเฟกต์ที่ผู้เล่นตั้งในเกม
  let snds = null;   // v0.7.0 📍 เสียงที่แอดมินเลือก
  Events.on("pkgn:snds", safe("snds", (raw) => { snds = parse(raw) || {}; if (ready) Web.emit(view, "gn:snds", snds); }));
  Events.on("pkgn:cry", safe("cry", (raw) => {
    const d = parse(raw), p = me(); if (!p) return;
    if (d.off) { if (cry && cry.q.who === d.who) cry = null; if (ready) Web.emit(view, "gn:cry", { who: d.who, off: true }); return; }
    let k = 1; try { const a = Settings.getAudio(); if (a.muted) k = 0; else if (typeof a.effects === "number") k = a.effects; } catch { /* เกมเก่าไม่มี */ }
    // ลอยอยู่: คิดความดังไว้ทั้งทาง ตามระยะจากเราถึงโนม และเบาลงเรื่อย ๆ จนเงียบตอนตกพื้น
    const loud = (x, y, z) => 0.8 * k * (d.gain || 1) * Math.max(0, 1 - Math.hypot(p.x - x, p.y - y, p.z - z) / (d.range || 2000)) ** 1.5, vols = [], n = d.v ? Math.ceil((d.t * 1000) / CRY_STEP) : 0;
    for (let i = 0; i <= n; i++) { const t = (i * CRY_STEP) / 1000; vols.push(n ? loud(d.x + d.v.x * t, d.y + d.v.y * t, d.z + d.v.z * t - 490 * t * t) * (1 - i / n) : loud(d.x, d.y, d.z)); }
    if (!n && !d.loop && vols[0] <= 0.01) return; const q = { who: d.who, vols, step: CRY_STEP, loop: !!d.loop, snd: d.snd };
    if (ready) Web.emit(view, "gn:cry", q); else { cry = { q, t: Date.now() }; open(); }
  }));
  Events.on("pkgn:near", safe("near", (raw) => { const d = parse(raw); near = { id: Number(d.id) || 0, zone: !!d.zone, bag: !!d.bag }; paint(); }));
  Events.on("pkgn:wiggle", safe("hold", (raw) => { const d = parse(raw); held = d.on && d.carry && d.wild ? { bag: !!d.wild.bag } : null; paint(); }));
  Events.on("pkgn:ask", safe("ask", (raw) => { if (parse(raw).mode === "throw" && held) { held = null; paint(); } }));   // กำลังขว้าง
  Events.on("pkgn:pin", safe("pin", (raw) => {
    const d = parse(raw), was = !!pin;
    pin = d.on ? { name: String(d.name || ""), pts: d.pts || [], holes: d.holes || [], closed: !!d.closed, wait: !!d.wait } : null;
    if (pin && !was) { timer = setInterval(safe("draw", draw), 60); try { Events.emit("portkey:darkWho", "1"); } catch { /* ไม่เป็นไร */ } }
    if (!pin) { clearInterval(timer); clearInterval(scanning); }
    draw(); paint();
  }));
  Events.on("portkey:dark", safe("dark", (raw) => { dark = raw === true || raw === "true"; paint(); }));
  for (const n of ["portkey:uiOpen", "portkey:adminOpen"]) Events.on(n, safe("ui", (v) => { otherUi = !!v && v !== "false"; paint(); }));
  Events.on("portkey:hudHide", safe("hud", (raw) => { if (view !== null) { if (raw === true || raw === "true") Web.hideView(view); else Web.showView(view); } }));
  Events.on("resourceStop", (n) => { if (n !== RES) return; pin = null; held = null; near = { id: 0 }; clearInterval(timer); clearInterval(scanning); draw(); keys(); if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } } view = null; });
 } catch (e) { try { console.error("[Portkey_Gnome] garden disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
