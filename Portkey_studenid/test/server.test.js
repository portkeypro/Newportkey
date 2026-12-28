// เทสจำลองเซิร์ฟ: node test/server.test.js · กระเป๋าเก่ากว่า 2.7.0 (บัตรแบบเดิม ไอเท็มธรรมดา) · รูปตามบ้านอยู่ใน test/bagicon.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pksid-"));
process.env.PKSID_DATA_DIR = DATA;
process.env.PKSID_BAG_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "pksid-bag-"));   // ไม่คัดลอกรูปเข้า Portkey_Bag ของ repo
// บัตรเวอร์ชันเก่า (ผูกกับ accountId) ต้องย้ายมาเป็นของตัวละคร
fs.writeFileSync(path.join(DATA, "cards.json"), JSON.stringify({ "acc-legacy": { name: "Old Timer", owl: "4321", year: 3, photo: "", house: "Ravenclaw", given: true, at: 1 } }));

// ---- ตัวจับเวลา: เก็บไว้ แล้วสั่งรันเอง ----
let timers = [];
global.setTimeout = (fn) => { timers.push(fn); return timers.length; };
global.clearTimeout = () => {};
const flush = () => { for (let i = 0; i < 10 && timers.length; i++) { const t = timers; timers = []; t.forEach((f) => f()); } };
console.log = () => {}; console.warn = () => {};
const errors = []; console.error = (...a) => errors.push(a.join(" "));

// ---- ของปลอมจากเกม ----
const handlers = new Map(), client = new Map();
global.Events = { on: (n, f) => { if (!handlers.has(n)) handlers.set(n, []); handlers.get(n).push(f); }, onClient: (n, f) => client.set(n, f) };
const fire = (n, ...a) => (handlers.get(n) || []).forEach((f) => f(...a));
let players = [];
global.PlayerManager = { getAll: () => players };
const chat = [];
global.Chat = { sendToPlayer: (p, text) => chat.push([p.id, text]) };
const active = new Map();   // player.id -> character id
global.Imports = { get: (n) => (n === "hmp-core" ? { characters: { active: (p) => (active.has(p.id) ? { id: active.get(p.id) } : null) } } : null) };

function mkPlayer(id, nick, acc, cid) {
  const p = { id, nickname: nick, accountId: acc, connected: true, sent: [], position: { x: 0, y: 0, z: 0 }, emit(ev, data) { this.sent.push([ev, JSON.parse(data)]); } };
  if (cid) active.set(id, cid);
  return p;
}
// sixski-admin
const perms = new Set(), pages = new Map(); let refreshed = 0;
const sixski = { registerPerms: (res, list, g) => { for (const [k] of list) perms.add(`${res}.${k}`); return 1; },
  registerPage: (def) => { pages.set(def.id, def); return true; }, unregisterPage: (id) => pages.delete(id),
  can: (p, perm) => !!p.admin && perms.has(perm), log() {}, refreshPage: () => { refreshed++; }, sidOf: (p) => p.id, findPlayer: (id) => players.find((p) => String(p.id) === String(id)) || null };
// Portkey_Bag (ผูกของกับ accountId เหมือนของจริง)
const catalog = {}, inv = new Map(); const menus = new Map();
const bagInv = (p) => { if (!inv.has(p.accountId)) inv.set(p.accountId, {}); return inv.get(p.accountId); };
const bagApi = {
  registerItem: (id, def) => { catalog[id] = { ...def }; return true; },
  ensureItem: (id, def) => { if (id === "student_id_card") throw new Error("should use registerItem"); if (!catalog[id]) catalog[id] = { ...def }; return true; },
  item: (id) => (catalog[id] ? { id, label: catalog[id].label } : null),
  count: (p, id) => bagInv(p)[id] || 0,
  give: (p, id, n) => { const b = bagInv(p); if ((b[id] || 0) + n > (catalog[id].maxStack || 10)) return { ok: false, msg: "เต็ม" }; b[id] = (b[id] || 0) + n; return { ok: true }; },
  closeBag() {}, registerItemMenu: (id, m) => menus.set(id, m), unregisterItemMenu: (id) => menus.delete(id),
};
// Portkey_Dormitory
const houses = new Map(); let sortedFn = null;
const dormApi = { houseOf: (p) => houses.get(active.get(p.id)) || "", onSorted: (n, fn) => { sortedFn = fn; }, offSorted: () => { sortedFn = null; } };
const exported = {};
// Portkey_creator 1.6.0+ (วันเกิด / เชื้อชาติ ผูกกับเลขตัวละคร)
const profiles = new Map();
const creatorApi = { version: "1.9.0", profileOf: (x) => (profiles.has(Number(x)) ? { ...profiles.get(Number(x)) } : null) };
global.Exports = { register: (n, v) => { exported[n] = v; }, get: (res) => ({ "sixski-admin": sixski, Portkey_Bag: bagApi, Portkey_Dormitory: dormApi, Portkey_creator: creatorApi })[res] || null };

