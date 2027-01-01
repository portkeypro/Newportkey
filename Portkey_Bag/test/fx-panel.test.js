// เทสหน้า ADMIN › 🎒 กระเป๋า v2.2.0 (ผล กิน/ดื่ม/มานา + แผงหดตอนลองทั้งคำสั่ง): node Portkey_Bag/test/fx-panel.test.js [ภาพ.png]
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
  state.ext.fxReady = { needs: true, mana: false };
  await page.evaluate((st) => { window.PAGE.data(st); document.getElementById("content").innerHTML = window.PAGE.render(); }, state);
  await page.waitForFunction(() => document.querySelector("#content .tabs"));
  await page.click('#content .tabs button:has-text("ไอเท็ม")');
  const firstId = Object.keys(state.ext.catalog)[0];
  await page.click('[data-sub="items:item"]').catch(async () => { const subs = await page.$$eval("[data-sub]", (x) => x.map((y) => y.dataset.sub)); await page.click(`[data-sub="${subs.find((s) => s.endsWith(":item"))}"]`); });
  await page.waitForSelector("#bag-iq");
  await page.fill("#bag-iq", firstId);
  await page.keyboard.press("Enter");
  await page.waitForSelector("[data-bag-cmdadd]");
  await page.click("[data-bag-cmdadd]");
  const addOpts = await page.$$eval("[data-bag-addfx] option", (x) => x.map((o) => o.textContent.trim()));
  ok("add-effect menu order: ท่าทาง กิน ดื่ม พลังงาน ฮีล มานา แก้พิษ ให้ไอเท็ม…", JSON.stringify(addOpts.slice(1, 9)) === JSON.stringify(["🎬 ท่าทาง + ของในมือ", "🍗 กิน (หลอดอาหาร)", "🥤 ดื่ม (หลอดน้ำ)", "⚡ พลังงาน (หลอดพลังงาน)", "❤️ ฮีล (เลือด)", "🔮 มานา", "🌿 แก้พิษ", "🎁 ให้ไอเท็ม"]), JSON.stringify(addOpts));
  for (const t of ["anim", "anim", "eat", "mana", "give"]) await page.selectOption("[data-bag-addfx]", t);
  const rows = await page.$$eval(".fx", (x) => x.map((r) => r.textContent.replace(/\s+/g, " ")));
  ok("eat row: amount + unit", /กิน \(หลอดอาหาร\).*อาหาร \(ติดลบ = ลด\)/.test(rows[2]) && !/ยังไม่ได้เปิด/.test(rows[2]), rows[2]);
  ok("mana row warns sixski-hud is off", /sixski-hud ยังไม่ได้เปิด/.test(rows[3]), rows[3]);
  await page.fill('[data-bag-ef="2:amount"]', "35");
  const anims = state.ext.library.anims, props = state.ext.library.props;
  await page.selectOption('[data-bag-ef="0:clip"]', anims[0].path);
  await page.evaluate(() => { window.acts.length = 0; });
  await page.click("[data-bag-trycmd]");
  ok("try whole command: menu hidden, wide panel", (await page.$eval("#app", (e) => getComputedStyle(e).visibility)) === "hidden" && (await page.$eval("#pkb-shrink", (e) => e.className)) === "wide");
  ok("panel has clip / prop / seconds for both anim effects", (await page.$$("#pkb-shrink [data-bag-pf$=':clip']")).length === 2 && (await page.$$("#pkb-shrink [data-bag-pf$=':prop']")).length === 2 && (await page.$$("#pkb-shrink [data-bag-pf$=':seconds']")).length === 2);
  ok("panel shows current clip", (await page.$eval('#pkb-shrink [data-bag-pf="0:clip"]', (s) => s.value)) === anims[0].path);
  ok("plays the anim straight away", await page.evaluate((k) => window.acts.some((a) => a[0] === "preview" && a[1].clips[0] === k), anims[0].path));
  const other = await page.textContent("#pkb-shrink");
  ok("panel says other effects do not run", /ผลอื่นไม่ทำงานตอนลอง: .*กิน.*มานา.*ให้ไอเท็ม/.test(other), other.replace(/\s+/g, " "));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await page.evaluate(() => { window.acts.length = 0; });
  await page.selectOption('#pkb-shrink [data-bag-pf="0:clip"]', anims[2].path);
  ok("change clip in panel: plays it now", await page.evaluate((k) => window.acts.some((a) => a[0] === "preview" && a[1].clips[0] === k), anims[2].path));
  await page.selectOption('#pkb-shrink [data-bag-pf="0:prop"]', props[0].path);
  ok("change prop in panel: plays with prop", await page.evaluate((k) => window.acts.some((a) => a[0] === "preview" && a[1].prop === k), props[0].path));
  await page.fill('#pkb-shrink [data-bag-pf="0:seconds"]', "7");
  ok("typing in panel does not stop the preview (keys go to the box)", !!(await page.$("#pkb-shrink")) && !(await page.evaluate(() => window.closed)));
  await page.evaluate(() => { window.acts.length = 0; });
  await page.click('#pkb-shrink [data-bag-pplay="0"]');
  const pv = await page.evaluate(() => window.acts.filter((a) => a[0] === "preview").pop());
  ok("▶ ลอง uses the new values", pv && pv[1].clips[0] === anims[2].path && pv[1].prop === props[0].path && pv[1].seconds === 7, JSON.stringify(pv));
  ok("panel stays (does not time out)", !!(await page.$("#pkb-shrink")));
  await page.click('#pkb-shrink [data-pkb-shrink="stop"]');
  ok("✓ เสร็จ: preview stopped, full menu back", (await page.evaluate(() => window.acts.some((a) => a[0] === "previewStop"))) && !(await page.$("#pkb-shrink")) && (await page.$eval("#app", (e) => getComputedStyle(e).visibility)) === "visible");
  ok("changes from the panel are in the command editor", (await page.$eval('[data-bag-ef="0:clip"]', (s) => s.value)) === anims[2].path && (await page.$eval('[data-bag-ef="0:prop"]', (s) => s.value)) === props[0].path && (await page.$eval('[data-bag-ef="0:seconds"]', (s) => s.value)) === "7");
  ok("eat amount kept", (await page.$eval('[data-bag-ef="2:amount"]', (s) => s.value)) === "35");
  // บันทึก -> ส่งค่าไปเซิร์ฟครบ
  await page.evaluate(() => { window.acts.length = 0; });
  await page.click("[data-bag-saveitem]");
  const sv = await page.evaluate(() => window.acts.find((a) => a[0] === "itemSave"));
  const fx = sv && (sv[1].cmds.find((c) => c.effects && c.effects.length >= 4) || {}).effects;
  if (!fx) console.log(JSON.stringify(sv && sv[1].cmds));
  ok("save sends eat 35 + mana + new anim", fx && fx[2].type === "eat" && fx[2].amount === 35 && fx[3].type === "mana" && fx[0].clips[0] === anims[2].path && fx[0].seconds === 7, JSON.stringify(fx));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
