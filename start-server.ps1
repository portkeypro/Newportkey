# start-server 1.13.1
# Run by start-server.bat. Starts ArcaneMPServer.exe in this window and keeps it running:
#  - Portkey_Status writes data\Portkey_Status\restart.request -> type "stop", wait, start again
#  - the server closes with an error (crash)                   -> start again after 10 seconds
#  - "stop" typed by hand (normal exit)                        -> ask before starting again
#  - after setup-web.bat: hosts the web control panel (web-control\PkWeb.cs) on 127.0.0.1:8377
#  - "Update Database" on the web: puts a new ArcaneMP version in place while the server is closed (base-update.ps1),
#    and puts the old one back when the new one does not start
param(
    [string]$Root = "",          # folder with ArcaneMPServer.exe (default: found automatically)
    [int]$StopWaitSec = 60,      # how long a clean stop may take before the next, stronger step
    [int]$CrashWaitSec = 10,
    [int]$WebWaitSec = 15        # how long Portkey_Status may take to answer a restart or stop from the web
)
$ErrorActionPreference = "Stop"
$Version = "1.13.1"
$ExeName = "ArcaneMPServer.exe"

Add-Type -TypeDefinition @"
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
public static class PkConsole {
    [StructLayout(LayoutKind.Explicit, CharSet = CharSet.Unicode)]
    struct Rec {
        [FieldOffset(0)] public ushort Type; [FieldOffset(4)] public int Down; [FieldOffset(8)] public ushort Repeat;
        [FieldOffset(10)] public ushort Key; [FieldOffset(12)] public ushort Scan; [FieldOffset(14)] public char Ch; [FieldOffset(16)] public uint Ctrl;
    }
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern IntPtr CreateFileW(string name, uint access, uint share, IntPtr sec, uint mode, uint flags, IntPtr tmpl);
    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern bool WriteConsoleInputW(IntPtr h, Rec[] r, uint n, out uint written);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
    [DllImport("kernel32.dll")] static extern bool SetConsoleCtrlHandler(IntPtr h, bool add);
    [DllImport("kernel32.dll")] static extern bool GenerateConsoleCtrlEvent(uint ev, uint group);
    // Types a line into this window, as if someone typed it.
    public static void TypeLine(string text) {
        string s = "\r" + text + "\r";   // the first Enter finishes anything half typed
        Rec[] r = new Rec[s.Length * 2];
        for (int i = 0; i < s.Length; i++)
            for (int k = 0; k < 2; k++) {
                r[i * 2 + k].Type = 1; r[i * 2 + k].Down = k == 0 ? 1 : 0; r[i * 2 + k].Repeat = 1; r[i * 2 + k].Ch = s[i];
                // only letters, digits, space and Enter have the same key code as character: "-" would be Insert, "." Delete, "'" an arrow
                r[i * 2 + k].Key = s[i] == '\r' || s[i] == ' ' || (s[i] < 128 && char.IsLetterOrDigit(s[i])) ? (ushort)char.ToUpperInvariant(s[i]) : (ushort)0;
                r[i * 2 + k].Scan = s[i] == '\r' ? (ushort)28 : (ushort)0;
            }
        IntPtr h = CreateFileW("CONIN$", 0xC0000000, 3, IntPtr.Zero, 3, 0, IntPtr.Zero);
        if (h == new IntPtr(-1)) throw new Win32Exception();
        try { uint n; if (!WriteConsoleInputW(h, r, (uint)r.Length, out n)) throw new Win32Exception(); } finally { CloseHandle(h); }
    }
    // true = Ctrl+C does not close this script. Children inherit it, so it is off while the server is being started.
    public static void IgnoreCtrlC(bool on) { SetConsoleCtrlHandler(IntPtr.Zero, on); }
    public static void SendCtrlC() { GenerateConsoleCtrlEvent(0, 0); }
}
"@

