// เทสจำลองเซิร์ฟ ArcaneMP สำหรับ Portkey_Potion/server/main.js
// รัน: node Portkey_Potion/test/server.test.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");

// กระเป๋าจำลอง (หน้าตาเหมือน Portkey_Bag api)
const clone = (v) => JSON.parse(JSON.stringify(v));
// v1.15.0 ไอเท็มปรุงยาของเจ้าของเซิร์ฟ (ชื่อตรงกับวัตถุดิบ แต่ไม่ใช่เหยื่อตกปลา)
const MATS = { mat_horklump: { label: "น้ำฮอร์คลัมป์", category: "potioning" }, mat_lacewing: { label: "แมลงปีกลูกไม้", category: "potioning" }, mat_leech: { label: "น้ำปลิง", category: "potioning" } };
// v1.19.0 ไอเท็มยาของเจ้าของเซิร์ฟ (สูตรใหม่ 7 สูตร) · cmds = คำสั่งคลิกขวาในกระเป๋า
const use = (fx) => [{ id: "use", name: "ใช้", effects: fx, consume: 1, cooldown: 0, closeBag: true }];
const POTS = {
  potion_003: { label: "น้ำยาเพิ่มพลังเวท(เล็ก)", category: "potion", cmds: use([{ type: "mana", amount: 30 }]) },
  potion_005: { label: "น้ำยาเพิ่มพลังเวท(กลาง)", category: "potion", cmds: use([{ type: "mana", amount: 60 }]) },
  potion_006: { label: "น้ำยาเพิ่มพลังเวท(ใหญ่)", category: "potion", cmds: use([{ type: "mana", amount: 100 }]) },
  potion_007: { label: "น้ำยาเพิ่มเลือด(เล็ก)", category: "potion", cmds: use([{ type: "heal", amount: 30 }]) },
  potion_008: { label: "น้ำยาเพิ่มเลือด(กลาง)", category: "potion", cmds: use([{ type: "heal", amount: 60 }]) },
  potion_009: { label: "น้ำยาเพิ่มเลือด(ใหญ่)", category: "potion", cmds: use([{ type: "heal", amount: 100 }]) },
  potion_010: { label: "ยาแก้พิษ", category: "potion", cmds: use([{ type: "cure" }]) },
};
function makeBag(opts = {}) {
  const accts = opts.accts || {}, catalog = { ...(opts.noMats ? {} : MATS), ...(opts.noPots ? {} : clone(POTS)), ...clone(opts.catalog || {}) }, menus = {}, cats = [], setCmds = [];
  const acct = (p) => (accts[p.accountId] = accts[p.accountId] || { money: 0, items: {} });
  return {
    version: "2.4.0", accts, catalog, menus, cats, closed: 0,
    currency: () => "Sickles",
    imageBase: "/Portkey_Bag/ui/",
    items: () => Object.keys(catalog).map((id) => ({ id, label: catalog[id].label, icon: catalog[id].icon, image: catalog[id].image || "", category: catalog[id].category, desc: catalog[id].desc || "" })),
    categories: () => cats.map((c) => ({ id: c.id, label: c.label, icon: c.icon })),
    setItem: (id, p) => { if (!catalog[id]) return false; Object.assign(catalog[id], p); return true; },
    ensureCategory: (c) => { if (!cats.some((x) => x.id === c.id)) cats.push(c); return true; },
    registerItem: (id, def) => { const old = catalog[id] || {}; catalog[id] = { ...def, image: def.image || old.image || "", cmds: old.cmds || [] }; return true; },
    registerItemMenu: (id, m) => { menus[id] = m; },
    setCmds,
    ...(opts.oldBag ? {} : {
      itemCmds: (id, withCat) => (catalog[id] ? clone(catalog[id].cmds || []) : null),
      setItemCmds: (id, cmds, by) => { if (!catalog[id]) return false; catalog[id].cmds = clone(cmds); setCmds.push([id, by]); return true; },
    }),
    unregisterItemMenu: (id) => { delete menus[id]; },
    closeBag() { this.closed++; },
    count: (p, id) => acct(p).items[id] || 0,
    give: (p, id, n = 1) => {
      if (!catalog[id]) return { ok: false, msg: "no item" };
      if (opts.full) return { ok: false, msg: "กระเป๋าเต็ม" };
      const a = acct(p); a.items[id] = (a.items[id] || 0) + n; return { ok: true };
    },
    take: (p, id, n = 1) => { if (opts.failTake && opts.failTake(id)) return false; const a = acct(p); if ((a.items[id] || 0) < n) return false; a.items[id] -= n; if (!a.items[id]) delete a.items[id]; return true; },
  };
}

const FXCAT = { magic: [{ name: "Spark Small", path: "/Game/VFX/Spells/NS_Spark_Small.NS_Spark_Small" }, { name: "Cauldron Bubbling", path: "/Game/VFX/Env/NS_Cauldron_Bubbling.NS_Cauldron_Bubbling" }],
  env: [{ name: "Steam Puff", path: "/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff" }, { name: "Boil Water", path: "/Game/VFX/Env/NS_BoilWater.NS_BoilWater" }] };
function makeWorld(dataDir, opts = {}) {
  const handlers = {}, clientHandlers = {}, exportsReg = {}, intervals = [], errors = [], logs = [], timeouts = [];
  const players = [];
  const clock = opts.clock || { t: 1000000 };
  const perms = opts.perms || {};
  const objects = {};
  const apis = { ...(opts.apis || {}) };
  if (opts.bag !== false) apis.Portkey_Bag = opts.bagApi || makeBag(opts.bagOpts);
  if (opts.host !== false) apis["sixski-admin"] = { can: (p, perm) => !!(perms[p.accountId] || []).includes(perm), registerPerms: (...a) => { apis["sixski-admin"].perms = a; return 1; }, log: () => {},
    registerPage: (def) => { apis["sixski-admin"].page = def; return true; }, unregisterPage: (id) => { apis["sixski-admin"].unreg = id; return true; }, refreshPage: () => {} };
  const D = { now: () => clock.t };
  const ctx = {
    require, process, JSON, Math, Number, String, Object, Array, Date: D, Map, Set, Error,
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => errors.push(a.join(" ")), error: (...a) => errors.push(a.join(" ")) },
    setInterval: (fn) => { intervals.push(fn); return intervals.length; },
    clearInterval: () => {},
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; }, clearTimeout: () => {},
    Events: { on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); }, onClient: (n, fn) => { clientHandlers[n] = fn; } },
    Exports: { register: (name, api) => { exportsReg[name] = api; }, get: (res) => apis[res] || null },
    PlayerManager: { getAll: () => players.slice() },
  };
  if (opts.worldObject !== false) ctx.WorldObject = { create: (key, model, o) => { objects[key] = { model, ...o }; return {}; }, destroy: (key) => { delete objects[key]; } };
  const fx = {}, fxMade = [];
  if (opts.fx !== false) ctx.Fx = { create: (key, pth, o) => { fx[key] = { path: pth, ...o }; fxMade.push([key, pth]); return {}; }, destroy: (key) => { delete fx[key]; },
    catalog: () => (opts.fxCat !== undefined ? opts.fxCat : FXCAT) };
  if (opts.loot) { ctx.LootSpots = opts.loot.LootSpots; ctx.World = opts.loot.World; if (opts.loot.Lootables) ctx.Lootables = opts.loot.Lootables; }
  ctx.globalThis = ctx;
  ctx.__PKPOT_DATA_DIR = dataDir;
  ctx.__PKPOT_BAG_IMG = opts.bagImg || path.join(dataDir, "bagimg");
  ctx.__dirname = path.join(__dirname, "..", "server");
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "server/main.js" });
  const W = {
    ctx, handlers, clientHandlers, exportsReg, errors, logs, players, apis, clock, objects, fx, fxMade,
    bag: () => apis.Portkey_Bag,
    api: () => exportsReg.api,
    tick: () => intervals[0](),
    wait: (sec) => { clock.t += sec * 1000; intervals[0](); },
    player(id, acc, name, pos) {
      const p = { id, accountId: acc, nickname: name, position: { ...(pos || { x: 0, y: 0, z: 0 }) }, sent: [], chat: [], health: 100, maxHealth: 1000,
        emit(ev, d) { this.sent.push([ev, JSON.parse(d)]); }, sendChat(t) { this.chat.push(t); }, setHealth(h) { this.health = h; },
        location() { return { ...this.position, yaw: 0, areaId: "Overland" }; } };
      players.push(p); return p;
    },
    cmd(p, line) { const [c, ...a] = line.replace(/^\//, "").split(" "); for (const fn of handlers.chatCommand || []) fn(p, line, c, a); },
    client(p, ev, d) { clientHandlers[ev](p, JSON.stringify(d || {})); },
    last(p, ev) { const x = p.sent.filter((s) => s[0] === ev); return x.length ? x[x.length - 1][1] : null; },
    stop() { for (const fn of handlers.resourceStop || []) fn("Portkey_Potion"); },
    started(name) { for (const fn of handlers.resourceStart || []) fn(name); },
    flush() { while (timeouts.length) timeouts.shift()(); },
    page: () => apis["sixski-admin"].page,
    admin(p, type, data) { return apis["sixski-admin"].page.act(p, type, data || {}); },
  };
  return W;
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "pkpot-"));
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test("เปิดแล้วสร้างไอเท็มวัตถุดิบ + หมวด และเขียน config · v1.19.0 ไม่สร้างขวดของระบบ ไม่มีเมนูดื่มของตัวเอง", () => {
  const dir = tmp(), W = makeWorld(dir);
  const B = W.bag();
  assert.ok(!B.catalog.potion_wiggenweld && !B.catalog.potion_felix, "no system bottles");
  assert.ok(!B.menus.Portkey_Potion, "no own drink menu");
  assert.ok(B.catalog.ing_dittany && !B.catalog.bait_horklump, "ingredient items, no fishing bait made");
  assert.deepStrictEqual(B.cats.map((c) => c.id), ["potioning", "potion"]);
  assert.ok(fs.existsSync(path.join(dir, "config.json")), "config written");
  assert.strictEqual(W.errors.length, 0, W.errors.join("\n"));
  assert.ok(W.logs.some((l) => l.includes("v1.23.0 ready")));
});

test("เหยื่อตกปลาที่มีอยู่แล้ว ไม่ถูกเขียนทับชื่อ/หมวด", () => {
  const W = makeWorld(tmp(), { bagOpts: { catalog: { bait_lacewing: { label: "แมลงปีกลูกไม้", category: "fishbait" } } } });
  assert.strictEqual(W.bag().catalog.bait_lacewing.category, "fishbait");
});

test("แอดมินวางโต๊ะ (ค่าเริ่มต้น = โต๊ะธรรมดา + หม้อทองแดง) · สลับโต๊ะของเกม · คนไม่มีสิทธิ์วางไม่ได้", () => {
  const W = makeWorld(tmp(), { perms: { a1: ["Portkey_Potion.potionAdmin"] } });
  const adm = W.player(1, "a1", "Admin", { x: 1000, y: 0, z: 100 }), u = W.player(2, "u1", "User");
  W.cmd(u, "/potionstation");
  assert.ok(u.chat.some((c) => c.includes("No permission")));
  W.cmd(adm, "/potionstation Lab");
  const o = W.objects.pkpot_st1;
  assert.ok(o && o.model.includes("SM_HW_PotionTableBasic1"), "table");
  assert.strictEqual(o.x, 1120); // หน้าผู้เล่น 1.2 ม.
  assert.ok(W.objects.pkpot_st1_cauldron.model.includes("SM_Sanc_CauldronCopper_01A"), "copper cauldron");
  assert.strictEqual(W.objects.pkpot_st1_cauldron.z, o.z + 92, "cauldron on table top");
  assert.ok(!W.objects.pkpot_st1_rack, "rack off by default");
  assert.strictEqual(W.api().stations()[0].name, "Lab");
  const pushed = W.last(u, "pkpot:stations");
  assert.ok(pushed.list.length === 1, "stations pushed to everyone");
  assert.ok(pushed.anims.loop.includes("Hu_PotionStation_01_Loop"), "anims pushed");
  W.cmd(adm, "/potionmodel game");
  assert.ok(W.objects.pkpot_st1.model.includes("BP_PotionStation.BP_PotionStation_C"), "respawn as game station");
  assert.ok(!W.objects.pkpot_st1_cauldron, "game station has its own cauldron");
  W.cmd(adm, "/potionmodel table");
  W.cmd(adm, "/potioncauldron gold");
  assert.ok(W.objects.pkpot_st1_cauldron.model.includes("Gold"));
  W.cmd(adm, "/potionpart cauldron z -4");
  assert.strictEqual(W.objects.pkpot_st1_cauldron.z, o.z + 88);
  W.cmd(adm, "/potionpart rack on");
  assert.ok(W.objects.pkpot_st1_rack.model.includes("PotionTable_Rack_A"));
  W.cmd(adm, "/potionstationdel");
  assert.strictEqual(W.api().stations().length, 0);
  assert.ok(!W.objects.pkpot_st1, "despawned");
});

function setup(opts) {
  const dir = (opts && opts.dir) || tmp();
  const W = makeWorld(dir, { perms: { a1: ["Portkey_Potion.potionAdmin"] }, ...(opts || {}) });
  const p = W.player(1, "a1", "Mira", { x: 0, y: 0, z: 100 });
  if (!W.api().stations().length) W.cmd(p, "/potionstation");
  p.position = { x: 120, y: 0, z: 10 };
  return { W, p, dir };
}

test("เปิดหน้าปรุงยา: ไกลเปิดไม่ได้ · ใกล้ได้รายการสูตร 7 สูตร", () => {
  const { W, p } = setup();
  p.position = { x: 5000, y: 0, z: 0 };
  W.client(p, "pkpot:open", { id: "st1" });
  assert.ok(W.last(p, "pkpot:notify").msg.includes("ไกล"));
  assert.strictEqual(W.last(p, "pkpot:ui"), null);
  p.position = { x: 120, y: 0, z: 10 };
  W.client(p, "pkpot:open", { id: "st1" });
  const ui = W.last(p, "pkpot:ui");
  assert.strictEqual(ui.recipes.length, 7);
  const wig = ui.recipes.find((r) => r.id === "potion_007");
  assert.deepStrictEqual(wig.ings.map((g) => g.en), ["Horklump Juice", "Dittany Leaves"]);
  assert.strictEqual(wig.can, false);
  // v1.19.0 ชื่อ/หมวด/ผลตอนใช้ มาจากไอเท็มในกระเป๋า
  assert.strictEqual(wig.label, "น้ำยาเพิ่มเลือด(เล็ก)");
  assert.strictEqual(wig.cat, "heal");
  assert.strictEqual(wig.fx, "เลือด +30");
  assert.strictEqual(ui.recipes.find((r) => r.id === "potion_010").fx, "แก้พิษ");
});

