// v1.27.0 ADMIN › อาหาร / น้ำ › ลดเร็วช้าตามกิจกรรม (rp-needs 1.9.0) · node sixski-admin/test/activity.test.js [ภาพ.png]
const { chromium } = require("playwright");
const path = require("path");
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (name, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [name, d]);
  await fire("ui:boot", { pos: null, perms: { needsCfg: true }, me: { name: "A", id: "1" }, state: {}, players: [] });
  const cfg = (x) => ({ decayPerMinute: { food: 2, water: 3, energy: 0 }, warnAt: 30, critAt: 10, faint: { resetTo: 30, infirmary: null }, pauseWhileOffline: true, freeConsume: true, items: [], ...x });
  await page.evaluate(() => go("needscfg"));
  await fire("ui:data", { kind: "needsCfg", data: { available: true, cfg: cfg({}) } });
  ok("old rp-needs: section hidden", !(await page.$('[data-nd^="act:"]')));
  await fire("ui:data", { kind: "needsCfg", data: { available: true, cfg: cfg({ activity: { idle: 0.5, walk: 1, run: 1.25 } }) } });
  const t = await page.$$eval('[data-nd^="act:"]', (l) => l.map((x) => x.textContent));
  ok("three rows with the values", t.length === 3 && /0\.5 เท่า/.test(t[0]) && /1 เท่า/.test(t[1]) && /1\.25 เท่า/.test(t[2]), JSON.stringify(t));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await page.click('[data-nd="act:run"]'); await page.click('.op[data-pick="1.5"]');
  const s = await page.evaluate(() => window.sent.filter((x) => x.action === "ndSet").pop());
  ok("pick sends only that value", s && JSON.stringify(s.patch) === JSON.stringify({ activity: { run: 1.5 } }), JSON.stringify(s));
  ok("no page errors", !errs.length, errs.join(" | "));
  await b.close();
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
