// เทสจำลองเซิร์ฟ: node test/server.test.js (ไม่ต้องเข้าเกม)
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pkschool-"));
process.env.PKSCHOOL_DATA_DIR = DATA;

// ---- ตัวจับเวลา: เก็บไว้ แล้วสั่งรันเอง ----
let timers = [];
global.setTimeout = (fn) => { timers.push(fn); return timers.length; };
global.clearTimeout = () => {};
global.setInterval = () => 1; global.clearInterval = () => {};
const flush = () => { for (let i = 0; i < 10 && timers.length; i++) { const t = timers; timers = []; t.forEach((f) => f()); } };
console.log = () => {}; console.warn = () => {};
const errors = []; console.error = (...a) => errors.push(a.join(" "));

// ---- ของปลอมจากเกม ----
const handlers = new Map(), client = new Map();
global.Events = { on: (n, f) => { if (!handlers.has(n)) handlers.set(n, []); handlers.get(n).push(f); }, onClient: (n, f) => client.set(n, f) };
const fire = (n, ...a) => (handlers.get(n) || []).forEach((f) => f(...a));
const fromClient = (n, p, d) => client.get(n)(p, JSON.stringify(d || {}));
let players = [];
global.PlayerManager = { getAll: () => players };
const chat = [];
global.Chat = { sendToPlayer: (p, text) => chat.push([p.id, text]) };
const npcs = new Map();
global.Character = { create: (k, m, at) => { npcs.set(k, { m, ...at }); return { setVirtualWorld() {} }; }, destroy: (k) => npcs.delete(k) };
const active = new Map();
global.Imports = { get: (n) => (n === "hmp-core" ? { characters: { active: (p) => (active.has(p.id) ? { id: active.get(p.id) } : null) } } : null) };
function mkPlayer(id, nick, cid, at) {
  const p = { id, nickname: nick, connected: true, sent: [], admin: false, position: { ...(at || { x: 0, y: 0, z: 0 }) }, location() { return { ...this.position, yaw: 90, areaId: "Overland" }; },
    emit(ev, data) { this.sent.push([ev, JSON.parse(data)]); } };
  if (cid) active.set(id, cid);
  return p;
}
const last = (p, ev) => { for (let i = p.sent.length - 1; i >= 0; i--) if (p.sent[i][0] === ev) return p.sent[i][1]; return null; };

// sixski-admin
const perms = new Set(), pages = new Map(); const logs = [];
const sixski = { registerPerms: (res, list) => { for (const [k] of list) perms.add(`${res}.${k}`); return 1; },
  registerPage: (def) => { pages.set(def.id, def); return true; }, unregisterPage: (id) => pages.delete(id),
  can: (p, perm) => !!p.admin && perms.has(perm), log: (...a) => logs.push(a), refreshPage() {}, sidOf: (p) => p.id };
// Portkey_Bag (เงินผูกกับผู้เล่น)
const money = new Map(), gal = new Map(), virtuals = new Map();
const bagApi = { item: () => null, currency: () => "ซิกเกิ้ล", galleonName: () => "เกลเลียน", money: (p) => money.get(p.id) || 0, galleon: (p) => gal.get(p.id) || 0,
  takeMoney: (p, n) => { if ((money.get(p.id) || 0) < n) return false; money.set(p.id, money.get(p.id) - n); return true; },
  addGalleon: (p, n) => { const v = (gal.get(p.id) || 0) + n; if (v < 0) return false; gal.set(p.id, v); return true; },
  refreshBag() {}, images: () => [{ path: "img/items/wand.png", name: "wand" }],
  registerVirtualItems: (id, prov) => { virtuals.set(id, prov); return true; }, unregisterVirtualItems: (id) => virtuals.delete(id) };
