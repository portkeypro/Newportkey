// เทสหน้าร้าน (Playwright): node Portkey_Bag/test/shop-ui.test.js [ภาพ.png]
const { chromium } = require("playwright");
const path = require("path");
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1100, height: 760 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, p ? JSON.parse(p) : null]); });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "shop.html"));
  const data = (o) => page.evaluate((d) => window.dispatchEvent(new CustomEvent("pk:data", { detail: JSON.stringify(d) })), o);
  const base = { id: "s1", name: "ร้านรับซื้อ", currency: "ซิกเกิ้ล", money: 40, weight: 2, maxWeight: 200 };
  let pass = 0, fail = 0; const ok = (n, c) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n); } };
  const bb = [{ itemId: "fang", label: "เขี้ยวแมงมุม", icon: "🦷", price: 5, have: 7, dayLimit: 0, left: null, desc: "" },
    { itemId: "silk", label: "ใยแมงมุม", icon: "🕸️", price: 2, have: 5, dayLimit: 3, left: 0, desc: "" }];
  // ร้านรับซื้ออย่างเดียว: ไม่มีแท็บ เปิดหน้าขายเลย
  await data({ ...base, stock: [], buyback: bb });
  ok("buy-only shop hides tabs", await page.$eval("#tabs", (e) => e.hidden));
  ok("sell cards shown", (await page.$$("[data-sell]")).length === 2);
  ok("capped item disabled", await page.$eval('[data-sell="silk"]', (e) => e.disabled && e.textContent === "ครบวันนี้"));
  ok("sell all label shows total", (await page.textContent('[data-sellall="fang"]')).includes("7 = 35"));
  await page.fill("#s-fang", "3"); await page.click('[data-sell="fang"]');
  await page.click('[data-sellall="fang"]');
  const sent = (await page.evaluate(() => window.sent)).filter((x) => x[0] === "pk:sell");
  ok("sell sends qty", JSON.stringify(sent[0]) === JSON.stringify(["pk:sell", { shopId: "s1", itemId: "fang", qty: 3 }]));
  ok("sell all sends all", JSON.stringify(sent[1]) === JSON.stringify(["pk:sell", { shopId: "s1", itemId: "fang", qty: "all" }]));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  // ร้านทั้งซื้อและขาย (เปิดหน้าร้านใหม่): มีแท็บ เริ่มที่ซื้อ
  await page.reload();
  await data({ ...base, stock: [{ itemId: "w", label: "บัตเตอร์เบียร์", icon: "🍺", price: 3, limited: false, qty: 0, owned: 0, maxStack: 10, desc: "" }], buyback: bb });
  ok("both: tabs visible", !(await page.$eval("#tabs", (e) => e.hidden)));
  ok("both: buy tab first", (await page.$$("[data-buy]")).length === 1 && (await page.$$("[data-sell]")).length === 0);
  await page.click('[data-tab="sell"]');
  ok("both: sell tab switches", (await page.$$("[data-sell]")).length === 2);
  // ร้านขายอย่างเดียว (แบบเดิม)
  await data({ ...base, stock: [{ itemId: "w", label: "บัตเตอร์เบียร์", icon: "🍺", price: 3, limited: false, qty: 0, owned: 0, maxStack: 10, desc: "" }], buyback: [] });
  ok("old shop: no tabs, buy cards", (await page.$eval("#tabs", (e) => e.hidden)) && (await page.$$("[data-buy]")).length === 1);
  ok("no page errors", errs.length === 0);
  console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
