// เทสฝั่งเซิร์ฟ: รายการไอเท็ม + ให้/หักเงิน จากหน้าผู้เล่น · node sixski-admin/test/give.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
const ITEMS = [{ id: "bread", label: "ขนมปัง", icon: "🍞", image: "", category: "food" }, { id: "spider_fang", label: "เขี้ยวแมงมุม", icon: "🦷", image: "img/items/nope.png", category: "other" }];
const CATS = [{ id: "food", label: "อาหาร", icon: "🍽️" }, { id: "drink", label: "เครื่องดื่ม", icon: "🥤" }, { id: "other", label: "อื่น ๆ", icon: "📦" }];

// ---------------- ฝั่งเซิร์ฟ ----------------
function world(bag, opts = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "adm-"));
  const resDir = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(resDir, { recursive: true });
  fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(resDir, "package.json"));
  fs.mkdirSync(path.join(resDir, "server"), { recursive: true }); fs.copyFileSync(path.join(__dirname, "..", "server", "security.js"), path.join(resDir, "server", "security.js")); for (const f of ["snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(__dirname, "..", "server", f), path.join(resDir, "server", f));
  const errors = [], players = [];
  let api = null;
  const ctx = {
    require, console: { log() {}, warn() {}, error: (m) => errors.push(String(m)) }, process: { cwd: () => root },
    Events: { on() {}, onClient() {} },
    Exports: { get: (r) => (r === "Portkey_Bag" ? bag : null), register: (n, a) => { api = a; } },
    PlayerManager: { getAll: () => players }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, JSON, Date, Math,
  };
  vm.createContext(ctx);
  const dd = path.join(root, "data", "sixski-admin"); fs.mkdirSync(dd, { recursive: true }); fs.writeFileSync(path.join(dd, "ranks.json"), JSON.stringify({ ranks: [], members: { acc10000000000: { rank: "head", name: "Admin" } }, topics: [], topicOf: {} }));
  const src = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
  vm.runInContext(src + "\n;globalThis.__A = ACTIONS; globalThis.__perms = permsFor;", ctx, { filename: "main.js" });
  const mk = (id, name) => { const p = { id, nickname: name, accountId: `acc${id}0000000000`, got: [], emit(e, d) { p.got.push([e, JSON.parse(d)]); } }; players.push(p); return p; };
  return { A: ctx.__A, perms: ctx.__perms, api: () => api, errors, mk };
}
const lastData = (p, kind) => p.got.filter((g) => g[0] === "sixski:data" && g[1].kind === kind).map((g) => g[1].data).pop();
const notes = (p) => p.got.filter((g) => /notify|toast/.test(g[0])).map((g) => JSON.stringify(g[1])).join("|");
{
  const calls = [];
  const w = world({ items: () => ITEMS, categories: () => CATS, currency: () => "ซิกเกิ้ล", galleonName: () => "เกลเลียน" });
  const me = w.mk(1, "Admin"), other = w.mk(2, "Luna");
  w.api().registerPage({ id: "bag", resource: "Portkey_Bag", state: () => ({}), act: (p, type, d) => { calls.push([type, d]); return d.amount > 900 ? { error: "ของเต็มกระเป๋า" } : `${type} ok`; } });
  w.A.giveList(me, {});
  const g = lastData(me, "give");
  ok("server: giveList sends items + cats + money names", g && g.available && g.items.length === 2 && g.cats.length === 3 && g.galleonName === "เกลเลียน", JSON.stringify(g));
  w.A.giveMoney(me, { targetId: 2, cur: "g", amount: -30 });
  ok("server: giveMoney (take galleon) goes to Portkey_Bag money", JSON.stringify(calls.at(-1)) === JSON.stringify(["money", { quiet: true, sid: 2, cur: "g", amount: -30 }]), JSON.stringify(calls.at(-1)));
  w.A.giveMoney(me, { cur: "s", amount: 999 });
  ok("server: no target = self", calls.at(-1)[1].sid === 1);
  ok("server: bag error shown to admin", /ของเต็มกระเป๋า/.test(notes(me)), notes(me));
  w.A.giveMoney(me, { targetId: 77, cur: "s", amount: 1 });
  ok("server: offline target refused", /ไม่พบผู้เล่น/.test(notes(me)) && calls.length === 2, notes(me));
}
{
  const w = world(null);
  const me = w.mk(1, "Admin");
  w.A.giveList(me, {});
  ok("server: no Portkey_Bag -> available false", lastData(me, "give").available === false);
  w.A.giveMoney(me, { cur: "s", amount: 1 });
  ok("server: no bag page -> clear message", /ไม่พบระบบกระเป๋า/.test(notes(me)), notes(me));
}

// หน้า แจกของ ย้ายไป Portkey_Bag (v1.36.0): เทสหน้าจออยู่ที่ Portkey_Bag/test/give-ui.test.js
ok("server: charId for other resources", (() => { const w = world(null), me = w.mk(1, "Admin"); return w.api().charId(me) === ""; })());
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
