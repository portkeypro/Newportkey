// เทสหน้า ADMIN › 🎒 กระเป๋า (Playwright) v2.0.0: node Portkey_Bag/test/admin-page.test.js [ภาพ.png]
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
  const np = pages.find((x) => x.id === "newplayer"), run = (c) => vm.runInContext(c, ctx);
  const srv = { pages: pages.map((x) => x.id), before: np.state(p), id: run("Object.keys(catalog)[1]") };
  srv.msg = np.act(p, "save", { money: 1234.7, items: [{ itemId: srv.id, n: 3 }, { itemId: srv.id, n: 9 }, { itemId: "no_such", n: 1 }] });
  srv.after = np.state(p);
  run(`settingsSave = extActions.settingsSave`.replace("settingsSave =", "var settingsSave =")); ctx.actor = p; run(`settingsSave(actor, { maxWeight: 60, startMoney: 5, starter: { items: [] }, keys: {} })`);
  srv.kept = np.state(p);
  host.can = () => false; srv.show = np.show(p); srv.deny = np.act(p, "save", { money: 1 }); host.can = () => true;
  const st = pages.find((x) => x.id === "bag").state(p); st.srv = JSON.parse(JSON.stringify(srv)); return st;
}

const SHELL = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/Portkey_Bag/ui/sixski-bridge.css"></head><body style="background:#345">
<div id="app" class="app"><main><div id="content"></div></main></div>
<script>
  window.acts = [];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.SX = { esc, S: { page: "bag" }, toast: (m) => (window.toasts = (window.toasts || []).concat(m)), act: (id, t, d) => window.acts.push([t, d]),
    registerPage: (id, def) => { if (id === "bag") window.PAGE = def; else window.NP = def; } };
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

  // ⚙️ ตั้งค่า: มีหน้าตากระเป๋า / สีกระเป๋า / เกลเลียน
  await page.click('#content .tabs button:has-text("ตั้งค่า")');
  const set = await page.textContent("#pkb-page");
  ok("settings page has bag look + colour + galleon", /หน้าตากระเป๋า/.test(set) && /สีกระเป๋า/.test(set) && /ชื่อเงินสกุลที่ 2/.test(set), set.replace(/\s+/g, " ").slice(0, 600));
  ok("settings page has no shop fields any more", !/ปุ่มเปิดร้าน|ระยะซื้อของ/.test(set));

  // 🔍 ค้นหาคลัง › ท่าทาง › ▶ = ไล่ดูในจอเกม (เมนูหด ไม่ปิด)
  await page.click('#content .tabs button:has-text("ค้นหาคลัง")');
  await page.waitForSelector("[data-bag-try]");
  const keys = await page.$$eval("[data-bag-try]", (x) => x.map((y) => y.dataset.bagTry));
  await page.evaluate(() => { window.acts.length = 0; });
  await page.click(`[data-bag-try="${keys[0]}"]`);
  ok("browse: menu hidden, small panel shown", (await page.$eval("#app", (e) => getComputedStyle(e).visibility)) === "hidden" && !!(await page.$("#pkb-shrink")));
  ok("browse: no server hold (menu stays open)", !(await page.evaluate(() => window.acts.some((a) => a[0] === "__mini"))));
  ok("browse: plays first clip", await page.evaluate((k) => window.acts.some((a) => a[0] === "preview" && a[1].browse && a[1].clips[0] === k), keys[0]));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await page.keyboard.press("ArrowRight");
  ok("→ plays next clip", await page.evaluate((k) => window.acts.some((a) => a[0] === "preview" && a[1].clips[0] === k), keys[1]));
  await page.keyboard.press("ArrowLeft");
  const pv = await page.evaluate(() => window.acts.filter((a) => a[0] === "preview").map((a) => a[1].clips[0]));
  ok("← goes back", pv[pv.length - 1] === keys[0], JSON.stringify(pv));
  ok("panel shows 1 / N", /^1 \//.test(await page.textContent("#pkb-shrink .i")));
  await page.keyboard.press("Escape");
  ok("Esc: stop preview, menu back, menu NOT closed", (await page.evaluate(() => window.acts.some((a) => a[0] === "previewStop"))) && (await page.$eval("#app", (e) => getComputedStyle(e).visibility)) === "visible" && !(await page.$("#pkb-shrink")) && !(await page.evaluate(() => window.closed)));
  // ↑ ค้นหา: กลับเมนูพร้อมช่องค้นหา
  await page.click(`[data-bag-try="${keys[0]}"]`);
  await page.keyboard.press("ArrowUp");
  ok("↑: back to menu", (await page.$eval("#app", (e) => getComputedStyle(e).visibility)) === "visible" && !(await page.$("#pkb-shrink")));
  // ▶ ลองท่า / ลองถือ: เมนูหด ไม่ปิด แล้วกลับมาเองเมื่อหมดเวลา (ค่าที่แก้ค้างไว้ไม่หาย)
  await page.evaluate(() => { window.acts.length = 0; window.stopped = 0; window.PKAdmin.miniPlay({ label: "🖐️ ไม้กวาด", seconds: 1, onStop() { window.stopped++; } }); });
  ok("try: menu shrinks, no server hold", !!(await page.$("#pkb-shrink")) && !(await page.evaluate(() => window.acts.some((a) => a[0] === "__mini"))));
  await page.waitForTimeout(1400);
  ok("try: back to full menu after time", !(await page.$("#pkb-shrink")) && (await page.$eval("#app", (e) => getComputedStyle(e).visibility)) === "visible");
  await page.evaluate(() => window.PKAdmin.miniPlay({ label: "x", seconds: 30, onStop() { window.stopped++; } }));
  await page.keyboard.press("Escape");
  ok("try: Esc stops early", (await page.evaluate(() => window.stopped)) === 1 && !(await page.$("#pkb-shrink")));
  // v2.33.0 หน้า ไอเท็มผู้เล่นใหม่ (ฝั่งเซิร์ฟ)
  const v = state.srv;
  ok("server: page registered after bag", v.pages.join() === "bag,newplayer,adminbox", v.pages.join());
  ok("server: save keeps valid rows once, rounds money", v.msg === "บันทึกของผู้เล่นใหม่แล้ว" && v.after.money === 1234 && JSON.stringify(v.after.items) === JSON.stringify([{ itemId: v.id, n: 3 }]), JSON.stringify(v.after.items));
  ok("server: bag settings save does not touch new-player values", v.kept.money === 1234 && v.kept.items.length === 1);
  ok("server: no permission = hidden and refused", v.show === false && !!v.deny.error);
  // ตั้งค่ากระเป๋าไม่มีกล่องนี้แล้ว
  await page.click('#content .tabs button:has-text("ตั้งค่า")');
  ok("bag settings: starter box gone", !/ผู้เล่นใหม่/.test(await page.textContent("#pkb-page")) && !(await page.$("#bag-set-startMoney")));
  // หน้าต่างเลือกของ: ค้นหา / หมวด / Esc / เลือกแล้วยิง change
  await page.evaluate(() => { const d = document.createElement("div"); d.id = "pk-t"; d.innerHTML = window.PKItemPick.field("gone_id", 'id="pk-v"'); document.body.append(d); window.chg = 0; d.addEventListener("change", () => window.chg++); });
  ok("picker: deleted item is marked", /ไม่มีแล้ว/.test(await page.textContent("#pk-t")));
  await page.click("#pk-t button");
  const all = (await page.$$("[data-bagpk-id]")).length, label = await page.$eval("[data-bagpk-id] b", (e) => e.textContent), first = await page.$eval("[data-bagpk-id]", (e) => e.dataset.bagpkId);
  await page.fill(".bagpk-q", label); ok("picker: search by name", all > 1 && (await page.$$eval("[data-bagpk-id] b", (x) => x.map((y) => y.textContent))).every((t) => t.includes(label)));
  await page.fill(".bagpk-q", first.toUpperCase()); ok("picker: search by id", (await page.$$eval("[data-bagpk-id]", (x) => x.map((y) => y.dataset.bagpkId))).includes(first));
  await page.fill(".bagpk-q", "zzzz"); ok("picker: nothing found text", /ไม่เจอ/.test(await page.textContent(".bagpk-grid"))); await page.fill(".bagpk-q", "");
  const chip = await page.$$eval("[data-bagpk-cat]", (x) => x.map((y) => [y.dataset.bagpkCat, Number(y.querySelector("small").textContent)]));
  await page.click(`[data-bagpk-cat="${chip[1][0]}"]`); ok("picker: category button filters", (await page.$$("[data-bagpk-id]")).length === chip[1][1] && chip[0][1] === all, JSON.stringify(chip));
  await page.click('[data-bagpk-cat=""]');
  const closed0 = await page.evaluate(() => window.closed || 0); await page.keyboard.press("Escape");
  ok("picker: Esc closes only the picker", !(await page.$("#bagpk")) && (await page.evaluate(() => window.closed || 0)) === closed0);
  await page.click("#pk-t button"); await page.click(`[data-bagpk-id="${first}"]`);
  ok("picker: value set, change fired, button updated", (await page.$eval("#pk-v", (e) => e.value)) === first && (await page.evaluate(() => window.chg)) === 1 && (await page.textContent("#pk-t")).includes(label));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
