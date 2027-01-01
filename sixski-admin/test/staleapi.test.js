// เทส v1.11.7: restart sixski-hud แล้วปุ่มชุบยังใช้ api ตัวใหม่ (เดิมเก็บตัวเก่าไว้ → "belongs to a resource that has stopped") · node sixski-admin/test/staleapi.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
const root = fs.mkdtempSync(path.join(os.tmpdir(), "adm-"));
const resDir = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(path.join(resDir, "server"), { recursive: true });
fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(resDir, "package.json"));
for (const f of ["security.js", "snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(__dirname, "..", "server", f), path.join(resDir, "server", f));
const errors = [], apis = {};
const ctx = {
  require, console: { log() {}, warn() {}, error: (m) => errors.push(String(m)) }, process: { cwd: () => root },
  Events: { on() {}, onClient() {} }, Exports: { get: (r) => apis[r] || null, register() {} },
  PlayerManager: { getAll: () => [] }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, JSON, Date, Math,
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8") + "\n;globalThis.__A = ACTIONS; target = (pl) => pl;", ctx, { filename: "main.js" });
const A = ctx.__A;
const p = { id: 1, nickname: "Neville", got: [], emit(e, d) { p.got.push([e, JSON.parse(d)]); }, revive: () => { p.revived = true; return true; } };
const stopped = () => { throw new Error("The function belongs to a resource that has stopped"); };
apis["sixski-hud"] = { wake: () => true };
A.revive(p, {});
apis["sixski-hud"] = { wake: stopped }; // ตัวเก่าหยุดแล้ว
apis["sixski-hud"] = { wake: (pl, o) => { p.woke = o; return true; } }; // restart ได้ตัวใหม่
A.revive(p, {});
ok("after hud restart: new api wake used", p.woke && p.woke.here === true, JSON.stringify(errors));
ok("no stale-api error", !errors.some((e) => /stopped/.test(e)), errors.join("|"));
ok("p.revive not used (would stand up while still down)", !p.revived);
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
