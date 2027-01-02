// =====================================================================
// Portkey_Book (ฝั่งผู้เล่น)  v3.0.0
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
  try { Web.on(id, "book:gsnd", (raw) => { try { Events.emit("portkey:gsnd", typeof raw === "string" ? raw : JSON.stringify(raw || {})); } catch { /* ไม่มี Portkey_Effects */ } }); } catch { /* ไม่เป็นไร */ }   // v3.3.0 📍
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
  if (d.op === "pin" || d.op === "start") { toServer("pkbook:act", { op: d.op, qid: String(d.qid || "").slice(0, 20) }); return; }
  if (d.op === "pos") { viewEmit("book:close", {}); toServer("pkbook:act", { op: "close" }); setTimeout(() => { closeView(); hudEdit(true); }, 600); return; }
  if (["give", "ask", "notes"].includes(d.op)) toServer("pkbook:act", { op: d.op, qid: String(d.qid || "").slice(0, 20), lesson: String(d.lesson || "").slice(0, 60), text: d.op === "notes" ? String(d.text || "").slice(0, 2000) : undefined, item: d.item ? String(d.item).slice(0, 40) : undefined });
}

Events.on("pkbook:open", (raw) => { const d = parse(raw); if (!d) return; if (openView()) viewEmit("book:open", d); });
Events.on("pkbook:data", (raw) => { const d = parse(raw); if (d && view) viewEmit("book:data", d); });
Events.on("pkbook:close", () => { if (view) viewEmit("book:close", {}); setTimeout(closeView, 600); });
Events.on("pkbook:msg", (raw) => {
  const d = parse(raw); if (!d || !d.msg) return;
  if (view) viewEmit("book:msg", d); else notify(d.msg, d.ok);
});

// ---------------------------------------------------------------------
// v3.0.0 กล่องภารกิจบนจอ (ui/quests.html): ข้อที่ปักจากสมุด · J หุบ/กาง · ลากย้ายได้ตอนกด "จัดตำแหน่งบนจอ" ในสมุด
//   ซ่อนตอนเปิดเมนูอื่น และตอนกด H ซ่อนหน้าจอ
// ---------------------------------------------------------------------
const HUD_UI = `fw://resources/${RES}/ui/quests.html`;
let hv = null, hData = null, hHid = false, hMenu = false, hEdit = false, hSelf = false;
const hEmit = (ev, d) => { if (hv && hv.ready) { try { Web.emit(hv.id, ev, d); } catch { /* ไม่เป็นไร */ } } };
const hSync = () => hEmit("hud:hide", { on: hHid || hMenu });
function hClose() { if (!hv) return; const id = hv.id; hv = null; try { Web.destroyView(id); } catch { /* ปิดไปแล้ว */ } }
function hOpen() {
  if (hv) return true;
  let id = null; try { id = Web.createView(HUD_UI, { focus: false, zIndex: 32, visible: true }); } catch (e) { console.warn(`[${RES}] quest hud failed`, e); return false; }
  if (id === null || id === undefined || (typeof id === "number" && id < 0)) return false;
  const v = hv = { id, ready: false };
  try {
    Web.on(id, "hud:ready", () => { if (hv !== v) return; v.ready = true; hEmit("hud:data", hData || { pins: [] }); hSync(); if (hEdit) hEmit("hud:edit", { on: true }); });
    Web.on(id, "hud:save", (raw) => { const d = parse(raw); if (!d || hv !== v) return; Object.assign(hData || (hData = { pins: [] }), { x: d.x, y: d.y, min: !!d.min }); toServer("pkbook:act", { op: "hud", x: d.x, y: d.y, min: !!d.min }); });
    Web.on(id, "hud:done", () => { if (hv === v) hudEdit(false); });
  } catch { /* ไม่เป็นไร */ }
  return true;
}
function hudEdit(on) {
  if (hEdit === on || (on && !hOpen())) return;
  hEdit = on;
  hSelf = true; try { uiOpen(on); } finally { hSelf = false; }
  try { Web.focusView(hv.id, on); } catch { /* ไม่เป็นไร */ }
  hEmit("hud:edit", { on });
  if (!on && !(hData && hData.pins.length)) hClose();
}
Events.on("pkbook:hud", (raw) => {
  const d = parse(raw); if (!d || !Array.isArray(d.pins)) return;
  hData = d;
  if (d.pins.length) hOpen(); else if (!hEdit) { hClose(); return; }
  hEmit("hud:data", hData);
});
Events.on("portkey:hudHide", (raw) => { hHid = raw === true || raw === "true"; hSync(); });
Events.on("portkey:uiOpen", (v) => { if (hSelf) return; hMenu = v === true || v === "true"; hSync(); });
Events.on("resourceStop", (n) => { if (n !== RES) return; if (hEdit) hudEdit(false); hClose(); });
if (typeof Key !== "undefined" && Key && typeof Key.bind === "function") {
  const fold = () => { if (hv && !hHid && !hMenu && !hEdit && !dChat && hData && hData.pins.length) hEmit("hud:fold", {}); };
  try { Key.bind("j", "down", fold); } catch { try { Key.bind("j", fold); } catch (e) { console.warn(`[${RES}] bind j`, e); } }
}
setTimeout(() => toServer("pkbook:act", { op: "hello" }), 2000);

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

