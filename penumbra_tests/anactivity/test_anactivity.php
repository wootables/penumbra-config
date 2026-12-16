<?php
/**
 * METRICS ACTIVITY SUITE (2026-10-03): Platform Metrics' Activity tab, the
 * toggles reaching the feed at both scopes, and the breadcrumb title.
 *
 *   A. penumbra_an_report_feed($run, null, ...) - every report: the SQL ranks
 *      ROWIDs alone (no CLOB read per table row), the caller's seam sits INSIDE
 *      that ranking, the previews are read for those rows only, and each row
 *      carries its report's short id and title.
 *   B. the report-scope query is BYTE-IDENTICAL to the shipped one before the
 *      change (--orig=<dir>): its rows and SQL are unchanged.
 *   C. analytics_all.php: both feeds wired on the right seams, the toggles
 *      tagged (incl. "not mine"), the Activity tab at both scopes, the
 *      breadcrumb (Analytics > All Reports [> report]; All Reports links up for
 *      admins only).
 *
 *   php -n test_anactivity.php --app=<dir> --orig=<dir> [--control] [--mutant=1|2|3]
 *     --mutant=1  the seam is dropped from the ranking subquery -> A scope RED
 *     --mutant=2  the report column never fills -> A report/title RED
 *     --mutant=3  the report-scope SQL loses a space -> B RED
 */
error_reporting(E_ALL);
set_error_handler(function ($no, $str, $file, $line) { throw new ErrorException($str, 0, $no, $file, $line); });
$opt = array('app' => '', 'orig' => '', 'control' => false, 'mutant' => 0);
foreach (array_slice($argv, 1) as $a) {
    if (strpos($a, '--app=') === 0) $opt['app'] = rtrim(substr($a, 6), '/\\');
    elseif (strpos($a, '--orig=') === 0) $opt['orig'] = rtrim(substr($a, 7), '/\\');
    elseif ($a === '--control') $opt['control'] = true;
    elseif (strpos($a, '--mutant=') === 0) $opt['mutant'] = (int)substr($a, 9);
}
// (2026-12-05) With no arguments it tests LIVE, as every other runner does: --app = the live webroot, --orig = the
// shipped copy this suite keeps (orig_20261003). A bare run used to stop at "required" (a regression run counted the
// suite red), and an --orig of today's tree turns B red: --orig is the BEFORE of the 2026-10-03 change.
if ($opt['app'] === '') $opt['app'] = '\\\\oitras.oit.ncsu.edu\\c$\\inetpub\\wwwroot\\sponsor_migration\\penumbra';
if ($opt['orig'] === '') $opt['orig'] = __DIR__ . DIRECTORY_SEPARATOR . 'orig_20261003';
if (!is_dir($opt['app']) || !is_dir($opt['orig'])) { fwrite(STDERR, "no such folder: --app={$opt['app']} --orig={$opt['orig']}\n"); exit(2); }
echo "app under test: {$opt['app']}\norig: {$opt['orig']}\n";
$APP = $opt['app'];
$PASS = 0; $FAIL = 0;
function ok($c, $l, $g = null) { global $PASS, $FAIL; if ($c) { $PASS++; echo "  ok   $l\n"; } else { $FAIL++; echo "  FAIL $l" . ($g !== null ? ' (got: ' . (is_string($g) ? $g : json_encode($g)) . ')' : '') . "\n"; } }
function section($s) { echo "\n== $s\n"; }
function lift($src, $names) {
    $t = token_get_all($src); $n = count($t); $out = ''; $found = array();
    for ($i = 0; $i < $n; $i++) {
        if (!is_array($t[$i]) || $t[$i][0] !== T_FUNCTION) continue;
        $j = $i + 1;
        while ($j < $n && ((is_array($t[$j]) && $t[$j][0] === T_WHITESPACE) || (!is_array($t[$j]) && $t[$j] === '&'))) $j++;
        if ($j >= $n || !is_array($t[$j]) || $t[$j][0] !== T_STRING) continue;
        $fname = $t[$j][1];
        if (!in_array($fname, $names, true) || in_array($fname, $found, true)) continue;
        $depth = 0; $started = false; $buf = '';
        for ($k = $i; $k < $n; $k++) {
            $tok = $t[$k];
            if (is_array($tok)) { if ($tok[0] === T_CURLY_OPEN || $tok[0] === T_DOLLAR_OPEN_CURLY_BRACES) { $depth++; $started = true; } $buf .= $tok[1]; }
            else { if ($tok === '{') { $depth++; $started = true; } elseif ($tok === '}') { $depth--; } $buf .= $tok; }
            if ($started && $depth === 0) break;
        }
        $out .= "if (!function_exists('$fname')) {\n$buf\n}\n"; $found[] = $fname;
    }
    $missing = array_diff($names, $found);
    if ($missing) { fwrite(STDERR, "MISSING from source: " . implode(', ', $missing) . "\n"); exit(2); }
    return $out;
}
function patch_once($hay, $from, $to, $label) { $c = substr_count($hay, $from); if ($c !== 1) { fwrite(STDERR, "patch '$label' anchor matched $c times\n"); exit(2); } return str_replace($from, $to, $hay); }
if (!function_exists('mb_strlen')) { function mb_strlen($s) { return (int)preg_match_all('/./us', (string)$s); } }
if (!function_exists('mb_substr')) { function mb_substr($s, $a, $n = null) { preg_match_all('/./us', $s, $m); return implode('', array_slice($m[0], $a, $n)); } }

