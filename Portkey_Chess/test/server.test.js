// เทสจำลองเซิร์ฟ ArcaneMP: node test/server.test.js (ไม่ต้องเข้าเกม) · เวลาในเทสเดินเอง ไม่ต้องรอจริง
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pkchess-")); process.env.PKCHESS_DATA_DIR = DATA;
let now = Date.parse("2026-12-29T05:00:00Z"), seq = 0; const jobs = new Map();
Date.now = () => now;
global.setTimeout = (f, ms = 0) => { jobs.set(++seq, { f, at: now + ms }); return seq; };
global.setInterval = (f, ms) => { jobs.set(++seq, { f, at: now + ms, every: ms }); return seq; };
global.clearTimeout = global.clearInterval = (h) => { jobs.delete(h); };
function go(ms) { const end = now + ms; for (;;) { let k = null, j = null; for (const [a, b] of jobs) if (b.at <= end && (!j || b.at < j.at)) { k = a; j = b; } if (!j) break; now = Math.max(now, j.at); if (j.every) j.at += j.every; else jobs.delete(k); j.f(); } now = end; }
const errors = []; console.error = (...a) => errors.push(a.join(" ")); console.log = () => {}; console.warn = (...a) => { if (!/broken/.test(a.join(" "))) errors.push(a.join(" ")); };

const on = new Map(), client = new Map(), pages = new Map(), chat = [], money = new Map(), wos = new Map(), hidden = new Set(), fx = [];
let players = [], bagOn = true, payFail = null, seatOk = true;
const add = (m, n, f) => { if (!m.has(n)) m.set(n, []); m.get(n).push(f); };
const fire = (n, ...a) => (on.get(n) || []).forEach((f) => f(...a));
global.Events = { on: (n, f) => add(on, n, f), onClient: (n, f) => add(client, n, f) };
global.PlayerManager = { getAll: () => players };
global.Chat = { sendToPlayer: (p, t) => chat.push([p.id, t]) };
global.Imports = { get: () => null };
global.Vector3 = class { constructor(x, y, z) { Object.assign(this, { x, y, z }); } };
global.Quaternion = class { constructor(w, x, y, z) { Object.assign(this, { w, x, y, z }); } };
/** ทิศหน้าและทิศหัวของวัตถุ · ต้องหมุนด้วย Quaternion เท่านั้น (เกมอ่าน Vector3 ผิดแกน) */
const facing = (w) => { const q = w.rotation; if (!q) return { yaw: w.yaw, up: 1 }; assert(q instanceof Quaternion, "rotation ต้องเป็น Quaternion"); return { yaw: (Math.atan2(2 * (q.x * q.y + q.w * q.z), 1 - 2 * (q.y * q.y + q.z * q.z)) * 180) / Math.PI, up: 1 - 2 * (q.x * q.x + q.y * q.y) }; };
const flat = () => { for (const w of wos.values()) { const f = facing(w); assert(Math.abs(f.up - 1) < 1e-9, `${w.modelPath} เอียง`); } };
global.WorldObject = { create: (k, m, o) => { const w = { key: k, modelPath: m, ...o, position: { x: o.x, y: o.y, z: o.z }, setVirtualWorld(v, a) { this.virtualWorld = v; this.area = a; }, setScale(s) { this.scale = s; return true; }, getScale() { return this.scale; } }; wos.set(k, w); return w; }, destroy: (k) => wos.delete(k) };
global.WorldObjectManager = { getAll: () => [...wos.values()] };
global.LevelObjects = { hide: (k) => { hidden.add(k); return true; }, show: (k) => hidden.delete(k), isHidden: (k) => hidden.has(k) };
const bodies = new Map(); global.Character = { isAllowed: (id) => id !== "AlbieWeekes", create: (k, id, o) => { assert([o.x, o.y, o.z, o.yaw].every(Number.isFinite)); const c = { id, ...o, setVirtualWorld() {}, playClip(p2) { c.clip = p2; } }; bodies.set(k, c); return c; }, destroy: (k) => bodies.delete(k) };
const snd = []; global.Audio = { playSoundAt: (e, x, y, z, o) => { assert([x, y, z].every(Number.isFinite)); assert(o.map && o.range && o.virtualWorld === 0); snd.push([e, null]); return 1; }, playSoundForPlayer: (p, e) => { snd.push([e, p.id]); return 1; } };
global.Fx = { create: (k, p, o) => { fx.push(o); return null; } };
const sx = { registerPerms: () => 1, registerPage: (d) => { pages.set(d.id, d); return true; }, unregisterPage: (id) => pages.delete(id), can: (p) => !!p.admin, log() {}, refreshPage() {}, charName: (p) => p.nickname };
const bag = { addMoney: (p, n) => { if (payFail === p.id) return { ok: false, msg: "กระเป๋าเสีย" }; const m = money.get(p.char) || 0; if (n < 0 && m < -n) return { ok: false, msg: "ไม่พอ" }; money.set(p.char, m + n); return { ok: true }; }, money: (p) => money.get(p.char) || 0, currency: () => "ซิกเกิล", ensureItem: (id, d) => items.set(id, d), registerItemMenu: (id, m) => menus.set(id, m), unregisterItemMenu: (id) => menus.delete(id), closeBag() {}, give: (p, id) => { gave.push(id); return { ok: true }; } };
const items = new Map(), menus = new Map(), gave = []; let cards = null, API = null;
global.Exports = { register: (n, a) => { API = a; }, get: (r) => (r === "Portkey_Snap" ? cards : r === "sixski-admin" ? sx : r === "Portkey_Bag" && bagOn ? bag : null) };
let pid = 0;
/** เครื่องผู้เล่นจำลอง: เดินถึงทันทีที่สั่ง แล้วตอบว่านั่งได้ */
function join(char, at, more = {}) {
  const p = { id: ++pid, char, nickname: `คน${char}`, virtualWorld: 0, at: { x: 0, y: 0, z: 95, ...at }, sent: [], moves: [], walkEnd: "arrived", location() { return { ...this.at, areaId: "Overland" }; },
    emit(n, j) { const d = JSON.parse(j); this.sent.push([n, d]); if (n === "pkchess:sit" && !this.mute) setTimeout(() => from("sat", p, { ok: seatOk }), 100); },
    moveTo(x, y, z, o) { this.moves.push({ x, y, z, o }); if (this.walkEnd) { const w = this.walkEnd; setTimeout(() => { if (w === "arrived") p.at = { ...p.at, x, y, z }; fire("playerMoveEnded", p, "pkchess", w); }, 500); } return true; }, stopMoving() {}, teleport(x, y, z) { this.at = { ...this.at, x, y, z }; }, ...more };
  players.push(p); fire("hmp:character:loaded", { player: p, character: { id: char, firstName: "คน", lastName: char } }); return p;
}
const quit = (p) => { players = players.filter((x) => x !== p); fire("playerDisconnect", p); fire("playerDisconnected", p); };
const from = (n, p, d = {}) => client.get(`pkchess:${n}`).forEach((f) => f(p, JSON.stringify(d)));
const last = (p, n) => { const l = p.sent.filter((x) => x[0] === `pkchess:${n}`); return l.length ? l.at(-1)[1] : null; };
const act = (p, t, d) => pages.get("chess").act(p, t, d);
let n = 0; const ok = (name, f) => { try { f(); assert.deepEqual(errors, []); n++; } catch (e) { process.stdout.write(`ไม่ผ่าน: ${name}\n`); throw e; } };

