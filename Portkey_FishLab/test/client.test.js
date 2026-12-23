// เทสจำลองฝั่งผู้เล่นของ Portkey_FishLab/client/main.js (ลากลูกศรในฉาก)
// รัน: node Portkey_FishLab/test/client.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");

function makeClient() {
  const handlers = {}, webHandlers = {}, shapes = new Map(), sent = [], webSent = [], keys = new Map(), notes = [];
  const state = { locked: false, input: true, views: 0, destroyed: 0, uiOpen: [] };
  let now = 1000000;
  const D = function () {}; D.now = () => now;
  const ctx = {
    JSON, Math, Number, String, Object, Array, Map, Set, Error, Date: D,
    console: { log() {}, warn() {}, error() {} },
    setInterval: () => 7, clearInterval: () => {},
    Events: {
      on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); },
      emit: (n, v) => { if (n === "portkey:uiOpen") state.uiOpen.push(v); },
      emitServer: (n, d) => sent.push([n, JSON.parse(d)]),
    },
    Web: {
      createView: () => { state.views++; return 5; },
      destroyView: () => { state.destroyed++; },
      focusView: () => {},
      on: (id, n, fn) => { webHandlers[n] = fn; },
      emit: (id, n, d) => webSent.push([n, d]),
      getScreenSize: () => ({ width: 1920, height: 1080 }),
    },
    // กล้องมองด้านข้าง: แกน x ของโลก = แนวนอนบนจอ · z = แนวตั้ง
    Camera: { capture: () => ({ position: { x: 0, y: -2000, z: 0 }, rotation: { yaw: 90, pitch: 0 } }), worldToScreen: (p) => ({ x: 0.5 + p.x / 4000, y: 0.5 - p.z / 4000 }) },
    Shapes: { create: (k, o) => shapes.set(k, o), update: (k, o) => shapes.set(k, { ...shapes.get(k), ...o }), destroy: (k) => shapes.delete(k) },
    Key: { bind: (k, s, fn) => keys.set(k, fn), unbind: (k) => keys.delete(k), isDown: () => true },
    Game: { lockControls: (on) => { state.locked = on; }, notify: (t) => notes.push(t) },
    LocalPlayer: { stopPlayerInput: () => { state.input = false; }, restorePlayerInput: () => { state.input = true; } },
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "client/main.js" });
  const fire = (n, d) => { for (const fn of handlers[n] || []) fn(typeof d === "string" ? d : JSON.stringify(d)); };
  return { handlers, webHandlers, shapes, sent, webSent, keys, notes, state, fire, web: (n, d) => webHandlers[n](JSON.stringify(d || {})), tick: (ms) => { now += ms; } };
}
const CFG = { model: "A", start: { f: 400, r: 0, u: -60 }, peak: { f: 235, r: 0, u: 300 }, end: { f: 70, r: 0, u: 60 }, pitch: 0, roll: 90, yaw: 0, scale: 1.5, ms: 2500, hang: 0.8, ease: "slow", wiggle: 0, stepMs: 33 };
const open = (c) => c.fire("pkflab:giz", { on: true, base: { x: 0, y: 0, z: 0, yaw: 0 }, cfg: JSON.parse(JSON.stringify(CFG)), sel: "start", models: ["A", "B", "C"], eases: ["line", "slow", "hang"], defaults: CFG });
const lastSent = (c, op) => { for (let i = c.sent.length - 1; i >= 0; i--) if (c.sent[i][1].op === op) return c.sent[i][1]; return null; };
const lastState = (c) => { for (let i = c.webSent.length - 1; i >= 0; i--) if (c.webSent[i][0] === "g:state") return c.webSent[i][1]; return null; };

let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log(`ok   ${name}`); } catch (e) { fail++; console.log(`FAIL ${name}\n     ${e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n     ") : e}`); } }

test("เปิด: สร้างหน้าจอ ล็อกตัวละคร วาดเส้นโค้ง 3 จุด ลูกศร และวงหมุน", () => {
  const c = makeClient(); open(c);
  assert.strictEqual(c.state.views, 1); assert.strictEqual(c.state.locked, true); assert.strictEqual(c.state.input, false);
  assert.deepStrictEqual(c.state.uiOpen, [true]);
  const ks = [...c.shapes.keys()];
  for (const k of ["pt:start", "pt:peak", "pt:end", "ax:f", "ax:r", "ax:u", "ring:0", "face", "cv:1", "cv:24"]) assert.ok(ks.includes(`Portkey_FishLab:gz:${k}`), k);
  c.web("g:ready");
  const s = lastState(c);
  assert.strictEqual(s.sel, "start"); assert.strictEqual(s.cfg.start.f, 400); assert.ok(s.defaults);
});

