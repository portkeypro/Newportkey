// =====================================================================
// sixski-dungeon (ฝั่งผู้เล่น)  v1.10.0
// - v1.10.0 ❤️ หลอดเลือดม่วงใสบนหัวมอน (เซิร์ฟส่งตำแหน่ง + เลือดทุก 0.25 วิ · เครื่องนี้เลื่อนให้นุ่มทุกเฟรม)
// - 🎁 ของดรอปบนพื้น: กด F ใกล้ของ = เก็บ (มาก่อนป้ายทางเข้า) · ไม่มีป้าย ไม่มีแถบบนจอ
// - หลอด EXP กลางล่างจอ (Lv · EXP / เต็มหลอด) · +EXP เด้ง · เลเวลอัป
// - สถานะดันเจียนมุมขวาบน (มอนเหลือ · บอส) · ป้ายไทยลอยบนบอส + ทางเข้า (กด F วาร์ป)
// ทุกอย่างอยู่ใน try: ถ้าคำสั่งไหนไม่มีในเกมเวอร์ชันนี้ ระบบนี้ปิดตัวเองเงียบ ๆ ไม่ทำให้เข้าเซิร์ฟไม่ได้
// =====================================================================
(() => {
 try {
  const RES = "sixski-dungeon";
  const URL = `fw://resources/${RES}/ui/hud.html`;
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  // แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
  const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
  const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
  const notify = (t, ok) => { if (note({ text: String(t), ok })) return; try { Game.notify(t); } catch { /* ไม่เป็นไร */ } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { console.warn(`[${RES}] ${label}:`, e && e.message ? e.message : e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { console.warn(`[${RES}] listen ${name}:`, e && e.message ? e.message : e); } };

  let view = null, ready = false, queue = [];
  let ents = [], entRange = 250, look = { rangeM: 40, fade: 50 }, bosses = [], near = null;
  // v1.10.0 มอนใกล้ตัว: id -> { x, y, z (ที่วาดอยู่), tx, ty, tz (ล่าสุดจากเซิร์ฟ), h, m, n, b }
  const mobs = new Map(); let mobNum = true;
  let otherUi = false, otherUiAt = 0, waitUntil = 0;
  const uiBusy = () => { if (otherUi && Date.now() - otherUiAt > 60000) otherUi = false; return otherUi; };
  on("portkey:uiOpen", (open) => { otherUi = !!open && open !== "false"; otherUiAt = Date.now(); emit("hud:hide", { hide: otherUi }); });

  function emit(ev, d) {
    if (view !== null && ready) { try { Web.emit(view, ev, d); } catch { /* ไม่เป็นไร */ } }
    else queue.push([ev, d]);
  }
  // v1.9.0 แจ้งเตือนกลางก่อน ไม่มี = HUD ของระบบนี้
  let oldSt = false;
  const tell = (ev, d) => { if (!note({ ev, d })) emit(ev, d); };
  function ensureView() {
    if (view !== null) return;
    try { view = Web.createView(URL, { focus: false, zIndex: 5 }); } catch (e) { console.warn(`[${RES}] hud`, e && e.message ? e.message : e); view = null; return; }
    const id = view;
    Web.on(id, "hud:ready", safe("ready", () => { if (view !== id) return; ready = true; const q = queue; queue = []; for (const [ev, d] of q) Web.emit(id, ev, d); }));
  }

  // กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
  let hudHid = false;
  Events.on("portkey:hudHide", (raw) => {
    const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
    for (const v of [view]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
  });
  // ---------------- ป้ายลอย (ทางเข้า + บอส) ----------------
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
      const focal = (W / 2) / Math.tan((fov * RAD) / 2), max = look.rangeM * 100, fade = max * (look.fade / 100);
      const put = (id, kind, x, y, z, extra, range) => {
        const d = { x: x - c.x, y: y - c.y, z: z - c.z };
        const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z; if (depth < 30) return;
        const dist = Math.hypot(d.x, d.y, d.z); if (dist > (range || max)) return;
        if (range) {
          const sx = W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth, sy2 = H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth;
          if (sx < -200 || sx > W + 200 || sy2 < -100 || sy2 > H + 100) return;
          out.push({ id, kind, x: sx / W, y: sy2 / H, s: Math.max(0.6, Math.min(1, 1.1 - dist / 4000)), a: 1, ...extra });
          return;
        }
        const sx = W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth, sy2 = H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth;
        if (sx < -300 || sx > W + 300 || sy2 < -200 || sy2 > H + 200) return;
        out.push({ id, kind, x: sx / W, y: sy2 / H, s: Math.max(0.5, Math.min(1.15, 1.25 - dist / 2400)), a: dist > fade && max > fade ? Math.max(0, 1 - (dist - fade) / (max - fade)) : 1, ...extra });
      };
      for (const e of ents) if (!fpOn || !near || near.id !== e.id) put("e:" + e.id, "ent", e.x, e.y, e.z + 90, { name: e.name, icon: e.icon, minLv: e.minLv, near: !!(near && near.id === e.id) });
      const mobIds = new Set();
      for (const [id, m] of mobs) {
        m.x += (m.tx - m.x) * 0.3; m.y += (m.ty - m.y) * 0.3; m.z += (m.tz - m.z) * 0.3;
        mobIds.add(String(id));
        put("m:" + id, "mob", m.x, m.y, m.z, { n: m.n, h: m.h, m: m.m, b: m.b, num: mobNum }, 10000);
      }
      // มีหลอดเลือดของบอสแล้ว = ไม่ต้องมีป้ายบอสซ้ำ
      for (const b of bosses) if (!mobIds.has(String(b.id))) put("b:" + b.id, "boss", b.x, b.y, b.z + 260, { name: b.name, hp: b.hp });
    }
    try { Web.emit(view, "hud:labels", out); } catch { /* ไม่เป็นไร */ }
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
  function myPos() { try { return LocalPlayer.getPosition(); } catch { return null; } }
  function scan() {
    const at = myPos(); let best = null, bd = Infinity;
    if (at) for (const e of ents) { const d = Math.hypot(e.x - at.x, e.y - at.y); if (d < entRange && Math.abs(e.z - at.z) < 300 && d < bd) { bd = d; best = e; } }
    near = best;
    fpShow(near && !uiBusy() ? { id: "sixski-dungeon.enter", x: near.x, y: near.y, z: near.z, d: bd, name: `${near.name || "ดันเจียน"}${near.minLv ? ` (Lv ${near.minLv}+)` : ""}`, text: "{ชื่อ}", zCm: 90 } : null);
  }
  let drops = [], pickRange = 200, pickWait = 0;
  function nearDrop() {
    const at = myPos(); if (!at || !drops.length) return false;
    for (const x of drops) if (Math.hypot(x.x - at.x, x.y - at.y) <= pickRange && Math.abs(at.z - 95 - x.z) < 400) return true;
    return false;
  }
  // v1.4.1: กด F มาได้ 2 ทาง (Key.bind + เช็กปุ่มเองทุก 50 มิลลิวินาที) เพราะ resource อื่นก็ bind F (หอพัก / Leech) แล้วอาจแย่งกัน
  let lastFAt = 0, fWasDown = false;
  function pressF(src) {
    if (src !== "hub" && fpHub() && !nearDrop()) return;   // ป้ายทางเข้า: ตัวกลางเป็นคนรับปุ่ม
    const now = Date.now();
    if (now - lastFAt < 200) return; // bind กับตัวเช็กเห็นการกดครั้งเดียวกัน
    lastFAt = now;
    if (uiBusy()) { if (near) console.log(`[${RES}] F (${src}): มีหน้าต่างอื่นเปิดอยู่ ข้ามไป`); return; }
    if (nearDrop()) { if (now < pickWait) return; pickWait = now + 250; Events.emitServer("pkdun:pick", {}); return; }
    if (!near || now < waitUntil) return;
    waitUntil = now + 1500;
    console.log(`[${RES}] F (${src}): เข้า ${near.name || near.id}`);
    Events.emitServer("pkdun:enter", { id: near.id });
  }
  function pollF() {
    let down = false;
    try { down = !!Key.isDown("f"); } catch { return; }
    if (down && !fWasDown) pressF("poll");
    fWasDown = down;
  }
  function bind(k, fn) { const f = safe("key " + k, fn); try { Key.bind(k, "down", f); return true; } catch { try { Key.bind(k, f); return true; } catch { return false; } } }

  function start() {
    ensureView();
    try { setInterval(safe("frame", frame), 33); } catch { /* ไม่เป็นไร */ }
    try { setInterval(safe("scan", scan), 250); } catch { /* ไม่เป็นไร */ }
    on("portkey:fPress", (id) => { if (id === "sixski-dungeon.enter") pressF("hub"); });
    if (!bind("f", () => pressF("bind"))) console.warn(`[${RES}] bind F failed`);
    try { setInterval(safe("pollF", pollF), 50); } catch { /* ไม่เป็นไร */ }
    on("pkdun:me", (raw) => { const d = parse(raw) || {}; note({ ev: "hud:me", d }); emit("hud:me", d); });
    on("pkdun:gain", (raw) => emit("hud:gain", parse(raw) || {}));
    on("pkdun:drops", (raw) => { const d = parse(raw) || {}; drops = Array.isArray(d.list) ? d.list : []; pickRange = (Number(d.range) || 2) * 100; });
    on("pkdun:picked", (raw) => tell("hud:picked", parse(raw) || {}));
    on("pkdun:levelup", (raw) => { const d = parse(raw) || {}; if (note({ ev: "hud:levelup", d })) return; emit("hud:levelup", d); notify(`🎉 เลเวลอัป! Lv ${d.lv}`); });
    on("pkdun:status", (raw) => { const d = parse(raw) || {}; bosses = Array.isArray(d.bosses) ? d.bosses : []; if (note({ ev: "hud:status", d: d.st || null })) { if (oldSt) { oldSt = false; emit("hud:status", null); } } else { oldSt = true; emit("hud:status", d.st || null); } });
    on("pkdun:mobs", (raw) => {
      const d = parse(raw) || {}, seen = new Set();
      mobNum = d.num !== false;
      for (const v of Array.isArray(d.list) ? d.list : []) {
        if (!v || !Number.isFinite(Number(v.x))) continue;
        seen.add(v.id);
        const m = mobs.get(v.id);
        const jump = !m || Math.hypot(m.tx - v.x, m.ty - v.y) > 1500; // เกิดใหม่ / วาร์ป = ไม่ต้องเลื่อน
        mobs.set(v.id, { x: jump ? v.x : m.x, y: jump ? v.y : m.y, z: jump ? v.z : m.z, tx: v.x, ty: v.y, tz: v.z, h: v.h, m: v.m, n: v.n, b: v.b });
      }
      for (const id of [...mobs.keys()]) if (!seen.has(id)) mobs.delete(id);
    });
    on("pkdun:cleared", (raw) => tell("hud:cleared", parse(raw) || {}));
    on("pkdun:entrances", (raw) => { const d = parse(raw) || {}; ents = Array.isArray(d.list) ? d.list : []; entRange = (Number(d.range) || 2.5) * 100; if (d.look) look = { rangeM: Number(d.look.rangeM) || 40, fade: Number.isFinite(Number(d.look.fade)) ? Number(d.look.fade) : 50 }; scan(); });
    on("pkdun:notify", (raw) => { const d = parse(raw) || {}; if (d.msg) { const c = noteOn(); notify(d.msg, d.ok); if (!c) emit("hud:toast", d); } });
    on("resourceStop", (name) => { if (name === RES && view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } view = null; } });
    try { Events.emitServer("pkdun:hello", {}); } catch { /* ไม่เป็นไร */ }
  }
  setTimeout(safe("start", start), 3500);
 } catch (e) { try { console.error("[sixski-dungeon] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
