// เทสหน้าต่างผู้เล่น (Playwright) Portkey_Clothes v1.0.1: node Portkey_Clothes/test/ui.test.js
// เปิด wardrobe.html (ร้านชุด + ตู้) · wheel.html · barber.html · prompt.html จริง ใส่ข้อมูลที่เซิร์ฟจำลองส่งมา
// ต้องไม่มี error ในหน้า · ส่ง pk:ready · วาดรูปชุดออกมาจริง · ปุ่มส่งงานกลับไปที่ client script
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const { world, last, flush } = require("./world");
const UI = path.join(__dirname, "..", "ui");

const SHOP = { id: "s1", name: "ร้านชุดมาดาม", npc: "X", x: 0, y: 0, z: 0, areaId: "Overland", stock: [], buy: [], signCfg: {}, kind: "clothes" };
const LINES = { s1: [{ id: "Outfit_014_Common", name: "ชุดนักเรียนฤดูหนาว", price: 450, houses: [] }, { id: "Head_010_Common", name: "หมวกพ่อมด", price: 200, houses: [] }] };
const W = world({ shops: [SHOP], clothesData: { "lines.json": LINES } });
const p = W.mkP(2, { name: "Harry", house: "Gryffindor", at: { x: 50, y: 0, z: 95 } });
W.bag.run("acct")(p).money = 1000;

(async () => {
  W.shop.client["pkshop:open"](p, { id: "s1" });
  const shopData = last(p, "pkclo:ui");
  W.clo.client["pkclo:buy"](p, { id: "Head_010_Common" }); await flush();
  W.clo.client["pkclo:closed"](p, {});
  W.clo.client["pkclo:wheelOpen"](p, {}); await flush();
  const wheelData = last(p, "pkclo:wheel");

  const b = await chromium.launch();
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  async function open(file, events) {
    const page = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    const errs = []; page.on("pageerror", (e) => errs.push(e.message));
    await page.route("https://cdn.tools.deniz.cyou/**", (r) => r.fulfill({ status: 404, body: "" }));
    await page.route("http://ui.test/**", (r) => {
      const f = path.join(UI, decodeURIComponent(new URL(r.request().url()).pathname));
      if (!f.startsWith(UI) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
      return r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : f.endsWith(".js") ? "application/javascript" : f.endsWith(".html") ? "text/html" : "application/octet-stream" });
    });
    await page.addInitScript(() => { window.sent = []; window.callEvent = (n, d) => window.sent.push([n, d == null ? null : JSON.parse(d)]); });
    await page.goto("http://ui.test/" + file);
    await page.waitForTimeout(150);
    for (const [n, d] of events || []) await page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: JSON.stringify(d) })), [n, d]);
    await page.waitForTimeout(100);
    const sent = () => page.evaluate(() => window.sent);
    return { page, errs, sent };
  }

  // ---- ร้านชุด ----
  {
    const { page, errs, sent } = await open("wardrobe.html", [["pk:boot", { wheelKey: "f4", camera: true }], ["pk:data", shopData]]);
    ok("shop page: no script error", !errs.length, errs.join(" | "));
    ok("shop page: says ready", (await sent()).some((x) => x[0] === "pk:ready"));
    ok("shop page: title + money shown", (await page.textContent("#title")).includes("ร้านชุดมาดาม") && (await page.textContent("#money")).includes("1,000"), await page.textContent("#money"));
    const tiles = await page.$$eval(".tile .nm", (x) => x.map((y) => y.textContent));
    ok("shop page: outfits drawn", tiles.includes("ชุดนักเรียนฤดูหนาว") && tiles.includes("หมวกพ่อมด"), JSON.stringify(tiles));
    await page.click('.tile[data-pick="Outfit_014_Common"]');
    await page.click("[data-try]");
    await page.click("[data-buy]");
    const s = (await sent()).map((x) => x[0]);
    ok("shop page: try + buy go to the client script", s.includes("pk:try") && s.includes("pk:buy"), JSON.stringify(s));
    ok("shop page: asks the camera to frame the body", s.includes("pk:camera"), JSON.stringify(s));
    await page.keyboard.press("Escape");
    ok("shop page: Esc closes", (await sent()).some((x) => x[0] === "pk:close"));
    if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
    await page.close();
  }
  // v1.2.2 ชุดเยอะ (90 ชิ้น) ในแท็บทั้งหมด: ช่องต้องสูงเท่าเดิม ไม่ถูกบีบให้พอดีหน้าต่าง (เลื่อนลงไปดูแทน)
  {
    const many = JSON.parse(JSON.stringify(shopData));
    const base = many.items[0];
    many.items = Array.from({ length: 90 }, (_, i) => ({ ...base, id: `Outfit_${String(i).padStart(3, "0")}_Common`, name: `ชุด ${i + 1}` }));
    const { page, errs } = await open("wardrobe.html", [["pk:boot", { wheelKey: "f4", camera: true }], ["pk:data", many]]);
    const hs = await page.$$eval(".tile", (x) => x.map((t) => t.getBoundingClientRect().height));
    const nm = await page.$eval(".tile .nm", (e) => e.getBoundingClientRect().height);
    ok("shop page: 90 outfits are not squashed (tile ≥ 180px, name visible)", hs.length === 90 && Math.min(...hs) >= 180 && nm > 10 && !errs.length, `min ${Math.min(...hs)} name ${nm}`);
    const sc = await page.$eval("#grid", (g) => g.scrollHeight > g.clientHeight);
    ok("shop page: long list scrolls instead", sc);
    await page.close();
  }
  // ---- ตู้เสื้อผ้า ----
  {
    W.clo.client["pkclo:open"](p, { id: "nope" });
    const wardData = W.clo.run("wardrobeView")(p, null);
    const { page, errs, sent } = await open("wardrobe.html", [["pk:boot", { wheelKey: "f4", camera: true }], ["pk:data", wardData]]);
    ok("wardrobe page: no script error", !errs.length, errs.join(" | "));
    await page.click('[data-tab="Head"]');
    ok("wardrobe page: owned hat listed", (await page.$$eval(".tile .nm", (x) => x.map((y) => y.textContent))).includes("หมวกพ่อมด"));
    await page.click('[data-tab="sets"]');
    await page.click('[data-save="plain"]');
    ok("wardrobe page: save set", (await sent()).some((x) => x[0] === "pk:setSave" && x[1].bag === false));
    await page.click('[data-save="bag"]');
    ok("wardrobe page: 🧺 opens the name bar", !(await page.$eval("#namebar", (e) => e.classList.contains("hide"))));
    await page.close();
  }
  // ---- วงล้อ ----
  {
    const { page, errs, sent } = await open("wheel.html", [["pk:boot", { wheelKey: "f4" }], ["pk:data", wheelData]]);
    ok("wheel page: no script error + ready", !errs.length && (await sent()).some((x) => x[0] === "pk:ready"), errs.join(" | "));
    await page.close();
  }
  // ---- ร้านตัดผม / ป้าย ----
  for (const f of ["barber.html", "prompt.html"]) {
    const { page, errs } = await open(f, []);
    ok(`${f}: no script error`, !errs.length, errs.join(" | "));
    await page.close();
  }
  // ทุก <script> ในทุกหน้า ต้อง parse ได้
  for (const f of fs.readdirSync(UI).filter((x) => x.endsWith(".html"))) {
    const html = fs.readFileSync(path.join(UI, f), "utf8");
    let bad = "";
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new Function(m[1]); } catch (e) { bad = e.message; } }
    ok(`${f}: scripts parse`, !bad, bad);
  }
  console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
