// เทสฝั่งเซิร์ฟ (จำลองเซิร์ฟ + ต่อกับโค้ดฝั่งผู้เล่นจริง): node test/server.test.js
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const on = {}, fromClient = {}, chat = [], timers = new Map(); let seq = 0;
const context = {
  Events: { on: (k, f) => { on[k] = f; }, onClient: (k, f) => { fromClient[k] = f; } },
  Chat: { sendToPlayer: (p, t) => chat.push([p.id, t]) },
  setTimeout: (f) => { timers.set(++seq, f); return seq; }, clearTimeout: (i) => timers.delete(i), console: { log() {}, warn() {} },
};
vm.runInNewContext(read("server/main.js"), context);
function player(id, live = true) {
  const p = { id, emit: () => {} }, holds = new Set(), h = {};
  if (live) {
    vm.runInNewContext(read("client/main.js"), {
      Game: { setMenuPageEnabled: (g, v) => { v ? holds.delete(g) : holds.add(g); }, isMenuPageEnabled: (g) => !holds.has(g),
        setToolWheelEnabled: (v) => { v ? holds.delete("wheel") : holds.add("wheel"); }, isToolWheelEnabled: () => !holds.has("wheel") },
      Events: { on: (k, f) => { h[k] = f; }, emitServer: (k, d) => fromClient[k](p, d) }, setInterval: () => 1, clearInterval() {}, console: { warn() {} } });
    p.emit = (k, d) => h[k](d);
  }
  return p;
}
let n = 0; const test = (name, f) => { chat.length = 0; f(); n++; console.log(`ok - ${name}`); };

test("/esccheck ครบวง เซิร์ฟ > ผู้เล่น > แชท", () => {
  on.chatCommand(player(1), "/esccheck", "EscCheck");
  assert.strictEqual(chat.length, 3); assert.match(chat[0][1], /v1\.1\.0 · ✅ ปกติ/);
  assert.match(chat[1][1], /ชุดสวมใส่ · กระเป๋าของเกม · พรสวรรค์ · เควสต์ · จดหมายนกฮูก · สมุดสะสม · ความท้าทาย · วงล้อปุ่ม Tab$/);
  assert.match(chat[2][1], /เปิด: แผนที่ · ตั้งค่า$/); assert.strictEqual(timers.size, 0);
});
test("คำสั่งอื่นไม่ยุ่ง", () => { on.chatCommand(player(1), "/miccheck", "miccheck"); assert.strictEqual(chat.length, 0); });
test("เครื่องผู้เล่นไม่ตอบ: บอกให้เข้าเกมใหม่", () => {
  on.chatCommand(player(2, false), "", "esccheck"); [...timers.values()].forEach((f) => f()); timers.clear();
  assert.strictEqual(chat.length, 1); assert.match(chat[0][1], /ออกเกมแล้วเข้าใหม่/);
});
test("แท็บที่ควรปิดแต่ยังเปิด / ข้อมูลเสีย: ขึ้นเตือน ไม่พัง", () => {
  const p = player(3, false); on.chatCommand(p, "", "esccheck");
  fromClient["pkesc:result"](p, JSON.stringify({ pages: [{ page: "mail", want: false, open: true, err: "x" }, null, { page: "__proto__" }] }));
  assert.match(chat[0][1], /❌/); assert.match(chat[3][1], /จดหมายนกฮูก \(ควรปิดแต่ยังเปิด: x\)/);
  on.chatCommand(p, "", "esccheck"); fromClient["pkesc:result"](p, "{bad"); assert.strictEqual(chat.length, 8);
});
test("ส่งผลมาเองโดยไม่ได้ขอ = ไม่พิมพ์ · ออกเกมระหว่างรอ = ล้าง", () => {
  const p = player(4, false); fromClient["pkesc:result"](p, "{}"); assert.strictEqual(chat.length, 0);
  on.chatCommand(p, "", "esccheck"); assert.strictEqual(timers.size, 1); on.playerDisconnected(p); assert.strictEqual(timers.size, 0);
});
test("เวอร์ชันตรงกันทุกที่", () => {
  const v = JSON.parse(read("package.json")).version;
  assert.ok(read("server/main.js").includes(`VERSION = "${v}"`)); assert.ok(read("client/main.js").includes(`v${v}`)); assert.ok(read("CHANGELOG.md").includes(`## v${v}`));
});
console.log(`server ${n}/${n}`);
