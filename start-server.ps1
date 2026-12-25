# start-server 1.0.0
# Run by start-server.bat. Starts ArcaneMPServer.exe in this window and keeps it running:
#  - Portkey_Status writes data\Portkey_Status\restart.request -> type "stop", wait, start again
#  - the server closes with an error (crash)                   -> start again after 10 seconds
#  - "stop" typed by hand (normal exit)                        -> ask before starting again
param(
    [string]$Root = "",          # folder with ArcaneMPServer.exe (default: found automatically)
    [int]$StopWaitSec = 60,      # how long a clean stop may take before the next, stronger step
    [int]$CrashWaitSec = 10
)
$ErrorActionPreference = "Stop"
$Version = "1.0.0"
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
                r[i * 2 + k].Key = s[i] == '\r' ? (ushort)13 : (ushort)char.ToUpperInvariant(s[i]);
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

function Say([string]$text) {
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] $text" -ForegroundColor Yellow
    try {
        if ((Test-Path -LiteralPath $LogFile) -and (Get-Item -LiteralPath $LogFile).Length -gt 1MB) { Move-Item -LiteralPath $LogFile "$LogFile.old" -Force }
        Add-Content -LiteralPath $LogFile "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $text"
    } catch { }
}
function Write-Beat {
    try {
        $json = '{{"at":{0},"version":"{1}"}}' -f [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds(), $Version
        [IO.File]::WriteAllText("$Beat.tmp", $json)
        Move-Item -LiteralPath "$Beat.tmp" $Beat -Force
    } catch { }
}
function Wait-Exit($proc, [int]$sec) {
    for ($i = 0; $i -lt $sec * 2; $i++) { if ($proc.WaitForExit(500)) { return $true }; if ($i % 20 -eq 0) { Write-Beat } }
    return $false
}
function Stop-Server($proc) {
    Say 'Restart requested: sending "stop"'
    try { [PkConsole]::TypeLine("stop") } catch { Say "Could not type into the window: $($_.Exception.Message)" }
    if (Wait-Exit $proc $StopWaitSec) { return }
    Say 'Still running: sending Ctrl+C'
    [PkConsole]::SendCtrlC()
    if (Wait-Exit $proc $StopWaitSec) { return }
    Say 'Still running: closing it by force'
    try { $proc.Kill() } catch { }
    $proc.WaitForExit()
}
function Clear-Keys { while ([Console]::KeyAvailable) { [Console]::ReadKey($true) | Out-Null } }
function Wait-ForR {
    Say "Press R to start again, or close this window"
    Clear-Keys
    while ([Console]::ReadKey($true).Key -ne "R") { }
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
        Remove-Item -LiteralPath $Request -Force -ErrorAction SilentlyContinue
        Write-Beat
        $psi = New-Object Diagnostics.ProcessStartInfo $Exe, $ServerArgs
        $psi.WorkingDirectory = $Root; $psi.UseShellExecute = $false
        [PkConsole]::IgnoreCtrlC($false)
        $proc = [Diagnostics.Process]::Start($psi)
        [PkConsole]::IgnoreCtrlC($true)
        $began = Get-Date; $asked = $false; $n = 0
        Say "Server started"
        while (-not $proc.WaitForExit(1000)) {
            if (++$n % 10 -eq 0) { Write-Beat }
            if (Test-Path -LiteralPath $Request) {
                $asked = $true
                Remove-Item -LiteralPath $Request -Force -ErrorAction SilentlyContinue
                Stop-Server $proc
            }
        }
        $code = $proc.ExitCode
        if ($asked) { $fast = 0; Say "Server closed. Starting again..."; Start-Sleep -Seconds 3; continue }
        if ($code -eq 0) { $fast = 0; Say "Server stopped"; Wait-ForR; continue }
        if (((Get-Date) - $began).TotalSeconds -lt 60) { $fast++ } else { $fast = 0 }
        Say "Server closed by itself (code $code)"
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
