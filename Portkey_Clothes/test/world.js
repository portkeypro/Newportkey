// เซิร์ฟจำลองสำหรับเทส Portkey_Clothes: รัน Portkey_Bag + Portkey_Shop + Portkey_Clothes จริงใน vm คนละกล่อง (Exports ใช้ร่วมกัน)
// sixski-admin / Portkey_Dormitory / hmp-core เป็นตัวจำลอง · gear + inventory ของเกมจำลองต่อผู้เล่น
// DATA_DIR ชี้ไปโฟลเดอร์ชั่วคราว ไม่แตะข้อมูลจริง
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const CLO = path.join(__dirname, "..");
const REPO = path.join(CLO, "..");

const GEAR = ["Outfit_001_Basic", "Outfit_014_Common", "Outfit_022_Common", "Outfit_076_Legendary", "Outfit_030_Common", "Outfit_031_Basic", "Back_003_Common", "Head_010_Common", "Neck_005_Common", "Hand_002_Common", "Face_004_Common", "Vest1_Common", "Wand_Oak"];
const SLOTS = ["Outfit", "Back", "Head", "Neck", "Hand", "Face"];
const slotOf = (id) => (id === "Vest1_Common" ? "Outfit" : SLOTS.find((s) => id.toLowerCase().startsWith(s.toLowerCase() + "_")) || "");

