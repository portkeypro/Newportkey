// จำลองเครื่องผู้เล่น: นั่งด้วยคลิกขวา (client/seats.js) · รัน: node --test tests/seat-click.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = fs.readFileSync(path.join(__dirname, "..", "client", "seats.js"), "utf8");
const P = [{ id: "t1", group: "table", th: "กิน", path: "/a" }, { id: "t2", group: "table", th: "ดื่ม", path: "/b" }];
const seat = (id, x, y = 0) => ({ id, x, y, z: 0, yaw: 0, group: "table", pose: "t1" });

// ปุ่มจำลอง: เกมเห็นการกดเฉพาะตอนไม่ได้ถูกกัน
function client(opts = {}) {
  let now = 1e6;
  const ev = {}, web = {}, keys = {}, down = new Set(), swallowed = new Set(), timers = [], out = [], toGame = [], clips = [], notes = [];
  const c = { ev, out, toGame, swallowed, notes, clips, focus: false, last: null, set: null, look: 0, me: { x: 0, y: 0, z: 95 }, anchored: null, npcs: [] };
  class D extends Date { static now() { return now; } }
  const ctx = {
    Date: D, console: { log() {}, warn: (...a) => notes.push(a.join(" ")), error: (...a) => notes.push(a.join(" ")) },
    setInterval: (f, ms) => { timers.push({ f, ms, at: now + ms }); }, setTimeout: (f, ms) => { timers.push({ f, once: true, at: now + ms }); }, clearTimeout() {},
    Events: { on: (n, f) => (ev[n] ||= []).push(f), emit() {}, emitServer: (n, d) => out.push([n, d]), listenerCount: () => 0 },
    Game: { notify: (t) => notes.push(t), setKeySwallowed: (k, v) => { if (opts.old) throw new Error("no"); v ? swallowed.add(k) : swallowed.delete(k); } },
    Key: { bind: (k, s, f) => { (keys[k + ":" + s] ||= []).push(f); }, isDown: (k) => !c.focus && down.has(k) },
    Web: { createView: () => 1, on: (v, n, f) => { web[n] = f; }, emit: (v, n, d) => { if (n === "seat:pts") c.last = JSON.parse(JSON.stringify(d)); else c.set = d; }, focusView: (v, on) => { c.focus = on; }, hideView() {}, showView() {}, destroyView() {} },
    LocalPlayer: { getPosition: () => c.me, anchor: (o) => { c.anchored = o; return true; }, getAnchor: () => c.anchored, releaseAnchor: () => { c.anchored = null; }, playClip: (p) => clips.push(p), stopEmote() {} },
    // กล้องจำลอง: x ของโลก 100 ซม. = 0.2 ของจอ · c.look = จุดที่มองอยู่
    Camera: { worldToScreen: (p) => { const x = 0.5 + (p.x - c.look) / 500; return x < 0 || x > 1 ? null : { x, y: 0.6 }; } },
    CombatEvents: { arm() {} },
    World: { scheduledEntities: () => { if (opts.old) throw new Error("no"); return c.npcs; },
      // ตัวละครจำลอง = ทรงกระบอกรัศมี 30 ซม. สูง 130 · opts.trigger = โซนล่องหนคลุมทั้งห้อง
      lineTrace: (a, b, o) => { if (opts.old) throw new Error("no"); c.rays = (c.rays || 0) + 1; assert.deepEqual([...o.objectTypes], ["pawn"]);
        for (const n of c.bodies || []) for (let t = 0; t <= 1; t += 0.05) { const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t; if (Math.hypot(x - n.x, y - n.y) < 30 && z > n.z && z < n.z + 130) return { objectType: "pawn", entity: n.entity || null }; }
        return opts.trigger ? { objectType: "worldDynamic", entity: null } : null; } },
    LevelObjects: { seats: () => { if (opts.old) throw new Error("no seats"); return [{ position: { x: 1.04, y: 2, z: 3 }, yaw: 90, bed: false, key: "K:0", kind: "bench2x2p", prop: null }, { position: { x: 9, y: 9, z: 9 }, yaw: 0, bed: true }]; } },
  };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  c.run = (ms) => { const end = now + ms; while (now < end) { now += 4; for (const t of [...timers]) if (now >= t.at) { if (t.once) timers.splice(timers.indexOf(t), 1); else t.at = now + t.ms; t.f(); } } };
  c.fire = (n, ...a) => (ev[n] || []).forEach((f) => f(...a));
  c.web = (n, d) => web[n](d === undefined ? null : d);
  c.press = (k) => { down.add(k); if (c.focus) return; if (!swallowed.has(k)) toGame.push(k + " down"); (keys[k + ":down"] || []).forEach((f) => f()); };
  c.release = (k) => { down.delete(k); if (c.focus) return; if (!swallowed.has(k)) toGame.push(k + " up"); (keys[k + ":up"] || []).forEach((f) => f()); };
  c.chat = (v) => { c.focus = v; };
  c.sits = () => out.filter((x) => x[0] === "pkprops:sit").map((x) => x[1].id);
  c.seats = (list, busy = []) => c.fire("pkprops:seats", JSON.stringify({ list, busy, poses: P, groups: [["table", "โต๊ะ"]], range: 150, barFadeSec: 5 }));
  c.run(3100);
  c.seats(opts.seats || [seat("a", -60), seat("b", 0), seat("c", 60), seat("far", 400)], opts.busy);
  c.run(300); c.web("seat:ready", { aspect: 16 / 9 }); c.run(50);
  return c;
}

