// เทส ADMIN › สถานะตัวละคร › 🔊 เสียงเจ็บตอนหิว / กระหาย (v1.17.0 · sixski-hud 3.1.0) · node sixski-admin/test/hurtsound.test.js [ภาพ.png]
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
  const old = { on: true, chat: true, everySec: 10, foodPct: 2, waterPct: 2, downMin: 5, expLoss: 50, deathDown: true, wakeHpPct: 30, reviveFood: 30, reviveWater: 30, hospital: null };
  const now = { ...old, banner: false, snd: true, sndSet: "auto", sndSec: 5, sndVol: 60, sndRed: false };
  const show = (st) => fire("ui:data", { kind: "hudCfg", data: { available: true, cfg: { mana: { max: 100, regen: 1, defaultCost: 10, costs: {}, block: true, unblockAt: 10 }, hud: { pos: "bl", scale: 100, labelPct: 100, showId: true }, starve: st, knownSpells: [], defLayout: null, regen: { mode: "game", perSec: 1, hitPauseSec: 10, minNeedsPct: 0 } } } });
  const sent = () => page.evaluate(() => window.sent), last = async () => (await sent()).pop();
  await page.evaluate(() => go("needscfg"));
  await show(old);
  ok("old sixski-hud: says needs 3.1.0", /ต้องใช้ sixski-hud v3\.1\.0/.test(await page.$eval("#content", (e) => e.textContent)) && !(await page.$("[data-hsset]")));
  await show(now);
  ok("7 sound sets, auto in use", (await page.$$eval(".hs", (n) => n.map((x) => +x.classList.contains("on")).join(""))) === "1000000");
  await page.click('[data-hsplay="heart"]');
  let s = await last(); ok("listen asks for the sound and changes nothing", s.action === "hdSound" && s.set === "heart", JSON.stringify(s));
  let n = (await sent()).length; await page.click('[data-hsset="auto"]');
  ok("clicking the set in use sends nothing", (await sent()).length === n);
  await page.click('[data-hsset="female"]'); s = await last();
  ok("choosing a set", s.action === "hdSet" && s.patch.starve.sndSet === "female" && /หญิงเจ็บ/.test(s.what), JSON.stringify(s));
  await page.$eval("#hs-sndSec", (e) => { e.value = 8; e.dispatchEvent(new Event("input", { bubbles: true })); });
  ok("seconds shown while dragging", (await page.$eval("#hs-sndSec + .v", (e) => e.textContent)) === "8 วินาที");
  await page.$eval("#hs-sndSec", (e) => e.dispatchEvent(new Event("change", { bubbles: true }))); s = await last();
  ok("seconds sent on release", s.patch.starve.sndSec === 8);
  await page.$eval("#hs-sndVol", (e) => { e.value = 80; e.dispatchEvent(new Event("change", { bubbles: true })); }); s = await last();
  ok("volume sent on release", s.patch.starve.sndVol === 80);
  for (const [k, v] of [["snd", false], ["sndRed", true], ["banner", true]]) { await page.click(`[data-hdsw="${k}"]`); s = await last(); ok(`switch ${k}`, s.patch.starve[k] === v && !/undefined/.test(s.what), JSON.stringify(s)); }
  if (process.argv[2]) { await page.$eval(".hss", (e) => e.scrollIntoView({ block: "center" })); await page.screenshot({ path: process.argv[2] }); }
  await show({ ...now, snd: false });
  ok("sound off: sliders locked", await page.$eval("#hs-sndSec", (e) => e.disabled));
  ok("no page errors", !errs.length, errs.join("|"));
  await b.close(); console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
