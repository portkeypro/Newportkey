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
    registerItemMenu: (id, m) => { menus[id] = m; },
    unregisterItemMenu: (id) => { delete menus[id]; },
    count: (p, id) => acct(p).items[id] || 0,
    give: (p, id, n = 1) => {
      if (!catalog[id]) return { ok: false, msg: "no item" };
      const a = acct(p);
      if (opts.full) return { ok: false, msg: "bag full" };
      a.items[id] = (a.items[id] || 0) + n; return { ok: true };
    },
    take: (p, id, n = 1) => { const a = acct(p); if ((a.items[id] || 0) < n) return false; a.items[id] -= n; if (!a.items[id]) delete a.items[id]; return true; },
    addMoney: (p, n) => { const a = acct(p); a.money += n; return { ok: true, balance: a.money }; },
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
  if (opts.host !== false) apis["sixski-admin"] = { can: (p, perm) => !!(perms[p.accountId] || []).includes(perm), registerPerms: (...a) => { apis["sixski-admin"].perms = a; return 1; }, log: () => {} };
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
    addPlayer(p) { players.push(p); return p; },
    client: (ev, p, data) => clientHandlers[ev](p, JSON.stringify(data || {})),
    // ร่ายเวท · ถ้าเกี่ยวเบ็ดติดแล้วเข้ามินิเกม: ชนะให้เองหลังเล่น 5 วิ (ยกเว้น opts.autoWin === false)
    cast: (p, spell = "BasicCast") => {
      const before = p.emitted.filter((e) => e[0] === "pkfish:fight").length;
      clock.t += 1000; clientHandlers["pkfish:cast"](p, JSON.stringify({ spell }));
      if (opts.autoWin !== false && p.emitted.filter((e) => e[0] === "pkfish:fight").length > before) { clock.t += 5000; clientHandlers["pkfish:fightEnd"](p, JSON.stringify({ win: true })); }
    },
    fightEnd: (p, win) => clientHandlers["pkfish:fightEnd"](p, JSON.stringify({ win })),
    command: (p, line) => { const [cmd, ...args] = line.split(" "); (handlers.chatCommand || []).forEach((h) => h(p, `/${line}`, cmd, args)); },
    stop: () => (handlers.resourceStop || []).forEach((h) => h("Portkey_Fishing")),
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
function withSpot(dir, extra = {}) {
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ spots: [SPOT], ...extra }));
  return dir;
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "pkfish-"));

test("starts, registers api + fish items + right-click menu + perms, logs ready", () => {
  const w = makeWorld(tmp());
  assert.ok(w.api(), "api registered");
  assert.ok(w.logs.some((l) => l.includes("v1.3.0 ready")));
  const b = w.bag();
  assert.deepStrictEqual(b.cats.map((c) => c.id), ["fishing"]);
  assert.strictEqual(Object.keys(b.catalog).length, 9 * 4, "9 fish x 4 forms");
  assert.strictEqual(b.catalog.fish_carp.category, "fishing");
  assert.strictEqual(b.catalog.fish_carp_grilled.label, "ปลาคาร์พ (ย่าง)");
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
  const items = w.bag().accts.acc1.items;
  assert.strictEqual(Object.values(items).reduce((a, b) => a + b, 0), 1);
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

test("Glacius after catch freezes, Incendio grills then burns; prices follow", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(10); w.cast(p);
  const items = () => w.bag().accts.acc1.items;
  const base = Object.keys(items())[0];
  const fishId = base.replace(/^fish_/, "");
  const price = w.api().priceOf(base);
  w.cast(p, "Glacius");
  assert.deepStrictEqual(Object.keys(items()), [`fish_${fishId}_frozen`]);
  assert.strictEqual(w.api().priceOf(`fish_${fishId}_frozen`), Math.round(price * 1.2));
  w.cast(p, "Incendio");
  assert.deepStrictEqual(Object.keys(items()), [`fish_${fishId}_grilled`]);
  w.cast(p, "Incendio");
  assert.deepStrictEqual(Object.keys(items()), [`fish_${fishId}_burnt`]);
  assert.strictEqual(w.api().priceOf(`fish_${fishId}_burnt`), Math.round(price * 0.5));
  assert.strictEqual(p.last("pkfish:phase").phase, "idle", "Glacius/Incendio did not start a new cast");
});

test("Glacius after the 10s window starts a normal cast instead", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p); w.wait(10); w.cast(p);
  w.wait(11);
  w.cast(p, "Glacius");
  assert.strictEqual(p.last("pkfish:phase").phase, "wait");
  assert.ok(!Object.keys(w.bag().accts.acc1.items)[0].endsWith("_frozen"));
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
  assert.strictEqual(Object.keys(w.bag().catalog).length, 36);
});

