// =====================================================================
// Portkey_Emote (ฝั่งผู้เล่น)  v1.7.0
// v1.7.0 /posebook ไล่เล่นทุกท่า วัดหัวกับมือ ส่งให้เซิร์ฟจดลงบัญชีท่า (แทน /pointscan /pointshow)
// v1.6.2 · /pointprobe ดูข้างใน wand
// v1.6.1 ชี้แล้วหมุนกล้องได้ ตัวไม่หันตาม · ท่าขยับเป็นธรรมชาติขึ้น · /pointtry จับจังหวะชี้นิ้วกลางท่า · /pointspeed · /pointprobe
// F3 = เมนูท่าทาง (ชิดขวาจอ) · คลิกท่า = เล่นทันที · Esc = ปิดเมนู · X = หยุดท่า
// G = โหมดปรับตำแหน่ง (W/A/S/D เลื่อน, Space/Ctrl ขึ้นลง, Q/E หมุน, G อีกครั้ง = ยืนยัน)
// ท่าที่เล่นด้วย LocalPlayer.playClip คนอื่นเห็นด้วย (ทุกท่าเล่นวนซ้ำจนกว่าจะหยุด)
// v1.6.0 กด B ค้าง = ยกแขนชี้ไปทางที่กล้องมอง · ปล่อย / เดิน = เอามือลง (หยุดเดินแล้วยังกดค้าง = ยกใหม่) · /pointcheck
// v1.5.3 บอกเซิร์ฟว่ากำลังเล่นท่าไหนอยู่ (ระบบอื่นถามได้ เช่น อีเวนต์เต้นในห้องโถงของ Portkey_Props)
// v1.5.2 กด X หลังปรับตำแหน่ง (G) = เด้งกลับจุดเดิม ไม่ค้างในเฟอร์นิเจอร์ · ระยะ G ค่าเริ่ม 5 เมตร
// v1.5.1 เล่นท่าจากเมนู = เดินไม่ได้ (stopPlayerInput) · X = เลิกท่า เดินได้ · ไม่มี "เดินแล้วท่าหลุด" แล้ว
// v1.4.2 ปิดตัวโคลนทุกแบบตอนกดใช้ท่า/ปิดเมนู (เดิมค้าง) · /emotepvoff ปิดที่ค้าง · /emoteprobe4 ลองวิธีปิดทีละแบบ
// v1.4.0 ตัวโคลนโชว์ท่า: ชี้ชื่อท่าในเมนู = LocalPlayer.emotePreview({ clip, show: true }) (เห็นแค่เรา) · คลิก/ปิดเมนู = ตัวโคลนหาย
// v1.3.5 /emoteprobe3: ตัวโคลนเรา (_ghostLookProbe) · ลองย่อ (_scaleProbe) · ลองเล่นท่า (_poseClipProbe/_proxyAnimProbe) · ลองเปิด emotePreview หลายแบบ
// v1.3.4 /emoteprobe2: บอกวิธีเรียกคำสั่งในเครื่อง · ลอง emotePreview ท่ากิน 10 วิ แล้วสั่งหยุด
// v1.3.3 /emoteprobe: ส่งรายชื่อระบบในเครื่องที่เสกของได้ และคำสั่งของตัวเราที่เกี่ยวกับท่า/หน้าตา กลับไปให้เซิร์ฟตอบในแชท
// v1.3.2 ระบบอื่นส่ง "portkey:clipStart" ก่อนเล่นท่า (เช่น Portkey_Props นั่งด้วย E) = เลิกท่าและเก็บของในมือ
// v1.3.0 ท่าที่มีของในมือ: บอกเซิร์ฟให้ถือของตอนเล่น และเก็บของตอนหยุดท่า
// =====================================================================

const RES = "Portkey_Emote";
const UI = (page) => `fw://resources/${RES}/ui/${page}.html`;

let me = null;              // { keys: { menu, stop, place }, placeMaxCm }
let view = null;            // หน้าต่างเมนู { id, ready }
let menu = null;            // ข้อมูลเมนูจากเซิร์ฟ { cats, list, favs }
let adminOpen = false;      // เมนู F6 ของ Portkey_Admin เปิดอยู่
let current = null;         // ท่าที่กำลังเล่น { id, path, name, hold }
let anchored = false;       // ตัวละครถูกตรึงตำแหน่งด้วยโหมดปรับตำแหน่ง
let anchorOrigin = null;    // จุดเริ่มต้นก่อนปรับ (ใช้จำกัดระยะ)
let standSpot = null;       // v1.5.2 จุดที่ยืนอยู่ก่อนกด G (กด X แล้วเด้งกลับมาที่นี่ จะได้ไม่ค้างในโซฟา/โต๊ะ)
let place = null;           // โหมดปรับตำแหน่ง { at, yaw, timer, last }
let hintView = null;
let previewTimer = null;
let cloneOn = true;         // v1.4.0 ผู้เล่นเปิดตัวอย่างไว้ไหม (ปุ่ม 👁 ในเมนู)
let cloneId = "";           // ท่าที่ตัวโคลนกำลังโชว์ ("" = ไม่มีตัวโคลน)
let cloneClip = "";         // v1.4.2 ไฟล์ท่าของตัวโคลน (ใช้ตอนสั่งปิดแบบ {clip, show:false})
const bound = [];           // [key, handler]

function parse(p) {
  if (typeof p !== "string") return p;
  try { return JSON.parse(p); } catch { return null; }
}
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
const keyName = (k) => String(k || "").toUpperCase();
const down = (k) => { try { return Key.isDown(k) ? 1 : 0; } catch { return 0; } };
Events.on("portkey:adminOpen", (open) => { adminOpen = !!open; });

