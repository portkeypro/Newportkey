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
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
