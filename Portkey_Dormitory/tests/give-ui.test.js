// v0.11.0 หน้าแอดมินจริง: รายชื่อ "ยังไม่มีบ้าน" และปุ่มให้บ้าน · node Portkey_Dormitory/tests/give-ui.test.js [โฟลเดอร์ภาพ]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const REPO = path.join(__dirname, "..", "..");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : i); } };
const STATE = { perms: { view: true, reset: true }, counts: { Gryffindor: 3, Slytherin: 2, Ravenclaw: 4, Hufflepuff: 1 }, total: 2, testing: 0, queue: [], queueList: [], testingList: [], points: {},
  noHouse: [{ key: "a1", name: "Luna <b>L</b>", acc: "luna99", id: "5", note: "ยังไม่ได้คัดสรร", busy: false }, { key: "a2", name: "Neville", acc: "", id: "8", note: "รอคิวอยู่", busy: false }, { key: "a3", name: "new1", acc: "", id: "9", note: "ยังสร้างตัวละครไม่เสร็จ", busy: true }],
  records: [{ key: "r1", name: "Harry", acc: "", house: "Gryffindor", houseTh: "กริฟฟินดอร์", at: 1798380000000, scores: { Gryffindor: 0 }, given: true, id: "2" }, { key: "r2", name: "Draco", acc: "", house: "Slytherin", houseTh: "สลิธีริน", at: 1798370000000, scores: { Gryffindor: 1, Slytherin: 9 }, id: null }] };
(async () => {
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1400, height: 860 } });
  page.setDefaultTimeout(4000); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url()); if (u.host !== "sx.test") return route.abort();
    const f = /^\/(Portkey_|sixski-)/.test(u.pathname) ? path.join(REPO, u.pathname) : path.join(REPO, "sixski-admin", u.pathname);
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: { ".css": "text/css", ".html": "text/html", ".js": "application/javascript" }[path.extname(f)] || "application/octet-stream" });
  });
  await page.addInitScript((ST) => {
    window.sent = []; window.STATE = ST;
    window.push = () => window.dispatchEvent(new CustomEvent("ui:data", { detail: { kind: "ext", data: { id: "dorm", data: JSON.parse(JSON.stringify(window.STATE)) } } }));
    window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (!d) return; if (d.action === "xGet") setTimeout(window.push, 5); if (d.action === "xAct") window.sent.push([d.ext, d.t, d.data]); };
  }, STATE);
  await page.goto("http://sx.test/ui/index.html");
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("ui:boot", { detail: { head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [{ id: "1", nickname: "Boss", lv: 0 }], exts: [{ id: "dorm", script: "/Portkey_Dormitory/ui/admin-page.js", style: "/Portkey_Dormitory/ui/admin-page.css" }], menu: { items: [{ id: "dorm", kind: "page", page: "dorm", name: "คัดสรรบ้าน", ranks: [] }] } } })));
  await page.waitForTimeout(400); await page.evaluate(() => go("dorm")); await page.waitForTimeout(150);
  const text = () => page.$eval("#content", (e) => e.textContent), last = () => page.evaluate(() => window.sent.at(-1));
  if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], "dorm-give.png") });
  ok("รายชื่อคนไม่มีบ้านขึ้นครบ ชื่อมีโค้ดหน้าเว็บไม่ถูกรัน", /ออนไลน์ 3 คน/.test(await text()) && /Luna <b>L<\/b>/.test(await text()));
  ok("คนที่ยังให้ไม่ได้ไม่มีปุ่ม", (await page.$$('[data-pd="give"]')).length === 2);
  ok("ผลคัดสรรบอกว่าแอดมินให้บ้าน", /แอดมินให้บ้าน/.test(await text()) && /คะแนน G1 S9/.test(await text()));
  await page.click('[data-pd="give"][data-key="a2"]'); await page.waitForTimeout(60);
  if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], "dorm-give-pick.png") });
  await page.click('#sheet-box [data-pick="Ravenclaw"]'); await page.waitForTimeout(60);
  ok("เลือกบ้านแล้วส่งถูกคน", JSON.stringify(await last()) === JSON.stringify(["dorm", "give", { key: "a2", house: "Ravenclaw" }]), JSON.stringify(await last()));
  await page.fill("#pd-find", "nev"); await page.waitForTimeout(150);
  ok("ค้นชื่อกรองทั้งสองรายชื่อ", (await page.$$('[data-pd="give"]')).length === 1 && !/Draco/.test(await text()));
  await page.fill("#pd-find", ""); await page.evaluate(() => { STATE.noHouse = []; push(); }); await page.waitForTimeout(100);
  ok("ไม่มีใครเหลือ", /ทุกคนที่ออนไลน์มีบ้านแล้ว/.test(await text()));
  await page.evaluate((s) => { STATE = s; STATE.perms = { view: true }; push(); }, STATE); await page.waitForTimeout(100);
  ok("มีแค่สิทธิ์ดู = ไม่มีปุ่มให้บ้าน", !(await page.$('[data-pd="give"]')) && /Neville/.test(await text()));
  ok("ไม่มี error ในหน้า", !errs.length, errs.join());
  await b.close(); console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
