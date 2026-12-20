// v0.3.42 เงื่อนไขก่อนลงทะเบียนคัดสรรจาก resource อื่น (เช่น Portkey_School: ต้องมีไม้กายสิทธิ์ก่อน)
// รัน: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SERVER = path.join(__dirname, "..", "server", "main.js");
function load() {
  const handlers = { on: {}, onClient: {} }, chats = [], reg = {};
  const ctx = {
    require, console: { log() {}, warn() {}, error() {} }, __dirname: path.join(__dirname, "..", "server"), process, Buffer,
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    Date, Math, JSON, Number, String, Map, Set, Array, Object, RegExp, Error, Promise,
    Events: { on: (n, fn) => { (handlers.on[n] ||= []).push(fn); }, onClient: (n, fn) => { handlers.onClient[n] = fn; }, emit() {}, emitServer() {} },
    Exports: { get: (res, name) => (res === "sixski-admin" && name === "api" ? { gameMinutes: () => 18 * 60 } : null), register: (n, v) => { reg[n] = v; } },
    Chat: { sendToPlayer: (p, text) => chats.push(text) }, PlayerManager: { getAll: () => [] },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(SERVER, "utf8"), ctx, { filename: SERVER });
  for (const fn of handlers.on.resourceStart || []) fn("Portkey_Dormitory");
  return { handlers, chats, api: reg.api };
}
const mk = (id) => { const sent = []; return { id, nickname: "Wandless Kid", accountId: "acc-w", sent, emit(e, d) { sent.push(e); }, sendChat() {} }; };

test("มีเงื่อนไขที่ไม่ผ่าน: ไม่เปิดหน้าลงทะเบียน และบอกเหตุผลในแชท", () => {
  const sv = load();
  assert.equal(typeof sv.api.addGate, "function");
  let hasWand = false;
  sv.api.addGate("Portkey_School", () => (hasWand ? "" : "ต้องมีไม้กายสิทธิ์ก่อนเข้าพิธีคัดสรร"));
  const p = mk(1);
  sv.handlers.onClient["dorm:open"](p);
  assert.ok(!p.sent.includes("dorm:register"), "ยังไม่มีไม้ ไม่ควรเปิดหน้า");
  assert.ok(sv.chats.some((t) => t.includes("ต้องมีไม้กายสิทธิ์")));
  hasWand = true;
  sv.handlers.onClient["dorm:open"](p);
  assert.ok(p.sent.includes("dorm:register"), "มีไม้แล้วเปิดหน้าได้");
});
test("เงื่อนไขพัง (throw) ไม่ทำให้ลงทะเบียนพัง · removeGate เอาออกได้", () => {
  const sv = load();
  sv.api.addGate("bad", () => { throw new Error("boom"); });
  const p = mk(2);
  sv.handlers.onClient["dorm:open"](p);
  assert.ok(p.sent.includes("dorm:register"));
  sv.api.addGate("block", () => "ปิด");
  sv.api.removeGate("block");
  const q = mk(3);
  sv.handlers.onClient["dorm:open"](q);
  assert.ok(q.sent.includes("dorm:register"));
});
