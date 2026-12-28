// เทสจำลองเซิร์ฟ: node test/server.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pkbook-"));
process.env.PKBOOK_DATA_DIR = DATA;
process.env.PKBOOK_DATA_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "pkbook-root-"));

// ---- ตัวจับเวลา: เก็บไว้ แล้วสั่งรันเอง ----
let timers = [];
const intervals = [];
global.setTimeout = (fn) => { timers.push(fn); return timers.length; };
global.clearTimeout = () => {};
global.setInterval = (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; };
global.clearInterval = () => {};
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
let awards = [];
const housePoints = { award: (h, n, o) => { awards.push([h, n, o.reference]); return Promise.resolve(); } };
global.Imports = { get: (n) => (n === "hmp-core" ? { characters: { active: (p) => (active.has(p.id) ? { id: active.get(p.id) } : null) } } : n === "hmp-houses" ? { points: housePoints } : null) };

function mkPlayer(id, nick, cid, extra = {}) {
  const p = { id, nickname: nick, connected: true, sent: [], position: { x: 0, y: 0, z: 0 }, virtualWorld: 0, emit(ev, data) { this.sent.push([ev, JSON.parse(data)]); }, ...extra };
  if (cid) active.set(id, cid);
  return p;
}
const last = (p, ev) => { for (let i = p.sent.length - 1; i >= 0; i--) if (p.sent[i][0] === ev) return p.sent[i][1]; return null; };
const msgs = (p) => p.sent.filter(([e]) => e === "pkbook:msg").map(([, d]) => d.msg);
// sixski-admin
const perms = new Set(), pages = new Map(); let refreshed = 0; const pageEvents = [];
const sixski = { registerPerms: (res, list) => { for (const [k] of list) perms.add(`${res}.${k}`); return 1; },
  registerPage: (def) => { pages.set(def.id, def); return true; }, unregisterPage: (id) => pages.delete(id),
  can: (p, perm) => (p.perms || []).includes("*") || (p.perms || []).includes(perm.split(".")[1]),
  log() {}, refreshPage: () => { refreshed++; }, sidOf: (p) => p.id, pageEvent: (p, id, ev, d) => pageEvents.push([p.id, id, ev, d]), rate: () => true };
// Portkey_Bag
const inv = new Map(); let virt = null; let money = [];
const bagInv = (p) => { const k = active.get(p.id); if (!inv.has(k)) inv.set(k, {}); return inv.get(k); };
let bagFull = false;
const bagApi = {
  registerVirtualItems: (id, prov) => { virt = prov; return true; }, unregisterVirtualItems: () => { virt = null; },
  count: (p, id) => bagInv(p)[id] || 0,
  take: (p, id, n) => { const b = bagInv(p); if ((b[id] || 0) < n) return false; b[id] -= n; return true; },
  give: (p, id, n) => { if (bagFull) return { ok: false }; const b = bagInv(p); b[id] = (b[id] || 0) + n; return { ok: true }; },
  addMoney: (p, n) => { if (bagFull) return { ok: false }; money.push([p.id, "sickle", n]); return { ok: true }; },
  addGalleon: (p, n) => { money.push([p.id, "galleon", n]); return true; },
  items: () => [{ id: "fish_trout", label: "ปลาเทราต์" }, { id: "mint", label: "ใบมินต์" }],
  itemLabel: (id) => ({ fish_trout: "ปลาเทราต์", mint: "ใบมินต์" })[id] || id,
  currency: () => "ซิกเกิ้ล", galleonName: () => "เกลเลียน", closeBag() {}, refreshBag() {},
};
// Portkey_Dormitory
const houses = new Map();
const dormApi = { houseOf: (p) => houses.get(active.get(p.id)) || "", sortedAt: () => 1 };
let exported = null;
// Portkey_Skills ปลอม: การ์ดฝึกที่เปิดอยู่ cards[player.id] = { o, cb }
let skillsUp = null; const cards = new Map(), closed = [], owned = new Map(), level = new Map();
const own = (p) => { const k = active.get(p.id); if (!owned.has(k)) owned.set(k, new Set()); return owned.get(k); };
const skillsApi = {
  lessonList: () => [["spell", "protego", "Protego"], ["spell", "lumos", "Lumos"], ["spell", "basic_cast", "Basic Cast"], ["spell", "crucio", "Crucio", true], ["talent", "swift", "Swift", false, 5], ["talent", "wiggenweld_1", "Wiggenweld Potency I", false, 7], ["talent", "noxious", "Noxious", false, 40], ["talent", "blood_curse", "Blood Curse", true, 47]]
    .map(([kind, key, en, dark, lv]) => ({ kind, key, en, th: `ผลของ ${en}`, y1: !["crucio", "noxious", "blood_curse"].includes(key), dark: !!dark, lv, img: "" })),
  lessonOpen: (p, o, cb) => { cards.set(p.id, { o, cb }); return null; },
  lessonClose: (p, msg) => { cards.delete(p.id); closed.push([p.id, msg]); return true; },
  lessonBlock: (p, kind, key) => { const d = skillsApi.lessonList().find((x) => x.key === key), lv = level.get(p.id) || 1; return own(p).has(`${kind}:${key}`) || !d.lv || lv >= d.lv ? null : `ขาดอีก ${d.lv - lv} เลเวล`; },
  lessonOwns: (p, kind, key) => key === "basic_cast" || own(p).has(`${kind}:${key}`), lessonAlways: (kind, key) => key === "basic_cast",
};
/** นักเรียนเล่นมินิเกม: ev ไปที่คาบ · ผ่าน = ได้คาถาแบบที่ Portkey_Skills ทำ */
const play = (p, ev) => { const c = cards.get(p.id); if (ev !== "pass") return c.cb(ev, {}); const id = `${c.o.kind}:${c.o.key}`, had = skillsApi.lessonOwns(p, c.o.kind, c.o.key); own(p).add(id); cards.delete(p.id); return c.cb("pass", { gained: !had, had }); };
let schoolUp = false, schoolApi = null;
global.Exports = { register: (n, a) => { exported = a; }, get: (res) => (res === "Portkey_Skills" ? skillsUp : res === "Portkey_School" ? (schoolUp ? schoolApi : null) : ({ "sixski-admin": sixski, Portkey_Bag: bagApi, Portkey_Dormitory: dormApi })[res] || null) };

const S = require("../server/main.js");
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }
const act = (page, p, type, data) => pages.get(page).act(p, type, data);
const state = (page, p, o = {}) => pages.get(page).state(p, o);

// ---- คน ----
const admin = mkPlayer(1, "Head", 900, { perms: ["*"] });
const prof = mkPlayer(2, "Prof Grey", 800, { perms: ["teacher"] });
const harry = mkPlayer(3, "Harry", 101);
const ron = mkPlayer(4, "Ron", 102);
const luna = mkPlayer(5, "Luna", 103);
const newbie = mkPlayer(6, "Newbie", 104);
houses.set(101, "Gryffindor"); houses.set(102, "Gryffindor"); houses.set(103, "Ravenclaw");
players = [admin, prof, harry, ron, luna, newbie];

