// =====================================================================
// Portkey_NPC (ฝั่งผู้เล่น)  v1.5.1
// เปิด/ปิด คนในเกม (World.setAmbientPopulation) ตามพื้นที่ที่ยืนอยู่ + ความหนาแน่น + กลุ่มที่ซ่อน
// พื้นที่หลัก: เซิร์ฟบอกจากชื่อพื้นที่ของเกม (HOG_ / HM_) ก่อน ไม่มีค่อยดูแผนที่มุมจอ · พื้นที่ย่อยเซิร์ฟบอกมา · ตอบ /npccheck
// =====================================================================

const RES = "Portkey_NPC";
function parse(p) { if (typeof p !== "string") return p || {}; try { return JSON.parse(p); } catch { return {}; } }
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(String(text)); } catch { /* HUD ยังไม่พร้อม */ } }
const safe = (fn, d) => { try { return fn(); } catch { return d; } };
const W = () => (typeof World !== "undefined" && World && typeof World.setAmbientPopulation === "function" ? World : null);
const AREA_TH = { hogwarts: "ปราสาทฮอกวอตส์", hogsmeade: "ฮอกส์มี้ด", overland: "นอกเมือง" };

let cfg = null;          // ค่าจากเซิร์ฟ { on, hide: [types], areas: { k: { on, d } }, zones: [{ id, on, d }] }
let zone = null;         // id พื้นที่ย่อยที่ยืนอยู่ (เซิร์ฟบอก)
let srvArea = null;      // พื้นที่หลักที่เซิร์ฟบอกจากชื่อพื้นที่ (v1.0.1)
let region = "";         // ชื่อพื้นที่ล่าสุดจาก playerRegionChanged (ใช้เมื่อไม่มี Minimap)
let lastMap = null;      // พื้นที่หลักล่าสุดที่บอกเซิร์ฟ
let applied = null;      // "on:density" ที่ตั้งไว้ล่าสุด
let appliedHide = null;  // รายการซ่อนที่ตั้งไว้ล่าสุด (JSON)
let ourTypes = [];       // ชนิดที่เราใส่ในรายการห้าม (คืนให้ตอนหยุด)
let badTypes = [];       // ชนิดที่เกมไม่รับ
let gotTypes = [];       // ชนิดที่เกมรับไว้จริงหลังตั้ง (ไว้เทียบว่าหลุดไหม)
let gotDensity = null;   // ความหนาแน่นที่เกมรับไว้จริงหลังตั้ง
let drops = { n: 0, why: {} };   // v1.3.0 ค่าหลุดไปกี่ครั้ง เพราะอะไร (/npccheck)
let hellos = 0;          // ขอค่าจากเซิร์ฟไปกี่ครั้งกว่าจะได้
let touched = false;     // เคยเปิดคนในเกมแล้ว (หยุด resource = ปิดคืน)

// พื้นที่หลักตอนนี้: { map: hogwarts / hogsmeade / overland / อื่น ("none" ตอนโหลด), src: ที่มา }
// v1.0.1: แผนที่มุมจอในห้องโถงใหญ่บอกว่า overland จึงเชื่อชื่อพื้นที่ (HOG_ / HM_) ก่อน
function areaNow() {
  if (srvArea) return { map: srvArea, src: "region" };
  if (/^(HOG_|Hogwarts)/i.test(region)) return { map: "hogwarts", src: "region" };
  if (/^(HM_|Hogsmeade)/i.test(region)) return { map: "hogsmeade", src: "region" };
  const m = safe(() => (typeof Minimap !== "undefined" && Minimap && typeof Minimap.state === "function" ? Minimap.state() : null), null);
  if (m && typeof m.map === "string" && m.map) return { map: m.map, src: "minimap" };
  return { map: region ? "overland" : "none", src: region ? "region" : "none" };
}
const mapNow = () => areaNow().map;

