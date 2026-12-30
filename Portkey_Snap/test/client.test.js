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
  World: { lineTrace: (a, b, o) => { if (o && o.objectTypes) return g.sea ? { objectType: "shallowWater", location: a } : null; if (a.x === b.x && a.y === b.y) { const z = ground(a.x, a.y); return z === null || z > a.z || z < b.z ? null : { location: { x: a.x, y: a.y, z } }; } return wall && wall(a, b) ? { location: b } : null; } },
  LevelObjects: { near: () => g.objs, seats: () => g.seats }, objs: [], seats: [],
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../client/main.js"), "utf8"), g);
const fire = (n, d) => (on.get(n) || []).forEach((f) => f(typeof d === "object" ? JSON.stringify(d) : d)), srv = (n, d = {}) => fire(`pksnap:${n}`, d);
const step = (ms) => { for (const end = now + ms; now < end;) { now += 16; for (const [t, f] of later.splice(0)) if (t <= now) f(); else later.push([t, f]); ticks.forEach((f) => f()); } };
const page = () => [...views].filter(([, v]) => /snap\.html/.test(v.u)).map(([i, v]) => ({ i, ...v }))[0], say = (e, d) => web.get(`${page().i}|s:${e}`)(d === undefined ? null : JSON.stringify(d)), sent = (n) => server.filter((x) => x[0] === n).map((x) => x[1]), found = () => { srv("scan", { tok: "t", tables: [], chairs: [] }); return sent("scan").at(-1); };
let n = 0; const ok = (name, f) => { try { f(); n++; } catch (e) { console.error("ไม่ผ่าน:", name); throw e; } };
web.get("1|ov:ready")(JSON.stringify({ aspect: 16 / 9 }));
ok("พื้นราบ: ที่ 1 คือจุดที่ยืน กองอยู่ข้างหน้า วง 6 ที่ หันหากองกลาง · ยืนข้างโต๊ะก็ไม่หาโต๊ะ", () => {
  g.objs = [{ mesh: "SM_Round_Table", bounds: { center: { x: 60, y: 90, z: 40 }, extent: { x: 50, y: 50, z: 40 } } }]; g.LevelObjects.near = g.LevelObjects.seats = () => { throw new Error("ไม่ควรหาโต๊ะหรือเก้าอี้"); };
  const f = found(); assert.deepEqual([f.x, f.y, f.z, f.seats.length, f.tok], [105, 0, 0, 6, "t"]); assert.deepEqual(f.seats[0], [0, 0, 0, 0]); for (const [x, y, , yaw] of f.seats) { const a = yaw * Math.PI / 180; assert(Math.hypot(x + Math.cos(a) * 105 - f.x, y + Math.sin(a) * 105 - f.y) < 1); }
});
ok("ทางลาด เหว และกำแพง: บอกเหตุผล หรือตัดที่นั่งที่ติด", () => { ground = (x) => x * 0.6; assert.equal(found().no, "steep"); ground = () => null; assert.equal(found().no, "none"); ground = (x) => (x > 50 ? null : 0); assert.equal(found().no, "steep"); ground = () => 0; wall = (a, b) => b.y > 60; const k = found().seats.length; assert(k >= 2 && k < 6); wall = () => true; assert.equal(found().no, "wall"); wall = null; g.sea = true; assert.equal(found().no, "water"); g.sea = false; });
ok("Alt: กดค้างเห็นเพชร ปล่อยแล้วขอร่วมวง · ไกลไปหรือเมนูอื่นเปิดไม่ทำงาน", () => {
  srv("list", { near: 250, list: [{ id: "c1", x: 100, y: 0, z: 0 }] }); step(400); assert.equal(swallow.alt, true); const press = () => { now += 600; held.alt = true; keys["alt|down"](); step(50); held.alt = false; keys["alt|up"](); return sent("look").length; };
  assert.equal(press(), 1); g.LocalPlayer.pos = { x: -400, y: 0, z: 95 }; step(300); assert.equal(press(), 1); g.LocalPlayer.pos = { x: 0, y: 0, z: 95 }; fire("portkey:uiOpen", true); step(300); assert.equal(press(), 1); fire("portkey:uiOpen", false); step(300); assert.equal(press(), 2);
});
ok("หน้าต่างรอพร้อมก่อนส่ง ปิดแล้วยกเลิกและคืนปุ่ม", () => { srv("setup", { seats: 6 }); assert.equal(page().got.length, 0); say("ready"); assert.equal(page().got[0][0], "s:setup"); say("close"); assert(!page()); assert.equal(sent("cancel").length, 1); assert.deepEqual(local.filter((x) => x[0] === "portkey:uiOpen").map((x) => x[1]), [true, false]); });
const SEAT = { id: "c1", x: 5, y: 0, z: 0, yaw: 0, pose: "/P.P", exit: { x: -40, y: 0, z: 0, yaw: 0 } };
ok("เดินไปนั่ง: นั่งไม่ได้ลองซ้ำ · โดนดึงออกนั่งใหม่", () => { srv("go"); canSit = false; srv("sit", SEAT); step(1000); assert.equal(sent("sat").length, 0); canSit = true; step(500); assert.deepEqual(sent("sat"), [{ ok: true }]); assert.equal(g.clip, "/P.P"); step(1000); anchor = null; step(1500); assert(anchor); });
ok("เท้าใกล้ของตรงกลาง = ถอยออกเองจนพ้น ทุกส่วนสูง · พ้นแล้วไม่ขยับ · อ่านเท้าไม่ได้หรือหลังติดกำแพงก็นั่งต่อได้", () => {
  const box = { x: 0, y: 0, hu: 13, hv: 13, gap: 8 }, G0 = { id: "z", z: 0, pose: "/P.P", exit: { x: -108, y: 0, z: 0 }, guard: box }; let names = ["foot_l", "foot_r", "ball_l", "ball_r"], reach = 70, wallBack = false;
  const old = wall; ground = () => 0; wall = () => wallBack;
  g.LocalPlayer.getBonePosition = (n) => { const i = names.indexOf(n); if (i < 0 || i > 3 || !anchor) return null; const a = anchor.yaw * Math.PI / 180, f = reach - (i < 2 ? 14 : 0), s = i % 2 ? 9 : -9; return { x: anchor.x + Math.cos(a) * f - Math.sin(a) * s, y: anchor.y + Math.sin(a) * f + Math.cos(a) * s, z: 5 }; };
  const sit = (x, yaw) => { srv("end"); srv("sit", { ...G0, x, y: 0, yaw }); step(4500); assert(anchor); return Math.round(-anchor.x); }, tip = () => -anchor.x - (reach + 9);
  for (const k of [0.9, 1, 1.1]) { reach = 70 * k; assert.equal(sit(-108, 45), 108, `สูง ${k}`); const moved = sit(-75, 0); assert(tip() >= box.hu + 8 - 0.01, `สูง ${k} ปลายเท้าห่าง ${tip()}`); assert(moved > 75 && moved <= 125); }
  reach = 70; names = ["LeftFoot", "RightFoot"]; assert(sit(-75, 0) > 75); names = []; assert.equal(sit(-75, 0), 75); names = ["foot_l", "foot_r", "ball_l", "ball_r"]; wallBack = true; assert.equal(sit(-75, 0), 75); wallBack = false;
  srv("end"); step(4000); assert.equal(anchor, null); server.length = 0; wall = old;
});
srv("go"); srv("sit", SEAT); step(500);
ok("ระหว่างเล่น: ปิดหน้าต่างเองไม่ได้ ไพ่มาตอบทันที ปุ่มส่งถึงเซิร์ฟ", () => { srv("state", { phase: "play" }); say("ready"); say("close"); assert(page()); srv("card", { n: 3 }); assert.deepEqual(sent("ack"), [{ n: 3 }]); assert.equal(page().got.at(-1)[0], "s:card"); say("slap", { n: 3, ms: 400 }); say("flip", {}); assert.deepEqual([sent("slap"), sent("flip").length], [[{ n: 3, ms: 400 }], 1]); });
ok("จบวง: ปิดหน้าต่างและลุก · ปิด resource คืนปุ่ม Alt", () => { srv("end"); assert(!page()); assert.equal(anchor, null); assert.equal(g.exit.x, -40); step(300); srv("check"); assert.equal(sent("check").length, 1); fire("resourceStop", "Portkey_Snap"); assert.equal(swallow.alt, false); assert.equal(views.size, 0); });
console.log(`client: ผ่าน ${n} ข้อ`);
