// =====================================================================
// Portkey_BroomRace (ฝั่งผู้เล่น)  v1.2.2 — 🏁 สนามแข่งไม้กวาด
// - v1.2.2 ด่านของเกมค้างจากรอบก่อน = ล้างก่อนเริ่ม · จบแล้วเช็กว่าด่านปิดจริง (ลงไม้กวาดได้) · ส่ง log ทุกขั้นให้เซิร์ฟ · /raceleave
// - v1.1.0 ส่งเส้นทางเดิมของด่านเกม (Races.getTrack) ให้แอดมินใช้ · เก็บของเดิมไว้ก่อนเราเปลี่ยนเส้นทาง
// - v1.0.1 เกมเริ่มด่านแล้ววางผู้เล่นไว้ที่แท่นของเกม: พาทุกคนไปรวมก่อนจุดแรกของสนามเรา หันไปทางจุดถัดไป
// - ป้ายเริ่ม: ยืนใกล้ป้าย = ขึ้น [F] ลงแข่ง · กด F = เข้าคิว (คนอื่นกด F ร่วมได้ภายในเวลารอ)
// - เริ่มแข่ง: ใช้สนามแข่งของเกม (Races) ตั้งเส้นทางของเรา · ห่วง ฟองเร่ง หน้าจอนับเวลา เป็นของเกมเอง
// - ส่งห่วงที่ลอด / จบ ให้เซิร์ฟ (เซิร์ฟจับเวลาและให้รางวัลเอง) · หน้าสรุปผลตอนจบ
// =====================================================================
(() => {
 try {
  const RES = "Portkey_BroomRace";
  const URL = `fw://resources/${RES}/ui/hud.html`;
  const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p); } catch { return {}; } };
  const warn = (label, e) => { try { console.warn(`[${RES}] ${label}:`, e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } };
  const safe = (label, fn) => (...a) => { try { return fn(...a); } catch (e) { warn(label, e); return undefined; } };
  const on = (name, fn) => { try { Events.on(name, safe(name, fn)); } catch (e) { warn(`listen ${name}`, e); } };
  const toServer = (ev, d) => { try { Events.emitServer(ev, d || {}); } catch (e) { warn(`emit ${ev}`, e); } };
  // แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
  const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
  const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
  const notify = (t, ok) => { if (note({ text: String(t), ok })) return; try { Game.notify(t); } catch { /* ไม่เป็นไร */ } };
  const hasRaces = () => typeof Races !== "undefined" && Races && typeof Races.start === "function";
  const keyLabel = () => { try { return Key.getLabel("f") || "F"; } catch { return "F"; } };

  // ---------------- HUD (ป้าย · คิว · ผลการแข่ง) ----------------
  let hud = null, hudReady = false, queue = [];
  function hudEmit(ev, d) { if (hud !== null && hudReady) { try { Web.emit(hud, ev, d); } catch (e) { warn("hud emit", e); } } else queue.push([ev, d]); }
  function hudCreate() {
    if (hud !== null) return;
    try { hud = Web.createView(URL, { focus: false, zIndex: 40 }); } catch (e) { warn("hud", e); hud = null; return; }
    const id = hud;
    Web.on(id, "br:ready", safe("ready", () => { if (hud !== id) return; hudReady = true; const q = queue; queue = []; for (const [ev, d] of q) Web.emit(id, ev, d); }));
  }

  // v1.3.0 นับถอยหลัง / ผลแข่ง ขึ้นในแจ้งเตือนกลาง (ไม่มี = แผงเดิม)
  const race = (ev, d) => { if (!note({ ev, d })) hudEmit(ev, d); };

  // กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
  let hudHid = false;
  Events.on("portkey:hudHide", (raw) => {
    const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
    for (const v of [hud]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
  });
  // ---------------- ป้ายเริ่ม ----------------
  let signs = [], near = null, shown = "", otherUi = false, otherUiAt = 0;
  const busy = () => { if (otherUi && Date.now() - otherUiAt > 60000) otherUi = false; return otherUi; };
  function myPos() { try { const p = LocalPlayer.getPosition(); return p && Number.isFinite(p.x) ? p : null; } catch { return null; } }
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
  function nearSign() {
    const p = myPos(); if (!p) return null;
    let best = null, bd = Infinity;
    for (const s of signs) { const d = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z); if (d < bd) { bd = d; best = s; } }
    return best && bd <= (best.r || 550) ? { ...best, dist: bd } : null;
  }
  function signTick() {
    near = racing ? null : nearSign();
    const hub = fpShow(near && !busy() ? { id: "Portkey_BroomRace.sign", x: near.x, y: near.y, z: near.z, d: near.dist, name: near.name, text: "ลงแข่ง {ชื่อ}", zCm: 100 } : null);
    const want = near && !busy() && !hub ? near.id : "";
    if (want === shown) return;
    shown = want;
    hudEmit("br:prompt", near && want ? { on: true, key: keyLabel(), name: near.name, rings: near.rings } : { on: false });
  }
  const fKey = (...a) => { try { if (!fpHub()) onF(...a); } catch (e) { warn("f", e); } };
  function onF() {
    if (!near || racing || busy()) return;
    toServer("pkrace:join", { id: near.id });
  }

  // ---------------- การแข่ง ----------------
  let racing = null;   // { raceId, startedSent }
  function fail(reason, detail) { racing = null; toServer("pkrace:fail", { reason, detail: String(detail || "").slice(0, 200) }); race("br:lobby", { off: true }); }
  function loaded(raceId) { try { return (Races.list() || []).some((r) => r && (r.raceId === raceId || r.id === raceId)); } catch { return false; } }
  // v1.1.0 เส้นทางเดิมของด่านเกม: อ่านก่อน setTrack ครั้งแรก แล้วจำไว้ (setTrack เขียนทับในเครื่องนี้)
  const origTrack = {};
  function toPts(v) {
    const a = Array.isArray(v) ? v : v && Array.isArray(v.points) ? v.points : [];
    return a.map((q) => (Array.isArray(q) ? { x: +q[0], y: +q[1], z: +q[2] } : q ? { x: +q.x, y: +q.y, z: +q.z } : null)).filter((q) => q && Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.z));
  }
  function gameTrack(raceId) {
    if (origTrack[raceId]) return origTrack[raceId];
    let pts = []; try { if (typeof Races.getTrack === "function") pts = toPts(Races.getTrack(raceId)); } catch (e) { warn("getTrack", e); }
    if (pts.length >= 3) origTrack[raceId] = pts;
    return pts;
  }
  // v1.2.2 log ทุกขั้นตอน (เซิร์ฟพิมพ์ลง console)
  let t0 = 0;
  function activeId() { try { const a = Races.active(); if (!a) return null; return typeof a === "string" ? a : String(a.raceId || a.id || "?"); } catch { return null; } }
  function onBroom() { try { return Races.onBroom(); } catch { return null; } }
  function clock() { try { const t = Races.timer(); return t ? { time: t.time, total: t.total, gate: t.gate } : null; } catch { return null; } }
  function diag(step, extra) { toServer("pkrace:diag", { step, ms: t0 ? Date.now() - t0 : 0, active: hasRaces() ? activeId() : null, broom: hasRaces() ? onBroom() : null, ...(extra || {}) }); }
  // ด่านของเกมยังเปิดอยู่ (ค้างจากรอบก่อน หรือเกมยังไม่ปิดเอง) = สั่งปิด ลงไม้กวาดได้ · ซ่อนหน้าจอแข่งที่ค้าง
  function closeGameRace(why) {
    if (!hasRaces()) return false;
    const a = activeId(); let closed = false;
    if (a) { try { Races.abandon(a); closed = true; } catch (e) { warn("abandon stale", e); } diag("closeStale", { why, race: a }); }
    if (a || why !== "begin") {
      try { if (typeof Races.hideHud === "function") Races.hideHud(); } catch { /* ไม่เป็นไร */ }
      try { if (typeof Races.clearGhosts === "function") Races.clearGhosts(); } catch { /* ไม่เป็นไร */ }
    }
    return closed;
  }
  function begin(d) {
    race("br:lobby", { off: true });
    hudEmit("br:result", { off: true });
    t0 = Date.now();
    if (!hasRaces()) return fail("noapi");
    diag("begin", { race: d.raceId, loaded: loaded(d.raceId) });
    if (closeGameRace("begin")) { setTimeout(safe("begin2", () => go(d)), 800); return; }
    go(d);
  }
  function go(d) {
    if (!loaded(d.raceId)) return fail("far", d.raceId);
    try { if (typeof Races.hasBroom === "function" && Races.hasBroom() === false) return fail("nobroom"); } catch { /* ไม่ทราบ ลองต่อ */ }
    racing = { raceId: d.raceId, startedSent: false, points: d.points };
    gameTrack(d.raceId);   // จำเส้นทางเดิมไว้ก่อนเปลี่ยน
    try {
      Races.setTrack(d.raceId, d.points);
      try { Races.setLeash(d.raceId, false); } catch (e) { warn("leash", e); }
      try { Races.fitBounds(d.raceId, d.points); } catch (e) { warn("bounds", e); }
      const ok = Races.start(d.raceId);
      diag("start", { ok: !!ok });
      if (!ok) return fail("start");
      if (Array.isArray(d.boosts) && d.boosts.length) { try { Races.spawnBoosts(d.raceId, d.boosts); } catch (e) { warn("boosts", e); } }
    } catch (e) { warn("start race", e); return fail("start", e && e.message); }
    toServer("pkrace:begun", {});
    if (d.test) notify("▶ รอบทดลอง ไม่นับสถิติและรางวัล");
    watch(racing, 0);
  }
  // ยังไม่ได้ OnRaceStart = log ทุก 3 วิ (สูงสุด 30 วิ) ว่าเกมค้างอะไรอยู่
  function watch(r, n) {
    if (racing !== r || r.startedSent || n >= 10) return;
    if (n > 0) diag("waiting", { clock: clock() });
    setTimeout(safe("watch", () => watch(r, n + 1)), 3000);
  }
  // v1.0.1 ห่างจุดแรกเกิน 25 ม. = พาไปไว้ก่อนจุดแรก 15 ม. (รอนั่งไม้กวาดให้เสร็จก่อน ไม่เกิน ~4 วิ)
  const REGROUP_M = 25, BEHIND_CM = 1500;
  function startPose(points) {
    const a = points[0], b = points[1] || points[0];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    return { at: { x: a.x - (dx / len) * BEHIND_CM, y: a.y - (dy / len) * BEHIND_CM, z: a.z }, yaw: (Math.atan2(dy, dx) * 180) / Math.PI };
  }
  function regroup(r, tries = 0) {
    if (racing !== r || !Array.isArray(r.points) || !r.points.length) return;
    if (typeof Broom === "undefined" || typeof Broom.teleport !== "function") return warn("regroup", "Broom.teleport not available");
    let settled = false; try { settled = !!(Broom.state() || {}).mountSettled; } catch { /* ยังไม่รู้ */ }
    if (!settled && tries < 20) { setTimeout(() => regroup(r, tries + 1), 200); return; }
    const me = myPos(), p0 = r.points[0];
    if (!me || Math.hypot(me.x - p0.x, me.y - p0.y, me.z - p0.z) / 100 <= REGROUP_M) return;
    const s = startPose(r.points);
    let ok = false; try { ok = Broom.teleport(s.at, { yaw: s.yaw, resetCamera: true }) !== false; } catch (e) { warn("regroup teleport", e); }
    if (!ok) { try { ok = Broom.teleport({ ...p0 }, { yaw: s.yaw, resetCamera: true }) !== false; } catch (e) { warn("regroup teleport p0", e); } }
    if (!ok) { warn("regroup", "teleport blocked at start"); notify("ย้ายไปจุดเริ่มไม่ได้ (มีของขวาง) บินไปห่วงแรกเองได้เลย"); }
  }
  function cleanup() {
    if (!hasRaces()) return;
    try { Races.clearBoosts(); } catch { /* ไม่เป็นไร */ }
    try { Races.restoreBounds(); } catch { /* ไม่เป็นไร */ }
  }
  function abort() {
    const r = racing; racing = null;
    if (r && hasRaces()) { try { Races.abandon(r.raceId); } catch (e) { warn("abandon", e); } }
    cleanup();
    if (r) setTimeout(safe("after abort", () => { if (!racing) closeGameRace("abort"); }), 1500);
  }

  function start() {
    hudCreate();
    try { if (hasRaces() && typeof Races.watchEvents === "function") Races.watchEvents(); } catch (e) { warn("watchEvents", e); }
    try { Key.bind("f", "down", fKey); } catch { try { Key.bind("f", fKey); } catch (e) { warn("bind f", e); } }
    try { setInterval(safe("sign", signTick), 200); } catch (e) { warn("interval", e); }
    on("portkey:uiOpen", (open) => { otherUi = !!open && open !== "false"; otherUiAt = Date.now(); });
    on("portkey:fPress", (id) => { if (id === "Portkey_BroomRace.sign") onF(); });
    on("pkrace:signs", (raw) => { const l = parse(raw); signs = Array.isArray(l) ? l : []; shown = "-"; });
    on("pkrace:lobby", (raw) => race("br:lobby", parse(raw)));
    on("pkrace:begin", (raw) => begin(parse(raw)));
    on("pkrace:abort", (raw) => { const d = parse(raw); abort(); race("br:lobby", { off: true }); if (d.why === "deleted") notify("สนามนี้ถูกลบแล้ว"); });
    on("pkrace:ring", (raw) => { const d = parse(raw); if (note({ ev: "br:ring", d: { pts: d.pts, n: d.n, total: d.total } })) return; notify(d.pts > 0 ? `+${d.pts} พ้อยท์ · ห่วง ${d.n}${d.total ? ` / ${d.total}` : ""}` : `ห่วง ${d.n}${d.total ? ` / ${d.total}` : ""}`); });
    on("pkrace:result", (raw) => race("br:result", parse(raw)));
    // /raceleave: ออกจากด่าน · ปิดด่านของเกมที่ค้าง · ลงไม้กวาด
    on("pkrace:leave", () => {
      if (racing) abort(); else closeGameRace("leave");
      setTimeout(safe("leave dismount", () => { if (typeof Broom === "undefined") return; let off = false; try { off = Broom.dismount(true) !== false; } catch { /* ลองแบบลงทันที */ } if (!off) { try { Broom.dismount(); } catch (e) { warn("dismount", e); } } }), 1000);
      notify("ออกจากการแข่งแล้ว");
    });
    // v1.3.0 ข่าวการแข่งของคนอื่น = แถบกลางจอ
    on("pkrace:soon", (raw) => { const d = parse(raw); if (!note({ ev: "br:soon", d })) notify(`🏁 ${d.name} กำลังจะแข่ง "${d.track}" · ไปที่ป้ายแล้วกด F เพื่อร่วม (${d.sec} วิ)`); });
    on("pkrace:record", (raw) => { const d = parse(raw); if (!note({ ev: "br:record", d })) notify(`🏆 ${d.name} ทำลายสถิติ "${d.track}" ${d.time}`); });
    on("pkrace:notify", (raw) => { const d = parse(raw); if (d.msg) notify(d.msg, d.ok); });
    on("gameEvent", (fn) => {
      if (racing && (fn === "OnRaceFinish" || fn === "OnRaceAbandoned")) diag(fn, { clock: clock() });
      if (fn !== "OnRaceStart" || !racing || racing.startedSent) return;
      diag("raceStart");
      racing.startedSent = true; toServer("pkrace:started", {});
      regroup(racing);
    });
    on("raceGate", (raceId, gate, hit, timer) => {
      if (!racing || raceId !== racing.raceId) return;
      let total = 0; try { const g = Races.gates(); total = Array.isArray(g) ? g.length : 0; } catch { /* ไม่เป็นไร */ }
      toServer("pkrace:gate", { gate: Number(gate), hit: !!hit, total });
    });
    on("raceEnded", (raceId, finished, newBest, timer) => {
      if (!racing || raceId !== racing.raceId) return;
      diag("ended", { finished: !!finished, timer: timer ? { time: timer.time, total: timer.total, gate: timer.gate } : null });
      racing = null;
      cleanup();
      setTimeout(safe("after end", () => { if (!racing) closeGameRace("ended"); }), 1500);
      toServer("pkrace:ended", { finished: !!finished, penalty: timer && Number.isFinite(Number(timer.penalty)) ? Number(timer.penalty) : 0 });
    });
    on("pkrace:padQuery", () => {
      if (!hasRaces()) return toServer("pkrace:pads", { ok: false, list: [] });
      let list = [];
      try { list = (Races.list() || []).map((r) => { const id = r && (r.raceId || r.id); let at = r && (r.position || r); try { const i = Races.info(id); if (i && (i.position || Number.isFinite(i.x))) at = i.position || i; } catch { /* ไม่เป็นไร */ } return id ? { raceId: String(id), x: at && at.x, y: at && at.y, z: at && at.z } : null; }).filter(Boolean); } catch (e) { warn("list", e); }
      for (const r of list) r.track = gameTrack(r.raceId).slice(0, 200);
      toServer("pkrace:pads", { ok: true, list });
    });
    on("pkrace:check", () => {
      let pads = [], broom = null;
      if (hasRaces()) { try { pads = (Races.list() || []).map((r) => String(r && (r.raceId || r.id))); } catch { /* ไม่เป็นไร */ } try { broom = Races.hasBroom(); } catch { /* ไม่เป็นไร */ } }
      toServer("pkrace:checked", { races: hasRaces(), pads, broom, signs: signs.length, near: !!nearSign() });
    });
    on("resourceStop", (name) => {
      if (name !== RES) return;
      try { Key.unbind("f", "down", fKey); } catch { try { Key.unbind("f", fKey); } catch { /* ไม่เป็นไร */ } }
      cleanup();
      if (hud !== null) { try { Web.destroyView(hud); } catch { /* ไม่เป็นไร */ } hud = null; }
    });
    toServer("pkrace:hello", {});
  }
  setTimeout(safe("start", start), 3000);
 } catch (e) { try { console.error("[Portkey_BroomRace] client disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
