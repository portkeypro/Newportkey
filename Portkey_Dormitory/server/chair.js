// =====================================================================
// Portkey_Dormitory v0.6.0: 🪑 เก้าอี้หมวกของคัดสรรบ้านเอง (วาง ย้าย เปลี่ยนแบบ) ไม่ใช้เก้าอี้ของ resource อื่น
// จุดเก้าอี้ที่บันทึก = { x, y, z (กลางตัวคนนั่ง), yaw, areaId, obj: { id, x, y, z (พื้น), yaw }, seat: { f, r, u, yaw } }
// seat = คนนั่งอยู่ตรงไหนเทียบกับเก้าอี้ (ซม. / องศา) ย้ายเก้าอี้แล้วคนนั่งตามไปด้วย
// =====================================================================
const KEY = "Portkey_Dormitory-hatchair";
const FLOOR_CM = 95;        // กลางตัวผู้เล่นสูงจากพื้นกี่ ซม.
const A = "/Game/Gameplay/Stations/Chair/", D = "/Game/Gameplay/Stations/Desk/StudyDesk/Props/", S = "/Game/Animation/Human/Stations/Sitting/";
const full = (dir, n) => `${dir}${n}.${n}`;
const BENCH = full(S, "HU_STN_SIT_Bench_Idle_ANM"), DESK = full(S, "STU_STN_SIT_Desk_Idle_Standard_ANM"), COUCH = full(S, "STUM_STN_SIT_Couch_Study_Relaxed_v01_anm");
// [id, ชื่อในเมนู, โมเดล, ท่านั่ง] · ท่านั่งชุดเดียวกับที่จุดนั่งของ Portkey_Props ใช้กับเก้าอี้แบบนั้น
const CHAIRS = [
  ["stool", "สตูลไม้", full(`${A}Breakable/Props/`, "SM_BCProps_Stool_001_D_BREAKABLE"), BENCH],
  ["tall", "เก้าอี้ร้านไม้กวาดสามอัน", full(`${A}StoolTall/Props/`, "SM_HM_3Broom_Chair_A_2"), BENCH],
  ["lib_a", "เก้าอี้โรงเรียน A", full(`${A}Props/`, "SM_HW_L_Chair_A"), BENCH],
  ["lib_b", "เก้าอี้โรงเรียน B", full(`${A}Props/`, "SM_HW_L_Chair_B"), BENCH],
  ["lib_b_green", "เก้าอี้โรงเรียน B สีเขียว", full(`${A}Props/`, "SM_HW_L_Chair_B_Green"), BENCH],
  ["lib_c", "เก้าอี้โรงเรียน C", full(`${A}Props/`, "SM_HW_L_Chair_C"), BENCH],
  ["huff", "เก้าอี้ฮัฟเฟิลพัฟ", full(`${A}Props/`, "SM_HW_HB_Chair_A"), BENCH],
  ["raven", "เก้าอี้เรเวนคลอ", full(`${A}Props/`, "SM_HW_RT_ChairA"), BENCH],
  ["gryff", "เก้าอี้กริฟฟินดอร์", full("/Game/Environment/Hogwarts/SUB_GryffindorTower/Meshes/Props/", "SM_Chair_GRF_Common"), BENCH],
  ["desk", "เก้าอี้โต๊ะเรียน", full(D, "SM_HW_TableChair_C"), DESK],
  ["leather", "เก้าอี้หนัง", full(D, "SM_HW_Chair_Leather_A"), DESK],
  ["arm", "อาร์มแชร์หนัง", full(`${A}Props/`, "SM_ArmChair_Leather"), COUCH],
  ["stone", "ม้านั่งหินเดี่ยว", full(`${A}Props/`, "SM_HW_StoneBench_A_1P"), BENCH],
].map(([id, name, model, clip]) => ({ id, name, model, clip }));
const byId = (id) => CHAIRS.find((c) => c.id === id) || null;
const fin = (v) => typeof v === "number" && Number.isFinite(v);
const r1 = (v) => Math.round(v * 10) / 10;
const wrap = (d) => { d = ((d % 360) + 360) % 360; return d > 180 ? d - 360 : d; };

/** ตรวจค่าที่เครื่องแอดมินส่งมา · ใช้ไม่ได้ = null */
function cleanObj(o) { return o && byId(o.id) && [o.x, o.y, o.z, o.yaw].every(fin) ? { id: o.id, x: r1(o.x), y: r1(o.y), z: r1(o.z), yaw: r1(wrap(o.yaw)) } : null; }
function cleanSeat(s) { const n = (v) => (fin(v) ? r1(Math.min(100, Math.max(-100, v))) : 0); s = s || {}; return { f: n(s.f), r: n(s.r), u: n(s.u), yaw: fin(s.yaw) ? r1(wrap(s.yaw)) : 0 }; }
/** เก้าอี้ + คนนั่งเทียบกับเก้าอี้ -> จุดที่คนนั่งจริง */
function sitPoint(o, s) {
  const a = (o.yaw * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a);
  return { x: r1(o.x + s.f * c - s.r * n), y: r1(o.y + s.f * n + s.r * c), z: r1(o.z + s.u + FLOOR_CM), yaw: r1(wrap(o.yaw + s.yaw)) };
}

/** d = { WorldObject, Vector3, warn } */
function createChair(d) {
  let obj = null, shown = "";
  function hide() { shown = ""; if (!obj) return; obj = null; try { d.WorldObject.destroy(KEY); } catch { /* ไม่มีอยู่แล้ว */ } }
  /** วางเก้าอี้ · เรียกซ้ำ = ย้าย / เปลี่ยนแบบ · solid = false ตอนแอดมินกำลังจัด (ตัวแอดมินซ้อนอยู่กับเก้าอี้) */
  function show(o, areaId, solid) {
    const c = o && byId(o.id); if (!c || !d.WorldObject) return false;
    const look = `${o.id}|${o.yaw}|${areaId}|${solid}`;
    if (obj && shown === look) { try { obj.position = d.Vector3 ? new d.Vector3(o.x, o.y, o.z) : { x: o.x, y: o.y, z: o.z }; return true; } catch { /* สร้างใหม่ด้านล่าง */ } }
    try { obj = d.WorldObject.create(KEY, c.model, { x: o.x, y: o.y, z: o.z, yaw: o.yaw, collision: !!solid, streamRange: 30000 }) || null; }
    catch (e) { obj = null; d.warn(`วางเก้าอี้หมวกไม่ได้: ${e && e.message}`); }
    shown = obj ? look : "";
    try { if (obj && areaId && areaId !== "Overland") obj.setVirtualWorld(0, areaId); } catch { /* ไม่เป็นไร */ }
    return !!obj;
  }
  /** ให้คนที่กำลังไปนั่งเดินผ่านเก้าอี้ได้ (คนอื่นยังชนตามปกติ) */
  function pass(p, on) { try { if (obj && typeof obj.setCollisionFor === "function") obj.setCollisionFor(p, !on); } catch { /* ออกไปแล้ว */ } }
  return { show, hide, pass };
}
module.exports = { CHAIRS, byId, cleanObj, cleanSeat, sitPoint, createChair, KEY, FLOOR_CM };
