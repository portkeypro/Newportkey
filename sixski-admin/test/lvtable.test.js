// เทสหน้า ADMIN › สถานะตัวละคร › 📈 ตารางเลือด / มานาตามเลเวล (v1.11.5 · sixski-dungeon 1.7.0) · node sixski-admin/test/lvtable.test.js [ภาพ.png]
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
  await page.evaluate(() => go("needscfg"));
  const txt = () => page.$eval("#content", (e) => e.textContent);
  const last = () => page.evaluate(() => window.sent.filter((x) => x.action === "lvtSet").pop());
  const count = () => page.evaluate(() => window.sent.filter((x) => x.action === "lvtSet").length);
  ok("page asks for the table", await page.evaluate(() => window.sent.some((x) => x.action === "lvtGet")));
  await fire("ui:data", { kind: "lvTable", data: { available: false, reason: "old" } });
  ok("old dungeon: needs 1.7.0 note", /ต้องใช้ sixski-dungeon v1\.7\.0/.test(await txt()));
  // ตารางจริง: hp ตั้ง Lv1=100 Lv5=300 · mp ว่าง
  const rows = []; for (let l = 1; l <= 10; l++) { const hp = l >= 5 ? 300 : Math.round(100 + 50 * (l - 1)); rows.push({ lv: l, hp, mp: null, hpSet: l === 1 || l === 5, mpSet: false }); }
  const view = { available: true, maxLv: 10, max: 1000, set: { hp: { 1: 100, 5: 300 }, mp: {} }, rows, hpPerLevel: 5, hpOn: true };
  await fire("ui:data", { kind: "lvTable", data: view });
  ok("summary shows counts", /เลือด ตั้งไว้ 2 เลเวล/.test(await txt()) && /มานา ยังไม่ตั้ง/.test(await txt()), await txt());
  ok("table hidden by default", !(await page.$("[data-lvcell]")));
  await page.click('[data-lvt="toggle"]');
  ok("10 rows x 2 cells", (await page.$$("[data-lvcell]")).length === 20);
  ok("set cell shows value + bold class", await page.$eval('[data-lvcell="hp:5"]', (e) => e.value === "300" && e.classList.contains("set")));
  ok("interpolated cell empty with faint placeholder", await page.$eval('[data-lvcell="hp:3"]', (e) => e.value === "" && e.placeholder === "200" && !e.classList.contains("set")));
  ok("empty mp placeholder —", await page.$eval('[data-lvcell="mp:2"]', (e) => e.placeholder === "—"));
  // พิมพ์ค่า + Enter
  await page.fill('[data-lvcell="mp:2"]', "250"); await page.press('[data-lvcell="mp:2"]', "Enter");
  let s = await last(); ok("Enter sends set mp Lv2 250", s && JSON.stringify(s.patch) === JSON.stringify({ set: { kind: "mp", lv: 2, value: 250 } }), JSON.stringify(s));
  // เกิน 1000 = แดง ไม่ส่ง
  const before = await count();
  await page.fill('[data-lvcell="hp:4"]', "1001"); await page.press('[data-lvcell="hp:4"]', "Enter");
  ok("1001 rejected (red, not sent)", (await count()) === before && await page.$eval('[data-lvcell="hp:4"]', (e) => e.classList.contains("bad")));
  await page.fill('[data-lvcell="hp:4"]', "0"); await page.press('[data-lvcell="hp:4"]', "Enter");
  ok("0 rejected", (await count()) === before);
  await page.fill('[data-lvcell="hp:4"]', "1000"); await page.press('[data-lvcell="hp:4"]', "Enter");
  s = await last(); ok("1000 accepted", s.patch.set.value === 1000 && s.patch.set.lv === 4, JSON.stringify(s));
  // ลบให้ว่าง = null
  await page.fill('[data-lvcell="hp:5"]', ""); await page.press('[data-lvcell="hp:5"]', "Enter");
  s = await last(); ok("empty sends null (back to interpolate)", s.patch.set.value === null && s.patch.set.lv === 5, JSON.stringify(s));
  // server update keeps table open and shows new values (not the stale typed ones)
  rows[1] = { ...rows[1], mp: 250, mpSet: true };
  await fire("ui:data", { kind: "lvTable", data: { ...view, set: { hp: view.set.hp, mp: { 2: 250 } }, rows } });
  ok("refresh keeps open + shows server value", await page.$eval('[data-lvcell="mp:2"]', (e) => e.value === "250" && e.classList.contains("set")));
  ok("stale typed value replaced by server", await page.$eval('[data-lvcell="hp:4"]', (e) => e.value === ""));
  // เติมอัตโนมัติ
  await page.click('[data-lvt="fill"]');
  await page.selectOption("#lf-kind", "mp"); await page.fill("#lf-start", "100"); await page.fill("#lf-step", "25");
  await page.click("#sheet-box [data-ok]");
  s = await last(); ok("fill sends kind/start/step", JSON.stringify(s.patch) === JSON.stringify({ fill: { kind: "mp", start: 100, step: 25 } }), JSON.stringify(s));
  await page.click('[data-lvt="fill"]'); await page.fill("#lf-start", "5000"); const c2 = await count(); await page.click("#sheet-box [data-ok]");
  ok("fill start 5000 rejected", (await count()) === c2 && await page.$eval("#lf-start", (e) => e.classList.contains("bad")));
  await page.click("#sheet"  , { position: { x: 5, y: 5 } });
  // ล้าง
  await page.click('[data-lvt="clear"]'); await page.click('#sheet-box [data-pick="all"]');
  s = await last(); ok("clear all", s.patch.clear === "all", JSON.stringify(s));
  if (process.argv[2]) { await page.click('[data-lvt="toggle"]').catch(() => {}); await page.click('[data-lvt="toggle"]').catch(() => {}); await page.screenshot({ path: process.argv[2] }); }
  ok("no page errors", !errs.length, errs.join(" | "));
  await b.close();
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
