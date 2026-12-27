# Server simulation for update-all.ps1. Run: pwsh -File _tests/update-all.test.ps1
# robocopy is mocked with a PowerShell mirror that returns robocopy-style exit codes.
$ErrorActionPreference = "Stop"
$script = Join-Path (Split-Path -Parent $PSScriptRoot) "update-all.ps1"
$root = Join-Path ([IO.Path]::GetTempPath()) ("ua-" + [guid]::NewGuid())
$repo = Join-Path $root "repo"; $res = Join-Path $root "resources"
New-Item -ItemType Directory $repo, $res | Out-Null
Copy-Item $script $repo

function global:robocopy {
    $src = $args[0]; $dst = $args[1]; $code = 0
    # /XD name ...: folders with these names are not copied and not purged (like real robocopy)
    $xd = @(); $i = [array]::IndexOf($args, "/XD")
    if ($i -ge 0) { for ($j = $i + 1; $j -lt $args.Count -and -not "$($args[$j])".StartsWith("/"); $j++) { $xd += $args[$j] } }
    # /XF name ...: files with these names are not copied and not purged
    $xf = @(); $k = [array]::IndexOf($args, "/XF")
    if ($k -ge 0) { for ($j = $k + 1; $j -lt $args.Count -and -not "$($args[$j])".StartsWith("/"); $j++) { $xf += $args[$j] } }
    $skip = { param($rel) foreach ($n in $xd) { if ($rel -match ("(^|[\\/])" + [regex]::Escape($n) + "([\\/]|$)")) { return $true } }; foreach ($n in $xf) { if ((Split-Path $rel -Leaf) -eq $n) { return $true } }; return $false }
    # /L: only compare (real robocopy gives the same exit code and changes nothing)
    if ($args -contains "/L") { $tmp = "$dst-compare"; if (Test-Path $dst) { Copy-Item $dst $tmp -Recurse; Get-ChildItem $dst -Recurse -File | ForEach-Object { (Get-Item ($tmp + $_.FullName.Substring($dst.Length))).LastWriteTimeUtc = $_.LastWriteTimeUtc } }; $rest = @($args | Select-Object -Skip 2 | Where-Object { $_ -ne "/L" }); robocopy $src $tmp @rest; Remove-Item $tmp -Recurse -Force; return }
    if (-not (Test-Path $dst)) { New-Item -ItemType Directory $dst | Out-Null }
    $srcFiles = @{}
    Get-ChildItem $src -Recurse -File | ForEach-Object { $r = $_.FullName.Substring($src.Length); if (-not (& $skip $r)) { $srcFiles[$r] = $_ } }
    foreach ($rel in $srcFiles.Keys) {
        $s = $srcFiles[$rel]; $d = Join-Path $dst $rel
        if (-not (Test-Path $d) -or (Get-Item $d).Length -ne $s.Length -or (Get-Item $d).LastWriteTimeUtc -ne $s.LastWriteTimeUtc) {
            New-Item -ItemType Directory (Split-Path $d) -Force | Out-Null
            Copy-Item $s.FullName $d -Force; (Get-Item $d).LastWriteTimeUtc = $s.LastWriteTimeUtc; $code = $code -bor 1
        }
    }
    Get-ChildItem $dst -Recurse -File | ForEach-Object {
        $r = $_.FullName.Substring($dst.Length)
        if (-not (& $skip $r) -and -not $srcFiles.ContainsKey($r)) { Remove-Item $_.FullName; $code = $code -bor 2 }
    }
    if ($global:FailRes -and $src.EndsWith($global:FailRes)) { $code = 16 }
    $global:LASTEXITCODE = $code
}

function Write-Pkg($name, $json) {
    $d = Join-Path $repo $name; New-Item -ItemType Directory $d -Force | Out-Null
    [IO.File]::WriteAllText((Join-Path $d "package.json"), $json)
}
function Run { (& (Join-Path $repo "update-all.ps1") -ResourcesDir $res -NoPull *>&1 | Out-String) }

$fails = 0
function Check($label, $cond) {
    if ($cond) { Write-Host "PASS $label" } else { Write-Host "FAIL $label"; $script:fails++ }
}

