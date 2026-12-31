// v0.3.22 ทดสอบชุดประจำบ้าน (จำลอง gear / inventory ของเกม)
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");

const SRC = path.join(__dirname, "..");

// v0.3.28 จำลอง hmp-houses: เก็บบ้านต่อตัวละคร และจดทุกคำสั่ง
const HOUSES_MOCK = {
  calls: [], byChar: new Map(),
  membership: {
    async get(t) { const k = typeof t === "number" ? t : t.cid; const h = HOUSES_MOCK.byChar.get(k); return h ? { house: h } : null; },
    async set(t, h) { HOUSES_MOCK.calls.push(["set", typeof t === "number" ? t : t.cid, h]); HOUSES_MOCK.byChar.set(typeof t === "number" ? t : t.cid, h); return { house: h }; },
    async clear(t) { const k = typeof t === "number" ? t : t.cid; HOUSES_MOCK.calls.push(["clear", k]); return HOUSES_MOCK.byChar.delete(k); },
  },
};
function loadServer(opts = {}) {
  // คัดลอก resource ไปไว้ในโฟลเดอร์ชั่วคราว ข้อมูลจะได้ไม่ปนกับของจริง
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "dorm-"));
  const res = path.join(root, "resources", "Portkey_Dormitory");
  fs.mkdirSync(path.join(res, "server"), { recursive: true });
  fs.copyFileSync(path.join(SRC, "package.json"), path.join(res, "package.json"));
  for (const f of fs.readdirSync(path.join(SRC, "server"))) fs.copyFileSync(path.join(SRC, "server", f), path.join(res, "server", f));
  const handlers = { on: {}, onClient: {} };
  const mod = { exports: {} };
  const timers = [];
  const ctx = {
    require, module: mod, console: { log() {}, warn() {}, error() {} },
    __dirname: path.join(res, "server"), process, Buffer,
    setTimeout: (fn) => { timers.push(fn); return 0; }, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
    Date, Math, JSON, Number, String, Map, Set, Array, Object, RegExp, Error, Promise,
    Events: { on: (n, fn) => { (handlers.on[n] ||= []).push(fn); }, onClient: (n, fn) => { handlers.onClient[n] = fn; } },
    Exports: { get: (r, n) => (opts.exports && opts.exports[r]) || null, register() {} },
    Chat: { sendToPlayer() {} }, PlayerManager: { getAll: () => [] }, Fx: undefined,
    Imports: { get: (n) => (n === "hmp-houses" ? HOUSES_MOCK : n === "hmp-core" ? { characters: { active: (p) => (p && p.cid ? { id: p.cid, name: p.chName } : null) } } : null) },
    InventoryCatalog: { list: () => (opts.catalog || ["Outfit_001_Gryf", "Back_002_Gryf", "Outfit_001_Basic", "Wand_Oak", "Jacket1_Common"]).map((itemId) => ({ itemId })) },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(res, "server", "main.js"), "utf8"), ctx);
  const runTimers = () => { for (const fn of timers.splice(0)) { try { fn(); } catch { /* ไม่เป็นไร */ } } };
  return { m: mod.exports, handlers, root, runTimers };
}

function gearPlayer(name, gender = "male") {
  const inv = new Map(), worn = {};
  const p = {
    id: 1, nickname: name, accountId: "acc-" + name, gender, cid: name.length * 100, emit() {}, sendChat() {},
    inventory: {
      give(id, n, o, cb) { inv.set(id, (inv.get(id) || 0) + n); cb(null, {}); },
      remove(id, n, o, cb) { inv.set(id, Math.max(0, (inv.get(id) || 0) - n)); cb(null); },
      waitForRevision: async () => {},
    },
    gear: {
      slots: () => ["Outfit", "Back"],
      available: (slot) => [...inv.entries()].filter(([id, n]) => n > 0 && id.toLowerCase().startsWith(slot.toLowerCase() + "_")).map(([itemId]) => ({ itemId })),
      equipped: () => ({ ...worn }),
      equip(id, o, cb) { worn[id.split("_")[0]] = { itemId: id }; cb(null); },
      unequip(slot, cb) { delete worn[slot]; cb(null); },
    },
  };
  return { p, inv, worn };
}
const flush = () => new Promise((r) => setImmediate(r));
// v0.3.35 งานที่รอเวลา (ล้างบ้านก่อนแล้วค่อยเปลี่ยนชุด) ให้ทำจนหมด
async function settle(runTimers) { for (let i = 0; i < 5; i++) { await flush(); await flush(); runTimers(); } await flush(); await flush(); }

