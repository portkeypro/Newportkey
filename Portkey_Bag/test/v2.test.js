// เทส Portkey_Bag v2.0.0 (ย้ายจาก PortkeyProj v1.9.1 มาใช้เมนู ADMIN ของ sixski-admin): node Portkey_Bag/test/v2.test.js
// จำลองเซิร์ฟด้วย vm · DATA_DIR ชี้ไปโฟลเดอร์ชั่วคราว ไม่แตะข้อมูลจริง
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.stack.split("\n").slice(0, 2).join(" ")); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const yes = (c, m) => { if (!c) throw new Error(m || "not true"); };

// data = ไฟล์ข้อมูลเดิมบนเซิร์ฟ (ก่อนอัปเดต) { "shops.json": {...}, ... }
function world(data = {}, opts = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bag2-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const dataDir = path.join(tmp, "data", "Portkey_Bag");
  if (Object.keys(data).length) { fs.mkdirSync(dataDir, { recursive: true }); for (const [f, v] of Object.entries(data)) fs.writeFileSync(path.join(dataDir, f), JSON.stringify(v)); }
  const client = {}, logs = [], adminLog = [], players = [], pageEvents = [], pages = [], released = [], held = [];
  const host = {
    registerPage: (d) => { pages.push(d); return true; }, can: () => true, log: (type, a, tg, d) => adminLog.push({ type, d }), notify: () => {}, sidOf: (p) => p.id + 100,
    findPlayer: (sid) => players.find((p) => p.id + 100 === Number(sid)) || null, outranks: () => true, pageEvent: (p, id, ev, d) => pageEvents.push([ev, d]),
    release: (p) => released.push(p.id), hold: (p, o) => held.push([p.id, o]), refreshPage: () => {}, registerPerms: () => {}, menuKey: () => "home",
  };
  const exportsMap = { "sixski-admin": host, ...(opts.exports || {}) };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: (f) => { f(); return 0; }, clearTimeout: () => {}, Date, Math, JSON,
    Events: { on: () => {}, onClient: (n, f) => { client[n] = f; }, emit: () => {} },
    Exports: { get: (r) => { if (!(r in exportsMap)) throw new Error("no " + r); return exportsMap[r]; }, register: (n, v) => { ctx.__api = v; }, set: () => {} },
    PlayerManager: { getAll: () => players },
    Character: { create: () => ({ setVirtualWorld() {} }), destroy: () => {}, isAllowed: () => true },
  };
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  const mkP = (id, at = { x: 0, y: 0, z: 0 }, extra = {}) => { const out = []; const p = { id, nickname: "P" + id, accountId: "acc" + id, location: () => ({ ...at, yaw: 0, areaId: "Overland" }), emit: (e, d) => out.push([e, JSON.parse(d)]), clearProp() {}, ...extra }; p.out = out; players.push(p); return p; };
  const run = (code) => vm.runInContext(code, ctx);
  return { ctx, client, logs, adminLog, mkP, run, api: () => ctx.__api, pageEvents, pages, released, held, dataDir };
}
const last = (p, ev) => { const x = p.out.filter((e) => e[0] === ev).pop(); return x && x[1]; };

// ---------------- ข้อมูลเดิมของเซิร์ฟ (Portkey_Bag 1.5.0) ----------------
t("v2.1.0: bag leaves shops.json alone (Portkey_Shop copies it)", () => {
  const old = { list: [{ id: "s1", name: "Shop", npc: "X", x: 0, y: 0, z: 0, stock: [], buyback: [{ itemId: "water", price: 3, dayLimit: 5 }] }] };
  const w = world({ "shops.json": old }); w.run(`startUp()`);
  eq(JSON.parse(fs.readFileSync(path.join(w.dataDir, "shops.json"), "utf8")), old);
  eq(w.run(`typeof shopsData`), "undefined");
});
t("old players keep money / items; galleon starts at 0", () => {
  const w = world({ "players.json": { acc1: { name: "P1", money: 77, items: { water: 2 } } }, "items.json": { water: { label: "น้ำ", icon: "💧", category: "other", weight: 1, maxStack: 10, cmds: [] } } });
  const p = w.mkP(1); const a = w.run(`acct`)(p);
  eq([a.money, a.items.water, a.galleon], [77, 2, 0]);
});
t("existing server: defaults are not re-added after an admin deleted them", () => {
  const w = world({ "items.json": { fang: { label: "Fang", icon: "🦷", category: "other", weight: 1, maxStack: 10, cmds: [] } } });
  eq(w.run(`Object.keys(catalog).filter((id) => !HANDHELD.some((x) => x.id === id)).sort()`), ["fang"]);
  eq(w.run(`settings.seededIds.slice().sort()`), ["rice", "water"]);
});
t("brand-new server: default items are added once", () => {
  const w = world();
  eq(w.run(`Object.keys(catalog).filter((id) => !HANDHELD.some((x) => x.id === id)).sort()`), ["rice", "water"]);
});

