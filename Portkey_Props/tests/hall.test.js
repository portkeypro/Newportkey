// จำลองเซิร์ฟ: 🎉 อีเวนต์ในห้องโถงใหญ่ + ขอบเขตห้อง (v1.12.0) · รัน: node --test tests/hall.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const SRC = path.join(__dirname, "..");
const FRI_1955 = Date.UTC(2027, 0, 1, 12, 55);   // ศุกร์ 1 ม.ค. 2027 เวลา 19:55 น. (ไทย)
const plain = (x) => JSON.parse(JSON.stringify(x));

function world(o = {}) {
  const root = o.root || fs.mkdtempSync(path.join(os.tmpdir(), "pkhall-")), res = path.join(root, "resources", "Portkey_Props"), data = path.join(root, "data", "Portkey_Props");
  if (!o.root) {
    fs.mkdirSync(res, { recursive: true }); fs.mkdirSync(data, { recursive: true });
    fs.copyFileSync(path.join(SRC, "package.json"), path.join(res, "package.json")); fs.cpSync(path.join(SRC, "server"), path.join(res, "server"), { recursive: true });
    fs.writeFileSync(path.join(data, "settings.json"), JSON.stringify({ meal: { seatHide: !!o.seatHide } }));
    fs.writeFileSync(path.join(data, "seats.json"), JSON.stringify({ list: [{ id: "t1", x: 0, y: 0, z: 0, yaw: 0, group: "table", pose: "table_eat", areaId: "Overland" }] }));
  }
  const w = { root, data, now: o.now || FRI_1955, players: [], full: new Set(), notes: [], ribbons: [], held: [], back: [], ev: {}, cl: {}, pages: {}, timers: [], bagOn: true, hud: true, emote: true, banner: o.banner || "game" };
  // ฉากของเกม: hidden อยู่ข้ามการ restart resource (o.hid = ของที่ซ่อนค้างจากรอบก่อน)
  w.hid = o.hid || new Set(); w.nof = o.nof || new Set(); w.refuse = new Set();
  w.level = { hide: (k) => (w.refuse.has(k) ? false : (w.hid.add(k), true)), show: (k) => w.hid.delete(k), isHidden: (k) => w.hid.has(k), disableInteraction: (k) => (w.nof.add(k), true), enableInteraction: (k) => w.nof.delete(k), isInteractionDisabled: (k) => w.nof.has(k) };
  w.min = o.min || 720; w.meal = o.meal || "game"; w.npc = true; w.quiet = new Map();   // ใครไม่เห็น NPC อยู่
  const cat = { pie: "พาย", candy: "ลูกอม", wand: "ไม้" };
  const bag = { accountKey: (p) => "a:" + p.char, categories: () => [{ id: "food", label: "อาหาร" }], items: () => Object.keys(cat).map((id) => ({ id, label: cat[id], icon: "x", category: "food" })), item: (id) => (cat[id] ? { id } : null), itemLabel: (id) => cat[id],
    give: (p, id) => { if (w.full.has(id)) return { ok: false }; p.bag.push(id); return { ok: true }; } };
  const host = { registerPerms: (r, l) => { w.perms = l; }, registerPage: (x) => { w.pages[x.id] = x; }, unregisterPage() {}, refreshPage() {}, can: (p, k) => p.can === true || (p.can || []).includes(k.split(".")[1]), log() {}, notify: (p, t, ok) => w.notes.push([p.id, t, ok]), menuKey: () => "home", hold: (p) => w.held.push(p.id), release: (p, page) => w.back.push(page), gameMinutes: () => w.min };
  const api = { "sixski-admin": () => host, Portkey_NPC: () => (w.npc ? { quiet: (p, on) => { if (on) w.quiet.set(p.id, w.now); else w.quiet.delete(p.id); } } : {}), Portkey_Bag: () => (w.bagOn ? bag : null), Portkey_Emote: () => (w.emote ? { playing: (p) => p.play || null } : null), "sixski-hud": () => (w.hud ? { note: (p, d) => { w.ribbons.push([p.id, d.ev, d.d.text]); return true; } } : null) };
  class D extends Date { static now() { return w.now; } }
  const World = { get greatHallBanners() { return w.banner; }, setGreatHallBanners(v) { w.banner = v; }, get meal() { return w.meal; }, setMeal(v) { w.meal = v; } };
  w.mute = o.mute || []; w.Audio = { get mutedEvents() { return [...w.mute]; }, setMutedEvents(l) { w.mute = [...l]; return l; } };
  const ctx = { Audio: w.Audio, require, process, Buffer, URL, Date: D, World, console: { log() {}, warn: (...a) => w.notes.push(["warn", a.join(" ")]), error() {} }, __dirname: path.join(res, "server"),
    setTimeout: () => 0, clearTimeout() {}, setInterval: (f, ms) => { w.timers.push([f, ms]); return 0; }, clearInterval() {},
    Events: { on: (n, f) => (w.ev[n] ||= []).push(f), onClient: (n, f) => { w.cl[n] = f; }, emit() {} },
    Exports: { get: (r) => (api[r] ? api[r]() : null), register: (n, a) => { w.api = a; } },
    ...(o.noLevel ? {} : { LevelObjects: w.level }), PlayerManager: { getAll: () => w.players }, WorldObject: { create: () => ({ destroy() {} }) } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(res, "server", "main.js"), "utf8"), ctx);
  w.ev.resourceStart.forEach((f) => f("Portkey_Props"));
  w.join = (id, char, x = 0, y = 0) => { const p = { id, char, nickname: "p" + id, accountId: "a" + id, x, y, z: 95, area: "Overland", bag: [], sent: [], chat: [], trips: [], fly: true, location: () => (p.gone ? null : { x: p.x, y: p.y, z: p.z, yaw: 45, areaId: p.area }), fastTravel(n) { p.trips.push(n); if (p.fly) { p.x = n === "FT_HW_GreatHall" ? 100 : 9e5; p.y = 0; } return 1; }, teleport(x, y, z, o2) { p.trips.push(["tp", x, y, o2.yaw]); if (p.land !== false) { p.x = x; p.y = y; } return 1; }, emit(e, d) { p.sent.push([e, JSON.parse(d)]); }, sendChat: (t) => p.chat.push(t), equipProp() {}, clearProp() {} }; w.players.push(p); return p; };
  { const j = w.join; w.join = (...a) => { const p = j(...a); p.unseen = new Map(); p.god = false; p.setVisibleFor = (v, on) => { if (on === null) p.unseen.delete(v.id); else p.unseen.set(v.id, on); }; p.isInvulnerable = () => p.god; p.setInvulnerable = (x) => { p.god = x; }; return p; }; }
  w.leave = (p) => { w.ev.playerDisconnect.forEach((f) => f(p)); w.players = w.players.filter((x) => x !== p); };
  w.run = (sec) => { for (let i = 0; i < sec; i += 5) { w.now += 5000; w.timers.filter((t) => t[1] === 5000 || t[1] === 1000).forEach((t) => t[0]()); } };
  w.act = (p, t, d) => w.pages.hall.act(p, t, d || {});
  w.st = (opts) => w.pages.hall.state(w.admin, opts || {}).hall;
  w.said = (p, re) => w.notes.filter((n) => n[0] === p.id && re.test(n[1])).length;
  w.stop = () => w.ev.resourceStop.forEach((f) => f("Portkey_Props"));
  w.mk = (id, set) => { assert.equal(w.act(w.admin, "hallNew", { id, name: "งาน" + id }), null); if (set) assert.equal(w.act(w.admin, "hallSet", { id, ...set }), null); return id; };
  w.pin = (p, x, y, z = 95) => { Object.assign(p, { x, y, z }); w.cl["pkprops:zoneop"](p, { op: "pin" }); };
  w.zone = () => { const A = w.admin; w.act(A, "hallZone"); for (const [x, y] of [[-1000, -1000], [1000, -1000], [1000, 1000], [-1000, 1000]]) w.pin(A, x, y); w.cl["pkprops:zoneop"](A, { op: "save" }); A.x = 9e4; };
  w.admin = w.join(99, "boss", 9e4); w.admin.can = true;
  w.run(5);
  return w;
}

