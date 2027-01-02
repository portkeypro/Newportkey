// เทสจำลองเซิร์ฟ ArcaneMP สำหรับ Portkey_Mounts/server/main.js
// รัน: node Portkey_Mounts/test/server.test.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const assert = require("assert");
// ค่าจาก vm คนละ realm: เทียบแบบ JSON
const J = (v) => JSON.parse(JSON.stringify(v));
const eq = (a, b, m) => assert.deepStrictEqual(J(a), J(b), m);

const RES_DIR = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(RES_DIR, "server", "main.js"), "utf8");

function makeBag() {
  const catalog = {}, menus = {}, effects = {}, cats = [], ext = {};
  // items[playerId][itemId] = จำนวน · เรียก items() = รายการไอเทมทั้งหมดแบบ api จริงของกระเป๋า
  const items = () => [...Object.entries(catalog).map(([id, d]) => ({ id, label: d.label })), ...Object.entries(ext).map(([id, d]) => ({ id, label: d.label, image: d.image || "" }))];
  return {
    catalog, menus, effects, cats, items,
    ensureCategory: (c) => { cats.push(c); return true; },
    ensureItem: (id, def) => { if (!catalog[id]) catalog[id] = def; return true; },
    registerItemMenu: (id, m) => { menus[id] = m; }, unregisterItemMenu: (id) => { delete menus[id]; },
    registerEffect: (d) => { effects[d.type] = d; }, unregisterEffect: (t) => { delete effects[t]; },
    count: (p, id) => (items[p.id] && items[p.id][id]) || 0,
    // v1.3.0 ไอเทมของระบบอื่น: ext[id] = { label, image, gives } · use() หักของ แล้วให้ไม้กวาดในคลังเกม
    ext, useLog: [],
    use(p, id) { this.useLog.push(id); const n = this.count(p, id); if (n <= 0) return false; items[p.id][id] = n - 1; const g = this.ext[id] && this.ext[id].gives; if (g) p.inv[g] = 1; return true; },
  };
}

function makeWorld(opts = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mounts-"));
  const dir = path.join(root, "resources", "Portkey_Mounts");
  fs.mkdirSync(path.join(dir, "server"), { recursive: true });
  fs.copyFileSync(path.join(RES_DIR, "package.json"), path.join(dir, "package.json"));
  if (opts.zones) { fs.mkdirSync(path.join(root, "data", "Portkey_Mounts"), { recursive: true }); fs.writeFileSync(path.join(root, "data", "Portkey_Mounts", "zones.json"), JSON.stringify({ zones: opts.zones })); }
  const handlers = {}, clientHandlers = {}, timeouts = [], logs = [], warns = [], intervals = [], players = [], logged = [];
  const bagApi = makeBag();
  const apis = opts.noBag ? {} : { Portkey_Bag: bagApi };
  if (opts.race) apis.Portkey_BroomRace = {};
  const perms = opts.perms || {};
  const notes = [];
  apis["sixski-admin"] = { can: (p, perm) => (perms[p.accountId] || []).includes(perm), registerPerms: () => 1, log: (...a) => logged.push(a), sidOf: (p) => p.id,
    notify: (p, msg, ok) => notes.push({ p: p.id, msg, ok }), registerPage: (def) => { apis["sixski-admin"].page = def; return true; }, unregisterPage: () => true, refreshPage: () => {} };
  const ctx = {
    require, process, JSON, Math, Number, String, Object, Array, Date, Map, Set, Error, Promise, RegExp,
    __dirname: path.join(dir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => warns.push(a.join(" ")), error: (...a) => warns.push(a.join(" ")) },
    setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; }, clearInterval: () => {},
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; }, clearTimeout: () => {},
    Events: { on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); }, onClient: (n, fn) => { clientHandlers[n] = fn; } },
    Exports: { register: (n, v) => { ctx.__api = v; }, get: (res, name) => (name === "api" ? apis[res] || null : null) },
    PlayerManager: { getAll: () => players },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "Portkey_Mounts/server/main.js" });
  const fire = (n, ...a) => (handlers[n] || []).forEach((fn) => fn(...a));
  fire("resourceStart", "Portkey_Mounts");
  const player = (id, inv = {}) => {
    const p = { id, accountId: `acc${id}`, nickname: `P${id}`, chat: [], events: [], at: { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }, inv: { ...inv }, invLog: [],
      sendChat(m) { this.chat.push(m); }, emit(ev, d) { this.events.push([ev, JSON.parse(d)]); },
      location() { return { ...this.at }; }, teleport(x, y, z) { this.at = { ...this.at, x, y, z }; },
      inventory: null };
    p.inventory = {
      has: (itemId) => (p.inv[itemId] || 0) > 0,
      give: (itemId, n, o, cb) => { p.invLog.push(["give", itemId]); if (opts.giveError) return cb(new Error(opts.giveError)); p.inv[itemId] = (p.inv[itemId] || 0) + n; cb(null, { revision: 2 }); },
      remove: (itemId, n, o, cb) => { p.invLog.push(["remove", itemId]); p.inv[itemId] = Math.max(0, (p.inv[itemId] || 0) - n); cb && cb(null, {}); },
      waitForRevision: async () => true,
    };
    players.push(p); bagApi.items[id] = {}; return p;
  };
  const runTimeouts = () => { const t = timeouts.splice(0); t.forEach((fn) => fn()); };
  const tick = (ms) => intervals.filter((i) => i.ms === ms).forEach((i) => i.fn());
  const admin = (p, type, data) => apis["sixski-admin"].page.act(p, type, data);
  const flush = () => new Promise((r) => setImmediate(r));
  const sent = (p, ev) => p.events.filter(([e]) => e === ev).map(([, d]) => d);
  return { root, bagApi, apis, logs, warns, logged, notes, fire, clientHandlers, player, runTimeouts, tick, admin, flush, sent, ctx, players };
}

