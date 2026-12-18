// =====================================================================
// Portkey_FxProbe (ฝั่งผู้เล่น)
// อ่านชื่อ global และชื่อฟังก์ชันของ Events/Hooks/Fx ที่มี แล้วส่งกลับเซิร์ฟ
// =====================================================================

const RES = "Portkey_FxProbe";
const KEYS = /hook|fx|effect|particle|niagara|sound|audio|hud|spell|cast|interact|item|magic|wand|cauldron|powder|floo/i;

function listOf(obj) {
  try { return obj ? Object.keys(obj) : []; } catch { return []; }
}

Events.on("fxprobe:run", () => {
  const g = listOf(globalThis).filter((k) => KEYS.test(k));
  const parts = [];
  parts.push("globals: " + (g.join(", ") || "ไม่มี"));
  parts.push("Events: " + listOf(typeof Events !== "undefined" ? Events : null).join(", "));
  parts.push("Hooks: " + (typeof Hooks === "undefined" ? "ไม่มี" : listOf(Hooks).join(", ") || "ว่าง"));
  parts.push("Fx: " + (typeof Fx === "undefined" ? "ไม่มี" : listOf(Fx).join(", ")));
  const text = parts.join("\n");
  try { Events.emitServer("fxprobe:report", text); } catch (e) { console.warn(`[${RES}] ส่งรายงานไม่ได้: ${e && e.message}`); }
});
