// เทสปุ่ม 💰 ใช้ราคาที่แนะนำ (v1.13.0): เซิร์ฟ + หน้าต่างจริง · node Portkey_Shop/test/recommend.test.js [ภาพ.png]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { world, runner, eq, yes } = require("./world");
const REPO = path.join(__dirname, "..", "..");
const it = (label, icon, effects, more = {}) => ({ label, icon, weight: 1, maxStack: 50, category: "other", desc: "", cmds: effects ? [{ id: "use", name: "ใช้", effects, consume: 1 }] : [], ...more });
const eat = (n) => ({ type: "eat", amount: n }), drink = (n) => ({ type: "drink", amount: n });
const ITEMS = {
  seed_cab: it("เมล็ดกะหล่ำ", "🌱"), seed_shrivelfig: it("เมล็ดมะเดื่อเถ้า", "🌱"), plant_001: it("ผลกะหล่ำ", "🥬"), plant_006: it("รากกุหลาบ", "🌹"), fert_a: it("ปุ๋ยธรรมดา", "🧪"), fert_b: it("ปุ๋ยวิเศษ", "✨"),
  floo_powder: it("ผงฟลู", "🟢"), potion_010: it("ยาแก้พิษ", "🌿"), pie: it("พาย", "🥧", [eat(20)]), roast: it("ไก่", "🍗", [eat(100)]), stew: it("สตูว์", "🍲", [eat(30), drink(20)]), beer: it("เบียร์", "🍺", [drink(50)]),
  elixir: it("ยาหวาน", "🧉", [eat(20), { type: "heal", amount: 50 }]), endless: { ...it("ขวดไม่หมด", "🍶"), cmds: [{ id: "use", name: "ดื่ม", effects: [drink(20)], consume: 0 }] }, hall_tea: it("ชาแจกฟรี", "🍵", [drink(20)]), rock: it("หิน", "🪨"),
};
const st = (itemId, price) => ({ itemId, price, limited: false, qty: 0 }), bu = (itemId, price) => ({ itemId, price, dayLimit: 3 });
const mk = () => {
  const W = world({ bagData: { "items.json": ITEMS }, shopData: { "settings.json": { market: { rules: [{ itemId: "hall_tea", lo: 0, hi: 0, ban: true }] } }, "shops.json": { list: [
    { id: "s1", name: "ร้านเมล็ด", npc: "X", x: 0, y: 0, z: 0, stock: [st("seed_cab", 50), st("fert_a", 3), st("rock", 7), st("fert_b", 90)], buy: [bu("plant_001", 99), bu("rock", 7)] },
    { id: "s2", name: "ร้านอาหาร", npc: "X", x: 0, y: 0, z: 0, stock: [st("pie", 5), st("stew", 5), st("elixir", 11), st("endless", 12)], buy: [] },
    { id: "s3", name: "ร้านชุด", kind: "clothes", npc: "X", x: 0, y: 0, z: 0, stock: [st("pie", 1)], buy: [] }] } } });
  W.setApi("Portkey_Farm", { economy: () => ({ status: "done", data: { seeds: ["seed_cab", "seed_shrivelfig"], leaf: "herb_withered_leaf", fertBasic: "fert_a", fertMagic: "fert_b", crops: [{ key: "ChompingCabbage", itemId: "plant_001", price: 16 }, { key: "Roses", itemId: "plant_006", price: 24 }] } }) });
  const admin = W.mkP(7), PAGE = W.pages.find((x) => x.id === "shop");
  return { W, admin, PAGE, rec: () => PAGE.state(admin).rec, act: (t, d) => PAGE.act(admin, t, d || {}), shop: (id) => W.S().shops().find((s) => s.id === id) };
};
const row = (R, k) => R.rows.find((r) => r.key === k);
const { t, done } = runner();
t("ราคาตามที่คุยไว้ · ของกินคิดจากแต้ม · ของที่ไม่มีราคาแนะนำไม่ขึ้น", () => {
  const R = mk().rec();
  eq([row(R, "sell|s1|seed_cab").price, row(R, "buy|s1|plant_001").price, row(R, "sell|s2|pie").price, row(R, "sell|s2|stew").price], [5, 16, 25, 48]);
  yes(!R.rows.some((r) => ["rock", "elixir", "endless", "fert_b"].includes(r.itemId)), "no price for rock / mixed / endless / magic"); eq(R.same, 1);
  yes(!R.rows.some((r) => r.shop === "s3"), "clothes shop left alone");
});
t("อาหาร +20 +35 +50 +100 · น้ำเท่ากัน · ข้าวและน้ำรวมกัน", () => {
  const w = mk().W.shop; const f = (a, b) => w.run(`recPrice({ food: ${a}, water: ${b} })`);
  eq([f(20, 0), f(35, 0), f(50, 0), f(75, 0), f(100, 0), f(0, 10), f(0, 100), f(20, 30), f(30, 45), f(40, 60)], [25, 40, 50, 70, 85, 14, 85, 48, 68, 85]);
});
t("ใส่เฉพาะแถวที่ติ๊ก · เซิร์ฟไม่เชื่อราคาจากหน้าเว็บ · จำกัดต่อวันอยู่ครบ", () => {
  const w = mk(); yes(/2 รายการ/.test(w.act("recApply", { keys: ["sell|s1|seed_cab", "buy|s1|plant_001", "sell|s1|rock"], price: 1 })));
  eq(w.shop("s1").stock.map((x) => x.price), [5, 3, 7, 90]); eq(w.shop("s1").buy[0], { itemId: "plant_001", price: 16, dayLimit: 3 }); eq(w.shop("s2").stock[0].price, 5);
  yes(w.act("recApply", { keys: [] }).error); yes(w.act("recApply", {}).error);
});
t("มีไอเท็มแต่ยังไม่อยู่ในร้าน: เมล็ดมะเดื่อเถ้า → เสนอร้านเมล็ด · เพิ่มแล้วหาย · เพิ่มซ้ำไม่ได้", () => {
  const w = mk(), a = w.rec().add.find((x) => x.itemId === "seed_shrivelfig"); eq([a.kind, a.price, a.shop], ["sell", 5, "s1"]);
  yes(!w.rec().add.some((x) => x.itemId === "hall_tea"), "free hall food is not offered");
  yes(w.act("recAdd", { itemId: "seed_shrivelfig", kind: "sell", shop: "s3" }).error, "clothes shop refused");
  yes(/ร้านเมล็ด/.test(w.act("recAdd", { itemId: "seed_shrivelfig", kind: "sell", shop: "s1" }))); eq(w.shop("s1").stock.at(-1), st("seed_shrivelfig", 5));
  yes(!w.rec().add.some((x) => x.itemId === "seed_shrivelfig")); yes(w.act("recAdd", { itemId: "seed_shrivelfig", kind: "sell", shop: "s1" }).error);
  yes(/รับซื้อ/.test(w.act("recAdd", { itemId: "plant_006", kind: "buy", shop: "s1" }))); eq(w.shop("s1").buy.at(-1), { itemId: "plant_006", price: 24, dayLimit: 0 });
});
t("ยังไม่มีไอเท็ม: สร้างข้าว/น้ำที่ขาด แล้วกินได้จริง · ใบเหี่ยวเตือนบนสุด", () => {
  const w = mk(); let R = w.rec(); const ids = R.make.map((x) => x.id);
  yes(ids.includes("food_juice_s") && ids.includes("food_juice_l") && !ids.includes("food_bread_s") && !ids.includes("food_roast_l"), ids.join()); yes(ids.includes("herb_withered_leaf")); yes(R.warn.some((x) => /ใบเหี่ยว/.test(x)));
  yes(/สร้าง/.test(w.act("recMake", { id: "food_juice_l" }))); eq(w.W.B().foodOf("food_juice_l"), { food: 0, water: 100, mixed: false }); eq(w.rec().add.find((x) => x.itemId === "food_juice_l").price, 85);
  yes(/สร้าง/.test(w.act("recMake", { id: "herb_withered_leaf" }))); R = w.rec(); yes(!R.warn.some((x) => /ใบเหี่ยว/.test(x))); yes(w.act("recMake", { id: "herb_withered_leaf" }).error);
  yes(w.act("recMake", { id: "tmap_mid" }).error, "Portkey_Treasure makes its own maps");
});
t("เตือนของที่ทำให้เงินรั่ว: ขายปุ๋ยวิเศษ · รับซื้อแพงกว่าขาย", () => { const R = mk().rec(); yes(R.warn.some((x) => /ปุ๋ยวิเศษอยู่/.test(x))); yes(R.warn.some((x) => /รับซื้อหิน 7/.test(x))); });
t("ไม่มีสิทธิ์จัดการร้าน = ไม่เห็นและสั่งไม่ได้", () => {
  const W = world({ bagData: { "items.json": ITEMS }, perms: (p, k) => !/shopManage/.test(k) }), p = W.mkP(1), P = W.pages.find((x) => x.id === "shop");
  eq(P.state(p).rec, null); for (const a of ["recApply", "recAdd", "recMake"]) yes(P.act(p, a, {}).error);
});
t("กระเป๋ารุ่นเก่า: บอกว่าต้องอัปเดต ไม่พัง", () => { const w = mk(), B = w.W.B(), f = B.foodOf; delete B.foodOf; const R = w.rec(); eq(R.old, true); yes(!row(R, "sell|s2|pie")); B.foodOf = f; });
t("ห้ามขายของแจกในตลาด (banMarket)", () => { const w = mk(); yes(w.W.S().banMarket(["pie", "ไม่มี"])); eq(w.W.shop.run('banWhy("pie")'), "ห้ามขาย"); eq(w.W.shop.run('banWhy("hall_tea")'), "ห้ามขาย"); });

