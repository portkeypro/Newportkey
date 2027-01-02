// เทสจำลองเซิร์ฟ ArcaneMP สำหรับ sixski-hud/server/main.js
// รัน: node sixski-hud/test/server.test.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");

function makeWorld(dataDir, opts = {}) {
  const handlers = {}, clientHandlers = {}, exportsReg = {}, intervals = [], timeouts = [], errors = [], logs = [];
  const players = [];
  const ctx = {
    require, __dirname: path.join(__dirname, "..", "server"), process, JSON, Math, Number, String, Object, Array, Date, Map, Set, Error,
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => errors.push(a.join(" ")), error: (...a) => errors.push(a.join(" ")) },
    setInterval: (fn) => { intervals.push(fn); return intervals.length; },
    clearInterval: () => {},
    setTimeout: (fn) => { timeouts.push(fn); return fn; },
    clearTimeout: (fn) => { const i = timeouts.indexOf(fn); if (i >= 0) timeouts.splice(i, 1); },
    Events: {
      on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); },
      onClient: (n, fn) => { clientHandlers[n] = fn; },
    },
    Exports: {
      register: (name, api) => { exportsReg[name] = api; },
      get: (res, name) => (opts.apis && opts.apis[res]) || null,
    },
    PlayerManager: { getAll: () => players.slice() },
  };
  if (opts.vitals) ctx.Pvp = { getVitals: (id) => opts.vitals[id] || null };
  ctx.globalThis = ctx;
  ctx.__SXHUD_DATA_DIR = dataDir;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "server/main.js" });
  const world = {
    ctx, handlers, clientHandlers, exportsReg, errors, logs, players,
    api: () => exportsReg.api,
    tick: () => intervals.forEach((f) => f()),
    step: (n) => { for (const fn of timeouts.splice(0, n)) fn(); },
    flush: () => { while (timeouts.length) timeouts.shift()(); },
    addPlayer(p) { players.push(p); return p; },
    client: (ev, p, data) => clientHandlers[ev](p, JSON.stringify(data || {})),
    command: (p, cmd) => (handlers.chatCommand || []).forEach((h) => h(p, `/${cmd}`, cmd, [])),
    stop: () => (handlers.resourceStop || []).forEach((h) => h("sixski-hud")),
  };
  return world;
}
function makePlayer(id, accountId, nickname, extra = {}) {
  const p = { id, accountId, nickname, health: 800, maxHealth: 1000, emitted: [], chat: [], ...extra };
  p.emit = (ev, data) => p.emitted.push([ev, JSON.parse(data)]);
  p.sendChat = (t) => p.chat.push(t);
  p.last = (ev) => { for (let i = p.emitted.length - 1; i >= 0; i--) if (p.emitted[i][0] === ev) return p.emitted[i][1]; return undefined; };
  return p;
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "sxhud-"));

test("starts, registers api, logs ready", () => {
  const w = makeWorld(tmp());
  assert.ok(w.api(), "api registered");
  assert.ok(w.logs.some((l) => l.includes("v3.19.0 ready")));
  assert.deepStrictEqual(Object.keys(w.api().getConfig()).sort(), ["costV", "defLayout", "hud", "hudV", "knownSpells", "lockLayout", "mana", "regen", "starve"]);
});

test("hello sends conf, layout and full state from every source", () => {
  const apis = {
    "rp-needs": { get: () => ({ food: 61.4, water: 33.6 }) },
    "sixski-dungeon": { expOf: () => ({ lv: 4, exp: 120, need: 800, max: false }) },
    "Portkey_Dormitory": { houseOf: () => "Ravenclaw" },
    "sixski-admin": { sidOf: () => 7 },
  };
  const w = makeWorld(tmp(), { apis });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.client("sxhud:hello", p);
  assert.strictEqual(p.last("sxhud:conf").version, "3.19.0");
  const s = p.last("sxhud:state");
  assert.deepStrictEqual(s.hp, { cur: 800, max: 1000 });
  assert.deepStrictEqual(s.mp, { cur: 100, max: 100 });
  assert.deepStrictEqual(s.needs, { food: 61, water: 34 });
  assert.deepStrictEqual(s.exp, { lv: 4, cur: 120, max: 800, top: false });
  assert.strictEqual(s.house, "Ravenclaw");
  assert.strictEqual(s.id, 7);
  assert.strictEqual(s.name, "Harry");
});

test("health comes from Pvp.getVitals first", () => {
  const w = makeWorld(tmp(), { vitals: { 3: { hp: 350, max: 500, level: 5, ageMs: 100 } } });
  const p = w.addPlayer(makePlayer(3, "acc3", "Draco", { health: undefined, maxHealth: undefined }));
  w.client("sxhud:hello", p);
  assert.deepStrictEqual(p.last("sxhud:state").hp, { cur: 350, max: 500 });
  const q = w.addPlayer(makePlayer(4, "acc4", "Vincent"));
  w.client("sxhud:hello", q);
  assert.deepStrictEqual(q.last("sxhud:state").hp, { cur: 800, max: 1000 }, "falls back to player.health");
});

function fakeClock(w, start) {
  const real = Date; let t = start;
  function FD(...a) { return a.length ? new real(...a) : new real(t); }
  FD.now = () => t; FD.prototype = real.prototype;
  w.ctx.Date = FD;
  return { advance: (ms) => { t += ms; } };
}

test("missing resources give null values and log, never throw", () => {
  const w = makeWorld(tmp());
  const clock = fakeClock(w, 1000000);
  const p = w.addPlayer(makePlayer(1, "acc1", "Ron", { health: undefined }));
  w.client("sxhud:hello", p);
  const s = p.last("sxhud:state");
  assert.strictEqual(s.hp, null); assert.strictEqual(s.needs, null); assert.strictEqual(s.exp, null);
  assert.ok(!w.errors.some((e) => e.includes("cannot read health")), "no health error right after joining");
  clock.advance(31000);
  w.client("sxhud:hello", p);
  assert.ok(w.errors.some((e) => e.includes("cannot read health of Ron after 31s")), "health problem logged after 30s");
});

test("health that arrives within 30s never logs an error", () => {
  const vitals = {};
  const w = makeWorld(tmp(), { vitals });
  const clock = fakeClock(w, 1000000);
  const p = w.addPlayer(makePlayer(7, "acc7", "tnwkt", { health: undefined, maxHealth: undefined }));
  w.client("sxhud:hello", p);
  clock.advance(5000);
  vitals[7] = { hp: 900, max: 1000 };
  w.client("sxhud:hello", p);
  assert.deepStrictEqual(p.last("sxhud:state").hp, { cur: 900, max: 1000 });
  clock.advance(60000);
  w.client("sxhud:hello", p);
  assert.ok(!w.errors.some((e) => e.includes("cannot read health")), "no health error at all");
});

test("leaving and rejoining restarts the 30s wait", () => {
  const w = makeWorld(tmp());
  const clock = fakeClock(w, 1000000);
  const p = w.addPlayer(makePlayer(8, "acc8", "Luna", { health: undefined }));
  w.client("sxhud:hello", p);
  clock.advance(25000);
  (w.handlers.playerDisconnected || []).forEach((h) => h(p));
  w.client("sxhud:hello", p);
  clock.advance(10000);
  w.client("sxhud:hello", p);
  assert.ok(!w.errors.some((e) => e.includes("cannot read health")), "wait restarted after rejoin");
});

test("casting spends default and per-spell cost, remembers spells", () => {
  const w = makeWorld(tmp()); assert.strictEqual(w.api().getConfig().mana.defaultCost, 1); w.api().setConfig({ mana: { defaultCost: 10 } });
  const p = w.addPlayer(makePlayer(1, "acc1", "Hermione"));
  w.api().setConfig({ mana: { costs: { "/Game/Spell_Confringo": 25 } } });
  w.client("sxhud:cast", p, { spell: "/Game/Spell_Stupefy" });
  assert.strictEqual(w.api().getMana(p), 90);
  w.client("sxhud:cast", p, { spell: "/Game/Spell_Confringo" });
  assert.strictEqual(w.api().getMana(p), 65);
  assert.deepStrictEqual(w.api().getConfig().knownSpells, ["/Game/Spell_Stupefy", "/Game/Spell_Confringo"]);
  w.api().setConfig({ mana: { costs: { "/Game/Spell_Confringo": null } } });
  assert.deepStrictEqual(w.api().getConfig().mana.costs, {}, "null removes a per-spell cost");
});

test("v3.10.0 ใช้ไอเท็มในกระเป๋าแล้ว (skipCast): เวทที่ตามมาไม่หักมานา · หมดเวลาแล้วหักปกติ · /checkhud บอกเวทล่าสุด", () => {
  const w = makeWorld(tmp()), p = w.addPlayer(makePlayer(1, "acc1", "Luna"));
  w.client("sxhud:hello", p, {});
  const m0 = w.api().getMana(p);
  w.api().skipCast(p, 60000, "ยาเพิ่มพลังเวท");
  w.client("sxhud:cast", p, { spell: "/Game/Gameplay/Potion_Drink" });
  assert.strictEqual(w.api().getMana(p), m0, "free right after an item");
  w.api().skipCast(p, 0);
  w.client("sxhud:cast", p, { spell: "/Game/Spell_Stupefy" });
  assert.strictEqual(w.api().getMana(p), m0 - 1, "normal cost after the window");
  w.command(p, "checkhud");
  const line = p.chat.find((l) => l.includes("Last casts:"));
  assert.ok(line && line.includes("Spell_Stupefy -1") && line.includes("Potion_Drink -0 (after item, free)"), line);
  // ออกเกม = ลืม
  for (const h of w.handlers.playerDisconnected || []) h(p);
  const q = w.addPlayer(makePlayer(1, "acc1", "Luna")); w.client("sxhud:hello", q, {}); q.chat.length = 0;
  w.command(q, "checkhud");
  assert.ok(q.chat.some((l) => l.includes("Last casts: none yet")), q.chat.join("\n"));
});

test("v2.10.0 old config: default cast cost becomes 1 once, admin value after that is kept, per-spell cost kept", () => {
  const dir = tmp(), f = path.join(dir, "config.json");
  fs.writeFileSync(f, JSON.stringify({ mana: { max: 200, defaultCost: 10, costs: { A: 7 } } }));
  let m = makeWorld(dir).api().getConfig().mana;
  assert.strictEqual(m.defaultCost, 1); assert.strictEqual(m.max, 200); assert.deepStrictEqual({ ...m.costs }, { A: 7 });
  const w = makeWorld(dir); assert.strictEqual(w.api().getConfig().mana.defaultCost, 1);
  w.api().setConfig({ mana: { defaultCost: 10 } });
  assert.strictEqual(makeWorld(dir).api().getConfig().mana.defaultCost, 10);
});

