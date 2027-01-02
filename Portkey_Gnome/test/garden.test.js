// จำลองเซิร์ฟ + เครื่องผู้เล่นหลายคน: สวนโนม · รัน: node Portkey_Gnome/test/garden.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const loadEco = (memfs) => { const m = { exports: {} }; new Function("module", "require", read("server/economy.js"))(m, (n) => (n === "fs" ? memfs : require(n))); return m.exports; };
const FEET = 95, POLE = "pkgn:post0";
function world(o = {}) {
  const clock = { t: 1e6 }, jobs = [], objs = {}, made = [], errors = [], sv = {}, svc = {}, players = [], files = o.files || {}, pages = {}, toasts = [], given = [], items = { pie: { id: "pie", label: "พาย", category: "food" }, wand: { id: "wand", label: "ไม้", category: "other" } };
  const S = { perms: new Set(["boss"]), ground: () => 0, full: false, rand: null, bag: true, hold: [], release: [], heard: [], stopped: [] };
  let seed = 7; const M = Object.create(Math); for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k];
  M.random = () => (S.rand !== null ? S.rand : (seed = (seed * 16807) % 2147483647) / 2147483647);
  const at = (fn, ms, every) => { const j = { fn, at: clock.t + ms, every }; jobs.push(j); return j; }, off = (j) => { const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); };
  const base = () => ({ JSON, Math: M, Number, String, Object, Array, Map, Set, Date: { now: () => clock.t }, console: { log() {}, warn: (...a) => errors.push(a.join(" ")), error: (...a) => errors.push(a.join(" ")) }, setTimeout: (f, ms) => at(f, ms), setInterval: (f, ms) => at(f, ms, ms), clearTimeout: off, clearInterval: off });
  const ECO = "/x/data/Portkey_Gnome/before-economy.json"; if (!o.eco && !files[ECO]) files[ECO] = JSON.stringify({ v: 1, at: "", status: "undone", before: {}, notes: [], data: null });   // เทสทั่วไป = ค่าเดิม · o.eco = ใส่ค่าใหม่จริง
  const memfs = { existsSync: (f) => !String(f).endsWith("before-economy.json") || f in files, readFileSync(f) { if (!(f in files)) throw new Error("ENOENT"); return files[f]; }, mkdirSync() {}, writeFileSync(f, d) { files[f] = d; }, renameSync(a, b) { files[b] = files[a]; delete files[a]; } };
  const host = { can: (p) => S.perms.has(p.name), registerPerms() {}, registerPage: (d) => { S.regs = (S.regs || 0) + 1; pages[d.id] = d; }, unregisterPage: (id) => { delete pages[id]; }, refreshPage() {}, hold: (p) => S.hold.push(p.name), release: (p, id) => S.release.push(id), notify: (p, t, ok) => toasts.push([p.name, t, ok]), log() {} };
  const bag = { items: () => Object.values(items), item: (id) => items[id] || null, categories: () => [{ id: "food", label: "อาหาร" }], ensureItem: (id, q) => { items[id] = { id, ...q }; }, give: (p, id, n) => { if (S.full) return { ok: false, msg: "กระเป๋าเต็ม" }; given.push([p.name, id, n]); return { ok: true }; }, library: () => ({ props: [] }), holdOf: () => ({}) };
  const s = base(); Object.assign(s, {
    process: { cwd: () => "/x" }, PlayerManager: { getAll: () => players.map((p) => Object.create(p)) },
    require: (n) => { if (n === "fs") return memfs; if (n === "./economy.js") return loadEco(memfs); if (n !== "./garden.js") return require(n); const m = { exports: {} }; vm.runInNewContext(`(function(module){${read("server/garden.js")}\n})`, s)(m); return m.exports; },
    Events: { on: (n, f) => (sv[n] = sv[n] || []).push(f), onClient: (n, f) => { svc[n] = f; } }, Audio: { playSoundOnPlayer: (p, e, q) => { S.heard.push([p.name, e, q.range]); return S.heard.length; }, stopSound: (i) => S.stopped.push(i), playSoundOnObject: (o, e) => { S.heard.push(["obj", e, o.id]); return 1; }, playSoundForPlayer: (p, e) => { S.heard.push([p.name, e, 0]); return S.deaf ? 0 : 1; } }, Exports: { register: (n, a) => { S.api = a; }, get: (n) => (n === "Portkey_Bag" ? (S.bag ? bag : null) : n === "Portkey_Effects" ? o.fx || null : o.fresh ? { ...host } : host) },
    WorldObject: { create(key, model, q) { const x = { key, model, ...q, born: clock.t, id: made.length + 1, setMaterialParam: () => true, setScale(v) { this.scale = v; }, set position(v) { this.x = v.x; this.y = v.y; this.z = v.z; }, set rotation(v) {}, setVirtualWorld(w, a) { this.area = a; }, attachTo(t, a, b) { this.on = { t, a }; if (t.on && t.on.t.props) { this.by = t.on.t; this.held = this.by.props.pkgn_hold = { socket: t.on.a, offset: { ...a, ...b, scale: this.scale } }; } return true; } }; objs[key] = x; made.push(x); return x; }, destroy: (k) => { const x = objs[k]; if (x && x.by && x.by.props.pkgn_hold === x.held) delete x.by.props.pkgn_hold; delete objs[k]; } } });
  function join(name, x, y) {
    const cl = {}, keys = {}, p = { id: (S.ids = (S.ids || 0) + 1), name, pos: { x, y, z: S.ground(x, y) + FEET }, body: 0, area: "Overland", props: {}, chat: [], shapes: {}, swallow: new Set(), ui: null, cl, keys, sendChat: (t) => p.chat.push(t), location: () => ({ ...p.pos, yaw: 0, areaId: p.area }), equipProp: (m, q) => { p.props[q.key] = q; }, clearProp: (k) => { delete p.props[k]; }, teleport: (a, b, c) => { p.pos = { x: a, y: b, z: c }; }, emit: (e, d) => (cl[e] || []).slice().forEach((f) => f(d)) };
    const c = base(), ready = {}; Object.assign(c, {
      Events: { on: (n, f) => (cl[n] = cl[n] || []).push(f), emit() {}, emitServer: (n, d) => svc[n](p, p.tamper ? p.tamper(n, d) : d) }, Camera: { capture: () => ({ rotation: { yaw: 0, pitch: 0 } }) }, Game: { setKeySwallowed: (k, v) => { if (v) p.swallow.add(k); else p.swallow.delete(k); } },
      Key: { bind: (k, st, f) => { keys[k] = f; return true; } }, Shapes: { create: (k, q) => { p.shapes[k] = q; }, update: (k, q) => { if (!p.shapes[k]) return false; Object.assign(p.shapes[k], q); return true; }, destroy: (k) => { delete p.shapes[k]; } },
      Web: { createView: () => 1, on: (v, n, f) => { ready[n] = f; at(() => f(), 50); }, emit: (v, n, d) => { if (n === "gn:cry" && d.snd === "walk") (p.talks = p.talks || []).push([clock.t, d.vols[0], d.who]); else if (n === "gn:cry") (p.cries = p.cries || [], d.off ? (p.crying = false) : d.loop && p.crying ? (p.vol = d.vols[0]) : (p.crying = !!d.loop, p.cries.push(p.vol = d.vols[0]), p.heard = d)); else if (n === "gn:snds") p.snds = d; else p.ui = d; }, hideView() {}, showView() {}, destroyView() { p.ui = null; } },
      LocalPlayer: { setCastingEnabled: (v) => { p.cast = v; }, getPosition: () => p.pos, playClip: () => true, getRotation: () => ({ pitch: 0, yaw: p.body, roll: 0 }), stopEmote: () => true, setPropOffset: () => true },
      World: { lineTrace(a, b) { if (p.noGround) return null; const ga = a.z - S.ground(a.x, a.y), gb = b.z - S.ground(b.x, b.y); if (ga < 0 || gb > 0 || S.ground(a.x, a.y) === null) return null; const k = ga / (ga - gb || 1); return { location: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k } }; } } });
    for (const f of ["client/main.js", "client/garden.js"]) vm.runInNewContext(read(f), c);
    p.go = (a, b) => { p.pos = { x: a, y: b, z: (S.ground(a, b) || 0) + FEET }; }; p.press = (k) => keys[k](); players.push(p); return p;
  }
  vm.runInNewContext(read("server/main.js"), s);
  const w = { S, objs, made, errors, files, pages, toasts, given, players, jobs, clock, join, svc, fire: (n, ...a) => (sv[n] || []).forEach((f) => f(...a)), cmd: (p, t) => sv.chatCommand.forEach((f) => f(p, `/${t}`, t.split(" ")[0], t.split(" ").slice(1))),
    act: (p, t, d) => pages.gnome.act(p, t, d), state: (p, q) => pages.gnome.state(p, q || {}), file: () => JSON.parse(Object.entries(files).find(([k]) => k.endsWith("gardens.json"))[1]).list,
    now: () => clock.t, live: () => Object.values(objs).filter((x) => /SK_Gnome/.test(x.model) && !x.on), mounds: () => Object.values(objs).filter((x) => /Mound/.test(x.model)), said: (re) => toasts.some((t) => re.test(t[1])),
    wait(ms) { const end = clock.t + ms; for (;;) { const j = jobs.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!j) break; clock.t = Math.max(clock.t, j.at); if (j.every) j.at += j.every; else off(j); j.fn(); } clock.t = end; } };
  return w;
}
const SQ = [[0, 0], [2000, 0], [2000, 2000], [0, 2000]], HOLES = [[400, 400], [1600, 400], [1000, 1600]];
/** แอดมินเดินปักสวนด้วยปุ่มจริง */
function plant(w, b, pts = SQ, holes = HOLES, id = "gdaaaa1", name = "สวนวีสลีย์") {
  assert.strictEqual(w.act(b, "add", { id, name }), null);
  for (const [x, y] of pts) { b.go(x, y); b.press("g"); } b.go(pts[0][0] + 40, pts[0][1] + 40); b.press("g");
  for (const [x, y] of holes) { b.go(x, y); b.press("g"); }
  b.press("enter"); w.wait(1500);
}
function ready(o = {}) { const w = world(o), b = w.join("boss", 0, 0); plant(w, b); if (!o.eco && !o.plain) w.act(b, "set", { id: "gdaaaa1", k: "bag", v: true }); b.go(9000, 0); return { w, b }; }
const T = [], test = (n, f) => T.push([n, f]);

