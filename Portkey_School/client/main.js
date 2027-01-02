// =====================================================================
// Portkey_School (ฝั่งผู้เล่น)  v1.13.0
// - ป้าย "กด F" ตอนยืนใกล้จุดลงทะเบียนเรียน / ร้านไม้กายสิทธิ์ (ui/prompt.html)
// - กด F = ขอเปิดหน้ากระดาษ (ui/panel.html) เซิร์ฟตรวจระยะอีกครั้ง
// - หน้ากระดาษ: ลงทะเบียนทีละวิชา / เลื่อนชั้น · Esc หรือปุ่มปิด = ปิด
// - หน้าร้านไม้ (ui/wand-shop.html): ซื้อทรงและด้ามแยกชิ้น และปุ่มลองถือ (กล้องซูมไปที่มือ) · v1.8.1 มีโหมดมืด
// - v1.3.0 ไม้เลือกเจ้าของ (ui/wand-quiz.html): intro › แบบทดสอบ (คำถามจากเซิร์ฟ) › ไม้เลือกคุณ › รับไม้
// แสดงผลอย่างเดียว ทุกการตัดสินใจอยู่ที่เซิร์ฟ
// =====================================================================
const RES = "Portkey_School";
const UI = (p) => `fw://resources/${RES}/ui/${p}.html`;

let spots = [], keyName = "F";
let near = null;           // จุดที่ยืนใกล้ที่สุดตอนนี้
let panel = null;          // { id, ready, data }
let dark = false;          // โหมดมืดของตัวละคร (/ondark /offdark ใน sixski-hud)
let otherUi = false;       // หน้าต่างอื่นเปิดอยู่ (กระเป๋า / เมนู ADMIN / ร้าน)
function parse(raw) { if (raw == null) return null; if (typeof raw === "object") return raw; try { return JSON.parse(raw); } catch { return null; } }
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
// กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
let hudHid = false;
Events.on("portkey:hudHide", (raw) => {
  const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
  for (const v of [promptId]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
});
Events.on("portkey:uiOpen", (open) => { if (!panel) otherUi = !!open && open !== "false"; });
Events.on("portkey:dark", (raw) => { dark = raw === true || raw === "true"; if (panel && panel.ready) { try { Web.emit(panel.id, "sc:dark", { on: dark }); } catch { /* ไม่เป็นไร */ } } });
try { Events.emit("portkey:darkWho", "1"); } catch { /* ไม่เป็นไร */ }
Events.on("portkey:adminOpen", (open) => { otherUi = !!open && open !== "false"; });

// ---------------- ป้าย F ----------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+ หน้า "ป้าย F"): ตัวกลางวาดป้ายและรับปุ่ม แล้วส่ง portkey:fPress กลับมา · ไม่มี = ป้ายและปุ่มเดิม
let fpOn = false;
const fpHub = () => { try { return Events.listenerCount("portkey:fShow") > 0; } catch { return false; } };
/** ส่งป้ายที่ยืนใกล้อยู่ (null = ไม่มี) · คืน true ถ้าตัวกลางดูแลให้ */
function fpShow(d) {
  if (!fpHub()) { fpOn = false; return false; }
  if (d || fpOn) { try { Events.emit("portkey:fShow", JSON.stringify(d ? { res: RES, ...d } : { res: RES, off: true })); } catch { /* ไม่เป็นไร */ } }
  fpOn = !!d;
  return true;
}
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
  let best = Infinity;
  if (pos && !panel) {
    for (const s of spots) {
      const d = Math.hypot(pos.x - s.x, pos.y - s.y, pos.z - s.z);
      if (d <= s.r && d < best) { best = d; near = s; }
    }
  }
  const hub = fpShow(near && !otherUi ? { id: "Portkey_School.enroll", x: near.x, y: near.y, z: near.z, d: best, name: near.label, text: "ลงทะเบียนเรียน", zCm: 100 } : null);
  showPrompt(near && !otherUi && !hub ? near.label : "");
}, 100);

let lastF = 0;
function onF() {
  if (!near || panel || otherUi || Date.now() - lastF < 400) return;
  lastF = Date.now();
  try { Events.emitServer("pkschool:use", { id: near.id }); } catch { /* ไม่เป็นไร */ }
}
Events.on("portkey:fPress", (id) => { if (id === "Portkey_School.enroll") onF(); });
try { Key.bind("f", "down", () => { if (!fpHub()) onF(); }); } catch (e) { console.warn(`[${RES}] bind f failed`, e); }

