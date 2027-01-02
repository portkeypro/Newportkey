// =====================================================================
// Portkey_NPC (ฝั่งเซิร์ฟเวอร์)  v1.5.0
// 🧑‍🎓 คนในเกม: นักเรียน ชาวบ้าน ศาสตราจารย์ ผี ของ Hogwarts Legacy เดินตามตารางของเกมเอง
// - ใช้ระบบ Crowds ของ ArcaneMP (World.setAmbientPopulation ฯลฯ ฝั่งผู้เล่น)
//   คนพวกนี้เกิดในเกมของผู้เล่นแต่ละคนแยกกัน ยืนข้างกันอาจเห็นคนละคน
// - เปิดเฉพาะพื้นที่: ปราสาท / ฮอกส์มี้ด / นอกเมือง แต่ละที่มีสวิตช์ + ความหนาแน่น 0-100%
// - 📍 พื้นที่ย่อย: สร้างตรงที่แอดมินยืน + รัศมี · ตั้งค่าแยก ชนะพื้นที่หลัก
// - เลือกกลุ่มคนที่จะให้มี (ตั้งต้นซ่อนคนขายของของเกม เพราะเรามีร้าน NPC เอง)
// - หน้า 🧑‍🎓 คนในเกม ในเมนู ADMIN (sixski-admin v1.9.0+) · /npccheck เช็กสถานะ
// - v1.1.0 หน้า 🎭 แปลงร่าง (เฉพาะ Head_Admin) · /morphcheck
// - v1.5.0 🐸 กบแปลงร่าง: กินช็อกโกแลตกบแล้วสุ่มเป็นสัตว์ (server/forms.js) · /human
// - v1.10.0 หน้าแปลงร่างแบบใหม่: ใช้บ่อยของแต่ละแอดมิน · แปลงใครเป็นสัตว์หรือโนมก็ได้ · log บอกว่าใครแปลงแบบไหน
// - v1.6.0 ร่างสัตว์: บิน (สัตว์ที่บินได้) · ท่าโจมตี (มอนสเตอร์) · เสียงร้องอัตโนมัติ · เปิดปิดได้ในตั้งค่ากบ
// ข้อมูลอยู่ที่ data/Portkey_NPC/config.json + morphs.json + forms.json
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_NPC";
const VERSION = "1.10.0";
const HOST = "sixski-admin";
const PAGE_ID = "npc";

// กลุ่มคน -> ชนิดที่ส่งให้ World.setPopulationExclusions (ปิดกลุ่ม = ใส่ชนิดนี้ในรายการห้าม)
const GROUPS = [
  ["students", "นักเรียน + พรีเฟ็ค", "students", true],
  ["townsfolk", "ชาวบ้าน คนงาน เด็ก", "townsfolk", true],
  ["professors", "ศาสตราจารย์", "Professor", true],
  ["ghosts", "ผี", "Ghost", true],
  ["vendors", "คนขายของของเกม", "vendors", false],
];
// พื้นที่หลัก: ชื่อตาม Minimap.state().map ฝั่งผู้เล่น
const AREAS = [
  ["hogwarts", "ปราสาทฮอกวอตส์", "🏰", 30],
  ["hogsmeade", "ฮอกส์มี้ด", "🏘️", 100],
  ["overland", "นอกเมือง / หมู่บ้านอื่น", "🌲", 60],
];

// ---------------------------------------------------------------------
// ไฟล์ข้อมูล
// ---------------------------------------------------------------------
function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const d of tries) if (fs.existsSync(path.join(d, "package.json"))) return d;
  return tries[tries.length - 1];
}
const DATA_DIR = path.join(path.resolve(findResDir(), "..", ".."), "data", RES);
const CFG_FILE = path.join(DATA_DIR, "config.json");
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; } }
function writeJson(file, v) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file); }

const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const pct = (v, d) => Math.round(num(v, 0, 100, d));
const clip = (v, n) => String(v == null ? "" : v).replace(/[<>]/g, "").trim().slice(0, n);

// อ่านไฟล์แล้วเติมค่าที่ขาด (ไฟล์เสีย / เวอร์ชันเก่า ก็ยังเปิดได้)
function normalize(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const groups = {};
  for (const [k, , , def] of GROUPS) groups[k] = r.groups && typeof r.groups[k] === "boolean" ? r.groups[k] : def;
  const areas = {};
  for (const [k, , , d] of AREAS) { const a = (r.areas && r.areas[k]) || {}; areas[k] = { on: a.on === true, d: pct(a.d, d) }; }
  const zones = (Array.isArray(r.zones) ? r.zones : []).filter((z) => z && z.id && Number.isFinite(Number(z.x)) && Number.isFinite(Number(z.y)))
    .map((z) => ({ id: String(z.id), name: clip(z.name, 30) || "พื้นที่ย่อย", x: +z.x, y: +z.y, z: +z.z || 0, areaId: String(z.areaId || "Overland"), r: num(z.r, 3, 500, 30), on: z.on !== false, d: pct(z.d, 0) }));
  return { on: r.on !== false, groups, areas, zones };
}
let cfg = normalize(readJson(CFG_FILE, {}));
let saveTimer = null;
function saveNow() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; } try { writeJson(CFG_FILE, cfg); } catch (e) { console.error(`[${RES}] save config: ${e.message}`); } }
function save() { if (saveTimer) return; saveTimer = setTimeout(() => { saveTimer = null; saveNow(); }, 500); }