test("ปักเขตในเกม: เมนูหด เดินปักมุม บรรจบ ปักรู บันทึก แล้วเมนูกลับมา", () => {
  const w = world(), b = w.join("boss", 0, 0); w.S.ground = (x) => x * 0.1;
  assert.strictEqual(w.act(b, "add", { id: "gdaaaa1", name: "สวน" }), null); assert.deepStrictEqual(w.S.hold, ["boss"]); w.wait(200); assert.strictEqual(b.ui.pin.corners, 0); assert.ok(b.swallow.has("g") && b.swallow.has("x"));
  for (const [x, y] of [...SQ.slice(0, 3), [1000, 3000], [0, 2000]]) { b.go(x, y); b.press("g"); } w.wait(200); assert.strictEqual(b.ui.pin.corners, 5); b.go(500, 1500); w.wait(100); assert.ok(b.shapes[POLE] && b.shapes["pkgn:me"], Object.keys(b.shapes).join());
  b.press("enter"); assert.ok(w.said(/บรรจบ/)); b.go(1000, 0); b.go(60, 30); b.press("g"); assert.strictEqual(b.ui.pin.closed, true);
  b.press("enter"); assert.ok(w.said(/อย่างน้อย 1 รู/)); b.go(5000, 5000); b.press("g"); assert.ok(w.said(/รูต้องอยู่ในเขต/)); b.go(500, 500); b.press("g"); b.press("backspace"); assert.strictEqual(b.ui.pin.holes, 0); b.press("backspace"); assert.strictEqual(b.ui.pin.closed, false); b.go(0, 0); b.press("g"); b.go(500, 500); b.press("g");
  b.press("enter"); w.wait(2000); const [g] = w.file(); assert.strictEqual(g.pts.length, 5); assert.strictEqual(g.holes[0].z, 50); assert.ok(g.map && g.map.h.every((v) => v !== null)); assert.deepStrictEqual(w.S.release, ["gnome"]);
  w.wait(200); assert.deepStrictEqual(b.shapes, {}); assert.ok(!b.ui.pin); assert.ok(!b.swallow.has("x")); assert.strictEqual(w.mounds().length, 1); assert.deepStrictEqual(w.errors, []);
});
test("ปักผิด: เส้นตัดกัน ใกล้ไป ไกลไป คนละแผนที่ · ยกเลิกไม่บันทึก · ปรับแล้วยกเลิกของเดิมอยู่", () => {
  const w = world(), b = w.join("boss", 0, 0); w.act(b, "add", { id: "gdaaaa1", name: "สวน" });
  const at = (x, y) => { b.go(x, y); b.press("g"); }; at(0, 0); at(2000, 0); at(2050, 0); assert.ok(w.said(/ใกล้มุม/)); at(2000, 2000); at(1000, -500); assert.ok(w.said(/เส้นตัดกับ/)); at(9000, 9000); assert.ok(w.said(/ไม่เกิน 80 เมตร/)); b.area = "Hogwarts"; at(500, 1500); assert.ok(w.said(/คนละแผนที่/)); b.area = "Overland";
  b.press("x"); w.wait(1000); assert.strictEqual(w.state(b).list.length, 0);
  plant(w, b); w.act(b, "edit", { id: "gdaaaa1" }); at(0, 0); b.press("x"); assert.strictEqual(w.state(b).list[0].corners, 4);
});
test("จำนวนโนมอยู่ในช่วง · ไม่มีคนใกล้ไม่สร้าง · ออกห่างแล้วเก็บ · ทุกตัวอยู่ในเขต", () => {
  const { w } = ready(); w.wait(20000); assert.strictEqual(w.live().length, 0);
  const p = w.join("a", 3500, 1000); w.wait(8000); const n = w.live().length; assert.ok(n >= 10 && n <= 16, String(n));
  for (let i = 0; i < 60; i++) { w.wait(1000); const k = w.live().length; assert.ok(k >= 10 && k <= 30, String(k)); }
  const G = w.made.filter((x) => /SK_Gnome/.test(x.model)); assert.ok(G.some((x) => /Walk/.test(x.animation)));
  for (const g of G) assert.ok(g.x > -5 && g.x < 2005 && g.y > -5 && g.y < 2005 && Math.abs(g.z) < 2, JSON.stringify([g.x, g.y, g.z]));
  p.go(90000, 0); w.wait(20000); assert.strictEqual(w.live().length, 0); assert.deepStrictEqual(w.errors, []);
});
test("เดินต่อเนื่อง: ตัวใหม่เริ่มตรงที่ตัวเก่าหยุด", () => {
  const { w, b } = ready(); w.act(b, "set", { id: "gdaaaa1", k: "min", v: 1 }); w.act(b, "set", { id: "gdaaaa1", k: "max", v: 1 }); w.join("a", 3500, 1000); w.wait(200000);
  const G = w.made.filter((x) => /SK_Gnome/.test(x.model)); assert.ok(G.length > 6);
  for (let i = 1; i < G.length; i++) { const a = G[i - 1], s = a.motion ? (a.motion.speed * (G[i].born - a.born)) / 1000 : 0, h = a.motion ? (a.motion.heading * Math.PI) / 180 : 0; assert.ok(Math.hypot(a.x + Math.cos(h) * s - G[i].x, a.y + Math.sin(h) * s - G[i].y) < 8, `${i}`); }
});
test("เห็นคนใกล้ วิ่งหนีลงรู แล้วโผล่ใหม่ จำนวนไม่หาย", () => {
  const { w } = ready(), p = w.join("a", 3500, 1000); w.wait(8000); const t = w.live()[0]; p.go(t.x + 150, t.y); w.wait(400); assert.ok(w.live().some((x) => /Run/.test(x.animation)));
  p.go(3500, 1000); w.wait(20000); assert.ok(w.live().length >= 10);
});
/** ไปยืนข้างโนมแล้วกดจับ */
function catchOne(w, p) { for (let i = 0; i < 200; i++) { const g = w.live().find((x) => !x.motion); if (g) { p.go(g.x + 60, g.y); w.wait(200); if (p.swallow.has("f")) { p.press("f"); if (p.props.pkgn_hold) return; } } w.wait(500); } assert.fail("จับไม่ได้"); }
test("กด F จับ: ขึ้นในมือ ไม่มีป้ายบอกปุ่ม · ตัวใหม่โผล่ตามเวลา · คนแรกได้คนเดียว · จับสองตัวไม่ได้", () => {
  const { w } = ready(), p = w.join("a", 3500, 1000); w.wait(8000); catchOne(w, p); const q = w.join("b", p.pos.x, p.pos.y); w.wait(200);
  assert.deepStrictEqual(Object.keys(p.ui || {}), [], "ไม่มีป้ายบอกปุ่ม"); assert.ok(p.swallow.has("g")); assert.strictEqual(p.cast, false);
  for (let id = 1; id < 60; id++) w.svc["pkgn:grab"](p, JSON.stringify({ id })); assert.strictEqual(Object.keys(p.props).length, 1);
  q.go(40000, 0); for (let id = 1; id < 60; id++) w.svc["pkgn:grab"](q, JSON.stringify({ id })); assert.deepStrictEqual(q.props, {});
  p.go(3500, 1000); w.wait(40000); assert.ok(p.props.pkgn_hold, "ถือได้ไม่จำกัดเวลา"); assert.ok(w.live().length >= 10);
});
test("ขว้างพ้นเขต: นับ ได้ของ · ไม่พ้น: วิ่งกลับลงรู ไม่ได้ของ", () => {
  const { w, b } = ready(); w.act(b, "item", { id: "gdaaaa1", item: "pie", on: true }); w.act(b, "set", { id: "gdaaaa1", k: "chance", v: 100 }); const p = w.join("a", 3500, 1000); w.wait(8000);
  catchOne(w, p); p.go(1900, 1000); p.body = 0; p.keys.mouse1(); w.wait(8000); assert.ok(w.said(/พ้นสวนแล้ว/)); assert.deepStrictEqual(w.given, [["a", "pie", 1]]); assert.deepStrictEqual(p.props, {}); w.wait(6000); assert.ok(!w.live().some((x) => x.x > 2100));
  p.go(3500, 1000); w.S.ground = () => 0; catchOne(w, p); p.go(-3500, 1000); p.body = 0; const n = w.given.length; p.keys.mouse1(); w.wait(3500); w.wait(4000); assert.ok(w.said(/ยังไม่พ้นสวน/), JSON.stringify(w.toasts.slice(-2))); assert.strictEqual(w.given.length, n); assert.deepStrictEqual(w.errors, []);
});
test("โอกาส 0 ไม่ได้ของ · กระเป๋าเต็มบอก", () => {
  const { w, b } = ready(); w.act(b, "item", { id: "gdaaaa1", item: "pie", on: true }); w.act(b, "set", { id: "gdaaaa1", k: "chance", v: 0 }); const p = w.join("a", 3500, 1000); w.wait(8000);
  const toss = () => { p.go(3500, 1000); catchOne(w, p); p.go(1900, 1000); p.keys.mouse1(); w.wait(8000); };
  toss(); assert.strictEqual(w.given.length, 0); w.act(b, "set", { id: "gdaaaa1", k: "chance", v: 100 }); w.S.full = true; toss(); assert.ok(w.said(/กระเป๋าใส่ไม่ได้/));
});
test("ขว้างไม่ได้ตรงนี้: ถือต่อ แล้วขว้างใหม่ได้", () => {
  const { w } = ready(), p = w.join("a", 3500, 1000); w.wait(8000); catchOne(w, p); p.go(1900, 1000); p.noGround = true; p.keys.mouse1(); w.wait(3000); assert.ok(p.props.pkgn_hold); assert.ok(w.said(/ขว้างตรงนี้ไม่ได้/)); w.wait(6000); assert.ok(p.props.pkgn_hold);
  p.noGround = false; p.keys.mouse1(); w.wait(8000); assert.ok(w.said(/พ้นสวนแล้ว/)); assert.strictEqual(p.cast, true);
});
test("กด G เก็บเข้ากระเป๋า · เต็มแล้วยังอยู่ในมือ · ปิดสวิตช์แล้วเก็บไม่ได้", () => {
  const { w, b } = ready(), p = w.join("a", 3500, 1000); w.wait(8000); catchOne(w, p); w.S.full = true; p.press("g"); assert.ok(p.props.pkgn_hold); assert.ok(w.said(/กระเป๋าเต็ม/));
  w.S.full = false; p.press("g"); assert.deepStrictEqual(w.given, [["a", "gnome", 1]]); assert.deepStrictEqual(p.props, {}); w.svc["pkgn:keep"](p); assert.strictEqual(w.given.length, 1);
  w.act(b, "set", { id: "gdaaaa1", k: "bag", v: false }); p.go(3500, 1000); catchOne(w, p); w.svc["pkgn:keep"](p); assert.strictEqual(w.given.length, 1);
});
test("สวนใหม่: ปิดเก็บเข้ากระเป๋าไว้ก่อน เปิดเองได้ในเมนู", () => {
  const { w, b } = ready({ plain: true }), p = w.join("a", 3500, 1000); assert.strictEqual(w.file()[0].bag, false); w.wait(8000); catchOne(w, p); p.press("g"); w.svc["pkgn:keep"](p); assert.strictEqual(w.given.length, 0); assert.ok(p.props.pkgn_hold, "ยังถืออยู่");
  w.act(b, "set", { id: "gdaaaa1", k: "bag", v: true }); p.go(1900, 1000); p.keys.mouse1(); w.wait(9000); p.go(3500, 1000); w.wait(3000); catchOne(w, p); p.press("g"); assert.strictEqual(w.given.length, 1);
});
test("เมนูอื่นเปิดอยู่: ไม่ยึดปุ่ม F", () => {
  const { w } = ready(), p = w.join("a", 3500, 1000); w.wait(8000); p.cl["portkey:uiOpen"].forEach((f) => f(true)); let g; for (let i = 0; !g && i < 200; i++) { w.wait(200); g = w.live().find((x) => !x.motion); } p.go(g.x + 50, g.y); w.wait(200); assert.ok(!p.swallow.has("f"));
});
test("เสียงร้อง: ดังตอนจับ คนรอบ ๆ ได้ยิน · เลือกแล้วได้ฟังคนเดียว · ปิดได้ · เกมไม่เล่นบอก", () => {
  const { w, b } = ready(), p = w.join("a", 3500, 1000), id = "gdaaaa1"; w.wait(8000); const q = w.join("q", 0, 0), z = w.join("z", 90000, 0);
  Object.defineProperty(q, "pos", { get: () => ({ x: p.pos.x, y: p.pos.y, z: p.pos.z + 1200 }), set() {} }); catchOne(w, p); w.wait(200); assert.strictEqual(p.cries.length, 1); assert.ok(p.cries[0] > 0.75); assert.ok(q.cries && q.cries.length === 1 && q.cries[0] < p.cries[0], "ไกลกว่าเบากว่า แม้หน้าจอยังไม่เคยเปิด"); assert.ok(!z.cries); assert.strictEqual(w.S.heard.length, 0);
  w.act(b, "cry", { id, v: "own" }); w.wait(200); assert.strictEqual(b.cries.length, 1); assert.strictEqual(p.cries.length, 1); assert.ok(p.crying); p.press("g"); w.act(b, "cry", { id, v: "mandrake" }); w.S.heard.length = 0; p.go(3500, 1000); catchOne(w, p); assert.deepStrictEqual(w.S.heard, [["a", "creature_mandrake_pull_Play", 2000]]);
  assert.strictEqual(w.act(b, "cry", { id, v: "squirrel" }), null); assert.deepStrictEqual(w.S.heard[1], ["boss", "Squirrel_pain_react", 0]); assert.strictEqual(w.state(b).list[0].cry, "squirrel"); assert.ok(w.act(b, "cry", { id, v: "x" }).error); w.S.deaf = true; assert.ok(w.act(b, "cry", { id, v: "niffler" }).error);
  w.act(b, "cry", { id, v: "off" }); p.press("g"); p.go(3500, 1000); const n = w.S.heard.length; catchOne(w, p); assert.strictEqual(w.S.heard.length, n);
});
test("ขว้าง: ร้องอีกครั้ง ค่อย ๆ เบาลงจนเงียบ · เสียงของเกมเกาะไปกับตัวโนม", () => {
  const { w, b } = ready(), p = w.join("a", 3500, 1000), id = "gdaaaa1"; w.wait(8000); catchOne(w, p); w.wait(200); const n = p.cries.length; p.go(1900, 1000); p.keys.mouse1(); w.wait(8000); assert.strictEqual(p.cries.length, n + 1); assert.ok(!p.crying);
  const V = p.heard.vols; assert.ok(V.length > 20 && V[0] > 0.7); for (let i = 1; i < V.length; i++) assert.ok(V[i] <= V[i - 1] + 1e-9, String(i)); assert.strictEqual(V[V.length - 1], 0);
  w.act(b, "cry", { id, v: "scream" }); p.go(3500, 1000); catchOne(w, p); p.go(1900, 1000); p.keys.mouse1(); w.wait(8000); assert.strictEqual(w.S.heard[w.S.heard.length - 1][0], "obj"); assert.deepStrictEqual(w.errors, []);
});
test("ร้องวน: ไม่หยุดระหว่างถือ ตามคนถือไป ไกลแล้วเงียบ เข้ามาใหม่ได้ยินอีก · เก็บ / ออกเกม = หยุด · เสียงของเกมเล่นซ้ำและหยุดได้", () => {
  const { w, b } = ready(), p = w.join("a", 3500, 1000), q = w.join("q", 60000, 0), id = "gdaaaa1"; w.wait(8000); catchOne(w, p); w.wait(30000); assert.strictEqual(p.cries.length, 1, "ไม่เริ่มใหม่ทุกครั้ง"); assert.ok(p.crying && !q.crying);
  p.go(60000, 500); w.wait(1000); assert.ok(q.crying); const near = q.vol; p.go(60000, 1500); w.wait(1000); assert.ok(q.vol < near); p.go(60000, 2500); w.wait(1000); assert.ok(!q.crying); p.go(60000, 500); w.wait(1000); assert.ok(q.crying);
  p.press("g"); assert.ok(!q.crying && !p.crying); w.wait(3000); assert.ok(!q.crying);
  p.go(3500, 1000); w.wait(8000); catchOne(w, p); p.go(60000, 500); w.wait(1000); assert.ok(q.crying); w.players.splice(w.players.indexOf(p), 1); w.fire("playerDisconnect", p); assert.ok(!q.crying);
  w.act(b, "cry", { id, v: "scream" }); const r = w.join("r", 3500, 1000); w.wait(8000); w.S.heard.length = 0; catchOne(w, r); w.wait(10000); assert.ok(w.S.heard.filter((x) => x[0] === "r").length >= 4); r.press("g"); const n = w.S.heard.length; assert.strictEqual(w.S.stopped.length, 1); w.wait(8000); assert.strictEqual(w.S.heard.length, n); assert.deepStrictEqual(w.errors, []);
});
test("เสียงตอนเดิน: สุ่มเวลา ไม่ซ้อนกัน หลายตัวสลับกัน · ไกลเกิน 20 เมตรไม่ได้ยิน", () => {
  const { w } = ready(), p = w.join("a", 1000, 1000), q = w.join("q", 5000, 1000); Object.defineProperty(p, "pos", { value: { x: 1000, y: 1000, z: 900 } }); w.wait(120000);
  const T = p.talks; assert.ok(T && T.length > 10, String(T && T.length)); for (let i = 1; i < T.length; i++) assert.ok(T[i][0] - T[i - 1][0] >= 4000); assert.ok(new Set(T.map((x) => x[2])).size > 4); assert.ok(new Set(T.map((x, i) => (i ? x[0] - T[i - 1][0] : 0))).size > 3); assert.ok(T.every((x) => x[1] <= 0.48)); assert.ok(!q.talks); assert.deepStrictEqual(w.errors, []);
});
test("/gnome hold ร้องวนด้วย · off แล้วหยุด", () => { const w = world(), b = w.join("boss", 0, 0); w.cmd(b, "gnome hold"); w.wait(5000); assert.ok(b.crying); assert.strictEqual(b.cries.length, 1); w.cmd(b, "gnome off"); assert.ok(!b.crying); w.wait(3000); assert.ok(!b.crying); w.cmd(b, "gnome hold"); w.wait(1000); b.keys.mouse1(); w.wait(8000); assert.ok(!b.crying); assert.deepStrictEqual(w.errors, []); });
test("ตั้งค่า: ช่องคู่ไม่สลับ ค่าผิดไม่รับ ไม่มีสิทธิ์ทำไม่ได้ · ของในรายการ", () => {
  const { w, b } = ready(), id = "gdaaaa1", g = () => w.state(b).list[0];
  w.act(b, "set", { id, k: "min", v: "20" }); assert.deepStrictEqual([g().min, g().max], [20, 20]); w.act(b, "set", { id, k: "max", v: 5 }); assert.deepStrictEqual([g().min, g().max], [5, 5]);
  for (const v of ["", "abc", 0, 31]) assert.ok(w.act(b, "set", { id, k: "min", v }).error, String(v)); assert.strictEqual(w.act(b, "set", { id, k: "__proto__", v: 1 }), null);
  assert.ok(w.act(b, "item", { id, item: "nope", on: true }).error); w.act(b, "item", { id, item: "pie", on: true }); assert.strictEqual(g().items[0].label, "พาย"); w.act(b, "item", { id, item: "pie", on: false }); assert.strictEqual(g().items.length, 0);
  const p = w.join("a", 0, 0); assert.ok(w.act(p, "del", { id }).error); w.svc["pkgn:pinop"](p, '{"op":"pin"}'); assert.strictEqual(w.state(b, { all: true }).all.length, 3);
  assert.strictEqual(w.act(b, "goto", { id }), null); assert.strictEqual(b.pos.x, 400); assert.match(w.act(b, "del", { id }), /ลบ/); assert.strictEqual(w.mounds().length, 0); w.wait(1000); assert.strictEqual(w.file().length, 0);
});
test("วัดพื้นไม่ได้ / ส่งค่าปลอม / ไม่ตอบ: ยังบันทึกได้และบอก", () => {
  for (const how of ["none", "fake", "mute"]) { const w = world(), b = w.join("boss", 0, 0); if (how === "none") b.noGround = true; else b.tamper = (n, d) => (n === "pkgn:map" ? (how === "fake" ? '{"h":[1e9]}' : d) : d); if (how === "mute") b.cl["pkgn:scan"].length = 0; plant(w, b); w.wait(10000); assert.strictEqual(w.file()[0].map, null, how); assert.ok(w.said(/วัดพื้นไม่ได้/), how); b.go(3500, 1000); w.wait(8000); assert.ok(w.live().length >= 10, how); }
});
test("พื้นเป็นหลุมลึก: โนมไม่เดินข้าม และยืนตามความสูงพื้น", () => {
  const w = world(), b = w.join("boss", 0, 0); w.S.ground = (x) => (x > 900 && x < 1100 ? -400 : x * 0.05); plant(w, b, SQ, [[400, 400], [1600, 400]]); b.go(3500, 1000); w.wait(60000);
  // ตัวเดินทุกตัว: จุดเริ่มถึงจุดที่ตัวถัดไปรับช่วงต่อ ต้องไม่ข้ามแนวหลุม (แต่ละตัวอยู่ฝั่งเดิม)
  for (const g of w.made.filter((x) => /SK_Gnome/.test(x.model))) { assert.ok(!(g.x > 910 && g.x < 1090), String([g.x, g.y])); if (g.x < 890 || g.x > 1110) assert.ok(Math.abs(g.z - g.x * 0.05) < 25, `${g.x} ${g.z}`); }
});
test("เปิดเซิร์ฟใหม่สวนยังอยู่ · ไฟล์เสียไม่ล้ม · ปิด resource และออกเกม เก็บหมด", () => {
  const { w } = ready(), v = world({ files: w.files }), p = v.join("a", 3500, 1000); v.wait(8000); assert.ok(v.live().length >= 10); catchOne(v, p); v.fire("playerDisconnect", p); v.players.length = 0; v.wait(16000); assert.strictEqual(v.live().length, 0);
  const q = v.join("boss", 3500, 1000); v.wait(8000); v.act(q, "edit", { id: "gdaaaa1" }); q.chat.length = 0; v.cmd(q, "gnomecheck"); assert.match(q.chat[1], /corners 4, holes 3, ground map 100%/); q.chat.forEach((c) => assert.ok(!/[ก-๙]/.test(c)));
  v.fire("resourceStop", "Portkey_Gnome"); q.cl.resourceStop.forEach((f) => f("Portkey_Gnome")); v.wait(1000); assert.deepStrictEqual(Object.keys(v.objs), []); assert.deepStrictEqual(q.shapes, {}); assert.strictEqual(q.swallow.size, 0); assert.strictEqual(v.jobs.length, 0);
  const file = Object.keys(w.files)[0], x = world({ files: { [file]: '{"list":[null,{"id":"a"},{"id":"b","pts":[{"x":1}],"holes":5}]}' } }); assert.deepStrictEqual(x.errors, []); assert.strictEqual(x.state(null).list.length, 0);
});

