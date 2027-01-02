// เทสจำลองฝั่งผู้เล่นของ Portkey_FishLab/client/main.js (ลากลูกศรในฉาก)
// รัน: node Portkey_FishLab/test/client.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");

function makeClient() {
  const handlers = {}, webHandlers = {}, shapes = new Map(), sent = [], webSent = [], keys = new Map(), notes = [];
  const timeouts = [], clips = [];
  const state = { locked: false, input: true, views: 0, destroyed: 0, uiOpen: [], urls: [] };
  let now = 1000000;
  const D = function () {}; D.now = () => now;
  const ctx = {
    JSON, Math, Number, String, Object, Array, Map, Set, Error, Date: D,
    console: { log() {}, warn() {}, error() {} },
    setInterval: () => 7, clearInterval: () => {},
    setTimeout: (fn, ms) => { timeouts.push([fn, ms]); return timeouts.length; }, clearTimeout: () => {},
    Events: {
      on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); },
      emit: (n, v) => { if (n === "portkey:uiOpen") state.uiOpen.push(v); },
      emitServer: (n, d) => sent.push([n, JSON.parse(d)]),
    },
    Web: {
      createView: (url) => { state.views++; state.urls.push(url); return url.includes("sound.html") ? 9 : 5; },
      destroyView: () => { state.destroyed++; },
      focusView: () => {},
      on: (id, n, fn) => { webHandlers[id === 9 ? `snd:${n}` : n] = fn; },
      emit: (id, n, d) => webSent.push([id === 9 ? `snd:${n}` : n, d]),
      getScreenSize: () => ({ width: 1920, height: 1080 }),
    },
    // กล้องมองด้านข้าง: แกน x ของโลก = แนวนอนบนจอ · z = แนวตั้ง
    Camera: { capture: () => ({ position: { x: 0, y: -2000, z: 0 }, rotation: { yaw: 90, pitch: 0 } }), worldToScreen: (p) => ({ x: 0.5 + p.x / 4000, y: 0.5 - p.z / 4000 }) },
    Shapes: { create: (k, o) => shapes.set(k, o), update: (k, o) => shapes.set(k, { ...shapes.get(k), ...o }), destroy: (k) => shapes.delete(k) },
    Key: { bind: (k, s, fn) => keys.set(k, fn), unbind: (k) => keys.delete(k), isDown: () => true },
    Game: { lockControls: (on) => { state.locked = on; }, notify: (t) => notes.push(t) },
    LocalPlayer: { stopPlayerInput: () => { state.input = false; }, restorePlayerInput: () => { state.input = true; }, playClip: (c, o) => clips.push([c, !!(o && o.loop)]), stopEmote: () => clips.push(["stop"]) },
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "client/main.js" });
  const fire = (n, d) => { for (const fn of handlers[n] || []) fn(typeof d === "string" ? d : JSON.stringify(d)); };
  return { ctx, timeouts, clips, runTimers: () => { while (timeouts.length) timeouts.shift()[0](); }, handlers, webHandlers, shapes, sent, webSent, keys, notes, state, fire, web: (n, d) => webHandlers[n](JSON.stringify(d || {})), tick: (ms) => { now += ms; } };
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
  assert.ok(c.state.urls[0].endsWith("/ui/gizmo.html?v=1.9.0"), `v1.3.1 ต่อเลขเวอร์ชัน: ${c.state.urls[0]}`);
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

test("v1.1.0 วงแดงตะแคง: วาดได้ ลากแล้วส่งค่า roll", () => {
  const c = makeClient(); open(c); c.web("g:ready");
  assert.ok(c.shapes.has("Portkey_FishLab:gz:roll:0"));
  // วงแดงตั้งตรง ขวางหัวปลา (หัวปลาหัน yaw 90 = แกน y) → วงอยู่ในระนาบ x-z ที่จุดน้ำ รัศมี 0.55 × 285
  const R = 285 * 0.55, top = { x: 0.5 + 400 / 4000, y: 0.5 - (-60 + R) / 4000 };
  c.web("g:down", { x: top.x + 0.0005, y: top.y, button: 0 });
  assert.strictEqual(lastState(c).drag, true, "จับวงแดงได้");
  c.tick(200); c.web("g:move", { x: top.x + 0.03, y: top.y + 0.02 });
  c.web("g:up");
  const s = lastSent(c, "set");
  assert.ok(s && Number.isFinite(s.v.roll) && s.v.roll !== 90, JSON.stringify(s));
});

