// จำลองเซิร์ฟ: 🍽 อาหารในห้องโถง (v1.10.0) · รัน: node --test tests/meals.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const SRC = path.join(__dirname, "..");
const seat = (id, x, group = "table") => ({ id, x, y: 0, z: 0, yaw: 0, group, pose: group === "table" ? "table_eat" : "bench_idle", areaId: "Overland" });

function world(o = {}) {
  const root = o.root || fs.mkdtempSync(path.join(os.tmpdir(), "pkmeal-")), res = path.join(root, "resources", "Portkey_Props"), data = path.join(root, "data", "Portkey_Props");
  if (!o.root) {
    fs.mkdirSync(res, { recursive: true }); fs.mkdirSync(data, { recursive: true });
    fs.copyFileSync(path.join(SRC, "package.json"), path.join(res, "package.json")); fs.cpSync(path.join(SRC, "server"), path.join(res, "server"), { recursive: true });
    fs.writeFileSync(path.join(data, "seats.json"), JSON.stringify({ list: [seat("t1", 0), seat("t2", 100), seat("b1", 200, "bench"), seat("far", 9000)] }));
  }
  const w = { root, now: o.now || 5e12, min: 8 * 60, rand: 0, players: [], bagFull: false, quests: [], notes: [], bagOn: true, ev: {}, cl: {}, page: null, timers: [] };
  const cat = { rice: { label: "ข้าว", icon: "🍚", category: "food" }, water: { label: "น้ำ", icon: "💧", category: "drink" }, pie: { label: "พาย", icon: "🥧", category: "food" }, wand: { label: "ไม้", icon: "🪄", category: "other" } };
  w.cat = cat;
  const bag = { items: () => Object.entries(cat).map(([id, x]) => ({ id, ...x })), item: (id) => (cat[id] ? { id, ...cat[id] } : null), itemLabel: (id) => cat[id].label, accountKey: (p) => p.char,
    give: (p, id, n) => { if (w.bagFull) return { ok: false }; p.bag.push(id); return { ok: true }; } };
  const host = { registerPerms() {}, registerPage: (x) => { w.page = x; }, unregisterPage() {}, refreshPage() {}, can: (p) => !!p.admin, log() {}, notify: (p, t, ok) => w.notes.push([p.id, t, ok]), menuKey: () => "home", hold() {}, release() {}, gameMinutes: () => w.min };
  class D extends Date { static now() { return w.now; } }
  const M = Object.create(Math); for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k]; M.random = () => w.rand;
  const ctx = { require, process, Buffer, URL, Date: D, Math: M, console: { log() {}, warn: (...a) => w.notes.push(["warn", a.join(" ")]), error() {} }, __dirname: path.join(res, "server"),
    setTimeout: () => 0, clearTimeout() {}, setInterval: (f, ms) => { w.timers.push([f, ms]); return 0; }, clearInterval() {},
    Events: { on: (n, f) => (w.ev[n] ||= []).push(f), onClient: (n, f) => { w.cl[n] = f; }, emit() {} },
    Exports: { get: (r) => r === "sixski-admin" ? host : r === "Portkey_Bag" && w.bagOn ? bag : r === "Portkey_Book" ? { event: (p, t, d) => { w.quests.push([p.id, t, d.id, d.name, d.n]); return 1; } } : null, register() {} },
    PlayerManager: { getAll: () => w.players }, WorldObject: { create: () => ({ destroy() {} }) } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(res, "server", "main.js"), "utf8"), ctx);
  w.ev.resourceStart.forEach((f) => f("Portkey_Props"));
  w.join = (id, char, x = 0) => { const p = { id, char, nickname: "p" + id, accountId: "a" + id, bag: [], sent: [], chat: [], location: () => ({ x: p.x, y: 0, z: 95, yaw: 0, areaId: "Overland" }), x, emit(e, d) { p.sent.push([e, d]); }, sendChat: (t) => p.chat.push(t), equipProp() {}, clearProp() {} }; w.players.push(p); return p; };
  w.sit = (p, s) => { w.cl["pkprops:sit"](p, { id: s }); assert.equal(p.sent.filter((x) => x[0] === "pkprops:sitno").length, 0); };
  w.stand = (p) => w.cl["pkprops:stand"](p);
  w.run = (sec) => { for (let i = 0; i < sec; i += 5) { w.now += 5000; w.timers.filter((t) => t[1] === 5000).forEach((t) => t[0]()); } };
  w.act = (p, t, d) => w.page.act(p, t, d || {});
  w.stop = () => w.ev.resourceStop.forEach((f) => f("Portkey_Props"));
  w.admin = w.join(99, "boss"); w.admin.admin = true;
  if (!o.noSpot && !o.root) assert.match(w.act(w.admin, "mealSpot"), /2 ที่/);
  w.run(5);
  return w;
}

