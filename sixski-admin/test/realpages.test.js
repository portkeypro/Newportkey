// เทส v1.12.3 หน้าจริงของฟาร์ม/กระเป๋าในเมนู ADMIN จริง (ui/index.html): แถบบันทึกอัปเดตหลังแก้ช่อง · ค่าที่พิมพ์ไม่ติดไปไอเท็มอื่น · ออกจากหน้าหมวดได้
// node sixski-admin/test/realpages.test.js
const { chromium } = require("playwright");
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const REPO = path.join(__dirname, "..", "..");
const { world } = require(path.join(REPO, "Portkey_Farm", "test", "world.js"));
const T = (id, name) => ({ id, name, enabled: true, size: "s", seed: "seed_" + id, stages: [{ model: "", scale: 1, sec: 60 }, { model: "", scale: 1, sec: 0 }], yields: [{ itemId: "crop_" + id, min: 1, max: 2 }] });
function farmState() {
  const w = world({ farmData: { "types.json": { list: [T("t1", "มะเขือ"), T("t2", "ฟักทอง")] } } });
  return w.pages.find((x) => x.id === "farm").state(w.mkP(7, "Admin"));
}
function bagState() {
  const ROOT = path.join(REPO, "Portkey_Bag");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "rp-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  for (const f of ["items.json", "library.json"]) fs.copyFileSync(path.join(ROOT, "defaults", f), path.join(resDir, "defaults", f));
  const pages = [];
  const host = { registerPage: (d) => { pages.push(d); return true; }, can: () => true, log() {}, notify() {}, sidOf: (p) => p.id, findPlayer: () => null, outranks: () => true, pageEvent() {}, release() {}, hold() {}, refreshPage() {}, registerPerms() {}, registerExtension: (d) => { pages.push(d); return true; }, menuKey: () => "f6", unregisterExtension() {}, refreshMenus() {} };
  const p = { id: 7, nickname: "Admin", accountId: "a7", location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit() {} };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { f(); return 0; }, clearTimeout() {}, Date, Math, JSON,
    Events: { on() {}, onClient() {}, emit() {} }, Exports: { get: (r) => { if (r !== "sixski-admin") throw new Error("no"); return host; }, register() {} },
    PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  vm.runInContext(`startUp();`, ctx);
  return pages.find((x) => x.state).state(p);
}
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : i); } };
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1500, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url());
    const m = /^\/(Portkey_Farm|Portkey_Bag)\/(.*)$/.exec(u.pathname);
    const f = m ? path.join(REPO, m[1], m[2]) : path.join(REPO, "sixski-admin", u.pathname);
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    const ct = f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".js") ? "application/javascript" : "application/octet-stream";
    return route.fulfill({ body: fs.readFileSync(f), contentType: ct });
  });
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; window.sent.push([n, d]); }; });
  await page.goto("http://sx.test/ui/index.html");
  const fire = (name, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [name, d]);
  const exts = [{ id: "farm", script: "/Portkey_Farm/ui/sixski-bridge.js", style: "/Portkey_Farm/ui/sixski-bridge.css" }, { id: "bag", script: "/Portkey_Bag/ui/sixski-bridge.js", style: "/Portkey_Bag/ui/sixski-bridge.css" }];
  const menu = { items: [{ id: "self", kind: "page", page: "self", name: "คำสั่งตัวเอง", ranks: [] }, { id: "farm", kind: "page", page: "farm", name: "ฟาร์ม", ranks: [] }, { id: "bag", kind: "page", page: "bag", name: "ไอเท็ม", ranks: [] }], shortcuts: {} };
  await fire("ui:boot", { head: true, perms: {}, me: { name: "Boss", id: "1" }, state: {}, players: [], exts, menu });
  await page.waitForFunction(() => window.PKFarm || (window.SX && document.querySelectorAll("script[src*='Portkey_Farm']").length), null, { timeout: 5000 }).catch(() => {});
  // ---------- ฟาร์ม › ตารางพืช: แก้หลายแถวแล้วแถบบันทึกต้องกดได้ ----------
  const shot0 = () => page.screenshot({ path: "/tmp/rp/farm0.png" });
  await page.evaluate(() => go("farm"));
  await fire("ui:data", { kind: "ext", data: { id: "farm", data: farmState() } });
  await page.waitForTimeout(400);
  await shot0();
  const tabBtn = await page.$('#content button[data-sub]:has-text("ตั้งค่าพืช")');
  if (tabBtn) await tabBtn.click();
  await page.waitForTimeout(300);
  const toTable = await page.$('#content [data-fp-tview="table"]');
  if (toTable) { await toTable.click(); await page.waitForTimeout(200); }
  await page.screenshot({ path: "/tmp/rp/farm1.png" });
  const grow = await page.$$('#content input[data-fp-tc$=":grow"]');
  ok("farm: table rows found", grow.length >= 2, grow.length);
  if (grow.length >= 2) {
    const G = (i) => page.locator('#content input[data-fp-tc$=":grow"]').nth(i);
    await G(0).click(); await G(0).fill("20");
    await G(1).click();   // ออกจากช่องแรก (change) ไปช่องที่สอง
    await G(1).fill("25");
    await page.click("#content .fp-savebar .muted");   // ออกจากช่อง
    await page.waitForTimeout(200);
    ok("farm: save-all enabled after editing 2 rows", await page.$eval('#content [data-fp-tsave]', (e) => !e.disabled), await page.textContent("#content .fp-savebar"));
    await page.evaluate(() => { window.sent.length = 0; });
    await page.click('#content [data-fp-tsave]');
    // v3.5.3 เซิร์ฟส่งข้อมูลกลับมาหลังแถวแรกบันทึก (ก่อนแถวที่สองถูกส่ง)
    await page.waitForTimeout(40);
    { const st = farmState(); st.savedTick = 1; await fire("ui:data", { kind: "ext", data: { id: "farm", data: st } }); }
    await page.waitForTimeout(400);
    const saves = (await page.evaluate(() => window.sent)).filter(([n, d]) => n === "sixski:action" && d.t === "typeSave").map(([, d]) => d.data && d.data.id);
    ok("farm: save-all sends every edited row even if the server answers in between", JSON.stringify(saves) === JSON.stringify(["t1", "t2"]), saves);
    ok("farm: bar says 2 edited", /แก้ไขแล้ว 2/.test(await page.textContent("#content .fp-savebar")), await page.textContent("#content .fp-savebar"));
    // เปลี่ยนแค่หน่วย (เช่น 20 วินาที → 20 นาที) ต้องนับว่าแก้ และตัวเลขเดิมไม่หาย
    await page.click("#content [data-fp-treset]"); await page.waitForTimeout(200);
    const U = page.locator('#content select[data-fp-tc$=":growu"]').nth(0), G0 = page.locator('#content input[data-fp-tc$=":grow"]').nth(0);
    const before = await G0.inputValue(), u0 = await U.inputValue();
    await U.selectOption(u0 === "min" ? "sec" : "min"); await page.waitForTimeout(300);
    const G2 = page.locator('#content input[data-fp-tc$=":grow"]').nth(0);
    ok("farm: unit change keeps the number", await G2.inputValue() === before, [before, await G2.inputValue()]);
    ok("farm: unit change counts as an edit", /แก้ไขแล้ว 1/.test(await page.textContent("#content .fp-savebar")), await page.textContent("#content .fp-savebar"));
  }
  // ---------- กระเป๋า › ตั้งค่าไอเท็ม: ชื่อไอเท็มก่อนหน้าไม่ติดมา ----------
  await page.evaluate(() => go("bag"));
  await fire("ui:data", { kind: "ext", data: { id: "bag", data: bagState() } });
  await page.waitForTimeout(500);
  const shot = (n) => page.screenshot({ path: `/tmp/rp/${n}.png` });
  const sub = async (t) => { await page.click(`#content button[data-sub]:has-text("${t}")`); await page.waitForTimeout(200); };
  await sub("จัดหมวดหมู่");
  const cards = await page.$$eval("#content [data-bag-card]", (l) => l.map((e) => e.dataset.bagCard));
  ok("bag: item cards", cards.length >= 2, cards.length);
  await page.click(`#content [data-bag-card="${cards[0]}"]`); await page.waitForTimeout(200);
  await shot("bag1");
  const L = () => page.locator('#content input[data-bag-it="label"]');
  const nameA = await L().inputValue();
  await L().click(); await L().fill("ชื่อใหม่ทดสอบ");
  await page.click('#content [data-bag-saveitem]'); await page.waitForTimeout(200);
  await sub("จัดหมวดหมู่");
  await page.click(`#content [data-bag-card="${cards[1]}"]`); await page.waitForTimeout(200);
  const nameB = await L().inputValue();
  ok("bag: next item does not get the previous name", nameB !== "ชื่อใหม่ทดสอบ", [nameA, nameB]);
  // ไม่กดบันทึก (เช่น กด Enter หรือหน้ายังไม่วาดใหม่) แล้วไปเปิดอีกชิ้น
  await L().click(); await L().fill("ชื่อค้างจากB");
  await sub("จัดหมวดหมู่");
  await page.click(`#content [data-bag-card="${cards[0]}"]`); await page.waitForTimeout(200);
  const nameA2 = await L().inputValue();
  ok("bag: unsaved name of item B does not show on item A", nameA2 !== "ชื่อค้างจากB", nameA2);
  const scope = await page.$eval('#content input[data-bag-it="label"]', (e) => e.closest("[data-keep-scope]") && e.closest("[data-keep-scope]").dataset.keepScope);
  await sub("ตั้งค่าหมวด");
  const pills = await page.$$eval("#content [data-bag-opencat]", (l) => l.map((e) => e.dataset.bagOpencat));
  await page.click(`#content [data-bag-opencat="${pills[0]}"]`); await page.waitForTimeout(200);
  await shot("cat1");
  ok("cat: category form open", await page.locator('#content input[data-bag-cd="label"]').count() === 1);
  await sub("จัดหมวดหมู่");
  await shot("cat2");
  ok("cat: can leave category page without edits", await page.locator("#content .sortgrid").count() === 1, await page.$eval("#content", (e) => e.innerText.slice(0, 200)));
  await sub("ตั้งค่าหมวด");
  await page.locator('#content input[data-bag-cd="label"]').click();
  await sub("จัดหมวดหมู่");
  ok("cat: can leave with focus in a field", await page.locator("#content .sortgrid").count() === 1);
  await sub("ตั้งค่าหมวด");
  await page.click("#content [data-bag-closecat]"); await page.waitForTimeout(200);
  ok("cat: close button goes back to the category list", await page.locator("#content [data-bag-opencat]").count() > 0 && await page.locator('#content input[data-bag-cd="label"]').count() === 0);

  ok("bag: item form scoped by item id", scope === "item:" + cards[0], scope);
  await shot("bag2");
  ok("no page errors", errs.length === 0, errs.join(" | "));
  await b.close();
  console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
