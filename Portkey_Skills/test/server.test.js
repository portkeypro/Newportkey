// เทสจำลองเซิร์ฟ ArcaneMP สำหรับ Portkey_Skills/server/main.js
// รัน: node Portkey_Skills/test/server.test.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const RES_DIR = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(RES_DIR, "server", "main.js"), "utf8");

function makeBag() {
  const catalog = {}, menus = {}, items = {}, msgs = [];
  return {
    catalog, menus, items, msgs, cats: [],
    currency: () => "Sickles",
    ensureCategory(c) { this.cats.push(c.id); return true; },
    registerItem: (id, def) => { if (!/^[a-z0-9_]{2,40}$/.test(id)) throw new Error(`bad item id ${id}`); catalog[id] = def; return true; },
    registerItemMenu: (id, m) => { menus[id] = m; },
    unregisterItemMenu: (id) => { delete menus[id]; },
    count: (p, id) => items[id] || 0,
    give: (p, id, n = 1) => { items[id] = (items[id] || 0) + n; return { ok: true }; },
    take: (p, id, n = 1) => { if ((items[id] || 0) < n) return false; items[id] -= n; return true; },
    msg: (p, t, ok) => { msgs.push([t, ok]); }, closeBag: () => {},
  };
}

function makeWorld(opts = {}) {
  const root = opts.root || fs.mkdtempSync(path.join(os.tmpdir(), "skills-"));
  const dir = path.join(root, "resources", "Portkey_Skills");
  fs.mkdirSync(path.join(dir, "server"), { recursive: true });
  if (!opts.root || !fs.existsSync(path.join(dir, "package.json"))) fs.copyFileSync(path.join(RES_DIR, "package.json"), path.join(dir, "package.json"));
  fs.copyFileSync(path.join(RES_DIR, "server", "glyphs.json"), path.join(dir, "server", "glyphs.json"));
  if (opts.img) { fs.mkdirSync(path.join(dir, "ui", "img"), { recursive: true }); for (const k of opts.img) fs.writeFileSync(path.join(dir, "ui", "img", `spell_${k}.png`), "x"); }
  if (opts.config) { fs.mkdirSync(path.join(root, "data", "Portkey_Skills"), { recursive: true }); fs.writeFileSync(path.join(root, "data", "Portkey_Skills", "config.json"), JSON.stringify(opts.config)); }
  if (opts.skills) { fs.mkdirSync(path.join(root, "data", "Portkey_Skills"), { recursive: true }); fs.writeFileSync(path.join(root, "data", "Portkey_Skills", "skills.json"), JSON.stringify(opts.skills)); }
  const intervals = [], handlers = {}, clientHandlers = {}, timeouts = [], logs = [], warns = [];
  const bagApi = makeBag();
  const levels = {};   // player.id -> lv
  const chars = {};    // player.id -> { id, name }
  const apis = { "sixski-dungeon": { expOf: (p) => ({ lv: levels[p.id] || 1, exp: 0, need: 100, max: false }) } };
  if (!opts.noBag) apis.Portkey_Bag = bagApi;
  const perms = opts.perms || {};
  const adminLogs = [];
  const heads = opts.heads || [];
  apis["sixski-admin"] = { isHead: (p) => heads.includes(p.accountId), can: (p, perm) => (perms[p.accountId] || []).includes(perm), registerPerms: () => 1, log: (...a) => adminLogs.push(a), sidOf: (p) => p.id,
    registerPage: (def) => { apis["sixski-admin"].page = def; return true; }, unregisterPage: () => true, refreshPage: () => {} };
  let exported = null;
  const players = [];
  const ctx = {
    require, process, JSON, Math, Number, String, Object, Array, Date, Map, Set, Error, Promise, RegExp,
    __dirname: path.join(dir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => warns.push(a.join(" ")), error: (...a) => warns.push(a.join(" ")) },
    setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; }, clearInterval: () => {},
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; }, clearTimeout: () => {},
    Events: { on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); }, onClient: (n, fn) => { clientHandlers[n] = fn; } },
    Exports: { register: (n, api) => { exported = api; }, get: (res) => apis[res] || null },
    Imports: { get: (res) => (res === "hmp-core" ? { characters: { active: (p) => chars[p.id] || null } } : null) },
    PlayerManager: { getAll: () => players },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "Portkey_Skills/server/main.js" });
  const fire = (n, ...a) => (handlers[n] || []).forEach((fn) => fn(...a));
  fire("resourceStart", "Portkey_Skills");
  const player = (id, cid = 100 + id, lv = 1) => {
    const p = { id, accountId: `acc${id}`, nickname: `P${id}`, chat: [], events: [],
      sendChat(m) { this.chat.push(m); }, emit(ev, d) { this.events.push([ev, JSON.parse(d)]); } };
    if (cid) chars[id] = { id: cid, name: `Char${cid}` };
    levels[id] = lv;
    players.push(p); return p;
  };
  const runTimers = () => { let n = 0; while (timeouts.length && n++ < 1000) timeouts.shift()(); };
  const runOne = () => { const fn = timeouts.shift(); if (fn) fn(); };
  const pending = () => timeouts.length;
  const admin = (p, type, data) => apis["sixski-admin"].page.act(p, type, data);
  const state = (p, o) => apis["sixski-admin"].page.state(p, o || {});
  const applies = (p) => p.events.filter(([e]) => e === "pkskills:apply").map(([, d]) => d);
  const lastApply = (p) => { const a = applies(p); return a[a.length - 1]; };
  const notes = (p) => p.events.filter(([e]) => e === "pkskills:notify").map(([, d]) => d);
  const learn = (p, item) => bagApi.menus.pkskills.run(p, item, "learn");
  const dataFile = (n) => JSON.parse(fs.readFileSync(path.join(root, "data", "Portkey_Skills", `${n}.json`), "utf8"));
  return { intervals, apis, runOne, pending, root, bagApi, logs, warns, fire, clientHandlers, player, runTimers, admin, state, applies, lastApply, notes, learn, levels, chars, players, dataFile, adminLogs, get api() { return exported; } };
}

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n    ") : e}`); }
}
const ADMIN = ["Portkey_Skills.skillsGrant", "Portkey_Skills.skillsScroll", "Portkey_Skills.skillsSettings"];

// คาถาเริ่มต้นแบบก่อน v1.8.0 (แอดมินยังตั้งเองได้)
const START = { v180: true, starter: ["basic_cast", "protego", "stupefy", "revelio", "lumos"] };

console.log("Portkey_Skills server");

test("รายการครบ: คาถา 35 · Talent 49 · คัมภีร์ 32 + 49 = 81 ชิ้น", () => {
  const w = makeWorld();
  assert.strictEqual(w.api.spells().length, 35);
  assert.strictEqual(w.api.talents().length, 49);
  assert.strictEqual(Object.keys(w.bagApi.catalog).length, 32 + 49);
  assert.ok(w.bagApi.cats.includes("skills"));
  assert.ok(w.bagApi.catalog.skl_s_avada && w.bagApi.catalog.skl_t_curse_sapper);
  assert.ok(!w.bagApi.catalog.skl_s_basic_cast, "basic cast ไม่มีคัมภีร์");
  // key ไม่ซ้ำ · Talent ที่ต้องมีคาถาก่อน ชี้คาถาที่มีจริง
  const sk = w.api.spells().map((s) => s.key), tk = w.api.talents().map((t) => t.key);
  assert.strictEqual(new Set(sk).size, sk.length); assert.strictEqual(new Set(tk).size, tk.length);
  for (const t of w.api.talents()) { if (t.needs) assert.ok(sk.includes(t.needs), t.key); assert.ok(t.lv >= 3 && t.lv <= 50, t.key); }
  assert.strictEqual(w.api.talents().filter((t) => t.cat === "core").length, 17);
  assert.strictEqual(w.api.talents().filter((t) => t.cat === "dark").length, 10);
});

test("เข้าเกม: ได้แค่คาถาเริ่มต้น คาถาอื่นถูกล็อกกลับ (ล้างเซฟเดิม)", () => {
  const w = makeWorld({ config: START });
  const p = w.player(1);
  w.clientHandlers["pkskills:hello"](p);
  const a = w.lastApply(p);
  assert.deepStrictEqual([...a.lockIds].sort(), ["Spell_Lumos", "Spell_Protego", "Spell_Revelio", "Spell_Stupefy"]);
  assert.ok(a.relockIds.includes("Spell_Accio") && a.relockIds.includes("Spell_AvadaKedavra") && a.relockIds.includes("Spell_Expulso"));
  assert.strictEqual(a.lockIds.length + a.relockIds.length, 34);   // 32 + Alohomora L2, L3
  assert.strictEqual(a.bonusLoadouts, 0);
  assert.strictEqual(a.talents.length, 45);   // 48 - Spell Knowledge 3 (เปิดชุดผ่าน bonusLoadouts)
  assert.ok(a.talents.every((t) => !t.own));
  assert.strictEqual(a.zeroPoints, true);
});

