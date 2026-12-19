// v0.3.39 ประกาศบ้าน: ม้วนกระดาษสำหรับตัวเอง ริบบิ้นสำหรับคนอื่น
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

test("ประกาศบ้าน: คนที่ได้บ้านเห็นม้วนกระดาษ · คนอื่นเห็นริบบิ้น · ตัวเองไม่เห็นริบบิ้น", () => {
  const sv = boot();
  const A = player(1, "anna"), B = player(2, "ben"), C = player(3, "cat");
  for (const p of [A, B, C]) join(sv, p);
  sv.m.publishHouse(A, { result: { house: "Gryffindor", scores: { Gryffindor: 3, Slytherin: 0, Ravenclaw: 0, Hufflepuff: 0 }, traits: {}, top: [], tied: false, rule: "t", answers: [] } });
  const mine = A.sent.filter((s) => s.e === "dorm:announce");
  assert.equal(mine.length, 1);
  assert.equal(mine[0].d.mine, true);
  assert.equal(mine[0].d.ribbon, undefined);
  for (const o of [B, C]) {
    const a = o.sent.filter((s) => s.e === "dorm:announce");
    assert.equal(a.length, 1);
    assert.equal(a[0].d.ribbon, true);
    assert.equal(a[0].d.mine, undefined);
    assert.equal(a[0].d.name, "anna");
    assert.equal(a[0].d.house, "Gryffindor");
    assert.equal(a[0].d.holdSec, 4);
  }
});
