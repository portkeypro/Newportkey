// เทส v1.10.0 ความปลอดภัย: Discord webhook + ระบบเฝ้าระวัง · node sixski-admin/test/security.test.js [ภาพ.png]
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
const { chromium } = require("playwright");
const { createSecurity, URL_RE } = require("../server/security.js");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i || ""); } };
const URL = "https://discord.com/api/webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz_ABCDEFG-123";

function fakeFetch(statuses) {
  const calls = []; let i = 0;
  const f = async (url, o) => { calls.push({ url, body: JSON.parse(o.body) }); const st = statuses[Math.min(i++, statuses.length - 1)]; return { status: st, ok: st >= 200 && st < 300, json: async () => ({ retry_after: 0.01 }) }; };
  f.calls = calls; return f;
}
function sec(o = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sec-"));
  const errs = [], timers = [];
  let t = 1_000_000;
  const s = createSecurity({ dataDir: dir, res: "sixski-admin", err: (m) => errs.push(m), fetchFn: o.fetch, now: () => t, timers: { setTimeout: (f) => { timers.push(f); return timers.length; }, clearTimeout() {} } });
  return { s, dir, errs, timers, run: async () => { for (let k = 0; k < 40 && timers.length; k++) { t += 50; await timers.shift()(); await new Promise((r) => setImmediate(r)); } }, adv: (ms) => { t += ms; } };
}

