// เทส v1.13.0: สิทธิ์กล้องผู้กำกับ latchDirector ผ่านหน้าสิทธิ์ยศ · node sixski-admin/test/director.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
function world(o = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "adm-"));
  const resDir = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(path.join(resDir, "server"), { recursive: true });
  fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(resDir, "package.json"));
  for (const f of ["security.js", "snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(__dirname, "..", "server", f), path.join(resDir, "server", f));
  const data = path.join(root, "data", "sixski-admin"); fs.mkdirSync(data, { recursive: true });
  fs.writeFileSync(path.join(data, "ranks.json"), JSON.stringify(o.ranks));
  const timers = [], logs = [], handlers = {};
  const ctx = {
    require, console: { log: (m) => logs.push(String(m)), warn: (m) => logs.push("WARN " + m), error: (m) => logs.push("ERR " + m) }, process: { cwd: () => root },
    Events: { on: (n, f) => { (handlers[n] = handlers[n] || []).push(f); }, onClient() {} }, Exports: { get: () => null, register() {} },
    PlayerManager: { getAll: () => o.players }, setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { timers.push(f); return timers.length; }, clearTimeout() {}, JSON, Date, Math,
  };
  if (o.imports !== false) ctx.Imports = { get: (n) => (n === "latchDirector" ? o.dir() : null) };
  vm.createContext(ctx);
  const src = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
  vm.runInContext(src + "\n;globalThis.__X = { syncDirectorAll, syncDirector, RANK_ACTIONS, rankData, registry };", ctx, { filename: "main.js" });
  return { X: ctx.__X, logs, handlers, flush: () => { while (timers.length) timers.shift()(); } };
}
function fakeDir(cfg = []) {
  const allowed = new Set(), active = new Set(), calls = [];
  return { calls, active, allowed,
    isAllowed: (p) => allowed.has(p.accountId) || cfg.includes(p.accountId),
    setAllowed: (p, v) => { calls.push([p.nickname, v]); if (v) allowed.add(p.accountId); else allowed.delete(p.accountId); },
    isActive: (p) => active.has(p.accountId), close: (p) => { calls.push([p.nickname, "close"]); active.delete(p.accountId); } };
}
const P = (acc, name) => ({ id: acc.charCodeAt(0), accountId: acc, nickname: name, got: [], emit(e, d) { this.got.push([e, JSON.parse(d)]); } });
const ranks = { ranks: [{ id: "mod", name: "Mod", color: "#333333", perms: ["latchDirector.director"] }, { id: "helper", name: "Helper", color: "#444444", perms: [] }], members: { H1: { rank: "head", name: "Boss" }, A1: { rank: "mod", name: "Ann" }, B1: { rank: "helper", name: "Ben" } }, topics: [], topicOf: {} };
{
  const head = P("H1", "Boss"), ann = P("A1", "Ann"), ben = P("B1", "Ben"), joe = P("J1", "Joe");
  let api = fakeDir();
  const w = world({ ranks: JSON.parse(JSON.stringify(ranks)), players: [head, ann, ben, joe], dir: () => api });
  ok("perm registered under 📷 กล้อง", w.X.registry.has("latchDirector.director") && w.X.rankData().topics.some((t) => t.name === "📷 กล้อง" && t.perms.some((p) => p.key === "latchDirector.director")));
  w.X.syncDirectorAll();
  ok("head + rank with perm allowed, others not", api.allowed.has("H1") && api.allowed.has("A1") && !api.allowed.has("B1") && !api.allowed.has("J1"));
  const n = api.calls.length; w.X.syncDirectorAll();
  ok("no repeat calls when nothing changed", api.calls.length === n);
  // รายคน: เปิดให้ Ben
  w.X.RANK_ACTIONS.rkMemberPerm(head, { acc: "B1", keys: ["latchDirector.director"], mode: "on" }); w.flush();
  ok("per-person on: Ben allowed right away", api.allowed.has("B1"));
  // ปิดให้ Ann ตอนกำลังใช้กล้อง
  api.active.add("A1");
  w.X.RANK_ACTIONS.rkMemberPerm(head, { acc: "A1", keys: ["latchDirector.director"], mode: "off" }); w.flush();
  ok("revoke while active: camera closed + revoked", !api.allowed.has("A1") && !api.active.has("A1") && api.calls.some((c) => c[0] === "Ann" && c[1] === "close"));
  ok("revoked player told", ann.got.some((g) => /ไม่มีสิทธิ์ใช้กล้องผู้กำกับ/.test(JSON.stringify(g[1]))));
  // latchDirector รีสตาร์ท: สิทธิ์ในหน่วยความจำหาย
  api = fakeDir();
  for (const f of w.handlers.resourceStart) f("latchDirector"); w.flush();
  ok("latchDirector restart: allowed again", api.allowed.has("H1") && api.allowed.has("B1") && !api.allowed.has("A1"));
  // ชื่อค้างใน config.json ของ latchDirector
  api = fakeDir(["J1"]);
  w.X.syncDirectorAll(); w.X.syncDirectorAll();
  ok("config.json account: warned once", w.logs.filter((l) => /Joe is in latchDirector config.json/.test(l)).length === 1, w.logs.filter((l) => /config/.test(l)).join("|"));
  // latchDirector พัง
  api = { isAllowed: () => { throw new Error("stopped"); }, setAllowed() {} };
  w.X.syncDirectorAll(); w.X.syncDirectorAll();
  ok("broken api: logged once, no throw", w.logs.filter((l) => /latchDirector sync failed: stopped/.test(l)).length === 1);
  api = null; w.X.syncDirectorAll();
  ok("missing latchDirector: silent", true);
}
{
  const w = world({ ranks, players: [P("H1", "Boss")], imports: false });
  w.X.syncDirectorAll();
  ok("no Imports global: starts fine", !w.logs.some((l) => /^ERR/.test(l)), w.logs.join("|"));
}
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