# packages shaped like the real ones that broke the old version reader
Write-Pkg "hmp-houses" '{ "name": "hmp-houses", "version": "0.13.0", "mafiahub": { "dependencies": [ { "name": "hmp-core", "version": "0.13.0" } ] }, "x": { "versionName": "name" } }'
Write-Pkg "Portkey_Props" '{ "name": "Portkey_Props", "version": "1.6.11", "mafiahub": { "dependencies": [ { "name": "sixski-admin", "version": ">=1.8.0" } ] } }'
Write-Pkg "Portkey_Emote" '{ "name": "Portkey_Emote", "version": "1.3.2" }'
New-Item -ItemType Directory (Join-Path $repo "notes") | Out-Null   # no package.json, must be skipped

# 1) first run: everything is new on the server -> ensure
$o = Run
Check "first run lists hmp-houses with real version" ($o -match "hmp-houses\s+0\.13\.0  \(new\)")
Check "first run lists Portkey_Props with real version" ($o -match "Portkey_Props\s+1\.6\.11  \(new\)")
Check "no wrong version text" (-not ($o -match "vname|>=1\.8\.0"))
Check "new resources are found with refresh first" ($o -match "(?s)refresh.*ensure Portkey_Emote")
Check "new resources use ensure" ($o -match "ensure Portkey_Emote" -and -not ($o -match "restart"))
Check "folder without package.json skipped" (-not (Test-Path (Join-Path $res "notes")))

# 2) nothing changed -> one line, no commands
$o = Run
Check "no change says up to date" ($o -match "Nothing new")
Check "no change lists no commands" (-not ($o -match "restart|ensure"))

# 3) version bump in one resource -> only that one, restart, old -> new
Write-Pkg "Portkey_Emote" '{ "name": "Portkey_Emote", "version": "1.3.3" }'
$o = Run
Check "bump shows old -> new" ($o -match "Portkey_Emote\s+1\.3\.2 -> 1\.3\.3")
Check "bump uses restart" ($o -match "restart Portkey_Emote")
Check "no refresh without new folders" (-not ($o -match "(?m)^\s*refresh"))
Check "unchanged ones not listed" (-not ($o -match "Portkey_Props|hmp-houses"))

# 4) file changed without a version bump -> still listed for restart
[IO.File]::WriteAllText((Join-Path $repo "Portkey_Props\main.js"), "x")
$o = Run
Check "same version change listed" ($o -match "Portkey_Props\s+1\.6\.11  \(same version, files changed\)")
Check "same version change uses restart" ($o -match "restart Portkey_Props")

# 4b) result file for the web control panel
$rf = Join-Path $root "result.txt"
Write-Pkg "Portkey_Emote" '{ "name": "Portkey_Emote", "version": "1.3.4" }'; Write-Pkg "Portkey_Web" '{ "name": "Portkey_Web", "version": "0.1.0" }'
& (Join-Path $repo "update-all.ps1") -ResourcesDir $res -NoPull -ResultFile $rf *>&1 | Out-Null
Check "result file lists changes" ([IO.File]::ReadAllText($rf) -eq "changed`tPortkey_Emote`t1.3.3`t1.3.4`told`nchanged`tPortkey_Web`t`t0.1.0`tnew`n")
& (Join-Path $repo "update-all.ps1") -ResourcesDir (Join-Path $root "nowhere") -NoPull -ResultFile $rf *>&1 | Out-Null
Check "result file explains an error" ([IO.File]::ReadAllText($rf) -match "^error`tFolder not found")

# 4c) web control panel: look first (-List), then copy only what was chosen (-Only)
Write-Pkg "Portkey_Emote" '{ "name": "Portkey_Emote", "version": "1.4.0" }'; Write-Pkg "Portkey_Web" '{ "name": "Portkey_Web", "version": "0.2.0" }'; Write-Pkg "Portkey_Webs" '{ "name": "Portkey_Webs", "version": "0.1.0" }'
$found = "found`tPortkey_Emote`t1.3.4`t1.4.0`told`nfound`tPortkey_Web`t0.1.0`t0.2.0`told`nfound`tPortkey_Webs`t`t0.1.0`tnew`n"
foreach ($i in 1, 2) { & (Join-Path $repo "update-all.ps1") -ResourcesDir $res -NoPull -List -ResultFile $rf *>&1 | Out-Null; Check "list says what is new and copies nothing ($i)" ([IO.File]::ReadAllText($rf) -eq $found) }
Check "list makes no folder" (-not (Test-Path (Join-Path $res "Portkey_Webs")))
& (Join-Path $repo "update-all.ps1") -ResourcesDir $res -NoPull -Only "Portkey_Web" -ResultFile $rf *>&1 | Out-Null
Check "only the chosen one is copied" ([IO.File]::ReadAllText($rf) -eq "changed`tPortkey_Web`t0.1.0`t0.2.0`told`n" -and (Get-Content (Join-Path $res "Portkey_Emote\package.json") -Raw) -match "1\.3\.4" -and -not (Test-Path (Join-Path $res "Portkey_Webs")))
& (Join-Path $repo "update-all.ps1") -ResourcesDir $res -NoPull -Only "Portkey_Emote,Portkey_Webs" -ResultFile $rf *>&1 | Out-Null
Check "several chosen ones are copied" ([IO.File]::ReadAllText($rf) -eq "changed`tPortkey_Emote`t1.3.4`t1.4.0`told`nchanged`tPortkey_Webs`t`t0.1.0`tnew`n")