test("ตัวละครยังโหลดไม่เสร็จ: รอแล้วค่อยส่ง", () => {
  const w = makeWorld();
  const p = w.player(2, null);
  w.clientHandlers["pkskills:hello"](p);
  assert.strictEqual(w.applies(p).length, 0);
  // อยู่หน้าเลือกตัวละครนาน (เกิน 60 วิ) ก็ยังรอต่อ
  for (let i = 0; i < 40; i++) w.runOne();
  assert.strictEqual(w.applies(p).length, 0);
  assert.strictEqual(w.pending(), 1);                       // รอแค่ตัวเดียว ไม่ซ้อน
  w.clientHandlers["pkskills:hello"](p);
  assert.strictEqual(w.pending(), 1);
  w.chars[2] = { id: 555, name: "Late" };
  w.runTimers();
  assert.strictEqual(w.applies(p).length, 2);               // ส่งทันที + ส่งซ้ำอีกรอบหลัง 5 วิ
});

test("ออกเกมระหว่างรอ: เลิกรอ", () => {
  const w = makeWorld();
  const p = w.player(3, null);
  w.clientHandlers["pkskills:hello"](p);
  w.players.splice(w.players.indexOf(p), 1); w.fire("playerDisconnect", p);
  w.runTimers();
  assert.strictEqual(w.applies(p).length, 0);
});

test("แถบคาถา: ส่ง barMap + รูป · /skillbar ปิด/เปิด ผูกกับตัวละคร", () => {
  const w = makeWorld({ img: ["accio"] });
  const p = w.player(2, 321);
  w.clientHandlers["pkskills:hello"](p);
  const a = w.lastApply(p);
  assert.strictEqual(a.bar, true);
  assert.strictEqual(a.barMap.accio.en, "Accio");
  assert.match(a.barMap.accio.img, /^fw:\/\/resources\/Portkey_Skills\/ui\/img\/spell_accio\.png$/);
  assert.strictEqual(a.barMap.expulso.img, "");               // ไม่มีไฟล์รูป = ว่าง (ใช้ตัวย่อแทน)
  assert.strictEqual(a.barMap.transformationoverland.key, "transformation"); assert.strictEqual(a.barMap.transformation.key, "altering");  // ชื่อในเกมชนะชื่อที่โชว์
  w.fire("chatCommand", p, "/skillbar", "skillbar");
  assert.strictEqual(w.lastApply(p).bar, false); assert.match(p.chat.at(-1), /แถบคาถาเดิม/);   // v1.23.1 ตอบในแชท
  w.runTimers();
  assert.strictEqual(w.dataFile("skills").byChar["321"].bar, false);
  w.fire("chatCommand", p, "/skillbar", "skillbar");
  assert.strictEqual(w.lastApply(p).bar, true);
  assert.strictEqual(w.bagApi.catalog.skl_s_accio.image, "fw://resources/Portkey_Skills/ui/img/spell_accio.png");
  assert.strictEqual(w.bagApi.catalog.skl_s_bombarda.image, "");
});

test("แอดมินปลดคาถา: ผูกกับตัวละคร ออกแล้วเข้าใหม่ (player id ใหม่) ยังอยู่", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } });
  const adm = w.player(1), p = w.player(2, 777);
  assert.strictEqual(w.admin(adm, "set", { sid: 2, kind: "spell", key: "accio", on: true }), null);
  assert.ok(w.lastApply(p).lockIds.includes("Spell_Accio"));
  assert.ok(w.notes(p).some((n) => /Accio/.test(n.msg)));
  w.runTimers();
  assert.deepStrictEqual(w.dataFile("skills").byChar["777"].spells, ["accio"]);
  // ออกแล้วเข้าใหม่ได้ id 9 แต่ตัวละครเดิม
  w.players.splice(w.players.indexOf(p), 1); w.fire("playerDisconnect", p);
  const again = w.player(9, 777);
  w.clientHandlers["pkskills:hello"](again);
  assert.ok(w.lastApply(again).lockIds.includes("Spell_Accio"));
  // ตัวละครอื่นในบัญชีเดียวกันไม่ได้
  const other = w.player(10, 778); w.clientHandlers["pkskills:hello"](other);
  assert.ok(!w.lastApply(other).lockIds.includes("Spell_Accio"));
});

test("ถอนคาถา: คาถาเริ่มต้น / เกมคุมเอง ถอนไม่ได้", () => {
  const w = makeWorld({ config: START, perms: { acc1: ADMIN } });
  const adm = w.player(1), p = w.player(2);
  w.admin(adm, "set", { sid: 2, kind: "spell", key: "glacius", on: true });
  assert.strictEqual(w.admin(adm, "set", { sid: 2, kind: "spell", key: "glacius", on: false }), null);
  assert.ok(w.lastApply(p).relockIds.includes("Spell_Glacius"));
  assert.match(w.admin(adm, "set", { sid: 2, kind: "spell", key: "protego", on: false }).error, /เริ่มต้น/);
  assert.match(w.admin(adm, "set", { sid: 2, kind: "spell", key: "basic_cast", on: false }).error, /เกมคุมเอง/);
  assert.match(w.admin(adm, "set", { sid: 2, kind: "spell", key: "accio", on: true }) === null ? "ok" : "x", /ok/);
  assert.match(w.admin(adm, "set", { sid: 2, kind: "spell", key: "accio", on: true }).error, /อยู่แล้ว/);
});

test("ไม่มีสิทธิ์: ทำอะไรไม่ได้ และไม่เห็นหน้า", () => {
  const w = makeWorld({ perms: {} });
  const p = w.player(1), q = w.player(2);
  assert.match(w.admin(p, "set", { sid: 2, kind: "spell", key: "accio", on: true }).error, /สิทธิ์/);
  assert.match(w.admin(p, "scroll", { sid: 2, kind: "spell", key: "accio" }).error, /สิทธิ์/);
  assert.match(w.admin(p, "starter", { key: "accio", on: true }).error, /สิทธิ์/);
  assert.strictEqual(w.state(p), null);
  assert.ok(!w.lastApply(q) || !w.lastApply(q).lockIds.includes("Spell_Accio"));
});

test("Talent: แอดมินให้ได้เลย ไม่สนเลเวล · Spell Knowledge เพิ่มชุดคาถา", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } });
  const adm = w.player(1), p = w.player(2, 200, 1);
  assert.strictEqual(w.admin(adm, "set", { sid: 2, kind: "talent", key: "protego_mastery", on: true }), null);
  w.admin(adm, "set", { sid: 2, kind: "talent", key: "spell_knowledge_1", on: true });
  w.admin(adm, "set", { sid: 2, kind: "talent", key: "spell_knowledge_3", on: true });
  const a = w.lastApply(p);
  assert.strictEqual(a.bonusLoadouts, 2);
  assert.ok(a.talents.find((t) => t.key === "protego_mastery").own);
  assert.strictEqual(w.admin(adm, "set", { sid: 2, kind: "talent", key: "protego_mastery", on: false }), null);
  assert.ok(!w.lastApply(p).talents.find((t) => t.key === "protego_mastery").own);
});

test("ให้ทั้งหมวด / ถอนทั้งหมวด", () => {
  const w = makeWorld({ config: START, perms: { acc1: ADMIN } });
  const adm = w.player(1), p = w.player(2);
  assert.match(w.admin(adm, "bulk", { sid: 2, kind: "spell", cat: "damage", on: true }), /5 อัน/);
  assert.match(w.admin(adm, "bulk", { sid: 2, kind: "talent", cat: "dark", on: true }), /10 อัน/);
  assert.match(w.admin(adm, "bulk", { sid: 2, kind: "spell", on: true }), /ให้แล้ว/);
  const a = w.lastApply(p);
  assert.strictEqual(a.relockIds.length, 0);
  assert.strictEqual(a.lockIds.length, 34);
  assert.match(w.admin(adm, "bulk", { sid: 2, kind: "spell", on: false }), /ถอนแล้ว 28 อัน/);  // 32 - 4 คาถาเริ่มต้น
  assert.strictEqual(w.lastApply(p).lockIds.length, 4);   // เหลือคาถาเริ่มต้น
});

test("คัมภีร์คาถา: แอดมินแจก › ผู้เล่นเรียน › ได้คาถา คัมภีร์หาย 1", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } });
  const adm = w.player(1), p = w.player(2);
  assert.match(w.admin(adm, "scroll", { sid: 2, kind: "spell", key: "incendio", count: 2 }), /x2/);
  assert.strictEqual(w.bagApi.items.skl_s_incendio, 2);
  assert.strictEqual(JSON.stringify(w.bagApi.menus.pkskills.list(p, "skl_s_incendio")), JSON.stringify([{ key: "learn", name: "📖 เรียน" }]));
  assert.strictEqual(w.bagApi.menus.pkskills.list(p, "pet_food").length, 0);
  w.learn(p, "skl_s_incendio");
  assert.strictEqual(w.bagApi.items.skl_s_incendio, 1);
  assert.ok(w.lastApply(p).lockIds.includes("Spell_Incendio"));
  // เรียนซ้ำ: ใช้ไม่ได้ คัมภีร์ไม่หาย
  w.learn(p, "skl_s_incendio");
  assert.strictEqual(w.bagApi.items.skl_s_incendio, 1);
  assert.ok(w.notes(p).some((n) => !n.ok && /อยู่แล้ว/.test(n.msg)));
  assert.match(w.admin(adm, "scroll", { sid: 2, kind: "spell", key: "basic_cast" }).error, /ไม่มีคัมภีร์/);
});

