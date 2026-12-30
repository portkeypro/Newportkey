// เทสจำลองเซิร์ฟ + Discord ปลอม: node test/server.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const MAIN = path.join(__dirname, "..", "server", "main.js");
const HOOK = "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_123";
const HOOK2 = HOOK.replace("1234567890", "9876543210");

console.log = () => {}; console.warn = () => {}; console.error = () => {};
let clock = 1800000000000, up = 100;
Date.now = () => clock; process.uptime = () => up;
const advance = (s) => { clock += s * 1000; up += s; };
let intervals = [];
let later = [];
global.setTimeout = (f, ms) => { later.push({ f, ms }); return 0; }; global.setInterval = (f, ms) => { const t = { f, ms }; intervals.push(t); return t; };
global.clearInterval = (t) => { intervals = intervals.filter((x) => x !== t); };

// ---- Discord ปลอม ----
let msgs = new Map(), nextId = 100000, reqs = [], mode = "ok", gate = null;
global.fetch = async (url, o) => {
  const body = o.body ? JSON.parse(o.body) : null;
  if (gate) await gate;
  reqs.push({ method: o.method, url, body });
  const res = (status, j) => ({ ok: status < 300, status, json: async () => { if (!j) throw new Error("empty"); return j; } });
  if (mode === "down") throw new Error("ECONNREFUSED");
  if (mode === "limit") return res(429, { retry_after: 30 });
  if (mode === "deleted") return res(404, { code: 10015, message: "Unknown Webhook" });
  if (mode === "nobutton" && body && body.components && body.components.length) return res(400, { code: 50006, message: "no components" });
  const id = (/\/messages\/(\d+)/.exec(url) || [])[1];
  if (o.method === "POST") { const n = String(++nextId); msgs.set(n, { ...body, hook: url.split("?")[0] }); return res(200, { id: n }); }
  if (!msgs.has(id) || !url.startsWith(msgs.get(id).hook)) return res(404, { code: 10008, message: "Unknown Message" });
  if (o.method === "DELETE") { msgs.delete(id); return res(204); }
  msgs.set(id, { ...msgs.get(id), ...body }); return res(200, { id });
};

const chat = [], notes = [], pages = new Map(); let players = [], handlers, perms = new Set(), hostUp = true;
global.PlayerManager = { getAll: () => players };
global.Chat = { sendToPlayer: (p, t) => chat.push(t) };
const host = { registerPerms: (r, l) => l.forEach(([k]) => perms.add(`${r}.${k}`)), registerPage: (d) => { pages.set(d.id, d); return true; }, unregisterPage: (id) => pages.delete(id),
  can: (p, k) => !!p.admin && perms.has(k), log() {}, refreshPage() {}, notify: (p, m, ok) => notes.push([m, ok]) };
let dorm = null, hud = null;
global.Exports = { register() {}, get: (n) => (n === "sixski-admin" && hostUp ? host : n === "Portkey_Dormitory" ? dorm : n === "sixski-hud" ? hud : null) };
const boss = { id: 1, admin: true }, kid = { id: 2 };

let ROOT, S;
const fire = (n, ...a) => (handlers[n] || []).map((f) => f(...a));
async function load() {
  handlers = {}; intervals = []; pages.clear();
  global.Events = { on: (n, f) => { (handlers[n] = handlers[n] || []).push(f); } };
  delete require.cache[MAIN]; S = require(MAIN);
  fire("resourceStart", "Portkey_Status"); await S.idle();
}
const stop = () => Promise.all(fire("resourceStop", "Portkey_Status"));
async function fresh(cfg) {
  ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "pkstatus-")); process.env.PKSTATUS_ROOT = ROOT;
  fs.writeFileSync(path.join(ROOT, "server.json"), JSON.stringify({ maxplayers: 48 }));
  if (cfg) { fs.mkdirSync(path.join(ROOT, "data", "Portkey_Status"), { recursive: true }); fs.writeFileSync(path.join(ROOT, "data", "Portkey_Status", "config.json"), JSON.stringify(cfg)); }
  msgs = new Map(); reqs = []; mode = "ok"; gate = null; players = []; hostUp = true; dorm = null; hud = null; chat.length = 0; notes.length = 0;
  await load();
}
const act = async (t, d, p = boss) => { const r = pages.get("dcstatus").act(p, t, d); await S.idle(); await S.idle(); await Promise.resolve(); return r; };
const tick = async () => { intervals.filter((t) => t.ms === 60000).forEach((t) => t.f()); await S.idle(); };
const cards = () => [...msgs.values()].filter((m) => m.embeds);
const title = () => cards()[0].embeds[0].title;
const field = (n) => (cards()[0].embeds[0].fields.find((f) => f.name === n) || {}).value;
const button = () => { const c = cards()[0].components; return c.length ? c[0].components[0].url : null; };
const openMsgs = () => [...msgs.values()].filter((m) => /เซิร์ฟเปิดแล้ว/.test(m.content || ""));
const cfg = { url: HOOK, address: "203.0.113.10:28015" };

const tests = [];
const test = (n, f) => tests.push([n, f]);

