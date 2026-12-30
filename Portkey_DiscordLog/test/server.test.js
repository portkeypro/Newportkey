// เทสจำลองเซิร์ฟ + Discord ปลอม: node test/server.test.js
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const MAIN = path.join(__dirname, "..", "server", "main.js"), TOPICS = require("../server/topics.js");
const hook = (n) => `https://discord.com/api/webhooks/12345678901234567${n}/abcdefghijklmnopqrstuvwxyz_12${n}`;
console.log = () => {}; console.warn = () => {}; console.error = () => {};
let clock = 1800000000000; Date.now = () => clock;
const realTimeout = setTimeout; global.setTimeout = (f) => realTimeout(f, 0); global.setInterval = () => 1; global.clearInterval = () => {};
AbortSignal.timeout = () => undefined;
let sent = [], answer = null;
global.fetch = async (url, o) => {
  const form = typeof o.body !== "string", body = JSON.parse(form ? o.body.get("payload_json") : o.body), u = url.split("?")[0];
  const a = (answer && answer(u, body)) || [200, { id: "1" }];
  if (a === "down" || a[0] === "down") throw new Error("ECONNREFUSED");
  if (a[0] < 300) sent.push({ u, body, form, pic: form && o.body.get("files[0]") });
  return { ok: a[0] < 300, status: a[0], json: async () => a[1] || {}, headers: { get: () => null } };
};
const boss = { rank: 1, sendChat: (t) => chat.push(t) }, kid = { sendChat: (t) => chat.push(t) }; let chat = [];
let handlers, T, ROOT;
const fire = (n, ...a) => (handlers[n] || []).map((f) => f(...a));
global.Exports = { register: (n, a) => { T = a._t; T.lines = a.check; }, get: () => ({ rankOf: (p) => p.rank }) };
const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); };
async function load() { handlers = {}; global.Events = { on: (n, f) => (handlers[n] = handlers[n] || []).push(f) }; delete require.cache[MAIN]; require(MAIN); fire("resourceStart", "Portkey_DiscordLog"); await settle(); }
const D = (...p) => path.join(ROOT, "data", ...p);
const put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.appendFileSync(f, s); };
let stamp = 1;
const setConf = (c, raw) => { const f = path.join(ROOT, "server.json"); fs.writeFileSync(f, raw || JSON.stringify({ maxplayers: 48, ...(c ? { "discord-log": c } : {}) })); fs.utimesSync(f, ++stamp, stamp); };
async function fresh(c) { ROOT = fs.mkdtempSync(path.join(os.tmpdir(), "dlog-")); process.env.PKDISCORDLOG_ROOT = ROOT; sent = []; chat = []; answer = null; setConf(c); }
const go = async (n = 1) => { for (let i = 0; i < n; i++) { clock += 3000; await T.tick(); } };
const GAME = () => D("sixski-admin", "log", "2027-01-15.txt");
const game = (k, name, x, s = "", house = "", g) => put(GAME(), [clock, k, name, x, s, house, "c1", "", ...(g ? [g] : [])].join("\t") + "\n");
const text = () => sent.flatMap((m) => m.body.embeds.map((e) => e.description));

const tests = [];
const test = (n, f) => tests.push([n, f]);

