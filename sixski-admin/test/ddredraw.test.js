// เทส v1.11.12: ดรอปดาวน์ไม่ปิดเองตอนหน้าวาดใหม่ระหว่างพิมพ์ค้นหา · node sixski-admin/test/ddredraw.test.js
const path = require("path");
(async () => {
  const { chromium } = require("playwright");
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 800 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.callEvent = () => {}; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  await page.evaluate((d) => window.dispatchEvent(new CustomEvent("ui:boot", { detail: d })), { perms: {}, me: { name: "A", id: "1" }, state: {}, players: [], exts: [{ id: "tx", name: "t" }], menu: { items: [{ kind: "page", page: "tx", name: "t" }], shortcuts: {} } });
  await page.evaluate(() => {
    const opts = (n) => Array.from({ length: n }, (_, i) => `<option value="o${i}">item ${i}</option>`).join("");
    window.rows = 2;
    SX.registerPage("tx", { render: () => `<div style="height:2000px">` + Array.from({ length: window.rows }, (_, r) => `<input data-x="price" value="10"><select data-shop-row="${r}" data-f="item">${opts(30)}</select>`).join("") + `<div style="height:1200px"></div><select id="solo">${opts(12)}</select></div>` });
    go("tx");
  });
  await page.waitForTimeout(50);
  const st = () => page.evaluate(() => ({ open: SXdd.isOpen(), q: (document.querySelector(".dd-search") || {}).value, focus: document.activeElement.className }));

  // แถว 2 (ไม่มี id) เปิดแล้วพิมพ์ค้นหา แล้วหน้าวาดใหม่
  await page.click('select[data-shop-row="1"]'); await page.waitForTimeout(30);
  await page.keyboard.type("item 2");
  await page.evaluate(() => SX.renderAll()); await page.waitForTimeout(400);
  let s = await st();
  ok("redraw while searching: list stays open, search text kept", s.open && s.q === "item 2" && s.focus === "dd-search", JSON.stringify(s));
  await page.keyboard.type("5"); await page.waitForTimeout(30);
  await page.keyboard.press("Enter"); await page.waitForTimeout(30);
  let v = await page.evaluate(() => [...document.querySelectorAll("select[data-shop-row]")].map((x) => x.value));
  ok("picking after redraw sets the right row (row 2), not row 1", v[0] === "o0" && v[1] === "o25", JSON.stringify(v));

  // id select + scroll restore by redraw
  await page.evaluate(() => { document.getElementById("solo").scrollIntoView({ block: "center" }); });
  await page.waitForTimeout(100);
  const top0 = await page.evaluate(() => document.getElementById("content").scrollTop);
  await page.click("#solo"); await page.waitForTimeout(30);
  await page.keyboard.type("1");
  await page.evaluate(() => SX.renderAll()); await page.waitForTimeout(400);
  s = await st();
  ok("select with id: stays open after redraw (scroll restore not counted)", s.open && s.q === "1" && top0 > 0, JSON.stringify(s) + " top " + top0);

  // real scroll by user still closes
  await page.waitForTimeout(300);
  await page.evaluate(() => { const c = document.getElementById("content"); c.scrollTop = c.scrollTop + 200; });
  await page.waitForTimeout(100);
  ok("user scroll still closes the list", !(await page.evaluate(() => SXdd.isOpen())));

  // the select is gone after redraw → close
  await page.click('select[data-shop-row="1"]'); await page.waitForTimeout(30);
  await page.evaluate(() => { window.rows = 1; SX.renderAll(); }); await page.waitForTimeout(400);
  ok("row removed by redraw: list closes", !(await page.evaluate(() => SXdd.isOpen())));

  ok("no page errors", !errs.length, errs.join(" | "));
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