// ---------------- v0.4.0 โนมบุกแปลง (Portkey_Farm สั่งผ่าน api.raid) ----------------
function raidAt(w, o = {}) {
  const log = { chase: [], eat: 0 };
  const r = w.S.api.raid({ x: 5000, y: 5000, z: 0, area: "Overland", face: { x: 5070, y: 5000 }, sec: 30, safeCm: 400, deny: "ไล่โนมได้เฉพาะเจ้าของต้น",
    who: o.who || (() => true), onChase: (p) => log.chase.push(p.name), onEat: () => { log.eat++; }, ...o.extra });
  return { r, log };
}
const raidGnome = (w) => w.live().find((x) => Math.abs(x.x - 5000) < 5 && Math.abs(x.y - 5000) < 5);
test("v0.4.0 โนมบุกแปลง: โผล่ข้างกระถาง หันหน้าเข้ากระถาง · api มี raid/raidEnd · ไม่ต้องมีสวน", () => {
  const w = world(); w.join("a", 9000, 9000);
  assert.strictEqual(typeof w.S.api.raid, "function"); assert.strictEqual(typeof w.S.api.raidEnd, "function");
  const { r } = raidAt(w); assert.ok(r.id, JSON.stringify(r));
  const g = raidGnome(w); assert.ok(g, "มีโนมที่ข้างกระถาง"); assert.ok(Math.abs(((g.yaw + 90) % 360 + 360) % 360) < 1, String(g.yaw));
  assert.ok(w.S.api.raid({ x: "a" }).error); assert.strictEqual(w.S.api.raidEnd(r.id), true); w.wait(300); assert.ok(!raidGnome(w)); assert.deepStrictEqual(w.errors, []);
});
test("v0.4.0 ไม่ไล่ภายในเวลา = onEat ครั้งเดียว โนมหายไป", () => {
  const w = world(); w.join("a", 9000, 9000); const { log } = raidAt(w);
  w.wait(29000); assert.strictEqual(log.eat, 0); w.wait(2000); assert.strictEqual(log.eat, 1); assert.ok(!raidGnome(w)); w.wait(5000); assert.strictEqual(log.eat, 1);
});
test("v0.4.0 คนที่ไม่ได้รับอนุญาต: กด F แล้วบอกเหตุผล ไม่ได้จับ", () => {
  const w = world(), p = w.join("a", 5060, 5000); const { log } = raidAt(w, { who: (q) => q.name === "owner" });
  w.wait(400); assert.ok(p.swallow.has("f"), "ขึ้นปุ่ม F"); p.press("f"); w.wait(200);
  assert.ok(!p.props.pkgn_hold); assert.ok(w.said(/เฉพาะเจ้าของต้น/)); assert.deepStrictEqual(log.chase, []);
});
test("v0.4.0 จับแล้วขว้างไกลพอ = onChase (ไม่มีของตก) · เก็บเข้ากระเป๋าไม่ได้ · ใกล้ไป = กลับไปกินต่อ", () => {
  const w = world(), p = w.join("a", 5060, 5000); const { log } = raidAt(w);
  w.wait(400); p.press("f"); w.wait(200); assert.ok(p.props.pkgn_hold, "ถืออยู่"); assert.ok(!raidGnome(w));
  p.press("g"); w.wait(200); assert.ok(p.props.pkgn_hold, "กด G ไม่เก็บ"); assert.deepStrictEqual(w.given, []);
  w.wait(40000); assert.strictEqual(log.eat, 0, "ถือไว้ เวลาหยุดนับ");
  p.go(9020, 5000); p.body = 180; p.keys.mouse1(); w.wait(8000);   // ขว้างราว 40 เมตรกลับมาตกข้างกระถาง
  assert.ok(w.said(/ยังใกล้กระถางเกินไป/), JSON.stringify(w.toasts.slice(-2))); assert.ok(raidGnome(w), "กลับมายืนที่เดิม"); assert.deepStrictEqual(log.chase, []);
  p.go(5060, 5000); w.wait(400); p.press("f"); w.wait(200); assert.ok(p.props.pkgn_hold);
  p.go(5000, 5000); p.body = 180; p.keys.mouse1(); w.wait(8000);
  assert.ok(w.said(/โนมวิ่งหนีไปแล้ว/), JSON.stringify(w.toasts.slice(-3))); assert.deepStrictEqual(log.chase, ["a"]); assert.deepStrictEqual(w.given, []);
  w.wait(40000); assert.strictEqual(log.eat, 0); assert.deepStrictEqual(w.errors, []);
});
test("v0.4.0 คนถือออกเกม = โนมกลับไปกินต่อ แล้วกินตามเวลาที่เหลือ", () => {
  const w = world(), p = w.join("a", 5060, 5000); const { log } = raidAt(w);
  w.wait(400); p.press("f"); w.wait(200); assert.ok(p.props.pkgn_hold);
  w.players.splice(w.players.indexOf(p), 1); w.fire("playerDisconnect", p); w.wait(600); assert.ok(raidGnome(w), "กลับมา");
  w.wait(32000); assert.strictEqual(log.eat, 1);
});

