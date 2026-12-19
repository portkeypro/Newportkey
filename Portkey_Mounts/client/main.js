// =====================================================================
// Portkey_Mounts (ฝั่งผู้เล่น)  v1.0.0
// เรียกขี่ / ลง ตามที่เซิร์ฟสั่ง · เข้าเขตห้ามขี่ = ลงเอง + ปิดวงล้อเครื่องมือ · ตอบ /checkmount
// =====================================================================

const RES = "Portkey_Mounts";
function parse(p) { if (typeof p !== "string") return p || {}; try { return JSON.parse(p); } catch { return {}; } }
function notify(text) { try { Game.notify(String(text)); } catch { /* HUD ยังไม่พร้อม */ } }
const safe = (fn, d) => { try { return fn(); } catch { return d; } };
const API = () => ({ broom: typeof Broom !== "undefined" ? Broom : null, fly: typeof FlyingMount !== "undefined" ? FlyingMount : null, ground: typeof GroundMount !== "undefined" ? GroundMount : null });
const riding = (kind) => { const M = API()[kind]; return !!(M && safe(() => M.isMounted(), false)); };
const ridingAny = () => ["broom", "fly", "ground"].filter(riding);
function getOff(kind) {
  const M = API()[kind]; if (!M) return;
  // ลงแบบปกติ (ลงจอดก่อน) · ถ้าเกมไม่ยอมให้ลงตรงนั้น ลงทันที
  if (!safe(() => M.dismount(true), false)) safe(() => M.dismount(), false);
}
function seated(kind) {
  const M = API()[kind]; if (!M) return false;
  if (kind === "broom") return !!safe(() => M.state().mountSettled, false);
  return !!safe(() => M.isMounted(), false);
}

let rideTimer = null;
function stopTrying() { if (rideTimer !== null) { clearInterval(rideTimer); rideTimer = null; } }
function fail(id, reason, text) {
  stopTrying();
  notify(text);
  try { Events.emitServer("pkmount:fail", { id, reason }); } catch { /* ไม่เป็นไร */ }
}

Events.on("pkmount:ride", (raw) => {
  const d = parse(raw);
  stopTrying();
  // กำลังขี่อะไรอยู่ = กดเพื่อลง
  const now = ridingAny();
  if (now.length) { now.forEach(getOff); notify("ลงจากพาหนะแล้ว"); return; }
  const M = API()[d.kind];
  if (!M) return fail(d.id, `no ${d.kind} API`, "เซิร์ฟนี้ยังเรียกพาหนะแบบนี้ไม่ได้");
  if (safe(() => M.canMount(), null) === false) return fail(d.id, "canMount false", "ขี่พาหนะตรงนี้ไม่ได้ ลองไปที่โล่ง ๆ");
  safe(() => M.equip(d.id), false);
  let tries = 0;
  rideTimer = setInterval(() => {
    if (seated(d.kind)) { stopTrying(); notify(`ขี่${d.name || "พาหนะ"}แล้ว · ใช้ไอเทมอีกครั้งเพื่อลง`); return; }
    if (++tries > 16) {
      const why = safe(() => M.isEquipped(), null) === false ? "not equipped" : "mount timeout";
      return fail(d.id, why, `เรียก${d.name || "พาหนะ"}ไม่ขึ้น${d.kind === "fly" && d.id !== "HippogriffMount" ? " (ตัวนี้ต้องมี DLC ของเกม)" : ""}`);
    }
    const busy = d.kind === "broom" ? safe(() => M.isMounted(), false) : safe(() => M.summoning(), false) || safe(() => M.isMounted(), false);
    if (!busy) { safe(() => M.equip(d.id), false); safe(() => M.mount(), false); }
  }, 500);
});

// ไอเทมหมด / เข้าเขตห้ามขี่: ลงจากพาหนะชนิดนั้น
Events.on("pkmount:revoke", (raw) => {
  const d = parse(raw);
  stopTrying();
  if (riding(d.kind)) { getOff(d.kind); if (d.why === "item") notify("ไม่มีไอเทมพาหนะแล้ว ลงจากพาหนะ"); }
});

let wheelOff = false;
Events.on("pkmount:zone", (raw) => {
  const d = parse(raw);
  if (d.in) {
    stopTrying();
    const now = ridingAny(); now.forEach(getOff);
    wheelOff = true; safe(() => Game.setToolWheelEnabled(false));
    notify(`เขต "${d.name}" ห้ามขี่พาหนะ${now.length ? " · ลงจากพาหนะแล้ว" : ""}`);
  } else {
    wheelOff = false; safe(() => Game.setToolWheelEnabled(true));
    notify(`ออกจากเขต "${d.name}" แล้ว ขี่พาหนะได้`);
  }
});

Events.on("pkmount:notify", (raw) => { const d = parse(raw); if (d.msg) notify(d.msg); });

Events.on("pkmount:check", () => {
  const A = API();
  const st = (M) => (M ? safe(() => !!M.isMounted(), null) : null);
  const cm = A.fly ? safe(() => A.fly.canMount(), null) : null;
  try { Events.emitServer("pkmount:state", { broom: st(A.broom), fly: st(A.fly), ground: st(A.ground), canMount: cm === null ? null : !!cm, wheel: !wheelOff }); } catch { /* ไม่เป็นไร */ }
});

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  stopTrying();
  if (wheelOff) safe(() => Game.setToolWheelEnabled(true));
});