// Portkey_Dormitory
const gates = new Map();
const dormApi = { houseOf: () => "Gryffindor", addGate: (n, fn) => gates.set(n, fn), removeGate: (n) => gates.delete(n) };
// Portkey_studenid (ชั้นปีผูกกับกุญแจ c<เลขตัวละคร>)
const years = new Map();
const sidApi = { yearOfKey: (k) => years.get(k) || 1, setYearKey: (k, y) => { years.set(k, y); return true; } };
// Portkey_Book
let finished = null; const sources = {};
const bookApi = { setSource: (n, s) => { sources[n] = s; } };
const registered = {};
global.Exports = { register: (n, v) => { registered[n] = v; }, get: (res) => ({ "sixski-admin": sixski, Portkey_Bag: bagApi, Portkey_Dormitory: dormApi, Portkey_studenid: sidApi, Portkey_Book: bookApi })[res] || null };

const S = require("../server/main.js");
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }

const boss = mkPlayer(9, "Headmaster", 900, { x: 1000, y: 2000, z: 50 }); boss.admin = true;
const alice = mkPlayer(1, "Alice", 101, { x: 0, y: 0, z: 0 });

test("เปิด resource: หน้าแอดมิน 2 หน้า สิทธิ์ กระเป๋า หอพัก สมุด", () => {
  players = [boss, alice];
  flush();
  assert.ok(pages.has("school") && pages.has("wand"));
  assert.ok(perms.has("Portkey_School.school") && perms.has("Portkey_School.wand"));
  assert.ok(virtuals.has("school"));
  assert.strictEqual(typeof gates.get("Portkey_School"), "function");
  assert.ok(sources.school && typeof sources.school.subjectsOf === "function" && typeof sources.school.wandOf === "function");
  assert.deepStrictEqual(sources.school.subjects(), S.cfg.subjects);
  assert.ok(registered.api && typeof registered.api.yearOf === "function");
});

test("ไม่มีสิทธิ์: ทำอะไรในหน้าแอดมินไม่ได้", () => {
  assert.strictEqual(pages.get("school").state(alice), null);
  assert.ok(pages.get("school").act(alice, "setOpen", { on: true }).error);
  assert.ok(pages.get("wand").act(alice, "shopHere", {}).error);
});

let pt;
test("แอดมินเพิ่มจุดลงทะเบียนตรงที่ยืน แล้วผู้เล่นได้ตำแหน่งจุด", () => {
  const r = pages.get("school").act(boss, "addPoint", { name: "โต๊ะห้องโถง" });
  assert.match(r, /ตรงที่คุณยืน/);
  pt = S.cfg.points[0];
  assert.deepStrictEqual([pt.x, pt.y, pt.z, pt.set], [1000, 2000, 50, true]);
  const sp = last(alice, "pkschool:spots");
  assert.ok(sp.spots.some((s) => s.id === pt.id && s.label.includes("ลงทะเบียนเรียน")));
  // แบบ NPC: มีคนยืน
  pages.get("school").act(boss, "savePoint", { id: pt.id, kind: "npc", npc: "AlbieWeekes" });
  assert.ok(npcs.has(`Portkey_School-${pt.id}`));
  pages.get("school").act(boss, "savePoint", { id: pt.id, kind: "desk" });
  assert.ok(!npcs.has(`Portkey_School-${pt.id}`));
});

test("อยู่ไกลจุด: เปิดหน้าไม่ได้ · ใกล้จุด: เปิดหน้าได้ แต่ยังไม่เปิดลงทะเบียน", () => {
  fromClient("pkschool:use", alice, { id: pt.id });
  assert.ok(!last(alice, "pkschool:open"));
  assert.match(last(alice, "pkschool:msg").msg, /ต้องอยู่ที่จุดลงทะเบียน/);
  alice.position = { x: 1050, y: 2000, z: 50 };
  fromClient("pkschool:use", alice, { id: pt.id });
  const v = last(alice, "pkschool:open");
  assert.strictEqual(v.mode, "reg");
  assert.strictEqual(v.open, false);
  assert.strictEqual(v.yearText, "Year 1");
  assert.ok(v.subjects.length > 0 && v.subjects.every((s) => !s.enrolled));
  fromClient("pkschool:enroll", alice, { subject: "คาถา" });
  assert.match(last(alice, "pkschool:msg").msg, /ยังไม่เปิดลงทะเบียน/);
});

