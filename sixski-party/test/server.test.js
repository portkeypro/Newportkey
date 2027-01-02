// เทสฝั่งเซิร์ฟ sixski-party v1.2.0: node sixski-party/test/server.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };

function world(saved) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "party-"));
  const resDir = path.join(tmp, "resources", "sixski-party"); fs.mkdirSync(resDir, { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  if (saved) { const dd = path.join(tmp, "data", "sixski-party"); fs.mkdirSync(dd, { recursive: true }); fs.writeFileSync(path.join(dd, "settings.json"), JSON.stringify(saved)); }
  const handlers = {}, client = {}, logs = [], exportsReg = {};
  const players = [];
  const mkP = (id, name) => { const out = []; const p = { id, nickname: name, accountId: "a" + id, location: () => ({ x: id * 100, y: 0, z: 0, areaId: "Overland" }), emit: (e, d) => out.push([e, JSON.parse(d)]) }; p.out = out; players.push(p); return p; };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0, clearTimeout: () => {}, Date, Math, JSON,
    Events: { on: (n, f) => { (handlers[n] = handlers[n] || []).push(f); }, onClient: (n, f) => { client[n] = f; } },
    Exports: { get: (r) => (r === "sixski-admin" ? { registerPage() {}, registerPerms() {}, can: () => true, log() {}, refreshPage() {} } : null), register: (n, v) => { exportsReg[n] = v; } },
    PlayerManager: { getAll: () => players },
  };
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  const act = (p, d) => client["pkparty:act"](p, JSON.stringify(d));
  const notes = (p) => p.out.filter((e) => e[0] === "pkparty:notify").map((e) => e[1].msg);
  const lastState = (p) => p.out.filter((e) => e[0] === "pkparty:state" || e[0] === "pkparty:win").map((e) => e[1]).pop();
  return { ctx, client, logs, mkP, act, notes, lastState, api: exportsReg.api };
}
function party3(w) {
  const a = w.mkP(1, "A"), b = w.mkP(2, "B"), c = w.mkP(3, "C");
  w.act(a, { type: "invite", id: 2 }); w.act(b, { type: "accept" });
  w.act(a, { type: "invite", id: 3 }); w.act(c, { type: "accept" });
  return { a, b, c };
}

t("default key is L", () => { const w = world(); const a = w.mkP(1, "A"); w.client["pkparty:hello"](a); eq(w.lastState(a).cfg.key, "l"); });
t("saved key P moves to L once, logs it", () => {
  const w = world({ key: "p" }); const a = w.mkP(1, "A"); w.client["pkparty:hello"](a);
  eq(w.lastState(a).cfg.key, "l"); if (!w.logs.some((l) => /key P moved to L/.test(l))) throw new Error(w.logs.join("\n"));
});
t("saved key P after migration stays P (admin chose it)", () => { const w = world({ key: "p", keyV11: true }); const a = w.mkP(1, "A"); w.client["pkparty:hello"](a); eq(w.lastState(a).cfg.key, "p"); });
t("other saved key untouched", () => { const w = world({ key: "o" }); const a = w.mkP(1, "A"); w.client["pkparty:hello"](a); eq(w.lastState(a).cfg.key, "o"); });
t("new party takes admin defaults for share", () => {
  const w = world({ shareLoot: false, shareExp: true }); const { a } = party3(w);
  eq(w.lastState(a).party.share, { loot: false, exp: true }); eq(w.api.shareOf(a), { loot: false, exp: true });
});
t("leader toggles share, everyone notified, API follows", () => {
  const w = world(); const { a, b, c } = party3(w);
  eq(w.api.shareOf(b), { loot: true, exp: true });
  w.act(a, { type: "share", key: "exp", on: false });
  eq(w.api.shareOf(c), { loot: true, exp: false }); eq(w.lastState(b).party.share.exp, false);
  for (const p of [a, b, c]) if (!w.notes(p).some((m) => /แบ่ง EXP: ปิด/.test(m))) throw new Error(p.nickname + " " + JSON.stringify(w.notes(p)));
});
t("member cannot toggle share", () => {
  const w = world(); const { a, b } = party3(w);
  w.act(b, { type: "share", key: "loot", on: false });
  eq(w.api.shareOf(a).loot, true); if (!w.notes(b).some((m) => /เฉพาะหัวหน้า/.test(m))) throw new Error(JSON.stringify(w.notes(b)));
});
t("bad share key refused", () => { const w = world(); const { a } = party3(w); w.act(a, { type: "share", key: "gold", on: false }); if (!w.notes(a).some((m) => /ไม่ถูกต้อง/.test(m))) throw new Error(JSON.stringify(w.notes(a))); });
t("shareOf without party = null", () => { const w = world(); const s = w.mkP(9, "S"); eq(w.api.shareOf(s), null); });
t("give leader: new leader + all notified", () => {
  const w = world(); const { a, b, c } = party3(w);
  w.act(a, { type: "lead", id: 2 });
  eq(w.api.partyOf(a).leader, 2);
  for (const p of [a, b, c]) if (!w.notes(p).some((m) => /B เป็นหัวหน้าปาร์ตี้แล้ว/.test(m))) throw new Error(JSON.stringify(w.notes(p)));
  w.act(a, { type: "share", key: "loot", on: false }); eq(w.api.shareOf(a).loot, true, "old leader can no longer toggle");
});
t("give leader to self refused", () => { const w = world(); const { a } = party3(w); w.act(a, { type: "lead", id: 1 }); eq(w.api.partyOf(a).leader, 1); });
t("give leader: only leader can", () => { const w = world(); const { b } = party3(w); w.act(b, { type: "lead", id: 3 }); eq(w.api.partyOf(b).leader, 1); });
t("kick still works", () => { const w = world(); const { a, c } = party3(w); w.act(a, { type: "kick", id: 3 }); eq(w.api.partyOf(c), null); eq(w.api.partyOf(a).members, [1, 2]); });
t("admin settings save shareLoot / shareExp", () => {
  const w = world(); w.ctx.hostOk = true;
  const r = vm.runInContext(`ADMIN.settings({}, { shareLoot: false })`, w.ctx);
  if (!/ปาร์ตี้ที่ตั้งใหม่/.test(r)) throw new Error(r);
  eq(vm.runInContext("settings.shareLoot", w.ctx), false);
});
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
