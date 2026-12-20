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
ok("ui reports page on go()", /S\.page = key; S\.scEdit = null;\n  emit\("page", \{ page: key \}\)/.test(ui));
ok("boot falls back when page not visible", /go\(d\.page && visiblePage\(d\.page\) \?/.test(ui));
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
