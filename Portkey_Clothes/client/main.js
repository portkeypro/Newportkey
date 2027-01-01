// =====================================================================
// Portkey_Clothes (ฝั่งผู้เล่น)  v1.2.1  (ย้ายมาจาก Portkey_character 1.2.4)
// - ร้านชุด: เปิดจาก NPC ของ Portkey_Shop (กด E) หน้าต่างอยู่ซ้ายจอ ตัวละครอยู่ขวาไม่โดนบัง · ลองใส่ได้
// - เดินเข้าใกล้ตู้เสื้อผ้า / ร้านตัดผม = ป้าย "F ตู้เสื้อผ้า" · กด F เปิด
// - กด F4 = วงล้อถอดชุดทีละชิ้น (คลิกช่อง = ถอด · F4 / Esc / คลิกขวา = ปิด)
// - รูปชุด: ถ้าเว็บไม่มีรูป ถ่ายตัวละครของเราใส่ชุดนั้นด้วย Portrait ของ ArcaneMP (ถ่ายไม่ได้ = ใช้ไอคอนหมวดแทน)
// - ปุ่ม F ใช้ร่วมกับ resource อื่น (portkey:fClaim): ป้ายที่ใกล้ที่สุดเท่านั้นที่ขึ้นและรับปุ่ม
// - ร้านตัดผม: กด F = นั่งเก้าอี้ แก้ผม / หนวดเครา / ผิวหน้า / คิ้ว ด้วย Creator ของ ArcaneMP (บันทึก = commit · ยกเลิก = คืนหน้าตาเดิม)
// - แอดมินลองชุดในเมนู ADMIN › 👗 ร้านชุด: กล้องถอยดูทั้งตัว หมุนตัวได้ (แบบเมนูชุดประจำบ้านของหอพัก)
// แสดงผลอย่างเดียว ทุกการตัดสินใจส่งไปให้เซิร์ฟเวอร์ตรวจ
// =====================================================================

const RES = "Portkey_Clothes";
const UI = (page) => `fw://resources/${RES}/ui/${page}.html`;

let me = null;              // { keys: { use, wheel }, rangeCm, points: [{ id, kind, name, x, y, z, r }] }
let otherUi = false, adminUi = false;
let near = null;            // จุดที่ใกล้ที่สุดตอนนี้ { pt, d }
let promptView = null, promptReady = false, lastPrompt = "";
let view = null;            // { id, page: "wardrobe"|"wheel", ready, data }
let selfEmit = false;
const bound = [];