// ---------------- เมนู ADMIN (sixski-admin) ----------------
t("registers page 🎒 กระเป๋า in sixski-admin with bridge script", () => {
  const w = world(); w.run(`startUp()`);
  const pg = w.pages[0]; yes(pg, "no page");
  eq([pg.id, pg.name, pg.script], ["bag", "กระเป๋า", "/Portkey_Bag/ui/sixski-bridge.js?v=2.30.0"]);
  const p = w.mkP(1); const st = pg.state(p);
  yes(st.ext && st.ext.catalog && st.perms.catalog === true && st.me.sid === 101, JSON.stringify(st.me));
});
t("no Portkey_Admin mention in console", () => {
  const w = world(); w.run(`startUp()`);
  yes(!w.logs.some((l) => /Portkey_Admin/.test(l)), w.logs.join("\n"));
  const ver = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
  yes(w.logs.some((l) => l.includes(`v${ver} ready`)), "ready line");
});
t("browse in game: preview does not bind game arrow keys (page handles ← → ↑)", () => {
  const w = world(); const p = w.mkP(1);
  w.run(`extActions.preview`)(p, { clips: ["/Game/A/B.B"], seconds: 30, browse: true });
  yes(!p.out.some((e) => e[0] === "pkbag:browse"), "sent pkbag:browse");
  yes(p.out.some((e) => e[0] === "pkbag:preview" && e[1].keep === true), "preview keep");
  w.run(`extActions.browseKeys`)(p, {});
  yes(!p.out.some((e) => e[0] === "pkbag:browse"), "browseKeys sent bind");
});
// ---------------- ให้เงิน / ให้ของ คนที่ยืนใกล้ ----------------
t("nearby list uses sixski-admin IDs and skips self", () => {
  const w = world(); const a = w.mkP(1); w.mkP(2, { x: 50, y: 0, z: 0 }); w.mkP(3, { x: 9999, y: 0, z: 0 });
  w.client["pkbag:nearby"](a, { kind: "money" });
  eq(last(a, "pkbag:nearby").list.map((x) => [x.sid, x.name]), [[102, "P2"]]);
});
t("give money (sickle) to nearby player by ID", () => {
  const w = world(); const a = w.mkP(1), b = w.mkP(2, { x: 50, y: 0, z: 0 });
  w.run(`acct`)(a).money = 100; w.run(`acct`)(b).money = 0;
  w.client["pkbag:giveMoney"](a, { cur: "s", sid: 102, amount: 30 });
  eq([w.run(`acct`)(a).money, w.run(`acct`)(b).money], [70, 30]);
});
t("give galleon to nearby player", () => {
  const w = world(); const a = w.mkP(1), b = w.mkP(2, { x: 50, y: 0, z: 0 });
  w.run(`acct`)(a).galleon = 5;
  w.client["pkbag:giveMoney"](a, { cur: "g", sid: 102, amount: 2 });
  eq([w.run(`acct`)(a).galleon, w.run(`acct`)(b).galleon], [3, 2]);
});
t("noGive / noDrop items (pets) still protected", () => {
  const w = world(); const a = w.mkP(1), b = w.mkP(2, { x: 50, y: 0, z: 0 });
  w.api().registerItem("pet_egg", { label: "ไข่", noGive: true, noDrop: true });
  w.api().give(a, "pet_egg", 1);
  w.client["pkbag:give"](a, { sid: 102, itemId: "pet_egg", qty: 1 });
  w.client["pkbag:drop"](a, { itemId: "pet_egg", qty: 1 });
  eq(w.run(`acct`)(a).items.pet_egg, 1);
  eq(w.run(`acct`)(b).items.pet_egg, undefined);
});