$dbHelpers = lift(file_get_contents($APP . '/db_connection.php'), array('penumbraErrorActions', 'penumbraClientErrorIsBenign', 'penumbraBenignClientErrorPattern'));
eval("?><?php\n" . $dbHelpers);
$health = lift(file_get_contents($APP . '/penumbra_health.php'), array('penumbra_failure_notice_cols', 'penumbra_failure_notice_text', 'penumbra_failure_notice'));
eval("?><?php\n" . $health);

$shSrc = file_get_contents($APP . '/analytics_shared.php');
$feedSrc = lift($shSrc, array('penumbra_an_report_feed', 'penumbra_an_feed_family'));
if ($opt['mutant'] === 1) { $feedSrc = patch_once($feedSrc, 'WHERE 1=1 $scopeSql', 'WHERE 1=1', 'mutant1'); }
if ($opt['mutant'] === 2) { $feedSrc = patch_once($feedSrc, "\$row['report'] = (isset(\$r['RSHORT'])", "\$row['report'] = (false && isset(\$r['RSHORT'])", 'mutant2'); }
if ($opt['mutant'] === 3) { $feedSrc = patch_once($feedSrc, 'FROM PENUMBRA_AUDIT WHERE REPORT_ID = :rid $scopeSql', 'FROM PENUMBRA_AUDIT WHERE REPORT_ID = :rid  $scopeSql', 'mutant3'); }
eval("?><?php\n" . $feedSrc);
// The shipped builder from before the change, renamed, for B.
$origFeed = lift(file_get_contents($opt['orig'] . '/analytics_shared.php'), array('penumbra_an_report_feed'));
$origFeed = patch_once($origFeed, 'function penumbra_an_report_feed(', 'function orig_an_report_feed(', 'rename');
$origFeed = str_replace("function_exists('penumbra_an_report_feed')", "function_exists('orig_an_report_feed')", $origFeed);
eval("?><?php\n" . $origFeed);

