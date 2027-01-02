// เทสจำลองเซิร์ฟ ArcaneMP สำหรับ Portkey_NPC/server/main.js
// รัน: node Portkey_NPC/test/server.test.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const assert = require("assert");
const J = (v) => JSON.parse(JSON.stringify(v));
const eq = (a, b, m) => assert.deepStrictEqual(J(a), J(b), m);

const RES_DIR = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(RES_DIR, "server", "main.js"), "utf8");

const VER = require("../package.json").version;
const ALL_FORMS = require("../server/forms.js")({ readJson: () => ({}), num: (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d) }).FORMS.map((f) => f.id);

function makeWorld(opts = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pknpc-"));
  const dir = path.join(root, "resources", "Portkey_NPC");
  fs.mkdirSync(path.join(dir, "server"), { recursive: true });
  fs.copyFileSync(path.join(RES_DIR, "package.json"), path.join(dir, "package.json"));
  fs.copyFileSync(path.join(RES_DIR, "server", "forms.js"), path.join(dir, "server", "forms.js"));
  fs.copyFileSync(path.join(RES_DIR, "server", "gnome.js"), path.join(dir, "server", "gnome.js"));
  if (opts.forms !== undefined) { fs.mkdirSync(path.join(root, "data", "Portkey_NPC"), { recursive: true }); fs.writeFileSync(path.join(root, "data", "Portkey_NPC", "forms.json"), typeof opts.forms === "string" ? opts.forms : JSON.stringify(opts.forms)); }
  const dataFile = path.join(root, "data", "Portkey_NPC", "config.json");
  if (opts.morphs !== undefined) { fs.mkdirSync(path.join(root, "data", "Portkey_NPC"), { recursive: true }); fs.writeFileSync(path.join(root, "data", "Portkey_NPC", "morphs.json"), opts.morphs); }
  if (opts.cfg !== undefined) { fs.mkdirSync(path.dirname(dataFile), { recursive: true }); fs.writeFileSync(dataFile, typeof opts.cfg === "string" ? opts.cfg : JSON.stringify(opts.cfg)); }
  const handlers = {}, clientHandlers = {}, timeouts = [], logs = [], warns = [], intervals = [], players = [], logged = [];
  const perms = opts.perms || { acc1: ["Portkey_NPC.npcManage"] };
  const heads = opts.heads || ["acc1"];
  const apis = {}, pages = {}, notes = [], meta = {};
  if (!opts.noHost) apis["sixski-admin"] = { can: (p, perm) => (perms[p.accountId] || []).includes(perm), registerPerms: (...a) => { apis["sixski-admin"].perms = a; return 1; }, log: (...a) => logged.push(a),
    isHead: (p) => heads.includes(p.accountId), notify: (p, msg, ok = true) => notes.push({ p: p.id, msg, ok }),
    registerPage: (def) => { pages[def.id] = def; return true; }, get page() { return pages.npc; }, unregisterPage: () => true, refreshPage: () => { apis["sixski-admin"].refreshed = (apis["sixski-admin"].refreshed || 0) + 1; } };
  // กระเป๋าจำลอง + เวลาปลอม + สัตว์ที่เซิร์ฟรองรับ (v1.5.0)
  const objs = new Map(), clock = { t: Date.now() }, bag = { items: {}, defs: {}, menus: {}, fx: {}, closed: 0 }, fxs = [], down = new Set();
  if (opts.bag !== false) apis.Portkey_Bag = { ensureItem: (id, d) => { bag.defs[id] = bag.defs[id] || d; return true; }, registerItemMenu: (id, m) => { bag.menus[id] = m; }, unregisterItemMenu: (id) => { delete bag.menus[id]; },
    registerEffect: (d) => { bag.fx[d.type] = d; }, unregisterEffect: (t) => { delete bag.fx[t]; }, accountKey: (p) => `char:${p.accountId}`, count: (p, id) => (bag.items[p.accountId] || {})[id] || 0,
    take: (p, id, n) => { const it = bag.items[p.accountId] || {}; if (!(it[id] >= n)) return false; it[id] -= n; return true; }, give: (p, id, n) => { const it = (bag.items[p.accountId] = bag.items[p.accountId] || {}); it[id] = (it[id] || 0) + n; return { ok: true }; }, closeBag: () => { bag.closed++; } };
  apis["sixski-hud"] = { isDown: (p) => down.has(p.id) };
  const species = opts.species || ALL_FORMS;
  const FLIERS = ["Owl", "Kestrel", "Phoenix"], ATKS = { Troll_Forest: ["swing", "smash", "throw"], Wolf: ["bite"] };
  const PlayerClass = { animalForms: () => species.map((id) => ({ id, colors: id === "Kneazle" ? [{ id: "Tabby" }] : [], canFly: FLIERS.includes(id), attacks: ATKS[id] || [] })) };
  const sounds = [], badEv = opts.badSounds || [];
  const AudioApi = { playSoundOnPlayer: (p, ev, o) => { if (badEv.includes(ev)) throw new Error("unknown event"); sounds.push(["on", p.id, ev, o.range]); return 1; },
    playSoundForPlayer: (p, ev) => { if (badEv.includes(ev)) throw new Error("unknown event"); sounds.push(["for", p.id, ev]); return 1; } };
  const allowedIds = opts.allowed;   // undefined = ทุกชื่อ
  const coreApi = opts.noCore ? null : {
    characters: { active: (p) => (p.charId ? { id: p.charId } : null) },
    metadata: {
      setCharacter: async (cid, k, v) => { if (opts.metaFail) throw new Error("db down"); meta[`${cid}:${k}`] = v; },
      deleteCharacter: async (cid, k) => { delete meta[`${cid}:${k}`]; },
    },
  };
  const ctx = {
    require, process, JSON, Math, Number, String, Object, Array, Date: { now: () => clock.t }, Map, Set, Error, Promise, RegExp,
    __dirname: path.join(dir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => warns.push(a.join(" ")), error: (...a) => warns.push(a.join(" ")) },
    setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; }, clearInterval: () => {},
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; }, clearTimeout: () => {},
    Events: { on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); }, onClient: (n, fn) => { clientHandlers[n] = fn; } },
    Exports: { register: (n, v) => { ctx.__api = v; }, get: (res) => apis[res] || null },
    PlayerManager: { getAll: () => players },
    Imports: { get: (n) => (n === "hmp-core" ? coreApi : null) },
    ...(opts.noForms ? {} : { Player: PlayerClass }), ...(opts.noAudio ? {} : { Audio: AudioApi }), WorldObject: { create: (k, m, o) => { const x = { key: k, mesh: m, ...o, setMaterialParam() {}, setVirtualWorld(w, a) { this.area = a; } }; objs.set(k, x); return x; }, destroy: (k) => objs.delete(k) }, Fx: { create: (k, a) => { fxs.push([k, a]); return {}; }, destroy: () => {} },
    ...(opts.noIsAllowed ? {} : { Character: { isAllowed: (id) => (allowedIds ? allowedIds.includes(id) : true) } }),
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "Portkey_NPC/server/main.js" });
  const fire = (n, ...a) => (handlers[n] || []).forEach((fn) => fn(...a));
  const player = (id) => {
    const p = { id, accountId: `acc${id}`, nickname: `P${id}`, charId: 100 + id, tm: "", chat: [], events: [],
      form: null, dmg: 1, seat: null, atks: [], playAnimalAttack(a) { this.atks.push(a); return 1; }, get damageGivenMultiplier() { return this.dmg; }, setDamageGivenMultiplier(v) { this.dmg = v; }, beastSeat() { return this.seat; }, getAnimalForm() { return this.form; },
      setAnimalForm(f) { if (f) { if (!species.includes(f.species) || (opts.refuse || []).includes(f.species)) throw new RangeError(`bad species ${f.species}`); if (f.color && !(f.look === "cat" ? /^(Default|Variation\d)$/ : /^Tabby$/).test(f.color)) throw new RangeError("bad color"); } this.form = f ? { ...f } : null; },
      setTransmog(x) { this.tm = String(x); }, getTransmog() { return this.tm; }, at: { x: 0, y: 0, z: 0, areaId: "Overland", regionId: "HOG_GreatHall" },
      sendChat(m) { this.chat.push(m); }, seen: true, setVisible(v) { this.seen = v; }, isVisible() { return this.seen; }, emit(ev, d) { this.events.push([ev, JSON.parse(d)]); },
      location() { return { areaId: this.at.areaId, regionId: this.at.regionId, position: { x: this.at.x, y: this.at.y, z: this.at.z } }; },
      teleport(x, y, z) { this.at = { ...this.at, x, y, z }; this.tp = [x, y, z]; } };
    players.push(p); return p;
  };
  const runTimeouts = () => { const t = timeouts.splice(0); t.forEach((fn) => fn()); };
  const tick = (ms) => intervals.filter((i) => i.ms === ms).forEach((i) => i.fn());
  const admin = (p, type, data) => apis["sixski-admin"].page.act(p, type, data);
  const sent = (p, ev) => p.events.filter(([e]) => e === ev).map(([, d]) => d);
  const last = (p, ev) => { const s = sent(p, ev); return s[s.length - 1]; };
  const saved = () => JSON.parse(fs.readFileSync(dataFile, "utf8"));
  const morph = (p, type, data) => pages.morph.act(p, type, data);
  const flush = () => new Promise((r) => setImmediate(r));
  const giveFrog = (p, n = 1) => apis.Portkey_Bag.give(p, "chocolate_frog", n);
  const eat = (p) => bag.menus.pkfrog.run(p, "chocolate_frog", "eat");
  const pass = (sec) => { for (let i = 0; i < sec; i++) { clock.t += 1000; tick(1000); } };
  const formsSaved = () => JSON.parse(fs.readFileSync(path.join(root, "data", "Portkey_NPC", "forms.json"), "utf8"));
  return { objs, sounds, bag, fxs, down, clock, giveFrog, eat, pass, formsSaved, pages, notes, meta, morph, flush, root, apis, logs, warns, logged, fire, clientHandlers, player, runTimeouts, tick, admin, sent, last, saved, ctx, players, dataFile, start: () => fire("resourceStart", "Portkey_NPC") };
}

