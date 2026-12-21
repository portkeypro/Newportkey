// เทสหน้าไอคอนไมค์ (ui/mic.html) ด้วย DOM จำลอง: node test/ui.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "ui", "mic.html"), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const els = {};
for (const id of ["mic", "top", "sub", "toast"]) els[id] = { id, className: "", textContent: "", innerHTML: "" };
const listeners = new Map(), called = [];
const target = { addEventListener: (n, h) => { if (!listeners.has(n)) listeners.set(n, []); listeners.get(n).push(h); } };
global.window = target;
global.document = { getElementById: (id) => els[id] || null, addEventListener: target.addEventListener };
global.callEvent = (n, p) => called.push([n, p]);
global.setTimeout = (fn) => { fn.later = true; return 1; };
global.clearTimeout = () => {};
new Function(script)();
const emit = (n, d) => { const e = { detail: JSON.stringify(d) }; (listeners.get(n) || []).forEach((h) => h(e)); };
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }

test("โหลดแล้วบอก client ว่าพร้อม", () => { assert.deepStrictEqual(called[0], ["m:ready", null]); });
test("ปกติ 15 ม. + ป้าย PgUp เปลี่ยนระยะ (ไม่ซ้ำ event ที่ส่งมาทั้ง window และ document)", () => {
  emit("m:state", { tier: 1, meters: 15, talking: false, muted: false, noMic: false, key: "PgUp", hidden: false });
  assert.strictEqual(els.top.textContent, "ปกติ · 15 ม.");
  assert.strictEqual(els.sub.innerHTML, "<kbd>PgUp</kbd> เปลี่ยนระยะ");
  assert.strictEqual(els.mic.className, "out t1 on");
});
test("กระซิบ 1.5 ม. กำลังพูด", () => {
  emit("m:state", { tier: 0, meters: 1.5, talking: true, muted: false, noMic: false, key: "PgUp", hidden: false });
  assert.strictEqual(els.top.textContent, "กระซิบ · 1.5 ม.");
  assert.strictEqual(els.mic.className, "out t0 on talk");
});
test("ถูกใบ้ / ไม่มีไมค์ / ซ่อน", () => {
  emit("m:state", { tier: 2, meters: 40, talking: false, muted: true, noMic: false, key: "PgUp", hidden: false });
  assert.strictEqual(els.top.textContent, "ถูกใบ้"); assert.match(els.mic.className, / off$/);
  emit("m:state", { tier: 2, meters: 40, talking: false, muted: false, noMic: true, key: "PgUp", hidden: true });
  assert.strictEqual(els.top.textContent, "ไม่มีไมค์"); assert.strictEqual(els.mic.className, "out t2 off");
});
test("ชื่อปุ่มถูก escape", () => {
  emit("m:state", { tier: 1, meters: 15, key: "<b>", hidden: false });
  assert.strictEqual(els.sub.innerHTML, "<kbd>&#60;b&#62;</kbd> เปลี่ยนระยะ");
});
test("ป้ายเด้งตอนเปลี่ยนระยะ", () => {
  emit("m:toast", { tier: 2, meters: 40 });
  assert.strictEqual(els.toast.textContent, "ระยะเสียง: ตะโกน 40 ม.");
  assert.strictEqual(els.toast.className, "out show");
});
test("ฟอนต์ไทยอยู่ในโฟลเดอร์ ui", () => {
  for (const f of ["sarabun-600-thai.woff2", "sarabun-600-latin.woff2"]) assert.ok(fs.existsSync(path.join(__dirname, "..", "ui", "fonts", f)));
});
assert.ok(!called.some((c) => c[0] === "m:error"), JSON.stringify(called));
console.info(`\n${pass} passed`);
