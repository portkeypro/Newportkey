// เทสจำลองฝั่งผู้เล่น (ArcaneMP client) สำหรับ Portkey_Skills/client/main.js
// รัน: node Portkey_Skills/test/client.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
const NAMES = ["Basic Cast Mastery", "Swift", "Sense of Secrecy I", "Sense of Secrecy II", "Spell Knowledge I", "Spell Knowledge II", "Spell Knowledge III", "Protego Mastery"];

function makeClient(opts = {}) {
  const handlers = {}, sent = [], intervals = [], notes = [];
  const tree = { ready: opts.ready !== false, points: 3, owned: new Set(opts.owned || []) };
  const list = opts.list || NAMES.map((n, i) => ({ id: `Perk_${i}`, name: n, state: "available" }));
  const Talents = {
    available: () => tree.ready,
    list: () => (tree.ready ? list : null),
    has: (id) => tree.owned.has(id),
    grant: (id) => { tree.owned.add(id); return true; },
    remove: (id) => { const h = tree.owned.delete(id); return h; },
    getPoints: () => tree.points,
    addPoints: (n) => { tree.points += n; return true; }, ...(opts.talentApi || {}),
  };
  const policyCalls = [], hold = { v: true, i: false }, uiEv = [];
  const loadouts = opts.loadouts || null, slotCalls = [];
  const slotApi = loadouts ? {
    loadout: (i) => (loadouts[i] ? { index: i, current: opts.current || 0, source: "quick-actions", slots: loadouts[i].slice() } : null),
    currentLoadout: () => opts.current || 0,
    setCurrentLoadout: (i) => { opts.current = i; return true; },
    setLoadoutSlot: (slot, name, i) => { slotCalls.push([slot, name, i]); loadouts[i][slot] = name; return true; },
  } : {};
  const Spells = opts.noSpells ? {} : { ...slotApi, ...(opts.noSetKeys ? {} : { setLoadoutKeysEnabled: (v) => { hold.setKeys = v; } }), setLoadoutWheelEnabled: (v) => { hold.wheel = v; }, setPolicy: (...a) => { if (opts.strict && [...a[0], ...a[2]].some((x) => !/^Spell_(Accio|Stupefy|Expulso)$/.test(x))) throw new Error("unknown lock"); policyCalls.push(a); } };
  const casts = []; if (opts.kb && !opts.noSpells) Spells.cast = (i) => { casts.push(i); return { accepted: true, slot: i, spellName: "Accio", reason: null }; };
  const views = [], hud = { spell: true, calls: [] };
  const Web = opts.noWeb ? undefined : {
    createView: (url, o) => { const v = { id: views.length + 1, url, o, on: {}, emits: [], dead: false }; views.push(v); return v.id; },
    on: (id, ev, fn) => { views[id - 1].on[ev] = fn; }, emit: (id, ev, d) => views[id - 1].emits.push([ev, JSON.parse(d)]),
    destroyView: (id) => { views[id - 1].dead = true; }, focusView: () => true, getScreenSize: () => ({ width: 2560, height: 1440 }),
  };
  const Settings = { getHud: () => ({ spell: hud.spell }), setHud: (o) => { hud.calls.push(o); if ("spell" in o) hud.spell = o.spell; } };
  if (loadouts && !opts.noSpells) { Spells.cooldowns = () => opts.cds || []; }
  const keys = {}, chat = { visible: true, open: false, closes: 0 }, timers = [];
  const ctx = {
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout: (i) => { if (timers[i - 1]) timers[i - 1].dead = true; },
    Key: { bind: (k, st, fn) => { keys[k] = fn; return true; }, ...(opts.kb ? { getLabel: (k) => (opts.kb.th ? { f: "ด" }[k] || "ๅ" : k.toUpperCase()), isDown: (k) => k === "ctrl" && !!opts.kb.ctrl } : {}) },
    Chat: { setUIVisible: (v) => { chat.visible = v; }, isOpen: () => chat.open, close: () => { chat.open = false; chat.closes++; } },
    JSON, Math, Number, String, Object, Array, Set, Map, Error,
    console: { warn: () => {}, log: () => {} },
    setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; }, clearInterval: (i) => { if (intervals[i - 1]) intervals[i - 1].dead = true; },
    Events: { on: (n, fn) => { handlers[n] = fn; }, emit: (ev, v) => { if (ev !== "portkey:chatWho") uiEv.push([ev, v]); }, emitServer: (ev, d) => sent.push([ev, JSON.parse(d)]) },
    Game: { notify: (t) => notes.push(t), ...(opts.noHold ? {} : { setKeySwallowed: (k, v) => { hold[k] = v; }, setActionScreenEnabled: (v) => { hold.v = v; } }) },
    Doors: opts.noDoors ? undefined : { isUnlocked: (id) => (id in (opts.locks || {}) ? opts.locks[id] : null), setLock: (id, v) => { (opts.setLocks = opts.setLocks || []).push([id, v]); opts.locks[id] = v; return true; } },
    Web, Settings, Spells, Talents, SpellLearning: opts.SpellLearning, Speech: { incantations: () => ["Accio", "Stupefy", "Expulso"] },
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  const apply = (policy) => handlers["pkskills:apply"](JSON.stringify(policy));
  const reports = () => sent.filter(([e]) => e === "pkskills:report").map(([, d]) => d);
  const tick = (ms) => intervals.filter((i) => i.ms === ms && !i.dead).forEach((i) => i.fn());
  const runTimers = (ms) => timers.filter((t) => !t.dead && (ms == null || t.ms === ms)).forEach((t) => { t.dead = true; t.fn(); });
  return { casts, hold, uiEv, opts, views, hud, intervals, handlers, sent, tree, apply, reports, policyCalls, tick, notes, loadouts, slotCalls, keys, chat, runTimers };
}
const T = (key, en, own, id = null) => ({ key, en, own, id });

let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n    ") : e}`); } }

console.log("Portkey_Skills client");

