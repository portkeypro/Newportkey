// เทสจำลองเซิร์ฟ ArcaneMP สำหรับ Portkey_Potion/server/main.js
// รัน: node Portkey_Potion/test/server.test.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");

// กระเป๋าจำลอง (หน้าตาเหมือน Portkey_Bag api)
function makeBag(opts = {}) {
  const accts = opts.accts || {}, catalog = { ...(opts.catalog || {}) }, menus = {}, cats = [];
  const acct = (p) => (accts[p.accountId] = accts[p.accountId] || { money: 0, items: {} });
  return {
    version: "2.4.0", accts, catalog, menus, cats, closed: 0,
    currency: () => "Sickles",
    items: () => Object.keys(catalog).map((id) => ({ id, label: catalog[id].label })),
    ensureCategory: (c) => { if (!cats.some((x) => x.id === c.id)) cats.push(c); return true; },
    registerItem: (id, def) => { catalog[id] = def; return true; },
    registerItemMenu: (id, m) => { menus[id] = m; },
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

function makeWorld(dataDir, opts = {}) {
  const handlers = {}, clientHandlers = {}, exportsReg = {}, intervals = [], errors = [], logs = [];
  const players = [];
  const clock = opts.clock || { t: 1000000 };
  const perms = opts.perms || {};
  const objects = {};
  const apis = { ...(opts.apis || {}) };
  if (opts.bag !== false) apis.Portkey_Bag = opts.bagApi || makeBag(opts.bagOpts);
  if (opts.host !== false) apis["sixski-admin"] = { can: (p, perm) => !!(perms[p.accountId] || []).includes(perm), registerPerms: (...a) => { apis["sixski-admin"].perms = a; return 1; }, log: () => {} };
  const D = { now: () => clock.t };
  const ctx = {
    require, process, JSON, Math, Number, String, Object, Array, Date: D, Map, Set, Error,
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => errors.push(a.join(" ")), error: (...a) => errors.push(a.join(" ")) },
    setInterval: (fn) => { intervals.push(fn); return intervals.length; },
    clearInterval: () => {},
    setTimeout: () => 0, clearTimeout: () => {},
    Events: { on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); }, onClient: (n, fn) => { clientHandlers[n] = fn; } },
    Exports: { register: (name, api) => { exportsReg[name] = api; }, get: (res) => apis[res] || null },
    PlayerManager: { getAll: () => players.slice() },
  };
  if (opts.worldObject !== false) ctx.WorldObject = { create: (key, model, o) => { objects[key] = { model, ...o }; return {}; }, destroy: (key) => { delete objects[key]; } };
  ctx.globalThis = ctx;
  ctx.__PKPOT_DATA_DIR = dataDir;
  ctx.__dirname = path.join(__dirname, "..", "server");
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "server/main.js" });
  const W = {
    ctx, handlers, clientHandlers, exportsReg, errors, logs, players, apis, clock, objects,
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
  };
  return W;
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "pkpot-"));
const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test("เปิดแล้วสร้างไอเท็มวัตถุดิบ + ยา + หมวด + เมนูคลิกขวา และเขียน config", () => {
  const dir = tmp(), W = makeWorld(dir);
  const B = W.bag();
  assert.ok(B.catalog.potion_wiggenweld && B.catalog.potion_felix, "potion items");
  assert.ok(B.catalog.ing_dittany && B.catalog.bait_horklump, "ingredient items");
  assert.deepStrictEqual(B.cats.map((c) => c.id), ["potioning", "potion"]);
  assert.ok(B.menus.Portkey_Potion, "right-click menu");
  assert.ok(fs.existsSync(path.join(dir, "config.json")), "config written");
  assert.strictEqual(W.errors.length, 0, W.errors.join("\n"));
  assert.ok(W.logs.some((l) => l.includes("v1.0.0 ready")));
});

test("เหยื่อตกปลาที่มีอยู่แล้ว ไม่ถูกเขียนทับชื่อ/หมวด", () => {
  const W = makeWorld(tmp(), { bagOpts: { catalog: { bait_lacewing: { label: "แมลงปีกลูกไม้", category: "fishbait" } } } });
  assert.strictEqual(W.bag().catalog.bait_lacewing.category, "fishbait");
});

