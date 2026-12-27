// เทสจำลองเซิร์ฟ ArcaneMP สำหรับ sixski-pets/server/main.js (v1.14.0 ใช้สมุดอย่างเดียว · ดาว · ความหิว · น้ำผึ้ง)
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
  if (!opts.oldFarm) opts = { ...opts, farm: { v114: true, ...(opts.farm || {}) } };  // oldFarm = ไฟล์จากก่อน v1.14.0 (ให้โค้ดปรับค่าให้)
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
  if (opts.raise) { fs.mkdirSync(path.join(root, "data", "sixski-pets"), { recursive: true }); fs.writeFileSync(path.join(root, "data", "sixski-pets", "raise.json"), JSON.stringify(opts.raise)); }
  const handlers = {}, clientHandlers = {}, timeouts = [], logs = [], warns = [], intervals = [];
  const bagApi = makeBag(), quests = []; Object.assign(bagApi.items, opts.items || {});
  const apis = { Portkey_Bag: bagApi, Portkey_Book: { event: (p, type, d) => quests.push([type, d.id, d.n]) } };
  if (opts.year !== undefined) apis.Portkey_School = { yearOf: (p) => (typeof opts.year === "function" ? opts.year(p) : opts.year) };  // v1.12.0
  const perms = opts.perms || {};
  if (opts.host) apis["sixski-admin"] = { can: (p, perm) => (perms[p.accountId] || []).includes(perm), registerPerms: () => 1, log: () => {}, sidOf: (p) => p.id,
    registerPage: (def) => { apis["sixski-admin"].page = def; return true; }, unregisterPage: () => true, refreshPage: () => {} };
  // สัตว์จำลอง (Beast API ของ ArcaneMP)
  const clock = { t: 1700000000000 };
  const FakeDate = { now: () => clock.t };
  const beastsMade = [];
  const Beast = { ...(opts.catalog ? { catalog: () => opts.catalog } : {}), create: (sp, o) => { if (opts.badColor && o.color === opts.badColor) throw new RangeError("no such color"); const b = { sp, spawn: { ...o }, position: { x: o.x, y: o.y, z: o.z }, area: undefined, calls: [], dead: false, color: o.color || opts.rollColor, gender: o.gender || (opts.rollColor ? "female" : undefined),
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
    Character: noop, Pvp: { getVitals: (id) => { const p = players.find((x) => x.id === id); return p && p.hp !== undefined ? { hp: p.hp, max: 200 } : null; } },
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
  const data = (f) => JSON.parse(fs.readFileSync(path.join(root, "data", "sixski-pets", `${f}.json`), "utf8"));
  const runTimeouts = () => { const t = timeouts.splice(0); t.forEach((fn) => fn()); return t.length; };  // v1.12.0
  return { root, bagApi, apis, players, logs, warns, fire, clientHandlers, player, tick, tickFast, tick1s, admin, notes, data, quests, beastsMade, objs, lights, clock, runTimeouts };
}

const VER = require("../package.json").version;  // เทสเลขเวอร์ชันตาม package.json
let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e.stack.split("\n").slice(0, 3).join("\n    ")}`); } }

console.log("sixski-pets server");

test("มีไฟล์รูปครบ ลูก 12 + ตัวโต 12 + อาหาร + น้ำผึ้ง และเป็น webp 256x256 พื้นใส", () => {
  const files = SPECIES.map((s) => `pet_${s.toLowerCase()}`).concat(SPECIES.map((s) => `pet_adult_${s.toLowerCase()}`), ["pet_food", "pet_honey"]);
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
  assert.strictEqual(w.bagApi.catalog.pet_honey.image, "fw://resources/sixski-pets/ui/img/pet_honey.webp");
  assert.ok(w.logs.some((l) => new RegExp(String.raw`v${VER} ready .* pictures 13 · drop pictures 39 .* companions 0 `).test(l)), w.logs.join("\n"));
  assert.deepStrictEqual(w.warns.filter((x) => !/sixski-admin/.test(x)), []);
});

test("ตัวโตไม่มีรูปของตัวเอง = ใช้รูปตัวลูก · /petcheck บอกตัวที่ขาด", () => {
  const w = makeWorld({ dropImg: ["pet_adult_niffler.webp", "pet_honey.webp"] }), p = w.player(9);
  assert.strictEqual(w.bagApi.catalog.pet_adult_niffler.image, "fw://resources/sixski-pets/ui/img/pet_niffler.webp");
  assert.strictEqual(w.bagApi.catalog.pet_honey.image, "");
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.includes("[pets] Adult pictures: 12/13 - no picture: niffler · Food/honey pictures: 1/2 - no picture: honey"), p.chat.join("\n"));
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
  assert.deepStrictEqual([shop[1].pets, shop[1].water], [undefined, undefined], "เลิกขายลูกสัตว์กับน้ำ");
  for (const k of ["egg", "food", "honey"]) assert.ok(shop[1][k].img.endsWith(`/pet_${k}.webp`), k);
  w.bagApi.give(p, "pet_adult_unicorn", 1);
  w.clientHandlers["pets:npc"](p, JSON.stringify({ id: "b1" }));
  shop = p.events.filter(([e]) => /shop/i.test(e)).pop();
  assert.strictEqual(shop[1].sell, undefined, "ไม่รับซื้อสัตว์ตัวโตแล้ว"); assert.strictEqual(shop[1].drops.length, 13);
  assert.ok(shop[1].drops.every((x) => /\/drop_[a-z]+\.webp$/.test(x.img)));
});

test("/petcheck บอก Pictures: 13/13 (ใครก็พิมพ์ได้)", () => {
  const w = makeWorld(), p = w.player(2);
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.some((m) => m === "[pets] Pictures: 13/13"), p.chat.join("\n"));
  assert.ok(p.chat.includes("[pets] Adult pictures: 13/13 · Food/honey pictures: 2/2"), p.chat.join("\n"));
  assert.ok(p.chat.some((m) => new RegExp(String.raw`sixski-pets v${VER} · Bag OK · items OK`).test(m)), p.chat.join("\n"));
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

const ADMIN = { acc1: ["sixski-pets.petsFarm", "sixski-pets.petsManage", "sixski-pets.petsSettings"] };

// ---------------- v1.8.0 ของดรอป 3 ระดับ ----------------
const VAR_SP = SPECIES.map((s) => s.toLowerCase());
test("ของดี / ของหายาก: มีรูปครบ 39 ชิ้น (webp 256x256 พื้นใส) · ลงทะเบียนไอเท็มครบ 39 พร้อมรูปและราคา", () => {
  for (const n of VAR_SP) for (const suf of ["", "_good", "_rare"]) {
    const b = fs.readFileSync(path.join(RES_DIR, "ui", "img", `drop_${n}${suf}.webp`));
    assert.strictEqual(b.slice(12, 16).toString(), "VP8X", n + suf); assert.strictEqual(b.readUIntLE(24, 3) + 1, 256);
  }
  const w = makeWorld();
  for (const n of VAR_SP) for (const suf of ["", "_good", "_rare"]) assert.strictEqual(w.bagApi.catalog[`pet_drop_${n}${suf}`].image, `fw://resources/sixski-pets/ui/img/drop_${n}${suf}.webp`, n + suf);
  const g = w.bagApi.catalog.pet_drop_niffler_good, r = w.bagApi.catalog.pet_drop_niffler_rare;
  assert.deepStrictEqual([g.label, r.label, r.icon], ["แหวนทองที่ขุดเจอ", "มงกุฎทองประดับพลอย", "💎"]);
  assert.ok(/ของดี · .* 60 Sickles/.test(g.desc) && /ของหายาก · .* 200 Sickles/.test(r.desc), g.desc + " | " + r.desc);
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
  assert.ok(a.chat.some((l) => /Drops: good 40% · rare 10% · found today 0\/5 · pictures 39\/39/.test(l)), a.chat.join("\n"));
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
  assert.strictEqual(JSON.stringify(bookOf(p).hatch), JSON.stringify({ ready: false, left: 30, total: 30, leftS: 1800, totalS: 1800 }), "ยังไม่บอกชนิด / ดาว");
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
  assert.strictEqual(JSON.stringify(hatchEv(p)), JSON.stringify({ sp: "Mooncalf", star: 1 }));
  assert.strictEqual(eggEv(p), false, "กดฟักแล้ว = ไข่มุมจอหาย");
  bact(w, p, { type: "hatch" }); assert.strictEqual(hatchEv(p).sp, "Mooncalf"); assert.strictEqual(w.bagApi.items.pet_egg, 1, "กดซ้ำ = ตัวเดิม ไม่เสียไข่");
  assert.strictEqual(bookOf(p).hatch.sp, "Mooncalf");
  bact(w, p, { type: "name", name: "  " }); assert.strictEqual(bookMsg(p).ok, false);
  bact(w, p, { type: "name", name: "มูมู่<b>" });
  const c = bookOf(p).comp;
  assert.strictEqual(JSON.stringify([c.name, c.sp, c.happy, c.lv, c.mood, c.g, bookOf(p).hatch]), JSON.stringify(["มูมู่b", "Mooncalf", 100, 1, "ok", { feed: 80, play: 60, brush: 60 }, null]));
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
test("ดูแลเป็นหลอด: กดได้ไม่จำกัด · ครั้งละ +20% · เกิน 80% ไม่ได้ความผูกพัน (และไม่นับภารกิจ) · หลอดลดเองตอนออนไลน์", () => {
  const w = makeWorld({ random: () => 0.1, farm: { comp: { gFeed: 60 } } }), p = w.player(1);
  hatched(w, p);
  bact(w, p, { type: "feed" }); assert.ok(/ไม่มีอาหารสัตว์/.test(bookMsg(p).msg));
  w.bagApi.give(p, "pet_food", 5);
  bact(w, p, { type: "feed" }); assert.ok(/อิ่ม 100% · เกินแล้ว ไม่ได้ความผูกพัน · เกิน 80% ไม่ดีนะ/.test(bookMsg(p).msg), bookMsg(p).msg);
  bact(w, p, { type: "play" }); bact(w, p, { type: "brush" });
  for (let i = 0; i < 5; i++) bact(w, p, { type: "play" });
  let c = bookOf(p).comp;
  assert.strictEqual(JSON.stringify([c.xp, c.lv, c.g, w.bagApi.items.pet_food]), JSON.stringify([26, 1, { feed: 100, play: 100, brush: 80 }, 4]));  // พัฟสกีน x1.25
  assert.deepStrictEqual(w.quests, [["pet", "hatch", 1], ["pet", "play", 1], ["pet", "brush", 1]]);
  for (let i = 0; i < 240; i++) w.tickFast(10000);  // 40 นาที: อิ่ม -40 · สนุก -27 · สะอาด -13
  bact(w, p, { type: "open" }); c = bookOf(p).comp;
  assert.strictEqual(JSON.stringify(c.g), JSON.stringify({ feed: 60, play: 73, brush: 67 }));
  bact(w, p, { type: "feed" }); assert.ok(/อิ่ม 80% · ความผูกพัน \+13/.test(bookMsg(p).msg), bookMsg(p).msg);
  assert.strictEqual(bookOf(p).comp.xp, 39); assert.deepStrictEqual(w.quests.pop(), ["pet", "feed", 1]);
});
test("ความสุขตามหลอด: 3 หลอดพอดี = ขึ้น · หลุดช่วง = ลด · เศร้า · ป่วย (ไม่เดินตาม เตือน) · ยารักษา · 0% นาน = ตาย หายถาวร", () => {
  const w = makeWorld({ random: () => 0.6, farm: { comp: { gFeed: 0, gPlay: 600, gBrush: 600, happyDown: 50, dieMin: 2 } } }), p = w.player(1);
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
  assert.strictEqual(bookOf(p).hist[0].ev, "died"); assert.strictEqual(bookOf(p).dead[0].why, "sick");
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
  const w = makeWorld({ random: () => 0.45, farm: { comp: { dropMin: 1, dayCap: 0 } } }), p = w.player(1);
  w.clientHandlers["pets:hello"](p, "{}");
  hatched(w, p);
  for (let i = 0; i < 6; i++) w.tickFast(10000);
  bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).comp.stored.length, 1);
  for (let i = 0; i < 30; i++) w.tickFast(10000);
  bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).comp.stored.length, 3, "ค้างได้แค่ 3");
  bact(w, p, { type: "collect" });
  assert.strictEqual(w.bagApi.items.pet_drop_puffskein, 3); assert.deepStrictEqual(w.quests.slice(-4), [["loot", "pet_drop_puffskein", 1], ["loot", "pet_drop_puffskein", 1], ["loot", "pet_drop_puffskein", 1], ["pet", "collect", 3]], "นับภารกิจ"); assert.strictEqual(bookOf(p).comp.stored.length, 0);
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
test("/petbook เปิดสมุด · /petcheck บอกสัตว์คู่ใจ ไข่ โอกาส รูปสมุด · ปุ่มสมุดตั้งได้ ห้ามซ้ำปุ่มหลัก", () => {
  const w = makeWorld({ random: () => 0.1, host: true, perms: { acc1: ["sixski-pets.petsSettings", "sixski-pets.petsManage"] } }), p = w.player(1);
  w.fire("chatCommand", p, "/petbook", "petbook"); assert.strictEqual(bookOf(p).open, true);
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.some((l) => l === "[pets] Companion: no companion · companions 0/50 · last move - · eggs 0 · honey 0 · year ? · egg pool puffskein 50/mooncalf 35/niffler 15 · game sounds start -/ready -/crack -/born - · last sound - · book pictures 19/19 · book key none (/petbook) · hatch 30 min · band 40-80"), p.chat.join("\n"));
  hatched(w, p); p.chat = [];
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.some((l) => /Companion: บับเบิ้ล \(puffskein\) happy 100% ok · gauges feed 80\/play 60\/brush 60 · bond Lv1 · out/.test(l)), p.chat.join("\n"));
  assert.strictEqual(w.admin(p, "settings", { bookKey: "z" }).error, "ซ้ำกับปุ่มเปิดสมุด");
  assert.strictEqual(w.admin(p, "settings", { bookKey: "k" }), "บันทึกแล้ว");
  assert.deepStrictEqual(p.events.filter(([e]) => e === "pets:config").pop()[1], { cardKey: "z", bookKey: "k", atkKey: "n" });
  w.admin(p, "settings", { bookKey: "" });
  assert.strictEqual(p.events.filter(([e]) => e === "pets:config").pop()[1].bookKey, "");
  // แอดมินเห็นและลบสัตว์คู่ใจได้
  const st = w.admin(p, "compKill", { sid: 1 });
  assert.strictEqual(st, "ลบ บับเบิ้ล ของ P1 แล้ว"); bact(w, p, { type: "open" }); assert.strictEqual(bookOf(p).comp, null);
});
test("v1.10.0 เลี้ยงหลายตัว (แอดมินตั้งไว้ 3): ฟักตัวใหม่ = ตัวเดิมเข้าสมุด · ครบ 3 ฟักไม่ได้ · ตัวในสมุดลดแค่ความหิว · เลือกพาออกมา · ปล่อยในสมุด / ตัวที่เลือก", () => {
  const w = makeWorld({ random: () => 0.5, farm: { comp: { maxComp: 3, odds: { Puffskein: 1 } } }, host: true, perms: ADMIN }), p = w.player(1);
  hatched(w, p, "พัฟ"); hatched(w, p, "มูน"); hatched(w, p, "นิฟ");  // ชนิดซ้ำได้
  let bk = bookOf(p);
  assert.strictEqual(JSON.stringify([bk.comp.name, bk.box.map((x) => x.name), bk.full, bk.maxComp]), JSON.stringify(["นิฟ", ["พัฟ", "มูน"], true, 3]));
  assert.strictEqual(bk.box[0].out, false);
  w.bagApi.give(p, "pet_egg", 1); bact(w, p, { type: "start" });
  assert.ok(/สมุดเต็มแล้ว \(3 ตัว\)/.test(bookMsg(p).msg)); assert.strictEqual(w.bagApi.items.pet_egg, 1, "ครบแล้ว = ไม่เสียไข่");
  const before = bk.box[0].g;
  for (let i = 0; i < 180; i++) w.tickFast(10000);  // 30 นาที
  bact(w, p, { type: "open" }); bk = bookOf(p);
  assert.strictEqual(JSON.stringify(bk.box[0].g), JSON.stringify({ ...before, feed: before.feed - 1 }), "ในสมุด 30 นาที = หิว 1%");
  assert.ok(bk.comp.g.feed <= 71, "ตัวที่พาออกมา = หลอดลด");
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
    assert.strictEqual(w.beastsMade[w.beastsMade.length - 1], b, `${ev}: v1.14.2 เข้าใหม่ = ไม่ออกมาเอง`);
    bact(w, p2, { type: "open" }); assert.deepStrictEqual([bookOf(p2).comp.name, bookOf(p2).comp.out], ["บับเบิ้ล", false], "ข้อมูลยังอยู่ในสมุด");
    bact(w, p2, { type: "toggle" }); assert.ok(!w.beastsMade[w.beastsMade.length - 1].dead && w.beastsMade[w.beastsMade.length - 1] !== b, "กดพาออกมาเองได้");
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
  assert.ok(p.chat.some((l) => new RegExp(String.raw`^\[pets\] sixski-pets v${VER} · Bag OK · items OK · Admin page OK`).test(l)), p.chat.join("\n"));
  const w2 = makeWorld(), p2 = w2.player(1); w2.fire("chatCommand", p2, "/petcheck", "petcheck");
  assert.ok(p2.chat.some((l) => /Admin page sixski-admin not found/.test(l)), p2.chat.join("\n"));
});


