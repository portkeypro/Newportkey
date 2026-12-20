// =====================================================================
// Portkey_Potion (ฝั่งผู้เล่น)  v1.1.0
// - ยืนใกล้โต๊ะปรุงยา: ขึ้นป้าย "กด F ปรุงยา" · กด F = ขอเปิดหน้าปรุงยา (เซิร์ฟตรวจระยะเอง)
// - หน้า ui/hud.html: ป้าย · ข้อความ · หน้าปรุงยา (รับเมาส์ตอนเปิด) · v1.6.0 Esc = ปิด · F = ปรุงยาสูตรที่เลือก
// - เซิร์ฟสั่งท่า (ใส่วัตถุดิบ / ดื่มยา) ผ่าน pkpot:anim
// - v1.1.0 ท่าที่โต๊ะ: เปิดหน้า = เดินเข้าโต๊ะ แล้วยืนคนหม้อวน · ใส่วัตถุดิบเสร็จกลับมาคนหม้อต่อ · ปิดหน้า = ออกจากโต๊ะ
// ทุกอย่างอยู่ใน try: ถ้าคำสั่งไหนไม่มีในเกมเวอร์ชันนี้ ระบบนี้ปิดตัวเองเงียบ ๆ ไม่ทำให้เข้าเซิร์ฟไม่ได้
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Potion";
  const URL = `fw://resources/${RES}/ui/hud.html`;
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { console.warn(`[${RES}] ${label}:`, e && e.message ? e.message : e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { console.warn(`[${RES}] listen ${name}:`, e && e.message ? e.message : e); } };
  const toServer = (ev, d) => { try { Events.emitServer(ev, JSON.stringify(d || {})); } catch (e) { console.warn(`[${RES}] emitServer ${ev}:`, e && e.message ? e.message : e); } };

  let view = null, ready = false, queue = [];
  let anims = {}, stations = [], near = null, key = "f", isOpen = false, closedAt = 0, otherUi = false, otherUiAt = 0, animTimer = null, hold = null, leaveAfter = false, animGen = 0;
  const uiBusy = () => { if (otherUi && Date.now() - otherUiAt > 60000) otherUi = false; return otherUi; };

  function emit(ev, d) {
    if (view !== null && ready) { try { Web.emit(view, ev, d); } catch { /* ไม่เป็นไร */ } }
    else { queue.push([ev, d]); if (queue.length > 30) queue.shift(); }
  }
  function flush(id) { ready = true; const q = queue; queue = []; for (const [ev, d] of q) { try { Web.emit(id, ev, d); } catch { /* ไม่เป็นไร */ } } }
  function ensureView() {
    if (view !== null) return;
    let id = null;
    try { id = Web.createView(URL, { focus: false, zIndex: 7 }); } catch (e) { console.warn(`[${RES}] hud`, e && e.message ? e.message : e); id = null; }
    if (id === null || id === undefined || (typeof id === "number" && id < 0)) { view = null; return; }
    view = id; ready = false;
    const hook = (ev, fn) => { try { Web.on(id, ev, safe(ev, fn)); } catch (e) { console.warn(`[${RES}] Web.on ${ev}`, e && e.message ? e.message : e); } };
    hook("pot:ready", () => { if (view === id) flush(id); });
    hook("pot:brew", (raw) => { const d = parse(raw) || {}; if (isOpen) toServer("pkpot:brew", { recipe: String(d.recipe || "") }); });
    hook("pot:collect", () => { if (isOpen) toServer("pkpot:collect", {}); });
    hook("pot:close", () => close(true));
    hook("pot:cancel", (raw) => { const d = parse(raw) || {}; if (isOpen) toServer("pkpot:cancel", { i: Number(d.i) }); });
    hook("pot:pos", (raw) => { const d = parse(raw) || {}; toServer("pkpot:pos", d.reset ? { reset: true } : { x: Number(d.x), y: Number(d.y), z: Number(d.z) }); });
    // สำรอง: ถ้าสัญญาณ ready มาไม่ถึงใน 2 วินาที ก็ส่งไปเลย
    setTimeout(() => { if (view === id && !ready) flush(id); }, 2000);
  }
  function focus(v) { if (view === null) return; try { Web.focusView(view, !!v); } catch (e) { console.warn(`[${RES}] focusView`, e && e.message ? e.message : e); } }
  // v1.5.1 force = เดินออกห่างโต๊ะ/หยุด resource: ตัดท่าทันที · ปิดหน้าต่างเอง: ท่าใส่วัตถุดิบเล่นต่อจนจบแล้วค่อยออกจากโต๊ะ
  function close(tellServer, force) {
    if (!isOpen) return;
    isOpen = false; closedAt = Date.now();
    if (hold && !force) leaveAfter = true; else { hold = null; leaveAnim(); }
    emit("pot:hide", {});
    focus(false);
    try { Events.emit("portkey:uiOpen", false); } catch { /* ไม่เป็นไร */ }
    if (tellServer) toServer("pkpot:close", {});
  }
  function myPos() { try { return LocalPlayer.getPosition(); } catch { return null; } }
  function scan() {
    const at = myPos();
    let best = null;
    if (at) for (const s of stations) { const d = Math.hypot(s.x - at.x, s.y - at.y, (s.z - at.z) * 0.5); if (d <= s.r && (!best || d < best.d)) best = { s, d }; }
    const n = best ? best.s.id : null;
    if (n !== near) { near = n; emit("pot:near", { near: !!best, name: best ? best.s.name : "", key: key.toUpperCase() }); }
    if (isOpen && !near) close(true, true);
  }
  function onKey() {
    if (isOpen) return; // v1.6.0 F ในหน้าโต๊ะปรุงยา = ปรุงยา (หน้าเว็บจัดการเอง) · ปิดด้วย Esc
    // กด F ในหน้าปรุงยา (หน้าเว็บปิดเอง) แล้วปุ่มเกมรับซ้ำ = อย่าเปิดกลับ
    if (!near || uiBusy() || Date.now() - closedAt < 500) return;
    toServer("pkpot:open", { id: near });
  }
  let bound = null;
  function bindKey(k) {
    if (bound) { try { Key.unbind(bound.k, "down", bound.f); } catch { /* ไม่เป็นไร */ } bound = null; }
    const f = safe(`key ${k}`, onKey);
    try { Key.bind(k, "down", f); bound = { k, f }; return; } catch { /* ลองแบบเก่า */ }
    try { Key.bind(k, f); bound = { k, f }; } catch (e) { console.warn(`[${RES}] bind ${k} failed`, e && e.message ? e.message : e); }
  }
  const clip = (c, loop) => { if (!c) return false; try { LocalPlayer.playClip(c, { loop: !!loop }); return true; } catch { return false; } };
  const stopClip = () => { try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } };
  const clearAnim = () => { animGen++; if (animTimer) { clearTimeout(animTimer); animTimer = null; } };
  // ยืนคนหม้อวน (ระหว่างเปิดหน้าปรุงยา)
  function loopAnim() { clearAnim(); if (isOpen && anims.loop) clip(anims.loop, true); }
  const later = (fn, ms) => { const g = animGen; animTimer = setTimeout(() => { if (g !== animGen) return; animTimer = null; fn(); }, ms); };
  // เปิดหน้า: เดินเข้าโต๊ะ แล้วคนหม้อ
  function enterAnim() {
    if (hold) { leaveAfter = false; return; } // v1.5.1 เปิดใหม่ระหว่างใส่วัตถุดิบ: เล่นต่อจนจบแล้วคนหม้อ
    clearAnim();
    if (anims.enter && clip(anims.enter, false)) later(loopAnim, Math.max(200, Number(anims.enterMs) || 1500));
    else loopAnim();
  }
  // ปิดหน้า: ออกจากโต๊ะ แล้วหยุด
  function leaveAnim() {
    clearAnim();
    if (anims.exit && clip(anims.exit, false)) later(stopClip, Math.max(200, Number(anims.exitMs) || 1500));
    else if (anims.loop || anims.enter) stopClip();
  }
  // ท่าที่เซิร์ฟสั่ง (ใส่วัตถุดิบ / ดื่ม): ครบเวลาแล้ว back = กลับไปคนหม้อ (ถ้ายังเปิดหน้าอยู่) ไม่งั้นหยุด
  function playAnim(d) {
    const clips = (Array.isArray(d.clips) ? d.clips : []).filter((x) => typeof x === "string" && x);
    if (!clips.length) return;
    clearAnim();
    const end = Date.now() + Math.max(500, Number(d.ms) || 3000);
    hold = d.back ? { end } : null; leaveAfter = false;
    let i = 0;
    const step = () => {
      if (Date.now() >= end) {
        const wasHold = hold; hold = null;
        if (wasHold && leaveAfter) { leaveAfter = false; leaveAnim(); return; } // ปิดหน้าต่างไปแล้ว: ออกจากโต๊ะ
        if (d.back && isOpen && anims.loop) loopAnim(); else stopClip();
        return;
      }
      clip(clips[i % clips.length], false);
      i++;
      later(step, Math.min(end - Date.now(), clips.length > 1 ? 1500 : 60000));
    };
    step();
  }

  function start() {
    ensureView();
    on("portkey:uiOpen", (v) => { if (isOpen) return; otherUi = !!v && v !== "false"; otherUiAt = Date.now(); emit("pot:hidehud", { hide: otherUi }); });
    on("pkpot:stations", (raw) => {
      const d = parse(raw) || {};
      stations = Array.isArray(d.list) ? d.list : [];
      if (d.anims && typeof d.anims === "object") anims = d.anims;
      const k = /^[a-z0-9]$/.test(String(d.key || "")) ? String(d.key) : "f";
      if (k !== key || !bound) { key = k; bindKey(k); }
      near = undefined; scan();
    });
    on("pkpot:ui", (raw) => {
      const d = parse(raw) || {};
      ensureView();
      if (!isOpen) { isOpen = true; focus(true); try { Events.emit("portkey:uiOpen", true); } catch { /* ไม่เป็นไร */ } enterAnim(); }
      emit("pot:ui", d);
    });
    on("pkpot:close", () => close(false));
    on("pkpot:notify", (raw) => { const d = parse(raw) || {}; if (d.msg) emit("pot:toast", d); });
    on("pkpot:anim", (raw) => playAnim(parse(raw) || {}));
    on("resourceStop", (name) => {
      if (name !== RES) return;
      if (bound) { try { Key.unbind(bound.k, "down", bound.f); } catch { /* ไม่เป็นไร */ } bound = null; }
      clearAnim(); hold = null; leaveAfter = false;
      if (isOpen) { isOpen = false; focus(false); stopClip(); try { Events.emit("portkey:uiOpen", false); } catch { /* ไม่เป็นไร */ } }
      if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } view = null; }
    });
    try { setInterval(safe("scan", scan), 500); } catch { /* ไม่เป็นไร */ }
    bindKey(key);
    toServer("pkpot:hello", {});
  }
  setTimeout(safe("start", start), 3000);
 } catch (e) { try { console.error("[Portkey_Potion] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
