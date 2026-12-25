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
global.setTimeout = () => 0; global.setInterval = (f, ms) => { const t = { f, ms }; intervals.push(t); return t; };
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
global.Exports = { register() {}, get: (n) => (n === "sixski-admin" && hostUp ? host : null) };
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
  msgs = new Map(); reqs = []; mode = "ok"; gate = null; players = []; hostUp = true; chat.length = 0; notes.length = 0;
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

(async () => {
  let n = 0;
  for (const [name, f] of tests) { try { await f(); n++; process.stdout.write(`ok - ${name}\n`); } catch (e) { process.stdout.write(`FAIL - ${name}\n${e.stack}\n`); process.exitCode = 1; } }
  process.stdout.write(`${n}/${tests.length} passed\n`);
})();
