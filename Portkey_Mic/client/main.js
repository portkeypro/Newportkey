// =====================================================================
// Portkey_Mic (ฝั่งผู้เล่น)  v1.5.0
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
const VERSION = "1.5.0";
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
const LOOK_DEFAULTS = { line: true, alpha: 0.25, seconds: 3, color: "tier", smoke: "curtain", fxs: ["", "", ""], size: 1, lift: -85 };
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
function keyLabel() { const def = KEY_NAMES.includes(ringKey) ? "[" : "PgUp"; try { return String(Key.getLabel(ringKey) || def); } catch { return def; } }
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
function ringColor(t, a, L) { const c = (L || state.look).color === "grey" ? RING_GREY : RING_COLORS[t] || RING_COLORS[1]; return { r: c.r, g: c.g, b: c.b, a }; }
function clearRing() {
  clearTimeout(ringTimer); clearTimeout(fadeTimer); ringTimer = fadeTimer = null;
  try { Shapes.destroy(RING_KEY); } catch { /* ไม่มี */ }
  clearSmoke();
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
  const smoke = spawnSmoke(m, L, t);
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
// v1.4.0 ควันรอบขอบวง: เอฟเฟกต์ของเกม วางเรียงรอบขอบ ณ จุดที่กด (Fx.spawn = เห็นเครื่องนี้เครื่องเดียว)
// ---------------------------------------------------------------------
let smokeFx = [], smokeTimers = [], fxList = null, lastFx = { name: "", ok: null };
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
function pickFx(L, style, tier) {
  const own = (Array.isArray(L.fxs) && L.fxs[tier]) || L.fx;   // fx = ค่าแบบเก่า (ช่องเดียว)
  if (typeof own === "string" && own) { const x = catalog().find((y) => y.path === own); return { path: own, name: x ? x.name : own.split("/").pop().split(".")[0] }; }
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
  const fx = pickFx(L, style, tier);
  if (!fx) { lastFx = { name: "", ok: false }; err("smoke", "no smoke effect in Fx.catalog"); return false; }
  let pos = null;
  try { pos = LocalPlayer.getPosition(); } catch { pos = null; }
  if (!pos || !Number.isFinite(pos.x)) return false;
  const lift = Number.isFinite(Number(L.lift)) ? Number(L.lift) : LOOK_DEFAULTS.lift;
  const scale = style.scale * (Number(L.size) || 1);
  const per = Math.max(1, Math.floor(FX_MAX / (style.rows.length * (style.wave ? 2 : 1))));
  const n = Math.min(per, Math.max(4, Math.round((2 * Math.PI * m) / style.step)));
  let made = 0, tried = 0;
  lastFx = { name: fx.name, ok: false };
  const one = (a, r, z) => {
    tried++;
    let h = 0;
    try { h = Fx.spawn(fx.path, pos.x + Math.cos(a) * r * 100, pos.y + Math.sin(a) * r * 100, pos.z + lift + z, { scale, yaw: (a * 180) / Math.PI }); } catch (e) { if (tried === 1) err("Fx.spawn", e); h = 0; }
    if (h) { smokeFx.push(h); made++; lastFx.ok = true; }
    return !!h;
  };
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    for (const z of style.rows) {
      if (style.seq) smokeTimers.push(setTimeout(() => one(a, m, z), Math.round((i / n) * style.seq)));
      else if (style.wave) {
        // คลื่น: ขึ้นที่ครึ่งทางก่อน แล้วขึ้นที่ขอบ
        one(a, m * 0.45, z);
        smokeTimers.push(setTimeout(() => one(a, m, z), style.wave));
      } else one(a, m, z);
    }
  }
  if (!made && !style.seq) err("Fx.spawn", `cannot spawn ${fx.path}`);
  return made > 0 || !!style.seq;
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
  ui("m:toast", { tier: t, meters: meters(t), at: Date.now() }, true);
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
}, 250);

// ---------------------------------------------------------------------
// ข้อความจากเซิร์ฟ
// ---------------------------------------------------------------------
Events.on("pkmic:state", (raw) => {
  const d = parse(raw); if (!d) return;
  const was = state.muted;
  state = { tier: [0, 1, 2].includes(d.tier) ? d.tier : state.tier, ranges: d.ranges || state.ranges, muted: !!d.muted, layout: d.layout || null,
    look: d.look && typeof d.look === "object" ? { ...LOOK_DEFAULTS, ...d.look } : state.look };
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
    smoke: SMOKE[state.look.smoke] ? state.look.smoke : "none", fxName: lastFx.name, fxOk: lastFx.ok });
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
