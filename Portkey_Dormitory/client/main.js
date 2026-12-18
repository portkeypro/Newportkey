// =====================================================================
// Portkey_Dormitory (ฝั่งผู้เล่น)  v0.3.0
// - แผงกลางจอ (รับเมาส์): โต๊ะลงทะเบียน · แบบทดสอบ · ถึงคิวของคุณ
// - ป้ายลอย (ไม่รับเมาส์ เดินได้ตามปกติ): ลำดับคิว · คำพูดของหมวก · ประกาศบ้าน
// - v0.3.0 overlay (ไม่รับเมาส์): ป้าย "F ลงทะเบียนคัดสรร" ที่จุดลงทะเบียน · ป้ายคิวเหนือหัวในระยะ
// เครื่องผู้เล่นแค่แสดงผลและส่งปุ่มที่กด คะแนนและคำถามอยู่ที่เซิร์ฟ
// =====================================================================
const RES = "Portkey_Dormitory";
const PANEL_UI = `fw://resources/${RES}/ui/panel.html`;
const HUD_UI = `fw://resources/${RES}/ui/hud.html`;
const OVERLAY_UI = `fw://resources/${RES}/ui/overlay.html`;
const TAG_LIFT_CM = 105;  // ค่าเริ่มต้นความสูงป้ายคิวเหนือจุดยืน (เซิร์ฟส่งค่าจริงมาทับ)
const REG_WIDTH_CM = 150;   // v0.3.21 ความกว้างป้ายลงทะเบียนในโลก (ซม.) ประมาณหนังสือที่กางอยู่
const REG_MIN_VH = 14, REG_MAX_VH = 90; // ขนาดเล็กสุด/ใหญ่สุดบนจอ (หน่วย % ของความสูงจอ)

const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };

// ---------------- แผงกลางจอ ----------------
let panelId = null, panelReady = false, panelPending = null;
function panelShow(screen, data) {
  const msg = { screen, data: data || {} };
  if (panelId === null) {
    panelReady = false;
    try { panelId = Web.createView(PANEL_UI, { focus: true, zIndex: 135 }); }
    catch (e) { console.warn(`[${RES}] panel failed`, e); panelId = null; return; }
    Web.on(panelId, "d:ready", () => { panelReady = true; if (panelPending) { Web.emit(panelId, "d:show", panelPending); panelPending = null; } });
    Web.on(panelId, "d:start", () => Events.emitServer("dorm:start", {}));
    Web.on(panelId, "d:answer", (raw) => Events.emitServer("dorm:answer", parse(raw)));
    Web.on(panelId, "d:go", () => { panelClose(); Events.emitServer("dorm:ready", {}); });
    Web.on(panelId, "d:close", () => { panelClose(); Events.emitServer("dorm:cancel", {}); });
  }
  if (panelReady) Web.emit(panelId, "d:show", msg); else panelPending = msg;
}
function panelClose() {
  if (panelId === null) return;
  try { Web.destroyView(panelId); } catch { /* ปิดไปแล้ว */ }
  panelId = null; panelReady = false; panelPending = null;
}

// ---------------- ป้ายลอย ----------------
let hudId = null, hudReady = false;
const hudQueue = [];
function hud(event, data) {
  if (hudId === null) {
    try { hudId = Web.createView(HUD_UI, { focus: false, zIndex: 125 }); }
    catch (e) { console.warn(`[${RES}] hud failed`, e); hudId = null; return; }
    Web.on(hudId, "h:ready", () => { hudReady = true; for (const [ev, d] of hudQueue.splice(0)) Web.emit(hudId, ev, d); });
  }
  if (hudReady) Web.emit(hudId, event, data || {}); else hudQueue.push([event, data || {}]);
}

