// เทสจำลองเซิร์ฟ ArcaneMP สำหรับ Portkey_FishLab/server/main.js
// รัน: node Portkey_FishLab/test/server.test.js
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");

function makeWorldObject() {
  const objs = new Map(), log = [];
  return {
    objs, log,
    create(key, model, o) {
      const obj = { key, model, ...o, position: { x: o.x, y: o.y, z: o.z }, rotation: null, vw: null, setVirtualWorld(a, b) { this.vw = [a, b]; } };
      objs.set(key, obj); log.push(["create", key, model]); return obj;
    },
    destroy(key) { log.push(["destroy", key]); objs.delete(key); },
  };
}

function makeWorld(dataDir, opts = {}) {
  const handlers = {}, clientHandlers = {}, exportsReg = {}, timers = new Map(), timeouts = [], errors = [], logs = [];
  const players = [];
  let tid = 0;
  const perms = opts.perms || {};
  const apis = { ...(opts.apis || {}) };
  if (opts.host !== false) apis["sixski-admin"] = { can: (p, perm) => !!(perms[p.accountId] || []).includes(perm), registerPerms: (...a) => { apis["sixski-admin"].perms = a; return 1; },
    registerPage: (def) => { apis["sixski-admin"].page = def; return true; }, unregisterPage: (id) => { apis["sixski-admin"].unreg = id; return true; }, refreshPage: () => { apis["sixski-admin"].refreshed = (apis["sixski-admin"].refreshed || 0) + 1; } };
  const WO = opts.worldObject === false ? undefined : makeWorldObject();
  const ctx = {
    require, process, JSON, Math, Number, String, Object, Array, Date, Map, Set, Error,
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => errors.push(a.join(" ")), error: (...a) => errors.push(a.join(" ")) },
    setInterval: (fn) => { const id = ++tid; timers.set(id, fn); return id; },
    clearInterval: (id) => { timers.delete(id); },
    setTimeout: (fn) => { timeouts.push(fn); return timeouts.length; },
    clearTimeout: () => {},
    Events: { on: (n, fn) => { (handlers[n] = handlers[n] || []).push(fn); }, onClient: (n, fn) => { clientHandlers[n] = fn; } },
    Exports: { register: (name, api) => { exportsReg[name] = api; }, get: (res) => apis[res] || null },
    PlayerManager: { getAll: () => players.slice() },
  };
  ctx.globalThis = ctx;
  if (WO) ctx.WorldObject = WO;
  ctx.__PKFLAB_DATA_DIR = dataDir;
  if (opts.soundDir) ctx.__PKFLAB_SOUND_DIR = opts.soundDir;
  ctx.__dirname = path.join(__dirname, "..", "server");
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx, { filename: "server/main.js" });
  const fire = (n, ...a) => { for (const fn of handlers[n] || []) fn(...a); };
  return {
    ctx, handlers, clientHandlers, exportsReg, errors, logs, players, apis, WO, timers,
    api: () => exportsReg.api,
    page: () => apis["sixski-admin"].page,
    fire,
    flush: () => { while (timeouts.length) timeouts.shift()(); },
    // เรียก interval ทุกตัว (ยกเว้นตัวลงทะเบียนหน้า) n รอบ
    run: (n = 1) => { for (let i = 0; i < n; i++) for (const [id, fn] of [...timers]) if (id !== 1 && timers.has(id)) fn(); },
    addPlayer(id, acct, loc = { x: 0, y: 0, z: 100, yaw: 0, areaId: "Overland" }) {
      const p = { id, accountId: acct, nickname: `P${id}`, loc: { ...loc }, sent: [], chats: [],
        location() { return { ...this.loc }; },
        emit(ev, d) { this.sent.push([ev, JSON.parse(d)]); },
        sendChat(m) { this.chats.push(m); } };
      players.push(p); return p;
    },
    client: (name, p, d) => clientHandlers[name](p, typeof d === "string" ? d : JSON.stringify(d)),
    command: (p, cmd) => fire("chatCommand", p, `/${cmd}`, cmd, []),
  };
}
const last = (p, ev) => { for (let i = p.sent.length - 1; i >= 0; i--) if (p.sent[i][0] === ev) return p.sent[i][1]; return null; };
const deq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m);
const near = (a, b, eps = 0.01) => Math.abs(a - b) <= eps;

let pass = 0, fail = 0;
function test(name, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pkflab-"));
  try { fn(dir); pass++; console.log(`ok   ${name}`); }
  catch (e) { fail++; console.log(`FAIL ${name}\n     ${e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n     ") : e}`); }
  finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const ADMIN = { A1: ["Portkey_FishLab.lab"] };

test("โหลดได้ บอกเวอร์ชัน ลงทะเบียนสิทธิ์และหน้าแอดมิน", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  assert.ok(w.logs.some((l) => l.includes("v1.9.0 ready")), w.logs.join("|"));
  assert.strictEqual(w.apis["sixski-admin"].perms[0], "Portkey_FishLab");
  assert.strictEqual(w.page().id, "fishlab");
  assert.strictEqual(w.page().name, "🧪 ทดลองปลาลอย");
  assert.strictEqual(w.page().script, "/Portkey_FishLab/ui/admin-page.js");
  assert.strictEqual(w.errors.length, 0, w.errors.join("|"));
});

test("ค่าเริ่มต้น + api ให้ resource อื่นอ่าน", (dir) => {
  const w = makeWorld(dir);
  const c = w.api().config();
  deq(c.start, { f: 400, r: 0, u: -60 });
  deq(c.end, { f: 70, r: 0, u: 60 });
  assert.strictEqual(c.model, "A");
  assert.strictEqual(w.api().version, "1.9.0");
  assert.ok(w.api().modelPath("B").endsWith("SM_Troll_Camp_Fish_B.SM_Troll_Camp_Fish_B"));
  c.model = "Z"; assert.strictEqual(w.api().config().model, "A", "คืนสำเนา ไม่ใช่ตัวจริง");
});

