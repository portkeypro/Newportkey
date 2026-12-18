// =====================================================================
// Portkey_creator (ฝั่งผู้เล่น)  v1.0.0
// - เซิร์ฟสั่งเปิด (pkcreator:open): ยืนที่จุดสร้างตัวละคร · กล้องหน้าตัวละคร · เปิดหน้าแต่งตัว I–VI
// - ตัวเลือกทุกหมวดดึงจากเกม (Creator.getSchema) · ช่องสี / การ์ด = รูปที่ถ่ายด้วย Portrait ของ ArcaneMP
// - เวลาบนจอเราคนเดียว (World.setLocalOverride) · A / D หรือลากเมาส์ = หมุนตัว · ลูกกลิ้ง = ซูม
// - บันทึก: เซิร์ฟตรวจก่อน แล้วค่อย Creator.commit · ข้าม: คืนหน้าตาเดิม
// - เห็นหน้าสร้างตัวละครของ Foundations ก่อนเกิด = บอกเซิร์ฟว่าเป็นตัวละครใหม่
// =====================================================================
const RES = "Portkey_creator";
const UI = `fw://resources/${RES}/ui/creator.html`;

function parse(p) { if (typeof p !== "string") return p && typeof p === "object" ? p : {}; try { const v = JSON.parse(p); return v && typeof v === "object" ? v : {}; } catch { return {}; } }
function notify(text) { try { Game.notify(text); } catch { /* HUD ยังไม่พร้อม */ } }
const errText = (e) => (e && e.message) || String(e);
function fail(what, e) { console.error(`[${RES}] ${what}${e ? `: ${errText(e)}` : ""}`); }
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
  marking1: ["skin", "mark", "ผิวหน้า"], marking0: ["skin", "freckles", "กระ / ไฝ"], marking2: ["skin", "scars", "แผลเป็น / ลวดลาย"],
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
const COLOR_RE = /colou?r|tint|tone|^skin$/i;
// ตำแหน่งแรก = ไม่มี / สีเดิมของเกม (ค่าว่าง)
const EMPTY_FIRST = new Set(["glasses", "facialHair", "facialHairColor"]);
// ค่าปัจจุบันของหมวดที่ล้างได้ อยู่นอก selections (แบบเดียวกับ hmp-characters)
const OUTSIDE = { glasses: "faceGear", facialHair: "facialHair", facialHairColor: "facialHairColor" };
const optionsOf = (key, opts) => (EMPTY_FIRST.has(key) ? ["", ...(opts || [])] : (opts || []));
function classify(key) {
  if (KNOWN[key]) { const [tab, group, th] = KNOWN[key]; return { tab, group, th }; }
  for (const [re, tab, group, th] of RULES) if (re.test(key)) return { tab, group, th: `${th} (${key})` };
  return { tab: "final", group: "other", th: `อื่น ๆ (${key})` };
}
function sectionOrder(key) { return COLOR_RE.test(key) ? 1 : 0; }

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