test("เปิด resource: หน้า Home 3 หน้า, สิทธิ์ 4 อย่าง, สมุดในกระเป๋า, api", () => {
  flush();
  assert.ok(pages.has("bookQuest") && pages.has("bookTeach") && pages.has("bookSet"));
  for (const k of ["quests", "teacher", "admin", "settings"]) assert.ok(perms.has(`Portkey_Book.${k}`));
  assert.ok(virt && exported && typeof exported.event === "function");
  assert.deepStrictEqual(S.linkState(), { adminOk: true, bagOk: true });
  assert.strictEqual(errors.length, 0, errors.join("\n"));
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
  assert.strictEqual(pkg.version, S.VERSION);
});
test("v1.0.1 ยังไม่มีระบบลงทะเบียน / ยังไม่ลงเรียน = ไม่มีวิชาในสมุด", () => {
  const v = S.bookView(harry);
  assert.deepStrictEqual(v.subjects, []);
  assert.strictEqual(v.registered, false);
});
const ALL = ["คาถา", "ปรุงยา", "สมุนไพรศาสตร์", "การป้องกันตัวจากศาสตร์มืด", "แปลงร่าง", "ดาราศาสตร์", "การดูแลสัตว์วิเศษ", "การบินด้วยไม้กวาด"];
const regAll = { c101: ALL, c102: ALL, c103: ALL };
schoolApi = { version: "1.0.0", subjects: () => ALL, subjectsOf: (p) => regAll[S.keyOf(p)] || [], yearOf: () => 1, wandOf: () => "" };
test("v1.0.1 สมุดดึง Portkey_School เองได้ (เปิดคนละลำดับ) · ลงทะเบียนแล้วถึงมีวิชา", () => {
  schoolUp = true;
  assert.strictEqual(S.bookView(newbie).subjects.length, 0, "ยังไม่ลงทะเบียน");
  assert.strictEqual(S.bookView(harry).subjects.length, 8);
  assert.ok(S.bookView(harry).registered);
  fire("resourceStop", "Portkey_School"); schoolUp = false;
  assert.deepStrictEqual(S.bookView(harry).subjects, []);
  schoolUp = true; fire("resourceStart", "Portkey_School"); flush();
  assert.strictEqual(S.bookView(harry).subjects.length, 8);
});
test("ค่าเริ่มต้น: แท็บ 5 (ของสะสม/อื่นๆ ปิด) · ดอง 2 บท · 10 บทต่อวิชา", () => {
  assert.deepStrictEqual(S.settings.tabs.map((t) => [t.t, t.on]), [["info", true], ["study", true], ["hq", true], ["coll", false], ["other", false]]);
  assert.strictEqual(S.settings.limit, 2);
  const v = S.bookView(harry);
  assert.ok(v.subjects.every((s) => s.total === 10));
});
test("สมุดในกระเป๋า: สีตามบ้าน · ยังไม่มีบ้าน = ปกเดิม · คลิกขวาเปิด", () => {
  assert.match(virt.list(harry)[0].image, /closed-gryffindor\.webp$/);
  assert.match(virt.list(newbie)[0].image, /closed\.webp$/);
  assert.deepStrictEqual(virt.list(mkPlayer(99, "Ghost", null)), []);
  virt.run(harry, "book", "open");
  const v = last(harry, "pkbook:open");
  assert.ok(v && v.house === "Gryffindor" && v.houseTh === "กริฟฟินดอร์");
  for (const f of ["ui/img/closed-gryffindor.webp", "ui/img/open-wm-gryffindor.webp", "ui/book.html"]) assert.ok(fs.existsSync(path.join(__dirname, "..", f)), f);
});
test("ยังไม่มีบ้าน: เห็นแค่แท็บข้อมูลนักเรียน ไม่มีวิชา/ภารกิจ", () => {
  const v = S.bookView(newbie);
  assert.deepStrictEqual(v.tabs.map((t) => t.t), ["info"]);
  assert.deepStrictEqual(v.subjects, []);
  assert.deepStrictEqual(v.solo, []);
});
test("ตัวละครยังโหลดไม่เสร็จ: ไม่สร้างข้อมูล ไม่เปิดสมุด", () => {
  const ghost = mkPlayer(98, "Ghost", null);
  assert.strictEqual(S.bookView(ghost), null);
  S.openBook(ghost);
  assert.ok(!last(ghost, "pkbook:open"));
  assert.ok(!Object.keys(S.PL).some((k) => k === "cnull" || k === "cundefined"));
});

