// เทส Portkey_Bag v2.2.0 (ผล กิน / ดื่ม / มานา): node Portkey_Bag/test/v220.test.js
// จำลองเซิร์ฟด้วย vm · DATA_DIR ชี้ไปโฟลเดอร์ชั่วคราว ไม่แตะข้อมูลจริง
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const SRC = fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.stack.split("\n").slice(0, 2).join(" ")); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const yes = (c, m) => { if (!c) throw new Error(m || "not true"); };

// data = ไฟล์ข้อมูลเดิมบนเซิร์ฟ (ก่อนอัปเดต) { "shops.json": {...}, ... }
function world(data = {}, opts = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bag2-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const dataDir = path.join(tmp, "data", "Portkey_Bag");
  if (Object.keys(data).length) { fs.mkdirSync(dataDir, { recursive: true }); for (const [f, v] of Object.entries(data)) fs.writeFileSync(path.join(dataDir, f), JSON.stringify(v)); }
  const client = {}, logs = [], adminLog = [], players = [], pageEvents = [], pages = [], released = [], held = [];
  const host = {
    registerPage: (d) => { pages.push(d); return true; }, can: () => true, log: (type, a, tg, d) => adminLog.push({ type, d }), notify: () => {}, sidOf: (p) => p.id + 100,
    findPlayer: (sid) => players.find((p) => p.id + 100 === Number(sid)) || null, outranks: () => true, pageEvent: (p, id, ev, d) => pageEvents.push([ev, d]),
    release: (p) => released.push(p.id), hold: (p, o) => held.push([p.id, o]), refreshPage: () => {}, registerPerms: () => {}, menuKey: () => "home",
  };
  const exportsMap = { "sixski-admin": host, ...(opts.exports || {}) };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"),
    console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: (f) => { f(); return 0; }, clearTimeout: () => {}, Date, Math, JSON,
    Events: { on: () => {}, onClient: (n, f) => { client[n] = f; }, emit: () => {} },
    Exports: { get: (r) => { if (!(r in exportsMap)) throw new Error("no " + r); return exportsMap[r]; }, register: (n, v) => { ctx.__api = v; }, set: () => {} },
    PlayerManager: { getAll: () => players },
    Character: { create: () => ({ setVirtualWorld() {} }), destroy: () => {}, isAllowed: () => true },
  };
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  const mkP = (id, at = { x: 0, y: 0, z: 0 }, extra = {}) => { const out = []; const p = { id, nickname: "P" + id, accountId: "acc" + id, location: () => ({ ...at, yaw: 0, areaId: "Overland" }), emit: (e, d) => out.push([e, JSON.parse(d)]), clearProp() {}, ...extra }; p.out = out; players.push(p); return p; };
  const run = (code) => vm.runInContext(code, ctx);
  return { ctx, client, logs, adminLog, mkP, run, api: () => ctx.__api, pageEvents, pages, released, held, dataDir };
}

function needsWorld(withNeeds = true, withHud = true) {
  const calls = [];
  const exports = {};
  if (withNeeds) exports["rp-needs"] = { add: (p, stat, n) => calls.push(["needs", p.id, stat, n]), get: () => ({}) };
  if (withHud) exports["sixski-hud"] = { addMana: (p, n) => { calls.push(["mana", p.id, n]); return 50; } };
  const w = world({ "items.json": { soup: { label: "ซุป", weight: 1, maxStack: 10, category: "food", cmds: [] } } }, { exports });
  w.calls = calls;
  return w;
}
const save = (w, p, effects, extra = {}) => w.run(`extActions.itemSave`)(p, { id: "soup", cmds: [{ id: "c1", name: "กิน", consume: 1, effects, ...extra }] });

t("cleanEffect: eat / drink / mana kept, amount whole + clamped, 0 dropped", () => {
  const w = needsWorld(); const ce = w.run(`cleanEffect`);
  eq(ce({ type: "eat", amount: 20.7 }), { type: "eat", amount: 20 });
  eq(ce({ type: "drink", amount: 500 }), { type: "drink", amount: 100 });
  eq(ce({ type: "drink", amount: -30 }), { type: "drink", amount: -30 });
  eq(ce({ type: "mana", amount: 15 }), { type: "mana", amount: 15 });
  eq(ce({ type: "eat", amount: 0 }), null);
  eq(ce({ type: "eat" }), { type: "eat", amount: 20 }, "default 20");
});
t("use item: eat + drink + mana + heal all run, item used up", () => {
  const w = needsWorld(); const p = w.mkP(1, undefined, { health: 300, maxHealth: 1000, setHealth(v) { this.health = v; } });
  save(w, p, [{ type: "eat", amount: 20 }, { type: "drink", amount: 10 }, { type: "mana", amount: 25 }, { type: "heal", amount: 100 }]);
  w.api().give(p, "soup", 2);
  w.client["pkbag:use"](p, { itemId: "soup", cmd: "" });
  eq(w.calls, [["needs", 1, "food", 20], ["needs", 1, "water", 10], ["mana", 1, 25]]);
  eq(p.health, 400, "heal");
  eq(w.run(`acct`)(p).items.soup, 1, "consumed 1");
});
t("negative amount (spoiled food) lowers the bar", () => {
  const w = needsWorld(); const p = w.mkP(1);
  save(w, p, [{ type: "eat", amount: -10 }]);
  w.api().give(p, "soup", 1);
  w.client["pkbag:use"](p, { itemId: "soup", cmd: "" });
  eq(w.calls, [["needs", 1, "food", -10]]);
});
t("rp-needs / sixski-hud off: item still used, no crash, one warning each", () => {
  const w = needsWorld(false, false); const p = w.mkP(1);
  save(w, p, [{ type: "eat", amount: 20 }, { type: "mana", amount: 5 }]);
  w.api().give(p, "soup", 3);
  w.client["pkbag:use"](p, { itemId: "soup", cmd: "" });
  w.client["pkbag:use"](p, { itemId: "soup", cmd: "" });
  eq(w.run(`acct`)(p).items.soup, 1);
  eq(w.logs.filter((l) => /rp-needs is not running/.test(l)).length, 1, w.logs.join("\n"));
  eq(w.logs.filter((l) => /sixski-hud is not running/.test(l)).length, 1);
  yes(!p.out.some((e) => e[0] === "pkbag:msg" && /resource ที่ยังไม่ได้เปิด/.test(JSON.stringify(e[1]))), "not blocked as unknown effect");
});
t("admin page state tells the UI which bars can move", () => {
  const on = needsWorld(true, true), off = needsWorld(false, false);
  eq(on.run(`extState`)(on.mkP(1)).fxReady, { needs: true, mana: true, cure: false });
  eq(off.run(`extState`)(off.mkP(1)).fxReady, { needs: false, mana: false, cure: false });
});
t("another resource cannot take over the eat / drink / mana names", () => {
  const w = needsWorld();
  w.api().registerEffect({ type: "eat", label: "x", run() {} });
  eq(w.run(`customEffects.has("eat")`), false);
});
t("saved item keeps the effects after restart", () => {
  const w = needsWorld(); const p = w.mkP(1);
  save(w, p, [{ type: "anim", clips: ["/Game/A/B.C"], prop: "", seconds: 3 }, { type: "drink", amount: 15 }]);
  w.run(`flushAll()`);
  const disk = JSON.parse(fs.readFileSync(path.join(w.dataDir, "items.json"), "utf8"));
  eq(disk.soup.cmds[0].effects.map((e) => e.type), ["anim", "drink"]);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