test("ปรุง: ไม่มีวัตถุดิบ = ไม่ได้ · มีแล้วหักของ เริ่มปรุง เล่นท่า · หม้อเต็มตาม maxBrews", () => {
  const { W, p } = setup();
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "potion_007" }); W.client(p, "pkpot:open", { id: "st1" });
  assert.ok(W.last(p, "pkpot:notify").msg.includes("วัตถุดิบไม่พอ"));
  W.cmd(p, "/potionkit 2");
  const B = W.bag();
  assert.strictEqual(B.count(p, "ing_dittany"), 2);
  W.client(p, "pkpot:brew", { recipe: "potion_007" }); W.client(p, "pkpot:open", { id: "st1" });
  assert.strictEqual(B.count(p, "ing_dittany"), 1);
  assert.strictEqual(B.count(p, "mat_horklump"), 1);
  assert.strictEqual(W.api().brewsOf(p).length, 1);
  const anim = W.last(p, "pkpot:anim");
  assert.ok(anim.clips[0].includes("PotionTable_AddIngredients"));
  // กดรัวระหว่างใส่วัตถุดิบ = ไม่นับ
  W.client(p, "pkpot:brew", { recipe: "potion_008" }); W.client(p, "pkpot:open", { id: "st1" });
  assert.strictEqual(W.api().brewsOf(p).length, 1);
  W.clock.t += 5000;
  W.client(p, "pkpot:brew", { recipe: "potion_008" }); W.client(p, "pkpot:open", { id: "st1" });
  assert.strictEqual(W.api().brewsOf(p).length, 2);
  W.clock.t += 5000;
  W.client(p, "pkpot:brew", { recipe: "potion_003" }); W.client(p, "pkpot:open", { id: "st1" });
  assert.strictEqual(W.api().brewsOf(p).length, 2);
  assert.ok(W.last(p, "pkpot:notify").msg.includes("2 หม้อ"));
});

test("เก็บยา: ยังไม่เสร็จเก็บไม่ได้ · เสร็จแล้วแจ้งครั้งเดียว · เก็บแล้วยาเข้ากระเป๋า", () => {
  const { W, p } = setup();
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "potion_007" }); W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:collect");
  assert.ok(W.last(p, "pkpot:notify").msg.includes("ยังไม่มี"));
  W.wait(61);
  const told = p.sent.filter((s) => s[0] === "pkpot:notify" && s[1].msg.includes("ปรุงเสร็จแล้ว"));
  assert.strictEqual(told.length, 1);
  W.wait(5);
  assert.strictEqual(p.sent.filter((s) => s[0] === "pkpot:notify" && s[1].msg.includes("ปรุงเสร็จแล้ว")).length, 1, "told once");
  W.client(p, "pkpot:collect");
  assert.strictEqual(W.bag().count(p, "potion_007"), 1);
  assert.strictEqual(W.api().brewsOf(p).length, 0);
});

test("กระเป๋าเต็มตอนเก็บ: ยายังอยู่ในหม้อ ไม่หาย", () => {
  const { W, p } = setup();
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "potion_007" }); W.client(p, "pkpot:open", { id: "st1" });
  W.cmd(p, "/potiondone");
  const B = W.bag(), give = B.give;
  B.give = () => ({ ok: false, msg: "กระเป๋าเต็ม" });
  W.client(p, "pkpot:collect");
  assert.strictEqual(W.api().brewsOf(p).length, 1);
  assert.ok(W.last(p, "pkpot:notify").msg.includes("กระเป๋าเต็ม"));
  B.give = give;
  W.client(p, "pkpot:collect");
  assert.strictEqual(B.count(p, "potion_007"), 1);
});

test("หักวัตถุดิบพลาดกลางทาง: คืนของที่หักไปแล้ว ไม่เริ่มปรุง", () => {
  const { W, p } = setup({ bagOpts: { failTake: (id) => id === "ing_dittany" } });
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "potion_007" }); W.client(p, "pkpot:open", { id: "st1" });
  assert.strictEqual(W.bag().count(p, "mat_horklump"), 5);
  assert.strictEqual(W.api().brewsOf(p).length, 0);
});

test("ยาที่ปรุงผูกกับตัวละคร: ออกแล้วเข้าใหม่ (id ใหม่) / รีสตาร์ท resource ยังอยู่ · ตัวละครอื่นในบัญชีเดียวกันไม่เห็น", () => {
  const { W, p, dir } = setup();
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "potion_005" }); W.client(p, "pkpot:open", { id: "st1" });
  W.stop();
  const W2 = makeWorld(dir, { clock: W.clock });
  const back = W2.player(77, "a1", "Mira");
  const alt = W2.player(78, "a1", "Other");
  assert.strictEqual(W2.api().brewsOf(back).length, 1);
  assert.strictEqual(W2.api().brewsOf(back)[0].recipe, "potion_005");
  assert.strictEqual(W2.api().brewsOf(alt).length, 0);
  assert.strictEqual(W2.api().stations().length, 1, "station saved");
  assert.ok(W2.objects.pkpot_st1, "station respawned");
});

test("v1.6.0 ยกเลิกหม้อ: คืนวัตถุดิบเข้ากระเป๋า · เสร็จแล้วยกเลิกไม่ได้ · ไกลโต๊ะยกเลิกไม่ได้ · หม้อเก่า (ไม่มี ings) คืนตามสูตร", () => {
  const { W, p, dir } = setup();
  W.cmd(p, "/potionkit 2");
  const B = W.bag();
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "potion_007" }); W.client(p, "pkpot:open", { id: "st1" });
  assert.strictEqual(B.count(p, "ing_dittany"), 1);
  W.client(p, "pkpot:cancel", { i: 0 });
  assert.strictEqual(W.api().brewsOf(p).length, 0);
  assert.strictEqual(B.count(p, "ing_dittany"), 2, "refunded");
  assert.strictEqual(B.count(p, "mat_horklump"), 2);
  assert.ok(W.last(p, "pkpot:notify").msg.includes("คืนวัตถุดิบ"));
  assert.strictEqual(W.last(p, "pkpot:ui").brews.length, 0, "ui refreshed");
  // เสร็จแล้ว = ยกเลิกไม่ได้ (ต้องเก็บ)
  W.clock.t += 5000;
  W.client(p, "pkpot:brew", { recipe: "potion_007" }); W.client(p, "pkpot:open", { id: "st1" });
  W.wait(61);
  W.client(p, "pkpot:cancel", { i: 0 });
  assert.strictEqual(W.api().brewsOf(p).length, 1);
  assert.ok(W.last(p, "pkpot:notify").msg.includes("เสร็จแล้ว"));
  W.client(p, "pkpot:collect");
  // ไกลโต๊ะ
  W.clock.t += 5000;
  W.client(p, "pkpot:brew", { recipe: "potion_008" }); W.client(p, "pkpot:open", { id: "st1" });
  p.position = { x: 9000, y: 0, z: 0 };
  W.client(p, "pkpot:cancel", { i: 0 });
  assert.strictEqual(W.api().brewsOf(p).length, 1);
  assert.ok(W.last(p, "pkpot:notify").msg.includes("ไกล"));
  // หม้อเก่าก่อน v1.6.0 (ไม่มี ings) คืนตามสูตร
  W.stop();
  const f = require("path").join(dir, "players.json"), J = JSON.parse(require("fs").readFileSync(f, "utf8"));
  for (const r of Object.values(J)) for (const b of r.brews || []) delete b.ings;
  require("fs").writeFileSync(f, JSON.stringify(J));
  const W2 = makeWorld(dir, { clock: W.clock, bagApi: W.bag() });
  const q = W2.player(77, "a1", "Mira"); q.position = { x: 120, y: 0, z: 10 };
  const before = W2.bag().count(q, "ing_knotgrass");
  W2.client(q, "pkpot:open", { id: "st1" });
  W2.client(q, "pkpot:cancel", { i: 0 });
  assert.strictEqual(W2.api().brewsOf(q).length, 0);
  assert.strictEqual(W2.bag().count(q, "ing_knotgrass"), before + 1, "refunded by recipe");
});

test("v1.6.0 หมวดสูตร (แท็บ) + ตำแหน่งหน้าต่างผูกกับตัวละคร จำหลังรีสตาร์ท · reset ล้าง · ค่าเสียไม่บันทึก", () => {
  const { W, p, dir } = setup();
  W.client(p, "pkpot:open", { id: "st1" });
  const cats = Object.fromEntries(W.last(p, "pkpot:ui").recipes.map((r) => [r.id, r.cat]));
  assert.deepStrictEqual(cats, { potion_007: "heal", potion_008: "heal", potion_009: "heal", potion_003: "heal", potion_005: "heal", potion_006: "heal", potion_010: "heal" });
  assert.strictEqual(W.last(p, "pkpot:ui").pos, null);
  W.client(p, "pkpot:pos", { x: 0.3, y: 0.7, z: 0.6 });
  W.client(p, "pkpot:pos", { x: 0.3, y: 0.7, z: 0.6 });
  W.client(p, "pkpot:pos", { x: "junk" });
  W.stop();
  const W2 = makeWorld(dir, { clock: W.clock });
  const q = W2.player(77, "a1", "Mira"); q.position = { x: 120, y: 0, z: 10 };
  W2.client(q, "pkpot:open", { id: "st1" });
  assert.deepStrictEqual(W2.last(q, "pkpot:ui").pos, { x: 0.3, y: 0.7, z: 0.6 }, "kept with size, junk ignored");
  W2.client(q, "pkpot:pos", { x: 0.3, y: 0.7, z: 9 });
  W2.client(q, "pkpot:open", { id: "st1" });
  assert.strictEqual(W2.last(q, "pkpot:ui").pos.z, 1, "size clamped");
  const alt = W2.player(78, "a1", "Other"); alt.position = { x: 120, y: 0, z: 10 };
  W2.client(alt, "pkpot:open", { id: "st1" });
  assert.strictEqual(W2.last(alt, "pkpot:ui").pos, null, "other character has own position");
  W2.client(q, "pkpot:pos", { reset: true });
  W2.client(q, "pkpot:open", { id: "st1" });
  assert.strictEqual(W2.last(q, "pkpot:ui").pos, null, "reset");
});

test("ไม่มีกระเป๋า / ไม่มี WorldObject: ไม่พัง /potioncheck บอกว่าอะไรไม่ทำงาน", () => {
  const W = makeWorld(tmp(), { bag: false, worldObject: false, perms: { a1: ["Portkey_Potion.potionAdmin"] } });
  const p = W.player(1, "a1", "Mira");
  W.cmd(p, "/potionstation");
  W.cmd(p, "/potioncheck");
  assert.ok(p.chat.some((c) => c.includes("Portkey_Bag not running")));
  assert.ok(p.chat.some((c) => c.includes("no WorldObject API")));
  W.client(p, "pkpot:open", { id: "st1" });
  assert.ok(W.last(p, "pkpot:notify").msg.includes("กระเป๋า"));
});

test("config เสีย / ค่าแปลก ถูกแก้เป็นค่าปลอดภัย", () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ key: "ESC", maxBrews: 999, model: "../x", stations: [{ id: "lab", x: 1, y: 2, z: 3 }, { id: "lab", x: 4, y: 5, z: 6 }, { x: "bad" }],
    seeded: ["v119"], recipes: [{ id: "x1", item: "potion_003", ings: { nope: 1 } }, { id: "x2", item: "potion_005", secs: -5, ings: { dittany: 2 }, cat: "zzz" }, { id: "x3", ings: { dittany: 1 } }, { id: "x4", item: "potion_005" }, { id: "x1", item: "potion_006" }] }));
  const W = makeWorld(dir);
  const cfg = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
  assert.strictEqual(cfg.key, "f");
  assert.strictEqual(cfg.maxBrews, 10);
  assert.strictEqual(cfg.model, "table");
  assert.deepStrictEqual(cfg.stations.map((s) => s.id), ["lab", "lab_2"]);
  // v1.19.0 ไม่มีไอเท็ม = ตัดทิ้ง · ไอเท็ม/id ซ้ำ = ตัวหลังออก · ไม่มีวัตถุดิบ = เก็บไว้ (หน้าแอดมินเตือน)
  assert.deepStrictEqual(cfg.recipes.map((r) => r.id), ["x1", "x2"]);
  assert.deepStrictEqual(cfg.recipes[0].ings, {});
  assert.strictEqual(cfg.recipes[1].secs, 0);
  assert.strictEqual(cfg.recipes[1].cat, "sp");
  fs.writeFileSync(path.join(dir, "config.json"), "{broken");
  const W2 = makeWorld(dir);
  assert.strictEqual(W2.api().recipes().length, 7);
  assert.ok(W2.errors.some((e) => e.includes("read config.json failed")));
});

test("/potioncheck ทำงานครบ ไม่มี error", () => {
  const { W, p } = setup();
  W.cmd(p, "/potioncheck");
  assert.ok(p.chat.length >= 5);
  assert.ok(p.chat.some((c) => c.includes("Stations: 1")));
  assert.ok(p.chat.some((c) => c.includes("Station card: OK")), p.chat.join("\n"));
  assert.ok(p.chat.some((c) => c.includes("Brewing tags: 0 pots")), p.chat.join("\n"));
  assert.ok(p.chat.some((c) => /Cauldrons: \d+ on \d+ station/.test(c)), p.chat.join("\n"));
  assert.ok(!p.chat.some((c) => c.includes("failed")));
});

test("Portkey_Bag restart: ไม่ขึ้น error ตัวเก่า ใช้กระเป๋าตัวใหม่ (ลงทะเบียนไอเท็ม/เมนูใหม่เอง)", () => {
  const { W, p } = setup();
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "potion_007" }); W.client(p, "pkpot:open", { id: "st1" });
  W.cmd(p, "/potiondone");
  // กระเป๋าตัวเก่าหยุด: ทุกคำสั่งโยน error แบบ ArcaneMP
  const old = W.bag(), dead = () => { throw new Error("The function belongs to a resource that has stopped"); };
  for (const k of Object.keys(old)) if (typeof old[k] === "function") old[k] = dead;
  const fresh = makeBag({ accts: old.accts, catalog: old.catalog });
  W.apis.Portkey_Bag = fresh;
  // ยังไม่ได้รับ resourceStart (เช่น restart ก่อนเราโหลด): เจอ error แล้วลองใหม่เอง
  W.client(p, "pkpot:collect");
  assert.strictEqual(fresh.count(p, "potion_007"), 1, "collected via new bag");
  assert.ok(!fresh.menus.Portkey_Potion, "v1.19.0 no own drink menu");
  // resourceStart แบบปกติ
  const fresh2 = makeBag({ accts: fresh.accts, catalog: fresh.catalog });
  W.apis.Portkey_Bag = fresh2;
  W.started("Portkey_Bag"); W.flush();
  assert.ok(!fresh2.menus.Portkey_Potion, "still no own menu after resourceStart");
  W.cmd(p, "/potionkit 1");
  assert.ok(p.chat[p.chat.length - 1].includes("Gave 1"), p.chat[p.chat.length - 1]);
});

test("sixski-admin restart: ลงทะเบียนหน้า + สิทธิ์ใหม่", () => {
  const { W } = setup();
  const H = W.apis["sixski-admin"];
  H.page = null; H.perms = null;
  W.started("sixski-admin"); W.flush();
  assert.ok(H.page && H.page.id === "potion", "page");
  assert.ok(H.perms, "perms");
});