// ---- ภารกิจ ----
let fishQ, giveQ, manQ, teamQ;
test("แอดมินสร้างภารกิจ: ตกปลา / ส่งของ / ยืนยันเอง / ร่วมของบ้าน", () => {
  assert.match(act("bookQuest", admin, "save", { kind: "solo", name: "ตกปลาเทราต์", cond: { type: "fish", v: "fish_trout", n: 2 }, rw: [{ t: "hp", n: 10 }, { t: "sickle", n: 50 }] }), /บันทึก/);
  assert.match(act("bookQuest", admin, "save", { kind: "solo", name: "ส่งใบมินต์", cond: { type: "give", v: "mint", n: 3 }, rw: [] }), /บันทึก/);
  assert.match(act("bookQuest", admin, "save", { kind: "solo", name: "ช่วยฮากริด", cond: { type: "manual" }, rw: [{ t: "item", id: "mint", n: 1 }] }), /บันทึก/);
  assert.match(act("bookQuest", admin, "save", { kind: "team", name: "บ้านตกปลา 3 ตัว", cond: { type: "fish", n: 3 }, rw: [{ t: "hp", n: 30 }, { t: "galleon", n: 1 }], teamRw: "helpers" }), /บันทึก/);
  const qs = Object.values(S.QDB.list);
  [fishQ, giveQ, manQ, teamQ] = qs.map((q) => q.id);
  assert.strictEqual(qs.length, 4);
  assert.deepStrictEqual(S.QDB.list[giveQ].rw, [], "รางวัลไม่ใส่ก็ได้");
  assert.ok(pageEvents.some(([, id, ev]) => id === "bookQuest" && ev === "saved"));
});
test("ตรวจข้อมูลภารกิจ: ส่งของต้องเลือกไอเทม · ไปถึงสถานที่ต้องตั้งจุด · คนไม่มีสิทธิ์ทำไม่ได้", () => {
  assert.ok(act("bookQuest", admin, "save", { name: "x", cond: { type: "give", n: 1 } }).error);
  assert.ok(act("bookQuest", admin, "save", { name: "x", cond: { type: "place", n: 1 } }).error);
  assert.ok(act("bookQuest", harry, "save", { name: "x", cond: { type: "manual" } }).error);
  assert.strictEqual(state("bookQuest", harry), null);
  assert.strictEqual(Object.keys(S.QDB.list).length, 4);
});
test("นับเฉพาะสัญญาณที่ตรงเงื่อนไข: ปลาตัวอื่นไม่นับภารกิจเดี่ยว แต่นับภารกิจร่วม", () => {
  exported.event(harry, "fish", { id: "fish_carp", n: 1 });
  assert.strictEqual((S.PL.c101.sq[fishQ] || { c: 0 }).c, 0);
  const t = S.ST.team[Object.keys(S.ST.team).find((k) => k.startsWith(teamQ + "|") && k.endsWith("|Gryffindor"))];
  assert.strictEqual(t.c, 1);
});
test("ของที่ได้มาจากทางอื่น (มีในกระเป๋า/ซื้อ/คนให้) ไม่นับ: ภารกิจตกปลาไม่ดูกระเป๋า", () => {
  bagInv(harry).fish_trout = 10;
  exported.event(harry, "buy", { id: "fish_trout", n: 5 });
  assert.strictEqual((S.PL.c101.sq[fishQ] || { c: 0 }).c, 0);
});
test("ตกปลาครบ: สำเร็จ · ได้แต้มบ้าน + เงิน · ลงบันทึก · แจ้งในสมุด", () => {
  exported.event(harry, "fish", { id: "fish_trout", n: 1 });
  exported.event(harry, "fish", { id: "fish_trout", n: 1 });
  flush();
  const s = S.PL.c101.sq[fishQ];
  assert.ok(s.done && s.c === 2);
  assert.ok(awards.some(([h, n]) => h === "gryffindor" && n === 10));
  assert.ok(money.some(([id, t, n]) => id === 3 && t === "sickle" && n === 50));
  assert.strictEqual(S.PL.c101.pts, 10);
  assert.ok(S.LOG().some((l) => l.key === "c101" && l.st === "done" && l.q === "ตกปลาเทราต์"));
  assert.ok(msgs(harry).some((m) => /ภารกิจสำเร็จ: ตกปลาเทราต์/.test(m)));
  exported.event(harry, "fish", { id: "fish_trout", n: 1 });
  assert.strictEqual(S.LOG().filter((l) => l.q === "ตกปลาเทราต์").length, 1, "ไม่ได้ซ้ำ");
});
test("ภารกิจร่วม: ปลาของทุกคนในบ้านรวมกัน ครบ 3 = บ้านได้แต้ม · คนช่วยได้เกลเลียน · บ้านอื่นนับแยก", () => {
  // แฮร์รี่ตกไปแล้ว 3 ตัว (คาร์พ 1 + เทราต์ 2) ภารกิจร่วมไม่กำหนดชนิดปลา
  assert.ok(awards.some(([h, n]) => h === "gryffindor" && n === 30));
  assert.ok(money.some(([id, t]) => id === 3 && t === "galleon"));
  exported.event(ron, "fish", { id: "fish_carp", n: 1 });
  assert.ok(!money.some(([id, t]) => id === 4 && t === "galleon"), "รอนไม่ได้ช่วย (สำเร็จไปก่อนแล้ว)");
  exported.event(luna, "fish", { id: "fish_carp", n: 1 });
  const rk = Object.keys(S.ST.team).find((k) => k.endsWith("|Ravenclaw"));
  assert.ok(rk && S.ST.team[rk].c === 1 && !S.ST.team[rk].done);
  assert.ok(S.LOG().some((l) => l.kind === "team" && l.st === "done" && l.h === "Gryffindor"));
});
test("ส่งของ: หักจากกระเป๋าไม่เกินที่ขาด · ไม่มีของ = แจ้ง", () => {
  client.get("pkbook:act")(ron, JSON.stringify({ op: "give", qid: giveQ }));
  assert.ok(msgs(ron).some((m) => /ไม่มี ใบมินต์/.test(m)));
  bagInv(ron).mint = 5;
  client.get("pkbook:act")(ron, JSON.stringify({ op: "give", qid: giveQ }));
  assert.strictEqual(bagInv(ron).mint, 2);
  assert.ok(S.PL.c102.sq[giveQ].done);
});
test("แจ้งว่าทำเสร็จ › กล่องรอยืนยัน › แอดมินกด ✓ ได้รางวัล (แจ้งซ้ำไม่ได้)", () => {
  client.get("pkbook:act")(harry, { op: "ask", qid: manQ });
  client.get("pkbook:act")(harry, { op: "ask", qid: manQ });
  assert.strictEqual(S.ST.pend.length, 1);
  const st = state("bookQuest", admin);
  assert.strictEqual(st.pend.length, 1);
  assert.match(act("bookQuest", admin, "approve", { id: st.pend[0].id }), /Harry/);
  assert.strictEqual(bagInv(harry).mint, 1);
  assert.ok(S.PL.c101.sq[manQ].done);
  assert.ok(act("bookQuest", admin, "approve", { id: st.pend[0].id }).error, "กดซ้ำไม่ได้");
});
test("ไม่ผ่าน: บันทึกว่าไม่สำเร็จ · บันทึกมีแค่ สำเร็จ / ไม่สำเร็จ", () => {
  client.get("pkbook:act")(ron, { op: "ask", qid: manQ });
  act("bookQuest", admin, "reject", { id: S.ST.pend[0].id });
  assert.ok(S.LOG().some((l) => l.key === "c102" && l.st === "fail"));
  assert.ok(S.LOG().every((l) => l.st === "done" || l.st === "fail"));
  const st = state("bookQuest", admin, { lf: "fail" });
  assert.ok(st.log.length >= 1 && st.log.every((l) => l.st === "fail"));
  assert.ok(state("bookQuest", admin, { q: "#4" }).log.every((l) => l.key === "c102"), "ค้นด้วยเลข ID");
});
test("รางวัลตอนกระเป๋าเต็ม: เก็บไว้ให้ทีหลัง", () => {
  act("bookQuest", admin, "save", { kind: "solo", name: "ตกปลาอะไรก็ได้", cond: { type: "fish", n: 1 }, rw: [{ t: "item", id: "mint", n: 2 }] });
  bagFull = true;
  exported.event(luna, "fish", { id: "fish_x" });
  assert.strictEqual(S.PL.c103.owed.length, 1);
  bagFull = false;
  S.payOwed(luna);
  assert.strictEqual(S.PL.c103.owed.length, 0);
  assert.strictEqual(bagInv(luna).mint, 2);
});
test("ตกปลาได้ = นับ \"เก็บไอเทมได้เอง\" ด้วย", () => {
  act("bookQuest", admin, "save", { kind: "solo", name: "เก็บปลาเทราต์เอง", cond: { type: "loot", v: "fish_trout", n: 1 }, rw: [] });
  const id = Object.values(S.QDB.list).find((q) => q.name === "เก็บปลาเทราต์เอง").id;
  exported.event(luna, "fish", { id: "fish_trout" });
  assert.ok(S.PL.c103.sq[id].done);
});
test("สุ่มภารกิจ: เลือกจากคลังที่ติ๊กให้สุ่มได้ · สุ่มใหม่ไม่ซ้ำรอบก่อน", () => {
  const ids = [];
  for (let i = 0; i < 6; i++) { act("bookQuest", admin, "save", { kind: "solo", name: `สุ่ม ${i}`, cond: { type: "letter", n: 1 }, pool: true, rw: [] }); }
  for (const q of Object.values(S.QDB.list)) if (q.pool) ids.push(q.id);
  act("bookQuest", admin, "rnd", { k: "solo", n: 3, same: true });
  act("bookQuest", admin, "reroll", { k: "solo" });
  const a = S.ST.rnd.solo.cur.slice();
  assert.strictEqual(a.length, 3);
  assert.ok(a.every((id) => ids.includes(id)));
  act("bookQuest", admin, "reroll", { k: "solo" });
  assert.ok(S.ST.rnd.solo.cur.every((id) => !a.includes(id)), "ไม่ซ้ำรอบก่อน");
  const seen = S.activeSolo(S.PL.c101, "Gryffindor", 1).filter((q) => q.pool).map((q) => q.id).sort();
  assert.deepStrictEqual(seen, S.ST.rnd.solo.cur.slice().sort());
});
test("ขึ้นวันใหม่: ภารกิจรายวันที่ทำค้าง = ไม่สำเร็จ แล้วเริ่มใหม่", () => {
  act("bookQuest", admin, "save", { kind: "solo", name: "ส่งจดหมาย 3 ฉบับ", time: "daily", cond: { type: "letter", n: 3 }, rw: [] });
  const id = Object.values(S.QDB.list).find((q) => q.name === "ส่งจดหมาย 3 ฉบับ").id;
  exported.event(harry, "letter", {});
  assert.strictEqual(S.PL.c101.sq[id].c, 1);
  S.PL.c101.sq[id].r = "d1";   // ทำเป็นว่าเป็นของเมื่อวาน
  S.rollover(true);
  assert.ok(!S.PL.c101.sq[id]);
  assert.ok(S.LOG().some((l) => l.key === "c101" && l.q === "ส่งจดหมาย 3 ฉบับ" && l.st === "fail"));
});
test("เวลารอบ: วันใหม่ตอน 06:00 เวลาไทย · สัปดาห์ขึ้นวันจันทร์", () => {
  const t = (s) => Date.parse(s);
  assert.strictEqual(S.dayRound(t("2026-12-20T22:59:00Z")), S.dayRound(t("2026-12-19T23:00:00Z")));   // 05:59 กับ 06:00 เมื่อวาน
  assert.notStrictEqual(S.dayRound(t("2026-12-20T23:00:00Z")), S.dayRound(t("2026-12-20T22:59:00Z")));
  // จันทร์ 21 ธ.ค. 2026 06:00 (ไทย) = 20 ธ.ค. 23:00Z
  assert.notStrictEqual(S.weekRound(t("2026-12-20T23:00:00Z")), S.weekRound(t("2026-12-20T22:59:00Z")));
  assert.strictEqual(S.weekRound(t("2026-12-20T23:00:00Z")), S.weekRound(t("2026-12-27T22:59:00Z")));
  assert.strictEqual(S.endOf("2026-12-31"), t("2026-12-31T17:00:00Z"));
});
test("ไปถึงสถานที่: เดินเข้ารัศมีแล้วสำเร็จ", () => {
  act("bookQuest", admin, "save", { kind: "solo", name: "ไปหอคอย", cond: { type: "place", n: 1, place: { x: 1000, y: 0, z: 0, r: 5, label: "หอคอย" } }, rw: [] });
  const id = Object.values(S.QDB.list).find((q) => q.name === "ไปหอคอย").id;
  S.placeTick();
  assert.ok(!(S.PL.c101.sq[id] || {}).done);
  harry.position = { x: 1300, y: 0, z: 0 };
  S.placeTick();
  assert.ok(S.PL.c101.sq[id].done);
  harry.position = { x: 0, y: 0, z: 0 };
});

