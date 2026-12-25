// =====================================================================
// Portkey_Mic (ฝั่งผู้เล่น)  v1.3.0
// v1.3.0 /micedit: หน้าไมค์รับเมาส์ ลากไอคอน + แถบย่อขยาย · กดเสร็จ = ส่งตำแหน่งให้เซิร์ฟจำกับตัวละคร
// v1.1.0 เส้นวงระยะบางลงและจางลง (หนา 1 สีหม่น ทึบ 25%)
// - ไอคอนไมค์มุมขวาล่าง (ui/mic.html) : จางตอนเงียบ · สว่างมีคลื่นตอนพูด · สีตามระยะ (กระซิบฟ้า ปกติขาว ตะโกนแดง)
//   ใต้ไอคอน "ปกติ · 15 ม." และป้าย [PgUp] เปลี่ยนระยะ · ถูกใบ้ / ไม่มีไมค์ = ไอคอนเทามีขีดแดง
// - กด PgUp เปลี่ยนระยะ กระซิบ → ปกติ → ตะโกน · มีเส้นวงกลมบางๆ จางๆ บนพื้นรอบตัว ขนาดเท่าระยะจริง 3 วินาที (เห็นคนเดียว)
// - ป้าย "(speaking)" เหนือหัวคนอื่นที่กำลังพูด (เซิร์ฟบอกว่าใครพูด)
// - กด H ซ่อน/แสดงไอคอนไมค์ พร้อม HUD ของ sixski-hud
// - เข้าเกมแล้วไม่มีไมค์ / ปิดแชทเสียงไว้ = มีข้อความเตือนครั้งเดียว
// =====================================================================
(() => {
const RES = "Portkey_Mic";
const VERSION = "1.3.0";
const UI_URL = `fw://resources/${RES}/ui/mic.html`;
const Z = 31;
const RING_KEY = "pkmic:ring";
const RING_MS = 3000, RING_FADE_MS = 600;
const RING_COLORS = [{ r: 0.25, g: 0.4, b: 0.6 }, { r: 0.55, g: 0.55, b: 0.55 }, { r: 0.6, g: 0.2, b: 0.12 }];   // สีหม่น (ค่าสูง = เรืองแสง)
const RING_ALPHA = 0.25;
const RING_THICK = 1;
const KEY_NAMES = ["pageup", "pgup", "prior", "page_up"];   // ชื่อปุ่ม PgUp ที่เกมอาจใช้ (ลองทีละชื่อ)
const LABEL = "(speaking)";
const LABEL_COLOR = 0xff9be37a;
const LABEL_MS = 1500;

let view = null, ready = false, retry = null, hidden = false, editing = false;
let state = { tier: 1, ranges: { whisper: 1.5, normal: 10, shout: 20 }, muted: false, layout: null };
let talkingSelf = false, ringKey = "", warned = false;
let ringTimer = null, fadeTimer = null;
const sent = {};

function parse(p) { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } }
function err(what, e) { console.error(`[${RES}] ${what}: ${e && e.message ? e.message : e}`); }
function toServer(ev, d) { try { Events.emitServer(ev, JSON.stringify(d || {})); } catch (e) { err(`emitServer ${ev}`, e); } }
function notify(text) { try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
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
function keyLabel() { try { return String(Key.getLabel(ringKey) || "PgUp"); } catch { return "PgUp"; } }
function pushView(force) { ui("m:state", viewState(), force); }
function setEdit(on, layout) {
  editing = !!on;
  if (view === null) openView();
  if (view !== null) { try { Web.focusView(view, editing); } catch (e) { err("focusView", e); } }
  ui("m:edit", { on: editing, layout: layout === undefined ? state.layout || null : layout }, true);
}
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
function ringColor(t, a) { const c = RING_COLORS[t] || RING_COLORS[1]; return { r: c.r, g: c.g, b: c.b, a }; }
function clearRing() {
  clearTimeout(ringTimer); clearTimeout(fadeTimer); ringTimer = fadeTimer = null;
  try { Shapes.destroy(RING_KEY); } catch { /* ไม่มี */ }
}
function showRing(t) {
  const m = meters(t);
  if (!(m > 0)) return false;
  clearRing();
  try {
    Shapes.create(RING_KEY, { type: "ring", attachTo: "localPlayer", ground: true, center: { x: 0, y: 0, z: 0 },
      radius: Math.round(m * 100), thickness: RING_THICK, color: ringColor(t, RING_ALPHA), fill: null });
  } catch (e) { err("Shapes.create", e); return false; }
  ringTimer = setTimeout(() => {
    // จางหาย: ลดความทึบ 3 ขั้นแล้วลบ
    let step = 0;
    const fade = () => {
      step++;
      if (step >= 4) { clearRing(); return; }
      try { Shapes.update(RING_KEY, { color: ringColor(t, RING_ALPHA * (1 - step / 4)) }); } catch { clearRing(); return; }
      fadeTimer = setTimeout(fade, RING_FADE_MS / 4);
    };
    fade();
  }, RING_MS);
  return true;
}

// ---------------------------------------------------------------------
// PgUp เปลี่ยนระยะ
// ---------------------------------------------------------------------
function cycleTier() {
  const t = (localTier() + 1) % 3;
  v("setTier", t);
  state.tier = t;
  showRing(t);
  pushView();
  ui("m:toast", { tier: t, meters: meters(t), at: Date.now() }, true);
}
function bindRingKey() {
  for (const k of KEY_NAMES) {
    try { if (Key.bind(k, "down", cycleTier) !== false) { ringKey = k; return true; } } catch { /* ชื่อนี้ใช้ไม่ได้ ลองชื่อต่อไป */ }
  }
  err("Key.bind", "PgUp key name not found");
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
}, 250);

// ---------------------------------------------------------------------
// ข้อความจากเซิร์ฟ
// ---------------------------------------------------------------------
Events.on("pkmic:state", (raw) => {
  const d = parse(raw); if (!d) return;
  const was = state.muted;
  state = { tier: [0, 1, 2].includes(d.tier) ? d.tier : state.tier, ranges: d.ranges || state.ranges, muted: !!d.muted, layout: d.layout || null };
  if (view === null) openView();
  if (d.ring) showRing(localTier());
  if (state.muted !== was) notify(state.muted ? "🔇 แอดมินปิดไมค์ของคุณ" : "🔊 แอดมินเปิดไมค์ให้แล้ว");
  pushView();
  warnOnce();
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
    ringKey: ringKey ? keyLabel() : "", view: view !== null, tier: localTier(), talking: talkingSelf });
});

function warnOnce() {
  if (warned) return;
  warned = true;
  if (!hasMic()) notify("🎙 ไม่พบไมโครโฟน · เลือกไมค์ได้ที่ Settings › ArcaneMP");
  else if (!voiceOn()) notify("🎙 แชทเสียงปิดอยู่ · เปิดได้ที่ Settings › ArcaneMP");
}

openView();
setTimeout(() => toServer("pkmic:hello", { v: VERSION }), 500);
})();