test("config v1.0.0 เดิม (โต๊ะของเกม + stirAnims): ย้ายเป็นโต๊ะธรรมดา + หม้อ และย้ายท่าเข้า anims", () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ model: "game", stirAnims: ["/Game/X/MyStir.MyStir"], drinkAnim: "", stations: [{ id: "st1", name: "Old", x: 1, y: 2, z: 3, yaw: 0 }] }));
  const W = makeWorld(dir);
  const cfg = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
  assert.strictEqual(cfg.model, "table");
  assert.strictEqual(cfg.stations[0].model, "table");
  assert.strictEqual(cfg.stations[0].cauldron, "copper");
  assert.strictEqual(cfg.anims.add, "/Game/X/MyStir.MyStir");
  assert.strictEqual(cfg.anims.drink, "");
  assert.ok(cfg.anims.enter.includes("Hu_PotionStation_01_Enter"));
  assert.ok(!("stirAnims" in cfg) && !("drinkAnim" in cfg));
  assert.ok(W.objects.pkpot_st1_cauldron, "cauldron spawned");
  // รอบสองไม่เปลี่ยนแล้ว (ตั้งโต๊ะของเกมเองได้)
  cfg.model = "game"; cfg.stations[0].model = "game";
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify(cfg));
  const W2 = makeWorld(dir);
  assert.strictEqual(W2.api().stations()[0].model, "game");
});

test("หน้า 🧪 ปรุงยา ในเมนู ADMIN: สิทธิ์ · วาง/แก้/ขยับ/ลบโต๊ะ · ท่าทาง ค้น/ลอง/ตั้ง · เวลา", () => {
  const { W, p } = setup();
  const u = W.player(2, "u1", "User", { x: 0, y: 0, z: 0 });
  const pg = W.page();
  assert.strictEqual(pg.name, "🧪 ปรุงยา");
  assert.strictEqual(pg.show(u), false);
  assert.strictEqual(pg.show(p), true);
  assert.ok(W.admin(u, "stationAdd", {}).error, "no perm");
  let st = pg.state(p);
  assert.strictEqual(st.stations.length, 1);
  assert.strictEqual(st.stations[0].cauldron, "copper");
  assert.strictEqual(st.anims.length, 5);
  // วางโต๊ะที่ 2 · ตั้งชื่อ · เปลี่ยนหม้อ · ขยับ · ชั้นวาง
  p.position = { x: 5000, y: 0, z: 100 };
  assert.ok(typeof W.admin(p, "stationAdd", { name: "ห้องปรุง" }) === "string");
  st = pg.state(p);
  const id = st.stations[1].id;
  assert.strictEqual(st.stations[1].name, "ห้องปรุง");
  W.admin(p, "stationEdit", { id, cauldron: "brass" });
  assert.ok(W.objects[`pkpot_${id}_cauldron`].model.includes("Brass"));
  W.admin(p, "stationEdit", { id, part: "cauldron", nudge: { z: 5, yaw: 200 } });
  assert.strictEqual(pg.state(p).stations[1].parts.cauldron.z, 97);
  assert.strictEqual(pg.state(p).stations[1].parts.cauldron.yaw, -160, "yaw wraps");
  W.admin(p, "stationEdit", { id, part: "pipes", on: true });
  assert.ok(W.objects[`pkpot_${id}_pipes`]);
  W.admin(p, "stationEdit", { id, part: "cauldron", reset: true });
  assert.strictEqual(pg.state(p).stations[1].parts.cauldron.z, 92);
  W.admin(p, "stationEdit", { id, cauldron: "none" });
  assert.ok(!W.objects[`pkpot_${id}_cauldron`], "no cauldron");
  assert.ok(W.admin(p, "stationEdit", { id, cauldron: "../x" }).error);
  // ท่าทาง (อ่านรายชื่อท่าจาก Portkey_Bag/gamedata ใน repo)
  const r = W.admin(p, "animSearch", { q: "potionstation loop" });
  assert.ok(/เจอ [1-9]/.test(r), r);
  const hit = pg.state(p).search.list[0][0];
  assert.ok(hit.includes("PotionStation"));
  W.admin(p, "animTry", { path: hit });
  assert.strictEqual(W.last(p, "pkpot:anim").clips[0], hit);
  W.admin(p, "animSet", { slot: "loop", path: "/Game/A/B.B" });
  assert.strictEqual(W.last(u, "pkpot:stations").anims.loop, "/Game/A/B.B", "pushed to players");
  assert.ok(W.admin(p, "animSet", { slot: "loop", path: "C:\\x" }).error);
  W.admin(p, "animSet", { slot: "enter", off: true });
  assert.strictEqual(W.last(u, "pkpot:stations").anims.enter, "");
  W.admin(p, "animSet", { slot: "loop", reset: true });
  assert.ok(W.last(u, "pkpot:stations").anims.loop.includes("Hu_PotionStation_01_Loop"));
  W.admin(p, "secs", { stirSec: 6, enterSec: 99 });
  assert.strictEqual(pg.state(p).secs.stirSec, 6);
  assert.strictEqual(pg.state(p).secs.enterSec, 15);
  // ลบ
  W.admin(p, "stationDel", { id });
  assert.strictEqual(pg.state(p).stations.length, 1);
  assert.ok(!W.objects[`pkpot_${id}`] && !W.objects[`pkpot_${id}_pipes`], "all parts removed");
  W.stop();
  assert.strictEqual(W.apis["sixski-admin"].unreg, "potion");
});

test("กดปรุง: ท่าใส่วัตถุดิบ แล้วกลับไปคนหม้อ (back)", () => {
  const { W, p } = setup();
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "potion_007" }); W.client(p, "pkpot:open", { id: "st1" });
  const a = W.last(p, "pkpot:anim");
  assert.ok(a.clips[0].includes("AddIngredients") && a.back === true);
});

test("v1.2.0 เอฟเฟค: เลือกน้ำเดือดให้เอง · เดือดตรงหม้อ · ปิดหม้อ = ไม่มีเดือด · ลบโต๊ะ = ลบเอฟเฟค", () => {
  const { W, p, dir } = setup();
  const st = W.api().stations()[0];
  const cfg = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
  assert.ok(cfg.fx.boil.includes("NS_Cauldron_Bubbling"), "auto-picked cauldron bubbling: " + cfg.fx.boil);
  assert.strictEqual(cfg.fx.auto, false);
  const b = W.fx[`pkpot_${st.id}_boil`];
  assert.ok(b && b.path.includes("Cauldron_Bubbling"), "boiling at station");
  assert.strictEqual(b.ttl, undefined, "boil has no ttl");
  const cz = W.objects[`pkpot_${st.id}_cauldron`].z;
  assert.strictEqual(b.z, cz + 30, "boil above cauldron");
  // ปิดหม้อ
  W.admin(p, "stationEdit", { id: st.id, cauldron: "none" });
  assert.ok(!W.fx[`pkpot_${st.id}_boil`], "no cauldron = no boil");
  W.admin(p, "stationEdit", { id: st.id, cauldron: "gold" });
  assert.ok(W.fx[`pkpot_${st.id}_boil`], "boil back with cauldron");
  W.admin(p, "stationDel", { id: st.id });
  assert.ok(!W.fx[`pkpot_${st.id}_boil`], "deleted station drops boil");
  assert.deepStrictEqual(W.errors, []);
});

test("v1.2.0 เอฟเฟค: แอดมินผู้ใช้เลือกเองแล้ว ไม่ถูกเลือกทับ · ไม่มีชื่อที่เข้า = ไม่เลือก · ไม่มี Fx = ไม่พัง", () => {
  const dir = tmp();
  const W1 = makeWorld(dir, { fxCat: { a: [{ name: "Spark", path: "/Game/VFX/NS_Spark.NS_Spark" }] } });
  const c1 = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
  assert.strictEqual(c1.fx.boil, "");
  assert.strictEqual(c1.fx.auto, false, "only tries once");
  const dir2 = tmp();
  const W2 = makeWorld(dir2, { fx: false, perms: { a1: ["Portkey_Potion.potionAdmin"] } });
  const p = W2.player(1, "a1", "Mira");
  W2.cmd(p, "/potionstation"); W2.cmd(p, "/potioncheck"); W2.cmd(p, "/potionfx");
  assert.ok(p.chat.some((t) => /FX: FAIL/.test(t)), "check says no Fx");
  assert.ok(p.chat.some((t) => /No Fx API/.test(t)));
  assert.deepStrictEqual(W2.errors, []);
  void W1;
});

test("v1.2.0 เอฟเฟค: catalog มาทีหลัง → tick เลือกแล้วเดือดทุกโต๊ะ · repeatSec เล่นซ้ำ", () => {
  const dir2 = tmp();
  const W2 = makeWorld(dir2, { perms: { a1: ["Portkey_Potion.potionAdmin"] }, fxCat: [] });
  const p = W2.player(1, "a1", "Mira");
  W2.cmd(p, "/potionstation");
  const id = W2.api().stations()[0].id;
  assert.ok(!W2.fx[`pkpot_${id}_boil`]);
  W2.ctx.Fx.catalog = () => FXCAT;
  W2.wait(2);
  assert.ok(W2.fx[`pkpot_${id}_boil`], "picked later and boiling");
  W2.admin(p, "fxNum", { repeatSec: 10 });
  const n0 = W2.fxMade.filter((x) => x[0] === `pkpot_${id}_boil`).length;
  W2.wait(4); assert.strictEqual(W2.fxMade.filter((x) => x[0] === `pkpot_${id}_boil`).length, n0, "not yet");
  W2.wait(7); assert.strictEqual(W2.fxMade.filter((x) => x[0] === `pkpot_${id}_boil`).length, n0 + 1, "repeated");
});

test("v1.2.0 เอฟเฟค: ตอนใส่วัตถุดิบมีเอฟเฟคแวบแล้วหายเอง", () => {
  const { W, p } = setup();
  W.admin(p, "fxSet", { slot: "burst", path: "/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff" });
  W.flush();
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "potion_007" }); W.client(p, "pkpot:open", { id: "st1" });
  const k = Object.keys(W.fx).find((x) => x.startsWith("pkpot_fx_"));
  assert.ok(k && W.fx[k].path.includes("Steam_Puff") && W.fx[k].ttl === 3, "burst with ttl 3s");
  W.flush();
  assert.ok(!Object.keys(W.fx).some((x) => x.startsWith("pkpot_fx_")), "burst removed");
});

test("v1.2.0 หน้า 🫧 เอฟเฟค: สิทธิ์ · ค้น · ลอง · ตั้ง/ปิด · ขยับความสูง/ขนาด · ผิวน้ำ", () => {
  const { W, p } = setup();
  const u = W.player(2, "a2", "Nob", { x: 120, y: 0, z: 10 });
  const pg = W.page();
  assert.ok(W.admin(u, "fxSet", { slot: "boil", off: true }).error, "no perm");
  const st = pg.state(p).fx;
  assert.strictEqual(st.on, true); assert.strictEqual(st.total, 4);
  assert.ok(st.boilName === "Cauldron Bubbling");
  assert.ok(st.list.length >= 2 && st.list[0][0].includes("Cauldron"), "scored list, best first");
  W.admin(p, "fxSearch", { q: "steam" });
  assert.strictEqual(pg.state(p).fx.list.length, 1);
  assert.ok(typeof W.admin(p, "fxTry", { path: "/Game/VFX/Env/NS_Steam_Puff.NS_Steam_Puff" }) === "string");
  assert.ok(Object.keys(W.fx).some((k) => k.startsWith("pkpot_fx_")));
  assert.ok(W.admin(p, "fxSet", { slot: "boil", path: "bad" }).error);
  W.admin(p, "fxSet", { slot: "boil", path: "/Game/VFX/Env/NS_BoilWater.NS_BoilWater" });
  assert.ok(W.fx.pkpot_st1_boil.path.includes("BoilWater"));
  W.admin(p, "fxNum", { nudgeZ: 10, boilScale: 2 });
  assert.strictEqual(pg.state(p).fx.boilZ, 40);
  assert.strictEqual(W.fx.pkpot_st1_boil.scale, 2);
  W.admin(p, "fxNum", { boilScale: 999 });
  assert.strictEqual(pg.state(p).fx.boilScale, 10, "clamped");
  W.admin(p, "fxSet", { slot: "boil", off: true });
  assert.ok(!W.fx.pkpot_st1_boil);
  // ผิวน้ำในหม้อ
  W.admin(p, "stationEdit", { id: "st1", part: "liquid", on: true });
  assert.ok(W.objects.pkpot_st1_liquid && W.objects.pkpot_st1_liquid.model.includes("Cauldron_A_Inside"));
  W.admin(p, "stationEdit", { id: "st1", part: "liquid", on: false });
  assert.ok(!W.objects.pkpot_st1_liquid);
  assert.deepStrictEqual(W.errors, []);
});

