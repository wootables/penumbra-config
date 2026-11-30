# pnblift.ps1 - PowerShell side of pnblift.py (penumbra_tests\_lib, 2026-11-29). See README.md.
#
# Load it the way runners are loaded here (MachinePolicy refuses unsigned scripts from the share):
#   . ([scriptblock]::Create((Get-Content -Raw (Join-Path $here '..\_lib\pnblift.ps1'))))
#
# Get-PnbLift -File <app file> -Name escapeHtml                     -> the code, as a string
# Get-PnbLift -File <app file> -Name a,b,c                          -> hashtable name -> code (one py call)
#   -Within OUTER | -After 'text' | -Nth K   pick one of several definitions
#   -Kind var  (var/let/const NAME = ...;  or PHP $NAME = ...;)   -Eol keep|lf|crlf   -Max N (refuse longer)
# Throws "lift: <reason>" on any failure, so a runner stops before running checks on a wrong lift.
#
# Invoke-PnbReplaceOnce -Text $t -Old $a -New $b   -> $t with $a replaced exactly once, whether $a was
#   written with LF or CRLF; $b gets the line endings of what matched. Throws when not found exactly once.

# Loaded from a scriptblock there is no script path, so the share copy is the default; set $PnbLiftPy
# before loading to use another copy (a draft in a scratchpad, say).
if (-not $PnbLiftPy) { $PnbLiftPy = '\\oitras\d$\Utilities\PHP_penumbra\penumbra_tests\_lib\pnblift.py' }
$script:PnbLiftPy = $PnbLiftPy

function Get-PnbLift {
    param(
        [Parameter(Mandatory)][string]$File,
        [Parameter(Mandatory)][string[]]$Name,
        [string]$Within, [string]$After, [int]$Nth = 0,
        [ValidateSet('fn', 'var')][string]$Kind = 'fn',
        [ValidateSet('keep', 'lf', 'crlf')][string]$Eol = 'keep',
        [int]$Max = 0
    )
    $out = [IO.Path]::GetTempFileName()
    try {
        $a = @('-3', '-I', $script:PnbLiftPy, $File) + $Name + @('--json', '--out', $out, '--kind', $Kind, '--eol', $Eol)
        if ($Within) { $a += @('--within', $Within) }
        if ($After) { $a += @('--after', $After) }
        if ($Nth -gt 0) { $a += @('--nth', "$Nth") }
        if ($Max -gt 0) { $a += @('--max', "$Max") }
        # Errors come back in the JSON. Under a runner's 'Stop', PS 5.1 would throw on py's stderr first.
        $ErrorActionPreference = 'Continue'
        $err = & py @a 2>&1 | ForEach-Object { "$_" } | Out-String
        $ErrorActionPreference = 'Stop'
        if (-not (Test-Path -LiteralPath $out) -or (Get-Item -LiteralPath $out).Length -eq 0) { throw "lift: pnblift failed: $err" }
        $j = [IO.File]::ReadAllText($out, [Text.Encoding]::UTF8) | ConvertFrom-Json
    } finally { Remove-Item -LiteralPath $out -ErrorAction SilentlyContinue }
    $res = @{}
    foreach ($n in $Name) {
        $r = $j.$n
        if ($null -eq $r -or $r.error) { throw "lift: $(if ($r) { $r.error } else { "$n missing" })" }
        $res[$n] = [string]$r.text
    }
    if ($Name.Count -eq 1) { return $res[$Name[0]] }
    return $res
}

function Invoke-PnbReplaceOnce {
    param([Parameter(Mandatory)][string]$Text, [Parameter(Mandatory)][string]$Old, [string]$New = '')
    $lf = $Old.Replace("`r`n", "`n")
    $forms = @($Old, $lf, $lf.Replace("`n", "`r`n")) | Select-Object -Unique
    foreach ($f in $forms) {
        $i = $Text.IndexOf($f, [StringComparison]::Ordinal)
        if ($i -lt 0) { continue }
        if ($Text.IndexOf($f, $i + 1, [StringComparison]::Ordinal) -ge 0) { continue }
        $nw = $New
        if ($f -cne $Old) { $nw = $New.Replace("`r`n", "`n"); if ($f.Contains("`r`n")) { $nw = $nw.Replace("`n", "`r`n") } }
        return $Text.Substring(0, $i) + $nw + $Text.Substring($i + $f.Length)
    }
    $c = 0; $p = 0
    while (($p = $Text.IndexOf($Old, $p, [StringComparison]::Ordinal)) -ge 0) { $c++; $p++ }
    $show = $Old.Substring(0, [Math]::Min(100, $Old.Length))
    throw "anchor found $c times (it must be found once): $show"
}