// ---- อาจารย์ ----
test("ตั้งอาจารย์ประจำวิชาด้วยเลข ID", () => {
  assert.match(act("bookSet", admin, "teacher", { sid: "#2" }), /บันทึก/);
  assert.match(act("bookSet", admin, "teacher", { key: "c800", subjects: ["ปรุงยา", "ไม่มีวิชานี้"] }), /บันทึก/);
  assert.deepStrictEqual(S.settings.teachers.c800.subjects, ["ปรุงยา"]);
  assert.ok(act("bookSet", prof, "teacher", { key: "c800", subjects: ["คาถา"] }).error, "อาจารย์ตั้งเองไม่ได้");
});
test("อาจารย์เห็นแค่วิชาตัวเอง · ทำวิชาอื่นไม่ได้", () => {
  const st = state("bookTeach", prof, { as: "c900" });
  assert.deepStrictEqual(st.subs, ["ปรุงยา"]);
  assert.strictEqual(st.admin, false);
  assert.deepStrictEqual(st.teachers, []);
  assert.ok(act("bookTeach", prof, "chapters", { sub: "คาถา", n: 5 }).error);
  assert.strictEqual(state("bookTeach", harry), null);
});
test("อาจารย์ตั้งจำนวนบท: สมุดขึ้นตราเท่าจำนวนบท", () => {
  assert.match(act("bookTeach", prof, "chapters", { sub: "ปรุงยา", n: 6 }), /6 บท/);
  const v = S.bookView(harry);
  assert.strictEqual(v.subjects.find((s) => s.name === "ปรุงยา").total, 6);
  assert.strictEqual(v.subjects.find((s) => s.name === "คาถา").total, 10);
});
let brewQ, herbQ;
test("มอบภารกิจบทเรียนได้หลายภารกิจต่อบท · รางวัลอาจารย์ติดเพดาน", () => {
  assert.match(act("bookTeach", prof, "lessonAdd", { sub: "ปรุงยา", ch: 1, quest: { name: "ปรุงยาแก้พิษ", cond: { type: "brew", v: "antidote", n: 1 }, rw: [{ t: "hp", n: 500 }] } }), /มอบภารกิจ/);
  assert.match(act("bookTeach", prof, "lessonAdd", { sub: "ปรุงยา", ch: 1, quest: { name: "ส่งใบมินต์ให้อาจารย์", cond: { type: "give", v: "mint", n: 1 }, rw: [] } }), /มอบภารกิจ/);
  const ids = S.QDB.lessons["ปรุงยา|1"];
  assert.strictEqual(ids.length, 2);
  [brewQ, herbQ] = ids;
  assert.strictEqual(S.QDB.list[brewQ].rw[0].n, 20, "เพดานแต้มบ้าน 20");
  assert.strictEqual(S.QDB.list[brewQ].lesson, true);
  assert.ok(!S.activeSolo(S.PL.c101, "Gryffindor", 1).some((q) => q.id === brewQ), "ภารกิจบทเรียนไม่โผล่ในภารกิจบ้าน");
});
test("ประทับตรา: ต้องเรียงบท · ได้ตราแล้วมีภารกิจบทเรียนในสมุด", () => {
  assert.ok(act("bookTeach", prof, "stamp", { sub: "ปรุงยา", ch: 2, keys: ["c101"] }).error, "ข้ามบทไม่ได้");
  assert.match(act("bookTeach", prof, "stamp", { sub: "ปรุงยา", ch: 1, keys: ["c101", "c102", "c104"] }), /2 คน.*ข้าม 1/);
  assert.strictEqual(S.PL.c101.stamps["ปรุงยา"], 1);
  assert.ok(!S.PL.c104.stamps["ปรุงยา"], "ยังไม่มีบ้าน ประทับไม่ได้");
  const s = S.bookView(harry).subjects.find((x) => x.name === "ปรุงยา");
  assert.deepStrictEqual(s.pend, [1]);
  assert.strictEqual(s.quests.length, 2);
  assert.strictEqual(s.passed, 0);
  assert.ok(S.LOG().some((l) => l.kind === "stamp" && l.key === "c101" && l.by === "Prof Grey"));
});
test("ดองได้ไม่เกิน 2 บท: บท 3 ประทับไม่ได้จนกว่าจะทำภารกิจบทเก่า", () => {
  assert.match(act("bookTeach", prof, "stamp", { sub: "ปรุงยา", ch: 2, keys: ["c101"] }), /1 คน/);
  assert.deepStrictEqual(S.pendingOf(S.PL.c101, "ปรุงยา"), [1], "บท 2 ไม่มีภารกิจ = ผ่านเลย");
  act("bookTeach", prof, "lessonAdd", { sub: "ปรุงยา", ch: 3, quest: { name: "ปรุงยาอะไรก็ได้", cond: { type: "brew", n: 1 }, rw: [] } });
  act("bookTeach", prof, "stamp", { sub: "ปรุงยา", ch: 3, keys: ["c101"] });
  assert.deepStrictEqual(S.pendingOf(S.PL.c101, "ปรุงยา"), [1, 3]);
  const err = act("bookTeach", prof, "stamp", { sub: "ปรุงยา", ch: 4, keys: ["c101"] });
  assert.ok(err.error, "ค้าง 2 บทแล้ว");
  const st = state("bookTeach", prof, { sub: "ปรุงยา", ch: 4, all: true });
  assert.strictEqual(st.list.find((x) => x.key === "c101").st, "full");
});
test("ทำภารกิจบทเรียน: ผ่านบท = 1 หน่วยกิต · ยาแก้พิษนับเฉพาะปรุงยาเอง", () => {
  exported.event(harry, "brew", { id: "antidote" });   // นับทั้งบท 1 (ยาแก้พิษ) และบท 3 (ยาอะไรก็ได้)
  assert.deepStrictEqual(S.pendingOf(S.PL.c101, "ปรุงยา"), [1]);
  bagInv(harry).mint = 1;
  client.get("pkbook:act")(harry, { op: "give", qid: herbQ, lesson: "ปรุงยา|1" });
  assert.deepStrictEqual(S.pendingOf(S.PL.c101, "ปรุงยา"), []);
  assert.strictEqual(S.passedOf(S.PL.c101, "ปรุงยา"), 3);
  assert.strictEqual(exported.creditsOf(harry), 3);
  assert.ok(msgs(harry).some((m) => /ผ่าน ปรุงยา บท 1 แล้ว/.test(m)));
  assert.deepStrictEqual(exported.progressOf(harry)["ปรุงยา"], { passed: 3, stamped: 3, total: 6, pending: 0 });
});
test("อาจารย์กดให้ผ่านเอง (ภารกิจยืนยันเอง)", () => {
  assert.match(act("bookTeach", prof, "pass", { sub: "ปรุงยา", ch: 1, key: "c102", id: brewQ }), /Ron/);
  assert.ok(S.PL.c102.lq[`ปรุงยา|1|${brewQ}`].done);
});
test("ลดจำนวนบทต่ำกว่าบทที่มีคนได้ตราไม่ได้", () => {
  assert.ok(act("bookTeach", prof, "chapters", { sub: "ปรุงยา", n: 2 }).error);
  assert.match(act("bookTeach", prof, "chapters", { sub: "ปรุงยา", n: 3 }), /3 บท/);
});
test("ยกเลิกตราล่าสุด: ตราและภารกิจบทนั้นหายไป", () => {
  act("bookTeach", prof, "chapters", { sub: "ปรุงยา", n: 6 });
  act("bookTeach", prof, "stamp", { sub: "ปรุงยา", ch: 2, keys: ["c102"] });
  const h = state("bookTeach", prof).hist[0];
  assert.strictEqual(h.ch, 2);
  assert.match(act("bookTeach", prof, "undo", { id: h.id }), /1 คน/);
  assert.strictEqual(S.PL.c102.stamps["ปรุงยา"], 1);
  assert.ok(!S.LOG().some((l) => l.key === "c102" && l.q === "ตราประทับ ปรุงยา บทที่ 2"));
});
test("แอดมินเข้าใช้เป็นอาจารย์: ทำได้เฉพาะวิชาของอาจารย์คนนั้น · บันทึกว่า (แทน …)", () => {
  const st = state("bookTeach", admin, { as: "c800" });
  assert.deepStrictEqual(st.subs, ["ปรุงยา"]);
  assert.ok(st.teachers.some((t) => t.key === "c800"));
  assert.ok(act("bookTeach", admin, "stamp", { as: "c800", sub: "คาถา", ch: 1, keys: ["c103"] }).error);
  act("bookTeach", admin, "stamp", { as: "c800", sub: "ปรุงยา", ch: 1, keys: ["c103"] });
  assert.ok(S.LOG().some((l) => l.key === "c103" && l.kind === "stamp" && l.by === "Head (แทน Prof Grey)"));
  assert.ok(state("bookTeach", admin, {}).subs.length >= 8, "แอดมินไม่เลือก = ทุกวิชา");
});
test("ระบบลงทะเบียนเรียน: วิชาในสมุดตามที่ลงทะเบียน · ชั้นปี · ไม้กายสิทธิ์ · ยังไม่ลงทะเบียน = ประทับไม่ได้", () => {
  const reg = { c101: ["ปรุงยา", "คาถา"], c102: ["คาถา"] };
  exported.setSource("school", {
    subjects: () => ["ปรุงยา", "คาถา", "ดาราศาสตร์"], subjectsOf: (p) => reg[S.keyOf(p)] || [], yearOf: (p) => (S.keyOf(p) === "c101" ? 2 : 1), wandOf: () => "ไม้ฮอลลี่ 11 นิ้ว",
  });
  const v = S.bookView(harry);
  assert.deepStrictEqual(v.subjects.map((s) => s.name), ["ปรุงยา", "คาถา"]);
  assert.strictEqual(v.year, "ปี 2");
  assert.strictEqual(v.wand, "ไม้ฮอลลี่ 11 นิ้ว");
  assert.ok(v.registered);
  assert.ok(act("bookTeach", prof, "stamp", { sub: "ปรุงยา", ch: 2, keys: ["c102"] }).error, "รอนไม่ได้ลงปรุงยา");
  assert.ok(act("bookSet", admin, "subjects", { list: ["a"] }).error, "รายวิชามาจากระบบลงทะเบียน");
  assert.deepStrictEqual(exported.finishedOf(harry), []);
});
test("ผ่านครบทุกบท = finishedOf ส่งชื่อวิชาให้ระบบลงทะเบียน", () => {
  act("bookTeach", prof, "chapters", { sub: "ปรุงยา", n: 3 });
  assert.deepStrictEqual(exported.finishedOf(harry), ["ปรุงยา"]);
  exported.setSource("school", schoolApi);
});

