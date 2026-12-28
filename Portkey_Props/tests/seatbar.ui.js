// เทสหน้าแถบท่านั่ง (ui/seat.html) ในเบราว์เซอร์: node Portkey_Props/tests/seatbar.ui.js
const { chromium } = require("playwright");
const path = require("path");
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
  const b = await chromium.launch(); const page = await b.newPage();
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.goto("file://" + path.join(__dirname, "..", "ui", "seat.html"));
  const set = (d) => page.evaluate((x) => window.dispatchEvent(new CustomEvent("seat:set", { detail: JSON.stringify(x) })), d);
  const faded = () => page.$eval("#tag", (t) => t.classList.contains("faded"));
  await set({ show: true, mode: "sit", pose: "โน้มตัวอ่าน", idx: 6, total: 8, fade: 1 });
  ok("sit: shown at first", !(await faded()) && /เปลี่ยนท่า/.test(await page.$eval("#tag", (t) => t.textContent)));
  await page.waitForTimeout(1300);
  ok("sit: faded after 1 s", await faded());
  await set({ show: true, mode: "sit", pose: "นั่งตรง", idx: 7, total: 8, fade: 1 });
  ok("change pose: shown again", !(await faded()));
  await page.waitForTimeout(1300);
  ok("then fades again", await faded());
  await set({ show: true, mode: "near" });
  ok("near: no bottom tag", !(await page.$eval("#tag", (t) => t.classList.contains("show"))));
  // v1.9.0 เพชร + คำว่า "นั่ง"
  await page.evaluate(() => { window.__c = []; window.callEvent = (n) => window.__c.push(n); });
  const calls = () => page.evaluate(() => window.__c.splice(0));
  const pts = (mode, on = "b") => page.evaluate((x) => window.dispatchEvent(new CustomEvent("seat:pts", { detail: x })), { mode, on, pts: [{ id: "a", x: .4, y: .5 }, { id: "b", x: .5, y: .5 }] });
  const text = () => page.$$eval(".pt b", (l) => l.map((e) => e.textContent).join("|"));
  const { width: W, height: H } = page.viewportSize();
  await pts("idle"); ok("idle: hint at aimed seat only, outline only", (await text()) === "|คลิกขวาค้าง" && (await page.$$(".pt.on")).length === 0);
  await page.mouse.click(W / 2, H / 2); ok("idle: page takes no clicks", (await calls()).length === 0);
  await pts("hold"); ok("hold: aimed one filled, no text", (await text()) === "|" && (await page.$$(".pt.on")).length === 1);
  await pts("menu"); ok("menu: only the word", (await text()) === "|นั่ง" && (await page.$eval(".pt.menu b", (e) => getComputedStyle(e).backgroundColor)) === "rgba(0, 0, 0, 0)");
  await page.evaluate(() => window.dispatchEvent(new MouseEvent("mouseup", { button: 2 }))); ok("release that opened the menu is ignored", (await calls()).length === 0);
  await page.mouse.click(W / 2 + 32, H / 2); ok("click the word = sit", (await calls()).join() === "seat:pick");
  await page.mouse.click(W / 2, H / 2); ok("click the diamond = sit", (await calls()).join() === "seat:pick");
  await page.mouse.click(40, 40); ok("click empty = close", (await calls()).join() === "seat:close");
  await page.mouse.click(W / 2, H / 2, { button: "right" }); ok("right click = close", (await calls()).join() === "seat:close");
  await page.keyboard.press("Escape"); ok("Esc = close", (await calls()).join() === "seat:close");
  const f = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('600 18px "Pridi"', "นั่ง"); }); ok("Pridi loaded", f);
  if (process.env.SHOT) { await page.evaluate(() => { document.body.style.background = "#3a2c22"; }); await page.screenshot({ path: process.env.SHOT }); }
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("seat:pts", { detail: { mode: "idle", on: null, pts: [] } }))); ok("no seats = nothing left", (await page.$$(".pt")).length === 0);
  await set({ show: true, mode: "sit", pose: "นั่งตรง", idx: 7, total: 8, fade: 0 });
  await page.waitForTimeout(1300);
  ok("fade 0 = always shown", !(await faded()));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  await b.close();
  console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