test("ยังไม่ใส่ลิงก์ = ไม่ส่งอะไรเลย", async () => { await fresh(); await tick(); assert.strictEqual(reqs.length, 0); });
test("ใส่ลิงก์ในเมนู → การ์ดขึ้น 1 ใบ แล้วแก้ใบเดิม จำนวนคนตามจริง", async () => {
  await fresh();
  assert.match(await act("url", { url: HOOK }), /บันทึกแล้ว/);
  await act("address", { address: "203.0.113.10:28015" });
  players = [boss, kid]; advance(60); await tick(); advance(60); await tick();
  assert.strictEqual(cards().length, 1);
  assert.match(title(), /ออนไลน์/); assert.strictEqual(field("ผู้เล่น"), "2 / 48");
  assert.strictEqual(button(), "https://portkeypro.github.io/Newportkey/join/#203.0.113.10:28015");
  assert.strictEqual(field("อัปเดตล่าสุด"), `<t:${clock / 1000}:R>`);
  assert.strictEqual(field("เปิดเมื่อ"), `<t:${clock / 1000 - up}:R>`);
  assert.strictEqual(openMsgs().length, 0, "ติดตั้งครั้งแรกไม่ประกาศ");
});
test("restart แค่ resource: แดงแล้วกลับเขียว ใบเดิม ไม่ประกาศ", async () => {
  await fresh(cfg); await stop();
  assert.match(title(), /ปิดอยู่/); assert.strictEqual(button(), null);
  advance(5); await load();
  assert.match(title(), /ออนไลน์/); assert.strictEqual(cards().length, 1); assert.strictEqual(openMsgs().length, 0);
});
test("เซิร์ฟเปิดใหม่: ประกาศครั้งเดียว และลบประกาศเก่า", async () => {
  await fresh(cfg);
  for (let i = 0; i < 2; i++) { advance(3600); await stop(); clock += 60000; up = 3; await load(); await tick(); assert.strictEqual(openMsgs().length, 1); }
  assert.strictEqual(cards().length, 1);
});
test("กดแจ้งรีสตาร์ท: เหลืองค้างตอนปิด แล้วเขียวเมื่อเปิดใหม่", async () => {
  await fresh(cfg); await act("restart", { on: true });
  assert.match(title(), /กำลังรีสตาร์ท/); assert.match(notes.pop()[0], /ปิดเซิร์ฟได้เลย/);
  await stop(); assert.match(title(), /กำลังรีสตาร์ท/);
  clock += 90000; up = 2; await load(); assert.match(title(), /ออนไลน์/);
});
test("กดแจ้งรีสตาร์ทแล้วไม่ปิดจริง: 15 นาทีกลับเป็นเขียว · กดยกเลิกได้", async () => {
  await fresh(cfg); await act("restart", { on: true }); advance(16 * 60); await tick(); assert.match(title(), /ออนไลน์/);
  await act("restart", { on: true }); await act("restart", { on: false }); assert.match(title(), /ออนไลน์/);
});
test("ปิดเซิร์ฟขณะการ์ดเขียวกำลังส่ง: สุดท้ายต้องแดง", async () => {
  await fresh(cfg); let open; gate = new Promise((r) => { open = r; });
  S.sync(); const s = stop(); open(); gate = null; await s;
  assert.match(title(), /ปิดอยู่/);
});
test("มีคนลบการ์ด = ส่งใบใหม่", async () => { await fresh(cfg); msgs.clear(); await tick(); assert.strictEqual(cards().length, 1); });
test("เน็ตล่ม: ไม่พัง บอกสาเหตุ กลับมาแล้วส่งต่อ และยังประกาศให้", async () => {
  await fresh(cfg); clock += 3600e3; up = 1; mode = "down"; await load();
  assert.match(S.stat.lastErr, /ต่อ Discord ไม่ได้/); mode = "ok"; await tick();
  assert.strictEqual(S.stat.lastErr, ""); assert.strictEqual(openMsgs().length, 1);
});
test("โดนจำกัดความถี่: หยุดยิงจนครบเวลา", async () => {
  await fresh(cfg); mode = "limit"; await tick(); const n = reqs.length; mode = "ok";
  advance(10); await tick(); assert.strictEqual(reqs.length, n); advance(30); await tick(); assert.strictEqual(S.stat.lastErr, "");
});
test("Webhook ถูกลบ: บอกให้สร้างใหม่ ไม่ทิ้งเลขการ์ด", async () => {
  await fresh(cfg); const id = S.state.cardId; mode = "deleted"; await tick();
  assert.match(S.stat.lastErr, /Webhook ใช้ไม่ได้/); assert.strictEqual(S.state.cardId, id);
});
test("Discord ไม่รับปุ่ม: ใช้ลิงก์ในการ์ดแทน", async () => {
  await fresh(); mode = "nobutton"; await act("address", { address: "play.example.com" }); await act("url", { url: HOOK });
  assert.strictEqual(button(), null); assert.match(cards()[0].embeds[0].description, /\[🎮 เข้าเซิร์ฟ\]\(https:\/\/.*#play\.example\.com\)/);
});
test("เปลี่ยนห้อง: การ์ดเก่าถูกลบ เหลือใบเดียวในห้องใหม่ แม้มีงานค้าง", async () => {
  await fresh(cfg); S.sync(); await act("url", { url: HOOK2 }); await tick();
  assert.strictEqual(cards().length, 1); assert.strictEqual(cards()[0].hook, HOOK2);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(ROOT, "data", "Portkey_Status", "config.json"))).url, HOOK2);
});
test("เลิกส่ง / ปิดการ์ด / ปิดจำนวนผู้เล่น / เปลี่ยนชื่อ", async () => {
  await fresh(cfg); await act("toggle", { key: "players", on: false }); assert.strictEqual(field("ผู้เล่น"), undefined);
  await act("name", { name: "Hogwhat Legazu" }); assert.strictEqual(cards().length, 1); assert.strictEqual(cards()[0].username, "Hogwhat Legazu");
  await act("toggle", { key: "card", on: false }); await tick(); assert.strictEqual(cards().length, 0);
  await act("toggle", { key: "card", on: true }); assert.strictEqual(cards().length, 1);
  await act("url", { url: "" }); assert.strictEqual(msgs.size, 0); const n = reqs.length; await tick(); assert.strictEqual(reqs.length, n);
});
test("ค่าที่ผิดไม่รับ · คนไม่มีสิทธิ์สั่งไม่ได้", async () => {
  await fresh(cfg);
  for (const u of ["https://evil.com/api/webhooks/123456/abcdefghijklmnopqrstuvwxyz", "abc"]) assert.ok((await act("url", { url: u })).error);
  for (const a of ["1.2.3", "300.1.1.1", "a b", "x.com:70000", "x.com/path", "a..b", "x.com?ticket=1"]) assert.ok((await act("address", { address: a })).error, a);
  assert.strictEqual(S.cleanAddress("arcanemp://Play.Example.com:27015/"), "play.example.com:27015");
  assert.ok((await act("name", { name: "My Discord" })).error);
  assert.ok((await act("restart", { on: true }, kid)).error); assert.strictEqual(pages.get("dcstatus").show(kid), false);
  assert.strictEqual(await act("constructor", {}), null); assert.strictEqual(await act("toggle", { key: "url", on: true }), null); assert.strictEqual(S.config.url, HOOK);
});
test("ลิงก์เต็มไม่หลุดไปหน้าเมนูหรือแชท", async () => {
  await fresh(cfg); fire("chatCommand", boss, "", "statuscheck"); fire("chatCommand", kid, "", "statuscheck");
  const all = JSON.stringify(pages.get("dcstatus").state()) + chat.join();
  assert.ok(!all.includes("abcdefghij")); assert.match(chat.join(), /ส่งล่าสุด/); assert.match(chat[chat.length - 1], /สำหรับแอดมิน/);
});
test("ทดสอบส่ง แจ้งผลแอดมิน", async () => {
  await fresh(cfg); await act("test", {}); assert.strictEqual(notes.pop()[1], true);
  mode = "down"; await act("test", {}); assert.deepStrictEqual(notes.pop(), ["ส่งไม่ได้: ต่อ Discord ไม่ได้", false]);
});
test("เปิดก่อน sixski-admin ก็ลงหน้าเมนูให้เองทีหลัง", async () => {
  await fresh(cfg); hostUp = false; fire("resourceStop", "sixski-admin"); pages.clear(); hostUp = true;
  intervals.filter((t) => t.ms === 2000).forEach((t) => t.f()); assert.ok(pages.has("dcstatus")); assert.ok(!intervals.some((t) => t.ms === 2000));
});

