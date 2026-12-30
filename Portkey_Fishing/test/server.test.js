// เทสจำลองเซิร์ฟ ArcaneMP สำหรับ Portkey_Fishing/server/main.js
// รัน: node Portkey_Fishing/test/server.test.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");

// กระเป๋าจำลอง (หน้าตาเหมือน Portkey_Bag v1.4.1 api)
function makeBag(opts = {}) {
  const accts = {}, catalog = {}, menus = {}, cats = [];
  const acct = (p) => (accts[p.accountId] = accts[p.accountId] || { money: 0, items: {} });
  return {
    version: "1.4.1", accts, catalog, menus, cats,
    currency: () => "Sickles",
    ensureCategory: (c) => { if (!cats.some((x) => x.id === c.id)) cats.push(c); return true; },
    registerItem: (id, def) => { catalog[id] = def; return true; },
    retireItems: (map) => { let items = 0, moved = 0; for (const [a, b] of Object.entries(map)) { if (catalog[a]) { delete catalog[a]; items++; } for (const x of Object.values(accts)) if (x.items[a]) { x.items[b] = (x.items[b] || 0) + x.items[a]; moved += x.items[a]; delete x.items[a]; } } return { items, moved }; },
    registerItemMenu: (id, m) => { menus[id] = m; },
    unregisterItemMenu: (id) => { delete menus[id]; },
    count: (p, id) => acct(p).items[id] || 0,
    give: (p, id, n = 1) => {
      if (!catalog[id]) return { ok: false, msg: "no item" };
      const a = acct(p);
      if (opts.full && id.startsWith("fish_")) return { ok: false, msg: "bag full" };
      a.items[id] = (a.items[id] || 0) + n; return { ok: true };
    },
    take: (p, id, n = 1) => { const a = acct(p); if ((a.items[id] || 0) < n) return false; a.items[id] -= n; if (!a.items[id]) delete a.items[id]; return true; },
    addMoney: (p, n) => { const a = acct(p); if (a.money + n < 0) return { ok: false, msg: "not enough" }; a.money += n; return { ok: true, balance: a.money }; },
    money: (p) => acct(p).money,
    items: () => Object.entries(catalog).map(([id, d]) => ({ id, label: d.label, icon: d.icon, image: d.image, category: d.category || "other" })),
    categories: () => cats.slice(),
  };
}

function makeWorld(dataDir, opts = {}) {
  const handlers = {}, clientHandlers = {}, exportsReg = {}, intervals = [], timeouts = [], errors = [], logs = [];
  const players = [];
  const clock = { t: 1000000 };
  const M = Object.create(Math); M.random = () => (opts.rand ? opts.rand() : 0.5);
  const D = { now: () => clock.t };
  const perms = opts.perms || {};
  const apis = { ...(opts.apis || {}) };
  if (opts.bag !== false) apis.Portkey_Bag = opts.bagApi || makeBag(opts.bagOpts);
  if (opts.host !== false) apis["sixski-admin"] = { can: (p, perm) => !!(perms[p.accountId] || []).includes(perm), registerPerms: (...a) => { apis["sixski-admin"].perms = a; return 1; }, log: () => {},
    registerPage: (def) => { apis["sixski-admin"].page = def; return true; }, unregisterPage: (id) => { apis["sixski-admin"].unreg = id; return true; }, refreshPage: () => {} };
  const ctx = {
    require, process, JSON, Math: M, Number, String, Object, Array, Date: D, Map, Set, Error,
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => errors.push(a.join(" ")), error: (...a) => errors.push(a.join(" ")) },
    setInterval: (fn) => { intervals.push(fn); return intervals.length; },
    clearInterval: () => {},
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; },
    clearTimeout: () => {},
    Events: {
      on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); },
      onClient: (n, fn) => { clientHandlers[n] = fn; },
    },
    Exports: {
      register: (name, api) => { exportsReg[name] = api; },
      get: (res) => apis[res] || null,
    },
    PlayerManager: { getAll: () => players.slice() },
  };
  ctx.globalThis = ctx;
  ctx.__intervals = intervals;
  if (opts.worldObject) ctx.WorldObject = opts.worldObject;
  if (opts.character) ctx.Character = opts.character;
  if (opts.fx) ctx.Fx = opts.fx;
  ctx.__PKFISH_DATA_DIR = dataDir;
  if (!opts.noResDir) ctx.__dirname = path.join(__dirname, "..", "server");
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "server/main.js" });
  return {
    ctx, handlers, clientHandlers, exportsReg, errors, logs, players, apis, clock,
    bag: () => apis.Portkey_Bag,
    api: () => exportsReg.api,
    tick: () => intervals[0](),
    wait: (sec) => { clock.t += sec * 1000; intervals[0](); },
    flush: () => { while (timeouts.length) timeouts.shift()(); },
    timeouts,
    // ผู้เล่นเทสมีแมลงปีกลูกไม้ (เหยื่อพื้นฐาน ไม่มีโบนัส) 50 ชิ้น ยกเว้น opts.noBait
    addPlayer(p) { players.push(p); const B = apis.Portkey_Bag; if (!opts.noBait && B && B.catalog.bait_lacewing) B.give(p, "bait_lacewing", 50); return p; },
    client: (ev, p, data) => clientHandlers[ev](p, JSON.stringify(data || {})),
    // ร่ายเวท · ถ้าเกี่ยวเบ็ดติดแล้วเข้ามินิเกม: ชนะให้เองหลังเล่น 5 วิ (ยกเว้น opts.autoWin === false)
    cast: (p, spell = "BasicCast") => {
      const before = p.emitted.filter((e) => e[0] === "pkfish:fight").length;
      clock.t += 1000; clientHandlers["pkfish:cast"](p, JSON.stringify({ spell }));
      if (opts.autoWin !== false && p.emitted.filter((e) => e[0] === "pkfish:fight").length > before) { clock.t += 5000; clientHandlers["pkfish:fightEnd"](p, JSON.stringify({ win: true })); }
    },
    fightEnd: (p, win) => clientHandlers["pkfish:fightEnd"](p, JSON.stringify({ win })),
    page: () => apis["sixski-admin"].page,
    admin: (p, type, data) => apis["sixski-admin"].page.act(p, type, data || {}),
    page: () => apis["sixski-admin"].page,
    command: (p, line) => { const [cmd, ...args] = line.split(" "); (handlers.chatCommand || []).forEach((h) => h(p, `/${line}`, cmd, args)); },
    stop: () => (handlers.resourceStop || []).forEach((h) => h("Portkey_Fishing")),
    // v1.11.3 resource อื่นหยุด/เปิดใหม่ (api ตัวใหม่)
    stopRes: (name) => (handlers.resourceStop || []).forEach((h) => h(name)),
    startRes: (name, api) => { if (api) apis[name] = api; (handlers.resourceStart || []).forEach((h) => h(name)); timeouts.splice(0).forEach((f) => f()); },
    apis,
  };
}
function makePlayer(id, accountId, nickname, pos = { x: 0, y: 0, z: 0 }) {
  const p = { id, accountId, nickname, position: { ...pos }, emitted: [], chat: [] };
  p.emit = (ev, data) => p.emitted.push([ev, JSON.parse(data)]);
  p.sendChat = (t) => p.chat.push(t);
  p.last = (ev) => { for (let i = p.emitted.length - 1; i >= 0; i--) if (p.emitted[i][0] === ev) return p.emitted[i][1]; return undefined; };
  p.toasts = () => p.emitted.filter((e) => e[0] === "pkfish:notify").map((e) => e[1].msg);
  return p;
}
const SPOT = { id: "s1", name: "Lake", x: 0, y: 0, z: 0 };
// เทสเดิม (ก่อน 1.5.0) เขียนไว้กับเวลาแบบเก่า: ตั้งเวลาเก่าไว้เหมือนแอดมินตั้งเอง (v: 2 = ไม่แปลงเป็นค่าใหม่) · เทสของ 1.5.0 ใช้ withSpotNew
const LEGACY = {
  timing: { waitMin: 5, waitMax: 15, quickWaitMin: 2, quickWaitMax: 6 },
  minigame: { secs: 15, start: 0.3, quickSecs: 8, common: { gain: 0.3, loss: 0.2 }, rare: { gain: 0.24, loss: 0.24 }, legend: { gain: 0.2, loss: 0.28 } },
  leap: { ms: 1200, heightCm: 250, hang: 0, roll: 0, stepMs: 100 },
  hand: { on: false },
};
function withSpot(dir, extra = {}) {
  const c = { v: 2, lockLegs: false, spots: [SPOT], ...extra };
  for (const k of Object.keys(LEGACY)) {
    c[k] = { ...LEGACY[k], ...(extra[k] || {}) };
    if (k === "minigame") for (const t of ["common", "rare", "legend"]) c[k][t] = { ...LEGACY[k][t], ...((extra[k] || {})[t] || {}) };
  }
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify(c));
  return dir;
}
function withSpotNew(dir, extra = {}) {
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ spots: [SPOT], ...extra }));
  return dir;
}

const fishOnly = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => k.startsWith("fish_")));
const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "pkfish-"));

test("starts, registers api + fish items + right-click menu + perms, logs ready", () => {
  const w = makeWorld(tmp());
  assert.ok(w.api(), "api registered");
  assert.ok(w.logs.some((l) => l.includes("v1.17.0 ready")));
  const b = w.bag();
  assert.deepStrictEqual(b.cats.map((c) => c.id), ["fishing", "fishbait"]);
  assert.strictEqual(Object.keys(b.catalog).length, 9 + 5, "9 fish + 5 baits");
  assert.strictEqual(b.catalog.bait_murtlap.category, "fishbait");
  assert.strictEqual(b.catalog.bait_murtlap.image, "fw://resources/Portkey_Fishing/ui/img/bait_murtlap.webp");
  assert.strictEqual(b.catalog.fish_carp.category, "fishing");
  assert.ok(!Object.keys(b.catalog).some((id) => /_(frozen|grilled|burnt)$/.test(id)), "no old forms");
  assert.ok(b.menus.Portkey_Fishing, "menu registered");
  assert.strictEqual(w.apis["sixski-admin"].perms[0], "Portkey_Fishing");
  assert.deepStrictEqual(w.errors, []);
});

test("writes default config file for admins to edit", () => {
  const dir = tmp();
  const w = makeWorld(dir);
  w.flush();
  const c = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
  assert.strictEqual(c.fish.length, 9);
  assert.deepStrictEqual(c.spots, []);
});

test("bad config file is kept and defaults are used", () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "config.json"), "{ broken");
  const w = makeWorld(dir);
  assert.ok(w.errors.some((e) => e.includes("read config.json failed")));
  assert.strictEqual(w.api().spots().length, 0);
});

test("full catch: cast -> wait -> bite -> cast = fish in bag + stats by character", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p);
  assert.strictEqual(p.last("pkfish:phase").phase, "wait");
  w.wait(4); // rand 0.5 -> 10s wait, 1s already passed in cast
  assert.strictEqual(p.last("pkfish:phase").phase, "wait");
  w.wait(6);
  assert.strictEqual(p.last("pkfish:phase").phase, "bite");
  w.cast(p);
  const c = p.last("pkfish:caught");
  assert.ok(/^fw:\/\/resources\/Portkey_Fishing\/ui\/img\/fish_[a-z]+\.webp$/.test(c.image), c.image);
  assert.ok(c, "caught event");
  assert.strictEqual(c.tier, "common"); // 0.5 * 100 = 50 < 80
  assert.ok(c.anim.includes("AccioFish"));
  assert.strictEqual(c.first, true);
  const items = fishOnly(w.bag().accts.acc1.items);
  assert.strictEqual(Object.values(items).reduce((a, b) => a + b, 0), 1);
  assert.strictEqual(w.bag().count(p, "bait_lacewing"), 49, "one bait used");
  assert.strictEqual(w.api().statsOf(p).caught, 1);
  assert.strictEqual(p.last("pkfish:phase").phase, "idle");
});

