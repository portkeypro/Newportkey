// เทส Portkey_BroomRace/client/main.js กับ Races จำลอง · รัน: node Portkey_BroomRace/test/client.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");
const J = (v) => JSON.parse(JSON.stringify(v));
const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");

function makeClient(opts = {}) {
  const handlers = {}, intervals = [], toServer = [], notes = [], views = [], webOn = {}, webSent = [], keys = {}, unbound = [];
  const R = opts.noRaces ? undefined : {
    calls: [], loaded: opts.loaded ?? ["BRR_01"], broom: opts.broom ?? true, startOk: opts.startOk ?? true,
    list() { return this.loaded.map((raceId) => ({ raceId })); }, info(id) { return { position: { x: 10, y: 20, z: 30 }, raceId: id }; },
    hasBroom() { return this.broom; }, gates() { return [1, 2, 3, 4, 5]; },
    setTrack(id, pts) { this.calls.push(["setTrack", id, pts.length]); }, setLeash(id, on) { this.calls.push(["setLeash", id, on]); },
    fitBounds(id) { this.calls.push(["fitBounds", id]); }, start(id) { this.calls.push(["start", id]); return this.startOk; },
    spawnBoosts(id, f) { this.calls.push(["spawnBoosts", id, J(f)]); }, clearBoosts() { this.calls.push(["clearBoosts"]); }, restoreBounds() { this.calls.push(["restoreBounds"]); },
    abandon(id) { this.calls.push(["abandon", id]); this.act = null; }, act: opts.active ?? null, active() { return this.act ? { raceId: this.act } : null; },
    hideHud() { this.calls.push(["hideHud"]); }, clearGhosts() {}, onBroom() { return true; }, timer() { return { time: 0, total: 0, gate: 0 }; }, track: opts.track || null, getTrack() { return this.track; }, watchEvents() { this.calls.push(["watch"]); },
  };
  let pos = { x: 0, y: 0, z: 0 };
  const ctx = {
    JSON, Number, String, Object, Array, Math, Date,
    console: { log() {}, warn() {}, error() {} },
    setInterval: (fn) => { intervals.push(fn); return intervals.length; }, setTimeout: (fn) => { fn(); return 1; },
    Events: { on: (n, fn) => { handlers[n] = fn; }, emitServer: (n, d) => toServer.push([n, J(d)]) },
    Game: { notify: (t) => notes.push(t) },
    Key: { bind: (k, st, h) => { keys[k] = h; }, unbind: (k) => unbound.push(k), getLabel: (k) => k.toUpperCase() },
    LocalPlayer: { getPosition: () => pos },
    Web: { createView: (url, o) => { views.push({ url, o }); return views.length; }, destroyView: (id) => { views[id - 1].gone = true; },
      on: (id, ev, fn) => { webOn[`${id}:${ev}`] = fn; }, emit: (id, ev, d) => webSent.push([ev, J(d)]) },
  };
  if (R) ctx.Races = R;
  const B = opts.noBroom ? undefined : { tp: [], settled: opts.settled ?? true, block: opts.block || 0,
    state() { return { mountSettled: this.settled }; }, teleport(at, o) { this.tp.push([J(at), J(o)]); if (this.block > 0) { this.block--; return false; } return true; } };
  if (B) { B.off = []; B.dismount = (soft) => { B.off.push(!!soft); return true; }; ctx.Broom = B; }
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  webOn["1:br:ready"] && webOn["1:br:ready"]();
  const fire = (n, d) => handlers[n](JSON.stringify(d));
  const tick = () => intervals.forEach((fn) => fn());
  const move = (p) => { pos = p; };
  const hudGot = (ev) => webSent.filter(([e]) => e === ev).map(([, d]) => d);
  return { B, R, handlers, fire, tick, move, toServer, notes, views, keys, unbound, hudGot, sent: (ev) => toServer.filter(([e]) => e === ev).map(([, d]) => d) };
}
const BEGIN = { raceId: "BRR_01", points: [{ x: 1, y: 2, z: 3 }, { x: 4, y: 5, z: 6 }, { x: 7, y: 8, z: 9 }], boosts: [0.5], track: "หอดูดาว" };

