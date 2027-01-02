// =====================================================================
// Portkey_Treasure (ฝั่งเซิร์ฟเวอร์)  v1.6.2 — 🗺️ ล่าสมบัติ
// - ซื้อแผนที่ที่ร้าน (Portkey_Shop) → คลิกขวาในกระเป๋า "เปิดแผนที่" → สุ่มจุดที่แอดมินตั้งไว้ 1 จุด
// - v1.6.2 รอยเท้าอ้อมกำแพง (ฝั่งผู้เล่น) · บอกเมื่อหีบอยู่คนละชั้น · แอดมินขยับ / หมุน / ลบหีบที่ยืนใกล้ (edits) · คูลดาวน์กดใช้แผนที่ (mapWaitMin)
// - v1.6.1 รอยเท้าตรงไปถึงหน้าหีบทั้ง 2 แผนที่ · เสียงนาฬิกาพกตามระยะ ยิ่งใกล้ยิ่งถี่ (clock*) · แจ้งเตือนกรอบเดียวกับหลอดเลือด ตามบ้าน
// - v1.6.0 เข็มทิศเป็นรอยเท้าเรืองแสงบนพื้น (เอาเส้นทอง หมุดบนแผนที่ใหญ่ และ /compassfx ออก) · สีรอยเท้าเลือกได้ในเมนู (stepColor)
// - v1.1.0 เข็มทิศเวทมนตร์ (แบบ Charmed Compass): กด V = ตัวละครเปิดหนังสือ รอยเท้าเดินนำไปทางหีบชั่วครู่
//   เซิร์ฟส่งจุดหีบเฉพาะตอนเปิดหนังสืออยู่ · เข้าใกล้ (scramble) หีบถึงโผล่
// - v1.4.0 เปิดหีบด้วยปุ่ม F ไม่ต้องใช้คาถา หีบวางบนพื้น (ตั้งต้น) · เมนูสลับกลับไปใช้คาถาได้ (openWith)
// - แบบใช้คาถา: ยืนใกล้หีบแล้วร่ายคาถาให้ตรงชนิด: น้ำแข็ง = Incendio · เงามืด = Lumos (Revelio ใช้แทนได้) · ลอย = Accio / Levioso
// - กับดัก (ตั้งต้น 12%): มิมิคงับ + มอนโผล่ (ชนะถึงได้ของ) · หีบต้องคำสาป = ควันพิษ (แก้ด้วยยาแก้พิษของ Portkey_Potion)
// - แผนที่หายาก = หีบ Epic / Legendary เฉพาะเคอร์ฟิว · เปิดแล้วส่งสัญญาณ ต้องหิ้วห่อสมบัติกลับเขตปลอดภัย
//   ล้ม / ออกเกม / วาร์ป = ห่อตกพื้น ใครกด F ก็เก็บได้
// - ออกเกมหรือเปลี่ยนตัวละครหลังเปิดแผนที่ = แผนที่หาย ภารกิจล้มเหลว
// - สถิติผูกกับตัวละคร (บัญชี + ชื่อตัวละคร) ไม่ใช่เลข id ที่เซิร์ฟแจก
// - แชท (อังกฤษ เพราะแชทเกมไม่มีฟอนต์ไทย): /treasurecheck · /tmap ใช้เข็มทิศ (เหมือนกด V)
// ข้อมูล: data\Portkey_Treasure\ (config.json, players.json)
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "Portkey_Treasure";
const VERSION = "1.13.1";

// ---------------------------------------------------------------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+ หน้า "ป้าย F"): ปุ่ม ชื่อป้าย ความสูง ระยะ มาจากตัวกลาง
// ครั้งแรกที่ลงทะเบียน ตัวกลางจำค่าเดิมของระบบนี้ไว้ · ไม่มี sixski-hud = ใช้ค่าเดิมและป้ายเดิม
// ---------------------------------------------------------------------
const FP_DEF = {
  "Portkey_Treasure.chest": () => ({ name: "ล่าสมบัติ · เปิดหีบ", key: "f", text: "เปิดหีบ", zCm: 90, rangeM: F_RANGE_M }),
  "Portkey_Treasure.drop": () => ({ name: "ล่าสมบัติ · เก็บห่อ", key: "f", text: "เก็บห่อสมบัติ", zCm: 60, rangeM: PICK_CM / 100 }),
};
const fpLive = {};   // id -> ค่าจากตัวกลาง
const fpOf = (id) => fpLive[id] || FP_DEF[id]();
function fpChanged() { dropSent.clear(); }   // ส่งระยะใหม่รอบถัดไป
const chestM = () => fpOf("Portkey_Treasure.chest").rangeM, pickCmNow = () => Math.round(fpOf("Portkey_Treasure.drop").rangeM * 100);
function fpJoin() {
  let f = null; try { const h = Exports.get("sixski-hud", "api"); f = h && h.fprompt; } catch { f = null; }
  if (!f || typeof f.register !== "function") return;
  for (const id of Object.keys(FP_DEF)) {
    try { const c = f.register(id, { ...FP_DEF[id](), res: RES, onChange: (v) => { fpLive[id] = v; fpChanged(id); } }); if (c) { fpLive[id] = c; fpChanged(id); } }
    catch (e) { console.error(`[${RES}] register F prompt ${id} failed: ${e && e.message}`); }
  }
}
setTimeout(fpJoin, 3000);
Events.on("resourceStart", (name) => { if (name === "sixski-hud") setTimeout(fpJoin, 1000); });
Events.on("resourceStop", (name) => { if (name === "sixski-hud") for (const id of Object.keys(fpLive)) { delete fpLive[id]; fpChanged(id); } });
const BAG = "Portkey_Bag", HOST = "sixski-admin";
const PAGE_ID = "treasure";
const CATEGORY = { id: "treasure", label: "ล่าสมบัติ", icon: "🗺️" };
const TICK_MS = 250;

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
const DATA_DIR = (typeof globalThis.__PKTR_DATA_DIR === "string" && globalThis.__PKTR_DATA_DIR) || path.join(path.resolve(findResDir(), "..", ".."), "data", RES);
const FILES = { config: path.join(DATA_DIR, "config.json"), players: path.join(DATA_DIR, "players.json") };
const unreadable = new Set(); // ไฟล์ที่อ่านไม่ออก: เก็บสำเนาไว้ก่อนเขียนทับ
function readJson(name) {
  const file = FILES[name];
  if (!fs.existsSync(file)) return null;
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); }
  catch (e) { unreadable.add(name); console.error(`[${RES}] read ${name}.json failed (a copy is kept as ${name}.json.bad): ${e.message}`); return null; }
}
function writeJson(name, v) {
  const file = FILES[name];
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (unreadable.delete(name)) fs.copyFileSync(file, `${file}.bad`);
  const t = `${file}.tmp`; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file);
}

// ---------------------------------------------------------------------
// ค่าตั้งต้น (แก้ในเมนูแอดมิน › 🗺️ ล่าสมบัติ)
// ---------------------------------------------------------------------
const TYPES = {
  normal: { item: "tmap_normal", label: "แผนที่สมบัติ", icon: "🗺️", grades: ["common", "rare"], desc: "เปิดแล้วกด V ใช้เข็มทิศหาหีบ · หีบ Common / Rare · ออกเกม = แผนที่หาย" },
  // v1.9.0 แผนที่กลาง: หีบ Rare หรือ Epic · เปิดได้ทุกเวลา ไม่ต้องหิ้วห่อหนี · ใช้จุดเดียวกับแผนที่ธรรมดา
  mid: { item: "tmap_mid", label: "แผนที่สมบัติชั้นดี", icon: "🧭", grades: ["rare", "epic"], desc: "เปิดแล้วกด V ใช้เข็มทิศหาหีบ · หีบ Rare / Epic · เปิดได้ทุกเวลา · ออกเกม = แผนที่หาย" },
  rare: { item: "tmap_rare", label: "แผนที่สมบัติหายาก", icon: "📜", grades: ["epic", "legendary"], desc: "หีบ Epic / Legendary · เปิดได้เฉพาะช่วงเคอร์ฟิว · ต้องหิ้วสมบัติหนีกลับเขตปลอดภัย" },
};
const GRADES = { common: "Common", rare: "Rare", epic: "Epic", legendary: "Legendary" };
const typeOfItem = (id) => Object.keys(TYPES).find((k) => TYPES[k].item === id) || null;
const typeOfGrade = (g) => Object.keys(TYPES).find((k) => TYPES[k].grades.includes(g));
// ชนิดหีบ: words = คำในชื่อคาถาที่เกมส่งมา · skills = รหัสคาถาใน Portkey_Skills (มีอย่างใดอย่างหนึ่งก็พอ)
const KINDS = {
  ice: { label: "หีบน้ำแข็ง", hint: "หีบถูกแช่แข็ง ใช้ไฟละลาย (Incendio)", words: ["incendio"], skills: ["incendio"], color: "#7fe3ff", up: 0 },
  shadow: { label: "หีบในเงามืด", hint: "หีบซ่อนในเงามืด ใช้แสงไล่เงา (Lumos)", words: ["lumos", "revelio"], skills: ["lumos", "revelio"], color: "#9a5cff", up: 0 },
  float: { label: "หีบลอย", hint: "หีบลอยอยู่สูง ดึงลงมา (Accio หรือ Levioso)", words: ["accio", "levioso", "wingardium"], skills: ["accio", "levioso", "wingardium"], color: "#ffd75e", up: 150 },
};
const PLAIN = { label: "หีบธรรมดา", hint: "", words: [], skills: [], color: "#ffd75e", up: 0 }; // เปิดด้วยปุ่ม F
const kindOf = (k) => KINDS[k] || PLAIN;
const F_RANGE_M = 3;
const SM = (dir, n) => `/Game/${dir}/${n}.${n}`;
const OBJ = "Environment/Objects/Interactables";
const CHEST = { common: "A", rare: "B", epic: "C", legendary: "D" };
const chestBody = (g) => SM(OBJ, `SM_Chest_RewardContainer_${CHEST[g]}`);
const chestLid = (g) => SM(OBJ, `SM_Chest_RewardContainer_${CHEST[g]}_Lid`);
const POUCH = SM("Gameplay/InventoryObjects/Loot/Meshes", "SM_Loot_Pouch_01");
const BEAM = "/Game/Gameplay/Blueprints/Universal/BP_LootDrop_Container.BP_LootDrop_Container_C";
const FX_DUST = SM("VFX/Niagara/Basic/Dust", "VFX_NS_Dust_Poof_Omni_Generic");
const FX_FLASH = SM("VFX/Particles/Magic/Apparition", "P_Apparition_In");
const BOOK_KEY = "pktr_book", BOOK = SM("Gameplay/InventoryObjects/QuestItems/Meshes", "SM_AncientMagicBook_Open"), BUNDLE_KEY = "pktr_bundle";
const MOBS = { common: "SpiderWoodlouse", rare: "SpiderVenomous", epic: "Inferius", legendary: "Troll_Forest" };

