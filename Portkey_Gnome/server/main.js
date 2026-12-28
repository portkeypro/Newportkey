// =====================================================================
// Portkey_Gnome (ฝั่งเซิร์ฟเวอร์)  v0.1.14 — โนม (ตัวลองดูความลื่นของโมเดล ยังไม่ใช่ระบบจับ)
// /gnome mesh | stand | skin | walk | glide | run [ความเร็ว] | hold | live | throw | size [เท่า] | off   (เฉพาะแอดมิน)
// - walk / run = เครื่องผู้เล่นเลื่อนโนมเอง (motion) เปลี่ยนทิศด้วยการสร้างตัวใหม่
// - glide = เซิร์ฟบอกตำแหน่งตัวเดิม 10 ครั้งต่อวินาที · ไว้เทียบกันว่าแบบไหนลื่นกว่า
// - พื้นและจุดตก: เซิร์ฟไม่รู้ความสูงพื้น ให้เครื่องคนสั่งวัดแล้วส่งกลับ (ตรวจระยะทุกค่า)
// =====================================================================
const RES = "Portkey_Gnome";
const VERSION = "0.1.14";
const DIR = "/Game/Portkey/Gnome";
const asset = (n) => `${DIR}/${n}.${n}`;
const MESH = asset("SK_Gnome");
const ANIM = { stand: asset("A_Gnome_Idle"), walk: asset("A_Gnome_Walk"), run: asset("A_Gnome_Run"), struggle: asset("A_Gnome_Struggle") };
const PROP_KEY = "pkgn_hold", SOCKET = { r: "SKT_RightHandSocket", l: "SKT_LeftHandSocket" };
const HOLD = { x: 0, y: 0, z: -50, pitch: 0, yaw: 0, roll: 0 };
const SPEED = { walk: 45, glide: 45, run: 250 };   // ซม. ต่อวินาที
const GRAVITY = 980, RELEASE_MS = 450, SWAP_MS = 450, FLY_MS = 33, GLIDE_MS = 100, SHOW_MS = 10000;
const TALL = 72, SIZE = 0.5, HAND = 0.3;   // โมเดลเต็มสูง 72 ซม. บนพื้นราว 36 ซม. ในมือราว 22 ซม.
// สีของโนมบนพื้น: วัสดุของหมวกคัดสรรแล้วเปลี่ยนรูป · ในมือ (equipProp) เปลี่ยนรูปไม่ได้ ใช้ MI_Gnome ที่ใส่รูปมาแล้ว · /gnome live = ตัวแบบเดียวกับบนพื้นเกาะมือ ไว้เทียบว่าคนอื่นเห็นสีไหม
const MAT = "/Game/RiggedObjects/Props/SortingHat/Materials/MI_SortingHat.MI_SortingHat";
const HOLD_POSE = "/Game/Animation/Human/Hu_BM_Inv_Mallowsweet_Offer_anm.Hu_BM_Inv_Mallowsweet_Offer_anm";   // ท่าถือตั้งต้นของ Portkey_Bag
const HAND_MAT = asset("MI_Gnome");
const ROOT_MESH = "/Game/Gameplay/Nurturing/Creatures/Meshes/Toys/SM_Sanc_BeastToy_QuidditchQuaffle.SM_Sanc_BeastToy_QuidditchQuaffle";   // ของจิ๋วมองไม่เห็นที่เกาะมือ (ผู้เล่นรับได้เฉพาะของฟิสิกส์)
const SKIN = { "Diffuse Map": asset("T_Gnome_D"), "Normal Map": asset("T_Gnome_N") };
const MATPATH = /^\/[A-Za-z0-9_\/-]{1,240}\.[A-Za-z0-9_-]{1,100}$/;
const STILL = ["mesh", "stand", "skin"];
const MODES = ["mesh", "stand", "skin", "walk", "glide", "run", "hold", "live", "throw", "size", "off"];

