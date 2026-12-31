// เทส v2.28.0 กระเป๋าแยกเก็บของ (หน้าต่างแยก): node Portkey_Bag/test/v2280.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : JSON.stringify(info)); } };
function boot() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bag2280-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const out = [], handlers = {}, apis = {}, ev = {}, said = [];
  const mk = (id, acc) => ({ id, nickname: "P" + id, accountId: acc, location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit: (e, d) => out.push([id, e, JSON.parse(d)]) });
  const p = mk(1, "a1"), q = mk(2, "a2");
  const fakeAdmin = { registerPage: () => true, can: () => true, log: () => {}, notify: (pl, t, good) => said.push([t, good]), sidOf: (x) => x.id + 100,
    findPlayer: (sid) => [p, q].find((x) => x.id + 100 === Number(sid)) || null, outranks: () => true, pageEvent: () => {}, release: () => {}, hold: () => {},
    refreshPage: () => {}, registerPerms: () => {}, menuKey: () => "home", sendToAdminUI: () => {} };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { f(); return 0; }, clearTimeout() {}, Date, Math, JSON,
    Events: { on: (n, f) => { (ev[n] = ev[n] || []).push(f); }, onClient: (n, f) => { handlers[n] = f; }, emit() {} },
    Exports: { get: (r) => { if (r === "sixski-admin") return fakeAdmin; throw new Error("no"); }, register: (n, a) => { apis[n] = a; } },
    PlayerManager: { getAll: () => [p, q] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  const R = (c) => vm.runInContext(c, ctx);
  return { R, p, q, out, handlers, apis, ev, said };
}
const S = boot(), { R, p, q, out } = S;
// เป้นักเดินทางแบบที่ pack.js สร้าง (สแตคละ 1 · ยังไม่มีความจุ)
S.apis.api.ensureItem("travel_pack", { label: "เป้นักเดินทาง", icon: "🎒", maxStack: 1 });
R(`catalog.water.weight = 2; catalog.water.maxStack = 50; catalog.rice.weight = 1; catalog.rice.maxStack = 50;`);
R(`catalog.pouch = { label: "ถุงผ้า", icon: "👝", image: "", desc: "", category: "other", weight: 1, maxStack: 1, cmds: [] };`);
R(`storeSetup()`);
ok("travel_pack set up: cap 100, weight 1, stack 1", R(`catalog.travel_pack.bagCap === 100 && catalog.travel_pack.weight === 1 && catalog.travel_pack.maxStack === 1 && settings.storeInit === true`));
R(`catalog.travel_pack.bagCap = 60`); R(`storeSetup()`);
ok("setup runs once (admin change kept)", R(`catalog.travel_pack.bagCap`) === 60);
R(`catalog.travel_pack.bagCap = 100`);
const a = R(`acct`)(p); a.items = { water: 30, rice: 10, travel_pack: 1 }; a.fav = []; a.hot = ["water", null, null, null, null];
R(`openBags`).add(p.id);
const view = () => { out.length = 0; R(`openBag`)(p); return out.find((e) => e[0] === 1 && e[1] === "pkbag:ui")[2].data; };
const c = (n, d, who = p) => S.handlers[n](who, d);
const lastMsg = () => { const m = out.filter((e) => e[0] === 1 && e[1] === "pkbag:msg").pop(); return m ? m[2] : null; };

