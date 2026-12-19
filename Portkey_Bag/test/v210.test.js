// เทส Portkey_Bag v2.1.0 (น้ำหนักเลขเต็ม · สแตค · API ให้ Portkey_Shop): node Portkey_Bag/test/v210.test.js
// จำลองเซิร์ฟด้วย vm · DATA_DIR ชี้ไปโฟลเดอร์ชั่วคราว ไม่แตะข้อมูลจริง
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.stack.split("\n").slice(0, 2).join(" ")); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const yes = (c, m) => { if (!c) throw new Error(m || "not true"); };

function world(data = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bag21-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const dataDir = path.join(tmp, "data", "Portkey_Bag");
  if (Object.keys(data).length) { fs.mkdirSync(dataDir, { recursive: true }); for (const [f, v] of Object.entries(data)) fs.writeFileSync(path.join(dataDir, f), JSON.stringify(v)); }
  const logs = [], adminLog = [], players = [], client = {};
  const host = { registerPage: () => true, can: () => true, log: (type, a, tg, d) => adminLog.push({ type, d }), notify() {}, sidOf: (p) => p.id, findPlayer: () => null, outranks: () => true, pageEvent() {}, release() {}, hold() {}, refreshPage() {}, registerPerms() {}, menuKey: () => "home" };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { f(); return 0; }, clearTimeout() {}, Date, Math, JSON,
    Events: { on() {}, onClient: (n, f) => { client[n] = f; }, emit() {} },
    Exports: { get: (r) => { if (r !== "sixski-admin") throw new Error("no " + r); return host; }, register: (n, v) => { ctx.__api = v; } },
    PlayerManager: { getAll: () => players }, Character: { create: () => ({ setVirtualWorld() {} }), destroy() {} },
  };
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  const mkP = (id) => { const out = []; const p = { id, nickname: "P" + id, accountId: "acc" + id, location: () => ({ x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }), emit: (e, d) => out.push([e, JSON.parse(d)]) }; p.out = out; players.push(p); return p; };
  return { run: (c) => vm.runInContext(c, ctx), api: () => ctx.__api, mkP, logs, adminLog, dataDir, client };
}
const last = (p, ev) => { const x = p.out.filter((e) => e[0] === ev).pop(); return x && x[1]; };

// ---------------- น้ำหนักเลขเต็ม ----------------
t("old decimal weights on the server become whole numbers (0.1 / 0.2 / 0.3 → 1, 2 stays 2, 0 stays 0)", () => {
  const items = {
    fang: { label: "เขี้ยว", weight: 0.2 }, silk: { label: "ใย", weight: 0.1 }, venom: { label: "พิษ", weight: 0.3 },
    baby: { label: "ลูกสัตว์", weight: 2 }, key: { label: "กุญแจ", weight: 0 }, big: { label: "หิน", weight: 2.6 }, plain: { label: "ของ" },
  };
  const w = world({ "items.json": items });
  eq(w.run(`["fang","silk","venom","baby","key","big","plain"].map((id) => catalog[id].weight)`), [1, 1, 1, 2, 0, 3, 1]);
  yes(w.logs.some((l) => /fixed 5 items/.test(l)), w.logs.join("\n"));
  w.run(`flushAll()`);
  eq(JSON.parse(fs.readFileSync(path.join(w.dataDir, "items.json"), "utf8")).fang.weight, 1, "saved to disk");
});
t("bag weight is a whole number: 3 fangs + 2 silk = 5 (not 0.8000000001)", () => {
  const w = world({ "items.json": { fang: { label: "เขี้ยว", weight: 0.2, maxStack: 50 }, silk: { label: "ใย", weight: 0.1, maxStack: 50 } } });
  const p = w.mkP(1); const a = w.run(`acct`)(p); a.items = { fang: 3, silk: 2 };
  eq(w.run(`weightOf`)(a), 5);
  eq(w.api().weight(p), { weight: 5, max: 200 });
});
t("registerItem / ensureItem / itemSave keep weights whole", () => {
  const w = world(); const B = w.api(); const p = w.mkP(1);
  B.registerItem("pet_food", { label: "อาหารสัตว์", weight: 0.2 });
  B.ensureItem("seed_x", { label: "เมล็ด", weight: 0.5 });
  B.ensureItem("feather", { label: "ขนนก", weight: 0 });
  w.run(`extActions.itemSave`)(p, { id: "water", weight: 2.4 });
  eq(w.run(`[catalog.pet_food.weight, catalog.seed_x.weight, catalog.feather.weight, catalog.water.weight]`), [1, 1, 0, 2]);
});
t("bag full check uses whole weights", () => {
  const w = world({ "items.json": { rock: { label: "หิน", weight: 50, maxStack: 99 } } });
  const p = w.mkP(1); const a = w.run(`acct`)(p);
  eq(w.api().give(p, "rock", 4).ok, true);
  const r = w.api().canAdd(p, "rock", 1);
  eq([r.ok, r.full, r.room], [false, "weight", 0]);
});

