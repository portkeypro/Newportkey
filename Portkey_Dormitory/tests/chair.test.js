// v0.5.0 เก้าอี้หมวก เสียงหมวก ปุ่มลอง จัดตำแหน่ง และย้ายบ้าน (ทำเองทั้งหมด ไม่มี Portkey_Props)
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");

const SRC = path.join(__dirname, "..");
const OWN = "Portkey_Dormitory:rite";
const CHAIR = { x: 1000, y: 0, z: 95, yaw: 0, areaId: "Hog", obj: { id: "stool", x: 1000, y: 0, z: 0, yaw: 0 }, seat: { f: 0, r: 0, u: 0, yaw: 0 } };
/** mp3 จำลอง: 44.1 kHz 128 kbps เฟรมละ 26.12 มิลลิวินาที */
function mp3(sec) {
  const f = Buffer.alloc(417); f[0] = 0xff; f[1] = 0xfb; f[2] = 0x90;
  return Buffer.concat(Array(Math.round(sec / (1152 / 44100))).fill(f));
}
const SLOTS = ["h02_pre", "h03_and", "h04_end", "h06_tie_suit", "h07_tie_but", "h08_tie_want",
  ...["daring", "direct", "ambitious", "farsighted", "curious", "thoughtful", "loyal", "patient"].map((t) => `h05_trait_${t}`),
  ...["gryffindor", "slytherin", "ravenclaw", "hufflepuff"].flatMap((h) => [`h09_house_${h}`, `h10_shout_${h}`])];

function load(opt = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "dorm-c-"));
  const res = path.join(root, "resources", "Portkey_Dormitory"), data = path.join(root, "data", "Portkey_Dormitory");
  fs.mkdirSync(res, { recursive: true }); fs.mkdirSync(path.join(data, "voice"), { recursive: true });
  fs.copyFileSync(path.join(SRC, "package.json"), path.join(res, "package.json"));
  fs.cpSync(path.join(SRC, "server"), path.join(res, "server"), { recursive: true });
  if (opt.defaults) fs.cpSync(path.join(SRC, "voice-default"), path.join(res, "voice-default"), { recursive: true });
  for (const s of opt.voice || []) fs.writeFileSync(path.join(data, "voice", `${s}.mp3`), mp3(1));
  if (opt.saved) fs.writeFileSync(path.join(data, "config.json"), JSON.stringify(opt.saved));
  const T0 = 1.8e12; let now = 0, seq = 0;
  class D extends Date { constructor(...a) { super(...(a.length ? a : [T0 + now])); } static now() { return T0 + now; } }
  const timers = new Map(), on = {}, onClient = {}, mod = { exports: {} }, all = [], asked = [], world = new Map(), pass = [];
  let page = null;
  const host = { gameMinutes: () => 18 * 60, can: (p) => !!p.admin, registerPerms() {}, registerPage: (o) => { page = o; }, unregisterPage() {}, log() {}, refreshPage() {},
    hold: (p) => asked.push("hold"), release: (p, id) => asked.push(`release:${id}`) };
  const ctx = { require, module: mod, console: { log() {}, warn() {}, error() {} }, __dirname: path.join(res, "server"), process, Buffer, Date: D,
    setTimeout: (f, ms) => { timers.set(++seq, { f, at: now + (ms || 0) }); return seq; }, clearTimeout: (i) => timers.delete(i), setInterval: () => 0, clearInterval() {},
    Events: { on: (n, f) => { (on[n] ||= []).push(f); }, onClient: (n, f) => { onClient[n] = f; } },
    Exports: { get: (r) => { asked.push(r); return r === "sixski-admin" ? host : r === "Portkey_Props" && opt.hall ? { inHall: opt.hall } : null; }, register() {} },
    Imports: { get: (n) => (n === "hmp-core" ? { characters: { active: (p) => p.ch || null } } : null) },
    Vector3: class { constructor(x, y, z) { Object.assign(this, { x, y, z }); } },
    Quaternion: class { constructor(w, x, y, z) { Object.assign(this, { w, x, y, z }); } },
    WorldObject: { create: (k, model, o) => { if (opt.noWorld) throw new Error("x"); const w = { model, ...o, position: { x: o.x, y: o.y, z: o.z }, setVirtualWorld(n, a) { w.area = a; }, setCollisionFor(p, on) { pass.push([p.id, on, now]); return true; } }; world.set(k, w); return w; }, destroy: (k) => world.delete(k) },
    Chat: { sendToPlayer() {} }, PlayerManager: { getAll: () => all } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(res, "server", "main.js"), "utf8"), ctx);
  for (const f of on.resourceStart || []) f("Portkey_Dormitory");
  const m = mod.exports;
  if (!opt.saved) m._cfg().points = { register: null, start: null, hat: opt.chair === undefined ? { ...CHAIR } : opt.chair };
  const tick = (ms) => { const end = now + ms; for (;;) { const n = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!n) break; now = n[1].at; timers.delete(n[0]); n[1].f(); } now = end; };
  const add = (id, name, x = 0, o = {}) => {
    const p = { id, nickname: name, accountId: "acc-" + name, position: { x, y: 0, z: 95 }, yaw: 90, sent: [], moves: [], warps: [], props: {}, canMove: true, ...o,
      location() { return { areaId: "Hog", position: p.position, yaw: p.yaw }; },
      emit(e, d) { p.sent.push({ e, d: JSON.parse(d), t: now }); }, sendChat() {},
      moveTo(a, b, c, q) { if (!p.canMove) return false; p.moves.push(q); p.dest = { x: a, y: b, z: c }; return true; }, stopMoving() { return true; },
      teleport(a, b, c) { p.warps.push(a); p.position = { x: a, y: b, z: c }; return p.warps.length; },
      equipProp(pp, q) { p.props[q.key] = q; }, clearProp(k) { delete p.props[k]; } };
    p.ev = (e) => p.sent.filter((s) => s.e === e); all.push(p); m._online().add(p); return p;
  };
  const c = (n, p, d) => onClient[n](p, JSON.stringify(d || {}));
  const register = (p) => { c("dorm:open", p); c("dorm:start", p); for (let i = 0; i < 10; i++) c("dorm:answer", p, { no: p.ev("dorm:question").at(-1).d.no, pick: 0 }); };
  const fire = (n, ...a) => (on[n] || []).forEach((f) => f(...a));
  const sitNow = (p) => { tick(400); p.position = p.dest; fire("playerMoveEnded", p, OWN, "arrived"); c("dorm:seated", p); tick(450); };
  return { m, c, tick, add, register, fire, sitNow, asked, data, pass, obj: () => world.get("Portkey_Dormitory-hatchair"), hat: () => world.get("Portkey_Dormitory-hat"), act: (p, t, d) => page.act(p, t, d), state: (p) => page.state(p), now: () => now };
}
const bad = (r) => r && r.error;

