// =====================================================================
// sixski-warp (ฝั่งผู้เล่น)  v1.5.0 — เตาผงฟลู ชื่อสถานที่ และหมุดบนแผนที่
// - ป้ายกระดาษลอยเหนือเตา: ไกล = ชื่อ · ใกล้ = ปุ่ม F (ระยะมองเห็นตั้งที่ Portkey_Props)
// - กด F ที่เตา = เปิดหน้าต่างเลือกสถานที่ (ลากย้ายได้ จำตำแหน่ง · โหมดมืดตาม /ondark)
// - เตาผงฟลู (alt): ไม่มีป้าย ไม่มีปุ่ม F · เดินไปใกล้แล้วกด Alt · ป้ายและ F มีเฉพาะเสาของแอดมิน (เซิร์ฟส่งให้แอดมินเท่านั้น)
// - ปุ่ม F ใช้ร่วมกับ resource อื่น (portkey:fClaim): ทำงานเฉพาะป้ายที่ใกล้ที่สุด
// - แจ้งเตือนทั้งหมดส่งเข้าแจ้งเตือนกลาง (sixski-hud) ไม่มี = Game.notify
// ทุกอย่างอยู่ใน try: ถ้าคำสั่งไหนไม่มีในเกมเวอร์ชันนี้ ระบบนี้ปิดตัวเองเงียบ ๆ ไม่ทำให้เข้าเซิร์ฟไม่ได้
// =====================================================================
(() => {
 try {
  const RES = "sixski-warp";
  const URL = (n) => `fw://resources/${RES}/ui/${n}.html`;
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
  const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
  function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(text); } catch { /* ไม่เป็นไร */ } }
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { console.warn(`[${RES}] ${label}:`, e && e.message ? e.message : e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { console.warn(`[${RES}] listen ${name}:`, e && e.message ? e.message : e); } };

  // ---------------- HUD (ป้ายลอย) ----------------
  let hud = null, hudReady = false, queue = [];
  let stations = [], useRange = 250, look = { rangeM: 30, fade: 50 }, near = null;
  let otherUi = false, otherUiAt = 0, waitUntil = 0, nearD = Infinity, dark = false, hudHid = false;
  const isTrue = (v) => v === true || v === "true";
  const claims = {};   // res -> { d, t } ป้าย F ของ resource อื่น
  function iAmNearest(d) { const now = Date.now(); for (const c of Object.values(claims)) if (now - c.t < 250 && c.d < d) return false; return true; }
  const uiBusy = () => { if (otherUi && Date.now() - otherUiAt > 60000) otherUi = false; return otherUi; };
  function hudEmit(ev, d) {
    if (hud !== null && hudReady) { try { Web.emit(hud, ev, d); } catch { /* ไม่เป็นไร */ } }
    else queue.push([ev, d]);
  }
  function hudCreate() {
    if (hud !== null) return;
    try { hud = Web.createView(URL("hud"), { focus: false, zIndex: 5 }); } catch (e) { console.warn(`[${RES}] hud`, e && e.message ? e.message : e); hud = null; return; }
    const id = hud;
    Web.on(id, "hud:ready", safe("ready", () => { if (hud !== id) return; hudReady = true; if (hudHid) Web.hideView(id); const q = queue; queue = []; for (const [ev, d] of q) Web.emit(id, ev, d); }));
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
  function frame() {
    if (hud === null || !hudReady) return;
    const out = [], canF = !!near && !near.alt && win === null && !uiBusy();
    if (canF) { try { Events.emit("portkey:fClaim", { res: RES, d: nearD }); } catch { /* ไม่เป็นไร */ } }
    const hub = fpShow(canF ? { id: "sixski-warp.post", x: near.x, y: near.y, z: near.lz, d: nearD, name: near.name, text: "{ชื่อ}", zCm: 0 } : null);
    const showF = canF && !hub && iAmNearest(nearD);
    let cam = null; if (!uiBusy() && win === null) { try { cam = Camera.capture(); } catch { cam = null; } }
    const me = cam ? myPos() : null;
    if (cam && cam.position && cam.rotation) {
      const c = cam.position, RAD = Math.PI / 180, fov = (cam.lens && cam.lens.fov) || 90;
      const yaw = cam.rotation.yaw * RAD, pitch = cam.rotation.pitch * RAD;
      const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
      const fwd = { x: cp * cy, y: cp * sy, z: sp }, right = { x: -sy, y: cy, z: 0 }, up = { x: -sp * cy, y: -sp * sy, z: cp };
      let W = 1920, H = 1080; try { const sz = Web.getScreenSize(); if (sz && sz.width) { W = sz.width; H = sz.height; } } catch { /* ค่าเริ่มต้น */ }
      const focal = (W / 2) / Math.tan((fov * RAD) / 2), max = look.rangeM * 100, fade = max * (look.fade / 100);
      for (const s of stations) {
        if (s.alt || (hub && canF && near.id === s.id)) continue;   // ตัวกลางวาดป้ายเสานี้อยู่
        const d = { x: s.x - c.x, y: s.y - c.y, z: s.lz - c.z };
        const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z; if (depth < 30) continue;
        const camD = Math.hypot(d.x, d.y, d.z);
        // v1.2.1 ระยะมองเห็นวัดจากตัวละคร (กล้องอยู่หลังตัวหลายเมตร ตั้งระยะสั้นแล้วป้ายหาย) · ในระยะกด F เห็นชัดเต็มที่เสมอ
        const dist = me ? Math.hypot(s.x - me.x, s.y - me.y, s.z + 95 - me.z) : camD, inF = !!near && near.id === s.id;
        if (dist > max && !inF) continue;
        const sx = W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth, sy2 = H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth;
        if (sx < -300 || sx > W + 300 || sy2 < -200 || sy2 > H + 200) continue;
        out.push({ id: s.id, name: s.name, x: sx / W, y: sy2 / H, s: Math.max(0.5, Math.min(1.15, 1.25 - camD / 2400)), a: !inF && dist > fade && max > fade ? Math.max(0, 1 - (dist - fade) / (max - fade)) : 1, near: showF && near.id === s.id });
      }
    }
    try { Web.emit(hud, "hud:labels", out); } catch { /* ไม่เป็นไร */ }
  }
  function myPos() { try { return LocalPlayer.getPosition(); } catch { return null; } }
  function scan() {
    const at = myPos(); let best = null, bd = Infinity;
    if (at) for (const s of stations) { const d = Math.hypot(s.x - at.x, s.y - at.y); if (d < (s.r || useRange) && Math.abs(s.z + 95 - at.z) < 300 && d < bd) { bd = d; best = s; } }
    near = best; nearD = best ? Math.hypot(bd, best.z + 95 - at.z) : Infinity;
    if (win !== null && !best) winClose(); // เดินออกจากสถานี = ปิดหน้าต่าง
    if (!altDown()) swallow(!!near && !!near.alt && !uiBusy()); // ยืนที่เตา = เกมไม่ได้ยินปุ่ม Alt
  }
  // ---------------- เตาผงฟลู: ปุ่ม Alt ----------------
  let swallowed = false;
  function altDown() { try { return !!Key.isDown("alt"); } catch { return false; } }
  function swallow(v) { if (swallowed === v) return; try { Game.setKeySwallowed("alt", v); swallowed = v; } catch { /* เกมรุ่นเก่า: Alt ยังใช้ได้ */ } }
  /** หมากรุก / ไพ่ จองปุ่ม Alt ไว้ตอนเล็งโต๊ะอยู่ = ให้เปิดโต๊ะแทน */
  function altTaken() { try { return Game.swallowedKeys().some((k) => String(k.key).toLowerCase() === "alt" && k.holders.some((r) => r !== RES)); } catch { return false; } }
  function pressAlt() {
    if (win !== null) { if (winAlt()) winClose(); return; }
    scan();
    if (!near || !near.alt || Date.now() < waitUntil || uiBusy() || altTaken()) return;
    waitUntil = Date.now() + 800;
    Events.emitServer("pkwarp:open", { id: near.id });
  }
  function winAlt() { const id = winData && winData.station && winData.station.id, s = stations.find((x) => x.id === id); return !!(s && s.alt); }

  // ---------------- v1.5.0 หมุดบนแผนที่ (หมุดใช้ร่วมกันทุก resource และค้างหลังปิด resource จึงต้องเก็บเอง) ----------------
  const PIN = "pkwarp:area:"; let pins = new Set();
  function setPins(list) {
    const next = new Set();
    for (const a of list) if (a && a.id && [a.x, a.y, a.z].every(Number.isFinite)) { next.add(a.id); try { Blips.setMarker(PIN + a.id, a.x, a.y, a.z, undefined, String(a.n || "")); } catch { /* เกมรุ่นเก่า */ } }
    for (const id of pins) if (!next.has(id)) { try { Blips.remove(PIN + id); } catch { /* ไม่เป็นไร */ } }
    pins = next;
  }

  // ---------------- หน้าต่างรายชื่อสถานที่ ----------------
  let win = null, winReady = false, winData = null, typing = false;
  function winOpen(d) {
    winData = d;
    if (win !== null) { if (winReady) Web.emit(win, "warp:data", d); return; }
    try { win = Web.createView(URL("warp"), { focus: true, zIndex: 130 }); } catch (e) { notify(`เปิดหน้าต่างผงฟลูไม่ได้: ${e && e.message ? e.message : e}`, false); win = null; return; }
    const id = win;
    try { Events.emit("portkey:uiOpen", true); } catch { /* ไม่เป็นไร */ }
    hudEmit("hud:hide", { hide: true });
    Web.on(id, "warp:ready", safe("warp ready", () => { if (win !== id) return; winReady = true; Web.emit(id, "warp:dark", { on: dark }); Web.emit(id, "warp:data", winData); }));
    Web.on(id, "warp:act", safe("warp act", (raw) => {
      const a = parse(raw) || {};
      if (a.type === "close") return winClose();
      if (a.type === "alt") { if (winAlt()) winClose(); return; }
      if (a.type === "typing") { typing = !!a.on; return; }
      if (a.type === "go") return Events.emitServer("pkwarp:go", { id: a.id });
      if (a.type === "pos") return Events.emitServer("pkwarp:pos", { x: a.x, y: a.y });
    }));
  }
  function winClose(silent) {
    if (win === null) return;
    try { Web.destroyView(win); } catch { /* ไม่เป็นไร */ }
    win = null; winReady = false; winData = null; typing = false;
    waitUntil = Math.max(waitUntil, Date.now() + 300); // ปุ่มที่กดปิด ไม่เปิดกลับซ้ำ
    try { Events.emit("portkey:uiOpen", false); } catch { /* ไม่เป็นไร */ }
    hudEmit("hud:hide", { hide: false });
    if (!silent) { try { Events.emitServer("pkwarp:close", {}); } catch { /* ไม่เป็นไร */ } }
  }
  function pressF() {
    if (win !== null) { if (!winAlt() && !typing) winClose(); return; }
    if (!near || near.alt || Date.now() < waitUntil || uiBusy() || (!fpHub() && !iAmNearest(nearD))) return;
    waitUntil = Date.now() + 800;
    Events.emitServer("pkwarp:open", { id: near.id });
  }
  function bind(k, fn) { const f = safe("key " + k, fn); try { Key.bind(k, "down", f); return true; } catch { try { Key.bind(k, f); return true; } catch { return false; } } }

  function start() {
    hudCreate();
    try { setInterval(safe("frame", frame), 33); } catch { /* ไม่เป็นไร */ }
    try { setInterval(safe("scan", scan), 250); } catch { /* ไม่เป็นไร */ }
    on("portkey:fPress", (id) => { if (id === "sixski-warp.post" && win === null) pressF(); });
    if (!bind("f", () => { if (win !== null || !fpHub()) pressF(); })) console.warn(`[${RES}] bind F failed`);
    if (!bind("alt", pressAlt)) console.warn(`[${RES}] bind Alt failed`);
    on("portkey:uiOpen", (open) => { if (win !== null) return; otherUi = !!open && open !== "false"; otherUiAt = Date.now(); hudEmit("hud:hide", { hide: otherUi }); });
    on("pkwarp:stations", (raw) => {
      const d = parse(raw) || {};
      stations = Array.isArray(d.list) ? d.list : [];
      useRange = (Number(d.range) || 2.5) * 100;
      if (d.look) look = { rangeM: Number(d.look.rangeM) || 30, fade: Number.isFinite(Number(d.look.fade)) ? Number(d.look.fade) : 50 };
      scan();
    });
    on("pkwarp:list", (raw) => winOpen(parse(raw) || {}));
    on("pkwarp:done", () => winClose(true));
    on("pkwarp:found", (raw) => { const d = parse(raw) || {}; if (d.name) notify(`ค้นพบ ${d.name} · เดินทางมาที่นี่ด้วยผงฟลูได้แล้ว`, true); });
    on("pkwarp:notify", (raw) => { const d = parse(raw) || {}; if (d.msg) notify(d.msg, d.ok !== false); });
    on("pkwarp:pins", (raw) => { const d = parse(raw) || {}; setPins(Array.isArray(d.list) ? d.list : []); });
    on("pkwarp:area", (raw) => { const d = parse(raw) || {}; if (d.th && !note({ ev: "place:in", d: { th: String(d.th), en: String(d.en || "") } })) notify(d.th, true); });
    on("playerRegionChanged", (r) => { Events.emitServer("pkwarp:region", { r: String(r || "").slice(0, 60) }); });
    on("portkey:fClaim", (raw) => { const c = parse(raw); if (c && c.res && c.res !== RES) claims[c.res] = { d: Number(c.d), t: Date.now() }; });
    on("portkey:dark", (raw) => { dark = isTrue(raw); if (win !== null && winReady) Web.emit(win, "warp:dark", { on: dark }); });
    try { Events.emit("portkey:darkWho", "1"); } catch { /* ไม่เป็นไร */ }
    // กด H หรือหมดสติ (sixski-hud) = ซ่อนป้ายเตาด้วย
    on("portkey:hudHide", (raw) => { const h = isTrue(raw); if (!h && !hudHid) return; hudHid = h; if (hud !== null && hudReady) { if (h) Web.hideView(hud); else Web.showView(hud); } });
    on("resourceStop", (name) => {
      if (name !== RES) return;
      winClose(true); swallow(false); setPins([]);
      if (hud !== null) { try { Web.destroyView(hud); } catch { /* ไม่เป็นไร */ } hud = null; }
    });
    try { Events.emitServer("pkwarp:hello", {}); } catch { /* ไม่เป็นไร */ }
  }
  setTimeout(safe("start", start), 3500);
 } catch (e) { try { console.error("[sixski-warp] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
