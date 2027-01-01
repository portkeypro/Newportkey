// เทส Portkey_Shop v1.0.0 (แยกจาก Portkey_Bag 2.0.1): node Portkey_Shop/test/shop.test.js
// รัน Portkey_Bag 2.1.0 + Portkey_Shop จริงในเซิร์ฟจำลอง (test/world.js)
const fs = require("fs"), path = require("path");
const { world, last, runner, eq, yes } = require("./world");
const { t, done } = runner();

const ITEMS = { fang: { label: "Fang", icon: "🦷", weight: 0.1, maxStack: 50, image: "img/items/fang.webp" }, silk: { label: "Silk", icon: "🕸️", weight: 0.1, maxStack: 50 }, rock: { label: "Rock", weight: 60, maxStack: 9 } };
const SHOP = (o = {}) => ({ id: "s1", name: "Shop", npc: "X", x: 0, y: 0, z: 0, areaId: "Overland", stock: [], buy: [], signCfg: {}, ...o });
// ร้านเดียว + ผู้เล่นยืนใกล้ร้าน มีเขี้ยว 10 ใย 3 เงิน 0
function setup(shop = {}, opts = {}) {
  const w = world({ bagData: { "items.json": ITEMS }, shopData: { "shops.json": { list: [SHOP(shop)] } }, ...opts });
  const admin = w.mkP(1);
  const p = w.mkP(2, opts.far ? { x: 99999, y: 0, z: 0 } : { x: 50, y: 0, z: 0 });
  const a = w.bag.run(`acct`)(p); a.money = 0; a.items = { fang: 10, silk: 3 };
  return { w, admin, p, a, act: (type, d, who = admin) => w.pages.find((x) => x.id === "shop").act(who, type, d) };
}

// ---------------- ย้ายข้อมูลจาก Portkey_Bag ----------------
t("first start copies shops from data/Portkey_Bag (buyback → buy), shop key + range, today's sold counts", () => {
  const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const oldShops = { list: [SHOP({ buy: undefined, buyback: [{ itemId: "fang", price: 3, dayLimit: 5 }], stock: [{ itemId: "silk", price: 2, limited: true, qty: 4 }] })] };
  const w = world({ bagData: { "items.json": ITEMS, "shops.json": oldShops, "settings.json": { shopRangeM: 6, keys: { bag: "f5", shop: "g" } },
    "players.json": { acc2: { money: 1, items: {}, sold: { day, n: { "s1:fang": 2 } } }, acc3: { money: 1, items: {}, sold: { day: "2000-01-01", n: { "s1:fang": 9 } } } } } });
  eq(w.shop.run(`JSON.stringify(shopsData.list[0].buy)`), JSON.stringify([{ itemId: "fang", price: 3, dayLimit: 5 }]));
  eq(w.shop.run(`shopsData.list[0].stock[0].qty`), 4);
  eq(w.shop.run(`[settings.shopRangeM, settings.keys.shop]`), [6, "g"]);
  eq(w.shop.run(`Object.keys(soldData)`), ["acc2"], "only today's counts");
  const p = w.mkP(2, { x: 10, y: 0, z: 0 });
  eq(w.shop.run(`shopView`)(w.shop.run(`shopsData.list[0]`), p).buy[0].left, 3, "5 per day, sold 2 before the update");
  yes(w.logs.some((l) => /\[Portkey_Shop\] copied 1 shops from data\/Portkey_Bag\/shops.json/.test(l)), w.logs.join("\n"));
  eq(JSON.parse(fs.readFileSync(path.join(w.dataDir("Portkey_Bag"), "shops.json"), "utf8")), oldShops, "bag file not touched");
  yes(fs.existsSync(path.join(w.dataDir("Portkey_Shop"), "shops.json")), "saved in data/Portkey_Shop");
});
t("already has its own shops.json → does not copy again", () => {
  const w = world({ bagData: { "items.json": ITEMS, "shops.json": { list: [SHOP({ name: "OLD" })] } }, shopData: { "shops.json": { list: [SHOP({ name: "NEW" })] } } });
  eq(w.shop.run(`shopsData.list.map((s) => s.name)`), ["NEW"]);
});
t("brand-new server without old shops → empty, defaults E / 4 m", () => {
  const w = world();
  eq(w.shop.run(`[shopsData.list.length, settings.keys.shop, settings.shopRangeM]`), [0, "e", 4]);
});
t("NPC uses the old name, so the bag's old NPC is replaced, not doubled", () => {
  const { w } = setup();
  yes(w.chars.made.some(([k]) => k === "Portkey_Bag-shop-s1"), JSON.stringify(w.chars.made));
});

