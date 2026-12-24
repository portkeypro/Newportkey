// เทสฝั่งผู้เล่น (จำลองเกม): node test/client.test.js
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
const ALL = ["map", "gear", "inventory", "talents", "quests", "mail", "collections", "challenges", "settings"];
const CLOSED = ["challenges", "collections", "gear", "inventory", "mail", "quests", "talents", "wheel"];

function boot(fail = () => false) {
  const g = { holds: new Set(), on: {}, sent: [], timers: new Map(), warns: 0, n: 0, fail };
  const known = (p) => { if (!ALL.includes(p)) throw new TypeError(`unknown page ${p}`); };
  vm.runInNewContext(SRC, {
    Game: { setMenuPageEnabled(p, on) { known(p); if (g.fail(p)) throw new Error("not ready"); on ? g.holds.delete(p) : g.holds.add(p); }, isMenuPageEnabled(p) { known(p); return !g.holds.has(p); },
      setToolWheelEnabled(on) { if (g.fail("wheel")) throw new Error("not ready"); on ? g.holds.delete("wheel") : g.holds.add("wheel"); }, isToolWheelEnabled: () => !g.holds.has("wheel") },
    Events: { on: (n, f) => { g.on[n] = f; }, emitServer: (n, d) => g.sent.push([n, JSON.parse(d)]) },
    setInterval: (f) => { g.timers.set(++g.n, f); return g.n; }, clearInterval: (i) => g.timers.delete(i),
    console: { warn: () => { g.warns++; }, log() {} },
  });
  g.tick = () => [...g.timers.values()].forEach((f) => f());
  return g;
}
let n = 0; const test = (name, f) => { f(); n++; console.log(`ok - ${name}`); };

test("ปิดครบ 7 แท็บ + วงล้อ Tab · แผนที่กับตั้งค่ายังเปิด · ไม่มีตัวจับเวลาค้าง", () => {
  const g = boot(); assert.deepStrictEqual([...g.holds].sort(), CLOSED); assert.strictEqual(g.timers.size, 0);
});
test("เกมยังไม่พร้อม: ลองใหม่จนปิดครบแล้วหยุด · เตือนแท็บละครั้ง", () => {
  const g = boot(() => true); assert.strictEqual(g.holds.size, 0); g.tick(); g.tick(); assert.strictEqual(g.warns, 8);
  g.fail = () => false; g.tick(); assert.deepStrictEqual([...g.holds].sort(), CLOSED); assert.strictEqual(g.timers.size, 0);
});
test("แท็บหนึ่งพัง แท็บอื่นยังปิด · /esccheck บอกสาเหตุ", () => {
  const g = boot((p) => p === "mail"); assert.strictEqual(g.holds.size, 7); g.on["pkesc:check"]("{}");
  const m = g.sent[0][1].pages.find((x) => x.page === "mail"); assert.deepStrictEqual(m, { page: "mail", want: false, open: true, err: "not ready" });
});
test("/esccheck ส่งครบ 9 แท็บ + วงล้อ และปิดซ้ำให้ถ้าหลุด", () => {
  const g = boot(); g.holds.clear(); g.on["pkesc:check"]("{}");
  const [name, d] = g.sent[0]; assert.strictEqual(name, "pkesc:result"); assert.strictEqual(d.pages.length, 10);
  assert.ok(d.pages.every((x) => x.open === x.want && !x.err));
});
test("หยุด resource ตอนยังลองอยู่: เลิกจับเวลา · resource อื่นหยุดไม่เกี่ยว", () => {
  const g = boot(() => true); g.on.resourceStop("sixski-hud"); assert.strictEqual(g.timers.size, 1); g.on.resourceStop("Portkey_Esc"); assert.strictEqual(g.timers.size, 0);
});
test("วงล้อ Tab พัง (เกมเก่าไม่มีคำสั่ง): 7 แท็บยังปิดครบ", () => {
  const g = boot((p) => p === "wheel"); assert.strictEqual(g.holds.size, 7); assert.ok(!g.holds.has("wheel"));
});
console.log(`client ${n}/${n}`);