test("v1.2.0 /potionfx: ลองทีละตัว · ค้น · use · burst · off", () => {
  const { W, p } = setup();
  W.cmd(p, "/potionfx");
  assert.ok(p.chat.some((t) => /#1\/\d+ NS_Cauldron_Bubbling - shown/.test(t)), p.chat.join("\n"));
  W.cmd(p, "/potionfx find steam");
  assert.ok(p.chat.some((t) => /1 effects match "steam"/.test(t)));
  W.cmd(p, "/potionfx use 1");
  assert.ok(W.fx.pkpot_st1_boil.path.includes("Steam_Puff"));
  W.cmd(p, "/potionfx burst 1");
  W.cmd(p, "/potionfx off");
  assert.ok(!W.fx.pkpot_st1_boil);
  W.cmd(p, "/potionfx off burst");
  W.cmd(p, "/potioncheck");
  assert.ok(p.chat.some((t) => /FX: OK \(4 in game\) - boiling off - burst off/.test(t)), p.chat.join("\n"));
  const u = W.player(2, "a2", "Nob");
  W.cmd(u, "/potionfx");
  assert.ok(!u.chat.some((t) => /shown/.test(t)), "no perm");
  assert.deepStrictEqual(W.errors, []);
});

test("v1.3.0 เลือกโต๊ะ/หม้อหลายแบบ: ห้องต้องประสงค์ · หม้อแพลทินัม · ร้านขายหม้อ · ไม่มีหม้อ · โต๊ะของเกม", () => {
  const { W, p } = setup();
  const pg = W.page(), st = () => pg.state(p);
  const keys = st().models.map((m) => m[0]);
  for (const k of ["table", "sanc", "brew", "dwiz1", "hbgst3", "potnr2", "mzoo1", "game"]) assert.ok(keys.includes(k), k);
  assert.ok(st().models.every((m) => m.length === 3), "label + group");
  W.admin(p, "stationEdit", { id: "st1", model: "potnr3" });
  assert.ok(W.objects.pkpot_st1.model.endsWith("SM_Sanc_PotionStationPotnr_03.SM_Sanc_PotionStationPotnr_03"), W.objects.pkpot_st1.model);
  assert.ok(W.objects.pkpot_st1_cauldron, "cauldron still on");
  W.admin(p, "stationEdit", { id: "st1", cauldron: "platinum" });
  assert.ok(W.objects.pkpot_st1_cauldron.model.includes("CauldronPlatinum"));
  W.admin(p, "stationEdit", { id: "st1", cauldron: "shop_m" });
  assert.ok(W.objects.pkpot_st1_cauldron.model.includes("Cauldrons/SM_HM_Cauldron_Cauldron_M"));
  assert.ok(W.fx.pkpot_st1_boil, "boils on any cauldron");
  W.admin(p, "stationEdit", { id: "st1", cauldron: "none" });
  assert.ok(!W.objects.pkpot_st1_cauldron && !W.fx.pkpot_st1_boil);
  assert.ok(W.admin(p, "stationEdit", { id: "st1", model: "nope" }).error);
  assert.ok(W.admin(p, "stationEdit", { id: "st1", model: "custom" }).error, "custom needs a path");
  W.admin(p, "stationEdit", { id: "st1", model: "game" });
  assert.ok(W.objects.pkpot_st1.model.includes("BP_PotionStation") && !W.objects.pkpot_st1_cauldron);
  assert.ok(!W.fx.pkpot_st1_boil, "v1.5.0: game station uses the game's own liquid, our boil off by default");
  assert.strictEqual(st().stations[0].game, true);
  W.cmd(p, "/potionmodel hbgst2");
  assert.ok(W.objects.pkpot_st1.model.includes("Hbgst_02"));
  W.cmd(p, "/potioncauldron hw");
  assert.ok(W.objects.pkpot_st1_cauldron.model.includes("SM_HW_Cauldron_A.SM_HW_Cauldron_A"));
  W.cmd(p, "/potionmodel custom");
  assert.ok(p.chat.some((t) => /Use \/potionmodel table \| sanc/.test(t)));
  assert.deepStrictEqual(W.errors, []);
});

test("v1.3.0 ค้นโมเดลเอง (Portkey_Props): ใช้เป็นโต๊ะ / หม้อ · จำไว้หลังรีสตาร์ท · path เสีย = กลับค่าเริ่มต้น", () => {
  const { W, p, dir } = setup();
  const pg = W.page();
  W.admin(p, "modelSearch", { q: "potiontablebasic" });
  const M = pg.state(p).msearch;
  assert.ok(M.total > 1000, "props catalog loaded: " + M.total);
  assert.ok(M.list.some(([x]) => x.endsWith("SM_Sanc_PotionTableBasic.SM_Sanc_PotionTableBasic")), JSON.stringify(M.list));
  assert.ok(M.list.every(([x]) => /\/SM_[^/]*$/.test(x)), "only SM_");
  const tbl = M.list.find(([x]) => x.includes("SM_Sanc_PotionTableBasic"))[0];
  W.admin(p, "stationEdit", { id: "st1", modelPath: tbl });
  assert.strictEqual(W.objects.pkpot_st1.model, tbl);
  W.admin(p, "modelSearch", { q: "chess rook cauldron" });
  const pot = pg.state(p).msearch.list[0][0];
  W.admin(p, "stationEdit", { id: "st1", cauldronPath: pot });
  assert.strictEqual(W.objects.pkpot_st1_cauldron.model, pot);
  const s0 = pg.state(p).stations[0];
  assert.strictEqual(s0.model, "custom"); assert.strictEqual(s0.modelName, "SM_Sanc_PotionTableBasic"); assert.ok(s0.cauldronName.includes("Rook"));
  assert.ok(W.admin(p, "stationEdit", { id: "st1", modelPath: "C:/bad" }).error);
  W.stop();
  const W2 = makeWorld(dir, { perms: { a1: ["Portkey_Potion.potionAdmin"] } });
  assert.strictEqual(W2.objects.pkpot_st1.model, tbl, "kept after restart");
  // path เสียในไฟล์
  const cfgFile = path.join(dir, "config.json"), cfg = JSON.parse(fs.readFileSync(cfgFile, "utf8"));
  cfg.stations[0].modelPath = "bad"; cfg.stations[0].cauldronPath = "";
  fs.writeFileSync(cfgFile, JSON.stringify(cfg));
  W2.stop();
  const W3 = makeWorld(dir, {});
  assert.ok(W3.objects.pkpot_st1.model.includes("SM_HW_PotionTableBasic1"), "fallback table");
  assert.ok(W3.objects.pkpot_st1_cauldron.model.includes("CauldronCopper"), "fallback cauldron");
  assert.deepStrictEqual(W.errors.concat(W2.errors, W3.errors), []);
});

test("v1.4.0 รูปจากเกม: คัดลอกไปคลังรูปกระเป๋า · ยา/วัตถุดิบ/เหยื่อตกปลาได้รูป · แอดมินเปลี่ยนรูปเองไม่ทับ · หน้าปรุงยาส่งรูปไป", () => {
  const dir = tmp(), img = path.join(dir, "bagimg");
  const B = makeBag({ catalog: { bait_lacewing: { label: "เหยื่อ", category: "bait" }, potion_003: { label: "x", image: "img/items/my_maxima.png", category: "potion", cmds: [] } } });
  const W = makeWorld(dir, { bagApi: B, perms: { a1: ["Portkey_Potion.potionAdmin"] } });
  const files = fs.readdirSync(img);
  assert.strictEqual(files.filter((f) => /^pkpot_(pot|ing)_.*\.webp$/.test(f)).length, 21, files.join(","));
  assert.strictEqual(B.catalog.potion_007.image, "img/items/pkpot_pot_wiggenweld.webp", "v1.19.0 default recipe item without picture gets the game bottle");
  assert.ok(!B.catalog.potion_010.image, "no bottle picture for antidote");
  assert.strictEqual(B.catalog.ing_dittany.image, "img/items/pkpot_ing_dittany.webp");
  assert.strictEqual(B.catalog.mat_lacewing.image, "img/items/pkpot_ing_lacewing.webp", "linked item without picture gets one");
  assert.strictEqual(JSON.stringify(B.catalog.bait_lacewing), JSON.stringify({ label: "เหยื่อ", category: "bait" }), "bait untouched");
  assert.strictEqual(B.catalog.potion_003.image, "img/items/my_maxima.png", "admin picture kept");
  // หน้าปรุงยา
  const p = W.player(1, "a1", "Mira", { x: 0, y: 0, z: 100 });
  W.cmd(p, "/potionstation"); p.position = { x: 120, y: 0, z: 10 };
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:open", { id: "st1" });
  const ui = W.last(p, "pkpot:ui");
  const wig = ui.recipes.find((r) => r.id === "potion_007");
  assert.strictEqual(wig.img, "/Portkey_Bag/ui/img/items/pkpot_pot_wiggenweld.webp");
  assert.ok(wig.ings.every((g) => g.img.startsWith("/Portkey_Bag/ui/img/items/pkpot_ing_")), JSON.stringify(wig.ings));
  assert.strictEqual(ui.recipes.find((r) => r.id === "potion_003").img, "/Portkey_Bag/ui/img/items/my_maxima.png");
  W.client(p, "pkpot:brew", { recipe: "potion_007" }); W.client(p, "pkpot:open", { id: "st1" });
  assert.ok(W.last(p, "pkpot:ui").brews[0].img.endsWith("pkpot_pot_wiggenweld.webp"));
  W.cmd(p, "/potioncheck");
  assert.ok(p.chat.some((t) => /Icons: OK 21 game pictures/.test(t)), p.chat.join("\n"));
  // รีสตาร์ท: ไม่คัดลอกซ้ำ ไฟล์ยังอยู่
  W.stop();
  const W2 = makeWorld(dir, { bagApi: B });
  assert.ok(!W2.logs.some((l) => /copied \d+ game icons/.test(l)), "no re-copy");
  assert.deepStrictEqual(W.errors.concat(W2.errors), []);
});

test("v1.4.0 รูปหม้อในหน้าปรุงยามีไฟล์ · รูปใน ui/img ครบทุกสูตร/วัตถุดิบ", () => {
  const dir = path.join(__dirname, "..", "ui", "img");
  for (const f of ["cauldron_brewing.webp", "cauldron_ready.webp"]) assert.ok(fs.statSync(path.join(dir, f)).size > 1000, f);
  for (const id of ["wiggenweld", "edurus", "maxima", "focus", "invisibility", "thunderbrew", "felix"]) assert.ok(fs.existsSync(path.join(dir, `pot_${id}.webp`)), id);
  for (const id of ["horklump", "lacewing", "leech", "dittany", "ashwinder", "mongrel", "spiderfang", "toadstool", "knotgrass", "trollbogey", "fluxweed", "dugbog", "shrivelfig", "stench"]) assert.ok(fs.existsSync(path.join(dir, `ing_${id}.webp`)), id);
});

test("v1.5.0 หม้อของเกม (blueprint): วางเป็น BP_..._C · น้ำเดือดของเราปิดเอง · เปิด/ปิด/อัตโนมัติทีละโต๊ะ · จำหลังรีสตาร์ท", () => {
  const { W, p, dir } = setup();
  const pg = W.page();
  const keys = pg.state(p).cauldrons.filter((c) => c[2] === "ของเกม (มีน้ำยาในตัว)").map((c) => c[0]);
  assert.deepStrictEqual(keys, ["hw_filled", "desk", "brewsite", "brewsite_potnr", "brewsite_dwiz", "brewsite_hbgst", "brewsite_mzoo"]);
  assert.ok(W.fx.pkpot_st1_boil, "copper: our boil on");
  W.admin(p, "stationEdit", { id: "st1", cauldron: "hw_filled" });
  assert.strictEqual(W.objects.pkpot_st1_cauldron.model, "/Game/Environment/Hogwarts/Blueprints/Interatables_PhysicalResponse/BP_HW_K_PR_Cauldron_A_Filled.BP_HW_K_PR_Cauldron_A_Filled_C");
  assert.ok(!W.fx.pkpot_st1_boil, "game cauldron: our boil off");
  let st = pg.state(p).stations[0];
  assert.strictEqual(st.bpCauldron, true); assert.strictEqual(st.boil, "auto"); assert.strictEqual(st.boilOn, false);
  W.admin(p, "stationEdit", { id: "st1", boil: "on" });
  assert.ok(W.fx.pkpot_st1_boil, "forced on");
  assert.ok(W.admin(p, "stationEdit", { id: "st1", boil: "x" }).error);
  W.admin(p, "stationEdit", { id: "st1", cauldron: "brewsite_potnr" });
  assert.ok(W.objects.pkpot_st1_cauldron.model.endsWith("/Gameplay/Nurturing/Brewing/BP_BrewingSite_Potnr.BP_BrewingSite_Potnr_C"));
  assert.ok(W.fx.pkpot_st1_boil, "still forced on");
  W.stop();
  const W2 = makeWorld(dir, { perms: { a1: ["Portkey_Potion.potionAdmin"] } });
  assert.ok(W2.fx.pkpot_st1_boil, "boil=on kept after restart");
  const p2 = W2.player(1, "a1", "Mira", { x: 120, y: 0, z: 10 });
  W2.admin(p2, "stationEdit", { id: "st1", boil: "auto" });
  assert.ok(!W2.fx.pkpot_st1_boil);
  W2.admin(p2, "stationEdit", { id: "st1", cauldron: "copper" });
  assert.ok(W2.fx.pkpot_st1_boil, "back to plain cauldron = boil on");
  W2.admin(p2, "stationEdit", { id: "st1", boil: "off" });
  assert.ok(!W2.fx.pkpot_st1_boil, "forced off");
  assert.deepStrictEqual(W.errors.concat(W2.errors), []);
});

test("v1.5.0 ค้นโมเดลได้ทั้ง BP_ (ต่อท้าย _C) · ใช้ BP ที่ค้นเป็นหม้อ = ปิดน้ำเดือดของเรา", () => {
  const { W, p } = setup();
  const pg = W.page();
  W.admin(p, "modelSearch", { q: "cauldron filled" });
  const L = pg.state(p).msearch.list.map((x) => x[0]);
  assert.ok(L.includes("/Game/Environment/Hogwarts/Blueprints/Interatables_PhysicalResponse/BP_HW_K_PR_Cauldron_A_Filled.BP_HW_K_PR_Cauldron_A_Filled_C"), JSON.stringify(L));
  W.admin(p, "modelSearch", { q: "bubblering" });
  const bub = pg.state(p).msearch.list[0][0];
  assert.ok(bub.endsWith("BP_BubbleRingFX.BP_BubbleRingFX_C"), bub);
  W.admin(p, "stationEdit", { id: "st1", cauldronPath: bub });
  assert.strictEqual(W.objects.pkpot_st1_cauldron.model, bub);
  assert.ok(!W.fx.pkpot_st1_boil);
  assert.strictEqual(pg.state(p).stations[0].bpCauldron, true);
  W.admin(p, "modelSearch", { q: "SM_HW_Cauldron_A_Inside" });
  assert.ok(pg.state(p).msearch.list.some(([x]) => x.endsWith("SM_HW_Cauldron_A_Inside.SM_HW_Cauldron_A_Inside")), "SM still found");
});

test("v1.7.0 เสียง: ค่าเริ่มต้นเปิด 70% · แอดมินปิด/ปรับ (0–100) · ส่งไปหน้าปรุงยาที่เปิดอยู่ · จำหลังรีสตาร์ท · /potioncheck", () => {
  const { W, p, dir } = setup();
  p.position = { x: 120, y: 0, z: 10 };
  W.client(p, "pkpot:open", { id: "st1" });
  assert.deepStrictEqual(W.last(p, "pkpot:ui").sfx, { on: true, vol: 70 });
  const pg = W.page();
  assert.deepStrictEqual(pg.state(p).sfx, { on: true, vol: 70 });
  const u = W.player(2, "u1", "User", { x: 0, y: 0, z: 0 });
  assert.ok(W.admin(u, "sfx", { on: false }).error, "no perm");
  assert.strictEqual(W.admin(p, "sfx", { vol: 250 }), "เสียงเปิด · 100%");
  assert.strictEqual(W.admin(p, "sfx", { vol: -3 }), "เสียงเปิด · 0%");
  assert.strictEqual(W.admin(p, "sfx", { vol: "abc" }), "เสียงเปิด · 0%", "junk keeps old");
  W.admin(p, "sfx", { vol: 42.6 });
  assert.strictEqual(W.admin(p, "sfx", { on: false }), "เสียงปิด");
  assert.deepStrictEqual(W.last(p, "pkpot:ui").sfx, { on: false, vol: 43 }, "pushed to open window");
  W.cmd(p, "/potioncheck");
  assert.ok(p.chat.some((c) => c.includes("Sounds: off · files 3/3")), p.chat.join("\n"));
  const cfg = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
  assert.deepStrictEqual(cfg.sfx, { on: false, vol: 43 });
});

test("v1.8.0 ปรุงสำเร็จ = ปิดหน้าการ์ด · ไม่สำเร็จ = ยังเปิด · ป้ายกำลังปรุงส่งให้ทุกคน · ออกเกมแล้วยังอยู่ · เก็บ/ยกเลิกแล้วหาย", () => {
  const { W, p, dir } = setup();
  const o = W.player(2, "b2", "Ron", { x: 400, y: 0, z: 10 });
  W.client(p, "pkpot:open", { id: "st1" });
  p.sent.length = 0;
  W.client(p, "pkpot:brew", { recipe: "potion_007" }); // ไม่มีวัตถุดิบ
  assert.strictEqual(W.last(p, "pkpot:close"), null, "failed brew keeps card");
  assert.ok(W.last(p, "pkpot:ui"), "card refreshed");
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:brew", { recipe: "potion_007" });
  assert.deepStrictEqual(W.last(p, "pkpot:close"), { brewed: true });
  assert.ok(W.last(p, "pkpot:anim"), "add animation still sent");
  const T = W.last(o, "pkpot:tags");
  assert.strictEqual(T.range, 1500);
  assert.strictEqual(T.list.length, 1);
  const tg = T.list[0];
  assert.strictEqual(tg.st, "st1");
  assert.ok(Number.isFinite(tg.x) && Number.isFinite(tg.z));
  assert.strictEqual(tg.items[0].who, "Mira");
  assert.strictEqual(tg.items[0].label, "น้ำยาเพิ่มเลือด(เล็ก)");
  assert.ok(tg.items[0].left > 0 && tg.items[0].total >= tg.items[0].left);
  // ป้ายถึงคนที่เพิ่งเข้าเกม (hello) ด้วย · คนปรุงออกเกมแล้วป้ายยังอยู่
  W.players.splice(W.players.indexOf(p), 1);
  const n = W.player(3, "c3", "Neville", { x: 0, y: 0, z: 0 });
  W.client(n, "pkpot:hello");
  assert.strictEqual(W.last(n, "pkpot:tags").list[0].items[0].who, "Mira");
  // เกินจำนวน: แสดง 4 + บอกว่ามีอีก
  W.players.push(p);
  W.cmd(p, "/potiondone");
  assert.strictEqual(W.last(o, "pkpot:tags").list[0].items[0].left, 0, "ready shown");
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:collect");
  assert.strictEqual(W.last(o, "pkpot:tags").list.length, 0, "gone after collect");
  // ยกเลิก = หาย
  W.clock.t += 10000;
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "potion_008" });
  assert.strictEqual(W.last(o, "pkpot:tags").list.length, 1);
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:cancel", { i: 0 });
  assert.strictEqual(W.last(o, "pkpot:tags").list.length, 0, "gone after cancel");
  // ซิงก์ทุก 30 วิ
  const before = o.sent.filter((x) => x[0] === "pkpot:tags").length;
  W.wait(31);
  assert.ok(o.sent.filter((x) => x[0] === "pkpot:tags").length > before, "resync every 30 s");
  assert.deepStrictEqual(W.errors, []);
});

