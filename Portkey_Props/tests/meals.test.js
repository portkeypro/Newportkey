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
  const bag = { categories: () => [{ id: "food", label: "อาหาร" }, { id: "drink", label: "เครื่องดื่ม" }], items: () => Object.entries(cat).map(([id, x]) => ({ id, ...x })), item: (id) => (cat[id] ? { id, ...cat[id] } : null), itemLabel: (id) => cat[id].label, accountKey: (p) => p.char,
    give: (p, id, n) => { if (w.bagFull) return { ok: false }; p.bag.push(id); return { ok: true }; } };
  const host = { registerPerms() {}, registerPage: (x) => { (w.pages ||= {})[x.id] = x; w.page = w.pages.hall; }, unregisterPage() {}, refreshPage() {}, can: (p) => !!p.admin, log() {}, notify: (p, t, ok) => w.notes.push([p.id, t, ok]), menuKey: () => "home", hold() {}, release() {}, gameMinutes: () => w.min };
  class D extends Date { static now() { return w.now; } }
  const M = Object.create(Math); for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k]; M.random = () => w.rand;
  const ctx = { require, process, Buffer, URL, Date: D, Math: M, console: { log() {}, warn: (...a) => w.notes.push(["warn", a.join(" ")]), error() {} }, __dirname: path.join(res, "server"),
    setTimeout: () => 0, clearTimeout() {}, setInterval: (f, ms) => { w.timers.push([f, ms]); return 0; }, clearInterval() {},
    Events: { on: (n, f) => (w.ev[n] ||= []).push(f), onClient: (n, f) => { w.cl[n] = f; }, emit() {} },
    Exports: { get: (r) => r === "sixski-admin" ? host : r === "Portkey_Bag" && w.bagOn ? bag : r === "Portkey_Book" ? { event: (p, t, d) => { w.quests.push([p.id, t, d.id, d.name, d.n]); return 1; } } : null, register() {} },
    PlayerManager: { getAll: () => w.players }, WorldObject: { create: () => ({ destroy() {} }) } };
  w.ctx = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(res, "server", "main.js"), "utf8"), ctx);
  w.ev.resourceStart.forEach((f) => f("Portkey_Props"));
  w.join = (id, char, x = 0) => { const p = { id, char, nickname: "p" + id, accountId: "a" + id, bag: [], sent: [], chat: [], location: () => ({ x: p.x, y: 0, z: 95, yaw: 0, areaId: "Overland" }), x, emit(e, d) { p.sent.push([e, d]); }, sendChat: (t) => p.chat.push(t), equipProp() {}, clearProp() {} }; w.players.push(p); return p; };
  w.sit = (p, s) => { w.cl["pkprops:sit"](p, { id: s }); assert.equal(p.sent.filter((x) => x[0] === "pkprops:sitno").length, 0); };
  w.stand = (p) => w.cl["pkprops:stand"](p);
  w.run = (sec) => { for (let i = 0; i < sec; i += 5) { w.now += 5000; w.timers.filter((t) => t[1] === 5000).forEach((t) => t[0]()); } };
  w.act = (p, t, d) => w.page.act(p, t, d || {});
  w.stop = () => w.ev.resourceStop.forEach((f) => f("Portkey_Props"));
  w.admin = w.join(99, "boss"); w.admin.admin = true;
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
test("ไม่ใช่เวลาอาหาร / ม้านั่งธรรมดา / กลุ่มที่ปิดได้อาหาร / ปิดระบบ = ไม่ได้", () => {
  const w = world(), a = w.join(1, "a", 200), b = w.join(2, "b", 9000), c = w.join(3, "c"); w.sit(a, "b1"); w.sit(b, "far"); w.sit(c, "t1"); w.act(w.admin, "seatGroup", { id: "far", meal: false });
  w.min = 12 * 60; w.run(300); assert.equal(c.bag.length, 0);
  w.min = 8 * 60; w.run(300); assert.deepEqual([a.bag.length, b.bag.length, c.bag.length > 0], [0, 0, true]);
  const n = c.bag.length; w.act(w.admin, "mealSet", { on: false }); w.run(300); assert.equal(c.bag.length, n);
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
test("ของที่ถูกลบจากกระเป๋าไม่ถูกสุ่ม · ทุกอย่างโอกาสเท่ากัน", () => {
  const w = world(), p = w.join(1, "h"); delete w.cat.rice; w.sit(p, "t1"); w.run(130); assert.deepEqual(p.bag, ["water"]);
  assert.deepEqual([...w.page.state(w.admin, {}).meal.items.map((x) => x.id)], ["water"]);
  w.act(w.admin, "mealItem", { id: "pie", on: true }); w.rand = 0.49; w.run(180); assert.equal(p.bag[1], "water"); w.rand = 0.5; w.run(180); assert.equal(p.bag[2], "pie");
});
test("เมนูแอดมิน: ตั้งค่า บันทึก ตรวจค่า · ไม่มีสิทธิ์แก้ไม่ได้", () => {
  const w = world(), A = w.admin, u = w.join(5, "u"), M = () => w.page.state(A, {}).meal;
  assert.match(w.act(u, "mealSet", { max: 9 }).error, /ไม่มีสิทธิ์/); assert.ok(w.act(u, "mealItem", { id: "pie", on: true }).error);
  assert.deepEqual([M().first, M().every, M().max, M().seats, M().now, M().open, M().times[0].long], [2, 3, 3, 3, "08:00", "มื้อเช้า", 10]);
  w.act(A, "mealSet", { max: 999 }); assert.equal(M().max, 20);
  assert.ok(w.act(A, "mealItem", { id: "nope", on: true }).error);
  assert.equal(M().all, null); const all = w.page.state(A, { mealAll: true }).meal; assert.deepEqual([all.all.length, all.cats.length], [4, 2]);
  w.act(A, "mealItem", { id: "pie", on: true }); w.act(A, "mealItem", { id: "pie", on: true }); w.act(A, "mealItem", { id: "rice", on: false });
  assert.deepEqual([...M().items.map((x) => x.id)], ["water", "pie"]);
  w.stop(); assert.equal(JSON.parse(fs.readFileSync(path.join(w.root, "data", "Portkey_Props", "settings.json"))).meal.max, 20);
});
test("v1.13.0 ตั้งเวลามื้อ: เริ่ม = เลื่อนทั้งมื้อ · จบ = เปลี่ยนความยาว · ค่าผิด / ทับกัน / ไม่มีสิทธิ์ ไม่เปลี่ยน", () => {
  const w = world(), A = w.admin, u = w.join(5, "u"), T = () => [...w.page.state(A, {}).meal.times.map((t) => `${t.from}-${t.to}/${t.long}`)].join(" "), set = (time, p = A) => w.act(p, "mealSet", { time });
  assert.equal(T(), "07:00-09:00/10 18:00-20:00/10");
  assert.equal(set({ id: "breakfast", from: "10:00" }), null); assert.equal(T(), "10:00-12:00/10 18:00-20:00/10");
  set({ id: "breakfast", to: "13:00" }); assert.equal(T(), "10:00-13:00/15 18:00-20:00/10");
  const keep = T();
  for (const [t, re] of [[{ id: "breakfast", from: "17:00" }, /ทับกัน/], [{ id: "dinner", from: "12:00" }, /ทับกัน/], [{ id: "breakfast", to: "10:00" }, /ต้องยาว/], [{ id: "breakfast", to: "09:00" }, /ต้องยาว/], [{ id: "dinner", to: "25:00" }, /07:00/], [{ id: "dinner", from: "x" }, /07:00/], [{ id: "__proto__", from: "01:00" }, /ไม่พบ/], [null, /ไม่พบ/]]) assert.match(set(t).error, re);
  assert.match(set({ id: "dinner", from: "19:00" }, u).error, /ไม่มีสิทธิ์/); assert.equal(T(), keep);
  set({ id: "breakfast", to: "12:00" }); set({ id: "dinner", from: "12:00" }); assert.equal(T(), "10:00-12:00/10 12:00-14:00/10", "ต่อกันพอดีได้");
  w.stop(); assert.equal([...world({ root: w.root }).page.state({ admin: true, id: 1, location: () => null }, {}).meal.times.map((t) => t.from)].join(), "10:00,12:00");
});
test("v1.13.0 ได้อาหารและภารกิจตามเวลาใหม่ · ข้ามเที่ยงคืนนับเป็นมื้อเดียว · ไฟล์เวลาเสียกลับค่าเริ่ม", () => {
  const w = world(), p = w.join(1, "h"); w.act(w.admin, "mealSet", { time: { id: "dinner", from: "23:00" } }); w.act(w.admin, "mealSet", { time: { id: "breakfast", from: "05:00" } }); w.sit(p, "t1");
  w.min = 480; w.run(300); assert.equal(p.bag.length, 0, "08:00 ไม่ใช่มื้อเช้าแล้ว");
  w.min = 1079 + 60; w.run(300); assert.equal(p.bag.length, 0);
  w.min = 1390; w.run(130); assert.equal(p.bag.length, 1); w.min = 30; w.run(180); assert.equal(p.bag.length, 2, "นับต่อหลังเที่ยงคืน"); assert.equal(w.quests.at(-1)[2], "dinner");
  w.min = 60; w.run(300); assert.equal(p.bag.length, 2, "01:00 จบมื้อ"); w.min = 300; w.run(130); assert.equal(p.bag.length, 3); assert.equal(w.quests.at(-1)[2], "breakfast");
  w.ev.chatCommand.forEach((f) => f(p, "/mealcheck", "mealcheck")); assert.match(p.chat.join(), /มื้อเช้า 05:00-07:00 · มื้อเย็น 23:00-01:00/);
  w.stop(); const f = path.join(w.root, "data", "Portkey_Props", "settings.json"), d = JSON.parse(fs.readFileSync(f)); d.meal.times = { breakfast: [1, "x"] }; fs.writeFileSync(f, JSON.stringify(d));
  const v = world({ root: w.root }); assert.equal(v.page.state(v.admin, {}).meal.times[0].from, "07:00");
});
test("/mealcheck บอกเวลา ที่นั่ง และจำนวนที่ได้", () => {
  const w = world(), p = w.join(1, "h"); w.sit(p, "t1"); w.run(130); w.ev.chatCommand.forEach((f) => f(p, "/mealcheck", "mealcheck"));
  const t = p.chat.join("\n"); assert.match(t, /08:00/); assert.match(t, /ตอนนี้มื้อเช้า/); assert.match(t, /นั่งโต๊ะอาหารอยู่/); assert.match(t, /ได้ 1\/3 ชิ้น/);
});

// ---------------- จุดนั่งรวมกลุ่ม + ดึงที่นั่งของแมพ ----------------
const st = (w, o) => w.page.state(w.admin, o || {}).seats;
test("รวมกลุ่ม: หมวดเดียวกันที่อยู่ต่อเนื่องกัน · ปิดได้อาหารทั้งกลุ่ม · ที่ใหม่ในกลุ่มปิดตาม · ท่า / ปรับ / ลบทั้งกลุ่ม", () => {
  const w = world(); assert.deepEqual([...st(w).clusters.map((c) => [c.group, c.n, c.meal].join())], ["table,2,1", "bench,1,", "table,1,1"]);
  const g = st(w, { seatGroup: "t2" }); assert.equal(g.open.n, 2); assert.deepEqual([...g.list.map((x) => x.id)], ["t1", "t2"]);
  assert.ok(w.act(w.join(5, "u"), "seatGroup", { id: "t1", del: true }).error);
  assert.ok(w.act(w.admin, "seatGroup", { id: "b1", meal: false }).error);
  w.act(w.admin, "seatGroup", { id: "t1", meal: false }); assert.equal(st(w, { seatGroup: "t1" }).open.meal, 0);
  w.act(w.admin, "seatScan"); w.cl["pkprops:gameseats"](w.admin, { list: [[-100, 0, 0, 0]] }); w.act(w.admin, "seatPull", { tok: st(w).pull.tok, r: 5, group: "table" });
  assert.deepEqual([st(w, { seatGroup: "t1" }).open.n, st(w, { seatGroup: "t1" }).open.meal], [3, 0]);
  w.act(w.admin, "seatGroup", { id: "t1", pose: "table_drink" }); w.act(w.admin, "seatGroup", { id: "t1", nudge: { dx: 0, dy: 0, dz: 5, dyaw: 0 } });
  w.act(w.admin, "seatGroup", { id: "t1", del: true }); assert.deepEqual([st(w).total, st(w, { seatGroup: "t1" }).open], [2, null]);
});
test("ดึงที่นั่งของแมพ: ไม่ซ้ำของเดิม ไม่เอาคนละชั้น เลือกระยะได้ · ข้อมูลเสีย / ไม่ได้ขอ / ไม่มีสิทธิ์ / กดซ้ำ ไม่เพิ่ม", () => {
  const w = world(), A = w.admin, u = w.join(5, "u"), send = w.cl["pkprops:gameseats"];
  send(A, { list: [[300, 300, 0, 0]] }); assert.equal(st(w).pull, null); assert.ok(w.act(u, "seatScan").error); send(u, { list: [[1, 1, 0, 0]] });
  w.act(A, "seatScan"); assert.equal(A.sent.at(-1)[0], "pkprops:gameseats");
  send(A, JSON.stringify({ list: [[0, 10, 0, 0], [300, 300, 0, 90], [302, 300, 0, 90], [300, 1500, 0, 0], [300, 300, 900, 0], ["x", 1, 2, 3], null, [1e9, 0, 0, 0]] }));
  const p = st(w).pull; assert.deepEqual([p.dup, p.r.map(([r, n]) => r + ":" + n).join()], [1, "5:2,20:3"]);
  assert.ok(w.act(A, "seatPull", { tok: "old", r: 20 }).error); assert.match(w.act(A, "seatPull", { tok: p.tok, r: 5, group: "table" }), /2 ที่/); assert.equal(st(w).total, 6);
  assert.ok(w.act(A, "seatPull", { tok: p.tok, r: 20 }).error); assert.equal(st(w).total, 6);
});
test("ดึงที่นั่งเยอะจนเกิน 3,000 = ไม่เพิ่ม", () => {
  const w = world(), A = w.admin; let t = 0;
  for (let k = 0; k < 8; k++) { w.act(A, "seatScan"); w.cl["pkprops:gameseats"](A, { list: Array.from({ length: 500 }, (_, i) => [((i % 50) - 25) * 60, (Math.floor(i / 50) + k * 10 - 40) * 60 + 30, 0, 0]) }); const p = st(w).pull; w.act(A, "seatPull", { tok: p.tok, r: 60 }); t = st(w).total; }
  assert.ok(t <= 3000 && t > 2500, String(t));
});

// ม้านั่ง 2 ตัวหันคนละทิศ ตัวละ 4 ที่: index 0-1 หันทาง yaw, 2-3 หันกลับ · จุดของเกมอยู่หน้าที่นั่ง 70 ซม.
const bench = (name, x, y, yaw) => [0, 1, 2, 3].map((i) => {
  const a = (yaw * Math.PI) / 180, side = i < 2 ? 1 : -1, along = i % 2 ? 40 : -40;
  const r1 = (v) => Math.round(v * 10) / 10;
  return [r1(x + side * 70 * Math.cos(a) - along * Math.sin(a)), r1(y + side * 70 * Math.sin(a) + along * Math.cos(a)), 0, side > 0 ? yaw : yaw - 180, `${name}:${i}`, "bench2x2p", "/Game/X/SM_Bench.SM_Bench"];
});
const RAW = [...bench("LvlA/Bench_12:St", 1000, 1000, 0), ...bench("LvlA/Bench_13:St", 1000, 1600, 90)];
const pull = (w, list = RAW, group = "table") => { w.act(w.admin, "seatScan"); w.cl["pkprops:gameseats"](w.admin, { list }); const p = st(w).pull; if (p.r.length) w.act(w.admin, "seatPull", { tok: p.tok, r: 60, group }); return p; };
const file = (w) => { w.stop(); return JSON.parse(fs.readFileSync(path.join(w.root, "data", "Portkey_Props", "seats.json"))); };
const near = (w, x, y) => file(w).list.filter((s) => Math.hypot(s.x - x, s.y - y) < 5);

test("v1.10.1 ปรับ 1 ที่ ใช้กับแบบเดียวกัน: ขยับตามทิศของแต่ละตัว ไม่ยุ่งอีกฝั่ง · ลบที่เก่าที่ทับ · ย้อนกลับได้ · ดึงใหม่ไม่ซ้ำ", () => {
  const w = world(), A = w.admin; pull(w); assert.equal(st(w).total, 12);
  // far = ที่วางเอง ย้ายไปตรงเบาะม้านั่งตัวที่ 2 (จะทับ) · t1 t2 b1 ไม่ทับ
  const all = file(w).list, a0 = all.find((s) => Math.abs(s.x - 1070) < 1 && Math.abs(s.y - 960) < 1); assert.ok(a0.pull);
  const g = st(w, { seatGroup: a0.id }); assert.deepEqual([g.like[a0.id], g.list.find((x) => x.id === a0.id).pull], [4, 1]);
  assert.ok(w.act(w.join(5, "u"), "seatPullFix", { id: a0.id }).error); assert.ok(w.act(A, "seatPullFix", { id: "t1" }).error);
  w.act(A, "seatNudge", { id: a0.id, dx: -70, dyaw: 180 }); for (let i = 0; i < 40; i++) w.act(A, "seatNudge", { id: "far", dx: -199, dy: 40 });
  assert.match(w.act(A, "seatPullFix", { id: a0.id }), /ขยับ 4 ที่แล้ว · ลบที่ทับกัน 1 ที่/);
  assert.equal(near(w, 1000, 960).length, 1); assert.equal(near(w, 1000, 1040).length, 1);          // ตัวแรก
  assert.equal(near(w, 960, 1600).length, 1); const k = near(w, 1040, 1600)[0]; assert.equal(k.yaw, -90); assert.notEqual(k.id, "far");  // ตัวที่หัน 90
  assert.equal(near(w, 930, 960).length, 1, "อีกฝั่งยังอยู่ที่เดิม"); assert.equal(st(w).total, 11);
  assert.equal(st(w, { seatGroup: a0.id }).list.filter((x) => x.pull === 1).length <= 4, true);
  assert.equal(pull(w).r.length, 0); assert.equal(st(w).total, 11);
  assert.match(st(w).undo, /ขยับ 4 ที่ ลบที่ทับ 1 ที่/); assert.equal(w.act(A, "seatUndo"), "ย้อนกลับแล้ว"); assert.equal(st(w).total, 12); assert.equal(near(w, 1070, 1040).length, 1); assert.deepEqual(file(w).fixes, {}); assert.ok(w.act(A, "seatUndo").error);
});
test("v1.10.1 ปรับอีกฝั่งมาทับฝั่งที่ปรับแล้ว = เหลืออันใหม่อันเดียว · ห้องอื่นใช้ระยะที่จำไว้เลย", () => {
  const w = world(), A = w.admin; pull(w); const id = (x, y) => near(w, x, y)[0].id;
  const a = id(1070, 960), b = id(930, 960);
  w.act(A, "seatNudge", { id: a, dx: -70, dyaw: 180 }); w.act(A, "seatPullFix", { id: a });
  w.act(A, "seatNudge", { id: b, dx: -70 }); assert.match(w.act(A, "seatPullFix", { id: b }), /ลบที่ทับกัน 4 ที่/);
  assert.equal(st(w).total, 8); assert.equal(near(w, 1000, 960)[0].id, b);
  const p = pull(w, bench("LvlB/Bench_77:St", 1000, 2500, 0)); assert.equal(p.r.at(-1)[1], 2, "สองฝั่งลงที่เดียวกัน นับครั้งเดียว"); assert.equal(near(w, 1000, 2460).length, 1);
});
test("v1.10.1 ที่ดึงมาด้วย v1.10.0 (ยังไม่มีข้อมูลต้นทาง): กดดึงอีกครั้งแล้วจำได้ · ลบเฉพาะที่ดึงมา ที่วางเองอยู่ครบ", () => {
  const w = world(), A = w.admin; pull(w); const d = file(w); for (const s of d.list) delete s.pull;
  fs.writeFileSync(path.join(w.root, "data", "Portkey_Props", "seats.json"), JSON.stringify(d));
  const v = world({ root: w.root }), p = pull(v); assert.deepEqual([p.tagged, p.dup, p.r.length, st(v).total], [8, 8, 0, 12]);
  const one = file(v).list.find((s) => s.pull); assert.match(v.act(v.admin, "seatPullDel", { id: one.id, like: true }), /4 ที่/); assert.equal(st(v).total, 8);
  v.act(v.admin, "seatUndo"); assert.equal(st(v).total, 12); assert.ok(v.act(v.admin, "seatPullDel", { id: "t1", like: true }).error); assert.ok(v.act(v.admin, "seatPullDel", { id: "t1" }).error);
});

// ---------------- v1.11.0 ปรับที่นั่งด้วยแกนลาก ----------------
const sent = (p, n) => p.sent.filter((x) => x[0] === n).map((x) => (typeof x[1] === "string" ? JSON.parse(x[1]) : x[1]));
const pose = (w, d) => w.cl["pkprops:pose"](w.admin, d), op = (w, o, d) => w.cl["pkprops:op"](w.admin, { op: o, ...(d ? { pose: d } : {}) });
test("v1.11.0 ลากแกน: นั่งให้ก่อน · ยังไม่บันทึกจนกดใช้ · เฉพาะที่นี่ / ทั้งหมด / ยกเลิก", () => {
  const w = world(), A = w.admin; A.x = 1000; pull(w); const id = near(w, 1070, 960)[0].id;
  assert.ok(w.act(w.join(5, "u"), "seatEdit", { id }).error);
  assert.equal(w.act(A, "seatEdit", { id }), null); const ed = sent(A, "pkprops:edit").at(-1); assert.deepEqual([ed.on, ed.kind, ed.like, ed.pose.x], [true, "seat", 4, 1070]); assert.equal(sent(A, "pkprops:sitok").at(-1).id, id);
  pose(w, { x: 1000, y: 960, z: 0, yaw: 180 }); assert.equal(sent(w.admin, "pkprops:seats").length + w.notes.filter((n) => /บันทึก/.test(n[1])).length, 0, "ลากอยู่ ยังไม่บันทึก");
  pose(w, { x: 9000, y: 960, z: 0, yaw: 180 }); assert.equal(sent(A, "pkprops:pose").length, 1, "ไกลเกิน 5 ม. ไม่รับ");
  op(w, "cancel"); assert.equal(sent(A, "pkprops:edit").at(-1).on, false); assert.equal(sent(A, "pkprops:sitok").at(-1).x, 1070); assert.equal(near(w, 1070, 960).length, 1);
  w.act(A, "seatEdit", { id }); op(w, "place", { x: 1000, y: 960, z: 0, yaw: 180 }); assert.equal(near(w, 1000, 960).length, 1); assert.equal(near(w, 1070, 1040).length, 1, "ที่อื่นไม่ขยับ");
  w.act(A, "seatEdit", { id }); op(w, "placeAll", { x: 1000, y: 960, z: 0, yaw: 180 }); assert.equal(near(w, 1000, 1040).length, 1); assert.equal(near(w, 1040, 1600).length, 1); assert.match(st(w).undo, /ขยับ 4 ที่/);
});
test("v1.11.0 ลากแกน: กดเปิดเมนู = บันทึก · หลุดจากที่นั่ง / ที่ถูกลบ = เลิก · ไกลเกินให้ไปหาก่อน · มีคนนั่ง = ไม่ได้ · จุดบนพร็อพ", () => {
  const w = world(), A = w.admin, last = () => sent(A, "pkprops:edit").at(-1).on;
  w.act(A, "seatEdit", { id: "t1" }); pose(w, { x: 30, y: 0, z: 5, yaw: 0 }); w.act(A, "editFinish"); assert.equal(near(w, 30, 0).length, 1); assert.equal(file(w).list[0].lift, 5);
  w.act(A, "seatEdit", { id: "t2" }); w.stand(A); assert.equal(last(), false); op(w, "place", { x: 1, y: 1, z: 0 }); assert.equal(near(w, 100, 0).length, 1);
  assert.match(w.act(A, "seatEdit", { id: "far" }).error, /ไปหาก่อน/); assert.equal(last(), false);
  const p = w.join(1, "h", 100); w.sit(p, "t2"); assert.match(w.act(A, "seatEdit", { id: "t2" }).error, /มีคนนั่ง/);
  w.act(A, "seatEdit", { id: "t1" }); w.act(A, "seatDel", { id: "t1" }); op(w, "place"); assert.equal(last(), false); assert.ok(w.notes.some((n) => /ถูกลบไปแล้ว/.test(n[1])));
});
test("v1.11.0 จุดนั่งบนพร็อพ: ลากแล้วเก็บเป็นระยะจากพร็อพ ถูกทั้งหมุนและขนาด", () => {
  const w = world(); w.stop(); const d = path.join(w.root, "data", "Portkey_Props");
  fs.writeFileSync(path.join(d, "props.json"), JSON.stringify({ list: [{ id: "P", name: "x", model: "/Game/X/SM_A.SM_A", x: 500, y: 0, z: 10, pitch: 0, yaw: 90, roll: 0, scale: 2, areaId: "Overland" }] }));
  fs.writeFileSync(path.join(d, "seats.json"), JSON.stringify({ list: [{ id: "q", propId: "P", ox: 0, oy: 0, oz: 0, oyaw: 0, group: "bench", pose: "bench_idle" }] }));
  const v = world({ root: w.root }), A = v.admin; assert.equal(v.act(A, "seatEdit", { id: "q" }), null); assert.equal(sent(A, "pkprops:edit").at(-1).like, 0);
  op(v, "place", { x: 520, y: 40, z: 20, yaw: 120 }); const s = file(v).list[0]; assert.deepEqual([s.ox, s.oy, s.oz, s.oyaw], [20, -10, 5, 30]);
});
test("v1.14.0 ของแจกที่แนะนำ: สร้าง 5 อย่าง แจกแค่ 5 อย่างนี้ ห้ามขายในตลาด · รุ่นเก่าบอกว่าต้องอัปเดต", () => {
  const w = world(), made = [], ban = [], bag = w.ctx.Exports.get("Portkey_Bag"), get = w.ctx.Exports.get;
  assert.ok(w.act(w.admin, "mealRec").error, "กระเป๋ารุ่นเก่า");
  bag.ensureFood = (id, d) => { made.push([id, d.food, d.water]); w.cat[id] = { label: d.label, icon: d.icon, category: "food" }; return true; };
  assert.match(w.act(w.admin, "mealRec").error, /Portkey_Shop 1.13.0/); assert.equal(made.length, 0, "ยังไม่สร้างถ้าห้ามขายไม่ได้");
  w.ctx.Exports.get = (r) => (r === "Portkey_Shop" ? { banMarket: (ids) => { ban.push(...ids); return true; } } : get(r));
  assert.match(w.act(w.admin, "mealRec"), /5 อย่าง/); assert.equal(made.filter((x) => x[2] === 20).length, 3); assert.equal(made.filter((x) => x[1] === 20).length, 2);
  assert.deepEqual(ban, made.map((x) => x[0])); const m = w.page.state(w.admin, {}).meal; assert.deepEqual([m.first, m.every, m.max, m.items.map((x) => x.id).join()], [0.5, 1, 10, ban.join()]);
  const p = w.join(1, "h"); w.sit(p, "t1"); w.run(600); assert.equal(p.bag.length, 10); assert.ok(p.bag.every((x) => x.startsWith("hall_")));
  assert.ok(w.act(p, "mealRec").error, "ไม่มีสิทธิ์");
});