test("casting before the bite scares the fish", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p);
  w.cast(p);
  assert.ok(p.toasts().some((m) => m.includes("ตกใจ")));
  assert.strictEqual(p.last("pkfish:phase").phase, "idle");
  assert.strictEqual(p.last("pkfish:caught"), undefined);
});

test("too slow after bite = fish escapes", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p);
  w.wait(10);
  assert.strictEqual(p.last("pkfish:phase").phase, "bite");
  assert.strictEqual(p.last("pkfish:phase").secs, 3);
  w.wait(3.5);
  assert.strictEqual(p.last("pkfish:phase").phase, "idle");
  assert.ok(p.toasts().some((m) => m.includes("ช้าไป")));
});

test("casting away from any spot does nothing (normal combat is untouched)", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry", { x: 5000, y: 0, z: 0 }));
  w.cast(p);
  assert.strictEqual(p.emitted.length, 0);
});

test("walking away cancels fishing", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p);
  p.position.x = 3000;
  w.wait(1);
  assert.strictEqual(p.last("pkfish:phase").phase, "idle");
  assert.ok(p.toasts().some((m) => m.includes("เดินออก")));
});

test("same spell echoed twice by the game counts once", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p);
  w.clientHandlers["pkfish:cast"](p, JSON.stringify({ spell: "BasicCast" })); // same instant
  assert.strictEqual(p.last("pkfish:phase").phase, "wait");
  assert.ok(!p.toasts().some((m) => m.includes("ตกใจ")));
});

test("Levioso = quick cast, short wait, only common fish", () => {
  let r = 0.99;
  const w = makeWorld(withSpot(tmp()), { rand: () => r });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p, "Spell_Levioso");
  assert.strictEqual(p.last("pkfish:phase").quick, true);
  w.wait(6); // 2 + 0.99*4 = 5.96s
  assert.strictEqual(p.last("pkfish:phase").phase, "bite");
  w.cast(p);
  assert.strictEqual(p.last("pkfish:caught").tier, "common");
});

test("Revelio boosts rare/legend chance for 30s", () => {
  let r = 0.85; // 85 of 100 = rare normally
  const w = makeWorld(withSpot(tmp()), { rand: () => r });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p, "Revelio");
  assert.strictEqual(p.last("pkfish:revelio").secs, 30);
  r = 0.5; w.cast(p); w.wait(10); r = 0.8;
  // revelio: common 80, rare 36, legend 6 = 122 -> 0.8*122 = 97.6 -> rare
  w.cast(p);
  assert.strictEqual(p.last("pkfish:caught").tier, "rare");
  const other = w.addPlayer(makePlayer(2, "acc2", "Ron"));
  r = 0.5; w.cast(p); w.wait(10); r = 0.99;
  w.cast(p); // 0.99*122 = 120.8 -> legend
  assert.strictEqual(p.last("pkfish:caught").tier, "legend");
  assert.ok(other.toasts().some((m) => m.includes("Harry")), "others hear about legend catch");
});

test("v1.17.0 Glacius / Incendio do nothing to a caught fish: they are a normal cast", () => {
  for (const spell of ["Glacius", "Incendio"]) {
    const w = makeWorld(withSpot(tmp()));
    const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
    w.cast(p); w.wait(10); w.cast(p);
    const before = JSON.stringify(fishOnly(w.bag().accts.acc1.items));
    w.cast(p, spell);
    assert.strictEqual(JSON.stringify(fishOnly(w.bag().accts.acc1.items)), before);
    assert.strictEqual(p.last("pkfish:phase").phase, "wait");
  }
});

test("v1.17.0 frozen / grilled / burnt fish: every old item is retired to the raw fish of the same kind, pictures are gone", () => {
  const w = makeWorld(withSpot(tmp()));
  const map = require("vm").runInContext('(() => { const m = {}; for (const f of config.fish) for (const s of OLD_FORMS) m[itemIdOf(f.id) + s] = itemIdOf(f.id); return JSON.stringify(m); })()', w.ctx);
  const m = JSON.parse(map); assert.strictEqual(Object.keys(m).length, 27); assert.strictEqual(m.fish_carp_grilled, "fish_carp"); assert.strictEqual(m.fish_pike_burnt, "fish_pike");
  assert.ok(!fs.readdirSync(path.join(__dirname, "..", "ui", "img")).some((f) => /_(frozen|grilled|burnt)\./.test(f)), "no old pictures");
});

test("v1.17.0 moonfish only bites 18:00-06:00 game time; by day the catch is a rare fish", () => {
  let min = 720;
  const w = makeWorld(withSpot(tmp()), { rand: () => 0 });
  w.apis["sixski-admin"].gameMinutes = () => min;
  const roll = () => require("vm").runInContext('rollFish("legend").id', w.ctx);
  for (const [m, night] of [[720, false], [359, true], [360, false], [1079, false], [1080, true], [0, true]]) {
    min = m; const id = roll();
    assert.strictEqual(id === "moonfish", night, `${m} -> ${id}`);
    if (!night) assert.strictEqual(require("vm").runInContext('rollFish("legend").tier', w.ctx), "rare");
  }
  min = null; assert.strictEqual(roll(), "moonfish", "no clock = allowed");
});

test("full bag: fish slips away, no stats", () => {
  const w = makeWorld(withSpot(tmp()), { bagOpts: { full: true } });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(10); w.cast(p);
  assert.ok(p.toasts().some((m) => m.includes("กระเป๋าเต็ม")));
  assert.strictEqual(w.api().statsOf(p).caught, 0);
});

test("no bag resource: fishing still safe, /fishcheck says FAIL", () => {
  const w = makeWorld(withSpot(tmp()), { bag: false });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(10); w.cast(p);
  assert.ok(p.toasts().some((m) => m.includes("ระบบกระเป๋าไม่ทำงาน")));
  w.command(p, "fishcheck");
  assert.ok(p.chat.some((l) => l.includes("Bag (Portkey_Bag): FAIL")));
});

test("bag that starts later is picked up by the tick", () => {
  const w = makeWorld(withSpot(tmp()), { bag: false });
  w.apis.Portkey_Bag = makeBag();
  w.tick();
  assert.strictEqual(Object.keys(w.bag().catalog).length, 14);
});

test("fish sell only at the shop: no right-click sell, /fishsell points to the shop", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  const b = w.bag();
  b.give(p, "fish_carp", 3);
  const m = b.menus.Portkey_Fishing;
  assert.strictEqual(m.list(p, "other_thing").length, 0);
  assert.strictEqual(m.list(p, "fish_carp").length, 0, "no sell in bag");
  w.command(p, "fishsell");
  assert.strictEqual(b.count(p, "fish_carp"), 3);
  assert.ok(p.chat.some((l) => l.includes("No fish buyer shop yet")));
  assert.ok(b.catalog.fish_carp.desc.includes("ร้านรับซื้อปลา"));
});

test("/fishbag lists fish in English (game chat has no Thai font)", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.bag().give(p, "fish_salmon", 2);
  w.command(p, "fishbag");
  assert.ok(p.chat.some((l) => l.includes("Salmon [Rare] x2 = 56")));
  for (const l of p.chat) assert.ok(!/[\u0E00-\u0E7F]/.test(l), `no Thai in chat: ${l}`);
});

test("/fishspot needs permission; admin adds/removes spots and clients get the list", () => {
  const dir = tmp();
  const w = makeWorld(dir, { perms: { admin: ["Portkey_Fishing.fishAdmin"] } });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry", { x: 100, y: 200, z: 300 }));
  const a = w.addPlayer(makePlayer(2, "admin", "Dumbledore", { x: 100, y: 200, z: 300 }));
  w.command(p, "fishspot");
  assert.ok(p.chat.some((l) => l.includes("No permission")));
  w.command(a, "fishspot 12");
  assert.strictEqual(w.api().spots().length, 1);
  assert.strictEqual(w.api().spots()[0].r, 12);
  assert.strictEqual(p.last("pkfish:spots").list[0].r, 1200);
  w.command(a, "fishspot");
  assert.strictEqual(w.api().spots().map((s) => s.id).join(","), "s1,s2");
  w.flush();
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8")).spots.length, 2);
  w.command(a, "fishspots");
  assert.ok(a.chat.some((l) => l.includes("Spot 1")));
  w.command(a, "fishspotdel");
  w.command(a, "fishspotdel");
  w.command(a, "fishspotdel");
  assert.strictEqual(w.api().spots().length, 0);
  assert.ok(a.chat.some((l) => l.includes("No fishing spot within 20m")));
  w.command(a, "fishspot");
  assert.strictEqual(w.api().spots()[0].id, "s1", "id reused after delete without clash");
});

test("fish items get their pictures and the catch screen gets the picture", () => {
  const w = makeWorld(withSpot(tmp()));
  const b = w.bag();
  for (const [id, def] of Object.entries(b.catalog)) {
    assert.strictEqual(def.image, `fw://resources/Portkey_Fishing/ui/img/${id}.webp`, id);
    assert.ok(fs.existsSync(path.join(__dirname, "..", "ui", "img", `${id}.webp`)), id);
  }
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.command(p, "fishcheck");
  assert.ok(p.chat.join("\n").includes("Pictures: 14/14"));
});

test("missing picture file = no image (bag shows the emoji), /fishcheck names it", () => {
  const w = makeWorld(tmp(), { noResDir: true });
  assert.strictEqual(w.bag().catalog.fish_carp.image, "");
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.command(p, "fishcheck");
  assert.ok(/Pictures: 0\/14 - no picture: fish_carp/.test(p.chat.join("\n")));
});

test("/fishcheck reports every part in English, incl. spells seen", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p, "Spell_Revelio");
  w.command(p, "fishcheck");
  const t = p.chat.join("\n");
  assert.ok(t.includes("Portkey_Fishing v1.17.0"));
  assert.ok(t.includes("Bag (Portkey_Bag): OK v1.4.1"));
  assert.ok(t.includes('here: YES "Lake"'));
  assert.ok(t.includes("Revelio 29s") || t.includes("Revelio 30s"));
  assert.ok(t.includes("Spells seen: Spell_Revelio"));
  assert.ok(!/[\u0E00-\u0E7F]/.test(t));
});

test("stats are tied to the character, not the session player id", () => {
  const dir = withSpot(tmp());
  const w = makeWorld(dir);
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(10); w.cast(p);
  w.stop();
  const w2 = makeWorld(dir);
  const again = w2.addPlayer(makePlayer(57, "acc1", "Harry"));
  assert.strictEqual(w2.api().statsOf(again).caught, 1);
  const other = w2.addPlayer(makePlayer(1, "acc9", "Draco"));
  assert.strictEqual(w2.api().statsOf(other).caught, 0);
});

test("disconnect clears the in-progress cast; resourceStop unregisters menu", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p);
  w.handlers.playerDisconnect.forEach((h) => h(p));
  w.players.length = 0;
  w.wait(20);
  w.stop();
  assert.strictEqual(w.bag().menus.Portkey_Fishing, undefined);
});

test("hello sends spots + current phase", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.client("pkfish:hello", p);
  assert.strictEqual(p.last("pkfish:spots").list[0].name, "Lake");
  assert.strictEqual(p.last("pkfish:spots").list[0].r, 800);
  assert.strictEqual(p.last("pkfish:phase").phase, "idle");
});