let pass = 0, fail = 0;
const queue = [];
function test(name, fn) { queue.push([name, fn]); }
console.log("Portkey_NPC server");

test("ค่าตั้งต้น: เปิดทั้งเซิร์ฟ · ทุกพื้นที่ปิด · ซ่อนคนขายของของเกม · ลงหน้าแอดมิน + สิทธิ์", () => {
  const w = makeWorld(); w.start();
  const p = w.player(1);
  w.clientHandlers["pknpc:hello"](p);
  eq(w.last(p, "pknpc:cfg"), { cfg: { on: true, hide: ["vendors"], areas: { hogwarts: { on: false, d: 30 }, hogsmeade: { on: false, d: 100 }, overland: { on: false, d: 60 } }, zones: [] }, zone: null, area: "hogwarts" });
  const host = w.apis["sixski-admin"];
  assert.strictEqual(host.page.id, "npc");
  assert.strictEqual(host.page.script, "/Portkey_NPC/ui/admin-page.js?v=" + VER + "");
  eq(host.perms, ["Portkey_NPC", [["npcManage", "ตั้งค่าคนในเกม (เปิด/ปิด พื้นที่ ความหนาแน่น กลุ่มคน)"]], "คนในเกม"]);
  assert.ok(w.logs.some((l) => new RegExp(`Portkey_NPC\] v${VER.replace(/\./g, "\\.")} ready · master ON · areas on: none · 0 sub-zones`).test(l)), w.logs.join("\n"));
});

test("ไม่มีสิทธิ์: ไม่เห็นหน้า และสั่งอะไรไม่ได้", () => {
  const w = makeWorld(); w.start();
  const p = w.player(2);
  assert.strictEqual(w.apis["sixski-admin"].page.show(p), false);
  assert.strictEqual(w.apis["sixski-admin"].page.state(p), null);
  eq(w.admin(p, "master", { on: false }), { error: "คุณไม่มีสิทธิ์" });
});

test("เปิดพื้นที่ + ลาก % : ส่งค่าใหม่ให้ทุกคนทันที + บันทึกไฟล์ + log", () => {
  const w = makeWorld(); w.start();
  const a = w.player(1), b = w.player(2);
  assert.strictEqual(w.admin(a, "area", { k: "hogwarts", on: true }), "ปราสาทฮอกวอตส์: เปิด 30%");
  assert.strictEqual(w.admin(a, "area", { k: "hogwarts", d: 45.4 }), "ปราสาทฮอกวอตส์: เปิด 45%");
  eq(w.last(b, "pknpc:cfg").cfg.areas.hogwarts, { on: true, d: 45 });
  assert.strictEqual(w.admin(a, "area", { k: "hogsmeade", d: 250 }), "ฮอกส์มี้ด: ปิด", "เกิน 100 = 100 แต่ยังปิดอยู่");
  eq(w.last(b, "pknpc:cfg").cfg.areas.hogsmeade, { on: false, d: 100 });
  eq(w.admin(a, "area", { k: "mars", on: true }), { error: "ไม่รู้จักพื้นที่นี้" });
  w.runTimeouts();
  eq(w.saved().areas.hogwarts, { on: true, d: 45 });
  assert.ok(w.logged.length >= 2);
  assert.ok(w.apis["sixski-admin"].refreshed >= 2);
});

test("กลุ่มคน: ปิดนักเรียน + ผี = ซ่อน students, Ghost · เปิดคนขายของ = ไม่ซ่อน vendors", () => {
  const w = makeWorld(); w.start();
  const a = w.player(1);
  assert.strictEqual(w.admin(a, "group", { k: "students", on: false }), "ซ่อน นักเรียน + พรีเฟ็ค แล้ว");
  w.admin(a, "group", { k: "ghosts", on: false });
  w.admin(a, "group", { k: "vendors", on: true });
  eq(w.last(a, "pknpc:cfg").cfg.hide, ["students", "Ghost"]);
  w.admin(a, "group", { k: "professors", on: false });
  eq(w.last(a, "pknpc:cfg").cfg.hide, ["students", "Professor", "Ghost"]);
  eq(w.admin(a, "group", { k: "goblins", on: false }), { error: "ไม่รู้จักกลุ่มนี้" });
});

test("ปิดทั้งเซิร์ฟ: ส่ง on false · ค่าพื้นที่ยังเก็บไว้", () => {
  const w = makeWorld({ cfg: { areas: { hogsmeade: { on: true, d: 80 } } } }); w.start();
  const a = w.player(1);
  assert.strictEqual(w.admin(a, "master", { on: false }), "ปิดคนในเกมทั้งเซิร์ฟแล้ว");
  const c = w.last(a, "pknpc:cfg").cfg;
  assert.strictEqual(c.on, false);
  eq(c.areas.hogsmeade, { on: true, d: 80 });
});

test("พื้นที่ย่อย: สร้างตรงที่ยืน (0%) · คนในเขตได้ zone id · ออกนอกเขต = null · วงเล็กชนะ", () => {
  const w = makeWorld(); w.start();
  const a = w.player(1), b = w.player(2);
  b.at = { ...b.at, x: 10000, y: 0 };
  assert.strictEqual(w.admin(a, "zoneAdd", {}), 'สร้าง "พื้นที่ย่อย 1" รัศมี 30 ม. แล้ว (ตั้งต้น 0% แก้ได้)');
  const z1 = w.saved !== null && w.last(a, "pknpc:cfg").cfg.zones[0];
  eq(z1, { id: z1.id, on: true, d: 0 });
  eq(w.sent(a, "pknpc:zone"), [{ id: z1.id, area: "hogwarts" }], "แอดมินยืนในเขตที่เพิ่งสร้าง");
  eq(w.sent(b, "pknpc:zone"), [{ id: null, area: "hogwarts" }], "คนไกล 100 ม. ไม่อยู่ในเขต (ได้แค่พื้นที่หลัก)");
  w.tick(1000);
  eq(w.sent(a, "pknpc:zone").length, 1, "ยังอยู่เขตเดิม ไม่ส่งซ้ำ");
  // วงเล็กกว่าที่จุดเดียวกัน ชนะ
  w.admin(a, "zoneAdd", { r: 5 });
  const z2 = w.last(a, "pknpc:cfg").cfg.zones[1];
  eq(w.last(a, "pknpc:zone").id, z2.id);
  a.at = { ...a.at, x: 1000 };   // 10 ม.: พ้นวงเล็ก ยังอยู่วงใหญ่
  w.tick(1000);
  eq(w.last(a, "pknpc:zone").id, z1.id);
  a.at = { ...a.at, x: 5000 };
  w.tick(1000);
  eq(w.last(a, "pknpc:zone"), { id: null, area: "hogwarts" });
  // แผนที่อื่น (areaId ต่าง) ไม่นับ
  a.at = { ...a.at, x: 0, areaId: "DeathlyHallows_Dungeon", regionId: "" };
  w.tick(1000);
  eq(w.last(a, "pknpc:zone"), { id: null, area: null });
});