const LUMOS = { key: "lumos", en: "Lumos", cat: "utility", img: "" };
const BARMAP = { accio: { key: "accio", en: "Accio", cat: "control", img: "fw://resources/Portkey_Skills/ui/img/spell_accio.png" },
  expulso: { key: "bombarda", en: "Bombarda", cat: "damage", img: "" } };
const P0 = { lockIds: [], relockIds: [], bonusLoadouts: 1, talents: [], zeroPoints: false, barMap: BARMAP };

test("แถบคาถา: เปิดแถบใหม่ ซ่อนแถบเกม · โชว์ชื่อ/สี/รูป/คูลดาวน์ · ชุดคาถา", () => {
  const c = makeClient({ loadouts: [["Accio", "Expulso", null, "Lumos"], [null, null, null, null]], current: 0,
    cds: [{ spell: "Expulso", remaining: 4.25, total: 8 }, { spell: "Lumos", remaining: 0, total: 0 }] });
  c.apply({ ...P0, bar: true, slotNames: [], ownNames: ["Accio", "Expulso", "Lumos"] });
  assert.strictEqual(c.views.length, 1);
  assert.strictEqual(c.views[0].url, "fw://resources/Portkey_Skills/ui/skillbar.html");
  assert.strictEqual(c.views[0].o.focus, false);
  assert.strictEqual(c.hud.spell, false);                       // แถบเดิมของเกมซ่อน
  c.loadouts[0] = ["Accio", "Expulso", null, "Lumos"];
  c.views[0].on["bar:ready"]();
  const st = c.views[0].emits.pop()[1];
  assert.strictEqual(st.sets, 2); assert.strictEqual(st.set, 0);
  assert.strictEqual(st.slots[0].en, "Accio"); assert.strictEqual(st.slots[0].cat, "control"); assert.match(st.slots[0].img, /spell_accio/);
  assert.strictEqual(st.slots[1].en, "Bombarda"); assert.strictEqual(JSON.stringify(st.slots[1].cd), JSON.stringify({ left: 4.25, total: 8 }));
  assert.strictEqual(st.slots[2], null);
  assert.strictEqual(st.slots[3].en, "Lumos"); assert.strictEqual(st.slots[3].cd, null);  // ไม่รู้จัก = ชื่อเดิม ไม่มีสี
  // ไม่เปลี่ยน = ไม่ส่งซ้ำ · เปลี่ยน = ส่ง
  const n = c.views[0].emits.length; c.tick(150); assert.strictEqual(c.views[0].emits.length, n);
  c.loadouts[0][2] = "Accio"; c.tick(150); assert.strictEqual(c.views[0].emits.length, n + 1);
  // apply ซ้ำ ไม่เปิดแถบซ้อน
  c.apply({ ...P0, bar: true, slotNames: [], ownNames: ["Accio", "Expulso", "Lumos"] });
  assert.strictEqual(c.views.length, 1);
  assert.strictEqual(c.reports().pop().bar, "ok");
});

test("/skillbar ปิด: ปิดแถบใหม่ คืนแถบเดิมของเกม · เปิดใหม่ได้", () => {
  const c = makeClient({ loadouts: [["Accio", null, null, null]] });
  c.apply({ ...P0, bar: true, slotNames: [], ownNames: ["Accio"] });
  c.apply({ ...P0, bar: false, slotNames: [], ownNames: ["Accio"] });
  assert.strictEqual(c.views[0].dead, true);
  assert.strictEqual(c.hud.spell, true);
  assert.strictEqual(c.intervals.filter((i) => i.ms === 150 && !i.dead).length, 0);
  assert.strictEqual(c.reports().pop().bar, "off");
  c.apply({ ...P0, bar: true, slotNames: [], ownNames: ["Accio"] });
  assert.strictEqual(c.views.length, 2); assert.strictEqual(c.hud.spell, false);
  c.handlers.resourceStop("Portkey_Skills");
  assert.strictEqual(c.views[1].dead, true); assert.strictEqual(c.hud.spell, true);
});

test("ไม่มี Web (เกมเก่า): ไม่พัง แถบเดิมของเกมยังอยู่", () => {
  const c = makeClient({ noWeb: true, loadouts: [["Accio", null, null, null]] });
  c.apply({ ...P0, bar: true, slotNames: [], ownNames: ["Accio"] });
  assert.strictEqual(c.hud.spell, true);
  assert.strictEqual(c.policyCalls.length, 1);
});

test("เริ่มต้นส่ง hello ให้เซิร์ฟ", () => {
  const c = makeClient();
  assert.strictEqual(c.sent[0][0], "pkskills:hello");
});

test("ปลด/ล็อกคาถาตามเซิร์ฟ (setPolicy)", () => {
  const c = makeClient();
  c.apply({ lockIds: ["Spell_Stupefy", "Spell_Accio"], relockIds: ["Spell_Crucio"], bonusLoadouts: 1, talents: [], zeroPoints: true });
  assert.strictEqual(c.policyCalls.length, 1);
  assert.strictEqual(JSON.stringify(c.policyCalls[0]), JSON.stringify([["Spell_Stupefy", "Spell_Accio"], 1, ["Spell_Crucio"]]));
  const r = c.reports()[0];
  assert.strictEqual(r.policy, true);
  assert.strictEqual(r.incantations.length, 3);
});

