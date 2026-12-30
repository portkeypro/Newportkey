// =====================================================================
// SIXSKI_Admin (ฝั่งผู้เล่น)  v1.9.1
// กด Home (เปลี่ยนได้ใน data\sixski-admin\config.json "key") = เปิด/ปิดเมนู
// =====================================================================
(() => {
  const RES = "sixski-admin";
  const UI = `fw://resources/${RES}/ui/index.html`;
  let view = null, ready = false, boundKey = "", flight = null, pending = null, reopenPage = "";
  // v1.11.1 หน้าเมนูที่เปิดล่าสุด: จำไว้ในเครื่องผู้เล่นตลอดที่ยังอยู่ในเกม (ออกเกม / เซิร์ฟรีสตาร์ท = เริ่มหน้าแรกใหม่)
  let lastPage = "";

  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  const notify = (t) => { try { Game.notify(t); } catch { /* HUD ยังไม่พร้อม */ } };
  // v1.18.0 แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิมของเกม
  const note = (d) => { try { if (!(Events.listenerCount("portkey:note") > 0)) return false; Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
  const toServer = (type, data) => Events.emitServer("sixski:act", { type, ...(data || {}) });

  // ---------------- เมนู ----------------
  function openMenu() { if (view) return; Events.emitServer("sixski:open", {}); }
  // v1.11.3 ย่อเมนู = ปล่อยคีย์บอร์ด/เมาส์คืนให้เกม (เดินได้) · กดปุ่มเปิดเมนูอีกครั้ง = กางคืน
  let mini = false;
  function setMini(on) {
    if (!view) return;
    lookStop(false);
    mini = !!on;
    try { Web.focusView(view, !mini); } catch (e) { console.warn(`[${RES}] focusView`, e && e.message ? e.message : e); }
    Events.emit("portkey:uiOpen", !mini);
    cover(!mini);
  }
  // v1.26.0 หน้าเสริมขอหมุนกล้อง: ปล่อยเมาส์ให้เกมระหว่างกดคลิกขวาค้าง เมนูยังอยู่บนจอ
  let looking = null;
  function lookStop(focus) {
    if (!looking) return;
    clearInterval(looking); looking = null;
    if (focus && view && !mini) { try { Web.focusView(view, true); } catch { /* ปิดไปแล้ว */ } }
  }
  function lookStart() {
    if (!view || mini || looking) return;
    try { Web.focusView(view, false); } catch { return; }
    looking = setInterval(() => { let held = false; try { held = !!Key.isDown("mouse2"); } catch { held = false; } if (!held) lookStop(true); }, 33);
  }
  function closeMenu() {
    lookStop(false);
    mini = false;
    if (!view) return;
    try { Web.destroyView(view); } catch { /* ปิดไปแล้ว */ }
    view = null; ready = false;
    Events.emit("portkey:uiOpen", false);
    cover(false);
  }
  function toggleMenu() {
    if (view && mini) { setMini(false); ui("ui:unmini", {}); return; }
    if (view) closeMenu(); else openMenu();
  }
  function ui(name, data) { if (view !== null && ready) Web.emit(view, name, data); }

  function createMenu(d) {
    if (view) { ui("ui:boot", d); return; }
    try { view = Web.createView(UI, { focus: true, zIndex: 140 }); } catch (e) { notify(`[SIXSKI_Admin] เปิดเมนูไม่ได้: ${e && e.message ? e.message : e}`); return; }
    Events.emit("portkey:uiOpen", true);
    cover(true);
    pending = d;
    const id = view;
    Web.on(id, "ui:ready", () => { if (view !== id) return; ready = true; ui("ui:boot", { ...pending, key: boundKey, page: reopenPage || lastPage, menu: lastMenu }); reopenPage = ""; if (lastMenu) ui("ui:menu", lastMenu); if (tagView) ui("ui:tags", tagView); });
    Web.on(id, "sixski:action", (raw) => {
      const p = parse(raw) || {};
      const a = String(p.action || "");
      if (a === "close") return closeMenu();
      if (a === "refreshPlayers") return toServer("players");
      if (a === "getPos") return sendPos();
      if (a === "mini") return setMini(p.on === true);
      if (a === "look") return lookStart();
      if (a === "page") { lastPage = String(p.page || "").slice(0, 60); return; }
      // ที่เหลือส่งต่อไปเซิร์ฟ (เซิร์ฟเช็กสิทธิ์ทุกคำสั่ง)
      if (/^[a-zA-Z]{2,24}$/.test(a)) { const { action, ...rest } = p; return toServer(a, rest); }
    });
  }

  // ตำแหน่งตัวเองตอนนี้ -> ช่องพิกัด
  function sendPos() {
    let at = null;
    try { at = flight ? flight.at : LocalPlayer.getPosition(); } catch { at = null; }
    if (!at) return notify("SIXSKI_Admin: อ่านตำแหน่งไม่ได้");
    ui("ui:pos", { x: at.x, y: at.y, z: at.z });
  }

  // ---------------- นาฬิกามุมขวาบน (v1.4.0 ใสทั้งจอ ไม่รับเมาส์/คีย์บอร์ด) ----------------
  let clockView = null, clockReady = false, clockLast = null;
  // กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
  let hudHid = false;
  Events.on("portkey:hudHide", (raw) => {
    const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
    for (const v of [clockView]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
  });
  function showClock(d) {
    clockLast = d;
    if (clockView === null) {
      try { clockView = Web.createView(`fw://resources/${RES}/ui/clock.html`, { focus: false, zIndex: 4 }); } catch (e) { console.warn(`[${RES}] clock view failed`, e); clockView = null; return; }
      Web.on(clockView, "clock:ready", () => { clockReady = true; if (clockLast) Web.emit(clockView, "clock:set", clockLast); });
      return;
    }
    if (clockReady) Web.emit(clockView, "clock:set", d);
  }

  // ---------------- ปุ่มเปิดเมนู ----------------
  function bindKey(key) {
    key = String(key || "home").toLowerCase();
    if (key === boundKey) return;
    if (boundKey) { try { Key.unbind(boundKey, "down", toggleMenu); } catch { /* ไม่เป็นไร */ } }
    try { Key.bind(key, "down", toggleMenu); boundKey = key; }
    catch { try { Key.bind(key, toggleMenu); boundKey = key; } catch (e) { console.warn(`[${RES}] bind ${key} failed`, e); } }
  }
  bindKey("home");

  // ---------------- บิน (noclip) แบบเดียวกับ Portkey_Admin ----------------
  const STEP_MS = 16;
  function flyStep() {
    if (!flight) return;
    let rot = null;
    try { rot = (Camera.capture() || {}).rotation || LocalPlayer.getControlRotation(); } catch { rot = null; }
    if (!rot) return;
    const yaw = (rot.yaw * Math.PI) / 180, pitch = ((((rot.pitch + 180) % 360) - 180) * Math.PI) / 180;
    const k = (n) => { try { return Key.isDown(n) ? 1 : 0; } catch { return 0; } };
    const ahead = view ? 0 : k("w") - k("s"), side = view ? 0 : k("d") - k("a"), lift = view ? 0 : k("space") - k("ctrl");
    const wish = { x: Math.cos(pitch) * Math.cos(yaw) * ahead - Math.sin(yaw) * side, y: Math.cos(pitch) * Math.sin(yaw) * ahead + Math.cos(yaw) * side, z: Math.sin(pitch) * ahead + lift };
    const len = Math.hypot(wish.x, wish.y, wish.z);
    if (len > 0) {
      const reach = ((k("shift") ? 4000 : 1200) * STEP_MS) / 1000;
      flight.at = { x: flight.at.x + (wish.x / len) * reach, y: flight.at.y + (wish.y / len) * reach, z: flight.at.z + (wish.z / len) * reach };
    }
    try { LocalPlayer.clearVelocity(); LocalPlayer.setPosition(flight.at.x, flight.at.y, flight.at.z); } catch { /* ไม่เป็นไร */ }
  }
  function takeOff() {
    if (flight) return;
    let at = null; try { at = LocalPlayer.getPosition(); } catch { at = null; }
    if (!at) return;
    flight = { at, timer: setInterval(flyStep, STEP_MS) };
    try { LocalPlayer.suspendGravity(); LocalPlayer.setCollision(false); LocalPlayer.stopPlayerInput(); } catch { /* ไม่เป็นไร */ }
  }
  function land() {
    if (!flight) return;
    clearInterval(flight.timer);
    const at = flight.at; flight = null;
    try {
      const hit = World.lineTrace(at, { x: at.x, y: at.y, z: at.z - 20000 });
      LocalPlayer.clearVelocity();
      if (hit && !hit.startPenetrating) LocalPlayer.setPosition(at.x, at.y, hit.location.z + 95);
      LocalPlayer.resetFall(); LocalPlayer.restoreGravity(); LocalPlayer.setCollision(true); LocalPlayer.restorePlayerInput();
    } catch { /* ไม่เป็นไร */ }
  }

  // ---------------- จากเซิร์ฟ ----------------
  Events.on("sixski:config", (raw) => { const d = parse(raw) || {}; bindKey(d.key); });
  Events.on("sixski:opened", (raw) => createMenu(parse(raw) || {}));
  // v1.5.0 ป้ายบนหัว: เซิร์ฟบอกว่าเราควรเห็นป้ายไหม (ย้ำทุก 3 วินาที เผื่อ resource อื่นปิด)
  let tagView = null, lastMenu = null;
  function applyTagView() {
    if (!tagView) return;
    try { Nametags.setVisible(!!tagView.show && !(view && !mini)); Nametags.setHealthVisible(!!tagView.health); Nametags.setSelfVisible(false); } catch { /* เกมไม่มีป้าย */ }
  }
  // v1.21.0 เกมวาดป้ายบนหัวทับหน้าต่าง: เปิดเมนูเต็มจอ = ซ่อนป้าย · ย่อหรือปิด = กลับมาเหมือนเดิม
  function cover(on) { applyTagView(); try { Events.emitServer("sixski:cover", { on }); } catch { /* ไม่เป็นไร */ } }
  setInterval(applyTagView, 3000);
  Events.on("sixski:tags", (raw) => { tagView = parse(raw) || null; applyTagView(); ui("ui:tags", tagView); });
  Events.on("sixski:menu", (raw) => { lastMenu = parse(raw) || null; ui("ui:menu", lastMenu); });
  Events.on("sixski:viewAs", (raw) => ui("ui:viewAs", parse(raw) || {}));
  Events.on("sixski:data", (raw) => ui("ui:data", parse(raw) || {}));
  Events.on("sixski:clock", (raw) => { const d = parse(raw) || {}; showClock(d); ui("ui:clock", d); });
  Events.on("sixski:ranks", (raw) => ui("ui:ranks", parse(raw) || {}));
  Events.on("sixski:perms", (raw) => { const d = parse(raw) || {}; if (!d.rank) return closeMenu(); ui("ui:perms", d); });
  Events.on("sixski:close", () => closeMenu());
  // v1.9.7 resource อื่น (เช่น โหมดลองชุดของ Portkey_Dormitory) ขอให้เมนูรับคีย์บอร์ดคืน
  Events.on("sixski:focus", () => { if (view && !mini && !looking) { try { Web.focusView(view, true); } catch (e) { console.warn("[sixski-admin] focusView", e && e.message ? e.message : e); } } });
  // v1.9.1 หน้าเสริม (เช่น 🪑 พร็อพ): จัดวางเสร็จแล้วเปิดเมนูกลับมาที่หน้าเดิม
  Events.on("sixski:reopen", (raw) => { const d = parse(raw) || {}; reopenPage = String(d.page || ""); if (view) { ui("ui:go", { page: reopenPage }); reopenPage = ""; } else openMenu(); });
  Events.on("sixski:exts", (raw) => ui("ui:exts", parse(raw) || []));
  Events.on("sixski:extn", (raw) => ui("ui:extn", parse(raw) || {}));
  Events.on("sixski:denied", () => notify("SIXSKI_Admin: คุณไม่มีสิทธิ์เปิดเมนูนี้"));
  Events.on("sixski:players", (raw) => ui("ui:playersList", parse(raw) || []));
  Events.on("sixski:state", (raw) => ui("ui:state", parse(raw) || {}));
  Events.on("sixski:notify", (raw) => { const d = parse(raw) || {}; if (view && ready && !mini) return ui("ui:toast", d); // เมนูเปิดอยู่ = บอกในเมนู ไม่ขึ้นซ้ำบนจอ
    if (!note({ ...(d.res ? { res: d.res } : {}), text: String(d.msg || ""), ok: d.ok === false ? "bad" : "good" })) notify(`SIXSKI_Admin: ${d.msg || ""}`); });
  Events.on("sixski:dark", (raw) => ui("ui:dark", parse(raw) || {}));
  Events.on("sixski:announce", (raw) => { const d = parse(raw) || {}; if (!note({ ev: "announce", d: { text: String(d.message || ""), st: d.st || null } })) notify(`📢 [ประกาศจาก ${d.sender || "แอดมิน"}]: ${d.message || ""}`); });
  // ถูกวาร์ป: ถ้ากำลังบินอยู่ ให้ระบบบินย้ายตามไปด้วย (ไม่งั้นจะดึงกลับที่เดิม)
  Events.on("sixski:warped", (raw) => { const d = parse(raw) || {}; if (flight && Number.isFinite(Number(d.x))) flight.at = { x: Number(d.x), y: Number(d.y), z: Number(d.z) }; });
  Events.on("sixski:fly", (raw) => { const d = parse(raw) || {}; if (d.on) takeOff(); else land(); });
  Events.on("resourceStop", (name) => { if (name !== RES) return; closeMenu(); land(); if (clockView !== null) { try { Web.destroyView(clockView); } catch { /* ไม่เป็นไร */ } clockView = null; } });

  // ขอปุ่มเปิดเมนูจากเซิร์ฟ (ถ้าแอดมินเปลี่ยนใน config.json)
  setTimeout(() => { try { Events.emitServer("sixski:hello", {}); } catch { /* ไม่เป็นไร */ } }, 1500);
})();
