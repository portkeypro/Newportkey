// เทสจำลองเซิร์ฟ v1.10.0: ตำแหน่ง Student / Prefect · บัตรอาจารย์จากรายชื่ออาจารย์ในสมุด · ชื่อตัวละคร · เตือนลิงก์รูป
// node test/professor.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pksid-prof-"));
const BAGDIR = fs.mkdtempSync(path.join(os.tmpdir(), "pksid-prof-bag-"));
fs.writeFileSync(path.join(BAGDIR, "package.json"), "{}");
process.env.PKSID_DATA_DIR = DATA;
process.env.PKSID_BAG_DIR = BAGDIR;
// บัตรจากเวอร์ชันก่อน (ยังไม่มีตำแหน่ง) · c102 บันทึกชื่อบัญชีไว้ผิด
fs.writeFileSync(path.join(DATA, "cards.json"), JSON.stringify({
  c101: { name: "Alice Smith", year: 3, photo: "", house: "Gryffindor", given: true, studentId: "111111", at: 1 },
  c102: { name: "nxcoko", year: 2, photo: "", house: "Slytherin", given: true, studentId: "222222", at: 1 },
}));

let timers = [];
global.setTimeout = (fn) => { timers.push(fn); return timers.length; };
global.clearTimeout = () => {};
global.setInterval = () => 1; global.clearInterval = () => {};
const flush = () => { for (let i = 0; i < 10 && timers.length; i++) { const t = timers; timers = []; t.forEach((f) => f()); } };
console.log = () => {}; console.warn = () => {};
const errors = []; console.error = (...a) => errors.push(a.join(" "));

const handlers = new Map(), client = new Map();
global.Events = { on: (n, f) => { if (!handlers.has(n)) handlers.set(n, []); handlers.get(n).push(f); }, onClient: (n, f) => client.set(n, f) };
const fire = (n, ...a) => (handlers.get(n) || []).forEach((f) => f(...a));
let players = [];
global.PlayerManager = { getAll: () => players };
const chat = [];
global.Chat = { sendToPlayer: (p, text) => chat.push([p.id, text]) };
// hmp-core: ตัวละครที่กำลังเล่น (มีชื่อด้วย เหมือนของจริงหลังรีสตาร์ท ที่ไม่มี hmp:character:loaded)
const active = new Map();
global.Imports = { get: (n) => (n === "hmp-core" ? { characters: { active: (p) => active.get(p.id) || null } } : null) };
function mkPlayer(id, nick, cid, first, last) {
  const p = { id, nickname: nick, accountId: `acc-${id}`, connected: true, sent: [], position: { x: id * 5000, y: 0, z: 0 }, emit(ev, data) { this.sent.push([ev, JSON.parse(data)]); } };
  if (cid) active.set(id, { id: cid, firstName: first, lastName: last });
  return p;
}
const lastSent = (p, ev) => { for (let i = p.sent.length - 1; i >= 0; i--) if (p.sent[i][0] === ev) return p.sent[i][1]; return null; };
const perms = new Set(), pages = new Map(); let refreshed = 0;
const sixski = { registerPerms: (res, list) => { for (const [k] of list) perms.add(`${res}.${k}`); return 1; },
  registerPage: (def) => { pages.set(def.id, def); return true; }, unregisterPage: (id) => pages.delete(id),
  can: (p, perm) => !!p.admin && perms.has(perm), log() {}, refreshPage() { refreshed++; }, sidOf: (p) => p.id, findPlayer: () => null };