test("แอดมินเปิดลงทะเบียน: ลงทีละวิชา ลงซ้ำไม่ได้ วิชานอกหลักสูตรไม่ได้", () => {
  chat.length = 0;
  pages.get("school").act(boss, "setOpen", { on: true });
  assert.ok(chat.some(([, t]) => t.includes("เปิดลงทะเบียนเรียนแล้ว")), "ประกาศในแชท");
  fromClient("pkschool:enroll", alice, { subject: "คาถา" });
  assert.match(last(alice, "pkschool:msg").msg, /ลงทะเบียนวิชา คาถา แล้ว/);
  fromClient("pkschool:enroll", alice, { subject: "คาถา" });
  assert.match(last(alice, "pkschool:msg").msg, /ไปแล้ว/);
  fromClient("pkschool:enroll", alice, { subject: "ดูแลสัตว์วิเศษ" });   // ปี 1 ไม่มีวิชานี้
  assert.match(last(alice, "pkschool:msg").msg, /ไม่อยู่ในหลักสูตร/);
  fromClient("pkschool:enroll", alice, { subject: "ปรุงยา" });
  assert.deepStrictEqual(S.students.c101.enrolled[1], ["คาถา", "ปรุงยา"]);
  const v = last(alice, "pkschool:open");
  assert.ok(v.subjects.find((s) => s.name === "คาถา").enrolled);
  assert.deepStrictEqual(sources.school.subjectsOf(alice), ["คาถา", "ปรุงยา"]);
});

test("จุดที่ลงได้เฉพาะบางวิชา", () => {
  pages.get("school").act(boss, "savePoint", { id: pt.id, subjects: ["คาถา", "สมุนไพรศาสตร์"] });
  fromClient("pkschool:enroll", alice, { subject: "แปลงร่าง" });
  assert.match(last(alice, "pkschool:msg").msg, /ลงที่จุดนี้ไม่ได้/);
  fromClient("pkschool:use", alice, { id: pt.id });
  const v = last(alice, "pkschool:open");
  assert.deepStrictEqual(v.subjects.map((s) => s.name), ["คาถา", "สมุนไพรศาสตร์"]);
  assert.deepStrictEqual(v.others.map((s) => s.name), ["ปรุงยา"]);
  pages.get("school").act(boss, "savePoint", { id: pt.id, subjects: "all" });
});

test("ข้อมูลผูกกับตัวละคร: ออกแล้วเข้าใหม่ได้ player id ใหม่ ข้อมูลยังอยู่", () => {
  const again = mkPlayer(55, "Alice", 101, { x: 1000, y: 2000, z: 50 });
  players = [boss, again];
  assert.deepStrictEqual(registered.api.subjectsOf(again), ["คาถา", "ปรุงยา"]);
  fromClient("pkschool:use", again, { id: pt.id });
  assert.ok(last(again, "pkschool:open").subjects.find((s) => s.name === "ปรุงยา").enrolled);
  players = [boss, alice];
});

test("รอบเปิดลงตั้งเวลาไว้: ปิดเองก็ยังลงได้ในช่วงเวลา และประกาศตอนเปิด", () => {
  pages.get("school").act(boss, "setOpen", { on: false });
  assert.strictEqual(S.isOpen(1), false);
  const p2 = (d) => String(d).padStart(2, "0");
  const fmt = (t) => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  assert.ok(pages.get("school").act(boss, "addRound", { name: "เทอม 1", start: fmt(Date.now() + 3600e3), end: fmt(Date.now()) }).error, "ปิดก่อนเปิดไม่ได้");
  pages.get("school").act(boss, "addRound", { name: "เทอม 1", start: fmt(Date.now() - 3600e3), end: fmt(Date.now() + 3600e3), years: [1] });
  pages.get("school").act(boss, "addRound", { name: "เทอม 2", start: fmt(Date.now() + 86400e3 * 30), end: fmt(Date.now() + 86400e3 * 31) });
  assert.strictEqual(S.isOpen(1), true);
  assert.strictEqual(S.isOpen(2), false, "รอบนี้ใช้กับปี 1 เท่านั้น");
  chat.length = 0;
  S.tickRounds();
  assert.ok(chat.some(([, t]) => t.includes("เทอม 1")), "ประกาศรอบที่เพิ่งเปิด");
  chat.length = 0; S.tickRounds();
  assert.ok(!chat.length, "ไม่ประกาศซ้ำ");
  fromClient("pkschool:enroll", alice, { subject: "สมุนไพรศาสตร์" });
  assert.match(last(alice, "pkschool:msg").msg, /ลงทะเบียนวิชา สมุนไพรศาสตร์/);
});

