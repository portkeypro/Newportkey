// เทสจำลองฝั่งผู้เล่นสำหรับ Portkey_Fishing/client/main.js และ ui/hud.html
// รัน: node Portkey_Fishing/test/client.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
const HTML = fs.readFileSync(path.join(__dirname, "..", "ui", "hud.html"), "utf8");

function makeClient(opts = {}) {
  const on = {}, webOn = {}, toServer = [], toView = [], errors = [], intervals = [], timeouts = [], clips = [];
  let pos = opts.pos || { x: 0, y: 0, z: 0 }, stopped = 0;
  const ctx = {
    JSON, Math, Number, String, Object, Array, Date,
    console: { log: () => {}, warn: (...a) => errors.push(a.join(" ")), error: (...a) => errors.push(a.join(" ")) },
    setInterval: (fn) => { intervals.push(fn); return intervals.length; }, clearInterval: () => {},
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; }, clearTimeout: () => {},
    Events: { on: (n, fn) => { (on[n] = on[n] || []).push(fn); }, emitServer: (n, d) => toServer.push([n, JSON.parse(d)]) },
    Web: {
      createView: () => (opts.viewFails ? -1 : 9),
      on: (id, n, fn) => { webOn[n] = fn; },
      emit: (id, n, d) => toView.push([n, JSON.parse(JSON.stringify(d))]),
      destroyView: () => {},
    },
    LocalPlayer: {
      getPosition: () => pos,
      playClip: (c, o) => { clips.push([c, o]); return true; },
      stopEmote: () => { stopped++; },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "client/main.js" });
  timeouts.shift()(); // start() หลังรอ 3 วินาที
  return {
    toServer, toView, errors, clips, webOn, timeouts,
    get stopped() { return stopped; },
    setPos: (p) => { pos = p; },
    fire: (n, ...a) => (on[n] || []).forEach((fn) => fn(...a)),
    server: (n, d) => (on[n] || []).forEach((fn) => fn(JSON.stringify(d))),
    ready: () => webOn["fish:ready"](),
    tick: () => intervals.forEach((f) => f()),
    lastView: (n) => { for (let i = toView.length - 1; i >= 0; i--) if (toView[i][0] === n) return toView[i][1]; return undefined; },
  };
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test("says hello on start", () => {
  const c = makeClient();
  assert.deepStrictEqual(c.toServer[0], ["pkfish:hello", {}]);
});

test("forwards every spell cast to the server, but not while another window is open", () => {
  const c = makeClient();
  c.fire("localSpellCast", "Spell_Revelio");
  assert.deepStrictEqual(c.toServer[1], ["pkfish:cast", { spell: "Spell_Revelio" }]);
  c.fire("portkey:uiOpen", true);
  c.fire("localSpellCast", "Spell_Basic");
  assert.strictEqual(c.toServer.length, 2);
  c.fire("portkey:uiOpen", false);
  c.fire("localSpellCast", "Spell_Basic");
  assert.strictEqual(c.toServer.length, 3);
});

test("queues view messages until the page is ready", () => {
  const c = makeClient();
  c.server("pkfish:notify", { msg: "สวัสดี", kind: "good" });
  assert.strictEqual(c.toView.length, 0);
  c.ready();
  assert.deepStrictEqual(c.lastView("fish:toast"), { msg: "สวัสดี", kind: "good" });
});

test("shows 'near spot' hint when standing inside a spot range", () => {
  const c = makeClient({ pos: { x: 5000, y: 0, z: 0 } });
  c.ready();
  c.server("pkfish:spots", { list: [{ id: "s1", name: "Lake", x: 0, y: 0, z: 0, r: 800 }] });
  assert.strictEqual(c.lastView("fish:near").near, false);
  c.setPos({ x: 300, y: 0, z: 0 });
  c.tick();
  assert.deepStrictEqual(c.lastView("fish:near"), { near: true, name: "Lake" });
});

test("phase + revelio go to the page; catch plays the Accio clip for 3s", () => {
  const c = makeClient();
  c.ready();
  c.server("pkfish:phase", { phase: "bite", secs: 3 });
  assert.strictEqual(c.lastView("fish:phase").phase, "bite");
  c.server("pkfish:revelio", { secs: 30 });
  assert.strictEqual(c.lastView("fish:revelio").secs, 30);
  c.server("pkfish:caught", { label: "ปลาคาร์พ", tier: "common", anim: "/Game/X_AccioFish" });
  assert.strictEqual(c.lastView("fish:caught").label, "ปลาคาร์พ");
  assert.strictEqual(c.clips[0][0], "/Game/X_AccioFish");
  c.timeouts.pop()();
  assert.strictEqual(c.stopped, 1);
});

test("view that cannot open does not crash", () => {
  const c = makeClient({ viewFails: true });
  c.server("pkfish:notify", { msg: "x" });
  c.fire("localSpellCast", "a");
  assert.deepStrictEqual(c.errors, []);
});

test("hud.html: script parses, has every element it uses and signals ready", () => {
  const script = HTML.match(/<script>([\s\S]*)<\/script>/)[1];
  new vm.Script(script); // ไม่มี syntax error
  const ids = [...script.matchAll(/\$\("([a-zA-Z]+)"\)/g)].map((m) => m[1]);
  for (const id of new Set(ids)) assert.ok(HTML.includes(`id="${id}"`), `element #${id} exists`);
  for (const ev of ["fish:near", "fish:phase", "fish:caught", "fish:revelio", "fish:toast", "fish:hide"]) assert.ok(script.includes(`on("${ev}"`), `page listens ${ev}`);
  assert.ok(script.includes('callEvent("fish:ready"'));
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log(`ok - ${name}`); } catch (e) { failed++; console.log(`FAIL - ${name}\n  ${e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n  ") : e}`); }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
