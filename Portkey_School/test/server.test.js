// เทสจำลองเซิร์ฟ: node test/server.test.js (ไม่ต้องเข้าเกม)
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pkschool-"));
process.env.PKSCHOOL_DATA_DIR = DATA;
fs.writeFileSync(path.join(DATA, "before-economy.json"), JSON.stringify({ status: "undone", before: {} }));   // เทสชุดนี้ใช้ราคาตั้งต้นเดิม · การตั้งราคาเองเทสแยกใน economy.test.js

// ---- ตัวจับเวลา: เก็บไว้ แล้วสั่งรันเอง ----
let timers = [], tid = 0;
global.setTimeout = (fn, ms) => { timers.push({ id: ++tid, fn, ms: ms || 0 }); return tid; };
global.clearTimeout = (id) => { timers = timers.filter((t) => t.id !== id); };
global.setInterval = () => 1; global.clearInterval = () => {};
/** รันเฉพาะตัวจับเวลาที่สั้นกว่า max มิลลิวินาที (ไม่ใส่ = ทั้งหมด) */
const flush = (max = Infinity) => { for (let i = 0; i < 10; i++) { const run = timers.filter((t) => t.ms <= max); if (!run.length) return; timers = timers.filter((t) => t.ms > max); run.forEach((t) => t.fn()); } };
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
  // หน้าตาตัวละคร: setLook เปลี่ยนทั้งก้อน แล้วเกมแจ้ง playerAppearanceChanged
  p.look = { format: "arcanemp-look", version: 6, gender: "male", presets: { hairStyle: "H1" }, gear: ["GA_x"], house: "Slytherin", wandStyle: "GAME_BASE" };
  p.sets = 0; p.transmog = ""; p.badRows = [];
  p.getLook = () => p.look; p.getTransmog = () => p.transmog;
  p.setLook = (look, cb) => { p.sets++; const l = { ...look }; if (p.badRows.includes(l.wandStyle)) delete l.wandStyle; p.look = Object.freeze(l); fire("playerAppearanceChanged", p, p.look, p.sets); cb(null, { revision: p.sets }); };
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
const catalog = {}, held = new Map(), menus = new Map(), hooks = [];
const holds = (p) => { if (!held.has(p.id)) held.set(p.id, {}); return held.get(p.id); };
const changedBag = (p) => hooks.forEach((f) => f(p));
const bagApi = { ensureCategory: () => true, items: () => Object.entries(catalog).map(([id, d]) => ({ id, ...d })), count: (p, id) => holds(p)[id] || 0, onChange: (f) => hooks.push(f),
  registerItem: (id, d) => { if (!/^[a-z0-9_]{2,40}$/.test(id) || d.label.length > 40 || d.desc.length > 200) return false; catalog[id] = d; return true; },
  canAdd: (p, id, n) => (p.full ? { ok: false, msg: "กระเป๋าเต็ม" } : (holds(p)[id] || 0) + n > catalog[id].maxStack ? { ok: false, msg: "เต็มสแตค" } : { ok: true }),
  give: (p, id, n) => { holds(p)[id] = (holds(p)[id] || 0) + n; changedBag(p); return { ok: true }; },
  registerItemMenu: (id, m) => menus.set(id, m), unregisterItemMenu: (id) => menus.delete(id),
  item: (id) => catalog[id] || null, currency: () => "ซิกเกิ้ล", galleonName: () => "เกลเลียน", money: (p) => money.get(p.id) || 0, galleon: (p) => gal.get(p.id) || 0,
  takeMoney: (p, n) => { if ((money.get(p.id) || 0) < n) return false; money.set(p.id, money.get(p.id) - n); return true; },
  addGalleon: (p, n) => { const v = (gal.get(p.id) || 0) + n; if (v < 0) return false; gal.set(p.id, v); return true; },
  take: (p, id, n) => { if ((holds(p)[id] || 0) < n) return false; holds(p)[id] -= n; changedBag(p); return true; },
  refreshBag() {}, images: () => [{ path: "img/items/wand.png", name: "wand" }],
  registerVirtualItems: (id, prov) => { virtuals.set(id, prov); return true; }, unregisterVirtualItems: (id) => virtuals.delete(id) };
// Portkey_Dormitory
const gates = new Map();
const houses = new Map();
const dormApi = { houseOf: (p) => (houses.has(p.id) ? houses.get(p.id) : "Gryffindor"), addGate: (n, fn) => gates.set(n, fn), removeGate: (n) => gates.delete(n) };
// Portkey_studenid (ชั้นปีผูกกับกุญแจ c<เลขตัวละคร>)
const years = new Map();
const sidApi = { yearOfKey: (k) => years.get(k) || 1, setYearKey: (k, y) => { years.set(k, y); return true; } };
// Portkey_Book
let finished = null; const sources = {};
const bookApi = { setSource: (n, s) => { sources[n] = s; } };
// Portkey_Skills (ประตูกันร่ายเวท)
const castGates = new Map(); let castRefresh = 0;
const skillsApi = { setCastGate: (r, fn) => { castGates.set(r, fn); return true; }, removeCastGate: (r) => castGates.delete(r), refresh: () => { castRefresh++; } };
const blocked = (p) => { for (const fn of castGates.values()) { const r = fn(p); if (r) return r; } return ""; };
// Portkey_Shop 1.3.0 (ร้านระบบ "ร้านไม้กายสิทธิ์" อยู่ที่นี่)
const shopList = [];
const shopApi = { shops: () => shopList.map((x) => ({ ...x })), inRange: (p, id) => { const sh = shopList.find((x) => x.id === id); return !!sh && Math.hypot(p.position.x - sh.x, p.position.y - sh.y) <= 400; } };
const registered = {};
const fxApi = { M: { appear: "wwise:ui_reward_Play" }, regs: [], soundSlots(res, list) { this.regs.push([res, list]); return this.M; } };
global.Exports = { register: (n, v) => { registered[n] = v; }, get: (res) => ({ "sixski-admin": sixski, Portkey_Bag: bagApi, Portkey_Dormitory: dormApi, Portkey_studenid: sidApi, Portkey_Book: bookApi, Portkey_Skills: skillsApi, Portkey_Shop: shopApi, Portkey_Effects: fxApi })[res] || null };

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
  assert.ok(!gates.has("Portkey_School"), "v1.3.0 ไม่บังคับมีไม้ก่อนคัดสรรแล้ว (คัดบ้านก่อนซื้อไม้)");
  assert.strictEqual(typeof castGates.get("Portkey_School"), "function");
  assert.ok(sources.school && typeof sources.school.subjectsOf === "function" && typeof sources.school.wandOf === "function");
  assert.deepStrictEqual(sources.school.subjects(), S.cfg.subjects);
  assert.ok(registered.api && typeof registered.api.yearOf === "function");
  assert.strictEqual(S.cfg.wandRule.mode, "random", "v1.4.0 เปิดแบบไม้เลือกเจ้าของเสมอ");
  assert.strictEqual(typeof registered.api.openWandShop, "function");
});

