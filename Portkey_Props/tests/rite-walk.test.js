// v1.6.19 เดินไปเก้าอี้พิธี: playerMoveEnded = (player, owner, reason) · โดนขัดแล้วเดินใหม่ · ไม่ถึงจริงค่อยวาร์ป
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");

const SRC = path.join(__dirname, "..");
function load(players) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pkprops-w-"));
  const res = path.join(root, "resources", "Portkey_Props");
  fs.mkdirSync(res, { recursive: true });
  fs.cpSync(path.join(SRC, "package.json"), path.join(res, "package.json"));
  fs.cpSync(path.join(SRC, "server"), path.join(res, "server"), { recursive: true });
  const data = path.join(root, "data", "Portkey_Props");
  fs.mkdirSync(data, { recursive: true });
  fs.writeFileSync(path.join(data, "seats.json"), JSON.stringify({ list: [
    { id: "s1", propId: "", group: "bench", pose: "", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" },
    { id: "s2", propId: "", group: "bench", pose: "", x: 5000, y: 0, z: 0, yaw: 0, areaId: "Overland" }] }));
  fs.writeFileSync(path.join(data, "rites.json"), JSON.stringify({ list: [
    { id: "r1", name: "หมวก", x: 300, y: 0, z: 0, areaId: "Overland", seatId: "s1", sitSec: 10, hat: { kind: "sorting" } }] }));
  let now = 0, seq = 0; const timers = new Map();
  const on = {}, onClient = {}, exported = {};
  const ctx = {
    require, process, Buffer, URL, console: { log() {}, warn() {}, error() {} }, __dirname: path.join(res, "server"),
    setTimeout: (f, ms) => { timers.set(++seq, { f, at: now + (ms || 0) }); return seq; }, clearTimeout: (id) => timers.delete(id),
    setInterval: () => 0, clearInterval() {},
    Events: { on: (n, f) => { (on[n] ||= []).push(f); }, onClient: (n, f) => { onClient[n] = f; }, emit() {} },
    Exports: { get: (r) => (r === "Portkey_Dormitory" ? {} : null), register: (n, v) => { exported[n] = v; } },
    PlayerManager: { getAll: () => players }, WorldObject: { create: () => ({ destroy() {} }) }, Chat: { sendToPlayer() {} },
  };
  vm.createContext(ctx);
  const file = path.join(res, "server", "main.js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  (on.resourceStart || []).forEach((f) => f("Portkey_Props"));
  const tick = (ms) => { const end = now + ms; for (;;) { const n = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!n) break; now = n[1].at; timers.delete(n[0]); n[1].f(); } now = end; };
  const fire = (n, ...a) => (on[n] || []).forEach((f) => f(...a));
  return { api: exported.api, onClient, tick, fire };
}
function player(id, x = 1500) {
  const p = { id, nickname: "p" + id, accountId: "a" + id, position: { x, y: 0, z: 95 }, moves: [], warps: [], sent: [], canMove: true,
    location() { return { areaId: "Overland", position: p.position }; },
    moveTo(mx, my, mz, o) { if (!p.canMove) return false; p.moves.push(o); p.dest = { x: mx, y: my, z: mz }; return true; },
    stopMoving() { return true; }, teleport(tx, ty, tz) { p.warps.push(tx); return 1; },
    emit(e, d) { p.sent.push(e); }, sendChat() {} };
  return p;
}
const start = (sv, p, ends = []) => { const e = sv.api.startRite(p, { house: "Ravenclaw", silent: true, onEnd: (w) => ends.push(w) }); assert.equal(e, null); return ends; };
const sat = (p) => p.sent.includes("pkprops:sitok");
const OWN = "Portkey_Props";

test("เดินถึง: นั่งโดยไม่วาร์ป", () => {
  const p = player(1), sv = load([p]); start(sv, p);
  assert.equal(p.moves.length, 1); assert.equal(sat(p), false);
  p.position = p.dest; sv.fire("playerMoveEnded", p, OWN, "arrived");
  assert.equal(sat(p), true); assert.equal(p.warps.length, 0);
  assert.equal(sv.api.lastRiteWalk().warped, false);
});
test("วาร์ปที่มาช้าขัดการเดิน (travel): เดินใหม่ ไม่กระโดดไปนั่งทันที", () => {
  const p = player(1), sv = load([p]); start(sv, p);
  sv.fire("playerMoveEnded", p, OWN, "travel");
  assert.equal(sat(p), false); assert.equal(p.warps.length, 0);
  sv.tick(1000); assert.equal(p.moves.length, 2);
  p.position = p.dest; sv.fire("playerMoveEnded", p, OWN, "arrived"); assert.equal(sat(p), true); assert.equal(p.warps.length, 0);
});
test("moveTo คืน false (ตัวละครยังโหลดไม่เสร็จ): ลองใหม่", () => {
  const p = player(1); p.canMove = false; const sv = load([p]); start(sv, p);
  assert.equal(p.moves.length, 0); p.canMove = true; sv.tick(1000); assert.equal(p.moves.length, 1);
});
test("ติดของขวาง 2 ครั้ง: วาร์ปไปแล้วรอถึงก่อนนั่ง แม้เริ่มไกลเกิน 30 ม.", () => {
  const p = player(1, 6000), sv = load([p]); start(sv, p);
  sv.fire("playerMoveEnded", p, OWN, "blocked"); sv.tick(1000); sv.fire("playerMoveEnded", p, OWN, "blocked");
  assert.equal(p.warps.length, 1); assert.equal(sat(p), false); sv.tick(1200); assert.equal(sat(p), true);
  assert.equal(sv.api.lastRiteWalk().why, "blocked");
});
test("การเดินของระบบอื่นไม่เกี่ยว · ตายระหว่างเดิน = จบแบบไม่สำเร็จ", () => {
  const p = player(1), sv = load([p]), ends = start(sv, p);
  sv.fire("playerMoveEnded", p, "other", "arrived"); assert.equal(sat(p), false); assert.equal(ends.length, 0);
  sv.fire("playerMoveEnded", p, OWN, "died"); assert.deepEqual(ends, ["fail"]);
});
test("ถึงคิวตอนนั่งเก้าอี้อื่นอยู่: ลุกแล้วเดิน", () => {
  const p = player(1, 5000), sv = load([p]);
  sv.onClient["pkprops:sit"](p, { id: "s2" }); assert.equal(sat(p), true); p.sent.length = 0;
  start(sv, p); assert.ok(p.sent.includes("pkprops:sitend")); assert.equal(p.moves.length, 0);
  sv.tick(700); assert.equal(p.moves.length, 1);
});
test("ออกเกมระหว่างเดิน (playerDisconnected): เก้าอี้ว่างให้คนถัดไป", () => {
  const p = player(1), q = player(2), sv = load([p, q]), ends = start(sv, p);
  sv.fire("playerDisconnected", p); assert.deepEqual(ends, ["fail"]); start(sv, q); assert.equal(q.moves.length, 1);
});
test("เดินไม่ถึงไม่รู้จบไม่ได้: โดนขัดซ้ำครบแล้วต้องได้นั่ง", () => {
  const p = player(1), sv = load([p]); start(sv, p);
  for (let i = 0; i < 4; i++) { sv.fire("playerMoveEnded", p, OWN, "travel"); sv.tick(1000); }
  sv.tick(1500); assert.equal(sat(p), true); assert.equal(p.moves.length, 4);
});
