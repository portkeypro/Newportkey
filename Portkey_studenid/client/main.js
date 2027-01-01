// =====================================================================
// Portkey_studenid (ฝั่งผู้เล่น)  v1.12.0 (เตือนลิงก์รูปที่จะหายหลังบันทึก)
// 🪪 หน้าบัตรนักเรียน (ui/card.html)
//   โหมด own  : เจ้าของกด "ใช้" ในกระเป๋า บัตรขึ้นกลางจอ · Backspace = ปิด (คนที่เห็นอยู่ก็ปิดตาม)
//   โหมด seen : คนที่ยืนใกล้เจ้าของบัตร (ระยะ 1 เมตร) เห็นบัตรเดียวกัน · Backspace = ปิดเฉพาะของตัวเอง
//   v1.0.2 ตำแหน่ง/ขนาดบัตรตามที่แอดมินตั้งในเมนู Home (pos, size มากับข้อความจากเซิร์ฟ) · preview = ตัวอย่างจากเมนู Home (ลอยเหนือเมนู)
//   โหมด edit : เจ้าของกด "แก้ไขบัตร" ใส่ลิงก์รูป (เปิดเมาส์ให้หน้าเว็บ) · Esc / ยกเลิก = ปิด
// ไม่แย่งปุ่มของแชท (Portkey_Chat): ตอนเปิดช่องแชทอยู่ Backspace จะลบตัวอักษรตามปกติ ไม่ปิดบัตร
// =====================================================================
const RES = "Portkey_studenid";
const VERSION = "1.12.0";
const UI = `fw://resources/${RES}/ui/card.html`;
const SEEN_MS = 60000;   // บัตรของคนอื่นปิดเองหลัง 60 วินาที

let view = null;   // { id, ready, mode, from, data, timer, focus }
function parse(raw) { if (raw == null) return null; if (typeof raw === "object") return raw; try { return JSON.parse(raw); } catch { return null; } }
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }

// ---------------------------------------------------------------------
// เดาว่าช่องแชทเปิดอยู่ไหม (แชทแบบเดิมที่เปิดด้วย T / Enter / ส่งหรือยกเลิกด้วย Enter / Esc)
// ---------------------------------------------------------------------
let chatUntil = 0;
const chatting = () => Date.now() < chatUntil;
function safeBind(k, h) { try { Key.bind(k, "down", h); } catch { /* ไม่เป็นไร */ } }
safeBind("t", () => { if (!ownChat && !chatting() && !(view && view.focus)) chatUntil = Date.now() + 20000; });
safeBind("enter", () => { if (ownChat || (view && view.focus)) return; chatUntil = chatting() ? 0 : Date.now() + 20000; });
safeBind("escape", () => { chatUntil = 0; });
// Portkey_Chat บอกเองว่าช่องพิมพ์เปิด/ปิด (แม่นกว่าเดา) · พอได้ยินครั้งแรกก็เลิกเดาจากปุ่ม
let ownChat = false;
try {
  Events.on("portkey:chatOpen", (v) => { ownChat = true; chatUntil = v === true || v === "true" ? Infinity : 0; });
  Events.emit("portkey:chatWho");
} catch { /* ไม่เป็นไร */ }

// Backspace ปิดบัตร (โหมด own / seen) · โหมด edit ให้หน้าเว็บจัดการเอง
safeBind("backspace", () => {
  if (!view || view.focus || chatting()) return;
  closeView(true);
});

