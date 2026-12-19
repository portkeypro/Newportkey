// =====================================================================
// Portkey_Bag (ฝั่งผู้เล่น)
// กระเป๋า / ร้านค้า / ช่องลัด / ป้ายภาษาไทยเหนือหัว NPC / ท่าทางของคำสั่งคลิกขวา
// แสดงผลอย่างเดียว ทุกการตัดสินใจส่งไปให้เซิร์ฟเวอร์ตรวจ
// =====================================================================

const RES = "Portkey_Bag";
const UI = (page) => `fw://resources/${RES}/ui/${page}.html`;

let me = null;              // { keys, shops, shopRangeCm, openAnim }
let view = null;            // { name, id, data }
let adminOpen = false;      // เมนู F6 ของ Portkey_Admin เปิดอยู่
let animating = false;
let animTimer = null;
const bound = [];           // [key, handler]

function parse(p) {
  if (typeof p !== "string") return p;
  try { return JSON.parse(p); } catch { return null; }
}
function notify(text) { try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
Events.on("portkey:adminOpen", (open) => { adminOpen = !!open; });

// ---------------------------------------------------------------------
// ท่ากิน/ดื่ม (playClip คนอื่นเห็นด้วย)
// ---------------------------------------------------------------------
function stopAnim() {
  if (animTimer !== null) { clearTimeout(animTimer); animTimer = null; }
  if (!animating) return;
  animating = false;
  try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ }
  try { LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ }
}
function playAnim(clips, seconds, keep) {   // v1.9.0 keep = ค้างท่าไว้จนกว่าจะสั่งหยุด (ไล่ดูในจอเกม)
  stopAnim();
  if (!clips || !clips.length) return;
  setTimeout(() => {
    let played = "";
    for (const clip of clips) {
      try { if (LocalPlayer.playClip(clip, { loop: true })) { played = clip; break; } } catch { /* ลองท่าถัดไป */ }
    }
    if (!played) { console.warn(`[${RES}] cannot play: ${clips.join(", ")}`); return; }
    animating = true;
    try { LocalPlayer.stopPlayerInput(); } catch { /* ไม่เป็นไร */ }  // หยุดเดินระหว่างกิน ไม่งั้นท่าเดินทับท่ากิน
    if (!keep) animTimer = setTimeout(stopAnim, Math.max(0.5, Math.min(30, Number(seconds) || 3)) * 1000);
  }, 250);
}
Events.on("pkbag:used", (raw) => {
  const d = parse(raw) || {};
  if (d.close !== false) closeView(false);    // คำสั่งที่ติ๊ก "ปิดกระเป๋าหลังใช้"
  notify(`${d.cmd || "ใช้"} ${d.label || "ไอเท็ม"}`);
  playAnim(d.clips, d.seconds);
});
// ลองเล่นท่าจากเมนูแอดมิน (คลัง / ตั้งค่าคำสั่ง)
Events.on("pkbag:preview", (raw) => { const d = parse(raw) || {}; playAnim(d.clips, d.seconds, !!d.keep); });
// v1.9.0 ไล่ดูในจอเกม: ← ก่อนหน้า · → ถัดไป · ↑ ค้นหา (ชื่อปุ่มลองหลายแบบ เหมือน Portkey_Fish)
const BROWSE_KEYS = { prev: ["left", "arrowleft"], next: ["right", "arrowright"], search: ["up", "arrowup"] };
const browseBound = [];
function browseUnbind() { for (const [k, h] of browseBound) { try { Key.unbind(k, "down", h); } catch { /* ไม่เป็นไร */ } } browseBound.length = 0; }
Events.on("pkbag:browse", (raw) => {
  const d = parse(raw) || {};
  browseUnbind();
  if (!d.on) return;
  for (const [op, names] of Object.entries(BROWSE_KEYS)) {
    const h = () => Events.emitServer("pkbag:browseOp", { op });
    for (const k of names) { try { Key.bind(k, "down", h); browseBound.push([k, h]); break; } catch { /* ลองชื่อถัดไป */ } }
  }
});
Events.on("pkbag:previewStop", () => stopAnim());
// ผล "ข้อความแบบป๊อปอัป" ของคำสั่งคลิกขวา
Events.on("pkbag:popup", (raw) => { const d = parse(raw) || {}; if (d.text) notify(d.text); });

// ---------------------------------------------------------------------
// หน้าต่าง (กระเป๋า / ร้าน) เปิดได้ทีละหน้า
// ---------------------------------------------------------------------
const UI_EVENTS = { bag: ["use", "drop", "give", "fav", "hot", "nearby", "giveMoney", "move"], shop: ["buy", "sell"] };

