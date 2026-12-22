// เทสหน้ากระเป๋าหนังแบบใหม่ (Playwright) v2.0.0: node Portkey_Bag/test/bag-ui.test.js [ภาพ.png]
// ข้อมูลกระเป๋าเอาจากเซิร์ฟจำลอง (vm) · เช็กว่ารูปหนังกระเป๋าใน ui/skin โหลดขึ้นจริง (ย้ายจาก ui/img/bag ที่ update-all ข้าม)
const { chromium } = require("playwright");
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
function bagData(house) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bagu-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const out = [];
  const p = { id: 1, nickname: "P", accountId: "a1", house, location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit: (e, d) => out.push([e, JSON.parse(d)]) };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { f(); return 0; }, clearTimeout() {}, Date, Math, JSON,
    Events: { on() {}, onClient() {}, emit() {} }, Exports: { get: () => { throw new Error("no"); }, register() {} },
    PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  vm.runInContext(`settings.bagTone = "house"; save("settings");`, ctx);
  const a = vm.runInContext(`acct`, ctx)(p); a.items = { water: 3, rice: 1 }; a.money = 1234567; a.galleon = 5;
  vm.runInContext(`openBag`, ctx)(p);
  return out.find((e) => e[0] === "pkbag:ui")[1].data;
}
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = [], bad = []; page.on("pageerror", (e) => errs.push(e.message));
  page.on("requestfailed", (r) => bad.push(r.url())); page.on("response", (r) => { if (r.status() >= 400) bad.push(r.url()); });
  await page.addInitScript(() => { window.callEvent = () => {}; });
  await page.goto("file://" + path.join(ROOT, "ui", "bag.html"));
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };
  const send = (n, d) => page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: JSON.stringify(d) })), [n, d]);
  await send("pk:boot", { closeKey: "f5", openAnim: false, pos: null });
  const data = bagData("Slytherin");
  ok("server says house = slytherin", data.house === "slytherin", data.house);
  await send("pk:data", data);
  await page.waitForTimeout(600);
  ok("bag background = house colour", (await page.getAttribute("#bg", "src")).includes("skin/bg-house-slytherin.webp"));
  const broken = await page.$$eval("img", (x) => x.filter((i) => i.getAttribute("src") && i.getAttribute("src").includes("skin/") && !(i.complete && i.naturalWidth > 0)).map((i) => i.getAttribute("src")));
  ok("all skin pictures load", broken.length === 0, broken.join(", "));
  ok("no 404 for skin files", !bad.some((u) => u.includes("/skin/")), bad.join(", "));
  ok("items shown", (await page.textContent("body")).includes("น้ำ") || (await page.$$(".cell img, .cell .ic")).length > 0);
  const qs = await page.$$eval(".cell .q", (x) => x.map((y) => y.textContent.trim()));
  ok("v2.1.0 slot shows count/stack (3/10)", qs.includes("3/10") && qs.includes("1/10"), JSON.stringify(qs));
  ok("v2.1.0 weight bar is a whole number", /^\d+ \/ \d+$/.test((await page.textContent("#wt-text")).trim()), await page.textContent("#wt-text"));
  // v2.6.0 คลิกขวาไอเทมที่ใช้ได้ → แถว "ช่องลัด 1-5" · กดแล้วส่ง pk:hot
  await page.evaluate(() => { window.__sent = []; window.callEvent = (n, p) => window.__sent.push([n, p == null ? null : JSON.parse(p)]); });
  const usable = data.items.find((x) => x.usable);
  if (usable) {
    const cell = await page.$(`.cell[data-item="${usable.id}"]`);
    const bx = await cell.boundingBox();
    await page.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2, { button: "right" });
    ok("v2.7.1 right-click menu has no item name row", !(await page.$("#ctx .mt")) && (await page.$eval("#ctx", (m) => m.firstElementChild.tagName)) === "BUTTON");
    const n = await page.$$eval("#ctx .hotrow button", (x) => x.map((b) => b.textContent));
    ok("v2.6.0 right-click menu has hotbar slots 1-5", JSON.stringify(n) === JSON.stringify(["1", "2", "3", "4", "5"]), JSON.stringify(n));
    await page.click('#ctx .hotrow button[data-hot="2"]');
    const s = await page.evaluate(() => window.__sent.filter((x) => x[0] === "pk:hot"));
    ok("v2.6.0 picking slot 3 sends pk:hot", s.length === 1 && s[0][1].slot === 2 && s[0][1].itemId === usable.id, JSON.stringify(s));
  } else ok("v2.6.0 a usable item exists in the test bag", false);
  // v2.7.1 แผงรายละเอียด: ข้อมูลอยู่กลางแผง · บรรทัดคำแนะนำติดล่าง
  await page.keyboard.press("Escape"); await page.mouse.click(5, 5);
  const c0 = await page.$(`.cell[data-item="${data.items[0].id}"]`); const b0 = await c0.boundingBox();
  await page.mouse.move(b0.x + b0.width / 2, b0.y + b0.height / 2); await page.mouse.click(b0.x + b0.width / 2, b0.y + b0.height / 2); await page.waitForTimeout(200);
  const g = await page.evaluate(() => { const d = document.querySelector("#detail").getBoundingClientRect(), h = document.querySelector("#detail h2"), hint = document.querySelector("#detail .hint"); if (!h) return null; const r = h.getBoundingClientRect(), q = hint.getBoundingClientRect(); return { mid: (r.top + r.bottom) / 2 - d.top, H: d.height, hintGap: d.bottom - q.bottom }; });
  ok("v2.7.1 detail content centred, hint at bottom", g && g.mid > g.H * 0.3 && g.mid < g.H * 0.7 && g.hintGap < 40, JSON.stringify(g));
  for (const h of ["gryffindor", "hufflepuff", "ravenclaw", "slytherin", "none"]) {
    const sz = await page.evaluate((h) => new Promise((res) => { const i = new Image(); i.onload = () => res([i.naturalWidth, i.naturalHeight]); i.onerror = () => res(null); i.src = `skin/crest-${h}.png`; }), h);
    ok(`v2.7.1 crest ${h} = HUD logo, same canvas 380x322`, sz && sz[0] === 380 && sz[1] === 322, JSON.stringify(sz));
  }
  // v2.8.0 ปุ่ม 🧹 จัดกระเป๋า
  await page.keyboard.press("Escape");
  ok("v2.8.0 sort button shown", await page.isVisible("#sortbtn"));
  await page.evaluate(() => { window.__sent = []; });
  await page.click("#sortbtn");
  ok("v2.8.0 sort button sends pk:move reset", await page.evaluate(() => window.__sent.some((x) => x[0] === "pk:move" && x[1].reset === true)));
  // ของเฉพาะตัว: เมนูมีไอเท็มโปรด ไม่มีให้/ทิ้ง
  const vd = JSON.parse(JSON.stringify(data)); vd.items.unshift({ id: "v:book:book", count: 1, label: "สมุดเวทมนตร์", icon: "📖", image: "", desc: "", weight: 0, max: 1, category: data.items[0].category, cmds: [], usable: false, fav: false, hot: -1, virtual: true });
  await send("pk:data", vd); await page.waitForTimeout(300);
  const vc = await page.$('.cell[data-item="v:book:book"]'); const vb = await vc.boundingBox();
  await page.mouse.click(vb.x + vb.width / 2, vb.y + vb.height / 2, { button: "right" });
  const vm2 = await page.$$eval("#ctx button", (x) => x.map((b) => b.dataset.c || b.dataset.cmd || ""));
  ok("v2.8.0 virtual item menu: ไอเท็มโปรด yes, ให้/ทิ้ง no", vm2.includes("fav") && !vm2.includes("give") && !vm2.includes("drop"), vm2);
  await page.keyboard.press("Escape"); await page.mouse.click(5, 5);
  await page.evaluate(() => { window.__sent = []; });
  const vb2 = await (await page.$('.cell[data-item="v:book:book"]')).boundingBox();
  const tgt = await (await page.$$(".cell"))[8].boundingBox();
  await page.mouse.move(vb2.x + vb2.width / 2, vb2.y + vb2.height / 2); await page.mouse.down();
  await page.mouse.move(tgt.x + tgt.width / 2, tgt.y + tgt.height / 2, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(150);
  ok("v2.8.0 virtual item can be dragged (pk:move sent)", await page.evaluate(() => window.__sent.some((x) => x[0] === "pk:move" && x[1].itemId === "v:book:book")), await page.evaluate(() => window.__sent));
  // v2.9.0 ช่องหน้าล็อก: ของล็อกลากไม่ได้ · ของทั่วไปวางทับช่องหน้าไม่ได้ · ของโปรดสลับกันเองได้
  {
    const ld = JSON.parse(JSON.stringify(data)); const cat0 = data.items[0].category;
    const mk = (id, extra) => Object.assign({ id, count: 1, label: id, icon: "📦", image: "", desc: "", weight: 0, max: 1, category: cat0, cmds: [], usable: false, fav: false, hot: -1 }, extra);
    ld.items = [mk("v:studenid:card", { virtual: true, pinned: true }), mk("fa", { fav: true }), mk("fb", { fav: true }), ...data.items.filter((x) => !x.fav).map((x) => ({ ...x, fav: false }))];
    ld.headN = 3; ld.custom = false;
    await send("pk:data", ld); await page.waitForTimeout(300);
    const dragTo = async (fromId, toSel) => {
      await page.evaluate(() => { window.__sent = []; });
      const f = await (await page.$(`.cell[data-item="${fromId}"]`)).boundingBox();
      const t = await (await page.$(toSel)).boundingBox();
      await page.mouse.move(f.x + f.width / 2, f.y + f.height / 2); await page.mouse.down();
      await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(150);
      return page.evaluate(() => ({ sent: window.__sent.filter((x) => x[0] === "pk:move"), note: document.querySelector("#note").textContent }));
    };
    let r = await dragTo("v:studenid:card", ".cell[data-idx='10']");
    ok("v2.9.0 locked card: no pk:move, shows note", r.sent.length === 0 && /ล็อก/.test(r.note), r);
    const norm = ld.items[3].id;
    r = await dragTo(norm, '.cell[data-item="fa"]');
    ok("v2.9.0 normal item onto favourite: blocked", r.sent.length === 0 && /สงวน/.test(r.note), r);
    r = await dragTo(norm, '.cell[data-item="v:studenid:card"]');
    ok("v2.9.0 normal item onto locked: blocked", r.sent.length === 0, r);
    r = await dragTo("fb", '.cell[data-item="fa"]');
    ok("v2.9.0 favourite swap with favourite: sent", r.sent.length === 1 && r.sent[0][1].swap === "fa", r);
    r = await dragTo("fa", ".cell[data-idx='12']");
    ok("v2.9.0 favourite out of group: blocked", r.sent.length === 0, r);
  }
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