test("นั่งโต๊ะอาหารครบเวลา: ได้ทุกชิ้น ครั้งเดียว · ลุกแล้วเวลาหยุด · คนที่ไม่นั่งไม่ได้", () => {
  const w = world(), p = w.join(1, "harry"), q = w.join(2, "ron"); w.mk("evaaaa", { min: 5, long: 20 });
  for (const item of ["pie", "candy"]) w.act(w.admin, "hallItem", { id: "evaaaa", item, on: true });
  assert.match(w.act(w.admin, "hallStart", { id: "evaaaa" }), /เริ่ม/);
  assert.equal(w.ribbons.length, 3); assert.deepEqual(w.ribbons[0].slice(1), ["announce", "งานevaaaa เริ่มแล้ว นั่งโต๊ะอาหารครบ 5 นาที รับรางวัล"]);
  w.cl["pkprops:sit"](p, { id: "t1" }); w.run(200); w.cl["pkprops:stand"](p); w.run(200); assert.deepEqual(p.bag, []);
  w.cl["pkprops:sit"](p, { id: "t1" }); w.run(90); assert.deepEqual(p.bag, []); w.run(20); assert.deepEqual(p.bag, ["pie", "candy"]); w.run(300);
  assert.deepEqual([p.bag.length, q.bag.length, w.said(p, /ได้รับ พาย, ลูกอม/), w.said(p, /นั่งโต๊ะอาหารครบ/)], [2, 0, 1, 1]);
  assert.deepEqual(plain(w.st().run), { id: "evaaaa", left: 7, joined: 1, done: 1 });
  w.run(500); assert.equal(w.st().run, null); assert.equal(w.said(p, /จบแล้ว ขอบคุณ/), 1); assert.equal(w.said(q, /จบแล้ว/), 0);
  assert.ok(!w.notes.some((n) => n[0] === "warn"));
});
test("จัดใหม่อีกรอบ = ได้อีก · จัดซ้อนไม่ได้ · แก้เงื่อนไขระหว่างจัดไม่ได้ · จบก่อนเวลาได้", () => {
  const w = world(), A = w.admin, p = w.join(1, "h"); w.mk("evaaaa", { min: 1 }); w.mk("evbbbb"); w.act(A, "hallItem", { id: "evaaaa", item: "pie", on: true });
  w.cl["pkprops:sit"](p, { id: "t1" });
  for (let i = 1; i < 3; i++) {
    w.act(A, "hallStart", { id: "evaaaa" }); assert.match(w.act(A, "hallStart", { id: "evbbbb" }).error, /จบงาน งานevaaaa ก่อน/); assert.match(w.act(A, "hallSet", { id: "evaaaa", min: 9 }).error, /กำลังจัด/);
    assert.equal(w.act(A, "hallSet", { id: "evaaaa", icon: "🎃" }), null);
    w.run(70); assert.equal(p.bag.length, i); assert.match(w.act(A, "hallEnd"), /จบงาน/); assert.equal(w.st().run, null);
  }
  assert.ok(w.act(A, "hallEnd").error); w.act(A, "hallStart", { id: "evaaaa" }); w.act(A, "hallDel", { id: "evaaaa" }); assert.deepEqual([w.st().run, w.st().list.length], [null, 1]);
});
test("ผูกกับตัวละคร: ออกแล้วเข้าใหม่ / restart กลางงาน นับต่อ ไม่ได้ซ้ำ · ปิดนานเกินงาน = จบ คืนธง", () => {
  const w = world({ banner: "Slytherin" }), p = w.join(1, "h"); w.mk("evaaaa", { min: 3, long: 20, banner: "Gryffindor" }); w.act(w.admin, "hallItem", { id: "evaaaa", item: "pie", on: true });
  w.cl["pkprops:sit"](p, { id: "t1" }); w.act(w.admin, "hallStart", { id: "evaaaa" }); assert.equal(w.banner, "Gryffindor"); w.run(100); w.leave(p);
  const q = w.join(5, "h"); w.cl["pkprops:sit"](q, { id: "t1" }); w.run(60); w.stop(); assert.equal(w.banner, "Slytherin", "ปิด resource คืนธง");
  const w2 = world({ root: w.root, now: w.now + 10000, banner: "Slytherin" }), r = w2.join(3, "h"); assert.equal(w2.banner, "Gryffindor"); w2.cl["pkprops:sit"](r, { id: "t1" }); w2.run(40);
  assert.deepEqual([p.bag.length, q.bag.length, r.bag.length], [0, 0, 1]); w2.stop();
  const w3 = world({ root: w.root, now: w2.now + 5000, banner: "Slytherin" }), s = w3.join(4, "h"); w3.cl["pkprops:sit"](s, { id: "t1" }); w3.run(200); assert.equal(s.bag.length, 0); w3.stop();
  const w4 = world({ root: w.root, now: w3.now + 3600e3 }); assert.deepEqual([w4.st().run, w4.banner], [null, "game"]);
});
test("ธงบ้าน: จบงานคืนของเดิม · ระบบอื่นเปลี่ยนระหว่างงาน ไม่ไปทับ · ไม่ตั้ง = ไม่แตะ", () => {
  const w = world(), A = w.admin; w.mk("evaaaa", { banner: "none" }); w.mk("evbbbb");
  w.act(A, "hallStart", { id: "evaaaa" }); assert.equal(w.banner, "none"); w.act(A, "hallEnd"); assert.equal(w.banner, "game");
  w.act(A, "hallStart", { id: "evaaaa" }); w.banner = "Ravenclaw"; w.act(A, "hallEnd"); assert.equal(w.banner, "Ravenclaw");
  w.act(A, "hallStart", { id: "evbbbb" }); assert.equal(w.banner, "Ravenclaw"); w.act(A, "hallEnd"); assert.equal(w.banner, "Ravenclaw");
});
test("ตามเวลา: ศุกร์ 20:00 เวลาไทย เริ่มครั้งเดียว · วันอื่นไม่เริ่ม · เซิร์ฟเปิดช้าเกิน 5 นาทีไม่เริ่ม · ต่อคิวถ้ามีงานอื่น", () => {
  const w = world(), A = w.admin; w.mk("evaaaa", { long: 2, when: { on: true, days: [5], time: "20:00" } });
  w.run(290); assert.equal(w.st().run, null); w.run(10); assert.equal(w.st().run.id, "evaaaa"); w.run(125); assert.equal(w.st().run, null); w.run(600); assert.equal(w.st().run, null, "ไม่เริ่มซ้ำ");
  w.now += 24 * 3600e3 - 900e3; w.run(1200); assert.equal(w.st().run, null, "วันเสาร์");
  w.now = FRI_1955 + 7 * 24 * 3600e3 + 11 * 60000; w.run(60); assert.equal(w.st().run, null, "ช้าเกิน");
  w.now = FRI_1955 + 14 * 24 * 3600e3; w.mk("evbbbb", { long: 7 }); w.act(A, "hallStart", { id: "evbbbb" }); w.run(400); assert.equal(w.st().run.id, "evbbbb"); w.run(30); assert.equal(w.st().run.id, "evaaaa");
  assert.equal(w.act(A, "hallSet", { id: "evaaaa", when: { days: [0, 1, 2, 3, 4, 5, 6], time: "99:99" } }), null); const e = w.st().list[0]; assert.deepEqual(plain(e.when), { on: true, days: [], time: "20:00" });
});
test("ปักขอบเขตห้อง: เมนูซ่อน ปักทีละมุม ลบได้ บันทึก · ไขว้ / น้อยกว่า 3 / ใกล้กัน / คนละแผนที่ ไม่ได้ · เมนูกลับมาหน้าห้องโถง", () => {
  const w = world(), A = w.admin, op = (o) => w.cl["pkprops:zoneop"](A, JSON.stringify({ op: o })), pts = () => A.sent.filter((x) => x[0] === "pkprops:zone").at(-1)[1];
  assert.equal(w.st().zone, null); w.act(A, "hallZone"); assert.deepEqual([w.held, pts()], [[99], { on: true, pts: [] }]);
  w.pin(A, 0, 0); w.pin(A, 10, 0); assert.equal(pts().pts.length, 1); w.pin(A, 1000, 1000); op("save"); assert.equal(w.st().zone, null);
  A.area = "Dungeon"; w.pin(A, 1000, 0); assert.equal(pts().pts.length, 2); A.area = "Overland";
  w.pin(A, 1000, 0); w.pin(A, 0, 1000); op("save"); assert.ok(w.said(A, /ไขว้กัน/)); op("undo"); op("undo"); op("undo"); assert.equal(pts().pts.length, 1);
  w.pin(A, 1000, 0); w.pin(A, 1000, 1000); w.pin(A, 0, 1000); op("save"); assert.deepEqual([w.st().zone.n, w.back, pts()], [4, ["hall"], { on: false }]);
  const p = w.join(1, "h", 500, 500); assert.equal(w.api.inHall(p), true); p.x = 1500; assert.equal(w.api.inHall(p), false); p.x = 500; p.z = 5000; assert.equal(w.api.inHall(p), false); p.z = 95; p.area = "X"; assert.equal(w.api.inHall(p), false);
  w.act(A, "hallZone"); w.pin(A, 5, 5); op("cancel"); assert.equal(w.st().zone.n, 4); op("pin"); assert.equal(pts().on, false);
  w.act(A, "hallZone"); w.stop(); assert.equal(pts().on, false);
});
test("อยู่ในห้อง / เต้นในห้อง: นับเฉพาะในขอบเขต · เต้นต้องเป็นหมวดเต้น · ยังไม่ปัก / ไม่มีเมนูท่าทาง เริ่มไม่ได้พร้อมบอกเหตุผล", () => {
  const w = world(), A = w.admin, a = w.join(1, "a"), b = w.join(2, "b", 5000), c = w.join(3, "c"); w.mk("evroom", { need: "room", min: 1 }); w.mk("evdance", { need: "dance", min: 1 });
  for (const id of ["evroom", "evdance"]) w.act(A, "hallItem", { id, item: "pie", on: true });
  assert.match(w.act(A, "hallStart", { id: "evroom" }).error, /ปักขอบเขตห้อง/); w.zone(); assert.match(w.act(A, "hallStart", { id: "evroom" }), /เริ่ม/); w.run(70); assert.deepEqual([a.bag.length, b.bag.length], [1, 0]); w.act(A, "hallEnd");
  w.emote = false; assert.match(w.act(A, "hallStart", { id: "evdance" }).error, /Portkey_Emote/); w.emote = true; a.play = { cat: "dance" }; c.play = { cat: "sit" }; b.play = { cat: "dance" };
  w.act(A, "hallStart", { id: "evdance" }); w.run(70); assert.deepEqual([a.bag.length, b.bag.length, c.bag.length], [2, 0, 1]);
});
test("กระเป๋าเต็มบางชิ้น: ชิ้นที่ได้แล้วไม่ให้ซ้ำ ที่เหลือได้เมื่อว่าง เตือนไม่ถี่ · ไม่มี sixski-hud ใช้แจ้งเตือนธรรมดา", () => {
  const w = world(), p = w.join(1, "h"); w.hud = false; w.mk("evaaaa", { min: 1 }); for (const item of ["pie", "candy"]) w.act(w.admin, "hallItem", { id: "evaaaa", item, on: true });
  w.cl["pkprops:sit"](p, { id: "t1" }); w.act(w.admin, "hallStart", { id: "evaaaa" }); assert.equal(w.said(p, /เริ่มแล้ว/), 1); w.full.add("candy"); w.run(180); assert.deepEqual(p.bag, ["pie"]); assert.ok(w.said(p, /กระเป๋าใส่ไม่ได้/) <= 3);
  w.full.clear(); w.run(5); assert.deepEqual(p.bag, ["pie", "candy"]); w.run(60); assert.equal(p.bag.length, 2);
});
test("สิทธิ์: ไม่มีสิทธิ์ทำอะไรไม่ได้ · มีแค่สิทธิ์อีเวนต์ = เห็นหน้าห้องโถง ไม่เห็นหน้าพร็อพ · ค่าเพี้ยนถูกปัดกลับ", () => {
  const w = world(), u = w.join(5, "u"), H = w.pages.hall, P = w.pages.props; for (const a of ["hallNew", "hallSet", "hallItem", "hallDel", "hallStart", "hallEnd", "hallZone"]) assert.match(w.act(u, a, {}).error, /ไม่มีสิทธิ์/);
  assert.deepEqual([H.show(u), H.state(u, {})], [false, null]); u.can = ["propsEvents"]; assert.deepEqual([H.show(u), P.show(u)], [true, false]); const s = H.state(u, {}); assert.ok(s.hall && !s.meal && !s.seats && !s.level && !s.near.length);
  assert.equal(P.state(w.admin, {}).hall, null); assert.equal(w.act(w.admin, "constructor", {}), null);
  assert.ok(w.act(u, "hallNew", { id: "../x", name: "a" }).error); assert.ok(w.act(u, "hallNew", { id: "evaaaa", name: " " }).error); w.mk("evaaaa"); assert.ok(w.act(u, "hallNew", { id: "evaaaa", name: "x" }).error);
  w.act(u, "hallSet", { id: "evaaaa", min: 1e9, long: "x", need: "fly", banner: "Muggle", name: "ก".repeat(99) }); const e = w.st().list[0]; assert.deepEqual([e.min, e.long, e.need, e.banner, e.name.length], [240, 20, "table", "", 40]);
  assert.ok(w.act(u, "hallItem", { id: "evaaaa", item: "nope", on: true }).error); assert.equal(w.st().all, null); assert.equal(w.st({ hallAll: true }).all.length, 3);
});
test("/hallcheck", () => {
  const w = world(), p = w.join(1, "h"); w.zone(); w.mk("evaaaa"); w.act(w.admin, "hallStart", { id: "evaaaa" }); w.cl["pkprops:sit"](p, { id: "t1" }); w.run(65); w.ev.chatCommand.forEach((f) => f(p, "/hallcheck", "hallcheck"));
  const t = p.chat.join("\n"); assert.match(t, /4 มุม · คุณอยู่ในห้อง/); assert.match(t, /นับเวลาอยู่ · ร่วมแล้ว 1 นาที/);
});

