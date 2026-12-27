// =====================================================================
// Portkey_Letter (ฝั่งผู้เล่น)  v1.0.0
// ✉️ หน้าจดหมาย (ui/letter.html) โหมด write = เขียน · read = อ่าน (เปิดเมาส์ให้หน้าเว็บ) · Esc = ปิด
// 🦉 นกฮูกใต้นาฬิกา (ui/owl.html) ค้างไว้จนกด G = รับจดหมายเข้ากระเป๋า
// G ไม่ทำงานตอน: พิมพ์แชทอยู่ · เปิดหน้าจดหมายอยู่ · resource อื่นเปิดโหมดแก้/วางของ (portkey:uiOpen)
// =====================================================================
const RES = "Portkey_Letter";
const VERSION = "1.0.0";
const LETTER_UI = `fw://resources/${RES}/ui/letter.html`;
const OWL_UI = `fw://resources/${RES}/ui/owl.html`;

function parse(raw) { if (raw == null) return null; if (typeof raw === "object") return raw; try { return JSON.parse(raw); } catch { return raw; } }
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
function toServer(ev, d) { try { Events.emitServer(ev, JSON.stringify(d || {})); } catch { /* ไม่เป็นไร */ } }

// ---------------------------------------------------------------------
// เดาว่าช่องแชทเปิดอยู่ไหม (แชทแบบเดิมที่เปิดด้วย T / Enter)
// ---------------------------------------------------------------------
let chatUntil = 0;
const chatting = () => Date.now() < chatUntil;
let otherUi = false;   // resource อื่นเปิดหน้าจอแก้/วางของอยู่ (เช่น วางกระถางของฟาร์ม วางพร็อพ)
function safeBind(k, h) { try { Key.bind(k, "down", h); } catch { /* ไม่เป็นไร */ } }
safeBind("t", () => { if (!ownChat && !chatting() && !letter) chatUntil = Date.now() + 20000; });
safeBind("enter", () => { if (ownChat || letter) return; chatUntil = chatting() ? 0 : Date.now() + 20000; });
safeBind("escape", () => { chatUntil = 0; });
// Portkey_Chat บอกเองว่าช่องพิมพ์เปิด/ปิด (แม่นกว่าเดา) · พอได้ยินครั้งแรกก็เลิกเดาจากปุ่ม
let ownChat = false;
try {
  Events.on("portkey:chatOpen", (v) => { ownChat = true; chatUntil = v === true || v === "true" ? Infinity : 0; });
  Events.emit("portkey:chatWho");
} catch { /* ไม่เป็นไร */ }
try { Events.on("portkey:uiOpen", (raw) => { const v = parse(raw); otherUi = v === true || v === "true" || (v && v.open === true); }); } catch { /* ไม่เป็นไร */ }

// ---------------------------------------------------------------------
// หน้าจดหมาย (เขียน / อ่าน)
// ---------------------------------------------------------------------
let letter = null;   // { id, ready, queue: [] }
function letterEmit(ev, d) {
  if (!letter) return;
  if (!letter.ready) { letter.queue.push([ev, d]); return; }
  try { Web.emit(letter.id, ev, d); } catch { /* ไม่เป็นไร */ }
}
function openLetter(ev, d) {
  if (!letter) {
    let id = null;
    try { id = Web.createView(LETTER_UI, { focus: true, zIndex: 120 }); } catch (e) { console.warn(`[${RES}] letter view failed`, e); return; }
    if (id === null || id === undefined || (typeof id === "number" && id < 0)) return;
    letter = { id, ready: false, queue: [] };
    try {
      Web.on(id, "pl:ready", () => {
        if (!letter || letter.id !== id) return;
        letter.ready = true;
        for (const [e, x] of letter.queue.splice(0)) { try { Web.emit(id, e, x); } catch { /* ไม่เป็นไร */ } }
      });
    } catch { /* ไม่เป็นไร */ }
    try { Web.on(id, "pl:act", (raw) => onUi(parse(raw))); } catch { /* ไม่เป็นไร */ }
    try { Web.focusView(id, true); } catch { /* ไม่เป็นไร */ }
  }
  letterEmit(ev, d);
}
function closeLetter() {
  if (!letter) return;
  const v = letter;
  letter = null;
  try { Web.focusView(v.id, false); } catch { /* ไม่เป็นไร */ }
  try { Web.destroyView(v.id); } catch { /* ปิดไปแล้ว */ }
}
function onUi(d) {
  if (!d || typeof d !== "object") return;
  if (d.op === "close") return closeLetter();
  if (d.op === "find") return toServer("pkletter:find", { q: String(d.q || "").slice(0, 40) });
  if (d.op === "send") return toServer("pkletter:send", { to: String(d.to || ""), body: String(d.body || "").slice(0, 4000) });
  if (d.op === "discard") return toServer("pkletter:discard", { id: String(d.id || "") });
}