test("นั่งโต๊ะอาหารช่วงมื้อเช้า: นาที 2, 5, 8 ได้ของ · ไม่เกิน 3 ชิ้น · ภารกิจนับนาทีละ 1", () => {
  const w = world(), p = w.join(1, "harry"); w.sit(p, "t1");
  w.run(115); assert.equal(p.bag.length, 0); w.run(10); assert.deepEqual(p.bag, ["rice"]);
  w.run(170); assert.equal(p.bag.length, 1); w.rand = 0.9; w.run(15); assert.deepEqual(p.bag, ["rice", "water"]);
  w.run(400); assert.equal(p.bag.length, 3);
  assert.equal(w.quests.length, 11); assert.deepEqual(w.quests[0], [1, "dine", "breakfast", "มื้อเช้า", 1]);
  assert.equal(w.notes.filter((n) => /นั่งครบ 2 นาที/.test(n[1])).length, 1, "บอกครั้งเดียวต่อมื้อ");
  assert.ok(w.notes.some((n) => /ได้รับ น้ำ · มื้อเช้า ชิ้นที่ 2\/3/.test(n[1])));
  assert.ok(!w.notes.some((n) => n[0] === "warn"));
});
test("ลุก = เวลาหยุด · นั่งใหม่นับต่อ · ลุกนั่งรัวไม่ได้เพิ่ม", () => {
  const w = world(), p = w.join(1, "harry"); w.sit(p, "t1"); w.run(60); w.stand(p); w.run(200); assert.equal(p.bag.length, 0);
  for (let i = 0; i < 20; i++) { w.sit(p, "t1"); w.stand(p); } w.run(5); assert.equal(p.bag.length, 0);
  w.sit(p, "t1"); w.run(50); assert.equal(p.bag.length, 0); w.run(15); assert.equal(p.bag.length, 1);
});
test("ไม่ใช่เวลาอาหาร / ม้านั่งธรรมดา / โต๊ะนอกห้องโถง / ปิดระบบ / ยังไม่ตั้งจุด = ไม่ได้", () => {
  const w = world(), a = w.join(1, "a", 200), b = w.join(2, "b", 9000), c = w.join(3, "c"); w.sit(a, "b1"); w.sit(b, "far"); w.sit(c, "t1");
  w.min = 12 * 60; w.run(300); assert.equal(c.bag.length, 0);
  w.min = 8 * 60; w.run(300); assert.deepEqual([a.bag.length, b.bag.length, c.bag.length > 0], [0, 0, true]);
  const n = c.bag.length; w.act(w.admin, "mealSet", { on: false }); w.run(300); assert.equal(c.bag.length, n);
  const z = world({ noSpot: true }), p = z.join(1, "a"); z.sit(p, "t1"); z.run(300); assert.equal(p.bag.length + z.quests.length, 0);
});
test("มื้อเย็น = เริ่มนับใหม่ · มื้อเช้าวันถัดไปได้ใหม่", () => {
  const w = world(), p = w.join(1, "h"); w.sit(p, "t1"); w.run(600); assert.equal(p.bag.length, 3);
  w.min = 600; w.run(10); w.min = 1100; w.run(600); assert.equal(p.bag.length, 6); assert.equal(w.quests.at(-1)[2], "dinner");
  w.min = 0; w.run(10); w.min = 430; w.run(600); assert.equal(p.bag.length, 9);
});
test("ผูกกับตัวละคร: ออกแล้วเข้าใหม่ (player id เปลี่ยน) / restart กลางมื้อ นับต่อ · เซิร์ฟหยุดนาน = มื้อใหม่", () => {
  const w = world(), p = w.join(1, "h"); w.sit(p, "t1"); w.run(130); assert.equal(p.bag.length, 1);
  w.ev.playerDisconnect.forEach((f) => f(p)); w.players = w.players.filter((x) => x !== p);
  const q = w.join(7, "h"); w.sit(q, "t1"); w.run(120); assert.equal(q.bag.length, 0); w.run(60); w.stop();
  const w2 = world({ root: w.root, now: w.now + 20000 }), r = w2.join(3, "h"); w2.sit(r, "t1"); w2.run(180); assert.equal(q.bag.length + r.bag.length, 2, "รวมทั้งมื้อ 3 ชิ้น");
  w2.run(300); assert.equal(r.bag.length + q.bag.length, 2); w2.stop();
  const w3 = world({ root: w.root, now: w2.now + 2 * 3600e3 }), s = w3.join(4, "h"); w3.sit(s, "t1"); w3.run(130); assert.equal(s.bag.length, 1);
});
test("กระเป๋าเต็ม: ไม่เสียสิทธิ์ เตือนไม่ถี่ · ว่างแล้วได้ทันที · ไม่มี Portkey_Bag ไม่พัง และภารกิจยังนับ", () => {
  const w = world(), p = w.join(1, "h"); w.bagFull = true; w.sit(p, "t1"); w.run(240); assert.equal(p.bag.length, 0);
  assert.ok(w.notes.filter((n) => /กระเป๋าใส่ไม่ได้/.test(n[1])).length <= 3);
  w.bagFull = false; w.run(5); assert.equal(p.bag.length, 1);
  w.bagOn = false; const n = w.quests.length; w.run(120); assert.equal(w.quests.length, n + 2); assert.equal(p.bag.length, 1); assert.equal(w.page.state(w.admin, {}).meal.bag, false);
});
test("ของที่ถูกลบจากกระเป๋าไม่ถูกสุ่ม · น้ำหนักมีผล", () => {
  const w = world(), p = w.join(1, "h"); delete w.cat.rice; w.sit(p, "t1"); w.run(130); assert.deepEqual(p.bag, ["water"]);
  assert.equal(w.page.state(w.admin, {}).meal.items[0].gone, true);
  w.act(w.admin, "mealItem", { id: "pie", w: 150 }); w.rand = 0.3; w.run(180); assert.equal(p.bag[1], "pie");
  assert.deepEqual([...w.page.state(w.admin, {}).meal.items.map((x) => x.pct)], [0, 25, 75]);
});
test("เมนูแอดมิน: ตั้งค่า บันทึก ตรวจค่า · ไม่มีสิทธิ์แก้ไม่ได้", () => {
  const w = world(), A = w.admin, u = w.join(5, "u"), M = () => w.page.state(A, {}).meal;
  assert.match(w.act(u, "mealSet", { max: 9 }).error, /ไม่มีสิทธิ์/); assert.ok(w.act(u, "mealSpot").error && w.act(u, "mealItem", { id: "pie" }).error);
  assert.deepEqual([M().first, M().every, M().max, M().r, M().seats, M().now, M().open], [2, 3, 3, 30, 2, "08:00", "breakfast"]);
  w.act(A, "mealSet", { time: "dinner", from: "19:00", to: "21.30" }); assert.deepEqual([M().meals[1].from, M().meals[1].to], ["19:00", "21:30"]);
  for (const [a, b] of [["25:00", "26:00"], ["x", "08:00"], ["08:00", "08:00"]]) assert.ok(w.act(A, "mealSet", { time: "dinner", from: a, to: b }).error);
  assert.ok(w.act(A, "mealSet", { time: "__proto__", from: "07:00", to: "08:00" }).error);
  w.act(A, "mealSet", { r: 9999, max: 999 }); assert.deepEqual([M().r, M().max, M().seats], [200, 20, 3]);
  assert.ok(w.act(A, "mealItem", { id: "nope" }).error); assert.deepEqual([...M().pick.map((x) => x.id)], ["pie"]);
  w.act(A, "mealItem", { id: "rice", del: true }); assert.deepEqual([...M().items.map((x) => x.id)], ["water"]);
  w.stop(); assert.equal(JSON.parse(fs.readFileSync(path.join(w.root, "data", "Portkey_Props", "settings.json"))).meal.max, 20);
});
test("/mealcheck บอกเวลา ที่นั่ง และจำนวนที่ได้", () => {
  const w = world(), p = w.join(1, "h"); w.sit(p, "t1"); w.run(130); w.ev.chatCommand.forEach((f) => f(p, "/mealcheck", "mealcheck"));
  const t = p.chat.join("\n"); assert.match(t, /08:00/); assert.match(t, /ตอนนี้มื้อเช้า/); assert.match(t, /นั่งโต๊ะอาหารในห้องโถงอยู่/); assert.match(t, /ได้ 1\/3 ชิ้น/);
});
