// เทสหน้าแอดมิน "ไมค์" (จำลองหน้าเมนู sixski-admin): node test/admin-page.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const acts = [], toasts = [], asks = [];
let def = null;
const els = {};
global.document = { createElement: () => ({}), head: { appendChild() {} }, getElementById: (id) => els[id] || null };
global.window = { SX: { esc: (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), act: (id, t, d) => acts.push([id, t, d]), toast: (m, ok) => toasts.push([m, ok]),
  askText: (t, m, ph, fn) => asks.push([m, fn]), renderAll() {}, registerPage: (id, d) => { assert.strictEqual(id, "mic"); def = d; } } };
new Function(fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8"))();
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }
const btn = (data) => ({ target: { closest: (sel) => (sel === "[data-mic]" ? { disabled: false, dataset: data } : null) } });

test("ลงหน้าแล้ว ยังไม่มีข้อมูล = กำลังโหลด", () => { assert.ok(def); assert.match(def.render(), /กำลังโหลด/); });
const D = { ranges: { whisper: 1.5, normal: 15, shout: 40 }, defaults: { whisper: 1.5, normal: 15, shout: 40 },
  limits: { whisper: [0.5, 10], normal: [5, 60], shout: [10, 120] }, voice: true,
  online: [{ key: "c1", sid: 3, name: "<b>Hermione</b>", tier: 1, muted: false, talking: true, loaded: true },
    { key: "c2", sid: 12, name: "Ron", tier: 2, muted: true, talking: false, loaded: true },
    { key: "", sid: 7, name: "Luna", tier: 0, muted: false, talking: false, loaded: false }],
  offMuted: [{ key: "c9", name: "Draco", mutedBy: "Ada" }] };
test("แสดงระยะ 3 โหมด + รายชื่อ + ชื่อถูก escape", () => {
  def.data(D);
  const h = def.render();
  assert.match(h, /id="mic-whisper" min="0.5" max="10" step="0.5" value="1.5"/);
  assert.match(h, /15 ม\./); assert.match(h, /40 ม\./);
  assert.ok(h.includes("&#60;b&#62;Hermione") && !h.includes("<b>Hermione"));
  assert.match(h, /mic-dot on/);
  assert.match(h, /🔇 ถูกใบ้/);
  assert.match(h, /กำลังโหลดตัวละคร/);
  assert.match(h, /ใบ้ไว้ \(ออฟไลน์อยู่\) 1 คน/);
});
test("บันทึกระยะจากแถบเลื่อน", () => {
  els["mic-whisper"] = { value: "2" }; els["mic-normal"] = { value: "20" }; els["mic-shout"] = { value: "50" };
  def.input({ target: { id: "mic-normal", value: "20" } });
  def.click(btn({ mic: "save" }));
  assert.deepStrictEqual(acts.pop(), ["mic", "ranges", { whisper: 2, normal: 20, shout: 50 }]);
});
test("ระยะไม่เรียง ไม่ส่ง", () => {
  els["mic-whisper"] = { value: "9" }; els["mic-normal"] = { value: "5" };
  def.click(btn({ mic: "save" }));
  assert.strictEqual(toasts.pop()[1], false);
  assert.strictEqual(acts.length, 0);
});
test("ใบ้ต้องยืนยันก่อน · เลิกใบ้กดได้เลย · คืนค่าเริ่มต้นต้องยืนยัน", () => {
  def.click(btn({ mic: "mute", key: "c1", on: "1", name: "Hermione" }));
  assert.strictEqual(acts.length, 0);
  asks.pop()[1]();
  assert.deepStrictEqual(acts.pop(), ["mic", "mute", { key: "c1", on: true }]);
  def.click(btn({ mic: "mute", key: "c9", on: "0", name: "Draco" }));
  assert.deepStrictEqual(acts.pop(), ["mic", "mute", { key: "c9", on: false }]);
  def.click(btn({ mic: "reset" }));
  asks.pop()[1]();
  assert.deepStrictEqual(acts.pop(), ["mic", "reset", {}]);
});
test("ปุ่มที่ไม่ใช่ของหน้านี้ไม่ยุ่ง", () => {
  assert.strictEqual(def.click({ target: { closest: () => null } }), false);
  assert.strictEqual(def.input({ target: { id: "other" } }), false);
});
console.info(`\n${pass} passed`);
