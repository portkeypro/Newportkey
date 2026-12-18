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
  let pos = opts.pos || { x: 0, y: 0, z: 0 }, stopped = 0, focus = null;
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
      focusView: (id, f) => { focus = f; },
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
    get focus() { return focus; },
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

test("minigame: fight takes the mouse, plays Accio loop; result goes to server and frees the mouse", () => {
  const c = makeClient();
  c.ready();
  c.server("pkfish:phase", { phase: "fight" });
  c.server("pkfish:fight", { tier: "rare", secs: 15, zone: 0.21, anim: "/Game/X_AccioFish" });
  assert.strictEqual(c.lastView("fish:fight").tier, "rare");
  assert.strictEqual(c.focus, true);
  assert.strictEqual(JSON.stringify(c.clips[0]), JSON.stringify(["/Game/X_AccioFish", { loop: true }]));
  c.webOn["fish:result"](JSON.stringify({ win: true }));
  assert.deepStrictEqual(c.toServer[c.toServer.length - 1], ["pkfish:fightEnd", { win: true }]);
  assert.strictEqual(c.focus, false);
  assert.strictEqual(c.stopped, 1);
});

test("minigame closes when the server ends it (walked away / timeout)", () => {
  const c = makeClient();
  c.ready();
  c.server("pkfish:fight", { tier: "common" });
  c.server("pkfish:phase", { phase: "idle" });
  assert.ok(c.lastView("fish:fightStop"));
  assert.strictEqual(c.focus, false);
  c.server("pkfish:phase", { phase: "idle" });
  assert.strictEqual(c.toView.filter((v) => v[0] === "fish:fightStop").length, 1);
});

test("catch with leap flag shows the screen leap; /fishleap event too", () => {
  const c = makeClient();
  c.ready();
  c.server("pkfish:caught", { label: "x", tier: "legend", leap: true });
  assert.strictEqual(c.lastView("fish:leap").tier, "legend");
  c.server("pkfish:caught", { label: "x", tier: "rare", leap: false });
  assert.strictEqual(c.toView.filter((v) => v[0] === "fish:leap").length, 1);
  c.server("pkfish:leap", { tier: "rare" });
  assert.strictEqual(c.toView.filter((v) => v[0] === "fish:leap").length, 2);
  c.server("pkfish:caught", { label: "x", tier: "common", leap: false, sound: 0.6 });
  const last = c.lastView("fish:leap");
  assert.strictEqual(last.show, false, "sound only, no screen leap");
  assert.strictEqual(last.sound, 0.6);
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
  for (const ev of ["fish:near", "fish:phase", "fish:caught", "fish:revelio", "fish:toast", "fish:hide", "fish:fight", "fish:fightStop", "fish:leap"]) assert.ok(script.includes(`on("${ev}"`), `page listens ${ev}`);
  assert.ok(script.includes('callEvent("fish:ready"'));
  assert.ok(script.includes('send("fish:result"'));
});