test("v2.10.0 talent mana from Portkey_Skills is added to the cast cost; a broken api costs nothing", () => {
  let extra = 3; const apis = { Portkey_Skills: { castMana: (p, s) => { if (extra === "x") throw new Error("boom"); return s === "Levioso" ? extra : 0; } } };
  const w = makeWorld(tmp(), { apis }), p = w.addPlayer(makePlayer(1, "acc1", "Luna")), cast = (spell) => { w.client("sxhud:cast", p, { spell }); return w.api().getMana(p); };
  assert.strictEqual(cast("Accio"), 99); assert.strictEqual(cast("Levioso"), 95); extra = "x"; assert.strictEqual(cast("Levioso"), 94);
});

test("out of mana blocks, regen unblocks at unblockAt", () => {
  const w = makeWorld(tmp());
  const p = w.addPlayer(makePlayer(1, "acc1", "Neville"));
  w.api().setConfig({ mana: { regen: 4, unblockAt: 10, defaultCost: 10 } });
  w.api().setMana(p, 5);
  w.client("sxhud:cast", p, { spell: "x" });
  assert.strictEqual(w.api().getMana(p), 0);
  assert.strictEqual(p.last("sxhud:state").blocked, true);
  w.tick(); w.tick();
  assert.strictEqual(w.api().getMana(p), 8);
  assert.strictEqual(p.last("sxhud:state").blocked, true, "still blocked below unblockAt");
  w.tick();
  assert.strictEqual(w.api().getMana(p), 12);
  assert.strictEqual(p.last("sxhud:state").blocked, false);
  w.api().setConfig({ mana: { block: false } });
  w.api().setMana(p, 0);
  assert.strictEqual(p.last("sxhud:state").blocked, false, "block off never blocks");
});

test("regen caps at max", () => {
  const w = makeWorld(tmp());
  const p = w.addPlayer(makePlayer(1, "acc1", "Luna"));
  w.api().setMana(p, 99.5);
  w.tick(); w.tick();
  assert.strictEqual(w.api().getMana(p), 100);
});

test("data is keyed by character, not server id, and survives restart", () => {
  const dir = tmp();
  const w = makeWorld(dir);
  const a = w.addPlayer(makePlayer(5, "accX", "Ginny"));
  const b = w.addPlayer(makePlayer(6, "accX", "Fred"));
  w.api().setMana(a, 40);
  w.client("sxhud:layout", a, { look: "cloth", layout: { pos: { hp: { x: 0.1, y: 0.2 } }, sz: { hp: 150 }, scale: 30 } });
  assert.strictEqual(w.api().getMana(b), 100, "other character on same account untouched");
  w.stop(); // บันทึกทันที
  const saved = JSON.parse(fs.readFileSync(path.join(dir, "players.json"), "utf8"));
  assert.ok(saved["accX|Ginny"], "saved under account|character");
  const w2 = makeWorld(dir);
  const a2 = w2.addPlayer(makePlayer(99, "accX", "Ginny")); // id ใหม่หลังเข้าเซิร์ฟใหม่
  assert.strictEqual(w2.api().getMana(a2), 40);
  w2.client("sxhud:hello", a2);
  const l = a2.last("sxhud:layout").looks.cloth;
  assert.deepStrictEqual(l.pos.hp, { x: 0.1, y: 0.2 });
  assert.strictEqual(l.sz.hp, 150); assert.strictEqual(l.scale, 30);
});

test("layout is cleaned and reset works", () => {
  const w = makeWorld(tmp());
  const p = w.addPlayer(makePlayer(1, "a", "Cho"));
  const save = (look, layout) => w.client("sxhud:layout", p, { look, layout });
  save("cloth", { pos: { hp: { x: 9, y: -9 }, bogus: { x: 1, y: 1 } }, sz: { hp: 9999 }, len: { hp: 9999, food: 10, logo: 200, exp: 90 }, scale: 0 });
  const all = p.last("sxhud:layout"), l = all.looks.cloth;
  assert.strictEqual(all.v, 4); assert.strictEqual(all.looks.flame, undefined, "the other look keeps its default");
  assert.deepStrictEqual(l.pos.hp, { x: 1.5, y: -0.5 });
  assert.strictEqual(l.pos.bogus, undefined);
  assert.strictEqual(l.sz.hp, 300); assert.strictEqual(l.scale, 30);
  assert.deepStrictEqual(l.len, { hp: 250, food: 40, exp: 90 }, "bars have a length, the logo does not");
  save("flame", { pos: { hp: { x: 0.3, y: 0.3 } } });
  assert.deepStrictEqual(Object.keys(p.last("sxhud:layout").looks).sort(), ["cloth", "flame"], "each look keeps its own layout");
  w.client("sxhud:layout", p, { look: "cloth", reset: true });
  assert.deepStrictEqual(Object.keys(p.last("sxhud:layout").looks), ["flame"], "reset forgets only this look");
  w.client("sxhud:layout", p, { look: "flame", reset: true });
  assert.strictEqual(p.last("sxhud:layout"), null);
  save("cloth", "junk");
  assert.strictEqual(p.last("sxhud:layout"), null);
  save("constructor", { pos: {} });
  assert.ok(w.errors.some((e) => e.includes("unknown look")));
  assert.ok(w.errors.some((e) => e.includes("bad layout")), "bad layout logged");
});

test("bar name size: default 100%, clamped 50-300, kept, sent, in /checkhud", () => {
  const dir = tmp();
  const w = makeWorld(dir);
  assert.strictEqual(w.api().getConfig().hud.labelPct, 100);
  w.api().setConfig({ hud: { labelPct: 999 } });
  assert.strictEqual(w.api().getConfig().hud.labelPct, 300, "max 300");
  w.api().setConfig({ hud: { labelPct: 10 } });
  assert.strictEqual(w.api().getConfig().hud.labelPct, 50, "min 50");
  w.api().setConfig({ hud: { labelPct: 150 } });
  assert.strictEqual(w.api().getConfig().hud.scale, 100, "other hud keys kept");
  w.stop();
  const w2 = makeWorld(dir);
  assert.strictEqual(w2.api().getConfig().hud.labelPct, 150, "kept after restart");
  const p = w2.addPlayer(makePlayer(3, "acc", "Luna"));
  w2.client("sxhud:hello", p);
  assert.strictEqual(p.last("sxhud:conf").hud.labelPct, 150, "sent on join");
});

test("default HUD size is 100% and an admin-set size survives a restart", () => {
  const dir = tmp();
  const w = makeWorld(dir);
  assert.strictEqual(w.api().getConfig().hud.scale, 100, "new server starts at 100%");
  w.api().setConfig({ hud: { scale: 85 } });
  w.stop();
  const w2 = makeWorld(dir);
  assert.strictEqual(w2.api().getConfig().hud.scale, 85, "value from config.json is kept");
  const p = w2.addPlayer(makePlayer(3, "acc", "Luna"));
  w2.client("sxhud:hello", p);
  assert.strictEqual(p.last("sxhud:conf").hud.scale, 85, "sent to the player on join");
});

test("v2.4.1 admin settings are written at once (no stop needed), errors come back, /checkhud shows the file", () => {
  const dir = tmp();
  const w = makeWorld(dir);
  const r = w.api().setConfig({ starve: { downMin: 7, foodPct: 4 }, mana: { max: 150 } });
  assert.strictEqual(r.ok, true);
  const onDisk = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
  assert.strictEqual(onDisk.starve.downMin, 7, "on disk before any timer or stop");
  const w2 = makeWorld(dir); // server killed without resourceStop
  assert.strictEqual(w2.api().getConfig().starve.foodPct, 4);
  assert.strictEqual(w2.api().getConfig().mana.max, 150);
  const p = w2.addPlayer(makePlayer(3, "acc", "Luna"));
  w2.api().setConfig({ starve: { downMin: 3 } });
  w2.command(p, "checkhud");
  assert.ok(p.chat.some((l) => l.includes("Settings file:") && l.includes("saved OK")), p.chat.join("\n"));
  // บันทึกไม่ได้: config.json เป็นโฟลเดอร์
  const bad = tmp();
  fs.mkdirSync(path.join(bad, "config.json"));
  const w3 = makeWorld(bad);
  const r3 = w3.api().setConfig({ starve: { downMin: 9 } });
  assert.strictEqual(r3.ok, false);
  assert.match(r3.error, /บันทึกไฟล์ไม่ได้/);
  assert.ok(w3.errors.some((l) => l.includes("save config failed")));
  const q = w3.addPlayer(makePlayer(4, "acc2", "Neville"));
  w3.command(q, "checkhud");
  assert.ok(q.chat.some((l) => l.includes("Settings file:") && l.includes("FAIL")));
});

test("v2.5.0 hotbar: bag slots go to the HUD, /checkhotbar lists them, layout keeps the bar position", () => {
  const view = [{ slot: 0, key: "numpad1", itemId: "potion", label: "Potion", icon: "🧪", image: "fw://resources/Portkey_Bag/ui/img/p.png", count: 3, cdLeft: 1200, cdTotal: 3000 }, { slot: 1, key: "numpad2", itemId: null }, { slot: 2, key: "numpad3", itemId: null }, { slot: 3, key: "numpad4", itemId: null }, { slot: 4, key: "numpad5", itemId: null }];
  const w = makeWorld(tmp(), { apis: { Portkey_Bag: { hotView: () => view, count: () => 0 } } });
  const p = w.addPlayer(makePlayer(3, "acc", "Luna"));
  w.client("sxhud:hello", p);
  const hot = p.last("sxhud:state").hot;
  assert.strictEqual(hot.length, 5);
  assert.deepStrictEqual(hot[0], { key: "numpad1", label: "Potion", icon: "🧪", image: "fw://resources/Portkey_Bag/ui/img/p.png", count: 3, cdLeft: 1200, cdTotal: 3000 });
  assert.deepStrictEqual(hot[1], { key: "numpad2" });
  w.command(p, "checkhotbar");
  assert.ok(p.chat.some((l) => l.includes("Slot 1 [numpad1]: item x3 - ready in 2s")), p.chat.join("\n"));
  assert.ok(p.chat.some((l) => l.includes("Slot 2 [numpad2]: empty")));
  w.client("sxhud:layout", p, { look: "cloth", layout: { pos: { hot: { x: 0.5, y: 0.9 } }, sz: { hot: 120 }, len: {}, scale: 100 } });
  assert.deepStrictEqual(p.last("sxhud:layout").looks.cloth.pos.hot, { x: 0.5, y: 0.9 });
  assert.strictEqual(p.last("sxhud:layout").looks.cloth.sz.hot, 120);
  const w2 = makeWorld(tmp());
  const q = w2.addPlayer(makePlayer(4, "acc2", "Ron"));
  w2.client("sxhud:hello", q);
  assert.strictEqual(q.last("sxhud:state").hot, null, "no bag = null (bar hidden)");
  w2.command(q, "checkhotbar");
  assert.ok(q.chat.some((l) => l.includes("Hotbar: FAIL - Portkey_Bag not running")));
});