let pass = 0, fail = 0;
const queue = [];
function test(name, fn) { queue.push([name, fn]); }

console.log("Portkey_Mounts server");

test("ลงทะเบียนหมวด + ไอเทม 5 ชิ้น + เมนู ขี่ + ผล 🐎 ขี่พาหนะ กับกระเป๋า", async () => {
  const w = makeWorld();
  eq(w.bagApi.cats.map((c) => c.id), ["mount"]);
  eq(Object.keys(w.bagApi.catalog).sort(), ["mount_broom", "mount_graphorn", "mount_hippogriff", "mount_onyx", "mount_thestral"]);
  for (const it of Object.values(w.bagApi.catalog)) { assert.strictEqual(it.category, "mount"); assert.strictEqual(it.maxStack, 1); }
  assert.ok(w.bagApi.menus.pkmounts);
  eq(w.bagApi.menus.pkmounts.list({}, "mount_hippogriff"), [{ key: "ride", name: "ขี่ / ลง" }]);
  eq(w.bagApi.menus.pkmounts.list({}, "apple"), []);
  const ef = w.bagApi.effects.mount;
  assert.ok(ef && ef.fields[0].kind === "select");
  const opts = ef.fields[0].options();
  assert.strictEqual(opts.length, 23, "4 สัตว์ + 19 ไม้กวาด");
  assert.ok(opts.some(([v]) => v === "GraphornMount"));
  assert.ok(w.logs.some((l) => /Portkey_Mounts\] v1\.6\.0 ready · 5 mount items · 0 no-ride zones · Bag OK/.test(l)), w.logs.join("\n"));
});

test("ใช้ไอเทม: ให้ฮิปโปกริฟฟ์ในคลังเกมก่อน แล้วสั่ง client ขี่", async () => {
  const w = makeWorld(), p = w.player(1);
  w.bagApi.items[1].mount_hippogriff = 1;
  w.bagApi.menus.pkmounts.run(p, "mount_hippogriff", "ride");
  await w.flush();
  eq(p.invLog, [["give", "HippogriffMount"]]);
  eq(w.sent(p, "pkmount:ride"), [{ id: "HippogriffMount", kind: "fly", name: "ฮิปโปกริฟฟ์" }]);
});

test("มีในคลังเกมอยู่แล้ว = ไม่ให้ซ้ำ · ไม้กวาดเป็น kind broom · กราฟอร์นเป็น ground", async () => {
  const w = makeWorld(), p = w.player(1, { BroomHouse: 1 });
  w.bagApi.menus.pkmounts.run(p, "mount_broom", "ride"); await w.flush();
  w.bagApi.menus.pkmounts.run(p, "mount_graphorn", "ride"); await w.flush();
  eq(p.invLog, [["give", "GraphornMount"]]);
  eq(w.sent(p, "pkmount:ride").map((d) => d.kind), ["broom", "ground"]);
});

test("v1.4.2 มีพาหนะในคลังเกมอยู่แล้ว (ได้จากที่อื่น) แล้วขี่ด้วยไอเทม = ไอเทมหมดก็ไม่ยึดของเดิมไป", async () => {
  const w = makeWorld(), p = w.player(1, { BroomHouse: 1 });
  w.bagApi.items[1].mount_broom = 1;
  w.bagApi.menus.pkmounts.run(p, "mount_broom", "ride"); await w.flush();
  w.bagApi.items[1].mount_broom = 0;
  w.tick(15000); w.runTimeouts();
  eq(w.sent(p, "pkmount:revoke"), []);
  assert.strictEqual(p.inv.BroomHouse, 1);
});

test("เกมไม่รับของ = แจ้งผู้เล่น + log ไม่สั่งขี่", async () => {
  const w = makeWorld({ giveError: "INVALID_ITEM" }), p = w.player(1);
  w.bagApi.menus.pkmounts.run(p, "mount_thestral", "ride"); await w.flush();
  eq(w.sent(p, "pkmount:ride"), []);
  assert.ok(w.notes.some((n) => /เรียกพาหนะไม่ได้/.test(n.msg) && n.ok === false));
  assert.ok(w.warns.some((x) => /give ThestralMount to P1 failed: INVALID_ITEM/.test(x)), w.warns.join("\n"));
});

