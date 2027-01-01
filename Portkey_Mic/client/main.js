// =====================================================================
// Portkey_Mic (ฝั่งผู้เล่น)  v1.13.0
// v1.11.0 ตั้งความดังเสียงคนอื่นตามที่เซิร์ฟส่งมา (Voice.setVolume 1–4)
// v1.13.1 ความดังโดนทับ (เช่น Settings ของเกมโหลดทีหลัง): เช็กทุก 5 วิ ไม่ตรงที่เซิร์ฟตั้ง = ตั้งกลับให้
// v1.10.0 ขอบวงชัด: ฐานควันลงพื้นจริง (ยิงเส้นหาพื้น) ตรงเส้นวง + แถบเรืองแสงตามขอบ
// v1.9.0 ม่านควันนุ่ม หนาขึ้น ชิดขึ้น: จุดทุก 0.5 ม. สูงสุด 96 จุด
// v1.8.0 ม่านควันนุ่ม: แปลงขอบวงเป็นตำแหน่งบนจอ (Camera.worldToScreen) ให้หน้าเว็บวาดควันเบลอแบบตัวอย่าง
// v1.7.0 ควันอัตโนมัติลอง Steam Puff / Steam (ควันขาวที่ resource อื่นใช้แล้วขึ้นจริง) ก่อน · ความสูง 0 ไม่จมพื้น · ส่งคลังเอฟเฟกต์ให้เซิร์ฟเมื่อขอ
// v1.6.0 "ม่านควันสีตามวง" (ค่าเริ่มต้น): ริ้วควันตั้งโปร่งแสงรอบขอบวง ค่อยๆ ลอยขึ้นแล้วจาง สีตรงกับเส้นวง
//        วาดด้วย Shapes (เส้นโปร่งแสง ระบายสีได้ เห็นเครื่องเดียว เดินตามตัว) แทนควันของเกม
// v1.5.0 ควันแยกตามระยะ: กระซิบหาโทนฟ้า · ปกติหาโทนขาว · ตะโกนหาโทนแดงส้ม (เกมเปลี่ยนสีควันไม่ได้ เลยเลือกเอฟเฟกต์ที่สีใกล้)
//        แบบอัตโนมัติเลี่ยงควันดำ/ไฟจริง ยกเว้นแบบ "ควันดำ" · แอดมินเลือกเองได้ทีละระยะ
// v1.4.0 ปุ่มเปลี่ยนระยะเป็น [ (ไทย = บ) · ควันรอบขอบวง ใช้เอฟเฟกต์ของเกมแบบเห็นคนเดียว (Fx.spawn)
//        หน้าตาวง (เส้น / ความจาง / กี่วินาที / สี) + แบบควัน มาจากเซิร์ฟ (แอดมินตั้งใน Home › ไมค์)
// v1.3.0 /micedit: หน้าไมค์รับเมาส์ ลากไอคอน + แถบย่อขยาย · กดเสร็จ = ส่งตำแหน่งให้เซิร์ฟจำกับตัวละคร
// v1.1.0 เส้นวงระยะบางลงและจางลง (หนา 1 สีหม่น ทึบ 25%)
// - ไอคอนไมค์มุมขวาล่าง (ui/mic.html) : จางตอนเงียบ · สว่างมีคลื่นตอนพูด · สีตามระยะ (กระซิบฟ้า ปกติขาว ตะโกนแดง)
//   ใต้ไอคอน "ปกติ · 10 ม." และป้ายปุ่ม [ เปลี่ยนระยะ · ถูกใบ้ / ไม่มีไมค์ = ไอคอนเทามีขีดแดง
// - กด [ (ไทย = บ) เปลี่ยนระยะ กระซิบ → ปกติ → ตะโกน · เส้นวงบางๆ บนพื้นรอบตัว ขนาดเท่าระยะจริง + ควันรอบขอบ (เห็นคนเดียว)
// - ป้าย "(speaking)" เหนือหัวคนอื่นที่กำลังพูด (เซิร์ฟบอกว่าใครพูด)
// - กด H ซ่อน/แสดงไอคอนไมค์ พร้อม HUD ของ sixski-hud
// - เข้าเกมแล้วไม่มีไมค์ / ปิดแชทเสียงไว้ = มีข้อความเตือนครั้งเดียว
// =====================================================================
(() => {
const RES = "Portkey_Mic";
const VERSION = "1.13.1";
const UI_URL = `fw://resources/${RES}/ui/mic.html`;
const Z = 31;
const RING_KEY = "pkmic:ring";
const RING_FADE_MS = 600;
const RING_COLORS = [{ r: 0.25, g: 0.4, b: 0.6 }, { r: 0.55, g: 0.55, b: 0.55 }, { r: 0.6, g: 0.2, b: 0.12 }];   // สีหม่น (ค่าสูง = เรืองแสง)
const RING_GREY = { r: 0.5, g: 0.5, b: 0.5 };
const RING_THICK = 1;
// ชื่อปุ่ม [ ที่เกมอาจใช้ (ลองทีละชื่อ) · ผูกไม่ได้เลย = ใช้ PgUp แบบเดิม
const KEY_NAMES = ["leftbracket", "[", "lbracket", "bracketleft", "openbracket", "left_bracket"];
const KEY_FALLBACK = ["pageup", "pgup", "prior", "page_up"];
const LOOK_DEFAULTS = { line: true, alpha: 0.25, seconds: 3, color: "tier", smoke: "soft", fxs: ["", "", ""], size: 1.5, lift: 0, height: 1.8, strength: 1.5 };
// v1.6.0 สีริ้วควัน (สว่างกว่าเส้นวงนิดหน่อย ให้เห็นชัด) กระซิบฟ้า · ปกติขาว · ตะโกนแดง
const VEIL_COLORS = [{ r: 0.45, g: 0.68, b: 1 }, { r: 0.9, g: 0.9, b: 0.9 }, { r: 1, g: 0.38, b: 0.28 }];
const VEIL_GREY = { r: 0.75, g: 0.75, b: 0.75 };
// ม่านควันนุ่ม: จุดบนขอบวง ≤96 · ส่งตำแหน่งบนจอให้หน้าเว็บทุก 33 มิลลิวินาที (~30 ครั้ง/วิ) · v1.9.0 ห่างกัน 0.5 ม. (เดิม 1.2 ม. ≤48 = ห่างเกินไป)
const SOFT_MAX = 96, SOFT_STEP_MS = 33, SOFT_SPACING = 0.5;
// v1.10.0 ตำแหน่งตัวละครที่เกมให้อยู่กลางตัว (ไม่ใช่เท้า) · หาพื้นไม่เจอ = ลดลงเท่านี้แทน (ซม.)
const HALF_HEIGHT = 90;
const VEIL_MAX = 48, VEIL_STEP_MS = 80, VEIL_LIFE_MS = 1600, VEIL_SPACING = 0.8;   // ริ้วสูงสุด · ขยับทุก 80 มิลลิวินาที · ริ้วหนึ่งอยู่ 1.6 วิ · ห่างกัน 0.8 ม.
// คำบอกสีในชื่อเอฟเฟกต์ของแต่ละระยะ (กระซิบ ฟ้า · ปกติ ขาว · ตะโกน แดงส้ม)
const TIER_WORDS = [["blue", "ice", "frost", "frozen", "cold", "glacius", "aqua", "cyan"], ["white", "steam", "mist", "fog", "vapor", "vapour", "cloud"], ["red", "ember", "embers", "orange", "fire", "flame", "incendio", "lava", "heat"]];
const SMOKY = ["smoke", "smokey", "smoky", "steam", "mist", "fog", "vapor", "vapour", "cloud", "puff", "dust", "haze"];
const DARK = ["dark", "black", "shadow", "soot", "dementor", "inferi"];
// แบบควัน: rows = ความสูงแต่ละชั้น (ซม. จากพื้น) · step = ห่างกันกี่เมตรตามขอบวง · scale = ขนาดเอฟเฟกต์
//          seq = ทยอยขึ้นวนรอบวง (มิลลิวินาที) · wave = ขยายจากตัวออกไปถึงขอบ (มิลลิวินาที) · kw = คำที่ใช้หาเอฟเฟกต์ในคลังของเกม
const SMOKE = {
  curtain: { rows: [0, 90, 180], step: 2.5, scale: 0.7, kw: ["smoke", "mist", "fog", "steam"] },
  mist: { rows: [0], step: 1.5, scale: 0.5, kw: ["mist", "fog", "smoke", "steam"] },
  puff: { rows: [0], step: 1.8, scale: 1, kw: ["puff", "smoke", "steam"] },
  wisp: { rows: [0], step: 2.5, scale: 0.4, kw: ["wisp", "steam", "smoke"] },
  swirl: { rows: [0], step: 1.5, scale: 0.6, seq: 900, kw: ["smoke", "mist", "steam"] },
  dark: { rows: [0], step: 1.8, scale: 0.9, kw: ["dark", "black", "shadow", "smoke"] },
  spark: { rows: [0], step: 1.5, scale: 0.6, kw: ["spark", "sparkle", "glitter", "magic", "dust"] },
  wave: { rows: [0], step: 1.8, scale: 0.6, wave: 700, kw: ["smoke", "mist", "steam"] },
};
const FX_MAX = 48;   // ควันต่อครั้งไม่เกินนี้ (กันเครื่องหน่วง)
const LABEL = "(speaking)";
const LABEL_COLOR = 0xff9be37a;
const LABEL_MS = 1500;

let view = null, ready = false, retry = null, hidden = false, editing = false;
let state = { tier: 1, ranges: { whisper: 1.5, normal: 10, shout: 20 }, muted: false, layout: null, look: { ...LOOK_DEFAULTS } };
let talkingSelf = false, ringKey = "", warned = false;
let ringTimer = null, fadeTimer = null;
const sent = {};

function parse(p) { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } }
function err(what, e) { console.error(`[${RES}] ${what}: ${e && e.message ? e.message : e}`); }
function toServer(ev, d) { try { Events.emitServer(ev, JSON.stringify(d || {})); } catch (e) { err(`emitServer ${ev}`, e); } }
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
function v(fn, ...args) { try { if (typeof Voice === "object" && Voice && typeof Voice[fn] === "function") return Voice[fn](...args); } catch (e) { err(`Voice.${fn}`, e); } return undefined; }

const TIER_KEYS = ["whisper", "normal", "shout"];
const meters = (t) => Number(state.ranges && state.ranges[TIER_KEYS[t]]) || 0;
function localTier() { const t = Number(v("getTier")); return t === 0 || t === 1 || t === 2 ? t : state.tier; }
function hasMic() { const m = v("hasMicrophone"); return m === undefined ? true : !!m; }
function voiceOn() { const e = v("isEnabled"); return e === undefined ? true : !!e; }

// ---------------------------------------------------------------------
// หน้าไอคอนไมค์
// ---------------------------------------------------------------------
function ui(name, data, force) {
  if (view === null || !ready) return;
  const js = JSON.stringify(data);
  if (!force && sent[name] === js) return;
  sent[name] = js;
  try { Web.emit(view, name, data); } catch (e) { err(`Web.emit ${name}`, e); }
}
function viewState() {
  const t = localTier();
  return { tier: t, meters: meters(t), talking: talkingSelf && !state.muted && hasMic() && voiceOn(), muted: !!state.muted, noMic: !hasMic() || !voiceOn(),
    key: ringKey ? keyLabel() : "", hidden, layout: state.layout || null };
}
function keyLabel() { const def = KEY_NAMES.includes(ringKey) ? "[" : "PgUp"; try { return String(Key.getLabel(ringKey) || def); } catch { return def; } }
function pushView(force) { ui("m:state", viewState(), force); }
function setEdit(on, layout) {
  editing = !!on;
  if (view === null) openView();
  if (view !== null) { try { Web.focusView(view, editing); } catch (e) { err("focusView", e); } }
  ui("m:edit", { on: editing, layout: layout === undefined ? state.layout || null : layout }, true);
}
// กด H หรือหมดสติ (sixski-hud) = ซ่อนของบนจอของระบบนี้ด้วย
let hudHid = false;
Events.on("portkey:hudHide", (raw) => {
  const h = raw === true || raw === "true"; if (!h && !hudHid) return; hudHid = h;
  for (const v of [editing ? null : view]) if (v !== null && v !== undefined) { try { if (h) Web.hideView(v); else Web.showView(v); } catch { /* เกมรุ่นเก่า */ } }
});
function openView() {
  if (view !== null) return;
  let id = null;
  const size = (() => { try { return Web.getScreenSize(); } catch { return null; } })() || { width: 1920, height: 1080 };
  try { id = Web.createView(UI_URL, { x: 0, y: 0, width: size.width, height: size.height, zIndex: Z, visible: true, focus: false }); }
  catch (e) { err("createView", e); id = null; }
  if (id === null || id === undefined || (typeof id === "number" && id < 0)) {
    if (!retry) retry = setTimeout(() => { retry = null; openView(); }, 2000);
    return;
  }
  view = id; ready = false;
  for (const k of Object.keys(sent)) delete sent[k];
  try { Web.focusView(id, false); } catch { /* ไม่เป็นไร */ }
  try {
    Web.on(id, "m:ready", () => { if (view !== id) return; ready = true; pushView(true); if (editing) ui("m:edit", { on: true, layout: state.layout || null }, true); });
    Web.on(id, "m:error", (raw) => err("mic page", raw));
    Web.on(id, "m:layout", (raw) => { const d = parse(raw); if (d) toServer("pkmic:layout", d); });
    Web.on(id, "m:editDone", () => setEdit(false));
  } catch (e) { err("Web.on", e); }
  setTimeout(() => { if (view === id && !ready) { ready = true; pushView(true); } }, 2000);
}

// ---------------------------------------------------------------------
// วงกลมบอกระยะบนพื้น (เห็นคนเดียว)
// ---------------------------------------------------------------------
function ringColor(t, a, L) { const c = (L || state.look).color === "grey" ? RING_GREY : RING_COLORS[t] || RING_COLORS[1]; return { r: c.r, g: c.g, b: c.b, a }; }
function clearRing() {
  clearTimeout(ringTimer); clearTimeout(fadeTimer); ringTimer = fadeTimer = null;
  try { Shapes.destroy(RING_KEY); } catch { /* ไม่มี */ }
  clearSmoke();
  clearVeil();
  clearSoft();
}
/** วาดวง (+ ควัน) · L = หน้าตาที่ใช้ (ไม่ส่ง = ของเซิร์ฟ · ปุ่มลองดูของแอดมินส่งค่าที่ยังไม่บันทึกมา) */
function showRing(t, L) {
  L = L || state.look || LOOK_DEFAULTS;
  const m = meters(t);
  if (!(m > 0)) return false;
  clearRing();
  const alpha = Number(L.alpha) || LOOK_DEFAULTS.alpha;
  const ms = Math.max(1000, (Number(L.seconds) || LOOK_DEFAULTS.seconds) * 1000);
  let line = false;
  if (L.line !== false) {
    try {
      Shapes.create(RING_KEY, { type: "ring", attachTo: "localPlayer", ground: true, center: { x: 0, y: 0, z: 0 },
        radius: Math.round(m * 100), thickness: RING_THICK, color: ringColor(t, alpha, L), fill: null });
      line = true;
    } catch (e) { err("Shapes.create", e); }
  }
  const smoke = L.smoke === "soft" ? startSoft(m, L, t, ms) : L.smoke === "veil" ? startVeil(m, L, t, ms) : spawnSmoke(m, L, t);
  if (!line && !smoke) return false;
  ringTimer = setTimeout(() => {
    clearSmoke();
    if (!line) { clearRing(); return; }
    // จางหาย: ลดความทึบ 3 ขั้นแล้วลบ
    let step = 0;
    const fade = () => {
      step++;
      if (step >= 4) { clearRing(); return; }
      try { Shapes.update(RING_KEY, { color: ringColor(t, alpha * (1 - step / 4), L) }); } catch { clearRing(); return; }
      fadeTimer = setTimeout(fade, RING_FADE_MS / 4);
    };
    fade();
  }, ms);
  return true;
}

// ---------------------------------------------------------------------
// v1.8.0 ม่านควันนุ่ม (แบบตัวอย่าง): เกมวาดควันฟุ้งไม่ได้ → แปลงจุดขอบวงในโลกเป็นตำแหน่งบนจอ (Camera.worldToScreen)
//   แล้วให้หน้าเว็บของไอคอนไมค์วาดริ้วควันเบลอตรงนั้น · ติดตัวผู้เล่น ตามกล้อง · วาดบนจอ = ลอยทับกำแพงได้
// ---------------------------------------------------------------------
let soft = null;   // { timer, born }
let lastGround = null;   // v1.10.0 /miccheck: "trace" = หาพื้นเจอ · "guess" = หาไม่เจอ ใช้ค่าประมาณ
/** ระดับพื้นใต้จุดนี้ (แบบเดียวกับเส้นวง ground: true: หาจาก 50 ซม. เหนือ ถึง 10 ม. ล่าง ไม่นับตัวคน) · ไม่เจอ = null */
function groundZ(x, y, z) {
  try {
    if (typeof World !== "object" || !World || typeof World.lineTrace !== "function") return null;
    const hit = World.lineTrace({ x, y, z: z + 50 }, { x, y, z: z - 1000 }, { objectTypes: ["worldStatic", "shallowWater", "deepWater"] });
    return hit && !hit.startPenetrating && hit.location && Number.isFinite(hit.location.z) ? hit.location.z : null;
  } catch { return null; }
}
function clearSoft() {
  if (!soft) return;
  clearTimeout(soft.timer);
  soft = null;
  ui("m:smoke", { on: false }, true);
}
function toScreen(x, y, z) {
  let p = null;
  try { p = Camera.worldToScreen(typeof Vector3 === "function" ? new Vector3(x, y, z) : { x, y, z }); } catch { p = null; }
  return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null;
}
const r4 = (n) => Math.round(n * 10000) / 10000;
function startSoft(m, L, t, ms) {
  if (typeof Camera !== "object" || !Camera || typeof Camera.worldToScreen !== "function") { err("soft smoke", "Camera.worldToScreen not found"); return false; }
  if (view === null || !ready) return false;
  const r = m * 100;
  const n = Math.min(SOFT_MAX, Math.max(8, Math.round((2 * Math.PI * m) / SOFT_SPACING)));
  const H = Math.max(30, (Number(L.height) || LOOK_DEFAULTS.height) * 100 * (m < 3 ? 0.6 : 1));   // กระซิบวงเล็ก ม่านเตี้ยลง
  const lift = Number.isFinite(Number(L.lift)) ? Number(L.lift) : LOOK_DEFAULTS.lift;
  const strength = Math.min(1.5, Math.max(0.1, Number(L.strength) || LOOK_DEFAULTS.strength));
  const size = Math.min(2.5, Math.max(0.3, Number(L.size) || 1));
  const c = veilColor(t, L);
  const rgb = [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
  const s = { timer: null, born: Date.now(), shown: 0 };
  soft = s;
  const step = () => {
    if (soft !== s) return;
    const el = Date.now() - s.born;
    if (el >= ms) { clearSoft(); return; }
    let pos = null;
    try { pos = LocalPlayer.getPosition(); } catch { pos = null; }
    if (pos && Number.isFinite(pos.x)) {
      // v1.10.0 ฐานควัน = พื้นใต้ตัว (ระดับเดียวกับเส้นวง) ไม่ใช่กลางตัว
      const g = groundZ(pos.x, pos.y, pos.z);
      lastGround = g === null ? "guess" : "trace";
      const floor = (g === null ? pos.z - HALF_HEIGHT : g) + 2 + lift;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, x = pos.x + Math.cos(a) * r, y = pos.y + Math.sin(a) * r, z = floor;
        const b = toScreen(x, y, z), top = b ? toScreen(x, y, z + H) : null;
        pts.push(b && top ? [r4(b.x), r4(b.y), r4(top.x), r4(top.y)] : null);
      }
      s.shown = pts.filter(Boolean).length;
      const fade = el > ms - RING_FADE_MS ? Math.max(0, (ms - el) / RING_FADE_MS) : 1;
      ui("m:smoke", { on: true, pts, rgb, a: strength, size, fade: r4(fade) }, true);
    }
    s.timer = setTimeout(step, SOFT_STEP_MS);
  };
  step();
  return true;
}

// ---------------------------------------------------------------------
// v1.6.0 ม่านควันสีตามวง: ริ้วตั้งโปร่งแสง (Shapes line) ติดตัวผู้เล่น ค่อยๆ ลอยขึ้น + ฟุ้งออก แล้วจาง
//   ริ้วหนึ่งเกิดที่ขอบวง (มุมสุ่มนิดๆ) ยาวขึ้นและลอยขึ้นตลอด 1.6 วิ ทึบสุดตอนกลางอายุ แล้วเกิดใหม่
//   ช่วง 0.6 วิสุดท้ายของเวลาโชว์ ทุกริ้วจางลงพร้อมกัน
// ---------------------------------------------------------------------
let veil = null;   // { keys, streaks, timer }
function veilColor(t, L) { return L.color === "grey" ? VEIL_GREY : VEIL_COLORS[t] || VEIL_COLORS[1]; }
function clearVeil() {
  if (!veil) return;
  clearTimeout(veil.timer);
  for (const k of veil.keys) { try { Shapes.destroy(k); } catch { /* หายไปแล้ว */ } }
  veil = null;
}
function startVeil(m, L, t, ms) {
  if (typeof Shapes !== "object" || !Shapes || typeof Shapes.create !== "function") return false;
  const r = m * 100;
  const n = Math.min(VEIL_MAX, Math.max(8, Math.round((2 * Math.PI * m) / VEIL_SPACING)));
  const H = Math.max(30, (Number(L.height) || LOOK_DEFAULTS.height) * 100 * (m < 3 ? 0.6 : 1));   // กระซิบวงเล็ก ม่านเตี้ยลง
  const base = Number.isFinite(Number(L.lift)) ? Number(L.lift) : LOOK_DEFAULTS.lift;
  const strength = Math.min(1, Math.max(0.1, Number(L.strength) || 0.8));   // v1.10.0 แบบเส้น (เก่า) เข้มสุด 100% เหมือนเดิม แม้ค่าเริ่มต้นใหม่เป็น 150%
  const thick = Math.max(2, Math.round(10 * (Number(L.size) || 1)));
  const col = veilColor(t, L);
  const v = { keys: [], streaks: [], timer: null, born: Date.now() };
  for (let i = 0; i < n; i++) {
    v.streaks.push({ key: `pkmic:veil:${i}`, slot: (i / n) * Math.PI * 2, a: 0, age: Math.random(), len: 0.35 + Math.random() * 0.45, w: thick * (0.6 + Math.random() * 0.9) });
    v.keys.push(`pkmic:veil:${i}`);
  }
  const place = (s, fade, create) => {
    const k = s.age;                                        // 0 → 1 ตลอดอายุริ้ว
    const bottom = base + H * 0.45 * k;                     // ลอยขึ้น
    const top = bottom + H * s.len * (0.55 + 0.45 * k);     // ยืดยาวขึ้น
    const rr = r * (1 + 0.02 * k);                          // ฟุ้งออกนิดๆ
    const x = Math.cos(s.a) * rr, y = Math.sin(s.a) * rr;
    const alpha = Math.max(0, 0.3 * strength * Math.sin(Math.PI * k) * fade);
    const shape = { from: { x, y, z: bottom }, to: { x, y, z: top }, color: { r: col.r, g: col.g, b: col.b, a: alpha } };
    if (create) Shapes.create(s.key, { type: "line", attachTo: "localPlayer", thickness: Math.round(s.w), ...shape });
    else Shapes.update(s.key, shape);
  };
  const reborn = (s) => { s.age = 0; s.a = s.slot + (Math.random() - 0.5) * ((Math.PI * 2) / n) * 0.8; s.len = 0.35 + Math.random() * 0.45; };
  try {
    for (const s of v.streaks) { s.a = s.slot + (Math.random() - 0.5) * ((Math.PI * 2) / n) * 0.8; place(s, 1, true); }
  } catch (e) { err("Shapes.create veil", e); for (const k of v.keys) { try { Shapes.destroy(k); } catch { /* ไม่เป็นไร */ } } return false; }
  veil = v;
  const step = () => {
    if (veil !== v) return;
    const el = Date.now() - v.born;
    if (el >= ms) { clearVeil(); return; }
    const fade = el > ms - RING_FADE_MS ? Math.max(0, (ms - el) / RING_FADE_MS) : 1;
    try {
      for (const s of v.streaks) {
        s.age += VEIL_STEP_MS / VEIL_LIFE_MS;
        if (s.age >= 1) reborn(s);
        place(s, fade, false);
      }
    } catch (e) { err("Shapes.update veil", e); clearVeil(); return; }
    v.timer = setTimeout(step, VEIL_STEP_MS);
  };
  v.timer = setTimeout(step, VEIL_STEP_MS);
  return true;
}

// ---------------------------------------------------------------------
// v1.4.0 ควันรอบขอบวง: เอฟเฟกต์ของเกม วางเรียงรอบขอบ ณ จุดที่กด (Fx.spawn = เห็นเครื่องนี้เครื่องเดียว)
// ---------------------------------------------------------------------
let smokeFx = [], smokeTimers = [], fxList = null, lastFx = { name: "", ok: null, made: 0, tried: 0 };
// ควันขาวที่ resource อื่นในเซิร์ฟใช้แล้วขึ้นจริง (Portkey_Potion, Portkey_Farm) · แบบอัตโนมัติลองตัวพวกนี้ก่อน
const KNOWN_WHITE = [
  { path: "/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff", name: "Steam Puff" },
  { path: "/Game/VFX/NS_Steam.NS_Steam", name: "Steam" },
];
function clearSmoke() {
  for (const t of smokeTimers) clearTimeout(t);
  smokeTimers = [];
  for (const h of smokeFx) { try { Fx.destroy(h); } catch { /* หายไปแล้ว */ } }
  smokeFx = [];
}
function catalog() {
  if (fxList) return fxList;
  const out = [];
  try {
    const raw = typeof Fx === "object" && Fx && typeof Fx.catalog === "function" ? Fx.catalog() : null;
    const push = (cat, x) => { const p = typeof x === "string" ? x : x && (x.path || x.asset); if (typeof p !== "string" || !p.startsWith("/Game/")) return;
      out.push({ cat: String((x && typeof x === "object" && (x.category || x.cat)) || cat || "").toLowerCase(), name: String((x && typeof x === "object" && (x.name || x.label)) || p.split("/").pop().split(".")[0]), path: p }); };
    const walk = (cat, v) => { if (Array.isArray(v)) v.forEach((x) => (x && typeof x === "object" && (x.items || x.effects) ? walk(x.category || x.name || cat, x.items || x.effects) : push(cat, x)));
      else if (v && typeof v === "object") { if (v.path) push(cat, v); else for (const [k, x] of Object.entries(v)) walk(k, x); } };
    walk("", raw);
  } catch (e) { err("Fx.catalog", e); }
  if (out.length) fxList = out;
  return out;
}
/** เลือกเอฟเฟกต์ของระยะนี้: แอดมินเลือกไว้ > หาในคลังของเกม
 *  ต้องเป็นควัน (หรือประกาย สำหรับแบบประกาย) · สีตรงระยะได้คะแนนมากสุด · ควันดำโดนตัดทิ้ง (ยกเว้นแบบควันดำ) · ไม่มีสีตรง = ควันอ่อนตัวที่ดีที่สุด */
/** รายการควันที่จะลองตามลำดับ: แอดมินเลือกไว้ > ควันขาวที่รู้ว่าขึ้นจริง > หาในคลังของเกม */
function fxCandidates(L, style, tier) {
  const own = (Array.isArray(L.fxs) && L.fxs[tier]) || L.fx;   // fx = ค่าแบบเก่า (ช่องเดียว)
  if (typeof own === "string" && own) { const x = catalog().find((y) => y.path === own); return [{ path: own, name: x ? x.name : own.split("/").pop().split(".")[0] }]; }
  const out = [];
  if (L.smoke !== "dark" && L.smoke !== "spark") out.push(...KNOWN_WHITE);
  const best = pickFx(L, style, tier);
  if (best && !out.some((x) => x.path === best.path)) out.push(best);
  return out;
}
function pickFx(L, style, tier) {
  const words = (x) => (x.name + " " + x.path).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z]+/);
  const darkStyle = L.smoke === "dark", sparkStyle = L.smoke === "spark";
  const colour = TIER_WORDS[tier] || TIER_WORDS[1];
  let best = null, bs = 0;
  for (const x of catalog()) {
    const w = words(x), has = (list) => list.some((k) => w.includes(k));
    const smoky = x.cat === "smoke" || has(SMOKY);
    if (sparkStyle ? !has(style.kw) : !smoky) continue;   // แบบประกาย = ต้องเป็นประกาย · แบบอื่น = ต้องเป็นควัน (ไฟ/ระเบิดล้วนไม่เอา)
    const dark = has(DARK);
    if (dark && !darkStyle) continue;
    let sc = 1;
    style.kw.forEach((k, i) => { if (w.includes(k)) sc = Math.max(sc, (style.kw.length - i) * 10); });
    if (darkStyle) sc += dark ? 100 : 0;
    else {
      if (has(colour)) sc += 60;                                // สีตรงกับเส้นวงของระยะนี้
      if (TIER_WORDS.some((c, i) => i !== tier && i !== 1 && c.some((k) => w.includes(k)))) sc -= 70;   // มีสีฟ้า/แดงของระยะอื่น
    }
    if (x.cat === "smoke") sc += 5;
    if (sc > bs) { bs = sc; best = x; }
  }
  return best ? { path: best.path, name: best.name } : null;
}
function spawnSmoke(m, L, tier) {
  const style = SMOKE[L.smoke];
  if (!style) { lastFx = { name: "", ok: null }; return false; }
  if (typeof Fx !== "object" || !Fx || typeof Fx.spawn !== "function") { lastFx = { name: "", ok: false }; return false; }
  const list = fxCandidates(L, style, tier);
  if (!list.length) { lastFx = { name: "", ok: false, made: 0, tried: 0 }; err("smoke", "no smoke effect in Fx.catalog"); return false; }
  let pos = null;
  try { pos = LocalPlayer.getPosition(); } catch { pos = null; }
  if (!pos || !Number.isFinite(pos.x)) return false;
  const lift = Number.isFinite(Number(L.lift)) ? Number(L.lift) : LOOK_DEFAULTS.lift;
  const scale = style.scale * (Number(L.size) || 1);
  const per = Math.max(1, Math.floor(FX_MAX / (style.rows.length * (style.wave ? 2 : 1))));
  const n = Math.min(per, Math.max(4, Math.round((2 * Math.PI * m) / style.step)));
  // ลองวางจุดแรกด้วยควันแต่ละตัว ตัวไหนขึ้น (ได้ handle) ใช้ตัวนั้นทั้งวง
  let fx = null, first = 0;
  const r0 = style.wave ? m * 0.45 : m;   // จุดแรก = จุดแรกของแบบนั้นจริงๆ
  for (const c of list) {
    try { first = Fx.spawn(c.path, pos.x + r0 * 100, pos.y, pos.z + lift + style.rows[0], { scale, yaw: 0 }); } catch (e) { err("Fx.spawn", e); first = 0; }
    if (first) { fx = c; break; }
  }
  if (!fx) { lastFx = { name: list[0].name, ok: false, made: 0, tried: list.length }; err("Fx.spawn", `cannot spawn ${list.map((c) => c.path).join(", ")}`); return false; }
  smokeFx.push(first);
  let made = 1, tried = 1;
  lastFx = { name: fx.name, ok: true, made, tried };
  const one = (a, r, z) => {
    tried++;
    let h = 0;
    try { h = Fx.spawn(fx.path, pos.x + Math.cos(a) * r * 100, pos.y + Math.sin(a) * r * 100, pos.z + lift + z, { scale, yaw: (a * 180) / Math.PI }); } catch (e) { if (tried === 1) err("Fx.spawn", e); h = 0; }
    if (h) { smokeFx.push(h); made++; }
    lastFx.made = made; lastFx.tried = tried;
    return !!h;
  };
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    for (const z of style.rows) {
      const done = i === 0 && z === style.rows[0];   // จุดแรกวางไปแล้วตอนลองควัน
      if (done && !style.wave) continue;
      if (style.seq) smokeTimers.push(setTimeout(() => one(a, m, z), Math.round((i / n) * style.seq)));
      else if (style.wave) {
        // คลื่น: ขึ้นที่ครึ่งทางก่อน แล้วขึ้นที่ขอบ
        if (!done) one(a, m * 0.45, z);
        smokeTimers.push(setTimeout(() => one(a, m, z), style.wave));
      } else one(a, m, z);
    }
  }
  return true;
}

