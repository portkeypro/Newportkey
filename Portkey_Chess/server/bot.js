// =====================================================================
// บอทหมากรุก: ง่าย กลาง ยาก (คำนวณเอง ไม่ใช้โปรแกรมนอก)
// คิดเป็นช่วงสั้นๆ ทีละ 1 การเดิน แล้วพักให้เซิร์ฟทำงานอื่น · หลายโต๊ะเข้าคิวเดียวกัน
// =====================================================================
"use strict";
const R = require("./rules.js");
// กระดาน 0x88: ช่อง = แถว*16 + หลัก · ขาว 1-6 ดำ -1 ถึง -6 (เบี้ย ม้า บิชอป เรือ ควีน คิง)
const KIND = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 }, VAL = [0, 100, 320, 330, 500, 900, 0], MATE = 100000;
const N = [33, 31, 18, 14, -33, -31, -18, -14], D = [17, 15, -17, -15], L = [16, 1, -16, -1], A = [...D, ...L];
const RAYS = [null, null, N, D, L, A, A];
const to88 = (s) => (s >> 3) * 16 + (s & 7), to64 = (s) => (s >> 4) * 8 + (s & 7);
// คะแนนตามตำแหน่ง มองจากฝั่งขาว แถวบนสุด = แถว 8
const TABLE = [null,
  "0 0 0 0 0 0 0 0 50 50 50 50 50 50 50 50 10 10 20 30 30 20 10 10 5 5 10 25 25 10 5 5 0 0 0 20 20 0 0 0 5 -5 -10 0 0 -10 -5 5 5 10 10 -20 -20 10 10 5 0 0 0 0 0 0 0 0",
  "-50 -40 -30 -30 -30 -30 -40 -50 -40 -20 0 0 0 0 -20 -40 -30 0 10 15 15 10 0 -30 -30 5 15 20 20 15 5 -30 -30 0 15 20 20 15 0 -30 -30 5 10 15 15 10 5 -30 -40 -20 0 5 5 0 -20 -40 -50 -40 -30 -30 -30 -30 -40 -50",
  "-20 -10 -10 -10 -10 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 10 10 5 0 -10 -10 5 5 10 10 5 5 -10 -10 0 10 10 10 10 0 -10 -10 10 10 10 10 10 10 -10 -10 5 0 0 0 0 5 -10 -20 -10 -10 -10 -10 -10 -10 -20",
  "0 0 0 0 0 0 0 0 5 10 10 10 10 10 10 5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 0 0 0 5 5 0 0 0",
  "-20 -10 -10 -5 -5 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 5 5 5 0 -10 -5 0 5 5 5 5 0 -5 0 0 5 5 5 5 0 -5 -10 5 5 5 5 5 0 -10 -10 0 5 0 0 0 0 -10 -20 -10 -10 -5 -5 -10 -10 -20",
  "-30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -20 -30 -30 -40 -40 -30 -30 -20 -10 -20 -20 -20 -20 -20 -20 -10 20 20 0 0 0 0 20 20 20 30 10 0 0 10 30 20",
].map((t) => t && t.split(" ").map(Number));
const PST = TABLE.map((t) => { const a = new Int16Array(128); if (t) for (let s = 0; s < 64; s++) a[to88(s)] = t[(7 - (s >> 3)) * 8 + (s & 7)]; return a; });
const mid = (s) => { const f = s & 7, r = s >> 4; return Math.max(3 - f, f - 4) + Math.max(3 - r, r - 4); };   // ห่างจากกลางกระดาน

