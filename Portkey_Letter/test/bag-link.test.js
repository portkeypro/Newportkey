// เทสต่อกับกระเป๋าจริง (Portkey_Bag 2.7.0 ใน vm): node Portkey_Letter/test/bag-link.test.js
// เขียน → ส่ง (หักจดหมาย 1 ใบ) → กด G → ช่องจดหมายในกระเป๋า → คลิกขวาอ่าน · ให้/ทิ้ง/ลาก ผ่านกระเป๋าไม่ได้
"use strict";
const assert = require("node:assert");
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const BAG = path.join(__dirname, "..", "..", "Portkey_Bag");
const LET = path.join(__dirname, "..");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pkletter-bag-"));
const resDir = path.join(tmp, "resources", "Portkey_Bag");
fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
fs.writeFileSync(path.join(resDir, "package.json"), "{}");
for (const f of ["items.json", "library.json"]) fs.copyFileSync(path.join(BAG, "defaults", f), path.join(resDir, "defaults", f));

fs.mkdirSync(path.join(resDir, "server"), { recursive: true });
fs.copyFileSync(path.join(BAG, "server", "economy.js"), path.join(resDir, "server", "economy.js"));
for (const f of ["pack.js", "gifts.js"]) fs.copyFileSync(path.join(BAG, "server", f), path.join(resDir, "server", f));

const exportsMap = {}, bagClient = new Map(), letClient = new Map(), letOn = new Map();
const players = [];
const mk = (id, cid, name) => ({ id, nickname: "n" + id, accountId: "acc" + id, cid, name, connected: true, sent: [], location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit(e, d) { this.sent.push([e, JSON.parse(d)]); } });
const A = mk(1, "101", "Monela Bellavors Madevir"), B = mk(2, "202", "Genevieve Sinclair Delacroix");
players.push(A, B);
const quiet = { log() {}, warn() {}, error: (...a) => errs.push(a.join(" ")) }; const errs = [];
const Exports = { register: (n, v) => { exportsMap.Portkey_Bag = v; }, get: (r) => { if (exportsMap[r]) return exportsMap[r]; throw new Error("no " + r); } };
const bagCtx = { require, process: { cwd: () => tmp, env: {} }, __dirname: path.join(resDir, "server"), console: quiet,
  setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON,
  Events: { on() {}, onClient: (n, f) => bagClient.set(n, f), emit() {} }, Exports, PlayerManager: { getAll: () => players }, Character: { create: () => ({}), destroy() {} } };
vm.runInNewContext(fs.readFileSync(path.join(BAG, "server", "main.js"), "utf8"), bagCtx);
vm.runInContext("startUp && startUp();", bagCtx);
const bag = exportsMap.Portkey_Bag;
assert.ok(bag && typeof bag.registerVirtualItems === "function", "bag api with registerVirtualItems");

const letMod = { exports: {} };
const letCtx = { require, module: letMod, process: { cwd: () => tmp, env: { PKLETTER_DATA_DIR: path.join(tmp, "data", "Portkey_Letter"), PKLETTER_BAG_DIR: resDir } }, __dirname: path.join(LET, "server"), console: quiet,
  setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON, Array, Object, String, Number,
  Events: { on: (n, f) => letOn.set(n, f), onClient: (n, f) => letClient.set(n, f) }, Exports, PlayerManager: { getAll: () => players },
  Chat: { sendToPlayer() {} }, Imports: { get: (n) => (n === "hmp-core" ? { characters: { active: (p) => ({ id: p.cid, name: p.name }) } } : null) } };
vm.runInNewContext(fs.readFileSync(path.join(LET, "server", "main.js"), "utf8"), letCtx);
const L = letMod.exports;
L.startUp();

let pass = 0;
const test = (n, f) => { f(); pass++; console.log("ok -", n); };
const view = (p) => { p.sent.length = 0; bagClient.get("pkbag:open")(p); return p.sent.find((x) => x[0] === "pkbag:ui")[1].data; };
const last = (p, ev) => p.sent.filter((x) => x[0] === ev).pop();

