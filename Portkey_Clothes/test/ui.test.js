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
    // v1.4.0 คลิกรูป = ลองใส่ทันที · ไม่มีปุ่มลองใส่แล้ว เหลือปุ่มซื้อ
    const tr = (await sent()).filter((x) => x[0] === "pk:try");
    ok("shop page v1.4.0: clicking a picture tries it on at once", tr.length === 1 && tr[0][1].id === "Outfit_014_Common", JSON.stringify(tr));
    ok("shop page v1.4.0: no try button, only buy", !(await page.$("[data-try]")) && (await page.$$("#foot button")).length === 1 && !!(await page.$("[data-buy]")));
    await page.click("[data-buy]");
    const s = (await sent()).map((x) => x[0]);
    ok("shop page: try + buy go to the client script", s.includes("pk:try") && s.includes("pk:buy"), JSON.stringify(s));
    await page.evaluate((d) => window.dispatchEvent(new CustomEvent("pk:data", { detail: JSON.stringify({ ...d, trying: "Outfit_014_Common" }) })), shopData);
    await page.click('.tile[data-pick="Outfit_014_Common"]');
    const tr2 = (await sent()).filter((x) => x[0] === "pk:try");
    ok("shop page v1.4.0: clicking the same picture again = stop trying (deselects)", tr2.length === 2 && !(await page.$(".tile.sel")), JSON.stringify(tr2));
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
    // v1.4.0 คลิกรูป = ใส่ / ถอด ทันที · ไม่มีปุ่มใส่ชุดนี้
    const hat = wardData.items.find((x) => x.name === "หมวกพ่อมด");
    await page.click(`.tile[data-pick="${hat.id}"]`);
    const wo = (await sent()).filter((x) => x[0] === "pk:wear" || x[0] === "pk:off").pop();
    ok("wardrobe page v1.4.0: click = wear / take off at once", hat.worn ? (wo && wo[0] === "pk:off" && wo[1].slot === "Head") : (wo && wo[0] === "pk:wear" && wo[1].id === hat.id), JSON.stringify(wo));
    ok("wardrobe page v1.4.0: no wear / take-off buttons", !(await page.$("[data-wear]")) && !(await page.$("[data-off]")));
    const other = { ...wardData, items: wardData.items.map((x) => (x.id === hat.id ? { ...x, worn: !hat.worn } : x)) };
    await page.evaluate((d) => window.dispatchEvent(new CustomEvent("pk:data", { detail: JSON.stringify(d) })), other);
    await page.click(`.tile[data-pick="${hat.id}"]`);
    const wo2 = (await sent()).filter((x) => x[0] === "pk:wear" || x[0] === "pk:off").pop();
    ok("wardrobe page v1.4.0: other state = the other action", wo2 && wo2[0] !== wo[0], JSON.stringify(wo2));
    await page.click('[data-tab="sets"]');
    await page.click('[data-save="plain"]');
    ok("wardrobe page: save set", (await sent()).some((x) => x[0] === "pk:setSave" && x[1].bag === false));
    await page.click('[data-save="bag"]');
    ok("wardrobe page: 🧺 opens the name bar", !(await page.$eval("#namebar", (e) => e.classList.contains("hide"))));
    await page.close();
  }
  // ---- วงล้อ (v1.8.0 8 ช่องตายตัว โทนน้ำตาล ไอคอนทอง) ----
  {
    const { page, errs, sent } = await open("wheel.html", [["pk:boot", { wheelKey: "f4" }], ["pk:data", wheelData]]);
    ok("wheel page: no script error + ready", !errs.length && (await sent()).some((x) => x[0] === "pk:ready"), errs.join(" | "));
    const hrefs = await page.$$eval("image.ic", (e) => e.map((x) => x.getAttribute("href")));
    ok("wheel page v1.8.0: 8 slices, default gold icons", (await page.$$(".seg")).length === 8 && hrefs.join() === ["outfit", "cape", "hat", "scarf", "hand", "glasses", "ears", "wings"].map((n) => `img/wheel/${n}.png`).join(), JSON.stringify(hrefs));
    const icOk = await page.$$eval("image.ic", (e) => Promise.all(e.map((x) => new Promise((res) => { const im = new Image(); im.onload = () => res(im.naturalWidth > 0); im.onerror = () => res(false); im.src = x.href.baseVal; }))));
    ok("wheel page v1.8.0: icon files load", icOk.every(Boolean), JSON.stringify(icOk));
    const txt = await page.textContent("#svg");
    ok("wheel page v1.8.0: small labels + centre title", txt.includes("ถอดผ้าคลุม") && txt.includes("ถอดปีก / อุปกรณ์หลัง") && txt.includes("ถอดเครื่องแต่งกาย") && txt.includes("UNEQUIP GEAR"), txt.slice(0, 200));
    ok("wheel page: empty slots faded", (await page.$$(".sg.off")).length === wheelData.slots.filter((x) => !x.item).length);
    if (process.argv[5]) await page.screenshot({ path: process.argv[5] });
    await page.close();
  }
  // วงล้อ: ชี้ช่องที่ใส่อยู่ = เรืองแสง + ชื่อชิ้นตรงกลาง · คลิก = segOff · รูปที่ตั้งเปิดไม่ได้ = ไอคอนเริ่มต้น
  {
    const worn = { id: "Back", th: "ถอดผ้าคลุม", name: "ผ้าคลุม", img: "http://ui.test/missing.png", def: "img/wheel/cape.png", item: { id: "Back_003_Common", name: "ผ้าคลุมขนสัตว์" } };
    const wd = { ...wheelData, slots: wheelData.slots.map((x) => (x.id === "Back" ? worn : x)) };
    const { page, errs, sent } = await open("wheel.html", [["pk:boot", { wheelKey: "f4" }], ["pk:data", wd]]);
    await page.waitForTimeout(300);
    const box = await page.$('.seg[data-i="1"]').then((e) => e.boundingBox());
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    ok("wheel hover: glow + item name in the centre", !!(await page.$(".sg.on .glow")) && (await page.textContent("#mn")) === "ผ้าคลุมขนสัตว์" && (await page.textContent("#mt")) === "ผ้าคลุม", await page.textContent("#svg"));
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    ok("wheel click worn slice = pk:segOff Back", (await sent()).some((x) => x[0] === "pk:segOff" && x[1].slot === "Back"));
    await page.mouse.move(5, 5); await page.waitForTimeout(300);
    const h = await page.$$eval("image.ic", (e) => e[1].getAttribute("href"));
    ok("wheel: broken custom picture falls back to the default icon", h === "img/wheel/cape.png" && !errs.length, h + errs.join("|"));
    await page.close();
  }
  // ---- v1.3.0 ร้านตัดผมแบบหน้าสร้างตัวละคร ----
  {
    const S = (key, th, count, index, x) => Object.assign({ key, th, count, index }, x || {});
    const bdata = { mode: "barber", title: "ร้านตัดผม", tabs: [
      { id: "hair", th: "ผม", icon: "💇", sections: [S("hairStyle", "ทรงผม", 95, 6), S("hairColour", "สีผม", 51, 4)] },
      { id: "makeup", th: "แต่งหน้า", icon: "💄", sections: [S("skin", "สีผิว", 47, 30, { to: 23 }), S("skin", "สีผิวมอด", 47, 30, { from: 24 }), S("marking1", "สีแก้ม", 10, 2), S("marking2", "รอย / ลวดลายบนหน้า", 10, 4)] } ] };
    const { page, errs, sent } = await open("barber.html", [["pk:data", bdata]]);
    ok("barber: no script error", !errs.length, errs.join(" | "));
    ok("barber v1.10.0: free = plain save button", (await page.$eval("#save", (x) => x.textContent)) === "บันทึก");
    { const { page: q } = await open("barber.html", [["pk:data", { ...bdata, price: 1200, money: 5, currency: "ซิกเกิ้ล" }]]); ok("barber v1.10.0: price on the save button", (await q.$eval("#save", (x) => x.textContent)) === "บันทึก · 1,200 ซิกเกิ้ล"); await q.close(); }
    ok("barber: no icons in title / tabs", !/✂|💇|💄/.test(await page.$eval(".panel", (e) => e.innerText)));
    ok("barber: hair style = picture cards", (await page.$$('.card[data-key="hairStyle"] img')).length === 50 && (await page.$$('.card[data-key="hairStyle"]')).length === 95);
    ok("barber: hair colour = picture circles", (await page.$$('.sw[data-key="hairColour"] img')).length === 32);
    await page.click('.card[data-key="hairStyle"][data-i="2"]');
    ok("barber: click card sends pk:opt", (await sent()).some((x) => x[0] === "pk:opt" && x[1].key === "hairStyle" && x[1].index === 2));
    await page.click('[data-tab="makeup"]');
    const heads = await page.$$eval(".sec .th span:first-child", (e) => e.map((x) => x.textContent));
    ok("barber makeup: skin, mod skin, cheek, marks", JSON.stringify(heads) === JSON.stringify(["สีผิว", "สีผิวมอด", "สีแก้ม", "รอย / ลวดลายบนหน้า"]), JSON.stringify(heads));
    ok("barber makeup: mod skin shows 25–47 and picks 31", (await page.$$('.sw[data-key="skin"]')).length === 47 && (await page.$('.sw.on[data-key="skin"][data-i="30"]')) !== null);
    ok("barber makeup: cheek = dots", (await page.$$('.dot[data-key="marking1"]')).length === 10);
    const imgs = await page.$$eval('.card[data-key="marking2"] img', (e) => e.map((x) => x.getAttribute("src").match(/(\d+)\.png/)[1]));
    ok("barber makeup: mark card pictures in game order", JSON.stringify(imgs) === JSON.stringify(["01", "02", "03", "04", "09", "05", "06", "07", "08", "10"]), JSON.stringify(imgs));
    await page.click('.dot[data-key="marking1"][data-i="5"]');
    ok("barber makeup: click dot sends pk:opt", (await sent()).some((x) => x[0] === "pk:opt" && x[1].key === "marking1" && x[1].index === 5));
    await page.close();
  }
  // ---- ร้านตัดผม / ป้าย ----
  for (const f of ["barber.html", "prompt.html"]) {
    const { page, errs } = await open(f, []);
    ok(`${f}: no script error`, !errs.length, errs.join(" | "));
    await page.close();
  }
  // ทุก <script> ในทุกหน้า ต้อง parse ได้
  // v1.5.0 ของตกแต่งจากม็อด: แท็บรวม ✨ ในร้านและตู้ · วงล้อมีช่องเพิ่มเฉพาะที่ใส่
  {
    const ids = ["Head_CatWhite_Common", "WhiteMWings_Common", "VictorianMaskM1_Common"];
    const W2 = world({ shops: [SHOP], clothesData: { "lines.json": { s1: [...LINES.s1, ...ids.map((id) => ({ id, name: "", price: 10, houses: [] }))] }, "players.json": { "c:77": { name: "x", owned: ids, trial: null, charms: { Ears: ids[0], Wings: ids[1] } } }, "points.json": { list: [{ id: "p1", kind: "wardrobe", name: "ตู้", x: 50, y: 0, z: 0, areaId: "Overland" }] } } });
    const q = W2.mkP(5, { cid: 77, at: { x: 50, y: 0, z: 95 } });
    W2.shop.client["pkshop:open"](q, { id: "s1" });
    const s1 = await open("wardrobe.html", [["pk:data", last(q, "pkclo:ui")]]);
    await s1.page.click('[data-tab="charm"]');
    ok("shop page v1.5.0: accessories tab lists the three pieces", (await s1.page.$$(".tile")).length === 3 && !s1.errs.length, s1.errs.join());
    await s1.page.click('[data-tab="Head"]');
    ok("shop page v1.5.0: cat ears are not mixed with the hats", (await s1.page.$$(".tile")).length === 1);
    if (process.argv[3]) { await s1.page.click('[data-tab="charm"]'); await s1.page.screenshot({ path: process.argv[3] }); }
    await s1.page.close();
    W2.clo.client["pkclo:closed"](q, {}); W2.clo.client["pkclo:open"](q, { id: "p1" });
    const s2 = await open("wardrobe.html", [["pk:data", last(q, "pkclo:ui")]]);
    await s2.page.click('[data-tab="charm"]');
    await s2.page.click('.tile[data-pick="Head_CatWhite_Common"]'); await s2.page.click('.tile[data-pick="VictorianMaskM1_Common"]');
    const m = (await s2.sent()).filter((x) => /pk:(off|wear)/.test(x[0]));
    ok("wardrobe page v1.5.0: click worn = off (its own slot), click other = wear", JSON.stringify(m) === JSON.stringify([["pk:off", { slot: "Ears" }], ["pk:wear", { id: "VictorianMaskM1_Common" }]]), JSON.stringify(m));
    await s2.page.close();
    W2.clo.client["pkclo:wheelOpen"](q, {});
    const s3 = await open("wheel.html", [["pk:data", last(q, "pkclo:wheel")]]);
    ok("wheel page v1.8.0: worn accessories live in the ears / face / wings slices", (await s3.page.$$(".seg")).length === 8 && (await s3.page.$$(".sg:not(.off)")).length >= 2 && (await s3.page.textContent("#svg")).includes("ถอดปีก") && !s3.errs.length);
    if (process.argv[4]) await s3.page.screenshot({ path: process.argv[4] });
    await s3.page.close();
  }
  // v1.9.1 แป้นไทย: ฟ = ปุ่ม A · ก = ปุ่ม D
  for (const [f, ev] of [["wardrobe.html", [["pk:boot", { wheelKey: "f4", camera: true }], ["pk:data", shopData]]], ["barber.html", []]]) {
    const { page, sent } = await open(f, ev);
    const key = (t, k, c) => page.evaluate(([t, k, c]) => document.body.dispatchEvent(new KeyboardEvent(t, { key: k, code: c, bubbles: true })), [t, k, c]);
    for (const [k, c] of [["ฟ", "KeyA"], ["ก", "KeyD"]]) { await key("keydown", k, c); await key("keyup", k, c); }
    const dirs = (await sent()).filter((x) => x[0] === "pk:spin").map((x) => x[1].dir);
    ok(`${f}: Thai keyboard A / D turn and stop`, JSON.stringify(dirs) === "[-1,0,1,0]", JSON.stringify(dirs));
    await page.close();
  }
  for (const f of fs.readdirSync(UI).filter((x) => x.endsWith(".html"))) {
    const html = fs.readFileSync(path.join(UI, f), "utf8");
    let bad = "";
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new Function(m[1]); } catch (e) { bad = e.message; } }
    ok(`${f}: scripts parse`, !bad, bad);
  }
  console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
