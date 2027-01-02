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
  let anims = {}, stations = [], near = null, key = "f", isOpen = false, closedAt = 0, otherUi = false, otherUiAt = 0, animTimer = null, hold = null, leaveAfter = false, animGen = 0, wasHub = false;
  const uiBusy = () => { if (otherUi && Date.now() - otherUiAt > 60000) otherUi = false; return otherUi; };

  // แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
  const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
  const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
  const tell = (ev, d) => { if (!note({ ev, d })) emit(ev, d); };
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
    hook("pot:gsnd", (raw) => { try { Events.emit("portkey:gsnd", typeof raw === "string" ? raw : JSON.stringify(raw || {})); } catch { /* ไม่มี Portkey_Effects */ } });   // v1.23.0 📍
    hook("pot:cancel", (raw) => { const d = parse(raw) || {}; if (isOpen) toServer("pkpot:cancel", { i: Number(d.i) }); });
    hook("pot:pos", (raw) => { const d = parse(raw) || {}; toServer("pkpot:pos", d.reset ? { reset: true } : { x: Number(d.x), y: Number(d.y), z: Number(d.z) }); });
    // สำรอง: ถ้าสัญญาณ ready มาไม่ถึงใน 2 วินาที ก็ส่งไปเลย
    setTimeout(() => { if (view === id && !ready) flush(id); }, 2000);
  }
  // กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
  let hudHid = false;
  Events.on("portkey:hudHide", (raw) => {
    const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
    for (const v of [view]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
  });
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
  // v1.8.0 ป้าย "กำลังปรุง" เหนือหม้อ: เซิร์ฟส่งรายการ (ตำแหน่งหม้อ + ยาในหม้อ) · ที่นี่ฉายลงจอทุก 100 มิลลิวินาที · ซ่อนตอนเปิดหน้าการ์ด
  let tags = { list: [], range: 1500, at: 0 }, tagsShown = false;
  function project(pt) {
    try {
      if (typeof Camera !== "undefined" && typeof Camera.worldToScreen === "function") {
        const f = Camera.worldToScreen(pt);
        if (f && Number.isFinite(f.x) && Number.isFinite(f.y)) return { x: f.x, y: f.y };
        if (f === null) return null;
      }
    } catch { /* ใช้วิธีคำนวณเอง */ }
    let cam = null, W = 1920, H = 1080;
    try { const sz = Web.getScreenSize(); if (sz && sz.width) { W = sz.width; H = sz.height; } } catch { /* ค่าเริ่มต้น */ }
    try { cam = Camera.capture(); } catch { cam = null; }
    if (!cam || !cam.position || !cam.rotation) return null;
    const R = Math.PI / 180, yaw = cam.rotation.yaw * R, pitch = cam.rotation.pitch * R;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const fwd = { x: cp * cy, y: cp * sy, z: sp }, right = { x: -sy, y: cy, z: 0 }, up = { x: -sp * cy, y: -sp * sy, z: cp };
    const d = { x: pt.x - cam.position.x, y: pt.y - cam.position.y, z: pt.z - cam.position.z };
    const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z;
    if (depth < 30) return null;
    const focal = (W / 2) / Math.tan((((cam.lens && cam.lens.fov) || 90) * R) / 2);
    return { x: (W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth) / W, y: (H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth) / H };
  }
  function drawTags() {
    const at = myPos(), out = [];
    if (at && !isOpen && !uiBusy()) {
      const gone = Math.floor((Date.now() - tags.at) / 1000);
      for (const T of tags.list) {
        const dist = Math.hypot(T.x - at.x, T.y - at.y, T.z - at.z);
        if (dist > tags.range) continue;
        const sp = project({ x: T.x, y: T.y, z: T.z });
        if (!sp || sp.x < -0.1 || sp.x > 1.1 || sp.y < -0.1 || sp.y > 1.1) continue;
        out.push({ st: T.st, x: sp.x, y: sp.y, k: Math.max(0.6, Math.min(1, 1.15 - dist / 1500)), more: T.more || 0, items: (T.items || []).map((it) => ({ ...it, left: Math.max(0, it.left - gone) })) });
      }
    }
    if (!out.length && !tagsShown) return;
    tagsShown = out.length > 0;
    emit("pot:tags", { list: out });
  }
  function myPos() { try { return LocalPlayer.getPosition(); } catch { return null; } }
  function scan() {
    const at = myPos();
    let best = null;
    if (at) for (const s of stations) { const d = Math.hypot(s.x - at.x, s.y - at.y, (s.z - at.z) * 0.5); if (d <= s.r && (!best || d < best.d)) best = { s, d }; }
    const n = best ? best.s.id : null;
    const hub = fpShow(best && !isOpen && !uiBusy() ? { id: "Portkey_Potion.table", x: best.s.x, y: best.s.y, z: best.s.z, d: best.d, name: best.s.name, key, text: "ปรุงยา", zCm: 130 } : null);
    if (n !== near || hub !== wasHub) { near = n; wasHub = hub; emit("pot:near", { near: !!best && !hub, name: best ? best.s.name : "", key: key.toUpperCase() }); }
    if (isOpen && !near) close(true, true);
  }
  function onKey() {
    if (isOpen) return; // v1.6.0 F ในหน้าโต๊ะปรุงยา = ปรุงยา (หน้าเว็บจัดการเอง) · ปิดด้วย Esc
    // กด F ในหน้าปรุงยา (หน้าเว็บปิดเอง) แล้วปุ่มเกมรับซ้ำ = อย่าเปิดกลับ
    if (!near || uiBusy() || Date.now() - closedAt < 500) return;
    toServer("pkpot:open", { id: near });
  }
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
  let bound = null;
  function bindKey(k) {
    if (bound) { try { Key.unbind(bound.k, "down", bound.f); } catch { /* ไม่เป็นไร */ } bound = null; }
    const f = safe(`key ${k}`, () => { if (!fpHub()) onKey(); });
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

  // v1.15.0 วัดความสูงพื้นให้เซิร์ฟวางวัตถุดิบรอบๆ จุดกลาง · ชันเกิน/น้ำ/พื้นยังไม่โหลด = null
  function groundAt(x, y, z, up, wet) {
    const tr = (types) => World.lineTrace({ x, y, z: z + up }, { x, y, z: z - up }, { objectTypes: types });
    let h = tr(["worldStatic", "shallowWater", "deepWater"]);
    if (h && /water/i.test(`${h.objectType || ""} ${h.surface || ""}`)) {
      if (!wet || h.objectType === "deepWater") return null;
      const top = h.location.z; h = tr(["worldStatic"]);
      if (!h || top - h.location.z > 60) return null;
    }
    if (!h || h.startPenetrating || !h.normal || h.normal.z < 0.75) return null;
    return Math.round(h.location.z);
  }
  function measure(d) {
    if (typeof World === "undefined" || typeof World.lineTrace !== "function" || !Array.isArray(d.pts)) return;
    const g = (x, y, up) => { try { return groundAt(x, y, d.z, up, d.wet); } catch { return null; } };
    toServer("pkpot:fgpts", { id: d.id, c: g(d.x, d.y, 300), z: d.pts.slice(0, 40).map(([x, y]) => g(x, y, Math.max(300, Math.hypot(x - d.x, y - d.y) * 0.5 + 200))) });
  }

  function start() {
    ensureView();
    on("pkpot:fgask", (raw) => measure(parse(raw) || {}));
    on("portkey:uiOpen", (v) => { if (isOpen) return; otherUi = !!v && v !== "false"; otherUiAt = Date.now(); emit("pot:hidehud", { hide: otherUi }); });
    on("portkey:fPress", (id) => { if (id === "Portkey_Potion.table") onKey(); });
    on("pkpot:snds", (raw) => emit("pot:snds", parse(raw) || {}));   // v1.23.0 📍 เสียงที่แอดมินเลือก
    on("pkpot:stations", (raw) => {
      const d = parse(raw) || {};
      stations = Array.isArray(d.list) ? d.list : [];
      if (d.anims && typeof d.anims === "object") anims = d.anims;
      const k = /^[a-z0-9_]{1,20}$/.test(String(d.key || "")) ? String(d.key) : "f";
      if (k !== key || !bound) { key = k; bindKey(k); }
      near = undefined; scan();
    });
    on("pkpot:ui", (raw) => {
      const d = parse(raw) || {};
      ensureView();
      if (!isOpen) { isOpen = true; focus(true); try { Events.emit("portkey:uiOpen", true); } catch { /* ไม่เป็นไร */ } enterAnim(); }
      emit("pot:ui", d);
    });
    on("pkpot:close", (raw) => { const d = parse(raw) || {}; if (d.brewed && isOpen) emit("pot:quiet", {}); close(false); });
    on("pkpot:tags", (raw) => { const d = parse(raw) || {}; tags = { list: Array.isArray(d.list) ? d.list : [], range: Number(d.range) || 1500, at: Date.now() }; drawTags(); });
    on("pkpot:notify", (raw) => { const d = parse(raw) || {}; if (d.msg) tell("pot:toast", d); });
    on("pkpot:anim", (raw) => playAnim(parse(raw) || {}));
    on("resourceStop", (name) => {
      if (name !== RES) return;
      if (bound) { try { Key.unbind(bound.k, "down", bound.f); } catch { /* ไม่เป็นไร */ } bound = null; }
      clearAnim(); hold = null; leaveAfter = false;
      if (isOpen) { isOpen = false; focus(false); stopClip(); try { Events.emit("portkey:uiOpen", false); } catch { /* ไม่เป็นไร */ } }
      if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } view = null; }
    });
    try { setInterval(safe("scan", scan), 250); } catch { /* ไม่เป็นไร */ }
    try { setInterval(safe("tags", drawTags), 100); } catch { /* ไม่เป็นไร */ }
    bindKey(key);
    toServer("pkpot:hello", {});
  }
  setTimeout(safe("start", start), 3000);
 } catch (e) { try { console.error("[Portkey_Potion] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