// ---------------- เล่นมินิเกมในหน้า hud.html จริง ด้วย DOM จำลอง ----------------
function makePage(rand) {
  const els = {}, winOn = {}, events = [];
  let rafs = [];
  const el = (id) => {
    if (els[id]) return els[id];
    const cls = new Set(), on = {}, attrs = {};
    const e = els[id] = {
      id, style: {}, textContent: "", className: "", attrs, on, offsetWidth: 1,
      classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), toggle: (c, v) => (v ? cls.add(c) : cls.delete(c)), contains: (c) => cls.has(c) },
      setAttribute: (k, v) => { attrs[k] = v; }, append: (k) => { if (k && typeof k === "object") { (e.kids = e.kids || []).push(k); k.parent = e; } }, remove: () => { if (e.parent) e.parent.kids = e.parent.kids.filter((k) => k !== e); },
      querySelector: (s) => (s === "img" ? (e.kids || []).find((k) => k.tag === "img") || null : el(id + ">path")),
      addEventListener: (n, f) => { on[n] = f; },
      setPointerCapture: () => {},
      getBoundingClientRect: () => ({ left: 100, width: 600 }),
    };
    return e;
  };
  const M = Object.create(Math); M.random = rand;
  const w = {
    Math: M, JSON, Number, String, Object, Array, Date,
    document: { getElementById: el, createTextNode: (t) => ({ text: t }), createElement: (tag) => { const x = el("tmp" + Math.random()); x.tag = tag; return x; }, body: el("body") },
    addEventListener: (n, f) => { (winOn[n] = winOn[n] || []).push(f); },
    requestAnimationFrame: (f) => { rafs.push(f); return rafs.length; },
    cancelAnimationFrame: () => { rafs = []; },
    setTimeout: () => 0, clearTimeout: () => {}, setInterval: () => 0, clearInterval: () => {},
    CustomEvent: function () {},
    callEvent: (n, d) => events.push([n, d == null ? null : JSON.parse(d)]),
  };
  const sounds = [];
  const node = () => ({ connect: () => {}, start: () => {}, stop: () => {}, type: "", buffer: null, Q: {}, frequency: { value: 0, setValueAtTime: (v) => sounds.push(["freq", v]), exponentialRampToValueAtTime: () => {} }, gain: { value: 0, setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} } });
  w.AudioContext = function () { this.currentTime = 0; this.sampleRate = 8000; this.state = "running"; this.destination = {}; this.createOscillator = () => { sounds.push(["osc"]); return node(); }; this.createGain = node; this.createBiquadFilter = node; this.createBufferSource = () => { sounds.push(["noise"]); return node(); }; this.createBuffer = (c, len) => ({ getChannelData: () => new Float32Array(len) }); };
  w.window = w;
  vm.createContext(w);
  vm.runInContext(HTML.match(/<script>([\s\S]*)<\/script>/)[1], w);
  let t = 0;
  return {
    els, events, sounds,
    send: (n, d) => (winOn[n] || []).forEach((f) => f({ detail: JSON.stringify(d) })),
    frame: (ms = 50) => { t += ms; const q = rafs; rafs = []; q.forEach((f) => f(t)); },
    pointer: (n, x) => { if (n === "pointerdown") els.track.on.pointerdown({ clientX: x, pointerId: 1, preventDefault: () => {} }); else (winOn[n] || []).forEach((f) => f({ clientX: x })); },
    key: (n, k) => (winOn[n] || []).forEach((f) => f({ key: k, preventDefault: () => {} })),
    fishX: () => parseFloat(els.gFish.style.left) / 100,
    pct: () => parseInt(els.gPct.textContent, 10),
  };
}
const FIGHT = { tier: "common", secs: 15, start: 0.3, speed: 0.35, turnMin: 0.9, turnMax: 1.8, zone: 0.26, gain: 0.3, loss: 0.2, dart: 0 };

test("page minigame: following the fish with the mouse fills the bar and wins", () => {
  let r = 0.1;
  const pg = makePage(() => (r = (r * 9301 + 49297) % 233280 / 233280));
  pg.send("fish:fight", FIGHT);
  assert.ok(pg.els.game.className.includes("show"));
  pg.pointer("pointerdown", 400);
  for (let i = 0; i < 400 && !pg.events.some((e) => e[0] === "fish:result"); i++) { pg.frame(50); pg.pointer("pointermove", 100 + pg.fishX() * 600); }
  const res = pg.events.find((e) => e[0] === "fish:result");
  assert.deepStrictEqual(res, ["fish:result", { win: true }]);
  assert.ok(!pg.els.game.className.includes("show"), "panel closed");
});

