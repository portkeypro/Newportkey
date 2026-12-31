// เทส v1.5.0 ปุ่มหมวดกรองไอเท็ม (สินค้า / รับซื้อ): node Portkey_Shop/test/catfilter.test.js [ภาพ.png]
// จำลองเมนู ADMIN ของ sixski-admin (window.SX) แล้วโหลด admin-shop.js จริง · ข้อมูลหน้าเอาจากเซิร์ฟจำลอง (Portkey_Bag + Portkey_Shop)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { world } = require("./world");
const REPO = path.join(__dirname, "..", "..");

const ITEMS = {
  rice: { label: "กะหรี่ปั๊บ", icon: "🥟", category: "food", weight: 1, maxStack: 50 },
  toast: { label: "ฮันนี่โทสต์", icon: "🍞", category: "food", weight: 1, maxStack: 50 },
  beer: { label: "บัตเตอร์เบียร์", icon: "🍺", category: "drink", weight: 1, maxStack: 50 },
  tea: { label: "ชา", icon: "🍵", category: "drink", weight: 1, maxStack: 50 },
  rock: { label: "หิน", icon: "🪨", category: "other", weight: 1, maxStack: 50 },
};
const W = world({ bagData: { "items.json": ITEMS, "settings.json": { handheld: { daisy_bouquet: 1, lace_parasol: 1, black_umbrella: 1, lace_fan: 1, moon_lantern: 1, pocket_watch: 1, doctor_bag: 1, velvet_bag: 1 }, packs: { travel_pack: 1, book_satchel: 1 } } }, shopData: { "shops.json": { list: [{ id: "s1", name: "ร้านขนม", npc: "AlbieWeekes", x: 0, y: 0, z: 0,
  stock: [{ itemId: "rice", price: 10, limited: false, qty: 0 }], buy: [{ itemId: "beer", price: 5, dayLimit: 0 }], signCfg: { text: "ร้านขนม" } },
  { id: "s2", name: "ร้านสอง", npc: "AlbieWeekes", x: 9, y: 0, z: 0, stock: [], buy: [], signCfg: { text: "ร้านสอง" } }] } } });
const admin = W.mkP(7);
const PAGE = W.pages.find((x) => x.id === "shop");
const state = () => PAGE.state(admin);

const SHELL = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/Portkey_Shop/ui/admin-shop.css"></head><body style="background:#18181b">
<div id="app" class="app"><main><div id="content"></div></main></div>
<script>
  window.acts = [];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.SX = { esc, S: { page: "shop" }, toast: (m) => (window.toasts = (window.toasts || []).concat(m)), act: (id, t, d) => window.acts.push([id, t, d]),
    registerPage: (id, def) => { window.PAGE = def; window.PAGE_ID = id; } };
  for (const ev of ["click", "input", "change", "keydown"]) document.getElementById("content").addEventListener(ev, (e) => window.PAGE && window.PAGE[ev] && window.PAGE[ev](e));