test("ได้บ้าน: ใส่ชุดของบ้าน และจดชิ้นที่ให้ไว้", async () => {
  const { m } = loadServer();
  m._outfits().School.M = { Outfit: "Outfit_001_Gryf", Back: "Back_002_Gryf" };
  const { p, worn } = gearPlayer("harry");
  m._online().add(p);
  m._records()["acc-harry"] = { name: "harry", house: "Gryffindor", at: 1 };
  m.outfitOnSorted(p, "Gryffindor");
  await flush(); await flush();
  assert.equal(worn.Outfit.itemId, "Outfit_001_Gryf");
  assert.equal(worn.Back.itemId, "Back_002_Gryf");
  assert.deepEqual([...m._records()["acc-harry"].gave].sort(), ["Back_002_Gryf", "Outfit_001_Gryf"]);
});

test("ล้างบ้านตอนออนไลน์: ถอดและเอาชุดบ้านคืน แล้วใส่ชุดไม่มีบ้าน", async () => {
  const { m, runTimers } = loadServer();
  m._outfits().School.F = { Outfit: "Outfit_001_Gryf" };
  m._outfits().None.F = { Outfit: "Outfit_009_Plain" };
  const { p, inv, worn } = gearPlayer("hermione", "female");
  m._online().add(p);
  m._records()["acc-hermione"] = { name: "hermione", house: "Gryffindor", at: 1 };
  m.outfitOnSorted(p, "Gryffindor");
  await flush(); await flush();
  m.resetRecord("acc-hermione");
  await settle(runTimers);
  assert.equal(worn.Outfit.itemId, "Outfit_009_Plain");
  assert.equal(inv.get("Outfit_001_Gryf"), 0, "ชุดบ้านเดิมต้องถูกเอาออกจากกระเป๋า");
});

test("ล้างบ้านตอนออฟไลน์: เปลี่ยนชุดตอนเข้าเกมครั้งหน้า", async () => {
  const { m, handlers, runTimers } = loadServer();
  m._outfits().None.M = { Outfit: "Outfit_009_Plain" };
  m._records()["acc-ron"] = { name: "ron", house: "Gryffindor", at: 1, gave: ["Outfit_001_Gryf"] };
  m.resetRecord("acc-ron");
  assert.deepEqual([...m._pending()["acc-ron"].remove], ["Outfit_001_Gryf"]);
  const { p, inv, worn } = gearPlayer("ron");
  inv.set("Outfit_001_Gryf", 1); worn.Outfit = { itemId: "Outfit_001_Gryf" };
  for (const fn of handlers.on.playerConnect) fn(p);
  await settle(runTimers);
  assert.equal(worn.Outfit.itemId, "Outfit_009_Plain");
  assert.equal(inv.get("Outfit_001_Gryf"), 0);
  assert.equal(m._pending()["acc-ron"], undefined);
});

test("ไม่ได้ตั้งชุดของบ้าน: ไม่แตะชุดผู้เล่น", async () => {
  const { m } = loadServer();
  const { p, worn } = gearPlayer("neville");
  m._online().add(p);
  m.outfitOnSorted(p, "Hufflepuff");
  await flush();
  assert.deepEqual(worn, {});
});

