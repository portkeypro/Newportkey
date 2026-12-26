// เทสจำลองฝั่งผู้เล่นสำหรับ Portkey_Treasure/client/main.js
// รัน: node Portkey_Treasure/test/client.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
function makeClient(opts = {}) {
  const on = {}, webOn = {}, toServer = [], toView = [], errors = [], intervals = [], timeouts = [], keys = {}, clock = { t: 1e6 };
  const S = { pos: { x: 0, y: 0, z: 95 }, ground: 0, swallowed: {}, riding: false, clips: [], stopped: 0, destroyed: 0 };
  const ctx = {
    JSON, Math, Number, String, Object, Array, Date: { now: () => clock.t },
    console: { log() {}, warn: (...a) => errors.push(a.join(" ")) },
    setInterval: (f) => intervals.push(f), setTimeout: (f) => timeouts.push(f), clearTimeout: (i) => { if (i) timeouts[i - 1] = () => {}; },
    Events: { on: (n, f) => (on[n] = on[n] || []).push(f), emit: (n, d) => (on[n] || []).forEach((f) => f(d)), emitServer: (n, d) => toServer.push([n, JSON.parse(d)]) },
    Web: { createView: () => (opts.viewFails ? -1 : 4), on: (id, n, f) => { webOn[n] = f; }, emit: (id, n, d) => toView.push([n, JSON.parse(JSON.stringify(d))]), destroyView: () => { S.destroyed++; } },
    Key: { bind: (k, a, f) => { keys[k] = f; }, unbind: (k) => { delete keys[k]; } },
    Camera: { capture: () => ({ position: { x: S.pos.x - 400, y: S.pos.y, z: S.pos.z + 100 }, rotation: { yaw: 0, pitch: 0 }, lens: { fov: 90 } }) },
    Game: { setKeySwallowed: (k, v) => { S.swallowed[k] = v; } },
    World: { lineTrace: (a, b) => {
      if (S.traceFails) throw new Error("no trace");
      if (a.x === b.x && a.y === b.y) return S.ground === null ? null : { location: { x: a.x, y: a.y, z: S.ground } };
      const w = S.wall; if (!w || (w.h && a.z > w.h) || (a.x - w.x) * (b.x - w.x) > 0) return null; // กำแพงขวางแนว x = w.x ช่วง y0..y1
      const k = (w.x - a.x) / (b.x - a.x), y = a.y + (b.y - a.y) * k; return y > w.y0 && y < w.y1 ? { distance: Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * k, location: { x: w.x, y, z: 0 } } : null;
    } },
    LocalPlayer: { getPosition: () => S.pos, playClip: (c) => { S.clips.push(c); return true; }, stopEmote: () => { S.stopped++; } },
    Broom: { isMounted: () => S.riding, dismount: () => { S.riding = false; return true; } },
  };
  if (opts.nav) ctx.LocalPlayer._navPath = opts.nav;
  if (opts.normal) { const old = ctx.World.lineTrace; ctx.World.lineTrace = (a, b) => { const h = old(a, b); return h && !h.distance ? { ...h, normal: opts.normal } : h; }; }
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: "client/main.js" });
  timeouts[0]();
  if (webOn["tr:ready"]) webOn["tr:ready"]();
  return { S, toServer, toView, errors, keys, clock, timeouts, server: (n, d) => (on[n] || []).forEach((f) => f(JSON.stringify(d))), step: (ms, dt = 100) => { for (let i = 0; i < ms / dt; i++) { clock.t += dt; intervals.forEach((f) => f()); } }, fire: (n, ...a) => (on[n] || []).forEach((f) => f(...a)), tick: () => { clock.t += 300; intervals.forEach((f) => f()); },
    last: (n) => { const l = toView.filter((x) => x[0] === n); return l.length ? l[l.length - 1][1] : undefined; }, count: (n) => toServer.filter((x) => x[0] === n).length };
}
const HUNT = { hunt: { type: "normal", title: "แผนที่", clue: "", phase: "hunt", hint: "", left: 0 }, carry: null };
const tests = [];
const test = (n, f) => tests.push([n, f]);

