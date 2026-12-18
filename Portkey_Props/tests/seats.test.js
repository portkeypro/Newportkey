// ทดสอบจำลองเซิร์ฟ (ไม่ต้องเปิดเกม): โหลด server/main.js ของ Portkey_Props แล้วจำลองผู้เล่นนั่งที่โต๊ะอาหาร
// รัน: node --test tests/*.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");

const RES_SRC = path.join(__dirname, "..");
const KNIFE = "/Game/Gameplay/Stations/ChildProps/Dishes/SM_HW_Dishes_Knife_Cprop.SM_HW_Dishes_Knife_Cprop";
const SEAT = { id: "s1", x: 100, y: 200, z: 0, yaw: 0, group: "table", pose: "table_eat", areaId: "Overland" };

function loadServer() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pkprops-"));
  const res = path.join(root, "resources", "Portkey_Props");
  fs.mkdirSync(res, { recursive: true });
  fs.cpSync(path.join(RES_SRC, "package.json"), path.join(res, "package.json"));
  fs.cpSync(path.join(RES_SRC, "server"), path.join(res, "server"), { recursive: true });
  fs.mkdirSync(path.join(root, "data", "Portkey_Props"), { recursive: true });
  fs.writeFileSync(path.join(root, "data", "Portkey_Props", "seats.json"), JSON.stringify({ list: [SEAT] }));
  const handlers = { on: {}, onClient: {} };
  const logs = [];
  const players = [];
  const ctx = {
    require, process, Buffer, URL,
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push(a.join(" ")), error: (...a) => logs.push(a.join(" ")) },
    __dirname: path.join(res, "server"),
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    Events: { on: (n, f) => { (handlers.on[n] ||= []).push(f); }, onClient: (n, f) => { handlers.onClient[n] = f; }, emit() {} },
    Exports: { get: () => null, register() {} },
    PlayerManager: { getAll: () => players },
    WorldObject: { create: () => ({ destroy() {} }) },
    Chat: { sendToPlayer() {} },
  };
  vm.createContext(ctx);
  const file = path.join(res, "server", "main.js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  (handlers.on.resourceStart || []).forEach((f) => f("Portkey_Props"));
  return { handlers, logs, players, root };
}
// จำลองเกม: ถือได้หลายชิ้น · clearProp เก็บทีละชิ้น
function fakePlayer(id, pos = { x: 100, y: 200, z: 95 }) {
  const items = [], sent = [];
  return {
    id, nickname: "p" + id, accountId: "acc" + id, items, sent,
    position: pos, areaId: "Overland", getPosition: () => pos,
    emit(e, d) { sent.push({ e, d: JSON.parse(d) }); },
    equipProp(prop, opt) { items.push([prop, opt.socket]); },
    clearProp() { items.pop(); },
    sendChat() {},
  };
}
function sit(sv, p, pose) {
  sv.players.push(p);
  sv.handlers.onClient["pkprops:sit"](p, { id: "s1" });
  const ok = p.sent.find((m) => m.e === "pkprops:sitok");
  assert.ok(ok, "ควรนั่งได้: " + JSON.stringify(p.sent.find((m) => m.e === "pkprops:sitno")));
  if (pose) sv.handlers.onClient["pkprops:sitpose"](p, { pose });
}

test("โต๊ะอาหารมีท่า หั่นไส้กรอก ส่งไปเครื่องผู้เล่น", () => {
  const sv = loadServer();
  const p = fakePlayer(1);
  sv.handlers.onClient["pkprops:hello"](p);
  const seats = p.sent.find((m) => m.e === "pkprops:seats").d;
  const pose = seats.poses.find((x) => x.id === "table_sausage");
  assert.ok(pose);
  assert.equal(pose.group, "table");
  assert.equal(pose.th, "หั่นไส้กรอก");
});

