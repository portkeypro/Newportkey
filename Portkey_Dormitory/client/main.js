// =====================================================================
// Portkey_Dormitory (ฝั่งผู้เล่น)  v0.3.0
// - แผงกลางจอ (รับเมาส์): โต๊ะลงทะเบียน · แบบทดสอบ · ถึงคิวของคุณ
// - ป้ายลอย (ไม่รับเมาส์ เดินได้ตามปกติ): ลำดับคิว · คำพูดของหมวก · ประกาศบ้าน
// - v0.5.0 นั่งเก้าอี้หมวก และเสียงหมวก (โหมดลากจัดตำแหน่งอยู่ใน client/gizmo.js)
// - v0.3.0 overlay (ไม่รับเมาส์): ป้าย "F ลงทะเบียนคัดสรร" ที่จุดลงทะเบียน · ป้ายคิวเหนือหัวในระยะ
// เครื่องผู้เล่นแค่แสดงผลและส่งปุ่มที่กด คะแนนและคำถามอยู่ที่เซิร์ฟ
// =====================================================================
const RES = "Portkey_Dormitory";
const PANEL_UI = `fw://resources/${RES}/ui/panel.html`;
const HUD_UI = `fw://resources/${RES}/ui/hud.html`;
const OVERLAY_UI = `fw://resources/${RES}/ui/overlay.html`;
const TAG_LIFT_CM = 85;   // ค่าเริ่มต้นความสูงป้ายคิวเหนือจุดยืน (เซิร์ฟส่งค่าจริงมาทับ)
const REG_WIDTH_CM = 150;   // v0.3.21 ความกว้างป้ายลงทะเบียนในโลก (ซม.) ประมาณหนังสือที่กางอยู่
const REG_MIN_VH = 14, REG_MAX_VH = 90; // ขนาดเล็กสุด/ใหญ่สุดบนจอ (หน่วย % ของความสูงจอ)

const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };

// ---------------- แผงกลางจอ ----------------
// v0.17.0 📍 เสียงที่แอดมินเลือก (จากคลังเสียงของ Portkey_Effects)
let snds = null;
const gsnd = (raw) => { try { Events.emit("portkey:gsnd", typeof raw === "string" ? raw : JSON.stringify(raw || {})); } catch { /* ไม่มี Portkey_Effects */ } };
Events.on("dorm:snds", (raw) => { snds = parse(raw) || {}; if (hudId !== null && hudReady) Web.emit(hudId, "h:snds", snds); if (panelId !== null && panelReady) Web.emit(panelId, "d:snds", snds); });
try { Events.emitServer("dorm:sndask", {}); } catch { /* ไม่เป็นไร */ }
let panelId = null, panelReady = false, panelPending = null, panelScreen = "";
function panelShow(screen, data) {
  const msg = { screen, data: data || {} };
  if (screen !== "groupMsg") panelScreen = screen;
  if (panelId === null) {
    panelReady = false;
    try { panelId = Web.createView(PANEL_UI, { focus: true, zIndex: 135 }); }
    catch (e) { console.warn(`[${RES}] panel failed`, e); panelId = null; return; }
    Web.on(panelId, "d:gsnd", gsnd);
    Web.on(panelId, "d:ready", () => { panelReady = true; if (snds) Web.emit(panelId, "d:snds", snds); if (panelPending) { Web.emit(panelId, "d:show", panelPending); panelPending = null; } });
    Web.on(panelId, "d:start", () => Events.emitServer("dorm:start", {}));
    Web.on(panelId, "d:answer", (raw) => Events.emitServer("dorm:answer", parse(raw)));
    Web.on(panelId, "d:go", () => { panelClose(); Events.emitServer("dorm:ready", {}); });
    Web.on(panelId, "d:close", () => { panelClose(); Events.emitServer("dorm:cancel", {}); });
    Web.on(panelId, "d:leave", () => { panelClose(); Events.emitServer("dorm:leave", {}); });   // v0.3.32 ออกจากคิว
    // v0.3.35 โหมดกลุ่ม
    Web.on(panelId, "d:group", () => Events.emitServer("dorm:group", {}));
    Web.on(panelId, "d:ginvite", (raw) => Events.emitServer("dorm:ginvite", parse(raw)));
    Web.on(panelId, "d:ganswer", (raw) => { const d = parse(raw); if (!d.accept) panelClose(); Events.emitServer("dorm:ganswer", d); });
    Web.on(panelId, "d:gsign", () => Events.emitServer("dorm:gsign", {}));
    Web.on(panelId, "d:gleave", () => { panelClose(); Events.emitServer("dorm:gleave", {}); });
    Web.on(panelId, "d:gvote", (raw) => Events.emitServer("dorm:gvote", parse(raw)));
  }
  if (panelReady) Web.emit(panelId, "d:show", msg); else panelPending = msg;
}
function panelClose() {
  if (panelId === null) return;
  try { Web.destroyView(panelId); } catch { /* ปิดไปแล้ว */ }
  panelId = null; panelReady = false; panelPending = null; panelScreen = "";
}