// ---------------- รับจากเซิร์ฟ ----------------
Events.on("dorm:register", (raw) => { const d = parse(raw); panelShow(d.open ? "register" : "closed", d); });
Events.on("dorm:question", (raw) => panelShow("quiz", parse(raw)));
Events.on("dorm:queue", (raw) => { panelClose(); hud("h:queue", parse(raw)); });
Events.on("dorm:turn", (raw) => { hud("h:queue", { pos: 0 }); panelShow("turn", parse(raw)); });
const SIT_CLIP = "/Game/Animation/Human/AnimForge/Body/SittingPoseGroups/Player/YF/SitChair/Idle/HU_YF_SitChair_Idle_anm.HU_YF_SitChair_Idle_anm";
let seated = false;
// เซิร์ฟสั่งให้ตัวละครไปนั่งที่เก้าอี้หมวก (วิธีเดียวกับ Portkey_character และ Portkey_Props)
Events.on("dorm:seat", (raw) => {
  const s = parse(raw);
  if (!s || !Number.isFinite(Number(s.x))) return;
  try {
    const ok = LocalPlayer.anchor({ x: s.x, y: s.y, z: s.z, yaw: s.yaw || 0, seated: true });
    if (ok === false) return;
    seated = true;
    try { LocalPlayer.playClip(SIT_CLIP, { loop: true }); } catch { /* นั่งได้แม้ท่าไม่เล่น */ }
    Events.emitServer("dorm:seated", {});
  } catch (e) { console.warn(`[${RES}] นั่งเก้าอี้หมวกไม่ได้:`, e && e.message ? e.message : e); }
});
Events.on("dorm:walk", (raw) => {
  const d = parse(raw);
  if (d && d.off && seated) { seated = false; try { LocalPlayer.releaseAnchor(); } catch { /* ไม่เป็นไร */ } }
  panelClose(); hud("h:queue", { pos: 0 }); hud("h:walk", d);
});
Events.on("dorm:hat", (raw) => { const d = parse(raw); if (d.mine) { panelClose(); hud("h:queue", { pos: 0 }); } hud("h:hat", d); });
Events.on("dorm:announce", (raw) => hud("h:announce", parse(raw)));

// =====================================================================
// v0.3.0: ปุ่ม F ที่จุดลงทะเบียน + ป้ายคิวเหนือหัว (overlay ไม่รับเมาส์)
// =====================================================================

// ---------------- แย่งปุ่ม F กับ resource อื่น (ใกล้สุดได้ก่อน · แบบเดียวกับ Portkey_SIXSKI_Leech) ----------------
const claims = {};
Events.on("portkey:fClaim", (raw) => { const c = parse(raw); if (c && c.res && c.res !== RES) claims[c.res] = { d: Number(c.d), t: Date.now() }; });
function iAmNearest(d) { const t = Date.now(); for (const c of Object.values(claims)) if (t - c.t < 250 && c.d < d) return false; return true; }
function claim(d) { try { Events.emit("portkey:fClaim", { res: RES, d }); } catch { /* ไม่เป็นไร */ } }

// ---------------- ข้อมูลจากเซิร์ฟ ----------------
let conf = { show: false, key: "F", radiusCm: 500, point: null };
Events.on("dorm:conf", (raw) => { const d = parse(raw); if (d) conf = { ...conf, ...d }; });

let tagList = [], tagsAt = 0, tagRangeCm = 4000, tagLift = TAG_LIFT_CM;
// v0.3.22 ป้ายลื่นตามตัว: จำตำแหน่ง 2 ครั้งล่าสุดของแต่ละคน แล้วเดาตำแหน่งปัจจุบันจากความเร็ว
const tagTrack = new Map();   // id -> { x, y, z, t, vx, vy, vz }
const MAX_AHEAD_MS = 250;     // เดาไปข้างหน้าได้ไม่เกินนี้ (กันป้ายพุ่งเลยตอนหยุด)
Events.on("dorm:tags", (raw) => {
  const d = parse(raw);
  tagList = Array.isArray(d.list) ? d.list : [];
  tagsAt = Date.now();
  const seen = new Set();
  for (const t of tagList) {
    if (!t || !t.id || !Number.isFinite(Number(t.x))) continue;
    seen.add(t.id);
    const prev = tagTrack.get(t.id), now = tagsAt, x = Number(t.x), y = Number(t.y), z = Number(t.z);
    let vx = 0, vy = 0, vz = 0;
    if (prev && now - prev.t > 20 && now - prev.t < 1000) { const dt = now - prev.t; vx = (x - prev.x) / dt; vy = (y - prev.y) / dt; vz = (z - prev.z) / dt; }
    tagTrack.set(t.id, { x, y, z, t: now, vx, vy, vz });
  }
  for (const k of [...tagTrack.keys()]) if (!seen.has(k)) tagTrack.delete(k);
  if (d.rangeCm) tagRangeCm = Number(d.rangeCm) || tagRangeCm;
  if (d.lift != null) tagLift = Number(d.lift) || TAG_LIFT_CM;
});

