// เทสจำลองเซิร์ฟ: node test/server.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pkcreator-"));
process.env.PKCREATOR_DATA_DIR = DATA;
process.env.PKCREATOR_TEST = "1";
const FND = fs.mkdtempSync(path.join(os.tmpdir(), "pkcreator-fnd-"));
process.env.PKCREATOR_FOUNDATIONS_DIR = FND;

// ---- ของปลอมจากเกม ----
const errors = [];
const origError = console.error;
console.error = (...a) => { errors.push(a.join(" ")); };
console.log = () => {};
const handlers = new Map(), client = new Map(), exportsMap = new Map();
const emitted = [];
global.Events = { on: (n, f) => handlers.set(n, f), onClient: (n, f) => client.set(n, f), emit(n, d) { emitted.push([n, d]); } };
const fxFake = { regs: [], soundSlots(res, list) { this.regs.push([res, list]); return { flip: "wwise:ui_page_Play" }; } };
global.Exports = {
  register: (n, v) => exportsMap.set(n, v),
  get: (res, n) => (n !== "api" ? null : res === "sixski-admin" ? sixski : res === "Portkey_Bag" ? bagFake : res === "sixski-warp" ? warpFake : res === "Portkey_Effects" ? fxFake : null),
};
let warpFake = null;
// กระเป๋าจำลอง
const cards = new Map(), bagMenus = new Map(), bagItems = {}, bagMsgs = [];
const bagFake = {
  ensureItem: (id, def) => { bagItems[id] = bagItems[id] || def; return true; }, registerItemMenu: (id, m) => bagMenus.set(id, m),
  count: (p) => cards.get(p.id) || 0, take: (p, id, n) => { if ((cards.get(p.id) || 0) < n) return false; cards.set(p.id, cards.get(p.id) - n); return true; },
  give: (p, id, n) => { cards.set(p.id, (cards.get(p.id) || 0) + n); return { ok: true }; }, closeBag() {}, msg: (p, t, ok) => bagMsgs.push([p.id, t, ok]),
};
const metaCalls = [];
let metaFail = false;
// Foundations จำลอง: บัญชี -> ตัวละคร
const accounts = new Map();   // player.id -> { id, chars: [], last }
let nextChar = 900;
const selects = [], uiOpens = [];
const core = {
  metadata: {
    setCharacter: async (cid, key, val) => { if (metaFail) throw new Error("db down"); metaCalls.push([cid, key, val]); },
    getAccount: async (aid, key) => { const a = [...accounts.values()].find((x) => x.id === aid); return key === "hmp-characters:last" && a ? a.last : undefined; },
    setAccount: async (aid, key, v) => { const a = [...accounts.values()].find((x) => x.id === aid); if (a && key === "hmp-characters:last") a.last = v; return v; },
  },
  sessions: { get: (p) => (accounts.has(p.id) ? { player: p, account: { id: accounts.get(p.id).id } } : null) },
  characters: {
    active: (p) => (accounts.get(p.id) || {}).active || null,
    list: async (p) => (accounts.get(p.id) || { chars: [] }).chars,
    create: async (p, input) => { const c = { id: ++nextChar, name: input.name, updatedAt: new Date().toISOString() }; accounts.get(p.id).chars.push(c); return c; },
    select: async (p, id) => { const a = accounts.get(p.id); const c = a.chars.find((x) => x.id === id); if (!c) throw new Error("not found"); a.active = c; selects.push([p.id, id]); return c; },
  },
};
const memberships = new Map([[11, "ravenclaw"], [902, "gryffindor"]]);
const houses = { membership: { get: async (cid) => (memberships.has(cid) ? { house: memberships.get(cid) } : null) } };
const hmpChars = { ui: { open: async (p, o) => { uiOpens.push([p.id, o.mode]); } } };
global.Imports = { get: (n) => (n === "hmp-core" ? core : n === "hmp-houses" ? houses : n === "hmp-characters" ? hmpChars : null) };
const players = [];
const chat = [];
global.Chat = { sendToPlayer: (p, text) => chat.push([p.id, text]) };
global.PlayerManager = { getAll: () => players };
function mkPlayer(id) {
  const p = { id, nickname: `P${id}`, connected: true, virtualWorld: 0, position: { x: 10, y: 20, z: 395 }, sent: [], teleports: [],
    emit(ev, json) { this.sent.push([ev, JSON.parse(json)]); },
    setVirtualWorld(w) { this.virtualWorld = w; },
    teleport(x, y, z, o) { this.teleports.push({ x, y, z, yaw: o && o.yaw }); this.position = { x, y, z }; } };
  players.push(p);
  return p;
}
const last = (p, ev) => [...p.sent].reverse().find((s) => s[0] === ev);
const perms = new Map();   // player.id -> Set(perm)
const pages = new Map(), notes = [];
const sixski = {
  registerPerms: (res, list, grp) => { sixski.permList = { res, list, grp }; return list.length; },
  registerPage: (def) => { pages.set(def.id, def); return true; },
  refreshPage() {}, notify: (p, msg, ok) => notes.push([p.id, msg, ok]), log: (...a) => webLog.push(a),
  can: (p, perm) => !!(perms.get(p.id) && perms.get(p.id).has(perm)),
  playerList: () => players.map((p) => ({ id: String(p.id), nickname: p.nickname })),
  findPlayer: (id) => players.find((p) => String(p.id) === String(id)) || null,
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// ---- โหลด ----
const before = Date.now();
const S = require(path.join(__dirname, "..", "server", "main.js"));
const loaded = (p, cid, createdAt) => handlers.get("hmp:character:loaded")({ session: { player: p }, character: { id: cid, name: `Char ${cid}`, createdAt } });
const spawn = (p) => handlers.get("hmp:spawn:complete")({ session: { player: p } });

test("เริ่มทำงาน: สร้างไฟล์ตั้งค่า ลงทะเบียนหน้าแอดมินและสิทธิ์ ส่ง api", () => {
  const s = JSON.parse(fs.readFileSync(path.join(DATA, "settings.json"), "utf8"));
  assert.ok(s.installedAt >= before);
  assert.ok(pages.has("pkcreator"));
  assert.deepStrictEqual(sixski.permList.list.map((x) => x[0]), ["settings", "open"]);
  assert.ok(exportsMap.get("api") && exportsMap.get("api").version === "1.25.0");
});

test("แอดมินไม่มีสิทธิ์ ตั้งค่าไม่ได้ · มีสิทธิ์ตั้งจุดได้", () => {
  const admin = mkPlayer(1);
  const page = pages.get("pkcreator");
  assert.strictEqual(page.show(admin), false);
  assert.ok(page.act(admin, "toggle", { key: "isolate" }).error);
  perms.set(1, new Set(["Portkey_creator.settings"]));
  assert.strictEqual(page.show(admin), true);
  page.act(admin, "spotHere", { name: "ห้องโถงใหญ่" });
  assert.ok(last(admin, "pkcreator:where"));
  client.get("pkcreator:where")(admin, JSON.stringify({ x: 1180.4, y: -3402, z: 845, yaw: -90 }));
  assert.deepStrictEqual(S.settings().spot, { x: 1180, y: -3402, z: 845, yaw: 270, name: "ห้องโถงใหญ่" });
  assert.ok(notes.some((n) => n[0] === 1 && n[2] !== false));
  // ส่งตำแหน่งมาเองโดยไม่ได้กดปุ่ม = ไม่สน
  client.get("pkcreator:where")(admin, JSON.stringify({ x: 0, y: 0, z: 0 }));
  assert.strictEqual(S.settings().spot.x, 1180);
});

test("ตั้งค่าผิดรูปแบบถูกปฏิเสธ", () => {
  const admin = players.find((p) => p.id === 1);
  const page = pages.get("pkcreator");
  assert.ok(page.act(admin, "hour", { hour: 30 }).error);
  assert.ok(page.act(admin, "toggle", { key: "installedAt" }).error);
  assert.ok(page.act(admin, "hide", { group: "nope" }).error);
  assert.ok(page.act(admin, "camera", { camera: "top" }).error);
  assert.strictEqual(page.act(admin, "hour", { hour: 18 }), null);
  assert.strictEqual(S.settings().hour, 18);
  page.act(admin, "hide", { group: "glasses" });
  assert.deepStrictEqual(S.settings().hidden, ["glasses"]);
  page.act(admin, "hide", { group: "glasses" });
  assert.deepStrictEqual(S.settings().hidden, []);
});

test("ตัวละครเดิม (สร้างก่อนติดตั้ง) เกิดแล้วไม่เด้ง", async () => {
  const p = mkPlayer(2);
  loaded(p, 77, "2020-01-01T00:00:00Z");
  spawn(p);
  await wait(2700);
  assert.ok(!last(p, "pkcreator:open"));
});

test("ตัวละครใหม่ (เห็นหน้าสร้างของ Foundations) เกิดแล้วเปิดหน้าของเรา + แยกมิติ + วาร์ปไปจุด", async () => {
  const p = mkPlayer(3);
  loaded(p, 101, null);
  client.get("pkcreator:sawCreator")(p);
  spawn(p);
  await wait(2700);
  const o = last(p, "pkcreator:open");
  assert.ok(o, "should open");
  assert.strictEqual(o[1].hour, 18);
  assert.strictEqual(o[1].name, "Char 101");
  assert.strictEqual(o[1].letter, true, "v1.3.0 ตัวละครใหม่ได้จดหมายตอบรับ");
  assert.strictEqual(p.virtualWorld, 5000003);
  assert.deepStrictEqual(p.teleports[0], { x: 1180, y: -3402, z: 845 + 95, yaw: 270 });
  assert.ok(S.sessions.has(3));
});

const webLog = [];
test("บันทึก: ต้องเลือกเพศ · เก็บคำอ่านไทย + หน้าตา + เพศติดเลขตัวละคร แล้วคืนมิติและพากลับ", async () => {
  const p = players.find((x) => x.id === 3);
  client.get("pkcreator:save")(p, JSON.stringify({ thai: "x", needPronoun: true }));
  assert.ok(!last(p, "pkcreator:commit"), "ต้องเลือกเพศก่อน");
  assert.match(last(p, "pkcreator:toast")[1].msg, /เพศ/);
  client.get("pkcreator:save")(p, JSON.stringify({ thai: "  แฮร์รี่<b>  ", pronoun: "witch", needPronoun: true }));
  assert.ok(last(p, "pkcreator:commit"));
  handlers.get("playerAppearanceChanged")(p, { version: 5, presets: { hairStyle: "H2" } });
  await wait(20);
  assert.deepStrictEqual(metaCalls.find((c) => c[1] === "look"), [101, "look", { version: 5, presets: { hairStyle: "H2" }, pronoun: "witch" }]);
  assert.deepStrictEqual(metaCalls.find((c) => c[1] === "nameTh"), [101, "nameTh", "แฮร์รี่b"]);
  assert.ok(last(p, "pkcreator:close"));
  assert.strictEqual(p.virtualWorld, 0);
  assert.deepStrictEqual(p.teleports[1], { x: 10, y: 20, z: 395, yaw: 0 });
  assert.ok(!S.sessions.has(3));
  const saved = JSON.parse(fs.readFileSync(path.join(DATA, "characters.json"), "utf8"));
  assert.strictEqual(saved["101"].thai, "แฮร์รี่b");
  assert.strictEqual(exportsMap.get("api").thaiName(101), "แฮร์รี่b");
  assert.strictEqual(exportsMap.get("api").thaiName(p), "แฮร์รี่b");
  assert.strictEqual(exportsMap.get("api").profileOf(101), null, "แต่งตัวใหม่ไม่ใส่วันเกิด = ไม่บังคับ");
});

test("v1.6.0 รายชื่อสัญชาติ + cleanProfile", () => {
  assert.ok(S.NATIONALITIES.length >= 100 && S.NATIONALITIES.includes("Thai") && S.NATIONALITIES.includes("British"));
  assert.strictEqual(new Set(S.NATIONALITIES).size, S.NATIONALITIES.length, "ไม่มีชื่อซ้ำ");
  assert.deepStrictEqual(S.cleanProfile({ birthDay: "29", birthMonth: 2, nationality: "Thai" }), { birthDay: 29, birthMonth: 2, nationality: "Thai" });
  for (const bad of [null, {}, { birthDay: 31, birthMonth: 4, nationality: "Thai" }, { birthDay: 0, birthMonth: 1, nationality: "Thai" }, { birthDay: 1, birthMonth: 13, nationality: "Thai" }, { birthDay: 1, birthMonth: 1, nationality: "thai" }])
    assert.strictEqual(S.cleanProfile(bad), null, JSON.stringify(bad));
});

test("ตัวละครเดียวกันเข้าใหม่ (player.id ใหม่) ไม่เด้งซ้ำ", async () => {
  handlers.get("playerDisconnect")(players.find((x) => x.id === 3));
  const p = mkPlayer(9);
  loaded(p, 101, null);
  client.get("pkcreator:sawCreator")(p);
  spawn(p);
  await wait(2700);
  assert.ok(!last(p, "pkcreator:open"));
});

test("บังคับคำอ่านไทย: บันทึก/ข้ามแบบว่างไม่ได้", () => {
  const admin = players.find((p) => p.id === 1);
  pages.get("pkcreator").act(admin, "toggle", { key: "thaiRequired" });
  const p = mkPlayer(4);
  loaded(p, 202, Date.now());
  assert.strictEqual(typeof S.openFor(p, null), "string");
  client.get("pkcreator:save")(p, JSON.stringify({ thai: "   " }));
  assert.ok(!last(p, "pkcreator:commit"));
  assert.strictEqual(last(p, "pkcreator:toast")[1].ok, false);
  client.get("pkcreator:skip")(p);
  assert.ok(S.sessions.has(4));
  pages.get("pkcreator").act(admin, "toggle", { key: "thaiRequired" });
  client.get("pkcreator:skip")(p);
  assert.ok(!S.sessions.has(4));
  assert.ok(S.chars()["202"] && S.chars()["202"].t);
});

test("บันทึกลง Foundations ไม่สำเร็จ: ขึ้น error ไม่นับว่าแต่งแล้ว", async () => {
  const p = mkPlayer(5);
  loaded(p, 303, Date.now());
  S.openFor(p, null);
  metaFail = true;
  errors.length = 0;
  client.get("pkcreator:save")(p, JSON.stringify({ thai: "" }));
  handlers.get("playerAppearanceChanged")(p, { presets: {} });
  await wait(20);
  metaFail = false;
  assert.ok(errors.some((e) => e.includes("save look of character 303 failed")));
  assert.ok(!S.chars()["303"] || !S.chars()["303"].t);
  assert.ok(!S.sessions.has(5));
  assert.strictEqual(p.virtualWorld, 0);
});

test("หลุดกลางคัน: ไม่ค้าง ไม่นับว่าแต่งแล้ว", () => {
  const p = mkPlayer(6);
  loaded(p, 404, Date.now());
  S.openFor(p, null);
  handlers.get("playerDisconnect")(p);
  assert.ok(!S.sessions.has(6));
  assert.ok(!S.chars()["404"]);
});

test("เห็นหน้าสร้างตัวละครหลังเกิดแล้ว (เช่น ร้านตัดผม) ไม่นับเป็นตัวละครใหม่", () => {
  const p = mkPlayer(7);
  loaded(p, 505, null);
  spawn(p);
  client.get("pkcreator:sawCreator")(p);
  assert.strictEqual(S.isNewCharacter(7), false);
});

test("แอดมินเปิดให้ผู้เล่นแต่งใหม่ได้ (ต้องมีสิทธิ์ open)", () => {
  const helper = mkPlayer(8);
  const page = pages.get("pkcreator");
  assert.ok(page.act(helper, "openFor", { id: "7" }).error);
  perms.set(8, new Set(["Portkey_creator.open"]));
  assert.strictEqual(typeof page.act(helper, "openFor", { id: "7" }), "string");
  assert.ok(page.act(helper, "openFor", { id: "7" }).error, "already open");
  assert.ok(page.act(helper, "openFor", { id: "999" }).error);
  assert.ok(page.act(helper, "toggle", { key: "isolate" }).error, "open perm cannot change settings");
  client.get("pkcreator:cancel")(players.find((p) => p.id === 7));
  assert.ok(!S.sessions.has(7));
});

test("ไม่มีข้อมูลตัวละคร: เปิดไม่ได้และขึ้น error", () => {
  const p = mkPlayer(10);
  errors.length = 0;
  assert.ok(S.openFor(p, null).error);
  assert.ok(errors.some((e) => e.includes("no active Foundations character")));
  handlers.get("hmp:character:loaded")({ session: { player: p }, character: {} });
  assert.ok(errors.some((e) => e.includes("without character id")));
});

test("client เปิดหน้าไม่ได้ / commit ไม่ได้: ขึ้น error และคืนมิติ", () => {
  const p = mkPlayer(11);
  loaded(p, 606, Date.now());
  S.openFor(p, null);
  errors.length = 0;
  client.get("pkcreator:openFailed")(p, JSON.stringify({ reason: "Creator API missing" }));
  assert.ok(errors.some((e) => e.includes("Creator API missing")));
  assert.strictEqual(p.virtualWorld, 0);
  S.openFor(p, null);
  client.get("pkcreator:save")(p, "{}");
  client.get("pkcreator:commitFailed")(p, JSON.stringify({ reason: "commit false" }));
  assert.ok(errors.some((e) => e.includes("commit false")));
  assert.ok(!S.sessions.has(11));
});

test("คำสั่งแชต /checkcreator: ผู้เล่นเห็นสถานะตัวเอง แอดมินเห็นการตั้งค่าด้วย", () => {
  const p = mkPlayer(12);
  loaded(p, 707, Date.now());
  chat.length = 0;
  handlers.get("chatCommand")(p, "/checkcreator", "checkcreator");
  const mine = chat.filter((c) => c[0] === 12).map((c) => c[1]);
  assert.strictEqual(mine.length, 7);
  assert.ok(mine.some((l) => l.includes("หมดสติแล้วฟื้นที่")));
  assert.ok(mine[1].includes("เลข 707"));
  assert.ok(mine[2].includes("วันเกิด: -") && mine[2].includes("สัญชาติ: -"));
  assert.ok(!mine.some((l) => l.includes("[แอดมิน]")));
  const admin = players.find((x) => x.id === 1);
  chat.length = 0;
  handlers.get("chatCommand")(admin, "/checkcreator", "checkcreator");
  assert.ok(chat.some((c) => c[0] === 1 && c[1].includes("[แอดมิน]") && c[1].includes("ห้องโถงใหญ่")));
});

test("v1.9.0 /hairinfo: ถามผู้เล่น แล้วพิมพ์ชื่อทรงผม / เลือกสีเองได้ไหมในแชต", () => {
  const p = mkPlayer(14);
  chat.length = 0;
  handlers.get("chatCommand")(p, "/hairinfo", "hairinfo");
  assert.ok(last(p, "pkcreator:hairinfo"));
  client.get("pkcreator:hairinfo")(p, JSON.stringify({ open: true, hex: { hairColour: true, browColour: true, facialHairColor: false }, items: [{ key: "hairStyle", id: "HS_Mod_Bob", n: 51, count: 95, emptyFirst: false }, { key: "facialHair", id: "", n: 0, count: 21, emptyFirst: true }] }));
  const mine = chat.filter((c) => c[0] === 14).map((c) => c[1]);
  assert.ok(mine[0].includes("สีผม ✅") && mine[0].includes("สีหนวด ❌"));
  assert.ok(mine[1].includes("ทรงผม: แบบที่ 52 / 95") && mine[1].includes("HS_Mod_Bob"));
  assert.ok(mine[2].includes("หนวดเครา: ไม่มี"));
  chat.length = 0;
  client.get("pkcreator:hairinfo")(p, JSON.stringify({ open: false, hex: {} }));
  assert.ok(chat.some((c) => c[1].includes("เปิดหน้าแต่งตัวก่อน")));
  handlers.get("chatCommand")(p, "/makeuptest", "makeuptest");
  assert.ok(!last(p, "pkcreator:mktest"), "/makeuptest เอาออกแล้ว");
});

test("v1.9.0 ส่วนสูง: เลื่อน = ย่อขยายตัว · บันทึก = จำตามตัวละคร · ข้าม / ปิด = คืนเดิม · เกิดใหม่ใส่ให้ · เกมไม่รับ = บอก", async () => {
  const p = mkPlayer(15);
  const scales = [];
  p.setScale = (v, mode) => { scales.push([v, mode]); };
  loaded(p, 1501, Date.now() - 1e9);
  S.openFor(p, null);
  assert.strictEqual(last(p, "pkcreator:open")[1].height, 100);
  assert.strictEqual(last(p, "pkcreator:open")[1].heightOk, true);
  client.get("pkcreator:height")(p, JSON.stringify({ pct: 107 }));
  client.get("pkcreator:height")(p, JSON.stringify({ pct: 150 }));
  assert.deepStrictEqual(scales, [], "v1.19.0 ระหว่างแต่งไม่ย่อขยายตัวจริง (ดูรูปเงา)");
  client.get("pkcreator:skip")(p, "{}");
  await wait(10);
  assert.deepStrictEqual(scales, [], "ข้าม = ไม่ย่อขยาย");
  assert.strictEqual(S.heightOf("1501"), 100);
  // บันทึก
  S.openFor(p, null);
  client.get("pkcreator:height")(p, JSON.stringify({ pct: 95 }));
  client.get("pkcreator:save")(p, "{}");
  handlers.get("playerAppearanceChanged")(p, { presets: {} }, 5);
  await wait(20);
  assert.strictEqual(S.heightOf("1501"), 95, "จำส่วนสูงตามตัวละคร");
  assert.deepStrictEqual(scales.pop(), [0.95, "full"], "บันทึกแล้ว = ส่วนสูงจริง");
  // เปิดใหม่ = เริ่มที่ 95 · ปิดกลางคัน = คืน 95
  S.openFor(p, null);
  assert.strictEqual(last(p, "pkcreator:open")[1].height, 95);
  scales.length = 0;
  client.get("pkcreator:height")(p, JSON.stringify({ pct: 110 }));
  client.get("pkcreator:cancel")(p, "{}");
  await wait(10);
  assert.deepStrictEqual(scales, [], "ยกเลิก = ตัวไม่เคยเปลี่ยน ไม่ต้องคืน");
  assert.strictEqual(S.heightOf("1501"), 95);
  // เกิดใหม่ (เข้าเกม / เปลี่ยนตัวละคร) = รอหน้าตาเสร็จก่อน แล้วใส่ส่วนสูงที่จำไว้
  scales.length = 0;
  handlers.get("hmp:spawn:complete")({ player: p });
  assert.deepStrictEqual(scales, [], "v1.18.0 ไม่ใส่ทันที");
  await wait(60);
  assert.deepStrictEqual(scales, [[0.95, "full"]]);
  chat.length = 0;
  handlers.get("chatCommand")(p, "/checkcreator", "checkcreator");
  assert.ok(chat.some((c) => c[0] === 15 && c[1].includes("ส่วนสูง: 95%")));
  // v1.11.0 ปรับส่วนสูงแล้วบอกผู้เล่นให้เช็กหน้าตา · ร่างที่บันทึกไม่ตรงกับที่แต่ง = เตือน · /checkcreator บอกร่าง
  S.openFor(p, null);
  client.get("pkcreator:height")(p, JSON.stringify({ pct: 101 }));
  assert.strictEqual(last(p, "pkcreator:rescaled"), undefined, "v1.19.0 ไม่ย่อขยายระหว่างแต่ง");
  errors.length = 0;
  client.get("pkcreator:save")(p, JSON.stringify({ gender: "female" }));
  handlers.get("playerAppearanceChanged")(p, { gender: "male", presets: {} }, 6);
  await wait(20);
  assert.ok(errors.some((e) => e.includes("body is male but the player made a female character")));
  assert.match(last(p, "pkcreator:toast")[1].msg, /ไม่ตรงกับที่แต่ง/);
  p.getLook = () => ({ gender: "female" }); p.gender = "female";
  chat.length = 0;
  handlers.get("chatCommand")(p, "/checkcreator", "checkcreator");
  assert.ok(chat.some((c) => c[0] === 15 && c[1].includes("ร่าง: หญิง") && c[1].includes("หอนอน: แม่มด")));
  // v1.12.0 ปรับส่วนสูงหลังบันทึก: ระหว่างแต่งไม่ย่อขยาย · บันทึกแล้วค่อยย่อขยาย · ปิดกลางคันไม่ทำอะไร
  S.settings().heightLater = true;
  scales.length = 0;
  S.openFor(p, null);
  assert.strictEqual(last(p, "pkcreator:open")[1].heightLater, true);
  client.get("pkcreator:height")(p, JSON.stringify({ pct: 92 }));
  assert.deepStrictEqual(scales, []);
  client.get("pkcreator:cancel")(p, "{}");
  assert.deepStrictEqual(scales, [], "ปิดกลางคัน = ไม่ต้องคืน (ยังไม่ได้ย่อ)");
  S.openFor(p, null);
  client.get("pkcreator:height")(p, JSON.stringify({ pct: 92 }));
  client.get("pkcreator:save")(p, "{}");
  handlers.get("playerAppearanceChanged")(p, { presets: {} }, 7);
  await wait(20);
  assert.deepStrictEqual(scales.filter((x) => x[1] === "visual"), [], "ระหว่างแต่งไม่ย่อขยาย");
  assert.deepStrictEqual(scales.pop(), [0.92, "full"], "บันทึกแล้วค่อยย่อ");
  assert.strictEqual(S.heightOf("1501"), 92);
  S.settings().heightLater = false;
  // แจ้งผลใส่หน้าตากลับในแชต
  chat.length = 0; errors.length = 0;
  client.get("pkcreator:restoreReport")(p, JSON.stringify({ restore: "height change: ใส่ทั้งตัวกลับแล้ว (3)", kept: "female", now: "male" }));
  assert.ok(chat.some((c) => c[0] === 15 && c[1].includes("ร่างที่แต่ง หญิง") && c[1].includes("ร่างตอนปิด ชาย") && c[1].includes("❌")));
  assert.ok(errors.some((e) => e.includes("body male after closing")));
  // เกมไม่มี setScale = ไม่ให้เลื่อน + ขึ้น error
  const q = mkPlayer(16);
  loaded(q, 1601, Date.now() - 1e9);
  S.openFor(q, null);
  assert.strictEqual(last(q, "pkcreator:open")[1].heightOk, false);
  errors.length = 0;
  client.get("pkcreator:height")(q, JSON.stringify({ pct: 105 }));
  assert.ok(errors.some((e) => e.includes("setScale missing")));
  assert.match(last(q, "pkcreator:toast")[1].msg, /ส่วนสูง/);
  S.finish(q, false);
});

test("v1.19.0 ปรับส่วนสูง: ระหว่างแต่ง = จำแค่ตัวเลข ไม่ย่อขยาย ไม่ใส่หน้าตา/เสื้อผ้า · บันทึก = หน้าตาที่บันทึก (ผู้หญิง) + ส่วนสูง · เกิดในโลก = รอแล้วใส่ · เกมไม่รับ = setScale", async () => {
  const p = mkPlayer(71);
  const scales = [], looks = [];
  let answer = null;
  p.setScale = (v, mode) => { scales.push([v, mode]); };
  p.setLook = (l, cb) => { looks.push(l); setTimeout(() => cb(answer ? { code: answer } : null, { revision: 1 }), 1); };
  const saved = {};
  core.metadata.getCharacter = async (cid, key) => (key === "look" ? saved[cid] : undefined);
  const female = { version: 5, gender: "female", presets: { preset: "BodyFemale02", hairStyle: "HairFemale040" }, gear: [{ slot: "Outfit", id: "SkirtA" }] };
  loaded(p, 7101, Date.now() - 1e9);
  saved[7101] = female;
  S.openFor(p, null);
  client.get("pkcreator:height")(p, JSON.stringify({ pct: 106, look: { gender: "male", presets: { a: 1 } } }));
  assert.deepStrictEqual(scales, [], "ระหว่างแต่งไม่ย่อขยาย (setScale ทุกแบบทำให้เกมสร้างตัวใหม่เป็นผู้ชาย)");
  assert.strictEqual(looks.length, 0, "ระหว่างแต่งไม่ใส่หน้าตา / เสื้อผ้า (แม้หน้าแต่งตัวรุ่นเก่าส่งมา)");
  // บันทึก = ใส่หน้าตาที่เพิ่งบันทึก (ผู้หญิง + ชุดกระโปรง) พร้อมส่วนสูงจริง
  client.get("pkcreator:save")(p, JSON.stringify({ gender: "female" }));
  handlers.get("playerAppearanceChanged")(p, female, 9);
  await wait(30);
  const got = looks.pop();
  assert.deepStrictEqual([got.gender, got.gear[0].id, got.scale, got.scaleMode], ["female", "SkirtA", 1.06, "full"]);
  assert.strictEqual(S.heightOf("7101"), 106);
  // ยกเลิก (เลื่อนแล้วหรือไม่ได้เลื่อน) = ตัวไม่เคยเปลี่ยน ไม่ทำอะไร
  const n0 = looks.length, s0 = scales.length;
  S.openFor(p, null);
  client.get("pkcreator:height")(p, JSON.stringify({ pct: 96 }));
  client.get("pkcreator:cancel")(p, "{}");
  S.openFor(p, null);
  client.get("pkcreator:cancel")(p, "{}");
  await wait(20);
  assert.deepStrictEqual([looks.length, scales.length, S.heightOf("7101")], [n0, s0, 106]);
  // เกิดในโลก = รอ แล้วใส่หน้าตาที่บันทึก + ส่วนสูง
  handlers.get("hmp:spawn:complete")({ player: p });
  assert.strictEqual(looks.length, n0);
  await wait(80);
  assert.deepStrictEqual([looks[looks.length - 1].gender, looks[looks.length - 1].scale], ["female", 1.06]);
  // เกมตอบ error = setScale แทน + บอกในคอนโซล
  answer = "REBUILD_FAILED"; errors.length = 0; scales.length = 0;
  handlers.get("hmp:spawn:complete")({ player: p });
  await wait(80);
  assert.deepStrictEqual(scales.pop(), [1.06, "full"]);
  assert.ok(errors.some((e) => e.includes("REBUILD_FAILED")));
  answer = null;
  // ตัวละครใหม่: ระหว่างแต่งไม่ย่อขยาย · ปิดโดยไม่บันทึก = ไม่ทำอะไร
  const q = mkPlayer(72); const qs = []; q.setScale = (v, m) => qs.push([v, m]); q.setLook = () => { throw new Error("should not set look"); };
  S.openFor(q, null, { create: true });
  client.get("pkcreator:height")(q, JSON.stringify({ pct: 93 }));
  S.finish(q, false);
  await wait(10);
  assert.deepStrictEqual(qs, []);
  delete core.metadata.getCharacter;
});

test("คำสั่งแชต /creatorcam + หน้าแต่งตัวพัง = แจ้งในแชต", () => {
  const p = mkPlayer(13);
  chat.length = 0;
  handlers.get("chatCommand")(p, "/creatorcam", "creatorcam");
  assert.ok(last(p, "pkcreator:diag"), "asks the client");
  client.get("pkcreator:diag")(p, JSON.stringify({ open: false }));
  assert.ok(chat.some((c) => c[0] === 13 && c[1].includes("ยังไม่ได้เปิด")));
  client.get("pkcreator:diag")(p, JSON.stringify({ open: true, ready: true, lastKey: "Space", keyAgo: "1 วินาทีก่อน", camCalls: 4, camOk: true, height: 47, dist: 200, anchorOk: false, hasAt: true, rotate: "preview" }));
  assert.ok(chat.some((c) => c[0] === 13 && c[1].includes("ปุ่มล่าสุด: Space")));
  assert.ok(chat.some((c) => c[0] === 13 && c[1].includes("ความสูง 47") && c[1].includes("หมุนด้วย: preview")));
  chat.length = 0;
  client.get("pkcreator:clientError")(p, JSON.stringify({ msg: "set camera failed: boom" }));
  client.get("pkcreator:clientError")(p, JSON.stringify({ msg: "set camera failed: boom" }));
  assert.strictEqual(chat.filter((c) => c[0] === 13 && c[1].includes("set camera failed")).length, 1, "no spam");
});

test("คำสั่งแชต /แต่งตัวใหม่ <ID>: ต้องมีสิทธิ์ · เปิดให้ผู้เล่น", () => {
  const p = players.find((x) => x.id === 12);
  chat.length = 0;
  handlers.get("chatCommand")(p, "/แต่งตัวใหม่ 12", "แต่งตัวใหม่");
  assert.ok(chat[0][1].includes("ไม่มีสิทธิ์"));
  const helper = players.find((x) => x.id === 8);
  handlers.get("chatCommand")(helper, "/แต่งตัวใหม่", "แต่งตัวใหม่");
  assert.ok(chat[1][1].includes("พิมพ์ /แต่งตัวใหม่"));
  handlers.get("chatCommand")(helper, "/แต่งตัวใหม่ 12", "แต่งตัวใหม่");
  assert.ok(S.sessions.has(12));
  assert.ok(last(p, "pkcreator:open"));
  client.get("pkcreator:cancel")(p);
});

test("ไฟล์ตั้งค่าเสีย: ใช้ค่าเริ่มต้นและเก็บไฟล์เดิมเป็น .bad", () => {
  const c = S.cleanSettings({ hour: "x", camera: "zzz", hidden: ["face", "bad", "face"], thai: false, thaiRequired: true, spot: { x: "a" } });
  assert.strictEqual(c.hour, 12);
  assert.strictEqual(c.camera, "mid");
  assert.deepStrictEqual(c.hidden, ["face"]);
  assert.strictEqual(c.thaiRequired, false);
  assert.strictEqual(c.spot, null);
  assert.strictEqual(S.cleanThai("a\u0000<b>c"), "abc");
});

const joinReady = (p) => { handlers.get("hmp:session:ready")({ player: p }); handlers.get("worldReady")(p); handlers.get("loadingFinished")(p); };

test("เข้าเกม: Foundations ยังเปิดหน้าเลือกตัวละครอยู่ = ระบบเราไม่ทำงาน + ขึ้น error", async () => {
  const p = mkPlayer(20);
  accounts.set(20, { id: 500, chars: [{ id: 11, name: "Lyn Nora", updatedAt: "2026-01-01" }], last: 11 });
  errors.length = 0;
  joinReady(p);
  await wait(30);
  assert.ok(!selects.some((x) => x[0] === 20));
  assert.ok(errors.some((e) => e.includes("autoOpenOnJoin")));
  assert.strictEqual(S.foundationsSelectorOff(), false);
});

test("เข้าเกม: มีตัวละคร = เข้าตัวล่าสุด · v1.14.0 ไม่เขียนทับจุดล่าสุด (เกิดตรงที่ออกเกม)", async () => {
  fs.writeFileSync(path.join(FND, "hmp-characters.json"), JSON.stringify({ autoOpenOnJoin: false }));
  fs.writeFileSync(path.join(FND, "hmp-spawn.json"), JSON.stringify({ showSelector: false }));
  assert.strictEqual(S.foundationsSelectorOff(), true);
  assert.strictEqual(S.spawnSelectorOff(), true);
  const p = mkPlayer(21);
  accounts.set(21, { id: 501, chars: [{ id: 10, name: "Old", updatedAt: "2025-01-01" }, { id: 11, name: "Lyn Nora", updatedAt: "2026-01-01" }], last: 11 });
  metaCalls.length = 0;
  joinReady(p);
  await wait(30);
  assert.deepStrictEqual(selects.pop(), [21, 11]);
  assert.ok(!metaCalls.some((c) => c[1] === "hmp-spawn:last-location"), "ไม่พาไปห้องนั่งเล่นตอนเข้าเกม");
  // ส่งซ้ำไม่เลือกซ้ำ
  joinReady(p);
  await wait(10);
  assert.ok(!selects.some((x) => x[0] === 21));
});

test("เข้าเกม: ยังไม่มีตัวละคร = เปิดหน้าของเราแบบสร้างใหม่ · บันทึก = สร้างตัวละคร + เข้าเกม", async () => {
  const p = mkPlayer(22);
  p.appearanceRevision = 3;
  accounts.set(22, { id: 502, chars: [], last: undefined });
  joinReady(p);
  await wait(30);
  const o = last(p, "pkcreator:open");
  assert.ok(o && o[1].create === true);
  assert.strictEqual(o[1].name, "");
  // ข้ามไม่ได้
  client.get("pkcreator:skip")(p);
  assert.ok(S.sessions.has(22));
  // ชื่อไม่ครบ / ไม่เลือกหอ
  client.get("pkcreator:save")(p, JSON.stringify({ first: "Harry", last: "" }));
  assert.ok(!last(p, "pkcreator:commit"));
  client.get("pkcreator:save")(p, JSON.stringify({ first: "Harry", last: "Potter", needPronoun: true }));
  assert.ok(!last(p, "pkcreator:commit"));
  // v1.6.0 ตัวละครใหม่ต้องมีวันเกิด + สัญชาติ
  client.get("pkcreator:save")(p, JSON.stringify({ first: "Harry", last: "Potter", pronoun: "wizard", needPronoun: true, thai: "แฮร์รี่" }));
  assert.ok(!last(p, "pkcreator:commit"));
  assert.match(last(p, "pkcreator:toast")[1].msg, /วันเกิด/);
  client.get("pkcreator:save")(p, JSON.stringify({ first: "Harry", last: "Potter", pronoun: "wizard", needPronoun: true, birthDay: 30, birthMonth: 2, nationality: "Thai" }));
  assert.ok(!last(p, "pkcreator:commit"), "30 กุมภาพันธ์ไม่มี");
  client.get("pkcreator:save")(p, JSON.stringify({ first: "Harry", last: "Potter", pronoun: "wizard", needPronoun: true, birthDay: 31, birthMonth: 7, nationality: "Martian" }));
  assert.ok(!last(p, "pkcreator:commit"));
  assert.match(last(p, "pkcreator:toast")[1].msg, /สัญชาติ/);
  emitted.length = 0;
  client.get("pkcreator:save")(p, JSON.stringify({ first: "Harry1 ", last: "Potter", pronoun: "wizard", needPronoun: true, thai: "แฮร์รี่", birthDay: 31, birthMonth: 7, nationality: "British" }));
  assert.deepStrictEqual(last(p, "pkcreator:commit")[1], { first: "Harry", last: "Potter" });
  // revision เก่าไม่นับ
  handlers.get("playerAppearanceChanged")(p, { version: 5, presets: { a: 1 }, gear: [] }, 3);
  await wait(10);
  assert.strictEqual(accounts.get(22).chars.length, 0);
  memberships.set(nextChar + 1, "gryffindor");
  errors.length = 0;
  handlers.get("playerAppearanceChanged")(p, { version: 5, presets: { a: 1 }, gear: [] }, 4);
  await wait(30);
  const made = accounts.get(22).chars[0];
  assert.strictEqual(made.name, "Harry Potter");
  assert.deepStrictEqual(metaCalls.find((c) => c[0] === made.id && c[1] === "look")[2], { version: 5, presets: { a: 1 }, gear: [], pronoun: "wizard" });
  assert.deepStrictEqual(metaCalls.find((c) => c[0] === made.id && c[1] === "nameTh")[2], "แฮร์รี่");
  assert.deepStrictEqual(selects.pop(), [22, made.id]);
  assert.strictEqual(accounts.get(22).last, made.id);
  assert.ok(S.chars()[String(made.id)].t);
  assert.deepStrictEqual(exportsMap.get("api").profileOf(made.id), { birthDay: 31, birthMonth: 7, nationality: "British" });
  assert.deepStrictEqual(metaCalls.find((c) => c[0] === made.id && c[1] === "profile")[2], { birthDay: 31, birthMonth: 7, nationality: "British" });
  assert.deepStrictEqual(emitted.find((e) => e[0] === "pkcreator:profile"), ["pkcreator:profile", { characterId: made.id }]);
  assert.ok(errors.some((e) => e.includes("new character spawn point is not set")), "บอกแอดมินว่ายังไม่ได้ตั้งจุดเกิดตัวละครใหม่");
  assert.ok(!S.sessions.has(22));
  assert.strictEqual(p.virtualWorld, 0);
});

test("เข้าเกม: สร้างตัวละครไม่สำเร็จ / ปิดหน้ากลางคัน = เปิดหน้าเลือกตัวละครของ Foundations ให้", async () => {
  const p = mkPlayer(23);
  accounts.set(23, { id: 503, chars: [] });
  joinReady(p);
  await wait(30);
  uiOpens.length = 0; errors.length = 0;
  const create = core.characters.create;
  core.characters.create = async () => { throw new Error("slots full"); };
  client.get("pkcreator:save")(p, JSON.stringify({ first: "A", last: "B", birthDay: 1, birthMonth: 1, nationality: "Thai" }));
  handlers.get("playerAppearanceChanged")(p, { version: 5, presets: {}, gear: [] }, 9);
  await wait(30);
  core.characters.create = create;
  assert.ok(errors.some((e) => e.includes("slots full")));
  assert.deepStrictEqual(uiOpens.pop(), [23, "join"]);
  assert.ok(!S.sessions.has(23));
  const q = mkPlayer(24);
  accounts.set(24, { id: 504, chars: [] });
  joinReady(q);
  await wait(30);
  client.get("pkcreator:cancel")(q);
  await wait(10);
  assert.deepStrictEqual(uiOpens.pop(), [24, "join"]);
});

test("เปลี่ยนตัวละครทาง /characters: v1.14.0 ไม่ยุ่งจุดเกิด (เกิดตรงที่ออกเกม)", async () => {
  assert.ok(!handlers.get("hmp:character:loading"), "ไม่ฟังตอนโหลดตัวละครแล้ว");
  metaCalls.length = 0;
  assert.strictEqual(await S.prepareSpawn(11), false);
  assert.strictEqual(await S.prepareSpawn(902), false);
  assert.ok(!metaCalls.length);
});

test("รีสกินตัวละครเดิม (แอดมิน id เป็นข้อความ): แต่งตรงที่ยืน ไม่วาร์ปไป ไม่วาร์ปกลับ · ตกแมปหลังปิด = พากลับ", async () => {
  const p = mkPlayer(31);
  loaded(p, 3101, "2020-01-01T00:00:00Z");
  const admin = mkPlayer(32);
  perms.set(32, new Set(["Portkey_creator.open"]));
  const r = pages.get("pkcreator").act(admin, "openFor", { id: "31" });
  assert.strictEqual(typeof r, "string");
  assert.strictEqual(p.teleports.length, 0, "ไม่วาร์ปไปจุดสร้าง");
  assert.strictEqual(last(p, "pkcreator:open")[1].spot, null);
  client.get("pkcreator:skip")(p, JSON.stringify({ thai: "ทดสอบ" }));
  assert.ok(last(p, "pkcreator:close"));
  assert.strictEqual(p.teleports.length, 0, "ไม่วาร์ปกลับ");
  // ตกแมป: ขอให้พากลับภายในเวลา
  chat.length = 0;
  client.get("pkcreator:fell")(p, JSON.stringify({ x: 12, y: 22, z: 400, yaw: 90 }));
  assert.deepStrictEqual(p.teleports[0], { x: 12, y: 22, z: 400, yaw: 90 });
  assert.ok(chat.some((c) => c[0] === 31 && /ตกแมป/.test(c[1])));
  // ขอซ้ำ = ไม่ทำ (ใช้ได้ครั้งเดียวต่อการปิด)
  client.get("pkcreator:fell")(p, JSON.stringify({ x: 12, y: 22, z: 400 }));
  assert.strictEqual(p.teleports.length, 1);
});

test("ตกแมป: ไม่ได้เพิ่งปิดหน้า / จุดไกลเกิน 10 ม. = ไม่พากลับ", () => {
  const p = mkPlayer(33);
  loaded(p, 3301, "2020-01-01T00:00:00Z");
  client.get("pkcreator:fell")(p, JSON.stringify({ x: 10, y: 20, z: 400 }));
  assert.strictEqual(p.teleports.length, 0, "ไม่ได้เปิดหน้าแต่งตัวมาก่อน");
  S.openFor(p, null);
  client.get("pkcreator:cancel")(p);
  errors.length = 0;
  client.get("pkcreator:fell")(p, JSON.stringify({ x: 5000, y: 20, z: 400 }));
  assert.strictEqual(p.teleports.length, 0);
  assert.ok(errors.some((e) => e.includes("too far")));
});

test("ตัวละครใหม่ (fresh) ยังวาร์ปไปจุดสร้าง แล้วพากลับที่เดิม", () => {
  const p = mkPlayer(34);
  loaded(p, 3401, null);
  S.openFor(p, null, { fresh: true });
  assert.deepStrictEqual(p.teleports[0], { x: 1180, y: -3402, z: 845 + 95, yaw: 270 });
  assert.ok(last(p, "pkcreator:open")[1].spot);
  client.get("pkcreator:cancel")(p);
  assert.deepStrictEqual(p.teleports[1], { x: 10, y: 20, z: 395, yaw: 0 });
});

test("v1.3.0 จดหมายตอบรับ: แต่งตัวใหม่ (แอดมิน) ไม่ขึ้น · ตัวละครใหม่ขึ้น · แอดมินปิดได้ · /checkcreator บอกสถานะ", () => {
  const admin = players.find((p) => p.id === 1);
  const p = mkPlayer(35);
  loaded(p, 3501, Date.now());
  S.openFor(p, null);
  assert.strictEqual(last(p, "pkcreator:open")[1].letter, false, "รีสกินตัวเดิม = ไม่มีจดหมาย");
  client.get("pkcreator:cancel")(p);
  S.openFor(p, null, { fresh: true });
  assert.strictEqual(last(p, "pkcreator:open")[1].letter, true);
  client.get("pkcreator:cancel")(p);
  assert.strictEqual(S.settings().letter, true, "ค่าเริ่มต้นเปิด");
  pages.get("pkcreator").act(admin, "toggle", { key: "letter" });
  assert.strictEqual(S.settings().letter, false);
  S.openFor(p, null, { fresh: true });
  assert.strictEqual(last(p, "pkcreator:open")[1].letter, false, "แอดมินปิดแล้ว = ไม่มีจดหมาย");
  client.get("pkcreator:cancel")(p);
  pages.get("pkcreator").act(admin, "toggle", { key: "letter" });
  assert.strictEqual(S.settings().letter, true);
});

test("v1.3.1 กดเสร็จสิ้นแล้วกลับมิติ 0 แม้เซิร์ฟอ่านค่ามิติไม่ได้ (ยังไม่มีตัวละคร)", async () => {
  const p = mkPlayer(41);
  const calls = [];
  Object.defineProperty(p, "virtualWorld", { get: () => undefined, set() {} });   // อ่านค่ามิติไม่ได้
  p.setVirtualWorld = (w) => calls.push(w);
  loaded(p, 4101, "2020-01-01T00:00:00Z");
  S.openFor(p, null);
  assert.strictEqual(calls[0], 5000041, "ย้ายไปมิติส่วนตัว");
  client.get("pkcreator:cancel")(p);
  assert.strictEqual(calls[calls.length - 1], 0, "ปิดแล้วกลับมิติ 0");
});

test("v1.3.1 อยู่มิติของระบบอื่น (เช่น หอพัก): ปิดหน้าแล้วไม่ไปยุ่ง", () => {
  const p = mkPlayer(42);
  p.virtualWorld = 777;
  loaded(p, 4201, "2020-01-01T00:00:00Z");
  S.openFor(p, null);
  client.get("pkcreator:cancel")(p);
  assert.strictEqual(p.virtualWorld, 777);
});

test("v1.3.1 เกิดในโลกแล้วยังค้างในมิติส่วนตัว (ไม่ได้แต่งอยู่) = ย้ายกลับ 0", () => {
  const p = mkPlayer(43);
  p.virtualWorld = 5000043;
  loaded(p, 4301, "2020-01-01T00:00:00Z");
  errors.length = 0;
  spawn(p);
  assert.strictEqual(p.virtualWorld, 0);
  assert.ok(errors.some((e) => e.includes("spawned inside creator world")));
});

test("v1.3.1 /มิติหลัก: ค้างมิติหน้าสร้าง = กลับ 0 · อยู่ 0 แล้วบอก · มิติระบบอื่นไม่ย้าย · แอดมินย้ายคนอื่นได้", () => {
  const p = mkPlayer(44), admin = mkPlayer(45);
  const cmd = (who, msg, c) => handlers.get("chatCommand")(who, msg, c);
  p.virtualWorld = 5000044; chat.length = 0;
  cmd(p, "/มิติหลัก", "มิติหลัก");
  assert.strictEqual(p.virtualWorld, 0);
  assert.ok(chat.some((c) => c[0] === 44 && /กลับมามิติหลักแล้ว/.test(c[1])));
  cmd(p, "/resetworld", "resetworld");
  assert.ok(chat.some((c) => c[0] === 44 && /อยู่มิติหลักอยู่แล้ว/.test(c[1])));
  p.virtualWorld = 777;
  cmd(p, "/มิติหลัก", "มิติหลัก");
  assert.strictEqual(p.virtualWorld, 777, "มิติระบบอื่น ผู้เล่นย้ายเองไม่ได้");
  cmd(p, "/มิติหลัก 45", "มิติหลัก");
  assert.ok(chat.some((c) => c[0] === 44 && /เฉพาะแอดมิน/.test(c[1])));
  perms.set(45, new Set(["Portkey_creator.open"]));
  cmd(admin, "/มิติหลัก 44", "มิติหลัก");
  assert.strictEqual(p.virtualWorld, 0, "แอดมินย้ายได้");
  assert.ok(chat.some((c) => c[0] === 44 && /แอดมินย้ายคุณ/.test(c[1])));
  // /checkcreator บอกมิติ
  chat.length = 0;
  cmd(p, "/checkcreator", "checkcreator");
  assert.ok(chat.some((c) => c[0] === 44 && /มิติ 0 ✅/.test(c[1])));
});

test("v1.3.1 ปิดหน้า (แต่งตรงที่ยืน): วางลงพื้นตรงที่ยืนครั้งเดียว · จุดไกลเกิน = ไม่ทำ", () => {
  const p = mkPlayer(46);
  loaded(p, 4601, "2020-01-01T00:00:00Z");
  S.openFor(p, null);
  client.get("pkcreator:cancel")(p);
  client.get("pkcreator:settle")(p, JSON.stringify({ x: 11, y: 21, z: 450, yaw: 10 }));
  assert.deepStrictEqual(p.teleports[0], { x: 11, y: 21, z: 450, yaw: 10 });
  client.get("pkcreator:settle")(p, JSON.stringify({ x: 11, y: 21, z: 450 }));
  assert.strictEqual(p.teleports.length, 1, "ครั้งเดียวต่อการปิด");
  const q = mkPlayer(47);
  loaded(q, 4701, "2020-01-01T00:00:00Z");
  S.openFor(q, null);
  client.get("pkcreator:cancel")(q);
  client.get("pkcreator:settle")(q, JSON.stringify({ x: 9000, y: 21, z: 450 }));
  assert.strictEqual(q.teleports.length, 0);
});

test("v1.3.6 restart ตอนผู้เล่นออนไลน์: ไม่ได้รับสัญญาณโหลดตัวละคร ก็เปิดแต่งตัวใหม่ได้ (ถาม Foundations) · ไม่มีตัวละครจริง = บอกให้เข้าใหม่", () => {
  const p = mkPlayer(48);
  accounts.set(48, { id: 4800, chars: [{ id: 4801, name: "Ann Lee", createdAt: "2020-01-01T00:00:00Z" }], active: { id: 4801, name: "Ann Lee", createdAt: "2020-01-01T00:00:00Z" } });
  S.charOf.delete(48);
  const r = S.openFor(p, null);
  assert.ok(!(r && r.error), JSON.stringify(r));
  assert.strictEqual(S.charOf.get(48), "4801");
  assert.strictEqual(p.teleports.length, 0, "ตัวละครเดิม = แต่งตรงที่ยืน");
  client.get("pkcreator:cancel")(p);
  const q = mkPlayer(49);
  accounts.set(49, { id: 4900, chars: [], active: null });
  const r2 = S.openFor(q, null);
  assert.match(r2.error, /ยังไม่ได้เลือกตัวละคร/);
  const z = mkPlayer(50);
  accounts.set(50, { id: 5000, chars: [], active: { id: 5001, name: "Zed Ko" } });
  S.learnAll();
  assert.strictEqual(S.charOf.get(50), "5001");
  assert.ok(S.spawned.has(50), "คนที่ออนไลน์อยู่ถือว่าเกิดในโลกแล้ว");
});

test("v1.4.0 จุดเข้าเซิร์ฟ: ตั้งตรงที่ยืน = World.setSpawn · นอก Overland ไม่รับ · ลบ = คืนจุดเดิม", () => {
  const before = { position: { x: 1, y: 2, z: 3 }, yaw: 0 };
  global.World = { spawn: before, setSpawn(sp) { this.spawn = sp; return !!(sp === null || (sp && sp.position)); } };
  const admin = players.find((x) => x.id === 1);
  const page = pages.get("pkcreator");
  admin.location = () => ({ areaId: "Overland" });
  page.act(admin, "pointHere", { key: "join" });
  client.get("pkcreator:where")(admin, JSON.stringify({ x: 500, y: 600, z: 700, yaw: 45 }));
  assert.deepStrictEqual(S.settings().points.join, { x: 500, y: 600, z: 700, yaw: 45, name: "จุดเข้าเซิร์ฟ", areaId: "Overland" });
  assert.deepStrictEqual(World.spawn, { position: { x: 500, y: 600, z: 795 }, yaw: 45 });
  assert.strictEqual(S.joinState().ok, true);
  assert.strictEqual(S.pageState(admin).join.ok, true);
  // แมปอื่น = ไม่รับ จุดเดิมยังอยู่
  notes.length = 0;
  admin.location = () => ({ areaId: "RoomOfRequirement" });
  page.act(admin, "pointHere", { key: "join" });
  client.get("pkcreator:where")(admin, JSON.stringify({ x: 1, y: 1, z: 1 }));
  assert.strictEqual(S.settings().points.join.x, 500);
  assert.ok(notes.some((n) => n[2] === false && /Overland/.test(n[1])));
  // วาร์ปไปดู / ลบ
  assert.match(page.act(admin, "pointGo", { key: "join" }), /วาร์ป/);
  assert.ok(page.act(admin, "pointGo", { key: "newChar" }).error);
  page.act(admin, "pointClear", { key: "join" });
  assert.strictEqual(S.settings().points.join, undefined);
  assert.deepStrictEqual(World.spawn, before, "คืนจุดเดิมของเกม / hmp-spawn");
  assert.ok(page.act(admin, "pointHere", { key: "nope" }).error);
});
test("v1.25.0 📍 จุดเล่นเสียง 1 จุด ลงทะเบียนกับ Portkey_Effects · ส่งไปกับ pkcreator:open", async () => {
  await wait(1700);
  const r = fxFake.regs.at(-1); assert.ok(r, "registered"); assert.strictEqual(r[0], "Portkey_creator"); assert.strictEqual(r[1].map((x) => x.k).join(), "flip");
  assert.match(r[1][0].def, /^\/Portkey_creator\/ui\/letter\/page-flip\.mp3$/);
  const p = mkPlayer(77); loaded(p, 177, null); client.get("pkcreator:sawCreator")(p); spawn(p); await wait(2700);
  const o = last(p, "pkcreator:open"); assert.ok(o, "opened"); assert.deepStrictEqual((typeof o[1] === "string" ? JSON.parse(o[1]) : o[1]).snds, { flip: "wwise:ui_page_Play" });
});
test("v1.24.0 ชื่อสถานที่ของจุด: อยู่ในเขต · ใกล้ · ไกล = พิกัด · แมปอื่น · ไม่มี sixski-warp", () => {
  const admin = players.find((x) => x.id === 1), page = pages.get("pkcreator"), at = (x, areaId = "Overland") => { admin.location = () => ({ areaId }); page.act(admin, "pointHere", { key: "newChar" }); client.get("pkcreator:where")(admin, JSON.stringify({ x, y: 0, z: 0, yaw: 0 })); return page.state(admin).points[1].place; };
  assert.strictEqual(at(0), "พิกัด 0, 0, 0");
  warpFake = { areas: () => [{ id: "h", name: "ห้องโถงใหญ่", x: 0, y: 0, z: 0, r: 30 }], pins: () => [{ id: "s", name: "สถานีรถไฟ", x: 20000, y: 0, z: 0 }] };
  assert.strictEqual(at(2900), "ห้องโถงใหญ่"); assert.strictEqual(at(9000), "ใกล้ห้องโถงใหญ่"); assert.strictEqual(at(18000), "สถานีรถไฟ"); assert.strictEqual(at(90000), "พิกัด 90000, 0, 0"); assert.strictEqual(at(0, "Dungeon9"), "แผนที่ Dungeon9");
  warpFake = null; page.act(admin, "pointClear", { key: "newChar" }); assert.strictEqual(page.state(admin).points[1].place, "");
});
test("v1.16.0 ไม่ตั้งจุดฟื้นเองแล้ว (sixski-hud ทำที่เดียว) · ตัวละครใหม่ = จุดเกิดตัวละครใหม่", async () => {
  const admin = players.find((x) => x.id === 1);
  const page = pages.get("pkcreator");
  admin.location = () => ({ areaId: "Overland" });
  for (const [t, d] of [["roomHere", { house: "ravenclaw" }], ["pointHere", { key: "noHouse" }], ["toggle", { key: "houseSpawn" }]]) assert.ok((page.act(admin, t, d) || {}).error, t);
  const st = page.state(admin); assert.ok(!st.rooms && st.s.houseSpawn === undefined && st.points.length === 2);
  page.act(admin, "pointHere", { key: "newChar" });
  client.get("pkcreator:where")(admin, JSON.stringify({ x: 40, y: 50, z: 60, yaw: 90 }));
  const p = mkPlayer(61); let sets = 0; p.setSpawn = () => { sets++; return true; };
  loaded(p, 11, "2020-01-01T00:00:00Z"); handlers.get("hmp:spawn:complete")({ player: p });
  for (const e of ["playerDied", "playerDowned"]) { const h = handlers.get(e); if (h) h(p); }
  await wait(20); assert.strictEqual(sets, 0); assert.strictEqual(p.teleports.length, 0, "เข้าเกมแล้วไม่วาร์ปไปไหน");
  // ตัวละครใหม่ = จุดเกิดตัวละครใหม่ · เกิดไกล = วาร์ปไปให้ · ใกล้แล้ว = ไม่วาร์ป
  metaCalls.length = 0;
  assert.strictEqual(await S.prepareSpawn(8801, { fresh: true }), true);
  assert.deepStrictEqual(metaCalls.find((c) => c[0] === 8801 && c[1] === "hmp-spawn:last-location")[2], { x: 40, y: 50, z: 155, yaw: 90, areaId: "Overland" });
  const n = mkPlayer(63); n.position = { x: 9000, y: 9000, z: 500 };
  S.checkFreshArrive(n, "8801");
  assert.deepStrictEqual(n.teleports.pop(), { x: 40, y: 50, z: 155, yaw: 90 });
  await S.prepareSpawn(8802, { fresh: true });
  const m = mkPlayer(64); m.position = { x: 45, y: 55, z: 155 };
  S.checkFreshArrive(m, "8802");
  assert.strictEqual(m.teleports.length, 0);
  S.checkFreshArrive(m, "8802");
  assert.strictEqual(m.teleports.length, 0, "ครั้งเดียว");
  page.act(admin, "pointClear", { key: "newChar" });
  assert.strictEqual(await S.prepareSpawn(8803, { fresh: true }), false);
});

test("v1.14.0 บั๊กตัวละครใหม่ไปโผล่ห้องโถง: หลังบันทึก จุดล่าสุดยังเป็นจุดเกิดตัวละครใหม่ ไม่ถูกเขียนทับ", async () => {
  const admin = players.find((x) => x.id === 1);
  const page = pages.get("pkcreator");
  admin.location = () => ({ areaId: "Overland" });
  page.act(admin, "pointHere", { key: "newChar" });
  client.get("pkcreator:where")(admin, JSON.stringify({ x: 7, y: 8, z: 9, yaw: 0 }));
  metaCalls.length = 0;
  await S.prepareSpawn(8810, { fresh: true });
  // Foundations โหลดตัวละคร (ไม่มีบ้าน) = เราไม่เขียนอะไรเพิ่ม
  const h = handlers.get("hmp:character:loading"); if (h) h({ character: { id: 8810 } });
  await wait(20);
  const w = metaCalls.filter((c) => c[0] === 8810 && c[1] === "hmp-spawn:last-location");
  assert.strictEqual(w.length, 1);
  assert.strictEqual(w[0][2].x, 7);
  page.act(admin, "pointClear", { key: "newChar" });
});

test("v1.10.0 สร้างตัวละครใหม่ จดลง Log ของเว็บ (ผูกเลขตัวละคร) · แต่งตัวใหม่ไม่จด", () => {
  const n = webLog.filter((x) => x[0] === "charNew"); assert.ok(n.length > 0); assert.ok(n.every((x) => x[1] && x[3].name && /^c\d+$/.test(x[3].who))); assert.ok(!n.some((x) => x[3].who === "c101"));
});

test("v1.12.0 แบบสำเร็จรูปที่ให้เลือก: ตั้งในเมนูแอดมิน · จัดรูปเลข · ผิดรูป = แจ้ง · ส่งให้ผู้เล่นเป็นเลขเริ่ม 0 · ล้างค่า = ทุกแบบ", () => {
  assert.strictEqual(S.cleanPresets("31-34,1-5"), "1-5, 31-34");
  assert.strictEqual(S.cleanPresets("1 2 3 7"), "1-3, 7");
  assert.strictEqual(S.cleanPresets(""), "");
  assert.strictEqual(S.cleanPresets("5-1"), null);
  assert.strictEqual(S.cleanPresets("abc"), null);
  const admin = players.find((x) => x.id === 1);
  assert.ok(S.pageAct(admin, "presets", { text: "x" }).error);
  assert.match(S.pageAct(admin, "presets", { text: "1-5, 31-34" }), /1-5, 31-34/);
  const p = mkPlayer(17);
  loaded(p, 1701, Date.now() - 1e9);
  S.openFor(p, null);
  assert.deepStrictEqual(last(p, "pkcreator:open")[1].presets, [0, 1, 2, 3, 4, 30, 31, 32, 33]);
  S.finish(p, false);
  chat.length = 0;
  handlers.get("chatCommand")(admin, "/checkcreator", "checkcreator");
  assert.ok(chat.some((c) => c[0] === 1 && c[1].includes("แบบสำเร็จรูปที่ให้เลือก: 1-5, 31-34")));
  assert.match(S.pageAct(admin, "presets", { text: "" }), /ทุกแบบ/);
  S.openFor(p, null);
  assert.strictEqual(last(p, "pkcreator:open")[1].presets, null);
  S.finish(p, false);
});

// ---- v1.13.0 แปลงร่าง ----
const GIRL = { version: 5, gender: "female", pronoun: "witch", presets: { preset: "BodyFemale01", hairStyle: "HF1" }, scale: 1 };
const BOY = { version: 5, gender: "male", pronoun: "witch", presets: { preset: "BodyMale03", hairStyle: "HM9" }, scale: 1.04 };
function mkForm(id, cid) {
  const p = mkPlayer(id); p.look = JSON.parse(JSON.stringify(GIRL)); p.gender = "female"; p.sets = [];
  p.getLook = () => p.look; p.setScale = () => {};
  p.setLook = (l, cb) => { p.sets.push(l); if (p.refuse) return cb({ code: "TIMEOUT" }); setTimeout(() => { p.look = JSON.parse(JSON.stringify(l)); cb(null, { revision: 2 }); handlers.get("playerAppearanceChanged")(p, l, 2); }, 5); };
  loaded(p, cid, "2020-01-01T00:00:00Z"); perms.set(id, new Set(["Portkey_creator.open"]));
  return p;
}
const commitAs = (p, look, d = {}) => { client.get("pkcreator:save")(p, JSON.stringify(d)); p.look = JSON.parse(JSON.stringify(look)); handlers.get("playerAppearanceChanged")(p, look, 3); };
const page = () => pages.get("pkcreator");
test("v1.20.0 ใส่หน้าตากลับ = ใช้ชุดที่ใส่อยู่ตอนนั้น ไม่เอาชุดเก่าที่ติดมากับหน้าตา", async () => {
  const p = mkForm(520, 5200);
  p.look.gear = ["GA_Outfit_014"]; p.look.house = "Ravenclaw"; p.look.hood = true;
  const bad = await S.putLook(p, { ...GIRL, gear: ["GA_Outfit_030"], faceGear: "GA_Face_004" }, 95);
  assert.strictEqual(bad, ""); const l = p.sets.at(-1);
  assert.deepStrictEqual([l.gear, l.house, l.hood, l.faceGear, l.scale], [["GA_Outfit_014"], "Ravenclaw", true, "GA_Face_004", 0.95]);
  p.look = { presets: {} }; await S.putLook(p, { ...GIRL, gear: ["GA_Outfit_030"] }, 100);
  assert.deepStrictEqual(p.sets.at(-1).gear, ["GA_Outfit_030"], "เกมยังไม่ส่งหน้าตา = ใช้ของที่บันทึก");
  const api = exportsMap.get("api"); assert.strictEqual(api.editing(p), false); S.sessions.set(520, {}); assert.strictEqual(api.editing(p), true); S.sessions.delete(520);
});
test("v1.13.0 แปลงร่าง: ครั้งแรกเปิดหน้าแต่งตัวอีกเพศ บันทึกแยก หน้าตาจริงไม่ถูกแตะ · กลับร่างเดิม · ครั้งสองแปลงเลย", async () => {
  const p = mkForm(501, 5001), n = metaCalls.length, before = JSON.stringify(S.chars()["5001"] || null);
  assert.strictEqual(page().state(p).form.to, "ชาย");
  assert.strictEqual(typeof page().act(p, "formOn", {}), "string");
  let o = last(p, "pkcreator:open")[1];
  assert.deepStrictEqual(o.form, { gender: "male", look: null, on: false }); assert.strictEqual(o.thaiRequired, false); assert.strictEqual(o.presets, null);
  assert.ok(page().act(p, "formOn", {}).error, "เปิดซ้อนไม่ได้");
  client.get("pkcreator:height")(p, JSON.stringify({ pct: 104 }));
  commitAs(p, BOY, { thai: "ปลอม", birthDay: 1, birthMonth: 1, nationality: "Thai" });
  await wait(20);
  assert.strictEqual(metaCalls.length, n, "ไม่เขียน Foundations"); assert.strictEqual(JSON.stringify(S.chars()["5001"] || null), before, "ชื่อ วันเกิด ส่วนสูงจริงไม่เปลี่ยน");
  const f = S.forms()["5001"]; assert.ok(f.on); assert.strictEqual(f.look.pronoun, "wizard"); assert.strictEqual(f.height, 104); assert.strictEqual(f.real.gender, "female"); assert.strictEqual(p.gender, "male");
  assert.ok(!S.sessions.has(501) && last(p, "pkcreator:close")); assert.ok(JSON.parse(fs.readFileSync(path.join(DATA, "forms.json"), "utf8"))["5001"].on);
  assert.ok(S.openFor(p, null).error, "แต่งแบบปกติไม่ได้ระหว่างแปลง"); assert.ok(page().act(p, "formOn", {}).error);
  assert.strictEqual(page().act(p, "formOff", {}), "กำลังกลับร่างเดิม…"); assert.ok(page().act(p, "formOff", {}).error, "กดซ้ำระหว่างรอ"); await wait(30);
  assert.strictEqual(p.look.gender, "female"); assert.strictEqual(p.look.presets.hairStyle, "HF1"); assert.strictEqual(p.look.scale, 1); assert.strictEqual(p.gender, "female"); assert.ok(!f.on);
  page().act(p, "formOn", {}); await wait(30);
  assert.strictEqual(p.look.presets.hairStyle, "HM9"); assert.strictEqual(p.look.scale, 1.04); assert.ok(f.on); assert.strictEqual(p.gender, "male"); assert.ok(!S.sessions.has(501));
  assert.strictEqual(metaCalls.length, n);
  // แต่งต่อระหว่างแปลง แล้วข้าม = ไม่เปลี่ยน
  page().act(p, "formEdit", {}); o = last(p, "pkcreator:open")[1]; assert.strictEqual(o.form.on, true); assert.strictEqual(o.height, 104);
  client.get("pkcreator:skip")(p); assert.ok(f.on && !S.sessions.has(501));
  page().act(p, "formOff", {}); await wait(30);
  page().act(p, "formEdit", {}); o = last(p, "pkcreator:open")[1]; assert.strictEqual(o.form.look.presets.hairStyle, "HM9"); client.get("pkcreator:cancel")(p); assert.ok(!f.on);
});
test("v1.13.0 แปลงร่าง: ไม่มีสิทธิ์ เกมไม่ตอบ หน้าตายังไม่มา = บอก ไม่ค้าง · คำสั่งแชต", async () => {
  const p = mkForm(502, 5002); perms.delete(502); assert.ok(page().act(p, "formOn", {}).error); perms.set(502, new Set(["Portkey_creator.open"]));
  p.look = { version: 5, presets: {} }; assert.ok(page().act(p, "formOn", {}).error); p.look = JSON.parse(JSON.stringify(GIRL));
  S.forms()["5002"] = { on: false, look: { ...BOY }, height: 100 }; p.refuse = true;
  const cmd = handlers.get("chatCommand"); cmd(p, "", "transform"); await wait(20);
  assert.ok(!S.forms()["5002"].on); assert.ok(chat.some((c) => c[0] === 502 && /แปลงร่างไม่สำเร็จ/.test(c[1])));
  p.refuse = false; cmd(p, "/แปลงร่าง", "แปลงร่าง"); await wait(20); assert.ok(S.forms()["5002"].on);
  p.refuse = true; cmd(p, "off", "transform"); await wait(20); assert.ok(S.forms()["5002"].on, "กลับไม่สำเร็จ = ยังจำว่าแปลงอยู่ กดใหม่ได้");
  p.refuse = false; cmd(p, "/แปลงร่าง กลับ", "แปลงร่าง"); await wait(20); assert.strictEqual(p.look.gender, "female");
  cmd(p, "", "checkcreator"); assert.ok(chat.some((c) => c[0] === 502 && /แปลงร่าง: ร่างจริง/.test(c[1])));
});
test("v1.13.0 ออกเกมทั้งที่แปลงร่าง: เข้าใหม่ = ร่างจริง · ระบบอื่นบันทึกทับ = ใส่คืน · ร้านตัดผมเก็บลงร่างแปลง", async () => {
  const p = mkForm(503, 5003); page().act(p, "formOn", {}); commitAs(p, BOY); await wait(10);
  const api = exportsMap.get("api"), cut = { ...BOY, presets: { ...BOY.presets, hairStyle: "HM2" } };
  assert.ok(api.formActive(p) && api.saveFormLook(p, cut)); assert.strictEqual(S.forms()["5003"].look.presets.hairStyle, "HM2");
  const saved = { 5003: cut }; core.metadata.getCharacter = async (cid) => saved[cid]; const n = metaCalls.length;
  handlers.get("playerDisconnect")(p); p.connected = false; await wait(10);
  assert.ok(metaCalls.length === n + 1 && metaCalls[n][1] === "look" && metaCalls[n][2].gender === "female", "ใส่หน้าตาจริงคืนใน Foundations"); saved[5003] = metaCalls[n][2];
  const q = mkForm(504, 5003); q.look = JSON.parse(JSON.stringify(cut)); spawn(q); await wait(4100);
  assert.strictEqual(q.look.gender, "female", "ยังเป็นร่างแปลง = ใส่ร่างจริงให้"); assert.ok(!S.forms()["5003"].on && !api.formActive(q)); assert.strictEqual(api.saveFormLook(q, GIRL), false);
  delete core.metadata.getCharacter;
});

// ---- v1.22.0 บัตรศัลยกรรม ----
const FACE = { version: 5, gender: "female", pronoun: "witch", presets: { preset: "BodyFemale01", faceShape: "F1", skin: "S1", eyeColour: "E1", marking2: "M0", marking1: "C1", hairStyle: "HF1" }, facialHair: "", voice: { tone: 0, pitch: 0 }, scale: 1 };
const withP = (o, x = {}) => ({ ...FACE, ...x, presets: { ...FACE.presets, ...o } });
function mkCard(id, cid, n = 1) { const p = mkForm(id, cid); p.look = JSON.parse(JSON.stringify(FACE)); perms.delete(id); cards.set(id, n); return p; }
const useIt = (p) => bagMenus.get("pkcreator_surgery").run(p, "surgery_card", "use");
const looksOf = (cid) => metaCalls.filter((x) => x[0] === cid && x[1] === "look").map((x) => x[2]);
test("v1.22.0 บัตรศัลยกรรม: ไอเท็มกับเมนูอยู่ในกระเป๋า · ใช้แล้วเปิดเฉพาะโหมดศัลยกรรม ยังไม่หักบัตร", () => {
  assert.strictEqual(bagItems.surgery_card.label, "บัตรศัลยกรรม");
  const m = bagMenus.get("pkcreator_surgery");
  const p = mkCard(601, 6001);
  assert.strictEqual(m.list(p, "surgery_card").length, 1); assert.strictEqual(m.list(p, "apple").length, 0);
  useIt(p);
  const o = last(p, "pkcreator:open")[1];
  assert.deepStrictEqual([o.surgery, o.create, o.thai, o.thaiRequired, o.profile, o.spot, o.hidden, o.form], [true, false, false, false, null, null, [], null]);
  assert.strictEqual(cards.get(601), 1);
  client.get("pkcreator:skip")(p); assert.ok(!S.sessions.has(601)); assert.strictEqual(cards.get(601), 1, "ยกเลิก = บัตรยังอยู่");
  const q = mkCard(602, 6002, 0); useIt(q); assert.ok(!S.sessions.has(602)); assert.ok(bagMsgs.some((x) => x[0] === 602 && x[2] === false));
});
test("v1.22.0 บันทึก: หักบัตร 1 ใบ เก็บเฉพาะหมวดศัลยกรรม + ส่วนสูง + เสียง · ชื่อ วันเกิด ผม ไม่เปลี่ยน", async () => {
  const p = mkCard(603, 6003, 2); useIt(p);
  client.get("pkcreator:height")(p, JSON.stringify({ pct: 106 }));
  client.get("pkcreator:save")(p, JSON.stringify({ thai: "ปลอม", pronoun: "wizard", first: "X", last: "Y", birthDay: 1, birthMonth: 1, nationality: "Thai" }));
  handlers.get("playerAppearanceChanged")(p, withP({}), 2);   // หน้าตาเดิม (เช่น ชุดเปลี่ยน) = ยังไม่ใช่อันที่แต่ง
  assert.strictEqual(cards.get(603), 2);
  const nu = withP({ faceShape: "F9", skin: "S4", eyeColour: "#112233", marking2: "M3", hairStyle: "HF7", marking1: "C5" }, { pronoun: "wizard", voice: { tone: 1, pitch: 2 }, facialHair: "B1" });
  p.look = nu; handlers.get("playerAppearanceChanged")(p, nu, 3); await wait(20);
  assert.strictEqual(cards.get(603), 1);
  const [l] = looksOf(6003); assert.strictEqual(looksOf(6003).length, 1);
  assert.deepStrictEqual(l.presets, { ...FACE.presets, faceShape: "F9", skin: "S4", eyeColour: "#112233", marking2: "M3" });
  assert.deepStrictEqual([l.gender, l.pronoun, l.facialHair, l.voice], ["female", "witch", "", { tone: 1, pitch: 2 }]);
  assert.strictEqual(S.chars()["6003"].height, 106); assert.ok(!S.chars()["6003"].thai && !S.chars()["6003"].profile);
  assert.ok(!metaCalls.some((x) => x[0] === 6003 && x[1] !== "look")); assert.ok(!S.sessions.has(603));
});
test("v1.22.0 เปลี่ยนเพศไม่ได้: ไม่บันทึก คืนหน้าตาเดิม บัตรยังอยู่", async () => {
  const p = mkCard(604, 6004); useIt(p);
  client.get("pkcreator:save")(p, "{}");
  const boy = withP({ preset: "BodyMale03", faceShape: "F2" }, { gender: "male", pronoun: "wizard" });
  p.look = boy; handlers.get("playerAppearanceChanged")(p, boy, 3); await wait(30);
  assert.strictEqual(cards.get(604), 1); assert.strictEqual(looksOf(6004).length, 0);
  assert.strictEqual(p.look.gender, "female"); assert.strictEqual(p.look.presets.faceShape, "F1"); assert.ok(!S.sessions.has(604));
});
test("v1.22.0 ไม่เปลี่ยนอะไร = บัตรยังอยู่ · เปลี่ยนแค่ส่วนสูง (เกมไม่ส่งหน้าตา) = บันทึกได้", async () => {
  const p = mkCard(605, 6005); useIt(p); client.get("pkcreator:save")(p, "{}"); await wait(120);
  assert.strictEqual(cards.get(605), 1); assert.strictEqual(looksOf(6005).length, 0); assert.ok(!S.sessions.has(605));
  useIt(p); client.get("pkcreator:height")(p, JSON.stringify({ pct: 95 })); client.get("pkcreator:save")(p, "{}"); await wait(120);
  assert.strictEqual(cards.get(605), 0); assert.strictEqual(S.chars()["6005"].height, 95);
});
test("v1.22.0 บัตรหายระหว่างแต่ง / ฐานข้อมูลล่ม / หลุด = ไม่เสียบัตรฟรี ไม่ได้หน้าใหม่ฟรี", async () => {
  const nu = withP({ faceShape: "F5" });
  const send = async (p) => { client.get("pkcreator:save")(p, "{}"); p.look = nu; handlers.get("playerAppearanceChanged")(p, nu, 3); };
  let p = mkCard(606, 6006); useIt(p); cards.set(606, 0); client.get("pkcreator:save")(p, "{}"); assert.ok(!last(p, "pkcreator:commit"), "ไม่มีบัตร = ไม่ให้บันทึก");
  cards.set(606, 1); client.get("pkcreator:save")(p, "{}"); cards.set(606, 0); p.look = nu; handlers.get("playerAppearanceChanged")(p, nu, 3); await wait(30);
  assert.strictEqual(looksOf(6006).length, 0); assert.strictEqual(p.look.presets.faceShape, "F1");
  p = mkCard(607, 6007); useIt(p); metaFail = true; await send(p); await wait(30); metaFail = false;
  assert.strictEqual(cards.get(607), 1, "คืนบัตร"); assert.strictEqual(p.look.presets.faceShape, "F1"); assert.ok(!S.sessions.has(607));
  p = mkCard(608, 6008); useIt(p); client.get("pkcreator:save")(p, "{}"); handlers.get("playerDisconnect")(p); p.connected = false; await wait(120);
  assert.strictEqual(cards.get(608), 1); assert.strictEqual(looksOf(6008).length, 0);
  p = mkCard(609, 6009); useIt(p); client.get("pkcreator:save")(p, "{}"); client.get("pkcreator:commitFailed")(p, "{}"); await wait(120);
  assert.strictEqual(cards.get(609), 1); assert.ok(!S.sessions.has(609));
});
test("v1.22.0 /checkcreator บอกสถานะบัตร · แอดมินสั่งแต่งตัวใหม่ยังได้ครบทุกหมวด", () => {
  const p = mkCard(610, 6010, 3); handlers.get("chatCommand")(p, "", "checkcreator");
  assert.ok(chat.some((c) => c[0] === 610 && /บัตรศัลยกรรม: ต่อกับกระเป๋าแล้ว ✅ · คุณมี 3 ใบ/.test(c[1])));
  assert.strictEqual(typeof S.openFor(p, null), "string"); assert.strictEqual(last(p, "pkcreator:open")[1].surgery, false); client.get("pkcreator:cancel")(p);
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); process.stdout.write(`✓ ${name}\n`); }
    catch (e) { failed++; process.stdout.write(`✗ ${name}\n  ${e && e.stack}\n`); }
  }
  // ไฟล์เสียตอนเปิด resource
  const bad = path.join(DATA, "settings.json");
  fs.writeFileSync(bad, "{oops");
  errors.length = 0;
  delete require.cache[require.resolve(path.join(__dirname, "..", "server", "main.js"))];
  const S2 = require(path.join(__dirname, "..", "server", "main.js"));
  try {
    assert.ok(errors.some((e) => e.includes("read settings.json failed")));
    assert.ok(fs.existsSync(bad + ".bad"));
    assert.strictEqual(S2.settings().hour, 12);
    process.stdout.write("✓ ไฟล์ settings.json เสียตอนเปิด: ขึ้น error + เก็บ .bad\n");
  } catch (e) { failed++; process.stdout.write(`✗ ไฟล์เสียตอนเปิด\n  ${e.stack}\n`); }
  console.error = origError;
  { // v1.16.0 ไฟล์เดิมที่ตั้งห้องนั่งเล่นไว้: สำรองครั้งเดียว แล้วล้างค่าที่ไม่ใช้ · จุดเกิดตัวละครใหม่ยังอยู่
    const sf = path.join(DATA, "settings.json"), bk = path.join(DATA, "settings.before-1.16.0.json"), key = require.resolve("../server/main.js"), pt = { x: 1, y: 2, z: 3, yaw: 0, name: "a", areaId: "Overland" };
    fs.writeFileSync(sf, JSON.stringify({ installedAt: 5, houseSpawn: true, commonRooms: { ravenclaw: pt }, points: { newChar: pt, noHouse: pt } }));
    delete require.cache[key]; require(key);
    const now = JSON.parse(fs.readFileSync(sf, "utf8")), was = JSON.parse(fs.readFileSync(bk, "utf8"));
    assert.deepStrictEqual([Object.keys(now.points), now.commonRooms, now.houseSpawn, was.commonRooms.ravenclaw.x, was.points.noHouse.x], [["newChar"], undefined, undefined, 1, 1]);
    fs.rmSync(bk); delete require.cache[key]; require(key); assert.ok(!fs.existsSync(bk), "ครั้งเดียว");
    process.stdout.write("✓ v1.16.0 ย้ายไฟล์ตั้งค่าเดิม + สำรองพิกัด\n");
  }
  fs.rmSync(DATA, { recursive: true, force: true });
  fs.rmSync(FND, { recursive: true, force: true });
  process.stdout.write(`\nserver: ${tests.length + 1 - failed}/${tests.length + 1} passed\n`);
  process.exit(failed ? 1 : 0);
})();
