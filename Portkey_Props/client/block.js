// =====================================================================
// Portkey_Props (ฝั่งผู้เล่น) — 🧱 /hallblock หาสิ่งที่ขวางตรงหน้าหลังเก็บโต๊ะ (v1.19.0 เฉพาะแอดมิน)
// เซิร์ฟเป็นคนลองเดินและตัดสิน (server/probe.js) ที่นี่แค่อ่านว่ามีอะไรอยู่ตรงหน้า
// ยิงเส้นแยกทีละประเภท (เขตเอฟเฟกต์ที่คลุมตัวอยู่จะได้ไม่บังตัวที่ขวางจริง) + รายชื่อของในฉากที่กินพื้นที่ตรงหน้า 1.5 ม.
// =====================================================================
(() => {
 try {
  const RES = "Portkey_Props";
  const WAYS = [{ channel: "visibility" }, { channel: "camera" }, ...["worldStatic", "worldDynamic", "physicsBody", "destructible", "largeDestructible", "station", "stationStatic", "playerOnly", "gameVolume", "pawn"].map((t) => ({ objectTypes: [t] }))];
  const REACH = 150, STEP = 30, MAX = 40, PAD = 20;
  const HEIGHTS = [-85, -75, -65, -55, -45, -35, -25, -15, -5, 5, 20, 35, 50, 65];   // ซม. จากกลางตัว (พื้น = -95): หน้าโต๊ะบางๆ ก็ไม่ลอด
  const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
  const name = (s) => String(s || "").split("/").pop().split(".")[0].slice(0, 80);
  Events.on("pkprops:hblock", (raw) => {
    const q = parse(raw) || {};
    let face = null;
    const hits = new Map();
    let err = "";
    try {
      const at = LocalPlayer.getPosition(), deg = Number.isFinite(q.yaw) ? q.yaw : Number((LocalPlayer.getRotation() || {}).yaw) || 0, yaw = deg * Math.PI / 180, dx = Math.cos(yaw), dy = Math.sin(yaw);
      face = deg;
      const p = (d, h) => ({ x: at.x + dx * d, y: at.y + dy * d, z: at.z + h });
      const put = (id, o, x) => {
        const b = o && o.bounds, c = (b && b.center) || (o && o.position) || x.at, e = (b && b.extent) || { x: 0, y: 0, z: 0 };
        hits.set(id, { key: x.key, label: (o && name(o.mesh)) || name((o && o.class) || x.cls).replace(/_C$/, ""), type: x.type, near: !!x.near, inside: !!x.inside, ent: x.ent || "", h: x.type === "box" || x.type === "pack" ? 0 : Math.round(((x.at || at).z - at.z) + 95), kit: x.kit || [], hidden: !!(o && o.hidden), x: c.x, y: c.y, z: c.z, ex: e.x, ey: e.y, ez: e.z });
      };
      let all = [];
      try { all = LevelObjects.near({ center: p(REACH / 2, -20), radius: REACH, instances: true, limit: 500 }) || []; } catch (e) { err = String((e && e.message) || e); }
      const look = (hit, from) => {
        const key = hit.levelObject || "", ent = (hit.entity && hit.entity.type) || "", cls = (hit.actor && hit.actor.class) || (hit.component && hit.component.class) || "", id = key || `${ent}:${cls}`;
        const inside = !!hit.startPenetrating && from === 0, was = hits.get(id);
        if (was) { if (!inside) was.inside = false; return; }
        if (id === ":") return;
        const o = key ? LevelObjects.describe(key) : null;
        put(id, o, { key, cls, ent, inside, type: String(hit.objectType || ""), at: hit.location || at });
        // ชิ้นย่อยซ่อนแล้วแต่ยังชน = ตัวรวมของมันอาจเป็นตัวขวาง
        if (o && o.hidden && o.instance !== undefined && o.instance !== null) { const m = all.find((a) => a.level === o.level && a.actor === o.actor && (a.instance === undefined || a.instance === null)); if (m && !hits.has(m.key)) put(m.key, m, { key: m.key, type: "pack", at: hit.location || at, kit: [...new Set(all.filter((a) => a.level === m.level && a.actor === m.actor).map((a) => name(a.mesh)).concat((m.instanced || []).map((c) => name(c && c.mesh))).filter(Boolean))].slice(0, 60) }); }
      };
      for (const way of WAYS) {
        for (const h of HEIGHTS) for (let from = 0; from < REACH; from += STEP) {
          const hit = World.lineTrace(p(from, h), p(REACH, h), way);
          if (!hit) break;
          if (!hit.startPenetrating && hit.normal && hit.normal.z > 0.7) continue;   // พื้น / ขั้นบันได
          look(hit, from);
        }
        // มองจากบนลงล่าง: ผิวบนของโต๊ะ / ม้านั่งที่สูงกว่าพื้นเกิน 25 ซม.
        for (const d of [30, 60, 90, 120]) { const hit = World.lineTrace(p(d, 80), p(d, -95), way); if (hit && !hit.startPenetrating && hit.location && hit.location.z > at.z - 70) look(hit, 1); }
      }
      // ของที่กินพื้นที่ตรงหน้า (เส้นมองไม่เห็นบางชนิด)
      const box = (o) => { const b = o.bounds; if (!b || !b.center || !b.extent) { const q = o.position; return !!q && Math.hypot(q.x - p(REACH / 2, 0).x, q.y - p(REACH / 2, 0).y) <= REACH / 2; }
        if (b.center.z + b.extent.z < at.z - 70) return false;   // พื้น / พรม
        for (let d = 0; d <= REACH; d += 15) for (const h of [-55, -10, 40]) { const q = p(d, h); if (["x", "y", "z"].every((k) => Math.abs(q[k] - b.center[k]) <= b.extent[k] + PAD)) return true; }
        return false; };
      for (const o of all) if (o.key && !hits.has(o.key) && box(o)) put(o.key, o, { key: o.key, type: "box", near: true });
    } catch (e) { err = String((e && e.message) || e); console.warn(`[${RES}] hallblock`, err); }
    const l = [...hits.values()], shown = l.filter((h) => !(h.near && h.hidden)).sort((a, b) => a.near - b.near);
    Events.emitServer("pkprops:hblock", { yaw: face, hits: shown.slice(0, MAX), hid: l.length - shown.length, err: err.slice(0, 200) });
  });
 } catch (e) { try { console.error("[Portkey_Props] block disabled:", e && e.message ? e.message : e); } catch { /* ไม่เป็นไร */ } }
})();
