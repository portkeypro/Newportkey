// =====================================================================
// sixski-pets (ฝั่งผู้เล่น)  v1.14.0
// - 📖 สมุดสัตว์เลี้ยง: ปุ่ม Z (แอดมินเปลี่ยนได้) · /petbook · คลิกขวาไข่ในกระเป๋า
// - ป้ายภาษาไทยลอยบนหัว NPC ตลอด (v1.2.0) · เข้าใกล้ = ขึ้น "กด F" · กด F เปิดร้าน / รับซื้อ
// - 🥚 ไข่ครบเวลาฟัก = รูปไข่วาบที่ขอบจอ (v1.9.1)
// ทุกอย่างอยู่ใน try: ถ้าคำสั่งไหนไม่มีในเกมเวอร์ชันนี้ ระบบนี้ปิดตัวเองเงียบ ๆ ไม่ทำให้เข้าเซิร์ฟไม่ได้
// =====================================================================
(() => {
 try {
  const RES = "sixski-pets";
  const URL = (f) => `fw://resources/${RES}/ui/${f}.html`;
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  // แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
  const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
  const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
  const notify = (t, ok) => { if (note({ text: String(t), ok })) return; try { Game.notify(t); } catch { /* ไม่เป็นไร */ } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { console.warn(`[${RES}] ${label}:`, e && e.message ? e.message : e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { console.warn(`[${RES}] listen ${name}:`, e && e.message ? e.message : e); } };
  const bindKey = (k, fn) => { try { Key.bind(k, "down", fn); return true; } catch { try { Key.bind(k, fn); return true; } catch (e) { console.warn(`[${RES}] bind ${k}:`, e && e.message ? e.message : e); return false; } } };
  const unbindKey = (k, fn) => { try { Key.unbind(k, "down", fn); } catch { try { Key.unbind(k, fn); } catch { /* ไม่เป็นไร */ } } };

  let npcs = [], rangeM = 3, near = null;
  let label = { on: true, rangeM: 30, fade: 72, heightCm: 0 };   // ป้ายบนหัว NPC (v1.2.0)
  let otherUi = false;                                  // มีหน้าต่างอื่นเปิดอยู่ (เมนู ADMIN / กระเป๋า / พร็อพ)
  // ---------------- แถบ "F · ชื่อร้าน" ล่างจอ (เฉพาะตอนแอดมินปิดป้ายบนหัว NPC) ----------------
  let hud = null, hudReady = false;
  const nearBar = () => !!near && !label.on;
  function hudSend() { if (hud !== null && hudReady) { try { Web.emit(hud, "hud:state", { near: nearBar() ? { name: near.name, kind: near.kind } : null }); } catch { /* ไม่เป็นไร */ } } }
  function hudSync() {
    if (!nearBar()) { if (hud !== null) { try { Web.destroyView(hud); } catch { /* ไม่เป็นไร */ } hud = null; hudReady = false; } return; }
    if (hud !== null) return hudSend();
    try { hud = Web.createView(URL("hud"), { focus: false, zIndex: 6 }); } catch (e) { console.warn(`[${RES}] hud`, e && e.message ? e.message : e); hud = null; return; }
    const id = hud;
    Web.on(id, "hud:ready", safe("hud ready", () => { if (hud !== id) return; hudReady = true; hudSend(); }));
  }
  let cardKey = "z";

  // ---------------- ร้าน / รับซื้อ ----------------
  let shop = null, shopReady = false, shopData = null;
  function shopOpen(d) {
    shopData = d;
    if (shop !== null) { if (shopReady) Web.emit(shop, "shop:data", d); return; }
    try { shop = Web.createView(URL("shop"), { focus: true, zIndex: 130 }); } catch (e) { notify(`เปิดร้านไม่ได้: ${e && e.message ? e.message : e}`); shop = null; return; }
    const id = shop;
    try { Events.emit("portkey:uiOpen", true); } catch { /* ไม่เป็นไร */ }
    eggSync();
    Web.on(id, "shop:ready", safe("shop ready", () => { if (shop !== id) return; shopReady = true; Web.emit(id, "shop:data", shopData); }));
    Web.on(id, "shop:act", safe("shop act", (raw) => {
      const d = parse(raw) || {};
      if (d.type === "close") return shopClose();
      Events.emitServer("pets:shopAct", { ...d, id: shopData && shopData.id });
    }));
  }
  function shopClose() {
    if (shop === null) return;
    try { Web.destroyView(shop); } catch { /* ไม่เป็นไร */ }
    shop = null; shopReady = false; eggSync();
    try { Events.emit("portkey:uiOpen", false); } catch { /* ไม่เป็นไร */ }
  }
  // ---------------- 📖 สมุดสัตว์เลี้ยง (v1.9.0) ----------------
  let book = null, bookReady = false, bookData = null, bookKey = "", bookLive = null;
  const BOOK_URL = URL("book/book");
  function bookOpen(d) {
    bookData = d;
    if (book !== null) { if (bookReady) Web.emit(book, "book:data", d); return; }
    if (!d.open) return;
    if (shop !== null) shopClose();
    try { book = Web.createView(BOOK_URL, { focus: true, zIndex: 132 }); } catch (e) { notify(`เปิดสมุดไม่ได้: ${e && e.message ? e.message : e}`); book = null; return; }
    const id = book;
    try { Events.emit("portkey:uiOpen", true); } catch { /* ไม่เป็นไร */ }
    Web.on(id, "book:ready", safe("book ready", () => { if (book !== id) return; bookReady = true; Web.emit(id, "book:data", bookData); }));
    try { bookLive = setInterval(safe("book live", () => { if (book === id && bookReady) Events.emitServer("pets:bookAct", { type: "live" }); }), 15000); } catch { /* ไม่เป็นไร */ }
    eggSync();
    Web.on(id, "book:act", safe("book act", (raw) => {
      const a = parse(raw) || {};
      if (a.type === "close") return bookClose();
      Events.emitServer("pets:bookAct", a);
    }));
  }
  function bookClose() {
    if (book === null) return;
    try { Web.destroyView(book); } catch { /* ไม่เป็นไร */ }
    book = null; bookReady = false;
    if (bookLive !== null) { try { clearInterval(bookLive); } catch { /* ไม่เป็นไร */ } bookLive = null; }
    try { Events.emit("portkey:uiOpen", false); } catch { /* ไม่เป็นไร */ }
    eggSync();
  }
  // v1.9.1 🥚 ไข่ครบเวลาฟัก: รูปไข่มีปีกเรืองแสงจางๆ วาบๆ ที่ขอบจอขวาล่าง (กดไม่ได้ · ซ่อนตอนเปิดหน้าต่างอื่น · หายเมื่อกดฟักในสมุด)
  let eggView = null, eggReady = false;
  function eggSync() {
    const want = eggReady && book === null && shop === null && !otherUi;
    if (want && eggView === null) { try { eggView = Web.createView(URL("egg"), { focus: false, zIndex: 5 }); } catch (e) { console.warn(`[${RES}] egg`, e && e.message ? e.message : e); eggView = null; } }
    else if (!want && eggView !== null) { try { Web.destroyView(eggView); } catch { /* ไม่เป็นไร */ } eggView = null; }
  }
  const toggleBook = () => { if (book !== null) bookClose(); else if (shop === null) Events.emitServer("pets:bookAct", { type: "open" }); };
  const pressF = () => { if (near && shop === null) Events.emitServer("pets:npc", { id: near.id }); };

  // ---------------- ป้ายบนหัว NPC (v1.2.0) ----------------
  // คำนวณตำแหน่งหัว NPC บนจอจากกล้อง แล้ววาดในหน้าเว็บโปร่งใส (ฟอนต์เกมไม่มีภาษาไทย)
  const HEAD_CM = 100;
  let lView = null, lReady = false, lTimer = null, lFail = 0;
  const lSeen = {};
  // กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
  let hudHid = false;
  Events.on("portkey:hudHide", (raw) => {
    const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
    for (const v of [hud, lView, eggView]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
  });
  on("portkey:uiOpen", (open) => { otherUi = !!open && open !== "false"; eggSync(); });
  function labelsDefs() { if (lView !== null && lReady) { try { Web.emit(lView, "labels:defs", npcs.map((n) => ({ id: n.id, kind: n.kind, name: n.name }))); } catch { /* ไม่เป็นไร */ } } }
  function labelsStop() {
    if (lTimer !== null) { try { clearInterval(lTimer); } catch { /* ไม่เป็นไร */ } lTimer = null; }
    if (lView !== null) { try { Web.destroyView(lView); } catch { /* ไม่เป็นไร */ } lView = null; lReady = false; }
  }
  function labelsSync() {
    if (!label.on || !npcs.length || lFail > 3) return labelsStop();
    if (lView === null) {
      try { lView = Web.createView(URL("labels"), { focus: false, zIndex: 4 }); } catch (e) { lFail++; console.warn(`[${RES}] labels`, e && e.message ? e.message : e); lView = null; return; }
      const id = lView;
      Web.on(id, "labels:ready", safe("labels ready", () => { if (lView !== id) return; lReady = true; labelsDefs(); }));
    } else labelsDefs();
    if (lTimer === null) lTimer = setInterval(safe("labels frame", labelsFrame), 33);
  }
  function labelsFrame() {
    if (lView === null || !lReady) return;
    const out = [];
    const hidden = shop !== null || otherUi;
    let view = null, me3 = null;
    if (!hidden) { try { view = Camera.capture(); } catch { view = null; } try { me3 = LocalPlayer.getPosition(); } catch { me3 = null; } }
    if (view && view.position && view.rotation) {
      const cam = view.position, RAD = Math.PI / 180;
      const fovDeg = (view.lens && view.lens.fov) || 90;
      const yaw = view.rotation.yaw * RAD, pitch = view.rotation.pitch * RAD;
      const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
      const fwd = { x: cp * cy, y: cp * sy, z: sp }, right = { x: -sy, y: cy, z: 0 }, up = { x: -sp * cy, y: -sp * sy, z: cp };
      let W = 1920, H = 1080;
      try { const sz = Web.getScreenSize(); if (sz && sz.width) { W = sz.width; H = sz.height; } } catch { /* ใช้ค่าเริ่มต้น */ }
      const focal = (W / 2) / Math.tan((fovDeg * RAD) / 2);
      const maxCm = label.rangeM * 100, fadeCm = maxCm * (label.fade / 100), now = Date.now();
      for (const n of npcs) {
        const p = { x: n.x, y: n.y, z: n.z + HEAD_CM + label.heightCm };
        const d = { x: p.x - cam.x, y: p.y - cam.y, z: p.z - cam.z };
        const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z;
        if (depth < 30) continue;
        const dist = Math.hypot(d.x, d.y, d.z);
        if (dist > maxCm) continue;
        const sx = W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth;
        const sy2 = H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth;
        if (sx < -300 || sx > W + 300 || sy2 < -200 || sy2 > H + 200) continue;
        const seen = lSeen[n.id] || (lSeen[n.id] = { visible: true, t: 0 });
        if (now - seen.t > 250) {
          seen.t = now;
          try { const hit = World.lineTrace(cam, p, { objectTypes: ["worldStatic"] }); seen.visible = !hit || hit.distance >= dist - 60; } catch { seen.visible = true; }
        }
        if (!seen.visible) continue;
        const isNear = !!(near && near.id === n.id);
        const scale = Math.max(0.45, Math.min(1.15, 1.25 - dist / 2200));
        const alpha = dist > fadeCm ? Math.max(0, 1 - (dist - fadeCm) / (maxCm - fadeCm)) : 1;
        out.push({ id: n.id, x: sx / W, y: sy2 / H, s: scale, a: alpha, near: isNear });
      }
    }
    try { Web.emit(lView, "labels:frame", out); } catch { /* ไม่เป็นไร */ }
  }

  // ---------------- หา NPC ใกล้ตัว ----------------
  function scan() {
    let best = null, bd = Infinity;
    let at = null; try { at = LocalPlayer.getPosition(); } catch { at = null; }
    if (at) for (const n of npcs) { const d = Math.hypot(n.x - at.x, n.y - at.y, n.z - at.z); if (d < rangeM * 100 && d < bd) { bd = d; best = n; } }
    if ((best && best.id) !== (near && near.id)) { near = best; hudSync(); }
    if (shop !== null && !near) shopClose();
  }

  function start() {
    bindKey(cardKey, toggleBook);
    bindKey("f", pressF);
    try { setInterval(safe("scan", scan), 300); } catch { /* ไม่เป็นไร */ }
    on("pets:config", (raw) => { const d = parse(raw) || {}; const k = String(d.cardKey || "z").toLowerCase(); if (k !== cardKey) { unbindKey(cardKey, toggleBook); cardKey = k; bindKey(cardKey, toggleBook); }
      const bk = String(d.bookKey || "").toLowerCase(); if (bk !== bookKey) { if (bookKey) unbindKey(bookKey, toggleBook); bookKey = bk; if (bookKey) bindKey(bookKey, toggleBook); } });
    on("pets:npcs", (raw) => { const d = parse(raw) || {}; npcs = Array.isArray(d.list) ? d.list : []; rangeM = Number(d.rangeM) || 3;
      if (d.label) { label = { on: d.label.on !== false, rangeM: Number(d.label.rangeM) || 30, fade: Number.isFinite(Number(d.label.fade)) ? Number(d.label.fade) : 72, heightCm: Number(d.label.heightCm) || 0 }; }
      scan(); labelsSync(); hudSync(); });
    on("pets:shop", (raw) => shopOpen(parse(raw) || {}));
    on("pets:book", (raw) => bookOpen(parse(raw) || {}));
    on("pets:eggReady", (raw) => { const d = parse(raw) || {}; eggReady = !!d.on; eggSync(); });
    on("pets:bookLive", (raw) => { if (book !== null && bookReady) Web.emit(book, "book:live", parse(raw) || {}); });
    on("pets:hatch", (raw) => { if (book !== null && bookReady) Web.emit(book, "book:hatch", parse(raw) || {}); });
    on("pets:bookMsg", (raw) => { const d = parse(raw) || {}; if (book !== null && bookReady) Web.emit(book, "book:msg", d); else if (d.msg) notify(`🐾 ${d.msg}`, d.ok); });
    on("pets:shopMsg", (raw) => { const d = parse(raw) || {}; if (shop !== null && shopReady) Web.emit(shop, "shop:msg", d); else if (d.msg) notify(`🐾 ${d.msg}`, d.ok); });
    on("pets:notify", (raw) => { const d = parse(raw) || {}; if (d.msg) notify(`🐾 ${d.msg}`, d.ok); });
    on("resourceStop", (name) => { if (name !== RES) return; shopClose(); bookClose(); labelsStop(); eggReady = false; eggSync(); if (hud !== null) { try { Web.destroyView(hud); } catch { /* ไม่เป็นไร */ } hud = null; } });
    try { Events.emitServer("pets:hello", {}); } catch { /* ไม่เป็นไร */ }
  }
  setTimeout(safe("start", start), 2500);
 } catch (e) { try { console.error("[sixski-pets] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
