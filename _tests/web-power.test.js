// เทสปุ่มรี / ปิด / ยกเลิกในเว็บทั้งเส้นทาง: PkWeb.cs + ลูปของ start-server.ps1 + Portkey_Status ตัวจริง คุยกันผ่านไฟล์จริง
// node _tests/web-power.test.js · ต้องมี pwsh (ตั้งที่อยู่ได้ด้วย PWSH=...) · Windows ใช้ PowerShell 5.1
"use strict";
const assert = require("node:assert"), fs = require("node:fs"), os = require("node:os"), path = require("node:path"), http = require("node:http");
const { spawn } = require("node:child_process");
const REPO = path.join(__dirname, ".."), PORT = 18378, root = fs.mkdtempSync(path.join(os.tmpdir(), "pkpower-")), DATA = path.join(root, "data", "Portkey_Status");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), data = (n) => path.join(DATA, n);

// ฝั่งเซิร์ฟเกม: Portkey_Status จริง + ผู้เล่น 1 คน
if (process.argv[2] === "game") {
  const boss = { id: 1, accountId: "a0", nickname: "BOSS" };
  global.PlayerManager = { getAll: () => [boss] }; global.Chat = { sendToPlayer: (p, t) => console.log(`CHAT ${t}`) }; global.fetch = async () => { throw new Error("off"); };
  const host = { registerPerms() {}, registerPage: () => true, unregisterPage() {}, can: () => true, log: (...a) => console.log(`LOG ${JSON.stringify(a)}`), refreshPage() {}, notify() {} };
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
$src = [IO.File]::ReadAllText("$Repo/start-server.ps1") -replace "\`r", ''
$DataDir = "$Root/data/Portkey_Status"; $WebPower = "$DataDir/web-power.request"; $Request = "$DataDir/restart.request"; $Beat = "$DataDir/launcher.json"; $WebWaitSec = 15; $Version = 'test'; $WebLoaded = $true
function Say($x) { Write-Host "SAY $x" }
# ฟังก์ชันและลูปมาจาก start-server.ps1 ตรงๆ
foreach ($n in 'Test-Web', 'Set-Web', 'Add-WebAudit', 'Get-WebPower', 'Write-Beat') { $i = $src.IndexOf("function $n"); $j = $src.IndexOf("\`nfunction ", $i + 5); . ([scriptblock]::Create($src.Substring($i, $j - $i))) }
$a = $src.IndexOf('            if ($WebLoaded) {'); $c = $src.IndexOf('            if ($asked) { Stop-Server', $a); if ($a -lt 0 -or $c -lt 0) { throw 'loop not found in start-server.ps1' }
$run = [scriptblock]::Create($src.Substring($a, $c - $a))
[PkWeb]::Start($DataDir, "$Root/logs/hogwarts-mp.log", $Repo, ${PORT})
while ($true) {
  Write-Beat; [PkWeb]::MarkStarted(0); $asked = ''; $typeAt = Get-Date; $webAsk = $null; $webSince = $null; $webMins = 0; $webAlone = $false; $n = 0
  while (-not $asked) { . $run; if (++$n % 40 -eq 0) { Write-Beat }; Start-Sleep -Milliseconds 100 }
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
  start(process.env.PWSH || (process.platform === "win32" ? "powershell" : "pwsh"), ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(root, "loop.ps1"), REPO, root]);
  await until(() => fs.existsSync(data("launcher.json")), 30000, "launcher");
  process.env.PKSTATUS_ROOT = root; start(process.execPath, [__filename, "game"]);
  await until(() => /vpc/.test(fs.readFileSync(data("web-access.txt"), "utf8")), 15000, "access");
  fs.writeFileSync(data("web-codes.txt"), `123456\ta0\t${Date.now() + 3e5}\n`);
  me = /pk=([0-9a-f]{64})/.exec((await req("POST", "/api/login", "123456")).set)[1];

  await power("restart\n5\nแก้บัคด่วน"); await until(async () => { const p = await plan(); return p && p.kind === "restart" && p.mins === 5; }, 8000, "plan 5 min");
  assert.match(fresh(), /CHAT .*ในอีก 5 นาที/); assert.match(fresh(), /LOG .*จากเว็บ: BOSS.*แก้บัคด่วน/); assert.ok(!/CHAT .*แก้บัคด่วน/.test(fresh())); ok("รีจากเว็บแบบ 5 นาที: ประกาศ เห็นเวลาในเว็บ เหตุผลอยู่ในประวัติเท่านั้น");
  await power("cancel"); await until(async () => !(await plan()), 8000, "cancel"); assert.match(fresh(), /ยกเลิก.*BOSS/); ok("ยกเลิกจากเว็บ");
  await power("restart\n0\n"); await saw(/STOPSERVER restart/, 18000, "restart now"); assert.match(fresh(), /CHAT .*10 วินาที/); ok("รีจากเว็บแบบทันที: เตือน 10 วินาทีแล้วรีจริง");
  await until(async () => !(await plan()), 8000, "plan gone");
  await power("stop\n0\n"); await saw(/STOPSERVER stop/, 18000, "stop now"); ok("ปิดจากเว็บ: ปิดจริง ไม่ใช่รี");
  assert.ok(!/does not answer/.test(text)); console.log("web-power: ผ่านทั้งหมด 4 ข้อ");
})().catch((e) => { console.error(`FAIL ${e.message}`); process.exitCode = 1; }).finally(() => { for (const k of kids) k.kill(); fs.rmSync(root, { recursive: true, force: true }); });