// ---------------------------------------------------------------------
// [ (ไทย = บ) เปลี่ยนระยะ
// ---------------------------------------------------------------------
function cycleTier() {
  const t = (localTier() + 1) % 3;
  v("setTier", t);
  state.tier = t;
  showRing(t);
  pushView();
  if (!note({ ev: "m:toast", d: { tier: t } })) ui("m:toast", { tier: t, meters: meters(t), at: Date.now() }, true);
}
function bindRingKey() {
  for (const k of [...KEY_NAMES, ...KEY_FALLBACK]) {
    try { if (Key.bind(k, "down", cycleTier) !== false) { ringKey = k; if (KEY_FALLBACK.includes(k)) err("Key.bind", "[ key name not found, using PgUp"); return true; } } catch { /* ชื่อนี้ใช้ไม่ได้ ลองชื่อต่อไป */ }
  }
  err("Key.bind", "[ / PgUp key name not found");
  return false;
}
bindRingKey();
// H = ซ่อน/แสดง HUD (sixski-hud ใช้ปุ่มเดียวกัน) ไอคอนไมค์ซ่อนตาม
try { Key.bind("h", "down", () => { hidden = !hidden; pushView(); }); } catch { /* ไม่เป็นไร */ }

// ---------------------------------------------------------------------
// พูด / เงียบ (ของตัวเอง): เหตุการณ์ของเกม + สำรองเช็กทุก 0.25 วินาที
// ---------------------------------------------------------------------
function setSelf(on) { if (talkingSelf === !!on) return; talkingSelf = !!on; pushView(); }
try { Events.on("voiceStart", () => setSelf(true)); Events.on("voiceStop", () => setSelf(false)); } catch { /* ไม่เป็นไร */ }
let ticks = 0;
setInterval(() => {
  const t = v("isTalking");
  if (t !== undefined) setSelf(!!t);
  pushView();
  if (++ticks % 4 === 0) for (const id of labelled) setLabel(id);
  if (ticks % 20 === 0) keepVol();   // v1.13.1 ทุก 5 วินาที
}, 250);

