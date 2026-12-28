// =====================================================================
// Portkey_Gnome (ฝั่งเซิร์ฟเวอร์)  v0.1.4 — โนม (ตัวลองดูความลื่นของโมเดล ยังไม่ใช่ระบบจับ)
// /gnome mesh | stand | skin | walk | glide | run [ความเร็ว] | hold | throw | off   (เฉพาะแอดมิน)
// - walk / run = เครื่องผู้เล่นเลื่อนโนมเอง (motion) เปลี่ยนทิศด้วยการสร้างตัวใหม่
// - glide = เซิร์ฟบอกตำแหน่งตัวเดิม 10 ครั้งต่อวินาที · ไว้เทียบกันว่าแบบไหนลื่นกว่า
// - พื้นและจุดตก: เซิร์ฟไม่รู้ความสูงพื้น ให้เครื่องคนสั่งวัดแล้วส่งกลับ (ตรวจระยะทุกค่า)
// =====================================================================
const RES = "Portkey_Gnome";
const VERSION = "0.1.4";
const DIR = "/Game/Portkey/Gnome";
const asset = (n) => `${DIR}/${n}.${n}`;
const MESH = asset("SK_Gnome");
const ANIM = { stand: asset("A_Gnome_Idle"), walk: asset("A_Gnome_Walk"), run: asset("A_Gnome_Run"), struggle: asset("A_Gnome_Struggle") };
const PROP_KEY = "pkgn_hold", SOCKET = "SKT_RightHandSocket";
const HOLD = { x: 0, y: 0, z: -50, pitch: 0, yaw: 0, roll: 0 };
const SPEED = { walk: 45, glide: 45, run: 250 };   // ซม. ต่อวินาที
const GRAVITY = 980, RELEASE_MS = 450, FLY_MS = 50, GLIDE_MS = 100, SHOW_MS = 10000;
// สีของโนม: ไฟล์โมเดลไม่มีวัสดุ (วัสดุที่ทำเองทำให้เกมเด้ง) ยืมวัสดุจากของในเกมแล้วใส่รูปสีของเรา
// ไม่รู้ว่าวัสดุนั้นเรียกช่องรูปว่าอะไร จึงใส่ทุกชื่อที่พบบ่อย ชื่อที่ไม่มีเกมข้ามเอง
const DONOR = "/Game/RiggedObjects/Props/SortingHat/SK_SortingHat.SK_SortingHat";
const SKIN = { [asset("T_Gnome_D")]: ["Diffuse", "Diffuse Map", "DiffuseMap", "BaseColor", "Base Color", "Albedo", "Color"], [asset("T_Gnome_N")]: ["Normal", "Normal Map", "NormalMap"] };
const MATPATH = /^\/[A-Za-z0-9_\/-]{1,240}\.[A-Za-z0-9_-]{1,100}$/;
const MATFIND = /\/(?:Game|Engine)\/[A-Za-z0-9_\/-]{1,240}\.[A-Za-z0-9_-]{1,100}/;   // เกมอาจส่งชื่อชนิดนำหน้าหรือเครื่องหมายครอบมาด้วย
const STILL = ["mesh", "stand", "skin"];
const MODES = ["mesh", "stand", "skin", "walk", "glide", "run", "hold", "throw", "off"];

const now = () => Date.now();
const fin = (v) => typeof v === "number" && Number.isFinite(v);
const point = (p) => !!p && fin(p.x) && fin(p.y) && fin(p.z);
const parse = (d) => { if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } } return d && typeof d === "object" ? d : {}; };
const vec = (x, y, z) => { try { if (typeof Vector3 === "function") return new Vector3(x, y, z); } catch { /* ใช้แบบ object */ } return { x, y, z }; };
const say = (p, t) => { try { p.sendChat(`[Gnome] ${t}`); } catch { /* ออกไปแล้ว */ } };
const send = (p, ev, d) => { try { p.emit(ev, JSON.stringify(d)); } catch (e) { console.error(`[${RES}] send ${ev} failed: ${e && e.message}`); } };
const host = () => { try { const a = Exports.get("sixski-admin", "api"); return a && typeof a.can === "function" ? a : null; } catch { return null; } };
const can = (p) => { try { const h = host(); return !!(h && h.can(p, `${RES}.gnomeAdmin`)); } catch { return false; } };
function posOf(p) {
  try {
    const l = p.location(), s = l && l.position && fin(Number(l.position.x)) ? l.position : l;
    if (s && fin(Number(s.x))) return { x: +s.x, y: +s.y, z: +s.z || 0, yaw: Number(l.yaw) || 0, areaId: String(l.areaId || "Overland") };
  } catch { /* ยังไม่พร้อม */ }
  return null;
}

