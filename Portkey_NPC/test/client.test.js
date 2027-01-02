// เทส Portkey_NPC/client/main.js กับ World (Crowds) / Minimap จำลอง
// รัน: node Portkey_NPC/test/client.test.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
const J = (v) => JSON.parse(JSON.stringify(v));
const eq = (a, b, m) => assert.deepStrictEqual(J(a), J(b), m);
const KNOWN = ["students", "townsfolk", "vendors", "Professor", "Ghost", "T3Student"];

function makeWorldApi(opts = {}) {
  const w = { calls: [], ambient: false, density: 1, ex: { names: opts.names || [], types: opts.types || [] },
    setAmbientPopulation(on) { this.calls.push(["ambient", on]); this.ambient = !!on; return this.ambient; },
    ambientPopulation() { return this.ambient; },
    setPopulationDensity(d) { this.calls.push(["density", d]); this.density = d; return d; },
    populationDensity() { return this.density; },
    setPopulationExclusions(x) {
      const known = opts.known || KNOWN;
      if (!Array.isArray(x.types) || x.types.some((t) => !known.includes(t))) throw new TypeError("unknown type");
      this.calls.push(["exclude", [...x.types]]); this.ex = { names: [...(x.names || [])], types: [...new Set(x.types)] }; return this.ex;
    },
    populationExclusions() { return { names: [...this.ex.names], types: [...this.ex.types] }; },
    scheduledEntities() { return opts.entities || []; },
    lineTrace: (a, b) => (b.z < a.z - 1000 ? { location: { x: a.x, y: a.y, z: 0 }, startPenetrating: false } : null) };   // พื้นอยู่ที่ z = 0 · ไม่มีกำแพง
  return w;
}
function makeClient(opts = {}) {
  const handlers = {}, intervals = [], toServer = [], notes = [];
  const web = [], webOn = {}, ride = { on: false, off: 0 }, dodge = [], lock = { gait: "jog" };
  const keys = {}, held = new Set(), me = { at: { x: 0, y: 0, z: 90 }, input: true, grav: true, col: true, falls: 0 };
  const W = opts.noWorld ? undefined : makeWorldApi(opts);
  const mini = { map: opts.map || "hogwarts" };
  const ctx = {
    JSON, Number, String, Object, Array, Math, RegExp, Set,
    console: { log() {}, warn() {} },
    setInterval: (fn) => { intervals.push(fn); return intervals.length; }, clearInterval: (id) => { if (id) intervals[id - 1] = () => {}; },
    Events: { on: (n, fn) => { handlers[n] = fn; }, emitServer: (n, d) => toServer.push([n, J(d)]) },
    Date, Web: { createView: (u, o) => { web.push(["create", u, o.focus]); return 7; }, on: (id, n, fn) => { webOn[n] = fn; }, emit: (id, n, d) => web.push([n, J(d)]), destroyView: () => web.push(["destroy"]), hideView: () => web.push(["hide"]), showView: () => web.push(["show"]) },
    Broom: { isMounted: () => ride.on, dismount: () => { ride.off++; ride.on = false; return true; } },
    Game: { setToolWheelEnabled: (v) => { lock.wheel = v; }, notify: (t) => notes.push(t) },
    Key: { bind: (k, st, fn) => { keys[k] = fn; }, isDown: (k) => held.has(k) },
    Camera: { capture: () => ({ rotation: { yaw: 0, pitch: 0 } }) },
    LocalPlayer: { setVisible: (v) => { me.body = v; return true; }, getPosition: () => ({ ...me.at }), setPosition: (x, y, z) => { me.at = { x, y, z }; }, clearVelocity: () => true, stopPlayerInput: () => { me.input = false; }, restorePlayerInput: () => { me.input = true; },
      suspendGravity: () => { me.grav = false; }, restoreGravity: () => { me.grav = true; }, setCollision: (v) => { me.col = v; }, resetFall: () => { me.falls++; }, setDodgeEnabled: (v) => dodge.push(v), setCastingEnabled: (v) => { lock.cast = v; }, setAimEnabled: (v) => { lock.aim = v; }, setSprintEnabled: (v) => { lock.sprint = v; }, gait: { get: () => lock.gait, set: (g) => { lock.gait = g; return true; } } },
    ...(W ? { World: W } : {}),
    ...(opts.noMinimap ? {} : { Minimap: { state: () => ({ ...mini }) } }),
  };
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  const fire = (n, d) => handlers[n](typeof d === "string" ? d : JSON.stringify(d));
  const tick = () => intervals.forEach((fn) => fn());
  const cfg = (c, zone) => fire("pknpc:cfg", { cfg: c, ...(zone !== undefined ? { zone } : {}) });
  return { web, webOn, ride, dodge, lock, W, mini, fire, tick, cfg, toServer, notes, handlers, keys, held, me, intervals };
}
const CFG = (over = {}) => ({ on: true, hide: ["vendors"], areas: { hogwarts: { on: true, d: 30 }, hogsmeade: { on: false, d: 100 }, overland: { on: false, d: 60 } }, zones: [], ...over });

