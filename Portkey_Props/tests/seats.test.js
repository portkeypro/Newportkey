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

function loadServer(opts = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pkprops-"));
  const res = path.join(root, "resources", "Portkey_Props");
  fs.mkdirSync(res, { recursive: true });
  fs.cpSync(path.join(RES_SRC, "package.json"), path.join(res, "package.json"));
  fs.cpSync(path.join(RES_SRC, "server"), path.join(res, "server"), { recursive: true });
  fs.mkdirSync(path.join(root, "data", "Portkey_Props"), { recursive: true });
  fs.writeFileSync(path.join(root, "data", "Portkey_Props", "seats.json"), JSON.stringify({ list: opts.seats || [SEAT] }));
  if (opts.props) fs.writeFileSync(path.join(root, "data", "Portkey_Props", "props.json"), JSON.stringify({ list: opts.props }));
  if (opts.settings) fs.writeFileSync(path.join(root, "data", "Portkey_Props", "settings.json"), JSON.stringify(opts.settings));
  // เมนู ADMIN จำลอง (sixski-admin): เก็บหน้าที่ลงทะเบียน · perm = ให้สิทธิ์ไหม
  const page = {};
  const hostApi = opts.host ? {
    registerPerms() {}, registerPage: (x) => { page.x = x; }, unregisterPage() {}, refreshPage() {},
    can: (pl, perm) => (opts.perm ? opts.perm(pl, perm) : true), log() {}, notify() {}, menuKey: () => "home", hold() {}, release() {},
  } : null;
  const handlers = { on: {}, onClient: {} };
  const logs = [];
  const players = [];
  const ctx = {
    require, process, Buffer, URL,
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push(a.join(" ")), error: (...a) => logs.push(a.join(" ")) },
    __dirname: path.join(res, "server"),
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    Events: { on: (n, f) => { (handlers.on[n] ||= []).push(f); }, onClient: (n, f) => { handlers.onClient[n] = f; }, emit() {} },
    Exports: { get: (r) => (r === "sixski-admin" ? hostApi : null), register() {} },
    PlayerManager: { getAll: () => players },
    WorldObject: { create: () => ({ destroy() {} }) },
    Chat: { sendToPlayer() {} },
  };
  vm.createContext(ctx);
  const file = path.join(res, "server", "main.js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  (handlers.on.resourceStart || []).forEach((f) => f("Portkey_Props"));
  const act = (pl, type, data) => page.x.act(pl, type, data || {});
  const state = (pl) => page.x.state(pl, {});
  return { handlers, logs, players, root, act, state, page };
}
// จำลองเกม: ถือได้หลายชิ้น · clearProp เก็บทีละชิ้น
function fakePlayer(id, pos = { x: 100, y: 200, z: 95 }, yaw = 0) {
  const items = [], sent = [];
  return {
    id, nickname: "p" + id, accountId: "acc" + id, items, sent,
    position: pos, areaId: "Overland", getPosition: () => pos,
    location: () => ({ ...pos, yaw, areaId: "Overland" }),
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

test("เครื่องผู้เล่น: กดนั่ง ส่ง portkey:clipStart ก่อนขอนั่ง และก่อนเล่นท่า", () => {
  const src = fs.readFileSync(path.join(RES_SRC, "client", "seats.js"), "utf8");
  const onE = src.slice(src.indexOf("function askSit"), src.indexOf("function switchPose"));
  assert.ok(onE.indexOf('"portkey:clipStart"') > 0 && onE.indexOf('"portkey:clipStart"') < onE.indexOf('"pkprops:sit"'));
  const pp = src.slice(src.indexOf("function playPose"), src.indexOf("function doAnchor"));
  assert.ok(pp.indexOf('"portkey:clipStart"') > 0 && pp.indexOf('"portkey:clipStart"') < pp.indexOf("LocalPlayer.playClip"));
});

// ---------------------------------------------------------------------
// v1.6.11 📋 คัดลอกจุดนั่ง
// ---------------------------------------------------------------------
const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const dataFile = (sv, n) => path.join(sv.root, "data", "Portkey_Props", n + ".json");
function flush(sv) { (sv.handlers.on.resourceStop || []).forEach((f) => f("Portkey_Props")); }

test("คัดลอกจุดลอยที่ปรับสูงแล้ว → วางตรงที่ยืน: หมวด ท่า ความสูงเหมือนต้นแบบ หันตามตัว", () => {
  const sv = loadServer({ host: true });
  const admin = fakePlayer(9);
  sv.players.push(admin);
  sv.act(admin, "seatSet", { id: "s1", pose: "table_sausage" });
  sv.act(admin, "seatNudge", { id: "s1", dz: 5 });
  sv.act(admin, "seatNudge", { id: "s1", dz: 5 });
  sv.act(admin, "seatNudge", { id: "s1", dx: 3 });            // เลื่อนแนวนอนไม่นับเป็นความสูง
  assert.match(sv.act(admin, "seatCopy", { id: "s1" }), /คัดลอกแล้ว: หั่นไส้กรอก/);
  const c = sv.state(admin).seats.copy;
  assert.deepEqual([c.group, c.pose, c.lift, c.by], ["table", "table_sausage", 10, "p9"]);
  // ไปยืนที่ใหม่ หันไปทาง 90°
  const there = fakePlayer(9, { x: 1000, y: 2000, z: 595 }, 90);
  assert.match(sv.act(there, "seatPaste"), /วางจุดนั่งแล้ว \(หั่นไส้กรอก\)/);
  sv.act(there, "seatPaste");
  flush(sv);
  const list = readJson(dataFile(sv, "seats")).list;
  assert.equal(list.length, 3, "กดวางซ้ำได้");
  for (const n of list.slice(1)) {
    assert.deepEqual([n.group, n.pose, n.x, n.y, n.z, n.yaw, n.propId], ["table", "table_sausage", 1000, 2000, 500 + 10, 90, ""]);
  }
});

test("ที่คัดลอกบันทึกลงไฟล์: restart แล้วยังวางได้ · ลบต้นแบบแล้วยังใช้ได้ · ✖ ล้าง", () => {
  const sv = loadServer({ host: true });
  const a = fakePlayer(9);
  sv.players.push(a);
  sv.act(a, "seatSet", { id: "s1", pose: "table_sausage" });
  sv.act(a, "seatCopy", { id: "s1" });
  sv.act(a, "seatDel", { id: "s1" });
  flush(sv);
  const saved = readJson(dataFile(sv, "settings"));
  assert.equal(saved.seatCopy.pose, "table_sausage");
  // เซิร์ฟใหม่ (restart) อ่านที่คัดลอกจากไฟล์
  const sv2 = loadServer({ host: true, settings: saved, seats: [] });
  const b = fakePlayer(10);           // แอดมินอีกคนใช้ร่วมกันได้
  sv2.players.push(b);
  assert.equal(sv2.state(b).seats.copy.pose, "table_sausage");
  assert.match(sv2.act(b, "seatPaste"), /วางจุดนั่งแล้ว/);
  assert.equal(sv2.act(b, "seatCopyClear"), "ล้างที่คัดลอกแล้ว");
  assert.equal(sv2.state(b).seats.copy, null);
  assert.match(sv2.act(b, "seatPaste").error, /ยังไม่ได้คัดลอก/);
  flush(sv2);
  assert.equal(readJson(dataFile(sv2, "settings")).seatCopy, undefined);
});

test("คัดลอกจุดบนพร็อพ: ความสูงมาจาก oz × ขนาดพร็อพ · จุดใหม่เป็นจุดลอย", () => {
  const prop = { id: "pr1", name: "เก้าอี้", model: "/Game/X/SM_Chair.SM_Chair", x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, scale: 2, areaId: "Overland" };
  const seat = { id: "s2", propId: "pr1", ox: 0, oy: 0, oz: 7, oyaw: 0, group: "bench", pose: "bench_idle" };
  const sv = loadServer({ host: true, props: [prop], seats: [seat] });
  const a = fakePlayer(9);
  sv.players.push(a);
  sv.act(a, "seatCopy", { id: "s2" });
  assert.equal(sv.state(a).seats.copy.lift, 14);
  assert.match(sv.state(a).seats.copy.from, /เก้าอี้/);
  sv.act(fakePlayer(9, { x: 50, y: 60, z: 95 }), "seatPaste");
  flush(sv);
  const n = readJson(dataFile(sv, "seats")).list.find((x) => x.id !== "s2");
  assert.deepEqual([n.propId, n.z, n.group, n.pose], ["", 14, "bench", "bench_idle"]);
});

test("ย้ายจุดลอยมาตรงที่ยืน = ความสูงกลับเป็น 0 · ไม่มีสิทธิ์ใช้ไม่ได้ · ที่คัดลอกเสีย ไม่ให้วาง", () => {
  const sv = loadServer({ host: true, perm: (pl) => pl.id === 9 });
  const a = fakePlayer(9);
  sv.players.push(a);
  sv.act(a, "seatNudge", { id: "s1", dz: 20 });
  sv.act(a, "seatHere", { id: "s1" });
  sv.act(a, "seatCopy", { id: "s1" });
  assert.equal(sv.state(a).seats.copy.lift, 0);
  const u = fakePlayer(5);
  assert.match(sv.act(u, "seatCopy", { id: "s1" }).error, /ไม่มีสิทธิ์/);
  assert.match(sv.act(u, "seatPaste").error, /ไม่มีสิทธิ์/);
  assert.match(sv.act(u, "seatCopyClear").error, /ไม่มีสิทธิ์/);
  const sv2 = loadServer({ host: true, settings: { seatCopy: { group: "table", pose: "bench_idle" } } });
  assert.equal(sv2.state(a).seats.copy, null, "ท่าไม่ตรงหมวด = ไม่ใช้");
  assert.match(sv2.act(a, "seatPaste").error, /ยังไม่ได้คัดลอก/);
});

test("หน้า ADMIN: มีปุ่ม 📋 คัดลอก ทุกแถว และปุ่ม 📌 วาง / ✖ ล้าง ส่งคำสั่งที่เซิร์ฟมี", () => {
  const ui = fs.readFileSync(path.join(RES_SRC, "ui", "sixski-props.js"), "utf8");
  const srv = fs.readFileSync(path.join(RES_SRC, "server", "main.js"), "utf8");
  for (const [btn, cmd] of [["scopy", "seatCopy"], ["spaste", "seatPaste"], ["scopyclr", "seatCopyClear"]]) {
    assert.ok(ui.includes(`data-pp="${btn}"`), btn);
    assert.ok(ui.includes(`a === "${btn}") { act("${cmd}"`), cmd);
    assert.ok(srv.includes(`  ${cmd}(actor`), "เซิร์ฟมี " + cmd);
  }
});

test("v1.6.16 แถบท่านั่งจางหาย: ค่าเริ่ม 5 วิ ส่งไปเครื่องผู้เล่น · แอดมินตั้ง 0–120 (0 = โชว์ตลอด)", () => {
  const sv = loadServer({ host: true });
  const p = fakePlayer(1);
  sv.players.push(p);
  sv.handlers.onClient["pkprops:hello"](p);
  assert.equal(p.sent.filter((m) => m.e === "pkprops:seats").pop().d.barFadeSec, 5);
  sv.act(p, "settingsSave", { seatBarFadeSec: 0 });
  sv.handlers.onClient["pkprops:hello"](p);
  assert.equal(p.sent.filter((m) => m.e === "pkprops:seats").pop().d.barFadeSec, 0);
  sv.act(p, "settingsSave", { seatBarFadeSec: 999 });
  assert.equal(sv.state(p).settings.seatBarFadeSec, 120);
  const ui = fs.readFileSync(path.join(RES_SRC, "ui", "sixski-props.js"), "utf8");
  assert.ok(ui.includes('data-v="seatFade"') && ui.includes("save({ seatBarFadeSec: n })"));
});

test("v1.9.0 /seatcheck: ถามเครื่องผู้เล่น แล้วตอบในแชทคนนั้น · คำสั่งอื่นไม่ยุ่ง", () => {
  const sv = loadServer(); const p = fakePlayer(1), chat = []; p.sendChat = (t) => chat.push(t);
  sv.handlers.on.chatCommand.forEach((f) => f(p, "/other", "other")); assert.equal(p.sent.length, 0);
  sv.handlers.on.chatCommand.forEach((f) => f(p, "/seatcheck", "seatcheck")); assert.equal(p.sent.pop().e, "pkprops:seatcheck");
  sv.handlers.onClient["pkprops:seatcheck"](p, { all: 4, near: 2, rangeCm: 150, swallow: true, view: true, why: "พร้อม" });
  assert.match(chat[0], /ที่นั่งทั้งหมด 4 · ว่างใกล้ตัว 2 .*พร้อม/);
  sv.handlers.onClient["pkprops:seatcheck"](p, null);
});

test("v1.24.0 แบบที่บันทึกไว้: บันทึกจากที่นั่ง วางทีละที่ วางเป็นแถว แก้แล้วเปลี่ยนตาม ย้อนกลับ ลบ", () => {
  const sv = loadServer({ host: true, seats: [{ ...SEAT, lift: 4, noMeal: false }], perm: (p) => p.id !== 9 }), pos = { x: 100, y: 200, z: 95 }, a = fakePlayer(1, pos, 90), list = () => readJson(dataFile(sv, "seats")).list, S = () => sv.state(a).seats;
  assert.match(sv.act(a, "seatTplNew", { name: "x" }).error, /ไปนั่ง/); sit(sv, a); assert.match(sv.act(a, "seatTplNew", { name: " " }).error, /ชื่อ/);
  assert.match(sv.act(a, "seatTplNew", { name: "โต๊ะยาวบ้าน" }), /บันทึกแบบ/); let t = S().tpls[0]; assert.deepEqual([t.pose, t.lift, t.gap, t.meal, t.n], ["table_eat", 4, 60, true, 0]);
  sv.handlers.onClient["pkprops:stand"](a); Object.assign(pos, { x: 1000, y: 0 }); assert.match(sv.act(a, "seatTplPut", { id: t.id }), /วาง/);
  const live = () => S().tpls[0].n; assert.equal(live(), 1); assert.match(S().undo, /1 ที่/); sv.act(a, "seatUndo"); assert.equal(live(), 0);
  // แถว: 0 ถึง 310 ซม. ห่าง 60 = 6 ที่ หันตามหัวแถว
  assert.match(sv.act(a, "seatTplRow", { op: "tail" }).error, /ใหม่/); sv.act(a, "seatTplRow", { op: "start", id: t.id }); assert.equal(S().row.head, false); assert.match(sv.act(a, "seatTplRow", { op: "tail" }).error, /หัวแถว/);
  sv.act(a, "seatTplRow", { op: "head" }); assert.match(sv.act(a, "seatTplRow", { op: "tail" }).error, /ใกล้/); pos.y = 99999; assert.match(sv.act(a, "seatTplRow", { op: "tail" }).error, /ยาวเกินไป/); pos.y = 310; assert.equal(S().row.n, 6);
  assert.match(sv.act(a, "seatTplRow", { op: "tail" }), /6 ที่/); assert.equal(S().row, null); assert.equal(live(), 6);
  sv.handlers.on.resourceStop.forEach((f) => f("Portkey_Props")); let L = list().filter((s) => s.tpl === t.id); assert.deepEqual(L.map((s) => [s.x, s.y, s.z, s.yaw]), [0, 60, 120, 180, 240, 300].map((y) => [1000, y, 4, 90]));
  // แก้แบบ: ความสูงขยับตาม ท่าและอาหารเปลี่ยน ที่นั่งต้นทางไม่โดน
  assert.match(sv.act(a, "seatTplSet", { id: t.id, lift: 10, pose: "table_drink", meal: false, gap: 90 }), /6 ที่เปลี่ยนตาม/);
  sv.handlers.on.resourceStop.forEach((f) => f("Portkey_Props")); L = list(); assert.ok(L.filter((s) => s.tpl).every((s) => s.z === 10 && s.lift === 10 && s.pose === "table_drink" && s.noMeal)); assert.deepEqual([L[0].pose, L[0].z, !!L[0].noMeal], ["table_eat", 0, false]);
  sv.act(a, "seatTplSet", { id: t.id, pose: "bench_idle", lift: "x", gap: 1 }); t = S().tpls[0]; assert.deepEqual([t.group, t.meal, t.lift, t.gap], ["bench", false, 0, 30]); assert.ok(sv.act(a, "seatTplSet", { id: t.id, pose: "nope" }).error);
  const u = fakePlayer(9); for (const k of ["seatTplNew", "seatTplSet", "seatTplDel", "seatTplPut", "seatTplRow"]) assert.match(sv.act(u, k, { id: t.id, op: "start" }).error, /สิทธิ์/, k);
  sv.act(a, "seatTplRow", { op: "start", id: t.id }); assert.match(sv.act(a, "seatTplDel", { id: t.id }), /ลบแบบ/); assert.deepEqual([S().tpls.length, S().row, S().total], [0, null, 7]);
});