const catalog = {}, virt = new Map(); let refreshBags = [];
const bagApi = {
  imageBase: "/Portkey_Bag/ui/",
  registerItem: (id, def) => { catalog[id] = { ...def }; return true; },
  ensureItem: (id, def) => { if (!catalog[id]) catalog[id] = { ...def }; return true; },
  item: (id) => (catalog[id] ? { id, ...catalog[id] } : null),
  setItem: (id, p) => { if (!catalog[id]) return false; Object.assign(catalog[id], p); return true; },
  images: () => [], count: () => 0, give: () => ({ ok: true }), take: () => false,
  refreshBag: (p) => { refreshBags.push(p.id); }, closeBag() {},
  registerItemMenu() {}, unregisterItemMenu() {},
  registerVirtualItems: (id, p) => { virt.set(id, p); return true; }, unregisterVirtualItems: (id) => virt.delete(id),
};
const bagItems = (p) => [...virt.values()].flatMap((prov) => prov.list(p));
const houses = new Map();
const dormApi = { houseOf: (p) => houses.get(String((active.get(p.id) || {}).id)) || "", onSorted() {}, offSorted() {} };
// Portkey_Book 1.8.0: อาจารย์ประจำวิชา
const teachers = {};
let bookOn = true;
const bookApi = { teacherOf: (k) => (teachers[k] ? { key: k, ...teachers[k] } : null), teachers: () => Object.entries(teachers).map(([key, t]) => ({ key, ...t })) };
global.Exports = { register() {}, get: (res) => ({ "sixski-admin": sixski, Portkey_Bag: bagApi, Portkey_Dormitory: dormApi, Portkey_Book: bookOn ? bookApi : null })[res] || null };

const S = require("../server/main.js");
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }
flush();
const boss = mkPlayer(9, "Boss", 909, "Albus", "Dumbledore"); boss.admin = true;
const page = () => pages.get("studenid");
const act = (type, data) => page().act(boss, type, data);

test("บัตรเดิมที่ยังไม่มีตำแหน่ง = Student ให้เอง", () => {
  assert.strictEqual(S.cards.c101.pos, "student");
  assert.strictEqual(S.cards.c102.pos, "student");
  assert.strictEqual(S.roleOfKey("c101"), "student");
});

const alice = mkPlayer(1, "alice_discord", 101, "Alice", "Smith");
const bob = mkPlayer(2, "nxcoko", 102, "Bob", "Jones");
houses.set("101", "Gryffindor"); houses.set("102", "Slytherin");
players.push(alice, bob, boss);

test("ชื่อบนบัตรมาจากตัวละคร (ถาม hmp-core เองหลังรีสตาร์ท) ไม่ใช่ชื่อบัญชี · บัตรที่บันทึกชื่อบัญชีไว้แก้เอง", () => {
  assert.strictEqual(S.nameOf(bob), "Bob Jones");
  S.showCard(bob);
  assert.strictEqual(lastSent(bob, "pksid:show").card.name, "Bob Jones");
  assert.strictEqual(S.cards.c102.name, "Bob Jones");
  // ยังไม่รู้ชื่อตัวละคร: แสดงชื่อบัญชีได้ แต่ไม่บันทึกทับชื่อในบัตร
  const carol = mkPlayer(3, "carol_acc", 0); active.set(3, { id: 101 });
  assert.strictEqual(S.charNameOf(carol), "");
  assert.strictEqual(S.nameOf(carol), "carol_acc");
});

test("บัตรนักเรียนโชว์ตำแหน่ง Student · ธีมบ้าน · มี STUDENT ID", () => {
  S.showCard(alice);
  const c = lastSent(alice, "pksid:show").card;
  assert.strictEqual(c.position, "Student");
  assert.strictEqual(c.role, "student");
  assert.strictEqual(c.theme, "Gryffindor");
  assert.strictEqual(c.studentId, "111111");
  assert.strictEqual(c.subject, "");
});

