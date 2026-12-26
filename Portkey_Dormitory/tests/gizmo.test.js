// v0.7.0 วางเก้าอี้หมวกและจัดหมวกด้วยเมาส์ และการนั่ง (ฝั่งเครื่องผู้เล่น)
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const SRC = path.join(__dirname, "..");
const W = 1920, H = 1080, RAD = Math.PI / 180;

function load(file, opt = {}) {
  const on = {}, view = {}, clips = [], rates = [], sent = [], log = [], shapes = new Map(); let pose = null, tick = null, offset = null, anchor = null; const later = [];
  let clock = 0;
  const ctx = { Date: { now: () => (clock += 200) }, console: { log() {}, warn: (...a) => log.push(a.join(" ")) }, Math, JSON,
    setInterval: (f) => { tick = f; return 1; }, clearInterval: () => { tick = null; }, setTimeout: (f) => { later.push(f); return later.length; }, clearTimeout() {},
    Events: { on: (n, f) => { (on[n] ||= []).push(f); }, emit: (n, v) => log.push(`emit ${n} ${v}`), emitServer: (n, d) => sent.push([n, d]) },
    Web: { createView: () => 7, destroyView: () => log.push("destroy"), on: (id, n, f) => { view[n] = f; }, emit: (id, n, d) => { if (n === "g:state") view.last = d; }, getScreenSize: () => ({ width: W, height: H }), focusView() {} },
    Camera: { activate: (p) => { pose = p; }, setPose: (p) => { pose = p; }, restore: () => log.push("restore"), worldToScreen: () => undefined, capture: () => null },
    Shapes: { create: (k, o) => { if (opt.oldLine && o.type === "line" && o.start) throw new Error("start"); shapes.set(k, o); }, update: (k, o) => shapes.set(k, o), destroy: (k) => shapes.delete(k) },
    Game: { lockControls: (v) => log.push(`lock ${v}`), notify() {} }, Key: { bind() {} }, World: {},
    LocalPlayer: { anchor: (a) => { if (opt.refuse && opt.refuse-- > 0) return false; anchor = a; return true; }, getAnchor: () => anchor, releaseAnchor: (e) => { anchor = null; log.push("release"); }, playClip: (c, o) => { clips.push(c); rates.push(o && o.rate); }, stopEmote() {},
      equipProp: (p, o) => { offset = o.offset; return true; }, setPropOffset: (k, o) => { if (!offset) return false; offset = o; return true; }, clearProp: () => { offset = null; },
      getBonePosition: () => ({ x: anchor.x, y: anchor.y, z: anchor.z + 128 }), stopPlayerInput() {}, restorePlayerInput: () => log.push("input"), getPosition: () => ({ x: 0, y: 0, z: 0 }) } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(SRC, "client", file), "utf8"), ctx);
  const px = (p) => { const y = pose.rotation.yaw * RAD, t = pose.rotation.pitch * RAD, d = { x: p.x - pose.position.x, y: p.y - pose.position.y, z: p.z - pose.position.z };
    const dep = d.x * Math.cos(t) * Math.cos(y) + d.y * Math.cos(t) * Math.sin(y) + d.z * Math.sin(t), k = W / 2 / Math.tan(35 * RAD) / dep;
    return { x: (W / 2 + (d.y * Math.cos(y) - d.x * Math.sin(y)) * k) / W, y: (H / 2 - (d.z * Math.cos(t) - (d.x * Math.cos(y) + d.y * Math.sin(y)) * Math.sin(t)) * k) / H }; };
  return { clips, rates, ev: (n, d) => (on[n] || []).forEach((f) => f(typeof d === "string" ? d : JSON.stringify(d))), v: (n, d) => view[n](JSON.stringify(d || {})), step: () => tick && tick(), running: () => !!tick,
    sh: (k) => shapes.get(`Portkey_Dormitory:gz:${k}`), shapes, px, sent, log, later, state: () => view.last, hat: () => offset, seat: () => anchor };
}
const CHAIRS = [{ id: "a", name: "A", clip: "/c/a" }, { id: "b", name: "B", clip: "/c/b" }];
const TUNE = { mode: "chair", obj: { id: "a", x: 1000, y: 0, z: 0, yaw: 0 }, seat: { f: 0, r: 0, u: 0, yaw: 0 }, chairs: CHAIRS, hat: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, scale: 1 }, axes: { m: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], mid: [0, 0, 10], rot: "s" }, hatPath: "/Game/h", hatKey: "k" };
const boot = (mode = "chair", o, more) => { const g = load("gizmo.js", o); g.ev("dorm:tune", { ...TUNE, mode, ...more }); g.v("g:ready"); g.step(); return g; };
const saved = (g) => { g.v("g:op", { op: "save" }); return g.sent.filter((x) => x[0] === "dorm:tuneSave").at(-1)[1]; };
/** ลากจากปลายลูกศรไปอีก cm ตามแกน */
function pull(g, k, cm, shift) {
  const tip = g.sh(`tip:${k}`).center, hub = g.sh("hub").center, L = Math.hypot(tip.x - hub.x, tip.y - hub.y, tip.z - hub.z), n = (a) => (tip[a] - hub[a]) / L;
  const a = g.px(tip), b = g.px({ x: tip.x + n("x") * cm, y: tip.y + n("y") * cm, z: tip.z + n("z") * cm });
  g.v("g:move", a); g.v("g:down", a); g.v("g:move", { ...b, shift }); g.v("g:up"); g.step();
}
const close = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ""} ได้ ${a} ควรราว ${b}`);

test("ลากเก้าอี้: เลื่อนตามแกนที่ลากเท่านั้น คนนั่งตามไปด้วย และบอกเซิร์ฟให้ขยับเก้าอี้จริง · Shift = ละเอียด", () => {
  const g = boot(); assert.equal(g.seat().z, 0);
  pull(g, "f", 20); let o = saved(g).obj; close(o.x, 1020, 0.5); assert.equal(o.y, 0); assert.equal(o.z, 0); assert.equal(g.seat().x, o.x);
  const mv = g.sent.filter((x) => x[0] === "dorm:tuneMove"); assert.ok(mv.length); assert.equal(mv.at(-1)[1].x, o.x);
  pull(g, "u", 10); close(saved(g).obj.z, 10, 0.5); const z = saved(g).obj.z;
  pull(g, "r", 20, true); o = saved(g).obj; close(o.y, 4, 0.5); assert.equal(o.z, z);
});
test("ลากวงเก้าอี้: หมุนไปทางเดียวกับเมาส์ คนนั่งหันตาม", () => {
  const g = boot(), hub = g.sh("hub").center, s0 = g.sh("ring:yaw:7").start, R = Math.hypot(s0.x - hub.x, s0.y - hub.y), at = (d) => g.px({ x: hub.x + Math.cos(d * RAD) * R, y: hub.y + Math.sin(d * RAD) * R, z: hub.z });
  let from = null; for (let d = 100; d < 260 && !from; d += 10) { g.v("g:move", at(d)); if (g.state().hover === "yaw") from = d; } assert.ok(from);
  g.v("g:down", at(from)); for (let i = 1; i <= 20; i++) g.v("g:move", at(from + i)); g.v("g:up"); g.step(); const y = saved(g).obj.yaw; assert.ok(y > 5 && y < 45, `หมุนได้ ${y}`); assert.equal(g.seat().yaw, y);
});
test("ลากคนนั่ง: เก้าอี้อยู่ที่เดิม · กลับด้านคนนั่ง: พลิก 180 องศา ลูกศรทองบนพื้นพลิกตาม · กดสองครั้งเท่าเดิม", () => {
  const g = boot("chair", {}, { obj: { ...TUNE.obj, yaw: 90 } }); g.v("g:op", { op: "part", v: "seat" }); g.step();
  pull(g, "f", 15); let s = saved(g); assert.equal(s.obj.x, 1000); close(s.seat.f, 15, 0.5); close(g.seat().y, 15, 0.5); close(g.seat().x, 1000, 0.1);
  const a = g.sh("face").end.y; assert.ok(a > 100); g.v("g:op", { op: "flip" }); g.step(); s = saved(g); assert.equal(s.obj.yaw, 90); close(s.seat.f, -15, 0.5); assert.equal(Math.abs(s.seat.yaw), 180); assert.equal(g.seat().yaw, -90); assert.ok(g.sh("face").end.y < -100);
  g.v("g:op", { op: "flip" }); assert.equal(saved(g).seat.yaw, 0);
});
test("เปลี่ยนแบบเก้าอี้: วนได้ทั้งสองทาง เล่นท่านั่งของแบบนั้น · คืนค่าก่อนแก้", () => {
  const g = boot(); assert.deepEqual(g.clips, ["/c/a"]); g.v("g:op", { op: "model", v: "-1" }); assert.equal(g.state().model, "B"); assert.deepEqual(g.clips, ["/c/a", "/c/b"]);
  g.v("g:op", { op: "model", v: "1" }); assert.equal(saved(g).obj.id, "a"); g.v("g:op", { op: "model", v: "1" }); assert.equal(g.state().moved, true);
  g.v("g:op", { op: "undo" }); assert.equal(g.state().model, "A"); assert.equal(g.state().moved, false);
});
test("โหมดหมวก: ลากแล้วขยับหมวกอย่างเดียว · มีวงหันกับตะแคง วงก้ม/เงยกดเปิด · ลากจุดขาวเปลี่ยนขนาด · ปุ่มเก้าอี้ใช้ไม่ได้", () => {
  const g = boot("hat"); for (const k of ["yaw", "roll"]) assert.ok(g.sh(`ring:${k}:0`)); assert.equal(g.sh("ring:pitch:0"), undefined); assert.equal(g.sh("face"), undefined);
  g.v("g:op", { op: "tilt" }); g.step(); assert.ok(g.sh("ring:pitch:0")); g.v("g:op", { op: "tilt" }); g.step(); assert.equal(g.sh("ring:pitch:0"), undefined);
  pull(g, "u", 5); close(g.hat().z, 5, 0.5); pull(g, "size", 5); assert.ok(g.hat().scale > 1.1, `ขนาด ${g.hat().scale}`); pull(g, "size", -400); assert.equal(g.hat().scale, 0.3);
  for (const op of ["model", "flip", "part"]) g.v("g:op", { op, v: "seat" }); const s = saved(g); assert.equal(s.obj, undefined); assert.equal(g.state().part, "hat"); assert.equal(g.seat().x, 1000);
  g.v("g:op", { op: "undo" }); g.step(); assert.equal(g.hat().scale, 1); assert.equal(g.state().moved, false);
});
// ---- หัวและหมวกจำลอง: แกนกระดูกหัวจริง (เกมไม่บอก) และกลางหมวกจริง · คำนวณแยกจากโค้ดในเกม ----
const mul = (a, b) => a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
const app = (a, v) => a.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const Rz = (d) => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
const Ry = (d) => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [[c, 0, -s], [0, 1, 0], [s, 0, c]]; };
const Rx = (d) => { const c = Math.cos(d * RAD), s = Math.sin(d * RAD); return [[1, 0, 0], [0, c, s], [0, -s, c]]; };
const ue = (o) => mul(Rz(o.yaw), mul(Ry(o.pitch), Rx(o.roll)));
const T = (m) => m[0].map((_, i) => m.map((r) => r[i]));
/** เกมนับทิศหมุนได้ 5 แบบ */
const GAME = { s: ue, a: (o) => ue({ pitch: -o.pitch, yaw: -o.yaw, roll: -o.roll }), p: (o) => ue({ pitch: -o.pitch, yaw: o.yaw, roll: -o.roll }), y: (o) => ue({ ...o, yaw: -o.yaw }), b: (o) => T(ue(o)) };
let game = "a";
const HEADS = []; { const U = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; for (const x of U) for (const y of U) if (!(x[0] * y[0] + x[1] * y[1] + x[2] * y[2])) { const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; HEADS.push([0, 1, 2].map((i) => [x[i], y[i], z[i]])); } }
const MID = [0, 0, 14];
/** หมวกจริงในโลก: กลางหมวก และทิศของหมวก (เก้าอี้หัน 0 = กรอบเดียวกับโลก) */
function world(g, M) { const o = g.hat(), R = mul(M, GAME[game](o)), a = app(M, [o.x, o.y, o.z]), b = app(R, MID.map((v) => v * o.scale)), s = g.seat(); return { c: [s.x + a[0] + b[0], s.y + a[1] + b[1], s.z + 128 + a[2] + b[2]], R }; }
function calibrate(g, M, off = [0, 0]) { for (let i = 0; i < 4; i++) { g.step(); const c = world(g, M).c, p = g.px({ x: c[0], y: c[1], z: c[2] }); g.v("g:down", { x: p.x + off[0] / W, y: p.y + off[1] / H }); g.v("g:up"); [0, 1].forEach(() => g.v("g:move", p)); g.step(); g.step(); g.step(); } }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const hubOf = (g) => { const h = g.sh("hub").center; return [h.x, h.y, h.z]; };

test("หาทิศหมวก: คลิก 4 ครั้ง ได้ทิศจริงทั้ง 24 แบบ แม้หัวก้มและคลิกพลาดเล็กน้อย · ลูกศรอยู่กลางหมวก ลากแล้วไปทางลูกศร", () => {
  assert.equal(HEADS.length, 24);
  HEADS.forEach((H0, n) => {
    const M = mul(mul(Rz(4), Ry(-10)), H0), g = boot("hat", {}, { axes: null });
    assert.equal(g.state().cal, 1); assert.equal(g.sh("hub"), undefined, "ยังไม่รู้ทิศ ไม่วาดลูกศร");
    calibrate(g, M, [n % 2 ? 4 : -4, n % 3 ? 3 : -3]);
    assert.equal(g.state().cal, 0, `แบบ ${n}`); assert.equal(g.sent.filter((x) => x[0] === "dorm:tuneAxes").length, 1);
    const w0 = world(g, M).c; assert.ok(dist(hubOf(g), w0) < 5, `แบบ ${n} ลูกศรห่างกลางหมวก ${dist(hubOf(g), w0)}`);
    ["f", "r", "u"].forEach((k, i) => { const a = world(g, M).c; pull(g, k, 8); const b = world(g, M).c, d = b.map((v, j) => v - a[j]); close(d[i], 8, 1, `แบบ ${n} ลาก ${k}`); d.forEach((v, j) => { if (j !== i) close(v, 0, 1.5, `แบบ ${n} ลาก ${k} ไม่เฉ`); }); });
    assert.ok(dist(hubOf(g), world(g, M).c) < 5, "ลูกศรตามหมวกไป");
  });
});
/** ลากวงไปตามวง 30 องศา จากแกนแรกไปแกนที่สอง (dir -1 = ย้อน) */
const AXES3 = { f: [1, 0, 0], r: [0, 1, 0], u: [0, 0, 1] }, RING = { yaw: ["f", "r"], pitch: ["f", "u"], roll: ["u", "r"] };
function twist(g, k, dir = 1, deg = 30) {
  const hub = hubOf(g), s0 = g.sh(`ring:${k}:0`).start, R = dist([s0.x, s0.y, s0.z], hub), [a, b] = RING[k].map((n) => AXES3[n]);
  const at = (d) => { const p = hub.map((v, i) => v + (a[i] * Math.cos(d * RAD) + b[i] * Math.sin(d * RAD)) * R); return g.px({ x: p[0], y: p[1], z: p[2] }); };
  for (let d = 0; d < 360; d += 7) { g.v("g:move", at(d)); if (g.state().hover !== k) continue; g.v("g:down", at(d)); for (let n = 1; n <= 10; n++) g.v("g:move", at(d + (dir * deg * n) / 10)); g.v("g:up"); g.step(); return true; }
  return false;
}
test("หมุนหมวก: เกมนับทิศแบบไหนก็หมุนตามเมาส์เท่าที่ลาก รอบแกนของวง กลางหมวกอยู่ที่เดิม แม้หมวกเอียงอยู่ · ย่อขยายก็อยู่ที่เดิม", () => {
  for (const kind of Object.keys(GAME)) for (const n of [0, 7, 13, 22]) {
    game = kind;
    const M = HEADS[n], g = boot("hat", {}, { axes: null, hat: { x: 3, y: -6, z: 4, pitch: 25, yaw: -40, roll: 30, scale: 1.2 } }); calibrate(g, M, [3, -3]); assert.equal(g.sent.find((x) => x[0] === "dorm:tuneAxes")[1].rot, kind); g.v("g:op", { op: "tilt" }); g.step();
    for (const k of Object.keys(RING)) for (const dir of [1, -1]) {
      const a = world(g, M); assert.ok(twist(g, k, dir), `จับวง ${k} ได้`); const b = world(g, M), D = mul(b.R, T(a.R)), [i, j] = RING[k].map((x) => "fru".indexOf(x));
      assert.ok(dist(a.c, b.c) < 1.5, `${kind} ${n} หมุน ${k} กลางหมวกขยับ ${dist(a.c, b.c)}`);
      close(Math.atan2(D[j][i], D[i][i]) / RAD, 30 * dir, 4, `${kind} ${n} วง ${k}`); assert.ok(D[3 - i - j][3 - i - j] > 0.99, "หมุนรอบแกนของวง");
    }
    const a = world(g, M).c; pull(g, "size", 6); assert.ok(dist(a, world(g, M).c) < 1.5);
  }
  game = "a";
});
test("ทิศที่หาไว้จากรุ่นก่อน (ไม่มีทิศหมุน) = ให้คลิกใหม่ · คลิกที่ 4 ไม่ตรง = เริ่มใหม่", () => {
  assert.equal(boot("hat", {}, { axes: { m: TUNE.axes.m, mid: [0, 0, 10] } }).state().cal, 1);
  const g = boot("hat", {}, { axes: null }), M = HEADS[0]; for (let i = 0; i < 4; i++) { g.step(); const c = world(g, M).c, h = [1000, 0, 128]; const q = i === 3 ? h : c; g.v("g:down", g.px({ x: q[0], y: q[1], z: q[2] })); g.step(); g.step(); g.step(); }
  assert.equal(g.state().cal, 1); assert.equal(g.state().calBad, true); assert.ok(!g.sent.some((x) => x[0] === "dorm:tuneAxes"));
});
test("หาทิศหมวก: คลิกมั่ว = เริ่มใหม่ ไม่บันทึก · ระหว่างหาทิศ ลาก บันทึก หมุนกล้องไม่ได้ · กดย้ำไม่นับ · หาทิศใหม่แล้วเลิก = ค่าเดิม", () => {
  const g = boot("hat", {}, { axes: null }); for (let i = 0; i < 3; i++) { g.v("g:down", { x: 0.5, y: 0.5 }); g.step(); g.step(); g.step(); }
  assert.equal(g.state().cal, 1); assert.equal(g.state().calBad, true); assert.ok(!g.sent.some((x) => x[0] === "dorm:tuneAxes"));
  for (const op of ["save", "undo", "zero", "axes"]) g.v("g:op", { op }); assert.ok(!g.sent.some((x) => x[0] === "dorm:tuneSave")); assert.equal(g.state().cal, 1);
  g.step(); g.step(); g.step(); g.v("g:down", { x: 0.5, y: 0.5 }); g.v("g:down", { x: 0.5, y: 0.5 }); assert.equal(g.state().cal, 2);
  const q = boot("hat", {}, { hat: { ...TUNE.hat, x: 7 } }); q.v("g:op", { op: "axes" }); q.step(); assert.equal(q.hat().x, 0); assert.equal(q.sh("hub"), undefined);
  q.v("g:op", { op: "axes" }); q.step(); assert.equal(q.hat().x, 7); assert.ok(q.sh("hub")); assert.equal(q.state().moved, false);
});
test("ตัวละครนิ่ง: ตอนจัดเก้าอี้ จัดหมวก และตอนลอง · พิธีจริงขยับปกติ", () => {
  assert.deepEqual([...boot().rates, ...boot("hat").rates], [0.01, 0.01]);
  for (const still of [true, false]) { const g = load("main.js"); g.ev("dorm:seat", { x: 5, y: 0, z: 0, yaw: 0, clip: "/c", still }); assert.equal(g.rates.at(-1), still ? 0.01 : undefined); }
});
test("ปิดแล้วคืนกล้อง ปุ่ม หมวก และลบเส้นหมด · เกมใช้ชื่อช่องเส้นอีกแบบก็วาดได้", () => {
  const g = boot("chair", { oldLine: true }); g.step(); assert.ok(g.sh("ax:f").from);
  assert.equal(saved(g).obj.x, 1000); assert.ok(g.running());
  g.ev("dorm:tuneOff", {}); assert.equal(g.running(), false); assert.equal(g.shapes.size, 0); assert.equal(g.hat(), null); assert.equal(g.seat(), null);
  for (const x of ["restore", "lock false", "input", "destroy", "emit portkey:uiOpen false"]) assert.ok(g.log.includes(x), x);
});
test("นั่งเก้าอี้หมวก: เพิ่งวาร์ปมานั่งไม่ติด ลองใหม่ · ลุกแล้วไม่นั่งซ้ำ", () => {
  const g = load("main.js", { refuse: 2 }); g.later.length = 0; const run = () => { const f = g.later.shift(); if (f) f(); };
  g.ev("dorm:seat", { x: 5, y: 0, z: 0, yaw: 0 }); run(); run(); assert.equal(g.seat().x, 5); assert.ok(g.sent.some((x) => x[0] === "dorm:seated"));
  g.ev("dorm:stand", {}); assert.equal(g.seat(), null);
  const q = load("main.js", { refuse: 1 }); q.later.length = 0; q.ev("dorm:seat", { x: 5, y: 0, z: 0, yaw: 0 }); q.ev("dorm:stand", {}); q.later.forEach((f) => f()); assert.equal(q.seat(), null);
});
