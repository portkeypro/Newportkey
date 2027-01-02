// เซิร์ฟจำลองสำหรับเทส Portkey_Farm v3.0.0: รัน Portkey_Bag + Portkey_Farm จริงใน vm คนละกล่อง (Exports ใช้ร่วมกัน)
// sixski-admin / sixski-hud เป็นตัวจำลอง · DATA_DIR ชี้ไปโฟลเดอร์ชั่วคราว ไม่แตะข้อมูลจริง
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const FARM = path.join(__dirname, "..");
const BAG = path.join(FARM, "..", "Portkey_Bag");

// opts: { farmData: { "plants.json": ... }, perms: (player, key) => bool, noHud, noHost, mana }
function world(opts = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "farm-"));
  const mkRes = (name, src) => {
    const d = path.join(tmp, "resources", name);
    fs.mkdirSync(path.join(d, "defaults"), { recursive: true });
    fs.writeFileSync(path.join(d, "package.json"), "{}");
    if (src && fs.existsSync(path.join(src, "defaults"))) for (const f of fs.readdirSync(path.join(src, "defaults"))) fs.copyFileSync(path.join(src, "defaults", f), path.join(d, "defaults", f));
    if (src && fs.existsSync(path.join(src, "gamedata"))) { fs.mkdirSync(path.join(d, "gamedata"), { recursive: true }); for (const f of fs.readdirSync(path.join(src, "gamedata"))) fs.copyFileSync(path.join(src, "gamedata", f), path.join(d, "gamedata", f)); }
    return d;
  };
  const bagDir = mkRes("Portkey_Bag", BAG), farmDir = mkRes("Portkey_Farm", FARM);
  const put = (res, data) => { if (!data) return; const d = path.join(tmp, "data", res); fs.mkdirSync(d, { recursive: true }); for (const [f, v] of Object.entries(data)) fs.writeFileSync(path.join(d, f), JSON.stringify(v)); };
  put("Portkey_Farm", opts.farmData);
  if (opts.farmRaw) { const d = path.join(tmp, "data", "Portkey_Farm"); fs.mkdirSync(d, { recursive: true }); for (const [f, v] of Object.entries(opts.farmRaw)) fs.writeFileSync(path.join(d, f), v); }   // v3.4.1 ไฟล์เสีย
  const players = [], notes = [], pages = [], perms = [], held = [], released = [], refreshed = [], pageEvents = [], adminLog = [];
  const host = {
    registerPage: (d) => { pages.push(d); return true; }, unregisterPage() {}, can: (p, k) => (opts.perms ? opts.perms(p, k) : true),
    log: (type, a, tg, d) => adminLog.push({ type, d }), notify: (p, m, ok) => notes.push([p.id, m, ok !== false]), sidOf: (p) => p.id + 100,
    findPlayer: () => null, outranks: () => true, pageEvent: (p, id, ev, data) => pageEvents.push([p.id, id, ev, data]),
    release: (p, page) => released.push([p.id, page]), hold: (p, o) => held.push([p.id, o]), refreshPage: (id) => refreshed.push(id),
    registerPerms: (res, list, group) => perms.push([res, list.map((x) => x[0]), group]), menuKey: () => "home",
  };
  const mana = new Map();
  const hud = { ...(opts.fprompt ? { fprompt: opts.fprompt } : {}), getMana: (p) => (mana.has(p.id) ? mana.get(p.id) : opts.mana ?? 100), take: (p, n) => { const m = hud.getMana(p); if (m < n) return false; mana.set(p.id, m - n); return true; } };
  const exportsMap = {};
  if (!opts.noHost) exportsMap["sixski-admin"] = host;
  if (!opts.noHud) exportsMap["sixski-hud"] = hud;
  if (opts.effects) exportsMap["Portkey_Effects"] = opts.effects;   // v3.23.0
  if (opts.skills) exportsMap["Portkey_Skills"] = opts.skills;
  if (opts.gnome) exportsMap["Portkey_Gnome"] = opts.gnome;   // v3.15.0 🐾
  const logs = [];
  const timers = [];
  const run = (name, file, dir) => {
    const client = {}, on = {};
    const ctx = {
      require, process: { cwd: () => tmp }, __dirname: path.join(dir, "server"), Buffer,
      console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
      setInterval: () => 0, clearInterval() {}, setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimeout: (i) => { if (timers[i - 1]) timers[i - 1].f = null; }, Date, Math, JSON,
      Events: { on: (n, f) => { (on[n] = on[n] || []).push(f); }, onClient: (n, f) => { client[n] = f; }, emit() {} },
      Exports: { get: (r, n) => { if (!(r in exportsMap)) throw new Error("no " + r); if (n !== "api") throw new Error(`no export ${n} in ${r}`); return exportsMap[r]; }, register: (n, v) => { exportsMap[name] = v; } },
      PlayerManager: { getAll: () => players },
      WorldObject: { create: () => ({}), destroy() {} },
      Character: { create: () => ({ setVirtualWorld() {} }), destroy() {}, isAllowed: () => true },
      ...(name === "Portkey_Farm" && opts.farmCtx ? opts.farmCtx : {}),   // v3.11.0 เช่น Spells / Pvp จำลอง
    };
    vm.runInNewContext(fs.readFileSync(file, "utf8"), ctx, { filename: name + ".js" });
    return { client, on, run: (c) => vm.runInContext(c, ctx), fire: (n, ...a) => (on[n] || []).forEach((f) => f(...a)) };
  };
  const bag = run("Portkey_Bag", path.join(BAG, "server", "main.js"), bagDir);
  bag.run("startUp()");
  const farm = run("Portkey_Farm", path.join(FARM, "server", "main.js"), farmDir);
  farm.run("startUp()");
  if (!opts.rune) farm.run("settings.rune.on = false");   // v3.15.0 เทสเก่าปลูกทันที (เทสลากเส้นส่ง rune: true)
  const mkP = (id, nick, at = { x: 0, y: 0, z: 0 }, acc) => {
    const out = [];
    const p = { id, nickname: nick || "P" + id, accountId: acc || "acc" + id, location: () => ({ ...at, yaw: 0, areaId: "Overland" }), position: { ...at }, emit: (e, d) => out.push([e, JSON.parse(d)]), clearProp() {}, playAnimation() {}, stopAnimation() {} };
    p.out = out; players.push(p); return p;
  };
  const runTimers = (maxMs = Infinity) => { for (let i = 0; i < timers.length; i++) { const t = timers[i]; if (t.f && t.ms <= maxMs) { const f = t.f; t.f = null; try { f(); } catch { /* ไม่เป็นไร */ } } } };
  return {
    tmp, bag, farm, B: () => exportsMap.Portkey_Bag, F: () => exportsMap.Portkey_Farm, mkP, logs, notes, pages, perms, held, released, refreshed, pageEvents, adminLog, mana, timers, runTimers,
    dataDir: (res) => path.join(tmp, "data", res), readData: (f) => (farm.run("flushAll()"), JSON.parse(fs.readFileSync(path.join(tmp, "data", "Portkey_Farm", f), "utf8"))),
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
