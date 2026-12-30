// ทดสอบจำลองเซิร์ฟ (ไม่ต้องเปิดเกม): โหลด server/main.js และ client/main.js ในสภาพแวดล้อมจำลอง
// รัน: node --test tests/
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");

const RES_SRC = path.join(__dirname, "..");
const KNIFE = "/Game/Gameplay/Stations/ChildProps/Dishes/SM_HW_Dishes_Knife_Cprop.SM_HW_Dishes_Knife_Cprop";
const SAUSAGE = "/Game/Gameplay/Stations/ChildProps/Dishes/SM_HW_Dishes_ForkFood_Sausage_CProp.SM_HW_Dishes_ForkFood_Sausage_CProp";

// สร้างเซิร์ฟจำลอง: <tmp>/resources/Portkey_Emote (คัดลอกโค้ด) + <tmp>/data/Portkey_Emote (ข้อมูล)
function makeServerDir(existingEmotes, dataFiles) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pkemote-"));
  const res = path.join(root, "resources", "Portkey_Emote");
  fs.mkdirSync(res, { recursive: true });
  for (const f of ["package.json", "server", "defaults", "gamedata"]) fs.cpSync(path.join(RES_SRC, f), path.join(res, f), { recursive: true });
  if (existingEmotes) {
    fs.mkdirSync(path.join(root, "data", "Portkey_Emote"), { recursive: true });
    fs.writeFileSync(path.join(root, "data", "Portkey_Emote", "emotes.json"), JSON.stringify(existingEmotes));
  }
  for (const [name, v] of Object.entries(dataFiles || {})) {
    fs.mkdirSync(path.join(root, "data", "Portkey_Emote"), { recursive: true });
    fs.writeFileSync(path.join(root, "data", "Portkey_Emote", name), JSON.stringify(v));
  }
  return { root, res };
}

function loadServer(existingEmotes, extra, dataFiles) {
  const dir = makeServerDir(existingEmotes, dataFiles);
  const handlers = { on: {}, onClient: {} };
  const logs = [];
  const chats = [];
  const timers = [];
  const ctx = {
    require, console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push(a.join(" ")), error: (...a) => logs.push(a.join(" ")) },
    __dirname: path.join(dir.res, "server"),
    process, Buffer,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].fn = null; }, setInterval: () => 0, clearInterval: () => {},
    Events: {
      on: (name, fn) => { (handlers.on[name] ||= []).push(fn); },
      onClient: (name, fn) => { handlers.onClient[name] = fn; },
      emit: () => {},
    },
    Exports: { register() {}, get: () => null },
    PlayerManager: { getAll: () => [] },
    Chat: { sendToPlayer: (p, text) => chats.push({ p, text }) },
    ...(extra || {}),
  };
  vm.createContext(ctx);
  const file = path.join(dir.res, "server", "main.js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  for (const fn of handlers.on["resourceStart"] || []) fn("Portkey_Emote");
  return { handlers, logs, chats, timers, ctx, dir };
}

// จำลองเกม: ถือได้หลายชิ้น · clearProp เก็บทีละชิ้น (ในเกมจริงเก็บครั้งเดียวแล้วมีดยังค้าง)
function fakePlayer(id) {
  const sent = [];
  const items = [];
  const calls = [];
  return {
    id, nickname: "p" + id, accountId: "acc" + id, sent, items, calls,
    get hands() { const h = {}; for (const [prop, socket] of items) h[socket] = prop; return h; },
    emit(event, data) { sent.push({ event, data: JSON.parse(data) }); },
    equipProp(prop, opt) { calls.push(["equip", prop, opt.socket]); items.push([prop, opt.socket]); },
    clearProp() { calls.push(["clear"]); items.pop(); },
  };
}
const menuOf = (sv, p) => { sv.handlers.onClient["pkemote:open"](p); return p.sent.filter((m) => m.event === "pkemote:ui").pop().data; };

test("เซิร์ฟใหม่: มีท่า นั่งกินไส้กรอก ในแท็บกิน และเมนูบอกว่ามีของในมือ", () => {
  const sv = loadServer(null);
  const p = fakePlayer(1);
  const menu = menuOf(sv, p);
  const e = menu.list.find((x) => x.id === "eat20");
  assert.ok(e, "ควรมีท่า eat20");
  assert.equal(e.name, "นั่งกินไส้กรอก");
  assert.equal(e.cat, "eat");
  assert.equal(e.hold, true);
  assert.equal(menu.list.find((x) => x.id === "eat17").hold, false, "ท่าเดิมไม่มีของในมือ");
});

test("ท่าใหม่ใช้พาธท่าที่มีจริงในรายชื่อท่าของเกม", () => {
  const def = JSON.parse(fs.readFileSync(path.join(RES_SRC, "defaults", "emotes.json"), "utf8"));
  const anims = fs.readFileSync(path.join(RES_SRC, "gamedata", "anims.tsv"), "utf8");
  const e = def.list.find((x) => x.id === "eat20");
  assert.ok(anims.includes("\t" + e.path + "\n") || anims.includes("\t" + e.path + "\r\n"), "พาธท่าต้องอยู่ใน anims.tsv");
  assert.deepEqual(e.hold, [{ hand: "r", prop: KNIFE }], "v1.3.2 ถือแค่มีดมือขวา (มือซ้ายใช้ไม่ได้ในเกม)");
});

test("เซิร์ฟที่ลงเวอร์ชันเก่า (ข้อมูล v2): restart แล้วได้ท่าใหม่ ท่าที่แอดมินเพิ่มเองไม่หาย", () => {
  const def = JSON.parse(fs.readFileSync(path.join(RES_SRC, "defaults", "emotes.json"), "utf8"));
  const old = { version: 2, list: def.list.filter((x) => x.id !== "eat20").concat([{ id: "amine", name: "ท่าแอดมิน", cat: "other", path: "/Game/X/Y.Y" }]) };
  const sv = loadServer(old);
  const menu = menuOf(sv, fakePlayer(1));
  assert.ok(menu.list.some((x) => x.id === "eat20"), "ควรเพิ่มท่าใหม่");
  assert.ok(menu.list.some((x) => x.id === "amine"), "ท่าแอดมินต้องอยู่");
  assert.equal(menu.list.filter((x) => x.id === "eat20").length, 1);
  // อยู่ต่อท้ายท่าในหมวดกิน
  const idx = menu.list.findIndex((x) => x.id === "eat20");
  assert.equal(menu.list[idx - 1].cat, "eat");
  // restart อีกรอบ ไม่เพิ่มซ้ำ
  sv.handlers.on["resourceStop"].forEach((fn) => fn("Portkey_Emote"));
  const saved = JSON.parse(fs.readFileSync(path.join(sv.dir.root, "data", "Portkey_Emote", "emotes.json"), "utf8"));
  assert.equal(saved.version, 4);
  const sv2 = loadServer(saved);
  assert.equal(menuOf(sv2, fakePlayer(2)).list.filter((x) => x.id === "eat20").length, 1);
});

test("เล่นท่า: ถือมีดมือขวา · หยุดท่า: เก็บของหมด", () => {
  const sv = loadServer(null);
  const p = fakePlayer(1);
  sv.handlers.onClient["pkemote:hold"](p, { id: "eat20" });
  assert.deepEqual(p.hands, { SKT_RightHandSocket: KNIFE });
  sv.handlers.onClient["pkemote:unhold"](p);
  assert.deepEqual(p.items, []);
});

test("v1.3.2 ท่าที่ถือ 2 ชิ้น: เก็บครบทั้ง 2 ชิ้น (เดิมเก็บชิ้นเดียว มีดค้าง)", () => {
  const def = JSON.parse(fs.readFileSync(path.join(RES_SRC, "defaults", "emotes.json"), "utf8"));
  const two = { version: 4, list: def.list.map((x) => (x.id === "eat20" ? { ...x, hold: [{ hand: "l", prop: SAUSAGE }, { hand: "r", prop: KNIFE }] } : x)) };
  const sv = loadServer(two);
  const p = fakePlayer(1);
  sv.handlers.onClient["pkemote:hold"](p, { id: "eat20" });
  assert.equal(p.items.length, 2);
  sv.handlers.onClient["pkemote:hold"](p, { id: "eat17" });   // เปลี่ยนเป็นท่าไม่มีของ
  assert.deepEqual(p.items, [], "ต้องไม่มีของค้าง");
  sv.handlers.onClient["pkemote:hold"](p, { id: "eat20" });
  sv.handlers.onClient["pkemote:unhold"](p);
  assert.deepEqual(p.items, []);
});

test("v1.3.2 เซิร์ฟที่มีข้อมูล v3 (มีดกับไส้กรอก): restart แล้ว eat20 เหลือแค่มีด ท่าอื่นไม่เปลี่ยน", () => {
  const def = JSON.parse(fs.readFileSync(path.join(RES_SRC, "defaults", "emotes.json"), "utf8"));
  const v3 = { version: 3, list: def.list.map((x) => (x.id === "eat20" ? { ...x, name: "ชื่อที่แอดมินแก้", hold: [{ hand: "l", prop: SAUSAGE }, { hand: "r", prop: KNIFE }] } : { ...x })) };
  v3.list.push({ id: "amine", name: "ท่าแอดมิน", cat: "other", path: "/Game/X/Y.Y" });
  const sv = loadServer(v3);
  const p = fakePlayer(1);
  const menu = menuOf(sv, p);
  assert.equal(menu.list.find((x) => x.id === "eat20").name, "ชื่อที่แอดมินแก้", "ชื่อที่แก้ไว้ไม่หาย");
  assert.ok(menu.list.some((x) => x.id === "amine"));
  assert.equal(menu.list.length, def.list.length + 1, "ไม่เพิ่มท่าซ้ำ");
  sv.handlers.onClient["pkemote:hold"](p, { id: "eat20" });
  assert.deepEqual(p.hands, { SKT_RightHandSocket: KNIFE });
  assert.equal(p.items.length, 1);
});

test("เปลี่ยนเป็นท่าที่ไม่มีของ: เก็บของ · ท่าที่ไม่มีของ / รหัสมั่ว ไม่ถือของและไม่ล้มเหลว", () => {
  const sv = loadServer(null);
  const p = fakePlayer(1);
  sv.handlers.onClient["pkemote:hold"](p, { id: "eat20" });
  sv.handlers.onClient["pkemote:hold"](p, { id: "eat17" });
  assert.deepEqual(p.hands, {});
  const q = fakePlayer(2);
  sv.handlers.onClient["pkemote:hold"](q, { id: "nope" });
  sv.handlers.onClient["pkemote:hold"](q, null);
  sv.handlers.onClient["pkemote:unhold"](q);
  assert.deepEqual(q.calls, [], "ไม่ควรแตะมือของคนที่ไม่ได้ถือของจากเมนูนี้");
});

test("equipProp พัง (ออกเกมไปแล้ว) ไม่ทำให้เซิร์ฟล้ม", () => {
  const sv = loadServer(null);
  const p = fakePlayer(1);
  p.equipProp = () => { throw new Error("gone"); };
  p.clearProp = () => { throw new Error("gone"); };
  sv.handlers.onClient["pkemote:hold"](p, { id: "eat20" });
  sv.handlers.onClient["pkemote:unhold"](p);
  sv.handlers.on["playerDisconnect"].forEach((fn) => fn(p));
});

test("แก้ชื่อท่าใน F6 ไม่ทำให้ของในมือหาย", () => {
  const sv = loadServer(null);
  // เรียก edit ผ่านส่วนขยายแอดมินจำลอง
  const ext = {};
  sv.ctx.Exports.get = () => ({ can: () => true, log: () => {}, registerPerms: () => {}, registerExtension: (x) => { ext.x = x; }, online: () => [], sendToAdminUI: () => {} });
  sv.handlers.on["resourceStart"].forEach((fn) => fn("Portkey_Admin"));
  // registerWithAdmin ถูกเรียกผ่าน setTimeout (จำลองไม่รัน) จึงเรียก startUp ใหม่ด้วย resourceStop/Start
  sv.handlers.on["resourceStop"].forEach((fn) => fn("Portkey_Emote"));
  sv.handlers.on["resourceStart"].forEach((fn) => fn("Portkey_Emote"));
  assert.ok(ext.x, "ควรลงทะเบียนกับ Portkey_Admin");
  assert.equal(ext.x.act({ id: 9 }, "edit", { id: "eat20", name: "กินไส้กรอก" }), 'บันทึก "กินไส้กรอก"');
  const p = fakePlayer(1);
  sv.handlers.onClient["pkemote:hold"](p, { id: "eat20" });
  assert.equal(p.hands.SKT_RightHandSocket, KNIFE);
});

