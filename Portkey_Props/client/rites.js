// =====================================================================
// Portkey_Props (ฝั่งผู้เล่น)  v1.6.4 — 🎩 จุดพิธี + หมวกคัดสรร (เลือกบ้าน · คำพูดไทยเหนือหมวก)
// ป้ายไทยลอยตรงจุด (ฟอนต์เกมไม่มีภาษาไทย จึงวาดในหน้าเว็บโปร่งใส) · เข้าใกล้ = "กด F" · กด F = เดินไปนั่ง
// ทุกอย่างอยู่ใน try: ถ้าคำสั่งไหนไม่มีในเกมเวอร์ชันนี้ ระบบนี้ปิดตัวเองเงียบ ๆ ไม่ทำให้เข้าเซิร์ฟไม่ได้
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Props";
  const URL = `fw://resources/${RES}/ui/rites.html`;
  const HOUSE_URL = `fw://resources/${RES}/ui/house.html`;
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  const notify = (t) => { try { Game.notify(t); } catch { /* ไม่เป็นไร */ } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { console.warn(`[${RES}] rites ${label}:`, e && e.message ? e.message : e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { console.warn(`[${RES}] rites listen ${name}:`, e && e.message ? e.message : e); } };

  const HEAD_CM = 70;
  let MAX_CM = 3000, FADE_CM = 1500, SAY_CM = 4000, SAY_FADE = 2000;   // v1.6.4 ปรับได้ที่ ⚙️ ตั้งค่า › 👁 ระยะมองเห็นป้าย
  const fadeAlpha = (dist, fade, max) => (dist > fade && max > fade ? Math.max(0, 1 - (dist - fade) / (max - fade)) : 1);
  let rites = [], range = 200, near = null, otherUi = false, waitUntil = 0;
  let view = null, ready = false, timer = null, fails = 0;
  const seen = {};
  const says = new Map();   // v1.6.0 คำพูดหมวกคัดสรร: id -> { x, y, z, text, house }
  let choose = null, chooseReady = false, chooseData = null;
  let mineId = "", mineAt = 0;   // v1.6.2 จุดที่ตัวเรากำลังทำพิธีอยู่ (ป้ายขึ้น "กำลังเดินไปนั่ง" แทน "มีคนนั่งอยู่")
  // หน้าต่างอื่นเปิดอยู่ = ซ่อนป้าย · กันค้าง: ถ้าค่า "เปิด" ค้างเกิน 60 วิ ถือว่าปิดแล้ว (v1.6.1)
  let otherUiAt = 0;
  on("portkey:uiOpen", (open) => { otherUi = !!open && open !== "false"; otherUiAt = Date.now(); });
  const uiBusy = () => { if (otherUi && Date.now() - otherUiAt > 60000) otherUi = false; return otherUi; };

  function defs() { if (view !== null && ready) { try { Web.emit(view, "rites:defs", rites.map((r) => ({ id: r.id, name: r.name }))); } catch { /* ไม่เป็นไร */ } } }
  function stopView() {
    if (timer !== null) { try { clearInterval(timer); } catch { /* ไม่เป็นไร */ } timer = null; }
    if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } view = null; ready = false; }
  }
  function sync() {
    if ((!rites.length && !says.size) || fails > 3) return stopView();
    if (view === null) {
      try { view = Web.createView(URL, { focus: false, zIndex: 4 }); } catch (e) { fails++; console.warn(`[${RES}] rites view`, e && e.message ? e.message : e); view = null; return; }
      const id = view;
      Web.on(id, "rites:ready", safe("ready", () => { if (view !== id) return; ready = true; defs(); }));
    } else defs();
    if (timer === null) timer = setInterval(safe("frame", frame), 33);
  }
  function myPos() { try { return LocalPlayer.getPosition(); } catch { return null; } }
  function scan() {
    const at = myPos(); let best = null, bd = Infinity;
    if (at) for (const r of rites) { const d = Math.hypot(r.x - at.x, r.y - at.y); if (d < range && Math.abs(r.z - at.z) < 250 && d < bd) { bd = d; best = r; } }
    near = best;
  }
  function frame() {
    if (view === null || !ready) return;
    const out = [];
    let cam = null; if (!uiBusy()) { try { cam = Camera.capture(); } catch { cam = null; } }
    if (cam && cam.position && cam.rotation) {
      const c = cam.position, RAD = Math.PI / 180, fov = (cam.lens && cam.lens.fov) || 90;
      const yaw = cam.rotation.yaw * RAD, pitch = cam.rotation.pitch * RAD;
      const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
      const fwd = { x: cp * cy, y: cp * sy, z: sp }, right = { x: -sy, y: cy, z: 0 }, up = { x: -sp * cy, y: -sp * sy, z: cp };
      let W = 1920, H = 1080; try { const sz = Web.getScreenSize(); if (sz && sz.width) { W = sz.width; H = sz.height; } } catch { /* ค่าเริ่มต้น */ }
      const focal = (W / 2) / Math.tan((fov * RAD) / 2), now = Date.now();
      for (const r of rites) {
        const p = { x: r.x, y: r.y, z: r.z + HEAD_CM };
        const d = { x: p.x - c.x, y: p.y - c.y, z: p.z - c.z };
        const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z; if (depth < 30) continue;
        const dist = Math.hypot(d.x, d.y, d.z); if (dist > MAX_CM) continue;
        const sx = W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth, sy2 = H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth;
        if (sx < -300 || sx > W + 300 || sy2 < -200 || sy2 > H + 200) continue;
        const s = seen[r.id] || (seen[r.id] = { v: true, t: 0 });
        if (now - s.t > 250) { s.t = now; try { const hit = World.lineTrace(c, p, { objectTypes: ["worldStatic"] }); s.v = !hit || hit.distance >= dist - 60; } catch { s.v = true; } }
        if (!s.v) continue;
        out.push({ id: r.id, x: sx / W, y: sy2 / H, s: Math.max(0.45, Math.min(1.15, 1.25 - dist / 2200)), a: fadeAlpha(dist, FADE_CM, MAX_CM), near: !!(near && near.id === r.id), busy: r.busy ? (mineId === r.id ? "mine" : true) : false });
      }
      // คำพูดหมวกคัดสรร (ไม่ตรวจกำแพง · ไกล 40 ม. หาย)
      for (const [id, q] of says) {
        const d = { x: q.x - c.x, y: q.y - c.y, z: q.z - c.z };
        const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z; if (depth < 30) continue;
        const dist = Math.hypot(d.x, d.y, d.z); if (dist > SAY_CM) continue;
        const sx = W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth, sy2 = H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth;
        if (sx < -400 || sx > W + 400 || sy2 < -200 || sy2 > H + 200) continue;
        out.push({ id: "say:" + id, say: true, text: q.text, house: q.house, x: sx / W, y: sy2 / H, s: Math.max(0.55, Math.min(1.2, 1.3 - dist / 2500)), a: fadeAlpha(dist, SAY_FADE, SAY_CM) });
      }
    }
    try { Web.emit(view, "rites:frame", out); } catch { /* ไม่เป็นไร */ }
  }
  // F (หรือ E) ที่จุดพิธี · ไม่เช็กหน้าต่างอื่นแล้ว (ตอนหน้าต่างเปิด เกมไม่ส่งปุ่มมาอยู่แล้ว) v1.6.1
  function pressF(k) {
    if (!near || choose !== null || Date.now() < waitUntil) return;
    if (near.busy) return notify(mineId === near.id ? "🎩 กำลังเดินไปนั่ง…" : "🎩 มีคนนั่งอยู่ รอสักครู่");
    waitUntil = Date.now() + 1500;
    console.log(`[${RES}] rites: ${k || "F"} at ${near.id}`);
    Events.emitServer("pkprops:rite", { id: near.id });
  }
  // ---------------- v1.6.0 เลือกบ้านก่อนนั่ง ----------------
  function chooseClose() {
    if (choose === null) return;
    try { Web.destroyView(choose); } catch { /* ไม่เป็นไร */ }
    choose = null; chooseReady = false;
    try { Events.emit("portkey:uiOpen", false); } catch { /* ไม่เป็นไร */ }
  }
  function chooseOpen(d) {
    chooseData = d;
    if (choose !== null) { if (chooseReady) Web.emit(choose, "house:data", d); return; }
    try { choose = Web.createView(HOUSE_URL, { focus: true, zIndex: 130 }); } catch (e) { notify(`เปิดหน้าเลือกบ้านไม่ได้: ${e && e.message ? e.message : e}`); choose = null; return; }
    const id = choose;
    try { Events.emit("portkey:uiOpen", true); } catch { /* ไม่เป็นไร */ }
    Web.on(id, "house:ready", safe("house ready", () => { if (choose !== id) return; chooseReady = true; Web.emit(id, "house:data", chooseData); }));
    Web.on(id, "house:pick", safe("house pick", (raw) => {
      const p = parse(raw) || {};
      const data = chooseData || {};
      chooseClose();
      if (!p.house) return;
      waitUntil = Date.now() + 1500;
      Events.emitServer("pkprops:rite", { id: data.id, house: p.house, try: !!data.try });
    }));
  }
  function bind(k, fn) { const f = safe("key " + k, fn); try { Key.bind(k, "down", f); return true; } catch { try { Key.bind(k, f); return true; } catch { return false; } } }

  // v1.6.19 ก่อนเดินไปพิธี: เลิกท่าและปล่อยตัวที่ตรึงอยู่ (ท่าจากเมนู /e หรือที่นั่งอื่น) ไม่งั้นตัวละครเดินไม่ออก
  function freeBody() {
    try { if (typeof LocalPlayer.getAnchor !== "function" || !LocalPlayer.getAnchor()) return; } catch { return; }
    try { Events.emit("portkey:clipStart", JSON.stringify({ by: RES })); } catch { /* ไม่มีใครฟังก็ได้ */ }
    try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ }
    try { LocalPlayer.releaseAnchor(); } catch { /* ไม่เป็นไร */ }
  }

  function start() {
    try { setInterval(safe("scan", scan), 250); } catch { /* ไม่เป็นไร */ }
    if (!bind("f", () => pressF("F"))) console.warn(`[${RES}] rites: bind F failed`);
    if (!bind("e", () => pressF("E"))) console.warn(`[${RES}] rites: bind E failed`);
    on("pkprops:rites", (raw) => { const d = parse(raw) || {}; const n0 = rites.length; rites = Array.isArray(d.list) ? d.list : [];
      if (mineId && (Date.now() - mineAt > 3000) && !rites.some((x) => x.id === mineId && x.busy)) mineId = ""; range = Number(d.range) || 200;
      if (d.look) { const f = Math.max(0, Math.min(100, Number(d.look.fade) || 0)) / 100; MAX_CM = (Number(d.look.riteM) || 30) * 100; FADE_CM = MAX_CM * f; SAY_CM = (Number(d.look.sayM) || 40) * 100; SAY_FADE = SAY_CM * f; } if (rites.length !== n0) console.log(`[${RES}] rites: ${rites.length} point(s)`); scan(); sync(); });
    on("pkprops:ritego", (raw) => { const d = parse(raw) || {}; mineId = String(d.id || ""); mineAt = Date.now(); if (!d.here) freeBody(); if (!d.here) notify(`🎩 ${d.name || ""} · กำลังเดินไปนั่ง`); });
    on("pkprops:riteend", () => { waitUntil = 0; mineId = ""; });
    on("pkprops:ritechoose", (raw) => { waitUntil = 0; console.log(`[${RES}] rites: choose house`); chooseOpen(parse(raw) || {}); });
    on("pkprops:ritemsg", (raw) => { const d = parse(raw) || {}; if (d.msg) notify(d.msg); });
    on("pkprops:hatsay", (raw) => {
      const d = parse(raw) || {}; if (!d.id) return;
      if (d.off) says.delete(String(d.id)); else says.set(String(d.id), { x: +d.x, y: +d.y, z: +d.z, text: String(d.text || ""), house: String(d.house || "") });
      sync();
    });
    on("resourceStop", (name) => { if (name === RES) { stopView(); chooseClose(); } });
    try { Events.emitServer("pkprops:ritesHello", {}); } catch { /* ไม่เป็นไร */ }
  }
  setTimeout(safe("start", start), 3200);
 } catch (e) { try { console.error("[Portkey_Props] rites disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
