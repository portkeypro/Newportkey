// เทสจำลองฝั่งผู้เล่นสำหรับ Portkey_Treasure/client/main.js
// รัน: node Portkey_Treasure/test/client.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
function makeClient(opts = {}) {
  const on = {}, webOn = {}, toServer = [], toView = [], errors = [], intervals = [], timeouts = [], keys = {}, clock = { t: 1e6 };
  const S = { pos: { x: 0, y: 0, z: 95 }, yaw: 0, riding: false, clips: [], stopped: 0, destroyed: 0 };
  const ctx = {
    JSON, Math, Number, String, Object, Array, Date: { now: () => clock.t },
    console: { log() {}, warn: (...a) => errors.push(a.join(" ")) },
    setInterval: (f) => intervals.push(f), setTimeout: (f) => timeouts.push(f), clearTimeout() {},
    Events: { on: (n, f) => (on[n] = on[n] || []).push(f), emit: (n, d) => (on[n] || []).forEach((f) => f(d)), emitServer: (n, d) => toServer.push([n, JSON.parse(d)]) },
    Web: { createView: () => (opts.viewFails ? -1 : 4), on: (id, n, f) => { webOn[n] = f; }, emit: (id, n, d) => toView.push([n, JSON.parse(JSON.stringify(d))]), destroyView: () => { S.destroyed++; } },
    Key: { bind: (k, a, f) => { keys[k] = f; }, unbind: (k) => { delete keys[k]; } },
    Camera: { capture: () => ({ rotation: { yaw: S.yaw } }) },
    LocalPlayer: { getPosition: () => S.pos, playClip: (c) => S.clips.push(c), stopEmote: () => { S.stopped++; } },
    Broom: { isMounted: () => S.riding, dismount: () => { S.riding = false; return true; } },
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: "client/main.js" });
  timeouts.shift()();
  if (webOn["tr:ready"]) webOn["tr:ready"]();
  return { S, toServer, toView, errors, keys, clock, timeouts, server: (n, d) => (on[n] || []).forEach((f) => f(JSON.stringify(d))), fire: (n, ...a) => (on[n] || []).forEach((f) => f(...a)), tick: () => { clock.t += 300; intervals.forEach((f) => f()); },
    last: (n) => { const l = toView.filter((x) => x[0] === n); return l.length ? l[l.length - 1][1] : undefined; }, count: (n) => toServer.filter((x) => x[0] === n).length };
}
const HUNT = { hunt: { type: "normal", title: "แผนที่", clue: "", phase: "hunt", show: true, hint: "", left: 0 }, carry: null };
const tests = [];
const test = (n, f) => tests.push([n, f]);

test("เข็ม = ทิศหีบ ลบทิศกล้อง · ส่งเฉพาะตอนเปลี่ยน · พับแผนที่แล้วยังรู้ว่าใกล้หีบ", () => {
  const c = makeClient(); c.server("pktr:state", HUNT); c.server("pktr:nav", { mode: "point", b: 90, far: "far", close: false });
  c.tick(); assert.strictEqual(c.last("tr:nav").a, 90); const n = c.toView.length; c.tick(); assert.strictEqual(c.toView.length, n);
  c.S.yaw = 135; c.tick(); assert.strictEqual(c.last("tr:nav").a, 315); c.S.yaw = -90; c.tick(); assert.strictEqual(c.last("tr:nav").a, 180);
  c.server("pktr:state", { ...HUNT, hunt: { ...HUNT.hunt, show: false } }); c.server("pktr:nav", { mode: "spin", close: true }); c.tick(); assert.strictEqual(c.last("tr:nav").close, true);
});
test("ร่ายเวท: ส่งเฉพาะตอนใกล้หีบ หรือหลัง /treasurecheck", () => {
  const c = makeClient(); c.fire("localSpellCast", "Lumos"); c.server("pktr:state", HUNT); c.server("pktr:nav", { mode: "spin", close: false }); c.fire("localSpellCast", "Lumos"); assert.strictEqual(c.count("pktr:cast"), 0);
  c.server("pktr:nav", { mode: "spin", close: true }); c.fire("localSpellCast", "Lumos"); c.fire("localSpellCast", "Lumos"); assert.strictEqual(c.count("pktr:cast"), 1);
  const d = makeClient(); d.server("pktr:watch", { ms: 1000 }); d.fire("localSpellCast", "Lumos"); assert.strictEqual(d.count("pktr:cast"), 1); d.clock.t += 2000; d.fire("localSpellCast", "Lumos"); assert.strictEqual(d.count("pktr:cast"), 1);
});
test("ปุ่ม F: เฉพาะตอนอยู่ใกล้ห่อ · ป้ายอื่นใกล้กว่าได้ก่อน · เปิดหน้าต่างอื่นอยู่ไม่ทำงาน", () => {
  const c = makeClient(); c.keys.f(); assert.strictEqual(c.count("pktr:pick"), 0);
  c.server("pktr:drops", { list: [{ id: 1, x: 100, y: 0, z: 0 }], r: 250 }); c.tick(); assert.strictEqual(c.last("tr:prompt").on, true); c.keys.f(); assert.strictEqual(c.count("pktr:pick"), 1);
  c.clock.t += 300; c.fire("portkey:fClaim", { res: "Portkey_Farm", d: 50 }); c.clock.t -= 300; c.tick(); assert.strictEqual(c.last("tr:prompt").on, false);
  c.tick(); assert.strictEqual(c.last("tr:prompt").on, true); c.fire("portkey:uiOpen", true); c.keys.f(); assert.strictEqual(c.count("pktr:pick"), 1);
});
test("หิ้วห่อแล้วขี่ = ลงเอง · ไม่ได้หิ้ว = ไม่ยุ่ง", () => {
  const c = makeClient(); c.S.riding = true; c.tick(); assert.strictEqual(c.S.riding, true);
  c.server("pktr:state", { hunt: null, carry: { grade: "epic", label: "Epic" } }); c.tick(); assert.strictEqual(c.S.riding, false); assert.ok(c.last("tr:toast"));
});
test("ท่าอ่านแผนที่เล่นแล้วหยุด · สร้างหน้าจอไม่ได้ก็ไม่พัง · หยุดระบบปิดหน้าจอ", () => {
  const c = makeClient(); c.server("pktr:read", { ms: 2500 }); assert.strictEqual(c.S.clips.length, 1); c.timeouts.pop()(); assert.strictEqual(c.S.stopped, 1);
  c.fire("resourceStop", "Portkey_Treasure"); assert.strictEqual(c.S.destroyed, 1); assert.ok(!c.keys.f); assert.deepStrictEqual(c.errors, []);
  const d = makeClient({ viewFails: true }); d.server("pktr:state", HUNT); d.tick(); assert.deepStrictEqual(d.errors, []);
});

let bad = 0;
console.log("Portkey_Treasure client");
for (const [n, f] of tests) { try { f(); console.log(`  ✓ ${n}`); } catch (e) { bad++; console.log(`  ✗ ${n}\n    ${e.stack}`); } }
console.log(`\n${tests.length - bad}/${tests.length} passed`);
process.exit(bad ? 1 : 0);