// ---------------- ฝั่งผู้เล่น: ปักมุม ----------------
test("เครื่องผู้เล่น: วาดเส้น ผูกปุ่มเฉพาะตอนปัก · ปิดแล้วเส้นและปุ่มหายหมด", () => {
  const on = {}, keys = {}, sent = [], shapes = new Map(), swallowed = new Set(), web = {}, ui = []; let views = 0, tick = null, me = { x: 500, y: 500, z: 95 };
  const ctx = { console: { log() {}, warn: (...a) => assert.fail(a.join(" ")), error: (...a) => assert.fail(a.join(" ")) }, setInterval: (f) => { tick = f; return 1; }, clearInterval: () => { tick = null; },
    Events: { on: (n, f) => { on[n] = f; }, emit() {}, emitServer: (n, d) => sent.push([n, d.op]) }, Key: { bind: (k, w, f) => { keys[k] = f; }, unbind: (k) => { delete keys[k]; } }, Game: { setKeySwallowed: (k, v) => (v ? swallowed.add(k) : swallowed.delete(k)) },
    Shapes: { create: (k, x) => { assert.ok(Math.hypot(x.from.x - x.to.x, x.from.y - x.to.y, x.from.z - x.to.z) >= 1); shapes.set(k, x); }, update: (k, x) => Object.assign(shapes.get(k), x), destroy: (k) => shapes.delete(k) },
    LocalPlayer: { getPosition: () => me }, Web: { createView: () => ++views, destroyView: () => { views--; }, on: (v, n, f) => { web[n] = f; }, emit: (v, n, d) => ui.push(plain(d)) } };
  vm.runInNewContext(fs.readFileSync(path.join(SRC, "client", "hall.js"), "utf8"), ctx);
  assert.deepEqual([Object.keys(keys).length, views], [0, 0]); const zone = (d) => on["pkprops:zone"](JSON.stringify(d));
  zone({ on: true, pts: [] }); web["hall:ready"](); on["portkey:dark"]("true"); assert.deepEqual([shapes.size, views, swallowed.size, ui.at(-1)], [0, 1, 4, { n: 0, dark: true }]);
  keys.f(); keys.enter(); keys.escape(); keys.backspace(); assert.deepEqual(sent.map((x) => x[1]), ["pin", "save", "cancel", "undo"]);
  zone({ on: true, pts: [{ x: 500, y: 500, z: 95 }] }); assert.equal(shapes.size, 1); me = { x: 900, y: 500, z: 95 }; tick(); assert.equal(shapes.size, 2); zone({ on: true, pts: [{ x: 500, y: 500, z: 95 }, { x: 1500, y: 500, z: 95 }] }); assert.equal(shapes.size, 5); assert.equal(views, 1);
  zone({ on: false }); assert.deepEqual([shapes.size, views, swallowed.size, Object.keys(keys).length, tick], [0, 0, 0, 0, null]);
});

// ---------------- v1.15.0 🪑 เก็บโต๊ะ / คืนโต๊ะ ----------------
const L = "SUB_GreatHall:";
const ITEMS = [
  [L + "T1", "SM_HW_GH_Table", "main", 0, 100, 40, 300, 50, 0], [L + "B.b#0", "SM_HW_GH_BenchFrame", "main", 0, 0, 20, 0, 0, 0], [L + "B.b#1", "SM_HW_GH_BenchFrame", "main", 0, 200, 20, 0, 0, 0],
  [L + "P1", "SM_Plate", "top", 0, 100, 90, 10, 10, 0], [L + "ST", "BP_GH_TableStation", "main", 50, 100, 40, 10, 10, 1],
  [L + "F1", "SM_HW_GH_Chair_Faculty", "staff", 0, 800, 40, 40, 40, 0],
];
const find = (w, items = ITEMS) => {
  const A = w.admin; Object.assign(A, { x: 0, y: 0, z: 95 }); assert.equal(w.act(A, "tableScan"), null);
  const q = A.sent.filter((x) => x[0] === "pkprops:tscan").at(-1)[1];
  items.forEach((it, i) => w.cl["pkprops:tscan"](A, JSON.stringify({ tok: q.tok, items: [it], last: i === items.length - 1 }))); return q;
};
const keys = (w) => [...w.hid].map((k) => k.replace(L, "")).sort();
const seatIds = (w, p) => { w.cl["pkprops:hello"](p, {}); return p.sent.filter((x) => x[0] === "pkprops:seats").at(-1)[1].list.map((s) => s.id).sort(); };
const ready = (o) => { const w = world(o); w.zone(); find(w); return w; };

test("เก็บโต๊ะ: ต้องปักห้อง อยู่ในห้อง ค้นหาก่อน · เก็บเฉพาะที่ติ๊ก โต๊ะอาจารย์ไม่เก็บ · คืนครบ ปุ่ม F กลับมา", () => {
  const w = world(), A = w.admin;
  assert.match(w.act(A, "tableScan").error, /ปักขอบเขต/); assert.match(w.act(A, "tableOut").error, /ยังไม่ได้ค้นหา/);
  w.zone(); assert.match(w.act(A, "tableScan").error, /ไปยืนในห้อง/);
  const q = find(w); assert.deepEqual([q.x0, q.x1, q.y0, q.y1], [-1000, 1000, -1000, 1000]);
  const t = w.st().tables; assert.deepEqual([t.found, t.n, t.out, t.scanning, t.groups.map((g) => g.id)], [6, 5, false, false, ["main", "top", "staff"]]);
  assert.equal(w.act(A, "tableOut"), "เก็บโต๊ะแล้ว"); assert.deepEqual(keys(w), ["B.b#0", "B.b#1", "P1", "ST", "T1"]); assert.deepEqual([...w.nof], [L + "ST"]);
  assert.ok(w.act(A, "tableOut").error); assert.match(w.act(A, "tableScan").error, /คืนโต๊ะก่อน/);
  w.act(A, "tablePick", { group: "staff", on: true }); assert.ok(w.hid.has(L + "F1")); w.act(A, "tablePick", { id: "top:SM_Plate", on: false }); assert.ok(!w.hid.has(L + "P1"));
  w.act(A, "tablePick", { group: "staff", on: false }); assert.match(w.act(A, "tablePick", { group: "main", on: false }).error, /อย่างน้อย 1/); assert.ok(w.hid.has(L + "T1"));
  assert.equal(w.act(A, "tableBack"), "คืนโต๊ะแล้ว"); assert.deepEqual([w.hid.size, w.nof.size], [0, 0]); assert.ok(!w.notes.some((n) => n[0] === "warn"));
});
test("เก็บโต๊ะ: ค้นหาใหม่จำที่ติ๊กไว้ · ของนอกห้อง / ห้องข้างล่าง / key แปลก / token ผิด / ไม่มีสิทธิ์ ไม่รับ · ไม่เจอโต๊ะ ของเดิมอยู่ครบ", () => {
  const w = ready(), A = w.admin; w.act(A, "tablePick", { group: "top", on: false });
  find(w, [...ITEMS.slice(0, 4), [L + "out", "SM_Table", "main", 5000, 0, 40, 0, 0, 0], [L + "kitchen", "SM_HW_K_Table_GreatHall", "main", 0, 0, -600, 0, 0, 0], ["bad key", "SM_Table", "main", 0, 0, 40, 0, 0, 0], [L + "g", "SM_Table", "zzz", 0, 0, 40, 0, 0, 0]]);
  assert.deepEqual([w.st().tables.found, w.st().tables.n], [4, 3]);
  w.cl["pkprops:tscan"](A, { tok: "t1", items: ITEMS, last: true }); assert.equal(w.st().tables.found, 4);
  find(w, [ITEMS[3]]); assert.ok(w.said(A, /ไม่เจอโต๊ะ/)); assert.equal(w.st().tables.found, 4);
  const p = w.join(1, "h"); for (const a of ["tableScan", "tableOut", "tableBack", "tablePick"]) assert.match(w.act(p, a, {}).error, /สิทธิ์/);
});
test("เก็บโต๊ะ: คนนั่งอยู่ลุก · จุดนั่งของม้านั่งที่เก็บปิด โต๊ะอาจารย์ยังนั่งได้ · คืนแล้วนั่งได้อีก", () => {
  const root = world().root; fs.writeFileSync(path.join(root, "data", "Portkey_Props", "seats.json"), JSON.stringify({ list: [["t1", 0, 30], ["staff", 0, 790], ["far", 900, -900]].map(([id, x, y]) => ({ id, x, y, z: 0, yaw: 0, group: "table", pose: "table_eat", areaId: "Overland" })) }));
  const w = ready({ root }), p = w.join(1, "h"); assert.deepEqual(seatIds(w, p), ["far", "staff", "t1"]);
  w.cl["pkprops:sit"](p, { id: "t1" }); assert.ok(p.sent.some((x) => x[0] === "pkprops:sitok")); w.act(w.admin, "tableOut");
  assert.equal(p.sent.filter((x) => x[0] === "pkprops:sitend").length, 1); assert.deepEqual(seatIds(w, p), ["far", "staff"]);
  const n = p.sent.filter((x) => x[0] === "pkprops:sitok").length; w.cl["pkprops:sit"](p, { id: "t1" }); assert.equal(p.sent.filter((x) => x[0] === "pkprops:sitok").length, n);
  w.ev.chatCommand.forEach((f) => f(p, "/hallcheck", "hallcheck")); assert.ok(p.chat.some((t) => /โต๊ะ: เก็บอยู่ · เลือกไว้ 5 จาก 6 ชิ้น · ซ่อนอยู่ 5 ชิ้น · จุดนั่งที่ปิด 1 ที่/.test(t)), p.chat.join("\n"));
  w.act(w.admin, "tableBack"); assert.deepEqual(seatIds(w, p), ["far", "staff", "t1"]); w.cl["pkprops:sit"](p, { id: "t1" }); assert.equal(p.sent.filter((x) => x[0] === "pkprops:sitok").length, n + 1);
});
test("เก็บโต๊ะระหว่างงาน: เริ่มเก็บ จบคืน · งานนั่งโต๊ะเปิดสวิตช์ไม่ได้และเก็บระหว่างงานไม่ได้ · เก็บเองไว้ก่อน จบงานยังเก็บต่อ · คืนกลางงานได้", () => {
  const w = ready(), A = w.admin; w.mk("evroom", { need: "room", tables: true, long: 2 }); w.mk("evtable", { need: "table", tables: true });
  assert.deepEqual(plain(w.st().list.map((e) => e.tables)), [true, false]);
  w.act(A, "hallStart", { id: "evroom" }); assert.equal(w.hid.size, 5); assert.deepEqual([w.st().tables.out, w.st().tables.event], [true, "งานevroom"]); w.run(130); assert.deepEqual([w.st().run, w.hid.size], [null, 0]);
  w.act(A, "hallStart", { id: "evtable" }); assert.match(w.act(A, "tableOut").error, /ผู้เล่นต้องใช้โต๊ะ/); w.act(A, "hallEnd");
  w.act(A, "tableOut"); assert.match(w.act(A, "hallStart", { id: "evtable" }).error, /โต๊ะถูกเก็บอยู่/);
  w.act(A, "hallStart", { id: "evroom" }); w.act(A, "hallEnd"); assert.equal(w.hid.size, 5); w.act(A, "tableBack"); assert.equal(w.hid.size, 0);
  w.act(A, "hallStart", { id: "evroom" }); w.act(A, "tableBack"); assert.deepEqual([w.hid.size, w.st().tables.out, w.st().run.id], [0, false, "evroom"]); w.act(A, "hallEnd"); assert.equal(w.hid.size, 0);
  w.act(A, "hallSet", { id: "evroom", need: "table" }); assert.equal(w.st().list[0].tables, false);
});
test("เก็บโต๊ะ: ข้าม restart · งานจบตอนปิดอยู่ = เปิดมาคืนให้ · เซิร์ฟเปิดใหม่ (ของกลับมาหมด) เก็บต่อ", () => {
  const w = ready(); w.act(w.admin, "tableOut"); w.stop();
  const w2 = world({ root: w.root, now: w.now, hid: w.hid, nof: w.nof }); assert.deepEqual([w2.hid.size, w2.st().tables.out], [5, true]); w2.stop();
  const w3 = world({ root: w.root, now: w.now }); assert.equal(w3.hid.size, 5); w3.act(w3.admin, "tableBack"); assert.equal(w3.hid.size, 0);
  w3.mk("evroom", { need: "room", tables: true, long: 2 }); w3.act(w3.admin, "hallStart", { id: "evroom" }); assert.equal(w3.hid.size, 5); w3.stop();
  const w4 = world({ root: w.root, now: w3.now + 3600e3, hid: w3.hid, nof: w3.nof }); assert.deepEqual([w4.st().run, w4.hid.size, w4.nof.size], [null, 0, 0]);
});
test("เก็บโต๊ะ: ของที่ซ่อนในหน้า 🪄 ไม่คืนให้ · คืนจากหน้า 🪄 ตอนเก็บอยู่ โต๊ะไม่โผล่ · เกมไม่ยอมซ่อน / ไม่มีคำสั่งซ่อน บอกเหตุผล", () => {
  const root = ready().root, f = path.join(root, "data", "Portkey_Props", "level-edits.json"), x = { name: "", mesh: "", x: 1, y: 1, z: 1 };
  fs.writeFileSync(path.join(root, "data", "Portkey_Props", "hall-tables.json"), JSON.stringify({ kinds: [{ id: "main:SM_Table", label: "SM_Table", group: "main", on: true }], items: [[L + "T1", 0, 0, 0, 0, 0, 0, 0], [L + "T2", 0, 0, 0, 0, 0, 0, 0]] }));
  fs.writeFileSync(f, JSON.stringify({ hidden: { [L + "T1"]: x, [L + "other"]: x }, noF: {} }));
  const w = world({ root }), A = w.admin; w.act(A, "tableOut"); assert.deepEqual(keys(w), ["T1", "T2", "other"]); w.act(A, "tableBack"); assert.deepEqual(keys(w), ["T1", "other"]);
  w.act(A, "tableOut"); w.pages.props.act(A, "levelShowAll", {}); assert.deepEqual(keys(w), ["T1", "T2"]); w.act(A, "tableBack"); assert.deepEqual(keys(w), []);
  w.refuse.add(L + "T1"); assert.match(w.act(A, "tableOut"), /ซ่อนไม่ได้ 1 ชิ้น/); w.act(A, "tableBack"); w.refuse.add(L + "T2"); assert.match(w.act(A, "tableOut").error, /เกมไม่ยอมซ่อน/); assert.equal(w.st().tables.out, false);
  const o = world({ noLevel: true }); assert.equal(o.st().tables.api, false); assert.match(o.act(o.admin, "tableOut").error, /รุ่นนี้/);
});