test("v0.3.23 รายชื่อชุดทั้งหมดของเกม แยกตามช่อง", () => {
  const { m } = loadServer();
  const g = m._gameGear();
  assert.deepEqual([...g.Outfit], ["Jacket1_Common", "Outfit_001_Basic", "Outfit_001_Gryf"]);
  assert.deepEqual([...g.Back], ["Back_002_Gryf"]);
  assert.equal(g.Head.length, 0);
});

test("v0.3.28 ล้างผลตอนออนไลน์: ล้างบ้านใน hmp-houses ด้วย", async () => {
  const { m } = loadServer();
  HOUSES_MOCK.calls.length = 0;
  const { p } = gearPlayer("luna");
  m._online().add(p);
  HOUSES_MOCK.byChar.set(p.cid, "ravenclaw");
  m._records()["acc-luna"] = { name: "luna", house: "Ravenclaw", at: 1 };
  m.resetRecord("acc-luna");
  await flush(); await flush();
  assert.deepEqual(HOUSES_MOCK.calls.at(-1), ["clear", p.cid]);
});

test("v0.3.28 เข้าเกม: บ้านใน hmp-houses ไม่ตรง = ตั้งให้ตรงกับผลคัดสรร", async () => {
  const { m } = loadServer();
  HOUSES_MOCK.calls.length = 0;
  const { p } = gearPlayer("cedric");
  m._online().add(p);
  HOUSES_MOCK.byChar.set(p.cid, "gryffindor");
  m._records()["acc-cedric"] = { name: "cedric", house: "Hufflepuff", at: 1 };
  await m._houseSyncNow(p, false);
  assert.deepEqual(HOUSES_MOCK.calls.at(-1), ["set", p.cid, "hufflepuff"]);
  assert.equal(m._records()["acc-cedric"].cid, p.cid);
  assert.equal(m._records()["acc-cedric"].name, "cedric", "ไม่รู้ชื่อตัวละคร = ชื่อเดิม");
  p.chName = "Cedric Diggory"; await m._houseSyncNow(p, false);   // v0.7.0 คนที่คัดไปแล้ว ชื่อเปลี่ยนตามตัวละครตอนเข้าเกม
  assert.equal(m._records()["acc-cedric"].name, "Cedric Diggory"); assert.equal(m._records()["acc-cedric"].acc, "cedric"); assert.equal(m._records()["acc-cedric"].house, "Hufflepuff");
});

test("v0.3.31 ออกจากโหมดลองชุด: ใส่ชุดเดิมคืน และเอาชิ้นที่ลองออกจากกระเป๋า", async () => {
  const { m } = loadServer();
  const { p, inv, worn } = gearPlayer("luna", "female");
  m._online().add(p);
  inv.set("Outfit_001_Basic", 1); worn.Outfit = { itemId: "Outfit_001_Basic" };
  const snap = m._trySnapOf(p);
  if (await m._wear(p, "Outfit_001_Gryf")) snap.gave.add("Outfit_001_Gryf");
  if (await m._wear(p, "Back_002_Gryf")) snap.gave.add("Back_002_Gryf");
  assert.equal(worn.Outfit.itemId, "Outfit_001_Gryf");
  m._tryRestore(p);
  await flush(); await flush(); await flush();
  assert.equal(worn.Outfit.itemId, "Outfit_001_Basic");
  assert.equal(worn.Back, undefined);
  assert.equal(inv.get("Outfit_001_Gryf"), 0);
  assert.equal(inv.get("Back_002_Gryf"), 0);
  assert.equal(inv.get("Outfit_001_Basic"), 1);
});

