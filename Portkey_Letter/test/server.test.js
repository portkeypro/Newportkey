// เทสจำลองเซิร์ฟ (ของปลอมแทนเกมและกระเป๋า): node Portkey_Letter/test/server.test.js
"use strict";
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "pkletter-"));
process.env.PKLETTER_DATA_DIR = DATA;
const BAGDIR = path.join(DATA, "fakebag");
fs.mkdirSync(path.join(BAGDIR, "ui", "img", "items"), { recursive: true });
fs.writeFileSync(path.join(BAGDIR, "package.json"), "{}");
fs.writeFileSync(path.join(BAGDIR, "ui", "img", "items", "letter-open.webp"), "MINE");   // รูปที่แอดมินวางไว้เองแล้ว
process.env.PKLETTER_BAG_DIR = BAGDIR;

let timers = [];
global.setTimeout = (fn) => { timers.push(fn); return timers.length; };
global.clearTimeout = () => {};
global.setInterval = () => 0; global.clearInterval = () => {};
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
const active = new Map();
global.Imports = { get: (n) => (n === "hmp-core" ? { characters: { active: (p) => (active.has(p.id) ? active.get(p.id) : null) } } : null) };

function mkPlayer(id, cid, name) {
  const p = { id, nickname: "nick" + id, accountId: "acc" + id, connected: true, sent: [], emit(ev, data) { this.sent.push([ev, JSON.parse(data)]); } };
  active.set(id, { id: cid, name });
  players.push(p);
  fire("hmp:character:loaded", { player: p, character: { id: cid, name } });
  return p;
}
const last = (p, ev) => p.sent.filter((x) => x[0] === ev).pop();
const clear = (p) => { p.sent.length = 0; };

// กระเป๋าปลอม (ผูกของกับบัญชีเหมือนของจริง)
const catalog = { bread: { label: "ขนมปัง", category: "food" }, paper1: { label: "จดหมาย", category: "other", image: "fw://resources/Portkey_Letter/ui/img/letter-sealed.webp" } };
const inv = new Map(); const menus = new Map(); const virt = new Map(); let refreshed = 0, closed = 0;
const bi = (p) => { if (!inv.has(p.accountId)) inv.set(p.accountId, {}); return inv.get(p.accountId); };
let bagOn = true;
const bagApi = {
  version: "2.7.0",
  items: () => Object.entries(catalog).map(([id, it]) => ({ id, label: it.label, category: it.category })),
  item: (id) => (catalog[id] ? { id, label: catalog[id].label, category: catalog[id].category, icon: catalog[id].icon || "📦", image: catalog[id].image || "", desc: catalog[id].desc || "" } : null),
  setItem: (id, p) => { if (!catalog[id]) return false; Object.assign(catalog[id], p); return true; },
  ensureItem: (id, def) => { catalog[id] = catalog[id] || { ...def }; return true; },
  count: (p, id) => bi(p)[id] || 0,
  take: (p, id, n) => { const b = bi(p); if ((b[id] || 0) < n) return false; b[id] -= n; return true; },
  give: (p, id, n) => { const b = bi(p); b[id] = (b[id] || 0) + n; return { ok: true }; },
  refreshBag: () => { refreshed++; }, closeBag: () => { closed++; },
  registerItemMenu: (id, m) => menus.set(id, m), unregisterItemMenu: (id) => menus.delete(id),
  registerVirtualItems: (id, m) => { virt.set(id, m); return true; }, unregisterVirtualItems: (id) => virt.delete(id),
};
global.Exports = { register() {}, get: (res) => (res === "Portkey_Bag" && bagOn ? bagApi : res === "sixski-admin" ? { log: (...a) => webLog.push(a) } : null) };
const webLog = [];

const L = require("../server/main.js");
let pass = 0;
function test(name, fn) { fn(); pass++; process.stdout.write(`ok - ${name}\n`); }

flush();
const A = mkPlayer(1, "101", "Monela Bellavors Madevir");
const B = mkPlayer(2, "202", "Genevieve Sinclair Delacroix");
const C = mkPlayer(3, "303", "Genevra Ollivander");
bi(A).paper1 = 3;
flush();