test("ถึงคิว: เดินไปหน้าเก้าอี้ นั่งตามทิศที่ตั้ง ใส่หมวก ประกาศบ้าน แล้วลุก โดยไม่ถาม Portkey_Props", () => {
  const s = load(), A = s.add(1, "anna"); s.register(A);
  assert.ok(A.ev("dorm:free").length); s.tick(400);
  assert.equal(A.moves.length, 1); assert.equal(A.dest.x, 1070); assert.equal(A.moves[0].owner, OWN);
  A.position = A.dest; s.fire("playerMoveEnded", A, OWN, "arrived");
  assert.deepEqual(A.ev("dorm:seat")[0].d, { x: 1000, y: 0, z: 0, yaw: 0, clip: "/Game/Animation/Human/Stations/Sitting/HU_STN_SIT_Bench_Idle_ANM.HU_STN_SIT_Bench_Idle_ANM" });
  assert.equal(s.hat(), undefined);
  s.c("dorm:seated", A, { x: 1004, y: 0, z: 140 }); s.tick(450);
  assert.equal(s.hat().position.z, 152); assert.equal(s.hat().position.x, 1004); assert.equal(s.hat().collision, false); assert.equal(s.hat().area, "Hog"); assert.equal(Object.keys(A.props).length, 0); assert.ok(A.ev("dorm:hat")[0].d.speech.length > 5, "ไม่มีเสียง = ขึ้นตัวหนังสือทั้งประโยค");
  s.tick(7000); assert.ok(s.m._records()["acc-anna"]); assert.equal(A.ev("dorm:stand").length, 0);
  s.tick(8000); assert.equal(A.ev("dorm:stand").length, 1); assert.equal(s.hat(), undefined);
  assert.equal(s.m._ceremony(), null); assert.equal(A.warps.length, 0);
  assert.ok(!s.asked.includes("Portkey_Props"));
});
test("เดินโดนขัด: เดินใหม่ · ติดของขวาง 2 ครั้ง: วาร์ปแล้วรอ 1.2 วินาทีค่อยนั่ง", () => {
  const s = load(), A = s.add(1, "anna"); s.register(A); s.tick(400);
  s.fire("playerMoveEnded", A, "other", "arrived"); assert.equal(A.ev("dorm:seat").length, 0);
  s.fire("playerMoveEnded", A, OWN, "travel"); assert.equal(A.ev("dorm:seat").length, 0); s.tick(1000); assert.equal(A.moves.length, 2);
  s.fire("playerMoveEnded", A, OWN, "blocked"); s.tick(1000); s.fire("playerMoveEnded", A, OWN, "blocked");
  assert.equal(A.warps.length, 1); assert.equal(A.ev("dorm:seat").length, 0); s.tick(1200); assert.equal(A.ev("dorm:seat").length, 1);
});
test("เดินไม่ได้เลย และเครื่องผู้เล่นไม่ตอบว่านั่งแล้ว: พิธียังจบ คิวไม่ค้าง", () => {
  const s = load(), A = s.add(1, "anna", 0, { canMove: false }), B = s.add(2, "ben"); s.register(A); s.register(B);
  s.tick(400 + 3000 + 1200 + 4000 + 450 + 15000);
  assert.ok(s.m._records()["acc-anna"]); s.tick(8000); assert.equal(s.m._ceremony().player, B);
});
test("เสียงครบ: ประโยคยาวส่งแค่คนที่นั่ง · ชื่อบ้านได้ยินพร้อมกันในระยะ 45 ม. (ไม่มีกรอบห้องโถง) · นั่งจนพูดจบ", () => {
  const s = load({ voice: SLOTS }), A = s.add(1, "anna"), near = s.add(2, "near", 1000 + 4400), far = s.add(3, "far", 1000 + 4600);
  s.m._cfg().sitSec = 3; s.register(A); s.sitNow(A);
  const say = A.ev("dorm:say"); assert.equal(say.length, 1); assert.ok(say[0].d.show); assert.ok(say[0].d.segs.length >= 5);
  assert.equal(A.ev("dorm:hat")[0].d.speech, ""); assert.equal(near.ev("dorm:say").length, 0); assert.equal(near.ev("dorm:hat").length, 0);
  const have = new Set(A.ev("dorm:clip").map((x) => x.d.ver)); assert.ok(say[0].d.segs.every((x) => have.has(x.ver)), "ไฟล์เสียงต้องไปถึงก่อนสั่งเล่น");
  s.tick(20000);
  const a = A.ev("dorm:say")[1], n = near.ev("dorm:say")[0];
  assert.equal(a.t, n.t); assert.equal(a.d.house, s.m._records()["acc-anna"].house); assert.equal(n.d.show, undefined); assert.equal(far.ev("dorm:say").length, 0);
  assert.ok(a.t - say[0].t >= say[0].d.segs.reduce((q, x) => q + x.sec, 0) * 1000, "ประกาศหลังพูดจบ");
  assert.ok(A.ev("dorm:stand")[0].t > a.t);
});
test("ขาดเสียงแม้ท่อนเดียว: ขึ้นเป็นตัวหนังสือ ไม่พูดขาดๆ", () => {
  const s = load({ voice: SLOTS.filter((x) => x !== "h02_pre") }), A = s.add(1, "anna"); s.register(A); s.sitNow(A);
  assert.equal(A.ev("dorm:say").length, 0); assert.ok(A.ev("dorm:hat")[0].d.speech);
});
test("ปุ่มลอง: เดิน นั่ง ประกาศให้ดูคนเดียว ไม่บันทึกบ้าน · คนไม่มีสิทธิ์ใช้ไม่ได้", () => {
  const s = load({ voice: SLOTS }), A = s.add(1, "boss", 0, { admin: true }), B = s.add(2, "ben", 900);
  assert.ok(bad(s.act(B, "tryRite", {}))); assert.equal(bad(s.act(A, "tryRite", {})), null);
  s.sitNow(A); s.tick(40000);
  assert.equal(A.ev("dorm:announce").length, 1); assert.equal(A.ev("dorm:stand").length, 1); assert.equal(B.ev("dorm:say").length, 0);
  assert.equal(Object.keys(s.m._records()).length, 0); assert.equal(s.m._ceremony(), null);
  A.position = { x: 9000, y: 0, z: 95 }; assert.match(bad(s.act(A, "tryRite", {})), /30 ม/);
});
test("เก้าอี้จากรุ่นก่อน: ให้กดพร้อมแทน และหน้าแอดมินบอกให้วางใหม่ · ตั้งแบบเดิม (ยืนแล้วกดตั้ง) ไม่ได้แล้ว", () => {
  const s = load({ chair: { x: 1, y: 1, z: 95, yaw: 10, areaId: "Hog" } }), A = s.add(1, "boss", 500, { admin: true });
  assert.equal(s.state(A).chairOk, false); assert.equal(s.state(A).chairOld, true); assert.ok(bad(s.act(A, "tune", { mode: "hat" }))); assert.ok(bad(s.act(A, "setPoint", { which: "hat" })));
  s.register(A); assert.equal(A.ev("dorm:turn").length, 1); assert.equal(A.moves.length, 0);
});
test("วางเก้าอี้: ขึ้นตรงหน้า หันหาแอดมิน ไม่ว่าแอดมินหันทางไหน · ลากแล้วเก้าอี้ขยับตาม · บันทึกแล้วคนนั่งตามเก้าอี้", () => {
  const s = load({ chair: null }), A = s.add(1, "boss", 500, { admin: true, yaw: 90 });
  assert.equal(s.obj(), undefined); assert.ok(!bad(s.act(A, "tune", { mode: "chair", place: true })));
  const t = A.ev("dorm:tune")[0].d; assert.deepEqual([t.obj.x, t.obj.y, t.obj.z, t.obj.yaw, t.mode], [500, 120, 0, -90, "chair"]); assert.ok(t.chairs.length >= 10);
  assert.equal(s.obj().collision, false); assert.equal(s.obj().area, "Hog");
  s.c("dorm:tuneMove", A, { ...t.obj, x: 520 }); assert.equal(s.obj().position.x, 520);
  s.c("dorm:tuneMove", A, { ...t.obj, id: "arm", yaw: 0 }); assert.match(s.obj().model, /ArmChair/); assert.equal(s.obj().yaw, 0);
  s.c("dorm:tuneMove", A, { ...t.obj, x: 9000 }); s.c("dorm:tuneMove", A, { ...t.obj, id: "../x" }); assert.equal(s.obj().position.x, 500);
  assert.equal(s.m._cfg().points.hat, null);
  s.c("dorm:tuneSave", A, { obj: { id: "arm", x: 500, y: 100, z: 0, yaw: 90 }, seat: { f: 20, r: 0, u: 5, yaw: 180 } });
  const h = JSON.parse(fs.readFileSync(path.join(s.data, "config.json"), "utf8")).points.hat;
  assert.deepEqual([h.x, h.y, h.z, h.yaw, h.areaId], [500, 120, 100, -90, "Hog"]); assert.equal(s.obj().collision, true); assert.equal(s.obj().yaw, 90);
  assert.equal(s.state(A).chairOk, true); assert.equal(s.state(A).points.hat.name, "อาร์มแชร์หนัง");
  assert.ok(!bad(s.act(A, "clearPoint", { which: "hat" }))); assert.equal(s.obj(), undefined);
});
test("วางเก้าอี้แล้วยกเลิก: ตัวเดิมกลับที่เดิม · ยังไม่เคยวาง = เก้าอี้หายไป · ออกเกมกลางคันก็เหมือนยกเลิก", () => {
  const s = load(), A = s.add(1, "boss", 0, { admin: true });
  s.act(A, "tune", { mode: "chair", place: true }); assert.equal(s.obj().position.x, 0); s.c("dorm:tuneCancel", A); assert.equal(s.obj().position.x, 1000); assert.equal(s.obj().collision, true);
  s.act(A, "tune", { mode: "chair", place: true }); s.fire("playerDisconnect", A); assert.equal(s.obj().position.x, 1000);
  const q = load({ chair: null }), B = q.add(1, "boss", 0, { admin: true }); q.act(B, "tune", { place: true }); q.c("dorm:tuneCancel", B); assert.equal(q.obj(), undefined);
  const w = load({ chair: null, noWorld: true }), C = w.add(1, "boss", 0, { admin: true }); assert.match(bad(w.act(C, "tune", { place: true })), /วางเก้าอี้/); assert.equal(C.ev("dorm:tune").length, 0);
});
test("restart: เก้าอี้ที่บันทึกไว้ขึ้นเอง · ปิด resource แล้วเก้าอี้ไม่ค้าง", () => {
  const s = load({ saved: { points: { hat: CHAIR } } }); assert.equal(s.obj().x, 1000); assert.equal(s.obj().collision, true);
  s.fire("resourceStop", "Portkey_Dormitory"); assert.equal(s.obj(), undefined);
});
test("คนที่ไปนั่งเดินผ่านเก้าอี้ได้ ลุกแล้วกลับมาชนตามปกติ · คนอื่นไม่เปลี่ยน", () => {
  const s = load({ saved: { points: { hat: CHAIR } } }), A = s.add(1, "anna"); s.add(2, "ben"); s.register(A);
  assert.deepEqual(s.pass.map((x) => x.slice(0, 2)), [[1, false]]); s.sitNow(A); s.tick(40000);
  assert.deepEqual(s.pass.map((x) => x.slice(0, 2)), [[1, false], [1, true]]); assert.ok(s.pass[1][2] >= A.ev("dorm:stand")[0].t + 1500);
});
test("จัดหมวก: บันทึกเฉพาะหมวก เก้าอี้ไม่ขยับ · คนอื่นบันทึกแทนไม่ได้ · คิวรอจนเสร็จ", () => {
  const s = load(), A = s.add(1, "boss", 900, { admin: true }), B = s.add(2, "ben");
  assert.equal(bad(s.act(A, "tune", { mode: "hat" })), null); assert.equal(A.ev("dorm:tune")[0].d.mode, "hat");
  s.register(B); assert.equal(s.m._ceremony(), null); assert.ok(bad(s.act(A, "clearPoint", { which: "hat" })));
  const v = { f: 2, r: -1, u: 500, q: [0, 0, 0, 1.2], scale: 9 };
  s.c("dorm:tuneSave", B, { hat: v }); assert.equal(s.m._cfg().hat, null);
  for (const x of [{}, { ...v, q: [0, 0, 0, 0] }, { ...v, q: [1, 0, 0] }, { ...v, f: "1" }]) s.c("dorm:tuneSave", A, { hat: x }); assert.equal(s.m._cfg().hat, null); assert.equal(A.ev("dorm:tuneOff").length, 0);
  s.c("dorm:tuneMove", A, { ...CHAIR.obj, x: 1100 }); s.c("dorm:tuneSave", A, { hat: v, obj: { ...CHAIR.obj, x: 1100 } });
  const g = s.m._cfg(); assert.equal(g.points.hat.x, 1000); assert.equal(JSON.stringify(g.hat), JSON.stringify({ f: 2, r: -1, u: 100, q: [0, 0, 0, 1], scale: 3 }));
  assert.equal(A.ev("dorm:tuneOff").length, 1); assert.equal(s.m._ceremony().player, B); assert.ok(s.asked.some((x) => /^release:.+/.test(x)));
});
test("จัดหมวก: หมวกขยับตามที่ลาก ลากไกลเกินหรือคนอื่นส่งมาไม่ขยับ · ยกเลิกหรือออกเกม = หมวกหาย ค่าเดิมอยู่", () => {
  const s = load(), A = s.add(1, "boss", 900, { admin: true }), B = s.add(2, "ben"), at = { x: 1000, y: 5, z: 140, q: [0, 0, 0, 1], scale: 1 };
  s.act(A, "tune", { mode: "hat" }); assert.equal(s.hat(), undefined); s.c("dorm:tuneMove", B, at); assert.equal(s.hat(), undefined);
  s.c("dorm:tuneMove", A, at); assert.equal(s.hat().position.y, 5); assert.equal(s.hat().rotation.z, 1); const h = s.hat();
  s.c("dorm:tuneMove", A, { ...at, y: 9 }); assert.equal(s.hat(), h, "เลื่อนตัวเดิม ไม่สร้างใหม่"); assert.equal(h.position.y, 9);
  for (const x of [{ ...at, y: 5000 }, { ...at, q: null }, { ...at, z: null }]) s.c("dorm:tuneMove", A, x); assert.equal(s.hat().position.y, 9);
  s.c("dorm:tuneMove", A, { ...at, scale: 1.5 }); assert.equal(s.hat().scale, 1.5);
  s.c("dorm:tuneCancel", A); assert.equal(s.hat(), undefined); assert.equal(s.m._cfg().hat, null);
  s.act(A, "tune", { mode: "hat" }); s.c("dorm:tuneMove", A, at); s.fire("playerDisconnect", A); assert.equal(s.hat(), undefined);
});
test("ตอนพิธี: หมวกวางตามหัวของแต่ละคนและหันตามเก้าอี้ · เครื่องผู้เล่นไม่บอกหรือบอกผิดที่ = ความสูงปกติ · ค่าหมวกอยู่หลัง restart", () => {
  const hat = { f: 10, r: 0, u: 5, q: [1, 0, 0, 0], scale: 1 }, chair = { ...CHAIR, yaw: 90 };
  for (const [head, z] of [[{ x: 1000, y: 0, z: 150 }, 155], [{ x: 1000, y: 0, z: 120 }, 125], [{}, 133], [{ x: 3000, y: 0, z: 150 }, 133], [{ x: 1000, y: 0, z: 900 }, 133]]) {
    const s = load({ saved: { points: { hat: chair }, hat, hatPose: { x: 9 }, hatAxes: { m: 1 } } }), A = s.add(1, "anna"); s.register(A); s.tick(400); A.position = A.dest; s.fire("playerMoveEnded", A, OWN, "arrived");
    s.c("dorm:seated", A, head); s.tick(200); const h = s.hat(); assert.equal(h.position.z, z); assert.equal(h.position.y, 10); assert.equal(h.position.x, 1000); assert.ok(Math.abs(h.rotation.z - Math.SQRT1_2) < 1e-6 && Math.abs(h.rotation.w - Math.SQRT1_2) < 1e-6);
  }
});
test("พิธีล่มกลางทาง: ออกเกมหรือปิด resource ตอนใส่หมวก = หมวกหาย · วางหมวกไม่ได้ พิธียังจบ", () => {
  let s = load(), A = s.add(1, "anna"); s.register(A); s.sitNow(A); assert.ok(s.hat()); s.fire("playerDisconnect", A); assert.equal(s.hat(), undefined);
  s = load(); A = s.add(1, "anna"); s.register(A); s.sitNow(A); s.fire("resourceStop", "Portkey_Dormitory"); assert.equal(s.hat(), undefined);
  s = load({ noWorld: true }); A = s.add(1, "anna"); s.register(A); s.sitNow(A); s.tick(40000); assert.ok(s.m._records()["acc-anna"]); assert.equal(s.m._ceremony(), null);
});
test("ชื่อตัวละคร: ใบลงทะเบียน ประกาศบ้าน และผลคัดสรรใช้ชื่อที่กรอกตอนสร้างตัว · แอดมินเห็นชื่อบัญชีต่อท้าย · รหัสบันทึกไม่เปลี่ยน", () => {
  const s = load(), A = s.add(1, "anna99", 0, { ch: { id: 5, firstName: "Anna", middleName: "", lastName: "Blackwood" } }), B = s.add(2, "ben", 0, { admin: true });
  s.register(A); assert.equal(A.ev("dorm:register")[0].d.name, "Anna Blackwood"); assert.equal(s.state(B).queueList.concat(s.state(B).now ? [{ name: s.state(B).now.name }] : [])[0].name, "Anna Blackwood");
  s.sitNow(A); s.tick(40000); assert.equal(A.ev("dorm:announce")[0].d.name, "Anna Blackwood"); assert.equal(B.ev("dorm:announce")[0].d.name, "Anna Blackwood");
  const [key, r] = Object.entries(s.m._records())[0]; assert.match(key, /anna99/); assert.equal(r.name, "Anna Blackwood"); const row = s.state(B).records[0]; assert.equal(row.name, "Anna Blackwood"); assert.equal(row.acc, "anna99");
  s.c("dorm:open", B); assert.equal(B.ev("dorm:register")[0].d.name, "ben", "ยังไม่มีตัวละคร = ชื่อบัญชี");
});
test("ชื่อตัวละคร: กลุ่มและคำเชิญ", () => {
  const s = load(), A = s.add(1, "anna99", 0, { ch: { id: 5, firstName: "Anna", lastName: "Blackwood" } }), B = s.add(2, "ben01", 0, { ch: { id: 6, name: "Ben Fox" } });
  s.c("dorm:open", A); s.c("dorm:open", B); s.m.groupCreate(A); s.m.groupInvite(A, "2"); const iv = B.ev("dorm:invite")[0].d; assert.equal(iv.from, "Anna Blackwood"); assert.equal(iv.me, "Ben Fox");
  s.m.inviteAnswer(B, true); assert.deepEqual(A.ev("dorm:group").at(-1).d.members.map((x) => x.name).sort(), ["Anna Blackwood", "Ben Fox"]);
});
test("อัปโหลดเสียง: จับช่องจากชื่อไฟล์ · ไม่ใช่ mp3 หรือชื่อไม่ตรงถูกปฏิเสธ · ลบได้ · วางไฟล์เองแล้วโหลดใหม่ได้", () => {
  const s = load(), A = s.add(1, "boss", 0, { admin: true }), b64 = mp3(2).toString("base64");
  const n = () => s.state(A).voice.slots.filter((x) => x.sec).length;
  assert.equal(s.state(A).voice.slots.length, 22);
  assert.ok(!bad(s.act(A, "voicePut", { name: "H02_Pre.MP3", b64 }))); assert.equal(n(), 1); assert.ok(fs.existsSync(path.join(s.data, "voice", "h02_pre.mp3")));
  assert.ok(Math.abs(s.state(A).voice.slots.find((x) => x.id === "h02_pre").sec - 2) < 0.1);
  assert.match(bad(s.act(A, "voicePut", { name: "abc.mp3", b64 })), /ชื่อไม่ตรง/);
  assert.match(bad(s.act(A, "voicePut", { slot: "h03_and", name: "x.wav", b64: Buffer.alloc(9000, 1).toString("base64") })), /ไม่ใช่ไฟล์/);
  assert.match(bad(s.act(A, "voicePut", { slot: "../x", b64 })), /ไม่รู้จัก/);
  assert.match(bad(s.act(A, "voicePut", { slot: "h03_and", b64: mp3(60).toString("base64") })), /500 KB/);
  s.act(A, "voicePlay", { slot: "h02_pre" }); assert.equal(A.ev("dorm:say").length, 1); assert.match(bad(s.act(A, "voicePlay", {})), /ยังขาดเสียง/);
  assert.ok(!bad(s.act(A, "voiceDel", { slot: "h02_pre" }))); assert.equal(n(), 0);
  fs.writeFileSync(path.join(s.data, "voice", "h10_shout_slytherin (1).mp3"), mp3(1)); assert.ok(!bad(s.act(A, "voiceLoad", {}))); assert.equal(n(), 1);
});
test("v0.12.1 ชุดเสียงเริ่มต้นมากับ resource: ครบ 22 ช่อง · อัปโหลดทับได้ · ลบที่อัปโหลด = กลับไปเสียงเริ่มต้น", () => {
  const s = load({ defaults: true }), A = s.add(1, "boss", 0, { admin: true }), b64 = mp3(2).toString("base64");
  const slot = (id) => s.state(A).voice.slots.find((x) => x.id === id);
  const V = s.state(A).voice.slots;
  assert.equal(V.filter((x) => x.sec && x.def).length, 22);
  assert.match(bad(s.act(A, "voiceDel", { slot: "h02_pre" })), /เสียงเริ่มต้น/);
  assert.ok(!bad(s.act(A, "voicePut", { name: "h02_pre.mp3", b64 })));
  assert.equal(slot("h02_pre").def, false); assert.ok(Math.abs(slot("h02_pre").sec - 2) < 0.1);
  assert.ok(!bad(s.act(A, "voiceDel", { slot: "h02_pre" })));
  assert.equal(slot("h02_pre").def, true); assert.ok(slot("h02_pre").sec > 0);
  assert.ok(!bad(s.act(A, "voicePlay", {})));   // ประโยคเต็มเล่นได้ด้วยเสียงเริ่มต้น
});
test("ย้ายบ้านจากหน้าคัดสรรบ้าน", () => {
  const s = load(), A = s.add(1, "boss", 0, { admin: true }), B = s.add(2, "ben"); s.register(B); s.sitNow(B); s.tick(20000);
  const from = s.m._records()["acc-ben"].house, to = from === "Ravenclaw" ? "Slytherin" : "Ravenclaw";
  assert.ok(bad(s.act(B, "move", { key: "acc-ben", house: to }))); assert.ok(!bad(s.act(A, "move", { key: "acc-ben", house: to })));
  assert.equal(s.m._records()["acc-ben"].house, to); assert.ok(bad(s.act(A, "move", { key: "acc-ben", house: "Durmstrang" })));
});
test("หยุดคิด: ท่อนสำคัญเว้นนานกว่าเว้นปกติ · เงียบก่อนตะโกนชื่อบ้าน", () => {
  const s = load({ voice: SLOTS }), A = s.add(1, "anna");
  s.m._cfg().sitSec = 3; s.m._cfg().voice = { volume: 80, gapMs: 300, thinkMs: 1000, shoutM: 80 };
  s.register(A); s.sitNow(A);
  const say = A.ev("dorm:say")[0], segs = say.d.segs;
  assert.equal(segs[0].after, 1000, "หลัง \"เจ้าเป็นคน\" หยุดคิด");
  assert.equal(segs[1].after, 300);
  assert.ok(segs.some((x, i) => i > 1 && x.after === 1000), "หลังนิสัยข้อ 2 หยุดคิด");
  s.tick(30000);
  const shout = A.ev("dorm:say")[1];
  const speak = segs.reduce((q, x, i) => q + x.sec * 1000 + (i < segs.length - 1 ? x.after : 0), 0);
  assert.ok(shout.t - say.t >= speak + 1000, "เงียบครุ่นคิดก่อนตะโกน");
});
test("ม้วนกระดาษขึ้นพร้อมเสียงตะโกนชื่อบ้าน · นั่งจนตะโกนจบ", () => {
  const s = load({ voice: SLOTS }), A = s.add(1, "anna");
  s.m._cfg().sitSec = 3; s.register(A); s.sitNow(A);
  s.tick(30000);
  const shout = A.ev("dorm:say")[1], ann = A.ev("dorm:announce")[0];
  assert.ok(shout && ann); assert.equal(ann.t, shout.t);
  const len = shout.d.segs.reduce((q, x) => q + x.sec, 0) * 1000;
  assert.ok(A.ev("dorm:stand")[0].t >= shout.t + len);
});

