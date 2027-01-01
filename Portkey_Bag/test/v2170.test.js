// เทส Portkey_Bag v2.17.0 (ผล 🎲 สุ่มรางวัล): node Portkey_Bag/test/v2170.test.js   (SHOT=ไฟล์ = เก็บภาพ ไฟล์-light.png / -dark.png / -narrow.png)
// เปิดด้วย runCmd ตรง ๆ เพราะ pkbag:use จำกัดความถี่ต่อผู้เล่น
// ส่วนที่ 1 จำลองเซิร์ฟด้วย vm · ส่วนที่ 2 หน้าเมนู ADMIN จริง
const { chromium } = require("playwright");
const SHOT = process.env.SHOT || "";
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

const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : info); } };

const pool = [{ kind: "money", min: 10, max: 50, w: 60 }, { kind: "item", itemId: "beer", min: 1, max: 3, w: 30 }, { kind: "item", itemId: "luck", min: 1, max: 1, w: 5 }, { kind: "none", w: 5 }];
const cmd = (fx, o = {}) => ({ id: "c1", name: "เปิด", effects: Array.isArray(fx) ? fx : [fx], consume: 1, cooldown: 0, closeBag: true, ...o });
function mk(fx, o) {
  const w = world({ "items.json": {
    box: { label: "กล่อง", weight: 1, maxStack: 9999, category: "food", cmds: [cmd(fx, o)] }, beer: { label: "เบียร์", weight: 1, maxStack: 10, category: "food", cmds: [] },
    luck: { label: "น้ำยา", weight: 2, maxStack: 5, category: "food", cmds: [] } } });
  w.p = w.mkP(1); w.acct = () => w.run("acct(PlayerManager.getAll()[0])"); w.run("settings.maxWeight = 100000");
  w.open = () => { w.p.out.length = 0; return w.run('runCmd(PlayerManager.getAll()[0], "box", "i:c1")'); };
  w.n = (id) => w.acct().items[id] || 0;
  return w;
}
const rnd = (p = pool, rounds = 1) => ({ type: "random", rounds, pool: p });

t("money only: always pays, every amount inside the range appears", () => {
  const w = mk(rnd([{ kind: "money", min: 10, max: 15, w: 7 }])), a = w.acct(); a.items.box = 600; const seen = new Set();
  for (let i = 0; i < 600; i++) { const m = a.money; w.open(); seen.add(a.money - m); }
  eq([...seen].sort((x, y) => x - y), [10, 11, 12, 13, 14, 15]); eq(w.n("box"), 0);
});
t("odds follow the weights (4 rows, 6000 opens)", () => {
  const w = mk(rnd()), a = w.acct(); a.items.box = 6000; const c = { money: 0, beer: 0, luck: 0, none: 0 };
  for (let i = 0; i < 6000; i++) { a.items.beer = 0; a.items.luck = 0; const m = a.money; w.open(); if (a.money > m) c.money++; else if (a.items.beer) c.beer++; else if (a.items.luck) c.luck++; else c.none++; }
  yes(Math.abs(c.money / 60 - 60) < 4 && Math.abs(c.beer / 60 - 30) < 4 && Math.abs(c.luck / 60 - 5) < 2 && Math.abs(c.none / 60 - 5) < 2, JSON.stringify(c));
});
t("row with chance 0 never comes out", () => {
  const w = mk(rnd([{ kind: "money", min: 1, max: 1, w: 0 }, { kind: "item", itemId: "beer", min: 1, max: 1, w: 1 }])), a = w.acct(), m = a.money; a.items.box = 200;
  for (let i = 0; i < 200; i++) { a.items.beer = 0; w.open(); eq(w.n("beer"), 1); } eq(a.money, m);
});
t("3 rounds: sums prizes into one notice", () => {
  const w = mk(rnd([{ kind: "item", itemId: "beer", min: 2, max: 2, w: 1 }], 3)); w.acct().items.box = 1; w.open(); eq(w.n("beer"), 6);
  const notes = w.p.out.filter(([e]) => e === "pkbag:note"); eq(notes.length, 1); eq(notes[0][1].d.items[0].qty, 6);
});
t("full stack: refused before rolling, box kept, even for the unlucky row", () => {
  const w = mk(rnd()), a = w.acct(); a.items.box = 50; a.items.beer = 8; const m = a.money;
  for (let i = 0; i < 50; i++) w.open(); eq([w.n("box"), w.n("beer"), a.money], [50, 8, m]);
  yes(/ที่ว่างให้ เบียร์ อีก 3/.test(JSON.stringify(w.p.out)), JSON.stringify(w.p.out)); a.items.beer = 7; w.open(); eq(w.n("box"), 49);
});
t("too heavy: refused, box kept; the opened box's own weight counts as free", () => {
  const w = mk(rnd([{ kind: "item", itemId: "luck", min: 1, max: 1, w: 1 }])), a = w.acct(); a.items = { box: 2 };
  w.run("settings.maxWeight = 2"); w.open(); eq([w.n("box"), w.n("luck")], [2, 0]); yes(/หนักเกินไป/.test(JSON.stringify(w.p.out)));
  w.run("settings.maxWeight = 3"); w.open(); eq([w.n("box"), w.n("luck")], [1, 1]);
});
t("give + random of the same item are counted together", () => {
  const w = mk([{ type: "give", itemId: "beer", qty: 8 }, rnd([{ kind: "item", itemId: "beer", min: 3, max: 3, w: 1 }])]); w.acct().items.box = 1; w.open(); eq([w.n("box"), w.n("beer")], [1, 0]);
});
t("deleted prize item is skipped; nothing left = box kept", () => {
  const w = mk(rnd([{ kind: "item", itemId: "beer", min: 1, max: 1, w: 99 }, { kind: "money", min: 5, max: 5, w: 1 }])), a = w.acct(); a.items.box = 3; w.run("delete catalog.beer"); const m = a.money; w.open(); eq(a.money - m, 5);
  const z = mk(rnd([{ kind: "item", itemId: "beer", min: 1, max: 1, w: 1 }])); z.acct().items.box = 1; z.run("delete catalog.beer"); z.open(); eq(z.n("box"), 1);
});
t("saving cleans bad values", () => {
  const w = mk(rnd()); w.ctx.__e = { type: "random", rounds: 99, pool: [{ kind: "money", min: 50, max: 10, w: 0.5 }, { kind: "item", itemId: "nope", min: 1, max: 1, w: 1 }, { kind: "item", itemId: "__proto__", w: 1 }, { kind: "none", w: -4 }, { kind: "money", min: -5, max: "x", w: "abc" }, null, { kind: "hack" }] };
  eq(JSON.parse(w.run("JSON.stringify(cleanEffect(__e))")), { type: "random", rounds: 10, pool: [{ kind: "money", min: 10, max: 50, w: 0.5 }, { kind: "none", w: 0 }, { kind: "money", min: 1, max: 1, w: 0 }] });
  eq(w.run("cleanEffect({ type: 'random', pool: [] })"), null);
});
t("log tells what came out; deleting a prize item warns", () => {
  const w = mk(rnd([{ kind: "money", min: 5, max: 5, w: 1 }])); w.acct().items.box = 1; w.open(); eq(w.adminLog.find((x) => x.type === "use").d.got.startsWith("5 "), true);
  yes(/กล่อง/.test(JSON.stringify(mk(rnd()).run('itemUses(["luck"])'))));
});

