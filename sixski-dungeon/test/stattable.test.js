// เทสตารางเลือด / มานาตามเลเวล (v1.7.0): node sixski-dungeon/test/stattable.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };

function world(opts = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "duns-"));
  const resDir = path.join(tmp, "resources", "sixski-dungeon"); fs.mkdirSync(resDir, { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  if (opts.settings) { const d = path.join(tmp, "data", "sixski-dungeon"); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, "settings.json"), JSON.stringify(opts.settings)); }
  const handlers = {}, logs = [], api = {}, hudCalls = [];
  const players = (opts.players || []).map((p) => ({ id: p.id, accountId: p.acc, nickname: p.acc, maxHealth: p.max || 100, set: [], setMaxHealth(v) { this.set.push(v); this.maxHealth = v; }, setDamageGivenMultiplier() {} }));
  const hud = { refreshMana: () => hudCalls.push(1) };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setInterval: () => 1, clearInterval: () => {}, setTimeout: () => 0, clearTimeout: () => {}, Date, Math, JSON,
    Events: { on: (n, f) => { (handlers[n] = handlers[n] || []).push(f); }, onClient: () => {} },
    Exports: { get: (r) => (r === "sixski-hud" ? hud : null), register: (n, o) => { api[n] = o; }, set: () => {} },
    PlayerManager: { getAll: () => players },
  };
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  return { ctx, logs, api: api.api, players, hudCalls, tmp };
}
const run = (w, code) => vm.runInContext(code, w.ctx);

t("empty table → mpOf/hpOf null", () => {
  const w = world({ players: [{ id: 1, acc: "a" }] });
  eq(w.api.mpOf(w.players[0]), null); eq(w.api.hpOf(w.players[0]), null);
});
t("set + interpolate + clamp to ends", () => {
  const w = world();
  eq(w.api.setStatTable({ set: { kind: "hp", lv: 10, value: 200 } }).ok, true);
  eq(w.api.setStatTable({ set: { kind: "hp", lv: 20, value: 400 } }).ok, true);
  eq(run(w, 'statAt("hp", 15)'), 300); eq(run(w, 'statAt("hp", 1)'), 200); eq(run(w, 'statAt("hp", 50)'), 400); eq(run(w, 'statAt("hp", 20)'), 400);
  const v = w.api.statTable(); eq(v.rows.length, 50); eq(v.rows[14], { lv: 15, hp: 300, mp: null, hpSet: false, mpSet: false }); eq(v.rows[9].hpSet, true);
});
t("rejects out of range 0 / 1001 / bad kind / bad level", () => {
  const w = world();
  eq(w.api.setStatTable({ set: { kind: "hp", lv: 1, value: 0 } }).ok, false);
  eq(w.api.setStatTable({ set: { kind: "mp", lv: 1, value: 1001 } }).ok, false);
  eq(w.api.setStatTable({ set: { kind: "xp", lv: 1, value: 5 } }).ok, false);
  eq(w.api.setStatTable({ set: { kind: "hp", lv: 51, value: 5 } }).ok, false);
  eq(w.api.setStatTable({ set: { kind: "hp", lv: 1, value: 1000 } }).ok, true);
});
t("clear one cell with null", () => {
  const w = world();
  w.api.setStatTable({ set: { kind: "mp", lv: 5, value: 150 } });
  w.api.setStatTable({ set: { kind: "mp", lv: 5, value: null } });
  eq(w.api.statTable().set.mp, {});
});
t("fill start+step capped at 1000, clear kind / all", () => {
  const w = world();
  eq(w.api.setStatTable({ fill: { kind: "mp", start: 100, step: 30 } }).ok, true);
  const v = w.api.statTable(); eq(v.rows[0].mp, 100); eq(v.rows[1].mp, 130); eq(v.rows[49].mp, 1000); eq(v.rows[49].mpSet, true);
  w.api.setStatTable({ set: { kind: "hp", lv: 1, value: 50 } });
  w.api.setStatTable({ clear: "mp" }); eq(Object.keys(w.api.statTable().set.mp).length, 0); eq(w.api.statTable().set.hp, { 1: 50 });
  w.api.setStatTable({ clear: "all" }); eq(w.api.statTable().set, { hp: {}, mp: {} });
});
t("change re-applies max HP to online players + calls hud refreshMana + saves file", () => {
  const w = world({ players: [{ id: 1, acc: "a", max: 100 }] });
  w.api.setStatTable({ set: { kind: "hp", lv: 1, value: 333 } });
  eq(w.players[0].set[w.players[0].set.length - 1], 333);
  eq(w.hudCalls.length, 1);
  run(w, "saveAllNow()");
  const s = JSON.parse(fs.readFileSync(path.join(w.tmp, "data", "sixski-dungeon", "settings.json"), "utf8"));
  eq(s.statTable.hp, { 1: 333 });
});
t("clearing table falls back to game HP", () => {
  const w = world({ players: [{ id: 1, acc: "a", max: 100 }] });
  run(w, "applyPerks(PlayerManager.getAll()[0])"); eq(w.players[0].maxHealth, 100);
  w.api.setStatTable({ set: { kind: "hp", lv: 1, value: 500 } }); eq(w.players[0].maxHealth, 500);
  w.api.setStatTable({ clear: "hp" }); eq(w.players[0].maxHealth, 100);
});
t("v1.16.0 no table: max HP is never touched, old hpOn/hpPerLevel in the saved file do nothing", () => {
  const w = world({ players: [{ id: 1, acc: "a", max: 100 }], settings: { hpOn: true, hpPerLevel: 50 } });
  run(w, "applyPerks(PlayerManager.getAll()[0])"); eq(w.players[0].set.length, 0);
  w.api.setStatTable({ set: { kind: "hp", lv: 1, value: 250 } }); eq(w.players[0].maxHealth, 250);
  eq("hpPerLevel" in w.api.statTable(), false);
});
t("bad saved table is cleaned on load", () => {
  const w = world({ settings: { statTable: { hp: { 1: 5000, 2: 200, x: 3 }, mp: "bad" } } });
  eq(w.api.statTable().set, { hp: { 2: 200 }, mp: {} });
});
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