// ค่าที่ควรใช้ตรงนี้: { on, d (0-1), where }
function wanted() {
  if (!cfg || !cfg.on) return { on: false, d: 1, where: "master" };
  const z = zone && (cfg.zones || []).find((x) => x.id === zone);
  if (z) return { on: !!z.on, d: (Number(z.d) || 0) / 100, where: "zone" };
  const a = cfg.areas && cfg.areas[mapNow()];
  if (a) return { on: !!a.on, d: (Number(a.d) || 0) / 100, where: mapNow() };
  return { on: false, d: 1, where: mapNow() };   // ที่ที่ไม่ได้ตั้ง (ถ้ำ / โหลดอยู่) = ไม่มีคน
}

const realTypes = (w) => { const x = safe(() => w.populationExclusions(), null); return x && Array.isArray(x.types) ? x.types : []; };

// v1.3.0 เกมหรือ resource อื่นล้างค่าที่ตั้งไว้ได้โดยไม่บอก จึงเทียบกับค่าจริงทุก 1 วิ หลุด = ตั้งใหม่
// อ่านค่าไม่ได้ (null) = ไม่นับว่าหลุด
function checkDrop(w) {
  const why = [];
  if (String(applied).startsWith("on:")) {
    if (safe(() => w.ambientPopulation(), null) === false) why.push("crowd");
    const d = safe(() => w.populationDensity(), null);
    if (typeof d === "number" && gotDensity !== null && Math.abs(d - gotDensity) > 0.01) why.push("density");
  }
  if (appliedHide !== null && gotTypes.length) { const now = realTypes(w); if (gotTypes.some((t) => !now.includes(t))) why.push("hidden"); }
  if (!why.length) return;
  drops.n++;
  for (const k of why) drops.why[k] = (drops.why[k] || 0) + 1;
  if (why.includes("hidden")) appliedHide = null;
  if (why.includes("crowd") || why.includes("density")) applied = null;
}

// ตั้งรายการซ่อน: เก็บชื่อ + ชนิดที่ resource อื่นตั้งไว้ · เพิ่มทีละชนิด ชนิดที่เกมไม่รับข้ามไป
function applyHide(w) {
  const want = cfg && cfg.on ? (cfg.hide || []).filter((t) => typeof t === "string") : [];
  const key = JSON.stringify(want);
  if (key === appliedHide) return;
  const cur = safe(() => w.populationExclusions(), null) || {};
  const names = Array.isArray(cur.names) ? cur.names : [];
  const others = (Array.isArray(cur.types) ? cur.types : []).filter((t) => !ourTypes.includes(t));
  const ok = [];
  badTypes = [];
  for (const t of want) {
    try { w.setPopulationExclusions({ names, types: [...others, ...ok, t] }); ok.push(t); } catch { badTypes.push(t); }
  }
  if (!want.length || badTypes.length) safe(() => w.setPopulationExclusions({ names, types: [...others, ...ok] }));
  ourTypes = ok;
  gotTypes = realTypes(w).filter((t) => !others.includes(t));
  appliedHide = key;
}

function apply() {
  const map = mapNow();
  if (map !== lastMap) { lastMap = map; safe(() => Events.emitServer("pknpc:where", { map })); }
  const w = W(); if (!w || !cfg) return;
  checkDrop(w);
  applyHide(w);
  const x = wanted();
  const key = x.on ? `on:${x.d}` : "off";
  if (key === applied) return;
  if (x.on) {
    safe(() => w.setPopulationDensity(x.d));
    safe(() => w.setAmbientPopulation(true));
    const d = safe(() => w.populationDensity(), null);
    gotDensity = typeof d === "number" ? d : null;
    touched = true;
  } else if (touched || applied === null) {
    // ปิด: ส่งฝูงคนกลับ (ครั้งแรกก็สั่งปิดให้แน่ใจ ว่าเริ่มจากว่าง)
    safe(() => w.setAmbientPopulation(false));
  }
  applied = key;
}

Events.on("pknpc:cfg", (raw) => {
  const d = parse(raw);
  if (d.cfg && typeof d.cfg === "object") { cfg = d.cfg; appliedHide = null; }
  if (d.zone !== undefined) zone = d.zone || null;
  if (d.area !== undefined) srvArea = d.area || null;
  apply();
});
Events.on("pknpc:zone", (raw) => { const d = parse(raw); zone = d.id || null; if (d.area !== undefined) srvArea = d.area || null; apply(); });
Events.on("playerRegionChanged", (r) => { region = String(r || ""); apply(); });
Events.on("minimapChanged", () => apply());
setInterval(apply, 1000);

