// เทสหน้าร้าน (Playwright) Portkey_Shop v1.0.0 (ย้ายจาก Portkey_Bag 2.0.0): node Portkey_Shop/test/shop-ui.test.js [ภาพ.png]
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
  const hidden = () => page.$eval("#tabs", (e) => getComputedStyle(e).display === "none");
  const bb = [{ itemId: "fang", label: "เขี้ยวแมงมุม", icon: "🦷", price: 5, owned: 7, dayLimit: 0, left: null, desc: "" },
    { itemId: "silk", label: "ใยแมงมุม", icon: "🕸️", price: 2, owned: 5, dayLimit: 3, left: 0, desc: "" }];
  // ร้านรับซื้ออย่างเดียว: ไม่มีแท็บ เปิดหน้าขายเลย
  await data({ ...base, stock: [], buy: bb });
  ok("buy-only shop hides tabs", await hidden());
  ok("sell cards shown", (await page.$$("[data-sell]")).length === 2);
  ok("capped item disabled + says left 0", (await page.$eval('[data-sell="silk"]', (e) => e.disabled)) && (await page.textContent("#grid")).includes("วันนี้ขายได้อีก 0 ชิ้น"));
  await page.fill("#s-fang", "3"); await page.click('[data-sell="fang"]');
  await page.click('[data-sellmax="fang"]');
  ok("v1.6.0 sell max fills owned (7) without selling", (await page.inputValue("#s-fang")) === "7" && (await page.evaluate(() => window.sent)).filter((x) => x[0] === "pk:sell").length === 1);
  await page.click('[data-sell="fang"]');
  const sent = (await page.evaluate(() => window.sent)).filter((x) => x[0] === "pk:sell");
  ok("sell sends qty", JSON.stringify(sent[0]) === JSON.stringify(["pk:sell", { shopId: "s1", itemId: "fang", qty: 3 }]));
  ok("sell after max sends 7", JSON.stringify(sent[1]) === JSON.stringify(["pk:sell", { shopId: "s1", itemId: "fang", qty: 7 }]));
  // v1.6.0 แท็บขายขึ้นครบทุกอย่างที่รับซื้อ · ไม่มีในตัว = 0 (จาง กดไม่ได้) · ที่มีขึ้นก่อน
  await data({ ...base, stock: [], buy: [{ itemId: "eye", label: "ตาแมงมุม", icon: "👁", price: 9, owned: 0, left: null, desc: "" }, ...bb] });
  ok("v1.6.0 item not owned still shown", (await page.$$("[data-sell]")).length === 3 && (await page.textContent("#grid")).includes("มีอยู่ 0 ชิ้น"));
  ok("v1.6.0 not owned: sell + max disabled, card dimmed", await page.$eval('[data-sell="eye"]', (e) => e.disabled) && await page.$eval('[data-sellmax="eye"]', (e) => e.disabled) && await page.$eval('[data-sell="eye"]', (e) => e.closest(".card").classList.contains("none")));
  ok("v1.6.0 owned first", (await page.$$eval("[data-sell]", (l) => l.map((e) => e.dataset.sell))).join() === "fang,silk,eye");
  ok("v1.6.0 no empty message", !(await page.textContent("#grid")).includes("ยังไม่มีของที่ร้านนี้รับซื้อ"));
  await data({ ...base, stock: [], buy: [{ ...bb[0], dayLimit: 4, left: 4 }] });
  await page.click('[data-sellmax="fang"]');
  ok("v1.6.0 sell max capped by day limit", (await page.inputValue("#s-fang")) === "4");
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  // ร้านทั้งซื้อและขาย: มีแท็บ เริ่มที่ซื้อ
  await page.reload();
  const stock = [{ itemId: "w", label: "บัตเตอร์เบียร์", icon: "🍺", price: 3, limited: false, qty: 0, owned: 0, maxStack: 10, desc: "" }];
  await data({ ...base, stock, buy: bb });
  ok("both: tabs visible", !(await hidden()));
  ok("both: buy tab first", (await page.$$("[data-buy]")).length === 1 && (await page.$$("[data-sell]")).length === 0);
  await page.click('[data-tab="sell"]');
  ok("both: sell tab switches", (await page.$$("[data-sell]")).length === 2);
  // v1.6.0 ซื้อสูงสุด: น้อยสุดของ เงิน / ที่ว่างในกอง / ของร้านเหลือ / น้ำหนัก
  const mx = async (it, extra) => { await page.reload(); await data({ ...base, ...(extra || {}), stock: [{ ...stock[0], ...it }], buy: [] }); await page.click('[data-buymax="w"]'); return page.inputValue("#q-w"); };
  ok("v1.6.0 buy max by money (40/3=13 · stack 10 → 10)", (await mx({})) === "10");
  ok("v1.6.0 buy max by money", (await mx({ maxStack: 99 })) === "13");
  ok("v1.6.0 buy max by stack room", (await mx({ owned: 8 })) === "2");
  ok("v1.6.0 buy max by shop stock", (await mx({ maxStack: 99, limited: true, qty: 5 })) === "5");
  ok("v1.6.0 buy max by weight", (await mx({ maxStack: 99, weight: 50 })) === "3");
  ok("v1.6.0 buy max does not buy", (await page.evaluate(() => window.sent)).filter((x) => x[0] === "pk:buy").length === 0);
  // ร้านขายอย่างเดียว (แบบเดิม)
  await page.reload();
  await data({ ...base, stock, buy: [] });
  ok("old shop: no tabs, buy cards", (await hidden()) && (await page.$$("[data-buy]")).length === 1);
  ok("no page errors", errs.length === 0);
  console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
