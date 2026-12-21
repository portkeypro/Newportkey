// เทสสวิตช์ ADMIN › สถานะตัวละคร › 💀 ตายทุกแบบแล้วล้มรอ (v1.11.6 · sixski-hud 2.9.0) · node sixski-admin/test/deathdown.test.js [ภาพ.png]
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
  const starve = (extra) => ({ on: true, chat: true, everySec: 10, foodPct: 2, waterPct: 2, downMin: 5, expLoss: 50, wakeHpPct: 30, reviveFood: 30, reviveWater: 30, hospital: null, ...extra });
  const cfg = (st) => ({ mana: { max: 100, regen: 1, defaultCost: 10, costs: {}, block: true, unblockAt: 10 }, hud: { pos: "bl", scale: 100, labelPct: 200, showId: true }, starve: st, knownSpells: [], defLayout: null, regen: { mode: "game", perSec: 1, hitPauseSec: 10, minNeedsPct: 0 } });
  await page.evaluate(() => go("needscfg"));
  const txt = () => page.$eval("#content", (e) => e.textContent);
  await fire("ui:data", { kind: "hudCfg", data: { available: true, cfg: cfg(starve({})) } });
  ok("old sixski-hud: needs 2.9.0 note", /ต้องใช้ sixski-hud v2\.9\.0/.test(await txt()));
  await fire("ui:data", { kind: "hudCfg", data: { available: true, cfg: cfg(starve({ deathDown: true })) } });
  ok("switch shown on", await page.$eval('[data-hdsw="deathDown"]', (e) => e.classList.contains("on")));
  await page.click('[data-hdsw="deathDown"]');
  const s = await page.evaluate(() => window.sent.filter((x) => x.action === "hdSet").pop());
  ok("toggle sends starve.deathDown false", s && s.patch.starve && s.patch.starve.deathDown === false, JSON.stringify(s));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  ok("no page errors", !errs.length, errs.join(" | "));
  await b.close();
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