test("เส้นโค้งผ่านทั้ง 3 จุด (ต้น / กลาง = จุดสูงสุด / ปลาย)", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.page().act(p, "set", { k: "ease", v: "line" });
  const base = { x: 1000, y: 2000, z: 50, yaw: 90 };
  const s = w.api().pathAt(base, 0), m = w.api().pathAt(base, 0.5), e = w.api().pathAt(base, 1);
  // yaw 90 = ไปข้างหน้าคือ +y
  assert.ok(near(s.x, 1000) && near(s.y, 2400) && near(s.z, -10), JSON.stringify(s));
  assert.ok(near(m.x, 1000) && near(m.y, 2235) && near(m.z, 350), JSON.stringify(m));
  assert.ok(near(e.x, 1000) && near(e.y, 2070) && near(e.z, 110), JSON.stringify(e));
});

test("/fishlab ไม่มีสิทธิ์ = ไม่เปิด", (dir) => {
  const w = makeWorld(dir);
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  assert.ok(p.chats.some((c) => c.includes("No permission")));
  assert.strictEqual(last(p, "pkflab:giz"), null);
});

test("/fishlab เปิดโหมดปรับ: ปิดเมนูแอดมิน + ส่งหน้าจอ + ปลาตัวอย่างที่จุดน้ำ", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1", { x: 100, y: 200, z: 300, yaw: 0, areaId: "Overland" });
  w.command(p, "fishlab");
  assert.ok(p.sent.some(([ev]) => ev === "sixski:close"));
  const g = last(p, "pkflab:giz");
  assert.strictEqual(g.on, true); assert.strictEqual(g.sel, "start");
  deq(g.base, { x: 100, y: 200, z: 300, yaw: 0, areaId: "Overland" });
  const o = w.WO.objs.get("pkflab_prev_1");
  assert.ok(o, "มีปลาตัวอย่าง");
  assert.ok(near(o.x, 500) && near(o.y, 200) && near(o.z, 240), JSON.stringify(o));
  assert.ok(o.model.includes("Fish_A"));
  deq(o.rotation, { x: 0, y: 90, z: 90 });
});

test("ลากจุด: ค่าเปลี่ยน + ปลาตัวอย่างขยับ · เลือกจุดสูงสุด = ปลาไปที่จุดนั้น", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1", { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" });
  w.command(p, "fishlab");
  const n0 = w.WO.log.filter((l) => l[0] === "create").length;
  w.client("pkflab:op", p, { op: "set", v: { start: { f: 500, r: 20, u: -80 }, yaw: 15 } });
  const o = w.WO.objs.get("pkflab_prev_1");
  deq(o.position, { x: 500, y: 20, z: -80 });
  assert.strictEqual(o.rotation.y, 105);
  assert.strictEqual(w.WO.log.filter((l) => l[0] === "create").length, n0, "แค่ขยับ ไม่สร้างใหม่");
  w.client("pkflab:op", p, { op: "sel", v: "peak" });
  deq(o.position, { x: 235, y: 0, z: 300 });
  assert.strictEqual(last(p, "pkflab:giz").sel, "peak");
  assert.strictEqual(w.api().config().start.f, 400, "ยังไม่บันทึก = ค่าจริงไม่เปลี่ยน");
});

test("ค่าแปลก/เกินถูกตัด · เปลี่ยนขนาด = สร้างปลาใหม่", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "set", v: { start: { f: 99999, r: "x", u: -5000 }, scale: 99, ms: -1, ease: "bad", model: "Q" } });
  w.client("pkflab:op", p, { op: "save" });
  const c = w.api().config();
  deq(c.start, { f: 3000, r: 0, u: -1000 });
  assert.strictEqual(c.scale, 5); assert.strictEqual(c.ms, 500); assert.strictEqual(c.ease, "slow"); assert.strictEqual(c.model, "A");
});

test("เปลี่ยนแบบปลา B = ปลาตัวอย่างเปลี่ยนโมเดล", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "model", v: "B" });
  assert.ok(w.WO.objs.get("pkflab_prev_1").model.includes("Fish_B"));
  assert.strictEqual(last(p, "pkflab:giz").cfg.model, "B");
});

test("▶ เล่นดู: ปลาลอยตามเส้น ถึงมือ แล้วหาย · ปลาตัวอย่างกลับมา", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1", { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" });
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "set", v: { ms: 1000, stepMs: 50, ease: "line" } });
  w.client("pkflab:op", p, { op: "play" });
  assert.ok(!w.WO.objs.has("pkflab_prev_1"), "ซ่อนปลาตัวอย่างตอนเล่น");
  assert.strictEqual(last(p, "pkflab:giz").playing, true);
  const fly = [...w.WO.objs.values()].find((o) => o.key.startsWith("pkflab_fly_1_"));
  assert.ok(fly, "มีปลาลอย");
  deq(fly.position, { x: 400, y: 0, z: -60 });
  w.run(10);   // ครึ่งทาง (20 ก้าว)
  assert.ok(near(fly.position.x, 235) && near(fly.position.z, 300), JSON.stringify(fly.position));
  w.run(10);
  assert.ok(near(fly.position.x, 70) && near(fly.position.z, 60), JSON.stringify(fly.position));
  w.run(20);   // ค้างที่มือ 12 ก้าว แล้วหาย
  assert.ok(![...w.WO.objs.keys()].some((k) => k.startsWith("pkflab_fly_")), "ปลาลอยหายแล้ว");
  assert.ok(w.WO.objs.has("pkflab_prev_1"), "ปลาตัวอย่างกลับมา");
  assert.strictEqual(last(p, "pkflab:giz").playing, false);
});

