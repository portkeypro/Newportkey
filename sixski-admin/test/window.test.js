// เทสหน้าต่าง ADMIN: ลาก / ปรับขนาด / ซูม / ย่อเก็บ (v1.9.9) · node sixski-admin/test/window.test.js [ภาพ.png]
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs"), vm = require("vm");
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
  // ---- ฝั่งเซิร์ฟ: cleanWin ----
  const src = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
  const fn = src.slice(src.indexOf("function cleanWin("), src.indexOf("const saveUiPos ="));
  const cleanWin = vm.runInNewContext(`${fn}; cleanWin`);
  ok("server: old {x,y} still works", JSON.stringify(cleanWin({ x: 12.345, y: 200 })) === JSON.stringify({ x: 12.3, y: 100 }));
  ok("server: size clamped", JSON.stringify(cleanWin({ w: 100, h: 99999 })) === JSON.stringify({ w: 640, h: 3000 }));
  ok("server: zoom rounded, 100 dropped", JSON.stringify(cleanWin({ zoom: 87 })) === JSON.stringify({ zoom: 90 }) && cleanWin({ zoom: 100 }) === null);
  ok("server: all default -> null (delete)", cleanWin({ x: null, y: null, w: null, h: null, zoom: 100, mini: false }) === null);
  ok("server: mini kept", cleanWin({ mini: true }).mini === true);

  ok("server: dark kept", JSON.stringify(cleanWin({ zoom: 100, dark: true })) === JSON.stringify({ dark: true }) && cleanWin({ dark: "yes" }) === null);

  // ---- หน้า ----
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const onEv = await page.evaluate(() => typeof onEvent);
  ok("page loaded (onEvent exists)", onEv === "function");
  const last = async () => (await page.evaluate(() => window.sent)).filter((x) => x.action === "uiPos").pop();
  const box = () => page.$eval("#app", (a) => { const r = a.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cls: a.className }; });
  const dispatchBoot = (pos) => page.evaluate((p) => { const d = { pos: p, perms: {}, me: { name: "A", id: "1" }, state: {}, players: [] }; window.dispatchEvent(new CustomEvent("ui:boot", { detail: d })); }, pos);
  await dispatchBoot(null);
  let r0 = await box();
  ok("default centered 900 wide", Math.round(r0.w) === 900 && Math.abs(r0.x - (1600 - 900) / 2) < 2, JSON.stringify(r0));
  // ลากมุมขวาล่าง
  const g = await page.$eval("#grip", (e) => { const r = e.getBoundingClientRect(); return { x: r.left + 8, y: r.top + 8 }; });
  await page.mouse.move(g.x, g.y); await page.mouse.down(); await page.mouse.move(g.x + 200, g.y + 100, { steps: 5 }); await page.mouse.up();
  let r1 = await box();
  ok("resize grows window", Math.round(r1.w) === 1100 && Math.round(r1.h) === 710 && Math.abs(r1.x - r0.x) < 2, JSON.stringify(r1));
  let s = await last();
  ok("resize saved", s && s.w === 1100 && s.h === 710 && s.x != null, JSON.stringify(s));
  // ลากหัว
  const hd = await page.$eval("#page-title", (e) => { const r = e.getBoundingClientRect(); return { x: r.left + 10, y: r.top + 5 }; });
  await page.mouse.move(hd.x, hd.y); await page.mouse.down(); await page.mouse.move(hd.x - 300, hd.y + 20, { steps: 5 }); await page.mouse.up();
  let r2 = await box();
  ok("drag moves", Math.abs(r2.x - (r1.x - 300)) < 2 && Math.abs(r2.y - (r1.y + 20)) < 2 && Math.round(r2.w) === 1100, JSON.stringify(r2));
  await page.mouse.move(hd.x - 300, hd.y + 20); await page.mouse.down(); await page.mouse.move(hd.x - 300, hd.y + 400, { steps: 5 }); await page.mouse.up();
  ok("drag cannot push window off the bottom", Math.abs((await box()).y - (900 - 710)) < 2);
  // ซูม
  await page.click("#btn-zoom-out"); await page.click("#btn-zoom-out");
  let r3 = await box();
  ok("zoom out 80% shrinks, top-left stays", Math.abs(r3.w - 1100 * 0.8) < 2 && Math.abs(r3.x - r2.x) < 2, JSON.stringify(r3));
  s = await last(); ok("zoom saved", s.zoom === 80);
  for (let i = 0; i < 6; i++) await page.click("#btn-zoom-in").catch(() => {});
  ok("zoom capped at 130", (await last()).zoom === 130 && (await page.$eval("#btn-zoom-in", (e) => e.disabled)));
  ok("stays on screen at 130%", await page.$eval("#app", (a) => { const r = a.getBoundingClientRect(); return r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1; }));
  // ย่อเก็บ
  await page.click("#btn-mini");
  let r4 = await box();
  ok("mini: small header only", r4.cls.includes("mini") && r4.h < 120 && await page.$eval("#content", (e) => getComputedStyle(e).display === "none"), JSON.stringify(r4));
  ok("mini saved", (await last()).mini === true);
  if (process.argv[2]) await page.screenshot({ path: process.argv[2].replace(/\.png$/, "-mini.png") });
  await page.click("#btn-mini");
  ok("unmini restores size", Math.round((await page.$eval("#app", (a) => a.offsetWidth))) === 1100);
  // ⟲
  await page.click("#btn-center");
  let r5 = await box();
  ok("reset: centered default, ⟲ hidden", Math.round(r5.w) === 900 && !r5.cls.includes("custom") && (await last()).reset === true, JSON.stringify(r5));
  // โหลดค่าที่จำไว้
  await dispatchBoot({ x: 5, y: 5, w: 800, h: 500, zoom: 90, mini: false });
  let r6 = await box();
  ok("boot restores saved window", Math.abs(r6.x - 80) < 2 && Math.abs(r6.w - 720) < 2 && Math.abs(r6.h - 450) < 2, JSON.stringify(r6));
  // ค่าเก่าแบบ v1.9.2 {x,y}
  await dispatchBoot({ x: 10, y: 10 });
  let r7 = await box();
  ok("old saved {x,y} still works", Math.abs(r7.x - 160) < 2 && Math.round(r7.w) === 900, JSON.stringify(r7));
  if (process.argv[2]) { await dispatchBoot({ x: 30, y: 10, w: 1000, h: 640, zoom: 100 }); await page.screenshot({ path: process.argv[2] }); }
  // v1.16.0 โหมดมืด
  const dark = () => page.evaluate(() => document.documentElement.dataset.dark === "1");
  const bg = () => page.$eval(".main", (e) => getComputedStyle(e).backgroundImage + getComputedStyle(e).backgroundColor);
  await dispatchBoot(null);
  ok("dark: default is light", !(await dark())); const light = await bg();
  await page.click("#btn-dark");
  ok("dark: click turns on, colours change, saved", (await dark()) && (await bg()) !== light && (await last()).dark === true);
  ok("dark: toggle does not move or pin the window", (await last()).x === null && !(await box()).cls.includes("custom"));
  await page.click("#btn-zoom-out"); ok("dark: kept when zooming", (await last()).dark === true);
  await page.click("#btn-center"); s = await last();
  ok("dark: ⟲ resets size but keeps dark", (await dark()) && s.reset === true && s.dark === true);
  await dispatchBoot({ dark: true }); ok("dark: restored on boot", await dark());
  await page.click("#btn-dark"); ok("dark: click again = light", !(await dark()) && (await last()).dark === false);
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