// ---------------------------------------------------------------------
// ฝั่งผู้เล่น
// ---------------------------------------------------------------------
function loadClient(extra) {
  const handlers = {}, web = {}, toServer = [], now = [], played = [], keys = {}, timers = [], intervals = [];
  let viewId = 0;
  const ctx = {
    console: { log() {}, warn() {}, error() {} },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout: () => {}, setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; }, clearInterval: () => {},
    Events: { on: (n, f) => { (handlers[n] ||= []).push(f); }, emit() {}, emitServer: (n, d) => (n === "pkemote:now" ? now : toServer).push(JSON.parse(JSON.stringify([n, d]))) },
    Web: { createView: () => ++viewId, destroyView() {}, on: (id, n, f) => { web[n] = f; }, emit() {} },
    Key: { bind: (k, h) => { keys[k] = h; }, unbind() {}, isDown: () => false },
    Game: { notify() {} },
    LocalPlayer: { playClip: (c) => { played.push(c); return true; }, stopEmote() {}, releaseAnchor() {}, getAnchor: () => null },
    ...(extra || {}),
  };
  vm.createContext(ctx);
  const file = path.join(RES_SRC, "client", "main.js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  const fire = (n, d) => (handlers[n] || []).forEach((f) => f(d));
  return { fire, web, toServer, now, played, keys, timers, intervals };
}

test("ผู้เล่น: เล่นท่ามีของ = ขอถือของ · เปลี่ยนท่า = ขอให้เก็บ · หยุด = เก็บ", () => {
  const c = loadClient();
  c.fire("pkemote:ui", JSON.stringify({ cats: [], favs: [], list: [
    { id: "eat20", name: "นั่งกินไส้กรอก", cat: "eat", path: "/Game/A.A", hold: true },
    { id: "eat17", name: "นั่งกินที่โต๊ะ", cat: "eat", path: "/Game/B.B", hold: false },
  ] }));
  c.web["pk:ready"]();
  c.toServer.length = 0;
  c.web["pk:play"](JSON.stringify({ id: "eat17" }));
  assert.deepEqual(c.toServer, [], "ท่าไม่มีของ ไม่ต้องบอกเซิร์ฟ");
  c.web["pk:play"](JSON.stringify({ id: "eat20" }));
  assert.deepEqual(c.toServer.pop(), ["pkemote:hold", { id: "eat20" }]);
  c.web["pk:play"](JSON.stringify({ id: "eat17" }));
  assert.deepEqual(c.toServer.pop(), ["pkemote:hold", { id: "eat17" }], "เปลี่ยนท่า เซิร์ฟเก็บของเก่า");
  c.web["pk:play"](JSON.stringify({ id: "eat20" }));
  c.web["pk:stop"]();
  assert.deepEqual(c.toServer.pop(), ["pkemote:unhold", {}]);
  c.web["pk:stop"]();
  assert.equal(c.toServer.filter((x) => x[0] === "pkemote:unhold").length, 0, "หยุดซ้ำไม่ส่งซ้ำ");
});

// ---------------------------------------------------------------------
// v1.3.1 เซิร์ฟที่ไม่มี Portkey_Admin
// ---------------------------------------------------------------------
test("package.json ไม่บังคับ resource ที่ไม่มีใน Newportkey (เดิมทำให้เซิร์ฟเปิด resource ไม่ขึ้น)", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(RES_SRC, "package.json"), "utf8"));
  const repo = path.join(RES_SRC, "..");
  for (const d of (pkg.mafiahub && pkg.mafiahub.resourceDependencies) || []) {
    assert.ok(fs.existsSync(path.join(repo, d.name, "package.json")), `ต้องมี ${d.name} ใน Newportkey`);
  }
  assert.ok(/^\d+\.\d+\.\d+$/.test(pkg.version));
});

test("ไม่มี Portkey_Admin: เปิดได้ ไม่มี error · F3 เมนู ท่าโปรด และของในมือใช้ได้", () => {
  const sv = loadServer(null);
  assert.ok(!sv.logs.some((l) => /error|not found! Install/i.test(l)), sv.logs.join("\n"));
  assert.ok(sv.logs.some((l) => /v\d+\.\d+\.\d+ ready/.test(l)));
  const p = fakePlayer(1);
  sv.handlers.onClient["pkemote:hello"](p);
  assert.ok(p.sent.some((m) => m.event === "pkemote:me"));
  assert.ok(menuOf(sv, p).list.length >= 168);
  sv.handlers.onClient["pkemote:fav"](p, { id: "eat20" });
  assert.deepEqual(p.sent.filter((m) => m.event === "pkemote:favs").pop().data, ["eat20"]);
  sv.handlers.onClient["pkemote:hold"](p, { id: "eat20" });
  assert.equal(p.hands.SKT_RightHandSocket, KNIFE);
  sv.handlers.on["resourceStop"].forEach((fn) => fn("Portkey_Emote"));
});

test("คำสั่งแชท /emote ตอบเวอร์ชันและสถานะในแชทเกม · คำสั่งอื่นไม่ตอบ", () => {
  const sv = loadServer(null);
  const p = fakePlayer(1);
  sv.handlers.on["chatCommand"].forEach((fn) => fn(p, "/hidehud", "hidehud"));
  assert.equal(sv.chats.length, 0);
  sv.handlers.on["chatCommand"].forEach((fn) => fn(p, "/emote", "EMOTE"));
  const text = sv.chats.map((c) => c.text).join("\n");
  assert.match(text, /Portkey_Emote v\d+\.\d+\.\d+ พร้อม · 168 ท่า \(ท่ามีของในมือ 1 ท่า\)/);
  assert.match(text, /F3 เมนู · X หยุด · G ปรับตำแหน่ง/);
  assert.match(text, /ปิด \(ไม่มี Portkey_Admin\)/);
  assert.ok(sv.chats.every((c) => c.p === p), "ตอบเฉพาะคนที่พิมพ์");
});

// ---------------------------------------------------------------------
// v1.3.2 ระบบอื่นเล่นท่าทับ (เช่น Portkey_Props กด E นั่ง)
// ---------------------------------------------------------------------
function clientWithMenu() {
  const c = loadClient();
  c.fire("pkemote:ui", JSON.stringify({ cats: [], favs: [], list: [
    { id: "eat20", name: "นั่งกินไส้กรอก", cat: "eat", path: "/Game/A.A", hold: true },
    { id: "eat17", name: "นั่งกินที่โต๊ะ", cat: "eat", path: "/Game/B.B", hold: false },
  ] }));
  c.web["pk:ready"]();
  c.toServer.length = 0;
  return c;
}
test("ผู้เล่น: ระบบอื่นส่ง portkey:clipStart = เก็บของในมือ ครั้งเดียว · สัญญาณของตัวเองไม่สน", () => {
  const c = clientWithMenu();
  c.web["pk:play"](JSON.stringify({ id: "eat20" }));
  c.toServer.length = 0;
  c.fire("portkey:clipStart", JSON.stringify({ by: "Portkey_Emote" }));
  assert.deepEqual(c.toServer, []);
  c.fire("portkey:clipStart", JSON.stringify({ by: "Portkey_Props" }));
  assert.deepEqual(c.toServer, [["pkemote:unhold", {}]]);
  c.fire("portkey:clipStart", JSON.stringify({ by: "Portkey_Props" }));
  assert.equal(c.toServer.length, 1, "ไม่ได้ถืออะไรแล้ว ไม่ส่งซ้ำ");
});
test("ผู้เล่น: กด X หรือ F3 ตอนไม่ได้เล่นท่า = ขอเก็บของที่ค้าง", () => {
  const c = clientWithMenu();
  c.fire("pkemote:me", JSON.stringify({ keys: { menu: "f3", stop: "x", place: "g" }, placeMaxCm: 200 }));
  c.web["pk:close"]();
  c.toServer.length = 0;
  c.keys.x();
  assert.deepEqual(c.toServer, [["pkemote:unhold", {}]]);
  c.keys.f3();
  assert.deepEqual(c.toServer.slice(1), [["pkemote:unhold", {}], ["pkemote:open", {}]]);
});
test("Portkey_Props นั่งด้วย E: ส่ง portkey:clipStart ก่อนเล่นท่านั่ง", () => {
  const src = fs.readFileSync(path.join(RES_SRC, "..", "Portkey_Props", "client", "seats.js"), "utf8");
  const fn = src.slice(src.indexOf("function playPose"), src.indexOf("function doAnchor"));
  const a = fn.indexOf('Events.emit("portkey:clipStart"'), b = fn.indexOf("LocalPlayer.playClip");
  assert.ok(a > 0 && b > a, "ต้องส่งสัญญาณก่อน playClip");
  assert.match(fn, /by: RES/);
});

// ---------------------------------------------------------------------
// v1.3.3 /emoteprobe
// ---------------------------------------------------------------------
class FakeChar {
  constructor(key, model, at) { this.key = key; this.model = model; this.at = at; this.calls = []; }
  setScale(v) { this.calls.push(["scale", v]); }
  setLook(look, cb) { this.calls.push(["look", look]); cb && cb(); }
  setVirtualWorld(w, area) { this.calls.push(["vw", w, area]); }
}
function fakeCharacterApi(opts = {}) {
  const made = [], destroyed = [];
  return {
    made, destroyed,
    api: {
      create(key, model, at) { if (opts.fail) throw new Error("not allowed"); const c = new (opts.cls || FakeChar)(key, model, at); made.push(c); return c; },
      destroy(key) { destroyed.push(key); },
    },
  };
}
const runCmd = (sv, p, cmd) => sv.handlers.on["chatCommand"].forEach((fn) => fn(p, "/" + cmd, cmd));
const chatText = (sv) => sv.chats.map((c) => c.text).join("\n");
function probePlayer(id) {
  const p = fakePlayer(id);
  p.position = { x: 1000, y: 2000, z: 300 };
  p.location = () => ({ x: 1000, y: 2000, z: 300, yaw: 90, areaId: "Overland" });
  p.getLook = () => ({ presets: { hair: 3 } });
  return p;
}

