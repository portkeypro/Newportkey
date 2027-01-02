// v2.39.0 หน้าต่างกรอกโค้ด: หน้าเว็บจริง + client จริง · รัน: NODE_PATH=$(npm root -g) node Portkey_Bag/test/code-ui.test.js
const { chromium } = require("playwright"), vm = require("vm"), fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
(async () => {
  let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
  { // ฝั่งเกม
    const on = {}, web = {}, toSrv = [], toWeb = [], ui = [], noop = () => {}; let focus = 0, gone = 0;
    const ctx = { console: { warn: noop, log: noop }, Math, JSON, setTimeout: (f) => { f(); return 1; }, clearTimeout: noop, setInterval: () => 1, clearInterval: noop,
      Events: { on: (n, f) => (on[n] ||= []).push(f), emit: (n, d) => { if (n === "portkey:uiOpen") ui.push(d); }, emitServer: (n, d) => toSrv.push([n, d]), listenerCount: () => 0 }, Key: { bind: noop, unbind: noop }, Game: { notify: noop, setKeySwallowed: noop },
      Web: { createView: (u) => { web.url = u; return 7; }, on: (_, n, f) => { web[n] = f; }, emit: (_, n, d) => toWeb.push([n, d]), focusView: () => { focus++; }, destroyView: () => { gone++; } }, CreatorPreview: {}, LocalPlayer: { stopEmote: noop, getPosition: () => ({}) } };
    vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, "client", "main.js"), "utf8"), ctx); const ev = (n, d) => on[n].forEach((f) => f(d));
    ev("portkey:dark", "true"); ev("pkbag:ui", JSON.stringify({ view: "code", data: {} })); web["pk:ready"]();
    ok("client: opens code.html with focus and dark mode", /code\.html$/.test(web.url) && focus === 1 && ui.join() === "true" && toWeb[0][1].dark === true, toWeb);
    web["pk:code"]({ code: "ABC123" }); ok("client: code goes to the server", toSrv.some(([n, d]) => n === "pkbag:code" && d.code === "ABC123"));
    ev("pkbag:codeDone", JSON.stringify({ ok: true, text: "x" })); ok("client: answer goes to the window", toWeb.pop()[0] === "pk:codeDone"); web["pk:close"](); ok("client: closes", gone === 1 && ui.pop() === false);
    ev("pkbag:ui", JSON.stringify({ view: "bag", data: {} })); web["pk:ready"](); ok("bag never goes dark", toWeb.find(([n, d]) => n === "pk:boot" && d.dark === false));
  }
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 900, height: 420 } }), errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, p ? JSON.parse(p) : null]); }); await page.goto("file://" + path.join(ROOT, "ui", "code.html"));
  const fire = (n, d) => page.evaluate(([a, x]) => window.dispatchEvent(new CustomEvent(a, { detail: x })), [n, d]), sent = (n) => page.evaluate((x) => window.sent.filter((y) => y[0] === x), n), msg = () => page.$eval("#m", (e) => e.innerText);
  await fire("pk:boot", { dark: false }); await fire("pk:data", {});
  ok("ready + empty field can't be sent", (await sent("pk:ready")).length === 1 && await page.$eval("#go", (e) => e.disabled)); await page.keyboard.press("Enter"); ok("enter with empty field does nothing", (await sent("pk:code")).length === 0);
  await page.keyboard.type("newyear"); await page.keyboard.press("Enter"); await page.keyboard.press("Enter"); ok("typing works at once, sent once", (await sent("pk:code")).length === 1 && (await sent("pk:code"))[0][1].code === "newyear");
  await fire("pk:codeDone", { ok: false, text: "ไม่มีโค้ดนี้ ตรวจตัวสะกดอีกครั้ง" }); await page.screenshot({ path: "/tmp/code-bad.png" }); ok("wrong: red text, code stays", (await msg()).startsWith("ไม่มีโค้ดนี้") && (await page.inputValue("#c")) === "newyear");
  await page.keyboard.type("2027"); ok("typing clears the error", (await msg()) === ""); await page.click("#go"); await fire("pk:codeDone", { ok: true, text: "ได้รับ <b>กล่อง</b> แล้ว" });
  ok("success: two lines, text escaped, field cleared", (await msg()) === "ได้รับ <b>กล่อง</b> แล้ว\nเปิดกล่องได้ในกระเป๋า" && (await page.inputValue("#c")) === "", await msg()); await page.evaluate(() => { document.documentElement.dataset.dark = "1"; }); await page.screenshot({ path: "/tmp/code-dark.png" });
  await page.keyboard.press("Escape"); ok("esc closes", (await sent("pk:close")).length === 1); ok("no page errors", !errs.length, errs);
  await b.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
