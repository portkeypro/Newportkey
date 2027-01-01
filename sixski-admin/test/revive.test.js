// เทสปุ่มชุบ / ฮีล กับคนที่ล้มเพราะหิว/กระหาย (v1.9.12) · node sixski-admin/test/revive.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
function world(hud) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "adm-"));
  const resDir = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(resDir, { recursive: true });
  fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(resDir, "package.json"));
  fs.mkdirSync(path.join(resDir, "server"), { recursive: true }); fs.copyFileSync(path.join(__dirname, "..", "server", "security.js"), path.join(resDir, "server", "security.js")); for (const f of ["snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(__dirname, "..", "server", f), path.join(resDir, "server", f));
  const errors = [], timers = [];
  const ctx = {
    require, console: { log() {}, warn() {}, error: (m) => errors.push(String(m)) }, process: { cwd: () => root },
    Events: { on() {}, onClient() {} }, Exports: { get: (r) => (r === "sixski-hud" ? hud : null), register() {} },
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

// 1) ล้มเพราะหิว: ปลุกผ่าน sixski-hud ไม่เรียก p.revive
{
  const calls = [];
  const w = world({ wake: (p, o) => { calls.push(o); return true; } });
  const p = player(() => { throw new Error("not dead"); });
  w.A.revive(p, {});
  ok("downed: sixski-hud wake called with here", calls.length === 1 && calls[0].here === true, JSON.stringify(calls));
  ok("downed: success message", /ปลุกจากการล้ม/.test(notes(p)), notes(p));
  ok("downed: no error logged", w.errors.length === 0, w.errors.join("|"));
}
// 2) ไม่ได้ล้ม (wake = false): ใช้ p.revive แบบเดิม
{
  const w = world({ wake: () => false });
  let revived = 0;
  const p = player(() => { revived++; return true; });
  w.A.revive(p, {});
  ok("dead in game: p.revive used", revived === 1);
  ok("dead in game: success message", /ชุบชีวิตเรียบร้อย/.test(notes(p)), notes(p));
}
// 3) ชุบไม่ได้: บอกเหตุใน console
{
  const w = world({ wake: () => false });
  const p = player(() => { throw new Error("player is alive"); });
  w.A.revive(p, {});
  ok("fail: notify ชุบไม่ได้", /ชุบไม่ได้/.test(notes(p)), notes(p));
  ok("fail: reason logged", w.errors.some((e) => e.includes("player is alive")), w.errors.join("|"));
}
// 4) ไม่มี sixski-hud: ยังทำงานแบบเดิม
{
  const w = world(null);
  let revived = 0;
  const p = player(() => { revived++; return true; });
  w.A.revive(p, {});
  ok("no sixski-hud: p.revive used", revived === 1);
}
// 5) ฮีลคนที่ล้ม: ปลุกด้วย
{
  const calls = [];
  const w = world({ wake: (p, o) => { calls.push(o); return true; } });
  let revived = 0;
  const p = player(() => { revived++; return true; });
  p.setHealth = () => {};
  w.A.heal(p, {});
  ok("heal downed: wakes via sixski-hud, not p.revive", calls.length === 1 && revived === 0, JSON.stringify({ calls, revived }));
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
