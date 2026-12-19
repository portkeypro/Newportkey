// v2.3.1 หน้า ไอเท็ม (กระเป๋า) กับหน้า ฟาร์ม โหลดพร้อมกันในเมนู ADMIN: ห้ามแย่ง window.PKAdmin กัน
// รัน: node Portkey_Bag/test/pkadmin-race.test.js (ต้องมี Portkey_Farm และ sixski-admin ใน repo เดียวกัน)
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..", "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
let pass = 0, fail = 0;
const ok = (name, cond) => { if (cond) { pass++; console.log(`  ✓ ${name}`); } else { fail++; console.log(`  ✗ ${name}`); } };

const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split("?")[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  // admin-ext.js ของกระเป๋ามาช้า: ให้ bridge ของฟาร์มโหลดเสร็จก่อน (แบบในเกม)
  const delay = /Portkey_Bag\/ui\/admin-ext\.js/.test(req.url) ? 400 : 0;
  setTimeout(() => { res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); fs.createReadStream(p).pipe(res); }, delay);
});

(async () => {
  console.log("Portkey_Bag + Portkey_Farm admin pages");
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const b = await chromium.launch(); const page = await b.newPage();
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.callEvent = () => {}; });
  await page.goto(`${base}/sixski-admin/ui/index.html`);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("ui:boot", { detail: { pos: null, perms: {}, head: true, lv: 1, rank: { name: "Admin" }, me: { name: "A", id: "1" }, state: {}, players: [],
    exts: [{ id: "bag", script: "/Portkey_Bag/ui/sixski-bridge.js", style: "" }, { id: "farm", script: "/Portkey_Farm/ui/sixski-bridge.js", style: "" }],
    menu: { items: [{ id: "bag", kind: "page", page: "bag", name: "ไอเท็ม" }, { id: "farm", kind: "page", page: "farm", name: "ฟาร์ม" }], shortcuts: {} } } })));
  await page.waitForTimeout(2500);
  const bagData = { ext: { catalog: {}, settings: { categories: [], currency: "Sickles" } }, perms: { catalog: true }, me: { sid: 1, name: "A" }, players: [] };
  await page.evaluate(() => { S.page = "bag"; renderAll(); });
  await page.evaluate((d) => window.dispatchEvent(new CustomEvent("ui:data", { detail: { kind: "ext", data: { id: "bag", data: d } } })), bagData);
  await page.waitForTimeout(300);
  const text = await page.$eval("#content", (e) => e.textContent);
  ok("หน้าไอเท็มไม่ค้างที่ กำลังโหลดหน้ากระเป๋า", !/กำลังโหลดหน้ากระเป๋า/.test(text));
  ok("หน้าไอเท็มมีแท็บ 📦 ไอเท็ม", /📦 ไอเท็ม/.test(text));
  await page.evaluate(() => { S.page = "farm"; renderAll(); });
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("ui:data", { detail: { kind: "ext", data: { id: "farm", data: { perms: {} } } } })));
  await page.waitForTimeout(300);
  ok("หน้าฟาร์มไม่ค้างที่ กำลังโหลดหน้าฟาร์ม", !/กำลังโหลดหน้าฟาร์ม/.test(await page.$eval("#content", (e) => e.textContent)));
  ok("กระเป๋ากับฟาร์มได้ตัวเชื่อมของตัวเอง", await page.evaluate(() => !!window.PKBagAdmin && !!window.PKFarmAdmin && window.PKBagAdmin !== window.PKFarmAdmin));
  ok("ไม่มี error ในหน้า", errs.length === 0);
  if (errs.length) console.log(errs);
  await b.close(); server.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