// ---- ตั้งค่าสมุด ----
test("ตั้งแท็บ: สูงสุด 6 · เปลี่ยนชื่อ/ปิดแท็บ สมุดเปลี่ยนตาม", () => {
  const tabs = S.settings.tabs.map((t) => ({ ...t }));
  tabs[2].n = "ภารกิจ"; tabs[0].on = true; tabs.push({ n: "โน้ต", t: "notes", on: true, who: "all" });
  assert.match(act("bookSet", admin, "tabs", { tabs }), /บันทึก/);
  assert.deepStrictEqual(S.bookView(harry).tabs.map((t) => t.n), ["ข้อมูลนักเรียน", "การเรียน", "ภารกิจ", "โน้ต"]);
  assert.ok(act("bookSet", admin, "tabs", { tabs: tabs.concat(tabs) }).error);
  assert.ok(act("bookSet", prof, "tabs", { tabs }).error);
});
test("กติกา: ดองได้กี่บทปรับได้", () => {
  act("bookSet", admin, "rules", { limit: 3, caps: { hp: 50 } });
  assert.strictEqual(S.settings.limit, 3);
  assert.strictEqual(S.settings.caps.hp, 50);
  assert.strictEqual(S.bookView(harry).limit, 3);
});
test("v1.0.2 ตั้งขนาดสมุด / ความดังเสียงพลิกหน้า (มีขอบเขต)", () => {
  assert.deepStrictEqual(S.bookView(harry).look, { size: 100, sfx: 60 }, "ค่าเริ่มต้น");
  act("bookSet", admin, "rules", { look: { size: 80, sfx: 0 } });
  assert.deepStrictEqual(S.bookView(harry).look, { size: 80, sfx: 0 });
  assert.deepStrictEqual(state("bookSet", admin).look, { size: 80, sfx: 0 });
  act("bookSet", admin, "rules", { look: { size: 10, sfx: 500 } });
  assert.deepStrictEqual(S.settings.look, { size: 50, sfx: 100 });
  assert.ok(act("bookSet", prof, "rules", { look: { size: 70 } }).error, "อาจารย์ตั้งไม่ได้");
  act("bookSet", admin, "rules", { look: { size: 100, sfx: 60 } });
});
test("โน้ตส่วนตัวบันทึกได้", () => {
  client.get("pkbook:act")(harry, { op: "notes", text: "จำ: ต้องไปห้องปรุงยา" });
  assert.strictEqual(S.PL.c101.notes, "จำ: ต้องไปห้องปรุงยา");
  assert.strictEqual(S.bookView(harry).notes, "จำ: ต้องไปห้องปรุงยา");
});
test("v1.6.0 ภารกิจนั่งโต๊ะอาหาร: เลือกมื้อเช้านับเฉพาะมื้อเช้า · เว้นว่างนับทุกมื้อ", () => {
  const c = state("bookQuest", admin).conds.find((x) => x.k === "dine");
  assert.deepStrictEqual(c.opts.map((o) => o.label), ["มื้อเช้า", "มื้อเย็น"]);
  act("bookQuest", admin, "save", { kind: "solo", name: "กินเช้า", cond: { type: "dine", v: "มื้อเช้า", n: 3 }, rw: [] });
  act("bookQuest", admin, "save", { kind: "solo", name: "กินอะไรก็ได้", cond: { type: "dine", n: 3 }, rw: [] });
  const id = (n) => Object.values(S.QDB.list).find((q) => q.name === n).id, ev = (k, name) => exported.event(harry, "dine", { id: k, name, n: 1 });
  ev("dinner", "มื้อเย็น"); ev("breakfast", "มื้อเช้า"); ev("breakfast", "มื้อเช้า");
  assert.strictEqual(S.PL.c101.sq[id("กินเช้า")].c, 2); assert.ok(!S.PL.c101.sq[id("กินเช้า")].done);
  assert.ok(S.PL.c101.sq[id("กินอะไรก็ได้")].done);
  ev("breakfast", "มื้อเช้า"); assert.ok(S.PL.c101.sq[id("กินเช้า")].done);
});
test("ระบบอื่นเพิ่มเงื่อนไขเองได้", () => {
  assert.ok(exported.registerCondition("quidditch", { n: "ชนะควิดดิช", tgt: "none", unit: "นัด" }));
  assert.ok(state("bookQuest", admin).conds.some((c) => c.k === "quidditch"));
  act("bookQuest", admin, "save", { kind: "solo", name: "ชนะควิดดิช", cond: { type: "quidditch", n: 1 }, rw: [] });
  const id = Object.values(S.QDB.list).find((q) => q.name === "ชนะควิดดิช").id;
  exported.event(harry, "quidditch", {});
  assert.ok(S.PL.c101.sq[id].done);
  assert.ok(!exported.registerCondition("bad name", { n: "x" }));
});