// ---------------- หน้ากระดาษ ----------------
function push() { if (panel && panel.ready) { try { Web.emit(panel.id, "sc:data", panel.data); } catch { /* ไม่เป็นไร */ } } }
function openPanel(data) {
  const page = data.mode === "wand" ? "wand-shop" : data.mode === "quiz" ? "wand-quiz" : "panel";
  if (panel && panel.page !== page) closePanel(false);
  if (panel) { panel.data = data; push(); return; }
  let id = null;
  try { id = Web.createView(UI(page), { focus: true, zIndex: 118 }); } catch (e) { notify(`[${RES}] เปิดหน้าไม่ได้`); return; }
  if (id === null || id === undefined) return;
  panel = { id, page, ready: false, data };
  try { Web.focusView(id, true); } catch { /* ไม่เป็นไร */ }
  Events.emit("portkey:uiOpen", true);
  Web.on(id, "sc:ready", () => { if (!panel || panel.id !== id) return; panel.ready = true; try { Web.emit(id, "sc:dark", { on: dark }); } catch { /* ไม่เป็นไร */ } push(); });
  Web.on(id, "sc:close", () => closePanel(true));
  Web.on(id, "sc:gsnd", (raw) => { try { Events.emit("portkey:gsnd", typeof raw === "string" ? raw : JSON.stringify(raw || {})); } catch { /* ไม่มี Portkey_Effects */ } });   // v1.13.0 📍
  Web.on(id, "sc:act", (raw) => {
    const d = parse(raw); if (!d) return;
    if (d.op === "enroll") Events.emitServer("pkschool:enroll", { subject: String(d.subject || "").slice(0, 60) });
    if (d.op === "promote") Events.emitServer("pkschool:promote", {});
    if (d.op === "buy") Events.emitServer("pkschool:buy", { kind: cut(d.kind), key: cut(d.key), code: cut(d.code), price: Number(d.price) || 0 });
    if (d.op === "try") Events.emitServer("pkschool:try", choice(d));
    if (d.op === "untry") { endHandCam(); Events.emitServer("pkschool:untry", {}); }
    if (d.op === "quizStart") Events.emitServer("pkschool:quizStart", {});
    if (d.op === "quizDone") Events.emitServer("pkschool:quizDone", { answers: (Array.isArray(d.answers) ? d.answers : []).slice(0, 20).map((x) => Number(x) || 0) });
    if (d.op === "quizQuit") Events.emitServer("pkschool:quizQuit", {});
    if (d.op === "claim") Events.emitServer("pkschool:claim", {});
    if (d.op === "skins") Events.emitServer("pkschool:skins", {});
  });
}
function closePanel(tell) {
  if (!panel) return;
  const p = panel;
  panel = null;
  endHandCam();
  try { Web.focusView(p.id, false); } catch { /* ไม่เป็นไร */ }
  try { Web.destroyView(p.id); } catch { /* ปิดไปแล้ว */ }
  Events.emit("portkey:uiOpen", false);
  if (tell) { try { Events.emitServer("pkschool:close", {}); } catch { /* ไม่เป็นไร */ } }
}

