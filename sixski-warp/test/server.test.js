// เทส v1.4.0 เซิร์ฟจำลอง: ใช้ผงฟลู คืนเมื่อไม่สำเร็จ เฉพาะบ้าน ระยะค้นพบ
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("fs"), os = require("os"), path = require("path"), vm = require("vm");
const SRC = path.join(__dirname, ".."), KEY = "sixski-warp";
function boot({ settings, stations, pins, found, flames, raw, bag = true, tp = "id", dorm = true, root } = {}) {
  root = root || fs.mkdtempSync(path.join(os.tmpdir(), "warp-"));
  const res = path.join(root, "resources", KEY), data = path.join(root, "data", KEY);
  fs.mkdirSync(path.join(res, "server"), { recursive: true }); fs.mkdirSync(data, { recursive: true });
  fs.copyFileSync(path.join(SRC, "package.json"), path.join(res, "package.json"));
  fs.copyFileSync(path.join(SRC, "server", "areas.js"), path.join(res, "server", "areas.js"));
  const P = (id, x, o = {}) => ({ id, name: o.name || id, icon: "📍", cat: "🏰 ปราสาท", x, y: 0, z: 95, areaId: "Overland", order: 0, price: 50, start: false, on: true, ...o });
  const put = (f, v) => { const n = path.join(data, f); if (!fs.existsSync(n)) fs.writeFileSync(n, JSON.stringify(v)); };
  fs.writeFileSync(path.join(res, "server", "flames.json"), flames ? JSON.stringify(flames) : fs.readFileSync(path.join(SRC, "server", "flames.json")));
  const F = (id, x, o = {}) => ({ id, name: o.name || id, look: "label", labelCm: 130, x, y: 0, gz: 0, areaId: "Overland", floo: true, cat: "ในปราสาท", house: "", on: true, ...o });
  const S1 = { name: "🔥 เตากลาง" }, D = [F("s1", 0, S1), F("hog", 100000, { name: "🏘️ ฮอกส์มี้ด", en: "Hogsmeade" }), F("rav", 200000, { name: "หอเรเวนคลอ", house: "Ravenclaw", cat: "หอพัก" })];
  if (found) put("found.json", found);
  put("stations.json", { list: stations ? stations(F, D) : D });
  put("places.json", { list: pins ? pins(P) : [], cats: ["🏰 ปราสาท", "🌲 ธรรมชาติ"] });
  if (!raw || settings) put("settings.json", raw ? settings : { net: 1, rev: 2, ...settings });
  const w = { root, data, all: [], ev: {}, cl: {}, page: null, logs: [], houses: {}, admins: new Set(), items: {}, defs: {}, ensured: 0, hasBag: bag, hasDorm: dorm, tp, api: null, later: [], ticks: [] };
  const host = { registerPerms() {}, registerPage(p) { w.page = p; }, unregisterPage() {}, refreshPage() {}, badgeChanged: () => { w.badges = (w.badges || 0) + 1; }, can: (p, k) => w.admins.has(p.nickname) && k.startsWith(KEY), log: (...a) => w.logs.push(a) };
  const B = { ensureItem(id, d) { w.ensured++; if (!w.defs[id]) w.defs[id] = d; return true; }, item: (id) => w.defs[id] || null, count: (p) => w.items[p.nickname] || 0,
    take(p, id, n) { if ((w.items[p.nickname] || 0) < n) return false; w.items[p.nickname] -= n; return true; }, give(p, id, n) { if (w.full) return { ok: false }; w.items[p.nickname] = (w.items[p.nickname] || 0) + n; return { ok: true }; } };
  const ctx = {
    require: (n) => (n.startsWith("./") ? require(path.join(SRC, "server", n)) : require(n)), Imports: { get: () => ({ characters: { active: (p) => (p.char ? { id: p.char } : null) } }) }, console: { log() {}, warn() {}, error() {} }, __dirname: path.join(res, "server"), process,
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
    const p = { id: ++n, nickname: name, accountId: "acc-" + name, position: { x, y: 0, z }, sent: [], chat: [], map: null, setFastTravelEnabled(v) { p.map = v; }, emit(e, d) { p.sent.push([e, JSON.parse(d)]); }, sendChat(t) { p.chat.push(t); },
      teleport(a, b, c) { if (w.tp === "throw") { delete p.position; Object.defineProperty(p, "position", { get: () => ({ x: 0, y: 0, z: 95 }), set() { throw new Error("no"); }, configurable: true }); throw new Error("x"); } if (w.tp === "zero") return 0; p.position = { x: a, y: b, z: c }; return w.tp === "void" ? undefined : ++req; } };
    if (w.ft !== undefined) p.fastTravel = (n) => { p.ft = n; return w.ft ? ++req : 0; }; w.all.push(p); return p;
  };
  w.tick = () => w.ticks.find((t) => t[1] === 1000)[0]();
  w.last = (p, e) => (p.sent.filter((x) => x[0] === e).at(-1) || [])[1];
  w.open = (p, id = "s1") => { p.sent.length = 0; w.cl["pkwarp:open"](p, JSON.stringify({ id })); return w.last(p, "pkwarp:list"); };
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
  const l = w.open(a); assert.equal(l.powder, 2); assert.equal(l.money, undefined); assert.equal(l.places.find((x) => x.id === "hog").name, "ฮอกส์มี้ด"); assert.deepEqual([...l.cats], ["ในปราสาท"]); assert.equal(l.places[0].cat, "ในปราสาท");
  assert.equal(l.places.find((x) => x.id === "s1").state, "here");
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
  for (const tp of ["zero", "throw"]) { const w = boot({ settings: { testAll: true }, tp }), a = w.join("a"); w.items.a = 1; w.open(a); assert.match(w.go(a, "hog").msg, /ผงฟลูยังอยู่ครบ/); assert.equal(w.items.a, 1); }
  for (const st of [1, 2, 3, 4, 5]) { const w = boot({ settings: { testAll: true } }), a = w.join("a"); w.items.a = 1; w.open(a); w.go(a, "hog"); assert.equal(w.items.a, 0);
    w.fire("playerTeleportCompleted", a, w.req(), st); w.fire("playerTeleportCompleted", a, w.req(), st); w.fire("playerTeleportCompleted", a, w.req(), st); assert.equal(w.items.a, 1); assert.equal(w.last(a, "pkwarp:notify").ok, false); }
  const w = boot({ settings: { testAll: true } }), a = w.join("a"), b = w.join("b"); w.items.a = 1; w.open(a); w.go(a, "hog");
  w.fire("playerTeleportCompleted", b, w.req(), 4); w.fire("playerTeleportCompleted", a, 999, 4); assert.equal(w.items.a, 0, "ผลของคนอื่นหรือการย้ายอื่นไม่คืน");
  w.full = true; w.fire("playerTeleportCompleted", a, w.req(), 4); w.fire("playerTeleportCompleted", a, w.req(), 4); assert.match(w.last(a, "pkwarp:notify").msg, /แจ้งทีมงาน/);
  const v = boot({ settings: { testAll: true }, tp: "void" }), c = v.join("c"); v.items.c = 1; v.open(c); assert.equal(v.go(c, "hog").msg, "ถึงฮอกส์มี้ดแล้ว");
});
test("รอเวลา อยู่ไกล อยู่ที่นี่แล้ว ไม่เสียผงฟลู", () => {
  const w = boot({ settings: { testAll: true } }), a = w.join("a"); w.items.a = 5; w.open(a);
  assert.equal(w.go(a, "s1").msg, "คุณอยู่ที่นี่แล้ว"); w.go(a, "hog"); a.position = { x: 0, y: 0, z: 95 }; w.open(a); assert.match(w.go(a, "hog").msg, /^รออีก \d วินาที/);
  a.position = { x: 5000, y: 0, z: 95 }; assert.equal(w.go(a, "hog").msg, "อยู่ไกลเตาผงฟลูเกินไป"); assert.equal(w.items.a, 4);
  w.act(Object.assign(w.join("adm"), w.admins.add("adm") && {}), "stSet", { id: "s1", on: false }); a.position = { x: 0, y: 0, z: 95 }; assert.equal(w.go(a, "hog").msg, "เตานี้ปิดอยู่"); assert.ok(w.last(a, "pkwarp:done"), "ปิดหน้าต่างให้");
});
test("ระยะค้นพบ 5 ม. คนละชั้นไม่นับ · ปรับค่าเก่าครั้งเดียว", () => {
  const w = boot({ settings: { discoverM: 15, rev: 1 } }); w.flush();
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
test("ย้ายบ้านแล้วเปลี่ยนทันที · แอดมินเห็นทุกเตาตั้งแต่แรกแต่ใช้ผงฟลู", () => {
  const w = boot(), r = w.join("r", 200000); w.houses.r = "Ravenclaw"; w.items.r = 2; w.tick(); r.position = { x: 0, y: 0, z: 95 }; w.open(r);
  w.houses.r = "Slytherin"; assert.equal(w.go(r, "rav").ok, false); assert.ok(!ids(w.last(r, "pkwarp:list")).includes("rav"));
  const a = w.join("a", 0); w.admins.add("a"); w.items.a = 1; const l = w.open(a); assert.deepEqual([l.places.map((x) => x.state).sort().join(), l.free], ["here,ok,ok", false]);
  w.go(a, "rav"); assert.equal(w.items.a, 0); assert.equal(a.position.x, 200000);
  a.position = { x: 100000, y: 0, z: 95 }; a.sent.length = 0; w.tick(); assert.equal(w.last(a, "pkwarp:found"), undefined, "แอดมินไม่โดนแจ้งค้นพบ");
  const v = boot({ dorm: false }), x = v.join("x"); assert.equal(v.open(x).total, 2, "ไม่มีระบบบ้าน = ซ่อนเตาเฉพาะบ้าน");
});
test("แอดมินตั้งเฉพาะบ้าน ค่าผิดกลับเป็นทุกบ้าน ไม่มีสิทธิ์แก้ไม่ได้", () => {
  const w = boot(), a = w.join("a"), z = w.join("z"); w.admins.add("a"); const S = (id) => w.page.state(a, {}).stations.find((x) => x.id === id);
  w.act(a, "stSet", { id: "hog", house: "Hufflepuff", cat: "หอพัก", start: true }); assert.deepEqual([S("hog").house, S("hog").cat, S("hog").start], ["Hufflepuff", "หอพัก", true]);
  assert.ok(!ids(w.open(z)).includes("hog")); assert.ok(w.act(z, "stSet", { id: "hog", house: "" }).error);
  w.act(a, "stSet", { id: "hog", house: "constructor", cat: "มั่ว" }); assert.deepEqual([S("hog").house, S("hog").cat], ["", "หอพัก"]);
  assert.equal(w.open(z).places.find((x) => x.id === "hog").state, "ok", "ปลดล็อกตั้งแต่แรก");
});
test("ข้อมูลเดิม 1.0.0 อยู่ครบหลังอัปเดต และผูกกับบัญชี", () => {
  const w = boot(), a = w.join("a", 100000); w.tick(); w.fire("resourceStop", KEY);
  const v = boot({ root: w.root }), b = v.join("other"); v.join("a"); const a2 = v.all.at(-1); assert.notEqual(a2.id, a.id);
  assert.equal(v.open(a2).places.find((x) => x.id === "hog").state, "ok"); assert.equal(v.open(b).places.find((x) => x.name === "???").state, "lock");
});
test("/checkfloo ตอบในแชท ผู้เล่นไม่เห็นจำนวนเสา", () => {
  const w = boot({ stations: (F, D) => [...D, F("post", 300, { floo: false })], pins: (P) => [P("pin", 5000)] }), a = w.join("a"); w.items.a = 4; w.houses.a = "Gryffindor"; w.tick(); w.fire("chatCommand", a, "/checkfloo", "checkfloo", []);
  assert.match(a.chat[0], /v1\.8\.0 - powder item: OK - you have 4/); assert.match(a.chat[1], /Gryffindor - fireplaces you can see: 2 - walked to: 1/); assert.match(a.chat[2], /5 m .*house system: OK - game map travel for you: OFF/); assert.match(a.chat[3], /Fireplaces \(Alt\): 3 - nearest: 0\.0 m \(height 0\.0 m\), key Alt/);
  w.fire("chatCommand", a, "hi", "other", []); assert.equal(a.chat.length, 6); assert.match(a.chat[4], /Last trip: none yet/); assert.match(a.chat[5], /Places: 3 approved, 0 waiting/);
  const s = w.join("s", 300); w.admins.add("s"); w.fire("chatCommand", s, "", "checkfloo"); assert.match(s.chat.join("|"), /staff: sees all.*travel for you: ON.*Alt\): 3 - admin posts \(F\): 1 - pinned places: 1 - nearest: 0\.0 m .*key F/);
  const v = boot({ bag: false, dorm: false }), b = v.join("b"); v.fire("chatCommand", b, "", "checkfloo"); assert.match(b.chat[0], /FAIL/);
});
const POST = { stations: (F, D) => [...D, F("post", 0, { floo: false, name: "เสา" })], pins: (P) => [P("pin", 50000, { name: "จุดฟาร์ม 1" })] };
test("เสาแอดมิน: ผู้เล่นไม่เห็นเสาและสถานที่ ใช้ไม่ได้ · แอดมินไปได้ทุกที่ ไม่ใช้ผงฟลู", () => {
  const w = boot(POST), a = w.join("a"), s = w.join("s"); w.admins.add("s"); for (const p of [a, s]) w.cl["pkwarp:hello"](p);
  assert.ok(!w.last(a, "pkwarp:stations").list.some((x) => x.id === "post")); assert.ok(w.last(s, "pkwarp:stations").list.some((x) => x.id === "post" && !x.alt));
  assert.equal(w.open(a, "post"), undefined); assert.match(w.last(a, "pkwarp:notify").msg, /เฉพาะแอดมิน/); w.items.a = 5; assert.equal(w.go(a, "pin").ok, false); assert.equal(a.position.x, 0);
  assert.ok(!ids(w.open(a)).includes("pin")); assert.equal(w.go(a, "pin").msg, "ไม่พบสถานที่นี้แล้ว"); assert.equal(w.items.a, 5);
  const l = w.open(s, "post"); assert.equal(l.free, true); assert.ok(["s1", "hog", "rav", "pin"].every((x) => ids(l).includes(x))); w.go(s, "pin"); assert.equal(s.position.x, 50000);
  s.position = { x: 0, y: 0, z: 95 }; assert.ok(!ids(w.open(s)).includes("pin"), "ที่เตาไปได้เฉพาะเตา");
  w.open(s, "post"); w.admins.delete("s"); assert.match(w.go(s, "hog").msg, /เฉพาะแอดมิน/, "ถอดยศกลางทาง");
});
test("แผนที่ของเกม: ผู้เล่นปิด แอดมินเปิด ยศเปลี่ยนแล้วตาม มีสวิตช์ ปิด resource คืนให้", () => {
  const w = boot(POST), a = w.join("a"), s = w.join("s"); w.admins.add("s"); for (const p of [a, s]) w.cl["pkwarp:hello"](p); assert.deepEqual([a.map, s.map], [false, true]);
  const five = () => w.ticks.filter((t) => t[1] === 5000).forEach((t) => t[0]());
  w.admins.add("a"); five(); assert.equal(a.map, true); assert.ok(w.last(a, "pkwarp:stations").list.some((x) => x.id === "post")); w.admins.delete("a"); five(); assert.equal(a.map, false);
  w.act(s, "settings", { mapTravel: true }); assert.equal(a.map, true); w.act(s, "settings", { mapTravel: false }); assert.equal(a.map, false); w.fire("resourceStop", KEY); assert.equal(a.map, true);
});
test("เตาของเกม: ให้เกมพาไป ไม่สำเร็จย้ายด้วยพิกัด ไม่ได้อีกคืนผงฟลู · เตาที่ถูกย้ายใช้พิกัด", () => {
  const o = { stations: (F, D) => [D[0], F("g", 100000, { ft: "FT_X" }), F("m", 150000, { ft: "FT_Y", moved: true })], settings: { testAll: true } };
  const w = boot(o); w.ft = true; const a = w.join("a"); w.items.a = 9; w.open(a); w.go(a, "g"); assert.equal(a.ft, "FT_X"); assert.equal(a.position.x, 0); w.fire("playerTeleportCompleted", a, w.req(), 4); assert.equal(w.items.a, 8, "ผลของการย้ายอีกแบบไม่เกี่ยว");
  w.fire("playerFastTravelCompleted", a, w.req(), 0); assert.equal(w.last(a, "pkwarp:notify").msg, "ถึงgแล้ว");
  const b = w.join("b"); w.items.b = 1; w.open(b); w.go(b, "g"); w.fire("playerFastTravelCompleted", b, w.req(), 2); assert.equal(b.position.x, 100000); assert.equal(w.items.b, 0); w.fire("playerTeleportCompleted", b, w.req(), 4); assert.equal(w.items.b, 1);
  const c = w.join("c"); w.items.c = 1; w.open(c); w.go(c, "m"); assert.equal(c.ft, undefined); assert.equal(c.position.x, 150000);
  w.ft = false; const d = w.join("d"); w.items.d = 1; w.open(d); w.go(d, "g"); assert.equal(d.position.x, 100000);
});
test("v1.5.1 เตาเดิมใกล้เตาของเกมให้เกมพาไป · ไกลใช้พิกัด · มีของวางโผล่ข้างหน้า · ลองวิธีถัดไปเอง · /checkfloo บอกผล", () => {
  const flames = [{ id: "FT_Z", name: "z", en: "Zed", cat: "ในปราสาท", house: "", x: 100500, y: 0, z: 670 }];
  const o = { flames, settings: { testAll: true, cooldownSec: 0 }, stations: (F, D) => [D[0], F("old", 100000, { ft: "FT_Z", moved: true, look: "npc", yaw: 90, en: "Zed" }), F("far", 150000, { ft: "FT_Z", moved: true }), F("npc", 200000, { look: "prop", yaw: 0 }), F("lab", 250000, { yaw: 90 })] };
  const w = boot(o); w.ft = true;
  const trip = (id) => { const p = w.join("p" + id); w.items["p" + id] = 1; w.open(p); w.go(p, id); return p; }, tp = (p, st) => w.fire("playerTeleportCompleted", p, w.req(), st), ft = (p, st) => w.fire("playerFastTravelCompleted", p, w.req(), st), last = (p) => { p.chat.length = 0; w.fire("chatCommand", p, "", "checkfloo"); return p.chat[4]; };
  const a = trip("old"); assert.equal(a.ft, "FT_Z"); assert.equal(a.position.x, 0); assert.match(last(a), /Zed - waiting/); ft(a, 0); assert.equal(w.last(a, "pkwarp:notify").msg, "ถึงoldแล้ว"); assert.equal(w.items.pold, 0); assert.match(last(a), /Zed - game trip: OK/);
  const b = trip("npc"); assert.equal(b.ft, undefined); assert.deepEqual([b.position.x, b.position.y], [200200, 0], "ห่างจากของที่วาง 2 ม."); tp(b, 4); assert.equal(b.position.x, 199800, "ข้างหน้าไม่ได้ = ข้างหลัง"); assert.equal(w.items.pnpc, 0); tp(b, 4); assert.equal(w.items.pnpc, 1); assert.match(w.last(b, "pkwarp:notify").msg, /ผงฟลูยังอยู่ครบ/); assert.match(last(b), /move: game refused \(4\) > move: game refused \(4\)/);
  const c = trip("far"); assert.equal(c.position.x, 150000); assert.equal(c.ft, undefined); tp(c, 4); assert.equal(c.ft, "FT_Z", "พิกัดไม่ได้ = ให้เกมพาไป"); ft(c, 0); assert.equal(w.items.pfar, 0);
  const d = trip("old"); ft(d, 3); assert.deepEqual([d.position.x, Math.round(d.position.y)], [100000, 200]); tp(d, 0); assert.equal(w.items.pold, 0); assert.match(last(d), /unknown place \(3\) > move: OK/);
  const e = trip("lab"); assert.deepEqual([e.position.x, e.position.y], [250000, 0], "ไม่มีของวาง = ตรงที่ปัก"); tp(e, 1); assert.equal(w.items.plab, 1, "มีการย้ายใหม่กว่า = คืน ไม่ลองซ้ำ"); assert.equal(e.position.x, 250000);
});
test("ไฟล์เตาของเกม: 84 จุด รหัสและชื่อไม่ซ้ำ หอพักครบ 4 บ้าน", () => {
  const f = JSON.parse(fs.readFileSync(path.join(SRC, "server", "flames.json"), "utf8")); assert.equal(f.length, 84);
  for (const k of ["id", "name"]) assert.equal(new Set(f.map((x) => x[k].toLowerCase())).size, 84); assert.deepEqual(f.filter((x) => x.house).map((x) => x.house).sort(), ["Gryffindor", "Hufflepuff", "Ravenclaw", "Slytherin"]);
  assert.ok(f.every((x) => x.name.length <= 30 && x.en && [x.x, x.y, x.z].every(Number.isFinite) && (x.cat === "หอพัก") === !!x.house));
});
test("ย้ายข้อมูลจาก 1.3.0: รวมเตาใกล้กัน โอนการค้นพบ ปิดโหมดทดสอบ สำรองไฟล์ ทำครั้งเดียว", () => {
  const f = JSON.parse(fs.readFileSync(path.join(SRC, "server", "flames.json"), "utf8")), H = f.find((x) => x.id === "FT_HW_GreatHall"), R = f.find((x) => x.id === "FT_HW_RavenclawCommonRoom");
  const at = (x, dx) => ({ x: x.x + dx, y: x.y, gz: x.z, floo: undefined, cat: undefined, house: undefined });
  const w = boot({ raw: true, settings: { testAll: true, rev: 2, useRangeM: 4 },
    stations: (F) => [F("near", 0, { ...at(H, 700), name: "เตาห้องอาหาร", look: "npc" }), F("far", 0, { ...at(H, 1500), name: "เสา" }), F("mine", 5000, { ...at(H, 9000), floo: true, name: "เตาฉัน" }), F("up", 0, { ...at(R, 0), gz: R.z + 900 })],
    pins: (P) => [P("hall", 0, { x: H.x + 200, y: H.y, z: H.z + 95 }), P("farm", 0, { x: 1, y: 1 }), P("rv", 0, { x: H.x + 9000, y: H.y, z: H.z + 95, house: "Ravenclaw" })],
    found: { byAcc: { "acc-a": { name: "a", ids: ["hall", "farm"] }, "acc-b": { name: "b", ids: ["farm"] } } } });
  w.flush(); const rd = (n) => JSON.parse(fs.readFileSync(path.join(w.data, n), "utf8")), L = rd("stations.json").list, S = (id) => L.find((x) => x.id === id);
  assert.equal(L.filter((x) => x.floo).length, 85); assert.equal(L.length, 87); assert.deepEqual([S("near").ft, S("near").name, S("near").floo, S("near").moved, S("near").cat], ["FT_HW_GreatHall", "เตาห้องอาหาร", true, true, "ในปราสาท"]);
  assert.ok(!S("far").floo && !S("up").floo && !S("g-FT_HW_GreatHall")); assert.deepEqual([S("mine").house, S("mine").cat], ["Ravenclaw", "หอพัก"]); assert.ok(L.every((x) => !("_by" in x)));
  assert.deepEqual(rd("found.json").byAcc["acc-a"].ids, ["near"]); assert.deepEqual(rd("found.json").byAcc["acc-b"].ids, []);
  assert.deepEqual([rd("settings.json").testAll, rd("settings.json").net, rd("settings.json").useRangeM], [false, 1, 4]); assert.equal(rd("backup-1.3.0/stations.json").list.length, 4); assert.deepEqual(rd("backup-1.3.0/found.json").byAcc["acc-a"].ids, ["hall", "farm"]);
  const b = w.join("boss"); w.admins.add("boss"); w.act(b, "stDel", { id: "g-FT_HW_Library" }); w.act(b, "settings", { testAll: true }); w.fire("resourceStop", KEY);
  const v = boot({ root: w.root, raw: true }), c = v.join("boss"); v.admins.add("boss"); const X = v.page.state(c, {}); assert.equal(X.settings.testAll, true, "ไม่ย้ายซ้ำ"); assert.equal(X.gone.map((x) => x.id).join(), "FT_HW_Library");
  assert.match(v.act(c, "flAdd", { ids: ["FT_HW_Library", "FT_HW_GreatHall", "มั่ว"] }), /1 จุด/); assert.equal(v.page.state(c, {}).gone.length, 0); assert.ok(v.act(c, "flAdd", { ids: ["FT_HW_Library"] }).error);
});
test("หลายจุดพร้อมกัน: ย้ายแบบ เปิดปิด ลบ เฉพาะแอดมิน และปิดหน้าต่างที่ค้าง", () => {
  const w = boot(POST), a = w.join("a"), s = w.join("s"); w.admins.add("s"); const S = () => w.page.state(s, {}).stations, K = (id) => S().find((x) => x.id === id);
  assert.ok(w.act(a, "stBulk", { ids: ["s1"], do: "del" }).error); assert.ok(w.act(s, "stBulk", { ids: [], do: "on" }).error); assert.ok(w.act(s, "stBulk", { ids: ["s1"], do: "constructor" }).error);
  w.act(s, "stBulk", { ids: ["post"], do: "floo" }); assert.deepEqual([K("post").floo, K("post").cat], [true, "ในปราสาท"]);
  w.open(a); a.sent.length = 0; w.act(s, "stBulk", { ids: ["s1", "hog"], do: "post" }); assert.ok(w.last(a, "pkwarp:done")); assert.ok(!K("s1").floo && !K("hog").floo);
  w.act(s, "stBulk", { ids: ["s1", "hog"], do: "off" }); assert.equal(K("hog").on, false); w.act(s, "stBulk", { ids: ["s1", "hog"], do: "on" }); assert.equal(K("hog").on, true);
  w.act(s, "stBulk", { ids: ["s1", "hog"], do: "del" }); assert.equal(S().length, 2);
  w.act(s, "stAdd", { look: "label", floo: true, name: "เตาใหม่" }); const n = S().find((x) => x.name === "เตาใหม่"); assert.deepEqual([n.floo, n.cat, n.on], [true, "เตาอื่น", true]);
});

// ================= v1.5.0 จุดบนแผนที่ =================
const area = (p) => p.sent.filter((x) => x[0] === "pkwarp:area").map((x) => x[1].th), pins = (w, p) => (w.last(p, "pkwarp:pins") || { list: [] }).list.map((x) => x.n);
const W2 = () => { const w = boot(); w.go2 = (p, r) => { w.cl["pkwarp:region"](p, { r }); w.tick(); w.tick(); }; w.char = (n, c, x) => { const p = w.join(n, x); p.char = c; return p; }; w.st = (p) => w.page.state(p, {}); return w; };
test("เจอที่ใหม่: รออนุมัติ ชื่อแนะนำ คนเจอ จุดแดง · อนุมัติแล้วคนที่เจอก่อนได้หมุดเลย กระดาษขึ้นตอนเข้าใหม่", () => {
  const w = W2(), a = w.char("a", 7, 5000), adm = w.char("adm", 9, -90000); w.admins.add("adm");
  w.go2(a, "HOG_GreatHall"); let l = w.st(adm).areas.filter((x) => x.st === "wait"); assert.equal(l.length, 1);
  assert.deepEqual([l[0].th, l[0].en, l[0].by, l[0].code, l[0].r, l[0].x], ["ห้องโถงใหญ่", "Great Hall", "a", "HOG_GreatHall", 0, 5000]); assert.equal(w.st(adm).areas[0].id, l[0].id, "ที่ใหม่อยู่บนสุด");
  assert.equal(w.page.badge(adm), 1); assert.equal(w.page.badge(a), 0, "ผู้เล่นไม่เห็นจุดแดง"); assert.ok(w.badges >= 1); assert.deepEqual(area(a), []); assert.deepEqual(pins(w, a), []);
  assert.match(w.act(a, "arSet", { id: l[0].id, st: "ok" }).error, /สิทธิ์/); assert.match(w.act(adm, "arSet", { id: l[0].id, st: "ok" }), /อนุมัติ "ห้องโถงใหญ่"/); assert.equal(w.page.badge(adm), 0);
  assert.deepEqual(pins(w, a), ["Great Hall"]); w.tick(); assert.deepEqual(area(a), [], "ยืนอยู่แล้วไม่เด้ง");
  w.go2(a, "HOG_Elsewhere"); w.go2(a, "HOG_GreatHall"); w.tick(); w.tick(); assert.deepEqual(area(a), ["ห้องโถงใหญ่"]); w.go2(a, "HOG_Elsewhere"); w.go2(a, "HOG_GreatHall"); assert.equal(area(a).length, 2);
  const b = w.char("b", 8, 0); w.go2(b, "OL_Other"); assert.deepEqual(pins(w, b), [], "ยังไม่เคยไป = ไม่เห็นหมุด"); assert.ok(!Object.keys(w.st(adm)).includes("byChar"));
  a.char = 70; w.tick(); w.tick(); w.go2(a, "HOG_Elsewhere"); assert.deepEqual(pins(w, a), ["Great Hall"], "ตัวละครใหม่ไปถึงเอง"); w.go2(a, "HOG_Elsewhere");
  a.char = 71; w.tick(); assert.deepEqual(pins(w, a), [], "สลับตัวละคร = หมุดของตัวนั้น");
});
test("แก้ชื่อ ปิดกระดาษ ปิดหมุด ไม่ใช้ เปิดกลับ และเซฟลงไฟล์", () => {
  const w = W2(), a = w.char("a", 7, 5000), adm = w.char("adm", 9, -90000); w.admins.add("adm"); w.go2(a, "HOG_SecretRoom2");
  const g = () => w.st(adm).areas.find((x) => x.code === "HOG_SecretRoom2"), id = g().id; assert.deepEqual([g().th, g().en], ["Secret Room 2", "Secret Room 2"]);
  w.act(adm, "arSet", { id, th: "ห้อง<b>ลับ", en: "Secret", st: "ok" }); assert.equal(g().th, "ห้องbลับ"); assert.deepEqual(pins(w, a), ["Secret"]);
  w.act(adm, "arSet", { id, pin: false }); assert.deepEqual(pins(w, a), []); w.act(adm, "arSet", { id, pin: true, paper: false }); assert.deepEqual(pins(w, a), ["Secret"]);
  w.go2(a, "HOG_X"); w.go2(a, "HOG_SecretRoom2"); assert.deepEqual(area(a), []);
  w.act(adm, "arSet", { id, st: "no" }); assert.deepEqual(pins(w, a), []); w.go2(a, "HOG_X"); w.go2(a, "HOG_SecretRoom2"); assert.equal(w.st(adm).areas.filter((x) => x.code === "HOG_SecretRoom2").length, 1, "ไม่ใช้แล้วไม่กลับมาเป็นที่ใหม่");
  assert.equal(w.api.inArea(a, id), null); w.act(adm, "arSet", { id, st: "ok" }); assert.equal(w.api.inArea(a, id), true); assert.match(w.act(adm, "arDel", { id }).error, /ไม่ใช้/);
  w.flush(); const f = JSON.parse(fs.readFileSync(path.join(w.data, "areas.json"), "utf8")); assert.equal(f.list[id].en, "Secret"); assert.ok(f.by.c7.includes(id));
});
test("จุดเริ่มต้น 3 ที่ใช้ระยะ · เกมส่งชื่อที่เดียวกันมา = ไม่ขึ้นซ้ำ · ปักจุดเอง ระยะ ลบ", () => {
  const w = W2(), adm = w.char("adm", 9, 0), a = w.char("a", 7, 0); w.admins.add("adm"); const S = () => w.st(adm).areas;
  assert.deepEqual(S().map((x) => x.id).sort(), ["clocktower", "greenhouse", "library"]); assert.equal(w.api.areas().length, 3);
  a.position = { x: 348800, y: -468560, z: -85504 }; w.go2(a, "HOG_Library"); assert.deepEqual(area(a), ["ห้องสมุด"]); assert.equal(S().length, 3); assert.equal(S().find((x) => x.id === "library").code, "HOG_Library"); assert.equal(w.api.inArea(a, "library"), true);
  a.position = { x: 348700 + 2600, y: -468560, z: -85504 }; w.tick(); assert.equal(w.api.inArea(a, "library"), true, "ยืนตรงขอบไม่กระพริบ"); a.position.x += 400; w.tick(); assert.equal(w.api.inArea(a, "library"), false);
  adm.position = { x: 10, y: 0, z: 95 }; assert.match(w.act(adm, "arAdd", { th: "ริมน้ำ" }), /เพิ่ม/); const m = S().find((x) => x.th === "ริมน้ำ"); assert.match(w.act(adm, "arSet", { id: m.id, r: 0 }).error, /1 ม/); w.act(adm, "arSet", { id: m.id, r: 40 }); w.tick(); assert.deepEqual(area(adm), ["ริมน้ำ"]);
  adm.position = { x: 90000, y: 0, z: 95 }; w.act(adm, "arSet", { id: m.id, here: true }); assert.equal(S().find((x) => x.id === m.id).x, 90000); w.act(adm, "arDel", { id: m.id }); assert.equal(S().length, 3); assert.deepEqual(pins(w, adm), []);
  assert.equal(w.act(adm, "arSet", { id: "__proto__", st: "ok" }).error, "ไม่พบสถานที่นี้");
});
test("รหัสแปลก ยังไม่เลือกตัวละคร และการยิงถี่ ไม่ทำให้รายการรก", () => {
  const w = W2(), adm = w.char("adm", 9, 0), n = w.join("n", 0), a = w.char("a", 7, 0); w.admins.add("adm");
  w.go2(n, "HOG_New"); for (const r of ["", "None", "<img src=x>", "ก", "x".repeat(99), null, {}]) w.go2(a, r); assert.equal(w.st(adm).areas.length, 3);
  for (let i = 0; i < 10; i++) w.go2(a, "HOG_Spam" + String.fromCharCode(65 + i)); assert.equal(w.st(adm).areas.length, 4, "คนเดียวเจอที่ใหม่ได้ไม่ถี่กว่า 3 วินาที");
  a.location = () => ({ position: { x: 0, y: 0, z: 95 }, areaId: "Overland", regionId: "HOG_SpamA" }); w.tick(); w.tick(); w.fire("chatCommand", a, "/checkfloo", "checkfloo"); assert.match(a.chat.at(-1), /game area here: HOG_SpamA/);
  w.fire("playerDisconnect", a); w.tick();
});
