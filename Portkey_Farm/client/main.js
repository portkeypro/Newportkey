// =====================================================================
// Portkey_Farm (ฝั่งผู้เล่น)  v2.2.0
// ป้ายสถานะเหนือต้นไม้ (เห็นเมื่อเดินเข้าไปใกล้) + ป้ายลอยปุ่ม F
// F ที่กระถางว่าง = เปิดหน้าต่างปลูก (เมล็ด › ปุ๋ย › สรุป) · F ค้างที่กระถางที่โตเต็มที่ = เก็บเกี่ยวทั้งกระถาง
// ปุ่ม F ใช้ร่วมกับ resource อื่น (เช่น Portkey_Herb): แสดงและทำงานเฉพาะป้ายที่ใกล้ที่สุด
//   ทุก resource ส่ง Events.emit("portkey:fClaim", { res, d }) ทุกเฟรมที่มีป้าย (d = ระยะ ซม.)
// =====================================================================

const RES = "Portkey_Farm";
const UI = `fw://resources/${RES}/ui/labels.html`;
const PICKER = `fw://resources/${RES}/ui/picker.html`;

let st = null;              // ข้อมูลจากเซิร์ฟ
let timeOffset = 0;
let otherUi = false, adminUi = false, selfUi = false;
let view = null, viewReady = false, frameTimer = null;
const bound = [];

function parse(p) { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } }
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
Events.on("portkey:uiOpen", (open) => { if (!selfUi) otherUi = !!open; });
Events.on("portkey:adminOpen", (open) => { adminUi = !!open; });
const uiBlocked = () => otherUi || adminUi || !!picker || !!rune;   // v3.15.0 กำลังลากเส้นรูน

// กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
let hudHid = false;
Events.on("portkey:hudHide", (raw) => {
  const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
  for (const v of [view]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
});
// ---------------------------------------------------------------------
// ป้าย F ที่ใกล้ที่สุดเท่านั้น (แชร์กับ resource อื่น)
// ---------------------------------------------------------------------
const claims = {};   // res -> { d, t }
Events.on("portkey:fClaim", (raw) => { const c = parse(raw); if (c && c.res && c.res !== RES) claims[c.res] = { d: Number(c.d), t: Date.now() }; });
function iAmNearest(d) {
  const now = Date.now();
  for (const c of Object.values(claims)) if (now - c.t < 250 && c.d < d) return false;
  return true;
}

// ---------------------------------------------------------------------
// ท่าทาง (ท่าปลูก / ท่าเก็บเกี่ยว / แอดมินลองท่า)
// ---------------------------------------------------------------------
let clipTimer = null;
// v3.22.0 👆 กดทีเดียว: ขยับไม่ได้ระหว่างเล่นท่าเก็บ (sec 0 = ปลดเลย) · กันค้าง: ปลดเองไม่เกิน sec + 1.5 วิ
let tapTimer = null, tapLocked = false;
function tapLock(on) {
  if (on === tapLocked) return;
  tapLocked = on;
  try { if (on) LocalPlayer.stopPlayerInput(); else LocalPlayer.restorePlayerInput(); } catch { try { Game.lockControls(on); } catch { /* ไม่เป็นไร */ } }
}
Events.on("pkfarm:tapLock", (raw) => {
  const d = parse(raw) || {}, sec = Math.min(15, Math.max(0, Number(d.sec) || 0));
  clearTimeout(tapTimer);
  if (!sec) return tapLock(false);
  tapLock(true);
  tapTimer = setTimeout(() => tapLock(false), (sec + 1.5) * 1000);
});
Events.on("pkfarm:clip", (raw) => {
  const d = parse(raw) || {};
  if (!d.clip) return;
  clearTimeout(clipTimer);
  try { LocalPlayer.playClip(d.clip, d.hold ? { loop: false, hold: true } : { loop: true }); } catch { return; }
  clipTimer = setTimeout(() => { try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }, Math.max(0.5, Math.min(15, Number(d.seconds) || 2)) * 1000);
});
Events.on("pkfarm:clipStop", () => { clearTimeout(clipTimer); try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } });
Events.on("pkfarm:got", (raw) => { const d = parse(raw); if (!d || note({ ev: "labels:got", d })) return; if (view !== null && viewReady) Web.emit(view, "labels:got", d); });
Events.on("pkfarm:steal", (raw) => { const d = parse(raw); if (!d || note({ ev: "labels:steal", d: { msg: d.msg } })) return; if (view !== null && viewReady) Web.emit(view, "labels:steal", d); else notify(d.msg, d.ok); });   // v2.3.4
// v3.0.0 แผงคำแนะนำปุ่มตอนวาง/ลองในเกม (เมนู ADMIN ปิดชั่วคราว) แทนแถบย่อของเมนู F6 เดิม
Events.on("pkfarm:mini", (raw) => { const d = parse(raw); if (d && view !== null && viewReady) Web.emit(view, "labels:mini", d); });
// v3.2.0 หน้าต่างวาง/ลากของฟาร์ม (gizmo.js) มีแผงบอกปุ่มของตัวเองอยู่ขวาจอ: ซ่อนแผงนี้ไม่ให้ซ้อนกัน
Events.on("pkfarm:gzPanel", (open) => { if (view !== null && viewReady) Web.emit(view, "labels:miniHide", { hide: !!open && open !== "false" }); });
Events.on("pkfarm:toast", (raw) => { const d = parse(raw); if (!d || note({ text: String(d.msg || ""), ok: d.ok })) return; if (view !== null && viewReady) Web.emit(view, "labels:toast", d); else notify(d.msg, d.ok); });

// ---------------------------------------------------------------------
// ข้อมูลจากเซิร์ฟ
// ---------------------------------------------------------------------
Events.on("pkfarm:state", (raw) => {
  const d = parse(raw); if (!d) return;
  const keysChanged = !st || JSON.stringify(st.keys) !== JSON.stringify(d.keys);
  st = d;
  timeOffset = d.now - Date.now();
  if (keysChanged) bindKeys(d.keys || {});
  ensureView();
  sendDefs();
});

// วงเรืองบอกตำแหน่ง (พร็อพที่จะเลือก / ช่องที่กำลังขยับ)
const MARK = `${RES}:mark`;
let markOn = false;
Events.on("pkfarm:mark", (raw) => {
  const d = parse(raw);
  if (markOn) { try { Shapes.destroy(MARK); } catch { /* ไม่เป็นไร */ } try { Shapes.destroy(MARK + ":c"); } catch { /* ไม่เป็นไร */ } markOn = false; }
  if (!d) return;
  const color = { r: 0.37, g: 0.83, b: 0.91, a: 0.95 };
  try {
    Shapes.create(MARK, { type: "ring", center: { x: d.x, y: d.y, z: d.z + 3 }, radius: Math.max(5, d.r || 40), ground: false, color, fill: { ...color, a: 0.15 }, thickness: 4 });
    Shapes.create(MARK + ":c", { type: "cylinder", center: { x: d.x, y: d.y, z: d.z }, radius: 1.5, height: d.h || 120, color });
    markOn = true;
  } catch (e) { console.warn(`[${RES}] mark failed`, e); }
});

