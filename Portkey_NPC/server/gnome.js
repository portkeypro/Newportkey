// =====================================================================
// Portkey_NPC v1.10.0: ร่างโนม (ทดลอง) · เกมไม่มีร่างโนมให้ใส่ จึงซ่อนตัวผู้เล่นแล้วให้โนมตัวหนึ่งเดินตามตำแหน่งเขา
// - โมเดลและท่าอยู่ใน portkey_models (ใช้ชุดเดียวกับ Portkey_Gnome)
// - เปลี่ยนท่า (ยืน เดิน วิ่ง) ต้องสร้างโนมตัวใหม่ ตัวเก่าอยู่ต่ออีกนิดไม่ให้เห็นช่วงว่าง
// =====================================================================
const DIR = "/Game/Portkey/Gnome", asset = (n) => `${DIR}/${n}.${n}`;
const MESH = asset("SK_Gnome"), ANIM = { stand: asset("A_Gnome_Idle"), walk: asset("A_Gnome_Walk"), run: asset("A_Gnome_Run") };
const MAT = "/Game/RiggedObjects/Props/SortingHat/Materials/MI_SortingHat.MI_SortingHat";
const SKIN = { "Diffuse Map": asset("T_Gnome_D"), "Normal Map": asset("T_Gnome_N"), "MROA Map": "/Game/Portkey/Shared/T_Flat_MROA.T_Flat_MROA" };
const SIZE = 0.5, FEET = 95, STEP_MS = 100, KEEP_MS = 120, WALK = 20, RUN = 260;   // ความเร็วเป็น ซม. ต่อวินาที

/** env: { RES, WorldObject, vec, turn, setTimeout, now } */
module.exports = function createGnome({ RES, WorldObject, vec, turn, setTimeout, now }) {
  const on = new Map();   // player.id -> { p, key, o, area, pose, want, at, t, was }
  let seq = 0;
  const drop = (key) => { try { WorldObject.destroy(key); } catch { /* ไม่มีแล้ว */ } };
  function where(p) {
    try {
      const l = p.location(), s = l && l.position ? l.position : l, x = Number(s.x), y = Number(s.y), z = Number(s.z);
      if (![x, y, z].every(Number.isFinite)) return null;
      return { x, y, z: z - FEET, yaw: Number(l.yaw) || 0, area: String(l.areaId || "Overland") };
    } catch { return null; }
  }
  /** สร้างโนมท่านี้แทนตัวเดิม */
  function put(g, at, pose) {
    const key = `${RES}-gnome-${++seq}`;   // หัวโมเดลหันไปทางแกน Y จึงลบ 90
    const o = WorldObject.create(key, MESH, { x: at.x, y: at.y, z: at.z, yaw: at.yaw - 90, scale: SIZE, collision: false, streamRange: 15000, material: MAT, animation: ANIM[pose] });
    if (!o) throw new Error("สร้างโนมไม่ได้");
    const old = g.key; Object.assign(g, { key, o, pose, want: pose, area: at.area });
    for (const [k, v] of Object.entries(SKIN)) { try { o.setMaterialParam(-1, k, v); } catch { /* สีเดิมของหมวก */ } }
    if (at.area !== "Overland" && typeof o.setVirtualWorld === "function") o.setVirtualWorld(0, at.area);
    if (old) setTimeout(() => drop(old), KEEP_MS);
  }
  const poseOf = (v) => (v < WALK ? "stand" : v < RUN ? "walk" : "run");
  return {
    ok: () => !!WorldObject && typeof WorldObject.create === "function",
    has: (p) => on.has(p.id),
    STEP_MS,
    /** คืน "" = สำเร็จ หรือข้อความบอกว่าทำไมไม่ได้ */
    start(p) {
      if (on.has(p.id)) return "";
      if (typeof p.setVisible !== "function") return "เซิร์ฟนี้ซ่อนตัวผู้เล่นไม่ได้";
      const at = where(p); if (!at) return "อ่านตำแหน่งผู้เล่นไม่ได้";
      const g = { p, at, t: now(), was: true };
      try { put(g, at, "stand"); } catch (e) { return e.message; }
      try { g.was = typeof p.isVisible === "function" ? p.isVisible() !== false : true; p.setVisible(false); } catch (e) { drop(g.key); return e.message; }
      on.set(p.id, g); return "";
    },
    /** left = ออกเกมไปแล้ว ไม่ต้องให้ตัวกลับมาเห็น */
    stop(p, left) {
      const g = on.get(p.id); if (!g) return; on.delete(p.id); drop(g.key);
      if (!left) { try { p.setVisible(g.was); } catch (e) { console.warn(`[${RES}] show ${p.id}: ${e.message}`); } }
    },
    step() {
      for (const g of on.values()) {
        const at = where(g.p); if (!at) continue;
        const t = now(), s = (t - g.t) / 1000; if (!(s > 0)) continue;
        try {
          if (g.p.isVisible && g.p.isVisible()) { g.was = true; g.p.setVisible(false); }   // ระบบอื่นเปิดให้เห็นตัว (เลิกล่องหน)
          const pose = poseOf(Math.hypot(at.x - g.at.x, at.y - g.at.y) / s), moved = Math.hypot(at.x - g.at.x, at.y - g.at.y, at.z - g.at.z) > 0.5 || at.yaw !== g.at.yaw;
          const steady = pose === g.want; g.want = pose; g.at = at; g.t = t;
          if (at.area !== g.area || (steady && pose !== g.pose)) put(g, at, pose);   // ท่าใหม่ต้องนิ่ง 2 รอบก่อน จะได้ไม่กะพริบ
          else if (moved) { g.o.position = vec(at.x, at.y, at.z); g.o.rotation = turn(at.yaw - 90); }
        } catch (e) { if (!g.warned) { g.warned = true; console.warn(`[${RES}] gnome follow: ${e.message}`); } }
      }
    },
  };
};