</script>
<script src="/Portkey_Shop/ui/admin-shop.js"></script></body></html>`;

(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/") return route.fulfill({ body: SHELL, contentType: "text/html" });
    const f = path.join(REPO, decodeURIComponent(u.pathname));
    if (!f.startsWith(REPO) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : f.endsWith(".js") ? "application/javascript" : "application/octet-stream" });
  });
  await page.goto("http://sx.test/");
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  await page.waitForFunction(() => window.PAGE);
  await page.evaluate((st) => { const first = window.PAGE.data(st); if (first) document.getElementById("content").innerHTML = window.PAGE.render(); }, state());
  const st = state();
  ok("server sends bag categories", Array.isArray(st.cats) && st.cats.some((c) => c.id === "food" && c.label === "อาหาร"), JSON.stringify(st.cats));
  await page.click('[data-shop-edit="s1"]');
  const opts = (sel) => page.$$eval(`${sel} option`, (x) => x.map((o) => o.value));
  const chips = (box) => page.$$eval(`[data-shop-catf^="${box}:"]`, (x) => x.map((b) => b.dataset.shopCatf.split(":")[1]));
  ok("stock box has chips: all + only categories with items (no herb)", JSON.stringify(await chips("stock")) === JSON.stringify(["", "food", "drink", "other"]), JSON.stringify(await chips("stock")));
  ok("buy box has its own chips", (await chips("buy")).length === 4);
  ok("'ทั้งหมด' is on by default", await page.$eval('[data-shop-catf="stock:"]', (x) => x.classList.contains("on")));
  await page.click('[data-shop-catf="stock:drink"]');
  ok("drink chip turns on", await page.$eval('[data-shop-catf="stock:drink"]', (x) => x.classList.contains("on")) && !(await page.$eval('[data-shop-catf="stock:"]', (x) => x.classList.contains("on"))));
  ok("row with food item keeps its item, list shows only drinks", JSON.stringify(await opts('[data-shop-sl="0:itemId"]')) === JSON.stringify(["rice", "beer", "tea"]), JSON.stringify(await opts('[data-shop-sl="0:itemId"]')));
  ok("row value not changed by filter", (await page.inputValue('[data-shop-sl="0:itemId"]')) === "rice");
  ok("buy box not affected", JSON.stringify(await opts('[data-shop-bl="0:itemId"]')) === JSON.stringify(["rice", "toast", "beer", "tea", "rock"]), JSON.stringify(await opts('[data-shop-bl="0:itemId"]')));
  await page.click('[data-shop-addline="1"]');
  ok("add row picks first item in the chosen category", (await page.inputValue('[data-shop-sl="1:itemId"]')) === "beer");
  ok("new row list: drinks only", JSON.stringify(await opts('[data-shop-sl="1:itemId"]')) === JSON.stringify(["beer", "tea"]));
  await page.click('[data-shop-addline="1"]');
  ok("second add gets tea", (await page.inputValue('[data-shop-sl="2:itemId"]')) === "tea");
  ok("category full: add disabled + note", await page.$eval('[data-shop-addline="1"]', (x) => x.disabled) && /ใส่ครบทุกไอเท็มในหมวดนี้แล้ว/.test(await page.textContent("#content")));
  await page.click('[data-shop-catf="stock:drink"]');
  ok("click same chip again = all", await page.$eval('[data-shop-catf="stock:"]', (x) => x.classList.contains("on")) && !(await page.$eval('[data-shop-addline="1"]', (x) => x.disabled)));
  await page.click('[data-shop-catf="buy:other"]');
  ok("buy filter: other only (+ own item)", JSON.stringify(await opts('[data-shop-bl="0:itemId"]')) === JSON.stringify(["beer", "rock"]), JSON.stringify(await opts('[data-shop-bl="0:itemId"]')));
  await page.click('[data-shop-addbuy="1"]');
  ok("add buy row picks rock", (await page.inputValue('[data-shop-bl="1:itemId"]')) === "rock");
  if (process.argv[2]) await page.screenshot({ path: process.argv[2], fullPage: true });
  await page.evaluate(() => { window.acts.length = 0; });
  await page.click('[data-shop-save="1"]');
  const save = (await page.evaluate(() => window.acts)).find((a) => a[1] === "shopEdit");
  ok("save sends all rows regardless of filter", save && JSON.stringify(save[2].stock.map((x) => x.itemId)) === JSON.stringify(["rice", "beer", "tea"]) && JSON.stringify(save[2].buy.map((x) => x.itemId)) === JSON.stringify(["beer", "rock"]), JSON.stringify(save && save[2]));
  await page.click('[data-shop-back="1"]');
  await page.click('[data-shop-edit="s2"]');
  ok("opening another shop resets to all", await page.$eval('[data-shop-catf="stock:"]', (x) => x.classList.contains("on")) && await page.$eval('[data-shop-catf="buy:"]', (x) => x.classList.contains("on")));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