// ---------------------------------------------------------------------
// เล่น / หยุดท่า
// ---------------------------------------------------------------------
// v1.5.1 เล่นท่าจากเมนู = ตัวละครเดินไม่ได้ (กด WASD ท่าไม่หลุด ใช้คู่ Photo Mode ได้) · X = เลิกท่าแล้วเดินได้
//   ล็อกตอนมีท่าเล่นอยู่ หรือกำลังปรับตำแหน่ง (G) · ทุกที่ที่เปลี่ยนท่าเรียก pushState → syncWalk
let walkLocked = false;
function syncWalk() {
  const want = !!(current || place);
  if (want === walkLocked) return;
  walkLocked = want;
  try { if (want) LocalPlayer.stopPlayerInput(); else LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ }
}
// ระบบอื่นอาจเปิดปุ่มคืนเองระหว่างที่เรายังเล่นท่าอยู่: ปิดซ้ำทุก 1 วิ
setInterval(() => { if (walkLocked) { try { LocalPlayer.stopPlayerInput(); } catch { /* ไม่เป็นไร */ } } }, 1000);
let toldId = "";            // v1.5.3 ท่าที่บอกเซิร์ฟไว้ล่าสุด
function pushState() {
  syncWalk();
  const id = current ? String(current.id || "") : "";
  if (id !== toldId) { toldId = id; try { Events.emitServer("pkemote:now", { id }); } catch { /* ไม่เป็นไร */ } }
  if (view && view.ready) Web.emit(view.id, "pk:state", { playing: current ? current.id : "", anchored, placing: !!place });
}
// ของในมือถือ/เก็บที่เซิร์ฟ (คนอื่นเห็นด้วย)
function dropHold() {
  if (current && current.hold) { try { Events.emitServer("pkemote:unhold", {}); } catch { /* ไม่เป็นไร */ } }
}
function playEntry(e) {
  if (!e || !e.path) return;
  pointOff(); trialEnd();
  // v1.4.2 เกมไม่เก็บตัวโคลนเองทุกครั้ง: ปิดเองก่อนเล่นท่า (หยุดท่าตัวเราได้ เพราะกำลังจะเล่นท่าใหม่อยู่แล้ว)
  hideClone({ beforePlay: true });
  let ok = false;
  try { ok = LocalPlayer.playClip(e.path, { loop: true }); } catch (err) { console.warn(`[${RES}] playClip failed`, err); ok = false; }
  if (!ok) { notify("เล่นท่านี้ไม่ได้ตอนนี้"); return; }
  clearTimeout(previewTimer); previewTimer = null;
  const hadHold = !!(current && current.hold);
  current = { id: e.id, path: e.path, name: e.name, hold: !!e.hold };
  // เซิร์ฟเก็บของชิ้นเก่าก่อน แล้วถือของของท่านี้ (ถ้ามี)
  if (current.hold || hadHold) { try { Events.emitServer("pkemote:hold", { id: e.id }); } catch { /* ไม่เป็นไร */ } }
  pushState();
}
// opts.noPop = ไม่เด้งออก (เช่น ตาย เกมย้ายตัวเอง)
function stopAll(opts = {}) {
  if (place) endPlace(false);
  if (anchored) {
    anchored = false; anchorOrigin = null;
    try { LocalPlayer.releaseAnchor(); } catch { /* ไม่เป็นไร */ }
    if (!opts.noPop) popOut();
  }
  standSpot = null;
  if (current) { dropHold(); current = null; try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }
  pushState();
}
// v1.5.2 เลิกท่าหลังปรับตำแหน่งด้วย G = เด้งกลับจุดที่ยืนก่อนกด G (ไกลไม่เกินระยะ G + 1 ม.)
//   ไม่มีจุดเดิม หรือไกลเกิน = เด้งไปข้างหน้า 1 เมตร แล้ววางเท้าบนพื้น
const POP_AHEAD_CM = 100;
function popOut() {
  let pos = null;
  try { pos = LocalPlayer.getPosition(); } catch { pos = null; }
  let to = null;
  const max = placeMaxCm() + 100;
  if (standSpot && (!pos || Math.hypot(standSpot.x - pos.x, standSpot.y - pos.y) <= max)) to = standSpot;
  else if (pos) {
    let yaw = 0;
    try { const r = LocalPlayer.getRotation(); if (r && Number.isFinite(Number(r.yaw))) yaw = Number(r.yaw); } catch { /* ใช้ 0 */ }
    const rad = (yaw * Math.PI) / 180;
    const p = { x: pos.x + Math.cos(rad) * POP_AHEAD_CM, y: pos.y + Math.sin(rad) * POP_AHEAD_CM, z: pos.z + 60 };
    to = { x: p.x, y: p.y, z: floorUnder(p) + 95 };
  }
  if (!to) return;
  try { LocalPlayer.clearVelocity(); } catch { /* ไม่มีคำสั่งนี้ก็ไม่เป็นไร */ }
  try { LocalPlayer.setPosition(to.x, to.y, to.z); } catch { /* ไม่เป็นไร */ }
}

// v1.3.2 ระบบอื่นกำลังเล่นท่าของมันเอง: เลิกท่าของเมนูนี้และเก็บของในมือ (ไม่ปล่อย anchor เพราะระบบนั้นใช้ต่อ)
Events.on("portkey:clipStart", (raw) => {
  const d = parse(raw) || {};
  if (d.by === RES) return;
  pointDrop();
  if (place) endPlace(false);
  anchored = false; anchorOrigin = null; standSpot = null;
  if (current) { dropHold(); current = null; }
  pushState();
});

// v1.5.1 เลิก "เดิน / กระโดด = เลิกท่าเอง" แล้ว (Photo Mode ใช้ WASD ขยับกล้อง ท่าเลยหลุด) · เลิกท่าด้วย X
// ตาย (เซิร์ฟบอก) = เลิกท่าและเดินได้
Events.on("pkemote:died", () => { pointDrop(); stopAll({ noPop: true }); });