// ---------------- ผู้เล่น: ขาย (ร้านรับซื้อ) ----------------
t("shopEdit saves cleaned buy list (unknown item dropped, duplicates dropped, numbers clamped)", () => {
  const { w, act } = setup();
  eq(act("shopEdit", { id: "s1", buy: [{ itemId: "fang", price: 12.7, dayLimit: -3 }, { itemId: "ghost", price: 5 }, { itemId: "fang", price: 99 }, { itemId: "silk", price: "8", dayLimit: "4" }] }), "บันทึกร้าน Shop");
  eq(w.shop.run(`JSON.stringify(shopsData.list[0].buy)`), JSON.stringify([{ itemId: "fang", price: 12, dayLimit: 0 }, { itemId: "silk", price: 8, dayLimit: 4 }]));
});
t("sell 3 → items taken, money added, sell log (no extra money log), shop view refreshed", () => {
  const { w, p, a } = setup({ buy: [{ itemId: "fang", price: 5 }] });
  w.shop.client["pkshop:open"](p, { id: "s1" });
  w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "fang", qty: 3 });
  eq([a.items.fang, a.money], [7, 15]);
  eq(last(p, "pkshop:msg").msg, "ขายFang x3 (+15 ซิกเกิ้ล)");
  const lg = w.adminLog.filter((x) => x.type === "sell"); eq([lg.length, lg[0].d.qty, lg[0].d.gain], [1, 3, 15]);
  eq(w.adminLog.filter((x) => x.type === "money").length, 0);
  eq(last(p, "pkshop:ui").data.buy[0].owned, 7);
});
t("sell all", () => {
  const { w, p, a } = setup({ buy: [{ itemId: "fang", price: 2 }] });
  w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "fang", qty: "all" });
  eq([a.items.fang, a.money], [undefined, 20]);
});
t("sell more than you have → alert, nothing sold", () => {
  const { w, p, a } = setup({ buy: [{ itemId: "silk", price: 1 }] });
  w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "silk", qty: 9 });
  eq([a.items.silk, a.money], [3, 0]);
  eq(last(p, "pkshop:alert").title, "ของไม่พอ");
});
t("day limit caps, then blocks; counted per character in data/Portkey_Shop/sold.json", () => {
  const { w, p, a } = setup({ buy: [{ itemId: "fang", price: 1, dayLimit: 4 }] });
  w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "fang", qty: 3 });
  w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "fang", qty: "all" });
  eq([a.items.fang, a.money], [6, 4]);
  yes(/ครบจำนวนต่อวัน/.test(last(p, "pkshop:msg").msg), last(p, "pkshop:msg").msg);
  w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "fang", qty: 1 });
  eq(last(p, "pkshop:alert").title, "ขายครบแล้ววันนี้"); eq(a.items.fang, 6);
  eq(w.shop.run(`soldData.acc2.n["s1:fang"]`), 4, "stored under the character key, not player id");
});
t("day limit resets on a new day", () => {
  const { w, p, a } = setup({ buy: [{ itemId: "fang", price: 1, dayLimit: 2 }] });
  w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "fang", qty: 2 });
  w.shop.run(`soldData.acc2.day = "2000-01-01"`);
  w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "fang", qty: 2 });
  eq(a.items.fang, 6);
});
t("too far from shop → refused, nothing changes", () => {
  const { w, p, a } = setup({ buy: [{ itemId: "fang", price: 5 }] }, { far: true });
  w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "fang", qty: 1 });
  eq(last(p, "pkshop:msg").msg, "ต้องอยู่ที่ร้านถึงจะขายได้"); eq([a.items.fang, a.money], [10, 0]);
  w.shop.client["pkshop:open"](p, { id: "s1" });
  eq(last(p, "pkshop:msg").msg, "อยู่ไกลร้านเกินไป");
});
t("item the shop does not buy → refused · none in bag → alert · unknown shop → message", () => {
  const { w, p, a } = setup({ buy: [{ itemId: "fang", price: 5 }] });
  w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "silk", qty: 1 });
  eq(last(p, "pkshop:msg").msg, "ร้านนี้ไม่รับซื้อของชิ้นนี้"); eq(a.items.silk, 3);
  a.items = {};
  w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "fang", qty: 1 });
  eq(last(p, "pkshop:alert").title, "ไม่มีของ");
  w.shop.client["pkshop:sell"](p, { shopId: "nope", itemId: "fang", qty: 1 });
  eq(last(p, "pkshop:msg").msg, "ไม่พบร้านนี้");
});