test("v1.8.0 ป้ายแสดงไม่เกิน 4 หม้อต่อโต๊ะ + บอกจำนวนที่เหลือ · หม้อเก่าที่ไม่รู้โต๊ะ = ไม่มีป้าย", () => {
  const dir = tmp(), t = Date.now();
  const brews = [...Array(6)].map((_, i) => ({ st: "st1", recipe: "potion_005", qty: 1, start: t, end: t + (i + 1) * 10000 }));
  brews.push({ recipe: "potion_008", qty: 1, start: t, end: t + 5000 });
  brews.push({ st: "gone", recipe: "potion_008", qty: 1, start: t, end: t + 5000 });
  fs.writeFileSync(path.join(dir, "players.json"), JSON.stringify({ "a1|Mira": { name: "Mira", brews, brewed: 0, byRecipe: {} } }));
  const { W, p } = setup({ dir });
  W.client(p, "pkpot:hello");
  const L = W.last(p, "pkpot:tags").list;
  assert.strictEqual(L.length, 1);
  assert.strictEqual(L[0].items.length, 4); assert.strictEqual(L[0].more, 2);
  assert.ok(L[0].items[0].left <= L[0].items[3].left, "soonest first");
  assert.deepStrictEqual(W.errors, []);
});

test("v1.9.0 ขยับ/หมุนทั้งโต๊ะ: หน้า/หลัง ซ้าย/ขวา สูง/ต่ำ ตามทิศโต๊ะ · หมุน · หันหน้าเข้าหาฉัน · หม้อและน้ำเดือดตาม · จำกัดต่อครั้ง · หน้าแอดมิน + แชท", () => {
  const { W, p } = setup();
  let st = W.page().state(p).stations[0];
  assert.strictEqual(JSON.stringify(st.pose), JSON.stringify({ x: 120, y: 0, z: 10, yaw: -180 }));
  const c0 = { ...W.objects.pkpot_st1_cauldron };
  W.admin(p, "stationEdit", { id: "st1", move: { fwd: 20 } }); // หน้า = ทิศ yaw (-180) = -x
  st = W.page().state(p).stations[0];
  assert.strictEqual(st.pose.x, 100); assert.strictEqual(st.pose.y, 0);
  assert.strictEqual(W.objects.pkpot_st1.x, 100, "table respawned");
  assert.strictEqual(W.objects.pkpot_st1_cauldron.x, c0.x - 20, "cauldron follows");
  W.admin(p, "stationEdit", { id: "st1", move: { side: 5, z: -1 } });
  st = W.page().state(p).stations[0];
  assert.strictEqual(st.pose.y, -5); assert.strictEqual(st.pose.z, 9);
  W.admin(p, "stationEdit", { id: "st1", move: { fwd: 99999 } });
  assert.strictEqual(W.page().state(p).stations[0].pose.x, -400, "max 500 cm a step");
  W.admin(p, "stationEdit", { id: "st1", move: { fwd: 500 } });
  W.admin(p, "stationEdit", { id: "st1", turn: 90 });
  assert.strictEqual(W.page().state(p).stations[0].pose.yaw, -90);
  assert.strictEqual(W.objects.pkpot_st1.yaw, -90);
  W.admin(p, "stationEdit", { id: "st1", turn: -270 });
  assert.strictEqual(W.page().state(p).stations[0].pose.yaw, 0, "-90 - 270 = 0");
  // หันหน้าเข้าหาฉัน: ฉันอยู่ทาง +y ของโต๊ะ
  const P0 = W.page().state(p).stations[0].pose;
  p.position = { x: P0.x, y: P0.y + 200, z: 100 };
  W.admin(p, "stationEdit", { id: "st1", faceMe: true });
  assert.strictEqual(W.page().state(p).stations[0].pose.yaw, 90);
  assert.ok(W.fx.pkpot_st1_boil === undefined || Math.abs(W.fx.pkpot_st1_boil.x - W.objects.pkpot_st1_cauldron.x) < 2, "boil follows");
  // แชท
  p.position = { x: P0.x + 50, y: P0.y, z: 100 };
  W.cmd(p, "/potionmove หน้า 10");
  assert.strictEqual(W.page().state(p).stations[0].pose.y, P0.y + 10, "front is +y after facing");
  W.cmd(p, "/potionmove ซ้าย 4");
  assert.strictEqual(W.page().state(p).stations[0].pose.x, P0.x + 4, "left of a +y-facing table is +x");
  W.cmd(p, "/potionmove สูง 3");
  assert.strictEqual(W.page().state(p).stations[0].pose.z, P0.z + 3);
  W.cmd(p, "/potionrotate 15");
  assert.strictEqual(W.page().state(p).stations[0].pose.yaw, 105);
  W.cmd(p, "/potionmove xx 5");
  assert.ok(p.chat[p.chat.length - 1].includes("Use /potionmove"));
  W.cmd(p, "/potionrotate me");
  assert.ok(p.chat[p.chat.length - 1].includes("yaw"));
  const u = W.player(2, "u1", "User", { ...p.position });
  W.cmd(u, "/potionmove หน้า 10");
  assert.ok(u.chat.some((c) => c.toLowerCase().includes("permission") || c.includes("สิทธิ์")), u.chat.join("|"));
  assert.deepStrictEqual(W.errors, []);
});

test("v1.9.0 หม้ออย่างเดียว (ไม่มีโต๊ะ): ไม่มีโมเดลโต๊ะ · หม้อลงพื้นและชนได้ · ใช้ปรุงได้ · กลับมามีโต๊ะ หม้อขึ้นโต๊ะ · /potionpot", () => {
  const { W, p } = setup();
  W.admin(p, "stationEdit", { id: "st1", model: "none" });
  assert.ok(!W.objects.pkpot_st1, "no table object");
  const c = W.objects.pkpot_st1_cauldron;
  assert.ok(c && c.collision === true, "cauldron solid");
  assert.strictEqual(c.z, 10, "cauldron on the floor");
  let st = W.page().state(p).stations[0];
  assert.strictEqual(st.noTable, true); assert.strictEqual(st.status.table, "ok");
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "potion_007" });
  assert.strictEqual(W.api().brewsOf(p).length, 1, "brew works without a table");
  W.admin(p, "stationEdit", { id: "st1", model: "table" });
  assert.ok(W.objects.pkpot_st1, "table back");
  assert.strictEqual(W.objects.pkpot_st1_cauldron.z, 102, "cauldron back on the table");
  // /potionpot
  p.position = { x: 3000, y: 0, z: 100 };
  W.cmd(p, "/potionpot หม้อสนาม");
  const s2 = W.page().state(p).stations.find((x) => x.name === "หม้อสนาม");
  assert.ok(s2 && s2.noTable && s2.model === "none");
  assert.ok(!W.objects[`pkpot_${s2.id}`] && W.objects[`pkpot_${s2.id}_cauldron`]);
  W.cmd(p, "/potioncheck");
  assert.ok(!p.chat.some((c) => c.includes("failed")));
  assert.deepStrictEqual(W.errors, []);
});

test("v1.9.1 ขยับ/หมุนละเอียด 0.1: โต๊ะ · หม้อ · แชท · เก็บแล้วโหลดใหม่ยังเป็นทศนิยม", () => {
  const { W, p, dir } = setup();
  const pose = () => W.page().state(p).stations[0].pose;
  W.admin(p, "stationEdit", { id: "st1", turn: 90 }); // หันไป -90 (หน้า = -y)
  W.admin(p, "stationEdit", { id: "st1", move: { fwd: 0.1 } });
  assert.strictEqual(pose().y, -0.1); assert.strictEqual(pose().x, 120);
  W.admin(p, "stationEdit", { id: "st1", move: { z: 0.3 } });
  assert.strictEqual(pose().z, 10.3);
  W.admin(p, "stationEdit", { id: "st1", turn: 0.1 });
  assert.strictEqual(pose().yaw, -89.9);
  W.admin(p, "stationEdit", { id: "st1", turn: -0.2 });
  assert.strictEqual(pose().yaw, -90.1);
  assert.strictEqual(W.objects.pkpot_st1.yaw, -90.1, "table object gets the fine yaw");
  assert.strictEqual(W.objects.pkpot_st1.z, 10.3);
  W.admin(p, "stationEdit", { id: "st1", part: "cauldron", nudge: { z: 0.1 } });
  assert.strictEqual(W.page().state(p).stations[0].parts.cauldron.z, 92.1);
  assert.strictEqual(W.objects.pkpot_st1_cauldron.z, 102.4, "10.3 + 92.1");
  W.admin(p, "stationEdit", { id: "st1", part: "cauldron", nudge: { yaw: 0.5 } });
  assert.strictEqual(W.page().state(p).stations[0].parts.cauldron.yaw, 0.5);
  W.cmd(p, "/potionmove สูง 0.5");
  assert.strictEqual(pose().z, 10.8);
  W.cmd(p, "/potionrotate 0.1");
  assert.strictEqual(pose().yaw, -90);
  W.cmd(p, "/potionpart cauldron z -0.2");
  assert.strictEqual(W.page().state(p).stations[0].parts.cauldron.z, 91.9);
  W.admin(p, "stationEdit", { id: "st1", move: { fwd: 0.04 } });
  assert.strictEqual(pose().y, -0.1, "below 0.1 rounds away");
  const W2 = makeWorld(dir);
  const s2 = W2.api().stations()[0];
  assert.strictEqual(s2.z, 10.8); assert.strictEqual(s2.yaw, -90);
  assert.deepStrictEqual(W.errors, []);
});

test("v1.10.0 หลายหม้อต่อโต๊ะ: เพิ่ม/เปลี่ยนแบบ/ขยับ/ลบ · สูงสุด 4 · น้ำเดือดทุกใบ · ปรุงได้ใบที่ว่าง · ป้ายเหนือใบนั้น · แชท · โหลดใหม่", () => {
  const { W, p, dir } = setup();
  const S = () => W.page().state(p).stations[0];
  assert.strictEqual(S().pots.length, 0);
  W.admin(p, "stationEdit", { id: "st1", addPot: true });
  W.admin(p, "stationEdit", { id: "st1", addPot: true });
  W.admin(p, "stationEdit", { id: "st1", addPot: true });
  assert.ok(W.admin(p, "stationEdit", { id: "st1", addPot: true }).error, "max 4");
  assert.strictEqual(S().pots.length, 3);
  assert.strictEqual(JSON.stringify(S().pots.map((x) => x.side)), "[45,-45,90]", "placed beside the first");
  for (const n of [2, 3, 4]) { assert.ok(W.objects[`pkpot_st1_pot${n}`], `pot ${n} spawned`); assert.ok(W.fx[`pkpot_st1_boil${n}`], `pot ${n} boils`); }
  assert.ok(W.fx.pkpot_st1_boil, "first still boils");
  W.admin(p, "stationEdit", { id: "st1", pot: 2, cauldron: "brass" });
  assert.ok(W.objects.pkpot_st1_pot2.model.includes("Brass"));
  assert.ok(W.admin(p, "stationEdit", { id: "st1", pot: 2, cauldron: "none" }).error, "use delete instead");
  W.admin(p, "stationEdit", { id: "st1", pot: 3, cauldron: "hw_filled" });
  assert.ok(!W.fx.pkpot_st1_boil3, "game cauldron has its own liquid");
  W.admin(p, "stationEdit", { id: "st1", part: "pot2", nudge: { z: 0.5, fwd: -10 } });
  assert.strictEqual(S().pots[0].z, 92.5); assert.strictEqual(S().pots[0].fwd, -10);
  W.cmd(p, "/potionpart cauldron2 side 5");
  assert.strictEqual(S().pots[0].side, 50);
  W.cmd(p, "/potionpart pot9 z 1");
  assert.ok(p.chat[p.chat.length - 1].includes("Use /potionpart"));
  // ปรุง: คนแรกได้ใบ 1 คนต่อไปได้ใบ 2 ...
  W.cmd(p, "/potionkit 5");
  const q = W.player(2, "b2", "Ron", { x: 120, y: 0, z: 10 });
  const qa = W.player(3, "c3", "Neville", { x: 120, y: 0, z: 10 });
  void qa;
  W.client(p, "pkpot:open", { id: "st1" }); W.client(p, "pkpot:brew", { recipe: "potion_008" });
  W.clock.t += 6000;
  W.client(p, "pkpot:open", { id: "st1" }); W.client(p, "pkpot:brew", { recipe: "potion_003" });
  const T = W.last(q, "pkpot:tags").list;
  assert.strictEqual(JSON.stringify(T.map((x) => x.st).sort()), '["st1","st1#2"]');
  const t2 = T.find((x) => x.st === "st1#2");
  assert.strictEqual(t2.x, W.objects.pkpot_st1_pot2.x, "tag over pot 2");
  assert.strictEqual(t2.items[0].label, "น้ำยาเพิ่มพลังเวท(เล็ก)");
  // ลบหม้อ 2: ป้ายย้ายไปใบแรก ไม่ error
  W.admin(p, "stationEdit", { id: "st1", delPot: 2 });
  assert.ok(!W.objects.pkpot_st1_pot4, "renumbered after delete");
  assert.strictEqual(S().pots.length, 2);
  W.client(q, "pkpot:hello");
  assert.strictEqual(W.last(q, "pkpot:tags").list.length, 1, "orphan pot falls back to pot 1");
  assert.strictEqual(W.last(q, "pkpot:tags").list[0].items.length, 2);
  // โต๊ะของเกม: เพิ่มไม่ได้ · ไม่มีโต๊ะ: หม้อเพิ่มลงพื้นด้วย
  W.admin(p, "stationEdit", { id: "st1", model: "none" });
  assert.strictEqual(S().pots[0].z, 0);
  W.admin(p, "stationEdit", { id: "st1", model: "game" });
  assert.ok(W.admin(p, "stationEdit", { id: "st1", addPot: true }).error);
  assert.ok(!W.objects.pkpot_st1_pot2, "game station shows no extra pots");
  W.admin(p, "stationEdit", { id: "st1", model: "table" });
  assert.strictEqual(S().pots[0].z, 92, "back on the table");
  const W2 = makeWorld(dir);
  assert.strictEqual(W2.api().stations()[0].pots.length, 2, "kept after restart");
  assert.deepStrictEqual(W.errors, []);
});

