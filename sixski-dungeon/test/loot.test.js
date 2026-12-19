// เทสของดรอปจากมอน (v1.5.0): node sixski-dungeon/test/loot.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };

function world(opts = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dunl-"));
  const resDir = path.join(tmp, "resources", "sixski-dungeon"); fs.mkdirSync(resDir, { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  const handlers = {}, logs = [], cats = [], reg = {}, intervals = [];
  const B = opts.noBag ? null : {
    items: () => Object.entries(reg).map(([id, d]) => ({ id, ...d })), give: () => ({ ok: true }), currency: () => "S",
    ensureCategory: (c) => { cats.push(c); return true; },
    ...(opts.oldBag ? {} : { registerItem: (id, d) => { reg[id] = d; return true; } }),
  };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setInterval: (f) => { intervals.push(f); return intervals.length; }, clearInterval: () => {}, setTimeout: () => 0, clearTimeout: () => {}, Date, Math, JSON,
    Events: { on: (n, f) => { (handlers[n] = handlers[n] || []).push(f); }, onClient: () => {} },
    Exports: { get: (r) => (r === "Portkey_Bag" ? B : null), register: () => {}, set: () => {} },
    PlayerManager: { getAll: () => [] },
  };
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  for (const f of handlers.resourceStart || []) f("sixski-dungeon");
  return { ctx, logs, cats, reg, intervals };
}
const run = (w, code) => vm.runInContext(code, w.ctx);

t("start registers 3 loot items in category dungeon", () => {
  const w = world();
  eq(Object.keys(w.reg).sort(), ["dun_acromantula_venom", "dun_spider_fang", "dun_spider_silk"]);
  eq(w.reg.dun_spider_fang.label, "เขี้ยวแมงมุม"); eq(w.reg.dun_spider_fang.category, "dungeon"); eq(w.reg.dun_spider_fang.managedBy, "sixski-dungeon");
  eq(w.cats[0].id, "dungeon");
  if (!w.logs.some((l) => /loot items registered in Portkey_Bag: 3\/3/.test(l))) throw new Error(w.logs.join("\n"));
});
t("bag older than registerItem → console error", () => {
  const w = world({ oldBag: true });
  if (!w.logs.some((l) => /^E .*no registerItem/.test(l))) throw new Error(w.logs.join("\n"));
});
t("no bag → retries, then error after 30 tries", () => {
  const w = world({ noBag: true });
  const retry = w.intervals[w.intervals.length - 1];
  for (let i = 0; i < 31; i++) retry();
  if (!w.logs.some((l) => /^E .*Portkey_Bag not found after 60 s/.test(l))) throw new Error(w.logs.join("\n"));
});
t("spawn without drops + spider → default spider loot", () => {
  const w = world();
  eq(run(w, `dropsFor({ enemy: "SpiderVenomous", drops: [] }).map((x) => x.item)`), ["dun_spider_fang", "dun_spider_silk"]);
  eq(run(w, `dropsFor({ enemy: "SpiderAccromantula" }).map((x) => x.item)`), ["dun_spider_fang", "dun_acromantula_venom"]);
  eq(run(w, `dropsFor({ enemy: "SpiderEggsac" }).map((x) => x.item)`), ["dun_spider_silk"]);
});
t("own drops win over defaults", () => {
  const w = world();
  eq(run(w, `dropsFor({ enemy: "SpiderVenomous", drops: [{ item: "x", min: 1, max: 1, chance: 100 }] }).map((x) => x.item)`), ["x"]);
});
t("non-spider → no default loot", () => {
  const w = world();
  eq(run(w, `dropsFor({ enemy: "GoblinMelee" })`), []);
});
t("autoLoot off → no default loot, setting saved via admin", () => {
  const w = world();
  run(w, `settings.autoLoot = false`);
  eq(run(w, `dropsFor({ enemy: "SpiderVenomous" })`), []);
});
t("every spider in the group has defaults and items exist", () => {
  const w = world();
  const ok = run(w, `SPIDERS.every((id) => (LOOT_DEFAULTS[id] || []).length && LOOT_DEFAULTS[id].every((d) => LOOT_ITEMS[d.item]))`);
  eq(ok, true);
});
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
