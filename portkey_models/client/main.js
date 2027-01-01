// portkey_models v1.0.26 — /dresscheck1 /dresscheck3 (/vestcheck): ลองเปิดโมเดลชุดกั๊กในเครื่องนี้ (เห็นคนเดียว 20 วินาที)
const VEST = "/Game/RiggedObjects/Characters/Human/Clothing/Upper_F/Jacket_ArcaneVest01/SK_HUM_F_Upp_ArcaneVest01_Master.SK_HUM_F_Upp_ArcaneVest01_Master", VEST_M = VEST.replace("Upper_F", "Upper_M").replace(/_F_/g, "_M_");
const LONG = VEST.replace(/ArcaneVest01/g, "WinterSweater"), LONG_M = VEST_M.replace(/ArcaneVest01/g, "WinterSweater");   // v1.0.24 ชุดแขนยาว (054)
let shown = [], timer = null;
function clear() { if (timer) clearTimeout(timer); timer = null; for (const h of shown) { try { Blueprints.destroy(h); } catch { /* หายไปแล้ว */ } } shown = []; }
Events.on("pkmodels:vest", (raw) => {
  let d = raw; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }   // v1.0.23 ตัวละครชายเห็นโมเดลของผู้ชาย
  clear();
  try {
    const p = LocalPlayer.getPosition(), r = LocalPlayer.getRotation() || {}, yaw = Number(r.yaw) || 0, a = yaw * Math.PI / 180;
    // จุดของตัวละครอยู่สูงจากพื้นราว 90 ซม. โมเดลวัดจากพื้น
    const boy = !!(d && d.m === true), h = [d && d.n === 3 ? (boy ? LONG_M : LONG) : boy ? VEST_M : VEST].map((m) => Number(Blueprints.spawnMesh(m, p.x + Math.cos(a) * 160, p.y + Math.sin(a) * 160, p.z - 90, { yaw: yaw + 90 })) || 0);
    shown = h.filter(Boolean); timer = setTimeout(clear, 20000);
    Events.emitServer("pkmodels:vest", { ok: h[0] > 0 });
  } catch (e) { clear(); console.warn(`[portkey_models] vest: ${e && e.message}`); Events.emitServer("pkmodels:vest", { err: true }); }
});

// v1.0.18 /setcheck (= /dresscheck2): ชุดเอี๊ยม ผ้าคลุมไหล่ เบเรต์ ตั้งเรียงกันตรงหน้า 20 วินาที (เห็นคนเดียว)
const C = "/Game/RiggedObjects/Characters/Human/Clothing/";
const SET = [[`${C}Upper_F/Jacket_PeriodDress01/`, "SK_HUM_F_Upp_PeriodDress01_Master", -90], [`${C}Robe_F/DruidCape/`, "sk_hum_f_robe_druidcape_master_clothjoint", -90], [`${C}Hat_F/Beret01/`, "SK_HUM_F_Hat_Beret01_Master", 20]];
const SET_M = [[`${C}Upper_M/Jacket_PortraitJacket01/`, "SK_HUM_M_Upp_PortraitJacket01_Master", -90], [`${C}Robe_M/DruidCape/`, "sk_hum_m_robe_druidcape_master_clothjoint", -90], [`${C}Hat_M/Beret01/`, "SK_HUM_M_Hat_Beret01_Master", 20]];   // v1.0.22 ตัวละครชาย
Events.on("pkmodels:set", (raw) => {
  let d = raw; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  clear();
  try {
    const p = LocalPlayer.getPosition(), r = LocalPlayer.getRotation() || {}, yaw = Number(r.yaw) || 0, a = yaw * Math.PI / 180, ok = [];
    (d && d.m === true ? SET_M : SET).forEach(([dir, n, up], i) => {
      const side = (i - 1) * 110; let h = 0;
      try { h = Number(Blueprints.spawnMesh(`${dir}${n}.${n}`, p.x + Math.cos(a) * 200 - Math.sin(a) * side, p.y + Math.sin(a) * 200 + Math.cos(a) * side, p.z + up, { yaw: yaw + 90 })) || 0; } catch { h = 0; }
      if (h > 0) shown.push(h);
      ok.push(h > 0);
    });
    timer = setTimeout(clear, 20000);
    Events.emitServer("pkmodels:set", { ok });
  } catch (e) { clear(); console.warn(`[portkey_models] set: ${e && e.message}`); Events.emitServer("pkmodels:set", { err: true }); }
});