// ---- v1.1.0 ----
const at = (hhmm, day = 26) => Date.parse(`2026-12-${day}T${hhmm}:00+07:00`);
const sched = async () => { intervals.filter((t) => t.ms === 10000).forEach((t) => t.f()); await S.idle(); };
const warns = () => [...msgs.values()].filter((m) => /เซิร์ฟจะรี/.test(m.content || ""));
const RE = "🔁 รีเซิร์ฟทุกวัน 06:00 น. และ 18:00 น.";
test("นักเรียนแต่ละบ้าน: ออนไลน์ / ทั้งหมด · หอพักรุ่นเก่ามีแต่ออนไลน์ · ไม่มีหอพัก = ไม่แสดง · ปิดได้", async () => {
  await fresh(cfg); const N = "นักเรียนแต่ละบ้าน (ออนไลน์ / ทั้งหมด)"; assert.strictEqual(field(N), undefined);
  players = [boss, kid, { id: 3 }]; dorm = { houseOf: (p) => (p.id === 3 ? "" : "Slytherin"), houseCounts: () => ({ Gryffindor: 5, Slytherin: 7, Ravenclaw: 0, Hufflepuff: 1 }) };
  await tick(); assert.strictEqual(field(N), "🦁 กริฟฟินดอร์ **0** / 5\n🐍 สลิธีริน **2** / 7\n🦅 เรเวนคลอ **0** / 0\n🦡 ฮัฟเฟิลพัฟ **0** / 1\n🎩 ยังไม่มีบ้าน **1**");
  delete dorm.houseCounts; await tick(); assert.match(field(N), /สลิธีริน \*\*2\*\*\n/);
  await act("toggle", { key: "houses", on: false }); assert.strictEqual(field(N), undefined);
});
test("รอบถัดไปตามเวลาไทย ข้ามวันได้", async () => {
  clock = at("05:40"); up = 40000; await fresh(cfg); assert.strictEqual(field(RE), `รอบถัดไป <t:${at("06:00") / 1000}:R>`);
  clock = at("06:00"); await tick(); assert.strictEqual(field(RE), `รอบถัดไป <t:${at("18:00") / 1000}:R>`);
  clock = at("23:30"); await tick(); assert.strictEqual(field(RE), `รอบถัดไป <t:${at("06:00", 27) / 1000}:R>`);
});
test("เตือน 15/10/5/2 นาที ทั้ง Discord (เหลืออันล่าสุด) และแชทเกม → ถึงเวลาเหลือง → เปิดใหม่เขียว ลบข้อความเตือน", async () => {
  clock = at("05:44"); up = 40000; await fresh(cfg); players = [boss, kid];
  await sched(); assert.strictEqual(warns().length, 0);
  for (let i = 0; i < 90; i++) { advance(10); await sched(); if (i % 6 === 5) await tick(); assert.ok(warns().length <= 1); }
  assert.strictEqual(warns().length, 1); assert.match(warns()[0].content, /06:00 น\. \(ในอีก 2 นาที\)/);
  assert.deepStrictEqual(chat.map((t) => Number(/ในอีก (\d+) นาที/.exec(t)[1])), [15, 15, 10, 10, 5, 5, 2, 2]); assert.match(title(), /ออนไลน์/);
  clock = at("06:00") + 5000; await sched(); assert.match(title(), /กำลังรีสตาร์ท/);
  await stop(); clock += 60000; up = 3; await load(); await sched();
  assert.match(title(), /ออนไลน์/); assert.strictEqual(warns().length, 0); assert.strictEqual(openMsgs().length, 1); assert.strictEqual(cards().length, 1);
});
test("ถึงเวลาแต่ไม่มีใครรี: 15 นาทีกลับเป็นเขียว · รอบเย็นเตือนอีก", async () => {
  clock = at("06:00") + 1000; up = 40000; await fresh(cfg); await sched(); assert.match(title(), /กำลังรีสตาร์ท/);
  for (let i = 0; i < 16; i++) { advance(60); await sched(); await tick(); } assert.match(title(), /ออนไลน์/);
  clock = at("17:52"); await sched(); assert.strictEqual(warns().length, 1);
});
test("รีไปก่อนเวลาแล้ว (เปิดใหม่ 05:55): ถึง 06:00 ไม่ขึ้นเหลือง", async () => {
  clock = at("05:55"); up = 5; await fresh(cfg); clock = at("06:00") + 1000; up = 306; await sched(); assert.match(title(), /ออนไลน์/);
});
test("เน็ตล่มตอนเตือน: ส่งทีหลังถ้ายังไม่ถึงเวลา แชทเกมไม่ซ้ำ · เลยเวลาแล้วไม่ส่ง", async () => {
  clock = at("17:51"); up = 40000; await fresh(cfg); players = [kid]; mode = "down"; await sched(); mode = "ok"; advance(30); await sched(); await tick();
  assert.strictEqual(warns().length, 1); assert.strictEqual(chat.length, 1);
  clock = at("17:51"); await fresh(cfg); mode = "down"; await sched(); clock = at("18:01"); mode = "ok"; await tick(); assert.strictEqual(warns().length, 0);
});
test("ตั้งเวลา / ปิดเตือน / ไม่ใส่ลิงก์ก็ยังเตือนในเกม", async () => {
  clock = at("11:55"); up = 40000; await fresh(cfg); players = [kid];
  for (const t of ["25:00", "6", "06:60", "abc"]) assert.ok((await act("times", { times: t })).error, t);
  assert.deepStrictEqual(S.cleanTimes("18.00, 6:00 06:00"), ["06:00", "18:00"]);
  await act("toggle", { key: "warn", on: false }); await act("times", { times: "12:00" }); await sched(); assert.strictEqual(chat.length + warns().length, 0);
  await act("times", { times: "" }); await sched(); assert.ok(!cards()[0].embeds[0].fields.some((f) => /รีเซิร์ฟ/.test(f.name)));
  await load(); assert.deepStrictEqual(S.config.times, [], "เว้นว่างแล้วต้องไม่กลับเป็นค่าเริ่มต้น");
  clock = at("05:55"); await fresh(); players = [kid]; await sched(); assert.strictEqual(chat.length, 1); assert.strictEqual(reqs.length, 0);
});

