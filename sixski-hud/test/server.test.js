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
    require, process, JSON, Math, Number, String, Object, Array, Date, Map, Set, Error,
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
  assert.ok(w.logs.some((l) => l.includes("v2.2.7 ready")));
  assert.deepStrictEqual(Object.keys(w.api().getConfig()).sort(), ["defLayout", "hud", "knownSpells", "mana"]);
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
  assert.strictEqual(p.last("sxhud:conf").version, "2.2.7");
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
  const w = makeWorld(tmp());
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

test("out of mana blocks, regen unblocks at unblockAt", () => {
  const w = makeWorld(tmp());
  const p = w.addPlayer(makePlayer(1, "acc1", "Neville"));
  w.api().setConfig({ mana: { regen: 4, unblockAt: 10 } });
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
  w.client("sxhud:layout", a, { layout: { pos: { hp: { x: 0.1, y: 0.2 } }, sz: { hp: 150 }, scale: 30 } });
  assert.strictEqual(w.api().getMana(b), 100, "other character on same account untouched");
  w.stop(); // บันทึกทันที
  const saved = JSON.parse(fs.readFileSync(path.join(dir, "players.json"), "utf8"));
  assert.ok(saved["accX|Ginny"], "saved under account|character");
  const w2 = makeWorld(dir);
  const a2 = w2.addPlayer(makePlayer(99, "accX", "Ginny")); // id ใหม่หลังเข้าเซิร์ฟใหม่
  assert.strictEqual(w2.api().getMana(a2), 40);
  w2.client("sxhud:hello", a2);
  const l = a2.last("sxhud:layout");
  assert.deepStrictEqual(l.pos.hp, { x: 0.1, y: 0.2 });
  assert.strictEqual(l.sz.hp, 150); assert.strictEqual(l.scale, 30);
});

test("layout is cleaned and reset works", () => {
  const w = makeWorld(tmp());
  const p = w.addPlayer(makePlayer(1, "a", "Cho"));
  w.client("sxhud:layout", p, { layout: { pos: { hp: { x: 9, y: -9 }, bogus: { x: 1, y: 1 } }, sz: { hp: 9999 }, scale: 0 } });
  const l = p.last("sxhud:layout");
  assert.deepStrictEqual(l.pos.hp, { x: 1.5, y: -0.5 });
  assert.strictEqual(l.pos.bogus, undefined);
  assert.strictEqual(l.sz.hp, 300); assert.strictEqual(l.scale, 10);
  assert.strictEqual(l.v, undefined, "old layout has no v");
  w.client("sxhud:layout", p, { layout: { v: 2, len: { exp: 81 } } });
  assert.strictEqual(p.last("sxhud:layout").v, undefined, "v2 (horizontal bars) layout is not kept as v3");
  w.client("sxhud:layout", p, { layout: { v: 3, len: { hp: 9999, food: 10, logo: 200, exp: 9999 }, flip: { hp: true } } });
  const l2 = p.last("sxhud:layout");
  assert.strictEqual(l2.v, 3);
  assert.deepStrictEqual(l2.len, { exp: 400 }, "only EXP has a length");
  assert.strictEqual(l2.flip, undefined, "vials have no flip");
  w.client("sxhud:layout", p, { reset: true });
  assert.strictEqual(p.last("sxhud:layout"), null);
  w.client("sxhud:layout", p, { layout: "junk" });
  assert.ok(w.errors.some((e) => e.includes("bad layout")), "bad layout logged");
});

test("default HUD size is 70% and an admin-set size survives a restart", () => {
  const dir = tmp();
  const w = makeWorld(dir);
  assert.strictEqual(w.api().getConfig().hud.scale, 70, "new server starts at 70%");
  w.api().setConfig({ hud: { scale: 85 } });
  w.stop();
  const w2 = makeWorld(dir);
  assert.strictEqual(w2.api().getConfig().hud.scale, 85, "value from config.json is kept");
  const p = w2.addPlayer(makePlayer(3, "acc", "Luna"));
  w2.client("sxhud:hello", p);
  assert.strictEqual(p.last("sxhud:conf").hud.scale, 85, "sent to the player on join");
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
  w.client("sxhud:layout", p, { layout: { v: 3, pos: { idtag: { x: 0.1, y: 0.9 }, lvtag: { x: 0.3, y: 0.95 } }, sz: { idtag: 150, lvtag: 9999 } } });
  const l = p.last("sxhud:layout");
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
  w.client("sxhud:layout", own, { layout: { v: 3, pos: { hp: { x: 0.5, y: 0.5 } } } });
  const lay = { v: 3, pos: { hp: { x: 0.2, y: 0.8 }, idtag: { x: 0.01, y: 0.01 } }, sz: { lvtag: 120 }, len: { exp: 90 }, scale: 30 };
  w.command(admin, "hudsetdefault");
  assert.ok(/No permission/.test(admin.chat.pop()), "non-admin refused");
  assert.strictEqual(w.api().getConfig().defLayout, null);
  allow = true;
  w.command(admin, "hudsetdefault");
  assert.ok(/no saved layout/.test(admin.chat.pop()), "needs a saved layout first");
  w.client("sxhud:layout", admin, { layout: lay });
  w.command(admin, "hudsetdefault");
  assert.ok(/default layout for everyone/.test(admin.chat.pop()));
  assert.deepStrictEqual(other.last("sxhud:layout").pos.hp, { x: 0.2, y: 0.8 }, "online player without own layout gets it now");
  assert.deepStrictEqual(own.last("sxhud:layout").pos.hp, { x: 0.5, y: 0.5 }, "own layout kept");
  w.command(own, "hudreset");
  assert.deepStrictEqual(own.last("sxhud:layout").pos.hp, { x: 0.2, y: 0.8 }, "/hudreset falls back to the server default");
  w.flush();
  const w2 = makeWorld(dir, { apis });
  const late = w2.addPlayer(makePlayer(4, "a4", "Late"));
  w2.client("sxhud:hello", late);
  assert.strictEqual(late.last("sxhud:layout").sz.lvtag, 120, "survives restart");
  w2.api().setConfig({ hud: { scale: 80 } });
  assert.ok(w2.api().getConfig().defLayout, "other settings keep it");
  w2.api().setConfig({ defLayout: null });
  assert.strictEqual(w2.api().getConfig().defLayout, null);
  assert.strictEqual(late.last("sxhud:layout"), null, "cleared and pushed");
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

let fail = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log(`ok   - ${name}`); }
  catch (e) { fail++; console.log(`FAIL - ${name}\n       ${e.message}`); }
}
console.log(`\n${tests.length - fail}/${tests.length} passed`);
process.exit(fail ? 1 : 0);
