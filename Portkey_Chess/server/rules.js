// =====================================================================
// กติกาหมากรุกสากล (ไม่ยุ่งกับเกม ใช้เทสแยกได้)
// ช่อง 0-63 = แถว*8 + หลัก (a1 = 0, h8 = 63) · ตัวพิมพ์ใหญ่ = ขาว ตัวพิมพ์เล็ก = ดำ
// =====================================================================
"use strict";
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], LINE = [[1, 0], [-1, 0], [0, 1], [0, -1]], ALL = [...DIAG, ...LINE];
const JUMP = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const PROMO = ["q", "r", "b", "n"];
const isWhite = (p) => p >= "A" && p <= "Z";
const colorOf = (p) => (p ? (isWhite(p) ? "w" : "b") : null);
const other = (c) => (c === "w" ? "b" : "w");
const sqName = (s) => "abcdefgh"[s & 7] + ((s >> 3) + 1);
const step = (s, df, dr) => { const f = (s & 7) + df, r = (s >> 3) + dr; return f < 0 || f > 7 || r < 0 || r > 7 ? -1 : r * 8 + f; };

function parse(fen) {
  const [rows, turn, castle, ep, half, full] = fen.split(" "), board = Array(64).fill(null);
  rows.split("/").forEach((row, i) => { let f = 0; for (const ch of row) { if (ch >= "1" && ch <= "8") f += Number(ch); else board[(7 - i) * 8 + f++] = ch; } });
  return { board, turn, castle: castle === "-" ? "" : castle, ep: ep === "-" ? -1 : "abcdefgh".indexOf(ep[0]) + (Number(ep[1]) - 1) * 8, half: Number(half) || 0, full: Number(full) || 1, seen: {} };
}
/** เกมใหม่ */
function create(fen = START) { const g = parse(fen); g.seen[posKey(g)] = 1; return g; }

function attacked(board, s, by) {
  const is = (t, p) => t >= 0 && board[t] && board[t] === (by === "w" ? p.toUpperCase() : p);
  const back = by === "w" ? -1 : 1;
  if (is(step(s, -1, back), "p") || is(step(s, 1, back), "p")) return true;
  if (JUMP.some(([f, r]) => is(step(s, f, r), "n")) || ALL.some(([f, r]) => is(step(s, f, r), "k"))) return true;
  const ray = (dirs, a) => dirs.some(([f, r]) => { let t = step(s, f, r); while (t >= 0 && !board[t]) t = step(t, f, r); return is(t, a) || is(t, "q"); });
  return ray(DIAG, "b") || ray(LINE, "r");
}
const kingAt = (board, c) => board.indexOf(c === "w" ? "K" : "k");
const inCheck = (g, c = g.turn) => attacked(g.board, kingAt(g.board, c), other(c));

