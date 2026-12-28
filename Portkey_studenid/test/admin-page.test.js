// เทสหน้าแอดมิน (จำลองหน้าเมนู sixski-admin): node test/admin-page.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const acts = [], toasts = [], asks = [];
let def = null;
const els = {};
global.setInterval = () => 0;
global.document = { addEventListener() {}, createElement: () => ({}), head: { appendChild() {} }, body: { classList: { toggle() {}, remove() {} } }, getElementById: (id) => els[id] || null };
const sheets = [];
global.window = { SX: { S: { page: "studenid" }, openSheet: (h, fn) => sheets.push([h, fn]), esc: (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), act: (id, t, d) => acts.push([id, t, d]), toast: (m, ok) => toasts.push([m, ok]),
  askText: (t, m, ph, fn) => asks.push(fn), renderAll() {}, registerPage: (id, d) => { assert.strictEqual(id, "studenid"); def = d; } } };
global.setTimeout = () => 0; global.clearTimeout = () => {};
new Function(fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8"))();
assert.ok(def, "registerPage");
assert.match(def.render(), /กำลังโหลด/);
def.data({ list: [{ key: "c1", studentId: "482913", dob: "12 March", nationality: "British", name: "<b>Alice</b>", house: "Gryffindor", year: 1, online: true, given: true, photo: true },
  { key: "c2", name: "Bob", house: "", year: 2, online: false, given: false, photo: false }], settings: { range: 100, autoGive: true, pos: "tr", size: 34 }, sizeMin: 15, sizeMax: 70 });
let html = def.render();
assert.ok(html.includes("&#60;b&#62;Alice") && !html.includes("<b>Alice"), "ชื่อถูก escape");
assert.ok(!/OWL/i.test(html), "ไม่มี OWL POST ในหน้าจัดชั้นปี");
const btn = (data) => ({ target: { closest: (sel) => (sel === "[data-sid]" ? { disabled: false, dataset: data } : null) } });
// ยังไม่เลือกใคร = ไม่มีกล่องแก้ปี
assert.ok(!html.includes('data-sid="lock"'), "กล่องแก้ปีโผล่เฉพาะตอนเลือกคน");
assert.ok(html.indexOf("จำนวนนักเรียนแต่ละปี") < html.indexOf("รายชื่อนักเรียน"));
// ติ๊กคนแรก แล้วตั้งปี 3
def.change({ target: { dataset: { sidPick: "c1" }, checked: true } });
html = def.render();
assert.ok(html.includes('data-sid="lock"') && !html.includes('data-sid="apply"'), "ล็อกไว้ก่อน");
def.click(btn({ sid: "apply" }));
assert.strictEqual(sheets.length, 0, "ล็อกอยู่ = สั่งไม่ได้");
def.click(btn({ sid: "lock" }));
def.click(btn({ sid: "target", v: "3" }));
def.click(btn({ sid: "apply" }));
const [sheetHtml, confirm] = sheets.pop();
assert.ok(/Year 1 → Year 3/.test(sheetHtml) && /ข้าม 2 ชั้น/.test(sheetHtml) && !sheetHtml.includes("<b>Alice"), "ยืนยันเห็นปีเดิม ปีใหม่ และเตือนข้ามชั้น");
assert.strictEqual(acts.length, 0, "ยังไม่ส่งจนกว่าจะยืนยัน");
confirm();
assert.deepStrictEqual(acts.pop(), ["studenid", "setYear", { keys: ["c1"], year: 3 }]);
def.change({ target: { dataset: { sidPick: "c1" }, checked: true } });
assert.ok(!def.render().includes('data-sid="apply"'), "แก้เสร็จแล้วล็อกเอง");
def.click(btn({ sid: "none" }));
// แท็บบัตร / ตั้งค่า
def.click(btn({ sid: "tab", v: "cards" }));
assert.match(def.render(), /บัตรทั้งหมด 2 ใบ/);
assert.ok(!/OWL|undefined/.test(def.render()), "ไม่มี OWL POST ในหน้าบัตรทั้งหมด");
assert.ok(def.render().includes("482913"), "v1.6.0 คอลัมน์ Student ID");
assert.ok(def.render().includes("12 March") && def.render().includes("British"), "v1.9.0 คอลัมน์วันเกิด / เชื้อชาติ");
def.input({ target: { id: "sid-q2", value: "4829", selectionStart: 4, selectionEnd: 4 } });
assert.match(def.render(), /&#60;b&#62;Alice/, "ค้นด้วย Student ID เจอ");
assert.ok(!def.render().includes(">Bob<"), "คนอื่นไม่ขึ้น");
def.input({ target: { id: "sid-q2", value: "", selectionStart: 0, selectionEnd: 0 } });
def.click(btn({ sid: "tab", v: "set" }));
assert.match(def.render(), /ตำแหน่งบัตรบนจอ/);
def.click(btn({ sid: "pos", v: "bl" }));
def.click(btn({ sid: "preview" }));
assert.deepStrictEqual(acts.pop(), ["studenid", "preview", { pos: "bl", size: 34 }]);
els["sid-range"] = { value: "2" }; els["sid-auto"] = { checked: false };
def.click(btn({ sid: "save" }));
assert.deepStrictEqual(acts.pop(), ["studenid", "settings", { range: 200, autoGive: false, pos: "bl", size: 34 }]);
// v1.3.0 รูปบัตรในกระเป๋า 4 บ้าน: เห็นรูปปัจจุบัน · เลือกจากคลังรูป · ใช้รูปเริ่มต้น
assert.match(def.render(), /ไม่พบ Portkey_Bag/);
const H = ["Gryffindor", "Ravenclaw", "Hufflepuff", "Slytherin"];
def.data({ list: [], settings: { range: 100, autoGive: true, pos: "tr", size: 34 }, bag: { ok: true, virtual: true, base: "/Portkey_Bag/ui/",
  houses: H.map((h) => ({ house: h, path: `img/items/studenid-${h.toLowerCase()}.png`, url: `/Portkey_Bag/ui/img/items/studenid-${h.toLowerCase()}.png`, custom: h === "Ravenclaw" })),
  lib: [{ path: "img/items/apple.png", name: "แอปเปิล" }, { path: "img/items/\"x.png", name: "<i>bad</i>" }] } });
html = def.render();
assert.match(html, /รูปบัตรในกระเป๋า/);
assert.strictEqual((html.match(/data-sid="pickH"/g) || []).length, 4);
assert.ok(html.includes("/Portkey_Bag/ui/img/items/studenid-slytherin.png"));
assert.match(html, /ตั้งเอง/);
assert.ok(!html.includes("sid-ims"), "ยังไม่เปิดตัวเลือกรูป");
def.click(btn({ sid: "pickH", v: "Slytherin" }));
html = def.render();
assert.match(html, /เลือกรูปบัตร Slytherin/);
assert.ok(html.includes('src="/Portkey_Bag/ui/img/items/apple.png"'));
assert.ok(!html.includes("<i>bad</i>") && !html.includes('"x.png'), "ชื่อ/พาธรูปถูก escape");
els["sid-q3"] = { value: "แอป", focus() {}, setSelectionRange() {} };
def.input({ target: { id: "sid-q3", value: "แอป" } });
html = def.render();
assert.ok(html.includes("apple.png") && !html.includes("x.png"), "ค้นหารูป");
def.click(btn({ sid: "setImg", v: "img/items/apple.png" }));
assert.deepStrictEqual(acts.pop(), ["studenid", "setBagImage", { house: "Slytherin", path: "img/items/apple.png" }]);
def.click(btn({ sid: "setImg", v: "" }));
assert.deepStrictEqual(acts.pop(), ["studenid", "setBagImage", { house: "Slytherin", path: "" }]);
def.click(btn({ sid: "pickH", v: "Slytherin" }));
assert.ok(!def.render().includes("sid-ims"), "กดอีกครั้ง = ปิด");
def.data({ list: [], settings: { range: 100, autoGive: true, pos: "tr", size: 34 }, bag: { ok: true, virtual: false, houses: [], lib: [] } });
assert.match(def.render(), /ต้องใช้ Portkey_Bag 2\.7\.0/);
// v1.10.0 ตำแหน่ง Student / Prefect · อาจารย์จากสมุด
def.data({ list: [
  { key: "c1", name: "Alice", house: "Gryffindor", year: 3, online: true, given: true, photo: false, studentId: "111111", role: "student", subject: "" },
  { key: "c2", name: "Bob", house: "Slytherin", year: 4, online: false, given: true, photo: false, studentId: "222222", role: "prefect", subject: "" },
  { key: "c3", name: "Snape", house: "", year: 1, online: true, given: true, photo: false, studentId: "", role: "professor", subject: "Potions, <x>" }],
  settings: { range: 100, autoGive: true, pos: "tr", size: 34 }, bag: { ok: false } });
def.click(btn({ sid: "tab", v: "year" }));
html = def.render();
assert.match(html, /รวม 2 คน/, "จัดชั้นปีไม่นับอาจารย์");
assert.ok(!html.includes(">Snape<"), "อาจารย์ไม่อยู่ในหน้าจัดชั้นปี");
assert.ok(html.includes("⭐ Prefect"), "คอลัมน์ตำแหน่ง");
def.change({ target: { dataset: { sidPick: "c1" }, checked: true } });
html = def.render();
assert.ok(html.includes('data-sid="posMany"'), "ปุ่มตั้งตำแหน่งหลายคน");
def.click(btn({ sid: "posMany", v: "prefect" }));
asks.pop()();
assert.deepStrictEqual(acts.pop(), ["studenid", "setPos", { keys: ["c1"], pos: "prefect" }]);
def.click(btn({ sid: "none" }));
def.click(btn({ sid: "posMany", v: "prefect" }));
assert.strictEqual(toasts.pop()[1], false, "ยังไม่เลือกใคร = เตือน");
def.click(btn({ sid: "tab", v: "cards" }));
html = def.render();
assert.ok(html.includes("🎓 Professor") && html.includes("Potions, &#60;x&#62;"), "อาจารย์ + วิชา (escape)");
assert.ok(!html.includes('data-key="c3" data-name="Snape">🪪'), "อาจารย์ไม่มีปุ่มแจกบัตรนักเรียน");
assert.ok(html.includes('data-sid="pos1" data-key="c1"') && html.includes("⭐ เป็น Prefect"));
assert.ok(html.includes('data-sid="pos1" data-key="c2"') && html.includes("เป็น Student"));
assert.ok(!html.includes('data-sid="pos1" data-key="c3"'), "เปลี่ยนตำแหน่งอาจารย์ไม่ได้");
def.click(btn({ sid: "pos1", key: "c2", v: "student", name: "Bob" }));
assert.deepStrictEqual(acts.pop(), ["studenid", "setPos", { keys: ["c2"], pos: "student" }]);
assert.ok(!/undefined/.test(html));
process.stdout.write("admin page: all checks passed\n");
// หน้าบัตร (card.html) ไม่มี OWL POST
{
  const html = fs.readFileSync(path.join(__dirname, "..", "ui", "card.html"), "utf8");
  assert.ok(!/owl/i.test(html), "card.html ไม่มี OWL POST");
  process.stdout.write("card.html: no OWL POST\n");
}