test("แก้พื้นที่ย่อย: ชื่อ รัศมี สวิตช์ % ย้ายมาที่ยืน · วาร์ป · ลบ · บันทึก", () => {
  const w = makeWorld(); w.start();
  const a = w.player(1);
  w.admin(a, "zoneAdd", { name: "<b>ห้องโถงใหญ่</b>" });
  const id = w.last(a, "pknpc:cfg").cfg.zones[0].id;
  assert.strictEqual(w.admin(a, "zoneSet", { id, d: 20 }), "bห้องโถงใหญ่/b: เปิด 20%");
  w.admin(a, "zoneSet", { id, name: "ห้องโถงใหญ่", r: 1000, on: false });
  w.runTimeouts();
  const z = w.saved().zones[0];
  assert.strictEqual(z.name, "ห้องโถงใหญ่"); assert.strictEqual(z.r, 500); assert.strictEqual(z.on, false); assert.strictEqual(z.d, 20);
  eq(w.last(a, "pknpc:cfg").cfg.zones, [{ id, on: false, d: 20 }]);
  a.at = { ...a.at, x: 70000, y: 300 };
  w.admin(a, "zoneSet", { id, here: true });
  w.runTimeouts();
  assert.strictEqual(w.saved().zones[0].x, 70000);
  a.at = { ...a.at, x: 0, y: 0 };
  assert.strictEqual(w.admin(a, "zoneGoto", { id }), null);
  eq(a.tp, [70000, 300, 0]);
  const st = w.apis["sixski-admin"].page.state(a);
  assert.strictEqual(st.zones[0].dist, 0, "วาร์ปมาแล้ว อยู่ในเขต");
  assert.strictEqual(w.admin(a, "zoneDel", { id }), 'ลบ "ห้องโถงใหญ่" แล้ว');
  w.runTimeouts();
  eq(w.saved().zones, []);
  eq(w.admin(a, "zoneDel", { id }), { error: "ไม่พบพื้นที่ย่อย" });
});

test("หน้าแอดมิน: นับผู้เล่นตามพื้นที่ที่ client บอก · พื้นที่ย่อยไม่นับซ้ำในพื้นที่หลัก", () => {
  const w = makeWorld({ cfg: { zones: [{ id: "z1", name: "Hall", x: 0, y: 0, z: 0, areaId: "Overland", r: 30, on: true, d: 0 }] } }); w.start();
  const a = w.player(1), b = w.player(2), c = w.player(3);
  b.at = { ...b.at, x: 90000 }; c.at = { ...c.at, x: 99000 };
  w.tick(1000);
  for (const p of [a, b]) w.clientHandlers["pknpc:where"](p, JSON.stringify({ map: "hogwarts" }));
  w.clientHandlers["pknpc:where"](c, JSON.stringify({ map: "hogsmeade" }));
  const st = w.apis["sixski-admin"].page.state(a);
  eq(st.areas.map((x) => [x.k, x.here]), [["hogwarts", 1], ["hogsmeade", 1], ["overland", 0]]);
  eq(st.zones.map((z) => [z.name, z.here]), [["Hall", 1]]);
  assert.strictEqual(st.myArea, "hogwarts"); assert.strictEqual(st.myZone, "z1");
  w.fire("playerDisconnected", b);
  eq(w.apis["sixski-admin"].page.state(a).areas[0].here, 0);
});

test("ไฟล์ค่าเสีย / ค่าแปลก: เปิดได้ด้วยค่าตั้งต้น ไม่พัง", () => {
  const w = makeWorld({ cfg: "{not json" }); w.start();
  const p = w.player(1);
  w.clientHandlers["pknpc:hello"](p);
  assert.strictEqual(w.last(p, "pknpc:cfg").cfg.on, true);
  const w2 = makeWorld({ cfg: { on: false, groups: { students: "yes", vendors: true }, areas: { hogwarts: { on: true, d: "abc" } }, zones: [{ id: "x" }, { id: "ok", x: 1, y: 2, r: 9999 }] } }); w2.start();
  const p2 = w2.player(1);
  w2.clientHandlers["pknpc:hello"](p2);
  const c = w2.last(p2, "pknpc:cfg").cfg;
  assert.strictEqual(c.on, false);
  eq(c.hide, [], "students ค่าแปลก = ค่าตั้งต้น (เปิด) · vendors เปิด");
  eq(c.areas.hogwarts, { on: true, d: 30 });
  eq(c.zones, [{ id: "ok", on: true, d: 0 }]);
});

test("/npccheck: แสดงสถานะเซิร์ฟ แล้วต่อด้วยสถานะจาก client · client ไม่ตอบ = บอก", () => {
  const w = makeWorld({ cfg: { areas: { hogwarts: { on: true, d: 30 } }, zones: [{ id: "z1", name: "Hall", x: 0, y: 0, z: 0, areaId: "Overland", r: 30, on: true, d: 0 }] } }); w.start();
  const p = w.player(1);
  w.tick(1000);
  w.fire("chatCommand", p, "/npccheck", "npccheck");
  eq(p.chat, [
    "[npc] Portkey_NPC v" + VER + " · master ON · admin page OK",
    "[npc] Areas: hogwarts 30%, hogsmeade off, overland off · hidden groups: vendors",
    "[npc] You: region HOG_GreatHall → area hogwarts · sub-zone #1 (0%, r 30m)",
  ]);
  eq(w.sent(p, "pknpc:check"), [{ zone: "z1" }]);
  w.clientHandlers["pknpc:state"](p, JSON.stringify({ api: true, map: "hogwarts", src: "region", ambient: true, density: 0, types: ["vendors"], bad: [], drops: 3, why: { crowd: 3, density: 1, x: 9 }, hellos: 1, nearCount: 2,
    near: [{ name: "NearlyHeadlessNick", type: "Ghost" }, { name: "<script>", type: "T3Student" }] }));
  eq(p.chat.slice(3), [
    "[npc] Client: crowd API OK · area hogwarts (region) · crowd ON · density 0% · hidden types: vendors",
    "[npc] Dropped and set again: 3 times (crowd 3, density 1) · asked server 1 times",
    "[npc] Nearby 20m: 2 NPC · NearlyHeadlessNick(Ghost), script(T3Student)",
  ]);
  w.clientHandlers["pknpc:state"](p, JSON.stringify({ api: true }));
  assert.strictEqual(p.chat.length, 6, "ตอบซ้ำโดยไม่ได้ถาม = ไม่พิมพ์");
  w.fire("chatCommand", p, "/npccheck", "NPCcheck");
  w.runTimeouts();
  assert.strictEqual(p.chat[p.chat.length - 1], "[npc] Client: no answer (Portkey_NPC client script not running?)");
});

test("/npccheck: เกมไม่รับชนิดที่ซ่อน = บอกในแชท", () => {
  const w = makeWorld(); w.start();
  const p = w.player(1);
  w.fire("chatCommand", p, "/npccheck", "npccheck");
  w.clientHandlers["pknpc:state"](p, JSON.stringify({ api: false, bad: ["Professor"], nearCount: 0 }));
  assert.ok(p.chat.includes("[npc] Client: game refused hide types: Professor"), p.chat.join("\n"));
  assert.ok(p.chat.some((l) => /crowd API MISSING/.test(l)));
});