function buildData() {
  let schema = null, state = null;
  try { schema = Creator.getSchema(); state = Creator.getState(); } catch (e) { fail("read Creator schema failed", e); return null; }
  if (!schema || !schema.categories || !state) return null;
  const sel = state.selections || {};
  const hidden = new Set((sess && sess.cfg.hidden) || []);
  const tabs = TABS.map((t) => ({ ...t, sections: [] }));
  const byId = Object.fromEntries(tabs.map((t) => [t.id, t]));
  for (const key of Object.keys(schema.categories)) {
    const cat = schema.categories[key];
    if (!cat || !Array.isArray(cat.options) || !cat.options.length) continue;
    const c = classify(key);
    if (hidden.has(c.group)) continue;
    const opts = optionsOf(key, cat.options);
    const cur = (OUTSIDE[key] && state[OUTSIDE[key]] !== undefined ? state[OUTSIDE[key]] : sel[key]) || "";
    const index = opts.indexOf(cur);
    byId[c.tab].sections.push({ key, th: c.th, group: c.group, color: COLOR_RE.test(key), count: opts.length, index, emptyFirst: EMPTY_FIRST.has(key) });
  }
  for (const t of tabs) t.sections.sort((a, b) => a.group.localeCompare(b.group) || sectionOrder(a.key) - sectionOrder(b.key) || a.key.localeCompare(b.key));
  const c = caps() || {};
  const voice = state.voice && typeof state.voice === "object" ? { tone: Number(state.voice.tone) || 0, pitch: Number(state.voice.pitch) || 0 } : null;
  return {
    create: !!sess.cfg.create, pronoun: !!(sess.cfg.create && c.pronoun === true),
    voice: typeof Creator.setVoice === "function" && !hiddenVoice() ? voice || { tone: 0, pitch: 0 } : null,
    tabs, hour: sess.hour, selfTime: !!sess.cfg.selfTime,
    thai: !!sess.cfg.thai, thaiRequired: !!sess.cfg.thaiRequired, name: sess.cfg.name || "", thaiName: sess.cfg.thaiName || "",
  };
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
  const c = caps();
  if (!c || !c.session || !c.schema || !c.state || !c.patch) return openFailed("Creator API missing (update ArcaneMP)");
  let active = false;
  try { active = Creator.isActive(); } catch { active = false; }
  if (active) { try { Creator.cancel(); } catch (e) { fail("cancel previous Creator session failed", e); } }
  let began = false;
  try { began = Creator.begin({ preserveCurrent: true }); } catch (e) { fail("Creator.begin failed", e); }
  if (!began) return openFailed("Creator.begin returned false");
  const cam = cfg.camera || { dist: 200, height: 45, pitch: -3, fov: 34 };
  sess = { cfg, view: null, ready: false, yaw: cfg.spot ? cfg.spot.yaw || 0 : 0, dist: cam.dist, cam, hour: cfg.hour, saving: false, at: null };
  // ยืนตรงจุด (เซิร์ฟวาร์ปมาแล้ว) หรือตรงที่ยืนอยู่
  let at = cfg.spot;
  if (!at) { try { const p = LocalPlayer.getPosition(); const r = LocalPlayer.getRotation(); if (p) at = { x: p.x, y: p.y, z: p.z - 95, yaw: r && Number.isFinite(r.yaw) ? r.yaw : 0 }; } catch (e) { fail("read position failed", e); } }
  sess.at = at || null;
  if (at) sess.yaw = at.yaw || 0;
  setTimeout(anchor, 600);
  lockControls(true);
  applyCamera();
  applyTime();
  let id;
  try { id = Web.createView(UI, { focus: true, zIndex: 130 }); } catch (e) { fail("create view failed", e); close(false); Events.emitServer("pkcreator:openFailed", { reason: "createView failed" }); return; }
  sess.view = id;
  uiOpen(true);
  Web.on(id, "ck:ready", () => { if (!sess || sess.view !== id) return; sess.ready = true; push(); });
  Web.on(id, "ck:opt", (raw) => { if (sess && sess.view === id) pick(parse(raw)); });
  Web.on(id, "ck:hour", (raw) => { if (!sess || sess.view !== id || !sess.cfg.selfTime) return; const h = Math.trunc(Number(parse(raw).hour)); if (h >= 0 && h <= 23) { sess.hour = h; applyTime(); } });
  Web.on(id, "ck:rotate", (raw) => { if (sess && sess.view === id) turnBy(Number(parse(raw).yaw) || 0); });
  Web.on(id, "ck:zoom", (raw) => { if (!sess || sess.view !== id) return; sess.dist = Math.min(500, Math.max(80, sess.dist + (Number(parse(raw).d) || 0))); applyCamera(); });
  Web.on(id, "ck:thumbs", (raw) => { if (sess && sess.view === id) wantThumbs(parse(raw)); });
  Web.on(id, "ck:save", (raw) => {
    if (!sess || sess.view !== id || sess.saving) return;
    const d = parse(raw);
    sess.saving = true;
    const out = { thai: String(d.thai || "").slice(0, 40) };
    if (sess.cfg.create) {
      const c = caps() || {};
      Object.assign(out, { first: String(d.first || "").slice(0, 32), last: String(d.last || "").slice(0, 32), pronoun: String(d.pronoun || ""), needPronoun: c.pronoun === true });
    }
    Events.emitServer("pkcreator:save", out);
    setTimeout(() => { if (sess) sess.saving = false; }, 3000);
  });
  Web.on(id, "ck:voice", (raw) => {
    if (!sess || sess.view !== id || hiddenVoice() || typeof Creator.setVoice !== "function") return;
    const d = parse(raw);
    const tone = Math.max(0, Math.min(1, Math.trunc(Number(d.tone)) || 0)), pitch = Math.max(-2, Math.min(2, Math.trunc(Number(d.pitch)) || 0));
    try { Creator.setVoice({ tone, pitch }); } catch (e) { fail("setVoice failed", e); return; }
    try { if (typeof Creator.previewVoice === "function") Creator.previewVoice(); } catch { /* ฟังตัวอย่างไม่ได้ก็ไม่เป็นไร */ }
  });
  Web.on(id, "ck:skip", () => { if (sess && sess.view === id) Events.emitServer("pkcreator:skip", {}); });
}
// keep = commit แล้ว (ไม่ต้อง cancel)
function close(keep) {
  if (!sess) return;
  const s = sess;
  sess = null;
  if (!keep) { try { if (Creator.isActive()) Creator.cancel(); } catch (e) { fail("Creator.cancel failed", e); } }
  try { CreatorPreview.restoreCamera(); } catch (e) { fail("restore camera failed", e); }
  try { World.clearLocalOverride(); } catch (e) { fail("clear local time failed", e); }
  try { LocalPlayer.releaseAnchor(); } catch (e) { fail("release anchor failed", e); }
  lockControls(false);
  if (s.view !== null) { try { Web.destroyView(s.view); } catch { /* ปิดไปแล้ว */ } uiOpen(false); }
  queue.length = 0; shooting = null;
}
function anchor() {
  if (!sess || !sess.at) return;
  const a = sess.at;
  try { if (!LocalPlayer.anchor({ x: a.x, y: a.y, z: a.z, yaw: sess.yaw })) fail("anchor refused"); } catch (e) { fail("anchor failed", e); }
}
function turnBy(deg) {
  if (!sess || !sess.at || !deg) return;
  sess.yaw = (((sess.yaw + deg) % 360) + 360) % 360;
  anchor();
}
function applyCamera() {
  if (!sess) return;
  try { CreatorPreview.setCamera({ dist: sess.dist, height: sess.cam.height, pitch: sess.cam.pitch, fov: sess.cam.fov, shift: 0.18 }); } catch (e) { fail("set camera failed", e); }
}
function applyTime() {
  if (!sess) return;
  if (typeof World === "undefined" || !World || typeof World.setLocalOverride !== "function") return;
  const o = { hour: sess.hour, minute: 0 };
  if (sess.cfg.clearWeather) o.weather = "Clear";
  try { World.setLocalOverride(o); } catch (e) { fail("set local time failed", e); }
}
function pick(d) {
  if (!sess || !d) return;
  let schema = null;
  try { schema = Creator.getSchema(); } catch (e) { return fail("read schema failed", e); }
  const key = String(d.key || "");
  const cat = schema && schema.categories && schema.categories[key];
  if (!cat) return;
  if (sess.cfg.hidden && sess.cfg.hidden.includes(classify(key).group)) return;
  const opts = optionsOf(key, cat.options);
  const i = Math.trunc(Number(d.index));
  if (!(i >= 0 && i < opts.length)) return;
  let n = 0;
  try { n = Creator.applyPatch({ [key]: opts[i] }); } catch (e) { fail(`applyPatch ${key} failed`, e); n = 0; }
  if (n < 1 && sess.ready) Web.emit(sess.view, "ck:toast", { msg: "เลือกแบบนี้ไม่ได้", ok: false });
  setTimeout(push, 150);
}