/** g ของ rules.js -> สถานะที่บอทใช้ */
function load(g) {
  const b = new Int8Array(128); let wk = 0, bk = 0;
  g.board.forEach((p, s) => { if (!p) return; const k = KIND[p.toLowerCase()], q = to88(s); b[q] = p < "a" ? k : -k; if (b[q] === 6) wk = q; if (b[q] === -6) bk = q; });
  const c = g.castle; return { b, us: g.turn === "w" ? 1 : -1, wk, bk, castle: (c.includes("K") ? 1 : 0) | (c.includes("Q") ? 2 : 0) | (c.includes("k") ? 4 : 0) | (c.includes("q") ? 8 : 0), ep: g.ep >= 0 ? to88(g.ep) : -1, nodes: 0, cap: Infinity };
}
function hit(b, s, by) {
  for (const d of by > 0 ? [-15, -17] : [15, 17]) if (!((s + d) & 0x88) && b[s + d] === by) return true;
  for (const d of N) if (!((s + d) & 0x88) && b[s + d] === 2 * by) return true;
  for (let i = 0; i < 8; i++) {
    const d = A[i], slider = i < 4 ? 3 : 4; let t = s + d, first = true;
    while (!(t & 0x88)) { const p = b[t] * by; if (p) { if (p === slider || p === 5 || (first && p === 6)) return true; break; } if (b[t]) break; first = false; t += d; }
  }
  return false;
}
/** รายการเดิน: [จาก, ไป, ตัวที่กิน, พิเศษ, คะแนนเรียง] · พิเศษ 1 = เลื่อนขั้น 2 = กินผ่าน 3 = เข้าป้อม 4 = เบี้ย 2 ช่อง */
function gen(p, caps) {
  const { b, us } = p, out = [], add = (f, t, x, k) => out.push([f, t, x, k, (x ? 10 * VAL[Math.abs(x)] - VAL[Math.abs(b[f])] + 10000 : 0) + (k === 1 ? 9000 : 0)]);
  for (let s = 0; s < 120; s++) {
    if (s & 0x88) { s += 7; continue; }
    const v = b[s] * us; if (v <= 0) continue;
    if (v === 1) {
      const up = 16 * us, last = us > 0 ? 7 : 0, t = s + up, pr = t >> 4 === last ? 1 : 0;
      if (!b[t]) { if (!caps || pr) add(s, t, 0, pr); if (!caps && s >> 4 === (us > 0 ? 1 : 6) && !b[t + up]) add(s, t + up, 0, 4); }
      for (const d of [up - 1, up + 1]) { const q = s + d; if (q & 0x88) continue; if (b[q] * us < 0) add(s, q, b[q], pr); else if (q === p.ep && !b[q]) add(s, q, -us, 2); }
      continue;
    }
    for (const d of RAYS[v]) { let t = s + d; while (!(t & 0x88)) { if (b[t]) { if (b[t] * us < 0) add(s, t, b[t], 0); break; } if (!caps) add(s, t, 0, 0); if (v === 2 || v === 6) break; t += d; } }
    if (v === 6 && !caps) {
      const bits = us > 0 ? p.castle & 3 : p.castle >> 2;
      if (bits && !hit(b, s, -us)) {
        if (bits & 1 && !b[s + 1] && !b[s + 2] && !hit(b, s + 1, -us)) add(s, s + 2, 0, 3);
        if (bits & 2 && !b[s - 1] && !b[s - 2] && !b[s - 3] && !hit(b, s - 1, -us)) add(s, s - 2, 0, 3);
      }
    }
  }
  return out.sort((x, y) => y[4] - x[4]);
}
const LOSE = { 0: 2, 7: 1, 4: 3, 112: 8, 119: 4, 116: 12 };
/** เดิน · คืนฟังก์ชันถอยไม่ได้ (ช้า) จึงคืนค่าเดิมให้ undo ใช้ · null = คิงตัวเองโดนรุก */
function make(p, m) {
  const { b, us } = p, [f, t, x, k] = m, old = [b[f], p.castle, p.ep, p.wk, p.bk];
  b[t] = k === 1 ? 5 * us : b[f]; b[f] = 0;
  if (k === 2) b[t - 16 * us] = 0;
  if (k === 3) { const a = t > f ? t + 1 : t - 2, z = t > f ? t - 1 : t + 1; b[z] = b[a]; b[a] = 0; }
  if (old[0] === 6) p.wk = t; else if (old[0] === -6) p.bk = t;
  p.castle &= ~((LOSE[f] || 0) | (LOSE[t] || 0)); p.ep = k === 4 ? (f + t) >> 1 : -1; p.us = -us;
  if (hit(b, us > 0 ? p.wk : p.bk, -us)) { undo(p, m, old); return null; }
  return old;
}
function undo(p, m, old) {
  const { b } = p, [f, t, x, k] = m, us = -p.us; p.us = us;
  b[f] = old[0]; b[t] = k === 2 ? 0 : x; if (k === 2) b[t - 16 * us] = x;
  if (k === 3) { const a = t > f ? t + 1 : t - 2, z = t > f ? t - 1 : t + 1; b[a] = b[z]; b[z] = 0; }
  p.castle = old[1]; p.ep = old[2]; p.wk = old[3]; p.bk = old[4];
}
/** คะแนนมองจากฝั่งที่ถึงตา */
function score(p) {
  const { b } = p; let v = 0, wm = 0, bm = 0;
  for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const q = b[s]; if (q > 0 && q < 6) { wm += VAL[q]; v += VAL[q] + PST[q][s]; } else if (q < 0 && q > -6) { bm += VAL[-q]; v -= VAL[-q] + PST[-q][s ^ 112]; } }
  if (wm + bm > 2600) v += PST[6][p.wk] - PST[6][p.bk ^ 112];
  else {                                                    // ท้ายเกม: คิงเข้ากลาง ฝั่งนำไล่คิงอีกฝั่งไปริมกระดาน
    v += 6 * (mid(p.bk) - mid(p.wk)); const near = Math.abs((p.wk >> 4) - (p.bk >> 4)) + Math.abs((p.wk & 7) - (p.bk & 7));
    if (wm > bm + 300) v += 12 * mid(p.bk) + 5 * (14 - near); else if (bm > wm + 300) v -= 12 * mid(p.wk) + 5 * (14 - near);
  }
  return v * p.us;
}
const STOP = {};
function quiet(p, a, z) {
  if (++p.nodes > p.cap) throw STOP;
  const s = score(p); if (s >= z) return s; if (s > a) a = s;
  for (const m of gen(p, true)) { const o = make(p, m); if (!o) continue; let v; try { v = -quiet(p, -z, -a); } finally { undo(p, m, o); } if (v >= z) return v; if (v > a) a = v; }
  return a;
}
function search(p, depth, a, z, ply) {
  if (depth <= 0) return quiet(p, a, z);
  if (++p.nodes > p.cap) throw STOP;
  let any = false;
  for (const m of gen(p, false)) { const o = make(p, m); if (!o) continue; any = true; let v; try { v = -search(p, depth - 1, -z, -a, ply + 1); } finally { undo(p, m, o); } if (v >= z) return v; if (v > a) a = v; }
  return any ? a : hit(p.b, p.us > 0 ? p.wk : p.bk, -p.us) ? ply - MATE : 0;
}