test("แอดมินวางโต๊ะ (โมเดลโต๊ะปรุงยาของเกม) · คนไม่มีสิทธิ์วางไม่ได้", () => {
  const W = makeWorld(tmp(), { perms: { a1: ["Portkey_Potion.potionAdmin"] } });
  const adm = W.player(1, "a1", "Admin", { x: 1000, y: 0, z: 100 }), u = W.player(2, "u1", "User");
  W.cmd(u, "/potionstation");
  assert.ok(u.chat.some((c) => c.includes("No permission")));
  W.cmd(adm, "/potionstation Lab");
  const o = W.objects.pkpot_st1;
  assert.ok(o && o.model.includes("BP_PotionStation.BP_PotionStation_C"), "spawned BP");
  assert.strictEqual(o.x, 1120); // หน้าผู้เล่น 1.2 ม.
  assert.strictEqual(W.api().stations()[0].name, "Lab");
  assert.ok(W.last(u, "pkpot:stations").list.length === 1, "stations pushed to everyone");
  W.cmd(adm, "/potionmodel table");
  assert.ok(W.objects.pkpot_st1.model.includes("SM_HW_PotionTableBasic1"), "respawn as table");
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
  const wig = ui.recipes.find((r) => r.id === "wiggenweld");
  assert.deepStrictEqual(wig.ings.map((g) => g.en), ["Horklump Juice", "Dittany Leaves"]);
  assert.strictEqual(wig.can, false);
});

test("ปรุง: ไม่มีวัตถุดิบ = ไม่ได้ · มีแล้วหักของ เริ่มปรุง เล่นท่า · หม้อเต็มตาม maxBrews", () => {
  const { W, p } = setup();
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "wiggenweld" });
  assert.ok(W.last(p, "pkpot:notify").msg.includes("วัตถุดิบไม่พอ"));
  W.cmd(p, "/potionkit 2");
  const B = W.bag();
  assert.strictEqual(B.count(p, "ing_dittany"), 2);
  W.client(p, "pkpot:brew", { recipe: "wiggenweld" });
  assert.strictEqual(B.count(p, "ing_dittany"), 1);
  assert.strictEqual(B.count(p, "bait_horklump"), 1);
  assert.strictEqual(W.api().brewsOf(p).length, 1);
  const anim = W.last(p, "pkpot:anim");
  assert.ok(anim.clips[0].includes("PotionTable_AddIngredients"));
  // กดรัวระหว่างใส่วัตถุดิบ = ไม่นับ
  W.client(p, "pkpot:brew", { recipe: "edurus" });
  assert.strictEqual(W.api().brewsOf(p).length, 1);
  W.clock.t += 5000;
  W.client(p, "pkpot:brew", { recipe: "edurus" });
  assert.strictEqual(W.api().brewsOf(p).length, 2);
  W.clock.t += 5000;
  W.client(p, "pkpot:brew", { recipe: "maxima" });
  assert.strictEqual(W.api().brewsOf(p).length, 2);
  assert.ok(W.last(p, "pkpot:notify").msg.includes("2 หม้อ"));
});

test("เก็บยา: ยังไม่เสร็จเก็บไม่ได้ · เสร็จแล้วแจ้งครั้งเดียว · เก็บแล้วยาเข้ากระเป๋า", () => {
  const { W, p } = setup();
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "wiggenweld" });
  W.client(p, "pkpot:collect");
  assert.ok(W.last(p, "pkpot:notify").msg.includes("ยังไม่มี"));
  W.wait(61);
  const told = p.sent.filter((s) => s[0] === "pkpot:notify" && s[1].msg.includes("ปรุงเสร็จแล้ว"));
  assert.strictEqual(told.length, 1);
  W.wait(5);
  assert.strictEqual(p.sent.filter((s) => s[0] === "pkpot:notify" && s[1].msg.includes("ปรุงเสร็จแล้ว")).length, 1, "told once");
  W.client(p, "pkpot:collect");
  assert.strictEqual(W.bag().count(p, "potion_wiggenweld"), 1);
  assert.strictEqual(W.api().brewsOf(p).length, 0);
});

test("กระเป๋าเต็มตอนเก็บ: ยายังอยู่ในหม้อ ไม่หาย", () => {
  const { W, p } = setup();
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "wiggenweld" });
  W.cmd(p, "/potiondone");
  const B = W.bag(), give = B.give;
  B.give = () => ({ ok: false, msg: "กระเป๋าเต็ม" });
  W.client(p, "pkpot:collect");
  assert.strictEqual(W.api().brewsOf(p).length, 1);
  assert.ok(W.last(p, "pkpot:notify").msg.includes("กระเป๋าเต็ม"));
  B.give = give;
  W.client(p, "pkpot:collect");
  assert.strictEqual(B.count(p, "potion_wiggenweld"), 1);
});

