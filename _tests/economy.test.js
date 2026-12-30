// เทสรวมปรับสมดุลเศรษฐกิจ: รัน Bag + Farm + Gnome + Potion + Shop + Treasure ของจริงพร้อมกันในเซิร์ฟจำลอง · node _tests/economy.test.js
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os"), Module = require("module");
const REPO = path.join(__dirname, ".."), ALL = ["Portkey_Farm", "Portkey_Shop", "Portkey_Potion", "Portkey_Treasure", "Portkey_Gnome", "Portkey_Bag"];   // เปิดสลับลำดับ ตัวที่ต้องพึ่งคนอื่นมาก่อน
const it = (label, category, more = {}) => ({ label, icon: "📦", category, weight: 1, maxStack: 50, desc: "", cmds: [], ...more });
const ITEMS = {
  seed_cab: it("เมล็ดกะหล่ำ", "other"), seed_flux: it("เมล็ดหญ้าน้ำประสาน", "other"), seed_rose: it("เมล็ดกุหลาบ", "other"),
  plant_001: it("ผลกะหล่ำ", "other"), plant_005: it("ต้นน้ำประสาน", "other"), plant_006: it("รากกุหลาบ", "other"), plant_007: it("ดอกกุหลาบ", "other"),
  fert_a: it("ปุ๋ยธรรมดา", "other"), fert_b: it("ปุ๋ยวิเศษ", "other"), pouch_1: it("ถุงเงินโนม", "other", { cmds: [{ id: "open", name: "เปิด", effects: [{ type: "money", amount: 5 }], consume: 1, cooldown: 0, closeBag: true }] }),
  hat_1: it("หมวกเก่า", "other"), floo_powder: it("ผงฟลู", "other"), bread_1: it("ขนมปัง", "food"), dun_spider_silk: it("ใยแมงมุม", "other"), dun_acromantula_venom: it("พิษ", "other"),
  ...Object.fromEntries(["003", "005", "006", "007", "008", "009", "010"].map((n) => [`potion_${n}`, it(`ยา ${n}`, "other")])),
};
const stage = () => [600, 600, 600, 0].map((sec) => ({ sec, model: "", scale: 1 }));
const type = (key, name, seed, y) => ({ id: key.toLowerCase(), gameKey: key, name, seed, stages: stage(), yields: y.map((itemId) => ({ itemId, min: 5, max: 9, pct: 100 })), maxPerPlayer: 10 });
const line = (itemId, price) => ({ itemId, price, limited: false, qty: 0 }), buy = (itemId, price) => ({ itemId, price, dayLimit: 7 });
const DATA = () => ({
  Portkey_Bag: { items: ITEMS, settings: { startMoney: 111, currency: "ซิกเกิ้ล" }, players: { old: { money: 99999, items: { bread_1: 3 } } } },
  Portkey_Farm: { types: { list: [type("ChompingCabbage", "กะหล่ำ", "seed_cab", ["plant_001"]), type("Fluxweed", "หญ้าน้ำประสาน", "seed_flux", ["plant_005"]), type("Roses", "กุหลาบ", "seed_rose", ["plant_006", "plant_007"])] },
    settings: { ferts: [{ id: "f1", itemId: "fert_a", label: "ปุ๋ยธรรมดา", ab: {} }, { id: "f2", itemId: "fert_b", label: "ปุ๋ยวิเศษ", ab: { yield: 1.5 } }] } },
  Portkey_Gnome: { gardens: { list: [{ id: "gdaaaa1", name: "สวน", area: "Overland", pts: [[0, 0], [2000, 0], [2000, 2000], [0, 2000]].map(([x, y]) => ({ x, y, z: 0 })), holes: [[400, 400], [1600, 400]].map(([x, y]) => ({ x, y, z: 0 })), z: 0, items: ["hat_1", "pouch_1", "bread_1"], chance: 90, bag: true, min: 3, max: 5 }] } },
  Portkey_Treasure: { config: { prices: { normal: 100, rare: 900 }, curfew: { from: 21, to: 5 }, spots: [] } },
  Portkey_Potion: {},
  Portkey_Shop: { shops: { list: [
    { id: "s1", name: "สมุนไพร", kind: "", npc: "", x: 0, y: 0, z: 0, stock: [line("seed_cab", 50), line("fert_a", 40), line("fert_b", 90), line("bread_1", 12)], buy: [buy("plant_001", 99), buy("fert_b", 30), buy("bread_1", 1)] },
    { id: "s2", name: "ยา", kind: "", npc: "", x: 0, y: 0, z: 0, stock: [line("potion_010", 500), line("floo_powder", 20), line("tmap_normal", 100)], buy: [buy("potion_010", 100), buy("pouch_1", 9)] },
    { id: "s3", name: "ชุด", kind: "clothes", npc: "", x: 0, y: 0, z: 0, stock: [line("floo_powder", 7)], buy: [] }] } },
});
function world(o = {}) {
  const tmp = o.tmp || fs.mkdtempSync(path.join(os.tmpdir(), "eco-")), names = o.only || ALL;
  if (!o.tmp) {
    for (const r of ALL) { const d = path.join(tmp, "resources", r); fs.mkdirSync(path.join(d, "server"), { recursive: true }); fs.writeFileSync(path.join(d, "package.json"), "{}"); for (const f of fs.readdirSync(path.join(REPO, r, "server"))) if (f.endsWith(".js")) fs.copyFileSync(path.join(REPO, r, "server", f), path.join(d, "server", f)); const def = path.join(REPO, r, "defaults"); if (fs.existsSync(def)) fs.cpSync(def, path.join(d, "defaults"), { recursive: true }); }
    for (const [r, files] of Object.entries(DATA())) { const d = path.join(tmp, "data", r); fs.mkdirSync(d, { recursive: true }); for (const [f, v] of Object.entries(files)) fs.writeFileSync(path.join(d, `${f}.json`), JSON.stringify(v)); }
    if (o.prep) o.prep(tmp);
  }
  const clock = { t: Date.now() }, jobs = [], apis = {}, logs = [], players = [], box = {}, start = [];
  const at = (f, ms, every) => { const j = { f, at: clock.t + (Number(ms) || 0), every, unref() {} }; jobs.push(j); return j; }, off = (j) => { const i = jobs.indexOf(j); if (i >= 0) jobs.splice(i, 1); };
  // economy.js โหลดด้วย require จริง จึงใช้ตัวจับเวลาและ console ของตัวเทส = ต่อเข้ากับเซิร์ฟจำลองนี้
  globalThis.setInterval = (f, ms) => at(f, ms, ms); globalThis.clearInterval = off; console.log = (...a) => logs.push(a.join(" ")); console.error = (...a) => logs.push(`E ${a.join(" ")}`);
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
  apis["sixski-admin"] = { registerPage: () => true, unregisterPage() {}, can: () => true, log() {}, notify() {}, sidOf: (p) => p.id, findPlayer: () => null, outranks: () => true, pageEvent() {}, release() {}, hold() {}, refreshPage() {}, refreshMenus() {}, registerPerms: () => 1, menuKey: () => "home", gameMinutes: () => 720,
    rankOf: (p) => (p.rank ? { id: p.rank } : null), isHead: (p) => p.rank === "head" };
  const load = (r) => {
    const file = path.join(tmp, "resources", r, "server", "main.js"), on = {}, client = {}, stub = new Proxy({}, { get: () => () => ({ setVirtualWorld() {} }) });
    const ctx = { require: Module.createRequire(file), process: { cwd: () => tmp }, __dirname: path.dirname(file), Buffer, JSON, Math, Date: FakeDate, console: { log: (...a) => logs.push(a.join(" ")), warn: (...a) => logs.push(`W ${a.join(" ")}`), error: (...a) => logs.push(`E ${a.join(" ")}`) },
      setTimeout: (f, ms) => at(f, ms), setInterval: (f, ms) => at(f, ms, Math.max(1, ms)), clearTimeout: off, clearInterval: off,
      Events: { on: (n, f) => { (on[n] = on[n] || []).push(f); }, onClient: (n, f) => { client[n] = f; }, emit() {} }, Exports: { get: (n) => apis[n] || null, register: (n, v) => { apis[r] = v; } }, PlayerManager: { getAll: () => players }, WorldObject: stub, Character: stub, Fx: stub, Light: stub };
    ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(file, "utf8"), ctx, { filename: `${r}.js` });
    box[r] = { on, client, run: (c) => vm.runInContext(c, ctx) };
  };
  const wait = (sec) => { const end = clock.t + sec * 1000; for (;;) { const j = jobs.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!j) break; clock.t = Math.max(clock.t, j.at); if (j.every) j.at += j.every; else off(j); j.f(); } clock.t = end; };
  for (const r of names) load(r);
  const W = { tmp, box, apis, logs, wait, start,
    read: (r, f) => JSON.parse(fs.readFileSync(path.join(tmp, "data", r, `${f}.json`), "utf8")),
    player: (rank) => { const p = { id: players.length + 1, nickname: `P${players.length}`, accountId: `acc${players.length}`, rank, chat: [], emit() {}, sendChat: (t) => p.chat.push(t), location: () => ({ x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }) }; players.push(p); return p; },
    chat: (p, t) => { const [c, ...a] = t.split(" "); for (const b of Object.values(box)) (b.on.chatCommand || []).forEach((f) => f(p, `/${t}`, c, a)); },
    stop: () => { for (const [r, b] of Object.entries(box)) (b.on.resourceStop || []).forEach((f) => f(r)); },
    shop: (id) => JSON.parse(JSON.stringify(apis.Portkey_Shop.shops().find((s) => s.id === id))), eco: (r) => apis[r].economy().status };
  return W;
}
let pass = 0, fail = 0; const say = console.log.bind(console);
const t = (n, f) => { try { f(); pass++; say("ok  ", n); } catch (e) { fail++; say("FAIL", n, "-", e.stack.split("\n").slice(0, 4).join(" ")); } };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || ""} expected ${JSON.stringify(b)} got ${JSON.stringify(a)}`); }, yes = (c, m) => { if (!c) throw new Error(m || "not true"); };
const price = (list, id) => (list.find((x) => x.itemId === id) || {}).price;
const HAVE = ALL.slice().sort();
let A;
t("ทั้ง 6 ระบบใส่ค่าให้เอง ไม่มี error · ค่าเดิมสำรองไว้ครบ", () => {
  A = world(); A.wait(30);
  eq(HAVE.map((r) => [r, A.eco(r)]), HAVE.map((r) => [r, "applied"])); eq(A.logs.filter((l) => /^E /.test(l)), []);
  for (const r of HAVE) yes(fs.existsSync(path.join(A.tmp, "data", r, "before-economy.json")), r);
});
t("กระเป๋า: เงินเริ่มต้น 3000 · ถุงเงินสุ่ม 10-150 · เงินและของคนเก่าไม่เปลี่ยน · คนใหม่ได้ 3000", () => {
  eq(A.read("Portkey_Bag", "settings").startMoney, 3000);
  const e = A.read("Portkey_Bag", "items").pouch_1.cmds; eq(e.length, 1); eq(e[0].effects.map((x) => x.type), ["random"]); eq(e[0].effects[0].pool.map((x) => [x.min, x.max]), [[10, 15], [16, 30], [31, 50], [100, 150]]);
  const old = A.box.Portkey_Bag.run("accounts.old"); eq([old.money, old.items.bread_1], [99999, 3]);
  eq(A.apis.Portkey_Bag.money(A.player()), 3000);
});
t("ฟาร์ม: เวลา ผลผลิต ใบเหี่ยว สูตรปุ๋ยวิเศษ จำกัด 20 ต้น", () => {
  const ty = A.read("Portkey_Farm", "types").list, s = A.read("Portkey_Farm", "settings"), cab = ty.find((x) => x.id === "chompingcabbage"), rose = ty.find((x) => x.id === "roses"), leaf = A.apis.Portkey_Farm.economy().data.leaf;
  eq(cab.yields.map((y) => [y.itemId, y.min, y.max, y.pct]), [["plant_001", 1, 3, 100], [leaf, 1, 2, 60]]); yes(cab.stages.reduce((a, x) => a + x.sec, 0) >= 1900, JSON.stringify(cab.stages));
  eq(rose.yields.map((y) => y.itemId), ["plant_006", "plant_007"]); eq(s.maxPerOwner, 20);
  const r = s.compost.recipes.find((x) => x.out === "fert_b"); eq(r.ings.map((x) => [x.itemId, x.n]), [[leaf, 10], ["plant_006", 2]]); eq([r.min, r.n], [60, 5]); yes(A.apis.Portkey_Bag.item(leaf));
});
t("โนมเหลือถุงเงิน 40% · แผนที่ 50 / 250 / 600 เคอร์ฟิว 22-6 · สูตรยาใช้หญ้าน้ำประสาน", () => {
  const g = A.read("Portkey_Gnome", "gardens").list[0]; eq([g.items, g.chance, g.bag], [["pouch_1"], 40, false]);
  const c = A.read("Portkey_Treasure", "config"); eq([c.prices.normal, c.prices.mid, c.prices.rare, c.curfew.from, c.curfew.to], [50, 250, 600, 22, 6]);
  const p = A.read("Portkey_Potion", "config"), items = (id) => Object.keys(p.recipes.find((r) => r.id === id).ings).map((k) => p.ingredients.find((x) => x.id === k).item);
  eq(items("potion_003"), ["bait_lacewing", "plant_005"]); eq(items("potion_005"), ["plant_005", "ing_dugbog", "ing_ashwinder"]);
});
t("ร้าน: ราคาขายเฉพาะที่ขายอยู่ · รับซื้อสมุนไพร · เอาปุ๋ยวิเศษ ยา ถุงเงินออก · ของอื่นและร้านชุดไม่แตะ", () => {
  const s1 = A.shop("s1"), s2 = A.shop("s2"), s3 = A.shop("s3");
  eq(s1.stock.map((x) => [x.itemId, x.price]), [["seed_cab", 5], ["fert_a", 3], ["bread_1", 12]]);
  eq(price(s1.buy, "plant_001"), 16); eq(s1.buy.find((x) => x.itemId === "plant_001").dayLimit, 7); eq(price(s1.buy, "bread_1"), 1); eq(price(s1.buy, "fert_b"), undefined);
  eq([price(s1.buy, "plant_005"), price(s1.buy, "plant_006"), price(s1.buy, "plant_007"), price(s1.buy, "dun_spider_silk"), price(s1.buy, "dun_acromantula_venom")], [37, 24, 120, 10, 150]);
  eq(s2.stock.map((x) => [x.itemId, x.price]), [["potion_010", 250], ["floo_powder", 500], ["tmap_normal", 50], ["tmap_mid", 250]]); eq(s2.buy, []);
  eq(s3.stock[0].price, 7); eq(A.read("Portkey_Shop", "settings").market.rules, [{ itemId: "pouch_1", lo: 0, hi: 0, ban: true }]);
});
t("/economycheck: แอดมินเห็นครบ 6 ระบบเป็นอังกฤษ · ผู้เล่นธรรมดาไม่เห็น", () => {
  const a = A.player("mod"), p = A.player(); A.chat(a, "economycheck"); A.chat(p, "economycheck"); eq(p.chat, []);
  eq(["bag", "farm", "gnome", "potion", "shop", "treasure"].map((n) => a.chat.some((l) => l.startsWith(`[Economy] ${n}: OK`))), Array(6).fill(true), a.chat.join("\n")); yes(!a.chat.some((l) => /[\u0E00-\u0E7F]/.test(l)), a.chat.filter((l) => /[\u0E00-\u0E7F]/.test(l)).join("\n"));
  A.chat(a, "economyundo shop"); yes(/No permission/.test(a.chat.at(-1))); eq(A.eco("Portkey_Shop"), "applied");
});
let B;
t("แอดมินแก้เองแล้วเปิดเซิร์ฟใหม่: ค่าที่แก้ยังอยู่ ไม่ใส่ซ้ำ", () => {
  A.apis.Portkey_Shop.setShopItem("s1", "seed_cab", 8); A.apis.Portkey_Shop.setShopItem("s1", "bread_1", 20); A.stop();
  B = world({ tmp: A.tmp }); B.wait(30); eq(price(B.shop("s1").stock, "seed_cab"), 8); eq(HAVE.map((r) => B.eco(r)), Array(6).fill("applied")); eq(B.logs.filter((l) => /economy values applied/.test(l)), []);
});
t("/economyundo ทีละระบบ: ค่าเดิมกลับมา ของที่แอดมินแก้เรื่องอื่นไม่หาย · เปิดใหม่ไม่ใส่ซ้ำ", () => {
  const h = B.player("head"); for (const n of ["bag", "farm", "gnome", "potion", "shop", "treasure"]) { B.chat(h, `economyundo ${n}`); yes(/old values are back/.test(h.chat.at(-1)), `${n}: ${h.chat.at(-1)}`); }
  const s1 = B.shop("s1"), s2 = B.shop("s2"), by = (l) => l.map((x) => [x.itemId, x.price]).sort();
  eq(by(s1.stock), by([line("seed_cab", 50), line("fert_a", 40), line("fert_b", 90), line("bread_1", 20)])); eq(by(s1.buy), by([buy("plant_001", 99), buy("fert_b", 30), buy("bread_1", 1)])); eq(by(s2.stock), by([line("potion_010", 500), line("floo_powder", 20), line("tmap_normal", 100)])); eq(by(s2.buy), by([buy("potion_010", 100), buy("pouch_1", 9)]));
  eq(B.read("Portkey_Shop", "settings").market.rules, []); eq(B.read("Portkey_Bag", "settings").startMoney, 111); eq(B.read("Portkey_Bag", "items").pouch_1.cmds[0].effects[0].type, "money");
  const g = B.read("Portkey_Gnome", "gardens").list[0]; eq([g.items, g.chance, g.bag], [["hat_1", "pouch_1", "bread_1"], 90, true]);
  const c = B.read("Portkey_Treasure", "config"); eq([c.prices.normal, c.prices.rare, c.curfew.from, c.curfew.to], [100, 900, 21, 5]);
  yes("fluxweed" in B.read("Portkey_Potion", "config").recipes.find((r) => r.id === "potion_003").ings);
  const cab = B.read("Portkey_Farm", "types").list.find((x) => x.id === "chompingcabbage"); eq(cab.yields.map((y) => [y.itemId, y.min, y.max]), [["plant_001", 5, 9]]); eq(cab.stages[0].sec, 600);
  B.stop(); const C = world({ tmp: A.tmp }); C.wait(30); eq(HAVE.map((r) => C.eco(r)), Array(6).fill("undone")); eq(price(C.shop("s1").stock, "seed_cab"), 50);
});
t("สำรองไม่ได้: ไม่แก้ระบบนั้น บอกใน /economycheck · ระบบอื่นใส่ได้ตามปกติ", () => {
  const w = world({ prep: (tmp) => fs.mkdirSync(path.join(tmp, "data", "Portkey_Treasure", "before-economy.json.tmp")) }); w.wait(200);
  eq(w.eco("Portkey_Treasure"), "failed"); eq(w.read("Portkey_Treasure", "config").prices.normal, 100); eq(w.eco("Portkey_Shop"), "applied");
  const a = w.player("mod"); w.chat(a, "economycheck"); yes(a.chat.some((l) => /treasure: NOT CHANGED - backup failed/.test(l)), a.chat.join("\n"));
});
t("ไม่มีฟาร์มและโนม: รอ 2 นาที แล้วใส่เท่าที่ทำได้ พร้อมบอกว่าข้ามอะไร", () => {
  const w = world({ only: ["Portkey_Shop", "Portkey_Potion", "Portkey_Bag"] }); w.wait(60); eq(w.eco("Portkey_Shop"), "pending"); w.wait(90); eq([w.eco("Portkey_Shop"), w.eco("Portkey_Bag"), w.eco("Portkey_Potion")], ["applied", "applied", "applied"]);
  eq(price(w.shop("s1").stock, "seed_cab"), 50); eq(price(w.shop("s2").stock, "floo_powder"), 500); const a = w.player("mod"); w.chat(a, "economycheck"); yes(a.chat.some((l) => /Portkey_Farm values not found/.test(l)));
});
t("Bag.retireItems: ปลาย่างของทุกคน (รวมออฟไลน์) กลายเป็นปลาสด · ไอเท็มเก่าหายจากคลังและร้าน", () => {
  const w = world({ only: ["Portkey_Bag", "Portkey_Shop"], prep: (tmp) => { const f = path.join(tmp, "data", "Portkey_Bag"), I = JSON.parse(fs.readFileSync(path.join(f, "items.json"))); I.fish_carp = it("ปลาคาร์พ", "other"); I.fish_carp_grilled = it("ปลาคาร์พ (ย่าง)", "other"); fs.writeFileSync(path.join(f, "items.json"), JSON.stringify(I)); fs.writeFileSync(path.join(f, "players.json"), JSON.stringify({ off: { money: 5, items: { fish_carp: 49, fish_carp_grilled: 4, fish_carp_frozen: 2 }, fav: ["fish_carp_grilled"], hot: ["fish_carp_grilled", null, null, null, null] } })); const s = path.join(tmp, "data", "Portkey_Shop", "shops.json"), J = JSON.parse(fs.readFileSync(s)); J.list[0].buy.push(buy("fish_carp_grilled", 9)); fs.writeFileSync(s, JSON.stringify(J)); } });
  w.wait(3); w.box.Portkey_Shop.run('marketData.list.push({ id: 900, by: "off", who: "Off", itemId: "fish_carp_grilled", n: 4, sold: 1, price: 30, cut: 3, at: Date.now(), end: Date.now() + 1e8 })'); const B2 = w.apis.Portkey_Bag, map = { fish_carp_grilled: "fish_carp", fish_carp_frozen: "fish_carp", fish_x_burnt: "nope" };
  eq(B2.retireItems(map), { items: 1, moved: 6 }); const a = w.box.Portkey_Bag.run("accounts.off"); eq([a.items, a.fav, a.hot[0], a.money], [{ fish_carp: 55 }, [], null, 5]); yes(!B2.item("fish_carp_grilled")); eq(price(w.shop("s1").buy, "fish_carp_grilled"), undefined);
  const L = w.box.Portkey_Shop.run("marketData.list.find((l) => l.id === 900)"); eq([L.itemId, L.n, L.sold, L.price], ["fish_carp", 4, 1, 30], "ของในตลาดไม่หาย");
  eq(B2.retired().fish_carp_grilled, "fish_carp"); eq(w.box.Portkey_Shop.run('marketData.list[0].itemId = "fish_carp_grilled"; swapListed(bag().retired())'), 1, "ร้านเปิดทีหลัง");
  eq(B2.retireItems(map), { items: 0, moved: 0 });
});
say(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