// ---------------------------------------------------------------------
// เครื่องมือ
// ---------------------------------------------------------------------
const apiOf = (res) => { try { return Exports.get(res, "api") || null; } catch { return null; } };
function host() { const h = apiOf(HOST); return h && typeof h.registerPage === "function" ? h : null; }
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = host(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = host(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch { /* ออกไปแล้ว */ } }
const chat = (p, text) => { try { p.sendChat(`[npc] ${text}`); } catch { /* ออกไปแล้ว */ } };
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const parseD = (d) => (typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {});
function locOf(p) { try { return typeof p.location === "function" ? p.location() : null; } catch { return null; } }
function posOf(p) {
  const l = locOf(p);
  if (l) {
    const src = l.position && Number.isFinite(Number(l.position.x)) ? l.position : l;
    if (Number.isFinite(Number(src.x))) return { x: +src.x, y: +src.y, z: +src.z || 0, areaId: String(l.areaId || "Overland"), regionId: String(l.regionId || "") };
  }
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z || 0, areaId: "Overland", regionId: "" }; } catch { /* ไม่มี */ }
  return null;
}

// ---------------------------------------------------------------------
// 📍 พื้นที่ย่อย (รัศมีวัดแนวราบ หน่วยเมตร · พิกัดเกมเป็นเซนติเมตร) · ซ้อนกัน = วงเล็กสุดชนะ
// ---------------------------------------------------------------------
const distCm = (z, at) => Math.hypot(z.x - at.x, z.y - at.y);
function zoneAt(at) {
  if (!at) return null;
  let best = null;
  for (const z of cfg.zones) if (z.areaId === (at.areaId || "Overland") && distCm(z, at) <= z.r * 100 && (!best || z.r < best.r)) best = z;
  return best;
}
// v1.0.1 พื้นที่หลักจากชื่อพื้นที่ของเกม (แผนที่มุมจอในห้องโถงใหญ่บอกว่า overland)
// HOG_ = ปราสาท · HM_ = ฮอกส์มี้ด · อื่น ๆ = null (ให้ฝั่งผู้เล่นดูแผนที่มุมจอเอง)
function areaOfRegion(regionId) {
  const r = String(regionId || "");
  if (/^(HOG_|Hogwarts)/i.test(r)) return "hogwarts";
  if (/^(HM_|Hogsmeade)/i.test(r)) return "hogsmeade";
  return null;
}
const inZone = new Map();   // player.id -> zone id
const areaSent = new Map(); // player.id -> พื้นที่หลักที่เซิร์ฟบอกไปล่าสุด (จากชื่อพื้นที่)
const where = new Map();    // player.id -> พื้นที่หลักที่ฝั่งผู้เล่นใช้อยู่ (hogwarts / hogsmeade / overland / อื่น)
function checkZones() {
  for (const p of all()) {
    const at = posOf(p);
    const z = zoneAt(at);
    const id = z ? z.id : null;
    const area = at ? areaOfRegion(at.regionId) : null;
    if ((inZone.get(p.id) || null) === id && (areaSent.get(p.id) || null) === area) continue;
    if (id) inZone.set(p.id, id); else inZone.delete(p.id);
    if (area) areaSent.set(p.id, area); else areaSent.delete(p.id);
    send(p, "pknpc:zone", { id, area });
  }
}

// ---------------------------------------------------------------------
// v1.7.0 ซ่อนคนในเกมชั่วคราวเป็นรายคน (อีเวนต์ในห้องโถงของ Portkey_Props) · ผู้สั่งต้องต่ออายุเรื่อยๆ หายไปเกิน 10 วิ = เลิกซ่อนเอง
// ---------------------------------------------------------------------
const QUIET_MS = 10000;
const quiets = new Map();   // player.id -> หมดอายุเมื่อไหร่
function setQuiet(p, on) {
  if (!p) return false;
  const was = quiets.has(p.id);
  if (on) quiets.set(p.id, Date.now() + QUIET_MS); else quiets.delete(p.id);
  if (was !== !!on) send(p, "pknpc:quiet", { on: !!on });
  return true;
}
function checkQuiet() { const now = Date.now(); if (quiets.size) for (const p of all()) if (quiets.has(p.id) && quiets.get(p.id) < now) setQuiet(p, false); }

// ---------------------------------------------------------------------
// ส่งค่าให้ฝั่งผู้เล่น (ไม่ส่งพิกัดพื้นที่ย่อย: เซิร์ฟเป็นคนเช็กว่าใครอยู่เขตไหน)
// ---------------------------------------------------------------------
function clientCfg() {
  return {
    on: cfg.on,
    hide: GROUPS.filter(([k]) => !cfg.groups[k]).map(([, , t]) => t),
    areas: Object.fromEntries(AREAS.map(([k]) => [k, { ...cfg.areas[k] }])),
    zones: cfg.zones.map((z) => ({ id: z.id, on: z.on, d: z.d })),
  };
}
const pushTo = (p) => { const at = posOf(p); const area = at ? areaOfRegion(at.regionId) : null; if (area) areaSent.set(p.id, area); else areaSent.delete(p.id); send(p, "pknpc:cfg", { cfg: clientCfg(), zone: inZone.get(p.id) || null, area, ...(quiets.has(p.id) ? { quiet: true } : {}) }); };
const pushAll = () => { for (const p of all()) pushTo(p); };