let M = require("../server/main.js"); fire("resourceStart", "Portkey_Chess");
const sq = (x) => "abcdefgh".indexOf(x[0]) + (Number(x[1]) - 1) * 8;
const adm = join("9", { x: 0, y: -80 }, { admin: true, mute: true }); let a, b, c, T;
const SEATS = [[-90, 0, 0, 0], [0, 90, 0, -90], [90, 0, 0, 180], [0, -90, 0, 90]];
const scan = (found, seats = SEATS) => { act(adm, "add", {}); const q = last(adm, "scan"); from("scan", adm, { tok: q.tok, found, seats }); return last(adm, "msg"); };
const RT = () => M.live.get(T.id);
/** เปิดโต๊ะ a แล้ว b รับ จนเริ่มเกม */
function start(p, q, bet = 0, mins = 10) { go(11000); from("look", p, { id: T.id }); from("open", p, { id: T.id, bet, mins }); go(2000); from("look", q, { id: T.id }); from("accept", q, { id: T.id, bet, mins }); go(2000); assert.equal(RT().phase, "play", JSON.stringify([last(p, "msg"), last(q, "msg")])); }
const who = (col) => players.find((p) => p.id === RT().sides[col === "w" ? RT().white : 1 - RT().white].pid);
const mv = (m) => { go(400); const st = RT().g.turn; from("move", who(st), { from: sq(m), to: sq(m.slice(2)), promo: m[4] }); };
const MATE = ["f2f3", "e7e5", "g2g4", "d8h4"];
const stand = () => { for (const p of [a, b]) { from("leave", p); go(800); } assert.equal(RT().phase, "idle"); };

