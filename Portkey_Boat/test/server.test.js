// เทสจำลองเซิร์ฟ ArcaneMP ทั้งเส้นทาง สถานี → รายการ → แสงทอง → เรือ → ขึ้นฝั่ง → ทำครบ · รัน: node Portkey_Boat/test/server.test.js
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm"), assert = require("assert");
const DIR = path.join(__dirname, ".."), SRC = fs.readFileSync(path.join(DIR, "server", "main.js"), "utf8"), P = require("../server/plan.js");
const A = "Overland";
const CFG = { stand: { x: 0, y: 0, z: 90, yaw: 0, areaId: A }, pier: { x: 27000, y: 9000, z: 90, areaId: A }, dock: { x: 27600, y: 9000, z: 0, yaw: 0, areaId: A }, route: [{ x: 33000, y: 9000, z: 5000, areaId: A }, { x: 40000, y: 14000, z: 6000, areaId: A }], land: { x: 40500, y: 14500, z: 200, yaw: 90, areaId: A }, target: { x: 50000, y: 20000, z: 300, areaId: A } };

function makeWorld(o = {}) {
  const root = o.root || fs.mkdtempSync(path.join(os.tmpdir(), "boat-")), dir = path.join(root, "resources", "Portkey_Boat"), data = path.join(root, "data", "Portkey_Boat");
  fs.mkdirSync(path.join(dir, "server"), { recursive: true }); fs.mkdirSync(data, { recursive: true }); fs.copyFileSync(path.join(DIR, "package.json"), path.join(dir, "package.json"));
  if (!o.root && o.cfg !== null) fs.writeFileSync(path.join(data, "config.json"), JSON.stringify({ ...CFG, ...(o.cfg || {}) }));
  for (const [r, n, v] of o.files || []) { const d = path.join(root, "data", r); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, `${n}.json`), JSON.stringify(v)); }
  let clock = 1e6, tid = 0; const timers = [], H = {}, C = {}, players = [], errs = [], chars = new Map(), objs = new Map(), lights = new Map(), labels = new Set(); let eid = 100;
  const add = (fn, ms, every) => { timers.push({ id: ++tid, fn, at: clock + ms, every: every ? ms : 0 }); return tid; }, del = (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); };
  const fire = (n, ...a) => (H[n] || []).forEach((f) => f(...a));
  class V { constructor(x, y, z) { Object.assign(this, { x, y, z }); } } class Q { constructor(w, x, y, z) { Object.assign(this, { w, x, y, z }); } }
  const reg = (map) => ({ destroy: (k) => map.delete(k) });
  const Character = { ...reg(chars), isAllowed: (id) => !(o.noIds || []).includes(id), create(key, id, x) {
    const c = { id: ++eid, key, cid: id, opt: x, pos: { x: x.x, y: x.y, z: x.z }, path: null, i: 0, paused: false, equipProp(p, q) { this.prop = [p, q]; }, clearProp() { this.prop = null; }, setWand(v) { this.wand = v; }, playClip(k) { if (this.path) throw new Error('walking'); this.clip = k; this.rate = (arguments[1] || {}).rate; return true; }, stopClip() { this.clip = null; }, setVirtualWorld() {},
      attachTo(b, q) { if (/Prefect|Walk_Loop/.test(q.pose || '')) { if (o.noRide) return false; this.step = b; this.pose = q.pose; this.paused = /_Stand_/.test(q.pose); } else this.seat = q; return true; },
      moveAlong(w, q) { this.clip = null; this.path = w; this.speed = q.speed; this.i = 0; return o.noWalk ? false : true; }, pause() { this.paused = true; }, resume() { this.paused = false; }, get position() { return { ...this.pos }; }, get movement() { return { mode: this.path ? "path" : "idle", waypoint: this.path ? this.i : 0 }; } };
    chars.set(key, c); return c; } };
  const WorldObject = { ...reg(objs), create(key, m, x) { if (o.noBoat) throw new Error("bad model"); const b = { id: ++eid, key, m, opt: x, position: { x: x.x, y: x.y, z: x.z }, params: {}, setVirtualWorld() {}, setMaterialParam(i, n, v) { this.params[n] = v; }, attachTo(t, p) { this.on = t; this.off = p; return true; } }; objs.set(key, b); return b; } };
  const Light = { ...reg(lights), create(key, k, x) { const l = { key, opt: x, setVirtualWorld() {}, attachTo(t) { this.on = t; return true; } }; lights.set(key, l); return l; } };
  const TextLabel = { create(x, y, z, t, q) { const l = { t, q, setVirtualWorld() {}, setText(v) { this.t = v; }, update(u) { Object.assign(this.q, u); }, destroy() { labels.delete(this); } }; labels.add(l); return l; } };
  const clockW = { hour: o.hour, minute: 0, timeScale: 1 }; const muted = { list: ['farm_x'] };
  const train = { length: 2900, stops: [{ id: 'hogsmeade', t: 0.5 }], out: false, spawn(a) { this.out = true; this.at = a; return true; }, despawn() { this.out = false; }, get() { return { spawned: this.out }; } };
  const houses = {}, wands = {}, money = [], editing = new Set(), admin = { can: (p) => p.accountId === "admin", registerPerms() {}, registerPage(d) { admin.page = d; }, unregisterPage() {}, refreshPage() {}, log() {} };
  const fp = {}, apis = { "sixski-admin": admin, Portkey_Bag: { accountKey: (p) => `char:${p.accountId}`, addMoney: (p, n) => { money.push([p.accountId, n]); return { ok: true }; } }, Portkey_School: { hasWand: (p) => !!wands[p.accountId] }, Portkey_creator: { editing: (p) => editing.has(p.accountId) }, Portkey_Dormitory: { houseOf: (p) => houses[p.accountId] || "" }, "sixski-hud": { fprompt: { register: (id, d) => { fp[id] = d; return d; } } } }; Object.assign(apis, o.apis || {});
  class FD extends Date { static now() { return clock; } }
  const ctx = { require: (m) => (m.startsWith("./") ? require(path.join(DIR, "server", m)) : require(m)), process, Date: FD, __dirname: path.join(dir, "server"), console: { log() {}, warn: (...a) => errs.push(a.join(" ")), error: (...a) => errs.push(a.join(" ")) },
    setInterval: (f, ms) => add(f, ms, true), clearInterval: del, setTimeout: (f, ms) => add(f, ms || 0), clearTimeout: del, Vector3: V, Quaternion: Q, Character, WorldObject, Light, TextLabel, World: Object.assign(clockW, { hogwartsExpress: train }), Audio: { get mutedEvents() { return muted.list; }, setMutedEvents(l) { muted.list = l; } },
    Events: { on: (n, f) => (H[n] = H[n] || []).push(f), onClient: (n, f) => { C[n] = f; } }, Exports: { register: (n, v) => { ctx.api = v; }, get: (r) => apis[r] || null }, PlayerManager: { getAll: () => players }, Chat: { sendToPlayer: (p, t) => p.chat.push(t) } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: "server/main.js" }); fire("resourceStart", "Portkey_Boat");
  function step() {   // 50 มิลลิวินาที: ตัวละครเดิน แล้วค่อยเรียกนาฬิกา
    clock += 50;
    for (const t of [...timers]) if (t.at <= clock && timers.includes(t)) { if (t.every) t.at += t.every; else del(t.id); t.fn(); }
    for (const p of players) { if (p.ride) { if (!objs.has(p.ride.key)) { p.ride = null; fire("playerDetached", p, null, "objectDestroyed"); } else p.at = { ...p.at, x: p.ride.position.x, y: p.ride.position.y, z: p.ride.position.z }; } }
  }
  const run = (sec) => { for (let i = 0; i < sec * 20; i++) step(); }, until = (fn, max = 600) => { for (let i = 0; i < max * 20; i++) { if (fn()) return i / 20; step(); } throw new Error("until: timeout"); };
  function join(acc, at = { x: 100, y: 0, z: 90 }) {
    const p = { id: ++eid, accountId: acc, nickname: acc, at: { areaId: A, yaw: 0, ...at }, ev: [], chat: [], location() { return { ...this.at }; }, sendChat(t) { this.chat.push(t); }, emit(n, d) { this.ev.push([n, JSON.parse(d)]); }, getLook: () => ({ presets: { a: 1 } }),
      teleport(x, y, z) { if (this.ride) { this.ride = null; fire("playerDetached", this, {}, "teleport"); } this.at = { ...this.at, x, y, z }; this.tp = (this.tp || 0) + 1; return true; }, attachTo(b, q) { if (this.broom) return false; this.ride = b; this.seat = q; return true; }, detach(e) { if (!this.ride) return false; this.ride = null; if (e) this.at = { ...this.at, ...e }; fire("playerDetached", this, {}, "script"); return true; } };
    players.push(p); C["pkboat:hello"](p); return p;
  }
  const quit = (p) => { players.splice(players.indexOf(p), 1); p.ride = null; }, press = (p, what) => C["pkboat:press"](p, JSON.stringify({ what }));
  const got = (p, n) => p.ev.filter(([e]) => e === n).map(([, d]) => d), last = (p, n) => got(p, n).pop();
  const act = (p, t, d) => admin.page.act(p, t, d), saved = (n) => JSON.parse(fs.readFileSync(path.join(data, `${n}.json`), "utf8"));
  return { clockW, muted, wands, money, editing, root, run, until, join, quit, press, got, last, act, saved, fire, client: (p, n, d) => C[n](p, JSON.stringify(d || {})), chars, objs, lights, labels, train, houses, errs, admin, players, fp, ctx, boatsAt: () => [...objs.values()].filter((b) => b.key.includes("-boat-") && !/lan$/.test(b.key)), now: () => clock };
}
let pass = 0, fail = 0;
const only = process.argv[2];
function test(name, fn) { if (only && !name.includes(only)) return; try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${String(e.stack).split("\n").slice(0, 6).join("\n    ")}`); } }
const CFG_KEYS = ["bag", "chat", "book", "emote", "view", "voice", "wheel"];
const keys = (w, p, ids = CFG_KEYS) => ids.forEach((id) => w.client(p, "pkboat:key", { id })), okOf = (w, p) => w.last(p, "pkboat:list").items.filter((x) => x.ok).map((x) => x.id), go = (p, q) => { p.at = { ...p.at, ...q }; }, PIER = { x: 27000, y: 9000, z: 90 };
/** ข้ามหน้า 1 ไปยืนที่ท่า แล้วรอเรือเข้าเทียบ */
const toPier = (w, p) => { w.client(p, "pkboat:skipList"); go(p, PIER); w.run(7); };
const clean = (w) => assert.deepStrictEqual(w.errs, []);

console.log("Portkey_Boat server");
test("เส้นทางเรือโค้งผ่านทุกจุด · หมุนโมเดลแล้วที่นั่งอยู่ที่เดิมเทียบกับหัวเรือ", () => {
  const pts = [{ x: 0, y: 0 }, { x: 5000, y: 0 }, { x: 5000, y: 6000 }], s = P.smooth(pts, 7); for (const p of pts) assert.ok(P.nearestS(s, p).d < 1); assert.ok(s.pts.every((p) => p.z === 7 && Number.isFinite(p.x)));
  const v = P.toMesh({ x: 100, y: 0, z: 5 }, 90); assert.ok(Math.abs(v.y + 100) < 1e-6 && Math.abs(v.x) < 1e-6); const q = P.quat(90); assert.ok(Math.abs(q.z - Math.SQRT1_2) < 1e-9 && Math.abs(q.w - Math.SQRT1_2) < 1e-9);
});
test("ยังไม่ตั้งจุด = ไม่มีรายการ ไม่มีเรือ ไม่ error · รถไฟจอด", () => { const w = makeWorld({ cfg: null }), p = w.join("a"); w.run(5); assert.ok(w.train.out); assert.ok(!w.got(p, "pkboat:list").length); w.press(p, "boat"); w.client(p, "pkboat:key", { id: "bag" }); clean(w); });
test("ครบเส้นทาง: หน้า 1 → แสงไปท่า → เรือ → คัดสรร → บัตร → ไม้ → ข้อความต้อนรับ + รางวัลครั้งเดียว", () => {
  const w = makeWorld({ cfg: { shop: { x: 90000, y: 0, z: 0, areaId: A }, reward: 500 } }), p = w.join("a"); w.run(1); let l = w.last(p, "pkboat:list");
  assert.ok(l.on && l.page === 1 && l.items.length === 7 && l.v === 0.2); assert.strictEqual(l.items[4].key, "C K"); assert.strictEqual(w.got(p, "pkboat:guide").length, 0, "แสงยังไม่ขึ้น"); assert.strictEqual(w.chars.size, 0, "ไม่มี NPC");
  keys(w, p, ["voice", "bag", "nope", "__proto__"]); assert.deepStrictEqual(okOf(w, p), ["bag", "voice"]); keys(w, p); w.run(1); l = w.last(p, "pkboat:list"); assert.strictEqual(l.page, 2); assert.deepStrictEqual(okOf(w, p), []);
  assert.strictEqual(w.last(p, "pkboat:guide").id, "dock"); assert.strictEqual(w.last(p, "pkboat:guide").x, 27000); assert.strictEqual(w.boatsAt().length, 0);
  go(p, { x: 26500, y: 9000 }); w.run(1); assert.deepStrictEqual(okOf(w, p), ["dock"]); assert.ok(w.last(p, "pkboat:guide").off); assert.strictEqual(w.boatsAt().length, 1); const lan = [...w.objs.values()].find((b) => /lan$/.test(b.key)); assert.ok(lan.on === w.boatsAt()[0]); w.run(6);
  assert.strictEqual(w.last(p, "pkboat:spots").boat.text, "ขึ้นเรือ · 0/3"); w.press(p, "boat"); assert.ok(p.ride && p.seat.pose); w.run(3); w.press(p, "boat"); assert.ok(p.ride, "ออกแล้วลงไม่ได้"); w.until(() => !p.ride); assert.strictEqual(w.got(p, "pkboat:title").length, 1); w.run(1);
  assert.deepStrictEqual(okOf(w, p), ["dock", "boat"]); assert.strictEqual(w.last(p, "pkboat:guide").id, "sort"); assert.strictEqual(w.last(p, "pkboat:guide").x, 50000); w.client(p, "pkboat:card"); w.run(1); assert.ok(!okOf(w, p).includes("card"), "ยังไม่มีบ้าน ดูบัตรไม่ได้");
  w.houses.a = "Ravenclaw"; w.run(1); assert.deepStrictEqual(okOf(w, p), ["dock", "boat", "sort"]); assert.ok(w.last(p, "pkboat:guide").off); w.client(p, "pkboat:card"); assert.strictEqual(w.last(p, "pkboat:guide").id, "wand"); assert.strictEqual(w.last(p, "pkboat:guide").x, 90000);
  w.wands.a = true; w.run(1); assert.strictEqual(okOf(w, p).length, 5); assert.strictEqual(w.got(p, "pkboat:finale").length, 1); assert.ok(w.last(p, "pkboat:guide").off); assert.deepStrictEqual(w.money, [["a", 500]]);
  w.run(30); assert.strictEqual(w.boatsAt().length, 0); assert.strictEqual(w.lights.size, 0); const n = p.ev.length; go(p, { x: 100, y: 0 }); w.run(3); go(p, PIER); w.run(3); assert.strictEqual(w.boatsAt().length, 0, "คนเก่ามาที่ท่า เรือไม่โผล่"); assert.ok(!p.ev.slice(n).some(([e]) => e === "pkboat:list"));
  w.run(1); const s = w.saved("players"); assert.ok(s.done["char:a"] && s.todo["char:a"].done && s.paid["char:a"]); assert.deepStrictEqual(s.stage, {}); clean(w);
});
test("ใครเห็น: เฉพาะเด็กใหม่ใกล้สถานี · กำลังสร้างตัวละครอยู่ยังไม่ขึ้น · คนมีบ้านแล้วไม่เห็น", () => {
  const w = makeWorld(), a = w.join("a"), b = w.join("b"), c = w.join("c", { x: 20000, y: -9000, z: 90 }); w.houses.a = "Slytherin"; w.editing.add("b"); w.run(3); for (const p of [a, b, c]) assert.ok(!w.got(p, "pkboat:list").length); w.editing.delete("b"); w.run(1); assert.ok(w.last(b, "pkboat:list").on); go(c, { x: 0, y: 0 }); w.run(1); assert.ok(w.last(c, "pkboat:list").on); clean(w);
});
test("ออกเกมกลางทาง (id ใหม่ + เซิร์ฟ restart) = ทำต่อจากเดิม ทั้งหน้า 1 และหน้า 2", () => {
  const w = makeWorld(), a = w.join("a"), b = w.join("b"); w.run(1); keys(w, a, ["bag", "chat"]); keys(w, b); w.run(1); w.quit(a); w.quit(b); w.fire("resourceStop", "Portkey_Boat");
  const v = makeWorld({ root: w.root }), a2 = v.join("a", { x: 9000, y: 9000, z: 90 }), b2 = v.join("b", { x: 9000, y: 0, z: 90 }); v.run(1); assert.deepStrictEqual(okOf(v, a2), ["bag", "chat"]); assert.strictEqual(v.last(b2, "pkboat:list").page, 2); assert.strictEqual(v.last(b2, "pkboat:guide").id, "dock"); clean(v);
});
test("ข้ามหน้า 1 · ข้ามหน้า 2 ไม่ได้ · เดินไปท่าเองก่อนทำครบ = ไปต่อได้", () => {
  const w = makeWorld(), a = w.join("a"), b = w.join("b"); w.run(1); w.client(a, "pkboat:skipList"); assert.ok(w.last(a, "pkboat:list").skipped && w.last(a, "pkboat:list").page === 2); w.client(a, "pkboat:skipList"); w.run(1); assert.deepStrictEqual(okOf(w, a), []); go(b, PIER); w.run(1); assert.strictEqual(w.last(b, "pkboat:list").page, 2); assert.deepStrictEqual(okOf(w, b), ["dock"]); clean(w);
});
test("เดินออกจากท่าไกล = แสงกลับมา · ได้บ้านโดยไม่นั่งเรือ = ไม่ค้างที่ข้อเรือ", () => {
  const w = makeWorld(), a = w.join("a"); w.run(1); w.client(a, "pkboat:skipList"); go(a, PIER); w.run(1); assert.ok(w.last(a, "pkboat:guide").off); go(a, { x: 10000, y: 0 }); w.run(1); assert.strictEqual(w.last(a, "pkboat:guide").id, "dock"); w.houses.a = "Hufflepuff"; w.run(1); assert.deepStrictEqual(okOf(w, a), ["dock", "boat", "sort"]); clean(w);
});
test("ปิดบางข้อ แก้ข้อความและปุ่ม · ท่าเรือกับเรือปิดไม่ได้ · เปิดกลับได้", () => {
  const w = makeWorld(), ad = w.join("admin", { x: 90000, y: 0, z: 0 }), a = w.join("a"), set = (d) => w.act(ad, "item", d); assert.ok(set({ id: "dock", on: false }).error); assert.ok(set({ id: "constructor", on: false }).error); assert.ok(set({ id: "bag", key: "abc" }).error); assert.ok(set({ id: "sort", key: "F5" }).error);
  for (const id of CFG_KEYS.slice(1)) assert.ok(!set({ id, on: false }).error); set({ id: "bag", key: "c+k", text: "<b>กระเป๋า" }); set({ id: "card", on: false }); set({ id: "wand", on: false }); w.run(1); const l = w.last(a, "pkboat:list"); assert.strictEqual(l.items.length, 1); assert.strictEqual(l.items[0].key, "C K"); assert.strictEqual(l.items[0].text, "bกระเป๋า");
  keys(w, a, ["bag"]); w.houses.a = "Gryffindor"; w.run(1); assert.ok(w.got(a, "pkboat:finale").length, "เหลือ 3 ข้อ มีบ้านแล้ว = ครบ"); assert.ok(!w.money.length); set({ id: "bag", key: "", text: "" }); assert.strictEqual(w.admin.page.state(ad).list[0].items[0].key, "F5"); clean(w);
});
test("ปลายทาง: อ่านจุดคัดสรรและร้านไม้จากระบบอื่น ร้านที่ใกล้สถานีสุด · จุดระหว่างทางส่งไปด้วย", () => {
  const files = [["Portkey_Dormitory", "config", { points: { register: { x: 1, y: 2, z: 3 } } }], ["Portkey_Shop", "shops", { list: [{ kind: "shop", x: 1, y: 1, z: 1 }, { kind: "wand", x: 90000, y: 0, z: 0 }, { kind: "wand", x: 4000, y: 0, z: 0 }, { kind: "wand" }] }]];
  const w = makeWorld({ cfg: { target: null, via: [{ x: 7, y: 7, z: 7, areaId: A }] }, files }), ad = w.join("admin"); w.run(1); const st = w.admin.page.state(ad); assert.strictEqual(st.target, "auto"); assert.strictEqual(st.shop, "auto"); assert.ok(!w.act(ad, "testTrail", { to: "wand" }).error); assert.strictEqual(w.last(ad, "pkboat:guide").x, 4000); w.act(ad, "testTrail", { to: "sort" }); const g = w.last(ad, "pkboat:guide"); assert.ok(g.x === 1 && g.via.length === 1 && g.ttl > 0); w.act(ad, "stop"); assert.ok(w.last(ad, "pkboat:guide").off);
  const v = makeWorld({ cfg: { target: null } }), a = v.join("admin"); v.run(1); assert.ok(v.act(a, "testTrail", { to: "sort" }).error); assert.ok(v.act(a, "testTrail", { to: "toString" }).error); clean(v); clean(w);
});
test("รอเพื่อน: คนแรกขึ้นแล้ว เรือรออีก 30 วิ · คนตกเรือได้ลำถัดไป · ลงจากเรือก่อนออกได้", () => {
  const w = makeWorld(), a = w.join("a"), b = w.join("b"); w.run(1); w.client(b, "pkboat:skipList"); go(b, PIER); toPier(w, a); w.press(a, "boat"); w.run(5); assert.ok(a.ride); w.press(a, "boat"); assert.ok(!a.ride && a.at.x === 27000); w.press(a, "boat"); w.run(28); assert.strictEqual(w.boatsAt().length, 1); w.run(5); w.run(25); w.press(b, "boat"); assert.ok(b.ride && b.ride !== a.ride); w.until(() => !a.ride && !b.ride); clean(w);
});
test("เรือลำใหม่ 3 ที่: คนครบออกเลย · ลำต่อไปรอลำแรกไปไกล 50 ม. ค่อยโผล่ · คนที่ 4 ได้ขึ้น", () => {
  const w = makeWorld(), ps = ["a", "b", "c", "d"].map((k) => w.join(k)), d = ps[3]; w.run(1); for (const p of ps.slice(1)) { w.client(p, "pkboat:skipList"); go(p, PIER); } toPier(w, ps[0]); const first = w.boatsAt()[0]; assert.ok(/BP_Boat_C$/.test(first.m));
  for (const p of ps) w.press(p, "boat"); assert.ok(ps.slice(0, 3).every((p) => p.ride === first) && !d.ride); assert.deepStrictEqual(ps.slice(0, 3).map((p) => p.seat.offset.x), [170, 0, -250]); w.run(3); assert.ok(w.got(d, "pkboat:notify").some((n) => /ลำต่อไปกำลังมา/.test(n.text))); assert.strictEqual(w.last(d, "pkboat:spots").boat.text, "เรือลำต่อไปกำลังมา");
  let n = 0; while (w.boatsAt().length === 1) { assert.ok(n++ < 2000); w.press(d, "boat"); assert.ok(!d.ride); w.run(0.1); } assert.ok(first.position.x - 27600 > 4900, `ลำแรกไปได้ ${first.position.x - 27600}`);
  const second = w.boatsAt().find((b) => b !== first); w.run(1); assert.ok(Math.hypot(second.position.x - first.position.x, second.position.y - first.position.y) > 2000); w.run(6); w.press(d, "boat"); assert.ok(d.ride === second); w.until(() => ps.every((p) => !p.ride)); w.run(1); for (const p of ps) assert.ok(okOf(w, p).includes("boat")); clean(w);
});
test("เส้นทางสั้นกว่า 50 ม. ลำต่อไปก็ยังมา · ลองนั่งซ้อนตอนเรือเพิ่งออกไม่ได้", () => {
  const w = makeWorld({ cfg: { route: [{ x: 30000, y: 9000, z: 0, areaId: A }] } }), a = w.join("a"), b = w.join("b"), ad = w.join("admin", { x: 27000, y: 9000, z: 90 }); w.houses.admin = "Gryffindor"; w.run(1); toPier(w, a); w.press(a, "boat"); w.run(3); assert.ok(a.ride); assert.ok(/เพิ่งออก/.test(w.act(ad, "testRide").error)); w.client(b, "pkboat:skipList"); go(b, PIER); w.until(() => { w.press(b, "boat"); return !!b.ride; }, 120); assert.ok(!a.ride); clean(w);
});
test("อัปเดตจากรุ่นก่อน: ใช้ลำใหม่ ค่าที่จัดเรือเก่าไว้ยังอยู่ · เลื่อนตัวเรือแล้วคนอยู่ที่เดิม · เลื่อนทุกที่นั่ง", () => {
  const old = { boat: "castle", fwd: 90, seats: [{ x: 77, y: 0, z: 5, yaw: 0 }], lantern: { on: false, x: 1, y: 2, z: 3, yaw: 0, scale: 1, power: 1 } }, w = makeWorld({ cfg: old }), ad = w.join("admin", { x: 27000, y: 9000, z: 90 }), st = () => w.admin.page.state(ad).cfg, ok = (r) => assert.ok(!r || !r.error, r && r.error);
  w.houses.admin = "Gryffindor"; w.run(1); assert.strictEqual(st().boat, "moor"); assert.strictEqual(st().seats.length, 3); ok(w.act(ad, "fwd")); ok(w.act(ad, "sample"));
  const spot = (i) => { const o = [...w.objs.values()].find((x) => /-sample-\d+$/.test(x.key)), c = [...w.chars.values()].filter((x) => x.seat)[i], r = (o.opt.yaw * Math.PI) / 180, v = c.seat.offset; return [o.opt.x + v.x * Math.cos(r) - v.y * Math.sin(r), o.opt.y + v.x * Math.sin(r) + v.y * Math.cos(r), o.opt.z + v.z].map(Math.round); };
  ok(w.act(ad, "nudge", { what: "dock", k: "yaw", v: 30 })); const was = [0, 1, 2].map(spot), hx = [...w.objs.values()].find((x) => /-sample-\d+$/.test(x.key)).opt.x; ok(w.act(ad, "nudge", { what: "hull", k: "x", v: 100 })); ok(w.act(ad, "nudge", { what: "hull", k: "z", v: -20 })); [0, 1, 2].forEach((i) => spot(i).forEach((v, k) => assert.ok(Math.abs(v - was[i][k]) <= 1, `${spot(i)} / ${was[i]}`))); assert.ok(Math.abs([...w.objs.values()].find((x) => /-sample-\d+$/.test(x.key)).opt.x - hx - 86.6) < 1);
  ok(w.act(ad, "nudge", { what: "seatAll", k: "z", v: 10 })); assert.strictEqual(st().seats.map((s) => s.z).join(), "30,30,30"); ok(w.act(ad, "set", { boat: "castle" })); assert.strictEqual(st().fwd, 90); assert.strictEqual(st().seats.map((s) => s.x).join(), "77"); assert.strictEqual(st().lantern.on, false); ok(w.act(ad, "set", { boat: "moor" })); assert.strictEqual(st().hull.x, 100); assert.strictEqual(st().seats[0].z, 30);
  w.run(1); w.fire("resourceStop", "Portkey_Boat"); const v = makeWorld({ root: w.root }), a2 = v.join("admin"); v.run(1); const c = v.admin.page.state(a2).cfg; assert.strictEqual(c.boat, "moor"); assert.strictEqual(c.hull.x, 100); assert.strictEqual(v.saved("config").boatSets.castle.seats[0].x, 77); clean(w); clean(v);
});
test("ไม่มีใครขึ้น 1 นาที = เรือหาย · กด F เรียกใหม่ได้", () => { const w = makeWorld(), a = w.join("a"); w.run(1); toPier(w, a); assert.strictEqual(w.boatsAt().length, 1); w.run(62); assert.strictEqual(w.boatsAt().length, 0); assert.strictEqual(w.last(a, "pkboat:spots").boat.text, "เรียกเรือ"); w.press(a, "boat"); w.run(6); w.press(a, "boat"); assert.ok(a.ride); clean(w); });
test("หลุดเกมบนเรือ → เข้าใหม่ = กลับมาที่ท่าเรือ นั่งได้อีก", () => {
  const w = makeWorld(), a = w.join("a"); w.run(1); toPier(w, a); w.press(a, "boat"); w.run(8); w.quit(a); w.run(2); assert.strictEqual(w.boatsAt().length, 0); w.fire("resourceStop", "Portkey_Boat"); assert.ok(!w.train.out);
  const v = makeWorld({ root: w.root }), a2 = v.join("a", { x: 35000, y: 9000, z: -200 }); v.run(14); assert.ok(Math.hypot(a2.at.x - 27000, a2.at.y - 9000) < 100); v.run(6); v.press(a2, "boat"); v.until(() => v.got(a2, "pkboat:guide").some((g) => g.id === "sort")); clean(v);
});
test("ขี่ไม้กวาดอยู่ = ขึ้นเรือไม่ได้ ที่นั่งไม่หาย · สร้างเรือไม่ได้ = ไม่ล้ม", () => { const w = makeWorld(), a = w.join("a"); w.run(1); toPier(w, a); a.broom = true; w.press(a, "boat"); assert.ok(!a.ride); a.broom = false; w.press(a, "boat"); assert.ok(a.ride); w.run(5); a.teleport(0, 0, 0); w.run(1); assert.strictEqual(w.boatsAt().length, 0); clean(w); const u = makeWorld({ noBoat: true }), b = u.join("b"); u.run(1); toPier(u, b); assert.strictEqual(u.boatsAt().length, 0); });
test("เริ่มใหม่: แอดมินรีเซ็ตให้ · คนมีบ้านและไม้แล้วยังได้นั่งเรือ · รางวัลไม่ซ้ำ", () => {
  const w = makeWorld({ cfg: { reward: 5 } }), a = w.join("a"), ad = w.join("admin", { x: 90000, y: 0, z: 0 }); w.houses.a = "Gryffindor"; w.wands.a = true; w.run(1); for (let i = 0; i < 2; i++) { go(a, { x: 0, y: 0, z: 90 }); assert.ok(!w.act(ad, "reset", { id: a.id }).error); w.run(1); assert.strictEqual(w.last(a, "pkboat:list").page, 1); toPier(w, a); w.press(a, "boat"); assert.ok(a.ride); w.until(() => !a.ride); w.run(1); assert.strictEqual(w.last(a, "pkboat:guide").off, true); w.client(a, "pkboat:card"); w.run(8); assert.strictEqual(w.got(a, "pkboat:finale").length, i + 1); } assert.strictEqual(w.money.length, 1); clean(w);
});
test("แอดมิน: ตั้งทุกจุดจากศูนย์ → ระบบเริ่มเอง · ไม่มีสิทธิ์ทำไม่ได้ · จัดเรือตัวอย่าง · ลองนั่ง", () => {
  const w = makeWorld({ cfg: null }), ad = w.join("admin"), x = w.join("x"); w.run(4); const at = (x, y, z = 90) => go(ad, { x, y, z }), ok = (r) => assert.ok(!r || !r.error, r && r.error); assert.ok(w.act(x, "stand").error); assert.strictEqual(w.admin.page.state(x), null);
  at(0, 0); ok(w.act(ad, "stand")); assert.ok(w.act(ad, "pier").error); at(3000, 0); ok(w.act(ad, "dock")); assert.strictEqual([...w.chars.values()].filter((c) => c.seat).length, 3); ok(w.act(ad, "nudge", { what: "seat", k: "z", v: 10, i: 1 })); assert.strictEqual(w.admin.page.state(ad).cfg.seats[1].z, 30); assert.ok(w.act(ad, "nudge", { what: "wand", k: "x", v: 1 }).error); assert.ok(w.act(ad, "constructor").error); ok(w.act(ad, "seats", { n: 2 })); ok(w.act(ad, "fwd")); ok(w.act(ad, "lanternOn"));
  ok(w.act(ad, "rec")); for (let i = 0; i < 80; i++) { at(3000 + i * 100, 0, 4000); w.run(0.1); } ok(w.act(ad, "recStop")); ok(w.act(ad, "titleHere")); ok(w.act(ad, "land")); w.run(1); assert.ok(w.admin.page.state(ad).ready); assert.ok(w.last(x, "pkboat:list").on, "ครบแล้วเด็กใหม่เห็นรายการเอง");
  at(1000, 0); ok(w.act(ad, "add", { list: "viaDock" })); assert.ok(w.act(ad, "add", { list: "walk" }).error); ok(w.act(ad, "undo", { list: "viaDock" })); ok(w.act(ad, "set", { tickVol: 35, titleBoat: false, trainFrom: 1 })); assert.ok(w.act(ad, "set", { reward: -1 }).error); for (const what of ["1", "2", "end"]) ok(w.act(ad, "preview", { what })); assert.ok(w.last(ad, "pkboat:finale").preview);
  at(3000, 0); ok(w.act(ad, "testRide")); assert.ok(ad.ride); w.until(() => !ad.ride); w.run(1); assert.strictEqual(w.got(ad, "pkboat:title").length, 0); assert.ok(!(w.saved("players").done || {})["char:admin"]); clean(w);
});
test("บันทึกเส้นทางเรือ: เริ่มจากบนท่าหลังเรือ ไม่ย้อนเข้าท่า · วาร์ป/ยกเลิก = ของเดิมอยู่", () => {
  const w = makeWorld(), ad = w.join("admin", PIER); w.run(3); const old = w.admin.page.state(ad).route.length; w.act(ad, "rec"); assert.ok(w.act(ad, "recStop").error); w.run(1); go(ad, { x: 90000 }); w.run(1); assert.ok(!w.admin.page.state(ad).rec); assert.strictEqual(w.admin.page.state(ad).route.length, old); go(ad, PIER);
  assert.ok(!w.act(ad, "rec").error); for (let i = 0; i < 400; i++) { go(ad, { x: 27000 + i * 100, y: 9000 + Math.sin(i / 5) * 600, z: 3000 }); w.run(0.1); } assert.ok(!w.act(ad, "recStop").error); w.run(2); const p = w.saved("config").route; assert.ok(p.length <= 64 && p.length > 5); assert.ok(p[0].x > 27600 + 700); clean(w);
});
test("ค่าจาก 0.2.2: จุดเดิมอยู่ครบ ท่าเรือ = ปลายทางเดิน · ของพี่พรีเฟ็คถูกลบ · ไม่มีทางเดิน = หลังเรือ 3 ม.", () => {
  const w = makeWorld({ cfg: { pier: null, walk: [{ x: 1, y: 0, z: 9, t: 0 }, { x: 27100, y: 8900, z: 90, t: 9 }], wand: { gait: "r1" }, looks: { m: {} }, lines: { lake: {} }, voice: 50, waitSec: 15 } }), ad = w.join("admin"); w.run(1); assert.ok(w.admin.page.state(ad).ready); w.act(ad, "testTrail", { to: "dock" }); assert.strictEqual(w.last(ad, "pkboat:guide").x, 27100); w.act(ad, "set", { night: true }); w.run(1); const c = w.saved("config"); for (const k of ["walk", "wand", "looks", "lines", "voice", "waitSec"]) assert.ok(!(k in c), k); assert.strictEqual(c.pier.x, 27100); assert.strictEqual(c.route.length, 2);
  const v = makeWorld({ cfg: { pier: null } }), a = v.join("admin"); v.run(1); v.act(a, "testTrail", { to: "dock" }); assert.strictEqual(v.last(a, "pkboat:guide").x, 27300); clean(v); clean(w);
});
test("รถไฟ 17:00-20:00 มาและไปเอง · จอดตลอด · เลื่อนขบวน · ข้ามเที่ยงคืน · ปิดเสียงไม่ลบของ resource อื่น", () => {
  const w = makeWorld({ hour: 12 }), ad = w.join("admin"), set = (d) => assert.ok(!w.act(ad, "set", d).error); w.run(6); assert.ok(!w.train.out); w.clockW.hour = 17; w.run(6); assert.ok(w.train.out); set({ trainShift: 58 }); assert.ok(Math.abs(w.train.at - 0.52) < 1e-9); w.clockW.hour = 20; w.run(6); assert.ok(!w.train.out); set({ trainAlways: true }); assert.ok(w.train.out); set({ trainAlways: false, trainFrom: 22, trainTo: 2 }); assert.ok(!w.train.out); w.clockW.hour = 1; w.run(6); assert.ok(w.train.out);
  assert.strictEqual(w.muted.list.length, 4); w.muted.list = ["farm_x"]; w.run(6); assert.strictEqual(w.muted.list.length, 4); set({ trainMute: false }); assert.deepStrictEqual([...w.muted.list], ["farm_x"]); clean(w);
});
test("/checkboat ตอบครบ · เครื่องไม่ตอบก็บอก · ป้าย F เหลือของเรือ", () => { const w = makeWorld(), a = w.join("a"); w.run(4); assert.deepStrictEqual(Object.keys(w.fp), ["Portkey_Boat.boat"]); w.client(a, "pkboat:trail", { mode: "gold", id: "dock" }); w.fire("chatCommand", a, "", "checkboat"); const t = a.chat.join("\n"); assert.ok(/v0\.5\.0/.test(t) && /หน้า 1 · 0\/7/.test(t) && /แสงทอง ไปท่าเรือ/.test(t), t); assert.ok(!/undefined|NaN/.test(t)); w.run(5); assert.ok(/ไม่ตอบ/.test(a.chat.pop())); w.fire("chatCommand", a, "", "checkboat"); w.client(a, "pkboat:checked", { v: "0.4.0", hud: true, guide: true }); assert.ok(/รองรับ/.test(a.chat.pop())); clean(w); });
test("ปิดระบบกลางทาง = รายการและแสงหาย เปิดใหม่ทำต่อ · หยุด resource ตอนอยู่บนเรือ = พากลับท่า ของไม่ค้าง", () => { const w = makeWorld(), a = w.join("a"), ad = w.join("admin", { x: 90000, y: 0, z: 0 }); w.run(1); w.client(a, "pkboat:skipList"); w.run(1); w.act(ad, "set", { on: false }); w.run(1); assert.strictEqual(w.last(a, "pkboat:list").on, false); assert.ok(w.last(a, "pkboat:guide").off); w.act(ad, "set", { on: true }); w.run(1); assert.strictEqual(w.last(a, "pkboat:list").page, 2); toPier(w, a); w.press(a, "boat"); w.run(6); w.fire("resourceStop", "Portkey_Boat"); assert.ok(!a.ride && a.at.x === 27000); assert.strictEqual(w.objs.size + w.lights.size + w.chars.size, 0); clean(w); });
test("v0.5.0 📍 จุดเล่นเสียง 2 จุด ลงทะเบียนกับ Portkey_Effects · ส่งเสียงที่เลือกให้ทุกคน · เข้าใหม่ก็ได้", () => {
  const regs = [], M = { water: "wwise:boat_water", done: "/Portkey_Effects/ui/sounds/pop.mp3" };
  const w = makeWorld({ apis: { Portkey_Effects: { soundSlots: (res, list) => { regs.push([res, list]); return M; } } } }), a = w.join("a"); w.run(2);
  assert.strictEqual(regs[0][0], "Portkey_Boat"); assert.strictEqual(regs[0][1].map((x) => x.k).join(), "water,done");
  assert.ok(regs[0][1].every((x) => /^\/Portkey_Boat\/ui\/voice\/[\w-]+\.mp3$/.test(x.def) && x.name));
  assert.strictEqual(JSON.stringify(w.last(a, "pkboat:snds")), JSON.stringify(M));
  const b = w.join("b"); assert.strictEqual(JSON.stringify(w.last(b, "pkboat:snds")), JSON.stringify(M));
});
console.log(`\n${pass} ผ่าน, ${fail} ไม่ผ่าน`); process.exit(fail ? 1 : 0);