$cap = array('sql' => '', 'binds' => null);
$rowsFor = function ($all) {
    $base = array('TS' => '2026-10-03 14:00:00', 'USER_ID' => 'jdoe', 'ACTION' => 'OPEN', 'SD' => '{"ip_address":"10.0.0.1"}', 'AF' => null, 'BF' => null, 'BLEN' => null, 'ALEN' => null,
                  'N_STATE' => null, 'N_TO' => null, 'N_BCC' => null, 'N_ON' => null, 'N_SPEC' => null, 'N_OWNER' => null);
    $r1 = $base; $r2 = $base; $r2['USER_ID'] = 'SCHEDULER'; $r2['ACTION'] = 'SCHEDULE_FAIL'; $r2['SD'] = '{"message":"ORA-00942"}'; $r2['N_STATE'] = 'sent'; $r2['N_TO'] = 'jdoe@ncsu.edu';
    if ($all) { $r1['RSHORT'] = 'awdunit'; $r1['RTITLE'] = 'Awards by Unit'; $r2['RSHORT'] = null; $r2['RTITLE'] = null; }
    return array($r1, $r2);
};
$mkRun = function ($all) use (&$cap, $rowsFor) { return function ($sql, $binds) use (&$cap, $rowsFor, $all) { $cap = array('sql' => $sql, 'binds' => $binds); return $rowsFor($all); }; };

// ---------------------------------------------------------------------------
section('A. every report (rid = null)');
$seam = ' AND (USER_ID IS NULL OR USER_ID NOT IN (:ex0)) AND UPPER(USER_ID) = UPPER(:usearch)';
$binds = array(':ex0' => 'ME', ':usearch' => 'jdoe');
$fa = penumbra_an_report_feed($mkRun(true), null, $seam, $binds, 200, 'test', true);
$sql = preg_replace('/\s+/', ' ', $cap['sql']);
ok(strpos($sql, 'WHERE a.ROWID IN (SELECT rid FROM (SELECT ROWID AS rid FROM PENUMBRA_AUDIT WHERE 1=1 AND (USER_ID IS NULL OR USER_ID NOT IN (:ex0)) AND UPPER(USER_ID) = UPPER(:usearch) ORDER BY TIMESTAMP DESC FETCH FIRST 200 ROWS ONLY))') !== false,
   'the seam (toggles, user...) sits INSIDE the ranking, which picks ROWIDs only', $sql);
ok(strpos($sql, 'LEFT JOIN PENUMBRA_REPORTS r ON r.ID = a.REPORT_ID') !== false && strpos($sql, 'TRIM(r.SHORT_ID) AS RSHORT, r.TITLE AS RTITLE') !== false, 'each row is joined to its report (left: a row with no report survives)');
ok(strpos($sql, 'ORDER BY a.TIMESTAMP DESC') !== false, 'newest first');
ok(preg_match('/SUBSTR\(a\.SOURCE_DATA, 1, 2000\)/', $sql) === 1 && strpos($sql, "JSON_VALUE(a.SOURCE_DATA, '\$.notice.state') AS N_STATE") !== false, 'the outer read is aliased (previews and the notice columns)');
ok(preg_match('/SELECT ROWID AS rid FROM PENUMBRA_AUDIT WHERE[^)]*SUBSTR/', $sql) === 0, 'no CLOB function in the ranking');
ok(strpos($sql, ':rid') === false && $cap['binds'] === $binds, 'no :rid, and exactly the seam\'s binds (an unused bind is ORA-01036)', $cap['binds']);
ok(isset($fa[0]['report']) && $fa[0]['report'] === 'awdunit' && $fa[0]['title'] === 'Awards by Unit', 'a row carries its report short id and title', $fa[0]);
ok(isset($fa[1]['report']) && $fa[1]['report'] === '' && $fa[1]['title'] === '', 'a row with no report: empty, not null');
ok(isset($fa[1]['meta']) && strpos($fa[1]['meta'], 'Notice emailed to jdoe@ncsu.edu') !== false, 'the failure notice still rides along', $fa[1]['meta'] ?? null);

