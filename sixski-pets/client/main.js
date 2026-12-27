// =====================================================================
// sixski-pets (ฝั่งผู้เล่น)  v1.19.0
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
  let otherUi = false;                                  // มีหน้าต่างอื่นเปิดอยู่ (เมนู ADMIN / กระเป๋า / พร็อพ)
  // ---------------- แถบ "F · ชื่อร้าน" ล่างจอ ----------------
  const shopping = () => shop !== null || shared;
  let hud = null, hudReady = false;
  const nearBar = () => !!near && !shopping() && !otherUi;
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
  // v1.16.0 ใช้หน้าร้านค้าของ Portkey_Shop 1.10.0+ (ไม่มี = หน้าเดิมด้านล่าง)
  let shared = false;
  const sharedOn = () => { try { return Events.listenerCount("portkey:shopShow") > 0; } catch { return false; } };
  const toShop = (ev, d) => { try { Events.emit(ev, JSON.stringify({ res: RES, ...d })); } catch { /* ไม่เป็นไร */ } };
  on("portkey:shopAct", (raw) => {
    const d = parse(raw) || {}; if (d.res !== RES || !shared) return;
    if (d.type === "close") { shared = false; eggSync(); hudSync(); return; }
    const type = { buy: "buy", sell: "sellDrop", sellAll: "sellAll" }[d.type]; if (!type) return;
    Events.emitServer("pets:shopAct", { type, item: String(d.itemId || ""), qty: d.qty, id: shopData && shopData.id });
  });
  function shopOpen(d) {
    shopData = d;
    if (d.win && shop === null && sharedOn()) { shared = true; toShop("portkey:shopShow", { data: d.win }); eggSync(); hudSync(); return; }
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
    if (shared) { shared = false; toShop("portkey:shopHide", {}); eggSync(); hudSync(); }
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
    shopClose();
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
    const want = eggReady && book === null && !shopping() && !otherUi;
    if (want && eggView === null) { try { eggView = Web.createView(URL("egg"), { focus: false, zIndex: 5 }); } catch (e) { console.warn(`[${RES}] egg`, e && e.message ? e.message : e); eggView = null; } }
    else if (!want && eggView !== null) { try { Web.destroyView(eggView); } catch { /* ไม่เป็นไร */ } eggView = null; }
  }
  const toggleBook = () => { if (book !== null) bookClose(); else if (!shopping()) Events.emitServer("pets:bookAct", { type: "open" }); };
  // v1.19.0 ⚔️ สั่งสัตว์โจมตีคนที่กล้องเล็งอยู่ (เซิร์ฟเช็กเองว่าตีได้ไหม)
  function attack() {
    let dir = null; try { const r = Camera.screenToRay(0.5, 0.5); dir = r && r.dir; } catch { dir = null; }
    Events.emitServer("pets:attack", dir ? { x: dir.x, y: dir.y } : {});
  }
  const pressAtk = () => { if (book === null && !shopping() && !otherUi) attack(); };
  let atkKey = "";
  const pressF = () => { if (near && !shopping()) Events.emitServer("pets:npc", { id: near.id }); };

  // กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
  let hudHid = false;
  Events.on("portkey:hudHide", (raw) => {
    const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
    for (const v of [hud, eggView]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
  });
  on("portkey:uiOpen", (open) => { otherUi = !!open && open !== "false"; eggSync(); hudSync(); });
  // ---------------- หา NPC ใกล้ตัว ----------------
  function scan() {
    let best = null, bd = Infinity;
    let at = null; try { at = LocalPlayer.getPosition(); } catch { at = null; }
    if (at) for (const n of npcs) { const d = Math.hypot(n.x - at.x, n.y - at.y, n.z - at.z); if (d < rangeM * 100 && d < bd) { bd = d; best = n; } }
    if ((best && best.id) !== (near && near.id)) { near = best; hudSync(); }
    if (shopping() && !near) shopClose();
  }

  function start() {
    bindKey(cardKey, toggleBook);
    bindKey("f", pressF);
    try { setInterval(safe("scan", scan), 300); } catch { /* ไม่เป็นไร */ }
    on("pets:config", (raw) => { const d = parse(raw) || {}; const k = String(d.cardKey || "z").toLowerCase(); if (k !== cardKey) { unbindKey(cardKey, toggleBook); cardKey = k; bindKey(cardKey, toggleBook); }
      const bk = String(d.bookKey || "").toLowerCase(); if (bk !== bookKey) { if (bookKey) unbindKey(bookKey, toggleBook); bookKey = bk; if (bookKey) bindKey(bookKey, toggleBook); }
      const ak = String(d.atkKey || "").toLowerCase(); if (ak !== atkKey) { if (atkKey) unbindKey(atkKey, pressAtk); atkKey = ak; if (atkKey) bindKey(atkKey, pressAtk); } });
    on("pets:aim", attack);
    on("pets:npcs", (raw) => { const d = parse(raw) || {}; npcs = Array.isArray(d.list) ? d.list : []; rangeM = Number(d.rangeM) || 3;
      scan(); hudSync(); });
    on("pets:shop", (raw) => shopOpen(parse(raw) || {}));
    on("pets:book", (raw) => bookOpen(parse(raw) || {}));
    on("pets:eggReady", (raw) => { const d = parse(raw) || {}; eggReady = !!d.on; eggSync(); });
    on("pets:bookLive", (raw) => { if (book !== null && bookReady) Web.emit(book, "book:live", parse(raw) || {}); });
    on("pets:hatch", (raw) => { if (book !== null && bookReady) Web.emit(book, "book:hatch", parse(raw) || {}); });
    on("pets:bookMsg", (raw) => { const d = parse(raw) || {}; if (book !== null && bookReady) Web.emit(book, "book:msg", d); else if (d.msg) notify(`🐾 ${d.msg}`, d.ok); });
    on("pets:shopMsg", (raw) => { const d = parse(raw) || {}; if (shared) { if (d.msg) toShop("portkey:shopMsg", { msg: d.msg, ok: d.ok !== false }); } else if (shop !== null && shopReady) Web.emit(shop, "shop:msg", d); else if (d.msg) notify(`🐾 ${d.msg}`, d.ok); });
    on("pets:notify", (raw) => { const d = parse(raw) || {}; if (d.msg) notify(`🐾 ${d.msg}`, d.ok); });
    on("resourceStop", (name) => { if (name !== RES) return; shopClose(); bookClose(); eggReady = false; eggSync(); if (hud !== null) { try { Web.destroyView(hud); } catch { /* ไม่เป็นไร */ } hud = null; } });
    try { Events.emitServer("pets:hello", {}); } catch { /* ไม่เป็นไร */ }
  }
  setTimeout(safe("start", start), 2500);
 } catch (e) { try { console.error("[sixski-pets] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