test("/emoteprobe: เสกตัวลองหน้าเรา 1.5 ม. หันมาหาเรา · ย่อ 50% · คัดลอกหน้าตา · ตอบในแชท · หายใน 10 วิ", () => {
  const ch = fakeCharacterApi();
  const sv = loadServer(null, { Character: ch.api });
  const p = probePlayer(1);
  runCmd(sv, p, "emoteprobe");
  assert.equal(ch.made.length, 1);
  const c = ch.made[0];
  assert.equal(c.model, "T3TownspersonMale3");
  assert.ok(Math.abs(c.at.x - 1000) < 0.01 && Math.abs(c.at.y - 2150) < 0.01, "อยู่หน้าเรา 150 ซม. ตามทิศที่หัน");
  assert.equal(c.at.yaw, 270, "หันหน้ามาหาเรา");
  assert.deepEqual(JSON.parse(JSON.stringify(c.calls)), [["scale", 0.5], ["look", { presets: { hair: 3 } }]]);
  const text = chatText(sv);
  assert.match(text, /1\. เสกตัวลอง: ✔ ได้ \(Character\.create/);
  assert.match(text, /2\. ย่อเหลือ 50%: ✔ สั่งได้ \(setScale\)/);
  assert.match(text, /3\. คัดลอกหน้าตาเรา: ✔ สั่งได้ \(setLook\)/);
  assert.match(text, /4\. สั่งตัวลองเล่นท่ากิน: ✖ ไม่มีคำสั่ง/);
  assert.match(text, /5\. ให้เห็นแค่เรา: มีคำสั่งที่น่าจะใช้ได้ setVirtualWorld/);
  assert.match(text, /คำสั่งทั้งหมดของตัวลอง \(3\): setLook, setScale, setVirtualWorld/);
  assert.ok(p.sent.some((m) => m.event === "pkemote:probe"), "ขอผลฝั่งเครื่องผู้เล่น");
  const t = sv.timers.find((x) => x.ms === 10000);
  assert.ok(t && t.fn, "ตั้งเวลาลบ 10 วิ");
  assert.equal(ch.destroyed.length, 1, "ลบตัวลองเก่าที่อาจค้างก่อนเสก");
  t.fn();
  assert.deepEqual(ch.destroyed, ["Portkey_Emote-probe", "Portkey_Emote-probe"]);
  runCmd(sv, p, "emoteprobe");
  assert.equal(ch.made.length, 2, "ลบแล้วลองใหม่ได้");
  sv.handlers.on["resourceStop"].forEach((fn) => fn("Portkey_Emote"));
  assert.equal(ch.destroyed.length, 4, "หยุด resource = ลบตัวลองที่ค้าง");
});

test("/emoteprobe: มีคนลองอยู่ = คนที่สองรอ · คำสั่ง error ไม่ทำเซิร์ฟพัง · เล่นท่าได้ = บอกชื่อคำสั่ง", () => {
  class Odd extends FakeChar {
    setScale() { throw new Error("bad scale"); }
    playClip(p, opt) { this.calls.push(["clip", p, opt.loop]); }
  }
  const ch = fakeCharacterApi({ cls: Odd });
  const sv = loadServer(null, { Character: ch.api });
  const a = probePlayer(1), b = probePlayer(2);
  delete a.getLook;
  runCmd(sv, a, "emoteprobe");
  runCmd(sv, b, "emoteprobe");
  assert.equal(ch.made.length, 1);
  assert.match(sv.chats.filter((c) => c.p === b).map((c) => c.text).join("\n"), /มีคนกำลังลองอยู่/);
  const text = sv.chats.filter((c) => c.p === a).map((c) => c.text).join("\n");
  assert.match(text, /2\. ย่อเหลือ 50%: ✖ สั่งแล้ว error \(setScale: bad scale\)/);
  assert.match(text, /3\. คัดลอกหน้าตาเรา: ✖ อ่านหน้าตาเราไม่ได้ \(ตัวเราไม่มี getLook\)/);
  assert.match(text, /4\. สั่งตัวลองเล่นท่ากิน: ✔ สั่งได้ \(playClip\)/);
  const clip = ch.made[0].calls.find((x) => x[0] === "clip");
  assert.match(clip[1], /HUM_STN_SIT_TavernTable_Eating_ANM/, "ใช้ท่านั่งกินไส้กรอก");
});

test("/emoteprobe: เสกไม่ได้ = บอกเหตุผลในแชท ไม่ค้างสถานะ · ไม่มี API เลยก็ตอบ · อ่านตำแหน่งไม่ได้ก็ตอบ", () => {
  const ch = fakeCharacterApi({ fail: true });
  const sv = loadServer(null, { Character: ch.api });
  const p = probePlayer(1);
  runCmd(sv, p, "emoteprobe");
  assert.match(chatText(sv), /1\. เสกตัวลอง: ✖ ไม่ได้ · Character: not allowed/);
  runCmd(sv, p, "emoteprobe");
  assert.doesNotMatch(chatText(sv), /มีคนกำลังลองอยู่/);
  const sv2 = loadServer(null);
  runCmd(sv2, probePlayer(1), "emoteprobe");
  assert.match(chatText(sv2), /เซิร์ฟไม่มี Character\.create หรือ NPC\.create/);
  const sv3 = loadServer(null, { Character: fakeCharacterApi().api });
  runCmd(sv3, fakePlayer(3), "emoteprobe");
  assert.match(chatText(sv3), /อ่านตำแหน่งตัวเราไม่ได้/);
});

test("/emoteprobe: ผลจากเครื่องผู้เล่นตอบในแชท และกรองตัวอักษรแปลก", () => {
  const sv = loadServer(null);
  const p = fakePlayer(1);
  sv.handlers.onClient["pkemote:probeRes"](p, { creators: ["Character", "Bad<b>Name"], local: ["playClip"] });
  const text = chatText(sv);
  assert.match(text, /ระบบที่มี create: Character, BadbName/);
  assert.match(text, /คำสั่งตัวเราที่เกี่ยวกับท่า\/หน้าตา: playClip/);
});

test("/emoteprobe ฝั่งผู้เล่น: ส่งรายชื่อระบบที่เสกของได้ และคำสั่งตัวเราที่เกี่ยวกับท่า กลับไปเซิร์ฟ (ไม่เสกอะไรเอง)", () => {
  let made = 0;
  const c = loadClient({ Pawn: { create() { made++; } }, Helper: { other() {} } });
  c.fire("pkemote:probe", "{}");
  const res = c.toServer.find((x) => x[0] === "pkemote:probeRes");
  assert.ok(res, "ส่งผลกลับ");
  assert.deepEqual(res[1].creators, ["Pawn"]);
  assert.deepEqual(res[1].local, ["playClip", "stopEmote"]);
  assert.equal(made, 0);
});

// ---------------------------------------------------------------------
// v1.3.4 /emoteprobe2
// ---------------------------------------------------------------------
test("/emoteprobe2 ฝั่งเซิร์ฟ: เสกตัวลองเล่นท่ากิน · ลอง setVisibleTo ทีละแบบ · บอกวิธีเรียก · ขอผลจากเครื่องผู้เล่น", () => {
  class Vis extends FakeChar {
    playClip(c, o) { this.calls.push(["clip", c, o.loop]); }
    setVisibleTo(list) { if (!Array.isArray(list)) throw new Error("need array"); if (typeof list[0] !== "number") throw new Error("need ids"); this.calls.push(["vis", list]); }
  }
  const ch = fakeCharacterApi({ cls: Vis });
  const sv = loadServer(null, { Character: ch.api });
  const p = probePlayer(1);
  runCmd(sv, p, "emoteprobe2");
  const c = ch.made[0];
  assert.ok(c.calls.some((x) => x[0] === "clip" && /TavernTable_Eating/.test(x[1])), "ตัวลองเล่นท่ากิน");
  assert.deepEqual(JSON.parse(JSON.stringify(c.calls.find((x) => x[0] === "vis"))), ["vis", [1]]);
  const text = chatText(sv);
  assert.match(text, /create\(ใส่ 3 ค่า\)/);
  assert.match(text, /คำสั่งของ Character: create, destroy/);
  assert.match(text, /setVisibleTo\(ใส่ 1 ค่า\)/);
  assert.match(text, /B\. ซ่อนตัวลองจากคนอื่น: ✔ สั่งได้แบบ setVisibleTo\(\[id ตัวเรา\]\)/);
  const req = p.sent.find((m) => m.event === "pkemote:probe2");
  assert.ok(req && /TavernTable_Eating/.test(req.data.clip) && req.data.ms === 10000);
  runCmd(sv, probePlayer(2), "emoteprobe2");
  assert.match(chatText(sv), /emoteprobe2: มีคนกำลังลองอยู่/);
  sv.timers.find((x) => x.ms === 10000).fn();
  assert.equal(ch.destroyed.length, 2, "ลบตัวลองใน 10 วิ");
});

test("/emoteprobe2 ฝั่งเซิร์ฟ: ไม่มี setVisibleTo ก็ตอบ · ผลจากเครื่องผู้เล่นตัดอักขระควบคุมและจำกัด 40 บรรทัด", () => {
  const ch = fakeCharacterApi();
  const sv = loadServer(null, { Character: ch.api });
  const p = probePlayer(1);
  runCmd(sv, p, "emoteprobe2");
  assert.match(chatText(sv), /B\. ซ่อนตัวลองจากคนอื่น: ✖ ไม่มีคำสั่ง/);
  const before = sv.chats.length;
  sv.handlers.onClient["pkemote:probe2Res"](p, { lines: ["a\u0007b", ...Array(60).fill("x")] });
  assert.equal(sv.chats.length - before, 40);
  assert.equal(sv.chats[before].text, "a b");
  sv.handlers.onClient["pkemote:probe2Res"](p, "not json");
  assert.equal(sv.chats.length - before, 40);
});

test("/emoteprobe2 ฝั่งเครื่องผู้เล่น: บอกวิธีเรียก · ลอง emotePreview ทีละแบบ · หยุดหลัง 10 วิด้วยคำสั่งของผลที่ได้", () => {
  const calls = [];
  const handle = { stop() { calls.push("stop"); } };
  const c = loadClient({
    Fx: { create() {}, play() {} },
    LocalPlayer: {
      playClip() { return true; }, stopEmote() {}, releaseAnchor() {}, getAnchor: () => null,
      getScale() { return 1; },
      emotePreview(a, b) { if (!b) throw new Error("need options"); calls.push(["preview", a, b.loop]); return handle; },
    },
  });
  c.fire("pkemote:probe2", JSON.stringify({ clip: "/Game/X.X", ms: 10000 }));
  const first = c.toServer.find((x) => x[0] === "pkemote:probe2Res")[1].lines.join("\n");
  assert.match(first, /emotePreview\(ใส่ 2 ค่า\)/);
  assert.match(first, /_ghostLookProbe: ไม่มี/);
  assert.match(first, /ระบบ Fx: create, play/);
  assert.match(first, /ลอง getScale\(\): ✔ ได้ค่า 1/);
  assert.match(first, /C\. ลอง emotePreview\(ท่า, วนซ้ำ\): ✔ ได้ค่า \{\} คำสั่ง: stop/);
  assert.deepEqual(calls, [["preview", "/Game/X.X", true]]);
  const t = c.timers.find((x) => x.ms === 10000);
  t.fn();
  assert.deepEqual(calls.slice(1), ["stop"]);
  const last = c.toServer.filter((x) => x[0] === "pkemote:probe2Res").pop()[1].lines[0];
  assert.match(last, /หยุด emotePreview หลัง 10 วิ: ผลที่ได้\.stop\(\)/);
});

test("/emoteprobe2 ฝั่งเครื่องผู้เล่น: emotePreview error ทุกแบบ = บอกในแชท ไม่ตั้งเวลาหยุด", () => {
  const c = loadClient({
    LocalPlayer: { playClip() { return true; }, stopEmote() {}, releaseAnchor() {}, getAnchor: () => null, emotePreview() { throw new Error("nope"); } },
  });
  c.fire("pkemote:probe2", JSON.stringify({ clip: "/Game/X.X" }));
  const text = c.toServer.find((x) => x[0] === "pkemote:probe2Res")[1].lines.join("\n");
  assert.match(text, /C\. ลอง emotePreview: ✖ ท่า: nope · ท่า, วนซ้ำ: nope · \{clip\}: nope/);
  assert.equal(c.timers.filter((x) => x.ms === 10000).length, 0);
});

// ---------------------------------------------------------------------
// v1.3.5 /emoteprobe3
// ---------------------------------------------------------------------
test("/emoteprobe3 ฝั่งเซิร์ฟ: ส่งท่ากินให้เครื่องผู้เล่น · บอกในแชท · กันกดรัว 15 วิ · ไม่เสกอะไรฝั่งเซิร์ฟ", () => {
  const ch = fakeCharacterApi();
  const sv = loadServer(null, { Character: ch.api });
  const p = probePlayer(1);
  runCmd(sv, p, "emoteprobe3");
  const req = p.sent.find((m) => m.event === "pkemote:probe3");
  assert.ok(req && /TavernTable_Eating/.test(req.data.clip) && req.data.ms === 10000);
  assert.match(chatText(sv), /\/emoteprobe3 \(Portkey_Emote v\d+\.\d+\.\d+\) รอบ 3/);
  runCmd(sv, p, "emoteprobe3");
  assert.match(chatText(sv), /emoteprobe3: รอ 15 วินาที/);
  assert.equal(p.sent.filter((m) => m.event === "pkemote:probe3").length, 1);
  assert.equal(ch.made.length, 0);
  runCmd(sv, probePlayer(2), "emoteprobe3");
  assert.equal(sv.chats.filter((c) => /รอ 15 วินาที/.test(c.text)).length, 1, "คนอื่นใช้ได้ไม่ต้องรอ");
});

test("/emoteprobe3 ฝั่งเครื่องผู้เล่น: โคลน → (1.5 วิ) ลองย่อ/เล่นท่าทุกแบบ → emotePreview หยุดที่แบบแรกที่แสดง → (10 วิ) ปิด", () => {
  const calls = [];
  const c = loadClient({
    LocalPlayer: {
      playClip() { return true; }, stopEmote() {}, releaseAnchor() {}, getAnchor: () => null,
      _ghostLookProbe() { calls.push(["ghost"]); return { ok: true, index: 0 }; },
      _scaleProbe(...a) { calls.push(["scale", a]); if (a.length === 2) throw new Error("bad"); return { actorScale: 1 }; },
      _poseClipProbe(...a) { calls.push(["pose", a]); return { ok: true }; },
      emotePreview(a) { calls.push(["preview", a]); if (a === null) return { visible: false }; return { visible: !!(a && a.path) }; },
    },
  });
  c.fire("pkemote:probe3", JSON.stringify({ clip: "/Game/X.X", ms: 10000 }));
  const res = () => c.toServer.filter((x) => x[0] === "pkemote:probe2Res").map((x) => x[1].lines.join("\n"));
  assert.match(res()[0], /1\. _ghostLookProbe\(\): ✔ \{"ok":true,"index":0\}/);
  assert.equal(calls.length, 1, "ยังไม่ลองต่อจนกว่าจะครบ 1.5 วิ");
  c.timers.find((x) => x.ms === 1500).fn();
  const mid = res()[1];
  assert.equal(calls.filter((x) => x[0] === "scale").length, 4, "ลองย่อครบ 4 แบบ");
  assert.match(mid, /2\. _scaleProbe\(0\.5\): ✔/);
  assert.match(mid, /2\. _scaleProbe\(0, 0\.5\): ✖ bad/);
  assert.equal(calls.filter((x) => x[0] === "pose").length, 4);
  assert.match(mid, /3\. _proxyAnimProbe: ไม่มีคำสั่ง/);
  assert.match(mid, /4\. emotePreview\(\{clip,visible\}\): ยังไม่แสดง/);
  assert.match(mid, /4\. emotePreview\(\{path\}\): ✔ แสดงอยู่/);
  assert.doesNotMatch(mid, /emotePreview\(\{anim\}\)/, "แสดงแล้วไม่ลองแบบถัดไป");
  c.timers.find((x) => x.ms === 10000).fn();
  const end = res()[2];
  assert.match(end, /5\. ปิด emotePreview\(null\)/);
  assert.match(end, /สรุป: emotePreview แสดงได้ด้วยแบบ \{path\}/);
});

test("/emoteprobe3 ฝั่งเครื่องผู้เล่น: ไม่มีคำสั่งลองเลย ก็ตอบครบไม่พัง", () => {
  const c = loadClient();
  c.fire("pkemote:probe3", JSON.stringify({ clip: "/Game/X.X" }));
  c.timers.find((x) => x.ms === 1500).fn();
  c.timers.find((x) => x.ms === 10000).fn();
  const all = c.toServer.filter((x) => x[0] === "pkemote:probe2Res").map((x) => x[1].lines.join("\n")).join("\n");
  assert.match(all, /_ghostLookProbe: ไม่มีคำสั่ง/);
  assert.match(all, /4\. emotePreview: ไม่มีคำสั่ง/);
  assert.match(all, /สรุป: emotePreview ยังไม่แสดงสักแบบ/);
});

// ---------------------------------------------------------------------
// v1.4.0 ตัวโคลนโชว์ท่าในเมนู F3
// ---------------------------------------------------------------------
const HIDE_ALL = [{ show: false }, { clip: "/Game/A.A", show: false }, { visible: false }, false, null, ""];
function cloneClient(opts = {}) {
  const calls = [];
  let shown = false;
  const lp = {
    playClip(c) { calls.push(["play", c]); shown = false; return true; },
    stopEmote() { calls.push(["stopEmote"]); shown = false; },
    releaseAnchor() {}, getAnchor: () => (opts.anchored ? { x: 0 } : null),
    emotePreview(a) {
      calls.push(["preview", JSON.parse(JSON.stringify(a))]);
      if (a && a.clip) { if (opts.noScale && "scale" in a) return { visible: false }; shown = true; return { visible: true }; }
      if (opts.canHide) { shown = false; return { visible: false }; }
      return { visible: shown };
    },
    ...(opts.extra || {}),
  };
  const c = loadClient({ LocalPlayer: lp });
  c.fire("pkemote:ui", JSON.stringify({ cats: [], favs: [], list: [
    { id: "eat20", name: "นั่งกินไส้กรอก", cat: "eat", path: "/Game/A.A", hold: true },
    { id: "eat17", name: "นั่งกินที่โต๊ะ", cat: "eat", path: "/Game/B.B", hold: false },
  ] }));
  c.web["pk:ready"]();
  return { c, calls, previews: () => calls.filter((x) => x[0] === "preview").map((x) => x[1]) };
}

test("ตัวโคลน: ชี้ชื่อท่า = เปิดตัวอย่างท่านั้น (ขอย่อ 50%) · ชี้ซ้ำไม่เรียกซ้ำ · ชี้ท่าอื่น = เปลี่ยน", () => {
  const t = cloneClient();
  t.c.web["pk:hover"](JSON.stringify({ id: "eat20" }));
  assert.deepEqual(t.previews(), [{ clip: "/Game/A.A", show: true, scale: 0.5 }]);
  t.c.web["pk:hover"](JSON.stringify({ id: "eat20" }));
  assert.equal(t.previews().length, 1);
  t.c.web["pk:hover"](JSON.stringify({ id: "eat17" }));
  assert.deepEqual(t.previews()[1], { clip: "/Game/B.B", show: true, scale: 0.5 });
  t.c.web["pk:hover"](JSON.stringify({ id: "nope" }));
  assert.equal(t.previews().length, 2, "ท่าที่ไม่มีไม่เรียก");
});

test("ตัวโคลน: เกมไม่รับค่าย่อ = เปิดแบบขนาดปกติแทน", () => {
  const t = cloneClient({ noScale: true });
  t.c.web["pk:hover"](JSON.stringify({ id: "eat20" }));
  assert.deepEqual(t.previews(), [{ clip: "/Game/A.A", show: true, scale: 0.5 }, { clip: "/Game/A.A", show: true }]);
});

test("v1.4.2 ตัวโคลน: คลิกเล่นท่า = สั่งปิดตัวโคลนทุกแบบก่อน + หยุดท่าตัวเรา 1 ครั้ง แล้วเล่นท่า · ปิดเมนูต่อไม่ต้องปิดซ้ำ", () => {
  const t = cloneClient({ canHide: true });
  t.c.web["pk:hover"](JSON.stringify({ id: "eat20" }));
  t.c.web["pk:play"](JSON.stringify({ id: "eat17" }));
  assert.deepEqual(t.previews().slice(1), HIDE_ALL, "ลองครบทุกแบบ ไม่หยุดที่แบบแรกแม้เกมตอบว่าปิดแล้ว");
  const tail = t.calls.slice(-2);
  assert.deepEqual(tail, [["stopEmote"], ["play", "/Game/B.B"]], "หยุดท่าก่อน แล้วค่อยเล่นท่าที่เลือก");
  const n = t.calls.length;
  t.c.web["pk:close"]();
  assert.equal(t.calls.length, n, "ตัวโคลนปิดไปแล้ว ไม่ต้องทำอะไรเพิ่ม");
});

test("v1.4.2 ตัวโคลน: เล่นท่าอยู่ แล้วชี้ท่าอื่นจนตัวโคลนโผล่ แล้วปิดเมนู = ปิดทุกแบบ + เริ่มท่าเดิมใหม่ (ไม่หยุดท่าเรา)", () => {
  const t = cloneClient();
  t.c.web["pk:play"](JSON.stringify({ id: "eat17" }));
  t.c.web["pk:hover"](JSON.stringify({ id: "eat20" }));
  const n = t.calls.length;
  t.c.web["pk:close"]();
  const after = t.calls.slice(n);
  assert.deepEqual(after.filter((x) => x[0] === "preview").map((x) => x[1]), HIDE_ALL);
  assert.deepEqual(after.filter((x) => x[0] !== "preview"), [["stopEmote"], ["play", "/Game/B.B"]], "เล่นท่าเดิมต่อ");
});

test("ตัวโคลน: ปิดเมนู = ลองปิดทุกแบบ + หยุดท่าตัวเรา 1 ครั้ง · ตัวถูกตรึงอยู่ = ไม่หยุด · ไม่มีตัวโคลน = ไม่ทำอะไร", () => {
  const b = cloneClient({ canHide: true });
  b.c.web["pk:hover"](JSON.stringify({ id: "eat20" }));
  b.c.web["pk:close"]();
  assert.deepEqual(b.previews().slice(1), HIDE_ALL);
  assert.equal(b.calls.filter((x) => x[0] === "stopEmote").length, 1);

  const s = cloneClient({ anchored: true });
  s.c.web["pk:hover"](JSON.stringify({ id: "eat20" }));
  s.c.web["pk:close"]();
  assert.equal(s.calls.filter((x) => x[0] === "stopEmote" || x[0] === "play").length, 0, "นั่งม้านั่งอยู่ ไม่ลุก");

  const n = cloneClient();
  n.c.web["pk:close"]();
  assert.equal(n.calls.length, 0, "ไม่มีตัวโคลน ไม่ต้องปิด");
});

test("v1.4.2 ตัวโคลน: เกมมีคำสั่งปิดแยก (เช่น hideEmotePreview) = เรียกด้วย · คำสั่งชื่ออื่นไม่เรียก", () => {
  const hits = [];
  const t = cloneClient({ extra: { hideEmotePreview() { hits.push("hide"); }, previewSomething() { hits.push("bad"); }, stopEmotePreview() { hits.push("stop"); } } });
  t.c.web["pk:hover"](JSON.stringify({ id: "eat20" }));
  t.c.web["pk:close"]();
  assert.deepEqual(hits, ["hide", "stop"]);
});

test("v1.4.2 /emotepvoff ในเครื่อง: ปิดแม้ไม่รู้ว่ามีตัวโคลน · ตอบผลกลับไปขึ้นแชท", () => {
  const t = cloneClient();
  t.c.fire("pkemote:pvoff", "{}");
  assert.equal(t.previews().length, 6);
  const res = t.c.toServer.filter((x) => x[0] === "pkemote:probe2Res").pop()[1].lines.join("\n");
  assert.match(res, /emotePreview\(\{show:false\}\): visible=false/);
  assert.match(res, /หยุดท่าตัวเรา 1 ครั้ง/);
});

test("v1.4.2 /emoteprobe4 ในเครื่อง: เปิดตัวโคลนก่อนแต่ละแบบ · ลองแบบละ 4 วิ · จบแล้วปิดตัวโคลนและบอกให้ตอบเลขแบบ", () => {
  const t = cloneClient();
  t.c.fire("pkemote:probe4", JSON.stringify({ clip: "/Game/A.A" }));
  const steps = t.c.timers.filter((x) => x.ms % 4000 === 2000);
  assert.equal(steps.length, 8, "6 แบบ emotePreview + หยุดท่า + เล่นแล้วหยุด");
  for (const tm of [...t.c.timers].sort((a, b) => a.ms - b.ms)) tm.fn();
  const res = t.c.toServer.filter((x) => x[0] === "pkemote:probe2Res").map((x) => x[1].lines.join("\n")).join("\n");
  assert.match(res, /ลองปิดตัวโคลน 8 แบบ แบบละ 4 วิ/);
  assert.match(res, /แบบที่ 1: emotePreview\(\{show:false\}\)/);
  assert.match(res, /แบบที่ 8: เล่นท่าตัวเราแล้วหยุด/);
  assert.match(res, /emoteprobe4 จบแล้ว/);
  const shows = t.previews().filter((a) => a && a.show === true);
  assert.equal(shows.length, 8, "เปิดตัวโคลนใหม่ก่อนลองทุกแบบ");

  const s = cloneClient({ anchored: true });
  s.c.fire("pkemote:probe4", JSON.stringify({ clip: "/Game/A.A" }));
  assert.equal(s.c.timers.filter((x) => x.ms % 4000 === 2000).length, 6, "ตัวถูกตรึงอยู่ ไม่ลองแบบหยุดท่า");
});

test("ตัวโคลน: ปุ่ม 👁 ปิด = เก็บตัวโคลน และชี้ชื่อท่าไม่เปิดอีก · เปิดใหม่ = ใช้ได้", () => {
  const t = cloneClient({ canHide: true });
  t.c.web["pk:hover"](JSON.stringify({ id: "eat20" }));
  t.c.web["pk:previewMode"](JSON.stringify({ on: false }));
  assert.deepEqual(t.previews().slice(1), HIDE_ALL);
  t.c.web["pk:hover"](JSON.stringify({ id: "eat17" }));
  assert.equal(t.previews().length, 7);
  t.c.web["pk:previewMode"](JSON.stringify({ on: true }));
  t.c.web["pk:hover"](JSON.stringify({ id: "eat17" }));
  assert.equal(t.previews().length, 8);
});

test("ตัวโคลน: เกมไม่มี emotePreview = ชี้ชื่อท่าไม่พัง", () => {
  const c = loadClient();
  c.fire("pkemote:ui", JSON.stringify({ cats: [], favs: [], list: [{ id: "a", name: "ก", cat: "eat", path: "/Game/A.A" }] }));
  c.web["pk:ready"]();
  c.web["pk:hover"](JSON.stringify({ id: "a" }));
  c.web["pk:close"]();
});

// หน้าเมนู (ui/menu.js) ในหน้าเว็บจำลอง: ชี้ค้าง 0.25 วิ = ขอตัวอย่าง · ปุ่ม 👁 เปิด/ปิด จำไว้
function loadMenuUi(stored) {
  const sent = [], timers = [], docH = {}, winH = {};
  const el = (id) => ({ id, textContent: "", innerHTML: "", value: "", scrollTop: 0, dataset: {}, classList: { on: false, toggle(c, v) { this.on = !!v; } }, addEventListener() {} });
  const els = {};
  const store = { ...(stored || {}) };
  const ctx = {
    console, JSON,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].fn = null; },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    document: { getElementById: (id) => (els[id] ||= el(id)), addEventListener: (n, f) => { docH[n] = f; } },
    window: { addEventListener: (n, f) => { (winH[n] ||= []).push(f); } },
    callEvent: (n, p) => sent.push([n, p == null ? null : JSON.parse(p)]),
  };
  vm.createContext(ctx);
  for (const f of ["common.js", "icons.js", "menu.js"]) vm.runInContext(fs.readFileSync(path.join(RES_SRC, "ui", f), "utf8"), ctx, { filename: f });
  const rowEv = (id) => ({ target: { id: "", closest: (sel) => (sel === ".row[data-id]" ? { dataset: { id } } : null) } });
  const pvEv = { target: { id: "", tagName: "path", closest: (sel) => (sel === "#pv" ? { id: "pv" } : null) } };   // คลิกโดนไอคอนในปุ่ม
  const fire = (n, d) => { for (const f of winH[n] || []) f({ detail: JSON.stringify(d) }); };
  return { sent, timers, docH, els, store, rowEv, pvEv, fire };
}