/** การเดินทั้งหมดก่อนกรองเรื่องคิงโดนรุก */
function pseudo(g) {
  const { board, turn } = g, out = [], up = turn === "w" ? 1 : -1, home = turn === "w" ? 1 : 6, last = turn === "w" ? 7 : 0;
  const pawn = (from, to, x) => { if (to >> 3 === last) for (const promo of PROMO) out.push({ from, to, promo, ...x }); else out.push({ from, to, ...x }); };
  for (let from = 0; from < 64; from++) {
    const p = board[from]; if (!p || colorOf(p) !== turn) continue;
    const k = p.toLowerCase();
    if (k === "p") {
      const one = step(from, 0, up);
      if (one >= 0 && !board[one]) { pawn(from, one); const two = step(one, 0, up); if (from >> 3 === home && !board[two]) out.push({ from, to: two, two: true }); }
      for (const df of [-1, 1]) { const t = step(from, df, up); if (t < 0) continue; if (board[t] && colorOf(board[t]) !== turn) pawn(from, t); else if (t === g.ep) out.push({ from, to: t, ep: true }); }
    } else {
      for (const [f, r] of k === "n" ? JUMP : k === "b" ? DIAG : k === "r" ? LINE : ALL) {
        let t = step(from, f, r);
        while (t >= 0) { if (!board[t]) out.push({ from, to: t }); else { if (colorOf(board[t]) !== turn) out.push({ from, to: t }); break; } if (k === "n" || k === "k") break; t = step(t, f, r); }
      }
      if (k === "k") {
        const foe = other(turn), K = turn === "w" ? "K" : "k", Q = turn === "w" ? "Q" : "q";
        const free = (...s) => s.every((x) => !board[x]), safe = (...s) => s.every((x) => !attacked(board, x, foe));
        if (g.castle.includes(K) && free(from + 1, from + 2) && safe(from, from + 1, from + 2)) out.push({ from, to: from + 2, castle: "k" });
        if (g.castle.includes(Q) && free(from - 1, from - 2, from - 3) && safe(from, from - 1, from - 2)) out.push({ from, to: from - 2, castle: "q" });
      }
    }
  }
  return out;
}
/** กระดานหลังเดิน + รายละเอียดที่ต้องไปขยับตัวหมากจริง */
function boardAfter(g, m) {
  const board = g.board.slice(), p = board[m.from], fx = { from: m.from, to: m.to, piece: p, taken: -1, rook: null };
  if (m.ep) { fx.taken = m.to + (g.turn === "w" ? -8 : 8); board[fx.taken] = null; } else if (board[m.to]) fx.taken = m.to;
  board[m.from] = null; board[m.to] = m.promo ? (g.turn === "w" ? m.promo.toUpperCase() : m.promo) : p;
  if (m.castle) { const a = m.castle === "k" ? m.to + 1 : m.to - 2, b = m.castle === "k" ? m.to - 1 : m.to + 1; board[b] = board[a]; board[a] = null; fx.rook = [a, b]; }
  return { board, fx };
}
function legal(g) { return pseudo(g).filter((m) => { const b = boardAfter(g, m).board; return !attacked(b, kingAt(b, g.turn), other(g.turn)); }); }
/** ตำแหน่งเดียวกัน = กระดาน ตาใคร สิทธิ์เข้าป้อม และเบี้ยกินผ่านที่กินได้จริง */
function posKey(g) {
  const ep = g.ep >= 0 && legal(g).some((m) => m.ep) ? g.ep : "-";
  return `${g.board.map((p) => p || ".").join("")}|${g.turn}|${g.castle}|${ep}`;
}
const LOSE = { 0: "Q", 7: "K", 4: "KQ", 56: "q", 63: "k", 60: "kq" };
/** เดิน 1 ตา (from, to, promo) · ผิดกติกา = null */
function move(g, from, to, promo) {
  const list = legal(g).filter((x) => x.from === from && x.to === to);
  const m = list.find((x) => !x.promo || x.promo === (promo || "q")); if (!m) return null;
  const { board, fx } = boardAfter(g, m), pawn = fx.piece.toLowerCase() === "p";
  g.board = board;
  for (const s of [from, to]) for (const c of LOSE[s] || "") g.castle = g.castle.replace(c, "");
  g.ep = m.two ? (from + to) / 2 : -1;
  g.half = pawn || fx.taken >= 0 ? 0 : g.half + 1;
  if (g.turn === "b") g.full++;
  g.turn = other(g.turn);
  if (!g.half) g.seen = {};
  const k = posKey(g); g.seen[k] = (g.seen[k] || 0) + 1;
  return { ...fx, promo: m.promo || null, castle: m.castle || null };
}
/** เหลือหมากไม่พอรุกฆาต */
function dead(board) {
  const rest = []; board.forEach((p, s) => { if (p && p.toLowerCase() !== "k") rest.push([p.toLowerCase(), s]); });
  if (!rest.length) return true;
  if (rest.length === 1) return rest[0][0] === "b" || rest[0][0] === "n";
  return rest.every(([p]) => p === "b") && new Set(rest.map(([, s]) => ((s >> 3) + (s & 7)) % 2)).size === 1;
}
const bareKing = (board, c) => !board.some((p) => p && colorOf(p) === c && p.toLowerCase() !== "k");
/** จบหรือยัง: null หรือ { win: "w"|"b"|null, why } */
function result(g) {
  if (!legal(g).length) return inCheck(g) ? { win: other(g.turn), why: "mate" } : { win: null, why: "stalemate" };
  if (dead(g.board)) return { win: null, why: "material" };
  if (Object.values(g.seen).some((n) => n >= 3)) return { win: null, why: "repeat" };
  if (g.half >= 100) return { win: null, why: "fifty" };
  return null;
}
module.exports = { START, create, legal, move, inCheck, result, bareKing, kingAt, colorOf, other, sqName };