test("max level is flagged so the HUD shows MAX", () => {
  const w = makeWorld(tmp(), { apis: { "sixski-dungeon": { expOf: () => ({ lv: 50, exp: 9000, need: 9000, max: true }) } } });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.client("sxhud:hello", p);
  assert.deepStrictEqual(p.last("sxhud:state").exp, { lv: 50, cur: 9000, max: 9000, top: true });
});

test("ID and Lv tags keep their own position and size in the layout", () => {
  const w = makeWorld(tmp());
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.client("sxhud:layout", p, { look: "cloth", layout: { pos: { idtag: { x: 0.1, y: 0.9 }, lvtag: { x: 0.3, y: 0.95 } }, sz: { idtag: 150, lvtag: 9999 } } });
  const l = p.last("sxhud:layout").looks.cloth;
  assert.deepStrictEqual(l.pos.idtag, { x: 0.1, y: 0.9 }); assert.deepStrictEqual(l.pos.lvtag, { x: 0.3, y: 0.95 });
  assert.strictEqual(l.sz.idtag, 150); assert.strictEqual(l.sz.lvtag, 300);
});

test("setConfig validates and the admin page shape stays", () => {
  const w = makeWorld(tmp());
  const r = w.api().setConfig({ mana: { max: -5, regen: "abc" }, hud: { pos: "zz", scale: 9999, hideAllNative: false } });
  assert.strictEqual(r.ok, true);
  const c = w.api().getConfig();
  assert.strictEqual(c.mana.max, 1); assert.strictEqual(c.mana.regen, 1);
  assert.strictEqual(c.hud.pos, "bl", "default is bottom-left"); assert.strictEqual(c.hud.scale, 300); assert.strictEqual(c.hud.hideAllNative, true, "game UI is always hidden (no switch)");
  for (const k of ["max", "regen", "defaultCost", "costs", "block", "unblockAt"]) assert.ok(k in c.mana, `mana.${k}`);
  for (const k of ["pos", "x", "y", "scale", "showId", "hideAllNative", "hideNativeHealth"]) assert.ok(k in c.hud, `hud.${k}`);
});

test("setConfig pushes new conf to everyone", () => {
  const w = makeWorld(tmp());
  const p = w.addPlayer(makePlayer(1, "a", "Dean"));
  w.api().setConfig({ hud: { showId: false } });
  assert.strictEqual(p.last("sxhud:conf").hud.showId, false);
});

test("/checkhud reports OK and FAIL lines in English and asks client", () => {
  const w = makeWorld(tmp(), { apis: { "rp-needs": { get: () => ({ food: 50, water: 50 }) } } });
  const p = w.addPlayer(makePlayer(1, "a", "Seamus"));
  w.command(p, "checkhud");
  const text = p.chat.join("\n");
  assert.ok(/HP \(game\): OK 800\/1000/.test(text));
  assert.ok(/FOOD\/WATER \(rp-needs\): OK 50\/50/.test(text));
  assert.ok(/EXP \(sixski-dungeon\): FAIL/.test(text));
  assert.ok(!/[\u0E00-\u0E7F]/.test(text), "no Thai in chat");
  assert.ok(p.last("sxhud:diag"), "client asked for its part");
  w.client("sxhud:diag", p, { lines: ["HUD page: OK"] });
  assert.ok(p.chat.some((l) => l.includes("client: HUD page: OK")));
});

test("/hudedit and /hudreset; other commands ignored", () => {
  const w = makeWorld(tmp());
  const p = w.addPlayer(makePlayer(1, "a", "Lee"));
  w.command(p, "hudedit");
  assert.deepStrictEqual(p.last("sxhud:edit"), { on: true });
  w.command(p, "HUDRESET");
  assert.strictEqual(p.last("sxhud:layout"), null);
  const n = p.chat.length;
  w.command(p, "tp");
  assert.strictEqual(p.chat.length, n, "does not answer other resources' commands");
});

test("/hudsetdefault: admin layout becomes everyone's default, survives restart, admin menu can clear it", () => {
  const dir = tmp();
  let allow = false;
  const apis = { "sixski-admin": { can: (p, perm) => allow && perm === "needsCfg" } };
  const w = makeWorld(dir, { apis });
  const admin = w.addPlayer(makePlayer(1, "a1", "Admin")), other = w.addPlayer(makePlayer(2, "a2", "Ron")), own = w.addPlayer(makePlayer(3, "a3", "Mine"));
  w.client("sxhud:layout", own, { look: "cloth", layout: { pos: { hp: { x: 0.5, y: 0.5 } } } });
  const lay = { pos: { hp: { x: 0.2, y: 0.8 }, idtag: { x: 0.01, y: 0.01 } }, sz: { lvtag: 120 }, len: { exp: 90 }, scale: 30 };
  w.command(admin, "hudsetdefault");
  assert.ok(/No permission/.test(admin.chat.pop()), "non-admin refused");
  assert.strictEqual(w.api().getConfig().defLayout, null);
  allow = true;
  w.command(admin, "hudsetdefault");
  assert.ok(/no saved layout/.test(admin.chat.pop()), "needs a saved layout first");
  w.client("sxhud:layout", admin, { look: "cloth", layout: lay });
  w.command(admin, "hudsetdefault");
  assert.ok(/default layout for everyone/.test(admin.chat.pop()));
  assert.deepStrictEqual(other.last("sxhud:layout").looks.cloth.pos.hp, { x: 0.2, y: 0.8 }, "online player without own layout gets it now");
  assert.deepStrictEqual(own.last("sxhud:layout").looks.cloth.pos.hp, { x: 0.5, y: 0.5 }, "own layout kept");
  w.command(own, "hudreset");
  assert.deepStrictEqual(own.last("sxhud:layout").looks.cloth.pos.hp, { x: 0.2, y: 0.8 }, "/hudreset falls back to the server default");
  w.flush();
  const w2 = makeWorld(dir, { apis });
  const late = w2.addPlayer(makePlayer(4, "a4", "Late"));
  w2.client("sxhud:hello", late);
  assert.strictEqual(late.last("sxhud:layout").looks.cloth.sz.lvtag, 120, "survives restart");
  w2.api().setConfig({ hud: { scale: 80 } });
  assert.ok(w2.api().getConfig().defLayout, "other settings keep it");
  w2.api().setConfig({ defLayout: null });
  assert.strictEqual(w2.api().getConfig().defLayout, null);
  assert.strictEqual(late.last("sxhud:layout"), null, "cleared and pushed");
});

test("v2.5.1 lock: everyone gets the admin layout, players cannot change it, admin still can, survives restart", () => {
  const dir = tmp();
  const admins = new Set([1]);
  const apis = { "sixski-admin": { can: (p, perm) => perm === "needsCfg" && admins.has(p.id) } };
  const w = makeWorld(dir, { apis });
  const admin = w.addPlayer(makePlayer(1, "a1", "Admin")), ron = w.addPlayer(makePlayer(2, "a2", "Ron"));
  w.client("sxhud:layout", ron, { look: "cloth", layout: { pos: { hp: { x: 0.5, y: 0.5 } } } });
  const r0 = w.api().setConfig({ defLayoutFrom: "me" }, admin);
  assert.strictEqual(r0.ok, false); assert.ok(/hudedit/.test(r0.error), "admin without a layout is told how");
  w.client("sxhud:layout", admin, { look: "cloth", layout: { pos: { hp: { x: 0.1, y: 0.9 } }, sz: { hot: 80 } } });
  assert.strictEqual(w.api().setConfig({ defLayoutFrom: "me" }, admin).ok, true);
  assert.deepStrictEqual(w.api().getConfig().defLayout.looks.cloth.pos.hp, { x: 0.1, y: 0.9 }, "admin menu button sets the default");
  assert.deepStrictEqual(ron.last("sxhud:layout").looks.cloth.pos.hp, { x: 0.5, y: 0.5 }, "not locked yet: own layout kept");
  assert.strictEqual(w.api().setConfig({ lockLayout: true }).ok, true);
  assert.deepStrictEqual(ron.last("sxhud:layout").looks.cloth.pos.hp, { x: 0.1, y: 0.9 }, "locked: pushed the admin layout now");
  assert.deepStrictEqual(admin.last("sxhud:layout").looks.cloth.pos.hp, { x: 0.1, y: 0.9 }, "admin sees own layout");
  const before = ron.emitted.length;
  w.command(ron, "hudedit");
  assert.ok(/locked by admin/.test(ron.chat.pop()), "/hudedit refused");
  assert.ok(!ron.emitted.slice(before).some(([e]) => e === "sxhud:edit"), "edit mode not opened");
  w.command(ron, "hudreset");
  assert.ok(/locked by admin/.test(ron.chat.pop()), "/hudreset refused");
  w.client("sxhud:layout", ron, { look: "cloth", layout: { pos: { hp: { x: 0.7, y: 0.7 } } } });
  assert.deepStrictEqual(ron.last("sxhud:layout").looks.cloth.pos.hp, { x: 0.1, y: 0.9 }, "change refused, admin layout sent back");
  assert.ok(w.errors.some((e) => e.includes("refused: layout is locked")), "logged");
  w.command(admin, "hudedit");
  assert.ok(admin.last("sxhud:edit").on, "admin can still edit");
  w.client("sxhud:hello", ron);
  w.command(ron, "checkhud");
  assert.ok(ron.chat.some((l) => l.includes("Layout lock: ON")), "/checkhud shows the lock");
  assert.ok(ron.chat.some((l) => l.includes("admin layout (LOCKED by admin)")));
  w.api().setConfig({ hud: { scale: 90 } });
  assert.strictEqual(w.api().getConfig().lockLayout, true, "other settings keep the lock");
  w.flush();
  const w2 = makeWorld(dir, { apis });
  const ron2 = w2.addPlayer(makePlayer(2, "a2", "Ron"));
  w2.client("sxhud:hello", ron2);
  assert.strictEqual(w2.api().getConfig().lockLayout, true, "lock survives restart");
  assert.deepStrictEqual(ron2.last("sxhud:layout").looks.cloth.pos.hp, { x: 0.1, y: 0.9 });
  w2.api().setConfig({ lockLayout: false });
  assert.deepStrictEqual(ron2.last("sxhud:layout").looks.cloth.pos.hp, { x: 0.5, y: 0.5 }, "unlock: own layout comes back (never deleted)");
});

