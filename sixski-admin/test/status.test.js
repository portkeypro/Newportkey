// v1.39.0 หน้าสถานะตัวละคร 5 แท็บ + ✨ ใช้ค่าที่แนะนำ · รัน: NODE_PATH=$(npm root -g) node sixski-admin/test/status.test.js [รูป.png]
const { chromium } = require("playwright"), path = require("path"), fs = require("fs");
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1300, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { if (p) window.sent.push(JSON.parse(p)); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (n, d) => page.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: x })), [n, d]);
  const last = (a = "hdSet") => page.evaluate((k) => window.sent.filter((x) => x.action === k).pop() || null, a), count = (a = "hdSet") => page.evaluate((k) => window.sent.filter((x) => x.action === k).length, a);
  const txt = () => page.$eval("#content", (e) => e.textContent), set = async (sel, v) => { await page.fill(sel, String(v)); await page.press(sel, "Enter"); };
  await fire("ui:boot", { pos: null, perms: { needsCfg: true, warp: true }, me: { name: "A", id: "1" }, state: {}, players: [] });
  await page.evaluate(() => go("needscfg"));
  ok("asks for all three sources", await page.evaluate(() => ["hdGet", "ndGet", "lvtGet"].every((a) => window.sent.some((x) => x.action === a))));
  const starve = { on: true, everySec: 10, foodPct: 2, waterPct: 2, downMin: 5, expLoss: 50, chat: false, deathDown: true, wakeHpPct: 30, reviveFood: 30, reviveWater: 30, hospital: null, banner: false, snd: true, sndSet: "auto", sndSec: 5, sndVol: 60, sndRed: false };
  const H = { mana: { max: 100, regen: 1, defaultCost: 1, costs: {}, block: true, unblockAt: 10 }, hud: { look: "cloth", sway: true, swayAmp: 140, swaySpeed: 90, showLabel: true, pos: "bl", scale: 100, labelPct: 100, hotFadeSec: 5, showId: true }, regen: { mode: "game", perSec: 1, hitPauseSec: 10, minNeedsPct: 0 }, starve, knownSpells: [], defLayout: null, lockLayout: false };
  const hud = (p = {}) => fire("ui:data", { kind: "hudCfg", data: { available: true, cfg: { ...H, ...p } } }), needs = (p = {}) => fire("ui:data", { kind: "needsCfg", data: { available: true, cfg: { decayPerMinute: { food: 3, water: 3.03, energy: 0 }, activity: { idle: 0.5, walk: 1, run: 2 }, warnAt: 30, critAt: 10, pauseWhileOffline: true, ...p } } });
  await fire("ui:data", { kind: "hudCfg", data: { available: false } }); ok("no sixski-hud: says so", /ไม่พบ sixski-hud/.test(await txt()));
  await hud({ starve: null }); ok("old sixski-hud: says which version", /v3\.18\.0/.test(await txt()));
  await hud(); await needs();
  ok("five tabs", (await page.$$("[data-sttab]")).length === 5);
  ok("game regen: custom fields hidden", !(await page.$('[data-st="rgRate"]')));
  await page.click('[data-stmode="custom"]'); ok("mode sends regen.mode", (await last()).patch.regen.mode === "custom", await last());
  await hud({ regen: { ...H.regen, mode: "custom" } }); ok("custom fields shown, full-only field kept", !!(await page.$('[data-st="rgRate"]')) && !!(await page.$('[data-st="rgNeeds"]')));
  await set('[data-st="rgRate"]', 2); ok("number sends one value", JSON.stringify((await last()).patch) === '{"regen":{"perSec":2}}', await last());
  const c0 = await count(); await set('[data-st="mRegen"]', "abc"); await set('[data-st="mBack"]', 0); ok("bad and out-of-range not sent", (await count()) === c0 && (await page.$eval('[data-st="mBack"]', (e) => e.classList.contains("bad"))));
  await page.click('[data-stsw="mBlock"]'); ok("switch sends off", (await last()).patch.mana.block === false);
  // ตารางตามเลเวล
  const rows = []; for (let l = 1; l <= 10; l++) rows.push({ lv: l, hp: 100 + 50 * l, mp: null, hpSet: l === 1 || l === 5, mpSet: false });
  const tb = { available: true, maxLv: 10, max: 1000, set: { hp: { 1: 150, 5: 350 }, mp: {} }, rows };
  await fire("ui:data", { kind: "lvTable", data: { available: false, reason: "old" } }); ok("old dungeon: note and no table", /v1\.7\.0/.test(await txt()) && (await page.$eval('[data-lvt="open"]', (e) => e.disabled)));
  await fire("ui:data", { kind: "lvTable", data: tb }); ok("summary, table closed", /เลือด ตั้งไว้ 2 เลเวล · มานา ยังไม่ตั้ง/.test(await txt()) && !(await page.$("[data-lvcell]")));
  await page.click('[data-lvt="open"]'); ok("20 cells, set / interpolated / flat mana", (await page.$$("[data-lvcell]")).length === 20 && (await page.$eval('[data-lvcell="hp:5"]', (e) => e.value)) === "350" && (await page.$eval('[data-lvcell="hp:3"]', (e) => e.value + e.placeholder)) === "250" && (await page.$eval('[data-lvcell="mp:2"]', (e) => e.placeholder)) === "100");
  await set('[data-lvcell="mp:2"]', 250); ok("cell sends value", JSON.stringify((await last("lvtSet")).patch) === '{"set":{"kind":"mp","lv":2,"value":250}}');
  const c1 = await count("lvtSet"); await set('[data-lvcell="hp:4"]', 1001); ok("1001 refused", (await count("lvtSet")) === c1);
  await set('[data-lvcell="hp:5"]', ""); ok("blank = interpolate", (await last("lvtSet")).patch.set.value === null);
  await page.click('[data-lvt="fill"]'); await page.selectOption("#lf-kind", "mp"); await page.fill("#lf-start", "5000"); await page.click("#sheet-box [data-ok]"); ok("fill 5000 refused", (await count("lvtSet")) === c1 + 1);
  await page.fill("#lf-start", "100"); await page.fill("#lf-step", "25"); await page.click("#sheet-box [data-ok]"); ok("fill sends", JSON.stringify((await last("lvtSet")).patch) === '{"fill":{"kind":"mp","start":100,"step":25}}');
  await page.click('[data-lvt="clear"]'); await page.click('#sheet-box [data-pick="all"]'); ok("clear all", (await last("lvtSet")).patch.clear === "all");
  await fire("ui:data", { kind: "lvTable", data: tb }); ok("table stays open on refresh", !!(await page.$("[data-lvcell]"))); await page.click('[data-lvt="back"]'); ok("back", !(await page.$("[data-lvcell]")));
  // ✨ ค่าที่แนะนำ
  await page.click("[data-strec]"); let s = await page.$eval("#sheet-box", (e) => e.textContent);
  ok("blood and mana: two differ, three match", /ฟื้นเลือด.*ตั้งเอง.*ตามเกม/.test(s) && /1 มานา.*5 มานา/.test(s) && /อีก 3 ค่า/.test(s) && /ใส่ 2 ค่า/.test(s), s);
  await page.uncheck('[data-rec-k="mode"]'); ok("count follows ticks", (await page.$eval("#sheet-box [data-ok]", (e) => e.textContent)) === "ใส่ 1 ค่า");
  const c2 = await count(); await page.click("#sheet-box [data-ok]"); ok("only ticked values sent, once", JSON.stringify((await last()).patch) === '{"mana":{"defaultCost":5}}' && (await count()) === c2 + 1, await last());
  await page.click('[data-sttab="need"]'); ok("minutes shown", (await page.inputValue('[data-st="water"]')) === "33");
  await set('[data-st="food"]', 50); ok("minutes become decay", (await last("ndSet")).patch.decayPerMinute.food === 2);
  await set('[data-st="food"]', 0); ok("0 = never", (await last("ndSet")).patch.decayPerMinute.food === 0);
  await hud({ starve: { ...starve, everySec: 20 } }); await page.click("[data-strec]"); await page.click("#sheet-box [data-ok]");
  ok("hunger: both systems get their part", JSON.stringify((await last("ndSet")).patch) === '{"decayPerMinute":{"food":2},"activity":{"run":1.25}}' && JSON.stringify((await last()).patch) === '{"starve":{"everySec":10}}', [await last("ndSet"), await last()]);
  await hud(); await needs({ decayPerMinute: { food: 2, water: 3, energy: 0 }, activity: { idle: 0.5, walk: 1, run: 1.25 } }); await page.click("[data-strec]"); ok("all match: says complete, no confirm", /ครบแล้ว 10 ค่า/.test(await page.$eval("#sheet-box", (e) => e.textContent)) && !(await page.$("#sheet-box [data-ok]"))); await page.click("#sheet-box [data-cancel]");
  // หมดสติ
  await page.click('[data-sttab="down"]'); ok("no recommend button here, point unset", !(await page.$("[data-strec]")) && /ยังไม่ได้ตั้งจุด/.test(await txt()) && !(await page.$("[data-stgo]")));
  await page.click("[data-sthere]"); await page.click("#sheet-box [data-ok]"); ok("use my spot", (await last()).patch.starve.hospitalFrom === "me");
  await hud({ starve: { ...starve, hospital: { x: 1, y: 2, z: 3, yaw: 0 } } }); await page.click("[data-stgo]"); ok("go and look", (await last("warp")).z === 3);
  await page.click('[data-stsw="dDown"]'); ok("down switch", (await last()).patch.starve.deathDown === false);
  // เสียง
  await page.click('[data-sttab="warn"]'); ok("four sounds", (await page.$$("[data-stsnd]")).length === 4); await page.click('[data-stsnd="heart"]'); ok("sound sent", (await last()).patch.starve.sndSet === "heart");
  await page.click("[data-stplay]"); ok("listen", (await last("hdSound")).set === "auto"); await hud({ starve: { ...starve, sndSet: "male-long" } }); ok("older choice still shown as in use", (await page.$eval('[data-stsnd="male-long"]', (e) => e.className)) === "on");
  // หน้าจอ HUD
  await page.click('[data-sttab="hud"]'); const c3 = await count(); await page.click('[data-stlook="cloth"]'); ok("same look sends nothing", (await count()) === c3); await page.click('[data-stlook="flame"]'); ok("look", (await last()).patch.hud.look === "flame");
  await page.click('[data-stsw="lock"]'); ok("lock", (await last()).patch.lockLayout === true); ok("reset disabled when unset", await page.$eval('[data-stlay="reset"]', (e) => e.disabled));
  await page.click('[data-stlay="edit"]'); await page.click("#sheet-box [data-ok]"); ok("arrange", (await count("hdLayout")) === 1);
  await hud({ defLayout: { v: 4, looks: {} } }); await page.click('[data-stlay="reset"]'); await page.click("#sheet-box [data-ok]"); ok("reset", (await last()).patch.defLayout === null);
  ok("removed settings are gone", !/พลังงาน|ความแรง|UI เกมถูกซ่อน/.test(await page.evaluate(() => { let t = ""; for (const x of document.querySelectorAll("[data-sttab]")) t += x.textContent; return t + document.querySelector("#content").textContent; })));
  for (const t of ["bar", "need", "down", "warn", "hud"]) { await page.click(`[data-sttab="${t}"]`); ok(`${t}: fits without scrolling, no overflow`, await page.$eval("#content", (c) => c.scrollHeight <= c.clientHeight + 1 && c.scrollWidth <= c.clientWidth + 1)); }
  const srv = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8"); ok("server passes the admin and has the layout action", srv.includes("h.setConfig(d.patch || {}, player)") && /hdLayout: \[false/.test(srv));
  ok("no page errors", !errs.length, errs);
  await b.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
