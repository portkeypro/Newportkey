// เทส 🎁 ให้ไอเทม / 💰 ให้เงิน ในหน้า แจกของ (v1.14.0) · node sixski-admin/test/give.test.js [ภาพ.png]
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
const { chromium } = require("playwright");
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
  w.api().registerPage({ id: "bag", resource: "Portkey_Bag", state: () => ({}), act: (p, type, d) => { calls.push([type, d]); return type === "item" && d.qty > 900 ? { error: "ของเต็มกระเป๋า" } : `${type} ok`; } });
  w.A.giveList(me, {});
  const g = lastData(me, "give");
  ok("server: giveList sends items + cats + money names", g && g.available && g.items.length === 2 && g.cats.length === 3 && g.galleonName === "เกลเลียน", JSON.stringify(g));
  const sidOther = w.A && lastData; // noop
  w.A.giveItem(me, { targetId: 2, itemId: "bread", qty: 5 });
  ok("server: giveItem goes to Portkey_Bag item with target sid", JSON.stringify(calls.at(-1)) === JSON.stringify(["item", { quiet: true, sid: 2, itemId: "bread", qty: 5 }]), JSON.stringify(calls.at(-1)));
  ok("server: success text shown", /item ok/.test(notes(me)), notes(me));
  w.A.giveMoney(me, { targetId: 2, cur: "g", amount: -30 });
  ok("server: giveMoney (take galleon) goes to Portkey_Bag money", JSON.stringify(calls.at(-1)) === JSON.stringify(["money", { quiet: true, sid: 2, cur: "g", amount: -30 }]), JSON.stringify(calls.at(-1)));
  w.A.giveItem(me, { itemId: "bread", qty: 999 });
  ok("server: no target = self", calls.at(-1)[1].sid === 1);
  ok("server: bag error shown to admin", /ของเต็มกระเป๋า/.test(notes(me)), notes(me));
  w.A.giveItem(me, { targetId: 77, itemId: "bread", qty: 1 });
  ok("server: offline target refused", /ไม่พบผู้เล่น/.test(notes(me)) && calls.length === 3, notes(me));
}
{
  const w = world(null);
  const me = w.mk(1, "Admin");
  w.A.giveList(me, {});
  ok("server: no Portkey_Bag -> available false", lastData(me, "give").available === false);
  w.A.giveItem(me, { itemId: "bread", qty: 1 });
  ok("server: no bag page -> clear message", /ไม่พบระบบกระเป๋า/.test(notes(me)), notes(me));
}

// ---------------- หน้า ----------------
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (name, detail) => page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: d })), [name, detail]);
  const players = [{ id: 1, nickname: "Admin", rank: "Admin", lv: 1 }, { id: 3, nickname: "Luna", rank: "", lv: 99 }];
  await fire("ui:boot", { pos: null, perms: { bagItems: true, bagMoney: true, heal: true, dash: true }, head: false, lv: 1, rank: { name: "Admin", color: "#7a2e1c" }, me: { name: "Admin", id: "1" }, state: {}, players, menu: { items: [{ id: "give", kind: "page", page: "give", name: "แจกของ", ranks: [] }, { id: "players", kind: "page", page: "players", name: "ผู้เล่น" }], shortcuts: {} } });
  await page.evaluate(() => { S.players = arguments[0]; }, players).catch(() => {});
  await page.evaluate((pl) => { S.players = pl; S.page = "players"; goGive("item", "3"); }, players);
  const sent = async (a) => (await page.evaluate(() => window.sent)).filter((x) => x.action === a).pop();
  ok("ui: 🎁 แจกของ opens the give page for that player", (await page.evaluate(() => S.page)) === "give" && (await page.$eval("#gp-who", (e) => e.value)) === "3");
  ok("ui: asks server for item list", !!(await sent("giveList")));
  ok("ui: loading shown first", /กำลังโหลดรายการไอเทม/.test(await page.$eval("#content", (e) => e.textContent)));
  await fire("ui:data", { kind: "give", data: { available: true, items: ITEMS, cats: CATS, currency: "ซิกเกิ้ล", galleonName: "เกลเลียน" } });
  ok("ui: grid shows 2 items", (await page.$$("#gp-items .gi")).length === 2);
  ok("ui: only used categories", (await page.$$eval('[data-md="cat"]', (a) => a.map((x) => x.textContent))).join("|") === "ทั้งหมด|🍽️ อาหาร|📦 อื่น ๆ");
  await page.waitForTimeout(200);
  ok("ui: broken picture falls back to icon", (await page.$$eval("#gp-items .gi", (a) => a.map((x) => (x.querySelector(".gi-ic") ? x.querySelector(".gi-ic").textContent : "img")))).join() === "🍞,🦷");
  await page.fill("#gp-q", "เขี้ยว");
  ok("ui: search filters", (await page.$$("#gp-items .gi")).length === 1);
  await page.fill("#gp-q", "");
  await page.click('[data-md="cat"][data-v="food"]');
  ok("ui: category filters", (await page.$$("#gp-items .gi")).length === 1);
  await page.fill("#gp-n", "10");
  await page.click('[data-md="item"][data-v="bread"]');
  const gi = await sent("giveItem");
  ok("ui: give 10 bread to Luna", gi && String(gi.targetId) === "3" && gi.itemId === "bread" && gi.qty === 10, JSON.stringify(gi));
  await page.click('[data-md="sign"][data-v="-1"]');
  await page.click('[data-md="item"][data-v="bread"]');
  ok("ui: take back = negative", (await sent("giveItem")).qty === -10);
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await page.click('[data-md="gtab"][data-v="money"]'); await page.click('[data-md="sign"][data-v="1"]');
  await page.fill("#gp-m-g", "0"); await page.click('[data-md="money"][data-v="g"]');
  ok("ui: amount 0 refused", !(await sent("giveMoney")) && await page.$eval("#gp-m-g", (e) => e.classList.contains("bad")));
  await page.fill("#gp-m-g", "1,500"); await page.click('[data-md="money"][data-v="g"]');
  const gm = await sent("giveMoney");
  ok("ui: give 1500 galleon", gm && gm.cur === "g" && gm.amount === 1500 && String(gm.targetId) === "3", JSON.stringify(gm));
  // ไม่มีสิทธิ์ / คนยศสูงกว่า
  await page.evaluate(() => { S.players[1].lv = 0; renderAll(); });
  ok("ui: higher rank target -> nothing to press", !(await page.$('[data-md="money"]')) && /ยศเท่าหรือสูงกว่า/.test(await page.$eval("#content", (e) => e.textContent)));
  await page.selectOption("#gp-who", "1");
  ok("ui: self always allowed", !!(await page.$('[data-md="money"]')));
  await page.evaluate(() => { S.perms = { heal: true, dash: true }; go("players"); document.querySelector('[data-px-row="i3"]').click(); document.querySelector('[data-px="more"]').click(); });
  ok("ui: no bag perms -> give page hidden, no button", (await page.evaluate(() => !SX.sees("give"))) && !(await page.$('[data-px="give"]')));
  ok("ui: no page errors", errs.length === 0, errs.join("|"));
  await b.close();
  console.log(`\n${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})();