// ---------------- v1.16.0 ห้องระหว่างงาน: ซ่อน NPC + ล้างอาหาร ----------------
const who = (w) => [...w.quiet.keys()].sort((a, b) => a - b);
test("ซ่อน NPC ในห้องโถง: เฉพาะคนในห้องและหน้าประตู 40 ม. · ไม่สลับไปมาหน้าประตู · ออกไปเห็นอีก · จบงานเห็นทุกคน", () => {
  const w = world(), A = w.admin, a = w.join(1, "a"), b = w.join(2, "b", 4800), c = w.join(3, "c", 9000), d = w.join(4, "d"); d.area = "Dungeon";
  w.mk("evaaaa", { npc: "hall", sweep: false }); assert.match(w.act(A, "hallStart", { id: "evaaaa" }).error, /ปักขอบเขตห้อง/); w.zone();
  w.run(10); assert.deepEqual(who(w), []); w.act(A, "hallStart", { id: "evaaaa" }); assert.deepEqual(who(w), [1, 2], "ซ่อนทันทีที่เริ่ม");
  b.x = 5800; w.run(5); assert.deepEqual(who(w), [1, 2]); b.x = 6100; w.run(5); assert.deepEqual(who(w), [1]); b.x = 5800; w.run(5); assert.deepEqual(who(w), [1]); c.x = 0; w.run(5); assert.deepEqual(who(w), [1, 3]);
  assert.equal(w.quiet.get(1), w.now, "ต่ออายุเรื่อยๆ"); assert.match(w.act(A, "hallSet", { id: "evaaaa", npc: "map" }).error, /กำลังจัด/);
  w.ev.chatCommand.forEach((f) => f(a, "/hallcheck", "hallcheck")); assert.ok(a.chat.some((t) => /NPC ของเกม: ซ่อนในห้องโถงอยู่ · คุณไม่เห็น NPC/.test(t)));
  w.act(A, "hallEnd"); assert.deepEqual(who(w), []);
});
test("ซ่อน NPC ทั้งแมป: ทุกคน · ปิด resource เลิกซ่อน เปิดกลางงานซ่อนต่อ · ไม่ตั้ง = ไม่แตะ · ไม่มี Portkey_NPC รุ่นใหม่ งานยังจัดได้", () => {
  const w = world(), A = w.admin; w.join(1, "a", 5e4); w.mk("evaaaa", { npc: "map" }); w.mk("evbbbb", { npc: "zzz" }); assert.deepEqual(plain(w.st().list.map((e) => e.npc)), ["map", ""]);
  w.act(A, "hallStart", { id: "evaaaa" }); assert.deepEqual(who(w), [1, 99]); w.stop(); assert.deepEqual(who(w), []);
  const w2 = world({ root: w.root, now: w.now }); w2.run(5); assert.deepEqual(who(w2), [99]); w2.act(w2.admin, "hallEnd"); w2.act(w2.admin, "hallStart", { id: "evbbbb" }); w2.run(5); assert.deepEqual(who(w2), []); w2.act(w2.admin, "hallEnd");
  w2.npc = false; assert.match(w2.act(w2.admin, "hallStart", { id: "evaaaa" }), /เริ่ม/); w2.run(5); assert.equal(w2.st().npc, false);
});
test("ซ่อน NPC: งานตามเวลา เริ่มซ่อนก่อน 10 นาที ไม่ขาดช่วงตอนงานเริ่ม จนจบงาน แล้วเลิก", () => {
  const w = world({ now: FRI_1955 - 10 * 60000 }); w.mk("evaaaa", { npc: "map", long: 2, when: { on: true, days: [5], time: "20:00" } });
  w.run(270); assert.deepEqual(who(w), []); w.run(30); assert.deepEqual([who(w), w.st().run], [[99], null]);
  let ran = false; for (let i = 0; i < 160 && !(ran && !w.st().run); i++) { w.run(5); if (w.st().run) ran = true; if (!ran || w.st().run) assert.deepEqual(who(w), [99], String(i)); }
  w.run(15); assert.deepEqual([ran, w.st().run, who(w)], [true, null, []]);
});