// ---- ผูกกับตัวละคร ----
test("ออกแล้วเข้าใหม่ได้ player id ใหม่: ยังเป็นข้อมูลเดิม", () => {
  fire("playerDisconnect", harry);
  active.delete(3);
  const again = mkPlayer(33, "Harry", null);
  players = players.filter((p) => p !== harry).concat(again);
  fire("hmp:character:loaded", { player: again, character: { id: 101, firstName: "Harry", lastName: "Potter" } });
  active.set(33, 101);
  flush();
  assert.strictEqual(S.keyOf(again), "c101");
  assert.strictEqual(S.PL.c101.name, "Harry Potter");
  assert.strictEqual(S.bookView(again).credits, 3);
});
const PLr = (k) => S.PL[k]; let clsDump = null;
// ================= v1.3.0 ห้องเรียน =================
const cls = (p, a, d) => { client.get("pkbook:act")(p, JSON.stringify({ op: "cls", data: { a, ...(d || {}) } })); return last(p, "pkbook:cls"); };
const seen = (p) => cls(p, "get").live.stu.reduce((o, s) => ({ ...o, [s.key]: s.st }), {});
let T1 = null, H = null, R = null, U = null;
const before = JSON.stringify(S.PL), teachersBefore = JSON.stringify(S.settings.teachers);   // จบชุดนี้แล้วคืนข้อมูลเดิม ให้เทสถัดไป
test("v1.3.0 ห้องเรียน: เห็นแท็บเฉพาะอาจารย์ · นักเรียนสั่งไม่ได้ · ไม่มีระบบสกิล = บอก", () => {
  H = players.find((p) => S.keyOf(p) === "c101"); R = players.find((p) => S.keyOf(p) === "c102"); U = players.find((p) => S.keyOf(p) === "c103"); T1 = players.find((p) => S.keyOf(p) === "c800");
  S.settings.teachers.c800 = { name: "Prof Grey", subjects: ["คาถา", "ปรุงยา"] };
  for (const p of [T1, H, R, U]) { p.position = { x: 0, y: 0, z: 0 }; p.connected = true; }
  assert.ok(S.bookView(T1).tabs.some((t) => t.t === "class") && !S.bookView(H).tabs.some((t) => t.t === "class"));
  const n = H.sent.length; client.get("pkbook:act")(H, JSON.stringify({ op: "cls", data: { a: "get" } })); assert.strictEqual(H.sent.length, n);
  assert.strictEqual(cls(T1, "get").ready, false);
  skillsUp = skillsApi;
});
test("v1.3.0 รายการที่สอน: แยกตามวิชา · ศาสตร์มืดปิดไว้ · แอดมินย้ายวิชาได้", () => {
  const ids = (sub) => cls(T1, "get", { sub }).items.map((x) => x.id);
  assert.deepStrictEqual(ids("คาถา"), ["spell:protego", "spell:lumos", "spell:basic_cast", "talent:swift"]);
  assert.deepStrictEqual(ids("ปรุงยา"), ["talent:wiggenweld_1"]);
  act("bookSet", admin, "cls", { id: "talent:swift", sub: "ปรุงยา" }); assert.deepStrictEqual(ids("ปรุงยา"), ["talent:swift", "talent:wiggenweld_1"]);
  act("bookSet", admin, "cls", { id: "talent:swift", sub: "คาถา" }); assert.deepStrictEqual(S.settings.cls.map, {});
  const D = "การป้องกันตัวจากศาสตร์มืด";
  assert.deepStrictEqual(cls(admin, "get", { sub: D }).items, []);
  act("bookSet", admin, "cls", { dark: true }); assert.deepStrictEqual(cls(admin, "get", { sub: D }).items.map((x) => x.id), ["spell:crucio", "talent:blood_curse"]);
  act("bookSet", admin, "cls", { dark: false });
});
test("v1.3.0 เปิดคาบ: เฉพาะคนลงวิชานี้และอยู่ในห้อง · คนอยู่ไกลลงว่าขาด", () => {
  U.position = { x: 999999, y: 0, z: 0 };
  let v = cls(T1, "get", { sub: "คาถา", ch: 1, items: ["spell:protego"] });
  assert.ok(v.list.find((s) => s.key === "c101").ok && v.out.find((s) => s.key === "c103").txt === "ไม่อยู่ในห้อง");
  delete PLr("c101").stamps["คาถา"]; delete PLr("c102").stamps["คาถา"]; delete PLr("c103").stamps["คาถา"];
  cls(T1, "start", { sub: "คาถา", ch: 1, items: [], keys: ["c101"] }); assert.strictEqual(S.live.size, 0);
  cls(T1, "start", { sub: "แปลงร่าง", ch: 1, items: ["spell:protego"], keys: ["c101"] }); assert.strictEqual(S.live.size, 0, "ไม่ได้สอนวิชานี้");
  v = cls(T1, "start", { sub: "คาถา", ch: 1, items: ["spell:protego", "spell:lumos"], keys: ["c101", "c102", "c103", "c104", "c800"] });
  assert.strictEqual(S.live.size, 1); assert.deepStrictEqual([...cards.keys()].sort(), [H.id, R.id].sort());
  assert.match(cards.get(H.id).o.sub, /วิชาคาถา บทที่ 1 \(1\/2\)/);
  assert.strictEqual(seen(T1).c103, "absent"); assert.ok(!("c104" in seen(T1)));
  cls(T1, "start", { sub: "คาถา", ch: 1, items: ["spell:lumos"], keys: ["c101"] }); assert.strictEqual(S.CL.list.length, 1, "เปิดซ้อนไม่ได้");
});
test("v1.3.0 ไม่ผ่านลองใหม่ได้ · ผ่าน = ตรา 1 ครั้งต่อคาบ + แต้มบ้านทุกคาถา · ต่อคาถาถัดไปเอง", () => {
  awards = [];
  play(H, "start"); play(H, "fail"); assert.strictEqual(seen(T1).c101, "fail"); play(H, "start");
  assert.match(cls(T1, "get").live.stu.find((s) => s.key === "c101").txt, /ครั้งที่ 2/);
  const r = play(H, "pass"); assert.match(r.t, /ประทับตราวิชาคาถา บทที่ 1 แล้ว · \+5 แต้มบ้าน/);
  assert.strictEqual(PLr("c101").stamps["คาถา"], 1); assert.strictEqual(awards.length, 1); assert.strictEqual(awards[0][1], 5);
  flush(); assert.strictEqual(cards.get(H.id).o.key, "lumos");
  play(H, "start"); const r2 = play(H, "pass"); assert.strictEqual(r2.t, "+5 แต้มบ้าน");
  assert.strictEqual(PLr("c101").stamps["คาถา"], 1); assert.strictEqual(awards.length, 2); assert.strictEqual(seen(T1).c101, "pass");
});
test("v1.3.0 มาสาย: เดินเข้าห้องแล้วกดให้เข้าฝึก · หลุดแล้วกลับมาได้การ์ดคืน", () => {
  cls(T1, "add", { key: "c103" }); assert.strictEqual(seen(T1).c103, "absent", "ยังอยู่ไกล");
  U.position = { x: 100, y: 0, z: 0 }; assert.ok(cls(T1, "get").list.find((s) => s.key === "c103").ok);
  cls(T1, "add", { key: "c103" }); assert.strictEqual(seen(T1).c103, "wait"); assert.ok(cards.has(U.id));
  play(R, "left"); cards.delete(R.id); assert.strictEqual(seen(T1).c102, "left");
  S.onCharacterLoaded({ player: R, character: { id: 102 } }); flush(); assert.strictEqual(cards.get(R.id).o.state, "later");
});
test("v1.3.0 จบคาบ: ปิดการ์ดที่ค้าง · ลงประวัติ · อาจารย์คนอื่นไม่เห็น แอดมินเห็น", () => {
  cls(T1, "end"); assert.strictEqual(S.live.size, 0); assert.ok(!cards.has(R.id) && !cards.has(U.id));
  const v = cls(T1, "get", { hist: S.CL.list[0].id });
  assert.strictEqual(v.live, null); assert.deepStrictEqual([v.hist[0].n, v.hist[0].all], [1, 3]);
  assert.strictEqual(v.rec.stu.find((s) => s.key === "c102").st, "fail"); assert.ok(v.rec.stu.find((s) => s.key === "c102").can);
  assert.strictEqual(cls(admin, "get", {}).hist.length, 1);
  const T2 = mkPlayer(70, "Prof Two", 801, { perms: ["teacher"] }); players.push(T2); assert.strictEqual(cls(T2, "get", { hist: S.CL.list[0].id }).hist.length, 0); players.pop();
});
test("v1.3.0 สอบซ่อม: ต้องยืนใกล้ · ผ่านแล้วผลกลับไปคาบเดิม ได้ตราและแต้มเท่าเดิม", () => {
  const id = S.CL.list[0].id; awards = [];
  R.position = { x: 999999, y: 0, z: 0 }; cls(T1, "makeup", { id, key: "c102" }); assert.strictEqual(S.live.size, 0);
  R.position = { x: 0, y: 0, z: 0 }; cls(T1, "makeup", { id, key: "c102" }); assert.match(cards.get(R.id).o.sub, /^สอบซ่อม/);
  play(R, "start"); play(R, "pass"); flush(); play(R, "start"); play(R, "pass"); flush();
  assert.strictEqual(S.live.size, 0, "ผ่านครบแล้วจบเอง"); assert.strictEqual(S.CL.list.length, 1);
  const x = S.CL.list[0].stu.c102; assert.ok(x.st === "pass" && x.stamped && x.mk && x.hp === 10); assert.strictEqual(awards.length, 2); assert.strictEqual(PLr("c102").stamps["คาถา"], 1);
});
test("v1.3.0 ฝึกซ้ำ: ไม่ได้แต้มซ้ำ · เลเวลไม่ถึงเข้าไม่ได้ และบอกว่าขาดเท่าไหร่", () => {
  awards = []; cls(T1, "start", { sub: "คาถา", ch: 1, items: ["spell:protego"], keys: ["c101"] });
  play(H, "start"); assert.match(play(H, "pass").t, /ทบทวน/); assert.strictEqual(awards.length, 0); cls(T1, "end");
  const v = cls(T1, "get", { items: ["talent:swift"] }); const row = v.list.find((x) => x.key === "c101"); assert.deepStrictEqual([row.ok, row.txt], [false, "ขาดอีก 4 เลเวล"]);
  cls(T1, "start", { sub: "คาถา", ch: 1, items: ["talent:swift"], keys: ["c101"] }); assert.strictEqual(S.live.size, 0);
});
test("v1.3.0 อาจารย์หลุดเกิน 5 นาที = จบคาบเอง · api ที่เรียกมีจริงใน Portkey_Skills", () => {
  cls(T1, "start", { sub: "คาถา", ch: 1, items: ["spell:protego"], keys: ["c101"] }); assert.strictEqual(S.live.size, 1);
  const keep = players; players = players.filter((p) => p !== T1); S.clsTick(); assert.strictEqual(S.live.size, 1);
  for (const c of S.live.values()) c.away -= 6 * 60000; S.clsTick(); assert.strictEqual(S.live.size, 0); players = keep;
  const src = fs.readFileSync(path.join(__dirname, "..", "..", "Portkey_Skills", "server", "main.js"), "utf8").split('Exports.register("api"')[1];
  for (const k of Object.keys(skillsApi)) assert.ok(new RegExp(`\\n  ${k}[:(]`).test(src), k);
  if (process.env.PKBOOK_DUMP) {
    U.position = { x: 999999, y: 0, z: 0 }; clsDump = { before: cls(T1, "get", { items: ["spell:protego"], hist: "" }) };
    cls(T1, "start", { sub: "คาถา", ch: 1, items: ["spell:protego"], keys: ["c101", "c102"] }); play(H, "start"); U.position = { x: 0, y: 0, z: 0 }; clsDump.during = cls(T1, "get"); cls(T1, "end"); clsDump.hist = cls(T1, "get", { hist: S.CL.list[0].id }); clsDump.view = S.bookView(T1);
  }
});
// ================= v1.4.0 คาบดวลเวท =================
const DADA = "การป้องกันตัวจากศาสตร์มืด"; let now = Date.now(), pairs = [], links = [], tables = [], sounds = [], rules = { enabled: true, curses: "on" }, linkFail = false, dDump = {};
const realNow = Date.now; const step = (ms) => { for (let i = 0; i < ms; i += 250) { now += 250; S.duel.tick(); } };
const dl = (p) => last(p, "pkbook:duel"), dsend = (p, d) => client.get("pkbook:duel")(p, JSON.stringify(d));
const fighter = (p, max) => { p.log = []; p.maxHealth = max; p.damageGivenMultiplier = 1.3; p.damageTakenMultiplier = 1; for (const f of ["setHealth", "endKneel", "setHealthRecovery"]) p[f] = (v) => p.log.push([f, v]);
  p.setDamageGivenMultiplier = (v) => { p.damageGivenMultiplier = v; }; p.setDamageTakenMultiplier = (v) => { p.damageTakenMultiplier = v; }; p.dead = false; p.isDead = () => p.dead; };
