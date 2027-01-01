// เทส v2.9.1 ตัวกรองหมวดในหน้า ADMIN › ไอเท็ม › จัดหมวดหมู่: node Portkey_Bag/test/catfilter.test.js [ภาพ.png]
// จำลองเมนู ADMIN ของ sixski-admin (window.SX) แล้วโหลด sixski-bridge.js + admin-ext.js จริง · ข้อมูลหน้าเอาจากเซิร์ฟจำลอง (vm)
const { chromium } = require("playwright");
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");

function serverState() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bagcf-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  for (const f of ["items.json", "library.json"]) fs.copyFileSync(path.join(ROOT, "defaults", f), path.join(resDir, "defaults", f));
  const pages = [];
  const host = { registerPage: (d) => { pages.push(d); return true; }, can: () => true, log() {}, notify() {}, sidOf: (p) => p.id, findPlayer: () => null, outranks: () => true, pageEvent() {}, release() {}, hold() {}, refreshPage() {}, registerPerms() {}, menuKey: () => "home" };
  const p = { id: 7, nickname: "Admin", accountId: "a7", location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit() {} };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { f(); return 0; }, clearTimeout() {}, Date, Math, JSON,
    Events: { on() {}, onClient() {}, emit() {} }, Exports: { get: (r) => { if (r !== "sixski-admin") throw new Error("no"); return host; }, register() {} },
    PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  vm.runInContext(`startUp();`, ctx);
  return pages[0].state(p);
}

const SHELL = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/Portkey_Bag/ui/sixski-bridge.css"></head><body style="background:#345">
<div id="app" class="app"><main><div id="content"></div></main></div>
<script>
  window.acts = [];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.SX = { esc, S: { page: "bag" }, toast: (m) => (window.toasts = (window.toasts || []).concat(m)), act: (id, t, d) => window.acts.push([t, d]),
    registerPage: (id, def) => { if (id === "bag") window.PAGE = def; } };
  // ปุ่ม Esc / Home ของเมนู ADMIN = ปิดเมนู (แบบ sixski-admin ui/app.js)
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" || e.key === "Home") window.closed = (window.closed || 0) + 1; });
  for (const ev of ["click", "input", "change", "keydown"]) document.getElementById("content").addEventListener(ev, (e) => window.PAGE && window.PAGE[ev] && window.PAGE[ev](e));
</script>
<script src="/Portkey_Bag/ui/sixski-bridge.js"></script></body></html>`;

(async () => {
  const state = serverState();
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/") return route.fulfill({ body: SHELL, contentType: "text/html" });
    const f = path.join(ROOT, u.pathname.replace(/^\/Portkey_Bag\//, ""));
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : "application/javascript" });
  });
  await page.goto("http://sx.test/");
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  await page.waitForFunction(() => window.PKAdmin && window.PAGE);
  await page.evaluate((st) => { window.PAGE.data(st); document.getElementById("content").innerHTML = window.PAGE.render(); }, state);
  await page.waitForFunction(() => document.querySelector("#content .tabs"), null, { timeout: 5000 });
  const tabs = await page.$$eval("#content .tabs button", (x) => x.map((y) => y.textContent));
  ok("tabs: ไอเท็ม ค้นหาคลัง ผู้เล่น ตั้งค่า (ร้านค้าย้ายไป Portkey_Shop)", ["📦 ไอเท็ม", "🔍 ค้นหาคลัง", "👥 ผู้เล่น", "⚙️ ตั้งค่า"].every((t) => tabs.includes(t)) && !tabs.some((t) => /ร้าน/.test(t)), JSON.stringify(tabs));

  await page.click('#content .tabs button:has-text("ไอเท็ม")');
  await page.click('#content button:has-text("จัดหมวดหมู่")');
  await page.waitForSelector("#content .sfchips");
  const zones = () => page.$$eval("#content .zone", (x) => x.map((z) => z.dataset.bagZone));
  const all = await zones();
  const chipCats = await page.$$eval("#content .sfchip", (x) => x.map((c) => c.dataset.bagSfilt));
  ok("chips: ทั้งหมด + every category in order", chipCats[0] === "" && JSON.stringify(chipCats.slice(1)) === JSON.stringify(all) && all.length >= 3, JSON.stringify([chipCats, all]));
  ok("ทั้งหมด is on at start", await page.$eval("#content .sfchip", (c) => c.classList.contains("on")));
  const [c1, c2] = all;
  await page.click(`#content .sfchip[data-bag-sfilt="${c1}"]`);
  ok("pick one category: only that box", JSON.stringify(await zones()) === JSON.stringify([c1]), JSON.stringify(await zones()));
  ok("picked chip on, ทั้งหมด off", await page.$eval(`#content .sfchip[data-bag-sfilt="${c1}"]`, (c) => c.classList.contains("on")) && !(await page.$eval("#content .sfchip", (c) => c.classList.contains("on"))));
  await page.click(`#content .sfchip[data-bag-sfilt="${c2}"]`);
  ok("pick two categories: both boxes in category order", JSON.stringify(await zones()) === JSON.stringify([c1, c2]), JSON.stringify(await zones()));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await page.click(`#content .sfchip[data-bag-sfilt="${c1}"]`);
  ok("click again removes it", JSON.stringify(await zones()) === JSON.stringify([c2]), JSON.stringify(await zones()));
  // เปลี่ยนแท็บแล้วกลับมา ยังจำไว้
  await page.click('#content .tabs button:has-text("ตั้งค่า")');
  await page.click('#content .tabs button:has-text("ไอเท็ม")');
  await page.click('#content button:has-text("จัดหมวดหมู่")');
  ok("filter kept after switching tabs", JSON.stringify(await zones()) === JSON.stringify([c2]), JSON.stringify(await zones()));
  await page.click('#content .sfchip[data-bag-sfilt=""]');
  ok("ทั้งหมด shows every box again", JSON.stringify(await zones()) === JSON.stringify(all));
  await page.click(`#content .sfchip[data-bag-sfilt="${c2}"]`);
  ok("multi-select pick mode still works with filter", await page.isVisible('#content button[data-bag-spick="1"]'));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