ok("เพิ่มโต๊ะ: หาไม่เจอ เก้าอี้ไม่พอ คนไม่มีสิทธิ์ และข้อมูลเก่า", () => {
  go(2000); assert.match(scan(null).msg, /หาโต๊ะไม่เจอ/); assert.match(scan({ x: 5000, y: 0, z: 75 }).msg, /หาโต๊ะไม่เจอ/); go(11000);
  assert.match(scan({ x: 0, y: 0, z: 75 }, [SEATS[0]]).msg, /เก้าอี้ 1 ตัว/); from("scan", adm, { tok: "x", found: { x: 0, y: 0, z: 75 }, seats: SEATS }); assert.equal(M.cfg.tables.length, 0);
  const u = join("50", {}); assert(act(u, "add", {}).error); quit(u);
});
ok("เพิ่มโต๊ะที่มีกระดาน: เลือกเก้าอี้ตรงข้าม ซ่อนของเดิม วางครบ 32 ตัว", () => {
  go(11000); assert.equal(scan({ x: 0, y: 0, z: 75, native: ["L:board", "L:king"], side: 60, high: 3 }).ok, true); T = M.cfg.tables[0];
  assert.deepEqual([T.seats.length, M.pairsOf(T)[0].face], [4, true]); assert.equal(wos.size, 33); assert.deepEqual([...hidden], ["L:board", "L:king"]);
  assert.deepEqual([M.S.cell, M.S.cellY, M.S.top], [7.05, 6.85, 3]);
  { const t = { ...T, x: 0, y: 0 }, p = (q) => M.squareAt(t, q, 0), eq = (x, y) => assert(Math.abs(x - y) < 1e-6); eq(p(1).y - p(0).y, 7.05); eq(p(8).x - p(0).x, 6.85); M.S.boardTurn = 90; eq(p(1).y - p(0).y, 6.85); eq(p(8).x - p(0).x, 7.05); M.S.boardTurn = 0; }
  assert.match(scan({ x: 5, y: 0, z: 75 }).msg, /เพิ่มไว้แล้ว/);
});
ok("a1 อยู่ใกล้คนถือขาว ซ้ายมือของเขา · หมากหันหาอีกฝั่ง", () => {
  const p = M.squareAt({ ...T, x: 0, y: 0 }, 0, 0), h = M.squareAt({ ...T, x: 0, y: 0 }, 7, 0); assert(p.x < 0 && p.y < 0 && h.x < 0 && h.y > 0);   // หันหน้า +X ขวามือคือ +Y
  const k = [...wos.values()].filter((w) => /King/.test(w.modelPath)); assert.equal(Math.abs(k[0].yaw - k[1].yaw), 180); assert(k.every((w) => w.modelPath.startsWith("/Game/Gameplay/Sanctuary/Meshes/Props/SM_Sanc_WizardingChessKing")));
});
/** ย้อนกลับ หันตรงเก้าอี้ และเลื่อนตามกล้อง (เรียกตอนกำลังจัดโต๊ะ) */
function undoTest() {
  const st = () => M.adminState(adm).edit, snap = () => JSON.stringify([T, M.S.cell, M.S.cellY, M.S.top]), near = (p, q) => assert(Math.abs(p - q) < 0.06, `${p} != ${q}`);
  act(adm, "done"); act(adm, "edit", { id: T.id }); assert.equal(last(adm, "edit").on, true); assert.deepEqual([st().undo, st().moved], [0, false]); assert.match(act(adm, "undo").error, /ไม่มีอะไร/);
  const s0 = snap(), steps = [s0];
  from("cam", adm, { yaw: 90 }); let x = T.x, y = T.y; act(adm, "nudge", { dir: "r", cm: 5 }); near(T.x, x - 5); near(T.y, y); steps.push(snap());
  act(adm, "nudge", { dir: "f", cm: 5 }); near(T.y, y + 5); steps.push(snap());
  from("cam", adm, { yaw: "x" }); from("cam", a, { yaw: 0 });
  act(adm, "turn", { deg: 45 }); steps.push(snap()); act(adm, "scale", { by: 0.1 }); steps.push(snap()); act(adm, "tune", { k: "cellY", by: 0.1 }); steps.push(snap());
  act(adm, "trySit", { side: 1 }); act(adm, "seat", { dir: "r", cm: 5 }); steps.push(snap()); act(adm, "seat", { deg: 15 }); steps.push(snap()); act(adm, "pair"); const end = snap();
  assert.equal(st().undo, 8); for (const want of steps.slice().reverse()) { assert.equal(act(adm, "undo"), null); assert.equal(snap(), want); flat(); }
  assert.deepEqual([st().undo, st().moved], [0, false]); near(last(adm, "trysit").x, M.seatOf(T, 1).x);
  act(adm, "turn", { deg: 45 }); act(adm, "tune", { k: "top", by: 1 }); const mid = snap(); assert.equal(st().moved, true); act(adm, "reset"); assert.equal(snap(), s0); assert.equal(st().moved, false); act(adm, "undo"); assert.equal(snap(), mid); act(adm, "reset");
  const n = st().undo; act(adm, "scale", { by: 0 }); assert.equal(st().undo, n); for (let i = 0; i < 40; i++) act(adm, "turn", { deg: 1 }); assert.equal(st().undo, 30); act(adm, "reset"); assert.equal(snap(), s0);
  // เก้าอี้เยื้องกัน: กระดานตรงแนวเก้าอี้ทั้งสอง · หมุนกลับหัว = ขาวยังอยู่ฝั่งเก้าอี้คนถือขาว
  const [p, q] = T.pair.map((i) => T.seats[i]); act(adm, "seat", { dir: "f", cm: 50 }); act(adm, "align"); near(T.yaw, Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI);
  const w = (extra) => M.whiteYaw({ ...T, yaw: T.yaw + extra }, { white: 0 }); near(((w(0) - T.yaw) % 360 + 360) % 360, 0); near(((w(180) - T.yaw) % 360 + 360) % 360, 0); near(((w(170) - T.yaw + 10) % 360 + 360) % 360, 0);
  act(adm, "reset"); assert.equal(snap(), s0); act(adm, "tryStop"); act(adm, "peek"); for (let i = 0; i < 60; i++) from("cam", adm, { yaw: i }); from("cam", adm, { yaw: 180 }); { const x0 = T.x; act(adm, "nudge", { dir: "f", cm: 5 }); near(T.x, x0 - 5); act(adm, "undo"); } assert.notEqual(end, s0);
}
ok("จัดโต๊ะ: เลื่อนแล้วของขยับไม่สร้างใหม่ สลับคู่เก้าอี้กระดานหมุน ลองนั่ง ดูกล้อง", () => {
  const keys = [...wos.keys()].join(), y = T.yaw, x = T.x; act(adm, "nudge", { dir: "f", cm: 5 }); assert.notEqual(T.x + T.y, x); act(adm, "nudge", { dir: "b", cm: 5 }); assert.equal([...wos.keys()].join(), keys); flat();
  for (const d of [30, -30]) { act(adm, "turn", { deg: d }); flat(); const b = [...wos.values()][0], k = [...wos.values()].filter((w) => /KnightBLACK/.test(w.modelPath))[0], off = (p, q) => Math.abs(((p - q) % 360 + 540) % 360 - 180); assert(off(facing(b).yaw, T.yaw) < 0.1); assert(off(facing(k).yaw, T.yaw + 180) < 0.1); }
  act(adm, "scale", { by: 0.1 }); act(adm, "scale", { by: -0.1 }); flat();
  assert.equal(act(adm, "nudge", { dir: "constructor", cm: 5 }), null);
  assert.match(act(adm, "pair"), /คู่ที่ 2 จาก 6/); assert.equal(Math.abs(((T.yaw - y) % 180 + 180) % 180), 90); for (let i = 0; i < 5; i++) act(adm, "pair"); assert.equal(T.yaw, y);
  act(adm, "trySit", { side: 0 }); assert.equal(last(adm, "trysit").on, true); const s = M.seatOf(T, 0), z = s.z; act(adm, "seat", { dir: "u", cm: 5 }); assert.equal(s.z, z + 5); act(adm, "seat", { dir: "d", cm: 5 });
  act(adm, "peek"); act(adm, "tune", { k: "cell", by: 0.1 }); assert.equal(last(adm, "peek").geo.cell, 7.15); assert.equal(last(adm, "peek").geo.deep, 6.85); act(adm, "tune", { k: "boardTurn", by: 90 }); assert.equal(M.S.boardTurn, 90); act(adm, "tune", { k: "boardTurn", by: -90 }); assert.equal(act(adm, "tune", { k: "__proto__", by: 1 }), null);
  a = join("1", { x: -100, y: 200 }); b = join("2", { x: 200, y: 50 }); c = join("3", { x: 0, y: 220 }); go(5000);
  from("look", a, { id: T.id }); assert.match(last(a, "msg").msg, /แอดมินกำลังจัด/);
  undoTest();
  act(adm, "done"); assert.equal(wos.size, 0); assert.equal(hidden.size, 0); assert.equal(last(adm, "peek").on, false); assert.equal(last(adm, "trysit").on, false); adm.at.x = 900;
  assert.equal(last(a, "tables").list.length, 1); assert.equal(last(a, "tables").list[0].off, false);
});
ok("กระดานเยื้อง: ชดเชย 0.8 ซม. เลื่อนลายได้โดยหมากอยู่ที่เดิม ตามทิศที่เห็น", () => {
  adm.at.x = 0; act(adm, "edit", { id: T.id }); const bd = () => [...wos.values()].find((w) => /ChessBoard/.test(w.modelPath)).position, pc = () => JSON.stringify([...wos.values()].filter((w) => !/ChessBoard/.test(w.modelPath)).map((w) => w.position)), ang = T.yaw * Math.PI / 180;
  const right = () => (bd().x - T.x) * -Math.sin(ang) + (bd().y - T.y) * Math.cos(ang), fwd = () => (bd().x - T.x) * Math.cos(ang) + (bd().y - T.y) * Math.sin(ang), eq = (x, y) => assert(Math.abs(x - y) < 0.02, `${x} != ${y}`);
  eq(right(), -0.8); eq(fwd(), 0); const p0 = pc(); from("cam", adm, { yaw: T.yaw });
  act(adm, "board", { dir: "r", cm: 0.1 }); eq(right(), -0.7); act(adm, "board", { dir: "f", cm: 0.1 }); eq(fwd(), 0.1); assert.equal(pc(), p0); act(adm, "undo"); act(adm, "undo"); eq(right(), -0.8); eq(fwd(), 0);
  act(adm, "tune", { k: "boardTurn", by: 90 }); const r0 = right(), f0 = fwd(); act(adm, "board", { dir: "r", cm: 1 }); eq(right(), r0 + 1); eq(fwd(), f0); act(adm, "reset"); assert.equal(act(adm, "board", { dir: "__proto__" }), null); act(adm, "board", { dir: "u" }); eq(right(), -0.8); flat();
  act(adm, "tune", { k: "cell", by: 0.05 }); act(adm, "undo");
});
ok("ท่านั่งแยกทีละเก้าอี้: เห็นทันที ย้อนได้ ท่าแปลกไม่รับ · ฟังและเลือกเสียง", () => {
  assert.match(act(adm, "pose", { v: "tea" }).error, /ลองนั่ง/); act(adm, "trySit", { side: 0 }); act(adm, "pose", { v: "tea" }); assert.match(last(adm, "trysit").pose, /DrinkTea/); assert.equal(M.adminState(adm).edit.pose, "tea");
  act(adm, "trySit", { side: 1 }); assert.match(last(adm, "trysit").pose, /Desk_Idle/); act(adm, "undo"); act(adm, "trySit", { side: 0 }); assert.match(last(adm, "trysit").pose, /Desk_Idle/); act(adm, "pose", { v: "relax" }); assert(act(adm, "pose", { v: "constructor" }).error); assert.equal(M.adminState(adm).edit.pose, "relax");
  act(adm, "done"); adm.at.x = 900; assert.equal(M.adminState(adm).sounds.length, 20); snd.length = 0; act(adm, "listen", { v: "gwin" }); assert.deepEqual(snd, [["TransfigObs_Gobstones_Winner_Play", adm.id]]);
  assert(act(adm, "sound", { k: "move", v: "x" }).error); assert(act(adm, "sound", { k: "__proto__", v: "" }).error); act(adm, "sound", { k: "move", v: "slide2" }); act(adm, "sound", { k: "start", v: "" }); snd.length = 0;
});
ok("เล่นเฉยๆ: ตั้งเกม เดินไปนั่งเก้าอี้ใกล้ตัว รอ คนที่สองรับ แล้วเริ่ม", () => {
  go(11000); money.set("1", 200); money.set("2", 100); money.set("3", 1000); from("look", a, { id: T.id }); assert.deepEqual([last(a, "setup").money, last(a, "setup").noBet], [200, ""]);
  from("open", a, { id: T.id, bet: 0, mins: 7 }); assert.equal(RT().phase, "idle"); from("open", a, { id: T.id, bet: 0, mins: 10 }); assert.equal(wos.size, 33); assert.equal(hidden.size, 2);
  assert.equal(a.moves.length, 1); assert.equal(a.moves[0].o.lockInput, true); go(1500); assert(last(a, "wait")); assert.equal(RT().phase, "open");
  from("look", b, { id: T.id }); assert.equal(last(b, "challenge").name, "คน 1"); from("accept", b, { id: T.id, bet: 5, mins: 10 }); assert.match(last(b, "msg").msg, /เปลี่ยนไป/);
  from("accept", b, { id: T.id, bet: 0, mins: 10 }); from("accept", c, { id: T.id, bet: 0, mins: 10 }); assert.match(last(c, "msg").msg, /ไม่ว่าง/); go(1500);
  assert.equal(RT().phase, "play"); const s = [last(a, "state"), last(b, "state")]; assert.deepEqual(s.map((x) => x.side).sort(), ["b", "w"]); assert.deepEqual(s.map((x) => x.legal.length).sort((x, y) => x - y), [0, 20]);
  const d = (p) => { const i = RT().sides.findIndex((x) => x.pid === p.id), z = M.seatOf(T, i); return Math.hypot(p.at.x - z.x, p.at.y - z.y); }; assert(d(a) < 75 && d(b) < 75);
});
ok("เดินผิดตา ผิดกติกา หรือคนนอกเดิน ไม่มีผล", () => { const f = RT().g.board.join(); from("move", who("b"), { from: sq("e7"), to: sq("e5") }); from("move", who("w"), { from: sq("e2"), to: sq("e5") }); from("move", c, { from: sq("e2"), to: sq("e4") }); from("move", who("w"), { from: "constructor" }); assert.equal(RT().g.board.join(), f); });
ok("คนดู: เห็นกระดาน แต่ไม่ได้ช่องที่เดินได้ เดินไกลแล้วหลุด", () => { from("look", c, { id: T.id }); const s = last(c, "state"); assert.deepEqual([s.side, s.legal, s.watchers], [null, [], 1]); from("resign", c, { gid: RT().gid }); from("draw", c); assert.equal(RT().phase, "play"); c.at.x = 2000; go(600); assert.equal(RT().watchers.size, 0); assert(last(c, "end")); c.at.x = 0; });
ok("หมากจริงขยับ กินแล้วหายพร้อมฝุ่น · รุกฆาต คิงล้ม เล่นเฉยๆ ไม่ได้เงิน", () => {
  const k = RT().objs.get(sq("f2")).key; for (const m of MATE) mv(m); assert.equal(RT().objs.get(sq("f3")).key, k); const at = M.squareAt(T, sq("f3"), M.whiteYaw(T, RT())); assert(Math.abs(wos.get(k).position.x - at.x) < 0.1);
  assert.equal(RT().phase, "over"); const w = who("b"), l = who("w"); assert.equal(last(w, "state").over.you, "win"); assert.equal(last(w, "state").over.gain, 0); assert.equal(last(l, "state").over.you, "lose"); assert.equal(last(w, "state").over.rank, 1);
  assert.equal(money.get(w.char), w === a ? 200 : 100); assert(Math.abs(facing(RT().objs.get(sq("e1")).obj).up) < 1e-9); assert(Math.abs(facing(RT().objs.get(sq("e8")).obj).up - 1) < 1e-9); assert.equal(Object.keys(M.ledger.owed).length, 0);
});
ok("เล่นอีกตา: สลับสี กระดานเรียงใหม่ · คู่เดิมนับอันดับวันละครั้ง", () => {
  const w = who("w"), sum = money.get("1") + money.get("2"); from("rematch", a); assert.equal(last(a, "state").over.asked, true); assert.equal(last(b, "state").over.other, true); from("rematch", b); assert.equal(RT().phase, "play"); assert.equal(who("b"), w); assert.equal(wos.size, 33);
  for (const m of MATE) mv(m); assert.equal(money.get("1") + money.get("2"), sum); assert.deepEqual([M.stats.c1.w + M.stats.c2.w, M.stats.c1.rw + M.stats.c2.rw], [2, 1]);
  stand(); assert.equal(wos.size, 0); assert.equal(hidden.size, 0);
});
ok("กินหมาก: ตัวที่โดนกินหายหลังตัวเดินมาถึง", () => { start(a, b); for (const m of ["e2e4", "d7d5", "e4d5"]) mv(m); const f = fx.length; assert.equal(wos.size, 33); go(400); assert.equal(wos.size, 32); assert.equal(fx.length, f + 1); from("resign", a, { gid: "เก่า" }); assert.equal(RT().phase, "play"); from("resign", a, { gid: RT().gid }); assert.equal(last(b, "state").over.why, "resign"); stand(); });
ok("เลื่อนขั้น: เปลี่ยนตัวหมากจริงตามที่เลือก", () => { start(a, b); RT().g = M.R.create("7k/P7/8/8/8/8/8/7K w - - 0 1"); RT().objs.set(sq("a7"), RT().objs.get(sq("a2"))); mv("a7a8n"); go(600); assert.match(RT().objs.get(sq("a8")).obj.modelPath, /KnightWHITE/); assert.equal(RT().over.why, "material"); stand(); });
ok("เดิมพัน: หักสองฝั่ง คนชนะได้ทั้งกอง · เกินสูงสุดหรือเงินไม่พอวางไม่ได้", () => {
  money.set("1", 200); money.set("2", 100); go(11000);
  for (const [bet, re] of [[501, /ไม่เกิน 500/], [300, /ไม่พอ/], [1.5, /ตัวเลขเต็ม/], [-5, /ตัวเลขเต็ม/], ["x", /ตัวเลขเต็ม/]]) { from("open", a, { id: T.id, bet, mins: 3 }); assert.match(last(a, "msg").msg, re); assert.equal(RT().phase, "idle"); }
  start(a, b, 50, 3); assert.deepEqual([money.get("1"), money.get("2")], [150, 50]); const e = JSON.parse(fs.readFileSync(path.join(DATA, "ledger.json"))).escrow; assert.deepEqual(Object.values(e)[0].keys.slice().sort(), ["c1", "c2"]);
  from("resign", b, { gid: RT().gid }); assert.deepEqual([money.get("1"), money.get("2")], [250, 50]); assert.equal(last(a, "state").over.gain, 100); assert.deepEqual(M.ledger, { escrow: {}, owed: {} });
});
ok("เล่นอีกตาแบบเดิมพัน: เงินไม่พอ = ไม่เริ่ม ไม่มีใครเสียเงิน", () => { money.set("2", 10); from("rematch", a); from("rematch", b); assert.equal(RT().phase, "over"); assert.match(last(a, "msg").msg, /เงินไม่พอ/); assert.deepEqual([money.get("1"), money.get("2")], [250, 10]); stand(); money.set("2", 100); });
ok("หักเงินคนที่สองไม่สำเร็จ = คืนคนแรก และเลิกโต๊ะ", () => { money.set("1", 200); go(11000); from("open", a, { id: T.id, bet: 50, mins: 3 }); go(2000); from("accept", b, { id: T.id, bet: 50, mins: 3 }); payFail = RT().sides[1].pid; go(2000); payFail = null; assert.equal(RT().phase, "idle"); assert.deepEqual([money.get("1"), money.get("2")], [200, 100]); assert.deepEqual(M.ledger.escrow, {}); });
ok("เสมอ: ขอ ปฏิเสธ รับ · คืนเงินทั้งคู่", () => {
  start(a, b, 50); from("draw", a); assert.equal(last(b, "state").offer, "them"); from("answer", a, { ok: true }); assert.equal(RT().phase, "play"); from("answer", b, { ok: false }); assert.equal(RT().offer, null);
  from("draw", a); assert.match(last(a, "msg").msg, /เพิ่งขอไป/); from("draw", b); from("answer", a, { ok: true }); assert.equal(RT().over.why, "agree"); assert.deepEqual([money.get("1"), money.get("2")], [200, 100]); stand();
});
ok("หมดเวลาแพ้ · อีกฝั่งเหลือคิงตัวเดียว = เสมอ", () => {
  start(a, b, 10, 3); const w = who("w"); go(181000); assert.equal(RT().over.why, "time"); assert.equal(last(w, "state").over.you, "lose"); stand();
  start(a, b, 0, 3); RT().g = M.R.create("7k/8/8/8/8/8/8/R6K w - - 0 1"); go(181000); assert.equal(RT().over.why, "timebare"); stand(); money.set("1", 200); money.set("2", 100);
});
ok("หลุดแล้วกลับมาใน 2 นาที: เวลาหยุดรอ กลับมานั่งเล่นต่อฝั่งเดิม", () => {
  start(a, b, 50); go(10000); const side = RT().sides.findIndex((s) => s.key === "c2"); quit(b); const clk = RT().clock.slice(); assert.equal(last(a, "state").away.name, "คน 2"); go(60000); assert.deepEqual(RT().clock, clk); from("move", who("w") || a, { from: 12, to: 28 }); assert.equal(RT().ply, 0);
  b = join("2", { x: 9000, y: 0 }); go(9000); assert.equal(RT().sides[side].phase, "sit"); assert.equal(last(b, "state").away, null); assert(Math.hypot(b.at.x, b.at.y) < 200); assert.deepEqual([money.get("1"), money.get("2")], [150, 50]);
});
ok("หลุดเกิน 2 นาที: คืนเงินทั้งคู่ ไม่นับแพ้ชนะ จำว่าหลุด · เงินรอจนเจ้าตัวกลับมา ไม่จ่ายซ้ำ", () => {
  const was = { ...M.stats.c2 }; quit(b); go(121000); assert.equal(last(a, "state").over.why, "drop"); assert.equal(money.get("1"), 200); assert.equal(money.get("2"), 50); assert.deepEqual([M.stats.c2.w, M.stats.c2.l, M.stats.c2.drop], [was.w, was.l, was.drop + 1]);
  from("leave", a); assert.equal(RT().phase, "idle"); b = join("2", { x: 200, y: 50 }); go(5000); assert.equal(money.get("2"), 100); from("hello", b); go(20000); assert.equal(money.get("2"), 100);
});
ok("หลุดครบ 2 ครั้งในวันเดียว: เดิมพันไม่ได้ เล่นเฉยๆ ได้ พรุ่งนี้เดิมพันได้", () => {
  start(a, b, 50); quit(b); go(121000); from("leave", a); b = join("2", { x: 200, y: 50 }); go(11000); from("look", b, { id: T.id }); assert.match(last(b, "setup").noBet, /ครบ 2 ครั้ง/); from("open", b, { id: T.id, bet: 10, mins: 3 }); assert.equal(RT().phase, "idle");
  start(b, a, 0); from("resign", b, { gid: RT().gid }); stand(); go(86400000); go(11000); from("look", b, { id: T.id }); assert.equal(last(b, "setup").noBet, "");
});
ok("วาร์ปหนีกลางเกม = แพ้ ไม่ได้เงินคืน", () => { start(a, b, 50); b.at.x = 5000; go(6000); assert.equal(last(a, "state").over.why, "left"); assert.deepEqual([money.get("1"), money.get("2")], [250, 50]); assert(last(b, "end")); from("leave", a); assert.equal(RT().phase, "idle"); b.at = { x: 200, y: 50, z: 95 }; money.set("1", 200); money.set("2", 100); });
ok("resource ปิดกลางเกม และเซิร์ฟดับกลางเกม: คืนเงินทั้งคู่", () => {
  start(a, b, 50); fire("resourceStop", "Portkey_Chess"); assert.deepEqual([money.get("1"), money.get("2")], [200, 100]); assert.equal(wos.size, 0); assert.equal(hidden.size, 0); assert(!pages.has("chess"));
  fire("resourceStart", "Portkey_Chess"); start(a, b, 50); const file = fs.readFileSync(path.join(DATA, "ledger.json")); players = []; fire("resourceStop", "Portkey_Chess");
  // ดับกะทันหัน: ไฟล์ค้างอยู่แบบตอนกำลังเล่น
  fs.writeFileSync(path.join(DATA, "ledger.json"), file); money.set("1", 150); money.set("2", 50); on.clear(); client.clear(); jobs.clear(); wos.clear(); hidden.clear(); delete require.cache[require.resolve("../server/main.js")]; M = require("../server/main.js"); T = M.cfg.tables[0];
  fire("resourceStart", "Portkey_Chess"); assert.deepEqual(M.ledger.escrow, {}); a = join("1", { x: -100, y: 200 }); b = join("2", { x: 200, y: 50 }); go(5000); assert.deepEqual([money.get("1"), money.get("2")], [200, 100]); assert.equal(M.history.at(-1).why, "restart"); players.push(adm, c); fire("hmp:character:loaded", { player: c, character: { id: "3" } });
});
ok("เดินติดของ: ลองใหม่แล้วพานั่งให้เอง · นั่งไม่ได้ = โต๊ะกลับมาว่าง", () => {
  go(11000); a.at = { x: -100, y: 200, z: 95 }; a.walkEnd = "blocked"; from("open", a, { id: T.id, bet: 0, mins: 3 }); go(4000); assert.equal(a.moves.slice(-2).length, 2); assert.equal(RT().sides.find(Boolean).phase, "sit"); from("leave", a); assert.equal(RT().phase, "idle");
  seatOk = false; go(11000); a.at = { x: -100, y: 200, z: 95 }; from("open", a, { id: T.id, bet: 0, mins: 3 }); go(4000); assert.equal(RT().phase, "idle"); assert.equal(wos.size, 0); seatOk = true; a.walkEnd = "arrived";
  a.mute = true; from("open", a, { id: T.id, bet: 0, mins: 3 }); go(10000); assert.equal(RT().phase, "idle"); a.mute = false;
});
ok("คนรับคำท้าลุกหรือหลุดก่อนถึงเก้าอี้ คนเปิดรอต่อ · คนเปิดหลุด = ปิดโต๊ะ", () => {
  go(11000); from("open", a, { id: T.id, bet: 0, mins: 3 }); go(2000); b.at = { x: 200, y: 50, z: 95 }; b.walkEnd = null; from("accept", b, { id: T.id, bet: 0, mins: 3 }); go(300); quit(b); assert.equal(RT().phase, "open"); assert.equal(RT().sides.filter(Boolean).length, 1);
  b = join("2", { x: 200, y: 50 }); go(5000); from("look", b, { id: T.id }); assert(last(b, "challenge")); from("decline", b, { id: T.id }); assert.match(last(a, "msg").msg, /ไม่รับคำท้า/); quit(a); assert.equal(RT().phase, "idle"); a = join("1", { x: -100, y: 200 }); go(5000);
});
ok("เก้าอี้มีคนยืนทับ = โต๊ะไม่ว่าง · อยู่ไกลกดไม่ได้ · คนละโลกไม่เห็นโต๊ะ", () => {
  const s = M.seatOf(T, 0); c.at = { x: s.x, y: s.y, z: 95 }; go(11000); from("look", a, { id: T.id }); assert.match(last(a, "msg").msg, /โต๊ะไม่ว่าง/); c.at = { x: 0, y: 220, z: 95 };
  a.sent = []; a.at.x = 4000; from("look", a, { id: T.id }); assert.equal(a.sent.length, 0); a.at.x = -100; a.virtualWorld = 7; go(2500); assert.equal(last(a, "tables").list.length, 0); a.virtualWorld = 0; go(2500);
});
ok("เปลี่ยนตัวละครกลางเกม = ตัวเก่าหลุด · กลับมาเป็นตัวเดิมเล่นต่อได้", () => { start(a, b); fire("hmp:character:loaded", { player: b, character: { id: "77" } }); assert.equal(RT().sides.find((s) => s.key === "c2").phase, "away"); fire("hmp:character:loaded", { player: b, character: { id: "2" } }); go(8000); assert.equal(RT().sides.find((s) => s.key === "c2").phase, "sit"); });
ok("แอดมินหยุดเกมและลบโต๊ะ: คืนเงิน ของบนโต๊ะหาย", () => { from("resign", a, { gid: RT().gid }); stand(); money.set("1", 200); money.set("2", 100); start(a, b, 50); act(adm, "stop", { id: T.id }); assert.equal(RT().phase, "idle"); assert.deepEqual([money.get("1"), money.get("2")], [200, 100]); assert(last(a, "end")); start(a, b, 50); act(adm, "del", { id: T.id }); assert.deepEqual([money.get("1"), money.get("2")], [200, 100]); assert.equal(M.cfg.tables.length, 0); assert.equal(wos.size, 0); });
ok("โต๊ะเปล่า + เก้าอี้พร็อพ · กระดานที่วางเป็นพร็อพถูกย่อซ่อนแล้วคืนขนาด", () => {
  go(16000); adm.at = { x: 0, y: -80, z: 95 }; for (const [i, x] of [-80, 80].entries()) WorldObject.create(`chair${i}`, "/Game/X/SM_Wood_Chair.SM_Wood_Chair", { x, y: 0, z: 0 }).setVirtualWorld(0); const w = WorldObject.create("old", "/Game/X/SM_ChessBoard.SM_ChessBoard", { x: 0, y: 0, z: 75, scale: 1.2 }); w.setVirtualWorld(0);
  assert.equal(scan({ x: 0, y: 0, z: 75, native: [] }, []).ok, true); T = M.cfg.tables[0]; assert.equal(T.seats[0].yaw % 180, 0); assert.equal(w.scale, 0.001); act(adm, "done"); assert.equal(w.scale, 1.2); assert.equal(wos.size, 3); wos.clear();
});
ok("เสียงตอนเล่น: เดิน กิน ถึงตา จบ ตามที่เลือก จังหวะที่ปิดเงียบ", () => {
  go(16000); adm.at.x = 900; snd.length = 0; a.at = { x: -100, y: 200, z: 95 }; b.at = { x: 200, y: 50, z: 95 }; start(a, b); assert.equal(snd.length, 0); const next = who("b").id;
  mv("e2e4"); assert.deepEqual(snd, [["CIV_WEK_04_02_Imelda_chess_slide_02", null]]); go(1000); assert.deepEqual(snd.at(-1), ["TransfigObs_WizardChess_Turn_Play", next]); mv("d7d5"); go(1000); snd.length = 0; mv("e4d5"); go(1000); assert.deepEqual(snd.map((x) => x[0]), ["CIV_WEK_04_02_Imelda_chess_slide_02", "zzt_Chess_Piece_impact", "TransfigObs_WizardChess_Turn_Play"]);
  snd.length = 0; from("resign", a, { gid: RT().gid }); go(1000); assert.deepEqual(snd, [["TransfigObs_WizardChess_Checkmate_Play", null]]); stand();
});
const openBot = (lv, mins = 10) => { go(11000); a.at = { x: -100, y: 200, z: 95 }; b.at = { x: 200, y: 50, z: 95 }; from("look", a, { id: T.id }); assert.equal(last(a, "setup").bots.length, 3); from("open", a, { id: T.id, bet: 50, mins, bot: lv }); go(2000); assert.equal(RT().phase, "play"); };
/** คนเดินตามที่บอทระดับง่ายเลือกให้ · บอทเดินเองจากเวลาที่ผ่านไป */
const step1 = () => { const me = RT().sides.findIndex((x) => x && !x.bot), col = me === RT().white ? "w" : "b"; if (RT().g.turn === col) { const m = M.R.legal(RT().g)[0]; from("move", a, { from: m.from, to: m.to, promo: m.promo }); } const p = RT().ply; for (let i = 0; i < 60 && RT().phase === "play" && RT().g.turn !== col; i++) go(200); return p; };
ok("เล่นกับบอท: เริ่มทันที บอทนั่งและเดินเองใน 1-7 วินาที เงินกับสถิติไม่ขยับ จบแล้วเก็บตัวละคร", () => {
  go(16000); const m0 = money.get("1"), s0 = JSON.stringify(M.stats), d0 = JSON.stringify(M.daily); openBot("easy"); assert.equal(RT().bet, 0); assert.equal(bodies.size, 1); const bd = [...bodies.values()][0]; assert.match(bd.clip, /Sitting/); assert.match(bd.label, /ง่าย/); const st = RT().sides.findIndex((x) => x.bot); assert.equal(bd.z, M.seatOf(T, st).z + 95); assert.equal(last(a, "state").bot, true);
  for (let i = 0; i < 4; i++) step1(); assert(RT().ply >= 7, String(RT().ply)); go(11000); from("look", b, { id: T.id }); assert.equal(last(b, "state").side, null);
  from("draw", a); go(1500); assert.match(last(a, "msg").msg, /บอทขอเล่นต่อ/); from("resign", a, { gid: RT().gid }); assert.equal(last(a, "state").over.rank, 0); const w = RT().white; from("rematch", a); assert.equal(RT().phase, "play"); assert.equal(RT().white, 1 - w); go(8000); from("resign", a, { gid: RT().gid }); from("leave", a); assert.equal(RT().phase, "idle"); assert.equal(bodies.size, 0); assert.equal(wos.size, 0);
  assert.deepEqual([money.get("1"), JSON.stringify(M.stats), JSON.stringify(M.daily)], [m0, s0, d0]);
});
ok("เล่นกับบอทจนจบ · บอทเปลี่ยนตาไม่ค้างแม้แอดมินไม่ได้ทำอะไร", () => { openBot("mid"); for (let i = 0; i < 200 && RT().phase === "play"; i++) step1(); assert.equal(RT().phase, "over"); assert.notEqual(RT().over.why, "time"); from("leave", a); go(500); assert.equal(RT().phase, "idle"); });
ok("หลุดระหว่างเล่นกับบอท: กลับมาบอทเดินต่อ · ไม่กลับ = ปิดโต๊ะ ไม่นับหลุด", () => {
  openBot("hard"); step1(); { const col = RT().sides.findIndex((x) => !x.bot) === RT().white ? "w" : "b", m = RT().g.turn === col && M.R.legal(RT().g)[0]; if (m) from("move", a, { from: m.from, to: m.to }); } const ply = RT().ply; quit(a); go(20000); assert.equal(RT().ply, ply, "บอทต้องรอ"); a = join("1", { x: -100, y: 200 }); go(15000); assert(RT().ply > ply, "บอทต้องเดินต่อ");
  const s0 = JSON.stringify(M.stats); quit(a); go(125000); assert.equal(RT().phase, "idle"); assert.equal(bodies.size, 0); assert.equal(JSON.stringify(M.stats), s0); a = join("1", { x: -100, y: 200 }); go(5000);
});
ok("แอดมิน: ปิดบอท เลือกตัว ลองวาง ปรับความสูง ย้อน แล้วเก็บเมื่อบันทึก", () => {
  assert(act(adm, "set", { k: "bot", v: "x" }).error); act(adm, "set", { k: "bot", v: "AlbieWeekes" }); assert(!M.adminState(adm).bodies.some(([k]) => k === "AlbieWeekes")); act(adm, "set", { k: "botOn", v: false }); go(11000); a.sent = []; from("open", a, { id: T.id, bet: 0, mins: 3, bot: "easy" }); assert.match(last(a, "msg").msg, /บอทไม่ได้/); assert.equal(RT().phase, "idle"); act(adm, "set", { k: "botOn", v: true }); from("open", a, { id: T.id, bet: 0, mins: 3, bot: "constructor" }); assert.equal(RT().phase, "idle");
  adm.at.x = 0; act(adm, "edit", { id: T.id }); assert.equal(act(adm, "tryBot"), null); const z = () => [...bodies.values()][0].z, z0 = z(); assert.equal([...bodies.values()][0].id, "PercivalPippin"); act(adm, "tune", { k: "botZ", by: -5 }); assert.equal(z(), z0 - 5); act(adm, "undo"); assert.equal(z(), z0); act(adm, "trySit", { side: 1 }); assert.equal([...bodies.values()][0].x, M.seatOf(T, 0).x); act(adm, "tryBot"); assert.equal(bodies.size, 0); act(adm, "tryBot"); act(adm, "done"); assert.equal(bodies.size, 0); adm.at.x = 900; act(adm, "set", { k: "bot", v: "PercivalPippin" });
});
const F0 = { x: 3000, y: 0, z: 95 }, FL = () => [...M.floors.values()].at(-1), FT = () => M.live.get(FL().id);
const spot = (p, o = {}) => ({ x: p.at.x + 90, y: p.at.y, z: 0, seats: [[p.at.x, p.at.y, 0, 0], [p.at.x + 180, p.at.y, 0, 180]], ...o });
const nigh = (x, y) => assert(Math.abs(x - y) < 0.2, `${x} ${y}`);
const useKit = (p, o) => { go(11000); p.sent = []; menus.get("pkchess").run(p, "chess_set"); const q = last(p, "kit"); if (q) from("kit", p, { tok: q.tok, ...(o || spot(p)) }); return last(p, "setup"); };
const lay = (p, d = {}) => { const s = useKit(p); assert(s, JSON.stringify(last(p, "msg"))); from("open", p, { id: s.id, bet: 0, mins: 10, ...d }); go(1000); return FL(); };
ok("ชุดพกพา: ไอเท็มเข้าคลังพร้อมรูป · ที่ไม่เหมาะหรือข้อมูลปลอมกางไม่ได้", () => {
  const it = items.get("chess_set"); assert.equal(it.label, "ชุดหมากรุกพกพา"); assert(fs.existsSync(path.join(__dirname, "..", it.image.split("Portkey_Chess/")[1]))); assert.equal(menus.get("pkchess").list(a, "bread").length, 0); assert.equal(menus.get("pkchess").list(a, "chess_set")[0].name, "กางหมากรุก");
  a.at = { ...F0 }; b.at = { x: 3100, y: 160, z: 95 }; money.set("1", 200); money.set("2", 200);
  for (const [no, re] of [["steep", /เอียง/], ["wall", /หันไปทางโล่ง/], ["water", /ในน้ำ/], ["none", /หาที่วาง/]]) { assert(!useKit(a, { no })); assert.match(last(a, "msg").msg, re); }
  for (const bad of [{ x: 9000 }, { z: 500 }, { seats: "x" }, { seats: [[3000, 0, 0, 0]] }, { seats: [[3000, 0, 0, 0], [3010, 0, 0, 0]] }, { seats: [[5000, 0, 0, 0], [5180, 0, 0, 0]], x: 5090 }]) assert(!useKit(a, spot(a, bad)));
  from("kit", a, { tok: "ปลอม", ...spot(a) }); assert(!last(a, "setup")); from("open", a, { id: "kit-x", bet: 0, mins: 10 }); assert.equal(M.floors.size, 0);
});
ok("ชุดพกพา: นั่งตรงที่ยืนไม่เดิน เพื่อนยืนรอฝั่งตรงข้ามได้ มานั่งแล้วเริ่ม · หมากอยู่หน้าเจ้าของ กล้องใช้ค่าบนพื้น", () => {
  b.at = { x: 3180, y: 0, z: 95 }; const mv0 = a.moves.length, t = lay(a), s = last(a, "sit"); assert.equal(a.moves.length, mv0); assert.deepEqual([s.x, s.y, s.z, s.yaw, s.exit.x], [3000, 0, 0, 45, 3000]); assert.deepEqual([s.guard.x, s.guard.gap], [t.x, 8]); { const e = [M.S.cell, M.S.cellY].map((v) => v * 4 + 3), q = [s.guard.hv, s.guard.hu]; if (M.S.boardTurn % 180) e.reverse(); e.forEach((v, i) => nigh(v, q[i])); } assert.match(s.pose, /RelaxOnFloor/); assert.equal(FT().phase, "open"); assert.equal([...wos.values()].length, 33); assert(last(a, "wait")); assert(last(b, "tables").list.some((q) => q.id === t.id));
  assert(!JSON.stringify(M.cfg.tables).includes("kit-")); from("look", b, { id: t.id }); assert.equal(last(b, "challenge").name, "คน 1"); from("accept", b, { id: t.id, bet: 0, mins: 10 }); go(2000); assert.equal(FT().phase, "play"); assert.equal(last(b, "sit").yaw, -135);
  for (const [p, i] of [[a, 0], [b, 1]]) { const st = last(p, "state"), king = M.squareAt(t, sq(st.side === "w" ? "e1" : "e8"), M.whiteYaw(t, FT())), me = t.seats[i], ot = t.seats[1 - i]; assert(Math.hypot(king.x - me.x, king.y - me.y) < Math.hypot(king.x - ot.x, king.y - ot.y)); assert.deepEqual([st.geo.dist, st.geo.pitch], [M.S.camDistF, M.S.camPitchF]); }
  act(adm, "kitTune", { k: "camPitchF", by: 2 }); assert.equal(last(a, "state").geo.pitch, 68); assert.equal(M.S.camPitch, 66); act(adm, "kitTune", { k: "camPitchF", by: -2 });
  from("resign", b, { gid: FT().gid }); assert.equal(FT().phase, "over"); from("rematch", a); from("rematch", b); assert.equal(FT().phase, "play"); from("resign", a, { gid: FT().gid }); from("leave", b); from("leave", a); assert.deepEqual([M.floors.size, wos.size, M.live.has(t.id)], [0, 0, false]); assert(!last(a, "tables").list.some((q) => q.id === t.id)); go(200000); assert.equal(M.floors.size, 0);
});
ok("ท่านั่งพื้น: ผู้เล่นเปลี่ยนเอง จำไว้กับตัวละคร ไม่กระทบคนอื่นและบอท · โต๊ะธรรมดาไม่มี", () => {
  b.at = { x: 3100, y: 160, z: 95 }; lay(a, { bot: "easy" }); assert.equal(last(a, "state").floor, true); assert.match(last(a, "sit").pose, /HUM_/); from("pose", a); const r = last(a, "repose"); assert.match(r.pose, /HUF_/); assert.equal(r.yaw, 45); assert(r.guard); assert.match([...bodies.values()][0].clip, /HUM_/); from("resign", a, { gid: FT().gid }); from("leave", a);
  lay(a); assert.match(last(a, "sit").pose, /HUF_/); go(11000); b.sent = []; from("pose", b); assert.equal(last(b, "repose"), null); from("leave", a); lay(b); assert.match(last(b, "sit").pose, /HUM_/); from("leave", b); lay(a); from("pose", a); assert.match(last(a, "repose").pose, /HUM_/); from("leave", a);
  go(3000); assert.deepEqual(JSON.parse(fs.readFileSync(path.join(DATA, "poses.json"), "utf8")), { c1: "relax" });
});
ok("ชุดพกพา: เดิมพันหลุดแล้วกลับมาเล่นต่อ · หลุดเกินเวลาคืนเงิน กระดานหาย", () => {
  b.at = { x: 3100, y: 160, z: 95 }; money.set("1", 200); money.set("2", 200); M.S.betOn = true; const bm = M.S.betMax; M.S.betMax = 500; let t = lay(a, { bet: 50 }); from("accept", b, { id: t.id, bet: 50, mins: 10 }); go(4000); assert.equal(FT().phase, "play"); assert.deepEqual([money.get("1"), money.get("2")], [150, 150]);
  quit(a); go(10000); assert.equal(FT().phase, "play"); a = join("1", { x: 9000, y: 0 }); go(9000); assert.equal(FT().sides[0].phase, "sit"); quit(a); go(125000); assert.equal(last(b, "state").over.why, "drop"); from("leave", b); assert.deepEqual([M.floors.size, wos.size, money.get("2")], [0, 0, 200]); a = join("1", { ...F0 }); go(6000); assert.equal(money.get("1"), 200); M.S.betMax = bm;
});
ok("ชุดพกพา: เงินไม่พอแล้วแก้ใหม่ได้ · ลุกก่อนเริ่มเก็บเอง · รอนานหมดอายุ · สองคนที่เดียวกันได้คนเดียว", () => {
  let s = useKit(a); from("open", a, { id: s.id, bet: 400, mins: 10 }); assert.match(last(a, "msg").msg, /ไม่พอ/); assert.equal(M.floors.size, 0); from("open", a, { id: s.id, bet: 0, mins: 10 }); go(1000); assert.equal(FT().phase, "open"); assert(!useKit(b)); assert.match(last(b, "msg").msg, /ใกล้กระดาน/); from("leave", a); assert.deepEqual([M.floors.size, wos.size], [0, 0]);
  s = useKit(a); go(200000); from("open", a, { id: s.id, bet: 0, mins: 10 }); assert.equal(M.floors.size, 0);
  s = useKit(a); const q = (menus.get("pkchess").run(b, "chess_set"), last(b, "kit")); from("kit", b, { tok: q.tok, ...spot(b) }); const s2 = last(b, "setup"); from("open", a, { id: s.id, bet: 0, mins: 10 }); from("open", b, { id: s2.id, bet: 0, mins: 10 }); go(1000); assert.equal(M.floors.size, 1); assert.match(last(b, "msg").msg, /กางตรงนี้ไปแล้ว|ใกล้กระดาน/); from("leave", a);
});
ok("ชุดพกพากับบอท: บอทนั่งพื้นฝั่งตรงข้าม เดินเอง · มีคนยืนขวางที่บอทไม่เริ่ม · จบแล้วเก็บหมด", () => {
  b.at = { x: 3180, y: 0, z: 95 }; let s = useKit(a); from("open", a, { id: s.id, bet: 0, mins: 10, bot: "easy" }); assert.match(last(a, "msg").msg, /ฝั่งตรงข้าม/); assert.equal(M.floors.size, 0); b.at = { x: 3100, y: 160, z: 95 };
  from("open", a, { id: s.id, bet: 0, mins: 10, bot: "easy" }); go(1500); assert.equal(FT().phase, "play"); const bd = [...bodies.values()][0]; assert.deepEqual([bd.x, bd.z, bd.yaw], [3180, 95, -135]); assert.match(bd.clip, /RelaxOnFloor/); go(8000); if (FT().ply === 0) { const m = M.R.legal(FT().g)[0]; from("move", a, { from: m.from, to: m.to }); go(8000); } assert(FT().ply > 0);
  from("resign", a, { gid: FT().gid }); from("leave", a); assert.deepEqual([M.floors.size, wos.size, bodies.size], [0, 0, 0]);
});
ok("ชุดพกพา: เขตห้ามเล่น วงไพ่ใกล้ และปิดระบบ · API บอกว่ามีกระดานใกล้ไหม", () => {
  cards = { zone: () => "ห้องเรียน", near: () => false, playing: () => false }; assert(!useKit(a)); assert.match(last(a, "msg").msg, /ห้ามเล่น \(ห้องเรียน\)/); cards = { zone: () => "", near: () => true, playing: () => false }; assert(!useKit(a)); assert.match(last(a, "msg").msg, /ใกล้วงไพ่/); cards = { playing: () => true }; assert(!useKit(a)); assert.match(last(a, "msg").msg, /ลุกจากวงไพ่/); cards = { playing: () => false }; assert(useKit(a)); cards = null;
  act(adm, "set", { k: "kitOn", v: false }); assert(!useKit(a)); assert.match(last(a, "msg").msg, /ปิดชุด/); act(adm, "set", { k: "kitOn", v: true }); const at = { ...F0, areaId: "Overland", world: 0 }; assert.equal(API.near(at, 330), false); lay(a); assert.equal(API.near(at, 330), true); from("leave", a);
});
ok("แอดมินลองกาง: เห็นผลทันที คนอื่นแตะไม่ได้ เก็บเมื่อเสร็จ เดินหนี หรือออก · ลบหรือจัดกระดานพกพาไม่ได้", () => {
  fire("hmp:character:loaded", { player: adm, character: { id: "9", firstName: "คน" } });
  adm.at = { ...F0 }; a.at = { x: 3100, y: 160, z: 95 }; const open = () => { go(11000); adm.sent = []; const r = act(adm, "kitTry"); assert(typeof r === "string", JSON.stringify(r)); from("kit", adm, { tok: last(adm, "kit").tok, ...spot(adm) }); assert(M.adminState(adm).kit.trying); };
  open(); assert.deepEqual([wos.size, bodies.size, last(adm, "trysit").on, last(adm, "peek").on], [33, 1, true, true]); act(adm, "kitTune", { k: "floorZ", by: -3 }); assert.equal(last(adm, "trysit").z, -3); act(adm, "kitTune", { k: "botFloorZ", by: 4 }); assert.equal([...bodies.values()][0].z, 99); act(adm, "kitTune", { k: "camDistF", by: 0.1 }); assert.equal(last(adm, "peek").geo.dist, 2.5); assert.equal(act(adm, "kitTune", { k: "constructor", by: 1 }), null);
  act(adm, "kitTune", { k: "turnF", by: -5 }); assert.equal(last(adm, "trysit").yaw, 40); assert.equal([...bodies.values()][0].yaw, -140); act(adm, "kitTune", { k: "turnF", by: 5 }); act(adm, "kitTune", { k: "seatF", by: 2 }); { const q = FL(); for (const s of q.seats) nigh(Math.hypot(s.x - q.x, s.y - q.y), 110); } act(adm, "kitTune", { k: "seatF", by: -2 }); act(adm, "kitTune", { k: "seatF", by: 999 }); assert.equal(M.S.seatF, 130); act(adm, "kitTune", { k: "seatF", by: -22 });
  act(adm, "set", { k: "botPose", v: "relaxf" }); assert.match([...bodies.values()][0].clip, /HUF_/); act(adm, "set", { k: "botPose", v: "relax" }); assert(act(adm, "set", { k: "floorPose", v: "cross" }).error);
  from("look", a, { id: FL().id }); assert.match(last(a, "msg").msg, /แอดมินกำลังจัด/); act(adm, "kitPeek"); assert.equal(last(adm, "peek").on, false); act(adm, "kitTry"); assert.deepEqual([wos.size, bodies.size, M.floors.size, last(adm, "trysit").on], [0, 0, 0, false]);
  open(); adm.at.x = 6000; go(1000); assert.equal(M.floors.size, 0); adm.at = { ...F0 }; open(); from("leave", adm); fire("playerDisconnect", adm); assert.deepEqual([wos.size, M.floors.size], [0, 0]); fire("hmp:character:loaded", { player: adm, character: { id: "9", firstName: "คน" } }); adm.at.x = 900; for (const [k, v] of [["floorZ", 3], ["botFloorZ", -4], ["camDistF", -0.1]]) act(adm, "kitTune", { k, by: v });
  a.at = { ...F0 }; const t = lay(a); assert(act(adm, "del", { id: t.id }).error); assert(act(adm, "edit", { id: t.id }).error); assert(act(adm, "rename", { id: t.id, name: "x" }).error); assert(M.adminState(adm).tables.some((x) => x.floor && x.phase === "open")); act(adm, "stop", { id: t.id }); assert.equal(M.floors.size, 0); assert(act(a, "kitGive").error); act(adm, "kitGive"); assert.deepEqual(gave, ["chess_set"]);
  a.at = { x: -100, y: 200, z: 95 }; b.at = { x: 200, y: 50, z: 95 }; go(5000);
});
ok("ตั้งค่า: ตัวเลขผิดไม่รับ ปิดเดิมพันแล้ววางไม่ได้", () => { assert(act(adm, "set", { k: "betMax", v: "" }).error); assert.equal(act(adm, "set", { k: "reward", v: "20" }), null); assert(!("reward" in M.S)); act(adm, "set", { k: "betMax", v: "80" }); assert.equal(M.S.betMax, 80); act(adm, "set", { k: "betOn", v: false }); adm.at.x = 900; go(11000); from("look", a, { id: T.id }); assert.match(last(a, "setup").noBet, /ปิดเดิมพัน/); JSON.stringify(pages.get("chess").state(adm)); });
ok("/chesscheck และไฟล์เสียไม่ล้ม", () => {
  fire("chatCommand", a, "", "chesscheck"); from("check", a, { tables: 1, near: 1, view: true, alt: true, cam: { on: false, pulls: 9, no: 2, stolen: 1, flat: true, shapes: true } }); assert.match(chat.at(-1)[1], /ไม่ขึ้นจอ ❌.*ซ้ำ 9.*ไม่ให้เปิดกล้อง 2/); const t = chat.map((x) => x[1]).join("\n"); assert.match(t, /v1\.6\.0/); assert.match(t, /ปุ่ม Alt ✅/); fire("chatCommand", b, "", "chesscheck"); go(2000); assert.match(chat.at(-1)[1], /ไม่ตอบ/);
  M.flushAll(); { const f = path.join(DATA, "config.json"), o = JSON.parse(fs.readFileSync(f, "utf8")); delete o.settings.cellY; o.settings.cell = 6.95; fs.writeFileSync(f, JSON.stringify(o)); delete require.cache[require.resolve("../server/main.js")]; const m = require("../server/main.js"); assert.deepEqual([m.S.cell, m.S.cellY], [7.05, 6.85]); m.S.cell = 7.2; m.S.cellY = 6.9; fs.writeFileSync(f, JSON.stringify(m.cfg)); delete require.cache[require.resolve("../server/main.js")]; const m2 = require("../server/main.js"); assert.deepEqual([m2.S.cell, m2.S.cellY], [7.2, 6.9]); }
  fs.writeFileSync(path.join(DATA, "stats.json"), "{พัง"); delete require.cache[require.resolve("../server/main.js")]; assert.deepEqual(require("../server/main.js").stats, {}); assert(fs.existsSync(path.join(DATA, "stats.broken.json")));
});
fs.rmSync(DATA, { recursive: true, force: true });
process.stdout.write(`server.test: ${n} ผ่านทั้งหมด\n`);