test("ไอเทมในกระเป๋าหมด: รอบตรวจเอาพาหนะในคลังเกมคืน + บอก client ให้ลง", async () => {
  const w = makeWorld(), p = w.player(1);
  w.bagApi.items[1].mount_hippogriff = 1;
  w.bagApi.menus.pkmounts.run(p, "mount_hippogriff", "ride"); await w.flush();
  w.tick(15000);
  eq(w.sent(p, "pkmount:revoke"), [], "ยังมีไอเทม ไม่เอาคืน");
  w.bagApi.items[1].mount_hippogriff = 0;
  w.tick(15000);
  eq(w.sent(p, "pkmount:revoke"), [{ kind: "fly", why: "item" }]);
  w.runTimeouts();
  eq(p.invLog, [["give", "HippogriffMount"], ["remove", "HippogriffMount"]]);
  assert.strictEqual(p.inv.HippogriffMount, 0);
  w.tick(15000);
  assert.strictEqual(w.sent(p, "pkmount:revoke").length, 1, "เอาคืนครั้งเดียว");
});

test("ผล 🐎 ขี่พาหนะ บนไอเทมอื่น: check ผ่าน · run เรียกขี่ · ผูกกับไอเทมนั้น", async () => {
  const w = makeWorld(), p = w.player(1);
  const ef = w.bagApi.effects.mount;
  assert.strictEqual(ef.check(p, { mount: "BroomSilverArrow" }), null);
  assert.match(ef.check(p, { mount: "Unicorn" }), /ไม่รู้จักพาหนะ/);
  w.bagApi.items[1].vip_broom = 1;
  ef.run(p, { type: "mount", mount: "BroomSilverArrow" }, { itemId: "vip_broom", cmd: "ขี่" }); await w.flush();
  eq(w.sent(p, "pkmount:ride")[0], { id: "BroomSilverArrow", kind: "broom", name: "ไม้กวาด Silver Arrow" });
  w.bagApi.items[1].vip_broom = 0; w.tick(15000);
  eq(w.sent(p, "pkmount:revoke"), [{ kind: "broom", why: "item" }]);
});

test("เขตห้ามขี่: ขี่ในเขตไม่ได้ · เข้าเขต = บอก client + เอาของคืน · ออกเขต = แจ้ง", async () => {
  const w = makeWorld({ zones: [{ id: "z1", name: "Castle", x: 0, y: 0, z: 0, areaId: "Overland", r: 30 }] }), p = w.player(1);
  w.bagApi.items[1].mount_hippogriff = 1;
  p.at = { x: 5000, y: 0, z: 0, areaId: "Overland" };   // 50 ม. นอกเขต
  w.bagApi.menus.pkmounts.run(p, "mount_hippogriff", "ride"); await w.flush();
  assert.strictEqual(w.sent(p, "pkmount:ride").length, 1);
  p.at = { x: 2000, y: 0, z: 0, areaId: "Overland" };   // 20 ม. ในเขต
  w.tick(1000);
  eq(w.sent(p, "pkmount:zone"), [{ in: true, name: "Castle" }]);
  w.runTimeouts(); w.runTimeouts();
  eq(w.sent(p, "pkmount:revoke"), [{ kind: "fly", why: "zone" }]);
  assert.strictEqual(p.inv.HippogriffMount, 0);
  w.tick(1000);
  assert.strictEqual(w.sent(p, "pkmount:zone").length, 1, "อยู่ในเขตเดิม ไม่แจ้งซ้ำ");
  w.bagApi.menus.pkmounts.run(p, "mount_hippogriff", "ride"); await w.flush();
  assert.strictEqual(w.sent(p, "pkmount:ride").length, 1, "ในเขตขี่ไม่ได้");
  assert.ok(w.notes.some((n) => n.msg === 'ขี่พาหนะในเขต "Castle" ไม่ได้' && n.ok === false));
  assert.strictEqual(w.bagApi.effects.mount.check(p, { mount: "BroomHouse" }), 'ขี่พาหนะในเขต "Castle" ไม่ได้');
  p.at = { x: 5000, y: 0, z: 0, areaId: "Overland" };
  w.tick(1000);
  eq(w.sent(p, "pkmount:zone")[1], { in: false, name: "Castle" });
});

test("เขตอยู่คนละพื้นที่ (areaId) = ไม่นับ", async () => {
  const w = makeWorld({ zones: [{ id: "z1", name: "Castle", x: 0, y: 0, z: 0, areaId: "Overland", r: 30 }] }), p = w.player(1);
  p.at = { x: 0, y: 0, z: 0, areaId: "Hogwarts" };
  w.tick(1000);
  eq(w.sent(p, "pkmount:zone"), []);
});