test("Talent: จับชื่อถูกตัว (I ไม่ไปจับ II) · ให้ที่มี · ถอนที่ไม่มี · แต้มเป็น 0", () => {
  const c = makeClient({ owned: ["Perk_7"] });   // เดิมมี Protego Mastery ในเซฟ
  c.apply({ lockIds: [], relockIds: [], bonusLoadouts: 0, zeroPoints: true, talents: [
    T("secrecy_1", "Sense of Secrecy I", true), T("secrecy_2", "Sense of Secrecy II", false),
    T("spell_knowledge_1", "Spell Knowledge I", false), T("spell_knowledge_3", "Spell Knowledge III", true),
    T("swift", "Swift", true), T("protego_mastery", "Protego Mastery", false), T("headache", "Headache", true) ] });
  const r = c.reports()[0];
  assert.strictEqual(r.resolved.secrecy_1, "Perk_2");
  assert.strictEqual(r.resolved.secrecy_2, "Perk_3");
  assert.strictEqual(r.resolved.spell_knowledge_1, "Perk_4");
  assert.strictEqual(r.resolved.spell_knowledge_3, "Perk_6");
  assert.strictEqual(r.resolved.headache, undefined);
  assert.ok(c.tree.owned.has("Perk_2") && c.tree.owned.has("Perk_6") && c.tree.owned.has("Perk_1"));
  assert.ok(!c.tree.owned.has("Perk_3") && !c.tree.owned.has("Perk_7"));
  assert.strictEqual(r.granted, 3); assert.strictEqual(r.removed, 1);
  assert.strictEqual(c.tree.points, 0); assert.strictEqual(r.points, 0);
  assert.strictEqual(r.talentIds.length, 8);
});

test("id ที่เซิร์ฟจำไว้ใช้ก่อนชื่อ", () => {
  const c = makeClient({ list: [{ id: "Talent_Core_DodgeFast", name: "Something Else" }] });
  c.apply({ lockIds: [], relockIds: [], talents: [T("swift", "Swift", true, "Talent_Core_DodgeFast")], zeroPoints: false });
  assert.ok(c.tree.owned.has("Talent_Core_DodgeFast"));
  assert.strictEqual(c.tree.points, 3, "zeroPoints ปิด = ไม่แตะแต้ม");
});

test("ต้นไม้ Talent ยังไม่พร้อม: ลองใหม่ทุก 3 วิ จนพร้อม", () => {
  const c = makeClient({ ready: false });
  c.apply({ lockIds: [], relockIds: [], talents: [T("swift", "Swift", true)], zeroPoints: true });
  assert.strictEqual(c.reports()[0].talentsReady, false);
  c.tick(3000);
  assert.strictEqual(c.reports().length, 1);
  c.tree.ready = true;
  c.tick(3000);
  assert.strictEqual(c.reports().length, 2);
  assert.ok(c.tree.owned.has("Perk_1"));
});

test("เลเวลขึ้นได้แต้มใหม่ / Talent หาย: ทุก 15 วิ แก้กลับ", () => {
  const c = makeClient();
  c.apply({ lockIds: [], relockIds: [], talents: [T("swift", "Swift", true)], zeroPoints: true });
  const n = c.reports().length;
  c.tick(15000);
  assert.strictEqual(c.reports().length, n, "ไม่มีอะไรเปลี่ยน = ไม่ทำซ้ำ");
  c.tree.points = 1; c.tree.owned.delete("Perk_1");
  c.tick(15000);
  assert.strictEqual(c.tree.points, 0);
  assert.ok(c.tree.owned.has("Perk_1"));
});

test("เกมไม่มี Spells.setPolicy: ไม่พัง รายงานว่าพลาด", () => {
  const c = makeClient({ noSpells: true });
  c.apply({ lockIds: ["Spell_Accio"], relockIds: [], talents: [], zeroPoints: true });
  const r = c.reports()[0];
  assert.strictEqual(r.policy, false);
  assert.match(r.policyErr, /setPolicy/);
});

test("ชื่อคาถาที่เกมไม่รู้จักทำให้พัง: ลองใหม่เฉพาะชื่อที่เกมรู้จัก", () => {
  const c = makeClient({ strict: true });
  c.apply({ lockIds: ["Spell_Stupefy", "Spell_Accio"], relockIds: ["Spell_Expulso", "Spell_BeastFeed"], talents: [], zeroPoints: true });
  const r = c.reports()[0];
  assert.strictEqual(r.policy, true);
  assert.match(r.policyErr, /retried/);
  assert.strictEqual(JSON.stringify(c.policyCalls[0]), JSON.stringify([["Spell_Stupefy", "Spell_Accio"], 0, ["Spell_Expulso"]]));
});

const BM = { ...BARMAP, lumos: LUMOS }, SL = (...sets) => [0, 1, 2, 3].map((i) => sets[i] || [null, null, null, null]);
test("v1.11.0 ช่องคาถา: ไม่เคยวาง = โล่งทุกชุด · ได้คาถาใหม่ก็ไม่ใส่ให้เอง", () => {
  const c = makeClient({ loadouts: [["Confringo", "Lumos", "Crucio", null], [null, "Glacius", null, null], [null, null, null, null], [null, null, null, null]] });
  const A = { ...P0, bar: false, barMap: BM, cid: "9", slots: SL(), ownNames: ["Stupefy", "Lumos"], slotNames: ["Lumos"] };
  c.apply(A); assert.deepStrictEqual(c.loadouts, SL());
  assert.strictEqual(c.reports()[0].slots.cleared, 4); assert.strictEqual(c.reports()[0].slots.filled, 0);
  c.apply({ ...A, ownNames: ["Stupefy", "Lumos", "Accio"], slotNames: ["Lumos", "Accio"] }); assert.deepStrictEqual(c.loadouts, SL());
  assert.ok(!c.sent.some(([e]) => e === "pkskills:slots"));
});

test("v1.11.0 ช่องคาถา: เข้าเกมได้ที่วางไว้คืน · ถูกล็อก = ว่างชั่วคราวแล้วกลับมา · เปลี่ยนตัวละครใช้ของตัวใหม่", () => {
  const c = makeClient({ loadouts: [["Expulso", "Accio", null, null], ["Lumos", null, null, null], [null, null, null, null], [null, null, null, null]] });
  const A = { ...P0, bar: false, barMap: BM, cid: "9", slots: SL(["accio", null, "bombarda", null], [null, "lumos"]), ownNames: ["Lumos", "Accio", "Expulso"], slotNames: ["Lumos", "Accio", "Expulso"] };
  c.apply(A); const full = SL(["Accio", null, "Expulso", null], [null, "Lumos", null, null]); assert.deepStrictEqual(c.loadouts, full);
  c.apply({ ...A, ownNames: ["Lumos"], slotNames: ["Lumos"], slots: SL() }); assert.deepStrictEqual(c.loadouts[0], [null, null, null, null]);
  c.apply(A); assert.deepStrictEqual(c.loadouts, full);
  c.apply({ ...A, cid: "10", slots: SL() }); assert.deepStrictEqual(c.loadouts, SL());
});