let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`  ✗ ${name}\n    ${e.stack.split("\n").slice(0, 4).join("\n    ")}`); } }
console.log("Portkey_NPC client");

test("เริ่ม: ขอค่าจากเซิร์ฟ · ยังไม่ได้ค่า = ไม่แตะคนในเกม", () => {
  const c = makeClient();
  eq(c.toServer[0], ["pknpc:hello", {}]);
  c.tick();
  eq(c.W.calls, []);
  assert.ok(c.toServer.some(([n, d]) => n === "pknpc:where" && d.map === "hogwarts"), "บอกเซิร์ฟว่าอยู่พื้นที่ไหน");
});

test("ค่าหลุดเอง (เกมหรือ resource อื่นล้าง) = ตั้งใหม่ภายใน 1 วิ และนับไว้", () => {
  const c = makeClient({ names: ["Peeves"], types: ["Ghost"] }); c.cfg(CFG());
  c.W.ambient = false; c.tick(); assert.strictEqual(c.W.ambient, true);
  c.W.density = 1; c.tick(); assert.strictEqual(c.W.density, 0.3); assert.strictEqual(c.W.ambient, true);
  c.W.ex = { names: ["Peeves"], types: ["Ghost"] }; c.tick(); eq(c.W.ex, { names: ["Peeves"], types: ["Ghost", "vendors"] });
  const n = c.W.calls.length; c.tick(); c.tick(); assert.strictEqual(c.W.calls.length, n, "ไม่หลุด = ไม่ตั้งซ้ำ");
  c.fire("pknpc:check", {}); const s = c.toServer[c.toServer.length - 1][1]; eq([s.drops, s.why, s.hellos], [3, { crowd: 1, density: 1, hidden: 1 }, 1]);
});

test("ปิดคนไว้ หรือเกมปัดค่าความหนาแน่น / อ่านค่าไม่ได้ = ไม่นับว่าหลุด ไม่ตั้งซ้ำ", () => {
  const c = makeClient({ map: "hogsmeade" }); c.cfg(CFG()); let n = c.W.calls.length; c.tick(); c.tick(); assert.strictEqual(c.W.ambient, false); assert.strictEqual(c.W.calls.length, n);
  const e = makeClient(); e.W.setPopulationDensity = function (d) { this.calls.push(["density", d]); this.density = 0.25; }; e.cfg(CFG()); n = e.W.calls.length; e.tick(); e.tick(); assert.strictEqual(e.W.calls.length, n);
  const f = makeClient(); f.W.ambientPopulation = f.W.populationDensity = () => { throw new Error("x"); }; f.cfg(CFG()); n = f.W.calls.length; f.tick(); assert.strictEqual(f.W.calls.length, n);
});

test("เซิร์ฟยังไม่ตอบค่า = ขอซ้ำ ได้แล้วหยุดขอ", () => {
  const c = makeClient(), h = () => c.toServer.filter(([x]) => x === "pknpc:hello").length;
  c.tick(); c.tick(); assert.strictEqual(h(), 3); c.cfg(CFG()); c.tick(); assert.strictEqual(h(), 3);
});

