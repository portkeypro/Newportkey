// เทสมอนเลือกเป้า + หลอดเลือดมอน (v1.10.0): node sixski-dungeon/test/aggro.test.js
// จำลองโลกด้วย vm · ไม่แตะไฟล์ data จริง (DATA_DIR ชี้ไปโฟลเดอร์ชั่วคราว)
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const ok = (v, m) => { if (!v) throw new Error(m || "not true"); };

function world(opts = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dunag-"));
  const resDir = path.join(tmp, "resources", "sixski-dungeon"); fs.mkdirSync(resDir, { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  const data = path.join(tmp, "data", "sixski-dungeon"); fs.mkdirSync(data, { recursive: true });
  fs.writeFileSync(path.join(data, "dungeons.json"), JSON.stringify({ list: [{ id: "d1", name: "Cave", on: true, x: 0, y: 0, z: 0, radiusM: 80, areaId: "Overland", spawns: [{ id: "s1", enemy: "SpiderVenomous", count: 1, respawnSec: 60, x: 0, y: 0, z: 0, hpMult: 2 }], boss: null, entrances: [] }] }));
  if (opts.settings) fs.writeFileSync(path.join(data, "settings.json"), JSON.stringify(opts.settings));
  const handlers = {}, logs = [], npcs = [], players = [];
  class Npc {
    constructor(enemy, o) { this.id = 100 + npcs.length; this.enemyId = enemy; this.position = { x: o.x, y: o.y, z: o.z }; this.alive = true; this.disposition = o.disposition; this.health = 500; this.maxHealth = 1000; this.targetPlayerId = 0; this.targetType = 0; this.calls = []; this.perceptionEnabled = true; this.idle = "native"; this.home = null; npcs.push(this); }
    setTeam(t) { this.calls.push(["setTeam", t]); this.team = t; return true; }
    forceTarget(id) { this.calls.push(["forceTarget", id]); this.targetPlayerId = id; }
    moveTo(x, y, z, o) { this.calls.push(["moveTo", x, y, z, o && o.gait]); return true; }
    stop() { this.calls.push(["stop"]); }
    setHealth(h) { this.calls.push(["setHealth", h]); this.health = h; }
    setRewardPolicy() {} setDamageTakenMultiplier() {} destroy() { this.alive = false; }
  }
  const mkP = (id, name, loc) => { const out = { ev: [], chat: [] }; const p = { id, nickname: name, accountId: "a" + id, loc: { ...loc }, dead: false, location() { return { ...this.loc, yaw: 0, areaId: "Overland" }; }, isDead() { return this.dead; }, emit: (e, d) => out.ev.push([e, JSON.parse(d)]), sendChat: (m) => out.chat.push(m), setMaxHealth() {}, setHealth() {} }; p.out = out; players.push(p); return p; };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0, clearTimeout: () => {}, Date, Math, JSON,
    Events: { on: (n, f) => { (handlers[n] = handlers[n] || []).push(f); }, onClient: () => {} },
    Exports: { get: () => null, register: () => {}, set: () => {} },
    PlayerManager: { getAll: () => players },
    NPC: { create: (enemy, o) => new Npc(enemy, o) },
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  const run = (code) => vm.runInContext(code, ctx);
  const spawn = () => { run(`spawnOne(dunById("d1"), "s:s1", dunById("d1").spawns[0], dunById("d1").spawns[0])`); const n = npcs[npcs.length - 1]; n.position = { x: 0, y: 0, z: 0 }; run(`live.get(${n.id}).home = { x: 0, y: 0, z: 0 }`); return n; };
  const fire = (ev, ...a) => (handlers[ev] || []).forEach((f) => f(...a));
  return { ctx, run, spawn, mkP, players, npcs, logs, fire };
}
const last = (n, k) => n.calls.filter((c) => c[0] === k).pop();

t("spawn: same team, game perception stays on", () => {
  const w = world(); const n = w.spawn();
  eq(n.team, "Goblin"); eq(n.perceptionEnabled, true);
});
t("idle monster: nearest player inside aggro range gets targeted, far one does not", () => {
  const w = world(); const n = w.spawn();
  w.mkP(1, "Far", { x: 2500, y: 0, z: 0 }); const b = w.mkP(2, "Near", { x: 800, y: 0, z: 0 }); w.mkP(3, "Mid", { x: 1200, y: 0, z: 0 });
  w.run("aggroTick()");
  eq(last(n, "forceTarget"), ["forceTarget", b.id]);
});
t("nobody in range → no target, monster at home stays", () => {
  const w = world(); const n = w.spawn(); w.mkP(1, "Far", { x: 2000, y: 0, z: 0 });
  w.run("aggroTick()"); eq(last(n, "forceTarget"), undefined); eq(last(n, "moveTo"), undefined);
});
t("player stands at the spawn point and fights → monster keeps fighting (no walk away)", () => {
  const w = world(); const n = w.spawn(); w.mkP(1, "A", { x: 200, y: 0, z: 0 });
  for (let i = 0; i < 5; i++) w.run("aggroTick()");
  eq(n.targetPlayerId, 1); eq(last(n, "moveTo"), undefined); eq(n.perceptionEnabled, true);
});
t("game's own fight: target runs past leash (50 m) → release + walk home with perception off, heal + perception on at home", () => {
  const w = world(); const n = w.spawn(); const p = w.mkP(1, "A", { x: 500, y: 0, z: 0 });
  n.targetPlayerId = 1; n.targetType = 1; w.run("aggroTick()"); eq(last(n, "moveTo"), undefined);
  p.loc.x = 5500; n.position = { x: 3000, y: 0, z: 0 }; w.run("aggroTick()");
  eq(last(n, "forceTarget"), ["forceTarget", 0]); eq(last(n, "moveTo").slice(0, 5), ["moveTo", 0, 0, 0, "jog"]); eq(n.perceptionEnabled, false);
  ok(w.logs.some((l) => /leash .*ห่างจุดเกิด 55\.0 ม\. เกินระยะกลับ 50 ม\./.test(l)), "log has reason + distance");
  n.position = { x: 100, y: 0, z: 0 }; w.run("aggroTick()");
  eq(last(n, "setHealth"), ["setHealth", 1000]); eq(n.perceptionEnabled, true);
});
t("hit while walking home by a player inside leash → stops and fights back", () => {
  const w = world(); const n = w.spawn(); const p = w.mkP(1, "A", { x: 500, y: 0, z: 0 });
  w.run("aggroTick()"); p.loc.x = 5500; n.position = { x: 3000, y: 0, z: 0 }; w.run("aggroTick()");
  const q = w.mkP(2, "B", { x: 2800, y: 0, z: 0 });
  w.fire("npcDamaged", n.id, q.id, 50);
  eq(n.targetPlayerId, 2); eq(n.perceptionEnabled, true); ok(n.calls.some((c) => c[0] === "stop"));
});
t("target dies → released, next tick the nearest other player is targeted", () => {
  const w = world(); const n = w.spawn(); const a = w.mkP(1, "A", { x: 300, y: 0, z: 0 }); w.mkP(2, "B", { x: 900, y: 0, z: 0 });
  w.run("aggroTick()"); eq(n.targetPlayerId, 1);
  a.dead = true; w.run("aggroTick()"); eq(n.targetPlayerId, 0); w.run("aggroTick()"); eq(n.targetPlayerId, 2);
});
t("disconnect releases the force; nobody left and away from home → walks home", () => {
  const w = world(); const n = w.spawn(); const a = w.mkP(1, "A", { x: 300, y: 0, z: 0 });
  w.run("aggroTick()"); w.players.length = 0; w.fire("playerDisconnect", a);
  eq(last(n, "forceTarget"), ["forceTarget", 0]); eq(last(n, "moveTo"), undefined);
  n.position = { x: 1500, y: 0, z: 0 }; w.run("aggroTick()"); ok(last(n, "moveTo"));
});
t("player in the dungeon area but no map recorded (walked in) still counts", () => {
  const w = world(); w.run(`dunById("d1").map = "/Game/Levels/Dungeon/X"`); const n = w.spawn(); w.mkP(1, "A", { x: 300, y: 0, z: 0 });
  w.run("aggroTick()"); eq(n.targetPlayerId, 1);
});
t("hit while idle from outside aggro (inside leash) → fights back", () => {
  const w = world(); const n = w.spawn(); w.mkP(1, "Sniper", { x: 2500, y: 0, z: 0 });
  w.fire("npcDamaged", n.id, 1, 50); eq(n.targetPlayerId, 1);
});
t("aggro off: team cleared, perception on, no forcing", () => {
  const w = world({ settings: { aggroOn: false } }); const n = w.spawn(); w.mkP(1, "A", { x: 300, y: 0, z: 0 });
  w.run("aggroTick()"); eq(n.team, null); eq(n.perceptionEnabled, true); eq(last(n, "forceTarget"), undefined);
});
t("mob hp: sends nearby mob with hpMult-scaled numbers, Thai group name and head height", () => {
  const w = world(); const n = w.spawn(); const p = w.mkP(1, "A", { x: 500, y: 0, z: 0 });
  w.run("mobHpTick()");
  const m = p.out.ev.filter((e) => e[0] === "pkdun:mobs").pop()[1];
  eq(m.list.length, 1); eq(m.list[0].h, 760); eq(m.list[0].m, 1760); eq(m.list[0].n, "แมงมุม"); eq(m.list[0].z, 140); eq(m.num, true);
});
t("mob hp: at the game's 12% kill line the bar shows 0, full health shows full", () => {
  const w = world(); const n = w.spawn(); const p = w.mkP(1, "A", { x: 500, y: 0, z: 0 });
  n.health = 120; w.run("mobHpTick()");
  let m = p.out.ev.filter((e) => e[0] === "pkdun:mobs").pop()[1].list[0]; eq([m.h, m.m], [0, 1760]);
  n.health = 1000; w.run("mobHpTick()");
  m = p.out.ev.filter((e) => e[0] === "pkdun:mobs").pop()[1].list[0]; eq(m.h, m.m);
  n.alive = false; w.run("mobHpTick()"); eq(p.out.ev.filter((e) => e[0] === "pkdun:mobs").pop()[1].list, []);
});
t("mob hp: out of range / unchanged → nothing new; /mobhp turns it off for that character", () => {
  const w = world(); w.spawn(); const p = w.mkP(1, "A", { x: 500, y: 0, z: 0 }); const far = w.mkP(2, "F", { x: 5000, y: 0, z: 0 });
  w.run("mobHpTick()"); w.run("mobHpTick()");
  eq(p.out.ev.filter((e) => e[0] === "pkdun:mobs").length, 1);
  eq(far.out.ev.filter((e) => e[0] === "pkdun:mobs").pop()[1].list, []);
  w.fire("chatCommand", p, "/mobhp", "mobhp");
  ok(/OFF/.test(p.out.chat.pop()));
  w.run("mobHpTick()"); eq(p.out.ev.filter((e) => e[0] === "pkdun:mobs").pop()[1].list, []);
  eq(w.run(`lv.byAcc["a1"].mobHpOff`), true);
});
t("mob hp: server switch off → empty list", () => {
  const w = world({ settings: { mobHp: { on: false } } }); w.spawn(); const p = w.mkP(1, "A", { x: 500, y: 0, z: 0 });
  w.run("mobHpTick()"); eq(p.out.ev.filter((e) => e[0] === "pkdun:mobs").pop()[1].list, []);
});
t("admin settings: ranges clamp, bad team rejected, toggling aggro re-applies to live mobs", () => {
  const w = world(); const n = w.spawn();
  w.run(`globalThis.__host = { can: () => true, log() {}, refreshPage() {}, registerPage() {} }; hostApi = __host;`);
  eq(w.run(`ADMIN.settings({ id: 9 }, { aggroM: 999, leashM: 1 })`), "บันทึกแล้ว");
  eq(w.run("settings.aggroM"), 200); eq(w.run("settings.leashM"), 5);
  eq(w.run(`ADMIN.settings({ id: 9 }, { mobTeam: "Bad Team!" })`).error !== undefined, true);
  w.run(`ADMIN.settings({ id: 9 }, { aggroOn: false })`); eq(n.team, null);
  w.run(`ADMIN.settings({ id: 9 }, { aggroOn: true })`); eq(n.team, "Goblin"); eq(n.perceptionEnabled, true);
  w.run(`ADMIN.settings({ id: 9 }, { mobHp: { rangeM: 500, bossOnly: true } })`); eq(w.run("settings.mobHp.rangeM"), 100); eq(w.run("settings.mobHp.bossOnly"), true); eq(w.run("settings.mobHp.numbers"), true);
});
console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
