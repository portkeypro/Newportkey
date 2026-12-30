// เทสจำลองเครื่องผู้เล่น: node test/client.test.js (ไม่ต้องเข้าเกม)
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const on = new Map(), web = new Map(), views = new Map(), server = [], local = [], ticks = [], keys = {}, held = {}, swallow = {}; let vid = 0, now = 1e6, later = [], anchor = null, canSit = true, ground = () => 0, wall = null;
const g = {
  console: { warn: (...a) => { throw new Error(a.join(" ")); }, error: (...a) => { throw new Error(a.join(" ")); } }, Date: { now: () => now }, setInterval: (f) => ticks.push(f), setTimeout: (f, ms) => later.push([now + ms, f]),
  Events: { on: (n, f) => { if (!on.has(n)) on.set(n, []); on.get(n).push(f); }, emit: (n, d) => local.push([n, d]), emitServer: (n, d) => server.push([n.replace("pksnap:", ""), JSON.parse(JSON.stringify(d))]), listenerCount: () => 0 },
  Web: { createView: (u, o) => { views.set(++vid, { u, o, got: [] }); return vid; }, destroyView: (i) => views.delete(i), focusView() {}, emit: (i, e, d) => views.get(i).got.push([e, JSON.parse(JSON.stringify(d))]), on: (i, e, f) => web.set(`${i}|${e}`, f) },
  LocalPlayer: { pos: { x: 0, y: 0, z: 95 }, getPosition() { return this.pos; }, getRotation: () => ({ yaw: 0 }), anchor: (o) => { if (!canSit) return false; anchor = o; return true; }, getAnchor: () => anchor, releaseAnchor: (e) => { anchor = null; g.exit = e; return true; }, playClip: (p) => { g.clip = p; }, stopEmote() {} },
  Key: { bind: (k, d, f) => { keys[`${k}|${d}`] = f; return true; }, isDown: (k) => !!held[k] }, Game: { notify: (t) => { g.note = t; }, setKeySwallowed: (k, v) => { swallow[k] = v; } },
  Camera: { worldToScreen: (p) => ({ x: 0.5 + p.y / 1000, y: 0.5 }) },
  World: { lineTrace: (a, b) => { if (a.x === b.x && a.y === b.y) { const z = ground(a.x, a.y); return z === null || z > a.z || z < b.z ? null : { location: { x: a.x, y: a.y, z } }; } return wall && wall(a, b) ? { location: b } : null; } },
  LevelObjects: { near: () => g.objs, seats: () => g.seats }, objs: [], seats: [],
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../client/main.js"), "utf8"), g);
const fire = (n, d) => (on.get(n) || []).forEach((f) => f(typeof d === "object" ? JSON.stringify(d) : d)), srv = (n, d = {}) => fire(`pksnap:${n}`, d);
const step = (ms) => { for (const end = now + ms; now < end;) { now += 16; for (const [t, f] of later.splice(0)) if (t <= now) f(); else later.push([t, f]); ticks.forEach((f) => f()); } };
const page = () => [...views].filter(([, v]) => /snap\.html/.test(v.u)).map(([i, v]) => ({ i, ...v }))[0], say = (e, d) => web.get(`${page().i}|s:${e}`)(d === undefined ? null : JSON.stringify(d)), sent = (n) => server.filter((x) => x[0] === n).map((x) => x[1]), found = () => { srv("scan", { tok: "t", tables: [], chairs: [] }); return sent("scan").at(-1); };
let n = 0; const ok = (name, f) => { try { f(); n++; } catch (e) { console.error("ไม่ผ่าน:", name); throw e; } };
web.get("1|ov:ready")(JSON.stringify({ aspect: 16 / 9 }));
ok("พื้นราบ: วง 6 ที่ หันหากองกลาง", () => { const f = found(); assert.deepEqual([f.kind, f.seats.length, f.tok], ["floor", 6, "t"]); for (const [x, y, , yaw] of f.seats) { const a = yaw * Math.PI / 180; assert(Math.hypot(x + Math.cos(a) * 105 - f.x, y + Math.sin(a) * 105 - f.y) < 1); } });
ok("ทางลาด เหว และกำแพง: ไม่วาง หรือตัดที่นั่งที่ติด", () => { ground = (x) => x * 0.6; assert.equal(found().no, "steep"); ground = () => null; assert.equal(found().no, "none"); ground = () => 0; wall = (a, b) => b.y > 60 || b.x > 60; assert(found().no || found().seats.length < 6); wall = () => true; assert.equal(found().no, "steep"); wall = null; });
ok("มีโต๊ะกับเก้าอี้ 2 ตัว: วางบนโต๊ะ · เก้าอี้ตัวเดียวหรือโคมไฟ: ลงพื้น", () => {
  g.objs = [{ mesh: "SM_Lamp_Table", bounds: { center: { x: 60, y: 0, z: 40 }, extent: { x: 50, y: 50, z: 40 } } }]; const seat = (x, y) => ({ position: { x, y, z: 0 }, yaw: 0 }); g.seats = [seat(60, 90), seat(60, -90)]; assert.equal(found().kind, "floor");
  g.objs[0].mesh = "SM_Round_Table"; ground = (x, y) => (Math.hypot(x - 60, y) < 50 ? 80 : 0); const f = found(); assert.deepEqual([f.kind, f.z, f.seats.length], ["table", 80, 2]); g.seats.pop(); assert.equal(found().kind, "floor");
  g.objs = []; g.seats = []; srv("scan", { tok: "t", tables: [{ x: 60, y: 0, z: 0 }], chairs: [{ x: 60, y: 90, z: 0 }, { x: 60, y: -90, z: 0 }] }); assert.equal(sent("scan").at(-1).kind, "table"); assert.equal(sent("scan").at(-1).seats[0][3], -90); ground = () => 0;
});
ok("Alt: กดค้างเห็นเพชร ปล่อยแล้วขอร่วมวง · ไกลไปหรือเมนูอื่นเปิดไม่ทำงาน", () => {
  srv("list", { near: 250, list: [{ id: "c1", x: 100, y: 0, z: 0 }] }); step(400); assert.equal(swallow.alt, true); const press = () => { now += 600; held.alt = true; keys["alt|down"](); step(50); held.alt = false; keys["alt|up"](); return sent("look").length; };
  assert.equal(press(), 1); g.LocalPlayer.pos = { x: -400, y: 0, z: 95 }; step(300); assert.equal(press(), 1); g.LocalPlayer.pos = { x: 0, y: 0, z: 95 }; fire("portkey:uiOpen", true); step(300); assert.equal(press(), 1); fire("portkey:uiOpen", false); step(300); assert.equal(press(), 2);
});
ok("หน้าต่างรอพร้อมก่อนส่ง ปิดแล้วยกเลิกและคืนปุ่ม", () => { srv("setup", { seats: 6 }); assert.equal(page().got.length, 0); say("ready"); assert.equal(page().got[0][0], "s:setup"); say("close"); assert(!page()); assert.equal(sent("cancel").length, 1); assert.deepEqual(local.filter((x) => x[0] === "portkey:uiOpen").map((x) => x[1]), [true, false]); });
const SEAT = { id: "c1", x: 5, y: 0, z: 0, yaw: 0, pose: "/P.P", exit: { x: -40, y: 0, z: 0, yaw: 0 } };
ok("เดินไปนั่ง: นั่งไม่ได้ลองซ้ำ · โดนดึงออกนั่งใหม่", () => { srv("go"); canSit = false; srv("sit", SEAT); step(1000); assert.equal(sent("sat").length, 0); canSit = true; step(500); assert.deepEqual(sent("sat"), [{ ok: true }]); assert.equal(g.clip, "/P.P"); step(1000); anchor = null; step(1500); assert(anchor); });
ok("ระหว่างเล่น: ปิดหน้าต่างเองไม่ได้ ไพ่มาตอบทันที ปุ่มส่งถึงเซิร์ฟ", () => { srv("state", { phase: "play" }); say("ready"); say("close"); assert(page()); srv("card", { n: 3 }); assert.deepEqual(sent("ack"), [{ n: 3 }]); assert.equal(page().got.at(-1)[0], "s:card"); say("slap", { n: 3, ms: 400 }); say("flip", {}); assert.deepEqual([sent("slap"), sent("flip").length], [[{ n: 3, ms: 400 }], 1]); });
ok("จบวง: ปิดหน้าต่างและลุก · ปิด resource คืนปุ่ม Alt", () => { srv("end"); assert(!page()); assert.equal(anchor, null); assert.equal(g.exit.x, -40); step(300); srv("check"); assert.equal(sent("check").length, 1); fire("resourceStop", "Portkey_Snap"); assert.equal(swallow.alt, false); assert.equal(views.size, 0); });
console.log(`client: ผ่าน ${n} ข้อ`);