// ---------------- v1.17.0 ล้างคนนั่ง + อาหารตามเวลามื้อ + สิ่งกีดขวาง ----------------
const FT = ["FT_OL_BothyA_HN_BI", "FT_HW_GreatHall", "FT_Hogsmeade_South"], told2 = (w, p) => w.said(p, /กำลังเตรียมห้องโถง/);
const prep = (p) => p.sent.filter((x) => x[0] === "pkprops:prep").at(-1)?.[1];
const swept = (o) => { const w = world(o); w.zone(); w.mk("evhall", { npc: "hall", need: "room", long: 30 }); return w; };
test("ล้างคนนั่ง: แจ้ง → ผงฟลูไปฮอกส์มี้ด 10 วิ → ผงฟลูกลับ → ที่เดิม · ครั้งเดียวต่องาน · คนเดินเข้ามาทีหลังไม่โดน · อยู่ข้างนอกยังซ่อน NPC", () => {
  const w = swept(), p = w.join(1, "a", 300, -200), q = w.join(2, "b", 9000); w.act(w.admin, "hallStart", { id: "evhall" }); w.run(5); assert.equal(told2(w, p), 1); assert.deepEqual(p.trips, []);
  w.run(5); assert.deepEqual([p.trips, p.x], [[FT[0]], 9e5]); w.run(10); assert.deepEqual(who(w), [1]); assert.equal(prep(p).left, 20); w.run(40);
  assert.deepEqual([p.trips.slice(1), p.x, p.y], [[FT[1], ["tp", 300, -200, 45]], 300, -200]);
  q.x = 4000; w.run(5); q.x = 0; w.run(60); assert.deepEqual([q.trips, told2(w, q)], [[], 0]); w.run(200); assert.equal(p.trips.length, 3);
  w.ev.chatCommand.forEach((f) => f(p, "/hallcheck", "hallcheck")); assert.ok(p.chat.some((t) => /ล้างคนนั่งให้แล้ว 1 คน/.test(t)), p.chat.join("|"));
  w.act(w.admin, "hallEnd"); w.act(w.admin, "hallStart", { id: "evhall" }); w.run(80); assert.equal(p.trips.length, 6, "งานใหม่ทำอีก"); assert.ok(!w.notes.some((n) => n[0] === "warn"));
});
test("ล้างคนนั่ง: ไปไม่ได้ = อยู่ที่เดิม · ผงฟลูกลับไม่ได้ = วาร์ปตรง · วางที่เดิมไม่ได้ = จบ ไม่ค้าง · จบงานกลางทางยังพากลับ", () => {
  const w = swept(), p = w.join(1, "a"), q = w.join(2, "b", 100), r = w.join(3, "c", 200); p.fly = false; q.land = false; w.act(w.admin, "hallStart", { id: "evhall" }); w.run(15); w.act(w.admin, "hallEnd"); r.fly = false; w.run(230);
  assert.deepEqual([p.x, p.trips], [0, [FT[0], FT[2]]]); assert.equal(q.x, 100); assert.deepEqual([r.x, r.trips.slice(1)], [200, [FT[1], FT[1], ["tp", 200, 0, 45]]]);
  assert.equal(w.said(p, /ไม่สำเร็จ/) + w.said(r, /ไม่สำเร็จ/), 0); assert.deepEqual((w.stop(), JSON.parse(fs.readFileSync(path.join(w.data, "events.json"), "utf8")).away), {});
});
test("ล้างคนนั่ง: กลับไม่ได้เลย = บอกผู้เล่น ไม่วนตลอด", () => {
  const w = swept(), p = w.join(1, "a"); p.land = false; w.act(w.admin, "hallStart", { id: "evhall" }); w.run(15); p.fly = false; w.run(300);
  assert.equal(w.said(p, /ไม่สำเร็จ/), 1); const n = p.trips.length; w.run(200); assert.equal(p.trips.length, n);
});
test("ล้างคนนั่ง: ออกเกม / restart กลางทาง เข้าใหม่พากลับ · ค้างเกิน 10 นาทีไม่พา · ปิดสวิตช์ไม่ทำ · คนเยอะทยอย · กำลังโหลดรอก่อน", () => {
  const w = swept(), p = w.join(1, "a", 300); w.act(w.admin, "hallStart", { id: "evhall" }); w.run(15); w.leave(p); w.run(30);
  const p2 = w.join(7, "a", 9e5); p2.gone = true; w.run(10); assert.deepEqual(p2.trips, []); p2.gone = false; w.run(30); assert.deepEqual([p2.x, p2.trips[0]], [300, FT[1]]);
  w.act(w.admin, "hallEnd"); w.act(w.admin, "hallStart", { id: "evhall" }); w.run(15); assert.equal(p2.x, 9e5); w.stop();
  const saved = JSON.parse(fs.readFileSync(path.join(w.data, "events.json"), "utf8")); assert.equal(Object.keys(saved.away).length, 1);
  const w2 = world({ root: w.root, now: w.now }), x = w2.join(8, "a", 9e5); w2.run(30); assert.equal(x.x, 300);
  fs.writeFileSync(path.join(w.data, "events.json"), JSON.stringify(saved)); const w3 = world({ root: w.root, now: w.now + 11 * 60000 }), y = w3.join(8, "a", 9e5); w3.run(20); assert.deepEqual([y.x, y.trips], [9e5, []]);
  const w4 = swept(); w4.act(w4.admin, "hallSet", { id: "evhall", sweep: false }); const z = w4.join(1, "z"); w4.act(w4.admin, "hallStart", { id: "evhall" }); w4.run(30); assert.deepEqual([z.trips, who(w4)], [[], [1]]);
  const w5 = swept(), many = [...Array(10)].map((_, i) => w5.join(i + 1, "m" + i, i * 10)); w5.act(w5.admin, "hallStart", { id: "evhall" }); w5.run(5); assert.equal(many.filter((m) => told2(w5, m)).length, 3); w5.run(120); assert.ok(many.every((m, i) => m.trips[1] === FT[1] && Math.abs(m.x - i * 10) < 1500));
});
test("ใช้ผงฟลูมาห้องโถงระหว่างซ่อน: ซ่อนก่อนถึง ไม่ต้องล้าง · วาร์ปตรงเข้าห้อง = ล้างให้", () => {
  const w = swept(), p = w.join(1, "a", 9e5), q = w.join(2, "b", 9e5); w.act(w.admin, "hallStart", { id: "evhall" }); w.run(5);
  w.ev.playerFastTravelRequest.forEach((f) => f(p, { destinationId: "FT_HW_GreatHall" })); const r = w.join(3, "c", 9e5); w.ev.playerFastTravelCompleted.forEach((f) => { f(q, 5, 2); f(r, 6, 0); }); assert.deepEqual(who(w), [1, 3]);
  p.x = 0; q.x = 0; w.run(5); assert.deepEqual([who(w), told2(w, p)], [[1, 2, 3], 0]); w.run(70); assert.deepEqual(who(w), [1, 2]); assert.equal(told2(w, q), 1);
});
test("อาหารบนโต๊ะ: ตามมื้อที่ตั้ง · นอกมื้อโล่ง / จานเปล่า · ปิดแจกของไม่เกี่ยว · ปิดสวิตช์ / ปิด resource คืนเวลาเกม", () => {
  const w = world(), A = w.admin; assert.equal(w.meal, "none"); w.act(A, "mealSet", { idle: "prep" }); assert.equal(w.meal, "prep");
  w.min = 430; w.run(5); assert.equal(w.meal, "breakfast"); w.act(A, "mealSet", { on: false }); w.run(5); assert.equal(w.meal, "breakfast"); w.min = 1100; w.run(5); assert.equal(w.meal, "dinner");
  w.act(A, "mealSet", { time: { id: "dinner", from: "19:00" } }); assert.equal(w.meal, "prep");
  w.act(A, "mealSet", { food: false }); assert.equal(w.meal, "game"); w.meal = "dessert"; w.run(5); assert.equal(w.meal, "dessert", "ปิดแล้วไม่ยุ่ง"); w.act(A, "mealSet", { food: true, idle: "none" }); assert.equal(w.meal, "none"); w.stop(); assert.equal(w.meal, "game");
});
test("เก็บโต๊ะ: อาหารหาย ชนะเวลามื้อ ข้าม restart · คืนแล้วกลับตามเวลาตอนนั้น · เก็บแค่โต๊ะอาจารย์ไม่ล้าง", () => {
  const w = ready({ min: 1100 }), A = w.admin; assert.equal(w.meal, "dinner"); w.act(A, "tableOut"); assert.equal(w.meal, "none"); w.run(10); assert.equal(w.meal, "none"); w.stop(); assert.equal(w.meal, "none");
  const w2 = world({ root: w.root, now: w.now, hid: w.hid, meal: "none", min: 1100 }), B = w2.admin; assert.equal(w2.meal, "none"); w2.act(B, "tableBack"); assert.equal(w2.meal, "dinner");
  w2.act(B, "mealSet", { food: false }); assert.equal(w2.meal, "game"); w2.act(B, "tableOut"); assert.equal(w2.meal, "none"); w2.act(B, "tableBack"); assert.equal(w2.meal, "game");
  w2.act(B, "tablePick", { group: "staff", on: true }); w2.act(B, "tablePick", { group: "main", on: false }); w2.act(B, "tableOut"); assert.equal(w2.meal, "game");
});
test("/hallblock (เครื่องผู้เล่น): ส่งของที่ขวางตรงหน้า ข้ามพื้น", () => {
  const on = {}, sent = [], table = { levelObject: "H:BV", normal: { x: -1, y: 0, z: 0 }, location: { x: 90, y: 0, z: 40 }, objectType: "worldStatic", actor: { class: "BlockingVolume" } }, floor = { ...table, levelObject: "H:FL", normal: { x: 0, y: 0, z: 1 } };
  vm.runInNewContext(fs.readFileSync(path.join(SRC, "client", "block.js"), "utf8"), { console, Events: { on: (e, f) => { on[e] = f; }, emitServer: (e, d) => sent.push([e, plain(d)]) }, LocalPlayer: { getPosition: () => ({ x: 0, y: 0, z: 95 }), getRotation: () => ({ yaw: 0 }) },
    World: { lineTrace: (a) => (a.z < 50 ? floor : a.x < 90 ? table : null) }, LevelObjects: { near: () => [], describe: () => ({ mesh: null, class: "BlockingVolume", bounds: { center: { x: 100, y: 0, z: 60 }, extent: { x: 10, y: 90, z: 80 } } }) } });
  on["pkprops:hblock"]("{}"); assert.deepEqual(sent[0][1].hits.map((h) => [h.key, h.label, h.type, h.ey]), [["H:BV", "BlockingVolume", "worldStatic", 90]]);
});

