// เทสหน้าจอ (จำลอง ไม่ต้องเข้าเกม): หน้าแอดมิน 2 หน้า + หน้ากระดาษของผู้เล่น · node test/ui.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const UI = path.join(__dirname, "..", "ui");
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const btn = (attr, data) => ({ target: { closest: (sel) => (sel === `[data-${attr}]` ? { disabled: false, dataset: data } : null) } });

function loadAdmin(file) {
  const acts = [], asks = [], els = {};
  let def = null, id = null;
  const ctx = { CSS: { escape: (s) => s }, document: { getElementById: (k) => els[k] || null, querySelectorAll: () => [], querySelector: () => null },
    window: { SX: { esc, act: (i, t, d) => acts.push(JSON.parse(JSON.stringify([i, t, d]))), askText: (t, m, ph, fn) => asks.push(fn), renderAll() {}, toast() {}, sw: (on, a) => `<button class="sw${on ? " on" : ""}" ${a}></button>`,
      registerPage: (i, d) => { id = i; def = d; } } } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(UI, file), "utf8"), ctx);
  return { acts, asks, els, get def() { return def; }, get id() { return id; }, ctx };
}

test("หน้าลงทะเบียนเรียน: ทุกแท็บวาดได้ ชื่อถูก escape และปุ่มส่งคำสั่งถูก", () => {
  const A = loadAdmin("admin-school.js");
  assert.strictEqual(A.id, "school");
  assert.match(A.def.render(), /กำลังโหลด/);
  A.def.data({ maxYear: 7, open: false, openNow: false, points: [{ id: "p1", name: "<b>โต๊ะ</b>", kind: "desk", npc: "AlbieWeekes", radiusM: 2, subjects: "all", promote: true, on: true, set: true, x: 1, y: 2, z: 3 }],
    subjects: ["คาถา", "ปรุงยา"], curriculum: { 1: ["คาถา"], 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] }, rounds: [{ id: "r1", name: "เทอม 1", start: "2027-01-03T18:00", end: "2027-01-10T23:59", years: [1], active: false }],
    promote: { needAll: true, minSubjects: 1, needApprove: false, onlyOpen: false }, pending: [{ key: "c1", name: "Alice", from: 1, to: 2, house: "Gryffindor" }],
    students: [{ key: "c1", name: "Alice", year: 1, online: true, enrolled: { 1: ["คาถา"] }, wand: "ไม้โอ๊ก" }], npcs: [["AlbieWeekes", "Albie"]], links: { book: false, studenid: true } });
  let h = A.def.render();
  assert.ok(h.includes("&#60;b&#62;โต๊ะ") && !h.includes("<b>โต๊ะ"), "ชื่อจุดถูก escape");
  assert.match(h, /ใช้จุดที่ฉันยืน/);
  A.els["sch-newpt"] = { value: "จุดใหม่" };
  A.def.click(btn("sch", { sch: "addPt" }));
  assert.deepStrictEqual(A.acts.pop(), ["school", "addPoint", { name: "จุดใหม่" }]);
  A.def.click(btn("sch", { sch: "here", id: "p1" }));
  assert.deepStrictEqual(A.acts.pop(), ["school", "pointHere", { id: "p1" }]);
  for (const t of ["cur", "time", "up", "who"]) {
    A.def.click(btn("sch", { sch: "tab", v: t }));
    h = A.def.render();
    assert.ok(!/undefined|NaN/.test(h), `แท็บ ${t} ไม่มีค่าว่าง`);
  }
  A.def.click(btn("sch", { sch: "tab", v: "up" }));
  assert.match(A.def.render(), /ยังไม่เจอสมุดเวทมนตร์/);
  A.def.click(btn("sch", { sch: "ok", key: "c1", v: "1" }));
  assert.deepStrictEqual(A.acts.pop(), ["school", "approve", { key: "c1", ok: true }]);
  A.def.click(btn("sch", { sch: "open" }));
  assert.deepStrictEqual(A.acts.pop(), ["school", "setOpen", { on: true }]);
  A.def.click(btn("sch", { sch: "delRound", id: "r1", name: "เทอม 1" }));
  A.asks.pop()();
  assert.deepStrictEqual(A.acts.pop(), ["school", "delRound", { id: "r1" }]);
});

