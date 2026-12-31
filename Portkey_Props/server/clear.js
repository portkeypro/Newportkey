// =====================================================================
// Portkey_Props (ฝั่งเซิร์ฟ) — 🔥 ล้างนักเรียนที่นั่งค้างให้คนที่อยู่ในห้องโถง (v1.18.0)
// เกมไม่มีคำสั่งลบตัวประกอบที่นั่งอยู่แล้ว แต่ออกไปไกลๆ แล้วกลับมาจะหาย (ตอนความหนาแน่น 0%)
// หน้าจอบัง (client/prep.js) → ผงฟลูไปนอกเมืองที่ไม่ค่อยมีคน → 10 วิ → ผงฟลูกลับห้องโถง → ยืนที่เดิม → เปิดจอ
// ระหว่างทาง: คนอื่นมองไม่เห็นตัว และไม่โดนทำร้าย
// ที่ยืนเดิมเก็บลงไฟล์ (away) ออกเกม / restart กลางทาง เข้ามาใหม่ก็พากลับให้
// =====================================================================
const OUT_TO = "FT_OL_BothyA_HN_BI", OUT_2 = "FT_Hogsmeade_South", HALL_TO = "FT_HW_GreatHall";
const NOTE_MS = 2000, TRIP_MS = 25000, WAIT_MS = 10000, LAND_MS = 1500, CAP_MS = 240000;
const FAR = 30000, NEAR = 1500;          // ซม. ถือว่าออกไปถึงข้างนอก / อยู่ที่เดิมแล้ว
const PER_TICK = 3, AWAY_MS = 10 * 60000;   // เริ่มทีละไม่เกิน 3 คนต่อวินาที · ค้างนานกว่านี้ไม่พากลับแล้ว
const LOST = "พากลับห้องโถงไม่สำเร็จ ใช้ผงฟลูกลับเองได้เลย";

