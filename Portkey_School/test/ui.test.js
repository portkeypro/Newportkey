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
  A.def.data({ shops: [], shopOk: true, ...PARTS, rule: { mode: "random", cur: "g", payBy: "money", price: 7, item: "", itemQty: 1, lockCast: true, needForEnroll: false },
    quiz: { draw: 5, questions: [{ id: "q1", q: "<b>ชอบ</b>อะไร", opts: [{ t: "กล้า", k: "B" }, { t: "ฉลาด", k: "W" }] }] }, traits: { B: "กล้าหาญ", W: "ฉลาด" }, items: [{ id: "owl_feather", label: "ขนนกฮูก" }], price: "7 เกลเลียน",
    npcs: [["GerboldOllivander", "Ollivander"]], ids: ["Wand_A", "Wand_B"], owners: [{ key: "c1", name: "<i>A</i>", wand: "ไม้โอ๊ก", look: "Notched", skin: true, got: true }, { key: "c2", name: "B", wand: "ไม้ยู", got: false }], online: [{ key: "c1", name: "A" }], links: { bag: true, dorm: false, skills: false }, sName: "ซิกเกิ้ล", gName: "เกลเลียน" });
  const click = (d) => A.def.click(btn("wd", d)), val = (o) => { for (const [k, v] of Object.entries(o)) A.els[k] = typeof v === "boolean" ? { checked: v } : { value: v }; };
  assert.match(A.def.render(), /ยังไม่มีร้านไม้/); assert.match(A.def.render(), /ระบบร้าน = <b>🪄 ร้านไม้กายสิทธิ์/);
  for (const t of ["styles", "handles", "rule", "quiz", "own", "ids"]) { click({ wd: "tab", v: t }); const h = A.def.render(); assert.ok(!/undefined|NaN|\[object/.test(h), t); }
  click({ wd: "tab", v: "own" });
  let h = A.def.render();
  assert.ok(h.includes("&#60;i&#62;A") && !h.includes("<i>A"));
  assert.match(h, /ยังไม่ได้รับไม้/); assert.match(h, /ล้างผล/);
  click({ wd: "take", key: "c2", name: "B" }); A.asks.pop()(); assert.deepStrictEqual(A.acts.pop(), ["wand", "takeWand", { key: "c2" }]);
  // ⚙️ กติกา: ราคาเป็นไอเท็ม + จำนวนข้อ + ล็อกร่ายเวท
  click({ wd: "tab", v: "rule" }); h = A.def.render();
  assert.match(h, /Portkey_Skills 1\.5\.0/); assert.match(h, /ขนนกฮูก/); assert.ok(!/คัดสรรบ้าน<\/label>|needForSorting/.test(h));
  assert.ok(!/wd-mode/.test(h), "v1.4.0 ไม่มีตัวเลือกวิธีได้ไม้แล้ว (ไม้เลือกเจ้าของเสมอ)");
  A.ctx.document.querySelector = (sel) => (sel.includes("wd-pay") ? { value: "item" } : null);
  val({ "wd-cur": "g", "wd-price": "9", "wd-item": "owl_feather", "wd-iqty": "2", "wd-draw": "4", "wd-lock": true, "wd-ne": false });
  click({ wd: "saveRule" });
  assert.deepStrictEqual(A.acts.pop(), ["wand", "saveRule", { mode: "random", payBy: "item", cur: "g", price: 9, item: "owl_feather", itemQty: 2, draw: 4, lockCast: true, needForEnroll: false }]);
  // ❓ คำถาม: escape · แก้ · เพิ่ม · ลบ · คืนค่า
  click({ wd: "tab", v: "quiz" }); h = A.def.render();
  assert.ok(h.includes("&#60;b&#62;ชอบ") && !h.includes("<b>ชอบ"));
  click({ wd: "qsel", v: "q1" }); h = A.def.render(); assert.match(h, /แก้คำถาม/);
  val({ "wd-qq": "ชอบอะไร", "wd-qt-0": "กล้า", "wd-qk-0": "B", "wd-qt-1": " ", "wd-qk-1": "W", "wd-qt-2": "ฉลาด", "wd-qk-2": "W", "wd-qt-3": "", "wd-qk-3": "", "wd-qt-4": "", "wd-qk-4": "", "wd-qt-5": "", "wd-qk-5": "" });
  click({ wd: "qsave", v: "q1" });
  assert.deepStrictEqual(A.acts.pop(), ["wand", "saveQuestion", { id: "q1", q: "ชอบอะไร", opts: [{ t: "กล้า", k: "B" }, { t: "ฉลาด", k: "W" }] }]);
  click({ wd: "qsel", v: "new" }); assert.match(A.def.render(), /คำถามใหม่/);
  click({ wd: "qdel", v: "q1" }); A.asks.pop()(); assert.deepStrictEqual(A.acts.pop(), ["wand", "delQuestion", { id: "q1" }]);
  click({ wd: "qreset" }); A.asks.pop()(); assert.deepStrictEqual(A.acts.pop(), ["wand", "resetQuestions", {}]);
  click({ wd: "tab", v: "own" });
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

test("หน้าแอดมินร้านไม้: ปุ่มใช้ราคาที่แนะนำ ถามก่อนแล้วค่อยส่ง", () => {
  const A = loadAdmin("admin-wand.js");
  A.def.data({ shops: [], shopOk: true, ...PARTS, rule: { cur: "s" }, quiz: { questions: [] }, items: [], ids: [], owners: [], online: [], sName: "ซิกเกิ้ล", gName: "เกลเลียน" });
  A.def.click(btn("wd", { wd: "tab", v: "styles" })); assert.match(A.def.render(), /ใช้ราคาที่แนะนำ/);
  A.def.click(btn("wd", { wd: "prices" })); assert.strictEqual(A.acts.length, 0);
  A.asks.pop()(); assert.deepStrictEqual(A.acts.pop(), ["wand", "suggestPrices", {}]);
});

test("หน้าร้านทรงไม้และด้าม: ซื้อแยกแท็บ ลองถือพร้อมกัน เงินไม่พอ/มีแล้วกดไม่ได้", () => {
  const html = fs.readFileSync(path.join(UI, "wand-shop.html"), "utf8");
  for (const [, f] of html.matchAll(/url\("?((?:img|fonts)\/[^")]+)"?\)/g)) assert.ok(fs.existsSync(path.join(UI, f)), f);
  const L = {}, sent = [], els = {}, cls = {};
  const mk = () => ({ innerHTML: "", textContent: "", className: "", hidden: false, classList: { add() {}, toggle: (c, v) => { cls[c] = v; } } });
  const ctx = { callEvent: (n, p) => sent.push([n, JSON.parse(p)]), setTimeout: () => 0, clearTimeout() {}, window: { addEventListener: (n, f) => { L[n] = f; } },
    document: { body: mk(), documentElement: mk(), getElementById: (id) => els[id] || (els[id] = mk()), querySelector: mk, querySelectorAll: () => [], addEventListener: (n, f) => { L["doc:" + n] = f; } } };
  vm.createContext(ctx); vm.runInContext(html.split("<script>")[1].split("</script>")[0], ctx);
  assert.deepStrictEqual(sent.shift(), ["sc:ready", {}]);
  const fire = (n, d) => L[n]({ detail: JSON.stringify(d) }), click = (op, v) => L["doc:click"]({ target: { closest: () => ({ disabled: false, dataset: { op, v } }) } });
  const V = { mode: "wand", shop: "Ollivanders", ...PARTS, owned: [], worn: { t: "T001_M01", h: "" }, wornStyle: { key: "notched", name: "Notched – Warm", hex: "#7a4a2c" }, wornHandle: null, cur: "ซิกเกิ้ล", balance: 5 };
  fire("sc:data", V);
  assert.match(els.grid.innerHTML, /Notched/); assert.match(els.bar.innerHTML, /เลือกทรงไม้ที่ชอบ/); assert.match(els.cap.textContent, /ใส่อยู่.*ด้าม: แบบเดิม/);
  click("pick", "notched");
  assert.ok(els.bar.innerHTML.includes("&#60;Brown&#62;") && !els.bar.innerHTML.includes("<Brown>"));
  assert.match(els.bar.innerHTML, /data-op="buy" disabled>เงินไม่พอ/);
  fire("sc:data", { ...V, balance: 2000 }); click("color", "T001_M02");
  assert.match(els.bar.innerHTML, /ซื้อ · 7 ซิกเกิ้ล/); assert.match(els.money.textContent, /2,000/);
  // แท็บด้าม: ซื้อแค่ด้าม ราคาไม่รวมทรงที่เลือกค้างไว้
  click("tab", "handle"); click("pick", "avian");
  click("try"); assert.deepStrictEqual(sent.pop(), ["sc:act", { op: "try", style: "notched", styleColor: "T001_M02", handle: "avian", handleColor: "H014_M01" }]);
  fire("sc:tried", { ok: true }); assert.strictEqual(cls.hand, true); assert.match(els.bar.innerHTML, /กลับไปร้าน/); assert.strictEqual(els.tabs.hidden, false);
  click("buy"); assert.deepStrictEqual(sent.pop(), ["sc:act", { op: "buy", kind: "handle", key: "avian", code: "H014_M01", price: 3 }]);
  const n = sent.length; click("buy"); assert.strictEqual(sent.length, n, "กดซ้ำระหว่างรอ ไม่ส่งซ้ำ");
  fire("sc:msg", { ok: true, msg: "ได้แล้ว" }); assert.deepStrictEqual(sent.pop(), ["sc:act", { op: "untry" }]); assert.strictEqual(cls.hand, false);
  fire("sc:data", { ...V, balance: 2000, owned: ["H014_M01"] });
  assert.match(els.grid.innerHTML, /มีแล้ว 1\/1 สี/); assert.match(els.bar.innerHTML, /disabled>มีแล้ว/);
  // Esc: ตอนลองถือ = กลับร้าน · ในร้าน = ปิด
  click("try"); fire("sc:tried", { ok: true }); L["doc:keydown"]({ key: "Escape" }); assert.deepStrictEqual(sent.pop(), ["sc:act", { op: "untry" }]);
  L["doc:keydown"]({ key: "Escape" }); assert.deepStrictEqual(sent.pop(), ["sc:close", {}]);
  // แอดมินปิดขายชิ้นที่เลือกอยู่ / ไม่มีของขาย
  fire("sc:data", { ...V, handles: [] }); assert.match(els.grid.innerHTML, /ยังไม่มีด้ามไม้ขาย/); assert.match(els.bar.innerHTML, /เลือกด้ามไม้/);
  fire("sc:dark", { on: true }); assert.strictEqual(cls.dark, true);
});

test("หน้าไม้เลือกเจ้าของ: แนะนำ › คำถาม › ไม้กำลังเลือก › เฉลย › รับไม้ · มักเกิ้ล · มีไม้แล้ว · ไฟล์รูปและเสียงครบ", () => {
  const html = fs.readFileSync(path.join(UI, "wand-quiz.html"), "utf8");
  for (const [, f] of [...html.matchAll(/url\("([^"]+)"\)/g), ...html.matchAll(/src="((?:img|snd)\/[^"$]+)"/g), ...html.matchAll(/Audio\("([^"]+)"\)/g)]) assert.ok(fs.existsSync(path.join(UI, f)), f);
  const L = {}, sent = [], timers = [];
  const pn = { style: {}, innerHTML: "", className: "", classList: { contains: (c) => pn.className.split(" ").includes(c), add() {}, remove() {} }, querySelectorAll: () => [], appendChild() {} };
  const ctx = { callEvent: (n, p) => sent.push([n, JSON.parse(p)]), setTimeout: (f, ms) => { timers.push([f, ms]); return timers.length; }, clearTimeout() {}, Date: { now: () => 0 },
    MutationObserver: class { observe() {} }, Audio: class { play() { return null; } }, addEventListener() {},
    window: { innerWidth: 2560, innerHeight: 1440, addEventListener: (n, f) => { L[n] = f; } },
    document: { body: { appendChild() {} }, createElement: () => ({ style: {}, remove() {} }), getElementById: (id) => (id === "pn" ? pn : { style: {} }), addEventListener: (n, f) => { L["doc:" + n] = f; } } };
  vm.createContext(ctx); vm.runInContext(html.split("<script>")[1].split("</script>")[0], ctx);
  assert.deepStrictEqual(sent.shift(), ["sc:ready", {}]);
  assert.strictEqual(pn.style.zoom, "1.66", "v1.4.0 จอ 2560×1440 กระดาษขยาย 1.66 เท่า (สูงราว 60% ของจอ)");
  ctx.window.innerWidth = 1280; ctx.window.innerHeight = 720; L.resize(); assert.strictEqual(pn.style.zoom, "1", "จอเล็กไม่ย่อเล็กกว่าเดิม");
  const fire = (n, d) => L[n]({ detail: JSON.stringify(d) }), click = (op, d) => L["doc:click"]({ target: { closest: () => ({ disabled: false, dataset: { op, ...d } }) } });
  const D = { mode: "quiz", page: "intro", price: "7 เกลเลียน", canPay: false, draw: 5, result: null };
  fire("sc:data", D); assert.match(pn.innerHTML, /ยินดีต้อนรับ/);
  click("page", { v: "1" }); assert.match(pn.innerHTML, /ไม้ต่างหากที่เลือกพ่อมด/);
  click("page", { v: "2" }); assert.match(pn.innerHTML, /เตรียมเงินให้พอก่อน/); assert.match(pn.innerHTML, /data-op="start" disabled/);
  fire("sc:data", { ...D, canPay: true }); assert.ok(!/เตรียมเงิน/.test(pn.innerHTML), "ได้เงินแล้ววาดหน้าเดิมใหม่"); assert.match(pn.innerHTML, /7 เกลเลียน/);
  click("start"); assert.deepStrictEqual(sent.pop(), ["sc:act", { op: "quizStart" }]);
  fire("sc:quiz", { questions: [{ q: "<b>Q1</b>", opts: ["ก1", "ข1"] }, { q: "Q2", opts: ["ก2", "ข2", "ค2"] }] });
  assert.match(pn.innerHTML, /ข้อ 1 จาก 2/); assert.ok(pn.innerHTML.includes("&lt;b&gt;Q1") && !pn.innerHTML.includes("<b>Q1"));
  assert.strictEqual(pn.className, "panel quizp", "หน้าคำถามไม่มีเสียง");
  click("pick", { v: "1" }); assert.match(pn.innerHTML, /ข้อ 2 จาก 2/);
  click("pick", { v: "2" }); assert.deepStrictEqual(sent.pop(), ["sc:act", { op: "quizDone", answers: [1, 2] }]);
  assert.match(pn.innerHTML, /ไม้กำลังเลือกคุณ/);
  const R = { ...D, canPay: true, page: "reveal", result: { wood: "เอโบนี", core: "เอ็นหัวใจมังกร", len: 13, flex: "แข็ง", top: ["กล้าหาญ", "ฉลาด"] } };
  ctx.Date.now = () => 1000; fire("sc:data", R);
  assert.match(pn.innerHTML, /ไม้กำลังเลือกคุณ/, "รอให้ครบ 5.5 วิ ก่อนเฉลย");
  const t = timers.filter(([, ms]) => ms === 4500).pop(); assert.ok(t); ctx.Date.now = () => 6000; t[0]();
  assert.match(pn.innerHTML, /เอโบนี/); assert.match(pn.innerHTML, /ความยืดหยุ่น/); assert.match(pn.innerHTML, /กล้าหาญและฉลาด/);
  click("claim"); assert.deepStrictEqual(sent.pop(), ["sc:act", { op: "claim" }]);
  fire("sc:msg", { msg: "เตรียมเงินให้พอก่อน", ok: false }); assert.match(pn.innerHTML, /รับไม้/);
  fire("sc:data", { ...D, page: "muggle" }); assert.match(pn.innerHTML, /ห้องโถงใหญ่/);
  fire("sc:data", { ...D, page: "has" }); assert.match(pn.innerHTML, /เลือกเธอไปแล้ว/);
  click("skins"); assert.deepStrictEqual(sent.pop(), ["sc:act", { op: "skins" }]);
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
  web["sc:act"](JSON.stringify({ op: "buy", kind: "handle", key: "regal", code: "H006_M01", price: 7 }));
  assert.deepStrictEqual(srv.at(-1), ["pkschool:buy", { kind: "handle", key: "regal", code: "H006_M01", price: 7 }]);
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