// ---------------------------------------------------------------------
// โหมดปรับตำแหน่ง (G)
// ---------------------------------------------------------------------
const placeMaxCm = () => (me && Number(me.placeMaxCm) > 0 ? Number(me.placeMaxCm) : 500);   // v1.5.2 ค่าเริ่ม 5 เมตร
const PLACE_SPEED = 60;     // ซม. ต่อวินาที (Shift = เร็วขึ้น 2.5 เท่า)
const TURN_SPEED = 90;      // องศาต่อวินาที
function floorUnder(pos) {
  try {
    const hit = World.lineTrace({ x: pos.x, y: pos.y, z: pos.z + 20 }, { x: pos.x, y: pos.y, z: pos.z - 300 });
    if (hit && !hit.startPenetrating && hit.location) return hit.location.z;
  } catch { /* ไม่เป็นไร */ }
  return pos.z - 90;
}
// กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
let hudHid = false;
Events.on("portkey:hudHide", (raw) => {
  const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
  for (const v of [hintView]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
});
// v1.5.0 แผงบอกปุ่มทางซ้ายของแจ้งเตือนกลาง
function hintRows() {
  const k = (me && me.keys) || {};
  return [[["W", "A", "S", "D"], "เลื่อนตัว"], [["Space", "Ctrl"], "ขึ้น / ลง"], [["Q", "E"], "หมุนตัว"], [["Shift"], "ค้างไว้ = เลื่อนเร็ว"], [[keyName(k.place || "g")], "ยืนยันตำแหน่ง"], [[keyName(k.stop || "x")], "หยุดท่า"]];
}
function showHint(on) {
  if (note({ ev: "panel", d: on ? { head: "ปรับตำแหน่งท่า", name: current ? current.name : "", note: "ขยับได้ไม่เกินระยะที่ตั้งไว้จากจุดเดิม", rows: hintRows() } : { off: true } }) && on) return;
  if (!on) {
    if (hintView !== null) { try { Web.destroyView(hintView); } catch { /* ไม่เป็นไร */ } hintView = null; }
    return;
  }
  if (hintView !== null) return;
  try { hintView = Web.createView(UI("hint"), { focus: false, zIndex: 100 }); } catch { hintView = null; return; }
  const id = hintView;
  Web.on(id, "pk:ready", () => { if (hintView === id) Web.emit(id, "pk:boot", { keys: me ? me.keys : {}, name: current ? current.name : "" }); });
}
function startPlace() {
  if (place || !current || view) return;
  let pos = null;
  try { pos = LocalPlayer.getPosition(); } catch { pos = null; }
  if (!pos) return;
  if (!anchored) {
    const z = floorUnder(pos);
    let ok = false;
    try { ok = LocalPlayer.anchor({ x: pos.x, y: pos.y, z }); } catch { ok = false; }
    if (!ok) { notify("ปรับตำแหน่งตอนนี้ไม่ได้"); return; }
    anchored = true;
    anchorOrigin = { x: pos.x, y: pos.y, z };
    standSpot = { x: pos.x, y: pos.y, z: pos.z };
    try { LocalPlayer.playClip(current.path, { loop: true }); } catch { /* ไม่เป็นไร */ }
  }
  let a = null;
  try { a = LocalPlayer.getAnchor(); } catch { a = null; }
  if (!a) a = { ...anchorOrigin, yaw: 0 };
  place = { at: { x: a.x, y: a.y, z: a.z }, yaw: Number(a.yaw) || 0, last: Date.now(), timer: null };
  place.timer = setInterval(placeStep, 16);
  showHint(true);
  pushState();
}
function placeStep() {
  if (!place) return;
  const now = Date.now();
  const dt = Math.min(0.1, (now - place.last) / 1000);
  place.last = now;
  const ahead = down("w") - down("s"), side = down("d") - down("a");
  const lift = down("space") - down("ctrl"), turn = down("e") - down("q");
  if (!ahead && !side && !lift && !turn) return;
  let camYaw = place.yaw;
  try { const r = (Camera.capture() || {}).rotation || LocalPlayer.getControlRotation(); if (r) camYaw = r.yaw; } catch { /* ใช้ทิศตัวละคร */ }
  const rad = (camYaw * Math.PI) / 180;
  const step = PLACE_SPEED * (down("shift") ? 2.5 : 1) * dt;
  const at = { ...place.at };
  at.x += (Math.cos(rad) * ahead - Math.sin(rad) * side) * step;
  at.y += (Math.sin(rad) * ahead + Math.cos(rad) * side) * step;
  at.z += lift * step;
  // ไม่ให้ห่างจากจุดเดิมเกินที่ตั้งไว้ (ค่าเริ่ม 2 เมตร)
  const max = placeMaxCm(), o = anchorOrigin || at;
  const dx = at.x - o.x, dy = at.y - o.y, d = Math.hypot(dx, dy);
  if (d > max) { at.x = o.x + (dx / d) * max; at.y = o.y + (dy / d) * max; }
  at.z = Math.max(o.z - max, Math.min(o.z + max, at.z));
  place.yaw = (((place.yaw + turn * TURN_SPEED * dt) % 360) + 360) % 360;
  place.at = at;
  try { LocalPlayer.anchor({ x: at.x, y: at.y, z: at.z, yaw: place.yaw }); } catch { /* ไม่เป็นไร */ }
}
function endPlace(confirmed) {
  if (!place) return;
  clearInterval(place.timer);
  place = null;
  showHint(false);
  if (confirmed) notify(`วางตำแหน่งแล้ว · กด ${keyName(me && me.keys.stop)} เพื่อเลิกท่า`);
  pushState();
}
// ตำแหน่งที่ตรึงไว้หลุด (ตาย ขี่ไม้กวาด วาร์ป ฯลฯ) = เลิกท่า (เกมย้ายตัวเองแล้ว ไม่เด้ง)
Events.on("anchorReleased", () => {
  if (!anchored) return;
  try { if (LocalPlayer.getAnchor()) return; } catch { /* ไม่เป็นไร */ }
  anchored = false; anchorOrigin = null; standSpot = null;
  if (place) endPlace(false);
  if (current) { dropHold(); current = null; try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }
  pushState();
});

// ---------------------------------------------------------------------
// หน้าต่างเมนู
// ---------------------------------------------------------------------
function findEntry(id) { return menu ? menu.list.find((x) => x.id === id) || null : null; }
function sendData() { if (view && view.ready && menu) Web.emit(view.id, "pk:data", menu); }
// ---------------------------------------------------------------------
// v1.4.0 ตัวโคลนโชว์ท่า (ระบบดูตัวอย่างของเกม เห็นแค่ในเครื่องเรา)
// ---------------------------------------------------------------------
const CLONE_SCALE = 0.5;    // ลองขอย่อ 50% ก่อน ถ้าเกมไม่รับ เปิดแบบขนาดปกติ
const shownNow = (r) => !!(r && typeof r === "object" && r.visible === true);
function previewCall(arg) {
  try { return typeof LocalPlayer.emotePreview === "function" ? LocalPlayer.emotePreview(arg) : undefined; } catch { return undefined; }
}
function showClone(e) {
  if (!cloneOn || !e || !e.path || typeof LocalPlayer.emotePreview !== "function") return false;
  if (cloneId === e.id) return true;
  let r = previewCall({ clip: e.path, show: true, scale: CLONE_SCALE });
  if (!shownNow(r)) r = previewCall({ clip: e.path, show: true });
  if (!shownNow(r)) return false;
  cloneId = e.id;
  cloneClip = e.path;
  return true;
}
// v1.4.2 วิธีปิดตัวโคลนทุกแบบที่รู้ · ลองครบทุกแบบ ไม่หยุดที่แบบแรก (เกมตอบ "ปิดแล้ว" ทั้งที่ยังเห็นอยู่ได้)
const HIDE_TRIES = [
  ["{show:false}", () => ({ show: false })], ["{clip,show:false}", (clip) => ({ clip, show: false })], ["{visible:false}", () => ({ visible: false })],
  ["false", () => false], ["null", () => null], ["\"\"", () => ""],
];
// คำสั่งปิดตัวอย่างแยกของเกม (ถ้ามี) เช่น hideEmotePreview / stopEmotePreview
function altHideNames() {
  let names = [];
  try { names = probeNames(LocalPlayer); } catch { names = []; }
  return names.filter((n) => /^(hide|stop|clear|close|end|cancel|remove)[A-Za-z]*preview/i.test(n) && typeof LocalPlayer[n] === "function").sort();
}
function hideTries(clip) {
  const out = HIDE_TRIES.map(([how, mk]) => [`emotePreview(${how})`, () => previewCall(mk(clip))]);
  for (const n of altHideNames()) out.push([`${n}()`, () => LocalPlayer[n]()]);
  return out;
}
const pinnedNow = () => { try { return !!LocalPlayer.getAnchor(); } catch { return false; } };
// opts.force = สั่งจากแชท (/emotepvoff) แม้ไม่รู้ว่ามีตัวโคลน · opts.beforePlay = กำลังจะเล่นท่าใหม่
function hideClone(opts = {}) {
  if (!cloneId && !opts.force) return [];
  const clip = cloneClip;
  cloneId = ""; cloneClip = "";
  const res = [];
  for (const [how, run] of hideTries(clip)) {
    let r;
    try { r = run(); } catch (e) { res.push(`${how}: ✖ ${String((e && e.message) || e).slice(0, 60)}`); continue; }
    res.push(`${how}: ${r && typeof r === "object" && "visible" in r ? `visible=${r.visible}` : "✔"}`);
  }
  // ทางสำรอง: เกมเก็บตัวโคลนตอนตัวเราเปลี่ยนท่า = หยุดท่าตัวเรา 1 ครั้ง
  //   ตัวถูกตรึงอยู่ (นั่งม้านั่งด้วย E ของ Portkey_Props / ปรับตำแหน่ง) ไม่ทำ จะได้ไม่ลุก
  if (pinnedNow()) { res.push("ไม่หยุดท่าตัวเรา (ตัวถูกตรึงอยู่)"); return res; }
  if (opts.beforePlay || !current) {
    try { LocalPlayer.stopEmote(); res.push("หยุดท่าตัวเรา 1 ครั้ง"); } catch { /* ไม่เป็นไร */ }
  } else {
    // กำลังเล่นท่าจากเมนูอยู่: หยุดแล้วเล่นท่าเดิมต่อทันที (ของในมือถืออยู่ที่เซิร์ฟ ไม่หาย)
    try { LocalPlayer.stopEmote(); LocalPlayer.playClip(current.path, { loop: true }); res.push("เริ่มท่าที่เล่นอยู่ใหม่ 1 ครั้ง"); } catch { /* ไม่เป็นไร */ }
  }
  return res;
}
function closeView() {
  if (!view) return;
  hideClone();
  try { Web.destroyView(view.id); } catch { /* ปิดไปแล้ว */ }
  view = null;
  Events.emit("portkey:uiOpen", false);
}
// โหมดมืดของตัวละคร (/ondark /offdark ใน sixski-hud)
let dark = false;
Events.on("portkey:dark", (raw) => { dark = raw === true || raw === "true"; if (view && view.ready) Web.emit(view.id, "pk:dark", { on: dark }); });
try { Events.emit("portkey:darkWho", "1"); } catch { /* ไม่เป็นไร */ }
function openView() {
  if (view) { sendData(); pushState(); return; }
  let id;
  try { id = Web.createView(UI("menu"), { focus: true, zIndex: 110 }); } catch (e) {
    notify(`[${RES}] เปิดเมนูท่าทางไม่ได้: ${e && e.message ? e.message : e}`);
    return;
  }
  view = { id, ready: false };
  Events.emit("portkey:uiOpen", true);
  Web.on(id, "pk:ready", () => {
    if (!view || view.id !== id) return;
    view.ready = true;
    Web.emit(id, "pk:dark", { on: dark });
    Web.emit(id, "pk:boot", { keys: me ? me.keys : { menu: "f3", stop: "x", place: "g" } });
    sendData();
    pushState();
  });
  Web.on(id, "pk:close", () => closeView());
  Web.on(id, "pk:hover", (p) => { const d = parse(p) || {}; showClone(findEntry(String(d.id || ""))); });
  Web.on(id, "pk:previewMode", (p) => { const d = parse(p) || {}; cloneOn = d.on !== false; if (!cloneOn) hideClone(); });
  Web.on(id, "pk:play", (p) => { const d = parse(p) || {}; playEntry(findEntry(String(d.id || ""))); });
  Web.on(id, "pk:stop", () => stopAll());
  Web.on(id, "pk:fav", (p) => { const d = parse(p) || {}; if (d.id) Events.emitServer("pkemote:fav", { id: String(d.id) }); });
}
Events.on("pkemote:ui", (raw) => { const d = parse(raw); if (!d) return; menu = d; openView(); });
Events.on("pkemote:favs", (raw) => { const d = parse(raw); if (!menu || !Array.isArray(d)) return; menu.favs = d; sendData(); });

// แอดมินกด "ลอง" ในเมนู F6
Events.on("pkemote:preview", (raw) => {
  const d = parse(raw) || {};
  if (!d.clip) return;
  pointOff(); trialEnd();
  clearTimeout(previewTimer);
  try { LocalPlayer.playClip(d.clip, { loop: true }); } catch { notify("เล่นท่านี้ไม่ได้"); return; }
  dropHold();
  current = null;
  syncWalk();
  previewTimer = setTimeout(() => { previewTimer = null; try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }, Math.max(1, Math.min(30, Number(d.seconds) || 6)) * 1000);
});
Events.on("pkemote:previewStop", () => {
  if (previewTimer === null) return;
  clearTimeout(previewTimer); previewTimer = null;
  try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ }
});