// ---------------- ผู้เล่น: ซื้อ ----------------
t("buy: money down, items up, limited stock goes down, buy log", () => {
  const { w, p, a } = setup({ stock: [{ itemId: "silk", price: 2, limited: true, qty: 5 }] });
  a.money = 10;
  w.shop.client["pkshop:buy"](p, { shopId: "s1", itemId: "silk", qty: 2 });
  eq([a.items.silk, a.money, w.shop.run(`shopsData.list[0].stock[0].qty`)], [5, 6, 3]);
  eq(w.adminLog.filter((x) => x.type === "buy").length, 1);
  eq(last(p, "pkshop:msg").msg, "ซื้อSilk x2 (-4 ซิกเกิ้ล)");
});
t("buy: not enough money / sold out / bag too heavy / stack full → alert, nothing changes", () => {
  const { w, p, a } = setup({ stock: [{ itemId: "silk", price: 2, limited: true, qty: 1 }, { itemId: "rock", price: 0, limited: false, qty: 0 }, { itemId: "fang", price: 0, limited: false, qty: 0 }] });
  w.shop.client["pkshop:buy"](p, { shopId: "s1", itemId: "silk", qty: 1 });
  eq(last(p, "pkshop:alert").title, "ซิกเกิ้ลไม่พอ");
  a.money = 100;
  w.shop.client["pkshop:buy"](p, { shopId: "s1", itemId: "silk", qty: 2 });
  eq(last(p, "pkshop:alert").text, "ร้านเหลือแค่ 1 ชิ้น");
  w.shop.client["pkshop:buy"](p, { shopId: "s1", itemId: "rock", qty: 4 });
  eq(last(p, "pkshop:alert").title, "⚠ กระเป๋าเต็ม");
  yes(/ถือได้อีกแค่ 3 ชิ้น \(13 \/ 200\)/.test(last(p, "pkshop:alert").text), last(p, "pkshop:alert").text);
  w.shop.client["pkshop:buy"](p, { shopId: "s1", itemId: "fang", qty: 41 });
  eq(last(p, "pkshop:alert").title, "⚠ ถือเพิ่มไม่ได้");
  yes(/เต็มสแตค/.test(last(p, "pkshop:alert").text), last(p, "pkshop:alert").text);
  eq([a.money, a.items.fang, a.items.rock], [100, 10, undefined]);
});
t("shop window shows whole-number weight, stack size, pictures from the bag folder", () => {
  const { w, p } = setup({ stock: [{ itemId: "fang", price: 1, limited: false, qty: 0 }] });
  w.shop.client["pkshop:open"](p, { id: "s1" });
  const d = last(p, "pkshop:ui").data;
  eq([d.weight, d.maxWeight, d.stock[0].maxStack, d.stock[0].owned, d.stock[0].weight], [13, 200, 50, 10, 1]);
  eq(d.stock[0].image, "/Portkey_Bag/ui/img/items/fang.webp");
});
t("money / items changed elsewhere while the shop is open → shop window updates", () => {
  const { w, p } = setup({ stock: [{ itemId: "fang", price: 1, limited: false, qty: 0 }] });
  w.shop.client["pkshop:open"](p, { id: "s1" });
  const n = p.out.filter((e) => e[0] === "pkshop:ui").length;
  w.B().addMoney(p, 50, "test");
  eq(p.out.filter((e) => e[0] === "pkshop:ui").length, n + 1);
  eq(last(p, "pkshop:ui").data.money, 50);
  w.shop.client["pkshop:closed"](p);
  w.B().addMoney(p, 1, "test");
  eq(p.out.filter((e) => e[0] === "pkshop:ui").length, n + 1, "closed → no more updates");
});
t("no Portkey_Bag → shop says it is closed", () => {
  const w = world({ noBag: true, shopData: { "shops.json": { list: [SHOP()] } } });
  const p = w.mkP(2, { x: 10, y: 0, z: 0 });
  w.shop.client["pkshop:open"](p, { id: "s1" });
  yes(/ร้านปิดอยู่/.test(last(p, "pkshop:msg").msg));
  yes(w.logs.some((l) => /Portkey_Bag 2.1.0\+ not found/.test(l)));
});

