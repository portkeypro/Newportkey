// เทสหน้าต่างกระเป๋าแยก v2.28.0 (Playwright): node Portkey_Bag/test/subbag-ui.test.js [ภาพ.png]
const { chromium } = require("playwright");
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
function bagData(open) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bagsub-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const out = [];
  const p = { id: 1, nickname: "P", accountId: "a1", house: "Ravenclaw", location: () => ({ x: 0, y: 0, z: 0, yaw: 0 }), emit: (e, d) => out.push([e, JSON.parse(d)]) };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { f(); return 0; }, clearTimeout() {}, Date, Math, JSON,
    Events: { on() {}, onClient() {}, emit() {} }, Exports: { get: () => { throw new Error("no"); }, register() {} },
    PlayerManager: { getAll: () => [p] }, Character: { create: () => ({}), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  const R = (c) => vm.runInContext(c, ctx);
  R(`catalog.travel_pack = { label: "เป้นักเดินทาง", icon: "🎒", image: "", desc: "", category: "other", weight: 1, maxStack: 1, cmds: [] }; storeSetup();`);
  R(`catalog.water.maxStack = 50; catalog.water.weight = 2;`);
  const a = R(`acct`)(p); a.items = { water: 7, rice: 1, travel_pack: 1 }; a.store = { travel_pack: { apple: 4, rice: 1 } };
  if (open) R(`subOpen`).set(p.id, "travel_pack");
  R(`openBag`)(p);
  return out.find((e) => e[0] === "pkbag:ui")[1].data;
}
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.__sent = []; window.callEvent = (n, p) => window.__sent.push([n, p == null ? null : JSON.parse(p)]); localStorage.clear(); });
  await page.goto("file://" + path.join(ROOT, "ui", "bag.html"));
  let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info === undefined ? "" : JSON.stringify(info)); } };
  const send = (n, d) => page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: JSON.stringify(d) })), [n, d]);
  const sent = (n) => page.evaluate((n) => window.__sent.filter((x) => x[0] === n).map((x) => x[1]), n);
  const clear = () => page.evaluate(() => { window.__sent = []; });
  const hideMenu = () => page.evaluate(() => document.getElementById("ctx").classList.remove("show"));
  await send("pk:boot", { closeKey: "f5", openAnim: false, pos: null });
  // ยังไม่เปิด: เห็นแค่กระเป๋าหลัก
  await send("pk:data", bagData(false));
  await page.waitForTimeout(300);
  ok("closed: no sub window", !(await page.isVisible("#sub")));
  await page.click('#grid .cell[data-item="travel_pack"]', { button: "right" });
  const menu = await page.textContent("#ctx");
  ok("bag right-click has 👜 เปิดกระเป๋า", menu.includes("เปิดกระเป๋า"), menu);
  ok("no 'move to' entry while no sub window", !menu.includes("ย้ายไป"), menu);
  await clear();
  await page.click('#ctx button[data-cmd="bag:open"]');
  ok("click sends pk:use bag:open", (await sent("pk:use")).some((x) => x.itemId === "travel_pack" && x.cmd === "bag:open"));
  // เปิดแล้ว
  await send("pk:data", bagData(true));
  await page.waitForTimeout(200);
  ok("sub window shown", await page.isVisible("#sub"));
  ok("header = เป้นักเดินทาง", (await page.textContent("#sub h3")).trim() === "เป้นักเดินทาง");
  ok("weight 5 / 100", /5 \/ 100/.test(await page.textContent("#sub .ft")), await page.textContent("#sub .ft"));
  ok("20 cells, 2 items", (await page.$$("#sub .sgrid .cell")).length === 20 && (await page.$$("#sub .cell[data-sitem]")).length === 2);
  ok("stored items not in main grid", !(await page.$('#grid .cell[data-item="apple"]')));
  const wr = await page.$eval("#win", (x) => x.getBoundingClientRect().toJSON()), sr = await page.$eval("#sub", (x) => x.getBoundingClientRect().toJSON());
  ok("sub window beside the main bag (no overlap)", sr.left >= wr.right - 1 || sr.right <= wr.left + 1, [wr, sr]);
  // คลิกขวาของในกระเป๋าแยก = ย้ายกลับอย่างเดียว
  await page.click('#sub .cell[data-sitem="apple"]', { button: "right" });
  const sm = await page.$$eval("#ctx button", (x) => x.map((y) => y.textContent.trim()));
  ok("stored item menu = only move back", sm.length === 1 && sm[0].includes("ย้ายกลับกระเป๋าหลัก"), sm);
  await page.click('#ctx button[data-c="storeOut"]');
  ok("qty dialog (4 = all) opens", (await page.isVisible("#dlg")) && (await page.inputValue("#d-amt")) === "4");
  await page.fill("#d-amt", "3"); await clear();
  await page.click('#dlg button[data-d="storeOk"]');
  ok("sends pk:store out x3", JSON.stringify(await sent("pk:store")) === JSON.stringify([{ bag: "travel_pack", itemId: "apple", qty: 3, dir: "out" }]), await sent("pk:store"));
  // เมนูของในกระเป๋าหลัก
  await page.click('#grid .cell[data-item="water"]', { button: "right" });
  ok("main item menu: ย้ายไปเป้นักเดินทาง…", (await page.textContent("#ctx")).includes("ย้ายไปเป้นักเดินทาง"));
  await hideMenu();
  await page.click('#grid .cell[data-item="travel_pack"]', { button: "right" });
  ok("bag item has no move-to entry", !(await page.textContent("#ctx")).includes("ย้ายไป"));
  await hideMenu();
  // ลากของจากกระเป๋าหลักไปวางในหน้าต่าง (มีหลายชิ้น = ถามจำนวน)
  const drag = async (from, to) => {
    const a = await (await page.$(from)).boundingBox(), t = await (await page.$(to)).boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2 + 20, a.y + a.height / 2 + 10, { steps: 3 });
    await page.mouse.move(t.x + t.width / 2, t.y + t.height / 2, { steps: 8 });
    return page.mouse.up();
  };
  await clear();
  await drag('#grid .cell[data-item="water"]', "#sub .sgrid .cell:nth-child(5)");
  ok("drag in → qty dialog with 7", (await page.isVisible("#dlg")) && (await page.inputValue("#d-amt")) === "7");
  await page.press("#d-amt", "Enter");
  ok("Enter sends pk:store in x7", JSON.stringify(await sent("pk:store")) === JSON.stringify([{ bag: "travel_pack", itemId: "water", qty: 7, dir: "in" }]), await sent("pk:store"));
  ok("no pk:move when dropped on sub", (await sent("pk:move")).length === 0);
  // ชิ้นเดียว = ย้ายทันที
  await clear();
  await drag('#sub .cell[data-sitem="rice"]', "#grid");
  ok("drag single out → sends at once", JSON.stringify(await sent("pk:store")) === JSON.stringify([{ bag: "travel_pack", itemId: "rice", qty: 1, dir: "out" }]) && !(await page.isVisible("#dlg")), await sent("pk:store"));
  // ลากหัวหน้าต่าง = ย้าย และจำ
  const h = await (await page.$("#sub h3")).boundingBox();
  await page.mouse.move(h.x + 5, h.y + 5); await page.mouse.down(); await page.mouse.move(h.x - 200, h.y + 80, { steps: 5 }); await page.mouse.up();
  const moved = await page.$eval("#sub", (x) => x.getBoundingClientRect().toJSON());
  ok("header drag moves window and saves", Math.abs(moved.left - (sr.left - 205)) < 8 && (await page.evaluate(() => !!localStorage.getItem("portkey.bag.subpos"))), [sr.left, moved.left]);
  await page.dblclick("#sub h3");
  const back = await page.$eval("#sub", (x) => x.getBoundingClientRect().toJSON());
  ok("double-click header = back beside bag", Math.abs(back.left - sr.left) < 3, [sr.left, back.left]);
  // ✕
  await clear();
  await page.click("#sub-x");
  ok("✕ sends pk:subClose", (await sent("pk:subClose")).length === 1);
  await send("pk:data", bagData(false));
  ok("window hidden after server closes it", !(await page.isVisible("#sub")));
  await send("pk:data", bagData(true));
  await page.waitForTimeout(100);
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  ok("no page errors", errs.length === 0, errs);
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