let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e.stack.split("\n").slice(0, 4).join("\n    ")}`); } }
console.log("Portkey_BroomRace client");

test("เริ่ม: สร้าง HUD (ไม่แย่งเมาส์) · ฟังเหตุการณ์แข่งของเกม · ผูก F · ทักเซิร์ฟ", () => {
  const c = makeClient();
  assert.strictEqual(c.views[0].o.focus, false);
  assert.ok(c.R.calls.some(([n]) => n === "watch"));
  assert.ok(c.keys.f);
  assert.strictEqual(c.sent("pkrace:hello").length, 1);
});

test("ป้าย: เข้าใกล้ = ขึ้น [F] ลงแข่ง · กด F = ขอเข้าคิว · เดินออก = ซ่อน", () => {
  const c = makeClient();
  c.fire("pkrace:signs", [{ id: "t1", name: "หอดูดาว", x: 300, y: 0, z: 0, rings: 4 }]);
  c.tick();
  assert.deepStrictEqual(c.hudGot("br:prompt").pop(), { on: true, key: "F", name: "หอดูดาว", rings: 4 });
  c.keys.f();
  assert.deepStrictEqual(c.sent("pkrace:join"), [{ id: "t1" }]);
  c.move({ x: 5000, y: 0, z: 0 }); c.tick();
  assert.deepStrictEqual(c.hudGot("br:prompt").pop(), { on: false });
  c.keys.f();
  assert.strictEqual(c.sent("pkrace:join").length, 1, "ไกลป้ายกด F ไม่ส่ง");
});

test("หน้าต่างอื่นเปิดอยู่ = ไม่ขึ้นป้าย ไม่รับ F", () => {
  const c = makeClient();
  c.fire("pkrace:signs", [{ id: "t1", name: "x", x: 0, y: 0, z: 0, rings: 4 }]);
  c.handlers["portkey:uiOpen"](true); c.tick();
  assert.strictEqual(c.hudGot("br:prompt").filter((d) => d.on).length, 0);
  c.keys.f();
  assert.strictEqual(c.sent("pkrace:join").length, 0);
});

test("เริ่มแข่ง: ตั้งเส้นทาง · ปิดสายจูง · ขยายพื้นที่ · start · ฟองเร่ง · บอกเซิร์ฟ", () => {
  const c = makeClient();
  c.fire("pkrace:begin", BEGIN);
  assert.deepStrictEqual(c.R.calls.filter(([n]) => n !== "watch"), [["setTrack", "BRR_01", 3], ["setLeash", "BRR_01", false], ["fitBounds", "BRR_01"], ["start", "BRR_01"], ["spawnBoosts", "BRR_01", [0.5]]]);
  assert.strictEqual(c.sent("pkrace:begun").length, 1);
});

test("แท่นยังไม่โหลด / ไม่มีไม้กวาด / start ไม่ได้ / ไม่มี Races = แจ้งเซิร์ฟพร้อมเหตุผล", () => {
  const far = makeClient({ loaded: [] }); far.fire("pkrace:begin", BEGIN);
  assert.strictEqual(far.sent("pkrace:fail")[0].reason, "far");
  const nb = makeClient({ broom: false }); nb.fire("pkrace:begin", BEGIN);
  assert.strictEqual(nb.sent("pkrace:fail")[0].reason, "nobroom");
  const ns = makeClient({ startOk: false }); ns.fire("pkrace:begin", BEGIN);
  assert.strictEqual(ns.sent("pkrace:fail")[0].reason, "start");
  const na = makeClient({ noRaces: true }); na.fire("pkrace:begin", BEGIN);
  assert.strictEqual(na.sent("pkrace:fail")[0].reason, "noapi");
});

test("ระหว่างแข่ง: OnRaceStart ส่งครั้งเดียว · ห่วงส่งพร้อมจำนวนห่วงทั้งหมด · ห่วงของสนามอื่นไม่ส่ง", () => {
  const c = makeClient(); c.fire("pkrace:begin", BEGIN);
  c.handlers.gameEvent("OnRaceStart"); c.handlers.gameEvent("OnRaceStart");
  assert.strictEqual(c.sent("pkrace:started").length, 1);
  c.handlers.raceGate("BRR_01", 0, true, {});
  c.handlers.raceGate("BRR_02", 1, true, {});
  assert.deepStrictEqual(c.sent("pkrace:gate"), [{ gate: 0, hit: true, total: 5 }]);
});

test("จบแข่ง: ส่งผล + เก็บฟองเร่ง + คืนพื้นที่สนาม", () => {
  const c = makeClient(); c.fire("pkrace:begin", BEGIN);
  c.handlers.raceEnded("BRR_01", true, false, { penalty: 2 });
  assert.deepStrictEqual(c.sent("pkrace:ended"), [{ finished: true, penalty: 2 }]);
  assert.ok(c.R.calls.some(([n]) => n === "clearBoosts") && c.R.calls.some(([n]) => n === "restoreBounds"));
  c.handlers.raceEnded("BRR_01", true, false, {});
  assert.strictEqual(c.sent("pkrace:ended").length, 1, "ไม่ส่งซ้ำ");
});

test("เซิร์ฟสั่งหยุด = abandon การแข่งของเกม", () => {
  const c = makeClient(); c.fire("pkrace:begin", BEGIN);
  c.fire("pkrace:abort", { why: "timeout" });
  assert.ok(c.R.calls.some(([n, id]) => n === "abandon" && id === "BRR_01"));
});

test("ลอดห่วง = แจ้งพ้อยท์แบบข้อความของเกม · ผลจบส่งเข้า HUD", () => {
  const c = makeClient();
  c.fire("pkrace:ring", { n: 3, total: 5, pts: 5, sum: 15 });
  assert.strictEqual(c.notes.pop(), "+5 พ้อยท์ · ห่วง 3 / 5");
  c.fire("pkrace:result", { time: "1:00.0" });
  assert.strictEqual(c.hudGot("br:result").pop().time, "1:00.0");
});

test("แอดมินสร้างสนาม: ส่งรายการแท่นที่โหลดพร้อมพิกัด", () => {
  const c = makeClient();
  c.fire("pkrace:padQuery", {});
  assert.deepStrictEqual(c.sent("pkrace:pads"), [{ ok: true, list: [{ raceId: "BRR_01", x: 10, y: 20, z: 30, track: [] }] }]);
  const na = makeClient({ noRaces: true }); na.fire("pkrace:padQuery", {});
  assert.strictEqual(na.sent("pkrace:pads")[0].ok, false);
});

test("/checkrace ฝั่งผู้เล่น: ตอบสถานะ Races / แท่น / ไม้กวาด / ป้าย", () => {
  const c = makeClient(); c.fire("pkrace:signs", [{ id: "t1", name: "x", x: 0, y: 0, z: 0, rings: 4 }]);
  c.fire("pkrace:check", {});
  assert.deepStrictEqual(c.sent("pkrace:checked"), [{ races: true, pads: ["BRR_01"], broom: true, signs: 1, near: true }]);
});

test("ปิด resource: ปลด F · เก็บฟอง · ลบ HUD", () => {
  const c = makeClient();
  c.handlers.resourceStop("Portkey_BroomRace");
  assert.ok(c.unbound.includes("f"));
  assert.ok(c.views[0].gone);
});

test("v1.0.1 เกมเริ่มด่านแล้วอยู่ไกลจุดแรก = พาไปไว้ก่อนจุดแรก 15 ม. หันไปทางจุดถัดไป", () => {
  const c = makeClient();
  const pts = [{ x: 100000, y: 0, z: 500 }, { x: 110000, y: 0, z: 500 }, { x: 120000, y: 0, z: 500 }];
  c.fire("pkrace:begin", { ...BEGIN, points: pts });
  c.move({ x: 0, y: 0, z: 0 });
  c.handlers.gameEvent("OnRaceStart");
  assert.deepStrictEqual(c.B.tp, [[{ x: 98500, y: 0, z: 500 }, { yaw: 0, resetCamera: true }]]);
});
test("v1.0.1 อยู่ใกล้จุดแรกแล้ว = ไม่ย้าย · ของขวาง = ลองที่จุดแรก แล้วแจ้งถ้ายังไม่ได้", () => {
  const pts = [{ x: 1000, y: 0, z: 0 }, { x: 1000, y: 5000, z: 0 }, { x: 0, y: 9000, z: 0 }];
  const c = makeClient();
  c.fire("pkrace:begin", { ...BEGIN, points: pts }); c.move({ x: 0, y: 0, z: 0 });
  c.handlers.gameEvent("OnRaceStart");
  assert.deepStrictEqual(c.B.tp, [], "ห่าง 10 ม. ไม่ย้าย");
  const c2 = makeClient({ block: 2 });
  c2.fire("pkrace:begin", { ...BEGIN, points: pts }); c2.move({ x: 900000, y: 0, z: 0 });
  c2.handlers.gameEvent("OnRaceStart");
  assert.strictEqual(c2.B.tp.length, 2);
  assert.deepStrictEqual(c2.B.tp[1][0], { x: 1000, y: 0, z: 0 });
  assert.ok(c2.notes.some((n) => /ย้ายไปจุดเริ่มไม่ได้/.test(n)), J(c2.notes));
  assert.strictEqual(c2.sent("pkrace:fail").length, 0, "ไม่ยกเลิกรอบ");
});

test("v1.1.0 ส่งเส้นทางเดิมของด่านเกม · จำของเดิมไว้ก่อน setTrack ทับ", () => {
  const orig = [{ x: 1, y: 2, z: 3 }, [4, 5, 6], { x: 7, y: 8, z: 9 }, { x: "bad" }];
  const c = makeClient({ track: orig });
  c.fire("pkrace:begin", BEGIN);
  c.R.track = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 2 }];   // เกมคืนเส้นทางของเราหลัง setTrack
  c.fire("pkrace:padQuery", {});
  assert.deepStrictEqual(c.sent("pkrace:pads")[0].list[0].track, [{ x: 1, y: 2, z: 3 }, { x: 4, y: 5, z: 6 }, { x: 7, y: 8, z: 9 }]);
});

test("v1.2.2 ด่านของเกมค้างจากรอบก่อน = ปิดก่อนเริ่ม · log ทุกขั้นส่งเซิร์ฟ", () => {
  const c = makeClient({ active: "BRR_01" });
  c.fire("pkrace:begin", BEGIN);
  const ab = c.R.calls.findIndex(([n]) => n === "abandon"), st = c.R.calls.findIndex(([n]) => n === "start");
  assert.ok(ab >= 0 && st > ab, "abandon ก่อน start");
  const steps = c.sent("pkrace:diag").map((d) => d.step);
  for (const k of ["begin", "closeStale", "start"]) assert.ok(steps.includes(k), k);
  c.handlers.gameEvent("OnRaceStart");
  assert.ok(c.sent("pkrace:diag").some((d) => d.step === "raceStart"));
});

test("v1.2.2 จบแล้วด่านของเกมยังเปิด = สั่งปิด (ลงไม้กวาดได้) · /raceleave = ออก + ลงไม้กวาด", () => {
  const c = makeClient();
  c.fire("pkrace:begin", BEGIN); c.handlers.gameEvent("OnRaceStart");
  c.R.act = "BRR_01";
  c.handlers.raceEnded("BRR_01", false, false, { time: 1, total: 1, gate: 0 });
  assert.ok(c.R.calls.some(([n, id]) => n === "abandon" && id === "BRR_01"));
  assert.strictEqual(c.sent("pkrace:diag").find((d) => d.step === "ended").finished, false);
  c.R.act = "BRR_01";
  c.fire("pkrace:leave", {});
  assert.strictEqual(c.R.act, null);
  assert.deepStrictEqual(c.B.off, [true]);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
