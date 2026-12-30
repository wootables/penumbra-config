# =============================================================================
# subcond - "Allow only on custom condition" for report subscriptions (2026-09-23).
#
#   powershell -File run.ps1                 # against live
#   powershell -File run.ps1 -App <path>     # against a stage (a stage needs the library,
#                                            # penumbra_search.php, penumbra_directory.php
#                                            # and the seven consumer files: index.php,
#                                            # manage_subscription.php, manage_schedule.php,
#                                            # schedule_runner.php, js\main.js and the help
#                                            # topics help\topics\schedulerHelpLightbox.php +
#                                            # schedulerPromptHelpLightbox.php)
#   powershell -File run.ps1 -Mutant         # eight library mutants + two wiring mutants + two
#                                            # form mutants + four help mutants; each MUST go
#                                            # red by exactly its count
#
# WHAT IS UNDER TEST. penumbra_subscribe_condition.php is the ONE evaluator behind the
# header Subscribe chip (index.php), the subscribe endpoint (manage_subscription.php), the
# save gate + preview (manage_schedule.php) and the send-time auto-unsubscribe
# (schedule_runner.php). The suite drives it against a hand-written fake connection - the
# parser gate, tag membership, matching, the error-REPORTING lookup, the fail-closed join
# gate, the fail-SAFE send-time filter, the directory scan - then pins the four consumers.
#
# -n (skip php.ini): nothing here needs an extension or a database.
#
# EXPECTED TAIL: "PASS: 115   FAIL: 0" then "RESULT: GREEN"  (115 since 2026-11-28, tagfix T6 / T10 / T11 / T14 / T16; 99 after tagfix R2 / R5; 87 since 2026-11-27, tagfix 3 + 7: the
# empty keyword, section 8b's hold; 78 as of 2026-09-23 late night:
# + braces as the documented spelling, the Subscriptions "?" and the option's tooltip)
# The four help pins read help\topics since 2026-10-21 (help_content.php is a shim since 2026-10-19).
#
# UNC .ps1 files are GPO-blocked here ("not digitally signed") - run the body as a
# scriptblock: & ([scriptblock]::Create((Get-Content -Raw '<this file>'))) [-App ..] [-Mutant]
# Never add a bare `exit` for the same reason: it would kill the caller.
# =============================================================================
param(
    [string]$App = '\\oitras\c$\inetpub\wwwroot\sponsor_migration\penumbra',
    [switch]$Mutant
)