const S = require("../server/main.js");
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }

test("เปิด resource: ลงหน้า Home, สิทธิ์, เมนูกระเป๋า, เชื่อมหอพัก", () => {
  flush();
  assert.ok(pages.has("studenid"));
  assert.ok(perms.has("Portkey_studenid.studentCard"));
  assert.ok(menus.has("studenid"));
  assert.strictEqual(typeof sortedFn, "function");
});
test("ไอเท็มบัตรให้คนอื่นไม่ได้และทิ้งไม่ได้", () => {
  const it = catalog[S.ITEM_ID];
  assert.ok(it, "สร้างไอเท็มแล้ว");
  assert.strictEqual(it.noGive, true);
  assert.strictEqual(it.noDrop, true);
  assert.strictEqual(it.maxStack, 1);
  assert.strictEqual(it.weight, 0);
  // กระเป๋าตัวจริงเช็กสองค่านี้ตอนให้และตอนทิ้ง
  const bagSrc = fs.readFileSync(path.join(__dirname, "..", "..", "Portkey_Bag", "server", "main.js"), "utf8");
  assert.ok(/catalog\[p\.itemId\]\.noDrop\) return msg\(player, `\$\{catalog\[p\.itemId\]\.label\} ทิ้งไม่ได้`/.test(bagSrc));
  assert.ok(/catalog\[p\.itemId\]\.noGive\) return msg\(player, `\$\{catalog\[p\.itemId\]\.label\} ให้คนอื่นไม่ได้`/.test(bagSrc));
  assert.ok(/registerItem\(id, def\)[\s\S]{0,700}noGive: !!def\.noGive, noDrop: !!def\.noDrop/.test(bagSrc));
});