test("เลื่อนชั้น: ยังเรียนไม่จบ = เลื่อนไม่ได้ · จบครบ = เลื่อนเองได้เลย บัตรนักเรียนเปลี่ยน", () => {
  bookApi.finishedOf = () => finished;
  hookBookAgain();
  finished = ["คาถา"];
  fromClient("pkschool:promote", alice, {});
  assert.match(last(alice, "pkschool:msg").msg, /ยังเรียนไม่จบ: ปรุงยา, สมุนไพรศาสตร์/);
  finished = ["คาถา", "ปรุงยา", "สมุนไพรศาสตร์"];
  fromClient("pkschool:use", alice, { id: pt.id });
  assert.strictEqual(last(alice, "pkschool:open").promote.ok, true);
  fromClient("pkschool:promote", alice, {});
  assert.match(last(alice, "pkschool:msg").msg, /เลื่อนเป็น Year 2/);
  assert.strictEqual(years.get("c101"), 2);
  assert.strictEqual(S.yearOf(alice), 2);
  // ปี 2 ยังไม่ได้ลงวิชา = เลื่อนต่อไม่ได้
  fromClient("pkschool:promote", alice, {});
  assert.match(last(alice, "pkschool:msg").msg, /ต้องลงทะเบียนอย่างน้อย 1 วิชา/);
});

test("ตั้งให้รอแอดมินอนุมัติ: ส่งคำขอ แล้วแอดมินอนุมัติ (ผู้เล่นออฟไลน์ก็ได้)", () => {
  pages.get("school").act(boss, "setOpen", { on: true });
  fromClient("pkschool:enroll", alice, { subject: "คาถา" });
  finished = ["คาถา", "ปรุงยา", "สมุนไพรศาสตร์"];
  pages.get("school").act(boss, "savePromote", { needAll: true, minSubjects: 1, needApprove: true, onlyOpen: false });
  fromClient("pkschool:promote", alice, {});
  assert.match(last(alice, "pkschool:msg").msg, /รอแอดมินอนุมัติ/);
  assert.ok(S.pending.c101);
  fromClient("pkschool:promote", alice, {});
  assert.match(last(alice, "pkschool:msg").msg, /ส่งคำขอเลื่อนชั้นแล้ว/);
  players = [boss];
  assert.match(pages.get("school").act(boss, "approve", { key: "c101", ok: true }), /Year 3/);
  assert.strictEqual(years.get("c101"), 3);
  assert.ok(!S.pending.c101);
  players = [boss, alice];
  pages.get("school").act(boss, "savePromote", { needAll: true, minSubjects: 1, needApprove: false, onlyOpen: false });
});

test("ไม่มีสมุดเวทมนตร์: เลื่อนชั้นต้องรอแอดมินแทน", () => {
  delete bookApi.finishedOf;
  fromClient("pkschool:enroll", alice, { subject: "คาถา" });
  const r = S.promoteCheck(alice);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.approve, true);
  bookApi.finishedOf = () => finished;
});

test("ลงทะเบียนแล้วถอนเองไม่ได้ (ไม่มีคำสั่งถอน) แต่แอดมินเอาออกกรณีลงผิดได้", () => {
  assert.ok(!client.has("pkschool:drop") && !client.has("pkschool:unenroll"));
  assert.match(pages.get("school").act(boss, "unenroll", { key: "c101", year: 3, subject: "คาถา" }), /เอาวิชา คาถา ออก/);
});

