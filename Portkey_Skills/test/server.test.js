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
  if (opts.img) { fs.mkdirSync(path.join(dir, "ui", "img"), { recursive: true }); for (const k of opts.img) fs.writeFileSync(path.join(dir, "ui", "img", `spell_${k}.png`), "x"); }
  if (opts.config) { fs.mkdirSync(path.join(root, "data", "Portkey_Skills"), { recursive: true }); fs.writeFileSync(path.join(root, "data", "Portkey_Skills", "config.json"), JSON.stringify(opts.config)); }
  if (opts.skills) { fs.mkdirSync(path.join(root, "data", "Portkey_Skills"), { recursive: true }); fs.writeFileSync(path.join(root, "data", "Portkey_Skills", "skills.json"), JSON.stringify(opts.skills)); }
  const handlers = {}, clientHandlers = {}, timeouts = [], logs = [], warns = [];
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
    setInterval: () => 1, clearInterval: () => {},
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
  return { runOne, pending, root, bagApi, logs, warns, fire, clientHandlers, player, runTimers, admin, state, applies, lastApply, notes, learn, levels, chars, players, dataFile, adminLogs, get api() { return exported; } };
}

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n    ") : e}`); }
}
const ADMIN = ["Portkey_Skills.skillsGrant", "Portkey_Skills.skillsScroll", "Portkey_Skills.skillsSettings"];

console.log("Portkey_Skills server");

test("รายการครบ: คาถา 34 · Talent 48 · คัมภีร์ 31 + 48 = 79 ชิ้น", () => {
  const w = makeWorld();
  assert.strictEqual(w.api.spells().length, 34);
  assert.strictEqual(w.api.talents().length, 48);
  assert.strictEqual(Object.keys(w.bagApi.catalog).length, 31 + 48);
  assert.ok(w.bagApi.cats.includes("skills"));
  assert.ok(w.bagApi.catalog.skl_s_avada && w.bagApi.catalog.skl_t_curse_sapper);
  assert.ok(!w.bagApi.catalog.skl_s_basic_cast, "basic cast ไม่มีคัมภีร์");
  // key ไม่ซ้ำ · Talent ที่ต้องมีคาถาก่อน ชี้คาถาที่มีจริง
  const sk = w.api.spells().map((s) => s.key), tk = w.api.talents().map((t) => t.key);
  assert.strictEqual(new Set(sk).size, sk.length); assert.strictEqual(new Set(tk).size, tk.length);
  for (const t of w.api.talents()) { if (t.needs) assert.ok(sk.includes(t.needs), t.key); assert.ok([5, 16, 22].includes(t.lv), t.key); }
  assert.strictEqual(w.api.talents().filter((t) => t.cat === "core").length, 16);
  assert.strictEqual(w.api.talents().filter((t) => t.cat === "dark").length, 10);
});