function parse(p) { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } }
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
function uiOpen(open) { selfEmit = true; try { Events.emit("portkey:uiOpen", open); Events.emit("portkey:shopOpen", open); } finally { selfEmit = false; } }   // shopOpen = Portkey_Bag ไม่เปิดกระเป๋าซ้อน
// กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
let hudHid = false;
Events.on("portkey:hudHide", (raw) => {
  const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
  for (const v of [promptView]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
});
Events.on("portkey:uiOpen", (open) => {
  if (selfEmit) return;
  otherUi = !!open && open !== "false";
  if (!otherUi) fitStop();   // ปิดเมนู ADMIN = เลิกโหมดลองชุดของแอดมิน
});
Events.on("portkey:adminOpen", (open) => { adminUi = !!open && open !== "false"; if (adminUi && view) closeView(true); });
const blocked = () => otherUi || adminUi || !!view || !!barber || !!seatEd || fit.on;
let barber = null;          // { id, seat, tabs, ... } ระหว่างนั่งร้านตัดผม
let seatEd = null;          // { id, seat } แอดมินกำลังจัดที่นั่ง
const down = (k) => { try { return Key.isDown(k) ? 1 : 0; } catch { return 0; } };
// v1.1.1 ล็อกให้แน่น: ทั้ง lockControls และหยุดการเดินของตัวละคร (กด A/D แล้วไม่เดิน)
let inputHeld = 0;
function lockControls(on) {
  try { Game.lockControls(on); } catch { /* ไม่เป็นไร */ }
  if (on) { if (inputHeld++ === 0) { try { LocalPlayer.stopPlayerInput(); } catch { /* ไม่เป็นไร */ } } }
  else if (inputHeld > 0 && --inputHeld === 0) { try { LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ } }
}

// ปุ่ม F แชร์กับ resource อื่น: ทุกเฟรมที่มีป้าย ส่งระยะ (ซม.) ไปบอก ที่ใกล้สุดได้ปุ่ม
const claims = {};
Events.on("portkey:fClaim", (raw) => { const c = parse(raw); if (c && c.res && c.res !== RES) claims[c.res] = { d: Number(c.d), t: Date.now() }; });
function iAmNearest(d) { const now = Date.now(); for (const c of Object.values(claims)) if (now - c.t < 250 && c.d < d) return false; return true; }
function claim(d) { try { Events.emit("portkey:fClaim", { res: RES, d }); } catch { /* ไม่เป็นไร */ } }

// ---------------------------------------------------------------------
// ป้าย "F ร้านชุด" / "F ตู้เสื้อผ้า"
// ---------------------------------------------------------------------
function findNear(pos) {
  if (!me || !pos) return null;
  const feet = pos.z - 95;
  let best = null, bd = Infinity;
  for (const pt of me.points || []) {
    if (Math.abs(pt.z - feet) > 250) continue;
    const d = Math.hypot(pt.x - pos.x, pt.y - pos.y);
    if (d <= (pt.r || me.rangeCm || 200) && d < bd) { bd = d; best = { pt, d }; }
  }
  return best;
}
function project(p) {
  let W = 1920, H = 1080;
  try { const sz = Web.getScreenSize(); if (sz && sz.width) { W = sz.width; H = sz.height; } } catch { /* ค่าเริ่มต้น */ }
  try {
    if (typeof Camera.worldToScreen === "function") {
      const f = Camera.worldToScreen(p);
      if (f === null) return null;
      if (f && Number.isFinite(f.x)) return { x: f.x, y: f.y };
    }
  } catch { /* ใช้วิธีคำนวณเอง */ }
  let cam = null;
  try { cam = Camera.capture(); } catch { cam = null; }
  if (!cam || !cam.position || !cam.rotation) return null;
  const R = Math.PI / 180, yaw = cam.rotation.yaw * R, pitch = cam.rotation.pitch * R;
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const fwd = { x: cp * cy, y: cp * sy, z: sp }, right = { x: -sy, y: cy, z: 0 }, up = { x: -sp * cy, y: -sp * sy, z: cp };
  const d = { x: p.x - cam.position.x, y: p.y - cam.position.y, z: p.z - cam.position.z };
  const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z;
  if (depth < 30) return null;
  const focal = (W / 2) / Math.tan((((cam.lens && cam.lens.fov) || 90) * R) / 2);
  return { x: (W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth) / W, y: (H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth) / H };
}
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
function hubPrompt() {
  if (!me || !near || blocked()) return fpShow(null);
  const k = near.pt.kind === "barber" ? "barber" : "wardrobe", label = { wardrobe: "ตู้เสื้อผ้า", barber: "ร้านตัดผม" }[k], name = String(near.pt.name || "");
  return fpShow({ id: `Portkey_Clothes.${k}`, x: near.pt.x, y: near.pt.y, z: near.pt.z, d: near.d, name: name.startsWith(label) ? name.slice(label.length).trim() : name, key: me.keys.use, text: `${label} {ชื่อ}`, zCm: 140 });
}
function sendPrompt() {
  const hub = hubPrompt();
  if (promptView === null || !promptReady) return;
  let msg = { show: false };
  if (me && near && !blocked() && !hub) {
    const at = project({ x: near.pt.x, y: near.pt.y, z: near.pt.z + 140 });
    if (at && at.x > -0.1 && at.x < 1.1 && at.y > -0.1 && at.y < 1.1) {
      const label = { wardrobe: "ตู้เสื้อผ้า", barber: "ร้านตัดผม" }[near.pt.kind] || "";
      msg = { show: true, key: me.keys.use, label, sub: near.pt.name, x: at.x, y: at.y };
    }
  }
  const js = JSON.stringify(msg);
  if (js === lastPrompt) return;
  lastPrompt = js;
  Web.emit(promptView, "pr:show", msg);
}
function ensurePrompt() {
  if (promptView !== null) return;
  try { promptView = Web.createView(UI("prompt"), { focus: false, zIndex: 7 }); } catch (e) { console.warn(`[${RES}] cannot create prompt view`, e); promptView = null; return; }
  const id = promptView;
  Web.on(id, "pr:ready", () => { if (promptView !== id) return; promptReady = true; lastPrompt = ""; sendPrompt(); });
}
setInterval(() => {
  if (!me) return;
  let pos = null;
  try { pos = LocalPlayer.getPosition(); } catch { pos = null; }
  near = blocked() ? null : findNear(pos);
  if (near) { claim(near.d); if (!fpHub() && !iAmNearest(near.d)) near = null; }
  sendPrompt();
}, 50);

// ---------------------------------------------------------------------
// หน้าต่าง (ร้าน / ตู้ หรือ วงล้อ) เปิดได้ทีละหน้า
// ---------------------------------------------------------------------
function closeView(tellServer) {
  if (!view) return;
  const v = view;
  view = null;
  spin = 0;
  try { Web.destroyView(v.id); } catch { /* ปิดไปแล้ว */ }
  if (v.page === "wardrobe") camOff();
  if (v.page === "barber") endBarber(false, true);
  uiOpen(false);
  if (tellServer && (v.page === "wardrobe" || v.page === "barber")) Events.emitServer("pkclo:closed", {});
  sendPrompt();
}
const FORWARD = ["try", "buy", "wear", "off", "on", "segOff", "segOn", "setSave", "setWear", "setDel"];
function openView(page, data) {
  if (view && view.page === page) { view.data = data; if (view.ready) Web.emit(view.id, "pk:data", data); return; }
  closeView(true);
  let id;
  try { id = Web.createView(UI(page), { focus: true, zIndex: 120 }); } catch (e) { notify(`[${RES}] เปิดหน้าต่างไม่ได้`); return; }
  view = { id, page, ready: false, data };
  uiOpen(true);
  sendPrompt();
  if (page === "wardrobe") camOn();
  Web.on(id, "pk:ready", () => {
    if (!view || view.id !== id) return;
    view.ready = true;
    Web.emit(id, "pk:boot", { wheelKey: me ? me.keys.wheel : "f4", camera: !!cam.on });
    Web.emit(id, "pk:data", view.data);
    if (page === "wardrobe") baseLook = null;   // เปิดใหม่ = ถ่ายรูปด้วยหน้าตาล่าสุด
  });
  Web.on(id, "pk:close", () => { if (view && view.id === id && !(barber && barber.wait)) closeView(true); });
  Web.on(id, "pk:thumbs", (raw) => { if (view && view.id === id) wantThumbs(parse(raw)); });
  Web.on(id, "pk:camera", (raw) => { if (view && view.id === id) camFrame(parse(raw)); });
  Web.on(id, "pk:rotate", (raw) => { if (view && view.id === id) turnBy(Number((parse(raw) || {}).yaw) || 0); });
  Web.on(id, "pk:spin", (raw) => { if (view && view.id === id) spin = Math.max(-1, Math.min(1, Math.trunc(Number((parse(raw) || {}).dir) || 0))); });
  if (page === "barber") {
    Web.on(id, "pk:opt", (raw) => { if (view && view.id === id) barberOpt(parse(raw)); });
    Web.on(id, "pk:save", () => { if (view && view.id === id) barberFinish(true); });
  }
  for (const ev of FORWARD) {
    Web.on(id, `pk:${ev}`, (raw) => { const p = parse(raw); Events.emitServer(`pkclo:${ev}`, p && typeof p === "object" ? p : {}); });
  }
}
Events.on("pkclo:ui", (raw) => { const d = parse(raw); if (d && d.mode) openView("wardrobe", d); });
Events.on("pkclo:wheel", (raw) => {
  const d = parse(raw); if (!d) return;
  if (view && view.page === "wheel") { view.data = d; if (view.ready) Web.emit(view.id, "pk:data", d); return; }
  if (blocked()) return;
  openView("wheel", d);
});
Events.on("pkclo:toast", (raw) => {
  const d = parse(raw); if (!d) return;
  if (view && view.ready) Web.emit(view.id, "pk:toast", d); else notify(d.msg, d.ok);
});

// ---------------------------------------------------------------------
// รูปชุด: ถ่ายตัวละครของเรา (หน้าตาเดิม) ใส่ชุดชิ้นนั้น ทีละรูป เก็บไว้ทั้งรอบที่เล่น
// ---------------------------------------------------------------------
const THUMB_POSE = "/Game/Animation/Human/PhotoMode/Hu_PhotoMode_Stand3_01_pose_anm.Hu_PhotoMode_Stand3_01_pose_anm";
const FRAMING = { Outfit: "body", Back: "body", Head: "bust", Neck: "bust", Face: "face", Hand: "waist" };
const thumbs = new Map();   // gear id -> data URI ("" = ถ่ายไม่ได้)
const queue = [];
let shooting = null, baseLook = null, portraitOk = true;
// v1.5.0 ของตกแต่งจากม็อด: ปีก/หน้ากากทำมาในช่องแว่นตา · ถ่ายหูแมวกับหน้ากากใกล้ ๆ
const MOD_FACE_RX = /^(victorianmask|(white|black)[mf]wings)/i;
const slotPrefix = (id) => MOD_FACE_RX.test(String(id || "")) ? "face" : String(id || "").split("_")[0].toLowerCase();
function lookWith(id) {
  if (!baseLook) { try { baseLook = Creator.exportLook(); } catch { baseLook = null; } }
  if (!baseLook || !Array.isArray(baseLook.gear)) return null;
  const pre = slotPrefix(id);
  const gear = baseLook.gear.filter((g) => slotPrefix(g) !== pre);
  gear.push(id);
  return { ...baseLook, gear };
}
function publish(id, src) {
  thumbs.set(id, src);
  if (view && view.ready && view.page === "wardrobe") Web.emit(view.id, "pk:thumb", { id, src });
}
function pump() {
  if (shooting || !queue.length) return;
  const id = queue.shift();
  if (thumbs.has(id)) return pump();
  const look = portraitOk && typeof Portrait === "object" && typeof Portrait.capture === "function" ? lookWith(id) : null;
  if (!look) { publish(id, ""); return pump(); }
  let accepted = false;
  try {
    accepted = Portrait.capture({ look, framing: /^victorianmask/i.test(id) ? "bust" : FRAMING[String(id).split("_")[0]] || "body", pose: THUMB_POSE, size: 160, matte: false, name: RES });
  } catch { portraitOk = false; publish(id, ""); return pump(); }
  if (!accepted) { queue.unshift(id); setTimeout(pump, 400); return; }
  shooting = { id, at: Date.now() };
  setTimeout(poll, 60);
}
function poll() {
  const s = shooting; if (!s) return;
  let result = "";
  try { result = Portrait.result(); } catch { result = "FAIL"; }
  if (result) {
    let src = "";
    if (!String(result).startsWith("FAIL")) { try { src = Portrait.lastImage(2 * 1024 * 1024); } catch { src = ""; } }
    shooting = null; publish(s.id, src); pump(); return;
  }
  let b = false;
  try { b = Portrait.busy(); } catch { b = false; }
  if (!b || Date.now() - s.at > 15000) { shooting = null; publish(s.id, ""); pump(); return; }
  setTimeout(poll, 60);
}
function wantThumbs(list) {
  if (!Array.isArray(list)) return;
  for (const id of list.slice(0, 200)) {
    const g = String(id || "");
    if (!/^[A-Za-z]+_[A-Za-z0-9_]+$/.test(g)) continue;
    if (thumbs.has(g)) { publish(g, thumbs.get(g)); continue; }
    if (!queue.includes(g) && (!shooting || shooting.id !== g)) queue.push(g);
  }
  pump();
}

// ---------------------------------------------------------------------
// v1.1.0 กล้องหน้าร้าน (ใช้กล้องเดียวกับหน้าสร้างตัวละคร: CreatorPreview)
// หน้าต่างส่งมุมกล้องมา (pk:camera) · shift = เลื่อนตัวละครไปฝั่งที่ไม่มีหน้าต่าง
// ---------------------------------------------------------------------
const cam = { on: false, locked: false };
function camOn() {
  if (!cam.locked) { lockControls(true); cam.locked = true; }   // v1.1.1 ล็อกตัวทุกครั้งที่เปิดร้าน/ตู้ แม้ปิดกล้องไว้
  if (!stand) standHere();
  if (!me || me.camera === false || typeof CreatorPreview !== "object") return;
  cam.on = true;
}
function camFrame(f) {
  if (!f || (!cam.on && !barber)) return;
  try {
    CreatorPreview.setCamera({ dist: Number(f.dist) || 300, height: Number(f.height) || 60, pitch: Number(f.pitch) || 0, fov: Number(f.fov) || 36, shift: Number(f.shift) || 0 });
  } catch (e) { console.warn(`[${RES}] camera failed`, e); }
}
function camOff() {
  if (cam.on || barber) { try { CreatorPreview.restoreCamera(); } catch { /* ไม่เป็นไร */ } }
  cam.on = false;
  if (cam.locked) { lockControls(false); cam.locked = false; }
  if (stand) { stand = null; spin = 0; try { LocalPlayer.releaseAnchor(); } catch { /* ไม่เป็นไร */ } }
}
// v1.1.2 หมุนตัว 360°: ร้านชุด / ตู้ = ตรึงตัวไว้ตรงที่ยืนแล้วหมุน · ร้านตัดผม = หมุนไปพร้อมเก้าอี้ · กล้องอยู่กับที่
let stand = null;           // { x, y, z (ระดับพื้น), yaw } ตอนเปิดร้าน/ตู้
let spin = 0;               // -1 / 0 / 1 จาก A / D ที่กดค้าง
function standHere() {
  let pos = null, rot = null;
  try { pos = LocalPlayer.getPosition(); rot = LocalPlayer.getRotation(); } catch { pos = null; }
  if (!pos) return;
  stand = { x: pos.x, y: pos.y, z: pos.z - 95, yaw: (rot && Number.isFinite(rot.yaw)) ? rot.yaw : 0 };
  try { if (!LocalPlayer.anchor({ x: stand.x, y: stand.y, z: stand.z, yaw: stand.yaw })) stand = null; } catch { stand = null; }
}
function turnBy(deg) {
  if (!deg) return;
  const s = barber ? barber.seat : stand;
  if (!s) return;
  s.yaw = (((s.yaw || 0) + deg) % 360 + 360) % 360;
  try { LocalPlayer.anchor(barber ? { x: s.x, y: s.y, z: s.z, yaw: s.yaw, seated: true } : { x: s.x, y: s.y, z: s.z, yaw: s.yaw }); } catch { /* ไม่เป็นไร */ }
}
setInterval(() => { if (spin && view) turnBy(spin * 4); }, 30);

// ---------------------------------------------------------------------
// v1.1.0 ท่านั่งเก้าอี้ (ร้านตัดผม + ตอนแอดมินจัดที่นั่ง)
// ---------------------------------------------------------------------
const SIT_CLIP = "/Game/Animation/Human/AnimForge/Body/SittingPoseGroups/Player/YF/SitChair/Idle/HU_YF_SitChair_Idle_anm.HU_YF_SitChair_Idle_anm";
function sitOn(seat) {
  let ok = false;
  try { ok = LocalPlayer.anchor({ x: seat.x, y: seat.y, z: seat.z, yaw: seat.yaw, seated: true }); } catch { ok = false; }
  if (!ok) return false;
  try { LocalPlayer.playClip(SIT_CLIP, { loop: true }); } catch { /* นั่งไม่ได้ก็ยังแต่งได้ */ }
  return true;
}
function standFrom(seat) {
  try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ }
  const r = ((seat.yaw || 0) * Math.PI) / 180;
  try { LocalPlayer.anchor({ x: seat.x + Math.cos(r) * 70, y: seat.y + Math.sin(r) * 70, z: seat.z, yaw: seat.yaw }); } catch { /* ไม่เป็นไร */ }
  setTimeout(() => { if (!barber && !seatEd) { try { LocalPlayer.releaseAnchor(); } catch { /* ไม่เป็นไร */ } } }, 120);
}
// กันตัวไหลออกจากเก้าอี้
setInterval(() => {
  const s = barber ? barber.seat : seatEd ? seatEd.seat : null;
  if (!s) return;
  if (barber && spin) return;   // กำลังหมุนอยู่
  let a = null;
  try { a = LocalPlayer.getAnchor(); } catch { a = null; }
  if (!a || Math.hypot(a.x - s.x, a.y - s.y) > 8 || Math.abs(a.z - s.z) > 8) { try { LocalPlayer.anchor({ x: s.x, y: s.y, z: s.z, yaw: s.yaw }); } catch { /* ไม่เป็นไร */ } }
}, 400);