// ---------------- ตัวโนมในโลก ----------------
let seq = 0, lastErr = "";
/** หัวโมเดลหันไปทางแกน Y จึงต้องลบ 90 (เหมือนสัตว์ในเกม) */
function put(at, area, heading, extra, model = MESH) {
  const key = `${RES}-${++seq}`;
  try {
    const o = WorldObject.create(key, model, { x: at.x, y: at.y, z: at.z, yaw: heading - 90, scale: 1, collision: false, streamRange: 15000, ...extra });
    if (!o) { lastErr = "create gave nothing"; return null; }
    if (area !== "Overland" && typeof o.setVirtualWorld === "function") o.setVirtualWorld(0, area);
    return { key, o };
  } catch (e) { lastErr = String(e && e.message); console.error(`[${RES}] create failed: ${lastErr}`); return null; }
}
const drop = (g) => { if (g) { try { WorldObject.destroy(g.key); } catch { /* ไม่มีแล้ว */ } } };

// ---------------- การลองของแต่ละคน ----------------
const demos = new Map(); // player.id -> { p, id, mode, speed, area, from, objs, timers, asked, held }
function stop(p) {
  const d = demos.get(p.id); if (!d) return;
  demos.delete(p.id);
  for (const t of d.timers) { clearTimeout(t); clearInterval(t); }
  for (const g of d.objs) drop(g);
  if (d.held) { try { p.clearProp(PROP_KEY); } catch { /* ออกไปแล้ว */ } send(p, "pkgn:wiggle", { on: false }); }
}
const later = (d, ms, fn) => { d.timers.push(setTimeout(() => { if (demos.get(d.p.id) !== d) return; try { fn(); } catch (e) { console.error(`[${RES}] ${d.mode} failed: ${e && e.message}`); stop(d.p); } }, ms)); };
const add = (d, g) => { if (g) d.objs.push(g); return g; };
const swap = (d, g) => { const old = d.objs.splice(0); if (g) d.objs.push(g); for (const o of old) drop(o); };
function hold(d, off) {
  try { d.p.equipProp(MESH, { key: PROP_KEY, socket: SOCKET, offset: { ...off, scale: 1 } }); } catch (e) { say(d.p, `Cannot hold the gnome: ${e && e.message}`); return false; }
  d.held = true; send(d.p, "pkgn:wiggle", { on: true, key: PROP_KEY, offset: off }); return true;
}
function letGo(d) { if (!d.held) return; d.held = false; try { d.p.clearProp(PROP_KEY); } catch { /* ไม่เป็นไร */ } send(d.p, "pkgn:wiggle", { on: false }); }

const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const headingOf = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
/** เดิน / วิ่งแบบเครื่องผู้เล่นเลื่อนเอง: หนึ่งช่วงตรง = หนึ่งตัว */
function legs(d, pts, i = 0) {
  const a = pts[i % 4], b = pts[(i + 1) % 4], ms = (dist(a, b) / d.speed) * 1000, heading = headingOf(a, b);
  const g = put(a, d.area, heading, { animation: d.mode === "run" ? ANIM.run : ANIM.walk, motion: { speed: d.speed, heading, followGround: true } });
  if (!g) { say(d.p, `Cannot create the gnome: ${lastErr}`); return stop(d.p); }
  const old = d.objs.splice(0); d.objs.push(g);
  // ตัวเก่าอยู่ต่ออีกนิด ไม่ให้เห็นช่วงว่างตอนเปลี่ยนตัว
  for (const o of old) setTimeout(() => drop(o), 80);
  later(d, ms, () => legs(d, pts, i + 1));
}
/** เดินแบบเซิร์ฟบอกตำแหน่ง: ตัวเดียวตลอด ค่อย ๆ หันตอนเลี้ยว */
function glide(d, pts) {
  const g = add(d, put(pts[0], d.area, headingOf(pts[0], pts[1]), { animation: ANIM.walk }));
  if (!g) { say(d.p, `Cannot create the gnome: ${lastErr}`); return stop(d.p); }
  let i = 0, at = 0, yaw = headingOf(pts[0], pts[1]), last = now();
  d.timers.push(setInterval(() => {
    const t = now(); at += (d.speed * (t - last)) / 1000; last = t;
    let a = pts[i], b = pts[(i + 1) % pts.length], L = dist(a, b);
    for (let n = 0; at >= L && n < pts.length; n++) { at -= L; i = (i + 1) % pts.length; a = pts[i]; b = pts[(i + 1) % pts.length]; L = dist(a, b); }
    const k = L > 0 ? Math.min(1, at / L) : 0, turn = ((headingOf(a, b) - yaw + 540) % 360) - 180;
    yaw += Math.max(-25, Math.min(25, turn));
    try { g.o.position = vec(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k); g.o.rotation = vec(0, yaw - 90, 0); } catch (e) { console.error(`[${RES}] move failed: ${e && e.message}`); stop(d.p); }
  }, GLIDE_MS));
}
/** เหวี่ยง: ลอยเป็นโค้ง หมุนไปด้วย แล้วลุกขึ้นยืนตรงจุดตก */
function fly(d, f) {
  letGo(d);
  const heading = (Math.atan2(f.v.y, f.v.x) * 180) / Math.PI, start = now();
  const at = (t) => ({ x: f.from.x + f.v.x * t, y: f.from.y + f.v.y * t, z: f.from.z + f.v.z * t - (GRAVITY * t * t) / 2 });
  const g = add(d, put(f.from, d.area, heading, { animation: ANIM.struggle }));
  if (!g) { say(d.p, `Cannot create the gnome: ${lastErr}`); return stop(d.p); }
  const timer = setInterval(() => {
    try {
      const t = Math.min(f.t, (now() - start) / 1000), p = at(t);
      g.o.position = vec(p.x, p.y, p.z); g.o.rotation = vec(0, heading - 90, (t * 540) % 360);
      if (t < f.t) return;
      clearInterval(timer);
      later(d, 150, () => { swap(d, put(p, d.area, heading + 180, { animation: ANIM.stand })); });
      say(d.p, `Thrown ${(dist(f.from, p) / 100).toFixed(1)} m in ${f.t.toFixed(1)} s`);
      later(d, SHOW_MS, () => stop(d.p));
    } catch (e) { console.error(`[${RES}] fly failed: ${e && e.message}`); stop(d.p); }
  }, FLY_MS);
  d.timers.push(timer);
}