test("ปลาดิ้นส่าย = หันซ้ายขวาระหว่างลอย", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.page().act(p, "set", { k: "wiggle", v: 30 });
  w.page().act(p, "play", {});
  const fly = [...w.WO.objs.values()].find((o) => o.key.startsWith("pkflab_fly_1_"));
  const yaws = new Set();
  for (let i = 0; i < 30; i++) { w.run(1); yaws.add(Math.round(fly.rotation.y)); }
  assert.ok(yaws.size > 5, [...yaws].join(","));
});

test("💾 บันทึก: เขียนไฟล์ ปิดโหมด เปิดเมนูแอดมินกลับ · โหลดใหม่ได้ค่าเดิม", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "set", v: { end: { f: 90, r: -10, u: 80 }, ms: 3200, wiggle: 12 } });
  w.client("pkflab:op", p, { op: "save" });
  assert.strictEqual(last(p, "pkflab:giz").on, false);
  assert.strictEqual(last(p, "sixski:reopen").page, "fishlab");
  assert.ok(!w.WO.objs.has("pkflab_prev_1"));
  const f = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8")).sets[0];
  deq(f.end, { f: 90, r: -10, u: 80 }); assert.strictEqual(f.ms, 3200); assert.strictEqual(f.wiggle, 12);
  const w2 = makeWorld(dir);
  assert.strictEqual(w2.api().config().ms, 3200);
});

test("✖ ยกเลิก: ค่าไม่เปลี่ยน · ↩ ค่าเริ่มต้นในโหมดปรับคงแบบปลาไว้", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "set", v: { ms: 6000 } });
  w.client("pkflab:op", p, { op: "cancel" });
  assert.strictEqual(w.api().config().ms, 2500);
  assert.strictEqual(last(p, "pkflab:giz").on, false);
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "model", v: "C" });
  w.client("pkflab:op", p, { op: "set", v: { ms: 6000 } });
  w.client("pkflab:op", p, { op: "reset" });
  const g = last(p, "pkflab:giz").cfg;
  assert.strictEqual(g.ms, 2500); assert.strictEqual(g.model, "C");
});

test("📍 ย้ายมาที่ตัว = จุดเริ่มนับใหม่จากที่ยืนอยู่", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1", { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" });
  w.command(p, "fishlab");
  p.loc = { x: 1000, y: 0, z: 0, yaw: 180, areaId: "Overland" };
  w.client("pkflab:op", p, { op: "here" });
  deq(last(p, "pkflab:giz").base, { x: 1000, y: 0, z: 0, yaw: 180, areaId: "Overland" });
  const o = w.WO.objs.get("pkflab_prev_1");
  assert.ok(near(o.position.x, 600) && near(o.position.y, 0), JSON.stringify(o.position));
});

test("หน้าแอดมิน: ไม่มีสิทธิ์ทำไม่ได้ · เลือกปลา / ตั้งค่า / เล่นดู / ค่าเริ่มต้น", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1"), q = w.addPlayer(2, "B2");
  assert.strictEqual(w.page().show(p), true); assert.strictEqual(w.page().show(q), false);
  assert.strictEqual(w.page().act(q, "model", { v: "B" }).ok, false);
  assert.strictEqual(w.page().act(p, "model", { v: "B" }).ok, true);
  assert.strictEqual(w.page().act(p, "model", { v: "Z" }), null);
  assert.strictEqual(w.page().act(p, "set", { k: "start", v: {} }), null, "ตั้งจุดจากหน้าแอดมินไม่ได้ (ต้องลากในเกม)");
  w.page().act(p, "set", { k: "hang", v: 0.4 });
  const st = w.page().state(p);
  assert.strictEqual(st.cfg.model, "B"); assert.strictEqual(st.cfg.hang, 0.4); assert.strictEqual(st.version, "1.9.0");
  assert.strictEqual(st.path.length, 13);
  assert.strictEqual(w.page().act(p, "play", {}).ok, true);
  assert.ok([...w.WO.objs.keys()].some((k) => k.startsWith("pkflab_fly_1_")));
  assert.strictEqual(w.page().act(p, "edit", {}).ok, true);
  assert.strictEqual(last(p, "pkflab:giz").on, true);
  w.page().act(p, "reset", {});
  assert.strictEqual(w.page().state(p).cfg.model, "A");
  assert.ok(w.apis["sixski-admin"].refreshed > 0);
  w.flush();
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8")).sets[0].model, "A");
});

test("ไม่มี WorldObject: เล่นดูบอกเหตุ ไม่พัง", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN, worldObject: false });
  const p = w.addPlayer(1, "A1");
  const r = w.page().act(p, "play", {});
  assert.strictEqual(r.ok, false); assert.ok(r.msg.includes("WorldObject"));
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "play" });
  assert.ok(last(p, "pkflab:notify").msg.includes("WorldObject"));
  assert.strictEqual(w.page().state(p).worldObject, false);
});

test("/fishlabcheck เป็นภาษาอังกฤษล้วน (แชทเกมไม่มีฟอนต์ไทย)", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlabcheck");
  assert.ok(p.chats.length >= 6);
  assert.ok(p.chats[0].includes("Portkey_FishLab v1.9.0"));
  for (const c of p.chats) assert.ok(/^[\x20-\x7e]*$/.test(c), c);
  w.command(p, "fishlabplay");
  assert.ok(p.chats.some((c) => c.includes("Fish leap played")));
});

test("คำสั่งจากเครื่องผู้เล่นแปลก ๆ / ไม่ได้อยู่ในโหมดปรับ = ไม่ทำอะไร ไม่พัง", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1"), q = w.addPlayer(2, "B2");
  w.client("pkflab:op", p, "{not json");
  w.client("pkflab:op", p, { op: "save" });
  w.client("pkflab:op", p, { op: "__proto__" });
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "constructor" });
  w.client("pkflab:op", p, { op: "sel", v: "nope" });
  w.client("pkflab:op", q, { op: "save" });
  assert.strictEqual(w.api().config().ms, 2500);
  assert.strictEqual(w.errors.length, 0, w.errors.join("|"));
});

