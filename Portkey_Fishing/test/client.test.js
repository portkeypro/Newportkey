// เทสจำลองฝั่งผู้เล่นสำหรับ Portkey_Fishing/client/main.js และ ui/hud.html
// รัน: node Portkey_Fishing/test/client.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
const HTML = fs.readFileSync(path.join(__dirname, "..", "ui", "hud.html"), "utf8");

function makeClient(opts = {}) {
  const on = {}, webOn = {}, toServer = [], toView = [], errors = [], intervals = [], timeouts = [], clips = [], keys = {}, lp = [], local = [];
  let pos = opts.pos || { x: 0, y: 0, z: 0 }, stopped = 0, focus = null;
  const ctx = {
    JSON, Math, Number, String, Object, Array, Date,
    console: { log: () => {}, warn: (...a) => errors.push(a.join(" ")), error: (...a) => errors.push(a.join(" ")) },
    setInterval: (fn) => { intervals.push(fn); return intervals.length; }, clearInterval: () => {},
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; }, clearTimeout: () => {},
    Events: { on: (n, fn) => { (on[n] = on[n] || []).push(fn); }, emitServer: (n, d) => toServer.push([n, JSON.parse(d)]), emit: (n, d) => { try { local.push([n, JSON.parse(d)]); } catch { /* ไม่ใช่ JSON */ } }, listenerCount: (n) => (opts.shop && n === "portkey:shopShow" ? 1 : 0) },
    Web: {
      createView: () => (opts.viewFails ? -1 : 9),
      on: (id, n, fn) => { webOn[n] = fn; },
      emit: (id, n, d) => toView.push([n, JSON.parse(JSON.stringify(d))]),
      focusView: (id, f) => { focus = f; },
      destroyView: () => {},
    },
    Key: { bind: (k, a, f) => { keys[k] = typeof a === "function" ? a : f; } },
    Game: { lockControls: (v) => lp.push(["lockControls", v]) },
    LocalPlayer: {
      anchor: (a) => { lp.push(["anchor", a]); return opts.anchorFails ? false : true; },
      releaseAnchor: () => lp.push(["release"]),
      stopPlayerInput: () => lp.push(["stopInput"]),
      restorePlayerInput: () => lp.push(["restoreInput"]),
      getRotation: () => ({ pitch: 0, yaw: 33, roll: 0 }),
      getPosition: () => pos,
      playClip: (c, o) => { clips.push([c, o]); return true; },
      stopEmote: () => { stopped++; },
    },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "client/main.js" });
  timeouts.shift()(); // start() หลังรอ 3 วินาที
  return {
    toServer, toView, errors, clips, webOn, timeouts, keys, lp, local,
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
  assert.deepStrictEqual(c.lastView("fish:near"), { near: true, name: "Lake", fade: 5 });
  c.server("pkfish:spots", { list: [{ id: "s1", name: "Lake", x: 0, y: 0, z: 0, r: 800 }], hintFadeSec: 0 }); // v1.7.3 แอดมินตั้ง 0 = โชว์ตลอด
  assert.deepStrictEqual(c.lastView("fish:near"), { near: true, name: "Lake", fade: 0 });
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

test("shops: near hint, E opens (server checks), page actions carry the shop id, walking away closes", () => {
  const c = makeClient({ pos: { x: 0, y: 0, z: 0 } });
  c.ready();
  c.keys.e(); // ไม่ได้อยู่ใกล้ร้าน = ไม่ส่งอะไร
  assert.ok(!c.toServer.some((x) => x[0] === "pkfish:shopOpen"));
  c.server("pkfish:shops", { list: [{ id: "p1", name: "ร้านเหยื่อ", type: "bait", x: 100, y: 0, z: 0, r: 300 }] });
  assert.deepStrictEqual(c.lastView("fish:shopNear"), { near: true, name: "ร้านเหยื่อ", type: "bait" });
  c.keys.e();
  assert.deepStrictEqual(c.toServer.filter((x) => x[0] === "pkfish:shopOpen").pop()[1], { id: "p1" });
  c.server("pkfish:shop", { id: "p1", name: "ร้านเหยื่อ", type: "bait", baits: [], fish: [] });
  assert.strictEqual(c.lastView("fish:shop").id, "p1");
  assert.strictEqual(c.focus, true, "mouse for the shop page");
  c.webOn["fish:shopAct"](JSON.stringify({ op: "buy", bait: "leech", n: 1 }));
  assert.deepStrictEqual(c.toServer.pop(), ["pkfish:shopAct", { op: "buy", bait: "leech", n: 1, id: "p1" }]);
  c.setPos({ x: 2000, y: 0, z: 0 }); c.tick();
  assert.ok(c.lastView("fish:shopHide"), "walked away");
  assert.strictEqual(c.focus, false);
  assert.deepStrictEqual(c.toServer.pop(), ["pkfish:shopClose", {}]);
  // ปิดจากปุ่มในหน้า
  c.setPos({ x: 0, y: 0, z: 0 }); c.tick(); c.server("pkfish:shop", { id: "p1", type: "bait" });
  c.webOn["fish:shopClose"]();
  assert.strictEqual(c.focus, false);
  // มินิเกมเริ่ม = ปิดร้าน
  c.server("pkfish:shop", { id: "p1", type: "bait" });
  c.server("pkfish:fight", { tier: "common", secs: 15 });
  assert.ok(c.toServer.some((x) => x[0] === "pkfish:shopClose"));
  c.keys.e();
  assert.strictEqual(c.toServer.filter((x) => x[0] === "pkfish:shopOpen").length, 1, "no shop during the minigame");
  assert.deepStrictEqual(c.errors, []);
});

test("v1.16.0 Portkey_Shop is here: uses its window, buy / sell / sell all / close go to our server, old page stays shut", () => {
  const c = makeClient({ pos: { x: 0, y: 0, z: 0 }, shop: true }); c.ready();
  c.server("pkfish:shops", { list: [{ id: "p1", name: "ร้าน", type: "both", x: 0, y: 0, z: 0, r: 300 }] });
  c.server("pkfish:shop", { id: "p1", type: "both", baits: [], fish: [], win: { id: "p1", stock: [], buy: [] } });
  assert.deepStrictEqual(c.local.pop(), ["portkey:shopShow", { res: "Portkey_Fishing", data: { id: "p1", stock: [], buy: [] } }]);
  assert.strictEqual(c.lastView("fish:shop"), undefined); assert.notStrictEqual(c.focus, true);
  const act = (d) => { c.fire("portkey:shopAct", JSON.stringify({ res: "Portkey_Fishing", ...d })); return c.toServer[c.toServer.length - 1]; };
  assert.deepStrictEqual(act({ type: "buy", itemId: "leech", qty: 3 }), ["pkfish:shopAct", { op: "buy", bait: "leech", n: 3, id: "p1" }]);
  assert.deepStrictEqual(act({ type: "sell", itemId: "fish_carp", qty: 2 }), ["pkfish:shopAct", { op: "sell", itemId: "fish_carp", n: 2, id: "p1" }]);
  assert.deepStrictEqual(act({ type: "sellAll" }), ["pkfish:shopAct", { op: "sellAll", id: "p1" }]);
  const n = c.toServer.length; c.fire("portkey:shopAct", JSON.stringify({ res: "sixski-pets", type: "sellAll" })); assert.strictEqual(c.toServer.length, n, "other system's shop");
  c.server("pkfish:notify", { msg: "เงินไม่พอ", kind: "bad" });
  assert.deepStrictEqual(c.local.pop(), ["portkey:shopMsg", { res: "Portkey_Fishing", msg: "เงินไม่พอ", ok: false }]);
  assert.deepStrictEqual(act({ type: "close" }), ["pkfish:shopClose", {}]);
  c.server("pkfish:shop", { id: "p1", type: "both", win: { id: "p1" } }); c.setPos({ x: 5000, y: 0, z: 0 }); c.tick();
  assert.strictEqual(c.local.pop()[0], "portkey:shopHide"); assert.deepStrictEqual(c.errors, []);
});

test("page shop: bait tab buy / pick buttons, fish tab sell buttons, Esc closes", () => {
  const pg = makePage(() => 0.5);
  pg.send("fish:shopNear", { near: true, name: "ร้านรวม", type: "both" });
  assert.ok(String(pg.els.shint.innerHTML).includes("<kbd>E</kbd> เปิดร้าน"));
  pg.send("fish:shop", { id: "p1", name: "ร้านรวม", type: "both", money: 20, currency: "Sickles", bag: true,
    baits: [{ id: "lacewing", label: "แมลงปีกลูกไม้", icon: "🪰", image: "x.webp", note: "พื้นฐาน", price: 5, owned: 0, picked: false }, { id: "murtlap", label: "หนวด", icon: "🐙", note: "", price: 80, owned: 1, picked: true }],
    fish: [{ itemId: "fish_carp", label: "ปลาคาร์พ", icon: "🐟", tier: "common", price: 10, n: 3 }] });
  const html = String(pg.els.shList.innerHTML);
  assert.ok(html.includes('data-sh="buy" data-b="lacewing" data-n="1" >'), "can buy cheap bait");
  assert.ok(/data-b="murtlap" data-n="1" disabled/.test(html), "too expensive = disabled");
  assert.ok(html.includes("ใช้อยู่"));
  const click = (attrs) => pg.els.shop.on.click({ target: { closest: () => ({ dataset: attrs, disabled: false }) } });
  click({ sh: "buy", b: "lacewing", n: "10" });
  assert.deepStrictEqual(pg.events.pop(), ["fish:shopAct", { op: "buy", bait: "lacewing", n: 10 }]);
  click({ sh: "tab", v: "fish" });
  assert.ok(String(pg.els.shList.innerHTML).includes('data-sh="sell" data-i="fish_carp" data-n="3"'));
  assert.ok(String(pg.els.shFt.innerHTML).includes("ขายปลาทั้งหมด 30"));
  click({ sh: "sellAll" });
  assert.deepStrictEqual(pg.events.pop(), ["fish:shopAct", { op: "sellAll" }]);
  pg.key("keydown", "Escape");
  assert.deepStrictEqual(pg.events.pop(), ["fish:shopClose", {}]);
  assert.ok(!pg.els.shop.classList.contains("show"));
});

test("admin-page.js: draws every tab from server state and sends the right actions", () => {
  const SRC_PAGE = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8");
  const acts = [], sheets = [];
  let page = null;
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const SX = { esc, act: (id, t, d) => acts.push([id, t, d]), row: (at, ic, a, b, r) => `<div ${at}>${ic}${a}${b || ""}${r || ""}</div>`, sw: (on, at) => `<button ${at}></button>`,
    toast: () => {}, renderAll: () => {}, askText: (...a) => sheets.push(["ask", ...a]), pickList: (...a) => sheets.push(["pick", ...a]), registerPage: (id, def) => { page = def; } };
  const ctx = { window: { SX }, JSON, Math, Number, String, Object, Array };
  vm.createContext(ctx); vm.runInContext(SRC_PAGE, ctx);
  const X = { admin: true, currency: "Sickles", bag: true, npcApi: true, objApi: false, spotRadiusM: 8, shopRangeM: 3, baitNeed: true,
    spots: [{ id: "s1", name: "Lake", r: 8, custom: false, d: 2 }],
    shops: [{ id: "p1", name: "ร้านเหยื่อ", type: "bait", npc: "PercivalPippin", stall: { style: "potions", yaw: 0, fwd: 110, side: 0, z: 0, pole: true }, d: null, status: { npc: "ok", stall: "no WorldObject API" } }],
    types: [["bait", "ร้านขายเหยื่อ"], ["fish", "ร้านรับซื้อปลา"], ["both", "ร้านรวม"]], stalls: [["potions", "แผงขายยา"], ["none", "ไม่มี"]], npcs: [["PercivalPippin", "Percival Pippin"]],
    baits: [{ id: "lacewing", label: "แมลง", icon: "🪰", image: "a.webp", note: "n", price: 5 }], fish: [{ id: "carp", label: "คาร์พ", tier: "common", icon: "🐟", image: "", price: 10 }] };
  assert.strictEqual(page.data(X), true);
  let h = page.render();
  assert.ok(h.includes("ร้านเหยื่อ") && h.includes("WorldObject"), "shop list + warning");
  const click = (ds) => page.click({ target: { closest: () => ({ dataset: ds }) } });
  click({ pf: "open", id: "p1" });
  h = page.render();
  assert.ok(h.includes("ขยับแผง") && h.includes("Percival Pippin"));
  click({ pf: "nudge", k: "z", v: "-5" });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "shopEdit", { id: "p1", nudge: { z: -5 } }]);
  click({ pf: "pole" });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "shopEdit", { id: "p1", pole: false }]);
  click({ pf: "style" });
  assert.strictEqual(sheets.pop()[0], "pick");
  click({ pf: "tab", v: "price" });
  h = page.render();
  assert.ok(h.includes("ราคาเหยื่อ") && h.includes("18:00-06:00") === h.includes("ปลาแสงจันทร์") && !h.includes("แช่แข็ง"));
  click({ pf: "need" });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "settings", { baitNeed: false }]);
  click({ pf: "tab", v: "spot" });
  assert.ok(page.render().includes("Lake"));
  click({ pf: "sgo", id: "s1" });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "spotGo", { id: "s1" }]);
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

