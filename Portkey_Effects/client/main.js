// =====================================================================
// Portkey_Effects (ฝั่งผู้เล่น)  v3.0.0
// เล่นชุดท่าทาง (ต่อกันทีละท่า) · เสียง · จอมัว / จอสั่น / ข้อความกลางจอ (ชุดสถานะ)
// เอฟเฟกต์ของเกมและของในมือ ทำที่ฝั่งเซิร์ฟ
// =====================================================================

const RES = "Portkey_Effects";
const UI = `fw://resources/${RES}/ui/overlay.html`;

function parse(p) { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } }

// ---------------- หน้าเว็บใสทั้งจอ (เสียง + ผลบนจอ) ----------------
let view = null, ready = false;
const queue = [];
function ensureView() {
  if (view !== null) return;
  try { view = Web.createView(UI, { focus: false, zIndex: 7 }); } catch (e) { console.warn(`[${RES}] cannot create overlay`, e); view = null; return; }
  Web.on(view, "fx:ready", () => { ready = true; while (queue.length) { const [n, d] = queue.shift(); Web.emit(view, n, d); } });
}
function toView(name, d) { ensureView(); if (view === null) return; if (ready) Web.emit(view, name, d); else if (queue.length < 20) queue.push([name, d]); }
setTimeout(ensureView, 1500);

Events.on("pkfx:snd", (raw) => { const d = parse(raw); if (d) toView("fx:snd", d); });
// v3.7.0 📍 ระบบอื่นเล่นเสียงของเกมที่เลือกไว้ในจุดเล่นเสียง: Events.emit("portkey:gsnd", { ev, sec, k }) · { stop: k } หยุด
const gsndIds = new Map();
Events.on("portkey:gsnd", (raw) => {
  const d = parse(raw); if (!d) return;
  const k = String(d.k || ""), stop = () => { const id = gsndIds.get(k); if (id) { try { Audio.stopSound(id); } catch { /* จบไปแล้ว */ } gsndIds.delete(k); } };
  if (d.stop) { stop(); return; }
  const ev = String(d.ev || "").replace(/^wwise:/, ""); if (!/^[A-Za-z0-9_]{1,120}$/.test(ev)) return;
  if (k) stop();
  try { const id = Audio.playSound(ev, { duration: Math.max(0.2, Math.min(60, Number(d.sec) || 10)) }); if (k && id) gsndIds.set(k, id); } catch { /* ไม่มีระบบเสียง */ }
});
Events.on("pkfx:screen", (raw) => { const d = parse(raw); if (d) toView("fx:screen", d); });

// ---------------- ชุดท่าทาง: เล่นต่อกันทีละท่า ----------------
let timers = [];
function stopAnim() { timers.forEach(clearTimeout); timers = []; }
Events.on("pkfx:anim", (raw) => {
  const d = parse(raw); if (!d || !Array.isArray(d.steps)) return;
  stopAnim();
  let t = 0;
  for (const s of d.steps) {
    t += Math.max(0, Number(s.d) || 0);
    const len = Math.max(0.2, Number(s.sec) || 2) * (s.hold ? 1 : Math.max(1, Number(s.loop) || 1));
    timers.push(setTimeout(() => { try { LocalPlayer.playClip(s.clip, { loop: !!s.hold || (Number(s.loop) || 1) > 1 }); } catch { /* ท่าใช้ไม่ได้ */ } }, t * 1000));
    t += len;
  }
  timers.push(setTimeout(() => { try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } timers = []; }, t * 1000));
});
Events.on("pkfx:stop", () => {
  const had = timers.length > 0;
  stopAnim();
  if (had) { try { LocalPlayer.stopEmote(); } catch { /* ไม่เป็นไร */ } }
  toView("fx:stop", {});
});

// ---------------- v1.2.0 🎛️ ตั้งค่าชุดในเกม (แผงขวา) ----------------
const EDIT_UI = `fw://resources/${RES}/ui/setedit.html`;
let edit = null;   // { id, data }
function closeEditView() { setRing(null); if (!edit) return; try { Web.destroyView(edit.id); } catch { /* ปิดไปแล้ว */ } edit = null; try { Events.emit("portkey:uiOpen", false); } catch { /* ไม่เป็นไร */ } }

// ---------------- v1.3.0 วงแหวนหมุน 2 แกน (หมุนซ้าย-ขวา · ก้ม-เงย) ----------------
// เซิร์ฟบอกจุดกลาง + องศา · ตรงนี้แปลงวงแหวนเป็นตำแหน่งบนจอ (0-1) ส่งให้หน้าแผงวาดและลากเอง
let ring = null, ringTimer = null;
const RSEG = 40;
function w2s(p) {
  try { if (typeof Camera.worldToScreen === "function") { const f = Camera.worldToScreen(p); if (f && Number.isFinite(f.x)) return [Math.round(f.x * 10000) / 10000, Math.round(f.y * 10000) / 10000]; } } catch { /* ไม่รองรับ */ }
  return null;
}
function ringPts(axis) {
  const R = ring.R, y = (ring.yaw * Math.PI) / 180, fx = Math.cos(y), fy = Math.sin(y), out = [];
  for (let i = 0; i <= RSEG; i++) {
    const t = (i / RSEG) * Math.PI * 2, c = Math.cos(t) * R, s = Math.sin(t) * R;
    // yaw = วงนอน (รอบแกนตั้ง) · pitch = วงตั้งตามทิศที่ของหันอยู่ (หน้า → บน = เงยขึ้น)
    const p = axis === "yaw" ? { x: ring.x + c, y: ring.y + s, z: ring.z } : { x: ring.x + fx * c, y: ring.y + fy * c, z: ring.z + s };
    out.push(w2s(p));
  }
  return out;
}
function sendRing() {
  if (!edit) return;
  if (!ring) { Web.emit(edit.id, "se:ring", JSON.stringify({ off: true })); return; }
  Web.emit(edit.id, "se:ring", JSON.stringify({ c: w2s(ring), yaw: ringPts("yaw"), pitch: ringPts("pitch"), part: ring.part }));
}
function setRing(r) {
  ring = r && Number.isFinite(r.x) ? r : null;
  if (ring && !ringTimer) ringTimer = setInterval(sendRing, 60);   // กล้องขยับ = วงแหวนขยับตาม
  if (!ring && ringTimer) { clearInterval(ringTimer); ringTimer = null; }
  sendRing();
}

Events.on("pkfx:edit", (raw) => {
  const d = parse(raw); if (!d) return;
  if (d.close) { closeEditView(); return; }
  if (d.ring !== undefined) { setRing(d.ring); return; }
  if (d.toast) { if (edit) Web.emit(edit.id, "se:state", JSON.stringify({ toast: d.toast })); return; }
  if (edit) { edit.data = d; Web.emit(edit.id, "se:state", JSON.stringify(d)); return; }
  let id;
  try { id = Web.createView(EDIT_UI, { focus: true, zIndex: 170 }); } catch (e) { console.warn(`[${RES}] cannot open set editor`, e); Events.emitServer("pkfx:editOp", JSON.stringify({ op: "cancel" })); return; }
  edit = { id, data: d };
  try { Events.emit("portkey:uiOpen", true); } catch { /* ไม่เป็นไร */ }
  Web.on(id, "se:ready", () => { if (edit && edit.id === id) Web.emit(id, "se:state", JSON.stringify(edit.data)); });
  Web.on(id, "se:op", (payload) => Events.emitServer("pkfx:editOp", typeof payload === "string" ? payload : JSON.stringify(payload || {})));
});
Events.on("resourceStop", (name) => { if (name === RES) closeEditView(); });
