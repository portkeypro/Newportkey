// =====================================================================
// Portkey_School (ฝั่งผู้เล่น)  v1.0.0
// - ป้าย "กด F" ตอนยืนใกล้จุดลงทะเบียนเรียน / ร้านไม้กายสิทธิ์ (ui/prompt.html)
// - กด F = ขอเปิดหน้ากระดาษ (ui/panel.html) เซิร์ฟตรวจระยะอีกครั้ง
// - หน้ากระดาษ: ลงทะเบียนทีละวิชา / เลื่อนชั้น / ซื้อไม้ · Esc หรือปุ่มปิด = ปิด
// แสดงผลอย่างเดียว ทุกการตัดสินใจอยู่ที่เซิร์ฟ
// =====================================================================
const RES = "Portkey_School";
const UI = (p) => `fw://resources/${RES}/ui/${p}.html`;

let spots = [], keyName = "F";
let near = null;           // จุดที่ยืนใกล้ที่สุดตอนนี้
let panel = null;          // { id, ready, data }
let otherUi = false;       // หน้าต่างอื่นเปิดอยู่ (กระเป๋า / เมนู ADMIN / ร้าน)
function parse(raw) { if (raw == null) return null; if (typeof raw === "object") return raw; try { return JSON.parse(raw); } catch { return null; } }
function notify(text) { try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
Events.on("portkey:uiOpen", (open) => { if (!panel) otherUi = !!open && open !== "false"; });
Events.on("portkey:adminOpen", (open) => { otherUi = !!open && open !== "false"; });

// ---------------- ป้าย F ----------------
let promptId = null, promptReady = false, promptLast = "";
function ensurePrompt() {
  if (promptId !== null) return;
  try { promptId = Web.createView(UI("prompt"), { focus: false, zIndex: 8 }); } catch (e) { console.warn(`[${RES}] prompt failed`, e); promptId = null; return; }
  const id = promptId;
  Web.on(id, "pr:ready", () => { if (promptId !== id) return; promptReady = true; promptLast = ""; });
}
function showPrompt(label) {
  if (!promptReady) return;
  const js = label || "";
  if (js === promptLast) return;
  promptLast = js;
  try { Web.emit(promptId, "pr:state", { key: keyName, label: js }); } catch { /* ไม่เป็นไร */ }
}
ensurePrompt();
setInterval(() => {
  let pos = null;
  try { pos = LocalPlayer.getPosition(); } catch { pos = null; }
  near = null;
  if (pos && !panel) {
    let best = Infinity;
    for (const s of spots) {
      const d = Math.hypot(pos.x - s.x, pos.y - s.y, pos.z - s.z);
      if (d <= s.r && d < best) { best = d; near = s; }
    }
  }
  showPrompt(near && !otherUi ? near.label : "");
}, 100);

let lastF = 0;
function onF() {
  if (!near || panel || otherUi || Date.now() - lastF < 400) return;
  lastF = Date.now();
  try { Events.emitServer("pkschool:use", { id: near.id }); } catch { /* ไม่เป็นไร */ }
}
try { Key.bind("f", "down", onF); } catch (e) { console.warn(`[${RES}] bind f failed`, e); }

// ---------------- หน้ากระดาษ ----------------
function push() { if (panel && panel.ready) { try { Web.emit(panel.id, "sc:data", panel.data); } catch { /* ไม่เป็นไร */ } } }
function openPanel(data) {
  if (panel) { panel.data = data; push(); return; }
  let id = null;
  try { id = Web.createView(UI("panel"), { focus: true, zIndex: 118 }); } catch (e) { notify(`[${RES}] เปิดหน้าไม่ได้`); return; }
  if (id === null || id === undefined) return;
  panel = { id, ready: false, data };
  try { Web.focusView(id, true); } catch { /* ไม่เป็นไร */ }
  Events.emit("portkey:uiOpen", true);
  Web.on(id, "sc:ready", () => { if (!panel || panel.id !== id) return; panel.ready = true; push(); });
  Web.on(id, "sc:close", () => closePanel(true));
  Web.on(id, "sc:act", (raw) => {
    const d = parse(raw); if (!d) return;
    if (d.op === "enroll") Events.emitServer("pkschool:enroll", { subject: String(d.subject || "").slice(0, 60) });
    if (d.op === "promote") Events.emitServer("pkschool:promote", {});
    if (d.op === "buy") Events.emitServer("pkschool:buy", { id: String(d.id || "").slice(0, 40) });
  });
}
function closePanel(tell) {
  if (!panel) return;
  const p = panel;
  panel = null;
  try { Web.focusView(p.id, false); } catch { /* ไม่เป็นไร */ }
  try { Web.destroyView(p.id); } catch { /* ปิดไปแล้ว */ }
  Events.emit("portkey:uiOpen", false);
  if (tell) { try { Events.emitServer("pkschool:close", {}); } catch { /* ไม่เป็นไร */ } }
}

// ---------------- ข้อความจากเซิร์ฟ ----------------
Events.on("pkschool:spots", (raw) => {
  const d = parse(raw); if (!d) return;
  spots = (Array.isArray(d.spots) ? d.spots : []).filter((s) => s && Number.isFinite(Number(s.x)))
    .map((s) => ({ id: String(s.id), x: Number(s.x), y: Number(s.y), z: Number(s.z), r: Number(s.r) || 200, label: String(s.label || "") }));
  if (d.key) keyName = String(d.key);
});
Events.on("pkschool:open", (raw) => { const d = parse(raw); if (d && d.mode) openPanel(d); });
Events.on("pkschool:msg", (raw) => {
  const d = parse(raw); if (!d || !d.msg) return;
  if (panel && panel.ready) { try { Web.emit(panel.id, "sc:msg", d); } catch { /* ไม่เป็นไร */ } return; }
  notify(d.msg);
});