test("แอดมินตั้ง Prefect ทีละคน / หลายคน · บัตรที่โชว์อยู่เปลี่ยนทันที · กลับเป็น Student ได้", () => {
  const n = alice.sent.length;
  assert.match(act("setPos", { keys: ["c101"], pos: "prefect" }), /Alice Smith เป็น Prefect/);
  assert.strictEqual(S.cards.c101.pos, "prefect");
  assert.ok(alice.sent.slice(n).some(([e, d]) => e === "pksid:show" && d.card.position === "Prefect"), "บัตรบนจอเปลี่ยน");
  assert.ok(alice.sent.slice(n).some(([e, d]) => e === "pksid:msg" && /Prefect/.test(d.msg)));
  assert.match(act("setPos", { keys: ["c101", "c102"], pos: "prefect" }), /Bob Jones เป็น Prefect/);
  assert.match(act("setPos", { keys: ["c101"], pos: "prefect" }), /อยู่แล้ว/);
  assert.match(act("setPos", { keys: ["c101", "c102"], pos: "student" }), /2 คน เป็น Student/);
  assert.ok(act("setPos", { keys: ["c101"], pos: "professor" }).error, "ตั้ง Professor ตรงนี้ไม่ได้");
  assert.ok(act("setPos", { keys: ["c999"], pos: "prefect" }).error);
  assert.ok(page().act(alice, "setPos", { keys: ["c101"], pos: "prefect" }).error, "ไม่มีสิทธิ์");
  assert.strictEqual(S.cards.c101.pos, "student");
});

const snape = mkPlayer(4, "sev_acc", 104, "Severus", "Snape");   // อาจารย์ ไม่มีบ้าน ไม่เคยมีบัตร
test("ยังไม่อยู่ในรายชื่ออาจารย์ + ไม่มีบ้าน = ไม่มีบัตร", () => {
  players.push(snape);
  assert.deepStrictEqual(bagItems(snape), []);
  assert.strictEqual(S.cards.c104, undefined);
});

test("ใส่ชื่อในอาจารย์ประจำวิชา = ได้บัตรอาจารย์ในกระเป๋าทันที (ไม่ต้องมีบ้าน)", () => {
  teachers.c104 = { name: "Severus Snape", subjects: ["Potions", "Defence Against the Dark Arts"] };
  refreshBags = [];
  fire("pkbook:teachers", {});
  assert.ok(refreshBags.includes(4), "รีเฟรชกระเป๋า");
  const items = bagItems(snape);
  assert.strictEqual(items.length, 1);
  assert.strictEqual(items[0].label, "บัตรอาจารย์");
  assert.strictEqual(items[0].image, S.OWN_IMG.Professor);
  assert.ok(S.cards.c104, "สร้างข้อมูลบัตรให้");
  assert.strictEqual(S.roleOfKey("c104"), "professor");
});

test("บัตรอาจารย์: ธีม professor · SUBJECT = วิชาที่สอน · POSITION Professor · ไม่มี STUDENT ID", () => {
  virt.get("studenid").run(snape, "card", "use");
  const c = lastSent(snape, "pksid:show").card;
  assert.strictEqual(c.theme, "professor");
  assert.strictEqual(c.role, "professor");
  assert.strictEqual(c.position, "Professor");
  assert.strictEqual(c.subject, "Potions, Defence Against the Dark Arts");
  assert.strictEqual(c.studentId, "");
  assert.strictEqual(c.name, "Severus Snape");
  virt.get("studenid").run(snape, "card", "edit");
  assert.strictEqual(lastSent(snape, "pksid:edit").card.theme, "professor");
});

test("อาจารย์ตั้งรูปบนบัตรได้ · ลิงก์ Discord บันทึกได้แต่เตือน", () => {
  client.get("pksid:photo")(snape, JSON.stringify({ url: "https://cdn.discordapp.com/attachments/1/2/a.png?ex=1" }));
  assert.strictEqual(S.cards.c104.photo, "https://cdn.discordapp.com/attachments/1/2/a.png?ex=1");
  const m = lastSent(snape, "pksid:msg");
  assert.strictEqual(m.ok, false);
  assert.match(m.msg, /Discord หมดอายุ/);
  assert.match(m.msg, /postimages\.org/);
  const saved = lastSent(snape, "pksid:saved");
  assert.strictEqual(saved.ok, false);
  assert.match(saved.msg, /Discord/);
  client.get("pksid:photo")(snape, JSON.stringify({ url: "https://i.postimg.cc/abc/snape.jpg" }));
  assert.match(lastSent(snape, "pksid:msg").msg, /บันทึกรูปบนบัตรแล้ว/);
  assert.strictEqual(lastSent(snape, "pksid:saved").msg, undefined);
});

