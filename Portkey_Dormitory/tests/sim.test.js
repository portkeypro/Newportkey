// ทดสอบจำลองเซิร์ฟ (ไม่ต้องเปิดเกม): โหลด server/main.js ในสภาพแวดล้อมจำลอง แล้วยิงเหตุการณ์ของผู้เล่นเข้าไป
// รัน: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const SERVER = path.join(__dirname, "..", "server", "main.js");

function loadServer(opts = {}) {
  const handlers = { on: {}, onClient: {} };
  const logs = [];
  const chats = [];
  const sixskiMinutes = "sixskiMinutes" in opts ? opts.sixskiMinutes : 18 * 60;
  const sixski = { gameMinutes: () => (sixskiMinutes === null ? null : sixskiMinutes) };
  const ctx = {
    require, console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push(a.join(" ")), error: (...a) => logs.push(a.join(" ")) },
    __dirname: path.join(__dirname, "..", "server"),
    process, Buffer,
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    Date, Math, JSON, Number, String, Map, Set, Array, Object, RegExp, Error, Promise,
    Events: {
      on: (name, fn) => { (handlers.on[name] ||= []).push(fn); },
      onClient: (name, fn) => { handlers.onClient[name] = fn; },
      emit: () => {}, emitServer: () => {},
    },
    Exports: {
      get: (res, name) => (res === "sixski-admin" && name === "api" ? sixski : null),
      register: () => {},
    },
    Chat: { sendToPlayer: (p, text) => chats.push({ p, text }) },
    PlayerManager: { getAll: () => [] },
    Web: undefined, LocalPlayer: undefined, Key: undefined,
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(SERVER, "utf8"), ctx, { filename: SERVER });
  // เหมือนตอนเซิร์ฟเปิด resource: โหลดคลังคำถามและการตั้งค่า
  for (const fn of handlers.on["resourceStart"] || []) fn("Portkey_Dormitory");
  return { handlers, logs, chats, ctx };
}

function fakePlayer(id, nickname, { throwOnEmit = false } = {}) {
  const sent = [];
  return {
    id, nickname, accountId: "acc-" + nickname,
    sent,
    emit(event, data) {
      if (throwOnEmit) throw new Error("stale player object");
      sent.push({ event, data });
    },
    sendChat() {},
  };
}

test("เปิดรับแล้วกดเริ่มแบบทดสอบ: คำถามถึงผู้เล่น", () => {
  const sv = loadServer({ sixskiMinutes: 18 * 60 });
  const p = fakePlayer(1, "pepm8etter");
  sv.handlers.onClient["dorm:open"](p);
  assert.ok(p.sent.some((m) => m.event === "dorm:register" && JSON.parse(m.data).open === true), "ควรเปิดหน้าลงทะเบียน");
  sv.handlers.onClient["dorm:start"](p);
  assert.ok(p.sent.some((m) => m.event === "dorm:question"), "ควรส่งคำถามข้อแรกกลับมา");
});

test("ปิดรับนอกช่วงเวลา: ไม่เปิดแบบทดสอบ", () => {
  const sv = loadServer({ sixskiMinutes: 20 * 60 + 30 });
  const p = fakePlayer(1, "pepm8etter");
  sv.handlers.onClient["dorm:open"](p);
  const reg = p.sent.find((m) => m.event === "dorm:register");
  assert.equal(JSON.parse(reg.data).open, false);
  sv.handlers.onClient["dorm:start"](p);
  assert.ok(!p.sent.some((m) => m.event === "dorm:question"), "นอกเวลาไม่ควรมีคำถาม");
});

test("ไม่มีนาฬิกาจาก sixski: ปิดรับ ไม่ใช้เวลาสำรอง", () => {
  const sv = loadServer({ sixskiMinutes: null });
  const p = fakePlayer(1, "pepm8etter");
  sv.handlers.onClient["dorm:open"](p);
  const reg = p.sent.find((m) => m.event === "dorm:register");
  assert.equal(JSON.parse(reg.data).open, false);
});

test("สถานะผูกกับชื่อตัวละคร: เข้าใหม่ด้วยเลข ID ใหม่ยังเริ่มแบบทดสอบได้", () => {
  const sv = loadServer({ sixskiMinutes: 18 * 60 });
  const before = fakePlayer(10, "pepm8etter");
  sv.handlers.onClient["dorm:open"](before);
  const after = fakePlayer(99, "pepm8etter"); // ID ใหม่ ตัววัตถุใหม่ ชื่อเดิม
  sv.handlers.onClient["dorm:start"](after);
  assert.ok(after.sent.some((m) => m.event === "dorm:question"), "ควรยังเริ่มได้เพราะสถานะผูกกับชื่อ");
});

test("ตัวที่ส่งไม่ได้ (stale): ส่งผ่านตัวออนไลน์ชื่อเดียวกันแทน และบันทึกไว้", () => {
  const sv = loadServer({ sixskiMinutes: 18 * 60 });
  const live = fakePlayer(20, "pepm8etter");
  sv.handlers.onClient["dorm:open"](live); // ตัวออนไลน์อยู่ใน online
  const stale = fakePlayer(21, "pepm8etter", { throwOnEmit: true });
  sv.handlers.onClient["dorm:start"](stale);
  assert.ok(live.sent.some((m) => m.event === "dorm:question"), "คำถามควรถึงตัวออนไลน์");
  assert.ok(sv.logs.some((l) => l.includes("ผ่านตัวออนไลน์แทน")), "ควรบันทึกว่าใช้ตัวแทน");
});

test("ตัวที่ส่งไม่ได้และไม่มีตัวแทน: บันทึก error ไม่เงียบ", () => {
  const sv = loadServer({ sixskiMinutes: 18 * 60 });
  const stale = fakePlayer(30, "pepm8etter", { throwOnEmit: true });
  sv.handlers.onClient["dorm:open"](stale);
  sv.handlers.onClient["dorm:start"](stale);
  assert.ok(sv.logs.some((l) => l.includes("ส่ง dorm:question") && l.includes("ไม่ได้")), "ควรมี log บอก error");
});

test("/checkdormi รายงานสถานะตามชื่อตัวละคร", () => {
  const sv = loadServer({ sixskiMinutes: 18 * 60 });
  const p = fakePlayer(1, "pepm8etter");
  sv.handlers.onClient["dorm:open"](p);
  const chatFns = sv.handlers.on["chatCommand"] || [];
  for (const fn of chatFns) fn(fakePlayer(2, "pepm8etter"), "", "checkdormi");
  const lines = sv.chats.map((c) => c.text).join("\n");
  assert.ok(lines.includes("เวลาในเกม 18:00"), "ควรแสดงเวลา");
  assert.ok(lines.includes("สถานะคุณ: register"), "ควรแสดงสถานะ register");
});