// ---------------- ป้าย / ข้อมูลที่ส่งให้ผู้เล่น ----------------
t("v1.10.0 no overhead sign: players get name + position only, old signCfg stays in the file", () => {
  const { w, p, act } = setup({ signCfg: { style: "image", image: "img/signs/a.png", text: "ป้ายเก่า" } });
  w.shop.client["pkshop:hello"](p);
  const me = last(p, "pkshop:me");
  eq([me.key, me.shopRangeCm, me.shops[0].name, "sign" in me.shops[0]], ["e", 400, "Shop", false]);
  act("shopEdit", { id: "s1", name: "ใหม่" });
  eq(w.shop.run(`shopsData.list[0].signCfg.text`), "ป้ายเก่า");
});
t("v1.10.0 ไปที่ร้าน: warps 2 m in front of the NPC · other map / no permission refused", () => {
  const go = (at, perms) => { const { w } = setup({ x: 1000, y: 0, z: 50, yaw: 90 }); const a = w.mkP(9), tp = []; a.teleport = (...x) => tp.push(x); if (at) a.location = () => ({ x: 0, y: 0, z: 0, yaw: 0, areaId: at }); return [w.pages.find((x) => x.id === "shop").act(a, "shopGoto", { id: "s1" }), tp]; };
  const [m, tp] = go(); yes(/ไปที่ร้าน Shop/.test(m), JSON.stringify(m)); eq(tp[0].slice(0, 3).map(Math.round), [1000, 200, 50]);
  const [e, none] = go("Hogwarts"); yes(/คนละแผนที่/.test(e.error)); eq(none.length, 0);
  const w2 = world({ perms: () => false, shopData: { "shops.json": { list: [SHOP()] } } }), a2 = w2.mkP(9), t2 = []; a2.teleport = (...x) => t2.push(x);
  yes(/ไม่มีสิทธิ์/.test(w2.pages.find((x) => x.id === "shop").act(a2, "shopGoto", { id: "s1" }).error)); eq(t2.length, 0);
});
t("settings: shop key and range → every player gets the new key", () => {
  const { w, p, act } = setup();
  eq(act("settingsSave", { key: "F", shopRangeM: 99 }), "บันทึกตั้งค่าร้านแล้ว");
  eq(w.shop.run(`[settings.keys.shop, settings.shopRangeM]`), ["f", 30]);
  eq(last(p, "pkshop:me").key, "f");
});