// ---- v1.2.0 รีเซิร์ฟอัตโนมัติ ----
const dataFile = (n) => path.join(ROOT, "data", "Portkey_Status", n);
const beat = () => fs.writeFileSync(dataFile("launcher.json"), JSON.stringify({ at: clock }));
const asked = () => { try { return JSON.parse(fs.readFileSync(dataFile("restart.request"))).why; } catch { return null; } };
const settle = async () => { for (let i = 0; i < 5; i++) await S.idle(); };
test("ถึงเวลา: การ์ดเหลืองก่อน แล้วขอรี · เปิดใหม่แล้วไม่รีซ้ำ", async () => {
  clock = at("06:00") + 4000; up = 40000; await fresh(cfg); beat(); players = [kid]; await sched(); await settle();
  assert.match(title(), /กำลังรีสตาร์ท/); assert.strictEqual(asked(), "schedule"); assert.match(chat.pop(), /กำลังรีเซิร์ฟ/);
  await stop(); fs.unlinkSync(dataFile("restart.request")); clock += 20000; up = 3; await load(); beat();
  await stop(); fs.writeFileSync(dataFile("state.json"), "{}"); msgs.clear(); await load();   // ไฟล์จำรอบหาย ก็ต้องไม่รีวนซ้ำ
  for (let i = 0; i < 12; i++) { advance(10); beat(); await sched(); } await settle(); assert.strictEqual(asked(), null); assert.match(title(), /ออนไลน์/);
});
test("ไม่ได้เปิดด้วย start-server / หน้าต่างปิดไปแล้ว / ปิดสวิตช์ = ไม่ขอรี", async () => {
  clock = at("06:00") + 1000; up = 40000; await fresh(cfg); await sched(); await settle(); assert.strictEqual(asked(), null);
  await fresh(cfg); beat(); clock += 70000; await sched(); await settle(); assert.strictEqual(asked(), null);
  clock = at("06:00") + 1000; await fresh({ ...cfg, auto: false }); beat(); await sched(); await settle(); assert.strictEqual(asked(), null);
});
test("เซิร์ฟเพิ่งเปิดกลางช่วงเตือน: เตือนแค่ครั้งที่ใกล้สุด และรีตามที่เตือน", async () => {
  clock = at("17:56"); up = 5; await fresh(cfg); beat(); players = [kid]; await sched(); assert.strictEqual(chat.length, 1); assert.match(chat[0], /ในอีก 4 นาที/);
  clock = at("18:00") + 1000; up = 246; beat(); await sched(); await settle(); assert.strictEqual(asked(), "schedule");
});
test("Discord ค้าง: ครบ 10 วินาทีก็รีตามเวลา · ไม่มี Webhook ก็รีได้", async () => {
  clock = at("06:00") + 1000; up = 40000; await fresh(cfg); beat(); let open; gate = new Promise((r) => { open = r; }); later = [];
  intervals.filter((t) => t.ms === 10000).forEach((t) => t.f()); await Promise.resolve(); assert.strictEqual(asked(), null);
  later.filter((t) => t.ms === 10000).forEach((t) => t.f()); assert.strictEqual(asked(), "schedule"); open(); gate = null; await settle();
  await fresh(); fs.mkdirSync(path.dirname(dataFile("x")), { recursive: true }); beat(); await sched(); await settle(); assert.strictEqual(asked(), "schedule");
});
const counts = (p) => (p.hud || []).filter((d) => d.ev === "st:count").map((d) => [d.d.sec, d.d.stop]);
function hudOn(v = "3.3.0") { const d = path.join(ROOT, "resources", "sixski-hud"); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, "package.json"), JSON.stringify({ version: v })); hud = { note: (p, x) => (p.hud = p.hud || []).push(x) }; }
test("รีเซิร์ฟเลย: ต้องมี start-server และสิทธิ์ · นับถอยหลัง 10 วินาทีบนจอทุกคน · กดซ้ำไม่ได้", async () => {
  clock = at("12:00"); up = 40000; await fresh(cfg); hudOn(); const a = { id: 5 }, b = { id: 6 }; players = [a, b]; assert.ok((await act("now", { why: "เทส" })).error);
  beat(); assert.ok((await act("now", { why: "เทส" }, kid)).error); later = []; assert.strictEqual(counts(a).length, 0);
  assert.match(await act("now", { why: "เทส" }), /10 วินาที/); assert.ok((await act("now", { why: "เทส" })).error); assert.match(title(), /กำลังรีสตาร์ท/); assert.strictEqual(chat.length, 2); assert.match(chat[0], /จะรีในอีก 10 วินาที/);
  assert.deepStrictEqual([counts(a), counts(b)], [[[10, false]], [[10, false]]]);
  assert.strictEqual(asked(), null); later.filter((t) => t.ms === 10000).forEach((t) => t.f()); assert.strictEqual(asked(), "admin");
});
test("ไม่มี sixski-hud หรือรุ่นเก่า: เตือนในแชทอย่างเดียว ยังรีได้ · /statuscheck บอก", async () => {
  for (const v of [null, "3.2.9", "2.9.0"]) {
    clock = at("12:00"); up = 40000; await fresh(cfg); if (v) hudOn(v); const a = { id: 5 }; players = [a]; beat(); later = []; await act("now", { why: "เทส" });
    assert.strictEqual(counts(a).length, 0); assert.strictEqual(chat.length, 1); later.find((t) => t.ms === 10000).f(); assert.strictEqual(asked(), "admin");
  }
  chat.length = 0; fire("chatCommand", boss, "/statuscheck", "statuscheck"); assert.ok(chat.some((t) => /นับถอยหลังบนจอ: ❌/.test(t)), chat.join("|")); hudOn("4.0.0"); chat.length = 0; fire("chatCommand", boss, "/statuscheck", "statuscheck"); assert.ok(chat.some((t) => /นับถอยหลังบนจอ: ✅/.test(t)));
});
test("รอบอัตโนมัติ: นับ 10 วินาทีสุดท้ายครั้งเดียว แล้วรีตรงเวลา · ปิดสวิตช์หรือเปลี่ยนเวลากลางทาง = ไม่นับ", async () => {
  const run = async (mid) => {
    clock = at("05:59") + 33000; up = 40000; await fresh({ ...cfg, warn: false }); hudOn(); const a = { id: 5 }; players = [a]; beat(); later = []; await sched(); assert.strictEqual(later.length, 0);
    advance(10); beat(); await sched(); advance(3); await sched(); assert.deepStrictEqual(later.map((t) => t.ms), [7000, 17050]); const l = later.slice(); if (mid) await mid();
    clock = at("05:59") + 50000; l[0].f(); const n = counts(a); clock = at("06:00") + 50; beat(); if (!mid) assert.strictEqual(asked(), null); l[1].f(); await settle(); return n;
  };
  assert.deepStrictEqual(await run(), [[10, false]]); assert.strictEqual(asked(), "schedule");
  for (const mid of [() => act("toggle", { key: "auto", on: false }), () => act("times", { times: "07:00" })]) { assert.deepStrictEqual(await run(mid), []); assert.strictEqual(asked(), null); }
  clock = at("05:59") + 45000; await fresh(cfg); later = []; await sched(); assert.ok(!later.some((t) => t.ms === 15050), "ไม่ได้เปิดด้วย start-server = ไม่รีเอง จึงไม่นับ");
});