test("ไม่กด = ไม่มีเพชร · กดค้าง = เพชรเฉพาะที่นั่งว่างในระยะ · หันแล้วเปลี่ยนจุด", () => {
  const c = client({ busy: ["c"] });
  assert.deepEqual([c.last.pts, c.last.on], [[], null]);
  c.press("mouse2"); c.run(30);
  assert.deepEqual(c.last.pts.map((p) => p.id), ["a", "b"]);
  assert.equal(c.last.on, "b");
  c.look = -60; c.run(30); assert.equal(c.last.on, "a");
  c.look = 900; c.run(30); c.release("mouse2"); c.run(30); assert.deepEqual(c.last.pts, []); assert.deepEqual(c.sits(), []);
  c.me = { x: 2000, y: 0, z: 95 }; c.run(400);
  assert.equal(c.swallowed.size, 0);
});
test("คลิกขวาค้าง → หัน → ปล่อย = นั่งจุดนั้นเลย และเกมไม่เห็นคลิก", () => {
  const c = client();
  c.press("mouse2"); c.run(100); c.look = 60; c.run(300); c.release("mouse2");
  assert.deepEqual(c.sits(), ["c"]); assert.equal(c.focus, false); assert.deepEqual(c.toGame, []);
  c.press("mouse2"); c.run(300); c.release("mouse2"); assert.equal(c.sits().length, 1, "กดซ้ำระหว่างรอเซิร์ฟ ไม่ส่งซ้ำ");
  c.fire("pkprops:sitok", JSON.stringify({ ...seat("c", 60) })); c.run(100);
  assert.deepEqual(c.clips, ["/a"]);
  assert.equal(c.swallowed.size, 0, "นั่งแล้วคืนปุ่มให้เกม");
  assert.deepEqual(c.last.pts, []);
  c.press("right"); c.release("right"); assert.deepEqual(c.clips, ["/a", "/b"]);
  c.press("e"); c.release("e"); assert.equal(c.out.at(-1)[0], "pkprops:stand");
});
test("แตะสั้นๆ ไม่นั่ง", () => { const c = client(); c.press("mouse2"); c.run(100); c.release("mouse2"); assert.deepEqual(c.sits(), []); });
test("E ไม่นั่งแล้ว", () => { const c = client(); c.press("e"); c.run(100); assert.deepEqual(c.sits(), []); });
test("เล็งคาถาก่อนแล้วหันมาเจอที่นั่ง: เกมได้ทั้งกดและปล่อย ไม่ค้างท่าเล็ง ไม่ขึ้นเมนู", () => {
  const c = client(); c.look = 900; c.run(50);
  c.press("mouse2"); c.run(50); c.look = 0; c.run(100);
  assert.equal(c.swallowed.has("mouse2"), false);
  c.release("mouse2"); c.run(50);
  assert.deepEqual(c.toGame, ["mouse2 down", "mouse2 up"]);
  assert.equal(c.focus, false);
  assert.equal(c.swallowed.has("mouse2"), true);
});
test("ร่ายคาถา / โดนตี = พัก 10 วิ · Lumos Revelio ไม่พัก · โดนคนอื่นไม่พัก", () => {
  const c = client(), ready = () => c.swallowed.has("mouse2");
  c.fire("localSpellCast", "/x/DA_Lumos"); c.fire("localSpellCast", "Revelio"); c.fire("damageReceived", 5, "n", 3, false); c.run(50);
  assert.equal(ready(), true);
  c.fire("localSpellCast", "/x/DA_Stupefy"); c.run(50); assert.equal(ready(), false);
  c.press("mouse2"); c.run(50); assert.equal(c.last.pts.length, 0); c.release("mouse2"); assert.equal(c.toGame.length, 2);
  c.run(10100); assert.equal(ready(), true);
  c.fire("damageReceived", 5, "me", 0, true); c.run(50); assert.equal(ready(), false);
});
test("ที่นั่งถูกแย่ง / มีหน้าต่างอื่นเปิดตอนกดค้าง = ไม่นั่ง", () => {
  const c = client({ seats: [seat("b", 0)] });
  c.press("mouse2"); c.run(300); c.seats([seat("b", 0)], ["b"]); c.run(50); c.release("mouse2"); assert.deepEqual(c.sits(), []);
  c.seats([seat("b", 0)]); c.run(300); c.press("mouse2"); c.run(300); c.fire("portkey:uiOpen", true); c.run(50); c.release("mouse2");
  assert.deepEqual(c.sits(), []); assert.deepEqual(c.last.pts, []);
  c.fire("portkey:uiOpen", false); c.run(50); assert.equal(c.swallowed.has("mouse2"), true);
});
test("เปิดแชทตอนกดค้าง (ไม่มีสัญญาณปล่อย) = ยกเลิก ไม่ค้าง", () => {
  const c = client(); c.press("mouse2"); c.run(50); c.chat(true); c.release("mouse2"); c.run(400); c.chat(false); c.run(50);
  assert.deepEqual(c.last.pts, []); assert.deepEqual(c.sits(), []);
});
test("เก้าอี้พิธี (lock): ไม่มีเพชร E ลุกไม่ได้ · เกมเก่ากันปุ่มไม่ได้ = ไม่พัง", () => {
  const c = client(); c.fire("pkprops:sitok", JSON.stringify({ ...seat("b", 0), lock: true })); c.run(100);
  assert.deepEqual(c.last.pts, []); c.press("e"); assert.ok(!c.out.some((x) => x[0] === "pkprops:stand"));
  const o = client({ old: true }); o.press("mouse2"); o.run(50); o.release("mouse2"); assert.equal(o.focus, false);
});
test("/seatcheck ตอบสถานะจริง", () => {
  const c = client(); c.fire("pkprops:seatcheck", "{}");
  const d = c.out.at(-1)[1]; assert.deepEqual([d.all, d.near, d.rangeCm, d.swallow], [4, 3, 150, true]); assert.match(d.why, /พร้อม/);
});

