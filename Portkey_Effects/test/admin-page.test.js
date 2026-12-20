// เทสหน้า 🎬 ชุดเอฟเฟกต์ ในเมนู ADMIN (bridge + admin-ext.js จริง + dd.js ของ sixski-admin) กับเซิร์ฟจำลอง
// node Portkey_Effects/test/admin-page.test.js [ภาพ.png]
const { chromium } = require("playwright");
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, ".."), REPO = path.join(ROOT, "..");

function server() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pkfxui-"));
  const resDir = path.join(tmp, "resources", "Portkey_Effects");
  fs.mkdirSync(path.join(resDir, "server"), { recursive: true });
  fs.mkdirSync(path.join(resDir, "ui", "sounds"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  for (const f of fs.readdirSync(path.join(ROOT, "ui", "sounds"))) fs.copyFileSync(path.join(ROOT, "ui", "sounds", f), path.join(resDir, "ui", "sounds", f));
  const pages = [], events = [];
  const host = { registerPage: (d) => { pages.push(d); return true; }, can: () => true, log() {}, notify() {}, sidOf: (p) => p.id, menuKey: () => "home",
    pageEvent: (p, id, ev, d) => events.push([ev, d]), hold() { host.held = true; }, release() {}, refreshPage() {}, registerPerms() {}, unregisterPage() {} };
  const lib = { anims: [{ name: "ดื่ม", path: "/Game/A/Drink.Drink", cat: "กิน" }], props: [{ name: "ขวดยา", path: "/Game/P/Bottle.Bottle", cat: "ของ" }] };
  const bag = { library: () => lib, holdOf: () => ({}), equip() {}, items: () => [], registerEffect() {}, count: () => 0 };
  const p = { id: 7, nickname: "Admin", location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit() {}, clearProp() {} };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON,
    Events: { on() {}, onClient() {}, emit() {} }, Exports: { get: (r) => { if (r === "sixski-admin") return host; if (r === "Portkey_Bag") return bag; throw new Error("no"); }, register() {} },
    PlayerManager: { getAll: () => [p] } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  vm.runInContext("startUp();", ctx);
  const page = pages[0];
  return { host, state: () => page.state(p), act: (t, d) => { events.length = 0; const r = page.act(p, t, d); return { r, events: events.splice(0) }; }, run: (c) => vm.runInContext(c, ctx) };
}
const SHELL = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/sixski-admin/ui/style.css"><link rel="stylesheet" href="/Portkey_Effects/ui/sixski-bridge.css"></head><body style="background:#345">
<div id="app" class="app"><main><div id="content" class="content"></div></main></div>
<script>
  window.acts = [];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.SX = { esc, S: { page: "effects" }, toast: (m) => (window.toasts = (window.toasts || []).concat(m)),
    act: (id, t, d) => (window.acts.push([id, t, d]), window.srv(t, d).then((j) => { const o = JSON.parse(j); for (const [ev, x] of o.events) window.PAGE.event(ev, x); if (typeof o.r === "string") window.toasts = (window.toasts || []).concat(o.r); window.PAGE.data(o.state); })),
    registerPage: (id, def) => { window.PAGE = def; } };
  for (const ev of ["click", "input", "change", "keydown"]) document.getElementById("content").addEventListener(ev, (e) => window.PAGE && window.PAGE[ev] && window.PAGE[ev](e));
</script>
<script src="/Portkey_Effects/ui/sixski-bridge.js"></script><script src="/sixski-admin/ui/dd.js"></script></body></html>`;

(async () => {
  const S = server();
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1300, height: 860 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  await page.exposeFunction("srv", (t, d) => { const o = S.act(t, d); return JSON.stringify({ r: o.r, events: o.events, state: S.state() }); });
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/") return route.fulfill({ body: SHELL, contentType: "text/html" });
    const f = path.join(REPO, decodeURIComponent(u.pathname));
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : f.endsWith(".mp3") ? "audio/mpeg" : "application/javascript" });
  });
  await page.goto("http://sx.test/");
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  await page.waitForFunction(() => window.PAGE && window.PKFxAdmin);
  await page.evaluate((st) => { window.PAGE.data(st); document.getElementById("content").innerHTML = window.PAGE.render(); }, S.state());
  await page.waitForSelector("[data-sub]");
  const subs = await page.$$eval("[data-sub]", (x) => x.map((e) => e.textContent.trim()));
  ok("9 sub tabs: 7 kinds + 2 libraries", subs.length === 9 && subs.includes("📚 คลังเสียง") && subs.includes("📚 คลังเอฟเฟกต์"), subs.join(" | "));
  await page.click('[data-sub="fxlib:anim"]');
  await page.click("[data-fx-new]");
  ok("new anim set: one step with ✋ ✨ 🔊 row", !!(await page.$('[data-fx-f="0:prop"]')) && !!(await page.$('[data-fx-f="0:fx"]')) && !!(await page.$('[data-fx-f="0:snd"]')));
  await page.selectOption('[data-fx-f="0:clip"]', "/Game/A/Drink.Drink");
  await page.selectOption('[data-fx-f="0:prop"]', "/Game/P/Bottle.Bottle");
  ok("pick prop: hand select appears", !!(await page.$('[data-fx-f="0:hand"]')));
  await page.selectOption('[data-fx-f="0:hand"]', "l");
  await page.selectOption('[data-fx-f="0:snd"]', "pop.mp3");
  ok("pick sound: volume + listen", !!(await page.$('[data-fx-f="0:vol"]')) && !!(await page.$("[data-fx-hears]")));
  ok("auto name = ท่า + ของ", (await page.inputValue('[data-fx-s="name"]')) === "ดื่ม + ขวดยา");
  // dropdown ของ sixski-admin เปิดได้ในหน้านี้
  await page.click('[data-fx-f="0:prop"]');
  ok("sixski-admin dropdown opens on this page", await page.evaluate(() => window.SXdd && window.SXdd.isOpen()));
  await page.keyboard.press("Escape");
  await page.click("[data-fx-save]");
  await page.waitForTimeout(250);
  const saved = S.run("data.anim[data.anim.length-1]");
  ok("saved to server with step extras", saved && saved.name === "ดื่ม + ขวดยา" && saved.items[0].prop === "/Game/P/Bottle.Bottle" && saved.items[0].hand === "l" && saved.items[0].snd === "pop.mp3", JSON.stringify(saved));
  await page.click("[data-fx-try]");
  await page.waitForTimeout(150);
  ok("▶ ลอง: menu shrinks to side panel, setTry sent", !!(await page.$("#pkf-shrink")) && (await page.evaluate(() => window.acts.some((a) => a[1] === "setTry"))));
  await page.keyboard.press("Escape");
  ok("Esc: back to full menu, stopTry sent", !(await page.$("#pkf-shrink")) && (await page.evaluate(() => window.acts.some((a) => a[1] === "stopTry"))));
  // ---- v2.1.0 🧩 ชุดรวม: 📚 จากคลัง + ▶ ลองทีละส่วน ----
  await page.evaluate(() => { window.played = []; window.Audio = function (src) { window.played.push(src); return { play: () => Promise.resolve(), pause() {}, volume: 1 }; }; });
  await page.click('[data-sub="fxlib:combo"]');
  await page.click("[data-fx-new]");
  const groups = await page.$eval('[data-fx-f="0:id"]', (s) => [...s.querySelectorAll("optgroup")].map((g) => g.label));
  ok("combo part list: ชุดที่สร้างไว้ + 📚 จากคลัง", groups.includes("ชุดที่สร้างไว้") && groups.includes("📚 จากคลัง"), groups.join(","));
  await page.selectOption('[data-fx-f="0:id"]', "lib:pop.mp3"); await page.waitForTimeout(150);
  ok("pick library sound: plays in menu, no game try", (await page.evaluate(() => window.played.some((x) => /pop\.mp3$/.test(x)))) && !(await page.evaluate(() => window.acts.slice(-1)[0][1] === "setTry")));
  ok("▶ button on the row", !!(await page.$('[data-fx-ctry="0"]')));
  await page.selectOption('[data-fx-f="0:k"]', "anim"); await page.waitForTimeout(150);
  ok("anim part lists library anims", await page.$eval('[data-fx-f="0:id"]', (s) => [...s.options].some((o) => o.value === "lib:/Game/A/Drink.Drink")));
  const nTry = await page.evaluate(() => window.acts.filter((a) => a[1] === "setTry").length);
  await page.$eval('[data-fx-f="0:id"]', (el) => el.scrollIntoView({ block: "center" })); await page.waitForTimeout(150);
  await page.$eval('[data-fx-f="0:id"]', (el) => el.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }))); await page.waitForTimeout(100);
  await page.keyboard.press("ArrowDown"); await page.waitForTimeout(250);
  const lastTry = await page.evaluate(() => window.acts.filter((a) => a[1] === "setTry").pop());
  ok("↓ in list = tries that part right away, menu not shrunk", (await page.evaluate(() => window.acts.filter((a) => a[1] === "setTry").length)) > nTry && lastTry[2].kind === "combo" && lastTry[2].set.items.length === 1 && !(await page.$("#pkf-shrink")), JSON.stringify(lastTry));
  ok("list stays open after ↓", await page.evaluate(() => window.SXdd.isOpen()));
  await page.keyboard.press("Enter"); await page.waitForTimeout(150);
  await page.selectOption('[data-fx-f="0:id"]', "lib:/Game/A/Drink.Drink"); await page.waitForTimeout(150);
  const nT = await page.evaluate(() => window.acts.length);
  await page.$eval('[data-fx-ctry="0"]', (b) => b.click()); await page.waitForTimeout(150);
  ok("▶ on row: shrinks menu + setTry that part", !!(await page.$("#pkf-shrink")) && (await page.evaluate((n) => window.acts.slice(n).some((a) => a[1] === "setTry" && a[2].set.items[0].id === "lib:/Game/A/Drink.Drink"), nT)));
  await page.keyboard.press("Escape"); await page.waitForTimeout(100);
  const picked = await page.$eval('[data-fx-f="0:id"]', (s) => s.value);
  await page.click("[data-fx-save]"); await page.waitForTimeout(250);
  ok("save combo with library part", S.run("data.combo[data.combo.length-1].items[0].id") === picked && picked.startsWith("lib:"), picked);
  // v2.1.1 ✋ ของในมือจากคลัง: ช่องเลือกมือ
  await page.click('[data-sub="fxlib:combo"]'); await page.click("[data-fx-new]"); await page.waitForTimeout(100);
  ok("no hand select for non-hand rows", !(await page.$('[data-fx-f="0:hand"]')));
  await page.selectOption('[data-fx-f="0:k"]', "hand"); await page.waitForTimeout(150);
  await page.selectOption('[data-fx-f="0:id"]', "lib:/Game/P/Bottle.Bottle"); await page.waitForTimeout(150);
  const hopts = await page.$eval('[data-fx-f="0:hand"]', (s) => [...s.options].map((o) => o.value + "=" + o.textContent));
  ok("lib prop row: hand select ตามคลัง/ขวา/ซ้าย/สองมือ, default ตามคลัง", hopts.length === 4 && hopts[0] === "=ตามคลัง" && (await page.$eval('[data-fx-f="0:hand"]', (s) => s.value)) === "", hopts.join(","));
  await page.selectOption('[data-fx-f="0:hand"]', "l"); await page.waitForTimeout(150);
  const nH = await page.evaluate(() => window.acts.length);
  await page.$eval('[data-fx-ctry="0"]', (b) => b.click()); await page.waitForTimeout(150);
  ok("▶ sends chosen hand", await page.evaluate((n) => window.acts.slice(n).some((a) => a[1] === "setTry" && a[2].set.items[0].hand === "l"), nH));
  await page.keyboard.press("Escape"); await page.waitForTimeout(100);
  await page.click("[data-fx-save]"); await page.waitForTimeout(250);
  ok("save keeps hand l", S.run("data.combo[data.combo.length-1].items[0].hand") === "l", S.run("JSON.stringify(data.combo[data.combo.length-1].items[0])"));
  await page.click('[data-sub="fxlib:anim"]'); await page.waitForTimeout(100);
  await page.click("[data-fx-game]");
  await page.waitForTimeout(150);
  ok("🎛️ ตั้งค่าในเกม: editStart + __mini (menu closed)", (await page.evaluate(() => window.acts.map((a) => a[1]).join(","))).includes("editStart") && (await page.evaluate(() => window.acts.some((a) => a[1] === "__mini"))) && S.host.held === true);
  await page.click('[data-sub="fxlib:fxsnd"]');
  ok("📚 คลังเสียง lists sounds", (await page.$$("[data-fxl-hear]")).length >= 7);
  if (process.argv[2]) { await page.click('[data-sub="fxlib:anim"]'); await page.waitForTimeout(100); await page.screenshot({ path: process.argv[2] }); }
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