// ---- v1.3.0 เว็บควบคุมเซิร์ฟ ----
const webFile = (n) => { try { return fs.readFileSync(dataFile(n), "utf8"); } catch { return null; } };
const webTick = () => { fs.writeFileSync(dataFile("launcher.json"), JSON.stringify({ at: clock, web: true })); intervals.filter((t) => t.ms === 3000).forEach((t) => t.f()); };
const rights = {};
async function freshWeb() {
  clock = at("12:00"); up = 40000; await fresh(cfg); later = []; for (const k of Object.keys(rights)) delete rights[k];
  host.can = (p, k) => (typeof p === "string" ? (rights[p] || []).includes(k.split(".")[1]) : !!p.admin && perms.has(k));
  fs.writeFileSync(dataFile("web.json"), '{"url":"https://box.tail1234.ts.net/"}'); webTick();
}
const ann = { id: 7, accountId: "acc-ann", nickname: "Ann\tB" }, bob = { id: 8, accountId: "acc-bob", nickname: "บ๊อบ" };
const ask = (p) => { chat.length = 0; fire("chatCommand", p, "", "webcode"); return chat.join("\n"); };
test("/webcode: ต้องมีสิทธิ์ · ติดตั้งแล้ว · เปิดด้วย start-server · เลขใหม่แทนเลขเก่า", async () => {
  await freshWeb(); assert.match(ask(ann), /ยังไม่มีสิทธิ์/); assert.strictEqual(webFile("web-codes.txt"), null);
  rights["acc-ann"] = ["web"]; const code = /เลขเข้าเว็บ: (\d{6}) /.exec(ask(ann))[1]; assert.match(chat[1], /box\.tail1234\.ts\.net/);
  assert.strictEqual(webFile("web-codes.txt"), `${code}\tacc-ann\t${clock + 300000}\n`); assert.strictEqual(webFile("web-access.txt"), "acc-ann\tAnn B\tv\n");
  const again = /(\d{6}) /.exec(ask(ann))[1]; assert.strictEqual(webFile("web-codes.txt").split("\n").length, 2); assert.ok(webFile("web-codes.txt").startsWith(again));
  assert.match(ask({ id: 9 }), /ยังไม่มีสิทธิ์/);
  advance(301); webTick(); assert.strictEqual(webFile("web-codes.txt"), "");
  clock += 70000; assert.match(ask(ann), /start-server\.bat/); fs.unlinkSync(dataFile("web.json")); assert.match(ask(ann), /setup-web\.bat/);
});
test("สิทธิ์เปลี่ยนมีผลใน 3 วินาที แม้คนนั้นไม่ออนไลน์ · sixski-admin restart สิทธิ์ไม่หาย · จำข้าม restart", async () => {
  await freshWeb(); rights["acc-ann"] = ["webCmd"]; rights["acc-bob"] = ["web", "webPower", "webCmd"]; ask(ann); ask(bob);
  assert.strictEqual(webFile("web-access.txt"), "acc-ann\tAnn B\tvc\nacc-bob\tบ๊อบ\tvpc\n");
  hostUp = false; rights["acc-ann"] = []; webTick(); assert.match(webFile("web-access.txt"), /acc-ann/);
  hostUp = true; webTick(); assert.strictEqual(webFile("web-access.txt"), "acc-bob\tบ๊อบ\tvpc\n");
  await stop(); await load(); rights["acc-ann"] = ["web"]; webTick(); assert.match(webFile("web-access.txt"), /acc-ann\tAnn B\tv\n/);
  advance(32 * 86400); webTick(); assert.strictEqual(webFile("web-access.txt"), "");
});
test("ตั้งรหัสผ่านแล้ว: สิทธิ์ไม่หายแม้ไม่ได้ขอเลขนาน · ถอดยศแล้วหาย · สิทธิ์อัปเดต", async () => {
  await freshWeb(); rights["acc-ann"] = ["webUpdate"]; ask(ann); fs.writeFileSync(dataFile("web-logins.txt"), "acc-ann\tann\tsalt\thash\t1\n");
  advance(90 * 86400); webTick(); assert.strictEqual(webFile("web-access.txt"), "acc-ann\tAnn B\tvu\n");
  rights["acc-ann"] = []; webTick(); assert.strictEqual(webFile("web-access.txt"), "");
});
test("รายชื่อผู้เล่นตามบ้านให้เว็บ", async () => {
  await freshWeb(); players = [bob, ann]; dorm = { houseOf: (p) => (p === ann ? "Ravenclaw" : "") }; webTick();
  assert.deepStrictEqual(JSON.parse(webFile("web-live.json")), { max: 48, next: "18:00", players: [{ n: "บ๊อบ", h: "" }, { n: "Ann B", h: "Ravenclaw" }] });
});
test("เว็บสั่งรี/ปิด: นับถอยหลัง 10 วินาทีก่อน · ไม่มีคนออนไลน์ทำเลย · สั่งซ้อนไม่ได้ · ปิด = การ์ดแดง", async () => {
  const kind = () => { try { return JSON.parse(webFile("restart.request")).kind; } catch { return null; } };
  const press = (k) => { fs.writeFileSync(dataFile("web-power.request"), k); webTick(); };
  await freshWeb(); players = [kid]; press("restart"); await settle(); assert.strictEqual(webFile("web-power.request"), null); assert.match(chat.pop(), /จะรีในอีก 10/); assert.match(title(), /กำลังรีสตาร์ท/);
  press("stop"); assert.strictEqual(later.filter((t) => t.ms === 10000).length, 1); later.find((t) => t.ms === 10000).f(); assert.strictEqual(kind(), "restart");
  await freshWeb(); hudOn(); const a = { id: 7 }; players = [a]; press("stop"); assert.deepStrictEqual(counts(a), [[10, true]]); assert.match(chat.pop(), /จะปิดในอีก 10/); later.find((t) => t.ms === 10000).f(); assert.strictEqual(kind(), "stop"); await stop(); assert.match(title(), /ปิดอยู่/);
  await freshWeb(); chat.length = 0; press("restart"); assert.strictEqual(chat.length, 0); later.find((t) => t.ms === 0).f(); assert.strictEqual(kind(), "restart");
  await freshWeb(); press("format c:"); assert.strictEqual(later.length, 0);
});

