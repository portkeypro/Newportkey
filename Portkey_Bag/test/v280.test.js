// เทส v2.8.0 🧹 จัดกระเป๋า · ของเฉพาะตัวกดโปรด/ลากได้ (ปรับตามกฎช่องหน้าล็อกของ v2.9.0): node Portkey_Bag/test/v280.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : JSON.stringify(info)); } };
function boot(look) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bag280-"));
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
  let v = S.view();
  const ids = v.items.map((x) => x.id);
  ok("auto order: 🪪 บัตร › 📖 สมุด › 🪄 ไม้ first (no fav needed)", ids[0] === "v:studenid:card" && ids[1] === "v:book:book" && ids[2] === "v:school:wand", ids);
  ok("all items + virtual shown", ids.length === 6 && ids.includes("v:letter:L1"), ids);
  ok("headN = 3 locked", v.headN === 3, v.headN);
  ok("pinned flag on locked items", v.items.filter((x) => x.pinned).length === 3);
  S.c("pkbag:fav", { itemId: "v:letter:L1" });
  v = S.view();
  ok("virtual item can be favourite", v.items.find((x) => x.id === "v:letter:L1").fav === true);
  ok("favourite comes right after locked", v.items[3].id === "v:letter:L1" && v.headN === 4, v.items.map((x) => x.id));
  S.c("pkbag:fav", { itemId: "v:nope:x" });
  ok("fav of virtual item you don't have is ignored", !S.a.fav.includes("v:nope:x"));
  S.c("pkbag:fav", { itemId: "water" });
  v = S.view();
  ok("favourites keep the order they were starred", v.items[3].id === "v:letter:L1" && v.items[4].id === "water", v.items.map((x) => x.id));
  // ลากของทั่วไปไปช่องที่ 10
  S.c("pkbag:move", { itemId: "rice", to: 9 });
  v = S.view();
  ok("drag normal item: slot remembered", v.custom === true && v.items.find((x) => x.id === "rice").slot === 9, v.items.map((x) => [x.id, x.slot]));
  ok("saved in player data (a.slots, only part after the locked group)", S.a.slots.includes("rice") && !S.a.slots.includes("v:studenid:card"), S.a.slots);
  // ของใหม่ต่อท้าย ไม่แทรกช่องที่จัด
  S.a.items.apple = 1;
  v = S.view();
  const s2 = Object.fromEntries(v.items.map((x) => [x.id, x.slot]));
  ok("new item goes after arranged slots", s2.apple > s2.rice, s2);
  // 🧹 จัดกระเป๋า = reset
  S.c("pkbag:move", { reset: true });
  v = S.view();
  ok("🧹 sort: custom off, locked first again", !v.custom && v.items[0].id === "v:studenid:card" && v.items[1].id === "v:book:book" && !S.a.slots, v.items.map((x) => x.id));
}
{
  const S = boot({ itemDrag: false });
  S.c("pkbag:move", { itemId: "rice", to: 9 });
  ok("drag off by admin: move ignored", !S.a.slots);
  S.c("pkbag:fav", { itemId: "v:book:book" });
  ok("drag off: favourite still works", S.a.fav.includes("v:book:book"));
  S.c("pkbag:move", { reset: true });
  ok("drag off: 🧹 still works (no error)", S.view().items[0].id === "v:studenid:card");
}
{
  // ไม่มีบัตร/สมุด/ไม้: ไอเท็มโปรดขึ้นก่อน แล้วตามหมวด
  const S = boot();
  S.R(`virtualItems.delete("book"); virtualItems.delete("studenid"); virtualItems.delete("school");`);
  S.c("pkbag:fav", { itemId: "rice" });
  const v = S.view();
  ok("no locked items: favourite first", v.items[0].id === "rice" && v.headN === 1, v.items.map((x) => x.id));
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