test("v1.11.0 สมุดใช้ไม่ได้ (วางจากหน้าของเกม): ไม่ทับที่ผู้เล่นวาง · เกิดใหม่ช่องหาย = ใส่ของที่จำไว้", () => {
  const c = makeClient({ noWeb: true, loadouts: [[null, null, null, null]] });
  const A = { ...P0, barMap: BM, cid: "9", slots: SL(["accio"]), ownNames: ["Accio", "Lumos"], slotNames: ["Accio", "Lumos"] };
  c.apply({ ...A }); assert.strictEqual(c.loadouts[0][0], "Accio");
  c.loadouts[0] = ["Lumos", null, null, null]; c.tick(30000); assert.strictEqual(c.loadouts[0][0], "Lumos");
  c.loadouts[0] = [null, null, null, null]; c.handlers.localDownedEnded({}); c.runTimers(500); assert.strictEqual(c.loadouts[0][0], "Accio");
});

test("รายงานชื่อ Talent คู่ id (ไว้ใช้ /skillids)", () => {
  const c = makeClient({ list: [{ id: "Talent_Core_DodgeFast", displayName: "Swift" }, { id: "X" }] });
  c.apply({ lockIds: [], relockIds: [], talents: [], zeroPoints: true });
  assert.strictEqual(JSON.stringify(c.reports()[0].talentNames), JSON.stringify(["Talent_Core_DodgeFast=Swift", "X"]));
});

test("v1.2.0 กด T: ปิดช่องพิมพ์แชท + ซ่อนแชท · Esc / T อีกครั้ง / 2 นาที = กลับมา (เกมเก่าที่เปิดสมุดไม่ได้)", () => {
  const c = makeClient({ noWeb: true });
  c.chat.open = true;
  c.keys.t();
  assert.strictEqual(c.chat.visible, false); assert.strictEqual(c.chat.open, false);
  c.chat.open = true; c.runTimers(60);   // ช่องแชทเปิดตามมาทีหลัง: ปิดซ้ำ
  assert.strictEqual(c.chat.open, false);
  c.keys.escape();
  assert.strictEqual(c.chat.visible, true);
  c.keys.t(); assert.strictEqual(c.chat.visible, false);
  c.keys.t(); assert.strictEqual(c.chat.visible, true);
  c.keys.t(); c.runTimers(120000); assert.strictEqual(c.chat.visible, true);
  c.keys.escape(); assert.strictEqual(c.chat.visible, true, "Esc ตอนแชทโชว์อยู่ ไม่ทำอะไร");
});

test("ข้อความแจ้งเตือนจากเซิร์ฟขึ้นจอ", () => {
  const c = makeClient();
  c.handlers["pkskills:notify"](JSON.stringify({ msg: "hi", ok: true }));
  assert.deepStrictEqual(c.notes, ["hi"]);
});

test("ตาย/เกิดใหม่: ส่งค่าเดิมกลับไปให้เกมทันที (0.5 วิ + 3 วิ) และใส่คาถาที่วางไว้คืน", () => {
  const c = makeClient({ loadouts: [[null, null, null, null]] });
  c.apply({ ...P0, cid: "9", slots: [["accio", null, null, null]], lockIds: ["Spell_Accio"], bar: false, slotNames: ["Accio"], ownNames: ["Accio"] });
  const n = c.policyCalls.length;
  c.loadouts[0] = [null, null, null, null];           // เกมล้างช่องตอนเกิดใหม่
  c.handlers.localDownedEnded({ wasDead: true });
  c.runTimers(500); c.runTimers(3000);
  assert.strictEqual(c.policyCalls.length, n + 2);
  assert.strictEqual(JSON.stringify(c.policyCalls[n][0]), JSON.stringify(["Spell_Accio"]));
  assert.strictEqual(c.loadouts[0][0], "Accio");
});

test("ทุก 30 วิ: ส่งค่าเดิมซ้ำ แต่ไม่เติมช่องที่ผู้เล่นเว้นไว้", () => {
  const c = makeClient({ loadouts: [["Accio", null, null, null]] });
  c.apply({ ...P0, cid: "9", slots: [["accio", null, null, null]], lockIds: ["Spell_Accio", "Spell_Expulso"], bar: false, slotNames: ["Accio", "Expulso"], ownNames: ["Accio", "Expulso"] });
  c.loadouts[0][1] = null;
  const n = c.policyCalls.length, r = c.reports().length;
  c.tick(30000);
  assert.strictEqual(c.policyCalls.length, n + 1);
  assert.strictEqual(c.reports().length, r + 1);      // ฝั่งเกมตอบกลับทุกครั้ง (/skillcheck ไม่ขึ้น none yet)
  assert.strictEqual(c.loadouts[0][1], null);
});

test("/skilltest: ถามเกมทีละชื่อ ตอบ true/false/null", () => {
  const c = makeClient({ locks: { Spell_Accio: true, Revelio: false } });
  c.handlers["pkskills:probe"](JSON.stringify({ cands: { accio: ["Spell_Accio"], revelio: ["Spell_Revelio", "Revelio"] } }));
  const r = c.sent.filter(([e]) => e === "pkskills:probe").pop()[1];
  assert.strictEqual(r.ok, true);
  assert.strictEqual(JSON.stringify(r.res), JSON.stringify({ accio: [["Spell_Accio", true]], revelio: [["Spell_Revelio", null], ["Revelio", false]] }));
  const n = makeClient({ noDoors: true });
  n.handlers["pkskills:probe"](JSON.stringify({ cands: { accio: ["Spell_Accio"] } }));
  assert.strictEqual(n.sent.filter(([e]) => e === "pkskills:probe").pop()[1].ok, false);
});