// ---------------- ดูไม้จริงในมือ: กล้องซูมไปที่มือ ----------------
const cut = (v) => String(v || "").slice(0, 40);
const choice = (d) => ({ style: cut(d.style), styleColor: cut(d.styleColor), handle: cut(d.handle), handleColor: cut(d.handleColor) });
let handCam = false;
function startHandCam() {
  try {
    const me = LocalPlayer.getPosition(), w = LocalPlayer.getBonePosition("WandSocket");
    if (!me || !w || !Camera.capture()) return false;
    // วางกล้องด้านนอกของมือ หันเข้าหาตัว
    let dx = w.x - me.x, dy = w.y - me.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) { dx = 1; dy = 0; } else { dx /= len; dy /= len; }
    const position = { x: w.x + dx * 75, y: w.y + dy * 75, z: w.z + 12 };
    const rotation = { pitch: (Math.atan2(-12, 75) * 180) / Math.PI, yaw: (Math.atan2(-dy, -dx) * 180) / Math.PI, roll: 0 };
    Camera.clearLookAt();
    Camera.activate({ position, rotation }, { duration: handCam ? 0 : 0.6 });
    handCam = true;
    return true;
  } catch (e) { console.warn(`[${RES}] hand camera failed`, e); return false; }
}
function endHandCam() {
  if (!handCam) return;
  handCam = false;
  try { if (Camera.active) Camera.restore({ duration: 0.4 }); } catch { /* ไม่เป็นไร */ }
}
Events.on("pkschool:tried", (raw) => {
  const d = parse(raw); if (!d || !panel || panel.page !== "wand-shop") return;
  const cam = d.ok ? startHandCam() : false;
  try { Web.emit(panel.id, "sc:tried", { ok: !!d.ok, msg: d.ok ? (cam ? "" : "เปลี่ยนไม้ในมือแล้ว แต่ซูมกล้องไม่ได้") : String(d.msg || "") }); } catch { /* ไม่เป็นไร */ }
});
// แอดมินขอรหัสไม้ทั้งหมดที่เกมรู้จัก (สมุดภาคสนามของเกม หมวด WandStyle)
Events.on("pkschool:askids", () => {
  let ids = [], why = "";
  try {
    if (FieldGuide.ready && !FieldGuide.ready()) why = "สมุดภาคสนามของเกมยังไม่พร้อม";
    else ids = (FieldGuide.collections("WandStyle") || []).map((x) => String(x.id)).slice(0, 1500);
  } catch (e) { why = String((e && e.message) || e).slice(0, 50); }
  try { Events.emitServer("pkschool:wandids", { ids, why }); } catch { /* ไม่เป็นไร */ }
});
// แอดมิน /wandprobe: ไล่ดูทุกหมวดในสมุดภาคสนามของเกม หาไม้ที่ม็อดเพิ่มเข้ามา
const PROBE_CATS = ["WandStyle", "WandHandle", "WandHandles", "WandStyles", "Wand", "Wands", "CustomWandStyle", "WandFinish", "WandCore", "WandWood",
  "Gear", "Appearance", "Cosmetic", "Cosmetics", "Collections", "Collection", "Transfiguration", "Outfit", "Outfits", "Headwear", "Facewear",
  "Neckwear", "Handwear", "Back", "Cloak", "Cloaks", "Robes", "Broom", "Brooms", "Mount", "Mounts", "Beast", "Beasts", "Conjuration", "Conjurations"];
Events.on("pkschool:probe", () => {
  const out = { methods: [], cats: [], why: "" };
  try {
    out.methods = Object.keys(FieldGuide || {}).map(String).slice(0, 40);
    if (FieldGuide.ready && !FieldGuide.ready()) out.why = "สมุดภาคสนามของเกมยังไม่พร้อม";
    else {
      const names = PROBE_CATS.slice();
      for (const fn of ["categories", "collectionTypes", "types", "list"]) {
        try { if (typeof FieldGuide[fn] === "function") for (const x of FieldGuide[fn]() || []) { const n = String((x && (x.id || x.name)) || x); if (n && !names.includes(n)) names.push(n); } } catch { /* ไม่มี */ }
      }
      for (const name of names.slice(0, 80)) {
        let list = null;
        try { list = FieldGuide.collections(name); } catch { list = null; }
        if (!Array.isArray(list) || !list.length) continue;
        out.cats.push({ name, ids: list.map((x) => String((x && x.id) || x)).slice(0, 1500) });
      }
    }
  } catch (e) { out.why = String((e && e.message) || e).slice(0, 50); }
  try { Events.emitServer("pkschool:probe", out); } catch { /* ไม่เป็นไร */ }
});
Events.on("resourceStop", (name) => { if (name === RES) endHandCam(); });

// ---------------- ข้อความจากเซิร์ฟ ----------------
Events.on("pkschool:spots", (raw) => {
  const d = parse(raw); if (!d) return;
  spots = (Array.isArray(d.spots) ? d.spots : []).filter((s) => s && Number.isFinite(Number(s.x)))
    .map((s) => ({ id: String(s.id), x: Number(s.x), y: Number(s.y), z: Number(s.z), r: Number(s.r) || 200, label: String(s.label || "") }));
  if (d.key) keyName = String(d.key);
});
Events.on("pkschool:open", (raw) => { const d = parse(raw); if (d && d.mode) openPanel(d); });
// ไม้เลือกเจ้าของ: คำถามจากเซิร์ฟ / รับไม้แล้ว = ปิดหน้า + แจ้งบนจอ
Events.on("pkschool:quiz", (raw) => { const d = parse(raw); if (d && panel && panel.ready && panel.page === "wand-quiz") { try { Web.emit(panel.id, "sc:quiz", d); } catch { /* ไม่เป็นไร */ } } });
Events.on("pkschool:done", (raw) => { const d = parse(raw); closePanel(false); if (d && d.msg) notify(String(d.msg), d.ok); });
Events.on("pkschool:msg", (raw) => {
  const d = parse(raw); if (!d || !d.msg) return;
  if (panel && panel.ready) { try { Web.emit(panel.id, "sc:msg", d); } catch { /* ไม่เป็นไร */ } return; }
  notify(d.msg, d.ok);
});