// ---------------- ฉายตำแหน่งโลกลงจอ (วิธีเดียวกับ Portkey_SIXSKI_Leech) ----------------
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
const onScreen = (at) => at && at.x > -0.1 && at.x < 1.1 && at.y > -0.1 && at.y < 1.1;
const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

// ---------------- overlay ----------------
let ovId = null, ovReady = false, ovLast = "";
function ensureOverlay() {
  if (ovId !== null) return;
  try { ovId = Web.createView(OVERLAY_UI, { focus: false, zIndex: 7 }); }
  catch (e) { console.warn(`[${RES}] overlay failed`, e); ovId = null; return; }
  const id = ovId;
  Web.on(id, "ov:ready", () => { if (ovId !== id) return; ovReady = true; ovLast = ""; });
}
function sendOverlay(state) {
  if (!ovReady) return;
  const js = JSON.stringify(state);
  if (js === ovLast) return;
  ovLast = js;
  try { Web.emit(ovId, "ov:state", state); } catch { /* ไม่เป็นไร */ }
}

// ---------------- วนทุก 33 มิลลิวินาที: ป้าย F และป้ายคิว ----------------
let promptOk = false;
ensureOverlay();
setInterval(() => {
  let pos = null;
  try { pos = LocalPlayer.getPosition(); } catch { pos = null; }
  const st = { prompt: null, tags: [] };
  promptOk = false;
  if (pos && conf.show && conf.point) {
    const d = dist3(pos, conf.point);
    if (d <= conf.radiusCm) {
      claim(d);
      promptOk = iAmNearest(d);
      if (promptOk) {
        const at = project({ x: conf.point.x, y: conf.point.y, z: conf.point.z + 100 });
        if (onScreen(at)) {
          // v0.3.21: ย่อขยายตามระยะ วัดว่า 100 ซม. ในแนวตั้งกินจอกี่ % แล้วคิดความกว้างป้ายจากนั้น
          const up = project({ x: conf.point.x, y: conf.point.y, z: conf.point.z + 200 });
          let wVh = 40;
          if (up && Number.isFinite(up.y)) wVh = Math.abs(at.y - up.y) * REG_WIDTH_CM;
          wVh = Math.max(REG_MIN_VH, Math.min(REG_MAX_VH, wVh));
          st.prompt = { key: conf.key || "F", label: "ลงทะเบียนคัดสรร", x: at.x, y: at.y, w: Math.round(wVh * 10) / 10 };
        }
      }
    }
  }
  if (pos && Date.now() - tagsAt < 1500) {
    const now = Date.now();
    // v0.3.28 ป้ายคนอื่นขนาดตามระยะจริง: เทียบความสูงบนจอของ 100 ซม. ที่ตัวเขา กับที่ตัวเรา
    // ยืนห่างจากกล้องเท่าตัวเรา = ขนาดเท่าป้ายบนหัวเรา · ไกลกว่า = เล็กลง
    const cmVh = (w) => { const a = project({ x: w.x, y: w.y, z: w.z + tagLift }), b = project({ x: w.x, y: w.y, z: w.z + tagLift + 100 }); return a && b && Number.isFinite(a.y) && Number.isFinite(b.y) ? Math.abs(a.y - b.y) : 0; };
    const ref = cmVh(pos);
    for (const t of tagList) {
      if (!t || !Number.isFinite(Number(t.x))) continue;
      // v0.3.22 ป้ายตัวเอง = ตำแหน่งจากเครื่องตัวเองทุกรอบ · คนอื่น = ตำแหน่งล่าสุด + ความเร็ว × เวลาที่ผ่านไป
      let w = { x: Number(t.x), y: Number(t.y), z: Number(t.z) };
      if (t.me) w = { x: pos.x, y: pos.y, z: pos.z };
      else { const k = t.id && tagTrack.get(t.id); if (k) { const dt = Math.min(MAX_AHEAD_MS, now - k.t); w = { x: k.x + k.vx * dt, y: k.y + k.vy * dt, z: k.z + k.vz * dt }; } }
      if (!t.me && dist3(pos, w) > tagRangeCm) continue;
      const at = project({ x: w.x, y: w.y, z: w.z + tagLift });
      if (!onScreen(at)) continue;
      let s = 1;
      if (!t.me && ref > 0) { const v = cmVh(w); s = v > 0 ? Math.min(1.5, v / ref) : 1; if (s < 0.16) continue; }   // เล็กจนอ่านไม่ออก = ซ่อน
      st.tags.push({ x: at.x, y: at.y, t: String(t.t || ""), n: Number(t.n) || 0, me: !!t.me, s: Math.round(s * 100) / 100 });
    }
  }
  sendOverlay(st);
}, 33);   // v0.3.22 เดิม 50 ms ให้ป้ายลื่นขึ้น

