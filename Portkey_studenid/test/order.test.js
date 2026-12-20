// เทสลำดับเปิด resource: Portkey_studenid เปิดก่อน sixski-admin (เหมือนตอนเปิดเซิร์ฟ) · node test/order.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
process.env.PKSID_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "pksid-order-"));
process.env.PKSID_BAG_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "pksid-order-bag-"));   // ไม่คัดลอกรูปเข้า Portkey_Bag ของ repo

let timers = [], intervals = new Map(), nextId = 1;
global.setTimeout = (fn) => { timers.push(fn); return 0; };
global.clearTimeout = () => {};
global.setInterval = (fn) => { const id = nextId++; intervals.set(id, fn); return id; };
global.clearInterval = (id) => { intervals.delete(id); };
const flush = () => { for (let i = 0; i < 10 && timers.length; i++) { const t = timers; timers = []; t.forEach((f) => f()); } };
const tick = () => [...intervals.values()].forEach((f) => f());
const logs = [], errors = [];
console.log = (...a) => logs.push(a.join(" ")); console.warn = () => {}; console.error = (...a) => errors.push(a.join(" "));

const handlers = new Map();
global.Events = { on: (n, f) => { if (!handlers.has(n)) handlers.set(n, []); handlers.get(n).push(f); }, onClient() {} };
const fire = (n, ...a) => (handlers.get(n) || []).forEach((f) => f(...a));
global.PlayerManager = { getAll: () => [] };
global.Imports = { get: () => null };
const pages = new Map(), menus = new Map();
const sixski = { registerPerms: () => 1, registerPage: (d) => { pages.set(d.id, d); return true; }, unregisterPage: (id) => pages.delete(id), can: () => false, log() {}, refreshPage() {}, sidOf: (p) => p.id };
const bagApi = { registerItem: () => true, item: () => null, count: () => 0, give: () => ({ ok: true }), closeBag() {}, registerItemMenu: (id, m) => menus.set(id, m), unregisterItemMenu: (id) => menus.delete(id) };
let sortedFn = null;
const dormApi = { houseOf: () => "", onSorted: (n, f) => { sortedFn = f; }, offSorted: () => { sortedFn = null; } };
const up = new Set(["Portkey_Bag"]);   // ตอนแรกมีแค่กระเป๋า
global.Exports = { register() {}, get: (res) => (up.has(res) ? ({ "sixski-admin": sixski, Portkey_Bag: bagApi, Portkey_Dormitory: dormApi })[res] : null) };

const S = require("../server/main.js");
let pass = 0;
const test = (name, fn) => { fn(); pass++; process.stdout.write(`ok - ${name}\n`); };

test("เปิดก่อน sixski-admin และหอพัก: ไม่ขึ้น error · บอกว่ากำลังรอ", () => {
  flush();
  assert.deepStrictEqual(errors, []);
  assert.ok(logs.some((l) => /v\d+\.\d+\.\d+ ready: .*bag ok, dormitory MISSING, admin page MISSING \(waiting/.test(l)), logs.join("\n"));
  assert.strictEqual(S.linkState().retrying, true);
  assert.ok(!pages.has("studenid"));
});
test("ระหว่างรอ ลองซ้ำเงียบๆ", () => {
  for (let i = 0; i < 5; i++) tick();
  assert.deepStrictEqual(errors, []);
  assert.ok(!pages.has("studenid"));
});
test("sixski-admin กับหอพักเปิดแล้ว: เชื่อมเองโดยไม่ต้อง restart", () => {
  up.add("sixski-admin"); up.add("Portkey_Dormitory");
  tick();
  assert.ok(pages.has("studenid"), "หน้าบัตรนักเรียนขึ้นในเมนู Home");
  assert.strictEqual(typeof sortedFn, "function");
  assert.deepStrictEqual(S.linkState(), { adminOk: true, bagOk: true, virtualOk: false, houseHooked: true, retrying: false });
  assert.ok(logs.some((l) => /linked after 12s: bag ok, dormitory ok, admin page ok/.test(l)), logs.join("\n"));
  assert.deepStrictEqual(errors, []);
});
test("sixski-admin ถูกปิดแล้วเปิดใหม่: เชื่อมกลับเอง", () => {
  pages.clear(); up.delete("sixski-admin");
  fire("resourceStop", "sixski-admin");
  assert.strictEqual(S.linkState().retrying, true);
  tick(); assert.ok(!pages.has("studenid"));
  up.add("sixski-admin"); tick();
  assert.ok(pages.has("studenid"));
  assert.strictEqual(S.linkState().retrying, false);
});
test("รอครบ 2 นาทียังไม่มี: ขึ้น error บรรทัดเดียว แล้วหยุดลอง", () => {
  up.delete("Portkey_Dormitory");
  fire("resourceStop", "Portkey_Dormitory");
  for (let i = 0; i < 70; i++) tick();
  assert.strictEqual(errors.length, 1);
  assert.match(errors[0], /still not linked after 120s: .*dormitory MISSING.*restart Portkey_studenid/);
  assert.strictEqual(S.linkState().retrying, false);
});
test("ปิด Portkey_studenid: หยุดลองซ้ำ", () => {
  up.add("Portkey_Dormitory");
  fire("resourceStop", "sixski-admin");
  assert.strictEqual(S.linkState().retrying, true);
  fire("resourceStop", "Portkey_studenid");
  assert.strictEqual(S.linkState().retrying, false);
  assert.strictEqual(intervals.size, 0);
});
process.stdout.write(`\n${pass} tests passed\n`);