let ok = 0;
// ---------------- v0.5.0 กันกด F รัว ----------------
const rag = (p) => { p.rag = []; p.setRagdoll = (v) => p.rag.push(v); p.isRagdoll = () => p.rag.at(-1) === true; };
test("v0.5.0 คว้าพลาด: จับไม่ได้ 1.5 วินาที · กดซ้ำนับใหม่ · รอครบแล้วจับได้ · ยืนกดไม่ล้ม", () => {
  const w = world(), p = w.join("a", 5350, 5000); rag(p); raidAt(w, { extra: { sec: 300 } }); w.wait(1000);
  assert.ok(!p.swallow.has("f"), "ไกลเกินเอื้อม ไม่ยึดปุ่ม F"); p.press("f"); assert.ok(w.said(/คว้าพลาด/));
  p.go(5060, 5000); w.wait(1000); assert.ok(p.swallow.has("f")); p.press("f"); assert.ok(!p.props.pkgn_hold, "ยังไม่ครบเวลา"); w.wait(1000); p.press("f"); assert.ok(!p.props.pkgn_hold, "กดซ้ำ = นับใหม่");
  w.wait(1600); p.press("f"); assert.ok(p.props.pkgn_hold); assert.deepStrictEqual(p.rag, []); assert.deepStrictEqual(w.errors, []);
});
test("v0.5.0 กดรัวตอนวิ่ง = ล้ม 2 วินาทีแล้วลุก จับต่อได้", () => {
  const w = world(), p = w.join("a", 5450, 5300); rag(p); raidAt(w, { extra: { sec: 300 } }); w.wait(1000);
  const run = (n) => { for (let i = 0; i < n; i++) { p.go(p.pos.x - 80, 5300); w.wait(210); } }; run(4); p.press("f"); assert.deepStrictEqual(p.rag, []); run(1); p.press("f"); assert.deepStrictEqual(p.rag, [true]); assert.ok(w.said(/สะดุดล้ม/));
  p.press("f"); w.wait(2100); assert.deepStrictEqual(p.rag, [true, false]); w.wait(1000); p.go(5060, 5000); w.wait(400); p.press("f"); assert.ok(p.props.pkgn_hold);
});
test("v0.5.0 ห่างโนมกด F ไม่มีผล · ตั้ง 0 = ปิด · เกมเก่าไม่มีท่าล้มไม่พัง · ตั้งค่าได้และจำไว้", () => {
  const { w, b } = ready(), p = w.join("a", 9000, 9000); rag(p); w.wait(1000); p.press("f"); w.svc["pkgn:miss"](p, "{}"); assert.ok(!w.said(/คว้าพลาด/));
  assert.match(w.act(b, "rule", { k: "grabM", v: "9" }).error, /0.8 ถึง 3/); assert.ok(w.act(b, "rule", { k: "missSec", v: "" }).error); assert.strictEqual(w.act(b, "rule", { k: "x", v: 1 }), null); assert.strictEqual(w.act(b, "rule", { k: "missSec", v: "0" }), null); assert.strictEqual(w.act(b, "rule", { k: "grabM", v: "2.5" }), null); assert.deepStrictEqual({ ...w.state(b).rules }, { grabM: 2.5, missSec: 0, spaceM: 2 });
  raidAt(w, { extra: { sec: 300 } }); p.go(5300, 5000); w.wait(600); p.press("f"); p.press("f"); assert.ok(!w.said(/คว้าพลาด/)); p.go(5230, 5000); w.wait(400); p.press("f"); assert.ok(p.props.pkgn_hold, "ระยะใหม่ 2.5 เมตร");
  w.wait(3000); const v = world({ files: w.files }); assert.deepStrictEqual({ ...v.state(v.join("boss", 0, 0)).rules }, { grabM: 2.5, missSec: 0, spaceM: 2 }); assert.ok(w.act(p, "rule", { k: "grabM", v: 1 }).error);
  const o = world(), q = o.join("a", 5450, 5300); raidAt(o, { extra: { sec: 300 } }); o.wait(600); for (let i = 0; i < 4; i++) { q.go(q.pos.x - 80, 5300); o.wait(210); q.press("f"); } assert.deepStrictEqual(o.errors, []);
});
test("v0.5.0 ดักรู: มีคนเฝ้าไม่โผล่รูนั้น · เฝ้าครบทุกรู = รอ · โผล่ใหม่ 1.5 วินาทีแรกจับไม่ได้", () => {
  const { w } = ready(), ps = HOLES.map(([x, y], i) => w.join(`c${i}`, x + 20, y)); w.wait(12000); assert.strictEqual(w.live().length, 0, "เฝ้าครบทุกรู");
  ps[0].go(-4000, 0); let t = 0; while (!w.live().length && t++ < 50) w.wait(100); assert.ok(w.live().length); for (const g of w.live()) assert.ok(Math.hypot(g.x - 400, g.y - 400) < 400, "โผล่เฉพาะรูที่ว่าง");
  const g = w.live().at(-1), z = ps[1]; z.go(g.x + 50, g.y); w.wait(210); z.press("f"); assert.ok(!z.props.pkgn_hold, "เพิ่งโผล่"); assert.deepStrictEqual(w.errors, []);
});