// ---------------- สแตค ----------------
t("stack: one slot, cannot go over the stack size", () => {
  const w = world({ "items.json": { herb: { label: "สมุนไพร", weight: 1, maxStack: 10 } } });
  const p = w.mkP(1);
  eq(w.api().give(p, "herb", 7).ok, true);
  const r = w.api().canAdd(p, "herb", 4);
  eq([r.ok, r.full, r.room], [false, "stack", 3]);
  yes(/เต็มสแตค \(สแตคละ 10 มีอยู่ 7\)/.test(r.msg), r.msg);
  w.client["pkbag:open"](p);
  const it = last(p, "pkbag:ui").data.items.find((x) => x.id === "herb");
  eq([it.count, it.max], [7, 10], "bag view sends count + stack for the 7/10 label");
});
t("admin item editor: weight step 1 and field called สแตค", () => {
  const ui = fs.readFileSync(path.join(ROOT, "ui", "admin-ext.js"), "utf8");
  yes(ui.includes(`"สแตค (ชิ้น)"`) && /f\("weight", "น้ำหนักต่อชิ้น[^"]*", "number", 'min="0" step="1"'\)/.test(ui));
  yes(fs.readFileSync(path.join(ROOT, "ui", "bag.js"), "utf8").includes("${it.count}<small>/${it.max}</small>"));
});

// ---------------- API ใหม่ให้ Portkey_Shop ----------------
t("item(id) / accountKey / onChange / addMoney quiet / rescanImages", () => {
  const w = world({ "items.json": { fang: { label: "เขี้ยว", icon: "🦷", weight: 0.2, maxStack: 50, category: "other" } } });
  const B = w.api(); const p = w.mkP(1);
  eq(B.item("fang"), { id: "fang", label: "เขี้ยว", icon: "🦷", image: "", desc: "", category: "other", weight: 1, maxStack: 50 });
  eq(B.item("nope"), null);
  eq(B.accountKey(p), "acc1");
  const seen = []; B.onChange((pl) => seen.push(pl.id));
  B.give(p, "fang", 2); B.take(p, "fang", 1);
  eq(seen, [1, 1], "called on give + take");
  const n0 = w.adminLog.filter((x) => x.type === "money").length;
  B.addMoney(p, 5, "shop", true); B.addMoney(p, 5, "other");
  eq(w.adminLog.filter((x) => x.type === "money").length - n0, 1, "quiet = no money log");
  eq(typeof B.rescanImages(), "number");
});
t("pkbag:me no longer carries shops / shop key", () => {
  const w = world(); const p = w.mkP(1);
  w.client["pkbag:hello"](p);
  const me = last(p, "pkbag:me");
  eq(Object.keys(me).sort(), ["keys", "openAnim"]);
  eq(Object.keys(me.keys).sort(), ["bag", "hot"]);
});
t("no shop events left in the bag", () => {
  const w = world();
  for (const ev of ["pkbag:shop", "pkbag:buy", "pkbag:sell", "pkbag:buildOp"]) yes(!w.client[ev], ev);
  eq(w.run(`["shopManage", "restock"].filter((k) => BAG_PERMS.some((x) => x[0] === k))`), []);
});
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
