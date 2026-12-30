# =============================================================================
# Run the Tags admin tool tests, people side (penumbra_people_tags.php + tags_admin.php).
#   powershell -File run.ps1                 # normal run, against the LIVE app
#   powershell -File run.ps1 -App <dir>      # against a staged copy
#   powershell -File run.ps1 -Mutant         # three targeted mutants; each MUST
#                                            # go RED with the exact fail count
#                                            # named below
#
# WHAT IS UNDER TEST. The pure half of the tool: the tag-name rule (what an admin
# types -> what CK_PEOPLE_TAG_SHAPE accepts), the pasted-list parser, the SQL
# text of every read and write (the idempotent MERGE that never overwrites, the
# rename that merges, the caps), the usage snippets, the flash wording, and a
# few text pins on the page (CSRF, POST-redirect-GET, commit/rollback, audits).
# Offline, php -n. The page's live behaviour was verified by hand on 2026-09-23.
#
# EXPECTED TAIL: "PASS: N   FAIL: 0" then "RESULT: GREEN" (N = 112 as of 2026-09-25: group accounts + the header colour and member label fixes; six mutants).
#
# UNC .ps1 files are GPO-blocked here ("not digitally signed") - run the body as
# a scriptblock rather than with -File. Never add a bare `exit` for the same
# reason: it would kill the caller.
# =============================================================================
param(
    [string]$App = '\' + '\oitras\c$\inetpub\wwwroot\sponsor_migration\penumbra',
    [switch]$Mutant
)
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false   # (2026-12-29, conscp) read what PHP and Edge print as UTF-8: a new console has code page 437, and there each sign outside ASCII came garbled
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot; if (-not $here) { $here = '\' + '\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\peopletags' }   # empty when run as a scriptblock: never fall back to the caller's cwd (2026-11-28: it pointed at the 2026-11-27 lane B draft copy, so the suite's own test file never ran)
if (-not $here -and $MyInvocation.MyCommand.Path) { $here = Split-Path -Parent $MyInvocation.MyCommand.Path }
if (-not $here) { $here = '\' + '\oitras\d$\Utilities\PHP_penumbra\penumbra_tests\peopletags' }
$php  = '\' + '\oitras\d$\Utilities\PHP_penumbra\php.exe'
$test = Join-Path $here 'test_peopletags.php'
$src  = Join-Path $App 'penumbra_people_tags.php'
$page = Join-Path $App 'tags_admin.php'
if (-not $Mutant) {
    & $php -n $test $src $page
    return
}
# --- targeted mutants -------------------------------------------------------
# Each reverts ONE rule the tool relies on. The expected fail count is exact: a
# mutant that stays GREEN, or that goes red in more places than named, means the
# suite no longer pins what it claims to pin.
$text = [IO.File]::ReadAllText($src)
$tmp  = Join-Path $env:TEMP ('pnb_peopletags_mut_' + $PID)
New-Item -ItemType Directory -Force $tmp | Out-Null
$mutants = @(
    @{ Name = 'names no longer upper-cased (CK_PEOPLE_TAG_SHAPE would reject what the page sends)';
       From = '$t = strtoupper(trim((string)$raw));';   To = '$t = trim((string)$raw);';   Expect = 10 },   # 7 -> 10 (lane B draft, 2026-11-27): the reserved-word pins read the same upper-casing
    @{ Name = 'the add MERGE overwrites an existing membership (value/note/added-by lost on a re-add)';
       From = '" WHEN NOT MATCHED THEN INSERT (EMPLID, TAG, VAL, SOURCE, ADDED_BY, ADDED_AT, NOTE)"';
       To   = '" WHEN MATCHED THEN UPDATE SET T.VAL = :val, T.NOTE = :note WHEN NOT MATCHED THEN INSERT (EMPLID, TAG, VAL, SOURCE, ADDED_BY, ADDED_AT, NOTE)"';   Expect = 2 },
    @{ Name = 'rename loses its collision guard (renaming onto an existing tag would hit the primary key)';
       From = '. " AND EMPLID NOT IN (SELECT EMPLID FROM PENUMBRA_PEOPLE_TAGS WHERE TAG = :newtag)",';   To = ',';   Expect = 2 },
    @{ Name = 'units accept any digit count (a 3-digit code would be stored and match nothing)';
       From = "if (!preg_match('/^(\d{2}|\d{4}|\d{6})$/', `$tok)) {";   To = "if (!preg_match('/^\d{2,6}$/', `$tok)) {";   Expect = 2 },
    @{ Name = 'the account update loses its SOURCE guard (an HR person could be edited from the accounts form)';
       From = '. " DEPT_NAME = :dept, JOB_TITLE = :descr, UPDATED_AT = SYSDATE WHERE EMPLID = :emplid AND SOURCE = ''MANUAL''";';   To = '. " DEPT_NAME = :dept, JOB_TITLE = :descr, UPDATED_AT = SYSDATE WHERE EMPLID = :emplid";';   Expect = 1 },
    @{ Name = 'the members query drops KIND (an account would be labelled like a person again)';
       From = 'P.ACTIVE, P.JOB_TITLE, P.KIND"';   To = 'P.ACTIVE, P.JOB_TITLE"';   Expect = 1 },
    # lane B draft (2026-11-27): one mutant per fix that lives in this library
    @{ Name = 'tagfix 1: a pasted address is cut to its local part again, whatever its domain (jdoe@unc.edu tags NCSU''s jdoe)';
       From = "if (`$at !== false && substr(`$tok, `$at) === '@ncsu.edu' && preg_match('/^[a-z0-9._-]{1,64}`$/', substr(`$tok, 0, `$at))) `$tok = substr(`$tok, 0, `$at);";   To = "if (`$at !== false) `$tok = substr(`$tok, 0, `$at);";   Expect = 3 },   # re-anchored 2026-11-28 (tagfix R9 added the local-part test); 1 -> 3: the R9 paste checks read the same cut
    @{ Name = 'tagfix 7: the name rule takes the empty keyword again (EMPTY could be a tag no condition can ask for)';
       From = "return (`$t !== '' && !penumbraTagIsReserved(`$t)) ? `$t : '';";   To = 'return $t;';   Expect = 2 },
    @{ Name = 'tagfix 4: the merge fill overwrites the surviving value instead of filling an empty one';
       From = '" VAL = COALESCE(VAL, (SELECT O.VAL';   To = '" VAL = ((SELECT O.VAL';   Expect = 1 },
    # (2026-11-28, tagfix R1 / R9)
    # (2026-11-28, tagfix T5 / T20) T5 rewrote the parser by segment: the R1 anchor is gone and this one takes its place
    @{ Name = 'tagfix T5 (was R1): the words beside an address are read as Unity IDs again';
       From = "`$addrSeg = (strpos(`$seg, '@') !== false);";   To = '$addrSeg = false;';   Expect = 13 },
    @{ Name = 'tagfix T5: an address glued to its wrapper is no longer read out of it (John(jdoe@ncsu.edu) is shapeless again)';
       From = "`$seg = preg_replace('/[<(\[]\s*((?:mailto:)?[^<>()\[\]\s@]+@[^<>()\[\]\s]+)\s*[>)\]]/i', ' `$1 ', `$seg);";   To = '$seg = $seg;';   Expect = 2 },
    @{ Name = 'tagfix T20: the usage snippet is the LIKE again (TEAM_1 also finds TEAM11)';
       From = "WHERE INSTR(TAGS, \'|' . `$t . '|\') > 0',";   To = "WHERE TAGS LIKE \'%|' . `$t . '|%\'',";   Expect = 2 },
    @{ Name = 'tagfix R9: a token that fits neither shape is dropped unsaid again';
       From = "if (count(`$info['bad']) < 50 && !in_array(`$tok, `$info['bad'], true)) `$info['bad'][] = `$tok;";   To = '';   Expect = 1 },
    @{ Name = 'tagfix R9: a sentence-ending dot sinks the address again';
       From = "rtrim(`$tok, '.')";   To = '$tok';   Expect = 2 },
    # (2026-12-20, suitefix) tags_admin.php's admin gate as errtheme (ec47f03) left it: Page = the mutant edits the page
    @{ Name = 'errtheme: a signed-in non-admin gets the page again (the gate tests sign-in only)'; Page = $true;
       From = 'if (empty($currentUserKey) || !$isAdmin) {';   To = 'if (empty($currentUserKey)) {';   Expect = 1 },
    @{ Name = 'errtheme: the refusal is drawn and the page goes on (no exit after the card)'; Page = $true;
       From = "    penumbraRefusalAdminTool('Tags', !empty(`$currentUserKey));`n    exit;";   To = "    penumbraRefusalAdminTool('Tags', !empty(`$currentUserKey));";   Expect = 1 }
)
$pageText = [IO.File]::ReadAllText($page)
$allGood = $true
foreach ($m in $mutants) {
    $base = if ($m.Page) { $pageText } else { $text }
    if ($base.IndexOf($m.From) -lt 0) { Write-Host ("MUTANT NOT APPLICABLE (anchor missing): " + $m.Name); $allGood = $false; continue }
    $mutated = $base.Replace($m.From, $m.To)
    if ($m.Page) {
        $pfile = Join-Path $tmp 'tags_admin.php'
        [IO.File]::WriteAllText($pfile, $mutated)
        if (Test-Path (Join-Path $App 'penumbra_refusal.php')) { Copy-Item (Join-Path $App 'penumbra_refusal.php') (Join-Path $tmp 'penumbra_refusal.php') -Force }
        $out  = & $php -n $test $src $pfile 2>&1 | Out-String
    } else {
    $file = Join-Path $tmp 'penumbra_people_tags.php'
    [IO.File]::WriteAllText($file, $mutated)
    $out  = & $php -n $test $file $page 2>&1 | Out-String
    }
    $fail = 0
    if ($out -match 'FAIL:\s+(\d+)') { $fail = [int]$Matches[1] }
    $verdict = if ($fail -eq $m.Expect) { 'OK  ' } else { 'BAD ' }
    if ($fail -ne $m.Expect) { $allGood = $false }
    Write-Host ("{0} mutant '{1}' -> FAIL: {2} (expected {3})" -f $verdict, $m.Name, $fail, $m.Expect)
}
Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
Write-Host ('MUTANTS: ' + $(if ($allGood) { 'ALL BITE' } else { 'PROBLEM' }))