// ---------------------------------------------------------------------
// หน้า 🧑‍🎓 คนในเกม ในเมนู ADMIN
// ---------------------------------------------------------------------
const PERMS = [["npcManage", "ตั้งค่าคนในเกม (เปิด/ปิด พื้นที่ ความหนาแน่น กลุ่มคน)"]];
const err = (e) => ({ error: e });
const refreshAdmin = () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
function changed(a, what) { save(); pushAll(); refreshAdmin(); log("npc", a, null, what); }
function pageState(p) {
  if (!can(p, "npcManage")) return null;
  const me = posOf(p);
  const players = all();
  return {
    version: VERSION, on: cfg.on, myArea: where.get(p.id) || null, myZone: inZone.get(p.id) || null,
    groups: GROUPS.map(([k, label]) => ({ k, label, on: cfg.groups[k] })),
    areas: AREAS.map(([k, label, icon]) => ({ k, label, icon, on: cfg.areas[k].on, d: cfg.areas[k].d, here: players.filter((x) => where.get(x.id) === k && !inZone.has(x.id)).length })),
    zones: cfg.zones.map((z) => ({ id: z.id, name: z.name, r: z.r, on: z.on, d: z.d, here: players.filter((x) => inZone.get(x.id) === z.id).length,
      dist: me && z.areaId === me.areaId ? Math.round(Math.max(0, distCm(z, me) / 100 - z.r)) : null })),
  };
}
const findZone = (d) => cfg.zones.find((x) => x.id === d.id);
const ACTS = {
  master(a, d) {
    cfg.on = !!d.on; changed(a, { master: cfg.on });
    return cfg.on ? "เปิดคนในเกมแล้ว" : "ปิดคนในเกมทั้งเซิร์ฟแล้ว";
  },
  group(a, d) {
    const g = GROUPS.find(([k]) => k === d.k); if (!g) return err("ไม่รู้จักกลุ่มนี้");
    cfg.groups[g[0]] = !!d.on; changed(a, { group: g[0], on: cfg.groups[g[0]] });
    return `${cfg.groups[g[0]] ? "เปิด" : "ซ่อน"} ${g[1]} แล้ว`;
  },
  area(a, d) {
    const ar = AREAS.find(([k]) => k === d.k); if (!ar) return err("ไม่รู้จักพื้นที่นี้");
    const c = cfg.areas[ar[0]];
    if (d.on !== undefined) c.on = !!d.on;
    if (d.d !== undefined) c.d = pct(d.d, c.d);
    changed(a, { area: ar[0], on: c.on, d: c.d });
    return `${ar[1]}: ${c.on ? `เปิด ${c.d}%` : "ปิด"}`;
  },
  zoneAdd(a, d) {
    const at = posOf(a); if (!at) return err("อ่านตำแหน่งไม่ได้");
    const z = { id: newId(), name: clip(d.name, 30) || `พื้นที่ย่อย ${cfg.zones.length + 1}`, x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), areaId: at.areaId, r: num(d.r, 3, 500, 30), on: true, d: 0 };
    cfg.zones.push(z); checkZones(); changed(a, { zoneAdd: z.name, r: z.r });
    return `สร้าง "${z.name}" รัศมี ${z.r} ม. แล้ว (ตั้งต้น 0% แก้ได้)`;
  },
  zoneSet(a, d) {
    const z = findZone(d); if (!z) return err("ไม่พบพื้นที่ย่อย");
    if (d.name !== undefined) z.name = clip(d.name, 30) || z.name;
    if (d.r !== undefined) z.r = num(d.r, 3, 500, z.r);
    if (d.on !== undefined) z.on = !!d.on;
    if (d.d !== undefined) z.d = pct(d.d, z.d);
    if (d.here) { const at = posOf(a); if (!at) return err("อ่านตำแหน่งไม่ได้"); Object.assign(z, { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), areaId: at.areaId }); }
    checkZones(); changed(a, { zoneSet: z.name, r: z.r, on: z.on, d: z.d });
    return `${z.name}: ${z.on ? `เปิด ${z.d}%` : "ปิด"}`;
  },
  zoneDel(a, d) {
    const z = findZone(d); if (!z) return err("ไม่พบพื้นที่ย่อย");
    cfg.zones = cfg.zones.filter((x) => x !== z); checkZones(); changed(a, { zoneDel: z.name });
    return `ลบ "${z.name}" แล้ว`;
  },
  zoneGoto(a, d) {
    const z = findZone(d); if (!z) return err("ไม่พบพื้นที่ย่อย");
    try { a.teleport(z.x, z.y, z.z, { snapToGround: true }); } catch (e) { return err(`วาร์ปไม่ได้: ${e.message}`); }
    return null;
  },
};
let hostWarned = false;
function registerWithHost() {
  const api = host();
  if (!api) { if (!hostWarned) console.warn(`[${RES}] ${HOST} v1.9.0+ not found: admin page off`); hostWarned = true; return false; }
  hostWarned = false;
  try {
    api.registerPerms(RES, PERMS, "คนในเกม");
    api.registerPage({ id: PAGE_ID, name: "คนในเกม", resource: RES, script: `/${RES}/ui/admin-page.js?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`,
      show: (p) => can(p, "npcManage"), state: pageState,
      act(p, type, data) { if (!can(p, "npcManage")) return err("คุณไม่มีสิทธิ์"); const fn = ACTS[type]; return fn ? fn(p, data || {}) : null; } });
    api.registerPage({ id: MORPH_PAGE, name: "แปลงร่าง", resource: RES, script: `/${RES}/ui/morph-page.js?v=${VERSION}`, style: `/${RES}/ui/morph-page.css?v=${VERSION}`,
      show: isHead, state: morphState,
      act(p, type, data) { if (!isHead(p)) return err("เฉพาะ Head_Admin เท่านั้น"); const fn = MORPH_ACTS[type]; return fn ? fn(p, data || {}) : null; } });
    return true;
  } catch (e) { console.warn(`[${RES}] register with ${HOST}: ${e.message}`); return false; }
}

// ---------------------------------------------------------------------
// ฝั่งผู้เล่น
// ---------------------------------------------------------------------
Events.onClient("pknpc:hello", (p) => pushTo(p));
Events.onClient("pknpc:where", (p, raw) => { const d = parseD(raw); const m = clip(d.map, 20); if (m) where.set(p.id, m); else where.delete(p.id); });

