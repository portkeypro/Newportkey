// เทสย่อเมนูแล้วเดินได้ (v1.11.3) · node sixski-admin/test/mini.test.js
const fs = require("fs"), path = require("path"), vm = require("vm");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
const src = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
const on = {}, webOn = {}, emitted = [], focus = [], uiOpen = [], destroyed = [];
let tickFn = null, rmb = false, keyFn = null, nextView = 1;
const ctx = {
  console: { log() {}, warn() {}, error() {} }, setTimeout, clearTimeout, setInterval: (f, ms) => { if (ms === 33) { tickFn = f; return 7; } return 0; }, clearInterval: (h) => { if (h === 7) tickFn = null; }, JSON, Math, Date, String, Number, Object, Array,
  Events: { on: (n, f) => { on[n] = f; }, emit: (n, v) => { if (n === "portkey:uiOpen") uiOpen.push(v); }, emitServer() {} },
  Web: { createView: () => nextView++, destroyView: (v) => destroyed.push(v), on: (v, n, f) => { webOn[v + ":" + n] = f; }, emit: (v, n, d) => emitted.push([v, n, d]), focusView: (v, f) => focus.push([v, f]) },
  Game: { notify() {} }, Key: { bind: (k, a, f) => { keyFn = typeof a === "function" ? a : f; }, unbind() {}, isDown: (k) => k === "mouse2" && rmb },
};
vm.createContext(ctx); vm.runInContext(src, ctx);
on["sixski:opened"]({ perms: {} }); const v = nextView - 1; webOn[v + ":ui:ready"]();
const act = (o) => webOn[v + ":sixski:action"](JSON.stringify(o));
// v1.26.0 คลิกขวาค้างหมุนกล้อง
rmb = true; act({ action: "look", on: true }); ok("right mouse gives mouse to the game", JSON.stringify(focus.pop()) === JSON.stringify([v, false]));
tickFn(); on["sixski:focus"](); ok("stays with the game while held", !focus.length && !!tickFn);
rmb = false; tickFn(); ok("release gives mouse back to the menu", JSON.stringify(focus.pop()) === JSON.stringify([v, true]) && !tickFn && !destroyed.length);
rmb = true; act({ action: "look", on: true }); focus.length = 0; act({ action: "mini", on: true }); ok("minimize ends look", !tickFn && focus.length === 1); act({ action: "look", on: true }); ok("no look while minimized", !tickFn); rmb = false; act({ action: "mini", on: false }); focus.length = 0; uiOpen.length = 0;
act({ action: "mini", on: true });
ok("minimize releases focus", JSON.stringify(focus.pop()) === JSON.stringify([v, false]));
ok("minimize tells other systems ui is closed", uiOpen.pop() === false);
on["sixski:focus"]();
ok("server refocus ignored while minimized", !focus.length);
keyFn();
ok("menu key expands instead of closing", !destroyed.length && JSON.stringify(focus.pop()) === JSON.stringify([v, true]));
ok("ui told to expand", emitted.some((e) => e[1] === "ui:unmini"));
ok("ui open again", uiOpen.pop() === true);
keyFn();
ok("menu key closes when expanded", destroyed.includes(v));
(async () => {
  const { chromium } = require("playwright");
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 800 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (name, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [name, d]);
  await fire("ui:boot", { perms: {}, me: { name: "A", id: "1" }, state: {}, players: [], key: "home", pos: { mini: true, zoom: 100 } });
  ok("opening always starts expanded", !(await page.$eval("#app", (e) => e.classList.contains("mini"))));
  await page.click("#btn-mini");
  const s = await page.evaluate(() => window.sent.filter((x) => x.action === "mini").pop());
  ok("mini button sends mini on", s && s.on === true, JSON.stringify(s));
  ok("hint toast names the key", /กด HOME เพื่อกางคืน/.test(await page.$eval("#toast", (e) => e.textContent)));
  await fire("ui:unmini", {});
  ok("unmini expands", !(await page.$eval("#app", (e) => e.classList.contains("mini"))));
  ok("no page errors", !errs.length, errs.join(" | "));
  await b.close();
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