// ---------------- เมนู ADMIN ----------------
t("ADMIN page 🏪 ร้านค้า registered with own perms under heading ร้านค้า", () => {
  const { w, admin } = setup({}, { bagData: { "items.json": ITEMS } });
  const pg = w.pages.find((x) => x.id === "shop");
  eq([pg.name, pg.script, pg.style], ["ร้านค้า", "/Portkey_Shop/ui/admin-shop.js", "/Portkey_Shop/ui/admin-shop.css"]);
  eq(w.perms.find((x) => x[0] === "Portkey_Shop"), ["Portkey_Shop", ["shopManage", "restock", "shopSettings"], "ร้านค้า"]);
  const st = pg.state(admin);
  yes(st.bagOk && st.catalog.fang && st.shops.length === 1 && st.perms.shopManage, JSON.stringify(st).slice(0, 300));
  eq(st.settings, { shopRangeM: 4, key: "e" });
  yes(!w.pages.find((x) => x.id === "bag").state(admin).ext.shops, "bag page has no shops");
});
t("ranks that had shop perms in the bag (Portkey_Bag.shopManage / restock / bagSettings) keep them", () => {
  const ticked = new Set(["Portkey_Bag.shopManage", "Portkey_Bag.restock"]);
  const { w, admin, act } = setup({ stock: [{ itemId: "silk", price: 1, limited: true, qty: 0 }] }, { perms: (p, k) => p.id !== 1 || ticked.has(k) });
  eq(act("shopRestock", { id: "s1", itemId: "silk", add: 5 }), "เติม Silk +5 (เหลือ 5)");
  eq(act("settingsSave", { key: "g" }).error, "คุณไม่มีสิทธิ์");
  ticked.clear(); ticked.add("Portkey_Shop.shopSettings");
  eq(act("settingsSave", { key: "g" }), "บันทึกตั้งค่าร้านแล้ว");
  eq(act("shopRestock", { id: "s1", itemId: "silk", add: 5 }).error, "คุณไม่มีสิทธิ์");
  eq(w.pages.find((x) => x.id === "shop").show(admin), true);
});
t("build mode: menu held, small panel data sent, Num0 places the shop, menu comes back on this page", () => {
  const { w, admin, act } = setup();
  eq(act("shopBuild", { mode: "create", name: "ร้านขนม", npc: "T3TownspersonFemale2" }), null);
  eq(w.held.map((x) => x[0]), [1]);
  const on = last(admin, "pkshop:build");
  eq([on.on, on.mode, on.name, on.keys.add, on.menuKey], [true, "create", "ร้านขนม", "num0", "home"]);
  w.shop.client["pkshop:buildOp"](admin, { op: "rotL" });
  w.shop.client["pkshop:buildOp"](admin, { op: "add" });
  eq(w.shop.run(`shopsData.list.map((s) => [s.name, s.npc])`), [["Shop", "X"], ["ร้านขนม", "T3TownspersonFemale2"]]);
  eq(last(admin, "pkshop:build").on, false);
  eq(w.released, [[1, "shop"]]);
  yes(w.toasts.some((x) => x[1] === "สร้างร้าน ร้านขนม แล้ว"));
  yes(w.chars.gone.includes("Portkey_Shop-ghost-1"), "ghost removed");
});
t("build mode: menu key = cancel (nothing made) · move mode moves the shop", () => {
  const { w, admin, act } = setup();
  act("shopBuild", { mode: "create", name: "X" });
  w.held[0][1].onMenuKey(admin);
  eq([w.shop.run(`shopsData.list.length`), last(admin, "pkshop:build").on, w.released.length], [1, false, 1]);
  act("shopBuild", { mode: "move", id: "s1" });
  w.shop.client["pkshop:buildOp"](admin, { op: "add" });
  eq(w.shop.run(`Math.round(shopsData.list[0].x)`), 200, "200 cm in front");
});
t("delete shop removes NPC; restock only for limited lines", () => {
  const { w, act } = setup({ stock: [{ itemId: "silk", price: 1, limited: false, qty: 0 }] });
  eq(act("shopRestock", { id: "s1", itemId: "silk", add: 3 }).error, "สินค้านี้ไม่ได้จำกัดจำนวน");
  eq(act("shopDelete", { id: "s1" }), "ลบร้าน Shop");
  yes(w.chars.gone.includes("Portkey_Bag-shop-s1"));
  eq(w.shop.run(`shopsData.list.length`), 0);
});