// ---------------------------------------------------------------------
// หน้าเว็บป้าย (ใสทั้งจอ ไม่รับเมาส์/คีย์บอร์ด)
// ---------------------------------------------------------------------
function ensureView() {
  if (view !== null) return;
  try { view = Web.createView(UI, { focus: false, zIndex: 6 }); } catch (e) { console.warn(`[${RES}] cannot create label view`, e); view = null; return; }
  Web.on(view, "labels:ready", () => { viewReady = true; sendDefs(); });
  // v2.7.2 ถ้าหน้าป้ายไม่ตอบใน 8 วิ (เช่นโหลดตอนเกมยังไม่พร้อมหลังเข้าเซิร์ฟ) สร้างใหม่
  const vid = view;
  setTimeout(() => { if (view === vid && !viewReady) { try { Web.destroyView(vid); } catch { /* ไม่เป็นไร */ } clearInterval(frameTimer); view = null; ensureView(); } }, 8000);
  frameTimer = setInterval(frame, 33);
}
// v2.3.1 👁 ปรับปุ่มเก็บเกี่ยวในเกม: ต้นตัวอย่าง (โตเต็มที่) + ป้ายสถานะ + ปุ่ม F เก็บ ตามค่าที่กำลังปรับ
let hpPrev = null;
Events.on("pkfarm:hpPreview", (raw) => { const d = parse(raw) || {}; const was = !!hpPrev; hpPrev = d.on ? d : null; if (was !== !!hpPrev || hpPrev) sendDefs(); });
function sendDefs() {
  if (view === null || !viewReady || !st) return;
  const plants = st.plants.map((p) => ({ id: p.id, type: p.type, name: p.name, fert: p.fert, total: p.total, done: p.done, cur: p.cur, from: p.from, ripe: p.ripe, stage: p.stage, stages: p.stages, bin: !!p.bin }));
  if (hpPrev) plants.push({ id: "__hp", type: hpPrev.type, name: hpPrev.name, fert: "", total: 1, done: 1, cur: 0, from: 0, ripe: true, stage: 1, stages: 2 });
  Web.emit(view, "labels:defs", { offset: timeOffset, styles: st.styles, imageBase: st.imageBase, hv: st.hv || {}, promptScale: st.promptScale || 1, fpShared: !!st.fpShared, plants });
}
function keyLabel(k) {
  k = String(k || "");
  if (k === "mouse2") return "คลิกขวา";
  // แสดงเป็นตัวอังกฤษพิมพ์ใหญ่เสมอ ไม่ขึ้นกับภาษาแป้นพิมพ์ในเครื่อง (เช่นไม่กลายเป็น "ด")
  return k.length === 1 ? k.toUpperCase() : k.replace(/^key/i, "").toUpperCase();
}

