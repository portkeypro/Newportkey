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
  const pts = (on) => page.evaluate((x) => window.dispatchEvent(new CustomEvent("seat:pts", { detail: x })), { on, pts: [{ id: "a", x: .4, y: .5 }, { id: "b", x: .5, y: .5 }] });
  const text = () => page.$$eval(".pt b", (l) => l.map((e) => e.textContent).join("|"));
  await pts("b"); ok("aimed seat filled with the word, the other is an outline", (await text()) === "|นั่ง" && (await page.$$(".pt.on")).length === 1);
  ok("word has no background, page takes no mouse", await page.evaluate(() => getComputedStyle(document.querySelector(".pt.on b")).backgroundColor === "rgba(0, 0, 0, 0)" && getComputedStyle(document.body).pointerEvents === "none"));
  await pts("a"); ok("turn the view: the word moves", (await text()) === "นั่ง|");
  const f = await page.evaluate(async () => { await document.fonts.ready; return document.fonts.check('600 18px "Portkey"', "นั่ง"); }); ok("central font loaded", f);
  if (process.env.SHOT) { await page.evaluate(() => { document.body.style.background = "#3a2c22"; }); await page.screenshot({ path: process.env.SHOT }); }
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("seat:pts", { detail: { on: null, pts: [] } }))); ok("no seats = nothing left", (await page.$$(".pt")).length === 0);
  await set({ show: true, mode: "sit", pose: "นั่งตรง", idx: 7, total: 8, fade: 0 });
  await page.waitForTimeout(1300);
  ok("fade 0 = always shown", !(await faded()));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  await b.close();
  console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