const here = (w) => w.live().map((g) => { const k = g.motion ? (g.motion.speed * (w.now() - g.born)) / 1000 : 0, h = g.motion ? (g.motion.heading * Math.PI) / 180 : 0; return { x: g.x + Math.cos(h) * k, y: g.y + Math.sin(h) * k }; });
const spread = (w) => { const L = here(w); let near = 0; for (let i = 0; i < L.length; i++) { const d = Math.min(...L.filter((_, j) => j !== i).map((y) => Math.hypot(L[i].x - y.x, L[i].y - y.y))); if (d < 150) near++; } return { n: L.length, near }; };
test("v0.8.0 ไม่กระจุก: โผล่กระจายทุกรู · เดินกระจายทั่วสวน เว้นระยะ · ตั้ง 0 ได้ · /gnomecheck บอกจำนวนต่อรู", () => {
  const { w, b } = ready(), p = w.join("a", 3500, 1000); w.wait(3000);
  const per = HOLES.map(([x, y]) => w.live().filter((g) => Math.hypot(g.x - x, g.y - y) < 100).length); assert.ok(Math.min(...per) >= 2, `ต่อรู ${per}`);
  const S = []; for (let i = 0; i < 30; i++) { w.wait(2000); S.push(spread(w)); }
  const T2 = S.slice(6), avg = T2.reduce((m, x) => m + x.near / x.n, 0) / T2.length; assert.ok(avg < 0.1, `ติดกัน ${avg}`);
  const L = here(w), quad = new Set(L.map((g) => `${g.x < 1000 ? 0 : 1}${g.y < 1000 ? 0 : 1}`)); assert.strictEqual(quad.size, 4, "ไปครบทุกมุมสวน");
  b.chat.length = 0; w.cmd(b, "gnomecheck"); assert.ok(b.chat.some((x) => /gnomes near each hole: 1:\d+ 2:\d+ 3:\d+ - keep apart 2 m/.test(x)), b.chat.join("\n"));
  assert.strictEqual(w.act(b, "rule", { k: "spaceM", v: "0" }), null); assert.match(w.act(b, "rule", { k: "spaceM", v: "9" }).error, /0 ถึง 6/);
  w.wait(30000); assert.deepStrictEqual(w.errors, []);
});
test("v0.7.1 หน้าแอดมินลงทะเบียนครั้งเดียว แม้ Exports.get ให้ตัวใหม่ทุกครั้ง · sixski-admin เปิดใหม่ = ลงใหม่", () => {
  const w = world({ fresh: true }); w.wait(30000); assert.strictEqual(w.S.regs, 1); w.fire("resourceStart", "sixski-admin"); w.wait(5100); assert.strictEqual(w.S.regs, 2); w.wait(20000); assert.strictEqual(w.S.regs, 2);
});