const alice = mkPlayer(1, "Alice J. Smith", "acc-a", 101);
test("ยังไม่มีบ้าน: ไม่แจกบัตร", () => {
  players = [alice];
  fire("hmp:character:loaded", { player: alice, character: { id: 101, firstName: "Alice", middleName: "Jane", lastName: "Smith" } });
  flush();
  assert.strictEqual(bagApi.count(alice, S.ITEM_ID), 0);
  assert.deepStrictEqual(S.giveCard(alice, false), { ok: false, msg: "ยังไม่มีบ้าน" });
});
test("หมวกประกาศบ้าน: ได้บัตรเข้ากระเป๋า 1 ใบ ชื่อจากตัวละคร", () => {
  houses.set(101, "Gryffindor");
  sortedFn(alice, "Gryffindor");
  flush();
  assert.strictEqual(bagApi.count(alice, S.ITEM_ID), 1);
  const c = S.cards.c101;
  assert.ok(c && c.given);
  assert.ok(!("owl" in c), "v1.2.0 ไม่มี OWL POST");
  assert.strictEqual(c.name, "Alice Jane Smith");
  assert.strictEqual(c.house, "Gryffindor");
  assert.ok(alice.sent.some(([ev, d]) => ev === "pksid:msg" && /ได้รับบัตรนักเรียน/.test(d.msg)));
});
test("แจกซ้ำไม่ได้ถ้าเคยได้แล้ว", () => {
  assert.strictEqual(S.giveCard(alice, false).ok, false);
  assert.strictEqual(bagApi.count(alice, S.ITEM_ID), 1);
});
test("ล้างผลบ้าน (\"\") ไม่ยุ่งกับบัตร", () => {
  sortedFn(alice, ""); flush();
  assert.strictEqual(S.cards.c101.house, "Gryffindor");
});
test("ออกแล้วเข้าใหม่ได้ player id ใหม่: ยังเป็นบัตรเดิม (ผูกกับตัวละคร)", () => {
  const at = S.cards.c101.at;
  fire("playerDisconnect", alice);
  active.delete(1);
  const again = mkPlayer(7, "Alice J. Smith", "acc-a", 101);
  players = [again];
  fire("hmp:character:loaded", { player: again, character: { id: 101, firstName: "Alice", middleName: "Jane", lastName: "Smith" } });
  flush();
  assert.strictEqual(S.cardKey(again), "c101");
  assert.strictEqual(S.cardOf(again, false).at, at);
  assert.strictEqual(Object.keys(S.cards).filter((k) => k === "c101").length, 1);
});
test("บัญชีเดียวกัน ตัวละครคนละตัว: บัตรแยกกัน", () => {
  const alt = mkPlayer(8, "Bob", "acc-a", 202);
  houses.set(202, "Slytherin");
  players.push(alt);
  fire("hmp:character:loaded", { player: alt, character: { id: 202, name: "Bob" } });
  flush();
  assert.ok(S.cards.c202);
  assert.notStrictEqual(S.cards.c202, S.cards.c101);
  assert.strictEqual(S.cards.c202.house, "Slytherin");
});
test("ตัวละครยังโหลดไม่เสร็จ: ไม่สร้างบัตรผิดคน", () => {
  const ghost = mkPlayer(9, "Ghost", "acc-g", null);
  assert.strictEqual(S.cardKey(ghost), null);
  assert.strictEqual(S.cardOf(ghost, true), null);
  houses.set(undefined, "Gryffindor");
  assert.strictEqual(S.giveCard(ghost, false).ok, false);
  houses.delete(undefined);
});
test("บัตรเก่าจาก v1.0.x (ผูก accountId) ย้ายมาเป็นของตัวละคร", () => {
  const old = mkPlayer(10, "Old Timer", "acc-legacy", 303);
  houses.set(303, "Ravenclaw");
  players.push(old);
  const c = S.cardOf(old, false);
  assert.ok(c);
  assert.ok(!("owl" in c), "เลข OWL เก่าถูกลบตอนเปิด resource");
  assert.strictEqual(c.year, 3);
  assert.ok(!S.cards["acc-legacy"]);
  assert.ok(S.cards.c303);
});
test("ใช้บัตร: คนใกล้เห็น คนไกลไม่เห็น · ปิดแล้วคนที่เห็นปิดตาม", () => {
  const me = players.find((p) => p.id === 7);
  const near = players.find((p) => p.id === 8);
  const far = players.find((p) => p.id === 10);
  near.position = { x: 50, y: 0, z: 0 }; far.position = { x: 500, y: 0, z: 0 };
  [me, near, far].forEach((p) => { p.sent = []; });
  menus.get("studenid").run(me, S.ITEM_ID, "use");
  assert.ok(me.sent.some(([ev, d]) => ev === "pksid:show" && d.mode === "own" && d.seen === 1));
  assert.ok(near.sent.some(([ev, d]) => ev === "pksid:show" && d.mode === "seen"));
  assert.ok(!far.sent.some(([ev]) => ev === "pksid:show"));
  client.get("pksid:close")(me);
  assert.ok(near.sent.some(([ev]) => ev === "pksid:hide"));
});
test("แก้รูปบนบัตร: ลิงก์ต้องเป็น http/https", () => {
  const me = players.find((p) => p.id === 7);
  me.sent = [];
  client.get("pksid:photo")(me, JSON.stringify({ url: "javascript:alert(1)" }));
  assert.strictEqual(S.cards.c101.photo, "");
  client.get("pksid:photo")(me, { url: "https://cdn.example.com/a.png" });
  assert.strictEqual(S.cards.c101.photo, "https://cdn.example.com/a.png");
});
test("หน้าแอดมิน: ไม่มีสิทธิ์ = ไม่เห็นและสั่งไม่ได้", () => {
  const me = players.find((p) => p.id === 7);
  const page = pages.get("studenid");
  assert.strictEqual(page.show(me), false);
  assert.strictEqual(page.state(me), null);
  assert.deepStrictEqual(page.act(me, "setYear", { keys: ["c101"], year: 2 }), { error: "คุณไม่มีสิทธิ์จัดบัตรนักเรียน" });
});
test("หน้าแอดมิน: ตั้งชั้นปีหลายคน / แจกบัตร / ตั้งค่า", () => {
  const boss = mkPlayer(11, "Boss", "acc-boss", 404); boss.admin = true; players.push(boss);
  const page = pages.get("studenid");
  assert.strictEqual(page.show(boss), true);
  const st = page.state(boss);
  assert.ok(st.list.find((c) => c.key === "c101" && c.online && c.house === "Gryffindor"));
  const msg = page.act(boss, "setYear", { keys: ["c101", "c202", "nope"], year: 4 });
  assert.match(msg, /ตั้ง 2 คนเป็น Year 4/);
  assert.strictEqual(S.cards.c101.year, 4);
  assert.strictEqual(S.cards.c202.year, 4);
  assert.match(page.act(boss, "setYear", { keys: ["c101"], year: 8 }), /Graduated/);
  assert.ok(page.act(boss, "setYear", { keys: ["c101"], year: 9 }).error);
  // แจกซ้ำ: มีในกระเป๋าแล้ว = ไม่ได้
  assert.match(page.act(boss, "give", { key: "c101" }).error, /มีบัตรในกระเป๋าอยู่แล้ว/);
  // คนบัญชีเก่ายังไม่มีบัตรในกระเป๋า: แจกได้
  assert.match(page.act(boss, "give", { key: "c303" }), /แจกบัตรให้/);
  assert.strictEqual(bagApi.count(players.find((p) => p.id === 10), S.ITEM_ID), 1);
  page.act(boss, "settings", { range: 250, autoGive: false, pos: "bl", size: 99 });
  assert.deepStrictEqual([S.settings.range, S.settings.autoGive, S.settings.pos, S.settings.size], [250, false, "bl", 70]);
  assert.ok(page.act(boss, "clearPhoto", { key: "c101" }));
  assert.strictEqual(S.cards.c101.photo, "");
  assert.strictEqual(page.act(boss, "hack", {}), null);
});
test("/checkid บอกสถานะบัตรในแชท", () => {
  const me = players.find((p) => p.id === 7);
  chat.length = 0;
  fire("chatCommand", me, "/checkid", "checkid");
  const text = chat.filter(([id]) => id === 7).map(([, t]) => t).join("\n");
  assert.ok(text.includes(`Portkey_studenid v${S.VERSION}`));
  assert.match(text, /ตัวละคร: เลข 101/);
  assert.ok(!/OWL/i.test(text), "/checkid ไม่มี OWL POST");
  assert.match(text, /บัตรของคุณ: STUDENT ID \d{6} · ตำแหน่ง Student · (Year \d|Graduated) · ได้บัตรแล้ว/);
  assert.match(text, /อยู่ในกระเป๋า ✅/);
  assert.match(text, /บัตรในกระเป๋า: แบบเดิม/);
  assert.match(text, /ให้คนอื่น\/ทิ้งไม่ได้ ✅/);
  assert.ok(!/\[แอดมิน\]/.test(text), "คนทั่วไปไม่เห็นบรรทัดแอดมิน");
  chat.length = 0;
  fire("chatCommand", players.find((p) => p.id === 11), "/checkid", "checkid");
  assert.ok(chat.some(([, t]) => /\[แอดมิน\]/.test(t)));
  chat.length = 0;
  fire("chatCommand", me, "/other", "other");
  assert.strictEqual(chat.length, 0);
});
test("v1.4.0 api: อ่าน/ตั้งชั้นปีด้วยกุญแจตัวละคร (Portkey_School ใช้เลื่อนชั้น)", () => {
  const api = exported.api;
  assert.ok(api && api === S.api);
  const back = mkPlayer(77, "Alice J. Smith", "acc-a", 101);   // เข้าเกมใหม่ player id ใหม่ ตัวละครเดิม
  assert.strictEqual(api.keyOf(back), "c101");
  const before = api.yearOfKey("c101");
  assert.strictEqual(api.yearOf(back), before);
  assert.strictEqual(api.setYearKey("c101", 9), false, "ปีเกิน 8 ไม่ได้");
  assert.strictEqual(api.setYearKey("c999", 2), false, "ไม่มีบัตร ไม่มีคนออนไลน์ = ไม่ได้");
  assert.strictEqual(api.setYearKey("c101", before >= 7 ? 2 : before + 1), true);
  assert.strictEqual(api.yearOfKey("c101"), before >= 7 ? 2 : before + 1);
  assert.strictEqual(api.yearOfKey("c999"), 1);
});
test("v1.5.0 แก้ชั้นปี: จดปีเดิม → ปีใหม่ · ย้อนกลับได้ครั้งเดียว · ไม่ทับคนที่ปีเปลี่ยนไปแล้ว", () => {
  const page = pages.get("studenid");
  const boss = players.find((p) => p.admin) || players.find((p) => p.id === 11), a = S.cards.c101, b = S.cards.c202;
  a.year = 2; b.year = 4;
  assert.match(page.act(boss, "setYear", { keys: ["c101", "c202", "c101"], year: 5 }), /ตั้ง 2 คนเป็น Year 5/);
  const u = page.state(boss).undo;
  assert.ok(/Year 2 → Year 5/.test(u.text) && /Year 4 → Year 5/.test(u.text), u.text);
  b.year = 6;
  assert.match(page.act(boss, "undoYear", {}), /ย้อนกลับ 1 คน/);
  assert.deepStrictEqual([a.year, b.year], [2, 6]);
  assert.strictEqual(page.state(boss).undo, null);
  assert.ok(page.act(boss, "undoYear", {}).error);
  assert.match(page.act(boss, "setYear", { keys: ["c101"], year: 2 }), /อยู่แล้ว/);
  assert.strictEqual(page.state(boss).undo, null, "ไม่มีใครเปลี่ยน = ไม่มีรายการย้อน");
});
test("v1.6.0 STUDENT ID: ทุกบัตรมีเลข 6 หลัก ไม่ซ้ำ ใช้เลขเดิม", () => {
  const ids = Object.values(S.cards).map((c) => c.studentId);
  assert.ok(ids.length >= 3 && ids.every((v) => /^[1-9]\d{5}$/.test(v)), ids.join(","));
  assert.strictEqual(new Set(ids).size, ids.length, "ไม่ซ้ำ");
  const me = players.find((p) => p.id === 7);
  const before = S.cards.c101.studentId;
  assert.strictEqual(S.cardOf(me, true).studentId, before, "เลขเดิมตลอด");
  me.sent = [];
  menus.get("studenid").run(me, S.ITEM_ID, "use");
  assert.ok(me.sent.some(([ev, d]) => ev === "pksid:show" && d.card.studentId === before), "บัตรที่โชว์มีเลข");
  // เลขซ้ำ / ผิดรูปแบบ / ไม่มีเลข = ได้เลขใหม่
  S.cards.c202.studentId = before; S.cards.c303.studentId = "12ab"; S.cards.cOld = { name: "No Id", year: 1, photo: "", house: "", given: false, at: 1 };
  assert.strictEqual(S.assignStudentIds(), 3);
  assert.ok(/^\d{6}$/.test(S.cards.cOld.studentId)); delete S.cards.cOld;
  assert.strictEqual(S.cards.c101.studentId, before);
  const again = Object.values(S.cards).map((c) => c.studentId);
  assert.strictEqual(new Set(again).size, again.length);
  // เมนูแอดมินเห็นเลข · /checkid บอกเลข
  const boss = players.find((p) => p.id === 11);
  assert.ok(pages.get("studenid").state(boss).list.find((c) => c.key === "c101").studentId === before);
  chat.length = 0;
  fire("chatCommand", me, "/checkid", "checkid");
  assert.ok(chat.some(([, t]) => t.includes(`STUDENT ID ${before}`)));
});
test("v1.9.0 วันเกิด / เชื้อชาติ จากหน้าสร้างตัวละคร", () => {
  const me = players.find((p) => p.id === 7);
  me.sent = [];
  menus.get("studenid").run(me, S.ITEM_ID, "use");
  let show = me.sent.find(([ev]) => ev === "pksid:show")[1];
  assert.strictEqual(show.card.dob, "Unknown");
  assert.strictEqual(show.card.nationality, "Unknown");
  chat.length = 0;
  fire("chatCommand", me, "/checkid", "checkid");
  assert.ok(chat.some(([, t]) => /วันเกิด Unknown · เชื้อชาติ Unknown · ยังไม่ได้ใส่/.test(t)));
  // บันทึกที่หน้าแต่งตัว: บัตรที่โชว์อยู่เปลี่ยนทันที
  profiles.set(101, { birthDay: 12, birthMonth: 3, nationality: "British" });
  me.sent = [];
  fire("pkcreator:profile", { characterId: 101 });
  show = me.sent.find(([ev]) => ev === "pksid:show")[1];
  assert.strictEqual(show.card.dob, "12 March");
  assert.strictEqual(show.card.nationality, "British");
  chat.length = 0;
  fire("chatCommand", me, "/checkid", "checkid");
  assert.ok(chat.some(([, t]) => t.includes("วันเกิด 12 March · เชื้อชาติ British · จากหน้าสร้างตัวละคร ✅")));
  const boss = players.find((p) => p.id === 11);
  const row = pages.get("studenid").state(boss).list.find((c) => c.key === "c101");
  assert.deepStrictEqual([row.dob, row.nationality], ["12 March", "British"]);
  // คนอื่นไม่ได้ข้อมูลของคนนี้ · ข้อมูลผิดรูปแบบ = Unknown · ตัดอักขระแปลก
  assert.strictEqual(S.profileOfKey("c202").dob, "Unknown");
  profiles.set(202, { birthDay: 40, birthMonth: 13, nationality: "<b>Irish</b>" });
  assert.deepStrictEqual(S.profileOfKey("c202"), { dob: "Unknown", nationality: "bIrish/b", found: true });
  assert.strictEqual(S.profileOfKey("acc-x").found, false);
  // ไม่โชว์บัตรอยู่ = ไม่ส่งบัตรขึ้นจอเอง
  client.get("pksid:close")(me);
  me.sent = [];
  fire("pkcreator:profile", { characterId: 101 });
  assert.ok(!me.sent.some(([ev]) => ev === "pksid:show"));
  fire("pkcreator:profile", "garbage");
});
test("บันทึกไฟล์ cards.json ได้", () => {
  S.flushAll();
  const saved = JSON.parse(fs.readFileSync(path.join(DATA, "cards.json"), "utf8"));
  assert.ok(saved.c101 && saved.c202 && saved.c303 && !saved["acc-legacy"]);
  assert.ok(/^\d{6}$/.test(saved.c101.studentId), "เลขบันทึกลงไฟล์");
});
test("version ตรงกันทุกไฟล์", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
  assert.strictEqual(pkg.version, S.VERSION);
  assert.match(fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8"), new RegExp(`VERSION = "${S.VERSION}"`));
  assert.match(fs.readFileSync(path.join(__dirname, "..", "CHANGELOG.md"), "utf8"), new RegExp(`## v${S.VERSION}`));
});
assert.deepStrictEqual(errors, []);
process.stdout.write(`\n${pass} tests passed\n`);