test("กด V: ส่งเฉพาะตอนล่าอยู่ · ปุ่ม V ของเกมถูกปิดเฉพาะตอนล่า · บอกว่าขี่อยู่ไหม", () => {
  const c = makeClient(); c.keys.v(); assert.strictEqual(c.count("pktr:compass"), 0); assert.strictEqual(c.S.swallowed.v, undefined);
  c.server("pktr:state", HUNT); assert.strictEqual(c.S.swallowed.v, true); c.keys.v(); c.S.riding = true; c.keys.v(); assert.deepStrictEqual(c.toServer.filter((x) => x[0] === "pktr:compass").map((x) => x[1].riding), [false, true]);
  c.fire("portkey:uiOpen", true); c.keys.v(); assert.strictEqual(c.count("pktr:compass"), 2); c.server("pktr:state", { hunt: null, carry: null }); assert.strictEqual(c.S.swallowed.v, false);
});
// p = [x, y, ปลายเท้า dx dy, ขวา dx dy, ความชัด, เพิ่งเหยียบ, เท้าขวา]
const steps = (c) => c.last("tr:steps").p;
const start = (b, o = {}, hunt = {}, cmp = {}) => { const c = makeClient(o); if (o.S) Object.assign(c.S, o.S); c.server("pktr:state", { ...HUNT, hunt: { ...HUNT.hunt, ...hunt } }); c.server("pktr:compass", { ms: 30000, book: false, c: "#7fd4ff", ...cmp }); c.server("pktr:nav", { mode: "point", b, close: false }); return c; };
const wide = (P) => Math.max(...P.map((p) => Math.abs(p[0] - 0.5)));
const farY = (P) => Math.min(...P.map((p) => p[1]));
test("รอยเท้า: โผล่ทีละก้าว สลับซ้ายขวา ปลายเท้าชี้ไปทางหีบ · หยุดราว 25 ม. · หมดเวลาหาย", () => {
  const c = start(0); c.step(500); const n1 = steps(c).length; c.step(500); const n2 = steps(c).length; assert.ok(n1 >= 3 && n2 > n1 && n2 < 20, `${n1} ${n2}`);
  c.step(5500); const P = steps(c); assert.ok(P.length >= 35 && P.length <= 38, String(P.length)); assert.strictEqual(c.last("tr:steps").c, "#7fd4ff");
  P.forEach((p, i) => { if (i) assert.notStrictEqual(p[8], P[i - 1][8]); assert.ok(p[8] ? p[0] > 0.5 : p[0] < 0.5, "side"); assert.ok(p[3] < 0 && p[4] > 0, "toe away, right is right"); });
  assert.ok(P[0][1] > P[30][1] && P[0][4] > P[30][4] * 2, "smaller far away"); assert.ok(P.slice(0, 30).every((p) => p[6] === 1 || p[6] === 0.4) && P.some((p) => p[6] === 0.4) && P.some((p) => p[6] === 1), "faint behind our own body");
  const R = start(35); R.step(5000); assert.ok(steps(R)[25][0] > 0.65); const L = start(325); L.step(5000); assert.ok(steps(L)[25][0] < 0.35);
  c.step(30000); assert.deepStrictEqual(c.last("tr:steps"), { off: true }); const n = c.toView.length; c.step(300); assert.strictEqual(c.toView.length, n); assert.deepStrictEqual(c.errors, []);
});
test("รอยเท้าแนบพื้น: ขึ้นเนิน · พื้นเอียงรอยเอียงตาม · ขี่สูงรอยอยู่ที่พื้น · ตรวจพื้นไม่ได้ก็ยังนำทาง", () => {
  const f = start(0); f.step(3000); const flat = steps(f)[10];
  const n = start(0, { normal: { x: -0.4, y: 0, z: 0.917 } }); n.step(3000); assert.ok(steps(n)[10][3] < flat[3], "toe up on a slope");
  const h = start(0, { S: { ground: -900 } }); h.step(3000); assert.ok(steps(h).length > 3 && farY(steps(h)) > farY(steps(f)), "on the ground below");
  const x = start(0, { S: { traceFails: true } }); x.step(3000); assert.ok(steps(x).length > 10); assert.deepStrictEqual(x.errors, []);
});
test("เดินตามรอย: ผ่านแล้วรอยจางหาย รอยใหม่โผล่ข้างหน้า · รอยเดิมอยู่กับที่ · วาร์ปไกลเริ่มใหม่จากตัว", () => {
  const c = start(0); c.step(6000); const far = farY(steps(c));
  for (let i = 0; i < 40; i++) { c.S.pos = { x: c.S.pos.x + 40, y: 0, z: 95 }; c.step(100); }
  assert.ok(steps(c).length > 25); assert.ok(Math.abs(farY(steps(c)) - far) < 0.02, "still ~25 m ahead");
  c.step(1500); assert.ok(steps(c).every((p) => p[1] < 0.95), "nothing left behind");
  c.S.pos = { x: 9000, y: 5000, z: 95 }; c.step(2500); const P = steps(c); assert.ok(P.length > 5 && P.length < 25); assert.ok(wide(P) < 0.1);
});
test("ยืนเฉย ๆ: เดินครบแล้วเริ่มเดินใหม่ ไม่หยุดนิ่ง", () => { const c = start(0); c.step(9500); assert.ok(steps(c).some((p) => p[7] > 0.5), "fresh steps again"); });
test("อ้อมกำแพง · รอยหลังกำแพงซ่อนสนิท ไม่เห็นทะลุ", () => {
  const free = start(0), wall = start(0, { S: { wall: { x: 900, y0: -400, y1: 400 } } }); free.step(5800); wall.step(5800);
  assert.ok(wide(steps(free)) < 0.1); assert.ok(wide(steps(wall)) > 0.12, "goes around"); assert.ok(steps(wall).length < steps(free).length - 3, "hidden behind the wall"); assert.ok(steps(wall).every((p) => p[6] > 0));
});
test("ทางเดินของเกม: ใช้เฉพาะที่ไปถึงหีบ · คำตอบแปลก / ไปไม่ถึง / พัง = หาทางเอง", () => {
  const goal = { x: 4000, y: 0, z: 95 }, L = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 1200, z: 0 }, { x: 4000, y: 1200, z: 0 }, { x: 4000, y: 0, z: 0 }];
  const c = start(0, { nav: () => ({ length: 5200, points: L }) }, {}, { goal }); c.step(6500); assert.ok(wide(steps(c)) > 0.3, "follows the corner");
  for (const nav of [() => null, () => { throw new Error("no"); }, () => ({ partial: true, points: L }), () => ({ points: [1, 2] }), () => 5, () => ({ points: [{ x: 99999, y: 0, z: 0 }, L[3]] }), () => ({ points: L.slice(0, 3) })]) { const d = start(0, { nav }, {}, { goal }); d.step(4000); assert.ok(steps(d).length > 15 && wide(steps(d)) < 0.1); assert.deepStrictEqual(d.errors, []); }
});
test("แผนที่ธรรมดา: ไปที่หีบตรงจุด ไม่เลยหีบ · หายาก: จางและขาดเป็นช่วง", () => {
  const c = start(0, {}, {}, { goal: { x: 1500, y: 0, z: 0 } }); c.step(3000); assert.ok(steps(c).length >= 15 && steps(c).length <= 20, String(steps(c).length));
  const r = start(0, {}, { type: "rare" }); r.step(5800); const P = steps(r); assert.ok(P.length > 15 && P.length < 25, String(P.length)); assert.ok(P.every((p) => p[6] <= 0.55));
});
// ระยะข้างหน้ากล้อง (ซม.) ของรอยบนพื้นราบ: กล้องสูง 195 ห่างหลังตัว 400 มองตรง fov 90 จอ 16:9
const ahead = (p) => 195 * (16 / 9) / 2 / (p[1] - 0.5) - 400;
test("ตรงไปหยุดหน้าหีบราว 1 ม. ทั้ง 2 แผนที่ · กด V ตอนใกล้ก็พาไป ไม่วน · ทิศจากเซิร์ฟคลาดก็ยังตรงหีบ", () => {
  for (const type of ["normal", "rare"]) for (const D of [600, 1500]) {
    const c = start(40, {}, { type }, { goal: { x: D, y: 0, z: 0 } }); let max = 0; for (let i = 0; i < 35; i++) { c.step(100); for (const p of steps(c) || []) { max = Math.max(max, ahead(p)); assert.ok(Math.abs(p[0] - 0.5) < 0.05, "straight"); assert.ok(p[3] < 0, "always forward"); } }
    assert.ok(max <= D - 80 && max > D - (type === "rare" ? 420 : 180), `${type} ${D}: ${max}`); assert.deepStrictEqual(c.errors, []);
  }
  const n = start(0, {}, {}, { goal: { x: 60, y: 0, z: 0 } }); n.step(3000); assert.strictEqual(steps(n).length, 0, "already there"); assert.deepStrictEqual(n.errors, []);
});
test("รั้วเตี้ยแนวยาวข้ามไปตรง ๆ · กำแพงสูงอ้อม ไม่เห็นรอยทะลุ · หีบชิดกำแพงก็ถึง", () => {
  const go = (wall, ms = 6500, D = 2000) => { const c = start(0, { S: { wall } }, {}, { goal: { x: D, y: 0, z: 0 } }); c.step(ms); return c; };
  assert.ok(wide(steps(go({ x: 900, y0: -4000, y1: 4000, h: 150 }))) < 0.1, "low"); const P = steps(go({ x: 900, y0: -400, y1: 400 })); assert.ok(wide(P) > 0.12, "tall"); assert.ok(!P.some((p) => ahead(p) > 950 && Math.abs(p[0] - 0.5) < 0.05), "nothing seen through the wall");
  const near = steps(go({ x: 1990, y0: -500, y1: 500 }, 4500)); assert.ok(wide(near) < 0.1 && near.some((p) => ahead(p) > 1750));
});
test("ไม่ส่งอะไรก่อนรู้ทิศ · จบภารกิจกลางคันรอยหาย · ส่งระยะให้เสียงนาฬิกา · /treasurecheck ลองเสียงแล้วเงียบเอง", () => {
  const c = makeClient(); c.server("pktr:state", { ...HUNT, house: "Ravenclaw" }); assert.strictEqual(c.last("tr:state").house, "Ravenclaw"); c.server("pktr:compass", { ms: 20000, book: false }); c.step(300); assert.strictEqual(c.last("tr:steps"), undefined);
  c.server("pktr:nav", { mode: "point", b: 0, close: true }); c.step(1000); assert.ok(steps(c).length); c.server("pktr:clock", { d: 12, vol: 50 }); assert.deepStrictEqual(c.last("tr:clock"), { d: 12, vol: 50 }); c.server("pktr:state", { hunt: null, carry: null }); assert.deepStrictEqual(c.last("tr:steps"), { off: true });
  const w = makeClient(); w.server("pktr:watch", { ms: 60000, vol: 50 }); for (let i = 0; i < w.timeouts.length && i < 60; i++) if (i) w.timeouts[i](); const D = w.toView.filter((x) => x[0] === "tr:clock").map((x) => x[1].d); assert.ok(D.length > 8 && D[0] === 74 && D[D.length - 1] === -1, D.join());
  const m = makeClient(); m.server("pktr:watch", { ms: 60000, vol: 0 }); assert.strictEqual(m.last("tr:clock"), undefined);
});
test("ท่าเปิดหนังสือ: หยิบ ถือ เก็บ แล้วหยุด · ออกเดิน = เลิกท่าทันที รอยเท้ายังอยู่", () => {
  const c = makeClient(), mark = () => c.timeouts.length; c.server("pktr:state", HUNT); let m = mark(); c.server("pktr:compass", { ms: 6000, book: true }); c.timeouts.slice(m).forEach((f) => f());
  assert.deepStrictEqual(c.S.clips.map((x) => x.match(/MapHelp_(\w+?)_/)[1]), ["Equip", "Idle", "Release"]); assert.strictEqual(c.S.stopped, 1);
  m = mark(); c.server("pktr:compass", { ms: 6000, book: true }); c.server("pktr:nav", { mode: "point", b: 0 }); c.S.pos = { x: 100, y: 0, z: 95 }; c.tick(); assert.strictEqual(c.S.stopped, 2); const n = c.S.clips.length; c.timeouts.slice(m).forEach((f) => f()); assert.strictEqual(c.S.clips.length, n); c.tick(); assert.ok(steps(c).length);
});
test("ร่ายเวท: ส่งเฉพาะตอนใกล้หีบ หรือหลัง /treasurecheck", () => {
  const c = makeClient(); c.fire("localSpellCast", "Lumos"); c.server("pktr:state", HUNT); c.server("pktr:nav", { mode: "point", b: 0, close: false }); c.fire("localSpellCast", "Lumos"); assert.strictEqual(c.count("pktr:cast"), 0);
  c.server("pktr:nav", { mode: "point", b: 0, close: true }); c.fire("localSpellCast", "Lumos"); c.fire("localSpellCast", "Lumos"); assert.strictEqual(c.count("pktr:cast"), 1);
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
test("/treasurecheck ฝั่งเกม: รายงานปุ่ม ท่า รอยเท้า พื้น · สร้างหน้าจอไม่ได้ก็ไม่พัง · หยุดระบบคืนปุ่ม V", () => {
  const c = makeClient(); c.server("pktr:watch", { ms: 60000, c: "#ffffff" }); c.step(2000); assert.ok(steps(c).length > 8 && c.last("tr:steps").c === "#ffffff", "demo without a map"); c.timeouts[c.timeouts.length - 1](); const R = c.toServer.find((x) => x[0] === "pktr:report" && x[1].line)[1]; assert.deepStrictEqual([R.key, R.clip, R.screen, R.ground, R.line.page, R.line.dim, R.line.route], [true, true, true, true, true, 0, "own"]); assert.ok(R.line.seen > 8);
  for (let i = 0; i < 20; i++) c.tick(); assert.deepStrictEqual(c.last("tr:steps"), { off: true }); assert.strictEqual(c.S.swallowed.v, false);
  c.server("pktr:state", HUNT); c.fire("resourceStop", "Portkey_Treasure"); assert.strictEqual(c.S.destroyed, 1); assert.ok(!c.keys.f && !c.keys.v); assert.strictEqual(c.S.swallowed.v, false); assert.deepStrictEqual(c.errors, []);
  const d = makeClient({ viewFails: true }); d.server("pktr:state", HUNT); d.server("pktr:compass", { ms: 6000, book: true }); d.tick(); assert.deepStrictEqual(d.errors, []);
});

test("กด F เปิดหีบ: ป้ายขึ้นเมื่อใกล้ · แย่งกับห่อ ใกล้สุดได้ก่อน · สู้มิมิคอยู่ไม่ขึ้น", () => {
  const C = makeClient(); C.server("pktr:state", HUNT); C.server("pktr:nav", { mode: "off", close: true, f: { x: 200, y: 0 } }); C.tick();
  assert.deepStrictEqual(C.last("tr:prompt"), { on: true, chest: true }); C.keys.f(); assert.strictEqual(C.count("pktr:open"), 1); assert.strictEqual(C.count("pktr:pick"), 0);
  C.server("pktr:drops", { list: [{ id: 1, x: 100, y: 0, z: 0 }], r: 250 }); C.tick(); assert.deepStrictEqual(C.last("tr:prompt"), { on: true, chest: false }); C.keys.f(); assert.strictEqual(C.count("pktr:pick"), 1);
  C.server("pktr:drops", { list: [], r: 250 }); C.server("pktr:state", { ...HUNT, hunt: { ...HUNT.hunt, phase: "fight" } }); C.tick(); assert.strictEqual(C.last("tr:prompt").on, false); C.keys.f(); assert.strictEqual(C.count("pktr:open"), 1); assert.deepStrictEqual(C.errors, []);
});

test("วางแนบพื้น: ตอบระดับพื้นใต้หีบ · ไม่เจอตอบ null", () => {
  const c = makeClient(); c.S.ground = -40; c.server("pktr:ground", { x: 5, y: 5, z: 0 }); assert.deepStrictEqual(c.toServer.pop(), ["pktr:ground", { z: -40 }]); c.S.ground = null; c.server("pktr:ground", { x: 5, y: 5, z: 0 }); assert.deepStrictEqual(c.toServer.pop(), ["pktr:ground", { z: null }]);
});

let bad = 0;
console.log("Portkey_Treasure client");
for (const [n, f] of tests) { try { f(); console.log(`  ✓ ${n}`); } catch (e) { bad++; console.log(`  ✗ ${n}\n    ${e.stack}`); } }
console.log(`\n${tests.length - bad}/${tests.length} passed`);
process.exit(bad ? 1 : 0);
