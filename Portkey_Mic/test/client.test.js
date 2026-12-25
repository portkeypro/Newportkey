// เทสฝั่งผู้เล่น (จำลองเกม): node test/client.test.js
"use strict";
const assert = require("node:assert");
const path = require("node:path");

let timers = [];
global.setTimeout = (fn) => { timers.push(fn); return timers.length; };
global.clearTimeout = () => {};
let tick = null;
global.setInterval = (fn) => { tick = fn; return 1; };
const flush = () => { for (let i = 0; i < 20 && timers.length; i++) { const t = timers; timers = []; t.forEach((f) => f()); } };
const errors = []; console.error = (...a) => errors.push(a.join(" ")); console.warn = () => {};

const handlers = new Map(), toServer = [];
global.Events = { on: (n, f) => handlers.set(n, f), emitServer: (n, d) => toServer.push([n, JSON.parse(d)]) };
const fire = (n, d) => handlers.get(n)(typeof d === "string" ? d : JSON.stringify(d));
const keys = new Map();
global.Key = { bind: (k, st, fn) => { if (k === "pageup") throw new Error("unknown key"); keys.set(k, fn); return true; }, getLabel: (k) => (k === "pgup" ? "PgUp" : k.toUpperCase()) };
const web = { created: [], emits: [], on: new Map() };
const focus = [];
global.Web = { getScreenSize: () => ({ width: 1920, height: 1080 }), createView: (url, o) => { web.created.push([url, o]); return 7; }, focusView: (id, on) => focus.push(on),
  on: (id, n, f) => web.on.set(n, f), emit: (id, n, d) => web.emits.push([n, JSON.parse(JSON.stringify(d))]) };
const shapes = new Map(), shapeLog = [];
global.Shapes = { create: (k, o) => { shapes.set(k, o); shapeLog.push(["create", o]); return true; }, update: (k, c) => { Object.assign(shapes.get(k), c); shapeLog.push(["update", c]); return true; },
  destroy: (k) => { shapeLog.push(["destroy"]); return shapes.delete(k); } };
const labels = new Map();
global.Nametags = { setLabel: (id, t, ms, c) => labels.set(id, [t, ms, c]), clearLabel: (id) => labels.delete(id) };
const notes = [];
global.Game = { notify: (t) => notes.push(t) };
const VC = { tier: 1, talking: false, mic: true, enabled: true, setTier: [] };
global.Voice = { getTier: () => VC.tier, setTier: (t) => { VC.setTier.push(t); VC.tier = t; }, isTalking: () => VC.talking, hasMicrophone: () => VC.mic, isEnabled: () => VC.enabled,
  getTransmitMode: () => "pushToTalk", getPushToTalkKey: () => "v" };

require(path.join(__dirname, "..", "client", "main.js"));
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }
const lastUi = (n) => { for (let i = web.emits.length - 1; i >= 0; i--) if (web.emits[i][0] === n) return web.emits[i][1]; return null; };