test("คัมภีร์ Talent: เลเวลไม่ถึง = ใช้ไม่ได้ · ถึงแล้วได้ · ต้องมีคาถาก่อน", () => {
  const w = makeWorld();
  const p = w.player(2, 300, 22);
  w.bagApi.give(p, "skl_t_bombarda_mastery", 1);
  w.bagApi.give(p, "skl_t_incendio_mastery", 1);
  w.bagApi.give(p, "skl_t_protego_mastery", 1);
  w.learn(p, "skl_t_protego_mastery");                       // ต้อง 40
  assert.strictEqual(w.bagApi.items.skl_t_protego_mastery, 1);
  assert.ok(w.notes(p).some((n) => /เลเวล 40/.test(n.msg)));
  w.learn(p, "skl_t_incendio_mastery");                      // Lv 22 แต่ยังไม่มี Incendio
  assert.strictEqual(w.bagApi.items.skl_t_incendio_mastery, 1);
  assert.ok(w.notes(p).some((n) => /ต้องมีคาถา Incendio/.test(n.msg)));
  w.levels[2] = 40; w.api.grant(p, "spell", "protego");
  w.learn(p, "skl_t_protego_mastery");
  assert.strictEqual(w.bagApi.items.skl_t_protego_mastery, 0);
  assert.ok(w.lastApply(p).talents.find((t) => t.key === "protego_mastery").own);
});

test("คาถาต้องห้าม: Avada Kedavra Mastery ต้องมี Avada Kedavra ก่อน", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } });
  const adm = w.player(1), p = w.player(2, 400, 50);
  w.bagApi.give(p, "skl_t_avada_mastery", 1);
  w.learn(p, "skl_t_avada_mastery");
  assert.strictEqual(w.bagApi.items.skl_t_avada_mastery, 1);
  w.admin(adm, "set", { sid: 2, kind: "spell", key: "avada", on: true });
  w.learn(p, "skl_t_avada_mastery");
  assert.strictEqual(w.bagApi.items.skl_t_avada_mastery, 0);
  assert.ok(w.bagApi.catalog.skl_s_avada.icon === "☠️");
});

test("ตั้งค่าคาถาเริ่มต้น: เพิ่ม Accio = ทุกคนได้ · Stupefy เปิดปิดได้", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } });
  const adm = w.player(1), p = w.player(2);
  assert.strictEqual(w.admin(adm, "starter", { key: "accio", on: true }), null);
  assert.ok(w.lastApply(p).lockIds.includes("Spell_Accio"));
  w.admin(adm, "starter", { key: "stupefy", on: true }); assert.ok(w.lastApply(p).lockIds.includes("Spell_Stupefy"));
  w.admin(adm, "starter", { key: "stupefy", on: false }); assert.ok(w.lastApply(p).relockIds.includes("Spell_Stupefy"));
  w.admin(adm, "zeroPoints", { on: false });
  assert.strictEqual(w.lastApply(p).zeroPoints, false);
});

test("config.json เก่า: คาถาเริ่มต้นเดิมถูกล้างครั้งเดียว (เก็บไว้ใน starterOld) · แก้ชื่อ lock ได้", () => {
  const w = makeWorld({ config: { starter: ["protego"], lockIds: { nab_sack: "Spell_Nabsack" } } });
  const p = w.player(2);
  w.clientHandlers["pkskills:hello"](p);
  const a = w.lastApply(p);
  assert.ok(a.relockIds.includes("Spell_Stupefy") && a.relockIds.includes("Spell_Protego"));
  assert.deepStrictEqual(w.dataFile("config").starterOld, ["protego"]);
  assert.ok(a.relockIds.includes("Spell_Nabsack"));
});

test("v1.9.0 id จริงของ Talent ครบทุกอัน · ค่าที่เกมเดาไม่มีผล", () => {
  const w = makeWorld();
  const p = w.player(2);
  w.clientHandlers["pkskills:hello"](p);
  w.clientHandlers["pkskills:report"](p, JSON.stringify({ policy: true, resolved: { swift: "Talent_Core_DodgeFast", bogus: "x" }, talentIds: ["Talent_Core_DodgeFast"], points: 0, talentsReady: true }));
  w.runTimers();
  // v1.9.0 id จริงอยู่ในโค้ดครบแล้ว ไม่จำค่าที่เดา
  assert.deepStrictEqual(w.dataFile("config").autoTalentIds, {});
  w.clientHandlers["pkskills:hello"](p);
  const T = w.lastApply(p).talents, id = (k) => T.find((t) => t.key === k).id;
  assert.strictEqual(id("swift"), "Talent_Core_DodgeFast"); assert.strictEqual(id("human_demiguise"), "INF_Swift");
  assert.strictEqual(T.find((t) => t.key === "swift").tag, "RPGAbility.Talent.Core.Talent_Core_DodgeFast");
  assert.ok(T.every((t) => t.id)); assert.strictEqual(new Set(T.map((t) => t.id)).size, 45, "id ไม่ซ้ำ");
  assert.ok(!T.some((t) => /^spell_knowledge/.test(t.key)));
});

test("/myskills และ /skillcheck", () => {
  const w = makeWorld({ config: START });
  const p = w.player(2, 500, 7);
  w.fire("chatCommand", p, "/myskills", "myskills");
  assert.ok(p.chat.some((l) => /Char500 · Lv 7/.test(l)));
  assert.ok(p.chat.some((l) => /^คาถา 7\/35/.test(l)));   // 3 เกมคุมเอง + 4 เริ่มต้น
  p.chat.length = 0;
  w.fire("chatCommand", p, "/skillcheck", "skillcheck");
  assert.ok(p.chat[0].startsWith("Portkey_Skills v"));
  assert.ok(p.chat.some((l) => /Character: Char500 \(id 500\)/.test(l)));
  assert.ok(p.chat.some((l) => /Game report: none yet/.test(l)));
  w.clientHandlers["pkskills:report"](p, JSON.stringify({ policy: true, incantations: ["Accio", "Stupefy"], resolved: { swift: "a" }, talentIds: ["a"], points: 0, talentsReady: true, swift: "OK (hold dodge)", repaired: 2, slotData: false }));
  p.chat.length = 0;
  w.fire("chatCommand", p, "/skillcheck", "skillcheck");
  assert.ok(p.chat.some((l) => /Spell policy: OK/.test(l)));
  assert.ok(p.chat.some((l) => /matched 1\/45/.test(l)));
  assert.ok(p.chat.some((l) => /Swift: NOT LEARNED.*OK \(hold dodge\).*re-added 2/.test(l))); assert.ok(p.chat.some((l) => /slot data from game/.test(l)));
  assert.ok(p.chat.some((l) => /Talent points: 0/.test(l)));
});

test("v1.1.0 ส่งชื่อคาถาที่มี + คาถาที่วางช่องได้ (ไม่รวมคาถาพื้นฐาน)", () => {
  const w = makeWorld({ config: START });
  const p = w.player(2);
  w.clientHandlers["pkskills:hello"](p);
  const a = w.lastApply(p);
  assert.strictEqual(JSON.stringify([...a.ownNames].sort()), JSON.stringify(["Lumos", "Protego", "Revelio", "Stupefy"]));
  assert.strictEqual(JSON.stringify(a.slotNames), JSON.stringify(["Lumos"]));
});

test("v1.2.0 config เก่า: ค่าที่เคยเดาใน talentIds ย้ายไป autoTalentIds · talentIds ที่แอดมินใส่เองชนะ", () => {
  const w = makeWorld({ config: { talentIds: { swift: "Wrong_Guess", headache: "Old" } } });
  const p = w.player(2);
  w.clientHandlers["pkskills:hello"](p);
  let T = w.lastApply(p).talents;
  assert.strictEqual(T.find((t) => t.key === "swift").id, "Talent_Core_DodgeFast");
  const c = w.dataFile("config");
  assert.deepStrictEqual(c.autoTalentIds, {}); assert.strictEqual(Object.keys(c.talentIds).length, 0); assert.strictEqual(c.v120, true);
  const w2 = makeWorld({ config: { v120: true, talentIds: { swift: "Manual_Swift" } } });
  const q = w2.player(3); w2.clientHandlers["pkskills:hello"](q);
  assert.strictEqual(w2.lastApply(q).talents.find((t) => t.key === "swift").id, "Manual_Swift");
});

