// =====================================================================
// Portkey_Props (ฝั่งผู้เล่น)  v1.11.0 — 🪑 จุดนั่ง
// v1.11.0 ที่นั่งที่นักเรียนของเกมนั่งอยู่ในห้องโถง เพชรไม่ขึ้น · ตัวละครขยับตามตอนแอดมินลากแกนปรับที่นั่ง (pkprops:seatlive)
// v1.10.0 ที่นั่งที่มี NPC ของเกมนั่งอยู่ เพชรไม่ขึ้น · อ่านเก้าอี้ของแมพส่งให้เมนูแอดมิน (ดึงที่นั่งในห้องนี้)
// v1.9.0 นั่งด้วยคลิกขวา: กดคลิกขวาค้างใกล้ที่นั่งว่าง = เพชรขึ้น จุดใกล้กลางจอสุดเต็มสี (v1.9.1 ไม่กด = ไม่มีอะไรบนจอ)
//        ปล่อย = นั่งจุดนั้นเลย (v1.9.2 ไม่มีเมนู) · แตะสั้นๆ ไม่นับ · E ไม่ใช้นั่งแล้ว (ยังใช้ลุก)
//        กันไม้ลั่น: กันคลิกขวาจากเกมเฉพาะตอนมีที่นั่งใกล้กลางจอ
//        เพิ่งร่ายคาถา / โดนโจมตี = ซ่อนเพชร 10 วินาที คลิกขวาเป็นการเล็งคาถาตามปกติ
// v1.6.9 ท่า "หั่นไส้กรอก" (โต๊ะอาหาร) ถือมีด: เซิร์ฟจัดการของในมือ · ส่ง clipStart ตั้งแต่กดนั่งด้วย
// v1.6.8 ก่อนเล่นท่านั่งส่ง Events.emit("portkey:clipStart") ให้ Portkey_Emote เก็บของในมือที่ค้าง
// v1.6.3 นั่งในพิธี (lock): ไม่มีแถบท่านั่ง · เปลี่ยนท่าไม่ได้ · ลุกเองไม่ได้ (E / เดิน) จนเซิร์ฟสั่งลุก
// v1.4.1 กันพังตอนโหลด: ทุกอย่างอยู่ใน try · ไม่ผูก event ของเกมตอนโหลด (เช็กการนั่งด้วย getAnchor แทน)
//        เริ่มทำงานหลังโหลดเสร็จ 3 วินาที · ถ้าเครื่องไหนไม่มีคำสั่งนั่ง ระบบนี้ปิดตัวเองเงียบ ๆ ไม่กระทบอย่างอื่น
// นั่งแล้ว ← → เปลี่ยนท่า · E หรือเดิน = ลุก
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
  let near = [];         // ที่นั่งว่างในระยะ (ยังไม่นั่ง)
  let sit = null;        // { id, x, y, z, yaw, group, pose }
  let view = null, viewReady = false, lastUi = "";
  let waitUntil = 0;     // กันกดรัว ระหว่างรอเซิร์ฟตอบ

  // ---------------- ป้ายบนจอ ----------------
  function ui(state) {
    const s = JSON.stringify(state);
    if (s === lastUi) return;
    lastUi = s;
    if (view === null) {
      if (!state.show) return;
      try { view = Web.createView(UI, { focus: false, zIndex: 7 }); } catch (e) { console.warn(`[${RES}] seat view`, e); view = null; return; }
      Web.on(view, "seat:ready", (raw) => {
        const d = parse(raw) || {}; if (Number(d.aspect) > 0) aspect = Number(d.aspect);
        viewReady = true; Web.emit(view, "seat:set", JSON.parse(lastUi)); lastPts = "";
      });
      return;
    }
    if (viewReady) Web.emit(view, "seat:set", state);
  }
  const groupPoses = (g) => [...poses.values()].filter((p) => p.group === g);
  function refreshUi() {
    if ((sit && sit.lock) || editing) return ui({ show: false });
    if (sit) {
      const list = groupPoses(sit.group), i = list.findIndex((p) => p.id === sit.pose);
      const p = poses.get(sit.pose) || { th: "" };
      ui({ show: true, mode: "sit", pose: p.th, idx: i + 1, total: list.length, fade: barFade });
    } else if (near.length) ui({ show: true, mode: "near" });
    else ui({ show: false });
  }

  // ---------------- หาจุดนั่งใกล้ตัว ----------------
  function myPos() { try { return LocalPlayer.getPosition(); } catch { return null; } }
  // NPC ของเกม (นักเรียน ชาวบ้าน) บนที่นั่ง: แต่ละเครื่องเห็นไม่เหมือนกัน จึงเช็กที่เครื่องนี้
  // v1.10.0 รายชื่อ NPC ของเกม · v1.11.0 นักเรียนที่นั่งในห้องโถงไม่อยู่ในรายชื่อ จึงยิงเส้นสั้นๆ ผ่านลำตัวหาตัวละครด้วย
  const NPC_R = 55, NPC_MS = 1000, RAY = 15;
  const RAYS = [[0, 0, 135, 0, 0, 25], [-RAY, 0, 60, RAY, 0, 60], [0, -RAY, 60, 0, RAY, 60], [-RAY, 0, 95, RAY, 0, 95], [0, -RAY, 95, 0, RAY, 95]];
  let npcs = [], npcAt = 0, npcBlocked = 0;
  const bodies = new Map();   // ที่นั่ง -> { t: เช็กเมื่อไหร่, k: ตำแหน่งที่เช็ก, hit }
  function readNpcs(at) {
    if (Date.now() - npcAt < NPC_MS) return;
    npcAt = Date.now(); npcs = [];
    try {
      for (const n of World.scheduledEntities()) if (n.spawned && n.position && Math.hypot(n.position.x - at.x, n.position.y - at.y) < range + NPC_R) npcs.push(n.position);
    } catch { /* เกมเก่าไม่มี = ไม่เช็ก */ }
  }
  function bodyOn(s) {
    for (const [a, b, c, d, e, f] of RAYS) {
      const h = World.lineTrace({ x: s.x + a, y: s.y + b, z: s.z + c }, { x: s.x + d, y: s.y + e, z: s.z + f }, { objectTypes: ["pawn"] });
      if (h && String(h.objectType).toLowerCase() === "pawn" && !(h.entity && h.entity.type === "player")) return true;   // เส้นหยุดที่โซนล่องหนได้ด้วย จึงดูว่าเป็นตัวละครจริง
    }
    return false;
  }
  // ที่ยังไม่เคยเช็ก = เช็กเลย · ที่เหลือวนเช็กใหม่ทีละ 4 ที่
  function readBodies(list) {
    const now = Date.now(), key = (s) => `${s.x},${s.y},${s.z}`, ids = new Set(list.map((s) => s.id));
    for (const id of [...bodies.keys()]) if (!ids.has(id)) bodies.delete(id);
    const fresh = list.filter((s) => (bodies.get(s.id) || {}).k !== key(s));
    const old = list.filter((s) => !fresh.includes(s) && now - bodies.get(s.id).t >= NPC_MS).sort((a, b) => bodies.get(a.id).t - bodies.get(b.id).t).slice(0, 4);
    for (const s of fresh.concat(old)) { let hit = false; try { hit = bodyOn(s); } catch { /* เกมเก่าไม่มี = ไม่เช็ก */ } bodies.set(s.id, { t: now, k: key(s), hit }); }
  }
  const npcOn = (s) => (bodies.get(s.id) || {}).hit || npcs.some((n) => Math.hypot(n.x - s.x, n.y - s.y) < NPC_R && Math.abs(n.z - s.z) < 200);
  function scan() {
    if (sit) return refreshUi();
    const at = myPos(), list = [];
    if (at && seats.length) {
      const feet = at.z - 95;
      for (const s of seats) {
        const d = Math.hypot(s.x - at.x, s.y - at.y);
        if (d < range && Math.abs(feet - s.z) < 160 && !busy.has(s.id)) list.push(s);
      }
    }
    if (list.length) { readNpcs(at); readBodies(list); }
    near = list.length ? list.filter((s) => !npcOn(s)) : list;
    npcBlocked = list.length - near.length;
    refreshUi();
  }

  // ---------------- v1.9.0 เพชร + คลิกขวา ----------------
  const MARK_UP = 50;          // เพชรอยู่เหนือพื้นใต้ที่นั่งเท่านี้ (ซม.) = ราวระดับเบาะ
  const PICK_R = 0.42;         // เลือกได้เมื่อห่างกลางจอไม่เกินเท่านี้ (เทียบความสูงจอ)
  const FIGHT_MS = 10000;      // เพิ่งร่ายคาถา / โดนโจมตี = พักระบบ
  let aspect = 16 / 9, lastPts = "";
  let target = null;           // id ที่นั่งที่ใกล้กลางจอสุด
  let hold = false;            // กำลังกดคลิกขวาค้างเลือกที่นั่ง
  let gameAim = false;         // คลิกขวาครั้งนี้เป็นของเกม (เล็งคาถา)
  const HOLD_MS = 200;         // กดสั้นกว่านี้ = ไม่นั่ง (กันแตะโดน)
  let holdAt = 0;
  let shown = false;           // มีเพชรค้างบนจอ (ต้องส่งรอบสุดท้ายไปลบ)
  let upSince = 0, fightUntil = 0, otherUi = false, hudHid = false;
  const held = {};             // ปุ่มที่กันจากเกมอยู่
  function swallow(k, v) {
    if (!!held[k] === v) return;
    try { Game.setKeySwallowed(k, v); held[k] = v; } catch { /* เกมเก่าไม่มี */ }
  }
  const isDown = (k) => { try { return !!Key.isDown(k); } catch { return false; } };
  const paused = () => !!sit || otherUi || hudHid || Date.now() < fightUntil;
  function onRight(state) {
    if (state === "down") {
      if (!paused() && target && held.mouse2) { hold = true; holdAt = Date.now(); upSince = 0; }
      else gameAim = true;
      return frame();
    }
    gameAim = false;
    const was = hold; hold = false;
    if (was && target && !paused() && Date.now() - holdAt >= HOLD_MS) askSit(target);
    frame();
  }
  // ทุกเฟรม: ตำแหน่งเพชรบนจอ + จุดที่เลือก + ปุ่มที่ต้องกันจากเกม
  function frame() {
    const now = Date.now();
    // ปล่อยปุ่มตอนเกมไม่ส่งสัญญาณมา (เปิดแชท / สลับจอ) = ยกเลิก
    if ((hold || gameAim) && !isDown("mouse2")) {
      if (!upSince) upSince = now;
      else if (now - upSince > 200) { hold = false; gameAim = false; upSince = 0; }
    } else upSince = 0;
    const pts = [];
    target = null;
    if (!paused() && near.length) {
      let best = PICK_R;
      for (const s of near) {
        let p = null; try { p = Camera.worldToScreen({ x: s.x, y: s.y, z: s.z + MARK_UP }); } catch { p = null; }
        if (!p) continue;
        pts.push({ id: s.id, x: Math.round(p.x * 1e4) / 1e4, y: Math.round(p.y * 1e4) / 1e4 });
        const d = Math.hypot((p.x - 0.5) * aspect, p.y - 0.5);
        if (d < best) { best = d; target = s.id; }
      }
    }
    // เริ่ม / เลิกกันคลิกขวาเฉพาะตอนไม่ได้กดอยู่ ไม่งั้นเกมไม่รู้ว่าปล่อยแล้ว (ค้างท่าเล็ง)
    if (!hold && !gameAim && !isDown("mouse2")) swallow("mouse2", !!target);
    if (!viewReady) return;
    // v1.9.1 เพชรขึ้นตอนกดค้างเท่านั้น
    const d = { pts: hold ? pts : [], on: hold ? target : null };
    const j = JSON.stringify(d);
    if (j !== lastPts) { lastPts = j; shown = d.pts.length > 0; Web.emit(view, "seat:pts", d); }
  }
  const fight = () => { fightUntil = Date.now() + FIGHT_MS; hold = false; };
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
    if (Date.now() < waitUntil || editing) return;
    if (sit && !sit.lock) stand(true);
  }
  function askSit(id) {
    if (Date.now() < waitUntil || sit) return;
    if (busy.has(id)) return notify("มีคนนั่งแล้ว");
    waitUntil = Date.now() + 800;
    // v1.6.9 ให้ Portkey_Emote เก็บของในมือก่อนเซิร์ฟให้ถือมีดของท่านั่ง (ไม่ให้เก็บผิดชิ้น)
    try { Events.emit("portkey:clipStart", JSON.stringify({ by: RES })); } catch { /* ไม่มีใครฟังก็ได้ */ }
    Events.emitServer("pkprops:sit", { id });
  }
  function switchPose(dir) {
    if (!sit || sit.lock || editing) return;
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
    if (!sit.lock && !editing) for (const k of ["w", "a", "s", "d", "space"]) { try { if (Key.isDown(k)) { moved = true; break; } } catch { /* ปุ่มนี้ใช้ไม่ได้ */ } }
    if (moved) return stand(true);
    let a = undefined;
    try { if (typeof LocalPlayer.getAnchor === "function") a = LocalPlayer.getAnchor(); } catch { a = undefined; }
    if (a === null) stand(true, false);
  }

  // v1.11.0 แอดมินลากแกนปรับที่นั่ง: ตัวละครที่นั่งอยู่ขยับตาม (ไม่เกิน 20 ครั้ง/วินาที ครั้งสุดท้ายไม่หาย)
  let editing = false, live = null, liveAt = 0;
  function onLive(raw) {
    const d = parse(raw) || {};
    if (d.on !== undefined) { editing = !!d.on; live = null; if (sit) sit.at = Date.now(); return refreshUi(); }
    live = d; flushLive();
  }
  function flushLive() {
    if (!live || !sit || !editing || Date.now() - liveAt < 50) return;
    const d = live; live = null; liveAt = Date.now();
    Object.assign(sit, { x: d.x, y: d.y, z: d.z, yaw: d.yaw, at: Date.now() });
    doAnchor(sit);
  }

  function bind(k, fn) { const f = safe("key " + k, fn); try { Key.bind(k, "down", f); return true; } catch { try { Key.bind(k, f); return true; } catch { return false; } } }

  // ---------------- จากเซิร์ฟ ----------------
  function start() {
  every(scan, 250, "scan");
  every(watch, 120, "watch");
  every(flushLive, 50, "live");
  on("pkprops:seatlive", onLive);
  every(() => { if (near.length || hold || gameAim || held.mouse2 || shown) frame(); }, 16, "frame");
  try { Key.bind("mouse2", "down", safe("mouse2 down", () => onRight("down"))); Key.bind("mouse2", "up", safe("mouse2 up", () => onRight("up"))); }
  catch (e) { console.warn(`[${RES}] seats: bind mouse2 failed`, e); }
  // Lumos / Revelio ไม่ใช่การต่อสู้
  on("localSpellCast", (spell) => { if (!/lumos|revelio/i.test(String(spell || ""))) fight(); });
  on("spellHit", (type, spell, cls, npc, me) => { if (me === true) fight(); });
  on("damageReceived", (dmg, cls, npc, me) => { if (me === true) fight(); });
  try { CombatEvents.arm(); } catch { /* เกมเก่าไม่มี */ }
  on("portkey:uiOpen", (open) => { otherUi = !!open && open !== "false"; });
  // /seatcheck: สถานะระบบนั่งของเครื่องนี้
  on("pkprops:seatcheck", () => {
    const left = Math.ceil((fightUntil - Date.now()) / 1000);
    const why = sit ? "กำลังนั่งอยู่" : otherUi ? "มีหน้าต่างอื่นเปิดอยู่" : hudHid ? "ซ่อนหน้าจออยู่" : left > 0 ? `พักหลังร่ายคาถา / โดนโจมตี อีก ${left} วินาที` : !near.length && npcBlocked ? `ที่นั่งใกล้ตัวมี NPC นั่งอยู่ ${npcBlocked} ที่` : !near.length ? "ไม่มีที่นั่งว่างใกล้ตัว" : target ? "พร้อม กดคลิกขวาค้างได้" : "หันมุมมองไปทางที่นั่ง";
    Events.emitServer("pkprops:seatcheck", { all: seats.length, near: near.length, rangeCm: range, swallow: !!held.mouse2, view: viewReady, npc: npcBlocked, why });
  });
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
  on("pkprops:seatbusy", (raw) => { busy = new Set((parse(raw) || {}).busy || []); scan(); });
  // v1.10.0 แอดมินกด "ดึงที่นั่งในห้องนี้": ส่งเก้าอี้ของแมพรอบตัว (ไม่เอาเตียง) [x, y, z, yaw, key, ชนิด, รูปทรง]
  // position ของเกม = จุดที่เริ่มนั่ง (พื้นหน้าเก้าอี้) ไม่ใช่บนเบาะ เซิร์ฟเก็บไว้เป็นต้นทาง แล้วแอดมินปรับให้ตรง
  on("pkprops:gameseats", () => {
    let list = [], err = "";
    try {
      list = LevelObjects.seats({ radius: 6000, limit: 500 }).filter((s) => !s.bed && s.position)
        .map((s) => [s.position.x, s.position.y, s.position.z, Number(s.yaw) || 0].map((v) => Math.round(v * 10) / 10).concat([s.key, s.kind, s.prop].map((v) => String(v || ""))));
    } catch (e) { err = String((e && e.message) || e); }
    Events.emitServer("pkprops:gameseats", { list, err });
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
  Events.on("portkey:hudHide", (raw) => {
    const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
    for (const v of [view]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
  });
  on("pkprops:sitno", (raw) => { waitUntil = 0; const d = parse(raw) || {}; if (d.msg) notify(d.msg, d.ok); });
  on("pkprops:sitend", () => { sitSeq++; stand(false); });
  on("resourceStop", (name) => {
    if (name !== RES) return;
    stand(false);
    swallow("mouse2", false);
    if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } view = null; }
  });
  try { Events.emitServer("pkprops:hello", {}); } catch { /* ไม่เป็นไร */ }
  }
  setTimeout(safe("start", start), 3000);
 } catch (e) { try { console.error("[Portkey_Props] seats disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
