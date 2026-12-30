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
// v1.12.0 ของดรอปที่แนะนำ
const recWorld = (ings = ["ing_mongrel", "ing_trollbogey", "ing_dugbog", "ing_stench"]) => {
  const w = world(); for (const i of ings) w.reg[i] = { label: i, icon: "x" };
  run(w, `dun.list = [{ id: "d1", name: "ถ้ำ", spawns: [{ id: "a", enemy: "WolfBlack", drops: [] }, { id: "b", enemy: "Troll_River" }, { id: "c", enemy: "Dugbog_Lake", drops: [{ item: "dun_spider_fang", min: 1, max: 1, chance: 5 }] }, { id: "e", enemy: "GoblinMage" }, { id: "f", enemy: "SpiderVenomous" }, { id: "g", enemy: "Named_Inferius_1" }], boss: { enemy: "Quest_ACS_BossSpider", name: "ราชินี", drops: [] } }, { id: "d2", name: "ป่า", spawns: [], boss: { enemy: "Dragon_GreenWelsh", drops: [] } }]`);
  return w;
};
t("recommended drops: ingredients by family, money for bosses only, own drops untouched", () => {
  const w = recWorld(), R = run(w, "recDrops()");
  eq(R.rows.map((r) => [r.key, r.drops.map((x) => x.item)]), [["d1|a", ["ing_mongrel"]], ["d1|b", ["ing_trollbogey"]], ["d1|g", ["ing_stench"]], ["d1|boss", ["dun_spider_fang", "dun_acromantula_venom", "__money"]], ["d2|boss", ["__money"]]]);
  eq(R.own, 1); eq(R.lost, []); eq(R.rows[4].drops[0], { item: "__money", min: 100, max: 200, chance: 100 });
});
t("dropRec writes only the ticked spawns, then has nothing left for them", () => {
  const w = recWorld(); run(w, `hostApi = { registerPage() {}, can: () => true, log() {} }`);
  const say = run(w, `ADMIN.dropRec({ id: 1 }, { keys: ["d1|a", "d1|boss", "d1|c", "zz|1"] })`);
  if (!/2 จุด/.test(say)) throw new Error(JSON.stringify(say));
  eq(run(w, `dun.list[0].spawns[0].drops`), [{ item: "ing_mongrel", min: 1, max: 1, chance: 40 }]); eq(run(w, `dun.list[0].spawns[2].drops[0].item`), "dun_spider_fang"); eq(run(w, `(dun.list[0].spawns[1].drops || []).length`), 0);
  eq(run(w, `recDrops().rows.length`), 3); if (!run(w, `ADMIN.dropRec({ id: 1 }, {})`).error) throw new Error("empty accepted");
});
t("dropRec needs permission · missing items are reported, not dropped", () => {
  const w = recWorld(["ing_mongrel"]); if (!run(w, `ADMIN.dropRec({ id: 1 }, { keys: ["d1|a"] })`).error) throw new Error("no permission check");
  const R = run(w, "recDrops()"); eq([...R.lost].sort(), ["ing_stench", "ing_trollbogey"]); eq(R.rows.map((r) => r.key), ["d1|a", "d1|boss", "d2|boss"]);
});
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
