// =====================================================================
// Portkey_Dormitory v0.8.0: 🎩 หมวกคัดสรรวางเป็นของในฉากเหมือนเก้าอี้ (ไม่ติดกับกระดูกหัว เพราะเกมไม่บอกว่ากระดูกหันทางไหน)
// ค่าที่บันทึก = { f, r, u, q: [w, x, y, z], scale }: ห่างจากหัวคนนั่งกี่ ซม. (หน้า ขวา ขึ้น) และหันอย่างไร เทียบกับทิศที่คนนั่งหัน
// ส่งทิศให้เกมเป็น quaternion ไม่ใช้มุมก้ม/หัน/ตะแคง จะได้ไม่มีเรื่องเครื่องหมายสลับ
// =====================================================================
const KEY = "Portkey_Dormitory-hat";
const MODEL = "/Game/RiggedObjects/Props/SortingHat/SK_SortingHat.SK_SortingHat";
const HEAD_CM = 33;         // หัวสูงจากกลางตัวตอนนั่ง ใช้เมื่อเครื่องผู้เล่นไม่บอกตำแหน่งหัว
const DEFAULT = { f: 0, r: 0, u: 12, q: [1, 0, 0, 0], scale: 1 };
const fin = (v) => typeof v === "number" && Number.isFinite(v);
const at = (v, n) => Math.round(v * n) / n;

/** ค่าที่บันทึกหรือที่เครื่องแอดมินส่งมา · ใช้ไม่ได้ = null */
function cleanPose(v) {
  if (!v || ![v.f, v.r, v.u].every(fin) || !Array.isArray(v.q) || v.q.length !== 4 || !v.q.every(fin)) return null;
  const len = Math.hypot(...v.q); if (len < 0.5 || len > 2) return null;
  const n = (x) => at(Math.min(100, Math.max(-100, x)), 10);
  return { f: n(v.f), r: n(v.r), u: n(v.u), q: v.q.map((x) => at(x / len, 1e5)), scale: fin(v.scale) ? at(Math.min(3, Math.max(0.3, v.scale)), 100) : 1 };
}
/** ตำแหน่งหัวที่เครื่องผู้เล่นบอก · อยู่ไม่ตรงเก้าอี้ = ใช้ความสูงปกติ */
function headOf(chair, h) {
  const ok = h && [h.x, h.y, h.z].every(fin) && Math.hypot(h.x - chair.x, h.y - chair.y) < 80 && h.z > chair.z - 30 && h.z < chair.z + 110;
  return ok ? { x: h.x, y: h.y, z: h.z } : { x: chair.x, y: chair.y, z: chair.z + HEAD_CM };
}
/** หัว + ทิศที่คนนั่งหัน + ค่าที่บันทึก -> ที่ของหมวกในโลก */
function place(head, yaw, p) {
  const a = (yaw * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), C = Math.cos(a / 2), S = Math.sin(a / 2), [w, x, y, z] = p.q;
  return { x: at(head.x + p.f * c - p.r * s, 10), y: at(head.y + p.f * s + p.r * c, 10), z: at(head.z + p.u, 10), q: [C * w - S * z, C * x - S * y, C * y + S * x, C * z + S * w], scale: p.scale };
}

/** d = { WorldObject, Vector3, Quaternion, warn } */
function createHat(d) {
  let obj = null, shown = "";
  function hide() { shown = ""; if (!obj) return; obj = null; try { d.WorldObject.destroy(KEY); } catch { /* ไม่มีอยู่แล้ว */ } }
  /** วางหมวก · เรียกซ้ำ = ย้าย */
  function show(w, areaId) {
    if (!d.WorldObject || !d.Quaternion) return false;
    const look = `${w.scale}|${areaId}`;
    try {
      if (!obj || shown !== look) {
        obj = d.WorldObject.create(KEY, MODEL, { x: w.x, y: w.y, z: w.z, scale: w.scale, collision: false, streamRange: 15000 }) || null;
        if (obj && areaId && areaId !== "Overland") { try { obj.setVirtualWorld(0, areaId); } catch { /* ไม่เป็นไร */ } }
      } else obj.position = d.Vector3 ? new d.Vector3(w.x, w.y, w.z) : { x: w.x, y: w.y, z: w.z };
      if (obj) obj.rotation = new d.Quaternion(...w.q);
    } catch (e) { d.warn(`วางหมวกคัดสรรไม่ได้: ${e && e.message}`); hide(); return false; }
    shown = obj ? look : "";
    return !!obj;
  }
  return { show, hide };
}
module.exports = { cleanPose, headOf, place, createHat, DEFAULT, KEY, MODEL };