test("version 1.1.0 matches package.json", () => {
  assert.equal(L.VERSION, "1.6.0");
  assert.equal(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8")).version, "1.6.0");
});
test("links to bag: blank menu + letters in bag", () => {
  assert.ok(menus.has("letter") && virt.has("letter"));
  assert.deepEqual(L.linkState(), { bagOk: true, virtualOk: true, retrying: false });
});
test("uses the existing item named จดหมาย (does not create another)", () => {
  assert.equal(L.blankId(), "paper1");
  assert.ok(!catalog.letter_paper);
});
test("right-click menu only on the blank letter", () => {
  const m = menus.get("letter");
  assert.deepEqual(m.list(A, "paper1"), [{ key: "write", name: "เขียนจดหมาย" }]);
  assert.deepEqual(m.list(A, "bread"), []);
});
test("write opens page with own character name + blank count", () => {
  clear(A); menus.get("letter").run(A, "paper1", "write");
  const w = last(A, "pkletter:write");
  assert.ok(w); assert.equal(w[1].me, "Monela Bellavors Madevir"); assert.equal(w[1].blanks, 3); assert.equal(w[1].maxLen, 800);
  assert.ok(closed > 0, "bag closes when letter opens");
});
test("no blank letter = cannot write", () => {
  clear(B); menus.get("letter").run(B, "paper1", "write");
  assert.ok(!last(B, "pkletter:write")); assert.equal(last(B, "pkletter:msg")[1].ok, false);
});
test("find: by part of name, not self, online flag", () => {
  clear(A); client.get("pkletter:find")(A, JSON.stringify({ q: "genev" }));
  const f = last(A, "pkletter:found")[1];
  assert.deepEqual(f.list.map((x) => x.name), ["Genevieve Sinclair Delacroix", "Genevra Ollivander"]);
  assert.ok(f.list.every((x) => x.online));
  client.get("pkletter:find")(A, JSON.stringify({ q: "monela" }));
  assert.equal(last(A, "pkletter:found")[1].list.length, 0);
});
test("send checks: recipient, empty, too long, self", () => {
  const s = (p, d) => { clear(p); L.sendLetter(p, JSON.stringify(d)); return last(p, "pkletter:result")[1]; };
  assert.equal(s(A, { to: "999", body: "hi" }).ok, false);
  assert.equal(s(A, { to: "202", body: "   \n " }).ok, false);
  assert.equal(s(A, { to: "202", body: "ก".repeat(801) }).ok, false);
  assert.equal(s(A, { to: "101", body: "hi" }).ok, false);
  assert.equal(s(A, { to: "__proto__", body: "hi" }).ok, false);
  assert.equal(bi(A).paper1, 3, "nothing taken on failed send");
});
const BODY = "ถึง Genevieve\n\nเราได้ยินมาว่าเธอถูกคัดเลือกเข้าบ้านแล้ว\n\nด้วยความคิดถึง";
test("send: takes 1 blank, recipient online sees owl", () => {
  clear(A); clear(B);
  L.sendLetter(A, JSON.stringify({ to: "202", body: BODY }));
  assert.equal(last(A, "pkletter:result")[1].ok, true);
  assert.equal(webLog.length, 1); assert.equal(webLog[0][0], "letter"); assert.equal(webLog[0][1], A); assert.equal(webLog[0][3].who, "c202"); assert.ok(webLog[0][2] && !JSON.stringify([webLog[0][2], webLog[0][3]]).includes(BODY), "ไม่ส่งเนื้อความ");
  assert.equal(bi(A).paper1, 2);
  assert.deepEqual(last(B, "pkletter:owl")[1], { count: 1, from: "Monela Bellavors Madevir" });
  const l = L.letters.pending["202"][0];
  assert.equal(l.from, "101"); assert.equal(l.to, "202"); assert.equal(l.body, BODY); assert.equal(l.opened, false);
});
test("v1.1.0 letter images copied to bag library, existing file not overwritten", () => {
  const dir = path.join(BAGDIR, "ui", "img", "items");
  assert.ok(fs.statSync(path.join(dir, "letter-blank.webp")).size > 1000);
  assert.ok(fs.statSync(path.join(dir, "letter-sealed.webp")).size > 1000);
  assert.equal(fs.readFileSync(path.join(dir, "letter-open.webp"), "utf8"), "MINE");
  assert.equal(L.copyImagesToBag(), 0);
});
test("v1.1.0 template items + blank moved off the old Portkey_Letter image", () => {
  assert.equal(catalog.letter_sealed.label, "จดหมายที่ยังไม่เปิด"); assert.equal(catalog.letter_sealed.image, "img/items/letter-sealed.webp");
  assert.equal(catalog.letter_open.label, "จดหมายที่เปิดแล้ว"); assert.equal(catalog.letter_open.image, "img/items/letter-open.webp");
  assert.equal(catalog.paper1.image, "img/items/letter-blank.webp");
  catalog.paper1.image = "img/items/my-paper.png"; L.setupItems();
  assert.equal(catalog.paper1.image, "img/items/my-paper.png");   // รูปที่แอดมินตั้งเองไม่แตะ
});
test("cooldown between letters", () => {
  clear(A); L.sendLetter(A, JSON.stringify({ to: "303", body: "x" }));
  assert.equal(last(A, "pkletter:result")[1].ok, false); assert.equal(bi(A).paper1, 2);
});
test("Thai time text (UTC+7)", () => {
  assert.equal(L.timeText(Date.UTC(2026, 11, 20, 7, 30, 44)), "14:30:44 | 20/12/2026");
  assert.equal(L.timeText(Date.UTC(2026, 11, 31, 18, 5, 9)), "01:05:09 | 01/01/2027");
});
test("G claim: letter moves to bag as its own slot, owl gone", () => {
  clear(B); client.get("pkletter:claim")(B);
  assert.equal(L.letters.inbox["202"].length, 1); assert.ok(!L.letters.pending["202"]);
  assert.deepEqual(last(B, "pkletter:owl")[1], { count: 0, from: "" });
  const items = virt.get("letter").list(B);
  assert.equal(items.length, 1);
  assert.equal(items[0].label, "จดหมายที่ยังไม่เปิด จาก Monela Bellavors Madevir");
  assert.ok(items[0].image.endsWith("letter-sealed.webp")); assert.equal(items[0].category, "other");
  assert.deepEqual(items[0].cmds, [{ key: "read", name: "อ่าน" }]);
  assert.ok(chat.some(([id, t]) => id === 2 && t.includes("ได้รับจดหมาย 1 ฉบับ")));
});
test("read: opens letter, label becomes เปิดแล้ว", () => {
  const key = virt.get("letter").list(B)[0].key;
  clear(B); virt.get("letter").run(B, key, "read");
  const r = last(B, "pkletter:read")[1].letter;
  assert.equal(r.fromName, "Monela Bellavors Madevir"); assert.equal(r.toName, "Genevieve Sinclair Delacroix"); assert.equal(r.body, BODY);
  assert.match(r.time, /^\d\d:\d\d:\d\d \| \d\d\/\d\d\/\d{4}$/);
  assert.equal(virt.get("letter").list(B)[0].label, "จดหมายที่เปิดแล้ว จาก Monela Bellavors Madevir");
  assert.ok(virt.get("letter").list(B)[0].image.endsWith("letter-open.webp"));
});
test("v1.1.0 admin changes template image/label/desc › every letter in bag follows", () => {
  Object.assign(catalog.letter_open, { image: "img/items/owl-mail.png", label: "จดหมายอ่านแล้ว", icon: "📜", desc: "เก็บไว้อ่านซ้ำได้" });
  const it = virt.get("letter").list(B)[0];
  assert.equal(it.image, "img/items/owl-mail.png"); assert.equal(it.icon, "📜");
  assert.equal(it.label, "จดหมายอ่านแล้ว จาก Monela Bellavors Madevir");
  assert.match(it.desc, /^ส่งเมื่อ .+ · เก็บไว้อ่านซ้ำได้$/);
  Object.assign(catalog.letter_open, { image: "img/items/letter-open.webp", label: "จดหมายที่เปิดแล้ว", icon: "✉️", desc: "ทิ้งได้ในหน้าอ่าน" });
});
test("others cannot read or discard someone else's letter", () => {
  const key = virt.get("letter").list(B)[0].key;
  clear(C); assert.equal(virt.get("letter").run(C, key, "read"), false); assert.ok(!last(C, "pkletter:read"));
  client.get("pkletter:discard")(C, JSON.stringify({ id: key }));
  assert.equal(L.letters.inbox["202"].length, 1);
});
test("offline recipient: owl on next login, bound to character (new player id)", () => {
  players = players.filter((p) => p !== C); fire("playerDisconnect", C); active.delete(3);
  const A2 = A; L.letters.pending; // A ส่งหา C ที่ออฟไลน์
  // ข้ามคูลดาวน์
  const realNow = Date.now; Date.now = () => realNow() + 60000;
  clear(A2); L.sendLetter(A2, JSON.stringify({ to: "303", body: "ไปห้องสมุดกัน" }));
  assert.equal(last(A2, "pkletter:result")[1].ok, true);
  const C2 = mkPlayer(77, "303", "Genevra Ollivander");
  flush();
  assert.deepEqual(last(C2, "pkletter:owl")[1], { count: 1, from: "Monela Bellavors Madevir" });
  // เวลาเลื่อนไปข้างหน้าค้างไว้ (คูลดาวน์ของฉบับก่อนหน้าผ่านแล้ว)
  client.get("pkletter:claim")(C2);
  assert.equal(virt.get("letter").list(C2).length, 1);
});
test("bag full: owl stays, letters wait", () => {
  L.settings.maxInBag = 1; L.settings.cooldownSec = 0;
  clear(A); L.sendLetter(A, JSON.stringify({ to: "202", body: "ฉบับสอง" }));
  assert.equal(last(A, "pkletter:result")[1].ok, true);
  clear(B); client.get("pkletter:claim")(B);
  assert.equal(L.letters.pending["202"].length, 1);
  assert.equal(last(B, "pkletter:owl")[1].count, 1);
  assert.ok(last(B, "pkletter:msg")[1].msg.includes("เต็ม"));
});
test("discard from read page frees space, then G works", () => {
  const key = virt.get("letter").list(B)[0].key;
  clear(B); client.get("pkletter:discard")(B, JSON.stringify({ id: key }));
  assert.ok(last(B, "pkletter:close"));
  assert.equal(L.letters.inbox["202"].length, 0);
  client.get("pkletter:claim")(B);
  assert.equal(virt.get("letter").list(B)[0].label, "จดหมายที่ยังไม่เปิด จาก Monela Bellavors Madevir");
  L.settings.maxInBag = 20;
});
test("out of blank letters = cannot send", () => {
  bi(A).paper1 = 0;
  clear(A); L.sendLetter(A, JSON.stringify({ to: "202", body: "x" }));
  assert.equal(last(A, "pkletter:result")[1].ok, false);
});
test("body cleaning keeps line breaks, strips control chars", () => {
  assert.equal(L.cleanBody("  a\r\n\r\n\r\n\r\n\r\nb\u0007 "), "a\n\n\nb");
});
test("/lettercheck lines", () => {
  chat.length = 0; L.onChat(B, "/lettercheck", "lettercheck");
  const t = chat.filter(([id]) => id === 2).map(([, s]) => s).join("\n");
  assert.ok(t.includes("Portkey_Letter v1.6.0")); assert.ok(t.includes("เลข 202")); assert.ok(t.includes("ในกระเป๋า 1/20"));
  assert.ok(t.includes("โชว์จดหมายฉบับละช่อง ✅"));
});
test("data saved and reloaded (letters + name book)", () => {
  L.flushAll();
  const saved = JSON.parse(fs.readFileSync(path.join(DATA, "letters.json"), "utf8"));
  assert.equal(saved.inbox["202"].length, 1);
  const book = JSON.parse(fs.readFileSync(path.join(DATA, "book.json"), "utf8"));
  assert.equal(book["303"].name, "Genevra Ollivander");
});
test("no blank item in server: creates one named จดหมาย", () => {
  delete catalog.paper1; L.settings.itemId = "";
  assert.equal(L.blankId(), "letter_paper"); assert.equal(catalog.letter_paper.label, "จดหมาย");
});
test("no console errors", () => assert.deepEqual(errors, []));
console.log = (...a) => process.stdout.write(a.join(" ") + "\n");
console.log(`${pass} passed`);