test("config cleaning: bad fish/spots dropped, timing bounds fixed", () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({
    spots: [SPOT, { x: "a" }], fish: [{ id: "Bad Id!", tier: "common" }, { id: "koi", label: "ปลาคอย", tier: "rare", price: 99 }, { id: "koi", tier: "common" }],
    timing: { waitMin: 9, waitMax: 3, biteWindow: 0 }, minigame: { on: false },
  }));
  const w = makeWorld(dir);
  assert.strictEqual(w.api().spots().length, 1);
  assert.strictEqual(Object.keys(fishOnly(w.bag().catalog)).length, 1, "only koi");
  assert.strictEqual(w.api().priceOf("fish_koi"), 99);
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(8.5);
  assert.strictEqual(p.last("pkfish:phase").phase, "wait");
  w.wait(0.6);
  assert.strictEqual(p.last("pkfish:phase").phase, "bite", "waitMax raised to waitMin (9s)");
  w.cast(p);
  assert.strictEqual(p.last("pkfish:caught").label, "ปลาคอย", "only rare fish exists -> any tier falls back");
});

// ---------------- v1.1.0 มินิเกม + ปลาเด้ง ----------------
function makeWO() {
  const objs = {}, destroyed = [];
  return { objs, destroyed, create: (key, model, o) => { const ob = { key, model, o, moves: [] }; Object.defineProperty(ob, "position", { set: (v) => ob.moves.push(v) }); objs[key] = ob; return ob; }, destroy: (key) => destroyed.push(key) };
}
test("bite + cast opens the minigame with tier settings; no fish until it is won", () => {
  const w = makeWorld(withSpot(tmp()), { autoWin: false });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(10); w.cast(p);
  const f = p.last("pkfish:fight");
  assert.strictEqual(p.last("pkfish:phase").phase, "fight");
  assert.strictEqual(f.tier, "common");
  assert.strictEqual(f.secs, 15);
  assert.strictEqual(f.zone, 0.26);
  assert.strictEqual(f.start, 0.3);
  assert.ok(f.anim.includes("AccioFish"));
  assert.ok(typeof f.label === "string" && f.label.length > 0, "v1.8 target box gets the fish name");
  assert.ok("image" in f && "icon" in f);
  assert.strictEqual(p.last("pkfish:caught"), undefined);
  w.cast(p, "Glacius"); // ร่ายระหว่างมินิเกมไม่มีผล
  assert.strictEqual(p.last("pkfish:phase").phase, "fight");
  w.clock.t += 4000;
  w.fightEnd(p, true);
  assert.ok(p.last("pkfish:caught"));
  assert.strictEqual(w.api().statsOf(p).caught, 1);
});
test("losing the minigame = fish escapes, nothing in bag", () => {
  const w = makeWorld(withSpot(tmp()), { autoWin: false });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(10); w.cast(p);
  w.clock.t += 6000;
  w.fightEnd(p, false);
  assert.strictEqual(p.last("pkfish:phase").phase, "idle");
  assert.ok(p.toasts().some((m) => m.includes("ดิ้นหลุด")));
  assert.strictEqual(Object.keys(fishOnly(w.bag().accts.acc1 ? w.bag().accts.acc1.items : {})).length, 0);
});
test("anti-cheat: a win reported faster than possible is not counted", () => {
  const w = makeWorld(withSpot(tmp()), { autoWin: false });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(10); w.cast(p);
  w.clock.t += 500; // common: (1-0.3)/0.3 = 2.33s needed
  w.fightEnd(p, true);
  assert.strictEqual(w.api().statsOf(p).caught, 0);
  assert.ok(w.errors.some((e) => e.includes("too fast")));
  w.fightEnd(p, true); // ส่งซ้ำหลังจบ = ไม่มีผล
  assert.strictEqual(w.api().statsOf(p).caught, 0);
});
test("fightEnd without a fight is ignored", () => {
  const w = makeWorld(withSpot(tmp()), { autoWin: false });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.fightEnd(p, true);
  assert.strictEqual(p.emitted.length, 0);
});
test("client never answers: minigame times out on the server", () => {
  const w = makeWorld(withSpot(tmp()), { autoWin: false });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(10); w.cast(p);
  w.wait(17);
  assert.strictEqual(p.last("pkfish:phase").phase, "fight");
  w.wait(2);
  assert.strictEqual(p.last("pkfish:phase").phase, "idle");
});
test("Levioso minigame: shorter, slower fish, double pull", () => {
  const w = makeWorld(withSpot(tmp()), { autoWin: false });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p, "Levioso"); w.wait(4); w.cast(p);
  const f = p.last("pkfish:fight");
  assert.strictEqual(f.secs, 8);
  assert.strictEqual(f.gain, 0.6);
  assert.ok(Math.abs(f.speed - 0.21) < 1e-9);
  w.clock.t += 1300; // 0.7/0.6*0.85 = 0.99s
  w.fightEnd(p, true);
  assert.strictEqual(w.api().statsOf(p).caught, 1);
});
test("legend minigame is harder and Revelio shows the fish shadow", () => {
  let r = 0.99;
  const w = makeWorld(withSpot(tmp()), { autoWin: false, rand: () => r });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p, "Revelio"); r = 0.5; w.cast(p); w.wait(10); r = 0.99; w.cast(p);
  const f = p.last("pkfish:fight");
  assert.strictEqual(f.tier, "legend");
  assert.strictEqual(f.zone, 0.15);
  assert.strictEqual(f.dart, 0.25);
  assert.strictEqual(f.revelio, true);
});
test("minigame can be turned off in config (old instant catch)", () => {
  const w = makeWorld(withSpot(tmp(), { minigame: { on: false } }), { autoWin: false });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(10); w.cast(p);
  assert.ok(p.last("pkfish:caught"));
  assert.strictEqual(p.last("pkfish:fight"), undefined);
});
test("catch makes a fish leap out of the water in the world, then it is removed", () => {
  const WO = makeWO();
  const w = makeWorld(withSpot(tmp()), { worldObject: WO });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  p.location = () => ({ x: 0, y: 0, z: 100, yaw: 0, areaId: "Overland" });
  w.cast(p); w.wait(10); w.cast(p);
  const keys = Object.keys(WO.objs);
  assert.strictEqual(keys.length, 1);
  const ob = WO.objs[keys[0]];
  assert.ok(/SM_Troll_Camp_Fish_[ABC]/.test(ob.model));
  assert.strictEqual(ob.o.x, 400); assert.strictEqual(ob.o.z, 40);
  assert.strictEqual(ob.o.collision, false);
  const leapTimer = w.ctx.__intervals[w.ctx.__intervals.length - 1];
  for (let i = 0; i < 12; i++) leapTimer();
  assert.strictEqual(ob.moves.length, 12);
  const top = Math.max(...ob.moves.map((m) => m.z));
  assert.ok(top > 250, `leaps up (top z ${top})`);
  assert.ok(Math.abs(ob.moves[11].x - 70) < 1e-6, "ends in front of the player");
  for (let i = 0; i < 7; i++) leapTimer();
  assert.deepStrictEqual(WO.destroyed, [keys[0]]);
  assert.strictEqual(p.last("pkfish:caught").leap, true, "screen leap too");
});
test("no WorldObject API: catch still works, /fishcheck says FAIL for world leap", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(10); w.cast(p);
  assert.ok(p.last("pkfish:caught"));
  w.command(p, "fishcheck");
  assert.ok(p.chat.some((l) => l.includes("Minigame: ON - fish leap: world FAIL - no WorldObject API, screen ON")));
});
test("/fishleap: admin only, runs the world + screen leap", () => {
  const WO = makeWO();
  const w = makeWorld(withSpot(tmp()), { worldObject: WO, perms: { admin: ["Portkey_Fishing.fishAdmin"] } });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  const a = w.addPlayer(makePlayer(2, "admin", "Dumbledore"));
  w.command(p, "fishleap");
  assert.ok(p.chat.some((l) => l.includes("No permission")));
  w.command(a, "fishleap");
  assert.strictEqual(Object.keys(WO.objs).length, 1);
  assert.ok(a.last("pkfish:leap"));
  assert.ok(a.chat.some((l) => l.includes("Fish leap: a fish should jump")));
});
test("bad minigame/leap config falls back to safe values", () => {
  const w = makeWorld(withSpot(tmp(), { minigame: { secs: "x", common: { zone: 5, turnMin: 3, turnMax: 1 } }, leap: { model: "not a path", world: "yes" } }), { autoWin: false });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(10); w.cast(p);
  const f = p.last("pkfish:fight");
  assert.strictEqual(f.secs, 30, "bad secs = default 30");
  assert.strictEqual(f.zone, 0.9);
  assert.strictEqual(f.turnMax, 3);
});

