// เทสจำลองเครื่องผู้เล่น: node test/client.test.js (ไม่ต้องเข้าเกม) · กล้องจำลองฉายภาพสามมิติจริง
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const on = new Map(), web = new Map(), views = new Map(), server = [], local = [], ticks = [], keys = {}, held = {}, swallow = {}; const shapes = new Map(), calls = []; let steal = false, vid = 0, now = 1e6, later = [], cam = null, anchor = null, canSit = true;
const FREE = { position: { x: -300, y: 0, z: 250 }, rotation: { pitch: -30, yaw: 0 }, fov: 90 }, ASPECT = 16 / 9;
const view = () => { const c = cam || FREE, p = c.rotation.pitch * Math.PI / 180, y = c.rotation.yaw * Math.PI / 180; return { o: c.position, f: [Math.cos(p) * Math.cos(y), Math.cos(p) * Math.sin(y), Math.sin(p)], r: [-Math.sin(y), Math.cos(y), 0], u: [-Math.sin(p) * Math.cos(y), -Math.sin(p) * Math.sin(y), Math.cos(p)], k: Math.tan((c.fov / 2) * Math.PI / 180) }; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const g = {
  console: { warn: (...a) => { throw new Error(a.join(" ")); }, error: (...a) => { throw new Error(a.join(" ")); } }, Date: { now: () => now }, setInterval: (f) => ticks.push(f), setTimeout: (f, ms) => later.push([now + ms, f]),
  Events: { on: (n, f) => { if (!on.has(n)) on.set(n, []); on.get(n).push(f); }, emit: (n, d) => local.push([n, d]), emitServer: (n, d) => server.push([n.replace("pkchess:", ""), JSON.parse(JSON.stringify(d))]), listenerCount: () => 0 },
  Web: { createView: (u, o) => { views.set(++vid, { u, o, got: [] }); return vid; }, destroyView: (i) => views.delete(i), focusView() {}, emit: (i, e, d) => views.get(i).got.push([e, JSON.parse(JSON.stringify(d))]), on: (i, e, f) => web.set(`${i}|${e}`, f) },
  LocalPlayer: { pos: { x: -150, y: 0, z: 95 }, getPosition() { return this.pos; }, getRotation: () => ({ yaw: 0 }), anchor: (o) => { if (!canSit) return false; anchor = o; return true; }, getAnchor: () => anchor, releaseAnchor: (e) => { anchor = null; g.exit = e; return true; }, playClip: (p) => { g.clip = p; }, stopEmote() {} },
  Key: { bind: (k, d, f) => { keys[`${k}|${d}`] = f; return true; }, isDown: (k) => !!held[k] }, Game: { notify: (t) => { g.note = t; }, setKeySwallowed: (k, v) => { swallow[k] = v; } },
  Camera: { get active() { return !!cam; }, clearLookAt() {}, activate: (p) => { calls.push(["on", now]); if (steal) return true; cam = { ...p, fov: p.lens.fov }; return true; }, setPose: (p) => { if (!cam) return false; cam = { ...p, fov: cam.fov }; return true; }, restore: () => { calls.push(["off", now]); cam = null; },
    worldToScreen: (p) => { const v = view(), d = [p.x - v.o.x, p.y - v.o.y, p.z - v.o.z], z = dot(d, v.f); return z < 5 ? null : { x: 0.5 + dot(d, v.r) / z / v.k / 2, y: 0.5 - (dot(d, v.u) / z / v.k) * ASPECT / 2 }; },
    screenToRay: (x, y) => { const v = view(), a = (x - 0.5) * 2 * v.k, b = (-(y - 0.5) * 2 * v.k) / ASPECT, d = v.f.map((q, i) => q + v.r[i] * a + v.u[i] * b), n = Math.hypot(...d); return { origin: v.o, dir: { x: d[0] / n, y: d[1] / n, z: d[2] / n } }; } },
  Shapes: { create: (k, v) => { if (g.noShapes) throw new Error("no"); if (v.type === "polygon") assert(v.points.length === 4 && Number.isFinite(v.minZ)); else assert(Math.hypot(v.from.x - v.to.x, v.from.y - v.to.y) >= 1); assert(v.color || v.fill); shapes.set(k, JSON.parse(JSON.stringify(v))); }, destroy: (k) => shapes.delete(k) },
  World: { lineTrace: (a, b, o) => (g.trace ? g.trace(a, b, o) : { location: { x: 0, y: 0, z: 76 } }) }, LevelObjects: { near: () => g.objs, seats: () => g.seats }, objs: [], seats: [],
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../client/main.js"), "utf8"), g);
const fire = (n, d) => (on.get(n) || []).forEach((f) => f(typeof d === "object" ? JSON.stringify(d) : d));
const srv = (n, d = {}) => fire(`pkchess:${n}`, d);
const step = (ms) => { for (const end = now + ms; now < end;) { now += 16; for (const [t, f] of later.splice(0)) if (t <= now) f(); else later.push([t, f]); ticks.forEach((f) => f()); } };
const page = () => [...views].filter(([, v]) => /chess\.html/.test(v.u)).map(([i, v]) => ({ i, ...v }))[0];
const say = (e, d) => web.get(`${page().i}|c:${e}`)(d === undefined ? null : JSON.stringify(d));
const lastOv = () => views.get(1).got.at(-1)[1], sent = (n) => server.filter((x) => x[0] === n), marks = (k) => [...shapes].filter(([n2]) => n2.startsWith(`m:${k}:`)).map(([, v]) => v), mid = (v) => [0, 1].map((i) => v.points.reduce((t, q) => t + [q.x, q.y][i], 0) / 4), flatOf = () => page().got.filter((x) => x[0] === "c:marks").at(-1)[1];
let n = 0; const ok = (name, f) => { try { f(); n++; } catch (e) { console.error("ไม่ผ่าน:", name); throw e; } };
web.get("1|ov:ready")(JSON.stringify({ aspect: ASPECT }));
const T = { id: "t1", x: 0, y: 0, z: 78 };
ok("ชุดพกพา: ที่ 1 คือจุดที่ยืน กระดานอยู่กลาง อีกฝั่งหันเข้าหา · กำแพง ทางลาด บันได เหว น้ำ บอกเหตุผล", () => {
  const pos = g.LocalPlayer.pos; g.LocalPlayer.pos = { x: 10, y: 20, z: 95 }; let gz = () => 0, wall = null, sea = false;
  g.trace = (a, b, o) => { if (o && o.objectTypes) return sea ? { objectType: "deepWater", location: a } : null; if (a.x === b.x && a.y === b.y) { const z = gz(a.x, a.y); return z === null || z > a.z || z < b.z ? null : { location: { x: a.x, y: a.y, z } }; } return wall && wall(a, b) ? { location: b } : null; };
  const kit = () => { srv("kit", { tok: "k", far: 90 }); return server.at(-1)[1]; }; let f = kit(); assert.deepEqual([f.tok, f.x, f.y, f.z], ["k", 100, 20, 0]); assert.deepEqual(f.seats, [[10, 20, 0, 0], [190, 20, 0, 180]]);
  gz = (x) => x * 0.05; assert(!kit().no); gz = (x) => x * 0.4; assert.equal(kit().no, "steep"); gz = (x) => (x > 100 ? 12 : 0); assert.equal(kit().no, "steep"); gz = (x) => (x > 150 ? null : 0); assert.equal(kit().no, "steep"); gz = () => null; assert.equal(kit().no, "none"); gz = () => 0;
  wall = (a, b) => b.x > 200; assert.equal(kit().no, "wall"); wall = (a) => a.z < 30; assert.equal(kit().no, "wall"); wall = null; sea = true; assert.equal(kit().no, "water"); g.trace = null; g.LocalPlayer.pos = pos; server.length = 0;
});
ok("ไม่กด Alt ไม่มีอะไรบนจอ · กดค้างเพชรขึ้น ปล่อยแล้วเลือกโต๊ะ", () => {
  srv("tables", { near: 250, list: [T] }); step(400); assert.deepEqual(lastOv().pts || [], []); assert.equal(swallow.alt, true);
  held.alt = true; keys["alt|down"](); step(50); assert.equal(lastOv().on, "t1"); held.alt = false; keys["alt|up"](); assert.deepEqual(sent("look"), [["look", { id: "t1" }]]); assert.equal(lastOv().pts.length, 0);
});
ok("ไกลไป มองทางอื่น สลับจอ หรือเมนูอื่นเปิด = ไม่เลือก", () => {
  const press = (ms = 50) => { now += 600; held.alt = true; keys["alt|down"](); step(ms); held.alt = false; keys["alt|up"](); return sent("look").length; };
  g.LocalPlayer.pos = { x: -400, y: 0, z: 95 }; step(300); assert.equal(press(), 1); g.LocalPlayer.pos = { x: -150, y: 0, z: 95 }; cam = { ...FREE, rotation: { pitch: 0, yaw: 120 } }; step(300); assert.equal(press(), 1); cam = null;
  fire("portkey:uiOpen", true); step(300); assert.equal(press(), 1); fire("portkey:uiOpen", false); step(300);
  held.alt = true; keys["alt|down"](); held.alt = false; step(400); keys["alt|up"](); assert.equal(sent("look").length, 1); assert.equal(press(), 2);
});
ok("หน้าต่างตั้งเกม: รอพร้อมก่อนส่งข้อมูล ปิดแล้วคืนปุ่ม", () => { srv("setup", { id: "t1", mins: [3] }); assert.equal(page().got.length, 0); say("ready"); assert.equal(page().got[0][0], "c:setup"); say("open", { id: "t1", bet: 5, mins: 3 }); assert.deepEqual(sent("open")[0][1], { id: "t1", bet: 5, mins: 3 }); say("close"); assert(!page()); assert.deepEqual(local.filter((x) => x[0] === "portkey:uiOpen").map((x) => x[1]), [true, false]); });
const SEAT = { id: "t1", x: -90, y: 0, z: 0, yaw: 0, pose: "/P.P", exit: { x: -90, y: 70, z: 0, yaw: 0 } };
ok("เดินไปนั่ง: ปล่อยท่าเดิม นั่งไม่ได้ลองซ้ำ แล้วบอกเซิร์ฟ · รอคู่แข่งกด E ลุกได้", () => {
  anchor = {}; srv("go"); assert.equal(anchor, null); canSit = false; srv("sit", SEAT); step(1000); assert.equal(sent("sat").length, 0); canSit = true; step(500); assert.deepEqual(sent("sat"), [["sat", { ok: true }]]); assert.equal(g.clip, "/P.P");
  srv("wait", { bet: 0, mins: 3 }); assert(lastOv().wait); step(1000); keys["e|down"](); assert.equal(sent("leave").length, 1); srv("end"); assert.equal(anchor, null); assert.deepEqual(g.exit.y, 70); assert.equal(lastOv().wait, null);
  canSit = false; srv("sit", SEAT); step(4500); assert.equal(sent("sat").at(-1)[1].ok, false); canSit = true;
});
ok("เท้าใกล้ของตรงกลาง = ถอยออกเองจนพ้น ทุกส่วนสูง · พ้นแล้วไม่ขยับ · อ่านเท้าไม่ได้หรือหลังติดกำแพงก็นั่งต่อได้", () => {
  const box = { x: 0, y: 0, hu: 31, hv: 31, gap: 8 }, G0 = { id: "z", z: 0, pose: "/P.P", exit: { x: -108, y: 0, z: 0 }, guard: box }; let names = ["foot_l", "foot_r", "ball_l", "ball_r"], reach = 70, wallBack = false;
  const old = g.trace; g.trace = (a, b, o) => (o ? null : a.x === b.x && a.y === b.y ? { location: { x: a.x, y: a.y, z: 0 } } : wallBack ? { location: b } : null);
  g.LocalPlayer.getBonePosition = (n) => { const i = names.indexOf(n); if (i < 0 || i > 3 || !anchor) return null; const a = anchor.yaw * Math.PI / 180, f = reach - (i < 2 ? 14 : 0), s = i % 2 ? 9 : -9; return { x: anchor.x + Math.cos(a) * f - Math.sin(a) * s, y: anchor.y + Math.sin(a) * f + Math.cos(a) * s, z: 5 }; };
  const sit = (x, yaw) => { srv("end"); srv("sit", { ...G0, x, y: 0, yaw }); step(4500); assert(anchor); return Math.round(-anchor.x); }, tip = () => -anchor.x - (reach + 9);
  for (const k of [0.9, 1, 1.1]) { reach = 70 * k; assert.equal(sit(-108, 45), 108, `สูง ${k}`); const moved = sit(-80, 0); assert(tip() >= box.hu + 8 - 0.01, `สูง ${k} ปลายเท้าห่าง ${tip()}`); assert(moved > 80 && moved <= 125); }
  reach = 70; names = ["LeftFoot", "RightFoot"]; assert(sit(-80, 0) > 80); names = []; assert.equal(sit(-80, 0), 80); names = ["foot_l", "foot_r", "ball_l", "ball_r"]; wallBack = true; assert.equal(sit(-80, 0), 80); wallBack = false;
  srv("end"); step(4000); assert.equal(anchor, null); server.length = 0; g.trace = old;
});
const START = "RNBQKBNRPPPPPPPP" + ".".repeat(32) + "pppppppprnbqkbnr", sq = (x) => "abcdefgh".indexOf(x[0]) + (Number(x[1]) - 1) * 8;
const ST = { id: "t1", gid: "g1", phase: "play", side: "w", geo: { x: 0, y: 0, z: 78, yaw: 30, cell: 6.5, deep: 6.2, dist: 2.4, pitch: 66 }, board: START, turn: "w", ply: 0, last: null, check: -1, legal: [[sq("e2"), sq("e4"), 0], [sq("e2"), sq("e3"), 0], [sq("g1"), sq("f3"), 0]] };
const G = ST.geo, world = (s, geo = G) => { const a = geo.yaw * Math.PI / 180, r = ((s >> 3) - 3.5) * geo.deep, f = ((s & 7) - 3.5) * geo.cell; return [Math.cos(a) * r - Math.sin(a) * f, Math.sin(a) * r + Math.cos(a) * f]; }, same = (v, s) => { const m = mid(v), w = world(s); assert(Math.hypot(m[0] - w[0], m[1] - w[1]) < 0.01, String(s)); }, spot = (s, h = 0, geo = G) => { const a = geo.yaw * Math.PI / 180, r = ((s >> 3) - 3.5) * geo.deep, f = ((s & 7) - 3.5) * geo.cell; return g.Camera.worldToScreen({ x: Math.cos(a) * r - Math.sin(a) * f, y: Math.sin(a) * r + Math.cos(a) * f, z: geo.z + h }); };
ok("เริ่มเกม: กล้องมองจากฝั่งเรา หมากเราอยู่ล่างจอ a1 ซ้ายล่าง · ดำกลับด้าน · กระดานไม่ล้นจอ", () => {
  srv("sit", SEAT); srv("state", ST); say("ready"); const fit = () => [0, 7, 56, 63].map((s) => spot(s)); let [a1, h1, a8, h8] = fit(); assert(a1.y > a8.y && a1.x < h1.x); for (const p of [a1, h1, a8, h8]) assert(p.x > 0.15 && p.x < 0.85 && p.y > 0.04 && p.y < 0.96, JSON.stringify(p));
  srv("state", { ...ST, side: "b", gid: "g2" }); [a1, h1, a8, h8] = fit(); assert(a1.y < a8.y && a1.x > h1.x); srv("state", { ...ST, gid: "g3" });
});
ok("คลิกทุกช่องได้ช่องที่ถูก (พื้นช่องและตัวหมาก)", () => {
  for (const s of ["e2", "g1"]) for (const h of [0, 3]) { const p = spot(sq(s), h); say("click", p); assert.equal(marks("sel").length, 1); same(marks("sel")[0], sq(s)); assert(marks("sel")[0].minZ > G.z && marks("sel")[0].minZ < G.z + 0.5); say("click", p); assert.equal(marks("sel").length, 0); }
  for (let s = 16; s < 48; s++) { srv("state", { ...ST, gid: `q${s}`, legal: [[sq("e2"), s, 0]] }); say("click", spot(sq("e2"), 2)); assert.equal(marks("go").length + marks("take").length, 1); server.length = 0; say("click", spot(s)); assert.deepEqual(sent("move")[0][1], { from: sq("e2"), to: s, promo: null }, String(s)); }
});
ok("คลิกยอดตัวหมากสูงที่บังช่องหลัง ได้ตัวนั้น · คลิกนอกกระดานหรือตาอีกฝั่งไม่มีผล", () => {
  srv("state", { ...ST, gid: "k", board: START.replace("P", "."), legal: [[sq("e1"), sq("e2"), 0]] }); say("click", spot(sq("e1"), 9)); same(marks("sel")[0], sq("e1"));
  server.length = 0; say("click", { x: 0.01, y: 0.5 }); srv("state", { ...ST, gid: "z", legal: [] }); say("click", spot(sq("e2"))); assert.equal(marks("sel").length, 0); assert.equal(server.length, 0);
});
ok("เบี้ยถึงแถวสุดท้าย: ถามก่อนว่าเป็นตัวไหน ยกเลิกได้ · ช่องกินเป็นสีแดง", () => {
  const board = ".".repeat(48) + "P......." + ".r......"; srv("state", { ...ST, gid: "p", board, legal: [[48, 56, 1], [48, 57, 1]] }); say("click", spot(48)); assert.equal(marks("take").length, 1); assert.equal(marks("go").length, 1); server.length = 0; say("click", spot(57)); assert.equal(server.length, 0); assert.equal(page().got.filter((x) => x[0] === "c:promo").length, 1);
  say("clear"); say("click", spot(48)); say("click", spot(56)); say("promo", { p: "n" }); assert.deepEqual(sent("move")[0][1], { from: 48, to: 56, promo: "n" });
});
ok("คนดู: กดเดินไม่ได้ สลับฝั่งดูได้", () => { srv("state", { ...ST, gid: "s", side: null, legal: [] }); const y = spot(0).y; say("click", spot(sq("e2"))); assert.equal(marks("sel").length, 0); say("flip"); assert(spot(0).y < y); });
ok("ระบบอื่นดึงกล้องไป = เอากลับมา · หลุดจากเก้าอี้ = นั่งใหม่ · จบแล้วคืนทุกอย่าง", () => { step(2000); cam = null; step(400); assert(cam); anchor = null; step(1500); assert(anchor); srv("end"); assert.equal(shapes.size, 0); assert.equal(cam, null); assert.equal(anchor, null); assert(!page()); assert.equal(local.at(-1)[1], false); });
ok("จัดโต๊ะ: บอกทิศกล้องเฉพาะตอนจัด และเฉพาะตอนหัน", () => {
  const was = cam; cam = { ...FREE, rotation: { pitch: -60, yaw: 120 } }; step(300); assert.equal(sent("cam").length, 0); srv("edit", { on: true }); step(500); assert.deepEqual(sent("cam"), [["cam", { yaw: 120 }]]);
  cam = { ...FREE, rotation: { pitch: 40, yaw: -179 } }; step(300); assert.equal(sent("cam").at(-1)[1].yaw, -179); srv("edit", { on: false }); cam = { ...FREE, rotation: { pitch: 0, yaw: 5 } }; step(300); assert.equal(sent("cam").length, 2); cam = was;
});
ok("แอดมินดูตารางเทียบกระดาน: 18 เส้นกับช่อง a1 ในฉาก ปิดแล้วหาย", () => { srv("peek", { on: true, geo: G }); step(200); assert.equal(shapes.size, 19); same(shapes.get("g:a1"), 0); srv("peek", { on: true, geo: { ...G, cell: 7 } }); step(200); assert.equal(shapes.size, 19); srv("peek", { on: false }); assert.equal(cam, null); step(300); assert.equal(shapes.size, 0); });
ok("กล้องโดนดึงไม่เลิก: ดึงซ้ำไม่หยุด เว้นจังหวะระหว่างปิดกับเปิด เกิน 3 วิใช้กระดานบนจอ แล้วกลับมาเอง", () => {
  steal = true; calls.length = 0; srv("sit", SEAT); srv("state", { ...ST, gid: "cam" }); say("ready"); step(2500); assert(!flatOf().flat); step(1500); assert.equal(flatOf().flat, true);
  say("click", spot(sq("e2"))); assert.equal(marks("sel").length, 0); say("pick", { sq: sq("e2") }); assert.deepEqual(flatOf().list.map((m) => m.k).sort(), ["go", "go", "sel"]); say("pick", { sq: 99 }); server.length = 0; say("pick", { sq: sq("e4") }); assert.deepEqual(sent("move")[0][1], { from: sq("e2"), to: sq("e4"), promo: null });
  step(60000); const n2 = calls.length; step(20000); assert(calls.length > n2, "ต้องไม่เลิกดึง"); for (let i = 1; i < calls.length; i++) if (calls[i - 1][0] === "off") { assert.equal(calls[i][0], "on"); assert(calls[i][1] - calls[i - 1][1] >= 200); }
  steal = false; step(8000); assert(cam); assert.equal(flatOf().flat, false); srv("check"); const c = sent("check").at(-1)[1].cam; assert(c.on && c.flat && c.shapes && c.pulls > 5);
  for (let i = 0; i < 3; i++) { cam = null; step(1200); assert(cam, "โดนดึงครั้งเดียวต้องกลับมาใน 1.2 วิ"); step(1500); } assert.equal(flatOf().flat, false); srv("end"); assert.equal(cam, null); step(3000); assert.equal(cam, null);
});
ok("เกมวาดสีในฉากไม่ได้ = ใช้กระดานบนจอแทน", () => { g.noShapes = true; g.console.warn = () => {}; srv("state", { ...ST, gid: "ns" }); say("ready"); say("pick", { sq: sq("e2") }); assert.equal(flatOf().flat, true); assert(flatOf().list.length); g.noShapes = false; step(300); assert.equal(flatOf().flat, false); assert.equal(marks("sel").length, 1); srv("end"); });
const box = (mesh, x, y, lo, hi, e) => ({ key: `L:${mesh}`, mesh: `/G/${mesh}.${mesh}`, class: "StaticMeshActor", actor: "A", position: { x: 9999, y: 0, z: 0 }, bounds: { center: { x, y, z: (lo + hi) / 2 }, extent: { x: e, y: e, z: (hi - lo) / 2 } } });
ok("หาโต๊ะ: เจอกระดานเดิม ส่งชิ้นที่ต้องซ่อน ไม่ซ่อนโต๊ะ", () => {
  g.objs = [box("SM_Table", 0, 0, 0, 75, 50), box("SM_Sanc_TableTopGameWizardingChessBoard_01A", 2, 0, 75, 78, 30), box("SM_Sanc_WizardingChessKingWHITE_01A", 10, 5, 78, 88, 2), box("SM_ChessTable_Big", 0, 0, 0, 78, 60)]; g.seats = [{ position: { x: -90, y: 0, z: 0 }, yaw: 0 }, { bed: true, position: { x: 1, y: 1, z: 0 }, yaw: 0 }];
  srv("scan", { tok: "k", props: [] }); const d = sent("scan").at(-1)[1]; assert.deepEqual([d.tok, d.found.x, d.found.z, d.found.side, d.found.high], ["k", 2, 75, 60, 3]); assert.deepEqual(d.found.native, ["L:SM_Sanc_TableTopGameWizardingChessBoard_01A", "L:SM_Sanc_WizardingChessKingWHITE_01A"]); assert.equal(d.seats.length, 1);
});
ok("หาโต๊ะ: โต๊ะเปล่า โต๊ะยาว โต๊ะพร็อพ ไม่มีโต๊ะ", () => {
  const f = (o, p = []) => { g.objs = o; srv("scan", { tok: "k", props: p }); return sent("scan").at(-1)[1].found; };
  g.LocalPlayer.pos = { x: -110, y: 0, z: 95 }; assert.deepEqual([f([box("SM_Table", 0, 0, 0, 75, 50)]).x, f([box("SM_Table", 0, 0, 0, 75, 50)]).z], [0, 76]); const l = box("SM_Table", 0, 300, 0, 75, 50); l.bounds.extent.y = 400; assert.equal(f([l]).y, 0);
  assert.equal(f([], [{ x: -20, y: 5, z: 0 }]).x, -20); g.World.lineTrace = () => null; assert.equal(f([]), null);
});
ok("/chesscheck ตอบสถานะเครื่อง · ปิด resource เก็บครบ", () => { srv("check"); const d = sent("check").at(-1)[1]; assert.deepEqual([d.tables, d.view, d.alt], [1, true, true]); fire("resourceStop", "Portkey_Chess"); assert.equal(views.size, 0); assert.equal(swallow.alt, false); });
ok("ไฟล์ที่ประกาศใช้มีครบ", () => { const root = path.join(__dirname, ".."), p = require("../package.json"); for (const f of [...p.mafiahub.serverScripts, ...p.mafiahub.clientScripts, "server/rules.js"]) assert(fs.existsSync(path.join(root, f))); for (const h of ["chess", "overlay"]) for (const m of fs.readFileSync(path.join(root, `ui/${h}.html`), "utf8").matchAll(/(?:src|href)="([^":]+)"/g)) assert(fs.existsSync(path.join(root, "ui", m[1])), m[1]); assert.match(fs.readFileSync(path.join(root, "server/main.js"), "utf8"), new RegExp(`VERSION = "${p.version}"`)); });
process.stdout.write(`client.test: ${n} ผ่านทั้งหมด\n`);