// ---------------- ป้ายลอย ----------------
let hudId = null, hudReady = false;
const hudQueue = [];
function hud(event, data) {
  if (hudId === null) {
    try { hudId = Web.createView(HUD_UI, { focus: false, zIndex: 125 }); }
    catch (e) { console.warn(`[${RES}] hud failed`, e); hudId = null; return; }
    Web.on(hudId, "h:noaudio", () => Events.emitServer("dorm:noAudio", {}));
    Web.on(hudId, "h:gsnd", gsnd);
    Web.on(hudId, "h:ready", () => { hudReady = true; if (snds) Web.emit(hudId, "h:snds", snds); for (const [ev, d] of hudQueue.splice(0)) Web.emit(hudId, ev, d); });
  }
  if (hudReady) Web.emit(hudId, event, data || {}); else hudQueue.push([event, data || {}]);
}

// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
let oldQueue = false;
function queueShow(d) { if (note({ ev: "h:queue", d })) { if (oldQueue) { oldQueue = false; hud("h:queue", { off: true }); } } else { oldQueue = true; hud("h:queue", d); } }

// กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
let hudHid = false;
Events.on("portkey:hudHide", (raw) => {
  const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
  for (const v of [hudId]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
});
// ---------------- รับจากเซิร์ฟ ----------------
Events.on("dorm:register", (raw) => { const d = parse(raw); panelShow(d.open ? "register" : "closed", d); });
Events.on("dorm:question", (raw) => panelShow("quiz", parse(raw)));
// v0.3.35 โหมดกลุ่ม
Events.on("dorm:group", (raw) => panelShow("group", parse(raw)));
Events.on("dorm:invite", (raw) => panelShow("invite", parse(raw)));
Events.on("dorm:inviteEnd", () => { if (panelScreen === "invite") panelClose(); });
Events.on("dorm:groupMsg", (raw) => { if (panelId !== null) panelShow("groupMsg", parse(raw)); });
Events.on("dorm:queue", (raw) => { panelClose(); queueShow(parse(raw)); });
Events.on("dorm:left", () => { panelClose(); queueShow({ off: true }); });
Events.on("dorm:turn", (raw) => { queueShow({ pos: 0 }); panelShow("turn", parse(raw)); });
// v0.5.0 เก้าอี้หมวก: ปล่อยตัว > (เซิร์ฟสั่งเดิน) > นั่ง > ลุก · ทำเองทั้งหมด ไม่ใช้จุดนั่งของ resource อื่น
const SIT_TRIES = 7, SIT_RETRY_MS = 400, HEAD_MS = 700;   // เพิ่งวาร์ปมา เกมยังไม่ให้นั่ง: ลองซ้ำ
let seatAt = null;
function bodyFree() {
  let held = null; try { held = LocalPlayer.getAnchor(); } catch { held = null; }
  if (!held) return;
  try { Events.emit("portkey:clipStart", JSON.stringify({ by: RES })); } catch { /* ไม่มีใครฟังก็ได้ */ }
  try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ }
  try { LocalPlayer.releaseAnchor(); } catch { /* ไม่เป็นไร */ }
}
function seatSit(s, tries) {
  if (seatAt !== s) return;
  let ok = false;
  try { ok = LocalPlayer.anchor({ x: s.x, y: s.y, z: s.z, yaw: s.yaw, seated: true }) !== false; } catch (e) { console.warn(`[${RES}] นั่งเก้าอี้หมวกไม่ได้:`, e && e.message ? e.message : e); }
  if (!ok) { if (tries > 1) setTimeout(() => seatSit(s, tries - 1), SIT_RETRY_MS); return; }   // นั่งไม่ได้จริงๆ: เซิร์ฟทำพิธีต่อเอง
  try { Events.emit("portkey:clipStart", JSON.stringify({ by: RES })); } catch { /* ไม่มีใครฟังก็ได้ */ }
  try { LocalPlayer.playClip(s.clip, { loop: true, rate: 0.01 }); } catch { /* นั่งได้แม้ท่าไม่เล่น */ }
  // รอให้นิ่งก่อน แล้วบอกว่าหัวอยู่ตรงไหน: หมวกวางตามหัวของแต่ละคน ตัวสูงหรือเตี้ยก็พอดี
  setTimeout(() => {
    if (seatAt !== s) return;
    let h = null; try { h = LocalPlayer.getBonePosition("head"); } catch { h = null; }
    Events.emitServer("dorm:seated", h && Number.isFinite(h.x) ? { x: h.x, y: h.y, z: h.z } : {});
  }, HEAD_MS);
}
function seatStand() {
  const s = seatAt; if (!s) return;
  seatAt = null;
  try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ }
  const r = (s.yaw * Math.PI) / 180;
  try { LocalPlayer.releaseAnchor({ x: s.x + Math.cos(r) * 70, y: s.y + Math.sin(r) * 70, z: s.z, yaw: s.yaw }); } catch { /* ไม่เป็นไร */ }
}
Events.on("dorm:free", () => { panelClose(); queueShow({ pos: 0 }); seatAt = null; bodyFree(); });
Events.on("dorm:seat", (raw) => {
  const s = parse(raw);
  if (!Number.isFinite(s.x) || !Number.isFinite(s.y) || !Number.isFinite(s.z)) return;
  seatAt = { x: s.x, y: s.y, z: s.z, yaw: Number(s.yaw) || 0, clip: String(s.clip || "") };
  seatSit(seatAt, SIT_TRIES);
});
Events.on("dorm:stand", () => { seatStand(); hud("h:quiet", {}); });
Events.on("resourceStop", (name) => { if (name === RES) seatStand(); });
// v0.5.0 เสียงหมวก: เก็บไฟล์ไว้ในหน้าป้ายลอย แล้วเล่นต่อกันตามที่เซิร์ฟสั่ง
Events.on("dorm:clip", (raw) => hud("h:clip", parse(raw)));
Events.on("dorm:say", (raw) => hud("h:say", parse(raw)));
Events.on("dorm:hat", (raw) => { const d = parse(raw); if (d.mine) { panelClose(); queueShow({ pos: 0 }); } hud("h:hat", d); });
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