// ---- v1.6.0 ริบบิ้น ธงแดง รีสตาร์ทฉุกเฉิน ----
let scr = [], adminLog = []; const page = () => pages.get("dcstatus").state();
function hud6() { hudOn("3.6.0"); scr = []; hud.restart = (p, kind, d) => { scr.push([kind, d.id || d.sec, d.stop || false, d.vars && d.vars["เวลา"], p.id]); if (hud.boom) throw new Error("boom"); return true; }; hud.restartText = (id, v) => (hud.boom ? (() => { throw new Error("boom"); })() : id === "chat" ? "" : `<${id} ${(v && v["นาที"]) || ""}>`); }
const seen = (k) => scr.filter((x) => x[0] === k), discord = (re) => [...msgs.values()].filter((m) => re.test(m.content || ""));
host.log = (t, a, x, d) => adminLog.push(d.msg);
const P6 = { ...cfg, times: ["06:00"] };
/** เดินเวลาทีละวินาที ตัวจับเวลาทำงานตามเวลาจริง */
async function run(sec) { for (let i = 0; i < sec; i++) { for (const t of later) if (t.at === undefined) t.at = clock + t.ms; advance(1); beat(); for (const t of later.filter((x) => x.at <= clock)) { later.splice(later.indexOf(t), 1); t.f(); } if (Math.floor(clock / 1000) % 10 === 0) intervals.filter((t) => t.ms === 10000).forEach((t) => t.f()); if (i % 30 === 0) await settle(); } await settle(); }
async function day(hhmm, c = P6, n = 1) { clock = at(hhmm); up = 40000; await fresh(c); hud6(); adminLog = []; players = [{ id: 7 }, { id: 8 }].slice(0, n); later = []; beat(); }
test("รอบอัตโนมัติ: ริบบิ้นครั้งเดียว → ธงส่งซ้ำจนครบ → นับ 10 วิ → รีตรงเวลา", async () => {
  await day("05:44"); await run(50); assert.strictEqual(scr.length, 0); await run(20); assert.deepStrictEqual(seen("ban"), [["ban", "auto", false, "06:00", 7]]); assert.ok(seen("flag").length); assert.strictEqual(seen("flag")[0][3], "06:00");
  await run(14 * 60 + 45); assert.strictEqual(seen("ban").length, 1); assert.strictEqual(asked(), null); assert.deepStrictEqual(seen("count").map((x) => x[1]), [10]); assert.ok(seen("flag").length > 80);
  await run(8); assert.strictEqual(asked(), "schedule"); assert.strictEqual(chat.filter((t) => /เซิร์ฟจะรีเวลา/.test(t)).length, 4); assert.ok(chat.some((t) => /chatgo/.test(t)));
});
test("ปิดรีอัตโนมัติแต่เปิดเตือน: ธงขึ้น ครบเวลาแล้วหาย ไม่รี · ปิดเตือน = ไม่มีริบบิ้นและธง แต่ยังรี", async () => {
  await day("05:44", { ...P6, auto: false }); await run(17 * 60); assert.ok(seen("flag").length > 80); assert.strictEqual(seen("flag").pop()[1], 0); assert.strictEqual(asked(), null); assert.strictEqual(seen("count").length, 0);
  await day("05:44", { ...P6, warn: false }); await run(16 * 60 + 5); assert.strictEqual(seen("ban").length + seen("flag").length, 0); assert.strictEqual(asked(), "schedule");
  await day("05:50"); await run(20); await act("toggle", { key: "warn", on: false }); assert.strictEqual(seen("flag").pop()[1], 0);
});
test("จอหรือข้อความพังทั้งหมด รีอัตโนมัติยังตรงเวลา", async () => { await day("05:44"); hud.boom = true; await run(16 * 60 + 5); assert.strictEqual(asked(), "schedule"); assert.ok(chat.some((t) => /เซิร์ฟจะรีเวลา 06:00/.test(t))); });
test("รีสตาร์ทฉุกเฉิน 5 นาที: ริบบิ้น ธง นับ แล้วรี · เหตุผลอยู่แค่ในประวัติ · กดซ้ำไม่ได้", async () => {
  await day("12:00"); assert.match(await act("now", { mins: 5, why: "แก้บัคลับ\nมาก" }), /5 นาที/); await settle();
  assert.deepStrictEqual(seen("ban"), [["ban", "soon", false, "12:05", 7]]); assert.deepStrictEqual(seen("flag"), [["flag", 300, false, "12:05", 7]]); assert.match(adminLog.pop(), /ในอีก 5 นาที · เหตุผล: แก้บัคลับ มาก/);
  assert.strictEqual(discord(/<soon 5>/).length, 1); assert.match(title(), /ออนไลน์/); assert.ok((await act("now", { mins: 1, why: "เทส" })).error); assert.strictEqual(page().plan.left, 300);
  await run(289); assert.strictEqual(seen("count").length, 0); await run(2); assert.strictEqual(seen("count").length, 1); assert.match(title(), /กำลังรีสตาร์ท/); assert.strictEqual(asked(), null); await run(10); assert.strictEqual(asked(), "admin"); assert.strictEqual(page().plan, null);
  assert.ok(!/แก้บัค/.test(JSON.stringify([chat, [...msgs.values()], reqs, scr, fs.readFileSync(dataFile("state.json"), "utf8")])));
});
test("สั่งแบบทันที: ส่ง 10 วิสุดท้ายพร้อมเวลา และไม่ส่งเก็บธงตามหลัง · ยกเลิกแล้วเก็บ", async () => {
  await day("05:50"); await run(20); assert.ok(seen("flag").length); scr = []; await act("now", { mins: 0, why: "เทส" }); await run(5); assert.deepStrictEqual(scr, [["count", 10, false, "05:50", 7]]);
  await act("cancel", {}); assert.ok(scr.some((x) => x[0] === "count" && x[1] === 0)); assert.ok(seen("flag").pop()[1] > 500);
});
test("ยกเลิก: ธงและนับหาย บอกทุกทาง ไม่รี · ไม่มีแผน = บอกว่าไม่มี · เวลาแปลกไม่รับ · ไม่มีสิทธิ์กดไม่ได้", async () => {
  await day("12:00"); for (const m of [2, 16, -1, "x", 1.5]) assert.ok((await act("now", { mins: m, why: "เทส" })).error); assert.ok((await act("cancel", {})).error);
  await act("now", { mins: 1, why: "เทส" }); await run(55); assert.match(title(), /กำลังรีสตาร์ท/); assert.ok((await act("cancel", {}, kid)).error); assert.match(await act("cancel", {}), /ยกเลิกแล้ว/); await settle();
  assert.deepStrictEqual(seen("count").pop().slice(0, 2), ["count", 0]); assert.strictEqual(seen("flag").pop()[1], 0); assert.strictEqual(seen("ban").pop()[1], "nore"); assert.match(title(), /ออนไลน์/); assert.strictEqual(discord(/<nore/).length, 1); assert.strictEqual(discord(/<soon/).length, 0); assert.ok(chat.some((t) => /<nore/.test(t)));
  await run(30); assert.strictEqual(asked(), null); await act("now", { mins: 0, why: "เทส" }); await run(11); assert.strictEqual(asked(), "admin");
});
test("รีฉุกเฉินก่อนรอบไม่เกิน 15 นาที = ข้ามรอบ แม้เปิดเซิร์ฟกลับมาแล้ว · นานกว่านั้นรอบยังรี", async () => {
  await day("05:44"); await act("now", { mins: 5, why: "เทส" }); await run(302); assert.strictEqual(asked(), "admin"); assert.deepStrictEqual(seen("ban").map((x) => x[1]), ["soon"]); assert.ok(seen("flag").every((x) => x[1] === 0 || x[3] === "05:49"));
  fs.unlinkSync(dataFile("restart.request")); up = 20; await load(); later = []; scr = []; chat.length = 0; await run(20 * 60); assert.strictEqual(asked(), null); assert.strictEqual(scr.length + chat.length, 0);
  await day("05:30"); await act("now", { mins: 5, why: "เทส" }); await run(302); fs.unlinkSync(dataFile("restart.request")); up = 20; await load(); later = []; await run(26 * 60); assert.strictEqual(asked(), "schedule");
});
test("สั่งรีหลังรอบ: รอบอัตโนมัติถึงก่อน ธงบอกเวลาที่ถึงก่อน · ยกเลิกฉุกเฉินแล้วรอบอัตโนมัติยังอยู่", async () => {
  await day("05:50"); await act("now", { mins: 15, why: "เทส" }); assert.strictEqual(seen("flag").pop()[3], "06:00"); await run(10 * 60 + 2); assert.strictEqual(asked(), "schedule");
  await day("05:44"); await act("now", { mins: 10, why: "เทส" }); await run(60); assert.strictEqual(seen("flag").pop()[3], "05:54"); await act("cancel", {}); await run(20); assert.strictEqual(seen("ban").pop()[1], "auto"); assert.strictEqual(seen("flag").pop()[3], "06:00"); await run(15 * 60); assert.strictEqual(asked(), "schedule");
});
test("restart แค่ resource ระหว่างนับ = นับต่อ · start-server หาย = ไม่รี เก็บธง", async () => {
  await day("12:00"); await act("now", { mins: 3, why: "เทส" }); await run(60); await stop(); await load(); later = later.filter((t) => t.at === undefined); await run(121); assert.strictEqual(asked(), "admin");
  await day("12:00"); await act("now", { mins: 1, why: "เทส" }); const p = later.slice(); fs.unlinkSync(dataFile("launcher.json")); clock += 60000; p.find((t) => t.ms === 60000).f(); await settle(); assert.strictEqual(asked(), null); assert.strictEqual(page().plan, null); assert.strictEqual(seen("flag").pop()[1], 0);
});
test("เว็บ: เลือกเวลา เหตุผล ยกเลิก · เห็นแผนจากในเกม · ปิดเซิร์ฟข้ามรอบระหว่างทาง", async () => {
  const send = async (l) => { fs.writeFileSync(dataFile("web-power.request"), l); webTick(); await settle(); }, live = () => { webTick(); return JSON.parse(webFile("web-live.json")).plan; };
  await freshWeb(); clock = at("05:50"); beat(); hud6(); players = [{ id: 7 }]; adminLog = []; later = []; S.config.times = ["06:00"];
  await send("stop\tAnn B\t15\tซ่อมเครื่อง"); assert.deepStrictEqual(live(), { kind: "stop", left: 900, mins: 15 }); assert.strictEqual(seen("ban").pop()[1], "off"); assert.deepStrictEqual(seen("flag").pop().slice(1, 4), [900, true, "06:05"]); assert.match(adminLog.pop(), /สั่งปิดเซิร์ฟ ในอีก 15 นาที \(จากเว็บ: Ann B\) · เหตุผล: ซ่อมเครื่อง/);
  await run(11 * 60); assert.strictEqual(asked(), null); await send("restart\tAnn B\t1\t"); assert.strictEqual(live().kind, "stop"); await send("cancel\tAnn B\t0\t"); assert.strictEqual(live(), undefined); assert.strictEqual(seen("ban").pop()[1], "nooff"); assert.match(adminLog.pop(), /ยกเลิกการปิดเซิร์ฟ \(จากเว็บ: Ann B\)/);
  await act("now", { mins: 3, why: "เทส" }); assert.strictEqual(live().kind, "restart"); await send("cancel"); assert.strictEqual(live(), undefined); await send("restart\tA\t7\t"); assert.strictEqual(live(), undefined);
  await send("restart"); assert.deepStrictEqual(live(), { kind: "restart", left: 10, mins: 0 }); await run(11); assert.strictEqual(asked(), "web");
});
test("Update Database: เวลาที่แน่นอน เตือน 10/5/2 นาที เลื่อนเวลาได้ ไม่ทับแผนคนอื่น · จำข้าม restart · ข้ามรอบอัตโนมัติที่ติดกัน", async () => {
  const send = async (l) => { fs.writeFileSync(dataFile("web-power.request"), l); webTick(); await settle(); }, live = () => { webTick(); return JSON.parse(webFile("web-live.json")).plan; };
  await freshWeb(); hud6(); clock = at("12:00"); beat(); players = [{ id: 7 }]; adminLog = []; later = []; S.config.times = ["06:00"];
  for (const bad of ["restart\tA\t13\t", `restart\tA\t5\t\t${clock - 1}`, `restart\tA\t15\t\t${clock + 17 * 60000}`, `restart\tA\t16\t\t${clock + 60000}`, `stop\tA\t13\t\t${clock + 60000}`, "restart\tA\t0\t\tx"]) { await send(bad); assert.strictEqual(live(), undefined, bad); }
  chat.length = 0; const due = clock + 780000; await send(`restart\tAnn B\t13\t\t${due}`); assert.deepStrictEqual(live(), { kind: "restart", left: 780, mins: 13, base: true }); assert.match(chat.join("|"), /13 นาที/); assert.strictEqual(seen("ban").pop()[1], "auto"); assert.match(adminLog.pop(), /Update Database: รีเซิร์ฟเวลา 12:13 น\. \(จากเว็บ: Ann B\)/);
  chat.length = 0; await stop(); await load(); later = later.filter((t) => t.at === undefined); beat(); assert.strictEqual(live().base, true); await run(12 * 60 + 30); assert.deepStrictEqual(chat.map((c) => (/ในอีก (\d+) นาที/.exec(c) || [])[1]).filter(Boolean), ["10", "5", "2"]);
  await send(`restart\tAnn B\t0\t\t0`); assert.strictEqual(live().left, 10); await run(11); assert.strictEqual(asked(), "web");
  await freshWeb(); hud6(); clock = at("12:00"); beat(); players = [{ id: 7 }]; later = []; await send("stop\tB\t5\t"); await send(`restart\tA\t1\t\t${clock + 60000}`); assert.strictEqual(live().kind, "stop", "ไม่ทับแผนของคนอื่น");
});
test("เหตุผล: ไม่ใส่ = ไม่รี · สั่งและยกเลิกในเกมส่งชื่อกับเหตุผลเข้าประวัติเว็บ · ไม่ได้ลงเว็บ = ไม่เขียน", async () => {
  await freshWeb(); fs.writeFileSync(dataFile("launcher.json"), JSON.stringify({ at: clock, web: true })); hud6(); players = [{ id: 7 }]; later = [];
  for (const why of [undefined, "", "  \n\t "]) assert.match((await act("now", { mins: 5, why })).error, /ใส่เหตุผลก่อน/); assert.strictEqual(page().plan, null); assert.strictEqual(webFile("web-game.log"), null);
  const t0 = clock; await act("now", { mins: 5, why: "แก้\tบัค\nด่วน" }); await act("cancel", {}); await act("now", { mins: 0, why: "อีกรอบ" });
  const rows = webFile("web-game.log").trim().split("\n").map((l) => l.split("\t")); assert.deepStrictEqual(rows.map((r) => r[2]), ["restart 5: แก้ บัค ด่วน", "cancel", "restart: อีกรอบ"]); assert.ok(rows.every((r) => r.length === 3 && Number(r[0]) === t0 && / \(ในเกม\)$/.test(r[1]) && r[1].length > 9));
  fs.writeFileSync(dataFile("web-game.log"), "x".repeat(20001)); await act("cancel", {}); assert.strictEqual(webFile("web-game.log").length, 20001, "ไม่มีใครเก็บ = ไม่โตต่อ");
  await day("12:00"); await act("now", { mins: 5, why: "ไม่มีเว็บ" }); assert.strictEqual(webFile("web-game.log"), null);
});
test("ประกาศจากเว็บ: ใช้สิทธิ์ประกาศเดิม · ของค้างเก่าไม่ส่ง · sixski-admin รุ่นเก่าไม่มีปุ่ม", async () => {
  await freshWeb(); const got = [], old = host.can; host.can = (p, k) => (k === "announce" ? p === "acc-ann" : old(p, k)); rights["acc-ann"] = ["webBase"]; rights["acc-bob"] = ["webCmd"]; ask(ann); ask(bob); assert.strictEqual(webFile("web-access.txt"), "acc-ann\tAnn B\tvb\nacc-bob\tบ๊อบ\tvc\n");
  host.announce = (by, d) => { got.push([by, d]); return true; }; webTick(); assert.strictEqual(webFile("web-access.txt"), "acc-ann\tAnn B\tvba\nacc-bob\tบ๊อบ\tvc\n"); rights["acc-ann"] = []; webTick(); assert.ok(!/acc-ann/.test(webFile("web-access.txt")), "มีแค่สิทธิ์ประกาศ เข้าเว็บไม่ได้");
  const put = (d) => { fs.writeFileSync(dataFile("web-announce.request"), JSON.stringify(d)); webTick(); assert.strictEqual(webFile("web-announce.request"), null); };
  put({ at: clock, acc: "acc-ann", name: "Ann B", text: "ก\nข", st: [[3, "b", 0, ""]] }); assert.deepStrictEqual(got, [[{ acc: "acc-ann", name: "Ann B" }, { text: "ก\nข", st: [[3, "b", 0, ""]] }]]); put({ at: clock - 60000, acc: "acc-ann", text: "เก่า" }); put({}); assert.strictEqual(got.length, 1); delete host.announce;
});