test("เข้าเกม: ได้แค่คาถาเริ่มต้น คาถาอื่นถูกล็อกกลับ (ล้างเซฟเดิม)", () => {
  const w = makeWorld();
  const p = w.player(1);
  w.clientHandlers["pkskills:hello"](p);
  const a = w.lastApply(p);
  assert.deepStrictEqual([...a.lockIds].sort(), ["Lumos", "Revelio", "Spell_Lumos", "Spell_LumosMaxima", "Spell_LumosSpell", "Spell_Lumos_Unlock", "Spell_Protego", "Spell_Reveal",
    "Spell_Revelio", "Spell_RevelioSpell", "Spell_Revelio_Unlock", "Spell_Stupefy", "Unlock_Lumos", "Unlock_Revelio"]);   // v1.7.0 ชื่อสำรอง Revelio / Lumos
  assert.ok(a.relockIds.includes("Spell_Accio") && a.relockIds.includes("Spell_AvadaKedavra") && a.relockIds.includes("Spell_Expulso"));
  assert.strictEqual(a.lockIds.length + a.relockIds.length, 54);   // 31 + สำรอง Transformation 4 + Revelio 5 + Lumos 5 + Petrificus 4 + Alohomora 5
  assert.strictEqual(a.bonusLoadouts, 0);
  assert.strictEqual(a.talents.length, 48);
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
  assert.strictEqual(a.barMap.transfiguration.key, "transformation");  // ชื่อสำรองก็หาเจอ
  w.fire("chatCommand", p, "/skillbar", "skillbar");
  assert.strictEqual(w.lastApply(p).bar, false);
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
  const w = makeWorld({ perms: { acc1: ADMIN } });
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
  const w = makeWorld({ perms: { acc1: ADMIN } });
  const adm = w.player(1), p = w.player(2);
  assert.match(w.admin(adm, "bulk", { sid: 2, kind: "spell", cat: "damage", on: true }), /5 อัน/);
  assert.match(w.admin(adm, "bulk", { sid: 2, kind: "talent", cat: "dark", on: true }), /10 อัน/);
  assert.match(w.admin(adm, "bulk", { sid: 2, kind: "spell", on: true }), /ให้แล้ว/);
  const a = w.lastApply(p);
  assert.strictEqual(a.relockIds.length, 0);
  assert.strictEqual(a.lockIds.length, 54);
  assert.match(w.admin(adm, "bulk", { sid: 2, kind: "spell", on: false }), /ถอนแล้ว 27 อัน/);  // 31 - 4 คาถาเริ่มต้น
  assert.strictEqual(w.lastApply(p).lockIds.length, 14);   // คาถาเริ่มต้น 4 + ชื่อสำรอง Revelio/Lumos 10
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
  const p = w.player(2, 300, 10);
  w.bagApi.give(p, "skl_t_bombarda_mastery", 1);
  w.bagApi.give(p, "skl_t_incendio_mastery", 1);
  w.bagApi.give(p, "skl_t_protego_mastery", 1);
  w.learn(p, "skl_t_protego_mastery");                       // ต้อง 22
  assert.strictEqual(w.bagApi.items.skl_t_protego_mastery, 1);
  assert.ok(w.notes(p).some((n) => /เลเวล 22/.test(n.msg)));
  w.learn(p, "skl_t_incendio_mastery");                      // Lv 5 แต่ยังไม่มี Incendio
  assert.strictEqual(w.bagApi.items.skl_t_incendio_mastery, 1);
  assert.ok(w.notes(p).some((n) => /ต้องมีคาถา Incendio/.test(n.msg)));
  w.levels[2] = 22;
  w.learn(p, "skl_t_protego_mastery");
  assert.strictEqual(w.bagApi.items.skl_t_protego_mastery, 0);
  assert.ok(w.lastApply(p).talents.find((t) => t.key === "protego_mastery").own);
});

test("คาถาต้องห้าม: Avada Kedavra Mastery ต้องมี Avada Kedavra ก่อน", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } });
  const adm = w.player(1), p = w.player(2, 400, 30);
  w.bagApi.give(p, "skl_t_avada_mastery", 1);
  w.learn(p, "skl_t_avada_mastery");
  assert.strictEqual(w.bagApi.items.skl_t_avada_mastery, 1);
  w.admin(adm, "set", { sid: 2, kind: "spell", key: "avada", on: true });
  w.learn(p, "skl_t_avada_mastery");
  assert.strictEqual(w.bagApi.items.skl_t_avada_mastery, 0);
  assert.ok(w.bagApi.catalog.skl_s_avada.icon === "☠️");
});

test("ตั้งค่าคาถาเริ่มต้น: เพิ่ม Accio = ทุกคนได้ · Stupefy ปิดไม่ได้", () => {
  const w = makeWorld({ perms: { acc1: ADMIN } });
  const adm = w.player(1), p = w.player(2);
  assert.strictEqual(w.admin(adm, "starter", { key: "accio", on: true }), null);
  assert.ok(w.lastApply(p).lockIds.includes("Spell_Accio"));
  assert.match(w.admin(adm, "starter", { key: "stupefy", on: false }).error, /Stupefy/);
  w.admin(adm, "zeroPoints", { on: false });
  assert.strictEqual(w.lastApply(p).zeroPoints, false);
});

test("config.json: ไม่มี Stupefy ในคาถาเริ่มต้น = ใส่กลับให้ · แก้ชื่อ lock ได้", () => {
  const w = makeWorld({ config: { starter: ["protego"], lockIds: { nab_sack: "Spell_Nabsack" } } });
  const p = w.player(2);
  w.clientHandlers["pkskills:hello"](p);
  const a = w.lastApply(p);
  assert.ok(a.lockIds.includes("Spell_Stupefy"));
  assert.ok(a.relockIds.includes("Spell_Nabsack"));
});