test("v1.0.1 ชื่อพื้นที่ของเกม: HOG_ = ปราสาท · HM_ = ฮอกส์มี้ด · อื่น = ให้ client ดูแผนที่มุมจอ · เปลี่ยนแล้วส่งทันที", () => {
  const w = makeWorld(); w.start();
  const p = w.player(1);
  w.clientHandlers["pknpc:hello"](p);
  assert.strictEqual(w.last(p, "pknpc:cfg").area, "hogwarts", "ห้องโถงใหญ่ (HOG_GreatHall) = ปราสาท");
  w.tick(1000);
  eq(w.sent(p, "pknpc:zone"), [], "พื้นที่เดิม ไม่ส่งซ้ำ");
  p.at = { ...p.at, regionId: "HM_ThreeBroomsticks" }; w.tick(1000);
  eq(w.last(p, "pknpc:zone"), { id: null, area: "hogsmeade" });
  p.at = { ...p.at, regionId: "Overland_NorthFord" }; w.tick(1000);
  eq(w.last(p, "pknpc:zone"), { id: null, area: null });
  p.at = { ...p.at, regionId: "" }; w.fire("chatCommand", p, "/npccheck", "npccheck");
  assert.ok(p.chat.some((l) => /region \? → area from minimap/.test(l)), p.chat.join("\n"));
});

test("restart ตอนมีคนออนไลน์: ส่งค่าให้ทุกคนทันที", () => {
  const w = makeWorld();
  const p = w.player(1);
  w.start();
  assert.strictEqual(w.sent(p, "pknpc:cfg").length, 1);
});

test("ไม่มี sixski-admin: เริ่มได้ ไม่พัง + เตือน · /npccheck บอก MISSING", () => {
  const w = makeWorld({ noHost: true }); w.start();
  const p = w.player(1);
  assert.ok(w.warns.some((x) => /sixski-admin v1\.9\.0\+ not found/.test(x)));
  w.fire("chatCommand", p, "/npccheck", "npccheck");
  assert.match(p.chat[0], /admin page MISSING/);
});

// ---------------- 🎭 แปลงร่าง (v1.1.0) ----------------
test("แปลงร่าง: หน้าเห็นเฉพาะ Head_Admin · ยศอื่นต่อให้มีสิทธิ์ npcManage ก็สั่งไม่ได้", () => {
  const w = makeWorld({ heads: ["acc1"], perms: { acc1: [], acc2: ["Portkey_NPC.npcManage"] } }); w.start();
  const h = w.player(1), a = w.player(2);
  const pg = w.pages.morph;
  assert.strictEqual(pg.script, "/Portkey_NPC/ui/morph-page.js?v=" + VER + "");
  assert.strictEqual(pg.show(h), true); assert.strictEqual(pg.show(a), false);
  assert.strictEqual(pg.state(a), null);
  eq(w.morph(a, "set", { target: 2, id: "EleazarFig" }), { error: "เฉพาะ Head_Admin เท่านั้น" });
  assert.strictEqual(a.tm, "");
});

test("แปลงร่าง: รายชื่อกรองด้วย Character.isAllowed · แบ่งหมวด · ชื่อไทย", () => {
  const w = makeWorld({ allowed: ["EleazarFig", "SebastianSallow", "NearlyHeadlessNick", "T3HouseElfMale1", "T3TownspersonMale3", "GenericSlytherinPrefectGirl"] }); w.start();
  const st = w.pages.morph.state(w.player(1));
  eq(st.list.map((m) => [m.id, m.cat]).sort(), [["EleazarFig", "prof"], ["GenericSlytherinPrefectGirl", "student"], ["NearlyHeadlessNick", "ghost"], ["SebastianSallow", "student"], ["T3HouseElfMale1", "creature"], ["T3TownspersonMale3", "town"]]);
  assert.strictEqual(st.list.find((m) => m.id === "EleazarFig").th, "ศ.ฟิก");
  eq(st.cats.map((c) => [c.k, c.n]), [["prof", 1], ["student", 2], ["town", 1], ["ghost", 1], ["creature", 1], ["other", 0]]);
  assert.ok(w.logs.some((l) => /morph list 6 \(\d+ refused\)/.test(l)), w.logs.join("\n"));
});

test("แปลงร่างตัวเอง: setTransmog + บันทึกกับตัวละคร (คีย์ transmog ของ hmp-core) + log", async () => {
  const w = makeWorld(); w.start();
  const h = w.player(1);
  assert.strictEqual(w.morph(h, "set", { target: 1, id: "NearlyHeadlessNick" }), "แปลง P1 เป็น นิกหัวเกือบขาด แล้ว");
  assert.strictEqual(h.tm, "NearlyHeadlessNick");
  await w.flush();
  assert.strictEqual(w.meta["101:transmog"], "NearlyHeadlessNick");
  eq(w.logged.filter((l) => l[0] === "morph").map((l) => [l[2], l[3]]), [[null, { transmog: "NearlyHeadlessNick", name: "นิกหัวเกือบขาด", how: "self" }]]);
  eq(w.pages.morph.state(h).players, [{ id: 1, name: "P1", sub: "", me: true, transmog: "NearlyHeadlessNick", by: "self", form: null }]);
  assert.strictEqual(w.morph(h, "clear", { target: 1 }), "คืนร่างเดิมให้ P1 แล้ว");
  assert.strictEqual(h.tm, "");
  await w.flush();
  assert.strictEqual(w.meta["101:transmog"], undefined);
});

test("แปลงร่างผู้เล่นอื่น: คนถูกแปลงได้รับแจ้ง · ชื่อแปลก / ไม่มีในรายชื่อ / ผู้เล่นออกไปแล้ว = ไม่ทำ", async () => {
  const w = makeWorld({ allowed: ["EleazarFig"] }); w.start();
  const h = w.player(1), b = w.player(2);
  w.morph(h, "set", { target: 2, id: "EleazarFig" });
  assert.strictEqual(b.tm, "EleazarFig");
  assert.ok(w.notes.some((n) => n.p === 2 && /แอดมินแปลงร่างคุณเป็น ศ.ฟิก/.test(n.msg)));
  eq(w.morph(h, "set", { target: 2, id: "FatFriar" }), { error: "ไม่รู้จักตัวละครนี้" }, "เกมไม่ยอม = ไม่อยู่ในรายชื่อ");
  eq(w.morph(h, "set", { target: 2, id: "<script>" }), { error: "ไม่รู้จักตัวละครนี้" });
  eq(w.morph(h, "set", { target: 9, id: "EleazarFig" }), { error: "ไม่พบผู้เล่นนี้ (อาจออกไปแล้ว)" });
  assert.strictEqual(b.tm, "EleazarFig");
});

test("ไม่มี hmp-core / บันทึกพัง: แปลงได้ แต่แจ้งแอดมินว่าไม่ได้บันทึก", async () => {
  const w = makeWorld({ noCore: true }); w.start();
  const h = w.player(1);
  w.morph(h, "set", { target: 1, id: "EleazarFig" });
  await w.flush(); await w.flush();
  assert.strictEqual(h.tm, "EleazarFig");
  assert.ok(w.notes.some((n) => n.p === 1 && n.ok === false && /ไม่ได้บันทึกกับตัวละคร/.test(n.msg)), JSON.stringify(w.notes));
  assert.strictEqual(w.pages.morph.state(h).core, false);
  const w2 = makeWorld({ metaFail: true }); w2.start();
  const h2 = w2.player(1);
  w2.morph(h2, "set", { target: 1, id: "EleazarFig" });
  await w2.flush(); await w2.flush();
  assert.ok(w2.notes.some((n) => /บันทึกร่างของ P1 ไม่ได้: db down/.test(n.msg)), JSON.stringify(w2.notes));
});

test("ผู้เล่นเจอ NPC ใหม่: เกมยอม = เพิ่มในรายชื่อ (หมวดตามชนิด) + บันทึก · ไม่ยอม / ชื่อแปลก / ซ้ำ = ไม่เพิ่ม", () => {
  const w = makeWorld({ allowed: ["EleazarFig", "T4StudentFemale7", "HogwartsGhostMonk", "WeirdThing"] }); w.start();
  const p = w.player(1);
  w.clientHandlers["pknpc:seen"](p, JSON.stringify({ list: [
    { name: "T4StudentFemale7", type: "T4Student" }, { name: "HogwartsGhostMonk", type: "Ghost" }, { name: "WeirdThing", type: "Portrait" },
    { name: "NotAllowed1", type: "T3Student" }, { name: "bad name!", type: "x" }, { name: "EleazarFig", type: "Professor" },
  ] }));
  const st = w.pages.morph.state(p);
  eq(st.list.filter((m) => !["EleazarFig"].includes(m.id)).map((m) => [m.id, m.cat]), [["T4StudentFemale7", "student"], ["HogwartsGhostMonk", "ghost"], ["WeirdThing", "other"]]);
  w.runTimeouts();
  eq(Object.keys(JSON.parse(fs.readFileSync(path.join(w.root, "data", "Portkey_NPC", "morphs.json"), "utf8")).found), ["T4StudentFemale7", "HogwartsGhostMonk", "WeirdThing"]);
});