test("v1.8 page minigame: difficulty stars, target box name + picture, mm:ss timer, Esc button gives up", () => {
  const pg = makePage(() => 0.5);
  pg.send("fish:fight", { ...FIGHT, tier: "rare", secs: 90, label: "ปลาเทราต์", icon: "🐟", image: "img/fish_trout.webp" });
  assert.ok(pg.els.game.className.includes("rare"));
  assert.strictEqual(pg.els.gDiff.textContent, "ยาก");
  assert.strictEqual((pg.els.gStars.innerHTML.match(/<i>/g) || []).length, 2);
  assert.strictEqual(pg.els.gTName.textContent, "ปลาเทราต์");
  assert.strictEqual(pg.els.gTTier.textContent, "(ระดับหายาก)");
  assert.ok((pg.els.gTPic.kids || []).some((k) => k.tag === "img" && k.src === "img/fish_trout.webp"));
  assert.strictEqual(pg.els.gTime.textContent, "01:30");
  assert.strictEqual(pg.els.gFishImg.src, "img/fish_trout.webp", "real fish picture swims in the bar");
  assert.ok(pg.els.gFishImg.classList.contains("show"));
  assert.strictEqual(pg.els.gFish.style.display, "none", "plain svg fish hidden");
  pg.frame(50); pg.frame(50);
  assert.ok(parseFloat(pg.els.gKnob.style.left) >= 0, "pull knob follows the bar");
  pg.els.gEsc.on.click();
  assert.deepStrictEqual(pg.events.find((e) => e[0] === "fish:result"), ["fish:result", { win: false }]);
  pg.send("fish:fight", { ...FIGHT, tier: "weird" });
  assert.strictEqual(pg.els.gDiff.textContent, "ปกติ");
  assert.strictEqual(pg.els.gTName.textContent, "ปลาปริศนา", "no name = mystery fish");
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

// ---------------- v1.5.0 ล็อกขา / X เลิก / มินิเกมล็อกการเดิน + เมาส์ตามเอง ----------------
test("v1.5 lock legs: cast anchors the player facing the water, idle releases; lock off = no anchor", () => {
  const c = makeClient({ pos: { x: 100, y: 200, z: 395 } });
  c.server("pkfish:phase", { phase: "wait", lock: true, yaw: 135 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.lp[0])), ["anchor", { x: 100, y: 200, z: 300, yaw: 135 }]);
  c.server("pkfish:phase", { phase: "bite", secs: 3 });
  assert.strictEqual(c.lp.length, 1, "stays locked through the bite");
  c.server("pkfish:phase", { phase: "idle" });
  assert.deepStrictEqual(c.lp[1], ["release"]);
  c.server("pkfish:phase", { phase: "wait", lock: false, yaw: 10 });
  c.server("pkfish:phase", { phase: "idle" });
  assert.strictEqual(c.lp.length, 2, "lock off: nothing anchored or released");
  c.server("pkfish:phase", { phase: "wait", lock: true });
  assert.strictEqual(c.lp[2][1].yaw, 33, "no water direction = current facing");
  const c2 = makeClient({ anchorFails: true });
  c2.server("pkfish:phase", { phase: "wait", lock: true, yaw: 0 });
  c2.server("pkfish:phase", { phase: "idle" });
  assert.ok(!c2.lp.some((x) => x[0] === "release"), "anchor refused = nothing to release");
});
test("v1.5 X quits fishing (only while fishing, not in a shop); resourceStop unlocks", () => {
  const c = makeClient();
  assert.strictEqual(typeof c.keys.x, "function");
  c.keys.x();
  assert.ok(!c.toServer.some((x) => x[0] === "pkfish:quit"), "idle: X does nothing");
  c.server("pkfish:phase", { phase: "wait", lock: true, yaw: 0 });
  c.keys.x();
  assert.deepStrictEqual(c.toServer[c.toServer.length - 1], ["pkfish:quit", {}]);
  c.fire("resourceStop", "Portkey_Fishing");
  assert.ok(c.lp.some((x) => x[0] === "release"), "unlocked on stop");
});
test("v1.5 minigame stops walking / camera (A D and mouse go to the page), gives them back after", () => {
  const c = makeClient();
  c.ready();
  c.server("pkfish:phase", { phase: "wait", lock: true, yaw: 0 });
  c.server("pkfish:phase", { phase: "fight" });
  c.server("pkfish:fight", { tier: "common", secs: 30 });
  assert.ok(c.lp.some((x) => x[0] === "stopInput") && c.lp.some((x) => x[0] === "lockControls" && x[1] === true));
  assert.strictEqual(c.focus, true);
  c.webOn["fish:result"](JSON.stringify({ win: true }));
  assert.ok(c.lp.some((x) => x[0] === "restoreInput") && c.lp.some((x) => x[0] === "lockControls" && x[1] === false));
  assert.strictEqual(c.focus, false);
  c.server("pkfish:phase", { phase: "idle" });
  assert.strictEqual(c.lp[c.lp.length - 1][0], "release");
});
test("v1.5 page minigame: the zone follows the mouse without holding; X gives up", () => {
  const pg = makePage(() => 0.5);
  pg.send("fish:fight", FIGHT);
  pg.pointer("pointermove", 280); pg.frame(16);
  assert.strictEqual(Math.round(parseFloat(pg.els.zone.style.left)), 17, "zone centre at 30% without a click (left edge 17%)");
  pg.pointer("pointermove", 9999); pg.frame(16);
  assert.strictEqual(Math.round(parseFloat(pg.els.zone.style.left)), 74, "mouse past the bar = end of the bar");
  pg.key("keydown", "x");
  assert.deepStrictEqual(pg.events.find((e) => e[0] === "fish:result"), ["fish:result", { win: false }]);
  pg.pointer("pointermove", 100); // ไม่มีเกม = ไม่สนเมาส์ (ไม่พัง)
});
test("v1.5 admin-page.js: ⏱ tab draws times + leap turn and sends timing actions; 🧭 sets water direction", () => {
  const SRC_PAGE = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8");
  const acts = [], sheets = [];
  let page = null;
  const SX = { esc: (t) => String(t), act: (id, t, d) => acts.push([id, t, d]), row: (at, ic, a, b, r) => `<div ${at}>${ic}${a}${b || ""}${r || ""}</div>`, sw: (on, at) => `<button ${at}></button>`,
    toast: () => {}, renderAll: () => {}, askText: (...a) => sheets.push(a), pickList: () => {}, registerPage: (id, def) => { page = def; } };
  const ctx = { window: { SX }, JSON, Math, Number, String, Object, Array };
  vm.createContext(ctx); vm.runInContext(SRC_PAGE, ctx);
  page.data({ spots: [{ id: "s1", name: "Lake", r: 8, d: 1, faced: false }], shops: [], baits: [], fish: [], types: [], stalls: [], npcs: [],
    timing: { lockLegs: true, waitMin: 15, waitMax: 30, biteWindow: 3, mgSecs: 30, start: 15, pull: { common: 7.1, rare: 10, legend: 13.1 }, leap: { secs: 2.5, heightCm: 300, hang: 80, pitch: 0, roll: 90, yawOff: 0 } } });
  const click = (ds) => page.click({ target: { closest: () => ({ dataset: ds }) } });
  click({ pf: "tab", v: "spot" });
  assert.ok(page.render().includes("ยังไม่ตั้งทิศน้ำ"));
  click({ pf: "sface", id: "s1" });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "spotEdit", { id: "s1", faceHere: true }]);
  click({ pf: "tab", v: "time" });
  const h = page.render();
  for (const t of ["ล็อกขา", "15 วิ", "7.1 วิ", "13.1 วิ", "2.5 วิ", "ตะแคง (90°)"]) assert.ok(h.includes(t), t);
  click({ pf: "tm", k: "pull.rare" });
  const [, , cur, fn] = sheets.pop();
  assert.strictEqual(cur, "10");
  fn("12");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "timing", { pull: { rare: 12 } }]);
  click({ pf: "tm", k: "waitMin" }); sheets.pop()[3]("20");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "timing", { waitMin: 20 }]);
  click({ pf: "lturn", k: "roll", v: "-15" });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "timing", { leap: { nudge: { roll: -15 } } }]);
  click({ pf: "lock" });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "timing", { lockLegs: false }]);
  click({ pf: "ltest" });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "timing", { leap: { test: true } }]);
});