test("v0.3.31 ล้างผล: ถอดชุดนักเรียนที่มีอยู่ก่อนแล้วด้วย (ไม่ใช่แค่ชิ้นที่ให้ไป)", async () => {
  const { m, runTimers } = loadServer();
  m._outfits().School.M = { Outfit: "Outfit_001_Gryf", Back: "Back_002_Gryf" };
  const { p, inv, worn } = gearPlayer("ron");
  m._online().add(p);
  inv.set("Outfit_001_Gryf", 1); inv.set("Back_002_Gryf", 1);   // มีอยู่แล้ว (เช่น ได้มาตอนลองชุด)
  m._records()["acc-ron"] = { name: "ron", house: "Gryffindor", at: 1 };
  m.outfitOnSorted(p, "Gryffindor");
  await flush(); await flush();
  assert.equal(m._records()["acc-ron"].gave.length, 0);
  m.resetRecord("acc-ron");
  await settle(runTimers);
  assert.equal(worn.Outfit, undefined);
  assert.equal(worn.Back, undefined);
});

test("v0.3.32 ออกจากคิว: เอาออกจากคิว และไม่วนกลับมาอีก", () => {
  const { m } = loadServer();
  const { p } = gearPlayer("neville");
  const sent = []; p.emit = (n) => sent.push(n);
  m._online().add(p);
  m._queue().push(p);
  assert.equal(m.leaveQueue(p, false), true);
  assert.equal(m._queue().length, 0);
  assert.ok(sent.includes("dorm:left"));
  assert.equal(m.leaveQueue(p, false), false);
});

test("v0.3.32 ชุดเริ่มต้น: ยังไม่มีบ้าน ได้ชุดไม่มีบ้านครั้งแรกครั้งเดียว", async () => {
  const { m } = loadServer();
  m._outfits().None.M = { Outfit: "Outfit_001_Basic" };
  const { p, worn } = gearPlayer("dean");
  m._online().add(p);
  m.outfitStarterOnJoin(p);
  await flush(); await flush();
  assert.equal(worn.Outfit.itemId, "Outfit_001_Basic");
  assert.ok(m._starter()["acc-dean"]);
  delete worn.Outfit;
  m.outfitStarterOnJoin(p);   // เข้าเกมรอบสอง: ไม่ใส่ซ้ำ
  await flush(); await flush();
  assert.equal(worn.Outfit, undefined);
});

test("v0.3.32 ชุดเริ่มต้น: มีบ้านแล้วไม่แตะ · ล้างผลแล้วลบบันทึก", async () => {
  const { m } = loadServer();
  m._outfits().None.M = { Outfit: "Outfit_001_Basic" };
  const { p, worn } = gearPlayer("seamus");
  m._online().add(p);
  m._records()["acc-seamus"] = { name: "seamus", house: "Gryffindor", at: 1 };
  m.outfitStarterOnJoin(p);
  await flush(); await flush();
  assert.equal(worn.Outfit, undefined);
  m._starter()["acc-seamus"] = 1;
  m.resetRecord("acc-seamus");
  assert.equal(m._starter()["acc-seamus"], undefined);
});

test("v0.3.33 ชุดเริ่มต้นจดตามตัวละคร: ลบแล้วสร้างตัวใหม่ในบัญชีเดิม ได้อีกครั้ง", async () => {
  const { m } = loadServer();
  m._outfits().None.M = { Outfit: "Outfit_001_Basic" };
  const { p, worn } = gearPlayer("ginny");
  m._online().add(p);
  m._starter()["acc-ginny"] = { at: 1, cid: 999 };   // ตัวเก่า
  m.outfitStarterOnJoin(p);
  await flush(); await flush();
  assert.equal(worn.Outfit.itemId, "Outfit_001_Basic");
  assert.equal(m._starter()["acc-ginny"].cid, p.cid);
});

test("v0.3.33 ตัวละครใหม่ในบัญชีเดิม: ล้างผลคัดสรรของตัวเก่า", async () => {
  const { m } = loadServer();
  const { p } = gearPlayer("percy");
  m._online().add(p);
  m._records()["acc-percy"] = { name: "percy", house: "Gryffindor", at: 1, cid: 7 };
  m.outfitStarterOnJoin(p);
  await flush(); await flush();
  assert.equal(m._records()["acc-percy"], undefined);
});

