// เทสปุ่มรี / ปิด / ยกเลิกในเว็บทั้งเส้นทาง: PkWeb.cs + ลูปของ start-server.ps1 + Portkey_Status ตัวจริง คุยกันผ่านไฟล์จริง
// + Update Database: โหลด zip จากเว็บปลอม แตกไฟล์ เปลี่ยนรุ่น ย้อนรุ่น ด้วย base-update.ps1 ตัวจริง · ประกาศจากเว็บ
// node _tests/web-power.test.js · PART=power / PART=base = ทีละครึ่ง (รันพร้อมกันได้) · ต้องมี pwsh (ตั้งที่อยู่ได้ด้วย PWSH=...) · Windows ใช้ PowerShell 5.1
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), http = require("node:http");
const { spawn } = require("node:child_process");
const REPO = path.join(__dirname, ".."), PART = process.env.PART || "", PORT = PART === "base" ? 18388 : 18378, root = fs.mkdtempSync(path.join(os.tmpdir(), "pkpower-")), DATA = path.join(root, "data", "Portkey_Status");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), data = (n) => path.join(DATA, n);

// ฝั่งเซิร์ฟเกม: Portkey_Status จริง + ผู้เล่น 1 คน
if (process.argv[2] === "game") {
  const boss = { id: 1, accountId: "a0", nickname: "BOSS" };
  global.PlayerManager = { getAll: () => [boss] }; global.Chat = { sendToPlayer: (p, t) => console.log(`CHAT ${t}`) }; global.fetch = async () => { throw new Error("off"); };
  const host = { registerPerms() {}, registerPage: () => true, unregisterPage() {}, can: () => true, announce: (by, d) => { console.log(`ANN ${JSON.stringify([by, d])}`); return true; }, log: (...a) => console.log(`LOG ${JSON.stringify(a)}`), refreshPage() {}, notify() {} };
  global.Exports = { register() {}, get: (n) => (n === "sixski-admin" ? host : null) }; global.Events = { on() {} };
  require(path.join(REPO, "Portkey_Status", "server", "main.js"));
  return;
}

fs.mkdirSync(DATA, { recursive: true }); fs.mkdirSync(path.join(root, "logs")); fs.mkdirSync(path.join(root, "resources"));
fs.writeFileSync(path.join(root, "server.json"), '{"maxplayers":32}'); fs.writeFileSync(path.join(root, "logs", "hogwarts-mp.log"), "x\n");
fs.writeFileSync(data("web.json"), '{"url":"https://x.example/"}'); fs.writeFileSync(data("web-users.json"), JSON.stringify({ a0: { name: "BOSS", at: Date.now() } }));
fs.writeFileSync(path.join(root, "loop.ps1"), `param($Repo, $Root)
$ErrorActionPreference = 'Stop'
$quiet = @{}; if ($PSVersionTable.PSVersion.Major -gt 5) { $quiet.IgnoreWarnings = $true; $quiet.WarningAction = 'SilentlyContinue' }
Add-Type @quiet -TypeDefinition ([IO.File]::ReadAllText("$Repo/web-control/PkWeb.cs"))
$src = [IO.File]::ReadAllText("$Repo/start-server.ps1").Replace('$PSScriptRoot', '$Repo') -replace "\`r", ''
$DataDir = "$Root/data/Portkey_Status"; $WebPower = "$DataDir/web-power.request"; $Request = "$DataDir/restart.request"; $Beat = "$DataDir/launcher.json"; $WebWaitSec = 15; $Version = 'test'; $WebLoaded = $true
function Say($x) { Write-Host "SAY $x" }
# ฟังก์ชันและลูปมาจาก start-server.ps1 ตรงๆ
foreach ($n in 'Test-Web', 'Set-Web', 'Add-WebAudit', 'Get-WebPower', 'Write-Beat', 'Invoke-BaseSwap', 'Update-Base', 'Undo-Base') { $i = $src.IndexOf("function $n"); $j = $src.IndexOf("\`nfunction ", $i + 5); . ([scriptblock]::Create($src.Substring($i, $j - $i))) }
$a = $src.IndexOf('            if ($WebLoaded) {'); $c = $src.IndexOf('            if ($asked) { Stop-Server', $a); if ($a -lt 0 -or $c -lt 0) { throw 'loop not found in start-server.ps1' }
$run = [scriptblock]::Create($src.Substring($a, $c - $a))
# ตัวเซิร์ฟปลอม: เลขรุ่นอยู่หลังเลข commit 40 ตัวเหมือนของจริง
function Fake-Exe($to, $v) { New-Item -ItemType Directory -Force $to | Out-Null; [IO.File]::WriteAllText("$to/ArcaneMPServer.exe", "MZ" + ("x" * 5000) + ("ab" * 20) + "\`0" + $v + "\`0\`0" + ("cd" * 20) + "\`0" + "46.0.0\`0"); [IO.File]::WriteAllText("$to/libnode.dll", "MZ dll $v") }
Fake-Exe $Root '1.20.0'
foreach ($v in '1.20.0', '1.20.1') { Fake-Exe "$Root/zip/ArcaneMP-$v/server" $v; New-Item -ItemType Directory -Force "$Root/zip/ArcaneMP-$v/client" | Out-Null; [IO.File]::WriteAllText("$Root/zip/ArcaneMP-$v/client/Game.exe", 'MZ client'); Compress-Archive "$Root/zip/ArcaneMP-$v" "$Root/$v.zip" }
Fake-Exe "$Root/zip/Other/server" '1'; Compress-Archive "$Root/zip/Other" "$Root/bad.zip"
[PkWeb]::Shell = (Get-Process -Id $PID).Path; [PkWeb]::BaseUrl = '^http://127[.]0[.]0[.]1:[0-9]+/[a-z0-9.]+$'; [PkWeb]::BaseArgs = '-AllowUnsigned'; [PkWeb]::TagHost = 'http://127.0.0.1:${PORT + 1}'; [PkWeb]::BaseFree = 1
[PkWeb]::Start($DataDir, "$Root/logs/hogwarts-mp.log", $Repo, ${PORT})
while ($true) {
  Set-Web 'off'; Update-Base
  $began = Get-Date; Write-Beat; [PkWeb]::MarkStarted(0); $asked = ''; $typeAt = Get-Date; $webAsk = $null; $webSince = $null; $webMins = 0; $webAlone = $false; $n = 0
  while (-not $asked) { . $run; if (++$n % 10 -eq 0) { Write-Beat; $v = [PkWeb]::BaseVerdict([int]((Get-Date) - $began).TotalSeconds); if ($v) { Write-Host "VERDICT $v" } }; if (Test-Path "$Root/crash") { Remove-Item "$Root/crash"; Write-Host "UNDO $(Undo-Base 'exit 3 4')"; break }; Start-Sleep -Milliseconds 100 }
  Write-Host "STOPSERVER $asked"
}
`);

