// v0.10.0 แอดมินให้บ้านโดยไม่ต้องคัดสรร
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const SRC = path.join(__dirname, "..");
const KEY = "Portkey_Dormitory";

function boot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "dorm-give-")), res = path.join(root, "resources", KEY);
  fs.mkdirSync(path.join(res, "server"), { recursive: true });
  fs.copyFileSync(path.join(SRC, "package.json"), path.join(res, "package.json"));
  for (const f of fs.readdirSync(path.join(SRC, "server"))) fs.copyFileSync(path.join(SRC, "server", f), path.join(res, "server", f));
  const w = { all: [], chars: {}, houses: [], said: [], logs: [], perms: new Set(["admin"]), page: null, sorted: [], later: [], on: {}, cl: {} };
  const host = { gameMinutes: () => 18 * 60, registerPerms() {}, registerPage(p) { w.page = p; }, refreshPage() {}, can: (p) => w.perms.has(p.nickname), log: (...a) => w.logs.push(a), sidOf: (p) => p.id };
  const mod = { exports: {} };
  const ctx = {
    require, module: mod, console: { log() {}, warn() {}, error() {} }, __dirname: path.join(res, "server"), process, Buffer,
    setTimeout: (f) => { w.later.push(f); return 0; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    Events: { on: (n, f) => { (w.on[n] ||= []).push(f); }, onClient: (n, f) => { w.cl[n] = f; } },
    Exports: { get: (r) => (r === "sixski-admin" ? host : null), register() {} },
    Imports: { get: (n) => (n === "hmp-core" ? { characters: { active: (p) => w.chars[p.nickname] || null } } : n === "hmp-houses" ? { membership: { set: async (p, h) => { w.houses.push([p.nickname, h]); }, clear: async () => {}, get: async () => null } } : null) },
    Chat: { sendToPlayer: (p, t) => w.said.push([p.nickname, t]) }, PlayerManager: { getAll: () => w.all },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(res, "server", "main.js"), "utf8"), ctx);
  for (const f of w.on.resourceStart || []) f(KEY);
  w.m = mod.exports; w.m.api.onSorted("card", (p, h) => w.sorted.push([p.nickname, h]));
  let n = 0;
  w.join = (name, ch = true) => {
    const sent = [], p = { id: ++n, nickname: name, accountId: "acc-" + name, position: { x: 0, y: 0, z: 0 }, sent, emit(e, d) { sent.push([e, JSON.parse(d)]); }, sendChat() {} };
    if (ch) w.chars[name] = { id: n + 100, name: "ตัว " + name };
    w.all.push(p); w.m._online().add(p); return p;
  };
  w.act = (who, t, d) => w.page.act(who, t, d);
  w.who = (who) => w.page.state(w.admin, { who: { sid: (w.all.find((p) => p.nickname === who) || {}).id || 0, acc: "acc-" + who, key: "" } }).who;
  w.row = (who) => { const r = w.who(who); return r.online && !r.house ? r : undefined; };
  w.quiz = (p, count = 10) => { const c = (e, d) => w.cl[e](p, d == null ? undefined : JSON.stringify(d)); c("dorm:open"); c("dorm:start"); for (let i = 0; i < count; i++) c("dorm:answer", { no: p.sent.filter((x) => x[0] === "dorm:question").at(-1)[1].no, pick: 0 }); };
  w.last = (p, e) => (p.sent.filter((x) => x[0] === e).at(-1) || [])[1];
  if (!w.page) for (const f of w.on.resourceStart || []) f("sixski-admin");
  w.host = host; w.admin = w.join("admin");
  return w;
}

