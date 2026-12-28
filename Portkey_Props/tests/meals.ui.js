// เทสแท็บ 🍽 อาหาร ในเมนู ADMIN จริง: node Portkey_Props/tests/meals.ui.js   (SHOT=ไฟล์.png = เก็บภาพ)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const REPO = path.join(__dirname, "..", "..");
const meal = { on: true, r: 30, first: 2, every: 3, max: 3, spot: { d: 4 }, seats: 24, now: "07:35", open: "breakfast", bag: true, book: true,
  meals: [{ id: "breakfast", name: "มื้อเช้า", from: "07:00", to: "09:00" }, { id: "dinner", name: "มื้อเย็น", from: "18:00", to: "20:00" }],
  items: [{ id: "rice", w: 50, label: "ข้าว", icon: "🍚", gone: false, pct: 50 }, { id: "water", w: 50, label: "น้ำ", icon: "💧", gone: false, pct: 50 }], pick: [{ id: "pie", label: "พาย", icon: "🥧" }] };
const state = (m) => ({ perms: { propsMeals: true }, total: 0, max: 100, near: [], found: 0, recent: [], flags: {}, settings: { keys: {}, labels: {} }, key: "home", rangeM: 100, meal: m });
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1500, height: 1000 } }), errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url()).pathname, f = u.startsWith("/Portkey_Props/") ? path.join(REPO, u) : path.join(REPO, "sixski-admin", u);
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "application/javascript" : "application/octet-stream" });
  });
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, p ? JSON.parse(p) : null]); });
  await page.goto("http://sx.test/ui/index.html");
  const fire = (n, d) => page.evaluate(([k, x]) => window.dispatchEvent(new CustomEvent(k, { detail: x })), [n, d]);
  await fire("ui:boot", { head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [], exts: [{ id: "props", script: "/Portkey_Props/ui/sixski-props.js", style: "/Portkey_Props/ui/sixski-props.css" }], menu: { items: [{ id: "props", kind: "page", page: "props", name: "พร็อพ", ranks: [] }] } });
  await page.waitForTimeout(500); await page.evaluate(() => go("props"));
  const data = (m) => fire("ui:data", { kind: "ext", data: { id: "props", data: state(m) } });
  await data(meal); await page.waitForTimeout(300); await page.click("[data-pp='tab'][data-v='meal']");
  const text = () => page.$eval("#content", (e) => e.innerText);
  const last = () => page.evaluate(() => JSON.stringify(window.sent.at(-1)));
  let t = await text(); ok("แสดงเวลา ที่นั่ง จำนวน", /07:35/.test(t) && /24 ที่/.test(t) && /07:00-09:00/.test(t) && /นั่ง 8 นาที/.test(t) && /โอกาส 50%/.test(t), t);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await page.click("[data-v='t:dinner']"); await page.fill("#ask-in", "19:00-21:00"); await page.click(".sheet .btn.p, #sheet .btn.p"); let s = await last();
  ok("แก้เวลามื้อเย็น", /mealSet/.test(s) && /"from":"19:00"/.test(s) && /"to":"21:00"/.test(s), s);
  await page.click("[data-pp='mladd']"); await page.click("[data-pick='pie']"); s = await last(); ok("เพิ่มของ", /mealItem/.test(s) && /pie/.test(s), s);
  await page.click("[data-pp='ml'][data-v='spot']"); await page.click("[data-pick='here']"); s = await last(); ok("ตั้งจุดตรงที่ยืน", /mealSpot/.test(s) && !/clear/.test(s), s);
  await page.click("[data-pp='mldel'][data-id='water']"); s = await last(); ok("ลบของ", /mealItem/.test(s) && /"del":true/.test(s), s);
  await page.click("[data-pp='mlon']"); s = await last(); ok("ปิดระบบ", /mealSet/.test(s) && /"on":false/.test(s), s);
  await data({ ...meal, spot: null, seats: 0, open: "", items: [] }); await page.waitForTimeout(200); t = await text(); ok("บอกว่ายังไม่ตั้งจุด", /ยังไม่ได้ตั้งจุดห้องโถง/.test(t) && /ไม่ใช่เวลาอาหาร/.test(t), t);
  ok("หน้าไม่ error", !errs.length, errs);
  await b.close(); console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
