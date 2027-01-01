// =====================================================================
// sixski-hud (ฝั่งผู้เล่น) ป้ายกดปุ่มตัวกลาง  v3.14.0
// - ทุกระบบส่ง portkey:fShow มาทุกรอบที่ยืนในระยะ → ที่นี่วาดป้าย (ui/fprompt.html) และรับปุ่มให้
//   { res, id, x, y, z, d (ซม. จากตัวละคร), name, key, text, zCm }  ·  { res, off: true } = เอาป้ายออกทันที
//   key / text / zCm = ค่าของระบบ ใช้ตอนหน้า "ป้าย F" ยังไม่มีค่าของ id นั้น
// - กดปุ่มแล้วส่ง portkey:fPress (id) กลับไปให้ระบบนั้นทำงานต่อ (ระยะและสิทธิ์ตรวจที่เซิร์ฟของแต่ละระบบ)
// - ปุ่มเดียวกันขึ้นทีละป้าย: อันที่ใกล้ที่สุด · รวมระบบที่วาดป้ายเอง (ฟาร์ม) ผ่าน portkey:fClaim
// =====================================================================
(() => {
const RES = "sixski-hud", URL = `fw://resources/${RES}/ui/fprompt.html`, LIVE_MS = 700, CLAIM_MS = 250;
const parse = (p) => { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } };
const err = (what, e) => console.error(`[${RES}] fprompt ${what}: ${e && e.message ? e.message : e}`);
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : d);

let conf = { look: null, sys: {} }, view = null, ready = false, hid = false, last = "", lookSent = "";
const shows = new Map();    // res -> ป้ายล่าสุดของระบบนั้น
const claims = new Map();   // res -> { d, t } ระบบที่วาดป้ายเอง
const bound = new Map();    // ปุ่ม -> ฟังก์ชันที่ผูกไว้

const sysOf = (id) => conf.sys[id] || {};
const keyOf = (s) => String(sysOf(s.id).key || s.key || "f").toLowerCase();
/** ปุ่มของระบบที่วาดป้ายเอง (ไม่รู้ = F) */
const claimKeys = (res) => { const l = Object.keys(conf.sys).filter((id) => id.startsWith(`${res}.`)).map((id) => conf.sys[id].key); return l.length ? l : ["f"]; };
function textOf(s) {
  const t = String(sysOf(s.id).text || s.text || ""), name = String(s.name || "");
  return t.replace(/\{ชื่อ\}/g, name).replace(/\s{2,}/g, " ").trim() || name || "กด";
}
/** ป้ายที่ขึ้นตอนนี้: ปุ่มละอัน (ใกล้ที่สุด) */
function winners() {
  const now = Date.now(), best = new Map();
  for (const [res, s] of shows) {
    if (now - s.t > LIVE_MS) { shows.delete(res); continue; }
    const k = keyOf(s), b = best.get(k);
    if (!b || s.d < b.d) best.set(k, s);
  }
  for (const [res, c] of claims) {
    if (now - c.t > CLAIM_MS) { claims.delete(res); continue; }
    for (const k of claimKeys(res)) {
      const b = best.get(k); if (!b) continue;
      if (c.d < b.d) best.delete(k);
      else try { Events.emit("portkey:fClaim", JSON.stringify({ res: b.res, d: b.d, hub: true })); } catch { /* ไม่เป็นไร */ }   // บอกระบบนั้นให้หลบ
    }
  }
  return best;
}
function press(key) {
  const s = winners().get(key); if (!s) return;
  try { Events.emit("portkey:fPress", s.id); } catch (e) { err("press", e); }
}
function bindKeys() {
  const want = new Set([...shows.values()].map(keyOf).concat(Object.values(conf.sys).map((c) => String(c.key || "f").toLowerCase())));
  for (const [k, fn] of bound) if (!want.has(k)) { try { Key.unbind(k, "down", fn); } catch { /* ไม่เป็นไร */ } bound.delete(k); }
  for (const k of want) if (!bound.has(k)) { const fn = () => press(k); bound.set(k, fn); try { Key.bind(k, "down", fn); } catch (e) { err(`bind ${k}`, e); } }
}