test("เตือนลิงก์รูป: Discord / Facebook หมดอายุ · หน้าเว็บ ไม่ใช่ไฟล์รูป · ลิงก์ตรงไม่เตือน", () => {
  for (const u of ["https://media.discordapp.net/attachments/1/2/x.png", "https://cdn.discordapp.com/a.png"]) assert.match(S.photoWarn(u), /Discord/);
  assert.match(S.photoWarn("https://scontent.xx.fbcdn.net/v/a.jpg"), /Facebook/);
  for (const u of ["https://drive.google.com/file/d/abc/view", "https://www.pinterest.com/pin/123/", "https://pin.it/abc", "https://imgur.com/abc", "https://postimg.cc/abc"]) assert.match(S.photoWarn(u), /หน้าเว็บ/, u);
  for (const u of ["https://i.postimg.cc/abc/x.png", "https://i.imgur.com/abc.png", "https://i.pinimg.com/736x/a.jpg", "https://example.com/a.jpg", "not a url"]) assert.strictEqual(S.photoWarn(u), "", u);
});

test("แอดมินเปลี่ยนตำแหน่งอาจารย์ไม่ได้ (มาจากรายชื่อในสมุด)", () => {
  const r = act("setPos", { keys: ["c104"], pos: "prefect" });
  assert.ok(r.error);
  assert.match(r.error, /อาจารย์/);
});

test("แก้วิชาในสมุด: บัตรที่โชว์อยู่เปลี่ยนตาม · ยังไม่ตั้งวิชา = \"-\"", () => {
  S.showCard(snape);
  teachers.c104.subjects = [];
  fire("pkbook:teachers", {});
  assert.strictEqual(lastSent(snape, "pksid:show").card.subject, "-");
  teachers.c104.subjects = ["Potions"];
  fire("pkbook:teachers", {});
  assert.strictEqual(lastSent(snape, "pksid:show").card.subject, "Potions");
});

test("หน้าแอดมิน: รายชื่อมีตำแหน่ง · อาจารย์มีวิชา · อาจารย์ที่ยังไม่เคยเข้าเกมก็ขึ้น", () => {
  teachers.c555 = { name: "Minerva McGonagall", subjects: ["Transfiguration"] };
  const st = page().state(boss);
  const by = (k) => st.list.find((x) => x.key === k);
  assert.strictEqual(by("c101").role, "student");
  assert.strictEqual(by("c104").role, "professor");
  assert.strictEqual(by("c104").subject, "Potions");
  assert.strictEqual(by("c104").studentId, "");
  assert.strictEqual(by("c104").given, true);
  assert.ok(by("c555"), "อาจารย์ออฟไลน์");
  assert.strictEqual(by("c555").name, "Minerva McGonagall");
  assert.strictEqual(by("c555").online, false);
  assert.strictEqual(S.cards.c555, undefined, "ไม่สร้างข้อมูลบัตรให้คนที่ไม่ได้เข้าเกม");
  assert.ok(st.bag.houses.some((x) => x.house === "Professor"));
  delete teachers.c555;
});

test("/checkid บอกตำแหน่งและวิชา", () => {
  chat.length = 0;
  S.onChat(snape, "/checkid", "checkid");
  assert.ok(chat.some(([, t]) => /บัตรอาจารย์ · ตำแหน่ง Professor · SUBJECT Potions/.test(t)), chat.map((x) => x[1]).join("\n"));
  chat.length = 0;
  S.onChat(alice, "/checkid", "checkid");
  assert.ok(chat.some(([, t]) => /ตำแหน่ง Student/.test(t)));
  chat.length = 0;
  S.onChat(boss, "/checkid", "checkid");
  assert.ok(chat.some(([, t]) => /อาจารย์ในสมุด 1 คน/.test(t)));
});