// ---------------------------------------------------------------------
// v1.6.0 ชี้มือ: กด B ค้าง = หันตัวไปทางที่กล้องมองแล้วยกแขน · ปล่อย / เดิน = เอามือลง
//   ใช้ท่าทั้งตัว (เกมไม่มีท่าชี้ที่เล่นทับการเดิน) จึงเอามือลงตอนเดิน แล้วยกใหม่เมื่อยืนนิ่ง
//   ปุ่มเป็น Keybinds ของเกม ผู้เล่นเปลี่ยนเองได้ในหน้า Controls · ตอนขี่พาหนะ B เป็นปุ่มลงของเกม จึงไม่ชี้
// ---------------------------------------------------------------------
const POINT_ID = "point";
const POINT_KEY = "b";
const POINT_CLIP = "/Game/Animation/Human/Stations/Silver/Hamlets/HUM_STN_STND_FS_PatrolLumos_Casual_v01_anm.HUM_STN_STND_FS_PatrolLumos_Casual_v01_anm";
let pointRate = 0.5;            // v1.6.1 ช้าลงครึ่งหนึ่ง มือไม่โยกมาก แต่ตัวยังขยับหายใจ (0.1 = แข็งเหมือนสิ่งของ) · แอดมินลองเลขอื่นได้ด้วย /pointspeed
const POINT_TICK_MS = 100;
const POINT_STILL_TICKS = 3;    // ยืนนิ่งกี่รอบถึงยกมือใหม่หลังเดิน
const POINT_MOVE_CM = 4;        // ขยับเกินนี้ต่อรอบ = กำลังเดิน
let pointHeld = false;          // กดปุ่มค้างอยู่
let pointing = false;           // แขนยกอยู่ (ท่าชี้กำลังเล่น)
let pointTimer = null;
let pointPos = null;            // ตำแหน่งรอบก่อน
let pointStill = 0;
let pointBinding = "";          // "keybind" = เปลี่ยนปุ่มได้ · "key" = ปุ่ม B ตายตัว · "" = ผูกปุ่มไม่ได้
let pointLast = "ยังไม่เคยกด";   // ผลครั้งล่าสุด (/pointcheck)

