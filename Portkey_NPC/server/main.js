// =====================================================================
// Portkey_NPC (ฝั่งเซิร์ฟเวอร์)  v1.0.1
// 🧑‍🎓 คนในเกม: นักเรียน ชาวบ้าน ศาสตราจารย์ ผี ของ Hogwarts Legacy เดินตามตารางของเกมเอง
// - ใช้ระบบ Crowds ของ ArcaneMP (World.setAmbientPopulation ฯลฯ ฝั่งผู้เล่น)
//   คนพวกนี้เกิดในเกมของผู้เล่นแต่ละคนแยกกัน ยืนข้างกันอาจเห็นคนละคน
// - เปิดเฉพาะพื้นที่: ปราสาท / ฮอกส์มี้ด / นอกเมือง แต่ละที่มีสวิตช์ + ความหนาแน่น 0-100%
// - 📍 พื้นที่ย่อย: สร้างตรงที่แอดมินยืน + รัศมี · ตั้งค่าแยก ชนะพื้นที่หลัก
// - เลือกกลุ่มคนที่จะให้มี (ตั้งต้นซ่อนคนขายของของเกม เพราะเรามีร้าน NPC เอง)
// - หน้า 🧑‍🎓 คนในเกม ในเมนู ADMIN (sixski-admin v1.9.0+) · /npccheck เช็กสถานะ
// ข้อมูลอยู่ที่ data/Portkey_NPC/config.json
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_NPC";
const VERSION = "1.0.1";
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
const pushTo = (p) => { const at = posOf(p); const area = at ? areaOfRegion(at.regionId) : null; if (area) areaSent.set(p.id, area); else areaSent.delete(p.id); send(p, "pknpc:cfg", { cfg: clientCfg(), zone: inZone.get(p.id) || null, area }); };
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
    `You: region ${(at && at.regionId) || "?"} → area ${(at && areaOfRegion(at.regionId)) || "from minimap"} · ${z ? `sub-zone #${zi + 1} (${z.on ? `${z.d}%` : "off"}, r ${z.r}m)` : `no sub-zone (${cfg.zones.length} set)`}`,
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
  chat(p, `Nearby 20m: ${Number(d.nearCount) || 0} NPC${names ? ` · ${names}` : ""}`);
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
Events.on("playerDisconnected", (p) => { inZone.delete(p.id); areaSent.delete(p.id); where.delete(p.id); clearTimeout(checks.get(p.id)); checks.delete(p.id); });
let started = false, zoneTimer = null;
function startUp() {
  if (started) return; started = true;
  if (!registerWithHost()) { let k = 0; const t = setInterval(() => { if (registerWithHost() || ++k > 30) clearInterval(t); }, 2000); }
  zoneTimer = setInterval(checkZones, 1000);
  pushAll();   // restart ตอนมีคนอยู่: ส่งค่าใหม่ให้เลย
  const on = AREAS.filter(([k]) => cfg.areas[k].on).map(([k]) => `${k} ${cfg.areas[k].d}%`).join(", ") || "none";
  console.log(`[${RES}] v${VERSION} ready · master ${cfg.on ? "ON" : "OFF"} · areas on: ${on} · ${cfg.zones.length} sub-zones · data: ${DATA_DIR}`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (!started) return;
  if (name === HOST) setTimeout(registerWithHost, 500);
});
setTimeout(startUp, 2000);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  clearInterval(zoneTimer);
  saveNow();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
});

Exports.register("api", {
  version: VERSION,
  /** ค่าที่ผู้เล่นได้รับ (เปิดไหม · กลุ่มที่ซ่อน · พื้นที่ · พื้นที่ย่อย) */
  config: () => clientCfg(),
  /** พื้นที่ย่อยที่ผู้เล่นยืนอยู่ (id) หรือ null */
  zoneOf: (p) => inZone.get(p.id) || null,
});