// /npccheck: ส่งสถานะให้เซิร์ฟพิมพ์ในแชท + สรุปภาษาไทยบนจอ
Events.on("pknpc:check", () => {
  const w = W();
  const here = safe(() => LocalPlayer.getPosition(), null);
  const near = [];
  if (w && here && typeof w.scheduledEntities === "function") {
    for (const n of safe(() => w.scheduledEntities(), []) || []) {
      if (!n || !n.spawned || !n.position) continue;
      if (Math.hypot(n.position.x - here.x, n.position.y - here.y) < 2000) near.push({ name: String(n.name || "?"), type: String(n.type || "?") });
    }
  }
  const ex = w ? safe(() => w.populationExclusions(), null) : null;
  const an = areaNow();
  const st = { api: !!w, map: an.map, src: an.src, ambient: w ? safe(() => !!w.ambientPopulation(), null) : null, density: w ? safe(() => Number(w.populationDensity()), null) : null,
    types: ex && Array.isArray(ex.types) ? ex.types : [], bad: badTypes, drops: drops.n, why: drops.why, hellos, nearCount: near.length, near: near.slice(0, 6) };
  safe(() => Events.emitServer("pknpc:state", st));
  const x = wanted();
  const place = x.where === "zone" ? "พื้นที่ย่อย" : AREA_TH[x.where] || (x.where === "master" ? "" : "พื้นที่ที่ไม่ได้ตั้ง");
  notify(!w ? "เซิร์ฟนี้ยังเปิดคนในเกมไม่ได้ (ไม่มีระบบ Crowds)" : x.where === "master" ? "คนในเกม: ปิดทั้งเซิร์ฟ" : `คนในเกม: ${place} · ${x.on ? `เปิด ${Math.round(x.d * 100)}%` : "ปิด"} · รอบตัว ${near.length} คน`);
});

// v1.1.0 เก็บชื่อ NPC ที่เกมปล่อยออกมารอบตัว ส่งให้เซิร์ฟเพิ่มในรายชื่อแปลงร่าง (ส่งแต่ละชื่อครั้งเดียว)
const sentNames = new Set();
function reportSeen() {
  const w = W(); if (!w || typeof w.scheduledEntities !== "function") return;
  const list = [];
  for (const n of safe(() => w.scheduledEntities(), []) || []) {
    if (!n || !n.spawned) continue;
    const name = String(n.name || "");
    if (!name || sentNames.has(name) || sentNames.size >= 3000) continue;
    sentNames.add(name);
    list.push({ name, type: String(n.type || "") });
    if (list.length >= 60) break;
  }
  if (list.length) safe(() => Events.emitServer("pknpc:seen", { list }));
}
setInterval(reportSeen, 30000);

// ขอค่าจากเซิร์ฟ · ยังไม่ได้ = ขอซ้ำทุก 5 วิ (v1.3.0 เดิมขอครั้งเดียว ถ้าหายระหว่างทางจะไม่มีคนทั้งเกม)
function hello() { if (cfg) return; hellos++; safe(() => Events.emitServer("pknpc:hello", {})); }
hello();
setInterval(hello, 5000);

