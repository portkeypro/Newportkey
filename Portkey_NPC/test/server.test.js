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

function makeWorld(opts = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pknpc-"));
  const dir = path.join(root, "resources", "Portkey_NPC");
  fs.mkdirSync(path.join(dir, "server"), { recursive: true });
  fs.copyFileSync(path.join(RES_DIR, "package.json"), path.join(dir, "package.json"));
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
  const allowedIds = opts.allowed;   // undefined = ทุกชื่อ
  const coreApi = opts.noCore ? null : {
    characters: { active: (p) => (p.charId ? { id: p.charId } : null) },
    metadata: {
      setCharacter: async (cid, k, v) => { if (opts.metaFail) throw new Error("db down"); meta[`${cid}:${k}`] = v; },
      deleteCharacter: async (cid, k) => { delete meta[`${cid}:${k}`]; },
    },
  };
  const ctx = {
    require, process, JSON, Math, Number, String, Object, Array, Date, Map, Set, Error, Promise, RegExp,
    __dirname: path.join(dir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => warns.push(a.join(" ")), error: (...a) => warns.push(a.join(" ")) },
    setInterval: (fn, ms) => { intervals.push({ fn, ms }); return intervals.length; }, clearInterval: () => {},
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; }, clearTimeout: () => {},
    Events: { on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); }, onClient: (n, fn) => { clientHandlers[n] = fn; } },
    Exports: { register: (n, v) => { ctx.__api = v; }, get: (res) => apis[res] || null },
    PlayerManager: { getAll: () => players },
    Imports: { get: (n) => (n === "hmp-core" ? coreApi : null) },
    ...(opts.noIsAllowed ? {} : { Character: { isAllowed: (id) => (allowedIds ? allowedIds.includes(id) : true) } }),
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "Portkey_NPC/server/main.js" });
  const fire = (n, ...a) => (handlers[n] || []).forEach((fn) => fn(...a));
  const player = (id) => {
    const p = { id, accountId: `acc${id}`, nickname: `P${id}`, charId: 100 + id, tm: "", chat: [], events: [],
      setTransmog(x) { this.tm = String(x); }, getTransmog() { return this.tm; }, at: { x: 0, y: 0, z: 0, areaId: "Overland", regionId: "HOG_GreatHall" },
      sendChat(m) { this.chat.push(m); }, emit(ev, d) { this.events.push([ev, JSON.parse(d)]); },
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
  return { pages, notes, meta, morph, flush, root, apis, logs, warns, logged, fire, clientHandlers, player, runTimeouts, tick, admin, sent, last, saved, ctx, players, dataFile, start: () => fire("resourceStart", "Portkey_NPC") };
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
  assert.strictEqual(host.page.script, "/Portkey_NPC/ui/admin-page.js?v=1.4.0");
  eq(host.perms, ["Portkey_NPC", [["npcManage", "ตั้งค่าคนในเกม (เปิด/ปิด พื้นที่ ความหนาแน่น กลุ่มคน)"]], "คนในเกม"]);
  assert.ok(w.logs.some((l) => /Portkey_NPC\] v1\.4\.0 ready · master ON · areas on: none · 0 sub-zones/.test(l)), w.logs.join("\n"));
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
    "[npc] Portkey_NPC v1.4.0 · master ON · admin page OK",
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
  assert.strictEqual(pg.script, "/Portkey_NPC/ui/morph-page.js?v=1.4.0");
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
  assert.ok(w.logged.some((l) => l[0] === "morph"));
  eq(w.pages.morph.state(h).players, [{ id: 1, name: "P1", sub: "", me: true, transmog: "NearlyHeadlessNick" }]);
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
  assert.strictEqual(st.found, 3);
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
  eq(p.chat, ["[npc] Morph v1.4.0 · you are Head_Admin: yes · setTransmog OK · hmp-core OK", "[npc] Your body: EleazarFig · character id 101 · list 1 usable (0 found in game, " + p.chat[1].match(/(\d+) refused/)[1] + " refused)"]);
  w.fire("chatCommand", q, "/morphcheck", "MorphCheck");
  assert.match(q.chat[0], /Head_Admin: no/);
});

test("ไม่มี Character.isAllowed: ใช้รายชื่อทั้งหมด ไม่พัง", () => {
  const w = makeWorld({ noIsAllowed: true }); w.start();
  assert.ok(w.pages.morph.state(w.player(1)).list.length > 200);
});

(async () => {
  for (const [name, fn] of queue) {
    try { await fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e.stack.split("\n").slice(0, 4).join("\n    ")}`); }
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