// ---------------- v1.6.0 ท่าปลาเข้ามือ ----------------
test("v1.6 catch loops Accio for animMs; hand event plays in -> hold (loop) -> out, then stops", () => {
  const c = makeClient();
  c.server("pkfish:caught", { label: "x", tier: "common", anim: "ACCIO", animMs: 3500 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.clips[c.clips.length - 1])), ["ACCIO", { loop: true }]);
  const n = c.timeouts.length;
  c.server("pkfish:hand", { in: "IN", inMs: 700, hold: "HOLD", holdMs: 1400, out: "OUT", outMs: 900 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c.clips[c.clips.length - 1])), ["IN", { loop: false }]);
  c.timeouts.splice(n).forEach((f) => f()); // ท่าดึงปลาเข้ามือจบ (ตัว 3500 ms เดิมถูกยกเลิกไปแล้ว)
  const last = () => JSON.parse(JSON.stringify(c.clips[c.clips.length - 1]));
  assert.deepStrictEqual(last(), ["HOLD", { loop: true }]);
  c.timeouts.splice(n).forEach((f) => f());
  assert.deepStrictEqual(last(), ["OUT", { loop: false }]);
  const stops = c.stopped;
  c.timeouts.splice(n).forEach((f) => f());
  assert.strictEqual(c.stopped, stops + 1, "stops after putting the fish away");
});
test("v1.6 hand moves skip empty steps and are ignored during a minigame", () => {
  const c = makeClient();
  c.server("pkfish:hand", { in: "", hold: "HOLD", holdMs: 100, out: "", outMs: 0 });
  assert.strictEqual(c.clips[c.clips.length - 1][0], "HOLD");
  c.ready();
  c.server("pkfish:phase", { phase: "fight" }); c.server("pkfish:fight", { tier: "common" });
  const k = c.clips.length;
  c.server("pkfish:hand", { in: "IN", inMs: 1, hold: "H", holdMs: 1, out: "O", outMs: 1 });
  assert.strictEqual(c.clips.length, k, "busy with the minigame");
});
test("v1.6 admin-page.js: fly / hand toggles, hand nudges, fish model button", () => {
  const SRC_PAGE = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8");
  const acts = [];
  let page = null;
  const SX = { esc: (t) => String(t), act: (id, t, d) => acts.push([id, t, d]), row: (at, ic, a, b, r) => `<div ${at}>${ic}${a}${b || ""}${r || ""}</div>`, sw: (on, at) => `<button ${at}></button>`,
    toast: () => {}, renderAll: () => {}, askText: () => {}, pickList: () => {}, registerPage: (id, def) => { page = def; } };
  const ctx = { window: { SX }, JSON, Math, Number, String, Object, Array };
  vm.createContext(ctx); vm.runInContext(SRC_PAGE, ctx);
  page.data({ spots: [], shops: [], baits: [], types: [], stalls: [], npcs: [], currency: "S",
    fish: [{ id: "carp", label: "คาร์พ", tier: "common", icon: "🐟", image: "", price: 10, model: "A" }],
    timing: { lockLegs: true, pull: {}, leap: { fly: true, secs: 2.5 }, hand: { on: true, secs: 3, scale: 1, x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 } } });
  const click = (ds) => page.click({ target: { closest: () => ({ dataset: ds }) } });
  const last = () => JSON.parse(JSON.stringify(acts.pop()));
  click({ pf: "tab", v: "price" });
  assert.ok(page.render().includes("🐟 แบบ A"));
  click({ pf: "fmodel", id: "carp" });
  assert.deepStrictEqual(last(), ["fishing", "fishModel", { id: "carp" }]);
  click({ pf: "tab", v: "time" });
  const h = page.render();
  assert.ok(h.includes("ปลาในมือ") && h.includes("ปลาลอยจากน้ำมาหาตัว"));
  click({ pf: "fly" }); assert.deepStrictEqual(last(), ["fishing", "timing", { leap: { fly: false } }]);
  click({ pf: "hon" }); assert.deepStrictEqual(last(), ["fishing", "timing", { hand: { on: false } }]);
  click({ pf: "hnudge", k: "z", v: "-2" }); assert.deepStrictEqual(last(), ["fishing", "timing", { hand: { nudge: { z: -2 } } }]);
  click({ pf: "htest" }); assert.deepStrictEqual(last(), ["fishing", "timing", { hand: { test: true } }]);
  click({ pf: "hreset" }); assert.deepStrictEqual(last(), ["fishing", "timing", { hand: { reset: true, test: true } }]);
});

