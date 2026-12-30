// =====================================================================
// Portkey_Props (ฝั่งผู้เล่น) — 🧱 /hallblock หาสิ่งที่ขวางตรงหน้าหลังเก็บโต๊ะ (v1.17.0 เฉพาะแอดมิน)
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Props";
  // /hallblock: ยิงเส้นไปข้างหน้า 3 ระดับความสูง หาของในฉากที่ขวางแต่มองไม่เห็น
  const TYPES = ["worldStatic", "worldDynamic", "physicsBody", "destructible", "station", "stationStatic", "playerOnly"];
  const REACH = 250, STEP = 40;
  Events.on("pkprops:hblock", () => {
    const hits = new Map();
    try {
      const at = LocalPlayer.getPosition(), yaw = (Number((LocalPlayer.getRotation() || {}).yaw) || 0) * Math.PI / 180, dx = Math.cos(yaw), dy = Math.sin(yaw);
      for (const h of [-55, -10, 40]) for (let from = 0; from < REACH; from += STEP) {
        const p = (d) => ({ x: at.x + dx * d, y: at.y + dy * d, z: at.z + h }), hit = World.lineTrace(p(from), p(REACH), { objectTypes: TYPES });
        if (!hit) break;
        if (!hit.startPenetrating && hit.normal && hit.normal.z > 0.7) continue;   // พื้น / ขั้นบันได
        const key = hit.levelObject || "", o = key ? LevelObjects.describe(key) : null, cls = (hit.actor && hit.actor.class) || "", id = key || cls;
        if (!id || hits.has(id)) continue;
        const b = o && o.bounds && o.bounds.extent, c = (o && o.bounds && o.bounds.center) || (o && o.position) || hit.location;
        hits.set(id, { key, label: String((o && o.mesh) || (o && o.class) || cls).split("/").pop().split(".")[0].slice(0, 80), type: String(hit.objectType || ""), hidden: !!(o && o.hidden), x: c.x, y: c.y, z: c.z, ex: b ? b.x : 0, ey: b ? b.y : 0, ez: b ? b.z : 0 });
      }
    } catch (e) { console.warn(`[${RES}] hallblock`, e && e.message); }
    Events.emitServer("pkprops:hblock", { hits: [...hits.values()].slice(0, 12) });
  });
 } catch (e) { try { console.error("[Portkey_Props] block disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