test("หน้าร้านไม้: ทุกแท็บวาดได้ แก้ไม้แล้วส่งค่าครบ", () => {
  const A = loadAdmin("admin-wand.js");
  assert.strictEqual(A.id, "wand");
  A.def.data({ shop: { name: "Ollivanders", kind: "npc", npc: "GerboldOllivander", radiusM: 2, on: true, set: false }, wands: [{ id: "w1", wood: "โอ๊ก", core: "ขนหางยูนิคอร์น", len: 11, flex: "", price: 7, cur: "g", image: "" }],
    rule: { mode: "buy", randomPrice: 7, randomCur: "g", needForSorting: true, needForEnroll: false }, cores: ["ขนหางยูนิคอร์น", "ขนนกฟีนิกซ์"], npcs: [["GerboldOllivander", "Ollivander"]],
    base: "/Portkey_Bag/ui/", lib: [{ path: "img/items/w.png", name: "w" }], owners: [{ key: "c1", name: "<i>A</i>", wand: "ไม้โอ๊ก" }], links: { bag: true, dorm: false }, sName: "ซิกเกิ้ล", gName: "เกลเลียน" });
  let h = A.def.render();
  assert.match(h, /ยังไม่ได้ตั้ง/);
  A.def.click(btn("wd", { wd: "here" }));
  assert.deepStrictEqual(A.acts.pop(), ["wand", "shopHere", {}]);
  A.def.click(btn("wd", { wd: "tab", v: "list" }));
  A.def.click(btn("wd", { wd: "sel", v: "w1" }));
  h = A.def.render();
  assert.match(h, /แก้ไขไม้/);
  Object.assign(A.els, { "wd-wood": { value: "ยู" }, "wd-core": { value: "ขนนกฟีนิกซ์" }, "wd-len": { value: "12" }, "wd-flex": { value: "แข็ง" }, "wd-price": { value: "9" }, "wd-cur": { value: "s" }, "wd-img": { value: "img/items/w.png" } });
  A.def.click(btn("wd", { wd: "save", v: "w1" }));
  assert.deepStrictEqual(A.acts.pop(), ["wand", "saveWand", { id: "w1", wood: "ยู", core: "ขนนกฟีนิกซ์", len: 12, flex: "แข็ง", price: 9, cur: "s", image: "img/items/w.png" }]);
  for (const t of ["rule", "own"]) { A.def.click(btn("wd", { wd: "tab", v: t })); h = A.def.render(); assert.ok(!/undefined|NaN/.test(h)); }
  assert.ok(h.includes("&#60;i&#62;A") && !h.includes("<i>A"), "ชื่อเจ้าของไม้ถูก escape");
  A.def.click(btn("wd", { wd: "tab", v: "rule" }));
  assert.match(A.def.render(), /Portkey_Dormitory 0\.3\.42/);
});