// ---------------------------------------------------------------------
// ทุกเฟรม: ฉายตำแหน่งต้นไม้เป็นตำแหน่งบนจอ + หาเป้าหมายของปุ่ม F ที่ใกล้ที่สุด
// ---------------------------------------------------------------------
const seen = {};
let goal = null;   // { kind: "plant"|"harvest", id (กระถาง), d, pos }
function frame() {
  if (view === null || !viewReady || !st) return;
  const out = [], prompts = [];
  let cam = null, me = null;
  try { cam = Camera.capture(); } catch { cam = null; }
  try { me = LocalPlayer.getPosition(); } catch { me = null; }
  goal = null;
  if (cam && cam.position && cam.rotation && me && !uiBlocked()) {
    const RAD = Math.PI / 180;
    const yaw = cam.rotation.yaw * RAD, pitch = cam.rotation.pitch * RAD;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const fwd = { x: cp * cy, y: cp * sy, z: sp }, right = { x: -sy, y: cy, z: 0 }, up = { x: -sp * cy, y: -sp * sy, z: cp };
    let W = 1920, H = 1080;
    try { const sz = Web.getScreenSize(); if (sz && sz.width) { W = sz.width; H = sz.height; } } catch { /* ค่าเริ่มต้น */ }
    const focal = (W / 2) / Math.tan((((cam.lens && cam.lens.fov) || 90) * RAD) / 2);
    const proj = (pt) => {
      const d = { x: pt.x - cam.position.x, y: pt.y - cam.position.y, z: pt.z - cam.position.z };
      const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z;
      if (depth < 30) return null;
      const sx = W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth;
      const syy = H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth;
      if (sx < -300 || sx > W + 300 || syy < -200 || syy > H + 200) return null;
      return { x: sx / W, y: syy / H, dist: Math.hypot(d.x, d.y, d.z) };
    };
    const now = Date.now();
    const feet = me.z - 95;
    const reach = st.reachCm;
    // เป้าหมาย F: กระถางว่าง (ปลูก) / กระถางที่โตเต็มที่ทุกต้น (เก็บเกี่ยว) · เลือกอันที่ใกล้ที่สุด
    for (const pot of st.pots || []) {
      // v3.11.0 กระถางที่ต้นขึ้น 💧 (ถึงรอบรดน้ำ) = ปุ่ม F รดน้ำ
      const dry = pot.state === "grow" && !pot.bin && (st.plants || []).some((p) => p.pot === pot.id && p.wDue && now >= p.wDue);
      if (pot.state === "grow" && !dry) continue;
      const pts = pot.slots.length ? pot.slots : [pot];
      let d = Infinity;
      for (const q of [pot, ...pts]) d = Math.min(d, Math.hypot(q.x - me.x, q.y - me.y, q.z - feet));
      if (pot.state === "ripe" || dry) for (const p of st.plants) if (p.pot === pot.id) d = Math.min(d, Math.hypot(p.x - me.x, p.y - me.y, p.z - feet));
      const kind = dry ? "water" : pot.state === "ripe" ? "harvest" : "plant", rb = st.reachBy || {}, r0 = Number(rb[fpKind(kind, pot.bin)]) || reach;   // v3.19.0 ระยะแยกตามชนิด
      if (d <= r0 + 100 && (!goal || d < goal.d)) goal = { kind, id: pot.id, d, pot, bin: !!pot.bin };
    }
    if (goal) {
      try { Events.emit("portkey:fClaim", { res: RES, d: goal.d }); } catch { /* ไม่เป็นไร */ }
      if (!iAmNearest(goal.d)) goal = null;
    }
    // ป้ายสถานะ 1 อันต่อกระถาง: เหนือกลางกระถาง · ใช้ต้นที่จะโตเต็มที่ช้าที่สุดเป็นตัวบอกเวลา
    const byPot = new Map();
    // v2.7.4 ต้นในกระถางเดียวกันที่อยู่ห่างกันเกิน 1.5 ม. (เช่นโต๊ะยาวที่มีหลายรางดิน) แยกป้ายเป็นกลุ่ม
    for (const p of st.plants) {
      const k0 = p.pot || p.id;
      let k = k0;
      for (let i = 0; ; i++) { k = i ? `${k0}#${i}` : k0; const g = byPot.get(k); if (!g || g.some((q) => Math.hypot(q.x - p.x, q.y - p.y) <= 150)) break; }
      if (!byPot.has(k)) byPot.set(k, []); byPot.get(k).push(p);
    }
    const lz = Number(st.labelZ) || 0, ls = Number(st.labelScale) || 1;
    for (const [k, list] of byPot) {
      const n = list.length;
      const c = list.reduce((a, p) => ({ x: a.x + p.x / n, y: a.y + p.y / n, z: Math.max(a.z, p.z + p.h) }), { x: 0, y: 0, z: -Infinity });
      const toMe = Math.hypot(c.x - me.x, c.y - me.y, c.z - 40 - feet);
      // v3.10.0 ถังหมัก: ป้ายอยู่ที่ความสูงที่ตั้งไว้ (ทับป้ายของเกม) · ระยะที่ขึ้น / ขนาดตอนใกล้-ไกล ตั้งแยก · ไม่เช็กของบัง (ตัวถังเองบัง)
      const bin = list[0].bin && list[0].lz != null ? (st.binLabel || {}) : null;
      const range = bin && bin.rangeCm ? bin.rangeCm : st.labelRangeCm;
      if (toMe > range) continue;
      // v2.3.4 วัดจากผิวดิน (ฐานต้นที่ต่ำสุด) ทุกกระถางระดับเดียวกัน · เซิร์ฟรุ่นเก่าวัดจากยอดต้น
      const soil = list.reduce((a, p) => Math.min(a, p.z), Infinity);
      const top = proj({ x: c.x, y: c.y, z: bin ? list[0].lz : st.labelSoil ? soil + lz : c.z + 25 + lz });
      if (!top) continue;
      const fade = toMe > range * 0.8 ? Math.max(0, (range - toMe) / (range * 0.2)) : 1;
      if (bin) {
        const t = Math.max(0, Math.min(1, (top.dist - 150) / Math.max(1, range - 150)));
        out.push({ id: list[0].id, x: top.x, y: top.y, s: (Number(bin.near) || 1) + ((Number(bin.far) || 1) - (Number(bin.near) || 1)) * t, a: fade, c: 1 });
        continue;
      }
      const sv = seen[k] || (seen[k] = { ok: true, t: 0 });
      if (toMe < 400) { sv.ok = true; sv.t = 0; }   // v2.7.4 ยืนใกล้ (ไม่เกิน 4 ม.) ไม่เช็กของบัง · เดิมใบไม้/ขอบกระถางบังเส้นเช็ก ป้ายเลยหาย
      else if (now - sv.t > 300) {
        sv.t = now;
        try { const end = { x: c.x, y: c.y, z: c.z }; const hit = World.lineTrace(cam.position, end, { objectTypes: ["worldStatic"] }); sv.ok = !hit || hit.distance >= Math.hypot(end.x - cam.position.x, end.y - cam.position.y, end.z - cam.position.z) - 60; } catch { sv.ok = true; }
      }
      if (!sv.ok) continue;
      const rep = list.reduce((a, p) => (!a || (!p.ripe && (a.ripe || (p.total - p.done) > (a.total - a.done))) ? p : a), null);
      out.push({ id: rep.id, x: top.x, y: top.y, s: ls * Math.max(0.5, Math.min(1.1, 1.3 - top.dist / 1500)), a: fade });
    }
    if (goal) {
      const g = goal, pts = g.kind === "harvest" || g.kind === "water" ? st.plants.filter((p) => p.pot === g.id) : g.pot.slots;
      const c = pts.length ? pts.reduce((a, p) => ({ x: a.x + p.x / pts.length, y: a.y + p.y / pts.length, z: Math.max(a.z, p.z + (p.h || 0) * 0.45) }), { x: 0, y: 0, z: -Infinity }) : g.pot;
      const at = proj({ x: c.x, y: c.y, z: c.z + (g.bin ? 0 : g.kind === "harvest" ? Number(st.harvestZ ?? 45) : g.kind === "water" ? Number(st.waterZ ?? st.harvestZ ?? 45) : Number(st.plantZ ?? 45)) });   // v3.19.0 ถัง: ความสูงอยู่ในตำแหน่งแล้ว
      const prog = press && press.harvest ? Math.min(1, (now - press.t) / Math.max(1, st.harvestHoldMs)) : 0;
      const nm = g.kind === "harvest" ? [...new Set(pts.map((p) => p.name))].join(", ") : "";
      if (at) prompts.push({ kind: g.kind, x: at.x, y: at.y, key: keyLabel(keyOf(g.kind, g.bin)), prog, name: nm, text: g.kind === "plant" ? (g.pot && g.pot.text) || st.plantText || "ปลูก" : g.kind === "water" ? st.waterText || "💧 รดน้ำ" : "", s: g.kind === "harvest" ? Number(st.harvestScale) || 1 : Number(st.promptScale) || 1 });
    }
  }
  if (hpPrev && cam && cam.position && cam.rotation) {   // ตัวอย่างตอนแอดมินปรับ (หน้าต่างแอดมินเปิดอยู่ก็โชว์)
    const RAD = Math.PI / 180, c = hpPrev.cfg || {};
    const yaw = cam.rotation.yaw * RAD, pitch = cam.rotation.pitch * RAD;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const fwd = { x: cp * cy, y: cp * sy, z: sp }, right = { x: -sy, y: cy, z: 0 }, up = { x: -sp * cy, y: -sp * sy, z: cp };
    let W = 1920, H = 1080; try { const sz = Web.getScreenSize(); if (sz && sz.width) { W = sz.width; H = sz.height; } } catch { /* ค่าเริ่มต้น */ }
    const focal = (W / 2) / Math.tan((((cam.lens && cam.lens.fov) || 90) * RAD) / 2);
    const pj = (pt) => { const d = { x: pt.x - cam.position.x, y: pt.y - cam.position.y, z: pt.z - cam.position.z }; const depth = d.x * fwd.x + d.y * fwd.y + d.z * fwd.z; if (depth < 30) return null;
      return { x: (W / 2 + ((d.x * right.x + d.y * right.y) * focal) / depth) / W, y: (H / 2 - ((d.x * up.x + d.y * up.y + d.z * up.z) * focal) / depth) / H, dist: Math.hypot(d.x, d.y, d.z) }; };
    if (c.view === "plant") {   // v2.6.5 ดูปุ่ม F ปลูก (กระถางว่าง: วัดจากผิวดิน)
      const ap = pj({ x: hpPrev.x, y: hpPrev.y, z: hpPrev.z + (Number(c.plantZ) || 0) });
      if (ap) prompts.push({ kind: "plant", x: ap.x, y: ap.y, key: keyLabel(keyOf("plant")), prog: 0, name: "", text: st.plantText || "ปลูก", s: Number(c.plantScale) || 1 });
    } else {
    const top = pj({ x: hpPrev.x, y: hpPrev.y, z: st.labelSoil ? hpPrev.z + (Number(c.labelZ) || 0) : hpPrev.z + hpPrev.h + 25 + (Number(c.labelZ) || 0) });
    if (top) out.push({ id: "__hp", x: top.x, y: top.y, s: (Number(c.labelScale) || 1) * Math.max(0.5, Math.min(1.1, 1.3 - top.dist / 1500)), a: 1 });
    const at = pj({ x: hpPrev.x, y: hpPrev.y, z: hpPrev.z + hpPrev.h * 0.45 + (Number(c.harvestZ) || 0) });
    if (at) prompts.push({ kind: "harvest", x: at.x, y: at.y, key: keyLabel(keyOf("harvest")), prog: 0, name: hpPrev.name, s: Number(c.harvestScale) || 1 });
    }
  }
  pressTick();
  Web.emit(view, "labels:frame", { list: out, prompts, target: "" });
}