const HELP = ["/gnome mesh - model only, no animation (try this first)", "/gnome stand - stands in front of you", "/gnome skin - with colours, or /gnome skin <material path>", "/gnome walk - walks a square (method A)", "/gnome glide - walks a square (method B)", "/gnome run - runs a square, or /gnome run 400 for another speed", "/gnome hold - in your hand", "/gnome throw - throw it where you look", "/gnome off - remove"];
function start(p, args) {
  const mode = String(args[0] || "").toLowerCase();
  if (!can(p)) return say(p, host() ? "Admins only (rank needs the Gnome permission)." : "sixski-admin is not running.");
  if (!MODES.includes(mode)) { say(p, `Portkey_Gnome v${VERSION}`); for (const l of HELP) say(p, l); return; }
  stop(p);
  if (mode === "off") return say(p, "Removed.");
  const from = posOf(p); if (!from) return say(p, "Cannot read your position yet.");
  const n = Number(args[1]), d = { p, id: ++seq, mode, speed: SPEED[mode] || 0, area: from.areaId, from, objs: [], timers: [], asked: "", held: false };
  if (mode === "run" && args[1] !== undefined && Number.isFinite(n)) d.speed = Math.min(900, Math.max(50, n));
  if (mode === "skin" && args[1] !== undefined) { d.mat = String(args[1]); if (!MATPATH.test(d.mat)) return say(p, "That is not a material path."); }
  demos.set(p.id, d);
  if (mode === "hold") {
    // ปรับตำแหน่งในมือ: /gnome hold x y z pitch yaw roll
    const off = { ...HOLD }; Object.keys(HOLD).forEach((k, i) => { const v = Number(args[i + 1]); if (args[i + 1] !== undefined && Number.isFinite(v)) off[k] = Math.max(-360, Math.min(360, v)); });
    if (!hold(d, off)) return stop(p);
    return say(p, `Holding. Position ${Object.values(off).join(" ")}  (change: /gnome hold x y z pitch yaw roll)`);
  }
  if (mode === "throw" && !hold(d, HOLD)) return stop(p);
  d.asked = mode;
  send(p, "pkgn:ask", { id: d.id, mode });
  later(d, 4000, () => { if (d.asked) { say(p, "Your game did not answer. Leave the game, join again and retry."); stop(p); } });
}