test("เปิดหน้าไอคอนไมค์ (ไม่รับเมาส์) + ผูกปุ่ม PgUp (ลองชื่อสำรองได้) + ขอค่าจากเซิร์ฟ", () => {
  assert.strictEqual(web.created[0][0], "fw://resources/Portkey_Mic/ui/mic.html");
  assert.strictEqual(web.created[0][1].focus, false);
  assert.ok(keys.has("pgup"), "pageup ใช้ไม่ได้ ใช้ pgup แทน");
  assert.ok(keys.has("h"));
  flush();
  assert.deepStrictEqual(toServer.find((x) => x[0] === "pkmic:hello")[1], { v: "1.3.0" });
});
test("ได้ค่าจากเซิร์ฟ → ไอคอนโชว์ 'ปกติ 15 ม.' + ป้าย PgUp", () => {
  web.on.get("m:ready")();
  fire("pkmic:state", { tier: 1, ranges: { whisper: 1.5, normal: 15, shout: 40 }, muted: false });
  const s = lastUi("m:state");
  assert.deepStrictEqual(s, { tier: 1, meters: 15, talking: false, muted: false, noMic: false, key: "PgUp", hidden: false, layout: null });
});
test("พูด (กด V) → ไอคอนสว่าง · หยุด → จาง", () => {
  VC.talking = true; tick();
  assert.strictEqual(lastUi("m:state").talking, true);
  VC.talking = false; tick();
  assert.strictEqual(lastUi("m:state").talking, false);
});
test("PgUp: ปกติ → ตะโกน · วงกลมบางๆ จางๆ 40 ม. ติดตัว แล้วจางหาย", () => {
  keys.get("pgup")();
  assert.deepStrictEqual(VC.setTier, [2]);
  const ring = shapes.get("pkmic:ring");
  assert.strictEqual(ring.type, "ring"); assert.strictEqual(ring.attachTo, "localPlayer"); assert.strictEqual(ring.ground, true);
  assert.strictEqual(ring.radius, 4000, "เซนติเมตร");
  assert.strictEqual(ring.thickness, 1, "เส้นบาง"); assert.strictEqual(ring.fill, null);
  assert.ok(ring.color.a <= 0.25, "จาง"); assert.ok(Math.max(ring.color.r, ring.color.g, ring.color.b) <= 0.6, "สีหม่น ไม่เรืองแสง");
  assert.ok(ring.color.r > ring.color.b, "ตะโกนสีแดง");
  const toast = lastUi("m:toast");
  assert.strictEqual(toast.tier, 2); assert.strictEqual(toast.meters, 40);
  assert.strictEqual(lastUi("m:state").meters, 40);
  flush();
  assert.ok(!shapes.has("pkmic:ring"), "3 วินาทีแล้วหายไป");
  assert.ok(shapeLog.filter((x) => x[0] === "update").length >= 2, "ค่อยๆ จาง");
  keys.get("pgup")();
  assert.deepStrictEqual(VC.setTier, [2, 0]);
  assert.strictEqual(shapes.get("pkmic:ring").radius, 150, "กระซิบ 1.5 ม.");
  assert.ok(shapes.get("pkmic:ring").color.b > shapes.get("pkmic:ring").color.r, "กระซิบสีฟ้า");
  flush();
});
test("ป้าย (speaking) เหนือหัวคนอื่นที่พูด แล้วลบตอนหยุด", () => {
  fire("pkmic:talk", { id: 22, on: true });
  assert.deepStrictEqual(labels.get(22).slice(0, 2), ["(speaking)", 1500]);
  labels.delete(22);
  for (let i = 0; i < 4; i++) tick();
  assert.ok(labels.has(22), "ยังพูดอยู่ ต่ออายุป้าย");
  fire("pkmic:talk", { id: 22, on: false });
  for (let i = 0; i < 4; i++) tick();
  assert.ok(!labels.has(22));
});
test("แอดมินใบ้ → แจ้งผู้เล่น + ไอคอนขึ้น 'ถูกใบ้' + กด V ก็ไม่สว่าง", () => {
  fire("pkmic:state", { tier: 0, ranges: { whisper: 1.5, normal: 15, shout: 40 }, muted: true });
  assert.ok(notes.includes("🔇 แอดมินปิดไมค์ของคุณ"));
  VC.talking = true; tick();
  const s = lastUi("m:state");
  assert.strictEqual(s.muted, true); assert.strictEqual(s.talking, false);
  VC.talking = false;
  fire("pkmic:state", { tier: 0, ranges: { whisper: 1.5, normal: 15, shout: 40 }, muted: false });
  assert.ok(notes.includes("🔊 แอดมินเปิดไมค์ให้แล้ว"));
});
test("เซิร์ฟสั่งวาดวง (ring) หลังเปลี่ยนโหมด", () => {
  fire("pkmic:state", { tier: 0, ranges: { whisper: 1.5, normal: 15, shout: 40 }, muted: false, ring: true });
  assert.ok(shapes.has("pkmic:ring")); flush();
});
test("H ซ่อน/แสดงไอคอนไมค์", () => {
  keys.get("h")(); assert.strictEqual(lastUi("m:state").hidden, true);
  keys.get("h")(); assert.strictEqual(lastUi("m:state").hidden, false);
});
test("/miccheck: ส่งค่าจากเครื่องให้เซิร์ฟ", () => {
  VC.mic = false; tick();
  assert.strictEqual(lastUi("m:state").noMic, true);
  fire("pkmic:check", {});
  const r = toServer.filter((x) => x[0] === "pkmic:report").pop()[1];
  assert.deepStrictEqual({ hasMic: r.hasMic, enabled: r.enabled, mode: r.mode, ptt: r.ptt, ringKey: r.ringKey, view: r.view }, { hasMic: false, enabled: true, mode: "pushToTalk", ptt: "v", ringKey: "PgUp", view: true });
});
test("v1.3.0 /micedit: หน้าจอรับเมาส์ → ลากเสร็จส่งตำแหน่งให้เซิร์ฟ → ปิดรับเมาส์", () => {
  fire("pkmic:edit", { on: true, layout: { x: 0.5, y: 0.5, s: 1 } });
  assert.strictEqual(focus[focus.length - 1], true);
  assert.deepStrictEqual(lastUi("m:edit"), { on: true, layout: { x: 0.5, y: 0.5, s: 1 } });
  web.on.get("m:layout")(JSON.stringify({ x: 0.2, y: 0.3, s: 1.5 }));
  assert.deepStrictEqual(toServer.filter((x) => x[0] === "pkmic:layout").pop()[1], { x: 0.2, y: 0.3, s: 1.5 });
  web.on.get("m:editDone")();
  assert.strictEqual(focus[focus.length - 1], false);
  assert.strictEqual(lastUi("m:edit").on, false);
  fire("pkmic:state", { tier: 1, ranges: { whisper: 1.5, normal: 10, shout: 20 }, muted: false, layout: { x: 0.2, y: 0.3, s: 1.5 } });
  assert.deepStrictEqual(lastUi("m:state").layout, { x: 0.2, y: 0.3, s: 1.5 });
});
assert.deepStrictEqual(errors, []);
console.info(`\n${pass} passed`);
