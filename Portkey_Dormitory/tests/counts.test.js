// v0.4.3 houseCounts(): นักเรียนที่คัดสรรแล้วต่อบ้าน (Portkey_Status ใช้) · รัน: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), path = require("path"), vm = require("vm");
const SERVER = path.join(__dirname, "..", "server", "main.js");
test("นับต่อบ้าน ข้ามคนที่ยังไม่มีบ้านหรือข้อมูลเสีย", () => {
  const reg = {};
  const ctx = {
    require, console: { log() {}, warn() {}, error() {} }, __dirname: path.dirname(SERVER), process, Buffer,
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    Events: { on() {}, onClient() {}, emit() {} }, Exports: { get: () => null, register: (n, v) => { reg[n] = v; } },
    Chat: { sendToPlayer() {} }, PlayerManager: { getAll: () => [] },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(SERVER, "utf8"), ctx, { filename: SERVER });
  vm.runInContext(`for (const k of Object.keys(records)) delete records[k];
    Object.assign(records, { a: { house: "Slytherin" }, b: { house: "Slytherin" }, c: { house: "Gryffindor" }, d: { house: "" }, e: null, f: { house: "constructor" } });`, ctx);
  assert.deepEqual({ ...reg.api.houseCounts() }, { Gryffindor: 1, Slytherin: 2, Ravenclaw: 0, Hufflepuff: 0 });
});