test("/fishsell sells all fish and pays money; right-click sell one / all", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  const b = w.bag();
  b.give(p, "fish_carp", 3); b.give(p, "fish_pike_grilled", 1); b.give(p, "other_thing", 1);
  // right-click menu
  const m = b.menus.Portkey_Fishing;
  assert.strictEqual(m.list(p, "other_thing").length, 0);
  assert.strictEqual(m.list(p, "fish_carp").length, 2);
  m.run(p, "fish_carp", "sell1");
  assert.strictEqual(b.count(p, "fish_carp"), 2);
  assert.strictEqual(b.accts.acc1.money, 10);
  w.command(p, "fishsell");
  assert.strictEqual(b.count(p, "fish_carp"), 0);
  assert.strictEqual(b.count(p, "fish_pike_grilled"), 0);
  assert.strictEqual(b.accts.acc1.money, 10 + 20 + Math.round(45 * 1.5));
  assert.ok(p.chat.some((l) => l.includes("Sold 3 fish")));
  assert.strictEqual(w.api().statsOf(p).earned, b.accts.acc1.money);
  w.command(p, "fishsell");
  assert.ok(p.chat.some((l) => l.includes("No fish to sell")));
});

test("/fishbag lists fish in English (game chat has no Thai font)", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.bag().give(p, "fish_salmon_frozen", 2);
  w.command(p, "fishbag");
  assert.ok(p.chat.some((l) => l.includes("Salmon (frozen) [Rare] x2 = 132")));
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

test("fish items get their pictures (36 files) and the catch screen gets the picture", () => {
  const w = makeWorld(withSpot(tmp()));
  const b = w.bag();
  for (const [id, def] of Object.entries(b.catalog)) {
    assert.strictEqual(def.image, `fw://resources/Portkey_Fishing/ui/img/${id}.webp`, id);
    assert.ok(fs.existsSync(path.join(__dirname, "..", "ui", "img", `${id}.webp`)), id);
  }
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.command(p, "fishcheck");
  assert.ok(p.chat.join("\n").includes("Fish pictures: 9/9"));
});

test("missing picture file = no image (bag shows the emoji), /fishcheck names it", () => {
  const w = makeWorld(tmp(), { noResDir: true });
  assert.strictEqual(w.bag().catalog.fish_carp.image, "");
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.command(p, "fishcheck");
  assert.ok(/Fish pictures: 0\/9 - no picture: fish_carp/.test(p.chat.join("\n")));
});

test("/fishcheck reports every part in English, incl. spells seen", () => {
  const w = makeWorld(withSpot(tmp()));
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.cast(p, "Spell_Revelio");
  w.command(p, "fishcheck");
  const t = p.chat.join("\n");
  assert.ok(t.includes("Portkey_Fishing v1.3.0"));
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
    timing: { waitMin: 9, waitMax: 3, biteWindow: 0 },
  }));
  const w = makeWorld(dir);
  assert.strictEqual(w.api().spots().length, 1);
  assert.strictEqual(Object.keys(w.bag().catalog).length, 4, "only koi x 4 forms");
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
  assert.strictEqual(Object.keys(w.bag().accts.acc1 ? w.bag().accts.acc1.items : {}).length, 0);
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
  assert.ok(ob.model.includes("SM_Troll_Camp_Fish_A"));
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
  assert.strictEqual(f.secs, 15);
  assert.strictEqual(f.zone, 0.9);
  assert.strictEqual(f.turnMax, 3);
});

// ---------------- v1.3.0 เอฟเฟกต์ + /fishfx ----------------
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

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log(`ok - ${name}`); } catch (e) { failed++; console.log(`FAIL - ${name}\n  ${e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n  ") : e}`); }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
