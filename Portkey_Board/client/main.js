// =====================================================================
// Portkey_Board (ฝั่งผู้เล่น)  v1.0.0
// - ? สีแดงลอยหน้าบอร์ด เมื่อมีประกาศที่ยังไม่ได้อ่าน และอยู่ในระยะที่ตั้งไว้ (ui/overlay.html ไม่รับเมาส์)
// - ป้าย "กด F" เมื่อเดินเข้าใกล้บอร์ด · กด F = เปิดหน้าบอร์ด (ui/board.html)
// แสดงผลและส่งปุ่มอย่างเดียว ระยะ สิทธิ์ และข้อมูลตรวจที่เซิร์ฟ
// =====================================================================
const RES = "Portkey_Board";
const UI = (p) => `fw://resources/${RES}/ui/${p}.html`;
const MARK_CM = 60;                    // ความสูงของ ? ในโลก
const MARK_MIN = 7, MARK_MAX = 34;     // เล็กสุด/ใหญ่สุดบนจอ (% ของความสูงจอ)
const FLOOR_CM = 250;                  // คนละชั้น = ไม่เห็น
const BEHIND_CM = 60;                  // ยืนหลังบอร์ด (อีกฝั่งกำแพง) = ไม่เห็น

const parse = (p) => { if (typeof p !== "string") return p || {}; try { return JSON.parse(p) || {}; } catch { return {}; } };
const quiet = (fn) => { try { return fn(); } catch { return undefined; } };

let boards = [], unread = {}, edit = "";   // edit = บอร์ดที่แอดมินกำลังเลื่อน ? (เห็นตลอด)
let panel = null;                          // { id, ready, queue }
let otherUi = false, hudHid = false, near = null;

const noteOn = () => quiet(() => Events.listenerCount("portkey:note") > 0) || false;
function notify(text, ok) {
  if (noteOn() && quiet(() => { Events.emit("portkey:note", JSON.stringify({ res: RES, text: String(text), ok })); return true; })) return;
  quiet(() => Game.notify(String(text)));
}
Events.on("portkey:hudHide", (raw) => { hudHid = raw === true || raw === "true"; });
Events.on("portkey:uiOpen", (open) => { if (!panel) otherUi = !!open && open !== "false"; });
Events.on("portkey:adminOpen", (open) => { otherUi = !!open && open !== "false"; });

// ---------------- แบ่งปุ่ม F กับระบบอื่น (ใกล้สุดได้ก่อน) ----------------
const claims = {};
Events.on("portkey:fClaim", (raw) => { const c = parse(raw); if (c.res && c.res !== RES) claims[c.res] = { d: Number(c.d), t: Date.now() }; });
const nearest = (d) => { const t = Date.now(); return !Object.values(claims).some((c) => t - c.t < 250 && c.d < d); };

// ---------------- ฉายตำแหน่งโลกลงจอ (วิธีเดียวกับ Portkey_Dormitory) ----------------
function project(p) {
  if (typeof Camera.worldToScreen === "function") {
    const f = quiet(() => Camera.worldToScreen(p));
    if (f === null) return null;
    if (f && Number.isFinite(f.x)) return { x: f.x, y: f.y };
  }
  const cam = quiet(() => Camera.capture());
  if (!cam || !cam.position || !cam.rotation) return null;
  const sz = quiet(() => Web.getScreenSize()) || {}, W = sz.width || 1920, H = sz.height || 1080;
  const R = Math.PI / 180, yaw = cam.rotation.yaw * R, pitch = cam.rotation.pitch * R;
  const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
  const d = { x: p.x - cam.position.x, y: p.y - cam.position.y, z: p.z - cam.position.z };
  const depth = d.x * cp * cy + d.y * cp * sy + d.z * sp;
  if (depth < 30) return null;
  const focal = (W / 2) / Math.tan((((cam.lens && cam.lens.fov) || 90) * R) / 2);
  return { x: (W / 2 + ((-d.x * sy + d.y * cy) * focal) / depth) / W, y: (H / 2 - ((-d.x * sp * cy - d.y * sp * sy + d.z * cp) * focal) / depth) / H };
}

// ---------------- ? และป้าย F ----------------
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
let ovId = null, ovReady = false, ovLast = "";
function ensureOverlay() {
  if (ovId !== null) return;
  try { ovId = Web.createView(UI("overlay"), { focus: false, zIndex: 7 }); } catch (e) { console.warn(`[${RES}] overlay failed`, e); ovId = null; return; }
  const id = ovId;
  Web.on(id, "ov:ready", () => { if (ovId === id) { ovReady = true; ovLast = ""; } });
}
ensureOverlay();
const r4 = (v) => Math.round(v * 10000) / 10000;
setInterval(() => {
  const st = { marks: [], prompt: false };
  const pos = quiet(() => LocalPlayer.getPosition());
  near = null;
  let hubAt = null;
  if (pos && !panel && !hudHid) {
    let best = Infinity;
    for (const b of boards) {
      const dx = pos.x - b.x, dy = pos.y - b.y, d = Math.hypot(dx, dy), a = (b.yaw * Math.PI) / 180, editing = edit === b.id;
      const reach = Math.abs(pos.z - b.z) <= FLOOR_CM && dx * Math.cos(a) + dy * Math.sin(a) <= BEHIND_CM;
      if (!editing && !reach) continue;
      if (editing || (unread[b.scope] && d <= b.see)) {
        const at = project(b), up = at && project({ x: b.x, y: b.y, z: b.z + MARK_CM });
        if (at && at.x > -0.1 && at.x < 1.1 && at.y > -0.2 && at.y < 1.2) {
          const h = up ? Math.abs(at.y - up.y) * 100 : 15;
          st.marks.push({ k: b.id, x: r4(at.x), y: r4(at.y), h: Math.round(Math.max(MARK_MIN, Math.min(MARK_MAX, h)) * 10) / 10 });
        }
      }
      if (reach && d <= b.use && d < best) { best = d; near = b; }
    }
    if (near) { quiet(() => Events.emit("portkey:fClaim", { res: RES, d: best })); if (!fpHub() && !nearest(best)) near = null; }
    hubAt = near && !otherUi ? { id: "Portkey_Board.read", x: near.x, y: near.y, z: near.z, d: best, text: "อ่านบอร์ดประกาศ", zCm: -60 } : null;
    st.prompt = !!near && !otherUi && !fpHub();
  }
  fpShow(hubAt);
  if (!ovReady) return;
  const js = JSON.stringify(st);
  if (js !== ovLast) { ovLast = js; quiet(() => Web.emit(ovId, "ov:state", st)); }
}, 16);