// ---------------------------------------------------------------------
// /npccheck (ข้อความภาษาอังกฤษ: แชทในเกมไม่มีฟอนต์ไทย · ฝั่งผู้เล่นขึ้นสรุปภาษาไทยบนจอให้ด้วย)
// ---------------------------------------------------------------------
const checks = new Map();   // player.id -> timer รอคำตอบจาก client
function checkLines(p) {
  const at = posOf(p);
  const zi = cfg.zones.findIndex((z) => z.id === inZone.get(p.id));
  const z = zi >= 0 ? cfg.zones[zi] : null;
  const areas = AREAS.map(([k]) => `${k} ${cfg.areas[k].on ? `${cfg.areas[k].d}%` : "off"}`).join(", ");
  const hidden = GROUPS.filter(([k]) => !cfg.groups[k]).map(([k]) => k).join(", ") || "none";
  return [
    `Portkey_NPC v${VERSION} · master ${cfg.on ? "ON" : "OFF"} · admin page ${host() ? "OK" : "MISSING"}`,
    `Areas: ${areas} · hidden groups: ${hidden}`,
    `You: region ${(at && at.regionId) || "?"} → area ${(at && areaOfRegion(at.regionId)) || "from minimap"} · ${z ? `sub-zone #${zi + 1} (${z.on ? `${z.d}%` : "off"}, r ${z.r}m)` : `no sub-zone (${cfg.zones.length} set)`}${quiets.has(p.id) ? " · hidden by event" : ""}`,
  ];
}
Events.on("chatCommand", (p, message, command) => {
  if (String(command || "").toLowerCase() !== "npccheck") return;
  for (const l of checkLines(p)) chat(p, l);
  send(p, "pknpc:check", { zone: inZone.get(p.id) || null });
  clearTimeout(checks.get(p.id));
  checks.set(p.id, setTimeout(() => { checks.delete(p.id); chat(p, "Client: no answer (Portkey_NPC client script not running?)"); }, 4000));
});
Events.onClient("pknpc:state", (p, raw) => {
  const d = parseD(raw);
  if (!checks.has(p.id)) return;
  clearTimeout(checks.get(p.id)); checks.delete(p.id);
  const yn = (v) => (v === true ? "ON" : v === false ? "OFF" : "?");
  const names = (Array.isArray(d.near) ? d.near : []).slice(0, 6).map((n) => `${clip(n.name, 40)}(${clip(n.type, 20)})`).join(", ");
  chat(p, `Client: crowd API ${d.api ? "OK" : "MISSING"} · area ${clip(d.map, 20) || "?"} (${clip(d.src, 12) || "?"}) · crowd ${yn(d.ambient)} · density ${d.density == null ? "?" : `${Math.round(d.density * 100)}%`} · hidden types: ${(Array.isArray(d.types) ? d.types.map((t) => clip(t, 20)).join(", ") : "") || "none"}`);
  if (Array.isArray(d.bad) && d.bad.length) chat(p, `Client: game refused hide types: ${d.bad.map((t) => clip(t, 20)).join(", ")}`);
  if (d.drops !== undefined) {
    const w = d.why && typeof d.why === "object" ? ["crowd", "density", "hidden"].filter((k) => Number(d.why[k]) > 0).map((k) => `${k} ${Number(d.why[k])}`).join(", ") : "";
    chat(p, `Dropped and set again: ${Number(d.drops) || 0} times${w ? ` (${w})` : ""} · asked server ${Number(d.hellos) || 0} times`);
  }
  chat(p, `Nearby 20m: ${Number(d.nearCount) || 0} NPC${names ? ` · ${names}` : ""}`);
});

// ---------------------------------------------------------------------
// 🎭 แปลงร่าง (v1.1.0) · เฉพาะ Head_Admin
// - player.setTransmog(id) = ทุกคนเห็นผู้เล่นเป็นตัวละครของเกม · "" = คืนร่างเดิม
// - เก็บกับตัวละครที่ hmp-core (คีย์ "transmog" เดียวกับ hmp-characters ซึ่งใส่ร่างให้เองตอนโหลดตัวละคร)
// - รายชื่อ: ตัวละครคนจาก hmp-characters + ตัวพิเศษที่รู้จัก + ชื่อ NPC ที่ผู้เล่นเจอรอบตัว (เก็บเพิ่มเอง)
//   ทุกชื่อเช็กกับเกมด้วย Character.isAllowed ตัวที่ใช้ไม่ได้ไม่ขึ้น
// ---------------------------------------------------------------------
const MORPH_PAGE = "morph";
const MORPH_FILE = path.join(DATA_DIR, "morphs.json");
const range = (pre, n) => Array.from({ length: n }, (_, i) => `${pre}${i + 1}`);
// หมวด: [key, ชื่อไทย, ไอคอน]
const MORPH_CATS = [
  ["prof", "ศาสตราจารย์ / ผู้ใหญ่ในปราสาท", "🎓"],
  ["student", "นักเรียน", "🧑‍🎓"],
  ["town", "ชาวบ้าน / คนขายของ", "🏘️"],
  ["ghost", "ผี", "👻"],
  ["creature", "เอลฟ์ / ก็อบลิน / ตัวพิเศษ", "🧝"],
  ["other", "อื่น ๆ (เจอในเกม)", "✨"],
];
// ตัวละครคน (ตรงกับรายชื่อของ hmp-characters) แบ่งหมวดตามกลุ่มในเกม
const HUMAN_PROF = ["HectorFawley", "AbrahamRonen", "AesopSharp", "BaiHowin", "ChiyoKogawa", "DinahHecat", "EleazarFig", "GeorgeOsric", "MatildaWeasley", "MirabelGarlick",
  "MudiwaOnai", "PhineasBlack", "PhineasBlack_NoGloves_Look", "SatyavatiShah", "AgnesScriven", "GladwinMoon", "NoreenBlainey", "RuthSinger", "T2AuthorityFemale1", "T2AuthorityFemale2",
  "T2AuthorityMale1", "T2AuthorityMale2", "AnneThisbe", "CarriageDriver", "IgnatiaFlooTravel", "IsidoraBrother", "IsidoraMorganachFather", "NiamhFitzgerald"];