test("หลักสูตร: แก้ปีไหนลงอะไรได้ เพิ่ม/เปลี่ยนชื่อ/ลบวิชา", () => {
  pages.get("school").act(boss, "addSubject", { name: "ประวัติศาสตร์เวทมนตร์" });
  pages.get("school").act(boss, "setCurriculum", { year: 1, subjects: ["คาถา", "ประวัติศาสตร์เวทมนตร์", "ไม่มีจริง"] });
  assert.deepStrictEqual(S.cfg.curriculum[1], ["คาถา", "ประวัติศาสตร์เวทมนตร์"]);
  pages.get("school").act(boss, "renameSubject", { from: "คาถา", to: "วิชาคาถา" });
  assert.ok(S.cfg.curriculum[1].includes("วิชาคาถา"));
  assert.ok(S.students.c101.enrolled[1].includes("วิชาคาถา"), "คนที่ลงไว้เปลี่ยนชื่อตาม");
  pages.get("school").act(boss, "delSubject", { name: "ประวัติศาสตร์เวทมนตร์" });
  assert.ok(!S.cfg.subjects.includes("ประวัติศาสตร์เวทมนตร์"));
});

// ---------------- ร้านไม้ ----------------
test("ร้านไม้ยังไม่ได้ตั้ง: ไม่บังคับต้องมีไม้ตอนคัดสรร (ไม่งั้นไม่มีใครคัดสรรได้)", () => {
  assert.strictEqual(gates.get("Portkey_School")(alice), "");
});
test("ร้านไม้: ตั้งจุดร้าน มี NPC และผู้เล่นเห็นป้าย", () => {
  boss.position = { x: 5000, y: 5000, z: 0 };
  pages.get("wand").act(boss, "shopHere", {});
  assert.ok(npcs.has("Portkey_School-shop"));
  assert.strictEqual(npcs.get("Portkey_School-shop").m, "GerboldOllivander");
  assert.ok(last(alice, "pkschool:spots").spots.some((s) => s.id === "shop" && s.label.includes("Ollivanders")));
});

test("ยังไม่มีไม้: เข้าพิธีคัดสรรไม่ได้", () => {
  assert.match(gates.get("Portkey_School")(alice), /ต้องมีไม้กายสิทธิ์/);
});

test("ซื้อไม้: เงินไม่พอ = ซื้อไม่ได้ · พอ = ได้ไม้ในกระเป๋า · ซื้ออันที่สองไม่ได้", () => {
  alice.position = { x: 5100, y: 5000, z: 0 };
  fromClient("pkschool:use", alice, { id: "shop" });
  const v = last(alice, "pkschool:open");
  assert.strictEqual(v.mode, "wand");
  assert.ok(v.wands.length >= 1);
  const w = S.cfg.wands[0];
  fromClient("pkschool:buy", alice, { id: w.id });
  assert.match(last(alice, "pkschool:msg").msg, /เกลเลียนไม่พอ/);
  gal.set(alice.id, 10);
  fromClient("pkschool:buy", alice, { id: w.id });
  assert.match(last(alice, "pkschool:msg").msg, /ได้ ไม้โอ๊ก/);
  assert.strictEqual(gal.get(alice.id), 10 - w.price);
  fromClient("pkschool:buy", alice, { id: S.cfg.wands[1].id });
  assert.match(last(alice, "pkschool:msg").msg, /มีได้อันเดียว/);
  const items = virtuals.get("school").list(alice);
  assert.strictEqual(items.length, 1);
  assert.match(items[0].desc, /ให้คนอื่นหรือทิ้งไม่ได้/);
  assert.strictEqual(gates.get("Portkey_School")(alice), "", "มีไม้แล้วเข้าพิธีคัดสรรได้");
  assert.match(sources.school.wandOf(alice), /ไม้โอ๊ก แกนขนหางยูนิคอร์น 11 นิ้ว/);
});

