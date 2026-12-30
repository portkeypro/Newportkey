# Windows only: runs the real start-server.bat in its own window with a small fake ArcaneMPServer.exe.
# Run: powershell -ExecutionPolicy Bypass -File _tests\start-server.test.ps1
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$root = Join-Path ([IO.Path]::GetTempPath()) ("ss-" + [guid]::NewGuid())
$my = Join-Path $root "Newportkey"; $data = Join-Path $root "data\Portkey_Status"
New-Item -ItemType Directory $my, (Join-Path $root "resources") | Out-Null
Copy-Item (Join-Path $repo "start-server.bat"), (Join-Path $repo "start-server.ps1"), (Join-Path $repo "setup-web.bat"), (Join-Path $repo "setup-web.ps1"), (Join-Path $repo "base-update.ps1") $my
Copy-Item (Join-Path $repo "web-control") $my -Recurse
# "Update Database": this copy downloads from a small server on this computer and accepts programs without a signature
$cs = Join-Path $my "web-control\PkWeb.cs"; $t = [IO.File]::ReadAllText($cs)
$t = $t -replace 'BaseUrl = @"[^"]+"', 'BaseUrl = @"^http://127\.0\.0\.1:8399/"' -replace 'BaseArgs = ""', 'BaseArgs = "-AllowUnsigned"' -replace 'TagHost = "[^"]+"', 'TagHost = "http://127.0.0.1:8399"'
[IO.File]::WriteAllText($cs, $t)
# a real git copy, so "update scripts" on the web pulls for real
Copy-Item (Join-Path $repo "update-all.ps1") $my
$ErrorActionPreference = "Continue"
$origin = Join-Path $root "origin.git"; $dev = Join-Path $root "dev"
function Git-Quiet { & git -c user.name=t -c user.email=t@t -c core.autocrlf=false @args 2>&1 | Out-Null }
function Set-Pkg($name, $version) { New-Item -ItemType Directory -Force (Join-Path $dev $name) | Out-Null; [IO.File]::WriteAllText((Join-Path $dev "$name\package.json"), "{`"name`":`"$name`",`"version`":`"$version`"}") }
Git-Quiet init -b main $my; Git-Quiet -C $my add -A; Git-Quiet -C $my commit -m one; Git-Quiet clone --bare $my $origin
Git-Quiet -C $my remote add origin $origin; Git-Quiet -C $my fetch origin; Git-Quiet -C $my branch --set-upstream-to=origin/main main; Git-Quiet clone $origin $dev
Set-Pkg "Portkey_Mic" "1.0.0"; Git-Quiet -C $dev add -A; Git-Quiet -C $dev commit -m two; Git-Quiet -C $dev push origin main
$ErrorActionPreference = "Stop"
Set-Content (Join-Path $root "run.bat") "@echo off`r`nset DB_HOST=127.0.0.1`r`nset `"DB_PASS=a b&c`"`r`nArcaneMPServer.exe --port 28015`r`npause"
$fakeSource = @"
using System; using System.IO; using System.Threading;
class P {
    static void Log(string s) { for (int i = 0; ; i++) try { File.AppendAllText("fake.log", s + "\r\n"); return; } catch (IOException) { if (i > 50) throw; Thread.Sleep(20); } }
    static void Main(string[] a) {
        Log("start " + string.Join(" ", a) + " " + Environment.GetEnvironmentVariable("DB_HOST") + " " + Environment.GetEnvironmentVariable("DB_PASS"));
        Console.CancelKeyPress += delegate(object o, ConsoleCancelEventArgs e) { Log("ctrlc"); if (File.Exists("hang.flag")) { e.Cancel = true; return; } Environment.Exit(0); };
        Thread t = new Thread(delegate() { while (true) { if (File.Exists("crash.flag")) { if (!File.Exists("crash.keep")) File.Delete("crash.flag"); Log("crash"); Environment.Exit(3); } Thread.Sleep(100); } });
        t.IsBackground = true; t.Start();
        while (true) { string l = Console.ReadLine(); if (l == null) { Thread.Sleep(50); continue; } if (l != "") Log("cmd " + l);
            if (l.StartsWith("ensure ")) { Directory.CreateDirectory("logs"); string n = l.Substring(7), d = "[" + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff") + "] "; File.AppendAllText("logs/hogwarts-mp.log", d + "[Scripting] [info] Started JS resource: " + n + "\r\n" + d + "[Server] [info] ensure: '" + n + "'\r\n"); }
            if (l == "stop" && !File.Exists("deaf.flag")) { Thread.Sleep(500); Log("saved"); Environment.Exit(0); } }
    }
}
"@
function New-Fake($to, $version, $source) {
    New-Item -ItemType Directory -Force $to | Out-Null; $exe = Join-Path $to "ArcaneMPServer.exe"
    Add-Type -OutputType ConsoleApplication -OutputAssembly $exe -TypeDefinition $source
    # the real program has its version after the 40 digit commit
    $b = [Text.Encoding]::ASCII.GetBytes(("ab" * 20) + "`0" + $version + "`0"); $s = [IO.File]::Open($exe, "Append"); $s.Write($b, 0, $b.Length); $s.Close()
    [IO.File]::WriteAllText((Join-Path $to "libnode.dll"), "MZ dll $version")
}
New-Fake $root "1.20.0" $fakeSource
New-Fake (Join-Path $root "zip\ArcaneMP-1.20.1\server") "1.20.1" $fakeSource.Replace('Log("start "', 'Log("start new "').Replace("class P ", "class P1 ")
New-Fake (Join-Path $root "zip\ArcaneMP-1.20.2\server") "1.20.2" 'class P2 { static int Main() { System.IO.File.AppendAllText("fake.log", "broken\r\n"); return 5; } }'
foreach ($v in "1.20.1", "1.20.2") { Compress-Archive (Join-Path $root "zip\ArcaneMP-$v") (Join-Path $root "zip\$v.zip") }
$fails = 0
function Check($label, $cond) { if ($cond) { Write-Host "PASS $label" } else { Write-Host "FAIL $label"; $script:fails++ } }
function Read-Shared($f) { try { $s = [IO.File]::Open($f, "Open", "Read", "ReadWrite"); $r = New-Object IO.StreamReader $s; $t = $r.ReadToEnd(); $r.Close(); return $t } catch { return "" } }
function Fake { Read-Shared (Join-Path $root "fake.log") }
function Launch-Log { Read-Shared (Join-Path $data "launcher.log") }
function Wait-Until([scriptblock]$c, [int]$sec) { $u = (Get-Date).AddSeconds($sec); while ((Get-Date) -lt $u) { if (& $c) { return $true }; Start-Sleep -Milliseconds 200 }; return $false }
function Count($text, $what) { [regex]::Matches($text, $what).Count }
function Ask { Set-Content (Join-Path $data "restart.request") '{}' }
function Flag($n) { Set-Content (Join-Path $root $n) "" }
function Web($method, $path, $body) {
    $q = [Net.HttpWebRequest]::Create("http://127.0.0.1:8377$path"); $q.Method = $method; $q.Proxy = $null; $q.Timeout = 5000; $q.Headers.Add("X-Pk", "1")
    if ($script:cookie) { $q.Headers.Add("Cookie", $script:cookie) }
    if ($method -eq "POST") { $b = [Text.Encoding]::UTF8.GetBytes($body); $q.ContentLength = $b.Length; $s = $q.GetRequestStream(); $s.Write($b, 0, $b.Length); $s.Close() }
    try { $a = $q.GetResponse() } catch [Net.WebException] { if ($_.Exception.Response) { return "error $([int]$_.Exception.Response.StatusCode)" }; return "no answer" }
    if ($a.Headers["Set-Cookie"]) { $script:cookie = ($a.Headers["Set-Cookie"] -split ";")[0] }
    $t = (New-Object IO.StreamReader $a.GetResponseStream(), ([Text.Encoding]::UTF8)).ReadToEnd(); $a.Close(); return $t
}
$win = Start-Process cmd.exe -ArgumentList "/c", "`"`"$my\start-server.bat`" -StopWaitSec 4 -CrashWaitSec 2 -WebWaitSec 3`"" -PassThru
try {
    Check "starts the server" (Wait-Until { (Count (Fake) "(?m)^start") -eq 1 } 40)
    Check "uses variables and arguments of the old start file" ((Fake) -match "start --port 28015 127\.0\.0\.1 a b&c")
    Check "heartbeat file is written" (Wait-Until { (Read-Shared (Join-Path $data "launcher.json")) -match '^\{"at":\d{13},' } 5)
    Ask
    Check "restart request: types stop, server saves, starts again" (Wait-Until { (Fake) -match "(?s)cmd stop\s+saved\s+start" } 20)
    Check "no Ctrl+C needed" (-not ((Fake) -match "ctrlc"))
    Flag "deaf.flag"; Ask
    Check "stop is ignored: Ctrl+C closes it, this window survives" (Wait-Until { (Fake) -match "(?s)ctrlc\s+start" } 25)
    Flag "hang.flag"; Ask
    Check "everything is ignored: forced, then started again" (Wait-Until { (Count (Fake) "(?m)^start") -eq 4 -and (Launch-Log) -match "by force" } 30)
    Remove-Item (Join-Path $root "deaf.flag"), (Join-Path $root "hang.flag")
    Flag "crash.flag"
    Check "crash: starts again" (Wait-Until { (Count (Fake) "(?m)^start") -eq 5 } 15)
    Flag "crash.keep"; Flag "crash.flag"
    Check "crash loop: gives up" (Wait-Until { (Launch-Log) -match "Not trying again" } 25)
    $n = Count (Fake) "(?m)^start"; Start-Sleep 4
    Check "crash loop: stays closed" ((Count (Fake) "(?m)^start") -eq $n)

    # ---- web control panel ----
    Check "web is off before setup-web" ((Web "GET" "/") -eq "no answer")
    Remove-Item (Join-Path $root "crash.flag"), (Join-Path $root "crash.keep") -ErrorAction SilentlyContinue
    Add-Type -OutputType ConsoleApplication -OutputAssembly (Join-Path $root "faketail.exe") -TypeDefinition @"
using System; using System.IO;
class T { static int Main(string[] a) {
    string d = AppDomain.CurrentDomain.BaseDirectory, l = string.Join(" ", a); File.AppendAllText(d + "tail.log", l + "\n");
    bool on = File.Exists(d + "tail.in");
    if (l == "status --json") { Console.WriteLine("{\"BackendState\":\"" + (on ? "Running" : "NeedsLogin") + "\",\"Self\":{\"DNSName\":\"box.tail1234.ts.net.\"}}"); return 0; }
    if (a[0] == "up") { Console.Error.WriteLine("To authenticate, visit:\n\n\thttps://login.tailscale.com/a/abc"); File.WriteAllText(d + "tail.in", ""); }
    return 0; } }
"@
    $setup = & powershell -NoProfile -ExecutionPolicy Bypass -File "$my\setup-web.ps1" -Tailscale (Join-Path $root "faketail.exe") -NoBrowser 2>&1 | Out-String
    Check "setup-web logs in, turns Funnel on and finds the web running" ($LASTEXITCODE -eq 0 -and $setup -match "Done\. Your web address" -and $setup -match "https://box\.tail1234\.ts\.net/")
    Check "setup-web runs the right commands" ((Read-Shared (Join-Path $root "tail.log")) -match "(?s)up --unattended.*funnel --bg 8377")
    Check "web address is saved" ((Read-Shared (Join-Path $data "web.json")) -eq '{"url":"https://box.tail1234.ts.net/"}')
    $exp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() + 300000
    [IO.File]::WriteAllText((Join-Path $data "web-codes.txt"), "123456`tacc1`t$exp`n"); [IO.File]::WriteAllText((Join-Path $data "web-access.txt"), "acc1`tAnn`tvpcu`n")
    Check "login with the code" ((Web "POST" "/api/login" "123456") -eq "{}")
    Check "server is shown as closed" ((Web "GET" "/api/state") -match '"state":"off"')
    Check "start from the web" ((Web "POST" "/api/power" "start") -eq "{}" -and (Wait-Until { (Count (Fake) "(?m)^start") -eq ($n + 1) } 10))
    Check "heartbeat says the web is on" (Wait-Until { (Read-Shared (Join-Path $data "launcher.json")) -match '"web":true' } 15)
    Check "a command from the web reaches the server window" ((Web "POST" "/api/cmd" "restart Portkey_Status") -eq "{}" -and (Wait-Until { (Fake) -match "cmd restart Portkey_Status" } 5))
    [void](Web "POST" "/api/cmd" "ensure sixski-admin"); [void](Web "POST" "/api/cmd" "say a.b-c 'd' (50%) `"e`" & #1")
    Check "signs such as - . ' reach the server window" (Wait-Until { (Fake).Contains("cmd ensure sixski-admin") -and (Fake).Contains("cmd say a.b-c 'd' (50%) `"e`" & #1") } 8)
    function Look { [void](Web "POST" "/api/update" ""); [void](Wait-Until { (Web "GET" "/api/state") -match '"busy":false' } 60) }
    Look
    Check "check from the web: listed, nothing copied" ((Web "GET" "/api/state") -match '"pending":\[\["Portkey_Mic","","1\.0\.0","new","find",""' -and -not (Test-Path (Join-Path $root "resources\Portkey_Mic")))
    [void](Web "POST" "/api/apply" "*")
    Check "update from the web: git pull and copy to resources" ((Wait-Until { (Web "GET" "/api/state") -match '"busy":false,.*"at":[1-9].*"pending":\[\["Portkey_Mic","","1\.0\.0","new","ok","",""\]\]' } 60) -and (Test-Path (Join-Path $root "resources\Portkey_Mic\package.json")))
    Check "new script is loaded by itself: refresh, then ensure, one line at a time" (Wait-Until { (Fake) -match "cmd refresh\s+cmd ensure Portkey_Mic\s" } 8)
    Set-Pkg "Portkey_Mic" "1.1.0"; Set-Pkg "sixski-hud" "2.0.0"; $ErrorActionPreference = "Continue"; Git-Quiet -C $dev add -A; Git-Quiet -C $dev commit -m three; Git-Quiet -C $dev push origin main; $ErrorActionPreference = "Stop"
    Look; [void](Web "POST" "/api/apply" "Portkey_Mic")
    Check "second update shows old and new version" (Wait-Until { (Web "GET" "/api/state") -match '"busy":false.*"Portkey_Mic","1\.0\.0","1\.1\.0","old","ok",""' } 60)
    Check "the one that was not chosen stays as it was" ((Web "GET" "/api/state") -match '"sixski-hud","","2\.0\.0","new","find",""' -and -not (Test-Path (Join-Path $root "resources\sixski-hud")))
    [void](Web "POST" "/api/apply" "*")
    Check "update all takes the rest" ((Wait-Until { (Web "GET" "/api/state") -match '"busy":false.*"sixski-hud","","2\.0\.0","new","ok",""' } 60) -and (Test-Path (Join-Path $root "resources\sixski-hud\package.json")))
    & powershell -NoProfile -Command "Start-Sleep 3"; Set-Pkg "Portkey_Mic" "1.2.0"; $ErrorActionPreference = "Continue"; Git-Quiet -C $dev add -A; Git-Quiet -C $dev commit -m four; Git-Quiet -C $dev push origin main; $ErrorActionPreference = "Stop"
    & powershell -NoProfile -ExecutionPolicy Bypass -File "$my\update-all.ps1" -ResourcesDir (Join-Path $root "resources") | Out-Null
    Look; [void](Web "POST" "/api/apply" "Portkey_Mic")
    Check "copied earlier with update-all.bat: found and loaded" (Wait-Until { (Web "GET" "/api/state") -match '"busy":false.*"pending":\[\["Portkey_Mic","","1\.2\.0","disk","ok","",""\]\]' } 60)
    [void](Web "POST" "/api/update" "")
    Check "nothing new: nothing is loaded again" (Wait-Until { (Web "GET" "/api/state") -match '"busy":false.*"error":"".*"pending":\[\]' } 60)
    Rename-Item $origin "gone.git"; [void](Web "POST" "/api/update" "")
    Check "failed pull is explained" (Wait-Until { (Web "GET" "/api/state") -match '"busy":false.*"error":"git pull failed' } 60)
    Rename-Item (Join-Path $root "gone.git") "origin.git"
    Check "restart from the web asks Portkey_Status first" ((Web "POST" "/api/power" "restart`n0`nwhy") -eq "{}" -and (Wait-Until { (Read-Shared (Join-Path $data "web-power.request")) -match "^restart`t[^`t]+`t0`t" } 3))
    Check "no answer: restarts anyway" (Wait-Until { (Count (Fake) "(?m)^start") -eq ($n + 2) } 20)
    Check "after a restart nothing waits to be loaded" ((Web "GET" "/api/state") -match '"pending":\[\]')
    Check "stop from the web, answered by Portkey_Status" ((Web "POST" "/api/power" "stop`n0`nwhy") -eq "{}" -and (Wait-Until { Test-Path (Join-Path $data "web-power.request") } 3))
    Remove-Item (Join-Path $data "web-power.request"); Set-Content (Join-Path $data "restart.request") '{"at":1,"why":"web","kind":"stop"}'
    Check "server closes and stays closed" ((Wait-Until { (Web "GET" "/api/state") -match '"state":"off"' } 10) -and -not (Wait-Until { (Count (Fake) "(?m)^start") -ne ($n + 2) } 5))
    [void](Web "POST" "/api/power" "start"); [void](Wait-Until { (Count (Fake) "(?m)^start") -eq ($n + 3) } 10)
    Check "stop typed on the web closes the server and it can be started again" ((Web "POST" "/api/cmd" "stop") -eq "{}" -and (Wait-Until { (Web "GET" "/api/state") -match '"state":"off"' } 10) -and (Web "POST" "/api/power" "start") -eq "{}" -and (Wait-Until { (Count (Fake) "(?m)^start") -eq ($n + 4) } 10))

    # ---- Update Database (a new ArcaneMP version) ----
    $files = Start-Process python -ArgumentList "-m", "http.server", "8399", "--bind", "127.0.0.1", "--directory", "`"$(Join-Path $root 'zip')`"" -PassThru -WindowStyle Hidden
    [void](Wait-Until { try { (New-Object Net.WebClient).DownloadData("http://127.0.0.1:8399/1.20.1.zip").Length -gt 0 } catch { $false } } 30)
    function Live { [IO.File]::WriteAllText((Join-Path $data "web-live.json"), '{"max":10,"next":"","players":[]}') }
    [IO.File]::WriteAllText((Join-Path $data "web-access.txt"), "acc1`tAnn`tvpcub`n"); Live
    Check "unsigned program is refused by default" ((& "$my\base-update.ps1" -Mode unpack -Zip (Join-Path $root "zip\1.20.1.zip") -Out (Join-Path $root "un")) -eq "error`tsign")
    Check "current version is read from the program" (Wait-Until { (Web "GET" "/api/state") -match '"ver":"1\.20\.0"' } 10)
    $n = Count (Fake) "(?m)^start"
    Check "update is accepted" ((Web "POST" "/api/base" "go`nhttp://127.0.0.1:8399/1.20.1.zip`n0") -eq "{}")
    Check "server closes and the new version starts" (Wait-Until { (Fake) -match "(?m)^start new --port 28015" } 60)
    $lastState = Web "GET" "/api/state"
    Check "new version is confirmed" (Wait-Until { Live; (Web "GET" "/api/state") -match '"ver":"1\.20\.1".*"step":"ok".*"back":"1\.20\.0"' } 45)
    $kept = @(Get-ChildItem (Join-Path $root "base-backup") -Directory -ErrorAction SilentlyContinue)
    Check "old version and data are kept" ($kept.Count -eq 1 -and $kept[0].Name -like "1.20.0_*" -and (Test-Path (Join-Path $kept[0].FullName "server\libnode.dll")) -and (Test-Path (Join-Path $kept[0].FullName "data\Portkey_Status\web.json")))
    Check "a version that does not start: accepted" ((Web "POST" "/api/base" "go`nhttp://127.0.0.1:8399/1.20.2.zip`n0") -eq "{}")
    Check "it is taken out again" (Wait-Until { Live; (Web "GET" "/api/state") -match '"ver":"1\.20\.1".*"step":"bad".*"error":"exit 5 \d+"' } 60)
    Check "the version before it runs again" ((Fake) -match "broken" -and (Wait-Until { (Fake) -match "(?s)broken\s+start new" } 20))
    $left = @(Get-ChildItem $root -File | Where-Object { $_.Name -match '\.(new|before)$' }).Count
    Check "nothing is left behind" ($left -eq 0 -and -not (Test-Path (Join-Path $root "base-update")))
    Check "back to the oldest version from the web" ((Web "POST" "/api/base" "back") -eq "{}" -and (Wait-Until { Live; (Web "GET" "/api/state") -match '"ver":"1\.20\.0".*"step":"ok"' } 60) -and (Web "GET" "/api/state") -match '"state":"on"')
    $kinds = (@((Read-Shared (Join-Path $data "web-state.txt")) -split "`n" | Where-Object { $_ } | ForEach-Object { ($_.Trim() -split "`t")[1] }) -join " ")
    Check "starts and stops are remembered with their reason: $kinds" ($kinds -match "^on restart on stop on stop on restart on" -and $kinds -match " crash on")
    Check "cpu and memory of the game are known" (Wait-Until { (Web "GET" "/api/state") -match '"health":\{"cpu":\d+,"ram":[1-9]\d*\}' } 15)
} finally {
    if ($files) { Stop-Process -Id $files.Id -Force -ErrorAction SilentlyContinue }
    & taskkill.exe /PID $win.Id /T /F 2>&1 | Out-Null
    Get-Process ArcaneMPServer -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$root*" } | Stop-Process -Force
    if ($fails) { Write-Host "--- fake.log"; Fake; Write-Host "--- launcher.log"; Launch-Log; Write-Host "--- web state"; $lastState; Write-Host "--- setup"; $setup }
}
Write-Host "$(if ($fails) { "$fails FAILED" } else { 'all passed' })"
exit $fails