test("/skillids: โชว์ชื่อคาถาและ Talent ของเกมในแชท", () => {
  const w = makeWorld();
  const p = w.player(2);
  w.fire("chatCommand", p, "/skillids", "skillids");
  assert.ok(/กำลังขอข้อมูล/.test(p.chat[0]));
  assert.ok(w.lastApply(p), "ขอข้อมูลจากเกมเอง");
  w.runTimers();
  assert.ok(p.chat.some((l) => /ยังไม่มีข้อมูล/.test(l)));
  p.chat.length = 0;
  const tn = Array.from({ length: 56 }, (_, i) => `Talent_${i}=Name ${i}`);
  w.clientHandlers["pkskills:report"](p, JSON.stringify({ policy: true, incantations: ["Accio", "Stupefy"], talentIds: tn.map((x) => x.split("=")[0]), talentNames: tn, slots: { cleared: 2, filled: 1 } }));
  w.fire("chatCommand", p, "/skillids", "skillids"); w.runTimers();
  assert.ok(p.chat.some((l) => /spells the game knows \(2\)/.test(l)));
  assert.ok(p.chat.some((l) => l === "Accio, Stupefy"));
  assert.ok(p.chat.some((l) => /game talents \(56\)/.test(l)));
  assert.strictEqual(p.chat.filter((l) => /Talent_\d+=Name/.test(l)).length, 10);   // 56 / 6 ต่อบรรทัด
  p.chat.length = 0;
  w.fire("chatCommand", p, "/skillcheck", "skillcheck");
  assert.ok(p.chat.some((l) => /slots cleared 2 · filled 1/.test(l)));
  for (const [setKeys, re] of [["ok", /5-8: blocked \(wheel only\)/], ["not supported", /5-8: NOT BLOCKED \(not supported\)/]]) {
    p.chat.length = 0; w.clientHandlers["pkskills:report"](p, JSON.stringify({ policy: true, setKeys }));
    w.fire("chatCommand", p, "/skillcheck", "skillcheck"); assert.ok(p.chat.some((l) => re.test(l)), setKeys); assert.ok(p.chat.some((l) => /keyboard 1-4: \?/.test(l)));
  }
});

test("หน้าแอดมิน: สกิลของคนที่เปิดจากหน้าผู้เล่น", () => {
  const w = makeWorld({ config: START, perms: { acc1: ["Portkey_Skills.skillsGrant"] } });
  const adm = w.player(1), p = w.player(2, 600, 12);
  const s = w.state(adm, { who: { sid: "2" } });
  assert.strictEqual(s.players, undefined);
  assert.strictEqual(s.who.sid, "2");
  assert.strictEqual(s.who.lv, 12);
  assert.ok(s.who.spells.includes("protego"));
  assert.strictEqual(s.perms.skillsScroll, false);
  assert.strictEqual(w.state(adm, { who: { sid: "99" } }).who.gone, true);
});

test("ไม่มี Portkey_Bag: ระบบอื่นยังทำงาน · แจกคัมภีร์ไม่ได้", () => {
  const w = makeWorld({ noBag: true, perms: { acc1: ADMIN } });
  const adm = w.player(1), p = w.player(2);
  assert.match(w.admin(adm, "scroll", { sid: 2, kind: "spell", key: "accio" }).error, /Portkey_Bag/);
  assert.strictEqual(w.admin(adm, "set", { sid: 2, kind: "spell", key: "accio", on: true }), null);
  assert.ok(w.warns.some((l) => /Portkey_Bag/.test(l)));
});

test("ข้อมูลเดิมในไฟล์โหลดกลับมาได้", () => {
  const w = makeWorld({ skills: { byChar: { 900: { name: "Old", spells: ["confringo", "nope"], talents: ["swift", "nope"] } } } });
  const p = w.player(2, 900);
  w.clientHandlers["pkskills:hello"](p);
  const a = w.lastApply(p);
  assert.ok(a.lockIds.includes("Spell_Confringo"));
  assert.ok(a.talents.find((t) => t.key === "swift").own);
});

test("v1.5.0 ประตูกันร่ายเวท: ยังไม่มีไม้ = ล็อกทุกคาถารวม Stupefy · ได้ไม้แล้วปลดทันที · เอาประตูออก = กลับปกติ", () => {
  const w = makeWorld({ config: START });
  const p = w.player(1); w.clientHandlers["pkskills:hello"](p);
  assert.ok(!w.lastApply(p).relockIds.includes("Spell_Stupefy"), "ปกติมี Stupefy เสมอ");
  let hasWand = false;
  assert.strictEqual(w.api.setCastGate("Portkey_School", (pl) => (hasWand ? "" : "ยังไม่มีไม้กายสิทธิ์")), true);
  let a = w.lastApply(p);
  assert.ok(a.blocked && a.relockIds.includes("Spell_Stupefy"), "ตั้งประตูแล้วส่งใหม่ให้ทุกคนทันที");
  assert.strictEqual(a.lockIds.length, 0);
  assert.match(w.api.castBlocked(p), /ยังไม่มีไม้/);
  hasWand = true; w.api.refresh(p);
  a = w.lastApply(p);
  assert.ok(!a.blocked && !a.relockIds.includes("Spell_Stupefy"));
  assert.strictEqual(w.api.castBlocked(p), "");
  hasWand = false; w.api.refresh(p); assert.ok(w.lastApply(p).blocked);
  w.api.removeCastGate("Portkey_School");
  assert.ok(!w.lastApply(p).blocked, "เอาประตูออกแล้วปลดล็อก");
  w.api.setCastGate("Bad", () => { throw new Error("x"); });
  assert.ok(!w.lastApply(p).blocked, "ประตูที่พังไม่ล็อกคนทั้งเซิร์ฟ");
});

test("v1.5.0 /myskills บอกว่าร่ายเวทไม่ได้เพราะอะไร", () => {
  const w = makeWorld();
  const p = w.player(1); w.clientHandlers["pkskills:hello"](p);
  w.api.setCastGate("Portkey_School", () => "ยังไม่มีไม้กายสิทธิ์ (ไปรับที่ร้านไม้)");
  w.fire("chatCommand", p, "/myskills", "myskills", []);
  assert.match(p.chat.join("\n"), /ร่ายเวทไม่ได้: ยังไม่มีไม้กายสิทธิ์/);
});

test("/skilltest: เกมบอกว่าชื่อไหนมี › จำชื่อสำรองไว้ใช้ · ปลดผ่านระบบล็อก · แอดมินแก้เองชนะ", () => {
  const w = makeWorld({ config: { ...START, starter: [...START.starter, "alohomora"] } });
  const p = w.player(1);
  w.clientHandlers["pkskills:hello"](p); w.runTimers();
  const probe = p.events.filter(([e]) => e === "pkskills:probe").pop();
  assert.ok(probe, "probe sent after join");
  assert.ok(probe[1].cands.alohomora.includes("Spell_Alohomora") && probe[1].cands.alohomora.includes("Spell_Alohomora_L2"));
  w.fire("chatCommand", p, "/skilltest", "skilltest");
  const res = {};
  for (const [k, ids] of Object.entries(probe[1].cands)) res[k] = ids.map((id) => [id, id === "Spell_Accio" ? true : id === "Spell_Alohomora_L2" ? false : null]);
  w.clientHandlers["pkskills:probe"](p, JSON.stringify({ ok: true, res }));
  const a = w.lastApply(p);
  assert.ok(a.lockIds.includes("Spell_Alohomora_L2"));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.logicUnlock)), ["Spell_Alohomora_L2"]);   // มีแค่ที่เกมยืนยัน และผู้เล่นมี
  w.runTimers();
  const cfg = w.dataFile("config");
  assert.strictEqual(cfg.autoLockIds.alohomora, "Spell_Alohomora_L2");
  assert.strictEqual(cfg.autoLockIds.accio, undefined);              // ชื่อหลักถูกอยู่แล้ว ไม่ต้องจำ
  const lines = p.chat.join("\n");
  assert.match(lines, /ชื่อปลดล็อกที่เกมรู้จัก: 2\/32/);
  assert.match(lines, /Alohomora: Spell_Alohomora_L2=locked · ใช้: Spell_Alohomora_L2/);
  assert.match(lines, /Lumos: not found/);
  // แอดมินแก้เองใน config.lockIds ชนะ
  const w2 = makeWorld({ config: { ...START, v190: true, lockIds: { revelio: "Spell_RevealX" }, autoLockIds: { revelio: "Revelio" } } });
  const p2 = w2.player(1); w2.clientHandlers["pkskills:hello"](p2);
  assert.ok(w2.lastApply(p2).lockIds.includes("Spell_RevealX") && !w2.lastApply(p2).lockIds.includes("Revelio"));
});

test("/skilltest: เกมไม่มี Doors.isUnlocked = บอกตรงๆ · ด่านร่ายเวทปิดอยู่ = ไม่ปลดผ่านระบบล็อก", () => {
  const w = makeWorld();
  const p = w.player(1);
  w.clientHandlers["pkskills:hello"](p);
  w.fire("chatCommand", p, "/skilltest", "skilltest");
  w.clientHandlers["pkskills:probe"](p, JSON.stringify({ ok: false, err: "no Doors.isUnlocked" }));
  w.runTimers();
  assert.ok(p.chat.some((l) => /ลองชื่อไม่ได้: no Doors.isUnlocked/.test(l)));
  w.api.setCastGate("X", () => true);
  w.api.refresh(p);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(w.lastApply(p).logicUnlock)), []);
});

// ------------------------------- v1.8.0 -------------------------------
const school = (w, years) => { w.apis.Portkey_School = { yearOf: (p) => years[p.id] || 1 }; };
const book = (w, p) => { w.clientHandlers["pkskills:bookGet"](p); return p.events.filter(([e]) => e === "pkskills:book").pop()[1]; };

