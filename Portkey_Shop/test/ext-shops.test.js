// เทสร้านสัตว์และร้านตกปลาในหน้าร้านค้า Portkey_Shop v1.10.0: node Portkey_Shop/test/ext-shops.test.js [SHOT=โฟลเดอร์ภาพ]
// ฝั่งผู้เล่นจริง 3 ระบบคุยกันผ่าน Events ในเครื่อง + หน้า shop.html จริงใน Playwright
const { chromium } = require("playwright");
const vm = require("vm"), fs = require("fs"), path = require("path");
const REPO = path.join(__dirname, "..", "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
const same = (n, a, b) => ok(n, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a));

const local = {};
function client(dir) {
  const keys = {}, sent = [], views = [], webOn = {}, webEmits = [], ticks = [], errs = [];
  const parse = (d) => { try { return JSON.parse(d); } catch { return d; } };
  const ctx = {
    console: { log() {}, warn: (...a) => errs.push(a.join(" ")), error: (...a) => errs.push(a.join(" ")) }, JSON, Math, Date,
    setInterval: (f) => { ticks.push(f); return ticks.length; }, clearInterval() {}, setTimeout: (f) => { f(); return 1; }, clearTimeout() {},
    Events: { on: (n, f) => (local[n] = local[n] || []).push(f), emit: (n, d) => (local[n] || []).slice().forEach((f) => f(d)), listenerCount: (n) => (local[n] || []).length, emitServer: (n, d) => sent.push([n, parse(d)]) },
    Web: { createView: (url) => { views.push(url); return views.length; }, emit: (id, n, d) => webEmits.push([id, n, d]), on: (id, n, f) => { webOn[`${id}:${n}`] = f; }, destroyView: (id) => { views[id - 1] = null; }, focusView() {}, getScreenSize: () => ({ width: 1920, height: 1080 }) },
    Key: { bind: (k, st, f) => { keys[k] = typeof st === "function" ? st : f; }, unbind() {} },
    Camera: { capture: () => null }, LocalPlayer: { getPosition: () => ctx.at }, Game: { notify() {}, lockControls() {} }, World: {}, at: { x: 0, y: 0, z: 0 },
  };
  vm.runInNewContext(fs.readFileSync(path.join(REPO, dir, "client", "main.js"), "utf8"), ctx);
  return { ctx, keys, sent, views, webOn, webEmits, errs, tick: () => ticks.forEach((f) => f()), last: () => sent[sent.length - 1] };
}
const srv = (n, d) => (local[n] || []).slice().forEach((f) => f(JSON.stringify(d)));
const shop = client("Portkey_Shop"), pets = client("sixski-pets"), fish = client("Portkey_Fishing");
const open = () => { const i = shop.views.findIndex((v) => v && /shop\.html$/.test(v)); return i < 0 ? 0 : i + 1; };
const page = (n, d) => shop.webOn[`${open()}:${n}`](d && JSON.stringify(d));

const FP = "fw://resources/sixski-pets/ui/img/", FF = "fw://resources/Portkey_Fishing/ui/img/";
const it = (itemId, label, icon, image, price, owned, x) => ({ itemId, label, icon, image, desc: "", price, owned, maxStack: 50, weight: 0.1, limited: false, qty: 0, ...x });
const PETS = { id: "n1", name: "ร้านสัตว์วิเศษ", currency: "ซิกเกิ้ล", money: 500, weight: 20, maxWeight: 200, sellAll: true, sellEmpty: "ยังไม่รับซื้อ",
  stock: [it("pet_egg", "ไข่สัตว์วิเศษ", "🥚", FP + "pet_egg.webp", 60, 1), it("pet_food", "อาหารสัตว์", "🥕", FP + "pet_food.webp", 5, 12), it("pet_medicine", "ยารักษาสัตว์", "💊", "", 30, 0),
    it("pet_honey", "น้ำผึ้งฟีนิกซ์", "🍯", FP + "pet_honey.webp", 1000, 0), it("honeyTrade", "แลกน้ำผึ้งฟีนิกซ์", "🍯", FP + "pet_honey.webp", 3, 0, { cur: "ของหายาก", curHave: 7, maxQty: 20, desc: "ใช้ของหายากที่สัตว์หามา" })],
  buy: [it("pet_drop_niffler", "เหรียญเก่า", "🎁", FP + "drop_niffler.webp", 8, 6, { left: null }), it("pet_drop_puffskein", "ขนพัฟสกีน", "🎁", FP + "drop_puffskein.webp", 4, 0, { left: null })] };
const FISH = { id: "p1", name: "ร้านตกปลา", currency: "ซิกเกิ้ล", money: 50, weight: 0, maxWeight: 0, sellAll: true, sellEmpty: "ไม่มีปลาในกระเป๋า ไปตกปลามาขายได้เลย",
  stock: [it("lacewing", "แมลงปีกลูกไม้", "🪰", "", 5, 0, { maxQty: 99 })], buy: [] };