const now = () => Date.now();
const fin = (v) => typeof v === "number" && Number.isFinite(v);
const point = (p) => !!p && fin(p.x) && fin(p.y) && fin(p.z);
const parse = (d) => { if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } } return d && typeof d === "object" ? d : {}; };
const vec = (x, y, z) => { try { if (typeof Vector3 === "function") return new Vector3(x, y, z); } catch { /* ใช้แบบ object */ } return { x, y, z }; };
/** มุมหัน + ม้วนหน้า (องศา) เป็น Quaternion: ส่งเป็น Vector3 แล้วเกมหมุนผิดแกน โนมนอนไถข้าง */
const turn = (yaw, roll = 0) => {
  const y = (yaw * Math.PI) / 360, r = (roll * Math.PI) / 360, w = Math.cos(r) * Math.cos(y), x = -Math.sin(r) * Math.cos(y), j = -Math.sin(r) * Math.sin(y), z = Math.cos(r) * Math.sin(y);
  try { if (typeof Quaternion === "function") return new Quaternion(w, x, j, z); } catch { /* ใช้แบบ object */ } return { w, x, y: j, z };
};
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
let seq = 0, lastErr = "", size = SIZE, hand = 0, handFor = "";   // hand 0 = ยังไม่ได้สั่ง /gnome size hand
/** หัวโมเดลหันไปทางแกน Y จึงต้องลบ 90 (เหมือนสัตว์ในเกม) */
function put(at, area, heading, extra) {
  const key = `${RES}-${++seq}`, q = { x: at.x, y: at.y, z: at.z, yaw: heading - 90, scale: size, collision: false, streamRange: 15000, material: MAT, ...extra };
  if (!q.material) delete q.material;
  try {
    const o = WorldObject.create(key, MESH, q);
    if (!o) { lastErr = "create gave nothing"; return null; }
    if (area !== "Overland" && typeof o.setVirtualWorld === "function") o.setVirtualWorld(0, area);
    if (q.material) for (const [n, tex] of Object.entries(SKIN)) try { o.setMaterialParam(0, n, tex); } catch (e) { console.error(`[${RES}] param ${n} failed: ${e && e.message}`); }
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
  unride(d); if (d.held) { try { p.clearProp(PROP_KEY); } catch { /* ออกไปแล้ว */ } send(p, "pkgn:wiggle", { on: false }); }
}
const later = (d, ms, fn) => { d.timers.push(setTimeout(() => { if (demos.get(d.p.id) !== d) return; try { fn(); } catch (e) { console.error(`[${RES}] ${d.mode} failed: ${e && e.message}`); stop(d.p); } }, ms)); };
const add = (d, g) => { if (g) d.objs.push(g); return g; };
const swap = (d, g) => { const old = d.objs.splice(0); if (g) d.objs.push(g); for (const o of old) setTimeout(() => drop(o), 120); };   // ตัวเก่าอยู่ต่ออีกนิด ไม่ให้เห็นช่วงว่าง
/** ค่าการถือที่แอดมินลากแกนแล้วบันทึกไว้ในคลังของในมือของ Portkey_Bag (ไม่มี = null) */
function bagHold() {
  try {
    const b = Exports.get("Portkey_Bag", "api"), e = b && (b.library().props || []).find((x) => x.path === MESH); if (!e) return null;
    let pose = ""; if (e.pose !== "none") { try { pose = (typeof b.poseOf === "function" && b.poseOf(MESH)) || HOLD_POSE; } catch { pose = HOLD_POSE; } }   // ไม่ได้เลือกท่า = ท่าตั้งต้นที่เห็นตอนปรับ
    const h = b.holdOf(MESH), n = (v) => Number(v) || 0;
    return { hand: h.hand === "l" ? "l" : "r", pose, scale: Number(h.scale) || 1, off: { x: n(h.ox), y: n(h.oy), z: n(h.oz), pitch: n(h.rp), yaw: n(h.ry), roll: n(h.rr) } };
  } catch { return null; }
}
/** เกมนับการหมุนของในมือแบบไหน (Portkey_Bag รู้จากการหาทิศมือ) */
const holdRot = () => { try { return Exports.get("Portkey_Bag", "api").holdRot() || "s"; } catch { return "s"; } };
/** ขนาดในมือที่พิมพ์ไว้ ใช้จนกว่าจะบันทึกค่าใหม่ในคลัง (อันไหนใหม่กว่าใช้อันนั้น) */
const handSize = (saved) => { if (hand && handFor !== JSON.stringify(saved)) hand = 0; return hand; };
/** nums = เลขที่พิมพ์ต่อท้าย /gnome hold (x y z pitch yaw roll) ทับทีละช่อง */
function hold(d, nums = [], side = "") {
  const saved = bagHold(), scale = handSize(saved) || (saved && saved.scale) || HAND, at = side || (saved ? saved.hand : "r"), socket = SOCKET[at], off = saved ? { ...saved.off } : { ...HOLD, z: HOLD.z * scale };
  Object.keys(HOLD).forEach((k, i) => { const v = Number(nums[i]); if (nums[i] !== undefined && Number.isFinite(v)) off[k] = Math.max(-360, Math.min(360, v)); });
  d.off = off; d.saved = !!saved; d.hand = at;
  try { if (d.live) ride(d, socket, off, scale); else d.p.equipProp(MESH, { key: PROP_KEY, socket, materials: { 0: HAND_MAT }, offset: { ...off, scale } }); }
  catch (e) { unride(d); say(d.p, `Cannot hold the gnome: ${e && e.message}`); return false; }
  d.held = true; send(d.p, "pkgn:wiggle", { on: true, key: PROP_KEY, offset: { ...off, scale }, rot: holdRot(), clip: d.mode === "hold" && saved ? saved.pose : "", carry: d.mode === "hold", still: !!d.live }); return true;
}
/** โนมตัวจริง (มีท่าทาง ใส่สีแบบตัวบนพื้น) เกาะของจิ๋วที่เกาะมืออีกที */
function ride(d, socket, off, scale) {
  const at = posOf(d.p) || d.from, old = d.riding, key = `${RES}-hand-${++seq}`; d.riding = null;
  try {
    const root = WorldObject.create(key, ROOT_MESH, { x: at.x, y: at.y, z: at.z, scale: 0.01, collision: false, streamRange: 15000, physics: true, massKg: 0.1 });
    if (!root) throw new Error("create gave nothing");
    d.riding = [{ key }];
    if (at.areaId !== "Overland" && typeof root.setVirtualWorld === "function") root.setVirtualWorld(0, at.areaId);
    const g = put(at, at.areaId, 0, { animation: ANIM.struggle, scale }); if (!g) throw new Error(lastErr);
    d.riding.unshift(g);
    if (root.attachTo(d.p, socket) === false) throw new Error("attach to hand refused");
    if (g.o.attachTo(root, { x: off.x, y: off.y, z: off.z }, { pitch: off.pitch, yaw: off.yaw, roll: off.roll }) === false) throw new Error("attach to root refused");
  } finally { if (old) old.forEach(drop); }   // ย้ายมือ: ตัวใหม่มาแล้วค่อยเอาตัวเก่าออก
}
function unride(d) { if (d.riding) d.riding.forEach(drop); d.riding = null; }
function letGo(d) { if (!d.held) return; d.held = false; unride(d); try { d.p.clearProp(PROP_KEY); } catch { /* ไม่เป็นไร */ } send(d.p, "pkgn:wiggle", { on: false }); }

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
    const k = L > 0 ? Math.min(1, at / L) : 0, bend = ((headingOf(a, b) - yaw + 540) % 360) - 180;
    yaw += Math.max(-25, Math.min(25, bend));
    try { g.o.position = vec(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k); g.o.rotation = turn(yaw - 90); } catch (e) { console.error(`[${RES}] move failed: ${e && e.message}`); stop(d.p); }
  }, GLIDE_MS));
}
/** เหวี่ยง: ลอยเป็นโค้ง หมุนไปด้วย แล้วลุกขึ้นยืนตรงจุดตก */
const TINY = 0.01, wayOf = (v) => (Math.atan2(v.y, v.x) * 180) / Math.PI;
/** สร้างตัวที่จะลอยไว้ก่อนตอนเริ่มเหวี่ยง (เล็กจนมองไม่เห็น) พอปล่อยมือค่อยขยาย จะได้ไม่มีจังหวะที่โนมหายไป */
function ready(d, from, v) {
  const g = add(d, put(from, d.area, wayOf(v), { animation: ANIM.struggle, scale: TINY }));
  if (!g) { say(d.p, `Cannot create the gnome: ${lastErr}`); stop(d.p); }
  return g;
}
function fly(d, f, g) {
  g.o.setScale(size); letGo(d);
  const heading = wayOf(f.v), start = now(), spin = Math.max(1, Math.round((f.t * 540) / 360)) * 360;   // หมุนครบรอบพอดีตอนถึงพื้น จะได้ลุกยืนต่อได้เลย
  const at = (t) => ({ x: f.from.x + f.v.x * t, y: f.from.y + f.v.y * t, z: f.from.z + f.v.z * t - (GRAVITY * t * t) / 2 });
  const timer = setInterval(() => {
    try {
      const t = Math.min(f.t, (now() - start) / 1000), p = at(t);
      g.o.position = vec(p.x, p.y, p.z); g.o.rotation = turn(heading - 90, ((t / f.t) * spin) % 360);
      if (t < f.t) return;
      clearInterval(timer);
      later(d, 60, () => { swap(d, put(p, d.area, heading, { animation: ANIM.stand })); });
      say(d.p, `Thrown ${(dist(f.from, p) / 100).toFixed(1)} m in ${f.t.toFixed(1)} s`);
      later(d, SHOW_MS, () => stop(d.p));
    } catch (e) { console.error(`[${RES}] fly failed: ${e && e.message}`); stop(d.p); }
  }, FLY_MS);
  d.timers.push(timer);
}

