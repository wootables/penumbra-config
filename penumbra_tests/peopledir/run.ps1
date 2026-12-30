# =============================================================================
# Run the people-directory resolver tests (penumbra_directory.php).
#
#   powershell -File run.ps1
#   powershell -File run.ps1 -App <path>    # run against a stage instead of live
#   powershell -File run.ps1 -Mutant        # three targeted mutants; each MUST
#                                           # go RED with the exact fail count
#                                           # named below
#   powershell -File run.ps1 -UiMutant      # a control plus 15 mutants of the
#                                           # scheduler form's "?" icons, the ONE help
#                                           # chart and its copies, the pill hover, the
#                                           # Recipients alert icon and "+ Configure"
#                                           # (sections 9 and 10)
#
# WHAT IS UNDER TEST. On 2026-09-23 the six places Penumbra looks a person up
# (scheduler recipient variables and OUC authorization, the recipient picker,
# owner-by-name search, OUC info, journal mentions and access lists, analytics
# departments) moved from scraping COI_CHECK_COMPLIANCE to one resolver family
# over NC_REPORTING.PENUMBRA_PEOPLE. This suite drives those resolvers against a
# hand-written fake connection: the SQL each one sends, the binds, the row
# shaping, the batching, and the rule that SUPERVISOR_EMAIL (HR's EMAIL_ADDR,
# which is the supervisor's address) is never matched as the person's own.
#
# -n (skip php.ini): nothing here needs an extension or a database.
#
# EXPECTED TAIL: "PASS: 145   FAIL: 0" then "RESULT: GREEN"  (count as of 2026-09-25, group accounts; sections 9-10 need the app folder, run.ps1 passes it)
#
# UNC .ps1 files are GPO-blocked here ("not digitally signed") - run the body as
# a scriptblock rather than with -File. Never add a bare `exit` for the same
# reason: it would kill the caller.
# =============================================================================
param(
    [string]$App = '\\oitras\c$\inetpub\wwwroot\sponsor_migration\penumbra',
    [switch]$Mutant,
    [switch]$UiMutant
)

