# =============================================================================
# editoff (2026-11-28) - the journal's EDIT toasts say who was not mailed because the journal is off for viewers.
#   manage_journal.php's edit path has skipped a newly mentioned person who cannot open the journal since b79147e
#   (2026-10-14): mention_results[].skipped = 'journal_off'. Only the two POST paths said so (the panel's composer,
#   the note card's post). The panel's edit, the note card's edit and the Shared note's save (and its files step)
#   said "Note updated." - a success - as if they had been told.
#
#   & $sb                  # against live
#   & $sb -App <dir>       # an app-shaped dir: js\main.js, js\penumbra_journal.js (a missing one comes from live)
#   & $sb -Control         # the build before the fix (git c496930): RED on exactly the 12 -off1 / -off2 / -mix ids
#   & $sb -Mutants         # single-point mutants: each must turn EXACTLY its own ids red (anchors checked first)
#
# toasts.html LIFTS the four blocks from the staged files by anchors and runs them with canned mention_results in
# headless Edge (P the panel's edit, K the card's edit, S the Shared note's save, U its files step; 6 ids each).
# EXPECTED: "PASS: 24   FAIL: 0" / RESULT: GREEN.
# (2026-12-24, ntsweep) The Shared note's two ends say it in one place now: a fault there turns S and U red alike.
#
# UNC .ps1 files are GPO-blocked here - run the body as a scriptblock:
#   & ([scriptblock]::Create([IO.File]::ReadAllText('\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\editoff\run.ps1')))
# Never add a bare `exit` (it would kill the caller).
# =============================================================================
param([string]$App = '', [switch]$Control, [switch]$Mutants)
$ErrorActionPreference = 'Stop'
# Hard-coded, not $PSScriptRoot: that is empty when the body runs as a scriptblock.
$here = '\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\editoff'
$live = '\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
if (-not (Test-Path $edge)) { $edge = 'C:\Program Files\Microsoft\Edge\Application\msedge.exe' }
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Src([string]$rel) { if ($App -and (Test-Path -LiteralPath (Join-Path $App $rel))) { return (Join-Path $App $rel) }; return (Join-Path $live $rel) }

if ($Control) {
  . ([scriptblock]::Create([IO.File]::ReadAllText('\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_oldver\oldver.ps1')))
  $mainPath = Get-GitVersion 'c496930' 'js/main.js'; $jrnPath = Get-GitVersion 'c496930' 'js/penumbra_journal.js'
} else { $mainPath = Src 'js\main.js'; $jrnPath = Src 'js\penumbra_journal.js' }
Write-Host "main.js:             $mainPath"
Write-Host "penumbra_journal.js: $jrnPath"
$src0 = @{ main = [IO.File]::ReadAllText($mainPath, $utf8); jrn = [IO.File]::ReadAllText($jrnPath, $utf8) }

