# =============================================================================
# Run the subquery-only source tests (occsrc, 2026-12-09): config 'subquery_sources', the 'occ'
# MySQL source behind [CTE_SUBQUERY;db=occ;query=...] (the acf-received report).
#
#   powershell -File run.ps1                 # against the live webroot
#   powershell -File run.ps1 -App <dir>      # against a staged app tree (db_connection.php, shared_logic.php)
#   powershell -File run.ps1 -Control        # must report FAIL 1
#   powershell -File run.ps1 -Mutants        # every mutant must BITE (23/23)
#
# The real functions are lifted by tokenizer from db_connection.php and shared_logic.php; the tag
# runs end to end through executeSubqueryLogic against a fake MySQL connection that obeys LIMIT.
# Offline: no database, no config. See the header of test_occsrc.php for what each section covers.
#
# EXPECTED TAIL: "PASS 150   FAIL 0" (with -Mutants: "MUTANTS 23/23 BITE").
# =============================================================================
param([string]$App = '', [switch]$Control, [switch]$Mutants)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot; if (-not $here) { $here = '\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\occsrc' }
$php  = '\\oitras\d$\Utilities\PHP_penumbra\php.exe'
$phpArgs = @('-n', (Join-Path $here 'test_occsrc.php'))
if ($App -ne '') { $phpArgs += "--app=$App" }
if ($Control) { $phpArgs += '--control' }
if ($Mutants) { $phpArgs += '--mutants' }
& $php @phpArgs
exit $LASTEXITCODE