// ---------------------------------------------------------------------
// ปุ่ม F: แตะ = เปิดหน้าต่างปลูก · ค้าง = เก็บเกี่ยวทั้งกระถาง
// v2.3.4 ปุ่มปลูก / ปุ่มเก็บ ตั้งแยกกันได้ · เก็บแบบกดค้าง (hold) หรือกดทีเดียว (tap)
// ---------------------------------------------------------------------
let press = null;
// v3.19.0 ป้าย F ตัวกลาง: ปุ่มแยกตามชนิด (ปลูก / เก็บ / รดน้ำ / ถังหมัก) · goal.bin = ถังหมัก
const fpKind = (kind, bin) => (bin ? "bin" : kind);
const keyOf = (kind, bin) => { const k = (st && st.keys) || {}; const s = fpKind(kind, bin); return String((s === "harvest" ? k.harvest : s === "water" ? k.water || k.plant : s === "bin" ? k.bin || k.plant : k.plant) || k.act || "f").toLowerCase(); };
const isDown = (k) => { try { return !!Key.isDown(k); } catch { return null; } };
function keyDown(key) {
  if (press || uiBlocked() || !st || !goal) return;
  const g = goal;
  if (keyOf(g.kind, g.bin) !== key) return;
  press = { key, t: Date.now(), harvest: "" };
  if (g.kind === "harvest") {
    Events.emitServer("pkfarm:harvestBegin", { id: g.id });
    if (st.hv && st.hv.mode === "tap") return;   // v3.22.0 กดทีเดียว: เซิร์ฟเล่นท่าครบเวลาแล้วให้ของเอง
    press.harvest = g.id; return;
  }
  if (g.kind === "plant") Events.emitServer("pkfarm:open", { id: g.id });
  if (g.kind === "water") Events.emitServer("pkfarm:water", { id: g.id });   // v3.11.0
}
function keyUp() {
  const p = press; press = null;
  if (p && p.harvest) Events.emitServer("pkfarm:harvestCancel", {});
}
function pressTick() {
  if (!press) return;
  const down = isDown(press.key);
  if (down === false) return keyUp();
  if (press.harvest) {
    if (!goal || goal.id !== press.harvest || uiBlocked()) { Events.emitServer("pkfarm:harvestCancel", {}); press.harvest = ""; return; }
    if (Date.now() - press.t >= st.harvestHoldMs) { Events.emitServer("pkfarm:harvest", { id: press.harvest }); press.harvest = ""; }
  }
}
function bindKeys(keys) {
  for (const [k, h, mode] of bound) { try { Key.unbind(k, mode, h); } catch { /* ไม่เป็นไร */ } }
  bound.length = 0;
  press = null;
  const list = [...new Set([keys.plant || keys.act || "f", keys.harvest || keys.act || "f", keys.water || keys.plant || "f", keys.bin || keys.plant || "f"].map((x) => String(x).toLowerCase()))];
  for (const k of list) {
    const h = (key, state) => {
      const down = state === undefined || state === "down" || state === true || state === 1 || state === "pressed";
      if (down) keyDown(k); else if (press && press.key === k) keyUp();
    };
    try { Key.bind(k, "both", h); bound.push([k, h, "both"]); } catch (e) { console.warn(`[${RES}] bind ${k} failed`, e); }
  }
}