test("v1.10.0 ข้อมูลผู้เล่น: ไฟล์แยกจากที่ทุกคนเห็น · คีย์ผูกบัญชี · เงินจากกระเป๋า · ปิดแล้วลบไฟล์ · /statuscheck", async () => {
  await freshWeb(); rights["acc-ann"] = ["webInfo"]; ask(ann); assert.strictEqual(webFile("web-access.txt"), "acc-ann\tAnn B\tvi\n");
  players = [bob, ann]; webTick(); assert.strictEqual(webFile("web-people.txt"), null, "sixski-admin รุ่นเก่า"); assert.ok(!/"k"/.test(webFile("web-live.json")));
  const see = (v) => { fs.writeFileSync(dataFile("launcher.json"), JSON.stringify({ at: clock, web: true, version: v })); chat.length = 0; fire("chatCommand", boss, "/statuscheck", "statuscheck"); return chat.find((t) => /ข้อมูลผู้เล่น:/.test(t)) || ""; };
  assert.match(see("1.10.0"), /ข้อมูลผู้เล่น: ❌ ต้องมี sixski-admin 1\.25\.0/);
  host.playerInfo = (p) => (p === bob ? { acc: "acc-bob", char: null, steam: "1\tx", ip: "203.0.113.9" } : { acc: "acc-ann", char: { id: "5", name: "Ann" }, steam: "76561190000000001", ip: "203.0.113.7" });
  const get = global.Exports.get, asked = []; global.Exports.get = (n) => (n === "Portkey_Bag" ? { money: (p) => { asked.push(p); return 1450; }, currency: () => "ซิก\tเกิ้ล", galleon: () => 12, galleonName: () => "เกลเลียน" } : get(n));
  webTick(); const rows = webFile("web-people.txt").trim().split("\n").map((l) => l.split("\t")), L = JSON.parse(webFile("web-live.json")).players; assert.ok(rows.every((r) => r.length === 3 && /^[0-9a-f]{12}$/.test(r[0]))); assert.deepStrictEqual(L.map((x) => x.k), rows.map((r) => r[0]));
  assert.deepStrictEqual(rows.map((r) => r[1]), ["", "76561190000000001"]); assert.deepStrictEqual(JSON.parse(rows[1][2]).cash, [[12, "เกลเลียน"], [1450, "ซิก เกิ้ล"]]); assert.strictEqual(JSON.parse(rows[0][2]).cash, null); assert.deepStrictEqual(asked, [ann], "ยังไม่เลือกตัวละคร = ไม่แตะกระเป๋า"); assert.ok(!/203\.0\.113|acc-/.test(webFile("web-live.json")), "ไม่มีข้อมูลส่วนตัวในไฟล์ที่ทุกคนเห็น");
  players = [ann]; webTick(); assert.strictEqual(JSON.parse(webFile("web-live.json")).players[0].k, rows[1][0], "คีย์เดิม"); players = [];  webTick(); assert.strictEqual(webFile("web-people.txt"), "");
  assert.match(see("1.9.0"), /ข้อมูลผู้เล่น: ❌ ปิดหน้าต่าง/); assert.match(see("1.10.0"), /ข้อมูลผู้เล่น: ✅/); players = [ann]; webTick(); await stop(); assert.strictEqual(webFile("web-people.txt"), null); global.Exports.get = get; delete host.playerInfo;
});