test("v0.3.34 ใส่ชุดไม่มีบ้าน: ถอดของเดิมในช่องที่ชุดไม่ได้ตั้ง (เช่น ผ้าคลุมสีน้ำตาล)", async () => {
  const { m } = loadServer();
  m._outfits().None.M = { Outfit: "Outfit_001_Basic" };
  const { p, worn } = gearPlayer("neville");
  worn.Back = { itemId: "Back_Brown_Cloak" };
  m._online().add(p);
  m.outfitStarterOnJoin(p);
  await flush(); await flush();
  assert.equal(worn.Outfit.itemId, "Outfit_001_Basic");
  assert.ok(!worn.Back || !worn.Back.itemId);
});

test("v0.3.35 ล้างผลตอนออนไลน์: ล้างบ้านในเกมก่อน แล้วค่อยเปลี่ยนชุด", async () => {
  const { m, runTimers } = loadServer();
  HOUSES_MOCK.calls.length = 0;
  m._outfits().None.M = { Outfit: "Outfit_009_Plain" };
  const { p, worn } = gearPlayer("dean");
  m._online().add(p);
  worn.Outfit = { itemId: "Outfit_001_Gryf" };
  m._records()["acc-dean"] = { name: "dean", house: "Gryffindor", at: 1 };
  m.resetRecord("acc-dean");
  await flush(); await flush();
  assert.deepEqual(HOUSES_MOCK.calls.at(-1), ["clear", p.cid]);
  assert.equal(worn.Outfit.itemId, "Outfit_001_Gryf", "ยังไม่เปลี่ยนชุดจนกว่าเกมล้างบ้านเสร็จ");
  await settle(runTimers);
  assert.equal(worn.Outfit.itemId, "Outfit_009_Plain");
});

test("v0.3.35 เข้าเกมใหม่: เติมชุดนักเรียนเฉพาะช่องที่ว่าง (ผ้าคลุมหลุด)", async () => {
  const { m, handlers, runTimers } = loadServer();
  m._outfits().School.M = { Outfit: "Outfit_001_Gryf", Back: "Back_002_Gryf" };
  const { p, inv, worn } = gearPlayer("oliver");
  HOUSES_MOCK.byChar.set(p.cid, "gryffindor");
  m._records()["acc-oliver"] = { name: "oliver", house: "Gryffindor", at: 1, gave: ["Outfit_001_Gryf"] };
  inv.set("Outfit_001_Gryf", 1);
  worn.Outfit = { itemId: "Outfit_777_Own" };   // ผู้เล่นเปลี่ยนชุดเอง ต้องไม่ถูกทับ
  for (const fn of handlers.on.playerConnect) fn(p);
  await settle(runTimers);
  assert.equal(worn.Outfit.itemId, "Outfit_777_Own");
  assert.equal(worn.Back.itemId, "Back_002_Gryf");
  assert.ok(m._records()["acc-oliver"].gave.includes("Back_002_Gryf"), "จดชิ้นที่ให้ไว้ เอาคืนตอนล้างบ้าน");
});

