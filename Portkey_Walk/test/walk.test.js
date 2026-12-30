// เทสจำลองเซิร์ฟและเครื่องผู้เล่น: node test/walk.test.js (ไม่ต้องเข้าเกม)
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const src = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
function world({ gait } = {}) {
  const sv = new Map(), cl = new Map(), chat = [], warns = [], ticks = new Set();
  const p = { id: 7, sendChat: (t) => chat.push(t), emit: (n, d) => fire(cl, n, d) };
  const fire = (m, n, ...a) => (m.get(n) || []).forEach((f) => f(...a)), on = (m) => (n, f) => m.set(n, [...(m.get(n) || []), f]);
  const con = { log() {}, warn: (t) => warns.push(t) }, LP = { gait };
  vm.runInNewContext(src("server/main.js"), { console: con, Events: { on: on(sv) } });
  vm.runInNewContext(src("client/main.js"), { console: con, LocalPlayer: LP, setInterval: (f) => { ticks.add(f); return f; }, clearInterval: (f) => ticks.delete(f), Events: { on: on(cl), emitServer: (n, d) => fire(sv, n, p, JSON.stringify(d)) } });
  return { p, chat, warns, ticks, LP, tick: () => ticks.forEach((f) => f()), cmd: (c) => fire(sv, "chatCommand", p, `/${c}`, c, []), sv: (n, ...a) => fire(sv, n, ...a), cl: (n, ...a) => fire(cl, n, ...a) };
}
const G = () => ({ on: false, sets: 0, now: "walk", walkDefault() { return this.on; }, setWalkDefault(v) { this.on = v; this.sets++; return true; }, get() { return this.now; } });
let n = 0; const ok = (name, f) => { try { f(); n++; } catch (e) { console.error("ไม่ผ่าน:", name); throw e; } };
ok("เข้าเกมแล้วเปิดโหมดเดินทันที และไม่เรียกซ้ำ", () => { const g = G(), w = world({ gait: g }); w.tick(); w.tick(); assert.deepEqual([g.on, g.sets], [true, 1]); });
ok("มีอะไรมาปิด: เปิดให้ใหม่", () => { const g = G(), w = world({ gait: g }); g.on = false; w.tick(); assert.equal(g.on, true); });
ok("เกมยังไม่พร้อมตอนแรก: รอแล้วเปิดเมื่อพร้อม", () => { const w = world(), g = G(); w.LP.gait = g; w.tick(); assert.equal(g.on, true); });
ok("ไม่ไปเปลี่ยนท่าที่ผู้เล่นเลือกเอง", () => { const g = G(); g.set = () => assert.fail("ห้ามเรียก"); const w = world({ gait: g }); g.now = "jog"; w.tick(); assert.equal(g.now, "jog"); });
ok("คำสั่งของเกมพัง: เตือนครั้งเดียว ไม่ล้ม", () => { const g = G(); g.setWalkDefault = () => { throw new Error("x"); }; const w = world({ gait: g }); w.tick(); w.tick(); assert.equal(w.warns.length, 1); });
ok("/walkcheck บอกสถานะ", () => { const g = G(), w = world({ gait: g }); g.now = "jog"; w.cmd("walkcheck"); assert.match(w.chat[0], /v1\.0\.0 - walk mode ON - now: jog/); assert.equal(w.chat.length, 2); assert(w.chat.every((t) => /^[\x20-\x7e]+$/.test(t))); });
ok("/walkcheck ตอนเกมไม่มีคำสั่งนี้", () => { const w = world(); w.cmd("walkcheck"); assert.match(w.chat[0], /NOT available/); });
ok("รายงานที่ไม่ได้ขอหรือค่าแปลก: ไม่พิมพ์มั่ว", () => { const g = G(), w = world({ gait: g }); w.sv("pkwalk:report", w.p, "{}"); assert.equal(w.chat.length, 0); g.now = "<b>"; w.cmd("walkcheck"); assert.match(w.chat[0], /now: \?/); w.cmd("walk"); assert.equal(w.chat.length, 2); });
ok("หยุด resource: คืนแบบเดิมของเกม · resource อื่นหยุดไม่เกี่ยว", () => { const g = G(), w = world({ gait: g }); w.cl("resourceStop", "Other"); assert.equal(g.on, true); w.cl("resourceStop", "Portkey_Walk"); assert.equal(g.on, false); assert.equal(w.ticks.size, 0); });
ok("เลขเวอร์ชันตรงกันทุกที่", () => { const v = JSON.parse(src("package.json")).version; for (const f of ["server/main.js", "client/main.js"]) assert(src(f).includes(`v${v}`)); assert(src("server/main.js").includes(`VERSION = "${v}"`)); assert(src("CHANGELOG.md").includes(`## ${v} `)); });
console.log(`walk: ผ่าน ${n} ข้อ`);