// ---------------------------------------------------------------------
// v1.1.0 ร้านตัดผม / แต่งหน้า
// แก้ได้แค่ 3 แท็บนี้ หมวดอื่น (โครงหน้า สีผิว สีตา หนวด แว่น เพศ ชื่อ) ไม่แตะ
// ---------------------------------------------------------------------
const BARBER_TABS = [
  { id: "hair", th: "ผม", icon: "💇", sections: [["hairStyle", "ทรงผม"], ["hairColour", "สีผม"]] },
  { id: "makeup", th: "แต่งหน้า", icon: "💄", sections: [["skin", "สีผิว"], ["marking1", "สีแก้ม"], ["marking0", "กระ / ไฝ"], ["marking2", "รอย / ลวดลายบนหน้า"]] },
  { id: "beard", th: "หนวดเครา", icon: "🧔", sections: [["facialHair", "แบบหนวดเครา"], ["facialHairColor", "สีหนวด"]] },
  { id: "brow", th: "คิ้ว", icon: "〰️", sections: [["browShape", "ทรงคิ้ว"], ["browColour", "สีคิ้ว"]] },
];
const ALLOWED = new Set(BARBER_TABS.flatMap((t) => t.sections.map((x) => x[0])));
// v1.2.2 หนวด: ตำแหน่งที่ 1 = ไม่มีหนวด / ใช้สีเดิมของเกม (ค่าว่าง) เหมือนหมวดอื่นที่มีตัวเลข
const EMPTY_FIRST = new Set(["facialHair", "facialHairColor"]);
const optionsOf = (key, opts) => (EMPTY_FIRST.has(key) ? ["", ...opts] : opts);
// v1.3.0 แบบหน้าสร้างตัวละคร (Portkey_creator): สีผิวแบบ 1–24 ของเกม / 25 ขึ้นไป = "สีผิวมอด" (ในเกมเป็นหมวดเดียวกัน)
const SKIN_BASE = 24;
function barberData() {
  let schema = null, state = null;
  try { schema = Creator.getSchema(); state = Creator.getState(); } catch { return null; }
  if (!schema || !schema.categories || !state) return null;
  const sel = state.selections || {};
  const tabs = BARBER_TABS.map((t) => ({
    id: t.id, th: t.th, icon: t.icon,
    sections: t.sections.filter(([k]) => schema.categories[k] && (schema.categories[k].options || []).length)
      .map(([k, th]) => {
        const opts = optionsOf(k, schema.categories[k].options);
        const cur = sel[k] || "";
        const index = opts.indexOf(cur);
        return { key: k, th, count: opts.length, index, custom: !!cur && index < 0, emptyFirst: EMPTY_FIRST.has(k) };
      })
      .flatMap((x) => (x.key === "skin" && x.count > SKIN_BASE ? [{ ...x, to: SKIN_BASE - 1 }, { ...x, th: "สีผิวมอด", part: "mod", from: SKIN_BASE }] : [x])),
  })).filter((t) => t.sections.length);
  return { mode: "barber", title: barber ? barber.title : "ร้านตัดผม", tabs, price: barber ? barber.price : 0, money: barber ? barber.money : 0, currency: barber ? barber.currency : "" };
}
function pushBarber() {
  if (!barber || !view || view.page !== "barber") return;
  const d = barberData();
  if (!d) return;
  view.data = d;
  if (view.ready) Web.emit(view.id, "pk:data", d);
}
Events.on("creatorChanged", () => { if (barber) pushBarber(); });
function barberOpt(d) {
  if (!barber || !d || !ALLOWED.has(String(d.key))) return;
  let schema = null;
  try { schema = Creator.getSchema(); } catch { schema = null; }
  const cat = schema && schema.categories && schema.categories[d.key];
  if (!cat) return;
  const opts = optionsOf(String(d.key), cat.options);
  const i = Math.trunc(Number(d.index));
  if (!(i >= 0 && i < opts.length)) return;
  let n = 0;
  try { n = Creator.applyPatch({ [d.key]: opts[i] }); } catch { n = 0; }
  if (n > 0) barber.changed = true;
  if (n < 1 && view && view.ready) Web.emit(view.id, "pk:toast", { msg: "เลือกแบบนี้ไม่ได้", ok: false });
  setTimeout(pushBarber, 150);
}
function startBarber(d) {
  if (!d || !d.seat || barber || seatEd || otherUi || adminUi || view) { Events.emitServer("pkclo:closed", {}); return; }
  let caps = null;
  try { caps = Creator.getCapabilities(); } catch { caps = null; }
  if (!caps || !caps.session || !caps.schema || !caps.state || !caps.patch) { notify("เครื่องนี้ยังใช้ร้านตัดผมไม่ได้ (ต้องอัปเดต ArcaneMP)"); Events.emitServer("pkclo:closed", {}); return; }
  let begun = false;
  try { begun = !Creator.isActive() && Creator.begin({ preserveCurrent: true }); } catch { begun = false; }
  if (!begun) { notify("ตอนนี้แต่งหน้าไม่ได้ (มีหน้าต่างแต่งตัวอื่นเปิดอยู่)"); Events.emitServer("pkclo:closed", {}); return; }
  barber = { id: d.id, title: d.title || "ร้านตัดผม", seat: d.seat, done: false, price: Number(d.price) || 0, money: Number(d.money) || 0, currency: String(d.currency || ""), changed: false, wait: 0 };
  if (!sitOn(d.seat)) notify("นั่งเก้าอี้ไม่ได้ แต่ยังแต่งตัวได้ตามปกติ");
  lockControls(true);
  let tries = 0;
  const wait = () => {
    if (!barber) return;
    const data = barberData();
    if (data) { openView("barber", data); return; }
    if (tries++ < 30) { setTimeout(wait, 100); return; }
    notify("เปิดร้านตัดผมไม่ได้ ลองใหม่อีกครั้ง");
    endBarber(false, false);
    Events.emitServer("pkclo:closed", {});
  };
  wait();
}
// keep = true: บันทึก (commit) · false: คืนหน้าตาเดิม (cancel)
function endBarber(keep, fromClose) {
  if (!barber) return;
  const b = barber;
  barber = null;
  if (keep) { try { Creator.commit(); } catch { /* ไม่เป็นไร */ } } else { try { Creator.cancel(); } catch { /* ไม่เป็นไร */ } }
  try { CreatorPreview.restoreCamera(); } catch { /* ไม่เป็นไร */ }
  lockControls(false);
  standFrom(b.seat);
  if (!fromClose && view && view.page === "barber") closeView(true);
}
// v1.10.0 กดบันทึก: ให้เซิร์ฟเก็บค่าตัดผมก่อน ผ่านแล้วค่อยใช้หน้าตาใหม่ · ไม่ได้เปลี่ยนอะไร = ปิดเฉยๆ ไม่เสียเงิน
function barberReady() { if (view && view.ready && view.page === "barber") Web.emit(view.id, "pk:saveReady", {}); }
function barberFinish(keep) {
  if (!barber) return;
  if (!keep) return endBarber(false, false);
  if (barber.wait) return;
  if (!barber.changed) { notify("ยังไม่ได้เปลี่ยนอะไร ไม่เสียค่าตัดผม"); return endBarber(false, false); }
  const mine = barber, turn = (barber.wait = Date.now() || 1);
  Events.emitServer("pkclo:barberSave", {});
  setTimeout(() => { if (barber === mine && mine.wait === turn) { mine.wait = 0; barberReady(); } }, 6000);   // เซิร์ฟไม่ตอบ = กดใหม่ได้ (ไม่เก็บเงินซ้ำ)
}
Events.on("pkclo:barberOk", (raw) => {
  const d = parse(raw) || {};
  if (!d.ok) { if (barber) { barber.wait = 0; barberReady(); } return; }
  if (!barber) return Events.emitServer("pkclo:barberCancel", {});   // หน้าต่างโดนปิดไปก่อนได้คำตอบ
  endBarber(true, false);
});
Events.on("pkclo:barber", (raw) => startBarber(parse(raw)));