test("รายงานจากเกม: จำ id Talent ที่หาเจอ แล้วส่งให้ครั้งหน้า", () => {
  const w = makeWorld();
  const p = w.player(2);
  w.clientHandlers["pkskills:hello"](p);
  w.clientHandlers["pkskills:report"](p, JSON.stringify({ policy: true, resolved: { swift: "Talent_Core_DodgeFast", bogus: "x" }, talentIds: ["Talent_Core_DodgeFast"], points: 0, talentsReady: true }));
  w.runTimers();
  // swift มี id จริงในโค้ดแล้ว (INF_Swift) ไม่จำค่าที่เดา
  assert.ok(!w.dataFile("config").autoTalentIds.swift);
  w.clientHandlers["pkskills:report"](p, JSON.stringify({ policy: true, resolved: { blood_curse: "Talent_DA_Blood" }, talentIds: [], talentsReady: true }));
  w.runTimers();
  assert.strictEqual(w.dataFile("config").autoTalentIds.blood_curse, "Talent_DA_Blood");
  assert.ok(!w.dataFile("config").autoTalentIds.bogus);
  w.clientHandlers["pkskills:hello"](p);
  const T = w.lastApply(p).talents;
  assert.strictEqual(T.find((t) => t.key === "swift").id, "INF_Swift");
  assert.strictEqual(T.find((t) => t.key === "blood_curse").id, "Talent_DA_Blood");
  assert.strictEqual(T.find((t) => t.key === "noxious").id, "Talent_Sanc_Venomous");
});

test("/myskills และ /skillcheck", () => {
  const w = makeWorld();
  const p = w.player(2, 500, 7);
  w.fire("chatCommand", p, "/myskills", "myskills");
  assert.ok(p.chat.some((l) => /Char500 · Lv 7/.test(l)));
  assert.ok(p.chat.some((l) => /^คาถา 7\/34/.test(l)));   // 3 เกมคุมเอง + 4 เริ่มต้น
  p.chat.length = 0;
  w.fire("chatCommand", p, "/skillcheck", "skillcheck");
  assert.ok(p.chat[0].startsWith("Portkey_Skills v"));
  assert.ok(p.chat.some((l) => /Character: Char500 \(id 500\)/.test(l)));
  assert.ok(p.chat.some((l) => /Game report: none yet/.test(l)));
  w.clientHandlers["pkskills:report"](p, JSON.stringify({ policy: true, incantations: ["Accio", "Stupefy"], resolved: { swift: "a" }, talentIds: ["a"], points: 0, talentsReady: true }));
  p.chat.length = 0;
  w.fire("chatCommand", p, "/skillcheck", "skillcheck");
  assert.ok(p.chat.some((l) => /Spell policy: OK/.test(l)));
  assert.ok(p.chat.some((l) => /matched 1\/48/.test(l)));
  assert.ok(p.chat.some((l) => /Talent points: 0/.test(l)));
});

test("v1.1.0 ส่งชื่อคาถาที่มี + คาถาที่วางช่องได้ (ไม่รวมคาถาพื้นฐาน)", () => {
  const w = makeWorld();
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
  assert.strictEqual(T.find((t) => t.key === "swift").id, "INF_Swift");
  const c = w.dataFile("config");
  assert.strictEqual(c.autoTalentIds.swift, "Wrong_Guess"); assert.strictEqual(Object.keys(c.talentIds).length, 0); assert.strictEqual(c.v120, true);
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
});