test("v0.7.0 📍 จุดเล่นเสียง 2 จุด (เดิน · ร้อง) ลงทะเบียนกับ Portkey_Effects · ส่งให้ทุกคน · หน้าจอเปิดใหม่ก็ขอได้", () => {
  const regs = [], M = { walk: "/Portkey_Effects/ui/sounds/pop.mp3", cry: "wwise:creature_mandrake_pull_Play" };
  const { w, b } = ready({ fx: { soundSlots: (res, list) => { regs.push([res, list]); return M; } } }); w.wait(6000);
  assert.strictEqual(regs[0][0], "Portkey_Gnome"); assert.strictEqual(regs[0][1].map((x) => x.k).join(), "walk,cry");
  assert.ok(regs[0][1].every((x) => /^\/Portkey_Gnome\/ui\/snd\/\w+\.mp3$/.test(x.def) && x.name));
  const c = w.join("c", 50, 50); w.wait(3000); assert.strictEqual(JSON.stringify(c.snds), JSON.stringify(M)); assert.deepStrictEqual(w.errors, []);
});

for (const [n, f] of T) { try { f(); ok++; console.log("✓", n); } catch (e) { console.log("✗", n, "\n ", String(e && e.stack).split("\n").slice(0, 8).join("\n  ")); } }
console.log(`${ok}/${T.length}`); process.exit(ok === T.length ? 0 : 1);
