// v0.3.35 มาเป็นกลุ่ม (สเปก 2.5): ทดสอบจำลองเซิร์ฟ ไม่ต้องเปิดเกม · รัน: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");

const SRC = path.join(__dirname, "..");

function loadServer() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "dorm-g-"));
  const res = path.join(root, "resources", "Portkey_Dormitory");
  fs.mkdirSync(path.join(res, "server"), { recursive: true });
  fs.copyFileSync(path.join(SRC, "package.json"), path.join(res, "package.json"));
  for (const f of fs.readdirSync(path.join(SRC, "server"))) fs.copyFileSync(path.join(SRC, "server", f), path.join(res, "server", f));
  const handlers = { on: {}, onClient: {} };
  const mod = { exports: {} };
  const sixski = { gameMinutes: () => 18 * 60 };
  const ctx = {
    require, module: mod, console: { log() {}, warn() {}, error() {} },
    __dirname: path.join(res, "server"), process, Buffer,
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    Date, Math, JSON, Number, String, Map, Set, Array, Object, RegExp, Error, Promise,
    Events: { on: (n, fn) => { (handlers.on[n] ||= []).push(fn); }, onClient: (n, fn) => { handlers.onClient[n] = fn; } },
    Exports: { get: (r, n) => (r === "sixski-admin" && n === "api" ? sixski : null), register() {} },
    Chat: { sendToPlayer() {} }, PlayerManager: { getAll: () => [] },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(res, "server", "main.js"), "utf8"), ctx);
  for (const fn of handlers.on.resourceStart || []) fn("Portkey_Dormitory");
  const c = (name, p, data) => handlers.onClient[name](p, data == null ? undefined : JSON.stringify(data));
  return { m: mod.exports, handlers, c };
}
function player(id, name) {
  const sent = [];
  return { id, nickname: name, accountId: "acc-" + name, sent, emit(e, d) { sent.push({ e, d: JSON.parse(d) }); }, sendChat() {}, last(e) { const x = sent.filter((s) => s.e === e).at(-1); return x && x.d; } };
}
function setup() {
  const sv = loadServer();
  const L = player(1, "hermione"), A = player(2, "ron"), B = player(3, "harry");
  for (const p of [L, A, B]) sv.m._online().add(p);
  sv.c("dorm:open", L);
  sv.c("dorm:group", L);
  return { ...sv, L, A, B };
}
function answerAll(c, p) { for (let i = 0; i < 10; i++) { const q = p.last("dorm:question"); c("dorm:answer", p, { no: q.no, pick: 0 }); } }

test("ตั้งกลุ่ม เชิญด้วยไอดี เข้ากลุ่ม", () => {
  const { c, L, A } = setup();
  assert.equal(L.last("dorm:group").lead, true);
  c("dorm:ginvite", L, { id: "2" });
  assert.equal(A.last("dorm:invite").from, "hermione");
  assert.equal(L.last("dorm:group").invites.length, 1);
  c("dorm:ganswer", A, { accept: true });
  const st = L.last("dorm:group");
  assert.equal(st.members.length, 2);
  assert.equal(st.members.at(-1).leader, true, "หัวหน้าอยู่ล่างสุด");
  assert.equal(A.last("dorm:group").lead, false);
});

test("ไอดีไม่มีอยู่ หรือเชิญตัวเอง: แจ้งหัวหน้า", () => {
  const { c, L } = setup();
  c("dorm:ginvite", L, { id: "99" });
  assert.match(L.last("dorm:groupMsg").text, /ไม่พบ/);
  c("dorm:ginvite", L, { id: "1" });
  assert.match(L.last("dorm:groupMsg").text, /ตัวเอง/);
});

test("หัวหน้าลงนามได้เมื่อทุกคนลงนามครบ แล้วเริ่มพร้อมกัน", () => {
  const { c, L, A, B } = setup();
  c("dorm:ginvite", L, { id: "2" }); c("dorm:ganswer", A, { accept: true });
  c("dorm:ginvite", L, { id: "3" }); c("dorm:ganswer", B, { accept: true });
  c("dorm:gsign", A);
  c("dorm:gsign", L);
  assert.match(L.last("dorm:groupMsg").text, /ครบ/);
  assert.ok(!L.last("dorm:question"));
  c("dorm:gsign", B);
  assert.equal(L.last("dorm:group").leaderCanSign, true);
  c("dorm:gsign", L);
  for (const p of [L, A, B]) assert.equal(p.last("dorm:question").no, 1);
});

