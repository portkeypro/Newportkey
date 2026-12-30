// =====================================================================
// กติกาไพ่ไฟตำนาน (ไม่ยุ่งกับเกม เงิน หรือเวลา) · เทสด้วย node test/rules.test.js
// 48 ใบ = 8 รูป รูปละ 6 ใบ · เปิดทีละใบลงกอง · รูปซ้ำกับใบก่อนหน้า ตบเร็วสุดได้ทั้งกอง
// กองครบ 15 ใบไม่มีใครได้ = ไหม้หมด · ไพ่หมดมือตกรอบ
// =====================================================================
"use strict";
const KINDS = 8, COPIES = 6, CAP = 15, FINE = 2;

// รูปที่ท่าทางคล้ายกัน ไม่ออกในตาเดียวกัน (เลขตรงกับไฟล์ ui/img/bNN, wNN)
const DECKS = {
  b: { name: "สำรับสัตว์ในตำนาน", names: ["กริฟฟิน", "มังกร", "ฮิปโปกริฟฟ์", "สฟิงซ์", "โทรลล์", "หมึกยักษ์", "ฟีนิกซ์", "ยูนิคอร์น", "เพกาซัส", "มิโนทอร์", "ไซคลอปส์", "หมาสามหัว", "เซนทอร์", "ชาวเงือก", "มนุษย์หมาป่า", "การ์กอยล์", "ค็อกคาทริซ", "กรีนแมน", "พิกซี่", "ฮาร์ปี", "โกเลม", "วอลเปอร์ทิงเกอร์", "ฮิปโปแคมปัส", "ไคเมร่า"],
    alike: [[0, 3, 15, 21], [2, 8, 22, 12], [4, 9, 10, 20], [1, 16], [6, 19]] },
  w: { name: "สำรับพ่อมดแม่มดในตำนาน", names: ["เมอร์ลิน", "มอร์แกน เลอเฟย์", "เซอร์ซี", "เมเดีย", "บาบายากา", "เฮคาที", "ไวนาเมยเนน", "สตรีแห่งทะเลสาบ", "ด็อกเตอร์เฟาสต์", "เฮอร์มีส ทริสเมจิสตัส", "มาเธอร์ชิปตัน", "ลูฮี", "ทาลิเอซิน", "คาสซานดรา", "ออร์ฟิอุส", "ซิมอน มากุส", "นิโคลัส ฟลาเมล", "พาราเซลซัส", "อากริปปา", "ปโตเลมี", "จอห์น ดี", "นอสตราดามุส", "อาเบะ โนะ เซเมย์", "มารี ลาโว"],
    from: ["ตำนานเวลส์", "ตำนานอาเธอร์", "ตำนานกรีก", "ตำนานกรีก", "นิทานรัสเซีย", "เทพีเวทมนตร์กรีก", "ตำนานฟินแลนด์", "ตำนานอาเธอร์", "ตำนานเยอรมัน", "ตำนานเล่นแร่แปรธาตุ", "ตำนานอังกฤษ", "ตำนานฟินแลนด์", "ตำนานเวลส์", "ตำนานกรีก", "ตำนานกรีก", "ตำนานคริสต์ยุคแรก", "ฝรั่งเศส ศตวรรษที่ 14", "สวิส ศตวรรษที่ 16", "เยอรมัน ศตวรรษที่ 16", "อียิปต์ ศตวรรษที่ 2", "อังกฤษ ศตวรรษที่ 16", "ฝรั่งเศส ศตวรรษที่ 16", "ญี่ปุ่น ศตวรรษที่ 10", "นิวออร์ลีนส์ ศตวรรษที่ 19"],
    alike: [[1, 2], [4, 10], [12, 14], [16, 17], [18, 8], [20, 21], [13, 15], [6, 0]] },
};

function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/** สุ่ม 8 รูปจากสำรับ ไม่เอารูปที่คล้ายกันมาคู่กัน */
function pick(deck, rnd = Math.random) {
  const d = DECKS[deck], out = [];
  for (const k of shuffle(d.names.map((_, i) => i), rnd)) {
    if (out.length === KINDS) break;
    if (!d.alike.some((g) => g.includes(k) && g.some((x) => out.includes(x)))) out.push(k);
  }
  return out;
}
/** เริ่มตาใหม่: แจกคว่ำเท่าๆ กัน เศษแจกจากคนแรกไป */
function create(players, rnd = Math.random) {
  const all = []; for (let k = 0; k < KINDS; k++) for (let i = 0; i < COPIES; i++) all.push(k);
  shuffle(all, rnd);
  const hands = Array.from({ length: players }, () => []);
  all.forEach((c, i) => hands[i % players].push(c));
  return { hands, out: hands.map(() => false), pile: [], turn: Math.floor(rnd() * players), last: -1 };
}
const alive = (g) => g.hands.map((_, i) => i).filter((i) => !g.out[i]);
const matched = (g) => !!g.match;               // ใบล่าสุดซ้ำกับใบก่อนหน้า (ไพ่ค่าปรับที่สอดใต้กองไม่นับ)
const full = (g) => g.pile.length >= CAP;
/** เปิดไพ่ใบบนสุดของคนที่ถึงตา · คืนรูปที่เปิด */
function flip(g) { const c = g.hands[g.turn].shift(); if (c === undefined) return -1; g.match = g.pile.length > 0 && g.pile[g.pile.length - 1] === c; g.pile.push(c); g.last = g.turn; return c; }
/** ได้ทั้งกอง: ไพ่ไปอยู่ใต้มือ และได้เปิดคนต่อไป */
function take(g, i) { const n = g.pile.length; g.hands[i].push(...g.pile); g.pile = []; g.match = false; g.turn = i; return n; }
/** กดผิด: เสียไพ่ลงใต้กอง (ใบบนสุดยังเป็นใบเดิม) */
function fine(g, i) { const c = g.hands[i].splice(0, FINE); g.pile.unshift(...c); return c.length; }
function burn(g) { const n = g.pile.length; g.pile = []; g.match = false; return n; }
/** คนออกกลางเกม: ไพ่ในมือหายไปด้วย */
function drop(g, i) { g.out[i] = true; g.hands[i] = []; }
/** คนที่ไพ่หมดตกรอบ · หมดพร้อมกันทุกคน = คนเปิดใบสุดท้ายชนะ · คืนรายชื่อที่ตกรอบ */
function sweep(g) {
  const live = alive(g), dead = live.filter((i) => !g.hands[i].length);
  const gone = dead.length === live.length ? dead.filter((i) => i !== (dead.includes(g.last) ? g.last : dead[0])) : dead;
  for (const i of gone) g.out[i] = true;
  return gone;
}
/** ส่งตาให้คนถัดไปที่ยังไม่ตกรอบ */
function next(g) { const n = g.hands.length; for (let k = 1; k <= n; k++) { const i = (g.turn + k) % n; if (!g.out[i]) { g.turn = i; return; } } }
/** คนที่ไพ่เยอะสุด · เท่ากัน = คืนหลายคน */
function leaders(g) { const l = alive(g), m = Math.max(...l.map((i) => g.hands[i].length)); return l.filter((i) => g.hands[i].length === m); }

module.exports = { KINDS, COPIES, CAP, FINE, DECKS, pick, create, alive, matched, full, flip, take, fine, burn, drop, sweep, next, leaders };