// ---------------------------------------------------------------------
// v1.2.1 /barbercheck: อ่านหมวดหน้าตาทั้งหมดที่เกมมี (Creator.getSchema) ส่งให้เซิร์ฟเขียนลงแชท
// อ่านตรงๆ ก่อน · ไม่ได้ = เปิดโหมดแต่งหน้าชั่วคราว (ไม่เปลี่ยนอะไร) อ่านแล้วยกเลิกทันที
// ---------------------------------------------------------------------
function schemaCats() {
  let schema = null;
  try { schema = Creator.getSchema(); } catch { schema = null; }
  const cats = schema && schema.categories;
  if (!cats || typeof cats !== "object" || !Object.keys(cats).length) return null;
  return Object.keys(cats).slice(0, 120).map((k) => {
    const opts = Array.isArray(cats[k] && cats[k].options) ? cats[k].options : [];
    return { k: String(k).slice(0, 48), n: opts.length, s: opts.slice(0, 3).map((o) => String(o).slice(0, 40)) };
  });
}
Events.on("pkclo:schemaDump", () => {
  const reply = (d) => Events.emitServer("pkclo:schema", d);
  let caps = null;
  try { caps = Creator.getCapabilities ? Creator.getCapabilities() : null; } catch { caps = null; }
  const capList = caps && typeof caps === "object" ? Object.keys(caps).filter((k) => caps[k] === true).slice(0, 20) : [];
  const direct = schemaCats();
  if (direct) { reply({ how: "direct", cats: direct, caps: capList }); return; }
  let active = false;
  try { active = Creator.isActive(); } catch { active = false; }
  if (active || barber || view || adminUi || otherUi) { reply({ err: "busy", caps: capList }); return; }
  let begun = false;
  try { begun = Creator.begin({ preserveCurrent: true }); } catch { begun = false; }
  if (!begun) { reply({ err: "nosession", caps: capList }); return; }
  let tries = 0;
  const wait = () => {
    const c = schemaCats();
    if (c || tries++ >= 20) {
      try { Creator.cancel(); } catch { /* ไม่เป็นไร */ }
      reply(c ? { how: "session", cats: c, caps: capList } : { err: "noschema", caps: capList });
      return;
    }
    setTimeout(wait, 100);
  };
  wait();
});