const DEFAULTS = {
  grades: {
    common: { weight: 75, min: 60, max: 120, items: [] }, rare: { weight: 25, min: 200, max: 350, items: [] },
    epic: { weight: 80, min: 700, max: 1100, items: [] }, legendary: { weight: 20, min: 1800, max: 2500, items: [] },
  },
  trapPct: 12, biteDmgPct: 25, poisonPct: 3, poisonSec: 30, poisonRangeM: 5,
  curfew: { from: 22, to: 5 },                    // ชั่วโมงในเกม
  scramble: { normal: 30, mid: 30, rare: 80 },             // ม. ใกล้แค่นี้หีบถึงโผล่
  trailSec: 6, rareWaitSec: 15,                   // รอยเท้าอยู่นาน · แผนที่หายากต้องรอก่อนกดใหม่ (นับจากตอนกด)
  mapWaitMin: { normal: 10, mid: 20, rare: 30 },   // นาทีที่ต้องรอก่อนกดใช้แผนที่ใบต่อไป (ต่อตัวละคร · 0 = ไม่ต้องรอ)
  midEpicPct: 40,                                 // v1.9.0 แผนที่กลาง: โอกาสได้หีบ Epic (ที่เหลือ = Rare)
  openRangeM: 6, alertRangeM: 150, minRunM: 100, bundleMin: 10, fightMin: 5,
  lid: { on: true, z: 0, fwd: 0, open: -75 },
  openWith: "f",                                  // f = กด F เปิดหีบ · spell = ร่ายคาถาให้ตรงชนิดหีบ
  clockOn: true, clockRangeM: 200, clockVol: 50,   // เสียงนาฬิกาตามระยะหีบ: เปิด/ปิด · เริ่มดังที่ (ม.) · ความดัง %
  stepColor: "#ffcd6e",                           // สีรอยเท้านำทาง
};
const num = (v, lo, hi, d) => { if (v === null || v === "" || typeof v === "boolean") return d; const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const int = (v, lo, hi, d) => Math.round(num(v, lo, hi, d));
const clip = (v, n) => String(v == null ? "" : v).replace(/[<>\r\n]/g, " ").trim().slice(0, n);
const isColor = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const ITEM_RX = /^[a-z0-9_]{2,40}$/;
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
function cleanSpot(s, i) {
  if (!s || ![s.x, s.y, s.z].every((v) => v !== null && Number.isFinite(Number(v)))) return null;
  return { id: /^[a-z0-9]{1,20}$/.test(String(s.id || "")) ? String(s.id) : `t${i + 1}`, name: clip(s.name, 30) || `จุดที่ ${i + 1}`, clue: clip(s.clue, 160),
    x: Math.round(+s.x), y: Math.round(+s.y), z: Math.round(+s.z), yaw: Math.round(num(s.yaw, -720, 720, 0)), areaId: clip(s.areaId, 60) || "Overland",
    type: s.type === "both" || TYPES[s.type] ? s.type : "both", kind: KINDS[s.kind] ? s.kind : "random", on: s.on !== false };
}
function cleanZone(z, i) {
  if (!z || ![z.x, z.y, z.z].every((v) => v !== null && Number.isFinite(Number(v)))) return null;
  return { id: /^[a-z0-9]{1,20}$/.test(String(z.id || "")) ? String(z.id) : `z${i + 1}`, name: clip(z.name, 30) || `เขตปลอดภัย ${i + 1}`, x: Math.round(+z.x), y: Math.round(+z.y), z: Math.round(+z.z), areaId: clip(z.areaId, 60) || "Overland", r: num(z.r, 3, 500, 30) };
}
function cleanGrade(g, d) {
  g = obj(g);
  const min = int(g.min, 0, 1e7, d.min), max = int(g.max, 0, 1e7, d.max);
  return { weight: num(g.weight, 0, 100, d.weight), min: Math.min(min, max), max: Math.max(min, max),
    items: (Array.isArray(g.items) ? g.items : []).filter((x) => x && ITEM_RX.test(String(x.id || ""))).slice(0, 20).map((x) => ({ id: String(x.id), n: int(x.n, 1, 999, 1), chance: num(x.chance, 0, 100, 10) })) };
}
function cleanConfig(c) {
  c = obj(c); const D = DEFAULTS, gr = obj(c.grades), cu = obj(c.curfew), sc = obj(c.scramble), li = obj(c.lid), mo = obj(c.mobs), mw = obj(c.mapWaitMin);
  const uniq = (l) => { const seen = new Set(); return l.filter((x) => x && !seen.has(x.id) && seen.add(x.id)); };
  return {
    spots: uniq((Array.isArray(c.spots) ? c.spots : []).map(cleanSpot)), zones: uniq((Array.isArray(c.zones) ? c.zones : []).map(cleanZone)),
    grades: Object.fromEntries(Object.keys(GRADES).map((g) => [g, cleanGrade(gr[g], D.grades[g])])),
    trapPct: num(c.trapPct, 0, 100, D.trapPct), biteDmgPct: num(c.biteDmgPct, 0, 90, D.biteDmgPct), poisonPct: num(c.poisonPct, 0, 50, D.poisonPct),
    poisonSec: int(c.poisonSec, 3, 300, D.poisonSec), poisonRangeM: num(c.poisonRangeM, 1, 30, D.poisonRangeM),
    curfew: { from: int(cu.from, 0, 23, D.curfew.from), to: int(cu.to, 0, 23, D.curfew.to) },
    scramble: { normal: int(sc.normal, 5, 300, D.scramble.normal), mid: int(sc.mid, 5, 300, D.scramble.mid), rare: int(sc.rare, 5, 300, D.scramble.rare) },
    midEpicPct: num(c.midEpicPct, 0, 100, D.midEpicPct),
    trailSec: int(c.trailSec, 3, 30, D.trailSec), rareWaitSec: int(c.rareWaitSec, 0, 300, D.rareWaitSec),
    mapWaitMin: { normal: int(mw.normal, 0, 10080, D.mapWaitMin.normal), mid: int(mw.mid, 0, 10080, D.mapWaitMin.mid), rare: int(mw.rare, 0, 10080, D.mapWaitMin.rare) },
    openRangeM: num(c.openRangeM, 2, 20, D.openRangeM), alertRangeM: int(c.alertRangeM, 0, 2000, D.alertRangeM), minRunM: int(c.minRunM, 0, 2000, D.minRunM),
    bundleMin: num(c.bundleMin, 1, 120, D.bundleMin), fightMin: num(c.fightMin, 1, 60, D.fightMin),
    lid: { on: li.on !== false, z: num(li.z, -200, 200, D.lid.z), fwd: num(li.fwd, -200, 200, D.lid.fwd), open: num(li.open, -180, 180, D.lid.open) },
    openWith: c.openWith === "spell" ? "spell" : "f",
    clockOn: c.clockOn !== false, clockRangeM: int(c.clockRangeM, 20, 1000, D.clockRangeM), clockVol: int(c.clockVol, 0, 100, D.clockVol),
    stepColor: isColor(c.stepColor) ? c.stepColor.toLowerCase() : D.stepColor,
    mobs: Object.fromEntries(Object.keys(GRADES).map((g) => [g, /^[A-Za-z0-9_]{2,60}$/.test(String(mo[g] || "")) ? String(mo[g]) : MOBS[g]])),
  };
}
const config = cleanConfig(readJson("config"));
const players = obj(readJson("players"));
const timers = {};
const dataOf = (n) => (n === "config" ? config : players);
const saveNow = (n) => { clearTimeout(timers[n]); timers[n] = null; try { writeJson(n, dataOf(n)); } catch (e) { console.error(`[${RES}] save ${n} failed: ${e.message}`); } };
function save(n) { if (!timers[n]) timers[n] = setTimeout(() => saveNow(n), 1000); }
if (!fs.existsSync(FILES.config)) save("config");

// ---------------------------------------------------------------------
// ตัวช่วย
// ---------------------------------------------------------------------
const warned = new Set();
function warnOnce(key, msg) { if (warned.has(key)) return; warned.add(key); console.error(`[${RES}] ${msg}`); }
const parse = (d) => { if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } } return obj(d); };
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch (e) { warnOnce(`emit:${ev}`, `send ${ev} failed: ${e && e.message}`); } }
const all = () => { try { return PlayerManager.getAll() || []; } catch (e) { warnOnce("getAll", `PlayerManager.getAll failed: ${e && e.message}`); return []; } };
const nameOf = (p) => { try { return String(p.nickname || p.name || p.id || "?"); } catch { return "?"; } };
const now = () => Date.now();
const charKey = (p) => { let a = ""; try { a = String(p.accountId || ""); } catch { /* ไม่มี */ } return `${a || "noacc"}|${nameOf(p)}`; };
function rec(p) {
  const k = charKey(p);
  const r = obj(players[k]);
  if (players[k] !== r) { players[k] = r; r.name = nameOf(p); }
  for (const f of ["opened", "failed", "delivered", "earned"]) r[f] = Number(r[f]) || 0;
  return r;
}
function posOf(p) {
  try {
    const l = typeof p.location === "function" ? p.location() : null;
    const s = l && l.position && Number.isFinite(Number(l.position.x)) ? l.position : l;
    if (s && Number.isFinite(Number(s.x))) return { x: +s.x, y: +s.y, z: +s.z || 0, yaw: Number(l.yaw) || 0, areaId: String(l.areaId || "Overland"), regionId: String(l.regionId || "") };
  } catch { /* ยังไม่พร้อม */ }
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z || 0, yaw: 0, areaId: "Overland", regionId: "" }; } catch { /* ไม่มี */ }
  return null;
}
const flat = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const sameArea = (a, b) => a.areaId === b.areaId;
const say = (p, text) => { try { p.sendChat(`[Treasure] ${text}`); } catch (e) { warnOnce("chat", `sendChat failed: ${e && e.message}`); } };
const notify = (p, msg, kind = "info") => send(p, "pktr:notify", { msg, kind, house: houseOf(p) });
/** บ้านของตัวละคร (ลายกรอบแจ้งเตือน เหมือนหลอดเลือดของ sixski-hud) */
const houseOf = (p) => { try { const a = apiOf("Portkey_Dormitory", "houseOf"); return a ? String(a.houseOf(p) || "") : ""; } catch { return ""; } };
const sound = (p, name) => send(p, "pktr:sound", { name });
const later = (fn, ms) => setTimeout(() => { try { fn(); } catch (e) { console.error(`[${RES}] timer failed: ${e && e.message}`); } }, ms);