// ---------------------------------------------------------------------
// หน้าต่างปลูก (เมล็ด › ปุ๋ย › สรุป)
// ---------------------------------------------------------------------
let picker = null;   // { id, data }
// v3.6.0 โหมดมืดของตัวละคร (/ondark /offdark ใน sixski-hud)
let dark = false;
Events.on("portkey:dark", (raw) => { dark = raw === true || raw === "true"; if (picker) Web.emit(picker.id, "pick:dark", { on: dark }); });
try { Events.emit("portkey:darkWho", "1"); } catch { /* ไม่เป็นไร */ }
function uiFlag(open) { selfUi = true; try { Events.emit("portkey:uiOpen", open); } finally { selfUi = false; } }
// v3.6.1 เลือกแล้ว ปลูกสำเร็จ หรือปิดหน้าต่าง = เก็บคำเตือนล่างจอทันที
let warned = false;
function clearWarn() { if (!warned) return; warned = false; note({ ev: "pickClear", d: {} }); }
function closePicker() {
  if (!picker) return;
  if (picker.wait) clearTimeout(picker.wait);
  try { Web.destroyView(picker.id); } catch { /* ปิดไปแล้ว */ }
  picker = null;
  clearWarn();
  uiFlag(false);
  Events.emitServer("pkfarm:pickPrev", {});   // v3.4.0 ลบต้นโปร่งในกระถาง
}
// v3.4.0 ปลูกสำเร็จ = ปิด · มานาไม่พอ = เตือนล่างจอ (หน้าต่างยังเปิดอยู่)
Events.on("pkfarm:pickDone", () => closePicker());
Events.on("pkfarm:compostDone", () => closePicker());   // v3.8.0 ถังหมักปุ๋ย ใช้หน้าต่างเดียวกัน
const pickWarn = (raw) => {
  const d = parse(raw) || {};
  if (!picker) return notify(String(d.text || "").replace(/\n/g, " "));
  if (picker.wait) { clearTimeout(picker.wait); picker.wait = null; }
  Web.emit(picker.id, "pick:warn", d);
};
Events.on("pkfarm:pickWarn", pickWarn);
Events.on("pkfarm:compostWarn", pickWarn);
// v3.15.0 ✍️ ลากเส้นรูนก่อนปลูก: เซิร์ฟเช็กของครบแล้วส่งลายมา · ลากผ่าน = ปลูก · Esc = ยกเลิก (ของไม่หาย)
const RUNE = `fw://resources/${RES}/ui/rune.html`;
let rune = null;   // { id, data }
// v3.26.0 🪄 มินิเกมร่ายมนต์: ตัวละครยืนโบกไม้ (ขยับไม่ได้ กล้องยังหมุนได้) · เซิร์ฟนับจังหวะเอง
let runeEnd = null;
function closeRune() {
  if (!rune) return;
  gStop(rune, "draw");
  try { Web.destroyView(rune.id); } catch { /* ปิดไปแล้ว */ }
  rune = null; clearTimeout(runeEnd); runeEnd = null;
  uiFlag(false);
  tapLock(false);
  try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ }
}
function gStop(r, k) { const sid = r && r.gs && r.gs[k]; if (!sid) return; try { Audio.stopSound(sid); } catch { /* จบไปแล้ว */ } r.gs[k] = 0; }
Events.on("pkfarm:rune", (raw) => {
  const d = parse(raw) || {};
  if (picker) { if (picker.wait) { clearTimeout(picker.wait); picker.wait = null; } closePicker(); }
  closeRune();
  let id;
  try { id = Web.createView(RUNE, { focus: true, zIndex: 125 }); } catch (e) { notify(`[${RES}] เปิดหน้าร่ายมนต์ไม่ได้`); Events.emitServer("pkfarm:runeCancel", {}); return; }
  rune = { id, data: d };
  uiFlag(true);
  tapLock(true);
  try { if (d.clip) LocalPlayer.playClip(d.clip, { loop: true }); } catch { /* ไม่มีท่า */ }
  Web.on(id, "rune:ready", () => { if (rune && rune.id === id) { Web.emit(id, "rune:dark", { on: dark }); Web.emit(id, "rune:init", rune.data); } });
  Web.on(id, "rune:ok", (payload) => {
    if (!rune || rune.id !== id) return;
    const p = parse(payload) || {};
    Events.emitServer("pkfarm:runeOk", { tok: rune.data.tok, presses: Array.isArray(p.presses) ? p.presses.slice(0, 60) : [] });
    tapLock(false);
    try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ }
    runeEnd = setTimeout(() => closeRune(), 6000);   // กันค้าง: ไม่ได้ผลจากเซิร์ฟก็ปิดเอง
  });
  // v3.28.0 เสียงของเกมในมินิเกม: หน้าเล่นเองไม่ได้ ให้เกมเล่นที่ตัวเรา
  Web.on(id, "rune:gsnd", (payload) => {
    if (!rune || rune.id !== id) return;
    const p = parse(payload) || {}, ev = String(p.ev || "");
    if (!/^[A-Za-z0-9_]{1,120}$/.test(ev)) return;
    try { const sid = Audio.playSound(ev, p.sec > 0 ? { duration: Math.min(30, Number(p.sec)) } : {}); if (p.k === "draw") { gStop(rune, "draw"); rune.gs = { ...(rune.gs || {}), draw: sid }; } } catch { /* เกมไม่รองรับ */ }
  });
  Web.on(id, "rune:gsndStop", (payload) => { if (rune && rune.id === id) gStop(rune, String((parse(payload) || {}).k || "")); });
  Web.on(id, "rune:close", () => { if (rune && rune.id === id) closeRune(); });
  Web.on(id, "rune:cancel", () => { if (rune && rune.id === id) { closeRune(); Events.emitServer("pkfarm:runeCancel", {}); } });
});
Events.on("pkfarm:runeRes", (raw) => { const d = parse(raw) || {}; if (rune) Web.emit(rune.id, "rune:res", d); });
Events.on("pkfarm:picker", (raw) => openPicker(raw));
Events.on("pkfarm:compost", (raw) => openPicker(raw));
function openPicker(raw) {
  const d = parse(raw); if (!d) return;
  if (picker) { picker.data = d; Web.emit(picker.id, "pick:data", d); return; }   // v3.8.0 ถังหมักก็ใช้หน้าต่างนี้
  let id;
  try { id = Web.createView(PICKER, { focus: true, zIndex: 120 }); } catch (e) { notify(`[${RES}] เปิดหน้าต่างปลูกไม่ได้`); return; }
  picker = { id, data: d };
  uiFlag(true);
  Web.on(id, "pick:ready", () => { if (picker && picker.id === id) { Web.emit(id, "pick:dark", { on: dark }); Web.emit(id, "pick:data", picker.data); } });
  // v3.6.0 คำเตือน = กระดาษแดงล่างจอ (ไม่มีแจ้งเตือนกลาง = กระดาษในหน้านี้)
  Web.on(id, "pick:say", (payload) => { const text = String((parse(payload) || {}).text || ""); if (!text) return; warned = note({ ev: "pickWarn", d: { msg: text } }); if (!warned) Web.emit(id, "pick:paper", { text }); });
  Web.on(id, "pick:clear", () => clearWarn());
  Web.on(id, "pick:close", () => closePicker());
  Web.on(id, "pick:ok", (payload) => {
    const p = parse(payload) || {};
    if (!picker) return;
    if (picker.data.mode === "compost") Events.emitServer("pkfarm:compostStart", { id: picker.data.id, recipe: String(p.type || "") });
    else Events.emitServer("pkfarm:plant", { id: picker.data.id, type: String(p.type || ""), fert: String(p.fert || "") });
    if (picker.wait) clearTimeout(picker.wait);
    picker.wait = setTimeout(() => closePicker(), 1500);   // ปลูกไม่ได้ด้วยเหตุอื่น (มีข้อความแจ้งแล้ว) = ปิดเอง
  });
  Web.on(id, "pick:prev", (payload) => {
    const p = parse(payload) || {};
    if (picker && picker.data.mode !== "compost") Events.emitServer("pkfarm:pickPrev", { id: picker.data.id, type: String(p.type || ""), n: Number(p.n) || 0 });
  });
}

// ---------------------------------------------------------------------
// v2.6.3 📐 หน้าต่างตั้งตำแหน่งการ์ดแจ้งเตือน (ลากบนจอ)
// ---------------------------------------------------------------------
const GOTPOS = `fw://resources/${RES}/ui/gotpos.html`;
let gotpos = null;   // { id, data }
function closeGotPos() {
  if (!gotpos) return;
  try { Web.destroyView(gotpos.id); } catch { /* ปิดไปแล้ว */ }
  gotpos = null;
  uiFlag(false);
}
Events.on("pkfarm:gotpos", (raw) => {
  const d = parse(raw) || {};
  if (!d.on) return closeGotPos();
  if (gotpos) { gotpos.data = d; Web.emit(gotpos.id, "gp:init", d); return; }
  let id;
  try { id = Web.createView(GOTPOS, { focus: true, zIndex: 170 }); } catch (e) { notify(`[${RES}] เปิดหน้าต่างตั้งตำแหน่งไม่ได้`); Events.emitServer("pkfarm:gotposCancel", {}); return; }
  gotpos = { id, data: d };
  uiFlag(true);
  Web.on(id, "gp:ready", () => { if (gotpos && gotpos.id === id) Web.emit(id, "gp:init", gotpos.data); });
  Web.on(id, "gp:save", (payload) => Events.emitServer("pkfarm:gotposSave", parse(payload) || {}));
  Web.on(id, "gp:cancel", () => Events.emitServer("pkfarm:gotposCancel", {}));
});

