# update-all 0.4.0
# Run by update-all.bat. Pulls the latest code, then mirrors every folder
# that has a package.json into the server's resources folder.
# Only folders whose files really changed are listed, with old -> new version
# and the console command to type (restart = already on server, ensure = new).
param(
    [string]$ResourcesDir = "C:\Portkey\resources",
    [switch]$NoPull,          # used by the tests only
    [string]$ResultFile = ""  # used by the web control panel: tab separated result (error / failed / changed lines)
)

$ErrorActionPreference = "Continue"
$Version = "0.4.0"
$RepoDir = $PSScriptRoot

function Get-ResVersion([string]$dir) {
    $file = Join-Path $dir "package.json"
    if (-not (Test-Path -LiteralPath $file)) { return $null }
    try {
        $json = Get-Content -LiteralPath $file -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($json.version) { return [string]$json.version }
    } catch { }
    return "?"
}

$result = New-Object Collections.Generic.List[string]
function Save-Result { if ($ResultFile) { [IO.File]::WriteAllText($ResultFile, (($result -join "`n") + "`n")) } }
function Add-Error([string]$text) { $result.Add("error`t" + ($text -replace '\s+', ' ')); Save-Result }

Write-Host "update-all $Version"

if (-not (Test-Path -LiteralPath $ResourcesDir)) {
    Write-Host "[X] Folder not found: $ResourcesDir"
    Add-Error "Folder not found: $ResourcesDir"
    exit 1
}

if (-not $NoPull) {
    Set-Location -LiteralPath $RepoDir
    $out = git pull --ff-only 2>&1
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[X] git pull failed. Nothing was copied."
        $out | ForEach-Object { Write-Host "    $_" }
        Add-Error "git pull failed: $($out -join ' ')"
        exit 1
    }
}

$resources = Get-ChildItem -LiteralPath $RepoDir -Directory |
    Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName "package.json") } |
    Sort-Object Name

# Picture library that admins upload in-game (ADMIN > Bag > library). Not in git, so /MIR must not delete it.
$KeepOnServer = @{ "Portkey_Bag" = @("img") }
# Files that admins change in-game (saved by the resource itself). Copied only on first install, then kept.
$KeepFilesOnServer = @{ "rp-needs" = @("config.json") }

$changed = @()
$failed = @()
foreach ($res in $resources) {
    $name = $res.Name
    $dst = Join-Path $ResourcesDir $name
    $isNew = -not (Test-Path -LiteralPath $dst)
    $oldVer = if ($isNew) { $null } else { Get-ResVersion $dst }

    # /MIR keeps the server folder identical to the repo.
    # Exit code 0 = nothing was different, 1-7 = files changed, 8+ = failed.
    # Folders in $KeepOnServer are skipped (not copied, never deleted): files the server makes itself.
    $xd = @()
    if ($KeepOnServer.ContainsKey($name)) { $xd = @("/XD") + $KeepOnServer[$name] }
    if ($KeepFilesOnServer.ContainsKey($name)) {
        $keep = @($KeepFilesOnServer[$name] | Where-Object { Test-Path -LiteralPath (Join-Path $dst $_) })
        if ($keep.Count) { $xd += @("/XF") + $keep }
    }
    & robocopy $res.FullName $dst /MIR @xd /R:2 /W:2 /NFL /NDL /NJH /NJS /NP | Out-Null
    $code = $LASTEXITCODE
    if ($code -ge 8) { $failed += $name; continue }
    if ($code -eq 0) { continue }

    $changed += [pscustomobject]@{
        Name = $name; Old = $oldVer; New = (Get-ResVersion $res.FullName); IsNew = $isNew
    }
}

foreach ($f in $failed) { $result.Add("failed`t$f") }
foreach ($c in $changed) { $result.Add("changed`t$($c.Name)`t$($c.Old)`t$($c.New)`t$(if ($c.IsNew) { 'new' } else { 'old' })") }
Save-Result

Write-Host ""
foreach ($f in $failed) {
    Write-Host "[X] Copy failed: $f  (close anything that has the folder open, then run again)"
}
if ($changed.Count -eq 0) {
    if ($failed.Count -eq 0) { Write-Host "Nothing new. The server is already up to date." }
    exit 0
}

$width = ($changed | ForEach-Object { $_.Name.Length } | Measure-Object -Maximum).Maximum + 2
foreach ($c in $changed) {
    if ($c.IsNew) { $ver = "$($c.New)  (new)" }
    elseif ($c.Old -eq $c.New) { $ver = "$($c.New)  (same version, files changed)" }
    else { $ver = "$($c.Old) -> $($c.New)" }
    Write-Host ("  " + $c.Name.PadRight($width) + $ver)
}
Write-Host ""
Write-Host "Type in the server console, one line at a time:"
if (@($changed | Where-Object { $_.IsNew }).Count) { Write-Host "  refresh" }
foreach ($c in $changed) {
    $cmd = if ($c.IsNew) { "ensure" } else { "restart" }
    Write-Host "  $cmd $($c.Name)"
}