test("หน้าเมนู: ชี้ค้าง 0.25 วิ = ขอตัวอย่าง · ชี้ผ่านเร็ว ๆ ไม่ขอ · คลิกแล้วชี้แถวเดิมไม่ขอซ้ำ", () => {
  const u = loadMenuUi();
  assert.deepEqual(u.sent.filter((x) => x[0] === "pk:previewMode").pop(), ["pk:previewMode", { on: true }]);
  assert.match(u.els.pv.innerHTML, /<svg[\s\S]*ตัวอย่าง: เปิด$/);
  u.docH.mouseover(u.rowEv("a"));
  u.docH.mouseover(u.rowEv("b"));
  const live = u.timers.filter((t) => t.fn && t.ms === 250);
  assert.equal(live.length, 1, "ชี้ผ่าน a เร็ว ๆ ยกเลิกไป");
  live[0].fn();
  assert.deepEqual(u.sent.filter((x) => x[0] === "pk:hover"), [["pk:hover", { id: "b" }]]);
  u.docH.click(u.rowEv("b"));
  assert.deepEqual(u.sent.pop(), ["pk:play", { id: "b" }]);
  const before = u.timers.length;
  u.docH.mouseover(u.rowEv("b"));
  assert.equal(u.timers.length, before, "แถวที่เพิ่งคลิกไม่โชว์ตัวโคลนซ้ำ");
  u.docH.mouseover(u.rowEv("a"));
  assert.equal(u.timers.length, before + 1, "ชี้แถวอื่นได้ตามปกติ");
});