test("หน้าแอดมิน: ไม่มีสิทธิ์ = ไม่เห็น/ทำไม่ได้ · สร้าง แก้ ลบ วาร์ป เขต และบันทึกลงไฟล์", async () => {
  const w = makeWorld({ perms: { acc1: ["Portkey_Mounts.mountsZones"] } }), a = w.player(1), b = w.player(2);
  const page = w.apis["sixski-admin"].page;
  assert.strictEqual(page.id, "mounts");
  assert.strictEqual(page.show(b), false);
  assert.strictEqual(page.state(b), null);
  eq(w.admin(b, "zoneAdd", {}), { error: "คุณไม่มีสิทธิ์" });
  a.at = { x: 1234.4, y: 100, z: 50, areaId: "Overland" };
  assert.strictEqual(w.admin(a, "zoneAdd", {}), 'สร้าง "เขตห้ามขี่ 1" รัศมี 30 ม. แล้ว');
  let st = page.state(a);
  assert.strictEqual(st.zones.length, 1);
  assert.strictEqual(st.zones[0].d, 0);
  assert.strictEqual(st.items.length, 5);
  const id = st.zones[0].id;
  assert.strictEqual(w.admin(a, "zoneSet", { id, name: "ห้องโถง", r: 999 }), "บันทึกเขตแล้ว");
  st = page.state(a);
  assert.strictEqual(st.zones[0].name, "ห้องโถง"); assert.strictEqual(st.zones[0].r, 500);
  a.at = { x: 90000, y: 0, z: 0, areaId: "Overland" };
  assert.strictEqual(w.admin(a, "zoneGoto", { id }), null);
  eq([a.at.x, a.at.y, a.at.z], [1234, 100, 50]);
  w.runTimeouts();
  const file = path.join(w.root, "data", "Portkey_Mounts", "zones.json");
  assert.strictEqual(JSON.parse(fs.readFileSync(file, "utf8")).zones[0].name, "ห้องโถง");
  assert.strictEqual(w.admin(a, "zoneDel", { id }), 'ลบ "ห้องโถง" แล้ว');
  w.runTimeouts();
  eq(JSON.parse(fs.readFileSync(file, "utf8")).zones, []);
  eq(w.admin(a, "zoneDel", { id }), { error: "ไม่พบเขต" });
  assert.ok(w.logged.length >= 3);
});

test("/checkmount: แสดงเวอร์ชัน ไอเทม เขต แล้วต่อด้วยสถานะจาก client · client ไม่ตอบ = บอก", async () => {
  const w = makeWorld({ zones: [{ id: "z1", name: "Castle", x: 0, y: 0, z: 0, areaId: "Overland", r: 30 }] }), p = w.player(1);
  w.bagApi.items[1].mount_graphorn = 1;
  w.fire("chatCommand", p, "/checkmount", "checkmount");
  eq(p.chat, [
    "[mounts] Portkey_Mounts v1.6.0 · Bag OK · admin page OK",
    "[mounts] Mount items in bag: mount_graphorn · game mounts given: none",
    "[mounts] Mounts in game inventory: none",
    "[mounts] Broom items from other resources in bag: none",
    "[mounts] Hotkeys: Tab+2 animal = mount_graphorn · Tab+3 broom = none",
    '[mounts] No-ride zones: 1 · you are INSIDE "Castle" (riding blocked)',
  ]);
  eq(w.sent(p, "pkmount:check"), [{}]);
  w.clientHandlers["pkmount:state"](p, JSON.stringify({ broom: false, fly: true, ground: false, canMount: true, wheel: false }));
  assert.strictEqual(p.chat[6], "[mounts] Client: broom no · flying mount yes · ground mount no · can mount here yes · tool wheel OFF");
  w.fire("chatCommand", p, "/checkmount", "checkmount");
  w.runTimeouts();
  assert.strictEqual(p.chat[p.chat.length - 1], "[mounts] Client: no answer (Portkey_Mounts client script not running?)");
});

test("ไม่มีกระเป๋า: เริ่มได้ ไม่พัง + เตือน · /checkmount บอก MISSING", async () => {
  const w = makeWorld({ noBag: true }), p = w.player(1);
  assert.ok(w.warns.some((x) => /Portkey_Bag not found/.test(x)));
  w.fire("chatCommand", p, "/checkmount", "checkmount");
  assert.match(p.chat[0], /Bag MISSING/);
});

test("client ขี่ไม่ขึ้น: บันทึกใน console", async () => {
  const w = makeWorld(), p = w.player(1);
  w.clientHandlers["pkmount:fail"](p, JSON.stringify({ id: "ThestralMount", reason: "mount timeout" }));
  assert.ok(w.warns.some((x) => x.includes("P1: cannot ride ThestralMount (mount timeout)")));
});