test("v1.19.0 แท็บ 📜 สูตร: สูตร = ไอเท็ม · ชื่อ/ผลตอนใช้จากกระเป๋า · วัตถุดิบ จำนวน เวลา ขวด หมวด · สร้าง/เปลี่ยนไอเท็ม/ลบ · ปิด · ค่าเริ่มต้น · โหลดใหม่", () => {
  const dir = tmp();
  const { W, p } = setup({ dir, bagOpts: { catalog: { food_apple: { label: "แอปเปิล", icon: "🍎" }, food_bread: { label: "ขนมปัง" }, my_tonic: { label: "ยาบำรุง", icon: "💊", category: "potion", cmds: [] } } } });
  const u = W.player(2, "u1", "User", { x: 0, y: 0, z: 0 });
  assert.ok(W.admin(u, "recipeEdit", { id: "potion_007", secs: 5 }).error, "no perm");
  const pg = W.page();
  let st = pg.state(p);
  const R = (id) => pg.state(p).recipes.find((r) => r.id === id);
  // ก่อนตั้ง: 7 สูตรใหม่ วัตถุดิบขึ้นอยู่แล้ว · ผลตอนใช้อ่านจากคำสั่งของไอเท็ม (ดูอย่างเดียว)
  assert.strictEqual(st.recipes.length, 7);
  assert.strictEqual(st.cmdApi, true);
  assert.strictEqual(JSON.stringify(R("potion_007").ings.map((g) => [g.id, g.n, g.item])), JSON.stringify([["horklump", 1, "mat_horklump"], ["dittany", 1, "ing_dittany"]]));
  assert.strictEqual(JSON.stringify(R("potion_009").ings.map((g) => g.id)), JSON.stringify(["dittany", "mongrel", "trollbogey", "shrivelfig"]));
  assert.strictEqual(JSON.stringify(R("potion_003").cmds), JSON.stringify([{ name: "ใช้", fx: "มานา +30" }]));
  assert.ok(R("potion_007").def.secs === 60 && R("potion_007").changed === false && R("potion_007").problem === "", JSON.stringify(R("potion_007")));
  assert.ok(st.bagItems.length > 10 && st.ingMax === 4);
  const ap = st.bagItems.find((x) => x[0] === "food_apple");
  assert.ok(ap && ap[1] === "แอปเปิล" && ap[4] === "other", JSON.stringify(ap));
  // ใส่ไอเท็มจากกระเป๋าเป็นวัตถุดิบ · กดซ้ำ = +1 · จำนวน · สูงสุด 4 · ใส่ยาเป็นวัตถุดิบไม่ได้
  assert.strictEqual(W.admin(p, "recipeEdit", { id: "potion_007", addItem: "food_apple" }), "บันทึกแล้ว");
  W.admin(p, "recipeEdit", { id: "potion_007", addItem: "food_apple" });
  const g = R("potion_007").ings.find((x) => x.item === "food_apple");
  assert.ok(g && g.n === 2 && g.label === "แอปเปิล", JSON.stringify(R("potion_007").ings));
  W.admin(p, "recipeEdit", { id: "potion_007", ing: "horklump", n: 3 });
  assert.ok(W.admin(p, "recipeEdit", { id: "potion_007", addItem: "nope_item" }).error);
  assert.ok(W.admin(p, "recipeEdit", { id: "potion_007", addItem: "potion_003" }).error, "potion of another recipe");
  W.admin(p, "recipeEdit", { id: "potion_007", addItem: "food_bread" });
  assert.ok(W.admin(p, "recipeEdit", { id: "potion_007", addItem: "mat_leech" }).error.includes("4"), "max 4");
  // ช่องเดิม (ชื่อ/ผลตอนดื่ม) เลิกใช้: ไม่เปลี่ยนอะไร
  W.admin(p, "recipeEdit", { id: "potion_007", label: "ยาฟื้นใจ", heal: 500 });
  assert.strictEqual(R("potion_007").label, "น้ำยาเพิ่มเลือด(เล็ก)");
  // เวลา ขวด หมวด
  W.admin(p, "recipeEdit", { id: "potion_007", secs: 30, yield: 2, cat: "fight" });
  assert.ok(W.admin(p, "recipeEdit", { id: "potion_007", cat: "zzz" }).error);
  const w = R("potion_007");
  assert.strictEqual(JSON.stringify([w.secs, w.yield, w.cat, w.changed]), JSON.stringify([30, 2, "fight", true]));
  // ปรุงจริงด้วยวัตถุดิบใหม่ · ได้ไอเท็มของสูตร
  const B = W.bag();
  B.give(p, "food_apple", 2); B.give(p, "mat_horklump", 3); B.give(p, "ing_dittany", 1); B.give(p, "food_bread", 1);
  W.client(p, "pkpot:open", { id: "st1" });
  const card = W.last(p, "pkpot:ui").recipes.find((r) => r.id === "potion_007");
  assert.ok(card.can && card.ings.length === 4 && card.secs === 30 && card.cat === "fight" && card.fx === "เลือด +30", JSON.stringify(card));
  W.client(p, "pkpot:brew", { recipe: "potion_007" });
  assert.strictEqual(B.count(p, "food_apple"), 0);
  W.cmd(p, "/potiondone"); W.client(p, "pkpot:open", { id: "st1" }); W.client(p, "pkpot:collect");
  assert.strictEqual(B.count(p, "potion_007"), 2);
  // เอาวัตถุดิบออกหมด = ยังอยู่ แต่ผู้เล่นไม่เห็น (หน้าแอดมินเตือน)
  for (const k of R("potion_007").ings.map((x) => x.id)) W.admin(p, "recipeEdit", { id: "potion_007", ing: k, n: 0 });
  assert.strictEqual(R("potion_007").ings.length, 0);
  assert.strictEqual(R("potion_007").problem, "ยังไม่มีวัตถุดิบ");
  W.client(p, "pkpot:open", { id: "st1" });
  assert.ok(!W.last(p, "pkpot:ui").recipes.some((r) => r.id === "potion_007"));
  // ＋ สร้างสูตรใหม่จากไอเท็ม: ชื่อ/ไอคอนของไอเท็ม · หมวดพิเศษ · ไม่มีผลตอนใช้ = เตือน · ไอเท็มซ้ำ/ไม่มี = ไม่ได้
  assert.ok(String(W.admin(p, "recipeEdit", { create: "my_tonic" })).includes("ยาบำรุง"));
  const t = R("my_tonic");
  assert.strictEqual(JSON.stringify([t.item, t.label, t.icon, t.cat, t.ings.length, t.noFx, t.problem]), JSON.stringify(["my_tonic", "ยาบำรุง", "💊", "sp", 0, true, "ยังไม่มีวัตถุดิบ"]));
  assert.ok(W.admin(p, "recipeEdit", { create: "my_tonic" }).error, "one recipe per item");
  assert.ok(W.admin(p, "recipeEdit", { create: "ing_dittany" }).error.includes("วัตถุดิบ"), "ingredient item");
  assert.ok(W.admin(p, "recipeEdit", { create: "nope_item" }).error);
  W.admin(p, "recipeEdit", { id: "my_tonic", addItem: "food_bread" });
  assert.strictEqual(R("my_tonic").problem, "");
  // เปลี่ยนไอเท็มที่ได้ · ชื่อตามไอเท็ม · ซ้ำกับสูตรอื่นไม่ได้
  assert.ok(W.admin(p, "recipeEdit", { id: "my_tonic", potion: "potion_003" }).error);
  assert.ok(String(W.admin(p, "recipeEdit", { id: "my_tonic", potion: "food_apple" })).includes("แอปเปิล"));
  assert.strictEqual(R("my_tonic").item, "food_apple");
  // แอดมินเปลี่ยนชื่อในกระเป๋า = หน้าปรุงยาเปลี่ยนตาม (ตอนเปิดโต๊ะ)
  B.catalog.potion_003.label = "ยามานาจิ๋ว";
  W.client(p, "pkpot:open", { id: "st1" });
  assert.strictEqual(W.last(p, "pkpot:ui").recipes.find((r) => r.id === "potion_003").label, "ยามานาจิ๋ว");
  // ปิดสูตร = ไม่ขึ้นในการ์ด แต่ยังอยู่ในแท็บ
  W.admin(p, "recipeEdit", { id: "potion_006", off: true });
  W.client(p, "pkpot:open", { id: "st1" });
  assert.ok(!W.last(p, "pkpot:ui").recipes.some((r) => r.id === "potion_006"));
  assert.ok(R("potion_006").off);
  // ลบสูตร: ยาที่ค้างในหม้อยังเก็บได้เป็นไอเท็มเดิม
  B.give(p, "ing_fluxweed", 1); B.give(p, "ing_dugbog", 1); B.give(p, "ing_ashwinder", 1);
  W.clock.t += 10000;
  W.client(p, "pkpot:open", { id: "st1" }); W.client(p, "pkpot:brew", { recipe: "potion_005" });
  assert.strictEqual(String(W.admin(p, "recipeEdit", { id: "potion_005", del: true })), "ลบสูตร น้ำยาเพิ่มพลังเวท(กลาง) แล้ว");
  assert.ok(!R("potion_005"));
  W.cmd(p, "/potiondone"); W.client(p, "pkpot:open", { id: "st1" }); W.client(p, "pkpot:collect");
  assert.strictEqual(B.count(p, "potion_005"), 1, "deleted recipe still collects");
  // โหลดใหม่ยังอยู่
  W.flush && W.flush();
  const R2 = setup({ dir, bagOpts: { catalog: { food_apple: { label: "แอปเปิล" }, food_bread: { label: "ขนมปัง" } } } });
  const S2 = R2.W.page().state(R2.p).recipes;
  assert.strictEqual(JSON.stringify(S2.map((r) => r.id)), JSON.stringify(["potion_007", "potion_008", "potion_009", "potion_003", "potion_006", "potion_010", "my_tonic"]));
  assert.strictEqual(JSON.stringify([S2[0].secs, S2[0].yield, S2[0].cat]), JSON.stringify([30, 2, "fight"]));
  // กลับค่าเริ่มต้น
  R2.W.admin(R2.p, "recipeEdit", { id: "potion_007", reset: true });
  const w3 = R2.W.page().state(R2.p).recipes.find((r) => r.id === "potion_007");
  assert.strictEqual(JSON.stringify([w3.secs, w3.yield, w3.cat, w3.ings.map((x) => x.id), w3.changed]), JSON.stringify([60, 1, "heal", ["horklump", "dittany"], false]));
  assert.ok(R2.W.admin(R2.p, "recipeEdit", { id: "my_tonic", reset: true }).error, "own recipe has no default");
  assert.ok(R2.W.admin(R2.p, "recipeEdit", { id: "nope" }).error);
  assert.strictEqual(W.errors.length + R2.W.errors.length, 0, JSON.stringify(W.errors.concat(R2.W.errors)));
});

test("v1.13.1 รูปไอเท็มที่ใช้ที่อยู่แบบ fw:// (ไอเท็มตกปลา) ไม่ถูกต่อท้ายที่อยู่กระเป๋า", () => {
  const { W, p } = setup({ bagOpts: { catalog: { mat_horklump: { label: "น้ำฮอร์คลัมป์", image: "fw://resources/Portkey_Fishing/ui/img/bait_horklump.webp" }, ing_x: { label: "X", image: "img/items/x.webp" } } } });
  const st = W.page().state(p);
  const img = (id) => (st.bagItems.find((x) => x[0] === id) || [])[3];
  assert.strictEqual(img("mat_horklump"), "fw://resources/Portkey_Fishing/ui/img/bait_horklump.webp");
  assert.strictEqual(img("ing_x"), "/Portkey_Bag/ui/img/items/x.webp");
  W.client(p, "pkpot:open", { id: "st1" });
  const g = W.last(p, "pkpot:ui").recipes.find((r) => r.id === "potion_007").ings.find((x) => x.id === "horklump");
  assert.strictEqual(g.img, "fw://resources/Portkey_Fishing/ui/img/bait_horklump.webp");
});

// ---------------- v1.14.0 เก็บวัตถุดิบในแมพ ----------------
const KIND_ITEM = { LacewingFly: "LacewingFlies", Horklump: "HorklumpJuice", LeechForagable: "LeechJuice", LeapingToadstool: "LeapingToadstool_Byproduct", AshwinderEgg_Nest: "AshwinderEggs" };
function makeLoot(n = 100, kinds = Object.keys(KIND_ITEM), clusters = false) {
  const spots = new Map(), L = { spots, yields: {}, resets: [], policy: "native", policyLog: [], empty: false };
  kinds.forEach((k, ki) => { for (let i = 0; i < n; i++) spots.set(`${k}:${i}`, { id: `${k}:${i}`, kind: k, family: "foragables", x: 1000000 + i * 20000, y: ki * 1000000, z: 0, enabled: true }); });
  spots.set("Moonstone_S:0", { id: "Moonstone_S:0", kind: "Moonstone_S", family: "moonstones", x: 0, y: 0, z: 0, enabled: true });
  L.LootSpots = { getAll: () => (L.empty ? [] : [...spots.values()].map((s) => ({ ...s }))), setEnabled: (id, on) => { const s = spots.get(id); if (!s) return false; s.enabled = on; return true; },
    setMode: () => true, setRespawnSeconds: (s, k) => { L.respawn = [s, k]; return true; }, setYield: (c, k) => { L.yields[k] = [...c]; return true; }, reset: (id) => { L.resets.push(id); return true; } };
  L.placed = new Map(); let lid = 100;
  if (clusters) L.Lootables = { place: (kind, x, y, z, yaw, o) => { L.placed.set(++lid, { kind, x, y, z, items: o.items }); return lid; }, remove: (id) => L.placed.delete(id), setItems: (id, it) => { L.refill = [id, it]; return true; } };
  L.World = { setLootPolicy: (p) => { L.policy = p.foragables; L.policyLog.push([JSON.stringify(p), [...spots.values()].filter((s) => s.enabled && s.kind !== "Moonstone_S").length]); return true; } };
  L.on = (k) => [...spots.values()].filter((s) => s.kind === k && s.enabled);
  return L;
}
function forageWorld(loot, opts = {}) {
  const dir = tmp();
  if (!opts.defaults) fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ forage: { kinds: Object.fromEntries(Object.keys(KIND_ITEM).map((k) => [k, { pct: k === "AshwinderEgg_Nest" ? 15 : 30, cmin: 1, cmax: 1 }])) } }));
  const W = makeWorld(dir, { loot, perms: { adm: ["Portkey_Potion.potionAdmin"] }, ...opts });
  W.flush();
  const p = W.player(1, "adm", "Harry");
  p.removed = []; p.inventory = { remove: (id, n, o, cb) => { p.removed.push([id, n]); cb(null); } };
  p.teleport = (x, y, z) => { p.position = { x, y, z }; };
  const take = (spot, n = 1) => { for (const fn of W.handlers.lootSpotTaken) fn(p, spot.id, [{ itemId: KIND_ITEM[spot.kind], count: n }]); };
  return { W, p, take };
}