// ---------------------------------------------------------------------
// หน้าเว็บบัตร
// ---------------------------------------------------------------------
function push() {
  if (!view || !view.ready) return;
  try { Web.emit(view.id, "sid:show", { mode: view.mode, card: view.data, by: view.by || "", seen: view.seen || 0, msg: view.msg || "", ok: view.ok !== false, pos: view.pos || "", size: view.size || 0, preview: !!view.preview }); } catch { /* ไม่เป็นไร */ }
}
function openView(mode, data, extra) {
  const focus = mode === "edit";
  const preview = !!(extra && extra.preview);
  if (view && (view.focus !== focus || !!view.preview !== preview)) closeView(false);
  if (!view) {
    let id = null;
    try { id = Web.createView(UI, { focus, zIndex: preview ? 135 : 116 }); } catch (e) { console.warn(`[${RES}] card view failed`, e); return; }
    if (id === null || id === undefined || (typeof id === "number" && id < 0)) return;
    view = { id, ready: false, focus, preview };
    try { Web.on(id, "sid:ready", () => { if (!view || view.id !== id) return; view.ready = true; push(); }); } catch { /* ไม่เป็นไร */ }
    try { Web.on(id, "sid:act", (raw) => onUi(parse(raw))); } catch { /* ไม่เป็นไร */ }
    if (focus) { try { Web.focusView(id, true); } catch { /* ไม่เป็นไร */ } }
  }
  clearTimeout(view.timer);
  Object.assign(view, { mode, data, from: null, by: "", seen: 0, msg: "", ok: true, pos: "", size: 0 }, extra || {});
  if (mode === "seen") view.timer = setTimeout(() => closeView(false), SEEN_MS);
  if (preview) view.timer = setTimeout(() => closeView(false), Math.max(1000, Number(extra.ms) || 8000));
  push();
}
// tellServer = เจ้าของปิดบัตร ให้เซิร์ฟปิดของคนที่เห็นด้วย
function closeView(tellServer) {
  if (!view) return;
  const v = view;
  view = null;
  clearTimeout(v.timer);
  if (v.focus) { try { Web.focusView(v.id, false); } catch { /* ไม่เป็นไร */ } }
  try { Web.destroyView(v.id); } catch { /* ปิดไปแล้ว */ }
  if (tellServer && v.mode === "own") { try { Events.emitServer("pksid:close", {}); } catch { /* ไม่เป็นไร */ } }
}
function onUi(d) {
  if (!d || !view) return;
  if (d.op === "close") return closeView(true);
  if (d.op === "photo" && view.mode === "edit") {
    view.msg = "กำลังบันทึก…"; view.ok = true; push();
    try { Events.emitServer("pksid:photo", { url: String(d.url || "").slice(0, 600) }); } catch { /* ไม่เป็นไร */ }
  }
}

// ---------------------------------------------------------------------
// ข้อความจากเซิร์ฟ
// ---------------------------------------------------------------------
Events.on("pksid:show", (raw) => {
  const d = parse(raw); if (!d || !d.card) return;
  if (d.mode === "seen" && view && view.mode === "edit") return;   // กำลังแก้บัตรตัวเอง ไม่เด้งทับ
  if (d.preview) return openView("own", d.card, { preview: true, ms: Number(d.ms) || 8000, pos: d.pos, size: d.size });
  if (view && view.preview) closeView(false);
  openView(d.mode === "own" ? "own" : "seen", d.card, { from: d.from, by: d.by || "", seen: Number(d.seen) || 0, pos: d.pos, size: d.size });
});
Events.on("pksid:hide", (raw) => {
  const d = parse(raw) || {};
  if (d.preview) { if (view && view.preview) closeView(false); return; }
  if (view && view.mode === "seen" && (d.from === undefined || view.from === d.from)) closeView(false);
});
Events.on("pksid:edit", (raw) => { const d = parse(raw); if (d && d.card) openView("edit", d.card); });
Events.on("pksid:saved", (raw) => {
  const d = parse(raw); if (!d || !d.card || !view || view.mode !== "edit") return;
  view.data = d.card; view.msg = d.msg || "บันทึกแล้ว ✓"; view.ok = d.ok !== false; push();   // v1.10.0 ลิงก์ที่จะหาย = บันทึกแล้วแต่เตือน
});
Events.on("pksid:msg", (raw) => {
  const d = parse(raw); if (!d || !d.msg) return;
  if (view && view.mode === "edit") { view.msg = d.msg; view.ok = d.ok !== false; push(); return; }
  notify(d.msg, d.ok);
});
