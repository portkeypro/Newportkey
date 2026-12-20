// เทสฝั่งผู้เล่น: node test/client.test.js
"use strict";
const assert = require("node:assert"), vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
const on = new Map(), webOn = new Map(), toWeb = [], toSrv = [], local = []; let created = 0, destroyed = 0;
const ctx = {
  console, JSON, setTimeout: (f) => f(),
  Events: { on: (n, f) => on.set(n, f), emitServer: (n, d) => toSrv.push([n, JSON.parse(d)]), emit: (n, v) => local.push([n, v]) },
  Web: { createView: () => { created++; return 5; }, on: (id, n, f) => webOn.set(n, f), emit: (id, n, d) => toWeb.push([n, d]), focusView() {}, destroyView: () => { destroyed++; } },
  Game: { notify: (t) => local.push(["notify", t]) },
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8"), ctx);
let pass = 0; const test = (n, f) => { f(); pass++; console.log("ok -", n); };
test("ข้อความตอนไม่ได้เปิดสมุด = แจ้งเตือนในเกม", () => { on.get("pkbook:msg")(JSON.stringify({ msg: "hi" })); assert.deepStrictEqual(local.pop(), ["notify", "hi"]); });
test("เปิดสมุด: สร้างหน้า รอหน้าพร้อมแล้วค่อยส่งข้อมูล · บอกระบบอื่นว่าเปิด UI อยู่", () => {
  on.get("pkbook:open")(JSON.stringify({ name: "A" }));
  assert.strictEqual(created, 1); assert.strictEqual(toWeb.length, 0);
  webOn.get("book:ready")();
  assert.deepStrictEqual(toWeb[0], ["book:open", { name: "A" }]);
  assert.ok(local.some(([n, v]) => n === "portkey:uiOpen" && v === true));
  on.get("pkbook:open")(JSON.stringify({ name: "B" }));
  assert.strictEqual(created, 1, "เปิดซ้ำไม่สร้างหน้าใหม่");
});
test("ปุ่มในสมุดส่งไปเซิร์ฟเป็น JSON · คำสั่งแปลกไม่ส่ง", () => {
  webOn.get("book:act")(JSON.stringify({ op: "give", qid: "q1", lesson: "ปรุงยา|1" }));
  webOn.get("book:act")(JSON.stringify({ op: "hack" }));
  assert.deepStrictEqual(toSrv, [["pkbook:act", { op: "give", qid: "q1", lesson: "ปรุงยา|1" }]]);
});
test("ปิดสมุด: ปิดหน้า · บอกเซิร์ฟ · ปลด UI", () => {
  webOn.get("book:act")({ op: "close" });
  assert.strictEqual(destroyed, 1);
  assert.deepStrictEqual(toSrv.pop(), ["pkbook:act", { op: "close" }]);
  assert.deepStrictEqual(local.pop(), ["portkey:uiOpen", false]);
});
console.log(`\n${pass} passed`);
