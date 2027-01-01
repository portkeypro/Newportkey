// =====================================================================
// Portkey_Shop (ฝั่งผู้เล่น)  v1.11.0 (หน้าตลาดกลาง) · v1.4.0 (ป้ายกดเปิดร้านเป็นกระดาษกลางล่างจอ: ปุ่ม E + ชื่อร้าน)
// ปุ่มเปิดร้าน / หน้าร้าน (ซื้อ-ขาย) / แผงเล็กตอนวางร้าน
// แสดงผลอย่างเดียว ทุกการตัดสินใจส่งไปให้เซิร์ฟเวอร์ตรวจ
// =====================================================================

const RES = "Portkey_Shop";
const UI = (page) => `fw://resources/${RES}/ui/${page}.html`;

let me = null;              // { key, shops, shopRangeCm }
let view = null;            // { id, data } หน้าร้านที่เปิดอยู่
let otherUi = false;        // หน้าต่างอื่นเปิดอยู่ (กระเป๋า / เมนู ADMIN / ฯลฯ)

function parse(p) {
  if (typeof p !== "string") return p;
  try { return JSON.parse(p); } catch { return null; }
}
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
Events.on("portkey:uiOpen", (open) => { if (!view) otherUi = !!open && open !== "false"; });
Events.on("portkey:adminOpen", (open) => { otherUi = !!open && open !== "false"; });

// ---------------------------------------------------------------------
// หน้าร้าน
// ---------------------------------------------------------------------
function closeView(tellServer = true) {
  if (!view) return;
  try { Web.destroyView(view.id); } catch { /* ปิดไปแล้ว */ }
  view = null;
  Events.emit("portkey:uiOpen", false);
  Events.emit("portkey:shopOpen", false);
  if (tellServer) Events.emitServer("pkshop:closed", {});
}
// โหมดมืดของตัวละคร (/ondark /offdark ใน sixski-hud)
let dark = false;
Events.on("portkey:dark", (raw) => { dark = raw === true || raw === "true"; if (view) Web.emit(view.id, "pk:dark", { on: dark }); });
try { Events.emit("portkey:darkWho", "1"); } catch { /* ไม่เป็นไร */ }
function openView(data, page = "shop") {
  if (view && view.page !== page) closeView(false);   // v1.11.0 คนละหน้า (ร้าน / ตลาดกลาง) = ปิดแล้วเปิดใหม่
  if (view) {
    view.data = data; Web.emit(view.id, "pk:data", data); return;
  }
  let id;
  try { id = Web.createView(UI(page), { focus: true, zIndex: 120 }); } catch (e) {
    notify(`[Portkey_Shop] เปิดหน้าร้านไม่ได้: ${e && e.message ? e.message : e}`);
    return;
  }
  view = { id, data, page };
  Events.emit("portkey:uiOpen", true);
  Events.emit("portkey:shopOpen", true);   // Portkey_Bag ไม่เปิดกระเป๋าซ้อนหน้าร้าน
  Web.on(id, "pk:ready", () => {
    if (!view || view.id !== id) return;
    Web.emit(id, "pk:dark", { on: dark });
    Web.emit(id, "pk:boot", { closeKey: "" });
    Web.emit(id, "pk:data", view.data);
  });
  Web.on(id, "pk:close", () => closeView(true));
  for (const ev of ["buy", "sell", "sellAll"]) Web.on(id, `pk:${ev}`, (payload) => {
    const d = parse(payload) || {};
    Events.emitServer(`pkshop:${ev}`, d);
  });
  Web.on(id, "pk:mk", (payload) => { if (view && view.page === "market") Events.emitServer("pkshop:mk", parse(payload) || {}); });   // v1.11.0 ตลาดกลาง
}
Events.on("pkshop:ui", (raw) => { const d = parse(raw); if (d && d.data) openView(d.data); });
// v1.11.0 ตลาดกลาง · upd = อัปเดตหน้าที่เปิดอยู่ (ปิดไปแล้ว = ไม่เปิดเอง)
Events.on("pkshop:market", (raw) => { const d = parse(raw); if (d && d.data && (!d.upd || (view && view.page === "market"))) openView(d.data, "market"); });
Events.on("pkshop:close", () => { if (view) closeView(false); });
Events.on("pkshop:msg", (raw) => {
  const d = parse(raw); if (!d) return;
  if (view) Web.emit(view.id, "pk:msg", d); else notify(d.msg, d.ok);
});
Events.on("pkshop:alert", (raw) => {
  const d = parse(raw); if (!d) return;
  if (view) Web.emit(view.id, "pk:alert", d); else notify(`${d.title}: ${d.text}`);
});