test("ปลดผ่านระบบล็อกของเกม: เฉพาะชื่อที่ยังล็อก · ด่านร่ายเวทปิด = ไม่ปลด", () => {
  const c = makeClient({ locks: { Revelio: false, Spell_Lumos: true } });
  c.apply({ ...P0, bar: false, slotNames: [], ownNames: [], logicUnlock: ["Revelio", "Spell_Lumos", "Nope"] });
  assert.strictEqual(JSON.stringify(c.opts.setLocks), JSON.stringify([["Revelio", true]]));
  assert.strictEqual(c.reports().pop().logic, 1);
  c.apply({ ...P0, bar: false, slotNames: [], ownNames: [], logicUnlock: [] });     // แอดมินถอน › ล็อกกลับเฉพาะที่ระบบนี้ปลด
  assert.strictEqual(JSON.stringify(c.opts.setLocks), JSON.stringify([["Revelio", true], ["Revelio", false]]));
  const g = makeClient({ locks: { Revelio: false } });
  g.apply({ ...P0, bar: false, slotNames: [], ownNames: [], blocked: true, logicUnlock: ["Revelio"] });
  assert.strictEqual(g.opts.setLocks, undefined);
});

// ------------------------------- v1.8.0 -------------------------------
const BOOK = (over = {}) => ({ sets: 1, blocked: "", spells: [{ key: "accio", game: "Accio", own: true, slot: true }, { key: "bombarda", game: "Expulso", own: true, slot: true }, { key: "lumos", game: "Lumos", own: false, slot: true }, { key: "protego", game: "Protego", own: true, slot: false }], ...over });
const openBook = (c, over) => { c.keys.i(); const v = c.views[c.views.length - 1]; v.on["bk:ready"](); c.handlers["pkskills:book"](JSON.stringify(BOOK(over))); return v; };
const lastOf = (v, ev) => v.emits.filter(([e]) => e === ev).pop()[1];

test("สมุดคาถา: กด I เปิดของเรา ปิดหน้าเกม ซ่อนแชท · ปิดแล้วแชทกลับมา", () => {
  const c = makeClient({ loadouts: [["Accio", null, null, null], [null, null, null, null]] });
  c.keys.i(); assert.strictEqual(c.views.length, 0, "ยังไม่ได้ข้อมูล = ยังไม่เปิด");
  c.apply({ ...P0, bar: false, slots: [["accio"]], ownNames: ["Accio", "Expulso"], slotNames: ["Accio", "Expulso"] });
  assert.strictEqual(c.hold.v, false); assert.strictEqual(c.hold.i, true, "เกมไม่รับปุ่ม I");
  c.keys.t(); assert.strictEqual(c.views.length, 0, "T ไม่เปิดสมุดแล้ว"); assert.strictEqual(c.chat.visible, true, "T = แชทใช้ได้ปกติ");
  const v = openBook(c);
  assert.match(v.url, /spellbook\.html$/); assert.strictEqual(v.o.focus, true); assert.strictEqual(c.chat.visible, false);
  assert.ok(c.sent.some(([e]) => e === "pkskills:bookGet"));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(lastOf(v, "bk:slots").sets[0])), ["accio", null, null, null]);
  c.runTimers(120000); assert.strictEqual(c.chat.visible, false, "สมุดยังเปิดอยู่ แชทยังซ่อน");
  v.on["bk:close"](); assert.ok(v.dead); assert.strictEqual(c.chat.visible, true);
  assert.deepStrictEqual(c.uiEv, [["portkey:uiOpen", true], ["portkey:uiOpen", false]]);
  const w = openBook(c); c.keys.i(); assert.ok(w.dead, "I ซ้ำ = ปิด");
});

test("สมุดคาถา: วาง สลับ เอาออก · กันวางคาถาที่ไม่มี / ไม่ต้องวาง / ชุดที่ล็อก", () => {
  const c = makeClient({ loadouts: [["Accio", "Expulso", null, null], [null, null, null, null]] });
  c.apply({ ...P0, bar: false, cid: "9", slots: [["accio", "bombarda"]], ownNames: ["Accio", "Expulso"], slotNames: ["Accio", "Expulso"] });
  const saved = () => c.sent.filter(([e]) => e === "pkskills:slots").pop()[1];
  const v = openBook(c), put = (set, slot, key) => v.on["bk:place"](JSON.stringify({ set, slot, key }));
  put(0, 0, "bombarda"); assert.deepStrictEqual(c.loadouts[0], ["Expulso", "Accio", null, null]);
  assert.strictEqual(saved().cid, "9"); assert.deepStrictEqual(saved().sets[0], ["bombarda", "accio", null, null]);
  put(0, 2, "accio"); assert.deepStrictEqual(c.loadouts[0], ["Expulso", null, "Accio", null]);
  put(0, 0, null); assert.deepStrictEqual(c.loadouts[0], [null, null, "Accio", null]);
  put(0, 1, "lumos"); put(0, 1, "protego"); put(1, 0, "accio"); put(0, 9, "accio"); put(0, 1, "x");
  assert.deepStrictEqual(c.loadouts, [[null, null, "Accio", null], [null, null, null, null]]);
  assert.deepStrictEqual(saved().sets[0], [null, null, "accio", null]);
  // เซิร์ฟส่งข้อมูลเก่ามาทีหลัง = ยึดที่วางในเครื่อง
  c.apply({ ...P0, bar: false, cid: "9", slots: [["accio", "bombarda"]], ownNames: ["Accio", "Expulso"], slotNames: ["Accio", "Expulso"] }); assert.deepStrictEqual(c.loadouts[0], [null, null, "Accio", null]);
});