// ---------------- v1.1.0 ปุ่มลัด Tab+2 / Tab+3 ----------------
const quickFile = (w) => path.join(w.root, "data", "Portkey_Mounts", "quick.json");
test("Tab: ช่องว่าง = รูปช่องว่างของเกม + ชื่อ ไม่มี...", async () => {
  const w = makeWorld(), p = w.player(1);
  w.clientHandlers["pkmount:slots"](p, "{}");
  const s = w.sent(p, "pkmount:slots")[0];
  eq(s.animal, { has: false, name: "ไม่มีสัตว์ขี่", img: "fw://resources/Portkey_Mounts/ui/img/UI_T_Empty_FlyingMount.webp" });
  eq(s.broom, { has: false, name: "ไม่มีไม้กวาด", img: "fw://resources/Portkey_Mounts/ui/img/UI_T_Empty_Broom.webp" });
});
test("Tab: มีของ = ตัวแรกในกระเป๋า · รูปของเกมตามพาหนะ · รูปในกระเป๋ามาก่อน", async () => {
  const w = makeWorld(), p = w.player(1);
  w.bagApi.items[1].mount_graphorn = 1; w.bagApi.items[1].mount_thestral = 1; w.bagApi.items[1].mount_broom = 1;
  w.apis.Portkey_Bag.items = () => [{ id: "mount_broom", label: "ไม้กวาดของฉัน", image: "img/web/broom.png" }];
  w.clientHandlers["pkmount:slots"](p, "{}");
  const s = w.sent(p, "pkmount:slots")[0];
  eq(s.animal, { has: true, itemId: "mount_thestral", kind: "fly", name: "นกหวีดเทสตรัล", img: "fw://resources/Portkey_Mounts/ui/img/UI_T_Thestral_M_Default.webp" });
  eq(s.broom, { has: true, itemId: "mount_broom", kind: "broom", name: "ไม้กวาดของฉัน", img: "fw://resources/Portkey_Bag/ui/img/web/broom.png" });
});
test("Tab+2: ขี่ตัวที่ใช้ล่าสุด (จำต่อตัวละคร บันทึกลงไฟล์)", async () => {
  const w = makeWorld(), p = w.player(1);
  w.bagApi.items[1].mount_hippogriff = 1; w.bagApi.items[1].mount_graphorn = 1;
  w.clientHandlers["pkmount:quick"](p, JSON.stringify({ slot: "animal" }));
  await w.flush();
  eq(w.sent(p, "pkmount:ride").pop(), { id: "HippogriffMount", kind: "fly", name: "ฮิปโปกริฟฟ์" });
  // ใช้กราฟอร์นจากกระเป๋า -> ครั้งต่อไป Tab+2 = กราฟอร์น
  w.bagApi.menus.pkmounts.run(p, "mount_graphorn");
  await w.flush();
  w.clientHandlers["pkmount:quick"](p, JSON.stringify({ slot: "animal" }));
  await w.flush();
  assert.strictEqual(w.sent(p, "pkmount:ride").pop().id, "GraphornMount");
  w.runTimeouts();
  eq(JSON.parse(fs.readFileSync(quickFile(w), "utf8")).last, { acc1: { animal: "mount_graphorn" } });
});
test("Tab+3: ไม่มีไม้กวาด = แจ้ง ไม่ขี่ · ขอช่องแปลก ๆ = ไม่ทำอะไร", async () => {
  const w = makeWorld(), p = w.player(1);
  w.clientHandlers["pkmount:quick"](p, JSON.stringify({ slot: "broom" }));
  w.clientHandlers["pkmount:quick"](p, JSON.stringify({ slot: "x" }));
  await w.flush();
  eq(w.sent(p, "pkmount:ride"), []);
  eq(w.notes.map((n) => [n.msg, n.ok]), [["ไม่มีไม้กวาดในกระเป๋า", false]]);
});
test("Tab+3: ใช้ key ตัวละครจากกระเป๋า (accountKey) · เขตห้ามขี่ยังห้าม", async () => {
  const w = makeWorld({ zones: [{ id: "z1", name: "Castle", x: 0, y: 0, z: 0, areaId: "Overland", r: 30 }] }), p = w.player(1);
  w.apis.Portkey_Bag.accountKey = () => "char:Harry";
  w.bagApi.items[1].mount_broom = 1;
  w.clientHandlers["pkmount:quick"](p, JSON.stringify({ slot: "broom" }));
  await w.flush();
  eq(w.sent(p, "pkmount:ride"), []);
  assert.match(w.notes[0].msg, /Castle/);
  p.at = { x: 99999, y: 0, z: 0, areaId: "Overland" };
  w.clientHandlers["pkmount:quick"](p, JSON.stringify({ slot: "broom" }));
  await w.flush();
  assert.strictEqual(w.sent(p, "pkmount:ride").pop().id, "BroomHouse");
  w.fire("resourceStop", "Portkey_Mounts");
  eq(JSON.parse(fs.readFileSync(quickFile(w), "utf8")).last, { "char:Harry": { broom: "mount_broom" } });
});
test("ไอเทมที่ใส่ผล ขี่พาหนะ: ใช้ครั้งแรกแล้วขึ้นในช่อง Tab · จำข้ามรีสตาร์ท", async () => {
  const w = makeWorld(), p = w.player(1);
  w.bagApi.items[1].my_nimbus = 1;
  w.bagApi.effects.mount.run(p, { mount: "BroomSilverArrow" }, { itemId: "my_nimbus" });
  await w.flush();
  w.clientHandlers["pkmount:slots"](p, "{}");
  const s = w.sent(p, "pkmount:slots").pop();
  eq([s.broom.itemId, s.broom.img], ["my_nimbus", "fw://resources/Portkey_Mounts/ui/img/UI_T_Item_BroomSilverArrow.webp"]);
  w.fire("resourceStop", "Portkey_Mounts");
  eq(JSON.parse(fs.readFileSync(quickFile(w), "utf8")).known, { my_nimbus: "BroomSilverArrow" });
});
test("รูปของเกมทุกตัวมีไฟล์อยู่จริงใน ui/img", async () => {
  const w = makeWorld(), p = w.player(1);
  const games = w.bagApi.effects.mount.fields[0].options().map(([v]) => v);
  for (const gid of games) {
    w.bagApi.items[1] = { my_x: 1 };
    w.bagApi.effects.mount.run(p, { mount: gid }, { itemId: "my_x" });
    await w.flush();
    w.clientHandlers["pkmount:slots"](p, "{}");
    const s = w.sent(p, "pkmount:slots").pop();
    const v = s.broom.itemId ? s.broom : s.animal;
    const file = path.join(RES_DIR, "ui", v.img.replace("fw://resources/Portkey_Mounts/ui/", ""));
    assert.ok(fs.existsSync(file), `${gid}: ${file}`);
  }
  assert.ok(games.length === 23);
  for (const f of ["UI_T_Empty_FlyingMount", "UI_T_Empty_Broom"]) assert.ok(fs.existsSync(path.join(RES_DIR, "ui", "img", `${f}.webp`)));
});


