// =====================================================================
// sixski-party (ฝั่งผู้เล่น)  v1.0.0
// - แถบสมาชิกมุมซ้าย (ชื่อ + หลอดเลือด + 👑) · ชื่อลอยบนหัวสมาชิก (เห็นเฉพาะในปาร์ตี้)
// - กด P (แอดมินเปลี่ยนได้) เปิดหน้าต่างปาร์ตี้: ชวน / ตอบคำชวน / เตะ / ส่งต่อหัวหน้า / ออก / ยุบ
// ทุกอย่างอยู่ใน try: ถ้าคำสั่งไหนไม่มีในเกมเวอร์ชันนี้ ระบบนี้ปิดตัวเองเงียบ ๆ
// =====================================================================
(() => {
 try {
  const RES = "sixski-party";
  const URL = (n) => `fw://resources/${RES}/ui/${n}.html`;
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  const notify = (t) => { try { Game.notify(t); } catch { /* ไม่เป็นไร */ } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { console.warn(`[${RES}] ${label}:`, e && e.message ? e.message : e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { console.warn(`[${RES}] listen ${name}:`, e && e.message ? e.message : e); } };

  // ---------------- HUD ----------------
  let hud = null, hudReady = false, queue = [];
  let mates = [], cfg = { key: "p", overhead: true, overheadM: 150, barOn: true }, keyBound = "";
  let otherUi = false, otherUiAt = 0;
  const uiBusy = () => { if (otherUi && Date.now() - otherUiAt > 60000) otherUi = false; return otherUi; };
  function hudEmit(ev, d) { if (hud !== null && hudReady) { try { Web.emit(hud, ev, d); } catch { /* ไม่เป็นไร */ } } else queue.push([ev, d]); }
  function hudCreate() {
    if (hud !== null) return;
    try { hud = Web.createView(URL("hud"), { focus: false, zIndex: 6 }); } catch (e) { console.warn(`[${RES}] hud`, e && e.message ? e.message : e); hud = null; return; }
    const id = hud;
    Web.on(id, "hud:ready", safe("ready", () => { if (hud !== id) return; hudReady = true; const q = queue; queue = []; for (const [ev, d] of q) Web.emit(id, ev, d); }));
  }
  function frame() {
    if (hud === null || !hudReady) return;
    const out = [];
    if (cfg.overhead && mates.length && !uiBusy() && win === null) {
      let cam = null; try { cam = Camera.capture(); } catch { cam = null; }
      if (cam && cam.position && cam.rotation) {
        const c = cam.position, RAD = Math.PI / 180, fov = (cam.lens && cam.lens.fov) || 90;
        const yaw = cam.rotation.yaw * RAD, pitch = cam.rotation.pitch * RAD;
        const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
        const fwd = { x: cp * cy, y: cp * sy, z: sp }, right = { x: -sy, y: cy, z: 0 }, up = { x: -sp * cy, y: -sp * sy, z: cp };
        let W = 1920, H = 1080; try { const sz = Web.getScreenSize(); if (sz && sz.width) { W = sz.width; H = sz.height; } } catch { /* ค่าเริ่มต้น */ }
        const focal = (W / 2) / Math.tan((fov * RAD) / 2), max = cfg.overheadM * 100;
        for (const m of mates) {
          const d = { x: m.x - c.x, y: m.y - c.y, z: m.z + 115 - c.z };
          const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z; if (depth < 30) continue;
          const dist = Math.hypot(d.x, d.y, d.z); if (dist > max) continue;
          const sx = W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth, sy2 = H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth;
          if (sx < -200 || sx > W + 200 || sy2 < -100 || sy2 > H + 100) continue;
          out.push({ id: m.id, name: m.name, leader: m.leader, hp: m.hp, x: sx / W, y: sy2 / H, s: Math.max(0.6, Math.min(1.1, 1.2 - dist / 3000)), a: dist > max * 0.7 ? Math.max(0, 1 - (dist - max * 0.7) / (max * 0.3)) : 1, dm: Math.round(dist / 100) });
        }
      }
    }
    try { Web.emit(hud, "hud:tags", out); } catch { /* ไม่เป็นไร */ }
  }

  // ---------------- หน้าต่างปาร์ตี้ ----------------
  let win = null, winReady = false, winData = null;
  function winOpen(d) {
    winData = d;
    if (win !== null) { if (winReady) Web.emit(win, "pt:data", d); return; }
    try { win = Web.createView(URL("party"), { focus: true, zIndex: 135 }); } catch (e) { notify(`เปิดหน้าต่างปาร์ตี้ไม่ได้: ${e && e.message ? e.message : e}`); win = null; return; }
    const id = win;
    try { Events.emit("portkey:uiOpen", true); } catch { /* ไม่เป็นไร */ }
    hudEmit("hud:hide", { hide: true });
    Web.on(id, "pt:ready", safe("pt ready", () => { if (win !== id) return; winReady = true; Web.emit(id, "pt:data", winData); }));
    Web.on(id, "pt:act", safe("pt act", (raw) => {
      const a = parse(raw) || {};
      if (a.type === "close") return winClose();
      Events.emitServer("pkparty:act", a);
    }));
  }
  function winClose() {
    if (win === null) return;
    try { Web.destroyView(win); } catch { /* ไม่เป็นไร */ }
    win = null; winReady = false; winData = null;
    try { Events.emit("portkey:uiOpen", false); } catch { /* ไม่เป็นไร */ }
    hudEmit("hud:hide", { hide: false });
  }
  let waitUntil = 0;
  function pressKey() {
    if (win !== null) return winClose();
    if (uiBusy() || Date.now() < waitUntil) return;
    waitUntil = Date.now() + 600;
    Events.emitServer("pkparty:open", {});
  }
  function bindKey(k) {
    if (!k || keyBound) return;
    const f = safe("key " + k, pressKey);
    try { Key.bind(k, "down", f); keyBound = k; } catch { try { Key.bind(k, f); keyBound = k; } catch { console.warn(`[${RES}] bind ${k} failed`); } }
  }

  function start() {
    hudCreate();
    try { setInterval(safe("frame", frame), 33); } catch { /* ไม่เป็นไร */ }
    on("portkey:uiOpen", (open) => { if (win !== null) return; otherUi = !!open && open !== "false"; otherUiAt = Date.now(); hudEmit("hud:hide", { hide: otherUi }); });
    on("pkparty:state", (raw) => {
      const d = parse(raw) || {};
      if (d.cfg) { cfg = { ...cfg, ...d.cfg }; bindKey(cfg.key); }
      if (!d.party) mates = [];
      hudEmit("hud:state", d);
      if (win !== null && winReady) Web.emit(win, "pt:state", d);
    });
    on("pkparty:pos", (raw) => { const l = parse(raw); mates = Array.isArray(l) ? l : []; });
    on("pkparty:win", (raw) => winOpen(parse(raw) || {}));
    on("pkparty:invited", (raw) => { const d = parse(raw) || {}; hudEmit("hud:invite", d); notify(`✉️ ${d.from} ชวนเข้าปาร์ตี้ · กด ${String(cfg.key || "p").toUpperCase()} เพื่อตอบ`); });
    on("pkparty:notify", (raw) => { const d = parse(raw) || {}; if (!d.msg) return; if (win !== null && winReady) Web.emit(win, "pt:msg", d); else { notify(d.msg); hudEmit("hud:toast", d); } });
    on("resourceStop", (name) => {
      if (name !== RES) return;
      winClose();
      if (hud !== null) { try { Web.destroyView(hud); } catch { /* ไม่เป็นไร */ } hud = null; }
    });
    try { Events.emitServer("pkparty:hello", {}); } catch { /* ไม่เป็นไร */ }
    setTimeout(safe("bind default", () => bindKey(cfg.key)), 5000);
  }
  setTimeout(safe("start", start), 3500);
 } catch (e) { try { console.error("[sixski-party] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