(async () => {
  const w = mk(), b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1100, height: 860 }, deviceScaleFactor: process.argv[2] ? 2 : 1 }), errs = []; page.on("pageerror", (e) => errs.push(e.message));
  const SHELL = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/Portkey_Shop/ui/admin-shop.css"><body style="background:#18181b;font-family:sans-serif"><div id="content"></div><script>
    window.acts=[];const esc=(s)=>String(s??"").replace(/[&<>"']/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    window.SX={esc,S:{page:"shop"},toast(){},act:(i,t,d)=>acts.push([t,d]),registerPage:(i,d)=>{window.PAGE=d}};document.getElementById("content").addEventListener("click",(e)=>PAGE.click(e));</script><script src="/Portkey_Shop/ui/admin-shop.js"></script>`;
  await page.route("http://sx.test/**", (r) => { const u = new URL(r.request().url()).pathname, f = path.join(REPO, u); if (u === "/") return r.fulfill({ body: SHELL, contentType: "text/html" }); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : "application/javascript" }) : r.fulfill({ status: 404, body: "" }); });
  await page.goto("http://sx.test/");
  const load = () => page.evaluate((s) => { if (PAGE.data(s)) document.getElementById("content").innerHTML = PAGE.render(); }, w.PAGE.state(w.admin));
  const last = () => page.evaluate(() => acts.at(-1)), txt = () => page.innerText("#pks-rec"), chk = [];
  const ok = (n, c) => chk.push([n, c]);
  await load(); await page.click("[data-shop-rec]"); let s = await txt();
  ok("เห็นราคาเดิม → ใหม่ และ 3 กลุ่ม", /เมล็ดกะหล่ำ/.test(s) && /พร้อมใส่ราคา \(4\)/.test(s) && /ยังไม่อยู่ในร้าน/.test(s) && /ยังไม่มีไอเท็ม/.test(s));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await page.click('[data-rec-k="sell|s2|pie"]'); ok("ติ๊กออก = จำนวนลด", /ใส่ราคา 3 รายการ/.test(await txt()));
  await page.selectOption('[data-rec-s="sell|seed_shrivelfig"]', "s2"); await page.click('[data-rec="add"][data-i="seed_shrivelfig"]'); let a = await last(); ok("เพิ่มลงร้านที่เลือก", a[0] === "recAdd" && a[1].shop === "s2" && a[1].kind === "sell"); w.act(...a); await load();
  ok("เพิ่มแล้วหายจากรายการ ที่ติ๊กออกยังอยู่", !(await page.$('[data-rec="add"][data-i="seed_shrivelfig"]')) && !(await page.isChecked('[data-rec-k="sell|s2|pie"]')));
  await page.click('[data-rec="make"][data-i="food_juice_s"]'); a = await last(); ok("สร้างให้", a[0] === "recMake"); w.act(...a); await load(); ok("สร้างแล้วย้ายไปกลุ่มเพิ่มลงร้าน", !!(await page.$('[data-rec="add"][data-i="food_juice_s"]')));
  await page.click('[data-rec="ok"]'); a = await last(); ok("ยืนยันส่งเฉพาะที่ติ๊ก", a[0] === "recApply" && a[1].keys.length === 3 && !a[1].keys.includes("sell|s2|pie")); w.act(...a); await load(); ok("ใส่แล้วเหลือแค่ตัวที่ไม่เลือก", /พร้อมใส่ราคา \(1\)/.test(await txt()));
  await page.click('[data-rec="close"]'); ok("ปิดได้ และไม่เด้งกลับ", (await load(), !(await page.isVisible("#pks-rec"))));
  ok("หน้าไม่ error", !errs.length); await b.close();
  for (const [n, c] of chk) t(n, () => yes(c, errs.join(" | ") || "no"));
  done();
})();