test("ในปราสาท เปิด 30%: ตั้งความหนาแน่น 0.3 แล้วเปิดคน + ซ่อนคนขายของ", () => {
  const c = makeClient();
  c.cfg(CFG());
  assert.strictEqual(c.W.ambient, true);
  assert.strictEqual(c.W.density, 0.3);
  eq(c.W.ex.types, ["vendors"]);
  const n = c.W.calls.length;
  c.tick(); c.tick();
  assert.strictEqual(c.W.calls.length, n, "ค่าเดิม ไม่สั่งซ้ำทุกวินาที");
});

test("เดินจากปราสาทไปฮอกส์มี้ด (ปิด) = ปิดคน · ไปนอกเมือง (เปิด 60%) = เปิด 0.6", () => {
  const c = makeClient();
  c.cfg(CFG({ areas: { hogwarts: { on: true, d: 30 }, hogsmeade: { on: false, d: 100 }, overland: { on: true, d: 60 } } }));
  c.mini.map = "hogsmeade"; c.fire("minimapChanged", "{}");
  assert.strictEqual(c.W.ambient, false);
  c.mini.map = "overland"; c.tick();
  assert.strictEqual(c.W.ambient, true); assert.strictEqual(c.W.density, 0.6);
  eq(c.toServer.filter(([n]) => n === "pknpc:where").map(([, d]) => d.map), ["hogwarts", "hogsmeade", "overland"]);
});

test("ที่ที่ไม่ได้ตั้ง (ถ้ำ / โหลดอยู่) = ไม่มีคน", () => {
  const c = makeClient({ map: "dungeon" });
  c.cfg(CFG({ areas: { hogwarts: { on: true, d: 30 }, hogsmeade: { on: true, d: 100 }, overland: { on: true, d: 60 } } }));
  assert.strictEqual(c.W.ambient, false);
  c.mini.map = "hogwarts"; c.tick();
  assert.strictEqual(c.W.ambient, true);
  c.mini.map = "none"; c.tick();
  assert.strictEqual(c.W.ambient, false);
});

test("พื้นที่ย่อยชนะพื้นที่หลัก: ปราสาท 30% แต่ห้องโถง 0% · ห้องโถงปิด = ไม่มีคน · ออกจากเขต = กลับ 30%", () => {
  const c = makeClient();
  c.cfg(CFG({ zones: [{ id: "z1", on: true, d: 0 }] }), "z1");
  assert.strictEqual(c.W.ambient, true); assert.strictEqual(c.W.density, 0);
  c.cfg(CFG({ zones: [{ id: "z1", on: false, d: 0 }] }));
  assert.strictEqual(c.W.ambient, false, "zone ไม่ได้ส่งมา = ยังอยู่เขตเดิม");
  c.fire("pknpc:zone", { id: null });
  assert.strictEqual(c.W.ambient, true); assert.strictEqual(c.W.density, 0.3);
});

test("ปิดทั้งเซิร์ฟ = ปิดคน + เอาชนิดที่เราซ่อนออก", () => {
  const c = makeClient();
  c.cfg(CFG({ hide: ["vendors", "students"] }));
  eq(c.W.ex.types, ["vendors", "students"]);
  c.cfg(CFG({ on: false, hide: ["vendors", "students"] }));
  assert.strictEqual(c.W.ambient, false);
  eq(c.W.ex.types, []);
});

test("ไม่ทับรายการซ่อนของ resource อื่น (ชื่อ + ชนิด)", () => {
  const c = makeClient({ names: ["GerboldOllivander"], types: ["T3Student"] });
  c.cfg(CFG({ hide: ["vendors"] }));
  eq(c.W.ex, { names: ["GerboldOllivander"], types: ["T3Student", "vendors"] });
  c.cfg(CFG({ hide: [] }));
  eq(c.W.ex, { names: ["GerboldOllivander"], types: ["T3Student"] });
});