// v2.6.4 🎬 หน้าต่างตั้งค่าแอนิเมชั่นตอนเก็บ (เลือกชุด + ลองเก็บที่กระถางตรงหน้า)
const HVANIM = `fw://resources/${RES}/ui/hvanim.html`;
let hva = null;   // { id, data }
function closeHva() {
  if (!hva) return;
  try { Web.destroyView(hva.id); } catch { /* ปิดไปแล้ว */ }
  hva = null;
  uiFlag(false);
}
Events.on("pkfarm:hva", (raw) => {
  const d = parse(raw) || {};
  if (!d.on) return closeHva();
  if (hva) { hva.data = d; Web.emit(hva.id, "hva:state", d); return; }
  let id;
  try { id = Web.createView(HVANIM, { focus: true, zIndex: 170 }); } catch (e) { notify(`[${RES}] เปิดหน้าต่างไม่ได้`); Events.emitServer("pkfarm:hvaOp", { op: "cancel" }); return; }
  hva = { id, data: d };
  uiFlag(true);
  Web.on(id, "hva:ready", () => { if (hva && hva.id === id) Web.emit(id, "hva:state", hva.data); });
  Web.on(id, "hva:op", (payload) => Events.emitServer("pkfarm:hvaOp", parse(payload) || {}));
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
bindKeys({ act: "f", plant: "f", harvest: "f" });
let helloTries = 0;
const helloTimer = setInterval(() => { if (st || helloTries++ > 20) return clearInterval(helloTimer); Events.emitServer("pkfarm:hello", {}); }, 3000);
Events.emitServer("pkfarm:hello", {});

// v2.6.10 /farmcheck: ส่งสถานะฝั่งเครื่องผู้เล่นให้เซิร์ฟ (หาสาเหตุป้าย/ปุ่ม F ไม่ขึ้น)
// ---------------------------------------------------------------------
// v3.10.0 /binprobe: วางโมเดลทดลองบนเครื่องนี้เครื่องเดียว แล้วลองอ่าน/เปลี่ยนค่าข้างใน เพื่อหาทางปิดป้ายของเกม
// ---------------------------------------------------------------------
const PROBE_VARS = ["bHidden", "bShowWidget", "bShowProgress", "bShowProgressWidget", "bHideWidget", "bWidgetVisible", "bShowUI", "bShowHUD", "bDisplayWidget", "bShowTimer", "bShowIcon",
  "ShowWidget", "WidgetVisible", "WidgetClass", "Widget", "ProgressWidget", "HUDWidget", "InteractWidget", "WidgetComponent", "WidgetDistance", "WidgetDrawDistance", "VisibleDistance", "DisplayDistance",
  "bIsActive", "bActive", "IsActive", "bEnabled", "Enabled", "bInteractable", "bCanInteract", "CanInteract", "bIsInteractable",
  "bIsProducing", "bProducing", "IsProducing", "bIsCrafting", "bCrafting", "bReady", "IsReady", "bIsReady", "bComplete", "bIsComplete", "bHasOutput", "bFull", "bIsFull", "bEmpty",
  "ProgressTime", "CraftTime", "CompostTime", "ProductionTime", "Duration", "TotalTime", "TimeRemaining", "RemainingTime", "ElapsedTime", "CurrentTime", "Timer", "Progress", "CurrentProgress",
  "Count", "ItemCount", "Quantity", "OutputCount", "Amount", "ItemName", "ItemID", "ItemId", "OutputItem", "OutputItemID", "ProductID", "ProductName", "LootID",
  "State", "CurrentState", "ComposterState", "Stage", "bIsConjured", "bPlaced", "IsPlaced", "bPreview", "IsPreview", "bIsPreview", "bGhost", "bIsGhost",
  "SanctuaryID", "PlacedObjectID", "ObjectID", "ConjurationID", "UniqueID", "RecipeID", "SpellcraftID"];
let probeH = 0, probePath = "", probeAt = null, probeProps = {};
const probeVal = (v) => (v && typeof v === "object" ? JSON.stringify(v) : String(v));
function probeSay(lines, ok) { try { Events.emitServer("pkfarm:probeRes", JSON.stringify({ lines, ok })); } catch { /* ไม่เป็นไร */ } }
function probeSpawn(props) {
  if (probeH) { try { Blueprints.destroy(probeH); } catch { /* ไม่เป็นไร */ } probeH = 0; }
  try { probeH = Blueprints.spawn(probePath, probeAt.x, probeAt.y, probeAt.z, { yaw: probeAt.yaw || 0, props: props || {} }) || 0; } catch (e) { probeH = 0; return String((e && e.message) || e); }
  return probeH ? "" : "เกมไม่ยอมวาง (โหลดไม่ได้ หรือชื่อ/ค่าที่ตั้งก่อนวางไม่ถูก)";
}
function probeParse(v) { const t = String(v ?? "").trim(); if (/^(true|false)$/i.test(t)) return /^true$/i.test(t); if (t !== "" && Number.isFinite(Number(t))) return Number(t); return t; }
Events.on("pkfarm:probe", (raw) => {
  const d = parse(raw) || {};
  if (typeof Blueprints === "undefined") return probeSay(["เครื่องนี้ไม่มีคำสั่ง Blueprints (ArcaneMP รุ่นเก่า)"], false);
  try {
    if (d.op === "off") { try { Blueprints.destroyAll(); } catch { /* ไม่เป็นไร */ } probeH = 0; return probeSay(["เอาถังทดลองออกแล้ว"], true); }
    if (d.op === "scan") {
      probePath = String(d.path || ""); probeAt = { x: d.x, y: d.y, z: d.z, yaw: d.yaw }; probeProps = {};
      const e = probeSpawn({}); if (e) return probeSay([`วางไม่ได้: ${e}`], false);
      const found = [];
      for (const n of PROBE_VARS) { let v; try { v = Blueprints.get(probeH, n); } catch { v = undefined; } if (v !== undefined) found.push(`${n}=${probeVal(v)}`); }
      const lines = [`วางถังทดลองแล้ว ลองอ่าน ${PROBE_VARS.length} ชื่อ เจอ ${found.length} ชื่อ`];
      for (let i = 0; i < found.length; i += 6) lines.push(found.slice(i, i + 6).join(" · "));
      if (!found.length) lines.push("ไม่เจอชื่อที่เดาไว้เลย ลองพิมพ์ /binprobe get ชื่ออื่น หรือ /binprobe call ชื่อคำสั่ง");
      lines.push("ลองเปลี่ยน: /binprobe set ชื่อ ค่า · ดูว่าป้ายเกมหายไหม · เอาออก: /binprobe off");
      return probeSay(lines, true);
    }
    if (!probeH || !probeAt) return probeSay(["ยังไม่มีถังทดลอง พิมพ์ /binprobe ใกล้ถังก่อน"], false);
    const n = String(d.name || "");
    if (!n) return probeSay(["ต้องใส่ชื่อด้วย เช่น /binprobe get bShowWidget"], false);
    if (d.op === "get") { let v; try { v = Blueprints.get(probeH, n); } catch (e) { v = undefined; } return probeSay([v === undefined ? `${n}: ไม่มีชื่อนี้ (หรืออ่านชนิดนี้ไม่ได้)` : `${n} = ${probeVal(v)}`], v !== undefined); }
    if (d.op === "call") {
      let r; try { r = Blueprints.call(probeH, n, {}); } catch (e) { r = null; }
      return probeSay([r === null || r === undefined ? `${n}: เกมไม่รับคำสั่งนี้` : `สั่ง ${n} แล้ว ได้ ${probeVal(r)} · ดูว่าป้ายเปลี่ยนไหม`], r !== null && r !== undefined);
    }
    if (d.op === "set") {
      const v = probeParse(d.value);
      let now = false; try { now = Blueprints.set(probeH, n, v); } catch { now = false; }
      probeProps = { ...probeProps, [n]: v };
      const e = probeSpawn(probeProps);
      return probeSay([`ตั้ง ${n} = ${probeVal(v)} · ตอนนี้: ${now ? "ได้" : "ไม่ได้"} · วางใหม่โดยตั้งค่าก่อนถังเริ่มทำงาน: ${e ? `ไม่ได้ (${e})` : "ได้"}`, "ดูว่าป้ายของเกมหายไหม (ถังทดลองที่วางใหม่อยู่ตรงเดิม)"], now || !e);
    }
  } catch (e) { probeSay([`ผิดพลาด: ${(e && e.message) || e}`], false); }
});
// v3.12.0 /herbprobe ids: บอกชื่อที่เกมเครื่องนี้ใช้ (รหัสหม้อในห้องต้องประสงค์ · ชื่อยา · พืชในกระถางที่โหลดอยู่)
Events.on("pkfarm:herbIds", () => {
  const lines = [];
  const uniq = (arr) => [...new Set(arr.filter(Boolean).map(String))];
  const chunk = (title, arr) => { lines.push(`${title} ${arr.length} ชื่อ${arr.length ? ":" : ""}`); for (let i = 0; i < arr.length && i < 60; i += 8) lines.push(arr.slice(i, i + 8).join(" · ")); };
  try {
    if (typeof Sanctuary !== "undefined" && Sanctuary.objects) {
      const objs = Sanctuary.objects() || [];
      chunk("รหัสของในห้องต้องประสงค์ (ใช้กับ cauldron)", uniq(objs.map((o) => o && o.type).filter((x) => x && x !== "None")));
    } else lines.push("เครื่องนี้ไม่มี Sanctuary.objects");
  } catch (e) { lines.push(`อ่านของในห้องไม่ได้: ${(e && e.message) || e}`); }
  try {
    if (typeof Brewing !== "undefined" && Brewing.recipes) {
      const raw = Brewing.recipes() || [];   // v3.13.0 เกมส่งมาเป็นกลุ่ม (เช่น ทำได้ / ยังล็อก) ไม่ใช่รายการเดียว
      const rs = Array.isArray(raw) ? raw : Object.values(raw).flatMap((v) => (Array.isArray(v) ? v : v && typeof v === "object" ? [v] : []));
      chunk("ชื่อยาที่หม้อทำได้", uniq(rs.map((r) => r && (r.potionId || r.id))));
    }
  } catch (e) { lines.push(`อ่านสูตรยาไม่ได้: ${(e && e.message) || e}`); }
  try {
    if (typeof Herbology !== "undefined" && Herbology.plots) {
      const ps = Herbology.plots() || [];
      chunk("พืชในกระถางที่โหลดอยู่", uniq(ps.map((p) => p && (p.plantId || p.plant))));
    }
  } catch (e) { lines.push(`อ่านกระถางไม่ได้: ${(e && e.message) || e}`); }
  try { Events.emitServer("pkfarm:herbIdsRes", JSON.stringify({ lines })); } catch { /* ไม่เป็นไร */ }
});
// v3.25.0 /aquacheck: ฝั่งเกมบอกว่า Aguamenti อยู่ช่องไหน ล็อกอยู่ไหม · cast = ลองร่ายให้ดู
let aquaWatch = null;
Events.on("localSpellCast", (...a) => { if (aquaWatch) aquaWatch.fired.push(String(a.map((x) => (x && typeof x === "object" ? x.name || x.spell || x.id || "" : x)).filter(Boolean).join("/")).slice(0, 60)); });
try { Events.on("localSpellCastBlocked", (...a) => { if (aquaWatch) aquaWatch.blocked.push(String(a.map((x) => (x && typeof x === "object" ? x.name || x.spell || x.reason || "" : x)).filter(Boolean).join("/")).slice(0, 60)); }); } catch { /* รุ่นเก่า */ }
Events.on("pkfarm:aquaProbe", (raw) => {
  let d = raw, name = ""; if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = {}; } }
  d = d || {};
  const id = String(d.id || "PortkeyAguamenti"), low = id.toLowerCase(), out = { slot: -1, slots: "-", unlocked: null, cast: !!d.cast };
  try { const lo = typeof Spells !== "undefined" && Spells.loadout ? Spells.loadout() : null; if (lo && Array.isArray(lo.slots)) { out.slots = lo.slots.map((x) => x || "ว่าง").join(", "); out.slot = lo.slots.findIndex((x) => String(x || "").toLowerCase().includes(low)); name = lo.slots[out.slot] || ""; } } catch (e) { out.slots = `อ่านไม่ได้ ${e && e.message}`; }
  try { if (typeof Doors !== "undefined" && Doors.isUnlocked) { const u = Doors.isUnlocked(String(d.lock || `Spell_${id}`)); out.unlocked = u === true ? true : u === false ? false : null; } } catch { out.unlocked = null; }
  const res = (r) => (r ? `${r.accepted ? "รับ" : "ไม่รับ"}${r.reason ? ` (${r.reason})` : ""}${r.spellName ? ` ${r.spellName}` : ""}` : "-");
  if (!d.cast) return Events.emitServer("pkfarm:aquaProbeRes", out);
  const watch = aquaWatch = { fired: [], blocked: [] }, lock = String(d.lock || `Spell_${id}`);
  const finish = () => { out.fired = watch.fired.join(", ") || "ไม่มี"; out.blocked = watch.blocked.join(", ") || "ไม่มี"; if (aquaWatch === watch) aquaWatch = null; Events.emitServer("pkfarm:aquaProbeRes", out); };
  // v3.28.1 ไม้ยังไม่มีคาถานี้ ทั้งที่ปลดแล้ว: ล็อกแล้วปลดใหม่ วางช่องเดิม แล้วลองอีกครั้ง (แยกว่าไม้พลาดตอนคาถามาทีหลังหรือเปล่า)
  const again = () => {
    try { Doors.setLock(lock, false); } catch (e) { out.again = `ล็อกไม่ได้ ${e && e.message}`; return finish(); }
    setTimeout(() => {
      try { Doors.setLock(lock, true); } catch (e) { out.again = `ปลดไม่ได้ ${e && e.message}`; return finish(); }
      setTimeout(() => {
        try { Spells.setLoadoutSlot(out.slot, name, undefined, false); out.again = res(Spells.cast(out.slot)); } catch (e) { out.again = `พัง ${e && e.message}`; }
        setTimeout(finish, 2000);
      }, 700);
    }, 700);
  };
  let miss = false;
  try { const r = out.slot >= 0 && Spells.cast ? Spells.cast(out.slot) : null; miss = !!(r && !r.accepted && /unavailable on the wand/i.test(String(r.reason || ""))); out.castRes = r ? res(r) : "ไม่มีในช่อง"; } catch (e) { out.castRes = `พัง ${e && e.message}`; }
  setTimeout(() => {
    try { out.recRes = Spells.castRecord ? res(Spells.castRecord(id)) : "-"; } catch (e) { out.recRes = `พัง ${e && e.message}`; }
    setTimeout(miss && out.unlocked === true ? again : finish, 2500);
  }, 2500);
});
Events.on("pkfarm:diag", () => {
  let me = null; try { me = LocalPlayer.getPosition(); } catch { me = null; }
  const dist = (q) => (me && q ? Math.round(Math.hypot(q.x - me.x, q.y - me.y, q.z - (me.z - 95))) : -1);
  const pots = (st && st.pots) || [], plants = (st && st.plants) || [];
  const near = (arr) => arr.reduce((a, q) => { const d = dist(q); return d >= 0 && (a < 0 || d < a) ? d : a; }, -1);
  Events.emitServer("pkfarm:diagRes", { st: !!st, view: view !== null, viewReady, otherUi, adminUi, picker: !!picker, pots: pots.length, plants: plants.length,
    nearPot: near(pots), nearPlant: near(plants), reach: st ? st.reachCm : 0, range: st ? st.labelRangeCm : 0, me: me ? { x: Math.round(me.x), y: Math.round(me.y), z: Math.round(me.z) } : null, goal: goal ? goal.kind : "" });
});