// ---------------- v1.14.0 ใช้สมุดอย่างเดียว · ดาว · สี · ความหิว · น้ำผึ้ง · ของต่อวัน ----------------
const HR = 3600000;
const petOf = (o = {}) => ({ id: "a1", sp: "Puffskein", star: 1, name: "ฟู", born: 1, happy: 100, xp: 0, g: { feed: 80, play: 60, brush: 60 }, fAt: 1700000000000, out: false, stored: [], ...o });
const raiseOf = (o) => ({ v114: true, ...o });
const hello = (w, p) => w.clientHandlers["pets:hello"](p, "{}");
const out = (w, p) => { hello(w, p); bact(w, p, { type: "toggle" }); };  // เข้าเกมแล้วกดพาออกมา (v1.14.2 เปิดระบบใหม่ = อยู่ในสมุดเสมอ)
const openB = (w, p) => { bact(w, p, { type: "open" }); return bookOf(p); };
test("v1.14.0 สัตว์แบบเก่า: ในกระเป๋า + ตัวที่เลี้ยงค้าง ย้ายเข้าสมุดเองตอนเข้าเกม · ปล่อยเข้าป่าทีละตัว · ขาย/เลี้ยงไม่ได้ · ผูกกับตัวละคร", () => {
  const w = makeWorld({ host: true, perms: ADMIN, items: { pet_baby_niffler: 2, pet_adult_unicorn: 1 }, raise: { byAcc: { acc1: { sp: "Puffskein", stage: 1 } } } }), p = w.player(1);
  hello(w, p);
  assert.deepStrictEqual([w.bagApi.items.pet_baby_niffler, w.bagApi.items.pet_adult_unicorn], [0, 0]);
  assert.deepStrictEqual(w.data("raise").old.acc1, { "Puffskein:b": 1, "Niffler:b": 2, "Unicorn:a": 1 }, "บันทึกลงไฟล์ทันที"); assert.deepStrictEqual(w.data("raise").byAcc, {});
  assert.ok(w.notes(p).some((n) => /ย้ายสัตว์แบบเก่า 4 ตัวเข้าสมุด/.test(n.msg)));
  hello(w, p); assert.strictEqual(w.notes(p).filter((n) => /ย้ายสัตว์แบบเก่า/.test(n.msg)).length, 1, "ไม่ย้ายซ้ำ");
  assert.deepStrictEqual(openB(w, p).old.map((x) => [x.key, x.n, x.th]), [["Puffskein:b", 1, "ลูกพัฟสกีน"], ["Niffler:b", 2, "ลูกนิฟเฟลอร์"], ["Unicorn:a", 1, "ยูนิคอร์นตัวโต"]]);
  assert.ok(bookOf(p).old[2].img.endsWith("pet_adult_unicorn.webp"));
  bact(w, p, { type: "oldRelease", key: "Niffler:b" }); assert.ok(/ปล่อยลูกนิฟเฟลอร์เข้าป่าแล้ว/.test(bookMsg(p).msg)); assert.strictEqual(bookOf(p).old[1].n, 1);
  for (const k of ["Unicorn:a", "Niffler:b", "Puffskein:b"]) bact(w, p, { type: "oldRelease", key: k });
  assert.deepStrictEqual(bookOf(p).old, []);
  for (const k of ["Niffler:b", "__proto__", "toString", null]) { bact(w, p, { type: "oldRelease", key: k }); assert.strictEqual(bookMsg(p).ok, false, String(k)); }
  w.bagApi.give(p, "pet_baby_kneazle", 1); assert.strictEqual(openB(w, p).old.length, 1, "ได้มาทีหลัง = ย้ายตอนเปิดสมุด");
  const q = w.player(2); hello(w, q); assert.deepStrictEqual(openB(w, q).old, []);
  assert.strictEqual(JSON.stringify(w.bagApi.menus.sixskipets.list(p, "pet_baby_kneazle")), "[]", "คลิกขวาไม่มีปุ่ม");
});
test("v1.14.0 อัปเดตจากเวอร์ชันก่อน: ปรับค่าใหม่ครั้งเดียว · สัตว์เดิมได้ id + ดาว · หิวเริ่ม 80% นับจากตอนอัปเดต · Lv เท่าเดิม · สำรองไฟล์", () => {
  const old = (name, sp) => ({ sp, name, born: 1, happy: 90, xp: 300, g: { feed: 5, play: 60, brush: 60 }, out: false, stored: [] });
  const w = makeWorld({ oldFarm: true, random: () => 0.97, farm: { comp: { gFeed: 60, maxComp: 3 } }, raise: { comp: { acc1: old("ก", "Puffskein") }, box: { acc1: [old("ข", "Niffler")], acc9: [old("ค", "Niffler")] } } }), p = w.player(1);
  const f = w.data("farm"); assert.deepStrictEqual([f.v114, f.comp.gFeed, f.comp.maxComp], [true, 20, 50]);
  hello(w, p); const b = openB(w, p);
  for (const c of [b.comp, b.box[0]]) { assert.ok(c.id); assert.deepStrictEqual([c.star, c.starTh, c.g.feed, c.xp], [3, "พิเศษ", 80, 300]); }
  assert.strictEqual(w.data("raise").box.acc9[0].star, 3, "คนที่ออฟไลน์ก็ได้"); assert.strictEqual(w.data("raise").box.acc9[0].fAt, 1700000000000);
  assert.ok(fs.existsSync(path.join(w.root, "data", "sixski-pets", "raise.before-1.14.0.json")));
});
test("v1.14.0 ดาว: 70/25/5 ตอนวางไข่ · ส่งไปวงล้อ + หน้าตั้งชื่อ · แอดมินปรับได้", () => {
  for (const [r, star] of [[0.1, 1], [0.69, 1], [0.71, 2], [0.94, 2], [0.96, 3]]) {
    const w = makeWorld({ random: () => r, farm: { comp: { hatchMin: 0 } } }), p = w.player(1); hello(w, p); w.bagApi.give(p, "pet_egg", 1);
    bact(w, p, { type: "start" }); bact(w, p, { type: "hatch" }); assert.strictEqual(hatchEv(p).star, star, String(r)); assert.strictEqual(openB(w, p).hatch.star, star);
    bact(w, p, { type: "name", name: "x" }); assert.strictEqual(bookOf(p).comp.star, star);
  }
  const w = makeWorld({ random: () => 0.1, host: true, perms: ADMIN, farm: { comp: { hatchMin: 0 } } }), p = w.player(1); hello(w, p);
  w.admin(p, "compCfg", { starOdds: { 0: 0, 1: 0 } }); assert.deepStrictEqual([...w.admin(p, "get").comp.starOdds], [0, 0, 5]);
  w.bagApi.give(p, "pet_egg", 1); bact(w, p, { type: "start" }); bact(w, p, { type: "hatch" }); assert.strictEqual(hatchEv(p).star, 3);
});
const COLORS = [{ id: "Brown", weight: 60 }, { id: "White", weight: 30 }, { id: "Gold", weight: 5 }, { id: "Never", weight: 0 }, { id: "Fx", weight: 90, effect: true }];
const CAT = [{ species: "Puffskein", colors: [] }, { species: "PuffskeinOffspring", colors: COLORS }];
test("v1.14.0 สี: ดาวสูง = สีหายาก · เก็บแล้วเรียกใหม่ / เกาะบ่า / เล่นด้วย / รีเซิร์ฟ = สีเดิม · เกมไม่มีสีนั้นแล้ว = ไม่พัง", () => {
  for (const [star, color] of [[1, "Brown"], [2, "White"], [3, "Gold"]]) {
    const w = makeWorld({ catalog: CAT, raise: raiseOf({ comp: { acc1: petOf({ star }) } }) }), p = w.player(1); hello(w, p);
    for (let i = 0; i < 3; i++) { bact(w, p, { type: "toggle" }); assert.strictEqual(w.beastsMade.pop().spawn.color, color); bact(w, p, { type: "toggle" }); }
    bact(w, p, { type: "toggle" }); bact(w, p, { type: "perch" }); assert.strictEqual(p.perch.color, color);
  }
  // ไม่มีรายการสี = เกมสุ่มครั้งแรก แล้วจำไว้
  const w = makeWorld({ rollColor: "Pink", raise: raiseOf({ comp: { acc1: petOf() } }) }), p = w.player(1); hello(w, p);
  bact(w, p, { type: "toggle" }); assert.strictEqual(w.beastsMade[0].spawn.color, undefined); bact(w, p, { type: "toggle" }); bact(w, p, { type: "toggle" });
  assert.deepStrictEqual([w.beastsMade[1].spawn.color, w.beastsMade[1].spawn.gender], ["Pink", "female"]);
  const w2 = makeWorld({ badColor: "Gone", rollColor: "Pink", raise: raiseOf({ comp: { acc1: petOf({ color: "Gone" }) } }) }), q = w2.player(1); hello(w2, q);
  bact(w2, q, { type: "toggle" }); assert.strictEqual(w2.beastsMade.length, 1); assert.strictEqual(openB(w2, q).comp.out, true);
});
test("v1.14.0 ความหิว: ในสมุด/ออฟไลน์ 2% ต่อชม. ตายใน 40 ชม. · พาออกมา 20% ต่อชม. · อีกคนไม่เกี่ยว", () => {
  const w = makeWorld({ raise: raiseOf({ comp: { acc1: petOf() }, box: { acc1: [petOf({ id: "b1", name: "จิ๋ว" })] } }) });
  w.clock.t += 39 * HR; const p = w.player(1); hello(w, p); let b = openB(w, p);
  assert.deepStrictEqual([b.comp.g.feed, b.box[0].g.feed, b.comp.g.play, b.comp.hungry, Math.round(b.comp.dieMs / HR)], [2, 2, 60, true, 1]);
  assert.ok(w.notes(p).some((n) => /ฟู, จิ๋ว หิวมากแล้ว/.test(n.msg)));
  w.bagApi.give(p, "pet_food", 3); bact(w, p, { type: "feed", id: "b1" }); assert.strictEqual(bookOf(p).box[0].g.feed, 22, "ให้อาหารตัวในสมุดได้");
  bact(w, p, { type: "play", id: "b1" }); assert.strictEqual(bookMsg(p).ok, false);
  w.fire("playerDisconnected", p); w.clock.t += 5 * HR; const p2 = w.player(8); p2.accountId = "acc1"; hello(w, p2); b = openB(w, p2);
  assert.deepStrictEqual([b.comp.name, b.box.length, b.comp.g.feed], ["จิ๋ว", 0, 12], "ตัวที่หิวหมดตาย ตัวในสมุดขึ้นมาแทน");
  assert.deepStrictEqual([b.dead.length, b.dead[0].name, b.dead[0].why, b.dead[0].t], [1, "ฟู", "hunger", 1700000000000 + 40 * HR], "เวลาตาย = ตอนที่หิวหมดจริง");
  assert.deepStrictEqual([b.hist[0].ev, b.hist[0].why], ["died", "hunger"]);
  bact(w, p2, { type: "seenDead", ids: ["zzz"] }); assert.strictEqual(openB(w, p2).dead.length, 1);
  bact(w, p2, { type: "seenDead", ids: [b.dead[0].id] }); assert.strictEqual(openB(w, p2).dead.length, 0, "เห็นแล้ว = ไม่ขึ้นอีก"); assert.strictEqual(bookOf(p2).hist[0].ev, "died", "บันทึกยังอยู่");
  // พาออกมาเดิน 4 ชม. ตาย · หายจากโลก
  const w2 = makeWorld({ raise: raiseOf({ comp: { acc1: petOf({ star: 3 }) } }) }), q = w2.player(1); out(w2, q); w2.tick();
  for (let i = 0; i < 360; i++) w2.tickFast(10000);
  assert.strictEqual(openB(w2, q).comp.g.feed, 60);
  for (let i = 0; i < 1085; i++) w2.tickFast(10000);
  assert.strictEqual(openB(w2, q).comp, null); assert.strictEqual(bookOf(q).dead[0].star, 3, "ดาวสูงก็ตาย");
  assert.ok(w2.notes(q).some((n) => /ตายเพราะหิว/.test(n.msg)));
});
test("v1.14.0 เก็บเข้าสมุด / ออกเกม ไม่ทำให้เวลาที่ค้างคิดผิดอัตรา · ปิดความหิวได้", () => {
  const w = makeWorld({ raise: raiseOf({ comp: { acc1: petOf() } }) }), p = w.player(1); out(w, p); w.tick();
  for (let i = 0; i < 360; i++) w.tickFast(10000);
  bact(w, p, { type: "toggle" }); w.clock.t += 10 * HR; assert.strictEqual(openB(w, p).comp.g.feed, 40);
  const w2 = makeWorld({ farm: { comp: { bookFeed: 0 } }, raise: raiseOf({ comp: { acc1: petOf() } }) }); w2.clock.t += 900 * HR; const q = w2.player(1); hello(w2, q);
  assert.deepStrictEqual([openB(w2, q).comp.g.feed, bookOf(q).comp.dieMs], [80, null]);
});
test("v1.14.0 ให้อาหารทุกตัว: หิวสุดก่อน · ไม่เกิน 80% · อาหารไม่พอ = บอกที่ขาด · นับภารกิจ", () => {
  const w = makeWorld({ raise: raiseOf({ comp: { acc1: petOf({ g: { feed: 41, play: 60, brush: 60 } }) }, box: { acc1: [petOf({ id: "b1", g: { feed: 10, play: 60, brush: 60 } }), petOf({ id: "b2" })] } }) }), p = w.player(1); hello(w, p);
  bact(w, p, { type: "feedAll" }); assert.ok(/ต้องใช้ 4 ชิ้น/.test(bookMsg(p).msg), bookMsg(p).msg);
  w.bagApi.give(p, "pet_food", 2); bact(w, p, { type: "feedAll" });
  assert.ok(/ใช้ 2 ชิ้น · ยังขาดอีก 2 ชิ้น/.test(bookMsg(p).msg), bookMsg(p).msg); assert.deepStrictEqual([bookOf(p).comp.g.feed, bookOf(p).box[0].g.feed], [41, 50]);
  assert.deepStrictEqual(w.quests.pop(), ["pet", "feed", 2]);
  w.bagApi.give(p, "pet_food", 9); bact(w, p, { type: "feedAll" });
  assert.deepStrictEqual([bookOf(p).comp.g.feed, bookOf(p).box.map((x) => x.g.feed), w.bagApi.items.pet_food], [61, [70, 80], 7]);
  bact(w, p, { type: "feedAll" }); assert.ok(/ยังอิ่มอยู่/.test(bookMsg(p).msg)); assert.strictEqual(w.bagApi.items.pet_food, 7);
});
test("v1.14.0 🍯 น้ำผึ้ง: หิว = 80% · ไม่หิวไม่ตาย 3 วัน แม้ออกเกม · หลังหมดโล่หิวต่อ · ตัวเดิมกินได้ทุก 7 วัน · กินซ้ำไม่เสียของ", () => {
  const w = makeWorld({ raise: raiseOf({ comp: { acc1: petOf({ g: { feed: 5, play: 60, brush: 60 } }) } }) }), p = w.player(1); hello(w, p);
  bact(w, p, { type: "honey", id: "a1" }); assert.ok(/ไม่มี 🍯/.test(bookMsg(p).msg));
  w.bagApi.give(p, "pet_honey", 3); bact(w, p, { type: "honey", id: "a1" });
  assert.deepStrictEqual([bookOf(p).comp.g.feed, bookOf(p).comp.guardMs, w.bagApi.items.pet_honey], [80, 72 * HR, 2]);
  bact(w, p, { type: "honey", id: "a1" }); assert.ok(/มีโล่/.test(bookMsg(p).msg)); assert.strictEqual(w.bagApi.items.pet_honey, 2);
  w.clock.t += 71 * HR; assert.strictEqual(openB(w, p).comp.g.feed, 80);
  w.clock.t += 11 * HR; assert.strictEqual(openB(w, p).comp.g.feed, 60, "หมดโล่แล้ว 10 ชม.");
  bact(w, p, { type: "honey", id: "a1" }); assert.ok(/อีกครั้งในอีก 3 วัน 14 ชม\./.test(bookMsg(p).msg), bookMsg(p).msg);
  w.bagApi.give(p, "pet_food", 1); bact(w, p, { type: "feed" }); w.clock.t += 30 * HR; openB(w, p); w.clock.t += 8 * HR; w.bagApi.give(p, "pet_food", 3); bact(w, p, { type: "feedAll" });
  w.clock.t += 50 * HR; const c = openB(w, p).comp; assert.strictEqual(c, null, "ไม่มีโล่แล้วไม่ให้อาหาร = ตาย");
});
test("v1.14.0 ร้าน: ซื้อน้ำผึ้ง 1000 · แลก 💎 3 ชิ้น (ชิ้นถูกก่อน) · ไม่พอ / กระเป๋าเต็ม = ของไม่หาย · ซื้อลูกสัตว์ น้ำ ขายตัวโต ไม่ได้", () => {
  const npc = (id, kind) => ({ id, kind, name: "x", look: "x", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", buys: [] });
  const w = makeWorld({ farm: { npcs: [npc("s1", "shop"), npc("b1", "buyer")] } }), p = w.player(1), I = w.bagApi.items; w.bagApi.money = () => 99999;
  const act = (id, d) => { w.clientHandlers["pets:shopAct"](p, JSON.stringify({ id, ...d })); return p.events.filter(([e]) => e === "pets:shopMsg").pop()[1]; };
  assert.strictEqual(act("s1", { type: "buy", what: "honey", qty: 1 }).ok !== false, true); assert.strictEqual(I.pet_honey, 1);
  for (const what of ["Puffskein", "water"]) assert.strictEqual(act("s1", { type: "buy", what, qty: 1 }).ok, false); assert.ok(!I.pet_baby_puffskein && !I.pet_water);
  I.pet_drop_phoenix_rare = 2; assert.strictEqual(act("s1", { type: "honeyTrade" }).ok, false); assert.strictEqual(I.pet_drop_phoenix_rare, 2);
  I.pet_drop_puffskein_rare = 2;
  w.bagApi.canAdd = () => ({ ok: false, msg: "เต็ม" }); assert.strictEqual(act("s1", { type: "honeyTrade" }).ok, false); w.bagApi.canAdd = () => ({ ok: true });
  const give = w.bagApi.give; w.bagApi.give = (q, id, n) => (id === "pet_honey" ? { ok: false } : give(q, id, n)); assert.strictEqual(act("s1", { type: "honeyTrade" }).ok, false); w.bagApi.give = give;
  assert.deepStrictEqual([I.pet_drop_phoenix_rare, I.pet_drop_puffskein_rare, I.pet_honey], [2, 2, 1], "คืนของครบ");
  act("s1", { type: "honeyTrade" }); assert.deepStrictEqual([I.pet_drop_phoenix_rare, I.pet_drop_puffskein_rare, I.pet_honey], [1, 0, 2]);
  I.pet_adult_unicorn = 1; act("b1", { type: "sell", sp: "Unicorn", qty: 1 }); act("b1", { type: "sellAll" }); assert.strictEqual(I.pet_adult_unicorn, 1, "ขายตัวโตไม่ได้");
  I.pet_drop_phoenix_rare = 5; act("b1", { type: "honeyTrade" }); assert.strictEqual(I.pet_honey, 2, "แลกได้เฉพาะที่ร้านขาย");
});
test("v1.16.0 หน้าร้านค้ารวม: NPC ซื้อและขายในตัวเดียว · ข้อมูลแบบ Portkey_Shop · ซื้อด้วยรหัสไอเท็ม แลกหลายขวด ขายทั้งหมด · แอดมินเปลี่ยนแบบได้", () => {
  const npc = (id, kind) => ({ id, kind, name: "ร้าน" + id, look: "x", x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland", buys: [] });
  const w = makeWorld({ host: true, perms: ADMIN, farm: { npcs: [npc("a1", "both"), npc("s1", "shop"), npc("b1", "buyer")] } }), p = w.player(1), I = w.bagApi.items; w.bagApi.money = () => 99999;
  const win = (id) => { w.clientHandlers["pets:npc"](p, JSON.stringify({ id })); return p.events.filter(([e]) => e === "pets:shop").pop()[1].win; };
  const act = (id, d) => { w.clientHandlers["pets:shopAct"](p, JSON.stringify({ id, ...d })); return p.events.filter(([e]) => e === "pets:shopMsg").pop()[1]; };
  let v = win("a1");
  assert.deepStrictEqual(v.stock.map((x) => x.itemId), ["pet_egg", "pet_food", "pet_medicine", "pet_honey", "honeyTrade"]);
  assert.ok(v.buy.length > 0 && v.sellAll && v.stock[4].cur === "ของหายาก" && v.stock[4].price === 3);
  assert.ok(!win("s1").sellAll && !win("s1").buy.length); assert.ok(!win("b1").stock.length && win("b1").sellAll);
  assert.notStrictEqual(act("a1", { type: "buy", item: "pet_food", qty: 4 }).ok, false); assert.strictEqual(I.pet_food, 4);
  assert.strictEqual(act("a1", { type: "buy", item: "pet_drop_phoenix_rare", qty: 1 }).ok, false, "ของที่ร้านไม่ขาย");
  I.pet_drop_phoenix_rare = 7; assert.strictEqual(win("a1").stock[4].curHave, 7);
  act("a1", { type: "buy", item: "honeyTrade", qty: 3 }); assert.strictEqual(I.pet_drop_phoenix_rare, 7, "ไม่พอ 9 ชิ้น = ไม่หัก");
  act("a1", { type: "buy", item: "honeyTrade", qty: 2 }); assert.deepStrictEqual([I.pet_drop_phoenix_rare, I.pet_honey], [1, 2]);
  I.pet_drop_puffskein = 120; act("a1", { type: "sellDrop", item: "pet_drop_puffskein", qty: 80 }); assert.strictEqual(I.pet_drop_puffskein, 40);
  act("s1", { type: "sellAll" }); assert.strictEqual(I.pet_drop_puffskein, 40, "ร้านขายอย่างเดียวไม่รับซื้อ");
  act("a1", { type: "sellAll" }); assert.ok(!I.pet_drop_puffskein && !I.pet_drop_phoenix_rare);
  w.admin(p, "npcSet", { id: "s1", kind: "both" }); assert.ok(win("s1").sellAll); w.admin(p, "npcSet", { id: "s1", kind: "zzz" }); assert.ok(win("s1").sellAll && win("s1").stock.length);
});
test("v1.14.0 ของต่อวัน: 5 ชิ้นต่อตัวละคร รวมทุกตัว · เริ่มใหม่เที่ยงคืนเวลาไทย · โบนัสดาว +5/+1 +10/+3", () => {
  const w = makeWorld({ random: () => 0.99, farm: { comp: { dropMin: 1, bookFeed: 0, gFeed: 0 } }, raise: raiseOf({ comp: { acc1: petOf() }, box: { acc1: [petOf({ id: "b1", name: "สอง" })] } }) }), p = w.player(1); out(w, p); w.tick();
  const min = (n) => { for (let i = 0; i < n * 6; i++) w.tickFast(10000); };
  assert.strictEqual(openB(w, p).dayLeft, 5); min(4); bact(w, p, { type: "collect" }); assert.strictEqual(bookOf(p).dayLeft, 2);
  bact(w, p, { type: "pick", id: "b1" }); min(6); assert.deepStrictEqual([openB(w, p).comp.name, bookOf(p).comp.stored.length, bookOf(p).dayLeft], ["สอง", 2, 0]);
  bact(w, p, { type: "collect" }); min(5); assert.strictEqual(openB(w, p).comp.stored.length, 0); assert.strictEqual(w.bagApi.items.pet_drop_puffskein, 5);
  // 1700000000000 = 05:13 เวลาไทย → เที่ยงคืนอยู่อีก 18 ชม. 46 นาที
  w.clock.t = 1700000000000 + 18 * HR; assert.strictEqual(openB(w, p).dayLeft, 0); w.clock.t += HR; assert.strictEqual(openB(w, p).dayLeft, 5);
  for (const [star, r, v] of [[1, 0.055, 1], [2, 0.055, 2], [3, 0.075, 2], [1, 0.31, 0], [2, 0.31, 1], [3, 0.37, 1], [3, 0.44, 0]]) {
    const x = makeWorld({ random: () => r, farm: { comp: { dropMin: 1 } }, raise: raiseOf({ comp: { acc1: petOf({ star }) } }) }), q = x.player(1); out(x, q); for (let i = 0; i < 7; i++) x.tickFast(10000);
    assert.strictEqual(openB(x, q).comp.stored[0].v, v, `★${star} ${r}`);
  }
});
test("v1.14.0 แอดมิน: เห็นสัตว์ทุกตัว ลบเฉพาะตัว · ปรับดาว ความหิว น้ำผึ้ง · ราคาแนะนำ · /petcheck บอกรายตัว", () => {
  const w = makeWorld({ host: true, perms: ADMIN, raise: raiseOf({ comp: { acc1: petOf(), acc5: petOf({ id: "z" }) }, box: { acc1: [petOf({ id: "b1", name: "สอง", star: 3 })] }, old: { acc1: { "Niffler:b": 2 } } }) }), p = w.player(1); hello(w, p);
  const L = w.admin(p, "get").comp; assert.strictEqual(L.total, 3); assert.deepStrictEqual([L.list[0].old, [...L.list[0].pets.map((x) => [x.id, x.star, x.feed])]], [2, [["a1", 1, 80], ["b1", 3, 80]]]);
  assert.ok(!("colors" in w.admin(p, "get").species[0]));
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.some((l) => /Pet 2: สอง \(puffskein\) star 3 · Lv1 · color not set · hunger 80% · dies in 40h/.test(l)), p.chat.join("\n")); assert.ok(p.chat.includes("[pets] Old animals: niffler:b x2"));
  w.admin(p, "compKill", { sid: 1, id: "b1" }); assert.deepStrictEqual([openB(w, p).comp.name, bookOf(p).box.length], ["ฟู", 0]);
  assert.ok(w.admin(p, "compKill", { sid: 1, id: "nope" }).error);
  w.admin(p, "compCfg", { bookFeed: 4, honeyDays: 2, honeyPrice: 5, dayCap: 9, starGood: { 2: 50 } }); const C = w.admin(p, "get").comp;
  assert.deepStrictEqual([C.bookFeed, C.honeyDays, C.honeyPrice, C.dayCap, [...C.starGood]], [4, 2, 5, 9, [0, 5, 50]]); assert.strictEqual(openB(w, p).comp.dieMs, 20 * HR);
  w.admin(p, "species", { sp: "Niffler", dropPrice: 77 }); w.admin(p, "preset"); assert.strictEqual(w.admin(p, "get").species.find((x) => x.sp === "Niffler").dropPrice, 20);
  for (const a of ["compCfg", "species", "dropCfg", "preset", "compKill"]) assert.ok(w.admin(w.player(2), a, { sid: 1, sp: "Niffler" }).error, a);
});


// ---------------- v1.14.2 ออกเกมตอนเกาะบ่า · วางใหม่ตอนเปลี่ยนชุด ----------------
test("v1.14.2 เกาะบ่าแล้วออกเกม / เซิร์ฟดับ = อยู่ในสมุด เข้าใหม่ไม่ขึ้นบ่าเอง · กดพาออกมา = ขึ้นบ่า", () => {
  const w = makeWorld({ raise: raiseOf({ comp: { acc1: petOf({ out: true, perch: true }) } }) }), p = w.player(1); hello(w, p); w.tick();
  assert.deepStrictEqual([p.perch, openB(w, p).comp.out], [null, false], "เซิร์ฟดับตอนเกาะบ่า");
  bact(w, p, { type: "toggle" }); assert.ok(p.perch);
  w.fire("chatCommand", p, "/petcheck", "petcheck"); assert.ok(p.chat.some((l) => /on shoulder/.test(l)), p.chat.join("\n"));
  w.fire("playerDisconnected", p); assert.strictEqual(p.perch, null);
  const p2 = w.player(5); p2.accountId = "acc1"; hello(w, p2); w.clock.t += 60000; w.tick(); w.tick();
  assert.deepStrictEqual([p2.perch, openB(w, p2).comp.out], [null, false]);
  bact(w, p2, { type: "toggle" }); assert.ok(p2.perch);
  const ghost = { id: 1, accountId: "acc1", setPerch() {} }; w.fire("playerDisconnect", ghost);
  assert.strictEqual(openB(w, p2).comp.out, true, "ตัวเก่าหลุดทีหลัง ไม่เก็บสัตว์ของคนที่เข้าใหม่แล้ว");
});
test("v1.14.2 เปลี่ยนหน้าตา / ชุดตอนเกาะบ่า = เอาลงแล้ววางใหม่สีเดิม · ไม่ได้เกาะ / เก็บระหว่างรอ = ไม่ทำอะไร", () => {
  const w = makeWorld({ rollColor: "Blue", raise: raiseOf({ comp: { acc1: petOf({ perch: true, color: "Blue" }) } }) }), p = w.player(1); out(w, p);
  const seen = []; const set = p.setPerch; p.setPerch = function (v) { seen.push(v && v.color); set.call(this, v); };
  w.runTimeouts(); w.fire("playerAppearanceChanged", p, {}, 1); w.runTimeouts(); assert.deepStrictEqual(seen, [null]); w.tick(); assert.deepStrictEqual(seen, [null], "ระหว่างรอ ไม่วางซ้ำ");
  w.runTimeouts(); assert.deepStrictEqual(seen, [null, "Blue"]); assert.strictEqual(p.perch.shoulder, "right");
  w.fire("playerAppearanceChanged", p, {}, 2); w.runTimeouts(); bact(w, p, { type: "toggle" }); w.runTimeouts(); assert.strictEqual(p.perch, null, "เก็บเข้าสมุดระหว่างรอ = ไม่ขึ้นบ่าเอง");
  const n = seen.length; w.fire("playerAppearanceChanged", p, {}, 3); w.runTimeouts(); w.runTimeouts(); assert.strictEqual(seen.length, n);
});
// ---------------- v1.18.0 ที่คั่นหนังสือ ----------------
test("v1.18.0 คั่นหน้า: จำตามตัวละคร ออกเกมแล้วเข้าใหม่ยังอยู่ · แยกคน · กดเอาออก / ค่าเพี้ยน = ไม่คั่น", () => {
  const w = makeWorld({ raise: raiseOf({ comp: { acc1: petOf({}) } }) }), p = w.player(1), q = w.player(2); hello(w, p); hello(w, q);
  assert.strictEqual(openB(w, p).mark, 0);
  const n = p.events.length; bact(w, p, { type: "mark", page: 10 }); assert.strictEqual(p.events.length, n, "คั่นหน้าไม่ต้องวาดสมุดใหม่");
  assert.deepStrictEqual([openB(w, p).mark, openB(w, q).mark], [10, 0]);
  w.fire("playerDisconnected", p); const p2 = w.player(9); p2.accountId = "acc1"; hello(w, p2); assert.strictEqual(openB(w, p2).mark, 10);
  bact(w, p2, { type: "mark", page: 16 }); assert.strictEqual(openB(w, p2).mark, 16, "หน้าบันทึก = หน้าสุดท้าย");
  for (const bad of [0, 17, -1, 2.5, "x", null, undefined]) { bact(w, p2, { type: "mark", page: 3 }); bact(w, p2, { type: "mark", page: bad }); assert.strictEqual(openB(w, p2).mark, 0, String(bad)); }
});
// ---------------- v1.19.0 สั่งสัตว์โจมตี ----------------
function fight(o = {}, wo = {}) {
  const w = makeWorld({ host: true, perms: ADMIN, raise: raiseOf({ comp: { acc1: petOf({ sp: "Hippogriff", name: "ลม", ...o }) } }), ...wo }), p = w.player(1), q = w.player(2); hello(w, q);
  q.at.x = 800; q.hp = 200; q.setHealth = (v) => { q.hp = v; }; out(w, p);
  const b = w.beastsMade[w.beastsMade.length - 1]; b.calls.length = 0;
  return { w, p, q, b, go: (d = { x: 1, y: 0 }) => w.clientHandlers["pets:attack"](p, JSON.stringify(d)), near: () => { b.position = { x: q.at.x - 150, y: q.at.y, z: 0 }; }, last: (x) => (w.notes(x).pop() || {}).msg || "" };
}
test("v1.19.0 โจมตี: วิ่งหาเป้า → ท่าขู่ → หักเลือด 5% → กลับมาตามเจ้าของ · เสียความอิ่ม · พัก 20 วิ", () => {
  const f = fight(), { w, p, q, b } = f; f.go();
  assert.deepStrictEqual(b.calls, [["follow", 2]]); assert.match(f.last(q), /พุ่งเข้าใส่คุณ/); w.runTimeouts(); assert.strictEqual(q.hp, 200, "ยังไปไม่ถึง");
  f.near(); w.runTimeouts(); assert.deepStrictEqual(b.calls.pop(), ["react", "intimidate"]); w.runTimeouts(); assert.strictEqual(q.hp, 190); assert.match(f.last(q), /โจมตีคุณ/);
  w.runTimeouts(); assert.deepStrictEqual(b.calls.pop(), ["follow", 1]); assert.strictEqual(openB(w, p).comp.g.feed, 75);
  w.clock.t += 5000; f.go(); assert.match(f.last(p), /พักอยู่ อีก 15 วินาที/); w.clock.t += 15000; q.at.x = 1400; f.go(); assert.deepStrictEqual(b.calls.pop(), ["follow", 2]);
  w.fire("chatCommand", p, "/petcheck", "petcheck"); assert.ok(p.chat.some((l) => /Attack: on · key n · ลม hits 5%.*hit 5%/.test(l)), p.chat.join("\n"));
});
test("v1.19.0 แรงตาม Lv + ดาว สูงสุด 15% · เหลือเลือด 1 เสมอ · ตัวเล็กแค่ขู่", () => {
  const hit = (o, hp) => { const f = fight(o); f.q.hp = hp; f.go(); f.near(); for (let i = 0; i < 3; i++) f.w.runTimeouts(); return f; };
  assert.strictEqual(hit({ star: 3, xp: 1e6 }, 200).q.hp, 170); assert.strictEqual(hit({ star: 3 }, 200).q.hp, 182);
  const god = fight(); god.q.damageTakenMultiplier = 0; god.go(); god.near(); for (let i = 0; i < 3; i++) god.w.runTimeouts(); assert.strictEqual(god.q.hp, 200, "อมตะ = ไม่เสียเลือด");
  assert.strictEqual(hit({}, 4).q.hp, 1); assert.strictEqual(hit({}, 1).q.hp, 1);
  const s = hit({ sp: "Puffskein" }, 200); assert.strictEqual(s.q.hp, 200); assert.match(s.last(s.q), /ขู่คุณ/);
});
test("v1.19.0 สั่งไม่ได้: เล็งไม่โดน ไกลไป คนละที่ หมดสติ หิว ป่วย อยู่ในสมุด ปิดระบบ · ไม่เสียความอิ่ม", () => {
  const no = (o, set, re) => { const f = fight(o); set(f); f.b.calls.length = 0; const feed = f.p.events.length; f.go(); assert.match(f.last(f.p), re); assert.ok(!f.b.calls.some((c) => c[0] === "follow" && c[1] === 2), String(re)); };
  const aim = /ไม่มีใครอยู่ตรงที่เล็ง/;
  no({}, (f) => { f.q.at = { ...f.q.at, x: -800 }; }, aim); no({}, (f) => { f.q.at.x = 1600; }, aim); no({}, (f) => { f.q.at.areaId = "Dungeon"; }, aim); no({}, (f) => { f.q.hp = 0; }, aim);
  no({}, (f) => { f.w.apis["sixski-hud"] = { isDown: (x) => x.id === 2 }; }, aim); no({}, (f) => { f.w.apis["sixski-hud"] = { isDown: (x) => x.id === 1 }; }, /หมดสติ/);
  no({ g: { feed: 15, play: 60, brush: 60 } }, () => {}, /หิวเกินไป/); no({ happy: 10 }, () => {}, /ป่วย/); no({}, (f) => bact(f.w, f.p, { type: "toggle" }), /พาสัตว์ออกมา/); no({}, (f) => bact(f.w, f.p, { type: "perch" }), /ลงเดินก่อน/);
  no({}, (f) => { f.w.admin(f.p, "compCfg", { atkOn: false }); assert.strictEqual(f.p.events.filter(([e]) => e === "pets:config").pop()[1].atkKey, ""); }, /ปิดอยู่/);
});
test("v1.19.0 ระหว่างโจมตี: เป้าหนี = เลิกแล้วกลับ · เป้าออกเกม · เก็บเข้าสมุด = หยุด ไม่หักเลือด · ห่างเจ้าของไม่ถูกเก็บ", () => {
  let f = fight(); f.go(); f.b.position = { x: 1400, y: 0, z: 0 }; f.q.at.x = 2200; f.w.clock.t += 4000; f.w.tick(); assert.strictEqual(openB(f.w, f.p).comp.out, true, "ไม่ถูกเก็บเพราะห่าง");
  f.w.clock.t += 4100; f.w.runTimeouts(); assert.match(f.last(f.p), /ตามเป้าหมายไม่ทัน/); assert.deepStrictEqual(f.b.calls.pop(), ["follow", 1]); f.w.clock.t += 4000; f.w.tick(); assert.strictEqual(openB(f.w, f.p).comp.out, true, "มีเวลาวิ่งกลับ");
  f = fight(); f.go(); f.w.players.splice(1, 1); f.near(); f.w.runTimeouts(); assert.deepStrictEqual(f.b.calls.pop(), ["follow", 1]);
  f = fight(); f.go(); f.near(); f.w.runTimeouts(); bact(f.w, f.p, { type: "toggle" }); for (let i = 0; i < 4; i++) f.w.runTimeouts(); assert.strictEqual(f.q.hp, 200);
  f = fight(); f.go(); f.near(); f.w.runTimeouts(); f.q.at.x = 3000; f.w.runTimeouts(); assert.strictEqual(f.q.hp, 200); assert.match(f.last(f.p), /พลาดเป้า/);
});
test("v1.19.0 แอดมินตั้งค่า: ชนิดที่ตีได้ ความแรง ปุ่ม · ไม่มีสิทธิ์แก้ไม่ได้ · /petattack ถามทิศจากเกม", () => {
  const f = fight({ sp: "Puffskein" }), { w, p, q } = f; w.admin(p, "compCfg", { atkSp: { Puffskein: true }, atkPct: 10, atkRangeM: 999 });
  const C = w.admin(p, "get").comp; assert.deepStrictEqual([C.eggSp.find((e) => e.sp === "Puffskein").hurt, C.atkPct, C.atkRangeM], [true, 10, 50]);
  w.fire("chatCommand", p, "/petattack", "petattack"); assert.strictEqual(p.events.pop()[0], "pets:aim");
  f.go({}); f.near(); for (let i = 0; i < 3; i++) w.runTimeouts(); assert.strictEqual(q.hp, 180, "อ่านกล้องไม่ได้ = ใช้ทิศที่ตัวหัน");
  assert.ok(w.admin(p, "settings", { atkKey: "z" }).error); assert.ok(w.admin(p, "settings", { atkKey: "f" }).error); w.admin(p, "settings", { atkKey: "k" }); assert.strictEqual(p.events.filter(([e]) => e === "pets:config").pop()[1].atkKey, "k");
  assert.ok(w.admin(q, "compCfg", { atkPct: 90 }).error);
});
console.log(`\n${pass}/${pass + fail} ผ่าน`);
process.exit(fail ? 1 : 0);
