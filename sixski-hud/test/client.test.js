// เทสจำลองฝั่งผู้เล่นสำหรับ sixski-hud/client/main.js
// รัน: node sixski-hud/test/client.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");

function makeClient(opts = {}) {
  const on = {}, webOn = {}, toServer = [], toView = [], errors = [], keys = {}, intervals = [], timeouts = [];
  const hud = { groups: opts.groups || ["HealthBar", "Minimap", "TimeOfDay", "Compass"], hidden: new Set(), visible: [] };
  const spells = { blocked: false, calls: [] }, input = [];
  let focus = null;
  const ctx = {
    JSON, Math, Number, String, Object, Array, Date,
    console: { log: () => {}, warn: (...a) => errors.push(a.join(" ")), error: (...a) => errors.push(a.join(" ")) },
    setInterval: (fn) => { if (opts.noInterval) return undefined; intervals.push(fn); return intervals.length; }, clearInterval: () => {},
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; }, clearTimeout: () => {},
    Events: { on: (n, fn) => { (on[n] = on[n] || []).push(fn); }, emitServer: (n, d) => toServer.push([n, JSON.parse(d)]) },
    Web: {
      getScreenSize: () => ({ width: 1920, height: 1080 }),
      createView: () => (opts.viewFails ? -1 : 7),
      focusView: (id, f) => { focus = f; },
      on: (id, n, fn) => { webOn[n] = fn; },
      emit: (id, n, d) => toView.push([n, JSON.parse(JSON.stringify(d))]),
      destroyView: () => {},
    },
    Spells: {
      blockCasts: (list, o) => { spells.blocked = true; spells.calls.push(["block", list, o]); },
      unblockCasts: () => { spells.blocked = false; spells.calls.push(["unblock"]); return true; },
    },
    Hud: {
      groups: () => hud.groups,
      hideGroup: (g) => { if (opts.hideThrows) throw new Error("unknown group"); if (typeof g !== "string") throw new Error("group must be a string"); hud.hidden.add(g); },
      showGroup: (g) => hud.hidden.delete(g),
      setVisible: (v) => { hud.visible.push(v); },
    },
    Key: { bind: (k, ev, fn) => { keys[k] = fn; } },
    ...(opts.noLocal ? {} : { LocalPlayer: { stopPlayerInput: () => { input.push("stop"); }, restorePlayerInput: () => { input.push("restore"); return true; } } }),
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "client/main.js" });
  return {
    ctx, toServer, toView, errors, keys, hud, spells, webOn, input,
    get focus() { return focus; },
    fire: (n, ...a) => (on[n] || []).forEach((fn) => fn(...a)),
    server: (n, d) => (on[n] || []).forEach((fn) => fn(JSON.stringify(d))),
    ready: () => webOn["v:ready"](),
    tick: () => intervals.forEach((f) => f()),
    runTimeouts: () => { const t = timeouts.splice(0); t.forEach((f) => f()); },
    lastView: (n) => { for (let i = toView.length - 1; i >= 0; i--) if (toView[i][0] === n) return toView[i][1]; return undefined; },
  };
}
const conf = (hud) => ({ version: "2.0.0", hud: { pos: "bc", scale: 100, showId: true, hideAllNative: true, hideNativeHealth: true, ...hud } });

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test("v3.15.0 dark screen on the way to the hospital: on, off, and comes back by itself", () => {
  const c = makeClient(), cam = [];
  c.ctx.Camera = { fade: (o) => cam.push([o.from, o.to, !!o.hold]), stopFade: () => cam.push("stop") };
  c.runTimeouts();
  c.server("sxhud:dim", { on: false });
  assert.strictEqual(cam.length, 0, "never touches the camera when it was not dark");
  c.server("sxhud:dim", { on: true });
  assert.deepStrictEqual(cam, [[0, 1, true]]);
  c.server("sxhud:dim", { on: false });
  assert.deepStrictEqual(cam.slice(1), ["stop", [1, 0, false]]);
  c.server("sxhud:dim", { on: true }); c.runTimeouts();
  assert.deepStrictEqual(cam.slice(-1), [[1, 0, false]], "failsafe");
});

test("v3.0.1 asks again until the server settings arrive, then stops", () => {
  const n = (c) => c.toServer.filter((x) => x[0] === "sxhud:hello").length;
  const c = makeClient(); assert.strictEqual(n(c), 1);
  c.runTimeouts(); c.runTimeouts(); assert.strictEqual(n(c), 3, "asks again");
  c.server("sxhud:conf", conf()); c.runTimeouts(); c.runTimeouts(); assert.strictEqual(n(c), 3, "stops after conf");
  const d = makeClient(); for (let i = 0; i < 50; i++) d.runTimeouts(); assert.strictEqual(n(d), 20, "gives up after 20");
});