// ลึกสุด · จำนวนช่วงที่คิดได้ · สุ่มคะแนน (100 = เบี้ย 1 ตัว) · โอกาสเดินมั่ว
const LEVELS = { easy: { name: "ง่าย", depth: 1, slices: 60, noise: 130, wild: 0.2 }, mid: { name: "กลาง", depth: 2, slices: 120, noise: 30, wild: 0 }, hard: { name: "ยาก", depth: 5, slices: 160, noise: 4, wild: 0 } };
const CAP = 5000, REST_MS = 15;              // ช่วงละไม่เกินกี่ตำแหน่ง · พักระหว่างช่วง

/** สร้างงานคิด: เรียก step() ซ้ำจนคืน true แล้วอ่าน best */
function job(g, level, rand = Math.random) {
  const L2 = LEVELS[level], p = load(g), seen = new Map();
  let list = R.legal(g).filter((m) => !m.promo || m.promo === "q").map((m) => {
    const f = to88(m.from), t = to88(m.to), k = m.promo ? 1 : m.ep ? 2 : m.castle ? 3 : m.two ? 4 : 0, x = k === 2 ? -p.us : p.b[t], c = { ...g, board: g.board.slice(), seen: { ...g.seen } };
    R.move(c, m.from, m.to, m.promo); const n = Math.max(0, ...Object.values(c.seen)), end = R.result(c);
    seen.set(f * 128 + t, end && !end.win ? 2 : n >= 2 ? 1 : 0);
    return { m, k: [f, t, x, k, 0], v: x ? 10 * VAL[Math.abs(x)] - VAL[Math.abs(p.b[f])] : 0, noise: (rand() - 0.5) * 2 * L2.noise };
  }).sort((a, b) => b.v - a.v);
  const j = { best: list.length ? list[0].m : null, value: 0, depth: 0, used: 0 };
  if (list.length > 1 && rand() < L2.wild) { j.best = list[Math.floor(rand() * list.length)].m; list = []; }
  let d = 1, i = 0, top = -Infinity, pick = null;
  j.step = () => {
    if (list.length < 2 || j.used++ >= L2.slices) return true;
    const c = list[i], o = make(p, c.k); let v;
    if (!o) return true;                                    // ไม่ควรเกิด (rules กรองแล้ว)
    p.nodes = 0; p.cap = CAP;
    try { const lo = top === -Infinity ? -MATE * 2 : top - 2 * L2.noise - 1; v = -search(p, d - 1, -MATE * 2, -lo, 1); } catch (e) { if (e !== STOP) throw e; v = null; } finally { undo(p, c.k, o); }
    if (v === null) { if (d > 1) return true; v = -9000; }   // ลึกเกินงบ: ใช้ผลชั้นก่อนหน้า
    const rep = seen.get(c.k[0] * 128 + c.k[1]); if (rep === 2) v = 0; else if (rep === 1 && v > 50) v -= 60;
    c.v = v + c.noise;
    if (pick === null || c.v > pick.v) pick = c;
    if (v > top) top = v;
    if (++i < list.length) return false;
    list.sort((a, b) => b.v - a.v); j.best = pick.m; j.value = pick.v; j.depth = d;
    if (++d > L2.depth || Math.abs(top) > MATE - 100) return true;
    i = 0; top = -Infinity; pick = null; return false;
  };
  return j;
}
const queue = []; let timer = null;
function run() {
  timer = null; const q = queue.shift(); if (!q) return;
  let done = true; try { done = q.dead() || q.job.step(); } catch (e) { console.error(`[Portkey_Chess] bot: ${e && e.stack}`); }
  if (!done) queue.push(q); else if (!q.dead()) { try { q.cb(q.job.best); } catch (e) { console.error(`[Portkey_Chess] bot: ${e && e.stack}`); } }
  if (queue.length && !timer) timer = setTimeout(run, REST_MS);
}
/** คิดแล้วเรียก cb(การเดิน) · dead() = เลิกคิดแล้ว */
function think(g, level, dead, cb) { queue.push({ job: job(g, level), dead, cb }); if (!timer) timer = setTimeout(run, REST_MS); }
/** คะแนนของสี c (บวก = ได้เปรียบ) */
function evalFor(g, c) { const p = load(g); p.cap = 20000; let v; try { v = quiet(p, -MATE * 2, MATE * 2); } catch { v = score(p); } return g.turn === c ? v : -v; }
module.exports = { LEVELS, job, think, evalFor, load, gen, make, undo };