test("v1.1.0 เสียงตามช่วง: เปิดหน้าเสียง (มองไม่เห็น) แล้วเล่นไฟล์ · ท่าตอนถึงมือ", () => {
  const c = makeClient();
  c.fire("pkflab:moment", { k: "start", sound: { file: "sound-effect-3006.mp3", vol: 0.5 } });
  assert.ok(c.state.urls.some((u) => u.endsWith("/ui/sound.html?v=1.9.0")));
  assert.ok(/new Audio\(`\/Portkey_Effects\/ui\/sounds\//.test(fs.readFileSync(path.join(__dirname, "..", "ui", "sound.html"), "utf8")), "v1.4.1 หน้าเสียงเล่นจากคลังกลาง");
  assert.ok(!c.webSent.some(([n]) => n === "snd:s:play"), "รอหน้าเสียงพร้อมก่อน");
  c.webHandlers["snd:s:ready"]("{}");
  assert.ok(c.webSent.some(([n, d]) => n === "snd:s:play" && d.file === "sound-effect-3006.mp3" && d.vol === 0.5));
  // v1.9.0 เสียงของเกม = ให้เกมเล่น ไม่ส่งไปหน้าเสียง
  const gp = []; c.ctx.Audio = { playSound: (ev, o) => { gp.push([ev, o]); return 1; } };
  const n0 = c.webSent.length; c.fire("pkflab:moment", { k: "peak", sound: { file: "wwise:diffindo_cast", vol: 1 } });
  assert.ok(gp.length === 1 && gp[0][0] === "diffindo_cast" && c.webSent.length === n0, JSON.stringify(gp));
  c.fire("pkflab:moment", { k: "end", sound: { file: "sound-effect-3007.mp3", vol: 1 }, pose: { in: "/Game/A.A", loop: "/Game/B.B", ms: 2000 } });
  assert.strictEqual(c.state.views, 1, "ใช้หน้าเสียงเดิม");
  assert.deepStrictEqual(c.clips[0], ["/Game/A.A", false]);
  c.runTimers();
  assert.deepStrictEqual(c.clips[1], ["/Game/B.B", true]);
  c.runTimers();
  assert.deepStrictEqual(c.clips[2], ["stop"]);
  c.fire("pkflab:moment", { k: "pose", pose: { in: "/Game/C.C", loop: "", ms: 1500 } });
  c.runTimers();
  assert.deepStrictEqual(c.clips.slice(3), [["/Game/C.C", false], ["stop"]]);
});

test("v1.1.0 แผงได้รายชื่อชุด ท่า และไฟล์เสียง", () => {
  const c = makeClient();
  c.fire("pkflab:giz", { on: true, base: { x: 0, y: 0, z: 0, yaw: 0 }, cfg: CFG, sel: "start", setId: "s2", sets: [{ id: "s1", name: "A" }, { id: "s2", name: "B" }], poses: [{ id: "", label: "x" }], soundFiles: ["a.mp3"] });
  c.web("g:ready");
  const s = lastState(c);
  assert.strictEqual(s.setId, "s2"); assert.strictEqual(s.sets.length, 2); assert.strictEqual(s.poses.length, 1); assert.deepStrictEqual(s.soundFiles, ["a.mp3"]);
});

test("v1.3.0 จุดเอฟเฟกต์: วาดจุดชมพู · เลือกแล้วมีแค่ลูกศร · ลากแล้วส่ง fx.off", () => {
  const c = makeClient();
  const cfg = JSON.parse(JSON.stringify(CFG));
  cfg.fx = { start: { set: "", off: { f: 0, r: 0, u: 0 } }, peak: { set: "", off: { f: 0, r: 0, u: 0 } }, trail: { set: "", everyMs: 400, off: { f: 0, r: 0, u: 0 } }, end: { set: "fx:a", off: { f: 0, r: 0, u: 100 } } };
  c.fire("pkflab:giz", { on: true, base: { x: 0, y: 0, z: 0, yaw: 0 }, cfg, sel: "start", models: ["A", "B", "C"], eases: ["line", "slow", "hang"], defaults: CFG });
  c.web("g:ready");
  const P = "Portkey_FishLab:gz:";
  const dot = c.shapes.get(`${P}fxp:end`);
  assert.ok(dot, "มีจุดเอฟเฟกต์ถึงมือ"); assert.strictEqual(dot.center.x, 70); assert.strictEqual(dot.center.z, 160);
  assert.ok(!c.shapes.has(`${P}fxp:start`), "ช่วงที่ไม่ได้เลือกเอฟเฟกต์ไม่มีจุด");
  c.web("g:op", { op: "sel", v: "fx:end" });
  assert.strictEqual(lastSent(c, "sel").v, "fx:end");
  assert.strictEqual(lastState(c).sel, "fx:end");
  assert.ok(!c.shapes.has(`${P}ring:0`) && !c.shapes.has(`${P}roll:0`), "จุดเอฟเฟกต์ไม่มีวงหมุน");
  const ax = c.shapes.get(`${P}ax:u`); assert.strictEqual(ax.start.z, 160);
  const tip = { x: 0.5 + ax.end.x / 4000, y: 0.5 - ax.end.z / 4000 };
  c.web("g:down", { x: tip.x, y: tip.y, button: 0 });
  assert.strictEqual(lastState(c).drag, true);
  c.tick(200); c.web("g:move", { x: tip.x, y: tip.y - 0.01 }); c.web("g:up");
  const s2 = lastSent(c, "set");
  assert.ok(s2 && s2.v.fx && s2.v.fx.end, JSON.stringify(s2));
  assert.ok(s2.v.fx.end.off.u > 120, `u = ${s2.v.fx.end.off.u}`);
  assert.strictEqual(s2.v.fx.end.set, "fx:a"); assert.strictEqual(s2.v.end, undefined, "ไม่ไปขยับจุดปลา");
  c.web("g:op", { op: "set", v: { fx: { ...s2.v.fx, end: { ...s2.v.fx.end, set: "" } } } });
  assert.strictEqual(lastState(c).sel, "end", "เลิกเลือกเอฟเฟกต์ = กลับไปจุดปลา");
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
