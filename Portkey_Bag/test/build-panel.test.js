// เทสแผงเล็กตอนสร้าง/ย้ายร้าน (v2.0.1): node Portkey_Bag/test/build-panel.test.js [ภาพ.png]
// 1) เซิร์ฟส่ง mode/ชื่อร้าน/ปุ่ม  2) ฝั่งผู้เล่นส่งต่อเข้าหน้าป้าย (ไม่แย่งคีย์บอร์ด)  3) หน้าป้ายวาดแผง แล้วหายเมื่อวาง/ยกเลิก
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };

// ---------- เซิร์ฟ ----------
function server() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "bagb-"));
  const resDir = path.join(tmp, "resources", "Portkey_Bag");
  fs.mkdirSync(path.join(resDir, "defaults"), { recursive: true });
  fs.writeFileSync(path.join(resDir, "package.json"), "{}");
  fs.copyFileSync(path.join(ROOT, "defaults", "items.json"), path.join(resDir, "defaults", "items.json"));
  const client = {};
  const host = { registerPage: () => true, can: () => true, log() {}, notify() {}, sidOf: (p) => p.id, findPlayer: () => null, outranks: () => true, pageEvent() {}, release() {}, hold() {}, refreshPage() {}, registerPerms() {}, menuKey: () => "end" };
  const ctx = { require, process: { cwd: () => tmp }, __dirname: path.join(resDir, "server"), console: { log() {}, warn() {}, error() {} },
    setInterval: () => 0, clearInterval() {}, setTimeout: (f) => { f(); return 0; }, clearTimeout() {}, Date, Math, JSON,
    Events: { on() {}, onClient: (n, f) => { client[n] = f; }, emit() {} }, Exports: { get: (r) => { if (r !== "sixski-admin") throw new Error("no"); return host; }, register() {} },
    PlayerManager: { getAll: () => [] }, Character: { create: () => ({ setVirtualWorld() {} }), destroy() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "server", "main.js"), "utf8"), ctx);
  return { ctx, client, run: (c) => vm.runInContext(c, ctx) };
}
const out = [];
const p = { id: 1, nickname: "A", accountId: "a1", location: () => ({ x: 0, y: 0, z: 0, yaw: 0, areaId: "Overland" }), emit: (e, d) => out.push([e, JSON.parse(d)]) };
const S = server();
S.run(`startShopBuild`)(p, { mode: "create", shopId: "", name: "ร้านขนม", npc: "X", rot: 0 });
const on = out.filter((e) => e[0] === "pkbag:build").pop()[1];
ok("server: build on sends mode + shop name + keys + menu key", on.on === true && on.mode === "create" && on.name === "ร้านขนม" && on.keys.add === "num0" && on.menuKey === "end", JSON.stringify(on));
S.run(`stopShopBuild`)(p);
ok("server: stop sends off", out.filter((e) => e[0] === "pkbag:build").pop()[1].on === false);

// ---------- ฝั่งผู้เล่น ----------
const handlers = {}, webEmits = [], views = [], webOn = {};
const cctx = {
  console: { log() {}, warn() {}, error() {} }, JSON, Math, Date, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
  Events: { on: (n, f) => { handlers[n] = f; }, emit() {}, emitServer() {} },
  Web: { createView: (url, o) => { views.push([url, o]); return 9; }, emit: (id, n, d) => webEmits.push([id, n, d]), on: (id, n, f) => { webOn[n] = f; }, destroyView() {}, focusView() {} },
  Key: { bind() {}, unbind() {} }, Camera: { capture: () => null }, LocalPlayer: { getPosition: () => null },
};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "client", "main.js"), "utf8"), cctx);
handlers["pkbag:build"](JSON.stringify(on));
const sv = views.find((v) => /signs/.test(v[0]));
ok("client: uses the signs overlay (no keyboard focus)", sv && sv[1].focus === false, JSON.stringify(views));
if (webOn["signs:ready"]) webOn["signs:ready"]();
const sent = webEmits.filter((e) => e[1] === "signs:build").pop();
ok("client: panel data forwarded to overlay", sent && sent[2].on && sent[2].name === "ร้านขนม" && sent[2].menuKey === "end", JSON.stringify(sent));

// ---------- หน้าป้าย ----------
(async () => {
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.callEvent = () => {}; });
  await page.goto("file://" + path.join(ROOT, "ui", "signs.html"));
  await page.evaluate(() => { document.body.style.background = "#456"; });
  const fire = (d) => page.evaluate((d) => window.dispatchEvent(new CustomEvent("signs:build", { detail: JSON.stringify(d) })), d);
  await fire(sent[2]);
  const txt = await page.textContent("#build");
  ok("overlay: panel shows title, name and keys", (await page.isVisible("#build")) && /กำลังสร้างร้าน/.test(txt) && /ร้านขนม/.test(txt) && /Num0/.test(txt) && /Num4/.test(txt) && /End/.test(txt), txt);
  ok("overlay: panel does not take the mouse", (await page.$eval("#build", (e) => getComputedStyle(e).pointerEvents)) === "none");
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await fire({ on: true, mode: "move", name: "<b>x</b>", keys: {} });
  ok("overlay: move mode + name escaped", /กำลังย้ายร้าน/.test(await page.textContent("#build")) && !(await page.$("#build b")));
  await fire({ on: false });
  ok("overlay: hidden after place / cancel", !(await page.isVisible("#build")));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