test("/hudsetdefault without sixski-admin says why", () => {
  const w = makeWorld(tmp());
  const p = w.addPlayer(makePlayer(1, "a", "Lee"));
  w.command(p, "hudsetdefault");
  assert.ok(/sixski-admin not running/.test(p.chat.pop()));
  assert.ok(w.errors.some((e) => e.includes("denied")), "logged");
});

test("hidden flag saved per character", () => {
  const w = makeWorld(tmp());
  const p = w.addPlayer(makePlayer(1, "a", "Katie"));
  w.client("sxhud:hidden", p, { hidden: true });
  assert.strictEqual(p.last("sxhud:state").hidden, true);
});

test("state only re-sent when it changes", () => {
  const w = makeWorld(tmp());
  const p = w.addPlayer(makePlayer(1, "a", "Oliver"));
  w.tick();
  const n = p.emitted.filter((e) => e[0] === "sxhud:state").length;
  w.tick(); w.tick();
  assert.strictEqual(p.emitted.filter((e) => e[0] === "sxhud:state").length, n);
  p.health = 500; w.tick();
  assert.strictEqual(p.last("sxhud:state").hp.cur, 500);
});

test("broken config file is logged and kept", () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "config.json"), "{ not json");
  const w = makeWorld(dir);
  assert.ok(w.errors.some((e) => e.includes("read config.json failed")));
  assert.strictEqual(w.api().getConfig().mana.max, 100);
});

test("api take/addMana/refill", () => {
  const w = makeWorld(tmp());
  const p = w.addPlayer(makePlayer(1, "a", "Angelina"));
  assert.strictEqual(w.api().take(p, 30), true);
  assert.strictEqual(w.api().take(p, 80), false);
  assert.strictEqual(w.api().getMana(p), 70);
  assert.strictEqual(w.api().addMana(p, 500), 100);
  w.api().setMana(p, 0); w.api().refill(p);
  assert.strictEqual(w.api().getMana(p), 100);
});

// ---------------------------------------------------------------------
// v2.3.1 หิว / กระหาย → เลือดลด → ล้ม → ฟื้นที่โรงพยาบาล
// ---------------------------------------------------------------------
function starveWorld(dir, needs, opts = {}) {
  const added = [];
  const apis = {
    "rp-needs": { get: () => ({ ...needs }), add: (p, kind, n) => { added.push([kind, n]); needs[kind] += n; } },
    "sixski-admin": { can: () => opts.admin !== false },
    ...(opts.apis || {}),
  };
  const w = makeWorld(dir, { apis });
  w.added = added;
  return w;
}
function bodyPlayer(id, acc, name, extra = {}) {
  const p = makePlayer(id, acc, name, { health: 1000, maxHealth: 1000, connected: true, ...extra });
  p.calls = [];
  p.rag = false;
  p.setHealth = (n) => { p.calls.push(["setHealth", n]); p.health = n === "max" ? p.maxHealth : n; };
  p.setHealthRecovery = (on) => p.calls.push(["recovery", on]);
  p.setRagdoll = (on) => { p.calls.push(["ragdoll", on]); p.rag = on; };
  p.isRagdoll = () => p.rag;
  p.teleport = (x, y, z, o) => { p.calls.push(["teleport", Math.round(x), Math.round(y), Math.round(z)]); return 1; };
  p.travelToMap = (m, o) => { p.calls.push(["travelToMap", m]); return 1; };
  p.area = "Overland";
  p.location = () => ({ x: 100, y: 200, z: 300, yaw: 90, areaId: p.area });
  p.has = (...c) => p.calls.some((x) => JSON.stringify(x) === JSON.stringify(c));
  return p;
}
const arrived = (w, p, req, status) => (w.handlers.playerTeleportCompleted || []).forEach((h) => h(p, req, status, {}));
const seconds = (w, n) => { for (let i = 0; i < n; i++) w.tick(); };

test("food at 0 takes 2% max HP every 10s and stops health recovery", () => {
  const needs = { food: 0, water: 50 };
  const w = starveWorld(tmp(), needs);
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Ron"));
  seconds(w, 10);
  assert.ok(p.has("setHealth", 980), JSON.stringify(p.calls));
  assert.ok(p.has("recovery", false));
  assert.ok(!p.chat.some((c) => /starving|thirsty/.test(c)), "v3.2.0 no hunger/thirst message");
  assert.strictEqual(p.last("sxhud:state").starve, "food");
  seconds(w, 10);
  assert.ok(p.has("setHealth", 960));
});

test("food and water both at 0 take 4%, eating gives recovery back", () => {
  const needs = { food: 0, water: 0 };
  const w = starveWorld(tmp(), needs);
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Ron"));
  seconds(w, 10);
  assert.ok(p.has("setHealth", 960));
  needs.food = 40; needs.water = 40;
  seconds(w, 10);
  assert.ok(p.has("recovery", true), "recovery back on");
  assert.strictEqual(p.last("sxhud:state").starve, "");
});