// ---------------- v1.1.1 พาหนะในคลังของเกม ----------------
test("ไม้กวาดในคลังเกม (จาก resource อื่น) ขึ้นช่อง Tab+3 · รูป/ชื่อของเกม · ขี่ได้ ไม่ยึดคืน", async () => {
  const w = makeWorld(), p = w.player(1, { BroomEmberDash: 1 });
  w.clientHandlers["pkmount:slots"](p, "{}");
  const s = w.sent(p, "pkmount:slots").pop();
  eq(s.broom, { has: true, itemId: "game:BroomEmberDash", kind: "broom", name: "ไม้กวาด Ember Dash", img: "fw://resources/Portkey_Mounts/ui/img/UI_T_Item_BroomEmberDash.webp" });
  assert.strictEqual(s.animal.has, false);
  w.clientHandlers["pkmount:quick"](p, JSON.stringify({ slot: "broom" }));
  await w.flush(); await w.flush();
  eq(w.sent(p, "pkmount:ride").pop(), { id: "BroomEmberDash", kind: "broom", name: "ไม้กวาด Ember Dash" });
  eq(p.invLog, [], "มีในคลังเกมแล้ว ไม่ให้ซ้ำ");
  w.tick(15000); w.runTimeouts();
  eq(p.invLog, [], "ไม่ยึดคืน");
  eq(JSON.parse(fs.readFileSync(quickFile(w), "utf8")).last, { acc1: { broom: "game:BroomEmberDash" } });
});
test("มีทั้งในกระเป๋าและคลังเกม: ตัวในกระเป๋ามาก่อน · ใช้ตัวในคลังเกมล่าสุดแล้วจำ", async () => {
  const w = makeWorld(), p = w.player(1, { BroomEmberDash: 1, HippogriffMount: 1 });
  w.bagApi.items[1].mount_broom = 1;
  w.fire("chatCommand", p, "/checkmount", "checkmount");
  assert.ok(p.chat.includes("[mounts] Mounts in game inventory: HippogriffMount, BroomEmberDash"), p.chat.join("\n"));
  assert.ok(p.chat.includes("[mounts] Hotkeys: Tab+2 animal = game:HippogriffMount · Tab+3 broom = mount_broom"), p.chat.join("\n"));
  w.clientHandlers["pkmount:quick"](p, JSON.stringify({ slot: "broom" }));
  await w.flush();
  assert.strictEqual(w.sent(p, "pkmount:ride").pop().id, "BroomHouse");
});
test("ของที่เราให้จากไอเทมในกระเป๋า ไม่นับซ้ำเป็นของในคลังเกม", async () => {
  const w = makeWorld(), p = w.player(1);
  w.bagApi.items[1].mount_hippogriff = 1;
  w.clientHandlers["pkmount:quick"](p, JSON.stringify({ slot: "animal" }));
  await w.flush();
  assert.strictEqual(p.inv.HippogriffMount, 1);
  w.clientHandlers["pkmount:slots"](p, "{}");
  assert.strictEqual(w.sent(p, "pkmount:slots").pop().animal.itemId, "mount_hippogriff");
  w.fire("chatCommand", p, "/checkmount", "checkmount");
  assert.ok(p.chat.includes("[mounts] Mounts in game inventory: none"), p.chat.join("\n"));
});


