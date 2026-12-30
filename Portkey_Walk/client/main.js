// =====================================================================
// Portkey_Walk (ฝั่งผู้เล่น)  v1.0.0
// W = เดิน (ค่าเริ่มต้น) · C = สลับวิ่งเหยาะ · W + Shift = วิ่งเร็ว ปล่อยแล้วกลับไปแบบที่เลือกไว้
// ใช้โหมดเดินของเกมเอง (LocalPlayer.gait.setWalkDefault) ปุ่มทั้งหมดเป็นของเกม ไม่ได้ดักปุ่ม
// เกมเริ่มใช้ตอนตัวละครเกิดครั้งถัดไป และใช้ต่อเองหลังตายหรือเปลี่ยนแมพ
// =====================================================================
(() => {
  const RES = "Portkey_Walk", CHECK_MS = 5000;
  const api = () => { try { return LocalPlayer.gait || null; } catch { return null; } };
  const read = (fn, or) => { try { return fn(); } catch { return or; } };
  let warned = false;

  function apply() {   // เปิดไว้ตลอด: ถ้ามีอะไรมาปิด เปิดให้ใหม่
    const g = api(); if (!g) return;
    try { if (g.walkDefault() !== true) g.setWalkDefault(true); }
    catch (e) { if (!warned) { warned = true; console.warn(`[${RES}] setWalkDefault: ${e && e.message ? e.message : e}`); } }
  }

  apply();
  const timer = setInterval(apply, CHECK_MS);

  Events.on("pkwalk:check", () => {
    const g = api();
    Events.emitServer("pkwalk:report", { api: !!g, on: !!g && read(() => g.walkDefault(), false) === true, gait: g ? String(read(() => g.get(), "none")) : "none" });
  });
  Events.on("resourceStop", (name) => {
    if (name !== RES) return;
    clearInterval(timer);
    const g = api(); if (g) read(() => g.setWalkDefault(false));
  });
})();
