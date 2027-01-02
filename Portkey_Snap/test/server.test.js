// เทสจำลองเซิร์ฟ ArcaneMP: node test/server.test.js (ไม่ต้องเข้าเกม) · เวลาในเทสเดินเอง ไม่ต้องรอจริง
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pksnap-")); process.env.PKSNAP_DATA_DIR = DATA;
let now = Date.parse("2026-12-30T05:00:00Z"), seq = 0; const jobs = new Map();
Date.now = () => now;
global.setTimeout = (f, ms = 0) => { jobs.set(++seq, { f, at: now + ms }); return seq; };
global.setInterval = (f, ms) => { jobs.set(++seq, { f, at: now + ms, every: ms }); return seq; };
global.clearTimeout = global.clearInterval = (h) => { jobs.delete(h); };
function go(ms) { const end = now + ms; for (;;) { let k = null, j = null; for (const [a, b] of jobs) if (b.at <= end && (!j || b.at < j.at)) { k = a; j = b; } if (!j) break; now = Math.max(now, j.at); if (j.every) j.at += j.every; else jobs.delete(k); j.f(); } now = end; }
const errors = []; console.error = (...a) => errors.push(a.join(" ")); console.warn = console.error; const print = console.log; console.log = () => {};
const on = new Map(), client = new Map(), pages = new Map(), chat = [], money = new Map(), wos = new Map(), bodies = new Map(), snd = [], items = new Map(), menus = new Map();
let players = [], payFail = null, seatOk = true, pid = 0;
const add = (m, n, f) => { if (!m.has(n)) m.set(n, []); m.get(n).push(f); }, fire = (n, ...a) => (on.get(n) || []).forEach((f) => f(...a));
global.Events = { on: (n, f) => add(on, n, f), onClient: (n, f) => add(client, n, f) };
global.PlayerManager = { getAll: () => players };
global.Chat = { sendToPlayer: (p, t) => chat.push(t) };
global.Imports = { get: () => null };
global.WorldObject = { create: (k, m, o) => { assert([o.x, o.y, o.z, o.yaw].every(Number.isFinite)); const w = { modelPath: m, position: o, setVirtualWorld() {} }; wos.set(k, w); return w; }, destroy: (k) => wos.delete(k) };
global.WorldObjectManager = { getAll: () => [...wos.values()] };
global.Character = { create: (k, id, o) => { assert([o.x, o.y, o.z, o.yaw].every(Number.isFinite)); const c = { id, ...o, setVirtualWorld() {}, playClip(q) { c.clip = q; } }; bodies.set(k, c); return c; }, destroy: (k) => bodies.delete(k) };
global.Audio = { playSoundAt: (e) => snd.push(e) };
const sx = { registerPerms: () => 1, registerPage: (d) => { pages.set(d.id, d); return true; }, unregisterPage: (id) => pages.delete(id), can: (p) => !!p.admin, log() {}, refreshPage() {}, charName: (p) => p.nickname };
const bag = { addMoney: (p, n) => { if (payFail === p.char && n < 0) return { ok: false, msg: "กระเป๋าเสีย" }; const m = money.get(p.char) || 0; if (n < 0 && m < -n) return { ok: false, msg: "ไม่พอ" }; money.set(p.char, m + n); return { ok: true }; }, money: (p) => money.get(p.char) || 0, currency: () => "ซิกเกิล", closeBag() {}, count: () => 1, give: () => ({ ok: true }), ensureItem: (id, d) => items.set(id, d), registerItemMenu: (id, m) => menus.set(id, m), unregisterItemMenu: (id) => menus.delete(id) };
let chess = null, API = null; global.Exports = { register: (n, a) => { API = a; }, get: (r) => (r === "Portkey_Chess" ? chess : r === "sixski-admin" ? sx : r === "Portkey_Bag" ? bag : null) };
function join(char, x = 0, y = 0, more = {}) {
  const p = { id: ++pid, char, nickname: `คน${char}`, virtualWorld: 0, at: { x, y, z: 95 }, lag: 40, sent: [], location() { return { ...this.at, areaId: "Overland" }; },
    emit(n, j) { const d = JSON.parse(j); this.sent.push([n.replace("pksnap:", ""), d]); if (n === "pksnap:sit") setTimeout(() => from("sat", p, { ok: seatOk }), 100); if (n === "pksnap:card") { setTimeout(() => from("ack", p, { n: d.n }), p.lag * 2); if (p.onCard) p.onCard(d); } },
    moves: 0, moveTo(X, Y, z) { p.moves++; setTimeout(() => { p.at = { x: X, y: Y, z }; fire("playerMoveEnded", p, "pksnap", "arrived"); }, 400); return true; }, stopMoving() {}, ...more };
  players.push(p); fire("hmp:character:loaded", { player: p, character: { id: char, firstName: `คน${char}` } }); if (!money.has(char)) money.set(char, 1000); return p;
}
const quit = (p) => { players = players.filter((x) => x !== p); fire("playerDisconnect", p); fire("playerDisconnected", p); };
const from = (n, p, d = {}) => client.get(`pksnap:${n}`).forEach((f) => f(p, JSON.stringify(d)));
const all = (p, n) => p.sent.filter((x) => x[0] === n).map((x) => x[1]), last = (p, n) => all(p, n).at(-1) || null;
let n = 0; const ok = (name, f) => { try { f(); assert.deepEqual(errors, []); n++; } catch (e) { process.stderr.write(`ไม่ผ่าน: ${name}\n`); throw e; } };