test("เกมไม่รับบางชนิด: ข้ามตัวนั้น ตัวอื่นยังซ่อนได้ · /npccheck รายงาน", () => {
  const c = makeClient({ known: ["students", "townsfolk", "vendors", "Ghost"] });
  c.cfg(CFG({ hide: ["Professor", "vendors", "Ghost"] }));
  eq(c.W.ex.types, ["vendors", "Ghost"]);
  c.fire("pknpc:check", "{}");
  const st = c.toServer.find(([n]) => n === "pknpc:state")[1];
  eq(st.bad, ["Professor"]);
});

test("/npccheck: ส่งสถานะ + NPC รอบตัว 20 ม. · ขึ้นสรุปภาษาไทยบนจอ", () => {
  const c = makeClient({ entities: [
    { name: "NearlyHeadlessNick", type: "Ghost", spawned: true, position: { x: 500, y: 0, z: 0 } },
    { name: "Crowd", type: "T3Student", spawned: true, position: { x: 1000, y: 1000, z: 0 } },
    { name: "Far", type: "T3Student", spawned: true, position: { x: 5000, y: 0, z: 0 } },
    { name: "Away", type: "Professor", spawned: false, position: { x: 0, y: 0, z: 0 } },
  ] });
  c.cfg(CFG());
  c.fire("pknpc:check", "{}");
  const st = c.toServer.find(([n]) => n === "pknpc:state")[1];
  eq({ api: st.api, map: st.map, ambient: st.ambient, density: st.density, types: st.types, nearCount: st.nearCount },
    { api: true, map: "hogwarts", ambient: true, density: 0.3, types: ["vendors"], nearCount: 2 });
  eq(st.near.map((n) => n.name), ["NearlyHeadlessNick", "Crowd"]);
  assert.strictEqual(c.notes[c.notes.length - 1], "คนในเกม: ปราสาทฮอกวอตส์ · เปิด 30% · รอบตัว 2 คน");
});

test("v1.0.1 เซิร์ฟบอกปราสาท แต่แผนที่มุมจอบอก overland (ห้องโถงใหญ่) = ใช้ค่าปราสาท", () => {
  const c = makeClient({ map: "overland" });
  c.fire("pknpc:cfg", { cfg: CFG(), zone: null, area: "hogwarts" });
  assert.strictEqual(c.W.ambient, true); assert.strictEqual(c.W.density, 0.3);
  c.fire("pknpc:check", "{}");
  const st = c.toServer.find(([n]) => n === "pknpc:state")[1];
  eq([st.map, st.src], ["hogwarts", "region"]);
  // ออกนอกปราสาท: เซิร์ฟบอก area null = กลับไปดูแผนที่มุมจอ (นอกเมือง ปิดอยู่)
  c.fire("pknpc:zone", { id: null, area: null });
  assert.strictEqual(c.W.ambient, false);
  c.fire("pknpc:zone", { id: null, area: "hogwarts" });
  assert.strictEqual(c.W.ambient, true);
});

test("v1.0.1 ชื่อพื้นที่จาก playerRegionChanged ชนะแผนที่มุมจอ", () => {
  const c = makeClient({ map: "overland" });
  c.cfg(CFG());
  assert.strictEqual(c.W.ambient, false);
  c.fire("playerRegionChanged", "HOG_GreatHall");
  assert.strictEqual(c.W.ambient, true);
});

test("ไม่มี Minimap: ใช้ชื่อพื้นที่จาก playerRegionChanged (HOG_ / HM_)", () => {
  const c = makeClient({ noMinimap: true });
  c.cfg(CFG({ areas: { hogwarts: { on: false, d: 30 }, hogsmeade: { on: true, d: 50 }, overland: { on: false, d: 60 } } }));
  assert.strictEqual(c.W.ambient, false);
  c.fire("playerRegionChanged", "HM_ThreeBroomsticks");
  assert.strictEqual(c.W.ambient, true); assert.strictEqual(c.W.density, 0.5);
  c.fire("playerRegionChanged", "HOG_GreatHall");
  assert.strictEqual(c.W.ambient, false);
});

