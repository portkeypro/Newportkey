// เทสจำลองเซิร์ฟ ArcaneMP สำหรับ Portkey_Treasure/server/main.js
// รัน: node Portkey_Treasure/test/server.test.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
const NIGHT = 23 * 60, DAY = 12 * 60;

function makeBag() {
  const accts = {}, catalog = { gem: { label: "อัญมณี" } }, menus = {}, virt = {}, cats = [];
  const acct = (p) => (accts[p.accountId] = accts[p.accountId] || { money: 0, items: {} });
  const B = {
    accts, catalog, menus, virt, cats, full: false,
    currency: () => "ซิกเกิ้ล", itemLabel: (id) => (catalog[id] || {}).label || id, items: () => Object.entries(catalog).map(([id, x]) => ({ id, ...x })),
    ensureCategory: (c) => { cats.push(c); return true; }, ensureItem: (id, d) => { if (!catalog[id]) catalog[id] = d; return true; },
    registerItemMenu: (id, m) => { menus[id] = m; }, unregisterItemMenu: (id) => { delete menus[id]; },
    registerVirtualItems: (id, m) => { virt[id] = m; return true; }, unregisterVirtualItems: (id) => { delete virt[id]; }, closeBag() {},
    count: (p, id) => acct(p).items[id] || 0, money: (p) => acct(p).money,
    give(p, id, n = 1) { if (B.full || !catalog[id]) return { ok: false }; acct(p).items[id] = (acct(p).items[id] || 0) + n; return { ok: true }; },
    take(p, id, n = 1) { if ((acct(p).items[id] || 0) < n) return false; acct(p).items[id] -= n; return true; },
    addMoney(p, n) { acct(p).money += n; return { ok: true }; },
  };
  return B;
}
const SPOT = { id: "t1", name: "Bridge", clue: "ใต้สะพาน", x: 100000, y: 0, z: 0, yaw: 0, areaId: "Overland", type: "both", kind: "ice" };
function makeWorld(cfg = {}, opts = {}) {
  const dir = opts.dir || fs.mkdtempSync(path.join(os.tmpdir(), "pktr-"));
  if (!opts.dir) fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ spots: [SPOT], trapPct: 0, openWith: "spell", mapWaitMin: { normal: 0, rare: 0 }, ...cfg }));
  // เทสทั่วไปใช้ค่าตั้งต้นเดิม · opts.eco = ให้ economy.js ใส่ค่าใหม่จริง (เทสรวมอยู่ที่ _tests/economy.test.js)
  if (!opts.dir && !opts.eco) fs.writeFileSync(path.join(dir, "before-economy.json"), JSON.stringify({ v: 1, at: "", status: "undone", before: {}, notes: [], data: null }));
  const handlers = {}, client = {}, exportsReg = {}, intervals = [], timeouts = [], errors = [], logs = [], players = [], objects = {}, lights = {}, npcs = [], clock = { t: 1e6 };
  const game = { min: DAY }, rand = { v: 0 }, perms = {}, stock = { shop1: [] };
  const M = Object.create(Math); M.random = () => rand.v;
  const bag = makeBag();
  const apis = {
    Portkey_Bag: bag,
    "sixski-admin": { can: (p, k) => !!perms[p.accountId] && k === "Portkey_Treasure.treasureAdmin", registerPerms() {}, registerPage(d) { this.page = d; }, unregisterPage(id) { this.gone = id; }, refreshPage() {}, log() {}, gameMinutes: () => game.min },
    Portkey_Shop: { shops: () => Object.entries(stock).map(([id, s]) => ({ id, name: id, kind: "", stock: s })), setShopItem(id, item, price) { if (!stock[id]) return false; stock[id] = stock[id].filter((x) => x.itemId !== item); if (price !== null) stock[id].push({ itemId: item, price }); return true; } },
    ...(opts.apis || {}),
  };
  const ctx = {
    require, process, JSON, Math: M, Number, String, Object, Array, Map, Set, Error, Date: { now: () => clock.t },
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => errors.push(a.join(" ")), error: (...a) => errors.push(a.join(" ")) },
    setInterval: (fn) => intervals.push(fn), clearInterval() {}, setTimeout: (fn, ms) => { const x = { fn, at: clock.t + (ms || 0) }; timeouts.push(x); return x; }, clearTimeout: (x) => { const i = timeouts.indexOf(x); if (i >= 0) timeouts.splice(i, 1); },
    Events: { on: (n, f) => (handlers[n] = handlers[n] || []).push(f), onClient: (n, f) => { client[n] = f; } },
    Exports: { register: (n, a) => { exportsReg[n] = a; }, get: (r) => apis[r] || null },
    PlayerManager: { getAll: () => players.slice() },
    WorldObject: { create: (k, model, o) => (objects[k] = { model, ...o, setVirtualWorld() {} }), destroy: (k) => { delete objects[k]; } },
    Light: { create: (k, t, o) => { lights[k] = o; }, destroy: (k) => { delete lights[k]; } },
    Fx: { create(k, m, o) { }, destroy() {} },
    __PKTR_DATA_DIR: dir, __dirname: path.join(__dirname, "..", "server"),
  };
  if (opts.npc !== false) ctx.NPC = { create: (enemy, o) => { const n = { id: npcs.length + 50, enemy, ...o, alive: true, destroy() { this.gone = true; } }; npcs.push(n); return n; } };
  ctx.globalThis = ctx;
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: "server/main.js" });
  const W = {
    dir, bag, apis, errors, logs, players, objects, lights, npcs, clock, game, rand, perms, stock, api: exportsReg.api,
    link: () => intervals.forEach((f) => { if (/linkUp|registerHost/.test(String(f))) f(); }),
    fire: (ev, ...a) => (handlers[ev] || []).forEach((f) => f(...a)),
    wait(sec) { const end = clock.t + sec * 1000; while (clock.t < end) { clock.t += 250; for (const x of timeouts.filter((y) => y.at <= clock.t)) { timeouts.splice(timeouts.indexOf(x), 1); x.fn(); } intervals[0](); } },
    player(id, acc, name, x = 0) {
      const p = { id, accountId: acc, nickname: name, at: { x, y: 0, z: 0 }, area: "Overland", region: "", dead: false, health: 1000, maxHealth: 1000, sent: [], chat: [], props: {},
        emit: (e, d) => p.sent.push([e, JSON.parse(d)]), sendChat: (t) => p.chat.push(t), location: () => ({ ...p.at, yaw: 0, areaId: p.area, regionId: p.region }), isDead: () => p.dead, setHealth: (h) => { p.health = h; },
        equipProp: (m, o) => { p.props[o.key] = m; }, clearProp: (k) => { delete p.props[k]; }, teleport: (x2) => { p.at.x = x2; } };
      p.last = (e) => { const l = p.sent.filter((s) => s[0] === e); return l.length ? l[l.length - 1][1] : undefined; };
      p.toast = () => (p.last("pktr:notify") || {}).msg || "";
      players.push(p); return p;
    },
    open(p, item = "tmap_normal") { if (!bag.count(p, item)) bag.give(p, item, 1); bag.menus.Portkey_Treasure.run(p, item, "open"); },
    cast(p, spell) { clock.t += 1000; client["pktr:cast"](p, JSON.stringify({ spell })); },
    client: (p, ev, d) => client[ev](p, JSON.stringify(d || {})),
    pick(p) { clock.t += 1000; client["pktr:pick"](p, "{}"); },
    chat: (p, line) => { const [c, ...a] = line.split(" "); W.fire("chatCommand", p, `/${line}`, c, a); },
    admin: (p, t, d) => apis["sixski-admin"].page.act(p, t, d || {}),
    state: (p) => p.last("pktr:state"),
    stop: () => W.fire("resourceStop", "Portkey_Treasure"),
    chest: () => Object.values(objects).filter((o) => /RewardContainer/.test(o.model)),
    pouch: () => Object.values(objects).filter((o) => /Pouch/.test(o.model)),
  };
  return W;
}
// กด V
const V = (W, p, riding) => { W.client(p, "pktr:compass", { riding: !!riding }); };
// เดินไปถึงหีบ
const reach = (W, p) => { p.at.x = SPOT.x - 300; W.wait(1); };
// เปิดหีบหายากแล้วหิ้วห่อ
function carrying(cfg, opts) { const W = makeWorld(cfg, opts), p = W.player(1, "a", "Harry", SPOT.x - 300); W.game.min = NIGHT; W.open(p, "tmap_rare"); W.wait(1); W.cast(p, "Spell_Incendio"); assert.ok(W.state(p).carry, "carrying"); return { W, p }; }

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test("เปิดระบบ: ลงทะเบียนไอเท็ม เมนู หน้าแอดมิน เขียน config", () => {
  const W = makeWorld({}, { dir: fs.mkdtempSync(path.join(os.tmpdir(), "pktr-")) });
  assert.ok(W.bag.catalog.tmap_normal && W.bag.catalog.tmap_rare && W.bag.virt.treasure);
  assert.strictEqual(W.apis["sixski-admin"].page.id, "treasure");
  W.wait(2); const c = JSON.parse(fs.readFileSync(path.join(W.dir, "config.json"), "utf8"));
  assert.deepStrictEqual([c.prices, c.trapPct, c.curfew.from, c.curfew.to], [undefined, 12, 22, 6]); assert.ok(W.bag.catalog.tmap_mid);
  assert.deepStrictEqual(["common", "rare", "epic", "legendary"].map((g) => [c.grades[g].weight, c.grades[g].min, c.grades[g].max]), [[75, 60, 120], [25, 200, 350], [80, 700, 1100], [20, 1800, 2500]]);
  assert.deepStrictEqual(W.errors, []);
});
test("เปิดแผนที่ไม่ได้ = แผนที่ไม่หาย (ไม่มีจุด · กลางวันแผนที่หายาก · อ่านเวลาไม่ได้ · จุดมีคนล่า · ล่าอยู่แล้ว)", () => {
  let W = makeWorld({ spots: [] }), p = W.player(1, "a", "Harry");
  W.open(p); assert.strictEqual(W.bag.count(p, "tmap_normal"), 1);
  W = makeWorld(); p = W.player(1, "a", "Harry"); const q = W.player(2, "b", "Ron");
  W.open(p, "tmap_rare"); assert.strictEqual(W.bag.count(p, "tmap_rare"), 1); assert.ok(/22:00-05:00/.test(p.toast()));
  W.game.min = null; W.open(p, "tmap_rare"); assert.strictEqual(W.bag.count(p, "tmap_rare"), 1);
  W.open(p); assert.strictEqual(W.bag.count(p, "tmap_normal"), 0);
  W.open(q); assert.strictEqual(W.bag.count(q, "tmap_normal"), 1, "spot busy");
  W.open(p); assert.strictEqual(W.bag.count(p, "tmap_normal"), 1, "already hunting");
});
test("เข็มทิศ: ชี้ถูกทิศ บอกระยะ ไม่ส่งพิกัด · ใกล้ 30 ม. หีบโผล่และยังชี้ทาง · คนละพื้นที่บอก", () => {
  const W = makeWorld({ trailSec: 30 }), p = W.player(1, "a", "Harry");
  W.open(p); W.wait(1);
  assert.deepStrictEqual(p.last("pktr:nav"), { mode: "point", b: 0, far: "far", close: false });
  p.at = { x: SPOT.x, y: 20000, z: 0 }; W.wait(1);
  assert.deepStrictEqual(p.last("pktr:nav"), { mode: "point", b: 270, far: "mid", close: false });
  p.at = { x: SPOT.x + 5000, y: 0, z: 0 }; W.wait(1);
  assert.deepStrictEqual(p.last("pktr:nav"), { mode: "point", b: 180, far: "near", close: false });
  assert.strictEqual(W.chest().length, 0);
  p.area = "Hogwarts"; W.wait(1); assert.strictEqual(p.last("pktr:nav").mode, "area"); p.area = "Overland";
  p.at.x = SPOT.x + 2500; W.wait(1);
  assert.deepStrictEqual(p.last("pktr:nav"), { mode: "point", b: 180, far: "here", close: false }); assert.strictEqual(W.chest().length, 2); assert.strictEqual(Object.keys(W.lights).length, 1);
  assert.ok(!JSON.stringify(p.sent.filter((x) => x[0] !== "pktr:compass")).includes("100000"), "position only in the compass goal");
});
test("กด V: เปิดหนังสือ + ส่งทิศ 6 วินาทีแล้วหยุดส่ง · กดซ้ำระหว่างเปิดไม่มีผล · ขี่อยู่ไม่หยิบหนังสือ", () => {
  const W = makeWorld(), p = W.player(1, "a", "Harry"); V(W, p); assert.strictEqual(p.last("pktr:compass"), undefined, "no map");
  W.open(p); assert.deepStrictEqual(p.last("pktr:compass"), { ms: 6000, book: true, c: "#ffcd6e", goal: { x: SPOT.x, y: SPOT.y, z: SPOT.z } }); assert.ok(/AncientMagicBook/.test(p.props.pktr_book));
  W.wait(2); const n = p.sent.filter((x) => x[0] === "pktr:compass").length; V(W, p); assert.strictEqual(p.sent.filter((x) => x[0] === "pktr:compass").length, n);
  W.wait(5); assert.deepStrictEqual(p.last("pktr:nav"), { mode: "off", close: false }); assert.ok(!p.props.pktr_book);
  V(W, p, true); W.wait(0.25); assert.deepStrictEqual(p.last("pktr:compass"), { ms: 6000, book: false, c: "#ffcd6e", goal: { x: SPOT.x, y: SPOT.y, z: SPOT.z } }); assert.ok(!p.props.pktr_book); assert.strictEqual(p.last("pktr:nav").mode, "point");
});
test("แผนที่หายาก: ต้องรอ 15 วิก่อนกด V ใหม่ · ล้มอยู่ / คนละพื้นที่กดไม่ได้และไม่เสียเวลารอ", () => {
  const W = makeWorld(), p = W.player(1, "a", "Harry"), cnt = () => p.sent.filter((x) => x[0] === "pktr:compass").length; W.game.min = NIGHT; W.open(p, "tmap_rare");
  W.wait(8); V(W, p); assert.strictEqual(cnt(), 1); assert.ok(/อีก 7 วินาที/.test(p.toast()));
  W.wait(8); p.area = "Hogwarts"; V(W, p); assert.strictEqual(cnt(), 1); p.area = "Overland"; p.dead = true; V(W, p); assert.strictEqual(cnt(), 1); p.dead = false; V(W, p); assert.strictEqual(cnt(), 2);
});
test("เจอมิมิค / จบภารกิจระหว่างเปิดหนังสือ = เก็บหนังสือ ปิดรอยเท้า", () => {
  const W = makeWorld({ trapPct: 100 }), p = W.player(1, "a", "Harry"); W.open(p); reach(W, p); W.cast(p, "Incendio"); assert.strictEqual(p.last("pktr:compass").ms, 0); assert.ok(!p.props.pktr_book); V(W, p); assert.strictEqual(p.last("pktr:compass").ms, 0);
  const Z = makeWorld(), q = Z.player(1, "a", "Harry"); Z.open(q); Z.bag.virt.treasure.run(q, "map", "quit"); assert.strictEqual(q.last("pktr:compass").ms, 0); assert.ok(!q.props.pktr_book);
});
test("แผนที่หายาก: ชี้ตรงไม่ส่าย ส่งจุดหีบตอนกด V · ไม่บอกระยะจนหีบโผล่ที่ 80 ม. · ใกล้แล้วกด V ก็ยังพาไป", () => {
  const W = makeWorld({ trailSec: 30, rareWaitSec: 0 }), p = W.player(1, "a", "Harry"); W.game.min = NIGHT; W.open(p, "tmap_rare");
  for (let i = 0; i < 20; i++) { W.wait(1); assert.deepStrictEqual(p.last("pktr:nav"), { mode: "point", b: 0, far: "", close: false }); }
  assert.deepStrictEqual(p.last("pktr:compass").goal, { x: SPOT.x, y: SPOT.y, z: SPOT.z }); p.at.x = SPOT.x - 7500; W.wait(1); assert.strictEqual(p.last("pktr:nav").far, "here"); assert.strictEqual(W.chest().length, 2);
  W.wait(12); p.at.x = SPOT.x - 800; V(W, p); W.wait(0.25); assert.strictEqual(p.last("pktr:compass").ms, 30000); assert.ok(p.last("pktr:compass").goal); assert.strictEqual(p.last("pktr:nav").mode, "point");
});
test("เสียงนาฬิกา: ดังในระยะ 200 ม. ไม่ต้องกด V · เฉพาะคนถือแผนที่ · เงียบเมื่อไกล เปลี่ยนพื้นที่ เปิดหีบ เลิกล่า · ปิดในเมนูได้", () => {
  const W = makeWorld(), p = W.player(1, "a", "Harry"), q = W.player(2, "b", "Ron", SPOT.x - 100), d = () => (p.last("pktr:clock") || {}).d; W.perms.a = true;
  W.open(p); W.wait(8); assert.strictEqual(d(), undefined, "far = nothing sent"); p.at.x = SPOT.x - 20000; W.wait(1); assert.strictEqual(d(), 200); p.at.x = SPOT.x - 1200; W.wait(1); assert.deepStrictEqual(p.last("pktr:clock"), { d: 12, vol: 50 });
  const n = p.sent.filter((x) => x[0] === "pktr:clock").length; W.wait(5); assert.strictEqual(p.sent.filter((x) => x[0] === "pktr:clock").length, n, "only when it changes");
  p.area = "Hogwarts"; W.wait(1); assert.strictEqual(d(), -1); p.area = "Overland"; W.wait(1); assert.strictEqual(d(), 12);
  W.admin(p, "settings", { clockOn: false }); W.wait(1); assert.strictEqual(d(), -1); W.admin(p, "settings", { clockOn: true }); W.admin(p, "settings", { clockVol: 999 }); W.admin(p, "settings", { clockRangeM: 20 }); W.wait(1); assert.deepStrictEqual(p.last("pktr:clock"), { d: 12, vol: 100 }); p.at.x = SPOT.x - 2500; W.wait(1); assert.strictEqual(d(), -1);
  reach(W, p); assert.strictEqual(d(), 3); W.cast(p, "Incendio"); assert.ok(!W.state(p).hunt); assert.strictEqual(d(), -1); assert.strictEqual(q.last("pktr:clock"), undefined); assert.deepStrictEqual(W.errors, []);
  const Z = makeWorld({ trapPct: 100 }), z = Z.player(1, "a", "Harry"); Z.open(z); reach(Z, z); Z.cast(z, "Incendio"); assert.strictEqual(Z.state(z).hunt.phase, "fight"); assert.strictEqual(z.last("pktr:clock").d, -1); Z.wait(2); assert.strictEqual(z.last("pktr:clock").d, -1);
});
test("แจ้งเตือน: ไม่มีอีโมจิ · บอกบ้านของตัวละคร · ไม่มีหอพักก็ไม่พัง", () => {
  const emoji = /\p{Extended_Pictographic}/u; for (const m of SRC.matchAll(/notify\([po], (["`].*?["`]), "/g)) assert.ok(!emoji.test(m[1]), m[1]); assert.ok([...SRC.matchAll(/notify\([po], (["`].*?["`]), "/g)].length >= 28);
  const W = makeWorld({}, { apis: { Portkey_Dormitory: { houseOf: (p) => (p.id === 1 ? "Slytherin" : null) } } }), p = W.player(1, "a", "Harry"), q = W.player(2, "b", "Ron"); W.open(p); V(W, q); W.client(q, "pktr:hello");
  assert.strictEqual(p.last("pktr:notify").house, "Slytherin"); assert.strictEqual(W.state(p).house, "Slytherin"); assert.strictEqual(W.state(q).house, ""); const Z = makeWorld(), z = Z.player(1, "a", "Harry"); Z.open(z); assert.strictEqual(z.last("pktr:notify").house, "");
});
test("คูลดาวน์แผนที่: รอตามเวลา แผนที่ไม่หาย · นับแยกแบบ แยกตัวละคร · อยู่ข้ามการปิดเปิดเซิร์ฟ · ปรับ / ปิดได้ · ลองจุดไม่ติด", () => {
  const W = makeWorld({ mapWaitMin: undefined, spots: [SPOT, { ...SPOT, id: "t2", x: 200000 }] }), p = W.player(1, "a", "Harry"), q = W.player(2, "b", "Ron"), quit = (w, x) => w.bag.virt.treasure.run(x, "map", "quit"); W.perms.a = true; W.game.min = NIGHT;
  W.open(p); assert.ok(W.state(p).hunt); quit(W, p); W.wait(125); W.open(p); assert.ok(!W.state(p).hunt); assert.strictEqual(p.toast(), "แผนที่ยังหลับใหล อีก 8 นาที"); assert.strictEqual(W.bag.count(p, "tmap_normal"), 1);
  W.open(p, "tmap_rare"); assert.ok(W.state(p).hunt, "rare counts on its own"); quit(W, p); W.open(q); assert.ok(W.state(q).hunt, "other character"); quit(W, q);
  W.stop(); const Z = makeWorld({}, { dir: W.dir }), z = Z.player(7, "a", "Harry"); Z.clock.t = W.clock.t + 60000; Z.perms.a = true; Z.open(z); assert.strictEqual(z.toast(), "แผนที่ยังหลับใหล อีก 7 นาที");
  Z.chat(z, "treasurecheck"); assert.ok(/Map cooldown: normal 10 min \(ready in 7 min\)/.test(z.chat.join("\n"))); Z.admin(z, "settings", { mapWait_normal: 3 }); Z.wait(1); Z.open(z); assert.ok(/อีก \d+ วินาที/.test(z.toast()) || Z.state(z).hunt);
  Z.admin(z, "spotTest", { id: "t1" }); if (!Z.state(z).hunt) assert.fail("test ignores cooldown"); quit(Z, z); Z.admin(z, "settings", { mapWait_normal: 0 }); Z.open(z); assert.ok(Z.state(z).hunt); assert.deepStrictEqual(Z.errors, []);
});
test("คนละชั้น: บอกชั้นบน / ล่าง · นาฬิกาไม่ถี่สุด · กด F ทะลุชั้นไม่ได้", () => {
  const W = makeWorld({ openWith: "f", trailSec: 30, spots: [{ ...SPOT, z: 500 }] }), p = W.player(1, "a", "Harry", SPOT.x - 200); W.open(p); W.wait(1); assert.strictEqual(p.last("pktr:nav").far, "up"); assert.strictEqual(p.last("pktr:nav").close, false); assert.strictEqual(p.last("pktr:clock").d, 20);
  W.client(p, "pktr:open"); assert.ok(W.state(p).hunt); p.at.z = 1000; W.wait(1); assert.strictEqual(p.last("pktr:nav").far, "down"); p.at.z = 480; W.wait(1); assert.strictEqual(p.last("pktr:nav").far, "here"); assert.strictEqual(p.last("pktr:clock").d, 2); W.client(p, "pktr:open"); assert.ok(!W.state(p).hunt);
});
test("ขยับหีบ: ยืนใกล้ = บอกใบนั้น · เลื่อนตามทิศที่หัน หมุน แนบพื้น · บันทึก / ยกเลิก · ปิดเมนู ลบ ออกเกม = หีบตัวอย่างหาย", () => {
  const W = makeWorld({ spots: [SPOT, { ...SPOT, id: "t2", name: "Tower", x: SPOT.x + 300 }] }), p = W.player(1, "a", "Harry"); W.perms.a = true; const page = () => W.apis["sixski-admin"].page.state(p), body = () => W.chest().find((o) => !/_Lid/.test(o.model));
  assert.strictEqual(page().near, ""); p.at.x = SPOT.x + 260; assert.strictEqual(page().near, "t2"); p.at.z = 500; assert.strictEqual(page().near, "", "other floor"); p.at.z = 0;
  assert.ok(W.admin(p, "move", { to: "up" }).error); W.admin(p, "moveStart", { id: "t2" }); assert.strictEqual(JSON.stringify(page().edit), JSON.stringify({ id: "t2", dirty: false })); assert.strictEqual(W.chest().length, 2); assert.strictEqual(body().collision, false); assert.strictEqual(body().x, SPOT.x + 300);
  W.admin(p, "move", { to: "front", step: 100 }); W.admin(p, "move", { to: "right", step: 5 }); W.admin(p, "move", { to: "up", step: 25 }); W.admin(p, "move", { to: "turnL" }); W.admin(p, "move", { to: "hack", step: 1e9 }); assert.deepStrictEqual([body().x, body().y, body().z, body().yaw], [SPOT.x + 400, 5, -70, 345]); assert.strictEqual(W.chest().length, 2); assert.strictEqual(page().edit.dirty, true); assert.ok(/ยกเลิก|กลับ/.test(W.admin(p, "moveReset"))); assert.strictEqual(body().x, SPOT.x + 300);
  W.client(p, "pktr:ground", { z: -300 }); assert.strictEqual(body().z, -95, "not asked"); W.admin(p, "moveGround"); assert.strictEqual(p.last("pktr:ground").z, -95); W.client(p, "pktr:ground", { z: null }); assert.strictEqual(body().z, -95); W.admin(p, "moveGround"); W.client(p, "pktr:ground", { z: -130 }); assert.strictEqual(body().z, -130);
  W.admin(p, "move", { to: "back", step: 100 }); assert.ok(/บันทึก/.test(W.admin(p, "moveSave"))); W.wait(6); page(); W.wait(6); assert.strictEqual(W.chest().length, 2, "menu still open"); W.wait(9); assert.strictEqual(W.chest().length, 0, "menu closed"); assert.strictEqual(page().edit, null);
  W.admin(p, "moveStart", { id: "t2" }); W.admin(p, "spotDel", { id: "t2" }); assert.strictEqual(W.chest().length, 0); W.admin(p, "moveGo", { id: "t1" }); assert.strictEqual(W.chest().length, 2); W.fire("playerDisconnect", p); assert.strictEqual(W.chest().length, 0);
  p.at.x = 0; W.admin(p, "moveGo", { id: "t1" }); assert.strictEqual(p.at.x, SPOT.x, "teleported"); W.stop(); const C = JSON.parse(fs.readFileSync(path.join(W.dir, "config.json"), "utf8")); assert.strictEqual(C.spots.length, 1); assert.strictEqual(W.chest().length, 0); assert.deepStrictEqual(W.errors, []);
  const Z = makeWorld({ spots: [SPOT] }), z = Z.player(1, "a", "Harry"), y = Z.player(2, "b", "Ron", SPOT.x - 200); Z.perms.a = true; Z.open(y); Z.admin(z, "moveGo", { id: "t1" }); Z.admin(z, "move", { to: "front", step: 100 }); assert.ok(/รอบถัดไป/.test(Z.admin(z, "moveSave"))); assert.strictEqual(y.last("pktr:compass").goal.x, SPOT.x); Z.open(z); assert.ok(Z.admin(y, "moveStart", { id: "t1" }).error, "needs permission");
});
test("คาถา: ไกลไม่ได้ · ผิดชนิดไม่ได้ · ถูก = เงินเข้ากระเป๋า หีบหายเอง", () => {
  const W = makeWorld({ grades: { common: { items: [{ id: "gem", n: 2, chance: 100 }] } } }), p = W.player(1, "a", "Harry");
  W.open(p); p.at.x = SPOT.x - 1500; W.wait(1); W.cast(p, "Incendio"); assert.ok(W.state(p).hunt, "too far");
  reach(W, p); assert.strictEqual(p.last("pktr:nav").close, true);
  W.cast(p, "Spell_Accio"); assert.ok(W.state(p).hunt); assert.ok(/Incendio/.test(p.toast()));
  W.cast(p, "BasicCast"); assert.ok(W.state(p).hunt);
  W.cast(p, "Spell_Incendio_Lvl2"); assert.strictEqual(W.state(p).hunt, null);
  assert.strictEqual(W.bag.money(p), 60); assert.strictEqual(W.bag.count(p, "gem"), 2);
  assert.ok(W.chest().some((o) => o.rotation), "lid opened");
  W.wait(16); assert.strictEqual(W.chest().length, 0); assert.strictEqual(Object.keys(W.lights).length, 0);
});
test("ชนิดหีบ: Lumos / Revelio เปิดเงามืด · Accio / Levioso เปิดหีบลอย", () => {
  for (const [kind, spell] of [["shadow", "Lumos"], ["shadow", "Revelio"], ["float", "Accio"], ["float", "Levioso"], ["float", "WingardiumLeviosa"]]) {
    const W = makeWorld({ spots: [{ ...SPOT, kind }] }), p = W.player(1, "a", "Harry"); W.open(p); reach(W, p); W.cast(p, spell);
    assert.strictEqual(W.state(p).hunt, null, `${kind} ${spell}`);
  }
});
test("ไม่มีคาถา: ไม่สุ่มได้หีบที่เปิดไม่ได้ · ไม่มีเลย = เปิดแผนที่ไม่ได้", () => {
  const know = new Set(["lumos"]), apis = { Portkey_Skills: { has: (p, t, k) => know.has(k) } };
  const W = makeWorld({ spots: [{ ...SPOT, kind: "random" }] }, { apis }), p = W.player(1, "a", "Harry");
  W.open(p); reach(W, p); assert.ok(/Lumos/.test(W.state(p).hunt.hint));
  know.clear(); const q = W.player(2, "b", "Ron"); W.fire("playerDisconnect", p); W.open(q); assert.strictEqual(W.bag.count(q, "tmap_normal"), 1);
});
test("ออกเกม / เปลี่ยนตัวละคร / ทิ้งแผนที่ = ล้มเหลว แผนที่หาย หีบหาย", () => {
  for (const how of [(W, p) => W.fire("playerDisconnect", p), (W, p) => W.fire("hmp:character:unloading", { session: { player: p } }), (W, p) => { p.nickname = "Other"; W.wait(1); }, (W, p) => W.bag.virt.treasure.run(p, "map", "quit")]) {
    const W = makeWorld(), p = W.player(1, "a", "Harry"); W.open(p); reach(W, p); assert.ok(W.chest().length);
    how(W, p); assert.strictEqual(W.api.isHunting(p), false); assert.strictEqual(W.chest().length, 0); assert.strictEqual(W.bag.count(p, "tmap_normal"), 0);
    W.stop(); assert.strictEqual(JSON.parse(fs.readFileSync(path.join(W.dir, "players.json"), "utf8"))["a|Harry"].failed, 1);
  }
});
test("แผนที่ชั้นดี: เปิดกลางวันได้ ใช้จุดแผนที่ธรรมดา · ได้หีบ Epic / Rare ตามโอกาสที่ตั้ง", () => {
  for (const [v, lo, hi] of [[0, 700, 1100], [0.9, 200, 350]]) {
    const W = makeWorld({ spots: [{ ...SPOT, type: "normal" }] }), p = W.player(1, "a", "Harry"); W.game.min = DAY; W.rand.v = v; W.open(p, "tmap_mid"); assert.ok(W.state(p).hunt, p.toast()); assert.strictEqual(W.bag.count(p, "tmap_mid"), 0);
    reach(W, p); W.cast(p, "Incendio"); const m = W.bag.money(p); assert.ok(m >= lo && m <= hi, `${v}: ${m}`); assert.deepStrictEqual(W.errors, []);
  }
  const W = makeWorld({ spots: [{ ...SPOT, type: "rare" }] }), p = W.player(1, "a", "Harry"); W.open(p, "tmap_mid"); assert.strictEqual(W.bag.count(p, "tmap_mid"), 1, "จุดของแผนที่หายากไม่ใช้กับชั้นดี");
  W.perms.a = true; W.admin(p, "settings", { midEpicPct: 0 }); W.stop(); assert.strictEqual(JSON.parse(fs.readFileSync(path.join(W.dir, "config.json"), "utf8")).midEpicPct, 0);
});
test("ใช้เข็มทิศจากกระเป๋าและ /tmap", () => {
  const W = makeWorld(), p = W.player(1, "a", "Harry"); assert.deepStrictEqual([...W.bag.virt.treasure.list(p)], []);
  W.chat(p, "tmap"); assert.ok(/No map/.test(p.chat[0]));
  W.open(p); assert.strictEqual(W.bag.virt.treasure.list(p).length, 1); const cnt = () => p.sent.filter((x) => x[0] === "pktr:compass").length; W.wait(7); W.bag.virt.treasure.run(p, "map", "compass"); assert.strictEqual(cnt(), 2); W.wait(7); W.chat(p, "tmap"); assert.strictEqual(cnt(), 3);
});
test("เช้าก่อนเปิดหีบ = ล้มเหลว · แต่ถ้าหิ้วห่ออยู่หนีต่อได้", () => {
  let W = makeWorld(), p = W.player(1, "a", "Harry"); W.game.min = 299; W.open(p, "tmap_rare"); assert.strictEqual(W.state(p).hunt.left, 5); W.game.min = 300; W.wait(1); assert.strictEqual(W.state(p).hunt, null);
  ({ W, p } = carrying()); W.game.min = DAY; W.wait(2); assert.ok(W.state(p).carry);
});
test("มิมิค: โดนงับ มอนโผล่ ยังไม่ได้ของ · มอนตาย = ได้ของ (ครั้งเดียว)", () => {
  const W = makeWorld({ trapPct: 100 }), p = W.player(1, "a", "Harry"); W.open(p); reach(W, p); W.cast(p, "Incendio");
  assert.strictEqual(p.health, 750); assert.strictEqual(W.npcs[0].enemy, "SpiderWoodlouse"); assert.strictEqual(W.bag.money(p), 0); assert.strictEqual(W.state(p).hunt.phase, "fight");
  W.fire("npcDied", 999); assert.strictEqual(W.bag.money(p), 0);
  W.npcs[0].alive = false; W.fire("npcDied", 50); W.fire("npcDied", 50); W.wait(1); assert.strictEqual(W.bag.money(p), 60); assert.ok(!W.npcs[0].gone);
});
test("มิมิค: ผู้เล่นล้ม / หมดเวลา = ล้มเหลว ลบมอน · เสกมอนไม่ได้ = ได้ของเลย", () => {
  for (const how of [(W, p) => W.fire("playerDied", p), (W) => W.wait(301)]) { const W = makeWorld({ trapPct: 100 }), p = W.player(1, "a", "Harry"); W.open(p); reach(W, p); W.cast(p, "Incendio"); how(W, p); assert.strictEqual(W.state(p).hunt, null); assert.ok(W.npcs[0].gone); assert.strictEqual(W.bag.money(p), 0); }
  const W = makeWorld({ trapPct: 100 }, { npc: false }), p = W.player(1, "a", "Harry"); W.open(p); reach(W, p); W.cast(p, "Incendio"); assert.strictEqual(W.bag.money(p), 60);
});
test("คำสาป: ลดเลือดคนเปิดและคนใกล้ ไม่ฆ่า · ยาแก้พิษหยุด · หมดเวลาหายเอง", () => {
  const W = makeWorld({ trapPct: 100 }), p = W.player(1, "a", "Harry"), q = W.player(2, "b", "Ron", SPOT.x + 200), far = W.player(3, "c", "Draco", SPOT.x + 3000);
  W.open(p); reach(W, p); W.rand.v = 0.6; W.cast(p, "Incendio"); assert.ok(W.bag.money(p) > 0, "loot still given");
  W.wait(6.5); assert.strictEqual(p.health, 940); assert.strictEqual(q.health, 940); assert.strictEqual(far.health, 1000);
  assert.strictEqual(W.api.cure(p), true); assert.strictEqual(W.api.cure(p), false); W.wait(6); assert.strictEqual(p.health, 940);
  q.health = 10; W.wait(6); assert.strictEqual(q.health, 1); W.wait(30); assert.strictEqual(W.api.isPoisoned(q), false); assert.strictEqual(q.last("pktr:poison").sec, 0);
});
test("กระเป๋าเต็ม (หีบธรรมดา): ของตกพื้น คนอื่นเก็บไม่ได้ เจ้าของเก็บได้เมื่อมีที่ว่าง", () => {
  const W = makeWorld({ grades: { common: { items: [{ id: "gem", n: 1, chance: 100 }] } } }), p = W.player(1, "a", "Harry"), q = W.player(2, "b", "Ron", SPOT.x - 300);
  W.open(p); reach(W, p); W.bag.full = true; W.cast(p, "Incendio"); assert.strictEqual(W.pouch().length, 1); W.wait(1);
  assert.strictEqual(p.last("pktr:drops").list.length, 1); assert.strictEqual(q.last("pktr:drops"), undefined);
  W.pick(p); assert.strictEqual(W.pouch().length, 1); W.bag.full = false; W.pick(q); assert.strictEqual(W.bag.count(q, "gem"), 0);
  W.pick(p); assert.strictEqual(W.bag.count(p, "gem"), 1); assert.strictEqual(W.bag.money(p), 60, "money not paid twice"); assert.strictEqual(W.pouch().length, 0);
});
test("หีบหายาก: แจ้งคนใกล้ ไม่แจ้งคนไกล · ยังไม่ได้เงินจนถึงเขตปลอดภัย · เขตที่อยู่ติดหีบไม่นับ", () => {
  const W = makeWorld(), p = W.player(1, "a", "Harry", SPOT.x - 300), near = W.player(2, "b", "Ron", SPOT.x + 10000), far = W.player(3, "c", "Draco", SPOT.x + 20000);
  W.game.min = NIGHT; W.open(p, "tmap_rare"); W.wait(1); W.cast(p, "Incendio");
  assert.ok(/Epic/.test(near.toast())); assert.strictEqual(far.toast(), ""); assert.strictEqual(W.bag.money(p), 0); assert.ok(p.props.pktr_bundle);
  p.region = "HM_Main"; W.wait(2); assert.strictEqual(W.bag.money(p), 0, "too close to chest");
  p.region = ""; p.at.x -= 9900; W.wait(3); p.at.x -= 900; W.wait(2); assert.strictEqual(W.bag.money(p), 0);
  p.region = "HM_Main"; W.wait(1.25); assert.strictEqual(W.bag.money(p), 700); assert.strictEqual(W.state(p).carry, null); assert.ok(!p.props.pktr_bundle);
});
test("เข้าปราสาท (คนละพื้นที่) และเขตที่แอดมินเพิ่ม = ส่งของได้ · กระเป๋าเต็มรอไว้ เงินไม่เบิ้ล", () => {
  let { W, p } = carrying({ grades: { epic: { items: [{ id: "gem", n: 1, chance: 100 }] } } });
  W.bag.full = true; p.area = "Hogwarts"; p.region = "HOG_GreatHall"; W.wait(3); assert.ok(W.state(p).carry); assert.strictEqual(W.bag.money(p), 700);
  W.bag.full = false; W.wait(1); assert.strictEqual(W.state(p).carry, null); assert.strictEqual(W.bag.money(p), 700); assert.strictEqual(W.bag.count(p, "gem"), 1);
  ({ W, p } = carrying({ zones: [{ id: "z1", name: "Camp", x: SPOT.x - 15000, y: 0, z: 0, r: 60 }] }));
  p.at.x -= 9000; W.wait(4); p.at.x -= 5000; W.wait(4); assert.strictEqual(W.state(p).carry, null);
});
test("ล้ม / ออกเกม / วาร์ป = ห่อตกพื้น · คนอื่นเก็บแล้วหิ้วต่อ · ของในกระเป๋าไม่หาย", () => {
  for (const how of ["die", "leave", "warp"]) {
    const { W, p } = carrying(), q = W.player(2, "b", "Ron", SPOT.x - 300); W.wait(1); W.bag.give(p, "gem", 3);
    if (how === "die") W.fire("playerDied", p); if (how === "leave") { W.fire("playerDisconnect", p); W.players.shift(); W.fire("playerDisconnected", p); } if (how === "warp") { p.at.x -= 50000; W.wait(1); }
    assert.strictEqual(W.api.isCarrying(p), false, how); assert.strictEqual(W.pouch().length, 1, how); assert.strictEqual(W.pouch()[0].x, SPOT.x - 300); assert.strictEqual(W.bag.count(p, "gem"), 3);
    W.wait(1); assert.strictEqual(q.last("pktr:drops").list.length, 1); q.dead = true; W.pick(q); assert.strictEqual(W.api.isCarrying(q), false); q.dead = false; W.pick(q); assert.strictEqual(W.api.isCarrying(q), true); assert.strictEqual(W.pouch().length, 0);
  }
});
test("ห่อบนพื้นหายเองใน 10 นาที · หยุดระบบเก็บกวาดหมด", () => {
  const { W, p } = carrying(); W.fire("playerDied", p); p.dead = true; W.wait(601); assert.strictEqual(W.pouch().length, 0);
  p.dead = false; W.open(p); W.wait(1); W.stop(); assert.deepStrictEqual(Object.keys(W.objects), []); assert.deepStrictEqual(Object.keys(W.lights), []); assert.strictEqual(W.bag.menus.Portkey_Treasure, undefined); assert.strictEqual(W.apis["sixski-admin"].gone, "treasure");
});
test("แอดมิน: สิทธิ์ · จุด · รางวัล · ตั้งค่า · บันทึกลงไฟล์", () => {
  const W = makeWorld(), p = W.player(1, "a", "Harry", 500); assert.ok(W.admin(p, "spotAdd").error); W.perms.a = true;
  assert.strictEqual(W.admin(p, "constructor"), null);
  W.admin(p, "spotAdd", {}); W.admin(p, "spotEdit", { id: "t2", clue: "<b>hi</b>", kind: "float", type: "rare", on: false });
  for (const a of ["sell", "price"]) assert.strictEqual(W.admin(p, a, { shop: "shop1", type: "normal", on: true, price: 1 }), null, "v1.10.0 ราคาและร้านอยู่ที่หน้าร้านค้า");
  W.admin(p, "grade", { grade: "common", min: 500 }); W.admin(p, "itemSet", { grade: "epic", id: "gem", n: 3, chance: 50 }); W.admin(p, "settings", { trapPct: 999, from: 20, scramble_rare: 50, mob_epic: "Wolf" });
  const s = JSON.parse(JSON.stringify(W.apis["sixski-admin"].page.state(p))); assert.strictEqual(s.spots.length, 2); assert.ok(!("shops" in s) && !("prices" in s));
  W.stop(); const c = JSON.parse(fs.readFileSync(path.join(W.dir, "config.json"), "utf8"));
  assert.deepStrictEqual([c.spots[1].x, c.spots[1].kind, c.spots[1].type, c.spots[1].on, /[<>]/.test(c.spots[1].clue)], [500, "float", "rare", false, false]);
  assert.deepStrictEqual([c.grades.common.min, c.grades.common.max, c.trapPct, c.curfew.from, c.scramble.rare, c.mobs.epic, c.grades.epic.items[0].n], [500, 500, 100, 20, 50, "Wolf", 3]);
});
test("แอดมิน: ลองจุดตอนกลางวันได้ บังคับกับดัก · ลองหีบหายเอง", () => {
  const W = makeWorld({ spots: [{ ...SPOT, type: "rare" }] }), p = W.player(1, "a", "Harry"); W.perms.a = true;
  W.admin(p, "spotTest", { id: "t1", trap: "mimic" }); W.wait(2); assert.ok(W.state(p).hunt, "not failed by daylight"); reach(W, p); W.cast(p, "Incendio"); assert.strictEqual(W.state(p).hunt.phase, "fight");
  const n = W.chest().length; W.admin(p, "lid", { grade: "epic" }); W.admin(p, "lid", { z: 5 }); assert.strictEqual(W.chest().length, n + 2); W.wait(25); assert.strictEqual(W.chest().length, n);
});
test("/treasurecheck อังกฤษล้วน บอกชื่อคาถาที่เห็น 60 วิ · ร่ายรัวถูกจำกัด", () => {
  const W = makeWorld(), p = W.player(1, "a", "Harry"); W.client(p, "pktr:report", { key: true }); assert.strictEqual(p.chat.length, 0); W.chat(p, "treasurecheck"); W.cast(p, "Spell_Lumos"); W.client(p, "pktr:report", { key: true, clip: true, screen: true, ground: false, line: { all: 41, seen: 38, dim: 2, page: true, route: "game" } });
  const all = p.chat.join("\n"); assert.ok(!/[\u0E00-\u0E7F]/.test(all)); assert.ok(/v1\.13\.1/.test(all) && /V key lock OK - book anim OK - footprints OK - ground scan FAIL/.test(all) && /38 of 41 on screen, 2 behind walls - route GAME PATH .* - screen page OK/.test(all) && /12:00/.test(all) && /Spell seen: Spell_Lumos/.test(all));
  W.wait(61); const n = p.chat.length; W.cast(p, "Lumos"); assert.strictEqual(p.chat.length, n);
  assert.deepStrictEqual(W.errors, []);
});
test("config เสีย: เก็บสำเนา .bad ไว้ก่อนเขียนทับ · กระเป๋า restart ลงทะเบียนใหม่", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pktr-")); fs.writeFileSync(path.join(dir, "config.json"), "{broken");
  const W = makeWorld({}, { dir }); W.stop(); assert.strictEqual(fs.readFileSync(path.join(dir, "config.json.bad"), "utf8"), "{broken");
  const V = makeWorld(); delete V.bag.menus.Portkey_Treasure; V.fire("resourceStart", "Portkey_Bag"); V.wait(1); assert.ok(V.bag.menus.Portkey_Treasure);
});

test("สีรอยเท้า: ส่งไปกับเข็มทิศ · แอดมินเปลี่ยนได้ · ค่ามั่วไม่รับ · config เก่ายังเปิดได้", () => {
  const W = makeWorld({ trailFx: "/Game/VFX/X/NS_A.NS_A", stepColor: "red" }), p = W.player(1, "a", "Harry"); W.perms.a = true; W.open(p); assert.strictEqual(p.last("pktr:compass").c, "#ffcd6e");
  W.admin(p, "settings", { stepColor: "#7FD4FF" }); W.admin(p, "settings", { stepColor: "#12" }); W.chat(p, "treasurecheck"); assert.strictEqual(p.last("pktr:watch").c, "#7fd4ff"); assert.ok(/footprints #7fd4ff, 6s/.test(p.chat.join("\n")));
  W.stop(); const C = JSON.parse(fs.readFileSync(path.join(W.dir, "config.json"), "utf8")); assert.strictEqual(C.stepColor, "#7fd4ff"); assert.ok(!("trailFx" in C)); assert.deepStrictEqual(W.errors, []);
});
test("กด F เปิดหีบ: ตั้งต้นเป็น F · หีบอยู่บนพื้น ไม่ต้องมีคาถา · ไกลไม่เปิด · ร่ายคาถาไม่มีผล · กดซ้ำไม่ได้ของซ้ำ", () => {
  const W = makeWorld({ openWith: undefined, spots: [{ ...SPOT, kind: "float" }] }, { apis: { Portkey_Skills: { has: () => false } } }), p = W.player(1, "a", "Harry");
  W.open(p); assert.strictEqual(W.bag.count(p, "tmap_normal"), 0); p.at.x = SPOT.x - 1000; W.wait(1); assert.strictEqual(W.chest()[0].z, SPOT.z - 95); assert.strictEqual(W.state(p).hunt.hint, "");
  W.client(p, "pktr:open"); assert.ok(W.state(p).hunt, "too far"); assert.ok(!p.last("pktr:nav").f);
  reach(W, p); assert.deepStrictEqual(p.last("pktr:nav").f, { x: SPOT.x, y: SPOT.y, z: SPOT.z - 95 }); const t = p.toast(); W.cast(p, "Incendio"); assert.ok(W.state(p).hunt); assert.strictEqual(p.toast(), t);
  W.client(p, "pktr:open"); assert.ok(!W.state(p).hunt); const m = W.bag.money(p); assert.ok(m >= 60); W.client(p, "pktr:open"); assert.strictEqual(W.bag.money(p), m); assert.deepStrictEqual(W.errors, []);
});
test("กด F: เจอมิมิคเหมือนเดิม · โหมดคาถากด F ไม่ได้ · เมนูสลับได้", () => {
  const W = makeWorld({ openWith: "f", trapPct: 100 }), p = W.player(1, "a", "Harry"); W.open(p); reach(W, p); W.client(p, "pktr:open"); assert.strictEqual(W.state(p).hunt.phase, "fight"); W.client(p, "pktr:open"); assert.strictEqual(W.state(p).hunt.phase, "fight");
  const V = makeWorld(), q = V.player(1, "a", "Harry"); V.perms.a = true; V.open(q); reach(V, q); V.client(q, "pktr:open"); assert.ok(V.state(q).hunt);
  V.admin(q, "settings", { openWith: "zzz" }); assert.strictEqual(V.apis["sixski-admin"].page.state(q).openWith, "spell"); V.admin(q, "settings", { openWith: "f" }); assert.strictEqual(V.apis["sixski-admin"].page.state(q).openWith, "f");
  V.cast(q, "Incendio"); assert.ok(!V.state(q).hunt, "old hunt still opens by spell");
});


tests.push(["v1.13.1 หน้าแอดมินและไอเท็มลงทะเบียนครั้งเดียว แม้ Exports.get ให้ตัวใหม่ทุกครั้ง · sixski-admin เปิดใหม่ = ลงใหม่", () => {
  let n = 0; const w = makeWorld(), real = w.apis["sixski-admin"]; real.registerPage = () => { n++; };
  Object.defineProperty(w.apis, "sixski-admin", { get: () => (w.off ? null : { ...real }) }); w.fire("resourceStart", "sixski-admin"); w.wait(1); assert.strictEqual(n, 1);
  for (let i = 0; i < 5; i++) w.link(); assert.strictEqual(n, 1); w.off = true; w.link(); w.off = false; w.link(); assert.strictEqual(n, 2); w.fire("resourceStart", "sixski-admin"); w.wait(1); assert.strictEqual(n, 3); 
}]);
test("v1.13.0 📍 จุดเล่นเสียง: ลงทะเบียน 7 จุดกับ Portkey_Effects · ส่งเสียงที่เลือกให้ผู้เล่น · เข้าเกมใหม่ได้ด้วย", () => {
  const regs = [], fx = { soundSlots: (res, list) => { regs.push([res, list]); return { near: "wwise:diffindo_cast", coins: "/Portkey_Effects/ui/sounds/pop.mp3" }; } };
  const W = makeWorld({}, { apis: { Portkey_Effects: fx } }), p = W.player(1, "a", "Harry");
  W.wait(2);
  assert.strictEqual(regs[0][0], "Portkey_Treasure");
  assert.strictEqual(regs[0][1].map((x) => x.k).join(), "near,alarm,wrong,bite,coins,tick,tock");
  assert.ok(regs[0][1].every((x) => /^\/Portkey_Treasure\/ui\/sounds\/\w+\.mp3$/.test(x.def) && x.name));
  assert.deepStrictEqual(p.last("pktr:snds"), { near: "wwise:diffindo_cast", coins: "/Portkey_Effects/ui/sounds/pop.mp3" });
  p.sent.length = 0; W.client(p, "pktr:hello");
  assert.deepStrictEqual(p.last("pktr:snds"), { near: "wwise:diffindo_cast", coins: "/Portkey_Effects/ui/sounds/pop.mp3" });
});
let bad = 0;
console.log("Portkey_Treasure server");
for (const [name, fn] of tests) { try { fn(); console.log(`  ✓ ${name}`); } catch (e) { bad++; console.log(`  ✗ ${name}\n    ${String(e.stack).split("\n").slice(0, 14).join("\n    ")}`); } }
console.log(`\n${tests.length - bad}/${tests.length} passed`);
process.exit(bad ? 1 : 0);