// opts: { shops: [...], clothesData: { "lines.json": ... }, perms: (player, key) => bool, noShop, noClothes, noCore, noDorm }
function world(opts = {}) {
  const ALL = [...GEAR, ...(opts.gear || [])];   // v1.13.0 gear = ชุดเพิ่มในรายการของเกม
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "clothes-"));
  const mkRes = (name) => { const d = path.join(tmp, "resources", name); fs.mkdirSync(path.join(d, "defaults"), { recursive: true }); fs.writeFileSync(path.join(d, "package.json"), "{}");
    // ระบบที่มี economy.js: เทสชุดนี้ใช้ค่าเดิม (ถือว่าใส่ค่าปรับสมดุลไปแล้ว)
    const eco = path.join(REPO, name, "server", "economy.js");
    if (fs.existsSync(eco)) { fs.mkdirSync(path.join(d, "server"), { recursive: true }); fs.copyFileSync(eco, path.join(d, "server", "economy.js")); fs.mkdirSync(path.join(tmp, "data", name), { recursive: true }); fs.writeFileSync(path.join(tmp, "data", name, "before-economy.json"), JSON.stringify({ v: 1, at: "", status: "undone", before: {}, notes: [], data: null })); }
    for (const f of ["pack.js", "gifts.js"]) { const pk = path.join(REPO, name, "server", f); if (fs.existsSync(pk)) { fs.mkdirSync(path.join(d, "server"), { recursive: true }); fs.copyFileSync(pk, path.join(d, "server", f)); } }
    return d; };
  const bagDir = mkRes("Portkey_Bag"), shopDir = mkRes("Portkey_Shop"), cloDir = mkRes("Portkey_Clothes");
  fs.copyFileSync(path.join(REPO, "Portkey_Bag", "defaults", "items.json"), path.join(bagDir, "defaults", "items.json"));
  const put = (res, data) => { if (!data) return; const d = path.join(tmp, "data", res); fs.mkdirSync(d, { recursive: true }); for (const [f, v] of Object.entries(data)) fs.writeFileSync(path.join(d, f), JSON.stringify(v)); };
  put("Portkey_Shop", { "shops.json": { list: opts.shops || [] } });
  put("Portkey_Clothes", opts.clothesData);
  const players = [], adminLog = [], toasts = [], pages = [], perms = [], refreshed = [], chat = [], meta = [], hidden = { M: [], F: [] };
  const host = {
    registerPage: (d) => { pages.push(d); return true; }, unregisterPage() {}, can: (p, k) => (opts.perms ? opts.perms(p, k) : p.admin !== false && /admin/i.test(p.nickname || "")),
    log: (type, a, tg, d) => adminLog.push({ type, d }), notify: (p, m, ok) => toasts.push([p.id, m, ok !== false]), sidOf: (p) => p.id + 100,
    findPlayer: () => null, outranks: () => true, pageEvent() {}, release() {}, hold() {}, refreshPage: (id) => refreshed.push(id),
    registerPerms: (res, list, group) => perms.push([res, list.map((x) => x[0]), group]), menuKey: () => "home",
  };
  const dormApi = {
    version: "0.3.43", houseOf: (p) => p.houseName || "",
    gearCatalog: () => { const o = {}; for (const s of SLOTS) o[s] = ALL.filter((id) => slotOf(id) === s); return o; },
    gearHidden: (g) => hidden[g].slice(), hideGear: (g, id) => { if (hidden[g].includes(id)) return false; hidden[g].push(id); return true; },
    ...(opts.base ? { baseOutfit: (g) => opts.base[g] || {} } : {}),
    unhideGear: (g) => { const n = hidden[g].length; hidden[g] = []; return n; },
  };
  const exportsMap = { "sixski-admin": host };
  if (!opts.noDorm) exportsMap.Portkey_Dormitory = dormApi;
  // ระบบลงทะเบียนเรียน (Portkey_School): ชั้นปีอยู่ที่ p.year (ไม่ตั้ง = ปี 1)
  if (opts.school) exportsMap.Portkey_School = { version: "1.0.0", yearOf: (p) => (p.year === undefined ? 1 : p.year) };
  const core = {
    characters: { active: (p) => (p && p.cid ? { id: p.cid } : null) },
    metadata: {
      async setCharacter(cid, key, v) { meta.push([cid, key, v]); },
      async getCharacter(cid, key) { const x = meta.filter((m) => m[0] === cid && m[1] === key).pop(); return x ? x[2] : (opts.oldLook && key === "look" ? opts.oldLook : null); },
    },
  };
  const logs = [], handlers = {};
  const run = (name, file, dir) => {
    const client = {};
    const on = (handlers[name] = {});
    const ctx = {
      require, process: { cwd: () => tmp }, __dirname: path.join(dir, "server"), Buffer,
      console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push("W " + a.join(" ")), error: (...a) => logs.push("E " + a.join(" ")) },
      setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { f(); return 0; }, clearTimeout() {}, Date, Math, JSON, Promise,
      Events: { on: (n, f) => { (on[n] = on[n] || []).push(f); }, onClient: (n, f) => { client[n] = f; }, emit() {} },
      Exports: { get: (r) => { if (!(r in exportsMap)) throw new Error("no " + r); return exportsMap[r]; }, register: (n, v) => { exportsMap[name] = v; } },
      Imports: { get: (n) => (n === "hmp-core" && !opts.noCore ? core : null) },
      PlayerManager: { getAll: () => players },
      Chat: { sendToPlayer: (p, text) => chat.push([p.id, text]) },
      InventoryCatalog: { list: () => ALL.map((itemId) => ({ itemId })) },
      Character: { create: () => ({ setVirtualWorld() {} }), destroy() {}, isAllowed: () => true },
    };
    vm.runInNewContext(fs.readFileSync(file, "utf8"), ctx, { filename: name + ".js" });
    return { client, run: (c) => vm.runInContext(c, ctx), on };
  };
  const bag = run("Portkey_Bag", path.join(REPO, "Portkey_Bag", "server", "main.js"), bagDir);
  const shop = opts.noShop ? null : run("Portkey_Shop", path.join(REPO, "Portkey_Shop", "server", "main.js"), shopDir);
  const clo = opts.noClothes ? null : run("Portkey_Clothes", path.join(CLO, "server", "main.js"), cloDir);
  bag.run("startUp()"); if (shop) shop.run("startUp()"); if (clo) clo.run("startUp()");
  // ผู้เล่นจำลอง: gear / inventory ของเกม
  const mkP = (id, o = {}) => {
    const out = [], inv = new Map(), worn = {}, ov = {};   // ov = หน้าตาที่โชว์แทนของช่องนั้น
    const at = o.at || { x: 0, y: 0, z: 95 };
    const p = {
      id, nickname: o.name || "P" + id, accountId: o.acc || "acc" + id, cid: o.cid === undefined ? 1000 + id : o.cid, gender: o.gender || "male", houseName: o.house || "", connected: true,
      position: at, location: () => ({ ...at, yaw: 0, areaId: "Overland" }), emit: (e, d) => out.push([e, JSON.parse(d)]), clearProp() {},
      teleport(x, y, z) { at.x = x; at.y = y; at.z = z; },
      inventory: {
        give(gid, n, oo, cb) { if (/Cat(White|Black|Red|Brown)_|Wings_|VictorianMask/.test(gid)) return cb({ code: "INVALID_ITEM" }); if (o.badGear && o.badGear.includes(gid)) return cb({ code: "BAD_ITEM" });
          // noNative = เซิร์ฟรับ แต่เครื่องผู้เล่นไม่ยอมถือ (เหมือน Outfit_076_Legendary ในเกมจริง)
          if (o.noNative && o.noNative.includes(gid)) return cb(null, { revision: -1 });
          // v1.12.1 failGive = จำนวนครั้งแรกที่เครื่องผู้เล่นไม่รับ · lag = ขึ้นตัวช้า (นับครั้งที่ถาม) · sayFail = เกมตอบว่าไม่สำเร็จทั้งที่ใส่ให้แล้ว · unworn = ได้ของแต่ไม่ได้ใส่
          p.gives = (p.gives || 0) + 1;
          if (o.failGive > 0) { o.failGive--; return cb(null, { revision: -1 }); }
          if (oo && oo.equipped) p.lagLeft = o.lag || 0;
          if (o.unworn && oo && oo.equipped) { inv.set(gid, (inv.get(gid) || 0) + n); return cb(null, { revision: 1 }); }
          if (o.sayFail) { inv.set(gid, (inv.get(gid) || 0) + n); worn[slotOf(gid)] = gid; ov[slotOf(gid)] = oo.appearanceOverride || ""; return cb(null, { revision: -1 }); }
          inv.set(gid, (inv.get(gid) || 0) + n);
          if (oo && oo.equipped) { worn[slotOf(gid)] = gid; ov[slotOf(gid)] = o.noOverride ? "" : oo.appearanceOverride || ""; }
          cb(null, { revision: 1 }); },
        remove(gid, n, oo, cb) { inv.set(gid, Math.max(0, (inv.get(gid) || 0) - n)); if (!inv.get(gid)) { inv.delete(gid); if (worn[slotOf(gid)] === gid) { delete worn[slotOf(gid)]; delete ov[slotOf(gid)]; } } cb(null); },
        waitForRevision: async (r) => { if (r === -1) throw { code: "NATIVE_APPLY_FAILED" }; },
        list: () => [...inv].flatMap(([itemId, n]) => Array.from({ length: n }, (_, i) => { const on = !i && worn[slotOf(itemId)] === itemId; return { itemId, count: 1, kind: "gear", equipped: on, appearanceOverride: on ? ov[slotOf(itemId)] || "" : "" }; })),
      },
      gear: {
        slots: () => SLOTS,
        available: (slot) => [...inv.keys()].filter((g) => slotOf(g) === slot).map((itemId) => ({ itemId })),
        equipped: () => (p.lagLeft > 0 && p.lagLeft-- ? {} : Object.fromEntries(Object.entries(worn).map(([k, v]) => [k, { itemId: v }]))),
        equip(gid, oo, cb) { if (!inv.has(gid)) return cb({ code: "NOT_OWNED" }); if (o.invisible && o.invisible.includes(gid)) return cb(); if (worn[slotOf(gid)] !== gid) ov[slotOf(gid)] = ""; worn[slotOf(gid)] = gid; cb(); },
        unequip(slot, cb) { if (!worn[slot]) return cb({ code: "GEAR_SLOT_EMPTY" }); delete worn[slot]; cb(); },
      },
    };
    // ของตกแต่ง (player.setCosmetic): เกมจำแค่ระหว่างต่ออยู่ · noCosmetic = ArcaneMP รุ่นเก่า
    if (o.native) p.inventory.native = () => o.native(p);
    const cos = {};
    if (!o.noCosmetic) {
      p.setCosmetic = (slot, c) => { if (!/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(slot) || SLOTS.some((s) => s.toLowerCase() === slot.toLowerCase())) throw new RangeError("slot"); p.cosCalls = (p.cosCalls || 0) + 1; if (c === null) delete cos[slot]; else cos[slot] = c.gear; };
      p.getCosmetics = () => Object.fromEntries(Object.entries(cos).map(([k, g]) => [k, { gear: g, hides: [] }]));
    }
    p.cos = cos;
    p.out = out; p.inv = inv; p.worn = worn; p.ov = ov; p.at = at;
    players.push(p);
    return p;
  };
  const fire = (res, ev, ...a) => ((handlers[res] && handlers[res][ev]) || []).forEach((f) => f(...a));
  return {
    tmp, bag, shop, clo, mkP, logs, adminLog, toasts, pages, perms, refreshed, chat, meta, hidden, players, fire,
    B: () => exportsMap.Portkey_Bag, S: () => exportsMap.Portkey_Shop, C: () => exportsMap.Portkey_Clothes,
    page: (id) => pages.find((x) => x.id === id), dataDir: (res) => path.join(tmp, "data", res),
  };
}
const last = (p, ev) => { const x = p.out.filter((e) => e[0] === ev).pop(); return x && x[1]; };
const flush = async (n = 30) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
function runner() {
  let pass = 0, fail = 0;
  const list = [];
  const t = (name, fn) => list.push([name, fn]);
  const done = async () => {
    for (const [name, fn] of list) {
      try { await fn(); pass++; console.log("ok  ", name); } catch (e) { fail++; console.log("FAIL", name, "-", String(e.stack).split("\n").slice(0, 3).join(" ")); }
    }
    console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
  };
  return { t, done };
}
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); };
const yes = (c, m) => { if (!c) throw new Error(m || "not true"); };
module.exports = { world, last, flush, runner, eq, yes, GEAR };