test("ชื่อที่เจอเก็บไว้ข้ามการ restart", () => {
  const root = makeWorld({ allowed: ["HogwartsGhostMonk"] });
  root.start();
  root.clientHandlers["pknpc:seen"](root.player(1), JSON.stringify({ list: [{ name: "HogwartsGhostMonk", type: "Ghost" }] }));
  root.runTimeouts();
  const saved = fs.readFileSync(path.join(root.root, "data", "Portkey_NPC", "morphs.json"), "utf8");
  const w = makeWorld({ allowed: ["HogwartsGhostMonk"], morphs: saved }); w.start();
  assert.ok(w.pages.morph.state(w.player(1)).list.some((m) => m.id === "HogwartsGhostMonk"));
});

test("/morphcheck: บอกว่าเป็น Head_Admin ไหม · ร่างตอนนี้ · จำนวนรายชื่อ", () => {
  const w = makeWorld({ allowed: ["EleazarFig"] }); w.start();
  const p = w.player(1), q = w.player(2);
  w.morph(p, "set", { target: 1, id: "EleazarFig" });
  w.fire("chatCommand", p, "/morphcheck", "morphcheck");
  eq(p.chat.slice(0, 2), ["[npc] Morph v" + VER + " · you are Head_Admin: yes · setTransmog OK · hmp-core OK", "[npc] Your body: EleazarFig · character id 101 · list 1 usable (0 found in game, " + p.chat[1].match(/(\d+) refused/)[1] + " refused)"]);
  w.fire("chatCommand", q, "/morphcheck", "MorphCheck");
  assert.match(q.chat[0], /Head_Admin: no/);
});

test("ไม่มี Character.isAllowed: ใช้รายชื่อทั้งหมด ไม่พัง", () => {
  const w = makeWorld({ noIsAllowed: true }); w.start();
  assert.ok(w.pages.morph.state(w.player(1)).list.length > 200);
});

// ---------------- 🐸 กบแปลงร่าง (v1.5.0) ----------------
const only = (id, extra = {}) => ({ list: { ...Object.fromEntries(ALL_FORMS.map((x) => [x, { on: false }])), [id]: { on: true, w: 1, ...extra } } });
const frogs = (w, p) => w.apis.Portkey_Bag.count(p, "chocolate_frog");
const lastNote = (w, p) => { const l = w.notes.filter((n) => n.p === p.id); return l.length ? l[l.length - 1].msg : ""; };

test("กบ: ครบ 65 แบบ แยก 3 หมวด · สร้างไอเท็มพร้อมรูปที่มีไฟล์จริง", () => {
  const w = makeWorld(); w.start();
  const s = w.pages.morph.state(w.player(1)).frog;
  eq(["wild", "beast", "enemy"].map((c) => s.list.filter((f) => f.cat === c).length), [14, 25, 26]);
  assert.strictEqual(new Set(s.list.map((f) => f.id)).size, 65);
  eq([s.on, s.sec, s.cool, s.human, s.noDungeon, s.bag, s.api], [true, 60, 300, true, true, true, true]);
  assert.strictEqual(s.list.find((f) => f.id === "Fish").on, false);
  const d = w.bag.defs.chocolate_frog;
  assert.ok(fs.existsSync(path.join(RES_DIR, d.image.replace("fw://resources/Portkey_NPC/", ""))));
  eq(w.bag.menus.pkfrog.list(null, "water"), []);
  assert.strictEqual(w.bag.menus.pkfrog.list(null, "chocolate_frog").length, 1);
});

test("กินกบ: กบหาย 1 · เป็นสัตว์ · ดาเมจ 0 · ครบเวลากลับเป็นคน ดาเมจเดิม แล้วต้องพัก", () => {
  const w = makeWorld({ forms: only("Owl") }); w.start();
  const p = w.player(1); p.dmg = 1.25; w.giveFrog(p, 3);
  w.eat(p);
  eq([frogs(w, p), p.form.species, p.dmg, w.bag.closed], [2, "Owl", 0, 1]);
  eq([w.last(p, "pknpc:form").on, w.last(p, "pknpc:form").th, w.last(p, "pknpc:form").left], [true, "นกฮูก", 60000]);
  assert.ok(w.fxs.length);
  w.eat(p); assert.strictEqual(frogs(w, p), 2, "เป็นสัตว์อยู่ กินซ้ำไม่ได้ กบไม่หาย");
  w.pass(59); assert.ok(p.form);
  w.pass(1); eq([p.form, p.dmg, w.last(p, "pknpc:form")], [null, 1.25, { on: false }]);
  w.eat(p); assert.strictEqual(frogs(w, p), 2); assert.match(lastNote(w, p), /กินได้อีกครั้งใน 300 วินาที/);
  w.pass(300); w.eat(p); eq([frogs(w, p), p.form.species], [1, "Owl"]);
});

test("สุ่มตามน้ำหนัก: ตัวที่ปิด / น้ำหนัก 0 / เซิร์ฟไม่มี ไม่ออก · สัดส่วนใกล้เคียง", () => {
  const f = only("Owl", { w: 3 }); f.list.Cow = { on: true, w: 1 }; f.list.Rat = { on: true, w: 0 }; f.list.Deer = { on: true, w: 50 }; f.cool = 0;
  const w = makeWorld({ forms: f, species: ALL_FORMS.filter((x) => x !== "Deer") }); w.start();
  const p = w.player(1); w.giveFrog(p, 2000); const n = {};
  for (let i = 0; i < 2000; i++) { w.eat(p); n[p.form.species] = (n[p.form.species] || 0) + 1; w.fire("chatCommand", p, "/human", "human"); }
  eq(Object.keys(n).sort(), ["Cow", "Owl"]);
  assert.ok(n.Owl > 1350 && n.Owl < 1650, JSON.stringify(n));
});

test("เวลารายตัวชนะเวลารวม · แก้ค่าแล้วคนที่แปลงอยู่ใช้เวลาเดิม", () => {
  const w = makeWorld({ forms: only("Cow", { sec: 30 }) }); w.start();
  const p = w.player(1); w.giveFrog(p); w.eat(p);
  assert.strictEqual(w.last(p, "pknpc:form").left, 30000);
  w.morph(p, "formSet", { id: "Cow", sec: 500 });
  w.pass(29); assert.ok(p.form); w.pass(1); assert.strictEqual(p.form, null);
});

test("กินไม่ได้ = กบไม่หาย: ปิดระบบ · หมดสติ · ขี่ไม้กวาด · ขี่สัตว์ · ดันเจียน · ไม่มีสัตว์เปิด", () => {
  const w = makeWorld({ forms: only("Owl") }); w.start();
  const p = w.player(1); w.giveFrog(p);
  const no = (re) => { w.eat(p); assert.strictEqual(p.form, null); assert.strictEqual(frogs(w, p), 1); assert.match(lastNote(w, p), re); };
  w.morph(p, "frogSet", { on: false }); no(/ปิดระบบ/); w.morph(p, "frogSet", { on: true });
  w.down.add(1); no(/หมดสติ/); w.down.clear();
  w.clientHandlers["pknpc:ride"](p, JSON.stringify({ on: true })); no(/พาหนะ/); w.clientHandlers["pknpc:ride"](p, JSON.stringify({ on: false }));
  p.seat = { seat: "rider" }; no(/พาหนะ/); p.seat = null;
  p.at.areaId = "Dungeon_1"; no(/ดันเจียน/);
  w.morph(p, "frogSet", { noDungeon: false }); w.morph(p, "formSet", { id: "Owl", on: false }); no(/ยังไม่มีสัตว์/);
  w.morph(p, "formSet", { id: "Owl", on: true }); w.eat(p); eq([p.form.species, frogs(w, p)], ["Owl", 0]);
});

