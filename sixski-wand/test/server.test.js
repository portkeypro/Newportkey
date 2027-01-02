// เทสฝั่งเซิร์ฟ sixski-wand v1.0.0: node sixski-wand/test/server.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const ok = (v, m) => { if (!v) throw new Error(m || "expected true"); };
function world(opt = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wand-"));
  const resDir = path.join(tmp, "resources", "sixski-wand"); fs.mkdirSync(path.join(resDir, "server"), { recursive: true }); fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  if (opt.settings) { const d = path.join(tmp, "data", "sixski-wand"); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, "settings.json"), JSON.stringify(opt.settings)); }
  const handlers = {}, client = {}, logs = [], chat = [], timers = [], players = [];
  const mkP = (id) => { const out = []; const p = { id, nickname: "P" + id, emit: (e, d) => out.push([e, JSON.parse(d)]), sendChat: (m) => chat.push([id, m]), out }; players.push(p); return p; };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setTimeout: (f) => { timers.push(f); return timers.length; }, setInterval: () => 0, clearInterval: () => {}, Date, Math, JSON,
    Events: { on: (n, f) => { (handlers[n] = handlers[n] || []).push(f); }, onClient: (n, f) => { client[n] = f; } },
    Exports: { get: () => (opt.noAdmin ? null : { registerPage(d) { ctx.page = d; }, registerPerms() {}, can: () => !opt.noPerm, log() {}, refreshPage() {}, unregisterPage() {} }) },
    PlayerManager: { getAll: () => players },
  };
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  const flush = () => { for (let i = 0; i < 5 && timers.length; i++) for (const f of timers.splice(0)) f(); };
  flush();
  const last = (p, e) => p.out.filter((x) => x[0] === e).map((x) => x[1]).pop();
  return { ctx, client, handlers, logs, chat, mkP, flush, last, tmp };
}
t("starts: ready log, admin page registered under id wandstow", () => { const w = world(); ok(w.logs.some((l) => /v1\.1\.0 ready · ON · stow after 20s · key mouse2/.test(l)), w.logs.join("\n")); eq(w.ctx.page.id, "wandstow"); });
t("hello → cfg with defaults", () => { const w = world(); const p = w.mkP(1); w.client["pkwand:hello"](p); eq(w.last(p, "pkwand:cfg"), { enabled: true, idleSec: 20, key: "mouse2", lockAim: true, mode: "lock", hint: true }); });
t("admin set saves, clamps, pushes to everyone", () => {
  const w = world(); const a = w.mkP(1), b = w.mkP(2);
  eq(w.ctx.page.act(a, "set", { idleSec: 45, key: "MOUSE4", mode: "block" }), "บันทึกแล้ว");
  eq(w.last(b, "pkwand:cfg").idleSec, 45); eq(w.last(b, "pkwand:cfg").key, "mouse4"); eq(w.last(b, "pkwand:cfg").mode, "block"); ok(w.ctx.page.act(a, "set", { mode: "x" }).error);
  ok(w.ctx.page.act(a, "set", { idleSec: 2 }).error); ok(w.ctx.page.act(a, "set", { key: "mouse9" }).error);
  w.flush(); const saved = JSON.parse(fs.readFileSync(path.join(w.tmp, "data", "sixski-wand", "settings.json"), "utf8")); eq(saved.idleSec, 45);
});
t("no permission → refused", () => { const w = world({ noPerm: true }); ok(w.ctx.page.act(w.mkP(1), "set", { enabled: false }).error); });
t("saved bad key falls back to mouse2", () => { const w = world({ settings: { key: "??" } }); const p = w.mkP(1); w.client["pkwand:hello"](p); eq(w.last(p, "pkwand:cfg").key, "mouse2"); });
t("v1.1.0: old default mouse3 migrates to mouse2 once; anim dropped; custom key kept", () => {
  const w = world({ settings: { key: "mouse3", anim: false } }); const p = w.mkP(1); w.client["pkwand:hello"](p); eq(w.last(p, "pkwand:cfg").key, "mouse2"); eq("anim" in w.last(p, "pkwand:cfg"), false);
  w.flush(); const saved = JSON.parse(fs.readFileSync(path.join(w.tmp, "data", "sixski-wand", "settings.json"), "utf8")); eq([saved.v110, "anim" in saved], [true, false]);
  const w2 = world({ settings: { key: "mouse3", v110: true } }); const p2 = w2.mkP(1); w2.client["pkwand:hello"](p2); eq(w2.last(p2, "pkwand:cfg").key, "mouse3");
  const w3 = world({ settings: { key: "g" } }); const p3 = w3.mkP(1); w3.client["pkwand:hello"](p3); eq(w3.last(p3, "pkwand:cfg").key, "g");
});
t("/checkwand reports server then asks client; report printed in English", () => {
  const w = world(); const p = w.mkP(1); w.handlers.chatCommand.forEach((f) => f(p, "/checkwand", "checkwand"));
  ok(w.chat.some(([, m]) => /\[WAND\] sixski-wand v1\.1\.0 - ON - stow after 20s - key mouse2/.test(m))); ok(w.last(p, "pkwand:check"));
  w.client["pkwand:report"](p, JSON.stringify({ stowed: true, mode: "lock", idle: 25, keyOk: true, cast: true, aim: true, block: true, busy: "", holders: "sixski-wand" }));
  ok(w.chat.some(([, m]) => /wand STOWED \(casting locked\) - idle 25s \/ 20s - key mouse2 \(bound\)/.test(m)), w.chat.map((c) => c[1]).join("\n"));
  ok(w.chat.some(([, m]) => /setCastingEnabled OK - blockCasts OK - setAimEnabled OK - busy no - casting held off by: sixski-wand/.test(m)));
});
t("no sixski-admin → warns, still serves cfg", () => { const w = world({ noAdmin: true }); ok(w.logs.some((l) => /sixski-admin not found/.test(l))); const p = w.mkP(1); w.client["pkwand:hello"](p); ok(w.last(p, "pkwand:cfg")); });
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
