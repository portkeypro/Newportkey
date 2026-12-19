// เทสจำลองเซิร์ฟ ArcaneMP สำหรับ sixski-pets/server/main.js (v1.4.0 รูปสัตว์)
// รัน: node sixski-pets/test/server.test.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const RES_DIR = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(RES_DIR, "server", "main.js"), "utf8");
const SPECIES = ["Puffskein", "Niffler", "Kneazle", "Mooncalf", "Diricawl", "Fwooper", "Jobberknoll", "Phoenix", "Hippogriff", "Thestral", "Graphorn", "Unicorn"];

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
    take: () => true, canAdd: () => ({ ok: true }),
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
  const handlers = {}, clientHandlers = {}, timeouts = [], logs = [], warns = [];
  const bagApi = makeBag();
  const apis = { Portkey_Bag: bagApi };
  const noop = new Proxy(function () {}, { get: () => noop, apply: () => undefined });
  const players = [];
  const ctx = {
    require, process, JSON, Math, Number, String, Object, Array, Date, Map, Set, Error, Promise, RegExp,
    __dirname: path.join(dir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => warns.push(a.join(" ")), error: (...a) => warns.push(a.join(" ")) },
    setInterval: () => 1, clearInterval: () => {},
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
    const p = { id, accountId: `acc${id}`, nickname: `P${id}`, chat: [], events: [], sendChat(m) { this.chat.push(m); }, emit(ev, d) { this.events.push([ev, JSON.parse(d)]); },
      location: () => ({ x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }) };
    players.push(p); return p;
  };
  return { root, bagApi, logs, warns, fire, clientHandlers, player };
}

let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e.stack.split("\n").slice(0, 3).join("\n    ")}`); } }

console.log("sixski-pets server");

test("มีไฟล์รูปครบ 12 ชนิด และเป็น webp 256x256", () => {
  for (const s of SPECIES) {
    const f = path.join(RES_DIR, "ui", "img", `pet_${s.toLowerCase()}.webp`);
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
    assert.strictEqual(w.bagApi.catalog[`pet_adult_${s.toLowerCase()}`].image, url, s);
    assert.ok(w.bagApi.catalog[`pet_baby_${s.toLowerCase()}`].icon, "ยังมีอีโมจิสำรอง");
  }
  assert.strictEqual(w.bagApi.catalog.pet_food.image, undefined);
  assert.ok(w.logs.some((l) => /v1\.4\.0 ready .* pictures 12 /.test(l)), w.logs.join("\n"));
  assert.deepStrictEqual(w.warns.filter((x) => !/sixski-admin/.test(x)), []);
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
  assert.strictEqual(shop[1].sell.length, 12);
  assert.ok(shop[1].sell.every((x) => x.img.endsWith(".webp")));
});

test("/petcheck บอก Pictures: 12/12 (ใครก็พิมพ์ได้)", () => {
  const w = makeWorld(), p = w.player(2);
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.some((m) => m === "[pets] Pictures: 12/12"), p.chat.join("\n"));
  assert.ok(p.chat.some((m) => /sixski-pets v1\.4\.0 · Bag OK · items OK/.test(m)), p.chat.join("\n"));
  const n = p.events.find(([e]) => e === "pets:notify"); assert.strictEqual(n[1].msg, "Pictures: 12/12");
});

test("/petcheck บอกชื่อตัวที่ไม่มีรูป", () => {
  const w = makeWorld({ dropImg: ["pet_unicorn.webp", "pet_phoenix.webp"] }), p = w.player(3);
  w.fire("chatCommand", p, "/petcheck", "petcheck");
  assert.ok(p.chat.includes("[pets] Pictures: 10/12 - no picture: phoenix, unicorn"), p.chat.join("\n"));
});

test("/pet ยังต้องมีสิทธิ์เหมือนเดิม", () => {
  const w = makeWorld(), p = w.player(4);
  w.fire("chatCommand", p, "/pet list", "pet");
  const n = p.events.find(([e]) => e === "pets:notify"); assert.strictEqual(n[1].ok, false);
});

console.log(`\n${pass}/${pass + fail} ผ่าน`);
process.exit(fail ? 1 : 0);