test("กลับเป็นคนก่อนเวลา: หมดสติ · ตาย · เข้าดันเจียน · /human", () => {
  const f = only("Owl"); f.cool = 0;
  const w = makeWorld({ forms: f }); w.start();
  const p = w.player(1); w.giveFrog(p, 9);
  for (const go of [() => w.fire("playerDowned", p), () => w.fire("playerDied", p), () => { p.at.areaId = "D"; w.pass(1); }, () => w.fire("chatCommand", p, "/human", "Human")]) {
    w.eat(p); assert.ok(p.form); go(); eq([p.form, p.dmg], [null, 1]);
    p.at.areaId = "Overland"; w.pass(1);
  }
  w.morph(p, "frogSet", { human: false }); w.eat(p); w.fire("chatCommand", p, "/human", "human"); assert.ok(p.form, "ปิด /human = ต้องรอหมดเวลา");
});

test("v1.5.1 เป็นสัตว์อยู่ขึ้นพาหนะ: ให้ลง แจ้งเตือน และยังเป็นสัตว์ต่อ · api บอก Portkey_Mounts", () => {
  const w = makeWorld({ forms: only("Owl") }); w.start();
  const p = w.player(1); assert.strictEqual(w.ctx.__api.formOf(p), null); w.giveFrog(p); w.eat(p);
  assert.strictEqual(w.ctx.__api.formOf(p).id, "Owl");
  w.clientHandlers["pknpc:ride"](p, JSON.stringify({ on: true })); assert.ok(p.form); assert.match(lastNote(w, p), /ขึ้นพาหนะไม่ได้/);
  const got = []; p.seat = { seat: "rider", beast: { dismount: () => { got.push("off"); p.seat = null; } } }; w.pass(1);
  p.seat = { seat: "passenger", beast: { setPassenger: (x) => { got.push(x); p.seat = null; } } }; w.pass(1);
  eq(got, ["off", null]); assert.ok(p.form);
});

test("v1.5.1 เวลาพัก 0.1 วิ · 0 = กินได้ทันที · แก้แล้วคนที่รออยู่ได้ผลทันที", () => {
  const w = makeWorld({ forms: only("Owl") }); w.start();
  const p = w.player(1); w.giveFrog(p, 9); w.eat(p); w.fire("chatCommand", p, "/human", "human");
  w.eat(p); assert.strictEqual(p.form, null);
  w.morph(p, "frogSet", { cool: 0.1 }); assert.strictEqual(w.formsSaved().cool, 0.1);
  w.eat(p); assert.match(lastNote(w, p), /ใน 0\.1 วินาที/); w.clock.t += 100; w.eat(p); assert.ok(p.form);
  w.morph(p, "frogSet", { cool: 0 }); w.fire("chatCommand", p, "/human", "human"); w.eat(p); assert.ok(p.form);
});

test("v1.5.1 สัตว์ทุกแบบมีไฟล์รูปจริง · ส่งรูปกับเดินช้าไปให้ผู้เล่น", () => {
  const w = makeWorld({ forms: only("Hare") }); w.start(); const p = w.player(1);
  for (const f of w.pages.morph.state(p).frog.list) assert.ok(fs.existsSync(path.join(RES_DIR, "..", f.img)), f.img);
  w.giveFrog(p); w.eat(p); const d = w.last(p, "pknpc:form"); eq([d.img, d.slow], ["fw://resources/Portkey_NPC/ui/img/forms/hare.webp", true]);
  w.morph(p, "frogSet", { slow: false }); assert.strictEqual(w.last(p, "pknpc:form").slow, false);
});

test("ออกเกมตอนเป็นสัตว์: เข้าใหม่เป็นคน และยังต้องพัก (ผูกกับตัวละคร ไม่ใช่ player id)", () => {
  const w = makeWorld({ forms: only("Owl") }); w.start();
  const p = w.player(1); w.giveFrog(p, 2); w.eat(p);
  w.fire("playerDisconnected", p); w.players.splice(0);
  const q = w.player(9); q.accountId = "acc1"; w.eat(q);
  eq([q.form, frogs(w, q)], [null, 1]); assert.match(lastNote(w, q), /เพิ่งกลับเป็นคน/);
  assert.strictEqual(w.pages.morph.state(q).frog.now.length, 0);
});

test("เกมไม่ยอมตัวที่สุ่มได้: สุ่มตัวอื่น · ไม่ยอมเลยสักตัว = กบไม่หาย", () => {
  const f = only("Owl"); f.list.Cow = { on: true, w: 1000 };
  const w = makeWorld({ forms: f, refuse: ["Cow"] }); w.start();
  const p = w.player(1); w.giveFrog(p); w.eat(p); eq([p.form.species, frogs(w, p)], ["Owl", 0]);
  const w2 = makeWorld({ forms: f, refuse: ["Cow", "Owl"] }); w2.start();
  const q = w2.player(1); w2.giveFrog(q); w2.eat(q); eq([q.form, frogs(w2, q), q.dmg], [null, 1, 1]);
});

test("ผล 🐸 ใส่ของชิ้นอื่นได้: เช็กก่อน · แปลงไม่สำเร็จคืนของ", () => {
  const w = makeWorld({ forms: only("Owl") }); w.start();
  const p = w.player(1), fx = w.bag.fx.frogForm;
  assert.strictEqual(fx.check(p), null); fx.run(p, {}, { itemId: "cake" }); assert.strictEqual(p.form.species, "Owl");
  assert.match(fx.check(p), /เป็นสัตว์อยู่แล้ว/);
  fx.run(p, {}, { itemId: "cake" }); assert.strictEqual(w.apis.Portkey_Bag.count(p, "cake"), 1);
});

test("เลเวลอัปตอนเป็นสัตว์: ดาเมจยัง 0 แล้วคืนค่าใหม่ตอนเป็นคน", () => {
  const w = makeWorld({ forms: only("Owl") }); w.start();
  const p = w.player(1); w.giveFrog(p); w.eat(p); p.dmg = 1.5; w.pass(1); assert.strictEqual(p.dmg, 0);
  w.pass(60); assert.strictEqual(p.dmg, 1.5);
});

test("แอดมิน: ตั้งค่าบันทึกลงไฟล์ + จำกัดช่วง · ลอง (ไม่ติดเวลาพัก) · คืนร่างให้คนอื่น · คนอื่นใช้ไม่ได้", () => {
  const w = makeWorld({ forms: only("Kneazle") }); w.start();
  const a = w.player(1), p = w.player(2); w.giveFrog(p); w.giveFrog(a);
  assert.match(w.morph(p, "frogSet", { sec: 5 }).error, /Head_Admin/); assert.strictEqual(w.pages.morph.state(p), null);
  w.morph(a, "frogSet", { sec: 99999, cool: -5 }); eq([w.formsSaved().sec, w.formsSaved().cool], [3600, 0]);
  w.morph(a, "frogSet", { sec: 1 }); assert.strictEqual(w.formsSaved().sec, 5);
  assert.ok(w.morph(a, "frogSet", { sec: "abc" }).error); assert.ok(w.morph(a, "formSet", { id: "Kneazle", w: "x" }).error); assert.ok(w.morph(a, "formSet", { id: "Dragon", on: true }).error);
  w.morph(a, "frogSet", { cool: 300 });
  w.morph(a, "formSet", { id: "Kneazle", color: "cat:Variation3", gender: "female", size: 2, w: 0.1 });
  assert.match(w.morph(a, "formTry", { id: "Kneazle" }), /ลองเป็นนีซเซิล/);
  eq(a.form, { species: "Kneazle", size: 2, look: "cat", color: "Variation3", gender: "female" });
  assert.match(w.morph(a, "clear", { target: 1 }), /คืนร่าง/); w.eat(a); assert.ok(a.form, "ลองแล้วกินได้เลย");
  w.eat(p); assert.strictEqual(w.pages.morph.state(a).frog.now.length, 2);
  w.morph(a, "clear", { target: 2 }); assert.strictEqual(p.form, null); assert.match(lastNote(w, p), /แอดมินคืนร่าง/);
  w.morph(a, "formSet", { id: "Kneazle", color: "Gone" }); w.morph(a, "formTry", { id: "Kneazle" }); eq(a.form, { species: "Kneazle", size: 2, gender: "female" });
  w.morph(a, "formCat", { cat: "wild", on: true }); assert.ok(w.formsSaved().list.Fish.on);
});

