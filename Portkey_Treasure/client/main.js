// =====================================================================
// Portkey_Treasure (ฝั่งผู้เล่น)  v1.0.0
// - เข็มทิศบนแผนที่ (ui/hud.html ไม่รับเมาส์ เดินได้ตามปกติ): เซิร์ฟบอกทิศของหีบ · เครื่องนี้หมุนเข็มตามที่กล้องหัน
// - ร่ายเวท (localSpellCast) → บอกเซิร์ฟเฉพาะตอนล่าอยู่ (หรือ 60 วิหลัง /treasurecheck)
// - ห่อสมบัติบนพื้น: ป้าย "F เก็บ" · ใช้ปุ่ม F ร่วมกับ resource อื่น (portkey:fClaim ใกล้สุดได้ก่อน)
// - หิ้วห่อสมบัติ = ลงจากไม้กวาด / พาหนะเอง
// ทุกอย่างอยู่ใน try: คำสั่งไหนไม่มีในเกมเวอร์ชันนี้ ส่วนนั้นหยุดเงียบ ๆ
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Treasure";
  const URL = `fw://resources/${RES}/ui/hud.html`;
  const READ = "/Game/Animation/Human/Stations/Silver/COM_03/SIG_STN_STND_FS_TreasureMap_Frustrated_v01_anm.SIG_STN_STND_FS_TreasureMap_Frustrated_v01_anm";
  const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };
  const warn = (label, e) => console.warn(`[${RES}] ${label}:`, e && e.message ? e.message : e);
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { warn(label, e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { warn(`listen ${name}`, e); } };
  const toServer = (ev, d) => { try { Events.emitServer(ev, JSON.stringify(d || {})); } catch (e) { warn(`emitServer ${ev}`, e); } };

  // ---------------- หน้าจอ ----------------
  let view = null, ready = false, queue = [];
  function flush(id) { if (view !== id || ready) return; ready = true; for (const [ev, d] of queue.splice(0)) { try { Web.emit(id, ev, d); } catch { /* ไม่เป็นไร */ } } }
  function ensureView() {
    if (view !== null) return;
    let id = null;
    try { id = Web.createView(URL, { focus: false, zIndex: 8 }); } catch (e) { warn("hud", e); }
    if (id === null || id === undefined || (typeof id === "number" && id < 0)) return;
    view = id;
    try { Web.on(id, "tr:ready", () => flush(id)); } catch (e) { warn("Web.on", e); }
    setTimeout(() => flush(id), 2000); // สำรอง: สัญญาณ ready มาไม่ถึง
  }
  function emit(ev, d) {
    ensureView();
    if (view !== null && ready) { try { Web.emit(view, ev, d); } catch { /* ไม่เป็นไร */ } }
    else { queue.push([ev, d]); if (queue.length > 30) queue.shift(); }
  }

  // ---------------- สถานะ ----------------
  let hunt = null, carry = null, nav = null, drops = [], pickCm = 250, watchUntil = 0;
  let otherUi = false, otherUiAt = 0, nearDrop = false, lastPrompt = "", lastNeedle = "", lastCast = 0, readTimer = null;
  const uiBusy = () => { if (otherUi && Date.now() - otherUiAt > 60000) otherUi = false; return otherUi; };
  const myPos = () => { try { return LocalPlayer.getPosition(); } catch { return null; } };
  function camYaw() {
    try { const c = Camera.capture(); if (c && c.rotation && Number.isFinite(c.rotation.yaw)) return c.rotation.yaw; } catch { /* ใช้ทิศตัวละคร */ }
    try { const r = LocalPlayer.getRotation(); if (r && Number.isFinite(r.yaw)) return r.yaw; } catch { /* ไม่มี */ }
    return 0;
  }

  // ---------------- เข็มทิศ (ทุก 33 ms ส่งเฉพาะตอนเปลี่ยน) ----------------
  function needle() {
    if (!hunt || hunt.phase !== "hunt" || !nav) return;
    const d = { mode: nav.mode, far: nav.far || "", close: !!nav.close };
    if (nav.mode === "point") d.a = Math.round((((nav.b - camYaw()) % 360) + 360) % 360);
    const k = JSON.stringify(d);
    if (k !== lastNeedle) { lastNeedle = k; emit("tr:nav", d); }
  }

  // ---------------- ห่อบนพื้น + ปุ่ม F ----------------
  const claims = {};
  on("portkey:fClaim", (raw) => { const c = parse(raw); if (c.res && c.res !== RES) claims[c.res] = { d: Number(c.d), t: Date.now() }; });
  function scan() {
    const at = drops.length && !uiBusy() ? myPos() : null;
    let best = null;
    if (at) for (const b of drops) { const d = Math.hypot(b.x - at.x, b.y - at.y); if (d <= pickCm && Math.abs(at.z - 95 - b.z) < 400 && (best === null || d < best)) best = d; }
    nearDrop = false;
    if (best !== null) {
      try { Events.emit("portkey:fClaim", { res: RES, d: best }); } catch { /* ไม่เป็นไร */ }
      nearDrop = !Object.values(claims).some((c) => Date.now() - c.t < 250 && c.d < best);
    }
    const k = String(nearDrop);
    if (k !== lastPrompt) { lastPrompt = k; emit("tr:prompt", { on: nearDrop }); }
  }
  const onF = safe("key f", () => { if (nearDrop && !uiBusy()) { nearDrop = false; toServer("pktr:pick"); } });

  // ---------------- หิ้วห่อ = ห้ามขี่ ----------------
  function offMounts() {
    if (!carry) return;
    const list = [typeof Broom !== "undefined" ? Broom : null, typeof FlyingMount !== "undefined" ? FlyingMount : null, typeof GroundMount !== "undefined" ? GroundMount : null];
    for (const M of list) {
      let up = false; try { up = !!(M && M.isMounted()); } catch { up = false; }
      if (!up) continue;
      let off = false; try { off = M.dismount(true) !== false; } catch { off = false; }
      if (!off) { try { M.dismount(); } catch { /* ไม่เป็นไร */ } }
      emit("tr:toast", { msg: "หิ้วห่อสมบัติอยู่ ขี่ไม่ได้", kind: "bad" });
    }
  }

  // ---------------- จากเซิร์ฟ ----------------
  on("pktr:state", (raw) => {
    const d = parse(raw), was = hunt;
    hunt = d.hunt || null; carry = d.carry || null;
    if (!hunt || !was) nav = null;
    lastNeedle = "";
    emit("tr:state", { hunt, carry });
  });
  on("pktr:nav", (raw) => { nav = parse(raw); });
  on("pktr:drops", (raw) => { const d = parse(raw); drops = Array.isArray(d.list) ? d.list : []; pickCm = Number(d.r) || 250; });
  on("pktr:notify", (raw) => emit("tr:toast", parse(raw)));
  on("pktr:got", (raw) => emit("tr:got", parse(raw)));
  on("pktr:sound", (raw) => emit("tr:sound", parse(raw)));
  on("pktr:bite", () => emit("tr:bite", {}));
  on("pktr:poison", (raw) => emit("tr:poison", parse(raw)));
  on("pktr:watch", (raw) => { watchUntil = Date.now() + (Number(parse(raw).ms) || 0); });
  on("pktr:read", (raw) => {
    try { LocalPlayer.playClip(READ, { loop: true }); } catch { return; }
    if (readTimer) clearTimeout(readTimer);
    readTimer = setTimeout(() => { readTimer = null; try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }, Number(parse(raw).ms) || 2500);
  });
  on("portkey:uiOpen", (v) => { otherUi = !!v && v !== "false"; otherUiAt = Date.now(); });
  on("resourceStop", (name) => {
    if (name !== RES) return;
    hunt = null; carry = null; drops = [];
    try { Key.unbind("f", "down", onF); } catch { /* ไม่เป็นไร */ }
    if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } view = null; }
  });
  on("localSpellCast", (spell) => {
    const t = Date.now();
    if (!(hunt && nav && nav.close) && t >= watchUntil) return;
    if (t - lastCast < 200) return;
    lastCast = t; toServer("pktr:cast", { spell: String(spell || "") });
  });

  setTimeout(safe("start", () => {
    ensureView();
    try { Key.bind("f", "down", onF); } catch { try { Key.bind("f", onF); } catch (e) { warn("bind f", e); } }
    setInterval(safe("needle", needle), 33);
    setInterval(safe("scan", scan), 100);
    setInterval(safe("mounts", offMounts), 500);
    toServer("pktr:hello");
  }), 3000);
 } catch (e) { console.warn("[Portkey_Treasure] client off:", e && e.message ? e.message : e); }
})();
