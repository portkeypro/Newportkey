// เทสจำลองเซิร์ฟ ArcaneMP ทั้งเส้นทาง สถานี → เดิน → เรือ → ขึ้นฝั่ง · รัน: node Portkey_Boat/test/server.test.js
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm"), assert = require("assert");
const DIR = path.join(__dirname, ".."), SRC = fs.readFileSync(path.join(DIR, "server", "main.js"), "utf8"), P = require("../server/plan.js");
const A = "Overland";
const CFG = { stand: { x: 0, y: 0, z: 90, yaw: 0, areaId: A }, walk: [{ x: 15000, y: 0, z: 90, areaId: A }, { x: 27000, y: 9000, z: 90, areaId: A }], dock: { x: 27600, y: 9000, z: 0, yaw: 0, areaId: A }, route: [{ x: 33000, y: 9000, z: 5000, areaId: A }, { x: 40000, y: 14000, z: 6000, areaId: A }], land: { x: 40500, y: 14500, z: 200, yaw: 90, areaId: A }, target: { x: 50000, y: 20000, z: 300, areaId: A } };

function makeWorld(o = {}) {
  const root = o.root || fs.mkdtempSync(path.join(os.tmpdir(), "boat-")), dir = path.join(root, "resources", "Portkey_Boat"), data = path.join(root, "data", "Portkey_Boat");
  fs.mkdirSync(path.join(dir, "server"), { recursive: true }); fs.mkdirSync(data, { recursive: true }); fs.copyFileSync(path.join(DIR, "package.json"), path.join(dir, "package.json"));
  if (!o.root && o.cfg !== null) fs.writeFileSync(path.join(data, "config.json"), JSON.stringify({ ...CFG, ...(o.cfg || {}) }));
  let clock = 1e6, tid = 0; const timers = [], H = {}, C = {}, players = [], errs = [], chars = new Map(), objs = new Map(), lights = new Map(), labels = new Set(); let eid = 100;
  const add = (fn, ms, every) => { timers.push({ id: ++tid, fn, at: clock + ms, every: every ? ms : 0 }); return tid; }, del = (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); };
  const fire = (n, ...a) => (H[n] || []).forEach((f) => f(...a));
  class V { constructor(x, y, z) { Object.assign(this, { x, y, z }); } } class Q { constructor(w, x, y, z) { Object.assign(this, { w, x, y, z }); } }
  const reg = (map) => ({ destroy: (k) => map.delete(k) });
  const Character = { ...reg(chars), isAllowed: (id) => !(o.noIds || []).includes(id), create(key, id, x) {
    const c = { id: ++eid, key, cid: id, opt: x, pos: { x: x.x, y: x.y, z: x.z }, path: null, i: 0, paused: false, equipProp(p, q) { this.prop = [p, q]; }, clearProp() { this.prop = null; }, setWand(v) { this.wand = v; }, playClip(k) { if (this.path) throw new Error('walking'); this.clip = k; this.rate = (arguments[1] || {}).rate; return true; }, stopClip() { this.clip = null; }, setVirtualWorld() {},
      attachTo(b, q) { if (/Prefect/.test(q.pose || '')) { if (o.noRide) return false; this.step = b; this.pose = q.pose; this.paused = /_Stand_/.test(q.pose); } else this.seat = q; return true; },
      moveAlong(w, q) { this.clip = null; this.path = w; this.speed = q.speed; this.i = 0; return o.noWalk ? false : true; }, pause() { this.paused = true; }, resume() { this.paused = false; }, get position() { return { ...this.pos }; }, get movement() { return { mode: this.path ? "path" : "idle", waypoint: this.path ? this.i : 0 }; } };
    chars.set(key, c); return c; } };
  const WorldObject = { ...reg(objs), create(key, m, x) { if (o.noBoat) throw new Error("bad model"); const b = { id: ++eid, key, m, opt: x, position: { x: x.x, y: x.y, z: x.z }, params: {}, setVirtualWorld() {}, setMaterialParam(i, n, v) { this.params[n] = v; }, attachTo(t, p) { this.on = t; this.off = p; return true; } }; objs.set(key, b); return b; } };
  const Light = { ...reg(lights), create(key, k, x) { const l = { key, opt: x, setVirtualWorld() {}, attachTo(t) { this.on = t; return true; } }; lights.set(key, l); return l; } };
  const TextLabel = { create(x, y, z, t, q) { const l = { t, q, setVirtualWorld() {}, setText(v) { this.t = v; }, update(u) { Object.assign(this.q, u); }, destroy() { labels.delete(this); } }; labels.add(l); return l; } };
  const clockW = { hour: o.hour, minute: 0, timeScale: 1 }; const muted = { list: ['farm_x'] };
  const train = { length: 2900, stops: [{ id: 'hogsmeade', t: 0.5 }], out: false, spawn(a) { this.out = true; this.at = a; return true; }, despawn() { this.out = false; }, get() { return { spawned: this.out }; } };
  const houses = {}, admin = { can: (p) => p.accountId === "admin", registerPerms() {}, registerPage(d) { admin.page = d; }, unregisterPage() {}, refreshPage() {}, log() {} };
  const fp = {}, apis = { "sixski-admin": admin, Portkey_Bag: { accountKey: (p) => `char:${p.accountId}` }, Portkey_Dormitory: { houseOf: (p) => houses[p.accountId] || "" }, "sixski-hud": { fprompt: { register: (id, d) => { fp[id] = d; return d; } } } };
  class FD extends Date { static now() { return clock; } }
  const ctx = { require: (m) => (m.startsWith("./") ? require(path.join(DIR, "server", m)) : require(m)), process, Date: FD, __dirname: path.join(dir, "server"), console: { log() {}, warn: (...a) => errs.push(a.join(" ")), error: (...a) => errs.push(a.join(" ")) },
    setInterval: (f, ms) => add(f, ms, true), clearInterval: del, setTimeout: (f, ms) => add(f, ms || 0), clearTimeout: del, Vector3: V, Quaternion: Q, Character, WorldObject, Light, TextLabel, World: Object.assign(clockW, { hogwartsExpress: train }), Audio: { get mutedEvents() { return muted.list; }, setMutedEvents(l) { muted.list = l; } },
    Events: { on: (n, f) => (H[n] = H[n] || []).push(f), onClient: (n, f) => { C[n] = f; } }, Exports: { register: (n, v) => { ctx.api = v; }, get: (r) => apis[r] || null }, PlayerManager: { getAll: () => players }, Chat: { sendToPlayer: (p, t) => p.chat.push(t) } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: "server/main.js" }); fire("resourceStart", "Portkey_Boat");
  function step() {   // 50 มิลลิวินาที: ตัวละครเดิน แล้วค่อยเรียกนาฬิกา
    clock += 50;
    for (const c of [...chars.values()]) { if (c.step && objs.has(c.step.key)) c.real = { ...c.step.position, z: c.step.position.z }; if (!c.path || c.paused) continue; let m = c.speed * 0.05; while (m > 0 && c.path) { const t = c.path[c.i], d = P.dist3(c.pos, t); if (d <= m) { c.pos = { x: t.x, y: t.y, z: t.z }; m -= d; if (++c.i >= c.path.length) { c.path = null; fire("characterMoveEnded", c, "arrived"); } } else { for (const k of ["x", "y", "z"]) c.pos[k] += ((t[k] - c.pos[k]) * m) / d; m = 0; } } }
    for (const t of [...timers]) if (t.at <= clock && timers.includes(t)) { if (t.every) t.at += t.every; else del(t.id); t.fn(); }
    for (const p of players) { if (p.follow && !p.ride) { const g = [...chars.values()].find((c) => c.path || c.step || c === p.g); if (g) { p.g = g; const q = g.real || g.pos; p.at = { ...p.at, ...q, x: q.x - 200 }; } } if (p.ride) { if (!objs.has(p.ride.key)) { p.ride = null; fire("playerDetached", p, null, "objectDestroyed"); } else p.at = { ...p.at, x: p.ride.position.x, y: p.ride.position.y, z: p.ride.position.z }; } }
  }
  const run = (sec) => { for (let i = 0; i < sec * 20; i++) step(); }, until = (fn, max = 600) => { for (let i = 0; i < max * 20; i++) { if (fn()) return i / 20; step(); } throw new Error("until: timeout"); };
  function join(acc, at = { x: 100, y: 0, z: 90 }) {
    const p = { id: ++eid, accountId: acc, nickname: acc, at: { areaId: A, yaw: 0, ...at }, ev: [], chat: [], location() { return { ...this.at }; }, sendChat(t) { this.chat.push(t); }, emit(n, d) { this.ev.push([n, JSON.parse(d)]); }, getLook: () => ({ presets: { a: 1 } }),
      teleport(x, y, z) { if (this.ride) { this.ride = null; fire("playerDetached", this, {}, "teleport"); } this.at = { ...this.at, x, y, z }; this.tp = (this.tp || 0) + 1; return true; }, attachTo(b, q) { if (this.broom) return false; this.ride = b; this.seat = q; return true; }, detach(e) { if (!this.ride) return false; this.ride = null; if (e) this.at = { ...this.at, ...e }; fire("playerDetached", this, {}, "script"); return true; } };
    players.push(p); C["pkboat:hello"](p); return p;
  }
  const quit = (p) => { players.splice(players.indexOf(p), 1); p.ride = null; }, press = (p, what) => C["pkboat:press"](p, JSON.stringify({ what }));
  const got = (p, n) => p.ev.filter(([e]) => e === n).map(([, d]) => d), last = (p, n) => got(p, n).pop();
  const guide = () => [...chars.values()].filter((c) => !c.path && !c.step && c.key.includes("guide")), label = () => [...labels].map((l) => l.t).join("|");
  const act = (p, t, d) => admin.page.act(p, t, d), saved = (n) => JSON.parse(fs.readFileSync(path.join(data, `${n}.json`), "utf8"));
  return { clockW, muted, labelQ: () => [...labels].map((l) => l.q), steps: () => [...objs.values()].filter((b) => /step$/.test(b.key)), root, run, until, join, quit, press, got, last, guide, label, act, saved, fire, client: (p, n, d) => C[n](p, JSON.stringify(d || {})), chars, objs, lights, labels, train, houses, errs, admin, players, fp, ctx, boatsAt: () => [...objs.values()].filter((b) => b.key.includes("-boat-") && !/lan$/.test(b.key)), now: () => clock };
}
let pass = 0, fail = 0;
const only = process.argv[2];
function test(name, fn) { if (only && !name.includes(only)) return; try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${String(e.stack).split("\n").slice(0, 6).join("\n    ")}`); } }
const says = (w, p) => w.got(p, "pkboat:say").map((d) => d.file.replace(/^g[mf]\d+_/, ""));
const clean = (w) => assert.deepStrictEqual(w.errs, []);

console.log("Portkey_Boat server");
test("แผนบทพูด: ทางยาวพูดครบ ห่างเท่า ๆ กัน · ทางสั้นตัดเรื่องเล่าก่อน ประโยคสำคัญอยู่ครบ", () => {
  const L = P.WALK.map((id) => ({ id, sec: 5, pin: null })), long = P.planLines(L, 30000, 150), short = P.planLines(L, 9000, 150), tiny = P.planLines(L, 1500, 150);
  assert.strictEqual(long.list.length, 9); assert.deepStrictEqual(long.dropped, []); assert.strictEqual(long.list[8].id, "ready"); assert.ok(long.list[8].s / 150 >= 185);
  assert.ok(short.dropped.length && short.list.length >= 5); for (const id of P.MUST) if (id !== "boat") assert.ok(tiny.list.some((x) => x.id === id), id);
  assert.ok(P.planLines(L, 150000, 150).more > 0); assert.ok(P.planLines(L.map((x) => (x.id === "lake" ? { ...x, pin: 20000 } : x)), 30000, 150).list.some((x) => x.id === "lake" && x.s === 20000));
});
test("เส้นทางเรือโค้งผ่านทุกจุด · หมุนโมเดลแล้วที่นั่งอยู่ที่เดิมเทียบกับหัวเรือ", () => {
  const pts = [{ x: 0, y: 0 }, { x: 5000, y: 0 }, { x: 5000, y: 6000 }], s = P.smooth(pts, 7); for (const p of pts) assert.ok(P.nearestS(s, p).d < 1); assert.ok(s.pts.every((p) => p.z === 7 && Number.isFinite(p.x)));
  const v = P.toMesh({ x: 100, y: 0, z: 5 }, 90); assert.ok(Math.abs(v.y + 100) < 1e-6 && Math.abs(v.x) < 1e-6); const q = P.quat(90); assert.ok(Math.abs(q.z - Math.SQRT1_2) < 1e-9 && Math.abs(q.w - Math.SQRT1_2) < 1e-9);
});
test("ยังไม่ตั้งจุด = ไม่มีพี่ ไม่มีเรือ ไม่ error · รถไฟจอด", () => { const w = makeWorld({ cfg: null }); const p = w.join("a"); w.run(5); assert.strictEqual(w.chars.size, 0); assert.ok(w.train.out && w.train.at === "hogsmeade"); w.press(p, "guide"); w.press(p, "boat"); w.run(2); clean(w); });
test("ครบเส้นทาง: คนเดียว สถานี → เดิน → เรือ → ขึ้นฝั่ง → จำว่าเคยมาแล้ว", () => {
  const w = makeWorld(), p = w.join("a"); w.run(4); assert.strictEqual(w.guide().length, 1); assert.ok(w.label().includes("กด F เพื่อไปฮอกวอตส์")); { const g = w.guide()[0]; assert.ok(g.wand && /Glow/.test(g.prop[0]) && g.prop[1].socket === 'WandSocket' && /Lumos_Stand/.test(g.clip)); }
  assert.strictEqual(w.last(p, "pkboat:spots").guide.text, "ไปฮอกวอตส์กับพี่"); assert.strictEqual(w.boatsAt().length, 0, "ท่าเรือว่าง");
  w.press(p, "guide"); w.run(1); assert.ok(/1\/4 คน · ออกใน 1[45] วิ/.test(w.label())); w.run(15); p.follow = true; assert.ok(w.label().includes("ออกเดินทางแล้ว")); assert.ok(w.last(p, "pkboat:walk").on);
  w.run(4); assert.strictEqual(w.guide().length, 1, "พี่คนใหม่มายืนแทน");
  w.until(() => w.got(p, "pkboat:ask").length); w.client(p, "pkboat:house", { house: "ravenclaw" }); assert.strictEqual(says(w, p).pop(), "ravenclaw"); w.client(p, "pkboat:house", { house: "slytherin" }); assert.strictEqual(says(w, p).pop(), "ravenclaw", "ตอบครั้งเดียว");
  assert.strictEqual(w.boatsAt().length, 0); w.until(() => w.boatsAt().length); p.follow = false; assert.ok(says(w, p).includes("ready"));
  const lan = [...w.objs.values()].find((b) => /lan$/.test(b.key)); assert.ok(lan.on === w.boatsAt()[0] && lan.params["Diffuse Map"]); w.run(6);
  assert.strictEqual(w.last(p, "pkboat:spots").boat.text, "ขึ้นเรือ · 0/4"); w.press(p, "boat"); assert.ok(p.ride && p.seat.pose); w.run(3); assert.ok(w.last(p, "pkboat:ride").on);
  w.press(p, "boat"); assert.ok(p.ride, "ออกแล้วลงไม่ได้"); w.until(() => !p.ride); assert.strictEqual(w.got(p, "pkboat:title").length, 1); assert.strictEqual(w.got(p, "pkboat:title")[0].title, "HOGWHAT LEGAZU");
  assert.ok(Math.hypot(p.at.x - 40500, p.at.y - 14500) < 200); assert.strictEqual(w.last(p, "pkboat:guide").x, 50000); assert.strictEqual(w.last(p, "pkboat:ride").on, false);
  const s = says(w, p); assert.deepStrictEqual(s.filter((x, i) => s.indexOf(x) !== i), [], "ไม่พูดซ้ำ"); assert.strictEqual(s.indexOf("boat") > s.indexOf("ready"), true);
  w.run(30); assert.strictEqual(w.boatsAt().length, 0); assert.strictEqual(w.chars.size, 1); assert.strictEqual(w.lights.size, 0); assert.strictEqual(w.steps().length, 0); assert.strictEqual(w.labels.size, 1); assert.ok(w.saved("players").done["char:a"]); assert.deepStrictEqual(w.saved("players").stage, {});
  p.at = { ...p.at, x: 100, y: 0, z: 90 }; w.run(1); w.press(p, "guide"); assert.ok(/ปี 1/.test(w.last(p, "pkboat:notify").text)); p.at = { ...p.at, x: 27000, y: 9000 }; w.run(3); assert.strictEqual(w.boatsAt().length, 0, "คนเก่ามาที่ท่า เรือไม่โผล่"); clean(w);
});
test("กลุ่ม: คนมาทีหลังใช้เวลาร่วมกัน · เหลือไม่ถึง 5 วิ = ต่อเป็น 5 · ไม่เกิน 25 วิ · ครบ 4 ออกทันที", () => {
  const w = makeWorld(), a = w.join("a"), b = w.join("b"), c = w.join("c"), d = w.join("d"); w.run(4); w.press(a, "guide"); w.run(12); w.press(b, "guide"); w.run(0.5); assert.ok(/2\/4 คน · ออกใน [45] วิ/.test(w.label())); w.run(3.5); assert.ok(!w.label().includes("ออกเดินทาง"));
  w.press(c, "guide"); w.run(1); assert.ok(w.label().includes("3/4")); w.press(d, "guide"); w.run(0.5); assert.ok(w.label().includes("ออกเดินทางแล้ว")); assert.ok(w.last(d, "pkboat:walk").on); clean(w);
});
test("กด F อีกครั้งหรือเดินออกห่าง = ออกจากกลุ่ม หยุดนับ", () => { const w = makeWorld(), a = w.join("a"); w.run(4); w.press(a, "guide"); w.press(a, "guide"); assert.ok(w.label().includes("กด F เพื่อไป")); w.press(a, "guide"); a.at = { ...a.at, x: 2000 }; w.run(1); assert.ok(w.label().includes("กด F เพื่อไป")); w.run(20); assert.strictEqual(w.got(a, "pkboat:walk").length, 0); });
test("มีบ้านแล้ว = เคยมาแล้ว · แอดมินรีเซ็ตให้นั่งใหม่ได้", () => { const w = makeWorld(), a = w.join("a"), ad = w.join("admin"); w.houses.a = "Gryffindor"; w.run(4); w.press(a, "guide"); assert.ok(w.label().includes("กด F เพื่อไป")); w.act(ad, "reset", { id: a.id }); w.press(a, "guide"); assert.ok(w.label().includes("1/4")); });
test("คนตามไม่ทัน: พี่หยุดรอ ไม่เกิน 30 วิ แล้วเดินต่อ · บทหยุดด้วย", () => {
  const w = makeWorld(), a = w.join("a"); w.run(4); w.press(a, "guide"); w.run(17); const g = [...w.chars.values()].find((c) => c.step); w.until(() => g.paused); w.run(0.2); const x = g.real.x; w.run(20); assert.strictEqual(g.real.x, x); w.until(() => !g.paused, 15); w.run(5); assert.ok(g.real.x > x + 500);
  w.until(() => a.at.x > 20000, 300); assert.ok(/หลงทาง/.test(w.got(a, "pkboat:notify").map((d) => d.text).join())); clean(w);
});
test("กดข้ามทางเดิน: วาร์ปไปท่าเรือ พี่หายไป เรือมารับ · แต่ยังต้องนั่งเรือ", () => { const w = makeWorld(), a = w.join("a"); w.run(4); w.press(a, "guide"); w.run(18); w.client(a, "pkboat:skip"); assert.ok(Math.hypot(a.at.x - 27000, a.at.y - 9000) < 100); w.run(7); assert.strictEqual(w.boatsAt().length, 1); assert.ok(![...w.chars.values()].some((c) => c.path || c.step)); w.press(a, "boat"); w.until(() => w.got(a, "pkboat:guide").length); clean(w); });
test("รอเพื่อน: คนแรกขึ้นแล้ว เรือรออีก 30 วิ · คนตกเรือได้ลำถัดไป · ลงจากเรือก่อนออกได้", () => {
  const w = makeWorld(), a = w.join("a"), b = w.join("b"); w.run(4); w.press(a, "guide"); w.press(b, "guide"); w.run(17); w.client(a, "pkboat:skip"); w.client(b, "pkboat:skip"); w.run(7); w.press(a, "boat"); w.run(5); assert.ok(a.ride); w.press(a, "boat"); assert.ok(!a.ride && a.at.x === 27000); w.press(a, "boat"); w.run(28); assert.ok(!w.last(a, "pkboat:ride")); w.run(5); assert.ok(w.last(a, "pkboat:ride").on);
  w.run(8); w.press(b, "boat"); assert.ok(b.ride && b.ride !== a.ride); w.until(() => !a.ride && !b.ride); assert.ok(w.saved("players").done); clean(w);
});
test("ไม่มีใครขึ้น 1 นาที = เรือหาย · กด F เรียกใหม่ได้", () => { const w = makeWorld(), a = w.join("a"); w.run(4); w.press(a, "guide"); w.run(17); w.client(a, "pkboat:skip"); w.run(7); assert.strictEqual(w.boatsAt().length, 1); w.run(62); assert.strictEqual(w.boatsAt().length, 0); w.run(5); assert.strictEqual(w.boatsAt().length, 0); assert.strictEqual(w.last(a, "pkboat:spots").boat.text, "เรียกเรือ"); w.press(a, "boat"); w.run(6); w.press(a, "boat"); assert.ok(a.ride); });
test("หลุดเกมบนเรือ → เข้าใหม่ (id ใหม่ + เซิร์ฟ restart) = กลับมาที่ท่าเรือ นั่งได้อีก", () => {
  const w = makeWorld(), a = w.join("a"); w.run(4); w.press(a, "guide"); w.run(17); w.client(a, "pkboat:skip"); w.run(7); w.press(a, "boat"); w.run(8); w.quit(a); w.run(2); assert.strictEqual(w.boatsAt().length, 0); w.fire("resourceStop", "Portkey_Boat"); assert.ok(!w.train.out);
  const v = makeWorld({ root: w.root }), a2 = v.join("a", { x: 35000, y: 9000, z: -200 }); v.run(14); assert.ok(Math.hypot(a2.at.x - 27000, a2.at.y - 9000) < 100); v.run(6); v.press(a2, "boat"); v.until(() => v.got(a2, "pkboat:guide").length); clean(v);
});
test("ขี่ไม้กวาดอยู่ = ขึ้นเรือไม่ได้ ที่นั่งไม่หาย · โดนวาร์ประหว่างนั่ง = ที่นั่งว่าง เรือว่างหายไป", () => { const w = makeWorld(), a = w.join("a"); w.run(4); w.press(a, "guide"); w.run(17); w.client(a, "pkboat:skip"); w.run(7); a.broom = true; w.press(a, "boat"); assert.ok(/ไม้กวาด/.test(w.last(a, "pkboat:notify").text)); a.broom = false; w.press(a, "boat"); w.run(5); a.teleport(0, 5000, 90); w.run(1); assert.strictEqual(w.boatsAt().length, 0); assert.strictEqual(w.last(a, "pkboat:ride").on, false); });
test("สร้างเรือไม่ได้ / พี่พรีเฟ็คใช้ไม่ได้ / เดินไม่ได้ = ไม่ล้ม เด็กใหม่ไม่ค้าง", () => {
  const w = makeWorld({ noIds: ["GenericGryffindorPrefectBoy", "GenericRavenclawPrefectGirl"] }); w.join("a"); w.run(4); assert.ok(/^T3Student/.test(w.guide()[0].cid));
  const v = makeWorld({ noWalk: true, noRide: true }), a = v.join("a"); v.run(4); v.press(a, "guide"); v.run(25); assert.ok(a.tp); assert.ok(v.boatsAt().length); const u = makeWorld({ noBoat: true }), b = u.join("b"); u.run(4); u.press(b, "guide"); u.run(17); u.client(b, "pkboat:skip"); u.run(3); assert.strictEqual(u.boatsAt().length, 0);
});
test("แอดมิน: ตั้งทุกจุดจากศูนย์ → ระบบเริ่มเอง · ไม่มีสิทธิ์ทำไม่ได้ · จัดเรือตัวอย่าง", () => {
  const w = makeWorld({ cfg: null }), ad = w.join("admin"), x = w.join("x"); w.run(4); const at = (x, y, z = 90) => { ad.at = { ...ad.at, x, y, z }; }, ok = (r) => assert.ok(!r || !r.error, r && r.error);
  assert.ok(w.act(x, "stand", {}).error); assert.strictEqual(w.admin.page.state(x), null); assert.ok(w.act(ad, "add", { list: "walk" }).error); at(0, 0); ok(w.act(ad, "stand")); assert.ok(w.act(ad, "add", { list: "walk" }).error, "ใกล้เกินไป"); at(3000, 0); ok(w.act(ad, "add", { list: "walk" }));
  ok(w.act(ad, "dock")); const s = [...w.objs.keys()].find((k) => /sample-\d+$/.test(k)); assert.ok(s); assert.strictEqual([...w.chars.values()].filter((c) => c.seat).length, 4); ok(w.act(ad, "nudge", { what: "seat", k: "z", v: 10, i: 1 })); assert.strictEqual(w.saved && w.admin.page.state(ad).cfg.seats[1].z, 30); ok(w.act(ad, "nudge", { what: "dock", k: "z", v: -5 })); ok(w.act(ad, "fwd")); assert.strictEqual(w.admin.page.state(ad).cfg.fwd, 90);
  assert.ok(w.act(ad, "nudge", { what: "__proto__", k: "x", v: 1 }).error); assert.ok(w.act(ad, "constructor").error); ok(w.act(ad, "seats", { n: 3 })); assert.strictEqual([...w.chars.values()].filter((c) => c.seat).length, 3);
  at(9000, 0, 4000); ok(w.act(ad, "add", { list: "route" })); ok(w.act(ad, "titleHere")); at(9300, 0); ok(w.act(ad, "land")); w.run(5); assert.strictEqual(w.guide().filter((c) => !c.seat).length, 1); assert.ok(w.admin.page.state(ad).ready); assert.ok(w.act(ad, "set", { waitSec: "" }).error); ok(w.act(ad, "set", { waitSec: 20 })); ok(w.act(ad, "look", { g: "m" })); ok(w.act(ad, "look", { g: "f" })); w.run(1); assert.ok(w.guide().find((c) => !c.seat).opt.look);
  ok(w.act(ad, "line", { id: "lake", atM: "1", m: "ทดสอบ" })); assert.ok(w.act(ad, "line", { id: "lake", atM: "99" }).error); ok(w.act(ad, "line", { id: "lake", atM: "" })); assert.strictEqual(w.admin.page.state(ad).lines.find((l) => l.id === "lake").m, "ทดสอบ"); w.run(2); assert.strictEqual(w.saved("config").waitSec, 20); JSON.stringify(w.admin.page.state(ad)); clean(w);
});
test("แอดมินทดสอบเดิน / นั่งเรือ ไม่บันทึกว่าเคยมาแล้ว · หยุดกลางทางได้", () => { const w = makeWorld(), ad = w.join("admin"); w.houses.admin = "Slytherin"; w.run(4); assert.ok(!w.act(ad, "testWalk").error); ad.follow = true; w.until(() => says(w, ad).includes("boat")); w.run(10); assert.ok(![...w.chars.values()].some((c) => c.path || c.step)); ad.follow = false; ad.at = { ...ad.at, x: 27000, y: 9000 }; assert.ok(!w.act(ad, "testRide").error); assert.ok(ad.ride); w.until(() => !ad.ride); w.run(6); ad.at = { ...ad.at, x: 27000, y: 9000 }; w.act(ad, "testRide"); w.run(4); w.act(ad, "stop"); assert.ok(!ad.ride && ad.at.x === 27000); w.run(2); assert.strictEqual(w.boatsAt().length, 0); assert.ok(!fs.existsSync(path.join(w.root, "data", "Portkey_Boat", "players.json"))); clean(w); });
test("/checkboat ตอบครบ · เครื่องไม่ตอบก็บอก · ป้าย F ลงทะเบียนกับตัวกลาง", () => { const w = makeWorld(), a = w.join("a"); w.run(4); assert.deepStrictEqual(Object.keys(w.fp), ["Portkey_Boat.guide", "Portkey_Boat.boat"]); w.fire("chatCommand", a, "", "checkboat"); assert.strictEqual(a.chat.length, 6); assert.ok(a.chat[0].includes("จุดครบ")); w.client(a, "pkboat:checked", { v: "0.2.1", hud: true, guide: true }); w.run(5); assert.strictEqual(a.chat.length, 7); w.fire("chatCommand", a, "", "checkboat"); w.run(5); assert.ok(/ไม่ตอบ/.test(a.chat.pop())); });
test("ปิดระบบ = พี่และรถไฟหายไป · หยุด resource ตอนมีคนบนเรือ = พากลับท่า ของไม่ค้าง", () => { const w = makeWorld(), a = w.join("a"), ad = w.join("admin"); w.run(4); w.press(a, "guide"); w.run(17); w.client(a, "pkboat:skip"); w.run(7); w.press(a, "boat"); w.run(6); w.act(ad, "set", { on: false }); w.run(1); assert.ok(!w.train.out); assert.strictEqual(w.guide().length, 0); assert.ok(a.ride, "คนบนเรือไปต่อจนถึง"); w.fire("resourceStop", "Portkey_Boat"); assert.ok(!a.ride && a.at.x === 27000); for (const m of [w.chars, w.objs, w.lights, w.labels]) assert.strictEqual(m.size, 0); });
test("เดินปกติ (ปล่อยแขน) และเครื่องไม่รองรับท่าชูไม้ = เดินเองด้วยทางเดียวกัน ไปถึงท่าเรือ", () => {
  for (const o of [{ cfg: { wand: { gait: "walk" } } }, { noRide: true }]) { const w = makeWorld(o), a = w.join("a"); w.run(4); w.press(a, "guide"); w.run(16); assert.ok([...w.chars.values()].some((c) => c.path) && !w.steps().length); a.follow = true; w.until(() => w.label().includes("ถึงท่าเรือแล้ว")); assert.ok([...w.chars.values()].some((c) => c.clip && c.pos.x === 27000)); clean(w); }
});
test("เดินชูไม้: ไปตามทาง เท้าอยู่ที่พื้น หันตามทาง ใช้ท่าที่เลือก ถึงแล้วยืนชูไม้", () => {
  const w = makeWorld({ cfg: { wand: { gait: "r2" } } }), a = w.join("a"); w.run(4); w.press(a, "guide"); w.run(16); a.follow = true; const g = [...w.chars.values()].find((c) => c.step); assert.ok(/PaceF_v02/.test(g.pose) && /PaceF_v02/.test(g.clip), 'ท่ายืนต้องไม่ค้างทับท่าเดิน'); const t0 = w.now();
  w.until(() => w.label().includes("ถึงท่าเรือแล้ว")); const sec = (w.now() - t0) / 1000; assert.ok(Math.abs(sec - 200) < 15, `ใช้เวลา ${sec}`); assert.ok(Math.abs(g.step.position.x - 27000) < 1 && Math.abs(g.step.position.z - 90) < 0.01); assert.ok(/_Stand_/.test(g.pose)); const q = g.step.rotation; assert.ok(Math.abs(2 * Math.atan2(q.z, q.w) * 180 / Math.PI - 36.87) < 2); clean(w);
});
test("วางพี่แล้วโผล่ทันที · ยังไม่ครบ: ป้ายเห็นเฉพาะแอดมิน เด็กใหม่กด F ไม่ได้ · ครบแล้วใช้ได้เอง", () => {
  const w = makeWorld({ cfg: null }), ad = w.join("admin"), x = w.join("x"); w.run(3); ad.at = { ...ad.at, x: 0, y: 0 }; w.act(ad, "stand"); w.run(1); assert.strictEqual(w.guide().length, 1); assert.ok(/ยังตั้งไม่ครบ\{#\}\nขาด: ทางเดิน/.test(w.label())); assert.deepStrictEqual([...w.labelQ()[0].showTo].map((p) => p.id), [ad.id]); assert.strictEqual(w.last(x, "pkboat:spots").guide, null); w.press(x, "guide"); w.run(1); assert.ok(w.label().includes("ยังตั้งไม่ครบ"));
  w.quit(ad); w.run(1); assert.strictEqual(w.labelQ()[0].showTo.length, 0, "ไม่มีแอดมิน = ไม่มีใครเห็นป้าย"); w.players.push(ad); w.act(ad, "stand"); w.act(ad, "set", { on: false }); w.run(1); assert.strictEqual(w.guide().length, 0); clean(w);
});
test("บันทึกทางเดิน: โค้งและบันไดครบ จุดน้อย · ยกเลิก/วาร์ป = ของเดิมอยู่ · ยืนหลังพี่ไม่ทำให้เดินถอย", () => {
  const w = makeWorld(), ad = w.join("admin", { x: -500, y: 0, z: 90 }), x = w.join("x"), st = () => w.admin.page.state(ad); w.run(3); const old = st().walk.length;
  assert.ok(w.act(x, "rec", { list: "walk" }).error); assert.ok(!w.act(ad, "rec", { list: "walk" }).error); assert.strictEqual(st().rec, "walk"); assert.ok(w.act(ad, "recStop").error, "ยังไม่เดิน"); w.act(ad, "recCancel"); assert.strictEqual(st().walk.length, old);
  w.act(ad, "rec", { list: "walk" }); w.run(1); ad.at = { ...ad.at, x: 90000 }; w.run(1); assert.strictEqual(st().rec, ""); assert.strictEqual(st().walk.length, old); ad.at = { ...ad.at, x: -500 };
  w.act(ad, "line", { id: "lake", atM: "50" }); w.act(ad, "rec", { list: "walk" }); const go = (x1, y1, z1) => { const a = { ...ad.at }, n = Math.ceil(Math.hypot(x1 - a.x, y1 - a.y) / 20); for (let i = 1; i <= n; i++) { ad.at = { ...ad.at, x: a.x + ((x1 - a.x) * i) / n, y: a.y + ((y1 - a.y) * i) / n, z: a.z + ((z1 - a.z) * i) / n }; w.run(0.05); } };
  go(4000, 0, 90); for (let i = 1; i <= 18; i++) go(4000 + 1000 * Math.sin((i * Math.PI) / 36), 1000 - 1000 * Math.cos((i * Math.PI) / 36), 90); go(5000, 2000, 490); go(5000, 5000, 490); assert.ok(w.last(ad, "pkboat:rec").m > 90);
  const r = w.act(ad, "recStop"); assert.ok(!r.error, r.error); w.run(2); const p = w.saved("config").walk; assert.ok(p.length >= 5 && p.length < 20, `จุด ${p.length}`); assert.ok(p.every((q) => q.x > 200)); assert.ok(p.some((q) => Math.hypot(q.x - 5000, q.y - 2000) < 60 && q.z > 450)); assert.deepStrictEqual([p[p.length - 1].x, p[p.length - 1].y], [5000, 5000]); assert.strictEqual(w.saved("config").lines.lake.atM, 50); assert.strictEqual(w.last(ad, "pkboat:rec").on, false); clean(w);
});
test("บันทึกเส้นทางเรือ: เริ่มจากบนท่าหลังเรือ ไม่ย้อนเข้าท่า · รอยคดมาก = ไม่เกินจำนวนจุด", () => {
  const w = makeWorld(), ad = w.join("admin", { x: 27000, y: 9000, z: 90 }); w.run(3); assert.ok(!w.act(ad, "rec", { list: "route" }).error); for (let i = 0; i < 400; i++) { ad.at = { ...ad.at, x: 27000 + i * 100, y: 9000 + Math.sin(i / 5) * 600, z: 3000 }; w.run(0.1); } assert.ok(!w.act(ad, "recStop").error); w.run(2);
  const p = w.saved("config").route; assert.ok(p.length <= 64 && p.length > 5, `จุด ${p.length}`); assert.ok(p[0].x > 27600 + 700); ad.at = { ...ad.at, x: 27000, y: 9000, z: 90 }; assert.ok(!w.act(ad, "testRide").error); w.until(() => !ad.ride); clean(w);
});
test("รถไฟ 17:00-20:00: มาและไปเอง · พี่ผู้ชายไม่พูดเรื่องรถไฟตอนไม่มี · จอดตลอด · เลื่อนขบวน · ข้ามเที่ยงคืน", () => {
  const w = makeWorld({ hour: 12 }), ad = w.join("admin"), set = (d) => assert.ok(!w.act(ad, "set", d).error); w.run(6); const men = () => "train" in w.admin.page.state(ad).plan.at; assert.ok(!w.train.out && !men()); w.fire("chatCommand", ad, "", "checkboat"); assert.ok(ad.chat.some((t) => /มาตอน 17:00 \(อีกราว 5 นาทีจริง\)/.test(t)), ad.chat.join("|"));
  w.clockW.hour = 17; w.run(6); assert.ok(w.train.out && men()); set({ trainShift: 58 }); assert.ok(Math.abs(w.train.at - 0.52) < 1e-9); w.clockW.hour = 20; w.run(6); assert.ok(!w.train.out); set({ trainAlways: true }); assert.ok(w.train.out); set({ trainAlways: false, trainFrom: 22, trainTo: 2 }); assert.ok(!w.train.out); w.clockW.hour = 1; w.run(6); assert.ok(w.train.out); assert.ok(w.act(ad, "set", { trainFrom: 30 }).error); clean(w);
});
test("ปิดเสียงรถไฟโดยไม่ลบของ resource อื่น · เปิดคืนได้", () => { const w = makeWorld(), ad = w.join("admin"); w.run(3); assert.strictEqual(w.muted.list.length, 4); assert.ok(w.muted.list.includes("farm_x")); w.muted.list = ["farm_x"]; w.run(6); assert.strictEqual(w.muted.list.length, 4); w.act(ad, "set", { trainMute: false }); assert.deepStrictEqual([...w.muted.list], ["farm_x"]); });
test("ปรับดวงไฟเห็นผลกับพี่ที่กำลังเดินด้วย · ความดังเสียง · ค่าเดิมของ 0.1.0 เปิดได้", () => {
  const w = makeWorld({ cfg: { hand: { id: "hm", x: 3 }, lines: { lake: { at: 1 } } } }), ad = w.join("admin"); w.run(4); w.act(ad, "testWalk"); w.run(1); const g = [...w.chars.values()].find((c) => c.step); w.act(ad, "set", { dir: 4, glow: "bulb" }); w.act(ad, "nudge", { what: "wand", k: "tip", v: 5 }); w.act(ad, "nudge", { what: "wand", k: "scale", v: 0.01 });
  assert.ok(/LightBulbs/.test(g.prop[0])); assert.strictEqual(g.prop[1].offset.z, 33); assert.strictEqual(g.prop[1].offset.scale, 0.07); w.act(ad, "set", { light: true }); assert.ok(w.lights.size); w.act(ad, "set", { light: false }); assert.strictEqual(w.lights.size, 0); w.act(ad, "set", { glow: "none" }); assert.strictEqual(g.prop, null);
  assert.strictEqual(w.got(ad, "pkboat:say")[0].gain, 0.5); w.act(ad, "set", { voice: 30 }); w.act(ad, "hear", { g: "f" }); assert.strictEqual(w.last(ad, "pkboat:say").gain, 0.3); assert.ok(w.act(ad, "set", { voice: 5 }).error); w.run(1); assert.ok(!("hand" in w.saved("config"))); assert.strictEqual(w.admin.page.state(ad).lines.find((l) => l.id === "lake").pin, true); clean(w);
});
test("ก้าวเร็ว/ช้าเห็นผลระหว่างเดิน · ค่าความสูงที่ชดเชยไว้ใน 0.2.0 ไม่ทำให้ลอย · หุ่นบนเรือสูงกว่าที่นั่งผู้เล่นครึ่งตัว", () => {
  const w = makeWorld({ cfg: { wand: { gait: "r1", lift: 90 } } }), ad = w.join("admin"); w.run(4); w.act(ad, "testWalk"); w.run(1); const g = [...w.chars.values()].find((c) => c.step); assert.strictEqual(g.step.position.z, 90); w.act(ad, "nudge", { what: "wand", k: "rate", v: 0.1 }); assert.strictEqual(g.rate, 1.1); assert.ok(/PaceF_v01/.test(g.clip)); w.act(ad, "nudge", { what: "wand", k: "up", v: 5 }); w.run(0.3); assert.strictEqual(g.step.position.z, 95); w.run(2); assert.ok(!("lift" in w.saved("config").wand));
  w.act(ad, "stop"); w.act(ad, "sample"); assert.strictEqual([...w.chars.values()].find((c) => c.seat).seat.offset.z, 110); clean(w);
});
console.log(`\n${pass} ผ่าน, ${fail} ไม่ผ่าน`); process.exit(fail ? 1 : 0);
