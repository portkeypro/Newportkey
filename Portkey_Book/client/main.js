// =====================================================================
// Portkey_Book (ฝั่งผู้เล่น)  v1.5.0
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

// ---------------------------------------------------------------------
// v1.4.0 ⚔️ การ์ดดวลเวท (ui/duel.html): กด F พร้อม / Backspace ไม่พร้อม · ลำแสงชนกัน = กด F รัวๆ
// ---------------------------------------------------------------------
const DUEL_UI = `fw://resources/${RES}/ui/duel.html`;
let dDown = false, dHasUp = false, dv = null, dst = null, dHold = false, dSelf = false, dOther = false, dChat = false, dMash = 0, dTimer = null, dEnd = null;
const dEmit = () => { if (dv && dv.ready && dst) { try { Web.emit(dv.id, "duel:state", JSON.stringify(dst)); } catch { /* ไม่เป็นไร */ } } };
function dUi(on) {   // F เป็นของการ์ดดวล ระบบอื่นไม่ทำงานซ้อน
  if (dHold === on) return; dHold = on;
  if (!on && (dOther || view)) return;
  dSelf = true; try { uiOpen(on); } finally { dSelf = false; }
}
function dClose() {
  if (dEnd) { clearTimeout(dEnd); dEnd = null; }
  if (dTimer) { clearInterval(dTimer); dTimer = null; }
  dst = null; dMash = 0; dUi(false);
  if (dv) { const id = dv.id; dv = null; try { Web.destroyView(id); } catch { /* ปิดไปแล้ว */ } }
}
function dOpen() {
  if (dv) return;
  let id = null; try { id = Web.createView(DUEL_UI, { focus: false, zIndex: 61, visible: true }); } catch (e) { console.warn(`[${RES}] duel view failed`, e); return; }
  if (id === null || id === undefined || (typeof id === "number" && id < 0)) return;
  dv = { id, ready: false };
  try { Web.on(id, "duel:ready", () => { if (dv && dv.id === id) { dv.ready = true; dEmit(); } }); } catch { /* ไม่เป็นไร */ }
}
Events.on("pkbook:duel", (raw) => {
  const d = parse(raw); if (!d || !d.op) return;
  if (dEnd) { clearTimeout(dEnd); dEnd = null; }
  if (view && d.op !== "end") { closeView(); toServer("pkbook:act", { op: "close" }); }   // ถึงตาดวล = ปิดสมุดให้
  dst = d; dOpen(); dEmit();
  dUi(d.op === "ask" || d.op === "link");
  const mash = d.op === "link" && d.on === true;
  if (mash && !dTimer) { dMash = 0; dTimer = setInterval(() => { if (dMash) { toServer("pkbook:duel", { ev: "mash", n: dMash }); dMash = 0; } }, 200); }
  if (!mash && dTimer) { clearInterval(dTimer); dTimer = null; }
  if (d.op === "end") dEnd = setTimeout(() => { dEnd = null; dClose(); }, 8000);
});
Events.on("portkey:uiOpen", (v) => { if (!dSelf) dOther = v === true || v === "true"; });
Events.on("portkey:chatOpen", (v) => { dChat = v === true || v === "true"; });
Events.on("resourceStop", (n) => { if (n === RES) dClose(); });
function dKey(k) {
  if (!dst || dChat) return;
  if (k === "f" && dst.op === "link" && dst.on === true) { if (dHasUp && dDown) return; dDown = true; dMash++; return; }   // กดค้าง = นับครั้งเดียว
  if (dst.op !== "ask" || dOther) return;
  toServer("pkbook:duel", { ev: k === "f" ? "ready" : "no" });
}
if (typeof Key !== "undefined" && Key && typeof Key.bind === "function") { try { Key.bind("f", "up", () => { dDown = false; }); dHasUp = true; } catch { /* ไม่มีสัญญาณปล่อยปุ่ม */ } }
if (typeof Key !== "undefined" && Key && typeof Key.bind === "function") for (const k of ["f", "backspace"]) { try { Key.bind(k, "down", () => dKey(k)); } catch { try { Key.bind(k, () => dKey(k)); } catch (e) { console.warn(`[${RES}] bind ${k}`, e); } } }