test("v1.14.0 เก็บของ: เปิดเฉพาะบางจุด · ตั้งจุดเสร็จก่อนแล้วค่อยให้เซิร์ฟคุม · ไม่แตะหินมูนสโตน", () => {
  const L = makeLoot(), { W, p } = forageWorld(L);
  assert.strictEqual(L.on("LacewingFly").length, 30);
  assert.strictEqual(L.on("AshwinderEgg_Nest").length, 15);
  assert.deepStrictEqual(L.policyLog, [['{"foragables":"server"}', 135]], "policy after spots are set");
  assert.ok(L.spots.get("Moonstone_S:0").enabled);
  W.cmd(p, "/potioncheck");
  assert.ok(p.chat.some((l) => l.includes("Forage: OK lacewing 30/100")), p.chat.join("\n"));
  assert.strictEqual(W.errors.length, 0, W.errors.join("\n"));
});

test("v1.14.0 เก็บแล้ว: เข้ากระเป๋า ลบของในเกม จุดเดิมปิด จุดใหม่ไกลพอ จำนวนเท่าเดิม และจุดเดิมไม่กลับมาใน 3 ชม.", () => {
  const L = makeLoot(), { W, p, take } = forageWorld(L);
  for (let i = 0; i < 40; i++) {
    const s = L.on("LacewingFly")[0], before = new Set(L.on("LacewingFly").map((x) => x.id));
    p.position = { x: s.x, y: s.y, z: 0 };
    take(s, 2); W.flush();
    const nw = L.on("LacewingFly").filter((x) => !before.has(x.id));
    assert.ok(!s.enabled, "taken spot closed");
    assert.strictEqual(L.on("LacewingFly").length, 30);
    assert.ok(nw.length === 1 && Math.abs(nw[0].x - s.x) >= 30000, "new spot 300 m away");
  }
  assert.strictEqual(W.bag().count(p, "mat_lacewing"), 80);
  assert.deepStrictEqual(p.removed[0], ["LacewingFlies", 2]);
  assert.ok(W.last(p, "pkpot:notify").msg.includes("+ แมลงปีกลูกไม้ ×2"));
  const L2 = makeLoot(), X = forageWorld(L2), s = L2.on("Horklump")[0];
  X.take(s); X.W.flush();
  for (let i = 0; i < 2; i++) { X.W.wait(3601); X.W.flush(); assert.ok(!s.enabled, "rests 3 h"); }
  assert.strictEqual(W.errors.length + X.W.errors.length, 0);
});

test("v1.14.0 กระเป๋าเต็ม: ของเติมคืนที่เดิม ไม่ย้าย และของในเกมถูกลบ (ไม่ได้ของฟรี)", () => {
  const L = makeLoot(), { W, p, take } = forageWorld(L, { bagOpts: { full: true } }), s = L.on("LeechForagable")[0];
  take(s); W.flush();
  assert.ok(s.enabled); assert.deepStrictEqual(L.resets, [s.id]);
  assert.deepStrictEqual(p.removed, [["LeechJuice", 1]]);
  assert.ok(W.last(p, "pkpot:notify").msg.includes("ของยังอยู่ที่เดิม"));
});

test("v1.14.0 สลับจุดทุก 1 ชม.: ย้ายหมด ยกเว้นจุดที่มีคนอยู่ใกล้ และไม่เกิดใกล้ผู้เล่น", () => {
  const L = makeLoot(), { W, p } = forageWorld(L);
  const old = L.on("LacewingFly").map((x) => x.id), near = L.on("LacewingFly")[0];
  p.position = { x: near.x, y: near.y, z: 0 };
  W.wait(3600); W.flush();
  const now = L.on("LacewingFly").map((x) => x.id);
  assert.strictEqual(now.length, 30);
  assert.deepStrictEqual(now.filter((id) => old.includes(id)), [near.id]);
});

test("v1.14.0 จุดในแมพน้อย: จุดที่เพิ่งเก็บไม่กลับมาทันที แล้วเติมให้เองภายหลัง", () => {
  const L = makeLoot(2, ["AshwinderEgg_Nest"]), { W, take } = forageWorld(L);
  assert.strictEqual(L.on("AshwinderEgg_Nest").length, 1);
  const a = L.on("AshwinderEgg_Nest")[0]; take(a); W.flush();
  const b = L.on("AshwinderEgg_Nest")[0]; assert.ok(b && b.id !== a.id);
  take(b); W.flush();
  assert.strictEqual(L.on("AshwinderEgg_Nest").length, 0, "both were just taken");
  W.wait(300); W.flush(); assert.strictEqual(L.on("AshwinderEgg_Nest").length, 0);
  W.wait(400); W.flush(); assert.strictEqual(L.on("AshwinderEgg_Nest").length, 1);
});

test("v1.14.0 หน้าแอดมิน + คำสั่งแชท: % จำนวน เปิด/ปิด วาร์ป สลับ และสิทธิ์", () => {
  const L = makeLoot(), { W, p } = forageWorld(L);
  W.admin(p, "forage", { kind: "LacewingFly", pct: 10 }); W.flush();
  assert.strictEqual(L.on("LacewingFly").length, 10);
  W.admin(p, "forage", { kind: "Horklump", pct: 0 }); W.flush();
  assert.strictEqual(L.on("Horklump").length, 0);
  W.admin(p, "forage", { kind: "LacewingFly", min: 3 });
  assert.deepStrictEqual(L.yields.LacewingFly, [3, 3]);
  const v = W.page().state(p).forage;
  assert.ok(v.ready && v.kinds.length === 5 && v.kinds[0].open === 10 && v.kinds[0].total === 100);
  W.cmd(p, "/potionforage go leech");
  assert.ok(L.on("LeechForagable").some((s) => s.x === p.position.x && s.y === p.position.y), "teleported to an open spot");
  assert.ok(W.admin(p, "forage", { go: "Horklump" }).error);
  W.admin(p, "forage", { on: false }); assert.strictEqual(L.policy, "native");
  W.admin(p, "forage", { on: true }); W.flush();
  assert.strictEqual(L.policy, "server"); assert.strictEqual(L.on("LacewingFly").length, 10);
  const q = W.player(2, "x", "Ron"); W.cmd(q, "/potionforage shuffle");
  assert.ok(q.chat[0].includes("No permission"));
});

test("v1.14.0 เซิร์ฟเก่าไม่มี LootSpots: ระบบอื่นทำงานปกติ · รายชื่อจุดมาช้า = ลองใหม่เอง", () => {
  const { W, p } = forageWorld(null);
  W.cmd(p, "/potioncheck"); assert.ok(p.chat.some((l) => l.includes("no LootSpots")));
  assert.strictEqual(W.errors.length, 0, W.errors.join("\n"));
  const L = makeLoot(); L.empty = true;
  const X = forageWorld(L); assert.strictEqual(L.policy, "native");
  L.empty = false; X.W.wait(31); X.W.flush();
  assert.strictEqual(L.policy, "server"); assert.strictEqual(L.on("LacewingFly").length, 30);
});

test("v1.14.0 วัตถุดิบจากฟาร์ม/ดันเจียนใช้แทนได้ · หักถูกชิ้น · ยกเลิกแล้วคืนชิ้นเดิม · หักพลาดคืนครบ", () => {
  let failOn = "";
  const cat = Object.fromEntries(["herb_dittanyplant", "herb_fluxweed", "dun_spider_fang"].map((id) => [id, { label: id }]));
  const { W, p } = setup({ bagOpts: { catalog: cat, failTake: (id) => id === failOn } }), B = W.bag();
  B.give(p, "mat_horklump", 1); B.give(p, "herb_dittanyplant", 1);
  W.client(p, "pkpot:open", { id: "st1" });
  const wig = () => W.last(p, "pkpot:ui").recipes.find((r) => r.id === "potion_007");
  assert.ok(wig().can);
  failOn = "herb_dittanyplant";
  W.client(p, "pkpot:brew", { recipe: "potion_007" });
  assert.strictEqual(B.count(p, "mat_horklump"), 1, "refunded");
  failOn = "";
  W.client(p, "pkpot:brew", { recipe: "potion_007" });
  assert.strictEqual(B.count(p, "mat_horklump") + B.count(p, "herb_dittanyplant"), 0);
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:cancel", { i: 0 });
  assert.strictEqual(B.count(p, "herb_dittanyplant"), 1); assert.strictEqual(B.count(p, "ing_dittany"), 0);
});

// ---------------- v1.15.0 ----------------
test("v1.15.0 เหยื่อตกปลาใช้ปรุงยาไม่ได้ · จับคู่ไอเท็มชื่อเดียวกันให้เอง · จับไม่ได้ = ไม่เกิดในแมพจนกว่าจะเลือก", () => {
  const cat = { bait_lacewing: { label: "แมลงปีกลูกไม้", category: "fishbait" }, bait_horklump: { label: "น้ำฮอร์คลัมป์", category: "fishbait" }, my_bug: { label: "แมลงยา" }, my_hork: { label: "Horklump  Juice" } };
  const L = makeLoot(), { W, p, take } = forageWorld(L, { defaults: true, bagOpts: { noMats: true, catalog: cat } });
  const ing = (id) => W.api().ingredients().find((g) => g.id === id);
  assert.strictEqual(ing("horklump").item, "my_hork", "matched by English name");
  assert.strictEqual(ing("lacewing").item, "bait_lacewing", "no match");
  assert.strictEqual(L.on("LacewingFly").length, 0); assert.strictEqual(L.on("Horklump").length, 10);
  assert.ok(!W.page().state(p).bagItems.some((x) => x[0].startsWith("bait_")), "no bait in the picker");
  W.cmd(p, "/potioncheck"); assert.ok(p.chat.some((l) => l.includes("without a bag item: Lacewing Flies, Leech Juice")), p.chat.join("\n"));
  assert.ok(W.admin(p, "forage", { link: "LacewingFly", item: "bait_lacewing" }).error);
  assert.ok(W.admin(p, "forage", { link: "LacewingFly", item: "ing_dittany" }).error, "used by another ingredient");
  // เคยใส่ไอเท็มนี้ในสูตรเองแล้ว = รวมเป็นอันเดียว
  W.admin(p, "recipeEdit", { id: "potion_003", addItem: "my_bug" }); W.admin(p, "recipeEdit", { id: "potion_003", ing: "lacewing", n: 0 });
  assert.strictEqual(typeof W.admin(p, "forage", { link: "LacewingFly", item: "my_bug" }), "string"); W.flush();
  assert.strictEqual(JSON.stringify(W.api().recipes().find((r) => r.id === "potion_003").ings), JSON.stringify({ fluxweed: 1, lacewing: 1 }));
  assert.strictEqual(W.api().ingredients().filter((g) => g.item === "my_bug").length, 1);
  assert.strictEqual(L.on("LacewingFly").length, 10);
  take(L.on("LacewingFly")[0]); assert.strictEqual(W.bag().count(p, "my_bug"), 1);
  assert.strictEqual(W.errors.length, 0, W.errors.join("\n"));
});

test("v1.15.0 มีแต่เหยื่อในกระเป๋า: ปรุงไม่ได้ และเหยื่อไม่ถูกหัก", () => {
  const { W, p } = setup({ bagOpts: { noMats: true, catalog: { bait_horklump: { label: "น้ำฮอร์คลัมป์", category: "fishbait" } } } }), B = W.bag();
  B.give(p, "bait_horklump", 5); B.give(p, "ing_dittany", 5);
  W.client(p, "pkpot:open", { id: "st1" }); W.client(p, "pkpot:brew", { recipe: "potion_007" });
  assert.strictEqual(B.count(p, "bait_horklump"), 5); assert.strictEqual(B.count(p, "ing_dittany"), 5);
});

function clusterWorld(opts) {
  const L = makeLoot(100, ["LacewingFly"], true), X = forageWorld(L, { defaults: true, ...(opts || {}) }), { W, p } = X;
  const near = (s) => { p.position = { x: s.x + 5000, y: s.y, z: 0 }; };
  const answer = (z = 0) => { const q = W.last(p, "pkpot:fgask"); W.client(p, "pkpot:fgpts", { id: q.id, c: -50, z: q.pts.map(() => z) }); return q; };
  const extra = (lid) => { const o = L.placed.get(lid); for (const fn of W.handlers.lootableTaken) fn(p, lid, o.items); };
  return { L, ...X, near, answer, extra };
}
test("v1.15.0 กอ: วางเพิ่ม 2–3 อันในวง 20 ม. ห่างกัน ≥ 5 ม. · เก็บครบกอแล้วย้าย · เก็บไม่ครบย้ายหลัง 10 นาที", () => {
  const { L, W, p, take, near, answer, extra } = clusterWorld(), s = L.on("LacewingFly")[0];
  assert.strictEqual(L.on("LacewingFly").length, 10);
  W.wait(2); assert.strictEqual(W.last(p, "pkpot:fgask"), null, "nobody near = not asked");
  near(s); W.wait(2);
  const q = answer(-40);
  assert.strictEqual(q.id, s.id);
  const P = [...L.placed.values()];
  assert.ok(P.length >= 2 && P.length <= 3, `placed ${P.length}`);
  const all = [s, ...P];
  for (const a of P) { assert.ok(Math.hypot(a.x - s.x, a.y - s.y) <= 2001); assert.strictEqual(a.z, 10, "same height above ground as the centre"); assert.strictEqual(a.items[0].itemId, "LacewingFlies"); }
  for (const a of all) for (const b of all) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 499);
  answer(-40); assert.strictEqual(L.placed.size, P.length, "second answer ignored");
  take(s); W.flush(); assert.strictEqual(L.on("LacewingFly").length, 9, "cluster stays until empty");
  for (const lid of [...L.placed.keys()]) extra(lid);
  W.flush(); assert.strictEqual(L.placed.size, 0); assert.strictEqual(L.on("LacewingFly").length, 10); assert.ok(!s.enabled);
  assert.strictEqual(W.bag().count(p, "mat_lacewing"), 1 + P.length);
  // เก็บไม่ครบ
  const b = L.on("LacewingFly")[0]; near(b); W.wait(12); answer(-40); assert.ok(L.placed.size >= 2);
  take(b); W.flush(); p.position = { x: -9e6, y: 0, z: 0 };
  W.wait(300); W.flush(); assert.ok(L.placed.size >= 2);
  W.wait(400); W.flush(); assert.strictEqual(L.placed.size, 0); assert.strictEqual(L.on("LacewingFly").length, 10);
  assert.strictEqual(W.errors.length, 0, W.errors.join("\n"));
});