[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false   # (2026-12-29, conscp) read what PHP and Edge print as UTF-8: a new console has code page 437, and there each sign outside ASCII came garbled
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot; if (-not $here) { $here = '\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\peopledir' }   # empty when run as a scriptblock: never fall back to the caller's cwd
if (-not $here -and $MyInvocation.MyCommand.Path) { $here = Split-Path -Parent $MyInvocation.MyCommand.Path }
# Invoked as a scriptblock (the UNC workaround) neither of the above exists.
if (-not $here) { $here = '\\oitras\d$\Utilities\PHP_penumbra\penumbra_tests\peopledir' }
$php  = '\\oitras\d$\Utilities\PHP_penumbra\php.exe'
$test = Join-Path $here 'test_peopledir.php'
$src  = Join-Path $App 'penumbra_directory.php'

if (-not $Mutant -and -not $UiMutant) {
    & $php -n $test $src $App
    return
}

if ($UiMutant) {
    # --- UI-wiring mutants (2026-09-23 evening) --------------------------------
    # Section 9 also pins the scheduler form's "?" icons (they replaced the token
    # lists under Subject Line / Body Preamble), the Recipient Variables chart they
    # open, and the recipient pill hover the Recipients placeholder advertises. The
    # files the suite reads are copied once to a temp app folder; each mutant breaks
    # ONE thing there (bytes swapped as Latin-1, so nothing else changes), runs, and
    # restores. The unmutated copy runs first as the control and must be GREEN.
    $files = @('penumbra_directory.php', 'schedule_runner.php', 'penumbra_search.php', 'manage_schedule.php',
               'get_email_recipients.php', 'index.php', 'help_content.php', 'js\main.js', 'js\search_builder.js')
    $uiMutants = @(
        @{ Name = 'a per-type relabel writes the whole label again (wipes the "?")'; File = 'js\main.js';
           From = "`$('#schedSubjectLabelText').text('Label:');";   To = "`$('#schedSubjectLabel').text('Label:');";   Expect = 1 },
        @{ Name = 'the subject "?" never comes back after a Snapshot / File Drop visit'; File = 'js\main.js';
           From = "`$('#schedSubjectVarsHelp').show();";   To = '';   Expect = 1 },
        @{ Name = 'the pill hover drops {OUC6D}'; File = 'js\main.js';
           From = "['{OUC6D}', vars.ouc],";   To = '';   Expect = 1 },
        @{ Name = 'the Body Preamble "?" loses its jump to the chart'; File = 'index.php';
           From = 'Body Preamble:</span> <span class="tab-help-icon" data-target="#schedulerPromptHelpLightbox" data-jump-to="schedDyn-recipientVars"';
           To   = 'Body Preamble:</span> <span class="tab-help-icon" data-target="#schedulerPromptHelpLightbox"';   Expect = 1 },
        # 4: the anchor, the rows, the source-table id and the non-recipient marks are all found through it
        @{ Name = 'the chart loses the anchor the "?" icons jump to'; File = 'help_content.php';
           From = '<h4 id="schedDyn-recipientVars" ';   To = '<h4 ';   Expect = 4 },
        @{ Name = 'a chart row loses its example ({JOBCODE_PREFIX})'; File = 'help_content.php';
           From = '(the job family)</td><td style="padding: 5px; border-bottom: 1px solid #eee; vertical-align: top; white-space: normal; max-width: none;">UP</td>';
           To   = '(the job family)</td><td style="padding: 5px; border-bottom: 1px solid #eee; vertical-align: top; white-space: normal; max-width: none;"></td>';   Expect = 1 },
        # --- 2026-09-23 evening: one help chart, the Recipients alert icon, "+ Configure" ---
        @{ Name = 'a hand-written variable table creeps back into the Search Filter help'; File = 'help_content.php';
           From = '<div data-pnb-rv-chart style="margin-bottom: 14px;"></div>';
           To   = '<div data-pnb-rv-chart style="margin-bottom: 14px;"></div><table><tr><td><code>{JOBCODE_PREFIX}</code></td><td>x</td></tr></table>';   Expect = 1 },
        @{ Name = 'the Search Filter help loses its chart placeholder'; File = 'help_content.php';
           From = '<div data-pnb-rv-chart style="margin-bottom: 14px;"></div>';   To = '';   Expect = 1 },
        @{ Name = '{ROW_COUNT} is no longer marked not-per-recipient (it would show in the filter help)'; File = 'help_content.php';
           From = '<tr class="pnb-rv-nonrecip"><td style="padding: 5px; border-bottom: 1px solid #eee; vertical-align: top; white-space: normal; max-width: none;"><code>{ROW_COUNT}</code>';
           To   = '<tr><td style="padding: 5px; border-bottom: 1px solid #eee; vertical-align: top; white-space: normal; max-width: none;"><code>{ROW_COUNT}</code>';   Expect = 1 },
        @{ Name = 'help load stops filling the chart placeholders'; File = 'js\main.js';
           From = "_pnbFillRecipientVarCharts(`$('#helpContentContainer'));";   To = '';   Expect = 1 },
        @{ Name = 'the alert icon becomes a <button> inside the label'; File = 'index.php';
           From = '<span id="schedRecipAlert" class="sched-recip-alert" role="button" tabindex="0"';
           To   = '<button type="button" id="schedRecipAlert" class="sched-recip-alert"';   Expect = 1 },
        @{ Name = 'the alert icon judges addresses with a laxer rule than the save'; File = 'js\main.js';
           From = "if (!penumbraSchedulerRecipientOk(raw)) { invalid.push(raw); return; }";
           To   = "if (raw.indexOf('@') === -1) { invalid.push(raw); return; }";   Expect = 1 },
        @{ Name = "'outside ncsu.edu' drifts from the runner's rule"; File = 'js\main.js';
           From = "if (raw.toLowerCase().indexOf('ncsu.edu') === -1) {";   To = "if (!/@ncsu\.edu`$/i.test(raw)) {";   Expect = 1 },
        @{ Name = 'Escape no longer closes the alert card first'; File = 'js\main.js';
           From = "window._pnbAll('#schedRecipAlertCard').length && typeof window._schedRecipAlertEscape === 'function'";   To = 'false';   Expect = 1 },
        @{ Name = 'the rail button says Add again'; File = 'index.php';
           From = '&#10010;&nbsp;Configure</button>';   To = '&#10010;&nbsp;Add</button>';   Expect = 1 },
        @{ Name = 'the pill hover drops {OUCS2D} (2026-09-23 night)'; File = 'js\main.js';
           From = "['{OUCS2D}', vars.oucs2d],";   To = '';   Expect = 1 },
        @{ Name = 'the Search Filter renderer loses its parentheses (/^06|14/ = starts with 06 OR contains 14) and its match-nothing empty form'; File = 'penumbra_search.php';
           From = "return `$parts ? '(' . implode('|', `$parts) . ')' : '(?!)';";   To = "return `$parts ? implode('|', `$parts) : '';";   Expect = 5 },
        @{ Name = 'the campus-wide star renders as a literal star (a campus-wide group would get no rows)'; File = 'penumbra_search.php';
           From = "if (`$p === '*') return '(.*)';";   To = "if (`$p === '**') return '(.*)';";   Expect = 2 },
        # (2026-11-28, tagfix R3 / R4 / R5) the per-recipient directory skip and the subscription hold's audit rows (section 9b)
        @{ Name = 'tagfix R3: a directory record with an empty value passes a scoped send again'; File = 'schedule_runner.php';
           From = "if (trim((string)`$v) === '') `$out[] = `$t;";   To = '';   Expect = 3 },   # 2 -> 3 (2026-11-28, tagfix T2: the {LNAME} check reads the same line)
        @{ Name = 'tagfix R4: {USERNAME} needs a directory record again'; File = 'schedule_runner.php';
           # re-anchored 2026-11-29 (subfix3 16: a merged subscriber's {USERNAME} is their stored Unity ID, so the line gained the username_is_unity term)
           From = "if (trim(isset(`$r['username']) ? (string)`$r['username'] : '') === '' || (!preg_match('/@ncsu\.edu`$/', `$em) && empty(`$r['username_is_unity']))) `$out[] = `$t;";   To = "if (empty(`$r['dir_found'])) `$out[] = `$t;";   Expect = 3 },
        @{ Name = 'tagfix R4: the run row stops naming the directory skips'; File = 'schedule_runner.php';
           From = "`"Sent individually to `$sentRecipientSummary`" . (`$skippedRecipientN > 0 ? `" (`$skippedRecipientN skipped)`" : '') . `$prDirSkipNote";
           To   = "`"Sent individually to `$sentRecipientSummary`" . (`$skippedRecipientN > 0 ? `" (`$skippedRecipientN skipped)`" : '')";   Expect = 1 },
        @{ Name = 'tagfix R5: the same hold is audited again at every send'; File = 'schedule_runner.php';
           From = "if (`$key !== '' && `$lastKey !== `$key) {";   To = "if (`$key !== '') {";   Expect = 1 },   # re-anchored 2026-11-28 (tagfix T14: no audit read)
        # (2026-11-28, tagfix T2 / T6 / T14)
        @{ Name = 'tagfix T2: {LNAME} is left out of the directory skip again'; File = 'schedule_runner.php';
           From = "'{USERNAME}' => 'username',";   To = "'{USERNAME}' => 'username');   return array(";   Expect = 2 },
        @{ Name = 'tagfix T6: an inactive row''s department authorizes again'; File = 'schedule_runner.php';
           From = "if (`$ouc_row_active) return null;";   To = 'return null;';   Expect = 1 },
        @{ Name = 'tagfix T6: the typed-recipient skip is gone from the security check'; File = 'schedule_runner.php';
           From = "if (`$authWhy === 'inactive' && (!defined(";   To = "if (false && (!defined(";   Expect = 1 },
        @{ Name = 'tagfix T14: an ended hold stays on the task'; File = 'schedule_runner.php';
           From = "elseif (array_key_exists('subscriptions_hold', `$opts)) unset(`$opts['subscriptions_hold']);";   To = "elseif (false) unset(`$opts['subscriptions_hold']);";   Expect = 1 },
        @{ Name = 'tagfix T14: a hold whose condition was removed is never released'; File = 'schedule_runner.php';
           From = "} elseif (`$key === '' && `$lastKey !== '') {";   To = "} elseif (`$key === '' && `$lastKey !== '' && empty(`$res['hold_gone'])) {";   Expect = 1 }
    )
    $latin1 = [Text.Encoding]::GetEncoding(28591)
    $tmp = Join-Path $env:TEMP ('pnb_peopledir_uimut_' + $PID)
    foreach ($f in $files) {
        $dst = Join-Path $tmp $f
        New-Item -ItemType Directory -Force (Split-Path -Parent $dst) | Out-Null
        Copy-Item -LiteralPath (Join-Path $App $f) -Destination $dst -Force
        # (2026-10-19) help_content.php is a shim over help/topics + help/tips: the copy under test is every fragment, raw
        if ($f -eq 'help_content.php') {
            $pnbHelpAll = New-Object System.Collections.Generic.List[byte]
            foreach ($pf in @(Get-ChildItem -LiteralPath "$App\help\topics" -Filter *.php) + @(Get-ChildItem -LiteralPath "$App\help\tips" -Filter *.php)) { $pnbHelpAll.AddRange([IO.File]::ReadAllBytes($pf.FullName)); $pnbHelpAll.AddRange([byte[]](10)) }
            [IO.File]::WriteAllBytes($dst, $pnbHelpAll.ToArray())
        }
    }
    $lib = Join-Path $tmp 'penumbra_directory.php'
    $out = & $php -n $test $lib $tmp 2>&1 | Out-String
    $allGood = ($out -match 'PASS:\s+\d+\s+FAIL:\s+0\b')
    Write-Host ('CONTROL (unmutated copy) -> ' + $(if ($allGood) { 'GREEN' } else { 'NOT GREEN - fix the suite or the app before trusting the mutants' }))
    foreach ($m in $uiMutants) {
        $target = Join-Path $tmp $m.File
        $orig = [IO.File]::ReadAllBytes($target)
        $text = $latin1.GetString($orig)
        $hits = ($text.Length - $text.Replace($m.From, '').Length) / $m.From.Length
        if ($hits -ne 1) { Write-Host ("MUTANT NOT APPLICABLE (anchor found {0}x, need 1): {1}" -f $hits, $m.Name); $allGood = $false; continue }
        [IO.File]::WriteAllBytes($target, $latin1.GetBytes($text.Replace($m.From, $m.To)))
        $out  = & $php -n $test $lib $tmp 2>&1 | Out-String
        [IO.File]::WriteAllBytes($target, $orig)
        $fail = 0
        if ($out -match 'FAIL:\s+(\d+)') { $fail = [int]$Matches[1] }
        $verdict = if ($fail -eq $m.Expect) { 'OK  ' } else { 'BAD ' }
        if ($fail -ne $m.Expect) { $allGood = $false }
        Write-Host ("{0} ui mutant '{1}' -> FAIL: {2} (expected {3})" -f $verdict, $m.Name, $fail, $m.Expect)
    }
    Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
    Write-Host ('UI MUTANTS: ' + $(if ($allGood) { 'ALL BITE' } else { 'PROBLEM' }))
    return
}

# --- targeted mutants -------------------------------------------------------
# Each reverts ONE decision the resolvers make. The expected fail count is
# exact: a mutant that stays GREEN, or that goes red in more places than named,
# means the suite is no longer pinning what it claims to pin.
$text = [IO.File]::ReadAllText($src)
$tmp  = Join-Path $env:TEMP ('pnb_peopledir_mut_' + $PID)
New-Item -ItemType Directory -Force $tmp | Out-Null

$mutants = @(
    @{ Name = 'email lookup loses the Unity-ID fallback (COI-era addresses whose HR EMAILID differs stop resolving)';
       From = "' WHERE EMAIL = :e1 OR UNITY_ID = :u'";   To = "' WHERE EMAIL = :e1'";   Expect = 1 },
    @{ Name = 'OUC people list no longer restricted to active people';
       From = "`" WHERE ACTIVE = 1 AND KIND = 'person' AND UNITY_ID IS NOT NULL AND (`"";   To = "`" WHERE KIND = 'person' AND UNITY_ID IS NOT NULL AND (`"";   Expect = 1 },
    @{ Name = 'unity batches lose the unity@ncsu.edu EMAIL fallback (people HR gives no Unity ID vanish)';
       From = "`$binds[':m' . `$i] = `$u . '@ncsu.edu';";   To = "`$binds[':m' . `$i] = 'nobody@nowhere.invalid';";   Expect = 1 },   # re-anchored 2026-11-27 (tagfix 1 rewrote the SQL line it used)
    @{ Name = 'an outside address is looked up as its NCSU namesake again (tagfix X6)';
       From = "`$ncsu = (substr(`$email, -9) === '@ncsu.edu');";   To = "`$ncsu = true;";   Expect = 3 },
    @{ Name = 'the OUCS list forgets the primary appointment (a person with no active job would have an empty list)';
       From = "if (`$ouc !== '') `$list[] = `$ouc;";   To = "if (false) `$list[] = `$ouc;";   Expect = 2 }
)

$allGood = $true
foreach ($m in $mutants) {
    if ($text.IndexOf($m.From) -lt 0) { Write-Host ("MUTANT NOT APPLICABLE (anchor missing): " + $m.Name); $allGood = $false; continue }
    $mutated = $text.Replace($m.From, $m.To)
    $file = Join-Path $tmp 'penumbra_directory.php'
    [IO.File]::WriteAllText($file, $mutated)
    $out  = & $php -n $test $file $App 2>&1 | Out-String
    $fail = 0
    if ($out -match 'FAIL:\s+(\d+)') { $fail = [int]$Matches[1] }
    $verdict = if ($fail -eq $m.Expect) { 'OK  ' } else { 'BAD ' }
    if ($fail -ne $m.Expect) { $allGood = $false }
    Write-Host ("{0} mutant '{1}' -> FAIL: {2} (expected {3})" -f $verdict, $m.Name, $fail, $m.Expect)
}
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
Write-Host ('MUTANTS: ' + $(if ($allGood) { 'ALL BITE' } else { 'PROBLEM' }))
