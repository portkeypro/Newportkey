// เทสแผงไล่ดู v2.3.0 (เลือกจากรายการ · หมวด · ค้นหา · ⭐ เก็บเข้าคลัง ในแผง): node Portkey_Bag/test/browse-panel.test.js [ภาพ.png]
// เซิร์ฟจำลอง (vm) ตอบ libSearch / libAdd จริง · หน้า = sixski-bridge.js + admin-ext.js จริง
const { chromium } = require("playwright");
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");

function server() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bagbr-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.mkdirSync(path.join(resDir, "gamedata"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  for (const f of ["items.json", "library.json"]) fs.copyFileSync(path.join(ROOT, "defaults", f), path.join(resDir, "defaults", f));
  for (const f of ["anims.tsv", "props.tsv"]) fs.copyFileSync(path.join(ROOT, "gamedata", f), path.join(resDir, "gamedata", f));
  const pages = [], events = [];
  const host = { registerPage: (d) => { pages.push(d); return true; }, can: () => true, log() {}, notify() {}, sidOf: (p) => p.id, findPlayer: () => null, outranks: () => true,
    pageEvent: (p, id, ev, d) => events.push([ev, d]), release() {}, hold() {}, refreshPage() {}, registerPerms() {}, menuKey: () => "home" };
  const p = { id: 7, nickname: "Admin", accountId: "a7", location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit() {}, clearProp() {} };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON,
    Events: { on() {}, onClient() {}, emit() {} }, Exports: { get: (r) => { if (r !== "sixski-admin") throw new Error("no"); return host; }, register() {} },
    PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  vm.runInContext(`startUp();`, ctx);
  const page = pages[0];
  return { state: () => page.state(p), act: (t, d) => { events.length = 0; const r = page.act(p, t, d); return { r, events: events.splice(0) }; }, run: (c) => vm.runInContext(c, ctx) };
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
  const S = server();
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); if (process.env.DBG) console.log("C", m.text()); });
  // ส่ง act ไปเซิร์ฟจำลองแล้วคืน event + state ใหม่ (แบบที่ sixski-admin ทำ)
  await page.exposeFunction("srv", (t, d) => { const out = S.act(t, d); return JSON.stringify({ r: out.r, events: out.events, state: S.state() }); });
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/") return route.fulfill({ body: SHELL.replace("window.acts.push([t, d])", "(window.acts.push([t, d]), window.srv(t, d).then((j) => { const o = JSON.parse(j); for (const [ev, x] of o.events) window.PAGE.event(ev, x); if (typeof o.r === 'string') window.toasts = (window.toasts || []).concat(o.r); window.PAGE.data(o.state); }))"), contentType: "text/html" });
    const f = path.join(ROOT, u.pathname.replace(/^\/Portkey_Bag\//, ""));
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : "application/javascript" });
  });
  await page.goto("http://sx.test/");
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  await page.waitForFunction(() => window.PKAdmin && window.PAGE);
  await page.evaluate((st) => { window.PAGE.data(st); document.getElementById("content").innerHTML = window.PAGE.render(); }, S.state());
  const settle = () => page.waitForTimeout(150);
  const lastPv = () => page.evaluate(() => (window.acts.filter((a) => a[0] === "preview").pop() || [])[1]);
  await page.click('#content .tabs button:has-text("ค้นหาคลัง")');
  await page.waitForSelector("[data-bag-try]");
  const lib = S.state().ext.library.anims;
  // ---- คลังของเรา ----
  await page.click(`[data-bag-try="${lib[0].path}"]`);
  ok("panel has category / search / item list", !!(await page.$("#pkb-shrink [data-bag-brcat]")) && !!(await page.$("#pkb-shrink [data-bag-brq]")) && (await page.$$("#pkb-shrink [data-bag-brsel] option")).length === lib.length);
  ok("item already in library: ✓ shown, no save box", /อยู่ในคลังแล้ว/.test(await page.textContent("#pkb-shrink")) && !(await page.$("#pkb-shrink [data-bag-brname]")));
  await page.selectOption("#pkb-shrink [data-bag-brsel]", "5");
  ok("pick from list: plays that one", (await lastPv()).clips[0] === lib[5].path && /^6 \//.test(await page.textContent("#pkb-shrink .i:not(:first-child)").catch(() => "")) || (await page.textContent("#pkb-shrink")).includes(`6 / ${lib.length}`));
  const cat = lib[10].cat;
  await page.selectOption("#pkb-shrink [data-bag-brcat]", cat);
  const inCat = lib.filter((x) => x.cat === cat);
  if (process.env.DBG) console.log(await page.evaluate(() => ({ shr: !!document.getElementById("pkb-shrink"), cls: document.documentElement.className, acts: window.acts.slice(-6).map((a) => a[0]), toasts: window.toasts })));
  ok("change category: list = that category only", (await page.$$("#pkb-shrink [data-bag-brsel] option")).length === inCat.length && (await lastPv()).clips[0] === inCat[0].path, `${inCat.length}`);
  await page.selectOption("#pkb-shrink [data-bag-brcat]", "");
  await page.fill("#pkb-shrink [data-bag-brq]", "zzzz-nothing");
  await page.press("#pkb-shrink [data-bag-brq]", "Enter");
  await settle();
  ok("search with no hits: toast, panel stays", !!(await page.$("#pkb-shrink")) && (await page.evaluate(() => (window.toasts || []).some((t) => /ไม่เจอ/.test(t)))));
  await page.fill("#pkb-shrink [data-bag-brq]", lib[3].name);
  await page.press("#pkb-shrink [data-bag-brq]", "Enter");
  await settle();
  ok("search in panel: list filtered", (await page.$$eval("#pkb-shrink [data-bag-brsel] option", (x) => x.map((o) => o.textContent))).includes(lib[3].name) && (await page.$$("#pkb-shrink [data-bag-brsel] option")).length < lib.length);
  await page.keyboard.press("Escape");
  ok("Esc: back to menu", !(await page.$("#pkb-shrink")));
  // ---- ค้นจากไฟล์เกม ----
  await page.fill("#bag-lq", "");
  await page.click('[data-bag-libmode="game"]');
  await settle();
  await page.waitForSelector("[data-bag-try]");
  const firstGame = await page.$eval("[data-bag-try]", (x) => x.dataset.bagTry);
  await page.click(`[data-bag-try="${firstGame}"]`);
  await settle();
  const total = S.run("game.anims.length");
  ok("game list: panel says it is a page of a big list", (await page.textContent("#pkb-shrink")).includes(`จาก ${total.toLocaleString()}`), await page.textContent("#pkb-shrink"));
  const curKey = (await lastPv()).clips[0];
  const inLibNow = S.run(`library.anims.some((x) => x.path === ${JSON.stringify(curKey)})`);
  if (inLibNow) { await page.keyboard.press("ArrowRight"); await settle(); }
  const key = (await lastPv()).clips[0];
  ok("not in library: name box + ⭐ เก็บ", !!(await page.$("#pkb-shrink [data-bag-brname]")) && !!(await page.$("#pkb-shrink [data-bag-brsave]")));
  await page.click("#pkb-shrink [data-bag-brsave]");
  ok("save without a name: asks for a name", (await page.evaluate(() => window.toasts.pop())) === "ตั้งชื่อไทยก่อนเก็บ");
  await page.fill("#pkb-shrink [data-bag-brname]", "ท่าทดสอบ");
  await page.keyboard.press("ArrowRight").catch(() => {});
  ok("typing in name box does not move to next item", (await lastPv()).clips[0] === key);
  await page.click("#pkb-shrink [data-bag-brsave]");
  await settle();
  ok("saved to server library with that name", S.run(`library.anims.some((x) => x.path === ${JSON.stringify(key)} && x.name === "ท่าทดสอบ")`));
  ok("panel now shows ✓ อยู่ในคลังแล้ว", /อยู่ในคลังแล้ว/.test(await page.textContent("#pkb-shrink")));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  const cats = S.state().ext.gameCats.anims;
  await page.selectOption("#pkb-shrink [data-bag-brcat]", cats[0]);
  await settle();
  const want = S.run(`game.anims.filter((x) => x.cat === ${JSON.stringify(cats[0])}).length`);
  ok("game category change: new search, panel restarted", (await page.textContent("#pkb-shrink")).includes(`จาก ${want.toLocaleString()}`) || (await page.$$("#pkb-shrink [data-bag-brsel] option")).length === want, `${want}`);
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
