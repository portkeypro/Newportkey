// v1.33.0 อากาศสุ่มตามฤดู · node sixski-admin/test/weather.test.js [ภาพสว่าง.png ภาพมืด.png ภาพหน้าต่าง.png]
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
const WX = require("../server/weather.js");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
let now = Date.UTC(2027, 0, 2, 6); const RealDate = Date;
class Clock extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
function world(o = {}) {
  const root = o.root || fs.mkdtempSync(path.join(os.tmpdir(), "wx-")), data = path.join(root, "data", "sixski-admin"); fs.mkdirSync(data, { recursive: true });
  if (o.settings) fs.writeFileSync(path.join(data, "settings.json"), JSON.stringify(o.settings));
  const rd = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(path.join(rd, "server"), { recursive: true }); fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(rd, "package.json"));
  for (const f of fs.readdirSync(path.join(__dirname, "..", "server"))) if (f !== "main.js") fs.copyFileSync(path.join(__dirname, "..", "server", f), path.join(rd, "server", f));
  const errors = [], players = [], on = {}, ticks = [], W = { weather: "Clear", season: 1, hour: 12, minute: 0, second: 0, timeScale: 1, set: [] };
  W.setWeather = (n) => { W.weather = n; W.set.push(n); return true; }; W.setSeason = (n) => { W.season = n; return true; }; W.setTime = () => true; W.setTimeScale = (n) => { W.timeScale = n; return true; };
  const ctx = { require, console: { log() {}, warn() {}, error: (m) => errors.push(String(m)) }, process: { cwd: () => root }, World: W,
    Events: { on: (n, f) => { (on[n] = on[n] || []).push(f); }, onClient() {} }, Exports: { get: () => null, register() {} }, PlayerManager: { getAll: () => players },
    setInterval: (f, ms) => { if (ms === 15000) ticks.push(f); return 0; }, clearInterval() {}, setTimeout: (f) => { try { f(); } catch { /* */ } return 0; }, clearTimeout() {}, JSON, Date: Clock, Math };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8") + "\n;can = () => true; globalThis.__X = { SETTING_ACTIONS, MENU_ACTIONS, sv, menu, checkLines, settingsData };", ctx, { filename: "main.js" });
  const p = { id: 1, nickname: "Admin", accountId: "acc10000000000", got: [], emit() {}, sendChat() {} }; players.push(p);
  return { ...ctx.__X, W, root, data, errors, p, tick: () => ticks.forEach((f) => f()), run: (ms) => { for (let t = 0; t < ms; t += 15000) { now += 15000; ticks.forEach((f) => f()); } }, file: () => JSON.parse(fs.readFileSync(path.join(data, "settings.json"), "utf8")) };
}
{ // ตัวสุ่ม
  const SNOW = ["Snow_01", "SnowLight_01"], RAIN = ["LightRain_01", "Rainy", "Stormy_01"];
  for (let s = 0; s < 4; s++) {
    let cur = "Clear", wx = { mins: 20 }, rep = 0, jump = 0; const seen = {};
    for (let i = 0; i < 20000; i++) { const r = WX.step(wx, s, cur, null, 0); if (r.weather === cur) rep++; if (["Clear", "LightClouds_01"].includes(cur) && SNOW.concat(RAIN).includes(r.weather)) jump++; cur = r.weather; seen[cur] = (seen[cur] || 0) + 1; wx = { mins: 20, then: r.then }; }
    ok(`season ${s}: snow only in winter, no rain in winter`, s === 3 ? SNOW.every((n) => seen[n]) && !RAIN.some((n) => seen[n]) : !SNOW.some((n) => seen[n]) && RAIN.some((n) => seen[n]), JSON.stringify(seen));
    ok(`season ${s}: never repeats, clouds before rain / snow`, !rep && !jump, `${rep} ${jump}`);
    if (s < 2) ok(`season ${s}: fair most often, storm rare`, seen.Clear > seen.Rainy * 2 && (seen.Stormy_01 || 0) < seen.Clear / 5, JSON.stringify(seen));
  }
  const at = Array.from({ length: 500 }, () => WX.step({ mins: 30 }, 3, "Snow_01", null, 0).at / 60000); ok("interval is 30 min +-20%", Math.min(...at) >= 24 && Math.max(...at) <= 36);
  ok("only names this server has", Array.from({ length: 200 }, () => WX.pick(1, "Clear", ["Clear", "Rainy"])).every((n) => n === "Rainy"));
}
{ // เซิร์ฟ
  const w = world({ settings: { weather: "Snow_01", season: 1 } });
  ok("random is on after the update", w.sv.wx.auto && w.sv.wx.mins === 20); w.tick();
  const n0 = w.W.set.length; w.run(3 * 3600000); const n = w.W.set.length - n0; ok("changes by itself over 3 hours", n >= 7 && n <= 18, String(n));
  ok("saved for restart", w.file().weather === w.W.weather && w.file().wx.at > now);
  const w2 = world({ root: w.root }); ok("restart keeps weather and waiting time", w2.W.weather === w.W.weather && w2.sv.wx.at === w.sv.wx.at, `${w2.W.weather} ${w.W.weather}`);
  w.SETTING_ACTIONS.setWeather[1](w.p, { name: "Stormy_01" }); w.run(2 * 3600000); ok("admin picks one: stays", w.W.weather === "Stormy_01" && !w.sv.wx.auto);
  w.SETTING_ACTIONS.setSeason[1](w.p, { n: 3 }); ok("fixed: season change keeps weather", w.W.weather === "Stormy_01" && w.W.season === 3);
  const w3 = world({ root: w.root }); w3.run(3600000); ok("fixed survives restart", w3.W.weather === "Stormy_01");
  w.SETTING_ACTIONS.setWeather[1](w.p, { name: "auto" }); ok("random again: changes at once to a winter one", w.sv.wx.auto && w.W.weather !== "Stormy_01" && !!WX.TABLE[3][w.W.weather], w.W.weather);
  w.W.setWeather("Snow_01"); w.SETTING_ACTIONS.setSeason[1](w.p, { n: 1 }); ok("season change rerolls at once", !/Snow/.test(w.W.weather), w.W.weather);
  w.SETTING_ACTIONS.setWeatherMins[1](w.p, { n: 60 }); ok("interval saved", w.file().wx.mins === 60); w.SETTING_ACTIONS.setWeatherMins[1](w.p, { n: 1 }); ok("bad interval refused", w.sv.wx.mins === 60);
  w.menu.shortcuts.s1 = [{ id: "b1", k: "s", name: "งาน", weather: "Stormy_01" }, { id: "b2", k: "s", name: "จบงาน", weather: "auto" }];
  w.menu.items.push({ id: "s1", kind: "short", name: "x", ranks: [] });
  w.MENU_ACTIONS.scRun[1](w.p, { page: "s1", btn: "b1" }); ok("shortcut fixes the weather", w.W.weather === "Stormy_01" && !w.sv.wx.auto);
  w.MENU_ACTIONS.scRun[1](w.p, { page: "s1", btn: "b2" }); ok("shortcut back to random", w.sv.wx.auto && w.W.weather !== "Stormy_01");
  const line = () => w.checkLines(w.p).find((l) => /Weather/.test(l));
  ok("check line random", /RANDOM every ~60 min, next in \d+ min - now \w+ - season summer/.test(line()), line());
  ok("no errors", !w.errors.length && !w2.errors.length && !w3.errors.length, w.errors.join("|"));
}
(async () => {
  const { chromium } = require("playwright"); const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 2 });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (name, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [name, d]);
  const last = () => page.evaluate(() => window.sent[window.sent.length - 1]);
  const data = (wx) => ({ h: 12, m: 0, s: 0, scale: 1, weather: "LightClouds_01", weatherLabel: "เมฆบาง", season: 1, day: "2 ชม.", dayMinutes: 120, seasons: ["ใบไม้ผลิ", "ฤดูร้อน", "ใบไม้ร่วง", "ฤดูหนาว"], weathers: world().sv.weathers, tags: "admins", voices: {}, ...(wx ? { wx } : {}) });
  await fire("ui:boot", { pos: null, head: true, perms: {}, me: { name: "Admin", id: "1" }, state: {}, players: [] }); await page.evaluate(() => go("settings"));
  await fire("ui:data", { kind: "settings", data: data({ auto: true, mins: 20, list: WX.MINS }) });
  ok("row shows random + current", /🎲 สุ่ม · เมฆบาง/.test(await page.textContent('[data-set="weather"]')));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  if (process.argv[3]) { await fire("ui:dark", { on: true }); await page.screenshot({ path: process.argv[3] }); await fire("ui:dark", { on: false }); }
  await page.click('[data-set="wxmins"]'); await page.click('.op[data-pick="30"]'); ok("pick interval", JSON.stringify(await last()) === '{"action":"setWeatherMins","n":30}', JSON.stringify(await last()));
  await page.click('[data-set="weather"]'); if (process.argv[4]) await page.screenshot({ path: process.argv[4] });
  ok("random option in view when opened", await page.$eval('.op[data-pick="auto"]', (e) => { const r = e.getBoundingClientRect(), q = document.getElementById("sheet-box").getBoundingClientRect(); return r.top >= q.top && r.bottom <= q.bottom; }));
  ok("only random is ticked", (await page.$$eval(".op .ck", (l) => l.map((x) => x.parentNode.dataset.pick))).join() === "auto");
  await page.click('.op[data-pick="auto"]'); const s = await last(); ok("pick random", s.action === "setWeather" && s.name === "auto", JSON.stringify(s));
  await fire("ui:data", { kind: "settings", data: data({ auto: false, mins: 20, list: WX.MINS }) });
  ok("fixed: interval hidden", !(await page.$('[data-set="wxmins"]')) && !/🎲/.test(await page.textContent('[data-set="weather"]')));
  ok("no page errors", !errs.length, errs.join("|")); await b.close();
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