test("นักเรียนใหม่: ยังไม่มีคาถา · ได้ Stupefy แล้วได้ Basic Cast ด้วย", () => {
  const w = makeWorld(); school(w, {});
  const p = w.player(2, 700, 1);
  w.clientHandlers["pkskills:hello"](p);
  assert.strictEqual(w.lastApply(p).lockIds.length, 0);
  let b = book(w, p);
  assert.strictEqual(b.first, true); assert.strictEqual(b.cap, 20); assert.strictEqual(b.sets, 1); assert.strictEqual(b.staff, false);
  assert.deepStrictEqual(b.spells.map((s) => s.key).sort(), ["basic_cast", "diffindo", "levioso", "lumos", "protego", "revelio", "stupefy", "wingardium"]);
  assert.ok(b.spells.every((s) => !s.own)); assert.strictEqual(b.talents.length, 9); assert.deepStrictEqual(b.players, []);
  w.bagApi.give(p, "skl_s_stupefy", 1);
  b = book(w, p); assert.ok(b.spells.find((s) => s.key === "stupefy").scroll && b.spells.find((s) => s.key === "basic_cast").scroll);
  w.learn(p, "skl_s_stupefy");
  b = book(w, p); assert.ok(b.spells.find((s) => s.key === "basic_cast").own);
});

test("ปี 1: เรียนของปี 2 ไม่ได้ ชุดคาถาเปิดชุดเดียว · เลื่อนชั้นแล้วระบบส่งให้ใหม่เอง", () => {
  const w = makeWorld(); const years = { 2: 1 }; school(w, years);
  const p = w.player(2, 701, 60);
  w.bagApi.give(p, "skl_s_accio", 1); w.learn(p, "skl_s_accio");
  assert.strictEqual(w.bagApi.items.skl_s_accio, 1); assert.ok(w.notes(p).some((n) => /ปี 2 ขึ้นไป/.test(n.msg)));
  w.api.grant(p, "talent", "spell_knowledge_1");
  assert.strictEqual(w.lastApply(p).bonusLoadouts, 0); assert.strictEqual(w.api.levelCap(p), 20);
  w.clientHandlers["pkskills:report"](p, "{}");
  const re = w.intervals.find((i) => i.ms === 20000), n = w.applies(p).length;
  re.fn(); assert.strictEqual(w.applies(p).length, n, "ไม่มีอะไรเปลี่ยน = ไม่ส่งซ้ำ");
  years[2] = 2; re.fn();
  assert.strictEqual(w.applies(p).length, n + 1); assert.strictEqual(w.lastApply(p).bonusLoadouts, 1); assert.strictEqual(w.api.levelCap(p), 0);
  w.learn(p, "skl_s_accio"); assert.strictEqual(w.bagApi.items.skl_s_accio, 0);
  assert.strictEqual(book(w, p).spells.length, 35);
});

test("เกมยังไม่ตอบกลับ: ส่งซ้ำทุก 20 วิ จนตอบ", () => {
  const w = makeWorld(); const p = w.player(2); const re = w.intervals.find((i) => i.ms === 20000);
  re.fn(); re.fn(); assert.strictEqual(w.applies(p).length, 2);
  w.clientHandlers["pkskills:report"](p, "{}"); re.fn(); assert.strictEqual(w.applies(p).length, 2);
});

test("แอดมิน: ใช้ได้ทุกคาถา 4 ชุด โดยไม่แก้ข้อมูลที่เรียน · /skillstudent สลับดูแบบนักเรียน", () => {
  const w = makeWorld({ perms: { acc1: ADMIN }, heads: ["acc3"] }); school(w, {});
  const a = w.player(1), h = w.player(3), p = w.player(2);
  w.clientHandlers["pkskills:hello"](a);
  assert.strictEqual(w.lastApply(a).relockIds.length, 0); assert.strictEqual(w.lastApply(a).bonusLoadouts, 3);
  assert.strictEqual(w.api.has(a, "spell", "avada"), false); assert.strictEqual(w.api.levelCap(a), 0);
  let b = book(w, a); assert.ok(b.staff && !b.head && b.canScroll && b.spells.length === 35 && b.players.length === 3);
  b = book(w, h); assert.ok(b.staff && b.head && !b.canScroll);
  w.fire("chatCommand", a, "/skillstudent", "skillstudent");
  assert.strictEqual(w.lastApply(a).lockIds.length, 0); assert.strictEqual(book(w, a).first, true);
  w.fire("chatCommand", a, "/skillstudent", "skillstudent"); assert.strictEqual(w.lastApply(a).bonusLoadouts, 3);
  w.fire("chatCommand", p, "/skillstudent", "skillstudent"); assert.ok(!book(w, p).staff); assert.match(p.chat.at(-1), /เฉพาะแอดมิน/);
});

test("ย้ายชั้นปี / เปลี่ยนรูป: เฉพาะ Head_Admin · รูปต้องอยู่ในคลัง · รูปคัมภีร์แยกได้", () => {
  const w = makeWorld({ perms: { acc1: ADMIN, acc3: ADMIN }, heads: ["acc1"], img: ["accio"] }); school(w, {});
  w.bagApi.images = () => [{ path: "img/a.png", name: "A" }, { path: "img/b.png", name: "B" }];
  w.bagApi.setItem = (id, d) => { Object.assign(w.bagApi.catalog[id], d); return true; };
  const h = w.player(1), a = w.player(3), p = w.player(2);
  const bookAct = (x, type, data) => w.clientHandlers["pkskills:bookAct"](x, JSON.stringify({ type, data }));
  assert.match(w.admin(a, "year", { kind: "spell", key: "accio", y1: true }).error, /Head_Admin/);
  assert.match(w.admin(a, "image", { kind: "spell", key: "accio", path: "img/a.png" }).error, /Head_Admin/);
  bookAct(p, "year", { kind: "spell", key: "accio", y1: true }); assert.strictEqual(book(w, p).spells.length, 8);
  bookAct(h, "starter", { key: "accio", on: true }); assert.ok(!w.state(h).starter.includes("accio"), "สมุดสั่งได้แค่ 2 อย่าง");
  bookAct(h, "year", { kind: "spell", key: "accio", y1: true }); assert.strictEqual(book(w, p).spells.length, 8, "v1.23.0 ย้ายชั้นปีได้จากเมนูแอดมินเท่านั้น");
  w.admin(h, "year", { kind: "spell", key: "accio", y1: true }); assert.ok(book(w, p).spells.some((s) => s.key === "accio"));
  w.admin(h, "year", { kind: "spell", key: "stupefy", y1: false }); assert.ok(!book(w, p).spells.some((s) => s.key === "basic_cast"));
  assert.match(w.admin(h, "image", { kind: "spell", key: "accio", path: "../x.png" }).error, /ไม่พบรูป/);
  w.admin(h, "image", { kind: "spell", key: "accio", path: "img/a.png" });
  assert.strictEqual(w.bagApi.catalog.skl_s_accio.image, "img/a.png");
  assert.strictEqual(w.lastApply(p).barMap.accio.img, "fw://resources/Portkey_Bag/ui/img/a.png");
  w.admin(h, "image", { kind: "spell", key: "accio", path: "img/b.png", scroll: true });
  assert.strictEqual(w.bagApi.catalog.skl_s_accio.image, "img/b.png"); assert.match(book(w, h).spells.find((s) => s.key === "accio").img, /a\.png$/);
  w.admin(h, "image", { all: true, path: "img/a.png" }); assert.strictEqual(w.bagApi.catalog.skl_t_swift.image, "img/a.png");
  w.admin(h, "image", { all: true, path: "" }); assert.strictEqual(w.bagApi.catalog.skl_t_swift.image, "");   // โฟลเดอร์จำลองไม่มี talent_swift.png
  w.admin(h, "image", { kind: "spell", key: "accio", path: "" }); assert.match(w.bagApi.catalog.skl_s_accio.image, /spell_accio\.png$/);
  w.clientHandlers["pkskills:bookImages"](p); assert.ok(!p.events.some(([e]) => e === "pkskills:images"));
  w.clientHandlers["pkskills:bookImages"](h); assert.strictEqual(h.events.filter(([e]) => e === "pkskills:images").pop()[1].list.length, 2);
});

test("ให้คัมภีร์ที่ยังขาด: ปี 1 คาถา 7 เล่ม · Talent เฉพาะเลเวลถึง · ไม่ให้ซ้ำ", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } }); const a = w.player(1), p = w.player(2, 800, 8);
  assert.match(w.admin(a, "scrollMissing", { sid: 2, kind: "spell", y1: true }), /7 เล่ม/);
  assert.match(w.admin(a, "scrollMissing", { sid: 2, kind: "spell", y1: true }), /ไม่มีคัมภีร์ที่ยังขาด/);
  assert.match(w.admin(a, "scrollMissing", { sid: 2, kind: "talent", y1: true }), /3 เล่ม/);
  const t = w.state(a, { who: { sid: "2" } }).who; assert.strictEqual(t.bagSpells.length, 7); assert.strictEqual(t.bagTalents.length, 3);
  assert.match(w.admin(p, "scrollMissing", { sid: 2, kind: "spell", y1: true }).error, /สิทธิ์/);
});

