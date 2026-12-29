// เทสหน้าตลาดกลาง (Playwright) v1.11.0: node Portkey_Shop/test/market-ui.test.js [โฟลเดอร์เก็บภาพ]
// ปุ่มในหน้าเว็บจริงวิ่งเข้าเซิร์ฟจำลองจริง (Portkey_Bag + Portkey_Shop) แล้วข้อมูลกลับมาที่หน้า · รวมหน้าแอดมินของตลาด
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { world } = require("./world");
const REPO = path.join(__dirname, "..", ".."), SHOT = process.argv[2];
const PIC = "/Portkey_Potion/ui/img/";
const ITEMS = { dittany: { label: "ใบดิตตานี", icon: "🌿", image: PIC + "ing_dittany.webp", category: "food", weight: 1, maxStack: 100 }, lacewing: { label: "แมลงปีกลูกไม้", icon: "🦋", image: PIC + "ing_lacewing.webp", category: "food", weight: 1, maxStack: 100 },
  horn: { label: "ผงเขาไบคอร์นชื่อยาวมากสองบรรทัด", icon: "🦄", weight: 1, maxStack: 100 }, fang: { label: "เขี้ยวแมงมุม", icon: "🦷", weight: 1, maxStack: 50 }, rock: { label: "หิน", icon: "🪨", weight: 1, maxStack: 50 }, gift: { label: "ยาแจกจากกิจกรรม", icon: "🎁", weight: 1, maxStack: 5, noGive: true } };
const W = world({ bagData: { "items.json": ITEMS }, shopData: { "shops.json": { list: [{ id: "m1", name: "ตลาดกลาง", kind: "market", npc: "AlbieWeekes", x: 0, y: 0, z: 0 }] } } });
const B = W.B(), me = W.mkP(1), bob = W.mkP(2); me.nickname = "Mira Thorne"; bob.nickname = "Edwin <b>Hale</b>";
for (const p of [me, bob]) { B.takeMoney(p, B.money(p)); B.addMoney(p, 3000, "", true); }
B.give(me, "dittany", 32); B.give(me, "gift", 2); B.give(me, "horn", 4);
for (const id of ["dittany", "lacewing", "horn", "fang", "rock"]) B.give(bob, id, 20);
const mk = W.shop.client["pkshop:mk"], page7 = W.pages.find((x) => x.id === "shop");
[["dittany", 10, 45], ["dittany", 5, 60], ["lacewing", 8, 30], ["horn", 3, 200], ["fang", 5, 120], ["rock", 5, 4000]].forEach(([itemId, qty, price]) => mk(bob, { shopId: "m1", op: "list", itemId, qty, price }));