// ---------------- v1.2.0 เอฟเฟกต์ + /fishfx ----------------
function makeFx(opts = {}) {
  const made = [], gone = [];
  return { made, gone, create: (key, path, o) => { if (opts.throws) throw new Error("asset not found"); made.push({ key, path, o }); return {}; }, destroy: (key) => gone.push(key) };
}
const ADMIN = { perms: { admin: ["Portkey_Fishing.fishAdmin"] } };
const at0 = (p) => { p.location = () => ({ x: 0, y: 0, z: 100, yaw: 0, areaId: "Overland" }); return p; };
test("catch plays splash at the water, then hand fx when the fish arrives; rare adds one more, bigger", () => {
  const FX = makeFx();
  let r = 0.5;
  const w = makeWorld(withSpot(tmp()), { fx: FX, worldObject: makeWO(), rand: () => r });
  const p = at0(w.addPlayer(makePlayer(1, "acc1", "Harry")));
  w.cast(p); w.wait(10); w.cast(p);
  assert.strictEqual(FX.made.length, 1, "splash first");
  assert.ok(FX.made[0].path.includes("Dust_Poof"));
  assert.strictEqual(FX.made[0].o.x, 400); assert.strictEqual(FX.made[0].o.z, 80);
  w.flush();
  assert.ok(FX.made.some((f) => f.path.includes("Apparition_In") && f.o.x === 70), "hand fx in front of player");
  const n = FX.made.length;
  assert.ok(FX.gone.length >= 2, "fx cleaned up");
  r = 0.5; w.cast(p); w.wait(10); r = 0.9; w.cast(p); // rare
  w.flush();
  const rare = FX.made.slice(n);
  assert.strictEqual(rare.length, 3, "splash + hand + rare");
  assert.strictEqual(rare[0].o.scale, 1.4);
});
test("trail fx follows the fish when set; no Fx API = catch still fine", () => {
  const FX = makeFx(), WO = makeWO();
  const w = makeWorld(withSpot(tmp(), { fx: { trail: "/Game/VFX/X/T.T" } }), { fx: FX, worldObject: WO });
  const p = at0(w.addPlayer(makePlayer(1, "acc1", "Harry")));
  w.cast(p); w.wait(10); w.cast(p);
  const leapTimer = w.ctx.__intervals[w.ctx.__intervals.length - 1];
  for (let i = 0; i < 12; i++) leapTimer();
  assert.strictEqual(FX.made.filter((f) => f.path === "/Game/VFX/X/T.T").length, 3);
  const w2 = makeWorld(withSpot(tmp()));
  const p2 = at0(w2.addPlayer(makePlayer(1, "acc1", "Harry")));
  w2.cast(p2); w2.wait(10); w2.cast(p2); w2.flush();
  assert.ok(p2.last("pkfish:caught"));
  w2.command(p2, "fishcheck");
  assert.ok(p2.chat.some((l) => l.includes("FX: FAIL - no Fx API")));
});
test("/fishfx: admin only; cycles the list in front of you; English chat", () => {
  const FX = makeFx();
  const w = makeWorld(withSpot(tmp()), { fx: FX, ...ADMIN });
  const p = at0(w.addPlayer(makePlayer(1, "acc1", "Harry")));
  const a = at0(w.addPlayer(makePlayer(2, "admin", "Dumbledore")));
  w.command(p, "fishfx");
  assert.ok(p.chat.some((l) => l.includes("No permission")));
  w.command(a, "fishfx");
  w.command(a, "fishfx");
  assert.strictEqual(FX.made.length, 2);
  assert.ok(FX.made[0].path.includes("Dust_Poof") && FX.made[1].path.includes("Apparition_In"));
  assert.strictEqual(FX.made[0].o.x, 400);
  assert.ok(a.chat.some((l) => l.startsWith("[Fishing] #2/8 P_Apparition_In - shown")));
  w.command(a, "fishfx 8"); w.command(a, "fishfx");
  assert.ok(FX.made[3].path.includes("Dust_Poof"), "wraps to #1 after the last");
  for (const l of a.chat) assert.ok(!/[\u0E00-\u0E7F]/.test(l));
});
test("/fishfx use / off / add / list save to config", () => {
  const dir = tmp();
  const FX = makeFx();
  const w = makeWorld(withSpot(dir), { fx: FX, ...ADMIN });
  const a = at0(w.addPlayer(makePlayer(2, "admin", "Dumbledore")));
  w.command(a, "fishfx use 2 splash");
  w.command(a, "fishfx off hand");
  w.command(a, "fishfx use 9 trail");
  assert.ok(a.chat.some((l) => l.includes("Number must be 1-8")));
  w.command(a, "fishfx use 1 nose");
  assert.ok(a.chat.some((l) => l.includes("Slot must be one of")));
  w.command(a, "fishfx add /Game/VFX/My/Splash.Splash");
  assert.ok(FX.made.some((f) => f.path === "/Game/VFX/My/Splash.Splash"), "added one is tried at once");
  w.command(a, "fishfx use 9 trail");
  w.command(a, "fishfx add bad path");
  assert.ok(a.chat.some((l) => l.includes("Path must look like")));
  w.command(a, "fishfx list");
  assert.ok(a.chat.some((l) => l.includes("splash: #2 P_Apparition_In | trail: #9 Splash | hand: off | rare: #2 P_Apparition_In")));
  w.flush();
  const c = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
  assert.ok(c.fx.splash.includes("Apparition_In"));
  assert.strictEqual(c.fx.hand, "");
  assert.strictEqual(c.fx.trail, "/Game/VFX/My/Splash.Splash");
  assert.strictEqual(c.fxList.length, 9);
  const w2 = makeWorld(dir, { fx: makeFx() });
  const p = at0(w2.addPlayer(makePlayer(1, "acc1", "Harry")));
  w2.command(p, "fishcheck");
  assert.ok(p.chat.some((l) => l.includes("FX: OK - splash P_Apparition_In, trail Splash, hand off, rare P_Apparition_In")), "kept after restart");
});
test("/fishfx when the game rejects an effect says NOT shown", () => {
  const w = makeWorld(withSpot(tmp()), { fx: makeFx({ throws: true }), ...ADMIN });
  const a = at0(w.addPlayer(makePlayer(2, "admin", "Dumbledore")));
  w.command(a, "fishfx 4");
  assert.ok(a.chat.some((l) => l.includes("#4/8 VFX_NS_Water_Splash_Generic - NOT shown: failed: asset not found")));
});
test("/fishleap legend uses legend size", () => {
  const FX = makeFx();
  const w = makeWorld(withSpot(tmp()), { fx: FX, ...ADMIN });
  const a = at0(w.addPlayer(makePlayer(2, "admin", "Dumbledore")));
  w.command(a, "fishleap legend");
  assert.strictEqual(FX.made[0].o.scale, 2);
  assert.strictEqual(a.last("pkfish:leap").tier, "legend");
});
test("bad fx config values fall back; old config without fx gets defaults", () => {
  const w = makeWorld(withSpot(tmp(), { fx: { splash: "nope", hand: "", scale: 99 }, fxList: ["bad", "/Game/VFX/A/B.B"] }), { fx: makeFx() });
  const p = at0(w.addPlayer(makePlayer(1, "acc1", "Harry")));
  w.command(p, "fishcheck");
  assert.ok(p.chat.some((l) => l.includes("splash VFX_NS_Dust_Poof_Omni_Generic, trail off, hand off")));
});


// ---------------- v1.4.0 เหยื่อ + ร้าน + หน้าแอดมิน ----------------
function makeCharacter(opts = {}) {
  const made = {}, destroyed = [];
  return { made, destroyed,
    isAllowed: (m) => !(opts.deny || []).includes(m),
    create: (key, model, o) => { made[key] = { model, ...o, vw: null, setVirtualWorld(a, b) { this.vw = b; } }; return made[key]; },
    destroy: (key) => { destroyed.push(key); delete made[key]; } };
}
function makeObjects() {
  const objs = {}, destroyed = [];
  return { objs, destroyed, create: (key, model, o) => { objs[key] = { model, ...o }; return objs[key]; }, destroy: (key) => { destroyed.push(key); delete objs[key]; } };
}
const ADMIN_PERMS = { adm: ["Portkey_Fishing.fishAdmin"] };

test("no bait = cannot cast (toast); baitNeed off = cast without bait", () => {
  const w = makeWorld(withSpot(tmp()), { noBait: true });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p);
  assert.strictEqual(p.last("pkfish:phase"), undefined);
  assert.ok(p.toasts().some((m) => m.includes("ไม่มีเหยื่อ")));
  const w2 = makeWorld(withSpot(tmp(), { bait: { need: false } }), { noBait: true });
  const p2 = w2.addPlayer(makePlayer(1, "acc1", "Harry"));
  w2.cast(p2);
  assert.strictEqual(p2.last("pkfish:phase").phase, "wait");
});

test("best bait is used first; right-click pick uses the chosen one; /fishcheck shows bait", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  const b = w.bag();
  b.give(p, "bait_leech", 2);
  w.cast(p);
  assert.strictEqual(b.count(p, "bait_leech"), 1, "leech before lacewing");
  assert.ok(p.toasts().some((m) => m.includes("น้ำปลิง เหลือ 1")));
  w.cast(p); // ร่ายเร็วไป = ปลาหนี (เหยื่อหายไปด้วย)
  const m = b.menus.Portkey_Fishing;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(m.list(p, "bait_lacewing"))), [{ key: "pick", name: "ใช้เหยื่อนี้ตกปลา" }]);
  m.run(p, "bait_lacewing", "pick");
  assert.strictEqual(m.list(p, "bait_lacewing")[0].key, "unpick");
  w.clock.t += 2000; w.cast(p);
  assert.strictEqual(b.count(p, "bait_leech"), 1, "picked lacewing used, leech kept");
  assert.strictEqual(b.count(p, "bait_lacewing"), 49);
  w.command(p, "fishcheck");
  assert.ok(p.chat.some((l) => l.includes("Bait: needed - next cast uses Lacewing Flies (picked Lacewing Flies)")));
});

test("bait effects: flobber halves the wait, leech raises rare, horklump eases the minigame", () => {
  // flobber: rand 0.5 = รอ 10 วิ -> 5 วิ
  const w = makeWorld(withSpot(tmp()), { noBait: true, autoWin: false });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.bag().give(p, "bait_flobber", 1);
  w.cast(p); w.wait(5.1); // ไม่มีเมือกหนอนต้องรอ 10 วิ
  assert.strictEqual(p.last("pkfish:phase").phase, "bite");
  // leech: rand 0.75 -> ไม่มีเหยื่อ = ธรรมดา (75 < 80) · น้ำปลิง = หายาก (95 > 80)
  const run = (bait) => {
    const w2 = makeWorld(withSpot(tmp(), bait ? {} : { bait: { need: false } }), { noBait: true, autoWin: false, rand: () => 0.75 });
    const p2 = w2.addPlayer(makePlayer(1, "acc1", "Harry"));
    if (bait) w2.bag().give(p2, bait, 1);
    w2.cast(p2); w2.wait(20); w2.cast(p2);
    return p2.last("pkfish:fight");
  };
  assert.strictEqual(run(null).tier, "common");
  assert.strictEqual(run("bait_leech").tier, "rare");
  const plain = run("bait_lacewing"), easy = run("bait_horklump");
  assert.ok(Math.abs(easy.speed - plain.speed * 0.75) < 1e-9);
  assert.ok(Math.abs(easy.zone - (plain.zone + 0.05)) < 1e-9);
});

test("admin page registers; no permission = error; spots add / edit / delete from the page", () => {
  const w = makeWorld(tmp(), { perms: ADMIN_PERMS });
  const pg = w.page();
  assert.strictEqual(pg.id, "fishing");
  assert.strictEqual(pg.script, "/Portkey_Fishing/ui/admin-page.js");
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin", { x: 500, y: 0, z: 0 }));
  const nob = w.addPlayer(makePlayer(2, "acc2", "Ron"));
  assert.strictEqual(pg.show(nob), false);
  assert.ok(w.admin(nob, "spotAdd", {}).error);
  assert.ok(/เพิ่ม "Pond"/.test(w.admin(adm, "spotAdd", { name: "Pond" })));
  const st = pg.state(adm);
  assert.strictEqual(st.spots.length, 1); assert.strictEqual(st.spots[0].d, 0);
  assert.strictEqual(nob.last("pkfish:spots").list.length, 1, "clients get new spots");
  w.admin(adm, "spotEdit", { id: st.spots[0].id, r: 20 });
  assert.strictEqual(pg.state(adm).spots[0].r, 20);
  w.admin(adm, "spotDel", { id: st.spots[0].id });
  assert.strictEqual(pg.state(adm).spots.length, 0);
});

test("admin creates a bait shop: NPC + game stall + pole spawn in front; players get the shop list", () => {
  const C = makeCharacter(), O = makeObjects();
  const w = makeWorld(tmp(), { perms: ADMIN_PERMS, character: C, worldObject: O });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin", { x: 1000, y: 2000, z: 300 }));
  adm.location = () => ({ x: 1000, y: 2000, z: 300, yaw: 90, areaId: "Overland" });
  const r = w.admin(adm, "shopAdd", { type: "bait", name: "ร้านเหยื่อลุงพิปปิน" });
  assert.ok(r.includes("NPC ขึ้นแล้ว") && r.includes("แผง ขึ้นแล้ว"), r);
  const npc = C.made["Portkey_Fishing-shop-p1"];
  assert.strictEqual(npc.model, "PercivalPippin"); assert.strictEqual(npc.yaw, 90);
  const parts = Object.values(O.objs);
  assert.strictEqual(parts.length, 2, "potion stall + fishing pole");
  assert.ok(parts[0].model.includes("SM_Hamlet_Vendor_Potions_Merged_01"));
  assert.ok(Math.abs(parts[0].x - 1000) < 1e-6 && Math.abs(parts[0].y - 2110) < 1e-6 && parts[0].z === 205, "110cm in front, on the ground");
  assert.ok(parts[1].model.includes("SM_Fishingpole_A") && parts[1].collision === false);
  assert.strictEqual(adm.last("pkfish:shops").list[0].type, "bait");
  // ขยับแผง = สร้างใหม่ตามค่า
  w.admin(adm, "shopEdit", { id: "p1", nudge: { z: 20, yaw: 90 } });
  const p0 = O.objs.pkfish_shop_p1_0;
  assert.strictEqual(p0.z, 225); assert.strictEqual(p0.yaw, 180);
  // ไม่มีแผง
  w.admin(adm, "shopEdit", { id: "p1", style: "none" });
  assert.strictEqual(Object.keys(O.objs).length, 0);
  // NPC ที่เกมไม่อนุญาต = ใช้ชาวบ้านแทน
  const C2 = makeCharacter({ deny: ["PercivalPippin"] });
  const w2 = makeWorld(tmp(), { perms: ADMIN_PERMS, character: C2 });
  const a2 = w2.addPlayer(makePlayer(1, "adm", "Admin"));
  assert.ok(w2.admin(a2, "shopAdd", { type: "fish" }).includes("แผง no WorldObject API"));
  assert.strictEqual(C2.made["Portkey_Fishing-shop-p1"].model, "T3TownspersonMale3");
});