// ---------------- 3 ระบบคุยกัน ----------------
srv("pets:npcs", { list: [{ id: "n1", kind: "both", name: "ร้านสัตว์วิเศษ", x: 0, y: 0, z: 0 }], rangeM: 3 }); pets.tick();
ok("near the NPC: paper F prompt (no overhead label view)", pets.views.some((v) => v && /hud\.html$/.test(v)) && !pets.views.some((v) => v && /labels/.test(v)));
pets.keys.f(); same("F asks our server", pets.last(), ["pets:npc", { id: "n1" }]);
srv("pets:shop", { id: "n1", kind: "both", win: PETS });
ok("pet shop opens Portkey_Shop window, not its own", open() > 0 && !pets.views.some((v) => v && /shop\.html$/.test(v)));
page("pk:ready"); same("window gets the pet shop", shop.webEmits.filter((e) => e[1] === "pk:data").pop()[2], PETS);
ok("prompt hides while the shop is open", !pets.views.some((v) => v && /hud\.html$/.test(v)));
page("pk:buy", { shopId: "n1", itemId: "honeyTrade", qty: 2 }); same("buy goes to the pet server only", pets.last(), ["pets:shopAct", { type: "buy", item: "honeyTrade", qty: 2, id: "n1" }]);
page("pk:sell", { shopId: "n1", itemId: "pet_drop_niffler", qty: 6 }); same("sell", pets.last(), ["pets:shopAct", { type: "sellDrop", item: "pet_drop_niffler", qty: 6, id: "n1" }]);
page("pk:sellAll", { shopId: "n1" }); same("sell all", pets.last(), ["pets:shopAct", { type: "sellAll", item: "", id: "n1" }]);
ok("Portkey_Shop server hears nothing", !shop.sent.some(([n]) => /pkshop:(buy|sell|closed)/.test(n)), JSON.stringify(shop.sent));
ok("fishing hears nothing", !fish.sent.some(([n]) => /shopAct/.test(n)));
srv("pets:shopMsg", { msg: "ขายแล้ว", ok: true }); same("message shows in the window", shop.webEmits.pop().slice(1), ["pk:msg", { msg: "ขายแล้ว", ok: true }]);
shop.keys.e(); pets.keys.z && pets.keys.z(); ok("E / Z do nothing while it is open", !shop.sent.some(([n]) => n === "pkshop:open") && pets.last()[0] === "pets:shopAct");
page("pk:close"); ok("close: window gone, prompt is back", !open() && pets.views.some((v) => v && /hud\.html$/.test(v)));
pets.keys.f(); same("can open again", pets.last(), ["pets:npc", { id: "n1" }]);
srv("pets:shop", { id: "n1", kind: "both", win: PETS }); pets.ctx.at = { x: 9000, y: 0, z: 0 }; pets.tick(); ok("walk away closes", !open());
srv("pkfish:shops", { list: [{ id: "p1", name: "ร้านตกปลา", type: "both", x: 0, y: 0, z: 0, r: 300 }] }); fish.keys.e(); same("E at the fishing shop", fish.last(), ["pkfish:shopOpen", { id: "p1" }]);
srv("pkfish:shop", { id: "p1", type: "both", win: FISH }); ok("fishing shop opens the same window", open() > 0);
page("pk:buy", { itemId: "lacewing", qty: 3 }); same("bait buy", fish.last(), ["pkfish:shopAct", { op: "buy", bait: "lacewing", n: 3, id: "p1" }]);
srv("pkshop:ui", { data: { id: "s1", stock: [], buy: [] } }); same("a normal shop takes over: fishing is told to close", fish.last(), ["pkfish:shopClose", {}]);
page("pk:buy", { shopId: "s1", itemId: "w", qty: 1 }); same("then buy goes to Portkey_Shop again", shop.last(), ["pkshop:buy", { shopId: "s1", itemId: "w", qty: 1 }]);
page("pk:close"); same("and closing tells Portkey_Shop", shop.last(), ["pkshop:closed", {}]);
same("no client errors", [...shop.errs, ...pets.errs, ...fish.errs], []);
// ไม่มี Portkey_Shop รุ่นใหม่ = หน้าเดิม
delete local["portkey:shopShow"]; pets.ctx.at = { x: 0, y: 0, z: 0 }; pets.tick(); srv("pets:shop", { id: "n1", kind: "both", win: PETS });
ok("without Portkey_Shop the old pet window opens", pets.views.some((v) => v && /shop\.html$/.test(v)));

// ---------------- หน้า shop.html ----------------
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
  await fire("pk:data", FISH); same("another shop starts at the buy tab", await go(), ["ซื้อ 1 ชิ้น · 5 ซิกเกิ้ล", false]);
  ok("no weight info = chip hidden", await pg.$eval("#weight", (e) => getComputedStyle(e).display === "none"));
  await pg.click('[data-tab="sell"]'); ok("no fish: tab stays, says so", (await pg.textContent("#grid")).includes("ไม่มีปลาในกระเป๋า") && await pg.$eval("#bar", (e) => e.hidden)); await shot("fish-empty-dark");
  await fire("pk:data", { ...FISH, id: "x", sellAll: undefined, sellEmpty: undefined, buy: PETS.buy }); await pg.click('[data-tab="sell"]'); ok("normal shops have no sell-all button", !(await pg.$("[data-all]")));
  same("no page errors", errs, []);
  await pg.setViewportSize({ width: 1280, height: 720 }); await pg.goto("file://" + path.join(REPO, "sixski-pets", "ui", "hud.html")); await pg.evaluate(() => { document.body.style.background = "#4a5a48"; }); await fire("hud:state", { near: { name: "ร้านสัตว์วิเศษ", kind: "both" } }); await shot("pets-prompt");
  await b.close(); console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log("FAIL", e); process.exit(1); });
