# setup-web 1.0.0
# Run by setup-web.bat, once. Puts the web control panel on the internet with Tailscale Funnel (free, HTTPS):
#  1. installs Tailscale on this computer (only here; people who use the web install nothing)
#  2. log in and allow Funnel in the browser pages it opens
#  3. saves the web address in data\Portkey_Status\web.json; start-server.bat then turns the web on
# Safe to run again at any time.
param(
    [string]$Root = "",            # folder with ArcaneMPServer.exe (default: found automatically)
    [string]$Tailscale = "",       # used by the tests only
    [switch]$NoBrowser
)
$ErrorActionPreference = "Stop"
$Version = "1.0.0"
$WebPort = 8377
$MsiUrl = "https://pkgs.tailscale.com/stable/tailscale-setup-latest-amd64.msi"
Write-Host "setup-web $Version"

function Fail([string]$text) { Write-Host "[X] $text" -ForegroundColor Red; exit 1 }
function Open-Page([string]$url) { if (-not $NoBrowser) { try { Start-Process $url } catch { } } }

# ---- find the server (same rule as start-server.ps1) ----
if (-not $Root) {
    $top = Split-Path -Parent $PSScriptRoot
    $found = @(Get-ChildItem -LiteralPath $top -Filter "ArcaneMPServer.exe" -Recurse -Depth 2 -ErrorAction SilentlyContinue |
        Where-Object { Test-Path -LiteralPath (Join-Path $_.DirectoryName "resources") } | Sort-Object { $_.FullName.Length })
    if ($found.Count -eq 0) { Fail "ArcaneMPServer.exe (next to a resources folder) was not found in $top" }
    $Root = $found[0].DirectoryName
}
$DataDir = Join-Path $Root "data\Portkey_Status"
New-Item -ItemType Directory -Force $DataDir | Out-Null

# ---- 1. Tailscale ----
if (-not $Tailscale) {
    $Tailscale = Join-Path $env:ProgramFiles "Tailscale\tailscale.exe"
    if (-not (Test-Path -LiteralPath $Tailscale)) {
        Write-Host "[1/3] Downloading Tailscale..."
        $msi = Join-Path ([IO.Path]::GetTempPath()) "tailscale-setup.msi"
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        try { (New-Object Net.WebClient).DownloadFile($MsiUrl, $msi) } catch { Fail "Download failed: $($_.Exception.Message)" }
        $sign = Get-AuthenticodeSignature -LiteralPath $msi
        if ($sign.Status -ne "Valid" -or $sign.SignerCertificate.Subject -notmatch "Tailscale") { Fail "The downloaded file is not signed by Tailscale. Nothing was installed." }
        Write-Host "      Installing. Press Yes if Windows asks."
        try { $p = Start-Process msiexec.exe -ArgumentList "/i", "`"$msi`"", "/passive", "/norestart" -Verb RunAs -Wait -PassThru } catch { Fail "Installation was cancelled" }
        if ($p.ExitCode -notin 0, 3010 -or -not (Test-Path -LiteralPath $Tailscale)) { Fail "Installation failed (code $($p.ExitCode))" }
    }
}
Write-Host "[1/3] Tailscale is installed"

# Runs tailscale and opens the login / permission page it asks for. It waits there until you have finished in the browser.
function Invoke-Tailscale([string[]]$arguments) {
    $ErrorActionPreference = "Continue"
    $opened = @{}
    & $Tailscale @arguments 2>&1 | ForEach-Object {
        $line = "$_".Trim(); if ($line -and $line -ne "System.Management.Automation.RemoteException") { Write-Host "      $line" }
        if ($line -match '(https://login\.tailscale\.com/\S+)' -and -not $opened[$Matches[1]]) { $opened[$Matches[1]] = $true; Open-Page $Matches[1] }
    }
    return
}
function Get-Status {
    $ErrorActionPreference = "Continue"
    try { return (& $Tailscale status --json 2>$null | Out-String | ConvertFrom-Json) } catch { return $null }
}

# ---- 2. log in ----
$status = $null
for ($i = 0; $i -lt 30; $i++) { $status = Get-Status; if ($status -and $status.BackendState -and $status.BackendState -notin "NoState", "Starting") { break }; Start-Sleep -Seconds 1 }
if (-not $status) { Fail "Tailscale does not answer. Restart this computer and open setup-web.bat again." }
if ($status.BackendState -ne "Running") {
    Write-Host "[2/3] Log in with Google or GitHub in the page that opens, then come back here"
    Invoke-Tailscale @("up", "--unattended")
    if ($LASTEXITCODE -ne 0) { Fail "Login did not finish. Open setup-web.bat again." }
} else { Invoke-Tailscale @("set", "--unattended=true") }
Write-Host "[2/3] Logged in"

# ---- 3. web address ----
Write-Host "[3/3] Turning on the web address. If a page opens, press the button that allows Funnel"
Invoke-Tailscale @("funnel", "--bg", "$WebPort")
if ($LASTEXITCODE -ne 0) { Fail "The web address could not be turned on. Send a picture of this window." }
$status = Get-Status
$name = if ($status) { "$($status.Self.DNSName)".TrimEnd(".") }
if ($name -notmatch '^[a-z0-9.-]+\.ts\.net$') { Fail "The web address was not found. Send a picture of this window." }
$url = "https://$name/"
$file = Join-Path $DataDir "web.json"
[IO.File]::WriteAllText("$file.tmp", ('{{"url":"{0}"}}' -f $url))
Move-Item -LiteralPath "$file.tmp" $file -Force

Write-Host "      Waiting for start-server.bat to turn the web on..."
$ok = $false
for ($i = 0; $i -lt 90 -and -not $ok; $i++) {
    try { $r = [Net.WebRequest]::Create("http://127.0.0.1:$WebPort/"); $r.Proxy = $null; $r.Timeout = 3000; $a = $r.GetResponse(); $ok = [int]$a.StatusCode -eq 200; $a.Close() } catch { Start-Sleep -Seconds 1 }
}
Write-Host ""
if ($ok) { Write-Host "Done. Your web address:" -ForegroundColor Green }
else { Write-Host "The address is ready, but the web is not on yet. Type stop in the server window, close it, then open start-server.bat again. Your web address:" -ForegroundColor Yellow }
Write-Host "    $url"
Write-Host ""
Write-Host "To open it: type /webcode in the game chat and enter the 6 numbers. A new address can take up to 10 minutes to work."
Write-Host "IMPORTANT: Tailscale logs this computer out after about 6 months unless you turn that off:"
Write-Host "    https://login.tailscale.com/admin/machines  >  this computer  >  ...  >  Disable key expiry"
if ($ok) { Open-Page $url }
exit 0