test("bait shop: open with E near, buy bait (money checked), pick bait; far away = closed", () => {
  const w = makeWorld(tmp(), { perms: ADMIN_PERMS, character: makeCharacter(), worldObject: makeObjects() });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin"));
  w.admin(adm, "shopAdd", { type: "bait" });
  const p = w.addPlayer(makePlayer(2, "acc2", "Ron", { x: 150, y: 0, z: 0 }));
  w.bag().accts.acc2.money = 15;
  w.client("pkfish:shopOpen", p, { id: "p1" });
  const v = p.last("pkfish:shop");
  assert.strictEqual(v.type, "bait"); assert.strictEqual(v.baits.length, 5); assert.strictEqual(v.fish.length, 0); assert.strictEqual(v.money, 15);
  assert.ok(v.baits[0].image.endsWith("bait_lacewing.webp"));
  w.client("pkfish:shopAct", p, { id: "p1", op: "buy", bait: "flobber", n: 2 });
  assert.strictEqual(w.bag().count(p, "bait_flobber"), 2); assert.strictEqual(w.bag().accts.acc2.money, 5);
  w.client("pkfish:shopAct", p, { id: "p1", op: "buy", bait: "murtlap", n: 1 });
  assert.strictEqual(w.bag().count(p, "bait_murtlap"), 0);
  assert.ok(p.toasts().some((m) => m.includes("เงินไม่พอ")));
  w.client("pkfish:shopAct", p, { id: "p1", op: "pick", bait: "flobber" });
  assert.strictEqual(p.last("pkfish:shop").baits.find((b) => b.id === "flobber").picked, true);
  w.client("pkfish:shopAct", p, { id: "p1", op: "sellAll" }); // ร้านเหยื่อรับซื้อปลาไม่ได้
  assert.ok(!p.toasts().some((m) => m.includes("ขายปลา")));
  p.position = { x: 5000, y: 0, z: 0 };
  w.client("pkfish:shopAct", p, { id: "p1", op: "buy", bait: "lacewing", n: 1 });
  assert.ok(p.last("pkfish:shopClose"));
  assert.strictEqual(w.bag().accts.acc2.money, 5);
});

test("fish buyer shop: sell one / all, prices follow form; price change from the page updates shop + bag text", () => {
  const w = makeWorld(tmp(), { perms: ADMIN_PERMS });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin"));
  w.admin(adm, "shopAdd", { type: "fish" });
  const p = w.addPlayer(makePlayer(2, "acc2", "Ron", { x: 100, y: 100, z: 0 }));
  const b = w.bag();
  b.give(p, "fish_carp", 3); b.give(p, "fish_pike", 1);
  w.client("pkfish:shopOpen", p, { id: "p1" });
  let v = p.last("pkfish:shop");
  assert.strictEqual(v.baits.length, 0);
  assert.deepStrictEqual(v.fish.map((f) => [f.itemId, f.price, f.n]), [["fish_pike", 22, 1], ["fish_carp", 5, 3]]);
  w.client("pkfish:shopAct", p, { id: "p1", op: "sell", itemId: "fish_carp", n: 1 });
  assert.strictEqual(b.count(p, "fish_carp"), 2); assert.strictEqual(b.accts.acc2.money, 5);
  w.admin(adm, "fishPrice", { id: "carp", price: 25 });
  assert.ok(b.catalog.fish_carp.desc.includes("25"));
  assert.strictEqual(p.last("pkfish:shop").fish.find((f) => f.itemId === "fish_carp").price, 25, "open shop refreshed");
  w.client("pkfish:shopAct", p, { id: "p1", op: "sellAll" });
  assert.strictEqual(b.count(p, "fish_carp"), 0); assert.strictEqual(b.count(p, "fish_pike"), 0);
  assert.strictEqual(b.accts.acc2.money, 5 + 50 + 22);
  assert.strictEqual(w.api().statsOf(p).earned, 77);
  w.admin(adm, "baitPrice", { id: "lacewing", price: 4 });
  assert.strictEqual(w.page().state(adm).baits[0].price, 4);
});

test("shops survive restart; /fishcheck shows shops; stop removes NPC, stall and admin page", () => {
  const C = makeCharacter(), O = makeObjects(), dir = tmp();
  const w = makeWorld(dir, { perms: ADMIN_PERMS, character: C, worldObject: O });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin"));
  w.admin(adm, "shopAdd", { type: "both", name: "Fish & Bait" });
  w.flush();
  const saved = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
  assert.strictEqual(saved.shops[0].name, "Fish & Bait");
  w.command(adm, "fishcheck");
  assert.ok(adm.chat.some((l) => l.includes('Shops: 1 (bait 1, fish buyer 1) - nearest "p1" 0m, NPC ok, stall ok - admin page: OK')), adm.chat.join("\n"));
  w.stop();
  assert.deepStrictEqual(Object.keys(C.made), []); assert.deepStrictEqual(Object.keys(O.objs), []);
  assert.strictEqual(w.apis["sixski-admin"].unreg, "fishing");
  const C2 = makeCharacter();
  const w2 = makeWorld(dir, { character: C2 });
  assert.ok(C2.made["Portkey_Fishing-shop-p1"], "NPC back after restart");
  assert.ok(w2.logs.some((l) => l.includes("1 shops")));
  const p = w2.addPlayer(makePlayer(5, "acc5", "Neville"));
  w2.client("pkfish:hello", p, {});
  assert.strictEqual(p.last("pkfish:shops").list[0].type, "both");
});

// ---------------- v1.5.0 ล็อกขา + หันหน้าเข้าน้ำ + เวลานานขึ้น + ปลาเด้งช้า/ตั้งตรง ----------------
test("v1.5 old config file: old default times become the new ones, admin-changed values are kept", () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ spots: [SPOT], timing: { waitMin: 5, waitMax: 20, quickWaitMin: 2, quickWaitMax: 6 },
    minigame: { secs: 15, start: 0.3, common: { gain: 0.3, loss: 0.2 }, rare: { gain: 0.5 } }, leap: { ms: 1200, heightCm: 250 } }));
  const w = makeWorld(dir, { perms: ADMIN_PERMS });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin"));
  const T = w.page().state(adm).timing;
  assert.strictEqual(T.waitMin, 15, "old default 5 -> 15"); assert.strictEqual(T.waitMax, 20, "admin value kept");
  assert.strictEqual(T.mgSecs, 30); assert.strictEqual(T.start, 15);
  assert.strictEqual(T.pull.common, 7.1, "common ~7s"); assert.strictEqual(T.pull.rare, 1.7, "admin rare gain kept"); assert.strictEqual(T.pull.legend, 13.1);
  assert.strictEqual(T.leap.secs, 2.5); assert.strictEqual(T.leap.heightCm, 300); assert.strictEqual(T.leap.roll, 90);
  assert.strictEqual(T.lockLegs, true);
  w.admin(adm, "timing", { waitMax: 25 }); w.flush();
  const saved = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
  assert.strictEqual(saved.v, 3); assert.strictEqual(saved.timing.waitMin, 15);
  const w2 = makeWorld(dir, { perms: ADMIN_PERMS });
  assert.strictEqual(w2.page().state(adm).timing.waitMax, 25, "saved file is not converted again");
});
test("v1.9 price balance: old default fish/bait prices in a saved file become the new ones, admin prices kept, once only", () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ v: 2, spots: [SPOT],
    fish: [{ id: "carp", label: "ปลาคาร์พ", tier: "common", price: 10 }, { id: "pike", label: "ปลาไพค์", tier: "rare", price: 60 }, { id: "koi", label: "คอย", tier: "rare", price: 10 }],
    bait: { need: true, prices: { lacewing: 5, flobber: 12, horklump: 20, leech: 40, murtlap: 80 } } }));
  const w = makeWorld(dir, { perms: ADMIN_PERMS });
  assert.strictEqual(w.api().priceOf("fish_carp"), 5, "old default 10 -> 5");
  assert.strictEqual(w.api().priceOf("fish_pike"), 60, "admin price kept");
  assert.strictEqual(w.api().priceOf("fish_koi"), 10, "custom fish untouched");
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin"));
  const bp = Object.fromEntries(w.page().state(adm).baits.map((b) => [b.id, b.price]));
  assert.deepStrictEqual(bp, { lacewing: 3, flobber: 5, horklump: 6, leech: 40, murtlap: 12 });
  assert.ok(w.logs.some((l) => l.includes("price balance") && l.includes("carp 10->5")));
  w.admin(adm, "fishPrice", { id: "carp", price: 10 }); w.flush();
  const w2 = makeWorld(dir, { perms: ADMIN_PERMS });
  assert.strictEqual(w2.api().priceOf("fish_carp"), 10, "admin sets 10 again after the change = kept");
  const fresh = makeWorld(tmp(), { perms: ADMIN_PERMS });
  assert.strictEqual(fresh.api().priceOf("fish_squidling"), 225);
});
test("v1.5 new times: wait 15-30s, minigame starts at 15% with 30s, a 5s win is too fast, 7s is fine", () => {
  const w = makeWorld(withSpotNew(tmp()), { autoWin: false });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(21);
  assert.strictEqual(p.last("pkfish:phase").phase, "wait", "rand 0.5 -> 22.5s wait");
  w.wait(2);
  assert.strictEqual(p.last("pkfish:phase").phase, "bite");
  w.cast(p);
  const f = p.last("pkfish:fight");
  assert.strictEqual(f.secs, 30); assert.strictEqual(f.start, 0.15); assert.strictEqual(f.gain, 0.12);
  w.clock.t += 5000; w.fightEnd(p, true);
  assert.ok(!p.last("pkfish:caught"), "5s win rejected (needs ~6s)");
  w.cast(p); w.wait(23); w.cast(p);
  w.clock.t += 7000; w.fightEnd(p, true);
  assert.ok(p.last("pkfish:caught"), "7s win counts");
});
test("v1.5 lock legs: cast tells the client to lock + face the water direction of the spot", () => {
  const w = makeWorld(withSpotNew(tmp(), { spots: [{ ...SPOT, yaw: 135 }] }));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  p.location = () => ({ x: 0, y: 0, z: 0, yaw: 10, areaId: "Overland" });
  w.cast(p);
  const ph = p.last("pkfish:phase");
  assert.strictEqual(ph.phase, "wait"); assert.strictEqual(ph.lock, true); assert.strictEqual(ph.yaw, 135);
  const w2 = makeWorld(withSpotNew(tmp(), { lockLegs: false }));
  const p2 = w2.addPlayer(makePlayer(1, "acc1", "Harry"));
  p2.location = () => ({ x: 0, y: 0, z: 0, yaw: 10, areaId: "Overland" });
  w2.cast(p2);
  assert.strictEqual(p2.last("pkfish:phase").lock, false, "lockLegs off");
  assert.strictEqual(p2.last("pkfish:phase").yaw, 10, "spot without water direction = where the player faces");
});
test("v1.5 X = quit fishing at any step; idle X does nothing", () => {
  const w = makeWorld(withSpotNew(tmp()), { autoWin: false });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.client("pkfish:quit", p, {});
  assert.ok(!p.toasts().some((m) => m.includes("เลิกตกปลา")));
  w.cast(p);
  w.client("pkfish:quit", p, {});
  assert.strictEqual(p.last("pkfish:phase").phase, "idle");
  assert.ok(p.toasts().some((m) => m.includes("เลิกตกปลาแล้ว")));
  w.wait(40);
  assert.strictEqual(p.last("pkfish:phase").phase, "idle", "no bite after quitting");
  w.cast(p); w.wait(23); w.cast(p);
  assert.ok(p.last("pkfish:fight"));
  w.client("pkfish:quit", p, {});
  assert.strictEqual(p.last("pkfish:phase").phase, "idle");
  w.clock.t += 8000; w.fightEnd(p, true);
  assert.ok(!p.last("pkfish:caught"), "late win after quitting is ignored");
});
test("v1.5 leap: slower (2.5s), hangs at the top, fish turned upright, flies from the water direction", () => {
  const WO = makeWO();
  const w = makeWorld(withSpotNew(tmp(), { spots: [{ ...SPOT, yaw: 90 }], minigame: { on: false }, leap: { stepMs: 100 } }), { worldObject: WO });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  p.location = () => ({ x: 0, y: 0, z: 100, yaw: 0, areaId: "Overland" });
  w.cast(p); w.wait(23); w.cast(p);
  const ob = Object.values(WO.objs)[0];
  assert.ok(Math.abs(ob.o.x) < 1e-6 && Math.abs(ob.o.y - 400) < 1e-6, "comes from the water side (spot yaw 90), not where the player faced");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(ob.rotation)), { x: 0, y: 180, z: 90 }, "roll 90 = upright");
  const leapTimer = w.ctx.__intervals[w.ctx.__intervals.length - 1];
  for (let i = 0; i < 25; i++) leapTimer();
  assert.strictEqual(ob.moves.length, 25, "2.5s at 100ms");
  const dz = (i) => Math.hypot(ob.moves[i].y - ob.moves[i - 1].y, ob.moves[i].z - ob.moves[i - 1].z);
  assert.ok(dz(12) < dz(2) * 0.5, "moves slower at the top (hang)");
  assert.ok(Math.abs(ob.moves[24].y - 70) < 1e-6, "ends in front of the player");
});
test("v1.5 admin ⏱ tab: wait / pull seconds / start / leap turn + test; lock toggle; spot water direction", () => {
  const WO = makeWO();
  const dir = withSpotNew(tmp());
  const w = makeWorld(dir, { perms: ADMIN_PERMS, worldObject: WO });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin"));
  adm.location = () => ({ x: 0, y: 0, z: 0, yaw: 45, areaId: "Overland" });
  const pg = w.page();
  w.admin(adm, "timing", { pull: { common: 10 } });
  assert.strictEqual(pg.state(adm).timing.pull.common, 10);
  w.admin(adm, "timing", { start: 30 });
  assert.strictEqual(pg.state(adm).timing.start, 30);
  assert.strictEqual(pg.state(adm).timing.pull.common, 10, "pull seconds kept when start changes");
  w.admin(adm, "timing", { waitMin: 40 });
  assert.strictEqual(pg.state(adm).timing.waitMax, 40, "max follows min");
  w.admin(adm, "timing", { lockLegs: false });
  assert.strictEqual(pg.state(adm).timing.lockLegs, false);
  const r = w.admin(adm, "timing", { leap: { nudge: { roll: -15 } } });
  assert.ok(/ดูปลาเด้ง/.test(r), r);
  assert.strictEqual(pg.state(adm).timing.leap.roll, 75);
  assert.strictEqual(Object.keys(WO.objs).length, 1, "nudge shows a test leap");
  for (let i = 0; i < 3; i++) w.admin(adm, "timing", { leap: { nudge: { yawOff: 90 } } });
  assert.strictEqual(pg.state(adm).timing.leap.yawOff, -90, "angles wrap to -180..180");
  w.admin(adm, "timing", { leap: { secs: 4, hang: 50 } });
  assert.strictEqual(pg.state(adm).timing.leap.secs, 4); assert.strictEqual(pg.state(adm).timing.leap.hang, 50);
  w.admin(adm, "timing", { leap: { reset: true } });
  assert.strictEqual(pg.state(adm).timing.leap.roll, 90); assert.strictEqual(pg.state(adm).timing.leap.secs, 2.5);
  assert.strictEqual(pg.state(adm).spots[0].faced, false);
  assert.ok(/45°/.test(w.admin(adm, "spotEdit", { id: "s1", faceHere: true })));
  assert.strictEqual(pg.state(adm).spots[0].faced, true);
  w.admin(adm, "spotAdd", { name: "Dock" }); w.flush();
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8")).spots[1].yaw, 45, "new spot remembers the water direction");
  const nob = w.addPlayer(makePlayer(2, "acc2", "Ron"));
  assert.ok(w.admin(nob, "timing", { waitMin: 1 }).error, "no permission");
  w.command(adm, "fishcheck");
  assert.ok(adm.chat.some((l) => l.startsWith("[Fishing] Timing: wait 40-40s") && l.includes("lock legs off")), adm.chat.join("\n"));
  assert.ok(adm.chat.some((l) => l.includes('Here: "Lake" - water direction 45 deg')), adm.chat.join("\n"));
});