test("เสียสิทธิ์ระหว่างปรับ = ปิดโหมดทันที", (dir) => {
  const perms = { A1: ["Portkey_FishLab.lab"] };
  const w = makeWorld(dir, { perms });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  perms.A1 = [];
  w.client("pkflab:op", p, { op: "save" });
  assert.strictEqual(last(p, "pkflab:giz").on, false);
  assert.strictEqual(w.api().config().ms, 2500);
});

test("ออกเกมระหว่างปรับ/เล่น = ลบปลาทิ้ง", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "play" });
  w.fire("playerDisconnect", p);
  assert.strictEqual([...w.WO.objs.keys()].filter((k) => k.includes("_1")).length, 0);
});

test("restart เมนูแอดมิน = หน้า 🧪 กลับมาเอง · หยุดตัวเอง = ลบปลาและหน้า", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  const oldHost = w.apis["sixski-admin"];
  w.fire("resourceStop", "sixski-admin");
  w.apis["sixski-admin"] = { ...oldHost, page: null, perms: null };
  w.fire("resourceStart", "sixski-admin");
  w.flush();
  assert.strictEqual(w.page().id, "fishlab");
  assert.strictEqual(w.apis["sixski-admin"].perms[0], "Portkey_FishLab");
  w.command(p, "fishlab");
  w.fire("resourceStop", "Portkey_FishLab");
  assert.strictEqual(w.WO.objs.size, 0);
  assert.strictEqual(last(p, "pkflab:giz").on, false);
  assert.strictEqual(w.apis["sixski-admin"].unreg, "fishlab");
});

// ---------------- v1.1.0 ----------------
test("ไฟล์ของ 1.0.0 (ค่าชุดเดียว) = ชุดแรก ไม่หาย", (dir) => {
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ model: "C", scale: 2.2, ms: 4000, start: { f: 500, r: 0, u: -50 } }));
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  const st = w.page().state(p);
  assert.strictEqual(st.sets.length, 1); assert.strictEqual(st.sets[0].name, "ชุด 1");
  assert.strictEqual(st.cfg.model, "C"); assert.strictEqual(st.cfg.scale, 2.2); assert.strictEqual(st.cfg.start.f, 500);
  assert.strictEqual(st.cfg.pose, ""); assert.strictEqual(st.cfg.holdMs, 600);
});

test("ชุด: ＋ ชุดใหม่ (คัดลอกค่าที่ปรับ) · เลือกชุด · เปลี่ยนชื่อ · บันทึกทับชุดที่เลือก", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "set", v: { scale: 0.8 } });
  w.client("pkflab:op", p, { op: "setNew", v: "A เล็ก" });
  let g = last(p, "pkflab:giz");
  assert.strictEqual(g.sets.length, 2); assert.strictEqual(g.sets[1].name, "A เล็ก"); assert.strictEqual(g.setId, "s2");
  w.client("pkflab:op", p, { op: "set", v: { scale: 3 } });
  w.client("pkflab:op", p, { op: "setNew", v: "A ใหญ่" });
  w.client("pkflab:op", p, { op: "setPick", v: "s2" });
  g = last(p, "pkflab:giz");
  assert.strictEqual(g.cfg.scale, 0.8, "ชุด A เล็ก ขนาด 0.8");
  assert.ok(w.WO.objs.get("pkflab_prev_1"), "ปลาตัวอย่างเปลี่ยนตามชุด");
  w.client("pkflab:op", p, { op: "setRename", v: "  A จิ๋ว<b>  " });
  assert.strictEqual(last(p, "pkflab:giz").sets[1].name, "A จิ๋วb");
  w.client("pkflab:op", p, { op: "set", v: { ms: 1800 } });
  w.client("pkflab:op", p, { op: "save" });
  const f = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
  assert.strictEqual(f.sets.length, 3); assert.strictEqual(f.cur, "s2");
  assert.strictEqual(f.sets[1].ms, 1800); assert.strictEqual(f.sets[1].scale, 0.8);
  assert.strictEqual(f.sets[0].ms, 2500, "ชุดแรกไม่โดนทับ"); assert.strictEqual(f.sets[2].scale, 3);
  assert.strictEqual(w.api().config("A ใหญ่").scale, 3);
  assert.strictEqual(w.api().config().ms, 1800, "ชุดที่เลือกอยู่");
  assert.strictEqual(w.api().sets().length, 3);
  assert.strictEqual(w.api().config("ไม่มีชุดนี้"), null);
});

test("ชุด: ลบได้ แต่ต้องเหลืออย่างน้อย 1 ชุด", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "setDel" });
  assert.ok(last(p, "pkflab:notify").msg.includes("อย่างน้อย 1 ชุด"));
  w.client("pkflab:op", p, { op: "setNew", v: "C ใหญ่" });
  w.client("pkflab:op", p, { op: "setDel" });
  const g = last(p, "pkflab:giz");
  assert.strictEqual(g.sets.length, 1); assert.strictEqual(g.setId, "s1");
  assert.strictEqual(w.page().state(p).cur, "s1");
});

