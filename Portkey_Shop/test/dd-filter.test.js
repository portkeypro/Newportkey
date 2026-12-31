// เทส dropdown สินค้า/รับซื้อ ไม่ให้เลือกของซ้ำ (Portkey_Shop v1.0.1): node Portkey_Shop/test/dd-filter.test.js [ภาพ.png]
// จำลองเมนู ADMIN ของ sixski-admin (window.SX) แล้วโหลด admin-shop.js จริง · ข้อมูลหน้าเอาจากเซิร์ฟจำลอง (Portkey_Bag + Portkey_Shop)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { world } = require("./world");
const REPO = path.join(__dirname, "..", "..");

const ITEMS = { rice: { label: "กะหรี่ปั๊บ", icon: "🥟", weight: 1, maxStack: 50 }, toast: { label: "ฮันนี่โทสต์", icon: "🍞", weight: 1, maxStack: 50 }, beer: { label: "บัตเตอร์เบียร์", icon: "🍺", weight: 1, maxStack: 50 } };
const W = world({ bagData: { "items.json": ITEMS, "settings.json": { handheld: { daisy_bouquet: 1, lace_parasol: 1, black_umbrella: 1, lace_fan: 1, moon_lantern: 1, pocket_watch: 1, doctor_bag: 1, velvet_bag: 1 }, packs: { travel_pack: 1, book_satchel: 1 } } }, shopData: { "shops.json": { list: [{ id: "s1", name: "ร้านขนม", npc: "AlbieWeekes", x: 0, y: 0, z: 0,
  stock: [{ itemId: "rice", price: 10, limited: false, qty: 0 }, { itemId: "rice", price: 10, limited: false, qty: 0 }], buy: [{ itemId: "rice", price: 5, dayLimit: 0 }], signCfg: { text: "ร้านขนม" } }] } } });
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
  await page.click('[data-shop-edit="s1"]');
  const opts = (sel) => page.$$eval(`${sel} option`, (x) => x.map((o) => o.value));
  ok("old duplicate row is flagged", (await page.$$("tr.dup")).length === 1 && /ซ้ำกับแถวบน/.test(await page.textContent("tr.dup")));
  await page.click('[data-shop-delline="1"]');
  ok("after deleting it no warning", (await page.$$("tr.dup")).length === 0);
  await page.click('[data-shop-addline="1"]');
  ok("new row picks an unused item (not rice again)", (await page.inputValue('[data-shop-sl="1:itemId"]')) === "toast");
  ok("row 1 list hides rice (used by row 0)", JSON.stringify(await opts('[data-shop-sl="1:itemId"]')) === JSON.stringify(["toast", "beer"]), JSON.stringify(await opts('[data-shop-sl="1:itemId"]')));
  ok("row 0 list hides toast, keeps its own rice", JSON.stringify(await opts('[data-shop-sl="0:itemId"]')) === JSON.stringify(["rice", "beer"]));
  await page.click('[data-shop-addline="1"]');
  ok("third row gets beer", (await page.inputValue('[data-shop-sl="2:itemId"]')) === "beer");
  ok("all items used: add button disabled + note", await page.$eval('[data-shop-addline="1"]', (x) => x.disabled) && /ใส่ครบทุกไอเท็มแล้ว/.test(await page.textContent("#content")));
  await page.click('[data-shop-delline="0"]');
  ok("delete a row: add button works again", !(await page.$eval('[data-shop-addline="1"]', (x) => x.disabled)));
  ok("freed item comes back in other lists", (await opts('[data-shop-sl="0:itemId"]')).includes("rice"));
  // รับซื้อ: แยกจากขาย
  ok("buy list is separate (rice can be sold and bought)", (await page.inputValue('[data-shop-bl="0:itemId"]')) === "rice");
  await page.click('[data-shop-addbuy="1"]');
  ok("new buy row picks unused item", (await page.inputValue('[data-shop-bl="1:itemId"]')) === "toast" && !(await opts('[data-shop-bl="1:itemId"]')).includes("rice"));
  await page.selectOption('[data-shop-bl="1:itemId"]', "beer");
  ok("changing a buy row updates the others", !(await opts('[data-shop-bl="0:itemId"]')).includes("beer") && (await opts('[data-shop-bl="0:itemId"]')).includes("toast"));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2], fullPage: true });
  await page.evaluate(() => { window.acts.length = 0; });
  await page.click('[data-shop-save="1"]');
  const save = (await page.evaluate(() => window.acts)).find((a) => a[1] === "shopEdit");
  ok("save sends no duplicates", save && JSON.stringify(save[2].stock.map((x) => x.itemId)) === JSON.stringify(["toast", "beer"]) && JSON.stringify(save[2].buy.map((x) => x.itemId)) === JSON.stringify(["rice", "beer"]), JSON.stringify(save && save[2]));
  // เซิร์ฟ: ถ้ายังส่งซ้ำมา เก็บแถวแรก
  PAGE.act(admin, "shopEdit", { id: "s1", stock: [{ itemId: "rice", price: 7 }, { itemId: "rice", price: 99 }, { itemId: "beer", price: 3 }], buy: [{ itemId: "rice", price: 1 }, { itemId: "rice", price: 2 }] });
  const s1 = W.shop.run(`findShop("s1")`);
  ok("server keeps first row of duplicates", JSON.stringify(s1.stock.map((x) => [x.itemId, x.price])) === JSON.stringify([["rice", 7], ["beer", 3]]) && s1.buy.length === 1 && s1.buy[0].price === 1, JSON.stringify(s1.stock));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