// ---------------- v1.6.0 ปลาลอยลื่น + ปลาในมือ + โมเดลปลาแต่ละชนิด ----------------
function withHands(p) {
  p.props = []; p.cleared = [];
  p.equipProp = (path, o) => p.props.push([path, JSON.parse(JSON.stringify(o))]);
  p.clearProp = (k) => p.cleared.push(k);
  return p;
}
test("v1.6 catch: fish flies in small steps, vanishes at the hand, then is held with the game's Accio fish moves", () => {
  const WO = makeWO();
  const w = makeWorld(withSpotNew(tmp(), { minigame: { on: false } }), { worldObject: WO });
  const p = withHands(w.addPlayer(makePlayer(1, "acc1", "Harry")));
  p.location = () => ({ x: 0, y: 0, z: 100, yaw: 0, areaId: "Overland" });
  w.cast(p); w.wait(23); w.cast(p);
  const caught = p.last("pkfish:caught");
  assert.strictEqual(caught.label, "ปลาเทราต์");
  assert.strictEqual(caught.animMs, 3500, "Accio loop covers the flight (2.5s) + 1s");
  const ob = Object.values(WO.objs)[0];
  assert.ok(ob.model.endsWith("SM_Troll_Camp_Fish_C"), `trout uses model C (${ob.model})`);
  const leapTimer = w.ctx.__intervals[w.ctx.__intervals.length - 1];
  for (let i = 0; i < 76; i++) leapTimer();
  assert.strictEqual(ob.moves.length, 76, "2.5s in 33ms steps");
  const d = (i) => Math.hypot(ob.moves[i].x - ob.moves[i - 1].x, ob.moves[i].z - ob.moves[i - 1].z);
  assert.ok(d(75) < d(5), "slows down near the hand");
  leapTimer();
  assert.strictEqual(WO.destroyed.length, 1, "gone right when it reaches the hand");
  assert.strictEqual(p.props.length, 0, "not in hand before it arrives");
  w.timeouts.splice(0).forEach((f) => f()); // ถึงมือ
  assert.strictEqual(p.props.length, 1);
  const [path, o] = p.props[0];
  assert.ok(path.endsWith("SM_Troll_Camp_Fish_C")); assert.strictEqual(o.key, "pkfish_fish"); assert.strictEqual(o.socket, "SKT_RightHandSocket");
  const h = p.last("pkfish:hand");
  assert.ok(h.in.includes("AccioFish_Tr_Base2Fish") && h.hold.includes("AccioFish_v01") && h.out.includes("AccioFish_Tr_Fish2Base"));
  assert.strictEqual(h.holdMs, 3000 - 700 - 900);
  assert.deepStrictEqual(p.cleared, []);
  w.flush();
  assert.deepStrictEqual(p.cleared, ["pkfish_fish"], "taken out of the hand after 3s");
});
test("v1.6 fly off: splash then straight into the hand; no equipProp = catch still fine, /fishcheck says FAIL", () => {
  const WO = makeWO();
  const w = makeWorld(withSpotNew(tmp(), { minigame: { on: false }, leap: { fly: false } }), { worldObject: WO });
  const p = withHands(w.addPlayer(makePlayer(1, "acc1", "Harry")));
  w.cast(p); w.wait(23); w.cast(p);
  assert.strictEqual(Object.keys(WO.objs).length, 0, "nothing flies");
  assert.strictEqual(p.last("pkfish:caught").animMs, 1300);
  w.timeouts.splice(0).forEach((f) => f());
  assert.strictEqual(p.props.length, 1, "in the hand");
  const w2 = makeWorld(withSpotNew(tmp(), { minigame: { on: false } }), { worldObject: makeWO() });
  const p2 = w2.addPlayer(makePlayer(1, "acc1", "Harry"));
  w2.cast(p2); w2.wait(23); w2.cast(p2); w2.flush();
  assert.ok(p2.last("pkfish:caught"), "caught");
  assert.ok(!p2.last("pkfish:hand"), "no hand moves without equipProp");
  w2.command(p2, "fishcheck");
  assert.ok(p2.chat.some((l) => l.includes("Hand: FAIL - no equipProp")), p2.chat.join("\n"));
});
test("v1.6 each fish has its own game model (A/B/C); old config fish get one; admin cycles it and sees a leap", () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ spots: [SPOT], fish: [{ id: "carp", label: "ปลาคาร์พ", tier: "common", price: 10 }, { id: "perch", label: "เพิร์ช", tier: "common", price: 12 }, { id: "koi", label: "คอย", tier: "rare", price: 9 }] }));
  const WO = makeWO();
  const w = makeWorld(dir, { perms: ADMIN_PERMS, worldObject: WO });
  const adm = withHands(w.addPlayer(makePlayer(1, "adm", "Admin")));
  const st = () => w.page().state(adm).fish.map((f) => `${f.id}:${f.model}`).join(",");
  assert.strictEqual(st(), "carp:A,perch:B,koi:C");
  const r = w.admin(adm, "fishModel", { id: "carp" });
  assert.ok(/แบบ B/.test(r), r);
  assert.ok(Object.values(WO.objs)[0].model.endsWith("SM_Troll_Camp_Fish_B"), "shows the new model");
  w.admin(adm, "fishModel", { id: "carp", model: "C" }); w.flush();
  assert.strictEqual(st(), "carp:C,perch:B,koi:C");
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8")).fish[0].model, "C", "saved");
  assert.ok(w.admin(adm, "fishModel", { id: "nope" }).error);
});
test("v1.6 admin ⏱: fly toggle, hand on/off, move/turn/size the fish in the hand (shows it), reset", () => {
  const w = makeWorld(withSpotNew(tmp()), { perms: ADMIN_PERMS, worldObject: makeWO() });
  const adm = withHands(w.addPlayer(makePlayer(1, "adm", "Admin")));
  const T = () => w.page().state(adm).timing;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(T().hand)), { on: true, secs: 3, scale: 1, x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 });
  assert.strictEqual(T().leap.fly, true);
  w.admin(adm, "timing", { leap: { fly: false } });
  assert.strictEqual(T().leap.fly, false);
  const r = w.admin(adm, "timing", { hand: { nudge: { x: 10 } } });
  assert.ok(/ดูปลาในมือ/.test(r), r);
  assert.strictEqual(T().hand.x, 10); assert.strictEqual(adm.props[adm.props.length - 1][1].offset.x, 10, "shown in hand with the new offset");
  for (let i = 0; i < 3; i++) w.admin(adm, "timing", { hand: { nudge: { roll: 90 } } });
  assert.strictEqual(T().hand.roll, -90);
  w.admin(adm, "timing", { hand: { scale: 0.6, secs: 5 } });
  assert.strictEqual(T().hand.scale, 0.6); assert.strictEqual(T().hand.secs, 5);
  w.admin(adm, "timing", { hand: { reset: true } });
  assert.strictEqual(T().hand.x, 0); assert.strictEqual(T().hand.roll, 0); assert.strictEqual(T().hand.secs, 3);
  w.admin(adm, "timing", { hand: { on: false } });
  assert.ok(/ปิดอยู่/.test(w.admin(adm, "timing", { hand: { test: true } })));
  w.command(adm, "fishcheck");
  assert.ok(adm.chat.some((l) => l.includes("Hand: off - fly off")), adm.chat.join("\n"));
});
test("v1.6 resourceStop takes the fish out of hands; disconnect drops the timer", () => {
  const w = makeWorld(withSpotNew(tmp(), { minigame: { on: false }, leap: { fly: false } }), { worldObject: makeWO() });
  const p = withHands(w.addPlayer(makePlayer(1, "acc1", "Harry")));
  w.cast(p); w.wait(23); w.cast(p);
  w.timeouts.splice(0).forEach((f) => f());
  assert.strictEqual(p.props.length, 1);
  w.stop();
  assert.deepStrictEqual(p.cleared, ["pkfish_fish"]);
  const w2 = makeWorld(withSpotNew(tmp(), { minigame: { on: false }, leap: { fly: false } }), { worldObject: makeWO() });
  const p2 = withHands(w2.addPlayer(makePlayer(1, "acc1", "Harry")));
  w2.cast(p2); w2.wait(23); w2.cast(p2);
  w2.timeouts.splice(0).forEach((f) => f());
  (w2.handlers.playerDisconnect || []).forEach((h) => h(p2));
  w2.stop();
  assert.deepStrictEqual(p2.cleared, [], "left player is not touched");
});

