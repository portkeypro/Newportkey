// เทสจำลองเซิร์ฟ ArcaneMP สำหรับ sixski-pets/server/main.js (v1.4.0 รูปสัตว์ · v1.5.0 เขตเลี้ยงสัตว์ + ให้อาหารจากการ์ด Z)
// รัน: node sixski-pets/test/server.test.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const RES_DIR = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(RES_DIR, "server", "main.js"), "utf8");
const SPECIES = ["Puffskein", "Niffler", "Kneazle", "Mooncalf", "Diricawl", "Fwooper", "Jobberknoll", "Phoenix", "Hippogriff", "Thestral", "Graphorn", "Unicorn", "GiantPurpleToad"];

function makeBag() {
  const catalog = {}, menus = {}, items = {};
  return {
    catalog, menus, items,
    currency: () => "Sickles",
    ensureCategory: () => true,
    registerItem: (id, def) => { catalog[id] = def; return true; },
    registerItemMenu: (id, m) => { menus[id] = m; },
    unregisterItemMenu: (id) => { delete menus[id]; },
    count: (p, id) => items[id] || 0,
    give: (p, id, n = 1) => { items[id] = (items[id] || 0) + n; return { ok: true }; },
    take: (p, id, n = 1) => { if ((items[id] || 0) < n) return false; items[id] -= n; return true; }, canAdd: () => ({ ok: true }), msg: () => {}, closeBag: () => {},
    addMoney: () => ({ ok: true }), money: () => 500,
  };
}

// สร้างเซิร์ฟจำลอง: คัดลอก resource ไปไว้ใน <tmp>/resources/sixski-pets (data อยู่ <tmp>/data)
// v1.12.0 เทสเก่าใช้ไข่ 3 ชนิดแบบเดิม (พัฟสกีน 50 · มูนคาล์ฟ 35 · นิฟเฟลอร์ 15) · newEggs = ใช้ค่าเริ่ม 13 ชนิดตามชั้นปี
const EGG13 = ["Puffskein", "Jobberknoll", "Fwooper", "GiantPurpleToad", "Mooncalf", "Kneazle", "Diricawl", "Niffler", "Graphorn", "Hippogriff", "Unicorn", "Thestral", "Phoenix"];
const OLD3 = { ...Object.fromEntries(EGG13.map((sp) => [sp, 0])), Puffskein: 50, Mooncalf: 35, Niffler: 15 };
function makeWorld(opts = {}) {
  if (!opts.newEggs) { const f = opts.farm || {}; opts = { ...opts, farm: { ...f, comp: { odds: OLD3, ...(f.comp || {}) } } }; }
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pets-"));
  const dir = path.join(root, "resources", "sixski-pets");
  fs.mkdirSync(path.join(dir, "server"), { recursive: true });
  fs.copyFileSync(path.join(RES_DIR, "package.json"), path.join(dir, "package.json"));
  fs.mkdirSync(path.join(dir, "ui", "img"), { recursive: true });
  fs.mkdirSync(path.join(dir, "ui", "book"), { recursive: true });
  for (const f of fs.readdirSync(path.join(RES_DIR, "ui", "book"))) if (!(opts.dropBook || []).includes(f)) fs.copyFileSync(path.join(RES_DIR, "ui", "book", f), path.join(dir, "ui", "book", f));  // v1.9.0
  for (const f of fs.readdirSync(path.join(RES_DIR, "ui", "img"))) if (!(opts.dropImg || []).includes(f)) fs.copyFileSync(path.join(RES_DIR, "ui", "img", f), path.join(dir, "ui", "img", f));
  if (opts.settings) { fs.mkdirSync(path.join(root, "data", "sixski-pets"), { recursive: true }); fs.writeFileSync(path.join(root, "data", "sixski-pets", "settings.json"), JSON.stringify(opts.settings)); }
  if (opts.farm) { fs.mkdirSync(path.join(root, "data", "sixski-pets"), { recursive: true }); fs.writeFileSync(path.join(root, "data", "sixski-pets", "farm.json"), JSON.stringify(opts.farm)); }
  const handlers = {}, clientHandlers = {}, timeouts = [], logs = [], warns = [], intervals = [];
  const bagApi = makeBag();
  const apis = { Portkey_Bag: bagApi };
  if (opts.year !== undefined) apis.Portkey_School = { yearOf: (p) => (typeof opts.year === "function" ? opts.year(p) : opts.year) };  // v1.12.0
  const perms = opts.perms || {};
  if (opts.host) apis["sixski-admin"] = { can: (p, perm) => (perms[p.accountId] || []).includes(perm), registerPerms: () => 1, log: () => {}, sidOf: (p) => p.id,
    registerPage: (def) => { apis["sixski-admin"].page = def; return true; }, unregisterPage: () => true, refreshPage: () => {} };
  // สัตว์จำลอง (Beast API ของ ArcaneMP)
  const clock = { t: 1700000000000 };
  const FakeDate = { now: () => clock.t };
  const beastsMade = [];
  const Beast = { create: (sp, o) => { const b = { sp, spawn: { ...o }, position: { x: o.x, y: o.y, z: o.z }, area: undefined, calls: [], dead: false,
    follow(p, f) { this.calls.push(["follow", p.id]); this.gait = f && f.gait; }, stop(m) { this.calls.push(["stop", m]); }, react(m) { this.calls.push(["react", m]); }, cancelAbility(ch) { this.calls.push(["cancel", ch]); }, kill() {}, destroy() { this.dead = true; } };
    beastsMade.push(b); return b; } };
  const noop = new Proxy(function () {}, { get: () => noop, apply: () => undefined });
  // v1.7.0 โมเดลของในโลก + ไฟ (จำลอง)
  const objs = new Map(), lights = new Map();
  const WorldObject = { create: (key, model, o) => { const ob = { key, model, o, vw: null, setVirtualWorld(a, b) { this.vw = b; } }; objs.set(key, ob); return ob; }, destroy: (key) => { objs.delete(key); } };
  const Light = { create: (key, type, o) => { if (opts.lightError) throw new Error(opts.lightError); lights.set(key, { type, ...o }); }, destroy: (key) => { lights.delete(key); } };
  const MathX = opts.random ? Object.assign(Object.create(Math), { random: opts.random }) : Math;
  const players = [];
  const ctx = {
    require, process, JSON, Math: MathX, Number, String, Object, Array, Date: FakeDate, Map, Set, Error, Promise, RegExp,
    __dirname: path.join(dir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => warns.push(a.join(" ")), error: (...a) => warns.push(a.join(" ")) },
    setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; }, clearInterval: () => {},
    Beast, ...(opts.noWorld ? {} : { WorldObject, Light }),
    ...(opts.audio ? { Audio: { playSoundForPlayer: (p, ev) => { opts.audio.push([p.id, ev]); return opts.audio.refuse && opts.audio.refuse.includes(ev) ? 0 : opts.audio.length; } } } : {}),  // v1.12.0
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; }, clearTimeout: () => {},
    Events: { on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); }, onClient: (n, fn) => { clientHandlers[n] = fn; } },
    Exports: { register: () => {}, get: (res) => apis[res] || null },
    PlayerManager: { getAll: () => players },
    Character: noop,
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "sixski-pets/server/main.js" });
  const fire = (n, ...a) => (handlers[n] || []).forEach((fn) => fn(...a));
  fire("resourceStart", "sixski-pets");
  const player = (id) => {
    const p = { id, accountId: `acc${id}`, nickname: `P${id}`, chat: [], events: [], at: { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" },
      sendChat(m) { this.chat.push(m); }, emit(ev, d) { this.events.push([ev, JSON.parse(d)]); },
      location() { return { ...this.at }; }, perch: null, setPerch(v) { if (v && v.species === "BadPerch") throw new RangeError("bad"); this.perch = v; }, teleport(x, y, z) { this.at = { ...this.at, x, y, z }; } };
    players.push(p); return p;
  };
  const tick = () => intervals.filter((i) => i.ms === 2000).forEach((i) => i.fn());
  const tickFast = (ms) => { clock.t += ms; tick(); };  // tick จำกัด dt ที่ 10 วิ/รอบ
  const tick1s = (ms = 0) => { clock.t += ms; intervals.filter((i) => i.ms === 1000).forEach((i) => i.fn()); };
  const admin = (p, type, data) => (type === "get" ? apis["sixski-admin"].page.state(p) : apis["sixski-admin"].page.act(p, type, data));  // v1.13.0 "get" = ข้อมูลหน้าแอดมิน
  const notes = (p) => p.events.filter(([e]) => e === "pets:notify").map(([, d]) => d);
  const release = (p, sp = "puffskein") => bagApi.menus.sixskipets.run(p, `pet_baby_${sp}`, "release");
  const runTimeouts = () => { const t = timeouts.splice(0); t.forEach((fn) => fn()); return t.length; };  // v1.12.0
  return { root, bagApi, logs, warns, fire, clientHandlers, player, tick, tickFast, tick1s, admin, notes, release, beastsMade, objs, lights, clock, runTimeouts };
}

let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e.stack.split("\n").slice(0, 3).join("\n    ")}`); } }

console.log("sixski-pets server");

test("มีไฟล์รูปครบ ลูก 12 + ตัวโต 12 + อาหาร + น้ำ และเป็น webp 256x256 พื้นใส", () => {
  const files = SPECIES.map((s) => `pet_${s.toLowerCase()}`).concat(SPECIES.map((s) => `pet_adult_${s.toLowerCase()}`), ["pet_food", "pet_water"]);
  assert.strictEqual(files.length, 28);
  for (const n of files) {
    const f = path.join(RES_DIR, "ui", "img", `${n}.webp`);
    assert.ok(fs.existsSync(f), f);
    const b = fs.readFileSync(f);
    assert.strictEqual(b.slice(0, 4).toString(), "RIFF"); assert.strictEqual(b.slice(8, 12).toString(), "WEBP");
    // VP8X header: กว้าง/สูง 24 บิต (ค่า-1) ที่ byte 24..29
    assert.strictEqual(b.slice(12, 16).toString(), "VP8X", "ต้องมี alpha (VP8X)");
    assert.strictEqual(b.readUIntLE(24, 3) + 1, 256); assert.strictEqual(b.readUIntLE(27, 3) + 1, 256);
  }
});

test("ลงทะเบียนไอเท็มลูก + ตัวโต พร้อมรูป", () => {
  const w = makeWorld();
  for (const s of SPECIES) {
    const url = `fw://resources/sixski-pets/ui/img/pet_${s.toLowerCase()}.webp`;
    assert.strictEqual(w.bagApi.catalog[`pet_baby_${s.toLowerCase()}`].image, url, s);
    assert.strictEqual(w.bagApi.catalog[`pet_adult_${s.toLowerCase()}`].image, `fw://resources/sixski-pets/ui/img/pet_adult_${s.toLowerCase()}.webp`, s);
    assert.ok(w.bagApi.catalog[`pet_baby_${s.toLowerCase()}`].icon, "ยังมีอีโมจิสำรอง");
  }
  assert.strictEqual(w.bagApi.catalog.pet_food.image, "fw://resources/sixski-pets/ui/img/pet_food.webp");
  assert.strictEqual(w.bagApi.catalog.pet_water.image, "fw://resources/sixski-pets/ui/img/pet_water.webp");
  assert.ok(w.logs.some((l) => /v1\.13\.1 ready .* pictures 13 · drop pictures 39 .* companions 0 /.test(l)), w.logs.join("\n"));
  assert.deepStrictEqual(w.warns.filter((x) => !/sixski-admin/.test(x)), []);
});

test("ตัวโตไม่มีรูปของตัวเอง = ใช้รูปตัวลูก · /petcheck บอกตัวที่ขาด", () => {
  const w = makeWorld({ dropImg: ["pet_adult_niffler.webp", "pet_water.webp"] }), p = w.player(9);
  assert.strictEqual(w.bagApi.catalog.pet_adult_niffler.image, "fw://resources/sixski-pets/ui/img/pet_niffler.webp");
  assert.strictEqual(w.bagApi.catalog.pet_water.image, "");
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.includes("[pets] Adult pictures: 12/13 - no picture: niffler · Food/water pictures: 1/2 - no picture: water"), p.chat.join("\n"));
});

test("ไม่มีไฟล์รูป = ใช้อีโมจิ (image ว่าง) ไม่พัง", () => {
  const w = makeWorld({ dropImg: ["pet_niffler.webp"] });
  assert.strictEqual(w.bagApi.catalog.pet_baby_niffler.image, "");
  assert.strictEqual(w.bagApi.catalog.pet_baby_niffler.icon, "🦡");
  assert.ok(w.bagApi.catalog.pet_baby_kneazle.image.endsWith("pet_kneazle.webp"));
});