test("Talent หลายขั้น: ต้องเรียนขั้นก่อนหน้าก่อน · แก้เลเวลได้", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } }); const a = w.player(1), p = w.player(2, 801, 50);
  w.bagApi.give(p, "skl_t_wiggenweld_2", 1); w.learn(p, "skl_t_wiggenweld_2");
  assert.ok(w.notes(p).some((n) => /ต้องมี Talent Wiggenweld Potency I ก่อน/.test(n.msg)));
  assert.strictEqual(w.api.healBonus(p), 0);
  w.bagApi.give(p, "skl_t_wiggenweld_1", 1); w.learn(p, "skl_t_wiggenweld_1"); assert.strictEqual(w.api.healBonus(p), 25);
  w.learn(p, "skl_t_wiggenweld_2"); assert.strictEqual(w.api.healBonus(p), 50);
  assert.match(w.admin(a, "num", { key: "healPct2", value: "80" }), /บันทึก/); assert.strictEqual(w.api.healBonus(p), 80);
  assert.ok(w.admin(a, "num", { key: "healPct2", value: "" }).error); assert.ok(w.admin(a, "num", { key: "constructor", value: "1" }).error);
  assert.match(w.admin(a, "talentLv", { key: "swift", value: "60" }), /60/); assert.match(w.bagApi.catalog.skl_t_swift.desc, /เลเวล 60\+/);
  w.bagApi.give(p, "skl_t_swift", 1); w.learn(p, "skl_t_swift"); assert.ok(!w.api.has(p, "talent", "swift"));
});

test("Protego Mana: ได้มานา +15 เว้น 10 วิ · ไม่มี Talent / ด่านปิด = ไม่ได้ · ไม่ส่งไปให้เกม", () => {
  const w = makeWorld(); const p = w.player(2); let mana = 0; w.apis["sixski-hud"] = { getMana: () => mana, addMana: (x, n) => { mana += n; } };
  const cast = () => w.clientHandlers["pkskills:protego"](p);
  cast(); assert.strictEqual(mana, 0);
  w.api.grant(p, "talent", "protego_mana"); cast(); assert.strictEqual(mana, 0, "ยังไม่มีคาถา Protego");
  w.api.grant(p, "spell", "protego"); cast(); cast(); assert.strictEqual(mana, 15);
  assert.strictEqual(w.lastApply(p).protegoMana, true); assert.ok(!w.lastApply(p).talents.some((t) => t.key === "protego_mana"));
});

test("v1.9.0 อัปเดตจากของเดิม: ล้างชื่อที่เดาไว้ + Revelio เข้าปี 1 ครั้งเดียว · ย้ายออกทีหลังไม่ถูกใส่กลับ", () => {
  const cfg = { v120: true, v180: true, starter: [], year1: { spells: ["lumos"], talents: ["swift"] }, autoLockIds: { revelio: "Revelio" }, autoTalentIds: { avada_mastery: "x" }, lockSeen: { Revelio: true } };
  const w = makeWorld({ config: cfg }); w.runTimers(); const c = w.dataFile("config");
  assert.deepStrictEqual(c.year1.spells, ["lumos", "revelio"]); assert.deepStrictEqual([c.autoLockIds, c.autoTalentIds, c.lockSeen], [{}, {}, {}]);
  c.year1.spells = ["lumos"]; const w2 = makeWorld({ config: c }); w2.runTimers();
  assert.deepStrictEqual(w2.dataFile("config").year1.spells, ["lumos"]);
});

test("v1.9.0 สมุดได้เลเวลและ % EXP จากระบบเลเวลเดียวกับหลอดใต้เลือด", () => {
  const w = makeWorld(); school(w, {}); const p = w.player(2, 900, 9);
  w.apis["sixski-dungeon"].expOf = () => ({ lv: 9, exp: 624, need: 1000, max: false });
  const b = book(w, p); assert.strictEqual(b.lv, 9); assert.ok(Math.abs(b.exp - 62.4) < 0.11, String(b.exp));
  w.apis["sixski-dungeon"].expOf = () => ({ lv: 99, exp: 0, need: 0, max: true }); assert.strictEqual(book(w, p).exp, 100);
});

const HUD_API = (w, start = 100) => { const s = { mana: start }; w.apis["sixski-hud"] = { getMana: () => s.mana, addMana: (x, n) => { s.mana = Math.max(0, s.mana + n); return s.mana; } }; return s; };
const REC = (n) => `/Game/Gameplay/ToolSet/Spells/${n}/DA_${n}SpellRecord.DA_${n}SpellRecord`;

test("v1.10.0 มานาตอนร่าย: เฉพาะ Talent ที่มี · คลิกซ้ายไม่ใช่ Stupefy · หลาย Talent คิดอันแพงสุด · ปรับค่าได้", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } }), a = w.player(1), p = w.player(2), c = (n) => w.api.castMana(p, REC(n));
  assert.strictEqual(c("Levioso"), 0);
  for (const k of ["levioso_mastery", "stupefy_mastery", "stupefy_expertise", "bombarda_mastery", "basic_cast_mastery", "imperio_mastery", "transformation_mastery"]) w.api.grant(p, "talent", k);
  assert.strictEqual(c("Levioso"), 1); assert.strictEqual(c("Accio"), 0); assert.strictEqual(c("Expulso"), 1); assert.strictEqual(c("Imperius"), 1);
  assert.strictEqual(c("TransformationOverland"), 1); assert.strictEqual(c("Transformation"), 0, "Altering Spell ไม่ใช่ Transformation");
  assert.strictEqual(c("Stupefy"), 0, "คลิกซ้ายธรรมดา"); assert.strictEqual(c("StupefySpecialSend"), 1);
  assert.match(w.admin(a, "talentMana", { key: "stupefy_expertise", value: "7" }), /ใช้มานา 7/); assert.strictEqual(c("StupefySpecialSend"), 7);
  w.admin(a, "num", { key: "talentMana", value: "3" }); assert.strictEqual(c("Levioso"), 3); assert.strictEqual(c("StupefySpecialSend"), 7);
  assert.match(w.admin(a, "talentMana", { key: "levioso_mastery", value: "0" }), /ไม่ใช้มานา/); assert.strictEqual(c("Levioso"), 0);
  assert.match(w.admin(a, "talentMana", { key: "levioso_mastery", value: "" }), /ค่ากลาง/); assert.strictEqual(c("Levioso"), 3);
  for (const d of [{ key: "basic_cast_mastery", value: "5" }, { key: "constructor", value: "5" }, { key: "swift", value: "-1" }, { key: "swift", value: "x" }]) assert.ok(w.admin(a, "talentMana", d).error, JSON.stringify(d));
  assert.match(w.admin(p, "talentMana", { key: "swift", value: "5" }).error, /สิทธิ์/);
  const S = w.state(a).talents; assert.strictEqual(S.filter((t) => t.mana != null).length, 27); assert.ok(S.find((t) => t.key === "stupefy_expertise").manaOwn);
  assert.strictEqual(book(w, a).talents.find((t) => t.key === "swift").mana, 3); assert.strictEqual(book(w, a).talents.find((t) => t.key === "protego_mana").mana, 0);
});

test("v1.10.0 Swift: หายตัวแวบหักมานา · ไม่พอ = พัก Swift แล้วคืนเอง · ไม่มี Talent / ไม่มี sixski-hud = ไม่หัก", () => {
  const w = makeWorld(), p = w.player(2), H = HUD_API(w, 2), tick = () => w.intervals.find((i) => i.ms === 1000).fn();
  const blink = () => w.clientHandlers["pkskills:swift"](p), holds = () => p.events.filter(([e]) => e === "pkskills:swift").map(([, d]) => d.hold);
  blink(); assert.strictEqual(H.mana, 2);
  w.api.grant(p, "talent", "swift"); blink(); assert.strictEqual(H.mana, 1); assert.deepStrictEqual(holds(), []);
  blink(); assert.strictEqual(H.mana, 0); assert.deepStrictEqual(holds(), [true]);
  w.api.refresh(p); assert.strictEqual(w.lastApply(p).talents.find((t) => t.key === "swift").own, false); assert.strictEqual(w.lastApply(p).swiftHold, true);
  tick(); H.mana = 1; tick(); assert.deepStrictEqual(holds(), [true, false]); w.api.refresh(p); assert.strictEqual(w.lastApply(p).talents.find((t) => t.key === "swift").own, true);
  delete w.apis["sixski-hud"]; blink(); tick(); assert.deepStrictEqual(holds(), [true, false]);
});

test("v1.10.0 ยาเพิ่มเลือด: หักครั้งเดียวต่อขวด · มานาไม่พอ = ไม่ได้โบนัส", () => {
  const w = makeWorld(), p = w.player(2), H = HUD_API(w, 1); assert.strictEqual(w.api.healBonus(p), 0); assert.strictEqual(H.mana, 1);
  w.api.grant(p, "talent", "wiggenweld_1"); assert.strictEqual(w.api.healBonus(p), 25); assert.strictEqual(H.mana, 0); assert.strictEqual(w.api.healBonus(p), 25);
  const q = w.player(3); w.api.grant(q, "talent", "wiggenweld_2"); assert.strictEqual(w.api.healBonus(q), 0);
  w.fire("chatCommand", p, "/skillcheck", "skillcheck"); assert.ok(p.chat.some((l) => /Talent mana: OK \(mana 0\) · each 1/.test(l)));
});