(async () => {
  // ---------- URL ----------
  ok("url: discord webhook accepted", URL_RE.test(URL) && URL_RE.test(URL.replace("discord.com", "discordapp.com")) && URL_RE.test(URL.replace("discord.com", "canary.discord.com")));
  ok("url: other sites refused", !URL_RE.test("https://evil.com/api/webhooks/123456789/abcdefghijklmnopqrstuvwxyz") && !URL_RE.test("http://discord.com/api/webhooks/123456789/abcdefghijklmnopqrstuvwxyz"));
  {
    const f = fakeFetch([204]); const x = sec({ fetch: f });
    ok("no url: nothing queued", x.s.discord("ban", "x") === false);
    ok("bad url refused with message", /Webhook ของ Discord/.test(x.s.setUrl("https://example.com/x").error));
    ok("good url saved", x.s.setUrl(URL).ok && JSON.parse(fs.readFileSync(path.join(x.dir, "security.json"), "utf8")).discord.url === URL);
    ok("view masks the url", !JSON.stringify(x.s.view()).includes("abcdefghijklmnop") && x.s.view().discord.url.startsWith("…/webhooks/1234"));
    x.s.discord("ban", "🚫 แบน A"); x.s.discord("kick", "👢 เตะ B"); x.s.discord("join", "เข้า C");
    await x.run();
    ok("batched into one post, join is off by default", f.calls.length === 1 && /แบน A/.test(f.calls[0].body.content) && /เตะ B/.test(f.calls[0].body.content) && !/เข้า C/.test(f.calls[0].body.content), JSON.stringify(f.calls));
    ok("mentions disabled", JSON.stringify(f.calls[0].body.allowed_mentions) === JSON.stringify({ parse: [] }));
    ok("safe() breaks @everyone and markdown", x.s.safe("@everyone **x**") === "@\u200beveryone \\*\\*x\\*\\*");
    for (let i = 0; i < 60; i++) x.s.discord("ban", "บรรทัดยาว ".repeat(10) + i);
    await x.run();
    ok("long queue split under 2000 chars", f.calls.length >= 3 && f.calls.every((c) => c.body.content.length <= 1900));
    ok("setOn turns a kind on", x.s.setOn("join", true).ok && x.s.discord("join", "j") === true);
  }
  {
    const f = fakeFetch([429, 204]); const x = sec({ fetch: f }); x.s.setUrl(URL);
    x.s.discord("ban", "หลัง 429"); await x.run(); x.adv(100); await x.run();
    x.s.discord("ban", "kick timer"); await x.run();
    ok("429: waits and re-sends", f.calls.filter((c) => /หลัง 429/.test(c.body.content)).length === 2, JSON.stringify(f.calls.map((c) => c.body.content)));
  }
  {
    const f = fakeFetch([404]); const x = sec({ fetch: f }); x.s.setUrl(URL);
    const r = await x.s.test("Admin");
    ok("test: 404 reported with hint + console error", !r.ok && /webhook deleted/.test(r.error) && x.errs.some((e) => /discord test failed/.test(e)));
    ok("view shows last error", /404/.test(x.s.view().discord.stat.lastErr));
  }
  {
    const f = fakeFetch([204]); const x = sec({ fetch: f }); x.s.setUrl(URL);
    ok("test: ok", (await x.s.test("Admin")).ok && /ทดสอบ/.test(f.calls[0].body.content));
  }
  {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "sec-")); fs.writeFileSync(path.join(dir, "security.json"), "{broken");
    const errs = []; createSecurity({ dataDir: dir, res: "r", err: (m) => errs.push(m) });
    ok("broken file: renamed + logged", fs.existsSync(path.join(dir, "security.json.bad")) && errs.some((e) => /broken/.test(e)));
  }
  // ---------- เฝ้าระวัง ----------
  {
    const f = fakeFetch([204]); const x = sec({ fetch: f }); x.s.setUrl(URL);
    const kicked = [], banned = [];
    x.s.setActions({ keyOf: (p) => p.acc, nameOf: (p) => p.name, exempt: (p) => !!p.admin, kick: (p, w) => kicked.push([p.name, w]), ban: (p, w) => banned.push([p.name, w]) });
    const bad = { acc: "a1", name: "Bad" };
    for (let i = 0; i < 5; i++) x.s.report(bad, "ทดสอบ", { res: "test" });
    ok("under kickAt (6): logged only", kicked.length === 0 && x.errs.filter((e) => /WATCH Bad/.test(e)).length === 5);
    const r = x.s.report(bad, "ทดสอบ", { res: "test" });
    ok("reaches kickAt: kicked", r.action === "kick" && kicked.length === 1);
    ok("score reset after kick", x.s.scoreOf(bad) === 0);
    const adm = { acc: "a2", name: "Adm", admin: true };
    for (let i = 0; i < 10; i++) x.s.report(adm, "ทดสอบ", { pts: 3 });
    ok("admin never kicked", kicked.length === 1);
    x.s.setWatch({ banAt: 10 });
    x.s.report(bad, "เสกของ", { pts: 10 });
    ok("banAt: banned", banned.length === 1 && /เสกของ/.test(banned[0][1]));
    x.adv(11 * 60e3);
    x.s.setWatch({ banAt: 0 });
    x.s.report(bad, "a", { pts: 5 }); x.adv(11 * 60e3);
    ok("old points expire after windowMin", x.s.scoreOf(bad) === 0);
    const p = { acc: "a3", name: "Spam" };
    let allowed = 0; for (let i = 0; i < 15; i++) if (x.s.rate(p, "pick", 10, 5000)) allowed++;
    ok("rate: 10 allowed, rest refused, reported once", allowed === 10 && x.errs.filter((e) => /Spam .*ถี่ผิดปกติ/.test(e)).length === 1);
    await x.run();
    ok("cheat alerts sent to discord", f.calls.some((c) => /⚠️ \*\*Bad\*\*/.test(c.body.content) && /เตะออกแล้ว/.test(c.body.content)));
    x.s.setWatch({ on: false });
    ok("watch off: nothing", x.s.report(bad, "x").action === "off");
    ok("watch settings clamp", x.s.setWatch({ kickAt: -5, windowMin: 99999 }).ok && x.s.get().watch.kickAt === 0 && x.s.get().watch.windowMin === 1440);
  }

  // ---------- เชื่อมกับเมนูแอดมิน ----------
  {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "adm-"));
    const resDir = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(path.join(resDir, "server"), { recursive: true });
    fs.copyFileSync(path.join(__dirname, "..", "package.json"), path.join(resDir, "package.json"));
    fs.copyFileSync(path.join(__dirname, "..", "server", "security.js"), path.join(resDir, "server", "security.js")); for (const f of ["snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(__dirname, "..", "server", f), path.join(resDir, "server", f));
    fs.mkdirSync(path.join(root, "data", "sixski-admin"), { recursive: true });
    fs.writeFileSync(path.join(root, "data", "sixski-admin", "security.json"), JSON.stringify({ discord: { url: URL, on: { join: true } } }));
    const f = fakeFetch([204]); const errors = [], logs = [], players = [], on = {}, cl = {}, timers = [];
    const ctx = {
      require, console: { log: (m) => logs.push(String(m)), warn() {}, error: (m) => errors.push(String(m)) }, process: { cwd: () => root }, fetch: f,
      Events: { on: (n, fn) => { (on[n] = on[n] || []).push(fn); }, onClient: (n, fn) => { cl[n] = fn; } },
      Exports: { get: () => null, register() {} },
      PlayerManager: { getAll: () => players }, setInterval: () => 0, clearInterval() {}, setTimeout: (fn) => { timers.push(fn); return timers.length; }, clearTimeout() {}, JSON, Date, Math,
    };
    vm.createContext(ctx);
    const src = fs.readFileSync(path.join(__dirname, "..", "server", "main.js"), "utf8");
    vm.runInContext(src + "\n;outranks = () => true; globalThis.__A = ACTIONS; globalThis.__I = INFO_ACTIONS; globalThis.__rk = rk; globalThis.__HEAD = HEAD;", ctx, { filename: "main.js" });
    const run = async () => { for (let n = 0; n < 50 && timers.length; n++) { const fn = timers.shift(); try { await fn(); } catch { /* */ } await new Promise((r) => setImmediate(r)); } };
    const mk = (id, name, extra = {}) => { const p = { id, nickname: name, accountId: "acc" + id + "aaaaaaaaaaaa", got: [], kicked: null, emit(e, d) { p.got.push([e, JSON.parse(d)]); }, kick(r) { p.kicked = r; }, ...extra }; players.push(p); return p; };
    const admin = mk(1, "Admin"); ctx.__rk.members[admin.accountId] = { rank: ctx.__HEAD.id, name: "Admin" };
    const joe = mk(2, "Joe", { steamId: "76561198000000002" });
    (on.playerConnect || []).forEach((h) => h(joe));
    for (let i = 0; i < 2; i++) cl["sixski:act"](joe, JSON.stringify({ type: "heal", targetId: 2 }));
    ok("main: non-admin admin command reported (3 pts each) and refused", errors.filter((e) => /WATCH Joe .*เรียกคำสั่งแอดมิน "heal"/.test(e)).length === 2 && !!joe.kicked, errors.join("\n"));
    ok("main: kicked by the watcher at 6 points", /ระบบเฝ้าระวัง/.test(joe.kicked || ""));
    const sp = mk(3, "Spam");
    for (let i = 0; i < 45; i++) cl["sixski:act"](sp, JSON.stringify({ type: "nope" }));
    ok("main: sixski:act flood reported", errors.some((e) => /WATCH Spam .*sixski:act.*ถี่ผิดปกติ/.test(e)));
    const t4 = mk(4, "Cheater");
    ctx.__A.ban(admin, { targetId: 4, reason: "เสกของ" });
    let rej = null; (on.playerConnecting || []).forEach((h) => h({ accountId: t4.accountId, nickname: "Cheater", reject: (m) => { rej = m; } }));
    ctx.__I.secTest[1](admin, {});
    await run();
    const all = f.calls.map((c) => c.body.content).join("\n");
    ok("main: discord got join, ban, banTry, cheat, test", /เข้าเซิร์ฟ/.test(all) && /🚫 แบน \*\*Cheater\*\* โดย Admin · เหตุผล: เสกของ/.test(all) && /⛔ \*\*Cheater\*\* พยายามเข้า/.test(all) && /⚠️ \*\*Joe\*\*/.test(all) && /ทดสอบ/.test(all), all);
    ctx.__I.secGet[1](admin, {});
    const view = admin.got.filter((g) => g[0] === "sixski:data" && g[1].kind === "security").pop()[1].data;
    ok("main: secGet sends masked view", view.discord.set && !JSON.stringify(view).includes("abcdefghij"));
    ctx.__I.secUrl[1](admin, { url: "https://bad.example/x" });
    ok("main: bad url refused", admin.got.some((g) => g[0] === "sixski:notify" && /Webhook ของ Discord/.test(g[1].msg)));
    ok("main: no unexpected errors", !errors.some((e) => /failed/.test(e) && !/discord/.test(e)), errors.filter((e) => /failed/.test(e)).join("\n"));
  }

  // ---------- หน้า ----------
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => { const d = p ? JSON.parse(p) : null; if (d) window.sent.push(d); }; });
  await page.goto("file://" + path.join(__dirname, "..", "ui", "index.html"));
  const fire = (name, d) => page.evaluate(([n, x]) => window.dispatchEvent(new CustomEvent(n, { detail: x })), [name, d]);
  await fire("ui:boot", { pos: null, perms: { security: true }, me: { name: "A", id: "1" }, state: {}, players: [] });
  await page.evaluate(() => go("security"));
  ok("ui: asks secGet", (await page.evaluate(() => window.sent)).some((x) => x.action === "secGet"));
  const EV = { ban: "แบน / ปลดแบน", kick: "เตะ", banTry: "คนโดนแบนพยายามเข้า", cheat: "แจ้งเตือนโกง", give: "แอดมินให้ไอเทม / เงิน", rank: "เปลี่ยนยศ", admin: "คำสั่งแอดมินอื่น ๆ", join: "ผู้เล่นเข้า / ออก" };
  const view = (set) => ({ discord: { set, url: set ? "…/webhooks/1234…/abcd…" : "", on: { ban: true, kick: true, banTry: true, cheat: true, give: true, rank: true, admin: false, join: false }, events: EV, stat: { ok: 3, lastOk: Date.now(), lastErr: "", queued: 0 } }, watch: { on: true, windowMin: 10, kickAt: 6, banAt: 0 } });
  await fire("ui:data", { kind: "security", data: view(false) });
  let t = await page.$eval("#content", (e) => e.textContent);
  ok("ui: no url -> how-to + switches disabled", /Webhooks › Webhook ใหม่/.test(t) && await page.$eval('[data-secon="ban"]', (e) => e.disabled));
  await page.click('[data-sec="url"]');
  await page.fill("#ask-in", "https://example.com/nope"); await page.click("#sheet-box [data-ok]");
  ok("ui: bad url blocked in the box", await page.$eval("#ask-in", (e) => e.classList.contains("bad")));
  await page.fill("#ask-in", URL); await page.click("#sheet-box [data-ok]");
  ok("ui: good url sent", (await page.evaluate(() => window.sent)).some((x) => x.action === "secUrl" && x.url === URL));
  await fire("ui:data", { kind: "security", data: view(true) });
  t = await page.$eval("#content", (e) => e.textContent);
  ok("ui: set -> masked url + status", /…\/webhooks\/1234…/.test(t) && /ส่งแล้ว 3 ครั้ง/.test(t));
  await page.click('[data-secon="join"]');
  ok("ui: switch sends secOn", (await page.evaluate(() => window.sent)).some((x) => x.action === "secOn" && x.kind === "join" && x.on === true));
  await page.click('[data-sec="test"]');
  ok("ui: test button", (await page.evaluate(() => window.sent)).some((x) => x.action === "secTest"));
  await page.click('[data-sec="kickAt"]'); await page.click("#sheet-box [data-pick='10']");
  ok("ui: kickAt pick", (await page.evaluate(() => window.sent)).some((x) => x.action === "secWatch" && x.patch.kickAt === 10));
  await page.click('[data-secw="on"]');
  ok("ui: watch switch", (await page.evaluate(() => window.sent)).some((x) => x.action === "secWatch" && x.patch.on === false));
  if (process.argv[2]) await page.screenshot({ path: process.argv[2], fullPage: true });
  ok("ui: no page errors", errs.length === 0, errs.join(" | "));
  await b.close();
  console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
