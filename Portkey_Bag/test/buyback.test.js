// เทสร้านรับซื้อของ (v1.5.0): node Portkey_Bag/test/buyback.test.js
// จำลองเซิร์ฟด้วย vm · DATA_DIR ชี้ไปโฟลเดอร์ชั่วคราว ไม่แตะข้อมูลจริง
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.stack.split("\n").slice(0, 2).join(" ")); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };

function world() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bag-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const client = {}, logs = [], adminLog = [], players = [];
  const host = {
    registerPage: () => true, can: () => true, log: (type, a, tg, d) => adminLog.push({ type, d }), notify: () => {}, sidOf: (p) => p.id,
    findPlayer: () => null, outranks: () => true, pageEvent: () => {}, release: () => {}, refreshPage: () => {}, registerPerms: () => {}, menuKey: () => "home",
  };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: (f) => { f(); return 0; }, clearTimeout: () => {}, Date, Math, JSON,
    Events: { on: () => {}, onClient: (n, f) => { client[n] = f; }, emit: () => {} },
    Exports: { get: (r) => (r === "sixski-admin" ? host : null), register: () => {}, set: () => {} },
    PlayerManager: { getAll: () => players },
    Character: { create: () => ({ setVirtualWorld() {} }), destroy: () => {}, isAllowed: () => true },
  };
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  const mkP = (id, at) => { const out = []; const p = { id, nickname: "P" + id, accountId: "acc" + id, location: () => ({ ...at, yaw: 0, areaId: "Overland" }), emit: (e, d) => out.push([e, JSON.parse(d)]) }; p.out = out; players.push(p); return p; };
  const run = (code) => vm.runInContext(code, ctx);
  run(`catalog.fang = { label: "Fang", icon: "🦷", weight: 0.1, maxStack: 50 }; catalog.silk = { label: "Silk", icon: "🕸️", weight: 0.1, maxStack: 50 };`);
  return { ctx, client, logs, adminLog, mkP, run };
}
const last = (p, ev) => { const x = p.out.filter((e) => e[0] === ev).pop(); return x && x[1]; };
function setup(buyback, opts = {}) {
  const w = world();
  const admin = w.mkP(1, { x: 0, y: 0, z: 0 });
  w.run(`shopsData.list.push({ id: "s1", name: "Shop", npc: "X", x: 0, y: 0, z: 0, areaId: "Overland", stock: ${JSON.stringify(opts.stock || [])}, signCfg: {} })`);
  const msg = w.run(`extActions.shopEdit`)(admin, { id: "s1", buyback });
  const p = w.mkP(2, opts.far ? { x: 99999, y: 0, z: 0 } : { x: 50, y: 0, z: 0 });
  const a = w.run(`acct`)(p); a.money = 0; a.items = { fang: 10, silk: 3 };
  return { w, p, a, msg };
}