const HUMAN_STUDENT = ["PensieveStudent", "StudentVictim", "GenericGryffindorPrefectBoy", "GenericGryffindorPrefectGirl", "GenericHufflepuffPrefectBoy", "GenericHufflepuffPrefectGirl",
  "GenericRavenclawPrefectBoy", "GenericRavenclawPrefectGirl", "GenericSlytherinPrefectBoy", "GenericSlytherinPrefectGirl", "AesopSharpTeen", "AdelaideOakes", "AmitKakkar", "AndrewLarson",
  "AnneSallow", "ArthurSiggs", "AstoriaCrickett", "BennyStokes", "Bully1", "Bully2", "CharlotteMorrison", "ConstanceDagworth", "CressidaBlume", "DuncanHobhouse", "EricNorthcott",
  "EvangelineBardsley", "EverettClopton", "FrancisDoyle", "GarrethWeasley", "GertrudeWigley", "GraceWaldegrave", "HectorWeasley", "HerbertFleming", "HildaLoddington", "ImeldaReyes",
  "LawrenceDavies", "LeanderPrewett", "LenoraAbbott", "LucanBrattleby", "MahendraKapoor", "NatsaiOnai", "NellieOggspire", "NeridaRoberts", "OminisGaunt", "OwenWynn", "PoppySweeting",
  "PriscillaWakefield", "SacharissaTugwood", "SamanthaDale", "SebastianSallow", "SophroniaFranklin", "VioletMcDowell", "ZenobiaNoke", "AgnesCoffey", "AlbieWeekes", "AugustusHill",
  "BernardNdiaye", "CalliopeSnelling", "ClaireBeaumont", "CliffordCromwell", "CrispinDunn", "EddieThistlewood", "EdgarAdley", "EwartMacquod", "FatimahLawang", "FlorenceGreen",
  "HermenegildaNavarro", "IndiraWolff", "JalalSehmi", "LeonaPeck", "LeopoldBabcocke", "PadraicHaggarty", "PriyaTreadwell", "RohanPrakash", "ThomasBrown", "TimothyTeasdale",
  ...range("T3StudentMale", 20), ...range("T3StudentFemale", 20), ...range("T3YoungStudentMale", 10), ...range("T3YoungStudentFemale", 10)];
const HUMAN_TOWN = ["AesopSharp_Young", "AgabusPhilbert", "AlexandraRicketts", "AlfredLawley", "AlmaHall", "AltheaTwiddle", "AnabelCalhoun", "ArchieBickle", "BettyBowditch", "CassandraMason",
  "CassiusWillardsey", "CillianHawksworth", "ClementineWillardsey", "DaisyAbril", "DorothyDencourt", "ErnieLark", "HansHoode", "HelenThistlewood", "HubertGray", "HyacinthOlivier",
  "IskoAbril", "JasperTrout", "JemimaCollins", "JohannaBickle", "LottieFeatherbottom", "MarianneMoffett", "NoraTreadwell", "OttoDibble", "PadraicHanks", "PatrickRedding", "PerditaStrix",
  "PiersPemberton", "RowlandOakes", "RunoCalhoun", "Sirona", "SolomonSallow", "ThaddeusTravers", "VENDORCauldronShop", "VENDORJokeShop", "VENDORMusicShop", "VENDORQuillShop",
  "VENDORSecondHandShop1", "VENDORTeaShop", "WigotSpitchwick", "GerboldOllivander", "PercivalPippin", "Arn", "Penny",
  ...range("T3TownspersonMale", 20), ...range("T3TownspersonFemale", 20), ...range("T3WorkerMale", 10), ...range("T3WorkerFemale", 10), ...range("T3YoungChildMale", 6), ...range("T3YoungChildFemale", 6)];
const SPECIAL_GHOST = ["NearlyHeadlessNick", "FatFriar", "BloodyBaron", "GreyLady", "CuthbertBinns", "Peeves", "HeadlessHunt", "RichardJackdaw", "Ghost_Gryffindor", ...range("T3GhostMale", 6), ...range("T3GhostFemale", 6)];
const SPECIAL_CREATURE = ["SortingHat", "Howler", "Deek", "Ruby", "Lodgok", "Ranrok", "Gnarlak",
  ...range("T3HouseElfMale", 6), ...range("T3HouseElfFemale", 6), ...range("T3GoblinMale", 8), ...range("T3GoblinFemale", 4), ...range("T3CentaurMale", 4), ...range("T3CentaurFemale", 4),
  ...range("T3Centaur", 4), ...range("T3HouseElf", 4), ...range("T3Goblin", 4)];