test("says hello on start", () => {
  const c = makeClient();
  assert.deepStrictEqual(c.toServer[0], ["sxhud:hello", {}]);
});

test("opens view on conf and forwards data after ready", () => {
  const c = makeClient();
  c.server("sxhud:conf", conf());
  c.server("sxhud:state", { name: "Harry", hp: { cur: 1, max: 2 } });
  assert.strictEqual(c.toView.length, 0, "nothing before ready");
  c.ready();
  assert.ok(c.lastView("v:conf")); assert.strictEqual(c.lastView("v:state").name, "Harry");
  assert.deepStrictEqual(c.lastView("v:edit"), { on: false });
});

test("spell cast goes to server, not while another UI is open", () => {
  const c = makeClient();
  c.fire("localSpellCast", "/Game/Spell_Stupefy");
  assert.deepStrictEqual(c.toServer.at(-1), ["sxhud:cast", { spell: "/Game/Spell_Stupefy" }]);
  c.fire("portkey:uiOpen", true);
  const n = c.toServer.length;
  c.fire("localSpellCast", "/Game/Spell_Stupefy");
  assert.strictEqual(c.toServer.length, n);
});

test("blocked state blocks casts with fizzle, then unblocks once", () => {
  const c = makeClient();
  c.server("sxhud:state", { blocked: true });
  assert.strictEqual(c.spells.blocked, true);
  assert.strictEqual(JSON.stringify(c.spells.calls[0][2]), JSON.stringify({ fizzle: true }));
  c.server("sxhud:state", { blocked: true });
  assert.strictEqual(c.spells.calls.length, 1, "no repeat block");
  c.server("sxhud:state", { blocked: false });
  assert.strictEqual(c.spells.blocked, false);
});

test("always hides all game UI except time, even if config says not to", () => {
  const c = makeClient();
  c.server("sxhud:conf", conf());
  assert.deepStrictEqual([...c.hud.hidden].sort(), ["Compass", "HealthBar", "Minimap"]);
  c.server("sxhud:conf", conf({ hideAllNative: false, hideNativeHealth: false }));
  assert.deepStrictEqual([...c.hud.hidden].sort(), ["Compass", "HealthBar", "Minimap"], "no switch: old false values are ignored");
});

test("hides game UI right away, without waiting for the server config", () => {
  const c = makeClient();
  assert.deepStrictEqual([...c.hud.hidden].sort(), ["Compass", "HealthBar", "Minimap"], "hidden on load");
  c.hud.hidden.clear();
  c.tick();
  assert.deepStrictEqual([...c.hud.hidden].sort(), ["Compass", "HealthBar", "Minimap"], "timer runs without conf");
  c.hud.hidden.clear();
  c.fire("sxhud:diag");
  assert.strictEqual(c.hud.hidden.size, 3, "/checkhud hides once before reporting");
  const lines = c.toServer.filter((m) => m[0] === "sxhud:diag").pop()[1].lines;
  assert.ok(lines.some((l) => l.includes("3 hidden - mode: groups")), lines.join(" | "));
  assert.ok(lines.some((l) => /hide runs: \d+ - server conf: NOT received/.test(l)), lines.join(" | "));
});

test("falls back to a setTimeout loop when setInterval is unavailable", () => {
  const c = makeClient({ noInterval: true });
  assert.strictEqual(c.hud.hidden.size, 3);
  c.hud.hidden.clear();
  c.runTimeouts();
  assert.strictEqual(c.hud.hidden.size, 3, "loop keeps hiding");
});

test("groups given as objects are hidden by their name", () => {
  const c = makeClient({ groups: [{ name: "HealthBar" }, { name: "Minimap" }, { name: "TimeOfDay" }] });
  c.server("sxhud:conf", conf());
  assert.deepStrictEqual([...c.hud.hidden].sort(), ["HealthBar", "Minimap"]);
  assert.deepStrictEqual(c.hud.visible, [], "no need to hide everything");
});

test("if the game refuses to hide groups, the whole game HUD is hidden and /checkhud says why", () => {
  const c = makeClient({ hideThrows: true });
  c.server("sxhud:conf", conf()); c.ready();
  const n = c.hud.visible.length;
  assert.ok(n >= 1 && c.hud.visible.every((v) => v === false), JSON.stringify(c.hud.visible));
  c.tick();
  assert.strictEqual(c.hud.visible.length, n + 1, "repeated every round");
  c.fire("sxhud:diag");
  const lines = c.toServer.filter((m) => m[0] === "sxhud:diag").pop()[1].lines;
  assert.ok(lines.some((l) => l.includes("mode: all (Hud.setVisible)")), lines.join(" | "));
  assert.ok(lines.some((l) => l.startsWith("Game HUD error:") && l.includes("unknown group")), lines.join(" | "));
  assert.ok(lines.some((l) => l.startsWith("Game HUD names:") && l.includes("HealthBar")));
  assert.ok(c.errors.some((e) => e.includes("unknown group")), "error also logged");
  c.fire("resourceStop", "sixski-hud");
  assert.deepStrictEqual(c.hud.visible.slice(-1), [true], "shown again when the resource stops");
});