let v = view();
const pk = v.items.find((x) => x.id === "travel_pack");
ok("bag item has 👜 เปิดกระเป๋า first", pk && pk.cmds[0] && pk.cmds[0].key === "bag:open" && pk.cmds[0].name.includes("เปิดกระเป๋า") && pk.bag === true, pk);
ok("no sub window before opening", v.subBag === null);
c("pkbag:use", { itemId: "travel_pack", cmd: "bag:open" });
v = view();
ok("open shows sub window: cap 100, empty, 20 cells", v.subBag && v.subBag.id === "travel_pack" && v.subBag.cap === 100 && v.subBag.weight === 0 && v.subBag.items.length === 0 && v.subBag.cells === 20, v.subBag);
// ย้ายเข้า
const w0 = v.weight;
c("pkbag:store", { bag: "travel_pack", itemId: "water", qty: 30, dir: "in" });
v = view();
ok("move 30 water in: main loses, sub has 30", !("water" in a.items) && v.subBag.items[0].id === "water" && v.subBag.items[0].count === 30 && v.subBag.weight === 60, v.subBag);
ok("main weight drops by 60 (store not counted)", v.weight === w0 - 60, [w0, v.weight]);
ok("hotbar slot emptied when item fully moved", a.hot[0] === null);
ok("stored item isn't in main items list", !v.items.some((x) => x.id === "water"));
// เกินความจุ
c("pkbag:store", { bag: "travel_pack", itemId: "rice", qty: 10, dir: "in" });
v = view();
ok("rice 10 fits (70/100)", v.subBag.weight === 70 && !("rice" in a.items));
a.items.rice = 40;
c("pkbag:store", { bag: "travel_pack", itemId: "rice", qty: 40, dir: "in" });
ok("over capacity refused with room message", a.items.rice === 40 && /เต็ม/.test(lastMsg().msg) && /30/.test(lastMsg().msg) && lastMsg().ok === false, lastMsg());
// สแตคในกระเป๋า
R(`catalog.rice.maxStack = 12`);
c("pkbag:store", { bag: "travel_pack", itemId: "rice", qty: 5, dir: "in" });
ok("stack limit inside bag", a.items.rice === 40 && /สแตค/.test(lastMsg().msg), lastMsg());
R(`catalog.rice.maxStack = 50`);
// ของเฉพาะตัว / กระเป๋าในกระเป๋า
c("pkbag:store", { bag: "travel_pack", itemId: "v:studenid:card", qty: 1, dir: "in" });
ok("virtual items refused", /บัตรนักเรียน/.test(lastMsg().msg) && lastMsg().ok === false);
a.items.pouch = 1; R(`catalog.pouch.bagCap = 30`);
c("pkbag:store", { bag: "travel_pack", itemId: "pouch", qty: 1, dir: "in" });
ok("bag inside bag refused", a.items.pouch === 1 && /กระเป๋าไว้ในกระเป๋า/.test(lastMsg().msg));
c("pkbag:store", { bag: "rice", itemId: "water", qty: 1, dir: "in" });
ok("non-bag target refused", /ไม่ใช่กระเป๋า/.test(lastMsg().msg));
c("pkbag:store", { bag: "travel_pack", itemId: "water", qty: 0, dir: "in" });
ok("qty 0 refused", lastMsg().ok === false);
// ใช้ของในกระเป๋าแยกไม่ได้
c("pkbag:use", { itemId: "water" });
ok("can't use stored item", lastMsg().ok === false && R(`acct`)(p).store.travel_pack.water === 30, lastMsg());
// กระเป๋าที่มีของ ทิ้ง / ให้ / ขาย (api.take) ไม่ได้
c("pkbag:drop", { itemId: "travel_pack", qty: 1 });
ok("can't drop non-empty bag", a.items.travel_pack === 1 && /เอาของออก/.test(lastMsg().msg), lastMsg());
R(`settings.moneyRangeM = 999`);
c("pkbag:give", { itemId: "travel_pack", qty: 1, sid: 102 });
ok("can't give non-empty bag", a.items.travel_pack === 1 && !(R(`acct`)(q).items.travel_pack > 0) && /เอาของออก/.test(lastMsg().msg), lastMsg());
ok("api.take can't remove non-empty bag", S.apis.api.take(p, "travel_pack", 1) === false && a.items.travel_pack === 1);
// เปิดใบใหม่ = ใบเดิมปิด (ทีละใบ)
c("pkbag:use", { itemId: "pouch", cmd: "bag:open" });
v = view();
ok("opening another bag swaps the window", v.subBag.id === "pouch" && v.subBag.cap === 30 && v.subBag.cells === 10, v.subBag);
c("pkbag:store", { bag: "pouch", itemId: "rice", qty: 5, dir: "in" });
ok("each bag has its own storage", R(`acct`)(p).store.pouch.rice === 5 && R(`acct`)(p).store.travel_pack.rice === 10);
c("pkbag:use", { itemId: "travel_pack", cmd: "bag:open" });
// ย้ายกลับ
c("pkbag:store", { bag: "travel_pack", itemId: "water", qty: 12, dir: "out" });
v = view();
ok("move 12 water back", a.items.water === 12 && v.subBag.items.find((x) => x.id === "water").count === 18 && v.subBag.weight === 46, v.subBag);
c("pkbag:store", { bag: "travel_pack", itemId: "water", qty: 99, dir: "out" });
ok("out more than inside refused", a.items.water === 12 && lastMsg().ok === false);
// กระเป๋าหลักเต็มตอนย้ายกลับ
const left = R(`settings.maxWeight`) - R(`weightOf`)(a);
R(`catalog.water.maxStack = 999`); a.items.water += Math.floor(left / 2);
c("pkbag:store", { bag: "travel_pack", itemId: "water", qty: 18, dir: "out" });
ok("out refused when main bag too heavy", /ย้ายกลับไม่ได้/.test(lastMsg().msg) && R(`acct`)(p).store.travel_pack.water === 18, lastMsg());
a.items.water = 12;
c("pkbag:store", { bag: "travel_pack", itemId: "water", qty: 18, dir: "out" });
c("pkbag:store", { bag: "travel_pack", itemId: "rice", qty: 10, dir: "out" });
v = view();
ok("bag emptied", v.subBag.items.length === 0 && v.subBag.weight === 0 && a.items.water === 30);
// ว่างแล้วทิ้งได้ · หน้าต่างปิดเอง · ไม่จดของว่างค้าง
c("pkbag:drop", { itemId: "travel_pack", qty: 1 });
v = view();
ok("empty bag can be dropped, window closes", !("travel_pack" in a.items) && v.subBag === null && !(a.store && "travel_pack" in a.store), a.store);
// ปิดหน้าต่าง / ปิดกระเป๋า
c("pkbag:use", { itemId: "pouch", cmd: "bag:open" });
ok("pouch opened", view().subBag.id === "pouch");
c("pkbag:subClose", {});
ok("✕ closes sub window", view().subBag === null);
c("pkbag:use", { itemId: "pouch", cmd: "bag:open" });
c("pkbag:closed", {});
R(`openBags`).add(p.id);
ok("closing main bag closes sub", view().subBag === null);
// ข้อมูลผูกกับตัวละคร: บัญชีเดิมเข้าใหม่ (player id ใหม่) ของยังอยู่
const p2 = { ...p, id: 77 };
ok("store kept per character (new player id)", R(`acct`)(p2).store.pouch.rice === 5);
// เลิกใช้ไอเท็ม: ของในกระเป๋าเปลี่ยนรหัสด้วย
R(`catalog.rice2 = { label: "ข้าว2", icon: "🍚", image: "", desc: "", category: "other", weight: 1, maxStack: 50, cmds: [] };`);
S.apis.api.retireItems({ rice: "rice2" });
ok("retireItems converts stored items", R(`acct`)(p).store.pouch.rice2 === 5 && !("rice" in R(`acct`)(p).store.pouch), R(`acct`)(p).store);
// แอดมินตั้งความจุ
const act = (n, d) => R("extActions")[n](p, d);
act("itemSave", { id: "rice2", bagCap: 40 });
ok("itemSave sets bagCap and forces stack 1", R(`catalog.rice2.bagCap`) === 40 && R(`catalog.rice2.maxStack`) === 1);
act("itemSave", { id: "rice2", bagCap: 0, maxStack: 20 });
ok("bagCap 0 = normal item again", R(`catalog.rice2.bagCap`) === 0 && R(`catalog.rice2.maxStack`) === 20);
act("itemSave", { id: "rice2", bagCap: 999999 });
ok("bagCap clamped", R(`catalog.rice2.bagCap`) === 10000);
act("itemSave", { id: "rice2", bagCap: 0 });
// /bagstore
S.said.length = 0;
for (const f of S.ev.chatCommand || []) f(p, "/bagstore", "bagstore", []);
ok("/bagstore lists bags", S.said.some(([t]) => /กระเป๋าแยก: 1 ใบ/.test(t)) && S.said.some(([t]) => /ถุงผ้า: 5 \/ 30/.test(t)), S.said);
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
