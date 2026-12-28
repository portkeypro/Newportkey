// =====================================================================
// Portkey_Book (ฝั่งผู้เล่น)  v1.3.0
// 📖 หน้าสมุดเวทมนตร์ (ui/book.html) เปิดเมื่อเซิร์ฟส่ง pkbook:open (คลิกขวาสมุดในกระเป๋า > เปิด หรือ /book)
//   ← → พลิกหน้า · Esc / ✕ / คลิกนอกสมุด = ปิด
// =====================================================================
const RES = "Portkey_Book";
const UI = `fw://resources/${RES}/ui/book.html`;

let view = null;   // { id, ready, queue }
function parse(raw) { if (raw == null) return null; if (typeof raw === "object") return raw; try { return JSON.parse(raw); } catch { return null; } }
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
function toServer(ev, d) { try { Events.emitServer(ev, JSON.stringify(d || {})); } catch { /* ไม่เป็นไร */ } }
function uiOpen(on) { try { Events.emit("portkey:uiOpen", on); } catch { /* ไม่เป็นไร */ } }   // ให้ปุ่มลัดของระบบอื่นหยุดตอนเปิดสมุด
function viewEmit(ev, d) {
  if (!view) return;
  if (!view.ready) { view.queue.push([ev, d]); return; }
  try { Web.emit(view.id, ev, d); } catch { /* ไม่เป็นไร */ }
}
function openView() {
  if (view) return true;
  let id = null;
  try { id = Web.createView(UI, { focus: true, zIndex: 118 }); } catch (e) { console.warn(`[${RES}] book view failed`, e); return false; }
  if (id === null || id === undefined || (typeof id === "number" && id < 0)) return false;
  view = { id, ready: false, queue: [] };
  uiOpen(true);
  try {
    Web.on(id, "book:ready", () => {
      if (!view || view.id !== id) return;
      view.ready = true;
      for (const [e, x] of view.queue.splice(0)) { try { Web.emit(id, e, x); } catch { /* ไม่เป็นไร */ } }
    });
  } catch { /* ไม่เป็นไร */ }
  try { Web.on(id, "book:act", (raw) => onUi(parse(raw))); } catch { /* ไม่เป็นไร */ }
  try { Web.focusView(id, true); } catch { /* ไม่เป็นไร */ }
  return true;
}
function closeView() {
  if (!view) return;
  const v = view;
  view = null;
  uiOpen(false);
  try { Web.focusView(v.id, false); } catch { /* ไม่เป็นไร */ }
  try { Web.destroyView(v.id); } catch { /* ปิดไปแล้ว */ }
}
function onUi(d) {
  if (!d || typeof d !== "object") return;
  if (d.op === "close") { closeView(); toServer("pkbook:act", { op: "close" }); return; }
  if (d.op === "cls") { toServer("pkbook:act", { op: "cls", data: d.data && typeof d.data === "object" ? d.data : {} }); return; }   // v1.3.0 หน้าห้องเรียนของอาจารย์
  if (["give", "ask", "notes"].includes(d.op)) toServer("pkbook:act", { op: d.op, qid: String(d.qid || "").slice(0, 20), lesson: String(d.lesson || "").slice(0, 60), text: d.op === "notes" ? String(d.text || "").slice(0, 2000) : undefined });
}

Events.on("pkbook:open", (raw) => { const d = parse(raw); if (!d) return; if (openView()) viewEmit("book:open", d); });
Events.on("pkbook:data", (raw) => { const d = parse(raw); if (d && view) viewEmit("book:data", d); });
Events.on("pkbook:cls", (raw) => { const d = parse(raw); if (d && view) viewEmit("book:cls", d); });
Events.on("pkbook:close", () => { if (view) viewEmit("book:close", {}); setTimeout(closeView, 600); });
Events.on("pkbook:msg", (raw) => {
  const d = parse(raw); if (!d || !d.msg) return;
  if (view) viewEmit("book:msg", d); else notify(d.msg, d.ok);
});