test("v1.15.0 ปิงรายคน: เขียนเฉพาะตอนเว็บขอ ครั้งเดียวต่อการขอ", async () => {
  await freshWeb(); players = [{ ...bob, ping: 40.4 }, { ...ann, ping: 151 }, { id: 9, ping: 0 }, { id: 8, get ping() { throw new Error("gone"); } }]; webTick(); assert.strictEqual(webFile("web-ping.json"), null, "ไม่มีใครเปิดหน้า = ไม่เขียน");
  fs.writeFileSync(dataFile("web-ping.request"), "1"); webTick(); assert.strictEqual(webFile("web-ping.request"), null); const j = JSON.parse(webFile("web-ping.json")); assert.deepStrictEqual(j, { at: clock, list: [["", "บ๊อบ", 40], ["", "Ann B", 151]] });
  fs.unlinkSync(dataFile("web-ping.json")); webTick(); assert.strictEqual(webFile("web-ping.json"), null);
  host.playerInfo = (p) => ({ acc: `acc-${p.id}`, char: null, steam: "", ip: "" }); fs.writeFileSync(dataFile("web-ping.request"), "1"); webTick(); assert.deepStrictEqual(JSON.parse(webFile("web-ping.json")).list.map((r) => r[0]), JSON.parse(webFile("web-live.json")).players.filter((x) => /บ๊อบ|Ann/.test(x.n)).sort((a, b) => b.n.localeCompare(a.n, "en")).map((x) => x.k)); delete host.playerInfo; players = [];
});

test("v1.12.0 สถานะเครื่อง: ปิงเฉลี่ยในไฟล์ที่เว็บอ่าน · /statuscheck · ไม่มีสิทธิ์ webLog แล้ว", async () => {
  await freshWeb(); assert.ok(![...perms].some((k) => /webLog|webChat/.test(k))); players = [{ ...bob, ping: 40 }, { ...ann, ping: 51 }, { id: 9, ping: 0 }, { id: 8, get ping() { throw new Error("gone"); } }]; webTick(); assert.strictEqual(JSON.parse(webFile("web-live.json")).ping, 46); players = []; webTick(); assert.ok(!("ping" in JSON.parse(webFile("web-live.json"))));
  const see = (l) => { fs.writeFileSync(dataFile("launcher.json"), JSON.stringify({ at: clock, web: true, version: l })); chat.length = 0; fire("chatCommand", boss, "/statuscheck", "statuscheck"); return (/สถานะเครื่อง: (.*?) · /.exec(chat.join("\n")) || [])[1]; };
  assert.match(see("1.12.0"), /ปิดหน้าต่าง/); assert.strictEqual(see("1.13.0"), "✅"); assert.ok(!/Log ในเซิร์ฟ|แชทใน Log/.test(chat.join()));
});

(async () => {
  let n = 0;
  for (const [name, f] of tests) { try { await f(); n++; process.stdout.write(`ok - ${name}\n`); } catch (e) { process.stdout.write(`FAIL - ${name}\n${e.stack}\n`); process.exitCode = 1; } }
  process.stdout.write(`${n}/${tests.length} passed\n`);
})();
