// เทสหน้าเมนูในเมนู Home ตัวจริง + หน้าเว็บเข้าเซิร์ฟ (ต้องมี playwright): node test/ui.test.js [โฟลเดอร์เก็บรูป]
"use strict";
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const REPO = path.join(__dirname, "..", ".."), SHOTS = process.argv[2];
const types = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".png": "image/png" };
(async () => {
  let pass = 0, fail = 0;
  const ok = (n, c) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n); } };
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1200, height: 800 } }), errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.route("http://sx.test/**", (route) => {
    const p = new URL(route.request().url()).pathname;
    const f = /^\/(Portkey_Status|docs)\//.test(p) ? path.join(REPO, p) : path.join(REPO, "sixski-admin", p);
    return fs.existsSync(f) ? route.fulfill({ body: fs.readFileSync(f), contentType: types[path.extname(f)] || "application/octet-stream" }) : route.fulfill({ status: 404, body: "" });
  });
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, p ? JSON.parse(p) : null]); });
  await page.goto("http://sx.test/ui/index.html");
  const fire = (n, d) => page.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: x })), [n, d]);
  const D = { set: true, url: "…/webhooks/1234…/abcd…", address: "203.0.113.10", name: "<b>Portkey", card: true, players: true, announce: false, houses: true, dorm: true, warn: true, auto: true, launcher: false, times: "06:00, 18:00", openText: "🟢 เซิร์ฟเปิดแล้ว", restarting: false, online: 3, max: 32, stat: { lastOk: Date.now(), lastErr: "" } };
  const data = (d) => fire("ui:data", { kind: "ext", data: { id: "dcstatus", data: d } });
  await fire("ui:boot", { head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [], exts: [{ id: "dcstatus", script: "/Portkey_Status/ui/admin-page.js" }], menu: { items: [{ id: "dcstatus", kind: "page", page: "dcstatus", name: "สถานะ Discord", ranks: [] }], shortcuts: {} } });
  await page.waitForTimeout(300); await page.evaluate(() => go("dcstatus"));
  const btn = (k) => page.locator(`#content [data-dcs="${k}"]`);
  const last = () => page.evaluate(() => { const a = window.sent.filter((s) => JSON.stringify(s).includes('"xAct"') || (s[1] && s[1].t)).pop(); return JSON.stringify(a || null); });

  await data({ ...D, set: false, url: "" });
  ok("ยังไม่ใส่ลิงก์: ปุ่มส่งและสวิตช์กดไม่ได้", (await btn("test").isDisabled()) && (await btn("restart").isDisabled()) && (await btn("toggle").first().isDisabled()));
  await data(D);
  ok("ชื่อถูก escape", (await page.textContent("#content")).includes("<b>Portkey"));
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "menu.png") });
  await btn("toggle").nth(3).click(); ok("สวิตช์ส่งค่าใหม่", /"key":"announce","on":true/.test(await last()));
  await btn("restart").click(); ok("แจ้งรีสตาร์ท", /"t":"restart".*"on":true/.test(await last()));
  await data({ ...D, restarting: true }); ok("กำลังแจ้งอยู่ = ปุ่มยกเลิก", (await btn("restart").textContent()).includes("ยกเลิก"));
  await btn("times").click(); ok("ช่องเวลามีค่าเดิม", (await page.inputValue("#ask-in")) === "06:00, 18:00");
  await page.fill("#ask-in", "07:00"); await page.click("#sheet [data-ok]"); ok("ส่งเวลาใหม่", /"times":"07:00"/.test(await last()));
  ok("ไม่ได้เปิดด้วย start-server.bat: รีสตาร์ทฉุกเฉินกดไม่ได้", await btn("now").isDisabled());
  await data({ ...D, launcher: true }); if (SHOTS) await page.locator('#content [data-dcs="now"]').scrollIntoViewIfNeeded(), await page.screenshot({ path: path.join(SHOTS, "st-menu.png") });
  await btn("now").click(); ok("รีสตาร์ทฉุกเฉิน: มี 6 เวลา", (await page.locator("#sheet [data-pick]").count()) === 6); if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "st-pick.png") }); await page.locator("#sheet [data-pick]").nth(3).click();
  await page.fill("#ask-in", "แก้บัค"); if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "st-why.png") }); await page.click("#sheet [data-ok]"); ok("ส่งเวลาและเหตุผล", /"t":"now".*"mins":5,"why":"แก้บัค"/.test(await last())); ok("ส่งแล้วหน้าต่างปิด", !(await page.isVisible("#sheet")));
  await btn("now").click(); await page.locator("#sheet [data-pick]").nth(0).click(); const was = await last(); await page.fill("#ask-in", "  "); await page.click("#sheet [data-ok]"); ok("ไม่ใส่เหตุผล = ไม่ส่ง หน้าต่างยังอยู่ และบอกให้ใส่", (await last()) === was && (await page.isVisible("#ask-in")) && /ใส่เหตุผลก่อน/.test(await page.innerText("#toast")));
  await page.fill("#ask-in", "ด่วน"); await page.press("#ask-in", "Enter"); ok("ทันที พร้อมเหตุผล", /"mins":0,"why":"ด่วน"/.test(await last()) && !(await page.isVisible("#sheet")));
  await data({ ...D, launcher: true, plan: { kind: "restart", left: 272, mins: 5 } }); await page.waitForTimeout(700); ok("กำลังนับ: บอกเวลา ไม่มีปุ่มรีซ้ำ", /เซิร์ฟจะรีในอีก 4:3\d/.test(await page.innerText("#content")) && !(await btn("now").count())); if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "st-plan.png") });
  await btn("cancel").click(); ok("ยกเลิก", /"t":"cancel"/.test(await last())); await data({ ...D, launcher: true });
  await btn("address").click(); ok("ช่องไอพีมีค่าเดิม", (await page.inputValue("#ask-in")) === "203.0.113.10");
  await page.fill("#ask-in", "play.example.com:28015"); await page.click("#sheet [data-ok]");
  ok("ส่งไอพีใหม่", /"address":"play\.example\.com:28015"/.test(await last()));

  const join = async (hash) => { await page.goto("about:blank"); await page.goto(`http://sx.test/docs/join/index.html${hash}`); return { ok: await page.isVisible("#ok"), href: await page.getAttribute("#go", "href") }; };
  let j = await join("#203.0.113.10:28015"); ok("หน้าเว็บ: ลิงก์เปิดเกมถูก", j.ok && j.href === "arcanemp://203.0.113.10:28015");
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, "join.png") });
  for (const bad of ["", "#a..b", "#x.com:99999", "#x.com?ticket=1", "#%22%3E%3Cimg%3E", "#x.com/evil"]) { j = await join(bad); ok(`หน้าเว็บ: ไม่รับ ${bad || "(ว่าง)"}`, !j.ok && j.href === null); }
  ok("ไม่มี error ในหน้า", errs.length === 0); if (errs.length) console.log(errs);
  console.log(`${pass}/${pass + fail} passed`); await b.close(); process.exit(fail ? 1 : 0);
})();
