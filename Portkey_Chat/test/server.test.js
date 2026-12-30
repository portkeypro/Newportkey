// เทสจำลองเซิร์ฟ: node test/server.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pkchat-"));
const OLD = path.join(DATA, "old");
process.env.PKCHAT_DATA_DIR = DATA; process.env.PKCHAT_OLD_DIR = OLD;
fs.writeFileSync(path.join(DATA, "players.json"), JSON.stringify({ c42: { mode: "me", range: 2 } }));
fs.writeFileSync(path.join(DATA, "config.json"), JSON.stringify({ near: 1.5, mid: 10, far: 20, seconds: 6, height: 0 }));   // ไฟล์จาก v1.1.0

let now = 1e12; Date.now = () => now;
let timers = [];
global.setTimeout = (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; };
global.clearTimeout = (t) => { timers = timers.filter((x) => x !== t); };
const ticks = new Set(); const dotTicks = () => [...ticks].filter((f) => f.name === "tickDots").length; global.setInterval = (fn) => { ticks.add(fn); return fn; }; global.clearInterval = (fn) => ticks.delete(fn);
const run = () => { const t = timers; timers = []; t.forEach((x) => x.fn()); };
const errors = []; console.log = () => {}; console.warn = () => {}; console.error = (...a) => errors.push(a.join(" "));

const handlers = new Map(), client = new Map();
global.Events = { on: (n, f) => { if (!handlers.has(n)) handlers.set(n, []); handlers.get(n).push(f); }, onClient: (n, f) => client.set(n, f) };
const fire = (n, ...a) => (handlers.get(n) || []).forEach((f) => f(...a));
let online = []; global.PlayerManager = { getAll: () => online };
const told = []; global.Chat = { sendToPlayer: (p, t) => told.push([p.id, t]) };
const active = new Map(); global.Imports = { get: () => ({ characters: { active: (p) => active.get(p.id) || null } }) };
let labels = [], labelFail = false;
global.TextLabel = { create: (x, y, z, text, o) => { if (labelFail) throw new TypeError("bad option"); const l = { x, y, z, text, o, dead: false, setText(t) { this.text = t; }, update(u) { Object.assign(this.o, u); }, destroy() { this.dead = true; } }; labels.push(l); return l; } };
const pages = new Map(), perms = [];
const admin = { registerPerms: (r, l) => perms.push(...l), registerPage: (d) => { pages.set(d.id, d); return true; }, unregisterPage: (i) => pages.delete(i), rankOf: (p) => (p.admin ? { name: "Head" } : null), can: (p, k) => !!p.admin && k === "Portkey_Chat.manage", log() {}, refreshPage() {} };
global.Exports = { register() {}, get: (r) => (r === "sixski-admin" ? admin : null) };
const mk = (id, name, x, extra = {}) => ({ id, nickname: name, position: { x, y: 0, z: 0 }, virtualWorld: 0, location: () => ({ x, y: 0, z: 0, areaId: "hogsmeade" }), sent: [], emit(e, d) { this.sent.push([e, JSON.parse(d)]); }, ...extra });
const lines = (p) => p.sent.filter((s) => s[0] === "pkchat:line").map((s) => s[1]);
const clear = () => { online.forEach((p) => { p.sent = []; }); labels = []; told.length = 0; now += 20000; };
const say = (p, d) => client.get("pkchat:say")(p, JSON.stringify(d));

const S = require("../server/main.js");
let pass = 0; const test = (n, f) => { clear(); f(); pass++; process.stdout.write(`ok - ${n}\n`); };
const A = mk(1, "Ada", 0, { admin: true }), B = mk(2, "Bob", 140), C = mk(3, "Cat", 900), D = mk(4, "Dan", 1900), E = mk(5, "Eve", 5000), W = mk(6, "World", 10, { virtualWorld: 7 });
online = [A, B, C, D, E, W];