// ---------------- v1.18.0 หน้าจอเตรียมห้อง + /hallblock ใหม่ ----------------
test("หน้าจอเตรียมห้อง: เปิดตั้งแต่เริ่มจนกลับที่เดิม · คนอื่นไม่เห็น (รวมคนเพิ่งเข้า) · ไม่โดนทำร้าย · คืนครบ · อมตะเดิมไม่หาย", () => {
  const w = swept(), p = w.join(1, "a", 300), q = w.join(2, "b", 9000), g = w.join(3, "c", 100); g.god = true; w.act(w.admin, "hallStart", { id: "evhall" }); w.run(5);
  assert.deepEqual([prep(p).left, p.god, p.unseen.get(2), prep(q)], [30, true, false, undefined]); w.run(5); const n = w.join(4, "n", 9000); w.run(5); assert.equal(p.unseen.get(4), false); w.leave(q); w.run(60);
  assert.deepEqual([p.x, prep(p).off, p.god, p.unseen.get(4), g.god, prep(g).off, n.unseen.size], [300, true, false, undefined, true, true, 0]); assert.ok(!w.notes.some((x) => x[0] === "warn"));
});
test("หน้าจอเตรียมห้อง: ไปกลับไม่สำเร็จ / ปิด resource กลางทาง = เปิดจอ คืนตัว · เซิร์ฟรุ่นเก่าไม่มีคำสั่งซ่อนก็ยังทำงาน", () => {
  const w = swept(), p = w.join(1, "a"), o = w.join(2, "o", 50); p.land = false; delete o.setVisibleFor; delete o.setInvulnerable; w.act(w.admin, "hallStart", { id: "evhall" }); w.run(15); p.fly = false; w.run(300);
  assert.deepEqual([prep(p).off, p.god, p.unseen.size, o.x, prep(o).off], [true, false, 0, 50, true]);
  const w2 = swept(), r = w2.join(1, "a"); w2.act(w2.admin, "hallStart", { id: "evhall" }); w2.run(15); assert.equal(prep(r).off, undefined); w2.stop(); assert.deepEqual([prep(r).off, r.god, r.unseen.size], [true, false, 0]);
});
test("หน้าจอเตรียมห้อง (เครื่องผู้เล่น): เปิดครั้งเดียว ปิดแล้วทำลาย ค้างเกินเวลาปิดเอง", () => {
  const on = {}, wv = {}, T = new Map(); let made = 0, dead = 0, seq = 0; const out = [], fire = (ms) => { for (const [k, [f, m]] of [...T]) if (m === ms) { T.delete(k); f(); } };
  vm.runInNewContext(fs.readFileSync(path.join(SRC, "client", "prep.js"), "utf8"), { console, setTimeout: (f, m) => { T.set(++seq, [f, m]); return seq; }, clearTimeout: (k) => T.delete(k), Events: { on: (e, f) => { on[e] = f; } }, Web: { createView: () => ++made, destroyView: () => dead++, on: (v, e, f) => { wv[e] = f; }, emit: (v, e, d) => out.push(plain(d)) } });
  const go = (d) => on["pkprops:prep"](JSON.stringify(d)); go({ left: 30 }); wv["prep:ready"](); go({ left: 20 }); assert.deepEqual([made, out], [1, [{ left: 30, off: false }, { left: 20, off: false }]]);
  go({ off: true }); go({ off: true }); assert.equal(out.filter((x) => x.off).length, 1); go({ left: 9 }); fire(700); assert.equal(dead, 0, "เปิดใหม่ก่อนปิดเสร็จ"); go({ off: true }); fire(700); assert.deepEqual([dead, T.size], [1, 0]);
  go({ left: 5 }); fire(250000); assert.deepEqual([made, dead], [2, 2]); go({ off: true }); assert.equal(dead, 2);
});
test("/hallblock (เครื่องผู้เล่น): เขตที่คลุมตัวไม่บังตัวอื่น · ชิ้นซ่อนแล้วยังชน = ส่งตัวรวมด้วย · กล่องที่เส้นมองไม่เห็น · อ่านไม่ได้ก็ตอบ", () => {
  const on = {}, sent = [], box = (key, cls, x, e, o) => ({ key, level: "H", actor: key.split(".")[0], class: cls, mesh: null, hidden: false, position: { x, y: 0, z: 60 }, bounds: { center: { x, y: 0, z: 60 }, extent: { x: e, y: 90, z: 80 } }, ...o });
  const all = { "V": box("V", "BP_VFX_Trigger_Volume_C", 0, 900), "H1.c#0": box("H1.c#0", "Kit", 100, 10, { instance: 0, hidden: true, bounds: null }), "H1": box("H1", "BP_Kit_C", 100, 300), "G": box("G", "BP_Ghost_C", 120, 20), "FAR": box("FAR", "BP_Far_C", 900, 20), "HH": box("HH", "SM_Gone", 100, 20, { hidden: true }) };
  const hit = (k, x, o) => ({ levelObject: k, normal: { x: -1, y: 0, z: 0 }, location: { x, y: 0, z: 60 }, actor: { class: all[k].class }, objectType: "t", startPenetrating: false, ...o });
  let boom = false; const LO = { near: () => { if (boom) throw new Error("nope"); return Object.values(all); }, describe: (k) => all[k] };
  vm.runInNewContext(fs.readFileSync(path.join(SRC, "client", "block.js"), "utf8"), { console: { warn() {}, error: console.error }, LevelObjects: LO, Events: { on: (e, f) => { on[e] = f; }, emitServer: (e, d) => sent.push(plain(d)) }, LocalPlayer: { getPosition: () => ({ x: 0, y: 0, z: 95 }), getRotation: () => ({ yaw: 0 }) },
    World: { lineTrace: (a, b, o) => { const t = o.objectTypes && o.objectTypes[0]; return t === "playerOnly" ? hit("V", a.x, { startPenetrating: true }) : t === "worldStatic" && a.x < 90 ? hit("H1.c#0", 90) : null; } } });
  on["pkprops:hblock"]("{}"); const by = Object.fromEntries(sent[0].hits.map((h) => [h.key, h]));
  assert.deepEqual(Object.keys(by).sort(), ["G", "H1", "H1.c#0", "V"]); assert.deepEqual([by.G.label, by.V.label], ["BP_Ghost", "BP_VFX_Trigger_Volume"], "ชื่อตรงกับตอนค้นหาโต๊ะ"); assert.deepEqual([by.H1.type, by.G.near, by["H1.c#0"].hidden, sent[0].hid, sent[0].err], ["pack", true, true, 1, ""]);
  boom = true; on["pkprops:hblock"]("{}"); assert.ok(sent[1].hits.length >= 2 && sent[1].err === "nope");
});

