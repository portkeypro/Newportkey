// เทสฝั่งผู้เล่น Portkey_Shop v1.0.0 + Portkey_Bag 2.1.0: node Portkey_Shop/test/client.test.js
// ปุ่ม E เปิดร้านใกล้สุด · ไม่เปิดตอนหน้าต่างอื่นเปิดอยู่ · หน้าร้านส่ง ซื้อ/ขาย ไปเซิร์ฟ · กระเป๋าไม่เปิดซ้อนหน้าร้าน
const vm = require("vm"), fs = require("fs"), path = require("path");
const SHOP = path.join(__dirname, ".."), BAG = path.join(SHOP, "..", "Portkey_Bag");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };

// Events.emit ในเครื่องผู้เล่นส่งถึงทุก resource (เหมือนเกม)
const local = {};
function client(dir) {
  const h = {}, keys = {}, sent = [], views = [], webOn = {}, webEmits = [];
  const ctx = {
    console: { log() {}, warn() {}, error() {} }, JSON, Math, Date, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
    Events: { on: (n, f) => { h[n] = f; (local[n] = local[n] || []).push(f); }, emit: (n, d) => (local[n] || []).forEach((f) => f(d)), emitServer: (n, d) => sent.push([n, d]) },
    Web: { createView: (url, o) => { views.push([url, o]); return views.length; }, emit: (id, n, d) => webEmits.push([id, n, d]), on: (id, n, f) => { webOn[`${id}:${n}`] = f; }, destroyView() {}, getScreenSize: () => ({ width: 1920, height: 1080 }) },
    Key: { bind: (k, st, f) => { if (typeof st === "function") keys[k] = st; else if (st === "down") keys[k] = f; }, unbind: (k) => { delete keys[k]; } },
    Camera: { capture: () => null }, LocalPlayer: { getPosition: () => ({ x: 100, y: 0, z: 0 }) }, Game: { notify() {} },
  };
  vm.runInNewContext(fs.readFileSync(path.join(dir, "client", "main.js"), "utf8"), ctx);
  return { h, keys, sent, views, webOn, webEmits };
}
const shop = client(SHOP), bag = client(BAG);
ok("bag no longer binds E", !bag.keys.e && !!bag.keys.f5, Object.keys(bag.keys).join(","));
ok("shop binds E", !!shop.keys.e);
shop.h["pkshop:me"](JSON.stringify({ key: "e", shopRangeCm: 400, shops: [{ id: "far", x: 9999, y: 0, z: 0, sign: null }, { id: "s1", x: 0, y: 0, z: 0, sign: null }] }));
shop.keys.e();
ok("E opens the nearest shop in range", JSON.stringify(shop.sent.pop()) === JSON.stringify(["pkshop:open", { id: "s1" }]));
shop.h["pkshop:ui"](JSON.stringify({ data: { id: "s1", stock: [], buy: [] } }));
const v = shop.views.find((x) => /shop\.html$/.test(x[0]));
ok("shop window opened from Portkey_Shop/ui", v && v[0] === "fw://resources/Portkey_Shop/ui/shop.html" && v[1].focus === true, JSON.stringify(shop.views));
const vid = shop.views.indexOf(v) + 1;
shop.webOn[`${vid}:pk:buy`](JSON.stringify({ shopId: "s1", itemId: "w", qty: 2 }));
shop.webOn[`${vid}:pk:sell`]({ shopId: "s1", itemId: "w", qty: "all" });
ok("buy / sell go to the server as pkshop:*", JSON.stringify(shop.sent.slice(-2)) === JSON.stringify([["pkshop:buy", { shopId: "s1", itemId: "w", qty: 2 }], ["pkshop:sell", { shopId: "s1", itemId: "w", qty: "all" }]]), JSON.stringify(shop.sent));
const n = bag.sent.length; bag.keys.f5();
ok("F5 does not open the bag over the shop window", bag.sent.length === n);
const k = shop.sent.length; shop.keys.e();
ok("E does nothing while the shop window is open", shop.sent.length === k);
shop.webOn[`${vid}:pk:close`]();
ok("closing tells the server", shop.sent[shop.sent.length - 1][0] === "pkshop:closed");
bag.keys.f5();
ok("F5 works again after the shop closes", bag.sent[bag.sent.length - 1][0] === "pkbag:open");
// กระเป๋าเปิดอยู่ → E ไม่เปิดร้าน
bag.h["pkbag:ui"](JSON.stringify({ view: "bag", data: {} }));
const m = shop.sent.length; shop.keys.e();
ok("E does not open a shop while the bag is open", shop.sent.length === m);
bag.h["pkbag:close"]();
shop.keys.e();
ok("E works again after the bag closes", shop.sent[shop.sent.length - 1][0] === "pkshop:open");
// v1.11.0 ตลาดกลาง: หน้าของตัวเอง · อัปเดตที่มาหลังปิดหน้า = ไม่เปิดเอง
{
  const open = () => shop.views.filter((x) => /market\.html$/.test(x[0])).length;
  shop.h["pkshop:market"](JSON.stringify({ data: { id: "m1", items: {} }, upd: true }));
  ok("market: a late update does not open the page", open() === 0);
  shop.h["pkshop:ui"](JSON.stringify({ data: { id: "s1", stock: [], buy: [] } }));
  shop.h["pkshop:market"](JSON.stringify({ data: { id: "m1", items: {} } }));
  ok("market: opens market.html in place of the shop page", open() === 1);
  const id = shop.views.length; shop.webOn[`${id}:pk:ready`]();
  shop.webOn[`${id}:pk:mk`](JSON.stringify({ op: "claim", shopId: "m1" }));
  ok("market: commands go to the server", JSON.stringify(shop.sent[shop.sent.length - 1]) === JSON.stringify(["pkshop:mk", { op: "claim", shopId: "m1" }]));
  shop.h["pkshop:market"](JSON.stringify({ data: { id: "m1", items: {}, x: 1 }, upd: true }));
  ok("market: update goes to the open page", open() === 1 && shop.webEmits[shop.webEmits.length - 1][2].x === 1);
  shop.webOn[`${id}:pk:close`](); ok("market: closing tells the server", shop.sent[shop.sent.length - 1][0] === "pkshop:closed");
}
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