let tagList = [], tagsAt = 0, tagRangeCm = 800, tagClearCm = 500, tagLift = TAG_LIFT_CM;
// v0.3.35 ป้ายลื่นตามตัว: เซิร์ฟส่งตำแหน่งพร้อมความเร็วทุก 50 ms · เครื่องผู้เล่นเดาตำแหน่งปัจจุบัน
// บวกเวลาเดินทางของข้อมูล (LEAD_MS) แล้วค่อยๆ ไล่ตาม ไม่กระตุก
const tagTrack = new Map();   // id -> { x, y, z, t, vx, vy, vz, sx, sy, sz }
const LEAD_MS = 90;           // ข้อมูลจากเซิร์ฟช้ากว่าตัวละครที่เห็นบนจอประมาณนี้
const MAX_AHEAD_MS = 400;     // เดาไปข้างหน้าได้ไม่เกินนี้ (ข้อมูลขาดหาย = หยุดเดา)
Events.on("dorm:tags", (raw) => {
  const d = parse(raw);
  tagList = Array.isArray(d.list) ? d.list : [];
  tagsAt = Date.now();
  const seen = new Set();
  for (const t of tagList) {
    if (!t || !t.id || !Number.isFinite(Number(t.x))) continue;
    seen.add(t.id);
    const prev = tagTrack.get(t.id), now = tagsAt, x = Number(t.x), y = Number(t.y), z = Number(t.z);
    const vx = Number(t.vx) || 0, vy = Number(t.vy) || 0, vz = Number(t.vz) || 0;
    // sx/sy/sz = ตำแหน่งที่วาดอยู่ตอนนี้ (ไล่ตามตำแหน่งที่เดา) · คนใหม่หรือวาร์ปไกล = วางทันที
    const far = !prev || Math.hypot(x - prev.sx, y - prev.sy, z - prev.sz) > 600;
    tagTrack.set(t.id, { x, y, z, t: now, vx, vy, vz, sx: far ? x : prev.sx, sy: far ? y : prev.sy, sz: far ? z : prev.sz });
  }
  for (const k of [...tagTrack.keys()]) if (!seen.has(k)) tagTrack.delete(k);
  if (d.rangeCm) tagRangeCm = Number(d.rangeCm) || tagRangeCm;
  if (d.clearCm != null) tagClearCm = Number(d.clearCm) || 0;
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

// ---------------- วนทุก 16 มิลลิวินาที (v0.3.35 เดิม 33): ป้าย F และป้ายคิว ----------------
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
let promptOk = false;
ensureOverlay();
setInterval(() => {
  let pos = null;
  try { pos = LocalPlayer.getPosition(); } catch { pos = null; }
  const st = { prompt: null, tags: [] };
  promptOk = false;
  let hubAt = null;
  if (pos && conf.show && conf.point) {
    const d = dist3(pos, conf.point);
    if (d <= conf.radiusCm) {
      claim(d);
      promptOk = fpHub() || iAmNearest(d);
      if (fpHub()) hubAt = { id: "Portkey_Dormitory.register", x: conf.point.x, y: conf.point.y, z: conf.point.z, d, text: "ลงทะเบียนคัดสรร", zCm: 100 };
      else if (promptOk) {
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
  fpShow(hubAt);
  if (pos && Date.now() - tagsAt < 1500) {
    const now = Date.now();
    // v0.3.34 ป้ายคนอื่นขนาดคงที่ (เท่าป้ายบนหัวเรา) · ไกลเกิน tagRangeCm = ไม่เห็น · ระหว่าง tagRangeCm ถึง tagClearCm ค่อยๆ ชัดขึ้น
    for (const t of tagList) {
      if (!t || !Number.isFinite(Number(t.x))) continue;
      // v0.3.22 ป้ายตัวเอง = ตำแหน่งจากเครื่องตัวเองทุกรอบ · คนอื่น = ตำแหน่งล่าสุด + ความเร็ว × เวลาที่ผ่านไป
      let w = { x: Number(t.x), y: Number(t.y), z: Number(t.z) };
      if (t.me) w = { x: pos.x, y: pos.y, z: pos.z };
      else {
        const k = t.id && tagTrack.get(t.id);
        if (k) {
          const dt = Math.min(MAX_AHEAD_MS, now - k.t + LEAD_MS);
          const gx = k.x + k.vx * dt, gy = k.y + k.vy * dt, gz = k.z + k.vz * dt;
          // ไล่ตามเร็วตามเวลาที่ผ่านไปจากรอบก่อน (ราว 16 ms ไล่ 55%)
          const f = 1 - Math.pow(0.45, Math.min(4, (now - (k.drawAt || now - 16)) / 16));
          k.drawAt = now;
          k.sx += (gx - k.sx) * f; k.sy += (gy - k.sy) * f; k.sz += (gz - k.sz) * f;
          w = { x: k.sx, y: k.sy, z: k.sz };
        }
      }
      let a = 1;
      if (!t.me) {
        const d = dist3(pos, w);
        if (d > tagRangeCm) continue;
        if (d > tagClearCm && tagRangeCm > tagClearCm) a = (tagRangeCm - d) / (tagRangeCm - tagClearCm);
        if (a < 0.03) continue;
      }
      const at = project({ x: w.x, y: w.y, z: w.z + tagLift });
      if (!onScreen(at)) continue;
      st.tags.push({ k: t.me ? "me" : String(t.id || st.tags.length), x: Math.round(at.x * 10000) / 10000, y: Math.round(at.y * 10000) / 10000, t: String(t.t || ""), n: Number(t.n) || 0, me: !!t.me, s: 1, a: Math.round(a * 100) / 100 });
    }
  }
  sendOverlay(st);
}, 16);   // v0.3.35 ประมาณ 60 รอบ/วินาที ให้ป้ายตามทันตอนวิ่งเร็ว

// ---------------- กด F = เปิดลงทะเบียน (เซิร์ฟตรวจระยะและสิทธิ์อีกครั้ง) ----------------
let lastF = 0;
function onF() {
  if (!promptOk || Date.now() - lastF < 300) return;
  lastF = Date.now();
  Events.emitServer("dorm:open", {});
}
Events.on("portkey:fPress", (id) => { if (id === "Portkey_Dormitory.register") onF(); });
try { Key.bind("f", "down", () => { if (!fpHub()) onF(); }); } catch (e) { console.warn(`[${RES}] bind f failed`, e); }

// ---------------------------------------------------------------------
// v0.3.25 ลองชุดในเมนูแอดมิน: กล้องถอยดูทั้งตัว หมุนตัวได้ (แบบตู้เสื้อผ้าของ Portkey_character)
// v0.3.29 เลิกสลับเพศ (เกมไม่มีตัวเลือก) · เปิดโหมดแก้หน้าตาไว้ตอนลองชุดเพื่อให้หมุนได้
// ปิดเมนู ADMIN (portkey:uiOpen false) = คืนทุกอย่าง
// ---------------------------------------------------------------------
const fit = { on: false, at: null, yaw: 0, locked: false, creator: false };
// v0.3.29 เล็งสูงขึ้นและถอยออก ให้หัวไม่ล้นขอบบน (0.3.27: 430/8 หัวเกินขอบ)
const FIT_CAM = { dist: 470, height: 40, pitch: -2, fov: 40, shift: 0 };
function fitNote(text) { Events.emitServer("dorm:fitNote", { text }); }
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
// v0.3.29 เปิดโหมดแก้หน้าตา (แบบหน้าสร้างตัวละคร ที่หมุนตัวได้) ไว้ตลอดตอนลองชุด · ไม่บันทึก ออก = cancel คืนหน้าตาเดิม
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
  setTimeout(() => { if (fit.on) fitAnchor(); }, 600);   // แบบหน้าสร้างตัวละคร: ตรึงตัวหลังเปิดโหมด
  fitCam();
  setTimeout(() => { if (fit.on) fitCam(); }, 400);
  // v0.3.31 เข้าโหมดแก้หน้าตาแล้วเกมดึงคีย์บอร์ดไป = ขอให้เมนู ADMIN รับคีย์บอร์ดคืน (ปุ่มลูกศรในหน้าต่างเลือกชุด)
  for (const ms of [300, 900, 1800]) setTimeout(() => { if (fit.on) adminFocus(); }, ms);
}
function adminFocus() { try { Events.emit("sixski:focus"); } catch { /* ไม่มี sixski-admin */ } }
function fitStop() {
  if (!fit.on) return;
  fit.on = false;
  Events.emitServer("dorm:fitEnd", {});
  fitCreatorOff();
  try { CreatorPreview.restoreCamera(); } catch { /* ไม่เป็นไร */ }
  if (fit.at) { try { LocalPlayer.releaseAnchor(); } catch { /* ไม่เป็นไร */ } }
  fit.at = null;
  fitLock(false);
}
// v0.3.29 หมุน: ตรึงตัวด้วยมุมใหม่ (วิธีของหน้าสร้างตัวละคร) ไม่ได้ค่อยใช้คำสั่งหมุนของพรีวิว · บอกผลทุกครั้ง (ตามรอย)
function fitTurn(deg) {
  if (!deg) return;
  if (!fit.on) { fitNote("หมุน: ยังไม่ได้เปิดโหมดลองชุด"); return; }
  fit.yaw = (((fit.yaw + deg) % 360) + 360) % 360;
  let how = "";
  if (fitAnchor()) how = "anchor";
  else { try { if (typeof CreatorPreview.rotate === "function") { CreatorPreview.rotate(deg); how = "preview"; } } catch (e) { console.warn(`[${RES}] CreatorPreview.rotate failed`, e); } }
  fitNote(`หมุน ${deg > 0 ? "ขวา" : "ซ้าย"} ด้วย ${how || "ไม่มีคำสั่งหมุน"} · โหมดแก้หน้าตา ${fit.creator ? "เปิด" : "ปิด"} · มุม ${Math.round(fit.yaw)}°`);
  setTimeout(adminFocus, 200);
}
Events.on("dorm:fit", (raw) => {
  const d = parse(raw);
  if (d.on === false) { fitStop(); return; }
  // กดหมุนตอนยังไม่เริ่มโหมดลองชุด (เช่น หลัง restart) = เริ่มให้เอง · v0.3.29 เลิกสลับเพศ (เกมไม่มีตัวเลือกนี้)
  if (d.on === true || (d.turn && !fit.on)) fitStart();
  if (d.turn) fitTurn(Number(d.turn) || 0);
});
Events.on("portkey:uiOpen", (open) => { if (open === false || open === "false") fitStop(); });
Events.on("resourceStop", (name) => { if (name === RES) fitStop(); });
