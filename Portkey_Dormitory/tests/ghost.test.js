// v0.3.36 คิวผี (คนที่ออกจากเกมแล้วค้างในคิว/พิธี) และปุ่มยกเลิกของแอดมิน
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");

const SRC = path.join(__dirname, "..");

function loadServer(opt = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "dorm-g-"));
  const res = path.join(root, "resources", "Portkey_Dormitory");
  fs.mkdirSync(path.join(res, "server"), { recursive: true });
  fs.copyFileSync(path.join(SRC, "package.json"), path.join(res, "package.json"));
  for (const f of fs.readdirSync(path.join(SRC, "server"))) fs.copyFileSync(path.join(SRC, "server", f), path.join(res, "server", f));
  const handlers = { on: {}, onClient: {} };
  const mod = { exports: {} };
  const sixski = { gameMinutes: () => 18 * 60 };
  const ctx = {
    require, module: mod, console: { log() {}, warn() {}, error() {} },
    __dirname: path.join(res, "server"), process, Buffer,
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    Date, Math, JSON, Number, String, Map, Set, Array, Object, RegExp, Error, Promise,
    Events: { on: (n, fn) => { (handlers.on[n] ||= []).push(fn); }, onClient: (n, fn) => { handlers.onClient[n] = fn; } },
    Exports: { get: (r, n) => (r === "sixski-admin" && n === "api" ? sixski : r === "Portkey_Props" ? opt.props || null : null), register() {} },
    Chat: { sendToPlayer() {} }, PlayerManager: { getAll: () => (opt.all ? opt.all() : []) },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(res, "server", "main.js"), "utf8"), ctx);
  for (const fn of handlers.on.resourceStart || []) fn("Portkey_Dormitory");
  const c = (name, p, data) => handlers.onClient[name](p, data == null ? undefined : JSON.stringify(data));
  return { m: mod.exports, handlers, c };
}
function player(id, name) {
  const sent = [];
  return { id, nickname: name, accountId: "acc-" + name, sent, emit(e, d) { sent.push({ e, d: JSON.parse(d) }); }, sendChat() {}, last(e) { const x = sent.filter((s) => s.e === e).at(-1); return x && x.d; } };
}
let ALL = [];
function boot(props) {
  ALL = [];
  const sv = loadServer({ all: () => ALL, props });
  return sv;
}
function join(sv, p) { p.position = { x: 0, y: 0, z: 0 }; ALL.push(p); sv.m._online().add(p); }
function register(sv, p) {
  sv.c("dorm:open", p); sv.c("dorm:start", p);
  for (let i = 0; i < 10; i++) { const q = p.last("dorm:question"); sv.c("dorm:answer", p, { no: q.no, pick: 0 }); }
}
const ghost = (p) => { delete p.nickname; ALL = ALL.filter((x) => x !== p); };

test("คนในคิวออกจากเกมไปโดยไม่มีสัญญาณออก: ล้างออกจากคิว", () => {
  const sv = boot();
  const A = player(1, "anna"), B = player(2, "ben"), C = player(3, "cat");
  for (const p of [A, B, C]) join(sv, p);
  register(sv, A); register(sv, B); register(sv, C);
  assert.equal(sv.m._ceremony().player, A);
  assert.equal(sv.m._queue().length, 2);
  ghost(B);
  sv.m.sweepGhosts();
  assert.equal(JSON.stringify(sv.m._queue().map((x) => x.nickname)), '["cat"]');
});

test("คนที่ถึงคิวกลายเป็นผี (ชื่อหาย เหลือเลขไอดี): ล้างพิธีแล้วคิวถัดไปได้ขึ้น", () => {
  const sv = boot();
  const A = player(20, "anna"), B = player(2, "ben");
  join(sv, A); join(sv, B);
  register(sv, A); register(sv, B);
  assert.equal(sv.m._ceremony().player, A);
  ghost(A);
  sv.m.sweepGhosts();
  assert.equal(sv.m._ceremony().player, B);
});

test("เข้าเกมใหม่ด้วยตัวละครเดิม: ได้คิวเดิมคืน และป้ายคิวเป็นของตัวเอง", () => {
  const sv = boot();
  const A = player(1, "anna"), B = player(2, "ben"), C = player(3, "cat");
  for (const p of [A, B, C]) join(sv, p);
  register(sv, A); register(sv, B); register(sv, C);
  const B2 = player(9, "ben");
  ghost(B); join(sv, B2);
  for (const fn of sv.handlers.on.playerConnect || []) fn(B2);
  sv.m.sweepGhosts();
  assert.equal(sv.m._queue()[0], B2);
  sv.m.syncTags();
  const mine = B2.last("dorm:tags").list.find((t) => t.me);
  assert.ok(mine, "ป้ายของตัวเองต้องติดธง me");
});

test("ถึงคิวแบบ Props: ส่งบ้านให้ Props ได้ (0.3.35 พังตรงนี้ ทำให้พิธีค้าง)", () => {
  const got = [];
  const props = { hatRite: () => ({ id: "r1" }), startRite: (p, o) => { got.push(o.house); return null; }, stopRite() {} };
  const sv = boot(props);
  const A = player(1, "anna");
  join(sv, A); register(sv, A);
  assert.equal(got.length, 1);
  assert.ok(got[0]);
});

test("แอดมินเอาคนที่ Props พาไปนั่งเก้าอี้ออกได้ และสั่ง Props เลิกพิธี", () => {
  const stopped = [];
  const props = { hatRite: () => ({ id: "r1" }), startRite: () => null, stopRite: (p) => stopped.push(p) };
  const sv = boot(props);
  const A = player(1, "anna"), B = player(2, "ben");
  join(sv, A); join(sv, B);
  register(sv, A); register(sv, B);
  assert.equal(sv.m._ceremony().props, true);
  assert.equal(sv.m.leaveQueue(A, true), true);
  assert.deepEqual(stopped, [A]);
  assert.equal(sv.m._ceremony().player, B);
});

test("แอดมินเห็นและยกเลิกคนที่กำลังทำแบบทดสอบ", () => {
  const sv = boot();
  const A = player(1, "anna");
  join(sv, A);
  sv.c("dorm:open", A); sv.c("dorm:start", A);
  const list = sv.m.testingList();
  assert.equal(list.length, 1);
  assert.match(list[0].note, /กำลังทำแบบทดสอบ ข้อ 1\/10/);
  assert.equal(sv.m.cancelTest("anna"), "anna");
  assert.equal(sv.m.testingList().length, 0);
  assert.ok(A.last("dorm:left"));
});

test("แอดมินยกเลิกหัวหน้ากลุ่มในห้องรอ = ยุบกลุ่ม", () => {
  const sv = boot();
  const L = player(1, "anna"), M = player(2, "ben");
  join(sv, L); join(sv, M);
  sv.c("dorm:open", L); sv.c("dorm:group", L);
  sv.c("dorm:ginvite", L, { id: "2" }); sv.c("dorm:ganswer", M, { accept: true });
  assert.equal(sv.m.testingList().length, 2);
  sv.m.cancelTest("anna");
  assert.equal(sv.m.testingList().length, 0);
  assert.ok(M.last("dorm:left"));
});
