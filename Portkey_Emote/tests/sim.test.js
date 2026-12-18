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
function makeServerDir(existingEmotes) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pkemote-"));
  const res = path.join(root, "resources", "Portkey_Emote");
  fs.mkdirSync(res, { recursive: true });
  for (const f of ["package.json", "server", "defaults", "gamedata"]) fs.cpSync(path.join(RES_SRC, f), path.join(res, f), { recursive: true });
  if (existingEmotes) {
    fs.mkdirSync(path.join(root, "data", "Portkey_Emote"), { recursive: true });
    fs.writeFileSync(path.join(root, "data", "Portkey_Emote", "emotes.json"), JSON.stringify(existingEmotes));
  }
  return { root, res };
}

function loadServer(existingEmotes) {
  const dir = makeServerDir(existingEmotes);
  const handlers = { on: {}, onClient: {} };
  const logs = [];
  const chats = [];
  const ctx = {
    require, console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push(a.join(" ")), error: (...a) => logs.push(a.join(" ")) },
    __dirname: path.join(dir.res, "server"),
    process, Buffer,
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    Events: {
      on: (name, fn) => { (handlers.on[name] ||= []).push(fn); },
      onClient: (name, fn) => { handlers.onClient[name] = fn; },
      emit: () => {},
    },
    Exports: { get: () => null },
    PlayerManager: { getAll: () => [] },
    Chat: { sendToPlayer: (p, text) => chats.push({ p, text }) },
  };
  vm.createContext(ctx);
  const file = path.join(dir.res, "server", "main.js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  for (const fn of handlers.on["resourceStart"] || []) fn("Portkey_Emote");
  return { handlers, logs, chats, ctx, dir };
}

function fakePlayer(id, { twoHands = true } = {}) {
  const sent = [];
  const hands = {};
  const calls = [];
  return {
    id, nickname: "p" + id, accountId: "acc" + id, sent, hands, calls,
    emit(event, data) { sent.push({ event, data: JSON.parse(data) }); },
    equipProp(prop, opt) {
      calls.push(["equip", prop, opt.socket]);
      if (!twoHands) for (const k of Object.keys(hands)) delete hands[k];
      hands[opt.socket] = prop;
    },
    clearProp() { calls.push(["clear"]); for (const k of Object.keys(hands)) delete hands[k]; },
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
  assert.deepEqual(e.hold.map((h) => h.prop), [SAUSAGE, KNIFE], "มีดอยู่หลังสุด ถ้าถือได้ชิ้นเดียวจะเหลือมีด");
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
  assert.equal(saved.version, 3);
  const sv2 = loadServer(saved);
  assert.equal(menuOf(sv2, fakePlayer(2)).list.filter((x) => x.id === "eat20").length, 1);
});

test("เล่นท่า: ถือส้อมไส้กรอกมือซ้าย มีดมือขวา · หยุดท่า: เก็บของ", () => {
  const sv = loadServer(null);
  const p = fakePlayer(1);
  sv.handlers.onClient["pkemote:hold"](p, { id: "eat20" });
  assert.equal(p.hands.SKT_LeftHandSocket, SAUSAGE);
  assert.equal(p.hands.SKT_RightHandSocket, KNIFE);
  sv.handlers.onClient["pkemote:unhold"](p);
  assert.deepEqual(p.hands, {});
});

test("เกมถือได้ทีละชิ้น: เหลือมีดในมือขวา", () => {
  const sv = loadServer(null);
  const p = fakePlayer(1, { twoHands: false });
  sv.handlers.onClient["pkemote:hold"](p, { id: "eat20" });
  assert.deepEqual(p.hands, { SKT_RightHandSocket: KNIFE });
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
function loadClient() {
  const handlers = {}, web = {}, toServer = [], played = [];
  let viewId = 0;
  const ctx = {
    console: { log() {}, warn() {}, error() {} },
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    Events: { on: (n, f) => { (handlers[n] ||= []).push(f); }, emit() {}, emitServer: (n, d) => toServer.push(JSON.parse(JSON.stringify([n, d]))) },
    Web: { createView: () => ++viewId, destroyView() {}, on: (id, n, f) => { web[n] = f; }, emit() {} },
    Key: { bind() {}, unbind() {}, isDown: () => false },
    Game: { notify() {} },
    LocalPlayer: { playClip: (c) => { played.push(c); return true; }, stopEmote() {}, releaseAnchor() {}, getAnchor: () => null },
  };
  vm.createContext(ctx);
  const file = path.join(RES_SRC, "client", "main.js");
  vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: file });
  const fire = (n, d) => (handlers[n] || []).forEach((f) => f(d));
  return { fire, web, toServer, played };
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
  assert.equal(pkg.version, "1.3.1");
});

test("ไม่มี Portkey_Admin: เปิดได้ ไม่มี error · F3 เมนู ท่าโปรด และของในมือใช้ได้", () => {
  const sv = loadServer(null);
  assert.ok(!sv.logs.some((l) => /error|not found! Install/i.test(l)), sv.logs.join("\n"));
  assert.ok(sv.logs.some((l) => l.includes("v1.3.1 ready")));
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
  assert.match(text, /Portkey_Emote v1\.3\.1 พร้อม · 168 ท่า \(ท่ามีของในมือ 1 ท่า\)/);
  assert.match(text, /F3 เมนู · X หยุด · G ปรับตำแหน่ง/);
  assert.match(text, /ปิด \(ไม่มี Portkey_Admin\)/);
  assert.ok(sv.chats.every((c) => c.p === p), "ตอบเฉพาะคนที่พิมพ์");
});