test("หน้าแอดมิน: รายชื่อผู้เล่น + สกิลของคนที่เลือก", () => {
  const w = makeWorld({ perms: { acc1: ["Portkey_Skills.skillsGrant"] } });
  const adm = w.player(1), p = w.player(2, 600, 12);
  const s = w.state(adm, { sid: 2 });
  assert.strictEqual(s.players.length, 2);
  assert.strictEqual(s.target.char, "Char600");
  assert.strictEqual(s.target.lv, 12);
  assert.ok(s.target.spells.includes("protego"));
  assert.strictEqual(s.perms.skillsScroll, false);
  assert.strictEqual(w.state(adm, { sid: 99 }).target, null);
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

test("💾 บันทึกค่า / ↩️ คืนค่า: เฉพาะ Head_Admin", () => {
  const w = makeWorld({ perms: { acc1: ADMIN, acc3: ADMIN }, heads: ["acc1"] });
  const head = w.player(1), adm = w.player(3), p = w.player(2, 777);
  assert.strictEqual(w.state(head).head, true); assert.strictEqual(w.state(adm).head, false);
  assert.strictEqual(w.state(head).snapshot, null);
  w.admin(adm, "set", { sid: 2, kind: "spell", key: "accio", on: true });
  assert.match(JSON.stringify(w.admin(adm, "snapSave", {})), /Head_Admin/);
  assert.match(w.admin(head, "snapSave", {}), /บันทึกค่าแล้ว \(1 ตัวละคร\)/);
  const snap = JSON.parse(fs.readFileSync(path.join(w.root, "data", "Portkey_Skills", "snapshot.json"), "utf8"));
  assert.deepStrictEqual(snap.byChar["777"].spells, ["accio"]);
  assert.strictEqual(w.state(head).snapshot.by, "P1");
  // แอดมินอื่นแก้หลังบันทึก: มีผลทันที
  w.admin(adm, "set", { sid: 2, kind: "spell", key: "glacius", on: true });
  w.admin(adm, "starter", { key: "accio", on: true });
  assert.ok(w.lastApply(p).lockIds.includes("Spell_Glacius"));
  assert.match(String(JSON.stringify(w.admin(adm, "snapRestore", {}))), /Head_Admin/);
  // Head คืนค่า: กลับไปตามที่บันทึก และส่งให้เกมทันที
  assert.match(w.admin(head, "snapRestore", {}), /คืนค่า/);
  assert.ok(!w.lastApply(p).lockIds.includes("Spell_Glacius"));
  assert.ok(w.lastApply(p).lockIds.includes("Spell_Accio"));
  assert.ok(!w.state(head).starter.includes("accio"));
  assert.deepStrictEqual(w.dataFile("skills").byChar["777"].spells, ["accio"]);
});

test("💾 คืนค่าตอนยังไม่เคยบันทึก = แจ้งเตือน · ไฟล์บันทึกโหลดกลับหลัง restart", () => {
  const w = makeWorld({ perms: { acc1: ADMIN }, heads: ["acc1"] });
  const head = w.player(1);
  assert.match(JSON.stringify(w.admin(head, "snapRestore", {})), /ยังไม่มี/);
  w.admin(head, "snapSave", {});
  const again = makeWorld({ perms: { acc1: ADMIN }, heads: ["acc1"], root: w.root });
  assert.ok(again.state(again.player(1)).snapshot);
});

test("v1.5.0 ประตูกันร่ายเวท: ยังไม่มีไม้ = ล็อกทุกคาถารวม Stupefy · ได้ไม้แล้วปลดทันที · เอาประตูออก = กลับปกติ", () => {
  const w = makeWorld();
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
  const w = makeWorld();
  const p = w.player(1);
  w.clientHandlers["pkskills:hello"](p); w.runTimers();
  const probe = p.events.filter(([e]) => e === "pkskills:probe").pop();
  assert.ok(probe, "probe sent after join");
  assert.ok(probe[1].cands.revelio.includes("Spell_Revelio") && probe[1].cands.revelio.includes("Revelio"));
  w.fire("chatCommand", p, "/skilltest", "skilltest");
  const res = {};
  for (const [k, ids] of Object.entries(probe[1].cands)) res[k] = ids.map((id) => [id, id === "Spell_Accio" ? true : id === "Revelio" ? false : null]);
  w.clientHandlers["pkskills:probe"](p, JSON.stringify({ ok: true, res }));
  const a = w.lastApply(p);
  assert.ok(a.lockIds.includes("Revelio"));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(a.logicUnlock)), ["Revelio"]);   // มีแค่ที่เกมยืนยัน และผู้เล่นมี
  w.runTimers();
  const cfg = w.dataFile("config");
  assert.strictEqual(cfg.autoLockIds.revelio, "Revelio");
  assert.strictEqual(cfg.autoLockIds.accio, undefined);              // ชื่อหลักถูกอยู่แล้ว ไม่ต้องจำ
  const lines = p.chat.join("\n");
  assert.match(lines, /ชื่อปลดล็อกที่เกมรู้จัก: 2\/31/);
  assert.match(lines, /Revelio: Revelio=locked · ใช้: Revelio/);
  assert.match(lines, /Lumos: not found/);
  // แอดมินแก้เองใน config.lockIds ชนะ
  const w2 = makeWorld({ config: { lockIds: { revelio: "Spell_RevealX" }, autoLockIds: { revelio: "Revelio" } } });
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

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
