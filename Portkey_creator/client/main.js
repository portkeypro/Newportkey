// =====================================================================
// Portkey_creator (ฝั่งผู้เล่น)  v1.13.0
// - v1.13.0 แปลงร่าง: เปิดหน้าแต่งตัวที่ร่างอีกเพศ (cfg.form) หรือร่างแปลงที่จำไว้
// - v1.12.0 แบบสำเร็จรูปเฉพาะที่แอดมินเลือก · ปรับส่วนสูงแล้วใส่ตัวที่แต่งไว้กลับทั้งตัวทุกครั้ง · ปิดหน้าแล้วแจ้งผลในแชต
// - v1.11.0 จำตัวที่แต่งไว้ล่าสุด: ปรับส่วนสูง / ก่อนบันทึก ถ้าเกมเปลี่ยนตัวละครไป (เช่น กลายเป็นผู้ชาย) ใส่ตัวที่แต่งไว้กลับ
// - v1.9.0 ส่วนสูง 90–110% (เซิร์ฟย่อขยายตัว) · ปุ่มย้อนกลับ 20 ขั้น · /hairinfo · เอาแถบแต่งหน้าออก
// - v1.7.0 เลือกสีเอง (สีผม สีคิ้ว สีหนวด)
// - v1.3.0 ตัวละครใหม่: จดหมายตอบรับเข้าโรงเรียน (ui/letter.html) ขึ้นก่อน · กด ✕ หรือ Esc แล้วค่อยเปิดหน้าสร้างตัวละคร
// - เซิร์ฟสั่งเปิด (pkcreator:open): ยืนที่จุดสร้างตัวละคร · กล้องหน้าตัวละคร · เปิดหน้าแต่งตัว I–VI
// - ตัวเลือกทุกหมวดดึงจากเกม (Creator.getSchema) · รูปการ์ด/ช่องสีผมเป็นไฟล์ใน ui/img (ไม่ถ่ายจากในเกม) · หมวดตัวเลขเป็นแถบจุด
// - เวลาบนจอเราคนเดียว (World.setLocalOverride) · A / D หรือลากเมาส์ = หมุนตัว · Space / Ctrl = กล้องขึ้น / ลง · ลูกกลิ้ง = ซูม
// - บันทึก: เซิร์ฟตรวจก่อน แล้วค่อย Creator.commit · ข้าม: คืนหน้าตาเดิม
// - เห็นหน้าสร้างตัวละครของ Foundations ก่อนเกิด = บอกเซิร์ฟว่าเป็นตัวละครใหม่
// =====================================================================
const RES = "Portkey_creator";
const UI = `fw://resources/${RES}/ui/creator.html`;
const LETTER_UI = `fw://resources/${RES}/ui/letter.html`;