// ---------------- หน้าเมนู ADMIN ----------------
const NK = path.join(ROOT, "..");
(async () => {
  const S = mk({ type: "money", amount: 50 }), admin = S.p;
  const state = JSON.parse(JSON.stringify(S.pages[0].state(admin)));
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: SHOT ? 2 : 1 });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url());
    const f = path.join(NK, decodeURIComponent(u.pathname));
    if (!f.startsWith(NK) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    const ct = f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : "application/javascript";
    return route.fulfill({ body: fs.readFileSync(f), contentType: ct });
  });
  await page.goto("http://sx.test/sixski-admin/ui/index.html");
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("ui:boot", { detail: { pos: null, perms: {}, head: true, me: { name: "A", id: "1" }, state: {}, players: [], menu: { items: [{ id: "m1", kind: "page", page: "bag", name: "กระเป๋า" }], shortcuts: {} },
      exts: [{ id: "bag", name: "กระเป๋า", script: "/Portkey_Bag/ui/sixski-bridge.js", style: "/Portkey_Bag/ui/sixski-bridge.css" }] } }));
  });
  await page.waitForFunction(() => window.PKAdmin, null, { timeout: 10000 });
  await page.evaluate((st) => { window.SX.S.page = "bag"; window.dispatchEvent(new CustomEvent("ui:data", { detail: { kind: "ext", data: { id: "bag", data: st } } })); window.SX.renderAll(); }, state);
  await page.waitForSelector("#content .tabs");
  await page.click('#content .tabs button:has-text("ไอเท็ม")');
  const subs = await page.$$eval("[data-sub]", (x) => x.map((y) => y.dataset.sub));
  await page.click(`[data-sub="${subs.find((s) => s.endsWith(":sort"))}"]`);
  await page.click('[data-bag-card="box"]'); await page.click("[data-bag-cmdedit]");
  await page.click("[data-bag-fxdel]");
  const pick = (sel, v) => page.$eval(sel, (el, v) => { el.value = v; el.dispatchEvent(new Event("change", { bubbles: true })); }, v);
  await pick("[data-bag-addfx]", "random"); await page.waitForSelector(".bagrw-row");
  ok("add-effect box goes back to the first line", (await page.$eval("[data-bag-addfx]", (x) => x.value)) === "");
  ok("one money row = 100%", (await page.textContent('[data-bag-rwpct="0:0"]')) === "100%");
  for (let i = 0; i < 3; i++) await page.click("[data-bag-rwadd]");
  await page.fill('[data-bag-rf="0:0:w"]', "60");
  await pick('[data-bag-rf="0:1:kind"]', "item"); await pick('[data-bag-rf="0:1:itemId"]', "beer"); await page.fill('[data-bag-rf="0:1:max"]', "3"); await page.fill('[data-bag-rf="0:1:w"]', "30");
  await pick('[data-bag-rf="0:2:kind"]', "item"); await pick('[data-bag-rf="0:2:itemId"]', "luck"); await page.fill('[data-bag-rf="0:2:w"]', "5");
  await pick('[data-bag-rf="0:3:kind"]', "none"); await page.fill('[data-bag-rf="0:3:w"]', "5");
  const pct = await page.$$eval("[data-bag-rwpct]", (x) => x.map((y) => y.textContent)); ok("percent beside each row", pct.join() === "60%,30%,5%,5%", pct.join());
  await page.click("[data-bag-rwadd]"); await page.fill('[data-bag-rf="0:4:w"]', "7"); await page.click("[data-bag-rwadd]"); await page.fill('[data-bag-rf="0:5:w"]', "9"); await page.click('[data-bag-rwdel="0:4"]');
  await page.evaluate(() => window.SX.renderAll()); await page.waitForTimeout(150);
  ok("deleting a row keeps the other rows' own numbers", (await page.inputValue('[data-bag-rf="0:4:w"]')) === "9" && (await page.inputValue('[data-bag-rf="0:0:w"]')) === "60"); await page.click('[data-bag-rwdel="0:4"]');
  ok("nothing row has no amount boxes", !(await page.$('[data-bag-rf="0:3:min"]')));
  await page.focus('[data-bag-rf="0::rounds"]'); await page.fill('[data-bag-rf="0::rounds"]', "4");
  ok("warns when a prize can't fit", /เบียร์ อาจได้ถึง 12 ชิ้น แต่ผู้เล่นถือได้แค่ 10/.test(await page.textContent("[data-bag-rwwarn]")), await page.textContent("[data-bag-rwwarn]"));
  ok("typing keeps the focus", await page.evaluate(() => document.activeElement && document.activeElement.dataset.bagRf === "0::rounds"));
  await page.fill('[data-bag-rf="0::rounds"]', "1"); ok("warning goes away", (await page.textContent("[data-bag-rwwarn]")) === "");
  const fits = () => page.$eval(".bagrw", (m) => { const r = m.getBoundingClientRect(); return [...m.querySelectorAll("input:not([type=hidden]),select,button,b")].every((x) => { const q = x.getBoundingClientRect(); return q.right <= r.right + 1 && q.left >= r.left - 1; }); });
  ok("nothing sticks out in the narrow menu", await fits());
  const shot = async (n) => { if (SHOT) { await page.waitForTimeout(250); await (await page.$(".cmdedit")).screenshot({ path: `${SHOT}-${n}.png` }); } };
  await shot("narrow");
  await page.evaluate(() => { let p = document.querySelector(".cmdedit"); p.style.width = "930px"; while ((p = p.parentElement)) { p.style.overflow = "visible"; p.style.maxWidth = "none"; } });
  ok("each prize is one line in the wide menu", await page.$$eval(".bagrw-row", (x) => x.every((r) => r.getBoundingClientRect().height < 50)));
  const xs = await page.$$eval("[data-bag-rwpct]", (x) => x.map((y) => Math.round(y.getBoundingClientRect().left))); ok("chances line up in one column", new Set(xs).size === 1, xs.join());
  await shot("light");
  if (SHOT) { await page.evaluate(() => document.documentElement.classList.add("x")); const h = await page.$("#btn-dark"); if (h) { await h.evaluate((x) => x.click()); await page.waitForTimeout(300); await page.evaluate(() => { let p = document.querySelector(".cmdedit"); if (p) { p.style.width = "930px"; while ((p = p.parentElement)) { p.style.overflow = "visible"; p.style.maxWidth = "none"; } } }); await shot("dark"); } }
  await page.evaluate(() => { window.sent = []; document.querySelector("[data-bag-saveitem]").click(); });
  await page.waitForTimeout(200);
  const sent = JSON.stringify(await page.evaluate(() => window.sent)), save = /"cmds":(\[.*?\]\}\],"consume".*?\}\])/.exec(sent);
  const cmds = save ? JSON.parse(save[1]) : null;
  ok("save sends the prize rows", cmds && JSON.stringify(cmds[0].effects[0].pool.map((r) => [r.kind, r.itemId, r.w])) === JSON.stringify([["money", null, 60], ["item", "beer", 30], ["item", "luck", 5], ["none", null, 5]]), sent.slice(0, 700));
  S.ctx.__c = cmds; ok("server stores them", S.run("cleanCmds(__c)[0].effects[0].pool.length") === 4);
  ok("no page errors", !errs.length, errs.join());
  await b.close();
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
