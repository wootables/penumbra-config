# =============================================================================
# Notice / maintenance PEOPLE suite (2026-12-11, whoscope): the "People"
# dropdown on system_notice.php - Everyone, or an access control list of Unity
# IDs and OUCs that narrows "Applies to".
#
#   powershell -File run.ps1                 against LIVE
#   powershell -File run.ps1 -App <dir>      against a staged copy (needs
#                                            penumbra_notice.php, system_notice.php,
#                                            index.php, penumbra_admin_chrome.php,
#                                            tags_admin.php, query.php)
#   powershell -File run.ps1 -Monitor <file> another penumbra_monitor.php (a staged one)
#   powershell -File run.ps1 -Control        must report fail=1
#   powershell -File run.ps1 -Mutant N       N = 1..9, counts in test_whoscope.php
#
# EXPECTED: "SUMMARY  pass=119  fail=0" (2026-12-11, after the sweep).
# No database, no mail; the state file is a temp file.
# UNC .ps1 files may be GPO-blocked: run the body as a scriptblock, or a local copy.
# =============================================================================
param([string]$App = '\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra',
      [string]$Monitor = '', [switch]$Control, [int]$Mutant = 0)
$here = if ($PSScriptRoot) { $PSScriptRoot } else { '\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\whoscope' }
$phpDir = '\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra'
$php  = Join-Path $phpDir 'php.exe'
$a = @('-n', '-d', 'extension_dir=ext', '-d', 'extension=php_mbstring.dll', '-d', 'date.timezone=America/New_York',
       (Join-Path $here 'test_whoscope.php'), "--app=$($App -replace '\\','/')")
if ($Control) { $a += '--control' }
if ($Mutant)  { $a += "--mutant=$Mutant" }
if ($Monitor) { $a += "--monitor=$Monitor" }
Push-Location $phpDir
try { & $php @a } finally { Pop-Location }
