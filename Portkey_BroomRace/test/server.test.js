// เทสจำลองเซิร์ฟ ArcaneMP สำหรับ Portkey_BroomRace/server/main.js
// รัน: node Portkey_BroomRace/test/server.test.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const assert = require("assert");
const J = (v) => JSON.parse(JSON.stringify(v));

const RES_DIR = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(RES_DIR, "server", "main.js"), "utf8");

function makeWorld(opts = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "broomrace-"));
  const dir = path.join(root, "resources", "Portkey_BroomRace");
  fs.mkdirSync(path.join(dir, "server"), { recursive: true });
  fs.copyFileSync(path.join(RES_DIR, "package.json"), path.join(dir, "package.json"));
  if (opts.tracks) { fs.mkdirSync(path.join(root, "data", "Portkey_BroomRace"), { recursive: true }); fs.writeFileSync(path.join(root, "data", "Portkey_BroomRace", "tracks.json"), JSON.stringify({ tracks: opts.tracks })); }
  const handlers = {}, clientHandlers = {}, timeouts = [], logs = [], warns = [], intervals = [], players = [], logged = [], money = [], exp = [];
  let clock = 1_000_000;
  const apis = {};
  if (!opts.noBag) apis.Portkey_Bag = { addMoney: (p, n, why) => { money.push([p.id, n, why]); return opts.moneyFail ? { ok: false, msg: "เต็ม" } : { ok: true }; }, accountKey: (p) => `char:${p.accountId}` };
  if (opts.mounts) apis.Portkey_Mounts = {};
  if (opts.dun) apis["sixski-dungeon"] = { addExp: (p, n, why) => exp.push([p.id, n, why]) };
  const perms = opts.perms || { acc1: ["Portkey_BroomRace.raceManage"] };
  apis["sixski-admin"] = { can: (p, perm) => (perms[p.accountId] || []).includes(perm), registerPerms: () => 1, log: (...a) => logged.push(a),
    registerPage: (def) => { apis["sixski-admin"].page = def; return true; }, unregisterPage: () => true, refreshPage: () => {} };
  const RealDate = Date;
  class FakeDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } }
  const ctx = {
    require, process, JSON, Math, Number, String, Object, Array, Map, Set, Error, Promise, RegExp, Date: FakeDate,
    __dirname: path.join(dir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => warns.push(a.join(" ")), error: (...a) => warns.push(a.join(" ")) },
    setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; }, clearInterval: () => {},
    setTimeout: (fn, ms) => { timeouts.push({ fn, ms }); return timeouts.length; }, clearTimeout: (i) => { if (timeouts[i - 1]) timeouts[i - 1].dead = true; },
    Events: { on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); }, onClient: (n, fn) => { clientHandlers[n] = fn; } },
    Exports: { register: (n, v) => { ctx.__api = v; }, get: (res, name) => (name === "api" ? apis[res] || null : null) },
    PlayerManager: { getAll: () => players },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "Portkey_BroomRace/server/main.js" });
  const fire = (n, ...a) => (handlers[n] || []).forEach((fn) => fn(...a));
  fire("resourceStart", "Portkey_BroomRace");
  const player = (id, at = { x: 0, y: 0, z: 0 }) => {
    const p = { id, accountId: `acc${id}`, nickname: `P${id}`, chat: [], events: [], at: { areaId: "Overland", ...at }, travel: [],
      sendChat(m) { this.chat.push(m); }, emit(ev, d) { this.events.push([ev, JSON.parse(d)]); },
      location() { return { ...this.at }; }, teleport(x, y, z) { this.at = { ...this.at, x, y, z }; }, fastTravel(n) { this.travel.push(n); } };
    players.push(p); return p;
  };
  const runTimeouts = (filter) => { const t = timeouts.filter((x) => !x.dead && !x.ran && (!filter || filter(x))); t.forEach((x) => { x.ran = true; x.fn(); }); };
  const tick = (ms) => intervals.filter((i) => i.ms === ms).forEach((i) => i.fn());
  const admin = (p, type, data) => apis["sixski-admin"].page.act(p, type, data);
  const sent = (p, ev) => p.events.filter(([e]) => e === ev).map(([, d]) => d);
  const client = (p, ev, d) => clientHandlers[ev](p, JSON.stringify(d || {}));
  const advance = (ms) => { clock += ms; };
  const state = (p) => J(apis["sixski-admin"].page.state(p));
  return { root, apis, logs, warns, logged, money, exp, fire, player, runTimeouts, tick, admin, sent, client, advance, state, ctx, players, timeouts };
}
// สนามพร้อมใช้ 4 จุด ป้ายที่ (0,0,0)
const T1 = () => ({ id: "t1", name: "หอดูดาว", raceId: "BRR_01", sign: { x: 0, y: 0, z: 0, areaId: "Overland" }, points: [{ x: 1000, y: 0, z: 2000 }, { x: 5000, y: 0, z: 2500, boost: true }, { x: 9000, y: 1000, z: 2000 }, { x: 12000, y: 0, z: 1500 }] });
function race(w, p, { gates = 4, finished = true, ms = 60000, total = 4 } = {}) {
  w.client(p, "pkrace:join", { id: "t1" });
  w.runTimeouts((x) => x.ms === 10000);
  w.client(p, "pkrace:begun");
  w.client(p, "pkrace:started");
  for (let g = 0; g < gates; g++) { w.advance(1000); w.client(p, "pkrace:gate", { gate: g, hit: true, total }); }
  w.advance(ms - gates * 1000);
  w.client(p, "pkrace:ended", { finished, penalty: 0 });
  return w.sent(p, "pkrace:result").pop();
}

