// =====================================================================
// Portkey_Fishing (ฝั่งผู้เล่น)  v1.0.0
// - ร่ายเวท (localSpellCast) → บอกเซิร์ฟ (เซิร์ฟตัดสินเองว่าเหวี่ยงเบ็ด / ดึงปลา / ใช้คาถาโบนัส)
// - หน้า ui/hud.html: ป้าย "จุดตกปลา" ตอนยืนใกล้ · "รอปลา..." · "ปลากินเหยื่อ! ร่ายเลย!" · การ์ดได้ปลา · ข้อความต่าง ๆ (ภาษาไทย)
// - ได้ปลา = เล่นท่า Accio ปลา 3 วินาที (ถ้าเกมเล่นได้)
// ทุกอย่างอยู่ใน try: ถ้าคำสั่งไหนไม่มีในเกมเวอร์ชันนี้ ระบบนี้ปิดตัวเองเงียบ ๆ ไม่ทำให้เข้าเซิร์ฟไม่ได้
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Fishing";
  const URL = `fw://resources/${RES}/ui/hud.html`;
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { console.warn(`[${RES}] ${label}:`, e && e.message ? e.message : e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { console.warn(`[${RES}] listen ${name}:`, e && e.message ? e.message : e); } };
  const toServer = (ev, d) => { try { Events.emitServer(ev, JSON.stringify(d || {})); } catch (e) { console.warn(`[${RES}] emitServer ${ev}:`, e && e.message ? e.message : e); } };

  let view = null, ready = false, queue = [];
  let spots = [], near = null, phase = "idle", otherUi = false, otherUiAt = 0, animTimer = null;
  const uiBusy = () => { if (otherUi && Date.now() - otherUiAt > 60000) otherUi = false; return otherUi; };

  function emit(ev, d) {
    if (view !== null && ready) { try { Web.emit(view, ev, d); } catch { /* ไม่เป็นไร */ } }
    else { queue.push([ev, d]); if (queue.length > 30) queue.shift(); }
  }
  function ensureView() {
    if (view !== null) return;
    let id = null;
    try { id = Web.createView(URL, { focus: false, zIndex: 6 }); } catch (e) { console.warn(`[${RES}] hud`, e && e.message ? e.message : e); id = null; }
    if (id === null || id === undefined || (typeof id === "number" && id < 0)) { view = null; return; }
    view = id; ready = false;
    try { Web.on(id, "fish:ready", safe("ready", () => { if (view !== id) return; ready = true; const q = queue; queue = []; for (const [ev, d] of q) Web.emit(id, ev, d); })); } catch (e) { console.warn(`[${RES}] Web.on`, e && e.message ? e.message : e); }
    // สำรอง: ถ้าสัญญาณ ready มาไม่ถึงใน 2 วินาที ก็ส่งไปเลย
    setTimeout(() => { if (view === id && !ready) { ready = true; const q = queue; queue = []; for (const [ev, d] of q) { try { Web.emit(id, ev, d); } catch { /* ไม่เป็นไร */ } } } }, 2000);
  }

  function myPos() { try { return LocalPlayer.getPosition(); } catch { return null; } }
  function scan() {
    const at = myPos();
    let best = null;
    if (at) for (const s of spots) { const d = Math.hypot(s.x - at.x, s.y - at.y, (s.z - at.z) * 0.5); if (d <= s.r && (!best || d < best.d)) best = { s, d }; }
    const n = best ? best.s.id : null;
    if (n !== near) { near = n; emit("fish:near", { near: !!best, name: best ? best.s.name : "" }); }
  }
  function playCatch(anim) {
    if (!anim || uiBusy()) return;
    try { LocalPlayer.playClip(anim, { loop: true }); } catch { return; }
    if (animTimer) clearTimeout(animTimer);
    animTimer = setTimeout(() => { animTimer = null; try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }, 3000);
  }

  function start() {
    ensureView();
    on("portkey:uiOpen", (open) => { otherUi = !!open && open !== "false"; otherUiAt = Date.now(); emit("fish:hide", { hide: otherUi }); });
    on("localSpellCast", (spell) => { if (uiBusy()) return; toServer("pkfish:cast", { spell: String(spell || "") }); });
    on("pkfish:spots", (raw) => { const d = parse(raw) || {}; spots = Array.isArray(d.list) ? d.list : []; near = undefined; scan(); });
    on("pkfish:phase", (raw) => { const d = parse(raw) || {}; phase = String(d.phase || "idle"); emit("fish:phase", d); });
    on("pkfish:revelio", (raw) => emit("fish:revelio", parse(raw) || {}));
    on("pkfish:notify", (raw) => { const d = parse(raw) || {}; if (d.msg) emit("fish:toast", d); });
    on("pkfish:caught", (raw) => { const d = parse(raw) || {}; emit("fish:caught", d); playCatch(d.anim); });
    on("resourceStop", (name) => { if (name === RES && view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } view = null; } });
    try { setInterval(safe("scan", scan), 500); } catch { /* ไม่เป็นไร */ }
    toServer("pkfish:hello", {});
  }
  setTimeout(safe("start", start), 3000);
 } catch (e) { try { console.error("[Portkey_Fishing] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