// ---------------- ทำงานร่วมกับ Portkey_Bag ----------------
t("deleting items in 🎒 กระเป๋า removes them from shops (sell + buy) and warns where they are used", () => {
  const { w, admin } = setup({ stock: [{ itemId: "fang", price: 1, limited: false, qty: 0 }], buy: [{ itemId: "fang", price: 5 }, { itemId: "silk", price: 1 }] });
  eq(w.bag.run(`itemUses(["fang"])`), ["Fang: ขายในร้าน Shop, ร้าน Shop รับซื้อ"]);
  w.bag.run(`extActions.catalogDelete`)(admin, { id: "fang" });
  eq(w.shop.run(`[shopsData.list[0].stock.length, shopsData.list[0].buy.map((x) => x.itemId)]`), [0, ["silk"]]);
  w.bag.run(`extActions.catalogDeleteMany`)(admin, { ids: ["silk"] });
  eq(w.shop.run(`shopsData.list[0].buy.length`), 0);
});
t("v1.10.0 pictures of the old signs no longer block deleting", () => {
  const { w } = setup({ signCfg: { style: "image", image: "img/signs/a.png" } });
  eq(w.S().imageUses("img/signs/a.png"), []);
});
t("API through the bag still works: setShopBuyItem keeps the day limit, setShopItem adds a line", () => {
  const { w } = setup({ buy: [{ itemId: "fang", price: 3, dayLimit: 4 }] });
  eq(w.B().setShopBuyItem("s1", "fang", 9, "test"), true);
  eq(w.shop.run(`JSON.stringify(shopsData.list[0].buy)`), JSON.stringify([{ itemId: "fang", price: 9, dayLimit: 4 }]));
  eq(w.B().setShopItem("s1", "silk", 7), true);
  eq(w.B().shops()[0].stock, [{ itemId: "silk", price: 7, limited: false, qty: 0 }]);
});
t("console: ready line with this version", () => {
  const { w } = setup();
  const ver = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8")).version;
  yes(w.logs.some((l) => l.includes(`[Portkey_Shop] v${ver} ready: 1 shops`)), w.logs.join("\n"));
  yes(!w.logs.some((l) => /^E /.test(l)), w.logs.filter((l) => /^E /.test(l)).join("\n"));
});
// ---------------- v1.3.0 ร้านไม้กายสิทธิ์ (Portkey_School) ----------------
t("v1.3.0 wand shop: E opens Portkey_School wand page · no School = closed message · buy/sell refused", () => {
  const { w, p, act } = setup({ kind: "wand", stock: [{ itemId: "silk", price: 1, limited: false, qty: 0 }] });
  eq(w.shop.run(`kindOf(shopsData.list[0])`), "wand");
  w.shop.client["pkshop:open"](p, { id: "s1" });
  yes(/ไม่พบ Portkey_School/.test(last(p, "pkshop:msg").msg), last(p, "pkshop:msg").msg);
  const opened = [];
  w.setApi("Portkey_School", { openWandShop: (pl, id) => { opened.push([pl.id, id]); return ""; } });
  const n = p.out.length;
  w.shop.client["pkshop:open"](p, { id: "s1" });
  eq(opened, [[2, "s1"]]);
  yes(!p.out.slice(n).some((e) => e[0] === "pkshop:ui"), "ไม่เปิดหน้าร้านปกติ");
  w.setApi("Portkey_School", { openWandShop: () => "คุณยังไม่ได้คัดสรรบ้าน" });
  w.shop.client["pkshop:open"](p, { id: "s1" });
  eq(last(p, "pkshop:msg").msg, "คุณยังไม่ได้คัดสรรบ้าน");
  w.shop.client["pkshop:buy"](p, { shopId: "s1", itemId: "silk", qty: 1 });
  eq(last(p, "pkshop:msg").msg, "ร้านนี้เป็นร้านไม้กายสิทธิ์");
  eq(w.S().shops()[0].kind, "wand");
  yes(w.S().inRange(p, "s1"));
  w.setApi("Portkey_School", null);
  act("shopEdit", { id: "s1", kind: "bogus" });
  eq(w.shop.run(`kindOf(shopsData.list[0])`), "", "ระบบร้านที่ไม่รู้จัก = ร้านขายของ");
});