(async () => {
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : info); } };
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = [], bad = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  const mime = { ".css": "text/css", ".js": "application/javascript", ".html": "text/html" };
  const serve = (pg, root) => pg.route("http://sx.test/**", (r) => { const u = new URL(r.request().url()); if (root && u.pathname === "/") return r.fulfill({ body: root, contentType: "text/html" }); const f = path.join(REPO, decodeURIComponent(u.pathname)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: "" }); return r.fulfill({ body: fs.readFileSync(f), contentType: mime[path.extname(f)] || "application/octet-stream" }); });
  await serve(p);
  const sent = [];
  const flush = async (pl) => { for (const [n, d] of pl.out.splice(0)) { const ev = n === "pkshop:market" ? ["pk:data", d.data] : n === "pkshop:msg" ? ["pk:msg", d] : null; if (ev) await p.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: JSON.stringify(d) })), ev); } };
  await p.exposeFunction("toServer", async (n, d) => { sent.push([n, d]); if (n === "pk:mk") { mk(me, d); await flush(me); } });
  await p.addInitScript(() => { window.callEvent = (n, d) => window.toServer(n, d ? JSON.parse(d) : null); });
  await p.goto("http://sx.test/Portkey_Shop/ui/market.html"); await p.evaluate(() => { document.body.style.background = "#54564f"; });
  ok("hidden until data arrives", await p.$eval("#mk", (e) => getComputedStyle(e).visibility) === "hidden");
  me.out.length = 0; W.shop.client["pkshop:open"](me, { id: "m1" }); await flush(me); await p.waitForTimeout(400);
  const txt = (s) => p.textContent(s), shot = async (n) => { if (SHOT) await p.screenshot({ path: path.join(SHOT, n + ".png") }); };
  const tags = (s) => p.$$eval(`${s} .tag`, (l) => l.map((x) => x.textContent));
  ok("shelf shows names only, cheapest first", JSON.stringify(await tags("#goods")) === JSON.stringify(["แมลงปีกลูกไม้", "ใบดิตตานี", "เขี้ยวแมงมุม", "ผงเขาไบคอร์นชื่อยาวมากสองบรรทัด", "หิน"]), JSON.stringify(await tags("#goods")));
  await p.click('[data-item="dittany"]');
  const row = await p.$eval(".of", (e) => ({ img: !!e.querySelector("img"), price: e.querySelector("b").textContent, who: e.querySelector("i").textContent }));
  ok("seller row: picture, price, ผู้ขาย {name} (name is escaped)", row.img && row.price === "45 ซิกเกิ้ล" && row.who === "ผู้ขาย Edwin <b>Hale</b>", JSON.stringify(row));
  await shot("light-buy");
  await p.click('[data-item="rock"]'); ok("too expensive: button says so and is off", await txt("[data-buy]") === "เงินไม่พอ" && await p.isDisabled("[data-buy]"));
  await p.click('[data-item="dittany"]'); await p.fill("#qty", "999"); ok("qty is capped at what the seller has", await p.inputValue("#qty") === "10" && await txt("[data-buy]") === "ซื้อ 10 ชิ้น · 450 ซิกเกิ้ล", await txt("[data-buy]"));
  await p.fill("#qty", "3"); await p.click("[data-buy]"); await p.waitForTimeout(100);
  ok("buy 3 for 135", B.count(me, "dittany") === 35 && (await txt("#money")).startsWith("2,865") && (await txt(".of u")) === "×7" && await p.inputValue("#qty") === "1");
  await p.focus("#q"); await p.keyboard.type("เขี้ยว"); mk(bob, { shopId: "m1", op: "list", itemId: "rock", qty: 1, price: 9 }); await flush(me);
  ok("search keeps focus and text when someone else trades", await p.evaluate(() => document.activeElement.id) === "q" && JSON.stringify(await tags("#goods")) === '["เขี้ยวแมงมุม"]');
  await p.fill("#q", ""); await p.click('[data-tab="sell"]');
  ok("banned item is last, off, and says ห้ามขาย", await p.$eval("#bag .g:last-child", (e) => e.disabled && e.textContent.includes("ห้ามขาย")) && await txt("#used") === "ลงขายอยู่ 0 / 10 รายการ");
  await p.fill("#sq", "10"); await p.fill("#sp", "100");
  ok("10 x 100: fee 20, cut 30, net 950", await txt("#s-fee") === "-20" && await txt("#s-cut") === "-30" && await txt("#s-net") === "950" && await txt("[data-list]") === "ลงขาย · จ่ายค่าวาง 20");
  await p.focus("#sp"); mk(bob, { shopId: "m1", op: "list", itemId: "rock", qty: 1, price: 8 }); await flush(me);
  ok("price box keeps focus and number on refresh", await p.evaluate(() => document.activeElement.id) === "sp" && await p.inputValue("#sp") === "100" && await p.inputValue("#sq") === "10");
  await shot("light-sell");
  await p.click("[data-list]"); await p.waitForTimeout(100);
  ok("listed: goes to ของฉัน, goods left the bag", await p.isVisible("#p-mine") && B.count(me, "dittany") === 25 && (await txt(".it .nm b")) === "ใบดิตตานี ×10");
  ok("nothing sold yet: รับเงิน is off", await p.isDisabled("[data-claim]"));
  const id = W.shop.run("marketData").list.find((l) => l.by === B.accountKey(me)).id;
  mk(bob, { shopId: "m1", op: "buy", offer: id, qty: 4 }); await flush(me);
  ok("partial sale: money and progress update live, toast shown", (await txt(".cash strong")) === "388 ซิกเกิ้ล" && (await txt(".pg")).includes("ขายแล้ว 4 / 10") && (await txt("#pk-toast")).includes("ได้แล้ว") && await p.isEnabled("[data-claim]"), await txt(".cash strong"));
  await p.click('[data-tab="sell"]'); await p.click('[data-sell="horn"]'); await p.fill("#sq", "1"); await p.fill("#sp", "50"); await p.click("[data-list]"); await p.waitForTimeout(100);
  const h = W.shop.run("marketData").list.find((l) => l.by === B.accountKey(me) && l.itemId === "horn").id; mk(bob, { shopId: "m1", op: "buy", offer: h, qty: 1 }); await flush(me);
  ok("sold out row is at the bottom without a button", await p.$$eval(".rows > .it", (l) => l.length === 2 && l[1].classList.contains("done") && !l[1].querySelector("button") && l[1].textContent.includes("ขายได้เงิน 49")));
  await shot("light-mine");
  await p.click("[data-claim]"); await p.waitForTimeout(100); ok("claim all", B.money(me) === 2865 - 20 - 20 + 388 + 49 && await p.isDisabled("[data-claim]"), B.money(me));
  await p.evaluate(() => window.dispatchEvent(new CustomEvent("pk:dark", { detail: JSON.stringify({ on: true }) }))); await shot("dark-mine");
  await p.click(`[data-back="${id}"]`); await p.waitForTimeout(100); ok("take back returns the 6 left", B.count(me, "dittany") === 31);
  await p.click('[data-tab="sell"]'); await shot("dark-sell"); await p.click('[data-tab="buy"]'); await p.click('[data-item="dittany"]'); await p.waitForTimeout(2800); await shot("dark-buy");
  for (const [w, h2] of [[1280, 720], [1024, 768], [2560, 1440]]) { await p.setViewportSize({ width: w, height: h2 }); await p.waitForTimeout(150); const r = await p.$eval("#mk", (e) => { const x = e.getBoundingClientRect(); return [x.left, x.top, x.right, x.bottom]; }); ok(`fits ${w}x${h2}`, r[0] >= 0 && r[1] >= 0 && r[2] <= w && r[3] <= h2, r); }
  await p.keyboard.press("Escape"); ok("Esc closes", sent.pop()[0] === "pk:close");
  ok("only market commands were sent", sent.every(([n]) => ["pk:ready", "pk:mk"].includes(n)));
  ok("no page errors, no missing files", !errs.length && !bad.length, [...errs, ...bad].join(" "));

  // ---------------- หน้าแอดมิน ----------------
  const shell = fs.readFileSync(path.join(REPO, "sixski-admin/ui/index.html"), "utf8").replace(/<script src[^>]*><\/script>/g, "").replace(/href="/g, 'href="/sixski-admin/ui/').replace("</head>", '<link rel=stylesheet href="/Portkey_Shop/ui/admin-shop.css"></head>');
  const a = await b.newPage({ viewport: { width: 1180, height: 860 } }); a.on("pageerror", (e) => errs.push(e.message)); await serve(a, shell); await a.goto("http://sx.test/");
  const push = () => a.evaluate((s) => { if (window.PAGE.data(s)) document.getElementById("content").innerHTML = window.PAGE.render(); }, page7.state(me));
  await a.exposeFunction("toAct", async (t, d) => { page7.act(me, t, d); await push(); });
  await a.evaluate(() => { const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`); window.SX = { esc, S: { page: "shop" }, toast() {}, act: (i, t, d) => window.toAct(t, d), registerPage: (i, d) => { window.PAGE = d; } }; for (const ev of ["click", "input", "change"]) document.getElementById("content").addEventListener(ev, (e) => window.PAGE[ev](e)); });
  await a.addScriptTag({ url: "/Portkey_Shop/ui/admin-shop.js" }); await push();
  ok("admin: shop list says ตลาดกลาง", (await a.textContent("#content table")).includes("⚖️ ตลาดกลาง"));
  await a.click('[data-shop-edit="m1"]'); ok("admin: market has no stock boxes", !(await a.textContent("#content")).includes("สินค้าในร้าน"));
  await a.click('[data-shop-sub="settings"]'); await a.fill('[data-shop-mf="fee"]', "5"); ok("admin: example follows the numbers", (await a.textContent("#shop-mk-ex")).includes("จ่ายค่าวาง 50") && (await a.textContent("#shop-mk-ex")).includes("เหลือ 920"));
  await a.click("[data-shop-mradd]"); await a.selectOption('[data-shop-mr="0:itemId"]', "fang"); await a.fill('[data-shop-mr="0:lo"]', "10"); await a.fill('[data-shop-mr="0:hi"]', "80");
  await push(); await a.click("h3"); ok("admin: unsaved numbers survive a refresh", await a.inputValue('[data-shop-mf="fee"]') === "5" && await a.inputValue('[data-shop-mr="0:hi"]') === "80");
  if (SHOT) await a.screenshot({ path: path.join(SHOT, "admin-settings.png") });
  await a.click("[data-shop-mksave]"); await a.waitForTimeout(100); const m = W.shop.run("settings.market"); ok("admin: saved on the server", m.fee === 5 && m.cut === 3 && JSON.stringify(m.rules) === '[{"itemId":"fang","lo":10,"hi":80,"ban":false}]', JSON.stringify(m));
  await a.click('[data-shop-sub="market"]'); const n0 = await a.$$eval("[data-shop-mkdown]", (l) => l.length); await a.fill("#shop-mk-q", "เขี้ยว"); ok("admin: search the goods", n0 === 8 && await a.$$eval("[data-shop-mkdown]", (l) => l.length) === 1, n0);
  if (SHOT) await a.screenshot({ path: path.join(SHOT, "admin-market.png") });
  await a.click("[data-shop-mkdown]"); await a.click("#pks-yes"); await a.waitForTimeout(150); ok("admin: take down asks first, then works", (await a.textContent("#shop-mk-rows")).includes("ถอดออกแล้ว"));
  await a.click('[data-shop-mktab="log"]'); await a.fill("#shop-mk-q", ""); await a.waitForTimeout(100); const lg = await a.textContent("#shop-mk-rows"); ok("admin: history", lg.includes("ถอดออก เขี้ยวแมงมุม") && lg.includes("ขายได้ ใบดิตตานี ×4"), lg.slice(0, 200));
  ok("admin: no page errors", !errs.length, errs.join(" "));
  await b.close(); console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