test("v1.10.0 แอดมินแปลงคนอื่นเป็นสัตว์: อยู่จนกว่าจะคืนร่าง · log บอกแบบที่แปลง · กินกบ log ชื่อสัตว์จริง", () => {
  const w = makeWorld({ forms: only("Owl") }); w.start(); const a = w.player(1), p = w.player(2), log = () => w.logged.filter((l) => l[0] === "morph").map((l) => [l[1].id, l[2] && l[2].id, l[3].how, l[3].name || l[3].back]).pop();
  assert.match(w.morph(a, "animal", { target: 2, id: "Owl" }), /แปลง P2 เป็นนกฮูกแล้ว/); eq(log(), [1, 2, "admin", "นกฮูก"]);
  w.pass(4000); assert.ok(p.form, "ไม่หมดเวลา"); eq([w.last(p, "pknpc:form").stay, w.last(p, "pknpc:form").left], [true, 0]);
  const st = w.pages.morph.state(a); eq([st.players[1].form.th, st.frog.now[0].by, st.frog.now[0].left], ["นกฮูก", "admin", 0]);
  w.morph(a, "set", { target: 2, id: "EleazarFig" }); eq([p.form, p.tm, w.pages.morph.state(a).players[1].by], [null, "EleazarFig", "admin"]); eq(log(), [1, 2, "admin", "ศ.ฟิก"]);
  w.morph(a, "animal", { target: 2, id: "Owl" }); w.morph(a, "clear", { target: 2 }); eq([p.form, p.tm, p.dmg], [null, "", 1]); eq(log(), [1, 2, "admin", true]);
  const n = w.logged.length; w.morph(a, "animal", { target: 1, id: "Owl" }); eq(log(), [1, null, "self", "นกฮูก"]); w.morph(a, "clear", { target: 1 }); assert.strictEqual(w.logged.length, n + 2);
  w.giveFrog(p); w.eat(p); eq(log(), [2, null, "frog", "นกฮูก"]); const k = w.logged.length; w.fire("chatCommand", p, "/human", "human"); assert.strictEqual(w.logged.length, k, "กลับเป็นคนเองไม่จด");
  assert.match(w.morph(p, "animal", { target: 1, id: "Owl" }).error, /Head_Admin/); p.seat = { seat: "driver", beast: { dismount() {} } }; assert.match(w.morph(a, "animal", { target: 2, id: "Owl" }).error, /พาหนะ/);
});

test("v1.10.0 โนม: ซ่อนตัวคน โนมเดินตาม เปลี่ยนท่าตามความเร็ว · คืนร่าง / ออกเกม = โนมหาย", () => {
  const w = makeWorld(); w.start(); const a = w.player(1), p = w.player(2), one = () => { assert.strictEqual(w.objs.size, 1); return [...w.objs.values()][0]; };
  assert.match(w.morph(a, "animal", { target: 2, id: "Gnome" }).error, /Portkey_Gnome/); assert.strictEqual(w.pages.morph.state(a).frog.gnome, null);
  w.apis.Portkey_Gnome = {}; assert.strictEqual(w.pages.morph.state(a).frog.gnome.th, "โนม"); p.at.z = 95;
  assert.match(w.morph(a, "animal", { target: 2, id: "Gnome" }), /เป็นโนมแล้ว/); eq([p.seen, p.form, one().z, /Idle/.test(one().animation), w.last(p, "pknpc:form").hide], [false, null, 0, true, true]);
  const go = (cm, k) => { for (let i = 0; i < k; i++) { p.at.x += cm; w.clock.t += 100; w.tick(100); w.runTimeouts(); } };
  go(15, 4); assert.match(one().animation, /Walk/); eq(one().position, { x: 60, y: 0, z: 0 }); go(50, 4); assert.match(one().animation, /Run/); go(0, 3); assert.match(one().animation, /Idle/);
  p.at.areaId = "Dungeon1"; go(0, 1); assert.strictEqual(one().area, "Dungeon1"); w.pass(5); assert.strictEqual(w.pages.morph.state(a).frog.now.length, 1);
  w.morph(a, "animal", { target: 2, id: "Owl" }); eq([w.objs.size, p.seen, p.form.species], [0, true, "Owl"]); w.morph(a, "animal", { target: 2, id: "Gnome" }); eq([p.form, p.seen], [null, false]);
  w.morph(a, "clear", { target: 2 }); eq([w.objs.size, p.seen, w.last(p, "pknpc:form").on], [0, true, false]);
  p.seen = false; w.morph(a, "animal", { target: 2, id: "Gnome" }); w.morph(a, "clear", { target: 2 }); assert.strictEqual(p.seen, false, "ล่องหนอยู่ก่อน = ล่องหนต่อ");
  w.morph(a, "animal", { target: 2, id: "Gnome" }); w.players.splice(1, 1); w.fire("playerDisconnected", p); assert.strictEqual(w.objs.size, 0);
});

test("v1.10.0 ใช้บ่อย: แยกตามบัญชีแอดมิน · มีชุดตั้งต้น · กดซ้ำ = เอาออก · รหัสแปลกไม่รับ", () => {
  const w = makeWorld({ heads: ["acc1", "acc2"] }); w.start(); const a = w.player(1), b = w.player(2), fav = (p) => w.pages.morph.state(p).fav;
  assert.ok(fav(a).includes("a:Owl")); w.morph(a, "fav", { id: "a:Cow" }); w.morph(a, "fav", { id: "a:Owl" }); eq([fav(a).includes("a:Cow"), fav(a).includes("a:Owl"), fav(b).includes("a:Cow"), fav(b).includes("a:Owl")], [true, false, false, true]);
  assert.ok(w.morph(a, "fav", { id: "<b>" }).error); w.runTimeouts(); assert.ok(JSON.parse(fs.readFileSync(path.join(w.root, "data", "Portkey_NPC", "morphs.json"), "utf8")).fav.acc1.includes("a:Cow"));
});

test("เซิร์ฟรุ่นเก่า / ไม่มีกระเป๋า / ไฟล์เสีย: ไม่พัง · กระเป๋ามาทีหลังก็ลงทะเบียนให้", () => {
  const w = makeWorld({ noForms: true, bag: false, forms: "{bad" }); w.start();
  const p = w.player(1), s = w.pages.morph.state(p).frog;
  eq([s.api, s.bag, s.sec], [false, false, 60]); assert.match(w.morph(p, "formTry", { id: "Owl" }).error, /รุ่นเก่า/);
  w.fire("chatCommand", p, "/morphcheck", "morphcheck"); assert.match(p.chat[2], /usable 0\/65.*animal API MISSING.*bag MISSING/);
  w.apis.Portkey_Bag = makeWorld().apis.Portkey_Bag; w.tick(2000); assert.strictEqual(w.pages.morph.state(p).frog.bag, true);
});

// ---------------- v1.6.0 บิน / ท่าโจมตี / เสียงร้อง ----------------
test("v1.6.0 บิน: สัตว์ที่บินได้ได้ fly + ความเร็วตามขนาด · ตัวอื่นไม่ได้ · ปิดสวิตช์ = ส่งใหม่ทันที", () => {
  const f = only("Owl", { size: 2 }); f.list.Cow = { on: true, w: 1 }; f.cool = 0;
  const w = makeWorld({ forms: f }); w.start();
  const p = w.player(1); w.morph(p, "formTry", { id: "Cow" }); const cow = w.last(p, "pknpc:form");
  w.morph(p, "formTry", { id: "Owl" }); assert.ok(w.sent(p, "pknpc:land").length >= 1, "เปลี่ยนร่าง = สั่งลงก่อน");
  eq([w.last(p, "pknpc:form").fly, w.last(p, "pknpc:form").speed, cow.fly], [true, 1800, false]);
  const s = w.pages.morph.state(p).frog; eq([s.fly, s.attack, s.sound, s.list.find((x) => x.id === "Owl").canFly, s.list.find((x) => x.id === "Cow").canFly], [true, true, true, true, false]);
  assert.match(w.morph(p, "frogSet", { fly: false }), /บิน ปิด/); assert.strictEqual(w.last(p, "pknpc:form").fly, false);
  w.morph(p, "frogSet", { fly: true }); assert.strictEqual(w.last(p, "pknpc:form").fly, true);
});

