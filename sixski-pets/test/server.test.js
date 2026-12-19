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
function makeWorld(opts = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pets-"));
  const dir = path.join(root, "resources", "sixski-pets");
  fs.mkdirSync(path.join(dir, "server"), { recursive: true });
  fs.copyFileSync(path.join(RES_DIR, "package.json"), path.join(dir, "package.json"));
  fs.mkdirSync(path.join(dir, "ui", "img"), { recursive: true });
  for (const f of fs.readdirSync(path.join(RES_DIR, "ui", "img"))) if (!(opts.dropImg || []).includes(f)) fs.copyFileSync(path.join(RES_DIR, "ui", "img", f), path.join(dir, "ui", "img", f));
  if (opts.farm) { fs.mkdirSync(path.join(root, "data", "sixski-pets"), { recursive: true }); fs.writeFileSync(path.join(root, "data", "sixski-pets", "farm.json"), JSON.stringify(opts.farm)); }
  const handlers = {}, clientHandlers = {}, timeouts = [], logs = [], warns = [], intervals = [];
  const bagApi = makeBag();
  const apis = { Portkey_Bag: bagApi };
  const perms = opts.perms || {};
  if (opts.host) apis["sixski-admin"] = { can: (p, perm) => (perms[p.accountId] || []).includes(perm), registerPerms: () => 1, log: () => {}, sidOf: (p) => p.id,
    registerPage: (def) => { apis["sixski-admin"].page = def; return true; }, unregisterPage: () => true, refreshPage: () => {} };
  // สัตว์จำลอง (Beast API ของ ArcaneMP)
  const clock = { t: 1700000000000 };
  const FakeDate = { now: () => clock.t };
  const beastsMade = [];
  const Beast = { create: (sp, o) => { const b = { sp, spawn: { ...o }, position: { x: o.x, y: o.y, z: o.z }, area: undefined, calls: [], dead: false,
    follow(p, f) { this.calls.push(["follow", p.id]); }, stop(m) { this.calls.push(["stop", m]); }, react(m) { this.calls.push(["react", m]); }, kill() {}, destroy() { this.dead = true; } };
    beastsMade.push(b); return b; } };
  const noop = new Proxy(function () {}, { get: () => noop, apply: () => undefined });
  const players = [];
  const ctx = {
    require, process, JSON, Math, Number, String, Object, Array, Date: FakeDate, Map, Set, Error, Promise, RegExp,
    __dirname: path.join(dir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => warns.push(a.join(" ")), error: (...a) => warns.push(a.join(" ")) },
    setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; }, clearInterval: () => {},
    Beast,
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
      location() { return { ...this.at }; }, teleport(x, y, z) { this.at = { ...this.at, x, y, z }; } };
    players.push(p); return p;
  };
  const tick = () => intervals.filter((i) => i.ms === 2000).forEach((i) => i.fn());
  const tickFast = (ms) => { clock.t += ms; tick(); };  // tick จำกัด dt ที่ 10 วิ/รอบ
  const admin = (p, type, data) => apis["sixski-admin"].page.act(p, type, data);
  const notes = (p) => p.events.filter(([e]) => e === "pets:notify").map(([, d]) => d);
  const release = (p, sp = "puffskein") => bagApi.menus.sixskipets.run(p, `pet_baby_${sp}`, "release");
  return { root, bagApi, logs, warns, fire, clientHandlers, player, tick, tickFast, admin, notes, release, beastsMade };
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
  assert.ok(w.logs.some((l) => /v1\.6\.0 ready .* pictures 13 /.test(l)), w.logs.join("\n"));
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
  assert.ok(p.chat.some((m) => /sixski-pets v1\.6\.0 · Bag OK · items OK/.test(m)), p.chat.join("\n"));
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
const ADMIN = { acc1: ["sixski-pets.petsFarm", "sixski-pets.petsManage"] };
function zoneWorld() {
  const w = makeWorld({ host: true, perms: ADMIN });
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

console.log(`\n${pass}/${pass + fail} ผ่าน`);
process.exit(fail ? 1 : 0);