test("ไม่มีสิทธิ์: ทำอะไรในหน้าแอดมินไม่ได้", () => {
  assert.strictEqual(pages.get("school").state(alice), null);
  assert.ok(pages.get("school").act(alice, "setOpen", { on: true }).error);
  assert.ok(pages.get("wand").act(alice, "saveRule", {}).error);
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

test("v1.5.0 แอดมินแก้ปีเอง: คำขอที่ค้างถูกยกเลิก · คำขอที่ปีไม่ตรงแล้วอนุมัติไม่ได้", () => {
  const ask = (key, from) => { S.pending[key] = { name: "Alice", from, to: from + 1, house: "Gryffindor", at: 1 }; };
  const now = years.get("c101");
  ask("c101", now); ask("c999", 1);
  assert.strictEqual(S.api.cancelPending(["c101", "nope", "toString"]), 1);
  assert.ok(!S.pending.c101 && S.pending.c999);
  delete S.pending.c999;
  ask("c101", now - 1);
  assert.match(pages.get("school").act(boss, "approve", { key: "c101", ok: true }).error, /ถูกยกเลิก/);
  assert.strictEqual(years.get("c101"), now, "ปีไม่เปลี่ยน");
  assert.ok(!S.pending.c101);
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
const wand = (t, d) => pages.get("wand").act(boss, t, d);
const msgOf = (p) => last(p, "pkschool:msg").msg;
const useShop = (p) => { p.position = { x: 5100, y: 5000, z: 0 }; return registered.api.openWandShop(p, "w1"); };
test("ร้านไม้ยังไม่ได้ตั้ง: ยังไม่ล็อกร่ายเวท (ไม่งั้นไม่มีใครร่ายได้)", () => {
  assert.strictEqual(blocked(alice), "");
});
test("v1.4.0 ร้านไม้อยู่ในเมนูร้านค้า: School ไม่สร้าง NPC/ป้าย F เอง · ยังไม่มีร้านไม้ = กด E ไม่ได้", () => {
  assert.ok(!npcs.has("Portkey_School-shop"));
  assert.ok(!last(alice, "pkschool:spots").spots.some((s) => s.id === "shop"));
  assert.match(registered.api.openWandShop(alice, "w1"), /ไม่ใช่ร้านไม้/);
  shopList.push({ id: "w1", name: "Ollivanders", kind: "wand", x: 5000, y: 5000 }, { id: "x1", name: "ร้านป้าแมว", kind: "", x: 0, y: 0 });
  const n = castRefresh; S.watchShops();
  assert.ok(castRefresh > n, "มีร้านไม้แล้ว สั่ง Skills ใช้ล็อกใหม่ทันที");
  assert.match(registered.api.openWandShop(alice, "x1"), /ไม่ใช่ร้านไม้/);
  alice.position = { x: 0, y: 0, z: 0 };
  assert.match(registered.api.openWandShop(alice, "w1"), /ไกล/);
  fromClient("pkschool:use", alice, { id: "shop" });
  assert.match(msgOf(alice), /กด E ที่ NPC/);
  assert.strictEqual(pages.get("wand").state(boss).shops[0], "Ollivanders");
});

test("ตั้งร้านแล้ว ยังไม่มีไม้ = ร่ายเวทไม่ได้ · มักเกิ้ลบอกให้ไปคัดบ้าน · ปิดตัวเลือกแล้วไม่ล็อก", () => {
  assert.match(blocked(alice), /ยังไม่มีไม้กายสิทธิ์/);
  houses.set(alice.id, ""); assert.match(blocked(alice), /มักเกิ้ล/); houses.delete(alice.id);
  const n = castRefresh;
  wand("saveRule", { lockCast: false });
  assert.strictEqual(blocked(alice), "");
  assert.ok(castRefresh > n, "บันทึกกติกาแล้วสั่ง Skills ใช้ใหม่ทันที");
  wand("saveRule", { lockCast: true });
  wand("saveRule", { mode: "buy", cur: "g" });
  assert.strictEqual(S.cfg.wandRule.mode, "random", "v1.8.0 ไม่มีแบบเลือกไม้เองแล้ว");
});

// ---- ร้านไม้แบบใหม่ ----
const ROW1 = "T000_M00_H000_M00", ROW2 = "T004_M01_H011_M01", ITEM2 = "wandskin_t004_m01_h011_m01";   // ITEM2 = สกินแบบรวมที่ขายก่อน v1.8.0
const T4 = { kind: "style", key: "stalk", code: "T004_M01", price: 7 }, H11 = { kind: "handle", key: "celestial", code: "H011_M01", price: 5 };
const IT4 = "wandskin_t004_m01", IH11 = "wandskin_h011_m01";
const TRY2 = { style: "stalk", styleColor: "T004_M01", handle: "celestial", handleColor: "H011_M01" };
const useItem = (p, id) => menus.get("pkschool_wandskin").run(p, id, "wear");
const buy = (p, d) => { S.rateSeen.clear(); fromClient("pkschool:buy", p, d); for (let i = 0; i < 3; i++) flush(1000); return msgOf(p); };
const skinShop = (p) => { useShop(p); fromClient("pkschool:skins", p, {}); return last(p, "pkschool:open"); };

test("ยังไม่มีไม้: ซื้อทรงหรือด้ามไม่ได้ ลองถือไม่ได้", () => {
  assert.strictEqual(useShop(alice), "");
  gal.set(alice.id, 50);
  assert.match(buy(alice, T4), /ต้องมีไม้กายสิทธิ์ก่อน/);
  fromClient("pkschool:try", alice, TRY2);
  assert.strictEqual(last(alice, "pkschool:tried").ok, false);
  assert.deepStrictEqual([gal.get(alice.id), alice.sets], [50, 0]);
});

test("หน้าร้าน: ไม้ครบ 8 ทรง 24 สี และด้าม 14 ตระกูล 42 แบบ รหัสไม่ซ้ำ · บอกชิ้นที่ใส่อยู่", () => {
  Object.assign(S.students.c101, { wand: { id: "", wood: "ฮอลลี", core: "ขนนกฟีนิกซ์", len: 11.25, flex: "ยืดหยุ่น", image: "", style: ROW1, at: 1 }, skin: "" });
  alice.look = { ...alice.look, wandStyle: ROW1 };
  const v = skinShop(alice);
  assert.strictEqual(v.mode, "wand");
  const codes = (l) => new Set(l.flatMap((x) => x.colors.map((c) => c.code)));
  assert.deepStrictEqual([v.styles.length, codes(v.styles).size, v.handles.length, codes(v.handles).size], [8, 24, 14, 42]);
  assert.deepStrictEqual([v.owned, v.worn, v.wornStyle.key, v.wornHandle.key], [[], { t: "T000_M00", h: "H000_M00" }, "notched", "shell"]);
  assert.strictEqual(blocked(alice), "", "มีไม้แล้วร่ายเวทได้");
  assert.match(virtuals.get("school").list(alice)[0].desc, /ให้คนอื่นหรือทิ้งไม่ได้/);
});

test("v1.4.3 รูปช่องไม้ในกระเป๋าตั้งที่ไอเท็ม pkschool_wand", () => {
  const it = catalog.pkschool_wand;
  assert.ok(it, "สร้างไอเท็มให้เอง");
  assert.strictEqual(it.label, "ไม้กายสิทธิ์"); assert.strictEqual(it.category, "wandskin"); assert.ok(it.noGive && it.noDrop);
  let v = virtuals.get("school").list(alice)[0];
  assert.deepStrictEqual([v.icon, v.image], ["🪄", ""], "ยังไม่ตั้งรูป = 🪄");
  catalog.pkschool_wand = { ...it, icon: "✨", image: "img/items/mywand.png" }; // แอดมินแก้ในเมนูกระเป๋า
  v = virtuals.get("school").list(alice)[0];
  assert.deepStrictEqual([v.icon, v.image], ["✨", "img/items/mywand.png"], "ช่องไม้ใช้รูปจากไอเท็ม");
  fire("resourceStart", "Portkey_Bag"); flush();
  assert.strictEqual(catalog.pkschool_wand.image, "img/items/mywand.png", "restart ไม่ทับรูปที่แอดมินแก้");
  assert.strictEqual(catalog.pkschool_wand.icon, "✨");
  // แอดมินแจกไอเท็มนี้ = ลบออก ไม่นับว่ามีไม้
  alice.sent.length = 0;
  bagApi.give(alice, "pkschool_wand", 1);
  assert.strictEqual(bagApi.count(alice, "pkschool_wand"), 0, "ลบออกเอง");
  assert.match(msgOf(alice), /ใช้ตั้งรูปเท่านั้น/);
  catalog.pkschool_wand = it;
});

test("ซื้อแยกชิ้น: จ่ายเฉพาะชิ้นที่ซื้อ ได้ไอเทมของชิ้นนั้น · เงินไม่พอ/ราคาเปลี่ยน/กระเป๋าเต็ม/ซื้อซ้ำ ไม่เสียเงิน", () => {
  wand("savePart", { kind: "handles", key: "celestial", name: "Celestial", price: 5, on: true, colors: S.cfg.wandHandles.find((h) => h.key === "celestial").colors });
  gal.set(alice.id, 3); assert.match(buy(alice, T4), /เกลเลียนไม่พอ/);
  gal.set(alice.id, 43);
  assert.match(buy(alice, { ...T4, price: 1 }), /ราคาเพิ่งเปลี่ยน/);
  assert.match(buy(alice, { ...T4, kind: "handle" }), /ไม่มีขายแล้ว/);
  assert.match(buy(alice, { ...T4, kind: "constructor" }), /ไม่มีขายแล้ว/);
  alice.full = true; assert.match(buy(alice, T4), /กระเป๋าเต็ม/); alice.full = false;
  assert.strictEqual(gal.get(alice.id), 43);
  assert.match(buy(alice, T4), /ได้ Stalk Dark Brown แล้ว/);
  assert.strictEqual(gal.get(alice.id), 36, "จ่ายแค่ทรง 7");
  assert.match(buy(alice, H11), /ได้ ด้าม Celestial Blue แล้ว/);
  assert.strictEqual(gal.get(alice.id), 31, "จ่ายแค่ด้าม 5");
  assert.deepStrictEqual([holds(alice)[IT4], holds(alice)[IH11], holds(alice)[ITEM2]], [1, 1, undefined]);
  assert.deepStrictEqual([catalog[IT4].label, catalog[IH11].label], ["ทรงไม้ Stalk Dark Brown", "ด้ามไม้ Celestial Blue"]);
  assert.strictEqual(alice.look.wandStyle, ROW1, "ซื้อแล้วไม้ในมือยังไม่เปลี่ยน");
  assert.deepStrictEqual(last(alice, "pkschool:open").owned, ["T004_M01", "H011_M01"]);
  assert.match(buy(alice, T4), /อยู่แล้ว/);
  assert.strictEqual(gal.get(alice.id), 31);
});

test("ใส่ทรงและด้ามพร้อมกัน: เปลี่ยนทีละชิ้น อีกชิ้นยังอยู่ · ถอดหรือให้คนอื่นหายเฉพาะชิ้นนั้น", () => {
  const menu = (id) => menus.get("pkschool_wandskin").list(alice, id)[0].name, now = () => alice.look.wandStyle;
  assert.match(menu(IT4), /ใส่ทรงไม้/); assert.match(menu(IH11), /ใส่ด้ามไม้/);
  useItem(alice, IH11); assert.strictEqual(now(), "T000_M00_H011_M01", "ด้ามใหม่ ทรงเดิม");
  useItem(alice, IT4); assert.strictEqual(now(), ROW2);
  assert.match(menu(IH11), /ถอดด้ามไม้/);
  assert.match(S.wandCheckLines(alice).join("\n"), /ใส่ Stalk Dark Brown \+ ด้าม Celestial Blue/);
  useItem(alice, IH11); assert.strictEqual(now(), "T004_M01_H000_M00", "ถอดด้าม ทรงยังอยู่");
  useItem(alice, IH11);
  holds(alice)[IT4] = 0; changedBag(alice);
  assert.strictEqual(now(), "T000_M00_H011_M01", "ให้ทรงคนอื่น ด้ามยังอยู่");
  assert.match(msgOf(alice), /Stalk Dark Brown ไม่อยู่ในกระเป๋าแล้ว/);
  holds(alice)[IT4] = 1; useItem(alice, IT4);
  assert.deepStrictEqual([alice.look.house, alice.look.presets.hairStyle, alice.look.gear[0]], ["Slytherin", "H1", "GA_x"], "หน้าตาส่วนอื่นอยู่ครบ");
  // สกินแบบรวมเดิม: ใส่แล้วแทนทั้งอัน · ใส่ด้ามใหม่ทับได้
  holds(alice).wandskin_t001_m00_h001_m00 = 1; useItem(alice, "wandskin_t001_m00_h001_m00");
  assert.strictEqual(now(), "T001_M00_H001_M00");
  useItem(alice, IH11); assert.strictEqual(now(), "T001_M00_H011_M01");
  virtuals.get("school").run(alice, "wand", "bare");
  assert.strictEqual(now(), ROW1); assert.deepStrictEqual([S.students.c101.skin, S.students.c101.skinT, S.students.c101.skinH], ["", "", ""]);
  delete holds(alice).wandskin_t001_m00_h001_m00;
});

test("ประกอบไม้: ไม้เริ่มต้นไม่มีด้าม + ด้ามใหม่ · ไม้จากม็อด + ด้าม = ใช้ทรงเริ่มต้น", () => {
  assert.strictEqual(S.composeRow({ wand: { style: "T001_M01" }, skinH: "H006_M01" }), "T001_M01_H006_M01");
  assert.strictEqual(S.composeRow({ wand: { style: "T001_M01" }, skinT: "T003_M00" }), "T003_M00");
  assert.strictEqual(S.composeRow({ wand: { style: "LeyArcana_Rosa" }, skinH: "H006_M01" }), "T001_M01_H006_M01");
  assert.strictEqual(S.composeRow({ wand: { style: "LeyArcana_Rosa" } }), "LeyArcana_Rosa");
  assert.strictEqual(S.composeRow({ wand: { style: "" }, skinT: "T003_M00" }), "T003_M00");
});

test("ชิ้นที่เกมไม่รู้จัก: ลองให้ก่อน ไม่ตัดเงิน และไม้ในมือกลับแบบเดิม", () => {
  S.wear.clear();
  alice.badRows = ["T001_M00_H000_M00"];
  assert.match(buy(alice, { kind: "style", key: "classic", code: "T001_M00", price: 7 }), /ยังไม่ได้ตัดเงิน/);
  assert.strictEqual(gal.get(alice.id), 31);
  assert.ok(!holds(alice).wandskin_t001_m00);
  assert.strictEqual(alice.look.wandStyle, ROW1);
  alice.badRows = []; S.wear.clear();
});

test("ได้เงินตอนเปิดร้านอยู่: หน้าร้านได้ยอดใหม่ทันที · ยอดเท่าเดิมหรือปิดร้านแล้วไม่ส่งซ้ำ", () => {
  const n = () => alice.sent.filter(([e]) => e === "pkschool:open").length;
  gal.set(alice.id, 500); let c = n(); changedBag(alice);
  assert.strictEqual(n(), c + 1); assert.strictEqual(last(alice, "pkschool:open").balance, 500);
  changedBag(alice); assert.strictEqual(n(), c + 1);
  fromClient("pkschool:close", alice, {}); gal.set(alice.id, 31); changedBag(alice); assert.strictEqual(n(), c + 1);
  skinShop(alice); catalog[ITEM2] = { label: "สกินไม้ เดิม", desc: "", category: catalog[IT4].category, maxStack: 1 }; holds(alice)[ITEM2] = 1;   // ขายไปก่อน v1.8.0 กระเป๋าจำไอเทมไว้แล้ว
});

test("คลิกขวาใส่/ถอดสกินได้ทุกที่ ใช้แล้วไม่หาย", () => {
  fromClient("pkschool:close", alice, {});
  alice.position = { x: 90000, y: 0, z: 0 };
  assert.match(menus.get("pkschool_wandskin").list(alice, ITEM2)[0].name, /ใส่สกิน/);
  assert.deepStrictEqual(menus.get("pkschool_wandskin").list(alice, "bread"), []);
  useItem(alice, ITEM2);
  assert.strictEqual(alice.look.wandStyle, ROW2);
  assert.strictEqual(holds(alice)[ITEM2], 1);
  assert.match(menus.get("pkschool_wandskin").list(alice, ITEM2)[0].name, /ถอดสกิน/);
  useItem(alice, ITEM2);
  assert.strictEqual(alice.look.wandStyle, ROW1);
  useItem(alice, ITEM2);
  virtuals.get("school").run(alice, "wand", "bare");
  assert.strictEqual(alice.look.wandStyle, ROW1);
  // ซื้อจากไกลร้านไม่ได้
  assert.match(buy(alice, T4), /ต้องอยู่ที่ร้าน/);
});

test("ให้สกินคนอื่นตอนใส่อยู่ = ไม้กลับแบบเดิม", () => {
  S.wear.clear();
  useItem(alice, ITEM2);
  assert.strictEqual(alice.look.wandStyle, ROW2);
  delete holds(alice)[ITEM2]; changedBag(alice);
  assert.strictEqual(alice.look.wandStyle, ROW1);
  assert.match(msgOf(alice), /ไม่อยู่ในกระเป๋าแล้ว/);
  assert.strictEqual(S.students.c101.skin, "");
});

test("ไปเปลี่ยนด้ามในเมนูของเกม = เซิร์ฟคืนไม้ของร้าน · แปลงร่างอยู่ไม่ยุ่ง", () => {
  S.wear.clear();
  alice.look = { ...alice.look, wandStyle: "GAME_MENU" };
  fire("playerWandChanged", alice); flush(5000);
  assert.strictEqual(alice.look.wandStyle, ROW1);
  alice.transmog = "Goblin"; alice.look = { ...alice.look, wandStyle: "GAME_MENU" };
  const n = alice.sets;
  fire("playerAppearanceChanged", alice, alice.look, 1); flush(5000);
  assert.strictEqual(alice.sets, n);
  alice.transmog = "";
  fire("playerAppearanceChanged", alice, alice.look, 1); flush(5000);
  assert.strictEqual(alice.look.wandStyle, ROW1);
});

test("รหัสที่เกมไม่รู้จัก: ลองไม่เกิน 3 ครั้งแล้วหยุด ไม่วน", () => {
  S.wear.clear();
  alice.badRows = [ROW2]; holds(alice)[ITEM2] = 1;
  const n = alice.sets;
  useItem(alice, ITEM2);
  assert.match(msgOf(alice), /ไม่รู้จักรหัส T004/);
  for (let i = 0; i < 20; i++) flush(5000);
  assert.ok(alice.sets - n <= 3, `setLook ${alice.sets - n} ครั้ง`);
  assert.match(S.wandCheckLines(alice).join("\n"), /ยังไม่ตรง · เกมไม่รู้จักรหัส/);
  alice.badRows = [];
  useItem(alice, ITEM2);
  assert.strictEqual(alice.look.wandStyle, ROW1);
});

test("resource อื่นเปลี่ยนไม้สู้กัน: มีเพดานต่อนาที ไม่วนไม่จบ", () => {
  S.wear.clear();
  const n = alice.sets;
  for (let i = 0; i < 30; i++) { alice.look = { ...alice.look, wandStyle: "OTHER" }; fire("playerAppearanceChanged", alice, alice.look, 1); flush(5000); }
  assert.ok(alice.sets - n <= 8);
  S.wear.clear(); timers = [];
});

test("เข้าเกมใหม่: ใส่ไม้ที่ควรถือกลับให้ (player id ใหม่ ตัวละครเดิม)", () => {
  const again = mkPlayer(77, "Alice", 101, { x: 0, y: 0, z: 0 });
  players = [boss, again];
  holds(again)[ITEM2] = 1; S.students.c101.skin = ROW2;
  fire("hmp:character:loaded", { player: again, character: { id: 101, name: "Alice" } });
  flush(30000);
  assert.strictEqual(again.look.wandStyle, ROW2);
  fire("playerDisconnect", again); active.delete(77);
  S.students.c101.skin = ""; players = [boss, alice]; timers = [];
});

test("คนที่มีไม้อยู่ก่อนอัปเดต: ไม้เดิมอยู่ครบ ถอดสกินแล้วกลับเป็นหน้าตาเดิม", () => {
  const old = mkPlayer(5, "Old", 505, { x: 0, y: 0, z: 0 });
  S.students.c505 = { name: "Old", year: 1, enrolled: {}, wand: { id: "w1", wood: "โอ๊ก", core: "ขนหางยูนิคอร์น", len: 11, flex: "", image: "", at: 1 } };
  fire("playerAppearanceChanged", old, old.look, 1); flush(5000);
  assert.strictEqual(old.sets, 0, "ยังไม่ใส่สกิน ไม่ยุ่งกับไม้");
  holds(old)[ITEM2] = 1; useItem(old, ITEM2);
  assert.strictEqual(old.look.wandStyle, ROW2);
  useItem(old, ITEM2);
  assert.strictEqual(old.look.wandStyle, "GAME_BASE");
  assert.match(registered.api.wandOf(old), /ไม้โอ๊ก/);
});

test("ยังไม่มีไม้: ได้สกินมาก็ใส่ไม่ได้", () => {
  const no = mkPlayer(6, "No", 606, { x: 0, y: 0, z: 0 });
  holds(no)[ITEM2] = 1; useItem(no, ITEM2);
  assert.match(msgOf(no), /ต้องมีไม้กายสิทธิ์ก่อน/);
  assert.strictEqual(no.sets, 0);
});

test("ลองถือ: เปลี่ยนชั่วคราว ลองแค่ด้ามได้ กลับร้านหรือปิดร้านแล้วคืนไม้เดิม ไม่เสียเงิน", () => {
  const t = mkPlayer(7, "Try", 707, { x: 5000, y: 5000, z: 0 }), tried = () => last(t, "pkschool:tried").ok;
  S.students.c707 = { name: "Try", year: 1, enrolled: {}, wand: { wood: "ยู", core: "x", len: 11, flex: "", style: "T001_M01" }, skin: "" };
  t.look = { ...t.look, wandStyle: "T001_M01" }; gal.set(7, 7);
  fromClient("pkschool:try", t, TRY2); assert.strictEqual(tried(), false, "ยังไม่ได้เปิดร้าน");
  skinShop(t);
  fromClient("pkschool:try", t, { handle: "celestial", handleColor: "H011_M01" });
  assert.deepStrictEqual([tried(), t.look.wandStyle], [true, "T001_M01_H011_M01"], "ด้ามใหม่กับทรงที่ใส่อยู่");
  fromClient("pkschool:try", t, TRY2); assert.strictEqual(t.look.wandStyle, ROW2);
  fromClient("pkschool:untry", t, {}); assert.strictEqual(t.look.wandStyle, "T001_M01");
  fromClient("pkschool:try", t, { style: "stalk", styleColor: "ปลอม", handle: "celestial", handleColor: "H011_M01" }); assert.strictEqual(tried(), false);
  // กดเปลี่ยนสีรัวๆ ไม่ติดเพดานกันวน และปิดร้านแล้วคืนไม้ทันที
  S.rateSeen.clear();
  for (let i = 0; i < 12; i++) fromClient("pkschool:try", t, { style: "stalk", styleColor: `T004_M0${i % 3}` });
  assert.strictEqual(tried(), true);
  fromClient("pkschool:close", t, {});
  assert.strictEqual(t.look.wandStyle, "T001_M01");
  assert.strictEqual(gal.get(7), 7);
  // ลองทั้งคู่ แล้วซื้อแค่ด้าม
  skinShop(t); fromClient("pkschool:try", t, TRY2); buy(t, H11); fromClient("pkschool:close", t, {});
  assert.deepStrictEqual([gal.get(7), holds(t)[IH11], holds(t)[IT4], t.look.wandStyle], [2, 1, undefined, "T001_M01"]);
});

test("ปุ่มใช้ราคาที่แนะนำ: ครบ 22 แบบ แบบที่เพิ่มเองไม่แตะ · ต้องใช้ซิกเกิ้ลก่อน", () => {
  const keep = JSON.stringify([S.cfg.wandStyles, S.cfg.wandHandles]);
  assert.match(wand("suggestPrices", {}).error, /ซิกเกิ้ล/);
  wand("saveRule", { cur: "s" });
  wand("savePart", { kind: "styles", name: "ของฉัน", price: 77, on: true, colors: [{ code: "MYWAND", name: "x", hex: "#112233" }] });
  assert.match(wand("suggestPrices", {}), /22 แบบ/);
  const pr = (l, k) => l.find((x) => x.key === k).price;
  assert.deepStrictEqual([pr(S.cfg.wandStyles, "classic"), pr(S.cfg.wandStyles, "spiral"), pr(S.cfg.wandHandles, "shell"), pr(S.cfg.wandHandles, "regal")], [500, 1500, 500, 2500]);
  assert.strictEqual(S.cfg.wandStyles.find((x) => x.name === "ของฉัน").price, 77);
  assert.ok([...S.cfg.wandStyles, ...S.cfg.wandHandles].every((x) => x.price >= 77), "ไม่มีแบบไหนตกหล่น");
  assert.ok(pages.get("wand").act(alice, "suggestPrices", {}).error, "ผู้เล่นทั่วไปกดไม่ได้");
  [S.cfg.wandStyles, S.cfg.wandHandles] = JSON.parse(keep); wand("saveRule", { cur: "g" });
});

test("เปลี่ยนไม้ถัดๆ กันก่อนเกมตอบ: จบที่แบบล่าสุด", () => {
  const f = mkPlayer(8, "Fast", 808, { x: 0, y: 0, z: 0 }), real = f.setLook, waits = [];
  S.students.c808 = { name: "Fast", year: 1, enrolled: {}, wand: { wood: "ยู", core: "x", len: 11, flex: "", style: ROW1 }, skin: "" };
  holds(f)[ITEM2] = 1; holds(f)["wandskin_t001_m00_h001_m00"] = 1;
  f.setLook = (l, cb) => waits.push(() => real(l, cb));
  useItem(f, ITEM2); useItem(f, "wandskin_t001_m00_h001_m00");
  for (let i = 0; i < 6; i++) { while (waits.length) waits.shift()(); flush(5000); }
  assert.strictEqual(f.look.wandStyle, "T001_M00_H001_M00");
});

test("แอดมิน: แก้ชื่อ รหัส ราคา ปิดขาย แจกสกิน และลองถือ", () => {
  assert.ok(wand("savePart", { kind: "styles", key: "stalk", name: "Stalk", price: 1, on: true, colors: [{ code: "T 5" }] }).error);
  wand("savePart", { kind: "styles", key: "stalk", name: "ก้านไม้", price: 9, on: false, colors: S.cfg.wandStyles.find((h) => h.key === "stalk").colors });
  assert.match(catalog[ITEM2].label, /ก้านไม้/, "ชื่อสกินที่ขายไปแล้วเปลี่ยนตาม");
  assert.ok(!S.wandView(alice).styles.some((x) => x.key === "stalk"));
  const bob = mkPlayer(12, "Bobby", 1212, { x: 0, y: 0, z: 0 }); players = [boss, alice, bob];
  assert.match(wand("giveSkin", { key: "c1212", style: "T004_M01", handle: "H011_M01" }), /ให้ .* \+ ด้าม Celestial Blue/);
  assert.deepStrictEqual([holds(bob)[IT4], holds(bob)[IH11]], [1, 1], "แจกเป็นทรง 1 ชิ้น + ด้าม 1 ชิ้น");
  assert.match(wand("giveSkin", { key: "c1212", handle: "H006_M01" }), /ให้ ด้าม Regal Blue/, "แจกแค่ด้ามได้");
  assert.ok(wand("giveSkin", { key: "c1212", style: "T004_M01", handle: "H011_M01" }).error, "มีครบแล้ว");
  assert.ok(wand("giveSkin", { key: "c9999", style: "T004_M01", handle: "H011_M01" }).error);
  chat.length = 0;
  fire("chatCommand", boss, "/trywand T002_M00_H006_M01", "trywand", ["T002_M00_H006_M01"]);
  assert.strictEqual(boss.look.wandStyle, "T002_M00_H006_M01");
  flush(60000);
  assert.strictEqual(boss.look.wandStyle, "GAME_BASE", "ครบเวลาคืนไม้เดิม");
  fire("chatCommand", bob, "/trywand T002_M00_H006_M01", "trywand", []);
  assert.strictEqual(bob.look.wandStyle, "GAME_BASE", "ผู้เล่นทั่วไปใช้ไม่ได้");
  fromClient("pkschool:wandids", bob, { ids: ["X"] });
  assert.strictEqual(pages.get("wand").state(boss).ids.length, 0);
  fromClient("pkschool:wandids", boss, { ids: ["B", "A", "A", "<x>"] });
  assert.deepStrictEqual(pages.get("wand").state(boss).ids, ["A", "B"]);
  players = [boss, alice];
});

test("แอดมินล้างผล: ไม้หาย ร่ายเวทไม่ได้อีก สกินในกระเป๋ายังอยู่", () => {
  const n = castRefresh;
  assert.match(wand("takeWand", { key: "c101" }), /ล้างผล/);
  assert.strictEqual(registered.api.wandOf(alice), "");
  assert.match(blocked(alice), /ยังไม่มีไม้กายสิทธิ์/);
  assert.ok(castRefresh > n);
  assert.strictEqual(holds(alice)[ITEM2], 1);
});

// ---- ไม้เลือกเจ้าของ (v1.3.0) ----
const openShop = (p) => { useShop(p); return last(p, "pkschool:open"); };
const answerAll = (p) => { fromClient("pkschool:quizStart", p, {}); const q = last(p, "pkschool:quiz"); fromClient("pkschool:quizDone", p, { answers: q.questions.map(() => 0) }); return q; };

test("v1.13.0 📍 จุดเล่นเสียง 1 จุด ลงทะเบียนกับ Portkey_Effects · ส่งไปกับหน้าไม้เลือกเจ้าของ", () => {
  flush();
  const r = fxApi.regs.at(-1); assert.ok(r, "registered"); assert.strictEqual(r[0], "Portkey_School"); assert.strictEqual(r[1].map((x) => x.k).join(), "appear");
  assert.match(r[1][0].def, /^\/Portkey_School\/ui\/snd\/appear\.mp3$/);
  wand("saveRule", { mode: "random", payBy: "money", cur: "g", price: 7 }); const v = openShop(alice);
  assert.strictEqual(v.mode, "quiz", JSON.stringify(v).slice(0, 200)); assert.deepStrictEqual(v.snds, { appear: "wwise:ui_reward_Play" });
});
test("ไม้เลือกเจ้าของ: เปิดร้านเห็นหน้าแนะนำ ราคา และจำนวนข้อ (ค่าตั้งต้น 7 เกลเลียน 5 ข้อจาก 20)", () => {
  wand("saveRule", { mode: "random", payBy: "money", cur: "g", price: 7 });
  assert.strictEqual(S.cfg.wandQuiz.questions.length, 20);
  gal.set(alice.id, 3);
  const v = openShop(alice);
  assert.deepStrictEqual([v.mode, v.page, v.draw, v.canPay, v.result], ["quiz", "intro", 5, false, null]);
  assert.match(v.price, /7 เกลเลียน/);
});

test("เงินไม่พอ: เริ่มแบบทดสอบไม่ได้ · พอแล้วได้คำถาม 5 ข้อ ไม่มีนิสัยหลุดไปหน้าเกม", () => {
  fromClient("pkschool:quizStart", alice, {});
  assert.match(msgOf(alice), /เตรียมเงินให้พอก่อน/);
  gal.set(alice.id, 10); changedBag(alice);
  assert.strictEqual(last(alice, "pkschool:open").canPay, true, "ได้เงินแล้วหน้าร้านอัปเดตเอง");
  fromClient("pkschool:quizStart", alice, {});
  const q = last(alice, "pkschool:quiz");
  assert.strictEqual(q.questions.length, 5);
  assert.ok(q.questions.every((x) => typeof x.q === "string" && x.opts.length >= 2 && x.opts.every((o) => typeof o === "string")));
  assert.ok(!JSON.stringify(q).includes('"k"'));
});

test("ออกกลางคันเริ่มใหม่ได้ · ตอบเกินหรือคำตอบเพี้ยน = ไม่นับ", () => {
  fromClient("pkschool:quizQuit", alice, {});
  fromClient("pkschool:quizDone", alice, { answers: [0, 0, 0, 0, 0] });
  assert.match(msgOf(alice), /หมดเวลา/);
  fromClient("pkschool:quizStart", alice, {});
  fromClient("pkschool:quizDone", alice, { answers: [0, 1] });
  assert.ok(!S.students.c101.wandResult, "ตอบไม่ครบไม่ได้ผล");
});

test("ตอบครบ: ได้ผลไม้ (ชนิดไม้ แกน ความยาว ความยืดหยุ่น) ยังไม่ตัดเงิน · ทำซ้ำไม่ได้", () => {
  answerAll(alice);
  const r = S.students.c101.wandResult;
  assert.ok(r && r.wood && r.core && r.len >= 9 && r.len <= 14.5 && r.flex);
  assert.strictEqual(gal.get(alice.id), 10);
  const v = last(alice, "pkschool:open");
  assert.strictEqual(v.page, "reveal");
  assert.strictEqual(v.result.wood, r.wood);
  fromClient("pkschool:quizStart", alice, {});
  assert.match(msgOf(alice), /ไม้เลือกคุณไปแล้ว/);
  assert.strictEqual(openShop(alice).page, "reveal", "ปิดร้านแล้วเปิดใหม่ ผลยังอยู่");
});

test("รับไม้: จ่าย 7 ได้ไม้ทรง Classic สีเทาอมน้ำตาล หน้าปิดเอง ร่ายเวทได้ทันที", () => {
  const r = S.students.c101.wandResult, n = castRefresh;
  fromClient("pkschool:claim", alice, {});
  assert.match(last(alice, "pkschool:done").msg, new RegExp(r.wood));
  assert.strictEqual(gal.get(alice.id), 3);
  assert.strictEqual(S.students.c101.wand.style, "T001_M01", "v1.4.2 ไม้เริ่มต้น Classic สีดำ");
  assert.ok(!S.students.c101.wandResult);
  assert.strictEqual(blocked(alice), "");
  assert.ok(castRefresh > n);
  assert.strictEqual(openShop(alice).page, "has");
  fromClient("pkschool:claim", alice, {});
  assert.match(msgOf(alice), /เลือกเธอไปแล้ว/);
  assert.strictEqual(gal.get(alice.id), 3, "กดซ้ำไม่เสียเงิน");
});

test("มีไม้แล้ว: ปุ่มดูสกินไม้ เปิดหน้าร้านทรงไม้และด้าม", () => {
  fromClient("pkschool:skins", alice, {});
  assert.strictEqual(last(alice, "pkschool:open").mode, "wand");
});

test("ยังไม่คัดบ้าน (มักเกิ้ล): เห็นข้อความให้ไปห้องโถงใหญ่ ทำแบบทดสอบไม่ได้ ร่ายเวทไม่ได้", () => {
  const m = mkPlayer(3, "Muggle", 303); houses.set(3, ""); players = [boss, alice, m];
  const v = openShop(m);
  assert.strictEqual(v.page, "muggle");
  assert.match(v.msg, /ห้องโถงใหญ่/);
  fromClient("pkschool:quizStart", m, {});
  assert.match(msgOf(m), /ยังไม่ได้คัดสรรบ้าน/);
  assert.match(blocked(m), /มักเกิ้ล/);
  houses.delete(3);
  assert.strictEqual(openShop(m).page, "intro", "คัดบ้านแล้วเข้าร้านได้");
  players = [boss, alice];
});

test("จ่ายเป็นไอเท็ม: ของไม่พอรับไม้ไม่ได้ (ผลยังอยู่) · พอแล้วหักไอเท็มตามจำนวน", () => {
  catalog.owl_feather = { label: "ขนนกฮูก", maxStack: 99 };
  assert.match(wand("saveRule", { payBy: "item", item: "owl_feather", itemQty: 2 }), /ขนนกฮูก × 2/);
  const c = mkPlayer(4, "Cat", 404); players = [boss, alice, c];
  holds(c).owl_feather = 2;
  openShop(c); answerAll(c);
  holds(c).owl_feather = 1;   // ทำแบบทดสอบเสร็จแล้วของหายไป (เช่น ให้คนอื่น)
  fromClient("pkschool:claim", c, {});
  assert.match(msgOf(c), /เตรียมเงินให้พอก่อน/);
  assert.ok(S.students.c404.wandResult && !S.students.c404.wand);
  holds(c).owl_feather = 3;
  fromClient("pkschool:claim", c, {});
  assert.ok(S.students.c404.wand);
  assert.strictEqual(holds(c).owl_feather, 1);
  wand("saveRule", { payBy: "money" });
  players = [boss, alice];
});

test("แอดมินแก้คลังคำถาม: เพิ่ม แก้ ลบ คืนค่า · ตัวเลือกต้องผูกนิสัย", () => {
  assert.ok(wand("saveQuestion", { q: "ชอบสีอะไร", opts: [{ t: "แดง", k: "B" }] }).error);
  assert.ok(wand("saveQuestion", { q: "ชอบสีอะไร", opts: [{ t: "แดง", k: "B" }, { t: "ฟ้า", k: "?" }] }).error);
  assert.match(wand("saveQuestion", { q: "ชอบสีอะไร", opts: [{ t: "แดง", k: "B" }, { t: "ฟ้า", k: "W" }] }), /คลังมี 21 ข้อ/);
  const id = S.cfg.wandQuiz.questions[20].id;
  wand("saveQuestion", { id, q: "ชอบสีไหน", opts: [{ t: "แดง", k: "B" }, { t: "ฟ้า", k: "W" }] });
  assert.strictEqual(S.cfg.wandQuiz.questions.length, 21);
  assert.strictEqual(S.cfg.wandQuiz.questions[20].q, "ชอบสีไหน");
  wand("delQuestion", { id });
  assert.strictEqual(S.cfg.wandQuiz.questions.length, 20);
  wand("saveRule", { draw: 3 });
  assert.strictEqual(S.cfg.wandQuiz.draw, 3);
  S.cfg.wandQuiz.questions.length = 1; wand("resetQuestions", {});
  assert.strictEqual(S.cfg.wandQuiz.questions.length, 20);
  wand("saveRule", { draw: 5 });
});

test("v1.4.2 ไม้เริ่มต้นเปลี่ยนเป็น T001_M01: คนที่ได้ T001_M02 (ไม่ใส่สกิน) เปลี่ยนให้ครั้งเดียว", () => {
  const st = S.students.c101, keep = { style: st.wand.style, skin: st.skin };
  st.wand.style = "T001_M02"; st.skin = "";
  S.students.zz = { name: "skinned", wand: { style: "T001_M02" }, skin: "T004_M00" };
  delete S.cfg.startLook;
  assert.strictEqual(S.fixStartLook(), 1);
  assert.strictEqual(st.wand.style, "T001_M01");
  assert.strictEqual(S.students.zz.wand.style, "T001_M02", "ใส่สกินอยู่ = ไม่แตะ");
  st.wand.style = "T001_M02";
  assert.strictEqual(S.fixStartLook(), 0, "ทำครั้งเดียว");
  delete S.students.zz; st.wand.style = keep.style; st.skin = keep.skin;
});

test("รหัสไม้นับจาก 0 ตามเกม · ไฟล์ตั้งค่าเก่า (นับจาก 1) เลื่อนให้เองครั้งเดียว", () => {
  assert.strictEqual(S.cfg.wandStyles[0].colors[0].code, "T000_M00");
  assert.strictEqual(S.cfg.wandHandles[13].colors[2].code, "H013_M02");
  assert.strictEqual(S.START_LOOK, "T001_M01");
  const keep = JSON.stringify({ s: S.cfg.wandStyles, h: S.cfg.wandHandles, b: S.cfg.codeBase });
  const st = S.students.c101, old = st.wand.style;
  delete S.cfg.codeBase;
  for (const x of [...S.cfg.wandStyles, ...S.cfg.wandHandles]) for (const c of x.colors) c.code = c.code.replace(/^([TH])(\d{3})_M(\d{2})$/, (m, a, b, d) => `${a}${String(+b + 1).padStart(3, "0")}_M${String(+d + 1).padStart(2, "0")}`);
  st.wand.style = "T002_M03_H001_M01";
  assert.strictEqual(S.fixCodeBase(), true);
  assert.strictEqual(S.cfg.wandStyles[0].colors[0].code, "T000_M00");
  assert.strictEqual(st.wand.style, "T001_M02_H000_M00");
  assert.strictEqual(S.fixCodeBase(), false, "ทำครั้งเดียว");
  st.wand.style = old;
  const k = JSON.parse(keep); S.cfg.wandStyles = k.s; S.cfg.wandHandles = k.h;
});

test("/checkwand บอกไม้ในมือว่าตรงไหม", () => {
  S.wear.clear(); fire("playerAppearanceChanged", alice, alice.look, 1); flush(5000);
  chat.length = 0;
  fire("chatCommand", alice, "/checkwand", "checkwand");
  const t = chat.map(([, x]) => x).join("\n");
  assert.match(t, new RegExp(`v${S.VERSION.replace(/\./g, "\\.")}`)); assert.match(t, /✅ ตรงกัน/); assert.match(t, /Classic Black/); assert.match(t, /ร่ายเวท: ✅ ได้/);
  assert.ok(!last(alice, "pkschool:askids"));
  // v1.4.1 NPC ที่ยืนอยู่จริงในร้านไม้
  const w1 = shopList.find((x) => x.id === "w1");
  if (w1) {
    Object.assign(w1, { npc: "GerboldOllivander", npcNow: "GerboldOllivander" }); chat.length = 0;
    fire("chatCommand", alice, "/checkwand", "checkwand"); assert.match(chat.map(([, x]) => x).join("\n"), /NPC ร้าน Ollivanders: GerboldOllivander ✅/);
    w1.npcNow = "T3TownspersonMale3"; chat.length = 0;
    fire("chatCommand", alice, "/checkwand", "checkwand"); assert.match(chat.map(([, x]) => x).join("\n"), /T3TownspersonMale3 ⚠️ \(สร้าง GerboldOllivander ไม่ได้/);
    delete w1.npc; delete w1.npcNow;
  }
  fire("chatCommand", boss, "/checkwand", "checkwand");
  assert.ok(last(boss, "pkschool:askids"));
});

test("v1.2.0 /wandprobe: แอดมินถามเกมทุกหมวด เจอรหัสไม้จากม็อด แล้วลองถือได้", () => {
  chat.length = 0;
  fire("chatCommand", alice, "/wandprobe", "wandprobe");
  assert.ok(!last(alice, "pkschool:probe"), "ผู้เล่นทั่วไปใช้ไม่ได้");
  assert.match(chat.map(([, x]) => x).join("\n"), /สำหรับแอดมิน/);
  fire("chatCommand", boss, "/wandprobe", "wandprobe");
  assert.ok(last(boss, "pkschool:probe"));
  chat.length = 0;
  fromClient("pkschool:probe", alice, { cats: [{ name: "WandStyle", ids: ["Bad_01"] }] });
  assert.ok(!chat.length, "ผู้เล่นทั่วไปส่งผลมาเองไม่ได้");
  fromClient("pkschool:probe", boss, { methods: ["ready", "collections", "bad name!"], cats: [
    { name: "WandStyle", ids: ["H000_M00", "H013_M02", "T003_M01", "LeyArcana_Rosa", "LeyArcana_Rosa", "<x>"] },
    { name: "Outfit", ids: ["O_1"] }, { name: "Empty", ids: [] }, "junk"] });
  const t = chat.map(([, x]) => x).join("\n");
  assert.match(t, /เจอ 2 หมวด/); assert.match(t, /WandStyle 4 · Outfit 1/); assert.match(t, /ready, collections/); assert.doesNotMatch(t, /bad name/);
  assert.match(t, /รหัสไม้ที่ไม่ใช่ของเกมเดิม 1 ตัว เช่น LeyArcana_Rosa/);
  const ids = pages.get("wand").state(boss).ids;
  assert.ok(ids.includes("LeyArcana_Rosa") && !ids.includes("O_1"), "รหัสไม้ไปอยู่ในหน้า รหัสในเกม · หมวดอื่นไม่ปน");
  chat.length = 0;
  fromClient("pkschool:probe", boss, { cats: [{ name: "WandStyle", ids: ["H000_M00", "T003_M01_H007_M02"] }] });
  assert.match(chat.map(([, x]) => x).join("\n"), /ไม่เจอรหัสไม้ใหม่จากม็อด/);
  fire("chatCommand", boss, "/trywand LeyArcana_Rosa", "trywand", ["LeyArcana_Rosa"]);
  assert.strictEqual(boss.look.wandStyle, "LeyArcana_Rosa", "รหัสจากม็อดใช้ตัวเล็กตามที่เกมส่งมา");
  flush(60000);
  fire("chatCommand", boss, "/trywand t003_m01_h007_m02", "trywand", ["t003_m01_h007_m02"]);
  assert.strictEqual(boss.look.wandStyle, "T003_M01_H007_M02", "รหัสที่เกมไม่ได้ส่งมายังเป็นตัวใหญ่เหมือนเดิม");
  flush(60000);
});

test("package.json ประกาศ api ให้ resource อื่นเรียกได้ (เซิร์ฟไม่ยอมให้ต่อถ้าไม่ประกาศ)", () => {
  for (const r of ["Portkey_School", "Portkey_studenid", "Portkey_Book"]) {
    const pk = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", r, "package.json"), "utf8"));
    assert.deepStrictEqual(pk.mafiahub.exports, ["api"], r);
  }
});

test("ต้องมีไม้ก่อนลงทะเบียน (เปิดตั้งค่า): คนไม่มีไม้ลงไม่ได้", () => {
  wand("saveRule", { needForEnroll: true });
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
  assert.match(t, new RegExp(`Portkey_School v${S.VERSION.replace(/\./g, "\\.")}`));
  assert.match(t, /Year 3/);
  assert.match(t, /ไม้กายสิทธิ์: ไม้/);
  chat.length = 0;
  fire("chatCommand", boss, "/checkschool", "checkschool");
  assert.match(chat.map(([, x]) => x).join("\n"), /\[แอดมิน\] จุดลงทะเบียน 1 จุด/);
});

test("หน้าแอดมินมีข้อมูลครบ และบันทึกลงไฟล์ (ไม่มี player id ในกุญแจ)", () => {
  const st = pages.get("school").state(boss);
  const W = { who: { sid: "", acc: "", key: "c101" } }, sw = pages.get("school").state(boss, W).who;
  assert.ok(st.points.length === 1 && !st.students && !st.who && sw.key === "c101" && sw.enrolled[1].length);
  assert.strictEqual(pages.get("school").state(boss, { who: { gone: true } }).who.gone, true); assert.strictEqual(pages.get("school").state(boss, { who: { key: "c999999" } }).who.key, "");
  const ws = pages.get("wand").state(boss);
  assert.ok(!ws.owners && pages.get("wand").state(boss, W).who.got === true && ws.styles.length === 8 && ws.handles.length === 14);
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
  assert.ok(!castGates.has("Portkey_School"), "ปิดแล้วปลดล็อกร่ายเวท");
  assert.ok(!pages.size);
  assert.ok(!menus.size);
  const n = alice.sets; alice.look = { ...alice.look, wandStyle: "Z" }; fire("playerWandChanged", alice); changedBag(alice); flush();
  assert.strictEqual(alice.sets, n, "ปิดแล้วไม่ยุ่งกับไม้อีก");
});

test("version ตรงกันทุกไฟล์", () => {
  const root = path.join(__dirname, "..");
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version, S.VERSION);
  for (const f of ["client/main.js", "ui/panel.html", "ui/wand-shop.html", "ui/prompt.html", "ui/admin-page.css", "ui/admin-school.js", "ui/admin-wand.js", "ui/wand-quiz.html"]) assert.ok(fs.readFileSync(path.join(root, f), "utf8").includes(`v${S.VERSION}`), f);
  assert.match(fs.readFileSync(path.join(root, "CHANGELOG.md"), "utf8"), new RegExp(`## v${S.VERSION}`));
});

function hookBookAgain() { fire("resourceStart", "Portkey_Book"); flush(); }
assert.deepStrictEqual(errors, []);
console.info(`\n${pass} tests passed`);
