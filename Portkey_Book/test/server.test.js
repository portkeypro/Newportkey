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
const webLog = [];
const perms = new Set(), pages = new Map(); let refreshed = 0; const pageEvents = [];
const sixski = { registerPerms: (res, list) => { for (const [k] of list) perms.add(`${res}.${k}`); return 1; },
  registerPage: (def) => { pages.set(def.id, def); return true; }, unregisterPage: (id) => pages.delete(id),
  can: (p, perm) => (p.perms || []).includes("*") || (p.perms || []).includes(perm.split(".")[1]),
  log: (...a) => webLog.push(a), refreshPage: () => { refreshed++; }, sidOf: (p) => p.id, pageEvent: (p, id, ev, d) => pageEvents.push([p.id, id, ev, d]), rate: () => true };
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
  version: "1.19.0", grant: (p, kind, key) => { own(p).add(`${kind}:${key}`); return null; },
  lessonList: () => [["spell", "protego", "Protego"], ["spell", "lumos", "Lumos"], ["spell", "basic_cast", "Basic Cast"], ["spell", "crucio", "Crucio", true], ["talent", "swift", "Swift", false, 5], ["talent", "wiggenweld_1", "Wiggenweld Potency I", false, 7], ["talent", "noxious", "Noxious", false, 40], ["talent", "blood_curse", "Blood Curse", true, 47]]
    .map(([kind, key, en, dark, lv]) => ({ kind, key, en, th: `ผลของ ${en}`, y1: !["crucio", "noxious", "blood_curse"].includes(key), dark: !!dark, lv, img: "" })),
  lessonOpen: (p, o, cb) => { cards.set(p.id, { o, cb }); return null; },
  lessonClose: (p, msg) => { cards.delete(p.id); closed.push([p.id, msg]); return true; },
  lessonBlock: (p, kind, key) => { const d = skillsApi.lessonList().find((x) => x.key === key), lv = level.get(p.id) || 1; return own(p).has(`${kind}:${key}`) || !d.lv || lv >= d.lv ? null : `ขาดอีก ${d.lv - lv} เลเวล`; },
  lessonOwns: (p, kind, key) => key === "basic_cast" || own(p).has(`${kind}:${key}`), lessonAlways: (kind, key) => key === "basic_cast",
};
/** นักเรียนเล่นมินิเกม: ev ไปที่คาบ · ผ่าน = ได้คาถาแบบที่ Portkey_Skills ทำ */
const play = (p, ev) => { const c = cards.get(p.id); if (ev !== "pass") return c.cb(ev, {}); const id = `${c.o.kind}:${c.o.key}`, had = skillsApi.lessonOwns(p, c.o.kind, c.o.key); if (c.o.give !== false) own(p).add(id); cards.delete(p.id); return c.cb("pass", { gained: !had, had }); };
// sixski-party / Portkey_Board ปลอม
let partyMod = null, boardMod = null, warpMod = null; let parties = [];
const partyApi = { partyOf: (p) => parties.find((x) => x.members.includes(p.id)) || null };
let schoolUp = false, schoolApi = null;
const fxApi = { regs: [], M: { flip: "wwise:ui_page_Play" }, soundSlots(res, list) { this.regs.push([res, list]); return this.M; } };
global.Exports = { register: (n, a) => { exported = a; }, get: (res) => (res === "Portkey_Skills" ? skillsUp : res === "Portkey_School" ? (schoolUp ? schoolApi : null) : ({ "sixski-admin": sixski, Portkey_Bag: bagApi, Portkey_Dormitory: dormApi, "sixski-party": partyMod, Portkey_Board: boardMod, "sixski-warp": warpMod, Portkey_Effects: fxApi })[res] || null) };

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
test("ค่าเริ่มต้น: แท็บ 6 (ของสะสม/อื่นๆ ปิด) · ดอง 2 บท · 10 บทต่อวิชา", () => {
  assert.deepStrictEqual(S.settings.tabs.map((t) => [t.t, t.on]), [["info", true], ["study", true], ["hq", true], ["dil", true], ["coll", false], ["other", false]]);
  assert.strictEqual(S.settings.limit, 2);
  const v = S.bookView(harry);
  assert.ok(v.subjects.every((s) => s.total === 10));
});
test("v3.3.0 📍 จุดเล่นเสียง 1 จุด ลงทะเบียนกับ Portkey_Effects · ส่งไปกับข้อมูลหนังสือ", () => {
  intervals.find((t) => t.fn.name === "sndSlots").fn();
  const r = fxApi.regs.at(-1); assert.strictEqual(r[0], "Portkey_Book"); assert.strictEqual(r[1].map((x) => x.k).join(), "flip"); assert.match(r[1][0].def, /^\/Portkey_Book\/ui\/page-flip\.mp3$/);
  virt.run(harry, "book", "open"); assert.deepStrictEqual(last(harry, "pkbook:open").snds, { flip: "wwise:ui_page_Play" });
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
test("v1.8.0 api ให้ resource อื่นอ่านอาจารย์ประจำวิชา · แก้แล้วส่ง pkbook:teachers", () => {
  const emits = []; Events.emit = (n, d) => { emits.push([n, d]); };
  assert.deepStrictEqual(S.api.teacherOf("c800"), { key: "c800", name: S.settings.teachers.c800.name, subjects: ["ปรุงยา"] });
  assert.strictEqual(S.api.teacherOf("c999"), null);
  assert.strictEqual(S.api.teacherOf("__proto__"), null);
  assert.strictEqual(S.api.teacherOf(""), null);
  assert.ok(S.api.teachers().some((t) => t.key === "c800" && t.subjects.includes("ปรุงยา")));
  act("bookSet", admin, "teacher", { key: "c800", subjects: ["ปรุงยา", "คาถา"] });
  assert.deepStrictEqual(emits.pop(), ["pkbook:teachers", {}]);
  act("bookSet", admin, "teacher", { key: "c801", subjects: [] });
  act("bookSet", admin, "teacherDel", { key: "c801" });
  assert.deepStrictEqual(emits.pop(), ["pkbook:teachers", {}]);
  assert.strictEqual(S.api.teacherOf("c801"), null);
  act("bookSet", admin, "teacher", { key: "c800", subjects: ["ปรุงยา"] });
  Events.emit = () => { throw new Error("no listener"); };
  act("bookSet", admin, "teacher", { key: "c800", subjects: ["ปรุงยา"] });   // emit พัง = ไม่เป็นไร
  delete Events.emit;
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
  tabs[2].n = "เควส"; tabs[0].on = true; tabs[4] = { n: "โน้ต", t: "notes", on: true, who: "all" };
  assert.match(act("bookSet", admin, "tabs", { tabs }), /บันทึก/);
  assert.deepStrictEqual(S.bookView(harry).tabs.map((t) => t.n), ["ข้อมูลนักเรียน", "การเรียน", "เควส", "แต้มขยัน", "โน้ต"]);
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
const PLr = (k) => S.PL[k];
// ================= v1.7.0 ภารกิจวาดคาถา / ดวลเวท =================
const DADA = "การป้องกันตัวจากศาสตร์มืด", C1 = "คาถา";
const before = JSON.stringify(S.PL), teachersBefore = JSON.stringify(S.settings.teachers), questsBefore = JSON.stringify(S.QDB);   // จบชุดนี้แล้วคืนข้อมูลเดิม ให้เทสถัดไป
let T1 = null, H = null, R = null, U = null, qd = "", qa = "", qf = "", dDump = {};
let said = ""; const keepSay = (r) => { said = r ? String(r.error || r.err || r.msg || r) : ""; return r; };
const T = (type, d) => keepSay(act("bookTeach", T1, type, { as: "", sub: C1, ch: 1, ...(d || {}) })), tv = (o) => state("bookTeach", T1, { sub: C1, ch: 1, all: true, ...(o || {}) });
const stq = (key, id, o) => tv(o).list.find((s) => s.key === key).qs.find((q) => q.id === id), saysErr = (re) => assert.match(said, re);
const addQ = (cond, o = {}) => { const had = new Set(Object.keys(S.QDB.list)); T("lessonAdd", { ...o, quest: { name: cond.type === "draw" ? "ฝึกวาด" : "ดวลครั้งแรก", cond, rw: [{ t: "hp", n: 5 }] } }); return Object.keys(S.QDB.list).find((k) => !had.has(k)) || ""; };
test("v1.7.0 สมุดอาจารย์ไม่มีแท็บห้องเรียน · เงื่อนไขใหม่ใช้ได้เฉพาะบทเรียน · ดวลเฉพาะวิชาป้องกันตัว", () => {
  H = players.find((p) => S.keyOf(p) === "c101"); R = players.find((p) => S.keyOf(p) === "c102"); U = players.find((p) => S.keyOf(p) === "c103"); T1 = players.find((p) => S.keyOf(p) === "c800");
  S.settings.teachers.c800 = { name: "Prof Grey", subjects: [C1, "ปรุงยา", DADA] };
  for (const p of [T1, H, R, U]) { p.position = { x: 0, y: 0, z: 0 }; p.connected = true; } for (const k of ["c101", "c102", "c103"]) PLr(k).stamps = {};
  assert.ok(!S.bookView(T1).tabs.some((t) => t.t === "class"));
  assert.strictEqual(addQ({ type: "draw", v: "spell:protego" }), ""); saysErr(/Portkey_Skills 1\.19/);
  skillsUp = { ...skillsApi, version: "1.18.1" }; assert.strictEqual(addQ({ type: "draw", v: "spell:protego" }), "", "รุ่นเก่าให้คาถาทันที ใช้ไม่ได้"); skillsUp = skillsApi;
  assert.strictEqual(addQ({ type: "draw", v: "" }), ""); saysErr(/เลือกคาถา/); assert.strictEqual(addQ({ type: "draw", v: "talent:wiggenweld_1" }), ""); saysErr(/ไม่ได้สอน/); assert.strictEqual(addQ({ type: "duel" }), ""); saysErr(/เฉพาะวิชา/);
  assert.ok(!tv().conds.some((c) => c.k === "duel") && tv().conds.some((c) => c.k === "draw") && tv({ sub: DADA }).conds.some((c) => c.k === "duel"));
  assert.deepStrictEqual(tv().skills.map((x) => x.id), ["spell:protego", "spell:lumos", "spell:basic_cast", "talent:swift"]); assert.deepStrictEqual(tv({ sub: "ปรุงยา" }).skills.map((x) => x.id), ["talent:wiggenweld_1"]);
  qa = addQ({ type: "draw", v: "spell:protego", lv: "hard" }); qd = addQ({ type: "draw", v: "spell:lumos", ok: "teacher" }); assert.ok(qa && qd);
  const q = S.QDB.list[qa]; assert.deepStrictEqual([q.lesson, q.pool, q.cond.lv, q.cond.ok, q.cond.en, S.QDB.list[qd].cond.lv], [true, false, "hard", "auto", "Protego", "normal"]);
  assert.strictEqual(tv().lessons[0].ctext, "วาด Protego ให้ผ่าน"); assert.match(tv().lessons[1].ctext, /รออาจารย์อนุมัติ/);
  assert.strictEqual(S.onEvent(H, "draw", { id: "spell:protego" }), 0, "ระบบอื่นส่งสัญญาณมานับแทนไม่ได้");
  act("bookQuest", admin, "save", { ...q, lesson: false, pool: true }); assert.deepStrictEqual([S.QDB.list[qa].lesson, S.QDB.list[qa].pool], [true, false]);
  act("bookQuest", admin, "save", { ...q, cond: { ...q.cond, v: "talent:wiggenweld_1" } }); assert.strictEqual(S.QDB.list[qa].cond.v, "spell:protego", "คาถานอกวิชาที่ใช้ภารกิจนี้อยู่");
});
test("v1.7.0 เริ่มฝึก: ส่งมินิเกมเฉพาะคนในห้อง · วินาทีไฟแดงตามความยาก · เปิดซ้อนไม่ได้ · นักเรียนสั่งไม่ได้", () => {
  U.position = { x: 999999, y: 0, z: 0 };
  const n = cards.size; act("bookTeach", H, "drawStart", { sub: C1, ch: 1, id: qa }); assert.strictEqual(cards.size, n);
  T("drawStart", { id: qa }); assert.deepStrictEqual([...cards.keys()].sort(), [H.id, R.id].sort());
  const o = cards.get(H.id).o; assert.deepStrictEqual([o.kind, o.key, o.give, o.chase], ["spell", "protego", false, 4]);
  assert.strictEqual(tv().draw.qid, qa); assert.strictEqual(tv().draw.n, 2); T("drawStart", { id: qd }); saysErr(/มีคาบที่เปิดอยู่แล้ว/);
  assert.match(stq("c101", qa).live, /ยังไม่กด/); play(H, "start"); play(H, "fail"); assert.match(stq("c101", qa).live, /ยังไม่ผ่าน/); play(H, "start"); assert.match(stq("c101", qa).live, /ครั้งที่ 2/);
  U.position = { x: 100, y: 0, z: 0 }; S.cls.tick(); assert.ok(cards.has(U.id), "เดินเข้าห้องมาได้เอง"); U.position = { x: 999999, y: 0, z: 0 }; S.cls.tick(); assert.ok(!cards.has(U.id)); assert.strictEqual(tv().draw.n, 2);
});
test("v1.7.0 ผ่านเลย: ได้รางวัล แต่ยังไม่ได้ตราและคาถา · คาถามาตอนประทับตรา", () => {
  awards = []; const r = play(H, "pass"); assert.match(r.t, /คาถาเมื่ออาจารย์ประทับตราบทที่ 1/);
  assert.strictEqual(awards.length, 1); assert.ok(stq("c101", qa).done && !PLr("c101").stamps[C1] && !own(H).has("spell:protego"));
  const line = JSON.stringify(S.bookView(H)); assert.match(line, /รอตราประทับ/); assert.match(line, /ทำในคาบที่อาจารย์เปิด/);
  T("drawEnd"); assert.strictEqual(S.cls.draws.size, 0); assert.ok(!cards.has(R.id));
  T("stamp", { keys: ["c101"] }); assert.ok(own(H).has("spell:protego")); assert.ok(!own(H).has("spell:lumos")); assert.ok(msgs(H).some((m) => /ได้คาถา Protego/.test(m)));
});
test("v1.7.0 รออนุมัติ: วาดใหม่ / อนุมัติ · ได้คาถาทันทีเพราะมีตราแล้ว · กดซ้ำไม่ได้ · ออฟไลน์ก็อนุมัติได้", () => {
  T("drawStart", { id: qd }); awards = []; play(H, "start"); assert.match(play(H, "pass").t, /รออนุมัติ/); assert.ok(stq("c101", qd).wait && !stq("c101", qd).done); assert.strictEqual(awards.length, 0); assert.ok(!own(H).has("spell:lumos"));
  dDump.draw = tv(); T("redo", { key: "c101", id: qd }); assert.ok(!stq("c101", qd).wait && cards.has(H.id), "ได้มินิเกมอีกรอบ"); play(H, "start"); play(H, "pass");
  T("ok", { key: "c101", id: qd }); assert.ok(stq("c101", qd).done && own(H).has("spell:lumos")); assert.strictEqual(awards.length, 1); T("ok", { key: "c101", id: qd }); saysErr(/จัดการไปแล้ว/); assert.strictEqual(awards.length, 1);
  play(R, "start"); play(R, "pass"); T("drawEnd"); const keep = players; players = players.filter((p) => p !== R); T("ok", { key: "c102", id: qd }); assert.ok(PLr("c102").lq[`${C1}|1|${qd}`].done); players = keep;
  T("stamp", { keys: ["c102"] }); assert.ok(own(R).has("spell:lumos") && !own(R).has("spell:protego"));
});
test("v1.7.0 เลเวลไม่ถึง = คาถารอไว้ · ยกเลิกตราแล้วผลวาดยังอยู่ · อาจารย์หลุดเกิน 5 นาที = ปิดเอง · ลบภารกิจ = ปิดคาบ", () => {
  const qs = addQ({ type: "draw", v: "talent:swift" }); T("drawStart", { id: qs }); play(H, "start"); play(H, "pass"); assert.ok(!own(H).has("talent:swift")); level.set(H.id, 5); assert.strictEqual(S.giveSpells(H), 1); assert.ok(own(H).has("talent:swift")); assert.strictEqual(S.giveSpells(H), 0);
  T("undo", { id: S.ST.hist.at(-1).id }); assert.ok(PLr("c102").lq[`${C1}|1|${qd}`].done);
  const keep = players; players = players.filter((p) => p !== T1); S.cls.tick(); assert.strictEqual(S.cls.draws.size, 1); for (const c of S.cls.draws.values()) c.away -= 6 * 60000; S.cls.tick(); assert.strictEqual(S.cls.draws.size, 0); players = keep;
  T("drawStart", { id: qs }); assert.strictEqual(S.cls.draws.size, 1); T("lessonDel", { id: qs }); assert.strictEqual(S.cls.draws.size, 0);
  const src = fs.readFileSync(path.join(__dirname, "..", "..", "Portkey_Skills", "server", "main.js"), "utf8").split('Exports.register("api"')[1];
  for (const k of Object.keys(skillsApi)) assert.ok(new RegExp(`\\n  ${k}[:(]`).test(src) || k === "version" && /\bversion\b/.test(src), k);
});
test("v1.7.0 ตั้งค่า: วินาทีไฟแดง / วินาทีสุ่มคู่ / เสียง อยู่ในช่วงที่กำหนด", () => {
  const c = S.settings.cls; act("bookSet", admin, "cls", { chase: { easy: 12, hard: 999 }, roll: 99 }); assert.deepStrictEqual([c.chase, c.roll], [{ easy: 12, normal: 6, hard: 30 }, 30]);
  act("bookSet", admin, "cls", { chase: { easy: 9, normal: 6, hard: 4 }, roll: 10 }); act("bookSet", admin, "cls", { snd: { hop: "bad name!" } }); assert.strictEqual(c.snd.hop, "WE_living_book_start_burst"); assert.strictEqual(c.snd.pick, "Tomb_Protector_Sword_Blocks");
  act("bookSet", admin, "cls", { dark: true }); assert.ok(tv({ sub: DADA }).skills.some((x) => x.id === "spell:crucio")); act("bookSet", admin, "cls", { dark: false }); assert.strictEqual(tv({ sub: DADA }).skills.length, 0);
});
// ---- คาบดวล ----
let now = Date.now(), pairs = [], links = [], tables = [], sounds = [], rules = { enabled: true, curses: "on" }, linkFail = false;
const realNow = Date.now, step = (ms) => { for (let i = 0; i < ms; i += 250) { now += 250; S.duel.tick(); } };
const D = (type, d) => keepSay(act("bookTeach", T1, type, { sub: DADA, ch: 1, ...(d || {}) })), dv = () => tv({ sub: DADA }).duel, pairN = (d) => D("duelPair", d || { x: "c101", y: "c102" });
const dl = (p) => last(p, "pkbook:duel"), dsend = (p, d) => client.get("pkbook:duel")(p, JSON.stringify(d)), fx = (p) => last(p, "pkbook:pair");
const fighter = (p, max) => { p.log = []; p.maxHealth = max; p.damageGivenMultiplier = 1.3; p.damageTakenMultiplier = 1; for (const f of ["setHealth", "endKneel", "setHealthRecovery"]) p[f] = (v) => p.log.push([f, v]);
  p.setDamageGivenMultiplier = (v) => { p.damageGivenMultiplier = v; }; p.setDamageTakenMultiplier = (v) => { p.damageTakenMultiplier = v; }; p.dead = false; p.isDead = () => p.dead; };
const goFight = () => { dsend(H, { ev: "ready" }); dsend(R, { ev: "ready" }); step(3250); };
const winAll = (w, l) => { goFight(); fire("pvpDefeat", l, w, "kneel"); step(8250); fire("pvpDefeat", l, w, "kneel"); step(5250); };
test("คาบดวล: เกมต้องรองรับ · เปิดแล้วเวทีขึ้น · เปิดซ้อนไม่ได้", () => {
  Date.now = () => now; for (const [p, m] of [[H, 100], [R, 200], [U, 100]]) { fighter(p, m); p.position = { x: 0, y: 0, z: 0 }; }
  qf = addQ({ type: "duel", size: "short" }, { sub: DADA }); assert.strictEqual(S.QDB.list[qf].cond.ok, "auto"); D("duelOpen", { id: qf }); saysErr(/ยังไม่มีระบบดวล/);
  global.Pvp = { getRules: () => ({ ...rules }), configure: (x) => { Object.assign(rules, x); return rules; }, setPair: (a, b, o) => { pairs.push([a.id, b.id, o]); return true; }, getVitals: (id) => (id === H.id ? { hp: 90, max: 100 } : { hp: 50, max: 200 }) };
  global.Audio = { playSoundAt: (...a) => { sounds.push(a); return 1; }, playSoundForPlayer: (p, ev) => { sounds.push([p.id, ev]); return 1; } };
  global.World = { setDuelingTable: (t) => { tables.push(t); return true; } };
  global.WandLink = { start: (a, b) => { if (linkFail) throw new Error("too close"); const l = { id: 900 + links.length, ratio: 0.5, connected: false, push(p, n) { this.ratio = Math.min(1, Math.max(0, this.ratio + (p.id === a.id ? n : -n))); return this.ratio; }, end(w) { this.won = w; return true; } }; links.push(l); return l; } };
  T1.position = { x: 10, y: 20, z: 30 }; D("duelOpen", { id: qf }); assert.deepStrictEqual(tables, ["short"]); assert.deepStrictEqual(sounds, [["CIN_ZZD_01_01_DADAIntro_PT02_2_SFX_Play", 10, 20, 30, { range: 3000, duration: 4, virtualWorld: 0 }]]);
  assert.ok(dv().stu.some((s) => s.key === "c101" && s.ok)); T("drawStart", { id: qa }); saysErr(/มีคาบที่เปิดอยู่แล้ว/);
});
test("จับคู่เอง: ไม้ไขว้บนหัวทั้งห้องเห็นทันที หายตอนนับ 3-2-1 · ดาเมจไม่ขึ้นกับเลเวล · คำสาปปิด", () => {
  pairN({ x: "c101", y: "c101" }); pairN({ x: "c101", y: "zzz" }); assert.ok(!S.duel.busy(H)); pairN(); assert.strictEqual(dl(H).op, "ask");
  for (const p of [H, R, U, T1]) assert.deepStrictEqual([fx(p).op, fx(p).a, fx(p).b, fx(p).snd], ["pair", H.id, R.id, "Tomb_Protector_Sword_Blocks"]);
  dsend(H, { ev: "ready" }); assert.strictEqual(pairs.length, 0); pairN({ x: "c101", y: "c103" }); saysErr(/กำลังดวล/); assert.strictEqual(fx(U).op, "pair");
  dsend(R, { ev: "ready" }); assert.strictEqual(fx(U).op, "off"); assert.deepStrictEqual([dl(H).op, dl(H).n], ["count", 3]); assert.strictEqual(rules.curses, "off"); assert.deepStrictEqual([H.damageGivenMultiplier, H.damageTakenMultiplier, R.damageTakenMultiplier], [1, 1, 2]);
  step(3000); assert.strictEqual(dl(H).op, "fight"); assert.deepStrictEqual(pairs[0][2], { hostile: true, aim: "lock", defeat: "kneel" }); assert.strictEqual(dv().m.txt, "กำลังดวล");
});
test("1:1 = ลำแสงชนกัน · กดเร็วเกินคนไม่นับ · ภารกิจนับทั้งคู่ ไม่ให้ตราเอง · คืนค่าเดิมครบ", () => {
  awards = []; fire("pvpDefeat", R, U, "kneel"); assert.strictEqual(dl(H).op, "fight", "คนนอกไม่เกี่ยว");
  fire("pvpDefeat", R, H, "kneel"); assert.deepStrictEqual([dl(H).win, dl(H).me, dl(R).foe], [true, 1, 1]); fire("pvpDefeat", R, H, "kneel"); assert.strictEqual(dl(H).me, 1);
  step(5000); step(3000); fire("pvpDefeat", H, R, "kneel"); step(5250); assert.strictEqual(dl(H).op, "link"); dsend(H, { ev: "mash", n: 5 }); assert.strictEqual(links[0].ratio, 0.5);
  links[0].connected = true; step(500); dsend(H, { ev: "mash", n: 9999 }); assert.ok(links[0].ratio < 0.7); for (let i = 0; i < 60 && dl(H).op === "link"; i++) { now += 200; dsend(H, { ev: "mash", n: 2 }); S.duel.tick(); }
  assert.strictEqual(links[0].won, H); step(5250); assert.deepStrictEqual([dl(H).op, dl(H).win, dl(R).win], ["end", true, false]); assert.match(dl(R).t, /รอตราประทับบทที่ 1/);
  assert.deepStrictEqual(awards.map((x) => x[1]), [5, 5]); assert.ok(!PLr("c102").stamps[DADA] && stq("c102", qf, { sub: DADA }).done); assert.deepStrictEqual([H.damageGivenMultiplier, R.damageTakenMultiplier, rules.curses], [1.3, 1, "on"]); assert.deepStrictEqual(R.log.at(-1), ["setHealthRecovery", true]);
  D("stamp", { keys: ["c102"] }); assert.ok(msgs(R).some((m) => /ผ่านบทนี้แล้ว \(\+1 หน่วยกิต\)/.test(m)));
});
test("ต้องชนะ / รออนุมัติ: คนแพ้ไม่นับ · คนชนะรอตรวจ แล้วอาจารย์อนุมัติ", () => {
  const q = S.QDB.list[qf]; Object.assign(q.cond, { win: true, ok: "teacher" }); for (const k of ["c101", "c102"]) delete PLr(k).lq[`${DADA}|1|${qf}`];
  awards = []; pairN(); winAll(H, R); assert.match(dl(R).t, /ต้องชนะ/); assert.match(dl(H).t, /รออนุมัติ/); assert.ok(stq("c101", qf, { sub: DADA }).wait && !stq("c102", qf, { sub: DADA }).c); assert.strictEqual(awards.length, 0);
  D("ok", { key: "c101", id: qf }); assert.strictEqual(awards.length, 1); Object.assign(q.cond, { win: false, ok: "auto" });
});
test("หมดเวลาตัดสินที่เลือด · เปิดลำแสงไม่ได้ = ยกปกติ · ยกเลิก: ไม่พร้อม / หลุด / เดินไกล / อาจารย์หยุด = ไม่มีผล", () => {
  linkFail = true; pairN(); goFight(); step(180000); assert.deepStrictEqual([dl(H).op, dl(H).win], ["round", true]); step(8250); fire("pvpDefeat", H, R, "kneel"); step(5250); step(14000); assert.deepStrictEqual([dl(H).op, dl(H).round], ["fight", 3]);
  fire("pvpDefeat", H, R, "kneel"); step(5250); assert.strictEqual(dl(R).win, true); linkFail = false; const n = () => S.cls.duelCls().res.length, k = n();
  pairN(); dsend(R, { ev: "no" }); assert.strictEqual(dl(H).win, null); assert.strictEqual(fx(H).op, "off"); pairN(); step(45250); assert.ok(!S.duel.busy(H)); pairN(); goFight(); fire("playerDisconnect", R); assert.match(dl(H).t, /หลุด/); S.onCharacterLoaded({ player: R, character: { id: 102 } });
  pairN(); goFight(); R.position = { x: 9000, y: 0, z: 0 }; step(2500); assert.ok(!S.duel.busy(H)); R.position = { x: 0, y: 0, z: 0 }; pairN(); goFight(); D("duelStop"); assert.match(dl(H).t, /อาจารย์หยุด/); assert.strictEqual(n(), k);
  pairN(); goFight(); fire("playerDied", R); assert.strictEqual(dl(H).win, true); assert.strictEqual(n(), k + 1);
});
test("v1.7.0 สุ่มคู่: ไฟ 2 ดวงไม่ซ้อนหัวกัน จบที่คู่จริง รวม 10 วิ · คนยังไม่ผ่านได้ก่อน · ครบเวลาแล้วเริ่มเอง", () => {
  for (let i = 0; i < 200; i++) { const n = 3 + (i % 6), P = S.cls.plan(n, 0, 1, 10000); assert.ok(P.tt[0] === 0 && P.tt.at(-1) === 10000 && P.a.length === P.tt.length && P.a.at(-1) === 0 && P.b.at(-1) === 1); P.a.forEach((x, j) => { assert.ok(x !== P.b[j]); if (j) assert.ok(x !== P.a[j - 1]); }); }
  timers = []; D("duelRandom"); assert.deepStrictEqual([fx(H).op, fx(H).ms, fx(H).heads.length], ["roll", 10000, 3]); assert.ok(!S.duel.busy(H) && dv().roll); D("duelRandom"); saysErr(/กำลังสุ่ม/); dDump.live = tv({ sub: DADA });
  flush(); assert.strictEqual(fx(H).op, "pair"); assert.ok(S.duel.busy(U), "ยังไม่ผ่านภารกิจ ถูกสุ่มก่อน"); D("duelStop");
  timers = []; D("duelRandom"); D("duelStop"); flush(); assert.ok(!S.duel.busy(H) && !S.duel.busy(R) && !dv().roll, "หยุดระหว่างสุ่ม");
  U.position = { x: 999999, y: 0, z: 0 }; D("duelRandom"); assert.ok(S.duel.busy(H) && S.duel.busy(R), "เหลือ 2 คน ไม่ต้องสุ่ม"); D("duelStop"); U.position = { x: 0, y: 0, z: 0 };
});
test("เสียงแพ้ชนะได้ยินแค่คู่ดวล · ปิดเสียงได้ · จบคาบเก็บเวที · อาจารย์หลุด = จบเอง", () => {
  const W = "UI_DuelTechnique_MarkTaskSuccess", L = "UI_DuelTechnique_MarkTaskFailure"; sounds = []; pairN(); goFight(); fire("pvpDefeat", R, H, "kneel"); assert.deepStrictEqual(sounds, [[H.id, W], [R.id, L]]); D("duelStop");
  act("bookSet", admin, "cls", { snd: { win: "", sec: 6 } }); assert.deepStrictEqual([S.settings.cls.snd.win, S.settings.cls.snd.sec], ["", 6]); act("bookSet", admin, "cls", { snd: { win: W, sec: 4 } });
  D("duelEnd"); assert.strictEqual(S.cls.duelCls(), null); assert.strictEqual(tables.at(-1), "game"); D("duelOpen", { id: qf }); const keep = players; players = players.filter((p) => p !== T1); S.cls.tick(); now += 6 * 60000; S.cls.tick(); assert.strictEqual(S.cls.duelCls(), null); players = keep;
});
test("คำสั่งทดสอบ: เฉพาะแอดมิน · พิมพ์ชื่อในเกมหรือเลขบนหัว · /pairtest ดูเอฟเฟกต์", () => {
  const cmd = (p, t) => fire("chatCommand", p, t, t.slice(1).split(" ")[0]);
  cmd(H, "/dueltable"); assert.match(msgs(H).pop(), /เฉพาะแอดมิน/); awards = []; fighter(admin, 100); admin.position = { x: 0, y: 0, z: 0 }; cmd(admin, "/dueltable"); assert.strictEqual(tables.at(-1), "long"); cmd(admin, "/dueltable"); assert.strictEqual(tables.at(-1), "game");
  cmd(admin, "/dueltest zzz"); assert.match(chat.at(-1)[1], /ไม่พบ "zzz" · ออนไลน์อยู่: .*\d+ /);
  const J = mkPlayer(71, "discord_name", 0, { position: { x: 0, y: 0, z: 0 } }); fighter(J, 100); players.push(J); const im = global.Imports.get; global.Imports.get = (n) => (n === "hmp-core" ? { characters: { active: (p) => (p === J ? { id: 971, firstName: "Jake", lastName: "Stone", name: "Jake Stone" } : im(n).characters.active(p)) } } : im(n));
  assert.strictEqual(S.nameOf(J), "Jake Stone", "หลังรีสตาร์ทยังรู้ชื่อในเกม"); assert.strictEqual(S.findOnline("jake stone"), J); assert.strictEqual(S.findOnline("#71"), J); global.Imports.get = im;
  cmd(admin, "/dueltest Jake Stone"); assert.ok(S.duel.busy(J)); dsend(J, { ev: "no" }); players.pop();
  cmd(admin, `/linktest ${H.id}`); dsend(admin, { ev: "ready" }); dsend(H, { ev: "ready" }); step(250); links.at(-1).connected = true; step(250); links.at(-1).ratio = 0; step(250); step(20000); step(5250); assert.match(dl(H).t, /ทดสอบเท่านั้น/); assert.strictEqual(awards.length, 0);
  timers = []; cmd(admin, "/pairtest"); assert.strictEqual(fx(admin).op, "roll"); flush(); assert.strictEqual(fx(admin).op, "off");
  global.Audio = undefined; cmd(admin, "/dueltable"); cmd(admin, "/dueltable"); assert.strictEqual(tables.at(-1), "game", "ไม่มีระบบเสียงเวทียังทำงาน"); Date.now = realNow;
});
if (process.env.PKBOOK_DUMP) dDump.set = state("bookSet", admin, {});
for (const [k, r] of Object.entries(JSON.parse(before))) S.PL[k] = r;
S.settings.teachers = JSON.parse(teachersBefore); { const q = JSON.parse(questsBefore); Object.assign(S.QDB, q); }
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
// ================= v2.0.0 ชุดภารกิจ · แต้มขยัน · เพดานแต้มบ้าน =================
const pdump = {};
test("v2.0.0 /questsetup จุด หมวด แต้มขยัน เพดาน นักเรียนดีเด่น", () => {
  const realNow = Date.now; let now = Date.UTC(2027, 0, 13, 5, 0, 0); Date.now = () => now;   // พุธ 13 ม.ค. 2027 12:00 เวลาไทย
  const savedQ = { ...S.QDB.list }; for (const k of Object.keys(S.QDB.list)) delete S.QDB.list[k];
  const oldItems = bagApi.items, oldPlayers = players;
  const cmd = (p, m) => { const n = chat.length; S.onChat(p, "/" + m, m.split(" ")[0]); return chat.slice(n).map((x) => x[1]).join("\n"); };
  const Q = (k) => S.QDB.list[S.QDB.pack.seen[k]];
  const mk = (id, cid, h, extra) => { const p = mkPlayer(id, `S${cid}`, cid, extra); houses.set(cid, h); return p; };
  const a = mk(201, 501, "Hufflepuff"), b = mk(202, 502, "Hufflepuff"), c = mk(203, 503, "Slytherin");
  const oldSame = S.settings.rnd.solo.same; S.settings.rnd.solo.same = false;   // สุ่มแยกคน จะได้กำหนดภารกิจของวันเองได้
  players = [admin, a, b, c]; S.rollover(true); S.monthTick(); [a, b, c].forEach((p) => S.recOf(p));
  try {
    // สิทธิ์ · กระเป๋ายังไม่พร้อม
    assert.match(cmd(a, "questsetup"), /admin only/); assert.strictEqual(Object.keys(S.QDB.list).length, 0);
    bagApi.items = () => []; assert.match(cmd(admin, "questsetup"), /not ready/); assert.strictEqual(Object.keys(S.QDB.list).length, 0);
    // กระเป๋าจริง: กุหลาบยังไม่มี · จดหมายใช้รหัสอื่น · ลูกหมึกใช้รหัสอื่นแต่ชื่อเดิม
    const cat = [["fish_eel", "ปลาไหล"], ["fish_trout", "ปลาเทราต์"], ["fish_perch", "ปลาเพิร์ช"], ["fish_carp", "ปลาคาร์พ"], ["fish_salmon", "ปลาแซลมอน"], ["fish_moonfish", "ปลาแสงจันทร์"], ["squid_x", "ลูกหมึกยักษ์ทะเลสาบดำ"], ["herb_chompingcabbage", "กะหล่ำปลีกัดได้"], ["potion_010", "ยาแก้พิษ"], ["potion_003", "a"], ["potion_006", "b"], ["potion_007", "c"], ["potion_008", "d"], ["potion_009", "e"], ["tmap_normal", "แผนที่สมบัติ"], ["chocolate_frog", "ช็อกโกแลตกบ", "food"], ["rice", "กะหรี่ปั๊บ", "food"], ["water", "บัตเตอร์เบียร์", "drink"], ["letter_paper", "กระดาษเก่า"], ["mail1", "จดหมาย"], ["bait_leech", "น้ำปลิง"], ["seed_chompingcabbage", "เมล็ด"]]
      .map(([id, label, category = "other"]) => ({ id, label, category }));
    bagApi.items = () => cat; bagApi.categories = () => [{ id: "food", label: "อาหาร" }, { id: "drink", label: "เครื่องดื่ม" }, { id: "other", label: "อื่น" }];
    act("bookQuest", admin, "save", { kind: "solo", name: "ตลาดเช้า", cond: { type: "sell", n: 9 }, rw: [] });   // แอดมินสร้างเองไว้ก่อน
    const out = cmd(admin, "questsetup");
    assert.match(out, /added 74 of 75, 1 already made/); assert.match(out, /herb_roses/); assert.match(out, /pet_food/); assert.match(out, /places: all needed ones are set/);
    assert.strictEqual(S.pack.quests.length, 75); assert.strictEqual(new Set(S.pack.quests.map((q) => q.key)).size, 75); assert.strictEqual(Q("day_sell").cond.n, 9);
    const wait = Object.values(S.QDB.list).filter((q) => q.wait);
    assert.strictEqual(wait.filter((q) => q.wait === "place").length, 15); assert.deepStrictEqual(wait.filter((q) => q.wait === "item").map((q) => q.pk), ["rare_rose"]);
    assert.ok(wait.every((q) => q.on === false)); assert.strictEqual(Q("rare_squid").cond.v, "squid_x"); assert.deepStrictEqual(Q("day_letter").rw.at(-1), { t: "item", id: "mail1", n: 2 });
    assert.strictEqual(Q("day_food").cond.v, "cat:food,drink"); assert.strictEqual(Q("new_pet").missRw, "pet_food");
    for (const q of Object.values(S.QDB.list)) assert.ok(q.name && S.conds.has(q.cond.type) && q.rw.every((r) => r.n > 0), q.name);
    // พิมพ์ซ้ำ: ไม่ซ้ำ ไม่ทับที่แก้ ไม่คืนที่ลบ · ของที่ขาดมาแล้วเติมให้
    act("bookQuest", admin, "save", { ...Q("day_fish"), cond: { type: "fish", v: "", n: 7 } }); act("bookQuest", admin, "del", { id: Q("day_eel").id });
    const cnt = Object.keys(S.QDB.list).length; cat.push({ id: "herb_roses", label: "ดอกกุหลาบ", category: "other" }, { id: "pet_food", label: "อาหารสัตว์", category: "other" });
    assert.match(cmd(admin, "questsetup"), /added 0 of 75, 3 fixed/); assert.strictEqual(Object.keys(S.QDB.list).length, cnt); assert.strictEqual(Q("day_fish").cond.n, 7); assert.ok(!Q("day_eel"));
    assert.ok(Q("rare_rose").on && Q("rare_rose").cond.v === "herb_roses" && !Q("rare_rose").wait); assert.ok(Q("rare_hatch").rw.some((r) => r.id === "pet_food" && r.n === 10));
    assert.match(cmd(admin, "questsetup"), /nothing new/);
    const vt = Object.fromEntries(state("bookQuest", admin).quests.map((q) => [q.pk, q.ctext])); assert.match(vt.new_pet, /ฟักไข่ 1 ครั้ง/); assert.match(vt.day_dinner, /มื้อเย็น 5 นาที/); assert.match(vt.day_food, /หมวดอาหารหรือหมวดเครื่องดื่ม 2 ชิ้น/);
    // จุด
    assert.match(cmd(admin, "questplace nowhere"), /usage/); assert.match(cmd(admin, "questplace library abc"), /number/); assert.match(cmd(a, "questplace lake"), /admin only/); assert.ok(!Q("house_lake").on);
    admin.position = { x: 50000, y: 0, z: 0 }; assert.match(cmd(admin, "questplace library"), /used by 4 quests, opened 0/);
    assert.ok(Q("new_library").on && Q("new_library").cond.places.length === 3 && Q("new_library").cond.places[0].x === 50000 && !Q("new_library").cond.places[0].area && Q("day_library").cond.place.r === 25 && Q("house_library").cond.place.x === 50000);
    admin.position = { x: 90000, y: 0, z: 0 }; assert.match(cmd(admin, "questplace lake 60"), /radius 60 m\) - used by 3 quests/); assert.strictEqual(Q("house_lake").cond.place.r, 60);
    // รอจุดอยู่: เปลี่ยนชื่อได้ เปิดเองไม่ได้ · ตั้งจุดในเมนูแล้วเปิดให้เอง
    const hm = Q("day_hogsmeade"); assert.match(act("bookQuest", admin, "save", { ...hm, desc: "x" }), /บันทึก/); assert.ok(act("bookQuest", admin, "save", { ...Q("day_hogsmeade"), on: true }).error);
    assert.match(act("bookQuest", admin, "save", { ...Q("day_hogsmeade"), cond: { type: "online", n: 10, place: { x: 1, y: 1, z: 1, r: 99 } } }), /บันทึก/); assert.ok(!Q("day_hogsmeade").on && !Q("day_hogsmeade").wait && Q("day_hogsmeade").hold);
    assert.strictEqual(Object.values(S.QDB.list).filter((q) => q.hold).length, 15); act("bookQuest", admin, "save", { ...Q("day_library"), on: true }); assert.ok(Q("day_library").on && !Q("day_library").hold, "แอดมินเปิดข้อที่พักไว้เองได้");
    // สุ่มวันละ 3 ให้เลยหลังตั้ง · สัปดาห์นี้เห็นชุดเดียว
    const set = S.weekSet(), ra = S.recOf(a), solo = () => S.activeSolo(ra, "Hufflepuff", 1);
    assert.strictEqual(solo().filter((q) => q.pool).length, 3); assert.strictEqual(S.activeTeam("Hufflepuff").length, 1);
    assert.deepStrictEqual([...new Set(solo().filter((q) => q.time === "weekly").map((q) => q.wk))], [set]); assert.strictEqual(solo().filter((q) => q.wk).length, 5);
    now += 7 * 86400000; S.rollover(false); assert.strictEqual(S.weekSet(), 3 - set); assert.deepStrictEqual([...new Set(solo().filter((q) => q.wk).map((q) => q.wk))], [3 - set]); now -= 7 * 86400000; S.rollover(false);
    // ไปถึงห้องสมุด: 5 แต้มบ้าน 5 แต้มขยัน
    awards = []; a.position = { x: 50100, y: 0, z: 0 }; S.placeTick(); S.placeTick(); assert.strictEqual(S.soloRec(ra, Q("new_library")).c, 1); assert.strictEqual(awards.length, 0); a.position = { x: 355649, y: -472258, z: -86361 }; S.placeTick(); a.position = { x: 50100, y: 0, z: 0 }; S.placeTick(); assert.strictEqual(S.soloRec(ra, Q("new_library")).c, 2); a.position = { x: 354304, y: -447352, z: -82693 }; S.placeTick(); assert.ok(awards.some(([h, n]) => h === "hufflepuff" && n === 5)); assert.strictEqual(S.dilOf(ra), 5); assert.strictEqual(ra.pts, 5);
    // ส่งอาหาร / เครื่องดื่ม: เลือกชิ้นเอง
    ra.pick = { round: S.dayRound(), ids: [Q("day_food").id] }; const food = Q("day_food").id, bi = bagInv(a);
    S.BOOK_OPS.give(a, { qid: food }); assert.match(msgs(a).at(-1), /หมวดอาหารหรือหมวดเครื่องดื่ม/);
    Object.assign(bi, { rice: 1, water: 5, bait_leech: 3, chocolate_frog: 1 }); assert.deepStrictEqual(S.bookView(a).solo.find((q) => q.id === food).opts.map((o) => o.id).sort(), ["chocolate_frog", "rice", "water"]);
    S.BOOK_OPS.give(a, { qid: food }); assert.match(msgs(a).at(-1), /เลือกก่อน/); S.BOOK_OPS.give(a, { qid: food, item: "bait_leech" }); assert.strictEqual(bi.bait_leech, 3); assert.strictEqual(bi.chocolate_frog, 1);
    S.BOOK_OPS.give(a, { qid: food, item: "rice" }); S.BOOK_OPS.give(a, { qid: food, item: "water" }); assert.strictEqual(bi.rice, 0); assert.strictEqual(bi.water, 4); assert.ok(S.soloRec(ra, Q("day_food")).done); assert.strictEqual(S.dilOf(ra), 15);
    // เพดานแต้มบ้านวันละ 200: แต้มส่วนตัวและแต้มขยันได้ครบ
    awards = []; act("bookSet", admin, "rules", { dil: { cap: 30 } }); const pts = ra.pts, d0 = S.dilOf(ra), used = 30 - S.houseRoom("Hufflepuff");
    act("bookQuest", admin, "save", { kind: "solo", name: "ก้อนใหญ่", cond: { type: "letter", n: 1 }, rw: [{ t: "hp", n: 50 }, { t: "dp", n: 7 }], time: "always", repeat: true }); const nd = S.onEvent(a, "letter", { n: 1 }); assert.ok(nd >= 1);
    assert.strictEqual(awards.reduce((x, y) => x + y[1], 0), 30 - used); assert.strictEqual(S.houseRoom("Hufflepuff"), 0); assert.ok(ra.pts >= pts + 50 && S.dilOf(ra) >= d0 + 7); assert.strictEqual(S.houseRoom("Slytherin"), 30);
    assert.ok(msgs(a).some((m) => /ครบ 30/.test(m))); now += 86400000; assert.strictEqual(S.houseRoom("Hufflepuff"), 30, "วันใหม่เริ่มใหม่"); now -= 86400000; act("bookSet", admin, "rules", { dil: { cap: 200 } });
    // เข้าเรียน: 40 ไม่เกิน 3 คาบต่อสัปดาห์ · ยกเลิกแล้วประทับใหม่ไม่ได้ซ้ำ
    regAll.c502 = ALL; const rb = S.recOf(b); const st = (sub, ch) => act("bookTeach", admin, "stamp", { sub, ch, keys: ["c502"], as: "*" });
    st("คาถา", 1); assert.strictEqual(S.dilOf(rb), 40); act("bookTeach", admin, "undo", { id: S.ST.hist.at(-1).id, as: "*" }); st("คาถา", 1); assert.strictEqual(S.dilOf(rb), 40);
    st("ปรุงยา", 1); st("แปลงร่าง", 1); st("ดาราศาสตร์", 1); assert.strictEqual(S.dilOf(rb), 120, "คาบที่ 4 ไม่นับ");
    // อาจารย์ใส่แต้มขยันเองไม่ได้
    act("bookTeach", admin, "stamp", {}); assert.deepStrictEqual(S.cleanQuest({ rw: [{ t: "dp", n: 99 }] }, null, S.settings.caps).rw, []);
    // v3.0.0 คนใหม่: เสร็จแล้วหายจากสมุดทันที และไม่กลับมา
    assert.ok(S.soloRec(ra, Q("new_library")).done); assert.ok(!S.bookView(a).solo.some((q) => q.name === "หลงทางในปราสาท")); now += 86400000; assert.ok(!S.bookView(a).solo.some((q) => q.name === "หลงทางในปราสาท")); now -= 86400000;
    a.position = { x: 0, y: 0, z: 0 }; Object.assign(bi, { rice: 2, water: 3 }); delete ra.sq[food]; ra.pick = { round: S.dayRound(), ids: [food, Q("day_trout").id, Q("day_library").id] }; pdump.book = S.bookView(a); pdump.quest = state("bookQuest", admin); pdump.set = state("bookSet", admin);
    // ขึ้นเดือนใหม่: ถึงขั้นต่ำและมากสุดของบ้าน · เซิร์ฟปิดข้ามเดือนก็ไม่หาย · แต้มแรกของเดือนใหม่ไม่ลบผลเดือนเก่า
    S.addDil("c501", 700 - S.dilOf(ra)); now += 1000; S.addDil("c502", 700 - S.dilOf(rb)); S.addDil("c503", 599); assert.deepStrictEqual(S.dilRank("Hufflepuff").map((x) => x.key), ["c501", "c502"], "เท่ากัน = ถึงก่อนอยู่บน");
    now = Date.UTC(2027, 0, 31, 17, 0, 1); S.addDil("c502", 5); const star = S.ST.stars["2027-01"];
    assert.deepStrictEqual(star, { Hufflepuff: { key: "c501", name: "S501", p: 700 } }); assert.strictEqual(S.dilOf(rb), 5); assert.strictEqual(S.dilOf(ra), 0); assert.ok(msgs(c).some((m) => /นักเรียนดีเด่น มกราคม 2027/.test(m)));
    assert.strictEqual(S.monthTick(), false, "ประกาศครั้งเดียว"); assert.ok(!("last" in S.bookView(b).dil) && !("top" in S.bookView(b).dil), "สมุดไม่บอกนักเรียนดีเด่น"); assert.strictEqual(S.bookView(b).dil.rank, 1);
    assert.match(cmd(admin, "questcheck"), /diligence 2027-02/);
  } finally {
    Date.now = realNow; S.settings.rnd.solo.same = oldSame; players = oldPlayers; bagApi.items = oldItems; delete bagApi.categories; admin.position = { x: 0, y: 0, z: 0 };
    for (const k of Object.keys(S.QDB.list)) delete S.QDB.list[k]; Object.assign(S.QDB.list, savedQ); S.ST.month = S.monthKey(); S.rollover(true);
  }
});
// ================= v3.0.0 ภารกิจกลุ่ม · ภารกิจบนจอ · ประกาศนักเรียนดีเด่น · อัปเดตของเก่า =================
test("v3.0.0 ภารกิจกลุ่ม ภารกิจบนจอ ประกาศบนบอร์ด", () => {
  const realNow = Date.now; let now = Date.UTC(2027, 1, 10, 5, 0, 0); Date.now = () => now;   // พุธ 10 ก.พ. 2027
  const savedQ = { ...S.QDB.list }, savedPack = S.QDB.pack; for (const k of Object.keys(S.QDB.list)) delete S.QDB.list[k];
  const oldPlayers = players;
  const mk = (id, cid, h) => { const p = mkPlayer(id, `P${cid}`, cid); houses.set(cid, h); return p; };
  const a = mk(301, 601, "Gryffindor"), b = mk(302, 602, "Slytherin"), c = mk(303, 603, "Gryffindor"), d = mk(304, 604, "Ravenclaw"), e = mk(305, 605, "Ravenclaw");
  players = [admin, a, b, c, d, e]; S.rollover(true); S.monthTick(); [a, b, c, d, e].forEach((p) => S.recOf(p));
  const act2 = (p, m) => { client.get("pkbook:act")(p, JSON.stringify(m)); flush(); };
  const mkQ = (o) => { act("bookQuest", admin, "save", { kind: "party", pool: false, time: "weekly", rw: [{ t: "sickle", n: 50 }, { t: "hp", n: 10 }, { t: "dp", n: 20 }], pmin: 2, pmax: 4, ...o }); return Object.values(S.QDB.list).find((q) => q.name === o.name); };
  const got = (p) => S.dilOf(S.recOf(p)), G = (p, q) => S.bookView(p).group.find((x) => x.id === q.id), run = () => S.ST.runs[0];
  const party = (...ps) => { parties = ps.length ? [{ id: 1, leader: ps[0].id, members: ps.map((x) => x.id) }] : []; };
  try {
    assert.ok(act("bookQuest", admin, "save", { kind: "party", name: "ผิด", cond: { type: "give", v: "mint", n: 1 }, rw: [] }).error, "เงื่อนไขที่ใช้กับกลุ่มไม่ได้");
    const fish = mkQ({ name: "ปลากลุ่ม", cond: { type: "fish", v: "", n: 30 } }), dine = mkQ({ name: "โต๊ะกลุ่ม", cond: { type: "dine", v: "", n: 3 } });
    assert.deepStrictEqual([fish.pmin, fish.pmax], [2, 4]);
    // เริ่มไม่ได้: ระบบปาร์ตี้ปิด · ไม่มีปาร์ตี้ · คนเกิน · ไม่ใช่หัวหน้า
    assert.match(S.bookView(a).party.why, /ยังไม่เปิด/); partyMod = partyApi; assert.match(S.bookView(a).party.why, /ยังไม่มีปาร์ตี้/);
    party(a, b, c, d, e); assert.match(S.bookView(a).party.why, /เกิน 4 คน/);
    party(a, b, c); assert.match(S.bookView(b).party.why, /รอหัวหน้า/); act2(b, { op: "start" }); assert.strictEqual(S.ST.runs.length, 0);
    S.onEvent(a, "fish", { n: 5 }); assert.strictEqual(G(a, fish).c, 0, "ยังไม่กดเริ่ม = ไม่นับ");
    act2(a, { op: "start" }); assert.deepStrictEqual(run().keys, ["c601", "c602", "c603"]); assert.ok(S.bookView(c).party.on); act2(a, { op: "start" }); assert.strictEqual(S.ST.runs.length, 1, "กดซ้ำไม่เริ่มใหม่");
    // นับรวมกัน · ต้องช่วยถึง 10%
    S.onEvent(a, "fish", { n: 12 }); assert.strictEqual(G(b, fish).c, 12); assert.strictEqual(G(b, fish).note, "คุณทำแล้ว 0/3"); S.onEvent(c, "fish", { n: 2 }); assert.strictEqual(G(c, fish).note, "คุณทำแล้ว 2/3");
    S.onEvent(d, "fish", { n: 9 }); assert.strictEqual(G(a, fish).c, 14, "คนนอกไม่นับ");
    // หลุด: หยุดนับ รอ 10 นาที ครบชุดเดิมนับต่อ
    party(a, b); players = [admin, a, b, d, e]; S.partyTick(); assert.ok(run().wait > now); assert.deepStrictEqual(S.bookView(a).party.wait, ["P603"]); assert.strictEqual(S.bookView(a).party.left, 600000);
    S.onEvent(a, "fish", { n: 3 }); assert.strictEqual(G(a, fish).c, 14, "ระหว่างรอไม่นับ"); now += 9 * 60000; S.partyTick(); assert.strictEqual(S.ST.runs.length, 1);
    c.id = 390; active.set(390, 603); players.push(c); party(a, b, c); S.partyTick(); assert.strictEqual(run().wait, 0, "เข้าเกมใหม่ได้เลขใหม่ ก็นับเป็นคนเดิม"); S.onEvent(a, "fish", { n: 1 }); assert.strictEqual(G(a, fish).c, 15);
    // ครบ: คนที่ช่วยไม่ถึงไม่ได้ · ได้แต้มบ้านตามบ้านตัวเอง
    awards = []; const s0 = [a, b, c].map(got); S.onEvent(b, "fish", { n: 40 }); assert.ok(run().q[fish.id].done); assert.deepStrictEqual([a, b, c].map((p, i) => got(p) - s0[i]), [20, 20, 0]); assert.ok(msgs(c).some((m) => /ช่วยไม่ถึง 3/.test(m)));
    assert.deepStrictEqual(awards.map((x) => [x[0], x[1]]).sort(), [["gryffindor", 10], ["slytherin", 10]]); S.onEvent(b, "fish", { n: 40 }); assert.strictEqual(got(b) - s0[1], 20, "ไม่ให้ซ้ำ");
    // พร้อมกัน: ต้องครบทุกคน
    S.onEvent(a, "dine", {}); S.onEvent(b, "dine", {}); assert.strictEqual(G(a, dine).c, 0); assert.match(G(a, dine).note, /รอ P603/); S.onEvent(c, "dine", {}); assert.strictEqual(G(a, dine).c, 1); S.onEvent(a, "dine", {}); assert.strictEqual(G(a, dine).c, 1, "นาทีเดียวนับครั้งเดียว");
    for (let i = 0; i < 2; i++) { now += 60000; for (const p of [a, b, c]) S.onEvent(p, "dine", {}); } assert.ok(run().q[dine.id].done); assert.strictEqual(got(c) - s0[2], 20);
    // ทำครบแล้วแยกย้าย = จบเงียบๆ · ไปกับปาร์ตี้ใหม่ช่วยได้แต่ไม่ได้ซ้ำ
    const m0 = msgs(a).length; party(); S.partyTick(); assert.strictEqual(S.ST.runs.length, 0); assert.strictEqual(msgs(a).length, m0); assert.ok(G(a, fish).done);
    party(d, a); act2(d, { op: "start" }); assert.match(G(a, fish).note, /รับแล้ว ช่วยเพื่อนได้/); const a1 = got(a), d1 = got(d); S.onEvent(a, "fish", { n: 20 }); S.onEvent(d, "fish", { n: 10 }); assert.strictEqual(got(a), a1); assert.strictEqual(got(d) - d1, 20);
    // คนนอกเข้ามา = เริ่มใหม่ · รอเกิน 10 นาที = เริ่มใหม่
    party(d, a, e); S.partyTick(); assert.strictEqual(S.ST.runs.length, 0); assert.ok(msgs(d).some((m) => /เปลี่ยน ภารกิจกลุ่มต้องเริ่มใหม่/.test(m)));
    party(e, b); act2(e, { op: "start" }); S.onEvent(e, "fish", { n: 5 }); party(); S.partyTick(); now += 10 * 60000 + 1; S.partyTick(); assert.strictEqual(S.ST.runs.length, 0); assert.strictEqual(G(e, fish).c, 0);
    // เซิร์ฟเปิดใหม่: เวลารอเริ่มนับใหม่ · ขึ้นสัปดาห์ใหม่ = จบ และรับรางวัลได้อีก
    party(e, b); act2(e, { op: "start" }); run().wait = 1; S.party.boot(); assert.strictEqual(run().wait, 0); S.partyTick(); assert.strictEqual(S.ST.runs.length, 1); now += 7 * 86400000; S.rollover(false); assert.strictEqual(S.ST.runs.length, 0); assert.ok(!G(a, fish).done);
    // ---- ภารกิจบนจอ ----
    const solo = (n, x = {}) => { act("bookQuest", admin, "save", { kind: "solo", name: n, cond: { type: "letter", n: 2 }, rw: [], time: "daily", ...x }); return Object.values(S.QDB.list).find((q) => q.name === n).id; };
    const ids = [1, 2, 3, 4, 5].map((i) => solo(`จอ${i}`)); a.sent = []; for (const id of [...ids, fish.id]) act2(a, { op: "pin", qid: id });
    assert.deepStrictEqual(S.recOf(a).hud.pins, ids); assert.ok(msgs(a).some((m) => /พร้อมกัน 5 ข้อ/.test(m))); assert.strictEqual(last(a, "pkbook:hud").pins.length, 5); assert.ok(S.bookView(a).solo.filter((q) => ids.includes(q.id)).every((q) => q.pin));
    act2(a, { op: "pin", qid: ids[4] }); act2(a, { op: "pin", qid: fish.id }); act2(a, { op: "pin", qid: "ไม่มีจริง" }); assert.deepStrictEqual(S.recOf(a).hud.pins, [...ids.slice(0, 4), fish.id]);
    S.onEvent(a, "letter", { n: 2 }); flush(); assert.ok(last(a, "pkbook:hud").pins[0].done, "เสร็จแล้วยังค้างบนจอ");
    act2(a, { op: "hud", x: 0.25, y: 0.5, min: true }); act2(a, { op: "hud", x: 9, y: "x", min: true }); act2(a, { op: "hello" }); assert.deepStrictEqual([last(a, "pkbook:hud").x, last(a, "pkbook:hud").y, last(a, "pkbook:hud").min], [0.25, 0.5, true]);
    const once = solo("ครั้งเดียว", { time: "always", cond: { type: "letter", n: 1 } }); act2(a, { op: "pin", qid: ids[3] }); act2(a, { op: "pin", qid: once }); S.onEvent(a, "letter", { n: 1 }); assert.ok(S.pinsOf(a, S.recOf(a)).find((q) => q.id === once).done);
    now += 86400000; S.rollover(false); assert.ok(!S.pinsOf(a, S.recOf(a)).some((q) => q.id === once), "ขึ้นวันใหม่หายเอง"); assert.deepStrictEqual(S.recOf(b).hud ? S.recOf(b).hud.pins : [], [], "แยกตามตัวละคร");
    // ---- ประกาศนักเรียนดีเด่นบนบอร์ด: บอร์ดปิดอยู่ = ค้างไว้ ลองใหม่ ----
    act("bookSet", admin, "rules", { dil: { cap: 200, min: 600, cls: 40, clsMax: 3, days: 99 } }); assert.strictEqual(S.settings.dil.days, 31); act("bookSet", admin, "rules", { dil: { days: 14 } }); assert.strictEqual(S.settings.dil.days, 14);
    S.addDil("c601", 700); now = Date.UTC(2027, 2, 1, 5, 0, 0); S.monthTick(); assert.strictEqual(S.ST.post, "2027-02"); assert.strictEqual(S.postStars(), false);
    const posted = [], dayset = []; boardMod = { notice: (t, o) => { posted.push([t, o]); return true; }, noticeDays: (t, n) => { dayset.push([t, n]); return true; } }; assert.ok(S.postStars()); assert.strictEqual(S.postStars(), false, "เดือนละแผ่น"); assert.strictEqual(posted.length, 1);
    assert.deepStrictEqual([posted[0][0], posted[0][1].days], ["stars", 14]); assert.match(posted[0][1].title, /นักเรียนดีเด่น กุมภาพันธ์ 2027/); assert.match(posted[0][1].text, /กริฟฟินดอร์: P601 \(\d+ แต้มขยัน\)/); assert.strictEqual(posted[0][1].text.split("\n").length, 4);
    act("bookSet", admin, "rules", { dil: { days: 7 } }); assert.deepStrictEqual(dayset, [["stars", 7]]); act("bookSet", admin, "rules", { dil: { days: 30 } });
    // ---- ชุดภารกิจของ v2.0.0 อัปเดตเอง: เพิ่ม 12 ข้อกลุ่ม พักข้อตามจุด ครั้งเดียว ----
    for (const k of Object.keys(S.QDB.list)) delete S.QDB.list[k]; S.QDB.pack = { seen: {}, places: {} }; assert.strictEqual(S.packUpdate(), false, "ไม่เคย /questsetup = ไม่ใส่ให้เอง"); S.pack.setup();
    const P = S.QDB.pack; for (const k of Object.keys(P.seen)) if (/^party_/.test(k)) { delete S.QDB.list[P.seen[k]]; delete P.seen[k]; } delete P.v; const lib = S.QDB.list[P.seen.day_library]; Object.assign(lib, { on: true, cond: { ...lib.cond, place: { x: 1, y: 1, z: 1, r: 10 } } }); delete lib.wait; delete lib.hold;
    assert.ok(S.packUpdate()); assert.strictEqual(Object.values(S.QDB.list).filter((q) => q.kind === "party").length, 12); assert.ok(lib.hold && lib.on === false); assert.strictEqual(S.activeParty().length, 2); assert.strictEqual(S.packUpdate(), false);
    act("bookQuest", admin, "save", { ...lib, on: true }); S.packUpdate(); assert.ok(lib.on !== false || S.QDB.list[lib.id].on, "แอดมินเปิดกลับแล้วไม่ปิดซ้ำ");
    // ข้อมูลไปเปิดหน้าจอ
    const T = S.activeParty(); S.ST.runs.length = 0; party(a, b, c); act2(a, { op: "start" }); const sv = S.bookView(a); for (const q of [...sv.solo.slice(0, 3), T[0]]) act2(a, { op: "pin", qid: q.id }); pdump.party = S.bookView(a); parties = [{ id: 1, leader: 302, members: [302, 303] }]; S.ST.runs.length = 0; pdump.noparty = S.bookView(a); pdump.quest3 = state("bookQuest", admin); pdump.set3 = state("bookSet", admin);
  } finally {
    Date.now = realNow; players = oldPlayers; partyMod = boardMod = null; parties = []; S.ST.runs.length = 0; delete S.ST.post;
    for (const k of Object.keys(S.QDB.list)) delete S.QDB.list[k]; Object.assign(S.QDB.list, savedQ); S.QDB.pack = savedPack; S.ST.month = S.monthKey(); S.rollover(true);
  }
});
// ================= v3.1.0 ภารกิจไปหลายที่ · เลือกที่จากหน้า "สถานที่" =================
test("v3.1.0 หลงทางในปราสาท 3 ที่ และจุดจากหน้าสถานที่", () => {
  const savedQ = { ...S.QDB.list }, savedPack = S.QDB.pack, oldPlayers = players; for (const k of Object.keys(S.QDB.list)) delete S.QDB.list[k];
  const a = mkPlayer(901, "P901", 901); houses.set(901, "Gryffindor"); players = [admin, a]; const Q = (k) => S.QDB.list[S.QDB.pack.seen[k]];
  try {
    // ของเดิม: ห้องสมุดที่เดียว ยังไม่ได้ตั้งจุด → 3 ที่และเปิดให้เอง ครั้งเดียว
    S.QDB.pack = { seen: {}, places: {} }; S.pack.setup(); const old = (o) => { const q = Q("new_library"); Object.assign(q, { on: false, wait: "place", cond: { type: "place", v: "", n: 1, place: null }, ...o }); if (o && !o.wait) delete q.wait; S.QDB.pack.v = 3; return q; };
    const q = old(); assert.ok(S.packUpdate()); assert.ok(q.on && !q.wait); assert.deepStrictEqual(q.cond.places.map((p) => p.area), ["library", "clocktower", "greenhouse"]); assert.strictEqual(q.cond.n, 3); assert.strictEqual(S.packUpdate(), false);
    old({ on: false, cond: { type: "place", v: "", n: 1, place: { x: 1, y: 1, z: 1, r: 9, label: "ห้องสมุด", world: 0 } } }); S.QDB.pack.places.library = { x: 1, y: 1, z: 1, r: 9, label: "ห้องสมุด", world: 0 }; S.packUpdate(); assert.ok(!q.on, "แอดมินปิดไว้ = ปิดต่อ"); assert.ok(!q.cond.places[0].area && q.cond.places[0].x === 1 && q.cond.places[1].area === "clocktower", "จุดที่แอดมินตั้งไว้มาก่อน");
    old({ on: true, cond: { type: "fish", v: "", n: 2 } }); S.packUpdate(); assert.strictEqual(q.cond.type, "fish", "แอดมินเปลี่ยนเงื่อนไขเอง = ไม่แตะ");
    old(); delete S.QDB.pack.places.library; S.packUpdate(); assert.match(state("bookQuest", admin).quests.find((x) => x.pk === "new_library").ctext, /ไปให้ครบ 3 ที่: ห้องสมุด ลานหอนาฬิกา เรือนกระจก/);
    // เลือกจากหน้าสถานที่: ชื่อและตำแหน่งตามที่แอดมินตั้งล่าสุด · ที่นั้นไม่ใช้แล้ว = พิกัดที่จำไว้
    let inA = {}; warpMod = { areas: () => [{ id: "library", name: "หอสมุดใหญ่", en: "Library", x: 1, y: 2, z: 3, r: 25 }], inArea: (p, id) => (id in inA ? inA[id] : null) };
    pdump.quest4 = state("bookQuest", admin); assert.strictEqual(pdump.quest4.areas.length, 1); assert.match(pdump.quest4.quests.find((x) => x.pk === "new_library").ctext, /หอสมุดใหญ่/);
    const r = S.recOf(a), s = () => S.soloRec(r, q); a.position = { x: 348700, y: -468560, z: -85504 }; inA = { library: false }; S.placeTick(); assert.strictEqual(s().c, 0, "ใช้คำตอบของหน้าสถานที่ก่อนพิกัด");
    inA = { library: true }; S.placeTick(); assert.strictEqual(s().c, 1); inA = {}; a.position = { x: 354304, y: -447352, z: -82693 }; S.placeTick(); assert.strictEqual(s().c, 2); assert.ok(!s().done); warpMod.inArea = () => { throw new Error("x"); }; a.position = { x: 355649, y: -472258, z: -86361 }; S.placeTick(); assert.ok(s().done);
    // แอดมินเอาออก 1 ที่ / ซ้ำ / ภารกิจร่วม
    assert.match(act("bookQuest", admin, "save", { ...q, cond: { ...q.cond, places: q.cond.places.slice(0, 2) } }), /บันทึก/); assert.strictEqual(Q("new_library").cond.n, 2);
    const c1 = (o) => S.cleanQuest({ kind: "solo", cond: { type: "place", places: [{ x: 1, area: "a" }, { x: 2, area: "a" }, { x: "z" }], ...o } }).cond; assert.ok(!c1().places && c1().place.area === "a" && c1().n === 1); assert.ok(!S.cleanQuest({ kind: "team", cond: { type: "place", n: 9, places: q.cond.places, place: q.cond.place } }).cond.places);
  } finally { warpMod = null; players = oldPlayers; for (const k of Object.keys(S.QDB.list)) delete S.QDB.list[k]; Object.assign(S.QDB.list, savedQ); S.QDB.pack = savedPack; }
});
test("ไม่มี error ใน console", () => assert.strictEqual(errors.length, 0, errors.join("\n")));

// ui.test.js ใช้ข้อมูลจริงจากเซิร์ฟจำลองนี้ไปเปิดหน้าจอ
if (process.env.PKBOOK_DUMP) {
  const p = players.find((x) => x.id === 33);
  fs.writeFileSync(process.env.PKBOOK_DUMP, JSON.stringify({
    pack: pdump, quest: state("bookQuest", admin), teach: state("bookTeach", prof, { sub: "ปรุงยา", ch: 2, all: true }), teachAdm: state("bookTeach", admin, { as: "c800", all: true }), set: state("bookSet", admin),
    teachDraw: dDump.draw, teachDuel: dDump.live, setCls: dDump.set, book: S.bookView(p), bookNew: S.bookView(newbie), bookRon: S.bookView(ron),
  }));
}
test("v1.9.0 Log ของเว็บ: ภารกิจเดี่ยว ร่วมของบ้าน บทเรียน และผลดวล", () => {
  const q = webLog.filter((x) => x[0] === "questDone"), d = webLog.filter((x) => x[0] === "duel"), kinds = new Set(q.map((x) => x[3].kind.split(" ")[0]));
  assert.deepStrictEqual([...kinds].sort(), ["บทเรียน", "ภารกิจเดี่ยว", "ภารกิจร่วมของบ้าน", "ภารกิจกลุ่ม"].sort()); assert.ok(q.every((x) => x[3].name && x[3].quest && !/undefined|NaN/.test(JSON.stringify(x[3]))));
  assert.ok(q.filter((x) => !/^บ้าน/.test(x[3].name)).every((x) => /^c\d+$/.test(x[3].who)), "ผูกกับตัวละคร"); assert.ok(d.length > 0 && d.every((x) => x[1] && x[2] && x[1] !== x[2] && /^\d+:\d+$|ลำแสงชนกัน/.test(x[3].score)));
});
console.info(`\n${pass} passed`);
