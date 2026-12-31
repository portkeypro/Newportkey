// =====================================================================
// Portkey_Props (ฝั่งผู้เล่น) — 🧱 /hallblock หาสิ่งที่ขวางตรงหน้าหลังเก็บโต๊ะ (v1.18.0 เฉพาะแอดมิน)
// ยิงเส้นแยกทีละประเภท (เขตเอฟเฟกต์ที่คลุมตัวอยู่จะได้ไม่บังตัวที่ขวางจริง) + รายชื่อของในฉากที่กินพื้นที่ตรงหน้า 1.5 ม.
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Props";
  const WAYS = [{ channel: "visibility" }, { channel: "camera" }, ...["worldStatic", "worldDynamic", "physicsBody", "destructible", "largeDestructible", "station", "stationStatic", "playerOnly", "gameVolume"].map((t) => ({ objectTypes: [t] }))];
  const REACH = 150, STEP = 30, MAX = 24, PAD = 20;
  const name = (s) => String(s || "").split("/").pop().split(".")[0].slice(0, 80);
  Events.on("pkprops:hblock", () => {
    const hits = new Map();
    let err = "";
    try {
      const at = LocalPlayer.getPosition(), yaw = (Number((LocalPlayer.getRotation() || {}).yaw) || 0) * Math.PI / 180, dx = Math.cos(yaw), dy = Math.sin(yaw);
      const p = (d, h) => ({ x: at.x + dx * d, y: at.y + dy * d, z: at.z + h });
      const put = (id, o, x) => {
        const b = o && o.bounds, c = (b && b.center) || (o && o.position) || x.at, e = (b && b.extent) || { x: 0, y: 0, z: 0 };
        hits.set(id, { key: x.key, label: (o && name(o.mesh)) || name((o && o.class) || x.cls).replace(/_C$/, ""), type: x.type, near: !!x.near, inside: !!x.inside, ent: x.ent || "", hidden: !!(o && o.hidden), x: c.x, y: c.y, z: c.z, ex: e.x, ey: e.y, ez: e.z });
      };
      let all = [];
      try { all = LevelObjects.near({ center: p(REACH / 2, -20), radius: REACH, instances: true, limit: 500 }) || []; } catch (e) { err = String((e && e.message) || e); }
      for (const way of WAYS) for (const h of [-55, -10, 40]) for (let from = 0; from < REACH; from += STEP) {
        const hit = World.lineTrace(p(from, h), p(REACH, h), way);
        if (!hit) break;
        if (!hit.startPenetrating && hit.normal && hit.normal.z > 0.7) continue;   // พื้น / ขั้นบันได
        const key = hit.levelObject || "", ent = (hit.entity && hit.entity.type) || "", cls = (hit.actor && hit.actor.class) || (hit.component && hit.component.class) || "", id = key || `${ent}:${cls}`;
        const inside = !!hit.startPenetrating && from === 0, was = hits.get(id);
        if (was) { if (!inside) was.inside = false; continue; }
        if (id === ":") continue;
        const o = key ? LevelObjects.describe(key) : null;
        put(id, o, { key, cls, ent, inside, type: String(hit.objectType || ""), at: hit.location || at });
        // ชิ้นย่อยซ่อนแล้วแต่ยังชน = ตัวรวมของมันอาจเป็นตัวขวาง
        if (o && o.hidden && o.instance !== undefined && o.instance !== null) { const m = all.find((a) => a.level === o.level && a.actor === o.actor && (a.instance === undefined || a.instance === null)); if (m && !hits.has(m.key)) put(m.key, m, { key: m.key, type: "pack" }); }
      }
      // ของที่กินพื้นที่ตรงหน้า (เส้นมองไม่เห็นบางชนิด)
      const box = (o) => { const b = o.bounds; if (!b || !b.center || !b.extent) { const q = o.position; return !!q && Math.hypot(q.x - p(REACH / 2, 0).x, q.y - p(REACH / 2, 0).y) <= REACH / 2; }
        if (b.center.z + b.extent.z < at.z - 70) return false;   // พื้น / พรม
        for (let d = 0; d <= REACH; d += 15) for (const h of [-55, -10, 40]) { const q = p(d, h); if (["x", "y", "z"].every((k) => Math.abs(q[k] - b.center[k]) <= b.extent[k] + PAD)) return true; }
        return false; };
      for (const o of all) if (o.key && !hits.has(o.key) && box(o)) put(o.key, o, { key: o.key, type: "box", near: true });
    } catch (e) { err = String((e && e.message) || e); console.warn(`[${RES}] hallblock`, err); }
    const l = [...hits.values()], shown = l.filter((h) => !(h.near && h.hidden)).sort((a, b) => a.near - b.near);
    Events.emitServer("pkprops:hblock", { hits: shown.slice(0, MAX), hid: l.length - shown.length, err: err.slice(0, 200) });
  });
 } catch (e) { try { console.error("[Portkey_Props] block disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