let M = require("../server/main.js"); fire("resourceStart", "Portkey_Snap"); const R = M.R;
const act = (p, t, d = {}) => pages.get("snap").act(p, t, d), cash = (p) => money.get(p.char), C = () => [...M.circles.values()].at(-1);
const ring = (x, y, z = 0, k = 6) => Array.from({ length: k }, (_, i) => { const a = (i * Math.PI) / 3 + Math.PI; return [x + Math.cos(a) * 105, y + Math.sin(a) * 105, z, 0]; });
const use = (p, id = "snap_deck_black") => { menus.get("pksnap").run(p, id); return last(p, "scan"); };
/** กางไพ่แล้วเปิดวง */
function lay(p, d = {}, o = {}) { go(11000); const q = use(p, o.item); from("scan", p, { tok: q.tok, x: p.at.x + 105, y: p.at.y, z: 0, seats: o.seats || ring(p.at.x + 105, p.at.y) }); from("open", p, d); go(1500); return C(); }
const enter = (c, p) => { from("look", p, { id: c.id }); const j = last(p, "join"); from("accept", p, { id: c.id, bet: j && j.bet }); go(1500); return j; };
/** ตั้งไพ่ในมือเองเพื่อให้รู้ผล */
const rig = (c, hands, turn = 0) => { c.g.hands = hands; c.g.turn = turn; };
const begin = (c, h, hands, turn) => { from("start", h); assert.equal(c.phase, "play", JSON.stringify(last(h, "msg"))); if (hands) rig(c, hands, turn); go(M.T.deal); };
const far = (i, k = 12) => Array.from({ length: k }, (_, j) => (i + j * 2) % 8);       // ไม่ซ้ำกับคนข้างๆ
const pressTurn = (c) => { const w = c.ps[c.g.turn]; from("flip", players.find((p) => p.id === w.pid)); };
const shut = (c, h) => { from("leave", h); go(500); assert(!M.circles.has(c.id)); };
go(5000);
let a = join("1"), b = join("2", 60, -60), d = join("3", 40, 60), adm = join("9", 5000, 0, { admin: true }); go(5000);

