// =====================================================================
// Portkey_Walk (ฝั่งผู้เล่น)  v1.1.0
// W = เดิน · กด C ค้าง = วิ่งเหยาะ · กด Shift ค้าง = วิ่งเร็ว · ปล่อยปุ่มแล้วกลับมาเดินเสมอ
// ใช้โหมดเดินของเกมเอง (LocalPlayer.gait.setWalkDefault) C ของเกมเป็นแบบกดสลับ
// จึงคอยดูว่า C กดค้างอยู่ไหม แล้วตั้งท่าให้ตรง (เกมสลับเองไปแล้วก็แก้กลับให้)
// เกมเริ่มใช้ตอนตัวละครเกิดครั้งถัดไป และใช้ต่อเองหลังตายหรือเปลี่ยนแมพ
// =====================================================================
(() => {
  const RES = "Portkey_Walk", CHECK_MS = 5000, STEP_MS = 50;
  const WALKS = ["walk", "slowwalk", "fastwalk"];
  const api = () => { try { return LocalPlayer.gait || null; } catch { return null; } };
  const read = (fn, or) => { try { return fn(); } catch { return or; } };
  let warned = false;

  function apply() {   // เปิดไว้ตลอด: ถ้ามีอะไรมาปิด เปิดให้ใหม่
    const g = api(); if (!g) return;
    try { if (g.walkDefault() !== true) g.setWalkDefault(true); }
    catch (e) { if (!warned) { warned = true; console.warn(`[${RES}] setWalkDefault: ${e && e.message ? e.message : e}`); } }
  }

  /** ท่าให้ตรงกับปุ่ม · ขี่พาหนะ ไม่ยุ่ง · มีระบบอื่นห้ามวิ่งอยู่ (เช่น แปลงร่างแบบเดินช้า) C ก็วิ่งเหยาะไม่ได้ */
  function step() {
    const g = api(); if (!g) return;
    const now = read(() => g.get(), "none"), walking = WALKS.includes(now);
    if (!walking && now !== "jog") return;   // วิ่งเร็วหรือยืนนิ่ง
    if (read(() => LocalPlayer.isMounted(), false) === true) return;
    const jog = read(() => Key.isDown("c"), false) === true && read(() => LocalPlayer.isSprintEnabled(), true) !== false;
    if (jog === walking) read(() => g.set(jog ? "jog" : "walk"));
  }

  apply();
  const timers = [setInterval(apply, CHECK_MS), setInterval(step, STEP_MS)];

  Events.on("pkwalk:check", () => {
    const g = api();
    Events.emitServer("pkwalk:report", { api: !!g, on: !!g && read(() => g.walkDefault(), false) === true, gait: g ? String(read(() => g.get(), "none")) : "none" });
  });
  Events.on("resourceStop", (name) => {
    if (name !== RES) return;
    timers.forEach((t) => clearInterval(t));
    const g = api(); if (g) read(() => g.setWalkDefault(false));
  });
})();