test("หน้าแอดมิน: กดชุด = เลือกชุดนั้น (เล่นดู/ปรับ ใช้ชุดนั้น)", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "model", v: "C" });
  w.client("pkflab:op", p, { op: "setNew", v: "C" });
  w.client("pkflab:op", p, { op: "cancel" });
  assert.strictEqual(w.page().act(p, "pick", { id: "s1" }).ok, true);
  assert.strictEqual(w.page().state(p).cfg.model, "A");
  assert.strictEqual(w.page().act(p, "pick", { id: "s9" }), null);
  w.page().act(p, "pick", { id: "s2" });
  w.page().act(p, "edit", {});
  assert.strictEqual(last(p, "pkflab:giz").setId, "s2");
  assert.strictEqual(last(p, "pkflab:giz").cfg.model, "C");
  w.page().act(p, "set", { k: "ms", v: 3000 });
  assert.strictEqual(w.api().config("s2").ms, 3000);
  assert.strictEqual(w.api().config("s1").ms, 2500);
});

test("เสียง + ท่า: ส่งตอนโผล่จากน้ำ ผ่านจุดสูงสุด ถึงมือ · ปลาค้างที่มือตามเวลาที่ตั้ง", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  const files = last(p, "pkflab:giz").soundFiles;
  assert.ok(files.includes("sound-effect-3006.mp3") && files.includes("sound-effect-3007.mp3"), files.join(","));
  w.client("pkflab:op", p, { op: "set", v: { ms: 1000, stepMs: 50, ease: "line", holdMs: 2000, pose: "examine",
    sounds: { start: { file: "sound-effect-3006.mp3", vol: 0.5 }, peak: { file: "../evil.mp3", vol: 9 }, end: { file: "sound-effect-3007.mp3", vol: 1 } } } });
  p.sent.length = 0;
  w.client("pkflab:op", p, { op: "play" });
  const ms = () => p.sent.filter(([ev]) => ev === "pkflab:moment").map(([, d]) => d);
  deq(ms()[0], { k: "start", sound: { file: "sound-effect-3006.mp3", vol: 0.5 } });
  w.run(10);
  assert.strictEqual(ms().length, 1, "จุดสูงสุดไม่มีเสียง (ชื่อไฟล์ไม่ผ่าน) = ไม่ส่ง");
  w.run(10);
  const end = ms()[1];
  assert.strictEqual(end.k, "end"); assert.strictEqual(end.sound.file, "sound-effect-3007.mp3");
  assert.ok(end.pose.in.includes("ExamineQuaffle_Tr_Base2Examine")); assert.ok(end.pose.loop.endsWith("HUM_STN_Vendor_ExamineQuaffle_anm"));
  assert.strictEqual(end.pose.ms, 2000);
  w.run(39);
  assert.ok([...w.WO.objs.keys()].some((k) => k.startsWith("pkflab_fly_")), "ยังค้างที่มือ (2 วิ = 40 ก้าว)");
  w.run(2);
  assert.ok(![...w.WO.objs.keys()].some((k) => k.startsWith("pkflab_fly_")), "หมดเวลาค้าง ปลาหาย");
  w.client("pkflab:op", p, { op: "set", v: { sounds: { peak: { file: "sound-effect-3006.mp3", vol: 0.3 } } } });
  p.sent.length = 0;
  w.client("pkflab:op", p, { op: "play" });
  w.run(10);
  assert.ok(ms().some((d) => d.k === "peak" && d.sound.vol === 0.3), JSON.stringify(ms()));
});

test("ท่า: ▶ ลองท่า · พิมพ์ชื่อท่าเอง (ต้องเป็น /Game/... เท่านั้น)", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "pose" });
  assert.ok(last(p, "pkflab:notify").msg.includes("ยังไม่ได้เลือกท่า"));
  w.client("pkflab:op", p, { op: "set", v: { pose: "cheer" } });
  w.client("pkflab:op", p, { op: "pose" });
  const m = last(p, "pkflab:moment");
  assert.strictEqual(m.k, "pose"); assert.ok(m.pose.in.includes("Cheer_2Hands_v02")); assert.strictEqual(m.pose.loop, ""); assert.strictEqual(m.pose.ms, 1500);
  w.client("pkflab:op", p, { op: "set", v: { pose: "custom", poseClip: "javascript:alert(1)" } });
  w.client("pkflab:op", p, { op: "set", v: { pose: "nope" } });
  w.client("pkflab:op", p, { op: "save" });
  let c = w.api().config(); assert.strictEqual(c.pose, "custom"); assert.strictEqual(c.poseClip, "");
  assert.strictEqual(w.api().pose(), null, "พิมพ์เองแต่ยังว่าง = ไม่เล่นท่า");
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "set", v: { poseClip: "/Game/Animation/Human/Hu_BM_Loot_PickUp_anm.Hu_BM_Loot_PickUp_anm" } });
  w.client("pkflab:op", p, { op: "save" });
  c = w.api().config(); assert.ok(c.poseClip.endsWith("Hu_BM_Loot_PickUp_anm"));
  assert.ok(w.api().pose().in.endsWith("Hu_BM_Loot_PickUp_anm"));
  assert.ok(w.page().state(p).poses.some((x) => x.id === "custom"));
});

test("/fishlabcheck ยังเป็นอังกฤษล้วน แม้ชื่อชุดเป็นภาษาไทย", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "setNew", v: "ปลาใหญ่มาก" });
  w.client("pkflab:op", p, { op: "set", v: { pose: "accio", sounds: { end: { file: "sound-effect-3007.mp3", vol: 1 } } } });
  w.client("pkflab:op", p, { op: "save" });
  w.command(p, "fishlabcheck");
  for (const c of p.chats) assert.ok(/^[\x20-\x7e]*$/.test(c), c);
  assert.ok(p.chats.some((c) => c.includes("Sets: 2 - current s2")));
  assert.ok(p.chats.some((c) => c.includes("Hand pose: accio")));
  assert.ok(p.chats.some((c) => c.includes("hand sound-effect-3007.mp3")));
});