// ---------------- 🐸 กบแปลงร่าง (v1.5.0) ----------------
// ป้ายบนจอบอกชื่อสัตว์ + เวลาที่เหลือ
// v1.5.1 เป็นสัตว์อยู่: ร่ายคาถา เล็ง กลิ้งหลบ วิ่งเร็ว วงล้อของเกม และพาหนะใช้ไม่ได้ · เดินช้า
let form = null, formView = null, formReady = false, formHid = false, formDark = false, gaitWas = null;
const hold = (obj, fn, on) => safe(() => { if (obj && typeof obj[fn] === "function") obj[fn](on); });
const gait = () => safe(() => LocalPlayer.gait || null, null);
function locks(on) {   // on = ใช้ได้ตามปกติ
  hold(LocalPlayer, "setCastingEnabled", on); hold(LocalPlayer, "setAimEnabled", on); hold(LocalPlayer, "setDodgeEnabled", on);
  hold(typeof Game !== "undefined" ? Game : null, "setToolWheelEnabled", on);
}
// เดินช้า: เกมมีแค่เดินกับวิ่งเหยาะ ตั้งความเร็วเป็นตัวเลขไม่ได้ · กด C เปลี่ยนกลับก็ตั้งเป็นเดินให้ใหม่
function walkSlow(on) {
  const g = gait();
  hold(LocalPlayer, "setSprintEnabled", !on);
  if (!g) return;
  if (on) { const now = safe(() => g.get(), ""); if (gaitWas === null) gaitWas = now === "walk" || now === "slowwalk" || now === "fastwalk" ? "walk" : "jog"; if (now === "jog" || now === "sprint" || now === "idle") safe(() => g.set("walk")); }
  else if (gaitWas !== null) { const was = gaitWas; gaitWas = null; safe(() => g.set(was)); }
}
function showForm() { if (formView !== null && formReady && form) safe(() => Web.emit(formView, "form:show", { th: form.th, em: form.em, img: form.img, dark: formDark, left: Math.max(0, form.until - Date.now()) })); }
function closeForm() { if (formView !== null) safe(() => Web.destroyView(formView)); formView = null; formReady = false; }
function human() { if (!form) return; form = null; locks(true); walkSlow(false); }
Events.on("pknpc:form", (raw) => {
  const d = parse(raw);
  if (!d.on) { human(); closeForm(); return; }
  form = { th: String(d.th || ""), em: String(d.em || ""), img: String(d.img || ""), slow: d.slow !== false, until: Date.now() + (Number(d.left) || 0) };
  locks(false); walkSlow(form.slow); offMount();
  if (formView === null) {
    formReady = false;
    formView = safe(() => Web.createView(`fw://resources/${RES}/ui/form.html`, { focus: false, zIndex: 41 }), null);
    if (formView === null || formView === undefined) { formView = null; return; }
    const id = formView;
    safe(() => Web.on(id, "form:ready", () => { if (formView !== id) return; formReady = true; showForm(); }));
    if (formHid) safe(() => Web.hideView(id));
  } else showForm();
});
Events.on("portkey:dark", (raw) => { formDark = raw === true || raw === "true"; if (formView !== null && formReady) safe(() => Web.emit(formView, "form:dark", { on: formDark })); });
safe(() => Events.emit("portkey:darkWho", "1"));
Events.on("portkey:hudHide", (raw) => {
  formHid = raw === true || raw === "true";
  if (formView !== null) safe(() => (formHid ? Web.hideView(formView) : Web.showView(formView)));
});
// เซิร์ฟไม่รู้ว่าใครขี่ไม้กวาด / พาหนะอยู่ จึงบอกไปตอนขึ้นและลง
function mountsOn() {
  return [typeof Broom !== "undefined" ? Broom : null, typeof FlyingMount !== "undefined" ? FlyingMount : null, typeof GroundMount !== "undefined" ? GroundMount : null]
    .filter((M) => M && safe(() => M.isMounted(), false) === true);
}
const isRiding = () => mountsOn().length > 0;
function offMount() { for (const M of mountsOn()) if (!safe(() => M.dismount(true), false)) safe(() => M.dismount()); }
let rode = false;
setInterval(() => { if (form) { offMount(); if (form.slow) walkSlow(true); } const r = isRiding(); if (r === rode) return; rode = r; safe(() => Events.emitServer("pknpc:ride", { on: r })); }, 500);

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  human(); closeForm();
  const w = W(); if (!w) return;
  if (touched) safe(() => w.setAmbientPopulation(false));
  safe(() => w.setPopulationDensity(1));
  if (ourTypes.length) {
    const cur = safe(() => w.populationExclusions(), null) || {};
    safe(() => w.setPopulationExclusions({ names: Array.isArray(cur.names) ? cur.names : [], types: (Array.isArray(cur.types) ? cur.types : []).filter((t) => !ourTypes.includes(t)) }));
  }
});