test("page minigame: leaving the zone away from the fish drains the bar and loses", () => {
  const pg = makePage(() => 0.99); // ปลาว่ายไปทางขวาสุด
  pg.send("fish:fight", FIGHT);
  pg.pointer("pointerdown", 100); // วงแสงชิดซ้าย
  pg.pointer("pointerup", 100);
  for (let i = 0; i < 400 && !pg.events.some((e) => e[0] === "fish:result"); i++) pg.frame(50);
  assert.deepStrictEqual(pg.events.find((e) => e[0] === "fish:result"), ["fish:result", { win: false }]);
});

test("page minigame: arrow keys move the zone, Esc gives up, fightStop closes silently", () => {
  const pg = makePage(() => 0.5);
  pg.send("fish:fight", FIGHT);
  const z0 = parseFloat(pg.els.zone.style.left);
  pg.key("keydown", "ArrowRight"); for (let i = 0; i < 10; i++) pg.frame(50); pg.key("keyup", "ArrowRight");
  assert.ok(parseFloat(pg.els.zone.style.left) > z0, "zone moved right");
  pg.key("keydown", "Escape");
  assert.deepStrictEqual(pg.events.find((e) => e[0] === "fish:result"), ["fish:result", { win: false }]);
  pg.send("fish:fight", FIGHT);
  pg.send("fish:fightStop", {});
  for (let i = 0; i < 5; i++) pg.frame(50);
  assert.strictEqual(pg.events.filter((e) => e[0] === "fish:result").length, 1);
});

test("page: catch sound = splash + chime; legend has more notes; volume 0 = silent; leap show=false hides picture", () => {
  const pg = makePage(() => 0.5);
  pg.send("fish:leap", { tier: "common", sound: 0.6, show: false });
  assert.strictEqual(pg.sounds.filter((x) => x[0] === "noise").length, 2, "two splashes");
  assert.strictEqual(pg.sounds.filter((x) => x[0] === "osc").length, 2, "2-note chime");
  assert.ok(!pg.els.leap || !String(pg.els.leap.className).includes("show"), "no picture when show=false");
  pg.sounds.length = 0;
  pg.send("fish:leap", { tier: "legend", sound: 0.6 });
  assert.strictEqual(pg.sounds.filter((x) => x[0] === "osc").length, 6, "5 notes + low hum");
  assert.ok(String(pg.els.leap.className).includes("show legend"));
  assert.ok(pg.els.flash.classList.contains("show"), "gold flash for legend");
  pg.sounds.length = 0;
  pg.send("fish:leap", { tier: "rare", sound: 0 });
  assert.strictEqual(pg.sounds.length, 0);
});

test("page: catch card + screen leap show the fish picture; broken picture falls back to emoji", () => {
  const pg = makePage(() => 0.5);
  const IMG = "fw://resources/Portkey_Fishing/ui/img/fish_carp.webp";
  pg.send("fish:caught", { label: "ปลาคาร์พ", icon: "🐟", image: IMG, tier: "common", price: 5 });
  const card = pg.els.cIc.kids || [];
  assert.strictEqual(card.length, 1); assert.strictEqual(card[0].tag, "img"); assert.strictEqual(card[0].src, IMG);
  card[0].onerror();
  assert.strictEqual(pg.els.cIc.textContent, "🐟", "emoji when picture fails");
  pg.send("fish:caught", { label: "ปลาคาร์พ", icon: "🐟", tier: "common", price: 5 });
  assert.strictEqual(pg.els.cIc.textContent, "🐟", "no image = emoji");
  pg.send("fish:leap", { tier: "rare", image: IMG, sound: 0 });
  const fl = pg.els["leap>path"];
  const im = (fl.kids || []).find((k) => k.tag === "img");
  assert.ok(im && im.src === IMG, "leap shows the picture");
  pg.send("fish:leap", { tier: "rare", image: IMG, sound: 0 });
  assert.strictEqual((fl.kids || []).filter((k) => k.tag === "img").length, 1, "old picture replaced, not stacked");
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log(`ok - ${name}`); } catch (e) { failed++; console.log(`FAIL - ${name}\n  ${e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n  ") : e}`); }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