ok("ไอเท็ม 2 สำรับเข้าคลังพร้อมรูป", () => { assert.deepEqual([...items.keys()], ["snap_deck_black", "snap_deck_white"]); for (const i of items.values()) assert(fs.existsSync(path.join(__dirname, "..", i.image.split("Portkey_Snap/")[1]))); assert.equal(menus.get("pksnap").list(a, "bread").length, 0); assert.equal(menus.get("pksnap").list(a, "snap_deck_white").length, 1); });
ok("หาที่ไม่ได้ ที่นั่งไม่พอ หรือข้อมูลปลอม = กางไม่ได้", () => {
  let q = use(a); from("scan", a, { tok: "x", x: 110, y: 0, z: 0, seats: ring(110, 0) }); assert(!last(a, "setup")); from("scan", a, { tok: q.tok, no: "steep" }); assert.match(last(a, "msg").msg, /เอียง/);
  for (const bad of [{ x: 9000, y: 0, z: 0, seats: ring(9000, 0) }, { x: 110, y: 0, z: 900, seats: ring(110, 0) }, { x: 110, y: 0, z: 0, seats: ring(110, 0, 0, 1) }, { x: 110, y: 0, z: 0, seats: "x" }]) { go(3000); q = use(a); from("scan", a, { tok: q.tok, ...bad }); }
  assert(!last(a, "setup")); from("open", a, { bet: 0 }); assert.equal(M.circles.size, 0); go(11000);
});
let c;
ok("กางบนพื้น: เลือกแบบ นั่ง เห็นของ คนอื่นเห็นวง", () => {
  c = lay(a); assert.equal(last(a, "setup").seats, 6); assert.equal(last(a, "state").phase, "lobby"); assert(last(a, "state").host); { const s = last(a, "sit"); assert.match(s.pose, /RelaxOnFloor/); assert.deepEqual([Math.round(s.x), Math.round(s.y), a.moves], [0, 0, 0]); assert.equal(s.exit.x, s.x); assert.equal(s.yaw, 45); assert.deepEqual([s.guard.x, s.guard.hu], [c.x, 13]); } assert.equal(wos.size, 1); assert.match([...wos.values()][0].modelPath, /Deck_Stack/); assert.equal(last(b, "list").list.length, 1);
  from("start", a); assert.match(last(a, "msg").msg, /2 คน/); const q = use(b); assert.match(last(b, "msg").msg, /ใกล้วงไพ่อื่น/); assert(!q);
});
ok("ร่วมวงแล้วเริ่ม: คนไม่ใช่เจ้าของกดเริ่มไม่ได้ แจกครบ เปิดก่อนเวลาไม่ได้", () => {
  enter(c, b); enter(c, d); assert.equal(last(a, "state").list.length, 3); from("start", b); assert.equal(c.phase, "lobby"); from("start", a); const s = last(b, "state"); assert.equal(s.phase, "play"); assert.equal(s.cards.length, 8); assert.deepEqual(s.ps.map((x) => x.n), [16, 16, 16]); assert.equal(s.ps[s.me].name, "คน2");
  for (const k of s.cards) assert(fs.existsSync(path.join(__dirname, `../ui/img/${k.img}.webp`))); pressTurn(c); assert.equal(c.seq, 0);
  rig(c, [far(0), far(1), far(0)]); go(M.T.deal); from("flip", b); assert.equal(c.seq, 0); from("flip", a); assert.equal(c.seq, 1); assert.equal(last(d, "card").turn, 1); assert.equal(last(d, "card").pile, 1);
});
ok("ไม่กดใน 4 วินาทีหลังเปิดได้ ไพ่เปิดเอง", () => { go(4400); assert.equal(c.seq, 1); go(1200); assert.equal(c.seq, 2); });
ok("ตบผิดเสีย 2 ใบ กดซ้ำใบเดิมไม่โดนซ้ำ", () => { const h = c.g.hands[2].length; go(500); from("slap", d, { n: c.seq, ms: 300 }); from("slap", d, { n: c.seq, ms: 300 }); assert.equal(c.g.hands[2].length, h - 2); assert.deepEqual([last(a, "wrong").p, last(a, "wrong").n, c.g.pile.length], [2, 2, 4]); });
ok("รูปซ้ำ: คนเร็วกว่าได้ แม้เน็ตช้ากว่าและคำตอบมาถึงทีหลัง", () => {
  b.lag = 120; for (let i = 0; i < 6; i++) { go(1000); pressTurn(c); } go(1200);
  const g = c.g; g.pile = [4, 5]; g.hands = [[5, 1, 2], [6, 7, 1], [2, 3, 4]]; g.turn = 0; c.canAt = now; c.burnAt = 0; from("flip", a); assert(R.matched(g)); const k = c.seq;
  go(790); from("slap", a, { n: k, ms: 600 }); go(60); from("slap", b, { n: k, ms: 450 }); assert(!last(a, "won")); go(600);
  const w = last(a, "won"); assert.deepEqual([w.p, w.ms, w.n, w.turn], [1, 450, 3, 1]); assert.equal(g.hands[1].length, 6); assert.equal(g.pile.length, 0);
});
ok("รูปซ้ำโดนใบใหม่ทับไม่ถึง 0.7 วิ: ตบแล้วนับใบที่ซ้ำ ไม่ปรับ · เกินนั้นโดนปรับ · เว้นจังหวะ 2.2 วิ", () => {
  const g = c.g, set = () => { go(5000); g.pile = [4, 5]; g.hands = [[5, 1, 2, 3], [6, 7, 1, 2], [2, 3, 4, 6]]; g.turn = 0; c.canAt = now; c.burnAt = 0; c.open = c.prev = null; from("flip", a); assert.equal(last(a, "card").canIn, 2200); from("flip", b); assert.equal(g.pile.length, 3); go(2250); from("flip", b); assert.equal(g.pile.length, 4); assert.equal(last(a, "card").canIn, 1000); };
  set(); const f = all(a, "wrong").length, k = c.seq; go(700); from("slap", d, { n: k, ms: 480 }); go(700); assert.equal(all(a, "wrong").length, f); const w = last(a, "won"); assert.deepEqual([w.p, w.on, w.n, w.ms], [2, k - 1, 4, 480 + 2250]);
  set(); go(1100); from("slap", d, { n: c.seq, ms: 950 }); go(700); assert.equal(all(a, "wrong").length, f + 1); go(5000);
});
ok("โกงเวลาไม่ได้: บอกว่าเร็วเกินจริง ถูกปรับตามเน็ตที่วัดไว้", () => {
  const g = c.g; go(2500); g.pile = [6]; g.hands = [[1, 2, 3], [6, 1, 2], [3, 4, 5]]; g.turn = 1; c.canAt = now; from("flip", b); const k = c.seq; go(1200); from("slap", d, { n: k, ms: 1 }); go(600); assert(last(a, "won").ms > 700, String(last(a, "won").ms)); assert.equal(last(a, "won").p, 2);
});
ok("คนตบออกไปก่อนตัดสิน คนอื่นยังตบได้", () => {
  const e = join("4", 110, 100); go(5000); const g = c.g; go(2500); g.pile = [6]; g.hands = [[1, 2, 3], [6, 1, 2], [3, 4, 5]]; g.turn = 1; c.canAt = now; c.burnAt = 0; from("flip", b); const k = c.seq; go(500); from("slap", b, { n: k, ms: 200 }); quit(b); go(500); from("slap", d, { n: k, ms: 700 }); go(600); assert.equal(last(a, "won").p, 2); assert.deepEqual(last(a, "out"), { who: [1], left: true }); quit(e);
});
ok("ไพ่หมดตกรอบ เหลือคนเดียวชนะ · สถิตินับทุกคน ไม่มีเงินเข้า", () => {
  const g = c.g; go(2500); g.pile = [1]; g.hands = [[2], [], [3, 4, 5]]; g.turn = 0; c.canAt = now; c.burnAt = 0; from("flip", a); go(6500); assert.equal(c.phase, "lobby"); const s = last(a, "state"); assert.deepEqual([s.result.names, s.result.why, s.result.you, s.result.pot], [["คน3"], "last", "lose", 0]);
  assert.equal(last(d, "state").result.you, "win"); assert.deepEqual([M.stats.c3.w, M.stats.c1.l, M.stats.c2.l], [1, 1, 1]); assert(M.stats.c2.fast === 450); assert.deepEqual([cash(a), cash(d)], [1000, 1000]); assert(M.adminState(adm).log[0].win === "คน3");
});
ok("เล่นอีกตาได้ · เจ้าของลุก = เก็บไพ่ ของหายหมด", () => { from("start", a); assert.equal(c.phase, "play"); from("leave", d); assert.equal(c.phase, "lobby"); assert.equal(last(a, "state").result.why, "left"); shut(c, a); assert.equal(wos.size, 0); assert.equal(last(b, "list") && last(a, "list").list.length, 0); });
ok("กองครบ 15: มีเวลาตบอีกนิด แล้วไหม้ เล่นต่อได้", () => {
  b = join("2", 60, -60); go(5000); c = lay(a); enter(c, b); begin(c, a, [far(0, 10), far(1, 10)]); c.g.pile = Array.from({ length: 14 }, (_, i) => i % 7); c.g.pile[13] = 6; from("flip", a); assert(last(a, "card").full); assert.equal(c.g.pile.length, 15); const s = snd.length; go(1000); assert(!last(b, "burn")); pressTurn(c); assert.equal(c.g.pile.length, 15); go(1000);
  assert.deepEqual([last(b, "burn").n, last(b, "burn").turn, last(b, "burn").hands], [15, 1, [9, 10]]); assert(snd.length > s); const q = c.seq; go(3000); from("flip", b); assert.equal(c.seq, q); go(1200); from("flip", b); assert.equal(c.seq, q + 1);
});
ok("ตบใบที่ 15 ที่ซ้ำทัน = ได้กอง ไม่ไหม้ · ค่าปรับทำให้กองครบก็ไหม้", () => {
  const k = all(b, "burn").length; go(1100); c.g.pile = Array(13).fill(0).concat(3); c.g.hands = [[3, 1, 2], [3, 1, 2]]; c.g.turn = 0; c.canAt = now; from("flip", a); go(1500); from("slap", b, { n: c.seq, ms: 1200 }); go(3000); assert.equal(all(b, "burn").length, k); assert.equal(last(b, "won").n, 15);
  go(3000); c.g.hands = [[1, 2, 3, 4], [5, 6, 7, 5]]; c.g.pile = Array(12).fill(0); c.g.turn = 0; c.canAt = now; c.burnAt = 0; from("flip", a); go(300); from("slap", b, { n: c.seq, ms: 100 }); assert.equal(c.g.pile.length, 15); go(1800); assert.equal(all(b, "burn").length, k + 1);
});
ok("ครบเวลา คนไพ่เยอะสุดชนะ", () => { c.startAt = now - M.T.game; c.g.hands = [[1, 2, 3], [4, 5]]; c.g.pile = []; go(8000); assert.equal(last(a, "state").result.why, "time"); assert.deepEqual(last(a, "state").result.names, ["คน1"]); shut(c, a); });
ok("เดิมพัน: เก็บเงินตอนเริ่ม ผู้ชนะได้ทั้งกอง · ลุกก่อนเริ่มไม่เสีย", () => {
  c = lay(a, { bet: 100 }); assert.equal(enter(c, b).bet, 100); enter(c, d); from("leave", d); go(500); assert.equal(cash(d), 1000); go(11000); enter(c, d); assert.equal(cash(a), 1000); begin(c, a); assert.deepEqual([cash(a), cash(b), cash(d)], [900, 900, 900]); assert.equal(last(a, "state").pot, 300);
  from("leave", b); assert.equal(c.phase, "play"); from("leave", d); go(100); assert.deepEqual([cash(a), cash(b), cash(d)], [1200, 900, 900]); assert.deepEqual(M.ledger, { escrow: {}, owed: {} });
});
ok("เก็บเงินคนหนึ่งไม่ได้ = คืนทุกคน ไม่เริ่ม · เงินไม่พอร่วมไม่ได้", () => {
  go(11000); enter(c, b); payFail = "2"; from("start", a); payFail = null; assert.equal(c.phase, "lobby"); assert.deepEqual([cash(a), cash(b)], [1200, 900]); assert.match(last(a, "msg").msg, /เริ่มเกมไม่ได้/); money.set("3", 50); assert.match(enter(c, d).no, /ไม่พอ/); assert.equal(c.seats.filter((s) => s.who).length, 2); money.set("3", 900);
});
ok("เจ้าของไพ่หลุดกลางเกม: เล่นต่อจนจบ คนชนะได้เงินและรู้ผล แล้วเก็บวง", () => {
  go(11000); enter(c, d); begin(c, a); quit(a); assert.equal(c.phase, "play"); go(500); from("leave", d); go(100); assert(!M.circles.has(c.id)); assert.equal(cash(b), 900 - 100 + 300); assert(all(b, "msg").some((x) => /คน2 ชนะ/.test(x.msg))); assert.equal(last(b, "end") !== null, true); assert.equal(wos.size, 0);
});
ok("เสมอตอนหมดเวลาจริง แบ่งกองเท่ากัน", () => { a = join("1"); go(5000); c = lay(a, { bet: 25 }); enter(c, b); const m = [cash(a), cash(b)]; begin(c, a, [far(0), far(1)]); c.startAt = now - M.T.game; c.g.pile = [6]; go(3500); assert.equal(c.phase, "play"); c.startAt = now - M.T.hard; c.g.pile = []; c.burnAt = 0; c.g.hands = [[1, 2], [3, 4]]; go(6000); assert.equal(c.phase, "lobby"); assert.deepEqual([cash(a), cash(b)], m); assert.equal(last(a, "state").result.names.length, 2); });
ok("แอดมินเก็บวงกลางเกม คืนเงิน ไม่นับสถิติ", () => { const m = [cash(a), cash(b)], s = JSON.stringify([M.stats.c1.w, M.stats.c1.l]); begin(c, a); assert(act(b, "stop", { id: c.id }).error); assert.match(act(adm, "stop", { id: c.id }), /คืนเงิน/); assert.deepEqual([cash(a), cash(b)], m); assert.equal(JSON.stringify([M.stats.c1.w, M.stats.c1.l]), s); assert.equal(M.circles.size, 0); });
ok("เล่นกับบอท: บอทนั่งพื้น คนอื่นร่วมไม่ได้ ไม่นับสถิติ จบเองได้", () => {
  b.at = { x: 110, y: 230, z: 95 }; const s = JSON.stringify(M.stats); for (const lv of ["easy", "mid", "hard"]) {
    c = lay(a, { bot: lv, count: 3, bet: 500 }, { item: "snap_deck_white", seats: ring(105, 0, 0, 4) }); assert.equal(bodies.size, 3); assert.match([...bodies.values()][0].clip, /RelaxOnFloor/); assert.equal(c.bet, 0); { const s = last(a, "sit"); assert.match(s.pose, /RelaxOnFloor/); assert.deepEqual([Math.round(s.x), Math.round(s.y), a.moves], [0, 0, 0]); assert.equal(s.exit.x, s.x); } from("look", b, { id: c.id }); assert.match(last(b, "msg").msg, /เล่นกับบอท/);
    from("start", a); assert.equal(c.phase, "play"); assert.match(last(a, "state").cards[0].from, /./); for (let i = 0; i < 600 && c.phase === "play"; i++) go(1000); assert.equal(c.phase, "lobby"); assert(last(a, "state").result.names.length); assert(all(a, "won").length > 0); shut(c, a); assert.equal(bodies.size, 0);
  } assert.equal(JSON.stringify(M.stats), s); assert.equal(cash(a), 1200 - 100); b.at = { x: 60, y: -60, z: 95 };
});
ok("ลุกกลางเกมกับบอท: เก็บวงทันที", () => { c = lay(a, { bot: "easy", count: 1 }); from("start", a); go(3000); shut(c, a); assert.equal(bodies.size + wos.size, 0); });
ok("นั่งไม่ได้ เดินหนี และทิ้งวงไว้นาน = เก็บเอง", () => {
  seatOk = false; c = lay(a); assert.equal(M.circles.size, 0); seatOk = true; c = lay(a); a.at = { x: 3000, y: 0, z: 95 }; go(6000); assert.equal(M.circles.size, 0); a.at = { x: 0, y: 0, z: 95 }; lay(a); go(610000); assert.equal(M.circles.size, 0); assert.equal(wos.size, 0);
});
ok("แอดมิน: เขตห้ามเล่น ปิดระบบ ค่าผิด และปรับท่าระหว่างเล่นไม่กระทบเกม", () => {
  assert(act(adm, "zoneAdd", { name: "", r: 5 }).error); adm.at = { x: 0, y: 0, z: 95 }; assert.match(act(adm, "zoneAdd", { name: "ห้องเรียน", r: 5 }), /ห้องเรียน/); go(3000); use(a); assert.match(last(a, "msg").msg, /ห้ามเล่นไพ่ \(ห้องเรียน\)/); assert(M.adminState(adm).zones[0].inside); act(adm, "zoneDel", { id: M.cfg.zones[0].id });
  act(adm, "set", { k: "on", v: false }); use(a); assert.match(last(a, "msg").msg, /ปิดไพ่/); act(adm, "set", { k: "on", v: true }); assert(act(adm, "set", { k: "betMax", v: "" }).error); assert(act(adm, "set", { k: "floorZ", v: 999 }).error); assert.equal(act(adm, "set", { k: "zzz", v: 1 }), null); assert.match(act(adm, "give", { id: "snap_deck_black" }), /กระเป๋า/);
  c = lay(adm); enter(c, b); begin(c, adm); act(adm, "set", { k: "floorZ", v: 5 }); assert.equal(last(adm, "sit").z, 5); assert.equal(c.seats.find((s) => s.who && s.who.pid === adm.id).who.phase, "sit"); go(200); assert.equal(c.phase, "play"); shut2();
  function shut2() { from("leave", b); go(100); shut(c, adm); }
});
ok("ใช้กฎร่วมกับหมากรุก: ใกล้กระดานกางไม่ได้ เขตห้ามเล่นถามได้ · ติดกำแพงบอกให้หัน", () => {
  go(11000); chess = { playing: () => false, near: (at, cm) => Math.hypot(at.x, at.y) < cm }; use(a); assert.match(last(a, "msg").msg, /ใกล้กระดานหมากรุก/); chess = { playing: () => false }; const q = use(a); from("scan", a, { tok: q.tok, no: "wall" }); assert.match(last(a, "msg").msg, /หันไปทางโล่ง/); chess = null;
  const at = { x: 0, y: 0, z: 95, areaId: "Overland", world: 0 }; assert.equal(API.zone(at), ""); adm.at = { x: 0, y: 0, z: 95 }; act(adm, "zoneAdd", { name: "หอสมุด", r: 5 }); assert.equal(API.zone(at), "หอสมุด"); act(adm, "zoneDel", { id: M.cfg.zones[0].id }); assert.equal(API.near(at, 300), false); c = lay(a); assert.equal(API.near(at, 300), true); assert.equal(API.near({ ...at, world: 5 }, 300), false); shut(c, a); assert.equal(API.near(null, 300), false);
});
ok("เปลี่ยนท่าเอง จำไว้กับตัวละคร · แอดมินปรับมุมเฉียงเห็นผลทันที · ไม่มีไพ่วางหน้าคน", () => {
  c = lay(a, { bot: "easy", count: 2 }); assert.equal(wos.size, 1); from("pose", a); assert.match(last(a, "sit").pose, /HUF_/); go(500); assert.equal(c.seats[0].who.phase, "sit"); assert([...bodies.values()].every((x) => /HUM_/.test(x.clip) && x.yaw === 45)); from("start", a); go(1000); assert.equal(wos.size, 1); from("pose", a); assert.match(last(a, "sit").pose, /HUM_/); assert.equal(c.phase, "play"); from("pose", a); shut(c, a); c = lay(a); assert.match(last(a, "sit").pose, /HUF_/); from("pose", a); shut(c, a); b.sent = []; from("pose", b); assert.equal(last(b, "sit"), null);
  c = lay(adm); act(adm, "set", { k: "turn", v: 30 }); assert.equal(last(adm, "sit").yaw, 30); act(adm, "set", { k: "turn", v: 45 }); assert(act(adm, "set", { k: "ring", v: 20 }).error); assert(act(adm, "set", { k: "floor", v: "cross" }).error); act(adm, "set", { k: "botPose", v: "relaxf" }); assert.equal(M.S.botPose, "relaxf"); act(adm, "set", { k: "botPose", v: "relax" }); shut(c, adm);
});
ok("สองคนกางที่เดียวกันพร้อมกัน ได้คนเดียว", () => { go(11000); const p = use(a), q = use(b); for (const [w, t] of [[a, p], [b, q]]) from("scan", w, { tok: t.tok, x: 110, y: 0, z: 0, seats: ring(110, 0) }); from("open", a, {}); from("open", b, {}); go(1500); assert.equal(M.circles.size, 1); assert.match(last(b, "msg").msg, /ใกล้วงไพ่อื่น/); shut(C(), a); });
ok("อันดับ และ /snapcheck", () => { from("top", a); const t = last(a, "top"); assert(t.list.length >= 3 && t.list[0].w >= t.list[1].w); chat.length = 0; fire("chatCommand", a, "/snapcheck", "snapcheck"); from("check", a, { list: 0, near: 0, view: true, alt: true }); assert.match(chat[0], /v1\.4\.0/); assert.match(chat[2], /ได้ ✅/); assert.equal(chat.length, 4); go(3000); assert.equal(chat.length, 4); });
ok("เซิร์ฟดับกลางเกม: เปิดใหม่คืนเงินครั้งเดียว", () => {
  c = lay(a, { bet: 100 }); enter(c, b); const m = [cash(a), cash(b)]; begin(c, a); assert.equal(cash(a), m[0] - 100); M.flushAll(); jobs.clear(); on.clear(); client.clear(); wos.clear(); delete require.cache[require.resolve("../server/main.js")]; M = require("../server/main.js"); quit(b); fire("resourceStart", "Portkey_Snap"); fire("hmp:character:loaded", { player: a, character: { id: "1", firstName: "คน1" } }); go(20000); assert.equal(cash(a), m[0]); assert.equal(cash(b), m[1] - 100); b = join("2"); go(6000); assert.equal(cash(b), m[1]); go(60000); assert.deepEqual([cash(a), cash(b)], m);
});
ok("ปิด resource กลางเกม: คืนเงินและเก็บของ", () => { for (const p of [a, b]) fire("hmp:character:loaded", { player: p, character: { id: p.char, firstName: `คน${p.char}` } }); go(5000); b.at = { x: 60, y: -60, z: 95 }; c = lay(a, { bet: 100 }); enter(c, b); const m = cash(a); begin(c, a); fire("resourceStop", "Portkey_Snap"); assert.equal(cash(a), m); assert.equal(wos.size, 0); assert(!pages.has("snap") && !menus.size); });
print(`server: ผ่าน ${n} ข้อ`); fs.rmSync(DATA, { recursive: true, force: true });