test("เปิด: ลงหน้าแอดมิน + ส่งค่าให้ผู้เล่น (พูด · 10 ม.)", () => {
  run(); assert.ok(pages.has("chat")); assert.strictEqual(perms[0][0], "manage");
  assert.deepStrictEqual(A.sent.find((s) => s[0] === "pkchat:config")[1], { mode: "say", range: 1, staff: true, ranges: [1.5, 10, 20], pos: { x: 20, y: 42 }, version: "1.7.0" });
});
const LOG = path.join(DATA, "log"), logs = () => { try { return fs.readdirSync(LOG).sort(); } catch { return []; } }, rows = (d) => fs.readFileSync(path.join(LOG, `${d}.txt`), "utf8").split("\n").slice(0, -1).map((l) => l.split("\t"));
test("ประวัติแชท: เก็บทุกแบบพร้อมชื่อ ระยะ คนได้ยิน · รวมเขียนทีเดียว · วันตามเวลาไทย · เก็บ 7 วัน", () => {
  run(); fs.rmSync(LOG, { recursive: true, force: true }); now = Date.UTC(2026, 11, 28, 16, 59, 50); active.set(1, { id: 42 });
  say(A, { mode: "say", text: "สวัสดี\tทุกคน", range: 1 }); now += 1000; say(A, { mode: "me", text: "โบกมือ", range: 0 }); assert.deepStrictEqual(logs(), [], "ยังไม่เขียนทันที");
  now += 9500; say(B, { mode: "ooc", text: "ข้ามวัน", range: 2 }); say(E, { mode: "do", text: "", range: 1 }); run();
  assert.deepStrictEqual(logs(), ["2026-12-28.txt", "2026-12-29.txt"]); const a = rows("2026-12-28"); assert.strictEqual(a.length, 2);
  assert.deepStrictEqual(a[0], [String(now - 10500), "c42", a[0][2], "Ada", "say", "10", "2", "สวัสดี ทุกคน"]); assert.deepStrictEqual(a[1].slice(3), ["Ada", "me", "1.5", "1", "โบกมือ"]); assert.deepStrictEqual(rows("2026-12-29").map((r) => r.slice(3)), [["Bob", "ooc", "20", "3", "ข้ามวัน"]]);
  fs.writeFileSync(path.join(LOG, "2026-12-01.txt"), "x"); fs.writeFileSync(path.join(LOG, "note.txt"), "x"); now += 6 * 86400e3; say(A, { mode: "say", text: "ใหม่", range: 1 }); run(); assert.deepStrictEqual(logs(), ["2026-12-29.txt", "2027-01-04.txt", "note.txt"], "ลบเฉพาะไฟล์แชทที่เกิน 7 วัน");
  now += 86400e3; say(A, { mode: "say", text: "อีกวัน", range: 1 }); run(); assert.deepStrictEqual(logs(), ["2027-01-04.txt", "2027-01-05.txt", "note.txt"]); active.delete(1);
});
test("คำสั่งที่พิมพ์: จดพร้อมบ้าน · /me ไม่จดซ้ำเป็นคำสั่ง · ไม่มีตัวละครผูกบัญชี · พิมพ์รัวไม่ทำให้ไฟล์โต", () => {
  run(); fs.rmSync(LOG, { recursive: true, force: true }); active.set(1, { id: 42 }); const get = global.Exports.get; global.Exports.get = (n) => (n === "Portkey_Dormitory" ? { houseOf: (p) => (p === A ? "Ravenclaw" : "") } : get(n));
  fire("chatCommand", A, "/PotionCheck a\tb", "PotionCheck", ["a"]); fire("chatCommand", A, "/me โบกมือ", "me"); now += 5000; fire("chatCommand", A, "/me", "me"); B.accountId = "acc-b"; fire("chatCommand", B, "/farmcheck", "farmcheck"); run();
  const r = rows(logs()[0].slice(0, 10)); assert.deepStrictEqual(r.map((x) => [x[1], ...x.slice(3)]), [["c42|Ravenclaw", "Ada", "cmd", "", "", "/potioncheck a b"], ["c42|Ravenclaw", "Ada", "me", "20", "3", "โบกมือ"], ["acc-b", "Bob", "cmd", "", "", "/farmcheck"]]);
  now += 20000; for (let i = 0; i < 50; i++) fire("chatCommand", B, "/x", "x"); run(); assert.strictEqual(rows(logs()[0].slice(0, 10)).length, 23); now += 10001; fire("chatCommand", B, "/x", "x"); run(); assert.strictEqual(rows(logs()[0].slice(0, 10)).length, 24);
  global.Exports.get = get; delete B.accountId; active.delete(1); fs.rmSync(LOG, { recursive: true, force: true });
});
test("v1.7.0 คำสั่ง: ไม่มียศใช้ได้แค่ดาร์กโหมด · มียศได้ทุกตัว · sixski-admin ปิดอยู่ · ได้/เสียยศ ปุ่มก๊อบตามทันที", () => {
  const cmd = (p, text) => { p.sent = []; told.length = 0; client.get("pkchat:cmd")(p, JSON.stringify({ text })); return [p.sent.filter((s) => s[0] === "pkchat:run").map((s) => s[1].text)[0], (told[0] || [])[1]]; };
  assert.deepStrictEqual(cmd(A, "/potioncheck a"), ["/potioncheck a", undefined]); for (const c of ["/ondark", "/OffDark"]) assert.deepStrictEqual(cmd(B, c), [c, undefined]);
  for (const c of ["/potioncheck", "/ondarkx", "/human", "/ondark/x"]) assert.deepStrictEqual(cmd(B, c), [undefined, "คำสั่งนี้สำหรับแอดมิน"], c);
  for (const c of ["", "ondark", "/", null, {}]) assert.deepStrictEqual(cmd(A, c), [undefined, undefined]); client.get("pkchat:cmd")(null, "{}"); client.get("pkchat:cmd")(A, "พัง");
  const get = global.Exports.get; global.Exports.get = () => { throw new Error("stopped"); }; assert.match(cmd(A, "/potioncheck")[1], /ระบบยศยังไม่พร้อม/); assert.deepStrictEqual(cmd(B, "/ondark"), ["/ondark", undefined]); global.Exports.get = get;
  const staff = (p) => p.sent.filter((s) => s[0] === "pkchat:config").map((s) => s[1].staff); client.get("pkchat:hello")(B); clear(); ticks.forEach((f) => f()); assert.deepStrictEqual(staff(B), []);
  B.admin = true; ticks.forEach((f) => f()); ticks.forEach((f) => f()); assert.deepStrictEqual(staff(B), [true]); B.admin = false; ticks.forEach((f) => f()); assert.deepStrictEqual(staff(B), [true, false]);
});
test("เขียนประวัติไม่ได้: แชทยังใช้ได้ และลองเขียนใหม่ครั้งถัดไป", () => {
  fs.rmSync(LOG, { recursive: true, force: true }); fs.writeFileSync(LOG, "ขวาง"); say(A, { mode: "say", text: "หนึ่ง", range: 1 }); run(); assert.strictEqual(lines(B).length, 1);
  fs.unlinkSync(LOG); now += 5000; say(A, { mode: "say", text: "สอง", range: 1 }); run(); const [d] = logs(); assert.deepStrictEqual(rows(d.slice(0, 10)).map((r) => r[7]), ["หนึ่ง", "สอง"]);
});
test("แต่ละระยะ: คนในระยะเท่านั้นที่เห็น ทั้งแชทและบนหัว · คนละโลกไม่เห็น", () => {
  for (const [range, who] of [[0, [A, B]], [1, [A, B, C]], [2, [A, B, C, D]]]) {
    clear(); say(A, { mode: "me", text: "โบกมือ", range });
    assert.deepStrictEqual(online.filter((p) => lines(p).length), who);
    assert.deepStrictEqual(labels[0].o.showTo, who);
  }
  assert.deepStrictEqual(lines(B)[0], { mode: "me", name: "", text: "โบกมือ" });
});
test("คนละแผนที่ พิกัดเดียวกัน = ไม่เห็น", () => {
  const X = mk(9, "X", 0, { location: () => ({ x: 0, y: 0, z: 0, areaId: "dungeon" }) }); online.push(X);
  say(A, { mode: "say", text: "hi", range: 2 }); online.pop();
  assert.strictEqual(lines(X).length, 0);
});
test("บนหัว: me เหลือง do แดง ไม่มี / · พูดไม่มีคำนำ · ฟอนต์ไทย · ติดตัว", () => {
  const got = {};
  for (const mode of ["say", "me", "do", "ooc"]) { clear(); say(A, { mode, text: "สวัสดี", range: 1 }); got[mode] = labels[0]; }
  assert.strictEqual(got.say.text, "สวัสดี"); assert.strictEqual(got.me.text, "ME  สวัสดี"); assert.strictEqual(got.ooc.text, "OOC  สวัสดี");
  assert.strictEqual(got.me.o.color, "#FFDD55"); assert.strictEqual(got.do.o.color, "#FF8A80");
  assert.strictEqual(got.me.o.font, "PortkeyChat"); assert.strictEqual(got.me.o.attachTo, A);
  assert.ok(!("markup" in got.me.o));
});
test("พิมพ์ใหม่แทนอันเก่า · ครบเวลาแล้วหาย · ออกเกมแล้วหาย", () => {
  say(A, { mode: "say", text: "1", range: 1 }); now += 2000; say(A, { mode: "say", text: "2", range: 1 });
  assert.ok(labels[0].dead && !labels[1].dead);
  run(); assert.ok(labels[1].dead); assert.strictEqual(S.labels.size, 0);
  now += 2000; say(A, { mode: "say", text: "3", range: 1 }); fire("playerDisconnect", A);
  assert.ok(labels[2].dead);
});
test("ข้อความยาวอยู่นานขึ้นไม่เกิน 15 วินาที · ป้ายไม่เกิน 1024 ไบต์", () => {
  timers = []; say(A, { mode: "me", text: "ก".repeat(900), range: 1 });
  assert.strictEqual([...lines(A)[0].text].length, 250);
  assert.ok(timers.some((t) => t.ms === 15000));
  assert.ok(Buffer.byteLength(labels[0].text) <= 1024);
});
test("ตัดบรรทัดไทย: ไม่เกินความกว้าง ไม่ตัดกลางสระ/วรรณยุกต์ ข้อความครบ", () => {
  const t = "ลมหนาวพัดผ่านหน้าร้านป้าแมวที่ฮอกส์มี้ดจนใบไม้ปลิวว่อนไปทั่วลานหินเก่าแก่กลางหมู่บ้าน";
  const w = S.wrap(t);
  assert.ok(w.includes("\n"));
  for (const l of w.split("\n")) { assert.ok(S.widthOf(l) <= 34, l); assert.ok(!/^[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(l), l); }
  assert.strictEqual(w.replace(/\n/g, ""), t);
});
test("กันส่งรัว: 2 ข้อความติดกันส่งอันแรกอันเดียว · เกิน 6 ใน 10 วินาทีโดนหยุด", () => {
  say(A, { mode: "say", text: "1", range: 1 }); say(A, { mode: "say", text: "2", range: 1 });
  assert.strictEqual(lines(A).length, 1); assert.match(told[0][1], /เร็วไป/);
  clear(); for (let i = 0; i < 9; i++) { now += 800; say(A, { mode: "say", text: `${i}`, range: 1 }); }
  assert.strictEqual(lines(A).length, 6);
});
test("ข้อมูลแปลกจากผู้เล่นไม่ทำให้พัง", () => {
  for (const raw of [null, "", "{", "[]", "5", JSON.stringify({ mode: "admin", range: 99, text: "ok\u202e\nx" })]) client.get("pkchat:say")(A, raw);
  assert.strictEqual(lines(A).length, 1); assert.deepStrictEqual([lines(A)[0].mode, lines(A)[0].text], ["say", "ok x"]);
});
test("แชทของเกม (ทางสำรอง): ข้อความธรรมดา + /me · /me เปล่าบอกวิธีใช้", () => {
  fire("chatMessage", A, "hello"); assert.strictEqual(lines(A)[0].text, "hello"); assert.strictEqual(lines(E).length, 0);
  now += 2000; fire("chatCommand", A, "/ME wave hand", "ME", ["wave", "hand"]);
  assert.deepStrictEqual(lines(A)[1], { mode: "me", name: "", text: "wave hand" });
  now += 2000; fire("chatCommand", A, "/do", "do", []); assert.strictEqual(lines(A).length, 2); assert.match(told[0][1], /\/do/);
  fire("chatCommand", A, "/checkhud", "checkhud", []); assert.strictEqual(lines(A).length, 2);
});
test("v1.2.0 ความสูง/ขนาด: ไฟล์เก่าได้ค่าใหม่ · ปรับแล้วข้อความถัดไปใช้ทันที · จุดความสูงเดียวกัน · นอกช่วงไม่รับ", () => {
  assert.deepStrictEqual({ ...S.config }, S.DEFAULTS); assert.deepStrictEqual([S.config.height, S.config.size], [-20, 22]);
  const act = pages.get("chat").act;
  say(A, { mode: "me", text: "hello", range: 1 }); assert.deepStrictEqual([labels[0].o.offset.z, labels[0].o.fontSize], [-20, 22]);
  act(A, "save", { height: -35, size: 30 }); now += 2000;
  client.get("pkchat:typing")(A, JSON.stringify({ on: true })); assert.deepStrictEqual([labels[1].o.offset.z, labels[1].o.fontSize], [-35, 32]);
  say(A, { mode: "me", text: "hello", range: 1 }); assert.deepStrictEqual([labels[2].o.offset.z, labels[2].o.fontSize], [-35, 30]);
  for (const bad of [{ size: 11 }, { size: 41 }, { size: "" }, { height: -61 }]) assert.ok(act(A, "save", bad).error);
  assert.deepStrictEqual([S.config.height, S.config.size], [-35, 30]);
  run(); const file = require.resolve("../server/main.js"), old = require.cache[file], keep = new Map([...handlers].map(([k, v]) => [k, [...v]])), kc = new Map(client), page = pages.get("chat");
  delete require.cache[file]; const again = require(file); assert.deepStrictEqual([again.config.height, again.config.size], [-35, 30], "เปิดเซิร์ฟใหม่ค่าที่ตั้งไม่หาย");
  require.cache[file] = old; handlers.clear(); keep.forEach((v, k) => handlers.set(k, v)); client.clear(); kc.forEach((v, k) => client.set(k, v));
  run(); pages.set("chat", page); act(A, "reset", {}); run();   // run แรก = ตัวที่โหลดซ้ำเปิดเสร็จ แล้วคืนหน้าเดิม
});
test("จำโหมด/ระยะกับตัวละคร: โหลดจากไฟล์ · บันทึก · คนละตัวละครคนละค่า", () => {
  fire("hmp:character:loaded", { player: B, character: { id: 42 } });
  const cfg = () => B.sent.filter((s) => s[0] === "pkchat:config").pop()[1];
  assert.deepStrictEqual([cfg().mode, cfg().range], ["me", 2]);
  client.get("pkchat:pick")(B, JSON.stringify({ mode: "do", range: 0 })); run();
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(DATA, "players.json"), "utf8")).c42, { mode: "do", range: 0 });
  fire("hmp:character:loaded", { player: B, character: { id: 43 } });
  assert.deepStrictEqual([cfg().mode, cfg().range], ["say", 1]);
});
test("ชื่อ: พูด = ตัวละคร · ooc = ชื่อในเกม · me/do ไม่ส่งชื่อ · เปลี่ยนตัวละครชื่อเปลี่ยน · ยังไม่โหลด = ชื่อในเกม", () => {
  const nm = (mode) => { now += 2000; say(A, { mode, text: "x", range: 1 }); return lines(A).pop().name; };
  assert.strictEqual(nm("say"), "Ada");
  fire("hmp:character:loaded", { player: A, character: { id: 7, name: "Luna Hart" } });
  assert.deepStrictEqual(["say", "me", "do", "ooc"].map(nm), ["Luna Hart", "", "", "Ada"]);
  fire("hmp:character:loaded", { player: A, character: { id: 8, firstName: "Edmund", lastName: "Vale" } }); assert.strictEqual(nm("say"), "Edmund Vale");
  active.set(1, { id: 8, name: "Ed Vale" }); assert.strictEqual(nm("say"), "Ed Vale"); active.clear();
  fire("hmp:character:loaded", { player: A, character: { id: 9 } }); assert.strictEqual(nm("say"), "Ada");
});
test("ตำแหน่งกล่อง: บันทึกแล้วส่งให้ทุกคน · ปัดเป็นจำนวนเต็ม · นอกช่วงไม่รับ", () => {
  const act = pages.get("chat").act, pos = (p) => p.sent.filter((s) => s[0] === "pkchat:config").pop()[1].pos;
  act(A, "save", { x: 100.4, y: 300 }); for (const p of [A, C, E]) assert.deepStrictEqual(pos(p), { x: 100, y: 300 });
  assert.ok(act(A, "save", { x: -1 }).error); assert.ok(act(A, "save", { y: 801 }).error); assert.ok(act(B, "save", { x: 5 }).error);
  act(A, "reset", {}); assert.deepStrictEqual(pos(C), { x: 20, y: 42 }); run();
});
test("แอดมิน: ตั้งค่าได้และส่งให้ทุกคน · ค่าผิดไม่รับ · คนไม่มีสิทธิ์ไม่ได้ · คืนค่าเริ่มต้น", () => {
  const act = pages.get("chat").act;
  assert.ok(act(B, "save", { near: 2 }).error);
  assert.ok(act(A, "save", { near: 30 }).error); assert.ok(act(A, "save", { mid: "" }).error); assert.ok(act(A, "save", { seconds: "x" }).error);
  assert.strictEqual(S.config.near, 1.5);
  assert.match(act(A, "save", { near: 3, mid: 12, far: 30, seconds: 8, height: 50 }), /บันทึกแล้ว/);
  assert.deepStrictEqual(C.sent.pop()[1].ranges, [3, 12, 30]);
  run(); assert.strictEqual(JSON.parse(fs.readFileSync(path.join(DATA, "config.json"), "utf8")).far, 30);
  now += 2000; say(A, { mode: "say", text: "x", range: 0 }); assert.strictEqual(labels[0].o.offset.z, 50);
  act(A, "reset", {}); assert.deepStrictEqual({ ...S.config }, S.DEFAULTS);
  assert.strictEqual(act(A, "other", {}), null);
});
test("ป้ายบนหัวสร้างไม่ได้: แชทยังไป · /chatcheck บอก · เตือนแชทเดิม · รายงานเครื่องผู้เล่นครั้งเดียว", () => {
  labelFail = true; say(A, { mode: "say", text: "x", range: 1 }); labelFail = false;
  assert.strictEqual(lines(A).length, 1);
  fs.mkdirSync(OLD); fs.writeFileSync(path.join(OLD, "package.json"), "{}");
  fire("chatCommand", A, "/chatcheck", "chatcheck", []);
  const t = told.map((x) => x[1]).join("\n"); assert.match(t, /bad option/); assert.match(t, /Portkey_THChat/);
  const n = told.length; const rep = () => client.get("pkchat:report")(A, JSON.stringify({ view: true, key: "t", font: true, native: false }));
  rep(); rep(); assert.strictEqual(told.length, n + 1); assert.match(told[n][1], /กล่องแชท ✅ · ปุ่มเปิด T/);
});
const typing = (p, on) => client.get("pkchat:typing")(p, JSON.stringify({ on }));
test("กำลังพิมพ์: จุดขาว 3 จุดไม่มีกรอบ ไล่สว่าง คนในระยะเห็น · ส่งแล้วเปลี่ยนเป็นข้อความ", () => {
  typing(A, true); const d = labels[0];
  assert.strictEqual((d.text.match(/●|•/g) || []).length, 3); assert.ok(d.o.markup); assert.ok(!d.o.background); assert.deepStrictEqual(d.o.showTo, [A, B, C]);
  assert.strictEqual(dotTicks(), 1); const seen = new Set([d.text]); for (let i = 0; i < 3; i++) { now += 380; [...ticks].forEach((f) => f()); seen.add(d.text); } assert.strictEqual(seen.size, 3);
  B.position.x = 5000; now += 1000; typing(A, true); assert.strictEqual(labels.length, 1); assert.deepStrictEqual(d.o.showTo, [A, C]); B.position.x = 140;
  say(A, { mode: "say", text: "hi", range: 1 }); assert.ok(d.dead && !labels[1].dead);
  typing(A, false); assert.ok(!labels[1].dead, "หยุดพิมพ์ไม่ลบข้อความ"); [...ticks].forEach((f) => f()); assert.strictEqual(dotTicks(), 0);
});
test("กำลังพิมพ์: เลิกพิมพ์ = หาย · ข่าวขาดหาย 6 วิ = หายเอง · ส่งรัวไม่สร้างซ้ำ · ข้อความเก่าโดนแทน", () => {
  say(A, { mode: "say", text: "old", range: 1 }); typing(A, true); assert.ok(labels[0].dead); typing(A, false); assert.ok(labels[1].dead);
  for (let i = 0; i < 20; i++) { typing(A, true); typing(A, false); } assert.strictEqual(labels.length, 2);
  now += 1000; typing(A, true); now += 6100; [...ticks].forEach((f) => f()); assert.ok(labels[2].dead); assert.strictEqual(dotTicks(), 0); assert.strictEqual(S.labels.size, 0);
  now += 1000; typing(A, true); fire("playerDisconnect", A); assert.ok(labels[3].dead);
  client.get("pkchat:typing")(A, "{"); client.get("pkchat:typing")(A, null);
});
test("ปิด resource: ลบป้าย ถอนหน้าแอดมิน", () => {
  say(A, { mode: "say", text: "x", range: 1 }); fire("resourceStop", "Portkey_Chat");
  assert.ok(labels[0].dead); assert.ok(!pages.has("chat"));
});
fs.rmSync(DATA, { recursive: true, force: true });
assert.strictEqual(errors.length, 1, errors.join("\n"));   // มีแค่ error ป้ายที่ตั้งใจทำให้พัง
process.stdout.write(`${pass} passed\n`);
