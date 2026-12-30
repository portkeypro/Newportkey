// เทส v1.1.0 เซิร์ฟจำลอง: ใช้ผงฟลู คืนเมื่อไม่สำเร็จ เฉพาะบ้าน ระยะค้นพบ
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const SRC = path.join(__dirname, ".."), KEY = "sixski-warp";
function boot({ settings, places, bag = true, tp = "id", dorm = true, root } = {}) {
  root = root || fs.mkdtempSync(path.join(os.tmpdir(), "warp-"));
  const res = path.join(root, "resources", KEY), data = path.join(root, "data", KEY);
  fs.mkdirSync(path.join(res, "server"), { recursive: true }); fs.mkdirSync(data, { recursive: true });
  fs.copyFileSync(path.join(SRC, "package.json"), path.join(res, "package.json"));
  const P = (id, x, o = {}) => ({ id, name: o.name || id, icon: "📍", cat: "🏰 ปราสาท", x, y: 0, z: 95, areaId: "Overland", order: 0, price: 50, start: false, on: true, ...o });
  const put = (f, v) => { const n = path.join(data, f); if (!fs.existsSync(n)) fs.writeFileSync(n, JSON.stringify(v)); };
  put("stations.json", { list: [{ id: "s1", name: "🔥 เตากลาง", look: "label", x: 0, y: 0, gz: 0, areaId: "Overland", on: true }] });
  put("places.json", { list: places ? places(P) : [P("home", 0), P("hog", 100000, { name: "🏘️ ฮอกส์มี้ด" }), P("rav", 200000, { name: "หอเรเวนคลอ", house: "Ravenclaw" })], cats: ["🏰 ปราสาท", "🌲 ธรรมชาติ"] });
  if (settings) put("settings.json", settings);
  const w = { root, data, all: [], ev: {}, cl: {}, page: null, logs: [], houses: {}, admins: new Set(), items: {}, defs: {}, ensured: 0, hasBag: bag, hasDorm: dorm, tp, api: null, later: [], ticks: [] };
  const host = { registerPerms() {}, registerPage(p) { w.page = p; }, unregisterPage() {}, refreshPage() {}, can: (p, k) => w.admins.has(p.nickname) && k.startsWith(KEY), log: (...a) => w.logs.push(a) };
  const B = { ensureItem(id, d) { w.ensured++; if (!w.defs[id]) w.defs[id] = d; return true; }, item: (id) => w.defs[id] || null, count: (p) => w.items[p.nickname] || 0,
    take(p, id, n) { if ((w.items[p.nickname] || 0) < n) return false; w.items[p.nickname] -= n; return true; }, give(p, id, n) { if (w.full) return { ok: false }; w.items[p.nickname] = (w.items[p.nickname] || 0) + n; return { ok: true }; } };
  const ctx = {
    require, console: { log() {}, warn() {}, error() {} }, __dirname: path.join(res, "server"), process,
    setTimeout: (f, ms) => { w.later.push([f, ms]); return w.later.length; }, clearTimeout() {}, setInterval: (f, ms) => { w.ticks.push([f, ms]); return 1; }, clearInterval() {},
    Events: { on: (n, f) => { (w.ev[n] ||= []).push(f); }, onClient: (n, f) => { w.cl[n] = f; } },
    Exports: { get: (r) => (r === "sixski-admin" ? host : r === "Portkey_Bag" && w.hasBag ? B : r === "Portkey_Dormitory" && w.hasDorm ? { houseOf: (p) => w.houses[p.nickname] || "" } : null), register(_, a) { w.api = a; } },
    PlayerManager: { getAll: () => w.all },
  };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(SRC, "server", "main.js"), "utf8"), ctx);
  w.fire = (n, ...a) => { for (const f of w.ev[n] || []) f(...a); };
  w.fire("resourceStart", KEY);
  let n = 0, req = 0;
  w.join = (name, x = 0, z = 95) => {
    const p = { id: ++n, nickname: name, accountId: "acc-" + name, position: { x, y: 0, z }, sent: [], chat: [], emit(e, d) { p.sent.push([e, JSON.parse(d)]); }, sendChat(t) { p.chat.push(t); },
      teleport(a, b, c) { if (w.tp === "throw") { delete p.position; Object.defineProperty(p, "position", { get: () => ({ x: 0, y: 0, z: 95 }), set() { throw new Error("no"); }, configurable: true }); throw new Error("x"); } if (w.tp === "zero") return 0; p.position = { x: a, y: b, z: c }; return w.tp === "void" ? undefined : ++req; } };
    w.all.push(p); return p;
  };
  w.tick = () => w.ticks.find((t) => t[1] === 1000)[0]();
  w.last = (p, e) => (p.sent.filter((x) => x[0] === e).at(-1) || [])[1];
  w.open = (p) => { p.sent.length = 0; w.cl["pkwarp:open"](p, JSON.stringify({ id: "s1" })); return w.last(p, "pkwarp:list"); };
  w.go = (p, id) => { p.sent.length = 0; w.cl["pkwarp:go"](p, JSON.stringify({ id })); return w.last(p, "pkwarp:notify"); };
  w.req = () => req; w.act = (p, t, d) => w.page.act(p, t, d);
  w.flush = () => { const l = w.later.splice(0); for (const [f] of l) f(); };
  return w;
}
const ids = (l) => l.places.map((x) => x.id).join();