// ---------------------------------------------------------------------
// รูปช่องสี / การ์ด: ถ่ายตัวละครของเราด้วยตัวเลือกนั้น (Portrait) ทีละรูป เก็บไว้ทั้งรอบที่เล่น
// ---------------------------------------------------------------------
const POSE = "/Game/Animation/Human/PhotoMode/Hu_PhotoMode_Stand3_01_pose_anm.Hu_PhotoMode_Stand3_01_pose_anm";
const thumbs = new Map();   // "key|index" -> data URI ("" = ถ่ายไม่ได้)
const queue = [];
let shooting = null, portraitOk = true, lookWarned = false;
// หาที่เก็บตัวเลือกใน look ที่ export มา (ชื่อช่องต่างกันได้ตามเวอร์ชัน ArcaneMP)
function lookWith(key, value) {
  let look = null;
  try { look = Creator.exportLook(); } catch (e) { fail("exportLook failed", e); return null; }
  if (!look || typeof look !== "object") return null;
  for (const slot of ["selections", "presets", "appearance"]) {
    const o = look[slot];
    if (o && typeof o === "object" && !Array.isArray(o) && key in o) return { ...look, [slot]: { ...o, [key]: value } };
  }
  if (key in look) return { ...look, [key]: value };
  if (!lookWarned) { lookWarned = true; fail(`cannot find "${key}" inside exported look (thumbnails off for it): fields ${Object.keys(look).join(",")}`); }
  return null;
}
function framingOf(key) { return /preset|body|gender/i.test(key) ? "bust" : "face"; }
function publish(id, src) {
  thumbs.set(id, src);
  if (sess && sess.ready) Web.emit(sess.view, "ck:thumb", { id, src });
}
function pump() {
  if (shooting || !queue.length || !sess) return;
  const job = queue.shift();
  if (thumbs.has(job.id)) return pump();
  if (!portraitOk || typeof Portrait !== "object" || typeof Portrait.capture !== "function") { publish(job.id, ""); return pump(); }
  const look = lookWith(job.key, job.value);
  if (!look) { publish(job.id, ""); return pump(); }
  let accepted = false;
  try { accepted = Portrait.capture({ look, framing: framingOf(job.key), pose: POSE, size: 128, matte: false, name: RES }); }
  catch (e) { portraitOk = false; fail("Portrait.capture failed (thumbnails off)", e); publish(job.id, ""); return pump(); }
  if (!accepted) { queue.unshift(job); setTimeout(pump, 400); return; }
  shooting = { id: job.id, at: Date.now() };
  setTimeout(poll, 60);
}
function poll() {
  const s = shooting; if (!s) return;
  let result = "";
  try { result = Portrait.result(); } catch (e) { result = "FAIL"; fail("Portrait.result failed", e); }
  if (result) {
    let src = "";
    if (!String(result).startsWith("FAIL")) { try { src = Portrait.lastImage(2 * 1024 * 1024); } catch (e) { fail("Portrait.lastImage failed", e); } }
    else fail(`portrait ${s.id}: ${result}`);
    shooting = null; publish(s.id, src); pump(); return;
  }
  let busy = false;
  try { busy = Portrait.busy(); } catch { busy = false; }
  if (!busy || Date.now() - s.at > 15000) { fail(`portrait ${s.id} timed out`); shooting = null; publish(s.id, ""); pump(); return; }
  setTimeout(poll, 60);
}
// หน้าต่างขอรูปของหมวด key ช่วง [from, to)
function wantThumbs(d) {
  if (!sess || !d) return;
  const key = String(d.key || "");
  let schema = null;
  try { schema = Creator.getSchema(); } catch { return; }
  const cat = schema && schema.categories && schema.categories[key];
  if (!cat) return;
  const opts = optionsOf(key, cat.options);
  const from = Math.max(0, Math.trunc(Number(d.from) || 0)), to = Math.min(opts.length, from + 80, Math.trunc(Number(d.to) || opts.length));
  for (let i = from; i < to; i++) {
    const id = `${key}|${i}`;
    if (thumbs.has(id)) { publish(id, thumbs.get(id)); continue; }
    if (!queue.some((j) => j.id === id) && (!shooting || shooting.id !== id)) queue.push({ id, key, value: opts[i] });
  }
  pump();
}

