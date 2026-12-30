// เทสกติกา: node test/rules.test.js
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), R = require("../server/rules.js");
let n = 0; const ok = (name, f) => { try { f(); n++; } catch (e) { console.error("ไม่ผ่าน:", name); throw e; } };
let sd = 7; const rnd = () => (sd = (sd * 48271) % 2147483647) / 2147483647;
const G = (hands, more = {}) => ({ hands, out: hands.map(() => false), pile: [], turn: 0, last: -1, ...more });
ok("สำรับละ 24 รูป มีไฟล์ภาพครบ สำรับขาวมีที่มาทุกใบ", () => {
  for (const k of ["b", "w"]) { assert.equal(new Set(R.DECKS[k].names).size, 24); for (let i = 0; i < 24; i++) assert(fs.statSync(path.join(__dirname, `../ui/img/${k}${String(i).padStart(2, "0")}.webp`)).size > 5000); }
  assert.equal(R.DECKS.w.from.length, 24);
});
ok("สุ่ม 8 รูปได้ครบเสมอ รูปคล้ายกันไม่ออกคู่กัน และได้ออกทุกรูป", () => {
  for (const k of ["b", "w"]) { const seen = new Set(); for (let i = 0; i < 3000; i++) { const p = R.pick(k, rnd); assert.equal(new Set(p).size, 8); for (const g of R.DECKS[k].alike) assert(p.filter((x) => g.includes(x)).length < 2); p.forEach((x) => seen.add(x)); } assert.equal(seen.size, 24); }
});
ok("แจก 48 ใบเท่าๆ กัน 2-6 คน", () => { for (let p = 2; p <= 6; p++) { const g = R.create(p, rnd), c = g.hands.map((h) => h.length); assert.equal(c.reduce((a, b) => a + b), 48); assert(Math.max(...c) - Math.min(...c) <= 1); for (let k = 0; k < 8; k++) assert.equal(g.hands.flat().filter((x) => x === k).length, 6); } });
ok("รูปซ้ำ ได้ทั้งกองและได้เปิดต่อ", () => { const g = G([[1, 2], [1, 3], [4]]); R.flip(g); assert(!R.matched(g)); R.next(g); R.flip(g); assert(R.matched(g)); assert.equal(R.take(g, 2), 2); assert.deepEqual([g.hands[2], g.turn, g.pile.length, R.matched(g)], [[4, 1, 1], 2, 0, false]); });
ok("ค่าปรับลงใต้กอง ไม่ทำให้กลายเป็นรูปซ้ำ", () => { const g = G([[1, 9], [1, 1, 5]]); R.flip(g); assert.equal(R.fine(g, 1), 2); assert.equal(g.pile.at(-1), 1); assert(!R.matched(g)); assert.equal(R.fine(G([[1], [2]]), 0), 1); });
ok("กองไหม้: ไพ่หายไปจากเกม", () => { const g = G([[1], [2]], { pile: Array(15).fill(3) }); assert(R.full(g)); assert.equal(R.burn(g), 15); assert(!R.full(g)); });
ok("ไพ่หมดตกรอบ ข้ามตา · หมดพร้อมกัน คนเปิดใบสุดท้ายชนะ", () => {
  const g = G([[1], [], [2]]); assert.deepEqual(R.sweep(g), [1]); R.next(g); assert.equal(g.turn, 2); const h = G([[], [], []], { last: 1 }); assert.deepEqual(R.sweep(h), [0, 2]); assert.deepEqual(R.alive(h), [1]);
  const d = G([[1], [2], [3]]); R.drop(d, 0); R.next(d); assert.deepEqual([d.turn, R.alive(d)], [1, [1, 2]]); assert.deepEqual(R.leaders(G([[1, 2], [3], [4, 5]])), [0, 2]);
});
ok("เล่นจนจบ 2,000 ตา: ไพ่ไม่งอกไม่หาย และจบเสมอ", () => {
  for (let k = 0; k < 2000; k++) {
    const p = 2 + (k % 5), g = R.create(p, rnd); let burnt = 0, i = 0;
    for (; i < 5000 && R.alive(g).length > 1; i++) { R.sweep(g); if (R.alive(g).length < 2) break; if (g.out[g.turn]) R.next(g); assert(R.flip(g) >= 0); R.next(g); const l = R.alive(g); if (rnd() < 0.05) R.fine(g, l[Math.floor(rnd() * l.length)]); if (R.matched(g) && rnd() < 0.7) R.take(g, l[Math.floor(rnd() * l.length)]); else if (R.full(g)) burnt += R.burn(g); assert.equal(g.hands.flat().length + g.pile.length + burnt, 48); }
    assert(i < 5000);
  }
});
console.log(`rules: ผ่าน ${n} ข้อ`);