test("หักวัตถุดิบพลาดกลางทาง: คืนของที่หักไปแล้ว ไม่เริ่มปรุง", () => {
  const { W, p } = setup({ bagOpts: { failTake: (id) => id === "ing_dittany" } });
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "wiggenweld" });
  assert.strictEqual(W.bag().count(p, "bait_horklump"), 5);
  assert.strictEqual(W.api().brewsOf(p).length, 0);
});

test("ยาที่ปรุงผูกกับตัวละคร: ออกแล้วเข้าใหม่ (id ใหม่) / รีสตาร์ท resource ยังอยู่ · ตัวละครอื่นในบัญชีเดียวกันไม่เห็น", () => {
  const { W, p, dir } = setup();
  W.cmd(p, "/potionkit");
  W.client(p, "pkpot:open", { id: "st1" });
  W.client(p, "pkpot:brew", { recipe: "focus" });
  W.stop();
  const W2 = makeWorld(dir, { clock: W.clock });
  const back = W2.player(77, "a1", "Mira");
  const alt = W2.player(78, "a1", "Other");
  assert.strictEqual(W2.api().brewsOf(back).length, 1);
  assert.strictEqual(W2.api().brewsOf(back)[0].recipe, "focus");
  assert.strictEqual(W2.api().brewsOf(alt).length, 0);
  assert.strictEqual(W2.api().stations().length, 1, "station saved");
  assert.ok(W2.objects.pkpot_st1, "station respawned");
});

test("ดื่มยา (คลิกขวา): ฮีล + มานา + พลังงาน · หักยา 1 ขวด · เล่นท่าดื่ม · คูลดาวน์", () => {
  const mana = [], energy = [];
  const { W, p } = setup({ apis: { "sixski-hud": { addMana: (pl, n) => mana.push(n) }, "rp-needs": { add: (pl, s, n) => energy.push([s, n]) } } });
  const B = W.bag();
  B.give(p, "potion_felix", 2);
  const m = B.menus.Portkey_Potion;
  assert.strictEqual(JSON.stringify(m.list(p, "potion_felix")), JSON.stringify([{ key: "drink", name: "ดื่ม" }]));
  assert.strictEqual(m.list(p, "ing_dittany").length, 0);
  m.run(p, "potion_felix", "drink");
  assert.strictEqual(p.health, 300);
  assert.deepStrictEqual(mana, [40]);
  assert.deepStrictEqual(energy, [["energy", 40]]);
  assert.strictEqual(B.count(p, "potion_felix"), 1);
  assert.ok(W.last(p, "pkpot:anim").clips[0].includes("Drink"));
  m.run(p, "potion_felix", "drink");
  assert.strictEqual(B.count(p, "potion_felix"), 1, "cooldown");
  W.clock.t += 3000;
  m.run(p, "potion_felix", "drink");
  assert.strictEqual(B.count(p, "potion_felix"), 0);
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
    recipes: [{ id: "x1", ings: { nope: 1 } }, { id: "x2", secs: -5, ings: { dittany: 2 } }] }));
  const W = makeWorld(dir);
  const cfg = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
  assert.strictEqual(cfg.key, "f");
  assert.strictEqual(cfg.maxBrews, 10);
  assert.strictEqual(cfg.model, "game");
  assert.deepStrictEqual(cfg.stations.map((s) => s.id), ["lab", "lab_2"]);
  assert.deepStrictEqual(cfg.recipes.map((r) => r.id), ["x2"]);
  assert.strictEqual(cfg.recipes[0].secs, 0);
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
  assert.ok(!p.chat.some((c) => c.includes("failed")));
});

let pass = 0;
for (const [name, fn] of tests) {
  try { fn(); pass++; console.log(`  ✓ ${name}`); }
  catch (e) { console.log(`  ✗ ${name}\n    ${e && e.stack ? e.stack.split("\n").slice(0, 14).join("\n    ") : e}`); }
}
console.log(`\n${pass}/${tests.length} passed`);
if (pass !== tests.length) process.exit(1);