const MORPH_TH = {
  EleazarFig: "ศ.ฟิก", MatildaWeasley: "ศ.วีสลีย์ (รองครูใหญ่)", PhineasBlack: "ครูใหญ่แบล็ก", AesopSharp: "ศ.ชาร์ป", AbrahamRonen: "ศ.โรเนน", ChiyoKogawa: "ศ.โคงาวะ",
  DinahHecat: "ศ.เฮแคต", MirabelGarlick: "ศ.การ์ลิก", SatyavatiShah: "ศ.ชาห์", GeorgeOsric: "ศ.ออสริก", BaiHowin: "ศ.ฮาวิน", MudiwaOnai: "ศ.โอไน", CuthbertBinns: "ศ.บินส์ (ผี)",
  NoreenBlainey: "มาดามแบลนีย์ (ห้องพยาบาล)", SebastianSallow: "เซบาสเตียน แซลโลว์", OminisGaunt: "โอมินิส กอนต์", NatsaiOnai: "นัตไซ โอไน", PoppySweeting: "ป็อปปี้ สวีตติ้ง",
  GarrethWeasley: "แกเร็ธ วีสลีย์", AmitKakkar: "อมิต ทาคการ์", AnneSallow: "แอนน์ แซลโลว์", SolomonSallow: "โซโลมอน แซลโลว์", GerboldOllivander: "โอลลิแวนเดอร์", Sirona: "ซีโรนา (สามไม้กวาด)",
  NearlyHeadlessNick: "นิกหัวเกือบขาด", FatFriar: "นักบวชอ้วน", BloodyBaron: "บารอนเลือด", GreyLady: "สุภาพสตรีชุดเทา", Peeves: "พีฟส์", SortingHat: "หมวกคัดสรร", Howler: "จดหมายกัมปนาท",
  Deek: "ดีค (เอลฟ์)", Lodgok: "ลอดก็อก (ก็อบลิน)", Ranrok: "แรนร็อก (ก็อบลิน)", GenericGryffindorPrefectBoy: "พรีเฟ็คกริฟฟินดอร์ ชาย", GenericGryffindorPrefectGirl: "พรีเฟ็คกริฟฟินดอร์ หญิง",
  GenericHufflepuffPrefectBoy: "พรีเฟ็คฮัฟเฟิลพัฟ ชาย", GenericHufflepuffPrefectGirl: "พรีเฟ็คฮัฟเฟิลพัฟ หญิง", GenericRavenclawPrefectBoy: "พรีเฟ็คเรเวนคลอ ชาย",
  GenericRavenclawPrefectGirl: "พรีเฟ็คเรเวนคลอ หญิง", GenericSlytherinPrefectBoy: "พรีเฟ็คสลิธีริน ชาย", GenericSlytherinPrefectGirl: "พรีเฟ็คสลิธีริน หญิง",
};
const SEED_CAT = new Map();
for (const [cat, list] of [["prof", HUMAN_PROF], ["student", HUMAN_STUDENT], ["town", HUMAN_TOWN], ["ghost", SPECIAL_GHOST], ["creature", SPECIAL_CREATURE]]) for (const id of list) if (!SEED_CAT.has(id)) SEED_CAT.set(id, cat);
// หมวดของชื่อที่เจอในเกม: ดูจากชนิดที่เกมบอก แล้วค่อยดูจากชื่อ
function catOf(id, type) {
  if (SEED_CAT.has(id)) return SEED_CAT.get(id);
  const t = String(type || ""), s = `${id} ${t}`;
  if (/Ghost/i.test(s)) return "ghost";
  if (/Professor/i.test(t)) return "prof";
  if (/Student|Prefect/i.test(s)) return "student";
  if (/Townsperson|Worker|YoungChild|Vendor/i.test(s)) return "town";
  if (/Elf|Goblin|Centaur|Troll|Giant|Hat|Howler|Bust/i.test(s)) return "creature";
  return "other";
}
const MORPH_ID_RE = /^[A-Za-z][A-Za-z0-9_]{1,59}$/;
const morphStore = readJson(MORPH_FILE, {});
if (!morphStore.found || typeof morphStore.found !== "object") morphStore.found = {};   // id -> ชนิดที่เกมบอก (ชื่อที่ผู้เล่นเจอ)
for (const k of Object.keys(morphStore.found)) if (!MORPH_ID_RE.test(k)) delete morphStore.found[k];
if (!morphStore.fav || typeof morphStore.fav !== "object" || Array.isArray(morphStore.fav)) morphStore.fav = {};   // v1.10.0 บัญชีแอดมิน -> [id] · สัตว์ขึ้นต้นด้วย a:
const FAV_RE = /^(a:)?[A-Za-z][A-Za-z0-9_]{1,59}$/, FAV_MAX = 60, FAV_START = ["EleazarFig", "PhineasBlack", "MatildaWeasley", "NearlyHeadlessNick", "Deek", "Ranrok", "a:Owl", "a:GreyCat"];
const favKey = (p) => String(p.accountId || p.nickname || "");
const favOf = (p) => { const k = favKey(p), l = Object.prototype.hasOwnProperty.call(morphStore.fav, k) ? morphStore.fav[k] : null; return Array.isArray(l) ? l.filter((x) => FAV_RE.test(x)) : FAV_START.slice(); };
const morphBy = new Map();   // player.id -> "self" | "admin" ใครแปลงให้ (หลังเข้าเกมใหม่ไม่รู้แล้ว)
let morphSaveTimer = null;
function saveMorphsNow() { if (morphSaveTimer) { clearTimeout(morphSaveTimer); morphSaveTimer = null; } try { writeJson(MORPH_FILE, morphStore); } catch (e) { console.error(`[${RES}] save morphs: ${e.message}`); } }
function saveMorphs() { if (morphSaveTimer) return; morphSaveTimer = setTimeout(() => { morphSaveTimer = null; saveMorphsNow(); }, 2000); }
const hasIsAllowed = () => { try { return typeof Character !== "undefined" && Character && typeof Character.isAllowed === "function"; } catch { return false; } };
function allowed(id) { if (!hasIsAllowed()) return true; try { return !!Character.isAllowed(id); } catch { return false; } }
let morphList = [];        // [{ id, cat, th }] ที่เกมยอม
let morphRejected = 0;     // ชื่อที่เกมไม่ยอม (ไว้ดูใน /morphcheck)
function buildMorphs() {
  const seen = new Set(), list = [];
  let bad = 0;
  const add = (id, cat) => { if (seen.has(id)) return; seen.add(id); if (allowed(id)) list.push({ id, cat, th: MORPH_TH[id] || "" }); else bad++; };
  for (const [id, cat] of SEED_CAT) add(id, cat);
  for (const [id, type] of Object.entries(morphStore.found)) add(id, catOf(id, type));
  morphList = list; morphRejected = bad;
}
function core() { try { return typeof Imports === "object" && Imports && typeof Imports.get === "function" ? Imports.get("hmp-core") : null; } catch { return null; } }
function characterOf(p) { try { const c = core(); const ch = c && c.characters && c.characters.active(p); return ch && Number(ch.id) ? Number(ch.id) : null; } catch { return null; } }
const isHead = (p) => { try { const h = host(); return !!(h && typeof h.isHead === "function" && h.isHead(p)); } catch { return false; } };
const transmogOf = (p) => { try { return String((typeof p.getTransmog === "function" && p.getTransmog()) || ""); } catch { return ""; } };
const nameOf = (p) => { try { return charOf(p, String(p.nickname || p.name || `#${p.id}`)); } catch { return "?"; } };
// เก็บกับตัวละคร: คีย์ "transmog" ของ hmp-core (hmp-characters ใส่ร่างให้ตอนโหลดตัวละคร)
async function persistMorph(p, id) {
  const c = core(), cid = characterOf(p);
  if (!c || !c.metadata || !cid) return false;
  if (id) await c.metadata.setCharacter(cid, "transmog", id); else await c.metadata.deleteCharacter(cid, "transmog");
  return true;
}
function morph(actor, target, id) {
  if (typeof target.setTransmog !== "function") return err("เซิร์ฟนี้แปลงร่างไม่ได้ (ไม่มี setTransmog)");
  try { target.setTransmog(id); } catch (e) { return err(`แปลงร่างไม่ได้: ${e.message}`); }
  const label = id ? (MORPH_TH[id] || id) : "ร่างเดิม";
  const tell = (m, ok = true) => { try { host() && host().notify(actor, m, ok); } catch { /* ไม่เป็นไร */ } };
  Promise.resolve().then(() => persistMorph(target, id)).then((saved) => {
    if (!saved) tell(`${nameOf(target)} → ${label} แล้ว แต่ไม่ได้บันทึกกับตัวละคร (ไม่พบ hmp-core / ตัวละคร) ออกเกมแล้วร่างจะหาย`, false);
    try { host() && host().refreshPage(MORPH_PAGE); } catch { /* ไม่เป็นไร */ }
  }).catch((e) => { console.warn(`[${RES}] save transmog ${nameOf(target)}: ${e && e.message}`); tell(`บันทึกร่างของ ${nameOf(target)} ไม่ได้: ${e && e.message}`, false); });
  morphBy.delete(target.id);
  const how = target === actor ? "self" : "admin"; if (id) morphBy.set(target.id, how);
  log("morph", actor, target === actor ? null : target, id ? { transmog: id, name: label === id ? "" : label, how } : { back: true, how });
  if (target !== actor) { try { host() && host().notify(target, id ? `แอดมินแปลงร่างคุณเป็น ${label}` : "แอดมินคืนร่างเดิมให้คุณแล้ว"); } catch { /* ไม่เป็นไร */ } }
  return id ? `แปลง ${nameOf(target)} เป็น ${label} แล้ว` : `คืนร่างเดิมให้ ${nameOf(target)} แล้ว`;
}
// 🐸 กบแปลงร่าง (v1.5.0)
const forms = require(path.join(findResDir(), "server", "forms.js"))({
  RES, readJson, writeJson, file: path.join(DATA_DIR, "forms.json"), num, all, send, chat, log, err, posOf, host, apiOf, nameOf, subOf,
  refresh: () => { try { host() && host().refreshPage(MORPH_PAGE); } catch { /* ไม่เป็นไร */ } },
  WorldObject: typeof WorldObject !== "undefined" ? WorldObject : null,
  vec: (x, y, z) => (typeof Vector3 === "function" ? new Vector3(x, y, z) : { x, y, z }),
  turn: (yaw) => { const h = (yaw * Math.PI) / 360; return typeof Quaternion === "function" ? new Quaternion(Math.cos(h), 0, 0, Math.sin(h)) : { w: Math.cos(h), x: 0, y: 0, z: Math.sin(h) }; },
  PlayerClass: typeof Player !== "undefined" ? Player : null, Fx: typeof Fx !== "undefined" ? Fx : null, Audio: typeof Audio !== "undefined" ? Audio : null,
  setTimeout: (fn, ms) => setTimeout(fn, ms), now: () => Date.now(),
});
Events.on("playerDied", (p) => forms.back(p, "หมดสติ จึงกลับเป็นคน"));
Events.on("playerDowned", (p) => forms.back(p, "หมดสติ จึงกลับเป็นคน"));
Events.onClient("pknpc:ride", (p, raw) => forms.setRiding(p, parseD(raw).on === true));
Events.onClient("pknpc:attack", (p) => forms.attack(p));
Events.on("chatCommand", (p, message, command) => { if (String(command || "").toLowerCase() === "human") forms.human(p); });