test("v1.10.0 NPC นั่งอยู่ = เพชรไม่ขึ้นที่นั้น · ลุกไปแล้วขึ้น · ส่งแค่คนนั่งก็อัปเดต · อ่านเก้าอี้ของแมพไม่เอาเตียง", () => {
  const c = client(), ids = () => c.last.pts.map((p) => p.id);
  c.npcs = [{ spawned: true, position: { x: 0, y: 10, z: 90 } }, { spawned: false, position: { x: 60, y: 0, z: 90 } }]; c.run(1300);
  c.press("mouse2"); c.run(30); assert.deepEqual(ids(), ["a", "c"]);
  c.npcs = []; c.run(1300); assert.deepEqual(ids(), ["a", "b", "c"]);
  c.fire("pkprops:seatbusy", JSON.stringify({ busy: ["a"] })); c.run(30); assert.deepEqual(ids(), ["b", "c"]);
  c.fire("pkprops:gameseats", {}); assert.equal(JSON.stringify(c.out.at(-1)), JSON.stringify(["pkprops:gameseats", { list: [[1, 2, 3, 90, "K:0", "bench2x2p", ""]], err: "" }]));
  const o = client({ old: true }); o.fire("pkprops:gameseats", {}); assert.match(o.out.at(-1)[1].err, /no seats/);
});