test("ไอเทมผงฟลูถูกสร้างพร้อมรูป และไม่ทับของที่แอดมินแก้", () => {
  const w = boot(); assert.equal(w.defs.floo_powder.label, "ผงฟลู"); assert.match(w.defs.floo_powder.image, /sixski-warp\/ui\/img\/powder\.png$/);
  assert.deepEqual([w.defs.floo_powder.weight, w.defs.floo_powder.maxStack, w.defs.floo_powder.category], [1, 10, "other"]);
  w.defs.floo_powder = { label: "ผงฟลูพิเศษ", image: "img/x.png" }; w.fire("resourceStart", "Portkey_Bag"); w.flush();
  assert.equal(w.ensured, 2); const a = w.join("a"); assert.equal(w.open(a).item.label, "ผงฟลูพิเศษ");
  assert.ok(fs.existsSync(path.join(SRC, "ui", "img", "powder.png")));
});
test("เดินทางใช้ผงฟลู 1 อัน ไม่ใช้เงิน แจ้งครั้งเดียวตอนถึง", () => {
  const w = boot({ settings: { testAll: true } }), a = w.join("a"); w.items.a = 2;
  const l = w.open(a); assert.equal(l.powder, 2); assert.equal(l.money, undefined); assert.equal(l.places.find((x) => x.id === "hog").name, "ฮอกส์มี้ด"); assert.deepEqual([...l.cats], ["ปราสาท"]); assert.equal(l.places[0].cat, "ปราสาท");
  assert.equal(l.places.find((x) => x.id === "home").state, "here");
  assert.equal(w.go(a, "hog"), undefined, "ยังไม่แจ้งจนกว่าจะถึง"); assert.equal(w.items.a, 1); assert.ok(w.last(a, "pkwarp:done")); assert.equal(a.position.x, 100000);
  w.fire("playerTeleportCompleted", a, w.req(), 0); w.fire("playerTeleportCompleted", a, w.req(), 0);
  assert.deepEqual(a.sent.filter((x) => x[0] === "pkwarp:notify").map((x) => x[1]), [{ msg: "ถึงฮอกส์มี้ดแล้ว", ok: true }]);
});
test("ไม่มีผงฟลู: เปิดดูได้ แต่ไปไม่ได้ · ไม่มีกระเป๋า: ไปไม่ได้", () => {
  const w = boot({ settings: { testAll: true } }), a = w.join("a"); assert.equal(w.open(a).powder, 0);
  assert.deepEqual(w.go(a, "hog"), { msg: "ไม่มีผงฟลูในกระเป๋า", ok: false }); assert.equal(a.position.x, 0); assert.ok(w.last(a, "pkwarp:list"), "หน้าต่างยังเปิดอยู่");
  const v = boot({ settings: { testAll: true }, bag: false }), b = v.join("b"); v.open(b); assert.match(v.go(b, "hog").msg, /กระเป๋ายังไม่พร้อม/);
});
test("ย้ายไม่สำเร็จทุกแบบ = คืนผงฟลู ครั้งเดียว", () => {
  for (const tp of ["zero", "throw"]) { const w = boot({ settings: { testAll: true }, tp }), a = w.join("a"); w.items.a = 1; w.open(a); assert.match(w.go(a, "hog").msg, /คืนผงฟลูให้แล้ว/); assert.equal(w.items.a, 1); }
  for (const st of [1, 2, 3, 4, 5]) { const w = boot({ settings: { testAll: true } }), a = w.join("a"); w.items.a = 1; w.open(a); w.go(a, "hog"); assert.equal(w.items.a, 0);
    w.fire("playerTeleportCompleted", a, w.req(), st); w.fire("playerTeleportCompleted", a, w.req(), st); assert.equal(w.items.a, 1); assert.equal(w.last(a, "pkwarp:notify").ok, false); }
  const w = boot({ settings: { testAll: true } }), a = w.join("a"), b = w.join("b"); w.items.a = 1; w.open(a); w.go(a, "hog");
  w.fire("playerTeleportCompleted", b, w.req(), 4); w.fire("playerTeleportCompleted", a, 999, 4); assert.equal(w.items.a, 0, "ผลของคนอื่นหรือการย้ายอื่นไม่คืน");
  w.full = true; w.fire("playerTeleportCompleted", a, w.req(), 4); assert.match(w.last(a, "pkwarp:notify").msg, /แจ้งทีมงาน/);
  const v = boot({ settings: { testAll: true }, tp: "void" }), c = v.join("c"); v.items.c = 1; v.open(c); assert.equal(v.go(c, "hog").msg, "ถึงฮอกส์มี้ดแล้ว");
});
test("รอเวลา อยู่ไกล อยู่ที่นี่แล้ว ไม่เสียผงฟลู", () => {
  const w = boot({ settings: { testAll: true } }), a = w.join("a"); w.items.a = 5; w.open(a);
  assert.equal(w.go(a, "home").msg, "คุณอยู่ที่นี่แล้ว"); w.go(a, "hog"); a.position = { x: 0, y: 0, z: 95 }; w.open(a); assert.match(w.go(a, "hog").msg, /^รออีก \d วินาที/);
  a.position = { x: 5000, y: 0, z: 95 }; assert.equal(w.go(a, "hog").msg, "อยู่ไกลเตาผงฟลูเกินไป"); assert.equal(w.items.a, 4);
  w.act(Object.assign(w.join("adm"), w.admins.add("adm") && {}), "stSet", { id: "s1", on: false }); a.position = { x: 0, y: 0, z: 95 }; assert.equal(w.go(a, "hog").msg, "เตานี้ปิดอยู่"); assert.ok(w.last(a, "pkwarp:done"), "ปิดหน้าต่างให้");
});
test("ระยะค้นพบ 5 ม. คนละชั้นไม่นับ · ปรับค่าเก่าครั้งเดียว", () => {
  const w = boot({ settings: { discoverM: 15 } }); w.flush();
  const saved = JSON.parse(fs.readFileSync(path.join(w.data, "settings.json"), "utf8")); assert.equal(saved.discoverM, 5); assert.equal(saved.rev, 2);
  const a = w.join("a", 100600), b = w.join("b", 100000, 95 + 800), c = w.join("c", 100400); w.tick(); w.tick();
  assert.equal(w.last(a, "pkwarp:found"), undefined); assert.equal(w.last(b, "pkwarp:found"), undefined);
  assert.deepEqual(c.sent.filter((x) => x[0] === "pkwarp:found").map((x) => x[1]), [{ name: "ฮอกส์มี้ด" }]);
  const v = boot({ settings: { discoverM: 12, rev: 2 } }), d = v.join("d", 100900); v.tick(); assert.ok(v.last(d, "pkwarp:found"), "ค่าที่แอดมินตั้งหลังอัปเดตไม่ถูกแก้");
});
test("เฉพาะบ้าน: บ้านอื่นและคนไม่มีบ้านไม่เห็น ไม่นับ ไม่ค้นพบ ไปไม่ได้ แม้โหมดทดสอบ", () => {
  const w = boot(), g = w.join("g", 200000), r = w.join("r", 200000), n = w.join("n", 200000); w.houses = { g: "Gryffindor", r: "Ravenclaw" }; w.items = { g: 3, r: 3, n: 3 };
  w.tick(); assert.equal(w.last(g, "pkwarp:found"), undefined); assert.equal(w.last(n, "pkwarp:found"), undefined); assert.equal(w.last(r, "pkwarp:found").name, "หอเรเวนคลอ");
  for (const p of [g, r, n]) p.position = { x: 0, y: 0, z: 95 };
  assert.equal(w.open(g).total, 2); assert.ok(!ids(w.open(g)).includes("rav")); assert.ok(!ids(w.open(n)).includes("rav")); assert.equal(w.open(r).total, 3); assert.equal(w.open(r).found, 1);
  const adm = w.join("adm"); w.admins.add("adm"); w.act(adm, "settings", { testAll: true });
  assert.equal(w.open(g).total, 2); assert.equal(w.open(g).found, 2); assert.equal(w.go(g, "rav").msg, "ไม่พบสถานที่นี้แล้ว"); assert.equal(w.items.g, 3);
  assert.equal(w.api.isUnlocked(g, "rav"), false); assert.equal(w.api.isUnlocked(r, "rav"), true);
});
test("ย้ายบ้านแล้วเปลี่ยนทันที ที่เคยค้นพบหายไป · แอดมินไปได้ทุกบ้านแต่ต้องค้นพบและใช้ผงฟลู", () => {
  const w = boot(), r = w.join("r", 200000); w.houses.r = "Ravenclaw"; w.items.r = 2; w.tick(); r.position = { x: 0, y: 0, z: 95 }; w.open(r);
  w.houses.r = "Slytherin"; assert.equal(w.go(r, "rav").ok, false); assert.ok(!ids(w.last(r, "pkwarp:list")).includes("rav"));
  const a = w.join("a", 0); w.admins.add("a"); w.items.a = 1; assert.equal(w.open(a).places.find((x) => x.id === "rav").state, "lock"); assert.match(w.go(a, "rav").msg, /ยังไม่ค้นพบ/);
  a.position = { x: 200000, y: 0, z: 95 }; w.tick(); a.position = { x: 0, y: 0, z: 95 }; w.open(a); w.go(a, "rav"); assert.equal(w.items.a, 0);
  const v = boot({ dorm: false }), x = v.join("x"); assert.equal(v.open(x).total, 2, "ไม่มีระบบบ้าน = ซ่อนเตาเฉพาะบ้าน");
});
test("แอดมินตั้งเฉพาะบ้าน ค่าผิดกลับเป็นทุกบ้าน ไม่มีสิทธิ์แก้ไม่ได้ · ไม่มีช่องราคา", () => {
  const w = boot(), a = w.join("a"), z = w.join("z"); w.admins.add("a");
  w.act(a, "plSet", { id: "hog", house: "Hufflepuff", price: 99 }); const s = w.page.state(a, {}); const p = s.places.find((x) => x.id === "hog");
  assert.equal(p.house, "Hufflepuff"); assert.equal(p.price, 50); assert.equal(s.houses.length, 4); assert.equal(s.dorm, true);
  assert.ok(!ids(w.open(z)).includes("hog")); assert.ok(w.act(z, "plSet", { id: "hog", house: "" }).error);
  w.act(a, "plSet", { id: "hog", house: "constructor" }); assert.equal(w.page.state(a, {}).places.find((x) => x.id === "hog").house, "");
  w.act(a, "plAdd", { name: "ใหม่" }); assert.equal(w.page.state(a, {}).places.find((x) => x.name === "ใหม่").house, "");
});
test("ข้อมูลเดิม 1.0.0 อยู่ครบหลังอัปเดต และผูกกับบัญชี", () => {
  const w = boot(), a = w.join("a", 100000); w.tick(); w.fire("resourceStop", KEY);
  const v = boot({ root: w.root }), b = v.join("other"); v.join("a"); const a2 = v.all.at(-1); assert.notEqual(a2.id, a.id);
  assert.equal(v.open(a2).places.find((x) => x.id === "hog").state, "ok"); assert.equal(v.open(b).places.find((x) => x.name === "???").state, "lock");
});
test("/checkfloo ตอบในแชท", () => {
  const w = boot(), a = w.join("a"); w.items.a = 4; w.houses.a = "Gryffindor"; w.fire("chatCommand", a, "/checkfloo", "checkfloo", []);
  assert.match(a.chat[0], /v1\.3\.0 - powder item: OK - you have 4/); assert.match(a.chat[1], /Gryffindor - places you can see: 2/); assert.match(a.chat[2], /5 m .*house system: OK/);
  w.fire("chatCommand", a, "hi", "other", []); assert.equal(a.chat.length, 3);
  const v = boot({ bag: false, dorm: false }), b = v.join("b"); v.fire("chatCommand", b, "", "checkfloo"); assert.match(b.chat[0], /FAIL/);
});

test("เตาผงฟลู (Alt): ตั้งต้นปิด เปิดทีละสถานี เฉพาะแอดมิน และ /checkfloo", () => {
  const w = boot(), a = w.join("a"), b = w.join("boss"); w.admins.add("boss");
  w.act(b, "stAdd", { look: "label", name: "เสา" }); const L = () => w.last(a, "pkwarp:stations").list;
  assert.deepEqual(L().map((s) => s.alt), [false, false]);
  w.act(a, "stSet", { id: "s1", floo: true }); assert.equal(L()[0].alt, false);
  w.act(b, "stSet", { id: "s1", floo: true }); assert.deepEqual(L().map((s) => s.alt), [true, false]);
  w.act(b, "stSet", { id: "s1", name: "เตาใหม่" }); assert.equal(L()[0].alt, true);
  assert.ok(w.open(a)); a.chat.length = 0; w.fire("chatCommand", a, "", "checkfloo"); assert.match(a.chat.join("|"), /v1\.3\.0.*Fireplaces \(Alt\): 1 of 2 stations - nearest: 0\.0 m, key Alt/);
  w.act(b, "stSet", { id: "s1", floo: false }); assert.equal(L()[0].alt, false);
});