test("เซิร์ฟไม่มีระบบ Crowds: ไม่พัง · /npccheck บอก", () => {
  const c = makeClient({ noWorld: true });
  c.cfg(CFG()); c.tick();
  c.fire("pknpc:check", "{}");
  const st = c.toServer.find(([n]) => n === "pknpc:state")[1];
  assert.strictEqual(st.api, false);
  assert.match(c.notes[c.notes.length - 1], /ไม่มีระบบ Crowds/);
});

test("v1.1.0 ส่งชื่อ NPC ที่เกมปล่อยออกมาให้เซิร์ฟ (ชื่อละครั้ง ไม่นับที่ยังไม่ออกมา)", () => {
  const c = makeClient({ entities: [
    { name: "NearlyHeadlessNick", type: "Ghost", spawned: true, position: { x: 0, y: 0, z: 0 } },
    { name: "T4StudentFemale7", type: "T4Student", spawned: true, position: { x: 9e5, y: 0, z: 0 } },
    { name: "Hidden", type: "Professor", spawned: false, position: { x: 0, y: 0, z: 0 } },
  ] });
  c.tick(); c.tick();
  const seen = c.toServer.filter(([n]) => n === "pknpc:seen").map(([, d]) => d.list);
  eq(seen, [[{ name: "NearlyHeadlessNick", type: "Ghost" }, { name: "T4StudentFemale7", type: "T4Student" }]]);
});

test("หยุด resource: ปิดคนที่เราเปิด · ความหนาแน่นกลับ 1 · เอาชนิดที่เราซ่อนออก", () => {
  const c = makeClient({ types: ["T3Student"] });
  c.cfg(CFG());
  c.handlers.resourceStop("Other");
  assert.strictEqual(c.W.ambient, true, "resource อื่นหยุด ไม่เกี่ยว");
  c.handlers.resourceStop("Portkey_NPC");
  assert.strictEqual(c.W.ambient, false); assert.strictEqual(c.W.density, 1);
  eq(c.W.ex.types, ["T3Student"]);
});

test("v1.10.0 โนม: ซ่อนตัวคนบนจอตัวเอง · กลับเป็นคน / เปลี่ยนเป็นสัตว์อื่น / หยุด resource = เห็นตัวเหมือนเดิม · ส่ง stay ให้ป้าย", () => {
  const c = makeClient(), g = { on: true, th: "โนม", left: 0, stay: true, hide: true };
  c.fire("pknpc:form", g); assert.strictEqual(c.me.body, false); c.webOn["form:ready"](); assert.strictEqual(c.web[1][1].stay, true);
  c.fire("pknpc:form", { on: true, th: "วัว", left: 5000 }); assert.strictEqual(c.me.body, true);
  c.fire("pknpc:form", g); c.fire("pknpc:form", { on: false }); assert.strictEqual(c.me.body, true);
  c.fire("pknpc:form", g); c.handlers.resourceStop("Portkey_NPC"); assert.strictEqual(c.me.body, true);
});

test("v1.5.0 กบแปลงร่าง: ป้ายขึ้นพร้อมเวลา ปิดกลิ้งหลบ · กลับเป็นคนปิดป้าย · กด H ซ่อน", () => {
  const c = makeClient();
  c.fire("pknpc:form", { on: true, th: "นกฮูก", em: "🦉", left: 60000, human: true });
  assert.deepStrictEqual(c.web[0], ["create", "fw://resources/Portkey_NPC/ui/form.html", false]); eq(c.dodge, [false]);
  c.webOn["form:ready"]();
  assert.strictEqual(c.web[1][0], "form:show"); assert.ok(c.web[1][1].left > 59000 && c.web[1][1].th === "นกฮูก");
  c.fire("portkey:hudHide", "true"); c.fire("portkey:hudHide", "false"); eq(c.web.slice(2), [["hide"], ["show"]]);
  c.fire("pknpc:form", { on: false }); eq(c.web.slice(-1), [["destroy"]]); eq(c.dodge, [false, true]);
  c.fire("pknpc:form", { on: false }); eq(c.dodge, [false, true], "เป็นคนอยู่แล้ว ไม่ยุ่งกับการกลิ้ง");
  c.fire("pknpc:form", { on: true, th: "วัว", left: 5000 }); c.handlers.resourceStop("Portkey_NPC"); eq(c.dodge, [false, true, false, true]);
});