const HELP = ["/gnome mesh - model only, no animation (try this first)", "/gnome stand - stands in front of you", "/gnome skin <material path> - try another material", "/gnome walk - walks a square (method A)", "/gnome glide - walks a square (method B)", "/gnome run - runs a square, or /gnome run 400 for another speed", "/gnome hold - in your hand, run around with it, left click throws it", "/gnome live - hold a moving gnome (test: do other players see its colour?)", "/gnome throw - throw it in front of you", "/gnome size 0.5 - size on the ground, or /gnome size hand 0.3", "/gnome off - remove"];
function start(p, args) {
  const mode = String(args[0] || "").toLowerCase();
  if (!can(p)) return say(p, host() ? "Admins only (rank needs the Gnome permission)." : "sixski-admin is not running.");
  if (!MODES.includes(mode)) { say(p, `Portkey_Gnome v${VERSION}`); for (const l of HELP) say(p, l); return; }
  if (mode === "throw" && toss(demos.get(p.id))) return;   // ถืออยู่แล้ว = ขว้างตัวที่ถือ
  stop(p);
  if (mode === "off") return say(p, "Removed.");
  if (mode === "size") {
    const inHand = String(args[1] || "").toLowerCase() === "hand", raw = args[inHand ? 2 : 1], v = Number(raw), set = raw !== undefined && Number.isFinite(v), lim = Math.min(1.5, Math.max(0.2, v));
    if (set) { if (inHand) { hand = lim; handFor = JSON.stringify(bagHold()); } else size = lim; }
    const saved = bagHold(), inUse = handSize(saved) || (saved || {}).scale || HAND;
    say(p, `Ground ${size} (about ${Math.round(TALL * size)} cm), hand ${inUse} (about ${Math.round(TALL * inUse)} cm).`);
    return set ? start(p, [inHand ? "hold" : "stand"]) : undefined;
  }
  const from = posOf(p); if (!from) return say(p, "Cannot read your position yet.");
  const n = Number(args[1]), d = { p, id: ++seq, mode, speed: (SPEED[mode] || 0) * size, area: from.areaId, from, objs: [], timers: [], asked: "", held: false };
  if (mode === "run" && args[1] !== undefined && Number.isFinite(n)) d.speed = Math.min(900, Math.max(50, n));
  if (mode === "skin" && args[1] !== undefined) { d.mat = String(args[1]); if (!MATPATH.test(d.mat)) return say(p, "That is not a material path."); }
  demos.set(p.id, d);
  if (mode === "live") { d.live = true; d.mode = "hold"; }
  if (d.mode === "hold") {
    // ปรับตำแหน่งในมือ: /gnome hold x y z pitch yaw roll
    if (!hold(d, args.slice(1))) return stop(p);
    return say(p, `Holding${d.saved ? " (saved in the bag menu)" : ""}. Position ${Object.values(d.off).join(" ")}  (change: /gnome hold x y z pitch yaw roll)`), say(p, "Left click to throw. /gnome off to put it away.");
  }
  if (mode === "throw" && !hold(d)) return stop(p);
  ask(d);
}
/** ถือค้างอยู่แล้วกดขว้าง: ใช้ตัวเดิมในมือต่อเลย ไม่เก็บแล้วหยิบใหม่ */
function toss(d) {
  if (!d || d.mode !== "hold" || !d.held || d.asked) return false;
  d.mode = "throw"; ask(d); return true;
}
function ask(d) {
  const { p, mode } = d, pass = mode === "throw" && d.hand === "r";   // ท่าเหวี่ยงของเกมใช้มือซ้าย
  d.asked = mode;
  send(p, "pkgn:ask", { id: d.id, mode, pass });
  if (pass) later(d, SWAP_MS, () => hold(d, [], "l"));
  later(d, 4000, () => { if (d.asked) { say(p, "Your game did not answer. Leave the game, join again and retry."); stop(p); } });
}