test("v1.11.0 ช่องคาถา: ไม่เคยวาง = โล่ง · จำที่วางไว้กับตัวละคร ออกเข้าใหม่ได้คืน · กรองค่าที่ผิด · ตัวละครอื่นไม่ปน", () => {
  const w = makeWorld(), p = w.player(2, 950), E = [null, null, null, null], J = (x) => JSON.parse(JSON.stringify(x));
  const put = (x, cid, sets) => w.clientHandlers["pkskills:slots"](x, JSON.stringify({ cid, sets }));
  w.api.grant(p, "spell", "accio"); assert.deepStrictEqual(J(w.lastApply(p).slots), [E, E, E, E]); assert.strictEqual(w.lastApply(p).cid, "950");
  put(p, "950", [["accio", "accio", "protego", "nope"], [null, "lumos", { a: 1 }, 5], "x"]);
  const want = [["accio", null, null, null], [null, "lumos", null, null], E, E];
  w.runTimers(); assert.deepStrictEqual(w.dataFile("skills").byChar["950"].slots, want);
  put(p, "951", [["lumos"]]); put(p, "950", "bad"); w.players.splice(w.players.indexOf(p), 1);
  const q = w.player(7, 950); w.clientHandlers["pkskills:hello"](q); assert.deepStrictEqual(J(w.lastApply(q).slots), want);
  const o = w.player(8, 951); w.clientHandlers["pkskills:hello"](o); assert.deepStrictEqual(J(w.lastApply(o).slots), [E, E, E, E]);
});

// ================= v1.18.0 คาบฝึกด้วยมินิเกม =================
const les = (w, p, ev, d) => w.clientHandlers["pkskills:lesson"](p, JSON.stringify({ ev, ...d }));
const lesEv = (p, op) => p.events.filter(([e, d]) => e === "pkskills:lesson" && (!op || d.op === op)).map(([, d]) => d);

test("v1.18.0 ลายที่วาดเอง 58 อัน อยู่ในกติกาของเกม (จุด ความยาว ระยะปุ่ม ชื่อ)", () => {
  const G = JSON.parse(fs.readFileSync(path.join(RES_DIR, "server", "glyphs.json"), "utf8")), w = makeWorld();
  const keys = new Set([...w.api.spells().map((s) => `spell:${s.key}`), ...w.api.talents().map((t) => `talent:${t.key}`)]), ids = new Set();
  assert.strictEqual(Object.keys(G).length, 58); assert.strictEqual(w.api.talents().filter((t) => !G[`talent:${t.key}`]).length, 0);
  for (const [k, g] of Object.entries(G)) {
    assert.ok(keys.has(k), k); assert.ok(g.path.length >= 3 && g.path.length <= 65 && g.path.flat().every((n) => n >= 0 && n <= 1024), k);
    const len = g.path.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - g.path[i][0], q[1] - g.path[i][1]), 0); assert.ok(len >= 800 && len <= 4000, k);
    g.cp.forEach((c, i) => assert.ok(c[0] > 0 && c[0] < 1 && [1, 2, 3, 4].includes(c[1]) && (!i || (c[0] - g.cp[i - 1][0]) * len >= 100), k));
    const id = `pk_${k[0]}_${k.split(":")[1]}`.slice(0, 32); assert.ok(/^\w{1,32}$/.test(id) && !ids.has(id), id); ids.add(id);
  }
});
test("v1.18.0 ฝึกผ่าน: ปลดคาถาให้ · เล่นจบเร็วผิดปกติ / โทเคนผิด / ไม่ได้กดเริ่ม = ไม่นับ", () => {
  const w = makeWorld(), p = w.player(1), got = [];
  assert.strictEqual(w.api.lessonOpen(p, { kind: "spell", key: "protego", sub: "วิชาคาถา บทที่ 4" }, (ev, d) => { got.push([ev, d]); return ev === "pass" ? { t: "ได้ตรา" } : null; }), null);
  const o = lesEv(p, "open")[0]; assert.strictEqual(o.state, "invite"); assert.ok(o.names.includes("Protego"));
  les(w, p, "done", { token: o.token }); les(w, p, "start", { token: "x" }); assert.strictEqual(got.length, 0);
  les(w, p, "start", { token: o.token }); les(w, p, "done", { token: o.token }); assert.deepStrictEqual(got.map((x) => x[0]), ["start", "fail"]); assert.ok(!w.api.has(p, "spell", "protego"));
  const now = Date.now; les(w, p, "start", { token: o.token }); Date.now = () => now() + 9000; try { les(w, p, "done", { token: o.token }); } finally { Date.now = now; }
  assert.ok(w.api.has(p, "spell", "protego")); assert.strictEqual(got.pop()[1].gained, true);
  const r = lesEv(p, "pass")[0]; assert.strictEqual(r.h, "ได้คาถา Protego"); assert.strictEqual(r.t, "ได้ตรา");
  const n = got.length; les(w, p, "done", { token: o.token }); assert.strictEqual(got.length, n, "ส่งซ้ำไม่นับ");
});
test("v1.18.0 Talent: เลเวลไม่ถึงบอกว่าขาดเท่าไหร่ · Basic Cast ไม่ต้องปลด · มีแล้วฝึกซ้ำได้", () => {
  const w = makeWorld(), p = w.player(1, 101, 2);
  assert.strictEqual(w.api.lessonBlock(p, "talent", "swift"), "ขาดอีก 3 เลเวล"); w.levels[1] = 5; assert.strictEqual(w.api.lessonBlock(p, "talent", "swift"), null);
  assert.strictEqual(w.api.lessonBlock(p, "spell", "basic_cast"), null); assert.ok(w.api.lessonAlways("spell", "basic_cast") && w.api.lessonOwns(p, "spell", "basic_cast"));
  w.api.grant(p, "spell", "lumos"); assert.strictEqual(w.api.lessonBlock(p, "spell", "lumos"), null);
  assert.strictEqual(w.api.lessonList().length, 84);
});
test("v1.18.0 โหลดหน้าเกมใหม่ได้การ์ดคืน · ออกเกม = แจ้งคาบ", () => {
  const w = makeWorld(), p = w.player(1), got = [];
  w.api.lessonOpen(p, { kind: "spell", key: "lumos" }, (ev) => { got.push(ev); });
  w.clientHandlers["pkskills:hello"](p); assert.strictEqual(lesEv(p, "open").length, 2);
  w.fire("playerDisconnect", p); assert.deepStrictEqual(got, ["left"]);
});
test("v1.18.0 คำสั่งทดสอบ: เฉพาะแอดมิน · ไม่ให้คาถาจริง · /lessoncheck สรุปจากเกม", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } }), a = w.player(1), s = w.player(2);
  w.fire("chatCommand", s, "/lessontest protego", "lessontest"); assert.strictEqual(lesEv(s).length, 0);
  w.fire("chatCommand", a, "/lessontest wiggenweld", "lessontest"); let o = lesEv(a, "open").pop(); assert.ok(o.state === "auto" && o.test && o.en === "Wiggenweld Potency I" && !o.names.length && o.glyph.path.length > 2);
  w.fire("chatCommand", a, "/classtest", "classtest"); o = lesEv(a, "open").pop(); assert.ok(o.state === "invite" && o.en === "Protego");
  const now = Date.now; les(w, a, "start", { token: o.token }); Date.now = () => now() + 9000; try { les(w, a, "done", { token: o.token }); } finally { Date.now = now; }
  assert.match(lesEv(a, "pass")[0].t, /ทดสอบเท่านั้น/); assert.ok(!w.dataFile("config").x); assert.ok(!(w.api.lessonOwns(a, "spell", "protego")));
  w.fire("chatCommand", a, "/lessontest zzz", "lessontest"); assert.match(a.chat.pop(), /ไม่พบ/);
  w.fire("chatCommand", a, "/lessoncheck", "lessoncheck"); assert.strictEqual(lesEv(a, "define").flatMap((d) => d.list).length, 58);
  les(w, a, "check", { names: ["Revelio", "Lumos", "Expulso", "Mystery"], api: true, define: true }); les(w, a, "check", { ok: 57, bad: ["pk_t_swift invalid-path"], art: 56, artErr: "pk_s_x invalid-image" }); w.runTimers();
  const t = a.chat.join("\n"); assert.match(t, /ใช้ลายของเกม 3 คาถา: Revelio, Bombarda, Lumos/); assert.match(t, /57\/58 · ไม่ผ่าน: pk_t_swift/); assert.match(t, /รูปเส้นทองคู่ 56\/58 · เกมไม่รับ: pk_s_x/); assert.match(t, /ยังไม่ได้จับคู่: Mystery/);
});
test("v1.18.1 รูปเส้นทองคู่ครบทุกลายที่ส่งให้เกม: 1024x1024 มีช่องโปร่งใส และไม่มีไฟล์เกิน", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } }), a = w.player(1); w.fire("chatCommand", a, "/lessoncheck", "lessoncheck");
  const list = lesEv(a, "define").flatMap((d) => d.list), want = new Set(); assert.strictEqual(list.length, 58);
  for (const g of list) for (const f of [g.art.path, g.art.mask]) {
    const b = fs.readFileSync(path.join(RES_DIR, f)); want.add(path.basename(f));
    assert.deepStrictEqual([b.toString("latin1", 1, 4), b.readUInt32BE(16), b.readUInt32BE(20), b[24], b[25]], ["PNG", 1024, 1024, 8, 6], f);
  }
  assert.strictEqual(want.size, 116); assert.deepStrictEqual(fs.readdirSync(path.join(RES_DIR, "ui", "img", "lesson")).filter((f) => !want.has(f)), []);
});

