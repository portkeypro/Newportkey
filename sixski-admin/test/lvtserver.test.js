// เทสคำสั่งเซิร์ฟ 📈 ตารางเลือด / มานา (v1.11.5) · node sixski-admin/test/lvtserver.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
function world(dun, allow = true) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "adm-"));
  const resDir = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(path.join(resDir, "server"), { recursive: true });
  fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(resDir, "package.json"));
  for (const f of ["security.js", "snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(__dirname, "..", "server", f), path.join(resDir, "server", f));
  const errors = [], players = [];
  const ctx = {
    require, console: { log() {}, warn() {}, error: (m) => errors.push(String(m)) }, process: { cwd: () => root },
    Events: { on() {}, onClient() {} }, Exports: { get: (r) => (r === "sixski-dungeon" ? dun : null), register() {} },
    PlayerManager: { getAll: () => players }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, JSON, Date, Math,
  };
  vm.createContext(ctx);
  const src = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
  vm.runInContext(src + `\n;globalThis.__M = MENU_ACTIONS; can = () => ${allow}; allPlayers = () => PlayerManager.getAll();`, ctx, { filename: "main.js" });
  const mk = (id) => { const p = { id, nickname: "P" + id, accountId: "a" + id, got: [], emit(e, d) { p.got.push([e, JSON.parse(d)]); } }; players.push(p); return p; };
  return { M: ctx.__M, errors, mk };
}
const data = (p, kind) => p.got.filter((g) => g[0] === "sixski:data" && g[1].kind === kind).map((g) => g[1].data);
const notes = (p) => p.got.filter((g) => /notify/.test(g[0])).map((g) => JSON.stringify(g[1])).join("|");
{
  const w = world(null); const p = w.mk(1);
  w.M.lvtGet[1](p, {});
  ok("no dungeon → available false missing", JSON.stringify(data(p, "lvTable").pop()) === JSON.stringify({ available: false, reason: "missing" }));
  w.M.lvtSet[1](p, { patch: { clear: "all" } });
  ok("no dungeon → set says not found", /sixski-dungeon 1\.7\.0/.test(notes(p)), notes(p));
}
{
  const w = world({ expOf() {} }); const p = w.mk(1);
  w.M.lvtGet[1](p, {});
  ok("old dungeon → reason old", data(p, "lvTable").pop().reason === "old");
}
{
  const calls = [];
  const dun = { statTable: () => ({ maxLv: 2, max: 1000, set: { hp: {}, mp: {} }, rows: [] }), setStatTable: (patch, actor) => { calls.push([patch, actor && actor.id]); return patch.bad ? { ok: false, error: "ใส่ได้ 1–1000" } : { ok: true }; } };
  const w = world(dun); const p = w.mk(1), q = w.mk(2);
  w.M.lvtGet[1](p, {});
  ok("get sends table", data(p, "lvTable").pop().available === true && data(p, "lvTable").pop().maxLv === 2);
  w.M.lvtSet[1](p, { patch: { set: { kind: "hp", lv: 1, value: 50 } }, what: "x" });
  ok("set passes patch + actor", JSON.stringify(calls[0]) === JSON.stringify([{ set: { kind: "hp", lv: 1, value: 50 } }, 1]));
  ok("set broadcasts to admins", data(q, "lvTable").length === 1 && /บันทึกแล้ว/.test(notes(p)));
  w.M.lvtSet[1](p, { patch: { bad: 1 } });
  ok("error from dungeon shown", /ใส่ได้ 1–1000/.test(notes(p)), notes(p));
}
{
  const w = world({ statTable: () => ({}), setStatTable: () => ({ ok: true }) }, false); const p = w.mk(1);
  w.M.lvtSet[1](p, { patch: {} });
  ok("no permission → refused", /ไม่มีสิทธิ์/.test(notes(p)), notes(p));
}
{
  const w = world({ statTable: () => { throw new Error("boom"); } }); const p = w.mk(1);
  w.M.lvtGet[1](p, {});
  ok("statTable throws → logged + reason error", data(p, "lvTable").pop().reason === "error" && w.errors.some((e) => /boom/.test(e)));
}
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