section('B. the report scope is unchanged (but for the audit id, 2026-10-03)');
$fs = penumbra_an_report_feed($mkRun(false), 42, $seam, $binds, 200, 'test', true); $sNew = $cap;
$fo = orig_an_report_feed($mkRun(false), 42, $seam, $binds, 200, 'test', true);   $sOld = $cap;
// The one deliberate change since the 2026-10-03 orig: the row's own id (ID AS AID),
// for the Detail cell's Version History link.
ok($sNew['sql'] === str_replace(array("AS TS, USER_ID, ACTION,", "TO_CHAR(SUBSTR(SOURCE_DATA, 1, 2000)) AS SD,"),
                                array("AS TS, ID AS AID, USER_ID, ACTION,", "TO_CHAR(SUBSTR(SOURCE_DATA, 1, 2000)) AS SD,\n                    JSON_VALUE(SOURCE_DATA, '\$.task_id') AS SD_TASK,"), $sOld['sql']),
   'the report-scope SQL is the shipped one plus ID AS AID and the task id (JSON_VALUE), nothing else', substr($sNew['sql'], 0, 300));
ok($sNew['binds'] === $sOld['binds'], 'with the same binds');
$strip = function ($rows) { return array_map(function ($r) { unset($r['aid'], $r['taskId']); return $r; }, $rows); };
ok($strip($fs) === $fo, 'and the same rows out but for aid / taskId (no report/title keys added at report scope)');

section('D. Activity rows link to where their thing lives (2026-10-03)');
$lk = array(
    array('TS' => '2026-10-03 10:00:00', 'AID' => 9001, 'USER_ID' => 'jdoe', 'ACTION' => 'UPDATE', 'SD' => '{}', 'AF' => null, 'BF' => null, 'BLEN' => 100, 'ALEN' => 140),
    array('TS' => '2026-10-03 09:00:00', 'AID' => 9002, 'USER_ID' => 'SCHEDULER', 'ACTION' => 'SCHEDULE_RUN_FAIL', 'SD' => '{"message":"ORA-1","task_id":441}', 'AF' => null, 'BF' => null, 'BLEN' => null, 'ALEN' => null),
    array('TS' => '2026-10-03 08:00:00', 'AID' => 9003, 'USER_ID' => 'jdoe', 'ACTION' => 'SCHEDULE_UPDATE', 'SD' => '{}', 'AF' => '{"task_type":"EMAIL","task_id":"77","subject":"S"}', 'BF' => null, 'BLEN' => null, 'ALEN' => null),
    array('TS' => '2026-10-03 07:00:00', 'AID' => 9004, 'USER_ID' => 'jdoe', 'ACTION' => 'SCHEDULE_DELETE', 'SD' => '{}', 'AF' => null, 'BF' => '{"ID":"78","TASK_TYPE":"SNAPSHOT"}', 'BLEN' => null, 'ALEN' => null),
    array('TS' => '2026-10-03 06:00:00', 'AID' => 9005, 'USER_ID' => 'SCHEDULER', 'ACTION' => 'SCHEDULE_RUN_OK', 'SD' => '{"message":"ok","task_id":"x; drop"}', 'AF' => null, 'BF' => null, 'BLEN' => null, 'ALEN' => null),
    // A run whose payload outgrew the 2000-char SD preview: the JSON is cut off mid-way,
    // so only the database's JSON_VALUE (SD_TASK) knows the task (live: 38 of 38 run rows).
    array('TS' => '2026-10-03 05:00:00', 'AID' => 9006, 'USER_ID' => 'SCHEDULER', 'ACTION' => 'SCHEDULE_RUN_OK', 'SD' => '{"message":"Dumped 4,000 rows","db_dump":{"destination":"X","last_statement":"INSERT INTO', 'SD_TASK' => '512', 'AF' => null, 'BF' => null, 'BLEN' => null, 'ALEN' => null),
);
$lr = penumbra_an_report_feed(function ($s, $b) use ($lk) { return $lk; }, 42, '', array(), 200, 'test', true);
ok($lr[0]['aid'] === 9001, 'every row carries its audit id (UPDATE -> 9001)', $lr[0]);
ok($lr[1]['taskId'] === '441', 'a run row\'s task comes from the runner\'s context in SOURCE_DATA', $lr[1]);
ok($lr[2]['taskId'] === '77', 'a task edit\'s from AFTER', $lr[2]);
ok($lr[3]['taskId'] === '78', 'a task delete\'s from BEFORE (row-shaped ID key)', $lr[3]);
ok($lr[4]['taskId'] === '', 'a non-numeric task id is dropped (it goes into a URL)', $lr[4]);
ok($lr[5]['taskId'] === '512', 'a run row whose SD preview is truncated still finds its task (JSON_VALUE)', $lr[5]);
$allL = file_get_contents($APP . '/analytics_all.php');
ok(strpos($allL, "in_array(\$f['action'], array('UPDATE', 'ROLLBACK'), true) && !empty(\$f['aid'])") !== false
   && strpos($allL, "http_build_query(array('id' => \$fSid, 'vh' => '1', 'ver' => (int)\$f['aid']))") !== false, 'UPDATE / ROLLBACK -> index.php?id=..&vh=1&ver=<audit id> (main.js\'s Version History deep link)');
