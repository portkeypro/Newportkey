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
  await set({ show: true, mode: "near", group: "ม้านั่ง" });
  await page.waitForTimeout(1300);
  ok("near (E นั่ง) never fades", !(await faded()));
  await set({ show: true, mode: "sit", pose: "นั่งตรง", idx: 7, total: 8, fade: 0 });
  await page.waitForTimeout(1300);
  ok("fade 0 = always shown", !(await faded()));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  await b.close();
  console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
