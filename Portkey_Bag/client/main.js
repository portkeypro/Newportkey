// =====================================================================
// Portkey_Bag (ฝั่งผู้เล่น)
// กระเป๋า / ช่องลัด / ท่าทางของคำสั่งคลิกขวา (ร้านค้า + ป้ายเหนือหัว NPC อยู่ที่ Portkey_Shop ตั้งแต่ v2.1.0)
// แสดงผลอย่างเดียว ทุกการตัดสินใจส่งไปให้เซิร์ฟเวอร์ตรวจ
// =====================================================================

const RES = "Portkey_Bag";
const UI = (page) => `fw://resources/${RES}/ui/${page}.html`;

let me = null;              // { keys: { bag, hot }, openAnim }
let view = null;            // { name, id, data }
let adminOpen = false;      // เมนู F6 ของ Portkey_Admin เปิดอยู่
let animating = false;
let animTimer = null;
const bound = [];           // [key, handler]

function parse(p) {
  if (typeof p !== "string") return p;
  try { return JSON.parse(p); } catch { return null; }
}
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
Events.on("portkey:adminOpen", (open) => { adminOpen = !!open; });
let shopOpen = false;       // v2.1.0 หน้าร้านของ Portkey_Shop เปิดอยู่ (ไม่เปิดกระเป๋าซ้อน)
Events.on("portkey:shopOpen", (open) => { shopOpen = !!open && open !== "false"; });