// ---------------- v1.2.0 หน้าเลือกพาหนะ ----------------
test("หน้าเลือก: รายการจากกระเป๋า + คลังเกม · บอกตัวที่ใช้อยู่ · /brooms /mounts เปิดแท็บ", async () => {
  const w = makeWorld(), p = w.player(1, { BroomEmberDash: 1, BroomSilverArrow: 1 });
  w.bagApi.items[1].mount_broom = 1; w.bagApi.items[1].mount_graphorn = 1;
  w.clientHandlers["pkmount:pickerOpen"](p, "{}");
  const d = w.sent(p, "pkmount:picker").pop();
  assert.strictEqual(d.open, true);
  eq(d.broom.map((e) => [e.itemId, e.src, e.cur]), [["mount_broom", "bag", true], ["game:BroomEmberDash", "game", false], ["game:BroomSilverArrow", "game", false]]);
  eq(d.animal.map((e) => e.itemId), ["mount_graphorn"]);
  assert.strictEqual(d.broom[1].name, "ไม้กวาด Ember Dash");
  w.fire("chatCommand", p, "/brooms", "brooms"); w.fire("chatCommand", p, "/mounts", "mounts");
  eq(w.sent(p, "pkmount:pickerKey"), [{ tab: "broom" }, { tab: "animal" }]);
});
test("หน้าเลือก: คลิก = ตั้งช่อง Tab ทันที + ขี่ · ของที่ไม่มี = ไม่ทำ · อยู่ในเขตห้ามขี่ = ตั้งช่องได้แต่ไม่ขี่", async () => {
  const w = makeWorld({ zones: [{ id: "z1", name: "Castle", x: 0, y: 0, z: 0, areaId: "Overland", r: 30 }] }), p = w.player(1, { BroomEmberDash: 1 });
  w.bagApi.items[1].mount_broom = 1;
  w.clientHandlers["pkmount:pick"](p, JSON.stringify({ itemId: "game:BroomEmberDash" }));
  await w.flush();
  eq(w.sent(p, "pkmount:ride"), []);
  assert.match(w.notes.pop().msg, /Castle/);
  w.clientHandlers["pkmount:slots"](p, "{}");
  assert.strictEqual(w.sent(p, "pkmount:slots").pop().broom.itemId, "game:BroomEmberDash");
  p.at = { x: 99999, y: 0, z: 0, areaId: "Overland" };
  w.clientHandlers["pkmount:pick"](p, JSON.stringify({ itemId: "mount_broom" }));
  await w.flush();
  assert.strictEqual(w.sent(p, "pkmount:ride").pop().id, "BroomHouse");
  w.clientHandlers["pkmount:pick"](p, JSON.stringify({ itemId: "game:ThestralMount" }));
  w.clientHandlers["pkmount:pick"](p, JSON.stringify({ itemId: "nope" }));
  await w.flush();
  eq(w.notes.slice(-2).map((n) => n.msg), ["ไม่มีพาหนะนี้แล้ว", "ไม่รู้จักพาหนะนี้"]);
});
test("หน้าเลือก: ⭐ โปรด ต่อตัวละคร บันทึกลงไฟล์ · เอาออกได้", async () => {
  const w = makeWorld(), p = w.player(1, { BroomEmberDash: 1 });
  w.clientHandlers["pkmount:fav"](p, JSON.stringify({ itemId: "game:BroomEmberDash", on: true }));
  w.clientHandlers["pkmount:fav"](p, JSON.stringify({ itemId: "mount_graphorn", on: true }));
  w.clientHandlers["pkmount:fav"](p, JSON.stringify({ itemId: "bad", on: true }));
  eq(w.sent(p, "pkmount:picker").pop().fav, ["mount_graphorn", "game:BroomEmberDash"]);
  w.clientHandlers["pkmount:fav"](p, JSON.stringify({ itemId: "mount_graphorn", on: false }));
  w.fire("resourceStop", "Portkey_Mounts");
  eq(JSON.parse(fs.readFileSync(quickFile(w), "utf8")).fav, { acc1: ["game:BroomEmberDash"] });
});

test("v1.3.0 ไอเทมไม้กวาดของระบบอื่น (broom_standard) ขึ้นในหน้าเลือก + ช่อง Tab+3 พร้อมรูปจากกระเป๋า", async () => {
  const w = makeWorld(), p = w.player(1);
  w.bagApi.ext.broom_standard = { label: "มาตรฐาน", image: "img/broom.png", gives: "BroomFlyingClass1" };
  w.bagApi.ext.apple = { label: "แอปเปิล" };
  w.bagApi.ext.broom_none = { label: "หมดแล้ว" };
  w.bagApi.items[1].broom_standard = 1; w.bagApi.items[1].apple = 3;
  w.clientHandlers["pkmount:pickerOpen"](p);
  const d = w.sent(p, "pkmount:picker").pop();
  eq(d.broom.map((e) => [e.itemId, e.src, e.name, e.img]), [["use:broom_standard", "use", "มาตรฐาน", "fw://resources/Portkey_Bag/ui/img/broom.png"]]);
  eq(d.animal, []);
  w.clientHandlers["pkmount:slots"](p);
  assert.strictEqual(w.sent(p, "pkmount:slots").pop().broom.itemId, "use:broom_standard");
});
test("v1.3.0 เลือกไอเทมไม้กวาดของระบบอื่น = ใช้ไอเทม แล้วขึ้นไม้กวาดใหม่ในคลังเกม · จำรุ่นไว้", async () => {
  const w = makeWorld(), p = w.player(1, { BroomEmberDash: 1 });
  w.bagApi.ext.broom_standard = { label: "มาตรฐาน", gives: "BroomFlyingClass1" };
  w.bagApi.items[1].broom_standard = 1;
  w.clientHandlers["pkmount:pick"](p, JSON.stringify({ itemId: "use:broom_standard" }));
  eq(w.bagApi.useLog, ["broom_standard"]);
  eq(w.sent(p, "pkmount:ride"), [], "รอเกมให้ไม้กวาดก่อน");
  w.runTimeouts(); await w.flush();
  eq(w.sent(p, "pkmount:ride"), [{ id: "BroomFlyingClass1", kind: "broom", name: w.sent(p, "pkmount:ride")[0].name, keep: true }]);
  eq(p.invLog, [], "ไม่ให้ / ยึดของในคลังเกมเอง");
  w.fire("resourceStop", "Portkey_Mounts");
  const q = JSON.parse(fs.readFileSync(quickFile(w), "utf8"));
  eq(q.useGame, { broom_standard: "BroomFlyingClass1" });
  eq(q.last, { acc1: { broom: "use:broom_standard" } });
});
test("v1.3.0 ใช้ไอเทมไม่สำเร็จ = ไม่สั่งขี่ · ใช้แล้วไม่มีไม้กวาดในคลังเกม = แจ้ง + log", async () => {
  const w = makeWorld(), p = w.player(1);
  w.bagApi.ext.broom_x = { label: "ไม้กวาดลึกลับ" };   // ไม่ให้ไม้กวาด
  w.bagApi.items[1].broom_x = 1;
  w.clientHandlers["pkmount:quick"](p, JSON.stringify({ slot: "broom" }));
  w.runTimeouts(); await w.flush();
  eq(w.sent(p, "pkmount:ride"), []);
  assert.ok(w.notes.some((n) => /ไม่พบไม้กวาดในคลังเกม/.test(n.msg)), JSON.stringify(w.notes));
  assert.ok(w.warns.some((x) => /used broom_x but no game broom/.test(x)), w.warns.join("\n"));
  const w2 = makeWorld(), p2 = w2.player(1);
  w2.bagApi.ext.broom_y = { label: "y", gives: "BroomHouse" }; w2.bagApi.items[1].broom_y = 1;
  w2.bagApi.use = () => false;
  w2.clientHandlers["pkmount:pick"](p2, JSON.stringify({ itemId: "use:broom_y" }));
  w2.runTimeouts(); await w2.flush();
  eq(w2.sent(p2, "pkmount:ride"), []);
});
test("v1.3.0 กระเป๋าเก่า (ไม่มี use) = ไม่แสดงไอเทมของระบบอื่น · /checkmount บอกให้อัปเดต", async () => {
  const w = makeWorld(), p = w.player(1);
  w.bagApi.ext.broom_standard = { label: "มาตรฐาน" }; w.bagApi.items[1].broom_standard = 1;
  delete w.bagApi.use;
  w.clientHandlers["pkmount:pickerOpen"](p);
  eq(w.sent(p, "pkmount:picker").pop().broom, []);
  w.fire("chatCommand", p, "/checkmount", "checkmount");
  assert.ok(p.chat.some((l) => /Broom items from other resources in bag: none \(Portkey_Bag too old: need 2\.12\.1\+\)/.test(l)), p.chat.join("\n"));
});