// ---------------- หน้าจอ ----------------
function open() {
  if (view !== null) return;
  let id = null;
  try { id = Web.createView(URL, { focus: false, zIndex: 8 }); } catch (e) { err("createView", e); }
  if (id === null || id === undefined || (typeof id === "number" && id < 0)) return;
  view = id; ready = false;
  Web.on(id, "fp:ready", () => { if (view !== id) return; ready = true; last = ""; lookSent = ""; if (hid) { try { Web.hideView(id); } catch { /* รุ่นเก่าไม่มี */ } } });
}
function project(p) {
  if (typeof Camera.worldToScreen === "function") {
    let f; try { f = Camera.worldToScreen(p); } catch { f = undefined; }
    if (f === null) return null;
    if (f && Number.isFinite(f.x)) return { x: f.x, y: f.y };
  }
  let cam = null; try { cam = Camera.capture(); } catch { cam = null; }
  if (!cam || !cam.position || !cam.rotation) return null;
  let sz = null; try { sz = Web.getScreenSize(); } catch { sz = null; }
  const W = (sz && sz.width) || 1920, H = (sz && sz.height) || 1080, R = Math.PI / 180;
  const cp = Math.cos(cam.rotation.pitch * R), sp = Math.sin(cam.rotation.pitch * R), cy = Math.cos(cam.rotation.yaw * R), sy = Math.sin(cam.rotation.yaw * R);
  const d = { x: p.x - cam.position.x, y: p.y - cam.position.y, z: p.z - cam.position.z }, depth = d.x * cp * cy + d.y * cp * sy + d.z * sp;
  if (depth < 30) return null;
  const focal = (W / 2) / Math.tan((((cam.lens && cam.lens.fov) || 90) * R) / 2);
  return { x: (W / 2 + ((-d.x * sy + d.y * cy) * focal) / depth) / W, y: (H / 2 - ((-d.x * sp * cy - d.y * sp * sy + d.z * cp) * focal) / depth) / H };
}
const r4 = (v) => Math.round(v * 10000) / 10000;
function frame() {
  if (view === null || !ready) return;
  const out = [];
  if (shows.size && !hid) {
    let n = 0;
    for (const [k, s] of winners()) {
      const at = project({ x: s.x, y: s.y, z: s.z + num(sysOf(s.id).zCm, num(s.zCm, 45)) });
      // จุดอยู่นอกจอ (เช่น หันหลังให้) = ป้ายลงไปกลางล่างจอ ยังกดได้
      const on = at && at.x > 0.02 && at.x < 0.98 && at.y > 0.05 && at.y < 0.98;
      out.push({ key: k, text: textOf(s), x: on ? r4(at.x) : 0.5, y: on ? r4(at.y) : r4(0.82 - 0.08 * n++) });
    }
  }
  const lk = JSON.stringify(conf.look || {});
  if (lk !== lookSent) { lookSent = lk; try { Web.emit(view, "fp:look", conf.look || {}); } catch (e) { err("emit look", e); } }
  const js = JSON.stringify(out);
  if (js === last) return;
  last = js;
  try { Web.emit(view, "fp:list", out); } catch (e) { err("emit", e); }
}

// ---------------- จากระบบอื่นและเซิร์ฟ ----------------
Events.on("portkey:fShow", (raw) => {
  const s = parse(raw); if (!s || !s.res) return;
  if (s.off) { shows.delete(s.res); return; }
  if (!s.id || ![s.x, s.y, s.z, s.d].every((v) => typeof v === "number" && Number.isFinite(v))) return;
  const had = shows.get(s.res);
  shows.set(s.res, { ...s, t: Date.now() }); claims.delete(s.res);
  if (!had || had.id !== s.id) { open(); bindKeys(); }
});
Events.on("portkey:fClaim", (raw) => { const c = parse(raw); if (c && c.res && !c.hub && !shows.has(c.res) && Number.isFinite(Number(c.d))) claims.set(c.res, { d: Number(c.d), t: Date.now() }); });
Events.on("sxhud:fp", (raw) => { const d = parse(raw); if (!d || !d.sys) return; conf = { look: d.look || null, sys: d.sys }; bindKeys(); });
Events.on("portkey:hudHide", (raw) => {
  const h = raw === true || raw === "true"; if (h === hid) return; hid = h;
  if (view !== null && ready) { try { if (h) Web.hideView(view); else Web.showView(view); } catch { /* รุ่นเก่าไม่มี */ } }
});
const timer = setInterval(() => { try { frame(); } catch (e) { err("frame", e); } }, 16);
Events.on("resourceStop", (name) => {
  if (name !== RES) { shows.delete(name); claims.delete(name); return; }
  clearInterval(timer);
  for (const [k, fn] of bound) { try { Key.unbind(k, "down", fn); } catch { /* ไม่เป็นไร */ } }
  if (view !== null) { try { Web.destroyView(view); } catch { /* ปิดไปแล้ว */ } view = null; }
});
open();
try { Events.emitServer("sxhud:fpHello", "{}"); } catch (e) { err("hello", e); }
})();