module.exports = function createClear(o) {
  const { RES, clock, posOf, online, onlineById, keyOf, toast, send, away, save, ready, skip, standUp, inHall } = o;
  const queue = new Set(), trips = new Map();   // player.id · player.id -> { step, at, t0, tries, key, back }
  let cleared = 0;
  const tryDo = (what, fn) => { try { return fn(); } catch (e) { console.warn(`[${RES}] clear ${what}: ${e.message}`); return 0; } };
  const go = (t, step, now, tries = 0) => { t.step = step; t.at = now; t.tries = tries; };
  const floo = (p, to) => tryDo(to, () => p.fastTravel(to));
  const put = (p, b) => tryDo("spot", () => p.teleport(b.x, b.y, b.z, { yaw: b.yaw, snapToGround: true }));
  /** ห่างจากที่เดิมกี่ ซม. · กำลังโหลด / อยู่ในคัทซีน = null · คนละแผนที่ = Infinity */
  const gap = (p, b) => { const at = ready(p) ? posOf(p) : null; return !at ? null : at.areaId !== b.areaId ? Infinity : Math.hypot(at.x - b.x, at.y - b.y); };
  const left = (p, sec) => tryDo("screen", () => send(p, "pkprops:prep", { left: sec }));
  /** เริ่มบังจอ + กันโดนทำร้าย (จำค่าเดิมไว้คืน) */
  function cover(p, t, sec) {
    trips.set(p.id, t); t.unseen = new Set(); left(p, sec);
    tryDo("safe", () => { if (typeof p.setInvulnerable === "function" && !(typeof p.isInvulnerable === "function" && p.isInvulnerable())) { p.setInvulnerable(true); t.safe = true; } });
    unsee(p, t);
  }
  /** ซ่อนตัวจากคนอื่นทีละคน (ไม่ใช้ setVisible เพราะจะทับล่องหนของแอดมิน) · คนที่เพิ่งเข้าเกมก็ไม่เห็น */
  function unsee(p, t) {
    if (typeof p.setVisibleFor !== "function") return;
    const now = online(), ids = new Set(now.map((v) => v.id));
    for (const id of [...t.unseen]) if (!ids.has(id)) t.unseen.delete(id);
    for (const v of now) if (v.id !== p.id && !t.unseen.has(v.id)) { t.unseen.add(v.id); tryDo("hide", () => p.setVisibleFor(v, false)); }
  }
  function uncover(p, t) {
    tryDo("screen", () => send(p, "pkprops:prep", { off: true }));
    if (t.safe) tryDo("safe", () => p.setInvulnerable(false));
    for (const id of t.unseen || []) { const v = onlineById(id); if (v) tryDo("show", () => p.setVisibleFor(v, null)); }
  }
  function end(p, t, msg) { uncover(p, t); trips.delete(p.id); delete away[t.key]; save(); if (msg) toast(p, msg, false); }
  function begin(p, now) {
    const at = posOf(p), key = keyOf(p); if (!at) return;
    const back = { x: at.x, y: at.y, z: at.z, yaw: at.yaw, areaId: at.areaId, at: now };
    away[key] = back; save(); standUp(p);
    toast(p, "โรงเรียนกำลังเตรียมห้องโถงใหญ่ เสร็จแล้วกลับมายืนที่เดิม");
    cover(p, { step: "note", at: now, t0: now, tries: 0, key, back }, 30);
  }
  function step(p, t, now) {
    const past = now - t.at, d = gap(p, t.back);
    if (now - t.t0 > CAP_MS) return end(p, t, inHall(p) ? "" : LOST);
    if (t.step === "note") { if (past >= NOTE_MS) { go(t, "out", now); floo(p, OUT_TO); } return; }
    if (t.step === "out") {
      if (d !== null && d > FAR) { go(t, "wait", now); left(p, WAIT_MS / 1000 + 10); return; }
      if (past < TRIP_MS) return;
      if (!t.tries) { go(t, "out", now, 1); floo(p, OUT_2); return; }
      if (d !== null && d <= NEAR) return end(p, t);     // เกมไม่ให้ไป ยังอยู่ที่เดิม
      go(t, "spot", now); put(p, t.back); return;
    }
    if (t.step === "wait") { if (past >= WAIT_MS) { go(t, "back", now); left(p, 10); floo(p, HALL_TO); } return; }
    if (t.step === "back") {      // ผงฟลูพาถึงแถวห้องโถง แล้วค่อยวางที่เดิม
      if (d !== null && d <= FAR) { left(p, 3); return go(t, "land", now); }
      if (past < TRIP_MS) return;
      if (!t.tries) { go(t, "back", now, 1); floo(p, HALL_TO); } else { go(t, "spot", now); put(p, t.back); }
      return;
    }
    if (t.step === "land") { if (past >= LAND_MS) { go(t, "spot", now); put(p, t.back); } return; }
    if (d !== null && d <= NEAR && past >= 1000) { cleared++; return end(p, t); }
    if (past < TRIP_MS) return;
    if (t.tries < 2) { go(t, "spot", now, t.tries + 1); put(p, t.back); } else end(p, t, inHall(p) ? "" : LOST);
  }
  function tick(now = clock()) {
    // ออกเกม / restart กลางทาง: เข้ามาพร้อมเล่นแล้วพากลับ
    if (Object.keys(away).length) {
      for (const [k, b] of Object.entries(away)) if (!b || now - b.at > AWAY_MS) { if (![...trips.values()].some((t) => t.key === k)) { delete away[k]; save(); } }
      for (const p of online()) {
        const key = keyOf(p), b = away[key]; if (!b || trips.has(p.id) || !ready(p)) continue;
        const d = gap(p, b), t = { step: d > FAR ? "back" : "spot", at: now, t0: now, tries: 0, key, back: b };
        if (d <= NEAR) { delete away[key]; save(); continue; }
        cover(p, t, 12); toast(p, "กำลังพากลับห้องโถงใหญ่"); if (t.step === "back") floo(p, HALL_TO); else put(p, b);
      }
    }
    for (const [id, t] of [...trips]) { const p = onlineById(id); if (p) { unsee(p, t); step(p, t, now); } else trips.delete(id); }
    let n = 0;
    for (const id of [...queue]) {
      if (n >= PER_TICK) break;
      const p = onlineById(id);
      if (!p) { queue.delete(id); continue; }
      if (!ready(p) || skip(p)) continue;      // กำลังโหลด / จัดวางของอยู่ รอก่อน
      queue.delete(id);
      if (inHall(p)) { begin(p, now); n++; }   // เดินออกไปเองแล้ว ไม่ต้องพาไป
    }
  }
  return {
    tick, want: (p) => { if (!trips.has(p.id)) queue.add(p.id); }, has: (id) => trips.has(id), cancel: () => queue.clear(),
    count: () => ({ cleared, going: trips.size, waiting: queue.size }), resetCount: () => { cleared = 0; },
    leave: (id) => { queue.delete(id); trips.delete(id); },
    stop() { for (const [id, t] of trips) { const p = onlineById(id); if (p) uncover(p, t); } trips.clear(); queue.clear(); save(); },
  };
};