# 5) file deleted in repo -> removed on server and listed
Remove-Item (Join-Path $repo "Portkey_Props\main.js")
$o = Run
Check "deleted file counts as change" ($o -match "restart Portkey_Props")
Check "deleted file removed on server" (-not (Test-Path (Join-Path $res "Portkey_Props\main.js")))

# 6) copy failure is reported and not listed as updated
[IO.File]::WriteAllText((Join-Path $repo "hmp-houses\a.js"), "y")
$global:FailRes = "hmp-houses"
$o = Run
$global:FailRes = $null
Check "copy failure reported" ($o -match "\[X\] Copy failed: hmp-houses")
Check "failed one has no command" (-not ($o -match "restart hmp-houses"))

# 7) Portkey_Bag picture library on the server survives /MIR
Write-Pkg "Portkey_Bag" '{ "name": "Portkey_Bag", "version": "1.5.0" }'
New-Item -ItemType Directory (Join-Path $repo "Portkey_Bag\ui\img\items") -Force | Out-Null
[IO.File]::WriteAllText((Join-Path $repo "Portkey_Bag\ui\img\items\_README.txt"), "r")
[IO.File]::WriteAllText((Join-Path $repo "Portkey_Bag\ui\bag.js"), "b")
$o = Run
$up = Join-Path $res "Portkey_Bag\ui\img\items\uploaded.png"
New-Item -ItemType Directory (Split-Path $up) -Force | Out-Null
[IO.File]::WriteAllText($up, "png")
[IO.File]::WriteAllText((Join-Path $repo "Portkey_Bag\ui\bag.js"), "bb")
$o = Run
Check "Portkey_Bag code still updated" ((Get-Content (Join-Path $res "Portkey_Bag\ui\bag.js") -Raw) -eq "bb")
Check "uploaded picture kept on server" (Test-Path $up)
Remove-Item (Join-Path $repo "Portkey_Bag\ui\bag.js")
$o = Run
Check "other Portkey_Bag files still mirrored" (-not (Test-Path (Join-Path $res "Portkey_Bag\ui\bag.js")))
Check "uploaded picture kept after delete run" (Test-Path $up)

# 7b) rp-needs config.json: copied on first install, then the server's admin-edited copy is kept
Write-Pkg "rp-needs" '{ "name": "rp-needs", "version": "1.6.0" }'
[IO.File]::WriteAllText((Join-Path $repo "rp-needs\config.json"), '{"a":1}')
[IO.File]::WriteAllText((Join-Path $repo "rp-needs\main.js"), "m")
$o = Run
$cfgS = Join-Path $res "rp-needs\config.json"
Check "rp-needs config copied on first install" ((Get-Content $cfgS -Raw) -eq '{"a":1}')
[IO.File]::WriteAllText($cfgS, '{"a":2,"edited":true}')
[IO.File]::WriteAllText((Join-Path $repo "rp-needs\main.js"), "mm")
$o = Run
Check "rp-needs code still updated" ((Get-Content (Join-Path $res "rp-needs\main.js") -Raw) -eq "mm")
Check "rp-needs admin-edited config kept" ((Get-Content $cfgS -Raw) -eq '{"a":2,"edited":true}')

# 8) missing resources folder
$o = (& (Join-Path $repo "update-all.ps1") -ResourcesDir (Join-Path $root "nope") -NoPull *>&1 | Out-String)
Check "missing resources folder reported" ($o -match "\[X\] Folder not found")

Remove-Item $root -Recurse -Force
if ($fails) { Write-Host "$fails test(s) failed"; exit 1 } else { Write-Host "all passed" }