let bagPos = null;   // ตำแหน่งกระเป๋าที่ลากไว้ (null = กลางจอ)
function setUiOpen(open) { Events.emit("portkey:uiOpen", open); }
function closeView(tellServer = true) {
  if (!view) return;
  try { Web.destroyView(view.id); } catch { /* ปิดไปแล้ว */ }
  view = null;
  setUiOpen(false);
  if (tellServer) Events.emitServer("pkbag:closed", {});
}
function openView(name, data) {
  if (view && view.name === name) { view.data = data; Web.emit(view.id, "pk:data", data); return; }
  closeView(false);
  let id;
  try { id = Web.createView(UI(name), { focus: true, zIndex: 120 }); } catch (e) {
    notify(`[Portkey_Bag] เปิดหน้าต่างไม่ได้: ${e && e.message ? e.message : e}`);
    return;
  }
  view = { name, id, data };
  setUiOpen(true);
  Web.on(id, "pk:ready", () => {
    if (!view || view.id !== id) return;
    Web.emit(id, "pk:boot", { closeKey: name === "bag" && me ? me.keys.bag : "", openAnim: !me || me.openAnim !== false, pos: name === "bag" ? bagPos : null });
    Web.emit(id, "pk:data", view.data);
  });
  Web.on(id, "pk:close", () => closeView(true));
  // จำตำแหน่งกระเป๋าไว้ระหว่างเล่น (ใช้เมื่อ F6 ตั้งเป็น "จำจนออกเกม")
  Web.on(id, "pk:pos", (p) => { bagPos = p && typeof p.x === "number" && typeof p.y === "number" ? { x: p.x, y: p.y } : null; });
  for (const ev of UI_EVENTS[name] || []) {
    Web.on(id, `pk:${ev}`, (payload) => Events.emitServer(`pkbag:${ev}`, payload && typeof payload === "object" ? payload : {}));
  }
}
Events.on("pkbag:ui", (raw) => { const d = parse(raw); if (d && d.view) { stopAnim(); openView(d.view, d.data); } });
Events.on("pkbag:close", () => closeView(false));
Events.on("pkbag:msg", (raw) => {
  const d = parse(raw); if (!d) return;
  if (view) Web.emit(view.id, "pk:msg", d); else notify(d.msg);
});
// v1.7.0 รายชื่อคนที่ยืนใกล้ (สำหรับหน้าต่างให้เงิน / ให้ของ)
Events.on("pkbag:nearby", (raw) => { const d = parse(raw); if (d && view) Web.emit(view.id, "pk:nearby", d); });
Events.on("pkbag:alert", (raw) => {
  const d = parse(raw); if (!d) return;
  if (view) Web.emit(view.id, "pk:alert", d); else notify(`${d.title}: ${d.text}`);
});

// ป้ายภาษาไทยเหนือหัว NPC: หน้าเว็บใสทั้งจอ (ไม่รับเมาส์/คีย์บอร์ด)
// ทุกเฟรมแปลงตำแหน่ง NPC ในโลกเป็นตำแหน่งบนจอจากกล้อง แล้วส่งให้หน้าเว็บวาด
// ---------------------------------------------------------------------
const SIGN_MAX_CM = 2500;      // มองเห็นป้ายได้ไกลสุด 25 ม.
const SIGN_FADE_CM = 1800;     // เริ่มจางที่ 18 ม.
const HEAD_CM = 100;           // ความสูงจากจุดกลางตัว NPC ถึงเหนือหัว
let signView = null;
let signReady = false;
let signTimer = null;
const signSeen = {};           // id -> { visible, t } ผลตรวจกำแพงล่าสุด

function sendSignDefs() {
  if (signView === null || !signReady) return;
  Web.emit(signView, "signs:defs", { key: (me && me.keys && me.keys.shop) || "e", shops: (me && me.shops) || [] });
}
function ensureSignView() {
  if (signView !== null) return;
  try {
    signView = Web.createView(UI("signs"), { focus: false, zIndex: 5 });
  } catch (e) { console.warn(`[${RES}] สร้างหน้าป้ายไม่ได้`, e); signView = null; return; }
  Web.on(signView, "signs:ready", () => { signReady = true; sendSignDefs(); sendBuildPanel(); });
  signTimer = setInterval(signFrame, 33);
}

