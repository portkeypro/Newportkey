// เทสการแบ่งของปาร์ตี้ (v1.13.0 + sixski-party 1.1.0 shareOf): node sixski-dungeon/test/party-share.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };

function world(share) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dunp-"));
  const resDir = path.join(tmp, "resources", "sixski-dungeon"); fs.mkdirSync(resDir, { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  const handlers = {}, client = {}, logs = [], got = [];
  const catalog = [{ id: "fur", label: "Fur", icon: "🧶" }];
  const full = new Set();
  const B = {
    items: () => catalog,
    canAdd: (p) => (full.has(p.id) ? { ok: false, msg: "กระเป๋าเต็ม" } : { ok: true }),
    give: (p, id, n) => { got.push([p.nickname, id, n]); return { ok: true }; },
    addMoney: (p, n) => { got.push([p.nickname, "money", n]); return { ok: true }; },
    currency: () => "S",
  };
  const players = [];
  const mkP = (id, name, loc) => { const out = { ev: [] }; const p = { id, nickname: name, accountId: "a" + id, location: () => ({ ...loc, areaId: "Overland" }), emit: (e, d) => out.ev.push([e, JSON.parse(d)]), sendChat: () => {} }; p.out = out; players.push(p); return p; };
  const PT = {
    partyIdOf: (p) => (p.id <= 3 ? 7 : null),
    membersOf: (p) => (p.id <= 3 ? players.filter((m) => m.id <= 3) : [p]),
    leaderName: () => "A", shareM: () => 60,
    ...(share === "old" ? {} : { shareOf: (p) => (p.id <= 3 ? { ...share } : null) }),
  };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0, clearTimeout: () => {}, Date, Math, JSON,
    Events: { on: (n, f) => { (handlers[n] = handlers[n] || []).push(f); }, onClient: (n, f) => { client[n] = f; } },
    Exports: { get: (r) => (r === "Portkey_Bag" ? B : r === "sixski-party" ? PT : null), register: () => {}, set: () => {} },
    PlayerManager: { getAll: () => players },
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  return { ctx, handlers, client, logs, got, mkP, players, full };
}
const run = (w, c) => vm.runInContext(c, w.ctx);
function drop(w, owner) { run(w, `dropOnGround({ name: "D", areaId: "Overland" }, "fur", 1, byId(${owner.id}), { x: 0, y: 0, z: 95 }, null, 7)`); }
const notes = (p) => p.out.ev.filter((e) => e[0] === "pkdun:notify").map((e) => e[1].msg);
// ฆ่ามอน 1 ตัว (exp 100) · dmg = { playerId: damage }
function kill(w, dmg) {
  const exp = [];
  run(w, `dun.list.push({ id: "d1", name: "D", areaId: "Overland", minLevel: 0, spawns: [{ id: "s1", enemy: "X", exp: 100, drops: [] }] }); settings.groundOn = false;`);
  w.ctx.__exp = exp;
  run(w, `addExp = (p, n) => { __exp.push([p.nickname, n]); return null; }; dropsFor = () => [];`);
  run(w, `live.set(99, { d: "d1", slot: "s:s1", dmg: new Map(${JSON.stringify(Object.entries(dmg).map(([k, v]) => [Number(k), v]))}) })`);
  for (const f of w.handlers.npcDied) f(99, "X", 1, []);
  return exp.sort();
}

t("loot share ON: picker's item goes to a random nearby member", () => {
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const w = world({ loot: true, exp: true });
    const a = w.mkP(1, "A", { x: 0, y: 0, z: 95 }); w.mkP(2, "B", { x: 200, y: 0, z: 95 }); w.mkP(3, "C", { x: 500000, y: 0, z: 95 });
    drop(w, a); w.client["pkdun:pick"](a);
    eq(w.got.length, 1); seen.add(w.got[0][0]);
  }
  eq([...seen].sort(), ["A", "B"], "C is too far, never gets it");
});
t("loot share ON: both get a message when shared", () => {
  for (let i = 0; i < 40; i++) {
    const w = world({ loot: true, exp: true });
    const a = w.mkP(1, "A", { x: 0, y: 0, z: 95 }), b = w.mkP(2, "B", { x: 100, y: 0, z: 95 });
    drop(w, a); w.client["pkdun:pick"](a);
    if (w.got[0][0] !== "B") continue;
    if (!notes(a).some((m) => /สุ่มไปให้ B/.test(m))) throw new Error(JSON.stringify(notes(a)));
    if (!notes(b).some((m) => /A เก็บ .* สุ่มมาให้คุณ/.test(m))) throw new Error(JSON.stringify(notes(b)));
    if (!b.out.ev.some((e) => e[0] === "pkdun:picked")) throw new Error("B no picked event");
    return;
  }
  throw new Error("never shared to B in 40 tries");
});
t("loot share ON: member with full bag is skipped", () => {
  for (let i = 0; i < 20; i++) {
    const w = world({ loot: true, exp: true });
    const a = w.mkP(1, "A", { x: 0, y: 0, z: 95 }); w.mkP(2, "B", { x: 100, y: 0, z: 95 }); w.full.add(2);
    drop(w, a); w.client["pkdun:pick"](a); eq(w.got[0][0], "A");
  }
});
t("loot share OFF: picker keeps", () => {
  for (let i = 0; i < 20; i++) {
    const w = world({ loot: false, exp: true });
    const a = w.mkP(1, "A", { x: 0, y: 0, z: 95 }); w.mkP(2, "B", { x: 100, y: 0, z: 95 });
    drop(w, a); w.client["pkdun:pick"](a); eq(w.got, [["A", "fur", 1]]);
  }
});
t("sixski-party 1.0.0 (no shareOf) = shares like ON", () => {
  const seen = new Set();
  for (let i = 0; i < 40; i++) {
    const w = world("old");
    const a = w.mkP(1, "A", { x: 0, y: 0, z: 95 }); w.mkP(2, "B", { x: 100, y: 0, z: 95 });
    drop(w, a); w.client["pkdun:pick"](a); seen.add(w.got[0][0]);
  }
  eq([...seen].sort(), ["A", "B"]);
});
t("solo player not in party: keeps own pick", () => {
  const w = world({ loot: true, exp: true });
  const s = w.mkP(5, "S", { x: 0, y: 0, z: 95 });
  run(w, `dropOnGround({ name: "D", areaId: "Overland" }, "fur", 1, byId(5), { x: 0, y: 0, z: 95 }, null, null)`);
  w.client["pkdun:pick"](s); eq(w.got, [["S", "fur", 1]]);
});
t("EXP share ON: split equally among nearby members (even non-hitters)", () => {
  const w = world({ loot: true, exp: true });
  w.mkP(1, "A", { x: 0, y: 0, z: 95 }); w.mkP(2, "B", { x: 100, y: 0, z: 95 });
  eq(kill(w, { 1: 90, 2: 0 }), [["A", 50], ["B", 50]]);
});
t("EXP share OFF: by own damage, non-hitter gets nothing", () => {
  const w = world({ loot: true, exp: false });
  w.mkP(1, "A", { x: 0, y: 0, z: 95 }); w.mkP(2, "B", { x: 100, y: 0, z: 95 }); w.mkP(3, "C", { x: 100, y: 100, z: 95 });
  eq(kill(w, { 1: 75, 2: 25 }), [["A", 75], ["B", 25]]);
});
t("/duncheck shows party share state in English", () => {
  const w = world({ loot: false, exp: true });
  const a = w.mkP(1, "A", { x: 0, y: 0, z: 95 }); const chat = []; a.sendChat = (m) => chat.push(m);
  for (const f of w.handlers.chatCommand) f(a, "/duncheck", "duncheck");
  if (!chat.some((l) => /Party #7: loot share OFF .* EXP share ON/.test(l))) throw new Error(JSON.stringify(chat));
});
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
