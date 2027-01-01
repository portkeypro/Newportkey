// เทส v1.19.0 เสียงพูดและซับของเกม: เซิร์ฟจำลอง + หน้าตั้งค่าเซิร์ฟจริง · node sixski-admin/test/voices.test.js [โฟลเดอร์ภาพ]
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
const DIR = path.join(__dirname, "..");
let pass = 0, fail = 0; const ok = (n, c, i) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } };
function world({ root, audio = "ok", perms } = {}) {
  root = root || fs.mkdtempSync(path.join(os.tmpdir(), "vo-"));
  const res = path.join(root, "resources", "sixski-admin"); fs.mkdirSync(path.join(res, "server"), { recursive: true });
  fs.copyFileSync(path.join(DIR, "package.json"), path.join(res, "package.json")); for (const f of ["security.js", "snapshots.js", "serverlog.js", "weather.js"]) fs.copyFileSync(path.join(DIR, "server", f), path.join(res, "server", f));
  const w = { root, calls: [], players: [], cl: {}, on: {}, audio };
  const ctx = { require, console: { log() {}, warn() {}, error() {} }, process: { cwd: () => root }, setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
    Events: { on: (n, f) => { (w.on[n] ||= []).push(f); }, onClient: (n, f) => { w.cl[n] = f; } }, Exports: { get: () => null, register() {} }, PlayerManager: { getAll: () => w.players } };
  if (audio !== "none") ctx.Audio = { setDialoguePolicy: (p) => { if (w.audio === "throw") throw new Error("x"); if (w.audio === "refuse") return false; w.calls.push({ ...p }); return true; } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(DIR, "server", "main.js"), "utf8") + `\n;can = (p, k) => (p.perms || []).includes(k); rankOf = (p) => ((p.perms || []).length ? { id: "t", name: "T", perms: [] } : null); globalThis.__c = checkLines;`, ctx);
  w.check = ctx.__c;
  w.mk = (id, perms) => { const p = { id, nickname: "P" + id, accountId: "acc" + id, perms, got: [], emit(e, d) { p.got.push([e, JSON.parse(d)]); }, sendChat() {}, setDamageTakenMultiplier() {} }; w.players.push(p); return p; };
  w.act = (p, d) => w.cl["sixski:act"](p, JSON.stringify(d));
  w.data = (p) => p.got.filter((g) => g[0] === "sixski:data" && g[1].kind === "settings").map((g) => g[1].data).at(-1);
  return w;
}
const S = JSON.stringify;
(async () => {
  let w = world(), a = w.mk(1, ["voices"]), b = w.mk(2, ["weather"]);
  ok("เปิดเซิร์ฟแล้วปิดเตา NPC ของเกม NPC ที่วางเอง · ศัตรูเปิด · ไม่แตะเสียงผู้เล่น", S(w.calls) === S([{ floo: false, world: false, characters: false, npcs: true }]), w.calls);
  w.act(a, { type: "setGet" }); ok("มีแค่สิทธิ์เสียงพูดก็เปิดหน้าตั้งค่าได้", w.data(a) && w.data(a).voices.npcs === true, a.got);
  w.act(a, { type: "setVoice", k: "world", on: true }); ok("เปิดทีละแบบ แบบอื่นคงเดิม", S(w.calls.at(-1)) === S({ floo: false, world: true, characters: false, npcs: true }) && w.data(a).voices.world === true && w.data(b).voices.world === true, w.calls);
  const n = w.calls.length; w.act(b, { type: "setVoice", k: "floo", on: true }); ok("ไม่มีสิทธิ์เปลี่ยนไม่ได้", w.calls.length === n);
  w.act(a, { type: "setVoice", k: "player", on: false }); w.act(a, { type: "setVoice", k: "constructor", on: false }); w.act(a, { type: "setVoice" }); ok("ชื่อที่ไม่รู้จักไม่มีผล", w.calls.length === n);
  const v = world({ root: w.root }); ok("รีสตาร์ทแล้วจำค่า", v.calls[0].world === true && v.calls[0].floo === false, v.calls);
  ok("/admincheck บอกสถานะ", v.check(v.mk(1, ["voices"])).some((l) => /Game voices: OK - Floo off, game NPCs ON, our NPCs off, enemies ON/.test(l)), v.check(v.players[0]));
  for (const audio of ["none", "throw", "refuse"]) { const x = world({ audio }), p = x.mk(1, ["voices"]); x.act(p, { type: "setVoice", k: "floo", on: true }); x.act(p, { type: "setGet" }); ok(`เกมไม่รองรับ (${audio}): ไม่พัง ไม่จำค่าผิด`, x.data(p).voices.floo === false && x.check(p).some((l) => /voices: FAIL/.test(l))); }

  const br = await chromium.launch(), page = await br.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: process.argv[2] ? 2 : 1 }), errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.setDefaultTimeout(4000);
  await page.route("**/*", (r) => { const u = new URL(r.request().url()), f = path.join(DIR, u.pathname); if (u.host !== "sx.test" || !fs.existsSync(f)) return r.fulfill({ status: 404, body: "" }); return r.fulfill({ body: fs.readFileSync(f), contentType: { ".css": "text/css", ".html": "text/html", ".js": "application/javascript" }[path.extname(f)] || "application/octet-stream" }); });
  await page.addInitScript(() => { window.sent = []; window.callEvent = (n, p) => window.sent.push([n, p ? JSON.parse(p) : null]); });
  await page.goto("http://sx.test/ui/index.html"); const fire = (n, d) => page.evaluate(([n, d]) => window.dispatchEvent(new CustomEvent(n, { detail: d })), [n, d]);
  const set = (voices) => fire("ui:data", { kind: "settings", data: { h: 12, m: 0, tags: "all", weathers: [], seasons: [], voices } });
  await fire("ui:boot", { head: false, perms: { voices: true }, me: { name: "Boss", id: "1" }, state: {}, players: [], exts: [] }); await page.waitForTimeout(300);
  await set({ floo: false, world: false, characters: false, npcs: true }); await page.evaluate(() => go("settings")); await page.waitForTimeout(150);
  const on = () => page.$$eval("[data-voice]", (l) => l.map((e) => `${e.dataset.voice}:${e.classList.contains("on")}`).join());
  ok("หน้าเว็บ: สวิตช์ 4 ตัวตรงค่า", (await on()) === "floo:false,world:false,characters:false,npcs:true", await on());
  if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], "voices.png") });
  await page.click('[data-voice="floo"]'); const last = (await page.evaluate(() => window.sent.filter((x) => x[0] === "sixski:action").at(-1)))[1];
  ok("หน้าเว็บ: กดแล้วส่งคำสั่ง", S(last).includes('"setVoice"') || last.action === "setVoice", last); ok("หน้าเว็บ: ส่งแบบและค่าถูก", last.k === "floo" && last.on === true, last);
  await set({ floo: true, world: false, characters: false, npcs: true }); await page.waitForTimeout(80); ok("หน้าเว็บ: ค่าใหม่จากเซิร์ฟขึ้นทันที", (await on()).startsWith("floo:true"));
  await fire("ui:perms", { head: false, perms: { weather: true } }); await page.evaluate(() => { S.perms = { weather: true }; renderAll(); }); ok("ไม่มีสิทธิ์ = ไม่เห็นสวิตช์", (await on()) === "", await on());
  ok("ไม่มี error ในหน้า", !errs.length, errs);
  await br.close(); console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
})();