test("v1.5.1 เป็นสัตว์: ห้ามร่าย เล็ง วงล้อ วิ่ง · เดินช้าแม้กด C · ขึ้นไม้กวาด = ลง · เป็นคนแล้วคืนครบ", () => {
  const c = makeClient(); const f = { on: true, th: "วัว", left: 9000, slow: true };
  c.fire("pknpc:form", f); eq(c.lock, { gait: "walk", cast: false, aim: false, wheel: false, sprint: false });
  c.lock.gait = "jog"; c.tick(); assert.strictEqual(c.lock.gait, "walk");
  c.ride.on = true; c.tick(); eq([c.ride.on, c.ride.off], [false, 1]);
  c.fire("pknpc:form", { on: false }); eq(c.lock, { gait: "jog", cast: true, aim: true, wheel: true, sprint: true });
  c.ride.on = true; c.tick(); assert.strictEqual(c.ride.on, true, "เป็นคนแล้วขี่ได้");
  c.ride.on = false; c.fire("pknpc:form", { ...f, slow: false }); assert.strictEqual(c.lock.gait, "jog"); assert.strictEqual(c.lock.sprint, true);
});

test("v1.5.0 บอกเซิร์ฟเฉพาะตอนขึ้น / ลงพาหนะ", () => {
  const c = makeClient(); const rides = () => c.toServer.filter(([n]) => n === "pknpc:ride").map(([, d]) => d.on);
  c.tick(); eq(rides(), []); c.ride.on = true; c.tick(); c.tick(); c.ride.on = false; c.tick(); eq(rides(), [true, false]);
});