// ---------------------------------------------------------------------
// v1.7.0 ✨ เอฟเฟกต์สุ่มคู่ดวล (ui/pair.html): ไฟแดง 2 ดวงกระโดดบนหัวนักเรียน แล้วเป็นไม้กายสิทธิ์ไขว้บนหัวคนที่ได้
//   ส่งตำแหน่งหัวบนจอให้หน้าเว็บทุก ~16 ms · หน้าเว็บวาดทุกเฟรมและเดาการเคลื่อนที่ต่อ จึงติดหัวไม่ตามหลัง
// ---------------------------------------------------------------------
const PAIR_UI = `fw://resources/${RES}/ui/pair.html`, PAIR_STEP = 16, PAIR_UP = 42, PAIR_MAX = 180000;   // UP = ซม. เหนือหัว
let pv = null;   // { id, ready, d, t0, hop, timer }
const pq = (f) => { try { return f(); } catch { return null; } };
// v1.7.1 เสียงสุ่มของเกมเล่นวนไม่จบเอง: ดังทีละเสียง (หยุดอันเก่าก่อนเสมอ) และตั้งเวลาตัดจบกันค้างอีกชั้น
const HOP_SEC = 1.5, PICK_SEC = 3;
let hopSnd = 0;
const hasAudio = () => typeof Audio !== "undefined" && Audio && typeof Audio.playSound === "function";
const hopStop = () => { const id = hopSnd; hopSnd = 0; if (id && typeof Audio.stopSound === "function") pq(() => Audio.stopSound(id)); };
const hopSound = (ev) => { hopStop(); if (ev && hasAudio()) hopSnd = pq(() => Audio.playSound(ev, { duration: HOP_SEC })) || 0; };
const pickSound = (ev) => { hopStop(); if (ev && hasAudio()) pq(() => Audio.playSound(ev, { duration: PICK_SEC })); };
/** ตำแหน่งเหนือหัวบนจอ [x, y, ขนาด 1 เมตรเทียบความสูงจอ] · ไม่เห็น = null */
function headAt(pid) {
  const h = pq(() => LocalPlayer.getBonePosition("head", pid)); if (!h || !Number.isFinite(h.x)) return null;
  const a = pq(() => Camera.worldToScreen({ x: h.x, y: h.y, z: h.z + PAIR_UP })), b = a && pq(() => Camera.worldToScreen({ x: h.x, y: h.y, z: h.z + PAIR_UP - 30 }));
  return a ? [a.x, a.y, b ? Math.abs(b.y - a.y) / 0.3 : 0] : null;
}
function pairClose() { hopStop(); if (!pv) return; const v = pv; pv = null; clearTimeout(v.timer); pq(() => Web.destroyView(v.id)); }
const pairPush = () => { if (pv && pv.ready) pq(() => Web.emit(pv.id, "pair:set", { ...pv.d, at: Date.now() - pv.t0 })); };
function pairStep() {
  const v = pv; if (!v) return;
  const d = v.d, t = Date.now() - v.t0;
  if (t > PAIR_MAX) { pairClose(); return; }
  if (d.op === "roll") {
    let i = v.hop; while (i + 1 < d.tt.length && t >= d.tt[i + 1]) i++;
    // ช่วงแรกกระโดดถี่ เล่นเสียงเว้นครั้ง ไม่ให้ซ้อนกันจนรก
    if (i !== v.hop) { v.hop = i; if (i < d.tt.length - 1 && (d.tt[i + 1] - d.tt[i] >= 300 || i % 2 === 0)) hopSound(d.snd); }
  }
  if (v.ready) { const ids = d.op === "roll" ? d.heads : [d.a, d.b], p = {}; for (const id of new Set(ids)) p[id] = headAt(id); pq(() => Web.emit(v.id, "pair:pos", p)); }
  v.timer = setTimeout(pairStep, PAIR_STEP);
}
Events.on("pkbook:pair", (raw) => {
  const d = parse(raw); if (!d) return;
  if (d.op === "off") { if (!pv || pv.d.id !== d.id) return; hopStop(); const v = pv; if (v.ready) pq(() => Web.emit(v.id, "pair:off", {})); setTimeout(() => { if (pv === v && v.d.id === d.id) pairClose(); }, 700); return; }
  if (d.op !== "roll" && d.op !== "pair") return;
  if (typeof Camera === "undefined" || typeof Camera.worldToScreen !== "function") return;
  if (d.op === "roll") hopSound(d.snd); else pickSound(d.snd);
  if (pv) { pv.d = d; pv.t0 = Date.now(); pv.hop = 0; pairPush(); return; }
  let id = null; try { id = Web.createView(PAIR_UI, { focus: false, zIndex: 40, visible: true }); } catch (e) { console.warn(`[${RES}] pair view failed`, e); return; }
  if (id === null || id === undefined || (typeof id === "number" && id < 0)) return;
  const v = pv = { id, ready: false, d, t0: Date.now(), hop: 0, timer: null };
  try { Web.on(id, "pair:ready", () => { if (pv === v) { v.ready = true; pairPush(); } }); } catch { /* ไม่เป็นไร */ }
  pairStep();
});
Events.on("resourceStop", (n) => { if (n === RES) pairClose(); });
