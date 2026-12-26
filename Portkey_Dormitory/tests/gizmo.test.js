// v0.5.0 จัดตำแหน่งเก้าอี้หมวกด้วยเมาส์ และการนั่ง (ฝั่งเครื่องผู้เล่น)
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const SRC = path.join(__dirname, "..");
const W = 1920, H = 1080, RAD = Math.PI / 180;

function load(file, opt = {}) {
  const on = {}, view = {}, sent = [], log = [], shapes = new Map(); let pose = null, tick = null, offset = null, anchor = null; const later = [];
  const ctx = { console: { log() {}, warn: (...a) => log.push(a.join(" ")) }, Math, JSON,
    setInterval: (f) => { tick = f; return 1; }, clearInterval: () => { tick = null; }, setTimeout: (f) => { later.push(f); return later.length; }, clearTimeout() {},
    Events: { on: (n, f) => { (on[n] ||= []).push(f); }, emit: (n, v) => log.push(`emit ${n} ${v}`), emitServer: (n, d) => sent.push([n, d]) },
    Web: { createView: () => 7, destroyView: () => log.push("destroy"), on: (id, n, f) => { view[n] = f; }, emit: (id, n, d) => { view.last = d; }, getScreenSize: () => ({ width: W, height: H }), focusView() {} },
    Camera: { activate: (p) => { pose = p; }, setPose: (p) => { pose = p; }, restore: () => log.push("restore"), worldToScreen: () => undefined, capture: () => null },
    Shapes: { create: (k, o) => { if (opt.oldLine && o.type === "line" && o.start) throw new Error("start"); shapes.set(k, o); }, update: (k, o) => shapes.set(k, o), destroy: (k) => shapes.delete(k) },
    Game: { lockControls: (v) => log.push(`lock ${v}`), notify() {} }, Key: { bind() {} }, World: {},
    LocalPlayer: { anchor: (a) => { if (opt.refuse && opt.refuse-- > 0) return false; anchor = a; return true; }, getAnchor: () => anchor, releaseAnchor: (e) => { anchor = null; log.push("release"); }, playClip() {}, stopEmote() {},
      equipProp: (p, o) => { offset = o.offset; return true; }, setPropOffset: (k, o) => { if (!offset) return false; offset = o; return true; }, clearProp: () => { offset = null; },
      getBonePosition: () => ({ x: anchor.x, y: anchor.y, z: anchor.z + 128 }), stopPlayerInput() {}, restorePlayerInput: () => log.push("input"), getPosition: () => ({ x: 0, y: 0, z: 0 }) } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(SRC, "client", file), "utf8"), ctx);
  const px = (p) => { const y = pose.rotation.yaw * RAD, t = pose.rotation.pitch * RAD, d = { x: p.x - pose.position.x, y: p.y - pose.position.y, z: p.z - pose.position.z };
    const dep = d.x * Math.cos(t) * Math.cos(y) + d.y * Math.cos(t) * Math.sin(y) + d.z * Math.sin(t), k = W / 2 / Math.tan(35 * RAD) / dep;
    return { x: (W / 2 + (d.y * Math.cos(y) - d.x * Math.sin(y)) * k) / W, y: (H / 2 - (d.z * Math.cos(t) - (d.x * Math.cos(y) + d.y * Math.sin(y)) * Math.sin(t)) * k) / H }; };
  return { ev: (n, d) => (on[n] || []).forEach((f) => f(typeof d === "string" ? d : JSON.stringify(d))), v: (n, d) => view[n](JSON.stringify(d || {})), step: () => tick && tick(), running: () => !!tick,
    sh: (k) => shapes.get(`Portkey_Dormitory:gz:${k}`), shapes, px, sent, log, later, state: () => view.last, hat: () => offset, seat: () => anchor };
}
const TUNE = { chair: { x: 1000, y: 0, z: 95, yaw: 0 }, hat: { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, scale: 1 }, turn: 0, hatPath: "/Game/h", hatKey: "k" };
const boot = (o) => { const g = load("gizmo.js", o); g.ev("dorm:tune", TUNE); g.v("g:ready"); g.step(); return g; };
/** ลากจากปลายลูกศรไปอีก cm ตามแกน */
function pull(g, k, cm, shift) {
  const tip = g.sh(`tip:${k}`).center, hub = g.sh("hub").center, L = Math.hypot(tip.x - hub.x, tip.y - hub.y, tip.z - hub.z), n = (a) => (tip[a] - hub[a]) / L;
  const a = g.px(tip), b = g.px({ x: tip.x + n("x") * cm, y: tip.y + n("y") * cm, z: tip.z + n("z") * cm });
  g.v("g:move", a); g.v("g:down", a); g.v("g:move", { ...b, shift }); g.v("g:up"); g.step();
}
const close = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ""} ได้ ${a} ควรราว ${b}`);

test("ลากลูกศร: เก้าอี้เลื่อนตามแกนที่ลากเท่านั้น และตัวแอดมินนั่งตาม · Shift = ละเอียด", () => {
  const g = boot(); assert.equal(g.seat().z, 0);
  pull(g, "f", 20); const c = g.state().chair; close(c.x, 1020, 0.5); assert.equal(c.y, 0); assert.equal(c.z, 95); assert.equal(g.seat().x, c.x);
  pull(g, "u", 10); close(g.state().chair.z, 105, 0.5); const z = g.state().chair.z;
  pull(g, "r", 20, true); close(g.state().chair.y, 4, 0.5); assert.equal(g.state().chair.z, z);
});
test("ลากวง: หมุนไปทางเดียวกับเมาส์", () => {
  const g = boot(), hub = g.sh("hub").center, s0 = g.sh("ring:yaw:7").start, R = Math.hypot(s0.x - hub.x, s0.y - hub.y), at = (d) => g.px({ x: hub.x + Math.cos(d * RAD) * R, y: hub.y + Math.sin(d * RAD) * R, z: hub.z });
  let from = null; for (let d = 100; d < 260 && !from; d += 10) { g.v("g:move", at(d)); if (g.state().hover === "yaw") from = d; } assert.ok(from);
  g.v("g:down", at(from)); for (let i = 1; i <= 20; i++) g.v("g:move", at(from + i)); g.v("g:up"); const y = g.state().chair.yaw; assert.ok(y > 5 && y < 45, `หมุนได้ ${y}`);
});
test("โหมดหมวก: ลูกศรขยับหมวกอย่างเดียว · มี 3 วง · หมุนลูกศรได้ · ขนาดมีขอบเขต", () => {
  const g = boot(); g.v("g:op", { op: "part", v: "hat" }); g.step(); for (const k of ["yaw", "pitch", "roll"]) assert.ok(g.sh(`ring:${k}:0`));
  pull(g, "u", 5); close(g.hat().z, 5, 0.5); assert.equal(g.state().chair.x, 1000); assert.equal(g.state().chair.z, 95);
  const f0 = g.sh("tip:f").center; g.v("g:op", { op: "turn" }); g.step(); assert.notDeepEqual({ ...g.sh("tip:f").center }, { ...f0 });
  for (let i = 0; i < 60; i++) g.v("g:op", { op: "scale", v: "-0.05" }); assert.equal(g.state().hat.scale, 0.3);
  g.v("g:op", { op: "undo" }); g.step(); assert.equal(g.hat().scale, 1); assert.equal(g.state().moved, false);
});
test("บันทึกส่งค่าให้เซิร์ฟ · ปิดแล้วคืนกล้อง ปุ่ม หมวก และลบเส้นหมด · เกมใช้ชื่อช่องเส้นอีกแบบก็วาดได้", () => {
  const g = boot({ oldLine: true }); g.step(); assert.ok(g.sh("ax:f").from);
  g.v("g:op", { op: "save" }); assert.equal(g.sent[0][0], "dorm:tuneSave"); assert.equal(g.sent[0][1].chair.x, 1000); assert.ok(g.running());
  g.ev("dorm:tuneOff", {}); assert.equal(g.running(), false); assert.equal(g.shapes.size, 0); assert.equal(g.hat(), null); assert.equal(g.seat(), null);
  for (const x of ["restore", "lock false", "input", "destroy", "emit portkey:uiOpen false"]) assert.ok(g.log.includes(x), x);
});
test("นั่งเก้าอี้หมวก: เพิ่งวาร์ปมานั่งไม่ติด ลองใหม่ · ลุกแล้วไม่นั่งซ้ำ", () => {
  const g = load("main.js", { refuse: 2 }); g.later.length = 0; const run = () => { const f = g.later.shift(); if (f) f(); };
  g.ev("dorm:seat", { x: 5, y: 0, z: 0, yaw: 0 }); run(); run(); assert.equal(g.seat().x, 5); assert.ok(g.sent.some((x) => x[0] === "dorm:seated"));
  g.ev("dorm:stand", {}); assert.equal(g.seat(), null);
  const q = load("main.js", { refuse: 1 }); q.later.length = 0; q.ev("dorm:seat", { x: 5, y: 0, z: 0, yaw: 0 }); q.ev("dorm:stand", {}); q.later.forEach((f) => f()); assert.equal(q.seat(), null);
});
