// =====================================================================
// Portkey_Props (ฝั่งผู้เล่น) — 🏛 หน้าจอ "กำลังเตรียมห้องโถงใหญ่" (v1.18.0)
// บังเต็มจอระหว่างระบบพาออกไปล้างคนนั่งแล้วพากลับ · เซิร์ฟสั่งเปิด/ปิด · เปิดค้างเกิน 250 วิ ปิดเอง
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Props", UI = `fw://resources/${RES}/ui/prep.html`, MAX_MS = 250000, FADE_MS = 700;
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  let view = null, ready = false, left = 0, stopT = null, killT = null;
  const show = (off) => { if (view !== null && ready) { try { Web.emit(view, "prep:set", { left, off: !!off }); } catch (e) { console.warn(`[${RES}] prep`, e && e.message); } } };
  function kill() {
    for (const t of [stopT, killT]) if (t) clearTimeout(t); stopT = killT = null;
    if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } } view = null; ready = false;
  }
  function close() { if (view === null || killT) return; show(true); killT = setTimeout(kill, FADE_MS); }
  function open(sec) {
    left = sec;
    if (killT) { clearTimeout(killT); killT = null; }
    if (view === null) {
      view = Web.createView(UI, { focus: false, zIndex: 180 });
      Web.on(view, "prep:ready", () => { ready = true; show(); });
      stopT = setTimeout(kill, MAX_MS);
    }
    show();
  }
  Events.on("pkprops:prep", (raw) => {
    const d = parse(raw) || {};
    try { if (d.off) close(); else open(Math.max(0, Math.min(240, Number(d.left) || 0))); } catch (e) { console.warn(`[${RES}] prep`, e && e.message); kill(); }
  });
  Events.on("resourceStop", (name) => { if (name === RES) kill(); });
 } catch (e) { try { console.error("[Portkey_Props] prep disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