// ---------------------------------------------------------------------
// แอดมินจัดที่นั่งร้านตัดผม (เมนู ADMIN › 👗 ร้านชุด › 📍 จุด › 🪑 ลองนั่ง)
// ปุ่มในเมนูขยับทีละนิด หรือกดค้าง W/S ขึ้นลง · A/D ซ้ายขวา · R/F หน้าหลัง · Q/E หมุน · Shift = ละเอียด · กด ✅ เสร็จ = บันทึก
// ---------------------------------------------------------------------
Events.on("pkclo:seatEdit", (raw) => {
  const d = parse(raw);
  if (!d || !d.seat) return;
  if (barber) endBarber(false, false);
  seatEd = { id: d.id, seat: { x: +d.seat.x, y: +d.seat.y, z: +d.seat.z, yaw: +d.seat.yaw || 0 } };   // ส่งมาซ้ำ (ปุ่มปรับในเมนู) = นั่งตำแหน่งใหม่
  if (!sitOn(seatEd.seat)) notify("ตรึงตำแหน่งไม่ได้ ลองเดินเข้าใกล้เก้าอี้ก่อน");
  sendPrompt();
});
Events.on("pkclo:seatEditEnd", () => {
  if (!seatEd) return;
  const e = seatEd;
  seatEd = null;
  Events.emitServer("pkclo:seatSave", { seat: e.seat });
  standFrom(e.seat);
});
setInterval(() => {
  if (!seatEd) return;
  const s = seatEd.seat;
  const fine = down("shift") === 1, mv = fine ? 0.4 : 2.5, rt = fine ? 0.6 : 3;
  const up = down("w") - down("s"), side = down("d") - down("a"), fwd = down("r") - down("f"), turn = down("e") - down("q");
  if (!up && !side && !fwd && !turn) return;
  const r = (s.yaw * Math.PI) / 180;
  s.x += (Math.cos(r) * fwd - Math.sin(r) * side) * mv;
  s.y += (Math.sin(r) * fwd + Math.cos(r) * side) * mv;
  s.z += up * mv;
  s.yaw = ((s.yaw + turn * rt) % 360 + 360) % 360;
  try { LocalPlayer.anchor({ x: s.x, y: s.y, z: s.z, yaw: s.yaw }); } catch { /* ไม่เป็นไร */ }
}, 50);