let lastF = 0;
function onF() {
  if (!near || panel || otherUi || hudHid || Date.now() - lastF < 400) return;
  lastF = Date.now();
  quiet(() => Events.emitServer("pkboard:use", { id: near.id }));
}
Events.on("portkey:fPress", (id) => { if (id === "Portkey_Board.read") onF(); });
try { Key.bind("f", "down", () => { if (!fpHub()) onF(); }); } catch (e) { console.warn(`[${RES}] bind f failed`, e); }

// ---------------- หน้าบอร์ด ----------------
function toPage(event, data) {
  if (!panel) return;
  if (panel.ready) quiet(() => Web.emit(panel.id, event, data)); else panel.queue.push([event, data]);
}
function openPanel(data) {
  if (panel) return toPage("b:data", data);
  let id = null;
  try { id = Web.createView(UI("board"), { focus: true, zIndex: 118 }); } catch (e) { console.warn(`[${RES}] board view failed`, e); }
  if (id === null || id === undefined) { notify("เปิดหน้าบอร์ดไม่ได้ ลองใหม่อีกครั้ง", false); quiet(() => Events.emitServer("pkboard:close", {})); return; }
  panel = { id, ready: false, queue: [...(Object.keys(snds).length ? [["b:snds", snds]] : []), ["b:data", data]] };
  Web.on(id, "b:gsnd", (raw) => quiet(() => Events.emit("portkey:gsnd", typeof raw === "string" ? raw : JSON.stringify(raw || {}))));
  quiet(() => Web.focusView(id, true));
  quiet(() => Events.emit("portkey:uiOpen", true));
  Web.on(id, "b:ready", () => {
    if (!panel || panel.id !== id) return;
    panel.ready = true;
    for (const [ev, d] of panel.queue.splice(0)) quiet(() => Web.emit(id, ev, d));
  });
  Web.on(id, "b:close", () => { if (panel && panel.id === id) closePanel(true); });
  for (const op of ["post", "edit", "del", "pin", "img"]) Web.on(id, `b:${op}`, (raw) => {
    if (!panel || panel.id !== id) return;
    try { Events.emitServer(`pkboard:${op}`, parse(raw)); }
    catch (e) { console.warn(`[${RES}] ${op} failed`, e); if (op === "post" || op === "edit") toPage("b:result", { ok: false, msg: "ส่งไม่สำเร็จ ลองใช้รูปที่เล็กลง" }); }
  });
}
function closePanel(tell) {
  if (!panel) return;
  const p = panel; panel = null;
  quiet(() => Web.focusView(p.id, false));
  quiet(() => Web.destroyView(p.id));
  quiet(() => Events.emit("portkey:uiOpen", false));
  if (tell) quiet(() => Events.emitServer("pkboard:close", {}));
}

// ---------------- จากเซิร์ฟ ----------------
Events.on("pkboard:spots", (raw) => {
  const d = parse(raw);
  boards = (Array.isArray(d.boards) ? d.boards : []).filter((b) => b && [b.x, b.y, b.z].every(Number.isFinite)).map((b) => ({ ...b, yaw: Number(b.yaw) || 0, see: Number(b.see) || 400, use: Number(b.use) || 200 }));
  unread = d.unread || {}; edit = String(d.edit || "");
});
Events.on("pkboard:unread", (raw) => { unread = parse(raw); });
let snds = {};   // v1.5.0 📍 เสียงที่แอดมินเลือก
Events.on("pkboard:snds", (raw) => { snds = parse(raw) || {}; toPage("b:snds", snds); });
Events.on("pkboard:open", (raw) => openPanel(parse(raw)));
Events.on("pkboard:data", (raw) => toPage("b:data", parse(raw)));
Events.on("pkboard:img", (raw) => toPage("b:img", parse(raw)));
Events.on("pkboard:result", (raw) => toPage("b:result", parse(raw)));
Events.on("pkboard:msg", (raw) => { const d = parse(raw); if (!d.msg) return; if (panel) toPage("b:msg", d); else notify(d.msg, d.ok); });
Events.on("pkboard:shut", () => closePanel(false));
Events.on("resourceStop", (name) => { if (name === RES) closePanel(false); });
quiet(() => Events.emitServer("pkboard:hello", {}));
