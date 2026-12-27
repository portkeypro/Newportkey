// =====================================================================
// Portkey_NPC (ฝั่งผู้เล่น)  v1.1.0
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
  appliedHide = key;
}

function apply() {
  const map = mapNow();
  if (map !== lastMap) { lastMap = map; safe(() => Events.emitServer("pknpc:where", { map })); }
  const w = W(); if (!w || !cfg) return;
  applyHide(w);
  const x = wanted();
  const key = x.on ? `on:${x.d}` : "off";
  if (key === applied) return;
  if (x.on) {
    safe(() => w.setPopulationDensity(x.d));
    safe(() => w.setAmbientPopulation(true));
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
    types: ex && Array.isArray(ex.types) ? ex.types : [], bad: badTypes, nearCount: near.length, near: near.slice(0, 6) };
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

safe(() => Events.emitServer("pknpc:hello", {}));
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  const w = W(); if (!w) return;
  if (touched) safe(() => w.setAmbientPopulation(false));
  safe(() => w.setPopulationDensity(1));
  if (ourTypes.length) {
    const cur = safe(() => w.populationExclusions(), null) || {};
    safe(() => w.setPopulationExclusions({ names: Array.isArray(cur.names) ? cur.names : [], types: (Array.isArray(cur.types) ? cur.types : []).filter((t) => !ourTypes.includes(t)) }));
  }
});
