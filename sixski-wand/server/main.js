// =====================================================================
// sixski-wand (ฝั่งเซิร์ฟเวอร์)  v1.2.0 — 🪄 เก็บไม้กายสิทธิ์อัตโนมัติ
// - ไม่ร่ายคาถาครบ idleSec วินาที = เก็บไม้: ล็อกการร่ายคาถา (และการเล็ง) ของผู้เล่นคนนั้น
// - กดปุ่ม key (ตั้งต้น คลิกขวา mouse2 ตั้งแต่ v1.1.0) = ควักไม้ ปลดล็อก แล้วนับเวลาใหม่
// - v1.1.0: ไม่มีท่าเก็บ / ควักไม้แล้ว (ทำตัวละครค้าง) · เลือกวิธีล็อกได้ lock = ล็อกของเกม / block = ปฏิเสธคาถาตอนร่าย
// - ไม่เก็บไม้ตอนขี่ไม้กวาด / สัตว์ หรือตอนนั่ง / เต้น (ตัวถูกล็อกกับที่)
// - ทั้งหมดทำในเครื่องผู้เล่น (client) · เซิร์ฟเก็บค่าตั้ง แจกให้ทุกคน และมีหน้าแอดมิน
// ข้อมูลอยู่ที่ data\sixski-wand\settings.json
// =====================================================================
const fs = require("fs");
const path = require("path");

const RES = "sixski-wand";
const VERSION = "1.2.0";
const HOST = "sixski-admin";
const PAGE_ID = "wandstow";

function findResDir() {
  const tries = [];
  try { if (typeof __dirname === "string") tries.push(path.resolve(__dirname, "..")); } catch { /* ไม่มี */ }
  tries.push(path.join(process.cwd(), "resources", RES));
  for (const d of tries) if (fs.existsSync(path.join(d, "package.json"))) return d;
  return tries[tries.length - 1];
}
const RES_DIR = findResDir();
const DATA_DIR = path.join(path.resolve(RES_DIR, "..", ".."), "data", RES);
const FILE = path.join(DATA_DIR, "settings.json");
function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "")); } catch { return fallback; } }
function writeJson(file, v) { fs.mkdirSync(path.dirname(file), { recursive: true }); const t = file + ".tmp"; fs.writeFileSync(t, JSON.stringify(v, null, 2)); fs.renameSync(t, file); }

const DEFAULTS = {
  enabled: true,  // เปิดระบบ
  idleSec: 20,    // ไม่ร่ายคาถากี่วินาทีแล้วเก็บไม้ (5–600)
  key: "mouse2",  // ปุ่มควักไม้ (mouse2 = คลิกขวา)
  lockAim: true,  // เก็บไม้แล้วเล็งไม่ได้ด้วย
  mode: "lock",   // lock = ล็อกการร่ายของเกม · block = ปฏิเสธคาถาตอนเริ่มร่าย (ไม่ยุ่งกับการเดิน)
  hint: true,     // ป้าย "กดล้อเมาส์เพื่อหยิบไม้" ตอนเก็บอยู่
};
const KEYS = ["mouse2", "mouse3", "mouse4", "mouse5", "wheelup", "wheeldown"];
const KEY_RE = /^([a-z]|[0-9]|f([1-9]|1[0-2])|mouse[1-5]|wheelup|wheeldown|tab|capslock|lshift|lctrl|lalt)$/;
const settings = { ...DEFAULTS, ...readJson(FILE, {}) };
if (!KEY_RE.test(String(settings.key || ""))) settings.key = DEFAULTS.key;
// v1.1.0: ค่าเดิม (ล้อเมาส์ปุ่มกลาง ค่าตั้งต้นของ v1.0) ย้ายเป็นคลิกขวาครั้งเดียว · ตัดค่า anim เดิมทิ้ง
if (!settings.v110) { if (settings.key === "mouse3") settings.key = "mouse2"; delete settings.anim; settings.v110 = true; setTimeout(() => { try { writeJson(FILE, settings); } catch (e) { console.error(`[${RES}] save settings: ${e.message}`); } }, 0); }
if (settings.mode !== "block") settings.mode = "lock";
let saveT = null;
const save = () => { if (saveT) return; saveT = setTimeout(() => { saveT = null; try { writeJson(FILE, settings); } catch (e) { console.error(`[${RES}] save settings: ${e.message}`); } }, 800); };

let hostApi = null;
function host() { if (!hostApi) { try { hostApi = Exports.get(HOST, "api"); } catch { hostApi = null; } } return hostApi && typeof hostApi.registerPage === "function" ? hostApi : null; }
const can = (p, perm) => { try { return !!(host() && host().can(p, `${RES}.${perm}`)); } catch { return false; } };
const log = (type, a, t, d) => { try { host() && host().log(type, a, t, d); } catch { /* ไม่เป็นไร */ } };
const all = () => { try { return PlayerManager.getAll(); } catch { return []; } };
const send = (p, ev, d) => { try { p.emit(ev, JSON.stringify(d)); } catch { /* ออกไปแล้ว */ } };
const say = (p, t) => { try { p.sendChat(`[WAND] ${t}`); } catch (e) { console.warn(`[${RES}] sendChat failed: ${e && e.message}`); } };
const num = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const cfg = () => ({ enabled: !!settings.enabled, idleSec: Math.round(num(settings.idleSec, 5, 600, 20)), key: settings.key, lockAim: !!settings.lockAim, mode: settings.mode, hint: !!settings.hint });
const pushAll = () => { for (const p of all()) send(p, "pkwand:cfg", cfg()); };

