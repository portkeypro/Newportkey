// เทส v2.9.0 ช่องหน้าล็อก (บัตร › สมุด › ไม้ › ของโปรด) · ของทั่วไปวางทับไม่ได้ · ของโปรดสลับกันเอง: node Portkey_Bag/test/v290.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : JSON.stringify(info)); } };
function boot(look) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bag290-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const out = [], handlers = {}, apis = {};
  const p = { id: 1, nickname: "P", accountId: "a1", house: "Gryffindor", location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit: (e, d) => out.push([e, JSON.parse(d)]) };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { f(); return 0; }, clearTimeout() {}, Date, Math, JSON,
    Events: { on() {}, onClient: (n, f) => { handlers[n] = f; }, emit() {} }, Exports: { get: () => { throw new Error("no"); }, register: (n, a) => { apis[n] = a; } },
    PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  const R = (c) => vm.runInContext(c, ctx);
  if (look) R(`settings.look = Object.assign(settings.look || {}, ${JSON.stringify(look)});`);
  const api = apis.api;
  // ของเฉพาะตัวแบบที่ Portkey_Book / Portkey_studenid / Portkey_Letter ส่งมา
  api.registerVirtualItems("letter", { list: () => [{ key: "L1", label: "จดหมายจากแม่", icon: "✉️", category: "", cmds: [{ key: "read", name: "อ่าน" }] }], run() {} });
  api.registerVirtualItems("studenid", { list: () => [{ key: "card", label: "บัตรนักเรียน", icon: "🪪", category: "", cmds: [] }], run() {} });
  api.registerVirtualItems("book", { list: () => [{ key: "book", label: "สมุดเวทมนตร์", icon: "📖", category: "", cmds: [] }], run() {} });
  api.registerVirtualItems("school", { list: () => [{ key: "wand", label: "ไม้กายสิทธิ์", icon: "🪄", category: "", cmds: [] }], run() {} });
  const a = R(`acct`)(p); a.items = { water: 3, rice: 1 }; a.fav = [];
  R(`openBags`).add(p.id);
  const view = () => { out.length = 0; R(`openBag`)(p); return out.find((e) => e[0] === "pkbag:ui")[1].data; };
  const c = (n, d) => { handlers[n](p, d); };
  return { R, a, view, c, p };
}
{
  const S = boot();
  S.a.items.apple = 2;
  S.c("pkbag:fav", { itemId: "water" });
  S.c("pkbag:fav", { itemId: "v:letter:L1" });
  let v = S.view();
  const order = () => S.view().items.map((x) => x.id);
  ok("head = card, book, wand, water, letter", JSON.stringify(order().slice(0, 5)) === JSON.stringify(["v:studenid:card", "v:book:book", "v:school:wand", "water", "v:letter:L1"]), order());
  ok("headN = 5", v.headN === 5);
  // ของล็อกขยับไม่ได้
  S.c("pkbag:move", { itemId: "v:school:wand", to: 12 });
  ok("locked wand can't be moved", order()[2] === "v:school:wand" && !S.a.slots, order());
  S.c("pkbag:move", { itemId: "v:book:book", swap: "rice" });
  ok("locked book can't be swapped out", order()[1] === "v:book:book" && !S.a.slots);
  // ของทั่วไปวางทับกลุ่มหน้าไม่ได้
  S.c("pkbag:move", { itemId: "rice", swap: "v:studenid:card" });
  ok("normal item can't swap onto locked", order()[0] === "v:studenid:card" && !S.a.slots, order());
  S.c("pkbag:move", { itemId: "rice", swap: "water" });
  ok("normal item can't swap onto favourite", order()[3] === "water" && !S.a.slots, order());
  S.c("pkbag:move", { itemId: "rice", to: 4 });
  ok("normal item can't drop into head index", order()[4] === "v:letter:L1" && !S.a.slots, order());
  // ของทั่วไปลากจัดในส่วนหลังได้
  S.c("pkbag:move", { itemId: "rice", to: 10 });
  v = S.view();
  ok("normal item to slot 10 ok", v.items.find((x) => x.id === "rice").slot === 10, v.items.map((x) => [x.id, x.slot]));
  S.c("pkbag:move", { itemId: "apple", swap: "rice" });
  v = S.view();
  ok("normal swap in rest ok", v.items.find((x) => x.id === "apple").slot === 10, v.items.map((x) => [x.id, x.slot]));
  // ของโปรดสลับกันเองได้
  S.c("pkbag:move", { itemId: "v:letter:L1", swap: "water" });
  ok("favourites swap with each other", JSON.stringify(order().slice(3, 5)) === JSON.stringify(["v:letter:L1", "water"]) && S.a.fav[0] === "v:letter:L1", order());
  S.c("pkbag:move", { itemId: "water", to: 3 });
  ok("favourite drop on favourite index swaps", JSON.stringify(order().slice(3, 5)) === JSON.stringify(["water", "v:letter:L1"]), order());
  // ของโปรดออกจากกลุ่มไม่ได้ และไปทับของล็อกไม่ได้
  S.c("pkbag:move", { itemId: "water", to: 15 });
  ok("favourite can't leave the group by drag", order()[3] === "water", order());
  S.c("pkbag:move", { itemId: "water", swap: "v:book:book" });
  ok("favourite can't swap onto locked", order()[1] === "v:book:book" && order()[3] === "water", order());
  // กด ⭐ เพิ่ม = ต่อท้ายกลุ่มของโปรด
  const before = S.view().items.find((x) => x.id === "apple").slot;
  S.c("pkbag:fav", { itemId: "apple" });
  v = S.view();
  ok("new favourite goes to end of fav group", v.items[5].id === "apple" && v.headN === 6, v.items.map((x) => x.id));
  ok("layout behind stays (rice slot kept relative)", v.items.find((x) => x.id === "rice").slot > 5, v.items.map((x) => [x.id, x.slot]));
  // เอา ⭐ ออก = ลงมาต่อหลังกลุ่มหน้า
  S.c("pkbag:fav", { itemId: "apple" });
  v = S.view();
  ok("unfavourite drops right after head", v.items.find((x) => x.id === "apple").slot === v.headN, v.items.map((x) => [x.id, x.slot]));
  ok("no duplicate ids", new Set(v.items.map((x) => x.id)).size === v.items.length);
  void before;
}
{
  // ข้อมูลเก่าจาก 2.8.0 (a.slots มีสมุด/บัตรอยู่หน้า) -> ไม่มีช่องว่างแปลกหลังกลุ่มหน้า
  const S = boot();
  S.a.slots = ["v:book:book", "v:studenid:card", "water", null, "rice"];
  const v = S.view();
  const sl = Object.fromEntries(v.items.map((x) => [x.id, x.slot]));
  ok("old 2.8.0 slots: head first then water right after", sl["v:studenid:card"] === 0 && sl["v:school:wand"] === 2 && sl.water === 3 && sl.rice === 5, sl);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
