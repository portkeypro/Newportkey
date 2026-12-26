// v0.4.2 ถึงคิว: รอวาร์ปถึงจุดเริ่มเดินจริงก่อนค่อยสั่งเดินไปเก้าอี้หมวก (v0.5.0 เดินเอง)
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");

const SRC = path.join(__dirname, "..");
function load() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "dorm-w-"));
  const res = path.join(root, "resources", "Portkey_Dormitory");
  fs.mkdirSync(res, { recursive: true });
  fs.copyFileSync(path.join(SRC, "package.json"), path.join(res, "package.json"));
  fs.cpSync(path.join(SRC, "server"), path.join(res, "server"), { recursive: true });
  let now = 0, seq = 0; const timers = new Map(), on = {}, onClient = {}, mod = { exports: {} }, started = [];
  const chat = [];
  const p = { id: 1, nickname: "anna", accountId: "acc", position: { x: 0, y: 0, z: 0 }, teleport() { return 77; }, moveTo() { started.push(p.nickname); return true; }, stopMoving() { return true; }, emit(e, d) { p.sent.push({ e, d: JSON.parse(d) }); }, sent: [], sendChat(t) { chat.push(t); } };
  const ctx = { require, module: mod, console: { log() {}, warn() {}, error() {} }, __dirname: path.join(res, "server"), process, Buffer,
    setTimeout: (f, ms) => { timers.set(++seq, { f, at: now + (ms || 0) }); return seq; }, clearTimeout: (i) => timers.delete(i), setInterval: () => 0, clearInterval() {},
    Events: { on: (n, f) => { (on[n] ||= []).push(f); }, onClient: (n, f) => { onClient[n] = f; } },
    Exports: { get: (r) => (r === "sixski-admin" ? { gameMinutes: () => 18 * 60 } : null), register() {} },
    Chat: { sendToPlayer: (_, t) => chat.push(String(t)) }, PlayerManager: { getAll: () => [p] } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(res, "server", "main.js"), "utf8"), ctx);
  for (const f of on.resourceStart || []) f("Portkey_Dormitory");
  const m = mod.exports; m._online().add(p);
  m._cfg().points = { register: null, hat: { x: 500, y: 0, z: 0, yaw: 0, areaId: "", obj: { id: "stool", x: 500, y: 0, z: 0, yaw: 0 } }, start: { x: 9000, y: 0, z: 0 } };
  const c = (n, d) => onClient[n](p, d == null ? undefined : JSON.stringify(d));
  c("dorm:open"); c("dorm:start");
  for (let i = 0; i < 10; i++) { const q = p.sent.filter((s) => s.e === "dorm:question").at(-1).d; c("dorm:answer", { no: q.no, pick: 0 }); }
  const tick = (ms) => { const end = now + ms; for (;;) { const n = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!n) break; now = n[1].at; timers.delete(n[0]); n[1].f(); } now = end; };
  return { p, started, chat, tick, fire: (n, ...a) => (on[n] || []).forEach((f) => f(...a)) };
}
test("ฉากโหลดช้า: ยังไม่สั่งเดินจนวาร์ปถึง แล้วพัก 1 วินาที", () => {
  const s = load();
  s.tick(5000); assert.equal(s.started.length, 0);
  s.fire("playerTeleportCompleted", s.p, 5, 0); s.tick(1500); assert.equal(s.started.length, 0, "วาร์ปของคำสั่งอื่นไม่นับ");
  s.fire("playerTeleportCompleted", s.p, 77, 0); s.tick(900); assert.equal(s.started.length, 0);
  s.tick(600); assert.deepEqual(s.started, ["anna"]);
});
test("เกมไม่แจ้งผลวาร์ปเลย: ไม่ค้าง เริ่มเดินเองใน 12 วินาที", () => {
  const s = load(); s.tick(12600); assert.equal(s.started.length, 1);
});
test("/checkdormi บอกแบบเก้าอี้และผลเดินล่าสุด", () => {
  const s = load(); s.tick(12600); for (let i = 0; i < 2; i++) { s.fire("playerMoveEnded", s.p, "Portkey_Dormitory:rite", "blocked"); s.tick(1100); }
  s.fire("chatCommand", s.p, "/checkdormi", "checkdormi", []);
  assert.match(s.chat.join("\n"), /เดินไปนั่งเอง/); assert.match(s.chat.join("\n"), /มีของขวางทาง/);
});