// resource อื่น: ถามใหม่ทุกครั้ง (อีกฝั่งถูก restart ได้)
const apiOf = (res, fn) => { try { const a = Exports.get(res, "api"); return a && typeof a[fn] === "function" ? a : null; } catch { return null; } };
const bag = () => apiOf(BAG, "give"), host = () => apiOf(HOST, "can"), shopApi = () => apiOf("Portkey_Shop", "setShopItem");
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = host(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = host(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
const can = (p, perm) => { try { const h = host(); return !!(h && h.can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, d) => { try { const h = host(); if (h && typeof h.log === "function") h.log(type, a, null, d); } catch { /* ไม่เป็นไร */ } };
const currency = () => { try { return bag().currency() || "ซิกเกิ้ล"; } catch { return "ซิกเกิ้ล"; } };
const itemImg = (id) => { try { const p = (bag().items().find((x) => x.id === id) || {}).image || ""; return !p ? "" : /^(https?:|data:|fw:)/.test(p) ? p : `fw://resources/Portkey_Bag/ui/${String(p).replace(/^\/+/, "")}`; } catch { return ""; } }; // v1.7.0 รูปบนป้ายได้รับของ
const itemLabel = (id) => { try { return bag().itemLabel(id) || id; } catch { return id; } };
function questLoot(p, id, n) { try { const b = apiOf("Portkey_Book", "event"); if (b) b.event(p, "loot", { id, name: itemLabel(id), n }); } catch { /* ไม่มีสมุด */ } }
const isDown = (p) => {
  try { if (typeof p.isDead === "function" && p.isDead()) return true; } catch { /* ไม่มี */ }
  try { const h = apiOf("sixski-hud", "isDown"); return !!(h && h.isDown(p)); } catch { return false; }
};
function hpOf(p) {
  try { if (typeof Pvp !== "undefined" && Pvp && typeof Pvp.getVitals === "function") { const v = Pvp.getVitals(p.id); if (v && Number.isFinite(Number(v.hp)) && Number(v.max) > 0) return { cur: +v.hp, max: +v.max }; } } catch { /* ลองแบบอื่น */ }
  try { const h = Number(p.health), m = Number(p.maxHealth); if (Number.isFinite(h) && m > 0) return { cur: h, max: m }; } catch { /* ไม่มี */ }
  return null;
}
/** ลดเลือดเป็น % ของเลือดเต็ม (เหลืออย่างน้อย 1 กับดักไม่ฆ่าเอง) */
function hurt(p, pct) {
  const h = hpOf(p); if (!h || h.cur <= 1 || !(pct > 0) || isDown(p)) return false;
  try { p.setHealth(Math.max(1, Math.round(h.cur - (h.max * pct) / 100))); return true; } catch (e) { warnOnce("hurt", `setHealth failed: ${e && e.message}`); return false; }
}

// ---------------------------------------------------------------------
// เคอร์ฟิว (เวลาในเกมจาก sixski-admin · 1 วันในเกม = 120 นาทีจริง)
// ---------------------------------------------------------------------
const REAL_SEC_PER_GAME_MIN = 5;
function gameMinutes() { try { const h = apiOf(HOST, "gameMinutes"); const m = h ? h.gameMinutes() : null; return m === null || !Number.isFinite(Number(m)) ? null : Number(m); } catch { return null; } }
/** วินาทีจริงที่เหลือของเคอร์ฟิว · 0 = ไม่ใช่เคอร์ฟิว · null = อ่านเวลาไม่ได้ */
function curfewLeft() {
  const m = gameMinutes(); if (m === null) return null;
  const a = config.curfew.from * 60, b = config.curfew.to * 60, len = (b - a + 1440) % 1440 || 1440, at = (m - a + 1440) % 1440;
  return at < len ? Math.max(1, Math.round((len - at) * REAL_SEC_PER_GAME_MIN)) : 0;
}
const curfewText = () => `${String(config.curfew.from).padStart(2, "0")}:00-${String(config.curfew.to).padStart(2, "0")}:00`;

// ---------------------------------------------------------------------
// ของในโลก (โมเดล / ไฟ / เอฟเฟกต์)
// ---------------------------------------------------------------------
let seq = 0;
const apiStat = { obj: "not used yet", light: "not used yet", mob: "not used yet" };
const vec = (x, y, z) => { try { if (typeof Vector3 === "function") return new Vector3(x, y, z); } catch { /* ใช้แบบ object */ } return { x, y, z }; };
function objAdd(keys, model, at, extra) {
  if (typeof WorldObject === "undefined" || !WorldObject || typeof WorldObject.create !== "function") { apiStat.obj = "no WorldObject API"; return null; }
  const key = `${RES}-o-${++seq}`;
  try {
    const o = WorldObject.create(key, model, { x: at.x, y: at.y, z: at.z, yaw: at.yaw || 0, scale: 1, collision: false, streamRange: 15000, ...(extra || {}) });
    if (!o) { apiStat.obj = "create gave nothing"; return null; }
    try { if (at.areaId && at.areaId !== "Overland" && typeof o.setVirtualWorld === "function") o.setVirtualWorld(0, at.areaId); } catch { /* ไม่เป็นไร */ }
    keys.push(["o", key]); apiStat.obj = "ok"; return o;
  } catch (e) { apiStat.obj = `failed: ${e && e.message}`; warnOnce(`obj:${model}`, `model ${model}: ${e && e.message}`); return null; }
}
function lightAdd(keys, at, color, intensity, ttl) {
  if (typeof Light === "undefined" || !Light || typeof Light.create !== "function") { apiStat.light = "no Light API"; return; }
  const key = `${RES}-l-${++seq}`, base = { color, intensity, radius: 600, sourceRadius: 20, shadows: false, ttl, streamRange: 15000 }, pos = { x: at.x, y: at.y, z: at.z };
  try { Light.create(key, "point", { ...base, ...pos }); } catch { try { Light.create(key, "point", { ...base, position: pos }); } catch (e) { apiStat.light = `failed: ${e && e.message}`; return; } }
  keys.push(["l", key]); apiStat.light = "ok";
}
function clearKeys(keys) {
  for (const [k, key] of keys.splice(0)) { try { (k === "l" ? Light : WorldObject).destroy(key); } catch { /* ไม่มีแล้ว */ } }
}
function fxAt(model, at, ms = 3000) {
  if (typeof Fx === "undefined" || !Fx || typeof Fx.create !== "function") return;
  const key = `${RES}-fx-${++seq}`;
  try { Fx.create(key, model, { x: at.x, y: at.y, z: at.z, ttl: ms, streamRange: 15000 }); } catch (e) { warnOnce(`fx:${model}`, `effect ${model}: ${e && e.message}`); return; }
  later(() => { try { Fx.destroy(key); } catch { /* หมดเวลาเองแล้ว */ } }, ms + 500);
}

// ---------------------------------------------------------------------
// หีบ
// ---------------------------------------------------------------------
const chests = new Set(); // หีบทุกใบที่อยู่ในโลก
function chestAdd(spot, kind, grade, solid = true) {
  const K = kindOf(kind), yr = (spot.yaw * Math.PI) / 180, L = config.lid;
  const at = { x: spot.x, y: spot.y, z: spot.z - 95 + K.up, yaw: spot.yaw, areaId: spot.areaId };
  const c = { at, keys: [], lid: null, grade };
  objAdd(c.keys, chestBody(grade), at, { collision: solid });
  if (L.on) { c.lidAt = { ...at, x: at.x + Math.cos(yr) * L.fwd, y: at.y + Math.sin(yr) * L.fwd, z: at.z + L.z }; c.lid = objAdd(c.keys, chestLid(grade), c.lidAt); }
  lightAdd(c.keys, { x: at.x, y: at.y, z: at.z + 90 }, K.color, 500, 7200);
  chests.add(c);
  return c;
}
function chestOpen(c, ms) {
  if (c.lid) { try { c.lid.rotation = vec(config.lid.open, c.at.yaw, 0); } catch (e) { warnOnce("lid", `open lid failed: ${e && e.message}`); } }
  fxAt(FX_FLASH, { ...c.at, z: c.at.z + 60 });
  later(() => chestDel(c), ms);
}
function chestDel(c) { if (chests.delete(c)) clearKeys(c.keys); }

// ---------------------------------------------------------------------
// ภารกิจ (อยู่แค่ตอนออนไลน์ · ออกเกม = จบ)
// ---------------------------------------------------------------------
const hunts = new Map(); // player.id -> { key, p, type, spot, kind, grade, phase: hunt|fight, chest, mob, until, seed, trap, trailUntil, trailNext }
function hasSpell(p, kind) {
  const a = apiOf("Portkey_Skills", "has"); if (!a) return true;
  try { return KINDS[kind].skills.some((k) => a.has(p, "spell", k)); } catch (e) { warnOnce("skills", `Portkey_Skills.has failed: ${e && e.message}`); return true; }
}
const pickOne = (list) => list[Math.min(list.length - 1, Math.floor(Math.random() * list.length))];
function rollGrade(type) {
  if (type === "mid") return Math.random() * 100 < config.midEpicPct ? "epic" : "rare";
  const list = TYPES[type].grades, sum = list.reduce((s, g) => s + config.grades[g].weight, 0);
  let r = Math.random() * sum;
  for (const g of list) { r -= config.grades[g].weight; if (r < 0) return g; }
  return list[0];
}
/** จุดที่เล่นได้ตอนนี้ของแผนที่แบบนี้: เปิดอยู่ · ไม่มีใครล่าอยู่ · มีคาถาที่เปิดหีบได้ */
function freeSpots(p, type) {
  const busy = new Set([...hunts.values()].map((h) => h.spot.id));
  const on = config.spots.filter((s) => s.on && (s.type === "both" || s.type === type || (type === "mid" && s.type === "normal")));
  const free = on.filter((s) => !busy.has(s.id));
  return { on, free, able: config.openWith === "f" ? free : free.filter((s) => (s.kind === "random" ? Object.keys(KINDS).some((k) => hasSpell(p, k)) : hasSpell(p, s.kind))) };
}
function startHunt(p, type, spot, trap) {
  const able = Object.keys(KINDS).filter((k) => hasSpell(p, k));
  const kind = config.openWith === "f" ? "plain" : spot.kind !== "random" ? spot.kind : pickOne(able.length ? able : Object.keys(KINDS));
  const h = { key: charKey(p), p, type, spot: { ...spot }, kind, grade: rollGrade(type), phase: "hunt", chest: null, mob: null, until: 0, trailUntil: 0, trailNext: 0, seed: Math.random() * 1000, trap: trap || "", lastNav: "", castAt: 0, clock: "-1" };
  hunts.set(p.id, h);
  pushState(p);
  compass(p);
  return h;
}
/** คูลดาวน์: อีกกี่มิลลิวินาทีถึงกดใช้แผนที่แบบนี้ได้ (นับจากตอนกดใช้ใบก่อน) */
function mapWait(p, type) {
  const all = config.mapWaitMin[type] * 60000, at = Number(obj(rec(p).used)[type]);
  return at > 0 && all > 0 ? Math.min(all, Math.max(0, at + all - now())) : 0;
}
function openMap(p, type) {
  const T = TYPES[type], B = bag();
  const wait = mapWait(p, type);
  if (!B) return notify(p, "กระเป๋าใช้งานไม่ได้ โปรดแจ้งแอดมิน", "bad");
  if (hunts.has(p.id)) return notify(p, "คุณกำลังตามแผนที่ใบอื่นอยู่", "bad");
  if (carries.has(p.id)) return notify(p, "นำห่อสมบัติกลับเขตปลอดภัยก่อน", "bad");
  if (isDown(p)) return notify(p, "คุณหมดสติอยู่ กางแผนที่ไม่ได้", "bad");
  if (wait > 0) return notify(p, `แผนที่ยังหลับใหล อีก ${wait >= 60000 ? `${Math.ceil(wait / 60000)} นาที` : `${Math.ceil(wait / 1000)} วินาที`}`, "bad");
  if (type === "rare") {
    const left = curfewLeft();
    if (left === null) return notify(p, "อ่านเวลาไม่ได้ โปรดแจ้งแอดมิน", "bad");
    if (!left) return notify(p, `แผนที่หายากเผยตัวเฉพาะเคอร์ฟิว ${curfewText()}`, "bad");
  }
  const S = freeSpots(p, type);
  if (!S.on.length) return notify(p, "ยังไม่มีสมบัติซ่อนอยู่ โปรดแจ้งแอดมิน", "bad");
  if (!S.free.length) return notify(p, "สมบัติทุกแห่งมีผู้ตามล่าอยู่ ลองใหม่อีกสักครู่", "bad");
  if (!S.able.length) return notify(p, "ต้องเรียน Incendio, Lumos, Accio หรือ Levioso ก่อน", "bad");
  if (!B.take(p, T.item, 1)) return notify(p, "ไม่มีแผนที่สมบัติในกระเป๋า", "bad");
  const R = rec(p), fresh = S.able.filter((s) => s.id !== R.lastSpot);
  const spot = pickOne(fresh.length ? fresh : S.able);
  R.lastSpot = spot.id; R.used = { ...obj(R.used), [type]: now() }; save("players");
  startHunt(p, type, spot);
  closeBag(p);
  log("treasureOpen", p, { map: type, spot: spot.name });
  notify(p, "กางแผนที่แล้ว จงตามรอยเท้าไป · กด V เรียกรอยเท้า", "good");
}
const closeBag = (p) => { try { const B = bag(); if (B && typeof B.closeBag === "function") B.closeBag(p); } catch { /* ไม่เป็นไร */ } };
function propOff(p, key) { for (const m of ["clearProp", "unequipProp", "removeProp"]) { try { if (typeof p[m] === "function") { p[m](key); return; } } catch { /* ลองอันถัดไป */ } } }
function propOn(p, model, key, socket) { try { if (typeof p.equipProp === "function") p.equipProp(model, { key, socket, offset: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, scale: 1 } }); } catch (e) { warnOnce(`prop:${key}`, `equipProp ${key} failed: ${e && e.message}`); } }
/** เข็มทิศเวทมนตร์: เปิดหนังสือ + รอยเท้านำทาง trailSec วินาที · riding = ขี่อยู่ (มีแต่รอยเท้า ไม่หยิบหนังสือ) */
function compass(p, riding) {
  const h = hunts.get(p.id), t = now();
  if (!h || h.phase !== "hunt" || isDown(p) || t < h.trailUntil) return false;
  if (t < h.trailNext) { notify(p, `เข็มทิศกำลังรวบรวมเวทมนตร์ อีก ${Math.ceil((h.trailNext - t) / 1000)} วินาที`, "bad"); return false; }
  const at = posOf(p); if (!at) return false;
  if (!sameArea(at, h.spot)) { notify(p, "สมบัติไม่ได้อยู่ในบริเวณนี้ ลองเข้าหรือออกจากอาคาร", "bad"); return false; }
  const ms = config.trailSec * 1000;
  h.trailUntil = t + ms; h.trailNext = t + Math.max(ms, h.type === "rare" ? config.rareWaitSec * 1000 : 0); h.lastNav = "";
  if (!riding) { propOn(p, BOOK, BOOK_KEY, "SKT_LeftHandSocket"); later(() => { if (now() >= h.trailUntil) propOff(p, BOOK_KEY); }, ms); }
  send(p, "pktr:compass", { ms, book: !riding, c: config.stepColor, goal: { x: h.spot.x, y: h.spot.y, z: h.spot.z } });
  return true;
}
function endHunt(p, h, keepChest) {
  if (hunts.get(p.id) === h) hunts.delete(p.id);
  if (h.trailUntil > now()) { h.trailUntil = 0; propOff(p, BOOK_KEY); send(p, "pktr:compass", { ms: 0 }); }
  clockTo(p, h, null);
  if (h.mob) mobGone(h);
  if (h.chest && !keepChest) chestDel(h.chest);
  pushState(p);
}
function failHunt(p, h, why) {
  const r = obj(players[h.key]); players[h.key] = r; r.failed = (Number(r.failed) || 0) + 1; save("players");
  endHunt(p, h);
  log("treasureFail", p, { spot: h.spot.name, why });
  notify(p, `การล่าสมบัติล้มเหลว · ${why}`, "bad");
}

// ---------------------------------------------------------------------
// ร่ายคาถาใส่หีบ → กับดัก → รางวัล
// ---------------------------------------------------------------------
const seenSpells = [];
const watchers = new Map(); // player.id -> เวลาที่เลิกบอกชื่อคาถาในแชท (/treasurecheck)
const nearChest = (h, at, m, up = 600) => !!(h.chest && at && sameArea(at, h.spot) && flat(at, h.spot) <= m * 100 && Math.abs(at.z - h.spot.z) < up);
function onCast(p, raw) {
  const spell = clip(raw, 80); if (!spell) return;
  if (!seenSpells.includes(spell)) { seenSpells.push(spell); if (seenSpells.length > 40) seenSpells.shift(); }
  if ((watchers.get(p.id) || 0) > now()) say(p, `Spell seen: ${spell}`);
  const h = hunts.get(p.id);
  if (!h || h.phase !== "hunt" || now() - h.castAt < 400 || isDown(p)) return;
  if (!nearChest(h, posOf(p), config.openRangeM)) return;
  h.castAt = now();
  const s = spell.toLowerCase(), hit = Object.keys(KINDS).filter((k) => KINDS[k].words.some((w) => s.includes(w)));
  if (hit.includes(h.kind)) return openChest(p, h);
  if (hit.length && h.kind !== "plain") { sound(p, "wrong"); notify(p, `คาถานี้ไม่ได้ผล · ${KINDS[h.kind].hint}`, "bad"); }
}
/** กด F ที่หีบ (แบบไม่ใช้คาถา) */
function onOpen(p) {
  const h = hunts.get(p.id);
  if (!h || h.phase !== "hunt" || h.kind !== "plain" || isDown(p) || !nearChest(h, posOf(p), chestM(), FLOOR_CM)) return;
  openChest(p, h);
}
function openChest(p, h) {
  if (h.type === "rare") alertAround(p, h);
  if (h.kind === "float") { fxAt(FX_DUST, h.chest.at); }
  const trap = h.trap || (Math.random() * 100 < config.trapPct ? (Math.random() < 0.5 ? "mimic" : "curse") : "none");
  log("treasureChest", p, { spot: h.spot.name, grade: h.grade, trap });
  if (trap === "mimic") return mimic(p, h);
  if (trap === "curse") curse(p, h);
  win(p, h);
}
function alertAround(p, h) {
  objAdd(h.chest.keys, BEAM, h.chest.at);
  const a = config.alertRangeM * 100;
  sound(p, "alarm");
  for (const o of all()) {
    if (o.id === p.id) continue;
    const at = posOf(o); if (!at || !sameArea(at, h.spot) || flat(at, h.spot) > a) continue;
    sound(o, "alarm"); notify(o, `มีผู้เปิดหีบ ${GRADES[h.grade]} ห่างจากคุณราว ${Math.max(10, Math.round(flat(at, h.spot) / 1000) * 10)} เมตร`, "warn");
  }
}
function mimic(p, h) {
  if (h.trailUntil > now()) { h.trailUntil = 0; propOff(p, BOOK_KEY); send(p, "pktr:compass", { ms: 0 }); }
  hurt(p, config.biteDmgPct);
  send(p, "pktr:bite", {}); sound(p, "bite");
  fxAt(FX_DUST, h.chest.at);
  const id = spawnMob(h);
  if (id === null) { notify(p, "มิมิคงับคุณแล้วหนีไป ทิ้งสมบัติไว้!", "warn"); return win(p, h); }
  h.phase = "fight"; clockTo(p, h, null); h.until = now() + config.fightMin * 60000; h.mob.id = id;
  notify(p, "มิมิค! ปราบสัตว์ร้ายที่เฝ้าสมบัติให้ได้", "bad");
  pushState(p);
}
function spawnMob(h) {
  if (typeof NPC === "undefined" || !NPC || typeof NPC.create !== "function") { apiStat.mob = "no NPC API"; return null; }
  const enemy = config.mobs[h.grade], yr = (h.spot.yaw * Math.PI) / 180;
  try {
    const n = NPC.create(enemy, { x: h.spot.x + Math.cos(yr) * 150, y: h.spot.y + Math.sin(yr) * 150, z: h.spot.z, yaw: h.spot.yaw, disposition: "hostile" });
    const id = n && [n.id, n.networkId, n.netId].find((v) => v !== undefined && v !== null && Number.isFinite(Number(v)));
    if (!n || id === undefined) { apiStat.mob = `${enemy}: no id`; if (n) { h.mob = { npc: n }; mobGone(h); } return null; }
    try { if (h.spot.areaId !== "Overland" && typeof n.setVirtualWorld === "function") n.setVirtualWorld(0, h.spot.areaId); } catch { /* ไม่เป็นไร */ }
    h.mob = { npc: n, id: Number(id) }; apiStat.mob = "ok"; return Number(id);
  } catch (e) { apiStat.mob = `${enemy}: ${e && e.message}`; warnOnce(`mob:${enemy}`, `spawn ${enemy} failed: ${e && e.message}`); return null; }
}
function mobGone(h) {
  const n = h.mob && h.mob.npc; h.mob = null;
  // ตัวที่ตายหรือหายแล้วห้ามสั่งลบ (เลข id อาจเป็นของมอนตัวใหม่)
  try { if (!n || ("alive" in n && n.alive === false) || ("disposition" in n && n.disposition === undefined)) return; } catch { return; }
  for (const m of ["destroy", "despawn", "remove"]) { try { if (typeof n[m] === "function") { n[m](); return; } } catch { /* ลองอันถัดไป */ } }
}
Events.on("npcDied", (npcId) => {
  for (const h of [...hunts.values()]) if (h.phase === "fight" && h.mob && h.mob.id === Number(npcId)) {
    h.mob = null;
    try { win(h.p, h); } catch (e) { console.error(`[${RES}] reward failed for ${nameOf(h.p)}: ${e && e.message}`); }
  }
});

// ---------------- คำสาป / พิษ ----------------
const poisons = new Map(); // player.id -> { until, next }
function curse(p, h) {
  fxAt(FX_DUST, { ...h.chest.at, z: h.chest.at.z + 50 }, 6000);
  for (const o of all()) {
    const at = posOf(o);
    if (o.id !== p.id && !(at && sameArea(at, h.spot) && flat(at, h.spot) <= config.poisonRangeM * 100)) continue;
    poisons.set(o.id, { until: now() + config.poisonSec * 1000, next: now() + 3000 });
    send(o, "pktr:poison", { sec: config.poisonSec });
    notify(o, "ควันพิษ! รีบดื่มยาแก้พิษ", "bad");
  }
}
function cure(p) { if (!poisons.delete(p.id)) return false; send(p, "pktr:poison", { sec: 0 }); notify(p, "พิษสลายไปแล้ว", "good"); return true; }

// ---------------- รางวัล ----------------
function rollReward(grade) {
  const G = config.grades[grade];
  return { money: G.min + Math.floor(Math.random() * (G.max - G.min + 1)), items: G.items.filter((x) => Math.random() * 100 < x.chance).map((x) => ({ id: x.id, n: x.n })) };
}
/** ใส่กระเป๋า · คืนของที่ใส่ไม่ได้ (null = ครบแล้ว) */
function giveReward(p, rw, why) {
  const B = bag(); if (!B) return rw;
  const got = [], cards = [], left = { money: 0, items: [] };
  if (rw.money > 0) {
    let r = null; try { r = B.addMoney(p, rw.money, why); } catch (e) { warnOnce("money", `addMoney failed: ${e && e.message}`); }
    if (r && r.ok !== false) { got.push(`${rw.money} ${currency()}`); cards.push({ label: currency(), qty: rw.money, money: true }); const R = rec(p); R.earned += rw.money; save("players"); } else left.money = rw.money;
  }
  for (const x of rw.items) {
    let r = null; try { r = B.give(p, x.id, x.n); } catch (e) { warnOnce(`give:${x.id}`, `give ${x.id} failed: ${e && e.message}`); }
    if (r && r.ok !== false) { got.push(`${itemLabel(x.id)} x${x.n}`); cards.push({ label: itemLabel(x.id), qty: x.n, img: itemImg(x.id) }); questLoot(p, x.id, x.n); } else left.items.push(x);
  }
  if (got.length) { send(p, "pktr:got", { list: got, items: cards }); sound(p, "coins"); log("treasureReward", p, { got: got.join(", ") }); }
  return left.money || left.items.length ? left : null;
}
function win(p, h) {
  const rw = rollReward(h.grade), R = rec(p);
  R.opened++; save("players");
  const chest = h.chest;
  endHunt(p, h, true);
  if (chest) chestOpen(chest, h.type === "rare" ? 60000 : 15000);
  if (h.type === "rare") {
    startCarry(p, { ...rw, grade: h.grade, from: { x: h.spot.x, y: h.spot.y, areaId: h.spot.areaId } });
    return notify(p, `พบสมบัติ ${GRADES[h.grade]}! นำกลับปราสาทหรือฮอกส์มี้ด`, "good");
  }
  const left = giveReward(p, rw, "ล่าสมบัติ");
  if (left) {
    const at = posOf(p) || h.spot;
    dropBundle(at, { ...left, grade: h.grade, owner: h.key });
    notify(p, "กระเป๋าเต็ม! ของที่เหลือวางอยู่บนพื้น กด F เก็บ", "bad");
  }
}

// ---------------------------------------------------------------------
// หิ้วห่อสมบัติหนี (หีบ Epic / Legendary)
// ---------------------------------------------------------------------
const carries = new Map(); // player.id -> { key, p, money, items, grade, from, last: { x, y, z, areaId, t }, told }
const bundles = new Map(); // id -> { id, x, y, z, areaId, money, items, grade, from, owner?, until, keys }
function startCarry(p, rw) {
  const old = carries.get(p.id), at = posOf(p);
  if (old) { old.money += rw.money; old.items.push(...rw.items); if (rw.grade === "legendary") old.grade = rw.grade; }
  else carries.set(p.id, { key: charKey(p), p, money: rw.money, items: rw.items.slice(), grade: rw.grade, from: rw.from, last: at ? { ...at, t: now() } : null, told: false });
  propOn(p, POUCH, BUNDLE_KEY, "SKT_LeftHandSocket");
  pushState(p);
}
function stopCarry(p) { carries.delete(p.id); propOff(p, BUNDLE_KEY); pushState(p); }
function dropCarry(p, why, at) {
  const c = carries.get(p.id); if (!c) return;
  const spot = at || c.last || posOf(p) || { x: c.from.x, y: c.from.y, z: 0, areaId: c.from.areaId };
  stopCarry(p);
  dropBundle(spot, { money: c.money, items: c.items, grade: c.grade, from: c.from });
  log("treasureDrop", p, { grade: c.grade, why });
  notify(p, `ห่อสมบัติหล่น · ${why}`, "bad");
}
function dropBundle(at, b) {
  const x = { ...b, id: ++seq, x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z - 95), areaId: at.areaId || "Overland", until: now() + config.bundleMin * 60000, keys: [] };
  objAdd(x.keys, POUCH, x, { scale: 1.5 }); objAdd(x.keys, BEAM, x);
  bundles.set(x.id, x);
  return x;
}
function bundleDel(x) { if (bundles.delete(x.id)) clearKeys(x.keys); }
const PICK_CM = 250;
const mineOk = (p, x) => !x.owner || x.owner === charKey(p);
function pick(p) {
  const at = posOf(p); if (!at || isDown(p)) return;
  const x = [...bundles.values()].filter((b) => sameArea(b, at) && mineOk(p, b) && flat(at, b) <= pickCmNow() + 50 && Math.abs(at.z - 95 - b.z) < 400).sort((a, b) => flat(at, a) - flat(at, b))[0];
  if (!x) return;
  if (x.owner) {
    const left = giveReward(p, x, "ล่าสมบัติ");
    if (!left) bundleDel(x); else { x.money = left.money; x.items = left.items; notify(p, "กระเป๋ายังเต็มอยู่", "bad"); }
  } else {
    if (hunts.has(p.id)) return notify(p, "กำลังล่าสมบัติอยู่ เก็บห่อนี้ไม่ได้", "bad");
    bundleDel(x);
    startCarry(p, x);
    log("treasurePick", p, { grade: x.grade });
    notify(p, `ได้ห่อสมบัติ ${GRADES[x.grade]}! นำกลับปราสาทหรือฮอกส์มี้ด`, "good");
  }
  pushDrops(p);
}
const inSafe = (at) => /^(HOG_|Hogwarts|HM_|Hogsmeade)/i.test(at.regionId) || config.zones.some((z) => sameArea(z, at) && flat(z, at) <= z.r * 100);
function carryTick(p, c, t) {
  if (c.key !== charKey(p)) return dropCarry(p, "เปลี่ยนตัวละคร");
  if (isDown(p)) return dropCarry(p, "คุณล้มลง");
  const at = posOf(p); if (!at) return;
  const L = c.last;
  if (L && sameArea(L, at)) {
    const d = flat(L, at) / 100, sec = Math.max(0.5, (t - L.t) / 1000);
    if (d > 100 && d / sec > 60) return dropCarry(p, "วาร์ปทั้งที่หิ้วห่ออยู่");
  }
  c.last = { ...at, t };
  if (!inSafe(at) || (sameArea(c.from, at) && flat(c.from, at) < config.minRunM * 100)) return;
  const left = giveReward(p, c, `ล่าสมบัติ ${GRADES[c.grade]}`);
  if (left) {
    c.money = left.money; c.items = left.items;
    if (!c.told) { c.told = true; notify(p, "ถึงเขตปลอดภัยแล้ว แต่กระเป๋าเต็ม", "bad"); }
    return;
  }
  rec(p).delivered++; save("players");
  stopCarry(p);
  log("treasureDeliver", p, { grade: c.grade });
  notify(p, `รอดมาได้! สมบัติ ${GRADES[c.grade]} เป็นของคุณ`, "good");
}

// ---------------------------------------------------------------------
// ส่งให้หน้าจอผู้เล่น
// ---------------------------------------------------------------------
function pushState(p) {
  const h = hunts.get(p.id), c = carries.get(p.id);
  send(p, "pktr:state", {
    house: houseOf(p),
    hunt: h ? { type: h.type, title: TYPES[h.type].label, clue: h.spot.clue, phase: h.phase, hint: h.chest ? kindOf(h.kind).hint : "", left: h.type === "rare" && h.phase === "hunt" ? curfewLeft() || 0 : 0 } : null,
    carry: c ? { grade: c.grade, label: GRADES[c.grade] } : null,
  });
}
const FLOOR_CM = 350; // ต่างระดับเกินนี้ = คนละชั้น
/** ทิศไปหาหีบ + ระยะคร่าว ๆ (แผนที่หายากไม่บอกระยะ จนกว่าหีบจะโผล่) */
function navOf(h, at) {
  if (!sameArea(at, h.spot)) return { mode: "area" };
  const d = flat(at, h.spot) / 100, b = (Math.atan2(h.spot.y - at.y, h.spot.x - at.x) * 180) / Math.PI;
  const dz = h.spot.z - at.z, floor = d <= 12 && Math.abs(dz) > FLOOR_CM ? (dz > 0 ? "up" : "down") : "";
  const far = floor || (h.chest || d <= config.scramble[h.type] ? "here" : h.type === "rare" ? "" : d > 500 ? "far" : d > 150 ? "mid" : "near");
  return { mode: "point", b: ((Math.round(b) % 360) + 360) % 360, far };
}
/** เสียงนาฬิกา: บอกระยะ (ม.) เฉพาะตอนเปลี่ยน · -1 = เงียบ */
function clockTo(p, h, at) {
  let d = -1;
  if (at && config.clockOn && config.clockVol > 0 && h.phase === "hunt" && sameArea(at, h.spot)) { const dz = Math.abs(h.spot.z - at.z); d = Math.round(Math.hypot(flat(at, h.spot), dz > FLOOR_CM ? dz * 4 : 0) / 100); /* คนละชั้น = ไม่ถี่สุด */ if (d > config.clockRangeM) d = -1; else if (d > 40) d = Math.round(d / 4) * 4; }
  const k = d < 0 ? "-1" : `${d}|${config.clockVol}`;
  if (k === h.clock) return;
  h.clock = k; send(p, "pktr:clock", { d, vol: config.clockVol });
}
function huntTick(p, h, t, slow) {
  if (h.key !== charKey(p)) return failHunt(p, h, "เปลี่ยนตัวละคร");
  const at = posOf(p); if (!at) return;
  if (h.phase === "fight") {
    if (isDown(p)) return failHunt(p, h, "แพ้มิมิค");
    if (t > h.until) return failHunt(p, h, "จัดการมิมิคไม่ทันเวลา");
    if (slow && h.mob) { let gone = false; try { gone = "alive" in h.mob.npc && h.mob.npc.alive === false; } catch { gone = false; } if (gone) { h.mob = null; win(p, h); } }
    return;
  }
  if (slow && h.type === "rare" && !h.test && curfewLeft() === 0) return failHunt(p, h, "เช้าแล้ว หีบกลางคืนหายไป");
  if (!h.chest && sameArea(at, h.spot) && flat(at, h.spot) <= config.scramble[h.type] * 100) { h.chest = chestAdd(h.spot, h.kind, h.grade); sound(p, "near"); notify(p, "สมบัติซ่อนอยู่ใกล้ๆ นี้ มองหาหีบเรืองแสง", "good"); pushState(p); }
  clockTo(p, h, at);
  const plain = h.kind === "plain", close = nearChest(h, at, plain ? chestM() : config.openRangeM, plain ? FLOOR_CM : 600);
  const nav = { ...(t < h.trailUntil ? navOf(h, at) : { mode: "off" }), close, ...(plain && close ? { f: { x: h.chest.at.x, y: h.chest.at.y, z: h.chest.at.z } } : {}) }, k = JSON.stringify(nav);
  if (k !== h.lastNav) { h.lastNav = k; send(p, "pktr:nav", nav); }
}
const dropSent = new Map();
function pushDrops(p) {
  const at = posOf(p);
  const list = at ? [...bundles.values()].filter((b) => sameArea(b, at) && mineOk(p, b) && flat(b, at) < 4000).map((b) => ({ id: b.id, x: b.x, y: b.y, z: b.z })) : [];
  const k = JSON.stringify(list);
  if ((dropSent.get(p.id) || "[]") === k) return;
  dropSent.set(p.id, k); send(p, "pktr:drops", { list, r: pickCmNow() });
}
let ticks = 0;
function tick() {
  const t = now(), slow = ticks++ % 4 === 0, list = all();
  for (const p of list) {
    try {
      const h = hunts.get(p.id); if (h) huntTick(p, h, t, slow);
      const v = poisons.get(p.id);
      if (v && t >= v.until) { poisons.delete(p.id); send(p, "pktr:poison", { sec: 0 }); }
      else if (v && t >= v.next) { v.next = t + 3000; hurt(p, config.poisonPct); }
      if (!slow) continue;
      const c = carries.get(p.id); if (c) carryTick(p, c, t);
      pushDrops(p);
    } catch (e) { warnOnce(`tick:${e && e.message}`, `tick failed for ${nameOf(p)}: ${e && e.stack}`); }
  }
  if (slow) editTick(t);
  if (slow) for (const b of [...bundles.values()]) if (t >= b.until) bundleDel(b);
}
const tickTimer = setInterval(tick, TICK_MS);

// ---------------------------------------------------------------------
// ออกเกม / ล้ม / เปลี่ยนตัวละคร
// ---------------------------------------------------------------------
function leave(p) {
  if (!p) return;
  const h = hunts.get(p.id); if (h) failHunt(p, h, "ออกจากเกม");
  if (carries.has(p.id)) dropCarry(p, "ออกจากเกม", carries.get(p.id).last);
  poisons.delete(p.id); dropSent.delete(p.id); watchers.delete(p.id); casts.delete(p.id); editEnd(p);
}
Events.on("playerDisconnect", leave);
Events.on("playerDisconnected", leave);
Events.on("hmp:character:unloading", (d) => leave(d && (d.player || (d.session && d.session.player))));
Events.on("playerDied", (p) => {
  if (!p) return;
  const h = hunts.get(p.id); if (h && h.phase === "fight") failHunt(p, h, "แพ้มิมิค");
  if (carries.has(p.id)) dropCarry(p, "คุณล้มลง", posOf(p));
  if (poisons.delete(p.id)) send(p, "pktr:poison", { sec: 0 });
});

// ---------------------------------------------------------------------
// จากฝั่งผู้เล่น (จำกัดความถี่ · เกิน = ไม่สนใจ ไม่นับเป็นโกง เพราะร่ายคาถารัว ๆ เป็นเรื่องปกติ)
// ---------------------------------------------------------------------
const casts = new Map(); // player.id -> { t, n }
function rateOk(p) { const t = now(), r = casts.get(p.id); if (!r || t - r.t > 5000) { casts.set(p.id, { t, n: 1 }); return true; } return ++r.n <= 40; }
function onClient(name, fn) { Events.onClient(name, (p, raw) => { try { if (rateOk(p)) fn(p, parse(raw)); } catch (e) { console.error(`[${RES}] ${name} failed for ${nameOf(p)}: ${e && e.message}`); } }); }
// v1.13.0 📍 จุดเล่นเสียง: แอดมินเลือกเสียงจากคลังเสียง (Portkey_Effects 3.7.0+) แทนเสียงเดิมได้
const SND_SLOTS = [["near", "ใกล้สมบัติ", "sparkle"], ["alarm", "เตือนภัย (กรี๊ด)", "scream"], ["wrong", "ผิด", "pop"], ["bite", "โดนกัด", "bite"], ["coins", "ได้เหรียญ", "chime"], ["tick", "นาฬิกาพก ติ๊ก", "tick"], ["tock", "นาฬิกาพก ต็อก", "tock"]]
  .map(([k, name, f]) => ({ k, name, def: `/${RES}/ui/sounds/${f}.mp3` }));
let sndMap = {}, sndJ = "{}";
function sndSlots() {
  const e = apiOf("Portkey_Effects", "soundSlots"); if (!e) return;
  let m = {}; try { m = e.soundSlots(RES, SND_SLOTS) || {}; } catch { return; }
  const j = JSON.stringify(m); if (j === sndJ) return;
  sndJ = j; sndMap = m; for (const p of all()) send(p, "pktr:snds", sndMap);
}
setInterval(sndSlots, 5000); setTimeout(sndSlots, 1500);
onClient("pktr:hello", (p) => { dropSent.delete(p.id); pushState(p); pushDrops(p); send(p, "pktr:snds", sndMap); const h = hunts.get(p.id); if (h) { h.lastNav = ""; h.clock = "-1"; } });
onClient("pktr:cast", (p, d) => onCast(p, d.spell));
onClient("pktr:pick", (p) => pick(p));
onClient("pktr:open", (p) => onOpen(p));
onClient("pktr:compass", (p, d) => compass(p, d.riding === true));
onClient("pktr:ground", (p, d) => {
  const e = edits.get(p.id); if (!e || !(e.ask > now()) || !can(p, "treasureAdmin")) return;
  e.ask = 0;
  const z = d.z === null || d.z === undefined ? NaN : Number(d.z), base = e.pos.z - 95;
  if (!Number.isFinite(z) || z > base + 250 || z < base - 3100) return notify(p, "หาพื้นใต้หีบไม่เจอ ใช้ปุ่มขึ้น / ลงแทน", "bad");
  e.pos.z = Math.round(z + 95); e.dirty = true; e.seen = now(); editDraw(e); refreshOne(p);
});
// ผลเช็กฝั่งเกม หลัง /treasurecheck
onClient("pktr:report", (p, d) => {
  if ((watchers.get(p.id) || 0) <= now()) return;
  const f = (v) => (v === true ? "OK" : "FAIL");
  say(p, `Compass on your PC: V key lock ${f(d.key)} - book anim ${f(d.clip)} - footprints ${f(d.screen)} - ground scan ${f(d.ground)}`);
  const c = (v) => int(v, 0, 999, 0);
  if (d.line) say(p, `Footprint test: ${c(d.line.seen)} of ${c(d.line.all)} on screen, ${c(d.line.dim)} behind walls - route ${{ game: "GAME PATH (goes around buildings)", own: "OWN PATH (searches a way around walls)", stuck: "BLOCKED (no way found in front of you)" }[String(d.line.route)] || "NOT READY"} - screen page ${f(d.line.page)}. Footprints show in front of you and the clock ticks faster for 5s. Not visible? Send a screenshot.`);
});

// ---------------------------------------------------------------------
// กระเป๋า: ไอเท็มแผนที่ + แผนที่ที่กำลังใช้ (ใช้เข็มทิศ / ทิ้ง)
// ---------------------------------------------------------------------
let bagSeen = null;
const VIRTUAL = {
  list(p) {
    const h = hunts.get(p.id); if (!h) return [];
    return [{ key: "map", label: `${TYPES[h.type].label} (กำลังใช้)`, icon: TYPES[h.type].icon, category: CATEGORY.id, desc: h.spot.clue || "กด V ใช้เข็มทิศหาหีบ", cmds: [{ key: "compass", name: "ใช้เข็มทิศ (V)" }, { key: "quit", name: "ทิ้งแผนที่" }] }];
  },
  run(p, key, cmd) {
    const h = hunts.get(p.id); if (!h) return false;
    if (cmd === "compass") { closeBag(p); compass(p); return true; }
    if (cmd === "quit") { failHunt(p, h, "ทิ้งแผนที่"); return true; }
    return false;
  },
};
function registerBag() {
  const B = bag(); if (!B) { bagSeen = null; return false; }
  if (bagSeen) return true;
  try {
    if (typeof B.ensureCategory === "function") B.ensureCategory(CATEGORY);
    // แอดมินแก้ชื่อ / รูปในเมนูกระเป๋าได้: สร้างครั้งแรกเท่านั้น
    for (const T of Object.values(TYPES)) B.ensureItem(T.item, { label: T.label, icon: T.icon, desc: T.desc, category: CATEGORY.id, maxStack: 10, weight: 1 });
    B.registerItemMenu(RES, { list: (p, id) => (typeOfItem(id) ? [{ key: "open", name: "เปิดแผนที่" }] : []), run: (p, id) => { const t = typeOfItem(id); if (t) openMap(p, t); } });
    if (typeof B.registerVirtualItems === "function") B.registerVirtualItems("treasure", VIRTUAL);
    bagSeen = B; return true;
  } catch (e) { warnOnce("bag", `register with ${BAG} failed: ${e && e.message}`); return false; }
}

// ---------------------------------------------------------------------
// แชท (อังกฤษ)
// ---------------------------------------------------------------------
function checkLines(p) {
  const at = posOf(p), h = hunts.get(p.id), R = rec(p), left = curfewLeft(), m = gameMinutes(), hp = hpOf(p);
  const near = at ? config.spots.filter((s) => sameArea(s, at)).map((s) => flat(s, at) / 100).sort((a, b) => a - b)[0] : undefined;
  return [
    `Portkey_Treasure v${VERSION} - character: ${nameOf(p)}`,
    `Bag: ${bag() ? (bagSeen ? "OK" : "found, not registered") : "FAIL"} - Shop: ${shopApi() ? "OK" : "FAIL"} - Admin: ${host() ? "OK" : "FAIL"} - Skills: ${apiOf("Portkey_Skills", "has") ? "OK" : "not running (all chests allowed)"}`,
    `Spots: ${config.spots.length} (${Object.keys(TYPES).map((k) => `${k} ${freeSpots(p, k).on.length}`).join(", ")})${can(p, "treasureAdmin") && near !== undefined ? ` - nearest ${Math.round(near)}m` : ""}`,
    `Game time: ${m === null ? "FAIL - cannot read" : `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`} - curfew ${curfewText()}: ${left ? `NOW, ${Math.ceil(left / 60)} min left` : "no"}`,
    `You: ${h ? `hunting (${h.type}, ${h.phase})` : "no map open"}${carries.has(p.id) ? " - CARRYING a bundle" : ""} - safe zone here: ${at && inSafe(at) ? "YES" : "NO"} (region ${(at && at.regionId) || "?"}, area ${(at && at.areaId) || "?"}) - HP ${hp ? `${Math.round(hp.cur)}/${Math.round(hp.max)}` : "FAIL"}`,
    `World: model ${apiStat.obj} - light ${apiStat.light} - mimic monster ${apiStat.mob}`,
    `Compass: footprints ${config.stepColor}, ${config.trailSec}s - Clock sound: ${config.clockOn ? `ON from ${config.clockRangeM}m, volume ${config.clockVol}%` : "OFF"} - House frame: ${houseOf(p) || "none"}`,
    `Map cooldown: ${Object.keys(TYPES).map((k) => { const w = mapWait(p, k); return `${k} ${config.mapWaitMin[k]} min (${w ? `ready in ${Math.ceil(w / 60000)} min` : "ready"})`; }).join(", ")}`,
    `Open chests with: ${config.openWith === "f" ? "F key (no spell)" : "spells"}`,
    `Stats: opened ${R.opened}, delivered ${R.delivered}, failed ${R.failed}, earned ${R.earned}`,
    "Spell test: cast any spell in the next 60s (try Lumos) and its name shows here.",
  ];
}
const COMMANDS = {
  treasurecheck(p) { for (const l of checkLines(p)) say(p, l); watchers.set(p.id, now() + 60000); send(p, "pktr:watch", { ms: 60000, c: config.stepColor, vol: config.clockOn ? config.clockVol : 0 }); },
  tmap(p) { if (!hunts.has(p.id)) say(p, "No map is open. Buy a treasure map and open it from your bag."); else compass(p); },
};
Events.on("chatCommand", (p, message, command, args) => {
  const k = String(command || "").toLowerCase().replace(/^\//, "");
  if (!Object.prototype.hasOwnProperty.call(COMMANDS, k)) return;
  const a = Array.isArray(args) && args.length ? args : String(message || "").trim().split(/\s+/).slice(1);
  try { COMMANDS[k](p, a); } catch (e) { console.error(`[${RES}] /${k} failed: ${e && e.message}`); say(p, `/${k} failed: ${e && e.message}`); }
});

// ---------------------------------------------------------------------
// หน้า 🗺️ ล่าสมบัติ ในเมนูแอดมิน
// ---------------------------------------------------------------------
const err = (m) => ({ error: m });
const newId = (list, c) => { let n = 1; while (list.some((x) => x.id === `${c}${n}`)) n++; return `${c}${n}`; };
function pageState(p) {
  const at = posOf(p), d = (o) => (at && sameArea(at, o) ? Math.round(flat(at, o) / 100) : null);
  const { spots, zones, ...rest } = config, e = edits.get(p.id), n = nearSpot(p);
  if (e) e.seen = now(); // เมนูยังเปิดอยู่
  let items = []; try { items = bag().items().map((i) => ({ id: i.id, label: i.label, icon: i.icon })); } catch { items = []; }
  return {
    near: n ? n.id : "", edit: e ? { id: e.id, dirty: e.dirty } : null,
    version: VERSION, currency: currency(), bag: !!bag(), curfewNow: curfewLeft(), ...rest,
    spots: spots.map((s) => ({ id: s.id, name: s.name, clue: s.clue, type: s.type, kind: s.kind, on: s.on, d: d(s), busy: [...hunts.values()].some((h) => h.spot.id === s.id) })),
    zones: zones.map((z) => ({ id: z.id, name: z.name, r: z.r, d: d(z) })), items,
    types: Object.entries(TYPES).map(([k, T]) => [k, T.label]), kinds: Object.entries(KINDS).map(([k, K]) => [k, K.label]), gradeNames: Object.entries(GRADES).map(([k, l]) => [k, l, typeOfGrade(k)]),
    hunting: [...hunts.values()].map((h) => ({ name: charOf(h.p, nameOf(h.p)), sub: subOf(h.p), spot: h.spot.name, type: h.type })), carrying: [...carries.values()].map((c) => ({ name: charOf(c.p, nameOf(c.p)), sub: subOf(c.p), grade: GRADES[c.grade] })),
  };
}
const SETTINGS = {
  midEpicPct: [0, 100], trapPct: [0, 100], biteDmgPct: [0, 90], poisonPct: [0, 50], poisonSec: [3, 300], poisonRangeM: [1, 30], openRangeM: [2, 20], alertRangeM: [0, 2000], minRunM: [0, 2000], bundleMin: [1, 120], fightMin: [1, 60], trailSec: [3, 30], rareWaitSec: [0, 300], clockRangeM: [20, 1000], clockVol: [0, 100],
};
function here(p) { const at = posOf(p); return at ? { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), yaw: Math.round(at.yaw), areaId: at.areaId } : null; }
const go = (p, o) => { if (carries.has(p.id)) return err("หิ้วห่อสมบัติอยู่ วาร์ปแล้วห่อจะตก"); try { p.teleport(o.x, o.y, o.z, { snapToGround: true }); return "วาร์ปแล้ว"; } catch (e) { return err(`วาร์ปไม่ได้: ${e && e.message}`); } };
const ADMIN = {
  spotAdd(p, d) {
    const at = here(p); if (!at) return err("อ่านตำแหน่งคุณไม่ได้");
    if (config.spots.length >= 300) return err("จุดเต็ม 300 จุดแล้ว");
    const id = newId(config.spots, "t"), s = cleanSpot({ ...at, id, name: clip(d.name, 30) || `จุดที่ ${id.slice(1)}`, clue: d.clue, type: d.type, kind: d.kind }, 0);
    config.spots.push(s); return `เพิ่ม "${s.name}" ตรงที่ยืนแล้ว`;
  },
  spotEdit(p, d) {
    const s = config.spots.find((x) => x.id === d.id); if (!s) return err("ไม่พบจุดนี้");
    if (d.name !== undefined) s.name = clip(d.name, 30) || s.name;
    if (d.clue !== undefined) s.clue = clip(d.clue, 160);
    if (d.type === "both" || TYPES[d.type]) s.type = d.type;
    if (d.kind === "random" || KINDS[d.kind]) s.kind = d.kind;
    if (d.on !== undefined) s.on = !!d.on;
    if (d.here) { const at = here(p); if (!at) return err("อ่านตำแหน่งคุณไม่ได้"); Object.assign(s, at); for (const e of edits.values()) if (e.id === s.id) { e.pos = posOfSpot(s); e.dirty = false; editDraw(e); } }
    return `บันทึก "${s.name}"`;
  },
  // ขยับหีบ: เริ่ม (ยืนใกล้) · วาร์ปไปแล้วเริ่ม · เลื่อน / หมุน · แนบพื้น · บันทึก · กลับที่เดิม · เลิก
  moveStart(p, d) { const s = config.spots.find((x) => x.id === d.id); if (!s) return err("ไม่พบจุดนี้"); editStart(p, s); return null; },
  moveGo(p, d) {
    const s = config.spots.find((x) => x.id === d.id); if (!s) return err("ไม่พบจุดนี้");
    const at = posOf(p), here5 = at && sameArea(at, s) && flat(at, s) <= NEAR_M * 100 && Math.abs(at.z - s.z) < FLOOR_CM;
    if (!here5) { const r = go(p, s); if (r && r.error) return r; }
    editStart(p, s); return here5 ? null : "วาร์ปมาที่หีบแล้ว";
  },
  move(p, d) {
    const e = edits.get(p.id); if (!e) return err("หีบตัวอย่างหายไปแล้ว เปิดเมนูใหม่อีกครั้ง");
    const step = [5, 25, 100].includes(Number(d.step)) ? Number(d.step) : 25, at = posOf(p), a = ((at ? at.yaw : e.pos.yaw) * Math.PI) / 180, P = e.pos;
    const by = { front: [Math.cos(a), Math.sin(a)], back: [-Math.cos(a), -Math.sin(a)], right: [-Math.sin(a), Math.cos(a)], left: [Math.sin(a), -Math.cos(a)] }[d.to];
    if (by) { P.x = Math.round(P.x + by[0] * step); P.y = Math.round(P.y + by[1] * step); }
    else if (d.to === "up" || d.to === "down") P.z += d.to === "up" ? step : -step;
    else if (d.to === "turnL" || d.to === "turnR") P.yaw = (P.yaw + (d.to === "turnR" ? 15 : 345)) % 360;
    else return null;
    e.dirty = true; e.seen = now(); editDraw(e); return null;
  },
  moveGround(p) { const e = edits.get(p.id); if (!e) return err("หีบตัวอย่างหายไปแล้ว เปิดเมนูใหม่อีกครั้ง"); e.ask = now() + 5000; send(p, "pktr:ground", { x: e.pos.x, y: e.pos.y, z: e.pos.z - 95 }); return null; },
  moveSave(p) {
    const e = edits.get(p.id), s = e && config.spots.find((x) => x.id === e.id); if (!s) return err("หีบตัวอย่างหายไปแล้ว เปิดเมนูใหม่อีกครั้ง");
    Object.assign(s, e.pos); e.dirty = false; e.seen = now();
    return `บันทึกที่วางของ "${s.name}" แล้ว${[...hunts.values()].some((h) => h.spot.id === s.id) ? " (มีคนล่าอยู่ มีผลรอบถัดไป)" : ""}`;
  },
  moveReset(p) { const e = edits.get(p.id), s = e && config.spots.find((x) => x.id === e.id); if (!s) return null; e.pos = posOfSpot(s); e.dirty = false; e.seen = now(); editDraw(e); return "กลับที่เดิมแล้ว"; },
  moveEnd(p) { editEnd(p); return null; },
  spotDel(p, d) { const i = config.spots.findIndex((x) => x.id === d.id); if (i < 0) return err("ไม่พบจุดนี้"); for (const e of [...edits.values()]) if (e.id === d.id) editEnd(e.p); return `ลบ "${config.spots.splice(i, 1)[0].name}" แล้ว`; },
  spotGo(p, d) { const s = config.spots.find((x) => x.id === d.id); return s ? go(p, s) : err("ไม่พบจุดนี้"); },
  // ลองเล่นจุดนี้ทันที ไม่ใช้แผนที่ ไม่เช็กเคอร์ฟิว (ได้ของจริง)
  spotTest(p, d) {
    const s = config.spots.find((x) => x.id === d.id); if (!s) return err("ไม่พบจุดนี้");
    if (hunts.has(p.id) || carries.has(p.id)) return err("คุณกำลังล่าหรือหิ้วห่ออยู่ ทิ้งแผนที่ในกระเป๋าก่อน");
    const type = TYPES[d.type] ? d.type : s.type === "rare" || s.type === "mid" ? s.type : "normal", h = startHunt(p, type, s, ["none", "mimic", "curse"].includes(d.trap) ? d.trap : "");
    h.test = true; return `เริ่มลอง "${s.name}" แล้ว ปิดเมนูแล้วกด V ดูรอยเท้า`;
  },
  zoneAdd(p, d) { const at = here(p); if (!at) return err("อ่านตำแหน่งคุณไม่ได้"); if (config.zones.length >= 50) return err("เขตเต็ม 50 เขตแล้ว"); const z = cleanZone({ ...at, id: newId(config.zones, "z"), name: d.name, r: d.r }, config.zones.length); config.zones.push(z); return `เพิ่ม "${z.name}" แล้ว`; },
  zoneEdit(p, d) { const z = config.zones.find((x) => x.id === d.id); if (!z) return err("ไม่พบเขตนี้"); if (d.name !== undefined) z.name = clip(d.name, 30) || z.name; if (d.r !== undefined) z.r = num(d.r, 3, 500, z.r); return `บันทึก "${z.name}"`; },
  zoneDel(p, d) { const i = config.zones.findIndex((x) => x.id === d.id); if (i < 0) return err("ไม่พบเขตนี้"); return `ลบ "${config.zones.splice(i, 1)[0].name}" แล้ว`; },
  grade(p, d) {
    const g = GRADES[d.grade] && config.grades[d.grade]; if (!g) return err("ไม่พบระดับนี้");
    if (d.weight !== undefined) g.weight = num(d.weight, 0, 100, g.weight);
    if (d.min !== undefined) { g.min = int(d.min, 0, 1e7, g.min); g.max = Math.max(g.max, g.min); }
    if (d.max !== undefined) { g.max = int(d.max, 0, 1e7, g.max); g.min = Math.min(g.min, g.max); }
    return `บันทึกหีบ ${GRADES[d.grade]}`;
  },
  itemSet(p, d) {
    const g = GRADES[d.grade] && config.grades[d.grade], id = String(d.id || ""); if (!g || !ITEM_RX.test(id)) return err("ไม่พบไอเทมนี้");
    let x = g.items.find((y) => y.id === id);
    if (!x) { if (g.items.length >= 20) return err("ใส่ได้สูงสุด 20 ชิ้นต่อระดับ"); x = { id, n: 1, chance: 10 }; g.items.push(x); }
    x.n = int(d.n, 1, 999, x.n); x.chance = num(d.chance, 0, 100, x.chance);
    return `${itemLabel(id)} x${x.n} โอกาส ${x.chance}%`;
  },
  itemDel(p, d) { const g = GRADES[d.grade] && config.grades[d.grade]; if (!g) return err("ไม่พบระดับนี้"); g.items = g.items.filter((x) => x.id !== d.id); return "เอาออกแล้ว"; },
  settings(p, d) {
    for (const [k, [lo, hi]] of Object.entries(SETTINGS)) if (d[k] !== undefined) config[k] = num(d[k], lo, hi, config[k]);
    if (d.openWith === "f" || d.openWith === "spell") config.openWith = d.openWith;
    if (d.clockOn !== undefined) config.clockOn = d.clockOn === true;
    if (isColor(d.stepColor)) config.stepColor = d.stepColor.toLowerCase();
    for (const k of ["from", "to"]) if (d[k] !== undefined) config.curfew[k] = int(d[k], 0, 23, config.curfew[k]);
    for (const k of Object.keys(TYPES)) if (d[`mapWait_${k}`] !== undefined) config.mapWaitMin[k] = int(d[`mapWait_${k}`], 0, 10080, config.mapWaitMin[k]);
    for (const k of Object.keys(TYPES)) if (d[`scramble_${k}`] !== undefined) config.scramble[k] = int(d[`scramble_${k}`], 5, 300, config.scramble[k]);
    for (const g of Object.keys(GRADES)) if (d[`mob_${g}`] !== undefined && /^[A-Za-z0-9_]{2,60}$/.test(String(d[`mob_${g}`]))) config.mobs[g] = String(d[`mob_${g}`]);
    return "บันทึกแล้ว";
  },
  // ลองหีบตรงหน้า 20 วิ (ฝาเปิดหลัง 3 วิ) ไว้ปรับฝาหีบ
  lid(p, d) {
    const L = config.lid;
    if (d.on !== undefined) L.on = !!d.on;
    for (const [k, lim] of [["z", 200], ["fwd", 200], ["open", 180]]) if (d[k] !== undefined) L[k] = num(L[k] + num(d[k], -lim, lim, 0), -lim, lim, L[k]);
    if (d.reset) Object.assign(L, DEFAULTS.lid);
    const at = here(p); if (!at) return err("อ่านตำแหน่งคุณไม่ได้");
    const old = testChests.get(p.id); if (old) chestDel(old);
    const yr = (at.yaw * Math.PI) / 180, c = chestAdd({ ...at, x: at.x + Math.cos(yr) * 250, y: at.y + Math.sin(yr) * 250, yaw: at.yaw + 180 }, "ice", GRADES[d.grade] ? d.grade : "common");
    testChests.set(p.id, c); later(() => { if (chests.has(c)) chestOpen(c, 17000); }, 3000);
    return "ดูหีบตรงหน้า ฝาจะเปิดใน 3 วินาที";
  },
};
const testChests = new Map();

// ---------------- ขยับหีบ: หีบตัวอย่างต่อแอดมิน 1 คน (ยังไม่บันทึกจนกดบันทึก) ----------------
const NEAR_M = 5, EDIT_IDLE_MS = 7000; // หน้าเมนูถามข้อมูลทุก 2 วิ · เงียบเกินนี้ = ปิดเมนูแล้ว
const edits = new Map(); // player.id -> { p, id, pos: { x, y, z, yaw, areaId }, chest, dirty, seen }
const posOfSpot = (s) => ({ x: s.x, y: s.y, z: s.z, yaw: s.yaw, areaId: s.areaId });
/** จุดที่ใกล้ที่สุดในระยะ 5 ม. ชั้นเดียวกัน */
function nearSpot(p) {
  const at = posOf(p); if (!at) return null;
  return config.spots.filter((s) => sameArea(s, at) && flat(s, at) <= NEAR_M * 100 && Math.abs(s.z - at.z) < FLOOR_CM).sort((a, b) => flat(a, at) - flat(b, at))[0] || null;
}
function editEnd(p) { const e = edits.get(p.id); if (!e) return; edits.delete(p.id); if (e.chest) chestDel(e.chest); }
/** วาดหีบตัวอย่างใหม่ตรงตำแหน่งที่กำลังขยับ (ไม่ชนตัว เปิดไม่ได้) */
function editDraw(e) {
  const s = config.spots.find((x) => x.id === e.id), old = e.chest;
  e.chest = chestAdd(e.pos, "plain", s && s.type === "rare" ? "epic" : "common", false);
  if (old) chestDel(old);
}
function editStart(p, s) { editEnd(p); const e = { p, id: s.id, pos: posOfSpot(s), chest: null, dirty: false, seen: now() }; edits.set(p.id, e); editDraw(e); return e; }
const editTick = (t) => { for (const e of [...edits.values()]) if (t - e.seen > EDIT_IDLE_MS || !config.spots.some((s) => s.id === e.id)) editEnd(e.p); };
let hostSeen = null;
const refreshOne = (p) => { try { const h = host(); if (h && typeof h.refreshPage === "function") h.refreshPage(PAGE_ID, p); } catch { /* ไม่เป็นไร */ } };
const refreshPage = () => { try { const h = host(); if (h && typeof h.refreshPage === "function") h.refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
function registerHost() {
  const h = host(); if (!h || typeof h.registerPage !== "function") { hostSeen = null; return false; }
  if (hostSeen) return true;   // v1.13.1 ลงทะเบียนครั้งเดียวต่อการเปิด sixski-admin (Exports.get ให้ตัวใหม่ทุกครั้ง เทียบตัวเดิมไม่ได้)
  try {
    h.registerPerms(RES, [["treasureAdmin", "หน้า 🗺️ ล่าสมบัติ: จุดซ่อน รางวัล กับดัก เขตปลอดภัย"]], "ล่าสมบัติ");
    h.registerPage({ id: PAGE_ID, name: "🗺️ ล่าสมบัติ", resource: RES, script: `/${RES}/ui/admin-page.js?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`,
      show: (p) => can(p, "treasureAdmin"), state: pageState,
      act(p, type, data) {
        if (!can(p, "treasureAdmin")) return err("คุณไม่มีสิทธิ์ (ยศต้องมี ล่าสมบัติ)");
        if (!Object.prototype.hasOwnProperty.call(ADMIN, type)) return null;
        const r = ADMIN[type](p, obj(data));
        if (!(r && r.error)) { if (type.startsWith("move") && type !== "moveSave") { refreshOne(p); return r; } save("config"); if (type !== "spotGo") log("treasureAdmin", p, { act: type, ...obj(data) }); }
        refreshPage();
        return r;
      } });
    hostSeen = h; return true;
  } catch (e) { warnOnce("host", `register with ${HOST} failed: ${e && e.message}`); return false; }
}

// ---------------------------------------------------------------------
// API + เริ่ม / หยุด
// ---------------------------------------------------------------------
// v1.9.0 ปรับสมดุลเศรษฐกิจ: ใส่ค่าให้ครั้งเดียว สำรองของเดิมก่อน (ดู server/economy.js)
const createEconomy = (() => {
  try { return require("./economy.js"); } catch { /* ลองทางเต็ม */ }
  try { return require(path.join(findResDir(), "server", "economy.js")); }
  catch (e) { console.error(`[${RES}] server/economy.js not found (${e && e.message}): economy values are not applied`); return () => ({ start() {}, stop() {}, run() {}, view: () => ({ status: "failed", data: null }), status: () => "failed", notes: () => [] }); }
})();
const saveStrict = () => { clearTimeout(timers.config); timers.config = null; writeJson("config", config); };
const econ = createEconomy({ res: RES, name: "treasure", dir: DATA_DIR, on: (n, f) => Events.on(n, f), host,
  ready: () => (unreadable.has("config") ? "config.json cannot be read" : !registerBag() ? "Portkey_Bag is not running" : ""),
  before: () => ({ curfew: { ...config.curfew } }),
  apply() { Object.assign(config.curfew, { from: 22, to: 6 }); saveStrict(); refreshPage(); return { notes: ["curfew 22:00-06:00"], data: { maps: Object.values(TYPES).map((T) => T.item) } }; },
  undo(b) { Object.assign(config.curfew, b.curfew); saveStrict(); refreshPage(); } });
Exports.register("api", {
  version: VERSION,
  /** v1.9.0 ค่าเศรษฐกิจที่ใส่ให้แล้ว -> { status, data } */
  economy: () => econ.view(),
  /** ยาแก้พิษ (Portkey_Potion เรียกตอนดื่ม) · คืน true ถ้าติดพิษอยู่ */
  cure: (p) => cure(p),
  isPoisoned: (p) => poisons.has(p.id),
  isCarrying: (p) => carries.has(p.id),
  isHunting: (p) => hunts.has(p.id),
});
const linkUp = () => { registerBag(); registerHost(); };
const linkTimer = setInterval(linkUp, 5000);
Events.on("resourceStart", (name) => { if (name === BAG) bagSeen = null; if (name === HOST) hostSeen = null; if (name === BAG || name === HOST) later(linkUp, 500); });
Events.on("resourceStop", (name) => {
  if (name === BAG) bagSeen = null;
  if (name === HOST) hostSeen = null;
  if (name !== RES) return;
  econ.stop(); clearInterval(tickTimer); clearInterval(linkTimer);
  for (const h of hunts.values()) if (h.mob) mobGone(h);
  for (const c of [...chests]) chestDel(c);
  for (const b of [...bundles.values()]) bundleDel(b);
  for (const c of carries.values()) propOff(c.p, BUNDLE_KEY);
  for (const h of hunts.values()) propOff(h.p, BOOK_KEY);
  try { const B = bag(); if (B) { B.unregisterItemMenu(RES); if (typeof B.unregisterVirtualItems === "function") B.unregisterVirtualItems("treasure"); } } catch { /* ไม่เป็นไร */ }
  try { const h = host(); if (h) h.unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  saveNow("config"); saveNow("players");
});
linkUp(); econ.start();
console.log(`[${RES}] v${VERSION} ready - ${config.spots.length} spots, bag ${bag() ? "OK" : "waiting"}, shop ${shopApi() ? "OK" : "waiting"}, admin ${host() ? "OK" : "waiting"}`);