test("หน้าร้าน NPC ขาย และรับซื้อ ส่ง img ไปด้วย", () => {
  const farm = { npcs: [{ id: "s1", kind: "seller", name: "ฟาร์ม", look: "x", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", buys: [] },
    { id: "b1", kind: "buyer", name: "รับซื้อ", look: "x", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", buys: [] }] };
  const w = makeWorld({ farm }), p = w.player(1);
  w.clientHandlers["pets:npc"](p, JSON.stringify({ id: "s1" }));
  let shop = p.events.filter(([e]) => /shop/i.test(e)).pop();
  assert.ok(shop, p.events.map((e) => e[0]).join(","));
  const pets = shop[1].pets; assert.ok(pets.length >= 4);
  for (const x of pets) assert.ok(/^fw:\/\/resources\/sixski-pets\/ui\/img\/pet_[a-z]+\.webp$/.test(x.img), x.img);
  w.clientHandlers["pets:npc"](p, JSON.stringify({ id: "b1" }));
  shop = p.events.filter(([e]) => /shop/i.test(e)).pop();
  assert.deepStrictEqual(shop[1].sell.map((x) => x.sp).sort(), ["Kneazle", "Mooncalf", "Niffler", "Puffskein"], "ร้านรับซื้อโชว์เฉพาะชนิดที่เปิดขาย");
  w.bagApi.give(p, "pet_adult_unicorn", 1);
  w.clientHandlers["pets:npc"](p, JSON.stringify({ id: "b1" }));
  shop = p.events.filter(([e]) => /shop/i.test(e)).pop();
  assert.strictEqual(shop[1].sell.length, 5, "มียูนิคอร์นตัวโตในกระเป๋า (ปิดขาย) = ยังโชว์ให้ขายได้");
  assert.ok(shop[1].sell.every((x) => /\/pet_adult_[a-z]+\.webp$/.test(x.img)), "ร้านรับซื้อใช้รูปตัวโต");
  w.clientHandlers["pets:npc"](p, JSON.stringify({ id: "s1" }));
  shop = p.events.filter(([e]) => /shop/i.test(e)).pop();
  assert.ok(shop[1].food.img.endsWith("/pet_food.webp")); assert.ok(shop[1].water.img.endsWith("/pet_water.webp"));
});

test("/petcheck บอก Pictures: 13/13 (ใครก็พิมพ์ได้)", () => {
  const w = makeWorld(), p = w.player(2);
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.some((m) => m === "[pets] Pictures: 13/13"), p.chat.join("\n"));
  assert.ok(p.chat.includes("[pets] Adult pictures: 13/13 · Food/water pictures: 2/2"), p.chat.join("\n"));
  assert.ok(p.chat.some((m) => /sixski-pets v1\.13\.1 · Bag OK · items OK/.test(m)), p.chat.join("\n"));
  const n = p.events.find(([e]) => e === "pets:notify"); assert.strictEqual(n[1].msg, "Pictures: 13/13");
});

test("/petcheck บอกชื่อตัวที่ไม่มีรูป", () => {
  const w = makeWorld({ dropImg: ["pet_unicorn.webp", "pet_phoenix.webp"] }), p = w.player(3);
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.includes("[pets] Pictures: 11/13 - no picture: phoenix, unicorn"), p.chat.join("\n"));
});

test("/pet ยังต้องมีสิทธิ์เหมือนเดิม", () => {
  const w = makeWorld(), p = w.player(4);
  w.fire("chatCommand", p, "/pet list", "pet");
  const n = p.events.find(([e]) => e === "pets:notify"); assert.strictEqual(n[1].ok, false);
});

// ---------------- v1.5.0 เขตเลี้ยงสัตว์ ----------------
const ADMIN = { acc1: ["sixski-pets.petsFarm", "sixski-pets.petsManage", "sixski-pets.petsSettings"] };
function zoneWorld(settings = { maxDistM: 0 }) {  // เทสเขตแบบเดิม (รอในเขต) = ปิดกฎระยะห่าง v1.7.1
  const w = makeWorld({ host: true, perms: ADMIN, settings });
  const a = w.player(1), u = w.player(2);
  w.clientHandlers["pets:hello"](u, "{}");
  w.bagApi.give(u, "pet_baby_puffskein", 2);
  return { w, a, u };
}

test("ไม่มีเขต = ปล่อยสัตว์ได้ทุกที่ (แบบเดิม)", () => {
  const { w, u } = zoneWorld();
  u.at.x = 999999; w.release(u);
  assert.strictEqual(w.beastsMade.length, 1);
  assert.strictEqual(w.bagApi.items.pet_baby_puffskein, 1);
  u.chat = []; w.fire("chatCommand", u, "/petcheck", "petcheck");
  assert.ok(u.chat.includes("[pets] Zones: none (pets follow anywhere)"), u.chat.join("\n"));
});

test("แอดมินสร้างเขต · ป้ายเขตส่งไปฝั่งผู้เล่น · ไม่มีสิทธิ์สร้างไม่ได้", () => {
  const { w, a, u } = zoneWorld();
  assert.ok(/ไม่มีสิทธิ์/.test(w.admin(u, "zoneAdd", {}).error));
  a.at = { x: 1000, y: 2000, z: 50, yaw: 0, areaId: "Overland" };
  assert.ok(/สร้าง "เขตเลี้ยงสัตว์ 1" รัศมี 20 ม./.test(w.admin(a, "zoneAdd", {})));
  w.admin(a, "zoneAdd", {}); // เขตที่ 2 ซ้อนที่เดียวกัน
  const npcs = u.events.filter(([e]) => e === "pets:npcs").pop()[1];
  assert.strictEqual(npcs.zones.length, 2);
  assert.deepStrictEqual({ kind: npcs.zones[0].kind, name: npcs.zones[0].name, r: npcs.zones[0].r, x: npcs.zones[0].x }, { kind: "zone", name: "เขตเลี้ยงสัตว์ 1", r: 20, x: 1000 });
  assert.ok(npcs.zones[0].id.startsWith("zone_"));
});

test("มีเขต: ปล่อยนอกเขตไม่ได้ (ของไม่หาย) · ในเขตปล่อยได้", () => {
  const { w, a, u } = zoneWorld();
  a.at = { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }; w.admin(a, "zoneAdd", {});
  u.at.x = 5000;   // ห่างกลางเขต 50 ม. (นอกขอบ 30 ม.)
  w.release(u);
  assert.strictEqual(w.beastsMade.length, 0);
  assert.strictEqual(w.bagApi.items.pet_baby_puffskein, 2);
  assert.ok(/ปล่อยได้เฉพาะในเขตเลี้ยงสัตว์ · ใกล้สุด "เขตเลี้ยงสัตว์ 1" อีก 30 ม./.test(w.notes(u).pop().msg));
  u.at.x = 1000; w.release(u);
  assert.strictEqual(w.beastsMade.length, 1);
  assert.strictEqual(w.bagApi.items.pet_baby_puffskein, 1);
});

test("เจ้าของออกนอกเขต = สัตว์รอเดินเล่นในเขต · กลับเข้าเขต = เดินตาม", () => {
  const { w, a, u } = zoneWorld();
  a.at = { x: 0, y: 0, z: 100, yaw: 0, areaId: "Overland" }; w.admin(a, "zoneAdd", {});
  u.at.x = 500; w.release(u);
  const b = w.beastsMade[0];
  assert.deepStrictEqual(b.calls.pop(), ["follow", 2]);
  u.at.x = 2100; w.tick();   // ขอบ 20 ม. + กันสั่น 2 ม. = ยังในเขต
  assert.ok(!b.area);
  u.at.x = 2300; w.tick();
  assert.strictEqual(JSON.stringify(b.area), JSON.stringify({ x: 0, y: 0, z: 100, radius: 2000 }));
  assert.deepStrictEqual(b.calls.pop(), ["stop", "wander"]);
  assert.ok(/ออกนอกเขต "เขตเลี้ยงสัตว์ 1" แล้ว/.test(w.notes(u).pop().msg));
  const st = u.events.filter(([e]) => e === "pets:status").pop()[1];
  assert.strictEqual(st.zone, "เขตเลี้ยงสัตว์ 1"); assert.strictEqual(st.away, true);
  u.chat = []; w.fire("chatCommand", u, "/petcheck", "petcheck");
  assert.ok(u.chat.some((m) => /Zones: 1 · you are outside all zones \(nearest "เขตเลี้ยงสัตว์ 1" 3 m\) · pet zone "เขตเลี้ยงสัตว์ 1" \(pet waiting in zone\)/.test(m)), u.chat.join("\n"));
  const n = w.notes(u).length; w.tick(); assert.strictEqual(w.notes(u).length, n, "ไม่แจ้งซ้ำทุก 2 วิ");
  u.at.x = 300; w.tick();
  assert.strictEqual(b.area, null);
  assert.deepStrictEqual(b.calls.pop(), ["follow", 2]);
  assert.ok(/กลับเข้าเขต/.test(w.notes(u).pop().msg));
});

test("สัตว์หลุดออกนอกเขตตอนเจ้าของอยู่นอกเขต = เรียกกลับมากลางเขต", () => {
  const { w, a, u } = zoneWorld();
  a.at = { x: 0, y: 0, z: 100, yaw: 0, areaId: "Overland" }; w.admin(a, "zoneAdd", {});
  u.at.x = 500; w.release(u);
  w.beastsMade[0].position = { x: 8000, y: 0, z: 100 }; u.at.x = 9000; w.tick();
  assert.strictEqual(w.beastsMade[0].dead, true);
  const nb = w.beastsMade[1]; assert.ok(nb, "เสกตัวใหม่");
  assert.deepStrictEqual([nb.spawn.x, nb.spawn.y], [0, 0]);
  assert.strictEqual(JSON.stringify(nb.area), JSON.stringify({ x: 0, y: 0, z: 100, radius: 2000 }));
});

test("นั่งรอ (stay) ตอนเจ้าของออกนอกเขต = ยังนั่งรอเหมือนเดิม", () => {
  const { w, a, u } = zoneWorld();
  a.at = { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }; w.admin(a, "zoneAdd", {});
  u.at.x = 500; w.release(u);
  w.clientHandlers["pets:card"](u, JSON.stringify({ type: "mode", mode: "stay" }));
  const b = w.beastsMade[0]; u.at.x = 5000; w.tick();
  assert.deepStrictEqual(b.calls.pop(), ["stop", "relax"]);
});

test("เขตอื่น area (ใน/นอกบ้าน) ไม่นับว่าอยู่ในเขต", () => {
  const { w, a, u } = zoneWorld();
  a.at = { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }; w.admin(a, "zoneAdd", {});
  u.at = { x: 0, y: 0, z: 0, yaw: 0, areaId: "Hogwarts" }; w.release(u);
  assert.strictEqual(w.beastsMade.length, 0);
});

test("ลบเขตสุดท้าย = สัตว์กลับมาเดินตามได้ทุกที่ · แก้ชื่อ/รัศมี", () => {
  const { w, a, u } = zoneWorld();
  a.at = { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }; w.admin(a, "zoneAdd", {});
  w.admin(a, "zoneAdd", {});
  u.at.x = 500; w.release(u);
  const b = w.beastsMade[0]; u.at.x = 9000; w.tick(); assert.ok(b.area);
  // ดึง id เขตจาก pets:npcs ล่าสุด
  const zones = () => u.events.filter(([e]) => e === "pets:npcs").pop()[1].zones;
  const zid = zones()[0].id.slice(5);
  assert.strictEqual(w.admin(a, "zoneSet", { id: zid, name: "ทุ่งหญ้า", r: 500 }), "บันทึกเขตแล้ว");
  assert.strictEqual(zones()[0].name, "ทุ่งหญ้า"); assert.strictEqual(zones()[0].r, 300, "รัศมีสูงสุด 300 ม.");
  for (const z of zones()) w.admin(a, "zoneDel", { id: z.id.slice(5) });
  assert.strictEqual(zones().length, 0);
  w.tick();
  assert.strictEqual(b.area, null); assert.deepStrictEqual(b.calls.pop(), ["follow", 2]);
});

test("สัตว์เก่าที่ปล่อยก่อนมีเขต = ผูกกับเขตที่ใกล้ที่สุดเอง", () => {
  const { w, a, u } = zoneWorld();
  u.at.x = 70000; w.release(u);
  a.at = { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }; w.admin(a, "zoneAdd", { });
  a.at = { x: 60000, y: 0, z: 0, yaw: 0, areaId: "Overland" }; w.admin(a, "zoneAdd", { });
  w.tick();
  const st = u.events.filter(([e]) => e === "pets:status").pop()[1];
  assert.strictEqual(st.zone, "เขตเลี้ยงสัตว์ 2"); assert.strictEqual(st.away, true);
});

// ---------------- v1.5.0 ให้อาหาร / น้ำ จากการ์ด Z ----------------
test("การ์ด Z: ให้อาหาร + น้ำ ได้เลย · หักของในกระเป๋า · ครบแล้วเริ่มโต", () => {
  const { w, u } = zoneWorld();
  w.release(u);
  w.bagApi.give(u, "pet_food", 2); w.bagApi.give(u, "pet_water", 1);
  w.tick();
  let st = u.events.filter(([e]) => e === "pets:status").pop()[1];
  assert.deepStrictEqual([st.haveFood, st.haveWater, st.waiting], [2, 1, true]);
  w.clientHandlers["pets:card"](u, JSON.stringify({ type: "feed", kind: "food" }));
  assert.strictEqual(w.bagApi.items.pet_food, 1);
  assert.ok(/ให้อาหารแล้ว · ยังต้องให้น้ำ/.test(w.notes(u).pop().msg));
  w.clientHandlers["pets:card"](u, JSON.stringify({ type: "feed", kind: "food" }));
  assert.strictEqual(w.notes(u).pop().msg, "ให้อาหารรอบนี้แล้ว"); assert.strictEqual(w.bagApi.items.pet_food, 1, "ไม่หักซ้ำ");
  w.clientHandlers["pets:card"](u, JSON.stringify({ type: "feed", kind: "water" }));
  assert.ok(/อิ่มแล้ว! เริ่มโต/.test(w.notes(u).pop().msg));
  st = u.events.filter(([e]) => e === "pets:status").pop()[1];
  assert.strictEqual(st.stage, 1); assert.strictEqual(st.waiting, false);
  assert.ok(st.img.endsWith("/pet_puffskein.webp")); assert.ok(st.foodImg.endsWith("/pet_food.webp")); assert.ok(st.waterImg.endsWith("/pet_water.webp"));
  assert.deepStrictEqual(w.beastsMade[0].calls.filter((c) => c[0] === "react").map((c) => c[1]), ["forage", "groom"]);
});

test("การ์ด Z: ไม่มีอาหารในกระเป๋า = แจ้งให้ไปซื้อ", () => {
  const { w, u } = zoneWorld();
  w.release(u);
  w.clientHandlers["pets:card"](u, JSON.stringify({ type: "feed", kind: "water" }));
  const n = w.notes(u).pop(); assert.strictEqual(n.ok, false); assert.ok(/ไม่มีน้ำสะอาด 💧 ในกระเป๋า/.test(n.msg));
});

test("การ์ด Z: ไม่ได้เลี้ยงสัตว์ กดให้อาหาร = ไม่มีอะไรเกิด", () => {
  const { w, u } = zoneWorld();
  w.bagApi.give(u, "pet_food", 1);
  w.clientHandlers["pets:card"](u, JSON.stringify({ type: "feed", kind: "food" }));
  assert.strictEqual(w.bagApi.items.pet_food, 1);
});

test("โตเต็มวัย = การ์ดสถานะใช้รูปตัวโต", () => {
  const { w, u } = zoneWorld();
  w.release(u); w.bagApi.give(u, "pet_food", 2); w.bagApi.give(u, "pet_water", 2);
  const card = (t) => w.clientHandlers["pets:card"](u, JSON.stringify(t));
  card({ type: "feed", kind: "food" }); card({ type: "feed", kind: "water" });
  // เร่งนาฬิกา (tick นับได้ทีละไม่เกิน 10 วิ)
  for (let i = 0; i < 2000 && !(u.events.filter(([e]) => e === "pets:status").pop()[1].stage >= 2); i++) { w.tickFast(10000); }
  card({ type: "feed", kind: "food" }); card({ type: "feed", kind: "water" });
  for (let i = 0; i < 2000 && !(u.events.filter(([e]) => e === "pets:status").pop()[1].stage >= 4); i++) { w.tickFast(10000); }
  const st = u.events.filter(([e]) => e === "pets:status").pop()[1];
  assert.strictEqual(st.stage, 4); assert.ok(st.img.endsWith("/pet_adult_puffskein.webp"), st.img);
});

// ---------------- v1.7.0 ของดรอป ----------------
const DROP_SP = SPECIES.map((s) => s.toLowerCase());
function dropWorld(opts = {}) {
  const w = makeWorld({ host: true, perms: ADMIN, random: () => 0.1, farm: { npcs: [], drop: { good: 0, rare: 0 } }, ...opts });  // 0.1 = ได้ของ (10 < 60) ที่ 26% · ปิดของดี/หายาก (เทส v1.7)
  const a = w.player(1), u = w.player(2);
  w.clientHandlers["pets:hello"](u, "{}");
  w.bagApi.give(u, "pet_baby_puffskein", 1); w.bagApi.give(u, "pet_food", 2); w.bagApi.give(u, "pet_water", 2);
  w.release(u);
  const card = (t) => w.clientHandlers["pets:card"](u, JSON.stringify(t));
  card({ type: "feed", kind: "food" }); card({ type: "feed", kind: "water" });
  const dropsNow = () => (u.events.filter(([e]) => e === "pets:drops").pop() || [0, []])[1];
  const grow = (until) => { for (let i = 0; i < 500 && !until(); i++) w.tickFast(10000); };
  return { w, a, u, card, dropsNow, grow };
}
const pick = (w, p, id) => w.clientHandlers["pets:pick"](p, JSON.stringify({ id }));

test("มีรูปของดรอปครบ 13 ชิ้น (webp 256x256 พื้นใส) · ลงทะเบียนไอเท็มพร้อมรูป", () => {
  for (const n of DROP_SP) {
    const b = fs.readFileSync(path.join(RES_DIR, "ui", "img", `drop_${n}.webp`));
    assert.strictEqual(b.slice(12, 16).toString(), "VP8X", n); assert.strictEqual(b.readUIntLE(24, 3) + 1, 256); assert.strictEqual(b.readUIntLE(27, 3) + 1, 256);
  }
  const w = makeWorld();
  for (const n of DROP_SP) { const it = w.bagApi.catalog[`pet_drop_${n}`]; assert.ok(it, n); assert.strictEqual(it.image, `fw://resources/sixski-pets/ui/img/drop_${n}.webp`); }
  assert.strictEqual(w.bagApi.catalog.pet_drop_puffskein.label, "ขนพัฟสกีน");
  assert.ok(/10 Sickles/.test(w.bagApi.catalog.pet_drop_puffskein.desc));
});

test("ดรอป: โตถึง % ที่สุ่ม = ของหล่นข้างสัตว์ (โมเดลเกม + ไฟ) · แจ้งเจ้าของ · ป้ายส่งเฉพาะเจ้าของ", () => {
  const { w, a, u, dropsNow, grow } = dropWorld();
  w.tickFast(10000);
  assert.strictEqual(w.objs.size, 0, "ยังไม่ถึง 26%");
  grow(() => w.objs.size > 0);
  assert.strictEqual(w.objs.size, 1);
  const ob = [...w.objs.values()][0];
  assert.strictEqual(ob.model, "/Game/Gameplay/InventoryObjects/BeastByProducts/Meshes/SM_BeastByProduct_PuffskeinFur.SM_BeastByProduct_PuffskeinFur");
  assert.strictEqual(ob.o.collision, false);
  const d = Math.hypot(ob.o.x - w.beastsMade[0].position.x, ob.o.y - w.beastsMade[0].position.y);
  assert.ok(d >= 60 && d <= 120, `ห่างสัตว์ ${d} ซม.`);
  const li = [...w.lights.values()][0]; assert.ok(li, "มีไฟ"); assert.strictEqual(li.color, "#ffffff"); assert.strictEqual(li.z, ob.o.z + 80); assert.strictEqual(li.intensity, 400); assert.strictEqual(li.radius, 400); assert.strictEqual(li.ttl, 185);
  assert.ok(w.notes(u).some((n) => /ทำ ขนพัฟสกีน หล่นไว้! ✨ ไปกด F เก็บภายใน 3 นาที/.test(n.msg)), JSON.stringify(w.notes(u)));
  const ds = dropsNow(); assert.strictEqual(ds.length, 1); assert.strictEqual(ds[0].kind, "drop"); assert.strictEqual(ds[0].name, "ขนพัฟสกีน"); assert.ok(ds[0].img.endsWith("/drop_puffskein.webp"));
  assert.ok(!a.events.some(([e, x]) => e === "pets:drops" && x.length), "คนอื่นไม่เห็นป้าย");
  const st = u.events.filter(([e]) => e === "pets:status").pop()[1]; assert.ok(st.pct >= 26 && st.pct < 50, st.pct);
});

test("ดรอป: อยู่ไกล / คนอื่น เก็บไม่ได้ · เจ้าของเก็บได้ · ไอเท็มเข้ากระเป๋า · โมเดลและไฟหาย", () => {
  const { w, a, u, dropsNow, grow } = dropWorld();
  grow(() => w.objs.size > 0);
  const id = dropsNow()[0].id;
  u.at.x = 5000; pick(w, u, id);
  assert.ok(/อยู่ไกลเกินไป/.test(w.notes(u).pop().msg)); assert.strictEqual(w.objs.size, 1);
  pick(w, a, id); assert.ok(/เป็นของสัตว์คนอื่น/.test(w.notes(a).pop().msg));
  u.at.x = 0; pick(w, u, id);
  assert.strictEqual(w.bagApi.items.pet_drop_puffskein, 1);
  assert.ok(/เก็บ ขนพัฟสกีน แล้ว · ขายได้ที่ NPC รับซื้อ 💰 10/.test(w.notes(u).pop().msg));
  assert.strictEqual(w.objs.size, 0); assert.strictEqual(w.lights.size, 0); assert.deepStrictEqual(dropsNow(), []);
  pick(w, u, id); assert.strictEqual(w.notes(u).pop().msg, "ของหายไปแล้ว"); assert.strictEqual(w.bagApi.items.pet_drop_puffskein, 1, "เก็บซ้ำไม่ได้");
});

test("ดรอป: 1 ครั้งต่อตัวเท่านั้น (โตจนเต็มวัยก็ไม่หล่นเพิ่ม)", () => {
  const { w, u, card, dropsNow, grow } = dropWorld();
  grow(() => w.objs.size > 0); pick(w, u, dropsNow()[0].id);
  const stage = () => u.events.filter(([e]) => e === "pets:status").pop()[1].stage;
  grow(() => stage() >= 2); card({ type: "feed", kind: "food" }); card({ type: "feed", kind: "water" });
  grow(() => stage() >= 4);
  assert.strictEqual(stage(), 4); assert.strictEqual(w.objs.size, 0);
  assert.strictEqual(w.notes(u).filter((n) => /หล่นไว้/.test(n.msg)).length, 1);
});

test("ดรอป: ไม่เก็บภายในเวลา = หายไป + แจ้งเจ้าของ", () => {
  const { w, u, dropsNow, grow } = dropWorld();
  grow(() => w.objs.size > 0);
  w.tick1s(170 * 1000); assert.strictEqual(w.objs.size, 1, "ยังไม่ครบ 3 นาที");
  w.tick1s(20 * 1000);
  assert.strictEqual(w.objs.size, 0); assert.strictEqual(w.lights.size, 0); assert.deepStrictEqual(dropsNow(), []);
  assert.ok(/ขนพัฟสกีน หายไปแล้ว \(ไม่ได้เก็บ\)/.test(w.notes(u).pop().msg));
});

test("ดรอป: สุ่มไม่ได้ = ไม่มีของ · /petcheck บอก", () => {
  const { w, u, grow } = dropWorld({ random: () => 0.9 });
  grow(() => u.events.filter(([e]) => e === "pets:status").pop()[1].stage >= 2);
  assert.strictEqual(w.objs.size, 0);
  u.chat = []; w.fire("chatCommand", u, "/petcheck", "petcheck");
  const line = u.chat.find((l) => l.startsWith("[pets] Drops:"));
  assert.strictEqual(line, "[pets] Drops: chance 60% (good 0% · rare 0%) · 3 min · pictures 39/39 · model OK · light made 0 failed 0 · on ground 0 · your pet: no drop this time");
});

test("ดรอป: เกมไม่มีคำสั่งวางโมเดล/ไฟ = ยังมีป้ายให้เก็บได้ ไม่พัง", () => {
  const { w, u, dropsNow, grow } = dropWorld({ noWorld: true });
  grow(() => dropsNow().length > 0);
  assert.strictEqual(dropsNow().length, 1);
  pick(w, u, dropsNow()[0].id); assert.strictEqual(w.bagApi.items.pet_drop_puffskein, 1);
  u.chat = []; w.fire("chatCommand", u, "/petcheck", "petcheck");
  assert.ok(/model MISSING · light MISSING/.test(u.chat.find((l) => l.startsWith("[pets] Drops:"))));
});

test("ร้านรับซื้อ: หมวดของจากสัตว์ · ขายทีละชิ้น · ขายทั้งหมดรวมของ", () => {
  const farm = { npcs: [{ id: "b1", kind: "buyer", name: "รับซื้อ", look: "x", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", buys: [] }] };
  const w = makeWorld({ farm }), p = w.player(1);
  w.bagApi.give(p, "pet_drop_puffskein", 2); w.bagApi.give(p, "pet_adult_puffskein", 1); w.bagApi.give(p, "pet_drop_phoenix", 1);
  w.clientHandlers["pets:npc"](p, JSON.stringify({ id: "b1" }));
  const shop = p.events.filter(([e]) => e === "pets:shop").pop()[1];
  const pf = shop.drops.find((x) => x.sp === "Puffskein"); assert.deepStrictEqual([pf.th, pf.price, pf.have], ["ขนพัฟสกีน", 10, 2]);
  assert.ok(shop.drops.some((x) => x.sp === "Phoenix" && x.have === 1), "ปิดขายแต่มีของ ยังโชว์");
  assert.ok(!shop.drops.some((x) => x.sp === "Unicorn"), "ปิดขายและไม่มีของ ไม่โชว์");
  const act = (d) => w.clientHandlers["pets:shopAct"](p, JSON.stringify({ id: "b1", ...d }));
  act({ type: "sellDrop", sp: "Puffskein", qty: 1 });
  assert.strictEqual(w.bagApi.items.pet_drop_puffskein, 1);
  assert.strictEqual(p.events.filter(([e]) => e === "pets:shopMsg").pop()[1].msg, "ขายของ 1 ชิ้น ได้ 10 Sickles");
  act({ type: "sellAll" });
  assert.deepStrictEqual([w.bagApi.items.pet_drop_puffskein, w.bagApi.items.pet_adult_puffskein, w.bagApi.items.pet_drop_phoenix], [0, 0, 0]);
  assert.strictEqual(p.events.filter(([e]) => e === "pets:shopMsg").pop()[1].msg, "ขายสัตว์ 1 ตัว + ของ 2 ชิ้น ได้ 220 Sickles");
  act({ type: "sellDrop", sp: "Puffskein", qty: 1 });
  assert.strictEqual(p.events.filter(([e]) => e === "pets:shopMsg").pop()[1].ok, false);
});

test("แอดมิน: ใช้ราคาแนะนำ (โต 10 นาที) · ตั้งค่าดรอป · ราคาของดรอปรายชนิด · ไม่มีสิทธิ์ทำไม่ได้", () => {
  const w = makeWorld({ host: true, perms: ADMIN }); const a = w.player(1), u = w.player(2);
  assert.ok(w.admin(u, "preset", {}).error);
  assert.ok(/ใช้ราคาแนะนำแล้ว/.test(w.admin(a, "preset", {})));
  const sp = (n) => w.bagApi.catalog[`pet_baby_${n}`].desc;
  assert.ok(/โตใน 10 นาที/.test(sp("puffskein")) && /โตใน 10 นาที/.test(sp("phoenix")));
  assert.ok(/85 Sickles/.test(w.bagApi.catalog.pet_adult_puffskein.desc) && /145 Sickles/.test(w.bagApi.catalog.pet_adult_niffler.desc));
  assert.ok(/285 Sickles/.test(w.bagApi.catalog.pet_adult_graphorn.desc) && /615 Sickles/.test(w.bagApi.catalog.pet_adult_unicorn.desc));
  assert.ok(/60 Sickles/.test(w.bagApi.catalog.pet_drop_phoenix.desc) && /35 Sickles/.test(w.bagApi.catalog.pet_drop_thestral.desc));
  assert.strictEqual(w.admin(a, "species", { sp: "Puffskein", dropPrice: 12 }), null);
  assert.ok(/12 Sickles/.test(w.bagApi.catalog.pet_drop_puffskein.desc));
  assert.ok(/บันทึกแล้ว/.test(w.admin(a, "dropCfg", { chance: 100, lifeSec: 5, glow: 80, zCm: -20 })));
  u.chat = []; w.fire("chatCommand", u, "/petcheck", "petcheck");
  assert.ok(u.chat.some((l) => /Drops: chance 100% \(good 25% · rare 5%\) · 0.2 min/.test(l)), u.chat.join("\n"));
  assert.ok(w.admin(u, "dropCfg", { chance: 0 }).error);
});

// ---------------- v1.7.1 ระยะห่าง + ออกเกม ----------------
function distWorld(settings) {
  const w = makeWorld({ host: true, perms: ADMIN, random: () => 0.9, ...(settings ? { settings } : {}) });
  const a = w.player(1), u = w.player(2);
  w.clientHandlers["pets:hello"](u, "{}");
  w.bagApi.give(u, "pet_baby_puffskein", 1); w.bagApi.give(u, "pet_food", 4); w.bagApi.give(u, "pet_water", 4);
  w.release(u);
  const card = (t) => w.clientHandlers["pets:card"](u, JSON.stringify(t));
  card({ type: "feed", kind: "food" }); card({ type: "feed", kind: "water" });
  const raising = () => { u.chat = []; w.fire("chatCommand", u, "/petcheck", "petcheck"); return u.chat; };
  return { w, a, u, card, raising, b: w.beastsMade[0] };
}
const lastStatus = (u) => u.events.filter(([e]) => e === "pets:status").pop()[1];

test("ระยะห่าง: เกิน 75% = เตือนครั้งเดียว · เกินระยะ = ลูกสัตว์ตายหายไป", () => {
  const { w, u, b } = distWorld();
  assert.deepStrictEqual(b.calls.find((c) => c[0] === "follow"), ["follow", 2]);
  u.at.x = b.position.x + 3200; w.tick(); w.tick();
  const warn = w.notes(u).filter((n) => /กลับไปหาลูกพัฟสกีน! ห่างแล้ว 32 ม. เกิน 40 ม. จะหายไปเลย/.test(n.msg));
  assert.strictEqual(warn.length, 1, JSON.stringify(w.notes(u)));
  assert.strictEqual(lastStatus(u).has, true);
  u.at.x = b.position.x + 4100; w.tick();
  assert.strictEqual(lastStatus(u).has, false);
  assert.ok(/ถูกทิ้งไว้ไกลเกินไป ตายแล้ว/.test(w.notes(u).pop().msg));
});

test("ระยะห่าง: ไปคนละ area (เข้าบ้าน) = นับว่าไกลเกิน", () => {
  const { w, u } = distWorld();
  u.at = { ...u.at, areaId: "House1" }; w.tick();
  assert.strictEqual(lastStatus(u).has, false);
});

test("ระยะห่าง: นั่งรอก็ใช้กฎเดียวกัน · ใกล้ ๆ ไม่เป็นไร", () => {
  const { w, u, b, card } = distWorld();
  card({ type: "mode", mode: "stay" });
  u.at.x = b.position.x + 2000; w.tick();
  assert.strictEqual(lastStatus(u).has, true);
  u.at.x = b.position.x + 4500; w.tick();
  assert.strictEqual(lastStatus(u).has, false);
});

test("ระยะห่าง: ตัวโตเต็มวัย = แค่ถูกเก็บ ไม่ตาย แล้วกลับมาข้างตัว", () => {
  const { w, u, card } = distWorld();
  for (let i = 0; i < 500 && lastStatus(u).stage < 2; i++) w.tickFast(10000);
  card({ type: "feed", kind: "food" }); card({ type: "feed", kind: "water" });
  for (let i = 0; i < 500 && lastStatus(u).stage < 4; i++) w.tickFast(10000);
  const adult = w.beastsMade[w.beastsMade.length - 1];
  u.at.x = adult.position.x + 5000; w.tick();
  assert.strictEqual(lastStatus(u).stage, 4, JSON.stringify(w.notes(u).slice(-3))); assert.strictEqual(lastStatus(u).has, true, JSON.stringify(w.notes(u).slice(-3))); assert.strictEqual(lastStatus(u).out, false); assert.ok(adult.dead);
  assert.ok(/ถูกเก็บไว้ จะกลับมาข้างตัวคุณ/.test(w.notes(u).pop().msg));
  const n = w.beastsMade.length; w.tickFast(10000); w.tickFast(10000); w.tickFast(10000); w.tickFast(10000);
  assert.strictEqual(w.beastsMade.length, n + 1, "โผล่ใหม่ข้างเจ้าของ");
  assert.strictEqual(lastStatus(u).out, true);
});

test("ระยะห่าง: มีเขตเลี้ยง = ออกนอกเขตเตือน · เกิน 10 วิ ลูกสัตว์ตาย · กลับทันไม่เป็นไร", () => {
  const w = makeWorld({ host: true, perms: ADMIN, random: () => 0.9 }), a = w.player(1), u = w.player(2);
  a.at = { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }; w.admin(a, "zoneAdd", { r: 10 });
  w.clientHandlers["pets:hello"](u, "{}"); w.bagApi.give(u, "pet_baby_puffskein", 1); w.release(u);
  u.at.y = 1500; w.tickFast(2000);
  assert.ok(/ออกนอกเขต "เขตเลี้ยงสัตว์ 1" แล้ว! กลับเข้าเขตภายใน 10 วิ/.test(w.notes(u).pop().msg));
  w.tickFast(4000); u.at.y = 0; w.tickFast(2000); w.tickFast(9000);
  assert.strictEqual(lastStatus(u).has, true, "กลับทัน");
  u.at.y = 1500; w.tickFast(2000); w.tickFast(6000); w.tickFast(6000);
  assert.strictEqual(lastStatus(u).has, false);
  assert.ok(/ถูกทิ้งไว้นอกเขต ตายแล้ว/.test(w.notes(u).pop().msg));
});

test("ระยะห่าง: แอดมินตั้งได้ · 0 = ปิด (เดินไกลแค่ไหนก็ไม่ตาย) · /petcheck บอก", () => {
  const { w, a, u, b, raising } = distWorld();
  assert.ok(raising().includes("[pets] Distance: max 40 m (warn 30 m) · pet in world · 2 m away"), raising().join("\n"));
  assert.ok(w.admin(u, "settings", { maxDistM: 0 }).error);
  w.admin(a, "settings", { maxDistM: 0 });
  assert.deepStrictEqual(b.calls.filter((c) => c[0] === "follow").length >= 2, true);
  u.at.x = 900000; w.tick();
  assert.strictEqual(lastStatus(u).has, true);
  assert.ok(raising().some((l) => l.startsWith("[pets] Distance: off")));
  w.admin(a, "settings", { maxDistM: 3 });
  assert.ok(raising().some((l) => l.startsWith("[pets] Distance: max 10 m")), "ต่ำสุด 10 ม.");
});

test("ออกเกม = ลบสัตว์ออกจากโลกทันที (ไม่ตาย) · เข้าใหม่ = โผล่ข้างตัว", () => {
  const { w, u, b } = distWorld();
  w.fire("playerDisconnect", u);
  assert.ok(b.dead, "สั่งลบแล้ว");
  w.clientHandlers["pets:hello"](u, "{}");
  assert.strictEqual(lastStatus(u).has, true);
});

test("despawn ลองทุกวิธี: สัตว์ที่ไม่มี destroy ใช้ Beast.destroy / kill แทน", () => {
  const w = makeWorld({ host: true, perms: ADMIN });
  const u = w.player(2); w.clientHandlers["pets:hello"](u, "{}"); w.bagApi.give(u, "pet_baby_puffskein", 1); w.release(u);
  const b = w.beastsMade[0]; delete b.destroy; let killed = 0; b.kill = () => { killed++; };
  w.fire("playerDisconnect", u);
  assert.strictEqual(killed, 1, "ไม่มีคำสั่งลบเลย = kill แทน");
});

// ---------------- v1.7.2 แสงของดรอป ----------------
test("แสง: ส่งสีตามความหายากไปฝั่งผู้เล่น · /petcheck บอกสร้างไฟสำเร็จกี่ดวง", () => {
  const { w, u, dropsNow, grow } = dropWorld();
  grow(() => w.objs.size > 0);
  assert.strictEqual(dropsNow()[0].color, "#ffffff");
  u.chat = []; w.fire("chatCommand", u, "/petcheck", "petcheck");
  assert.ok(u.chat.some((l) => /light made 1 failed 0 · on ground 1/.test(l)), u.chat.join("\n"));
});
test("แสง: เกมสร้างไฟไม่ได้ = /petcheck บอก error · ของยังหล่นและเก็บได้", () => {
  // จำลองเกมที่ Light.create โยน error
  const w2 = makeWorld({ host: true, perms: ADMIN, random: () => 0.1, lightError: "need ttl" });
  const u2 = w2.player(2); w2.clientHandlers["pets:hello"](u2, "{}");
  w2.bagApi.give(u2, "pet_baby_puffskein", 1); w2.bagApi.give(u2, "pet_food", 1); w2.bagApi.give(u2, "pet_water", 1); w2.release(u2);
  w2.clientHandlers["pets:card"](u2, JSON.stringify({ type: "feed", kind: "food" })); w2.clientHandlers["pets:card"](u2, JSON.stringify({ type: "feed", kind: "water" }));
  for (let i = 0; i < 500 && !w2.objs.size; i++) w2.tickFast(10000);
  assert.strictEqual(w2.objs.size, 1); assert.strictEqual(w2.lights.size, 0);
  u2.chat = []; w2.fire("chatCommand", u2, "/petcheck", "petcheck");
  assert.ok(u2.chat.some((l) => /light made 0 failed 1 \(need ttl \/ need ttl\)/.test(l)), u2.chat.join("\n"));
});
test("แสง: ตั้งความสว่าง 0 = ไม่สร้างไฟ (ยังมีวงแสงบนจอ)", () => {
  const { w, a, dropsNow, grow } = dropWorld();
  w.admin(a, "dropCfg", { glow: 0 });
  grow(() => w.objs.size > 0);
  assert.strictEqual(w.lights.size, 0); assert.ok(dropsNow()[0].color);
});

// ---------------- v1.8.0 ของดรอป 3 ระดับ ----------------
const VAR_SP = DROP_SP;
test("ของดี / ของหายาก: มีรูปครบ 26 ชิ้น (webp 256x256 พื้นใส) · ลงทะเบียนไอเท็มครบ 39 พร้อมรูปและราคา", () => {
  for (const n of VAR_SP) for (const suf of ["_good", "_rare"]) {
    const b = fs.readFileSync(path.join(RES_DIR, "ui", "img", `drop_${n}${suf}.webp`));
    assert.strictEqual(b.slice(12, 16).toString(), "VP8X", n + suf); assert.strictEqual(b.readUIntLE(24, 3) + 1, 256);
  }
  const w = makeWorld();
  for (const n of VAR_SP) for (const suf of ["", "_good", "_rare"]) assert.strictEqual(w.bagApi.catalog[`pet_drop_${n}${suf}`].image, `fw://resources/sixski-pets/ui/img/drop_${n}${suf}.webp`, n + suf);
  const g = w.bagApi.catalog.pet_drop_niffler_good, r = w.bagApi.catalog.pet_drop_niffler_rare;
  assert.deepStrictEqual([g.label, r.label, r.icon], ["แหวนทองที่ขุดเจอ", "มงกุฎทองประดับพลอย", "💎"]);
  assert.ok(/ของดี · .* 60 Sickles/.test(g.desc) && /ของหายาก · .* 200 Sickles/.test(r.desc), g.desc + " | " + r.desc);
});
function varWorld(rnd) {
  const w = makeWorld({ host: true, perms: ADMIN, random: () => rnd });
  const u = w.player(2); w.clientHandlers["pets:hello"](u, "{}");
  w.bagApi.give(u, "pet_baby_puffskein", 1); w.bagApi.give(u, "pet_food", 1); w.bagApi.give(u, "pet_water", 1); w.release(u);
  w.clientHandlers["pets:card"](u, JSON.stringify({ type: "feed", kind: "food" })); w.clientHandlers["pets:card"](u, JSON.stringify({ type: "feed", kind: "water" }));
  for (let i = 0; i < 500 && !w.objs.size; i++) w.tickFast(10000);
  const ds = (u.events.filter(([e]) => e === "pets:drops").pop() || [0, []])[1];
  return { w, u, ds };
}
test("สุ่มได้ของดี (25%): ชื่อ/รูป/แสงของดี · แจ้ง 🌟 · เก็บแล้วได้ไอเท็มของดี", () => {
  const { w, u, ds } = varWorld(0.1);  // สุ่มระดับ = 10 → ของดี (5 ≤ 10 < 30)
  assert.strictEqual(ds.length, 1);
  assert.deepStrictEqual([ds[0].name, ds[0].v, ds[0].color], ["ขนพัฟสกีนสีทอง", 1, "#7fd0ff"]);
  assert.ok(ds[0].img.endsWith("/drop_puffskein_good.webp"));
  assert.strictEqual([...w.lights.values()][0].color, "#7fd0ff");
  assert.ok(w.notes(u).some((n) => /^🌟 ของดี! ลูกพัฟสกีนทำ ขนพัฟสกีนสีทอง หล่นไว้!/.test(n.msg)));
  pick(w, u, ds[0].id);
  assert.strictEqual(w.bagApi.items.pet_drop_puffskein_good, 1); assert.ok(!w.bagApi.items.pet_drop_puffskein);
  assert.ok(/เก็บ ขนพัฟสกีนสีทอง แล้ว · ขายได้ที่ NPC รับซื้อ 💰 30/.test(w.notes(u).pop().msg));
});
test("สุ่มได้ของหายาก (5%): แสงทอง · แจ้ง 💎", () => {
  const { w, u, ds } = varWorld(0.02);
  assert.deepStrictEqual([ds[0].name, ds[0].v, ds[0].color], ["ลูกแก้วขนพัฟสกีน", 2, "#ffcf4a"]);
  assert.ok(w.notes(u).some((n) => /^💎 ของหายาก! /.test(n.msg)));
  pick(w, u, ds[0].id); assert.strictEqual(w.bagApi.items.pet_drop_puffskein_rare, 1);
});
test("สุ่มได้ของธรรมดา (70%)", () => {
  const { ds } = varWorld(0.5);
  assert.deepStrictEqual([ds[0].name, ds[0].v], ["ขนพัฟสกีน", 0]);
});
test("ร้านรับซื้อ: ของดี/หายากโชว์เมื่อมี · ขายตามไอเท็ม · ขายทั้งหมดรวมทุกระดับ · ไอเท็มแปลกขายไม่ได้", () => {
  const farm = { npcs: [{ id: "b1", kind: "buyer", name: "รับซื้อ", look: "x", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", buys: [] }] };
  const w = makeWorld({ farm }), p = w.player(1);
  const open = () => { w.clientHandlers["pets:npc"](p, JSON.stringify({ id: "b1" })); return p.events.filter(([e]) => e === "pets:shop").pop()[1]; };
  assert.ok(!open().drops.some((x) => x.v > 0), "ไม่มีของดี/หายาก = ไม่โชว์");
  w.bagApi.give(p, "pet_drop_niffler_good", 2); w.bagApi.give(p, "pet_drop_niffler_rare", 1); w.bagApi.give(p, "pet_drop_niffler", 1);
  const sh = open().drops.filter((x) => x.sp === "Niffler");
  assert.deepStrictEqual(sh.map((x) => [x.item, x.th, x.price, x.have]), [["pet_drop_niffler", "เหรียญเก่าที่ขุดเจอ", 20, 1], ["pet_drop_niffler_good", "แหวนทองที่ขุดเจอ", 60, 2], ["pet_drop_niffler_rare", "มงกุฎทองประดับพลอย", 200, 1]]);
  const act = (d) => w.clientHandlers["pets:shopAct"](p, JSON.stringify({ id: "b1", ...d })); const msg = () => p.events.filter(([e]) => e === "pets:shopMsg").pop()[1];
  act({ type: "sellDrop", item: "pet_drop_niffler_good", qty: 1 });
  assert.deepStrictEqual([w.bagApi.items.pet_drop_niffler_good, msg().msg], [1, "ขายของ 1 ชิ้น ได้ 60 Sickles"]);
  act({ type: "sellDrop", item: "pet_drop_niffler_x", qty: 1 }); assert.strictEqual(msg().ok, false);
  act({ type: "sellAll" });
  assert.deepStrictEqual([w.bagApi.items.pet_drop_niffler, w.bagApi.items.pet_drop_niffler_good, w.bagApi.items.pet_drop_niffler_rare], [0, 0, 0]);
  assert.strictEqual(msg().msg, "ขายของ 3 ชิ้น ได้ 280 Sickles");
});
test("แอดมิน: ตั้งโอกาสของดี/หายาก · รวมเกิน 100% ถูกปรับ · /petcheck บอก", () => {
  const w = makeWorld({ host: true, perms: ADMIN }), a = w.player(1);
  w.admin(a, "dropCfg", { good: 40, rare: 10 });
  a.chat = []; w.fire("chatCommand", a, "/petcheck", "petcheck");
  assert.ok(a.chat.some((l) => /Drops: chance 60% \(good 40% · rare 10%\) · 3 min · pictures 39\/39/.test(l)), a.chat.join("\n"));
  w.admin(a, "dropCfg", { good: 95, rare: 10 });
  a.chat = []; w.fire("chatCommand", a, "/petcheck", "petcheck");
  assert.ok(a.chat.some((l) => /good 90% · rare 10%/.test(l)));
});


// ---------------- v1.9.0 🥚 ไข่ + สัตว์คู่ใจ + สมุด ----------------
const bookOf = (p) => p.events.filter(([e]) => e === "pets:book").pop()[1];
const bookMsg = (p) => p.events.filter(([e]) => e === "pets:bookMsg").pop()[1];
const bact = (w, p, d) => w.clientHandlers["pets:bookAct"](p, JSON.stringify(d));
// v1.9.1 วางไข่ → รอ 30 นาทีตอนออนไลน์ (180 รอบ x 10 วิ) → ฟัก → ตั้งชื่อ
function hatched(w, p, name = "บับเบิ้ล") {
  w.bagApi.give(p, "pet_egg", 1); w.clientHandlers["pets:hello"](p, "{}"); bact(w, p, { type: "start" });
  for (let i = 0; i < 181; i++) w.tickFast(10000);
  bact(w, p, { type: "hatch" }); bact(w, p, { type: "name", name }); return bookOf(p).comp;
}
const hatchEv = (p) => p.events.filter(([e]) => e === "pets:hatch").pop()[1];
const eggEv = (p) => p.events.filter(([e]) => e === "pets:eggReady").pop()[1].on;
test("ไข่ + ยา: ลงทะเบียนไอเท็มพร้อมรูป · เมนูคลิกขวา · ขายในร้าน 🏡 · ปิดขายไข่ได้", () => {
  const farm = { npcs: [{ id: "s1", kind: "shop", name: "ฟาร์ม", look: "x", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", buys: [] }] };
  const w = makeWorld({ farm, host: true, perms: ADMIN }), p = w.player(1);
  assert.strictEqual(w.bagApi.catalog.pet_egg.image, "fw://resources/sixski-pets/ui/img/pet_egg.webp");
  assert.ok(w.bagApi.catalog.pet_medicine && w.bagApi.catalog.pet_medicine.icon === "💊");
  assert.strictEqual(w.bagApi.menus.sixskipets.list(p, "pet_egg").map((x) => x.key).join(), "book");
  w.clientHandlers["pets:npc"](p, JSON.stringify({ id: "s1" }));
  const sh = p.events.filter(([e]) => e === "pets:shop").pop()[1];
  assert.deepStrictEqual([sh.egg.price, sh.med.price], [60, 30]);
  w.clientHandlers["pets:shopAct"](p, JSON.stringify({ id: "s1", type: "buy", what: "egg", qty: 2 }));
  assert.strictEqual(w.bagApi.items.pet_egg, 2);
  w.admin(p, "compCfg", { eggOn: false });
  w.clientHandlers["pets:npc"](p, JSON.stringify({ id: "s1" }));
  assert.strictEqual(p.events.filter(([e]) => e === "pets:shop").pop()[1].egg, null);
  w.clientHandlers["pets:shopAct"](p, JSON.stringify({ id: "s1", type: "buy", what: "egg", qty: 1 }));
  assert.strictEqual(w.bagApi.items.pet_egg, 2, "ปิดขาย = ซื้อไม่ได้");
  // คลิกขวาไข่ = เปิดสมุด
  w.bagApi.menus.sixskipets.run(p, "pet_egg", "book");
  assert.strictEqual(bookOf(p).open, true); assert.strictEqual(bookOf(p).eggs, 2);
});
test("ฟักไข่: ไม่มีไข่ = เตือน · ฟัก 30 นาทีนับเฉพาะตอนออนไลน์ · ครบแล้วไข่มุมจอ · ฟักได้ทีละฟอง · ตั้งชื่อ = สัตว์ออกมาเดินตาม", () => {
  const w = makeWorld({ random: () => 0.6 }), p = w.player(1);
  w.clientHandlers["pets:hello"](p, "{}");
  assert.strictEqual(eggEv(p), false);
  bact(w, p, { type: "start" });
  assert.ok(/ไม่มีไข่สัตว์วิเศษ/.test(bookMsg(p).msg));
  w.bagApi.give(p, "pet_egg", 2);
  bact(w, p, { type: "start" });
  assert.ok(/ฟักอีก 30 นาที/.test(bookMsg(p).msg)); assert.strictEqual(w.bagApi.items.pet_egg, 1);
  assert.strictEqual(JSON.stringify(bookOf(p).hatch), JSON.stringify({ ready: false, left: 30, total: 30, leftS: 1800, totalS: 1800 }), "ยังไม่บอกชนิด");
  bact(w, p, { type: "start" }); assert.ok(/ฟักได้ทีละฟอง/.test(bookMsg(p).msg)); assert.strictEqual(w.bagApi.items.pet_egg, 1);
  bact(w, p, { type: "hatch" }); assert.ok(/ไข่ยังไม่พร้อม/.test(bookMsg(p).msg));
  for (let i = 0; i < 90; i++) w.tickFast(10000);  // 15 นาที
  bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).hatch.left, 15); assert.strictEqual(bookOf(p).hatch.leftS, 900, "v1.13.1 วินาที");
  w.fire("playerDisconnect", p);
  for (let i = 0; i < 200; i++) w.tickFast(10000);  // ออฟไลน์ ไม่นับ
  w.clientHandlers["pets:hello"](p, "{}");
  bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).hatch.left, 15, "ออฟไลน์ = ไม่นับเวลา");
  for (let i = 0; i < 91; i++) w.tickFast(10000);
  assert.ok(w.notes(p).some((n) => /ไข่พร้อมฟักแล้ว/.test(n.msg)));
  assert.strictEqual(eggEv(p), true, "ไข่เรืองแสงมุมจอ");
  assert.strictEqual(bookOf(p).hatch.ready, true);
  w.clientHandlers["pets:hello"](p, "{}"); assert.strictEqual(eggEv(p), true, "เข้าเกมใหม่ยังเห็นไข่มุมจอ");
  bact(w, p, { type: "hatch" });
  assert.strictEqual(JSON.stringify(hatchEv(p)), JSON.stringify({ sp: "Mooncalf" }));
  assert.strictEqual(eggEv(p), false, "กดฟักแล้ว = ไข่มุมจอหาย");
  bact(w, p, { type: "hatch" }); assert.strictEqual(hatchEv(p).sp, "Mooncalf"); assert.strictEqual(w.bagApi.items.pet_egg, 1, "กดซ้ำ = ตัวเดิม ไม่เสียไข่");
  assert.strictEqual(bookOf(p).hatch.sp, "Mooncalf");
  bact(w, p, { type: "name", name: "  " }); assert.strictEqual(bookMsg(p).ok, false);
  bact(w, p, { type: "name", name: "มูมู่<b>" });
  const c = bookOf(p).comp;
  assert.strictEqual(JSON.stringify([c.name, c.sp, c.happy, c.lv, c.mood, c.g, bookOf(p).hatch]), JSON.stringify(["มูมู่b", "Mooncalf", 100, 1, "ok", { feed: 60, play: 60, brush: 60 }, null]));
  assert.strictEqual(w.beastsMade.pop().sp, "MooncalfOffspring");
  bact(w, p, { type: "start" });
  assert.ok(/ฟักอีก 30 นาที/.test(bookMsg(p).msg), "v1.11.0 มีคู่ใจแล้วก็ฟักตัวที่ 2 ได้"); assert.strictEqual(w.bagApi.items.pet_egg, 0);
});
test("แอดมินตั้งเวลาฟักได้ (0 = ฟักทันที) · สุ่มชนิดตามโอกาส 50/35/15 · แอดมินปรับได้", () => {
  for (const [r, sp] of [[0.1, "Puffskein"], [0.6, "Mooncalf"], [0.9, "Niffler"]]) {
    const w = makeWorld({ random: () => r, farm: { comp: { hatchMin: 0 } } }), p = w.player(1); w.bagApi.give(p, "pet_egg", 1);
    bact(w, p, { type: "start" }); bact(w, p, { type: "hatch" });
    assert.strictEqual(hatchEv(p).sp, sp, String(r));
  }
  const w = makeWorld({ random: () => 0.1, host: true, perms: ADMIN }), p = w.player(1);
  w.admin(p, "compCfg", { odds: { Puffskein: 0, Mooncalf: 0, Niffler: 10 }, hatchMin: 5 });
  w.clientHandlers["pets:hello"](p, "{}");
  w.bagApi.give(p, "pet_egg", 1); bact(w, p, { type: "start" });
  assert.ok(/ฟักอีก 5 นาที/.test(bookMsg(p).msg));
  for (let i = 0; i < 31; i++) w.tickFast(10000);
  bact(w, p, { type: "hatch" });
  assert.strictEqual(hatchEv(p).sp, "Niffler");
  w.admin(p, "compCfg", { odds: { Niffler: 0 } }); bact(w, p, { type: "open" });
  assert.strictEqual(bookOf(p).odds.length, 13, "ปิดหมดทุกตัว = กลับเป็นค่าเริ่ม 13 ชนิด (ไม่รู้ชั้นปี = ได้ทุกชนิด)");
  assert.strictEqual(bookOf(p).odds.find((o) => o.sp === "Puffskein").w, 16.7);
  w.admin(p, "compCfg", { bandLo: 90, bandHi: 10 }); bact(w, p, { type: "open" });
  assert.strictEqual(bookOf(p).odds.length, 13);
});
test("ดูแลเป็นหลอด: กดได้ไม่จำกัด · ครั้งละ +20% · เกิน 80% ไม่ได้ความผูกพัน · หลอดลดเองตอนออนไลน์", () => {
  const w = makeWorld({ random: () => 0.1 }), p = w.player(1);
  hatched(w, p);
  bact(w, p, { type: "feed" }); assert.ok(/ไม่มีอาหารสัตว์/.test(bookMsg(p).msg));
  w.bagApi.give(p, "pet_food", 5);
  bact(w, p, { type: "feed" }); assert.ok(/อิ่ม 80% · ความผูกพัน \+13/.test(bookMsg(p).msg), bookMsg(p).msg);  // พัฟสกีน x1.25
  bact(w, p, { type: "feed" }); assert.ok(/อิ่ม 100% · เกินแล้ว ไม่ได้ความผูกพัน · เกิน 80% ไม่ดีนะ/.test(bookMsg(p).msg), bookMsg(p).msg);
  bact(w, p, { type: "play" }); bact(w, p, { type: "brush" });
  for (let i = 0; i < 5; i++) bact(w, p, { type: "play" });
  let c = bookOf(p).comp;
  assert.strictEqual(JSON.stringify([c.xp, c.lv, c.g, w.bagApi.items.pet_food]), JSON.stringify([39, 1, { feed: 100, play: 100, brush: 80 }, 3]));
  for (let i = 0; i < 180; i++) w.tickFast(10000);  // 30 นาที: อิ่ม -30 · สนุก -20 · สะอาด -10
  bact(w, p, { type: "open" }); c = bookOf(p).comp;
  assert.strictEqual(JSON.stringify(c.g), JSON.stringify({ feed: 70, play: 80, brush: 70 }));
  bact(w, p, { type: "feed" }); assert.ok(/ความผูกพันขึ้นเป็น Lv 2/.test(bookMsg(p).msg), bookMsg(p).msg);
  assert.strictEqual(bookOf(p).comp.xp, 52);
});
test("ความสุขตามหลอด: 3 หลอดพอดี = ขึ้น · หลุดช่วง = ลด · เศร้า · ป่วย (ไม่เดินตาม เตือน) · ยารักษา · 0% นาน = ตาย หายถาวร", () => {
  const w = makeWorld({ random: () => 0.6, farm: { comp: { gFeed: 600, gPlay: 600, gBrush: 600, happyDown: 100 / 3, dieMin: 2 } } }), p = w.player(1);
  w.clientHandlers["pets:hello"](p, "{}");
  hatched(w, p, "มูมู่"); const b = w.beastsMade[w.beastsMade.length - 1];
  for (let i = 0; i < 200; i++) w.tickFast(10000);  // หลอดหลุดช่วงหมด · ความสุข ~48%
  assert.ok(w.notes(p).some((n) => /เริ่มเศร้า/.test(n.msg)));
  for (let i = 0; i < 120; i++) w.tickFast(10000);  // < 20%
  bact(w, p, { type: "open" });
  assert.strictEqual(bookOf(p).comp.mood, "sick");
  assert.ok(w.notes(p).some((n) => /ป่วยอยู่/.test(n.msg)));
  assert.ok(b.calls.some((c) => c[0] === "stop" && c[1] === "relax"), "ป่วย = ไม่เดินตาม");
  w.bagApi.give(p, "pet_medicine", 1); bact(w, p, { type: "med" });
  assert.strictEqual(bookOf(p).comp.happy, 30); assert.strictEqual(w.bagApi.items.pet_medicine, 0);
  for (let i = 0; i < 110; i++) w.tickFast(10000);  // 30% -> 0
  bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).comp.mood, "dying");
  for (let i = 0; i < 12; i++) w.tickFast(10000);  // ครบ 2 นาทีที่ 0%
  assert.ok(w.notes(p).some((n) => /ตายแล้ว/.test(n.msg)));
  bact(w, p, { type: "open" });
  assert.strictEqual(bookOf(p).comp, null);
  assert.strictEqual(bookOf(p).hist[0].ev, "died");
  assert.strictEqual(JSON.stringify(bookOf(p).dex), JSON.stringify(["Mooncalf"]));
  // ดูแลดี (3 หลอดอยู่ในช่วงพอดี) = ความสุขขึ้น 10%/ชม.
  const w2 = makeWorld({ random: () => 0.6, farm: { comp: { gFeed: 0, gPlay: 0, gBrush: 600, happyDown: 30 } } }), q = w2.player(1);
  hatched(w2, q);
  for (let i = 0; i < 360 + 12; i++) w2.tickFast(10000);  // สะอาดหลุดช่วง 1 หลอด ~1 ชม. = -30%
  bact(w2, q, { type: "open" }); const h1 = bookOf(q).comp.happy; assert.ok(h1 >= 68 && h1 <= 72, String(h1));
  for (let i = 0; i < 3; i++) bact(w2, q, { type: "brush" });  // 0 → 60 กลับเข้าช่วง
  w2.clientHandlers["pets:bookAct"](q, JSON.stringify({ type: "live" }));
  const lv = q.events.filter(([e]) => e === "pets:bookLive").pop()[1]; assert.strictEqual(lv.comp.g.brush, 60, "live ส่งหลอดล่าสุด");
});
test("ข้อมูลสัตว์คู่ใจผูกกับตัวละคร (ออกแล้วเข้าใหม่ได้ id ใหม่ ยังอยู่)", () => {
  const w = makeWorld({ random: () => 0.1, farm: { comp: { decayPerHour: 100 } } }), p = w.player(1);
  hatched(w, p);
  w.fire("playerDisconnect", p); w.tickFast(10000);
  const q = w.player(77); q.accountId = "acc1";
  w.clientHandlers["pets:hello"](q, "{}");
  bact(w, q, { type: "open" });
  assert.strictEqual(bookOf(q).comp.name, "บับเบิ้ล");
});
test("หาของทุก N นาทีตอนพาออกมา · เก็บค้างได้ 3 · เก็บเข้ากระเป๋า · เก็บเข้าสมุด = ไม่ดรอป", () => {
  const w = makeWorld({ random: () => 0.45, farm: { comp: { dropMin: 1, decayPerHour: 0 } } }), p = w.player(1);
  w.clientHandlers["pets:hello"](p, "{}");
  hatched(w, p);
  for (let i = 0; i < 6; i++) w.tickFast(10000);
  bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).comp.stored.length, 1);
  for (let i = 0; i < 30; i++) w.tickFast(10000);
  bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).comp.stored.length, 3, "ค้างได้แค่ 3");
  bact(w, p, { type: "collect" });
  assert.strictEqual(w.bagApi.items.pet_drop_puffskein, 3); assert.strictEqual(bookOf(p).comp.stored.length, 0);
  bact(w, p, { type: "toggle" }); assert.strictEqual(bookOf(p).comp.out, false);
  for (let i = 0; i < 12; i++) w.tickFast(10000);
  bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).comp.stored.length, 0, "อยู่ในสมุด = ไม่ดรอป");
});
test("นิฟเฟลอร์เจอของหายากบ่อยกว่า 2 เท่า (สุ่ม 8: นิฟเฟลอร์ = หายาก · พัฟสกีน = ของดี)", () => {
  for (const [first, sp, item] of [[0.9, "Niffler", "pet_drop_niffler_rare"], [0.1, "Puffskein", "pet_drop_puffskein_good"]]) {
    const q = [first]; const w = makeWorld({ random: () => (q.length ? q.shift() : 0.08), farm: { comp: { dropMin: 1, decayPerHour: 0 } } }), p = w.player(1);
    w.clientHandlers["pets:hello"](p, "{}");
    hatched(w, p, "x"); assert.strictEqual(bookOf(p).comp.sp, sp);
    for (let i = 0; i < 6; i++) w.tickFast(10000);
    bact(w, p, { type: "collect" }); assert.strictEqual(w.bagApi.items[item], 1, sp);
  }
});
test("ปล่อยคืนป่า: ต้องยืนยันชื่อ · ไม่ได้เงินคืน · ฟักใหม่ได้", () => {
  const w = makeWorld({ random: () => 0.1 }), p = w.player(1);
  hatched(w, p);
  bact(w, p, { type: "release", confirm: "ผิด" }); assert.ok(bookOf(p).comp);
  bact(w, p, { type: "release", confirm: "บับเบิ้ล" });
  assert.strictEqual(bookOf(p).comp, null); assert.strictEqual(bookOf(p).hist[0].ev, "released");
  hatched(w, p, "บับเบิ้ล 2"); assert.strictEqual(bookOf(p).comp.name, "บับเบิ้ล 2");
});
test("/petbook เปิดสมุด · /petcheck บอกสัตว์คู่ใจ ไข่ โอกาส รูปสมุด · ปุ่มสมุดตั้งได้ ห้ามซ้ำปุ่มการ์ด", () => {
  const w = makeWorld({ random: () => 0.1, host: true, perms: { acc1: ["sixski-pets.petsSettings", "sixski-pets.petsManage"] } }), p = w.player(1);
  w.fire("chatCommand", p, "/petbook", "petbook"); assert.strictEqual(bookOf(p).open, true);
  w.clientHandlers["pets:card"](p, JSON.stringify({ type: "book" })); assert.strictEqual(bookOf(p).open, true);
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.some((l) => l === "[pets] Companion: no companion · companions 0/3 · last move - · eggs 0 · year ? · egg pool puffskein 50/mooncalf 35/niffler 15 · game sounds start -/ready -/crack -/born - · last sound - · book pictures 19/19 · book key none (/petbook) · hatch 30 min · band 40-80"), p.chat.join("\n"));
  hatched(w, p); p.chat = [];
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.some((l) => /Companion: บับเบิ้ล \(puffskein\) happy 100% ok · gauges feed 60\/play 60\/brush 60 · bond Lv1 · out/.test(l)), p.chat.join("\n"));
  assert.strictEqual(w.admin(p, "settings", { bookKey: "z" }).error, "ซ้ำกับปุ่มการ์ดสัตว์");
  assert.strictEqual(w.admin(p, "settings", { bookKey: "k" }), "บันทึกแล้ว");
  assert.deepStrictEqual(p.events.filter(([e]) => e === "pets:config").pop()[1], { cardKey: "z", bookKey: "k" });
  w.admin(p, "settings", { bookKey: "" });
  assert.strictEqual(p.events.filter(([e]) => e === "pets:config").pop()[1].bookKey, "");
  // แอดมินเห็นและลบสัตว์คู่ใจได้
  const st = w.admin(p, "compKill", { sid: 1 });
  assert.strictEqual(st, "ลบสัตว์คู่ใจของ P1 แล้ว"); bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).comp, null);
});
test("v1.10.0 เลี้ยงได้ 3 ตัว: ฟักตัวใหม่ = ตัวเดิมเข้าสมุด · ครบ 3 ฟักไม่ได้ · ตัวในสมุดหลอดหยุด · เลือกพาออกมา · ปล่อยในสมุด / ตัวที่เลือก", () => {
  const seq = [0.1, 0.6, 0.9]; const w = makeWorld({ random: () => (seq.length ? seq.shift() : 0.5), host: true, perms: ADMIN }), p = w.player(1);
  hatched(w, p, "พัฟ"); hatched(w, p, "มูน"); hatched(w, p, "นิฟ");
  let bk = bookOf(p);
  assert.strictEqual(JSON.stringify([bk.comp.name, bk.box.map((x) => x.name), bk.full, bk.maxComp]), JSON.stringify(["นิฟ", ["พัฟ", "มูน"], true, 3]));
  assert.strictEqual(bk.box[0].out, false);
  w.bagApi.give(p, "pet_egg", 1); bact(w, p, { type: "start" });
  assert.ok(/ครบ 3 ตัวแล้ว/.test(bookMsg(p).msg)); assert.strictEqual(w.bagApi.items.pet_egg, 1, "ครบแล้ว = ไม่เสียไข่");
  const before = JSON.stringify(bk.box[0].g);
  for (let i = 0; i < 60; i++) w.tickFast(10000);  // 10 นาที
  bact(w, p, { type: "open" }); bk = bookOf(p);
  assert.strictEqual(JSON.stringify(bk.box[0].g), before, "อยู่ในสมุด = หลอดหยุด");
  assert.ok(bk.comp.g.feed < 60, "ตัวที่พาออกมา = หลอดลด");
  const spawned = w.beastsMade.length;
  bact(w, p, { type: "pick", i: 1 }); bk = bookOf(p);
  assert.ok(/มูน ออกมาเดินตามคุณแล้ว · นิฟ กลับเข้าสมุด/.test(bookMsg(p).msg), bookMsg(p).msg);
  assert.strictEqual(JSON.stringify([bk.comp.name, bk.comp.out, bk.box.map((x) => x.name)]), JSON.stringify(["มูน", true, ["พัฟ", "นิฟ"]]));
  assert.strictEqual(w.beastsMade.length, spawned + 1); assert.strictEqual(w.beastsMade[spawned - 1].dead, true, "ตัวเดิมหายจากโลก");
  bact(w, p, { type: "pick", i: 9 }); assert.strictEqual(bookMsg(p).ok, false);
  // ปล่อยตัวในสมุด
  bact(w, p, { type: "release", i: 0, confirm: "ผิด" }); assert.strictEqual(bookOf(p).box.length, 2);
  bact(w, p, { type: "release", i: 0, confirm: "พัฟ" }); bk = bookOf(p);
  assert.strictEqual(JSON.stringify([bk.comp.name, bk.box.map((x) => x.name), bk.full]), JSON.stringify(["มูน", ["นิฟ"], false]));
  // ปล่อยตัวที่เลือก = ตัวในสมุดขึ้นมาแทน (ยังอยู่ในสมุด)
  bact(w, p, { type: "release", confirm: "มูน" }); bk = bookOf(p);
  assert.strictEqual(JSON.stringify([bk.comp.name, bk.comp.out, bk.box.length]), JSON.stringify(["นิฟ", false, 0]));
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.some((l) => /companions 1\/3/.test(l)), p.chat.join("\n"));
  w.admin(p, "compCfg", { maxComp: 1 }); bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).full, true, "แอดมินตั้งจำนวนได้");
});
test("v1.10.0 เล่นด้วย = ท่าลอยตัว แล้วตื่นตัว (ไม่ใช้ท่า play ที่เกมไม่มี) · /petcheck บอกท่าล่าสุด", () => {
  const w = makeWorld({ random: () => 0.1 }), p = w.player(1);
  hatched(w, p); const b = w.beastsMade[w.beastsMade.length - 1];
  bact(w, p, { type: "play" });
  assert.ok(b.calls.some((c) => c[0] === "react" && c[1] === "levitate")); assert.ok(!b.calls.some((c) => c[1] === "play"));
  w.bagApi.give(p, "pet_food", 1); bact(w, p, { type: "feed" }); bact(w, p, { type: "brush" });
  assert.ok(b.calls.some((c) => c[1] === "forage") && b.calls.some((c) => c[1] === "groom"));
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.some((l) => /last move groom ok/.test(l)), p.chat.join("\n"));
});
test("ปิด resource / ออกเกม = สัตว์คู่ใจหายจากโลก", () => {
  const w = makeWorld({ random: () => 0.1 }), p = w.player(1);
  w.clientHandlers["pets:hello"](p, "{}");
  hatched(w, p); const b = w.beastsMade[w.beastsMade.length - 1];
  w.fire("playerDisconnect", p); assert.strictEqual(b.dead, true);
});
// ---------------- v1.12.0 ไข่ตามชั้นปี · เสียงของเกม · ท่ากลับมาเดินตาม ----------------
test("v1.12.0 ไข่สุ่มตามชั้นปี: ปี 1 ได้แค่พัฟสกีน + จ็อบเบอร์นอลล์ · ปี 7 ได้ 13 ชนิด · ไม่รู้ปี = ทุกชนิด · ปิดแบ่งปี = ทุกชนิด", () => {
  const pool = (w, p) => { bact(w, p, { type: "open" }); return bookOf(p).odds.map((o) => o.sp); };
  let w = makeWorld({ newEggs: true, year: 1 }), p = w.player(1); w.clientHandlers["pets:hello"](p, "{}");
  assert.deepStrictEqual(pool(w, p), ["Puffskein", "Jobberknoll"]);
  assert.strictEqual(bookOf(p).year, 1); assert.strictEqual(bookOf(p).species.length, 13);
  assert.strictEqual(JSON.stringify(bookOf(p).odds.map((o) => o.w)), "[50,50]", "โอกาสคิดเป็น % ของที่สุ่มได้");
  w = makeWorld({ newEggs: true, year: 3 }); p = w.player(1); w.clientHandlers["pets:hello"](p, "{}");
  assert.deepStrictEqual(pool(w, p), ["Puffskein", "Jobberknoll", "Fwooper", "GiantPurpleToad", "Mooncalf", "Kneazle"]);
  w = makeWorld({ newEggs: true, year: 7 }); p = w.player(1); w.clientHandlers["pets:hello"](p, "{}"); assert.strictEqual(pool(w, p).length, 13);
  w = makeWorld({ newEggs: true, year: 8 }); p = w.player(1); w.clientHandlers["pets:hello"](p, "{}"); assert.strictEqual(pool(w, p).length, 13, "จบการศึกษา = ปี 7");
  w = makeWorld({ newEggs: true }); p = w.player(1); w.clientHandlers["pets:hello"](p, "{}"); assert.strictEqual(pool(w, p).length, 13, "ไม่มีระบบโรงเรียน = ทุกชนิด");
  w = makeWorld({ newEggs: true, year: 1, host: true, perms: ADMIN }); p = w.player(1); w.clientHandlers["pets:hello"](p, "{}");
  w.admin(p, "compCfg", { byYear: false }); assert.strictEqual(pool(w, p).length, 13, "แอดมินปิดแบ่งตามปี");
  w.admin(p, "compCfg", { byYear: true, years: { Phoenix: 1, Jobberknoll: 9 } });
  assert.deepStrictEqual(pool(w, p), ["Puffskein", "Phoenix"], "แอดมินย้ายฟีนิกซ์มาปี 1 · ปี 9 = ปัดเป็น 7");
  w.admin(p, "compCfg", { odds: { Puffskein: 0 } }); assert.deepStrictEqual(pool(w, p), ["Phoenix"]);
  w.admin(p, "compCfg", { years: { Phoenix: 5 } }); assert.deepStrictEqual(pool(w, p), ["Puffskein"], "ไม่มีตัวไหนออกได้ = พัฟสกีนสำรอง");
});
test("v1.12.0 ฟักไข่ปี 1 ได้แค่ 2 ชนิด (สุ่ม 0.1 = พัฟสกีน · 0.9 = จ็อบเบอร์นอลล์) · ข้อมูลเก่า 50/35/15 = เปลี่ยนเป็นค่าใหม่", () => {
  for (const [r, sp] of [[0.1, "Puffskein"], [0.9, "Jobberknoll"]]) {
    const w = makeWorld({ newEggs: true, year: 1, random: () => r, farm: { comp: { hatchMin: 0 } } }), p = w.player(1); w.bagApi.give(p, "pet_egg", 1);
    bact(w, p, { type: "start" }); bact(w, p, { type: "hatch" }); assert.strictEqual(hatchEv(p).sp, sp, String(r));
  }
  const w = makeWorld({ newEggs: true, year: 1, farm: { comp: { odds: { Puffskein: 50, Mooncalf: 35, Niffler: 15 } } } }), p = w.player(1);
  w.clientHandlers["pets:hello"](p, "{}"); bact(w, p, { type: "open" });
  assert.deepStrictEqual(bookOf(p).odds.map((o) => o.sp), ["Puffskein", "Jobberknoll"]);
  const w2 = makeWorld({ newEggs: true, year: 7, farm: { comp: { odds: { Puffskein: 10, Niffler: 0 } } } }), p2 = w2.player(1);
  w2.clientHandlers["pets:hello"](p2, "{}"); bact(w2, p2, { type: "open" });
  assert.strictEqual(bookOf(p2).odds.some((o) => o.sp === "Niffler"), false, "ค่าที่แอดมินตั้งเองยังอยู่");
  assert.strictEqual(bookOf(p2).odds.length, 12);
});
test("v1.12.0 สมุดได้ข้อมูล 13 ชนิด: ชื่อไทย · ชั้นปี · ความหายาก · ของที่หาได้ · รูปสมุดครบ", () => {
  const w = makeWorld({ newEggs: true, year: 2 }), p = w.player(1); w.clientHandlers["pets:hello"](p, "{}"); bact(w, p, { type: "open" });
  const sp = bookOf(p).species;
  assert.deepStrictEqual(sp.map((x) => x.year), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7]);
  assert.deepStrictEqual(sp.map((x) => x.rareTh).filter((v, i, a) => a.indexOf(v) === i), ["ธรรมดา", "หายาก", "หายากมาก", "ตำนาน"]);
  assert.ok(sp.every((x) => x.th && x.role), "ทุกชนิดมีชื่อไทยและบทบาท");
  assert.strictEqual(bookOf(p).hatchMin, 30); assert.deepStrictEqual(bookOf(p).gameSnd, { start: false, ready: false, crack: false, born: false });
  for (const f of ["book_closed.webp", "cover_fur.webp", "egg_nest.webp", ...sp.map((x) => `sk_${x.sp.toLowerCase()}.webp`)]) assert.ok(fs.existsSync(path.join(RES_DIR, "ui", "book", f)), f);
  const w2 = makeWorld({ dropBook: ["sk_phoenix.webp"] }), p2 = w2.player(1); w2.fire("chatCommand", p2, "/petcheck", "petcheck");
  assert.ok(p2.chat.some((l) => /book pictures 18\/19 \(missing: sk_phoenix\.webp\)/.test(l)), p2.chat.join("\n"));
});
test("v1.12.0 เสียงของเกมตอนฟัก: แอดมินใส่ชื่อ 4 จังหวะ · เล่นให้เจ้าของคนเดียว · ช่องว่าง = ไม่เล่น · /petsound ลองฟัง (ต้องมีสิทธิ์)", () => {
  const audio = []; audio.refuse = ["bad_sound"];
  const w = makeWorld({ audio, host: true, perms: ADMIN, farm: { comp: { hatchMin: 1 } } }), p = w.player(1), q = w.player(2);
  w.admin(p, "compCfg", { snd: { start: "ui_loot_pickup", crack: "accio_cast!!<x>", born: "" } });
  w.clientHandlers["pets:hello"](p, "{}"); bact(w, p, { type: "open" });
  assert.deepStrictEqual(bookOf(p).gameSnd, { start: true, ready: false, crack: true, born: false });
  w.bagApi.give(p, "pet_egg", 1); bact(w, p, { type: "start" });
  assert.deepStrictEqual(audio.slice(), [[1, "ui_loot_pickup"]]);
  for (let i = 0; i < 7; i++) w.tickFast(10000);
  assert.strictEqual(audio.length, 1, "ready ว่าง = ไม่เล่นเสียงเกม");
  bact(w, p, { type: "hatch" }); assert.strictEqual(audio.length, 1, "เปลือกกระเทาะตอนวงล้อหยุด ไม่ใช่ตอนกด");
  w.runTimeouts(); assert.deepStrictEqual(audio[1], [1, "accio_castx"], "ชื่อเสียงตัดตัวแปลกออก"); assert.strictEqual(audio.length, 2, "born ว่าง");
  w.fire("chatCommand", q, "/petsound ui_loot_pickup", "petsound"); assert.strictEqual(audio.length, 2, "ไม่มีสิทธิ์ = ไม่เล่น");
  w.fire("chatCommand", p, "/petsound bad_sound", "petsound");
  assert.ok(p.chat.some((l) => /\[pets\] sound bad_sound id=0 · เกมไม่เล่นเสียงนี้/.test(l)), p.chat.join("\n"));
  w.fire("chatCommand", p, "/petsound", "petsound"); assert.ok(p.chat.some((l) => /\/petsound <ชื่อเสียงของเกม>/.test(l)));
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.some((l) => /game sounds start ui_loot_pickup\/ready -\/crack accio_castx\/born - · last sound bad_sound id=0/.test(l)), p.chat.join("\n"));
  const w2 = makeWorld({ farm: { comp: { snd: { start: "ui_loot_pickup" }, hatchMin: 0 } } }), p2 = w2.player(1); w2.bagApi.give(p2, "pet_egg", 1);
  bact(w2, p2, { type: "start" }); w2.fire("chatCommand", p2, "/petcheck", "petcheck");
  assert.ok(p2.chat.some((l) => /last sound ui_loot_pickup no Audio/.test(l)), "เซิร์ฟไม่มี Audio = ไม่พัง");
});
test("v1.13.0 ให้อาหาร = ยกเลิกท่าแล้วเดินตาม · เล่นด้วย = ท่าเดียว แล้วเรียกตัวเดิมใหม่ตรงจุดเดิม · เก็บเข้าสมุดก่อน = ไม่สั่งเดินตาม", () => {
  const w = makeWorld({ random: () => 0.1 }), p = w.player(1);
  hatched(w, p); w.bagApi.give(p, "pet_food", 2); w.runTimeouts();
  const b = w.beastsMade[w.beastsMade.length - 1]; b.calls.length = 0;
  bact(w, p, { type: "feed" }); w.runTimeouts();
  const i = b.calls.findIndex((c) => c[0] === "cancel" && c[1] === "FullBody");
  assert.ok(i >= 0 && b.calls.slice(i).some((c) => c[0] === "stop") && b.calls.slice(i).some((c) => c[0] === "follow"), JSON.stringify(b.calls));
  const n0 = w.beastsMade.length; b.calls.length = 0; b.position = { x: 333, y: 44, z: 5 };
  bact(w, p, { type: "play" });
  assert.deepStrictEqual(b.calls.filter((c) => c[0] === "react"), [["react", "levitate"]], "เล่นด้วย = ท่าเดียว ไม่ซ้อน");
  w.runTimeouts();
  assert.strictEqual(b.dead, true, "ตัวที่ค้างท่าถูกลบ");
  const nb = w.beastsMade[n0]; assert.ok(nb && !nb.dead, "เรียกตัวใหม่");
  assert.deepStrictEqual([nb.spawn.x, nb.spawn.y, nb.spawn.z], [333, 44, p.at.z], "ตรงจุดเดิม · ความสูงของเจ้าของ (ไม่ลอยกลางอากาศ)");
  assert.ok(nb.calls.some((c) => c[0] === "follow"));
  assert.strictEqual(bookOf(p).comp.out, true);
  nb.calls.length = 0; bact(w, p, { type: "feed" }); bact(w, p, { type: "toggle" }); w.runTimeouts();
  assert.strictEqual(nb.calls.some((c) => c[0] === "follow"), false, "เก็บเข้าสมุดแล้ว ไม่ต้องเดินตาม");
  assert.strictEqual(w.beastsMade.length, n0 + 1, "เก็บแล้วไม่เรียกใหม่");
});
// ---------------- v1.13.0 ออกเกม · วาร์ป · เดินห่าง · ท่าเดิน · เกาะบ่า ----------------
test("v1.13.0 ออกเกม (playerDisconnected ตามคู่มือ) = สัตว์คู่ใจหายจากโลก แต่ยังอยู่ในสมุด · ชื่อเก่าก็ยังได้ · ซ้ำไม่พัง", () => {
  for (const ev of ["playerDisconnected", "playerDisconnect"]) {
    const w = makeWorld({ random: () => 0.1 }), p = w.player(1); hatched(w, p);
    const b = w.beastsMade[w.beastsMade.length - 1]; assert.ok(b && !b.dead);
    w.fire(ev, p); w.fire("playerDisconnected", p); w.fire("playerDisconnect", p);
    assert.strictEqual(b.dead, true, ev);
    const p2 = w.player(7); p2.accountId = p.accountId; w.clientHandlers["pets:hello"](p2); w.tick();
    const nb = w.beastsMade[w.beastsMade.length - 1]; assert.ok(nb !== b && !nb.dead, `${ev}: เข้าเกมใหม่ได้ตัวเดิมคืน`);
    bact(w, p2, { type: "open" }); assert.strictEqual(bookOf(p2).comp.name, "บับเบิ้ล", "ข้อมูลยังอยู่ในสมุด");
  }
});
test("v1.13.0 วาร์ป / เปลี่ยนพื้นที่ / เดินทางข้ามแผนที่ = เก็บเข้าสมุดทันที พร้อมแชทบอก · เปลี่ยนแค่ region = ไม่เก็บ", () => {
  const w = makeWorld({ random: () => 0.1 }), p = w.player(1); hatched(w, p);
  const b = w.beastsMade[w.beastsMade.length - 1];
  w.fire("playerLocationChanged", p, { areaId: "Overland", region: "B" }, { areaId: "Overland", region: "A" });
  assert.strictEqual(b.dead, false); assert.strictEqual(bookOf(p).comp.out, true);
  w.fire("playerLocationChanged", p, { areaId: "Hogwarts" }, { areaId: "Overland" });
  assert.strictEqual(b.dead, true); assert.strictEqual(bookOf(p).comp.out, false);
  assert.ok(w.notes(p).some((n) => /เก็บ .* เข้าสมุดแล้ว เพราะวาร์ปไปที่อื่น/.test(n.msg)), JSON.stringify(w.notes(p)));
  const n0 = w.beastsMade.length; w.clock.t += 60000; w.tick(); assert.strictEqual(w.beastsMade.length, n0, "ไม่โผล่เอง");
  bact(w, p, { type: "toggle" }); const nb = w.beastsMade[w.beastsMade.length - 1]; assert.ok(nb && !nb.dead, "พาออกมาเองได้");
  w.fire("playerLocationChanged", p, null, { areaId: "Hogwarts" });
  assert.strictEqual(nb.dead, true, "ระหว่างเดินทางข้ามแผนที่ (null) = เก็บ");
});
test("v1.13.0 เดินห่างเกินระยะ (เริ่ม 10 ม. · แอดมินตั้งได้) = เก็บเข้าสมุดทันที · ไม่หายถาวร · 3 วิแรกหลังเรียกยังไม่เช็ก", () => {
  const w = makeWorld({ random: () => 0.1, host: true, perms: ADMIN }), a = w.player(1), p = w.player(2); w.bagApi.give(p, "pet_egg", 1);
  hatched(w, p);
  const b = w.beastsMade[w.beastsMade.length - 1]; b.position = { x: 0, y: 0, z: 0 };
  p.at.x = 1500; w.tick(); assert.strictEqual(b.dead, false, "เพิ่งเรียก = ยังไม่เช็ก");
  w.clock.t += 4000; p.at.x = 900; w.tick(); assert.strictEqual(b.dead, false, "9 ม. ยังไม่เกิน");
  p.at.x = 1100; w.tick(); assert.strictEqual(b.dead, true);
  assert.strictEqual(bookOf(p).comp.out, false); assert.ok(bookOf(p).comp.name, "ยังอยู่ในสมุด");
  assert.ok(w.notes(p).some((n) => /เพราะเดินห่างเกิน 10 เมตร/.test(n.msg)));
  w.admin(a, "compCfg", { leashM: 30 });
  bact(w, p, { type: "toggle" }); const nb = w.beastsMade[w.beastsMade.length - 1]; nb.position = { x: 0, y: 0, z: 0 };
  w.clock.t += 4000; p.at.x = 2500; w.tick(); assert.strictEqual(nb.dead, false, "ตั้ง 30 ม. แล้ว 25 ม. ไม่เก็บ");
  p.at.x = 3200; w.tick(); assert.strictEqual(nb.dead, true);
  w.admin(a, "compCfg", { leashM: 1 }); assert.ok(w.admin(a, "get").comp.leashM >= 3, "ต่ำสุด 3 ม.");
});
test("v1.13.0 ท่าเดินตาม: ค่าเริ่มวิ่งเหยาะ · แอดมินตั้งรายชนิด · /petgait ลองแล้วบันทึก (ต้องมีสิทธิ์)", () => {
  const w = makeWorld({ random: () => 0.1, host: true, perms: ADMIN }), p = w.player(1); hatched(w, p);
  const b = w.beastsMade[w.beastsMade.length - 1]; assert.strictEqual(b.gait, "jog");
  const sp = bookOf(p).comp.sp;
  w.fire("chatCommand", p, "/petgait sprint", "petgait");
  assert.strictEqual(b.gait, "sprint"); assert.ok(p.chat.some((l) => /ใช้ท่า sprint \(วิ่งเร็ว\)/.test(l)), p.chat.join("\n"));
  assert.strictEqual(w.admin(p, "get").comp.eggSp.find((e) => e.sp === sp).gait, "sprint");
  w.admin(p, "compCfg", { gait: { [sp]: "walk" } }); assert.strictEqual(b.gait, "walk", "ตั้งในแอดมิน = เปลี่ยนทันที");
  w.admin(p, "compCfg", { gait: { [sp]: "fly" } }); assert.strictEqual(w.admin(p, "get").comp.eggSp.find((e) => e.sp === sp).gait, "walk", "ค่าแปลก = ไม่รับ");
  w.fire("chatCommand", p, "/petgait", "petgait"); assert.ok(p.chat.some((l) => /\/petgait walk \| jog \| sprint/.test(l)));
  const w2 = makeWorld({ random: () => 0.1, host: true, perms: {} }), q = w2.player(1); hatched(w2, q);
  w2.fire("chatCommand", q, "/petgait sprint", "petgait");
  assert.ok(w2.notes(q).some((n) => /ไม่มีสิทธิ์/.test(n.msg))); assert.strictEqual(w2.beastsMade[w2.beastsMade.length - 1].gait, "jog");
});
test("v1.13.0 เกาะบ่า / ลงเดิน: ไม่มีตัวเดินในโลก · ดูแลได้ไม่มีท่า · วาร์ป/เดินห่างไม่เก็บ · เก็บเข้าสมุด/ออกเกม = เอาลงจากบ่า", () => {
  const w = makeWorld({ random: () => 0.1 }), p = w.player(1); hatched(w, p); w.bagApi.give(p, "pet_food", 2);
  const b = w.beastsMade[w.beastsMade.length - 1];
  bact(w, p, { type: "perch" });
  assert.strictEqual(b.dead, true); assert.ok(p.perch && p.perch.shoulder === "right", JSON.stringify(p.perch));
  assert.strictEqual(bookOf(p).comp.perch, true); assert.strictEqual(bookOf(p).comp.inWorld, true);
  const n0 = w.beastsMade.length; w.clock.t += 60000; w.tick(); assert.strictEqual(w.beastsMade.length, n0, "เกาะบ่า = ไม่เรียกตัวเดิน");
  bact(w, p, { type: "feed" }); w.runTimeouts(); assert.strictEqual(w.beastsMade.length, n0);
  w.fire("playerLocationChanged", p, { areaId: "Hogwarts" }, { areaId: "Overland" }); p.at.x = 99999; w.tick();
  assert.strictEqual(bookOf(p).comp.out, true, "เกาะบ่าติดตัวไป ไม่เก็บ");
  bact(w, p, { type: "perch" }); assert.strictEqual(p.perch, null);
  const nb = w.beastsMade[w.beastsMade.length - 1]; assert.ok(nb !== b && !nb.dead, "ลงมาเดินตาม");
  bact(w, p, { type: "perch" }); bact(w, p, { type: "toggle" }); assert.strictEqual(p.perch, null, "เก็บเข้าสมุด = ลงจากบ่า");
  bact(w, p, { type: "toggle" }); assert.ok(p.perch, "พาออกมาใหม่ = ยังเกาะบ่า");
  w.fire("playerDisconnected", p); assert.strictEqual(p.perch, null, "ออกเกม = ลงจากบ่า");
});
// ---------------- v1.12.2 ปกด้านใน: ชื่อตัวละคร · เมนูแอดมินไม่หาย ----------------
test("v1.12.2 ชื่อตัวละครบนปกด้านใน: ได้จาก hmp:character:loaded (ชื่อ-นามสกุล) · ยังไม่มี = ชื่อผู้เล่น · ออกเกม = ลืม", () => {
  const w = makeWorld(), p = w.player(1); w.clientHandlers["pets:hello"](p, "{}");
  bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).owner, "P1");
  w.fire("hmp:character:loaded", { player: p, character: { id: 7, firstName: "Luna", lastName: "Lovegood" } });
  bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).owner, "Luna Lovegood");
  w.fire("hmp:character:loaded", { session: { player: p }, character: { name: "เนวิลล์ <b>" } });
  bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).owner, "เนวิลล์ <b>", "ส่งชื่อดิบ · หน้าสมุด esc เอง");
  w.fire("hmp:character:loaded", { player: p, character: {} }); bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).owner, "เนวิลล์ <b>", "ไม่มีชื่อ = ใช้ชื่อเดิม");
  w.fire("playerDisconnect", p); w.clientHandlers["pets:hello"](p, "{}"); bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).owner, "P1");
});
test("v1.12.2 เมนูแอดมิน: ลงทะเบียนก่อนขั้นอื่น · NPC พังตอนเปิดระบบก็ยังมีเมนู · /petcheck บอก Admin page + ขั้นที่พัง", () => {
  const w = makeWorld({ host: true, perms: ADMIN, farm: { npcs: [{ id: "n1", kind: "shop", name: "ร้าน", x: 0, y: 0, z: 0, yaw: 0, bad: { toString() { throw new Error("x"); } } }] } }), p = w.player(1);
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.some((l) => /^\[pets\] sixski-pets v1\.13\.1 · Bag OK · items OK · Admin page OK/.test(l)), p.chat.join("\n"));
  const w2 = makeWorld(), p2 = w2.player(1); w2.fire("chatCommand", p2, "/petcheck", "petcheck");
  assert.ok(p2.chat.some((l) => /Admin page sixski-admin not found/.test(l)), p2.chat.join("\n"));
});


console.log(`\n${pass}/${pass + fail} ผ่าน`);
process.exit(fail ? 1 : 0);