// ---------------- v1.7.0 ท่าระหว่างรอปลา ----------------
test("v1.7 wait moves: loop, swap every swapMs, keep through the bite, fight takes over, idle stops", () => {
  const c = makeClient();
  c.ready();
  const last = () => JSON.parse(JSON.stringify(c.clips[c.clips.length - 1]));
  const n = c.timeouts.length;
  c.server("pkfish:phase", { phase: "wait", lock: false, anims: ["L1", "L2"], swapMs: 6000 });
  assert.deepStrictEqual(last(), ["L1", { loop: true }]);
  c.timeouts.splice(n).forEach((f) => f());
  assert.deepStrictEqual(last(), ["L2", { loop: true }]);
  c.server("pkfish:phase", { phase: "bite", secs: 3 });
  c.timeouts.splice(n).forEach((f) => f());
  assert.deepStrictEqual(last(), ["L1", { loop: true }], "still swapping during the bite");
  c.server("pkfish:phase", { phase: "fight" });
  c.server("pkfish:fight", { tier: "common", anim: "ACCIO" });
  assert.deepStrictEqual(last(), ["ACCIO", { loop: true }]);
  c.timeouts.splice(n).forEach((f) => f());
  assert.deepStrictEqual(last(), ["ACCIO", { loop: true }], "wait moves stopped for the minigame");
  const k = c.clips.length;
  c.server("pkfish:phase", { phase: "wait", anims: ["L1"] });
  assert.strictEqual(c.timeouts.length, n, "one move = no swap timer");
  const stops = c.stopped;
  c.server("pkfish:phase", { phase: "idle" });
  assert.strictEqual(c.stopped, stops + 1, "quit / escape stops the move");
  c.server("pkfish:phase", { phase: "wait", anims: [] });
  assert.strictEqual(c.clips.length, k + 1, "off = nothing played");
});