// ---------------------------------------------------------------------
// แอดมินลองชุดในเมนู ADMIN › 👗 ร้านชุด (แบบเมนูชุดประจำบ้านของ Portkey_Dormitory)
// กล้องถอยดูทั้งตัว ตัวละครถูกตรึง หมุนได้ · ปิดเมนู / ขยายกลับ = คืนชุดเดิม
// ---------------------------------------------------------------------
const fit = { on: false, at: null, yaw: 0, locked: false, creator: false };
const FIT_CAM = { dist: 470, height: 40, pitch: -2, fov: 40, shift: 0 };
function fitLock(on) {
  if (on === fit.locked) return;
  fit.locked = on;
  lockControls(on);
}
function fitAnchor() {
  if (!fit.at) return false;
  try { return LocalPlayer.anchor({ x: fit.at.x, y: fit.at.y, z: fit.at.z, yaw: fit.yaw }) !== false; } catch { return false; }
}
function fitCam() { try { CreatorPreview.setCamera(FIT_CAM); } catch (e) { console.warn(`[${RES}] fit camera failed`, e); } }
// เปิดโหมดแก้หน้าตา (แบบหน้าสร้างตัวละคร ที่หมุนตัวได้) ไว้ตลอดตอนลองชุด · ไม่บันทึก ออก = cancel คืนหน้าตาเดิม
function fitCreatorOn() {
  if (fit.creator) return true;
  try {
    if (typeof Creator !== "object" || !Creator || typeof Creator.begin !== "function") return false;
    if (Creator.isActive()) return false;   // หน้าสร้างตัวละครเปิดอยู่ ไม่ยุ่ง
    fit.creator = Creator.begin({ preserveCurrent: true }) !== false;
  } catch (e) { console.warn(`[${RES}] Creator.begin failed`, e); fit.creator = false; }
  return fit.creator;
}
function fitCreatorOff() {
  if (!fit.creator) return;
  fit.creator = false;
  try { if (Creator.isActive()) Creator.cancel(); } catch (e) { console.warn(`[${RES}] Creator.cancel failed`, e); }
}
function adminFocus() { try { Events.emit("sixski:focus"); } catch { /* ไม่มี sixski-admin */ } }
function fitStart() {
  if (fit.on) { fitCam(); return; }
  fit.on = true;
  try {
    const p = LocalPlayer.getPosition(), r = LocalPlayer.getRotation();
    fit.at = p ? { x: p.x, y: p.y, z: p.z - 95 } : null;
    fit.yaw = r && Number.isFinite(r.yaw) ? r.yaw : 0;
  } catch { fit.at = null; }
  fitCreatorOn();
  fitLock(true);
  setTimeout(() => { if (fit.on) fitAnchor(); }, 600);
  fitCam();
  setTimeout(() => { if (fit.on) fitCam(); }, 400);
  // เข้าโหมดแก้หน้าตาแล้วเกมดึงคีย์บอร์ดไป = ขอให้เมนู ADMIN รับคีย์บอร์ดคืน
  for (const ms of [300, 900, 1800]) setTimeout(() => { if (fit.on) adminFocus(); }, ms);
  sendPrompt();
}
function fitStop() {
  if (!fit.on) return;
  fit.on = false;
  Events.emitServer("pkclo:fitEnd", {});
  fitCreatorOff();
  try { CreatorPreview.restoreCamera(); } catch { /* ไม่เป็นไร */ }
  if (fit.at) { try { LocalPlayer.releaseAnchor(); } catch { /* ไม่เป็นไร */ } }
  fit.at = null;
  fitLock(false);
}
function fitTurn(deg) {
  if (!deg || !fit.on) return;
  fit.yaw = (((fit.yaw + deg) % 360) + 360) % 360;
  if (!fitAnchor()) { try { if (typeof CreatorPreview.rotate === "function") CreatorPreview.rotate(deg); } catch { /* ไม่เป็นไร */ } }
  setTimeout(adminFocus, 200);
}
// v1.1.0 👦/👧 ลองชุดเป็นเพศอื่น: หาตัวเลือกเพศ/รูปร่างในหน้าแต่งตัวของเกม (Creator) แล้วสลับชั่วคราว
// อยู่ในโหมดแก้หน้าตาที่เปิดไว้ตอนลองชุด · ปิดโหมด (Creator.cancel) = ร่างเดิมกลับมาเอง · ไม่มีตัวเลือก = บอกเซิร์ฟว่าทำไม่ได้
const GENDER_KEY = /^(gender|sex|bodytype|body_type|bodysex|pronoun|body)$/i;
const OPT_F = /(^|[^a-z])(f|female|woman|women|girl|witch|fem)([^a-z]|$)|female|feminine|witch/i;
const OPT_M = /(^|[^a-z])(m|male|man|men|boy|wizard|masc)([^a-z]|$)|masculine|wizard/i;
function genderSwap(g) {
  try {
    if (!fit.on) fitStart();
    if (!fit.creator) return false;
    const schema = Creator.getSchema();
    const cats = (schema && schema.categories) || {};
    const key = Object.keys(cats).find((k) => GENDER_KEY.test(k) && Array.isArray(cats[k].options) && cats[k].options.length >= 2);
    if (!key) return false;
    const opts = cats[key].options.map(String);
    const want = g === "F" ? opts.find((o) => OPT_F.test(o) && !/^(male|man|m)$/i.test(o)) : opts.find((o) => OPT_M.test(o) && !OPT_F.test(o));
    if (!want) return false;
    const n = Creator.applyPatch({ [key]: want });
    return n !== false && n !== 0;
  } catch (e) { console.warn(`[${RES}] gender swap failed`, e); return false; }
}
Events.on("pkclo:fit", (raw) => {
  const d = parse(raw) || {};
  if (d.on === false) { fitStop(); return; }
  if (d.gender === "M" || d.gender === "F") {
    const ok = genderSwap(d.gender);
    Events.emitServer("pkclo:fitGender", { g: d.gender, ok });
    setTimeout(() => { if (fit.on) fitCam(); }, 300);
    return;
  }
  if (d.on === true || (d.turn && !fit.on)) fitStart();
  if (d.turn) fitTurn(Number(d.turn) || 0);
});

