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
      const w = S.wall; if (!w || (a.x - w.x) * (b.x - w.x) > 0) return null; // กำแพงขวางแนว x = w.x ช่วง y0..y1
      const k = (w.x - a.x) / (b.x - a.x), y = a.y + (b.y - a.y) * k; return y > w.y0 && y < w.y1 ? { distance: Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * k, location: { x: w.x, y, z: 0 } } : null;
    } },
    LocalPlayer: { getPosition: () => S.pos, playClip: (c) => { S.clips.push(c); return true; }, stopEmote: () => { S.stopped++; } },
    Broom: { isMounted: () => S.riding, dismount: () => { S.riding = false; return true; } },
  };
  if (opts.guide) {
    const B = S.blips = { marks: {}, route: null, on: false, starts: 0 };
    ctx.Blips = { setMarker: (k, x, y, z) => { B.marks[k] = { x, y, z }; return true; }, remove: (k) => { delete B.marks[k]; if (B.route === k) B.route = null; return true; }, setRoute: (k) => { if (opts.guide === "refuse") return false; B.route = k; return true; },
      route: () => B.route, clearRoute: () => { B.route = null; return true; }, startGuide: (o) => { B.starts++; B.dur = o.duration; return true; }, stopGuide: () => { B.on = false; return true; }, isGuideActive: () => B.on };
  }
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: "client/main.js" });
  timeouts[0]();
  if (webOn["tr:ready"]) webOn["tr:ready"]();
  return { S, toServer, toView, errors, keys, clock, timeouts, server: (n, d) => (on[n] || []).forEach((f) => f(JSON.stringify(d))), fire: (n, ...a) => (on[n] || []).forEach((f) => f(...a)), tick: () => { clock.t += 300; intervals.forEach((f) => f()); },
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
test("เส้นแสงทอง: ชี้ไปทางหีบ ยาวออกไป ตามพื้น หมดเวลาหาย", () => {
  const go = (b, ground = 0) => { const c = makeClient(); c.S.ground = ground; c.server("pktr:state", HUNT); c.server("pktr:compass", { ms: 6000, book: false }); c.server("pktr:nav", { mode: "point", b, close: false }); for (let i = 0; i < 12; i++) c.tick(); return c; };
  const ahead = go(0), P = ahead.last("tr:trail").pts; assert.strictEqual(P.length, 41); assert.ok(P.every(Boolean)); assert.ok(Math.abs(P[40][0] - 0.5) < 0.02); assert.ok(P[40][2] < P[1][2], "smaller far away");
  assert.ok(P[1][1] > P[40][1], "goes toward the horizon");
  const R = go(35).last("tr:trail").pts.filter(Boolean); assert.ok(R[R.length - 1][0] > 0.7, "right"); const L = go(325).last("tr:trail").pts.filter(Boolean); assert.ok(L[L.length - 1][0] < 0.3, "left");
  assert.ok(go(0, 300).last("tr:trail").pts[40][1] < P[40][1], "climbs with the ground"); assert.ok(go(0, null).last("tr:trail").pts.length === 41);
  for (let i = 0; i < 20; i++) ahead.tick(); assert.deepStrictEqual(ahead.last("tr:trail"), { off: true }); const n = ahead.toView.length; ahead.tick(); assert.strictEqual(ahead.toView.length, n);
});
test("สายละอองเลี่ยงกำแพง · ช่วงที่กำแพงบังจาง · ตรวจพื้นไม่ได้ก็ยังชี้ตรง", () => {
  const run = (f) => { const c = makeClient(); f(c.S); c.server("pktr:state", HUNT); c.server("pktr:compass", { ms: 9000, book: false }); c.server("pktr:nav", { mode: "point", b: 0, close: false }); for (let i = 0; i < 16; i++) c.tick(); return c.last("tr:trail").pts; };
  const free = run(() => {}), wall = run((S) => { S.wall = { x: 900, y0: -400, y1: 400 }; }), bad = run((S) => { S.traceFails = true; });
  const wide = (P) => Math.max(...P.filter(Boolean).map((p) => Math.abs(p[0] - 0.5)));
  assert.ok(wide(free) < 0.08); assert.ok(wide(wall) > 0.12, "goes around"); assert.ok(wall.filter(Boolean).some((p) => p[3] < 0.9), "hidden part fades"); assert.ok(wall.filter(Boolean).every((p) => p[3] >= 0.49), "never invisible"); assert.ok(free.every((p) => p[3] === 1));
  assert.ok(wide(bad) < 0.08); assert.strictEqual(bad.length, 41);
});
test("ใกล้หีบ = ละอองรอบตัว ไม่มีเส้น · ไม่ส่งอะไรก่อนรู้ทิศ · จบภารกิจกลางคันเส้นหาย", () => {
  const c = makeClient(); c.server("pktr:state", HUNT); c.server("pktr:compass", { ms: 6000, book: false }); c.tick(); assert.strictEqual(c.last("tr:trail"), undefined);
  c.server("pktr:nav", { mode: "spin", close: true }); c.tick(); assert.strictEqual(c.last("tr:trail").dust, true); c.server("pktr:state", { hunt: null, carry: null }); assert.strictEqual(c.last("tr:trail").off, true);
});
test("ท่าเปิดหนังสือ: หยิบ ถือ เก็บ แล้วหยุด · ออกเดิน = เลิกท่าทันที เส้นยังอยู่", () => {
  const c = makeClient(), mark = () => c.timeouts.length; c.server("pktr:state", HUNT); let m = mark(); c.server("pktr:compass", { ms: 6000, book: true }); c.timeouts.slice(m).forEach((f) => f());
  assert.deepStrictEqual(c.S.clips.map((x) => x.match(/MapHelp_(\w+?)_/)[1]), ["Equip", "Idle", "Release"]); assert.strictEqual(c.S.stopped, 1);
  m = mark(); c.server("pktr:compass", { ms: 6000, book: true }); c.server("pktr:nav", { mode: "point", b: 0 }); c.S.pos = { x: 100, y: 0, z: 95 }; c.tick(); assert.strictEqual(c.S.stopped, 2); const n = c.S.clips.length; c.timeouts.slice(m).forEach((f) => f()); assert.strictEqual(c.S.clips.length, n); c.tick(); assert.ok(c.last("tr:trail").pts);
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
test("/treasurecheck ฝั่งเกม: รายงานปุ่ม ท่า เส้น พื้น · สร้างหน้าจอไม่ได้ก็ไม่พัง · หยุดระบบคืนปุ่ม V", () => {
  const c = makeClient(); c.server("pktr:watch", { ms: 60000 }); for (let i = 0; i < 5; i++) c.tick(); const shown = c.last("tr:trail"); assert.ok(shown.pts.filter(Boolean).length > 20 && shown.a > 0.5, "demo line without a map"); c.timeouts[c.timeouts.length - 1](); const R = c.toServer.find((x) => x[0] === "pktr:report" && x[1].line)[1]; assert.deepStrictEqual([R.key, R.clip, R.screen, R.ground, R.line.page, R.line.dim], [true, true, true, true, true, 0]); assert.ok(R.line.seen > 20);
  for (let i = 0; i < 20; i++) c.tick(); assert.deepStrictEqual(c.last("tr:trail"), { off: true }); assert.strictEqual(c.S.swallowed.v, false);
  c.server("pktr:state", HUNT); c.fire("resourceStop", "Portkey_Treasure"); assert.strictEqual(c.S.destroyed, 1); assert.ok(!c.keys.f && !c.keys.v); assert.strictEqual(c.S.swallowed.v, false); assert.deepStrictEqual(c.errors, []);
  const d = makeClient({ viewFails: true }); d.server("pktr:state", HUNT); d.server("pktr:compass", { ms: 6000, book: true }); d.tick(); assert.deepStrictEqual(d.errors, []);
});

test("เส้นของเกม: ส่งจุดให้เซิร์ฟครั้งเดียว และวาดเส้นเองด้วยเสมอ · เดินไกล / ใกล้หีบ ส่งใหม่ · เซิร์ฟบอกวาดเอง = วาด", () => {
  const C = makeClient(); C.server("pktr:state", HUNT); C.server("pktr:nav", { mode: "point", b: 0 }); C.server("pktr:compass", { ms: 20000, game: true });
  for (let i = 0; i < 10; i++) C.tick();
  assert.strictEqual(C.count("pktr:path"), 1); assert.ok(C.last("tr:trail").pts.length > 5);
  const pts = C.toServer.find((x) => x[0] === "pktr:path")[1].pts; assert.strictEqual(pts.length, 10); assert.deepStrictEqual([pts[0][0], pts[9][0], pts[0][2]], [250, 2500, 95]);
  C.S.pos = { x: 1000, y: 0, z: 95 }; C.tick(); assert.strictEqual(C.count("pktr:path"), 2);
  C.server("pktr:nav", { mode: "spin" }); for (let i = 0; i < 6; i++) C.tick(); assert.strictEqual(C.count("pktr:path"), 3);
  C.server("pktr:nav", { mode: "point", b: 0 }); C.server("pktr:compass", { ms: 5000 }); C.tick(); C.tick(); assert.ok(C.last("tr:trail").pts.length > 5); assert.deepStrictEqual(C.errors, []);
});

test("กด F เปิดหีบ: ป้ายขึ้นเมื่อใกล้ · แย่งกับห่อ ใกล้สุดได้ก่อน · สู้มิมิคอยู่ไม่ขึ้น", () => {
  const C = makeClient(); C.server("pktr:state", HUNT); C.server("pktr:nav", { mode: "off", close: true, f: { x: 200, y: 0 } }); C.tick();
  assert.deepStrictEqual(C.last("tr:prompt"), { on: true, chest: true }); C.keys.f(); assert.strictEqual(C.count("pktr:open"), 1); assert.strictEqual(C.count("pktr:pick"), 0);
  C.server("pktr:drops", { list: [{ id: 1, x: 100, y: 0, z: 0 }], r: 250 }); C.tick(); assert.deepStrictEqual(C.last("tr:prompt"), { on: true, chest: false }); C.keys.f(); assert.strictEqual(C.count("pktr:pick"), 1);
  C.server("pktr:drops", { list: [], r: 250 }); C.server("pktr:state", { ...HUNT, hunt: { ...HUNT.hunt, phase: "fight" } }); C.tick(); assert.strictEqual(C.last("tr:prompt").on, false); C.keys.f(); assert.strictEqual(C.count("pktr:open"), 1); assert.deepStrictEqual(C.errors, []);
});

const GOAL = { x: 50000, y: 0, z: 0, r: 3000 };
test("Charmed Compass ของเกม: วางหมุด + นำทาง ไม่วาดซ้อน · ครบเวลาเก็บหมุด · ใกล้หีบหยุด · จบภารกิจหยุด", () => {
  const C = makeClient({ guide: true }), B = C.S.blips, go = () => { C.server("pktr:compass", { ms: 6000, goal: GOAL }); C.server("pktr:nav", { mode: "point", b: 0 }); };
  C.server("pktr:state", HUNT); go(); assert.deepStrictEqual([B.route, B.dur, B.marks["pktr:guide"].x], ["pktr:guide", 6, 50000]);
  C.tick(); B.on = true; for (let i = 0; i < 15; i++) C.tick(); assert.strictEqual(C.toView.filter((x) => x[0] === "tr:trail" && x[1].pts).length, 0, "no drawn line on top");
  B.on = false; C.tick(); assert.deepStrictEqual([Object.keys(B.marks).length, B.route], [0, null]);
  go(); B.on = true; C.tick(); C.S.pos = { x: 47500, y: 0, z: 95 }; C.tick(); assert.strictEqual(Object.keys(B.marks).length, 0); assert.strictEqual(B.on, false);
  C.S.pos = { x: 0, y: 0, z: 95 }; go(); B.on = true; C.tick(); C.server("pktr:state", { hunt: null }); assert.deepStrictEqual([Object.keys(B.marks).length, B.on], [0, false]); assert.deepStrictEqual(C.errors, []);
});
test("Charmed Compass: เกมเก่า / ไม่รับ = วาดเองทันที · เกิน 3 วิยังไม่ขึ้น = วาดเองระหว่างรอ แล้วหยุดวาดเมื่อเส้นเกมมา", () => {
  for (const guide of [undefined, "refuse"]) { const C = makeClient({ guide }); C.server("pktr:state", HUNT); C.server("pktr:compass", { ms: 6000, goal: GOAL }); C.server("pktr:nav", { mode: "point", b: 0 }); C.tick(); assert.ok(C.last("tr:trail").pts.length, String(guide)); if (guide) assert.strictEqual(Object.keys(C.S.blips.marks).length, 0); assert.deepStrictEqual(C.errors, []); }
  const C = makeClient({ guide: true }); C.server("pktr:state", HUNT); C.server("pktr:compass", { ms: 6000, goal: GOAL }); C.server("pktr:nav", { mode: "point", b: 0 });
  for (let i = 0; i < 5; i++) C.tick(); assert.strictEqual(C.last("tr:trail"), undefined); for (let i = 0; i < 6; i++) C.tick(); assert.ok(C.last("tr:trail").pts.length);
  C.S.blips.on = true; C.tick(); C.tick(); assert.deepStrictEqual(C.last("tr:trail"), { off: true });
});
test("/treasurecheck ลองเส้นของเกม: ขึ้น / หาทางไม่ได้ / เกมเก่า", () => {
  const rep = (C) => C.toServer.filter((x) => x[0] === "pktr:report" && x[1].guide).map((x) => x[1].guide);
  const A = makeClient({ guide: true }); A.server("pktr:watch", { ms: 60000 }); A.tick(); A.S.blips.on = true; A.tick(); assert.deepStrictEqual(rep(A), ["ok"]);
  const N = makeClient({ guide: true }); N.server("pktr:watch", { ms: 60000 }); for (let i = 0; i < 40; i++) N.tick(); assert.deepStrictEqual(rep(N), ["nopath"]); assert.strictEqual(Object.keys(N.S.blips.marks).length, 0);
  const O = makeClient(); O.server("pktr:watch", { ms: 60000 }); assert.deepStrictEqual(rep(O), ["old"]);
});

let bad = 0;
console.log("Portkey_Treasure client");
for (const [n, f] of tests) { try { f(); console.log(`  ✓ ${n}`); } catch (e) { bad++; console.log(`  ✗ ${n}\n    ${e.stack}`); } }
console.log(`\n${tests.length - bad}/${tests.length} passed`);
process.exit(bad ? 1 : 0);
