// =====================================================================
// Portkey_Dormitory v0.7.0: 🪑 พาผู้เล่นไปนั่งเก้าอี้หมวก (ทำเองทั้งหมด ไม่เรียก resource อื่น)
// ปล่อยตัว > เดินไปหน้าเก้าอี้ > นั่ง > หมวกลงหัว > (คัดสรร: พูด + ประกาศ) > ลุก
// เดินไม่ถึง (ติดของ / โดนขัดหลายครั้ง) = วาร์ปไปหน้าเก้าอี้ แล้วนั่งต่อ ไม่ค้าง
// =====================================================================
const OWNER = "Portkey_Dormitory:rite";
const HAT_PATH = "/Game/RiggedObjects/Props/SortingHat/SK_SortingHat.SK_SortingHat";
const HAT_KEY = "pkdorm_hat";
const HAT_FX = "/Game/VFX/Particles/Magic/Apparition/P_Apparition_In.P_Apparition_In";
const TRIES = 4;            // สั่งเดินซ้ำได้กี่ครั้งก่อนวาร์ปไปให้
const NEAR_CM = 80;         // ใกล้หน้าเก้าอี้เท่านี้ = ถึงแล้ว
const FRONT_CM = 70;        // จุดเดินไปถึง อยู่หน้าเก้าอี้กี่ ซม.
const FLOOR_CM = 95;        // กลางตัวผู้เล่นสูงจากพื้นกี่ ซม.

const PASS_MS = 1500;       // ลุกแล้วกี่มิลลิวินาทีค่อยให้เก้าอี้กันตัวอีกครั้ง

