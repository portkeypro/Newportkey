// เทสฝั่งผู้เล่น: node test/client.test.js
"use strict";
const assert = require("node:assert"), vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
const on = new Map(), webOn = new Map(), toWeb = [], toSrv = [], local = []; let created = 0, destroyed = 0, later = null, every = null; const keys = new Map();
const ctx = {
  console, JSON, setTimeout: (f, ms) => { if ([8000, 16, 700].includes(ms)) { later = f; return 1; } return f(); }, clearTimeout: () => { later = null; }, setInterval: (f) => { every = f; return 1; }, clearInterval: () => { every = null; },
  Key: { bind: (k, how, f) => keys.set(`${k} ${how}`, f) },
  Events: { on: (n, f) => { const old = on.get(n); on.set(n, old ? (...a) => { old(...a); f(...a); } : f); }, emitServer: (n, d) => toSrv.push([n, JSON.parse(d)]), emit: (n, v) => local.push([n, v]) },
  Web: { createView: () => { created++; return 5; }, on: (id, n, f) => webOn.set(n, f), emit: (id, n, d) => toWeb.push([n, d]), focusView() {}, destroyView: () => { destroyed++; } },
  Game: { notify: (t) => local.push(["notify", t]) },
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8"), ctx);
assert.deepStrictEqual(toSrv.shift(), ["pkbook:act", { op: "hello" }], "เข้าเกม = ขอกล่องภารกิจบนจอ");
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
  webOn.get("book:act")(JSON.stringify({ op: "give", qid: "q2", item: "bread" }));
  assert.deepStrictEqual(toSrv.pop(), ["pkbook:act", { op: "give", qid: "q2", lesson: "", item: "bread" }], "v2.0.0 ส่งของทั้งหมวด: บอกชิ้นที่เลือก");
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
test("v1.7.0 เอฟเฟกต์สุ่มคู่: ตำแหน่งหัวส่งทุก ~16 ms · เสียงตอนกระโดด · ได้คู่แล้วเปลี่ยนเป็นไม้ไขว้ · ปิดแล้วเก็บหน้า", () => {
  const pair = (d) => on.get("pkbook:pair")(JSON.stringify(d)), snd = [], D8 = class extends Date { static now() { return now; } }; let now = 1e6; ctx.Date = D8; const n0 = created, d0 = destroyed;
  const live = new Map(), dur = []; let sid = 0; ctx.Audio = { playSound: (e, o) => { snd.push(e); dur.push(o.duration); live.set(++sid, e); return sid; }, stopSound: (id) => live.delete(id) }; const hops = () => [...live.values()].filter((e) => e === "HOP").length; ctx.LocalPlayer = { getBonePosition: (b, id) => (id === 9 ? null : { x: id * 100, y: 0, z: 170 }) };
  ctx.Camera = { worldToScreen: (v) => ({ x: v.x / 1000, y: 1 - v.z / 400 }) };
  pair({ id: 1, op: "roll", ms: 1000, heads: [2, 3, 9], tt: [0, 100, 200, 600, 1000], a: [0, 1, 2, 1, 0], b: [1, 2, 0, 2, 1], snd: "HOP" }); assert.strictEqual(created, n0 + 1); assert.deepStrictEqual(snd, ["HOP"]);
  webOn.get("pair:ready")(); assert.strictEqual(toWeb.at(-1)[0], "pair:set"); assert.strictEqual(toWeb.at(-1)[1].op, "roll");
  later(); const [ev, p] = toWeb.at(-1); assert.strictEqual(ev, "pair:pos"); assert.ok(p[2][0] === 0.2 && Math.abs(p[2][2] - 0.25) < 1e-9 && p[9] === null, JSON.stringify(p));
  now += 100; later(); assert.strictEqual(snd.length, 1, "ช่วงเร็วเว้นครั้ง"); now += 100; later(); assert.strictEqual(snd.length, 2); now += 400; later(); assert.strictEqual(snd.length, 3, "ช่วงช้าดังทุกครั้ง"); assert.strictEqual(hops(), 1, "ดังทีละเสียง ไม่ซ้อน");
  pair({ id: 1, op: "pair", a: 2, b: 3, snd: "PICK" }); assert.strictEqual(snd.at(-1), "PICK"); assert.strictEqual(hops(), 0, "ได้คู่แล้วเสียงสุ่มดับ"); assert.strictEqual(snd.filter((e) => e === "PICK").length, 1); assert.ok(dur.every((x) => x > 0), "ทุกเสียงมีเวลาตัดจบ"); assert.strictEqual(created, n0 + 1); later(); assert.deepStrictEqual(Object.keys(toWeb.at(-1)[1]), ["2", "3"]);
  pair({ id: 99, op: "off" }); assert.ok(toWeb.at(-1)[0] !== "pair:off"); pair({ id: 1, op: "off" }); assert.strictEqual(toWeb.at(-1)[0], "pair:off"); later(); assert.strictEqual(destroyed, d0 + 1);
  pair({ id: 2, op: "roll", ms: 1000, heads: [2, 3], tt: [0, 1000], a: [0, 0], b: [1, 1], snd: "HOP" }); assert.strictEqual(hops(), 1); pair({ id: 2, op: "off" }); assert.strictEqual(hops(), 0, "หยุดระหว่างสุ่ม = เสียงดับ"); later();
});
test("v3.0.0 ภารกิจบนจอ: ปัก · เริ่มกลุ่ม · จัดตำแหน่ง · J หุบ · ซ่อนตามเมนูและ H", () => {
  const hud = (d) => on.get("pkbook:hud")(JSON.stringify(d)), focus = []; ctx.Web.focusView = (id, v) => focus.push(v);
  hud({ pins: [] }); const c0 = created; hud({ pins: [{ id: "q1" }], x: 0.5, y: 0.5 }); assert.strictEqual(created, c0 + 1); webOn.get("hud:ready")(); assert.ok(toWeb.some(([n, d]) => n === "hud:data" && d.pins.length === 1));
  const j = keys.get("j down"), folds = () => toWeb.filter((x) => x[0] === "hud:fold").length; j(); assert.strictEqual(folds(), 1); on.get("portkey:chatOpen")(true); j(); on.get("portkey:chatOpen")(false); assert.strictEqual(folds(), 1, "พิมพ์แชทอยู่ไม่หุบ");
  on.get("portkey:uiOpen")(true); assert.deepStrictEqual({ ...toWeb.at(-1)[1] }, { on: true }); j(); assert.strictEqual(folds(), 1); on.get("portkey:uiOpen")(false); on.get("portkey:hudHide")(true); assert.strictEqual(toWeb.at(-1)[1].on, true); on.get("portkey:hudHide")(false); assert.strictEqual(toWeb.at(-1)[1].on, false);
  on.get("pkbook:open")(JSON.stringify({ name: "A" })); webOn.get("book:ready")(); webOn.get("book:act")({ op: "pin", qid: "q1" }); assert.deepStrictEqual(toSrv.at(-1), ["pkbook:act", { op: "pin", qid: "q1" }]); webOn.get("book:act")({ op: "start" }); assert.strictEqual(toSrv.at(-1)[1].op, "start");
  webOn.get("book:act")({ op: "pos" }); assert.deepStrictEqual(toSrv.at(-1)[1], { op: "close" }); assert.deepStrictEqual({ ...toWeb.at(-1)[1] }, { on: true }); assert.strictEqual(toWeb.at(-1)[0], "hud:edit"); assert.strictEqual(focus.at(-1), true); assert.deepStrictEqual(local.at(-1), ["portkey:uiOpen", true]);
  webOn.get("hud:save")(JSON.stringify({ x: 0.1, y: 0.2, min: false })); assert.deepStrictEqual(toSrv.at(-1)[1], { op: "hud", x: 0.1, y: 0.2, min: false });
  webOn.get("hud:done")(); assert.strictEqual(focus.at(-1), false); assert.deepStrictEqual(local.at(-1), ["portkey:uiOpen", false]); const d0 = destroyed; hud({ pins: [] }); assert.strictEqual(destroyed, d0 + 1, "ไม่มีข้อที่ปัก = ปิดกล่อง");
});
console.log(`\n${pass} passed`);