test("full needs never touch health", () => {
  const w = starveWorld(tmp(), { food: 50, water: 50 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Neville"));
  seconds(w, 60);
  assert.ok(!p.calls.some((c) => c[0] === "setHealth"), JSON.stringify(p.calls));
});

test("health running out: ragdoll for 5 min, then hospital with 30% HP and food/water 30", () => {
  const needs = { food: 0, water: 0 };
  const w = starveWorld(tmp(), needs);
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Seamus", { health: 30 }));
  p.location = () => ({ x: 5000, y: 6000, z: 700, yaw: 45, areaId: "Overland" });
  w.command(p, "sethospital");
  assert.ok(p.chat.some((c) => c.includes("Hospital saved: x 5000, y 6000, z 700")), p.chat.join("|"));
  p.location = () => ({ x: 1, y: 2, z: 3, yaw: 0, areaId: "Overland" });
  seconds(w, 10);
  assert.ok(p.has("ragdoll", true) && p.has("setHealth", 1), JSON.stringify(p.calls));
  assert.strictEqual(p.last("sxhud:state").down, 300);
  p.rag = false; // หลุดเอง (เช่นเปลี่ยนแมพ) ต้องถูกใส่กลับ
  seconds(w, 5);
  assert.strictEqual(p.rag, true, "ragdoll put back");
  const before = p.calls.filter((c) => c[0] === "setHealth").length;
  seconds(w, 120);
  assert.strictEqual(p.calls.filter((c) => c[0] === "setHealth").length, before, "no hunger damage while down");
  seconds(w, 174);
  assert.ok(!p.has("ragdoll", false), "still down before 5 min");
  seconds(w, 1);
  assert.ok(!p.has("ragdoll", false), "v3.15.0: does not stand up where they fell");
  assert.strictEqual(p.last("sxhud:dim").on, true, "black first");
  w.step(99);
  assert.ok(p.has("teleport", 5000, 6000, 700) && !p.has("ragdoll", false), "moved while lying");
  arrived(w, p, 1, 0);
  assert.ok(p.has("ragdoll", false), "stands at the hospital");
  w.flush();
  assert.strictEqual(p.last("sxhud:dim").on, false, "screen back");
  assert.ok(p.has("teleport", 5000, 6000, 700), JSON.stringify(p.calls));
  assert.ok(p.has("setHealth", 300), "v2.3.1: wake with 30% HP");
  assert.deepStrictEqual(w.added, [["food", 30], ["water", 30]]);
  assert.ok(p.has("recovery", true));
  assert.strictEqual(p.last("sxhud:state").down, 0);
});

const nearWake = (dir = tmp()) => {
  const w = starveWorld(dir, { food: 0, water: 0 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Seamus", { health: 10 }));
  w.command(p, "sethospital"); w.api().setConfig({ starve: { downMin: 1 } });
  seconds(w, 10); w.flush(); seconds(w, 60);
  return { w, p };
};
test("v3.15.0 game refuses to move a lying body: stands up in the dark, tries again, screen always comes back", () => {
  const { w, p } = nearWake();
  w.step(99); arrived(w, p, 1, 4);
  assert.ok(p.has("ragdoll", false));
  assert.strictEqual(p.last("sxhud:dim").on, true, "still dark");
  w.flush();
  assert.strictEqual(p.calls.filter((c) => c[0] === "teleport").length, 2, JSON.stringify(p.calls));
  assert.ok(p.has("setHealth", 300));
  assert.strictEqual(p.last("sxhud:dim").on, false);
  assert.ok(w.errors.some((e) => e.includes("status 4")));
});
test("v3.15.0 ticks while moving do nothing twice; admin revive on the way ends it", () => {
  const { w, p } = nearWake();
  assert.strictEqual(w.api().isDown(p), true);
  seconds(w, 3);
  assert.strictEqual(p.emitted.filter((e) => e[0] === "sxhud:dim").length, 1);
  assert.strictEqual(w.api().wake(p, { here: true }), true);
  assert.strictEqual(w.api().isDown(p), false);
  w.flush();
  assert.ok(!p.calls.some((c) => c[0] === "teleport"));
  assert.strictEqual(p.last("sxhud:dim").on, false);
});
test("v3.15.0 leaving on the way: rejoin still goes to the hospital", () => {
  const dir = tmp(), { w, p } = nearWake(dir);
  (w.handlers.playerDisconnected || []).forEach((h) => h(p)); p.connected = false;
  w.stop();
  const w2 = starveWorld(dir, { food: 0, water: 0 });
  const q = w2.addPlayer(bodyPlayer(9, "acc1", "Seamus"));
  seconds(w2, 1); w2.flush();
  assert.ok(q.calls.some((c) => c[0] === "teleport"), JSON.stringify(q.calls));
});

test("down time is kept with the character across a rejoin", () => {
  const dir = tmp();
  const needs = { food: 0, water: 0 };
  const w = starveWorld(dir, needs);
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Dean", { health: 10 }));
  seconds(w, 10);
  seconds(w, 60);
  (w.handlers.playerDisconnected || []).forEach((h) => h(p));
  w.stop();
  const w2 = starveWorld(dir, needs);
  const q = w2.addPlayer(bodyPlayer(99, "acc1", "Dean"));
  w2.client("sxhud:hello", q);
  assert.ok(Math.abs(q.last("sxhud:state").down - 240) <= 1, `left ${q.last("sxhud:state").down}`);
  assert.ok(q.has("recovery", false));
  w2.flush();
  assert.ok(q.has("ragdoll", true), "lies down again after joining");
});

test("v2.6 faint takes EXP (default 50), stops at 0 and keeps level, 0 = off, no dungeon = logged", () => {
  const mk = (exp) => { const lv = { exp, calls: [] }; return { lv, api: { "sixski-dungeon": { expOf: () => ({ lv: 3, exp: lv.exp, need: 500, max: false }), addExp: (p, n, why) => { lv.calls.push([n, why]); lv.exp += n; } } } }; };
  const a = mk(300), w = starveWorld(tmp(), { food: 0, water: 0 }, { apis: a.api });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Neville", { health: 10 }));
  assert.strictEqual(w.api().getConfig().starve.expLoss, 50);
  seconds(w, 10);
  assert.deepStrictEqual(a.lv.calls, [[-50, "faint"]]);
  assert.ok(p.chat.some((c) => c.includes("cost you 50 EXP")));
  const b = mk(20), w2 = starveWorld(tmp(), { food: 0, water: 0 }, { apis: b.api });
  w2.api().setConfig({ starve: { expLoss: 100 } });
  w2.addPlayer(bodyPlayer(1, "acc1", "Seamus", { health: 10 })); seconds(w2, 10);
  assert.deepStrictEqual(b.lv.calls, [[-20, "faint"]], "only what is left in this level");
  const c = mk(0), w3 = starveWorld(tmp(), { food: 0, water: 0 }, { apis: c.api });
  w3.addPlayer(bodyPlayer(1, "acc1", "Dean", { health: 10 })); seconds(w3, 10);
  assert.deepStrictEqual(c.lv.calls, [], "0 EXP = nothing to take");
  const d = mk(300), w4 = starveWorld(tmp(), { food: 0, water: 0 }, { apis: d.api });
  w4.api().setConfig({ starve: { expLoss: 0 } });
  w4.addPlayer(bodyPlayer(1, "acc1", "Ron", { health: 10 })); seconds(w4, 10);
  assert.deepStrictEqual(d.lv.calls, [], "0 = off");
  const w5 = starveWorld(tmp(), { food: 0, water: 0 });
  const q = w5.addPlayer(bodyPlayer(1, "acc1", "Ginny", { health: 10 })); seconds(w5, 10);
  assert.ok(q.has("ragdoll", true), "still faints");
  assert.ok(w5.errors.some((e) => e.includes("cannot take 50 EXP")), w5.errors.join("|"));
});

test("v2.7.0 chat off: no [HUD] hunger / faint / EXP messages, still faints; /checkhud still answers", () => {
  const w = starveWorld(tmp(), { food: 50, water: 0 });
  assert.strictEqual(w.api().getConfig().starve.chat, true, "on by default");
  w.api().setConfig({ starve: { chat: false } });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Luna", { health: 10 }));
  seconds(w, 10);
  assert.ok(p.has("ragdoll", true), "still faints");
  assert.ok(!p.chat.some((c) => /thirsty|collapsed|EXP/.test(c)), p.chat.join("|"));
  w.command(p, "checkhud");
  assert.ok(p.chat.some((c) => c.includes("chat messages OFF")));
});

test("v3.9.1 restart chat preview: same author and colour as Portkey_Status, not [HUD]", () => {
  const st = fs.readFileSync(path.join(__dirname, "..", "..", "Portkey_Status", "server", "main.js"), "utf8").match(/author: "[^"]+", color: 0x\w+/)[0];
  assert.ok(fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8").includes(`{ ${st} }`), st);
});

test("no hospital set: wakes where they fell and logs it", () => {
  const w = starveWorld(tmp(), { food: 0, water: 0 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Lavender", { health: 10 }));
  w.api().setConfig({ starve: { downMin: 1 } });
  seconds(w, 10);
  seconds(w, 60);
  w.flush();
  assert.ok(p.has("ragdoll", false));
  assert.ok(!p.calls.some((c) => c[0] === "teleport" || c[0] === "travelToMap"));
  assert.ok(w.errors.some((e) => e.includes("hospital point is not set")), w.errors.join("|"));
});

test("hospital from a dungeon uses map travel to Overland", () => {
  const w = starveWorld(tmp(), { food: 0, water: 0 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Parvati", { health: 10 }));
  w.command(p, "sethospital");
  w.api().setConfig({ starve: { downMin: 1 } });
  p.area = "Azkaban_Dungeon";
  seconds(w, 70);
  w.flush();
  assert.ok(p.has("travelToMap", "/Game/Levels/Overland/Overland"), JSON.stringify(p.calls));
});

test("v3.19.0 per-spell mana by short name: old full-name values keep working and move to the short name", () => {
  const w = makeWorld(tmp()), p = w.addPlayer(makePlayer(1, "acc1", "Hermione")), D = (n) => `/Game/X/DA_${n}SpellRecord.DA_${n}SpellRecord`;
  w.api().setConfig({ mana: { defaultCost: 5, costs: { [D("Accio")]: 7, [D("Levioso")]: 2 } } });
  assert.deepStrictEqual({ ...w.api().spellCosts().costs }, { accio: 7, levioso: 2 }); assert.strictEqual(w.api().spellCosts().central, 5);
  assert.ok(w.api().setSpellCosts({ accio: 9, expulso: 12, levioso: null }).ok);
  assert.deepStrictEqual({ ...w.api().getConfig().mana.costs }, { accio: 9, expulso: 12 });
  const cost = (n) => { const a = w.api().getMana(p); w.client("sxhud:cast", p, { spell: D(n) }); return a - w.api().getMana(p); };
  assert.deepStrictEqual([cost("Accio"), cost("Expulso"), cost("Levioso")], [9, 12, 5]);
  assert.ok(w.api().setSpellCosts({ "": 3, crucio: -1, imperius: "x" }).ok); assert.deepStrictEqual(Object.keys(w.api().getConfig().mana.costs), ["accio", "expulso"]);
});
test("v3.19.0 admin menu: layout drawn by the admin goes to everyone only after DONE, and only from that button", () => {
  let allow = true;
  const w = makeWorld(tmp(), { apis: { "sixski-admin": { can: (x, k) => allow && k === "needsCfg" && x.accountId === "a1" } } });
  const a = w.addPlayer(makePlayer(1, "a1", "Admin")), o = w.addPlayer(makePlayer(2, "a2", "Ron"));
  const lay = (x) => w.client("sxhud:layout", a, { look: "cloth", layout: { pos: { hp: { x, y: 0.8 } } } });
  lay(0.1); w.client("sxhud:editDone", a, {}); assert.strictEqual(w.api().getConfig().defLayout, null, "own /hudedit stays own");
  w.api().editForAll(a); assert.strictEqual(a.last("sxhud:edit").on, true);
  lay(0.3); assert.strictEqual(w.api().getConfig().defLayout, null, "not while dragging"); lay(0.4);
  w.client("sxhud:editDone", a, {}); assert.strictEqual(o.last("sxhud:layout").looks.cloth.pos.hp.x, 0.4); assert.match(a.last("sxhud:note").text, /ทุกคน/);
  w.client("sxhud:editDone", o, {}); w.api().editForAll(a); allow = false; lay(0.6); w.client("sxhud:editDone", a, {});
  assert.strictEqual(w.api().getConfig().defLayout.looks.cloth.pos.hp.x, 0.4, "rank lost meanwhile = refused");
});
test("v3.19.0 admin menu: wake-up point = where the admin stands; coordinates from the page are ignored", () => {
  const w = makeWorld(tmp()), a = w.addPlayer(makePlayer(1, "a1", "Admin"));
  a.location = () => ({ x: 10, y: 20, z: 30, yaw: 90, areaId: "Overland" });
  assert.ok(w.api().setConfig({ starve: { hospitalFrom: "me" } }, a).ok); assert.deepStrictEqual({ ...w.api().getConfig().starve.hospital }, { x: 10, y: 20, z: 30, yaw: 90 });
  w.api().setConfig({ starve: { hospital: { x: 1, y: 1, z: 1 } } }, a); assert.strictEqual(w.api().getConfig().starve.hospital.x, 10);
  a.location = () => ({ x: 1, y: 2, z: 3, yaw: 0, areaId: "RoR" }); const r = w.api().setConfig({ starve: { hospitalFrom: "me", downMin: 9 } }, a);
  assert.strictEqual(r.ok, false); assert.strictEqual(w.api().getConfig().starve.downMin, 5); assert.ok(!("hospitalFrom" in w.api().getConfig().starve));
});
test("/sethospital needs admin and the open world", () => {
  const w = starveWorld(tmp(), { food: 50, water: 50 }, { admin: false });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Crabbe"));
  w.command(p, "sethospital");
  assert.strictEqual(w.api().getConfig().starve.hospital, null);
  assert.ok(w.errors.some((e) => e.includes("/sethospital denied")));
  const w2 = starveWorld(tmp(), { food: 50, water: 50 });
  const q = w2.addPlayer(bodyPlayer(1, "acc1", "Goyle"));
  q.area = "Azkaban_Dungeon";
  w2.command(q, "sethospital");
  assert.strictEqual(w2.api().getConfig().starve.hospital, null);
  assert.ok(q.chat.some((c) => c.includes("must be in the open world")));
});

test("admin settings: change numbers, keep hospital, clear hospital, turn off", () => {
  const needs = { food: 0, water: 50 };
  const w = starveWorld(tmp(), needs);
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Katie"));
  w.command(p, "sethospital");
  w.api().setConfig({ starve: { foodPct: 5, everySec: 5 } });
  const c = w.api().getConfig().starve;
  assert.strictEqual(c.foodPct, 5); assert.strictEqual(c.everySec, 5);
  assert.ok(c.hospital && c.hospital.x === 100, "hospital kept");
  w.api().setConfig({ starve: { hospital: { x: 1, y: 1, z: 1 } } });
  assert.strictEqual(w.api().getConfig().starve.hospital.x, 100, "menu cannot move the hospital");
  w.api().setConfig({ starve: { hospital: null } });
  assert.strictEqual(w.api().getConfig().starve.hospital, null);
  seconds(w, 5);
  assert.ok(p.has("setHealth", 950));
  w.api().setConfig({ starve: { on: false } });
  assert.ok(p.has("recovery", true), "turning off gives recovery back");
  const n = p.calls.length;
  seconds(w, 20);
  assert.ok(!p.calls.slice(n).some((x) => x[0] === "setHealth"));
});

test("v2.3.1: old saved reviveHpPct 50 is ignored, wake at 30% HP", () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ starve: { reviveHpPct: 50 } }));
  const w = starveWorld(dir, { food: 0, water: 0 });
  assert.strictEqual(w.api().getConfig().starve.wakeHpPct, 30);
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Seamus", { health: 30 }));
  seconds(w, 10); seconds(w, 300); w.flush();
  assert.ok(p.has("setHealth", 300), JSON.stringify(p.calls));
  assert.deepStrictEqual(w.added, [["food", 30], ["water", 30]]);
});

test("v3.13.0: /checkhud tells when rp-needs still has the old faint", () => {
  const old = makeWorld(tmp(), { apis: { "rp-needs": { get: () => ({ food: 50, water: 50 }), setFaintSuppressed() {} } } });
  const p = old.addPlayer(makePlayer(1, "a", "Seamus"));
  old.command(p, "checkhud");
  assert.ok(p.chat.some((c) => c.includes("Food / water: FAIL - rp-needs is older than 1.10.0")), p.chat.join("|"));
  const w = makeWorld(tmp(), { apis: { "rp-needs": { get: () => ({ food: 50, water: 50 }) } } });
  const q = w.addPlayer(makePlayer(1, "a", "Seamus"));
  w.command(q, "checkhud");
  assert.ok(q.chat.some((c) => c.includes("Food / water: OK")), q.chat.join("|"));
});

test("api.wake revives a downed player now", () => {
  const w = starveWorld(tmp(), { food: 0, water: 0 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Oliver", { health: 10 }));
  seconds(w, 10);
  assert.strictEqual(w.api().isDown(p), true);
  assert.strictEqual(w.api().wake(p), true);
  assert.strictEqual(w.api().isDown(p), false);
  assert.ok(p.has("ragdoll", false));
});

test("v2.3.3: admin wake (here) stands up in place with full HP, no hospital warp", () => {
  const w = starveWorld(tmp(), { food: 0, water: 0 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Oliver", { health: 10 }));
  p.location = () => ({ x: 1, y: 2, z: 3, yaw: 0, areaId: "Overland" });
  w.command(p, "sethospital");
  seconds(w, 10);
  assert.strictEqual(w.api().wake(p, { here: true }), true);
  w.flush();
  assert.ok(!p.has("teleport", 1, 2, 3), "no hospital warp");
  assert.ok(p.has("setHealth", 1000), JSON.stringify(p.calls));
  assert.ok(p.chat.some((c) => c.includes("An admin revived you.")));
  assert.strictEqual(w.api().wake(p, { here: true }), false, "not down any more");
});

test("v2.3.4: admin wake (here) = stand up, full HP, food/water NOW (no 3s wait), label gone, no re-collapse", () => {
  const needs = { food: 0, water: 0 };
  const w = starveWorld(tmp(), needs);
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Oliver", { health: 10 }));
  seconds(w, 10);
  assert.strictEqual(w.api().isDown(p), true);
  assert.strictEqual(w.api().wake(p, { here: true }), true);
  // ก่อนรอ timeout ใด ๆ
  assert.ok(p.has("ragdoll", false));
  assert.ok(p.has("setHealth", 1000), JSON.stringify(p.calls));
  assert.deepStrictEqual(w.added, [["food", 30], ["water", 30]]);
  assert.strictEqual(p.last("sxhud:state").down, 0, "countdown label gone at once");
  assert.ok(p.chat.some((c) => c.includes("An admin revived you.")));
  // อาหาร/น้ำกลับเป็น 0 อีก (เช่น rp-needs ยังไม่อัปเดต): 10 วิแรกไม่ลดเลือด ไม่สลบซ้ำ
  needs.food = 0; needs.water = 0; p.health = 1;
  const before = p.calls.filter((c) => c[0] === "setHealth").length;
  seconds(w, 12);
  assert.strictEqual(w.api().isDown(p), false, "not down again during grace");
  assert.strictEqual(p.calls.filter((c) => c[0] === "setHealth").length, before, "no hunger damage during grace");
  w.flush(); // ใส่เลือดเต็มซ้ำหลังลุก
  assert.ok(p.calls.filter((c) => c[0] === "setHealth" && c[1] === 1000).length >= 2);
  // พ้นช่วงกันแล้ว ระบบหิวกลับมาทำงานปกติ
  p.health = 1;
  seconds(w, 20);
  assert.strictEqual(w.api().isDown(p), true, "hunger works again after grace");
});

test("v2.3.4: timed-out collapse still goes to hospital, also protected right after waking", () => {
  const needs = { food: 0, water: 0 };
  const w = starveWorld(tmp(), needs);
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Seamus", { health: 10 }));
  p.location = () => ({ x: 5, y: 6, z: 7, yaw: 0, areaId: "Overland" });
  w.command(p, "sethospital");
  seconds(w, 10); seconds(w, 300);
  seconds(w, 2);
  w.flush();
  needs.food = 0; needs.water = 0; p.health = 1;
  seconds(w, 2); // เพิ่งตื่น: ต้องไม่สลบซ้ำ
  assert.strictEqual(w.api().isDown(p), false);
  assert.ok(p.has("teleport", 5, 6, 7));
  assert.ok(p.chat.some((c) => c.includes("You woke up at the hospital.")));
});

test("old ArcaneMP without setRagdoll logs instead of crashing", () => {
  const w = starveWorld(tmp(), { food: 0, water: 0 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Cormac", { health: 10 }));
  delete p.setRagdoll;
  seconds(w, 10);
  assert.ok(w.errors.some((e) => e.includes("player.setRagdoll is not available")), w.errors.join("|"));
  assert.strictEqual(w.api().isDown(p), true);
});

/** /checkhud shows hunger and hospital lines */
test("/checkhud shows hunger and hospital lines", () => {
  const w = starveWorld(tmp(), { food: 0, water: 50 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Ginny"));
  seconds(w, 10);
  w.command(p, "checkhud");
  assert.ok(p.chat.some((c) => c.includes("Hunger damage: ON every 10s") && c.includes("losing HP (food)")), p.chat.join("|"));
  assert.ok(p.chat.some((c) => c.includes("Hospital: NOT SET")));
});

// v2.7.0 ฟื้นเลือด
const heals = (p) => p.calls.filter((c) => c[0] === "setHealth").map((c) => c[1]);
test("v2.7.0 regen default = game: native recovery on, server never heals", () => {
  const w = starveWorld(tmp(), { food: 50, water: 50 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Ron", { health: 500 }));
  seconds(w, 5);
  assert.ok(p.has("recovery", true), JSON.stringify(p.calls));
  assert.deepStrictEqual(heals(p), []);
});
test("v2.7.0 regen custom: native off, +perSec each second up to max, setting saved", () => {
  const dir = tmp();
  const w = starveWorld(dir, { food: 50, water: 50 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Ron", { health: 995 }));
  assert.ok(w.api().setConfig({ regen: { mode: "custom", perSec: 2, hitPauseSec: 0 } }).ok);
  seconds(w, 5);
  assert.ok(p.has("recovery", false), JSON.stringify(p.calls));
  assert.deepStrictEqual(heals(p), [997, 999, 1000]);
  assert.strictEqual(JSON.parse(require("fs").readFileSync(require("path").join(dir, "config.json"), "utf8")).regen.mode, "custom");
});
test("v2.7.0 regen custom: fractional rate adds up", () => {
  const w = starveWorld(tmp(), { food: 50, water: 50 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Ron", { health: 500 }));
  w.api().setConfig({ regen: { mode: "custom", perSec: 0.5, hitPauseSec: 0 } });
  seconds(w, 4);
  assert.deepStrictEqual(heals(p), [501, 502]);
});
test("v2.7.0 regen custom: a hit pauses healing", () => {
  const w = starveWorld(tmp(), { food: 50, water: 50 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Ron", { health: 800 }));
  w.api().setConfig({ regen: { mode: "custom", perSec: 5, hitPauseSec: 600 } });
  seconds(w, 1);
  p.health = 700; // โดนตี
  const before = heals(p).length;
  seconds(w, 5);
  assert.strictEqual(heals(p).length, before, JSON.stringify(p.calls));
  w.command(p, "checkhud");
  assert.ok(p.chat.some((c) => c.includes("HP regen: CUSTOM 5 HP/s") && c.includes("paused (hit)")), p.chat.join("|"));
});
test("v2.7.0 regen custom: needs below the limit = no healing", () => {
  const needs = { food: 20, water: 50 };
  const w = starveWorld(tmp(), needs);
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Ron", { health: 500 }));
  w.api().setConfig({ regen: { mode: "custom", perSec: 5, hitPauseSec: 0, minNeedsPct: 30 } });
  seconds(w, 3);
  assert.deepStrictEqual(heals(p), []);
  needs.food = 40;
  seconds(w, 1);
  assert.deepStrictEqual(heals(p), [505]);
});
test("v2.7.0 regen custom never heals while starving", () => {
  const w = starveWorld(tmp(), { food: 0, water: 50 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Ron", { health: 500 }));
  w.api().setConfig({ regen: { mode: "custom", perSec: 50, hitPauseSec: 0 } });
  seconds(w, 10);
  assert.ok(heals(p).every((n) => n < 500), JSON.stringify(heals(p)));
});
test("v2.7.0 regen off: native recovery off, no healing; back to game turns it on", () => {
  const w = starveWorld(tmp(), { food: 50, water: 50 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Ron", { health: 500 }));
  w.api().setConfig({ regen: { mode: "off" } });
  seconds(w, 3);
  assert.ok(p.has("recovery", false)); assert.deepStrictEqual(heals(p), []);
  p.calls.length = 0;
  w.api().setConfig({ regen: { mode: "game" } });
  seconds(w, 1);
  assert.ok(p.has("recovery", true), JSON.stringify(p.calls));
});
test("v2.7.0 bad regen values are cleaned", () => {
  const w = starveWorld(tmp(), { food: 50, water: 50 });
  w.api().setConfig({ regen: { mode: "weird", perSec: -5, hitPauseSec: 99999, minNeedsPct: 500 } });
  const g = w.api().getConfig().regen;
  assert.deepStrictEqual(g, { mode: "game", perSec: 0.1, hitPauseSec: 600, minNeedsPct: 100 });
});

let fail = 0;
// v2.8.0 มานาเต็มจากตารางตามเลเวลของ sixski-dungeon
test("v2.8.0: max MP comes from sixski-dungeon table, falls back to HUD max", () => {
  let mp = 250;
  const apis = { "sixski-dungeon": { mpOf: () => mp, hpOf: () => 400, expOf: () => ({ lv: 3, exp: 0, need: 100, max: false }) } };
  const w = makeWorld(tmp(), { apis });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.client("sxhud:hello", p);
  assert.deepStrictEqual(p.last("sxhud:state").mp, { cur: 250, max: 250 });
  w.api().addMana(p, 999); assert.strictEqual(w.api().getMana(p), 250);
  mp = 120; assert.strictEqual(w.api().refreshMana(), 1);
  assert.deepStrictEqual(p.last("sxhud:state").mp, { cur: 120, max: 120 });
  w.command(p, "checkhud");
  assert.ok(p.chat.some((l) => /Max HP\/MP by level.*HP 400 \(table\).*MP 120 \(table\)/.test(l)), p.chat.join("\n"));
  mp = null; w.api().refill(p);
  assert.deepStrictEqual(p.last("sxhud:state").mp, { cur: 100, max: 100 });
});
test("v2.8.0: mpOf throwing → HUD max + error logged + /checkhud FAIL", () => {
  const apis = { "sixski-dungeon": { mpOf: () => { throw new Error("boom"); } } };
  const w = makeWorld(tmp(), { apis });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.client("sxhud:hello", p);
  assert.deepStrictEqual(p.last("sxhud:state").mp, { cur: 100, max: 100 });
  assert.ok(w.errors.some((e) => /mpOf failed: boom/.test(e)), w.errors.join("\n"));
  w.command(p, "checkhud");
  assert.ok(p.chat.some((l) => /MP FAIL - see server console/.test(l)), p.chat.join("\n"));
});
test("v2.8.0: player file does not store max", () => {
  const dir = tmp();
  const w = makeWorld(dir, { apis: { "sixski-dungeon": { mpOf: () => 300 } } });
  const p = w.addPlayer(makePlayer(1, "acc1", "Harry"));
  w.client("sxhud:hello", p); w.api().setMana(p, 50); w.flush(); w.stop();
  const files = fs.readdirSync(dir, { recursive: true }).filter((f) => /players\.json$/.test(f));
  assert.ok(files.length, "players.json written");
  const txt = fs.readFileSync(path.join(dir, files[0]), "utf8");
  assert.ok(!/"max"/.test(txt), txt); assert.ok(/"mana": ?50/.test(txt), txt);
});

// v2.9.0 ตายทุกแบบ = นอนรอ แล้วเกิดที่โรงพยาบาล
function deadPlayer(id, acc, name) {
  const p = bodyPlayer(id, acc, name);
  p.dead = false; p.auto = true;
  p.isDead = () => p.dead;
  p.setAutoRespawn = (on) => { p.calls.push(["autoRespawn", on]); p.auto = on; };
  p.respawn = (o) => { p.calls.push(["respawn", Math.round(o.position.x), Math.round(o.position.y), Math.round(o.position.z)]); p.dead = false; p.health = p.maxHealth; return true; };
  p.revive = (o) => { p.calls.push(["revive", o && o.health]); p.dead = false; p.health = p.maxHealth; return true; };
  return p;
}
const die = (w, p, npc) => { p.dead = true; p.health = 0; (w.handlers.playerDied || []).forEach((h) => h(p, npc == null ? null : npc)); };
const upEnded = (w, p) => (w.handlers.playerDownedEnded || []).forEach((h) => h(p));
test("v2.9.0 death by NPC: no auto respawn, down timer, EXP loss, then respawn at hospital with 30% HP", () => {
  const exp = { lv: 3, exp: 500 };
  const w = starveWorld(tmp(), { food: 50, water: 50 }, { apis: { "sixski-dungeon": { expOf: () => ({ lv: exp.lv, exp: exp.exp, need: 1000 }), addExp: (p, n) => { exp.exp += n; } } } });
  const p = w.addPlayer(deadPlayer(1, "acc1", "Neville"));
  p.location = () => ({ x: 5000, y: 6000, z: 700, yaw: 45, areaId: "Overland" });
  w.command(p, "sethospital");
  w.api().setConfig({ starve: { downMin: 2, expLoss: 25 } });
  die(w, p, 77);
  assert.ok(p.has("autoRespawn", false), JSON.stringify(p.calls));
  assert.strictEqual(p.last("sxhud:state").down, 120);
  assert.strictEqual(exp.exp, 475);
  assert.ok(p.chat.some((c) => c.includes("You were knocked out") && c.includes("at the hospital in 2 min")), p.chat.join("|"));
  seconds(w, 10);
  assert.ok(!p.has("ragdoll", true), "dead body is not ragdolled");
  seconds(w, 109);
  assert.ok(!p.calls.some((c) => c[0] === "respawn"), "still down");
  seconds(w, 1);
  assert.ok(p.has("respawn", 5000, 6000, 700), JSON.stringify(p.calls));
  assert.strictEqual(p.last("sxhud:dim").on, true);
  upEnded(w, p); w.flush();
  assert.strictEqual(p.last("sxhud:dim").on, false);
  assert.ok(p.has("setHealth", 300), JSON.stringify(p.calls));
  assert.deepStrictEqual(w.added, []); // food/water already above 30: nothing added
  assert.strictEqual(p.last("sxhud:state").down, 0);
  w.command(p, "checkhud");
  assert.ok(p.chat.some((c) => /Death: DOWN 2 min then hospital/.test(c) && /knocked out 1 times/.test(c)), p.chat.join("|"));
});
test("v2.9.0 death with no hospital: stand up where they died", () => {
  const w = starveWorld(tmp(), { food: 0, water: 50 });
  w.api().setConfig({ starve: { downMin: 1, on: false } });
  const p = w.addPlayer(deadPlayer(1, "acc1", "Luna"));
  die(w, p);
  seconds(w, 60);
  assert.ok(p.has("revive", "max"), JSON.stringify(p.calls));
  upEnded(w, p);
  assert.ok(p.has("setHealth", 300), JSON.stringify(p.calls));
  assert.deepStrictEqual(w.added, [["food", 30]]);
});
test("v2.9.0 admin wake on a dead player: revive in place at full HP", () => {
  const w = starveWorld(tmp(), { food: 50, water: 50 });
  const p = w.addPlayer(deadPlayer(1, "acc1", "Ginny"));
  die(w, p);
  assert.strictEqual(w.api().wake(p, { here: true }), true);
  assert.ok(p.has("revive", "max"));
  upEnded(w, p);
  assert.ok(p.has("setHealth", 1000), JSON.stringify(p.calls));
  assert.ok(p.chat.some((c) => c.includes("An admin revived you")));
});
test("v2.9.0 death switch off: game respawn as before", () => {
  const w = starveWorld(tmp(), { food: 50, water: 50 });
  w.api().setConfig({ starve: { deathDown: false } });
  const p = w.addPlayer(deadPlayer(1, "acc1", "Dean"));
  die(w, p);
  assert.ok(!p.calls.some((c) => c[0] === "autoRespawn"));
  assert.strictEqual(p.last("sxhud:state") ? p.last("sxhud:state").down || 0 : 0, 0);
});
test("v2.9.0 left the game while dead: rejoin alive = ragdoll until time is up", () => {
  const dir = tmp();
  const w = starveWorld(dir, { food: 50, water: 50 });
  const p = w.addPlayer(deadPlayer(1, "acc1", "Cho"));
  die(w, p);
  p.dead = false; // เข้าเกมใหม่ ได้ตัวใหม่
  seconds(w, 5);
  assert.ok(p.has("ragdoll", true), JSON.stringify(p.calls));
});
test("v2.9.0 hunger: a mob hit skips that hunger round (no overwrite), own drain is not a hit", () => {
  const w = starveWorld(tmp(), { food: 0, water: 50 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Fred", { health: 500 }));
  const clock = fakeClock(w, 1000000);
  const seconds = (w2, n) => { for (let i = 0; i < n; i++) { clock.advance(1000); w2.tick(); } };
  seconds(w, 10);
  assert.deepStrictEqual(heals(p), [480]);
  p.health = 500; // เกมยังรายงานค่าเก่า: ไม่ใช่โดนตี
  seconds(w, 1);
  p.health = 480;
  seconds(w, 8);
  p.health = 300; // แมงมุมตี ก่อนรอบลดเลือดถัดไป 1 วิ
  seconds(w, 1);
  assert.deepStrictEqual(heals(p), [480], "skipped: no setHealth over the hit");
  seconds(w, 10);
  assert.deepStrictEqual(heals(p), [480, 280]);
  w.command(p, "checkhud");
  assert.ok(p.chat.some((c) => /hunger rounds skipped after a hit: 1/.test(c)), p.chat.join("|"));
});

test("v2.9.2 /checkhud shows real HUD size = /hudedit x admin", () => {
  const w = makeWorld(tmp());
  const p = w.addPlayer(makePlayer(5, "acc5", "Ginny"));
  w.api().setConfig({ hud: { scale: 110 } });
  w.client("sxhud:layout", p, { look: "cloth", layout: { pos: {}, sz: {}, scale: 92 } });
  w.command(p, "checkhud");
  const line = p.chat.find((l) => l.includes("HUD size on screen"));
  assert.ok(line, p.chat.join("\n"));
  assert.match(line, /101% = layout 92% \(\/hudedit\) x admin 110%/);
});

test("v3.0.0 updating from the glass vials: size, name size, position and old layouts start over once; the rest is kept", () => {
  const dir = tmp(), f = path.join(dir, "config.json");
  fs.writeFileSync(f, JSON.stringify({ costV: 1, mana: { max: 200, defaultCost: 7 }, hud: { pos: "br", scale: 70, labelPct: 200, showId: false, hotFadeSec: 9 }, lockLayout: true, defLayout: { v: 3, pos: { hp: { x: 0.2, y: 0.2 } } } }));
  fs.writeFileSync(path.join(dir, "players.json"), JSON.stringify({ "acc|Luna": { mana: 55, layout: { v: 3, pos: { hp: { x: 0.4, y: 0.4 } } } } }));
  const w = makeWorld(dir), c = w.api().getConfig();
  assert.deepStrictEqual([c.hud.pos, c.hud.scale, c.hud.labelPct, c.hud.look, c.hud.sway], ["bl", 100, 100, "cloth", true]);
  assert.deepStrictEqual([c.hud.showId, c.hud.hotFadeSec, c.mana.max, c.mana.defaultCost, c.lockLayout, c.defLayout], [false, 9, 200, 7, true, null], "other settings kept");
  const p = w.addPlayer(makePlayer(3, "acc", "Luna")); w.client("sxhud:hello", p);
  assert.strictEqual(p.last("sxhud:layout"), null, "vial layout not used"); assert.strictEqual(w.api().getMana(p), 55, "mana kept");
  w.api().setConfig({ hud: { scale: 70, pos: "br" } }); w.stop();
  assert.deepStrictEqual([makeWorld(dir).api().getConfig().hud.scale, makeWorld(dir).api().getConfig().hud.pos], [70, "br"], "only once: admin values after that survive");
});

test("v3.0.0 look and motion: admin switches everyone at once, bad values refused, /hudsway is per character", () => {
  const dir = tmp(), w = makeWorld(dir);
  const a = w.addPlayer(makePlayer(1, "a", "Ron")), b = w.addPlayer(makePlayer(2, "b", "Cho"));
  w.client("sxhud:hello", a); w.client("sxhud:hello", b);
  w.api().setConfig({ hud: { look: "flame", swayAmp: 999, swaySpeed: 1 } });
  for (const p of [a, b]) { const h = p.last("sxhud:conf").hud; assert.deepStrictEqual([h.look, h.swayAmp, h.swaySpeed, h.sway], ["flame", 250, 20, true], "pushed now"); }
  w.api().setConfig({ hud: { look: "nope" } }); assert.strictEqual(w.api().getConfig().hud.look, "cloth");
  w.command(a, "hudsway");
  assert.strictEqual(a.last("sxhud:conf").hud.sway, false); assert.strictEqual(b.last("sxhud:conf").hud.sway, true);
  assert.strictEqual(w.api().getConfig().hud.sway, true, "server setting untouched");
  w.command(a, "checkhud"); assert.ok(a.chat.some((l) => /HUD look: 1 \(cloth logo\)/.test(l)) && a.chat.some((l) => /HUD motion: OFF for you/.test(l)), a.chat.join("|"));
  w.stop();
  const w2 = makeWorld(dir), a2 = w2.addPlayer(makePlayer(77, "a", "Ron")); w2.client("sxhud:hello", a2);
  assert.strictEqual(a2.last("sxhud:conf").hud.sway, false, "remembered by character");
  w2.command(a2, "hudsway"); assert.strictEqual(a2.last("sxhud:conf").hud.sway, true);
  w2.api().setConfig({ hud: { sway: false } }); assert.strictEqual(a2.last("sxhud:conf").hud.sway, false, "admin off = off for everyone");
});

test("v3.0.0 /hudsetdefault on one look keeps the admin layout of the other look", () => {
  const w = makeWorld(tmp(), { apis: { "sixski-admin": { can: () => true, sidOf: () => 1 } } });
  const p = w.addPlayer(makePlayer(1, "a", "Ron"));
  w.client("sxhud:layout", p, { look: "cloth", layout: { pos: { hp: { x: 0.1, y: 0.1 } } } });
  assert.strictEqual(w.api().setConfig({ defLayoutFrom: "me" }, p).ok, true);
  w.client("sxhud:layout", p, { look: "cloth", reset: true });
  w.client("sxhud:layout", p, { look: "flame", layout: { pos: { hp: { x: 0.2, y: 0.2 } } } });
  assert.strictEqual(w.api().setConfig({ defLayoutFrom: "me" }, p).ok, true);
  const d = w.api().getConfig().defLayout.looks;
  assert.deepStrictEqual([d.cloth.pos.hp.x, d.flame.pos.hp.x], [0.1, 0.2]);
});

test("v3.1.0 hurt sound: defaults, cleaning, sent to players, gender in state", () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ hudV: 3, costV: 1, starve: { foodPct: 4 } })); // ไฟล์ตั้งค่าเดิมก่อน 3.1.0
  const w = starveWorld(dir, { food: 0, water: 50 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Luna", { gender: "female" }));
  const q = w.addPlayer(bodyPlayer(2, "acc2", "Ron", { gender: "male" }));
  w.api().setConfig({});
  assert.deepStrictEqual(p.last("sxhud:conf").hurt, { banner: false, on: true, set: "auto", sec: 5, vol: 60, red: false });
  seconds(w, 10);
  assert.deepStrictEqual([p.last("sxhud:state").g, q.last("sxhud:state").g, p.last("sxhud:state").starve], ["F", "M", "food"]);
  w.api().setConfig({ starve: { sndSet: "../x", sndSec: 0, sndVol: 900, sndRed: "yes" } });
  const c = w.api().getConfig().starve;
  assert.deepStrictEqual([c.sndSet, c.sndSec, c.sndVol, c.sndRed, c.foodPct], ["auto", 2, 100, false, 4]);
  w.api().setConfig({ starve: { sndSet: "heart", sndSec: 8, banner: true } });
  assert.deepStrictEqual([q.last("sxhud:conf").hurt.set, q.last("sxhud:conf").hurt.sec, q.last("sxhud:conf").hurt.banner], ["heart", 8, true]);
  assert.strictEqual(starveWorld(dir, { food: 1, water: 1 }).api().getConfig().starve.sndSet, "heart", "kept after restart");
  w.command(p, "checkhud");
  assert.ok(p.chat.some((l) => /Hurt sound: ON \(heart\) every 8s, volume 100%.*female.*banner ON/.test(l)), p.chat.join("|"));
});
test("v3.1.0 previewSound reaches only the admin who pressed, unknown set refused", () => {
  const w = starveWorld(tmp(), { food: 50, water: 50 });
  const p = w.addPlayer(bodyPlayer(1, "acc1", "Ron")), q = w.addPlayer(bodyPlayer(2, "acc2", "Luna"));
  assert.strictEqual(w.api().previewSound(p, "male-soft"), true);
  assert.deepStrictEqual(p.last("sxhud:sound"), { set: "male-soft" });
  assert.ok(!q.last("sxhud:sound"));
  assert.strictEqual(w.api().previewSound(p, "nope"), false);
});

test("v3.2.0 dark mode: /ondark /offdark kept per character, admin menu told", () => {
  const dir = tmp(), told = []; const apis = { "sixski-admin": { darkChanged: (p, on) => told.push(on), can: () => true, registerPage: () => true, unregisterPage() {} } };
  const w = makeWorld(dir, { apis }), p = w.addPlayer(makePlayer(1, "acc1", "Ron"));
  assert.strictEqual(w.api().darkChosen(p), false);
  w.command(p, "ondark"); assert.deepStrictEqual(p.last("sxhud:dark"), { on: true }); assert.strictEqual(p.last("sxhud:note").text, "เปิดโหมดมืดแล้ว");
  w.stop(); const w2 = makeWorld(dir, { apis }), q = w2.addPlayer(makePlayer(55, "acc1", "Ron")), z = w2.addPlayer(makePlayer(1, "acc2", "Luna"));
  assert.deepStrictEqual([w2.api().getDark(q), w2.api().getDark(z)], [true, false], "bound to the character, not the player id");
  w2.client("sxhud:hello", q); assert.deepStrictEqual(q.last("sxhud:dark"), { on: true });
  w2.command(q, "offdark"); assert.strictEqual(w2.api().getDark(q), false); assert.strictEqual(w2.api().darkChosen(q), true);
  assert.deepStrictEqual(told, [true, false]);
});
test("v3.2.0 notifications: unknown text listed once, rate limited, saved override sent to everyone, bad input ignored", () => {
  const dir = tmp(), pages = []; const apis = { "sixski-admin": { can: () => true, registerPage: (d) => { pages.push(d); return true; }, refreshPage() {}, unregisterPage() {} } };
  const w = makeWorld(dir, { apis }), p = w.addPlayer(makePlayer(1, "acc1", "Ron")), q = w.addPlayer(makePlayer(2, "acc2", "Luna"));
  w.client("sxhud:hello", p); w.client("sxhud:hello", q);
  const pg = pages[0], news = () => pg.state(p).list.filter((n) => n.fresh);
  for (let i = 0; i < 3; i++) w.client("sxhud:noteSeen", p, { res: "Portkey_Shop", text: `ร้านเปิดอีก ${i} นาที` });
  assert.strictEqual(news().length, 1, "numbers do not make new entries");
  w.client("sxhud:noteSeen", p, { res: "hacker", text: "x" }); w.client("sxhud:noteSeen", p, null); assert.strictEqual(news().length, 1);
  for (let i = 0; i < 60; i++) w.client("sxhud:noteSeen", p, { res: "Portkey_Shop", text: "ข้อความ" + String.fromCharCode(0x0e01 + i % 40) + "ใหม่" });
  assert.ok(news().length <= 12, "rate limit " + news().length);
  assert.ok(String(pg.act(p, "save", { id: "steal", v: { st: 0, col: "bad", text: "โดนขโมย {ของ}", sec: 999, on: true } })).includes("บันทึก"));
  assert.strictEqual(q.last("sxhud:notes").over.steal.text, "โดนขโมย {ของ}"); assert.ok(q.last("sxhud:notes").over.steal.sec <= 20);
  assert.strictEqual(pg.act(p, "toggle", { fx: true, id: "announce", on: false }).error, "อันนี้ปิดไม่ได้");
  pg.act(p, "toggle", { fx: true, id: "mic", on: false }); assert.strictEqual(q.last("sxhud:notes").fx.mic, false);
  apis["sixski-admin"].can = () => false; assert.ok(pg.act(p, "save", { id: "steal", v: {} }).error);
  w.stop(); const w2 = makeWorld(dir, { apis }), r = w2.addPlayer(makePlayer(1, "acc1", "Ron")); w2.client("sxhud:hello", r); assert.strictEqual(r.last("sxhud:notes").over.steal.st, 0);
});

test("v3.19.0 📍 sound points: registers 2 with Portkey_Effects, picked sounds ride in the conf, resent on change", () => {
  const regs = [], fx = { M: { hurt: "wwise:emote_react_pain_grunt_short" }, soundSlots: (res, list) => { regs.push([res, list]); return fx.M; } };
  const w = makeWorld(tmp(), { apis: { Portkey_Effects: fx } }), p = w.addPlayer(makePlayer(3, "acc", "Luna"));
  w.client("sxhud:hello", p); w.flush();
  assert.strictEqual(regs[0][0], "sixski-hud"); assert.strictEqual(regs[0][1].map((x) => x.k).join(), "hurt,heart");
  assert.ok(regs[0][1].every((x) => /^\/sixski-hud\/ui\/sounds\/[\w-]+\.mp3$/.test(x.def) && x.name));
  assert.strictEqual(JSON.stringify(p.last("sxhud:conf").snds), JSON.stringify(fx.M));
  fx.M = { heart: "/Portkey_Effects/ui/sounds/pop.mp3" }; w.tick();
  assert.strictEqual(JSON.stringify(p.last("sxhud:conf").snds), JSON.stringify(fx.M), "resent when the admin picks another");
  w.stop();
});

for (const [name, fn] of tests) {
  try { fn(); console.log(`ok   - ${name}`); }
  catch (e) { fail++; console.log(`FAIL - ${name}\n       ${e.message}`); }
}
console.log(`\n${tests.length - fail}/${tests.length} passed`);
process.exit(fail ? 1 : 0);
