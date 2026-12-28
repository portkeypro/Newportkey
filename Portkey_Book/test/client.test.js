// เทสฝั่งผู้เล่น: node test/client.test.js
"use strict";
const assert = require("node:assert"), vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
const on = new Map(), webOn = new Map(), toWeb = [], toSrv = [], local = []; let created = 0, destroyed = 0, later = null, every = null; const keys = new Map();
const ctx = {
  console, JSON, setTimeout: (f, ms) => { if (ms === 8000) { later = f; return 1; } return f(); }, clearTimeout: () => { later = null; }, setInterval: (f) => { every = f; return 1; }, clearInterval: () => { every = null; },
  Key: { bind: (k, how, f) => keys.set(`${k} ${how}`, f) },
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
test("v1.4.0 การ์ดดวล: F พร้อม · Backspace ไม่พร้อม · พิมพ์แชทอยู่ไม่นับ", () => {
  const n = toSrv.length, duel = (d) => on.get("pkbook:duel")(JSON.stringify(d)), f = keys.get("f down"); f(); assert.strictEqual(toSrv.length, n, "ไม่มีการ์ด = F ไม่ทำอะไร");
  duel({ op: "ask", vs: "Ron" }); webOn.get("duel:ready")(); assert.strictEqual(toWeb.at(-1)[0], "duel:state"); assert.deepStrictEqual(local.at(-1), ["portkey:uiOpen", true]);
  on.get("portkey:chatOpen")(true); f(); assert.strictEqual(toSrv.length, n); on.get("portkey:chatOpen")(false);
  f(); keys.get("backspace down")(); assert.deepStrictEqual(toSrv.slice(n).map((x) => x[1].ev), ["ready", "no"]);
  duel({ op: "count", n: 3 }); assert.deepStrictEqual(local.at(-1), ["portkey:uiOpen", false]);
});
test("v1.4.0 ลำแสงชนกัน: นับการกด F ทีละครั้ง กดค้างไม่นับ · จบแล้วปิดการ์ดเอง", () => {
  const duel = (d) => on.get("pkbook:duel")(JSON.stringify(d)), f = keys.get("f down"), up = keys.get("f up"); duel({ op: "link", on: false }); f(); assert.ok(!every); up();
  duel({ op: "link", on: true, ratio: 0.5 }); f(); f(); f(); up(); f(); up(); every(); assert.deepStrictEqual(toSrv.pop(), ["pkbook:duel", { ev: "mash", n: 2 }]);
  duel({ op: "end", win: true }); assert.ok(!every); const d = destroyed; later(); assert.strictEqual(destroyed, d + 1);
});
console.log(`\n${pass} passed`);
