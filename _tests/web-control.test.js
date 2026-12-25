// เทสเว็บควบคุมเซิร์ฟ: รัน PkWeb.cs จริงใน PowerShell แล้วยิง HTTP · node _tests/web-control.test.js [โฟลเดอร์รูป]
// มี playwright = เทสหน้าเว็บด้วย · Windows ใช้ PowerShell 5.1 ตัวเดียวกับเครื่องเซิร์ฟ
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), http = require("node:http"), net = require("node:net");
const { spawn } = require("node:child_process");
const REPO = path.join(__dirname, ".."), PORT = 18377, dir = fs.mkdtempSync(path.join(os.tmpdir(), "pkweb-"));
const f = (n) => path.join(dir, n), write = (n, t) => fs.writeFileSync(f(n), t), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const LOG = f("server.log"), OUT = f("out.txt");
write("host.ps1", `param($Repo,$Dir)
$ErrorActionPreference='Stop'
Add-Type -TypeDefinition ([IO.File]::ReadAllText("$Repo/web-control/PkWeb.cs"))
[PkWeb]::Start($Dir, "$Dir/server.log", $Repo, ${PORT}); [PkWeb]::MarkStarted(65)
$last=''
while (-not (Test-Path "$Dir/quit")) {
  try { $s=[IO.File]::ReadAllText("$Dir/set-state"); if ($s -and $s -ne $last) { $last=$s; [PkWeb]::State=$s } } catch {}
  while ($c=[PkWeb]::NextCommand()) { [IO.File]::AppendAllText("$Dir/out.txt", "cmd $c\`n") }
  $p=[PkWeb]::NextPower(); if ($p) { [IO.File]::AppendAllText("$Dir/out.txt", "power $($p[0]) by $($p[1])\`n") }
  Start-Sleep -Milliseconds 50
}
[PkWeb]::Stop()
`);
let host;
async function up() {
  fs.rmSync(f("quit"), { force: true });
  host = spawn(process.env.PWSH || (process.platform === "win32" ? "powershell" : "pwsh"), ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", f("host.ps1"), REPO, dir], { stdio: "inherit" });
  for (let i = 0; i < 150; i++) { try { await req("GET", "/"); return; } catch { await sleep(200); } }
  throw new Error("host did not start");
}
const down = () => new Promise((r) => { host.on("exit", r); write("quit", ""); });
function req(method, url, { body, cookie, ip, pk = true, headers = {} } = {}) {
  return new Promise((ok, no) => {
    const h = { ...headers }; if (pk) h["X-Pk"] = "1"; if (cookie) h.Cookie = `a=1; pk=${cookie}`; if (ip) h["X-Forwarded-For"] = ip; if (body !== undefined) h["Content-Length"] = Buffer.byteLength(body);
    const q = http.request({ host: "127.0.0.1", port: PORT, method, path: url, headers: h, agent: false }, (r) => { const c = []; r.on("data", (d) => c.push(d)); r.on("end", () => { const t = Buffer.concat(c).toString(); let j = null; try { j = JSON.parse(t); } catch { /* ไม่ใช่ json */ } ok({ code: r.statusCode, t, j, set: String(r.headers["set-cookie"] || ""), h: r.headers }); }); });
    q.on("error", no); q.end(body);
  });
}
const code = (c, acc, ms = 300000) => fs.appendFileSync(f("web-codes.txt"), `${c}\t${acc}\t${Date.now() + ms}\n`);
const access = (o) => write("web-access.txt", Object.entries(o).map(([a, r]) => `${a}\t${a.toUpperCase()}\t${r}\n`).join(""));
async function login(c, ip) { const r = await req("POST", "/api/login", { body: c, ip }); return { ...r, token: (/pk=([0-9a-f]{64});/.exec(r.set) || [])[1] }; }
const out = async (re) => { for (let i = 0; i < 40; i++) { try { if (re.test(fs.readFileSync(OUT, "utf8"))) return true; } catch { /* ยังไม่มี */ } await sleep(50); } return false; };
const live = () => write("web-live.json", JSON.stringify({ max: 32, next: "18:00", players: [{ n: "Aurora", h: "Gryffindor" }, { n: "<b>Tom</b>", h: "Slytherin" }, { n: "Mia", h: "" }] }));
let nextCode = 100000;
const enter = async (acc) => { const c = String(++nextCode); code(c, acc); return (await login(c, `ok-${c}`)).token; };

const tests = [];
const test = (n, fn) => tests.push([n, fn]);
test("หน้าเว็บ ฟอนต์ ไอคอน เปิดได้ · ไฟล์อื่นเปิดไม่ได้ · มีหัวความปลอดภัย", async () => {
  const r = await req("GET", "/", { pk: false }); assert.strictEqual(r.code, 200); assert.match(r.t, /ควบคุมเซิร์ฟ/); assert.match(r.h["content-security-policy"], /frame-ancestors 'none'/);
  for (const u of ["/app.js", "/pridi.css", "/icon.png"]) assert.strictEqual((await req("GET", u)).code, 200, u);
  for (const u of ["/PkWeb.cs", "/../start-server.ps1", "/web-codes.txt", "/%2e%2e/x"]) assert.strictEqual((await req("GET", u)).code, 404, u);
});
test("ยังไม่เข้า = ทำอะไรไม่ได้ · เว็บอื่นสั่งแทนไม่ได้", async () => {
  for (const [m, u] of [["GET", "/api/state"], ["POST", "/api/cmd"], ["POST", "/api/power"]]) assert.strictEqual((await req(m, u, { body: "stop" })).code, 401);
  assert.strictEqual((await req("GET", "/api/state", { cookie: "a".repeat(64) })).code, 401);
  const t = await enter("full"); assert.strictEqual((await req("POST", "/api/cmd", { cookie: t, body: "x", pk: false })).code, 400);
});
test("เลขเข้าเว็บ: ใช้ได้ครั้งเดียว หมดอายุ ไม่มีสิทธิ์ · คุกกี้ปลอดภัย", async () => {
  code("111111", "full"); const r = await login("111111", "a"); assert.strictEqual(r.code, 200); assert.match(r.set, /HttpOnly; Secure; SameSite=Strict/);
  assert.strictEqual((await login("111111", "a")).code, 403); code("222222", "full", -1000); assert.strictEqual((await login("222222", "a")).j.error, "code");
  code("333333", "none"); assert.strictEqual((await login("333333", "a")).j.error, "rights");
  assert.ok(!fs.readFileSync(f("web-sessions.txt"), "utf8").includes(r.token), "ต้องไม่เก็บ token ตรงๆ");
});
test("เดาเลข: ผิด 5 ครั้งล็อกที่อยู่นั้น คนอื่นยังเข้าได้", async () => {
  for (let i = 0; i < 5; i++) assert.strictEqual((await login("000000", "bad")).code, 403);
  code("444444", "full"); assert.strictEqual((await login("444444", "bad")).code, 429); assert.strictEqual((await login("444444", "good")).code, 200);
});
test("สิทธิ์ตามยศ: ดูอย่างเดียว / กดปุ่ม / พิมพ์คำสั่ง · ถอดสิทธิ์มีผลทันที", async () => {
  const v = await enter("view"), p = await enter("pow"), c = await enter("cmd");
  assert.strictEqual((await req("GET", "/api/state", { cookie: v })).j.name, "VIEW");
  for (const [t, w, n] of [[v, 403, 403], [p, 403, 200], [c, 200, 403]]) {
    assert.strictEqual((await req("POST", "/api/cmd", { cookie: t, body: "status" })).code, w);
    assert.strictEqual((await req("POST", "/api/power", { cookie: t, body: "restart" })).code, n);
  }
  assert.ok(await out(/power restart by POW/)); assert.ok(await out(/cmd status/));
  access({ view: "v", cmd: "v", full: "vpc" }); assert.strictEqual((await req("POST", "/api/cmd", { cookie: c, body: "status" })).code, 403);
  assert.strictEqual((await req("GET", "/api/state", { cookie: p })).j.error, "rights"); access({ view: "v", pow: "vp", cmd: "vc", full: "vpc" });
});
test("คำสั่ง: ภาษาไทยได้ · ขึ้นบรรทัดใหม่แอบสั่งซ้อนไม่ได้ · ยาวเกินไม่รับ · มีประวัติ", async () => {
  const t = await enter("full"); assert.strictEqual((await req("POST", "/api/cmd", { cookie: t, body: "say สวัสดี\r\nstop\u2028x" })).code, 200);
  assert.ok(await out(/cmd say สวัสดี stop x\n/)); assert.strictEqual((await req("POST", "/api/cmd", { cookie: t, body: " \n" })).code, 400);
  await assert.rejects(req("POST", "/api/cmd", { cookie: t, body: "x".repeat(5000) }));
  const a = (await req("GET", "/api/state", { cookie: t })).j.audit[0]; assert.deepStrictEqual(a.slice(1), ["FULL", "> say สวัสดี stop x"]);
});
test("ปุ่มตามสถานะ: เปิดได้เฉพาะตอนปิด · ตอนปิดพิมพ์คำสั่งไม่ได้", async () => {
  const t = await enter("full"), go = async (b) => (await req("POST", "/api/power", { cookie: t, body: b })).code;
  assert.strictEqual(await go("start"), 409); assert.strictEqual(await go("rm"), 400);
  write("set-state", "off"); await sleep(300); assert.strictEqual(await go("stop"), 409); assert.strictEqual((await req("POST", "/api/cmd", { cookie: t, body: "x" })).code, 409);
  assert.strictEqual(await go("start"), 200); assert.ok(await out(/power start by FULL/)); write("set-state", "on"); await sleep(300);
});
test("หน้าจอเซิร์ฟ: ต่อบรรทัดใหม่ ไม่ตัดกลางบรรทัด · ไฟล์หมุนเริ่มใหม่ · ไฟล์ใหญ่เอาแค่ท้าย", async () => {
  const t = await enter("full"), get = async (p) => (await req("GET", `/api/state${p === undefined ? "" : `?pos=${p}`}`, { cookie: t })).j.log;
  fs.rmSync(LOG, { force: true }); assert.strictEqual(await get(), null);
  fs.writeFileSync(LOG, "\u001b[32mหนึ่ง\u001b[0m \"q\" \\\r\nครึ่ง"); let l = await get(); assert.strictEqual(l.text, "หนึ่ง \"q\" \\\n");
  fs.appendFileSync(LOG, "บรรทัด\n"); l = await get(l.pos); assert.deepStrictEqual([l.text, l.fresh], ["ครึ่งบรรทัด\n", false]); assert.strictEqual((await get(l.pos)).text, "");
  fs.writeFileSync(LOG, "ใหม่\n"); l = await get(l.pos); assert.deepStrictEqual([l.text, l.fresh], ["ใหม่\n", true]);
  fs.writeFileSync(LOG, "ก".repeat(30) + "\n" + "แถว\n".repeat(50000)); l = await get(); assert.ok(l.text.length < 60000 && /^(แถว\n)+$/.test(l.text));
});
test("รีสตาร์ทตัวเปิดเซิร์ฟ: ยังไม่ต้องเข้าใหม่ · ออกจากเว็บแล้วใช้ต่อไม่ได้", async () => {
  const t = await enter("full"); await down(); await up(); live(); const s = (await req("GET", "/api/state", { cookie: t })).j; assert.strictEqual(s.name, "FULL"); assert.ok(s.up >= 65 && s.up < 90); assert.strictEqual(s.live.players.length, 3); assert.ok(s.audit.length > 3);
  await req("POST", "/api/logout", { cookie: t }); assert.strictEqual((await req("GET", "/api/state", { cookie: t })).code, 401);
});
test("ต่อค้างไว้เฉยๆ หลายสาย คนอื่นยังใช้ได้", async () => {
  const s = []; for (let i = 0; i < 40; i++) { const c = net.connect(PORT, "127.0.0.1"); c.on("error", () => {}); c.write("GET / HT"); s.push(c); }
  await sleep(200); assert.strictEqual((await req("GET", "/")).code, 200); s.forEach((c) => c.destroy());
});
let pw = null; try { pw = require("playwright"); } catch { /* ไม่มี = ข้าม */ }
if (pw) test("หน้าเว็บจริงในเบราว์เซอร์: ใส่เลข พิมพ์คำสั่ง ยืนยันปิด ถอดสิทธิ์", async () => {
  const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 1060, height: 1120 } }), errs = [];
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/status of 4/.test(m.text())) errs.push(m.text()); });
  const shot = async (n) => { if (process.argv[2]) await p.screenshot({ path: path.join(process.argv[2], n) }); };
  try {
    fs.writeFileSync(LOG, "[06:40:01] Server successfully started\n[06:40:02] [Portkey_Status] v1.3.0 ready\n"); live();
    await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector("#lf"); await p.fill("#code", "999999"); await p.click("#lf button"); await p.waitForFunction(() => /ไม่ถูกต้อง/.test(document.querySelector("#lm").textContent)); await shot("web-login.png");
    code("555555", "full"); await p.fill("#code", "555555"); await p.click("#lf button"); await p.waitForSelector("#app:not([hidden])");
    assert.match(await p.innerText("#s"), /ออนไลน์/); assert.strictEqual(await p.innerText("#n"), "3 / 32"); assert.strictEqual(await p.innerText("#nx"), "18:00 น."); assert.match(await p.innerText("#ps"), /สลิธีริน\s*1 คน\s*<b>Tom<\/b>/); assert.match(await p.innerText("#l"), /v1\.3\.0 ready/);
    await p.fill("#c", "restart Portkey_Status"); await p.press("#c", "Enter"); assert.ok(await out(/cmd restart Portkey_Status/)); fs.appendFileSync(LOG, "[06:41:10] ใหม่ <i>x</i>\n"); await p.waitForFunction(() => /<i>x/.test(document.querySelector("#l").textContent)); live(); await shot("web-app.png");
    await p.fill("#c", "stop"); await p.press("#c", "Enter"); assert.match(await p.innerText("#qt"), /ปิดทั้งเซิร์ฟ/); await p.click("#no"); assert.ok(!/cmd stop\n/.test(fs.readFileSync(OUT, "utf8")));
    await p.click("#off"); assert.match(await p.innerText("#qt"), /ผู้เล่น 3 คน/); await p.click("#yes"); assert.ok(await out(/power stop by FULL/));
    write("set-state", "off"); await p.waitForFunction(() => /ปิดอยู่/.test(document.querySelector("#s").textContent)); assert.ok(await p.isEnabled("#on")); assert.ok(await p.isDisabled("#send")); write("set-state", "on");
    await p.reload(); await p.waitForSelector("#app:not([hidden])"); await p.setViewportSize({ width: 390, height: 800 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390); await shot("web-phone.png");
    access({ full: "v" }); await p.waitForSelector("#f", { state: "hidden" }); assert.ok(!(await p.isVisible("#pw"))); access({}); await p.waitForSelector("#lf"); assert.match(await p.innerText("#lm"), /ไม่มีสิทธิ์/); assert.deepStrictEqual(errs, []);
  } finally { await b.close(); }
});

(async () => {
  let n = 0;
  access({ view: "v", pow: "vp", cmd: "vc", full: "vpc" }); write("web-codes.txt", ""); write("server.log", "");
  await up();
  for (const [name, fn] of tests) { try { await fn(); n++; console.log(`ok - ${name}`); } catch (e) { console.log(`FAIL - ${name}\n${e.stack}`); process.exitCode = 1; } }
  await down(); fs.rmSync(dir, { recursive: true, force: true });
  console.log(`${n}/${tests.length} passed`);
})();
