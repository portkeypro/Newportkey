// v2.6.2 กันโกง: รหัสไอเท็มแปลก (__proto__ constructor ...) · ส่งคำสั่งถี่ · แจ้งระบบเฝ้าระวังของ sixski-admin
// รัน: node Portkey_Bag/test/anticheat.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };

function world(opts = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bagac-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const base = [], reports = [], rates = [], errors = [], handlers = {};
  const host = {
    registerPage: () => true, can: () => true, log: () => {}, notify: () => {}, sidOf: (p) => p.id + 100,
    findPlayer: (sid) => base.find((p) => p.id + 100 === Number(sid)) || null, outranks: () => true,
    pageEvent: () => {}, release: () => {}, hold: () => {}, refreshPage: () => {}, registerPerms: () => {}, menuKey: () => "home",
    bySid: (sid) => { const p = base.find((x) => x.id + 100 === Number(sid)); return p ? { player: p, sid, name: p.nickname, accountId: p.accountId } : null; },
  };
  if (opts.guard) { host.report = (p, what, o) => { reports.push([p.nickname, what, o]); return { score: 0 }; }; host.rate = (p, name, max, ms) => { rates.push([name, max, ms]); return opts.rateOk !== false; }; }
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"),
    console: { log() {}, warn() {}, error: (m) => errors.push(String(m)) },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: (f) => { f(); return 0; }, clearTimeout: () => {}, Date, Math, JSON,
    Events: { on: () => {}, onClient: (n, f) => { handlers[n] = f; }, emit: () => {} },
    Exports: { get: (r) => { if (r !== "sixski-admin") throw new Error("no " + r); return host; }, register: (n, v) => { ctx.__api = v; }, set: () => {} },
    PlayerManager: { getAll: () => base.slice() },
    Character: { create: () => ({ setVirtualWorld() {} }), destroy: () => {}, isAllowed: () => true },
  };
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  vm.runInContext("startUp()", ctx);
  const mkP = (id) => { const p = { id, nickname: "P" + id, accountId: "acc" + id, location: () => ({ x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }), emit() {}, sendChat() {}, clearProp() {} }; base.push(p); return p; };
  return { mkP, api: () => ctx.__api, h: handlers, reports, rates, errors, ctx };
}
const firstItem = () => Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, "defaults", "items.json"), "utf8")))[0];

t("__proto__ / constructor / ตัวเลข ไม่ผ่าน และแจ้งเฝ้าระวัง 3 คะแนน", () => {
  const w = world({ guard: true }); const a = w.mkP(1), b = w.mkP(2);
  for (const id of ["__proto__", "constructor", "toString", 5, null, "x".repeat(200)]) w.h["pkbag:give"](a, { itemId: id, sid: 102, qty: 1 });
  eq(w.reports.length, 6, "6 reports");
  eq(w.reports.every((r) => r[2].pts === 3 && r[2].res === "Portkey_Bag"), true);
  const acc = w.ctx.__api; // api ยังทำงาน
  eq(typeof acc.count(b, firstItem()), "number");
  eq(Object.keys(JSON.parse(JSON.stringify(acc.items ? {} : {}))).length, 0);
});
t("constructor ทำให้ข้อมูลกระเป๋าเสียไม่ได้ (แม้เรียก api ตรง ๆ)", () => {
  const w = world({ guard: true }); const a = w.mkP(1);
  const r = w.api().give(a, "constructor", 1);
  eq(!!(r && r.ok), false, "give constructor refused");
  eq(w.api().take(a, "constructor", 1), false, "take constructor refused");
  eq(w.api().take(a, "__proto__", 1), false);
});
t("ของปกติยังให้ / ทิ้งได้", () => {
  const w = world({ guard: true }); const a = w.mkP(1), b = w.mkP(2); const id = firstItem();
  eq(w.api().give(a, id, 2).ok, true);
  w.h["pkbag:give"](a, { itemId: id, sid: 102, qty: 1 });
  eq(w.api().count(b, id), 1, "ผู้รับได้ 1");
  w.h["pkbag:drop"](a, { itemId: id, qty: 1 });
  eq(w.api().count(a, id), 0, "ทิ้งแล้วเหลือ 0");
  eq(w.reports.length, 0, "ไม่มีแจ้งเตือน");
});
t("ใช้ api.rate ของ sixski-admin ด้วยเกณฑ์ต่อคำสั่ง · ถูกจำกัด = ไม่ทำ", () => {
  const w = world({ guard: true, rateOk: false }); const a = w.mkP(1), b = w.mkP(2); const id = firstItem();
  w.api().give(a, id, 1);
  w.h["pkbag:give"](a, { itemId: id, sid: 102, qty: 1 });
  eq(w.rates[0], ["pkbag:give", 10, 10000]);
  eq(w.api().count(b, id), 0, "ไม่ได้ให้");
});
t("ไม่มี sixski-admin 1.10: จำกัดเองและเขียน console", () => {
  const w = world({ guard: false }); const a = w.mkP(1); const id = firstItem();
  w.api().give(a, id, 9);
  for (let i = 0; i < 25; i++) w.h["pkbag:drop"](a, { itemId: id, qty: 0 });
  eq(w.errors.filter((e) => /WATCH P1: ส่ง "pkbag:drop" ถี่ผิดปกติ/.test(e)).length, 1, w.errors.join("|"));
  w.h["pkbag:fav"](a, { itemId: "__proto__" });
  eq(w.errors.some((e) => /WATCH P1: ส่งรหัสไอเท็มผิดรูปแบบ/.test(e)), true);
});
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
