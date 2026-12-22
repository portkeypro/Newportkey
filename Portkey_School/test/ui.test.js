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

const PARTS = { styles: [{ key: "notched", name: "Notched", price: 7, on: true, colors: [{ code: "T001_M01", name: "Warm <Brown>", hex: "#7a4a2c" }, { code: "T001_M02", name: "Light", hex: "#b98a55" }] }],
  handles: [{ key: "shell", name: "Shell", price: 0, on: true, colors: [{ code: "H001_M01", name: "Grey", hex: "#85868a" }] }, { key: "avian", name: "Avian", price: 3, on: true, colors: [{ code: "H014_M01", name: "Brown", hex: "#6b4428" }] }] };

test("หน้าแอดมินร้านไม้: ทุกแท็บวาดได้ แก้ทรง/ด้าม ลองถือ แจกสกิน ส่งค่าครบ", () => {
  const A = loadAdmin("admin-wand.js");
  assert.strictEqual(A.id, "wand");
  A.def.data({ shop: { name: "Ollivanders", kind: "npc", npc: "GerboldOllivander", radiusM: 2, on: true, set: false }, ...PARTS, rule: { mode: "buy", cur: "g", needForSorting: true, needForEnroll: false },
    npcs: [["GerboldOllivander", "Ollivander"]], ids: ["Wand_A", "Wand_B"], owners: [{ key: "c1", name: "<i>A</i>", wand: "ไม้โอ๊ก", look: "Notched", skin: true }], online: [{ key: "c1", name: "A" }], links: { bag: true, dorm: false }, sName: "ซิกเกิ้ล", gName: "เกลเลียน" });
  const click = (d) => A.def.click(btn("wd", d)), val = (o) => { for (const [k, v] of Object.entries(o)) A.els[k] = typeof v === "boolean" ? { checked: v } : { value: v }; };
  assert.match(A.def.render(), /ยังไม่ได้ตั้ง/);
  click({ wd: "here" }); assert.deepStrictEqual(A.acts.pop(), ["wand", "shopHere", {}]);
  for (const t of ["styles", "handles", "rule", "own", "ids"]) { click({ wd: "tab", v: t }); const h = A.def.render(); assert.ok(!/undefined|NaN|\[object/.test(h), t); }
  click({ wd: "tab", v: "own" });
  let h = A.def.render();
  assert.ok(h.includes("&#60;i&#62;A") && !h.includes("<i>A"));
  val({ "wd-g-key": "c1", "wd-g-style": "T001_M01", "wd-g-handle": "H014_M01" });
  click({ wd: "give" }); assert.deepStrictEqual(A.acts.pop(), ["wand", "giveSkin", { key: "c1", style: "T001_M01", handle: "H014_M01" }]);
  click({ wd: "tab", v: "handles" }); click({ wd: "sel", v: "avian" });
  h = A.def.render(); assert.match(h, /แก้ไขด้าม/);
  val({ "wd-p-name": "Avian", "wd-p-price": "4", "wd-p-on": true, "wd-c-name-0": "Brown", "wd-c-code-0": " H013_M01 ", "wd-c-hex-0": "#6b4428", "wd-c-name-1": "", "wd-c-code-1": "", "wd-c-hex-1": "#6b4428" });
  click({ wd: "try", i: "0" }); assert.deepStrictEqual(A.acts.pop(), ["wand", "tryRow", { row: "T001_M01_H013_M01" }]);
  click({ wd: "save", v: "avian" });
  assert.deepStrictEqual(A.acts.pop(), ["wand", "savePart", { kind: "handles", key: "avian", name: "Avian", price: 4, on: true, colors: [{ code: "H013_M01", name: "Brown", hex: "#6b4428" }] }]);
  click({ wd: "del", v: "avian" }); A.asks.pop()(); assert.deepStrictEqual(A.acts.pop(), ["wand", "delPart", { kind: "handles", key: "avian" }]);
});

test("หน้าร้านแบบใหม่ของผู้เล่น: เลือกทรง สี ด้าม ชนิดไม้ แล้วซื้อ ส่งค่าครบ", () => {
  const html = fs.readFileSync(path.join(UI, "wand-shop.html"), "utf8");
  for (const [, f] of [...html.matchAll(/url\("([^"]+)"\)/g), ...html.matchAll(/src="(img\/[^"$]+)"/g)]) assert.ok(fs.existsSync(path.join(UI, f)), f);
  const L = {}, sent = [], app = { innerHTML: "", querySelector: () => null, querySelectorAll: () => [] };
  const ctx = { callEvent: (n, p) => sent.push([n, JSON.parse(p)]), setTimeout: () => 0, window: { addEventListener: (n, f) => { L[n] = f; } },
    document: { body: { classList: { toggle() {} } }, getElementById: (id) => (id === "app" ? app : null), addEventListener: (n, f) => { L["doc:" + n] = f; } } };
  vm.createContext(ctx); vm.runInContext(html.split("<script>")[1].split("</script>")[0], ctx);
  assert.deepStrictEqual(sent.shift(), ["sc:ready", {}]);
  const fire = (n, d) => L[n]({ detail: JSON.stringify(d) }), click = (op, d) => L["doc:click"]({ target: { closest: () => ({ disabled: false, dataset: { op, ...d } }) } });
  const V = { mode: "wand", shop: "Ollivanders", have: "", current: "", rule: "buy", ...PARTS, woods: [["Holly", "ฮอลลี"], ["Yew", "ยู"]], cores: ["ก", "ข"], flexes: ["แข็ง", "งอ"], len: [9.5, 14.5, 0.25], cur: "เกลเลียน", balance: 20 };
  fire("sc:data", V);
  assert.ok(app.innerHTML.includes("&#60;Brown&#62;") && !app.innerHTML.includes("<Brown>"));
  click("color", { v: "T001_M02" });
  assert.match(app.innerHTML, /Wand Style/); assert.match(app.innerHTML, /PURCHASE/); assert.match(app.innerHTML, /wand-notched-2\.webp/);
  L["doc:keydown"]({ code: "KeyQ" }); click("hpick", { k: "avian", v: "H014_M01" });
  assert.match(app.innerHTML, /EQUIPPED ITEM/); assert.match(app.innerHTML, /Eleven inches/); assert.match(app.innerHTML, /Avian – Brown/);
  assert.match(app.innerHTML, /10 เกลเลียน/);
  L["doc:keydown"]({ code: "KeyE" }); L["doc:keydown"]({ code: "KeyE" }); click("set", { k: "wood", v: "Yew" }); click("set", { k: "flex", v: "งอ" });
  for (let i = 0; i < 50; i++) click("len", { v: "1" });
  L["doc:keydown"]({ code: "KeyE" }); click("set", { k: "core", v: "ข" });
  const look = { style: "notched", styleColor: "T001_M02", handle: "avian", handleColor: "H014_M01" };
  click("buy"); assert.deepStrictEqual(sent.pop(), ["sc:act", { op: "buy", ...look, wood: "Yew", core: "ข", flex: "งอ", len: 14.5, price: 10 }]);
  click("try"); assert.deepStrictEqual(sent.pop(), ["sc:act", { op: "try", ...look }]);
  fire("sc:tried", { ok: true }); assert.match(app.innerHTML, /กดเพื่อกลับไปดูภาพ/);
  for (const k of ["handle", "style", "wood", "core"]) assert.ok(fs.existsSync(path.join(UI, "img", `tab-${k}.webp`)));
  for (let i = 1; i <= 8; i++) assert.ok(fs.existsSync(path.join(UI, "img", i < 2 ? "wand-notched-1.webp" : `wand-tile-${i}.webp`)));
  for (const [, k, n] of html.split("const HPIC")[1].split(";")[0].matchAll(/(\w+): (\d)/g)) for (let i = 1; i <= n; i++) assert.ok(fs.existsSync(path.join(UI, "img", `handle-${k}-${i}.webp`)), k);
  // มีไม้แล้ว = ปุ่มซื้อสกิน เหลือ 2 แท็บ · เงินไม่พอ = กดไม่ได้
  fire("sc:data", { ...V, have: "ไม้ยู", wand: { wood: "ยู", core: "ก", len: 12.5, flex: "งอ" }, current: "Notched", balance: 1 });
  assert.strictEqual((app.innerHTML.match(/data-op="tab"/g) || []).length, 2);
  assert.match(app.innerHTML, /คุณมี 1/);
  const n = sent.length; click("buy"); assert.strictEqual(sent.length, n, "เงินไม่พอ ไม่ส่งไปเซิร์ฟ"); assert.match(app.innerHTML, /เงินไม่พอ มี 1 ต้องใช้ 10 เกลเลียน/);
  assert.ok(!/<i>[AB]<\/i>/.test(app.innerHTML));
  L["doc:keydown"]({ code: "KeyQ" }); assert.match(app.innerHTML, /Yew/); assert.match(app.innerHTML, /Twelve and a half inches/);
  fire("sc:data", { ...V, styles: [] }); assert.match(app.innerHTML, /ร้านยังไม่มีไม้ขาย/);
  L["doc:keydown"]({ key: "Escape" }); assert.deepStrictEqual(sent.pop(), ["sc:close", {}]);
});

test("หน้ากระดาษผู้เล่น: กระดาษเก่า + ขนนก · ลงทะเบียน / เลื่อนชั้น ส่งคำสั่งถูก", () => {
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

test("ฝั่งผู้เล่น (client): ร้านไม้เปิดหน้าใหม่ กล้องซูมที่มือ และคืนกล้องตอนปิด", () => {
  const ev = {}, web = {}, srv = [], cam = [], views = [];
  const Camera = { active: false, capture: () => ({}), clearLookAt() {}, activate: (v) => { Camera.active = true; cam.push(v); }, restore: () => { Camera.active = false; cam.push("restore"); } };
  const ctx = { console: { warn() {} }, setInterval() {}, JSON, Math, Number, String, Array, Date, Camera, Events: { on: (n, f) => { ev[n] = f; }, emit() {}, emitServer: (n, d) => srv.push([n, JSON.parse(JSON.stringify(d))]) },
    Web: { createView: (u) => { views.push(u); return views.length; }, on: (id, n, f) => { web[n] = f; }, emit() {}, focusView() {}, destroyView() {} }, FieldGuide: { ready: () => true, collections: () => [{ id: "W1" }] },
    LocalPlayer: { getPosition: () => ({ x: 0, y: 0, z: 0 }), getBonePosition: () => ({ x: 30, y: 0, z: 100 }) }, Key: { bind() {} }, Game: { notify() {} } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8"), ctx);
  ev["pkschool:open"](JSON.stringify({ mode: "wand" }));
  assert.match(views.pop(), /ui\/wand-shop\.html/);
  web["sc:act"](JSON.stringify({ op: "buy", style: "a", price: 7, len: 11, wood: "Yew" }));
  assert.strictEqual(srv.at(-1)[0], "pkschool:buy"); assert.strictEqual(srv.at(-1)[1].price, 7);
  ev["pkschool:tried"](JSON.stringify({ ok: true }));
  assert.ok(cam[0].position.x > 30 && Math.abs(cam[0].rotation.yaw) === 180, "กล้องอยู่ด้านนอกมือ หันเข้าหาตัว");
  web["sc:close"]();
  assert.strictEqual(cam.at(-1), "restore");
  ev["pkschool:askids"](); assert.deepStrictEqual(srv.at(-1), ["pkschool:wandids", { ids: ["W1"], why: "" }]);
  // /wandprobe: ไล่ทุกหมวด หมวดที่เกมไม่รู้จัก (โยน error) ข้ามไป ไม่พัง
  ctx.FieldGuide.collections = (n) => { if (n === "WandStyle") return [{ id: "H000_M00" }, { id: "LeyArcana_Rosa" }]; if (n === "Outfit") return ["O_1"]; if (n === "Gear") throw new Error("unknown"); return []; };
  ev["pkschool:probe"]();
  const [name, out] = srv.at(-1);
  assert.strictEqual(name, "pkschool:probe");
  assert.deepStrictEqual(out.cats, [{ name: "WandStyle", ids: ["H000_M00", "LeyArcana_Rosa"] }, { name: "Outfit", ids: ["O_1"] }]);
  assert.ok(out.methods.includes("collections") && out.why === "");
});

console.info(`\n${pass} tests passed`);
