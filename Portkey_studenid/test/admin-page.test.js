// เทสหน้าแอดมิน (จำลองหน้าเมนู sixski-admin): node test/admin-page.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const acts = [], toasts = [], asks = [];
let def = null;
const els = {};
global.document = { createElement: () => ({}), head: { appendChild() {} }, body: { classList: { toggle() {}, remove() {} } }, getElementById: (id) => els[id] || null };
global.window = { SX: { esc: (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), act: (id, t, d) => acts.push([id, t, d]), toast: (m, ok) => toasts.push([m, ok]),
  askText: (t, m, ph, fn) => asks.push(fn), renderAll() {}, registerPage: (id, d) => { assert.strictEqual(id, "studenid"); def = d; } } };
global.setTimeout = () => 0; global.clearTimeout = () => {};
new Function(fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8"))();
assert.ok(def, "registerPage");
assert.match(def.render(), /กำลังโหลด/);
def.data({ list: [{ key: "c1", name: "<b>Alice</b>", house: "Gryffindor", year: 1, online: true, given: true, photo: true },
  { key: "c2", name: "Bob", house: "", year: 2, online: false, given: false, photo: false }], settings: { range: 100, autoGive: true, pos: "tr", size: 34 }, sizeMin: 15, sizeMax: 70 });
let html = def.render();
assert.ok(html.includes("&#60;b&#62;Alice") && !html.includes("<b>Alice"), "ชื่อถูก escape");
assert.ok(!/OWL/i.test(html), "ไม่มี OWL POST ในหน้าจัดชั้นปี");
const btn = (data) => ({ target: { closest: (sel) => (sel === "[data-sid]" ? { disabled: false, dataset: data } : null) } });
// ยังไม่เลือกใคร
def.click(btn({ sid: "apply" }));
assert.strictEqual(toasts.pop()[1], false);
// ติ๊กคนแรก แล้วตั้งปี 3
def.change({ target: { dataset: { sidPick: "c1" }, checked: true } });
def.click(btn({ sid: "target", v: "3" }));
def.click(btn({ sid: "apply" }));
asks.pop()();
assert.deepStrictEqual(acts.pop(), ["studenid", "setYear", { keys: ["c1"], year: 3 }]);
// แท็บบัตร / ตั้งค่า
def.click(btn({ sid: "tab", v: "cards" }));
assert.match(def.render(), /บัตรทั้งหมด 2 ใบ/);
assert.ok(!/OWL|undefined/.test(def.render()), "ไม่มี OWL POST ในหน้าบัตรทั้งหมด");
def.click(btn({ sid: "tab", v: "set" }));
assert.match(def.render(), /ตำแหน่งบัตรบนจอ/);
def.click(btn({ sid: "pos", v: "bl" }));
def.click(btn({ sid: "preview" }));
assert.deepStrictEqual(acts.pop(), ["studenid", "preview", { pos: "bl", size: 34 }]);
els["sid-range"] = { value: "2" }; els["sid-auto"] = { checked: false };
def.click(btn({ sid: "save" }));
assert.deepStrictEqual(acts.pop(), ["studenid", "settings", { range: 200, autoGive: false, pos: "bl", size: 34 }]);
process.stdout.write("admin page: all checks passed\n");
// หน้าบัตร (card.html) ไม่มี OWL POST
{
  const html = fs.readFileSync(path.join(__dirname, "..", "ui", "card.html"), "utf8");
  assert.ok(!/owl/i.test(html), "card.html ไม่มี OWL POST");
  process.stdout.write("card.html: no OWL POST\n");
}
