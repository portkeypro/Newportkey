// เทสบอท: node test/bot.test.js
"use strict";
const assert = require("node:assert"), R = require("../server/rules.js"), B = require("../server/bot.js");
let n = 0; const ok = (name, f) => { try { f(); n++; } catch (e) { process.stdout.write(`ไม่ผ่าน: ${name}\n`); throw e; } };
let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let slow = 0; const best = (g, lv) => { const j = B.job(g, lv, rand); for (;;) { const t = performance.now(), d = j.step(); slow = Math.max(slow, performance.now() - t); if (d) return j; } };
ok("จำนวนการเดินตรงกับกติกา (นับลึก 3 ชั้น)", () => {
  const perft = (p, d) => { if (!d) return 1; let c = 0; for (const m of B.gen(p, false)) { const o = B.make(p, m); if (!o) continue; c += perft(p, d - 1) * 1; B.undo(p, m, o); } return c; };
  assert.equal(perft(B.load(R.create()), 3), 8902); assert.equal(perft(B.load(R.create("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1")), 2), 2039); assert.equal(perft(B.load(R.create("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1")), 4), 43238);
});
ok("ยากเห็นรุกฆาตในตาเดียวและสองตา · ไม่ปล่อยควีนให้กินฟรี", () => {
  assert.equal(R.sqName(best(R.create("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1"), "hard").best.to), "d8");
  const g = R.create("7k/8/8/8/8/8/R7/1R4K1 w - - 0 1"); let m = best(g, "hard").best; R.move(g, m.from, m.to); const r = R.legal(g)[0]; R.move(g, r.from, r.to); m = best(g, "hard").best; R.move(g, m.from, m.to); assert.equal(R.result(g).why, "mate");
  assert.equal(R.sqName(best(R.create("rnb1kbnr/pppp1ppp/8/4p1q1/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 1"), "mid").best.to), "g5");
});
ok("เล่นจนจบได้ทุกระดับ เดินถูกกติกาตลอด · ยากชนะง่าย", () => {
  const play = (w, b) => { const g = R.create(); for (let i = 0; i < 160; i++) { const r = R.result(g); if (r) return r.win; const m = best(g, g.turn === "w" ? w : b).best; assert(R.move(g, m.from, m.to, m.promo), JSON.stringify(m)); } return B.evalFor(g, "w") > 500 ? "w" : B.evalFor(g, "b") > 500 ? "b" : null; };
  assert.equal(play("hard", "easy"), "w"); assert.equal(play("easy", "hard"), "b"); assert.equal(play("mid", "easy"), "w");
});
ok("ประเมินว่าใครได้เปรียบ", () => { assert(B.evalFor(R.create("4k3/8/8/8/8/8/8/Q3K3 b - - 0 1"), "w") > 500); assert(B.evalFor(R.create("4k3/8/8/8/8/8/8/Q3K3 w - - 0 1"), "b") < -500); });
process.stdout.write(`bot.test: ${n} ผ่านทั้งหมด (ช่วงคิดนานสุด ${slow.toFixed(0)} ms)\n`);
