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
  const cards = () => page.$$eval("[data-pick]", (l) => l.map((e) => e.dataset.pick));
  const pick = (id) => page.click(`[data-pick="${id}"]`);
  const go = () => page.$eval("[data-go]", (e) => ({ text: e.textContent, off: e.disabled }));
  const sentOf = async (n) => (await page.evaluate(() => window.sent)).filter((x) => x[0] === n).map((x) => x[1]);
  const msg = (d) => page.evaluate((x) => window.dispatchEvent(new CustomEvent("pk:msg", { detail: x })), d);
  // ร้านรับซื้ออย่างเดียว: ไม่มีแท็บ เปิดหน้าขายเลย
  await data({ ...base, stock: [], buy: bb });
  ok("buy-only shop hides tabs", await hidden());
  ok("sell cards shown", (await cards()).length === 2);
  await pick("silk");
  ok("capped item disabled + says left 0", (await go()).off && (await page.textContent("#bar")).includes("วันนี้ขายได้อีก 0 ชิ้น"));
  await pick("fang"); await page.fill("#qty", "3");
  ok("v1.8.0 button shows qty and total", (await go()).text === "ขาย 3 ชิ้น · 15 ซิกเกิ้ล");
  await page.click("[data-go]");
  ok("sell sends qty", JSON.stringify(await sentOf("pk:sell")) === JSON.stringify([{ shopId: "s1", itemId: "fang", qty: 3 }]));
  await msg({ msg: "ไม่สำเร็จ", ok: false }); await data({ ...base, stock: [], buy: bb });
  ok("v1.8.0 failed sale keeps the number", (await page.inputValue("#qty")) === "3" && (await go()).text.startsWith("ขาย 3 "));
  await page.click("[data-most]");
  ok("v1.6.0 sell max fills owned (7) without selling", (await page.inputValue("#qty")) === "7" && (await sentOf("pk:sell")).length === 1);
  await page.click("[data-go]");
  ok("sell after max sends 7", (await sentOf("pk:sell"))[1].qty === 7);
  await data({ ...base, stock: [], buy: bb });
  ok("v1.8.0 done: number back to 1, same item picked", (await page.inputValue("#qty")) === "1" && (await page.$eval('[data-pick="fang"]', (e) => e.getAttribute("aria-pressed"))) === "true");
  await page.fill("#qty", "4"); await data({ ...base, stock: [], buy: bb });
  ok("v1.8.0 unrelated refresh keeps typed number", (await page.inputValue("#qty")) === "4");
  // v1.6.0 แท็บขายขึ้นครบทุกอย่างที่รับซื้อ · ไม่มีในตัว = 0 (จาง กดไม่ได้) · ที่มีขึ้นก่อน
  await data({ ...base, stock: [], buy: [{ itemId: "eye", label: "ตาแมงมุม", icon: "👁", price: 9, owned: 0, left: null, desc: "" }, ...bb] });
  ok("v1.6.0 owned first, not owned still shown", (await cards()).join() === "fang,silk,eye");
  await pick("eye");
  ok("v1.6.0 not owned: sell + max disabled, card dimmed", (await go()).off && (await page.$eval("[data-most]", (e) => e.disabled)) && (await page.$eval('[data-pick="eye"]', (e) => e.classList.contains("none"))) && (await page.textContent("#bar")).includes("มีอยู่ 0 ชิ้น"));
  await data({ ...base, stock: [], buy: [{ ...bb[0], dayLimit: 4, left: 4 }] });
  await page.click("[data-most]");
  ok("v1.6.0 sell max capped by day limit", (await page.inputValue("#qty")) === "4");
  // ร้านทั้งซื้อและขาย: มีแท็บ เริ่มที่ซื้อ
  await page.reload();
  const stock = [{ itemId: "w", label: "บัตเตอร์เบียร์", icon: "🍺", price: 3, limited: false, qty: 0, owned: 0, maxStack: 10, desc: "หวานอุ่น" }];
  await data({ ...base, stock, buy: bb });
  ok("both: tabs visible", !(await hidden()));
  ok("both: buy tab first", (await cards()).join() === "w" && (await go()).text === "ซื้อ 1 ชิ้น · 3 ซิกเกิ้ล");
  await page.click('[data-step="1"]'); await page.click("[data-go]");
  ok("v1.8.0 buy sends qty", JSON.stringify(await sentOf("pk:buy")) === JSON.stringify([{ shopId: "s1", itemId: "w", qty: 2 }]));
  await page.click('[data-tab="sell"]');
  ok("both: sell tab switches", (await cards()).join() === "fang,silk" && (await go()).text.startsWith("ขาย 1 "));
  // v1.6.0 ซื้อสูงสุด: น้อยสุดของ เงิน / ที่ว่างในกอง / ของร้านเหลือ / น้ำหนัก
  const one = async (it, extra) => { await page.reload(); await data({ ...base, ...(extra || {}), stock: [{ ...stock[0], ...it }], buy: [] }); };
  const mx = async (it) => { await one(it); await page.click("[data-most]"); return page.inputValue("#qty"); };
  ok("v1.6.0 buy max by money (40/3=13 · stack 10 → 10)", (await mx({})) === "10");
  ok("v1.6.0 buy max by money", (await mx({ maxStack: 99 })) === "13");
  ok("v1.6.0 buy max by stack room", (await mx({ owned: 8 })) === "2");
  ok("v1.6.0 buy max by shop stock", (await mx({ maxStack: 99, limited: true, qty: 5 })) === "5");
  ok("v1.6.0 buy max by weight", (await mx({ maxStack: 99, weight: 50 })) === "3");
  ok("v1.6.0 buy max does not buy", (await sentOf("pk:buy")).length === 0);
  await page.fill("#qty", "999"); await page.click("[data-go]");
  ok("v1.8.0 typed too many = capped", (await sentOf("pk:buy"))[0].qty === 3);
  for (const [n, it, extra] of [["หมด", { limited: true, qty: 0 }], ["ถือเต็มแล้ว", { owned: 10 }], ["เงินไม่พอ", { price: 99 }], ["กระเป๋าหนักเกิน", { weight: 500 }]]) {
    await one(it, extra); const g = await go(); ok(`v1.8.0 says why: ${n}`, g.off && g.text === n);
  }
  // ร้านขายอย่างเดียว (แบบเดิม)
  await page.reload();
  await data({ ...base, stock, buy: [] });
  ok("old shop: no tabs, buy cards", (await hidden()) && (await cards()).length === 1);
  await data({ ...base, stock: [], buy: [] });
  ok("empty shop: message, no bar", (await page.textContent("#grid")).includes("ไม่มีของขาย") && !(await page.isVisible("#bar")));
  // จอเล็ก / ของเยอะ: หน้าต่างและปุ่มซื้อไม่หลุดจอ
  const many = Array.from({ length: 30 }, (_, i) => ({ ...stock[0], itemId: "m" + i, label: "ของในร้านชื่อยาวมากชิ้นที่ " + i }));
  for (const [w, h] of [[1920, 1080], [1280, 720], [640, 480]]) {
    await page.setViewportSize({ width: w, height: h }); await data({ ...base, stock: many, buy: bb }); await page.waitForTimeout(350);
    ok(`v1.8.0 fits ${w}x${h}`, await page.evaluate(() => [".shopwin", "[data-go]"].every((q) => { const r = document.querySelector(q).getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }) && document.documentElement.scrollWidth <= innerWidth));
    if (process.argv[2]) await page.screenshot({ path: process.argv[2].replace(/\.png$/, `-${w}.png`) });
  }
  // v1.10.1 เปิดร้านใหม่: ยังไม่มีสินค้า = ยังไม่โผล่ · สินค้ามากี่ชิ้นก็อยู่กลางจอทุกจังหวะ
  await page.setViewportSize({ width: 1920, height: 1080 }); await page.reload();
  const win = () => page.$eval(".shopwin", (e) => { const r = e.getBoundingClientRect(); return { vis: getComputedStyle(e).visibility, off: Math.abs((r.top + r.bottom) / 2 - innerHeight / 2) + Math.abs((r.left + r.right) / 2 - innerWidth / 2), h: r.height }; });
  ok("v1.10.1 hidden until the goods arrive", (await win()).vis === "hidden");
  const goods = (n) => Array.from({ length: n }, (_, i) => ({ itemId: `i${i}`, label: `ของ ${i}`, icon: "📦", price: 10, owned: 0, maxStack: 9, desc: "" }));
  const at = []; await data({ ...base, stock: goods(12), buy: [] });
  for (let i = 0; i < 8; i++) { at.push(await win()); await page.waitForTimeout(50); }
  ok("v1.10.1 centred from the first frame", at.every((x) => x.vis === "visible" && x.off <= 12) && at[7].off < 1);
  await data({ ...base, stock: goods(3), buy: [] }); const small = await win(); await data({ ...base, stock: goods(40), buy: [] }); const big = await win();
  ok("v1.10.1 stays centred when the height changes", small.off < 1 && big.off < 1 && big.h > small.h && big.h <= 1080 * 0.86 + 1);
  if (process.argv[2]) { await data({ ...base, stock: goods(12), buy: [] }); await page.screenshot({ path: process.argv[2] }); }
  ok("no page errors", errs.length === 0);
  console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
