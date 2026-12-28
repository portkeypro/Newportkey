# base-update 1.0.0
# Changes the ArcaneMP server program (ArcaneMPServer.exe and its .dll files). Never touches resources, settings or player data.
#   -Mode unpack   run by web-control\PkWeb.cs: takes the server files out of ArcaneMP-x.y.z.zip and checks them
#   -Mode swap     run by start-server.ps1 while the server is closed: backs up, then puts the files from -From in place
# Prints (unpack: also writes to -Result) one line: "ok<TAB>version" or "error<TAB>reason".
param(
    [Parameter(Mandatory = $true)][ValidateSet("unpack", "swap")][string]$Mode,
    [string]$Zip, [string]$Out, [string]$Current = "", [string]$Result = "",
    [string]$From, [string]$Root, [string]$Backup = "",      # no -Backup = putting an old version back
    [int]$Keep = 3,
    [switch]$AllowUnsigned                                   # tests only
)
$ErrorActionPreference = "Stop"
$ExeName = "ArcaneMPServer.exe"

function Unpack {
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    try { $z = [IO.Compression.ZipFile]::OpenRead($Zip) } catch { throw "zip" }
    try {
        # only programs directly in <folder>\server\ : ArcaneMPServer.exe, libnode.dll, crashpad_handler.exe
        $files = @($z.Entries | Where-Object { ($_.FullName -replace '\\', '/') -match '^[^/]+/server/[\w.+-]+\.(exe|dll)$' })
        $names = @($files | ForEach-Object { $_.Name })
        if ($names -notcontains $ExeName -or $names -notcontains "libnode.dll" -or $files.Count -gt 20) { throw "zip" }
        $first = ($files[0].FullName -replace '\\', '/').Split('/')[0]
        if ($first -notmatch '(\d{1,3}\.\d{1,3}\.\d{1,3})$') { throw "zip" }
        $version = $Matches[1]
        if ($version -eq $Current) { throw "same" }
        New-Item -ItemType Directory -Force $Out | Out-Null
        foreach ($f in $files) {
            $to = Join-Path $Out $f.Name
            [IO.Compression.ZipFileExtensions]::ExtractToFile($f, $to, $true)
            $s = [IO.File]::OpenRead($to); try { $mz = $s.ReadByte() -eq 77 -and $s.ReadByte() -eq 90; $len = $s.Length } finally { $s.Dispose() }
            if (-not $mz -or $len -ne $f.Length) { throw "zip" }
        }
    } finally { $z.Dispose() }
    if (-not $AllowUnsigned) {
        # the download is already tied to the ArcaneMP address; this finds a changed or damaged program
        $sig = Get-AuthenticodeSignature -LiteralPath (Join-Path $Out $ExeName)
        if ("$($sig.Status)" -in "NotSigned", "HashMismatch", "NotTrusted") { throw "sign" }
    }
    return $version
}

function Retry([scriptblock]$do) {
    # a virus scanner or the closing server can hold a file for a moment
    for ($i = 1; ; $i++) { try { & $do; return } catch { if ($i -ge 12) { throw }; Start-Sleep -Milliseconds 500 } }
}
function Copy-Checked($a, $b) {
    Retry { Copy-Item -LiteralPath $a $b -Force }
    if ((Get-Item -LiteralPath $a).Length -ne (Get-Item -LiteralPath $b).Length) { throw "copy of $(Split-Path -Leaf $a) is not complete" }
}
function Swap {
    $names = @(Get-ChildItem -LiteralPath $From -File | ForEach-Object { $_.Name })
    if ($names -notcontains $ExeName) { throw "$ExeName is missing in $From" }
    # crashpad_handler.exe can stay open for a moment after the server has closed
    foreach ($n in $names -like "*.exe") {
        Get-Process -Name ([IO.Path]::GetFileNameWithoutExtension($n)) -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq (Join-Path $Root $n) } | Stop-Process -Force -ErrorAction SilentlyContinue
    }
    if ($Backup) {
        New-Item -ItemType Directory -Force (Join-Path $Backup "server") | Out-Null
        foreach ($n in $names) { if (Test-Path -LiteralPath (Join-Path $Root $n)) { Copy-Checked (Join-Path $Root $n) (Join-Path $Backup "server\$n") } }
        if (Test-Path -LiteralPath (Join-Path $Root "server.json")) { Copy-Checked (Join-Path $Root "server.json") (Join-Path $Backup "server.json") }
        if (Test-Path -LiteralPath (Join-Path $Root "data")) { Retry { Copy-Item -LiteralPath (Join-Path $Root "data") $Backup -Recurse -Force } }
    }
    $done = @()
    try {
        foreach ($n in $names) { Copy-Checked (Join-Path $From $n) (Join-Path $Root "$n.new") }
        foreach ($n in $names) {
            $at = Join-Path $Root $n; $had = Test-Path -LiteralPath $at
            if ($had) { Retry { Move-Item -LiteralPath $at "$at.before" -Force } }
            $done += , @($at, $had)
            Retry { Move-Item -LiteralPath "$at.new" $at -Force }
        }
    } catch {
        $why = $_.Exception.Message
        foreach ($d in $done) { if ($d[1]) { Retry { Move-Item -LiteralPath "$($d[0]).before" $d[0] -Force } } else { Remove-Item -LiteralPath $d[0] -Force -ErrorAction SilentlyContinue } }
        foreach ($n in $names) { Remove-Item -LiteralPath (Join-Path $Root "$n.new") -Force -ErrorAction SilentlyContinue }
        throw $why
    }
    foreach ($d in $done) { Remove-Item -LiteralPath "$($d[0]).before" -Force -ErrorAction SilentlyContinue }
    if ($Backup) {
        $old = @(Get-ChildItem -LiteralPath (Split-Path -Parent $Backup) -Directory | Where-Object { $_.Name -match '^(unknown|\d+\.\d+\.\d+)_\d{8}-\d{6}$' } | Sort-Object { $_.Name.Split('_')[1] } -Descending | Select-Object -Skip $Keep)
        foreach ($d in $old) { Remove-Item -LiteralPath $d.FullName -Recurse -Force -ErrorAction SilentlyContinue }
    }
    return ""
}

try { $line = "ok`t$(if ($Mode -eq 'unpack') { Unpack } else { Swap })" }
catch { $line = "error`t" + ($_.Exception.Message -replace '[\r\n\t]+', ' ') }
if ($Result) { [IO.File]::WriteAllText($Result, $line) }
$line