// ---------------- v1.2.0 ----------------
function makeEffects() {
  const plays = [];
  return { plays, version: "2.1.1",
    list: (k) => (k === "fx" ? [{ id: "fxa1", name: "น้ำกระเพื่อม" }, { id: "bad id!", name: "x" }] : k === "combo" ? [{ id: "combob2", name: "ดีใจ" }] : []),
    play: (p, refs, o) => { plays.push({ pid: p.id, refs, at: o.at }); return 1; } };
}
test("v1.7.0 ชุดแบบเดียว: รายการเดียว · ค่าเดิม fx: ยังเล่นและขึ้นชื่อชุด", (dir) => {
  const E = { ...makeEffects(), oneKind: true, list: () => [{ id: "fxa1", name: "น้ำกระเพื่อม" }, { id: "combob2", name: "ดีใจ" }], get: (k, id) => ({ id, name: id }) };
  const w = makeWorld(dir, { perms: ADMIN, apis: { Portkey_Effects: E } });
  const p = w.addPlayer(1, "A1", { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" });
  w.command(p, "fishlab");
  deq(last(p, "pkflab:giz").fxSets, [{ ref: "combo:fxa1", name: "น้ำกระเพื่อม" }, { ref: "combo:combob2", name: "ดีใจ" }]);
  const st0 = w.page().state(p); assert.strictEqual(st0.fxSets.length, 2);
  const L = w.api().labPage || null;
  w.client("pkflab:op", p, { op: "set", v: { fx: { start: { set: "fx:fxa1" }, end: { set: "combo:fxa1" } } } });
  w.client("pkflab:op", p, { op: "save" });
  deq(w.page().state(p).fxSets, [{ ref: "combo:fxa1", name: "น้ำกระเพื่อม" }, { ref: "fx:fxa1", name: "น้ำกระเพื่อม" }, { ref: "combo:combob2", name: "ดีใจ" }]);
});
test("เอฟเฟกต์: รายชื่อชุดจากหน้า 🎬 · เล่นตอนโผล่ ตามทาง และถึงมือ ตรงตำแหน่งปลา", (dir) => {
  const E = makeEffects();
  const w = makeWorld(dir, { perms: ADMIN, apis: { Portkey_Effects: E } });
  const p = w.addPlayer(1, "A1", { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" });
  w.command(p, "fishlab");
  const g = last(p, "pkflab:giz");
  assert.strictEqual(g.effects, true);
  deq(g.fxSets, [{ ref: "fx:fxa1", name: "✨ น้ำกระเพื่อม" }, { ref: "combo:combob2", name: "🧩 ดีใจ" }]);
  w.client("pkflab:op", p, { op: "set", v: { ms: 1000, stepMs: 50, ease: "line", fx: { start: { set: "fx:fxa1" }, trail: { set: "fx:fxa1", everyMs: 250 }, end: { set: "combo:combob2" } } } });
  w.client("pkflab:op", p, { op: "play" });
  deq(E.plays[0], { pid: 1, refs: { fx: "fxa1" }, at: { x: 400, y: 0, z: -60, areaId: "Overland" } });
  w.run(20);
  const trail = E.plays.slice(1, -1), end = E.plays[E.plays.length - 1];
  assert.strictEqual(trail.length, 4, `ตามทางทุก 0.25 วิ ใน 1 วิ = 4 ครั้ง (ได้ ${trail.length})`);
  assert.ok(trail.every((x) => x.refs.fx === "fxa1"));
  deq(end, { pid: 1, refs: { combo: "combob2" }, at: { x: 70, y: 0, z: 60, areaId: "Overland" } });
});

test("เอฟเฟกต์: ชื่อชุดแปลกไม่ผ่าน · 👁 ลองดูเล่นตรงจุดนั้น · บันทึกได้", (dir) => {
  const E = makeEffects();
  const w = makeWorld(dir, { perms: ADMIN, apis: { Portkey_Effects: E } });
  const p = w.addPlayer(1, "A1", { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" });
  w.command(p, "fishlab");
  w.client("pkflab:op", p, { op: "fxTry", v: "start" });
  assert.ok(last(p, "pkflab:notify").msg.includes("ยังไม่ได้เลือก"));
  w.client("pkflab:op", p, { op: "set", v: { fx: { start: { set: "evil:x" }, trail: { set: "fx:ok", everyMs: 5 }, end: { set: "combo:combob2" } } } });
  w.client("pkflab:op", p, { op: "fxTry", v: "end" });
  deq(E.plays[0].at, { x: 70, y: 0, z: 60, areaId: "Overland" });
  w.client("pkflab:op", p, { op: "fxTry", v: "trail" });
  deq(E.plays[1].at, { x: 235, y: 0, z: 300, areaId: "Overland" });
  w.client("pkflab:op", p, { op: "save" });
  const c = w.api().config();
  assert.strictEqual(c.fx.start.set, ""); assert.strictEqual(c.fx.trail.set, "fx:ok"); assert.strictEqual(c.fx.trail.everyMs, 100); assert.strictEqual(c.fx.end.set, "combo:combob2");
  const st = w.page().state(p); assert.strictEqual(st.effects, true); assert.strictEqual(st.fxSets.length, 2);
  w.command(p, "fishlabcheck");
  assert.ok(p.chats.some((x) => x.includes("Effects (Portkey_Effects): OK - 2 sets") && x.includes("hand combo:combob2")), p.chats.join("\n"));
  for (const x of p.chats) assert.ok(/^[\x20-\x7e]*$/.test(x), x);
});

test("ไม่มี Portkey_Effects: ปลาลอยปกติ ไม่พัง · /fishlabcheck บอก MISSING · restart Effects แล้วต่อใหม่ได้", (dir) => {
  const w = makeWorld(dir, { perms: ADMIN });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  assert.strictEqual(last(p, "pkflab:giz").effects, false); deq(last(p, "pkflab:giz").fxSets, []);
  w.client("pkflab:op", p, { op: "set", v: { fx: { end: { set: "fx:fxa1" } } } });
  w.client("pkflab:op", p, { op: "fxTry", v: "end" });
  assert.ok(last(p, "pkflab:notify").msg.includes("Portkey_Effects"));
  w.client("pkflab:op", p, { op: "play" }); w.run(200);
  w.command(p, "fishlabcheck");
  assert.ok(p.chats.some((x) => x.includes("Effects (Portkey_Effects): MISSING")));
  const E = makeEffects(); w.apis.Portkey_Effects = E;
  w.fire("resourceStart", "Portkey_Effects");
  w.client("pkflab:op", p, { op: "fxTry", v: "end" });
  assert.strictEqual(E.plays.length, 1);
  assert.strictEqual(w.errors.length, 0, w.errors.join("|"));
});

const rnd = (a) => ({ ...a, x: Math.round(a.x * 100) / 100, y: Math.round(a.y * 100) / 100, z: Math.round(a.z * 100) / 100 });
test("v1.3.0 กล่องช่วง: 4 ช่วงทั้งเสียงและเอฟเฟกต์ · จุดเอฟเฟกต์เลื่อนได้ · 👁 เล่นทั้งคู่", (dir) => {
  const E = makeEffects();
  const w = makeWorld(dir, { perms: ADMIN, apis: { Portkey_Effects: E } });
  const p = w.addPlayer(1, "A1", { x: 0, y: 0, z: 0, yaw: 90, areaId: "Overland" });   // หันไป +y: หน้า = +y · ขวา = -x
  w.command(p, "fishlab");
  const g = last(p, "pkflab:giz");
  deq(g.cfg.fx.peak, { set: "", off: { f: 0, r: 0, u: 0 } });
  deq(g.cfg.sounds.trail, { file: "", vol: 0.8 });
  w.client("pkflab:op", p, { op: "set", v: { ms: 1000, stepMs: 50, ease: "line", sounds: { trail: { file: "sound-effect-3006.mp3", vol: 0.5 }, peak: { file: "x.exe", vol: 1 } },
    fx: { start: { set: "fx:fxa1", off: { f: 100, r: 0, u: 20 } }, peak: { set: "combo:combob2", off: { f: 0, r: 50, u: 0 } }, trail: { set: "", everyMs: 400, off: { f: 0, r: 0, u: 9999 } } } } });
  w.client("pkflab:op", p, { op: "sel", v: "fx:peak" });
  assert.strictEqual(last(p, "pkflab:giz").sel, "fx:peak");
  w.client("pkflab:op", p, { op: "sel", v: "fx:evil" });
  assert.strictEqual(last(p, "pkflab:giz").sel, "fx:peak");
  p.sent.length = 0;
  w.client("pkflab:op", p, { op: "fxTry", v: "trail" });
  assert.strictEqual(last(p, "pkflab:notify"), null, "ช่วงตามทางมีเสียง = ไม่เตือน");
  deq(last(p, "pkflab:moment"), { k: "trail", sound: { file: "sound-effect-3006.mp3", vol: 0.5 } });
  w.client("pkflab:op", p, { op: "fxTry", v: "peak" });
  deq(rnd(E.plays[0].at), { x: -50, y: 235, z: 300, areaId: "Overland" });
  E.plays.length = 0; p.sent.length = 0;
  w.client("pkflab:op", p, { op: "play" });
  deq({ ...E.plays[0], at: rnd(E.plays[0].at) }, { pid: 1, refs: { fx: "fxa1" }, at: { x: 0, y: 500, z: -40, areaId: "Overland" } });
  w.run(30);
  const pk = E.plays.find((x) => x.refs.combo === "combob2"); assert.ok(pk, "จุดสูงสุดเล่นชุดรวม"); deq(rnd(pk.at), { x: -50, y: 235, z: 300, areaId: "Overland" });
  const trailSnd = p.sent.filter(([n, d]) => n === "pkflab:moment" && d.k === "trail");
  assert.strictEqual(trailSnd.length, 1, "เสียงตามทางเล่นครั้งเดียว");
  w.client("pkflab:op", p, { op: "save" });
  const c = w.api().config();
  assert.strictEqual(c.fx.trail.off.u, 1000, "เลื่อนได้ไม่เกิน 1000"); assert.strictEqual(c.sounds.peak.file, "", "ชื่อไฟล์แปลกไม่ผ่าน");
});

test("v1.3.0 ค่าเดิมของ 1.2.0 (ไม่มีจุดสูงสุดในเอฟเฟกต์ / ตามทางในเสียง) ย้ายมาได้ไม่หาย", (dir) => {
  const old = { sets: [{ id: "s1", name: "ชุด 1", sounds: { start: { file: "sound-effect-3007.mp3", vol: 0.6 } }, fx: { start: { set: "fx:fxa1" }, trail: { set: "fx:fxa1", everyMs: 700 }, end: { set: "combo:combob2" } } }], cur: "s1" };
  fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify(old));
  const w = makeWorld(dir, { perms: ADMIN });
  const c = w.api().config();
  deq(c.sounds.start, { file: "sound-effect-3007.mp3", vol: 0.6 });
  deq(c.fx.trail, { set: "fx:fxa1", everyMs: 700, off: { f: 0, r: 0, u: 0 } });
  deq(c.fx.peak, { set: "", off: { f: 0, r: 0, u: 0 } });
  assert.strictEqual(c.fx.end.set, "combo:combob2");
});

test("v1.4.0 เสียงจาก 📚 คลังกลางของหน้า 🎬 · ชื่อไทยจาก Portkey_Effects · ไม่มีคลัง = ว่าง ไม่พัง", (dir) => {
  const E = makeEffects(); E.sounds = () => [{ file: "water.mp3", name: "💧 น้ำ" }, { file: "sound-effect-287.mp3", name: "📁 sound-effect-287.mp3" }];
  const w = makeWorld(dir, { perms: ADMIN, apis: { Portkey_Effects: E } });
  const p = w.addPlayer(1, "A1");
  w.command(p, "fishlab");
  const g = last(p, "pkflab:giz");
  for (const f of ["water.mp3", "sparkle.mp3", "sound-effect-287.mp3", "sound-effect-1674.mp3", "sound-effect-3006.mp3", "sound-effect-3007.mp3"]) assert.ok(g.soundFiles.includes(f), `มี ${f} จากคลังกลาง`);
  assert.strictEqual(g.soundNames["water.mp3"], "💧 น้ำ");
  const st = w.page().state(p); assert.strictEqual(st.soundNames["water.mp3"], "💧 น้ำ"); assert.ok(st.soundFiles.length >= 14);
  w.command(p, "fishlabcheck");
  assert.ok(p.chats.some((x) => /Sound library \(Portkey_Effects\): \d+ files/.test(x)), p.chats.join("\n"));
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), "pkflab-snd-"));
  const w2 = makeWorld(dir, { perms: ADMIN, soundDir: path.join(empty, "nope") });
  const p2 = w2.addPlayer(2, "A1"); w2.command(p2, "fishlab");
  deq(last(p2, "pkflab:giz").soundFiles, []); deq(last(p2, "pkflab:giz").soundNames, {});
  fs.rmSync(empty, { recursive: true, force: true });
});

test("v1.5.0 หน้าแอดมิน: เสียง / ระดับเสียง / เอฟเฟกต์ / ถี่ของช่วงลอย / 👁 ลองดู · ไฟล์ปลอมไม่รับ", (dir) => {
  const sd = fs.mkdtempSync(path.join(os.tmpdir(), "pkflsnd-")); for (const f of ["water.mp3", "chime.mp3"]) fs.writeFileSync(path.join(sd, f), "x");
  const E = makeEffects();
  const w = makeWorld(dir, { perms: ADMIN, apis: { Portkey_Effects: E }, soundDir: sd });
  const p = w.addPlayer(1, "A1", { x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }), q = w.addPlayer(2, "B2");
  const L = w.api().labPage;
  assert.ok(L && L.show(p) && !L.show(q), "api.labPage + สิทธิ์ lab");
  assert.strictEqual(L.act(q, "snd", { k: "start", file: "water.mp3" }).ok, false, "ไม่มีสิทธิ์");
  assert.strictEqual(L.act(p, "snd", { k: "start", file: "water.mp3" }).ok, true);
  assert.strictEqual(L.act(p, "snd", { k: "start", file: "../x.mp3" }).ok, false, "ชื่อแปลก");
  assert.strictEqual(L.act(p, "snd", { k: "start", file: "nothere.mp3" }).ok, false, "ไม่มีในคลัง");
  assert.strictEqual(L.act(p, "snd", { k: "nope", file: "water.mp3" }), null);
  assert.strictEqual(L.state(p).cfg.sounds.start.file, "water.mp3");
  L.act(p, "vol", { k: "start", v: 0.3 }); assert.strictEqual(L.state(p).cfg.sounds.start.vol, 0.3);
  L.act(p, "vol", { k: "start", d: 1 }); assert.strictEqual(L.state(p).cfg.sounds.start.vol, 0.4);
  L.act(p, "vol", { k: "start", v: 9 }); assert.strictEqual(L.state(p).cfg.sounds.start.vol, 1);
  assert.strictEqual(L.act(p, "fx", { k: "end", set: "combo:combob2" }).ok, true);
  assert.strictEqual(L.act(p, "fx", { k: "end", set: "fx:ghost" }).ok, false, "ชุดที่ไม่มี");
  assert.strictEqual(L.state(p).cfg.fx.end.set, "combo:combob2");
  L.act(p, "every", { v: 50 }); assert.strictEqual(L.state(p).cfg.fx.trail.everyMs, 100);
  L.act(p, "every", { d: 1 }); assert.strictEqual(L.state(p).cfg.fx.trail.everyMs, 200);
  assert.strictEqual(L.act(p, "try", { k: "peak" }).ok, false, "ช่วงว่าง");
  assert.strictEqual(L.act(p, "try", { k: "start" }).ok, true);
  deq(last(p, "pkflab:moment"), { k: "start", sound: { file: "water.mp3", vol: 1 } });
  assert.strictEqual(L.act(p, "try", { k: "end" }).ok, true);
  assert.strictEqual(E.plays.length, 1); deq(E.plays[0].refs, { combo: "combob2" });
  L.act(p, "snd", { k: "start", file: "" }); assert.strictEqual(L.state(p).cfg.sounds.start.file, "", "ปิดเสียงได้");
  w.flush();
  const saved = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8")).sets[0];
  assert.strictEqual(saved.fx.end.set, "combo:combob2"); assert.strictEqual(saved.sounds.start.vol, 1);
  fs.rmSync(sd, { recursive: true, force: true });
});
test("v1.5.0 ตกปลารุ่นใหม่มีแท็บ = ไม่ลงหน้าแยก · ตกปลาหยุด = ลงหน้าแยกกลับมา", (dir) => {
  const F = { labTab: true };
  const w = makeWorld(dir, { perms: ADMIN, apis: { Portkey_Fishing: F } });
  assert.ok(!w.page(), "ไม่ลงหน้าแยก");
  delete w.apis.Portkey_Fishing; w.fire("resourceStop", "Portkey_Fishing"); w.flush();
  assert.ok(w.page() && w.page().id === "fishlab", "ลงหน้าแยกกลับมา");
  w.apis.Portkey_Fishing = F; w.fire("resourceStart", "Portkey_Fishing"); w.flush();
  assert.strictEqual(w.apis["sixski-admin"].unreg, "fishlab", "เอาหน้าแยกออกเมื่อตกปลากลับมา");
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
