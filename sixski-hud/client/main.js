// =====================================================================
// sixski-hud (ฝั่งผู้เล่น)  v3.1.0
// - หน้า HUD เต็มจอ โปร่งใส (ui/hud.html) ไม่รับเมาส์ ยกเว้นตอนจัดวาง (/hudedit)
// - ร่ายเวท (localSpellCast) → บอกเซิร์ฟให้หักมานา · มานาหมด = ปิดการร่ายไว้ก่อน (Spells.blockCasts)
// - ซ่อน UI ของเกมเสมอ (ไม่มีสวิตช์) เริ่มทันทีตอนโหลด และสั่งซ่อนซ้ำทุก 3 วินาที (เกมคืน HUD เองตอนโหลด)
// - กด H ซ่อน/แสดง HUD
// =====================================================================
(() => {
const RES = "sixski-hud";
const UI_URL = `fw://resources/${RES}/ui/hud.html`;
const Z = 30;

let view = null, ready = false, retry = null, editing = false;
let conf = null, state = null, layout = null, perf = "", sound = "";
const sent = {};

function parse(p) { if (typeof p !== "string") return p; try { return JSON.parse(p); } catch { return null; } }
function err(what, e) { console.error(`[${RES}] ${what}: ${e && e.message ? e.message : e}`); }
function toServer(ev, d) { try { Events.emitServer(ev, JSON.stringify(d || {})); } catch (e) { err(`emitServer ${ev}`, e); } }

// ---------------------------------------------------------------------
// หน้า HUD
// ---------------------------------------------------------------------
function ui(name, data, force) {
  if (view === null || !ready) return;
  const js = JSON.stringify(data);
  if (!force && sent[name] === js) return;
  sent[name] = js;
  try { Web.emit(view, name, data); } catch (e) { err(`Web.emit ${name}`, e); }
}
function pushAll() {
  if (conf) ui("v:conf", conf, true);
  ui("v:layout", layout, true);
  if (state) ui("v:state", state, true);
  ui("v:edit", { on: editing }, true);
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
  try { Web.focusView(id, false); } catch (e) { err("focusView", e); }
  try {
    Web.on(id, "v:ready", () => { if (view !== id) return; ready = true; pushAll(); });
    Web.on(id, "v:layout", (raw) => { toServer("sxhud:layout", parse(raw) || {}); }); // v3.0.0 จัดวางแยกตามแบบ UI: เซิร์ฟรวมให้แล้วส่งกลับมา
    Web.on(id, "v:perf", (raw) => { const d = parse(raw) || {}; perf = `${Number(d.ms) || 0} ms per frame, ${Number(d.fps) || 0} fps`; });
    Web.on(id, "v:sound", (raw) => { const d = parse(raw) || {}; sound = `${d.file} ${d.ok ? "OK" : `FAIL ${d.err || ""}`}`.trim(); if (!d.ok) err("hurt sound", sound); });
    Web.on(id, "v:editDone", () => setEdit(false));
    Web.on(id, "v:error", (raw) => err("hud page", raw));
  } catch (e) { err("Web.on", e); }
  // สำรอง: ถ้าสัญญาณ ready มาไม่ถึงใน 2 วินาที ก็ส่งค่าไปเลย
  setTimeout(() => { if (view === id && !ready) { ready = true; pushAll(); } }, 2000);
}
function closeView() {
  if (retry) { clearTimeout(retry); retry = null; }
  if (view === null) return;
  try { Web.destroyView(view); } catch { /* ปิดไปแล้ว */ }
  view = null; ready = false;
}
function setEdit(on) {
  editing = !!on;
  if (view !== null) { try { Web.focusView(view, editing); } catch (e) { err("focusView", e); } }
  ui("v:edit", { on: editing }, true);
}

// ---------------------------------------------------------------------
// ค่าจากเซิร์ฟ
// ---------------------------------------------------------------------
Events.on("sxhud:conf", (raw) => { const d = parse(raw); if (!d) return; conf = d; safeApply(); if (view === null) openView(); ui("v:conf", conf); });
Events.on("sxhud:layout", (raw) => { layout = parse(raw) || null; ui("v:layout", layout, true); });
Events.on("sxhud:state", (raw) => { const d = parse(raw); if (!d) return; state = d; setBlock(!!d.blocked); setDownLock(Number(d.down) > 0); if (view === null) openView(); ui("v:state", state); });
// v2.9.1 หมดสติอยู่ (หิว/กระหาย หรือตาย) = ล็อกการบังคับตัวละคร · ท่านอน (ragdoll) หลุดหรือใช้ไม่ได้บางที่ ตัวละครเลยเดินได้
let downLocked = false;
function setDownLock(on) {
  if (on === downLocked) return;
  try {
    if (typeof LocalPlayer === "undefined" || typeof LocalPlayer.stopPlayerInput !== "function") { err("down lock", "LocalPlayer.stopPlayerInput is not available in this ArcaneMP version"); downLocked = on; return; }
    if (on) LocalPlayer.stopPlayerInput(); else LocalPlayer.restorePlayerInput();
    downLocked = on;
    console.log(`[${RES}] ${on ? "unconscious: controls locked" : "awake: controls back"}`);
  } catch (e) { err(on ? "stopPlayerInput" : "restorePlayerInput", e); }
}
Events.on("sxhud:sound", (raw) => { const d = parse(raw); if (d) ui("v:sound", d, true); }); // v3.1.0 ปุ่ม "ฟัง" ในเมนูแอดมิน
Events.on("sxhud:edit", (raw) => { const d = parse(raw) || {}; if (view === null) openView(); setEdit(d.on !== false); });

// ---------------------------------------------------------------------
// มานา: ร่ายเวท = หักมานา · มานาหมด = ปิดการร่าย
// ---------------------------------------------------------------------
let otherUi = false, blocking = false;
Events.on("portkey:uiOpen", (open) => { otherUi = !!open; });
Events.on("localSpellCast", (spell) => {
  if (otherUi) return;
  toServer("sxhud:cast", { spell: String(spell || "") });
});
function setBlock(on) {
  if (on === blocking) return;
  try {
    if (on) Spells.blockCasts(null, { fizzle: true });
    else Spells.unblockCasts();
    blocking = on;
  } catch (e) { err(on ? "Spells.blockCasts" : "Spells.unblockCasts", e); }
}

// ---------------------------------------------------------------------
// ซ่อน UI ของเกม
// ---------------------------------------------------------------------
let hiddenGroups = [];
const KEEP_ALWAYS = /time|clock/i;   // เหลือเวลาไว้เสมอ
// v2.2.1: ซ่อน UI ของเกมทุกส่วนเสมอ (ไม่มีสวิตช์) ยกเว้นเวลา
function wantHide(g) { return !KEEP_ALWAYS.test(g); }
// v2.2.3: รายการจากเกมอาจเป็นชื่อ (string) หรือ object ที่มีชื่ออยู่ข้างใน → ดึงชื่อออกมาให้ถูก
let rawSample = [];
function nameOf(g) {
  if (typeof g === "string") return g;
  if (g && typeof g === "object") for (const k of ["name", "id", "group", "key"]) if (typeof g[k] === "string" || typeof g[k] === "number") return String(g[k]);
  return String(g);
}
function groups() {
  try {
    const raw = Hud.groups() || [];
    rawSample = raw.slice(0, 5).map((g) => { try { return typeof g === "string" ? g : JSON.stringify(g); } catch { return String(g); } });
    return raw.map(nameOf);
  } catch (e) { noteErr("Hud.groups", e); return []; }
}
// error ล่าสุดของการซ่อน (ให้ /checkhud แสดงในแชท ไม่เงียบ)
let hideErr = "", hideMode = "none", allHidden = false;
function noteErr(what, e) { hideErr = `${what}: ${e && e.message ? e.message : e}`; err(what, e); }
function hideAll() {
  // ซ่อน HUD ของเกมทั้งชุด (นาฬิกาเป็นของ sixski-admin ไม่ใช่ของเกม จึงยังอยู่)
  try {
    if (typeof Hud.setVisible !== "function") { hideErr = "Hud.setVisible not available"; return false; }
    const r = Hud.setVisible(false);
    if (r === false) { hideErr = "Hud.setVisible(false) returned false"; return false; }
    allHidden = true; return true;
  } catch (e) { noteErr("Hud.setVisible", e); return false; }
}
let nativeRuns = 0;
function applyNative() {
  nativeRuns++;
  const gs = groups();
  let ok = 0, fail = 0;
  for (const g of gs) {
    if (!wantHide(g)) continue;
    try {
      const r = Hud.hideGroup(g);
      if (r === false) { fail++; hideErr = `Hud.hideGroup ${g} returned false`; continue; }
      ok++; if (!hiddenGroups.includes(g)) hiddenGroups.push(g);
    } catch (e) { fail++; noteErr(`Hud.hideGroup ${g}`, e); }
  }
  // ซ่อนทีละส่วนไม่ได้เลย (หรือเกมไม่ส่งรายชื่อมา) → ซ่อนทั้งชุดแทน · สั่งซ้ำทุกรอบเผื่อเกมเปิดกลับมาเอง
  if (ok === 0 && (fail > 0 || gs.length === 0)) { hideMode = hideAll() ? "all (Hud.setVisible)" : "FAIL"; }
  else if (ok > 0) hideMode = fail ? `groups (${fail} failed)` : "groups";
}
// v2.2.4: ไม่ต้องรอค่าจากเซิร์ฟ (ไม่มีสวิตช์แล้ว) · เริ่มซ่อนทันทีและซ้ำทุก 3 วินาที
// ถ้า setInterval ใช้ไม่ได้ ใช้ setTimeout ต่อกันเป็นวงแทน
const safeApply = () => { try { applyNative(); } catch (e) { noteErr("applyNative", e); } };
let nativeTimer = null, nativeLoop = null, stopped = false;
try { nativeTimer = setInterval(safeApply, 3000); } catch (e) { noteErr("setInterval", e); }
if (nativeTimer === null || nativeTimer === undefined) {
  const loop = () => { if (stopped) return; safeApply(); try { nativeLoop = setTimeout(loop, 3000); } catch (e) { noteErr("setTimeout", e); } };
  loop();
}
safeApply();

// ---------------------------------------------------------------------
// H = ซ่อน/แสดง HUD
// ---------------------------------------------------------------------
function toggleHidden() {
  if (otherUi || editing) return;
  const hidden = !(state && state.hidden);
  if (state) state.hidden = hidden;
  ui("v:state", state, true);
  toServer("sxhud:hidden", { hidden });
}
try { Key.bind("h", "down", toggleHidden); } catch (e) { try { Key.bind("h", toggleHidden); } catch (e2) { err("Key.bind h", e2); } }

// /checkhud: รายงานฝั่งผู้เล่นกลับไปให้เซิร์ฟพิมพ์ในแชท
Events.on("sxhud:diag", () => {
  safeApply(); // สั่งซ่อนทันทีหนึ่งรอบก่อนรายงาน
  const gs = groups();
  toServer("sxhud:diag", { lines: [
    `HUD page: ${view !== null ? (ready ? "OK" : "loading") : "FAIL - cannot open ui/hud.html"}`,
    `Game HUD groups: ${gs.length} found, ${hiddenGroups.length} hidden - mode: ${hideMode}`,
    `Game HUD names: ${rawSample.length ? rawSample.join(", ").slice(0, 150) : "-"}`,
    `Game HUD error: ${hideErr || "none"} - hide runs: ${nativeRuns} - server conf: ${conf ? "received" : "NOT received"}`,
    `HUD motion: ${conf && conf.hud && conf.hud.sway === false ? "off" : perf || "not measured yet"}`,
    `Hurt sound last played: ${sound || "none yet"}`,
    `Spell block: ${blocking ? "ON (out of mana)" : "off"}`,
  ] });
});

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  stopped = true;
  try { if (nativeTimer !== null && nativeTimer !== undefined) clearInterval(nativeTimer); if (nativeLoop) clearTimeout(nativeLoop); } catch (e) { err("clear timer", e); }
  if (blocking) setBlock(false);
  for (const g of hiddenGroups) { try { Hud.showGroup(g); } catch (e) { err(`Hud.showGroup ${g}`, e); } }
  hiddenGroups = [];
  if (allHidden) { try { Hud.setVisible(true); } catch (e) { err("Hud.setVisible(true)", e); } allHidden = false; }
  closeView();
});

// v3.0.1 ขอค่าจากเซิร์ฟ · ข้อความแรกอาจหายตอนเพิ่งโหลด จึงขอซ้ำทุก 3 วินาทีจนกว่าจะได้ (ไม่เกิน 20 ครั้ง)
let helloN = 0;
function hello() {
  if (stopped || conf || helloN >= 20) return;
  helloN++;
  toServer("sxhud:hello", {});
  try { setTimeout(hello, 3000); } catch (e) { noteErr("setTimeout", e); }
}
hello();
})();