test("v1.19.0 give:false = วาดผ่านแล้วยังไม่ได้คาถา · chase = ทุกความยากในเกมเท่ากัน", () => {
  const w = makeWorld(), p = w.player(1), got = [];
  w.api.lessonOpen(p, { kind: "spell", key: "protego", give: false, chase: 4 }, (ev) => { got.push(ev); return ev === "pass" ? { t: "รออาจารย์ตรวจ" } : null; });
  const o = lesEv(p, "open")[0]; for (const c of [o.chaser, o.glyph ? o.glyph.chaser : o.chaser]) assert.deepStrictEqual(JSON.parse(JSON.stringify(c)), { story: 4, easy: 4, normal: 4, hard: 4 });
  const now = Date.now; les(w, p, "start", { token: o.token }); Date.now = () => now() + 9000; try { les(w, p, "done", { token: o.token }); } finally { Date.now = now; }
  assert.deepStrictEqual(got, ["start", "pass"]); assert.ok(!w.api.has(p, "spell", "protego")); const r = lesEv(p, "pass")[0]; assert.match(r.h, /วาดผ่านแล้ว Protego/); assert.strictEqual(r.t, "รออาจารย์ตรวจ");
});
test("v1.19.0 /lessontest ให้ผู้เล่นอื่น: เลขบนหัว หรือชื่อในเกม · ไม่พบ = บอกว่าใครออนไลน์", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } }), a = w.player(1, 11), b = w.player(2, 22); w.chars[2].name = "Jake Stone";
  const go = (t) => { b.events.length = 0; w.fire("chatCommand", a, `/lessontest ${t}`, "lessontest"); return lesEv(b, "open").pop(); };
  for (const t of ["2 protego", "Jake Stone protego", "jake basic cast"]) { const o = go(t); assert.ok(o && o.test && o.state === "auto", t); }
  assert.strictEqual(go("Nobody protego"), undefined); assert.match(a.chat.at(-1), /ไม่พบผู้เล่น "Nobody".*2 Jake Stone/);
  assert.strictEqual(go("2 zzz"), undefined); assert.match(a.chat.at(-1), /ไม่พบคาถา/);
});

const HUD3 = (w, costs = {}) => { const h = { central: 5, costs: { ...costs } }; w.apis["sixski-hud"] = { getMana: () => 100, addMana: () => 100, spellCosts: () => ({ central: h.central, costs: { ...h.costs } }), setSpellCosts: (m) => { for (const [k, v] of Object.entries(m)) if (v === null) delete h.costs[k]; else h.costs[k] = v; return { ok: true }; } }; return h; };
test("v1.23.0 มานารายคาถา: อ่าน / ตั้ง / เว้นว่าง = ค่ากลาง · คลิกซ้ายกับ Stupefy แยกกัน", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } }), a = w.player(1), p = w.player(2), h = HUD3(w, { expulso: 7, oldthing: 4 });
  const sp = (k) => w.state(a).spells.find((s) => s.key === k);
  assert.strictEqual(sp("bombarda").mana, 7); assert.strictEqual(sp("accio").mana, null); assert.strictEqual(sp("ancient_magic").canMana, false); assert.strictEqual(w.state(a).manaCentral, 5);
  assert.deepStrictEqual(w.state(a).otherMana.map((o) => ({ ...o })), [{ k: "oldthing", v: 4 }]);
  w.admin(a, "spellMana", { key: "basic_cast", value: "1" }); w.admin(a, "spellMana", { key: "stupefy", value: "3" });
  assert.deepStrictEqual([h.costs.stupefy, h.costs.stupefyspecialsend, h.costs.stinging], [1, 3, 3]);
  w.admin(a, "spellMana", { key: "bombarda", value: "" }); w.admin(a, "spellMana", { key: "other:oldthing", value: "" }); assert.ok(!("expulso" in h.costs) && !("oldthing" in h.costs));
  assert.match(w.admin(a, "spellMana", { key: "accio", value: "-1" }).error, /0 ถึง 1000/); assert.match(w.admin(a, "spellMana", { key: "ancient_magic", value: "1" }).error, /ไม่ได้/); assert.match(w.admin(p, "spellMana", { key: "accio", value: "1" }).error, /สิทธิ์/);
  delete w.apis["sixski-hud"]; assert.strictEqual(w.state(a).manaCentral, null); assert.match(w.admin(a, "spellMana", { key: "accio", value: "1" }).error, /3\.18\.0/);
});
test("v1.23.0 ใช้ค่าที่แนะนำ: เฉพาะที่ติ๊ก · กดครบแล้วไม่เหลือ · ชั้นปีเฉพาะ Head_Admin · คาถาเริ่มต้นไม่ถูกแตะ", () => {
  const w = makeWorld({ perms: { acc1: ADMIN, acc3: ADMIN }, heads: ["acc1"] }), a = w.player(1), b = w.player(3), h = HUD3(w);
  const starter = [...w.state(a).starter]; w.admin(a, "num", { key: "healPct1", value: 90 }); w.admin(a, "talentLv", { key: "swift", value: 50 }); w.admin(a, "talentMana", { key: "swift", value: 9 }); w.admin(a, "year", { kind: "talent", key: "swift", y1: false }); w.admin(a, "year", { kind: "spell", key: "accio", y1: true });
  const rec = (p, t) => JSON.parse(JSON.stringify(w.state(p).rec[t]));
  assert.deepStrictEqual(rec(a, "set").rows, [{ k: "healPct1", label: "Wiggenweld Potency I", from: "90 %", to: "25 %" }]); assert.strictEqual(rec(a, "set").same, 5);
  assert.deepStrictEqual(rec(a, "talent").rows.map((r) => r.k).sort(), ["l:swift", "m:swift", "y:swift"]); assert.deepStrictEqual(rec(b, "talent").rows.map((r) => r.k).sort(), ["l:swift", "m:swift"]);
  assert.strictEqual(rec(a, "spell").rows.find((r) => r.k === "m:avada").to, "40"); assert.ok(!rec(a, "spell").rows.some((r) => r.k === "m:accio"));
  w.admin(a, "recommend", { tab: "spell", keys: ["m:avada", "m:basic_cast"] }); assert.deepStrictEqual({ ...h.costs }, { avadakedavra: 40, stupefy: 1 });
  assert.match(w.admin(b, "recommend", { tab: "spell", keys: ["y:accio"] }).error, /ไม่มีค่า/);
  for (const t of ["set", "spell", "talent"]) { w.admin(a, "recommend", { tab: t, keys: rec(a, t).rows.map((r) => r.k) }); assert.strictEqual(rec(a, t).rows.length, 0, t); assert.match(w.admin(a, "recommend", { tab: t, keys: ["l:swift"] }).error, /ไม่มีค่า/); }
  assert.ok(w.state(a).talents.find((t) => t.key === "swift").y1 && !w.state(a).spells.find((s) => s.key === "accio").y1); assert.strictEqual(w.state(a).talents.find((t) => t.key === "swift").lv, 5);
  assert.deepStrictEqual([...w.state(a).starter], starter); assert.match(w.admin(w.player(9), "recommend", { tab: "set", keys: ["healPct1"] }).error, /สิทธิ์/);
  if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify((w.admin(a, "num", { key: "healPct1", value: 90 }), h.costs.crucio = 5, w.state(a))));
});

test("v1.25.0 📍 จุดเล่นเสียง 2 จุด ลงทะเบียนกับ Portkey_Effects · ส่งไปกับข้อมูลสมุด", () => {
  const w = makeWorld(), regs = [], M = { flip: "wwise:ui_page_Play", paw: "/Portkey_Effects/ui/sounds/pop.mp3" };
  w.apis.Portkey_Effects = { soundSlots: (res, list) => { regs.push([res, list]); return M; } };
  w.intervals.find((i) => (i.fn || i).name === "sndSlots") ? (w.intervals.find((i) => (i.fn || i).name === "sndSlots").fn || w.intervals.find((i) => (i.fn || i).name === "sndSlots"))() : w.runTimers();
  assert.strictEqual(regs[0][0], "Portkey_Skills"); assert.strictEqual(regs[0][1].map((x) => x.k).join(), "paw,flip");
  assert.ok(regs[0][1].every((x) => /^\/Portkey_Skills\/ui\/[\w-]+\.mp3$/.test(x.def) && x.name));
  const p = w.player(1, 1); assert.deepStrictEqual(book(w, p).snds, M);
});
test("v1.24.0 สมุดคาถา: แอดมินได้ข้อมูลไว้ดูแบบปี 1 / ปี 2-7 · นักเรียนไม่ได้ · สกิลของแอดมินไม่เปลี่ยน", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } }); school(w, {}); const a = w.player(1, 1), p = w.player(2, 2, 1);
  const b = book(w, a); assert.ok(b.staff && b.spells.every((s) => s.own)); assert.strictEqual(JSON.stringify(b.look), '{"start":["ancient_magic","am_throw"],"cap":20}'); assert.strictEqual(book(w, p).look, null);
  w.admin(a, "starter", { key: "lumos", on: true }); assert.strictEqual(book(w, a).look.start.join(), "ancient_magic,am_throw,lumos");
  if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(book(w, a)));
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