test("letter links to the real bag", () => assert.deepEqual(L.linkState(), { bagOk: true, virtualOk: true, retrying: false }));
const blank = L.blankId();
test("blank item จดหมาย exists in bag catalog", () => assert.equal(bag.item(blank).label, "จดหมาย"));
bag.give(A, blank, 2);
test("v1.1.0 letter images copied into the bag's image folder", () => {
  for (const f of ["letter-blank.webp", "letter-sealed.webp", "letter-open.webp"]) assert.ok(fs.existsSync(path.join(resDir, "ui", "img", "items", f)), f);
});
test("v1.1.0 template items exist in real bag catalog with library images", () => {
  assert.equal(bag.item("letter_sealed").label, "จดหมายที่ยังไม่เปิด"); assert.equal(bag.item("letter_sealed").image, "img/items/letter-sealed.webp");
  assert.equal(bag.item("letter_open").label, "จดหมายที่เปิดแล้ว"); assert.equal(bag.item("letter_open").image, "img/items/letter-open.webp");
  assert.equal(bag.item(blank).image, "img/items/letter-blank.webp");
});
test("right-click จดหมาย shows เขียนจดหมาย", () => {
  const it = view(A).items.find((x) => x.id === blank);
  assert.ok(it.cmds.some((c) => c.name === "เขียนจดหมาย" && c.key === "x:letter:write"), JSON.stringify(it.cmds));
});
test("clicking it opens the write page", () => {
  A.sent.length = 0; bagClient.get("pkbag:use")(A, { itemId: blank, cmd: "x:letter:write" });
  assert.equal(last(A, "pkletter:write")[1].me, "Monela Bellavors Madevir");
});
test("send takes 1 blank from the real bag", () => {
  A.sent.length = 0; letClient.get("pkletter:send")(A, JSON.stringify({ to: "202", body: "สวัสดี\n\nเจอกันที่ห้องโถง" }));
  assert.equal(last(A, "pkletter:result")[1].ok, true, JSON.stringify(last(A, "pkletter:result")));
  assert.equal(bag.count(A, blank), 1);
});
let vid;
test("after G the letter is its own slot in the real bag", () => {
  letClient.get("pkletter:claim")(B);
  const v = view(B).items.filter((x) => x.virtual);
  assert.equal(v.length, 1);
  vid = v[0].id;
  assert.match(vid, /^v:letter:[A-Za-z0-9_-]+$/);
  assert.equal(v[0].label, "จดหมายที่ยังไม่เปิด จาก Monela Bellavors Madevir");
  assert.equal(v[0].weight, 0); assert.equal(v[0].usable, false); assert.deepEqual(v[0].cmds, [{ key: "v:read", name: "อ่าน" }]);
  assert.equal(view(B).weight, 0, "letters add no weight");
});
test("right-click อ่าน opens the letter and the slot becomes เปิดแล้ว", () => {
  B.sent.length = 0; bagClient.get("pkbag:use")(B, { itemId: vid, cmd: "v:read" });
  assert.equal(last(B, "pkletter:read")[1].letter.body, "สวัสดี\n\nเจอกันที่ห้องโถง");
  assert.equal(view(B).items.find((x) => x.id === vid).label, "จดหมายที่เปิดแล้ว จาก Monela Bellavors Madevir");
});
test("v1.1.0 changing the template item in the bag changes the letter slot picture/name", () => {
  bag.setItem("letter_open", { image: "img/items/my-open.png", label: "จดหมายอ่านแล้ว", icon: "📜" });
  const it = view(B).items.find((x) => x.id.startsWith("v:letter:"));
  assert.equal(it.image, "img/items/my-open.png"); assert.equal(it.icon, "📜"); assert.ok(it.label.startsWith("จดหมายอ่านแล้ว จาก "), it.label);
  bag.setItem("letter_open", { image: "img/items/letter-open.webp", label: "จดหมายที่เปิดแล้ว", icon: "✉️" });
});
test("give / drop / hotbar / move of a letter slot are refused, nothing breaks", () => {
  B.sent.length = 0;
  bagClient.get("pkbag:drop")(B, { itemId: vid, qty: 1 });
  bagClient.get("pkbag:give")(B, { itemId: vid, sid: 1, qty: 1 });
  bagClient.get("pkbag:hot")(B, { itemId: vid, slot: 0 });
  bagClient.get("pkbag:move")(B, { itemId: vid, to: 0 });
  bagClient.get("pkbag:fav")(B, { itemId: vid });
  const msgs = B.sent.filter((x) => x[0] === "pkbag:msg").map((x) => x[1]);
  assert.ok(msgs.length >= 2 && msgs.every((m) => m.ok === false), JSON.stringify(msgs));
  assert.equal(view(B).items.filter((x) => x.virtual).length, 1);
  assert.equal(L.letters.inbox["202"].length, 1);
});
test("someone else cannot use my letter id", () => {
  A.sent.length = 0; bagClient.get("pkbag:use")(A, { itemId: vid, cmd: "v:read" });
  assert.ok(!last(A, "pkletter:read"));
});
test("custom slot layout: letters keep a slot (Portkey_Bag 2.8.0: letters are arranged like other items)", () => {
  bag.give(B, "water", 1);
  bagClient.get("pkbag:move")(B, { itemId: "water", to: 3 });
  const d = view(B);
  const v = d.items.find((x) => x.virtual);
  if (d.custom) assert.ok(v.slot < 9999 && v.slot !== d.items.find((x) => x.id === "water").slot, JSON.stringify(v));
  else assert.ok(v);
});
test("bag still works when Portkey_Letter stops (provider removed)", () => {
  letOn.get("resourceStop")("Portkey_Letter");
  assert.equal(view(B).items.filter((x) => x.virtual).length, 0);
  B.sent.length = 0; bagClient.get("pkbag:use")(B, { itemId: vid, cmd: "v:read" });
  assert.equal(last(B, "pkbag:msg")[1].ok, false);
});
test("no console errors", () => assert.deepEqual(errs, []));
console.log(`${pass} passed`);