function Invoke-Toasts($s) {
  $run = Join-Path $env:TEMP ('pnb_editoff_' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
  New-Item -ItemType Directory -Force $run | Out-Null
  & py -3 -I '\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib\pnbserve.py' for $run $PID      # what is left of its browsers goes with this script (_lib\README.md)
  Copy-Item -LiteralPath (Join-Path $here 'toasts.html') -Destination (Join-Path $run 'toasts.html')
  [IO.File]::WriteAllText((Join-Path $run 'main.js'), $s.main, $utf8)
  [IO.File]::WriteAllText((Join-Path $run 'penumbra_journal.js'), $s.jrn, $utf8)
  $dom = Join-Path $run 'dom.txt'
  $url = 'file:///' + ($run -replace '\\', '/') + '/toasts.html'
  Start-Process -FilePath $edge -Wait -NoNewWindow -RedirectStandardOutput $dom -RedirectStandardError (Join-Path $run 'err.txt') -ArgumentList '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-extensions', '--allow-file-access-from-files', ('--user-data-dir=' + (Join-Path $run 'profile')), '--virtual-time-budget=60000', '--dump-dom', $url
  $text = [IO.File]::ReadAllText($dom)
  try { Remove-Item -Recurse -Force $run -ErrorAction Stop } catch { }
  if ($text -match '<pre id="out">([\s\S]*?)</pre>') { $rep = [System.Net.WebUtility]::HtmlDecode($Matches[1]) }
  else { $rep = "FAIL Z-dump the harness produced no report (dump length $($text.Length))`nPASS: 0   FAIL: 1" }
  $red = @(($rep -split "`n") | Where-Object { $_ -match '^FAIL ' } | ForEach-Object { ($_ -split '\s+')[1] })
  return @{ report = $rep; red = $red }
}

# Mutant anchors are written with LF: a CRLF target (main.js) gets CRLF, only when it has them.
$mutantDefs = [ordered]@{
  'panelunsaid' = @{ f = 'jrn'; from = "if (offj) msg += ' <strong>' + offj + '</strong> newly mentioned '"; to = "if (false) msg += ' <strong>' + offj + '</strong> newly mentioned '"; red = @('P-off1', 'P-off2', 'P-mix') }
  'panelkind'   = @{ f = 'jrn'; from = "sayLate(msg, (unauth || offj || resp.mail_notice) ? 'warn' : 'success', rid);"; to = "sayLate(msg, (unauth || resp.mail_notice) ? 'warn' : 'success', rid);"; red = @('P-off1', 'P-off2') }
  'cardunsaid'  = @{ f = 'main'; from = "if (off) said.push(off + (off === 1 ? ' newly mentioned person was'"; to = "if (false) said.push(off + (off === 1 ? ' newly mentioned person was'"; red = @('K-off1', 'K-off2', 'K-mix') }
  'cardkind'    = @{ f = 'main'; from = "(un || off || resp.mail_notice || _seMore || _seKept) ? 'warn' : 'success'"; to = "(un || resp.mail_notice || _seMore || _seKept) ? 'warn' : 'success'"; red = @('K-off1', 'K-off2') }
  'sharedgate'  = @{ f = 'main'; from = "(said.un || said.off || said.note) ? 'warn' : 'success'"; to = "(said.un || said.note) ? 'warn' : 'success'"; red = @('S-off1', 'S-off2', 'U-off1', 'U-off2') }
  'sharedtext'  = @{ f = 'main'; from = "+ (said.off ? (said.un ? ' ' : '') + said.off +"; to = "+ (false ? (said.un ? ' ' : '') + said.off +"; red = @('S-off1', 'S-off2', 'S-mix', 'U-off1', 'U-off2', 'U-mix') }
  'sharedspace' = @{ f = 'main'; from = "+ (said.off ? (said.un ? ' ' : '') + said.off +"; to = "+ (said.off ? said.off +"; red = @('S-mix', 'U-mix') }
  'filesnotoff' = @{ f = 'main'; from = "off: mr.filter(function (r) { return r.skipped === 'journal_off'; }).length, note:"; to = 'off: 0, note:'; red = @('S-off1', 'S-off2', 'S-mix', 'U-off1', 'U-off2', 'U-mix') }
  'filesgate'   = @{ f = 'main'; from = "(run.textIn ? 'The note is' : ''), said); return; }"; to = "(run.textIn ? 'The note is' : ''), null); return; }"; red = @('U-off1', 'U-off2', 'U-mix', 'U-mailed', 'U-unauth') }
}
function Apply-Mutant($s, [string]$name) {
  $d = $mutantDefs[$name]; $t = $s[$d.f]; $from = $d.from; $to = $d.to
  if ($t.Contains("`r`n")) { $from = $from.Replace("`n", "`r`n"); $to = $to.Replace("`n", "`r`n") }
  $n = ([regex]::Matches($t, [regex]::Escape($from))).Count
  if ($n -ne 1) { throw "mutant '$name' anchor found $n times, expected 1: $from" }
  $x = @{}; foreach ($k in $s.Keys) { $x[$k] = $s[$k] }
  $x[$d.f] = $t.Replace($from, $to)
  return $x
}

if (-not $Mutants) {
  $r = Invoke-Toasts $src0
  Write-Host $r.report
  if ($Control) { Write-Host ('CONTROL: red on ' + ($r.red -join ' ') + ' (expected the 12 -off1 / -off2 / -mix ids)') }
  Write-Host ('RESULT: ' + $(if ($r.red.Count -eq 0) { 'GREEN' } else { 'RED' }))
  return
}
$stale = @(); foreach ($nm in $mutantDefs.Keys) { try { [void](Apply-Mutant $src0 $nm) } catch { $stale += $_.Exception.Message } }
if ($stale.Count) { $stale | ForEach-Object { Write-Host "ANCHOR $_" }; Write-Host 'RESULT: RED'; return }
$c = Invoke-Toasts $src0
if ($c.red.Count) { Write-Host ("CONTROL (unmutated) is not green: " + ($c.red -join ' ')); Write-Host 'RESULT: RED'; return }
$bite = 0
foreach ($nm in $mutantDefs.Keys) {
  $r = Invoke-Toasts (Apply-Mutant $src0 $nm)
  $got = @($r.red | Sort-Object); $want = @($mutantDefs[$nm].red | Sort-Object)
  $ok = (($got -join ',') -eq ($want -join ','))
  if ($ok) { $bite++ }
  Write-Host ("MUTANT {0,-12} {1}  red=[{2}] expected=[{3}]" -f $nm, $(if ($ok) { 'BITES' } else { 'MISMATCH' }), ($got -join ' '), ($want -join ' '))
}
Write-Host "MUTANTS $bite / $($mutantDefs.Count) bite"
Write-Host ('RESULT: ' + $(if ($bite -eq $mutantDefs.Count) { 'GREEN' } else { 'RED' }))