test("v1.7 admin-page.js: ⏱ tab shows the wait move and picks another", () => {
  const SRC_PAGE = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8");
  const acts = [], picks = [];
  let page = null;
  const SX = { esc: (t) => String(t), act: (id, t, d) => acts.push([id, t, d]), row: (at, ic, a, b, r) => `<div ${at}>${ic}${a}${b || ""}${r || ""}</div>`, sw: (on, at) => `<button ${at}></button>`,
    toast: () => {}, renderAll: () => {}, askText: () => {}, pickList: (...a) => picks.push(a), registerPage: (id, def) => { page = def; } };
  const ctx = { window: { SX }, JSON, Math, Number, String, Object, Array };
  vm.createContext(ctx); vm.runInContext(SRC_PAGE, ctx);
  page.data({ spots: [], shops: [], baits: [], fish: [], types: [], stalls: [], npcs: [],
    timing: { waitAnim: "looking", waitStyles: [["looking", "ส่องหาปลา"], ["twirl", "ตวัดไม้"], ["off", "ปิด"]], pull: {}, leap: {}, hand: {} } });
  const click = (ds) => page.click({ target: { closest: () => ({ dataset: ds }) } });
  click({ pf: "tab", v: "time" });
  assert.ok(page.render().includes("ท่าระหว่างรอปลา") && page.render().includes("ส่องหาปลา"));
  click({ pf: "wanim" });
  const [title, list, cur, fn] = picks.pop();
  assert.strictEqual(cur, "looking"); assert.strictEqual(list.length, 3);
  fn("twirl");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "timing", { waitAnim: "twirl" }]);
});