test("v1.4.0 หน้าพาหนะ: แท็บตามสิทธิ์ · มีแค่สิทธิ์สนามแข่ง = เห็นแท็บสนามแข่งอย่างเดียว · รูปพาหนะของเกม", async () => {
  const w = makeWorld({ race: true, perms: { acc1: ["Portkey_Mounts.mountsZones", "Portkey_BroomRace.raceManage"], acc2: ["Portkey_BroomRace.raceManage"], acc3: ["Portkey_Mounts.mountsZones"] } });
  const a = w.player(1), b = w.player(2), c = w.player(3), d = w.player(4);
  const pg = w.apis["sixski-admin"].page;
  const sa = J(pg.state(a));
  eq(sa.tabs, ["animal", "broom", "race"]);
  assert.ok(sa.game.some((g) => g.id === "BroomEmberDash" && g.slot === "broom" && /UI_T_Item_BroomEmberDash\.webp$/.test(g.img)));
  assert.ok(sa.game.some((g) => g.id === "HippogriffMount" && g.slot === "animal"));
  eq(sa.items.find((i) => i.id === "mount_broom").slot, "broom");
  const sb = J(pg.state(b));
  eq([sb.tabs, sb.zones, sb.items], [["race"], [], []]);
  assert.strictEqual(pg.show(b), true, "เห็นหน้าพาหนะในเมนูได้");
  eq(J(pg.state(c)).tabs, ["animal", "broom"]);
  assert.strictEqual(pg.state(d), null); assert.strictEqual(pg.show(d), false);
  const w2 = makeWorld({ perms: { acc2: ["Portkey_BroomRace.raceManage"] } }), b2 = w2.player(2);
  assert.strictEqual(w2.apis["sixski-admin"].page.state(b2), null, "ไม่มี Portkey_BroomRace = ไม่มีแท็บสนามแข่ง");
});

test("v1.5.1 เป็นสัตว์จากกบแปลงร่าง: เรียกพาหนะไม่ได้ทุกทาง ไอเทมไม่หาย · เป็นคนแล้วเรียกได้", async () => {
  const w = makeWorld(), p = w.player(1); let form = { id: "Owl" };
  w.apis.Portkey_NPC = { formOf: () => form };
  w.bagApi.items[1] = { mount_broom: 1, race_broom: 1 }; w.bagApi.ext.race_broom = { label: "ไม้แข่ง", gives: "BroomEmberDash" };
  const E = w.bagApi.effects.mount, g = "BroomHouse";
  assert.match(E.check(p, { mount: g }), /เป็นสัตว์อยู่/);
  w.bagApi.menus.pkmounts.run(p, "mount_broom"); w.clientHandlers["pkmount:quick"](p, JSON.stringify({ slot: "broom" })); await w.flush();
  eq([w.sent(p, "pkmount:ride").length, w.bagApi.useLog], [0, []]); assert.match(w.notes.pop().msg, /ขึ้นพาหนะไม่ได้/);
  form = null; assert.strictEqual(E.check(p, { mount: g }), null);
  w.bagApi.menus.pkmounts.run(p, "mount_broom"); await w.flush(); assert.strictEqual(w.sent(p, "pkmount:ride").length, 1);
});

(async () => {
  for (const [name, fn] of queue) {
    try { await fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e.stack.split("\n").slice(0, 4).join("\n    ")}`); }
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
