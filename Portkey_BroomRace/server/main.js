// =====================================================================
// Portkey_BroomRace (ฝั่งเซิร์ฟเวอร์)  v1.2.2 — 🏁 สนามแข่งไม้กวาด
// - ใช้สนามแข่งของเกมเอง (Races): ห่วง · ฟองเร่ง · หน้าจอนับเวลาของเกม · เกมพาขึ้นไม้กวาดเอง
// - แอดมินวางเส้นทางเอง: ยืนใกล้แท่นแข่งของเกม (เช่น BRR_01 ข้างสนามควิดดิช) แล้วสร้างสนาม
//   บินไปกด "เพิ่มจุดตรงที่ยืน" ทีละจุด (อย่างน้อย 3 จุด) · ⚡ ฟองเร่ง ที่จุดใดก็ได้
// - ผู้เล่น: ยืนที่ป้ายเริ่ม กด F หรือพิมพ์ /race · ภายในเวลารอ คนอื่นกด F ร่วมแข่งพร้อมกันได้
// - เซิร์ฟจับเวลาเอง (ไม่เชื่อเวลาจากเครื่องผู้เล่น) · ลอดห่วง = พ้อยท์ · เข้าเส้นชัย = โบนัส · ทำลายสถิติ = โบนัสเพิ่ม
// - จ่ายเป็นเงิน (Portkey_Bag) หรือ EXP (sixski-dungeon) · จำกัดรอบที่ได้รางวัลต่อวันต่อตัวละคร · 10 อันดับต่อสนาม
// - หน้า 🏁 สนามแข่ง ในเมนู ADMIN (sixski-admin v1.9.0+) · /checkrace เช็กสถานะ
// ข้อมูลอยู่ที่ data/Portkey_BroomRace/tracks.json และ daily.json
// =====================================================================

const fs = require("fs");
const path = require("path");

const RES = "Portkey_BroomRace";
const VERSION = "1.5.0";

// ---------------------------------------------------------------------
// ป้ายกดปุ่มตัวกลาง (sixski-hud 3.14.0+ หน้า "ป้าย F"): ปุ่ม ชื่อป้าย ความสูง ระยะ มาจากตัวกลาง
// ครั้งแรกที่ลงทะเบียน ตัวกลางจำค่าเดิมของระบบนี้ไว้ · ไม่มี sixski-hud = ใช้ค่าเดิมและป้ายเดิม
// ---------------------------------------------------------------------
const FP_DEF = {
  "Portkey_BroomRace.sign": () => ({ name: "ป้ายเริ่มแข่งไม้กวาด", key: "f", text: "ลงแข่ง {ชื่อ}", zCm: 100, rangeM: SIGN_M - 0.5 }),
};
const fpLive = {};   // id -> ค่าจากตัวกลาง
const fpOf = (id) => fpLive[id] || FP_DEF[id]();
function fpChanged() { pushSigns(); }
const signM = () => fpOf("Portkey_BroomRace.sign").rangeM;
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
const HOST = "sixski-admin";
const BAG = "Portkey_Bag";
const DUN = "sixski-dungeon";
const PAGE_ID = "broomrace";
const DEFAULT_PAD = "BRR_01";          // แท่นแข่งข้างสนามควิดดิช
const PAD_TRAVEL = (raceId) => `M_FT_${raceId}`;
const SIGN_M = 6;                      // ยืนห่างป้ายไม่เกินนี้ถึงกด F ได้
const LOBBY_SEC = 10;                  // รอคนอื่นร่วมแข่งกี่วินาที
const MAX_POINTS = 60;
const MIN_RUN_MS = 5000;               // เร็วกว่านี้ = ผิดปกติ ไม่ให้รางวัล
const MAX_SPEED_MS = 60;               // ม./วิ เร็วสุดที่เป็นไปได้ (รวมฟองเร่ง) · จบเร็วกว่าความยาวสนาม / ค่านี้ = ผิดปกติ
const TOP = 10;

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
const TRACKS_FILE = path.join(DATA_DIR, "tracks.json");
const DAILY_FILE = path.join(DATA_DIR, "daily.json");
function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch (e) {
    if (e && e.code !== "ENOENT") console.error(`[${RES}] read ${path.basename(file)}: ${e.message} · เริ่มใหม่ด้วยค่าว่าง`);
    return fallback;
  }
}
function writeJson(file, v) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file); }
const store = readJson(TRACKS_FILE, {});
if (!Array.isArray(store.tracks)) store.tracks = [];
const daily = readJson(DAILY_FILE, {});
if (!daily.runs || typeof daily.runs !== "object") daily.runs = {};   // runs[ตัวละคร][trackId] = จำนวนรอบที่ได้รางวัลวันนี้
const timers = {};
function save(name) {
  if (timers[name]) return;
  timers[name] = setTimeout(() => { timers[name] = null; saveNow(name); }, 800);
}
function saveNow(name) {
  if (timers[name]) { clearTimeout(timers[name]); timers[name] = null; }
  try { writeJson(name === "tracks" ? TRACKS_FILE : DAILY_FILE, name === "tracks" ? store : daily); } catch (e) { console.error(`[${RES}] save ${name}: ${e.message}`); }
}