test("v1.6.0 กลับเป็นคน = สั่งลงพื้นก่อนถอดร่าง (ตาย / หมดเวลา / /human)", () => {
  const w = makeWorld({ forms: only("Owl") }); w.start();
  const p = w.player(1); let order = [];
  const set = p.setAnimalForm.bind(p); p.setAnimalForm = (x) => { if (!x) order.push("form-null"); return set(x); };
  const emit = p.emit.bind(p); p.emit = (ev, d) => { if (ev === "pknpc:land") order.push("land"); return emit(ev, d); };
  w.morph(p, "formTry", { id: "Owl" }); w.fire("playerDied", p); eq(order, ["land", "form-null"]);
});

test("v1.6.0 ท่าโจมตี: มอนสเตอร์สุ่มท่าของตัวเอง · กดถี่ได้วินาทีละครั้ง · สัตว์อื่น / ปิดสวิตช์ / เป็นคน = ไม่เล่น", () => {
  const f = only("Troll_Forest"); f.list.Owl = { on: true, w: 1 };
  const w = makeWorld({ forms: f }); w.start();
  const p = w.player(1), hit = () => w.clientHandlers["pknpc:attack"](p, "{}");
  hit(); eq(p.atks, [], "เป็นคนอยู่");
  w.morph(p, "formTry", { id: "Troll_Forest" }); assert.strictEqual(w.last(p, "pknpc:form").attack, true);
  hit(); hit(); assert.strictEqual(p.atks.length, 1, "ถี่เกิน"); assert.ok(["swing", "smash", "throw"].includes(p.atks[0]));
  w.clock.t += 1000; hit(); assert.strictEqual(p.atks.length, 2);
  w.morph(p, "frogSet", { attack: false }); assert.strictEqual(w.last(p, "pknpc:form").attack, false); w.clock.t += 1000; hit(); assert.strictEqual(p.atks.length, 2);
  w.morph(p, "frogSet", { attack: true }); w.morph(p, "formTry", { id: "Owl" }); assert.strictEqual(w.last(p, "pknpc:form").attack, false); w.clock.t += 1000; hit(); assert.strictEqual(p.atks.length, 2);
});

test("v1.6.0 เสียงร้อง: ใส่ชื่อเสียง (ตรวจรูปแบบ · สูงสุด 8) · ร้องเองตามช่วงเวลา ระยะที่ตั้ง · ไม่มีเสียง = เงียบ · ปิดสวิตช์ = เงียบ", () => {
  const f = only("Owl"); f.cryMin = 10; f.cryMax = 10; f.cryM = 25;
  const w = makeWorld({ forms: f }); w.start();
  const p = w.player(1);
  assert.match(w.morph(p, "formSet", { id: "Owl", sounds: "owl_hoot, bad-name" }).message || JSON.stringify(w.morph(p, "formSet", { id: "Owl", sounds: "owl_hoot, bad-name" })), /bad-name/);
  assert.match(JSON.stringify(w.morph(p, "formSet", { id: "Owl", sounds: Array.from({ length: 9 }, (_, i) => `s${i}`).join(",") })), /สูงสุด 8/);
  w.morph(p, "formTry", { id: "Owl" }); w.pass(30); eq(w.sounds, [], "ยังไม่มีเสียง = เงียบ");
  assert.match(w.morph(p, "formSet", { id: "Owl", sounds: "owl_hoot owl_hoot,Owl_Screech" }), /owl_hoot, Owl_Screech/);
  assert.deepStrictEqual(w.formsSaved().list.Owl.sounds, ["owl_hoot", "Owl_Screech"]);
  w.morph(p, "formTry", { id: "Owl" }); w.pass(9); eq(w.sounds, []); w.pass(1);
  assert.strictEqual(w.sounds.length, 1); eq([w.sounds[0][0], w.sounds[0][1], w.sounds[0][3]], ["on", 1, 2500]); assert.ok(["owl_hoot", "Owl_Screech"].includes(w.sounds[0][2]));
  w.pass(10); assert.strictEqual(w.sounds.length, 2);
  w.morph(p, "frogSet", { sound: false }); w.pass(30); assert.strictEqual(w.sounds.length, 2);
});

test("v1.6.0 ลองฟัง: เล่นให้แอดมินคนเดียว · ใช้ช่องที่พิมพ์อยู่ได้ · เสียงที่เกมไม่รู้จัก = แจ้ง + เตือน console ครั้งเดียว · ไม่มี Audio = ไม่พัง", () => {
  const w = makeWorld({ forms: only("Owl"), badSounds: ["nope"] }); w.start();
  const p = w.player(1);
  assert.match(JSON.stringify(w.morph(p, "formSound", { id: "Owl" })), /ยังไม่ได้ใส่/);
  assert.match(w.morph(p, "formSound", { id: "Owl", sounds: "owl_hoot" }), /owl_hoot/); eq(w.sounds, [["for", 1, "owl_hoot"]]);
  assert.match(JSON.stringify(w.morph(p, "formSound", { id: "Owl", sounds: "nope" })), /เล่นเสียง nope ไม่ได้/);
  const v = makeWorld({ forms: only("Owl"), noAudio: true }); v.start(); const q = v.player(1);
  assert.match(JSON.stringify(v.morph(q, "formSound", { id: "Owl", sounds: "owl_hoot" })), /ไม่ได้/); assert.strictEqual(v.pages.morph.state(q).frog.audio, false);
});

test("v1.6.0 ช่วงเวลาร้อง: ต่ำสุดเกินสูงสุด = ดันตาม · จำกัด 5-600 วินาที / 5-100 เมตร · /morphcheck บอกสถานะ", () => {
  const w = makeWorld({ forms: only("Owl") }); w.start();
  const p = w.player(1);
  assert.match(w.morph(p, "frogSet", { cryMin: 90 }), /90-90 วินาที/);
  w.morph(p, "frogSet", { cryMax: 3 }); w.morph(p, "frogSet", { cryM: 500 });
  const s = w.pages.morph.state(p).frog; eq([s.cryMin, s.cryMax, s.cryM], [5, 5, 100]);
  assert.match(JSON.stringify(w.morph(p, "frogSet", { cryM: "" })), /เมตร/);
  w.fire("chatCommand", p, "/morphcheck", "morphcheck"); assert.ok(p.chat.some((m) => /Fly ON \(3 can fly\) · attacks ON \(2 have them\) · cries ON every 5-5s, 100 m/.test(m)), p.chat.join("\n"));
});

test("หยุด resource: คืนร่างทุกคน + เอาเมนูกบออก · /morphcheck บอกจำนวนสัตว์", () => {
  const w = makeWorld({ forms: only("Owl") }); w.start();
  const p = w.player(1); w.giveFrog(p); w.eat(p);
  w.fire("chatCommand", p, "/morphcheck", "morphcheck"); assert.match(p.chat[2], /usable 65\/65 · in the draw 1/); assert.match(p.chat[3], /you are Owl, 60s left/);
  w.fire("resourceStop", "Portkey_NPC");
  eq([p.form, p.dmg, Object.keys(w.bag.menus), Object.keys(w.bag.fx)], [null, 1, [], []]);
});

test("v1.7.0 api.quiet: ส่งครั้งเดียวตอนเปลี่ยน · ไม่ต่ออายุ 10 วิ = เลิกเอง · เข้าใหม่ได้ค่าไปด้วย · ออกเกมล้าง", () => {
  const w = makeWorld(); w.start(); const p = w.player(1), api = w.ctx.__api, n = () => w.sent(p, "pknpc:quiet").map((x) => x.on);
  for (let i = 0; i < 30; i++) { api.quiet(p, true); w.pass(1); } eq(n(), [true]);
  w.clientHandlers["pknpc:hello"](p); assert.strictEqual(w.last(p, "pknpc:cfg").quiet, true);
  w.fire("chatCommand", p, "/npccheck", "npccheck"); assert.ok(p.chat.some((l) => /hidden by event/.test(l)));
  w.pass(9); eq(n(), [true]); w.pass(3); eq(n(), [true, false]); w.clientHandlers["pknpc:hello"](p); assert.strictEqual(w.last(p, "pknpc:cfg").quiet, undefined);
  api.quiet(p, true); api.quiet(p, false); eq(n(), [true, false, true, false]); api.quiet(p, true); w.fire("playerDisconnected", p); w.clientHandlers["pknpc:hello"](p); assert.strictEqual(w.last(p, "pknpc:cfg").quiet, undefined);
});

(async () => {
  for (const [name, fn] of queue) {
    try { await fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e.stack.split("\n").slice(0, 4).join("\n    ")}`); }
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