test("ให้บ้านคนที่ยังไม่คัดสรร: บ้านในเกม บัตร และผลคัดสรรครบ", () => {
  const w = boot(), a = w.join("anna"), b = w.join("ben");
  assert.equal(w.row("anna").note, "ยังไม่ได้คัดสรร");
  const msg = w.act(w.admin, "give", { key: "acc-anna", house: "Ravenclaw" });
  assert.match(msg, /ตัว anna อยู่บ้านเรเวนคลอแล้ว/);
  assert.deepEqual(w.houses, [["anna", "ravenclaw"]]);
  assert.deepEqual(w.sorted, [["anna", "Ravenclaw"]]);
  assert.equal(w.row("anna"), undefined);
  const r = w.who("anna"); assert.equal(r.key, "acc-anna"); assert.equal(r.scores, null);
  assert.equal(r.house, "Ravenclaw"); assert.equal(r.given, true);
  assert.equal(w.last(a, "dorm:announce").mine, true);
  assert.equal(w.last(b, "dorm:announce"), undefined, "คนอื่นไม่เห็นประกาศ");
  assert.equal(w.logs.at(-1)[0], "dormGive");
});
test("ให้แล้วย้ายบ้านและล้างผลได้ · ให้ซ้ำไม่ได้", () => {
  const w = boot(); w.join("anna"); w.act(w.admin, "give", { key: "acc-anna", house: "Gryffindor" });
  assert.match(w.act(w.admin, "give", { key: "acc-anna", house: "Slytherin" }).error, /มีบ้านแล้ว/);
  assert.match(w.act(w.admin, "move", { key: "acc-anna", house: "Slytherin" }), /ย้าย/);
  assert.match(w.act(w.admin, "reset", { key: "acc-anna" }), /ล้างผล/);
  assert.ok(w.row("anna"));
});
test("คนที่รอคิว ถึงคิว และทำแบบทดสอบอยู่: เอาออกให้เอง คิวเดินต่อ ไม่มีข้อความว่าถูกเอาออก", () => {
  const w = boot(), a = w.join("anna"), b = w.join("ben"), c = w.join("cat"), d = w.join("dan");
  w.quiz(a); w.quiz(b); w.quiz(c); w.quiz(d, 3);
  assert.equal(w.m._ceremony().player, a);
  assert.equal(w.row("anna").note, "ถึงคิวอยู่"); assert.equal(w.row("ben").note, "รอคิวอยู่"); assert.equal(w.row("dan").note, "กำลังทำแบบทดสอบ");
  for (const [n, p] of [["ben", b], ["anna", a], ["dan", d]]) {
    assert.equal(typeof w.act(w.admin, "give", { key: "acc-" + n, house: "Hufflepuff" }), "string");
    assert.equal(w.m._sessions().has(n), false); assert.ok(p.sent.some((x) => x[0] === "dorm:left"));
  }
  assert.equal(w.m._ceremony().player, c); assert.equal(w.m._queue().length, 0);
  assert.equal(w.said.some(([, t]) => /เอาคุณออก|ยกเลิกการลงทะเบียน/.test(t)), false);
  const before = d.sent.length; w.cl["dorm:answer"](d, JSON.stringify({ no: 4, pick: 0 }));
  assert.equal(d.sent.slice(before).some((x) => x[0] === "dorm:question"), false, "คำตอบที่ส่งค้างมาไม่ทำให้เริ่มใหม่");
});
test("กำลังสวมหมวก: กดไม่ได้จนพิธีจบ", () => {
  const w = boot(), a = w.join("anna"); w.quiz(a); w.m._ceremony().stage = "decide";
  assert.equal(w.row("anna").busy, true);
  assert.match(w.act(w.admin, "give", { key: "acc-anna", house: "Gryffindor" }).error, /สวมหมวก/);
  assert.equal(w.houses.length, 0);
});
test("กันพลาด: ไม่มีสิทธิ์ · ออฟไลน์ · บ้านผิด · สร้างตัวละครไม่เสร็จ", () => {
  const w = boot(), a = w.join("anna"); w.join("new", false);
  assert.match(w.act(a, "give", { key: "acc-anna", house: "Gryffindor" }).error, /สิทธิ์/);
  assert.match(w.act(w.admin, "give", { key: "acc-zzz", house: "Gryffindor" }).error, /ออนไลน์/);
  assert.match(w.act(w.admin, "give", { key: "acc-anna", house: "Azkaban" }).error, /บ้านนี้/);
  assert.equal(w.row("new").busy, true);
  assert.match(w.act(w.admin, "give", { key: "acc-new", house: "Gryffindor" }).error, /ตัวละคร/);
  w.all = w.all.filter((p) => p !== a); assert.equal(w.row("anna"), undefined);
  assert.match(w.act(w.admin, "give", { key: "acc-anna", house: "Gryffindor" }).error, /ออนไลน์/);
});
test("v0.12.0 Log ของเว็บ: คัดเสร็จจดทันที เวลาเดียวกับผลที่เก็บ · เปิดใหม่ส่งผลเก่าให้ครบ ไม่ต้องกลัวซ้ำ", () => {
  const w = boot(), a = w.join("anna"), lists = []; w.join("ben");
  w.m.publishHouse(a, { result: { house: "Gryffindor", scores: { Gryffindor: 3, Slytherin: 0, Ravenclaw: 0, Hufflepuff: 0 }, traits: {}, top: [], tied: false, rule: "score", answers: [] } });
  const l = w.logs.find((x) => x[0] === "sorted"); assert.equal(l[1], a); assert.equal(l[3].house, "Gryffindor");
  w.act(w.admin, "give", { key: "acc-ben", house: "Ravenclaw" });
  w.host.logHouses = (r) => { lists.push(JSON.parse(JSON.stringify(r))); return r.length; }; w.later.length = 0; for (const f of w.on.resourceStart || []) f("sixski-admin"); w.later.forEach((f) => f());
  const rows = lists.at(-1); assert.deepEqual(rows.map((r) => [r.acc, r.house, r.given]), [["acc-anna", "Gryffindor", false], ["acc-ben", "Ravenclaw", true]]); assert.equal(rows[0].at, l[3].at); assert.ok(rows.every((r) => /^\d+$/.test(r.cid) && r.name));
});

test("v0.14.0 members: คนที่คัดสรรแล้วทุกคน รวมคนออฟไลน์", () => {
  const w = boot(), a = w.join("anna"); w.join("ben");
  assert.equal(w.m.api.members().length, 0);
  w.act(w.admin, "give", { key: "acc-anna", house: "Ravenclaw" });
  w.all.splice(w.all.indexOf(a), 1); w.m._online().delete(a);
  const l = w.m.api.members(); assert.equal(l.length, 1); assert.equal(l[0].key, "acc-anna"); assert.equal(l[0].house, "Ravenclaw"); assert.ok(l[0].at > 0);
});

test("v0.15.0 หน้าผู้เล่นขอดูรายคน: ออฟไลน์เห็นบ้านและย้ายได้ · ไม่ส่งรายชื่อทั้งหมดแล้ว · หาไม่เจอ = ว่าง", () => {
  const w = boot(), a = w.join("anna"); w.act(w.admin, "give", { key: "acc-anna", house: "Ravenclaw" });
  const st = w.page.state(w.admin); assert.equal(st.records, undefined); assert.equal(st.noHouse, undefined); assert.equal(st.who, undefined);
  w.all.splice(w.all.indexOf(a), 1); w.m._online().delete(a);
  const r = w.who("anna"); assert.equal(r.online, false); assert.equal(r.house, "Ravenclaw");
  assert.match(w.act(w.admin, "move", { key: r.key, house: "Slytherin" }), /ย้าย/); assert.equal(w.who("anna").house, "Slytherin");
  assert.equal(w.who("nobody").key, ""); assert.equal(w.page.state(w.admin, { who: { gone: true } }).who.gone, true);
});