test("พาธท่ามีจริงในรายชื่อท่าของเกม (anims.tsv ของ Portkey_Emote)", () => {
  const src = fs.readFileSync(path.join(RES_SRC, "server", "main.js"), "utf8");
  const m = src.match(/\["table_sausage", "table", "หั่นไส้กรอก", "([^"]+)"\]/);
  assert.ok(m);
  const anims = fs.readFileSync(path.join(RES_SRC, "..", "Portkey_Emote", "gamedata", "anims.tsv"), "utf8");
  assert.ok(anims.includes("\t" + m[1]), m[1]);
});

test("นั่งท่าปกติไม่ถือของ · เปลี่ยนเป็นหั่นไส้กรอก = ถือมีดมือขวา · เปลี่ยนกลับ = เก็บมีด", () => {
  const sv = loadServer();
  const p = fakePlayer(1);
  sit(sv, p);
  assert.deepEqual(p.items, []);
  sv.handlers.onClient["pkprops:sitpose"](p, { pose: "table_sausage" });
  assert.deepEqual(p.items, [[KNIFE, "SKT_RightHandSocket"]]);
  sv.handlers.onClient["pkprops:sitpose"](p, { pose: "table_sausage" });
  assert.equal(p.items.length, 1, "เลือกท่าเดิมซ้ำ ไม่ถือมีดเพิ่ม");
  sv.handlers.onClient["pkprops:sitpose"](p, { pose: "table_drink" });
  assert.deepEqual(p.items, []);
});

test("ลุก (E / เดิน) = เก็บมีด · ท่าของหมวดอื่นเลือกไม่ได้", () => {
  const sv = loadServer();
  const p = fakePlayer(1);
  sit(sv, p, "table_sausage");
  sv.handlers.onClient["pkprops:sitpose"](p, { pose: "bench_idle" });
  assert.equal(p.items.length, 1, "ท่าม้านั่งใช้กับโต๊ะไม่ได้ ยังถือมีด");
  sv.handlers.onClient["pkprops:stand"](p);
  assert.deepEqual(p.items, []);
  sv.handlers.onClient["pkprops:stand"](p);
  assert.deepEqual(p.items, []);
});

test("ไม่แตะของในมือจากระบบอื่น: ไม่ได้ถือมีดจากท่านั่ง ลุกแล้วของเดิมยังอยู่", () => {
  const sv = loadServer();
  const p = fakePlayer(1);
  p.items.push(["/Game/Other.Other", "SKT_RightHandSocket"]);
  sit(sv, p);
  sv.handlers.onClient["pkprops:stand"](p);
  assert.equal(p.items.length, 1);
});

test("ออกเกม / restart resource ระหว่างถือมีด ไม่พัง และเก็บมีด", () => {
  const sv = loadServer();
  const p = fakePlayer(1);
  sit(sv, p, "table_sausage");
  (sv.handlers.on.resourceStop || []).forEach((f) => f("Portkey_Props"));
  assert.deepEqual(p.items, []);
  const sv2 = loadServer();
  const q = fakePlayer(2);
  q.clearProp = () => { throw new Error("gone"); };
  sit(sv2, q, "table_sausage");
  (sv2.handlers.on.playerDisconnect || []).forEach((f) => f(q));
  sv2.handlers.onClient["pkprops:stand"](q);
});

test("เครื่องผู้เล่น: กด E นั่ง ส่ง portkey:clipStart ก่อนขอนั่ง และก่อนเล่นท่า", () => {
  const src = fs.readFileSync(path.join(RES_SRC, "client", "seats.js"), "utf8");
  const onE = src.slice(src.indexOf("function onE"), src.indexOf("function switchPose"));
  assert.ok(onE.indexOf('"portkey:clipStart"') > 0 && onE.indexOf('"portkey:clipStart"') < onE.indexOf('"pkprops:sit"'));
  const pp = src.slice(src.indexOf("function playPose"), src.indexOf("function doAnchor"));
  assert.ok(pp.indexOf('"portkey:clipStart"') > 0 && pp.indexOf('"portkey:clipStart"') < pp.indexOf("LocalPlayer.playClip"));
});
