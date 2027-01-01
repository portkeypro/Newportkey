// เทสหน้า shop.html ของร้านค้าสัตว์ + ปุ่มขายทั้งหมด (v1.14.0): node Portkey_Shop/test/pets-shop-ui.test.js [SHOT=โฟลเดอร์ภาพ]
const { chromium } = require("playwright");
const path = require("path");
const REPO = path.join(__dirname, "..", "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
const same = (n, a, b) => ok(n, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a));
const FP = "fw://resources/sixski-pets/ui/img/";
const it = (itemId, label, icon, image, price, owned, x) => ({ itemId, label, icon, image, desc: "", price, owned, maxStack: 50, weight: 0.1, limited: false, qty: 0, ...x });
const PETS = { id: "n1", name: "ร้านสัตว์วิเศษ", currency: "ซิกเกิ้ล", money: 500, weight: 20, maxWeight: 200, sellAll: true,
  stock: [it("pet_egg", "ไข่สัตว์วิเศษ", "🥚", FP + "pet_egg.webp", 60, 1), it("pet_food", "อาหารสัตว์", "🥕", FP + "pet_food.webp", 5, 12), it("pet_medicine", "ยารักษาสัตว์", "💊", "", 30, 0),
    it("pet_honey", "น้ำผึ้งฟีนิกซ์", "🍯", FP + "pet_honey.webp", 1000, 0), it("honeyTrade", "แลกน้ำผึ้งฟีนิกซ์", "🍯", FP + "pet_honey.webp", 3, 0, { cur: "ของหายาก", curHave: 7, maxQty: 20, desc: "ใช้ของหายากที่สัตว์หามา" })],
  buy: [it("pet_drop_niffler", "เหรียญเก่า", "🎁", FP + "drop_niffler.webp", 8, 6, { left: null }), it("pet_drop_puffskein", "ขนพัฟสกีน", "🎁", FP + "drop_puffskein.webp", 4, 0, { left: null })] };
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1280, height: 760 } }), errs = []; pg.on("pageerror", (e) => errs.push(e.message));
  await pg.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, p ? JSON.parse(p) : null]); });
  await pg.goto("file://" + path.join(__dirname, "..", "ui", "shop.html"));
  const fix = (d) => JSON.parse(JSON.stringify(d).replace(/fw:\/\/resources\//g, "file://" + REPO + "/"));
  const fire = (n, d) => pg.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: d })), [n, fix(d)]);
  const shot = async (n) => { if (process.env.SHOT) { await pg.waitForTimeout(350); await pg.screenshot({ path: path.join(process.env.SHOT, n + ".png") }); } };
  const go = () => pg.$eval("[data-go]", (e) => [e.textContent, e.disabled]);
  const sent = async () => (await pg.evaluate(() => window.sent)).pop();
  await fire("pk:data", PETS); await shot("pets-buy");
  await pg.click('[data-pick="honeyTrade"]'); same("trade: price is rare items", [await go(), await pg.textContent('[data-pick="honeyTrade"] .pr')], [["แลก 1 ชิ้น · ของหายาก 3 ชิ้น", false], "ของหายาก 3 ชิ้น"]);
  await pg.click("[data-most]"); same("trade max = 7 / 3", await go(), ["แลก 2 ชิ้น · ของหายาก 6 ชิ้น", false]);
  await pg.click("[data-go]"); same("trade sends buy", await sent(), ["pk:buy", { shopId: "n1", itemId: "honeyTrade", qty: 2 }]);
  await pg.click('[data-tab="sell"]'); await shot("pets-sell");
  same("sell all shows the total", await pg.textContent("[data-all]"), "ขายทั้งหมด · 48 ซิกเกิ้ล");
  const over = await pg.$eval(".shopwin", (e) => e.scrollWidth > e.clientWidth); ok("bar fits", !over);
  await pg.click("[data-all]"); same("sell all is sent", await sent(), ["pk:sellAll", { shopId: "n1" }]);
  await fire("pk:dark", { on: true }); await shot("pets-sell-dark");
  await fire("pk:data", { ...PETS, id: "x", sellAll: undefined }); await pg.click('[data-tab="sell"]'); ok("one buy line = no sell-all button", !(await pg.$("[data-all]")));
  same("no page errors", errs, []);
  await b.close(); console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL", e); process.exit(1); });
