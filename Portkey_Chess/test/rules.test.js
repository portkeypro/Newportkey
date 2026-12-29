// เทสกติกา: node test/rules.test.js · นับจำนวนการเดินเทียบกับตัวเลขมาตรฐานของโลกหมากรุก (perft)
"use strict";
const assert = require("node:assert"), R = require("../server/rules.js");
let n = 0; const ok = (name, f) => { try { f(); n++; } catch (e) { console.error("ไม่ผ่าน:", name); throw e; } };
const clone = (g) => ({ ...g, board: g.board.slice(), seen: { ...g.seen } });
const perft = (g, d) => { const l = R.legal(g); if (d === 1) return l.length; let t = 0; for (const m of l) { const c = clone(g); assert(R.move(c, m.from, m.to, m.promo)); t += perft(c, d - 1); } return t; };
const s = (x) => "abcdefgh".indexOf(x[0]) + (Number(x[1]) - 1) * 8;
const play = (g, ...list) => list.map((m) => { const r = R.move(g, s(m), s(m.slice(2)), m[4]); assert(r, m); return r; });
for (const [name, fen, counts] of [
  ["ตั้งต้น", R.START, [20, 400, 8902]],
  ["Kiwipete (เข้าป้อม กินผ่าน)", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", [48, 2039]],
  ["ตรึงคิงแถวกินผ่าน", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", [14, 191, 2812]],
  ["เลื่อนขั้น", "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", [6, 264, 9467]],
  ["เลื่อนขั้นพร้อมรุก", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", [44, 1486]],
]) ok(`นับการเดิน: ${name}`, () => counts.forEach((c, i) => assert.equal(perft(R.create(fen), i + 1), c)));
ok("รุกฆาตเร็วสุด", () => { const g = R.create(); play(g, "f2f3", "e7e5", "g2g4", "d8h4"); assert.deepEqual(R.result(g), { win: "b", why: "mate" }); });
ok("อับ", () => assert.deepEqual(R.result(R.create("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1")), { win: null, why: "stalemate" }));
ok("ซ้ำ 3 ครั้ง", () => { const g = R.create(), l = ["g1f3", "g8f6", "f3g1", "f6g8"]; play(g, ...l); assert.equal(R.result(g), null); play(g, ...l); assert.equal(R.result(g).why, "repeat"); });
ok("50 ตา", () => { const g = R.create("7k/8/8/8/8/8/8/R6K w - - 99 80"); play(g, "a1a2"); assert.equal(R.result(g).why, "fifty"); });
ok("หมากไม่พอ", () => { for (const [f, d] of [["7k/8/8/8/8/8/8/7K", 1], ["7k/8/8/8/8/8/8/B6K", 1], ["7k/8/8/8/8/8/8/N6K", 1], ["7k/8/8/8/8/8/8/R6K", 0], ["7k/8/8/8/8/8/8/P6K", 0], ["b6k/8/8/8/8/8/8/1B5K", 1], ["1b5k/8/8/8/8/8/8/1B5K", 0]]) assert.equal((R.result(R.create(`${f} w - - 0 1`)) || {}).why === "material", !!d, f); });
ok("กินผ่าน เข้าป้อม เลื่อนขั้น บอกตัวที่ต้องขยับครบ", () => {
  const g = R.create(); play(g, "e2e4", "a7a6", "e4e5", "d7d5"); assert.equal(play(g, "e5d6")[0].taken, s("d5")); assert.equal(g.board[s("d5")], null);
  const c = R.create("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"); assert.deepEqual(play(c, "e1g1", "e8c8").map((x) => x.rook), [[7, 5], [56, 59]]); assert.equal(c.castle, "");
  const p = R.create("7k/P7/8/8/8/8/8/7K w - - 0 1"); assert.equal(play(p, "a7a8n")[0].promo, "n"); assert.equal(p.board[56], "N");
});
ok("เดินผิดกติกาไม่ได้", () => { const g = R.create(), b = g.board.join(); for (const [a, z] of [[12, 36], [4, 12], [52, 36], [-1, 99], [30, 31], [undefined, null]]) assert.equal(R.move(g, a, z), null); assert.equal(g.board.join(), b); });
process.stdout.write(`rules.test: ${n} ผ่านทั้งหมด\n`);