[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false   # (2026-12-29, conscp) read what PHP and Edge print as UTF-8: a new console has code page 437, and there each sign outside ASCII came garbled
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot; if (-not $here) { $here = '\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\subcond' }   # empty when run as a scriptblock: never fall back to the caller's cwd
if (-not $here -and $MyInvocation.MyCommand.Path) { $here = Split-Path -Parent $MyInvocation.MyCommand.Path }
if (-not $here) { $here = '\\oitras\d$\Utilities\PHP_penumbra\penumbra_tests\subcond' }
$php  = '\\oitras\d$\Utilities\PHP_penumbra\php.exe'
$test = Join-Path $here 'test_subcond.php'
$lib  = Join-Path $App 'penumbra_subscribe_condition.php'

if (-not $Mutant) {
    & $php -n $test $lib $App
    return
}

function Get-FailCount([string]$out) { if ($out -match 'FAIL:\s+(\d+)') { return [int]$Matches[1] } return -1 }
$latin1 = [Text.Encoding]::GetEncoding(28591)
$tmp = Join-Path $env:TEMP ('pnb_subcond_mut_' + $PID)
$files = @('penumbra_subscribe_condition.php', 'penumbra_search.php', 'penumbra_directory.php', 'index.php',
           'manage_subscription.php', 'manage_schedule.php', 'schedule_runner.php', 'js\main.js',
           'help\topics\schedulerHelpLightbox.php', 'help\topics\schedulerPromptHelpLightbox.php',
           'penumbra_report_tags.php', 'penumbra_people_tags.php')   # (2026-11-27, tagfix 3) the hold reads the tag list through them
foreach ($f in $files) {
    $dst = Join-Path $tmp $f
    New-Item -ItemType Directory -Force (Split-Path -Parent $dst) | Out-Null
    Copy-Item -LiteralPath (Join-Path $App $f) -Destination $dst -Force
}
$tlib = Join-Path $tmp 'penumbra_subscribe_condition.php'
$out = & $php -n $test $tlib $tmp 2>&1 | Out-String
$allGood = ($out -match 'PASS:\s+\d+\s+FAIL:\s+0\b')
Write-Host ('CONTROL (unmutated copy) -> ' + $(if ($allGood) { 'GREEN' } else { 'NOT GREEN - fix before trusting the mutants' }))

$mutants = @(
    @{ Name = 'the validator lets an unknown (braced / row-number) column through'; File = 'penumbra_subscribe_condition.php';
       From = 'if (!isset($known[$col])) {';   To = 'if (false) {';   Expect = 2 },
    @{ Name = 'TAGS keeps plain string comparison (no membership rewrite)'; File = 'penumbra_subscribe_condition.php';
       From = "if (`$col !== 'TAGS') continue;";   To = 'continue;';   Expect = 25 },   # 15 -> 25 (2026-11-28, tagfix T10 / T11: ten of the new {TAGS} checks need the rewrite)   # 10 -> 15 (2026-11-28, tagfix R2: the reworked hold's {TAGS} tests need the rewrite too)   # 6 + four of section 8b (tagfix 3): their {TAGS} names need the rewrite
    # RETIRED 2026-09-23 late: 'the parse keeps the raw column (no canonical write-back)' (was 3).
    # Since the bracespace fix the SEARCH PARSER itself drops the spaces inside "{ OUC2D }", so
    # the library's write-back is defense in depth that no public call can reach any more - the
    # mutant went GREEN (0), which is a finding, not a pass. penumbraSubCondColumnName is still
    # pinned directly (1b), and the bracespace suite owns the parser's brace strip.
    # Expect 1 since 2026-09-23 night: "{OUC2D} 14" is an implicit contains now (the browser's
    # reading), so only the bare "OUC2D" still reaches the hint.
    @{ Name = 'a real variable with no operator is called unknown (no hint)'; File = 'penumbra_subscribe_condition.php';
       From = 'if (isset($known[$bare])) {';   To = 'if (false) {';   Expect = 1 },
    @{ Name = 'the send-time filter ignores a failed directory lookup'; File = 'penumbra_subscribe_condition.php';
       From = "if (!`$load['ok']) { `$out['reason'] = 'the employee directory could not be read'; return `$out; }";   To = '';   Expect = 1 },
    @{ Name = 'the lookup swallows a failed query (reports ok)'; File = 'penumbra_subscribe_condition.php';
       From = "error_log('penumbraSubCondLoadPeople failed: ' . `$e->getMessage());`n                `$out['ok'] = false;";
       To   = "error_log('penumbraSubCondLoadPeople failed: ' . `$e->getMessage());";   Expect = 2 },
    @{ Name = 'an empty directory for 2+ subscribers is trusted (everyone removed)'; File = 'penumbra_subscribe_condition.php';
       From = 'if (count($keys) >= 2 && empty($load[''people''])) {';   To = 'if (false) {';   Expect = 1 },
    @{ Name = 'the join gate fails OPEN for someone with no directory record'; File = 'penumbra_subscribe_condition.php';
       From = 'return $rec !== null && penumbraSubCondMatchRow($chk[''parsed''], $rec);';
       To   = 'return $rec === null || penumbraSubCondMatchRow($chk[''parsed''], $rec);';   Expect = 2 },
    # (2026-11-27, tagfix 7 + 3) the empty keyword and the send-time hold.
    @{ Name = 'the empty keyword is read as a tag called EMPTY again'; File = 'penumbra_subscribe_condition.php';
       From = 'if (_search_is_empty_kw($p[''value''])) continue;';   To = '';   Expect = 3 },
    # (2026-11-28, tagfix R2 / R5) the hold reworked: only a renamed name, only the drops it explains, audited
    @{ Name = 'the hold no longer keeps the drops a renamed tag explains (tagfix R2)'; File = 'penumbra_subscribe_condition.php';
       From = 'if (penumbraSubCondMatchRow($parsed, $as)) $out[''keep''][$i] = true;';   To = 'if (false) $out[''keep''][$i] = true;';   Expect = 3 },
    @{ Name = 'a name that is simply gone (untagged, deleted) holds everyone again (tagfix R2)'; File = 'penumbra_subscribe_condition.php';
       From = 'if (!is_array($renames)) $renames = penumbraSubCondRenames($conn);';   To = 'return array(''reason'' => ''held'', ''all'' => true, ''keep'' => array(), ''key'' => ''gone'');';   Expect = 8 },
    @{ Name = 'a != test counts as a name the hold reads again (tagfix R2)'; File = 'penumbra_subscribe_condition.php';
       From = '$names = penumbraSubCondTagNames($parsed, true);';   To = '$names = penumbraSubCondTagNames($parsed);';   Expect = 1 },
    @{ Name = 'an empty tag list reads as an unreadable one again (tagfix R2)'; File = 'penumbra_subscribe_condition.php';
       From = 'if (!$vOk) return';   To = 'if (!$vOk || !$vocab) return';   Expect = 1 },
    @{ Name = 'a chain of renames is no longer followed (tagfix R2)'; File = 'penumbra_subscribe_condition.php';
       From = 'if (isset($have[$n])) { $now[$t] = $n; break; }';   To = 'if (isset($have[$n])) { $now[$t] = $n; } break;';   Expect = 1 },
    @{ Name = 'the hold lets every subscriber go at once'; File = 'penumbra_subscribe_condition.php';
       From = 'if (!$out[''keep''] && (int)$total >= 2 && count($drops) >= (int)$total) {';   To = 'if (false) {';   Expect = 2 },
    @{ Name = 'the send-time filter never asks the hold'; File = 'penumbra_subscribe_condition.php';
       From = '$hold = penumbraSubCondHoldReason($conn, $chk[''parsed''], count($entries), $drops);';   To = '$hold = array(''reason'' => '''', ''all'' => false, ''keep'' => array(), ''key'' => '''');';   Expect = 10 },   # 9 -> 10 (2026-11-28, tagfix T10: the people-only tag-list read is pinned in 8b)
    # (2026-11-28, tagfix T6 / T10 / T11 / T14 / T16)
    @{ Name = 'tagfix T10: the hold reads the shared vocabulary again'; File = 'penumbra_subscribe_condition.php';
       From = "'SELECT DISTINCT TAG FROM PENUMBRA_PEOPLE_TAGS'";   To = "'SELECT TAG FROM PENUMBRA_PEOPLE_TAGS UNION SELECT TAG FROM PENUMBRA_REPORT_TAGS'";   Expect = 1 },
    @{ Name = 'tagfix T11: a typed tag name is no longer folded'; File = 'penumbra_subscribe_condition.php';
       From = "`$t = preg_replace('/[\s\-\.]+/', '_', `$t);";   To = '';   Expect = 3 },
    @{ Name = 'tagfix T11: a comma list is one name again'; File = 'penumbra_subscribe_condition.php';
       From = "foreach (explode(',', `$v) as `$one) {";   To = "foreach (array(`$v) as `$one) {";   Expect = 3 },
    @{ Name = 'tagfix T11: a {TAGS} value that is not a name is let through again'; File = 'penumbra_subscribe_condition.php';
       From = "if (`$tagErr !== '') { `$out['error'] = `$tagErr; return `$out; }";   To = '';   Expect = 5 },
    @{ Name = 'tagfix T6: {ACTIVE} reads 1 for everyone'; File = 'penumbra_subscribe_condition.php';
       From = "'ACTIVE' => (string)`$d['active'],";   To = "'ACTIVE' => '1',";   Expect = 1 },
    @{ Name = 'tagfix T14: a hold is no longer released when no condition is checked'; File = 'schedule_runner.php';
       From = "if (`$subHoldWas !== '' && !`$subHoldSeen) {";   To = 'if (false) {';   Expect = 1 },
    @{ Name = 'tagfix T14: a form save drops the task''s hold'; File = 'manage_schedule.php';
       From = "`$options['subscriptions_hold'] = `$sold['subscriptions_hold'];";   To = '';   Expect = 1 },
    @{ Name = 'tagfix T16: the preview calls the all-at-once hold "not checked" again'; File = 'manage_schedule.php';
       From = "`$sc_out['subscribers']['checked'] = (`$sc_f['checked'] || `$sc_hold);";   To = "`$sc_out['subscribers']['checked'] = `$sc_f['checked'];";   Expect = 1 },
    @{ Name = 'the runner stops auditing the hold (tagfix R5)'; File = 'schedule_runner.php';
       From = '_sr_subcond_hold_audit($conn, (!empty($subAccess';   To = '_sr_subcond_hold_audit_off($conn, (!empty($subAccess';   Expect = 1 },
    @{ Name = 'the preview counts inactive people too'; File = 'penumbra_subscribe_condition.php';
       From = "' WHERE ACTIVE = 1 ORDER BY LAST_NAME, FIRST_NAME'";   To = "' ORDER BY LAST_NAME, FIRST_NAME'";   Expect = 1 },
    @{ Name = 'the runner no longer prunes on the condition'; File = 'schedule_runner.php';
       # re-anchored 2026-11-29 (subfix5 4: the prune takes the answer asked right after the access pass, or asks as before)
       From = '$subCondRes = ($subCondPeek !== null) ? $subCondPeek : penumbraSubCondFilterEntries($conn, $subCondExpr, $subEntriesToMerge);';
       To   = '$subCondRes = array(''checked'' => false, ''reason'' => ''mutant'', ''allowed'' => $subEntriesToMerge, ''dropped'' => array());';   Expect = 1 },
    @{ Name = 'the subscribe endpoint stops gating'; File = 'manage_subscription.php';
       From = 'if ($subCond !== '''' && $action === ''subscribe'' && !$staleSuppressed && !$isTyped) {';
       To   = 'if (false) {';   Expect = 1 },
    @{ Name = 'the card''s "?" jumps back to the narrow condition item'; File = 'index.php';
       # re-anchored 2026-11-17: the icon's title= became a hover card (data-hcard-title=)
       From = 'data-jump-to="schedHelp-subscriptions" data-hcard-title=';   To = 'data-jump-to="schedHelp-subsCondition" data-hcard-title=';   Expect = 2 },
    @{ Name = 'the option''s tooltip says "can subscribe" again'; File = 'index.php';
       From = 'matches the condition see the Subscribe option for this schedule.';   To = 'matches a condition can subscribe.';   Expect = 1 },
    # Help mutants (2026-10-21): the four help pins were retargeted from the help_content.php shim to
    # help\topics, and each one must still be able to fail.
    @{ Name = 'the help''s Subscriptions heading loses the id the card''s "?" jumps to'; File = 'help\topics\schedulerHelpLightbox.php';
       From = '<h4 id="schedHelp-subscriptions" ';   To = '<h4 ';   Expect = 1 },
    # 2: the "jump target" pin, and the examples pin, which reads the section that id starts.
    @{ Name = 'the help''s condition section loses the id the chart''s link jumps to'; File = 'help\topics\schedulerHelpLightbox.php';
       From = '<h4 id="schedHelp-subsCondition" ';   To = '<h4 ';   Expect = 2 },
    @{ Name = 'a help example goes back to bare names'; File = 'help\topics\schedulerHelpLightbox.php';
       From = '<code>{TAGS} = CALS_PREAWARD OR {TAGS} = OSP_LEADS</code>';   To = '<code>TAGS = CALS_PREAWARD OR TAGS = OSP_LEADS</code>';   Expect = 1 },
    @{ Name = 'the Recipient Variables chart intro stops naming the Subscriptions condition'; File = 'help\topics\schedulerPromptHelpLightbox.php';
       From = 'Subscriptions custom condition</a> uses them too';   To = 'custom condition</a> uses them too';   Expect = 1 }
)
foreach ($m in $mutants) {
    $target = Join-Path $tmp $m.File
    $orig = [IO.File]::ReadAllBytes($target)
    $text = $latin1.GetString($orig)
    $from = $m.From
    # The library is LF, the runner CRLF: a multi-line anchor is written with `n and adapted here.
    if ($text.IndexOf("`r`n") -ge 0) { $from = $from.Replace("`n", "`r`n") }
    $hits = ($text.Length - $text.Replace($from, '').Length) / $from.Length
    if ($hits -ne 1) { Write-Host ("MUTANT NOT APPLICABLE (anchor found {0}x, need 1): {1}" -f $hits, $m.Name); $allGood = $false; continue }
    [IO.File]::WriteAllBytes($target, $latin1.GetBytes($text.Replace($from, $m.To)))
    $mout = & $php -n $test $tlib $tmp 2>&1 | Out-String
    [IO.File]::WriteAllBytes($target, $orig)
    $fail = Get-FailCount $mout
    if ($fail -ne $m.Expect) { $allGood = $false }
    Write-Host ("{0} mutant '{1}' -> FAIL: {2} (expected {3})" -f $(if ($fail -eq $m.Expect) { 'OK  ' } else { 'BAD ' }), $m.Name, $fail, $m.Expect)
}
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
Write-Host ('MUTANTS: ' + $(if ($allGood) { 'ALL BITE' } else { 'PROBLEM' }))