test("ถอดออกจากอาจารย์ + ไม่เคยมีบัตรนักเรียน = บัตรหาย · บัตรบนจอปิด", () => {
  delete teachers.c104;
  const n = snape.sent.length;
  fire("pkbook:teachers", {});
  assert.deepStrictEqual(bagItems(snape), []);
  assert.strictEqual(S.roleOfKey("c104"), "student");
  assert.ok(!S.hasCard(snape));
  virt.get("studenid").run(snape, "card", "use");
  assert.ok(snape.sent.slice(n).some(([e, d]) => e === "pksid:msg" && d.ok === false));
});

test("นักเรียนที่เป็นอาจารย์ด้วย: ได้บัตรอาจารย์ · ถอดออก = กลับเป็นบัตรนักเรียนเดิม (Prefect ยังอยู่)", () => {
  act("setPos", { keys: ["c101"], pos: "prefect" });
  teachers.c101 = { name: "Alice Smith", subjects: ["Charms"] };
  fire("pkbook:teachers", {});
  assert.strictEqual(bagItems(alice)[0].label, "บัตรอาจารย์");
  S.showCard(alice);
  assert.strictEqual(lastSent(alice, "pksid:show").card.theme, "professor");
  delete teachers.c101;
  fire("pkbook:teachers", {});
  const it = bagItems(alice);
  assert.strictEqual(it.length, 1);
  assert.match(it[0].label, /บัตรนักเรียน/);
  const c = lastSent(alice, "pksid:show").card;
  assert.strictEqual(c.theme, "Gryffindor");
  assert.strictEqual(c.position, "Prefect");
  assert.strictEqual(c.studentId, "111111");
});

test("ไม่มี Portkey_Book (หรือรุ่นเก่า): ไม่มีใครเป็นอาจารย์ บัตรนักเรียนใช้ได้ปกติ", () => {
  teachers.c102 = { name: "Bob", subjects: ["X"] };
  bookOn = false;
  assert.strictEqual(S.roleOfKey("c102"), "student");
  S.showCard(bob);
  assert.strictEqual(lastSent(bob, "pksid:show").card.theme, "Slytherin");
  bookOn = true;
  assert.strictEqual(S.roleOfKey("c102"), "professor");
  delete teachers.c102;
});

test("Portkey_Book เปิดใหม่: รีเฟรชบัตรให้เอง", () => {
  refreshBags = [];
  fire("resourceStart", "Portkey_Book");
  flush();
  assert.ok(refreshBags.length >= 3);
});

test("api: roleOf / roleOfKey", () => {
  assert.strictEqual(S.api.roleOf(alice), "prefect");
  assert.strictEqual(S.api.roleOfKey("c102"), "student");
});

test("ไฟล์รูปบัตร: 4 บ้าน + อาจารย์ (.webp) และรูปบัตรอาจารย์ในกระเป๋า", () => {
  const img = path.join(__dirname, "..", "ui", "img");
  for (const f of ["card-gryffindor", "card-ravenclaw", "card-hufflepuff", "card-slytherin", "card-professor"]) {
    const b = fs.readFileSync(path.join(img, `${f}.webp`));
    assert.strictEqual(b.slice(0, 4).toString(), "RIFF", f);
    assert.strictEqual(b.slice(8, 12).toString(), "WEBP", f);
  }
  assert.ok(fs.existsSync(path.join(img, "bag-professor.png")));
  const html = fs.readFileSync(path.join(__dirname, "..", "ui", "card.html"), "utf8");
  assert.match(html, /img\/card-professor\.webp/);
  assert.ok(!/img\/card-[^"`]*\.jpg/.test(html), "ไม่มีรูป .jpg เดิม");
  assert.ok(!/border-radius: 24px; box-shadow/.test(html), "ไม่มีเงาสี่เหลี่ยม");
});

test("ไม่มี error", () => { assert.deepStrictEqual(errors, []); });
console.log = (...a) => process.stdout.write(a.join(" ") + "\n");
console.log(`\n${pass} tests passed`);
