// เทสหน้า ADMIN › 🏪 ร้านค้า (Playwright) Portkey_Shop v1.0.0: node Portkey_Shop/test/admin-shop.test.js [ภาพ.png]
// จำลองเมนู ADMIN ของ sixski-admin (window.SX) แล้วโหลด admin-shop.js จริง · ข้อมูลหน้าเอาจากเซิร์ฟจำลอง (Portkey_Bag + Portkey_Shop)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { world } = require("./world");
const REPO = path.join(__dirname, "..", "..");

const ITEMS = { fang: { label: "เขี้ยวแมงมุม", icon: "🦷", weight: 1, maxStack: 50 }, silk: { label: "ใยแมงมุม", icon: "🕸️", weight: 1, maxStack: 50 } };
const W = world({ bagData: { "items.json": ITEMS }, shopData: { "shops.json": { list: [{ id: "s1", name: "ร้านรับซื้อ", npc: "AlbieWeekes", x: 0, y: 0, z: 0, stock: [{ itemId: "silk", price: 3, limited: true, qty: 0 }], buy: [{ itemId: "fang", price: 5, dayLimit: 2 }], signCfg: { text: "ร้านรับซื้อ", color: "#ffcc00" } }] } } });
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
  const errs = [], bad = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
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
  ok("page id = shop", (await page.evaluate(() => window.PAGE_ID)) === "shop");
  const load = (st) => page.evaluate((st) => { const first = window.PAGE.data(st); if (first) document.getElementById("content").innerHTML = window.PAGE.render(); }, st);
  await load(state());
  await page.waitForSelector("#content .side");
  const side = await page.$$eval("#content .side button", (x) => x.map((y) => y.textContent));
  ok("left menu: ร้านค้า · เติมสต็อก · ตั้งค่าร้าน", JSON.stringify(side) === JSON.stringify(["🏪 ร้านค้า", "📦 เติมสต็อก", "⚖️ ของในตลาด", "⚙️ ตั้งค่าร้าน"]), JSON.stringify(side));
  ok("shop list", (await page.textContent("#content")).includes("ร้านรับซื้อ") && (await page.textContent("#content")).includes("Albie Weekes"));

  // แก้ร้าน: รับซื้อ + จำกัดต่อวัน + ตัวอย่างป้าย
  await page.click('[data-shop-edit="s1"]');
  ok("editor: buy box with day limit", (await page.inputValue('[data-shop-bl="0:dayLimit"]')) === "2" && (await page.inputValue('[data-shop-bl="0:price"]')) === "5");
  ok("v1.10.0 no overhead sign settings", !(await page.textContent("#content")).includes("ป้าย") && !(await page.$("[data-shop-sg]")));
  await page.click('[data-shop-addbuy="1"]');
  ok("add buy line picks an item not yet bought (silk)", (await page.inputValue('[data-shop-bl="1:itemId"]')) === "silk");
  await page.fill('[data-shop-bl="1:price"]', "8"); await page.dispatchEvent('[data-shop-bl="1:price"]', "change");
  await page.fill('[data-shop-bl="1:dayLimit"]', "4"); await page.dispatchEvent('[data-shop-bl="1:dayLimit"]', "change");
  await page.click('[data-shop-save="1"]');
  const save = (await page.evaluate(() => window.acts)).find((a) => a[1] === "shopEdit");
  ok("save sends buy list to Portkey_Shop", save && save[0] === "shop" && JSON.stringify(save[2].buy) === JSON.stringify([{ itemId: "fang", price: 5, dayLimit: 2 }, { itemId: "silk", price: 8, dayLimit: 4 }]) && save[2].signCfg === undefined, JSON.stringify(save));
  // ส่งให้เซิร์ฟจริง แล้วโหลดข้อมูลใหม่
  ok("server accepts it", PAGE.act(admin, "shopEdit", save[2]) === "บันทึกร้าน ร้านรับซื้อ");
  await load(state());
  ok("after save the editor shows saved data", (await page.inputValue('[data-shop-bl="1:dayLimit"]')) === "4");
  if (process.argv[2]) await page.screenshot({ path: process.argv[2], fullPage: true });

  // v1.10.0 ไปที่ร้าน
  await page.click('[data-shop-back="1"]');
  await page.click('[data-shop-goto="s1"]');
  const gt = (await page.evaluate(() => window.acts)).find((a) => a[1] === "shopGoto");
  ok("v1.10.0 ไปที่ร้าน sends shopGoto", gt && gt[2].id === "s1" && (await page.textContent('[data-shop-goto="s1"]')) === "ไปที่ร้าน", JSON.stringify(gt));
  await page.click('[data-shop-edit="s1"]');

  // สร้างร้านในเกม
  await page.click('[data-shop-back="1"]');
  await page.click('[data-shop-build="create"]');
  const bld = (await page.evaluate(() => window.acts)).find((a) => a[1] === "shopBuild");
  ok("🎮 build sends shopBuild with name + NPC", bld && bld[2].mode === "create" && bld[2].name === "ร้านค้าป้าแมว" && bld[2].npc === "AlbieWeekes", JSON.stringify(bld));
  ok("build tells which keys to press", /Num0/.test((await page.evaluate(() => window.toasts || [])).join(" ")));
  // v1.3.0 ระบบร้านเป็นดรอปดาวน์ + ร้านไม้กายสิทธิ์
  const opts = await page.$$eval("#shop-new-kind option", (x) => x.map((y) => y.textContent));
  ok("v1.3.0 ระบบร้าน dropdown: ร้านขายของ · ร้านชุด · ร้านไม้กายสิทธิ์", JSON.stringify(opts) === JSON.stringify(["🛒 ร้านขายของ", "👗 ร้านชุด", "🪄 ร้านไม้กายสิทธิ์", "⚖️ ตลาดกลาง", "🐾 ร้านค้าสัตว์"]), JSON.stringify(opts));
  await page.selectOption("#shop-new-kind", "wand");
  ok("v1.4.0 new wand shop: NPC fixed", !(await page.$("#shop-new-npc")));
  ok("v1.3.0 wand note shows where to set price", (await page.textContent("#content")).includes("ไม้เลือกเจ้าของ") && (await page.inputValue("#shop-new-kind")) === "wand");
  await page.click('[data-shop-build="create"]');
  const bld2 = (await page.evaluate(() => window.acts)).filter((a) => a[1] === "shopBuild").pop();
  ok("v1.3.0 build sends kind wand", bld2 && bld2[2].kind === "wand", JSON.stringify(bld2));
  await page.click('[data-shop-edit="s1"]');
  await page.selectOption("#shop-kind", "wand");
  ok("v1.3.0 wand shop hides stock + buy boxes", !(await page.textContent("#content")).includes("สินค้าในร้าน"));
  ok("v1.4.0 wand shop NPC fixed to Ollivander (no dropdown)", !(await page.$("#shop-npc")) && (await page.textContent("#content")).includes("Gerbold Ollivander (ร้านไม้กายสิทธิ์ใช้ตัวนี้เสมอ)"));
  await page.click('[data-shop-save="1"]');
  const sv = (await page.evaluate(() => window.acts)).filter((a) => a[1] === "shopEdit").pop();
  ok("v1.3.0 save sends kind wand", sv && sv[2].kind === "wand", JSON.stringify(sv && sv[2].kind));
  await page.click('[data-shop-back="1"]');

  // v1.14.0 ร้านค้าสัตว์: สินค้า + รับซื้อเหมือนร้านขายของ + ช่องแลกน้ำผึ้ง
  await page.click('[data-shop-edit="s1"]'); ok("v1.14.0 ordinary shop has no honey box", !(await page.$("#shop-honey")));
  await page.selectOption("#shop-kind", "pets");
  ok("v1.14.0 pets shop: goods + honey box", !!(await page.$("#shop-honey")) && !!(await page.$('[data-shop-bl="0:price"]')) && (await page.textContent("#content")).includes("สินค้าในร้าน"));
  await page.fill("#shop-honey", "5"); await page.dispatchEvent("#shop-honey", "change"); await page.click('[data-shop-save="1"]');
  const pv = (await page.evaluate(() => window.acts)).filter((a) => a[1] === "shopEdit").pop();
  ok("v1.14.0 save sends kind pets + honey", pv[2].kind === "pets" && pv[2].honey === 5, JSON.stringify(pv));
  await page.click('[data-shop-back="1"]');

  // เติมสต็อก
  await page.click('[data-shop-sub="stock"]');
  ok("stock page lists limited lines (red when empty)", !!(await page.$("td.out")) && (await page.textContent("#content")).includes("ใยแมงมุม"));
  await page.fill("#shop-rs-s1-silk", "12");
  await page.click('[data-shop-restock="s1|silk"]');
  ok("restock sends amount", (await page.evaluate(() => window.acts)).some((a) => a[1] === "shopRestock" && a[2].add === 12 && a[2].itemId === "silk"));

  // ตั้งค่าร้าน
  await page.click('[data-shop-sub="settings"]');
  ok("settings: key + range", (await page.inputValue("#shop-set-key")) === "e" && (await page.inputValue("#shop-set-range")) === "4");
  await page.fill("#shop-set-key", "g");
  await page.click('[data-shop-setsave="1"]');
  ok("settings save", (await page.evaluate(() => window.acts)).some((a) => a[1] === "settingsSave" && a[2].key === "g"));

  // ไม่มีสิทธิ์จัดการร้าน: เห็นแค่ เติมสต็อก
  await load({ ...state(), perms: { shopManage: false, restock: true, shopSettings: false } });
  const side2 = await page.$$eval("#content .side button", (x) => x.map((y) => y.textContent));
  ok("restock-only rank sees ร้านค้า (read only) + เติมสต็อก", JSON.stringify(side2) === JSON.stringify(["🏪 ร้านค้า", "📦 เติมสต็อก"]), JSON.stringify(side2));
  // ไม่มีกระเป๋า
  await load({ ...state(), bagOk: false });
  ok("no Portkey_Bag → says so", (await page.textContent("#content")).includes("ไม่พบ Portkey_Bag"));
  ok("styles from Portkey_Bag load (no 404)", !bad.length, bad.join(", "));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
