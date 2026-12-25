# Windows only: runs the real start-server.bat in its own window with a small fake ArcaneMPServer.exe.
# Run: powershell -ExecutionPolicy Bypass -File _tests\start-server.test.ps1
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$root = Join-Path ([IO.Path]::GetTempPath()) ("ss-" + [guid]::NewGuid())
$my = Join-Path $root "Newportkey"; $data = Join-Path $root "data\Portkey_Status"
New-Item -ItemType Directory $my, (Join-Path $root "resources") | Out-Null
Copy-Item (Join-Path $repo "start-server.bat"), (Join-Path $repo "start-server.ps1") $my
Set-Content (Join-Path $root "run.bat") "@echo off`r`nset DB_HOST=127.0.0.1`r`nset `"DB_PASS=a b&c`"`r`nArcaneMPServer.exe --port 28015`r`npause"
Add-Type -OutputType ConsoleApplication -OutputAssembly (Join-Path $root "ArcaneMPServer.exe") -TypeDefinition @"
using System; using System.IO; using System.Threading;
class P {
    static void Log(string s) { for (int i = 0; ; i++) try { File.AppendAllText("fake.log", s + "\r\n"); return; } catch (IOException) { if (i > 50) throw; Thread.Sleep(20); } }
    static void Main(string[] a) {
        Log("start " + string.Join(" ", a) + " " + Environment.GetEnvironmentVariable("DB_HOST") + " " + Environment.GetEnvironmentVariable("DB_PASS"));
        Console.CancelKeyPress += delegate(object o, ConsoleCancelEventArgs e) { Log("ctrlc"); if (File.Exists("hang.flag")) { e.Cancel = true; return; } Environment.Exit(0); };
        Thread t = new Thread(delegate() { while (true) { if (File.Exists("crash.flag")) { if (!File.Exists("crash.keep")) File.Delete("crash.flag"); Log("crash"); Environment.Exit(3); } Thread.Sleep(100); } });
        t.IsBackground = true; t.Start();
        while (true) { string l = Console.ReadLine(); if (l == null) { Thread.Sleep(50); continue; } if (l != "") Log("cmd " + l);
            if (l == "stop" && !File.Exists("deaf.flag")) { Thread.Sleep(500); Log("saved"); Environment.Exit(0); } }
    }
}
"@
$fails = 0
function Check($label, $cond) { if ($cond) { Write-Host "PASS $label" } else { Write-Host "FAIL $label"; $script:fails++ } }
function Read-Shared($f) { try { $s = [IO.File]::Open($f, "Open", "Read", "ReadWrite"); $r = New-Object IO.StreamReader $s; $t = $r.ReadToEnd(); $r.Close(); return $t } catch { return "" } }
function Fake { Read-Shared (Join-Path $root "fake.log") }
function Launch-Log { Read-Shared (Join-Path $data "launcher.log") }
function Wait-Until([scriptblock]$c, [int]$sec) { $u = (Get-Date).AddSeconds($sec); while ((Get-Date) -lt $u) { if (& $c) { return $true }; Start-Sleep -Milliseconds 200 }; return $false }
function Count($text, $what) { [regex]::Matches($text, $what).Count }
function Ask { Set-Content (Join-Path $data "restart.request") '{}' }
function Flag($n) { Set-Content (Join-Path $root $n) "" }
$win = Start-Process cmd.exe -ArgumentList "/c", "`"`"$my\start-server.bat`" -StopWaitSec 4 -CrashWaitSec 2`"" -PassThru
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
} finally {
    & taskkill.exe /PID $win.Id /T /F 2>&1 | Out-Null
    Get-Process ArcaneMPServer -ErrorAction SilentlyContinue | Where-Object { $_.Path -like "$root*" } | Stop-Process -Force
    if ($fails) { Write-Host "--- fake.log"; Fake; Write-Host "--- launcher.log"; Launch-Log }
}
Write-Host "$(if ($fails) { "$fails FAILED" } else { 'all passed' })"
exit $fails