test("หัวข้อครบ 9 หมวด 54 หัวข้อ และตรงกับที่ sixski-admin จด", () => {
  assert.equal(TOPICS.length, 9); assert.equal(TOPICS.reduce((s, g) => s + g[2].length, 0), 54);
  const src = fs.readFileSync(path.join(__dirname, "..", "..", "sixski-admin", "server", "serverlog.js"), "utf8"), list = eval(/const TOPICS = (\[[\s\S]*?\]);/.exec(src)[1]);
  const mine = TOPICS.flatMap((g) => g[2].map((t) => `${g[0]}.${t[0]}`)).filter((k) => !/^(chat|server)\./.test(k));
  assert.deepEqual([...mine].sort(), [...list].sort());
});
test("ครั้งแรกไม่ส่งของเก่า แล้วส่งของใหม่ตามห้อง: หัวข้อ + ทั้งหมวด หรือไม่ส่ง", async () => {
  await fresh({ "แอดมิน": { "ทั้งหมวด": hook(1), "ยศและสิทธิ์": hook(2), "ประกาศ": "" }, "ต่อสู้": hook(3), "ของและเงิน": { "ทั้งหมวด": "", "ทิ้งของ": hook(1) } });
  game("admin.give", "เก่า", "เก่า"); await load(); await go(2); assert.equal(sent.length, 0);
  game("admin.rank", "ผู้เล่น 1", "ให้ยศ"); game("admin.news", "ผู้เล่น 1", "สวัสดี"); game("fight.down", "ผู้เล่น 2", "หมดสติ", "", "slytherin"); game("item.drop", "ผู้เล่น 2", "ทิ้ง"); game("item.give", "ผู้เล่น 2", "ไม่ตั้ง");
  await go(2);
  assert.deepEqual(sent.map((m) => [m.u, m.body.embeds.length]).sort(), [[hook(1), 3], [hook(2), 1], [hook(3), 1]].sort());
  const e = sent.find((m) => m.u === hook(3)).body; assert.equal(e.embeds[0].color, 0x2f9e63); assert.match(e.embeds[0].description, /สลิธีริน/); assert.equal(e.embeds[0].footer.text, "หมดสติ"); assert.deepEqual(e.allowed_mentions, { parse: [] });
  assert.ok(!text().some((t) => /ไม่ตั้ง|เก่า/.test(t)));
});
test("ใส่ครบทุกหัวข้อ: ทั้งหมวดยังได้ทุกเรื่อง ลิงก์เดียวกันไม่ซ้ำ ห้องหนึ่งล่มอีกห้องไม่หาย และรีเซิร์ฟแล้วส่งต่อ", async () => {
  const c = { "ทั้งหมวด": hook(9), "หมดสติ": hook(1), "ดวล": hook(2), "ดันเจี้ยน / บอส": hook(9), "เลเวลอัป": hook(4) };
  await fresh({ "ต่อสู้": c }); await load(); assert.match(T.lines()[0], /ส่ง 4 \/ 54 หัวข้อ · 4 ห้อง/);
  answer = (u) => (u === hook(9) ? "down" : null);
  for (const [k, x] of [["down", "ก"], ["duel", "ข"], ["dungeon", "ค"], ["level", "ง"]]) { clock++; game(`fight.${k}`, "ผู้เล่น", x); } await go(2);
  assert.deepEqual(sent.map((m) => m.u).sort(), [hook(1), hook(2), hook(4)]);
  answer = null; sent = []; await load(); await go(4);
  assert.deepEqual(sent.map((m) => m.u), [hook(9)]); assert.deepEqual(text().map((t) => t.split("\n")[1]), ["ก", "ข", "ค", "ง"]); assert.deepEqual(sent[0].body.embeds.map((e) => e.footer.text), ["หมดสติ", "ดวล", "ดันเจี้ยน / บอส", "เลเวลอัป"]); assert.deepEqual(T.state().wait, {});
  answer = (u) => (u === hook(9) ? [404, {}] : null); game("fight.duel", "ผู้เล่น", "จ"); await go(3); assert.match(T.lines().join("\n"), /ลิงก์ใช้ไม่ได้แล้ว[^\n]*ต่อสู้ > ทั้งหมวด/);
  answer = null; sent = []; chat = []; fire("chatCommand", boss, "/discordcheck test", "discordcheck", ["test"]); for (let i = 0; i < 20 && chat.length < 2; i++) await new Promise((r) => realTimeout(r, 10));
  assert.match(chat.at(-1), /ส่งได้ 4 \/ 4 ห้อง/); assert.equal(sent.find((m) => m.u === hook(9)).body.embeds[0].description.split("\n").length, 5);
});
test("แชท เว็บ เซิร์ฟเด้ง และข้อผิดพลาดในสคริปต์", async () => {
  await fresh({ "แชทในเกม": hook(1), "เซิร์ฟเวอร์": hook(2) }); await load();
  put(D("Portkey_Chat", "log", "2027-01-15.txt"), `${clock}\tc9|gryffindor\tผู้เล่น 3\tacc\tsay\t15\t2\t@everyone **หวัดดี** https://x.y\n${clock}\tc9|\tผู้เล่น 3\tacc\tcmd\t0\t0\t/ondark\n`);
  put(D("Portkey_Status", "web-audit.log"), `${clock}\tหัวหน้า\trestart 5: อัปของ\n${clock}\tหัวหน้า\tannounce: ซ้ำ\n${clock}\t\tauto:crash\n${clock}\tหัวหน้า\tupdate Portkey_Bag\n${clock}\tหัวหน้า\t> players\n`);
  const err = D("Portkey_Status", "web-errors", "2027-01-15.txt"); put(err, `${clock}\tPortkey_Bag\tboom\t1\n`);
  await go(2);
  const t = text().join("\n---\n"); assert.ok(t.includes("\\@everyone \\*\\*หวัดดี\\*\\* https\\://x.y")); assert.match(t, /15 ม\. · ได้ยิน 2 คน/); assert.match(t, /\/ondark/);
  for (const s of ["รีเซิร์ฟ ในอีก 5 นาที", "เหตุผล\\: อัปของ", "เซิร์ฟเด้ง", "อัป Portkey\\_Bag", "พิมพ์คำสั่ง players", "boom"]) assert.ok(t.includes(s), s);
  assert.ok(!t.includes("ซ้ำ")); assert.equal(text().length, 7);
  fs.writeFileSync(err, `${clock}\tPortkey_Bag\tboom\t99\n${clock}\tPortkey_Bag\tbang\t1\n`); sent = []; await go(2); assert.equal(text().length, 1); assert.match(text()[0], /bang/);   // นับซ้ำไม่ส่งซ้ำ
});
test("ไฟล์ web-audit.log หมุนเป็น .old: ไม่หาย ไม่ซ้ำ", async () => {
  await fresh({ "เซิร์ฟเวอร์": hook(1) }); const f = D("Portkey_Status", "web-audit.log"); put(f, `${clock}\ta\tlogin\n`.repeat(50)); await load();
  put(f, `${clock}\tท้ายไฟล์เก่า\tlogin\n`); fs.renameSync(f, f + ".old"); put(f, `${clock}\tไฟล์ใหม่\tlogin\n`); await go(2);
  assert.equal(text().length, 2); assert.match(text().join(), /ท้ายไฟล์เก่า[\s\S]*ไฟล์ใหม่/);
});
test("บรรทัดที่ยังเขียนไม่จบ รอให้จบก่อน", async () => {
  await fresh({ "ผู้เล่น": hook(1) }); await load(); const l = `${clock}\tplayer.door\tผู้เล่น 1\tเข้าเกม\t\t\tc1\t\n`;
  put(GAME(), l.slice(0, 30)); await go(); assert.equal(sent.length, 0); put(GAME(), l.slice(30)); await go(); assert.equal(text().length, 1);
});
test("เยอะพร้อมกัน: รวมครั้งละ 10 เรียงตามเวลา ไม่เกินขนาดที่ Discord รับ ไม่มีตกหล่น", async () => {
  await fresh({ "ของและเงิน": hook(1) }); await load();
  for (let i = 0; i < 35; i++) { clock++; game(i % 2 ? "item.use" : "item.buy", `ผู้เล่น ${i}`, `เลข${i}จบ ` + "ก".repeat(500)); }
  await go(15); const seen = text().map((t) => Number(/เลข(\d+)จบ/.exec(t)[1])); assert.deepEqual(seen, [...Array(35).keys()]);
  for (const m of sent) { assert.ok(m.body.embeds.length <= 10); assert.ok(m.body.embeds.reduce((s, e) => s + e.description.length + e.footer.text.length, 0) <= 6000); }
});
test("Discord ล่มหรือสั่งให้รอ: เก็บไว้ส่งใหม่ และรีเซิร์ฟแล้วไม่หาย", async () => {
  await fresh({ "ต่อสู้": hook(1) }); await load(); let calls = 0; answer = () => { calls++; return "down"; };
  game("fight.duel", "ผู้เล่น 1", "ดวล"); await go(1); assert.equal(calls, 1); await go(1); assert.equal(calls, 1);
  fire("resourceStop", "Portkey_DiscordLog"); game("fight.duel", "ผู้เล่น 2", "ตอนปิดอยู่"); answer = null; await load(); await go(2); assert.equal(text().length, 2);
  sent = []; answer = () => [429, { retry_after: 20 }]; game("fight.duel", "ผู้เล่น 3", "รอ"); await go(1); answer = null; await go(3); assert.equal(sent.length, 0); await go(5); assert.equal(sent.length, 1);
});
test("รายการเดียวที่ Discord ไม่รับ ไม่ทำให้รายการอื่นค้าง", async () => {
  await fresh({ "ต่อสู้": hook(1) }); await load(); answer = (u, b) => (b.embeds.some((e) => /เสีย/.test(e.description)) ? [400, {}] : null);
  for (const x of ["หนึ่ง", "เสีย", "สอง", "สาม"]) { clock++; game("fight.duel", "ผู้เล่น", x); } await go(10);
  assert.deepEqual(text().map((t) => t.split("\n")[1]), ["หนึ่ง", "สอง", "สาม"]); assert.deepEqual(T.state().wait, {});
});
test("ลิงก์ถูกลบใน Discord: หยุดส่ง บอกใน /discordcheck แล้วแก้ลิงก์ใช้ต่อได้ทันที", async () => {
  await fresh({ "ต่อสู้": hook(1) }); await load(); let calls = 0; answer = () => { calls++; return [404, {}]; };
  game("fight.duel", "ผู้เล่น", "ดวล"); await go(4); assert.equal(calls, 1); assert.match(T.lines().join("\n"), /ลิงก์ใช้ไม่ได้แล้ว[^\n]*ต่อสู้ > หมดสติ/);
  answer = null; setConf({ "ต่อสู้": hook(2) }); await go(2); assert.deepEqual(sent.map((m) => m.u), [hook(2)]);
});
test("รูปจากบอร์ดแนบไปด้วย รูปหมดอายุก็ยังส่งข้อความ", async () => {
  await fresh({ "ผู้เล่น": hook(1) }); await load(); put(D("sixski-admin", "log", "img", "abc-123-full.jpg"), "JPG");
  game("player.board", "ผู้เล่น 1", "ติดประกาศ", "บรรทัด 1\u2424บรรทัด 2", "", "abc-123"); game("player.board", "ผู้เล่น 2", "ติดประกาศ", "", "", "gone-1"); await go(3);
  assert.equal(sent.length, 2); assert.ok(sent[0].form && sent[0].pic); assert.equal(sent[0].body.embeds[0].image.url, "attachment://note.jpg"); assert.match(sent[0].body.embeds[0].description, /-# บรรทัด 1\n-# บรรทัด 2/); assert.ok(!sent[1].form);
});
test("server.json: ชื่อผิด ลิงก์ผิด ไฟล์พัง ไม่มีหัวข้อ และไม่แสดงลิงก์ในแชท", async () => {
  await fresh({ "แอดมิน": { "ยศ และ สิทธิ์": hook(1), "ไม่มีจริง": hook(1), "ประกาศ": "http://bad" }, "หมวดมั่ว": hook(1) }); await load();
  let l = T.lines().join("\n"); assert.match(l, /ส่ง 1 \/ 54/); assert.match(l, /ลิงก์ไม่ถูกต้อง: แอดมิน > ประกาศ/); assert.match(l, /ไม่มีจริง, หมวดมั่ว/); assert.ok(!l.includes("webhooks"));
  setConf(null, "{ bad"); await go(); l = T.lines().join("\n"); assert.match(l, /ส่ง 1 \/ 54/); assert.match(l, /พิมพ์ผิดรูปแบบ/);
  setConf(null); await go(); assert.match(T.lines().join("\n"), /ยังไม่มีหัวข้อ "discord-log"/);
  setConf({ "แอดมิน": { "ทั้งหมวด": "" } }); await go(); assert.match(T.lines().join("\n"), /ยังไม่ได้ใส่ลิงก์/);
});
test("ไฟล์ตัวอย่างที่ให้ผู้ใช้ไป มีครบทุกหัวข้อและไม่มีชื่อแปลก", async () => {
  const j = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "server.json.example"), "utf8"))["discord-log"]; await fresh(j); await load();
  assert.deepEqual(T.conf().unknown, []); assert.deepEqual(Object.keys(j), TOPICS.map((g) => g[1])); for (const g of TOPICS) assert.deepEqual(Object.keys(j[g[1]]), ["ทั้งหมวด", ...g[2].map((t) => t[1])]);
});
test("/discordcheck เฉพาะแอดมิน และ test ส่งครบทุกห้อง", async () => {
  await fresh({ "ต่อสู้": hook(1), "แชทในเกม": { "พูด": hook(2), "/ME": hook(3) } }); await load();
  fire("chatCommand", kid, "/discordcheck", "discordcheck", []); assert.deepEqual(chat, ["คำสั่งนี้สำหรับแอดมิน"]); chat = [];
  fire("chatCommand", boss, "/discordcheck", "discordcheck", []); assert.match(chat[0], /ส่ง 6 \/ 54 หัวข้อ · 3 ห้อง/); chat = [];
  answer = (u) => (u === hook(3) ? [404, {}] : null); fire("chatCommand", boss, "/discordcheck test", "discordcheck", ["test"]); for (let i = 0; i < 20 && chat.length < 2; i++) { await new Promise((r) => realTimeout(r, 10)); }
  assert.match(chat.at(-1), /ส่งได้ 2 \/ 3 ห้อง · ❌ แชทในเกม > \/ME \(404\)/); assert.equal(sent.length, 2);
});
(async () => {
  let bad = 0;
  for (const [n, f] of tests) try { await f(); process.stdout.write(`✅ ${n}\n`); } catch (e) { bad++; process.stdout.write(`❌ ${n}\n   ${e.stack.split("\n").slice(0, 4).join("\n")}\n`); }
  process.stdout.write(`${tests.length - bad}/${tests.length}\n`); process.exit(bad ? 1 : 0);
})();
