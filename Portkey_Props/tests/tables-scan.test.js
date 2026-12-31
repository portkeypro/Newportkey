// จำลองเครื่องผู้เล่น: 🪑 ค้นหาโต๊ะในห้องโถง (v1.15.0) · รัน: node --test tests/tables-scan.test.js
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "tables.js"), "utf8");
const act = (actor, mesh, x, y, z, e, o) => ({ key: "H:" + actor, level: "H", actor, class: "StaticMeshActor", mesh: mesh && `/Game/E/${mesh}.${mesh}`, position: { x, y, z }, bounds: e ? { center: { x, y, z }, extent: { x: e[0], y: e[1], z: e[2] } } : null, ...o });
const inst = (actor, n, mesh, x, y, z) => ({ ...act(actor, mesh, x, y, z), key: `H:${actor}.c#${n}`, component: "c", instance: n });
function run(objs, d = {}) {
  const on = {}, q = [], sent = [], stat = { near: 0, max: 0 };
  const dist = (o, c) => { const b = o.bounds, p = b ? b.center : o.position, e = b ? b.extent : { x: 0, y: 0, z: 0 }; return Math.hypot(...["x", "y", "z"].map((k) => Math.max(0, Math.abs(p[k] - c[k]) - e[k]))); };
  const near = (o) => { stat.near++; if (d.fail) throw new Error("boom"); const l = objs.filter((x) => dist(x, o.center) <= o.radius).sort((a, b) => dist(a, o.center) - dist(b, o.center)).slice(0, o.limit); stat.max = Math.max(stat.max, l.length); return l; };
  vm.runInNewContext(SRC, { console, setTimeout: (f) => q.push(f), Events: { on: (n, f) => { on[n] = f; }, emitServer: (n, x) => sent.push(x) }, LevelObjects: { near, interactions: () => [{ key: "H:station" }, { key: null }] } });
  on["pkprops:tscan"](JSON.stringify({ tok: "t1", x0: -3000, x1: 3000, y0: -1500, y1: 1500, z0: -80, z1: 495, ...d.box }));
  let n = 0; while (q.length && n++ < 5000) q.shift()();
  assert.deepEqual(sent.map((s) => s.last), sent.map((s, i) => i === sent.length - 1)); assert.ok(sent.every((s) => s.tok === "t1" && s.items.length <= 120));
  return { rows: sent.flatMap((s) => s.items), err: sent.at(-1).err, stat, get: (k) => sent.flatMap((s) => s.items).find((r) => r[0] === "H:" + k) };
}
test("แยก โต๊ะ / ของบนโต๊ะ / โต๊ะอาจารย์ · ไม่เอาส่วนของห้อง ชิ้นใหญ่ เทียนลอย ตัวที่รวมหลายชิ้น", () => {
  const r = run([
    act("t", "SM_HW_GH_Table", 0, 0, 40, [300, 50, 40]), act("run", "SM_HW_GH_TableRunnerGryff", 0, 0, 82, [300, 30, 1]), act("fac", "SM_HW_GH_FacultyTable_A", 2000, 0, 60, [100, 50, 40]),
    act("plate", "SM_Plate", 100, 10, 85, [10, 10, 2]), act("candle", "BP_CandleLight", 50, 0, 95, [5, 5, 10]), act("cup", "SM_Goblet", 2000, 10, 105, [5, 5, 5]), act("float", "SM_Candle", 0, 0, 480, [5, 5, 5]),
    act("floor", "SM_HW_GH_Floor", 0, 0, 0, [250, 250, 2]), act("big", "SM_HW_GH_Shell", 0, 0, 40, [3000, 1500, 100]), act("pack", null, 0, 0, 40, [100, 100, 50], { class: "BP_Kit_C", instanced: [{ component: "c", count: 9 }] }),
    act("far", "SM_Plate", 900, 900, 85, [10, 10, 2]), act("station", null, 10, 60, 40, null, { class: "/Game/G/BP_GH_TableStation.BP_GH_TableStation_C" }), act("out", "SM_Table", 9000, 0, 40, [50, 50, 40]),
    inst("bench", 0, "SM_HW_GH_BenchFrame", 0, 90, 20), inst("bench", 1, "SM_HW_GH_BenchFrame", 0, -90, 20), act("set", null, -900, 0, 40, [50, 50, 40], { class: "BP_TableSet_C", instanced: [{}] }), inst("set", 0, "SM_Chair", -900, 0, 40),
    act("stool", "SM_SortingHat_Stool", 1500, 0, 40, [20, 20, 30]),
  ]);
  const g = Object.fromEntries(r.rows.map((x) => [x[0].slice(2), x[2]]));
  assert.deepEqual(g, { pack: "block", t: "main", run: "main", fac: "staff", station: "main", "bench.c#0": "main", "bench.c#1": "main", set: "main", stool: "staff", plate: "top", candle: "top", cup: "staff" });
  assert.deepEqual([r.get("station")[1], r.get("station")[8], r.get("t")[8], r.err], ["BP_GH_TableStation", 1, 0, ""]);
});
test("ของเยอะเกิน 500 ต่อครั้ง: แบ่งช่องย่อยจนครบทุกชิ้น ไม่ซ้ำ", () => {
  const l = []; for (let i = 0; i < 4000; i++) l.push(inst("b", i, "SM_Bench", -2990 + (i % 100) * 60, -1490 + Math.floor(i / 100) * 74, 20));
  const r = run(l); assert.equal(new Set(r.rows.map((x) => x[0])).size, 4000); assert.equal(r.rows.length, 4000); assert.ok(r.stat.near < 200, String(r.stat.near));
});
test("กองอยู่จุดเดียวเกิน 500 / เกมอ่านไม่ได้: จบและส่งคำตอบเสมอ", () => {
  const l = []; for (let i = 0; i < 900; i++) l.push(inst("b", i, "SM_Bench", 0, 0, 20));
  assert.ok(run(l).rows.length >= 500); const r = run([], { fail: true }); assert.deepEqual([r.rows.length, r.err], [0, "boom"]); assert.equal(run([]).rows.length, 0);
});
test("v1.17.0 สิ่งกีดขวางที่มองไม่เห็น: เอาเฉพาะก้อนที่ทับโต๊ะ · ก้อนคลุมทั้งห้อง / เลยออกไปนอกโต๊ะ / trigger / ข้างโต๊ะอาจารย์ ไม่เอา", () => {
  const v = (n, x, y, e, cls = "BlockingVolume") => act(n, null, x, y, 60, e, { class: cls });
  const r = run([act("t", "SM_HW_GH_Table", 0, 0, 40, [800, 50, 40]), inst("bench", 0, "SM_HW_GH_BenchFrame", 0, 110, 20), act("fac", "SM_HW_GH_FacultyTable_A", 2000, 0, 60, [100, 50, 40]),
    v("ok", 0, 0, [820, 100, 80]), v("room", 0, 0, [2900, 1400, 80]), v("side", 0, 500, [800, 400, 80]), v("trig", 0, 0, [300, 50, 80], "TriggerBox"), v("fac2", 2000, 0, [100, 50, 80]), act("wallmesh", "SM_HW_Pillar", 0, 0, 40, [30, 30, 80])]);
  assert.deepEqual(r.rows.filter((x) => x[2] === "block").map((x) => x[0]), ["H:ok"]);
});

test("v1.18.0 หาชิ้นชื่อเดียวกัน (kin): ส่งเฉพาะชื่อที่ขอ ทั้งมีกล่องและไม่มี", () => {
  const r = run([act("a", null, 0, 0, 60, [300, 90, 80], { class: "/G/BP_Coll.BP_Coll_C" }), act("t", "SM_HW_GH_Table", 0, 0, 40, [300, 50, 40]), inst("b", 0, "SM_Hull", 0, 50, 20)], { box: { kin: ["BP_Coll", "SM_Hull"] } });
  assert.deepEqual(r.rows.map((x) => [x[0], x[1], x[2]]), [["H:a", "BP_Coll", "block"], ["H:b.c#0", "SM_Hull", "block"]]);
});
