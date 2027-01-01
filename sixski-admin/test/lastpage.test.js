// เทสเมนูแอดมินจำหน้าล่าสุด (v1.11.1) · node sixski-admin/test/lastpage.test.js
const fs = require("fs"), path = require("path"), vm = require("vm");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
const src = fs.readFileSync(path.join(__dirname, "..", "client", "main.js"), "utf8");
const on = {}, webOn = {}, emitted = [], toServer = [];
let nextView = 1;
const ctx = {
  console, setTimeout, clearTimeout, setInterval, clearInterval, JSON, Math, Date, String, Number, Object, Array,
  Events: { on: (n, f) => { on[n] = f; }, emit() {}, emitServer: (n, d) => toServer.push([n, d]) },
  Web: { createView: () => nextView++, destroyView() {}, on: (v, n, f) => { webOn[v + ":" + n] = f; }, emit: (v, n, d) => emitted.push([v, n, d]), focusView() {} },
  Game: { notify() {} }, Key: { bind() {}, on() {} }, Input: { on() {}, bindKey() {}, onKey() {} }, Keys: {}, Player: {}, Camera: {},
};
vm.createContext(ctx);
try { vm.runInContext(src, ctx); } catch (e) { console.log("load note:", e.message); }
const open = () => { on["sixski:opened"]({ perms: {} }); const v = nextView - 1; webOn[v + ":ui:ready"](); return v; };
const bootOf = (v) => emitted.filter((e) => e[0] === v && e[1] === "ui:boot").pop();
let v = open();
ok("first open has no page", !bootOf(v)[2].page, JSON.stringify(bootOf(v)[2]));
webOn[v + ":sixski:action"](JSON.stringify({ action: "page", page: "bans" }));
ok("page action is not sent to server", !toServer.some((t) => t[1] && t[1].type === "page"));
webOn[v + ":sixski:action"](JSON.stringify({ action: "close" }));
v = open();
ok("reopen goes to last page", bootOf(v)[2].page === "bans", JSON.stringify(bootOf(v)[2]));
const ui = fs.readFileSync(path.join(__dirname, "..", "ui", "app.js"), "utf8");
ok("ui reports page on go()", /if \(!S\.want\) emit\("page", \{ page: key \}\)/.test(ui));
ok("client passes menu in boot", /menu: lastMenu \}/.test(src));
console.log(`${pass} passed, ${fail} failed`); if (fail) process.exitCode = 1;
// v1.11.2 ฝั่งหน้าเมนู: หน้าที่จำไว้ต้องรอเมนู/ระบบเสริมโหลด และหน้าแรกชั่วคราวต้องไม่ถูกจำทับ
(async () => {
  const { chromium } = require("playwright");
  let p2 = 0, f2 = 0; const ok2 = (n, c, i) => { if (c) { p2++; console.log("ok  ", n); } else { f2++; console.log("FAIL", n, i || ""); } };
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 800 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (name, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [name, d]);
  const cur = () => page.evaluate(() => S.page);
  const pages = () => page.evaluate(() => window.sent.filter((s) => s.action === "page").map((s) => s.page));
  // ext page that only exists once the custom menu arrives
  const menu = { items: [{ kind: "page", page: "dash", name: "แดชบอร์ด" }, { kind: "page", page: "Portkey_Bag", name: "จัดการไอเท็ม" }], shortcuts: {} };
  await fire("ui:boot", { perms: {}, me: { name: "A", id: "1" }, state: {}, players: [], exts: [{ id: "Portkey_Bag", name: "จัดการไอเท็ม" }], page: "Portkey_Bag" });
  ok2("boot without menu falls back for now", (await cur()) !== "Portkey_Bag", await cur());
  ok2("fallback page not remembered", !(await pages()).length, JSON.stringify(await pages()));
  await fire("ui:menu", menu);
  ok2("goes to remembered page once menu arrives", (await cur()) === "Portkey_Bag", await cur());
  ok2("remembered page reported", (await pages()).pop() === "Portkey_Bag");
  // menu passed in boot opens the page right away
  await page.evaluate(() => { window.sent = []; S.page = "none"; });
  await fire("ui:boot", { perms: {}, me: { name: "A", id: "1" }, state: {}, players: [], exts: [{ id: "Portkey_Bag", name: "จัดการไอเท็ม" }], page: "Portkey_Bag", menu });
  ok2("menu in boot opens remembered page directly", (await cur()) === "Portkey_Bag", await cur());
  // perms arriving later
  await fire("ui:boot", { perms: {}, me: { name: "A", id: "1" }, state: {}, players: [], page: "bans", menu: { items: [], shortcuts: {} } });
  ok2("no perm yet: first page", (await cur()) !== "bans");
  await fire("ui:perms", { perms: { ban: true, dash: true }, head: false, lv: 1 });
  ok2("perm arrives: remembered page opens", (await cur()) === "bans", await cur());
  // user click clears the wait
  await fire("ui:boot", { perms: { heal: true }, me: { name: "A", id: "1" }, state: {}, players: [], page: "bans", menu: { items: [], shortcuts: {} } });
  await page.evaluate(() => go("players"));
  await fire("ui:perms", { perms: { ban: true, dash: true }, head: false, lv: 1 });
  ok2("after user picks a page, late perms don't jump", (await cur()) === "players", await cur());
  ok2("no page errors", !errs.length, errs.join(" | "));
  await b.close();
  console.log(`ui: ${p2} passed, ${f2} failed`); process.exit(f2 || fail ? 1 : 0);
})();