// v2.8.0 ทดสอบ: แผงเมล็ด/ปุ๋ยในกระเป๋า ขึ้นใต้หน้าต่างของเกมเมื่อกด F ตรงโต๊ะปลูกของเกม (โต๊ะที่แอดมินตั้งด้วย /pottable)
// ปุ่ม F ของเกมยังทำงานเหมือนเดิม · เดินห่างโต๊ะ หรือกด Backspace / Esc แผงจะปิด
const SEED_PANEL = `fw://resources/${RES}/ui/seedpanel.html`;
const SP_CLOSE_CM = 150;   // v2.8.4 เดินห่างจากจุดที่เปิดแผงเกินนี้ (ซม.) แผงจะปิด (เดิม 350 = 3.5 ม.)
let spView = null, spReady = false, spAnchor = null, spTimer = null, spTicks = 0;
function normKey(k) { return String(k || "").replace(/\.[^.:]+#\d+$/, "").slice(0, 200); }   // ตรงกับฝั่งเซิร์ฟ
function aimHit() {   // เส้นจากกลางจอไปข้างหน้า: ชนอะไรของเกมบ้าง
  try {
    const r = Camera.screenToRay(0.5, 0.5);
    if (!r || !r.origin || !r.dir) return null;
    const o = r.origin, d = r.dir, L = 60000;
    return World.lineTrace(o, { x: o.x + d.x * L, y: o.y + d.y * L, z: o.z + d.z * L }) || null;
  } catch { return null; }
}
function isPotHit(hit) {
  if (!hit || !st) return false;
  if (hit.levelObject) return Array.isArray(st.potKeys) && st.potKeys.includes(normKey(hit.levelObject));
  // v2.8.3 สิ่งของเกมที่เล็งใกล้ตำแหน่งโต๊ะที่แอดมินตั้งไว้ (ไม่เกิน 1 เมตร) ถือว่าเป็นโต๊ะนั้น
  const L = hit.location;
  if (!L || !Array.isArray(st.potPts)) return false;
  return st.potPts.some((p) => Math.hypot(L.x - p.x, L.y - p.y, L.z - p.z) <= 100);
}
function spPull() { if (spView !== null && spReady) Events.emitServer("pkfarm:panelReq", {}); }
function spClose() {
  if (spTimer !== null) { clearInterval(spTimer); spTimer = null; }
  if (spView !== null) { try { Web.destroyView(spView); } catch { /* ปิดไปแล้ว */ } }
  spView = null; spReady = false; spAnchor = null;
}
function spOpen(anchor) {
  spClose();
  let id = null;
  let scr = { width: 1920, height: 1080 }; try { const s = Web.getScreenSize(); if (s && s.width) scr = s; } catch { /* ใช้ค่าเริ่มต้น */ }
  try { id = Web.createView(SEED_PANEL, { x: 0, y: 0, width: scr.width, height: scr.height, zIndex: 150, visible: true, focus: false }); } catch { id = null; }
  if (id === null || id === undefined) return;
  spView = id; spAnchor = anchor || null; spTicks = 0;
  Web.on(id, "seed:ready", () => { if (spView !== id) return; spReady = true; spPull(); });
  spTimer = setInterval(() => {
    if (spView === null) return;
    let me = null; try { me = LocalPlayer.getPosition(); } catch { me = null; }
    if (spAnchor && me && Math.hypot(me.x - spAnchor.x, me.y - spAnchor.y) > SP_CLOSE_CM) { spClose(); return; }
    if (++spTicks % 3 === 0) spPull();   // ดึงของในกระเป๋าใหม่ราวทุก 1 วินาที
  }, 350);
}
function onSeedF() {
  const hit = aimHit();
  if (spView !== null || !isPotHit(hit)) return;
  // v2.8.6 เปิดแผงเฉพาะตอนยืนใกล้โต๊ะ (ไม่เกินระยะปิด) ไม่งั้นแผงจะโผล่แว๊บแล้วปิดเอง
  const at = hit.location || null;
  let me = null; try { me = LocalPlayer.getPosition(); } catch { me = null; }
  if (at && me && Math.hypot(me.x - at.x, me.y - at.y) > SP_CLOSE_CM) return;
  spOpen(at);
}
Events.on("pkfarm:panel", (raw) => { const d = parse(raw); if (d && spView !== null && spReady) Web.emit(spView, "seed:state", d); });
// v2.8.2 บอกว่าจุดกลางจอโดนอะไร (ไว้ดูตอนหาโต๊ะไม่เจอ)
function hitInfo(hit) {
  try {
    if (!hit) return "ไม่มีอะไรโดน";
    if (hit.levelObject) return `วัตถุของแมพ ${String(hit.levelObject)}`;
    if (hit.entity) {
      const en = typeof hit.entity === "object" ? (hit.entity.name || hit.entity.id || "") : String(hit.entity);
      return `สิ่งอื่นของเกม ${String(en || "ไม่มีชื่อ")}`;
    }
    return "ไม่มีวัตถุที่อ่านชื่อได้ (อาจเป็นพื้นหรือที่ว่าง)";
  } catch { return "อ่านไม่ได้"; }
}
Events.on("pkfarm:aimReq", () => {   // แอดมินพิมพ์ /pottable: บอกชื่อของที่เล็งอยู่
  const hit = aimHit();
  const key = hit && hit.levelObject ? String(hit.levelObject) : "";
  let name = "";
  if (key) { try { const i = LevelObjects.describe(key); name = i && i.name ? String(i.name) : ""; } catch { name = ""; } }
  const L = hit && hit.location ? { x: Number(hit.location.x), y: Number(hit.location.y), z: Number(hit.location.z) } : null;
  Events.emitServer("pkfarm:aimRes", { key, name, info: hitInfo(hit), loc: L, ent: !!(hit && !hit.levelObject && hit.entity) });
});
try { Key.bind("f", "down", onSeedF); } catch (e) { console.warn(`[${RES}] bind f (แผงเมล็ด) failed`, e); }
try { Key.bind("backspace", "down", spClose); } catch { /* ไม่เป็นไร */ }
try { Key.bind("escape", "down", spClose); } catch { /* ไม่เป็นไร */ }

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  clearInterval(helloTimer); clearTimeout(tapTimer); tapLock(false);   // v3.22.0
  spClose();
  try { Key.unbind("f", "down", onSeedF); Key.unbind("backspace", "down", spClose); Key.unbind("escape", "down", spClose); } catch { /* ไม่เป็นไร */ }
  if (frameTimer !== null) clearInterval(frameTimer);
  if (view !== null) { try { Web.destroyView(view); } catch { /* ไม่เป็นไร */ } view = null; }
  if (markOn) { try { Shapes.destroy(MARK); Shapes.destroy(MARK + ":c"); } catch { /* ไม่เป็นไร */ } }
  closePicker();
  closeGotPos();
  closeHva();
});