// ---------------------------------------------------------------------
// ข้อความจากเซิร์ฟ
// ---------------------------------------------------------------------
let wantVol = null, volFixes = 0;   // v1.13.1 ความดังที่เซิร์ฟตั้ง · จำนวนครั้งที่ตั้งกลับเพราะโดนทับ
/** ตั้งความดังให้ตรงที่เซิร์ฟตั้ง ถ้าเกมใช้อยู่ไม่ตรง (อ่านไม่ได้ = ตั้งซ้ำให้แน่ใจ) · คืน true ถ้าตั้ง */
function keepVol(first) {
  if (wantVol === null) return false;
  const got = Number(v("getVolume"));
  if (Number.isFinite(got) && Math.abs(got - wantVol) < 0.05) return false;
  v("setVolume", wantVol);
  if (!first && Number.isFinite(got)) volFixes++;
  return true;
}
Events.on("pkmic:state", (raw) => {
  const d = parse(raw); if (!d) return;
  const was = state.muted;
  state = { tier: [0, 1, 2].includes(d.tier) ? d.tier : state.tier, ranges: d.ranges || state.ranges, muted: !!d.muted, layout: d.layout || null,
    look: d.look && typeof d.look === "object" ? { ...LOOK_DEFAULTS, ...d.look } : state.look };
  // v1.11.0 ความดังเสียงคนอื่น (1–4) · v1.13.1 ตั้งเมื่อเกมใช้อยู่ไม่ตรง (ไม่ใช่แค่ตอนค่าเปลี่ยน)
  const vol = Number(d.volume);
  if (Number.isFinite(vol) && vol >= 1 && vol <= 4) { wantVol = vol; keepVol(true); }
  if (view === null) openView();
  if (d.ring) showRing(localTier());
  if (state.muted !== was) notify(state.muted ? "🔇 แอดมินปิดไมค์ของคุณ" : "🔊 แอดมินเปิดไมค์ให้แล้ว");
  pushView();
  warnOnce();
});
// ปุ่ม "ลองดู" ในเมนูแอดมิน: วาดวง+ควันด้วยค่าที่ยังไม่บันทึก
Events.on("pkmic:preview", (raw) => {
  const d = parse(raw); if (!d) return;
  const t = [0, 1, 2].includes(d.tier) ? d.tier : localTier();
  showRing(t, { ...LOOK_DEFAULTS, ...(d.look || {}) });
});
Events.on("pkmic:edit", (raw) => { const d = parse(raw) || {}; setEdit(d.on !== false, d.layout === undefined ? undefined : d.layout || null); });
Events.on("pkmic:self", (raw) => { const d = parse(raw); if (d) setSelf(!!d.on); });
// ป้ายเหนือหัวคนอื่นที่กำลังพูด: ป้ายอยู่ทีละ 1.5 วินาที ต่ออายุทุก 1 วินาทีระหว่างที่ยังพูด
// (ถ้าสัญญาณ "หยุดพูด" หายไป ป้ายก็หายเองไม่ค้าง)
const labelled = new Set();
function setLabel(id) { try { Nametags.setLabel(id, LABEL, LABEL_MS, LABEL_COLOR); } catch { /* เกมไม่มีป้าย */ } }
Events.on("pkmic:talk", (raw) => {
  const d = parse(raw); if (!d || d.id === undefined) return;
  const id = Number(d.id);
  if (d.on) { labelled.add(id); setLabel(id); }
  else if (labelled.has(id)) { labelled.delete(id); try { Nametags.clearLabel(id); } catch { /* ไม่เป็นไร */ } }
});
// /miccheck: ส่งค่าจากเครื่องผู้เล่นให้เซิร์ฟพิมพ์ในแชท
Events.on("pkmic:check", () => {
  toServer("pkmic:report", { hasMic: hasMic(), enabled: voiceOn(), mode: v("getTransmitMode") || "pushToTalk", ptt: v("getPushToTalkKey") || "v",
    ringKey: ringKey ? keyLabel() : "", view: view !== null, tier: localTier(), talking: talkingSelf,
    smoke: state.look.smoke === "veil" || state.look.smoke === "soft" || SMOKE[state.look.smoke] ? state.look.smoke : "none",
    fxName: state.look.smoke === "veil" || state.look.smoke === "soft" ? "" : lastFx.name,
    fxOk: state.look.smoke === "veil" ? !!veil || null : state.look.smoke === "soft" ? (typeof Camera === "object" && Camera && typeof Camera.worldToScreen === "function") : lastFx.ok,
    ground: state.look.smoke === "soft" ? lastGround : null, cv: VERSION, vol: v("getVolume"), volWant: wantVol, volFixes,
    fxMade: state.look.smoke === "soft" ? 0 : lastFx.made || 0, fxTried: state.look.smoke === "soft" ? 0 : lastFx.tried || 0, fxCount: catalog().length });
});

function warnOnce() {
  if (warned) return;
  warned = true;
  if (!hasMic()) notify("🎙 ไม่พบไมโครโฟน · เลือกไมค์ได้ที่ Settings › ArcaneMP");
  else if (!voiceOn()) notify("🎙 แชทเสียงปิดอยู่ · เปิดได้ที่ Settings › ArcaneMP");
}

// เซิร์ฟอ่านคลังเอฟเฟกต์ไม่ได้ → ส่งรายชื่อจากเครื่องนี้ให้ (เซิร์ฟขอเฉพาะแอดมิน)
Events.on("pkmic:needfx", () => {
  const list = catalog().slice(0, 600).map((x) => ({ cat: x.cat, name: x.name, path: x.path }));
  if (list.length) toServer("pkmic:fxlist", { list });
});

openView();
setTimeout(() => toServer("pkmic:hello", { v: VERSION }), 500);
})();