// ---------------------------------------------------------------------
// ปุ่ม
// ---------------------------------------------------------------------
const onUse = () => {
  if (!me || blocked() || !near) return;
  Events.emitServer("pkclo:open", { id: near.pt.id });
};
Events.on("portkey:fPress", (id) => { if (id === "Portkey_Clothes.wardrobe" || id === "Portkey_Clothes.barber") onUse(); });
const onWheel = () => {
  if (!me || otherUi || adminUi) return;
  if (view) { if (view.page === "wheel") closeView(false); return; }
  Events.emitServer("pkclo:wheelOpen", {});
};
function bindKeys() {
  for (const [k, h] of bound) { try { Key.unbind(k, "down", h); } catch { /* ไม่เป็นไร */ } }
  bound.length = 0;
  if (!me) return;
  for (const [k, h] of [[me.keys.use, () => { if (!fpHub()) onUse(); }], [me.keys.wheel, onWheel]]) {
    const key = String(k || "").toLowerCase();
    if (!key) continue;
    try { Key.bind(key, h); bound.push([key, h]); } catch (e) { console.warn(`[${RES}] bind ${key} failed`, e); }
  }
}

// ---------------------------------------------------------------------
// ข้อมูลจากเซิร์ฟ
// ---------------------------------------------------------------------
Events.on("pkclo:me", (raw) => {
  const d = parse(raw); if (!d) return;
  const keysChanged = !me || JSON.stringify(me.keys) !== JSON.stringify(d.keys);
  me = d;
  if (keysChanged) bindKeys();
  ensurePrompt();
  lastPrompt = "";
});
let helloTries = 0;
const helloTimer = setInterval(() => { if (me || helloTries++ > 20) return clearInterval(helloTimer); Events.emitServer("pkclo:hello", {}); }, 3000);
Events.emitServer("pkclo:hello", {});

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  for (const [k, h] of bound) { try { Key.unbind(k, "down", h); } catch { /* ไม่เป็นไร */ } }
  if (barber) endBarber(false, true);
  if (seatEd) { const e = seatEd; seatEd = null; standFrom(e.seat); }
  if (cam.on) camOff();
  fitStop();
  if (view) { try { Web.destroyView(view.id); } catch { /* ไม่เป็นไร */ } view = null; uiOpen(false); }
  if (promptView !== null) { try { Web.destroyView(promptView); } catch { /* ไม่เป็นไร */ } promptView = null; }
});