// v0.3.46 Portkey_Clothes จำชุดของตัวละครไว้แล้ว (เช่น ตั้งใจถอดผ้าคลุม) = ไม่เติมทับตอนเข้าเกม · ได้บ้านแล้วบอกร้านชุดให้จำชุดใหม่
test("v0.3.46 เข้าเกมใหม่: ร้านชุดจำชุดไว้แล้ว = ไม่เติมผ้าคลุมทับ · ใส่ชุดบ้านให้แล้วบอกร้านชุด", async () => {
  const noted = [];
  const keeps = new Set(["fred"]);
  const clothes = { keepsLook: (p) => keeps.has(p.nickname), noteLook: (p) => noted.push(p.nickname) };
  const { m, handlers, runTimers } = loadServer({ exports: { Portkey_Clothes: clothes } });
  m._outfits().School.M = { Outfit: "Outfit_001_Gryf", Back: "Back_002_Gryf" };
  const { p, inv, worn } = gearPlayer("fred");
  HOUSES_MOCK.byChar.set(p.cid, "gryffindor");
  m._records()["acc-fred"] = { name: "fred", house: "Gryffindor", at: 1, gave: ["Outfit_001_Gryf", "Back_002_Gryf"] };
  inv.set("Outfit_001_Gryf", 1); inv.set("Back_002_Gryf", 1);
  worn.Outfit = { itemId: "Outfit_001_Gryf" };   // ถอดผ้าคลุมไว้เอง
  for (const fn of handlers.on.playerConnect) fn(p);
  await settle(runTimers);
  assert.equal(worn.Back, undefined, "ผ้าคลุมไม่ถูกใส่คืน");
  // คนที่ร้านชุดยังไม่ได้จำชุด = เติมเหมือนเดิม
  keeps.delete("fred");
  for (const fn of handlers.on.playerConnect) fn(p);
  await settle(runTimers);
  assert.equal(worn.Back.itemId, "Back_002_Gryf");
  // ได้บ้าน: ใส่ชุดบ้านแล้วบอกร้านชุดให้จำ
  const g = gearPlayer("ginny");
  m._online().add(g.p);
  m._records()["acc-ginny"] = { name: "ginny", house: "Gryffindor", at: 1 };
  m.outfitOnSorted(g.p, "Gryffindor");
  await flush(); await flush();
  assert.ok(noted.includes("ginny"), JSON.stringify(noted));
});

// v0.3.43 api ให้ Portkey_Clothes: รายชื่อชุดของเกม + ชุดที่ซ่อน (ใช้ร่วมกัน)
test("api: gearCatalog / gearHidden / hideGear / unhideGear", () => {
  const { m } = loadServer();
  const cat = m.api.gearCatalog();
  assert.ok(cat && cat.Outfit.includes("Outfit_001_Gryf") && cat.Back.includes("Back_002_Gryf"));
  assert.ok(!Object.values(cat).flat().includes("Wand_Oak"), "not gear");
  cat.Outfit.push("X"); assert.ok(!m.api.gearCatalog().Outfit.includes("X"), "copy, not the real list");
  assert.equal(JSON.stringify(m.api.gearHidden("M")), JSON.stringify([]));
  assert.equal(m.api.hideGear("M", "Outfit_001_Gryf"), true);
  assert.equal(m.api.hideGear("M", "Outfit_001_Gryf"), false, "already hidden");
  assert.equal(m.api.hideGear("M", "Wand_Oak"), false, "not gear");
  assert.equal(JSON.stringify(m.api.gearHidden("M")), JSON.stringify(["Outfit_001_Gryf"]));
  assert.equal(JSON.stringify(m.api.gearHidden("F")), JSON.stringify([]));
  assert.equal(m.api.unhideGear("M"), 1);
  assert.equal(JSON.stringify(m.api.gearHidden("M")), JSON.stringify([]));
});

