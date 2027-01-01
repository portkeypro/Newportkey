// เทสปุ่มชุบ / ฮีล กับคนที่ล้มเพราะหิว/กระหาย (v1.9.12) · node sixski-admin/test/revive.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
function world(hud) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "adm-"));
  const resDir = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(resDir, { recursive: true });
  fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(resDir, "package.json"));
  fs.mkdirSync(path.join(resDir, "server"), { recursive: true }); fs.copyFileSync(path.join(__dirname, "..", "server", "security.js"), path.join(resDir, "server", "security.js")); for (const f of ["snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(__dirname, "..", "server", f), path.join(resDir, "server", f));
  const errors = [], timers = [], all = [];
  const ctx = {
    require, console: { log() {}, warn() {}, error: (m) => errors.push(String(m)) }, process: { cwd: () => root },
    Events: { on() {}, onClient() {} }, Exports: { get: (r) => (r === "sixski-hud" ? hud : null), register() {} },
    PlayerManager: { getAll: () => all }, setInterval: () => 0, clearInterval() {}, setTimeout: (f) => timers.push(f), clearTimeout() {}, JSON, Date, Math,
  };
  vm.createContext(ctx);
  const src = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
  vm.runInContext(src + "\n;globalThis.__A = ACTIONS;", ctx, { filename: "main.js" });
  return { A: ctx.__A, errors, timers, all };
}
function player(revive, dead) {
  const p = { isDead: () => !!dead, id: 1, nickname: "Seamus", got: [], emit(e, d) { p.got.push([e, JSON.parse(d)]) }, revive, health: 1, maxHealth: 1000 };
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
  ok("downed: success message", /ช่วยชีวิตตัวเองแล้ว/.test(notes(p)), notes(p));
  ok("downed: no error logged", w.errors.length === 0, w.errors.join("|"));
}
// 2) ไม่ได้ล้ม (wake = false): ใช้ p.revive แบบเดิม
{
  const w = world({ wake: () => false });
  let revived = 0;
  const p = player(() => { revived++; return true; }, true);
  w.A.revive(p, {});
  ok("dead in game: p.revive used", revived === 1);
  ok("dead in game: success message", /ช่วยชีวิตตัวเองแล้ว/.test(notes(p)), notes(p));
}
// 3) ชุบไม่ได้: บอกเหตุใน console
{
  const w = world({ wake: () => false });
  const p = player(() => { throw new Error("player is alive"); }, true);
  w.A.revive(p, {});
  ok("fail: says it will retry", /สั่งซ้ำให้เอง/.test(notes(p)), notes(p));
  ok("fail: reason logged", w.errors.some((e) => e.includes("player is alive")), w.errors.join("|"));
}
// 4) ไม่มี sixski-hud: ยังทำงานแบบเดิม
{
  const w = world(null);
  let revived = 0;
  const p = player(() => { revived++; return true; }, true);
  w.A.revive(p, {});
  ok("no sixski-hud: p.revive used", revived === 1);
}
// 5) v1.34.0 เติมเลือดคนที่สลบ: ไม่ทำอะไร บอกให้กดช่วยชีวิต (เดิมเลือดเต็มแล้วแต่ยังนอน)
{
  const calls = [], w = world({ isDown: () => true, wake: (p, o) => { calls.push(o); return true; } });
  let hp = 0; const p = player(() => true); p.setHealth = () => { hp++; };
  w.A.heal(p, {});
  ok("heal downed: refused, health untouched", !hp && !calls.length && /กด ช่วยชีวิต แทน/.test(notes(p)), notes(p));
  w.A.revive(p, {}); ok("then revive still works", calls.length === 1);
}
// 6) ยืนอยู่ดีๆ: เติมเลือดได้ · กดช่วยชีวิตแล้วบอกว่าไม่ได้สลบ
{
  const w = world({ isDown: () => false, wake: () => false }); let hp = 0; const p = player(() => { throw new Error("no"); }); p.setHealth = (v) => { hp = v; };
  w.A.heal(p, {}); ok("heal standing: full", hp === 1000);
  w.A.revive(p, {}); ok("revive standing: says not down", /ไม่ได้สลบอยู่/.test(notes(p)) && !w.errors.length, notes(p));
}
// 7) สั่งลุกแล้วยังนอน: สั่งซ้ำให้เอง ไม่เกิน 2 รอบ
{
  let n = 0; const w = world({ isDown: () => true, wake: () => { n++; return true; } }); const p = player(() => true); w.all.push(p);
  w.A.revive(p, {}); for (let i = 0; i < 6; i++) { const t = w.timers.splice(0); t.forEach((f) => f()); }
  ok("still lying: retried twice only", n === 3, n);
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