// ---------------- v1.4.0 ร้านไม้ใช้ NPC โอลิแวนเดอร์เสมอ ----------------
t("v1.4.0 wand shop NPC is always Gerbold Ollivander (old file fixed at start, edit can't change it, fallback reported)", () => {
  const { w, act } = setup({ kind: "wand", npc: "AlbieWeekes" });
  eq(w.shop.run(`shopsData.list[0].npc`), "GerboldOllivander", "ไฟล์เก่าเปลี่ยนให้ตอนเริ่ม");
  yes(w.chars.made.some(([, m]) => m === "GerboldOllivander"), JSON.stringify(w.chars.made));
  eq(w.S().shops()[0].npcNow, "GerboldOllivander");
  act("shopEdit", { id: "s1", npc: "PercivalPippin" });
  eq(w.shop.run(`shopsData.list[0].npc`), "GerboldOllivander", "แก้ NPC ร้านไม้ไม่ได้");
  act("shopEdit", { id: "s1", kind: "", npc: "PercivalPippin" });
  eq(w.shop.run(`shopsData.list[0].npc`), "PercivalPippin", "เปลี่ยนเป็นร้านขายของ = เลือก NPC ได้");
  const n = w.chars.made.length;
  act("shopEdit", { id: "s1", kind: "wand" });
  eq(w.shop.run(`shopsData.list[0].npc`), "GerboldOllivander");
  eq(w.chars.made.slice(n).map(([, m]) => m), ["GerboldOllivander"], "เปลี่ยนเป็นร้านไม้ = สร้างโอลิแวนเดอร์ใหม่");
  // สร้างโอลิแวนเดอร์ไม่ได้ = ใช้ชาวบ้านแทน และบอกในข้อมูล
  w.shop.run(`Character.isAllowed = (m) => m !== "GerboldOllivander"`);
  w.shop.run(`spawnShop(shopsData.list[0])`);
  eq(w.S().shops()[0].npcNow, "T3TownspersonMale3");
  eq(w.pages.find((x) => x.id === "shop").state(w.mkP(1)).shops[0].npcNow, "T3TownspersonMale3");
  // ป้ายกดได้ชื่อร้าน
  const p3 = w.mkP(3); w.shop.client["pkshop:hello"](p3, {});
  eq(last(p3, "pkshop:me").shops[0].name, "Shop");
});


// ---------------- v1.0.2 กันโกง: จำกัดความถี่ ----------------
t("v1.0.2: sell spammed 25 times → only 20 go through, watcher told once", () => {
  const { w, p, a } = setup({ buy: [{ itemId: "fang", price: 1 }] });
  a.items.fang = 50;
  w.shop.client["pkshop:open"](p, { id: "s1" });
  for (let i = 0; i < 25; i++) w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "fang", qty: 1 });
  eq([a.items.fang, a.money], [30, 20]);
  eq(w.logs.filter((l) => /WATCH .*pkshop:sell/.test(l)).length, 1, w.logs.join("\n"));
});

