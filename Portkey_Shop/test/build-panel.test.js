// เทสแผงเล็กตอนสร้าง/ย้ายร้าน (Portkey_Shop v1.0.0 · เดิม Portkey_Bag v2.0.1): node Portkey_Shop/test/build-panel.test.js [ภาพ.png]
// 1) เซิร์ฟส่ง mode/ชื่อร้าน/ปุ่ม  2) ฝั่งผู้เล่นส่งต่อเข้าหน้าป้าย (ไม่แย่งคีย์บอร์ด)  3) หน้าป้ายวาดแผง แล้วหายเมื่อวาง/ยกเลิก
const vm = require("vm"), fs = require("fs"), path = require("path"), os = require("os");
const { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, info) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, info || ""); } };

// ---------- เซิร์ฟ (Portkey_Bag + Portkey_Shop จริง) ----------
const { world, last } = require("./world");
const W = world();
const p = W.mkP(1);
W.pages.find((x) => x.id === "shop").act(p, "shopBuild", { mode: "create", name: "ร้านขนม", npc: "X" });
const on = last(p, "pkshop:build");
ok("server: build on sends mode + shop name + keys + menu key", on.on === true && on.mode === "create" && on.name === "ร้านขนม" && on.keys.add === "num0" && on.menuKey === "home", JSON.stringify(on));
W.held[0][1].onMenuKey(p);
ok("server: menu key = stop sends off", last(p, "pkshop:build").on === false);

// ---------- ฝั่งผู้เล่น ----------
const handlers = {}, webEmits = [], views = [], webOn = {};
const cctx = {
  console: { log() {}, warn() {}, error() {} }, JSON, Math, Date, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
  Events: { on: (n, f) => { handlers[n] = f; }, emit() {}, emitServer() {} },
  Web: { createView: (url, o) => { views.push([url, o]); return 9; }, emit: (id, n, d) => webEmits.push([id, n, d]), on: (id, n, f) => { webOn[n] = f; }, destroyView() {}, focusView() {} },
  Key: { bind() {}, unbind() {} }, Camera: { capture: () => null }, LocalPlayer: { getPosition: () => null },
};
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "client", "main.js"), "utf8"), cctx);
handlers["pkshop:build"](JSON.stringify(on));
const sv = views.find((v) => /signs/.test(v[0]));
ok("client: uses the signs overlay (no keyboard focus)", sv && sv[1].focus === false, JSON.stringify(views));
if (webOn["signs:ready"]) webOn["signs:ready"]();
const sent = webEmits.filter((e) => e[1] === "signs:build").pop();
ok("client: panel data forwarded to overlay", sent && sent[2].on && sent[2].name === "ร้านขนม" && sent[2].menuKey === "home", JSON.stringify(sent));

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
  ok("overlay: panel shows title, name and keys", (await page.isVisible("#build")) && /กำลังสร้างร้าน/.test(txt) && /ร้านขนม/.test(txt) && /Num0/.test(txt) && /Num4/.test(txt) && /Home/.test(txt), txt);
  ok("overlay: panel does not take the mouse", (await page.$eval("#build", (e) => getComputedStyle(e).pointerEvents)) === "none");
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await fire({ on: true, mode: "move", name: "<b>x</b>", keys: {} });
  ok("overlay: move mode + name escaped", /กำลังย้ายร้าน/.test(await page.textContent("#build")) && !(await page.$("#build b")));
  await fire({ on: false });
  ok("overlay: hidden after place / cancel", !(await page.isVisible("#build")));
  ok("no page errors", errs.length === 0, errs.join(" | "));
  console.log(`${pass}/${pass + fail} passed`); await b.close(); if (fail) process.exit(1);
})();