// ---------------- v1.6.0 บิน / ท่าโจมตี ----------------
const OWL = { on: true, th: "นกฮูก", left: 60000, slow: true, fly: true, speed: 900, attack: false };
const realNow = Date.now;
const atTime = (t, fn) => { Date.now = () => t; try { fn(); } finally { Date.now = realNow; } };
const space2 = (c, t = 1000) => { atTime(t, () => c.keys.space("space", "down")); atTime(t + 200, () => c.keys.space("space", "down")); };
test("v1.6.0 บิน: Space สองครั้ง = ขึ้นบิน (หยุดเดิน ปิดแรงโน้มถ่วง ปิดชน) · Space ครั้งเดียว / ห่างเกิน = ไม่บิน · สัตว์บินไม่ได้ = ไม่บิน", () => {
  const c = makeClient(); c.fire("pknpc:form", { ...OWL, fly: false }); space2(c); eq([c.me.input, c.me.grav], [true, true], "บินไม่ได้");
  c.fire("pknpc:form", OWL);
  atTime(1000, () => c.keys.space("space", "down")); atTime(1600, () => c.keys.space("space", "down")); assert.strictEqual(c.me.input, true, "ห่างเกิน");
  space2(c, 5000); eq([c.me.input, c.me.grav, c.me.col], [false, false, false]); assert.ok(c.me.at.z >= 200, "ยกตัวขึ้น");
  c.held.add("space"); const z = c.me.at.z; c.tick(); assert.ok(c.me.at.z > z, "Space = ขึ้น"); c.held.clear();
  c.held.add("w"); const x = c.me.at.x; c.tick(); assert.ok(c.me.at.x > x, "W = ไปข้างหน้า"); c.held.clear();
  c.lock.gait = "jog"; c.tick(); assert.strictEqual(c.lock.gait, "jog", "บินอยู่ ไม่ยุ่งท่าเดิน");
});
test("v1.6.0 ลงจอด: Ctrl จนแตะพื้น · เซิร์ฟสั่งลง · กลับเป็นคน = ลงก่อน · คืนทุกอย่าง + กันนับเป็นตกที่สูง", () => {
  const c = makeClient(); c.fire("pknpc:form", OWL); space2(c);
  c.held.add("ctrl"); for (let i = 0; i < 400 && !c.me.input; i++) c.tick(); c.held.clear();
  eq([c.me.input, c.me.grav, c.me.col, c.me.falls], [true, true, true, 1]); assert.ok(Math.abs(c.me.at.z - 90) < 1, `ยืนที่เดิม ${c.me.at.z}`);
  space2(c, 9000); c.fire("pknpc:land", {}); eq([c.me.input, c.me.falls], [true, 2]); assert.ok(Math.abs(c.me.at.z - 90) < 1);
  space2(c, 20000); c.fire("pknpc:form", { on: false }); eq([c.me.input, c.me.grav, c.me.col], [true, true, true]);
  c.fire("pknpc:form", OWL); space2(c, 30000); c.handlers.resourceStop("Portkey_NPC"); assert.strictEqual(c.me.input, true);
});
test("v1.6.0 แอดมินปิดบินตอนบินอยู่ = ค่อย ๆ ลงพื้น ไม่ร่วงทันที", () => {
  const c = makeClient(); c.fire("pknpc:form", OWL); space2(c);
  c.held.add("space"); for (let i = 0; i < 60; i++) c.tick(); c.held.clear(); const high = c.me.at.z; assert.ok(high > 600);
  c.fire("pknpc:form", { ...OWL, fly: false }); c.tick(); assert.ok(c.me.at.z < high && c.me.at.z > high - 50, "ลงทีละนิด");
  for (let i = 0; i < 400 && !c.me.input; i++) c.tick(); eq([c.me.input, c.me.grav], [true, true]); assert.ok(Math.abs(c.me.at.z - 90) < 1);
});
test("v1.6.0 ท่าโจมตี: คลิกซ้ายบอกเซิร์ฟ (กันกดรัว) · ไม่มีท่า / เป็นคน = ไม่ส่ง", () => {
  const c = makeClient(); const atk = () => c.toServer.filter(([n]) => n === "pknpc:attack").length;
  atTime(1000, () => c.keys.mouse1("mouse1", "down")); assert.strictEqual(atk(), 0);
  c.fire("pknpc:form", { ...OWL, fly: false, attack: false }); atTime(2000, () => c.keys.mouse1("mouse1", "down")); assert.strictEqual(atk(), 0);
  c.fire("pknpc:form", { ...OWL, th: "โทรลล์", fly: false, attack: true });
  atTime(3000, () => c.keys.mouse1("mouse1", "down")); atTime(3100, () => c.keys.mouse1("mouse1", "down")); assert.strictEqual(atk(), 1);
  atTime(3700, () => c.keys.mouse1("mouse1", "down")); assert.strictEqual(atk(), 2);
});

test("v1.7.0 อีเวนต์ซ่อน NPC: ปิดฝูงคน + ห้ามทุกชนิด · จบแล้วกลับค่าเดิม · ชนะพื้นที่ย่อย · เข้าเกมกลางงานก็ซ่อน", () => {
  const c = makeClient({ types: ["T3Student"] }); c.cfg(CFG({ zones: [{ id: "z", on: true, d: 80 }] }), "z"); assert.strictEqual(c.W.ambient, true);
  c.fire("pknpc:quiet", { on: true }); eq([c.W.ambient, c.W.density], [true, 0]); eq([...c.W.ex.types].sort(), ["Ghost", "Professor", "T3Student", "students", "townsfolk", "vendors"]);
  const n = c.W.calls.length; c.tick(); assert.strictEqual(c.W.calls.length, n, "ไม่สั่งซ้ำ");
  c.fire("pknpc:quiet", { on: false }); eq([c.W.ambient, c.W.density, c.W.ex.types], [true, 0.8, ["T3Student", "vendors"]]);
  const d = makeClient(); d.fire("pknpc:cfg", { cfg: CFG(), zone: null, quiet: true }); eq([d.W.ambient, d.W.density, d.W.ex.types.length], [true, 0, 5]);
  d.cfg(CFG()); eq([d.W.ambient, d.W.ex.types], [true, ["vendors"]]);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