const goFight = () => { dsend(H, { ev: "ready" }); dsend(R, { ev: "ready" }); step(3250); };
test("v1.4.0 คาบดวล: ต้องสอนวิชานี้และเกมต้องรองรับ · เปิดแล้วเวทีขึ้น · เปิดซ้อนไม่ได้", () => {
  Date.now = () => now; for (const [p, m] of [[H, 100], [R, 200], [U, 100]]) { fighter(p, m); p.position = { x: 0, y: 0, z: 0 }; }
  cls(T1, "dopen", { size: "long", ch: 1 }); assert.strictEqual(S.duelCls(), null, "ไม่ได้สอนวิชานี้");
  S.settings.teachers.c800.subjects = ["คาถา", DADA];
  cls(T1, "dopen", { size: "long", ch: 1 }); assert.match(msgs(T1).pop(), /ยังไม่มีระบบดวล/);
  global.Pvp = { getRules: () => ({ ...rules }), configure: (x) => { Object.assign(rules, x); return rules; }, setPair: (a, b, o) => { pairs.push([a.id, b.id, o]); return true; }, getVitals: (id) => (id === H.id ? { hp: 90, max: 100 } : { hp: 50, max: 200 }) };
  global.Audio = { playSoundAt: (...a) => { sounds.push(a); return 1; }, playSoundForPlayer: (p, ev) => { sounds.push([p.id, ev]); return 1; } };
  global.World = { setDuelingTable: (t) => { tables.push(t); return true; } };
  global.WandLink = { start: (a, b) => { if (linkFail) throw new Error("too close"); const l = { id: 900 + links.length, ratio: 0.5, connected: false, push(p, n) { this.ratio = Math.min(1, Math.max(0, this.ratio + (p.id === a.id ? n : -n))); return this.ratio; }, end(w) { this.won = w; return true; } }; links.push(l); return l; } };
  dDump.before = cls(T1, "get", { sub: DADA, ch: 1 }); assert.ok(dDump.before.duel && !dDump.before.duel.why); assert.strictEqual(cls(T1, "get", { sub: "คาถา" }).duel, null);
  const v = cls(T1, "dopen", { size: "short", ch: 1, sub: DADA }); assert.deepStrictEqual(tables, ["short"]); assert.ok(v.duel.live.stu.some((s) => s.key === "c101" && s.ok));
  cls(admin, "dopen", { size: "long", ch: 1 }); assert.match(msgs(admin).pop(), /เปิดอยู่แล้ว/); cls(T1, "start", { sub: "คาถา", ch: 1, items: ["spell:protego"], keys: ["c101"] }); assert.strictEqual(S.live.size, 0);
});
test("v1.4.0 จับคู่: ทั้งคู่ต้องกด F · นับ 3-2-1 · ดาเมจไม่ขึ้นกับเลเวล · คำสาปต้องห้ามปิด", () => {
  cls(T1, "dpair", { x: "c101", y: "c101" }); assert.ok(!S.duel.busy(H)); cls(T1, "dpair", { x: "c101", y: "zzz" }); assert.ok(!S.duel.busy(H));
  cls(T1, "dpair", { x: "c101", y: "c102" }); assert.strictEqual(dl(H).op, "ask"); dsend(U, { ev: "ready" });
  dsend(H, { ev: "ready" }); dsend(H, { ev: "ready" }); assert.strictEqual(dl(H).op, "wait"); assert.strictEqual(pairs.length, 0);
  cls(T1, "dpair", { x: "c101", y: "c103" }); assert.match(msgs(T1).pop(), /กำลังดวล/);
  dsend(R, { ev: "ready" }); assert.deepStrictEqual([dl(H).op, dl(H).n], ["count", 3]); assert.strictEqual(rules.curses, "off");
  assert.deepStrictEqual([H.damageGivenMultiplier, H.damageTakenMultiplier, R.damageTakenMultiplier], [1, 1, 2]);
  step(1000); assert.strictEqual(dl(H).n, 2); assert.strictEqual(pairs.length, 0); step(2000); assert.strictEqual(dl(H).op, "fight"); assert.deepStrictEqual(pairs[0][2], { hostile: true, aim: "lock", defeat: "kneel" });
  dDump.during = cls(T1, "get"); assert.strictEqual(dDump.during.duel.live.m.txt, "กำลังดวล");
});
test("v1.4.0 1:1 = ลำแสงชนกัน · กดเร็วเกินคนไม่นับ · ชนะได้ 5 แพ้ได้ 2 + ตราทั้งคู่ · คืนค่าเดิมครบ", () => {
  awards = []; for (const k of ["c101", "c102"]) delete PLr(k).stamps[DADA];
  fire("pvpDefeat", R, U, "kneel"); assert.strictEqual(dl(H).op, "fight", "คนนอกไม่เกี่ยว");
  fire("pvpDefeat", R, H, "kneel"); assert.deepStrictEqual([dl(H).win, dl(H).me, dl(R).foe], [true, 1, 1]); assert.strictEqual(pairs.at(-1)[2], null); fire("pvpDefeat", R, H, "kneel"); assert.strictEqual(dl(H).me, 1);
  step(5000); assert.strictEqual(dl(H).op, "count"); step(3000); fire("pvpDefeat", H, R, "kneel"); step(5250);
  assert.strictEqual(dl(H).op, "link"); assert.strictEqual(links.length, 1); dsend(H, { ev: "mash", n: 5 }); assert.strictEqual(links[0].ratio, 0.5);
  links[0].connected = true; step(500); assert.strictEqual(dl(H).on, true);
  dsend(H, { ev: "mash", n: 9999 }); assert.ok(links[0].ratio < 0.7); for (let i = 0; i < 60 && dl(H).op === "link"; i++) { now += 200; dsend(H, { ev: "mash", n: 2 }); S.duel.tick(); }
  assert.strictEqual(links[0].won, H); step(5250);
  assert.deepStrictEqual([dl(H).op, dl(H).win, dl(R).win], ["end", true, false]); assert.match(dl(H).t, /ประทับตราบทที่ 1 แล้ว · \+5 แต้มบ้าน/); assert.match(dl(R).t, /\+2 แต้มบ้าน/);
  assert.deepStrictEqual(awards.map((x) => x[1]), [5, 2]); assert.strictEqual(PLr("c102").stamps[DADA], 1);
  assert.deepStrictEqual([H.damageGivenMultiplier, R.damageTakenMultiplier, rules.curses], [1.3, 1, "on"]); assert.deepStrictEqual(R.log.at(-1), ["setHealthRecovery", true]); assert.ok(!S.duel.busy(H));
});
test("v1.4.0 ดวลซ้ำในคาบไม่ได้แต้มซ้ำ · หมดเวลาตัดสินที่เลือด · เปิดลำแสงไม่ได้ = ยกปกติ", () => {
  awards = []; linkFail = true; cls(T1, "dpair", { x: "c101", y: "c102" }); goFight(); step(180000); assert.deepStrictEqual([dl(H).op, dl(H).win], ["round", true]);
  step(8250); fire("pvpDefeat", H, R, "kneel"); step(5250); assert.strictEqual(dl(H).op, "link"); step(14000); assert.strictEqual(dl(H).op, "fight"); assert.strictEqual(dl(H).round, 3);
  fire("pvpDefeat", H, R, "kneel"); step(5250); assert.strictEqual(dl(R).win, true); assert.strictEqual(awards.length, 0); linkFail = false;
});
test("v1.4.0 ยกเลิก: ไม่พร้อม / หลุด / เดินไกล / อาจารย์หยุด = ไม่มีผล · ตายจริง = แพ้ · ลำแสงถูกยกเลิก", () => {
  const go = () => cls(T1, "dpair", { x: "c101", y: "c102" }), n = () => S.duelCls().res.length, k = n();
  go(); dsend(R, { ev: "no" }); assert.strictEqual(dl(H).win, null); go(); step(45250); assert.ok(!S.duel.busy(H));
  go(); goFight(); fire("playerDisconnect", R); assert.match(dl(H).t, /หลุด/); assert.strictEqual(rules.curses, "on");
  go(); goFight(); R.position = { x: 9000, y: 0, z: 0 }; step(500); assert.ok(S.duel.busy(H)); step(2000); assert.ok(!S.duel.busy(H)); R.position = { x: 0, y: 0, z: 0 };
  go(); goFight(); cls(T1, "dstop"); assert.match(dl(H).t, /อาจารย์หยุด/); assert.strictEqual(n(), k);
  go(); goFight(); fire("playerDied", R); assert.strictEqual(dl(H).win, true); assert.strictEqual(n(), k + 1);
});
test("v1.4.0 สุ่มคู่ได้คนที่ดวลน้อยสุดก่อน · จบคาบเก็บเวที ลงประวัติ สอบซ่อมไม่ได้ · อาจารย์หลุด = จบเอง", () => {
  if (cls(T1, "get").duel.live.stu.some((s) => s.key === "c103" && s.ok)) { cls(T1, "drnd"); assert.ok(S.duel.busy(U)); }
  dDump.live = cls(T1, "get"); cls(T1, "dend"); assert.ok(!S.duel.busy(H) && !S.duelCls()); assert.strictEqual(tables.at(-1), "game");
  const id = S.CL.list.at(-1).id, v = cls(T1, "get", { hist: id }); assert.strictEqual(v.hist[0].items, "คาบดวลเวท"); assert.match(v.rec.stu.find((s) => s.key === "c101").txt, /^ชนะ \d แพ้ \d · ได้ตรา/); assert.ok(v.rec.stu.every((s) => !s.can));
  cls(T1, "makeup", { id, key: "c103" }); assert.strictEqual(S.live.size, 0);
  cls(T1, "dopen", { size: "long", ch: 1 }); const keep = players; players = players.filter((p) => p !== T1); S.clsTick(); now += 6 * 60000; S.clsTick(); assert.strictEqual(S.duelCls(), null); players = keep;
});
test("v1.4.0 คำสั่งทดสอบ: เฉพาะแอดมิน · ไม่ให้ตราหรือแต้ม · /linktest ลำแสงอย่างเดียว", () => {
  fire("chatCommand", H, "/dueltable", "dueltable"); assert.match(msgs(H).pop(), /เฉพาะแอดมิน/); awards = []; fighter(admin, 100); admin.position = { x: 0, y: 0, z: 0 };
  fire("chatCommand", admin, "/dueltable", "dueltable"); assert.strictEqual(tables.at(-1), "long"); fire("chatCommand", admin, "/dueltable", "dueltable"); assert.strictEqual(tables.at(-1), "game");
  fire("chatCommand", admin, "/dueltest zzz", "dueltest"); assert.match(chat.at(-1)[1], /ไม่พบ/);
  fire("chatCommand", admin, "/linktest harry", "linktest"); dsend(admin, { ev: "ready" }); dsend(H, { ev: "ready" }); step(250); links.at(-1).connected = true; step(250); links.at(-1).ratio = 0; step(250); step(20000); step(5250);
  assert.strictEqual(dl(H).op, "end"); assert.match(dl(H).t, /ทดสอบเท่านั้น/); assert.strictEqual(dl(H).win, true); assert.strictEqual(awards.length, 0);
  fire("chatCommand", admin, "/dueltest harry", "dueltest"); assert.ok(S.duel.busy(H)); dsend(H, { ev: "no" });
});
test("v1.5.0 เสียง: เวทีขึ้น/เก็บดังรอบอาจารย์ 30 ม. ตัด 4 วิ · แพ้ชนะได้ยินแค่คู่ดวล · ยกเลิกเงียบ · ปิดได้", () => {
  const W = "UI_DuelTechnique_MarkTaskSuccess", L = "UI_DuelTechnique_MarkTaskFailure"; sounds = []; T1.position = { x: 10, y: 20, z: 30 };
  cls(T1, "dopen", { size: "long", ch: 1 }); assert.deepStrictEqual(sounds, [["CIN_ZZD_01_01_DADAIntro_PT02_2_SFX_Play", 10, 20, 30, { range: 3000, duration: 4, virtualWorld: 0 }]]);
  sounds = []; cls(T1, "dpair", { x: "c101", y: "c102" }); goFight(); assert.strictEqual(sounds.length, 0); fire("pvpDefeat", R, H, "kneel"); assert.deepStrictEqual(sounds, [[H.id, W], [R.id, L]]);
  step(8250); fire("pvpDefeat", R, H, "kneel"); step(5250); assert.strictEqual(sounds.length, 6); assert.deepStrictEqual(sounds.slice(4), [[H.id, W], [R.id, L]]);
  sounds = []; cls(T1, "dpair", { x: "c101", y: "c102" }); dsend(H, { ev: "no" }); assert.strictEqual(sounds.length, 0);
  act("bookSet", admin, "cls", { snd: { win: "bad name!" } }); assert.strictEqual(S.settings.cls.snd.win, W); act("bookSet", admin, "cls", { snd: { win: "", sec: 6 } }); assert.deepStrictEqual([S.settings.cls.snd.win, S.settings.cls.snd.sec], ["", 6]);
  cls(T1, "dpair", { x: "c101", y: "c102" }); goFight(); fire("pvpDefeat", R, H, "kneel"); assert.deepStrictEqual(sounds, [[R.id, L]]);
  const keep = players; players = players.filter((p) => p !== T1); S.clsTick(); now += 6 * 60000; S.clsTick(); players = keep; assert.deepStrictEqual(sounds.at(-1).slice(0, 4), ["CIN_ZZD_01_01_DADAIntro_PT02_2_SFX_Play", 10, 20, 30]); assert.strictEqual(sounds.at(-1)[4].duration, 6);
  global.Audio = undefined; fire("chatCommand", admin, "/dueltable", "dueltable"); fire("chatCommand", admin, "/dueltable", "dueltable"); assert.strictEqual(tables.at(-1), "game", "ไม่มีระบบเสียงเวทียังทำงาน");
  act("bookSet", admin, "cls", { snd: { win: W, sec: 4 } }); Date.now = realNow;
});
for (const [k, r] of Object.entries(JSON.parse(before))) S.PL[k] = r;
S.settings.teachers = JSON.parse(teachersBefore);
test("/checkbook บอกสถานะ · /book เปิดสมุด", () => {
  const p = players.find((x) => x.id === 33);
  S.onChat(p, "/checkbook", "checkbook");
  const t = chat.filter(([id]) => id === 33).map(([, s]) => s).join("\n");
  assert.ok(t.includes(`Portkey_Book v${S.VERSION}`));
  assert.ok(/กระเป๋า ✅/.test(t) && /เมนู Home ✅/.test(t) && /หน่วยกิต 3/.test(t));
  S.onChat(admin, "/checkbook", "checkbook");
  assert.ok(chat.some(([id, s]) => id === 1 && /\[แอดมิน\]/.test(s) && /ตกปลา/.test(s)));
  S.onChat(p, "/book", "book");
  assert.ok(last(p, "pkbook:open"));
});
test("บันทึกไฟล์ลง data/Portkey_Book", () => {
  S.flushAll();
  for (const f of ["settings", "quests", "state", "players", "log"]) assert.ok(fs.existsSync(path.join(DATA, f + ".json")), f);
  const pl = JSON.parse(fs.readFileSync(path.join(DATA, "players.json"), "utf8"));
  assert.ok(pl.c101 && !pl["3"] && !pl["33"], "เก็บตามตัวละคร ไม่ใช่ player id");
});
test("ไม่มี error ใน console", () => assert.strictEqual(errors.length, 0, errors.join("\n")));

// ui.test.js ใช้ข้อมูลจริงจากเซิร์ฟจำลองนี้ไปเปิดหน้าจอ
if (process.env.PKBOOK_DUMP) {
  const p = players.find((x) => x.id === 33);
  fs.writeFileSync(process.env.PKBOOK_DUMP, JSON.stringify({
    quest: state("bookQuest", admin), teach: state("bookTeach", prof, { sub: "ปรุงยา", ch: 2, all: true }), teachAdm: state("bookTeach", admin, { as: "c800", all: true }), set: state("bookSet", admin),
    cls: clsDump, duel: dDump, book: S.bookView(p), bookNew: S.bookView(newbie), bookRon: S.bookView(ron),
  }));
}
console.info(`\n${pass} passed`);