/** เครื่องคนสั่งส่งพื้น / วิถีกลับมา: เชื่อเฉพาะค่าที่อยู่ใกล้คนสั่ง */
Events.onClient("pkgn:answer", (p, raw) => {
  const d = demos.get(p.id), a = parse(raw);
  if (!d || !d.asked || a.id !== d.id) return;
  const mode = d.asked, near = (q, xy, z) => point(q) && dist(q, d.from) <= xy && Math.abs(q.z - d.from.z) <= z;
  d.asked = "";
  if (mode === "throw") {
    const v = a.v, ok = near(a.from, 400, 400) && point(v) && Math.hypot(v.x, v.y, v.z) <= 3000 && fin(a.t) && a.t >= 0.1 && a.t <= 8;
    if (!ok) { say(p, "Cannot work out the throw here. Try an open place."); return stop(p); }
    return later(d, RELEASE_MS, () => fly(d, { from: a.from, v, t: a.t }));
  }
  const pts = Array.isArray(a.pts) ? a.pts : [], need = STILL.includes(mode) ? 1 : 24;
  if (pts.length !== need || !pts.every((q) => near(q, 2500, 1500))) { say(p, "No ground found here. Try an open place."); return stop(p); }
  if (STILL.includes(mode)) {
    d.spot = pts[0];
    if (mode === "skin" && d.mat) return skin(d, d.mat);
    const g = add(d, mode === "skin" ? put(pts[0], d.area, 0, {}, DONOR) : put(pts[0], d.area, headingOf(pts[0], d.from), mode === "mesh" ? {} : { animation: ANIM.stand }));
    if (!g) { say(p, `Cannot create the gnome: ${lastErr}`); return stop(p); }
    say(p, mode === "skin" ? "Borrowing a material from the Sorting Hat..." : "Standing in front of you. Checking the model on your PC...");
    return send(p, "pkgn:look", { id: Number(g.o.id) });
  }
  say(p, `${mode} at ${d.speed} cm/s. /gnome off to stop.`);
  return mode === "glide" ? glide(d, pts) : legs(d, [0, 6, 12, 18].map((i) => pts[i]));
});

/** เครื่องคนสั่งบอกว่าโมเดลขึ้นจริงไหม (เซิร์ฟเองไม่รู้) */
const SEEN = { ok: "Model: OK, it is in the world.", failed: "Model: FAILED to load. The game cannot open the gnome files.", missing: "Model: the object never reached your PC.", unknown: "Model: cannot check on this game version." };
Events.onClient("pkgn:seen", (p, raw) => {
  const d = demos.get(p.id), a = parse(raw), r = a.r;
  if (!d || !STILL.includes(d.mode) || !d.objs.length || d.told || a.id !== Number(d.objs[0].o.id) || !Object.prototype.hasOwnProperty.call(SEEN, r)) return;
  if (d.mode === "skin" && !d.skinned) {
    const got = (Array.isArray(a.mats) ? a.mats : []).filter((m) => typeof m === "string").slice(0, 8);
    const mat = got.map((m) => (m.slice(0, 600).match(MATFIND) || [])[0]).find(Boolean);
    if (!mat) { say(p, `No material to borrow (${r}). Got: ${got.map((m) => m.slice(0, 80) || "(empty)").join(" | ") || "nothing"}`); return stop(p); }
    return skin(d, mat);
  }
  d.told = true; say(p, SEEN[r]);
});
/** สร้างโนมใส่วัสดุของเกม แล้วเปลี่ยนรูปในวัสดุเป็นรูปของเรา */
function skin(d, mat) {
  d.skinned = true;
  const g = put(d.spot, d.area, headingOf(d.spot, d.from), { animation: ANIM.stand, material: mat });
  if (!g) { say(d.p, `Cannot create the gnome: ${lastErr}`); return stop(d.p); }
  swap(d, g);
  for (const [tex, names] of Object.entries(SKIN)) for (const n of names) try { g.o.setMaterialParam(0, n, tex); } catch (e) { console.error(`[${RES}] param ${n} failed: ${e && e.message}`); }
  say(d.p, `Material: ${mat}`);
  send(d.p, "pkgn:look", { id: Number(g.o.id) });
}

Events.on("chatCommand", (p, message, command, args) => {
  if (String(command || "").toLowerCase().replace(/^\//, "") !== "gnome") return;
  const a = Array.isArray(args) && args.length ? args : String(message || "").trim().split(/\s+/).slice(1);
  try { start(p, a); } catch (e) { console.error(`[${RES}] /gnome failed: ${e && e.message}`); say(p, `Failed: ${e && e.message}`); }
});
for (const ev of ["playerDisconnect", "playerDisconnected"]) Events.on(ev, (p) => { if (p) stop(p); });

let hostSeen = null;
function link() { const h = host(); if (!h) { hostSeen = null; return; } if (hostSeen === h) return; try { h.registerPerms(RES, [["gnomeAdmin", "ลองโมเดลโนม /gnome"]], "โนม"); hostSeen = h; } catch (e) { console.error(`[${RES}] registerPerms failed: ${e && e.message}`); } }
const linkTimer = setInterval(link, 5000);
Events.on("resourceStop", (name) => { if (name !== RES) return; clearInterval(linkTimer); for (const d of [...demos.values()]) stop(d.p); });
link();
console.log(`[${RES}] v${VERSION} ready`);