test("ลากลูกศรแดง = จุดน้ำเลื่อนไปข้างหน้า แล้วส่งค่าให้เซิร์ฟ", () => {
  const c = makeClient(); open(c); c.web("g:ready");
  // ปลายลูกศรแดงของจุดน้ำ (400 + 285 ซม.) บนจอ
  const tipX = 0.5 + 685 / 4000, y = 0.5 + 60 / 4000;
  c.web("g:down", { x: tipX, y, button: 0 });
  assert.strictEqual(lastState(c).drag, true);
  c.tick(200); c.web("g:move", { x: tipX + 0.02, y });
  c.web("g:up");
  const s = lastSent(c, "set");
  assert.ok(s && s.v.start, JSON.stringify(c.sent));
  assert.ok(Math.abs(s.v.start.f - 480) <= 2, `f = ${s.v.start.f}`);
  assert.strictEqual(s.v.start.u, -60);
});

test("คลิกจุดสูงสุด = เลือกจุดนั้น (ลูกศรย้ายไป)", () => {
  const c = makeClient(); open(c); c.web("g:ready");
  c.web("g:down", { x: 0.5 + 235 / 4000, y: 0.5 - 300 / 4000, button: 0 });
  assert.strictEqual(lastSent(c, "sel").v, "peak");
  assert.strictEqual(lastState(c).sel, "peak");
  const ax = c.shapes.get("Portkey_FishLab:gz:ax:u");
  assert.strictEqual(ax.start.x, 235); assert.strictEqual(ax.start.z, 300);
});

test("ล้อเมาส์ = ขนาดปลา · แถบเลื่อน = ส่งค่า · เล่นดูซ่อนลูกศร", () => {
  const c = makeClient(); open(c); c.web("g:ready");
  c.web("g:scale", { v: 0.05 });
  assert.strictEqual(lastSent(c, "set").v.scale, 1.55);
  c.web("g:op", { op: "set", v: { ms: 4000 } });
  assert.strictEqual(lastSent(c, "set").v.ms, 4000);
  c.web("g:op", { op: "play" });
  assert.ok(lastSent(c, "play"));
  assert.ok(!c.shapes.has("Portkey_FishLab:gz:ax:f"), "ซ่อนลูกศรตอนเล่น");
  assert.ok(c.shapes.has("Portkey_FishLab:gz:cv:1"), "เส้นโค้งยังอยู่");
  c.fire("pkflab:giz", { on: true, base: { x: 0, y: 0, z: 0, yaw: 0 }, cfg: CFG, sel: "start", playing: false });
  assert.ok(c.shapes.has("Portkey_FishLab:gz:ax:f"), "เล่นจบ ลูกศรกลับมา");
});

test("Tab = โหมดเดิน (ปลดล็อก) · Tab อีกครั้ง = กลับมาลาก", () => {
  const c = makeClient(); open(c); c.web("g:ready");
  c.web("g:op", { op: "walk" });
  assert.strictEqual(c.state.locked, false); assert.strictEqual(c.state.input, true); assert.strictEqual(lastState(c).walk, true);
  c.tick(400); c.keys.get("tab")("tab", "down");
  assert.strictEqual(c.state.locked, true); assert.strictEqual(lastState(c).walk, false);
});

test("ปิด: ลบรูปทรงทั้งหมด คืนการควบคุม ปิดหน้าจอ", () => {
  const c = makeClient(); open(c);
  c.fire("pkflab:giz", { on: false });
  assert.strictEqual(c.shapes.size, 0); assert.strictEqual(c.state.locked, false); assert.strictEqual(c.state.input, true);
  assert.strictEqual(c.state.destroyed, 1); assert.deepStrictEqual(c.state.uiOpen, [true, false]);
  assert.strictEqual(c.keys.size, 0);
});

test("ข้อความจากเซิร์ฟ: ขึ้นในแผง (ถ้าเปิดอยู่) หรือ notify", () => {
  const c = makeClient();
  c.fire("pkflab:notify", { msg: "hello" });
  assert.deepStrictEqual(c.notes, ["hello"]);
  open(c); c.web("g:ready");
  c.fire("pkflab:notify", { msg: "saved" });
  assert.ok(c.webSent.some(([n, d]) => n === "g:toast" && d.msg === "saved"));
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
