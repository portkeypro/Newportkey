// =====================================================================
// Portkey_Shop (ฝั่งผู้เล่น)  v1.4.0 (ป้ายกดเปิดร้านเป็นกระดาษกลางล่างจอ: ปุ่ม E + ชื่อร้าน)
// ป้ายภาษาไทยเหนือหัว NPC / ปุ่มเปิดร้าน / หน้าร้าน (ซื้อ-ขาย) / แผงเล็กตอนวางร้าน
// แสดงผลอย่างเดียว ทุกการตัดสินใจส่งไปให้เซิร์ฟเวอร์ตรวจ
// =====================================================================

const RES = "Portkey_Shop";
const UI = (page) => `fw://resources/${RES}/ui/${page}.html`;

let me = null;              // { key, shops, shopRangeCm, signRangeCm, signFadePct }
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
function openView(data) {
  if (view) { view.data = data; Web.emit(view.id, "pk:data", data); return; }
  let id;
  try { id = Web.createView(UI("shop"), { focus: true, zIndex: 120 }); } catch (e) {
    notify(`[Portkey_Shop] เปิดหน้าร้านไม่ได้: ${e && e.message ? e.message : e}`);
    return;
  }
  view = { id, data };
  Events.emit("portkey:uiOpen", true);
  Events.emit("portkey:shopOpen", true);   // Portkey_Bag ไม่เปิดกระเป๋าซ้อนหน้าร้าน
  Web.on(id, "pk:ready", () => {
    if (!view || view.id !== id) return;
    Web.emit(id, "pk:dark", { on: dark });
    Web.emit(id, "pk:boot", { closeKey: "" });
    Web.emit(id, "pk:data", view.data);
  });
  Web.on(id, "pk:close", () => closeView(true));
  for (const ev of ["buy", "sell"]) Web.on(id, `pk:${ev}`, (payload) => Events.emitServer(`pkshop:${ev}`, parse(payload) || {}));
}
Events.on("pkshop:ui", (raw) => { const d = parse(raw); if (d && d.data) openView(d.data); });
Events.on("pkshop:close", () => closeView(false));
Events.on("pkshop:msg", (raw) => {
  const d = parse(raw); if (!d) return;
  if (view) Web.emit(view.id, "pk:msg", d); else notify(d.msg, d.ok);
});
Events.on("pkshop:alert", (raw) => {
  const d = parse(raw); if (!d) return;
  if (view) Web.emit(view.id, "pk:alert", d); else notify(`${d.title}: ${d.text}`);
});

// ---------------------------------------------------------------------
// ป้ายภาษาไทยเหนือหัว NPC: หน้าเว็บใสทั้งจอ (ไม่รับเมาส์/คีย์บอร์ด)
// ทุกเฟรมแปลงตำแหน่ง NPC ในโลกเป็นตำแหน่งบนจอจากกล้อง แล้วส่งให้หน้าเว็บวาด
// ---------------------------------------------------------------------
const SIGN_MAX_CM = 2500;      // มองเห็นป้ายได้ไกลสุด 25 ม.
const HEAD_CM = 100;           // ความสูงจากจุดกลางตัว NPC ถึงเหนือหัว
let signView = null;
let signReady = false;
let signTimer = null;
const signSeen = {};           // id -> { visible, t } ผลตรวจกำแพงล่าสุด

function sendSignDefs() {
  if (signView === null || !signReady) return;
  Web.emit(signView, "signs:defs", { key: (me && me.key) || "e", shops: (me && me.shops) || [] });
}
function ensureSignView() {
  if (signView !== null) return;
  try {
    signView = Web.createView(UI("signs"), { focus: false, zIndex: 5 });
  } catch (e) { console.warn(`[${RES}] สร้างหน้าป้ายไม่ได้`, e); signView = null; return; }
  Web.on(signView, "signs:ready", () => { signReady = true; promptSent = null; sendSignDefs(); sendBuildPanel(); });
  signTimer = setInterval(signFrame, 33);
}

// กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
let hudHid = false;
Events.on("portkey:hudHide", (raw) => {
  const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
  for (const v of [signView]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
});
// v1.4.0 ป้ายกดเปิดร้าน (กระดาษกลางล่างจอ): ส่งเฉพาะตอนเปลี่ยน
let promptSent = null;
function sendPrompt() {
  const s = !view && !otherUi && !buildPanel.on ? nearestShop() : null;
  const name = s ? String(s.name || "ร้านค้า") : "";
  const k = String((me && me.key) || "e");
  const sig = `${k}|${name}`;
  if (sig === promptSent) return;
  promptSent = sig;
  Web.emit(signView, "signs:prompt", { key: k, name });
}
function signFrame() {
  if (signView === null || !signReady) return;
  try { sendPrompt(); } catch { /* ไม่เป็นไร */ }
  const out = [];
  let cam0 = null, me3 = null;
  try { cam0 = Camera.capture(); } catch { cam0 = null; }
  try { me3 = LocalPlayer.getPosition(); } catch { me3 = null; }
  if (cam0 && cam0.position && cam0.rotation && me && me.shops && me.shops.length && !view && !otherUi) {
    const cam = cam0.position;
    const fovDeg = (cam0.lens && cam0.lens.fov) || 90;
    const RAD = Math.PI / 180;
    const yaw = cam0.rotation.yaw * RAD, pitch = cam0.rotation.pitch * RAD;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const fwd = { x: cp * cy, y: cp * sy, z: sp };
    const right = { x: -sy, y: cy, z: 0 };
    const up = { x: -sp * cy, y: -sp * sy, z: cp };
    let W = 1920, H = 1080;
    try { const sz = Web.getScreenSize(); if (sz && sz.width) { W = sz.width; H = sz.height; } } catch { /* ใช้ค่าเริ่มต้น */ }
    const focal = (W / 2) / Math.tan((fovDeg * RAD) / 2);
    const now = Date.now();
    const maxCm = Number(me.signRangeCm) || SIGN_MAX_CM, fadeCm = maxCm * (Number.isFinite(Number(me.signFadePct)) ? Number(me.signFadePct) : 72) / 100;
    for (const s of me.shops) {
      if (!s.sign) continue;
      const p = { x: s.x, y: s.y, z: s.z + HEAD_CM + (s.sign.height || 0) };
      const d = { x: p.x - cam.x, y: p.y - cam.y, z: p.z - cam.z };
      const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z;
      if (depth < 30) continue;                                   // อยู่หลังกล้อง
      const dist = Math.hypot(d.x, d.y, d.z);
      if (dist > maxCm) continue;
      const sx = W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth;
      const sy2 = H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth;
      if (sx < -300 || sx > W + 300 || sy2 < -200 || sy2 > H + 200) continue;
      // ตรวจกำแพงบังทุก 0.25 วิ (ทะลุตัวละคร ชนเฉพาะฉาก)
      const seen = signSeen[s.id] || (signSeen[s.id] = { visible: true, t: 0 });
      if (now - seen.t > 250) {
        seen.t = now;
        try {
          const hit = World.lineTrace(cam, p, { objectTypes: ["worldStatic"] });
          seen.visible = !hit || hit.distance >= dist - 60;
        } catch { seen.visible = true; }
      }
      if (!seen.visible) continue;
      const near = me3 ? Math.hypot(s.x - me3.x, s.y - me3.y, s.z - me3.z) <= (me.shopRangeCm || 400) : false;
      const scale = Math.max(0.45, Math.min(1.15, 1.25 - dist / 2200));
      const alpha = dist > fadeCm && maxCm > fadeCm ? Math.max(0, 1 - (dist - fadeCm) / (maxCm - fadeCm)) : 1;
      out.push({ id: s.id, x: sx / W, y: sy2 / H, s: scale, a: alpha, near });
    }
  }
  Web.emit(signView, "signs:frame", out);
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
  return bestD <= (me.shopRangeCm || 400) ? best : null;
}
const onShop = () => { if (view || otherUi) return; const s = nearestShop(); if (s) Events.emitServer("pkshop:open", { id: s.id }); };
let boundKey = "", boundFn = null;
function bindKey(key) {
  key = String(key || "e").toLowerCase();
  if (key === boundKey) return;
  if (boundKey) { try { Key.unbind(boundKey, "down", boundFn); } catch { /* ไม่เป็นไร */ } }
  boundKey = key; boundFn = onShop;
  try { Key.bind(key, boundFn); } catch (e) { console.warn(`[${RES}] bind ${key} failed`, e); boundKey = ""; }
}

Events.on("pkshop:me", (raw) => {
  const d = parse(raw);
  if (!d) return;
  me = d;
  bindKey(d.key);
  ensureSignView();
  sendSignDefs();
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
