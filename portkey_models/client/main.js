// portkey_models v1.0.17 — /vestcheck: ลองเปิดโมเดลชุดกั๊กในเครื่องนี้ (เห็นคนเดียว 20 วินาที)
const VEST = "/Game/RiggedObjects/Characters/Human/Clothing/Upper_F/Jacket_ArcaneVest01/SK_HUM_F_Upp_ArcaneVest01_Master.SK_HUM_F_Upp_ArcaneVest01_Master";
let shown = [], timer = null;
function clear() { if (timer) clearTimeout(timer); timer = null; for (const h of shown) { try { Blueprints.destroy(h); } catch { /* หายไปแล้ว */ } } shown = []; }
Events.on("pkmodels:vest", () => {
  clear();
  try {
    const p = LocalPlayer.getPosition(), r = LocalPlayer.getRotation() || {}, yaw = Number(r.yaw) || 0, a = yaw * Math.PI / 180;
    // จุดของตัวละครอยู่สูงจากพื้นราว 90 ซม. โมเดลวัดจากพื้น
    const h = [VEST].map((m) => Number(Blueprints.spawnMesh(m, p.x + Math.cos(a) * 160, p.y + Math.sin(a) * 160, p.z - 90, { yaw: yaw + 90 })) || 0);
    shown = h.filter(Boolean); timer = setTimeout(clear, 20000);
    Events.emitServer("pkmodels:vest", { ok: h[0] > 0 });
  } catch (e) { clear(); console.warn(`[portkey_models] vest: ${e && e.message}`); Events.emitServer("pkmodels:vest", { err: true }); }
});