function parse(p) { if (typeof p !== "string") return p && typeof p === "object" ? p : {}; try { const v = JSON.parse(p); return v && typeof v === "object" ? v : {}; } catch { return {}; } }
// แจ้งเตือนกลาง (sixski-hud 3.2.0 ขึ้นไป) · ไม่มี = ใช้แบบเดิม
const noteOn = () => { try { return Events.listenerCount("portkey:note") > 0; } catch { return false; } };
const note = (d) => { if (!noteOn()) return false; try { Events.emit("portkey:note", JSON.stringify({ res: RES, ...d })); return true; } catch { return false; } };
function notify(text, ok) { if (note({ text: String(text), ok })) return; try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
const errText = (e) => (e && e.message) || String(e);
const reported = new Set();
function fail(what, e) {
  const line = `${what}${e ? `: ${errText(e)}` : ""}`;
  console.error(`[${RES}] ${line}`);
  if (reported.has(what)) return;   // แจ้งในแชตครั้งเดียวต่อเรื่อง
  reported.add(what);
  try { Events.emitServer("pkcreator:clientError", { msg: line.slice(0, 200) }); } catch { /* ส่งไม่ได้ก็ไม่เป็นไร */ }
}
// สถานะไว้ตอบ /creatorcam
const diag = { lastKey: "-", keyAt: 0, camCalls: 0, camOk: null, anchorOk: null, rotate: "-" };
let selfEmit = false;
function uiOpen(open) { selfEmit = true; try { Events.emit("portkey:uiOpen", open); } catch { /* ไม่เป็นไร */ } finally { selfEmit = false; } }

// ---------------------------------------------------------------------
// หมวด: จับคู่ชื่อหมวดของเกม -> แถบ I–VI (หมวดที่ไม่รู้จักไปอยู่ "อื่น ๆ" ในแถบ VI)
// ---------------------------------------------------------------------
const TABS = [
  { id: "preset", roman: "I", th: "แบบสำเร็จรูป" },
  { id: "face", roman: "II", th: "ใบหน้า" },
  { id: "hair", roman: "III", th: "ทรงผม" },
  { id: "skin", roman: "IV", th: "ผิวหน้า" },
  { id: "eyes", roman: "V", th: "ตาและคิ้ว" },
  { id: "final", roman: "VI", th: "ขั้นสุดท้าย" },
];
// [ทดสอบชื่อหมวด, แถบ, กลุ่ม (ปิดได้ในเมนูแอดมิน), ชื่อไทย]
const KNOWN = {
  preset: ["preset", "preset", "แบบสำเร็จรูป"], faceShape: ["face", "face", "รูปหน้า"], skin: ["face", "face", "สีผิว"], glasses: ["face", "glasses", "แว่นตา"],
  eyeColour: ["eyes", "eyes", "สีตา"],
  hairStyle: ["hair", "hairStyle", "ทรงผม"], hairColour: ["hair", "hairStyle", "สีผม"],
  facialHair: ["hair", "beard", "หนวดเครา"], facialHairColor: ["hair", "beard", "สีหนวด"],
  marking1: ["face", "cheek", "สีแก้ม"], marking0: ["skin", "freckles", "กระ / ไฝ"], marking2: ["skin", "scars", "แผลเป็น / ลวดลาย"],
  browShape: ["eyes", "eyes", "ทรงคิ้ว"], browColour: ["eyes", "eyes", "สีคิ้ว"],
};
const RULES = [
  [/preset|template|archetype/i, "preset", "preset", "แบบสำเร็จรูป"],
  [/glass|spectacle/i, "face", "glasses", "แว่นตา"],
  [/facialhair|beard|stubble|moustache|mustache/i, "hair", "beard", "หนวดเครา"],
  [/^hair/i, "hair", "hairStyle", "ผม"],
  [/brow|lash/i, "eyes", "eyes", "คิ้ว"],
  [/eye/i, "eyes", "eyes", "ตา"],
  [/freckle/i, "skin", "freckles", "กระ"],
  [/mole/i, "skin", "moles", "ไฝ"],
  [/scar/i, "skin", "scars", "แผลเป็น"],
  [/mark|tattoo|birth|complexion|blemish/i, "skin", "mark", "ปาน / ลวดลาย"],
  [/voice|pitch/i, "final", "voice", "เสียง"],
  [/face|head|skin|jaw|nose|mouth|lip|chin|cheek|ear|body|gender|sex|tone/i, "face", "face", "ใบหน้า"],
];
// หมวดที่ไม่ให้เลือกในหน้าสร้างตัวละคร: แต่งหน้าทั้งหน้าจากมอด (v1.9.0 เอาออก) · ค่าที่ติดหน้าอยู่ไม่ถูกล้าง
const REMOVED = new Set(["marking3"]);
// ---------------------------------------------------------------------
// v1.7.0 เลือกสีเอง "#rrggbb": สีผม / สีคิ้ว (และ "hair" = ตามสีผม) เมื่อเกมบอกว่ารับ · สีหนวดรับเมื่อมี facialHair
// ---------------------------------------------------------------------
const HEX_RE = /^#[0-9a-f]{6}$/i;
function hexKeys() {
  const c = caps() || {};
  return { hairColour: c.hairColourHex === true, browColour: c.browColourHex === true, facialHairColor: c.facialHair === true, eyeColour: c.eyeColourHex === true };
}
const COLOR_RE = /colou?r|tint|tone|^skin$/i;
// ตำแหน่งแรก = ไม่มี / สีเดิมของเกม (ค่าว่าง)
const EMPTY_FIRST = new Set(["glasses", "facialHair", "facialHairColor"]);
// ค่าปัจจุบันของหมวดที่ล้างได้ อยู่นอก selections (แบบเดียวกับ hmp-characters)
const OUTSIDE = { glasses: "faceGear", facialHair: "facialHair", facialHairColor: "facialHairColor" };
const curOf = (state, key) => ((OUTSIDE[key] && state && state[OUTSIDE[key]] !== undefined ? state[OUTSIDE[key]] : state && state.selections && state.selections[key]) || "");
const optionsOf = (key, opts) => (EMPTY_FIRST.has(key) ? ["", ...(opts || [])] : (opts || []));
function classify(key) {
  if (KNOWN[key]) { const [tab, group, th] = KNOWN[key]; return { tab, group, th }; }
  for (const [re, tab, group, th] of RULES) if (re.test(key)) return { tab, group, th: `${th} (${key})` };
  return { tab: "final", group: "other", th: `อื่น ๆ (${key})` };
}
function sectionOrder(key) { return COLOR_RE.test(key) ? 1 : 0; }
// v1.3.2 สีผิว: แบบ 1–24 ของเกม / แบบ 25 ขึ้นไป = มอด แยกเป็นหมวด "สีผิวมอด" (ในเกมยังเป็นหมวดเดียวกัน เลือกได้ทีละแบบ)
const SKIN_BASE = 24;
// ลำดับหมวดในแถบ (ที่ไม่อยู่ในรายการ เรียงตามกลุ่มเหมือนเดิม ต่อท้าย)
const PLACE = ["faceShape", "skin", "skin:mod", "marking1", "glasses", "hairStyle", "hairColour", "facialHair", "facialHairColor"];   // v1.14.0 ทรงผมอยู่บนหนวด
const placeOf = (s) => { const i = PLACE.indexOf(s.part ? `${s.key}:${s.part}` : s.key); return i < 0 ? PLACE.length : i; };

// ---------------------------------------------------------------------
// สถานะ
// ---------------------------------------------------------------------
let sess = null;     // { cfg, view, ready, yaw, dist, hour, saving, began }
const held = { input: 0 };
function lockControls(on) {
  try { Game.lockControls(on); } catch { /* ไม่เป็นไร */ }
  if (on) { if (held.input++ === 0) { try { LocalPlayer.stopPlayerInput(); } catch { /* ไม่เป็นไร */ } } }
  else if (held.input > 0 && --held.input === 0) { try { LocalPlayer.restorePlayerInput(); } catch { /* ไม่เป็นไร */ } }
}
function caps() { try { return Creator.getCapabilities(); } catch { return null; } }

// v1.22.0 บัตรศัลยกรรม: เลือกได้เฉพาะหมวดนี้ + ส่วนสูง + เสียง
const SURGERY = new Set(["faceShape", "skin", "eyeColour", "marking2"]);
const notInCard = (key) => !!(sess && sess.cfg.surgery && !SURGERY.has(key));
const ROMAN = ["I", "II", "III", "IV", "V", "VI"];
function buildData() {
  let schema = null, state = null;
  try { schema = Creator.getSchema(); state = Creator.getState(); } catch (e) { fail("read Creator schema failed", e); return null; }
  if (!schema || !schema.categories || !state) return null;
  const sel = state.selections || {};
  const hidden = new Set((sess && sess.cfg.hidden) || []);
  const tabs = TABS.map((t) => ({ ...t, sections: [] }));
  const hx = hexKeys();
  const byId = Object.fromEntries(tabs.map((t) => [t.id, t]));
  for (const key of Object.keys(schema.categories)) {
    const cat = schema.categories[key];
    if (!cat || !Array.isArray(cat.options) || !cat.options.length || REMOVED.has(key) || notInCard(key)) continue;
    const c = classify(key);
    if (hidden.has(c.group)) continue;
    const opts = optionsOf(key, cat.options);
    const cur = curOf(state, key);
    const index = opts.indexOf(cur);
    const sec = { key, th: c.th, group: c.group, color: COLOR_RE.test(key), count: opts.length, index, emptyFirst: EMPTY_FIRST.has(key) };
    if (c.group === "preset" && Array.isArray(sess.cfg.presets) && sess.cfg.presets.length) sec.only = sess.cfg.presets.filter((i) => Number.isInteger(i) && i >= 0 && i < opts.length);
    if (hx[key]) { sec.hexPick = true; if (typeof cur === "string" && (HEX_RE.test(cur) || cur === "hair")) sec.hex = cur; }
    if (key === "skin" && opts.length > SKIN_BASE) {
      byId[c.tab].sections.push({ ...sec, to: SKIN_BASE - 1 }, { ...sec, th: "สีผิวมอด", part: "mod", from: SKIN_BASE });
    } else byId[c.tab].sections.push(sec);
  }
  for (const t of tabs) t.sections.sort((a, b) => placeOf(a) - placeOf(b) || a.group.localeCompare(b.group) || sectionOrder(a.key) - sectionOrder(b.key) || a.key.localeCompare(b.key));
  const c = caps() || {};
  const voice = state.voice && typeof state.voice === "object" ? { tone: Number(state.voice.tone) || 0, pitch: Number(state.voice.pitch) || 0 } : null;
  return {
    create: !!sess.cfg.create, form: !!sess.cfg.form, pronoun: c.pronoun === true && !sess.cfg.form && !sess.cfg.surgery, currentPronoun: c.pronoun === true ? currentPronoun() : "",
    voice: typeof Creator.setVoice === "function" && !hiddenVoice() ? voice || { tone: 0, pitch: 0 } : null,
    surgery: !!sess.cfg.surgery,
    tabs: sess.cfg.surgery ? tabs.filter((t) => t.sections.length || t.id === "final").map((t, i) => ({ ...t, roman: ROMAN[i] })) : tabs, hour: sess.hour, selfTime: !!sess.cfg.selfTime,
    thai: !!sess.cfg.thai, thaiRequired: !!sess.cfg.thaiRequired, name: sess.cfg.name || "", thaiName: sess.cfg.thaiName || "", profile: sess.cfg.profile || null, height: sess.heightPct, heightOk: sess.cfg.heightOk !== false, heightLater: !!sess.cfg.heightLater, undo: sess.undo.length, nationalities: Array.isArray(sess.cfg.nationalities) ? sess.cfg.nationalities : [],
  };
}
// เพศ (witch/wizard) ที่ติดหน้าตาอยู่ตอนนี้
function currentPronoun() {
  let look = null;
  try { look = Creator.exportLook(); } catch (e) { fail("exportLook failed", e); return ""; }
  const p = look && look.pronoun;
  return p === "witch" || p === "wizard" ? p : "";
}
function hiddenVoice() { return !!(sess && sess.cfg.hidden && sess.cfg.hidden.includes("voice")); }
function push() {
  if (!sess || !sess.ready) return;
  const d = buildData();
  if (d) Web.emit(sess.view, "ck:data", d);
}

// ---------------------------------------------------------------------
// เปิด / ปิด
// ---------------------------------------------------------------------
function openFailed(reason) {
  fail(`cannot open creator: ${reason}`);
  notify("เปิดหน้าสร้างตัวละครไม่ได้ แจ้งแอดมินได้เลย");
  Events.emitServer("pkcreator:openFailed", { reason });
}
function open(cfg) {
  if (sess) { fail("open requested while already open"); return; }
  stopFallWatch();
  const c = caps();
  if (!c || !c.session || !c.schema || !c.state || !c.patch) return openFailed("Creator API missing (update ArcaneMP)");
  let active = false;
  try { active = Creator.isActive(); } catch { active = false; }
  if (active) { try { Creator.cancel(); } catch (e) { fail("cancel previous Creator session failed", e); } }
  let began = false;
  try { began = Creator.begin({ preserveCurrent: true }); } catch (e) { fail("Creator.begin failed", e); }
  if (!began) return openFailed("Creator.begin returned false");
  const cam = cfg.camera || { dist: 200, height: 45, pitch: -3, fov: 34 };
  sess = { undo: [], heightPct: cleanHeight(cfg.height) || 100, cfg, view: null, ready: false, shift: 0, yaw: cfg.spot ? cfg.spot.yaw || 0 : 0, dist: cam.dist, cam, height: Math.min(CAM_HIGH, Math.max(CAM_LOW, Number(cam.height) || 45)), held: {}, hour: cfg.hour, saving: false, at: null, typing: false };
  // ยืนตรงจุด (เซิร์ฟวาร์ปมาแล้ว) หรือตรงที่ยืนอยู่
  let at = cfg.spot;
  if (!at) { try { const p = LocalPlayer.getPosition(); const r = LocalPlayer.getRotation(); if (p) at = { x: p.x, y: p.y, z: p.z - 95, yaw: r && Number.isFinite(r.yaw) ? r.yaw : 0 }; } catch (e) { fail("read position failed", e); } }
  sess.at = at || null;
  if (at) sess.yaw = at.yaw || 0;
  // ตำแหน่งก่อนเปิด (กลางตัว) ไว้กันตกแมปตอนปิด · แต่งตรงที่ยืน = ตรึงทันทีแบบร้านตัดผม / วาร์ปไปจุด = รอวาร์ปเสร็จก่อน
  if (!cfg.spot && at) sess.start = { x: at.x, y: at.y, z: at.z + 95, yaw: at.yaw || 0 };
  // v1.3.1 แบบร้านตัดผม: หยุดการเดินก่อน แล้วค่อยตรึง · วาร์ปไปจุด = รอถึงจริง แล้วตรึงตรงที่ตัวยืนจริง (ไม่ใช้ความสูงที่บันทึกไว้)
  lockControls(true);
  diag.arrived = null; diag.spotGap = null;
  if (cfg.spot) waitArrive(cfg.spot); else anchor();
  applyTime();   // กล้องตั้งตอนหน้าต่างพร้อม (ck:ready) แบบร้านตัดผม
  let id;
  try { id = Web.createView(UI, { focus: true, zIndex: 130 }); } catch (e) { fail("create view failed", e); close(false); Events.emitServer("pkcreator:openFailed", { reason: "createView failed" }); return; }
  sess.view = id;
  uiOpen(true);
  Web.on(id, "ck:ready", () => { if (!sess || sess.view !== id) return; sess.ready = true; if (!sess.formDone) formStart(); if (!sess.kept) keepNow(); push(); applyCamera(); setTimeout(applyCamera, 500); });
  Web.on(id, "ck:cam", (raw) => { if (!sess || sess.view !== id) return; const sh = Number(parse(raw).shift); if (Number.isFinite(sh)) { sess.shift = Math.max(-200, Math.min(200, sh)); applyCamera(); } });
  Web.on(id, "ck:opt", (raw) => { if (sess && sess.view === id) pick(parse(raw)); });
  Web.on(id, "ck:hex", (raw) => { if (sess && sess.view === id) pickHex(parse(raw)); });
  Web.on(id, "ck:undo", () => { if (sess && sess.view === id) undo(); });
  Web.on(id, "ck:height", (raw) => {
    if (!sess || sess.view !== id || sess.cfg.heightOk === false || sess.swapping) return;
    const pct = cleanHeight(parse(raw).pct);
    if (pct === null || pct === sess.heightPct) return;
    remember();
    clearTimeout(sess.keepTimer);
    if (!sess.kept) keepNow();
    sess.heightPct = pct;
    sendHeight();
    push();
  });
  Web.on(id, "ck:hour", (raw) => { if (!sess || sess.view !== id || !sess.cfg.selfTime) return; const h = Math.trunc(Number(parse(raw).hour)); if (h >= 0 && h <= 23) { sess.hour = h; applyTime(); } });
  Web.on(id, "ck:rotate", (raw) => { if (sess && sess.view === id) turnBy(Number(parse(raw).yaw) || 0); });
  Web.on(id, "ck:typing", (raw) => { if (sess && sess.view === id) { sess.typing = parse(raw).on === true; if (sess.typing) sess.held = {}; } });
  Web.on(id, "ck:keys", (raw) => { if (!sess || sess.view !== id) return; const d = parse(raw); sess.held = { l: d.l === true, r: d.r === true, up: d.up === true, down: d.down === true }; if (d.k) { diag.lastKey = String(d.k).slice(0, 12); diag.keyAt = Date.now(); } });
  Web.on(id, "ck:zoom", (raw) => { if (!sess || sess.view !== id) return; sess.dist = Math.min(500, Math.max(80, sess.dist + (Number(parse(raw).d) || 0))); applyCamera(); });
  Web.on(id, "ck:save", (raw) => {
    if (!sess || sess.view !== id || sess.saving) return;
    const d = parse(raw);
    if (sess.swapping) { Web.emit(sess.view, "ck:toast", { msg: "กำลังเปลี่ยนร่าง รอสักครู่นะ", ok: false }); return; }
    sess.saving = true;
    // เพิ่งเลือกแบบ (ยังไม่ได้จำ) = รอจำก่อน แล้วค่อยเช็ก
    if (sess.keepPending) { const s0 = sess; setTimeout(() => { if (sess !== s0) return; saveNow(d); }, KEEP_MS + 100); return; }
    saveNow(d);
  });
  const saveNow = (d) => {
    if (!sess || sess.view !== id) return;
    sess.saving = true;
    // ก่อนบันทึก: หน้าตายังเป็นตัวที่แต่งไว้ไหม (ไม่ตรง = ใส่กลับแล้วรอเกมใส่ให้ก่อน)
    const fixed = sess.kept ? restoreKept("save", !!sess.rescaledFull) : 0;
    if (fixed < 0 && sess.ready) Web.emit(sess.view, "ck:toast", { msg: "หน้าตาไม่ตรงกับที่แต่งไว้ ลองเลือกแบบใหม่อีกครั้งก่อนบันทึก", ok: false });
    if (fixed < 0) { sess.saving = false; return; }
    const go = () => { if (sess && sess.view === id) sendSave(d); };
    if (fixed > 0) setTimeout(go, 500); else go();
  };
  const sendSave = (d) => {
    const c = caps() || {};
    const out = { thai: String(d.thai || "").slice(0, 40), pronoun: String(d.pronoun || "").slice(0, 10), needPronoun: c.pronoun === true };
    if (d.birthMonth != null || d.birthDay != null || d.nationality) Object.assign(out, { birthDay: Number(d.birthDay) || 0, birthMonth: Number(d.birthMonth) || 0, nationality: String(d.nationality || "").slice(0, 40) });
    if (sess.cfg.create) Object.assign(out, { first: String(d.first || "").slice(0, 32), last: String(d.last || "").slice(0, 32) });
    if (sess.kept && sess.kept.gender) out.gender = sess.kept.gender;
    Events.emitServer("pkcreator:save", out);
    setTimeout(() => { if (sess) sess.saving = false; }, 3000);
  };
  Web.on(id, "ck:voice", (raw) => {
    if (!sess || sess.view !== id || hiddenVoice() || typeof Creator.setVoice !== "function") return;
    const d = parse(raw);
    const tone = Math.max(0, Math.min(1, Math.trunc(Number(d.tone)) || 0)), pitch = Math.max(-2, Math.min(2, Math.trunc(Number(d.pitch)) || 0));
    try { Creator.setVoice({ tone, pitch }); } catch (e) { fail("setVoice failed", e); return; }
    try { if (typeof Creator.previewVoice === "function") Creator.previewVoice(); } catch { /* ฟังตัวอย่างไม่ได้ก็ไม่เป็นไร */ }
  });
  Web.on(id, "ck:skip", () => { if (sess && sess.view === id) Events.emitServer("pkcreator:skip", {}); });
}
// v1.13.0 แปลงร่าง: ใส่ร่างแปลงที่จำไว้ หรือแบบสำเร็จรูปตัวแรกของอีกเพศ (รหัสแบบขึ้นต้น BodyMale / BodyFemale)
const SWAP_MS = 900, SWAP_TRIES = 6;
function formStart() {
  const s = sess, f = s && s.cfg.form;
  if (!f) return;
  s.formDone = true;
  if (f.on) return;   // แปลงอยู่แล้ว = แต่งต่อจากตัวที่เห็น
  const want = f.gender === "female" ? "female" : "male";
  let n = 0;
  if (f.look && typeof Creator.importLook === "function") { try { Creator.importLook(f.look); n = 1; } catch (e) { fail("importLook of the transformed look failed", e); } }
  if (!n) {
    let opts = [];
    try { opts = Creator.getSchema().categories.preset.options || []; } catch (e) { fail("read body presets failed", e); }
    const id = opts.find((o) => (want === "male" ? /^bodymale/i : /^bodyfemale/i).test(o)) || opts.find((o) => (want === "male" ? /(^|[^e])male/i : /female/i).test(o));
    if (id) { try { n = Creator.applyPatch({ preset: id }); } catch (e) { fail("apply body preset failed", e); n = 0; } }
  }
  if (n === false || n < 1) { formMiss(want); return; }
  s.swapping = true;
  let left = SWAP_TRIES;
  const look = () => {
    if (sess !== s) return;
    const g = genderNow(), ok = !g || g === (f.look ? f.look.gender || want : want);
    if (!ok && --left > 0) { setTimeout(look, SWAP_MS); return; }
    s.swapping = false; clearTimeout(s.keepTimer); s.keepPending = false; s.undo.length = 0;
    keepNow(); push(); applyCamera();
    if (!ok) formMiss(want);
  };
  setTimeout(look, SWAP_MS);
}
function formMiss(want) {
  fail(`the game did not switch the body to ${want}`);
  if (sess && sess.ready) Web.emit(sess.view, "ck:toast", { msg: `เกมยังไม่สลับร่างให้ เลือกแบบสำเร็จรูปของ${want === "male" ? "ผู้ชาย" : "ผู้หญิง"}ในแถบ I เองได้เลย`, ok: false });
}
// keep = commit แล้ว (ไม่ต้อง cancel)
function close(keep) {
  if (!sess) return;
  const s = sess;
  if (s.rescaled) Events.emitServer("pkcreator:restoreReport", { restore: String(diag.restore || "-").slice(0, 120), kept: (s.kept && s.kept.gender) || "", now: genderNow() });
  sess = null;
  if (!keep) { try { if (Creator.isActive()) Creator.cancel(); } catch (e) { fail("Creator.cancel failed", e); } }
  try { CreatorPreview.restoreCamera(); } catch (e) { fail("restore camera failed", e); }
  try { World.clearLocalOverride(); } catch (e) { fail("clear local time failed", e); }
  try { LocalPlayer.releaseAnchor(); } catch (e) { fail("release anchor failed", e); }
  lockControls(false);
  if (s.start) {
    // แต่งตรงที่ยืน: ขอเซิร์ฟวางลงพื้นตรงที่ยืนอยู่ (ถ้าลอยค้างจะลงพื้นทันที) แล้วเฝ้ากันตกแมป
    let p = null;
    try { p = LocalPlayer.getPosition(); } catch { p = null; }
    if (p && Number.isFinite(p.z)) Events.emitServer("pkcreator:settle", { x: p.x, y: p.y, z: p.z, yaw: s.yaw || 0 });
    watchFall(s.start);
  }
  if (s.view !== null) { try { Web.destroyView(s.view); } catch { /* ปิดไปแล้ว */ } uiOpen(false); }
}
// กันตกแมป: 3 วินาทีหลังปิด ถ้าตัวต่ำกว่าตอนเปิดเกิน 3 ม. = ขอเซิร์ฟวางกลับบนพื้นที่เดิม
const FALL_CM = 300, FALL_WATCH_MS = 3000;
let fallTimer = null;   // ตัวเฝ้าตกแมปมีได้ตัวเดียว (เปิดใหม่ = หยุดตัวเก่า)
function stopFallWatch() { if (fallTimer) { clearInterval(fallTimer); fallTimer = null; } }
function watchFall(start) {
  stopFallWatch();
  const until = Date.now() + FALL_WATCH_MS;
  const t = fallTimer = setInterval(() => {
    let p = null;
    try { p = LocalPlayer.getPosition(); } catch { p = null; }
    if (p && Number.isFinite(p.z) && p.z < start.z - FALL_CM) {
      stopFallWatch();
      console.error(`[${RES}] fell ${Math.round(start.z - p.z)} cm after closing the creator: asking the server to put us back`);
      Events.emitServer("pkcreator:fell", start);
      return;
    }
    if (Date.now() > until && fallTimer === t) stopFallWatch();
  }, 200);
}
const ARRIVE_CM = 200, ARRIVE_MS = 3000;
function waitArrive(spot) {
  const s = sess, until = Date.now() + ARRIVE_MS;
  const t = setInterval(() => {
    if (sess !== s) { clearInterval(t); return; }
    let p = null;
    try { p = LocalPlayer.getPosition(); } catch { p = null; }
    const near = p && Number.isFinite(p.x) && Math.hypot(p.x - spot.x, p.y - spot.y) <= ARRIVE_CM;
    if (!near && Date.now() < until) return;
    clearInterval(t);
    diag.arrived = !!near;
    if (p && Number.isFinite(p.z)) {
      s.at = { x: p.x, y: p.y, z: p.z - 95, yaw: spot.yaw || 0 };   // ตรึงตรงที่ตัวยืนจริง
      diag.spotGap = Math.round(p.z - 95 - spot.z);
    }
    if (!near) fail("did not reach the creation spot within 3s");
    anchor();
  }, 150);
}
// ตรึงไม่ได้ครั้งเดียว = เลิกตรึง (ไม่ตรึงซ้ำทุกครั้งที่หมุน) แล้วหมุนด้วย CreatorPreview.rotate แทน
function anchor() {
  if (!sess || !sess.at || sess.noAnchor) return;
  const a = sess.at;
  let ok = false;
  try { ok = LocalPlayer.anchor({ x: a.x, y: a.y, z: a.z, yaw: sess.yaw }) !== false; } catch (e) { fail("anchor failed", e); ok = false; }
  if (!ok) { sess.noAnchor = true; fail("anchor refused"); }
  diag.anchorOk = ok;
}
function turnBy(deg) {
  if (!sess || !deg) return;
  sess.yaw = (((sess.yaw + deg) % 360) + 360) % 360;
  if (sess.at && !sess.noAnchor) { anchor(); diag.rotate = "anchor"; if (diag.anchorOk) return; }
  // ตรึงตัวไม่ได้ = ใช้คำสั่งหมุนของหน้าสร้างตัวละคร (แบบ Foundations)
  try { if (typeof CreatorPreview.rotate === "function") { CreatorPreview.rotate(deg); diag.rotate = "preview"; } } catch (e) { fail("CreatorPreview.rotate failed", e); }
}
function applyCamera() {
  if (!sess) return;
  try { CreatorPreview.setCamera({ dist: sess.dist, height: sess.height, pitch: sess.cam.pitch, fov: sess.cam.fov, shift: sess.shift || 0 }); diag.camCalls++; diag.camOk = true; } catch (e) { diag.camOk = false; fail("set camera failed", e); }
}
function applyTime() {
  if (!sess) return;
  if (typeof World === "undefined" || !World || typeof World.setLocalOverride !== "function") return;
  const o = { hour: sess.hour, minute: 0 };
  if (sess.cfg.clearWeather) o.weather = "Clear";
  try { World.setLocalOverride(o); } catch (e) { fail("set local time failed", e); }
}
function pick(d) {
  if (!sess || !d || sess.swapping) return;
  let schema = null;
  try { schema = Creator.getSchema(); } catch (e) { return fail("read schema failed", e); }
  const key = String(d.key || "");
  const cat = schema && schema.categories && schema.categories[key];
  if (!cat || REMOVED.has(key) || notInCard(key)) return;
  if (sess.cfg.hidden && sess.cfg.hidden.includes(classify(key).group)) return;
  const opts = optionsOf(key, cat.options);
  const i = Math.trunc(Number(d.index));
  if (!(i >= 0 && i < opts.length)) return;
  if (classify(key).group === "preset" && Array.isArray(sess.cfg.presets) && sess.cfg.presets.length && !sess.cfg.presets.includes(i)) return;   // แบบที่แอดมินซ่อน
  let state = null;
  try { state = Creator.getState(); } catch { state = null; }
  if (state && curOf(state, key) === opts[i]) return;
  const mark = remember();
  let n = 0;
  try { n = Creator.applyPatch({ [key]: opts[i] }); } catch (e) { fail(`applyPatch ${key} failed`, e); n = 0; }
  if (n < 1) forget(mark); else { if (sess.kept) sess.kept.look[key] = opts[i]; if (key === "preset") sess.rescaleAt = 0; keepSoon(); }
  if (n < 1 && sess.ready) Web.emit(sess.view, "ck:toast", { msg: "เลือกแบบนี้ไม่ได้", ok: false });
  setTimeout(push, 150);
}
// v1.7.0 สีที่เลือกเอง: { key, value: "#rrggbb" | "hair" (สีคิ้วตามสีผม) }
function pickHex(d) {
  if (!sess || !d) return;
  const key = String(d.key || ""), value = String(d.value || "").toLowerCase();
  if (!hexKeys()[key] || notInCard(key)) return;
  if (sess.cfg.hidden && sess.cfg.hidden.includes(classify(key).group)) return;
  if (!(HEX_RE.test(value) || (key === "browColour" && value === "hair"))) return;
  const mark = remember(`hex:${key}`);   // ลากสีต่อเนื่อง = ย้อนกลับทีเดียว
  let n = 0;
  try { n = Creator.applyPatch({ [key]: value }); } catch (e) { fail(`applyPatch ${key} colour failed`, e); n = 0; }
  if (n < 1) forget(mark); else { if (sess.kept) sess.kept.look[key] = value; keepSoon(); }
  if (n < 1 && sess.ready) Web.emit(sess.view, "ck:toast", { msg: "ใช้สีนี้ไม่ได้", ok: false });
  clearTimeout(sess.hexTimer);
  sess.hexTimer = setTimeout(push, 250);
}
// ---------------------------------------------------------------------
// v1.9.0 ปุ่มย้อนกลับ: จำหน้าตาทั้งหมด + ส่วนสูงก่อนเปลี่ยนแต่ละครั้ง (สูงสุด 20 ขั้น)
// ---------------------------------------------------------------------
const UNDO_MAX = 20, UNDO_MERGE_MS = 1500;
const HEIGHT_MIN = 90, HEIGHT_MAX = 110;
const cleanHeight = (v) => { const n = Math.round(Number(v)); return n >= HEIGHT_MIN && n <= HEIGHT_MAX ? n : null; };
function snapshot() {
  let schema = null, state = null;
  try { schema = Creator.getSchema(); state = Creator.getState(); } catch (e) { fail("read Creator state for undo failed", e); return null; }
  if (!schema || !schema.categories || !state) return null;
  const look = {};
  for (const key of Object.keys(schema.categories)) look[key] = curOf(state, key);
  return { look, height: sess.heightPct };
}
// คืนขั้นที่เพิ่งจำ (ใช้กับ forget) · merge = ชื่อการเปลี่ยนที่รวมเป็นขั้นเดียวได้ (เช่น ลากสี)
function remember(merge) {
  if (!sess) return null;
  const now = Date.now(), top = sess.undo[sess.undo.length - 1];
  if (merge && top && top.merge === merge && now - top.at < UNDO_MERGE_MS) { top.at = now; return null; }
  const snap = snapshot();
  if (!snap) return null;
  const e = { ...snap, merge: merge || null, at: now };
  sess.undo.push(e);
  if (sess.undo.length > UNDO_MAX) sess.undo.shift();
  return e;
}
function forget(e) { if (sess && e && sess.undo[sess.undo.length - 1] === e) sess.undo.pop(); }
function undo() {
  if (!sess) return;
  const e = sess.undo.pop();
  if (!e) return;
  const r = applyLook(e.look, "undo");
  if (sess.kept) sess.kept.look = { ...e.look };
  if (r.bad) fail(`undo: game did not take ${r.bad} of ${r.tried} categories`);
  if (e.height !== sess.heightPct && sess.cfg.heightOk !== false) { sess.heightPct = e.height; keepNow(); sendHeight(); }
  keepSoon();
  setTimeout(push, 150);
}
// ใส่หน้าตาตามที่จำไว้ (เฉพาะหมวดที่ไม่ตรง) · แบบสำเร็จรูปเปลี่ยนทั้งหน้า: ใส่ก่อน แล้วค่อยเช็กหมวดอื่นใหม่แล้วใส่ทับ
function applyLook(look, why, force) {
  const changed = (keys) => {
    if (force) return keys;
    let state = null;
    try { state = Creator.getState(); } catch (err) { fail("read Creator state failed", err); }
    return keys.filter((k) => !state || curOf(state, k) !== look[k]);
  };
  let bad = 0, tried = 0;
  const put = (k) => {
    let n = 0;
    tried++;
    try { n = Creator.applyPatch({ [k]: look[k] }); } catch (err) { fail(`${why}: ${k} failed`, err); n = 0; }
    if (n < 1) bad++;
  };
  const keys = Object.keys(look);
  if (keys.includes("preset") && changed(["preset"]).length) put("preset");
  for (const k of changed(keys.filter((x) => x !== "preset"))) put(k);
  return { tried, bad };
}
// ---------------------------------------------------------------------
// v1.11.0 จำตัวที่แต่งไว้ล่าสุด (ทุกหมวด + ร่างชาย/หญิง) · ปรับส่วนสูงแล้วเกมสร้างตัวใหม่จากหน้าตาเก่าของเซิร์ฟ
// (ตัวละครใหม่ = ตัวผู้ชายของเกม) = ใส่ตัวที่แต่งไว้กลับ · ก่อนบันทึกเช็กอีกครั้ง
// ---------------------------------------------------------------------
const KEEP_MS = 300, RESCALE_QUIET_MS = 2500;
// หน้าตาทั้งตัวที่จำไว้ + หมวดที่เลือกหลังจำ + ส่วนสูงตามแถบตอนนี้
function lookFromKept(k) {
  const full = { ...k.full, presets: { ...((k.full && k.full.presets) || {}) }, scale: sess.heightPct / 100, scaleMode: "full" };
  // v1.18.0 เสื้อผ้า = ตามที่ใส่อยู่ตอนนี้ (ไม่ใส่ชุดที่จำไว้ตอนเปิด ซึ่งอาจเป็นชุดเริ่มต้นผู้ชาย)
  const now = fullLook();
  if (now && Array.isArray(now.gear)) full.gear = now.gear; else delete full.gear;
  for (const [key, v] of Object.entries(k.look)) {
    if (OUTSIDE[key]) full[OUTSIDE[key]] = v;
    else full.presets[key] = v;
  }
  return full;
}
// v1.18.0 ส่งแค่ส่วนสูง (เซิร์ฟย่อขยายแบบให้เห็นอย่างเดียวระหว่างแต่ง) ไม่ส่งหน้าตา / เสื้อผ้า
// (v1.17.0 ส่งหน้าตาทั้งตัว = เสื้อผ้าชุดเริ่มต้นผู้ชายติดไปด้วย)
function sendHeight() {
  if (!sess) return;
  if (!(sess.rescaleAt && Date.now() - sess.rescaleAt < RESCALE_QUIET_MS)) keepNow();
  sess.rescaleAt = Date.now();
  Events.emitServer("pkcreator:height", { pct: sess.heightPct });
}
function genderNow() {
  try { const l = Creator.exportLook(); return l && (l.gender === "male" || l.gender === "female") ? l.gender : ""; } catch { return ""; }
}
function fullLook() { try { const l = Creator.exportLook(); return l && typeof l === "object" ? l : null; } catch { return null; } }
function keepNow() {
  if (!sess) return;
  const snap = snapshot();
  if (!snap) return;
  const full = fullLook();
  sess.kept = { look: snap.look, gender: full && (full.gender === "male" || full.gender === "female") ? full.gender : "", full };
}
// จำหลังเกมใส่ให้แล้ว · ช่วงหลังย่อขยายตัวไม่จำ (หน้าตาอาจเป็นตัวที่เกมสร้างใหม่)
function keepSoon() {
  if (!sess) return;
  const s = sess;
  clearTimeout(s.keepTimer);
  s.keepPending = true;
  s.keepTimer = setTimeout(() => { s.keepPending = false; if (sess === s && !(s.rescaleAt && Date.now() - s.rescaleAt < RESCALE_QUIET_MS)) keepNow(); }, KEEP_MS);
}
// คืน จำนวนที่ต้องใส่กลับ (0 = ตรงอยู่แล้ว) · -1 = ทำไม่ได้
// force = ใส่ทั้งตัวเลยไม่ต้องเช็กก่อน (หลังย่อขยายตัว เกมอาจบอกว่าหน้าตาตรง ทั้งที่ตัวบนจอเป็นตัวเก่า)
function restoreKept(why, force) {
  if (!sess || !sess.kept) return 0;
  let active = false;
  try { active = Creator.isActive(); } catch { active = false; }
  if (!active) {
    fail(`creator session ended after ${why}: starting it again`);
    let ok = false;
    try { ok = Creator.begin({ preserveCurrent: true }); } catch (e) { fail("Creator.begin failed", e); }
    if (!ok) { diag.restore = `${why}: begin failed`; return -1; }
  }
  const k = sess.kept;
  let fixed = 0;
  if (force) {
    if (typeof Creator.importLook === "function" && k.full) {
      try { Creator.importLook(lookFromKept(k)); fixed++; } catch (e) { fail("importLook failed", e); }
    }
    const r0 = applyLook(k.look, `put look back after ${why}`, true);
    if (r0.bad) fail(`${why}: game did not take ${r0.bad} of ${r0.tried} categories`);
    fixed += r0.tried;
  } else fixed = applyLook(k.look, `put look back after ${why}`).tried;
  const g = genderNow();
  if (k.gender && g && g !== k.gender) {
    // ร่างผิด (เช่น ผู้หญิงกลายเป็นผู้ชาย) แต่ใส่ทีละหมวดไม่หาย = ใส่ทั้งตัวที่จำไว้ ส่วนสูงตามแถบตอนนี้
    if (typeof Creator.importLook === "function" && k.full) {
      try { Creator.importLook(lookFromKept(k)); fixed++; } catch (e) { fail("importLook failed", e); }
      fixed += applyLook(k.look, `put look back after ${why}`).tried;   // หมวดที่เลือกหลังจำทั้งตัว
    }
    const g2 = genderNow();
    if (g2 && g2 !== k.gender) { fail(`body is ${g2} but the creator look is ${k.gender} after ${why}`); diag.restore = `${why}: body still ${g2}`; return -1; }
  }
  if (fixed && !force) fail(`look changed after ${why}: put the creator look back (${fixed} categories)`);
  if (fixed) setTimeout(push, 150);
  diag.restore = `${why}: ${force ? `ใส่ทั้งตัวกลับแล้ว (${fixed})` : fixed ? `ใส่กลับ ${fixed}` : "ตรงอยู่แล้ว"} · ร่างตอนนี้ ${genderNow() || "-"}`;
  return fixed;
}
// v1.9.0 /hairinfo: ชื่อทรงผม / สีที่เลือกอยู่ตามที่เกมเรียก (ดูว่ามาจากมอดไหน)
const INFO_KEYS = ["hairStyle", "hairColour", "facialHair", "facialHairColor", "browShape", "browColour"];
function hairInfo() {
  const out = { open: !!sess, hex: hexKeys(), items: [] };
  if (!sess) return out;
  let schema = null, state = null;
  try { schema = Creator.getSchema(); state = Creator.getState(); } catch (e) { fail("read Creator state failed", e); return out; }
  const cats = (schema && schema.categories) || {};
  for (const key of INFO_KEYS) {
    if (!cats[key]) continue;
    const cur = curOf(state, key);
    const opts = optionsOf(key, cats[key].options);
    out.items.push({ key, id: String(cur || "").slice(0, 80), n: opts.indexOf(cur), count: opts.length, emptyFirst: EMPTY_FIRST.has(key) });
  }
  return out;
}

// ---------------------------------------------------------------------
// จากเซิร์ฟ
// ---------------------------------------------------------------------
// ---------------------------------------------------------------------
// v1.3.0 จดหมายตอบรับ: ขึ้นก่อนหน้าสร้างตัวละคร (cfg.letter) · ปิดแล้วค่อย open(cfg)
// เปิดจดหมายไม่ได้ = ข้ามไปหน้าสร้างตัวละครเลย (ไม่ให้ผู้เล่นค้าง)
// ---------------------------------------------------------------------
let letter = null;   // { view, cfg, timer }
const LETTER_MAX_MS = 10 * 60 * 1000;   // กันค้าง: 10 นาทีไม่กดปิด = ไปหน้าสร้างตัวละครเอง
function dropLetter() {
  if (!letter) return null;
  const l = letter;
  letter = null;
  clearTimeout(l.timer);
  try { Web.focusView(l.view, false); } catch { /* ไม่เป็นไร */ }
  try { Web.destroyView(l.view); } catch { /* ปิดไปแล้ว */ }
  return l;
}
function letterDone() {
  const l = dropLetter();
  if (!l) return;
  uiOpen(false);
  open(l.cfg);
}
function showLetter(cfg) {
  if (letter || sess) return false;
  let id = null;
  const fu = cfg && cfg.snds && typeof cfg.snds.flip === "string" ? cfg.snds.flip : "";   // v1.25.0 📍 เสียงที่แอดมินเลือก
  try { id = Web.createView(fu ? `${LETTER_UI}?flip=${encodeURIComponent(fu)}` : LETTER_UI, { focus: true, zIndex: 140 }); } catch (e) { fail("create letter view failed", e); return false; }
  if (id === null || id === undefined || (typeof id === "number" && id < 0)) { fail("create letter view failed"); return false; }
  letter = { view: id, cfg, timer: setTimeout(letterDone, LETTER_MAX_MS) };
  uiOpen(true);
  try { Web.focusView(id, true); } catch { /* ไม่เป็นไร */ }
  try { Web.on(id, "lt:gsnd", (raw) => { try { Events.emit("portkey:gsnd", typeof raw === "string" ? raw : JSON.stringify(raw || {})); } catch { /* ไม่มี Portkey_Effects */ } }); } catch { /* ไม่เป็นไร */ }
  try { Web.on(id, "lt:close", () => { if (letter && letter.view === id) letterDone(); }); } catch (e) { fail("letter events failed", e); dropLetter(); uiOpen(false); return false; }
  return true;
}
function onOpen(cfg) {
  if (cfg && cfg.letter && showLetter(cfg)) return;
  open(cfg);
}

Events.on("pkcreator:open", (raw) => onOpen(parse(raw)));
Events.on("pkcreator:close", () => { if (dropLetter()) uiOpen(false); close(false); });
Events.on("pkcreator:commit", (raw) => {
  if (!sess) return;
  const d = parse(raw);
  if (sess.cfg.create) {
    try { Creator.setName(String(d.first || ""), String(d.last || "")); } catch (e) { fail("Creator.setName failed", e); }
  }
  let ok = false;
  try { ok = Creator.commit() !== false; } catch (e) { fail("Creator.commit failed", e); ok = false; }
  if (!ok) { Events.emitServer("pkcreator:commitFailed", { reason: "Creator.commit returned false" }); return; }
  // หลัง commit Creator ปิดแล้ว: รอเซิร์ฟเก็บหน้าตาแล้วสั่ง close
  if (sess.ready) Web.emit(sess.view, "ck:saving", {});
});
Events.on("pkcreator:toast", (raw) => {
  const d = parse(raw);
  if (sess && sess.ready) Web.emit(sess.view, "ck:toast", d); else notify(String(d.msg || ""), d.ok);
});
// แอดมินตั้งจุด: ส่งตำแหน่งเท้า + ทิศที่หันอยู่
Events.on("pkcreator:where", () => {
  let p = null, r = null;
  try { p = LocalPlayer.getPosition(); r = LocalPlayer.getRotation(); } catch (e) { fail("read position failed", e); }
  if (!p) { Events.emitServer("pkcreator:where", {}); return; }
  Events.emitServer("pkcreator:where", { x: p.x, y: p.y, z: p.z - 95, yaw: r && Number.isFinite(r.yaw) ? r.yaw : 0 });
});
// /creatorcam: ส่งสถานะกล้อง / ปุ่ม กลับให้เซิร์ฟพิมพ์ในแชต
Events.on("pkcreator:diag", () => {
  const ago = diag.keyAt ? `${Math.round((Date.now() - diag.keyAt) / 1000)} วินาทีก่อน` : "ยังไม่เคยได้รับ";
  Events.emitServer("pkcreator:diag", {
    open: !!sess, ready: !!(sess && sess.ready), lastKey: diag.lastKey, keyAgo: ago, height: sess ? sess.height : null, dist: sess ? sess.dist : null,
    restore: diag.restore || "-", kept: sess && sess.kept ? sess.kept.gender || "?" : "-", camCalls: diag.camCalls, camOk: diag.camOk, anchorOk: diag.anchorOk, rotate: diag.rotate, arrived: diag.arrived, spotGap: diag.spotGap, noAnchor: !!(sess && sess.noAnchor), hasAt: !!(sess && sess.at), typing: !!(sess && sess.typing),
  });
});
// เซิร์ฟย่อขยายตัวแล้ว: เช็ก 2 รอบ (เกมอาจสร้างตัวใหม่ช้า)
Events.on("pkcreator:rescaled", (raw) => {
  const s = sess;
  if (!s) return;
  s.rescaled = true;
  // v1.18.0 ย่อขยายแบบให้เห็นอย่างเดียว = เช็กทีละหมวด (ใส่ทั้งตัวเฉพาะร่างผิดเพศ) · แบบเดิม = ใส่ทั้งตัวกลับทุกครั้ง
  const visual = !!parse(raw).visual;
  if (!visual) s.rescaledFull = true;
  for (const ms of [500, 1500]) setTimeout(() => { if (sess === s && !s.saving) restoreKept("height change", !visual); }, ms);
});
Events.on("pkcreator:hairinfo", () => { Events.emitServer("pkcreator:hairinfo", hairInfo()); });
Events.on("creatorChanged", () => { if (sess) push(); });

// ---------------------------------------------------------------------
// เห็นหน้าสร้างตัวละครของ Foundations (ไม่ใช่ของเรา) = บอกเซิร์ฟ (ส่งไม่เกินทุก 5 วินาที)
// ---------------------------------------------------------------------
let sawAt = 0;
setInterval(() => {
  if (sess) { applyTime(); return; }   // กัน resource อื่นเปลี่ยนเวลาบนจอระหว่างแต่ง
  let active = false;
  try { active = Creator.isActive(); } catch { active = false; }
  if (active && Date.now() - sawAt > 5000) { sawAt = Date.now(); Events.emitServer("pkcreator:sawCreator", {}); }
}, 1000);

// A / D หมุนตัว · Space / Ctrl กล้องขึ้น / ลง
// ตอนหน้าต่างเปิด ปุ่มเข้าหน้าต่าง ไม่เข้าเกม: หน้าต่างจับปุ่มแล้วส่ง ck:keys มา (A / D อ่านจากเกมด้วยเผื่อไว้)
const CAM_LOW = 5, CAM_HIGH = 140, CAM_STEP = 2;   // ความสูงกล้องเทียบกลางตัว: ต่ำสุดราวเอว · สูงสุดเหนือหัว
function liftBy(d) {
  if (!sess || !d) return;
  const h = Math.min(CAM_HIGH, Math.max(CAM_LOW, sess.height + d));
  if (h === sess.height) return;
  sess.height = h;
  applyCamera();
}
let gameKeysOk = true;
function gameKey(k) {
  if (!gameKeysOk) return false;
  try { return !!Key.isDown(k); } catch (e) { gameKeysOk = false; fail("Key.isDown failed (using window keys only)", e); return false; }
}
setInterval(() => {
  if (!sess || sess.typing) return;
  const h = sess.held || {};
  const l = h.l || gameKey("a"), r = h.r || gameKey("d");
  if (l && !r) turnBy(-4); else if (r && !l) turnBy(4);
  if (h.up && !h.down) liftBy(CAM_STEP); else if (h.down && !h.up) liftBy(-CAM_STEP);
}, 30);

Events.on("resourceStop", (name) => {
  if (name !== RES) return;
  if (dropLetter()) { uiOpen(false); Events.emitServer("pkcreator:cancel", {}); return; }
  if (!sess) return;
  Events.emitServer("pkcreator:cancel", {});
  close(false);
});