// ---------------------------------------------------------------------
// จากเซิร์ฟ
// ---------------------------------------------------------------------
Events.on("pkcreator:open", (raw) => open(parse(raw)));
Events.on("pkcreator:close", () => close(false));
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
  if (sess && sess.ready) Web.emit(sess.view, "ck:toast", d); else notify(String(d.msg || ""));
});
// แอดมินตั้งจุด: ส่งตำแหน่งเท้า + ทิศที่หันอยู่
Events.on("pkcreator:where", () => {
  let p = null, r = null;
  try { p = LocalPlayer.getPosition(); r = LocalPlayer.getRotation(); } catch (e) { fail("read position failed", e); }
  if (!p) { Events.emitServer("pkcreator:where", {}); return; }
  Events.emitServer("pkcreator:where", { x: p.x, y: p.y, z: p.z - 95, yaw: r && Number.isFinite(r.yaw) ? r.yaw : 0 });
});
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

// A / D หมุนตัว
setInterval(() => {
  if (!sess) return;
  let l = false, r = false;
  try { l = Key.isDown("a"); r = Key.isDown("d"); } catch { /* ไม่มี Key */ }
  if (l) turnBy(-4); else if (r) turnBy(4);
}, 30);

Events.on("resourceStop", (name) => {
  if (name !== RES || !sess) return;
  Events.emitServer("pkcreator:cancel", {});
  close(false);
});