Events.onClient("pkwand:hello", (p) => send(p, "pkwand:cfg", cfg()));
// /checkwand: ถามเครื่องผู้เล่นว่าตอนนี้เก็บไม้อยู่ไหม และ ArcaneMP มีคำสั่งที่ต้องใช้ครบไหม
Events.onClient("pkwand:report", (p, raw) => {
  let d = {}; try { d = JSON.parse(raw); } catch { /* ไม่เป็นไร */ }
  say(p, `client: ${d.stowed ? `wand STOWED (casting ${d.mode === "block" ? "blocked" : "locked"})` : "wand drawn"} - idle ${Math.round(Number(d.idle) || 0)}s / ${cfg().idleSec}s - key ${cfg().key} (${d.keyOk ? "bound" : "NOT bound"})`);
  say(p, `api: setCastingEnabled ${d.cast ? "OK" : "MISSING (need ArcaneMP 1.16+)"} - blockCasts ${d.block ? "OK" : "MISSING"} - setAimEnabled ${d.aim ? "OK" : "MISSING"} - busy ${d.busy || "no"}${d.holders ? ` - casting held off by: ${d.holders}` : ""}`);
});
Events.on("chatCommand", (p, msg, cmd) => {
  if (String(cmd || "").toLowerCase() !== "checkwand") return;
  say(p, `sixski-wand v${VERSION} - ${settings.enabled ? "ON" : "OFF"} - stow after ${cfg().idleSec}s - key ${cfg().key} - lock aim ${settings.lockAim ? "yes" : "no"} - mode ${settings.mode} - admin page: ${host() ? "OK" : "FAIL (sixski-admin not running)"}`);
  send(p, "pkwand:check", {});
});

// ---------------- หน้าแอดมิน ----------------
const PERMS = [["wandSettings", "ตั้งค่าเก็บไม้กายสิทธิ์อัตโนมัติ"]];
const err = (m) => ({ error: m });
const ADMIN = {
  set(a, d) {
    if (!can(a, "wandSettings")) return err("คุณไม่มีสิทธิ์");
    if (d.mode !== undefined) { if (d.mode !== "lock" && d.mode !== "block") return err("วิธีล็อกไม่ถูกต้อง"); settings.mode = d.mode; }
    for (const k of ["enabled", "lockAim", "hint"]) if (d[k] !== undefined) settings[k] = !!d[k];
    if (d.idleSec !== undefined) { const n = Number(d.idleSec); if (!Number.isFinite(n) || n < 5 || n > 600) return err("ใส่ 5–600 วินาที"); settings.idleSec = Math.round(n); }
    if (d.key !== undefined) { const k = String(d.key || "").trim().toLowerCase(); if (!KEY_RE.test(k)) return err("ปุ่มไม่ถูกต้อง เช่น mouse2, mouse3, mouse4, f, g"); settings.key = k; }
    save(); pushAll(); log("wandstow", a, null, { ...d });
    return "บันทึกแล้ว";
  },
};
function pageState(p) { return { version: VERSION, can: can(p, "wandSettings"), settings: cfg(), keys: KEYS, online: all().length }; }
let refT = null;
const refreshSoon = () => { if (!refT) refT = setTimeout(() => { refT = null; try { host() && host().refreshPage(PAGE_ID); } catch { /* ไม่เป็นไร */ } }, 300); };
let warned = false;
function registerWithHost() {
  const api = host();
  if (!api) { if (!warned) console.warn(`[${RES}] ${HOST} not found: admin page off`); warned = true; return false; }
  warned = false;
  api.registerPerms(RES, PERMS, "เก็บไม้กายสิทธิ์");
  api.registerPage({ id: PAGE_ID, name: "เก็บไม้กายสิทธิ์", resource: RES, script: `/${RES}/ui/admin-page.js?v=${VERSION}`, show: (p) => can(p, "wandSettings"), state: pageState,
    act(p, type, data) { const fn = ADMIN[type]; let r = null; try { r = fn ? fn(p, data || {}) : null; } catch (e) { console.error(`[${RES}] admin ${type}: ${e.message}`); r = err(e.message); } refreshSoon(); return r; } });
  return true;
}

let started = false;
function startUp() {
  if (started) return;
  started = true;
  if (!registerWithHost()) { let k = 0; const t = setInterval(() => { if (registerWithHost() || ++k > 30) clearInterval(t); }, 2000); }
  pushAll();
  console.log(`[${RES}] v${VERSION} ready · ${settings.enabled ? "ON" : "OFF"} · stow after ${cfg().idleSec}s · key ${settings.key}`);
}
Events.on("resourceStart", (name) => {
  if (name === RES) startUp();
  if (started && name === HOST) { hostApi = null; setTimeout(registerWithHost, 500); }
});
setTimeout(startUp, 2000);
Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  try { writeJson(FILE, settings); } catch { /* ไม่เป็นไร */ }
  try { host() && host().unregisterPage(PAGE_ID); } catch { /* ไม่เป็นไร */ }
  started = false;
});