// ---------------- v1.7.0 ท่าระหว่างรอปลา ----------------
test("v1.7 cast sends the game's fish-looking moves for the wait; admin picks twirl / off; /fishcheck shows it", () => {
  const w = makeWorld(withSpotNew(tmp()), { perms: ADMIN_PERMS });
  const p = w.addPlayer(makePlayer(1, "adm", "Admin"));
  w.cast(p);
  const ph = p.last("pkfish:phase");
  assert.strictEqual(ph.anims.length, 2); assert.ok(ph.anims[0].includes("AccioFish_Looking_v01") && ph.anims[1].includes("AccioFish_Looking_v02"));
  assert.strictEqual(ph.swapMs, 6000);
  const T = () => w.page().state(p).timing;
  assert.strictEqual(T().waitAnim, "looking"); assert.strictEqual(T().waitStyles.length, 3);
  w.admin(p, "timing", { waitAnim: "twirl" });
  w.client("pkfish:quit", p, {}); w.cast(p);
  assert.deepStrictEqual(p.last("pkfish:phase").anims.map((a) => a.includes("MagicSignTwirl")), [true]);
  w.admin(p, "timing", { waitAnim: "bogus" });
  assert.strictEqual(T().waitAnim, "twirl", "unknown style ignored");
  w.admin(p, "timing", { waitAnim: "off" });
  w.client("pkfish:quit", p, {}); w.cast(p);
  assert.deepStrictEqual(p.last("pkfish:phase").anims, []);
  w.command(p, "fishcheck");
  assert.ok(p.chat.some((l) => l.includes("wait moves off")), p.chat.join("\n"));
});

test("v1.7.3 spot hint fades: default 5 s sent with spots, admin sets 0-120 (0 = always), saved", () => {
  const dir = tmp();
  const w = makeWorld(withSpotNew(dir), { perms: ADMIN_PERMS });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin"));
  w.client("pkfish:hello", adm);
  assert.strictEqual(adm.last("pkfish:spots").hintFadeSec, 5);
  assert.strictEqual(w.page().state(adm).hintFadeSec, 5);
  w.admin(adm, "settings", { hintFadeSec: 0 });
  assert.strictEqual(adm.last("pkfish:spots").hintFadeSec, 0);
  w.admin(adm, "settings", { hintFadeSec: 500 });
  assert.strictEqual(adm.last("pkfish:spots").hintFadeSec, 120);
  w.flush();
  const w2 = makeWorld(dir);
  const p = w2.addPlayer(makePlayer(2, "acc2", "Ron"));
  w2.client("pkfish:hello", p);
  assert.strictEqual(p.last("pkfish:spots").hintFadeSec, 120, "kept after restart");
});
test("v1.11.0 bait linked to a bag item: shop sells it, cast uses old bait first then the item; potion items refused", () => {
  const DIR = withSpot(tmp());
  const w = makeWorld(DIR, { perms: ADMIN_PERMS, character: makeCharacter(), worldObject: makeObjects(), noBait: true });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin"));
  const b = w.bag();
  b.ensureCategory({ id: "food", label: "อาหาร", icon: "🍞" }); b.registerItem("bread", { label: "ขนมปัง", icon: "🍞", image: "img/items/bread.webp", category: "food" });
  b.ensureCategory({ id: "potioning", label: "วัตถุดิบปรุงยา", icon: "🌿" }); b.registerItem("ing_lacewing", { label: "แมลงปีกลูกไม้", icon: "🪰", category: "potioning" });
  const st = w.page().state(adm);
  assert.ok(st.bagItems.some((x) => x[0] === "bread"), "bread pickable");
  assert.ok(!st.bagItems.some((x) => x[0] === "ing_lacewing" || x[0].startsWith("bait_") || x[0].startsWith("fish_")), "potion / bait / fish hidden");
  b.registerItem("worm_custom", { label: "หนอนพิเศษ", icon: "🪱", category: "fishbait" });
  assert.ok(w.page().state(adm).bagItems.some((x) => x[0] === "worm_custom" && x[4] === "fishbait"), "v1.11.1 own items in the bait category are pickable");
  assert.ok(w.admin(adm, "baitLink", { id: "lacewing", item: "ing_lacewing" }).error.includes("วัตถุดิบปรุงยา"));
  assert.ok(!w.admin(adm, "baitLink", { id: "lacewing", item: "bread" }).error);
  assert.ok(w.admin(adm, "baitLink", { id: "flobber", item: "bread" }).error.includes("แมลงปีกลูกไม้"), "one item = one bait");
  const s2 = w.page().state(adm).baits.find((x) => x.id === "lacewing");
  assert.strictEqual(s2.link, "bread"); assert.strictEqual(s2.linkLabel, "ขนมปัง");
  assert.strictEqual(s2.linkImage, "fw://resources/Portkey_Bag/ui/img/items/bread.webp", "v1.11.2 bag picture opens via fw://");
  // ร้านขายไอเท็มที่ผูก
  w.admin(adm, "shopAdd", { type: "bait" });
  const p = w.addPlayer(makePlayer(2, "acc2", "Ron", { x: 150, y: 0, z: 0 }));
  b.addMoney(p, 100);
  w.client("pkfish:shopOpen", p, { id: "p1" });
  assert.strictEqual(p.last("pkfish:shop").baits[0].label, "ขนมปัง");
  assert.strictEqual(p.last("pkfish:shop").baits[0].image, "fw://resources/Portkey_Bag/ui/img/items/bread.webp");
  w.client("pkfish:shopAct", p, { id: "p1", op: "buy", bait: "lacewing", n: 2 });
  assert.strictEqual(b.count(p, "bread"), 2); assert.strictEqual(b.count(p, "bait_lacewing"), 0);
  // เหยื่อเดิมที่มีอยู่ใช้ก่อน แล้วค่อยใช้ไอเท็มที่ผูก
  b.give(p, "bait_lacewing", 1);
  w.cast(p);
  assert.strictEqual(b.count(p, "bait_lacewing"), 0, "old bait first"); assert.strictEqual(b.count(p, "bread"), 2);
  w.cast(p); w.clock.t += 2000; w.cast(p);
  assert.strictEqual(b.count(p, "bread"), 1, "then the linked item");
  assert.strictEqual(b.menus.Portkey_Fishing.list(p, "bread")[0].key, "pick", "right-click on linked item = use as bait");
  w.command(adm, "fishcheck");
  assert.ok(adm.chat.some((l) => l.includes("Bait items: Lacewing Flies -> bread")));
  // ยกเลิกผูก = กลับไปขาย bait_*
  w.admin(adm, "baitLink", { id: "lacewing", item: "" });
  w.client("pkfish:shopAct", p, { id: "p1", op: "buy", bait: "lacewing", n: 1 });
  assert.strictEqual(b.count(p, "bait_lacewing"), 1);
  // บันทึกลงไฟล์
  w.admin(adm, "baitLink", { id: "leech", item: "bread" }); w.flush();
  assert.ok(/"leech": ?"bread"/.test(fs.readFileSync(path.join(DIR, "config.json"), "utf8")));
});

test("v1.11.0 bait off: hidden from the shop, can't be bought, owned bait still works", () => {
  const w = makeWorld(withSpot(tmp()), { perms: ADMIN_PERMS, character: makeCharacter(), worldObject: makeObjects() });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin"));
  w.admin(adm, "shopAdd", { type: "bait" });
  assert.ok(!w.admin(adm, "baitOff", { id: "lacewing", off: true }).error);
  assert.strictEqual(w.page().state(adm).baits.find((x) => x.id === "lacewing").off, true);
  const p = w.addPlayer(makePlayer(2, "acc2", "Ron"));
  w.bag().accts.acc2.money = 100;
  w.client("pkfish:shopOpen", p, { id: "p1" });
  const v = p.last("pkfish:shop");
  assert.strictEqual(v.baits.length, 4); assert.ok(!v.baits.some((x) => x.id === "lacewing"));
  w.client("pkfish:shopAct", p, { id: "p1", op: "buy", bait: "lacewing", n: 1 });
  assert.strictEqual(w.bag().count(p, "bait_lacewing"), 50, "not sold");
  assert.ok(p.toasts().some((m) => m.includes("ปิดขาย")));
  w.cast(p);
  assert.strictEqual(w.bag().count(p, "bait_lacewing"), 49, "owned bait still usable");
  w.admin(adm, "baitOff", { id: "lacewing", off: false });
  w.client("pkfish:shopOpen", p, { id: "p1" });
  assert.strictEqual(p.last("pkfish:shop").baits.length, 5);
});

test("v1.11.3 Portkey_Bag restart: fishing finds the new bag by itself (items, menu, links) without its own restart", () => {
  const w = makeWorld(withSpot(tmp()), { perms: ADMIN_PERMS, character: makeCharacter(), worldObject: makeObjects() });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin"));
  const old = w.bag();
  old.registerItem("bread", { label: "ขนมปัง", category: "food" });
  w.admin(adm, "baitLink", { id: "lacewing", item: "bread" });
  // กระเป๋าหยุด → เปิดใหม่ด้วย api ตัวใหม่ (ไอเท็มที่แอดมินสร้างเองยังอยู่ ไอเท็มของตกปลาต้องลงทะเบียนใหม่)
  w.stopRes("Portkey_Bag");
  const nb = makeBag(); nb.registerItem("bread", { label: "ขนมปังแห้ง", image: "img/items/bread.webp", category: "food" });
  w.startRes("Portkey_Bag", nb);
  assert.ok(nb.catalog.fish_carp && nb.catalog.bait_lacewing, "fish + bait items registered in the new bag");
  assert.ok(nb.menus.Portkey_Fishing, "right-click menu registered again");
  const st = w.page().state(adm).baits.find((x) => x.id === "lacewing");
  assert.strictEqual(st.linkLabel, "ขนมปังแห้ง"); assert.strictEqual(st.linkGone, false);
  assert.ok(st.linkImage.endsWith("img/items/bread.webp"));
  assert.ok(!w.admin(adm, "baitLink", { id: "flobber", item: "bread" }).error.includes("ไม่เจอ"), "new bag items visible to the picker");
  w.command(adm, "fishcheck");
  assert.ok(adm.chat.some((l) => l.includes("fish items: OK, right-click sell: OK")));
});