function signFrame() {
  if (signView === null || !signReady) return;
  const out = [];
  let view = null, me3 = null;
  try { view = Camera.capture(); } catch { view = null; }
  try { me3 = LocalPlayer.getPosition(); } catch { me3 = null; }
  if (view && view.position && view.rotation && me && me.shops && me.shops.length && !viewIsOpen()) {
    const cam = view.position;
    const fovDeg = (view.lens && view.lens.fov) || 90;
    const RAD = Math.PI / 180;
    const yaw = view.rotation.yaw * RAD, pitch = view.rotation.pitch * RAD;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const fwd = { x: cp * cy, y: cp * sy, z: sp };
    const right = { x: -sy, y: cy, z: 0 };
    const up = { x: -sp * cy, y: -sp * sy, z: cp };
    let W = 1920, H = 1080;
    try { const sz = Web.getScreenSize(); if (sz && sz.width) { W = sz.width; H = sz.height; } } catch { /* ใช้ค่าเริ่มต้น */ }
    const focal = (W / 2) / Math.tan((fovDeg * RAD) / 2);
    const now = Date.now();
    for (const s of me.shops) {
      if (!s.sign) continue;
      const p = { x: s.x, y: s.y, z: s.z + HEAD_CM + (s.sign.height || 0) };
      const d = { x: p.x - cam.x, y: p.y - cam.y, z: p.z - cam.z };
      const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z;
      if (depth < 30) continue;                                   // อยู่หลังกล้อง
      const dist = Math.hypot(d.x, d.y, d.z);
      const maxCm = Number(me.signRangeCm) || SIGN_MAX_CM, fadeCm = maxCm * (Number.isFinite(Number(me.signFadePct)) ? Number(me.signFadePct) : 72) / 100;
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
function viewIsOpen() { return !!view || adminOpen; }

// ---------------------------------------------------------------------
// โหมดวางร้านในโลก (v1.3.0): ผูกปุ่มเฉพาะตอนแอดมินกำลังวาง
// ---------------------------------------------------------------------
const buildBound = [];
function buildUnbind() { for (const [k, h] of buildBound) { try { Key.unbind(k, "down", h); } catch { /* ไม่เป็นไร */ } } buildBound.length = 0; }
// v2.0.1 แผงเล็กมุมขวาจอระหว่างวางร้าน (วาดในหน้าป้าย ซึ่งไม่รับเมาส์/คีย์บอร์ด เกมจึงยังเดินได้)
let buildPanel = { on: false };
function sendBuildPanel() { if (signView !== null && signReady) Web.emit(signView, "signs:build", buildPanel); }
Events.on("pkbag:build", (raw) => {
  const d = parse(raw) || {};
  buildUnbind();
  buildPanel = d.on ? { on: true, mode: d.mode || "create", name: d.name || "", keys: d.keys || {}, menuKey: d.menuKey || "home" } : { on: false };
  ensureSignView();
  sendBuildPanel();
  if (!d.on) return;
  const k = d.keys || {};
  const add = (key, op) => { key = String(key || "").toLowerCase(); if (!key) return; const h = () => Events.emitServer("pkbag:buildOp", { op }); try { Key.bind(key, h); buildBound.push([key, h]); } catch (e) { console.warn(`[${RES}] bind ${key} failed`, e); } };
  add(k.add || "num0", "add"); add(k.rotL || "num4", "rotL"); add(k.rotR || "num6", "rotR");
});

// ---------------------------------------------------------------------
// ปุ่มลัด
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
const canAct = () => !view && !adminOpen;
const onBag = () => { if (canAct()) Events.emitServer("pkbag:open", {}); };
const onShop = () => { if (!canAct()) return; const s = nearestShop(); if (s) Events.emitServer("pkbag:shop", { id: s.id }); };
const onHot = (i) => () => { if (canAct() && !animating) Events.emitServer("pkbag:useHot", { slot: i }); };

function bindKeys(keys) {
  for (const [k, h] of bound) { try { Key.unbind(k, "down", h); } catch { /* ไม่เป็นไร */ } }
  bound.length = 0;
  const add = (k, h) => {
    k = String(k || "").toLowerCase();
    if (!k) return;
    try { Key.bind(k, h); bound.push([k, h]); } catch (e) { console.warn(`[${RES}] bind ${k} failed`, e); }
  };
  add(keys.bag, onBag);
  add(keys.shop, onShop);
  (keys.hot || []).forEach((k, i) => add(k, onHot(i)));
}

Events.on("pkbag:me", (raw) => {
  const d = parse(raw);
  if (!d) return;
  const keysChanged = !me || JSON.stringify(me.keys) !== JSON.stringify(d.keys);
  me = d;
  if (keysChanged) bindKeys(d.keys);
  ensureSignView();
  sendSignDefs();
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
bindKeys({ bag: "f5", shop: "e", hot: ["numpad1", "numpad2", "numpad3", "numpad4", "numpad5"] });
let helloTries = 0;
const helloTimer = setInterval(() => {
  if (me || helloTries++ > 20) return clearInterval(helloTimer);
  Events.emitServer("pkbag:hello", {});
}, 3000);
Events.emitServer("pkbag:hello", {});

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  clearInterval(helloTimer);
  if (signTimer !== null) clearInterval(signTimer);
  if (signView !== null) { try { Web.destroyView(signView); } catch { /* ไม่เป็นไร */ } signView = null; }
  closeView(false);
  stopAnim();
  buildUnbind();
});
