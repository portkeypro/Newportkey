// =====================================================================
// Portkey_Props (ฝั่งผู้เล่น) — 🏛 ปักขอบเขตห้องโถง (v1.12.0 เฉพาะแอดมิน)
// เดินไปยืนที่มุมห้องแล้วกด F ทีละมุม เห็นเส้นทองตามขอบ · Backspace ลบมุมล่าสุด · Enter บันทึก · Esc ยกเลิก
// เซิร์ฟเป็นคนอ่านตำแหน่งและเก็บมุม เครื่องผู้เล่นแค่วาดเส้น
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Props", UI = `fw://resources/${RES}/ui/hall.html`, KEY = "pkhall:";
  const GOLD = { r: 1, g: 0.62, b: 0.16, a: 1 }, SOFT = { r: 1, g: 0.62, b: 0.16, a: 0.45 };
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { console.warn(`[${RES}] hall ${label}:`, e && e.message ? e.message : e); return undefined; } };
  let pts = null, view = null, ready = false, dark = false, timer = null, drawn = new Set(), bound = [];

  function shape(key, x, used) {
    used.add(key);
    try { if (drawn.has(key) && Shapes.update(KEY + key, { from: x.from, to: x.to })) return; Shapes.create(KEY + key, { type: "line", ...x }); drawn.add(key); } catch (e) { console.warn(`[${RES}] hall line`, e && e.message); }
  }
  const lift = (p, z) => ({ x: p.x, y: p.y, z: p.z + z });
  const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) >= 2;
  function draw() {
    const used = new Set();
    if (pts) {
      pts.forEach((p, i) => {
        shape(`post${i}`, { from: lift(p, -80), to: lift(p, 180), color: GOLD, thickness: 8 }, used);
        const q = pts[i + 1]; if (q && apart(p, q)) shape(`edge${i}`, { from: lift(p, -80), to: lift(q, -80), color: GOLD, thickness: 8 }, used);
      });
      let me = null; try { me = LocalPlayer.getPosition(); } catch { me = null; }
      const a = pts[pts.length - 1], b = pts[0];
      // เส้นจางจากมุมล่าสุดมาที่ตัวเรา และกลับไปมุมแรก
      if (me && a && apart(a, me)) shape("me", { from: lift(a, -80), to: lift(me, -80), color: SOFT, thickness: 5 }, used);
      if (me && pts.length > 1 && apart(b, me)) shape("close", { from: lift(me, -80), to: lift(b, -80), color: SOFT, thickness: 5 }, used);
    }
    for (const k of [...drawn]) if (!used.has(k)) { try { Shapes.destroy(KEY + k); } catch { /* ไม่เป็นไร */ } drawn.delete(k); }
  }
  const show = () => { if (view !== null && ready) Web.emit(view, "hall:set", { n: pts ? pts.length : 0, dark }); };
  const swallow = (k, v) => { try { Game.setKeySwallowed(k, v); } catch { /* เกมเก่าไม่มี */ } };   // เกมไม่เปิดเมนูตอนกด Esc / ไม่ทำอย่างอื่นตอนกด F
  function bind(k, op) {
    swallow(k, true);
    const fn = safe(`key ${k}`, () => { if (pts) Events.emitServer("pkprops:zoneop", { op }); });
    try { Key.bind(k, "down", fn); bound.push([k, fn]); } catch (e) { console.warn(`[${RES}] hall bind ${k}`, e && e.message); }
  }
  function open() {
    for (const [k, op] of [["f", "pin"], ["backspace", "undo"], ["enter", "save"], ["escape", "cancel"]]) bind(k, op);
    timer = setInterval(safe("draw", draw), 60);
    try { Events.emit("portkey:darkWho", "1"); } catch { /* ไม่เป็นไร */ }
    ready = false; view = Web.createView(UI, { focus: false, zIndex: 40 });
    Web.on(view, "hall:ready", () => { ready = true; show(); });
  }
  function close() {
    pts = null;
    for (const [k, fn] of bound) { swallow(k, false); try { Key.unbind(k, "down", fn); } catch { /* ไม่เป็นไร */ } }
    bound = [];
    if (timer) clearInterval(timer); timer = null;
    draw();
    if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } } view = null; ready = false;
  }
  Events.on("pkprops:zone", safe("zone", (raw) => {
    const d = parse(raw) || {};
    if (!d.on) return close();
    const first = !pts; pts = Array.isArray(d.pts) ? d.pts : [];
    if (first) open();
    draw(); show();
  }));
  Events.on("portkey:dark", (raw) => { dark = raw === true || raw === "true"; show(); });
  Events.on("resourceStop", (name) => { if (name === RES) close(); });
 } catch (e) { try { console.error("[Portkey_Props] hall disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