test("v0.4.1 ชุดจากม็อด: รู้ช่องเองจากรายชื่อตั้งต้น · ใช้รายชื่อของ Portkey_Clothes เมื่อมี · จำไว้ในไฟล์", () => {
  const cat = ["Outfit_001_Basic", "Varsity_Gryff1_Common", "Varsity_Hog1_Common", "SkullMask_Common", "FlowerCrown_Dark_Common", "NifflerOutfit_Common", "Cape_Z_Common"];
  const a = loadServer({ catalog: cat });
  assert.equal(a.m._slotOf("Varsity_Gryff1_Common"), "Back");
  assert.equal(a.m._slotOf("SkullMask_Common"), "Face");
  assert.equal(a.m._slotOf("Cape_Z_Common"), "");
  assert.deepEqual([...a.m._gameGear().Back].sort(), ["Varsity_Gryff1_Common", "Varsity_Hog1_Common"]);
  // Portkey_Clothes: แอดมินลบ Varsity_Hog1 + เพิ่ม Cape_Z เป็นหมวก
  const slots = { Varsity_Gryff1_Common: "Back", SkullMask_Common: "Face", FlowerCrown_Dark_Common: "Head", NifflerOutfit_Common: "Outfit", Cape_Z_Common: "Head", "bad id": "Back", Wand_X: "Wand" };
  const b = loadServer({ catalog: cat, exports: { Portkey_Clothes: { modSlots: () => slots } } });
  b.m.api.refreshGear();
  assert.equal(b.m._slotOf("Cape_Z_Common"), "Head");
  assert.equal(b.m._slotOf("Varsity_Hog1_Common"), "");
  assert.deepEqual([...b.m._gameGear().Head], ["Cape_Z_Common", "FlowerCrown_Dark_Common"]);
  const f = JSON.parse(fs.readFileSync(path.join(b.root, "data", "Portkey_Dormitory", "modslots.json"), "utf8"));
  assert.equal(f.Cape_Z_Common, "Head"); assert.equal(f["bad id"], undefined); assert.equal(f.Wand_X, undefined);
});

// v0.12.5 ชุดค้างเป็นชุดนอนบนเครื่องผู้เล่น
test("ได้บ้าน: รอเกมเปลี่ยนชุดก่อน แล้วใส่ชุดนักเรียน · อีกรอบถอดแล้วใส่ใหม่", async () => {
  const { m, runTimers } = loadServer();
  m._outfits().School.M = { Outfit: "Outfit_001_Gryf", Back: "Back_002_Gryf" };
  const { p, worn } = gearPlayer("neville");
  const log = []; const eq = p.gear.equip, un = p.gear.unequip;
  p.gear.equip = (id, o, cb) => { log.push("eq:" + id); eq(id, o, cb); };
  p.gear.unequip = (slot, cb) => { log.push("un:" + slot); un(slot, cb); };
  worn.Outfit = { itemId: "Outfit_001_Basic" };
  m._online().add(p);
  m._records()["acc-neville"] = { name: "neville", house: "Gryffindor", at: 1 };
  m.outfitAfterHouse(p, "Gryffindor");
  await flush(); await flush();
  assert.equal(worn.Outfit.itemId, "Outfit_001_Basic", "ยังไม่ใส่ทันที รอเกมเปลี่ยนชุดก่อน");
  await settle(runTimers);
  assert.equal(worn.Outfit.itemId, "Outfit_001_Gryf");
  assert.equal(worn.Back.itemId, "Back_002_Gryf");
  const last = log.slice(-4);
  assert.deepEqual(last, ["un:Outfit", "eq:Outfit_001_Gryf", "un:Back", "eq:Back_002_Gryf"], "รอบสองถอดแล้วใส่ใหม่ทุกชิ้น");
});
test("แอดมิน: ปุ่มใส่ชุดบ้านใหม่ ถอดชุดนอนแล้วใส่ชุดนักเรียน · ออฟไลน์/ไม่มีบ้าน ไม่ทำ", async () => {
  const { m } = loadServer();
  m._outfits().School.M = { Outfit: "Outfit_001_Gryf", Back: "Back_002_Gryf" };
  const { p, worn } = gearPlayer("ron");
  worn.Outfit = { itemId: "Outfit_001_Basic" };
  m._records()["acc-ron"] = { name: "ron", house: "Gryffindor", at: 1 };
  const admin = { id: 9, nickname: "boss", emit() {}, sendChat() {} };
  const r0 = m.ADMIN.rewear(admin, { key: "acc-ron" });
  assert.ok(r0 && r0.error, "ไม่มีสิทธิ์หรือออฟไลน์ = ไม่ทำ");
  assert.equal(worn.Outfit.itemId, "Outfit_001_Basic");
  m._online().add(p);
  const n = await m.rewearSchool(p, true);
  assert.equal(n, 2);
  assert.equal(worn.Outfit.itemId, "Outfit_001_Gryf");
});