// ---------------- v1.19.0 /hallblock ลองเดินจริง ----------------
const LONG = [L + "T9", "SM_HW_GH_Table", "main", 0, -500, 40, 900, 50, 0];
/** walls = คีย์ที่ขวางจริง ("" = ขวางโดยซ่อนไม่ได้) · ติดอยู่จนกว่าจะซ่อนครบทุกตัว */
function finder(walls, o = {}) {
  const w = ready(), A = w.admin; find(w, [...ITEMS, LONG]); w.act(A, "tableOut"); w.walls = walls; w.walks = 0;
  Object.assign(A, { x: -300, y: -500, z: 95 }); A.stopMoving = () => true;
  A.moveTo = (x, y, z, opt) => { w.walks++; assert.deepEqual([opt.path, opt.owner, y], ["direct", "Portkey_Props:hallblock", -500]); if (o.noWalk) return false; if (w.walls.every((k) => k && w.hid.has(k))) { A.x = x; A.y = y; } else A.x += 30; return true; };
  w.cmd = (p = A) => { p.chat.length = 0; w.ev.chatCommand.forEach((f) => f(p, "/hallblock", "hallblock")); };
  w.reply = (d) => w.cl["pkprops:hblock"](A, JSON.stringify({ yaw: 0, hits: [], hid: 2, err: "", ...d }));
  w.last = () => A.sent.filter((x) => x[0] === "pkprops:hblock").at(-1)[1];
  w.seek = (hits, sec = 300) => { w.cmd(); w.reply({}); w.run(15); if (w.last().yaw === 0) w.reply({ hits }); w.run(sec); return A.chat.join("|"); };
  return w;
}
const HB = (key, label, x) => ({ key: key && L + key, label, type: "worldStatic", h: 40, x: 0, y: -500, z: 60, ex: 900, ey: 100, ez: 80, ...x });
const NOISE = [HB("BIG", "TriggerBox", { ex: 22000, ey: 22000 }), HB("SND", "AkSpatialAudioVolume"), HB("NAV", "MercunaNavOctree", { near: true }), HB("WALL", "SM_HW_Wall"), HB("FL", "SM_Floor"), HB("OUT", "BP_Thing", { x: 9000 }), HB("TALL", "SM_Statue", { ez: 900 }), HB("T1", "SM_HW_GH_Table", { hidden: true })];
const SUS = ["A", "B", "C", "D", "E"].map((k) => HB(k, "SM_X" + k, { near: true, ex: 50, ey: 50 }));
test("/hallblock: เจอตัวขวางตัวเดียวในกอง เก็บเข้าชุด คืนตัวอื่น · หาแบบเดียวกันที่โต๊ะอื่น · คืนพร้อมโต๊ะ ค้นหาใหม่ยังอยู่", () => {
  const w = finder([L + "TB"]), A = w.admin, before = w.hid.size, seen = new Set(), hide = w.level.hide; w.level.hide = (k) => { seen.add(k); return hide(k); };
  const t = w.seek([...NOISE, ...SUS, HB("TB", "BP_TriggerBox")]); assert.match(t, /เจอตัวขวางแล้ว: BP_TriggerBox · เก็บเข้าชุดโต๊ะ/);
  assert.ok(w.hid.has(L + "TB")); assert.equal(w.hid.size, before + 1, [...w.hid].join()); assert.ok(w.walks <= 9, String(w.walks)); for (const n of NOISE.slice(0, 7)) assert.ok(!seen.has(n.key), n.label);
  const q = A.sent.filter((x) => x[0] === "pkprops:tscan").at(-1)[1]; assert.deepEqual(q.kin, ["BP_TriggerBox"]);
  w.cl["pkprops:tscan"](A, JSON.stringify({ tok: q.tok, last: true, items: [[L + "TB2", "BP_TriggerBox", "block", 0, -480, 60, 880, 110, 0], [L + "DOOR", "BP_TriggerBox", "block", 0, -500, 60, 100, 100, 0], [L + "FAR", "BP_TriggerBox", "block", 0, 700, 60, 900, 100, 0]] }));
  assert.ok(w.hid.has(L + "TB2") && !w.hid.has(L + "DOOR") && !w.hid.has(L + "FAR")); assert.match(A.chat.at(-1), /เพิ่ม 1 ชิ้น/);
  w.act(A, "tableBack"); assert.equal(w.hid.size, 0); find(w, [...ITEMS, LONG]); w.act(A, "tableOut"); assert.ok(w.hid.has(L + "TB") && w.hid.has(L + "TB2")); assert.ok(!w.notes.some((x) => x[0] === "warn"));
});
test("/hallblock: ขวางสองตัวพร้อมกันเก็บทั้งคู่ · ทุกตำแหน่งในกองหาเจอ", () => {
  const w = finder([L + "B", L + "D"]), n = w.hid.size; assert.match(w.seek(SUS), /เจอตัวขวางแล้ว/); assert.equal(w.hid.size, n + 2); assert.ok(w.hid.has(L + "B") && w.hid.has(L + "D"));
  for (const s of SUS) { const v = finder([s.key]), m = v.hid.size; v.seek(SUS); assert.deepEqual([v.hid.size, v.hid.has(s.key)], [m + 1, true], s.key); }
});
test("/hallblock: ซ่อนหมดแล้วยังติด = คืนครบ บอกรายละเอียด · ไม่มีตัวให้ลอง · เดินผ่านอยู่แล้ว", () => {
  const w = finder([""]), n = w.hid.size, t = w.seek([...SUS, HB("T9", "SM_HW_GH_Table", { hidden: true, h: 77 }), HB("", "Station")]); assert.equal(w.hid.size, n);
  assert.match(t, /ยังเดินไม่ผ่าน/); assert.match(t, /SM_HW_GH_Table .*สูง 77 ซม\.\) · ซ่อนแล้วแต่ยังขวาง/); assert.match(t, /Station .*เกมไม่ให้ซ่อน/); assert.match(t, /ลองซ่อนแล้วไม่ช่วย: SM_XA/);
  assert.match(finder([""]).seek(NOISE), /ไม่มีตัวไหนตรงหน้าที่ซ่อนได้/); const f = finder([]); assert.match(f.seek([]), /ไม่มีอะไรขวาง/); assert.equal(f.walks, 1);
});
test("/hallblock: ชุดรวมหลายชิ้นลองได้เมื่อไม่มีผนัง · เขตเอฟเฟกต์ที่ 1.18.0 เก็บไว้ ถ้าไม่ใช่ตัวขวางคืนให้", () => {
  const pack = (kit) => HB("KIT", "BP_Kit", { type: "pack", ex: 3000, ey: 3000, kit }); const a = finder([L + "KIT"]); a.seek([pack(["SM_Bench", "SM_HW_GH_Table"])]); assert.ok(a.hid.has(L + "KIT"));
  for (const k of [["SM_Bench", "SM_Wall_A"], []]) { const b = finder([L + "KIT"]); b.seek([pack(k)]); assert.ok(!b.hid.has(L + "KIT")); }
  const w = finder([L + "TB"]); w.stop(); const file = path.join(w.data, "hall-tables.json"), d = JSON.parse(fs.readFileSync(file, "utf8")); d.items.push([L + "V", d.kinds.push({ id: "block:BP_VFX_Trigger_Volume", label: "BP_VFX_Trigger_Volume", group: "block", on: true }) - 1, 9000, 0, 60, 0, 0, 0]); fs.writeFileSync(file, JSON.stringify(d));
  const w2 = world({ root: w.root, now: w.now, hid: w.hid }), A = w2.admin; assert.ok(w2.hid.has(L + "V")); Object.assign(A, { x: -300, y: -500, stopMoving() {}, moveTo: (x) => { A.x = w2.hid.has(L + "TB") ? x : A.x; return true; } });
  w2.ev.chatCommand.forEach((f) => f(A, "/hallblock", "hallblock")); w2.cl["pkprops:hblock"](A, { yaw: 0 }); w2.run(15); w2.cl["pkprops:hblock"](A, { yaw: 0, hits: [HB("TB", "BP_TriggerBox")] }); w2.run(100); assert.deepEqual([w2.hid.has(L + "TB"), w2.hid.has(L + "V")], [true, false]);
});
test("/hallblock: หยุดกลางทางคืนของชั่วคราวเสมอ (ออกเกม / คืนโต๊ะ / ปิด resource / ปิดกะทันหัน) · เงื่อนไขเริ่ม · คนทั่วไปใช้ไม่ได้", () => {
  const mid = () => { const w = finder([""]); w.n = w.hid.size; w.cmd(); w.reply({}); w.run(15); w.reply({ hits: SUS }); assert.equal(w.hid.size, w.n + 5); return w; };
  const a = mid(); a.leave(a.admin); assert.equal(a.hid.size, a.n); const b = mid(); b.act(b.admin, "tableBack"); b.run(5); assert.equal(b.hid.size, 0); const c = mid(); c.stop(); assert.equal(c.hid.size, c.n);
  const d = mid(), file = path.join(d.data, "hall-tables.json"); d.timers.length = 0; const saved = new Set(d.hid); d.stop(); const j = JSON.parse(fs.readFileSync(file, "utf8")); assert.equal(j.hold, undefined); j.hold = SUS.map((s) => s.key); fs.writeFileSync(file, JSON.stringify(j)); assert.equal(world({ root: d.root, now: d.now, hid: saved }).hid.size, d.n, "ปิดกะทันหัน");
  const e = finder([L + "A"], { noWalk: true }); assert.match(e.seek(SUS), /เดินตอนนี้ไม่ได้/); const f = finder([L + "A"]); f.cmd(); f.run(20); assert.match(f.admin.chat.join(), /เกมไม่ตอบ/); f.cmd(); f.reply({ yaw: null }); assert.match(f.admin.chat.at(-1), /อ่านตำแหน่งไม่ได้/);
  f.cmd(); f.cmd(); assert.match(f.admin.chat.at(-1), /กำลังหาอยู่/); f.run(20); const p = f.join(1, "h", 0, 0); f.cmd(p); assert.match(p.chat.at(-1), /สิทธิ์/); f.act(f.admin, "tableBack"); f.cmd(); assert.match(f.admin.chat.at(-1), /เก็บโต๊ะก่อน/);
});
test("/hallblock (เครื่องผู้เล่น): เห็นหน้าโต๊ะบางและม้านั่งเตี้ย · ใช้ทิศที่เซิร์ฟส่ง · ส่งรายชื่อชิ้นของชุดรวม", () => {
  const on = {}, sent = [], slab = (k, z0, z1) => ({ k, z0, z1 }), S = [slab("TOP", 70, 76), slab("LOW", 28, 33)], info = (k) => ({ key: k, level: "H", actor: "PK", instance: 1, hidden: true, mesh: `/G/SM_${k}.SM_${k}`, class: "X", position: { x: 0, y: 60, z: 0 } });
  const all = [{ key: "PK", level: "H", actor: "PK", class: "/G/BP_Kit.BP_Kit_C", mesh: null, hidden: false, bounds: null, position: { x: 0, y: 900, z: 0 }, instanced: [{ mesh: "/G/SM_Wall.SM_Wall" }] }, info("TOP")];
  const trace = (a, b) => { const ground = (z) => z; if (a.z !== b.z) { const s = S.find((q) => q.k === "TOP"); return a.y >= 40 ? { levelObject: s.k, normal: { x: 0, y: 0, z: 1 }, location: { x: 0, y: a.y, z: ground(s.z1) } } : { levelObject: "FLOOR", normal: { x: 0, y: 0, z: 1 }, location: { x: 0, y: a.y, z: 0 } }; } const s = S.find((q) => a.z >= q.z0 && a.z <= q.z1); return s && a.y < 40 && b.y > 40 ? { levelObject: s.k, normal: { x: 0, y: -1, z: 0 }, location: { x: 0, y: 40, z: a.z } } : null; };
  vm.runInNewContext(fs.readFileSync(path.join(SRC, "client", "block.js"), "utf8"), { console, LevelObjects: { near: () => all, describe: info }, Events: { on: (e, f) => { on[e] = f; }, emitServer: (e, d) => sent.push(plain(d)) }, LocalPlayer: { getPosition: () => ({ x: 0, y: 0, z: 95 }), getRotation: () => ({ yaw: 0 }) }, World: { lineTrace: trace } });
  on["pkprops:hblock"](JSON.stringify({ yaw: 90 })); const k = sent[0].hits.map((h) => h.key); assert.ok(k.includes("TOP") && k.includes("LOW") && !k.includes("FLOOR"), k.join()); assert.equal(sent[0].yaw, 90); const pk = sent[0].hits.find((h) => h.key === "PK"); assert.deepEqual([pk.type, pk.kit], ["pack", ["SM_TOP", "SM_Wall"]]);
});

// ---------------- v1.20.0 นอกเวลามื้อไม่มี NPC + ปิดเสียงคนคุย ----------------
test("นอกเวลามื้อ: ซ่อน NPC เฉพาะห้องโถง · ถึงมื้อเห็น · หมดมื้อซ่อนโดยไม่ขึ้นจอ · ปิดสวิตช์ / ปิดอาหารตามเวลา / ไม่มีขอบเขต = ไม่แตะ", () => {
  const w = world({ seatHide: true }), A = w.admin, a = w.join(1, "a"), b = w.join(2, "b", 9000); A.x = 9e5; w.run(5); assert.deepEqual(who(w), []); w.zone(); A.x = 9e5; w.run(5); assert.deepEqual(who(w), [1]);
  w.ev.chatCommand.forEach((f) => f(a, "/hallcheck", "hallcheck")); assert.ok(a.chat.some((t) => /ซ่อนในห้องโถง \(นอกเวลามื้อ\) · คุณไม่เห็น NPC · เสียงคนคุยปกติ/.test(t)), a.chat.join("|"));
  b.x = 3000; w.run(5); assert.deepEqual(who(w), [1, 2]); w.min = 420; w.run(5); assert.deepEqual(who(w), []); w.min = 539; w.run(5); assert.deepEqual(who(w), []); w.min = 540; w.run(60); assert.deepEqual([who(w), a.trips, told2(w, a)], [[1, 2], [], 0]);
  w.min = 1100; w.run(5); assert.deepEqual(who(w), []); w.min = 1200; w.act(A, "mealSet", { time: { id: "dinner", to: "21:00" } }); w.run(5); assert.deepEqual(who(w), []); w.min = 1260; w.run(5); assert.deepEqual(who(w), [1, 2]);
  w.act(A, "mealSet", { seatHide: false }); w.run(5); assert.deepEqual(who(w), []); w.act(A, "mealSet", { seatHide: true }); w.run(5); assert.deepEqual(who(w), [1, 2]); w.act(A, "mealSet", { food: false }); w.run(5); assert.deepEqual(who(w), []);
  w.act(A, "mealSet", { food: true }); w.min = null; w.run(5); assert.ok(!w.notes.some((n) => n[0] === "warn")); w.min = 720; w.run(5); assert.deepEqual(who(w), [1, 2]); w.stop(); assert.deepEqual(who(w), []);
});
test("นอกเวลามื้อ: ผงฟลูมาห้องโถง ซ่อนก่อนถึง · งานเริ่มล้างเฉพาะคนที่ค้างมาจากมื้อก่อน · งานไม่ซ่อน NPC ไม่ล้าง · จบงานยังซ่อนต่อ", () => {
  const w = world({ seatHide: true, min: 1100 }), A = w.admin, a = w.join(1, "a"), b = w.join(2, "b", 9000), c = w.join(3, "c", 9e5); w.zone(); A.x = 9e5; w.run(5); assert.deepEqual(who(w), []);
  w.min = 1200; w.run(5); w.ev.playerFastTravelRequest.forEach((f) => f(c, {})); assert.deepEqual(who(w), [1, 3]); b.x = 3900; w.run(5); b.x = 0; w.run(5);
  w.mk("evnone", { need: "room", long: 30 }); w.act(A, "hallStart", { id: "evnone" }); w.run(60); assert.deepEqual([a.trips, b.trips], [[], []]); w.act(A, "hallEnd");
  w.mk("evhall", { npc: "hall", need: "room", long: 30 }); w.act(A, "hallStart", { id: "evhall" }); w.run(80); assert.equal(a.trips.length, 3); assert.deepEqual(b.trips, []); w.act(A, "hallEnd"); w.run(5); assert.deepEqual(who(w), [1, 2]);
});
test("เสียงคนคุย: ปิดเฉพาะระหว่างงาน ไม่ทับรายการของระบบอื่น · ปิดสวิตช์ไม่แตะ · restart กลางงาน · จบตามเวลา · เกมรุ่นเก่าไม่พัง", () => {
  const EV = "amb_2d_hogwarts_lerp_location_loop_start", w = world({ mute: ["x"] }), A = w.admin; w.zone(); w.mk("evaaaa", { need: "room", long: 2 }); assert.equal(w.st().list[0].hush, true); assert.deepEqual(w.mute, ["x"]);
  w.act(A, "hallStart", { id: "evaaaa" }); assert.deepEqual(w.mute, ["x", EV]); assert.match(w.act(A, "hallSet", { id: "evaaaa", hush: false }).error, /กำลังจัด/); w.mute.push("y"); w.stop(); assert.deepEqual(w.mute, ["x", "y"]);
  const w2 = world({ root: w.root, now: w.now, mute: ["x"] }), B = w2.admin; assert.deepEqual(w2.mute, ["x", EV]); w2.run(130); assert.deepEqual([w2.st().run, w2.mute], [null, ["x"]]);
  w2.act(B, "hallSet", { id: "evaaaa", hush: false }); w2.act(B, "hallStart", { id: "evaaaa" }); assert.deepEqual(w2.mute, ["x"]); w2.act(B, "hallEnd");
  w2.act(B, "hallSet", { id: "evaaaa", hush: true }); w2.mute = [EV]; w2.act(B, "hallStart", { id: "evaaaa" }); w2.act(B, "hallEnd"); assert.deepEqual(w2.mute, [EV], "ระบบอื่นปิดไว้ก่อน ไม่ไปเปิด");
  delete w2.Audio.setMutedEvents; assert.match(w2.act(B, "hallStart", { id: "evaaaa" }), /เริ่ม/); w2.act(B, "hallEnd"); assert.ok(!w2.notes.some((n) => n[0] === "warn"));
});

