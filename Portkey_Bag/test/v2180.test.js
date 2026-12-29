// เทส Portkey_Bag v2.18.0 (ผล พลังงาน / แก้พิษ · itemCmds / setItemCmds · บอก sixski-hud ไม่หักมานาหลังใช้ไอเท็ม): node Portkey_Bag/test/v2180.test.js
// จำลองเซิร์ฟด้วย vm · DATA_DIR ชี้ไปโฟลเดอร์ชั่วคราว ไม่แตะข้อมูลจริง
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.stack.split("\n").slice(0, 2).join(" ")); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const yes = (c, m) => { if (!c) throw new Error(m || "not true"); };

// data = ไฟล์ข้อมูลเดิมบนเซิร์ฟ (ก่อนอัปเดต) { "shops.json": {...}, ... }
function world(data = {}, opts = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bag2-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const dataDir = path.join(tmp, "data", "Portkey_Bag");
  if (Object.keys(data).length) { fs.mkdirSync(dataDir, { recursive: true }); for (const [f, v] of Object.entries(data)) fs.writeFileSync(path.join(dataDir, f), JSON.stringify(v)); }
  const client = {}, logs = [], adminLog = [], players = [], pageEvents = [], pages = [], released = [], held = [];
  const host = {
    registerPage: (d) => { pages.push(d); return true; }, can: () => true, log: (type, a, tg, d) => adminLog.push({ type, d }), notify: () => {}, sidOf: (p) => p.id + 100,
    findPlayer: (sid) => players.find((p) => p.id + 100 === Number(sid)) || null, outranks: () => true, pageEvent: (p, id, ev, d) => pageEvents.push([ev, d]),
    release: (p) => released.push(p.id), hold: (p, o) => held.push([p.id, o]), refreshPage: () => {}, registerPerms: () => {}, menuKey: () => "home",
  };
  const exportsMap = { "sixski-admin": host, ...(opts.exports || {}) };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: (f) => { f(); return 0; }, clearTimeout: () => {}, Date, Math, JSON,
    Events: { on: () => {}, onClient: (n, f) => { client[n] = f; }, emit: () => {} },
    Exports: { get: (r) => { if (!(r in exportsMap)) throw new Error("no " + r); return exportsMap[r]; }, register: (n, v) => { ctx.__api = v; }, set: () => {} },
    PlayerManager: { getAll: () => players },
    Character: { create: () => ({ setVirtualWorld() {} }), destroy: () => {}, isAllowed: () => true },
  };
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  const mkP = (id, at = { x: 0, y: 0, z: 0 }, extra = {}) => { const out = []; const p = { id, nickname: "P" + id, accountId: "acc" + id, location: () => ({ ...at, yaw: 0, areaId: "Overland" }), emit: (e, d) => out.push([e, JSON.parse(d)]), clearProp() {}, ...extra }; p.out = out; players.push(p); return p; };
  const run = (code) => vm.runInContext(code, ctx);
  return { ctx, client, logs, adminLog, mkP, run, api: () => ctx.__api, pageEvents, pages, released, held, dataDir };
}

function mk(withAll = true) {
  const calls = [], exports = {};
  if (withAll) {
    exports["rp-needs"] = { add: (p, stat, n) => calls.push(["needs", p.id, stat, n]), get: () => ({}) };
    exports["sixski-hud"] = { addMana: (p, n) => { calls.push(["mana", p.id, n]); return 50; }, skipCast: (p, ms, why) => calls.push(["skip", p.id, ms, why]) };
    exports.Portkey_Treasure = { cure: (p) => { calls.push(["cure", p.id]); return true; } };
  }
  const w = world({ "items.json": { tonic: { label: "ยาบำรุง", weight: 1, maxStack: 10, category: "food", cmds: [] } } }, { exports });
  w.calls = calls;
  w.p = w.mkP(1);
  w.give = (n = 1) => w.api().give(w.p, "tonic", n);
  w.use = () => w.run('runCmd(PlayerManager.getAll()[0], "tonic", "")');
  w.n = () => w.api().count(w.p, "tonic");
  return w;
}

t("cleanEffect: energy (−100..100, 0 = ทิ้ง) · cure ไม่มีค่า", () => {
  const w = mk(); const ce = w.run("cleanEffect");
  eq(ce({ type: "energy", amount: 30.9 }), { type: "energy", amount: 30 });
  eq(ce({ type: "energy", amount: 999 }), { type: "energy", amount: 100 });
  eq(ce({ type: "energy", amount: 0 }), null);
  eq(ce({ type: "cure", junk: 5 }), { type: "cure" });
});