// ---------------- v1.7.1 การ์ดได้ปลา พื้นใส ไม่มีบรรทัดราคา ----------------
test("v1.7.1 caught card: picture + name + tier only, no price line, see-through background", () => {
  assert.ok(!HTML.includes('id="cPr"') && !HTML.includes("Glacius / Incendio ภายใน"), "price / spell line removed");
  const css = HTML.match(/\.card \{[^}]*\}/)[0];
  assert.ok(css.includes("background: transparent") && css.includes("border: 0") && css.includes("text-shadow"), css);
  const pg = makePage(() => 0.5);
  pg.send("fish:caught", { label: "ปลาไหล", icon: "🐍", tier: "rare", price: 18 });
  assert.ok(pg.els.card.className.includes("show") && pg.els.card.className.includes("rare"));
  assert.strictEqual(pg.els.cTr.textContent, "✨ ปลาหายาก");
  assert.ok(!pg.els.cPr || !pg.els.cPr.textContent, "nothing written to a price line");
});

test("v1.13 right-click at a spot asks for baits, page opens with focus; left-click picks + casts; leaving closes", () => {
  const c = makeClient({ pos: { x: 300, y: 0, z: 0 } });
  c.ready();
  c.server("pkfish:spots", { list: [{ id: "s1", name: "Lake", x: 0, y: 0, z: 0, r: 800 }] });
  c.tick();
  assert.strictEqual(typeof c.keys.mouse2, "function"); assert.strictEqual(typeof c.keys.mouse1, "function");
  c.keys.mouse2();
  assert.deepStrictEqual(c.toServer[c.toServer.length - 1], ["pkfish:baits", {}]);
  c.server("pkfish:baits", { list: [{ id: "lacewing", label: "L", owned: 5 }], picked: "lacewing" });
  assert.ok(c.lastView("fish:pick"), "picker shown"); assert.strictEqual(c.focus, true);
  c.webOn["fish:pickCast"](JSON.stringify({ bait: "lacewing" }));
  assert.deepStrictEqual(c.toServer[c.toServer.length - 1], ["pkfish:click", { bait: "lacewing" }]);
  assert.strictEqual(c.focus, false, "focus back to the game");
  c.server("pkfish:phase", { phase: "bite" });
  c.keys.mouse1();
  assert.deepStrictEqual(c.toServer[c.toServer.length - 1], ["pkfish:click", {}], "left-click at bite");
  c.server("pkfish:phase", { phase: "idle" });
  c.keys.mouse2(); c.server("pkfish:baits", { list: [], picked: null });
  c.setPos({ x: 5000, y: 0, z: 0 }); c.tick();
  assert.ok(c.lastView("fish:pickHide"), "walking away closes the picker");
});
test("v1.13 clicks away from a spot do nothing", () => {
  const c = makeClient({ pos: { x: 5000, y: 0, z: 0 } });
  c.ready();
  c.server("pkfish:spots", { list: [{ id: "s1", name: "Lake", x: 0, y: 0, z: 0, r: 800 }] });
  c.tick();
  const n = c.toServer.length;
  c.keys.mouse1(); c.keys.mouse2();
  assert.strictEqual(c.toServer.length, n);
});

