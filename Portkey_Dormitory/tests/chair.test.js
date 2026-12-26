// v0.5.0 เก้าอี้หมวก เสียงหมวก ปุ่มลอง จัดตำแหน่ง และย้ายบ้าน (ทำเองทั้งหมด ไม่มี Portkey_Props)
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");

const SRC = path.join(__dirname, "..");
const OWN = "Portkey_Dormitory:rite";
const CHAIR = { x: 1000, y: 0, z: 95, yaw: 0, areaId: "Hog" };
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
  for (const s of opt.voice || []) fs.writeFileSync(path.join(data, "voice", `${s}.mp3`), mp3(1));
  const T0 = 1.8e12; let now = 0, seq = 0;
  class D extends Date { constructor(...a) { super(...(a.length ? a : [T0 + now])); } static now() { return T0 + now; } }
  const timers = new Map(), on = {}, onClient = {}, mod = { exports: {} }, all = [], asked = [];
  let page = null;
  const host = { gameMinutes: () => 18 * 60, can: (p) => !!p.admin, registerPerms() {}, registerPage: (o) => { page = o; }, unregisterPage() {}, log() {}, refreshPage() {},
    hold: (p) => asked.push("hold"), release: (p, id) => asked.push(`release:${id}`) };
  const ctx = { require, module: mod, console: { log() {}, warn() {}, error() {} }, __dirname: path.join(res, "server"), process, Buffer, Date: D,
    setTimeout: (f, ms) => { timers.set(++seq, { f, at: now + (ms || 0) }); return seq; }, clearTimeout: (i) => timers.delete(i), setInterval: () => 0, clearInterval() {},
    Events: { on: (n, f) => { (on[n] ||= []).push(f); }, onClient: (n, f) => { onClient[n] = f; } },
    Exports: { get: (r) => { asked.push(r); return r === "sixski-admin" ? host : null; }, register() {} },
    Chat: { sendToPlayer() {} }, PlayerManager: { getAll: () => all } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(res, "server", "main.js"), "utf8"), ctx);
  for (const f of on.resourceStart || []) f("Portkey_Dormitory");
  const m = mod.exports;
  m._cfg().points = { register: null, start: null, hat: opt.chair === undefined ? { ...CHAIR } : opt.chair };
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
  return { m, c, tick, add, register, fire, sitNow, asked, data, act: (p, t, d) => page.act(p, t, d), state: (p) => page.state(p), now: () => now };
}
const bad = (r) => r && r.error;

test("ถึงคิว: เดินไปหน้าเก้าอี้ นั่งตามทิศที่ตั้ง ใส่หมวก ประกาศบ้าน แล้วลุก โดยไม่ถาม Portkey_Props", () => {
  const s = load(), A = s.add(1, "anna"); s.register(A);
  assert.ok(A.ev("dorm:free").length); s.tick(400);
  assert.equal(A.moves.length, 1); assert.equal(A.dest.x, 1070); assert.equal(A.moves[0].owner, OWN);
  A.position = A.dest; s.fire("playerMoveEnded", A, OWN, "arrived");
  assert.deepEqual(A.ev("dorm:seat")[0].d, { x: 1000, y: 0, z: 0, yaw: 0 });
  assert.equal(Object.keys(A.props).length, 0);
  s.c("dorm:seated", A); s.tick(450);
  assert.ok(A.props.pkdorm_hat); assert.ok(A.ev("dorm:hat")[0].d.speech.length > 5, "ไม่มีเสียง = ขึ้นตัวหนังสือทั้งประโยค");
  s.tick(7000); assert.ok(s.m._records()["acc-anna"]); assert.equal(A.ev("dorm:stand").length, 0);
  s.tick(8000); assert.equal(A.ev("dorm:stand").length, 1); assert.equal(A.props.pkdorm_hat, undefined);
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
test("เสียงครบ: ประโยคยาวส่งแค่คนที่นั่ง · ชื่อบ้านได้ยินพร้อมกันในระยะ 40 ม. · นั่งจนพูดจบ", () => {
  const s = load({ voice: SLOTS }), A = s.add(1, "anna"), near = s.add(2, "near", 1000 + 3900), far = s.add(3, "far", 1000 + 4100);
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
test("จุดจากรุ่นก่อนไม่มีทิศที่นั่ง: ให้กดพร้อมแทน และหน้าแอดมินบอกให้ตั้งใหม่ · ตั้งแล้วเก็บทิศที่ยืน", () => {
  const s = load({ chair: { x: 1, y: 1, z: 95, areaId: "Hog" } }), A = s.add(1, "boss", 500, { admin: true });
  assert.equal(s.state(A).chairOk, false); assert.equal(s.state(A).chairOld, true); assert.ok(bad(s.act(A, "tune", {})));
  s.register(A); assert.equal(A.ev("dorm:turn").length, 1); assert.equal(A.moves.length, 0);
  const B = s.add(2, "boss2", 700, { admin: true, yaw: -45 }); const r = s.act(B, "setPoint", { which: "hat" }) || {}; assert.ok(!r.error, r.error);
  assert.equal(s.m._cfg().points.hat.yaw, -45); assert.equal(s.state(B).chairOk, true);
});
test("จัดตำแหน่ง: บันทึกเฉพาะตอนกดบันทึก · ยกเลิกแล้วค่าเดิม · คิวรอจนเสร็จ", () => {
  const s = load(), A = s.add(1, "boss", 900, { admin: true }), B = s.add(2, "ben");
  assert.equal(bad(s.act(A, "tune", {})), null); assert.deepEqual(A.ev("dorm:tune")[0].d.chair, { x: 1000, y: 0, z: 95, yaw: 0 });
  s.register(B); assert.equal(s.m._ceremony(), null);
  s.c("dorm:tuneSave", B, { chair: { x: 1001, y: 0, z: 95, yaw: 5 } }); assert.equal(s.m._cfg().points.hat.x, 1000);
  s.c("dorm:tuneCancel", A); assert.equal(s.m._cfg().points.hat.x, 1000); assert.equal(A.ev("dorm:tuneOff").length, 1); assert.equal(s.m._ceremony().player, B);
  s.m.leaveQueue(B, true); s.act(A, "tune", {});
  s.c("dorm:tuneSave", A, { chair: { x: 1012, y: 3, z: 99, yaw: 30 }, hat: { x: 2, z: 500, roll: 90, scale: 1.1 }, turn: 90 });
  const g = s.m._cfg(); assert.equal(g.points.hat.x, 1012); assert.equal(g.points.hat.yaw, 30); assert.equal(g.hatPose.z, 100); assert.equal(g.hatPose.roll, 90); assert.equal(g.hatTurn, 90);
  const saved = JSON.parse(fs.readFileSync(path.join(s.data, "config.json"), "utf8")); assert.equal(saved.points.hat.x, 1012);
  assert.ok(s.asked.some((x) => /^release:.+/.test(x)));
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
test("ย้ายบ้านจากหน้าคัดสรรบ้าน", () => {
  const s = load(), A = s.add(1, "boss", 0, { admin: true }), B = s.add(2, "ben"); s.register(B); s.sitNow(B); s.tick(20000);
  const from = s.m._records()["acc-ben"].house, to = from === "Ravenclaw" ? "Slytherin" : "Ravenclaw";
  assert.ok(bad(s.act(B, "move", { key: "acc-ben", house: to }))); assert.ok(!bad(s.act(A, "move", { key: "acc-ben", house: to })));
  assert.equal(s.m._records()["acc-ben"].house, to); assert.ok(bad(s.act(A, "move", { key: "acc-ben", house: "Durmstrang" })));
});