test("แก้ไม้ในร้านแล้ว ไม้ที่ซื้อไปไม่เปลี่ยน · แอดมินเอาไม้คืนได้", () => {
  const w = S.cfg.wands[0];
  pages.get("wand").act(boss, "saveWand", { id: w.id, wood: "สน", core: "ขนนกฟีนิกซ์", len: 12, flex: "", price: 5, cur: "s" });
  assert.match(registered.api.wandOf(alice), /ไม้โอ๊ก/);
  pages.get("wand").act(boss, "takeWand", { key: "c101" });
  assert.strictEqual(registered.api.wandOf(alice), "");
});

test("โหมดไม้เลือกเจ้าของ: สุ่มให้ จ่ายราคาเดียว", () => {
  pages.get("wand").act(boss, "saveRule", { mode: "random", randomPrice: 3, randomCur: "g", needForSorting: true, needForEnroll: true });
  fromClient("pkschool:use", alice, { id: "shop" });
  assert.strictEqual(last(alice, "pkschool:open").rule, "random");
  const before = gal.get(alice.id);
  fromClient("pkschool:buy", alice, {});
  assert.match(last(alice, "pkschool:msg").msg, /ไม้เลือกคุณแล้ว/);
  assert.strictEqual(gal.get(alice.id), before - 3);
});

test("ต้องมีไม้ก่อนลงทะเบียน (เปิดตั้งค่า): คนไม่มีไม้ลงไม่ได้", () => {
  const bob = mkPlayer(2, "Bob", 202, { x: 1000, y: 2000, z: 50 });
  players = [boss, alice, bob];
  fromClient("pkschool:use", bob, { id: pt.id });
  assert.match(last(bob, "pkschool:open").needWand, /ต้องมีไม้/);
  fromClient("pkschool:enroll", bob, { subject: "วิชาคาถา" });
  assert.match(last(bob, "pkschool:msg").msg, /ต้องมีไม้กายสิทธิ์ก่อน/);
});

test("/checkschool บอกชั้นปี วิชา ไม้ และการเชื่อมต่อ", () => {
  chat.length = 0;
  fire("chatCommand", alice, "/checkschool", "checkschool");
  const t = chat.map(([, x]) => x).join("\n");
  assert.match(t, /Portkey_School v1\.0\.0/);
  assert.match(t, /Year 3/);
  assert.match(t, /ไม้กายสิทธิ์: ไม้/);
  chat.length = 0;
  fire("chatCommand", boss, "/checkschool", "checkschool");
  assert.match(chat.map(([, x]) => x).join("\n"), /\[แอดมิน\] จุดลงทะเบียน 1 จุด/);
});

test("หน้าแอดมินมีข้อมูลครบ และบันทึกลงไฟล์ (ไม่มี player id ในกุญแจ)", () => {
  const st = pages.get("school").state(boss);
  assert.ok(st.points.length === 1 && st.students.some((x) => x.key === "c101"));
  const ws = pages.get("wand").state(boss);
  assert.ok(ws.owners.some((o) => o.key === "c101") && ws.lib.length === 1);
  S.flushAll();
  const saved = JSON.parse(fs.readFileSync(path.join(DATA, "students.json"), "utf8"));
  assert.ok(Object.keys(saved).every((k) => /^c\d+$/.test(k)));
  const cfgFile = JSON.parse(fs.readFileSync(path.join(DATA, "config.json"), "utf8"));
  assert.strictEqual(cfgFile.points.length, 1);
});

test("ปิด resource: เก็บ NPC และเอาเงื่อนไขหอพักออก", () => {
  fire("resourceStop", "Portkey_School");
  assert.ok(!npcs.size);
  assert.ok(!gates.has("Portkey_School"));
  assert.ok(!pages.size);
});

test("version ตรงกันทุกไฟล์", () => {
  const root = path.join(__dirname, "..");
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version, S.VERSION);
  for (const f of ["client/main.js", "ui/panel.html", "ui/admin-school.js", "ui/admin-wand.js"]) assert.ok(fs.readFileSync(path.join(root, f), "utf8").includes(`v${S.VERSION}`), f);
  assert.match(fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8"), new RegExp(`## v${S.VERSION}`));
});

function hookBookAgain() { fire("resourceStart", "Portkey_Book"); flush(); }
assert.deepStrictEqual(errors, []);
console.info(`\n${pass} tests passed`);