t("shopEdit saves cleaned buyback (unknown item dropped, duplicates dropped, numbers clamped)", () => {
  const { w, msg } = setup([{ itemId: "fang", price: 12.7, dayLimit: -3 }, { itemId: "ghost", price: 5 }, { itemId: "fang", price: 99 }, { itemId: "silk", price: "8", dayLimit: "4" }]);
  eq(msg, "บันทึกร้าน Shop");
  eq(w.run(`JSON.stringify(shopsData.list[0].buyback)`), JSON.stringify([{ itemId: "fang", price: 12, dayLimit: 0 }, { itemId: "silk", price: 8, dayLimit: 4 }]));
});
t("sell 3 → items taken, money added, log written, shop view refreshed", () => {
  const { w, p, a } = setup([{ itemId: "fang", price: 5 }]);
  w.run(`openShops`).set(p.id, "s1");
  w.client["pkbag:sell"](p, { shopId: "s1", itemId: "fang", qty: 3 });
  eq(a.items.fang, 7); eq(a.money, 15);
  eq(last(p, "pkbag:msg").msg, "ขายFang x3 (+15 ซิกเกิ้ล)");
  const lg = w.adminLog.find((x) => x.type === "sell"); eq(lg.d.qty, 3); eq(lg.d.got, 15);
  const ui = last(p, "pkbag:ui"); eq(ui.view, "shop"); eq(ui.data.buyback[0].have, 7);
});
t("sell all", () => {
  const { w, p, a } = setup([{ itemId: "fang", price: 2 }]);
  w.client["pkbag:sell"](p, { shopId: "s1", itemId: "fang", qty: "all" });
  eq(a.items.fang, undefined); eq(a.money, 20);
});
t("sell more than you have → sells what you have, says so", () => {
  const { w, p, a } = setup([{ itemId: "silk", price: 1 }]);
  w.client["pkbag:sell"](p, { shopId: "s1", itemId: "silk", qty: 9 });
  eq(a.items.silk, undefined); eq(a.money, 3);
  if (!/ขายได้แค่ 3 ชิ้น/.test(last(p, "pkbag:msg").msg)) throw new Error(last(p, "pkbag:msg").msg);
});
t("day limit caps and then blocks", () => {
  const { w, p, a } = setup([{ itemId: "fang", price: 1, dayLimit: 4 }]);
  w.client["pkbag:sell"](p, { shopId: "s1", itemId: "fang", qty: 3 });
  w.client["pkbag:sell"](p, { shopId: "s1", itemId: "fang", qty: "all" });
  eq(a.items.fang, 6); eq(a.money, 4);
  if (!/ครบจำนวนต่อวัน/.test(last(p, "pkbag:msg").msg)) throw new Error(last(p, "pkbag:msg").msg);
  w.client["pkbag:sell"](p, { shopId: "s1", itemId: "fang", qty: 1 });
  eq(last(p, "pkbag:alert").title, "ขายครบแล้ววันนี้"); eq(a.items.fang, 6);
  eq(w.run(`shopView`)(w.run(`shopsData.list[0]`), p).buyback[0].left, 0);
});
t("day limit resets on a new day", () => {
  const { w, p, a } = setup([{ itemId: "fang", price: 1, dayLimit: 2 }]);
  w.client["pkbag:sell"](p, { shopId: "s1", itemId: "fang", qty: 2 });
  a.sold.day = "2000-01-01";
  w.client["pkbag:sell"](p, { shopId: "s1", itemId: "fang", qty: 2 });
  eq(a.items.fang, 6);
});
t("too far from shop → refused, nothing changes", () => {
  const { w, p, a } = setup([{ itemId: "fang", price: 5 }], { far: true });
  w.client["pkbag:sell"](p, { shopId: "s1", itemId: "fang", qty: 1 });
  eq(last(p, "pkbag:msg").msg, "ต้องอยู่ที่ร้านถึงจะขายได้"); eq(a.items.fang, 10); eq(a.money, 0);
});
t("item the shop does not buy → refused", () => {
  const { w, p, a } = setup([{ itemId: "fang", price: 5 }]);
  w.client["pkbag:sell"](p, { shopId: "s1", itemId: "silk", qty: 1 });
  eq(last(p, "pkbag:msg").msg, "ร้านนี้ไม่รับซื้อของนี้"); eq(a.items.silk, 3);
});
t("none in bag → alert", () => {
  const { w, p, a } = setup([{ itemId: "fang", price: 5 }]);
  a.items = {};
  w.client["pkbag:sell"](p, { shopId: "s1", itemId: "fang", qty: 1 });
  eq(last(p, "pkbag:alert").title, "ไม่มีของ");
});
t("unknown shop → message + console warn", () => {
  const { w, p } = setup([]);
  w.client["pkbag:sell"](p, { shopId: "nope", itemId: "fang", qty: 1 });
  eq(last(p, "pkbag:msg").msg, "ไม่พบร้านนี้");
  if (!w.logs.some((l) => /^W \[Portkey_Bag\] sell: shop nope not found/.test(l))) throw new Error("no warn");
});
t("deleting an item removes it from buyback", () => {
  const { w } = setup([{ itemId: "fang", price: 5 }, { itemId: "silk", price: 1 }]);
  w.run(`extActions.catalogDelete`)(w.run(`PlayerManager.getAll()[0]`), { id: "fang" });
  eq(w.run(`shopsData.list[0].buyback.map((x) => x.itemId)`), ["silk"]);
});
t("sign under-line says รับซื้อของ for a buy-only shop", () => {
  const { w } = setup([{ itemId: "fang", price: 5 }]);
  eq(w.run(`signOf(shopsData.list[0]).sub`), "รับซื้อของ");
  const s2 = setup([{ itemId: "fang", price: 5 }], { stock: [{ itemId: "silk", price: 1, limited: false, qty: 0 }] });
  eq(s2.w.run(`signOf(shopsData.list[0]).sub`), "ซื้อของ");
});
t("buying still works", () => {
  const { w, p, a } = setup([], { stock: [{ itemId: "silk", price: 2, limited: false, qty: 0 }] });
  a.money = 10;
  w.client["pkbag:buy"](p, { shopId: "s1", itemId: "silk", qty: 2 });
  eq(a.items.silk, 5); eq(a.money, 6);
});
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