// ---------------------------------------------------------------------
// นกฮูก
// ---------------------------------------------------------------------
let owl = null;      // { id, ready }
// v1.3.0 การ์ดนกฮูกขึ้น = แชทและป้ายแจ้งเตือนเลื่อนลง
let owlTold = false;
function owlTell(on) { if (on === owlTold) return; owlTold = on; try { Events.emit("portkey:owl", JSON.stringify(on)); } catch { /* ไม่เป็นไร */ } }
let owlState = { count: 0, from: "" };
// กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
let hudHid = false;
Events.on("portkey:hudHide", (raw) => {
  const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
  for (const v of [owl && owl.id]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
});
// โหมดมืดของตัวละคร (/ondark /offdark ใน sixski-hud)
let dark = false;
Events.on("portkey:dark", (raw) => { dark = raw === true || raw === "true"; if (owl && owl.ready) Web.emit(owl.id, "pl:dark", { on: dark }); });
try { Events.emit("portkey:darkWho", "1"); } catch { /* ไม่เป็นไร */ }
function pushOwl() { if (owl && owl.ready) { try { Web.emit(owl.id, "pl:owl", owlState); } catch { /* ไม่เป็นไร */ } } }
function showOwl() {
  if (!owlState.count) return hideOwl();
  owlTell(true);
  if (!owl) {
    let id = null;
    try { id = Web.createView(OWL_UI, { focus: false, zIndex: 105 }); } catch (e) { console.warn(`[${RES}] owl view failed`, e); return; }
    if (id === null || id === undefined || (typeof id === "number" && id < 0)) return;
    owl = { id, ready: false };
    try { Web.on(id, "pl:ready", () => { if (!owl || owl.id !== id) return; owl.ready = true; Web.emit(id, "pl:dark", { on: dark }); pushOwl(); }); } catch { /* ไม่เป็นไร */ }
  }
  pushOwl();
}
function hideOwl() {
  owlTell(false);
  if (!owl) return;
  const v = owl;
  owl = null;
  try { Web.destroyView(v.id); } catch { /* ปิดไปแล้ว */ }
}
safeBind("g", () => {
  if (!owlState.count || letter || chatting() || otherUi) return;
  toServer("pkletter:claim", {});
});

// ---------------------------------------------------------------------
// ข้อความจากเซิร์ฟ
// ---------------------------------------------------------------------
Events.on("pkletter:write", (raw) => { const d = parse(raw); if (d && typeof d === "object") openLetter("pl:write", d); });
Events.on("pkletter:read", (raw) => { const d = parse(raw); if (d && d.letter) openLetter("pl:read", d); });
Events.on("pkletter:found", (raw) => { const d = parse(raw); if (d) letterEmit("pl:found", d); });
Events.on("pkletter:result", (raw) => {
  const d = parse(raw); if (!d) return;
  if (letter) letterEmit("pl:result", d); else notify(d.msg, d.ok);
});
Events.on("pkletter:close", () => closeLetter());
Events.on("pkletter:owl", (raw) => {
  const d = parse(raw) || {};
  owlState = { count: Math.max(0, Number(d.count) || 0), from: String(d.from || "") };
  if (owlState.count) showOwl(); else hideOwl();
});
Events.on("pkletter:msg", (raw) => {
  const d = parse(raw); if (!d || !d.msg) return;
  if (letter) letterEmit("pl:result", d); else notify(d.msg, d.ok);
});

// ถามเซิร์ฟว่ามีจดหมายรอไหม (ตอน resource เพิ่งเปิด / เข้าเกม)
try { setTimeout(() => toServer("pkletter:hello", {}), 3000); } catch { /* ไม่เป็นไร */ }
