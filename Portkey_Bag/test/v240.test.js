// เทส v2.4.0 แผงไล่ดูของในมือ: ท่าถือตั้งต้น · แถบปรับการถือ · เก็บพร้อมตำแหน่ง · ลูกศรใน dropdown (dd.js ของ sixski-admin 1.9.15): node Portkey_Bag/test/v240.test.js [ภาพ.png]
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
  const p = { id: 7, nickname: "Admin", accountId: "a7", location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit() {}, clearProp() { this.props = []; }, equipProp(prop, o) { (this.props = this.props || []).push([prop, o]); (this.equips = this.equips || []).push([prop, o]); } };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {}, Date, Math, JSON,
    Events: { on() {}, onClient() {}, emit() {} }, Exports: { get: (r) => { if (r !== "sixski-admin") throw new Error("no"); return host; }, register() {} },
    PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  vm.runInContext(`startUp();`, ctx);
  const page = pages[0];
  return { p, state: () => page.state(p), act: (t, d) => { events.length = 0; const r = page.act(p, t, d); return { r, events: events.splice(0) }; }, run: (c) => vm.runInContext(c, ctx) };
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
<script src="/Portkey_Bag/ui/sixski-bridge.js"></script><script src="/sixski-admin/ui/dd.js"></script><link rel="stylesheet" href="/sixski-admin/ui/style.css"></body></html>`;


(async () => {
  const S = server();
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  await page.exposeFunction("srv", (t, d) => { const out = S.act(t, d); window_events.push(...out.events); return JSON.stringify({ r: out.r, events: out.events, state: S.state() }); });
  const window_events = [];
  await page.route("http://sx.test/**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === "/") return route.fulfill({ body: SHELL.replace("window.acts.push([t, d])", "(window.acts.push([t, d]), window.srv(t, d).then((j) => { const o = JSON.parse(j); for (const [ev, x] of o.events) window.PAGE.event(ev, x); if (typeof o.r === 'string') window.toasts = (window.toasts || []).concat(o.r); window.PAGE.data(o.state); }))"), contentType: "text/html" });
    const f = u.pathname.startsWith("/sixski-admin/") ? path.join(ROOT, "..", u.pathname) : path.join(ROOT, u.pathname.replace(/^\/Portkey_Bag\//, ""));
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".css") ? "text/css" : "application/javascript" });
  });
  await page.goto("http://sx.test/");
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  await page.waitForFunction(() => window.PKAdmin && window.PAGE && window.SXdd);
  await page.evaluate((st) => { window.PAGE.data(st); document.getElementById("content").innerHTML = window.PAGE.render(); }, S.state());
  const settle = (ms) => page.waitForTimeout(ms || 200);
  const pvs = () => page.evaluate(() => window.acts.filter((a) => a[0] === "preview").map((a) => a[1]));
  const lastPv = async () => (await pvs()).pop();
  const DEF = S.run("DEFAULT_HOLD_POSE");
  ok("default hold pose is a real game anim", S.run(`game.anims.some((x) => x.path === ${JSON.stringify(DEF)})`));

  // ---- server: ท่าถือตั้งต้น / ถือใหม่อย่างเดียว ----
  const prop0 = S.run("game.props[0].path");
  let o = S.act("preview", { prop: prop0, seconds: 5 });
  const pv = o.events.length ? null : null; void pv;
  ok("server: prop with no pose anywhere -> plays default hold pose", JSON.stringify(S.p.lastEmit || "").length >= 0 && S.run(`(() => { let got; const p = PlayerManager.getAll()[0]; p.emit = (e, d) => { if (e === "pkbag:preview") got = JSON.parse(d); }; extActions.preview(p, { prop: ${JSON.stringify(prop0)}, seconds: 5 }); return got && got.clips[0]; })()`) === DEF);
  S.run(`settings.holdPose = ${JSON.stringify(S.run("game.anims[5].path"))}`);
  ok("server: 🖐️ ท่าถือเริ่มต้น still wins over default", S.run(`(() => { let got; const p = PlayerManager.getAll()[0]; p.emit = (e, d) => { if (e === "pkbag:preview") got = JSON.parse(d); }; extActions.preview(p, { prop: ${JSON.stringify(prop0)}, seconds: 5 }); return got && got.clips[0]; })()`) === S.run("game.anims[5].path"));
  S.run(`settings.holdPose = ""`);
  ok("server: reequip outside browse is ignored (normal preview)", S.run(`(() => { let n = 0; const p = PlayerManager.getAll()[0]; p.emit = (e) => { if (e === "pkbag:preview") n++; }; extActions.preview(p, { prop: ${JSON.stringify(prop0)}, reequip: true }); return n; })()`) === 1);
  ok("server: reequip while browsing = hold again, no new anim", S.run(`(() => { let n = 0; const p = PlayerManager.getAll()[0]; p.emit = (e) => { if (e === "pkbag:preview") n++; }; extActions.preview(p, { prop: ${JSON.stringify(prop0)}, browse: true }); n = 0; p.equips = []; extActions.preview(p, { prop: ${JSON.stringify(prop0)}, browse: true, reequip: true, hold: { hand: "l", scale: 2, ox: 3, oy: 0, rp: 45, ry: 0 } }); return n === 0 && p.equips.length === 1 && p.equips[0][1].offset.scale === 2 && p.equips[0][1].offset.pitch === 45 && p.equips[0][1].offset.x === 3; })()`));
  S.run(`extActions.previewStop(PlayerManager.getAll()[0])`);

  // ---- แผงไล่ดูของในมือ (ไฟล์เกม) ----
  await page.click('#content .tabs button:has-text("ค้นหาคลัง")');
  await page.click('#content [data-sub="props"], #content button:has-text("ของในมือ")').catch(() => {});
  await page.waitForSelector("[data-bag-libmode]");
  await page.click('[data-bag-libmode="game"]'); await settle();
  await page.waitForSelector("[data-bag-try]");
  let k = await page.$eval("[data-bag-try]", (x) => x.dataset.bagTry);
  await page.click(`[data-bag-try="${k}"]`); await settle();
  ok("browse prop: panel has hand / pose / 7 sliders", !!(await page.$("#pkb-shrink [data-bag-brhand]")) && !!(await page.$("#pkb-shrink [data-bag-brpose]")) && (await page.$$("#pkb-shrink input[type=range][data-bag-brh]")).length === 7);
  let p1 = await lastPv();
  ok("browse prop: sends prop + hold, no pose -> server fills default", p1.prop === k && p1.hold && !p1.clips);
  const slider = await page.$('#pkb-shrink [data-bag-brh="rp"]');
  await page.$eval('#pkb-shrink [data-bag-brh="rp"]', (el) => { el.value = "90"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.$eval('#pkb-shrink [data-bag-brh="ox"]', (el) => { el.value = "12.5"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await settle(400);
  p1 = await lastPv();
  ok("drag sliders: reequip with new values (throttled, latest wins)", p1.reequip === true && p1.hold.rp === 90 && p1.hold.ox === 12.5, JSON.stringify(p1));
  ok("slider label shows value", (await page.textContent('#pkb-shrink [data-bag-brhv="rp"]')) === "90°");
  ok("panel not redrawn by data while dragging (same slider element)", await slider.evaluate((el) => document.body.contains(el)));
  await page.dblclick('#pkb-shrink [data-bag-brh="rp"]'); await settle(300);
  ok("double-click slider -> back to 0", (await page.$eval('#pkb-shrink [data-bag-brh="rp"]', (x) => x.value)) === "0" && (await lastPv()).hold.rp === 0);
  await page.selectOption("#pkb-shrink [data-bag-brhand]", "b"); await settle(300);
  ok("two hands: hold has l2 mirror", (await lastPv()).hold.hand === "b" && (await lastPv()).hold.l2.ox === 12.5);
  await page.selectOption("#pkb-shrink [data-bag-brhand]", "l"); await settle(300);
  const pose = S.state().ext.library.anims[2].path;
  await page.selectOption("#pkb-shrink [data-bag-brpose]", pose); await settle();
  p1 = await lastPv();
  ok("pick hold pose: plays it, keeps adjusted values", p1.clips && p1.clips[0] === pose && p1.hold.ox === 12.5 && p1.hold.hand === "l");
  // ข้ามชิ้นที่อยู่ในคลังแล้ว
  if (S.run(`library.props.some((x) => x.path === ${JSON.stringify(k)})`)) { await page.keyboard.press("ArrowRight"); await settle(); k = (await lastPv()).prop; }
  else { await page.fill("#pkb-shrink [data-bag-brname]", "แก้วทดสอบ"); }
  if (!(await page.$("#pkb-shrink [data-bag-brname]"))) throw new Error("no name box");
  await page.fill("#pkb-shrink [data-bag-brname]", "แก้วทดสอบ");
  // ชิ้นใหม่ = ค่ากลับเป็นค่าตั้งต้น ถ้าเพิ่งข้าม; ตั้งใหม่ให้แน่
  await page.$eval('#pkb-shrink [data-bag-brh="oy"]', (el) => { el.value = "-7"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.$eval('#pkb-shrink [data-bag-brh="scale"]', (el) => { el.value = "1.5"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.click("#pkb-shrink [data-bag-brsave]"); await settle(300);
  const ent = S.run(`library.props.find((x) => x.path === ${JSON.stringify(k)})`);
  ok("⭐ เก็บ: saved with hold values", ent && ent.name === "แก้วทดสอบ" && ent.hold && ent.hold.oy === -7 && ent.hold.scale === 1.5, JSON.stringify(ent));
  ok("panel shows ✓ + 💾 บันทึกตำแหน่ง", /อยู่ในคลังแล้ว/.test(await page.textContent("#pkb-shrink")) && !!(await page.$("#pkb-shrink [data-bag-brsavehold]")));
  await page.$eval('#pkb-shrink [data-bag-brh="ry"]', (el) => { el.value = "-30"; el.dispatchEvent(new Event("input", { bubbles: true })); });
  await page.click("#pkb-shrink [data-bag-brsavehold]"); await settle(300);
  ok("💾 บันทึกตำแหน่ง updates library", S.run(`library.props.find((x) => x.path === ${JSON.stringify(k)}).hold.ry`) === -30);
  await page.keyboard.press("ArrowRight"); await settle();
  ok("next item: sliders reset to defaults", (await page.$eval('#pkb-shrink [data-bag-brh="oy"]', (x) => x.value)) === "0" && (await page.$eval('#pkb-shrink [data-bag-brh="scale"]', (x) => x.value)) === "1");
  await page.keyboard.press("ArrowLeft"); await settle();
  ok("back to saved item: its saved values load", (await page.$eval('#pkb-shrink [data-bag-brh="ry"]', (x) => x.value)) === "-30" && (await lastPv()).hold.ry === -30);
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });

  // ---- ลูกศรใน dropdown รายการ ----
  const before = (await lastPv()).prop;
  await page.click("#pkb-shrink [data-bag-brsel]"); await settle();
  ok("dropdown opens", await page.evaluate(() => window.SXdd.isOpen()));
  await page.keyboard.press("ArrowDown"); await settle();
  const after1 = (await lastPv()).prop;
  ok("↓ in list = plays next item right away", after1 !== before, `${before} ${after1}`);
  ok("list stays open after ↓", await page.evaluate(() => window.SXdd.isOpen()));
  await page.keyboard.press("ArrowDown"); await settle();
  const after2 = (await lastPv()).prop;
  ok("↓ again works on redrawn panel", after2 !== after1 && await page.evaluate(() => window.SXdd.isOpen()));
  await page.keyboard.press("Enter"); await settle();
  ok("Enter closes list, keeps item", !(await page.evaluate(() => window.SXdd.isOpen())) && (await lastPv()).prop === after2 && !!(await page.$("#pkb-shrink")));
  await page.focus("#pkb-shrink [data-bag-brsel]");
  await page.keyboard.press("ArrowRight"); await settle();
  ok("→ with list box focused still goes to next item", (await lastPv()).prop !== after2);
  await page.keyboard.press("Escape"); await settle();
  ok("Esc ends browse", !(await page.$("#pkb-shrink")));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`\n${pass} passed, ${fail} failed`);
  await b.close(); process.exit(fail ? 1 : 0);
})();