// ---------------- API ที่ resource อื่นใช้ (sixski-dungeon / sixski-pets / Portkey_Fishing) ----------------
t("registerItem + ensureCategory (dungeon loot)", () => {
  const w = world(); const B = w.api();
  yes(B.ensureCategory({ id: "dungeon", label: "ดันเจียน", icon: "⚔️" }));
  yes(B.registerItem("spider_fang", { label: "เขี้ยวแมงมุม", icon: "🦷", category: "dungeon", weight: 0.2, maxStack: 99 }));
  eq(w.run(`catalog.spider_fang.category`), "dungeon");
  eq(w.run(`catalog.spider_fang.weight`), 1, "0.2 → 1 (v2.1.0 whole numbers)");
  eq(w.run(`settings.categories.map((c) => c.id).slice(-2)`), ["dungeon", "other"]);
});
t("money / addMoney / currency / msg / count / take / give / canAdd", () => {
  const w = world(); const B = w.api(); const p = w.mkP(1);
  B.registerItem("fish_carp", { label: "ปลาคาร์พ", maxStack: 10 });
  eq(B.give(p, "fish_carp", 3).ok, true); eq(B.count(p, "fish_carp"), 3);
  eq(B.take(p, "fish_carp", 2), true); eq(B.count(p, "fish_carp"), 1);
  const m0 = B.money(p);
  eq(B.addMoney(p, 10, "test").ok, true); eq(B.money(p), m0 + 10);
  eq(B.addMoney(p, -(m0 + 999)).ok, false);
  eq(typeof B.currency(), "string"); B.msg(p, "hi");
  yes(B.canAdd(p, "fish_carp", 1).ok !== false);
});
t("v2.1.0: shops() / setShopItem / setShopBuyItem are passed to Portkey_Shop", () => {
  const calls = [];
  const shop = { dropItems: () => 0, shops: () => [{ id: "s1" }], setShopItem: (...a) => { calls.push(["sell", ...a]); return true; }, setShopBuyItem: (...a) => { calls.push(["buy", ...a]); return true; } };
  const w = world({}, { exports: { Portkey_Shop: shop } });
  eq(w.api().shops(), [{ id: "s1" }]);
  eq(w.api().setShopBuyItem("s1", "water", 9, "test"), true);
  eq(w.api().setShopItem("s1", "water", 2), true);
  eq(calls, [["buy", "s1", "water", 9, "test"], ["sell", "s1", "water", 2, null]]);
  const w2 = world();
  eq([w2.api().shops(), w2.api().setShopItem("s1", "water", 1)], [[], false]);
});

// ---------------- บ้าน (สีกระเป๋า) ----------------
t("house colour from hmp-houses (player.house)", () => {
  const w = world();
  eq(w.run(`houseKey`)(w.mkP(1, undefined, { house: "Ravenclaw" })), "ravenclaw");
  eq(w.run(`houseKey`)(w.mkP(2, undefined, { house: "Unaffiliated" })), "none");
  eq(w.run(`houseKey`)(w.mkP(3)), "none");
});

// ---------------- ลบไอเท็ม ----------------
t("delete items: Portkey_Shop drops them from every shop, ids remembered", () => {
  const dropped = [];
  const w = world({}, { exports: { Portkey_Shop: { dropItems: (ids) => { dropped.push(ids); return 1; }, itemUses: (id) => (id === "rice" ? ["ขายในร้าน S"] : []), imageUses: () => [] } } });
  w.run(`extActions.catalogDelete`)(w.mkP(1), { id: "water" });
  eq(w.run(`itemUses(["rice"])`), ["ข้าว: ขายในร้าน S"].map((x) => x.replace("ข้าว", w.run(`catalog.rice.label`))));
  w.run(`extActions.catalogDeleteMany`)(w.mkP(2), { ids: ["rice"] });
  eq(dropped, [["water"], ["rice"]]);
  eq(w.run(`["water", "rice"].map((x) => settings.goneIds.includes(x))`), [true, true]);
});
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