# ---- find the server ----
if (-not $Root) {
    $top = Split-Path -Parent $PSScriptRoot
    $found = @(Get-ChildItem -LiteralPath $top -Filter $ExeName -Recurse -Depth 2 -ErrorAction SilentlyContinue |
        Where-Object { Test-Path -LiteralPath (Join-Path $_.DirectoryName "resources") } | Sort-Object { $_.FullName.Length })
    if ($found.Count -eq 0) {
        Write-Host "[X] $ExeName (next to a resources folder) was not found in $top"
        Write-Host "    Send a picture of the folder that has $ExeName"
        exit 1
    }
    $Root = $found[0].DirectoryName
}
$Exe = Join-Path $Root $ExeName
if (-not (Test-Path -LiteralPath $Exe)) { Write-Host "[X] File not found: $Exe"; exit 1 }
$DataDir = Join-Path $Root "data\Portkey_Status"
New-Item -ItemType Directory -Force $DataDir | Out-Null
$Request = Join-Path $DataDir "restart.request"
$Beat = Join-Path $DataDir "launcher.json"
$LogFile = Join-Path $DataDir "launcher.log"
$WebPower = Join-Path $DataDir "web-power.request"
$WebPort = 8377
$WebLoaded = $false; $WebRetry = Get-Date