// ---------------------------------------------------------------------
// หน้าเว็บใสทั้งจอ (ไม่รับเมาส์/คีย์บอร์ด): กระดาษ "E ชื่อร้าน" กลางล่างจอ และแผงตอนวางร้าน
// ---------------------------------------------------------------------
let signView = null;
let signReady = false;
let signTimer = null;

function ensureSignView() {
  if (signView !== null) return;
  try {
    signView = Web.createView(UI("signs"), { focus: false, zIndex: 5 });
  } catch (e) { console.warn(`[${RES}] สร้างหน้าป้ายไม่ได้`, e); signView = null; return; }
  Web.on(signView, "signs:ready", () => { signReady = true; promptSent = null; sendBuildPanel(); });
  signTimer = setInterval(signFrame, 200);
}

// กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
let hudHid = false;
Events.on("portkey:hudHide", (raw) => {
  const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
  for (const v of [signView]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
});
// v1.4.0 ป้ายกดเปิดร้าน (กระดาษกลางล่างจอ): ส่งเฉพาะตอนเปลี่ยน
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
let promptSent = null;
function sendPrompt() {
  const s = !view && !otherUi && !buildPanel.on ? nearestShop() : null;
  const hub = fpShow(s ? { id: "Portkey_Shop.shop", x: s.x, y: s.y, z: s.z, d: s.dist, name: s.name || "ร้านค้า", key: me && me.key, text: "{ชื่อ}", zCm: 100 } : null);
  const name = s && !hub ? String(s.name || "ร้านค้า") : "";
  const k = String((me && me.key) || "e");
  const sig = `${k}|${name}`;
  if (sig === promptSent) return;
  promptSent = sig;
  Web.emit(signView, "signs:prompt", { key: k, name });
}
function signFrame() {
  if (signView === null || !signReady) return;
  try { sendPrompt(); } catch { /* ไม่เป็นไร */ }
}

// ---------------------------------------------------------------------
// โหมดวางร้านในโลก: ผูกปุ่มเฉพาะตอนแอดมินกำลังวาง + แผงเล็กมุมขวาจอ
// (แผงวาดในหน้าป้าย ซึ่งไม่รับเมาส์/คีย์บอร์ด เกมจึงยังเดินได้)
// ---------------------------------------------------------------------
const buildBound = [];
function buildUnbind() { for (const [k, h] of buildBound) { try { Key.unbind(k, "down", h); } catch { /* ไม่เป็นไร */ } } buildBound.length = 0; }
let buildPanel = { on: false };
// v1.9.0 แผงซ้ายของแจ้งเตือนกลาง (ธีมเดียวกับเมนูแอดมิน) · ไม่มี = แผงเดิม
const KEY_TH = (k) => { try { return String(Key.getLabel(k) || k).toUpperCase(); } catch { return String(k).toUpperCase(); } };
function buildNote() {
  const b = buildPanel, k = b.keys || {}, move = b.mode === "move";
  return note({ ev: "panel", d: b.on ? { head: move ? "กำลังย้ายร้าน" : "กำลังสร้างร้าน", name: b.name, note: "เงา NPC อยู่ตรงหน้า เดินไปจุดที่ต้องการ",
    rows: [[["W", "A", "S", "D"], "เดิน"], [[KEY_TH(k.rotL || "num4"), KEY_TH(k.rotR || "num6")], "หมุน NPC"], [[KEY_TH(k.add || "num0")], move ? "ย้ายมาตรงเงา" : "วางร้านตรงเงา"], [[KEY_TH(b.menuKey)], "ยกเลิก"]] } : { off: true } });
}
let panelShown = false;
function sendBuildPanel() { if (buildPanel.on || panelShown) { panelShown = buildPanel.on; if (buildNote()) return; } if (signView !== null && signReady) Web.emit(signView, "signs:build", buildPanel); }
Events.on("pkshop:build", (raw) => {
  const d = parse(raw) || {};
  buildUnbind();
  buildPanel = d.on ? { on: true, mode: d.mode || "create", name: d.name || "", keys: d.keys || {}, menuKey: d.menuKey || "home" } : { on: false };
  ensureSignView();
  sendBuildPanel();
  if (!d.on) return;
  const k = d.keys || {};
  const add = (key, op) => { key = String(key || "").toLowerCase(); if (!key) return; const h = () => Events.emitServer("pkshop:buildOp", { op }); try { Key.bind(key, h); buildBound.push([key, h]); } catch (e) { console.warn(`[${RES}] bind ${key} failed`, e); } };
  add(k.add || "num0", "add"); add(k.rotL || "num4", "rotL"); add(k.rotR || "num6", "rotR");
});

// ---------------------------------------------------------------------
// ปุ่มเปิดร้าน (ค่าเริ่มต้น E) ใช้ได้เมื่อยืนใกล้ร้าน และไม่มีหน้าต่างอื่นเปิดอยู่
// ---------------------------------------------------------------------
function nearestShop() {
  if (!me || !me.shops) return null;
  let pos = null;
  try { pos = LocalPlayer.getPosition(); } catch { return null; }
  if (!pos) return null;
  let best = null, bestD = Infinity;
  for (const s of me.shops) {
    const d = Math.hypot(s.x - pos.x, s.y - pos.y, s.z - pos.z);
    if (d < bestD) { best = s; bestD = d; }
  }
  return bestD <= (me.shopRangeCm || 400) ? { ...best, dist: bestD } : null;
}
const onShop = () => { if (view || otherUi) return; const s = nearestShop(); if (s) Events.emitServer("pkshop:open", { id: s.id }); };
Events.on("portkey:fPress", (id) => { if (id === "Portkey_Shop.shop") onShop(); });
let boundKey = "", boundFn = null;
function bindKey(key) {
  key = String(key || "e").toLowerCase();
  if (key === boundKey) return;
  if (boundKey) { try { Key.unbind(boundKey, "down", boundFn); } catch { /* ไม่เป็นไร */ } }
  boundKey = key; boundFn = () => { if (!fpHub()) onShop(); };
  try { Key.bind(key, boundFn); } catch (e) { console.warn(`[${RES}] bind ${key} failed`, e); boundKey = ""; }
}

Events.on("pkshop:me", (raw) => {
  const d = parse(raw);
  if (!d) return;
  me = d;
  bindKey(d.key);
  ensureSignView();
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
bindKey("e");
let helloTries = 0;
const helloTimer = setInterval(() => {
  if (me || helloTries++ > 20) return clearInterval(helloTimer);
  Events.emitServer("pkshop:hello", {});
}, 3000);
Events.emitServer("pkshop:hello", {});

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  clearInterval(helloTimer);
  if (signTimer !== null) clearInterval(signTimer);
  if (signView !== null) { try { Web.destroyView(signView); } catch { /* ไม่เป็นไร */ } signView = null; }
  closeView(false);
  buildUnbind();
  if (boundKey) { try { Key.unbind(boundKey, "down", boundFn); } catch { /* ไม่เป็นไร */ } }
});