test("ตะโกนชื่อบ้าน: มีกรอบห้องโถงใหญ่ (Props) = ได้ยินทุกคนในกรอบ ไม่ว่าไกลแค่ไหน · นอกกรอบไม่ได้ยินแม้อยู่ใกล้", () => {
  const s = load({ voice: SLOTS, hall: (q) => q.nickname !== "outside" });
  const A = s.add(1, "anna"), farIn = s.add(2, "farin", 1000 + 15000), outside = s.add(3, "outside", 1000 + 300);
  s.m._cfg().sitSec = 3; s.register(A); s.sitNow(A);
  s.tick(30000);
  assert.equal(farIn.ev("dorm:say").length, 1, "ในกรอบได้ยินแม้ห่าง 150 ม.");
  assert.equal(outside.ev("dorm:say").length, 0, "นอกกรอบไม่ได้ยินแม้ห่าง 3 ม.");
});
test("ตะโกนชื่อบ้าน (ไม่มีกรอบ): คนชั้นอื่นไม่ได้ยิน แม้อยู่ในระยะ", () => {
  const s = load({ voice: SLOTS });
  const A = s.add(1, "anna"), up = s.add(2, "up", 1000 + 500); up.position.z = 95 + 900;
  s.m._cfg().sitSec = 3; s.register(A); s.sitNow(A);
  s.tick(30000);
  assert.equal(up.ev("dorm:say").length, 0);
});