// ---------------------------------------------------------------------
// เครื่องมือ
// ---------------------------------------------------------------------
const apiOf = (res) => { try { return Exports.get(res, "api") || null; } catch { return null; } };
function host() { const h = apiOf(HOST); return h && typeof h.registerPage === "function" ? h : null; }
// ชื่อผู้เล่นในหน้าแอดมิน: ชื่อตัวละคร + บรรทัดสอง (Discord) มาจาก sixski-admin 1.21.0+ · รุ่นเก่า = ชื่อเดิม ไม่มีบรรทัดสอง
const subOf = (x, game) => { try { const h = host(); return h && typeof h.subOf === "function" ? h.subOf(x, game) : ""; } catch { return ""; } };
const charOf = (x, name) => { try { const h = host(); return (h && typeof h.charName === "function" && h.charName(x, name)) || name; } catch { return name; } };
function bag() { const b = apiOf(BAG); return b && typeof b.addMoney === "function" ? b : null; }
function dun() { const d = apiOf(DUN); return d && typeof d.addExp === "function" ? d : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const byId = (id) => all().find((p) => String(p.id) === String(id)) || null;
function send(p, ev, data) { try { p.emit(ev, JSON.stringify(data)); } catch { /* ออกไปแล้ว */ } }
const notify = (p, msg, ok = true) => send(p, "pkrace:notify", { msg, ok });
const chat = (p, text) => { try { p.sendChat(`[race] ${text}`); } catch { /* ออกไปแล้ว */ } };
const nameOf = (p) => String((p && p.nickname) || "ผู้เล่น");
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const clip = (v, n) => String(v == null ? "" : v).replace(/[<>]/g, "").trim().slice(0, n);
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const parseD = (d) => (typeof d === "string" ? (() => { try { return JSON.parse(d); } catch { return {}; } })() : d || {});
const warned = new Set();
const warnOnce = (k, text) => { if (warned.has(k)) return; warned.add(k); console.warn(`[${RES}] ${text}`); };
const now = () => Date.now();
function posOf(p) {
  try { const l = typeof p.location === "function" ? p.location() : null; if (l && Number.isFinite(Number(l.x))) return { x: +l.x, y: +l.y, z: +l.z, areaId: String(l.areaId || "Overland") }; } catch { /* ไม่มี */ }
  try { const a = p.position; if (a && Number.isFinite(Number(a.x))) return { x: +a.x, y: +a.y, z: +a.z, areaId: "Overland" }; } catch { /* ไม่มี */ }
  return null;
}
const sameArea = (a, b) => (a.areaId || "Overland") === (b.areaId || "Overland");
const distM = (a, b) => (a && b && sameArea(a, b) ? Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / 100 : Infinity);
function charKey(p) {
  try { const B = apiOf(BAG); if (B && typeof B.accountKey === "function") { const k = B.accountKey(p); if (k) return String(k); } } catch { /* ใช้ค่าสำรอง */ }
  let a = ""; try { a = String(p.accountId || ""); } catch { /* ไม่มี */ }
  return `${a || "noacc"}|${nameOf(p)}`;
}
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function dailyOf(key) {
  if (daily.day !== today()) { daily.day = today(); daily.runs = {}; save("daily"); }
  return daily.runs[key] || (daily.runs[key] = {});
}
const fmt = (ms) => { const s = Math.max(0, ms) / 1000; const m = Math.floor(s / 60); return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`; };

// ---------------------------------------------------------------------
// สนาม
// ---------------------------------------------------------------------
const DEF = { perRing: 5, finish: 50, record: 100, pay: "money", perDay: 3, limitSec: 300, on: true };
function norm(t) {
  const o = { ...DEF, ...t };
  o.points = Array.isArray(o.points) ? o.points.filter((q) => q && Number.isFinite(+q.x)).slice(0, MAX_POINTS).map((q) => ({ x: +q.x, y: +q.y, z: +q.z, boost: !!q.boost })) : [];
  o.best = Array.isArray(o.best) ? o.best.filter((b) => b && b.key && Number.isFinite(+b.ms)).slice(0, TOP) : [];
  o.pay = o.pay === "exp" ? "exp" : "money";
  return o;
}
store.tracks = store.tracks.map(norm);
const trackOf = (id) => store.tracks.find((t) => t.id === id) || null;
const lengthM = (t) => { let L = t.sign && t.points[0] ? distM(t.sign, { ...t.points[0], areaId: t.sign.areaId }) : 0; for (let i = 1; i < t.points.length; i++) L += Math.hypot(t.points[i].x - t.points[i - 1].x, t.points[i].y - t.points[i - 1].y, t.points[i].z - t.points[i - 1].z) / 100; return Number.isFinite(L) ? L : 0; };
const minMs = (t) => Math.max(MIN_RUN_MS, Math.round((lengthM(t) / MAX_SPEED_MS) * 1000));
const maxRings = (t) => Math.max(10, t.points.length * 3);   // กันเครื่องผู้เล่นส่งห่วงเกินจริง
const ready = (t) => t && t.on !== false && t.points.length >= 3 && t.sign;
function boostFractions(t) {
  const n = t.points.length; if (n < 2) return [];
  return t.points.map((q, i) => (q.boost ? Math.round((i / (n - 1)) * 1000) / 1000 : null)).filter((f) => f != null && f > 0 && f < 1);
}
const signsView = () => store.tracks.filter(ready).map((t) => ({ id: t.id, name: t.name, x: t.sign.x, y: t.sign.y, z: t.sign.z, areaId: t.sign.areaId || "Overland", rings: t.points.length, r: signM() * 100 }));
const pushSigns = (to) => { const s = signsView(); for (const p of to ? [to] : all()) send(p, "pkrace:signs", s); };

// ---------------------------------------------------------------------
// การแข่ง
// ---------------------------------------------------------------------
const runs = new Map();      // player.id -> run
const lobbies = new Map();   // trackId -> { until, ids: [player.id], timer }

function nearSign(p) {
  const at = posOf(p); if (!at) return null;
  let best = null, bd = Infinity;
  for (const t of store.tracks) { if (!ready(t)) continue; const d = distM(at, t.sign); if (d < bd) { bd = d; best = t; } }
  return best && bd <= signM() + 0.5 ? best : null;
}
function canStart(p, t, test) {
  if (!t) return "ไม่พบสนามนี้";
  if (!test && t.on === false) return "สนามนี้ปิดอยู่";
  if (t.points.length < 3) return "สนามนี้ยังมีจุดไม่ถึง 3 จุด";
  if (runs.has(p.id)) return "คุณกำลังแข่งอยู่";
  return null;
}
function join(p, trackId) {
  const t = trackId ? trackOf(trackId) : nearSign(p);
  if (!t) return notify(p, "ยืนที่ป้ายเริ่มแข่งก่อน (ห่างไม่เกิน 6 ม.)", false);
  if (!ready(t)) return notify(p, "สนามนี้ยังใช้ไม่ได้", false);
  if (distM(posOf(p), t.sign) > signM() + 0.5) return notify(p, `ยืนที่ป้ายเริ่มแข่งก่อน (ห่างไม่เกิน ${signM()} ม.)`, false);
  const e = canStart(p, t, false); if (e) return notify(p, e, false);
  for (const [tid, l] of lobbies) if (tid !== t.id && l.ids.includes(p.id)) l.ids = l.ids.filter((x) => x !== p.id);
  let l = lobbies.get(t.id);
  if (l) {
    if (l.ids.includes(p.id)) { if (l.ids[0] === p.id) return fireLobby(t.id); return notify(p, "รอเริ่มแข่ง…"); }
    l.ids.push(p.id);
    for (const m of l.ids.map(byId).filter(Boolean)) send(m, "pkrace:lobby", { track: t.name, sec: Math.max(1, Math.ceil((l.until - now()) / 1000)), names: l.ids.map((x) => charOf(byId(x), nameOf(byId(x)))) });
    return;
  }
  l = { until: now() + LOBBY_SEC * 1000, ids: [p.id], timer: null };
  l.timer = setTimeout(() => fireLobby(t.id), LOBBY_SEC * 1000);
  lobbies.set(t.id, l);
  send(p, "pkrace:lobby", { track: t.name, sec: LOBBY_SEC, names: [charOf(p, nameOf(p))], first: true });
  const at = t.sign;
  for (const o of all()) if (o.id !== p.id && distM(posOf(o), at) <= 40) send(o, "pkrace:soon", { name: charOf(p, nameOf(p)), track: t.name, sec: LOBBY_SEC });
}
function fireLobby(trackId) {
  const l = lobbies.get(trackId); if (!l) return;
  lobbies.delete(trackId); try { clearTimeout(l.timer); } catch { /* ไม่เป็นไร */ }
  const t = trackOf(trackId);
  for (const id of l.ids) {
    const p = byId(id); if (!p) continue;
    if (!t || !ready(t)) { notify(p, "สนามนี้ถูกปิดหรือลบไปแล้ว", false); continue; }
    begin(p, t, false, l.ids.length);
  }
}
function begin(p, t, test, racers = 1) {
  const e = canStart(p, t, test); if (e) return notify(p, e, false), false;
  runs.set(p.id, { trackId: t.id, key: charKey(p), test: !!test, phase: "begin", at: now(), startedAt: 0, gates: new Set(), total: 0, lastGate: 0, racers });
  diagN.delete(p.id);
  console.log(`[${RES}] begin ${nameOf(p)} "${t.name}" pad ${t.raceId || DEFAULT_PAD} racers ${racers}${test ? " (test)" : ""}`);
  send(p, "pkrace:begin", { raceId: t.raceId || DEFAULT_PAD, points: t.points.map((q) => ({ x: q.x, y: q.y, z: q.z })), boosts: boostFractions(t), track: t.name, perRing: t.perRing, limitSec: t.limitSec, test: !!test });
  return true;
}
function endRun(p, why) { runs.delete(p.id); if (why) send(p, "pkrace:abort", { why }); }

function pay(p, t, amount, why) {
  if (amount <= 0) return { ok: true, label: "" };
  if (t.pay === "exp") {
    const D = dun(); if (!D) { warnOnce("dun", `${DUN} not found: EXP reward skipped`); return { ok: false, msg: "ไม่พบระบบ EXP (sixski-dungeon)" }; }
    try { D.addExp(p, amount, why); return { ok: true, label: `${amount} EXP` }; } catch (e) { console.error(`[${RES}] addExp: ${e.message}`); return { ok: false, msg: e.message }; }
  }
  const B = bag(); if (!B) { warnOnce("bag", `${BAG} not found: money reward skipped`); return { ok: false, msg: "ไม่พบกระเป๋าเงิน (Portkey_Bag)" }; }
  try { const r = B.addMoney(p, amount, why); if (r && r.ok === false) return { ok: false, msg: r.msg || "จ่ายเงินไม่ได้" }; return { ok: true, label: `${amount} เหรียญ` }; } catch (e) { console.error(`[${RES}] addMoney: ${e.message}`); return { ok: false, msg: e.message }; }
}

function finish(p, run, d) {
  runs.delete(p.id);
  const t = trackOf(run.trackId);
  if (!t) return notify(p, "สนามนี้ถูกลบไปแล้ว", false);
  const rings = run.gates.size, total = Math.max(run.total, rings);
  const started = run.startedAt || run.at;
  const penalty = num(d.penalty, 0, 600, 0);
  const ms = now() - started + Math.round(penalty * 1000);
  const res = { track: t.name, finished: !!d.finished, ms, time: fmt(ms), rings, total, test: run.test, lines: [], sum: 0, payLabel: "", record: false, note: "", top: [], today: 0, perDay: t.perDay };
  if (!d.finished) {
    res.note = "ไม่เข้าเส้นชัย ไม่ได้พ้อยท์";
  } else if (ms < minMs(t)) {
    res.note = "เวลาเร็วผิดปกติ ไม่นับรอบนี้";
    console.warn(`[${RES}] ${nameOf(p)} finished "${t.name}" in ${ms} ms (min ${minMs(t)} ms for ${Math.round(lengthM(t))} m): too fast, ignored`);
  } else if (run.test) {
    res.note = "รอบทดลองของแอดมิน ไม่นับสถิติและรางวัล";
  } else {
    const recBefore = t.best.length ? t.best[0].ms : Infinity;
    res.record = ms < recBefore;
    const mine = t.best.find((b) => b.key === run.key);
    if (!mine || ms < mine.ms) {
      t.best = t.best.filter((b) => b.key !== run.key);
      t.best.push({ key: run.key, name: charOf(p, nameOf(p)), ms, at: now() });
      t.best.sort((a, b) => a.ms - b.ms); t.best = t.best.slice(0, TOP);
      save("tracks");
    }
    const day = dailyOf(run.key), used = day[t.id] || 0;
    res.today = used; res.perDay = t.perDay;
    if (t.perDay > 0 && used >= t.perDay) {
      res.note = `วันนี้ได้รางวัลสนามนี้ครบ ${t.perDay} รอบแล้ว`;
    } else {
      const lines = [[`ลอดห่วง ${rings} / ${total}`, rings * t.perRing], ["โบนัสเข้าเส้นชัย", t.finish]];
      if (res.record) lines.push(["ทำลายสถิติสนาม", t.record]);
      res.lines = lines.filter(([, v]) => v > 0);
      res.sum = res.lines.reduce((s, [, v]) => s + v, 0);
      const r = pay(p, t, res.sum, `แข่งไม้กวาด ${t.name}`);
      if (r.ok) { res.payLabel = r.label; day[t.id] = used + 1; res.today = used + 1; save("daily"); }
      else { res.note = `จ่ายรางวัลไม่ได้: ${r.msg}`; res.sum = 0; }
      log("race", p, null, { track: t.name, ms, rings, paid: res.payLabel || 0, record: res.record });
    }
    if (res.record) for (const o of all()) if (o.id !== p.id) send(o, "pkrace:record", { name: charOf(p, nameOf(p)), track: t.name, time: fmt(ms) });
  }
  res.top = t.best.map((b, i) => ({ n: i + 1, name: b.name, time: fmt(b.ms), me: b.key === run.key }));
  send(p, "pkrace:result", res);
  refreshAdmin();
}

Events.onClient("pkrace:hello", (p) => pushSigns(p));
Events.onClient("pkrace:join", (p, data) => { const d = parseD(data); join(p, d.id ? String(d.id) : null); });
const diagN = new Map();   // player.id -> บรรทัด log ในรอบนี้
// v1.2.2 log จากเครื่องผู้เล่นทุกขั้นตอนของการเริ่ม/จบ (ไม่เกิน 30 บรรทัดต่อรอบ)
Events.onClient("pkrace:diag", (p, data) => {
  const r = runs.get(p.id), d = parseD(data);
  const n = (diagN.get(p.id) || 0) + 1; diagN.set(p.id, n); if (n > 30) return;
  const { step, ms, ...rest } = d;
  console.log(`[${RES}] diag ${nameOf(p)} ${clip(step, 20)} +${Math.round(num(ms, 0, 1e7, 0))}ms ${r ? `run "${(trackOf(r.trackId) || {}).name || "?"}" ${r.phase}` : "no run"} ${clip(JSON.stringify(rest), 240)}`);
});
Events.onClient("pkrace:begun", (p) => { const r = runs.get(p.id); if (r && r.phase === "begin") { r.phase = "run"; r.begunAt = now(); } });
Events.onClient("pkrace:started", (p) => { const r = runs.get(p.id); if (r && !r.startedAt) { r.phase = "run"; r.startedAt = now(); } });
Events.onClient("pkrace:gate", (p, data) => {
  const r = runs.get(p.id); if (!r) return;
  const d = parseD(data), t = trackOf(r.trackId); if (!t) return;
  if (!r.startedAt) r.startedAt = r.begunAt || r.at;
  const cap = maxRings(t);
  const total = Math.round(num(d.total, 0, cap, 0)); if (total > r.total) r.total = total;
  const g = Math.round(num(d.gate, -1, 199, -1));
  if (!d.hit || g < 0 || g >= cap || r.gates.has(g) || now() - r.lastGate < 100) return;
  r.gates.add(g); r.lastGate = now();
  send(p, "pkrace:ring", { n: r.gates.size, total: r.total || null, pts: r.test ? 0 : t.perRing, sum: r.test ? 0 : r.gates.size * t.perRing });
});
Events.onClient("pkrace:ended", (p, data) => {
  const r = runs.get(p.id); if (!r) return;
  const d = parseD(data);
  console.log(`[${RES}] ended ${nameOf(p)} finished ${!!d.finished} rings ${r.gates.size} after ${Math.round((now() - (r.startedAt || r.at)) / 100) / 10}s (begin→start ${r.startedAt ? Math.round((r.startedAt - r.at) / 100) / 10 + "s" : "never"})`);
  finish(p, r, d);
});
Events.onClient("pkrace:fail", (p, data) => {
  const r = runs.get(p.id); if (!r) return;
  const d = parseD(data), t = trackOf(r.trackId);
  runs.delete(p.id);
  const why = { far: `อยู่ไกลแท่นแข่ง ${t ? t.raceId : ""} เกินไป เกมยังไม่โหลดสนาม · ให้แอดมินย้ายป้ายมาใกล้แท่น`, nobroom: "คุณยังไม่มีไม้กวาดของเกม · ใช้ไอเทมไม้กวาดก่อน", start: "เกมไม่ยอมเริ่มการแข่ง ลองใหม่อีกครั้ง", noapi: "เกมเวอร์ชันนี้ใช้สนามแข่งไม่ได้" }[d.reason] || `เริ่มแข่งไม่ได้: ${clip(d.reason, 80)}`;
  notify(p, why, false);
  console.warn(`[${RES}] ${nameOf(p)} could not start "${t ? t.name : "?"}": ${clip(d.reason, 80)} ${clip(d.detail, 120)}`);
});
Events.onClient("pkrace:pads", (p, data) => {
  const want = padAsk.get(p.id); padAsk.delete(p.id); if (!want) return;
  const d = parseD(data), list = Array.isArray(d.list) ? d.list : [];
  const at = posOf(p);
  if (!d.ok) { notify(p, "เกมเวอร์ชันนี้ใช้สนามแข่งไม่ได้ (ไม่มี Races)", false); return refreshAdmin(); }
  let best = null, bd = Infinity;
  for (const r of list) { if (!r || !r.raceId) continue; const q = Number.isFinite(+r.x) ? { x: +r.x, y: +r.y, z: +r.z, areaId: at ? at.areaId : "Overland" } : null; const dd = q ? distM(at, q) : 9999; if (dd < bd) { bd = dd; best = r; } }
  if (!best) { notify(p, `ไม่เจอแท่นแข่งของเกมแถวนี้ · กด "วาร์ปไปแท่น ${DEFAULT_PAD}" ก่อนแล้วสร้างใหม่`, false); return refreshAdmin(); }
  if (want.type === "create") {
    if (store.tracks.length >= 50) return notify(p, "มีสนามครบ 50 สนามแล้ว", false);
    const t = norm({ id: newId(), name: want.name || `สนาม ${store.tracks.length + 1}`, raceId: String(best.raceId).slice(0, 40), sign: at, points: [], by: nameOf(p), at: now() });
    store.tracks.push(t); save("tracks");
    log("raceCreate", p, null, { track: t.name, raceId: t.raceId });
    notify(p, `🏁 สร้างสนาม "${t.name}" ที่แท่น ${t.raceId} แล้ว · บินไปกด "เพิ่มจุดตรงที่ยืน"`);
  } else if (want.type === "game") {
    // v1.1.0 ใช้เส้นทางเดิมของด่านเกม
    const pts = (Array.isArray(best.track) ? best.track : []).map((q) => ({ x: +q.x, y: +q.y, z: +q.z })).filter((q) => [q.x, q.y, q.z].every(Number.isFinite));
    if (pts.length < 3) { console.warn(`[${RES}] game track of ${best.raceId} for ${nameOf(p)}: ${pts.length} points`); notify(p, `อ่านเส้นทางของด่าน ${best.raceId} ไม่ได้ (เกมส่งมา ${pts.length} จุด) · ลองออกเกมแล้วเข้าใหม่ก่อนกด`, false); return refreshAdmin(); }
    const keep = pts.length <= MAX_POINTS ? pts : Array.from({ length: MAX_POINTS }, (_, i) => pts[Math.round((i * (pts.length - 1)) / (MAX_POINTS - 1))]);
    let t = want.id ? trackOf(want.id) : null;
    if (want.id && !t) return refreshAdmin();
    if (!t) {
      if (store.tracks.length >= 50) return notify(p, "มีสนามครบ 50 สนามแล้ว", false);
      t = norm({ id: newId(), name: want.name || `ด่าน ${best.raceId}`, raceId: String(best.raceId).slice(0, 40), sign: at, points: [], by: nameOf(p), at: now() });
      store.tracks.push(t);
    }
    t.raceId = String(best.raceId).slice(0, 40); t.sign = at;
    t.points = keep.map((q) => ({ ...q, boost: false }));
    save("tracks"); pushSigns();
    log("raceGameTrack", p, null, { track: t.name, raceId: t.raceId, points: t.points.length });
    notify(p, `🎮 ใช้เส้นทางของด่าน ${t.raceId} แล้ว · ${t.points.length} จุด${pts.length > keep.length ? ` (ย่อจาก ${pts.length})` : ""} · ป้ายเริ่มอยู่ตรงที่ยืน`);
  } else if (want.type === "sign") {
    const t = trackOf(want.id); if (!t) return;
    t.sign = at; t.raceId = String(best.raceId).slice(0, 40); save("tracks"); pushSigns();
    notify(p, `📍 ย้ายป้ายเริ่มมาที่นี่แล้ว (แท่น ${t.raceId})`);
  }
  refreshAdmin();
});
const padAsk = new Map();

// หมดเวลา
function limitTick() {
  const t0 = now();
  for (const [id, r] of [...runs]) {
    const p = byId(id); if (!p) { runs.delete(id); continue; }
    const t = trackOf(r.trackId);
    const lim = (t ? t.limitSec : 300) * 1000 + 20000;   // +20 วิ เผื่อเวลานับถอยหลังของเกม
    if (t0 - r.at > lim) { endRun(p, "timeout"); notify(p, `⏱ หมดเวลา ${t ? t.limitSec : 300} วิ ไม่นับรอบนี้`, false); }
  }
}

Events.on("chatCommand", (p, message, command) => {
  if (String(command || "").toLowerCase() !== "raceleave") return;
  for (const l of lobbies.values()) l.ids = l.ids.filter((x) => x !== p.id);
  const had = runs.has(p.id); runs.delete(p.id);
  send(p, "pkrace:leave", {});
  console.log(`[${RES}] raceleave ${nameOf(p)}${had ? " (was racing)" : ""}`);
  chat(p, had ? "Left the race." : "Closed any stuck race. You can get off your broom now.");
});
Events.on("chatCommand", (p, message, command) => {
  if (String(command || "").toLowerCase() !== "race") return;
  const t = nearSign(p);
  if (t) return join(p, t.id);
  const list = store.tracks.filter(ready);
  if (!list.length) return chat(p, "No broom race tracks yet.");
  const at = posOf(p);
  chat(p, `Go to a race start sign and press F. Tracks: ${list.map((x) => `${x.raceId} (${Number.isFinite(distM(at, x.sign)) ? Math.round(distM(at, x.sign)) + " m" : "other map"})`).join(", ")}`);
});

// ---------------------------------------------------------------------
// /checkrace (ข้อความภาษาอังกฤษ: แชทในเกมไม่มีฟอนต์ไทย)
// ---------------------------------------------------------------------
const checks = new Map();
Events.on("chatCommand", (p, message, command) => {
  if (String(command || "").toLowerCase() !== "checkrace") return;
  const at = posOf(p), r = runs.get(p.id), list = store.tracks;
  const key = charKey(p), day = dailyOf(key);
  chat(p, `Portkey_BroomRace v${VERSION} · tracks ${list.length} (ready ${list.filter(ready).length}) · racing now ${runs.size}`);
  let nd = Infinity, nt = null; for (const t of list) { if (!t.sign) continue; const d = distM(at, t.sign); if (d < nd) { nd = d; nt = t; } }
  chat(p, nt ? `Nearest sign: pad ${nt.raceId} · ${Number.isFinite(nd) ? Math.round(nd) + " m" : "other map"} · points ${nt.points.length} · ${ready(nt) ? "ready" : "not ready"} · rewarded today ${day[nt.id] || 0}/${nt.perDay || "no limit"}` : "Nearest sign: none");
  chat(p, r ? `Your race: ${r.phase} · rings ${r.gates.size}/${r.total || "?"} · ${Math.round((now() - (r.startedAt || r.at)) / 1000)} s${r.test ? " · test" : ""}` : "Your race: none");
  chat(p, `Rewards: money ${bag() ? "OK" : "Portkey_Bag missing"} · EXP ${dun() ? "OK" : "sixski-dungeon missing"}`);
  send(p, "pkrace:check", {});
  clearTimeout(checks.get(p.id));
  checks.set(p.id, setTimeout(() => { checks.delete(p.id); chat(p, "Client: no answer (client script not running?)"); }, 4000));
});
Events.onClient("pkrace:checked", (p, data) => {
  if (!checks.has(p.id)) return; clearTimeout(checks.get(p.id)); checks.delete(p.id);
  const d = parseD(data);
  chat(p, `Client: Races ${d.races ? "OK" : "missing"} · loaded pads ${clip((d.pads || []).join(", ") || "none", 120)} · broom ${d.broom === true ? "yes" : d.broom === false ? "no" : "?"} · signs ${d.signs || 0} · near sign ${d.near ? "yes" : "no"}`);
});

// ---------------------------------------------------------------------
// หน้า 🏁 สนามแข่ง ในเมนู ADMIN
// ---------------------------------------------------------------------
const PERMS = [["raceManage", "สร้าง / แก้ สนามแข่งไม้กวาด"]];
const anyPerm = (p) => PERMS.some(([k]) => can(p, k));
const err = (e) => ({ error: e });
const refreshAdmin = () => { try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } };
function pageState(p) {
  if (!anyPerm(p)) return null;
  const at = posOf(p);
  return {
    version: VERSION, bag: !!bag(), dun: !!dun(), pad: DEFAULT_PAD, maxPoints: MAX_POINTS,
    tracks: store.tracks.map((t) => ({
      id: t.id, name: t.name, raceId: t.raceId, on: t.on !== false, perRing: t.perRing, finish: t.finish, record: t.record, pay: t.pay, perDay: t.perDay, limitSec: t.limitSec,
      points: t.points.map((q) => ({ x: Math.round(q.x), y: Math.round(q.y), z: Math.round(q.z), boost: !!q.boost })),
      sign: t.sign ? { x: Math.round(t.sign.x), y: Math.round(t.sign.y), z: Math.round(t.sign.z) } : null,
      d: t.sign && Number.isFinite(distM(at, t.sign)) ? Math.round(distM(at, t.sign)) : null, lengthM: Math.round(lengthM(t)),
      best: t.best.slice(0, 5).map((b) => ({ name: charOf(b.key, b.name), sub: subOf(b.key, b.name), time: fmt(b.ms) })), racing: [...runs.values()].filter((r) => r.trackId === t.id).length,
    })),
    me: at ? { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z) } : null,
  };
}
const NUMS = { perRing: [0, 100000], finish: [0, 1000000], record: [0, 1000000], perDay: [0, 50], limitSec: [30, 1800] };
const ADMIN = {
  create(a, d) {
    if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์");
    padAsk.set(a.id, { type: "create", name: clip(d.name, 30) });
    send(a, "pkrace:padQuery", {});
    setTimeout(() => { if (padAsk.has(a.id)) { padAsk.delete(a.id); notify(a, "เครื่องของคุณไม่ตอบ (สคริปต์ฝั่งผู้เล่นไม่ทำงาน?)", false); } }, 5000);
    return "กำลังหาแท่นแข่งของเกมแถวนี้…";
  },
  gameTrack(a, d) {
    if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์");
    if (d.id && !trackOf(d.id)) return err("ไม่พบสนาม");
    padAsk.set(a.id, { type: "game", id: d.id ? String(d.id) : "", name: clip(d.name, 30) });
    send(a, "pkrace:padQuery", {});
    setTimeout(() => { if (padAsk.has(a.id)) { padAsk.delete(a.id); notify(a, "เครื่องของคุณไม่ตอบ (สคริปต์ฝั่งผู้เล่นไม่ทำงาน?)", false); } }, 5000);
    return "กำลังอ่านเส้นทางของด่านเกมแถวนี้…";
  },
  warpPad(a, d) {
    if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์");
    const t = d.id ? trackOf(d.id) : null, pad = (t && t.raceId) || DEFAULT_PAD;
    try { a.fastTravel(PAD_TRAVEL(pad)); } catch (e) { return err(`วาร์ปไม่ได้: ${e.message}`); }
    return `กำลังวาร์ปไปแท่น ${pad}`;
  },
  goto(a, d) {
    if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์");
    const t = trackOf(d.id); if (!t || !t.sign) return err("ไม่พบสนาม");
    const q = d.point != null ? t.points[Math.round(num(d.point, 0, MAX_POINTS, 0))] : t.sign; if (!q) return err("ไม่พบจุดนี้");
    try { a.teleport(q.x, q.y, q.z, d.point != null ? {} : { snapToGround: true }); } catch (e) { return err(`วาร์ปไม่ได้: ${e.message}`); }
    return null;
  },
  addPoint(a, d) {
    if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์");
    const t = trackOf(d.id); if (!t) return err("ไม่พบสนาม");
    if (t.points.length >= MAX_POINTS) return err(`สนามละไม่เกิน ${MAX_POINTS} จุด`);
    const at = posOf(a); if (!at) return err("อ่านตำแหน่งของคุณไม่ได้");
    if (t.sign && !sameArea(at, t.sign)) return err("ต้องอยู่แผนที่เดียวกับป้ายเริ่ม");
    const last = t.points[t.points.length - 1];
    if (last && Math.hypot(last.x - at.x, last.y - at.y, last.z - at.z) < 300) return err("ใกล้จุดก่อนหน้าเกินไป (ห่างอย่างน้อย 3 ม.)");
    t.points.push({ x: at.x, y: at.y, z: at.z, boost: false }); save("tracks"); pushSigns();
    return `📍 จุดที่ ${t.points.length} สูง ${Math.round(at.z / 100)} ม.${t.points.length < 3 ? ` · ต้องมีอีก ${3 - t.points.length} จุด` : ""}`;
  },
  undo(a, d) { if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์"); const t = trackOf(d.id); if (!t || !t.points.length) return err("ไม่มีจุดให้ลบ"); t.points.pop(); save("tracks"); pushSigns(); return `ลบจุดล่าสุดแล้ว เหลือ ${t.points.length} จุด`; },
  delPoint(a, d) { if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์"); const t = trackOf(d.id); const i = Math.round(num(d.point, -1, MAX_POINTS, -1)); if (!t || !t.points[i]) return err("ไม่พบจุดนี้"); t.points.splice(i, 1); save("tracks"); pushSigns(); return null; },
  clear(a, d) { if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์"); const t = trackOf(d.id); if (!t) return err("ไม่พบสนาม"); t.points = []; save("tracks"); pushSigns(); return "ล้างจุดทั้งหมดแล้ว"; },
  boost(a, d) {
    if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์");
    const t = trackOf(d.id); if (!t || !t.points.length) return err("ยังไม่มีจุด");
    const i = d.point != null ? Math.round(num(d.point, 0, MAX_POINTS, 0)) : t.points.length - 1; const q = t.points[i]; if (!q) return err("ไม่พบจุดนี้");
    q.boost = !q.boost; save("tracks");
    return q.boost ? `⚡ ฟองเร่งที่จุด ${i + 1}${i === 0 ? " (จุดแรกเกมไม่วางฟองให้ ใช้จุดถัดไปแทนจะดีกว่า)" : ""}` : `เอาฟองเร่งที่จุด ${i + 1} ออกแล้ว`;
  },
  set(a, d) {
    if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์");
    const t = trackOf(d.id); if (!t) return err("ไม่พบสนาม");
    if (d.name !== undefined) { const n = clip(d.name, 30); if (!n) return err("ชื่อว่างไม่ได้"); t.name = n; }
    for (const [k, [lo, hi]] of Object.entries(NUMS)) if (d[k] !== undefined) { const n = Number(d[k]); if (!Number.isFinite(n) || n < lo || n > hi) return err(`ต้องเป็นตัวเลข ${lo}–${hi}`); t[k] = Math.round(n); }
    if (d.pay !== undefined) t.pay = d.pay === "exp" ? "exp" : "money";
    if (d.on !== undefined) t.on = !!d.on;
    save("tracks"); pushSigns();
    log("raceSet", a, null, { track: t.name, ...d, id: undefined });
    return "บันทึกแล้ว";
  },
  sign(a, d) {
    if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์");
    if (!trackOf(d.id)) return err("ไม่พบสนาม");
    padAsk.set(a.id, { type: "sign", id: d.id }); send(a, "pkrace:padQuery", {});
    setTimeout(() => { if (padAsk.has(a.id)) { padAsk.delete(a.id); notify(a, "เครื่องของคุณไม่ตอบ (สคริปต์ฝั่งผู้เล่นไม่ทำงาน?)", false); } }, 5000);
    return "กำลังหาแท่นแข่งของเกมแถวนี้…";
  },
  test(a, d) {
    if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์");
    const t = trackOf(d.id); if (!t) return err("ไม่พบสนาม");
    const e = canStart(a, t, true); if (e) return err(e);
    if (t.sign && distM(posOf(a), t.sign) > 60) return err("ไปที่ป้ายเริ่มก่อน (กด 📍 วาร์ปไปป้าย) เกมต้องโหลดแท่นแข่งก่อน");
    begin(a, t, true);
    return "▶ เริ่มรอบทดลอง (ไม่นับสถิติและรางวัล)";
  },
  stopMine(a) { if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์"); if (!runs.has(a.id)) return err("คุณไม่ได้แข่งอยู่"); endRun(a, "admin"); return "หยุดแล้ว"; },
  resetBest(a, d) { if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์"); const t = trackOf(d.id); if (!t) return err("ไม่พบสนาม"); t.best = []; save("tracks"); log("raceReset", a, null, { track: t.name }); return "ล้างตารางอันดับแล้ว"; },
  del(a, d) {
    if (!can(a, "raceManage")) return err("คุณไม่มีสิทธิ์");
    const t = trackOf(d.id); if (!t) return err("ไม่พบสนาม");
    store.tracks = store.tracks.filter((x) => x.id !== t.id); save("tracks"); pushSigns();
    for (const [id, r] of [...runs]) if (r.trackId === t.id) { const p = byId(id); if (p) endRun(p, "deleted"); else runs.delete(id); }
    lobbies.delete(t.id);
    log("raceDelete", a, null, { track: t.name });
    return `ลบสนาม "${t.name}" แล้ว`;
  },
};
let warnedHost = false;
// v1.2.0 มี Portkey_Mounts = หน้าสนามแข่งเป็นแท็บ 🏁 ในหน้า พาหนะ ไม่ขึ้นเมนูซ้ายแยก · ไม่มี = ขึ้นเมนูซ้ายเหมือนเดิม
const MOUNTS = "Portkey_Mounts";
let mountsDown = false, lastInMenu = null;
const mountsOn = () => { if (mountsDown) return false; try { return !!apiOf(MOUNTS); } catch { return false; } };
function registerWithHost() {
  const api = host();
  if (!api) { if (!warnedHost) console.warn(`[${RES}] ${HOST} not found: admin page off`); warnedHost = true; return false; }
  warnedHost = false;
  api.registerPerms(RES, PERMS, "สนามแข่ง");
  lastInMenu = !mountsOn();
  api.registerPage({ id: PAGE_ID, name: "สนามแข่ง", resource: RES, inMenu: lastInMenu, script: `/${RES}/ui/admin-page.js?v=${VERSION}`, style: `/${RES}/ui/admin-page.css?v=${VERSION}`, show: anyPerm, state: pageState,
    act(p, type, data) { const fn = ADMIN[type]; let r = null; try { r = fn ? fn(p, parseD(data)) : err("ไม่รู้จักคำสั่ง"); } catch (e) { console.error(`[${RES}] admin ${type}: ${e.message}`); r = err(e.message); } refreshAdmin(); return r; } });
  return true;
}

// ---------------------------------------------------------------------
// API ให้ resource อื่น
// ---------------------------------------------------------------------
Exports.register("api", {
  version: VERSION,
  /** ผู้เล่นกำลังแข่งอยู่ไหม */
  isRacing: (p) => runs.has(p && p.id),
  /** รายชื่อสนาม { id, name, raceId, points } */
  tracks: () => store.tracks.map((t) => ({ id: t.id, name: t.name, raceId: t.raceId, points: t.points.length, ready: !!ready(t) })),
});

// ---------------------------------------------------------------------
// เริ่ม / หยุด
// ---------------------------------------------------------------------
let started = false, tLimit = null;
function startUp() {
  if (started) return;
  started = true;
  if (!registerWithHost()) { let k = 0; const t = setInterval(() => { if (registerWithHost() || ++k > 30) clearInterval(t); }, 2000); }
  tLimit = setInterval(() => { try { limitTick(); } catch (e) { console.error(`[${RES}] limit: ${e.message}`); } }, 1000);
  // v1.2.1 เช็กทุก 5 วิ: Portkey_Mounts เปิด/ปิด = ย้ายหน้าสนามแข่งเข้า/ออกจากเมนูซ้ายให้ตรง
  setInterval(() => { try { if (lastInMenu !== null && lastInMenu !== !mountsOn()) registerWithHost(); } catch (e) { console.error(`[${RES}] menu check: ${e.message}`); } }, 5000);
  pushSigns();
  console.log(`[${RES}] v${VERSION} ready · tracks ${store.tracks.length} · money ${bag() ? "OK" : "missing"} · EXP ${dun() ? "OK" : "missing"}`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (started && name === HOST) setTimeout(registerWithHost, 500);
  if (started && name === MOUNTS) { mountsDown = false; setTimeout(registerWithHost, 500); }
});
Events.on("resourceStop", (name) => { if (started && name === MOUNTS) { mountsDown = true; setTimeout(registerWithHost, 500); } });
setTimeout(startUp, 2000);
Events.on("playerDisconnected", (p) => {
  diagN.delete(p.id);
  runs.delete(p.id); padAsk.delete(p.id); clearTimeout(checks.get(p.id)); checks.delete(p.id);
  for (const [tid, l] of [...lobbies]) { l.ids = l.ids.filter((x) => x !== p.id); if (!l.ids.length) { try { clearTimeout(l.timer); } catch { /* ไม่เป็นไร */ } lobbies.delete(tid); } }
});
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  saveNow("tracks"); saveNow("daily");
  for (const id of runs.keys()) { const p = byId(id); if (p) send(p, "pkrace:abort", { why: "stop" }); }
  runs.clear();
  for (const l of lobbies.values()) { try { clearTimeout(l.timer); } catch { /* ไม่เป็นไร */ } }
  lobbies.clear();
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  if (tLimit) clearInterval(tLimit);
  started = false;
});
