// เทสเก็บของดรอป (v1.4.2): node sixski-dungeon/test/pick.test.js
// จำลองโลกด้วย vm · ไม่แตะไฟล์ data จริง (DATA_DIR ชี้ไปโฟลเดอร์ชั่วคราว)
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const SRC = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", e.message); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const has = (arr, re, m) => { if (!arr.some((x) => re.test(x))) throw new Error(`${m || ""} no line matches ${re}: ${JSON.stringify(arr)}`); };

function world(opts = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dun-"));
  const resDir = path.join(tmp, "resources", "sixski-dungeon"); fs.mkdirSync(resDir, { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  const handlers = {}, client = {}, logs = [];
  const catalog = opts.catalog || [{ id: "fur", label: "Fur", icon: "🧶" }];
  const inv = {}, money = { v: 0 };
  const B = {
    items: () => catalog,
    canAdd: (p, id, n) => (opts.full ? { ok: false, full: "stack", msg: "ถือได้สูงสุด 10" } : { ok: true }),
    give: (p, id, n) => { if (!catalog.some((c) => c.id === id)) return { ok: false, msg: "ไม่มีไอเท็มนี้" }; inv[id] = (inv[id] || 0) + n; return { ok: true }; },
    addMoney: (p, n) => { money.v += n; return { ok: true }; },
    currency: () => "S",
  };
  const players = [];
  const mkP = (id, name, loc) => { const out = { ev: [], chat: [] }; const p = { id, nickname: name, accountId: "a" + id, location: () => ({ ...loc, areaId: "Overland" }), emit: (e, d) => out.ev.push([e, JSON.parse(d)]), sendChat: (m) => out.chat.push(m) }; p.out = out; players.push(p); return p; };
  const ctx = {
    require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
    setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0, clearTimeout: () => {}, Date, Math, JSON,
    Events: { on: (n, f) => { (handlers[n] = handlers[n] || []).push(f); }, onClient: (n, f) => { client[n] = f; } },
    Exports: { get: (r) => (r === "Portkey_Bag" && !opts.noBag ? B : null), register: () => {}, set: () => {} },
    PlayerManager: { getAll: () => players },
  };
  ctx.globalThis = ctx;
  vm.runInNewContext(SRC, ctx, { filename: "main.js" });
  return { ctx, handlers, client, logs, inv, money, mkP, players };
}
// เสกของดรอปตรง ๆ ผ่าน ground map: ใช้ client event ไม่ได้ จึงเรียก dropOnGround ผ่าน vm
function drop(w, item, n, owner, at) { vm.runInContext(`dropOnGround({ name: "D", areaId: "Overland" }, ${JSON.stringify(item)}, ${n}, byId(${owner.id}), ${JSON.stringify(at)}, null, null)`, w.ctx); }
const lastNotify = (p) => { const n = p.out.ev.filter((e) => e[0] === "pkdun:notify").pop(); return n && n[1]; };

t("pick in range → item in bag + picked event", () => {
  const w = world(); const p = w.mkP(1, "A", { x: 0, y: 0, z: 95 });
  drop(w, "fur", 2, p, { x: 0, y: 0, z: 95 });
  w.client["pkdun:pick"](p);
  eq(w.inv.fur, 2); has(p.out.ev.map((e) => e[0]), /pkdun:picked/);
});
t("unknown item → 'ไม่สามารถเก็บได้ · ไม่มีไอเทมนี้…' + console warn, drop stays", () => {
  const w = world(); const p = w.mkP(1, "A", { x: 0, y: 0, z: 95 });
  drop(w, "ghost", 1, p, { x: 0, y: 0, z: 95 });
  w.client["pkdun:pick"](p);
  const n = lastNotify(p); eq(n.ok, false); if (!/^ไม่สามารถเก็บได้ · ไม่มีไอเทมนี้/.test(n.msg)) throw new Error(n.msg);
  has(w.logs, /^W \[sixski-dungeon\] pick failed for A: item "ghost" is not in the Portkey_Bag catalog/);
  eq(vm.runInContext("ground.size", w.ctx), 1);
});
t("stack full → reason from canAdd", () => {
  const w = world({ full: true }); const p = w.mkP(1, "A", { x: 0, y: 0, z: 95 });
  drop(w, "fur", 1, p, { x: 0, y: 0, z: 95 });
  w.client["pkdun:pick"](p);
  eq(lastNotify(p).msg, "ไม่สามารถเก็บได้ · ถือได้สูงสุด 10"); eq(w.inv.fur, undefined);
});
t("nothing near → message + log with distance", () => {
  const w = world(); const p = w.mkP(1, "A", { x: 0, y: 0, z: 95 });
  drop(w, "fur", 1, p, { x: 5000, y: 0, z: 95 });
  w.client["pkdun:pick"](p);
  eq(lastNotify(p).msg, "ไม่สามารถเก็บได้ · ไม่มีของอยู่ใกล้พอ");
  has(w.logs, /nearest drop #\d+ is [45]\d\.\d m away/);
});
t("no bag → message + log", () => {
  const w = world({ noBag: true }); const p = w.mkP(1, "A", { x: 0, y: 0, z: 95 });
  vm.runInContext(`ground.set(1, { id: 1, item: "fur", n: 1, owner: 1, x: 0, y: 0, z: 0, areaId: "Overland", born: 0, until: Date.now() + 9e5, ownerUntil: 0, keys: [] })`, w.ctx);
  w.client["pkdun:pick"](p);
  eq(lastNotify(p).msg, "ไม่สามารถเก็บได้ · ระบบกระเป๋า (Portkey_Bag) ไม่ทำงาน");
});
t("money pick", () => {
  const w = world(); const p = w.mkP(1, "A", { x: 0, y: 0, z: 95 });
  drop(w, "__money", 7, p, { x: 0, y: 0, z: 95 });
  w.client["pkdun:pick"](p); eq(w.money.v, 7);
});
t("/duncheck lists drops and problems in English", () => {
  const w = world(); const p = w.mkP(1, "A", { x: 0, y: 0, z: 95 });
  drop(w, "ghost", 1, p, { x: 0, y: 0, z: 95 });
  drop(w, "fur", 1, p, { x: 3000, y: 0, z: 95 });
  for (const f of w.handlers.chatCommand) f(p, "/duncheck", "duncheck");
  has(p.out.chat, /^\[DUN\] sixski-dungeon v\d+\.\d+\.\d+ - bag: OK/);
  has(p.out.chat, /ghost x1 .*PROBLEM: item "ghost" is not in the Portkey_Bag catalog/);
  has(p.out.chat, /fur x1 .*PROBLEM: too far/);
  if (p.out.chat.some((l) => /[\u0E00-\u0E7F]/.test(l))) throw new Error("Thai in chat");
});
t("other commands ignored", () => {
  const w = world(); const p = w.mkP(1, "A", { x: 0, y: 0, z: 95 });
  for (const f of w.handlers.chatCommand) f(p, "/checkhud", "checkhud");
  eq(p.out.chat.length, 0);
});
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