test("v1.11.3 sixski-admin restart: the 🎣 page and perms come back by themselves", () => {
  const w = makeWorld(withSpot(tmp()), { perms: ADMIN_PERMS });
  const H = w.apis["sixski-admin"];
  w.stopRes("sixski-admin");
  const H2 = { ...H, page: null, perms: null, registerPage(def) { this.page = def; return true; }, registerPerms(...a) { this.perms = a; return 1; } };
  w.startRes("sixski-admin", H2);
  assert.ok(H2.page && H2.page.id === "fishing", "page registered on the new host");
  assert.ok(H2.perms, "perms registered on the new host");
});

// ---------------------------------------------------------------------
// v1.13.0 คลิกขวาเลือกเหยื่อ / คลิกซ้ายเหวี่ยง · น้ำกระเพื่อม · เสียงแต่ละช่วง
// ---------------------------------------------------------------------
test("v1.13 right-click list: baits with owned counts + picked", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.apis.Portkey_Bag.give(p, "bait_flobber", 3);
  w.client("pkfish:baits", p, {});
  const m = p.last("pkfish:baits");
  assert.ok(m && Array.isArray(m.list) && m.list.length >= 2, "list sent");
  const lw = m.list.find((b) => b.id === "lacewing"), fl = m.list.find((b) => b.id === "flobber");
  assert.strictEqual(lw.owned, 50); assert.strictEqual(fl.owned, 3);
  assert.ok(typeof lw.label === "string" && lw.label.length > 0);
});
test("v1.14.1 right-click list shows only baits in the bag; empty picked falls back to one owned", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.apis.Portkey_Bag.give(p, "bait_flobber", 2);
  w.client("pkfish:baits", p, {});
  let m = p.last("pkfish:baits");
  assert.ok(m.list.every((b) => b.owned > 0), "no zero-count baits");
  assert.ok(!m.list.some((b) => b.id === "murtlap"), "murtlap (0) hidden");
  assert.ok(m.list.some((b) => b.id === m.picked), "picked is in the list");
  const lw = w.apis.Portkey_Bag.count(p, "bait_lacewing");
  if (lw > 0) w.apis.Portkey_Bag.take(p, "bait_lacewing", lw);
  w.apis.Portkey_Bag.take(p, "bait_flobber", 2);
  w.clock.t += 20000;
  w.client("pkfish:baits", p, {});
  m = p.last("pkfish:baits");
  assert.strictEqual(m.list.length, 0, "nothing owned = empty list");
  assert.strictEqual(m.picked, "");
});
test("v1.13 left-click: idle = cast with the chosen bait, bite = hook, too fast = ignored", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.apis.Portkey_Bag.give(p, "bait_flobber", 3);
  w.clock.t += 1000;
  w.client("pkfish:click", p, { bait: "flobber" });
  assert.strictEqual(p.last("pkfish:phase").phase, "wait", "click casts");
  assert.strictEqual(w.apis.Portkey_Bag.count(p, "bait_flobber"), 2, "chosen bait used");
  assert.strictEqual(w.apis.Portkey_Bag.count(p, "bait_lacewing"), 50, "other bait kept");
  w.client("pkfish:click", p, {}); // ระหว่างรอ = ไม่มีผล
  assert.strictEqual(p.last("pkfish:phase").phase, "wait");
  w.wait(20);
  assert.strictEqual(p.last("pkfish:phase").phase, "bite");
  w.clock.t += 1000;
  const before = p.emitted.filter((e) => e[0] === "pkfish:fight").length;
  w.client("pkfish:click", p, {});
  const fights = p.emitted.filter((e) => e[0] === "pkfish:fight");
  assert.strictEqual(fights.length, before + 1, "click at bite hooks into the minigame");
  const f = fights[fights.length - 1][1];
  assert.ok(f.water && typeof f.water.on === "boolean" && f.water.amp === 100 && f.water.speed === 100, "fight gets water");
  assert.ok(f.sounds && f.sounds.leap && f.sounds.leap.file === "fish-splash.mp3", "fight gets sounds");
});
test("v1.13 left-click + spell at the same moment = one cast only", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.clock.t += 1000;
  w.client("pkfish:click", p, {});
  w.clientRaw = null;
  // ร่ายเวทพื้นฐานมาทันที (ไม่ขยับเวลา) = ต้องไม่ทำให้ปลาตกใจ
  w.apis; const h = p.emitted.length;
  w.client("pkfish:cast", p, { spell: "BasicCast" });
  assert.strictEqual(p.last("pkfish:phase").phase, "wait", "still waiting");
  assert.ok(!p.toasts().some((m) => m.includes("ตกใจ")), "fish not scared by the double");
  assert.strictEqual(w.apis.Portkey_Bag.count(p, "bait_lacewing"), 49, "one bait only");
  void h;
});
test("v1.13 used-up bait: click tells to pick another, nothing cast; away from spot = nothing", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.clock.t += 1000;
  w.client("pkfish:click", p, { bait: "flobber" });
  assert.ok(p.toasts().some((m) => m.includes("หมดแล้ว")), "used-up notice");
  assert.notStrictEqual((p.last("pkfish:phase") || {}).phase, "wait");
  const q = w.addPlayer(makePlayer(2, "acc2", "Ron", { x: 99999, y: 99999, z: 0 }));
  w.clock.t += 1000;
  w.client("pkfish:click", q, {});
  assert.notStrictEqual((q.last("pkfish:phase") || {}).phase, "wait", "no spot = no cast");
});
test("v1.13 /fishsway turns the water ripple off for this character only", () => {
  const w = makeWorld(withSpot(tmp()), { autoWin: false });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.command(p, "fishsway");
  assert.ok(p.chat.some((l) => l.includes("water motion OFF")), "English reply");
  w.cast(p); w.wait(20); w.cast(p);
  assert.strictEqual(p.last("pkfish:fight").water.on, false, "off for Harry");
  const q = w.addPlayer(makePlayer(2, "acc2", "Ron"));
  w.cast(q); w.wait(20); w.cast(q);
  assert.strictEqual(q.last("pkfish:fight").water.on, true, "still on for Ron");
  w.command(p, "fishsway");
  w.fightEnd(p, false); w.clock.t += 5000;
  w.cast(p); w.wait(20); w.cast(p);
  assert.strictEqual(p.last("pkfish:fight").water.on, true, "back on");
});
test("v1.13 admin ⏱ water + sounds: set, bounds, bad file refused, reset; check lines", () => {
  const w = makeWorld(withSpot(tmp()), { perms: ADMIN_PERMS });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin"));
  const pg = w.page();
  w.admin(adm, "timing", { water: { on: false, amp: 999, speed: 5 } });
  let tm = pg.state(adm).timing;
  assert.strictEqual(JSON.stringify(tm.water), JSON.stringify({ on: false, amp: 250, speed: 20 }));
  w.admin(adm, "timing", { water: { reset: true } });
  assert.strictEqual(JSON.stringify(pg.state(adm).timing.water), JSON.stringify({ on: true, amp: 100, speed: 100 }));
  w.admin(adm, "timing", { sounds: { win: { file: "chime.mp3", vol: 150 } } });
  tm = pg.state(adm).timing;
  assert.strictEqual(tm.sounds.win.file, "chime.mp3"); assert.strictEqual(tm.sounds.win.vol, 100);
  w.admin(adm, "timing", { sounds: { win: { file: "../evil.js" } } });
  assert.strictEqual(pg.state(adm).timing.sounds.win.file, "chime.mp3", "bad name refused");
  w.admin(adm, "timing", { sounds: { lose: { file: "" } } });
  assert.strictEqual(pg.state(adm).timing.sounds.lose.file, "", "empty = no sound");
  assert.ok(Array.isArray(tm.soundFiles), "admin gets the sound list");
  w.admin(adm, "timing", { sounds: { reset: true } });
  assert.strictEqual(pg.state(adm).timing.sounds.win.file, "sparkle.mp3");
  w.command(adm, "fishcheck");
  assert.ok(adm.chat.some((l) => l.includes("] Sounds: cast fish-splash-small.mp3")) && adm.chat.some((l) => l.includes("Minigame water: ON")), "check lines");
});
test("v1.13 config file: bad water/sound values are cleaned", () => {
  const dir = withSpot(tmp());
  const fs = require("fs"), path = require("path");
  const f = path.join(dir, "config.json");
  const c = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {};
  c.water = { on: "yes", amp: -5, speed: "x" }; c.sounds = { win: { file: "a b.exe", vol: "loud" }, bogus: { file: "x.mp3" } };
  fs.writeFileSync(f, JSON.stringify(c));
  const w = makeWorld(dir, { perms: ADMIN_PERMS });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin"));
  const tm = w.page().state(adm).timing;
  assert.strictEqual(tm.water.amp, 20); assert.strictEqual(tm.water.speed, 100);
  assert.strictEqual(tm.sounds.win.file, "sparkle.mp3"); assert.ok(!("bogus" in tm.sounds));
});

test("v1.14 tab 🧪: FishLab page state comes in, lab actions are passed on; lab-only rank sees only the tab", () => {
  const calls = [];
  const LAB = { labPage: { show: (p) => p.accountId === "adm" || p.accountId === "lab", state: () => ({ version: "1.5.0", cfg: { model: "A" } }), act: (p, t, d) => { calls.push([p.accountId, t, d]); return { ok: true }; } } };
  const w = makeWorld(withSpot(tmp()), { perms: ADMIN_PERMS, apis: { Portkey_FishLab: LAB } });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin")), lab = w.addPlayer(makePlayer(2, "lab", "Lab")), nobody = w.addPlayer(makePlayer(3, "x", "X"));
  const pg = w.page();
  assert.strictEqual(w.api().labTab, true, "FishLab sees the tab flag");
  assert.strictEqual(pg.state(adm).lab.version, "1.5.0"); assert.strictEqual(pg.state(adm).fishOk, true);
  assert.strictEqual(pg.show(lab), true, "lab-only rank sees the page"); assert.strictEqual(pg.state(lab).fishOk, false);
  assert.strictEqual(pg.show(nobody), false); assert.strictEqual(pg.state(nobody).lab, null);
  assert.strictEqual(pg.act(lab, "lab", { t: "snd", d: { k: "start", file: "water.mp3" } }).ok, true);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(calls[0])), ["lab", "snd", { k: "start", file: "water.mp3" }]);
  assert.ok(pg.act(lab, "timing", { waitMax: 25 }).error, "lab-only rank cannot change fishing");
});
test("v1.14 no FishLab: no tab, fishing page as before", () => {
  const w = makeWorld(withSpot(tmp()), { perms: ADMIN_PERMS });
  const adm = w.addPlayer(makePlayer(1, "adm", "Admin"));
  assert.strictEqual(w.page().state(adm).lab, null);
  assert.ok(w.page().act(adm, "lab", { t: "snd" }).error);
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log(`ok - ${name}`); } catch (e) { failed++; console.log(`FAIL - ${name}\n  ${e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n  ") : e}`); }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