test("หน้ากระดาษผู้เล่น: กระดาษเก่า + ขนนก · ลงทะเบียน / เลื่อนชั้น / ซื้อไม้ ส่งคำสั่งถูก", () => {
  const html = fs.readFileSync(path.join(UI, "panel.html"), "utf8");
  assert.match(html, /img\/parchment\.webp/);
  assert.match(html, /img\/quill\.png/);
  assert.ok(fs.existsSync(path.join(UI, "img", "parchment.webp")) && fs.existsSync(path.join(UI, "img", "quill.png")));
  const script = html.split("<script>")[1].split("</script>")[0];
  const L = {}, sent = [], pn = { innerHTML: "" };
  const ctx = { callEvent: (n, p) => sent.push([n, JSON.parse(p)]), setTimeout: () => 0,
    window: { addEventListener: (n, f) => { L[n] = f; } },
    document: { getElementById: (id) => (id === "pn" ? pn : { style: {} }), addEventListener: (n, f) => { L["doc:" + n] = f; } } };
  vm.createContext(ctx);
  vm.runInContext(script, ctx);
  assert.deepStrictEqual(sent.shift(), ["sc:ready", {}]);
  const fire = (n, d) => L[n]({ detail: JSON.stringify(d) });
  fire("sc:data", { mode: "reg", point: "<script>", name: "Alice", year: 1, yearText: "Year 1", open: true, next: "", closes: "", needWand: "",
    subjects: [{ name: "คาถา", enrolled: true, finished: false }, { name: "ปรุงยา", enrolled: false }], others: [], promote: { ok: false, msg: "ยังเรียนไม่จบ: ปรุงยา", approve: false, to: "Year 2" } });
  assert.ok(!pn.innerHTML.includes("<script>") && pn.innerHTML.includes("&#60;script&#62;"));
  assert.match(pn.innerHTML, /ลงแล้ว ✓/);
  assert.match(pn.innerHTML, /ถอนไม่ได้/);
  assert.match(pn.innerHTML, /data-op="promote" disabled/);
  const click = (op, v) => L["doc:click"]({ target: { closest: () => ({ disabled: false, dataset: { op, v } }) } });
  click("enroll", "ปรุงยา");
  assert.deepStrictEqual(sent.pop(), ["sc:act", { op: "enroll", subject: "ปรุงยา" }]);
  fire("sc:data", { mode: "wand", shop: "Ollivanders", have: "", rule: "buy", random: { price: 7, cur: "เกลเลียน" }, wands: [{ id: "w1", text: "ไม้โอ๊ก", price: 7, cur: "เกลเลียน" }], money: 5, galleon: 10, sName: "ซิกเกิ้ล", gName: "เกลเลียน" });
  assert.match(pn.innerHTML, /เลือกไม้กายสิทธิ์/);
  click("buy", "w1");
  assert.deepStrictEqual(sent.pop(), ["sc:act", { op: "buy", id: "w1" }]);
  fire("sc:msg", { msg: "ได้ไม้แล้ว", ok: true });
  assert.match(pn.innerHTML, /ได้ไม้แล้ว/);
  L["doc:keydown"]({ key: "Escape" });
  assert.deepStrictEqual(sent.pop(), ["sc:close", {}]);
});

test("ป้าย F: โชว์ตอนมีชื่อจุด ซ่อนตอนว่าง", () => {
  const html = fs.readFileSync(path.join(UI, "prompt.html"), "utf8");
  const script = html.split("<script>")[1].split("</script>")[0];
  const L = {}, el = { p: { classList: { on: false, toggle(c, v) { this.on = v; } } }, k: {}, t: {} };
  const ctx = { callEvent() {}, window: { addEventListener: (n, f) => { L[n] = f; } }, document: { getElementById: (id) => el[id] } };
  vm.createContext(ctx); vm.runInContext(script, ctx);
  L["pr:state"]({ detail: JSON.stringify({ key: "f", label: "ลงทะเบียนเรียน" }) });
  assert.strictEqual(el.p.classList.on, true); assert.strictEqual(el.k.textContent, "F"); assert.strictEqual(el.t.textContent, "ลงทะเบียนเรียน");
  L["pr:state"]({ detail: JSON.stringify({ label: "" }) });
  assert.strictEqual(el.p.classList.on, false);
});

test("ฝั่งผู้เล่น (client): กด F ใกล้จุด = ขอเปิดหน้า · ไกล = ไม่ส่ง", () => {
  const ev = {}, srv = [], ticks = [];
  let pos = { x: 0, y: 0, z: 0 }, fKey = null;
  const ctx = { console: { warn() {} }, setInterval: (f) => ticks.push(f), JSON, Math, Number, String, Array, Date,
    Events: { on: (n, f) => { ev[n] = f; }, emit() {}, emitServer: (n, d) => srv.push(JSON.parse(JSON.stringify([n, d]))) },
    Web: { createView: () => 1, on() {}, emit() {}, focusView() {}, destroyView() {} }, LocalPlayer: { getPosition: () => pos }, Key: { bind: (k, s, f) => { if (k === "f") fKey = f; } }, Game: { notify() {} } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8"), ctx);
  ev["pkschool:spots"](JSON.stringify({ spots: [{ id: "p1", x: 1000, y: 0, z: 0, r: 200, label: "ลงทะเบียนเรียน" }] }));
  ticks.forEach((f) => f()); fKey();
  assert.strictEqual(srv.length, 0, "ไกลจุด ไม่ส่ง");
  pos = { x: 950, y: 0, z: 0 };
  ticks.forEach((f) => f()); fKey();
  assert.deepStrictEqual(srv.pop(), ["pkschool:use", { id: "p1" }]);
});

console.info(`\n${pass} tests passed`);
