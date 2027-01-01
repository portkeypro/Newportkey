// v1.32.0 ต้องจัดการ บนสุดของหน้า คำสั่งตัวเอง (แทนหน้าภาพรวม) · node sixski-admin/test/selftodo.test.js [ภาพสว่าง.png ภาพมืด.png]
const { chromium } = require("playwright");
const path = require("path");
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 2 });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (name, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [name, d]);
  const text = () => page.$eval("#content", (e) => e.textContent);
  await fire("ui:boot", { pos: null, head: true, perms: {}, me: { name: "Admin", id: "1" }, state: {}, players: [], bans: 2, page: "overview" });
  ok("removed page remembered: opens dashboard", (await page.evaluate(() => S.page)) === "dash");
  const nav = await page.$eval("#nav", (e) => e.textContent);
  ok("menu has no overview / activity", !/ภาพรวม|กิจกรรมแอดมิน/.test(nav), nav);
  await fire("ui:data", { kind: "dash", data: { online: 1, max: 40, total: 5, noHouse: 0, banned: 2, wxAuto: true, houses: [], todo:  [] } });
  ok("nothing pending: section hidden", !/ต้องจัดการ/.test(await text()));
  await fire("ui:data", { kind: "dash", data: { online: 1, max: 40, total: 5, noHouse: 0, banned: 2, wxAuto: true, houses: [], todo:  [{ kind: "frozen", tag: "ตั้งค่าค้าง", color: "b", title: "เวลาในเกมหยุดอยู่", sub: "หยุดที่ 12:00", count: "", page: "settings", go: "ไปตั้งค่า" }, { kind: "bans", tag: "แบนวันนี้", color: "r", title: "ผู้เล่นถูกแบนวันนี้", sub: "ล่าสุด: Tom โดย Admin", count: "1 คน", page: "bans", go: "ดูรายชื่อ" }] } });
  const t = await text(); ok("pending: listed", t.indexOf("ต้องจัดการ") >= 0 && /เวลาในเกมหยุดอยู่/.test(t) && !/undefined/.test(t), t.slice(0, 200));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  if (process.argv[3]) { await fire("ui:dark", { on: true }); await page.screenshot({ path: process.argv[3] }); }
  await page.click('[data-nav-go="settings"]');
  ok("click goes to that page", (await page.evaluate(() => S.page)) === "settings");
  ok("no page errors", !errs.length, errs.join(" | "));
  await b.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