ok(strpos($allL, "strpos((string)\$f['action'], 'SCHEDULE_') === 0") !== false && strpos($allL, "\$fQ = array('id' => \$fSid, 'openScheduler' => '1');") !== false
   && strpos($allL, "if (!empty(\$f['taskId'])) \$fQ['schedTaskId'] = \$f['taskId'];") !== false, 'SCHEDULE_* -> index.php?id=..&openScheduler=1[&schedTaskId=] (main.js\'s Scheduler deep link)');
ok(strpos($allL, "\$fSid = \$anReportScope ? trim((string)\$anScope['row']['SHORT_ID']) : (isset(\$f['report']) ? (string)\$f['report'] : '');") !== false && strpos($allL, "if (\$fSid !== '' && in_array(") !== false, 'the report page: the scoped report, or at Platform the row\'s own; none = no link');
ok(substr_count($allL, 'class="an-row-link" href="\' . htmlspecialchars(') === 2 && substr_count($allL, '" target="_blank" rel="noopener" title="Open this report&rsquo;s') === 2, 'both links escaped, new tab, noopener');

section('C. analytics_all.php wiring');
$all = file_get_contents($APP . '/analytics_all.php');
ok(strpos($all, "\$anFeed = penumbra_an_report_feed(\$run, \$anRid, (\$anRepSeam === '' ? '' : ' ' . \$anRepSeam) . \" \$timeFilter \$whenFilter\", \$anRepBinds,") !== false, 'report scope: the cards\' seam (the toggles reach the feed - Hide my own views) + the date range and weekday/hour scope (2026-10-03)');
// (2026-11-29) metricsweep2 5014062 (2026-11-17) put $anMachOpenSql (machine accounts' OPEN rows are not views) first on the seam.
ok(strpos($all, "\$anRepSeam  = trim(\$anMachOpenSql . ' ' . \$exclSql . ' ' . \$userFilter);") !== false, '... and that seam carries $exclSql, which carries the current user under Hide my own views');
ok(strpos($all, "if (\$excludeMe && (string)\$currentUserKey !== '') { \$exclNames[] = \$currentUserKey; }") !== false, '... (the toggle puts the current user on the list)');
// (2026-11-29) $sysSql left off the Platform feed by 3e281b1 (2026-11-14, the user's call: system placeholders under a Tools
// chip, comment at the call); $anMachOpenSql added by metricsweep2 5014062 (2026-11-17).
ok(strpos($all, "penumbra_an_report_feed(\$run, null, \" \$anMachOpenSql \$exclSql \$userFilter \$reportFilter \$timeFilter \$whenFilter\",\n            array_merge(\$exclBinds, \$userBinds, \$oucBinds, \$reportBinds),") !== false, 'Platform: every report on its seam + the date range and weekday/hour scope, with exactly its binds (the range is bind-free)');
ok(strpos($all, "<span class=\"feed-range\"><?php echo htmlspecialchars(\$rangeLabelShort); ?></span>") !== false, 'the Activity heading prints the date range it answers to');
ok(strpos($all, "'No activity on this report in this date range.' : 'No activity in this date range under these filters.'") !== false, 'and an empty list says it is the date range');
ok(strpos($all, 'if (!$anCalMode && $anCanSeePeople) {') !== false, 'never in calendar mode, people tier only');
// "window" -> "date range" in what a reader sees (2026-10-03, the user's call).
$shAll = file_get_contents($APP . '/analytics_shared.php');
ok(strpos($all, "                    Compare to another date range\n") !== false && strpos($all, 'Compare to another window') === false, 'the compare checkbox says "Compare to another date range"');
ok(substr_count($all, 'with this date range and filters') === 10 && substr_count($all, 'with this window and filters') === 0, 'every "open with this date range and filters" tooltip (10 - one more on the Tables tab, 2026-10-14) - none still says window');
ok(substr_count($all, 'in this window') + substr_count($shAll, 'in this window') === 0, 'no "in this window" empty state or tooltip left (both files)');
ok(strpos($all, 'aligned to each window&rsquo;s last day') === false && strpos($all, 'comparison window returns') === false && strpos($all, 'selected window are counted') === false && strpos($all, 'in the window we track') === false, 'nor the four other phrasings');
ok(substr_count($all, '<?php if (!$anCalMode): /* Recent activity (E3b-2)') === 2, 'the tab button and its panel at both scopes, not in calendar mode');
ok(strpos($all, "<?php if (!\$anReportScope): ?>\n                        <th scope=\"col\" style=\"width:120px;\" data-sortable>Report") !== false, 'Platform\'s feed has a Report column');
ok(strpos($all, "if (\$excludeMe)         \$ftExcl[] = 'not mine';") !== false, 'Hide my own views is tagged');
ok(strpos($all, "\$machineAccounts = array('DEV_API', 'SCHEDULER', 'PEOPLE_SYNC', 'DB_BACKUP', 'VERIFY_CHECK');") !== false, 'Hide automation covers the nightly directory job (PEOPLE_SYNC, 2026-10-03) and the nightly table backup (DB_BACKUP, 2026-11-02)');
ok(strpos($all, 'Hide the DEV_API, SCHEDULER, PEOPLE_SYNC, DB_BACKUP and VERIFY_CHECK machine accounts') !== false, 'and its tooltip names DB_BACKUP');
ok(strpos($all, '<h2 class="an-crumbs"><span class="an-crumb">Analytics</span><span class="an-crumb-sep" aria-hidden="true">&rsaquo;</span><span class="an-crumb-here" aria-current="page">All Reports</span></h2>') !== false, 'Platform title: Analytics > All Reports');
ok(strpos($all, 'Analytics - all reports') === false, 'the old dash title is gone');
ok(preg_match('/<\?php if \(\$isAdmin\): \?><a class="an-crumb" href="<\?php echo htmlspecialchars\(\$anUpHref\); \?>" title="Back up to Platform Metrics[^\n]*?>All Reports<\/a>/', $all) === 1, 'report title: All Reports links up to Platform (with its filters), admins only');
ok(strpos($all, 'title="Open this report" aria-current="page">') !== false, 'the report itself is the current crumb and still opens the report');
ok(strpos($all, "\xE2\x80\x94") === false || substr_count($all, "\xE2\x80\x94") === substr_count(file_get_contents($opt['orig'] . '/analytics_all.php'), "\xE2\x80\x94"), 'no new em-dashes');

if ($opt['control']) { section('control'); ok(false, 'control: a deliberately false assertion (must FAIL)'); }
echo "\nSUMMARY  pass=$PASS  fail=$FAIL\n";
exit($FAIL ? 1 : 0);
