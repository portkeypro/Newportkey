// เซิร์ฟจำลองสำหรับเทส Portkey_Shop: รัน Portkey_Bag + Portkey_Shop จริงใน vm คนละกล่อง (Exports ใช้ร่วมกัน)
// DATA_DIR ชี้ไปโฟลเดอร์ชั่วคราว ไม่แตะข้อมูลจริง
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const SHOP = path.join(__dirname, "..");
const BAG = path.join(SHOP, "..", "Portkey_Bag");

// opts: { bagData: { "shops.json": ... }, shopData: {...}, perms: (player, key) => bool, noBag, noStart }
function world(opts = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "shop-"));
  const mkRes = (name) => { const d = path.join(tmp, "resources", name); fs.mkdirSync(path.join(d, "defaults"), { recursive: true }); fs.writeFileSync(path.join(d, "package.json"), "{}"); if (fs.existsSync(path.join(SHOP, "..", name, "server", "economy.js"))) { fs.mkdirSync(path.join(d, "server"), { recursive: true }); fs.copyFileSync(path.join(SHOP, "..", name, "server", "economy.js"), path.join(d, "server", "economy.js")); fs.mkdirSync(path.join(tmp, "data", name), { recursive: true }); fs.writeFileSync(path.join(tmp, "data", name, "before-economy.json"), JSON.stringify({ v: 1, at: "", status: "undone", before: {}, notes: [], data: null })); } return d; };   // economy.js: เทสชุดนี้ใช้ค่าเดิม
  const bagDir = mkRes("Portkey_Bag"), shopDir = mkRes("Portkey_Shop");
  fs.copyFileSync(path.join(BAG, "defaults", "items.json"), path.join(bagDir, "defaults", "items.json"));
  fs.mkdirSync(path.join(bagDir, "server"), { recursive: true }); for (const f of ["pack.js", "gifts.js"]) fs.copyFileSync(path.join(BAG, "server", f), path.join(bagDir, "server", f));
  const put = (res, data) => { if (!data) return; const d = path.join(tmp, "data", res); fs.mkdirSync(d, { recursive: true }); for (const [f, v] of Object.entries(data)) fs.writeFileSync(path.join(d, f), JSON.stringify(v)); };
  put("Portkey_Bag", opts.bagData); put("Portkey_Shop", opts.shopData);
  const players = [], adminLog = [], toasts = [], pages = [], perms = [], held = [], released = [], refreshed = [], chars = { made: [], gone: [] };
  const host = {
    registerPage: (d) => { pages.push(d); return true; }, unregisterPage() {}, can: (p, k) => (opts.perms ? opts.perms(p, k) : true),
    log: (type, a, tg, d) => adminLog.push({ type, d }), notify: (p, m, ok) => toasts.push([p.id, m, ok !== false]), sidOf: (p) => p.id + 100,
    findPlayer: (sid) => players.find((p) => p.id + 100 === Number(sid)) || null, outranks: () => true, pageEvent() {},
    release: (p, page) => released.push([p.id, page]), hold: (p, o) => held.push([p.id, o]), refreshPage: (id) => refreshed.push(id),
    registerPerms: (res, list, group) => perms.push([res, list.map((x) => x[0]), group]), menuKey: () => "home",
  };
  const exportsMap = { "sixski-admin": host };
  const logs = [];
  const run = (name, file, dir) => {
    const client = {}, on = {};
    const ctx = {
      require, process: { cwd: () => tmp }, __dirname: path.join(dir, "server"), Buffer,
      console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
      setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { f(); return 0; }, clearTimeout() {}, Date, Math, JSON,
      Events: { on: (n, f) => { const g = on[n]; on[n] = g ? (...a) => { g(...a); return f(...a); } : f; }, onClient: (n, f) => { client[n] = f; }, emit() {} },
      Exports: { get: (r) => { if (!(r in exportsMap)) throw new Error("no " + r); return exportsMap[r]; }, register: (n, v) => { exportsMap[name] = v; } },
      PlayerManager: { getAll: () => players },
      Character: { create: (k, m) => { chars.made.push([k, m]); return { setVirtualWorld() {} }; }, destroy: (k) => chars.gone.push(k), isAllowed: () => true },
    };
    vm.runInNewContext(fs.readFileSync(file, "utf8"), ctx, { filename: name + ".js" });
    return { client, on, run: (c) => vm.runInContext(c, ctx) };
  };
  const bag = opts.noBag ? null : run("Portkey_Bag", path.join(BAG, "server", "main.js"), bagDir);
  const shop = run("Portkey_Shop", path.join(SHOP, "server", "main.js"), shopDir);
  if (!opts.noStart) { if (bag) bag.run("startUp()"); shop.run("startUp()"); }
  const mkP = (id, at = { x: 0, y: 0, z: 0 }) => { const out = []; const p = { id, nickname: "P" + id, accountId: "acc" + id, location: () => ({ ...at, yaw: 0, areaId: "Overland" }), emit: (e, d) => out.push([e, JSON.parse(d)]), clearProp() {}, chat: [], sendChat: (t) => p.chat.push(t) }; p.out = out; players.push(p); return p; };
  return {
    tmp, bag, shop, B: () => exportsMap.Portkey_Bag, S: () => exportsMap.Portkey_Shop, setApi: (r, v) => { if (v) exportsMap[r] = v; else delete exportsMap[r]; }, mkP, logs, adminLog, toasts, pages, perms, held, released, refreshed, chars,
    dataDir: (res) => path.join(tmp, "data", res),
  };
}
const last = (p, ev) => { const x = p.out.filter((e) => e[0] === ev).pop(); return x && x[1]; };
function runner() {
  let pass = 0, fail = 0;
  const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.stack.split("\n").slice(0, 2).join(" ")); } };
  const done = () => { console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1); };
  return { t, done };
}
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const yes = (c, m) => { if (!c) throw new Error(m || "not true"); };
module.exports = { world, last, runner, eq, yes };