// ---------------- v1.14.0 ร้านทุกแบบตั้งที่หน้าร้านค้าที่เดียว ----------------
t("v1.14.0 sell all: everything this shop buys, daily limit kept, one log line per item; button only with 2+ lines", () => {
  const { w, p, a } = setup({ buy: [{ itemId: "fang", price: 5, dayLimit: 4 }, { itemId: "silk", price: 2 }] });
  w.shop.client["pkshop:open"](p, { id: "s1" }); eq(last(p, "pkshop:ui").data.sellAll, true);
  w.shop.client["pkshop:sellAll"](p, { shopId: "s1" }); eq([a.items.fang, a.items.silk || 0, a.money], [6, 0, 26]); eq(w.adminLog.filter((x) => x.type === "sell").map((x) => x.d.gain), [20, 6]);
  w.shop.client["pkshop:sellAll"](p, { shopId: "s1" }); eq([a.items.fang, a.money], [6, 26]); eq(last(p, "pkshop:msg").msg, "ไม่มีของที่ร้านนี้รับซื้อ");
  const x = setup({ buy: [{ itemId: "fang", price: 5 }] }, { far: true }); x.w.shop.client["pkshop:sellAll"](x.p, { shopId: "s1" }); eq(x.a.items.fang, 10, "too far");
  eq(x.w.shop.run("shopView")(x.w.shop.run("shopsData.list[0]"), x.p).sellAll, undefined);
});
const PETS_API = (o = {}) => ({ honeyItem: "silk", rareCount: () => 7, honeyTrade: (p, n, each) => { o.trade = [n, each]; return { ok: true, msg: "แลกแล้ว" }; }, shopSeed: () => ({ stock: [{ itemId: "silk", price: 60 }, { itemId: "ghost", price: 1 }], buy: [{ itemId: "fang", price: 8 }], honey: 3 }) });
t("v1.14.0 pets shop: filled on first switch, sells like a shop, honey trade paid with rare items, 0 = off", () => {
  const { w, p, a, act } = setup(), o = {}; w.setApi("sixski-pets", PETS_API(o));
  act("shopEdit", { id: "s1", kind: "pets" }); const s = () => w.shop.run("JSON.stringify(shopsData.list[0])"); let x = JSON.parse(s());
  eq([x.kind, x.honey, x.stock.map((y) => [y.itemId, y.price]), x.buy.map((y) => [y.itemId, y.price])], ["pets", 3, [["silk", 60]], [["fang", 8]]]);
  w.shop.client["pkshop:open"](p, { id: "s1" }); const tr = last(p, "pkshop:ui").data.stock.pop(); eq([tr.itemId, tr.price, tr.cur, tr.curHave], ["honeyTrade", 3, "ของหายาก", 7]);
  w.shop.client["pkshop:buy"](p, { shopId: "s1", itemId: "honeyTrade", qty: 2 }); eq([o.trade, a.money], [[2, 3], 0]); eq(last(p, "pkshop:msg").msg, "แลกแล้ว");
  w.shop.client["pkshop:sell"](p, { shopId: "s1", itemId: "fang", qty: 1 }); eq(a.money, 8);
  act("shopEdit", { id: "s1", kind: "pets", honey: 0 }); o.trade = null; w.shop.client["pkshop:buy"](p, { shopId: "s1", itemId: "honeyTrade", qty: 1 }); eq(o.trade, null, "off");
  act("shopEdit", { id: "s1", kind: "" }); x = JSON.parse(s()); eq([x.kind, x.honey], [undefined, undefined]);
});
t("v1.14.0 importShops: waits for items, same place / NPC / name / prices, once only, a deleted shop stays deleted", () => {
  const { w, act } = setup(), S = w.S().importShops ? w.S() : w.S().api, L = [{ id: "n1", name: "ร้านเก่า", npc: "AlbieWeekes", x: 5, y: 6, z: 7, yaw: 90, areaId: "Hogsmeade", kind: "pets", honey: 3, stock: [{ itemId: "silk", price: 4 }, { itemId: "ghost", price: 9 }], buy: [{ itemId: "fang", price: 8 }] }, { id: "bad" }];
  eq(S.importShops("sixski-pets", [{ id: "q", x: 0, y: 0, z: 0, stock: [{ itemId: "ghost", price: 1 }] }]), null, "items not registered yet");
  eq(S.importShops("sixski-pets", L), 1); const g = JSON.parse(w.shop.run("JSON.stringify(shopsData.list[1])"));
  eq(g, { id: "sixskipetsn1", name: "ร้านเก่า", npc: "AlbieWeekes", x: 5, y: 6, z: 7, yaw: 90, areaId: "Hogsmeade", stock: [{ itemId: "silk", price: 4, limited: false, qty: 0 }], buy: [{ itemId: "fang", price: 8, dayLimit: 0 }], kind: "pets", honey: 3 });
  yes(w.chars.made.some(([k]) => /sixskipetsn1/.test(k)), "NPC stands there"); eq(S.importShops("sixski-pets", L), 0); eq(S.buyPrice("fang"), 8); eq(S.buyPrice("rock"), null);
  act("shopDelete", { id: "sixskipetsn1" }); eq(w.shop.run("shopsData.list.length"), 1); eq(S.importShops("sixski-pets", L), 0); eq(w.shop.run("shopsData.list.length"), 1);
  eq(JSON.parse(fs.readFileSync(path.join(w.dataDir("Portkey_Shop"), "shops.json"), "utf8")).imported, { "sixski-pets": ["n1"] });
  const n = world({ noStart: true }); eq((n.S().importShops ? n.S() : n.S().api).importShops("x", L), null, "not started");
});
done();