// ---------------------------------------------------------------------
// ท่ากิน/ดื่ม (playClip คนอื่นเห็นด้วย)
// ---------------------------------------------------------------------
function stopAnim() {
  if (animTimer !== null) { clearTimeout(animTimer); animTimer = null; }
  if (!animating) return;
  animating = false;
  try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ }
  if (!cam.on) { try { LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ } }
  if (hold) setTimeout(holdPose, 150);   // v2.10.0 ท่าอื่นจบ = กลับไปท่าถือ
}
// ---------------------------------------------------------------------
// v2.10.0 ถือของค้าง: ของติดมือ เดินได้ · กด X เลิกถือ · ป้ายเล็กกลางล่างจอ
// v2.25.0 ท่าถือเล่นเฉพาะช่วงบน แขนค้างไว้ตลอดตอนเดิน/วิ่ง · เล่นแบบนี้ไม่ได้ = แบบเดิม (v2.10.2 หยุดท่าตอนกดเดิน)
// ---------------------------------------------------------------------
let hold = null;            // { label, icon, image, clips }
let holdView = null;
let holdPosed = false;      // v2.10.2 กำลังเล่นท่าถืออยู่ (ท่าทั้งตัว = ตัวเกมล็อกไม่ให้เดิน)
let holdStill = 0, holdTimer = null;
let holdUpper = false, holdCast = null;   // v2.25.0 ท่าช่วงบน · ตัวจับเวลากลับท่าถือหลังร่ายเวท
function holdPose() {
  if (!hold || animating) return;
  for (const clip of hold.clips || []) {
    try { if (LocalPlayer.playClip(clip, hold.still ? { loop: false, hold: true, upperBody: true } : { loop: true, upperBody: true })) { holdPosed = holdUpper = true; holdStill = 0; return; } } catch { /* ลองแบบเต็มตัว */ }
  }
  holdUpper = false;
  if (holdMoving()) return;
  for (const clip of hold.clips || []) {
    try { if (LocalPlayer.playClip(clip, hold.still ? { loop: false, hold: true } : { loop: true })) { holdPosed = true; holdStill = 0; return; } } catch { /* ลองท่าถัดไป */ }
  }
}
// v2.10.2 ถือแล้วเดินได้: กดปุ่มเดิน = หยุดท่าถือ (ของยังติดมือ เดินด้วยท่าเดินปกติ) · ยืนนิ่งครึ่งวินาที = กลับท่าถือ
const HOLD_MOVE_KEYS = ["w", "a", "s", "d", "space", "spacebar"];
const HOLD_TICK = 100, HOLD_STILL_MS = 500;
function holdMoving() {
  for (const k of HOLD_MOVE_KEYS) { try { if (Key.isDown(k)) return true; } catch { /* ชื่อคีย์นี้ใช้ไม่ได้ */ } }
  return false;
}
function holdTick() {
  if (!hold) return holdWatch(false);
  if (animating) { holdPosed = holdUpper = false; holdStill = 0; return; }   // ท่ากิน/ดื่มเล่นอยู่ จบแล้ว stopAnim พากลับท่าถือเอง
  if (holdUpper) return;   // แขนค้างอยู่ เดินได้เลย
  if (holdMoving()) {
    holdStill = 0;
    if (holdPosed) { holdPosed = false; try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }
    return;
  }
  if (holdPosed) return;
  holdStill += HOLD_TICK;
  if (holdStill >= HOLD_STILL_MS) holdPose();
}
function holdWatch(on) {
  if (holdTimer !== null) { clearInterval(holdTimer); holdTimer = null; }
  if (holdCast !== null) { clearTimeout(holdCast); holdCast = null; }
  holdPosed = holdUpper = false; holdStill = 0;
  if (on) holdTimer = setInterval(holdTick, HOLD_TICK);
}
function holdChip(on) {
  if (holdView !== null) { try { Web.destroyView(holdView); } catch { /* ปิดไปแล้ว */ } holdView = null; }
  // v2.13.0 ถือของ = กระดาษล่างจอของแจ้งเตือนกลาง
  if (note({ ev: "hand", d: on && hold ? { label: hold.label, key: "X" } : {} })) return;
  if (!on || !hold) return;
  try {
    const id = Web.createView(UI("hold"), { focus: false, zIndex: 40 });
    holdView = id;
    Web.on(id, "pk:ready", () => { if (holdView === id && hold) Web.emit(id, "pk:data", { label: hold.label, icon: hold.icon, image: hold.image }); });
  } catch (e) { console.warn(`[${RES}] hold chip`, e); }
}
// กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
let hudHid = false;
Events.on("portkey:hudHide", (raw) => {
  const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
  for (const v of [holdView]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
});
Events.on("pkbag:hold", (raw) => {
  const d = parse(raw) || {};
  const had = !!hold, posed = holdPosed || holdUpper;
  if (!d.on) {
    hold = null; holdChip(false); holdWatch(false);
    if (had && !animating) { try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }
    return;
  }
  hold = { label: d.label || "", icon: d.icon || "", image: d.image || "", clips: Array.isArray(d.clips) ? d.clips : [], still: d.still === true };
  holdChip(true);
  holdWatch(true);
  if (posed && !hold.clips.length && !animating) { try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }   // v2.29.0 เปลี่ยนมาถือแบบมือเปล่า: ปล่อยแขนจากท่าเดิม
  setTimeout(holdPose, 250);
});
// v2.25.0 ร่ายเวท = เกมเลิกท่าถือเพราะต้องใช้แขน · หยุดร่าย 1.5 วินาทีแล้วกลับมาถือเอง
const HOLD_CAST_MS = 1500;
Events.on("localSpellCast", () => {
  if (!hold || !holdUpper) return;
  if (holdCast !== null) clearTimeout(holdCast);
  holdCast = setTimeout(() => { holdCast = null; holdPose(); }, HOLD_CAST_MS);
});
function onHoldKey() { if (hold && !view && !adminOpen && !shopOpen) Events.emitServer("pkbag:holdStop", {}); }
function playAnim(clips, seconds, keep, freeze) {   // v2.5.1 freeze = เล่นรอบเดียวแล้วค้างท่าสุดท้าย (แบบฟาร์ม)   // v1.9.0 keep = ค้างท่าไว้จนกว่าจะสั่งหยุด (ไล่ดูในจอเกม)
  try { Events.emit("portkey:poseBusy", RES); } catch { /* ไม่มีใครฟังก็ได้ */ }   // v2.20.0 กำลังสแกนท่า (/posebook) อยู่ = พักก่อน
  stopAnim();
  if (!clips || !clips.length) return;
  setTimeout(() => {
    let played = "";
    for (const clip of clips) {
      try { if (LocalPlayer.playClip(clip, freeze ? { loop: false, hold: true } : { loop: true })) { played = clip; break; } } catch { /* ลองท่าถัดไป */ }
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
  notify(`${d.cmd || "ใช้"} ${d.label || "ไอเท็ม"}`, true);
  playAnim(d.clips, d.seconds);
});
// ลองเล่นท่าจากเมนูแอดมิน (คลัง / ตั้งค่าคำสั่ง)
Events.on("pkbag:preview", (raw) => { const d = parse(raw) || {}; playAnim(d.clips, d.seconds, !!d.keep, !!d.freeze); });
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

// ---------------------------------------------------------------------
// v2.5.0 กล้องตอนไล่ดูท่าทาง / ของในมือ (แบบลองชุดของ Portkey_Dormitory: กล้องพรีวิวหันหน้าตัวละคร)
// ไม่เปิดโหมดแก้หน้าตา (Creator) กันท่าทางเล่นไม่ได้ · ปิดเมนู ADMIN = คืนกล้อง
// ---------------------------------------------------------------------
const CAM_MODES = { full: { dist: 470, height: 40, pitch: -2, fov: 40, shift: 0 }, half: { dist: 230, height: 70, pitch: -6, fov: 40, shift: 0 } };
const cam = { on: false, held: false, mode: "full", zoom: 1, at: null, yaw: 0 };
function camApply() {
  if (cam.held) return;   // v2.15.0 แกนลากของในมือใช้กล้องของตัวเองอยู่
  const base = CAM_MODES[cam.mode] || CAM_MODES.full;
  try { CreatorPreview.setCamera({ ...base, dist: Math.round(base.dist * cam.zoom) }); } catch (e) { console.warn(`[${RES}] camera failed`, e); }
}
function camAnchor() {
  if (!cam.at) return false;
  try { return LocalPlayer.anchor({ x: cam.at.x, y: cam.at.y, z: cam.at.z, yaw: cam.yaw }) !== false; } catch { return false; }
}
function camStart() {
  if (cam.on) { camApply(); return; }
  cam.on = true;
  try {
    const p = LocalPlayer.getPosition(), r = LocalPlayer.getRotation();
    cam.at = p ? { x: p.x, y: p.y, z: p.z - 95 } : null;
    cam.yaw = r && Number.isFinite(r.yaw) ? r.yaw : 0;
  } catch { cam.at = null; }
  try { LocalPlayer.stopPlayerInput(); } catch { /* ไม่เป็นไร */ }   // หยุดเดินระหว่างไล่ดู (เหมือนลองชุด)
  camApply();
  setTimeout(() => { if (cam.on) camApply(); }, 400);
  for (const ms of [300, 900]) setTimeout(() => { if (cam.on && !cam.held) { try { Events.emit("sixski:focus"); } catch { /* ไม่มี sixski-admin */ } } }, ms);
}
function camStop() {
  if (!cam.on) return;
  cam.on = false;
  try { CreatorPreview.restoreCamera(); } catch { /* ไม่เป็นไร */ }
  if (cam.anchored) { try { LocalPlayer.releaseAnchor(); } catch { /* ไม่เป็นไร */ } }
  cam.anchored = false; cam.at = null;
  if (!animating) { try { LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ } }
}
function camTurn(deg) {
  if (!cam.on || !deg) return;
  cam.yaw = (((cam.yaw + deg) % 360) + 360) % 360;
  if (camAnchor()) { cam.anchored = true; return; }
  try { if (typeof CreatorPreview.rotate === "function") CreatorPreview.rotate(deg); } catch (e) { console.warn(`[${RES}] rotate failed`, e); }
}
Events.on("pkbag:cam", (raw) => {
  const d = parse(raw) || {};
  if (d.on === false) { camStop(); return; }
  if (d.mode && CAM_MODES[d.mode]) cam.mode = d.mode;
  if (Number.isFinite(Number(d.zoom)) && d.zoom !== undefined) cam.zoom = Math.max(0.4, Math.min(2, Number(d.zoom)));
  camStart();
  if (d.turn) camTurn(Number(d.turn) || 0);
});
// v2.15.0 client/holdgizmo.js เปิด = หลีกกล้องให้ · ปิด = กล้องไล่ดูกลับมา และเมนู ADMIN รับคีย์บอร์ดคืน
Events.on("pkbag:camHold", (on) => {
  cam.held = on === true || on === "true";
  if (cam.held) { if (cam.on) { try { CreatorPreview.restoreCamera(); } catch { /* ไม่เป็นไร */ } } return; }
  if (cam.on) { camApply(); setTimeout(() => { if (cam.on) camApply(); }, 400); }   // v2.15.1 ซ้ำอีกที กันกล้องแกนลากคืนจอช้ากว่า
  try { Events.emit("sixski:focus"); } catch { /* ไม่มี sixski-admin */ }
});
Events.on("portkey:uiOpen", (open) => { if (open === false || open === "false") camStop(); });
Events.on("resourceStop", (name) => { if (name === RES) camStop(); });
// ผล "ข้อความแบบป๊อปอัป" ของคำสั่งคลิกขวา
// v2.13.0 ป้ายเฉพาะเรื่อง (ได้ของ / มีคนให้ / ถูกหักเงิน) · ไม่มีแจ้งเตือนกลาง = ข้อความธรรมดา
Events.on("pkbag:note", (raw) => { const d = parse(raw) || {}; if (!note({ ev: d.ev, d: d.d })) notify(d.text || "", d.ok); });
Events.on("pkbag:popup", (raw) => { const d = parse(raw) || {}; if (d.text) notify(d.text); });

// ---------------------------------------------------------------------
// หน้าต่างกระเป๋า
// ---------------------------------------------------------------------
const UI_EVENTS = { bag: ["use", "drop", "give", "fav", "hot", "nearby", "giveMoney", "move", "store", "subClose"], code: ["code"] };   // v2.28.0 store / subClose = กระเป๋าแยก

let dark = false;   // v2.39.0 โหมดมืดใช้กับหน้าต่างกรอกโค้ดเท่านั้น (กระเป๋าไม่มีโหมดมืด)
Events.on("portkey:dark", (raw) => { dark = raw === true || raw === "true"; });
try { Events.emit("portkey:darkWho", "1"); } catch { /* ไม่เป็นไร */ }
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
  if (name === "code") setTimeout(() => { if (view && view.id === id) { try { Web.focusView(id, true); } catch { /* ไม่เป็นไร */ } } }, 80);   // ช่องแชทที่เพิ่งปิดอาจเอาโฟกัสไป
  Web.on(id, "pk:ready", () => {
    if (!view || view.id !== id) return;
    Web.emit(id, "pk:boot", { closeKey: name === "bag" && me ? me.keys.bag : "", openAnim: !me || me.openAnim !== false, pos: name === "bag" ? bagPos : null, dark: name === "code" && dark });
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
Events.on("pkbag:codeDone", (raw) => { const d = parse(raw); if (d && view && view.name === "code") Web.emit(view.id, "pk:codeDone", d); });
Events.on("pkbag:close", () => closeView(false));
Events.on("pkbag:msg", (raw) => {
  const d = parse(raw); if (!d) return;
  if (view) Web.emit(view.id, "pk:msg", d); else notify(d.msg, d.ok);
});
// v1.7.0 รายชื่อคนที่ยืนใกล้ (สำหรับหน้าต่างให้เงิน / ให้ของ)
Events.on("pkbag:nearby", (raw) => { const d = parse(raw); if (d && view) Web.emit(view.id, "pk:nearby", d); });
Events.on("pkbag:alert", (raw) => {
  const d = parse(raw); if (!d) return;
  if (view) Web.emit(view.id, "pk:alert", d); else notify(`${d.title}: ${d.text}`, false);
});

// ---------------------------------------------------------------------
// ปุ่มลัด
// ---------------------------------------------------------------------
const canAct = () => !view && !adminOpen && !shopOpen;
const onBag = () => { if (canAct()) Events.emitServer("pkbag:open", {}); };
const onHot = (i) => () => { if (canAct() && !animating) Events.emitServer("pkbag:useHot", { slot: i }); };

// v2.6.1 ปุ่มคู่ "ctrl+1" / "shift+1": กดค้าง Ctrl แล้วกด 1 · ระหว่างกด Ctrl ค้าง เกมไม่เห็นปุ่ม 1 (ไม่ร่ายเวท) ปล่อย Ctrl แล้วคืนให้เกม
// (Alt ใช้ไม่ได้: ArcaneMP ไม่ส่งปุ่มที่กดตอนกด Alt ค้าง)
const swallowed = new Set();
function swallow(k, on) {
  try { Game.setKeySwallowed(k, on); if (on) swallowed.add(k); else swallowed.delete(k); } catch (e) { console.warn(`[${RES}] setKeySwallowed ${k} failed`, e); }
}
function bindKeys(keys) {
  for (const [k, st, h] of bound) { try { Key.unbind(k, st, h); } catch { /* ไม่เป็นไร */ } }
  bound.length = 0;
  for (const k of [...swallowed]) swallow(k, false);
  const combos = {}; // mod -> [key]
  const bind = (k, st, h) => { try { Key.bind(k, st, h); bound.push([k, st, h]); } catch (e) { console.warn(`[${RES}] bind ${k} failed`, e); } };
  const add = (k, h) => {
    k = String(k || "").toLowerCase().replace(/\s+/g, "");
    if (!k) return;
    const m = /^(ctrl|shift)\+([a-z0-9]+)$/.exec(k);
    if (!m) return bind(k, "down", h);
    const mod = m[1], key = m[2];
    (combos[mod] = combos[mod] || []).push(key);
    bind(key, "down", () => { let held = false; try { held = Key.isDown(mod); } catch { held = false; } if (held) h(); });
  };
  add(keys.bag, onBag);
  bind("x", "down", onHoldKey);   // v2.10.0 เลิกถือของ
  (keys.hot || []).forEach((k, i) => add(k, onHot(i)));
  for (const [mod, list] of Object.entries(combos)) bind(mod, "both", (_, state) => { for (const k of list) swallow(k, state === "down"); });
}

Events.on("pkbag:me", (raw) => {
  const d = parse(raw);
  if (!d) return;
  const keysChanged = !me || JSON.stringify(me.keys) !== JSON.stringify(d.keys);
  me = d;
  if (keysChanged) bindKeys(d.keys);
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
bindKeys({ bag: "f5", hot: ["ctrl+1", "ctrl+2", "ctrl+3", "ctrl+4", "ctrl+5"] });
let helloTries = 0;
const helloTimer = setInterval(() => {
  if (me || helloTries++ > 20) return clearInterval(helloTimer);
  Events.emitServer("pkbag:hello", {});
}, 3000);
Events.emitServer("pkbag:hello", {});

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  clearInterval(helloTimer);
  closeView(false);
  stopAnim();
  hold = null; holdChip(false); holdWatch(false);
});