Events.onClient("pkgn:throw", (p) => { try { toss(demos.get(p.id)); } catch (e) { console.error(`[${RES}] throw failed: ${e && e.message}`); stop(p); } });

/** เครื่องคนสั่งส่งพื้น / วิถีกลับมา: เชื่อเฉพาะค่าที่อยู่ใกล้คนสั่ง */
Events.onClient("pkgn:answer", (p, raw) => {
  const d = demos.get(p.id), a = parse(raw);
  if (!d || !d.asked || a.id !== d.id) return;
  const mode = d.asked, near = (q, xy, z) => point(q) && dist(q, d.from) <= xy && Math.abs(q.z - d.from.z) <= z;
  d.asked = "";
  if (mode === "throw") {
    const at = posOf(p); if (at) { d.from = at; d.area = at.areaId; }   // ถือวิ่งมาไกลจากจุดที่หยิบได้
    const v = a.v, ok = near(a.from, 900, 500) && point(v) && Math.hypot(v.x, v.y, v.z) <= 3000 && fin(a.t) && a.t >= 0.1 && a.t <= 8;
    if (!ok) { say(p, "Cannot work out the throw here. Try an open place."); return stop(p); }
    const g = ready(d, a.from, v); if (!g) return;
    return later(d, RELEASE_MS, () => fly(d, { from: a.from, v, t: a.t }, g));
  }
  const pts = Array.isArray(a.pts) ? a.pts : [], need = STILL.includes(mode) ? 1 : 24;
  if (pts.length !== need || !pts.every((q) => near(q, 2500, 1500))) { say(p, "No ground found here. Try an open place."); return stop(p); }
  if (STILL.includes(mode)) {
    const look = mode === "mesh" ? { material: null } : { animation: ANIM.stand, ...(d.mat ? { material: d.mat } : {}) };
    const g = add(d, put(pts[0], d.area, headingOf(pts[0], d.from), look));
    if (!g) { say(p, `Cannot create the gnome: ${lastErr}`); return stop(p); }
    say(p, "Standing in front of you. Checking the model on your PC...");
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
  const got = (Array.isArray(a.mats) ? a.mats : []).find((m) => typeof m === "string" && m);
  d.told = true; say(p, SEEN[r] + (r === "ok" ? ` Material: ${got ? got.slice(0, 100) : "none"}` : ""));
});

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