let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e.stack.split("\n").slice(0, 5).join("\n    ")}`); } }
console.log("Portkey_BroomRace server");

test("เริ่มระบบ: ลงทะเบียนหน้าแอดมิน + บอกเวอร์ชันใน console", () => {
  const w = makeWorld();
  assert.ok(w.apis["sixski-admin"].page && w.apis["sixski-admin"].page.id === "broomrace");
  assert.ok(w.logs.some((l) => /v1\.2\.2 ready/.test(l)));
});

test("v1.2.0 มี Portkey_Mounts = หน้าสนามแข่งไม่ขึ้นเมนูซ้าย (เป็นแท็บในหน้าพาหนะ) · Mounts ปิด = กลับมาในเมนู", () => {
  const w0 = makeWorld();
  assert.strictEqual(w0.apis["sixski-admin"].page.inMenu, true, "ไม่มี Mounts = อยู่ในเมนูเหมือนเดิม");
  const w = makeWorld({ mounts: true });
  assert.strictEqual(w.apis["sixski-admin"].page.inMenu, false);
  w.fire("resourceStop", "Portkey_Mounts"); w.runTimeouts((x) => x.ms === 500);
  assert.strictEqual(w.apis["sixski-admin"].page.inMenu, true);
  w.fire("resourceStart", "Portkey_Mounts"); w.runTimeouts((x) => x.ms === 500);
  assert.strictEqual(w.apis["sixski-admin"].page.inMenu, false);
  // v1.2.1 Mounts หายไปเฉย ๆ (ไม่มี resourceStop) = รอบเช็ก 5 วิ ย้ายกลับเข้าเมนู
  delete w.apis.Portkey_Mounts; w.tick(5000);
  assert.strictEqual(w.apis["sixski-admin"].page.inMenu, true);
});
test("สร้างสนาม: ถามแท่นจากเครื่องแอดมิน แล้วผูกแท่นที่ใกล้ที่สุด + ป้ายตรงที่ยืน", () => {
  const w = makeWorld(); const a = w.player(1, { x: 500, y: 500, z: 0 });
  w.admin(a, "create", { name: "สนามแรก" });
  assert.ok(w.sent(a, "pkrace:padQuery").length === 1);
  w.client(a, "pkrace:pads", { ok: true, list: [{ raceId: "BRR_09", x: 900000, y: 0, z: 0 }, { raceId: "BRR_01", x: 600, y: 600, z: 0 }] });
  const s = w.state(a);
  assert.strictEqual(s.tracks.length, 1);
  assert.strictEqual(s.tracks[0].raceId, "BRR_01");
  assert.strictEqual(s.tracks[0].name, "สนามแรก");
  assert.deepStrictEqual(s.tracks[0].sign, { x: 500, y: 500, z: 0 });
});

test("v1.1.0 สร้างจากด่านของเกม: ใช้จุดทั้งหมดของแท่นที่ใกล้สุด + ป้ายตรงที่ยืน + log", () => {
  const w = makeWorld(); const a = w.player(1, { x: 500, y: 500, z: 0 });
  const track = [{ x: 1000, y: 0, z: 500 }, { x: 5000, y: 0, z: 800 }, { x: 9000, y: 0, z: 900 }, { x: 13000, y: 0, z: 900 }];
  w.admin(a, "gameTrack", { name: "ด่านควิดดิช" });
  w.client(a, "pkrace:pads", { ok: true, list: [{ raceId: "BRR_09", x: 900000, y: 0, z: 0, track: [] }, { raceId: "BRR_01", x: 600, y: 600, z: 0, track }] });
  const t = w.state(a).tracks[0];
  assert.strictEqual(t.name, "ด่านควิดดิช");
  assert.strictEqual(t.raceId, "BRR_01");
  assert.deepStrictEqual(t.points.map((q) => q.x), [1000, 5000, 9000, 13000]);
  assert.deepStrictEqual(t.sign, { x: 500, y: 500, z: 0 });
  assert.ok(w.sent(a, "pkrace:notify").some((n) => /ใช้เส้นทางของด่าน BRR_01 แล้ว · 4 จุด/.test(n.msg)));
});
test("v1.1.0 ใช้เส้นทางของเกมกับสนามเดิม = แทนจุดเดิม · เกินจุดสูงสุด = ย่อ · อ่านไม่ได้ = แจ้ง + log", () => {
  const w = makeWorld(); const a = w.player(1, { x: 500, y: 500, z: 0 });
  w.admin(a, "create", { name: "เดิม" });
  w.client(a, "pkrace:pads", { ok: true, list: [{ raceId: "BRR_01", x: 600, y: 600, z: 0 }] });
  const id = w.state(a).tracks[0].id;
  const big = Array.from({ length: 150 }, (_, i) => ({ x: i * 1000, y: 0, z: 500 }));
  w.admin(a, "gameTrack", { id });
  w.client(a, "pkrace:pads", { ok: true, list: [{ raceId: "BRR_01", x: 600, y: 600, z: 0, track: big }] });
  let t = w.state(a).tracks[0];
  assert.strictEqual(w.state(a).tracks.length, 1);
  assert.strictEqual(t.points.length, 60);
  assert.strictEqual(t.points[0].x, 0); assert.strictEqual(t.points[59].x, 149000, "จุดสุดท้าย = เส้นชัยเดิม");
  w.admin(a, "gameTrack", { id });
  w.client(a, "pkrace:pads", { ok: true, list: [{ raceId: "BRR_01", x: 600, y: 600, z: 0, track: [{ x: 1, y: 1, z: 1 }] }] });
  assert.strictEqual(w.state(a).tracks[0].points.length, 60, "อ่านไม่ได้ = ไม่แตะของเดิม");
  assert.ok(w.sent(a, "pkrace:notify").some((n) => /อ่านเส้นทางของด่าน BRR_01 ไม่ได้/.test(n.msg)));
  assert.ok(w.warns.some((x) => /game track of BRR_01/.test(x)), w.warns.join("\n"));
});
test("สร้างสนามไม่ได้เมื่อไม่มีแท่นแถวนั้น: แจ้งให้วาร์ปไปแท่น", () => {
  const w = makeWorld(); const a = w.player(1);
  w.admin(a, "create", { name: "x" });
  w.client(a, "pkrace:pads", { ok: true, list: [] });
  assert.strictEqual(w.state(a).tracks.length, 0);
  assert.ok(w.sent(a, "pkrace:notify").some((n) => /วาร์ปไปแท่น BRR_01/.test(n.msg)));
});

test("เครื่องแอดมินไม่ตอบใน 5 วิ = แจ้งเตือน ไม่เงียบ", () => {
  const w = makeWorld(); const a = w.player(1);
  w.admin(a, "create", { name: "x" });
  w.runTimeouts((x) => x.ms === 5000);
  assert.ok(w.sent(a, "pkrace:notify").some((n) => /ไม่ตอบ/.test(n.msg)));
});

test("ไม่มีสิทธิ์ = แก้สนามไม่ได้ และไม่เห็นหน้า", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2);
  assert.ok(w.admin(p, "addPoint", { id: "t1" }).error);
  assert.strictEqual(w.apis["sixski-admin"].page.state(p), null);
});

test("เพิ่มจุดตรงที่ยืน · ใกล้จุดเดิมเกิน 3 ม. ไม่รับ · ลบจุดล่าสุด", () => {
  const w = makeWorld({ tracks: [{ ...T1(), points: [] }] }); const a = w.player(1, { x: 100, y: 0, z: 1000 });
  assert.match(w.admin(a, "addPoint", { id: "t1" }), /จุดที่ 1 สูง 10 ม\. · ต้องมีอีก 2 จุด/);
  a.at.x = 200;
  assert.ok(w.admin(a, "addPoint", { id: "t1" }).error);
  a.at.x = 5000; w.admin(a, "addPoint", { id: "t1" });
  assert.strictEqual(w.state(a).tracks[0].points.length, 2);
  w.admin(a, "undo", { id: "t1" });
  assert.strictEqual(w.state(a).tracks[0].points.length, 1);
});

test("ฟองเร่ง: สลับที่จุดล่าสุด และแปลงเป็นสัดส่วนเส้นทางตอนเริ่มแข่ง", () => {
  const w = makeWorld({ tracks: [T1()] }); const a = w.player(1); const p = w.player(2);
  w.admin(a, "boost", { id: "t1" });   // จุดที่ 4 (สุดท้าย) = 1.0 เกมวางไม่ได้ จึงตัดทิ้ง
  w.admin(a, "boost", { id: "t1", point: 2 });
  w.client(p, "pkrace:join", { id: "t1" });
  w.runTimeouts((x) => x.ms === 10000);
  const b = w.sent(p, "pkrace:begin")[0];
  assert.deepStrictEqual(J(b.boosts), [0.333, 0.667]);
  assert.strictEqual(b.raceId, "BRR_01");
  assert.strictEqual(b.points.length, 4);
});

test("ป้ายเริ่ม: ส่งรายการป้ายให้ผู้เล่น เฉพาะสนามที่พร้อม (≥3 จุด + เปิด)", () => {
  const w = makeWorld({ tracks: [T1(), { ...T1(), id: "t2", points: [{ x: 1, y: 1, z: 1 }] }, { ...T1(), id: "t3", on: false }] }); const p = w.player(2);
  w.client(p, "pkrace:hello");
  const s = w.sent(p, "pkrace:signs").pop();
  assert.deepStrictEqual(J(s.map((x) => x.id)), ["t1"]);
});

test("กด F ไกลป้ายเกิน 6 ม. = ไม่เริ่ม", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2, { x: 2000, y: 0, z: 0 });
  w.client(p, "pkrace:join", { id: "t1" });
  assert.strictEqual(w.sent(p, "pkrace:lobby").length, 0);
  assert.ok(w.sent(p, "pkrace:notify").some((n) => /ป้ายเริ่ม/.test(n.msg)));
});

test("คิว: คนแรกรอ 10 วิ · คนที่สองกด F ร่วม · ครบเวลาเริ่มพร้อมกัน", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2); const q = w.player(3, { x: 100, y: 0, z: 0 }); const far = w.player(4, { x: 900000, y: 0, z: 0 });
  w.client(p, "pkrace:join", { id: "t1" });
  assert.strictEqual(w.sent(p, "pkrace:lobby")[0].sec, 10);
  assert.ok(w.sent(q, "pkrace:notify").some((n) => /กำลังจะแข่ง/.test(n.msg)), "คนใกล้ ๆ ได้ข่าว");
  assert.strictEqual(w.sent(far, "pkrace:notify").length, 0, "คนไกลไม่ได้ข่าว");
  w.client(q, "pkrace:join", { id: "t1" });
  assert.deepStrictEqual(J(w.sent(q, "pkrace:lobby").pop().names), ["P2", "P3"]);
  w.runTimeouts((x) => x.ms === 10000);
  assert.strictEqual(w.sent(p, "pkrace:begin").length, 1);
  assert.strictEqual(w.sent(q, "pkrace:begin").length, 1);
});

test("คนแรกกด F อีกครั้ง = เริ่มเลยไม่ต้องรอ", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2);
  w.client(p, "pkrace:join", { id: "t1" });
  w.client(p, "pkrace:join", { id: "t1" });
  assert.strictEqual(w.sent(p, "pkrace:begin").length, 1);
  w.runTimeouts((x) => x.ms === 10000);
  assert.strictEqual(w.sent(p, "pkrace:begin").length, 1, "ไม่เริ่มซ้ำ");
});

test("แข่งจบ: เซิร์ฟจับเวลาเอง + พ้อยท์ห่วง + โบนัสจบ + ทำลายสถิติ จ่ายเงินครั้งเดียว", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2);
  const r = race(w, p, { ms: 61500 });
  assert.strictEqual(r.finished, true);
  assert.strictEqual(r.time, "1:01.5");
  assert.strictEqual(r.rings, 4);
  assert.strictEqual(r.record, true);
  assert.deepStrictEqual(J(r.lines), [["ลอดห่วง 4 / 4", 20], ["โบนัสเข้าเส้นชัย", 50], ["ทำลายสถิติสนาม", 100]]);
  assert.strictEqual(r.sum, 170);
  assert.strictEqual(r.payLabel, "170 เหรียญ");
  assert.deepStrictEqual(J(w.money), [[2, 170, "แข่งไม้กวาด หอดูดาว"]]);
  assert.strictEqual(r.top[0].me, true);
  assert.strictEqual(r.today, 1);
});

test("ห่วงเดิมซ้ำ / ห่วงที่พลาด / ส่งถี่เกิน ไม่นับ", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2);
  w.client(p, "pkrace:join", { id: "t1" }); w.runTimeouts((x) => x.ms === 10000); w.client(p, "pkrace:begun"); w.client(p, "pkrace:started");
  w.advance(1000); w.client(p, "pkrace:gate", { gate: 0, hit: true, total: 4 });
  w.advance(1000); w.client(p, "pkrace:gate", { gate: 0, hit: true, total: 4 });
  w.advance(1000); w.client(p, "pkrace:gate", { gate: 1, hit: false, total: 4 });
  w.advance(1000); w.client(p, "pkrace:gate", { gate: 2, hit: true, total: 4 });
  w.advance(50); w.client(p, "pkrace:gate", { gate: 3, hit: true, total: 4 });
  assert.strictEqual(w.sent(p, "pkrace:ring").length, 2, "นับ 0 กับ 2 · 0 ซ้ำ / 1 พลาด / 3 ถี่เกิน 100 ms ไม่นับ");
  assert.deepStrictEqual(J(w.sent(p, "pkrace:ring")[1]), { n: 2, total: 4, pts: 5, sum: 10 });
});

test("จบเร็วกว่าความยาวสนามจะทำได้ (เกิน 60 ม./วิ) = ไม่นับ · ห่วงเกินจำนวนจุด x3 ไม่นับ", () => {
  const long = { ...T1(), points: [{ x: 0, y: 0, z: 0 }, { x: 600000, y: 0, z: 0 }, { x: 1200000, y: 0, z: 0 }] };   // 12 กม. = อย่างน้อย 200 วิ
  const w = makeWorld({ tracks: [long] }); const p = w.player(2);
  const r = race(w, p, { ms: 120000, gates: 3, total: 3 });
  assert.match(r.note, /เร็วผิดปกติ/);
  const w2 = makeWorld({ tracks: [T1()] }); const q = w2.player(2);
  w2.client(q, "pkrace:join", { id: "t1" }); w2.runTimeouts((x) => x.ms === 10000); w2.client(q, "pkrace:started");
  w2.advance(1000); w2.client(q, "pkrace:gate", { gate: 50, hit: true, total: 200 });
  assert.strictEqual(w2.sent(q, "pkrace:ring").length, 0);
});

test("ไม่เข้าเส้นชัย = ไม่ได้รางวัล ไม่ติดอันดับ", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2);
  const r = race(w, p, { finished: false, gates: 2 });
  assert.strictEqual(r.finished, false);
  assert.match(r.note, /ไม่เข้าเส้นชัย/);
  assert.strictEqual(w.money.length, 0);
  assert.strictEqual(r.top.length, 0);
});

test("เร็วผิดปกติ (< 5 วิ) = ไม่นับ + เตือนใน console", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2);
  const r = race(w, p, { ms: 4000 });
  assert.match(r.note, /เร็วผิดปกติ/);
  assert.strictEqual(w.money.length, 0);
  assert.ok(w.warns.some((l) => /too fast/.test(l)));
});

test("จำกัดรอบต่อวัน: ครบแล้วยังติดอันดับ แต่ไม่ได้เงิน", () => {
  const w = makeWorld({ tracks: [{ ...T1(), perDay: 1 }] }); const p = w.player(2);
  race(w, p, { ms: 60000 });
  w.advance(1000);
  const r = race(w, p, { ms: 50000 });
  assert.strictEqual(w.money.length, 1);
  assert.match(r.note, /ครบ 1 รอบแล้ว/);
  assert.strictEqual(r.top[0].time, "0:50.0", "เวลาดีขึ้นยังอัปเดตอันดับ");
});

test("ทำลายสถิติได้โบนัสเฉพาะตอนเร็วกว่าอันดับ 1 · ช้ากว่าไม่ได้", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2); const q = w.player(3);
  race(w, p, { ms: 50000 });
  const r = race(w, q, { ms: 70000 });
  assert.strictEqual(r.record, false);
  assert.strictEqual(r.sum, 70);
  assert.deepStrictEqual(J(r.top.map((x) => x.name)), ["P2", "P3"]);
});

test("จ่ายเป็น EXP ผ่าน sixski-dungeon", () => {
  const w = makeWorld({ tracks: [{ ...T1(), pay: "exp" }], dun: true }); const p = w.player(2);
  const r = race(w, p);
  assert.strictEqual(r.payLabel, "170 EXP");
  assert.deepStrictEqual(J(w.exp), [[2, 170, "แข่งไม้กวาด หอดูดาว"]]);
  assert.strictEqual(w.money.length, 0);
});

test("ไม่มีระบบ EXP = แจ้งผู้เล่น + เตือน console · ไม่นับรอบรางวัล", () => {
  const w = makeWorld({ tracks: [{ ...T1(), pay: "exp" }] }); const p = w.player(2);
  const r = race(w, p);
  assert.match(r.note, /จ่ายรางวัลไม่ได้: ไม่พบระบบ EXP/);
  assert.strictEqual(r.today, 0);
  assert.ok(w.warns.some((l) => /sixski-dungeon not found/.test(l)));
});

test("กระเป๋าจ่ายเงินไม่ได้ = แจ้งเหตุผล", () => {
  const w = makeWorld({ tracks: [T1()], moneyFail: true }); const p = w.player(2);
  const r = race(w, p);
  assert.match(r.note, /จ่ายรางวัลไม่ได้: เต็ม/);
});

test("เริ่มไม่ได้ฝั่งผู้เล่น (ไกลแท่น / ไม่มีไม้กวาด) = แจ้งเหตุผลเป็นภาษาไทย + log console", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2);
  w.client(p, "pkrace:join", { id: "t1" }); w.runTimeouts((x) => x.ms === 10000);
  w.client(p, "pkrace:fail", { reason: "nobroom" });
  assert.ok(w.sent(p, "pkrace:notify").some((n) => /ยังไม่มีไม้กวาด/.test(n.msg)));
  assert.ok(w.warns.some((l) => /could not start/.test(l)));
  w.client(p, "pkrace:join", { id: "t1" });
  assert.strictEqual(w.sent(p, "pkrace:lobby").length, 2, "เริ่มใหม่ได้หลังล้มเหลว");
});

test("หมดเวลา = ยกเลิกรอบ + สั่งเครื่องผู้เล่นหยุดแข่ง", () => {
  const w = makeWorld({ tracks: [{ ...T1(), limitSec: 60 }] }); const p = w.player(2);
  w.client(p, "pkrace:join", { id: "t1" }); w.runTimeouts((x) => x.ms === 10000); w.client(p, "pkrace:begun");
  w.advance(81000); w.tick(1000);
  assert.strictEqual(w.sent(p, "pkrace:abort")[0].why, "timeout");
  assert.strictEqual(w.ctx.__api.isRacing(p), false);
});

test("รอบทดลองของแอดมิน: ไม่ได้เงิน ไม่ติดอันดับ", () => {
  const w = makeWorld({ tracks: [T1()] }); const a = w.player(1);
  assert.match(w.admin(a, "test", { id: "t1" }), /รอบทดลอง/);
  assert.strictEqual(w.sent(a, "pkrace:begin")[0].test, true);
  w.client(a, "pkrace:started"); w.advance(30000);
  w.client(a, "pkrace:ended", { finished: true });
  const r = w.sent(a, "pkrace:result").pop();
  assert.match(r.note, /รอบทดลอง/);
  assert.strictEqual(w.money.length, 0);
  assert.strictEqual(r.top.length, 0);
});

test("ออกเกมกลางแข่ง = ล้างรอบและคิว", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2);
  w.client(p, "pkrace:join", { id: "t1" });
  w.fire("playerDisconnected", p);
  w.runTimeouts((x) => x.ms === 10000);
  assert.strictEqual(w.sent(p, "pkrace:begin").length, 0);
});

test("ลบสนามกลางแข่ง = สั่งหยุด + ป้ายหายจากผู้เล่น", () => {
  const w = makeWorld({ tracks: [T1()] }); const a = w.player(1, { x: 0, y: 0, z: 0 }); const p = w.player(2);
  w.client(p, "pkrace:join", { id: "t1" }); w.runTimeouts((x) => x.ms === 10000);
  w.admin(a, "del", { id: "t1" });
  assert.strictEqual(w.sent(p, "pkrace:abort")[0].why, "deleted");
  assert.deepStrictEqual(J(w.sent(p, "pkrace:signs").pop()), []);
});

test("ตั้งค่า: ตัวเลขนอกช่วงไม่รับ · บันทึกลงไฟล์ data", () => {
  const w = makeWorld({ tracks: [T1()] }); const a = w.player(1);
  assert.ok(w.admin(a, "set", { id: "t1", perDay: 99 }).error);
  assert.strictEqual(w.admin(a, "set", { id: "t1", perRing: 12, pay: "exp", name: "<b>x</b>" }), "บันทึกแล้ว");
  w.fire("resourceStop", "Portkey_BroomRace");
  const f = JSON.parse(fs.readFileSync(path.join(w.root, "data", "Portkey_BroomRace", "tracks.json"), "utf8"));
  assert.strictEqual(f.tracks[0].perRing, 12);
  assert.strictEqual(f.tracks[0].pay, "exp");
  assert.strictEqual(f.tracks[0].name, "bx/b", "ตัด < > ออก");
});

test("วาร์ปไปแท่นของเกมด้วย fast travel", () => {
  const w = makeWorld(); const a = w.player(1);
  w.admin(a, "warpPad", {});
  assert.deepStrictEqual(J(a.travel), ["M_FT_BRR_01"]);
});

test("/race ไม่ได้อยู่ที่ป้าย = บอกรายชื่อสนามเป็นภาษาอังกฤษ · อยู่ที่ป้าย = เข้าคิว", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2, { x: 50000, y: 0, z: 0 });
  w.fire("chatCommand", p, "/race", "race");
  assert.match(p.chat.pop(), /Tracks: BRR_01 \(500 m\)/);
  p.at.x = 0;
  w.fire("chatCommand", p, "/race", "race");
  assert.strictEqual(w.sent(p, "pkrace:lobby").length, 1);
});

test("/checkrace: สรุปเป็นภาษาอังกฤษ + ถามเครื่องผู้เล่น · ไม่ตอบก็แจ้ง", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2);
  w.fire("chatCommand", p, "/checkrace", "checkrace");
  assert.match(p.chat[0], /Portkey_BroomRace v1\.2\.2 · tracks 1 \(ready 1\)/);
  assert.match(p.chat[1], /Nearest sign: pad BRR_01 · 0 m · points 4 · ready · rewarded today 0\/3/);
  assert.match(p.chat[3], /money OK · EXP sixski-dungeon missing/);
  w.client(p, "pkrace:checked", { races: true, pads: ["BRR_01"], broom: true, signs: 1, near: true });
  assert.match(p.chat.pop(), /Races OK · loaded pads BRR_01 · broom yes · signs 1 · near sign yes/);
  w.fire("chatCommand", p, "/checkrace", "checkrace");
  w.runTimeouts((x) => x.ms === 4000);
  assert.match(p.chat.pop(), /no answer/);
});

test("v1.2.2 /raceleave = ออกจากคิว/การแข่ง + สั่งเครื่องผู้เล่นปิดด่าน · log จากเครื่องผู้เล่นพิมพ์ลง console", () => {
  const w = makeWorld({ tracks: [T1()] }); const p = w.player(2);
  w.fire("chatCommand", p, "/race", "race");
  w.fire("chatCommand", p, "/raceleave", "raceleave");
  assert.strictEqual(w.sent(p, "pkrace:leave").length, 1);
  assert.match(p.chat.pop(), /stuck race/);
  for (let i = 0; i < 40; i++) w.client(p, "pkrace:diag", { step: "waiting", ms: 3000, active: "BRR_01" });
  assert.strictEqual(w.logs.filter((m) => / diag .* waiting \+3000ms/.test(m)).length, 30, "ไม่เกิน 30 บรรทัด");
});

test("ไฟล์ tracks.json เสีย = เตือนใน console แล้วเริ่มด้วยค่าว่าง", () => {
  const w = makeWorld({ tracks: [] });
  fs.writeFileSync(path.join(w.root, "data", "Portkey_BroomRace", "tracks.json"), "{bad");
  const w2 = makeWorldFrom(w.root);
  assert.ok(w2.warns.some((l) => /read tracks\.json/.test(l)));
});
function makeWorldFrom(root) {
  // โหลดสคริปต์ซ้ำกับโฟลเดอร์เดิม (ใช้เทสไฟล์เสีย)
  const warns = [];
  const dir = path.join(root, "resources", "Portkey_BroomRace");
  const ctx = { require, process, JSON, Math, Number, String, Object, Array, Map, Set, Error, Promise, RegExp, Date, __dirname: path.join(dir, "server"),
    console: { log() {}, warn: (...a) => warns.push(a.join(" ")), error: (...a) => warns.push(a.join(" ")) },
    setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
    Events: { on() {}, onClient() {} }, Exports: { register() {}, get: () => null }, PlayerManager: { getAll: () => [] } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  return { warns };
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