test("re-hides groups the game brings back", () => {
  const c = makeClient();
  c.server("sxhud:conf", conf({ hideAllNative: false }));
  c.hud.hidden.clear();
  c.tick();
  assert.ok(c.hud.hidden.has("HealthBar") && c.hud.hidden.has("Minimap"));
});

test("edit mode focuses view; done unfocuses; layout goes to server", () => {
  const c = makeClient();
  c.server("sxhud:conf", conf()); c.ready();
  c.server("sxhud:edit", { on: true });
  assert.strictEqual(c.focus, true);
  assert.deepStrictEqual(c.lastView("v:edit"), { on: true });
  c.webOn["v:layout"](JSON.stringify({ layout: { scale: 30 } }));
  assert.deepStrictEqual(c.toServer.at(-1), ["sxhud:layout", { layout: { scale: 30 } }]);
  c.webOn["v:editDone"]();
  assert.strictEqual(c.focus, false);
  assert.deepStrictEqual(c.lastView("v:edit"), { on: false });
});

test("H toggles hidden and tells server", () => {
  const c = makeClient();
  c.server("sxhud:conf", conf()); c.ready();
  c.server("sxhud:state", { hidden: false });
  c.keys.h();
  assert.deepStrictEqual(c.toServer.at(-1), ["sxhud:hidden", { hidden: true }]);
  assert.strictEqual(c.lastView("v:state").hidden, true);
});

test("diag answers in English", () => {
  const c = makeClient();
  c.server("sxhud:conf", conf()); c.ready();
  c.fire("sxhud:diag");
  const d = c.toServer.at(-1);
  assert.strictEqual(d[0], "sxhud:diag");
  assert.ok(d[1].lines[0].includes("HUD page: OK"));
  assert.ok(!/[\u0E00-\u0E7F]/.test(d[1].lines.join("")));
});

test("view that cannot open is logged and retried", () => {
  const c = makeClient({ viewFails: true });
  c.server("sxhud:conf", conf());
  c.fire("sxhud:diag");
  assert.ok(c.toServer.at(-1)[1].lines[0].includes("FAIL"));
});

test("resource stop restores game HUD and unblocks", () => {
  const c = makeClient();
  c.server("sxhud:conf", conf());
  c.server("sxhud:state", { blocked: true });
  c.fire("resourceStop", "sixski-hud");
  assert.strictEqual(c.hud.hidden.size, 0);
  assert.strictEqual(c.spells.blocked, false);
});

test("v3.1.0 hurt sound: preview goes to the page every time, result shown in /checkhud", () => {
  const c = makeClient();
  c.server("sxhud:conf", conf()); c.ready();
  c.server("sxhud:sound", { set: "heart" }); c.server("sxhud:sound", { set: "heart" });
  assert.strictEqual(c.toView.filter((x) => JSON.stringify(x).includes("v:sound")).length, 2);
  const line = () => { c.fire("sxhud:diag"); return c.toServer.at(-1)[1].lines.find((l) => l.startsWith("Hurt sound")); };
  assert.ok(/none yet/.test(line()));
  c.webOn["v:sound"](JSON.stringify({ file: "heart", ok: true })); assert.ok(/heart OK/.test(line()));
  c.webOn["v:sound"](JSON.stringify({ file: "heart", ok: false, err: "NotAllowedError" })); assert.ok(/heart FAIL NotAllowedError/.test(line()));
});
let fail = 0;
test("v2.9.1: unconscious locks controls once, awake gives them back", () => {
  const c = makeClient();
  c.server("sxhud:state", { down: 300 }); c.server("sxhud:state", { down: 299 });
  assert.deepStrictEqual(c.input, ["stop"]);
  c.server("sxhud:state", { down: 0 });
  assert.deepStrictEqual(c.input, ["stop", "restore"]);
  c.server("sxhud:state", { down: 0 });
  assert.deepStrictEqual(c.input, ["stop", "restore"]);
});
test("v2.9.1: old ArcaneMP without LocalPlayer logs instead of crashing", () => {
  const c = makeClient({ noLocal: true });
  c.server("sxhud:state", { down: 10 });
  assert.ok(c.errors.some((e) => /stopPlayerInput is not available/.test(e)), c.errors.join("|"));
});
for (const [name, fn] of tests) {
  try { fn(); console.log(`ok   - ${name}`); }
  catch (e) { fail++; console.log(`FAIL - ${name}\n       ${e.message}`); }
}
console.log(`\n${tests.length - fail}/${tests.length} passed`);
process.exit(fail ? 1 : 0);