function pointKeyNow() {
  if (pointBinding !== "keybind") return POINT_KEY;
  try { return Keybinds.getKey(POINT_ID); } catch { return null; }
}
function ridingNow() {
  const on = (get) => { try { return !!get().isMounted(); } catch { return false; } };
  return on(() => Broom) || on(() => FlyingMount) || on(() => GroundMount);
}
/** ตอนนี้ชี้ไม่ได้เพราะอะไร ("" = ชี้ได้) */
function pointBlock(menuOk) {   // menuOk = เปิดเมนูแอดมินค้างไว้ได้ (สแกนท่า)
  if (view) return "เปิดเมนูท่าทางอยู่";
  if (adminOpen && !menuOk) return "เปิดเมนูแอดมินอยู่";
  if (current || place) return "กำลังเล่นท่าจากเมนู F3";
  if (previewTimer !== null) return "กำลังลองท่าจากเมนูแอดมิน";
  if (pinnedNow()) return "นั่งอยู่ หรือตัวถูกตรึงไว้";
  if (ridingNow()) return "ขี่พาหนะอยู่";
  return "";
}
function camYawNow() {
  try { const r = (Camera.capture() || {}).rotation || LocalPlayer.getControlRotation(); if (r && Number.isFinite(Number(r.yaw))) return Number(r.yaw); } catch { /* อ่านกล้องไม่ได้ */ }
  return null;
}
const posNow = () => { try { return LocalPlayer.getPosition() || null; } catch { return null; } };
const walkKeys = () => ["w", "a", "s", "d", "space"].some((k) => down(k));
/** เดิน / กระโดด / ตกอยู่ไหม (เทียบกับรอบก่อน) */
function pointMoving() {
  const now = posNow(), was = pointPos;
  pointPos = now;
  if (walkKeys()) return true;
  return !!(now && was && Math.hypot(now.x - was.x, now.y - was.y, now.z - was.z) > POINT_MOVE_CM);
}
function pointRaise() {
  const yaw = camYawNow();
  if (yaw !== null) { try { LocalPlayer.setRotation(yaw); } catch { /* หันไม่ได้ก็ยังชี้ได้ */ } }
  let ok = false;
  try { ok = LocalPlayer.playClip(POINT_CLIP, { loop: true, rate: pointRate }) !== false; }
  catch { try { ok = LocalPlayer.playClip(POINT_CLIP, { loop: true }) !== false; } catch (e) { console.warn(`[${RES}] point clip failed`, e); } }
  pointing = ok;
  pointLast = ok ? "ยกมือชี้ได้" : "เกมไม่ยอมเล่นท่าชี้";
  return ok;
}
/** เอามือลง · stop = false เมื่อมีท่าอื่นเล่นทับแล้ว (ห้ามหยุดท่าของเขา) */
function pointLower(stop = true) {
  if (!pointing) return;
  pointing = false;
  if (stop) { try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }
}
function pointOff(stop = true) {
  pointHeld = false;
  if (pointTimer !== null) { clearInterval(pointTimer); pointTimer = null; }
  pointLower(stop);
}
// ท่าของระบบอื่นมาแทนแล้ว / ตาย: เลิกชี้โดยไม่หยุดท่าของเขา ต้องกดปุ่มใหม่ถึงจะชี้อีก
function pointDrop() { pointOff(false); trialEnd(false); }
function pointTick() {
  if (!pointHeld) return;
  // เปิดเมนู / แชททับ เกมอาจไม่บอกตอนปล่อยปุ่ม: ถามเองว่ายังกดอยู่ไหม
  const key = pointKeyNow();
  if (key && !down(key)) { pointOff(); return; }
  const why = pointBlock();
  if (why) { pointLast = `เลิกชี้: ${why}`; pointOff(); return; }
  if (pointMoving()) { pointStill = 0; pointLower(); return; }
  if (!pointing) { if (++pointStill >= POINT_STILL_TICKS && !pointRaise()) pointOff(false); }
  // v1.6.1 ยกมืออยู่ = ไม่หันตามกล้อง (หันทั้งตัวโดยขาไม่ก้าว ดูเหมือนหมุนสิ่งของ) · อยากชี้ทางอื่น ปล่อยแล้วกดใหม่
}
function pointDown() {
  if (trial) { trialEnd(); return; }
  if (pointHeld) return;
  const why = pointBlock();
  if (why) { pointLast = `ไม่ชี้: ${why}`; return; }
  pointHeld = true;
  pointStill = 0;
  pointPos = posNow();
  pointTimer = setInterval(pointTick, POINT_TICK_MS);
  // กดตอนเดินอยู่ = รอให้หยุดก่อน (pointTick ยกมือให้) · ยืนนิ่ง = ยกเลย
  if (!pointMoving() && !pointRaise()) { pointOff(false); notify("ชี้ตอนนี้ไม่ได้"); }
}
// ---------------------------------------------------------------------
// v1.7.0 /posebook (แอดมิน): ไล่เล่นทีละท่า วัดหัวกับมือ แล้วส่งให้เซิร์ฟจดลงบัญชีท่า (แทน /pointscan)
//   แต่ละท่า: ค้างภาพแรก (ช้าสุด) เช็กว่าท่าขึ้นจริงและยาวเท่าไหร่ → เร่งเล่นจนจบ วัดตลอดทาง
//   เซิร์ฟเป็นคนแจกท่า { from: เลขชุด, list: [[เลขท่า, พาธ]] } เครื่องตอบ poseRow ทีละท่า
// ---------------------------------------------------------------------
const SCAN_SLOW = 0.01, SCAN_FAST = 10;   // ช้าสุด / เร็วสุดที่เกมรับ
const SCAN_POLL_MS = 50;
const SCAN_FIRST_MS = 300;      // รอท่าเก่าเฟดออกก่อนวัดภาพแรก
const SCAN_LOAD_MS = 1500;      // รอเกมโหลดท่าได้นานสุด (ลองซ้ำ = 2 เท่า)
const SCAN_RUN_MS = 700;        // ท่าสั้นเร่งน้อยลง ให้มีเวลาวัดอย่างน้อยเท่านี้
const SCAN_END_MS = 150;
const SCAN_CUT_S = 30;          // ท่ายาวกว่านี้ดูแค่ช่วงต้น
const SCAN_BLIND_MS = 3000;     // เกมไม่บอกความยาว: รอจนมือนิ่ง หรือครบเวลานี้
const SCAN_STILL = 6;
const FINGER = (n, side) => { const [a, W] = side === "r" ? ["r", "Right"] : ["l", "Left"], N = n[0].toUpperCase() + n.slice(1); return [`${n}_03_${a}`, `${W}Hand${N}3`, `${W}${N}3`, `${a}_${n}_03`, `${n}3_${a.toUpperCase()}`]; };
let trial = null;               // { list, k, home, base, timer, wait }
function trialEnd(stop = true) {
  const t = trial;
  if (!t) return;
  clearInterval(t.timer);
  if (t.wait !== null) clearTimeout(t.wait);
  trial = null;
  if (stop) { try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }
  if (!t.done) scanSend("poseStop", {});
}
function scanSend(name, data) { try { Events.emitServer(`pkemote:${name}`, data); } catch { /* ไม่เป็นไร */ } }
/** ทำต่อหลังรอ ms · เลิกไปแล้ว = ไม่ทำ */
function trialWait(t, ms, next) {
  t.wait = setTimeout(() => { if (trial === t) { t.wait = null; next(); } }, ms);
}
function trialStart(t) {
  t.wait = null;
  // เดิน = กดปุ่มเดินและตัวขยับจริง (พิมพ์ในเมนูแอดมิน / แชท ตัวไม่ขยับ = สแกนต่อ)
  let was = posNow();
  t.timer = setInterval(() => {
    if (trial !== t) return;
    const now = posNow(), moved = !!(now && was && Math.hypot(now.x - was.x, now.y - was.y, now.z - was.z) > POINT_MOVE_CM);
    was = now;
    if (pointBlock(true) || (moved && walkKeys())) trialEnd();
  }, POINT_TICK_MS);
  trial = t;
}
const trialPlay = (path, rate) => { try { return LocalPlayer.playClip(path, { loop: false, hold: true, rate }) !== false; } catch { return false; } };
function boneAt(...ns) {
  for (const n of ns) { try { const v = LocalPlayer.getBonePosition(n); if (v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z)) return v; } catch { /* ลองชื่อถัดไป */ } }
  return null;
}
/** ตำแหน่งหัวกับมือสองข้างตอนนี้ · null = อ่านไม่ได้ */
function bodyNow() {
  const h = boneAt("head"), r = boneAt("SKT_RightHandSocket", "WandSocket"), l = boneAt("SKT_LeftHandSocket"), p = posNow();
  return h && r && l && p ? { h, r, l, p, tall: h.z - p.z } : null;
}
/** ต่างกันมากสุดกี่ ซม. (มือเทียบหัว + ความสูงหัว) */
const bodyGap = (a, b) => Math.max(Math.abs(a.tall - b.tall), ...["r", "l"].map((s) => Math.hypot(...["x", "y", "z"].map((k) => (a[s][k] - a.h[k]) - (b[s][k] - b.h[k])))));
/** นิ้วชี้ยื่นยาวกว่านิ้วกลางกี่ ซม. (มาก = ชี้นิ้ว) · null = เกมไม่บอกตำแหน่งนิ้ว */
function fingerOut(side, hand) {
  const far = (n) => { const v = boneAt(...FINGER(n, side)); return v ? Math.hypot(v.x - hand.x, v.y - hand.y, v.z - hand.z) : null; };
  const i = far("index"), m = far("middle");
  return i === null || m === null ? null : Math.round((i - m) * 10) / 10;
}
/** มือข้างนี้อยู่ไหน: u = ยกสูงกว่าหัว · f = ยื่นไปข้างหน้า · s = กางข้าง · d = แนบตัว */
function handAt(b, side) {
  let yaw = 0;
  try { yaw = Number(LocalPlayer.getRotation().yaw) || 0; } catch { /* ใช้ 0 */ }
  const x = b[side].x - b.h.x, y = b[side].y - b.h.y, dz = b[side].z - b.h.z;
  const fwd = x * Math.cos(yaw * Math.PI / 180) + y * Math.sin(yaw * Math.PI / 180);
  if (dz > 0) return "u";
  if (dz < -55) return "d";
  return fwd >= 35 ? "f" : Math.hypot(x, y) >= 45 ? "s" : "d";
}
/** ความยาวท่า (วินาที) ที่เกมบอก · 0 = ยังไม่รู้ */
function clipSeconds(path) {
  try {
    const v = LocalPlayer._poseClipProbe(path, 0), len = Number(v && v.clipLength);
    if (!(len > 0)) return 0;
    // บอกชื่อท่าอื่นอยู่ = ท่านี้ยังโหลดไม่เสร็จ
    if (typeof v.clip === "string" && /\//.test(v.clip) && !v.clip.includes(path.split("/").pop().split(".")[0])) return 0;
    return len;
  } catch { return 0; }
}
function scanClip(t) {
  if (t.k >= t.list.length) { t.asking = true; scanSend("poseMore", {}); return; }   // รอชุดต่อไปจากเซิร์ฟ
  const [i, path, slow] = t.list[t.k];
  const done = (row) => {
    // ท่าที่เดินเองพาตัวออกไป: กลับจุดเริ่ม
    const p = posNow();
    if (p && Math.hypot(p.x - t.home.x, p.y - t.home.y) > 150) { try { LocalPlayer.setPosition(t.home.x, t.home.y, t.home.z); } catch { /* ไม่เป็นไร */ } }
    scanSend("poseRow", { i, ...row }); t.k++; scanClip(t);
  };
  if (!trialPlay(path, SCAN_SLOW)) { trialWait(t, SCAN_POLL_MS, () => done({ bad: true })); return; }
  const canLen = typeof LocalPlayer._poseClipProbe === "function", at0 = posNow();
  let ms = 0;
  const load = () => {
    ms += SCAN_POLL_MS;
    const len = canLen ? clipSeconds(path) : 0;
    if (ms < SCAN_FIRST_MS || (canLen && !len && ms < SCAN_LOAD_MS * (slow ? 2 : 1))) { trialWait(t, SCAN_POLL_MS, load); return; }
    const first = bodyNow();
    if (!first) { done({ none: true }); return; }
    run(first, len);
  };
  const run = (first, len) => {
    const cut = len > SCAN_CUT_S, rate = len ? Math.max(1, Math.min(SCAN_FAST, len * 1000 / SCAN_RUN_MS)) : SCAN_FAST;
    if (!trialPlay(path, rate)) { done({ bad: true }); return; }
    const end = len ? Math.min(len, SCAN_CUT_S) * 1000 / rate + SCAN_END_MS : SCAN_BLIND_MS;
    const seen = [first], hands = { r: [handAt(first, "r")], l: [handAt(first, "l")] }, fing = { r: fingerOut("r", first.r), l: fingerOut("l", first.l) };
    let el = 0, still = 0;
    const poll = () => {
      el += SCAN_POLL_MS;
      const b = bodyNow();
      if (b) {
        still = bodyGap(seen[seen.length - 1], b) < 0.5 ? still + 1 : 0;
        seen.push(b); for (const s of ["r", "l"]) hands[s].push(handAt(b, s));
      }
      if (el < end && !(!len && still >= SCAN_STILL)) { trialWait(t, SCAN_POLL_MS, poll); return; }
      finish();
    };
    const finish = () => {
      const last = seen[seen.length - 1], n = seen.length;
      const often = (a) => ["u", "f", "s", "d"].filter((c) => a[0] === c || a[n - 1] === c || a.filter((x) => x === c).length >= n * 0.2).join("");
      const talls = seen.map((b) => b.tall).sort((a, b) => a - b), p = posNow();
      const move = Math.max(...seen.map((b) => bodyGap(first, b)));
      done({
        drop: Math.round(t.base.tall - talls[Math.floor(n / 2)]), r: often(hands.r), l: often(hands.l),
        a: [hands.r[0] + hands.l[0], cut ? "" : hands.r[n - 1] + hands.l[n - 1]],
        f: [fing.r, fing.l, ...(cut ? [null, null] : [fingerOut("r", last.r), fingerOut("l", last.l)])],
        move: Math.round(move), loop: cut ? null : Math.round(bodyGap(first, last)), sec: Math.round(len * 10) / 10, cut,
        go: p && at0 ? Math.round(Math.hypot(p.x - at0.x, p.y - at0.y)) : 0,
        // ไม่ต่างจากยืนเฉยเลย หรือเกมไม่ยอมบอกความยาว = อาจยังไม่ขึ้น ให้เซิร์ฟส่งมาลองใหม่ช้าๆ
        sure: !(canLen && !len) && !(move < 2 && bodyGap(t.base, first) < 2),
      });
    };
    trialWait(t, SCAN_POLL_MS, poll);
  };
  trialWait(t, SCAN_POLL_MS, load);
}
// ระบบอื่นจะใช้ตัวเราเล่นท่า (เช่น ▶ ลองท่า / ลองถือของ ของ Portkey_Bag) = พักสแกน ไม่ไปหยุดท่าของเขา
Events.on("portkey:poseBusy", () => { if (trial) trialEnd(false); });
Events.on("pkemote:pose", (raw) => {
  const d = parse(raw) || {};
  if (!Array.isArray(d.list)) return;
  if (d.more) {
    // ชุดต่อไป: เลิกไปแล้วระหว่างรอ = ไม่เริ่มเอง
    if (!trial || !trial.asking) { if (d.list.length) scanSend("poseStop", {}); return; }
    trial.asking = false; trial.k = 0; trial.list = d.list;
    if (d.list.length) { scanClip(trial); return; }
    trial.done = true; trialEnd();
    return;
  }
  if (trial) trial.done = true;   // สั่งเริ่มซ้ำ: ไม่ต้องบอกว่าพัก
  pointOff(); trialEnd();
  const why = pointBlock(true), b = bodyNow();
  if (why || !b) { scanSend("poseStop", {}); probe2Send([`/posebook: เริ่มไม่ได้ เพราะ${why || "เกมไม่บอกตำแหน่งมือ"}`]); return; }
  trialStart({ list: d.list, k: 0, home: b.p, base: b, asking: false, done: false });
  scanClip(trial);
});
Events.on("pkemote:pointspeed", (raw) => {
  const v = Number((parse(raw) || {}).rate);
  if (!(v >= 0.01 && v <= 3)) return;
  pointRate = v;
  if (pointing) pointRaise();
});
// คำสั่งที่มีจริงในเครื่องแต่คู่มือไม่ได้เขียน: เก็บไม้ / หยุดท่ากลางทาง
Events.on("pkemote:pointprobe", () => {
  let names = [];
  try { names = probeNames(LocalPlayer).filter((n) => !n.startsWith("__") && /wand|weapon|holster|stow|sheath|clip|montage|pause|freeze|seek|rate/i.test(n)).sort(); } catch { names = []; }
  const lines = [];
  for (let i = 0; i < names.length; i += 6) lines.push("  " + names.slice(i, i + 6).join(", "));
  // v1.6.2 ดูข้างใน LocalPlayer.wand (อ่านอย่างเดียว ไม่เรียกใช้)
  let w;
  try { w = LocalPlayer.wand; } catch (e) { w = undefined; lines.push(`  wand: อ่านไม่ได้ ${String((e && e.message) || e).slice(0, 60)}`); }
  if (typeof w === "function") lines.push("  " + probeSig(LocalPlayer, "wand"));
  else if (w && typeof w === "object") {
    const inside = probeNames(w).filter((n) => !n.startsWith("__") && !["constructor", "hasOwnProperty", "isPrototypeOf", "propertyIsEnumerable", "toLocaleString", "toString", "valueOf"].includes(n)).sort();
    lines.push(`  ข้างใน wand (${inside.length}):`);
    for (let i = 0; i < Math.min(inside.length, 48); i += 6) lines.push("    " + inside.slice(i, i + 6).join(", "));
    lines.push("  ค่า wand: " + probeShow(w));
  } else lines.push("  ค่า wand: " + probeShow(w));
  probe2Send([`ในเครื่องเรา: คำสั่งเกี่ยวกับไม้ / หยุดท่า (${names.length})`, ...lines]);
});

(function bindPoint() {
  try {
    if (typeof Keybinds !== "undefined" && Keybinds && typeof Keybinds.define === "function") {
      Keybinds.define(POINT_ID, { label: "Point (ชี้มือ)", category: "Portkey", key: POINT_KEY });
      Events.on("keybindPressed", (id) => { if (id === POINT_ID) pointDown(); });
      Events.on("keybindReleased", (id) => { if (id === POINT_ID) pointOff(); });
      pointBinding = "keybind";
      return;
    }
  } catch (e) { console.warn(`[${RES}] keybind point failed`, e); }
  try {
    Key.bind(POINT_KEY, "both", (_, state) => { if (state === "down") pointDown(); else pointOff(); });
    pointBinding = "key";
  } catch (e) { console.warn(`[${RES}] bind ${POINT_KEY} failed`, e); }
})();
Events.on("pkemote:pointcheck", () => {
  const key = pointKeyNow(), why = pointBlock();
  probe2Send([
    pointBinding ? `ปุ่มชี้: ${key ? keyName(key) : "ยังไม่ได้ตั้งปุ่ม"}${pointBinding === "keybind" ? " (เปลี่ยนได้ในหน้า Controls ของเกม หมวด Portkey)" : ""}` : "ปุ่มชี้: ✖ เกมไม่ให้ผูกปุ่ม",
    why ? `ตอนนี้: ✖ ชี้ไม่ได้ เพราะ${why}` : "ตอนนี้: ✔ ชี้ได้ (ยืนนิ่งแล้วกดค้าง)",
    `ครั้งล่าสุด: ${pointLast} · ความเร็วท่า ${pointRate}`,
  ]);
});

// ---------------------------------------------------------------------
// ปุ่ม
// ---------------------------------------------------------------------
const onMenu = () => {
  if (view) { closeView(); return; }
  if (adminOpen || place) return;
  if (!(current && current.hold)) { try { Events.emitServer("pkemote:unhold", {}); } catch { /* ไม่เป็นไร */ } }
  Events.emitServer("pkemote:open", {});
};
// v1.3.2 X = หยุดท่า และเก็บของในมือที่ค้าง แม้ไม่ได้เล่นท่าอยู่ (เซิร์ฟเก็บเฉพาะของที่เมนูนี้ให้ถือ)
const onStop = () => {
  if (view) return;
  trialEnd();
  const stale = !(current && current.hold);
  stopAll();
  if (stale) { try { Events.emitServer("pkemote:unhold", {}); } catch { /* ไม่เป็นไร */ } }
};
const onPlace = () => {
  if (view) return;
  if (place) endPlace(true); else startPlace();
};
function bindKeys(keys) {
  for (const [k, h] of bound) { try { Key.unbind(k, "down", h); } catch { /* ไม่เป็นไร */ } }
  bound.length = 0;
  const add = (k, h) => {
    k = String(k || "").toLowerCase();
    if (!k) return;
    try { Key.bind(k, h); bound.push([k, h]); } catch (e) { console.warn(`[${RES}] bind ${k} failed`, e); }
  };
  add(keys.menu, onMenu);
  add(keys.stop, onStop);
  add(keys.place, onPlace);
}
Events.on("pkemote:me", (raw) => {
  const d = parse(raw);
  if (!d || !d.keys) return;
  const keysChanged = !me || JSON.stringify(me.keys) !== JSON.stringify(d.keys);
  me = d;
  if (keysChanged) bindKeys(d.keys);
  if (view && view.ready) Web.emit(view.id, "pk:boot", { keys: me.keys });
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
bindKeys({ menu: "f3", stop: "x", place: "g" });
let helloTries = 0;
const helloTimer = setInterval(() => {
  if (me || helloTries++ > 20) return clearInterval(helloTimer);
  Events.emitServer("pkemote:hello", {});
}, 3000);
Events.emitServer("pkemote:hello", {});

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  clearInterval(helloTimer);
  closeView();
  stopAll();
  showHint(false);
});

// ---------------------------------------------------------------------
// v1.3.3 /emoteprobe (ฝั่งเครื่องผู้เล่น): อ่านอย่างเดียว ไม่เสกอะไร
// ---------------------------------------------------------------------
function probeNames(o) {
  const out = new Set();
  for (let cur = o; cur && cur !== Object.prototype && cur !== Function.prototype; cur = Object.getPrototypeOf(cur)) {
    let names = [];
    try { names = Object.getOwnPropertyNames(cur); } catch { names = []; }
    for (const n of names) out.add(n);
  }
  return [...out];
}
const JS_BUILTINS = new Set(["Object", "Function", "Array", "Reflect", "Proxy", "Promise", "Symbol", "WebAssembly", "Atomics", "Intl", "JSON", "Math"]);
Events.on("pkemote:probe", () => {
  const g = typeof globalThis !== "undefined" ? globalThis : this;
  const creators = [];
  for (const n of probeNames(g)) {
    if (!/^[A-Z]/.test(n) || JS_BUILTINS.has(n)) continue;
    let v = null;
    try { v = g[n]; } catch { v = null; }
    if (!v || (typeof v !== "object" && typeof v !== "function")) continue;
    try { if (typeof v.create === "function" || typeof v.spawn === "function") creators.push(n); } catch { /* อ่านไม่ได้ */ }
  }
  let local = [];
  try { local = probeNames(LocalPlayer).filter((n) => { try { return !n.startsWith("__") && typeof LocalPlayer[n] === "function" && /clip|anim|emote|scale|look|appear|clone|copy|preview|spawn|mesh|model/i.test(n); } catch { return false; } }); } catch { local = []; }
  try { Events.emitServer("pkemote:probeRes", { creators: creators.sort(), local: local.sort() }); } catch { /* ไม่เป็นไร */ }
});

// ---------------------------------------------------------------------
// v1.3.4 /emoteprobe2 (ฝั่งเครื่องผู้เล่น)
// ---------------------------------------------------------------------
const PROBE2_LOCAL = ["emotePreview", "_ghostLookProbe", "_scaleProbe", "_proxyAnimProbe", "_lookProbe", "_poseClipProbe", "_appearanceDigest", "getScale"];
const PROBE2_SYSTEMS = ["Blueprints", "Fx", "Shapes", "Billboards", "Brewing"];
function probeShow(v) {
  if (v === undefined) return "undefined";
  let t = "";
  try { t = JSON.stringify(v); } catch { t = ""; }
  if (!t) { try { t = String(v); } catch { t = "?"; } }
  if (v && typeof v === "object") { try { const fns = probeNames(v).filter((n) => !n.startsWith("__") && typeof v[n] === "function" && !JS_BUILTINS.has(n) && n !== "constructor").slice(0, 12); if (fns.length) t += ` คำสั่ง: ${fns.join(", ")}`; } catch { /* ไม่เป็นไร */ } }
  return t.replace(/\s+/g, " ").slice(0, 160);
}
function probeSig(o, n) {
  let fn = null;
  try { fn = o && o[n]; } catch { fn = null; }
  if (typeof fn !== "function") return `${n}: ไม่มี`;
  let src = "";
  try { src = Function.prototype.toString.call(fn).replace(/\s+/g, " ").slice(0, 120); } catch { src = "?"; }
  return `${n}(ใส่ ${fn.length} ค่า) ${src}`;
}
function probeCall(o, n, variants) {
  let fn = null;
  try { fn = o && o[n]; } catch { fn = null; }
  if (typeof fn !== "function") return { line: `${n}: ไม่มีคำสั่ง`, value: undefined };
  const errs = [];
  for (const [how, args] of variants) {
    try { const r = fn.apply(o, args); return { line: `${n}(${how}): ✔ ได้ค่า ${probeShow(r)}`, value: r, ok: true }; }
    catch (e) { errs.push(`${how}: ${String((e && e.message) || e).slice(0, 80)}`); }
  }
  return { line: `${n}: ✖ ${errs.join(" · ")}`, value: undefined };
}
const probe2Send = (lines) => { try { Events.emitServer("pkemote:probe2Res", { lines }); } catch { /* ไม่เป็นไร */ } };
Events.on("pkemote:probe2", (raw) => {
  const d = parse(raw) || {};
  const clip = String(d.clip || "");
  const ms = Math.max(3000, Math.min(20000, Number(d.ms) || 10000));
  const g = typeof globalThis !== "undefined" ? globalThis : this;
  const lines = ["ในเครื่องเรา: วิธีเรียกคำสั่ง"];
  for (const n of PROBE2_LOCAL) lines.push("  " + probeSig(LocalPlayer, n));
  for (const n of PROBE2_SYSTEMS) {
    let v = null;
    try { v = g && g[n]; } catch { v = null; }
    if (!v) continue;
    const fns = probeNames(v).filter((k) => { try { return !k.startsWith("__") && typeof v[k] === "function" && k !== "constructor"; } catch { return false; } }).slice(0, 30);
    lines.push(`ระบบ ${n}: ${fns.join(", ") || "(ไม่มีคำสั่ง)"}`);
  }
  // คำสั่งลองที่ไม่ต้องใส่ค่า: เรียกดูว่าได้อะไรกลับมา
  for (const n of ["getScale", "_scaleProbe", "_ghostLookProbe", "_lookProbe", "_proxyAnimProbe"]) {
    let fn = null;
    try { fn = LocalPlayer[n]; } catch { fn = null; }
    if (typeof fn === "function" && fn.length === 0) lines.push("  ลอง " + probeCall(LocalPlayer, n, [["", []]]).line);
  }
  const pv = clip ? probeCall(LocalPlayer, "emotePreview", [["ท่า", [clip]], ["ท่า, วนซ้ำ", [clip, { loop: true }]], ["{clip}", [{ clip, loop: true }]]]) : { line: "emotePreview: ไม่มีท่าให้ลอง" };
  lines.push("C. ลอง " + pv.line);
  probe2Send(lines);
  if (!pv.ok) return;
  setTimeout(() => {
    const v = pv.value;
    let stop = null;
    if (v && typeof v === "object") for (const m of ["stop", "destroy", "remove", "close", "end"]) { try { if (typeof v[m] === "function") { v[m](); stop = `ผลที่ได้.${m}()`; break; } } catch { /* ลองอันถัดไป */ } }
    if (!stop) stop = probeCall(LocalPlayer, "emotePreview", [["null", [null]], ["false", [false]], ["ไม่ใส่ค่า", []]]).line;
    probe2Send([`C. หยุด emotePreview หลัง ${ms / 1000} วิ: ${stop}`]);
  }, ms);
});

// ---------------------------------------------------------------------
// v1.4.2 /emotepvoff: ปิดตัวโคลนที่ค้างจากแชท · /emoteprobe4: ลองวิธีปิดทีละแบบ (แบบละ 4 วิ)
// ---------------------------------------------------------------------
// v1.5.1 /emote: เครื่องเราตอบว่าตอนนี้ปิดการเดินอยู่ไหม
Events.on("pkemote:status", () => {
  probe2Send([walkLocked ? `การเดิน: ปิดอยู่ (กำลังเล่นท่า ${current ? current.name : "ปรับตำแหน่ง"}) · กด ${keyName(me && me.keys.stop)} เพื่อเลิกท่า` : "การเดิน: ปกติ (ไม่ได้เล่นท่าจากเมนู)"]);
});
Events.on("pkemote:pvoff", () => {
  const res = hideClone({ force: true });
  probe2Send(["/emotepvoff ในเครื่องเรา:", ...res.map((l) => "  " + l), "ถ้าตัวโคลนยังอยู่ ลอง /emoteprobe4 แล้วบอกเลขแบบที่ทำให้หายนะคะ"]);
});
const PROBE4_STEP_MS = 4000;
Events.on("pkemote:probe4", (raw) => {
  const d = parse(raw) || {};
  const clip = String(d.clip || "");
  if (!clip || typeof LocalPlayer.emotePreview !== "function") { probe2Send(["/emoteprobe4: เกมไม่มี emotePreview หรือไม่มีท่าให้ลอง"]); return; }
  hideClone({ force: true });
  const pinned = pinnedNow();
  const steps = hideTries(clip);
  if (!pinned) {
    steps.push(["หยุดท่าตัวเรา (stopEmote)", () => LocalPlayer.stopEmote()]);
    steps.push(["เล่นท่าตัวเราแล้วหยุด", () => { LocalPlayer.playClip(clip, { loop: true }); LocalPlayer.stopEmote(); }]);
  }
  probe2Send([`/emoteprobe4 ในเครื่องเรา: ลองปิดตัวโคลน ${steps.length} แบบ แบบละ ${PROBE4_STEP_MS / 1000} วิ`, pinned ? "ตัวถูกตรึงอยู่ จึงไม่ลองแบบหยุดท่าตัวเรา" : "ดูว่าตัวโคลนหายตอนแชทขึ้นแบบที่เท่าไหร่"]);
  steps.forEach(([how, run], i) => {
    setTimeout(() => { previewCall({ clip, show: true, scale: CLONE_SCALE }); }, i * PROBE4_STEP_MS);
    setTimeout(() => {
      let r;
      try { r = run(); } catch (e) { probe2Send([`แบบที่ ${i + 1}: ${how} ✖ ${String((e && e.message) || e).slice(0, 80)}`]); return; }
      probe2Send([`แบบที่ ${i + 1}: ${how} → ${probeShow(r).slice(0, 100)}`]);
    }, i * PROBE4_STEP_MS + PROBE4_STEP_MS / 2);
  });
  setTimeout(() => {
    hideClone({ force: true });
    probe2Send(["/emoteprobe4 จบแล้ว · แบบไหนทำให้ตัวโคลนหาย บอกเลขแบบนั้นมานะคะ (ถ้าไม่หายสักแบบ ก็บอกได้ค่ะ)"]);
  }, steps.length * PROBE4_STEP_MS);
});

// ---------------------------------------------------------------------
// v1.3.5 /emoteprobe3 (ฝั่งเครื่องผู้เล่น)
//   ลองทุกแบบที่ไล่ไว้ (ไม่หยุดที่แบบแรก เพราะคำสั่งลองของเกมตอบ ok แม้ไม่ได้ทำอะไร) · ผลเป็นค่าที่เกมตอบ ย่อเหลือ 120 ตัวอักษร
// ---------------------------------------------------------------------
function probeEach(o, n, variants) {
  let fn = null;
  try { fn = o && o[n]; } catch { fn = null; }
  if (typeof fn !== "function") return [`${n}: ไม่มีคำสั่ง`];
  const out = [];
  for (const [how, args] of variants) {
    try { out.push(`${n}(${how}): ✔ ${probeShow(fn.apply(o, args)).slice(0, 120)}`); }
    catch (e) { out.push(`${n}(${how}): ✖ ${String((e && e.message) || e).slice(0, 80)}`); }
  }
  return out;
}
const isShown = (v) => !!(v && typeof v === "object" && v.visible === true);
Events.on("pkemote:probe3", (raw) => {
  const d = parse(raw) || {};
  const clip = String(d.clip || "");
  const ms = Math.max(3000, Math.min(20000, Number(d.ms) || 10000));
  const first = ["รอบ 3 ในเครื่องเรา"];
  first.push(...probeEach(LocalPlayer, "_ghostLookProbe", [["", []]]).map((l) => "1. " + l));
  probe2Send(first);
  // ให้เกมสร้างตัวโคลนเสร็จก่อน แล้วค่อยลองย่อและเล่นท่า
  setTimeout(() => {
    const lines = [];
    lines.push(...probeEach(LocalPlayer, "_scaleProbe", [["0.5", [0.5]], ["{scale:0.5}", [{ scale: 0.5 }]], ["0, 0.5", [0, 0.5]], ["{index:0,scale:0.5}", [{ index: 0, scale: 0.5 }]]]).map((l) => "2. " + l));
    if (clip) {
      lines.push(...probeEach(LocalPlayer, "_poseClipProbe", [["ท่า", [clip]], ["ท่า, วนซ้ำ", [clip, { loop: true }]], ["{clip}", [{ clip, loop: true }]], ["0, ท่า", [0, clip]]]).map((l) => "3. " + l));
      lines.push(...probeEach(LocalPlayer, "_proxyAnimProbe", [["ท่า", [clip]], ["{clip}", [{ clip, loop: true }]], ["0, ท่า", [0, clip]]]).map((l) => "3. " + l));
    }
    // emotePreview: ไล่แบบจนกว่าเกมตอบว่าแสดงอยู่ (visible: true)
    let shown = "";
    let fn = null;
    try { fn = LocalPlayer.emotePreview; } catch { fn = null; }
    if (typeof fn === "function" && clip) {
      const tries = [
        ["{clip,visible}", [{ clip, loop: true, visible: true }]], ["{clip,show}", [{ clip, show: true }]], ["{path}", [{ path: clip, loop: true }]],
        ["{anim}", [{ anim: clip, loop: true }]], ["{clip,backdrop}", [{ clip, backdrop: true }]], ["ท่า, true", [clip, true]],
        ["true", [true]], ["\"show\"", ["show"]], ["\"open\"", ["open"]],
      ];
      for (const [how, args] of tries) {
        let r;
        try { r = fn.apply(LocalPlayer, args); } catch (e) { lines.push(`4. emotePreview(${how}): ✖ ${String((e && e.message) || e).slice(0, 80)}`); continue; }
        lines.push(`4. emotePreview(${how}): ${isShown(r) ? "✔ แสดงอยู่" : "ยังไม่แสดง"} ${probeShow(r).slice(0, 100)}`);
        if (isShown(r)) { shown = how; break; }
      }
    } else lines.push("4. emotePreview: ไม่มีคำสั่ง หรือไม่มีท่าให้ลอง");
    probe2Send(lines.length ? lines : ["(ไม่มีผล)"]);
    setTimeout(() => {
      const end = [];
      try { if (typeof LocalPlayer.emotePreview === "function") end.push(`5. ปิด emotePreview(null): ${probeShow(LocalPlayer.emotePreview(null)).slice(0, 120)}`); } catch (e) { end.push(`5. ปิด emotePreview: ✖ ${String((e && e.message) || e).slice(0, 80)}`); }
      end.push(shown ? `สรุป: emotePreview แสดงได้ด้วยแบบ ${shown}` : "สรุป: emotePreview ยังไม่แสดงสักแบบ");
      probe2Send(end);
    }, ms);
  }, 1500);
});