// ---------------- v1.11.0 ----------------
const ids = (c) => { c.press("mouse2"); c.run(40); const l = c.last.pts.map((p) => p.id).join(); c.release("mouse2"); c.run(900); return l; };
test("v1.11.0 นักเรียนในห้องโถง (ไม่อยู่ในรายชื่อของเกม) นั่งอยู่ = ไม่มีเพชร นั่งไม่ได้ · ที่ข้างๆ ยังได้ · ลุกไปแล้วเพชรกลับมา", () => {
  const c = client(); assert.equal(ids(c), "a,b,c");
  c.bodies = [{ x: 5, y: 5, z: 0 }]; c.run(1500); assert.equal(ids(c), "a,c");
  c.press("mouse2"); c.run(300); assert.notEqual(c.last.on, "b"); c.release("mouse2"); assert.ok(!c.sits().includes("b"));
  const k = client(); k.bodies = [{ x: 5, y: 5, z: 0 }]; k.run(1500); k.bodies = []; k.run(1500); assert.equal(ids(k), "a,b,c");
});
test("v1.11.0 ผู้เล่นยืนใกล้ / โซนล่องหน / เกมเก่า = ไม่นับเป็น NPC · ยิงเส้นไม่ถี่ · /seatcheck บอกจำนวน", () => {
  const c = client({ trigger: true }); c.bodies = [{ x: 0, y: 0, z: 0, entity: { type: "player", id: 3 } }]; c.run(1500); assert.equal(ids(c), "a,b,c");
  c.rays = 0; c.run(1000); assert.ok(c.rays <= 20, String(c.rays));
  c.bodies = [{ x: 0, y: 0, z: 0 }]; c.run(1500); c.fire("pkprops:seatcheck"); assert.equal(c.out.at(-1)[1].npc, 1);
});
test("v1.11.0 แอดมินลากแกน: ตัวละครขยับตาม ไม่ลุกเอง ไม่ถี่เกิน · จบแล้วกลับเป็นปกติ", () => {
  const c = client(); c.fire("pkprops:sitok", JSON.stringify(seat("b", 0))); c.run(1000); c.fire("pkprops:seatlive", JSON.stringify({ on: true }));
  const n = c.clips.length; for (let i = 1; i <= 20; i++) c.fire("pkprops:seatlive", JSON.stringify({ x: i, y: 0, z: 3, yaw: 10 })); c.run(200);
  assert.deepEqual([c.anchored.x, c.anchored.z, c.anchored.yaw], [20, 3, 10]); assert.equal(c.clips.length, n, "ท่าไม่เริ่มใหม่");
  c.press("w"); c.press("e"); c.run(1500); assert.ok(!c.out.some((x) => x[0] === "pkprops:stand")); c.release("w"); c.release("e");
  c.fire("pkprops:seatlive", JSON.stringify({ on: false })); c.run(1000); c.press("e"); assert.equal(c.out.at(-1)[0], "pkprops:stand");
});