/** d = { setTimeout, clearTimeout, Fx, posOf, nameOf, send, warn, pass } */
function createRite(d) {
  let run = null;           // { p, chair, hat, step, tries, onHat, onEnd, timer }
  let last = null;          // ผลเดินครั้งล่าสุด (ไว้บอกใน /checkdormi)
  const wait = (r, ms, fn) => { d.clearTimeout(r.timer); r.timer = d.setTimeout(() => { if (run === r) fn(); }, ms); };
  const front = (c) => { const a = (c.yaw * Math.PI) / 180; return { x: c.x + Math.cos(a) * FRONT_CM, y: c.y + Math.sin(a) * FRONT_CM, z: c.z }; };
  const far = (at, f) => !at || Math.hypot(at.x - f.x, at.y - f.y) > 150 || Math.abs(at.z - f.z) > 200;

  function hatOn(p, h) {
    try { p.equipProp(HAT_PATH, { key: HAT_KEY, socket: "head", offset: { x: h.x, y: h.y, z: h.z, pitch: h.pitch, yaw: h.yaw, roll: h.roll, scale: h.scale } }); }
    catch (e) { d.warn(`ใส่หมวกไม่ได้: ${e && e.message}`); }
    try {
      const at = d.posOf(p); if (!d.Fx || !at) return;
      const key = `${OWNER}-poof-${Date.now()}`;
      const fx = d.Fx.create(key, HAT_FX, { x: at.x, y: at.y, z: at.z + 80, scale: 1, ttl: 3000, streamRange: 15000 });
      try { if (fx && typeof fx.attachTo === "function") fx.attachTo(p, { z: 80 }); } catch { /* ไม่เป็นไร */ }
      d.setTimeout(() => { try { d.Fx.destroy(key); } catch { /* หมดเวลาเองแล้ว */ } }, 3500);
    } catch { /* ไม่มีเอฟเฟกต์ก็ได้ */ }
  }
  function hatOff(p) { try { p.clearProp(HAT_KEY); } catch { /* ออกไปแล้ว */ } }

  function walk(r) {
    if (r.step !== "walk") return;
    const f = front(r.chair), at = d.posOf(r.p);
    if (at && r.chair.areaId && at.areaId && at.areaId !== r.chair.areaId) return arrive(r, "travel");
    const dist = at ? Math.hypot(at.x - f.x, at.y - f.y) : 1000;
    if (at && dist <= NEAR_CM && !far(at, f)) return arrive(r, "arrived");
    r.tries += 1;
    const ttl = Math.round(Math.min(60000, (dist / 140) * 1000 + 6000));
    let ok = false;
    try { ok = r.p.moveTo(f.x, f.y, f.z, { owner: OWNER, gait: "walk", acceptRadius: 60, lockInput: true, ttlMs: ttl }) !== false; } catch (e) { d.warn(`moveTo: ${e && e.message}`); }
    if (run !== r || r.step !== "walk") return;
    if (!ok) return retry(r, "nobody");
    wait(r, ttl + 1500, () => arrive(r, "timeout"));
  }
  function retry(r, why) {
    r.why = why;
    if (why === "blocked") r.blocked += 1;
    if (r.tries >= TRIES || r.blocked >= 2) return arrive(r, why);
    wait(r, 1000, () => walk(r));
  }
  function arrive(r, why) {
    if (r.step !== "walk") return;
    r.step = "seat";   // เปลี่ยนก่อนสั่งหยุด: เหตุการณ์หยุดเดินที่ตามมาจะได้ไม่ทำซ้ำ
    d.clearTimeout(r.timer);
    try { r.p.stopMoving(OWNER); } catch { /* ไม่ได้เดินอยู่ */ }
    const f = front(r.chair), at = d.posOf(r.p), warped = far(at, f) || !!(at.areaId && r.chair.areaId && at.areaId !== r.chair.areaId);
    last = { name: d.nameOf(r.p), tries: r.tries, warped, why: r.why || why };
    if (!warped) return sit(r);
    if (!d.teleport(r.p, { ...f, areaId: r.chair.areaId })) d.warn(`วาร์ป ${d.nameOf(r.p)} ไปเก้าอี้หมวกไม่ได้`);
    wait(r, 1200, () => sit(r));   // รอวาร์ปถึงก่อน ไม่งั้นวาร์ปดึงออกจากเก้าอี้
  }
  function sit(r) {
    const c = r.chair;
    d.send(r.p, "dorm:seat", { x: c.x, y: c.y, z: c.z - FLOOR_CM, yaw: c.yaw, clip: c.clip, still: r.still });
    wait(r, 4000, () => seated(r));   // เครื่องผู้เล่นไม่ตอบ: ทำพิธีต่อ ไม่ให้คิวค้าง
  }
  function seated(r) {
    if (r.step !== "seat") return;
    r.step = "sit";
    wait(r, 450, () => { hatOn(r.p, r.hat()); r.onHat(); });
  }
  /** เลิกพิธี: หยุดเดิน ถอดหมวก ลุก · เรียกซ้ำได้ */
  function stop() {
    const r = run; if (!r) return;
    run = null;
    d.clearTimeout(r.timer);
    if (r.step === "walk") { try { r.p.stopMoving(OWNER); } catch { /* ไม่ได้เดินอยู่ */ } }
    hatOff(r.p);
    d.send(r.p, "dorm:stand", {});
    d.setTimeout(() => { if (!run || String(run.p.id) !== String(r.p.id)) d.pass(r.p, false); }, PASS_MS);
  }
  return {
    OWNER, HAT_PATH, HAT_KEY, front, stop,
    /** chair = { x, y, z (กลางตัว), yaw, areaId, clip } · hat() = ค่าปรับหมวกตอนนั้น · still = นั่งนิ่งไม่ขยับ (ตอนลอง) */
    start(p, chair, hat, onHat, still = false) {
      stop();
      const r = run = { p, chair, hat, onHat, still, step: "walk", tries: 0, blocked: 0, timer: null, why: "" };
      d.pass(p, true);                       // เดินผ่านเก้าอี้ตัวนี้ได้ ไม่ติดแม้มาจากด้านหลัง
      d.send(p, "dorm:free", {});            // เลิกท่า / ปล่อยตัวที่ตรึงอยู่ ไม่งั้นเดินไม่ออก
      wait(r, 400, () => walk(r));
    },
    player: () => (run ? run.p : null),
    swap(p) { if (run) { run.p = p; d.pass(p, true); } },         // คนเดิมเข้าเกมใหม่ = ใช้ตัวใหม่
    seated(p) { if (run && p && String(p.id) === String(run.p.id)) seated(run); },
    moveEnded(p, owner, reason) {
      const r = run;
      if (!r || owner !== OWNER || r.step !== "walk" || !p || String(p.id) !== String(r.p.id)) return;
      if (reason === "died" || reason === "disconnect") { retry(r, "interrupted"); return; }
      if (reason === "arrived" || reason === "expired") { arrive(r, reason); return; }
      retry(r, String(reason));
    },
    last: () => last,
  };
}
module.exports = { createRite };