test("ทุกคนตอบครบ: ทั้งกลุ่มได้บ้านเดียวกัน แล้วเข้าคิวต่อกัน", () => {
  const { m, c, L, A } = setup();
  c("dorm:ginvite", L, { id: "2" }); c("dorm:ganswer", A, { accept: true });
  c("dorm:gsign", A); c("dorm:gsign", L);
  answerAll(c, A);
  assert.equal(A.last("dorm:group").members.find((x) => x.me).done, true, "คนที่ตอบเสร็จเห็นหน้ารอเพื่อน");
  answerAll(c, L);
  assert.equal(m._groups().size, 0);
  const q = m._queue();
  assert.equal(q.length, 1, "คนแรกขึ้นพิธี อีกคนรอคิวต่อกัน");
  assert.ok(A.last("dorm:queue") || L.last("dorm:queue"), "เข้าคิวพิธี");
});

test("คนหลุดระหว่างทำแบบทดสอบ: ต้องเลือกเหมือนกันทุกคน · ไปต่อโดยไม่รอ", () => {
  const { m, c, handlers, L, A, B } = setup();
  c("dorm:ginvite", L, { id: "2" }); c("dorm:ganswer", A, { accept: true });
  c("dorm:ginvite", L, { id: "3" }); c("dorm:ganswer", B, { accept: true });
  c("dorm:gsign", A); c("dorm:gsign", B); c("dorm:gsign", L);
  answerAll(c, A);
  for (const fn of handlers.on.playerDisconnect) fn(B);
  assert.equal(L.last("dorm:group").vote, true);
  assert.deepEqual([...L.last("dorm:group").dropped], ["harry"]);
  c("dorm:gvote", L, { choice: "go" });
  c("dorm:gvote", A, { choice: "restart" });
  assert.equal(m._groups().size, 1, "ยังเลือกไม่ตรงกัน");
  c("dorm:gvote", A, { choice: "go" });
  assert.equal(L.last("dorm:question").no, 1, "คนที่ยังตอบไม่เสร็จได้คำถามกลับมา");
  answerAll(c, L);
  assert.equal(m._groups().size, 0);
});

test("คนหลุด: ยกเลิกแล้วเริ่มใหม่ = กลับไปหน้ารวมกลุ่ม ลงนามใหม่", () => {
  const { c, handlers, L, A, B } = setup();
  c("dorm:ginvite", L, { id: "2" }); c("dorm:ganswer", A, { accept: true });
  c("dorm:ginvite", L, { id: "3" }); c("dorm:ganswer", B, { accept: true });
  c("dorm:gsign", A); c("dorm:gsign", B); c("dorm:gsign", L);
  for (const fn of handlers.on.playerDisconnect) fn(B);
  c("dorm:gvote", L, { choice: "restart" }); c("dorm:gvote", A, { choice: "restart" });
  const st = L.last("dorm:group");
  assert.equal(st.phase, "lobby");
  assert.equal(st.members.length, 2);
  assert.ok(st.members.every((x) => !x.signed));
});

test("หัวหน้าหลุดในหน้ารวมกลุ่ม: คนถัดไปเป็นหัวหน้า · หัวหน้ายกเลิกกลุ่ม = ทุกคนออก", () => {
  const { m, c, handlers, L, A, B } = setup();
  c("dorm:ginvite", L, { id: "2" }); c("dorm:ganswer", A, { accept: true });
  c("dorm:ginvite", L, { id: "3" }); c("dorm:ganswer", B, { accept: true });
  for (const fn of handlers.on.playerDisconnect) fn(L);
  assert.equal(A.last("dorm:group").lead, true);
  c("dorm:gleave", A);
  assert.ok(B.sent.some((s) => s.e === "dorm:left"));
  assert.equal(m._groups().size, 0);
});