test("สมุดเปิดไม่ขึ้นใน 6 วิ: คืนหน้า T ของเกม", () => {
  const c = makeClient({ loadouts: [[null, null, null, null]] });
  c.apply({ ...P0, bar: false, ownNames: [], slotNames: [] });
  c.keys.i(); c.runTimers(6000);
  assert.strictEqual(c.hold.v, true); assert.strictEqual(c.hold.i, false); assert.ok(c.views[0].dead); assert.strictEqual(c.chat.visible, true);
  c.apply({ ...P0, bar: false, ownNames: [], slotNames: [] }); assert.strictEqual(c.hold.v, true);
  c.keys.i(); assert.strictEqual(c.views.length, 1); assert.match(c.notes.pop(), /กด T/);
  c.keys.t(); assert.strictEqual(c.chat.visible, false); assert.match(c.reports().pop().book, /game screen/);
});

test("ปี 1: อยู่ชุดที่ล็อก = กลับไปชุดที่ 1 · hello ซ้ำจนได้ข้อมูล · ร่าย Protego แจ้งเซิร์ฟเฉพาะคนมี Talent", () => {
  const c = makeClient({ loadouts: [[null, null, null, null], [null, null, null, null]], current: 1 });
  c.tick(5000); assert.strictEqual(c.sent.filter(([e]) => e === "pkskills:hello").length, 2);
  c.apply({ ...P0, bonusLoadouts: 0, bar: false, ownNames: [], slotNames: [] });
  assert.strictEqual(c.opts.current, 0); c.tick(5000); assert.strictEqual(c.sent.filter(([e]) => e === "pkskills:hello").length, 2);
  c.handlers.localSpellCast("/Game/Spells/Protego"); assert.ok(!c.sent.some(([e]) => e === "pkskills:protego"));
  c.apply({ ...P0, bonusLoadouts: 0, bar: false, ownNames: [], slotNames: [], protegoMana: true });
  c.handlers.localSpellCast("/Game/Spells/Accio"); c.handlers.localSpellCast("/Game/Spells/Protego");
  assert.strictEqual(c.sent.filter(([e]) => e === "pkskills:protego").length, 1);
});

test("v1.9.0 แถบคาถา: เกมไม่ส่งข้อมูลช่อง = 4 ช่องว่าง · ร่ายคาถา = สั่งแถบขึ้น", () => {
  const c = makeClient({ loadouts: [] });
  c.apply({ ...P0, bar: true, ownNames: [], slotNames: [] }); c.views[0].on["bar:ready"]();
  const st = c.views[0].emits.filter(([e]) => e === "bar:state").pop()[1]; assert.deepStrictEqual(JSON.parse(JSON.stringify(st.slots)), [null, null, null, null]);
  assert.strictEqual(c.reports().pop().slotData, false);
  c.handlers.localSpellCast("/Game/Spells/Accio"); assert.strictEqual(c.views[0].emits.pop()[0], "bar:show");
});

test("v1.9.0 Talent: ให้ตาม id จริง ไม่เดาจากชื่อ · ความสามารถไม่ติด = ใส่ซ้ำไม่เกิน 3 ครั้ง เกิดใหม่นับใหม่", () => {
  const added = []; let tag = false;
  const c = makeClient({ list: [{ id: "INF_Swift", name: "Swift", state: "available" }, { id: "Talent_Core_DodgeFast", name: "Swift", state: "available" }],
    talentApi: { hasAbilityTag: () => tag, addAbility: (id) => { added.push(id); return true; } } });
  const t = (id) => [{ key: "swift", en: "Swift", id, own: true, tag: "RPGAbility.Talent.Core.Talent_Core_DodgeFast" }];
  const go = () => { c.apply({ ...P0, bar: false, ownNames: [], slotNames: [], talents: t("Talent_Core_DodgeFast") }); c.runTimers(2000); };
  go(); assert.deepStrictEqual(added, ["Talent_Core_DodgeFast"]); assert.deepStrictEqual([...c.tree.owned], ["Talent_Core_DodgeFast"]); assert.match(c.reports().pop().swift, /ability missing/);
  go(); go(); go(); assert.strictEqual(added.length, 3);
  c.handlers.localDownedEnded(); go(); assert.strictEqual(added.length, 4);
  tag = true; go(); assert.strictEqual(added.length, 4); assert.match(c.reports().pop().swift, /^OK/);
  c.apply({ ...P0, bar: false, ownNames: [], slotNames: [], talents: t("Nope") }); assert.strictEqual(c.reports().pop().swift, "id not found");
});

test("v1.10.0 Swift ใช้มานา: แจ้งเฉพาะหายตัวแวบ · เซิร์ฟสั่งพัก = ถอด แล้วใส่คืน", () => {
  const c = makeClient({ list: [{ id: "Talent_Core_DodgeFast", name: "Swift", state: "available" }] }), n = () => c.sent.filter(([e]) => e === "pkskills:swift").length;
  c.apply({ ...P0, bar: false, ownNames: [], slotNames: [], talents: [T("swift", "Swift", true, "Talent_Core_DodgeFast")] });
  for (const i of [{ kind: "roll", refused: false }, { kind: "combat", refused: false }, { kind: "blink", refused: true }, null]) c.handlers.localDodged(i);
  assert.strictEqual(n(), 0); c.handlers.localDodged({ kind: "blink", refused: false }); assert.strictEqual(n(), 1);
  c.handlers["pkskills:swift"](JSON.stringify({ hold: true })); assert.ok(!c.tree.owned.has("Talent_Core_DodgeFast")); c.tick(30000); assert.ok(!c.tree.owned.has("Talent_Core_DodgeFast")); assert.match(c.reports().pop().swift, /paused/);
  c.handlers["pkskills:swift"](JSON.stringify({ hold: false })); assert.ok(c.tree.owned.has("Talent_Core_DodgeFast"));
});