// ---------------- v1.21.0 /findblock ใช้ได้ทุกที่ ----------------
/** ยืนในเรือนกระจก (นอกห้องโถง) · walls = คีย์ที่ขวาง · back = มีกำแพงถัดจากกระถางกี่ ซม. */
function pots(walls, o = {}) {
  const w = world({ root: o.root, hid: o.hid, now: o.now }), A = w.admin; w.walks = 0;
  Object.assign(A, { x: 50000, y: 700, z: 95 }); A.stopMoving = () => true;
  A.moveTo = (x) => { w.walks++; let far = o.back || 300; walls.forEach((k, i) => { if (!w.hid.has(k)) far = Math.min(far, 20 + i * 5); }); A.x += Math.min(far, x - A.x); return true; };
  w.cmd = (p = A) => { p.chat.length = 0; w.ev.chatCommand.forEach((f) => f(p, "/findblock", "findblock")); };
  w.reply = (d) => w.cl["pkprops:hblock"](A, JSON.stringify({ yaw: 0, hits: [], hid: 1, err: "", ...d }));
  w.seek = (hits, sec = 300) => { w.cmd(); w.reply({}); w.run(15); if (A.sent.filter((x) => x[0] === "pkprops:hblock").at(-1)[1].yaw === 0) w.reply({ hits }); w.run(sec); return A.chat.join("|"); };
  w.edits = () => JSON.parse(fs.readFileSync(path.join(w.data, "level-edits.json"), "utf8")).hidden;
  return w;
}
const GP = (key, label, x) => ({ key: key && L + key, label, type: "worldStatic", h: 40, x: 50080, y: 700, z: 40, ex: 60, ey: 60, ez: 50, ...x });
const HOUSE = [GP("FR", "SM_HW_GR_FramePillar"), GP("BL", "SM_HW_GR_Balcony"), GP("GL", "SM_HW_GR_CentralDomeWall"), GP("FL", "SM_HW_GR_FloorWingA"), GP("BIG", "BlockingVolume", { ex: 1500 }), GP("SND", "AkSpatialAudioVolume"), GP("OLD", "SM_HW_GR_PlanterSmall", { hidden: true })];
test("/findblock: นอกห้องโถง ไม่ต้องปักห้อง / เก็บโต๊ะ · ซ่อนตัวที่ขวางอย่างเดียว ไม่แตะโครงสร้าง · เข้ารายการของเดิม คืนได้ · อยู่ต่อหลังรีเซิร์ฟ", () => {
  const w = pots([L + "VOL"]), A = w.admin, seen = new Set(), hide = w.level.hide; w.level.hide = (k) => { seen.add(k); return hide(k); };
  const t = w.seek([...HOUSE, GP("P1", "SM_HW_GR_PlanterLargeFloor_A"), GP("P2", "SM_HW_GR_PlanterBalcony", { near: true }), GP("VOL", "BlockingVolume", { ex: 200, ey: 80 })]);
  assert.match(t, /เจอตัวขวางแล้ว: BlockingVolume · ซ่อนให้แล้ว/); assert.match(t, /พร็อพ › 🪄 ของในเกม/); assert.deepEqual([...w.hid], [L + "VOL"]); for (const h of HOUSE) assert.ok(!seen.has(h.key), h.label); assert.ok(seen.has(L + "P1") && seen.has(L + "P2"));
  w.stop(); const e = w.edits()[L + "VOL"]; assert.deepEqual([e.name, e.x, e.y], ["BlockingVolume", 50080, 700]); assert.ok(!A.sent.some((x) => x[0] === "pkprops:tscan"), "ไม่ไล่หาแบบเดียวกัน");
  const w2 = pots([], { root: w.root, now: w.now }); assert.ok(w2.hid.has(L + "VOL")); w2.act(w2.admin, "levelShow", { key: L + "VOL" }, "props"); assert.ok(!w2.hid.has(L + "VOL"), "กดคืนได้"); assert.ok(!w.notes.concat(w2.notes).some((n) => n[0] === "warn"));
});
test("/findblock: กระถางชิดกำแพง เดินได้สั้นก็หาเจอ · ขวางสองตัวเก็บทั้งคู่ · ทุกตำแหน่งในกอง · ไม่มีอะไรขวาง · หาไม่เจอคืนครบ", () => {
  const S = ["A", "B", "C", "D"].map((k) => GP(k, "SM_Pot" + k)); for (const s of S) { const w = pots([s.key], { back: 110 }); w.seek(S); assert.deepEqual([...w.hid], [s.key]); }
  const w = pots([L + "A", L + "C"], { back: 110 }); w.seek(S); assert.deepEqual([...w.hid].sort(), [L + "A", L + "C"]);
  const f = pots([]); assert.match(f.seek([]), /ไม่มีอะไรขวาง/); const g = pots([L + "ZZ"]); assert.match(g.seek(S), /ยังเดินไม่ผ่าน/); assert.equal(g.hid.size, 0); assert.match(pots([L + "ZZ"]).seek(HOUSE), /ไม่มีตัวไหนตรงหน้าที่ซ่อนได้/);
});
test("/findblock: สิทธิ์ซ่อนของเดิม · ปิดระบบแก้ของเดิม · ออกกลางทางคืนครบ · /hallblock ยังต้องเก็บโต๊ะ · ซ่อนไม่ได้บอกตรงๆ", () => {
  const S = [GP("A", "SM_PotA")], w = pots([L + "A"]), p = w.join(1, "h"); p.can = ["propsEvents"]; w.cmd(p); assert.match(p.chat.at(-1), /สิทธิ์/);
  p.can = ["propsLevel"]; Object.assign(p, { x: 1, moveTo: () => true, stopMoving() {} }); w.cmd(p); assert.equal(p.chat.length, 0); w.cl["pkprops:hblock"](p, { yaw: 0 }); assert.match(p.chat.at(-1), /กำลังหาตัวขวาง/); w.cmd(); assert.match(w.admin.chat.at(-1), /อีกคน/); w.leave(p);
  w.cmd(); w.reply({}); w.run(15); w.reply({ hits: S }); assert.equal(w.hid.size, 1); w.leave(w.admin); assert.equal(w.hid.size, 0);
  const v = pots([L + "A"]); v.ev.chatCommand.forEach((f) => f(v.admin, "/hallblock", "hallblock")); assert.match(v.admin.chat.at(-1), /เก็บโต๊ะก่อน/); v.stop();
  const file = path.join(v.data, "settings.json"), cf = JSON.parse(fs.readFileSync(file, "utf8")); cf.levelEdit = false; fs.writeFileSync(file, JSON.stringify(cf)); const x = pots([L + "A"], { root: v.root, now: v.now }); x.cmd(); assert.match(x.admin.chat.at(-1), /ปิดอยู่ เปิดในหน้าตั้งค่า/); assert.equal(x.walks, 0);
  const r = pots([L + "A"]); let n = 0; const hide = r.level.hide; r.level.hide = (k) => (++n > 1 ? false : hide(k)); assert.match(r.seek(S), /แต่ซ่อนไม่ได้/); assert.equal(r.hid.size, 0);
});

test("v1.24.0 รางวัลสุ่ม: ได้ตามจำนวน ไม่ซ้ำ · กระเป๋าเต็มได้ชิ้นเดิมทีหลัง · งานเดิมได้ครบ · แก้ระหว่างงานไม่ได้", () => {
  const w = world(), A = w.admin; w.mk("evaaaa", { min: 1, long: 20 }); for (const item of ["pie", "candy", "wand"]) w.act(A, "hallItem", { id: "evaaaa", item, on: true });
  assert.equal(w.st().list[0].pick, "all"); w.act(A, "hallSet", { id: "evaaaa", pick: "x", count: 99 }); assert.deepEqual([w.st().list[0].pick, w.st().list[0].count], ["all", 20]);
  w.act(A, "hallSet", { id: "evaaaa", pick: "random", count: 1 }); const got = { pie: 0, candy: 0, wand: 0 }, L = [];
  for (let i = 1; i <= 60; i++) { const p = w.join(i, "c" + i); L.push(p); }
  w.act(A, "hallSet", { id: "evaaaa", need: "room" }); w.zone(); w.act(A, "hallStart", { id: "evaaaa" }); assert.ok(w.ribbons.some((r) => /รับรางวัลสุ่ม/.test(r[2])));
  assert.match(w.act(A, "hallSet", { id: "evaaaa", pick: "all" }).error, /กำลังจัด/); w.run(90);
  for (const p of L) { assert.equal(p.bag.length, 1); got[p.bag[0]]++; } assert.ok(Object.values(got).every((n) => n > 5), JSON.stringify(got)); w.act(A, "hallEnd");
  for (const p of L) w.leave(p); w.act(A, "hallSet", { id: "evaaaa", count: 2 }); const q = w.join(200, "q"); ["pie", "candy", "wand"].forEach((x) => w.full.add(x));
  w.act(A, "hallStart", { id: "evaaaa" }); w.run(90); assert.deepEqual(q.bag, []); w.full.clear(); w.run(10); assert.equal(new Set(q.bag).size, 2); w.run(60); assert.equal(q.bag.length, 2);
  w.act(A, "hallEnd"); w.act(A, "hallSet", { id: "evaaaa", count: 20 }); w.act(A, "hallStart", { id: "evaaaa" }); w.run(90); assert.equal(q.bag.length, 5, "มากกว่าของที่มี = ได้ครบ ไม่ซ้ำ");
});