function morphState(p) {
  if (!isHead(p)) return null;
  return {
    frog: forms.state(),
    version: VERSION, core: !!core(), api: typeof p.setTransmog === "function",
    cats: MORPH_CATS.map(([k, label, icon]) => ({ k, label, icon, n: morphList.filter((m) => m.cat === k).length })),
    list: morphList, fav: favOf(p),
    players: all().map((x) => ({ id: x.id, name: nameOf(x), sub: subOf(x), me: x === p, transmog: transmogOf(x), by: morphBy.get(x.id) || "", form: forms.formOf(x) })),
  };
}
const MORPH_ACTS = {
  set(a, d) {
    const t = all().find((x) => String(x.id) === String(d.target)); if (!t) return err("ไม่พบผู้เล่นนี้ (อาจออกไปแล้ว)");
    const id = String(d.id || "");
    if (!MORPH_ID_RE.test(id) || !morphList.some((m) => m.id === id)) return err("ไม่รู้จักตัวละครนี้");
    forms.back(t, "");   // เป็นสัตว์อยู่ = กลับเป็นคนก่อน
    return morph(a, t, id);
  },
  clear(a, d) {
    const t = all().find((x) => String(x.id) === String(d.target)); if (!t) return err("ไม่พบผู้เล่นนี้ (อาจออกไปแล้ว)");
    const was = forms.back(t, "");
    if (!was || transmogOf(t)) return morph(a, t, "");
    log("morph", a, t === a ? null : t, { back: true, how: t === a ? "self" : "admin" });
    if (t !== a) { try { host() && host().notify(t, "แอดมินคืนร่างเดิมให้คุณแล้ว"); } catch { /* ไม่เป็นไร */ } }
    return `คืนร่างเดิมให้ ${nameOf(t)} แล้ว`;
  },
  ...forms.acts,
  // v1.10.0 ดาว = เก็บไว้ใน "ใช้บ่อย" ของแอดมินคนนี้
  fav(a, d) {
    const id = String(d.id || ""), k = favKey(a); if (!FAV_RE.test(id) || !k) return err("ไม่รู้จักตัวนี้");
    const l = favOf(a), on = !l.includes(id); if (on && l.length >= FAV_MAX) return err(`เก็บได้สูงสุด ${FAV_MAX} ตัว`);
    morphStore.fav[k] = on ? [...l, id] : l.filter((x) => x !== id); saveMorphs(); return null;
  },
};
// ฝั่งผู้เล่นส่งชื่อ NPC ที่เจอรอบตัวมา: ชื่อใหม่ที่เกมยอม = เพิ่มในรายชื่อ
Events.onClient("pknpc:seen", (p, raw) => {
  const d = parseD(raw);
  let added = 0;
  for (const n of (Array.isArray(d.list) ? d.list : []).slice(0, 60)) {
    const id = String((n && n.name) || "");
    if (!MORPH_ID_RE.test(id) || SEED_CAT.has(id) || morphStore.found[id] !== undefined) continue;
    if (Object.keys(morphStore.found).length >= 2000) break;
    if (!allowed(id)) continue;
    morphStore.found[id] = clip(n.type, 30);
    added++;
  }
  if (added) { saveMorphs(); buildMorphs(); try { host() && host().refreshPage(MORPH_PAGE); } catch { /* ไม่เป็นไร */ } }
});
Events.on("chatCommand", (p, message, command) => {
  if (String(command || "").toLowerCase() !== "morphcheck") return;
  const t = transmogOf(p);
  chat(p, `Morph v${VERSION} · you are Head_Admin: ${isHead(p) ? "yes" : "no"} · setTransmog ${typeof p.setTransmog === "function" ? "OK" : "MISSING"} · hmp-core ${core() ? "OK" : "MISSING"}`);
  chat(p, `Your body: ${t || "own look"} · character id ${characterOf(p) || "?"} · list ${morphList.length} usable (${Object.keys(morphStore.found).length} found in game, ${morphRejected} refused)`);
  for (const l of forms.lines(p)) chat(p, l);
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
Events.on("playerDisconnected", (p) => { forms.left(p); morphBy.delete(p.id); quiets.delete(p.id); inZone.delete(p.id); areaSent.delete(p.id); where.delete(p.id); clearTimeout(checks.get(p.id)); checks.delete(p.id); });
let started = false, zoneTimer = null, formTimer = null, stepTimer = null;
function startUp() {
  if (started) return; started = true;
  if (!registerWithHost()) { let k = 0; const t = setInterval(() => { if (registerWithHost() || ++k > 30) clearInterval(t); }, 2000); }
  zoneTimer = setInterval(() => { checkZones(); checkQuiet(); }, 1000);
  buildMorphs();
  forms.start();
  formTimer = setInterval(forms.tick, 1000);
  stepTimer = setInterval(forms.step, forms.STEP_MS);   // โนมเดินตามผู้เล่น
  if (!forms.bagReady()) { let k = 0; const t = setInterval(() => { if (forms.registerBag() || ++k > 30) clearInterval(t); }, 2000); }
  pushAll();   // restart ตอนมีคนอยู่: ส่งค่าใหม่ให้เลย
  const on = AREAS.filter(([k]) => cfg.areas[k].on).map(([k]) => `${k} ${cfg.areas[k].d}%`).join(", ") || "none";
  console.log(`[${RES}] v${VERSION} ready · master ${cfg.on ? "ON" : "OFF"} · areas on: ${on} · ${cfg.zones.length} sub-zones · morph list ${morphList.length} (${morphRejected} refused${hasIsAllowed() ? "" : ", no Character.isAllowed"}) · data: ${DATA_DIR}`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) setTimeout(registerWithHost, 500);
  if (name === "Portkey_Bag") setTimeout(forms.registerBag, 500);
});
setTimeout(startUp, 2000);
Events.on("resourceStop", (name) => {
  if (name === "Portkey_Bag") forms.bagGone();
  if (name !== RES) return;
  clearInterval(zoneTimer); clearInterval(formTimer); clearInterval(stepTimer);
  forms.stop();
  saveNow(); saveMorphsNow();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  try { host() && host().unregisterPage(MORPH_PAGE); } catch { /* ไม่เป็นไร */ }
});

Exports.register("api", {
  version: VERSION,
  /** ค่าที่ผู้เล่นได้รับ (เปิดไหม · กลุ่มที่ซ่อน · พื้นที่ · พื้นที่ย่อย) */
  config: () => clientCfg(),
  /** v1.7.0 ซ่อนคนในเกมทั้งหมดบนเครื่องของผู้เล่นคนนี้ · เรียกซ้ำทุกไม่เกิน 10 วิเพื่อซ่อนต่อ · on = false เลิกซ่อน */
  quiet: (p, on) => setQuiet(p, !!on),
  /** พื้นที่ย่อยที่ผู้เล่นยืนอยู่ (id) หรือ null */
  zoneOf: (p) => inZone.get(p.id) || null,
  /** ตัวละครที่แปลงร่างได้ [{ id, cat, th }] */
  morphs: () => morphList.map((m) => ({ ...m })),
  /** v1.5.0 สัตว์ที่ผู้เล่นเป็นอยู่จากกบ { id, th, left (มิลลิวินาที) } หรือ null = เป็นคน */
  formOf: (p) => forms.formOf(p),
});