test("v1.15.0 กอ: คำตอบปลอม/พื้นชัน/พื้นไม่โหลดไม่วาง · ลองใหม่ตอนเข้าใกล้ขึ้น · กระเป๋าเต็มเติมคืน · ปิดระบบ/หยุดแล้วลบหมด", () => {
  const { L, W, p, near, answer, extra } = clusterWorld({ bagOpts: { full: true } }), s = L.on("LacewingFly")[0];
  near(s); W.wait(2);
  const u = W.player(2, "x", "Ron", { x: 0, y: 0, z: 0 }), q = W.last(p, "pkpot:fgask");
  W.client(u, "pkpot:fgpts", { id: q.id, c: 0, z: q.pts.map(() => 0) }); assert.strictEqual(L.placed.size, 0, "only the asked player");
  answer(5000); assert.strictEqual(L.placed.size, 0, "too high");
  W.wait(12); answer(null); assert.strictEqual(L.placed.size, 0);
  p.position = { x: s.x, y: s.y, z: 0 }; W.wait(12); answer(-50); assert.ok(L.placed.size >= 2);
  const lid = [...L.placed.keys()][0]; extra(lid); W.flush();
  assert.strictEqual(L.refill[0], lid); assert.ok(L.placed.has(lid));
  W.admin(p, "forage", { on: false }); assert.strictEqual(L.placed.size, 0);
  const Y = clusterWorld(); Y.near(Y.L.on("LacewingFly")[0]); Y.W.wait(2); Y.answer(-50); assert.ok(Y.L.placed.size); Y.W.stop(); assert.strictEqual(Y.L.placed.size, 0);
});

test("v1.15.0 /potionforage go พิมพ์ซ้ำ = กอถัดไป ครบแล้วเริ่มใหม่ · % เริ่มต้นเดิมลดเอง ที่แอดมินแก้ไว้ไม่แตะ", () => {
  const { L, W, p } = clusterWorld(), seen = new Set();
  for (let i = 1; i <= 10; i++) { W.cmd(p, "/potionforage go lacewing"); seen.add(p.position.x); assert.ok(p.chat[p.chat.length - 1].includes(`lacewing ${i}/10`)); }
  assert.strictEqual(seen.size, 10);
  const x = p.position.x; W.cmd(p, "/potionforage go lacewing"); assert.notStrictEqual(p.position.x, x); assert.ok(p.chat[p.chat.length - 1].includes("1/10"));
  assert.ok(String(W.admin(p, "forage", { go: "LacewingFly" })).includes("2/10"));
  const dir = tmp(); fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ forage: { kinds: { LacewingFly: { pct: 30, min: 1, max: 1 }, Horklump: { pct: 50, min: 1, max: 1 } } } }));
  makeWorld(dir).stop();
  const F = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8")).forage.kinds;
  assert.deepStrictEqual([F.LacewingFly.pct, F.Horklump.pct, F.LacewingFly.cmin, F.LacewingFly.cmax, F.LacewingFly.rad], [10, 50, 3, 4, 20]);
});

// ---------------- v1.19.0 รื้อสูตร ----------------
const OLD_RECIPES = [
  { id: "wiggenweld", label: "ยาวิกเกนเวลด์", en: "Wiggenweld Potion", icon: "🧪", secs: 60, yield: 1, ings: { horklump: 1, dittany: 1 }, effects: { heal: 400 }, item: "potion_007" },
  { id: "focus", label: "ยาโฟกัส", en: "Focus Potion", icon: "🔮", secs: 150, yield: 1, ings: { lacewing: 1, fluxweed: 1, dugbog: 1 }, effects: { mana: 60 } },
  { id: "edurus", label: "ยาอีดูรัส", en: "Edurus Potion", icon: "🛡️", secs: 90, yield: 1, ings: { ashwinder: 1, mongrel: 1 }, effects: { heal: 150, energy: 10 } },
  { id: "antidote", label: "ยาแก้พิษ", en: "Antidote", icon: "🌿", secs: 60, yield: 1, ings: { dittany: 1, toadstool: 1 }, effects: { cure: 1 } },
  { id: "invisibility", label: "ยาล่องหน", en: "Invisibility Potion", icon: "👻", secs: 180, yield: 1, ings: { toadstool: 1 }, effects: {} },
];
function oldServer(opts = {}) {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ seeded: ["antidote"], recipes: OLD_RECIPES, stations: [{ id: "st1", name: "Lab", x: 1000, y: 0, z: 100 }] }));
  fs.writeFileSync(path.join(dir, "players.json"), JSON.stringify({ "a1|Mira": { name: "Mira", brews: [{ st: "st1", pot: 0, recipe: "focus", qty: 1, start: 0, end: 1, told: true }] } }));
  const cat = { potion_wiggenweld: { label: "ยาวิกเกนเวลด์", category: "potion", cmds: [] }, potion_focus: { label: "ยาโฟกัส", category: "potion", cmds: [] },
    potion_edurus: { label: "ยาอีดูรัส", category: "potion", cmds: [{ id: "x", name: "จิบ", effects: [{ type: "heal", amount: 1 }], consume: 1, cooldown: 0, closeBag: true }] },
    potion_antidote: { label: "ยาแก้พิษเก่า", category: "potion", cmds: [] }, potion_invisibility: { label: "ล่องหน", category: "potion", cmds: [] } };
  const B = makeBag({ catalog: cat, ...(opts.bag || {}) });
  B.menus.Portkey_Potion = { list: () => [{ key: "drink", name: "ดื่ม" }], run: () => {} }; // เมนูที่ค้างจากรุ่นก่อน (กระเป๋ายังไม่ได้รี)
  return { dir, B, W: makeWorld(dir, { bagApi: B, perms: { a1: ["Portkey_Potion.potionAdmin"] } }) };
}

test("v1.19.0 config เดิม: สูตรเดิมออกหมด เหลือ 7 สูตรใหม่ (potion_003–010) · ผลยาเดิมย้ายเป็นคำสั่ง ดื่ม ครั้งเดียว · ไอเท็มที่มีคำสั่งแล้วไม่ทับ · เมนูดื่มเดิมถูกลบ", () => {
  const { dir, B, W } = oldServer();
  assert.strictEqual(JSON.stringify(W.api().recipes().map((r) => [r.id, r.item, Object.keys(r.ings).join("+"), r.secs])), JSON.stringify([
    ["potion_007", "potion_007", "horklump+dittany", 60], ["potion_008", "potion_008", "dittany+leech+knotgrass", 120], ["potion_009", "potion_009", "dittany+mongrel+trollbogey+shrivelfig", 180],
    ["potion_003", "potion_003", "lacewing+fluxweed", 60], ["potion_005", "potion_005", "fluxweed+dugbog+ashwinder", 120], ["potion_006", "potion_006", "lacewing+dugbog+spiderfang+stench", 180],
    ["potion_010", "potion_010", "dittany+toadstool", 60]]));
  assert.ok(W.api().recipes().every((r) => r.yield === 1 && Object.values(r.ings).every((n) => n === 1)), "1 of each, 1 bottle");
  assert.ok(!B.menus.Portkey_Potion, "old drink menu removed");
  const cmd = (id) => JSON.stringify(B.catalog[id].cmds);
  assert.strictEqual(B.catalog.potion_wiggenweld.cmds[0].name, "ดื่ม");
  assert.strictEqual(JSON.stringify(B.catalog.potion_wiggenweld.cmds[0].effects.slice(1)), JSON.stringify([{ type: "heal", amount: 400 }]));
  assert.strictEqual(B.catalog.potion_wiggenweld.cmds[0].effects[0].type, "anim", "drink animation kept");
  assert.strictEqual(JSON.stringify(B.catalog.potion_focus.cmds[0].effects.slice(1)), JSON.stringify([{ type: "mana", amount: 60 }]));
  assert.strictEqual(JSON.stringify(B.catalog.potion_antidote.cmds[0].effects.slice(1)), JSON.stringify([{ type: "cure" }]));
  assert.strictEqual(B.catalog.potion_edurus.cmds[0].name, "จิบ", "own command kept");
  assert.strictEqual(cmd("potion_007"), JSON.stringify(POTS.potion_007.cmds), "linked item with commands kept (heal +30)");
  assert.strictEqual(B.catalog.potion_invisibility.cmds.length, 0, "old recipe without effects: nothing added");
  assert.strictEqual(B.setCmds.length, 3);
  assert.ok(B.setCmds.every(([, by]) => by === "Portkey_Potion"));
  // ยาเดิมที่ค้างในหม้อ: เก็บได้เป็นขวดเดิม
  const p = W.player(1, "a1", "Mira", { x: 1120, y: 0, z: 100 });
  W.client(p, "pkpot:open", { id: "st1" });
  assert.strictEqual(W.last(p, "pkpot:ui").brews[0].label, "ยาโฟกัส");
  W.client(p, "pkpot:collect");
  assert.strictEqual(B.count(p, "potion_focus"), 1);
  assert.ok(W.last(p, "pkpot:notify").msg.includes("ยาโฟกัส"));
  // รีสตาร์ท: ไม่ย้ายซ้ำ · แอดมินลบคำสั่งไปแล้ว ไม่กลับมา · สูตรที่แอดมินแก้ไม่ถูกรีเซ็ต
  W.admin(p, "recipeEdit", { id: "potion_007", secs: 5 });
  B.catalog.potion_focus.cmds = [];
  W.stop();
  const W2 = makeWorld(dir, { bagApi: B });
  W2.player(2, "a2", "X");
  assert.strictEqual(B.setCmds.length, 3, "once only");
  assert.strictEqual(B.catalog.potion_focus.cmds.length, 0);
  assert.strictEqual(W2.api().recipes()[0].secs, 5);
  // /potioncheck: สูตร = ไอเท็ม ← วัตถุดิบ
  const q = W2.player(3, "a1", "Mira"); W2.cmd(q, "/potioncheck");
  const all = q.chat.join("\n");
  assert.ok(all.includes("- potion_007 = mat_horklump x1 + ing_dittany x1 - 5s, 1 bottle(s)"), all);
  assert.ok(all.includes("- potion_006 = mat_lacewing x1 + ing_dugbog x1 + ing_spiderfang x1 + ing_stench x1 - 180s"), all);
  assert.ok(all.includes("Old potions (before v1.19.0): 5 - moved to bag commands: done"), all);
  assert.ok(all.includes("item commands API: OK"), all);
  assert.deepStrictEqual(W.errors.concat(W2.errors), []);
});

test("v1.19.0 กระเป๋ารุ่นเก่า (ไม่มี itemCmds): ยังไม่ย้าย บอกใน /potioncheck · อัปเดตกระเป๋าแล้วย้ายเอง", () => {
  const { dir, B, W } = oldServer({ bag: { oldBag: true } });
  assert.strictEqual(B.catalog.potion_wiggenweld.cmds.length, 0);
  const p = W.player(1, "a1", "Mira"); W.cmd(p, "/potioncheck");
  const all = p.chat.join("\n");
  assert.ok(all.includes("item commands API: FAIL") && all.includes("waiting for Portkey_Bag 2.18.0"), all);
  assert.ok(W.errors.some((e) => e.includes("older than 2.18.0")));
  const N = makeBag({ accts: B.accts, catalog: B.catalog });
  W.apis.Portkey_Bag = N;
  W.started("Portkey_Bag"); W.flush();
  W.client(p, "pkpot:open", { id: "st1" });
  assert.strictEqual(N.catalog.potion_wiggenweld.cmds[0].name, "ดื่ม");
  W.tick();
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8")).legacyDone, true);
});

test("v1.19.0 สูตรที่ยังปรุงไม่ได้: วัตถุดิบยังไม่ผูกไอเท็ม / ไอเท็มของสูตรไม่มีในกระเป๋า = ผู้เล่นไม่เห็น · หน้าแอดมินเตือน · /potioncheck บอก", () => {
  const { W, p } = setup({ bagOpts: { noMats: true, catalog: { potion_009: undefined } } });
  delete W.bag().catalog.potion_009;
  W.client(p, "pkpot:open", { id: "st1" });
  const ids = W.last(p, "pkpot:ui").recipes.map((r) => r.id);
  assert.ok(!ids.includes("potion_007") && !ids.includes("potion_003") && !ids.includes("potion_009"), ids.join());
  assert.ok(ids.includes("potion_010") && ids.includes("potion_005"), ids.join());
  const S = W.page().state(p).recipes, R = (id) => S.find((r) => r.id === id);
  assert.ok(R("potion_007").problem.includes("น้ำฮอร์คลัมป์"), R("potion_007").problem);
  assert.strictEqual(R("potion_009").problem, "ไม่เจอไอเท็มนี้ในกระเป๋า");
  assert.ok(R("potion_009").gone);
  // กดปรุงตรง ๆ ก็ไม่ได้
  W.cmd(p, "/potionkit 2"); W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "potion_009" });
  assert.ok(W.last(p, "pkpot:notify").msg.includes("ยังปรุงสูตรนี้ไม่ได้"));
  assert.strictEqual(W.api().brewsOf(p).length, 0);
  // ไม่มีผลตอนใช้ = เตือน
  W.bag().catalog.potion_010.cmds = [];
  assert.strictEqual(W.page().state(p).recipes.find((r) => r.id === "potion_010").noFx, true);
  p.chat.length = 0; W.cmd(p, "/potioncheck");
  const all = p.chat.join("\n");
  assert.ok(all.includes("- potion_009 =") && all.includes("FAIL item not in bag"), all);
  assert.ok(all.includes("FAIL ingredient has no bag item"), all);
  assert.ok(/- potion_010 = .*WARN item has no use effect/.test(all), all);
});

let pass = 0;
test("v1.23.0 📍 จุดเล่นเสียง 2 จุด ลงทะเบียนกับ Portkey_Effects · ส่งเสียงที่เลือกให้ทุกคน · เข้าใหม่ก็ได้", () => {
  const regs = [], M = { brew: "wwise:potion_bubble", collect: "/Portkey_Effects/ui/sounds/pop.mp3" };
  const W = makeWorld(tmp(), { apis: { Portkey_Effects: { soundSlots: (res, list) => { regs.push([res, list]); return M; } } } }), p = W.player(1, "a", "A");
  W.flush();
  assert.strictEqual(regs[0][0], "Portkey_Potion"); assert.strictEqual(regs[0][1].map((x) => x.k).join(), "brew,collect");
  assert.ok(regs[0][1].every((x) => /^\/Portkey_Potion\/ui\/sfx\/\w+\.mp3$/.test(x.def) && x.name));
  assert.strictEqual(JSON.stringify(W.last(p, "pkpot:snds")), JSON.stringify(M));
  p.sent.length = 0; W.client(p, "pkpot:hello"); assert.strictEqual(JSON.stringify(W.last(p, "pkpot:snds")), JSON.stringify(M));
});
for (const [name, fn] of tests) {
  try { fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { console.log(`  ✗ ${name}\n    ${e && e.stack ? e.stack.split("\n").slice(0, 14).join("\n    ") : e}`); }
}
console.log(`\n${pass}/${tests.length} passed`);
if (pass !== tests.length) process.exit(1);