test("หน้าเมนู: ปุ่ม 👁 ปิด = บอก client และจำไว้ · เปิดเมนูใหม่ยังปิดอยู่ และชี้ชื่อท่าไม่ขอตัวอย่าง", () => {
  const u = loadMenuUi();
  u.docH.click(u.pvEv);
  assert.deepEqual(u.sent.pop(), ["pk:previewMode", { on: false }]);
  assert.equal(u.store["pkemote.preview"], "0");
  assert.match(u.els.pv.innerHTML, /<svg[\s\S]*ตัวอย่าง: ปิด$/);
  const v = loadMenuUi(u.store);
  assert.deepEqual(v.sent.filter((x) => x[0] === "pk:previewMode").pop(), ["pk:previewMode", { on: false }]);
  v.docH.mouseover(v.rowEv("a"));
  assert.equal(v.timers.filter((t) => t.fn && t.ms === 250).length, 0);
});

test("v1.4.1 โหมดกลางคืน: ทุกหมวดของเซิร์ฟมีไอคอนเส้นทอง · หมวดแปลกใช้อีโมจิเดิม · ไม่เหลือสีฟ้าเดิม · ฟอนต์ Pridi อยู่ในตัว", () => {
  const ui = (f) => fs.readFileSync(path.join(RES_SRC, "ui", f), "utf8");
  const ctx = {}; vm.createContext(ctx); vm.runInContext(ui("icons.js") + ";this.I = PKICON;", ctx);
  const src = fs.readFileSync(path.join(RES_SRC, "server", "main.js"), "utf8");
  const ids = [...src.match(/const CATS = \[([\s\S]*?)\];/)[1].matchAll(/\["(\w+)"/g)].map((m) => m[1]);
  assert.ok(ids.length >= 10);
  for (const id of [...ids, "search", "eye", "eyeOff"]) assert.match(ctx.I[id] || "", /^<svg [^>]*stroke="currentColor"/, "ไอคอน " + id);
  assert.ok(/class="si"/.test(ui("menu.html")) && /icons\.js[\s\S]*menu\.js/.test(ui("menu.html")), "โหลด icons.js ก่อน menu.js");
  for (const f of ["theme.css", "menu.css", "hint.html"]) assert.doesNotMatch(ui(f), /cyan|95, 212, 232|#5fd4e8|#0c1a26/, f + " ยังมีสีเดิม");
  assert.match(ui("theme.css"), /^@import url\("pridi\.css"\);/);
  assert.match(ui("pridi.css"), /font-family: 'Pridi'[\s\S]*url\(data:font\/woff2;base64,/);
});

test("v1.4.1 แท็บหมวด: ใช้ไอคอนเส้นทอง · หมวดที่ไม่มีไอคอนใช้อีโมจิ (กันชื่อแปลกอย่าง __proto__)", () => {
  const u = loadMenuUi();
  u.fire("pk:data", { cats: [{ id: "eat", icon: "🍎", label: "กิน" }, { id: "__proto__", icon: "🧪", label: "ลอง" }, { id: "emote", icon: "😊", label: "อารมณ์" }], list: [], favs: [] });
  const html = u.els.tabs.innerHTML;
  assert.match(html, /data-tab="eat"[^>]*><b><svg/);
  assert.match(html, /data-tab="__proto__"[^>]*><b>🧪<\/b>/);
  assert.doesNotMatch(html, /🍎|😊/);
});

test("v1.4.2 ฝั่งเซิร์ฟ: /emotepvoff ส่งให้เครื่องผู้เล่น · /emoteprobe4 ส่งท่ากิน และกันกดรัว 1 นาที", () => {
  const sv = loadServer();
  const p = probePlayer(7);
  runCmd(sv, p, "emotepvoff");
  assert.ok(p.sent.some((m) => m.event === "pkemote:pvoff"));
  runCmd(sv, p, "emoteprobe4");
  runCmd(sv, p, "emoteprobe4");
  const pr = p.sent.filter((m) => m.event === "pkemote:probe4");
  assert.equal(pr.length, 1);
  assert.match(pr[0].data.clip, /^\/Game\//);
  assert.match(sv.chats.map((c) => c.text).join("\n"), /รอ 1 นาที/);
});

// v1.5.1 เล่นท่าจากเมนู = เดินไม่ได้
function walkClient(opts = {}) {
  const calls = [];
  const held = new Set(opts.held || []);
  let pin = null;
  const lp = {
    playClip(c) { calls.push(["play", c]); return true; }, stopEmote() { calls.push(["stopEmote"]); },
    stopPlayerInput() { calls.push(["lock"]); }, restorePlayerInput() { calls.push(["unlock"]); },
    getPosition: () => ({ x: 0, y: 0, z: 100 }), anchor(a) { pin = a; return true; }, getAnchor: () => pin, releaseAnchor() { pin = null; },
  };
  const c = loadClient({ LocalPlayer: lp, Key: { bind: (k, h) => { c0.keys[k] = h; }, unbind() {}, isDown: (k) => held.has(k) }, World: { lineTrace: () => null } });
  const c0 = c;
  c.fire("pkemote:me", JSON.stringify({ keys: { menu: "f3", stop: "x", place: "g" }, placeMaxCm: 200 }));
  c.fire("pkemote:ui", JSON.stringify({ cats: [], favs: [], list: [
    { id: "eat20", name: "นั่งกินไส้กรอก", cat: "eat", path: "/Game/A.A", hold: true },
    { id: "eat17", name: "นั่งกินที่โต๊ะ", cat: "eat", path: "/Game/B.B", hold: false },
  ] }));
  c.web["pk:ready"]();
  const locks = () => calls.filter((x) => x[0] === "lock" || x[0] === "unlock").map((x) => x[0]);
  return { c, calls, locks, held };
}

test("v1.5.1 เล่นท่า = ปิดการเดินทันที · เปลี่ยนท่าไม่ปลด · กด X = เลิกท่าและเดินได้", () => {
  const t = walkClient();
  assert.deepEqual(t.locks(), []);
  t.c.web["pk:play"](JSON.stringify({ id: "eat17" }));
  assert.deepEqual(t.locks(), ["lock"]);
  t.c.web["pk:play"](JSON.stringify({ id: "eat20" }));
  assert.deepEqual(t.locks(), ["lock"], "เปลี่ยนท่าไม่ปลดล็อก");
  t.c.web["pk:close"]();
  t.c.keys.x();
  assert.deepEqual(t.locks(), ["lock", "unlock"]);
  assert.ok(t.calls.some((x) => x[0] === "stopEmote"));
});

test("v1.5.1 กด WASD / Space ระหว่างเล่นท่า = ท่าไม่หลุด (เดิมหยุดท่าเอง) · ไม่มีตัวจับปุ่มเดินเหลืออยู่", () => {
  const t = walkClient({ held: ["w", "a", "s", "d", "space"] });
  t.c.web["pk:play"](JSON.stringify({ id: "eat17" }));
  const before = t.calls.length;
  for (const iv of t.c.intervals) if (iv.ms !== 1000) iv.fn();
  assert.equal(t.calls.slice(before).filter((x) => x[0] === "stopEmote" || x[0] === "unlock").length, 0);
  assert.doesNotMatch(fs.readFileSync(path.join(RES_SRC, "client", "main.js"), "utf8"), /down\("w"\) \|\| down\("a"\)/);
});

test("v1.5.1 ระบบอื่นเปิดปุ่มคืนระหว่างเล่นท่า = ปิดซ้ำทุก 1 วิ · ไม่ได้เล่นท่า = ไม่ยุ่ง", () => {
  const t = walkClient();
  const relock = t.c.intervals.find((x) => x.ms === 1000);
  assert.ok(relock);
  relock.fn();
  assert.deepEqual(t.locks(), [], "ไม่ได้เล่นท่า ไม่ปิดปุ่ม");
  t.c.web["pk:play"](JSON.stringify({ id: "eat17" }));
  relock.fn();
  assert.deepEqual(t.locks(), ["lock", "lock"]);
});

test("v1.5.1 ปิดการเดินแล้วปลดเมื่อ: ตาย · ระบบอื่นเล่นท่าทับ (นั่งด้วย E) · แอดมินกดลองท่า", () => {
  const a = walkClient();
  a.c.web["pk:play"](JSON.stringify({ id: "eat20" }));
  a.c.fire("pkemote:died", "{}");
  assert.deepEqual(a.locks(), ["lock", "unlock"]);
  assert.ok(a.c.toServer.some((x) => x[0] === "pkemote:unhold"), "ตายแล้วเก็บของในมือ");

  const b = walkClient();
  b.c.web["pk:play"](JSON.stringify({ id: "eat17" }));
  b.c.fire("portkey:clipStart", JSON.stringify({ by: "Portkey_Props" }));
  assert.deepEqual(b.locks(), ["lock", "unlock"]);

  const c = walkClient();
  c.c.web["pk:play"](JSON.stringify({ id: "eat17" }));
  c.c.fire("pkemote:preview", JSON.stringify({ clip: "/Game/C.C", seconds: 3 }));
  assert.deepEqual(c.locks(), ["lock", "unlock"]);
});

test("v1.5.1 โหมดปรับตำแหน่ง (G): ระหว่างปรับปิดปุ่มไว้ · ยืนยันแล้วยังเดินไม่ได้ (ยังเล่นท่าอยู่) · X = เดินได้", () => {
  const t = walkClient();
  t.c.web["pk:play"](JSON.stringify({ id: "eat17" }));
  t.c.web["pk:close"]();
  t.c.keys.g();
  t.c.keys.g();
  assert.deepEqual(t.locks(), ["lock"], "ไม่ปลดล็อกตอนจบโหมดปรับตำแหน่ง");
  t.c.keys.x();
  assert.deepEqual(t.locks(), ["lock", "unlock"]);
});

test("v1.5.1 /emote: เครื่องตอบในแชทว่าปิดการเดินอยู่ไหม · ฝั่งเซิร์ฟถามเครื่อง และบอกเครื่องตอนตาย", () => {
  const t = walkClient();
  const ans = () => t.c.toServer.filter((x) => x[0] === "pkemote:probe2Res").pop()[1].lines[0];
  t.c.fire("pkemote:status", "{}");
  assert.match(ans(), /การเดิน: ปกติ/);
  t.c.web["pk:play"](JSON.stringify({ id: "eat20" }));
  t.c.fire("pkemote:status", "{}");
  assert.match(ans(), /การเดิน: ปิดอยู่ \(กำลังเล่นท่า นั่งกินไส้กรอก\) · กด X เพื่อเลิกท่า/);

  const sv = loadServer();
  const p = probePlayer(9);
  runCmd(sv, p, "emote");
  assert.ok(p.sent.some((m) => m.event === "pkemote:status"));
  for (const fn of sv.handlers.on["playerDied"] || []) fn(p);
  assert.ok(p.sent.some((m) => m.event === "pkemote:died"));
});

// v1.5.2 เลิกท่าหลังกด G = เด้งออก ไม่ค้างในเฟอร์นิเจอร์
function popClient(opts = {}) {
  const calls = [];
  let pos = { x: 1000, y: 2000, z: 190 }, pin = null;
  const lp = {
    playClip(c) { calls.push(["play", c]); return true; }, stopEmote() { calls.push(["stopEmote"]); },
    stopPlayerInput() {}, restorePlayerInput() {},
    getPosition: () => ({ ...pos }), getRotation: () => ({ yaw: opts.yaw || 0 }),
    anchor(a) { pin = a; if ("x" in a) pos = { x: a.x, y: a.y, z: a.z + 95 }; return true; }, getAnchor: () => pin,
    releaseAnchor() { calls.push(["release"]); pin = null; },
    clearVelocity() { calls.push(["clearVel"]); },
    setPosition(x, y, z) { calls.push(["setPos", Math.round(x), Math.round(y), Math.round(z)]); pos = { x, y, z }; },
  };
  const keys = {};
  const c = loadClient({ LocalPlayer: lp, Key: { bind: (k, h) => { keys[k] = h; }, unbind() {}, isDown: () => false },
    World: { lineTrace: (a) => ({ location: { x: a.x, y: a.y, z: 100 } }) } });
  c.fire("pkemote:me", JSON.stringify({ keys: { menu: "f3", stop: "x", place: "g" }, placeMaxCm: opts.maxCm || 500 }));
  c.fire("pkemote:ui", JSON.stringify({ cats: [], favs: [], list: [{ id: "sit1", name: "นั่ง", cat: "sit", path: "/Game/S.S" }] }));
  c.web["pk:ready"]();
  c.web["pk:play"](JSON.stringify({ id: "sit1" }));
  c.web["pk:close"]();
  return { c, calls, keys, move: (p) => { pos = { ...pos, ...p }; }, setPin: (v) => { pin = v; } };
}

test("v1.5.2 กด G ปรับตำแหน่ง แล้วกด X = ปล่อยตัวแล้วเด้งกลับจุดที่ยืนก่อนกด G", () => {
  const t = popClient();
  t.keys.g();                        // เริ่มปรับ: ตรึงตัวที่พื้น (จำจุดยืน 1000,2000,190)
  t.keys.g();                        // ยืนยัน (ตัวค้างอยู่ในโซฟา)
  t.move({ x: 1150, y: 2050, z: 150 });
  t.keys.x();
  const i = t.calls.findIndex((x) => x[0] === "release");
  assert.ok(i >= 0);
  assert.deepEqual(t.calls.slice(i + 1).find((x) => x[0] === "setPos"), ["setPos", 1000, 2000, 190]);
  assert.ok(t.calls.slice(i + 1).some((x) => x[0] === "clearVel"));
});

test("v1.5.2 จุดเดิมไกลเกินระยะ G + 1 ม. = เด้งไปข้างหน้า 1 เมตรตามทิศที่หัน แล้ววางบนพื้น", () => {
  const t = popClient({ yaw: 90, maxCm: 200 });
  t.keys.g(); t.keys.g();
  t.move({ x: 1000, y: 2400, z: 150 });   // ห่างจุดเดิม 4 ม. (เกิน 2 + 1 ม.)
  t.keys.x();
  assert.deepEqual(t.calls.filter((x) => x[0] === "setPos").pop(), ["setPos", 1000, 2500, 195]);
});

test("v1.5.2 ไม่เด้ง: เล่นท่าธรรมดา (ไม่ได้กด G) · ตาย · นั่งด้วย E ของระบบอื่น · ตำแหน่งหลุดเอง", () => {
  const a = popClient();
  a.keys.x();
  assert.equal(a.calls.filter((x) => x[0] === "setPos").length, 0, "ไม่ได้กด G ไม่เด้ง");

  const b = popClient();
  b.keys.g(); b.keys.g();
  b.c.fire("pkemote:died", "{}");
  assert.equal(b.calls.filter((x) => x[0] === "setPos").length, 0, "ตายไม่เด้ง");
  assert.ok(b.calls.some((x) => x[0] === "release"));

  const d = popClient();
  d.keys.g(); d.keys.g();
  d.c.fire("portkey:clipStart", JSON.stringify({ by: "Portkey_Props" }));
  d.keys.x();
  assert.equal(d.calls.filter((x) => x[0] === "setPos").length, 0, "ระบบนั่งพาตัวไปเอง ไม่เด้ง");

  const e = popClient();
  e.keys.g(); e.keys.g();
  e.setPin(null);
  e.c.fire("anchorReleased");
  assert.equal(e.calls.filter((x) => x[0] === "setPos").length, 0);
});

test("v1.5.2 ระยะ G ค่าเริ่ม 5 เมตร · เซิร์ฟที่บันทึก 2 ไว้เปลี่ยนเป็น 5 ครั้งเดียว · ค่าอื่นคงเดิม", () => {
  const meOf = (sv) => { const p = fakePlayer(1); sv.handlers.onClient["pkemote:hello"](p); return p.sent.find((m) => m.event === "pkemote:me").data; };
  assert.equal(meOf(loadServer(null)).placeMaxCm, 500);
  assert.equal(meOf(loadServer(null, null, { "settings.json": { keys: { menu: "f3", stop: "x", place: "g" }, placeMaxM: 2 } })).placeMaxCm, 500);
  assert.equal(meOf(loadServer(null, null, { "settings.json": { keys: { menu: "f3", stop: "x", place: "g" }, placeMaxM: 3 } })).placeMaxCm, 300);
  assert.equal(meOf(loadServer(null, null, { "settings.json": { keys: { menu: "f3", stop: "x", place: "g" }, placeMaxM: 2, placeMaxV2: true } })).placeMaxCm, 200, "ตั้ง 2 เองหลังอัปแล้ว = ใช้ 2");
});

test("v1.5.3 บอกเซิร์ฟว่ากำลังเล่นท่าไหน (เฉพาะตอนเปลี่ยน) · api.playing ตอบหมวด · ท่าที่ไม่มีจริง / ออกเกม = ไม่ได้เล่น", () => {
  const c = loadClient();
  c.fire("pkemote:ui", JSON.stringify({ cats: [], favs: [], list: [{ id: "d1", name: "เต้น", cat: "dance", path: "/Game/D.D" }] }));
  c.web["pk:ready"](); c.web["pk:play"](JSON.stringify({ id: "d1" })); c.web["pk:play"](JSON.stringify({ id: "d1" })); c.web["pk:stop"](); c.web["pk:stop"]();
  assert.deepEqual(c.now, [["pkemote:now", { id: "d1" }], ["pkemote:now", { id: "" }]]);
  let api = null; const sv = loadServer(null, { Exports: { get: () => null, register: (n, a) => { api = a; } } }), p = fakePlayer(1);
  const dance = menuOf(sv, p).list.find((x) => x.cat === "dance").id, say = (id) => sv.handlers.onClient["pkemote:now"](p, { id });
  assert.equal(api.playing(p), null); say(dance); assert.equal(api.playing(p).cat, "dance"); say("nope"); assert.equal(api.playing(p), null);
  say(dance); (sv.handlers.on || sv.handlers).playerDisconnect.forEach((f) => f(p)); assert.equal(api.playing(p), null);
});

// ---------------------------------------------------------------------
// v1.6.0 ชี้มือ (กด B ค้าง)
// ---------------------------------------------------------------------
const POINT = "/Game/Animation/Human/Stations/Standing/AD_STN_STAND_Clean_Shelves_Loop_ANM.AD_STN_STAND_Clean_Shelves_Loop_ANM";
function pointClient(opts = {}) {
  const calls = [], held = new Set(), st = { pos: { x: 0, y: 0, z: 0 }, cam: 90, pin: null, broom: false, key: opts.key === undefined ? "b" : opts.key, play: true };
  const defs = [], binds = {}, stopped = new Set();
  const extra = {
    clearInterval: (id) => stopped.add(id),
    Key: { bind: (k, a, b) => { binds[k] = b || a; }, unbind() {}, isDown: (k) => held.has(k) },
    Broom: { isMounted: () => st.broom },
    Camera: { capture: () => ({ rotation: { yaw: st.cam } }) },
    LocalPlayer: {
      playClip(c, o) { if (opts.noRate && o.rate) throw new RangeError("rate"); if (!st.play) return false; calls.push(["play", c, o.rate]); return true; },
      stopEmote() { calls.push(["stop"]); }, setRotation(y) { calls.push(["turn", y]); return true; },
      getPosition: () => ({ ...st.pos }), getAnchor: () => st.pin, stopPlayerInput() {}, restorePlayerInput() {},
    },
  };
  if (!opts.noKeybinds) extra.Keybinds = { define: (id, o) => defs.push([id, o]), getKey: () => st.key };
  if (opts.me) Object.defineProperties(extra.LocalPlayer, Object.getOwnPropertyDescriptors(opts.me));
  Object.assign(extra, opts.extra || {});
  const c = loadClient(extra);
  const press = () => { if (st.key) held.add(st.key); if (opts.noKeybinds) binds.b("b", "down"); else c.fire("keybindPressed", "point"); };
  const release = () => { held.delete(st.key); if (opts.noKeybinds) binds.b("b", "up"); else c.fire("keybindReleased", "point"); };
  const tick = (n = 1) => { for (let i = 0; i < n; i++) c.intervals.forEach((t, j) => { if (t.ms === 100 && !stopped.has(j + 1)) t.fn(); }); };
  const live = () => c.intervals.filter((t, j) => t.ms === 100 && !stopped.has(j + 1)).length;
  const names = () => calls.map((x) => x[0]);
  const check = () => { c.toServer.length = 0; c.fire("pkemote:pointcheck"); return c.toServer.pop()[1].lines.join("\n"); };
  return { c, st, held, defs, binds, calls, names, press, release, tick, live, check };
}

test("v1.6.0 ท่าชี้มีจริงในรายชื่อท่าของเกม · ปุ่มเริ่มต้น B เปลี่ยนได้ในหน้า Controls · ข้อความไม่เกิน 64 ไบต์", () => {
  assert.ok(fs.readFileSync(path.join(RES_SRC, "gamedata", "anims.tsv"), "utf8").includes("\t" + POINT));
  const [id, o] = pointClient().defs[0];
  assert.equal(id, "point"); assert.equal(o.key, "b");
  assert.ok(Buffer.byteLength(o.label) <= 64 && Buffer.byteLength(o.category) <= 64);
});

test("v1.6.0 กดค้าง = หันตามกล้องแล้วยกมือช้าๆ · ปล่อย = เอามือลง ไม่มีตัวจับเวลาค้าง", () => {
  const t = pointClient();
  t.press();
  assert.deepEqual(t.calls, [["turn", 90], ["play", POINT, 0.15]]);
  t.tick(20);
  assert.equal(t.calls.length, 2, "ยืนนิ่ง กล้องไม่หัน = ไม่เล่นซ้ำ");
  t.release();
  assert.deepEqual(t.names(), ["turn", "play", "stop"]);
  assert.equal(t.live(), 0);
});

test("v1.6.0 เดิน = มือลงครั้งเดียว · หยุดเดินแล้วยังกดค้าง = ยกใหม่ · เดินด้วยจอย (ดูจากตำแหน่ง) ก็ลง", () => {
  const t = pointClient();
  t.press(); t.held.add("w"); t.tick(5);
  assert.deepEqual(t.names(), ["turn", "play", "stop"]);
  t.held.delete("w"); t.tick(2);
  assert.equal(t.names().filter((x) => x === "play").length, 1, "ยังไม่ยกทันที");
  t.tick(1);
  assert.equal(t.names().filter((x) => x === "play").length, 2);
  t.st.pos.x += 15; t.tick(1);
  assert.equal(t.names().pop(), "stop");
});

test("v1.6.0 กดตอนเดินอยู่ = รอหยุดก่อนค่อยยก", () => {
  const t = pointClient();
  t.held.add("w"); t.press(); t.tick(3);
  assert.deepEqual(t.names(), []);
  t.held.delete("w"); t.tick(3);
  assert.deepEqual(t.names(), ["turn", "play"]);
});

test("v1.6.1 หมุนกล้องระหว่างชี้ = ตัวไม่หันตาม ท่าไม่เริ่มใหม่ · ปล่อยแล้วกดใหม่ = ชี้ทางใหม่", () => {
  const t = pointClient();
  t.press(); t.st.cam = -100; t.tick(10);
  assert.equal(t.calls.length, 2);
  t.release(); t.press();
  assert.deepEqual(t.calls.slice(3), [["turn", -100], ["play", POINT, 0.15]]);
});

test("v1.6.0 ชี้ไม่ได้ตอน: ขี่ไม้กวาด นั่ง เปิดเมนูแอดมิน เล่นท่า F3 · /pointcheck บอกเหตุผล", () => {
  const t = pointClient();
  const no = (re) => { t.calls.length = 0; t.press(); assert.deepEqual(t.names(), []); assert.match(t.check(), re); t.release(); assert.deepEqual(t.names(), []); };
  t.st.broom = true; no(/ขี่พาหนะ/); t.st.broom = false;
  t.st.pin = { x: 1 }; no(/นั่งอยู่/); t.st.pin = null;
  t.c.fire("portkey:adminOpen", true); no(/เมนูแอดมิน/); t.c.fire("portkey:adminOpen", false);
  t.c.fire("pkemote:ui", JSON.stringify({ cats: [], favs: [], list: [{ id: "d1", name: "เต้น", cat: "dance", path: "/Game/D.D" }] }));
  t.c.web["pk:ready"](); no(/เมนูท่าทาง/);
  t.c.web["pk:play"](JSON.stringify({ id: "d1" })); t.c.web["pk:close"](); no(/F3/);
  t.c.web["pk:stop"]();
  assert.match(t.check(), /✔ ชี้ได้/);
});

test("v1.6.0 ขึ้นไม้กวาดระหว่างชี้ = เลิก · ปุ่มปล่อยไม่ถูกแจ้ง (เปิดแชททับ) = เลิกเอง", () => {
  const a = pointClient(); a.press(); a.st.broom = true; a.tick(1);
  assert.equal(a.names().pop(), "stop"); assert.equal(a.live(), 0);
  const b = pointClient(); b.press(); b.held.delete("b"); b.tick(1);
  assert.equal(b.names().pop(), "stop"); assert.equal(b.live(), 0);
});

test("v1.6.0 ระบบอื่นเล่นท่าทับ / ตาย = เลิกชี้ แต่ไม่ไปหยุดท่าของเขา แม้ปล่อยปุ่มทีหลัง", () => {
  for (const go of [(t) => t.c.fire("portkey:clipStart", JSON.stringify({ by: "Portkey_Props" })), (t) => t.c.fire("pkemote:died")]) {
    const t = pointClient(); t.press(); go(t); t.tick(5); t.release();
    assert.ok(!t.names().includes("stop")); assert.equal(t.live(), 0);
  }
});

test("v1.6.0 เกมไม่ยอมเล่นท่า = ไม่ค้าง · ไม่รับ rate = เล่นความเร็วปกติ · ไม่มี Keybinds = ใช้ปุ่ม B ตรงๆ · ผู้เล่นลบปุ่มออกไม่พัง", () => {
  const a = pointClient(); a.st.play = false; a.press();
  assert.equal(a.live(), 0); assert.match(a.check(), /ไม่ยอมเล่นท่าชี้/);
  const b = pointClient({ noRate: true }); b.press();
  assert.deepEqual(b.calls.pop(), ["play", POINT, undefined]);
  const c = pointClient({ noKeybinds: true }); c.press(); c.tick(2); c.release();
  assert.deepEqual(c.names(), ["turn", "play", "stop"]);
  const d = pointClient({ key: null }); assert.match(d.check(), /ยังไม่ได้ตั้งปุ่ม/);
});

test("v1.6.0 /pointcheck: เซิร์ฟตอบเวอร์ชันและถามเครื่องผู้เล่น", () => {
  const sv = loadServer(null), p = fakePlayer(1);
  sv.handlers.on["chatCommand"].forEach((fn) => fn(p, "/pointcheck", "pointcheck"));
  assert.match(sv.chats[0].text, new RegExp("Portkey_Emote v" + JSON.parse(fs.readFileSync(path.join(RES_SRC, "package.json"), "utf8")).version.replace(/\./g, "\\.")));
  assert.ok(p.sent.some((m) => m.event === "pkemote:pointcheck"));
});

// ---------------------------------------------------------------------
// v1.7.0 /posebook · /pointspeed · /pointprobe
// ---------------------------------------------------------------------
const linesOf = (t) => t.c.toServer.filter((x) => x[0] === "pkemote:probe2Res").flatMap((x) => x[1].lines).join("\n");

// เกมจำลอง: นาฬิกาเดินเอง · แต่ละท่ามีท่ามือภาพแรก / ภาพสุดท้าย
const DOWN = { r: [20, 0, 90], l: [-20, 0, 90] }, AIM = { r: [0, 60, 148], l: [-20, 0, 90] }, CROSS = { r: [60, 5, 148], l: [-60, 5, 148] }, SUNK = { r: [0, 60, -2], l: [0, 0, 0], head: 5 };
function scanClient(clips, game = {}) {
  let now = 0, seq = 0, clip = null;
  const q = [], plays = [];
  const body = () => {
    if (!clip) return DOWN;
    const c = clips[clip.path] || {}, len = c.len || 5, pos = ((now - clip.t0) / 1000) * clip.rate;
    if (pos < 0.2) return c.first || DOWN;
    if (pos >= len) return c.last || DOWN;
    if (c.still) return c.first;
    return { r: [20 + pos, 0, 90 + pos], l: [-20, 0, 90] };
  };
  const t = pointClient({ extra: {
    setTimeout: (fn, ms) => { q.push({ id: ++seq, at: now + ms, fn }); return seq; },
    clearTimeout: (id) => { const i = q.findIndex((x) => x.id === id); if (i >= 0) q.splice(i, 1); },
  }, me: {
    getRotation: () => ({ yaw: 90 }),
    ...(game.probe ? { _poseClipProbe: game.probe } : {}),
    playClip(c, o) { if ((clips[c] || {}).bad) throw new Error("no"); plays.push([c, o.rate]); clip = { path: c, t0: now, rate: o.rate }; return true; },
    stopEmote() { clip = null; t.calls.push(["stop"]); },
    getBonePosition(n) {
      if (game.noBones) return null;
      const b = body(), v = (a) => ({ x: a[0], y: a[1], z: a[2] });
      if (n === "head") return { x: 0, y: 0, z: b.head || 170 };
      if (n === "SKT_RightHandSocket") return v(b.r);
      if (n === "SKT_LeftHandSocket") return v(b.l);
      if (game.fingers && n === "index_03_r") return v([b.r[0], b.r[1] + (b === AIM ? 9 : 4), b.r[2]]);
      if (game.fingers && n === "middle_03_r") return v([b.r[0], b.r[1] + 4, b.r[2]]);
      return null;
    },
  } });
  const run = (ms) => { const end = now + ms; for (;;) { q.sort((a, b) => a.at - b.at || a.id - b.id); if (!q.length || q[0].at > end) break; const j = q.shift(); now = j.at; j.fn(); } now = end; };
  const scan = (d) => t.c.fire("pkemote:pose", JSON.stringify(d));
  const sent = (n) => t.c.toServer.filter((x) => x[0] === "pkemote:" + n).map((x) => x[1]);
  return { ...t, run, scan, sent, plays, playing: () => !!clip, waiting: () => q.length };
}
const CLIPS = { "/a": { last: AIM }, "/b": { first: AIM, last: AIM }, "/c": {}, "/d": { first: CROSS, last: CROSS, still: true }, "/e": { first: SUNK, last: SUNK, still: true }, "/f": { bad: true }, "/g": { len: 500, last: AIM }, "/h": { len: 2 } };
const LIST = (from, ...p) => p.map((x, k) => [from + k, x, false]);
const probeOf = (len, name) => ({ probe: (p) => ({ clipLength: len(p), clip: name ? name(p) : undefined }) });

test("v1.7.0 /posebook วัดทุกท่า: ความยาวจากเกม เร่งตามความยาว ท่ายาวตัดที่ 30 วิ ท่าเล่นไม่ได้บอก bad", () => {
  const t = scanClient(CLIPS, probeOf((p) => (CLIPS[p] || {}).len || 5));
  t.scan({ more: false, list: LIST(0, ...Object.keys(CLIPS)) }); t.run(60000);
  const rows = t.sent("poseRow"), by = Object.fromEntries(rows.map((r) => [Object.keys(CLIPS)[r.i], r]));
  assert.deepEqual(rows.map((r) => r.i), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(by["/a"].a[1], "fd"); assert.equal(by["/a"].a[0], "dd"); assert.ok(by["/a"].move > 20); assert.equal(by["/a"].sec, 5);
  assert.ok(by["/b"].loop < 1, "เริ่มกับจบเหมือนกัน"); assert.ok(by["/a"].loop > 20);
  assert.equal(by["/d"].r + by["/d"].l, "ss"); assert.ok(by["/e"].drop > 155); assert.equal(by["/f"].bad, true);
  assert.equal(by["/g"].cut, true); assert.equal(by["/g"].loop, null); assert.equal(by["/g"].a[1], "");
  const rates = t.plays.filter((x) => x[1] > 0.01); assert.equal(rates.find((x) => x[0] === "/g")[1], 10); assert.ok(Math.abs(rates.find((x) => x[0] === "/h")[1] - 2 / 0.7) < 0.01);
  assert.equal(t.sent("poseMore").length, 1);
  t.scan({ more: true, list: LIST(8, "/b") }); t.run(5000); assert.equal(t.sent("poseRow").pop().i, 8);
  t.scan({ more: true, list: [] }); assert.equal(t.live(), 0); assert.ok(!t.playing()); assert.equal(t.sent("poseStop").length, 0);
});
test("v1.7.0 /posebook ท่ายังโหลดไม่เสร็จ = รอ · ไม่โหลดเลย = ไม่แน่ใจ (ให้ลองใหม่) · เกมไม่มีคำสั่งบอกความยาว = ดูจากมือนิ่ง", () => {
  let ready = false;
  let t = scanClient(CLIPS, probeOf(() => 5, (p) => (ready ? "/x" + p + "." + p.slice(1) : "/old/clip.clip")));
  t.scan({ more: false, list: LIST(0, "/a") }); t.run(900); assert.equal(t.plays.length, 1); ready = true; t.run(3000);
  assert.equal(t.sent("poseRow")[0].sure, true);
  t = scanClient(CLIPS, probeOf(() => 0)); t.scan({ more: false, list: LIST(0, "/a") }); t.run(9000); assert.equal(t.sent("poseRow")[0].sure, false);
  t = scanClient(CLIPS); t.scan({ more: false, list: LIST(0, "/a") }); t.run(9000);
  const r = t.sent("poseRow")[0]; assert.equal(r.sec, 0); assert.equal(r.a[1], "fd"); assert.equal(r.sure, true);
});
test("v1.7.0 /posebook พักเมื่อเดินจริง กด B ขึ้นไม้กวาด หรือระบบอื่นใช้ตัวเล่นท่า · เปิดเมนูแอดมินพิมพ์ W ได้ ไม่หยุด · ชุดที่มาช้าไม่เริ่มเอง", () => {
  for (const ms of [50, 400, 900, 1500]) for (const how of [(t) => { t.held.add("w"); t.st.pos.x += 30; t.tick(1); }, (t) => { t.st.broom = true; t.tick(1); }, (t) => t.press(), (t) => t.c.fire("portkey:clipStart", JSON.stringify({ by: "Portkey_Props" })), (t) => t.c.fire("portkey:poseBusy", "Portkey_Bag")]) {
    const t = scanClient(CLIPS); t.scan({ more: false, list: LIST(40, "/c", "/a", "/b") }); t.run(ms); how(t);
    assert.equal(t.live(), 0); assert.equal(t.waiting(), 0); assert.equal(t.sent("poseStop").length, 1);
    const n = t.plays.length; t.scan({ more: true, list: LIST(43, "/a") }); t.run(9000); assert.equal(t.plays.length, n);
  }
  const t = scanClient(CLIPS); t.c.fire("portkey:adminOpen", true); t.scan({ more: false, list: LIST(0, "/a", "/b") }); t.held.add("w"); t.tick(5); t.run(9000);
  assert.equal(t.sent("poseRow").length, 2); assert.equal(t.sent("poseStop").length, 0);
  const u = scanClient(CLIPS, { noBones: true }); u.scan({ more: false, list: LIST(0, "/b") }); assert.equal(u.plays.length, 0); assert.match(linesOf(u), /ตำแหน่งมือ/); assert.equal(u.sent("poseStop").length, 1);
});

function poseServer(files) {
  const st = { rank: { id: "head" }, api: null };
  const sv = loadServer(null, { Exports: { register: (n, a) => { st.api = a; }, get: (r) => (r === "sixski-admin" ? { rankOf: () => st.rank } : null) } }, files);
  const say = (m, p) => sv.handlers.on["chatCommand"].forEach((fn) => fn(p, m, m.slice(1).split(" ")[0], m.split(" ").slice(1)));
  const on = (n, d, p) => sv.handlers.onClient["pkemote:" + n](p, JSON.stringify(d)), text = () => sv.chats.map((x) => x.text).join("\n");
  const batch = (p) => p.sent.filter((x) => x.event === "pkemote:pose").pop().data.list;
  const file = (n) => JSON.parse(fs.readFileSync(path.join(sv.dir.root, "data", "Portkey_Emote", n + ".json"), "utf8")).poses;
  return { sv, st, say, on, text, batch, file, leave: (p) => sv.handlers.on["playerDisconnect"].forEach((fn) => fn(p)) };
}
const ROW = { drop: 0, r: "fd", l: "d", a: ["fd", "dd"], f: [5, 0, null, null], move: 40, loop: 2, sec: 5, cut: false, go: 0, sure: true };

test("v1.7.0 เซิร์ฟ: แจกท่าไม่ซ้ำกันหลายคน · พักแล้วทำต่อ · restart ไม่หาย · ไล่จนครบ", () => {
  let s = poseServer(); const a = fakePlayer(1), b = fakePlayer(2);
  s.say("/posebook", a); s.say("/posebook", b);
  const A = s.batch(a), B = s.batch(b); assert.equal(A.length, 20); assert.equal(new Set([...A, ...B].map((x) => x[0])).size, 40);
  for (const x of A.slice(0, 5)) s.on("poseRow", { i: x[0], ...ROW }, a);
  s.on("poseRow", { i: A[9][0], ...ROW }, a); s.on("poseRow", { i: B[0][0], ...ROW }, a);   // ข้ามลำดับ / ของคนอื่น = ไม่รับ
  s.on("poseStop", {}, a); assert.match(s.text(), /พักไว้ จดแล้ว 5\//);
  assert.equal(Object.keys(s.file("posebook")).length, 5);
  s.say("/posebook", a); assert.equal(s.batch(a)[0][0], A[5][0], "ทำต่อจากท่าที่ค้าง");
  const saved = s.file("posebook"); s = poseServer({ "posebook.json": { v: 1, poses: saved } });
  s.say("/posebook check", a); assert.match(s.text(), /จดแล้ว 5\/7157/);
  s.say("/posebook", a); let guard = 0; while (s.batch(a).length && guard++ < 500) { for (const x of s.batch(a)) s.on("poseRow", { i: x[0], ...ROW }, a); s.on("poseMore", {}, a); }
  assert.match(s.text(), /ครบ 7157 ท่าแล้ว/); assert.equal(Object.keys(s.file("posebook")).length, 7157);
  s.say("/posebook", a); assert.match(s.text(), /posebook all/); s.say("/posebook all", a); assert.equal(s.batch(a).length, 20);
});
test("v1.7.0 เซิร์ฟ: ท่าที่ไม่แน่ใจลองใหม่ท้ายคิว 1 ครั้ง · เกมเด้ง 2 ครั้ง = จดว่าเด้ง · ข้อความปลอมไม่รับ · ไม่ใช่แอดมินใช้ไม่ได้", () => {
  const s = poseServer(), a = fakePlayer(1); s.say("/posebook", a); const L = s.batch(a), P = (k) => L[k][1];
  s.on("poseRow", { i: L[0][0], ...ROW, sure: false }, a); s.on("poseRow", { i: L[1][0], ...ROW, r: "<b>" }, a); s.on("poseRow", { i: L[2][0], ...ROW, drop: 999 }, a);
  s.on("poseRow", { i: L[3][0], ...ROW, r: "s", l: "s", move: 0 }, a); s.on("poseRow", { i: L[4][0], bad: true }, a);
  s.leave(a);   // เด้งตอนท่าที่ 6
  const f = s.file("posebook"); assert.deepEqual(f[P(0)], { tries: 1 }); assert.deepEqual(f[P(1)], { tries: 1 }); assert.equal(f[P(2)].bad, "sunk"); assert.equal(f[P(3)].bad, "tpose"); assert.equal(f[P(4)].bad, "play"); assert.deepEqual(f[P(5)], { tries: 1 });
  s.say("/posebook", a); assert.equal(s.batch(a)[0][1], P(6)); let guard = 0, x;
  while (!(x = s.batch(a).find((v) => v[2])) && guard++ < 500) { for (const v of s.batch(a)) s.on("poseRow", { i: v[0], ...ROW }, a); s.on("poseMore", {}, a); }
  for (const v of s.batch(a)) { if (v[2]) break; s.on("poseRow", { i: v[0], ...ROW }, a); }
  s.leave(a); assert.equal(s.file("posebook")[x[1]].bad, "crash");
  s.st.rank = null; const c = fakePlayer(3); s.say("/posebook", c); assert.equal(c.sent.length, 0); assert.match(s.text(), /เฉพาะแอดมิน/);
});
test("v1.7.0 api: กรองรวมกันได้ ค้นไทย ยืนยันแล้วสแกนใหม่ไม่ทับ ใช้ไม่ได้ถูกซ่อนและเรียกคืนได้", () => {
  const s = poseServer(), a = fakePlayer(1), who = { name: "Head", id: "acc1" }; s.say("/posebook", a); const L = s.batch(a), P = L.map((x) => x[1]);
  s.on("poseRow", { i: L[0][0], ...ROW }, a); s.on("poseRow", { i: L[1][0], ...ROW, drop: 45, r: "d", a: ["dd", "dd"], move: 1 }, a);
  const api = s.st.api, find = (f, more) => [...api.poseSearch({ f, ...more }).rows].map((x) => x.path);
  assert.deepEqual(find(["stand", "point"]), [P[0]]); assert.equal(api.poseInfo(P[0]).finger, true); s.on("poseRow", { i: L[2][0], ...ROW, f: [-1, 0, null, null] }, a); assert.deepEqual(find(["point"]), [P[0]], "ยื่นแก้ว นิ้วไม่ชี้ = ไม่ขึ้น"); assert.ok(find(["front"]).includes(P[2])); assert.deepEqual(find(["still"]), [P[1]]); assert.ok(find(["sit"]).length > 1, "ที่ยังไม่สแกนเดาจากชื่อ");
  assert.equal(api.poseInfo(P[1]).b, "sit"); assert.ok(api.poseSearch({ q: "ดื่ม" }).total > 50); assert.equal(api.poseSearch({ q: "zzzz" }).total, 0);
  const n = api.poseNote(who, P[0], { v: "ok", own: true, name: "ชี้นิ้ว", prop: "bad path" }); assert.equal(n.own, true); assert.equal(n.ownGuess, false); assert.equal(n.by, "Head"); assert.equal(n.prop, "");
  assert.deepEqual(find([], { q: "ชี้นิ้ว" }), [P[0]]); assert.deepEqual(find([], { check: "ok" }), [P[0]]); assert.ok(!find([], { check: "todo", q: "ชี้นิ้ว" }).length);
  assert.equal(api.poseSearch({ only: P[0], check: "todo" }).total, 0); assert.equal(api.poseSearch({ only: P[0] }).total, 1);
  api.poseNote(who, P[1], { v: "bad" }); assert.ok(!find(["still"]).length); assert.deepEqual(find(["still"], { check: "bad" }), [P[1]]);
  api.poseNote(who, P[1], { v: "" }); assert.deepEqual(find(["still"]), [P[1]]);
  s.sv.handlers.on["resourceStop"].forEach((fn) => fn("Portkey_Emote")); assert.equal(Object.keys(s.file("posenotes")).length, 1); assert.equal(s.file("posenotes")[P[0]].byId, "acc1");
  assert.equal(api.poseNote(who, "/Game/None.None", { v: "ok" }), null); assert.equal(api.poseNote(who, "__proto__", { v: "ok" }), null);
  assert.ok(api.poseSearch({ check: "bad" }).total >= 1243, "ท่าซ้อนอยู่ในกลุ่มใช้ไม่ได้");
});
test("v1.7.1 ตอบทีเดียวทั้งชุด: ใช้กับพี่น้อง ไม่ทับที่คนตอบเอง ยกเลิกได้ · อยู่รอดหลังรีสตาร์ท", () => {
  const s = poseServer(), api = s.st.api, who = { name: "Head", id: "acc1" }, P = (k) => `/Game/Animation/Human/Stations/Standing/AD_STN_STND_Reading_${k}_ANM.AD_STN_STND_Reading_${k}_ANM`;
  assert.equal(api.poseInfo(P("Loop")).set, 3);
  api.poseNote(who, P("Exit"), { own: true });
  const r = api.poseNote(who, P("Loop"), { own: false, set: true });
  assert.deepEqual([...r.also], [P("Enter")]); const e = api.poseInfo(P("Enter")); assert.equal(e.own, false); assert.equal(e.ownGuess, false); assert.equal(e.from, true); assert.equal(e.v, "");
  assert.equal(api.poseInfo(P("Exit")).own, true, "ที่คนตอบเองไม่ถูกทับ");
  assert.equal(api.poseSearch({ only: [P("Loop"), P("Enter"), P("Exit")], check: "todo" }).total, 0); assert.equal(api.poseSearch({ only: [P("Loop"), P("Enter"), P("Exit")], check: "ok" }).total, 3);
  assert.deepEqual([...api.poseNote(who, P("Loop"), { v: "" }).also], [P("Enter")]); assert.equal(api.poseInfo(P("Enter")).ownGuess, true);
  api.poseNote(who, P("Loop"), { own: true, set: true }); api.poseNote(who, P("Enter"), { own: false }); assert.equal(api.poseInfo(P("Enter")).from, undefined);
  api.poseNote(who, P("Loop"), { own: true, set: true }); assert.equal(api.poseInfo(P("Enter")).own, false, "ตอบเองแล้วชุดไม่ทับ");
  assert.deepEqual([...api.poseNote(who, P("Loop"), { own: false }).also], [], "ไม่ติ๊กทั้งชุด = ท่าเดียว");
});
test("v1.7.1 เรียงท่าที่น่าจะมีของขึ้นก่อน เดิน/ต่อสู้ท้าย · after / before ไม่ข้ามไม่ซ้ำแม้ท่าหลุดจากตัวกรอง", () => {
  const s = poseServer(), api = s.st.api, who = { name: "H", id: "1" }; let all = [], r = { rows: [] }, n = 0;
  do { r = api.poseSearch({ limit: 100, ...(all.length ? { after: all[all.length - 1].path } : {}) }); all.push(...r.rows); } while (r.rows.length === 100 && ++n < 200);
  assert.equal(all.length, 9162); assert.equal(new Set(all.map((x) => x.path)).size, 9162);
  const own = all.map((x) => x.own), k = own.indexOf(false); assert.ok(k > 400 && k < 600, String(k));
  const a = api.poseSearch({ check: "todo", limit: 60 }).rows; for (const x of a.slice(0, 40)) api.poseNote(who, x.path, { own: false });
  const b = api.poseSearch({ check: "todo", limit: 60, after: a[59].path }); assert.equal(b.rows[0].path, all[60].path); assert.equal(b.offset, 20);
  const c = api.poseSearch({ check: "todo", limit: 60, before: b.rows[0].path }); assert.deepEqual(c.rows.slice(0, 20).map((x) => x.path), a.slice(40).map((x) => x.path));
});
test("v1.7.0 /pointscan เดิมบอกให้ใช้ /posebook", () => { const s = poseServer(), a = fakePlayer(1); s.say("/pointscan", a); assert.match(s.text(), /\/posebook/); assert.equal(a.sent.length, 0); });

test("v1.6.2 /pointprobe ดูข้างใน wand โดยไม่เรียกใช้", () => {
  let used = 0;
  let t = pointClient({ me: { wand: { stow() { used++; }, style: "a" } } }); t.c.fire("pkemote:pointprobe"); assert.match(linesOf(t), /ข้างใน wand \(2\)/); assert.match(linesOf(t), /stow/);
  t = pointClient({ me: { wand() { used++; } } }); t.c.fire("pkemote:pointprobe"); assert.match(linesOf(t), /wand\(ใส่/);
  t = pointClient({ me: { get wand() { throw new Error("no"); } } }); t.c.fire("pkemote:pointprobe"); assert.match(linesOf(t), /อ่านไม่ได้/);
  assert.equal(used, 0);
});

test("v1.6.1 /pointspeed เปลี่ยนความเร็วทันที · ค่าแปลกไม่รับ · /pointprobe บอกชื่อคำสั่งที่มีจริง", () => {
  const t = pointClient();
  t.c.fire("pkemote:pointspeed", JSON.stringify({ rate: 0.8 })); t.c.fire("pkemote:pointspeed", JSON.stringify({ rate: 99 }));
  t.press(); assert.equal(t.calls.pop()[2], 0.8);
  t.c.fire("pkemote:pointprobe"); assert.match(linesOf(t), /playClip/);
});

test("v1.6.1 คำสั่งลองใช้ได้เฉพาะแอดมิน · เลขผิดบอกวิธีใช้", () => {
  const run = (rank, msg) => {
    const sv = loadServer(null, { Exports: { register() {}, get: (r) => (r === "sixski-admin" ? { rankOf: () => rank } : null) } }), p = fakePlayer(1);
    sv.handlers.on["chatCommand"].forEach((fn) => fn(p, msg, msg.slice(1).split(" ")[0], msg.split(" ").slice(1)));
    return { sent: p.sent, text: sv.chats.map((x) => x.text).join("\n") };
  };
  for (const m of ["/posebook", "/pointspeed 0.5", "/pointprobe"]) {
    const no = run(null, m); assert.equal(no.sent.length, 0); assert.match(no.text, /เฉพาะแอดมิน/);
    assert.equal(run({ id: "head" }, m).sent.length, 1);
  }
  for (const m of ["/pointshow", "/pointshow 9", "/pointspeed abc", "/pointspeed 0", "/pointspeed"]) assert.equal(run({ id: "head" }, m).sent.length, 0, m);
});