let text = "", kids = [];
const start = (cmd, args) => { const k = spawn(cmd, args); k.stdout.on("data", (d) => { text += d; }); k.stderr.on("data", (d) => { text += d; }); kids.push(k); };
const until = async (f, ms, what) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) { try { if (await f()) return; } catch { /* ยังไม่พร้อม */ } } throw new Error(`timeout: ${what}\n${text}`); };
const req = (method, url, body, cookie) => new Promise((ok, no) => {
  const h = { "X-Pk": "1" }; if (cookie) h.Cookie = `pk=${cookie}`; if (body !== undefined) h["Content-Length"] = Buffer.byteLength(body);
  const q = http.request({ host: "127.0.0.1", port: PORT, method, path: url, headers: h, agent: false }, (r) => { let t = ""; r.on("data", (d) => { t += d; }); r.on("end", () => ok({ code: r.statusCode, t, set: String(r.headers["set-cookie"] || "") })); });
  q.on("error", no); q.end(body);
});

(async () => {
  let me = "", from = 0;
  const power = async (b) => { from = text.length; const r = await req("POST", "/api/power", b, me); assert.strictEqual(r.code, 200, r.t); }, fresh = () => text.slice(from), saw = (re, ms, w) => until(() => re.test(fresh()), ms, w);
  const plan = async () => JSON.parse((await req("GET", "/api/state", undefined, me)).t).live.plan;
  const ok = (n) => console.log(`ok ${n}`);
  const files = http.createServer((q, r) => {
    if (q.url.startsWith("/token")) return r.end('{"token":"t1"}');
    if (q.url.startsWith("/v2/")) return r.end(q.headers.authorization === "Bearer t1" ? '{"tags":["1.9.0","1.20.1","latest","1.20.0"]}' : "{}");
    if (q.url === "/cut.zip") { r.writeHead(200, { "Content-Length": 900000 }); r.write("x"); return setTimeout(() => r.destroy(), 200); }
    if (q.url === "/slow.zip") { r.writeHead(200, { "Content-Length": 900000 }); r.write("x".repeat(300000)); return setTimeout(() => r.destroy(), 6000); }   // ค้างแล้วหลุด (Windows ลบไฟล์ที่ยังโหลดค้างไม่ได้)
    const b = fs.readFileSync(path.join(root, q.url)); r.writeHead(200, { "Content-Length": b.length }); return r.end(b);
  }).listen(PORT + 1, "127.0.0.1"); kids.push({ kill: () => { files.close(); files.closeAllConnections(); } });
  start(process.env.PWSH || (process.platform === "win32" ? "powershell" : "pwsh"), ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(root, "loop.ps1"), REPO, root]);
  await until(() => fs.existsSync(data("launcher.json")), 30000, "launcher");
  process.env.PKSTATUS_ROOT = root; start(process.execPath, [__filename, "game"]);
  await until(() => /vpc/.test(fs.readFileSync(data("web-access.txt"), "utf8")), 15000, "access");
  fs.writeFileSync(data("web-codes.txt"), `123456\ta0\t${Date.now() + 3e5}\n`);
  me = /pk=([0-9a-f]{64})/.exec((await req("POST", "/api/login", "123456")).set)[1];

  const post = async (u, b) => { from = text.length; return req("POST", `/api/${u}`, b, me); }, st = async () => JSON.parse((await req("GET", "/api/state", undefined, me)).t);
  if (PART !== "base") {
  await power("restart\n5\nแก้บัคด่วน"); await until(async () => { const p = await plan(); return p && p.kind === "restart" && p.mins === 5; }, 8000, "plan 5 min");
  assert.match(fresh(), /CHAT .*ในอีก 5 นาที/); assert.match(fresh(), /LOG .*จากเว็บ: BOSS.*แก้บัคด่วน/); assert.ok(!/CHAT .*แก้บัคด่วน/.test(fresh())); ok("รีจากเว็บแบบ 5 นาที: ประกาศ เห็นเวลาในเว็บ เหตุผลอยู่ในประวัติเท่านั้น");
  await power("cancel"); await until(async () => !(await plan()), 8000, "cancel"); assert.match(fresh(), /ยกเลิก.*BOSS/); ok("ยกเลิกจากเว็บ");
  await power("restart\n0\nเทส"); await saw(/STOPSERVER restart/, 18000, "restart now"); assert.match(fresh(), /CHAT .*10 วินาที/); ok("รีจากเว็บแบบทันที: เตือน 10 วินาทีแล้วรีจริง");
  await until(async () => !(await plan()), 8000, "plan gone");
  await power("stop\n0\nเทส"); await saw(/STOPSERVER stop/, 18000, "stop now"); ok("ปิดจากเว็บ: ปิดจริง ไม่ใช่รี");

  // ---- ประกาศ ----
  const word = "คืนนี้ 21:00 \"สอบ\"\nเจอกัน 🎉"; assert.strictEqual((await post("announce", `[[6,"b",1,"red"],[9,"",0,""]]\n${word}`)).code, 200); await saw(/ANN /, 8000, "announce");
  const sent = JSON.parse(/ANN (.*)/.exec(fresh())[1]); assert.deepStrictEqual(sent, [{ acc: "a0", name: "BOSS" }, { text: word, st: [[6, "b", 1, "red"], [9, "", 0, ""]] }]); assert.ok(!fs.existsSync(data("web-announce.request"))); assert.match((await st()).audit[0][2], /^announce: คืนนี้/); ok("ประกาศจากเว็บถึงเมนูแอดมินครบทุกตัวอักษร");

  }
  if (PART === "power") return;

  // ---- Update Database ----
  const base = async (b) => { const r = await post("base", b); return JSON.parse(r.t).error || r.code; }, from1 = (n) => `http://127.0.0.1:${PORT + 1}/${n}`, step = (s, ms = 20000) => until(async () => (await st()).base.step === s, ms, `step ${s}`), exe = () => fs.readFileSync(path.join(root, "ArcaneMPServer.exe"), "utf8");
  fs.writeFileSync(path.join(root, "data", "money.json"), '{"a0":5}');
  await until(async () => { const s = await st(); return s.ver === "1.20.0" && s.base.latest === "1.20.1"; }, 8000, "versions"); ok("อ่านเลขรุ่นที่ใช้อยู่ และรุ่นล่าสุดได้เอง");
  for (const [b, e] of [["go\nhttps://evil.example/a.zip\n0", "link"], [`go\n${from1("1.20.1.zip")}\n-5`, "what"], [`go\n${from1("1.20.1.zip")}\n99999`, "what"], ["time\n5", "late"], ["cancel", "late"], ["back", "what"], ["x", "what"]]) assert.strictEqual(await base(b), e, b);
  for (const [n, e] of [["bad.zip", /^zip$/], ["1.20.0.zip", /^same$/], ["cut.zip", /^load /], ["none.zip", /./]]) { if (n === "none.zip") fs.writeFileSync(path.join(root, n), "not a zip"); assert.strictEqual(await base(`go\n${from1(n)}\n0`), 200); await step("error"); assert.match((await st()).base.error, e, n); }
  assert.strictEqual(await base(`go\n${from1("slow.zip")}\n0`), 200); await until(async () => (await st()).base.got === 300000, 8000, "progress"); assert.strictEqual(await base(`go\n${from1("1.20.1.zip")}\n0`), "busy"); assert.strictEqual(await base("cancel"), 200); assert.strictEqual((await st()).base.step, "");
  assert.ok(!/STOPSERVER/.test(fresh())); assert.match(exe(), /1\.20\.0/); ok("ลิงก์อื่น ไฟล์เสีย รุ่นเดิม โหลดขาด: ไม่แตะเซิร์ฟ · ยกเลิกตอนโหลดได้");

  assert.strictEqual(await base(`go\n${from1("1.20.1.zip")}\n3600`), 200); await step("wait"); await sleep(4000); assert.strictEqual(await plan(), undefined, "ยังไม่ถึง 15 นาที = ยังไม่เตือน");
  const p1 = text.length; assert.strictEqual(await base("time\n120"), 200); await until(async () => { const p = await plan(); return p && p.base && p.mins === 2; }, 9000, "base plan"); assert.match(text.slice(p1), /CHAT .*ในอีก 2 นาที/);
  await base("time\n3600"); await until(async () => !(await plan()), 9000, "moved later"); assert.strictEqual((await st()).base.step, "wait");
  await base("time\n120"); await until(async () => !!(await plan()), 9000, "plan again"); await sleep(1500); await power("cancel"); await step("error", 25000); assert.strictEqual((await st()).base.error, "cancelled"); assert.match(exe(), /1\.20\.0/); ok("ตั้งเวลา: เตือนตอนเหลือ 15 นาที เลื่อนได้ · มีคนยกเลิกการรี = หยุดอัป");

  assert.strictEqual(await base(`go\n${from1("1.20.1.zip")}\n0`), 200); const p2 = text.length; await step("start", 40000); assert.match(text.slice(p2), /CHAT .*10 วินาที/); assert.match(exe(), /1\.20\.1/); await step("ok", 30000);
  let s = await st(); assert.deepStrictEqual([s.ver, s.base.back], ["1.20.1", "1.20.0"]); const kept = fs.readdirSync(path.join(root, "base-backup")); assert.strictEqual(kept.length, 1); assert.match(fs.readFileSync(path.join(root, "base-backup", kept[0], "server", "ArcaneMPServer.exe"), "utf8"), /1\.20\.0/);
  assert.strictEqual(fs.readFileSync(path.join(root, "base-backup", kept[0], "data", "money.json"), "utf8"), '{"a0":5}'); assert.ok(fs.existsSync(path.join(root, "base-backup", kept[0], "server.json"))); assert.ok(!fs.existsSync(path.join(root, "base-update")) && !fs.existsSync(path.join(root, "Game.exe"))); assert.ok(!fs.readdirSync(root).some((n) => /\.(new|before)$/.test(n))); ok("อัปทันที: นับ 10 วินาที สำรอง เปลี่ยนไฟล์ เปิดใหม่ เช็กว่าขึ้น");
  fs.writeFileSync(path.join(root, "data", "money.json"), '{"a0":9}'); assert.strictEqual(await base("back"), 200); await step("ok", 60000); s = await st(); assert.deepStrictEqual([s.ver, s.base.back], ["1.20.0", ""]); assert.match(exe(), /1\.20\.0/); assert.match(fs.readFileSync(path.join(root, "data", "money.json"), "utf8"), /9/); ok("ย้อนรุ่น: ได้รุ่นเดิม ข้อมูลผู้เล่นไม่ถูกย้อน");
  await base(`go\n${from1("1.20.1.zip")}\n3600`); await step("wait"); await power("restart\n0\nเทส"); await step("start", 40000); fs.writeFileSync(path.join(root, "crash"), ""); await step("bad"); s = await st(); assert.deepStrictEqual([s.ver, s.base.error], ["1.20.0", "exit 3 4"]); assert.match(exe(), /1\.20\.0/); ok("มีคนรีก่อนถึงเวลา: อัปไปพร้อมกัน · รุ่นใหม่เปิดไม่ขึ้น: ใส่รุ่นเดิมคืน");
  assert.ok(!/does not answer/.test(text)); console.log("web-power: ผ่านทั้งหมด");
})().catch((e) => { console.error(`FAIL ${e.message}`); process.exitCode = 1; }).finally(() => { for (const k of kids) k.kill(); fs.rmSync(root, { recursive: true, force: true }); });