// ---------------- กด F = เปิดลงทะเบียน (เซิร์ฟตรวจระยะและสิทธิ์อีกครั้ง) ----------------
let lastF = 0;
function onF() {
  if (!promptOk || Date.now() - lastF < 300) return;
  lastF = Date.now();
  Events.emitServer("dorm:open", {});
}
try { Key.bind("f", "down", onF); } catch (e) { console.warn(`[${RES}] bind f failed`, e); }

// ---------------------------------------------------------------------
// v0.3.25 ลองชุดในเมนูแอดมิน: กล้องถอยดูทั้งตัว หมุนตัวได้ (แบบตู้เสื้อผ้าของ Portkey_character)
// และสลับเพศชั่วคราวผ่านหน้าสร้างตัวละคร (Creator.begin → applyPatch → cancel = คืนร่างเดิม ไม่บันทึก)
// ปิดเมนู ADMIN (portkey:uiOpen false) = คืนทุกอย่าง
// ---------------------------------------------------------------------
const fit = { on: false, at: null, yaw: 0, locked: false, swapped: false };
const FIT_CAM = { dist: 430, height: 8, pitch: -1, fov: 40, shift: 0 };   // v0.3.27 ถอยไกลขึ้นและต่ำลง ให้เห็นถึงเท้า
function fitLock(on) {
  if (on === fit.locked) return;
  fit.locked = on;
  try { Game.lockControls(on); } catch { /* ไม่เป็นไร */ }
  try { if (on) LocalPlayer.stopPlayerInput(); else LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ }
}
function fitAnchor() {
  if (!fit.at) return false;
  try { return LocalPlayer.anchor({ x: fit.at.x, y: fit.at.y, z: fit.at.z, yaw: fit.yaw }) !== false; } catch { return false; }
}
function fitCam() { try { CreatorPreview.setCamera(FIT_CAM); } catch (e) { console.warn(`[${RES}] fit camera failed`, e); } }
function fitStart() {
  if (fit.on) { fitCam(); return; }
  fit.on = true;
  try {
    const p = LocalPlayer.getPosition(), r = LocalPlayer.getRotation();
    fit.at = p ? { x: p.x, y: p.y, z: p.z - 95 } : null;
    fit.yaw = r && Number.isFinite(r.yaw) ? r.yaw : 0;
  } catch { fit.at = null; }
  fitLock(true);
  fitAnchor();
  fitCam();
  setTimeout(() => { if (fit.on) fitCam(); }, 400);
}
function fitStop() {
  fitGender("");
  if (!fit.on) return;
  fit.on = false;
  Events.emitServer("dorm:fitEnd", {});
  try { CreatorPreview.restoreCamera(); } catch { /* ไม่เป็นไร */ }
  if (fit.at) { try { LocalPlayer.releaseAnchor(); } catch { /* ไม่เป็นไร */ } }
  fit.at = null;
  fitLock(false);
}
// v0.3.27 หมุนด้วยคำสั่งหมุนของหน้าพรีวิวก่อน (ตรึงตัวแล้วหมุนไม่ขึ้น เพราะกล้องหมุนตามตัว) ใช้ไม่ได้ค่อยหมุนตัวที่ตรึงไว้
let fitTold = false;
function fitTurn(deg) {
  if (!fit.on || !deg) return;
  fit.yaw = (((fit.yaw + deg) % 360) + 360) % 360;
  let how = "";
  try { if (typeof CreatorPreview.rotate === "function") { CreatorPreview.rotate(deg); how = "preview"; } } catch (e) { console.warn(`[${RES}] CreatorPreview.rotate failed`, e); }
  if (!how && fitAnchor()) how = "anchor";
  if (!fitTold) { fitTold = true; fitNote(`หมุนตัวด้วย ${how || "ไม่มีคำสั่งหมุน"} (ถ้ายังไม่หมุน ส่งข้อความนี้ให้ผู้ดูแลโค้ด)`); }
}
// เพศของร่างตอนนี้: "F" | "M" | ""
function lookGender() {
  try { const p = (Creator.exportLook() || {}).pronoun; return p === "witch" ? "F" : p === "wizard" ? "M" : ""; } catch { return ""; }
}
// หาตัวเลือกเพศ/รูปร่างในหน้าสร้างตัวละคร คืน { key, value } ของเพศที่ต้องการ
function genderPatch(g) {
  let schema = null;
  try { schema = Creator.getSchema(); } catch { return null; }
  const cats = (schema && schema.categories) || {};
  const want = g === "F" ? /female|woman|witch|girl|^f$/i : /^(?!.*fe)(male|man|wizard|boy|m)$|^male/i;
  for (const key of Object.keys(cats)) {
    if (!/gender|sex|pronoun|bodytype|body_type|bodyshape/i.test(key)) continue;
    const opts = (cats[key] && cats[key].options) || [];
    const hit = opts.find((o) => want.test(String(o)));
    if (hit !== undefined) return { key, value: hit };
    if (opts.length === 2) return { key, value: opts[g === "F" ? 1 : 0] };
  }
  return null;
}
function fitNote(text) { Events.emitServer("dorm:fitNote", { text }); }
function fitGender(g) {
  // g = "" คืนร่างเดิม
  if (!g) {
    if (fit.swapped) { fit.swapped = false; try { if (Creator.isActive()) Creator.cancel(); } catch (e) { console.warn(`[${RES}] Creator.cancel failed`, e); } }
    return;
  }
  if (!fit.swapped && lookGender() === g) return;
  if (fit.swapped) { fitGender(""); if (lookGender() === g) return; }
  let began = false;
  try { if (!Creator.isActive()) began = Creator.begin({ preserveCurrent: true }); } catch (e) { console.warn(`[${RES}] Creator.begin failed`, e); }
  if (!began) { fitNote("สลับเพศชั่วคราวไม่ได้ (เปิดโหมดแก้หน้าตาไม่ได้)"); return; }
  fit.swapped = true;
  const p = genderPatch(g);
  let n = 0;
  if (p) { try { n = Creator.applyPatch({ [p.key]: p.value }); } catch (e) { console.warn(`[${RES}] applyPatch gender failed`, e); } }
  if (!p || n < 1) { fitGender(""); fitNote("เกมไม่มีตัวเลือกสลับเพศให้ใช้ชั่วคราว ลองชุดได้เฉพาะเพศของตัวละครนี้"); return; }
  if (fit.on) setTimeout(fitCam, 300);
}
Events.on("dorm:fit", (raw) => {
  const d = parse(raw);
  if (d.on === false) { fitStop(); return; }
  // v0.3.28 กดหมุน / สลับเพศ ตอนยังไม่เริ่มโหมดลองชุด (เช่น หลัง restart) = เริ่มให้เอง
  if (d.on === true || ((d.turn || d.g !== undefined) && !fit.on)) fitStart();
  if (d.turn) fitTurn(Number(d.turn) || 0);
  if (d.g !== undefined) fitGender(d.g === "F" || d.g === "M" ? d.g : "");
});
Events.on("portkey:uiOpen", (open) => { if (open === false || open === "false") fitStop(); });
Events.on("resourceStop", (name) => { if (name === RES) fitStop(); });
