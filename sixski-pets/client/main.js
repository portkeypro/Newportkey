// =====================================================================
// sixski-pets (ฝั่งผู้เล่น)  v1.21.0
// - 📖 สมุดสัตว์เลี้ยง: ปุ่ม Z (แอดมินเปลี่ยนได้) · /petbook · คลิกขวาไข่ในกระเป๋า
// - ร้านค้าสัตว์อยู่ที่ Portkey_Shop (v1.20.0)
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

  let shopOpen = false;                                 // หน้าร้านค้า (Portkey_Shop) เปิดอยู่ = ปุ่มเปิดสมุดไม่ทำงาน
  let otherUi = false;                                  // มีหน้าต่างอื่นเปิดอยู่ (เมนู ADMIN / กระเป๋า / พร็อพ)
  let cardKey = "z";

  // ---------------- 📖 สมุดสัตว์เลี้ยง (v1.9.0) ----------------
  let book = null, bookReady = false, bookData = null, bookKey = "", bookLive = null;
  const BOOK_URL = URL("book/book");
  function bookOpen(d) {
    bookData = d;
    if (book !== null) { if (bookReady) Web.emit(book, "book:data", d); return; }
    if (!d.open) return;
    try { book = Web.createView(BOOK_URL, { focus: true, zIndex: 132 }); } catch (e) { notify(`เปิดสมุดไม่ได้: ${e && e.message ? e.message : e}`); book = null; return; }
    const id = book;
    try { Events.emit("portkey:uiOpen", true); } catch { /* ไม่เป็นไร */ }
    Web.on(id, "book:ready", safe("book ready", () => { if (book !== id) return; bookReady = true; Web.emit(id, "book:data", bookData); }));
    try { bookLive = setInterval(safe("book live", () => { if (book === id && bookReady) Events.emitServer("pets:bookAct", { type: "live" }); }), 15000); } catch { /* ไม่เป็นไร */ }
    eggSync();
    Web.on(id, "book:act", safe("book act", (raw) => {
      const a = parse(raw) || {};
      if (a.type === "close") return bookClose();
      if (a.type === "gsnd") { try { Events.emit("portkey:gsnd", JSON.stringify({ ev: a.ev, k: a.k, sec: a.sec })); } catch { /* ไม่มี Portkey_Effects */ } return; }   // v1.23.0 📍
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
    const want = eggReady && book === null && !otherUi;
    if (want && eggView === null) { try { eggView = Web.createView(URL("egg"), { focus: false, zIndex: 5 }); } catch (e) { console.warn(`[${RES}] egg`, e && e.message ? e.message : e); eggView = null; } }
    else if (!want && eggView !== null) { try { Web.destroyView(eggView); } catch { /* ไม่เป็นไร */ } eggView = null; }
  }
  const toggleBook = () => { if (book !== null) bookClose(); else if (!shopOpen) Events.emitServer("pets:bookAct", { type: "open" }); };
  // v1.19.0 ⚔️ สั่งสัตว์โจมตีคนที่กล้องเล็งอยู่ (เซิร์ฟเช็กเองว่าตีได้ไหม)
  function attack() {
    let dir = null; try { const r = Camera.screenToRay(0.5, 0.5); dir = r && r.dir; } catch { dir = null; }
    Events.emitServer("pets:attack", dir ? { x: dir.x, y: dir.y } : {});
  }
  const pressAtk = () => { if (book === null && !otherUi) attack(); };
  let atkKey = "";

  // กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
  let hudHid = false;
  Events.on("portkey:hudHide", (raw) => {
    const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
    for (const v of [eggView]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
  });
  on("portkey:shopOpen", (open) => { shopOpen = !!open && open !== "false"; });
  on("portkey:uiOpen", (open) => { otherUi = !!open && open !== "false"; eggSync(); });
  function start() {
    bindKey(cardKey, toggleBook);
    on("pets:config", (raw) => { const d = parse(raw) || {}; const k = String(d.cardKey || "z").toLowerCase(); if (k !== cardKey) { unbindKey(cardKey, toggleBook); cardKey = k; bindKey(cardKey, toggleBook); }
      const bk = String(d.bookKey || "").toLowerCase(); if (bk !== bookKey) { if (bookKey) unbindKey(bookKey, toggleBook); bookKey = bk; if (bookKey) bindKey(bookKey, toggleBook); }
      const ak = String(d.atkKey || "").toLowerCase(); if (ak !== atkKey) { if (atkKey) unbindKey(atkKey, pressAtk); atkKey = ak; if (atkKey) bindKey(atkKey, pressAtk); } });
    on("pets:aim", attack);
    on("pets:book", (raw) => bookOpen(parse(raw) || {}));
    on("pets:eggReady", (raw) => { const d = parse(raw) || {}; eggReady = !!d.on; eggSync(); });
    on("pets:bookLive", (raw) => { if (book !== null && bookReady) Web.emit(book, "book:live", parse(raw) || {}); });
    on("pets:hatch", (raw) => { if (book !== null && bookReady) Web.emit(book, "book:hatch", parse(raw) || {}); });
    on("pets:bookMsg", (raw) => { const d = parse(raw) || {}; if (book !== null && bookReady) Web.emit(book, "book:msg", d); else if (d.msg) notify(`🐾 ${d.msg}`, d.ok); });
    on("pets:notify", (raw) => { const d = parse(raw) || {}; if (d.msg) notify(`🐾 ${d.msg}`, d.ok); });
    on("resourceStop", (name) => { if (name !== RES) return; bookClose(); eggReady = false; eggSync(); });
    try { Events.emitServer("pets:hello", {}); } catch { /* ไม่เป็นไร */ }
  }
  setTimeout(safe("start", start), 2500);
 } catch (e) { try { console.error("[sixski-pets] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