test("v1.13.1 notices: emoji removed, gold line icon picked, ' · ' splits into a second line; names are escaped", () => {
  const pg = makePage(() => 0.5);
  pg.send("fish:toast", { msg: "🎣 เหวี่ยงเบ็ดแล้ว รอปลากินเหยื่อ... · 📦 หนวดปลาหมึก เหลือ 1" });
  let h = String(pg.els.toast.innerHTML);
  assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(h), "no emoji: " + h);
  assert.ok(h.includes('href="#i-rod"'), "rod icon");
  assert.ok(h.includes('<span class="t">เหวี่ยงเบ็ดแล้ว รอปลากินเหยื่อ...</span>') && h.includes('<span class="s">หนวดปลาหมึก เหลือ 1</span>'), h);
  pg.send("fish:toast", { msg: "✨ ได้ <b>ปลา</b>", kind: "good" });
  h = String(pg.els.toast.innerHTML);
  assert.ok(h.includes('href="#i-ok"') && h.includes("&lt;b&gt;") && !h.includes('class="s"'), h);
  pg.send("fish:toast", { msg: "❌ ปลาหลุด", kind: "bad" });
  assert.ok(String(pg.els.toast.innerHTML).includes('href="#i-no"'));
  pg.send("fish:near", { near: true, name: "Lake <x>", fade: 0 });
  h = String(pg.els.hint.innerHTML);
  assert.ok(h.includes("Lake &lt;x&gt;") && h.includes("<kbd>คลิกขวา</kbd>") && h.includes('href="#i-fish"'), h);
});