t("setItemCmds / itemCmds: ตั้งผ่านตัวตรวจเดียวกับหน้าแอดมิน · บันทึกลงไฟล์ · ไม่มีไอเท็ม = false/null · withCat รวมคำสั่งหมวด", () => {
  const w = mk(), A = w.api();
  eq(A.itemCmds("nope"), null);
  eq(A.setItemCmds("nope", []), false);
  eq(A.itemCmds("tonic"), []);
  yes(A.setItemCmds("tonic", [{ id: "drink", name: "ดื่ม", effects: [{ type: "heal", amount: 400 }, { type: "energy", amount: 10 }, { type: "cure" }, { type: "bogus!" }], consume: 1 }], "Portkey_Potion"));
  const c = A.itemCmds("tonic");
  eq(c.map((x) => [x.id, x.name, x.effects.map((e) => e.type), x.consume, x.closeBag]), [["drink", "ดื่ม", ["heal", "energy", "cure"], 1, true]]);
  c[0].name = "แก้เล่น"; eq(A.itemCmds("tonic")[0].name, "ดื่ม", "returns a copy");
  const saved = JSON.parse(fs.readFileSync(path.join(w.dataDir, "items.json"), "utf8"));
  eq(saved.tonic.cmds[0].name, "ดื่ม");
  yes(w.adminLog.some((x) => x.type === "itemCmds" && x.d.by === "Portkey_Potion"), JSON.stringify(w.adminLog));
  // คำสั่งของหมวด
  w.run('settings.categories.find((c) => c.id === "food").cmds = [{ id: "s", name: "ชิม", effects: [], consume: 0, cooldown: 0, closeBag: true }]');
  eq(A.itemCmds("tonic").length, 1);
  eq(A.itemCmds("tonic", true).map((x) => x.name), ["ดื่ม", "ชิม"]);
  // items() มีคำอธิบาย
  yes("desc" in A.items().find((x) => x.id === "tonic"));
});

t("ใช้ไอเท็ม: พลังงานไป rp-needs · แก้พิษเรียก Portkey_Treasure · บอก sixski-hud ไม่หักมานา (ท่าดื่ม 2.5 วิ = 4 วิ)", () => {
  const w = mk(), A = w.api();
  A.setItemCmds("tonic", [{ id: "drink", name: "ดื่ม", effects: [{ type: "anim", clips: ["/Game/A/Drink.Drink"], prop: "", seconds: 2.5 }, { type: "mana", amount: 30 }, { type: "energy", amount: 15 }, { type: "cure" }], consume: 1 }]);
  w.give(2);
  yes(w.use());
  eq(w.n(), 1);
  eq(w.calls, [["skip", 1, 4000, "ยาบำรุง"], ["mana", 1, 30], ["needs", 1, "energy", 15], ["cure", 1]]);
  // ไม่มีท่า = 1.5 วิ
  A.setItemCmds("tonic", [{ id: "u", name: "ใช้", effects: [{ type: "heal", amount: 5 }], consume: 1 }]);
  w.calls.length = 0; yes(w.use());
  eq(w.calls[0], ["skip", 1, 1500, "ยาบำรุง"]);
});

t("ระบบอื่นไม่ได้เปิด: ใช้ได้ ไม่พัง เตือนครั้งเดียว · fxReady บอกแก้พิษ", () => {
  const w = mk(false), A = w.api();
  A.setItemCmds("tonic", [{ id: "u", name: "ใช้", effects: [{ type: "energy", amount: 5 }, { type: "cure" }], consume: 1 }]);
  w.give(3); yes(w.use()); yes(w.use());
  eq(w.n(), 1);
  eq(w.logs.filter((l) => /Portkey_Treasure is not running/.test(l)).length, 1, w.logs.join("\n"));
  eq(w.logs.filter((l) => /rp-needs is not running/.test(l)).length, 1);
  eq(w.run("extState")(w.p).fxReady, { needs: false, mana: false, cure: false });
  eq(mk().run("extState")(mk().mkP(2)).fxReady, { needs: true, mana: true, cure: true });
});

t("sixski-hud รุ่นเก่า (ไม่มี skipCast): ใช้ไอเท็มได้ปกติ", () => {
  const calls = [];
  const w = world({ "items.json": { tonic: { label: "ยา", weight: 1, maxStack: 10, category: "food", cmds: [{ id: "u", name: "ใช้", effects: [{ type: "mana", amount: 9 }], consume: 1 }] } } }, { exports: { "sixski-hud": { addMana: (p, n) => calls.push(n) } } });
  const p = w.mkP(1); w.api().give(p, "tonic", 1);
  yes(w.run('runCmd(PlayerManager.getAll()[0], "tonic", "")'));
  eq(calls, [9]);
});

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
