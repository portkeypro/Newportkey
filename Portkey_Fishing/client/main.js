// =====================================================================
// Portkey_Fishing (ฝั่งผู้เล่น)  v1.7.1
// - ร่ายเวท (localSpellCast) → บอกเซิร์ฟ (เซิร์ฟตัดสินเองว่าเหวี่ยงเบ็ด / ดึงปลา / ใช้คาถาโบนัส)
// - หน้า ui/hud.html: ป้าย "จุดตกปลา" ตอนยืนใกล้ · "รอปลา..." · "ปลากินเหยื่อ! ร่ายเลย!" · การ์ดได้ปลา · ข้อความต่าง ๆ (ภาษาไทย)
// - ได้ปลา = เล่นท่า Accio ปลา 3 วินาที (ถ้าเกมเล่นได้)
// - v1.1.0 มินิเกมดึงปลา: หน้า hud.html รับเมาส์ระหว่างเล่น (Web.focusView) · ตัวละครเล่นท่า Accio ปลาค้างไว้ · จบแล้วส่งผลให้เซิร์ฟ
// - v1.4.0 ร้านเหยื่อ / ร้านรับซื้อปลา: เดินใกล้ NPC ขึ้นป้าย "กด E" · กด E เปิดหน้าร้านใน hud.html (รับเมาส์) · เดินออกห่าง = ปิดร้าน
// - v1.5.0 ล็อกขา: เหวี่ยงเบ็ดแล้วตรึงตัว (LocalPlayer.anchor) หันหน้าเข้าน้ำ จนจบ · กด X = เลิกตกปลา
//          มินิเกม: ปิดการเดิน/หมุนกล้องของเกม (stopPlayerInput) ระหว่างเล่น · วงแสงตามเมาส์เอง หรือ A / D
// - v1.6.0 ปลาเข้ามือ: เซิร์ฟส่ง pkfish:hand ตอนปลาถึงตัว → เล่นท่าของเกม ดึงปลาเข้ามือ → ถือปลา (วน) → เก็บปลา แล้วหยุด
// - v1.7.0 ระหว่างรอปลา: เล่นท่าของเกม (ส่องหาปลา / ตวัดไม้) วนสลับ จนเข้ามินิเกม / เลิกตก
// - v1.13.0 ที่จุดตกปลา: คลิกขวา = โชว์เหยื่อ (หมุนล้อเมาส์เลือก) · คลิกซ้าย = เหวี่ยงเบ็ด / ดึงปลาตอนปลากินเหยื่อ (ร่ายเวทแบบเดิมก็ยังได้)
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
  let shops = [], nearShop = null, shopOpen = null;
  let spots = [], near = null, phase = "idle", otherUi = false, otherUiAt = 0, animTimer = null, fighting = false;
  const uiBusy = () => { if (otherUi && Date.now() - otherUiAt > 60000) otherUi = false; return otherUi; };

  // แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
  const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
  const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
  const tell = (ev, d) => { if (!note({ ev, d })) emit(ev, d); };
  function emit(ev, d) {
    if (view !== null && ready) { try { Web.emit(view, ev, d); } catch { /* ไม่เป็นไร */ } }
    else { queue.push([ev, d]); if (queue.length > 30) queue.shift(); }
  }
  // เรื่องที่หน้าของระบบนี้ต้องรู้ด้วย (เสียง / แถบเวลา): ส่งทั้งสองที่ แล้วซ่อนภาพเดิม
  let extOn = null;
  const both = (ev, d) => { const c = note({ ev, d }); if (c !== extOn) { extOn = c; emit("pk:ext", { on: c }); } emit(ev, d); };
  // กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
  let hudHid = false;
  Events.on("portkey:hudHide", (raw) => {
    const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
    for (const v of [view]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
  });
  function ensureView() {
    if (view !== null) return;
    let id = null;
    try { id = Web.createView(URL, { focus: false, zIndex: 6 }); } catch (e) { console.warn(`[${RES}] hud`, e && e.message ? e.message : e); id = null; }
    if (id === null || id === undefined || (typeof id === "number" && id < 0)) { view = null; return; }
    view = id; ready = false;
    try { Web.on(id, "fish:result", safe("result", (raw) => { const d = parse(raw) || {}; endFight(); toServer("pkfish:fightEnd", { win: d.win === true }); })); } catch (e) { console.warn(`[${RES}] Web.on result`, e && e.message ? e.message : e); }
    try { Web.on(id, "fish:shopAct", safe("shopAct", (raw) => { const d = parse(raw) || {}; if (shopOpen) toServer("pkfish:shopAct", { ...d, id: shopOpen }); })); } catch (e) { console.warn(`[${RES}] Web.on shopAct`, e && e.message ? e.message : e); }
    try { Web.on(id, "fish:pickCast", safe("pickCast", (raw) => { const d = parse(raw) || {}; closePick(false); toServer("pkfish:click", { bait: String(d.bait || "") }); })); } catch (e) { console.warn(`[${RES}] Web.on pickCast`, e && e.message ? e.message : e); }
    try { Web.on(id, "fish:pickClose", safe("pickClose", () => closePick(false))); } catch (e) { console.warn(`[${RES}] Web.on pickClose`, e && e.message ? e.message : e); }
    try { Web.on(id, "fish:shopClose", safe("shopClose", () => closeShop(false))); } catch (e) { console.warn(`[${RES}] Web.on shopClose`, e && e.message ? e.message : e); }
    try { Web.on(id, "fish:ready", safe("ready", () => { if (view !== id) return; ready = true; const q = queue; queue = []; for (const [ev, d] of q) Web.emit(id, ev, d); })); } catch (e) { console.warn(`[${RES}] Web.on`, e && e.message ? e.message : e); }
    // สำรอง: ถ้าสัญญาณ ready มาไม่ถึงใน 2 วินาที ก็ส่งไปเลย
    setTimeout(() => { if (view === id && !ready) { ready = true; const q = queue; queue = []; for (const [ev, d] of q) { try { Web.emit(id, ev, d); } catch { /* ไม่เป็นไร */ } } } }, 2000);
  }

  let hintFade = 5; // v1.7.3 ป้ายจุดตกปลาจางหายหลังกี่วินาที (0 = โชว์ตลอด)
  function myPos() { try { return LocalPlayer.getPosition(); } catch { return null; } }
  function scan() {
    const at = myPos();
    let best = null;
    if (at) for (const s of spots) { const d = Math.hypot(s.x - at.x, s.y - at.y, (s.z - at.z) * 0.5); if (d <= s.r && (!best || d < best.d)) best = { s, d }; }
    const n = best ? best.s.id : null;
    if (n !== near) { near = n; if (!best) closePick(true); tell("fish:near", { near: !!best, name: best ? best.s.name : "", fade: hintFade }); }
    let bs = null;
    if (at) for (const s of shops) { const d = Math.hypot(s.x - at.x, s.y - at.y, (s.z - at.z) * 0.5); if (d <= s.r && (!bs || d < bs.d)) bs = { s, d }; }
    const ns = bs ? bs.s.id : null;
    if (ns !== nearShop) { nearShop = ns; emit("fish:shopNear", { near: !!bs, name: bs ? bs.s.name : "", type: bs ? bs.s.type : "" }); }
    if (shopOpen && shopOpen !== nearShop) closeShop(true); // เดินออกห่างร้าน
  }
  // v1.16.0 ใช้หน้าร้านค้าของ Portkey_Shop 1.10.0+ (ไม่มี = หน้าเดิมใน hud.html)
  let shared = false;
  const sharedOn = () => { try { return Events.listenerCount("portkey:shopShow") > 0; } catch { return false; } };
  const toShop = (ev, d) => { try { Events.emit(ev, JSON.stringify({ res: RES, ...d })); } catch { /* ไม่เป็นไร */ } };
  on("portkey:shopAct", (raw) => {
    const d = parse(raw) || {}; if (d.res !== RES || !shared || !shopOpen) return;
    const itemId = String(d.itemId || "");
    if (d.type === "close") { shared = false; shopOpen = null; toServer("pkfish:shopClose", {}); }
    else if (d.type === "buy") toServer("pkfish:shopAct", { op: "buy", bait: itemId, n: d.qty, id: shopOpen });
    else if (d.type === "sell") toServer("pkfish:shopAct", { op: "sell", itemId, n: d.qty, id: shopOpen });
    else if (d.type === "sellAll") toServer("pkfish:shopAct", { op: "sellAll", id: shopOpen });
  });
  function closeShop(tellPage) {
    if (!shopOpen) return;
    shopOpen = null;
    if (shared) { shared = false; toShop("portkey:shopHide", {}); toServer("pkfish:shopClose", {}); return; }
    if (tellPage) emit("fish:shopHide", {});
    if (!fighting) focus(false);
    toServer("pkfish:shopClose", {});
  }
  function onE() {
    if (!nearShop || shopOpen || fighting || uiBusy()) return;
    toServer("pkfish:shopOpen", { id: nearShop });
  }
  let eKey = null;
  function bindE() {
    const f = safe("key e", onE);
    try { Key.bind("e", "down", f); eKey = f; return; } catch { /* ลองแบบเก่า */ }
    try { Key.bind("e", f); eKey = f; } catch (e) { console.warn(`[${RES}] bind e failed`, e && e.message ? e.message : e); }
  }
  function playCatch(anim, ms) {
    if (!anim || uiBusy()) return;
    try { LocalPlayer.playClip(anim, { loop: true }); } catch { return; }
    if (animTimer) clearTimeout(animTimer);
    animTimer = setTimeout(() => { animTimer = null; try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }, Math.max(500, Number(ms) || 3000));
  }
  // ลำดับท่า: [[ท่า, วน?, มิลลิวินาที], ...] แล้วหยุด · ท่าที่เกมเล่นไม่ได้ข้ามไป
  function playSeq(list) {
    if (animTimer) { clearTimeout(animTimer); animTimer = null; }
    const steps = list.filter((x) => x[0]);
    const next = (i) => {
      animTimer = null;
      if (i >= steps.length) { try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } return; }
      const [clip, loop, ms] = steps[i];
      try { LocalPlayer.playClip(clip, { loop: !!loop }); } catch { /* ข้าม */ }
      animTimer = setTimeout(() => next(i + 1), Math.max(0, Number(ms) || 0));
    };
    next(0);
  }

  // ---------------- v1.7.0 ท่าระหว่างรอปลา ----------------
  let waitTimer = null, waiting = false;
  function waitStop(stopClipToo) {
    if (waitTimer) { clearTimeout(waitTimer); waitTimer = null; }
    if (waiting && stopClipToo) { try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }
    waiting = false;
  }
  function waitStart(anims, swapMs) {
    const list = (Array.isArray(anims) ? anims : []).filter((x) => typeof x === "string" && x);
    if (!list.length || uiBusy()) return;
    waitStop(false);
    waiting = true;
    let i = 0;
    const play = () => {
      waitTimer = null;
      if (!waiting) return;
      try { LocalPlayer.playClip(list[i % list.length], { loop: true }); } catch { /* ข้าม */ }
      i++;
      if (list.length > 1) waitTimer = setTimeout(play, Math.max(1000, Number(swapMs) || 6000));
    };
    play();
  }
  // ---------------- v1.5.0 ล็อกขา ----------------
  let locked = false, inputOff = false;
  function lockOn(yaw) {
    if (locked) return;
    const p = myPos();
    if (!p) return;
    let ry = Number(yaw);
    if (!Number.isFinite(ry)) { try { const r = LocalPlayer.getRotation(); ry = r && Number.isFinite(r.yaw) ? r.yaw : 0; } catch { ry = 0; } }
    try { locked = LocalPlayer.anchor({ x: p.x, y: p.y, z: p.z - 95, yaw: ry }) !== false; } catch (e) { locked = false; console.warn(`[${RES}] anchor`, e && e.message ? e.message : e); }
  }
  function lockOff() {
    if (!locked) return;
    locked = false;
    try { LocalPlayer.releaseAnchor(); } catch { /* ไม่เป็นไร */ }
  }
  function input(off) {
    if (off === inputOff) return;
    inputOff = off;
    try { Game.lockControls(off); } catch { /* ไม่มีในเกมนี้ */ }
    try { if (off) LocalPlayer.stopPlayerInput(); else LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ }
  }
  function onX() { if (phase === "idle" || shopOpen || uiBusy()) return; toServer("pkfish:quit", {}); }
  let xKey = null;
  function bindX() {
    const f = safe("key x", onX);
    try { Key.bind("x", "down", f); xKey = f; return; } catch { /* ลองแบบเก่า */ }
    try { Key.bind("x", f); xKey = f; } catch (e) { console.warn(`[${RES}] bind x failed`, e && e.message ? e.message : e); }
  }
  // ---------------- v1.13.0 คลิกขวาเลือกเหยื่อ · คลิกซ้ายเหวี่ยง ----------------
  let picking = false, mKeys = [];
  const isDown = (st) => st === undefined || st === "down" || st === true || st === 1;
  const canFish = () => !!near && !shopOpen && !fighting && !uiBusy();
  function closePick(tellPage) {
    if (!picking) return;
    picking = false;
    if (tellPage) emit("fish:pickHide", {});
    if (!fighting && !shopOpen) focus(false);
  }
  function onRight(k, st) {
    if (!isDown(st)) return;
    if (picking) return closePick(true);
    if (!canFish() || phase !== "idle") return;
    toServer("pkfish:baits", {});
  }
  function onLeft(k, st) {
    if (!isDown(st) || picking || !canFish()) return;
    if (phase === "idle" || phase === "bite") toServer("pkfish:click", {});
  }
  function bindMouse() {
    for (const [k, f] of [["mouse2", safe("mouse2", onRight)], ["mouse1", safe("mouse1", onLeft)]]) {
      try { Key.bind(k, "down", f); mKeys.push([k, f]); } catch (e) { console.warn(`[${RES}] bind ${k} failed`, e && e.message ? e.message : e); }
    }
  }
  function focus(on) { if (view === null) return; if (hudHid) { try { if (on) Web.showView(view); else Web.hideView(view); } catch { /* เกมรุ่นเก่า */ } } try { Web.focusView(view, !!on); } catch (e) { console.warn(`[${RES}] focusView`, e && e.message ? e.message : e); } }
  function stopClip() { if (animTimer) { clearTimeout(animTimer); animTimer = null; } try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }
  function startFight(d) {
    ensureView();
    fighting = true;
    emit("fish:fight", d);
    focus(true);
    input(true);
    if (d.anim) { if (animTimer) { clearTimeout(animTimer); animTimer = null; } try { LocalPlayer.playClip(d.anim, { loop: true }); } catch { /* ไม่เป็นไร */ } }
  }
  function endFight() {
    if (!fighting) return;
    fighting = false;
    focus(false);
    input(false);
    stopClip();
  }

  function start() {
    ensureView();
    on("portkey:uiOpen", (open) => { otherUi = !!open && open !== "false"; otherUiAt = Date.now(); emit("fish:hide", { hide: otherUi }); });
    on("localSpellCast", (spell) => { if (uiBusy()) return; toServer("pkfish:cast", { spell: String(spell || "") }); });
    on("pkfish:spots", (raw) => { const d = parse(raw) || {}; spots = Array.isArray(d.list) ? d.list : []; if (d.hintFadeSec !== undefined) { const n = Number(d.hintFadeSec); hintFade = Number.isFinite(n) && n >= 0 ? n : 5; } near = undefined; scan(); });
    on("pkfish:phase", (raw) => {
      const d = parse(raw) || {};
      phase = String(d.phase || "idle");
      if (phase !== "idle") closePick(true);
      if (phase !== "fight" && fighting) { endFight(); emit("fish:fightStop", {}); }
      if (phase === "wait" && d.lock) lockOn(d.yaw);
      if (phase === "wait") waitStart(d.anims, d.swapMs);
      if (phase === "fight") waitStop(false); // ท่า Accio ดึงปลาเล่นแทน
      if (phase === "idle") { waitStop(true); lockOff(); }
      both("fish:phase", d);
    });
    on("pkfish:baits", (raw) => {
      const d = parse(raw) || {};
      if (!canFish() || phase !== "idle" || picking) return;
      if (!(d.list || []).some((b) => b && Number(b.owned) > 0) && note({ text: "ไม่มีเหยื่อในกระเป๋า ไปซื้อที่ร้านขายเหยื่อก่อนนะ", ok: false })) return;
      picking = true;
      emit("fish:pick", d);
      focus(true); // ให้หน้าจอรับล้อเมาส์ + คลิก (กล้องหยุดหมุนชั่วคราว)
    });
    on("pkfish:fight", (raw) => { closePick(true); if (shopOpen) { closeShop(true); } startFight(parse(raw) || {}); });
    on("pkfish:shops", (raw) => { const d = parse(raw) || {}; shops = Array.isArray(d.list) ? d.list : []; nearShop = undefined; scan(); });
    on("pkfish:shop", (raw) => { const d = parse(raw) || {}; if (!d.id || fighting) return; if (d.win && (shared || !shopOpen) && sharedOn()) { shared = true; shopOpen = d.id; toShop("portkey:shopShow", { data: d.win }); return; } ensureView(); shopOpen = d.id; emit("fish:shop", d); focus(true); });
    on("pkfish:shopClose", () => closeShop(true));
    on("pkfish:leap", (raw) => emit("fish:leap", parse(raw) || {}));
    on("pkfish:revelio", (raw) => emit("fish:revelio", parse(raw) || {}));
    on("pkfish:notify", (raw) => { const d = parse(raw) || {}; if (!d.msg) return; if (shared) toShop("portkey:shopMsg", { msg: d.msg, ok: d.kind !== "bad" }); else tell("fish:toast", d); });
    on("pkfish:caught", (raw) => { const d = parse(raw) || {}; endFight(); both("fish:caught", { ...d, image: d.image || "" }); if (d.leap || d.sound) emit("fish:leap", { tier: d.tier, icon: d.icon, image: d.image || "", show: !!d.leap, sound: Number(d.sound) || 0 }); playCatch(d.anim, d.animMs); });
    on("pkfish:hand", (raw) => { const d = parse(raw) || {}; if (uiBusy() || fighting) return; playSeq([[d.in, false, d.inMs], [d.hold, true, d.holdMs], [d.out, false, d.outMs]]); });
    on("resourceStop", (name) => { if (name === RES && eKey) { try { Key.unbind("e", "down", eKey); } catch { /* ไม่เป็นไร */ } eKey = null; } if (name === RES && xKey) { try { Key.unbind("x", "down", xKey); } catch { /* ไม่เป็นไร */ } xKey = null; } if (name === RES) { for (const [k, f] of mKeys) { try { Key.unbind(k, "down", f); } catch { /* ไม่เป็นไร */ } } mKeys = []; closePick(false); endFight(); waitStop(true); lockOff(); input(false); } if (name === RES && view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } view = null; } });
    try { setInterval(safe("scan", scan), 500); } catch { /* ไม่เป็นไร */ }
    bindE();
    bindX();
    bindMouse();
    toServer("pkfish:hello", {});
  }
  setTimeout(safe("start", start), 3000);
 } catch (e) { try { console.error("[Portkey_Fishing] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