test("v1.14 admin-page.js: 🧪 tab draws 4 boxes from FishLab state and sends lab actions", () => {
  const SRC_PAGE = fs.readFileSync(path.join(__dirname, "..", "ui", "admin-page.js"), "utf8");
  const acts = [];
  let page = null;
  const SX = { esc: (t) => String(t), act: (id, t, d) => acts.push([id, t, d]), row: (at, ic, a, b, r) => `<div ${at}>${ic}${a}${b || ""}${r || ""}</div>`, sw: (on, at) => `<button ${at}></button>`,
    toast: () => {}, renderAll: () => {}, askText: () => {}, pickList: () => {}, registerPage: (id, def) => { page = def; } };
  const ctx = { window: { SX }, JSON, Math, Number, String, Object, Array };
  vm.createContext(ctx); vm.runInContext(SRC_PAGE, ctx);
  const LAB = { version: "1.5.0", cur: "s1", curName: "A เล็ก", sets: [{ id: "s1", name: "A เล็ก", model: "A", scale: 0.7 }], models: ["A", "B", "C"], worldObject: true, effects: true,
    soundFiles: ["water.mp3"], soundNames: { "water.mp3": "💧 น้ำไหล" }, fxSets: [{ ref: "fx:a", name: "✨ น้ำ" }],
    cfg: { model: "A", scale: 0.7, ms: 2500, ease: "hang", hang: 0.8, wiggle: 45, pitch: 0, roll: 0, yaw: 0, start: { f: 1, r: 0, u: 0 }, peak: { f: 1, r: 0, u: 0 }, end: { f: 1, r: 0, u: 0 },
      sounds: { start: { file: "water.mp3", vol: 0.8 }, peak: { file: "", vol: 0.8 }, trail: { file: "", vol: 0.8 }, end: { file: "", vol: 0.8 } }, fx: { start: { set: "fx:a" }, peak: { set: "" }, trail: { set: "", everyMs: 400 }, end: { set: "" } } } };
  page.data({ spots: [], shops: [], baits: [], fish: [], types: [], stalls: [], npcs: [], timing: { pull: {}, leap: {}, hand: {} }, lab: LAB, fishOk: false });
  const html = page.render();
  assert.ok(html.includes("🧪 ปลาลอย") && !html.includes("💰 ราคา"), "lab-only = only the 🧪 tab");
  assert.strictEqual((html.match(/class="fl-mom"/g) || []).length, 4);
  assert.ok(html.includes("💧 น้ำไหล") && html.includes("80%") && html.includes("✨ น้ำ") && html.includes("400 ms"));
  const click = (ds) => page.click({ target: { closest: () => ({ dataset: ds }) } });
  click({ pf: "lvol", k: "start", d: "1" });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "lab", { t: "vol", d: { k: "start", v: 0.9 } }]);
  click({ pf: "ltry", k: "start" });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "lab", { t: "try", d: { k: "start" } }]);
  click({ pf: "levery", d: "-1" });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(acts.pop())), ["fishing", "lab", { t: "every", d: { v: 300 } }]);
  page.data({ spots: [], shops: [], baits: [], fish: [], types: [], stalls: [], npcs: [], timing: { pull: {}, leap: {}, hand: {} }, lab: null, fishOk: true });
  assert.ok(!page.render().includes("🧪 ปลาลอย"), "no FishLab = no tab");
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log(`ok - ${name}`); } catch (e) { failed++; console.log(`FAIL - ${name}\n  ${e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n  ") : e}`); }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exit(failed ? 1 : 0);