test("v1.14.0 ปิดปุ่มสลับชุดคาถา ไม่แตะลูกกลิ้ง · เกมไม่มีคำสั่งนี้ = รายงาน ไม่พัง", () => {
  const c = makeClient({ loadouts: [[null, null, null, null]] }); c.apply({ ...P0, bar: false });
  assert.strictEqual(c.hold.setKeys, false); assert.strictEqual(c.hold.wheel, undefined); assert.strictEqual(c.reports().pop().setKeys, "ok");
  const o = makeClient({ noSetKeys: true, loadouts: [[null, null, null, null]] }); o.apply({ ...P0, bar: false });
  assert.strictEqual(o.reports().pop().setKeys, "not supported"); assert.strictEqual(o.policyCalls.length, 1);
});

test("v1.17.0 แป้นไทย: กด 1-4 ระบบร่ายให้ครั้งเดียว · แป้นอังกฤษปล่อยเกมร่ายเอง · Ctrl ไม่ร่าย", () => {
  const kb = { th: false }, c = makeClient({ kb, loadouts: [[null, null, null, null]] }); c.apply({ ...P0, bar: false });
  c.keys["1"](); assert.deepStrictEqual(c.casts, []); assert.strictEqual(c.hold["1"], undefined); assert.match(c.reports().pop().castKeys, /^English/);
  kb.th = true; c.tick(1000); for (const k of ["1", "2", "3", "4"]) { assert.strictEqual(c.hold[k], true); c.keys[k](); }
  assert.deepStrictEqual(c.casts, [0, 1, 2, 3]);
  kb.ctrl = true; c.keys["1"](); assert.strictEqual(c.casts.length, 4); kb.ctrl = false;
  c.apply({ ...P0, bar: false }); assert.match(c.reports().pop().castKeys, /^other language .* last 4: ok/);
  kb.th = false; c.keys["2"](); assert.deepStrictEqual(c.casts.slice(4), [1]); assert.strictEqual(c.hold["2"], false);   // เพิ่งสลับกลับ เกมยังไม่เห็นปุ่มนี้
  c.keys["2"](); assert.strictEqual(c.casts.length, 5);
  kb.th = true; c.keys["3"](); assert.deepStrictEqual(c.casts.slice(5), [2]);   // เพิ่งสลับเป็นไทย ยังไม่ถึงรอบเช็ก
  const o = makeClient({ loadouts: [[null, null, null, null]] }); o.apply({ ...P0, bar: false }); assert.strictEqual(o.reports().pop().castKeys, "not supported"); assert.strictEqual(o.keys["1"], undefined);
});

