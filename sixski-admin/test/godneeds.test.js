// เทส v1.11.11: อมตะ = ข้าวน้ำไม่ลด (สั่ง rp-needs setFrozen) · node sixski-admin/test/godneeds.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
function world(hud, needs) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "adm-"));
  const resDir = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(resDir, { recursive: true });
  fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(resDir, "package.json"));
  fs.mkdirSync(path.join(resDir, "server"), { recursive: true }); fs.copyFileSync(path.join(__dirname, "..", "server", "security.js"), path.join(resDir, "server", "security.js")); for (const f of ["snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(__dirname, "..", "server", f), path.join(resDir, "server", f));
  const errors = [], timers = [];
  const ctx = {
    require, console: { log() {}, warn() {}, error: (m) => errors.push(String(m)) }, process: { cwd: () => root },
    Events: { on() {}, onClient() {} }, Exports: { get: (r) => (r === "sixski-hud" ? hud : r === "rp-needs" ? needs : null), register() {} },
    PlayerManager: { getAll: () => [] }, setInterval: () => 0, clearInterval() {}, setTimeout: (f) => timers.push(f), clearTimeout() {}, JSON, Date, Math,
  };
  vm.createContext(ctx);
  const src = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
  vm.runInContext(src + "\n;globalThis.__A = ACTIONS;", ctx, { filename: "main.js" });
  return { A: ctx.__A, errors };
}
function player(revive) {
  const p = { id: 1, nickname: "Seamus", got: [], emit(e, d) { p.got.push([e, JSON.parse(d)]) }, revive, health: 1, maxHealth: 1000 };
  return p;
}
const notes = (p) => p.got.filter((g) => g[0] === "sixski:notify" || /notify|toast/.test(g[0])).map((g) => JSON.stringify(g[1])).join("|");

{
  const calls = [];
  const w = world(null, { setFrozen: (p, on) => { calls.push([p.id, on]); return true; } });
  const p = player(() => true); p.setDamageTakenMultiplier = () => {};
  w.A.godmode(p, {});
  ok("god on: needs frozen", JSON.stringify(calls) === JSON.stringify([[1, true]]), JSON.stringify(calls));
  w.A.godmode(p, {});
  ok("god off: needs run again", JSON.stringify(calls) === JSON.stringify([[1, true], [1, false]]), JSON.stringify(calls));
  ok("no errors", w.errors.length === 0, w.errors.join("|"));
}
{
  const w = world(null, null);
  const p = player(() => true); p.setDamageTakenMultiplier = () => {};
  let threw = false; try { w.A.godmode(p, {}); } catch { threw = true; }
  ok("no rp-needs: god mode still works", !threw && /อมตะ = เปิด/.test(notes(p)), notes(p));
}
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
