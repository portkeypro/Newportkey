// =====================================================================
// Portkey_Props (ฝั่งผู้เล่น)  v1.6.3 — 🪑 จุดนั่ง
// v1.6.9 ท่า "หั่นไส้กรอก" (โต๊ะอาหาร) ถือมีด: เซิร์ฟจัดการของในมือ · ส่ง clipStart ตั้งแต่กด E ด้วย
// v1.6.8 ก่อนเล่นท่านั่งส่ง Events.emit("portkey:clipStart") ให้ Portkey_Emote เก็บของในมือที่ค้าง
// v1.6.3 นั่งในพิธี (lock): ไม่มีแถบท่านั่ง · เปลี่ยนท่าไม่ได้ · ลุกเองไม่ได้ (E / เดิน) จนเซิร์ฟสั่งลุก
// v1.4.1 กันพังตอนโหลด: ทุกอย่างอยู่ใน try · ไม่ผูก event ของเกมตอนโหลด (เช็กการนั่งด้วย getAnchor แทน)
//        เริ่มทำงานหลังโหลดเสร็จ 3 วินาที · ถ้าเครื่องไหนไม่มีคำสั่งนั่ง ระบบนี้ปิดตัวเองเงียบ ๆ ไม่กระทบอย่างอื่น
// เข้าใกล้จุดนั่ง → "กด E นั่ง" · นั่งแล้ว ← → เปลี่ยนท่า · E หรือเดิน = ลุก
// ใช้ LocalPlayer.anchor (นั่งทับเก้าอี้ได้ ไม่ตก ไม่โดนดันออก) + LocalPlayer.playClip (ทุกคนเห็นท่าเดียวกัน)
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Props";
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { console.warn(`[${RES}] seats ${label}:`, e && e.message ? e.message : e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); return true; } catch (e) { console.warn(`[${RES}] seats cannot listen ${name}:`, e && e.message ? e.message : e); return false; } };
  const UI = `fw://resources/${RES}/ui/seat.html`;
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  // แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
  const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
  const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
  const notify = (t, ok) => { if (note({ text: String(t), ok })) return; try { Game.notify(t); } catch { /* HUD ยังไม่พร้อม */ } };

  let seats = [], busy = new Set(), poses = new Map(), groups = [], range = 150, barFade = 5; // v1.6.16 barFade = แถบท่านั่งจางหายหลังกี่วินาที (0 = โชว์ตลอด)
  let near = null;       // จุดนั่งที่ใกล้สุด (ยังไม่นั่ง)
  let sit = null;        // { id, x, y, z, yaw, group, pose }
  let view = null, viewReady = false, lastUi = "";
  let waitUntil = 0;     // กันกด E รัว ระหว่างรอเซิร์ฟตอบ

  // ---------------- ป้ายบนจอ ----------------
  function ui(state) {
    const s = JSON.stringify(state);
    if (s === lastUi) return;
    lastUi = s;
    if (view === null) {
      if (!state.show) return;
      try { view = Web.createView(UI, { focus: false, zIndex: 7 }); } catch (e) { console.warn(`[${RES}] seat view`, e); view = null; return; }
      Web.on(view, "seat:ready", () => { viewReady = true; Web.emit(view, "seat:set", JSON.parse(lastUi)); });
      return;
    }
    if (viewReady) Web.emit(view, "seat:set", state);
  }
  const groupPoses = (g) => [...poses.values()].filter((p) => p.group === g);
  function refreshUi() {
    if (sit && sit.lock) return ui({ show: false });
    if (sit) {
      const list = groupPoses(sit.group), i = list.findIndex((p) => p.id === sit.pose);
      const p = poses.get(sit.pose) || { th: "" };
      ui({ show: true, mode: "sit", pose: p.th, idx: i + 1, total: list.length, fade: barFade });
    } else if (near) {
      ui({ show: true, mode: "near", busy: busy.has(near.id), group: (groups.find((g) => g[0] === near.group) || [0, ""])[1] });
    } else ui({ show: false });
  }

  // ---------------- หาจุดนั่งใกล้ตัว ----------------
  function myPos() { try { return LocalPlayer.getPosition(); } catch { return null; } }
  function scan() {
    if (sit) return refreshUi();
    const at = myPos();
    let best = null, bd = Infinity;
    if (at && seats.length) {
      const feet = at.z - 95;
      for (const s of seats) {
        const d = Math.hypot(s.x - at.x, s.y - at.y);
        if (d < range && Math.abs(feet - s.z) < 160 && d < bd) { bd = d; best = s; }
      }
    }
    near = best;
    refreshUi();
  }
  const every = (fn, ms, label) => { try { setInterval(safe(label, fn), ms); } catch { /* ไม่เป็นไร */ } };

  // ---------------- นั่ง / ลุก ----------------
  // v1.6.8 บอกระบบอื่น (Portkey_Emote) ว่ากำลังจะเล่นท่านั่ง ให้เก็บของในมือที่ค้าง
  function playPose(id) {
    const p = poses.get(id); if (!p) return;
    try { Events.emit("portkey:clipStart", JSON.stringify({ by: RES })); } catch { /* ไม่มีใครฟังก็ได้ */ }
    try { LocalPlayer.playClip(p.path, { loop: true }); } catch (e) { console.warn(`[${RES}] playClip`, e); }
  }
  function doAnchor(s) {
    const o = { x: s.x, y: s.y, z: s.z, yaw: s.yaw, camera: false, seated: true };
    try { if (LocalPlayer.anchor(o) !== false) return true; } catch { /* ลองแบบที่ 2 */ }
    try { return LocalPlayer.anchor(s.x, s.y, s.z, o) !== false; } catch (e) { console.warn(`[${RES}] anchor`, e); return false; }
  }
  function exitPoint(s) {
    const r = (s.yaw * Math.PI) / 180;
    return { x: s.x + Math.cos(r) * 70, y: s.y + Math.sin(r) * 70, z: s.z, yaw: s.yaw };
  }
  // tell = บอกเซิร์ฟด้วย · release = ปล่อย anchor (false เมื่อเกมปล่อยเองแล้ว)
  function stand(tell, release = true) {
    if (!sit) return;
    const s = sit; sit = null;
    try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ }
    if (release) { try { LocalPlayer.releaseAnchor(exitPoint(s)); } catch { try { LocalPlayer.releaseAnchor(); } catch { /* ไม่เป็นไร */ } } }
    if (tell) Events.emitServer("pkprops:stand", {});
    refreshUi();
  }
  function onE() {
    if (Date.now() < waitUntil) return;
    if (sit) { if (sit.lock) return; return stand(true); }
    if (!near) return;
    if (busy.has(near.id)) return notify("มีคนนั่งแล้ว");
    waitUntil = Date.now() + 800;
    // v1.6.9 ให้ Portkey_Emote เก็บของในมือก่อนเซิร์ฟให้ถือมีดของท่านั่ง (ไม่ให้เก็บผิดชิ้น)
    try { Events.emit("portkey:clipStart", JSON.stringify({ by: RES })); } catch { /* ไม่มีใครฟังก็ได้ */ }
    Events.emitServer("pkprops:sit", { id: near.id });
  }
  function switchPose(dir) {
    if (!sit || sit.lock) return;
    const list = groupPoses(sit.group); if (list.length < 2) return;
    let i = list.findIndex((p) => p.id === sit.pose);
    i = (i + dir + list.length) % list.length;
    sit.pose = list[i].id;
    playPose(sit.pose);
    Events.emitServer("pkprops:sitpose", { pose: sit.pose });
    refreshUi();
  }
  // เดิน (WASD) = ลุก · เกมปล่อยเอง (ตาย / วาร์ป / ขี่ไม้กวาด) = ลุก
  function watch() {
    if (!sit || Date.now() - sit.at < 800) return;
    let moved = false;
    if (!sit.lock) for (const k of ["w", "a", "s", "d", "space"]) { try { if (Key.isDown(k)) { moved = true; break; } } catch { /* ปุ่มนี้ใช้ไม่ได้ */ } }
    if (moved) return stand(true);
    let a = undefined;
    try { if (typeof LocalPlayer.getAnchor === "function") a = LocalPlayer.getAnchor(); } catch { a = undefined; }
    if (a === null) stand(true, false);
  }

  function bind(k, fn) { const f = safe("key " + k, fn); try { Key.bind(k, "down", f); return true; } catch { try { Key.bind(k, f); return true; } catch { return false; } } }

  // ---------------- จากเซิร์ฟ ----------------
  function start() {
  every(scan, 250, "scan");
  every(watch, 120, "watch");
  if (!bind("e", onE)) console.warn(`[${RES}] seats: bind E failed`);
  if (!bind("left", () => switchPose(-1))) bind("arrowleft", () => switchPose(-1));
  if (!bind("right", () => switchPose(1))) bind("arrowright", () => switchPose(1));
  on("pkprops:seats", (raw) => {
    const d = parse(raw) || {};
    seats = Array.isArray(d.list) ? d.list : [];
    busy = new Set(d.busy || []);
    if (Array.isArray(d.poses)) poses = new Map(d.poses.map((p) => [p.id, p]));
    if (Array.isArray(d.groups)) groups = d.groups;
    if (d.range) range = Number(d.range) || 150;
    if (d.barFadeSec !== undefined) { const n = Number(d.barFadeSec); barFade = Number.isFinite(n) && n >= 0 ? n : 5; }
    scan();
  });
  // v1.6.19 เก้าอี้พิธี: ระหว่างวาร์ปเกมยังไม่ให้นั่ง = ลองใหม่ทุก 0.4 วินาที (ไม่เกิน 3 วินาที)
  let sitSeq = 0;
  const sitOk = (d, seq, left) => {
    if (seq !== sitSeq) return;
    waitUntil = 0;
    const held = doAnchor(d);
    if (!held && d.lock && left > 0) { setTimeout(safe("sit retry", () => sitOk(d, seq, left - 1)), 400); return; }
    if (!held) { notify("นั่งไม่ได้ตอนนี้"); Events.emitServer("pkprops:stand", {}); sit = null; return refreshUi(); }
    const samePose = sit && sit.id === d.id && sit.pose === d.pose;
    sit = { id: d.id, x: d.x, y: d.y, z: d.z, yaw: d.yaw, group: d.group, pose: d.pose, lock: !!d.lock, at: sit && d.again ? sit.at : Date.now() };
    if (!samePose || !d.again) playPose(d.pose);
    refreshUi();
  };
  on("pkprops:sitok", (raw) => sitOk(parse(raw) || {}, ++sitSeq, 7));
  // กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
  let hudHid = false;
  Events.on("portkey:hudHide", (raw) => {
    const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
    for (const v of [view]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
  });
  on("pkprops:sitno", (raw) => { waitUntil = 0; const d = parse(raw) || {}; if (d.msg) notify(d.msg, d.ok); });
  on("pkprops:sitend", () => { sitSeq++; stand(false); });
  on("resourceStop", (name) => {
    if (name !== RES) return;
    stand(false);
    if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } view = null; }
  });
  try { Events.emitServer("pkprops:hello", {}); } catch { /* ไม่เป็นไร */ }
  }
  setTimeout(safe("start", start), 3000);
 } catch (e) { try { console.error("[Portkey_Props] seats disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