// ================= v1.18.0 คาบฝึก =================
function lessonClient(o = {}) {
  const defs = new Set(), S = { calls: [], refuse: "", supportedSpells: () => ["Revelio", "Lumos"], lessons: () => [...defs],
    define: (id, d) => { S.calls.push(["define", id, d.icon || "", d.art ? d.art.path : ""]); if (o.badArt && d.art) return { ok: false, reason: "file-not-found" }; if (o.badIcon && d.icon) return { ok: false, reason: "invalid-image" }; defs.add(id); return { ok: true, reason: null }; }, undefine: (id) => defs.delete(id),
    start: (n) => { S.calls.push(["start", n]); return S.refuse ? { started: false, reason: S.refuse } : { started: true, requestId: 7 }; }, cancel: (id) => { S.calls.push(["cancel", id]); return true; } };
  const c = makeClient({ SpellLearning: S, ...o }); c.S = S; c.les = (d) => c.handlers["pkskills:lesson"](JSON.stringify(d));
  c.open = (x) => c.les({ op: "open", token: "T", state: "invite", en: "Protego", th: "โล่", names: ["Protego"], glyph: { id: "pk_s_protego", title: "PROTEGO", path: [[1, 1]], checkpoints: [], chaser: {}, icon: "ui/img/spell_protego.png", ...(o.art ? { art: { path: "a.png", mask: "a_m.png" } } : {}) }, ...x });
  c.card = () => c.views.filter((v) => /lesson\.html/.test(v.url)).pop(); c.said = () => c.sent.filter(([e]) => e === "pkskills:lesson").map(([, d]) => d.ev);
  c.fin = (status, requestId = 7) => c.handlers.spellLearningFinished({ requestId, status, spell: "x" }); c.ui = () => c.uiEv.filter(([e]) => e === "portkey:uiOpen").map(([, v]) => v);
  c.last = () => { const v = c.card(); return v.emits[v.emits.length - 1][1]; };
  return c;
}
test("v1.18.0 การ์ดชวน: F เป็นของการ์ด · เข้าฝึก › ไม่ผ่าน › ลองใหม่ › ผ่าน", () => {
  const c = lessonClient(); c.open(); const v = c.card(); assert.strictEqual(v.o.focus, false); v.on["les:ready"](); assert.strictEqual(c.last().state, "invite"); assert.deepStrictEqual(c.ui(), [true]);
  c.keys.f(); assert.deepStrictEqual(c.S.calls.map((x) => x[0]), ["define", "start"]); assert.deepStrictEqual(c.ui(), [true], "v1.19.0 ระหว่างเล่นยังถือหน้าจอไว้"); assert.strictEqual(c.last().state, "");
  c.keys.f(); assert.strictEqual(c.S.calls.length, 2, "กดซ้ำระหว่างเล่นไม่เริ่มซ้อน");
  c.fin("failed", 99); c.fin("failed"); assert.strictEqual(c.last().state, "fail"); c.keys.f(); c.fin("completed"); assert.deepStrictEqual(c.said(), ["start", "fail", "start", "done"]);
  c.les({ op: "pass", token: "T", h: "ได้คาถา Protego", t: "ตรา", book: true }); assert.strictEqual(c.last().state, "pass"); c.runTimers(9000); assert.ok(c.card().dead);
});
test("v1.18.0 Backspace = ไว้ก่อน แล้วยังกด F ได้ · พิมพ์แชท / หน้าต่างอื่นเปิด = F ไม่ทำงาน", () => {
  const c = lessonClient(); c.open(); c.card().on["les:ready"](); c.keys.backspace(); assert.strictEqual(c.last().state, "later"); assert.deepStrictEqual(c.ui(), [true, false]);
  c.handlers["portkey:uiOpen"](true); c.keys.f(); c.runTimers(200); assert.strictEqual(c.S.calls.length, 0);
  c.handlers["portkey:uiOpen"](false); c.keys.f(); c.runTimers(200); assert.ok(c.S.calls.some((x) => x[0] === "start"));
  const d = lessonClient(); d.open(); d.runTimers(15000); d.card().on["les:ready"](); assert.strictEqual(d.last().state, "later", "ไม่กดใน 15 วิ = ย่อการ์ด");
});
test("v1.18.0 มีบทของเกม = ใช้ของเกม · ไอคอนใช้ไม่ได้ = ใช้ลายเดิมไม่มีไอคอน · เกมไม่ยอมเปิด = บอก", () => {
  const c = lessonClient(); c.open({ names: ["Lumos"] }); c.keys.f(); assert.deepStrictEqual(c.S.calls, [["start", "Lumos"]]);
  const d = lessonClient({ badIcon: true }); d.open(); d.keys.f(); assert.deepStrictEqual(d.S.calls.map((x) => x[0]), ["define", "define", "start"]);
  const e = lessonClient(); e.S.refuse = "ui-busy"; e.open(); e.keys.f(); assert.deepStrictEqual(e.said(), ["start", "err"]); assert.match(e.notes.pop(), /ui-busy/);
  const f = makeClient({}); f.handlers["pkskills:lesson"](JSON.stringify({ op: "open", token: "T", state: "auto", en: "X" })); assert.strictEqual(f.sent.filter(([x, y]) => x === "pkskills:lesson" && y.ev === "err").length, 1);
});
test("v1.18.0 จบคาบกลางมินิเกม = ยกเลิกให้ · แป้นไทยระหว่างเล่นไม่แย่งปุ่ม 1-4", () => {
  const c = lessonClient({ kb: { th: true } }); assert.strictEqual(c.hold["1"], true); c.open(); c.keys.f(); assert.strictEqual(c.hold["1"], false); c.keys["1"](); assert.strictEqual(c.casts.length, 0);
  c.les({ op: "close", token: "T", msg: "จบคาบ" }); assert.ok(c.S.calls.some((x) => x[0] === "cancel" && x[1] === 7)); assert.strictEqual(c.hold["1"], true); assert.ok(!c.said().includes("done"));
});
test("v1.18.0 /lessoncheck ฝั่งเกม: ส่งรายชื่อบท และลองลายทุกอัน", () => {
  const c = lessonClient(); c.les({ op: "check" }); c.les({ op: "define", list: [{ id: "a", title: "A" }, { id: "b", title: "B" }] });
  const d = c.sent.filter(([e]) => e === "pkskills:lesson").map(([, x]) => x); assert.deepStrictEqual(d[0].names, ["Revelio", "Lumos"]); assert.strictEqual(d[1].ok, 2); assert.strictEqual(c.S.lessons().length, 0);
});
test("v1.18.1 รูปเส้นทองคู่: ส่งให้เกม · ไอคอนเสียยังได้รูปเส้น · เกมไม่รับรูปเส้น = เส้นเดิม เปิดได้ และรายงานเหตุผล", () => {
  const run = (o) => { const c = lessonClient({ art: true, ...o }); c.open(); c.keys.f(); assert.strictEqual(c.S.calls.pop()[0], "start"); return c.S.calls.map((x) => [x[2] ? "icon" : "", x[3] ? "art" : ""].filter(Boolean).join("+")); };
  assert.deepStrictEqual(run({}), ["icon+art"]); assert.deepStrictEqual(run({ badIcon: true }), ["icon+art", "art"]); assert.deepStrictEqual(run({ badArt: true }), ["icon+art", "art", "icon"]);
  const rep = (o) => { const c = lessonClient(o); c.les({ op: "define", list: [{ id: "a", title: "A", art: { path: "a", mask: "b" } }, { id: "b", title: "B" }] }); return c.sent.filter(([e]) => e === "pkskills:lesson").pop()[1]; };
  let d = rep({}); assert.deepStrictEqual([d.ok, d.art, d.artErr], [2, 1, ""]); d = rep({ badArt: true }); assert.deepStrictEqual([d.ok, d.art, d.artErr], [2, 0, "a file-not-found"]);
});

test("v1.19.0 มินิเกมเป็นหน้าหลัก: ถือหน้าจอจนจบ · หน้าอื่นปิดแล้วถือต่อ · เลือกไว้ก่อน = ปล่อย", () => {
  const c = lessonClient(); c.open({ state: "auto" }); assert.deepStrictEqual(c.ui(), [true]);
  c.handlers["portkey:uiOpen"](true); c.handlers["portkey:uiOpen"](false); c.runTimers(50); assert.deepStrictEqual(c.ui(), [true, true]);
  c.fin("cancelled"); assert.strictEqual(c.ui().pop(), false);
  const d = lessonClient(); d.open({ state: "auto" }); d.fin("completed"); assert.deepStrictEqual(d.ui(), [true]); d.les({ op: "pass", token: "T", h: "x" }); assert.strictEqual(d.ui().pop(), false);
});
test("v1.19.0 บทของเกมใช้เวลาไฟแดงของเรา · เกมไม่รับ = เปิดบทของเกมตรงๆ", () => {
  const ch = { story: 4, easy: 4, normal: 4, hard: 4 }, seen = []; const c = lessonClient(), old = c.S.define; c.S.define = (id, d) => { seen.push([id, d]); return old(id, d); };
  c.open({ names: ["Lumos"], chaser: ch, state: "auto" }); assert.strictEqual(seen[0][1].look, "Lumos"); assert.strictEqual(seen[0][1].chaser.story, 4); assert.ok(!("path" in seen[0][1])); assert.deepStrictEqual(c.S.calls.pop(), ["start", "pk_look"]);
  const d = lessonClient(); d.S.define = () => ({ ok: false, reason: "unknown-look" }); d.open({ names: ["Lumos"], chaser: ch, state: "auto" }); assert.deepStrictEqual(d.S.calls.pop(), ["start", "Lumos"]);
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
