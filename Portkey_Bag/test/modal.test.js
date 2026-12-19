// เทสกล่องลอย (➕ เพิ่ม ไอเท็ม/หมวด) ในเมนู ADMIN ตัวจริงของ sixski-admin v2.2.1: node Portkey_Bag/test/modal.test.js [ภาพ.png]
// จำลองเมนู ADMIN ของ sixski-admin (window.SX) แล้วโหลด sixski-bridge.js + admin-ext.js จริง · ข้อมูลหน้าเอาจากเซิร์ฟจำลอง (vm)
const { chromium } = require("playwright");
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");

function serverState() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bagp-"));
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

const NK = path.join(ROOT, "..");
(async () => {
  const state = serverState();
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url());
    const f = path.join(NK, decodeURIComponent(u.pathname));
    if (!f.startsWith(NK) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    const ct = f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : "application/javascript";
    return route.fulfill({ body: fs.readFileSync(f), contentType: ct });
  });
  await page.goto("http://sx.test/sixski-admin/ui/index.html");
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("ui:boot", { detail: { pos: null, perms: {}, head: true, me: { name: "A", id: "1" }, state: {}, players: [], menu: { items: [{ id: "m1", kind: "page", page: "bag", name: "กระเป๋า" }], shortcuts: {} },
      exts: [{ id: "bag", name: "กระเป๋า", script: "/Portkey_Bag/ui/sixski-bridge.js", style: "/Portkey_Bag/ui/sixski-bridge.css" }] } }));
  });
  await page.waitForFunction(() => window.PKAdmin, null, { timeout: 10000 });
  await page.evaluate((st) => { window.SX.S.page = "bag"; window.dispatchEvent(new CustomEvent("ui:data", { detail: { kind: "ext", data: { id: "bag", data: st } } })); window.SX.renderAll(); }, state);
  await page.waitForSelector("#content .tabs");
  await page.click('#content .tabs button:has-text("ไอเท็ม")');
  const subs = await page.$$eval("[data-sub]", (x) => x.map((y) => y.dataset.sub));
  await page.click(`[data-sub="${subs.find((s) => s.endsWith(":sort"))}"]`);
  await page.waitForSelector("[data-bag-newitem]");
  await page.click("[data-bag-newitem]");
  const box = await page.$eval("#bag-dlg", (m) => { const r = m.getBoundingClientRect(); const cs = getComputedStyle(m); return { pos: cs.position, z: cs.zIndex, w: r.width, h: r.height, top: r.top }; }).catch(() => null);
  ok("➕ เพิ่ม: dialog covers the screen on top of the menu", box && box.pos === "fixed" && Math.round(box.w) === 1600 && Math.round(box.h) === 900 && box.top === 0, JSON.stringify(box));
  const inner = await page.$eval("#bag-dlg .box", (x) => { const r = x.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width }; });
  ok("dialog box centered", Math.abs(inner.x + inner.w / 2 - 800) < 3 && inner.y > 100, JSON.stringify(inner));
  const hit = await page.evaluate(() => { const r = document.getElementById("bag-dlg-go").getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return el && el.id; });
  ok("create button is on top (clickable)", hit === "bag-dlg-go", hit);
  ok("buttons styled like the menu", (await page.$eval("#bag-dlg-go", (x) => getComputedStyle(x).borderRadius)) === "9px");
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await page.fill("#bag-dlg-id", "test_drink");
  await page.click("#bag-dlg-go");
  const sent = await page.evaluate(() => window.sent.filter((x) => x.action === "xAct").map((x) => [x.t, x.data]));
  ok("create sends itemCreate", sent.some(([t, d]) => /itemCreate$/.test(t) && d.id === "test_drink"), JSON.stringify(sent));
  // ➕ เพิ่มหมวด
  await page.click('[data-sub$=":cat"]').catch(() => {});
  const nc = await page.$("[data-bag-newcat]");
  if (nc) { await nc.click(); ok("➕ เพิ่มหมวด: dialog visible", await page.$eval("#bag-dlg", (m) => getComputedStyle(m).position === "fixed" && m.getBoundingClientRect().height === 900)); }
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