function Say([string]$text) {
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] $text" -ForegroundColor Yellow
    try {
        if ((Test-Path -LiteralPath $LogFile) -and (Get-Item -LiteralPath $LogFile).Length -gt 1MB) { Move-Item -LiteralPath $LogFile "$LogFile.old" -Force }
        Add-Content -LiteralPath $LogFile "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $text"
    } catch { }
}
# ---- web control panel (a problem here must never stop the game server) ----
function Test-Web { $script:WebLoaded -and [PkWeb]::Running }
function Start-Web {
    if ((Test-Web) -or (Get-Date) -lt $script:WebRetry -or -not (Test-Path -LiteralPath (Join-Path $DataDir "web.json"))) { return }
    $script:WebRetry = (Get-Date).AddSeconds(60)
    try {
        if (-not $script:WebLoaded) {
            Add-Type -TypeDefinition ([IO.File]::ReadAllText((Join-Path $PSScriptRoot "web-control\PkWeb.cs")))
            $script:WebLoaded = $true
        }
        [PkWeb]::Start($DataDir, (Join-Path $Root "logs\hogwarts-mp.log"), $PSScriptRoot, $WebPort)
        Say "Web control panel is on"
    } catch { Say "Web control panel could not start: $($_.Exception.Message)" }
}
function Set-Web([string]$state) { if ($script:WebLoaded) { [PkWeb]::State = $state } }
function Add-WebAudit([string]$what) { if ($script:WebLoaded) { [PkWeb]::Audit("", $what) } }
function Get-WebPower { if ($script:WebLoaded) { return , [PkWeb]::NextPower() } }
function Write-Beat {
    try {
        $json = '{{"at":{0},"version":"{1}","web":{2}}}' -f [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(), $Version, "$(Test-Web)".ToLower()
        [IO.File]::WriteAllText("$Beat.tmp", $json)
        Move-Item -LiteralPath "$Beat.tmp" $Beat -Force
    } catch { }
}
function Wait-Exit($proc, [int]$sec) {
    for ($i = 0; $i -lt $sec * 2; $i++) { if ($proc.WaitForExit(500)) { return $true }; if ($i % 20 -eq 0) { Write-Beat } }
    return $false
}
function Stop-Server($proc, [string]$why) {
    Say "$why requested: sending ""stop"""
    Set-Web "stopping"
    try { [PkConsole]::TypeLine("stop") } catch { Say "Could not type into the window: $($_.Exception.Message)" }
    if (Wait-Exit $proc $StopWaitSec) { return }
    Say 'Still running: sending Ctrl+C'
    [PkConsole]::SendCtrlC()
    if (Wait-Exit $proc $StopWaitSec) { return }
    Say 'Still running: closing it by force'
    try { $proc.Kill() } catch { }
    $proc.WaitForExit()
}
# ---- a new ArcaneMP version, downloaded and unpacked by the web control panel ----
function Invoke-BaseSwap([string]$from, [string]$backup) {
    try { $r = @(& (Join-Path $PSScriptRoot "base-update.ps1") -Mode swap -From $from -Root $Root -Backup $backup)[-1] } catch { return $_.Exception.Message }
    if ("$r".StartsWith("ok")) { return "" }
    return "$r" -replace "^error`t", ""
}
function Update-Base {
    if (-not $script:WebLoaded -or -not ($new = [PkWeb]::TakeBase())) { return }
    Say "Changing ArcaneMP to $($new[2]). Backup: $($new[1])"
    Write-Beat
    $err = Invoke-BaseSwap $new[0] $new[1]
    if ($err) { Say "Could not change the version, the old one stays: $err" } else { Say "ArcaneMP $($new[2]) is in place" }
    [PkWeb]::BaseSwapped($err)
}
# $true = the new version was taken out again
function Undo-Base([string]$why) {
    if (-not $script:WebLoaded -or -not ($from = [PkWeb]::BaseUndo())) { return $false }
    Say "The new ArcaneMP version does not work ($why). Putting the old one back"
    $err = Invoke-BaseSwap $from ""
    if ($err) { Say "Could not put it back: $err. The old files are in $from" }
    [PkWeb]::BaseUndone($why, $err)
    return $true
}
function Clear-Keys { while ([Console]::KeyAvailable) { [Console]::ReadKey($true) | Out-Null } }
function Wait-ForR {
    Say "Press R to start again, or close this window"
    Set-Web "off"
    Clear-Keys
    while ($true) {
        if ([Console]::KeyAvailable -and [Console]::ReadKey($true).Key -eq "R") { return }
        Start-Web
        $ask = Get-WebPower
        if ($ask -and $ask[0] -eq "start") { Say "Start requested on the web by $($ask[1])"; return }
        Start-Sleep -Milliseconds 200
    }
}

# ---- settings from the old start file (set NAME=VALUE lines and server arguments) ----
$ServerArgs = ""
$old = @(Get-ChildItem -LiteralPath $Root -File | Where-Object { $_.Extension -in ".bat", ".cmd" -and (Select-String -LiteralPath $_.FullName -SimpleMatch "ArcaneMPServer" -Quiet) })
if ($old.Count -eq 1) {
    $names = @()
    foreach ($line in Get-Content -LiteralPath $old[0].FullName) {
        if ($line -match '^\s*@?set\s+"([A-Za-z_]\w*)=(.*)"\s*$' -or $line -match '^\s*@?set\s+([A-Za-z_]\w*)=(.*)$') {
            [Environment]::SetEnvironmentVariable($Matches[1], [Environment]::ExpandEnvironmentVariables($Matches[2])); $names += $Matches[1]
        }
        elseif ($line -notmatch '^\s*(rem\b|::|echo\b|@echo\b|title\b)' -and $line -match 'ArcaneMPServer(?:\.exe)?"?((?:\s+-[^\s&|<>%]+(?:\s+[^\s&|<>%-][^\s&|<>%]*)?)*)') { $ServerArgs = $Matches[1].Trim() }
    }
    Say "Using settings from $($old[0].Name): $(if ($names) { $names -join ', ' } else { 'no variables' })$(if ($ServerArgs) { ', with server arguments' })"
} elseif ($old.Count -gt 1) {
    Say "Several start files found ($($old.Name -join ', ')). Their settings are NOT used. Send a picture of this line if the server does not work."
}

if (@(Get-Process -Name ([IO.Path]::GetFileNameWithoutExtension($ExeName)) -ErrorAction SilentlyContinue | Where-Object { -not $_.Path -or $_.Path -eq $Exe }).Count) {
    Write-Host "[X] The server is already running. Close it first (type stop in its window), then open this file again."
    exit 1
}

# ---- run ----
Write-Host "start-server $Version  -  $Root"
$fast = 0
try {
    while ($true) {
        Remove-Item -LiteralPath $Request, $WebPower -Force -ErrorAction SilentlyContinue
        Start-Web
        Update-Base
        Write-Beat
        $psi = New-Object Diagnostics.ProcessStartInfo $Exe, $ServerArgs
        $psi.WorkingDirectory = $Root; $psi.UseShellExecute = $false
        [PkConsole]::IgnoreCtrlC($false)
        try { $proc = [Diagnostics.Process]::Start($psi) } catch {
            [PkConsole]::IgnoreCtrlC($true)
            Say "$ExeName could not be started: $($_.Exception.Message)"
            if (-not (Undo-Base "start")) { Wait-ForR }
            continue
        }
        [PkConsole]::IgnoreCtrlC($true)
        if ($WebLoaded) { [PkWeb]::GamePid = $proc.Id; [PkWeb]::MarkStarted(0) }
        $began = Get-Date; $asked = ""; $beatAt = Get-Date; $typeAt = Get-Date; $webAsk = $null; $webSince = $null; $webMins = 0; $webAlone = $false
        Say "Server started"
        while (-not $proc.WaitForExit(250)) {
            if (((Get-Date) - $beatAt).TotalSeconds -ge 10) {
                $beatAt = Get-Date
                if (-not (Test-Web)) { Start-Web; if (Test-Web) { [PkWeb]::GamePid = $proc.Id; [PkWeb]::MarkStarted([int]((Get-Date) - $began).TotalSeconds) } }
                Write-Beat
                if ($WebLoaded -and [PkWeb]::BaseVerdict([int]((Get-Date) - $began).TotalSeconds) -eq "silent") { $asked = "undo" }
            }
            if ($WebLoaded) {
                # one line a second: lines typed faster can run together in the server window
                if ((Get-Date) -ge $typeAt -and ($line = [PkWeb]::NextCommand())) { $typeAt = (Get-Date).AddSeconds(1); try { [PkConsole]::TypeLine($line) } catch { Say "Could not type into the window: $($_.Exception.Message)" } }
                $ask = Get-WebPower
                if ($ask -and $ask[0] -ne "start") {
                    # Portkey_Status takes this file, warns the players and answers with restart.request
                    # line: kind, minutes, who, reason (tabs between)
                    Say "$($ask[0]) requested on the web by $($ask[1])$(if ($ask[2] -ne '0') { " in $($ask[2]) min" })"
                    if ($ask[0] -eq "cancel") {
                        if ($webAsk) { Set-Web "on" }
                        $alone = $webAlone; $webAsk = $null; $webAlone = $false
                    } else { $alone = $false; $webAsk = $ask[0]; $webMins = [int]$ask[2]; $webSince = Get-Date; Set-Web "pending" }
                    if (-not $alone) { try { [IO.File]::WriteAllText("$WebPower.tmp", ($ask -join "`t")); Move-Item -LiteralPath "$WebPower.tmp" $WebPower -Force } catch { } }
                }
                if ($webAsk) {
                    $waited = ((Get-Date) - $webSince).TotalSeconds
                    if ($webAlone) { if ($waited -ge $webMins * 60) { $asked = $webAsk } }
                    elseif (-not (Test-Path -LiteralPath $WebPower)) { $webAsk = $null; Set-Web "on" }   # taken: the game counts down now
                    elseif ($waited -gt $WebWaitSec) {
                        Say "Portkey_Status does not answer, doing it without a warning in the game"
                        Remove-Item -LiteralPath $WebPower -Force -ErrorAction SilentlyContinue
                        $webAlone = $true
                    }
                }
            }
            if (Test-Path -LiteralPath $Request) {
                $text = ""; try { $text = [IO.File]::ReadAllText($Request) } catch { }
                $asked = if ($text -match '"kind":\s*"stop"') { "stop" } else { "restart" }
                Remove-Item -LiteralPath $Request -Force -ErrorAction SilentlyContinue
                if ($text -match '"why":\s*"schedule"') { Add-WebAudit "auto:schedule" }   # asked by someone: already in the history with the name
            }
            if ($asked) { Stop-Server $proc $asked }
        }
        Set-Web "off"
        $code = $proc.ExitCode
        $ran = [int]((Get-Date) - $began).TotalSeconds
        if ($WebLoaded) { [PkWeb]::Closed($(if ($asked -eq "stop" -or (-not $asked -and $code -eq 0)) { "stop" } elseif ($asked) { "restart" } else { "crash" })) }
        if ($asked -eq "undo") { [void](Undo-Base "silent"); $fast = 0; Start-Sleep -Seconds 3; continue }
        if (-not $asked -and ($code -ne 0 -or $ran -lt 30) -and (Undo-Base "exit $code $ran")) { $fast = 0; continue }
        if ($asked -eq "stop") { $fast = 0; Say "Server stopped"; Wait-ForR; continue }
        if ($asked) { $fast = 0; Say "Server closed. Starting again..."; Start-Sleep -Seconds 3; continue }
        if ($code -eq 0) { $fast = 0; Say "Server stopped"; Wait-ForR; continue }
        if (((Get-Date) - $began).TotalSeconds -lt 60) { $fast++ } else { $fast = 0 }
        Say "Server closed by itself (code $code)"
        Add-WebAudit "auto:crash"
        if ($fast -ge 3) { $fast = 0; Say "It closed 3 times in a row right after starting. Not trying again."; Wait-ForR; continue }
        Say "Starting again in $CrashWaitSec seconds. Press C to cancel"
        Clear-Keys
        $cancel = $false; $until = (Get-Date).AddSeconds($CrashWaitSec)
        while ((Get-Date) -lt $until -and -not $cancel) {
            if ([Console]::KeyAvailable) { $cancel = [Console]::ReadKey($true).Key -eq "C" } else { Start-Sleep -Milliseconds 200 }
        }
        if ($cancel) { Wait-ForR }
    }
} finally {
    Remove-Item -LiteralPath $Beat -Force -ErrorAction SilentlyContinue
}
