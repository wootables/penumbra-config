<?php
// homefast, the server half (run.py drives it): the home page's own code before and after 2026-12-15, over the same made-up log.
//   S1  old and new page agree, figure for figure and byte for byte, for an admin and a viewer, on random logs built around every
//       edge of the rule: 10 minutes sharp and a microsecond either side, the same instant, a dashboard tile's pull, the first and
//       last day of each window, machine accounts, placeholders, no person, no report, a list of more than 30 reports
//   S3+ what it costs: how often the audit table is read, and one sign-on;  S9+ what a failed read leaves standing
//   S17+ the email schedules' long texts, read as slices: every length around the edge of a slice, an accent, an emoji across the edge
//   L1+ the repository's list: its reports' schedules (get_server_reports.php), the old read and the new over the same schedules
//   php -n -d extension_dir=... -d extension=pdo_sqlite test.php --new <index.php> --old <index.php before> --db <db_connection.php>
//       --list <get_server_reports.php> --oldlist <that before> --themes <themes_config.php> [--rounds N] [--seed N] [--page <file the browser half opens>]
require __DIR__ . '/landing.php';
ini_set('memory_limit', '1500M');
$o = getopt('', array('new:', 'old:', 'rounds:', 'seed:', 'page:', 'themes:', 'db:', 'list:', 'oldlist:'));
$new = str_replace("\r\n", "\n", (string)file_get_contents($o['new'])); $old = str_replace("\r\n", "\n", (string)file_get_contents($o['old']));
$dbSrc = str_replace("\r\n", "\n", (string)file_get_contents(isset($o['db']) ? $o['db'] : dirname($o['new']) . '/db_connection.php'));
foreach (array('penumbraClobSlicesSql', 'penumbraClobJoin') as $f) if (strpos($dbSrc, 'function ' . $f . '(') !== false) eval(hf_lift($dbSrc, $f));
$pass = 0; $bad = array();
function ck($id, $ok, $note = '') { global $pass, $bad; if ($ok) $pass++; else $bad[] = $id; echo ($ok ? '  ok   ' : '  FAIL ') . $id . ($note !== '' ? ' | ' . $note : '') . "\n"; }
mt_srand(isset($o['seed']) ? (int)$o['seed'] : 1215);
$GLOBALS['HF_NOW'] = time() * 1000000;
$src = function ($k) { return $k === 1 ? '{"ip_address":"x","message":"via dashboard d1"}' : ($k === 3 ? null : ($k === 4 ? '{"ip_address":"x","message":"via the dashboard"}' : '{"ip_address":"x"}')); };

$reports = array(1 => 'alpha', 2 => 'beta', 3 => 'gamma', 8 => '__HOME__', 9 => 'penumbra_log', 10 => '__HEALTH__ ');
for ($i = 20; $i < 60; $i++) $reports[$i] = 'rep-' . $i;
/** A schedule's options, $n UTF-16 units long, the person at the very end: one lost character shows. $kind 1 = an accent in it, 2 / 3 = an emoji across the edge of the first / second slice. */
function options_text($n, $kind, $mine) {
    $head = '{"subscriptions_enabled":true,"note":"'; $tail = '","subscribers":[{"uid":"' . ($mine ? 'me1' : 'zz9') . '","email":"x@example.edu"}]}';
    $fill = max(4, $n - strlen($head . $tail)); $x = str_repeat('x', $fill);
    if ($kind === 1) $x = "\u{E9}" . substr($x, 1);
    if ($kind > 1) { $at = ($kind - 1) * 1330 - strlen($head) - 1; if ($at + 2 <= $fill) $x = substr($x, 0, $at) . "\u{1F600}" . substr($x, $at + 2); }
    return $head . $x . $tail;
}
function recipients_text($n, $mine) { $tail = $mine ? 'me1@example.edu' : 'someone@example.edu'; return $n <= strlen($tail) + 2 ? $tail : str_repeat('x', $n - strlen($tail) - 2) . ', ' . $tail; }
/** one made-up database */
function fill($db, $reports, $src, $n) {
    $now = $GLOBALS['HF_NOW']; $mid = intdiv($now, HF_DAY) * HF_DAY;
    foreach (array('PENUMBRA_AUDIT', 'PENUMBRA_REPORTS', 'PENUMBRA_REPORT_TAGS', 'PENUMBRA_SCHEDULED_TASKS') as $t) $db->exec('DELETE FROM ' . $t);
    $db->beginTransaction();
    $ir = $db->prepare('INSERT INTO PENUMBRA_REPORTS VALUES (?,?,?,?,?,?,?)'); $it = $db->prepare('INSERT INTO PENUMBRA_REPORT_TAGS VALUES (?,?)');
    foreach ($reports as $id => $sid) {
        $made = $now - mt_rand(0, 1) * mt_rand(0, 12 * 86400) * 1000000 - mt_rand(0, 1) * 90 * HF_DAY;
        $ir->execute(array($id, $sid, mt_rand(0, 5) ? 'Title ' . ($id % 7) . ' & <b>bold</b> ' . $id : 'Same title', mt_rand(0, 3) ? 'own' . $id : 'ME1 ', '{"query":"x"}', $made, mt_rand(0, 4) ? $made + mt_rand(0, 40 * 86400) * 1000000 : null));
        for ($k = mt_rand(0, 3); $k > 0; $k--) $it->execute(array($id, 'TAG' . $k . ($id % 3)));
    }
    $users = array('me1', 'me1', 'u2', 'u3', 'u4', null, 'SCHEDULER', 'DEV_API'); $reps = array_merge(array(1, 1, 2, 3, 8, 9, 10, 77, null), range(20, 59));
    $edges = array($mid - 29 * HF_DAY, $now - 30 * HF_DAY, $mid - 59 * HF_DAY, $mid - 59 * HF_DAY - HF_MIN10, $now - HF_MIN10, $mid - 30 * HF_DAY);
    $ins = $db->prepare('INSERT INTO PENUMBRA_AUDIT VALUES (?,?,?,?,?)'); $c = 0;
    while ($c < $n) {
        $t = mt_rand(0, 3) ? $edges[mt_rand(0, 5)] + mt_rand(-1500, 1500) * 1000000 : $now - mt_rand(0, 120 * 86400) * 1000000;
        $u = $users[mt_rand(0, 7)]; $r = $reps[mt_rand(0, count($reps) - 1)];
        for ($m = mt_rand(1, 6); $m > 0; $m--) {
            $k = array(0, 0, 0, 1, 1, 2, 3, 4)[mt_rand(0, 7)];
            $ins->execute(array(mt_rand(0, 9) ? $u : $users[mt_rand(0, 7)], mt_rand(0, 9) ? $r : $reps[mt_rand(0, count($reps) - 1)], min($t, $now), $k === 2 ? array('UPDATE', 'SCHEDULE_FAIL', 'SCHEDULE_NOAUTH')[mt_rand(0, 2)] : 'OPEN', $src($k))); $c++;
            $step = array(0, 1, 1000000, HF_MIN10 - 1, HF_MIN10, HF_MIN10 + 1, HF_MIN10 + 1000000, 200000000, 2000000000); $t += $step[mt_rand(0, 8)];
        }
    }
    $ix = $db->prepare('INSERT INTO PENUMBRA_SCHEDULED_TASKS VALUES (?,?,?,?,?,?,?,?,?)');
    for ($i = 1; $i <= 6; $i++) $ix->execute(array($i, 'alpha', 'EMAIL', $i % 3 ? 1 : 0, 'Subject ' . $i, '0 9 * * 1-5', recipients_text(array(0, 0, 900, 1330, 1331, 5000)[mt_rand(0, 5)], $i % 2 === 1),
                                                               options_text(array(0, 900, 1330, 1331, 2661, 3990, 3991, 9000)[mt_rand(0, 7)], mt_rand(0, 3), mt_rand(0, 1) === 1), $now + $i * HF_DAY));
    $db->commit();
}
// What both pages must agree on. An old viewer's page held the whole band's figures and drew none of them; the new one reads the one it shows.
$view = function ($r, $isAdmin) {
    $k = $r['kpi']; if (is_array($k)) { foreach ($k as $a => $v) $k[$a] = (int)$v; ksort($k); }
    $html = preg_replace('/<!-- Server time.*?-->\s*/s', '', $r['html']); $html = preg_replace('/<small>\(by title, ID, owner.*?<\/small>/s', '', $html); $html = preg_replace('/\s+/', ' ', $html);
    // rows opened in the same second have no order of their own: compare them sorted within it
    $rec = $r['recent']; usort($rec, function ($a, $b) { return strcmp($b['LAST_OPENED'] . $b['SHORT_ID'], $a['LAST_OPENED'] . $a['SHORT_ID']); });
    $out = array('mine' => $k ? $k['MY_OPENS_30D'] : null, 'recent' => $rec, 'updated' => count($r['updated']), 'deliveries' => $r['deliveries'], 'new' => $r['new'], 'errors' => count($r['errors']), 'error' => $r['error']);
    if ($isAdmin) $out += array('kpi' => $k, 'hours' => $r['hours'], 'days' => $r['days'], 'peak' => $r['peak'], 'delta' => $r['delta']);
    return array($out, $html);
};

$db = hf_db(); $conn = new HfConnection($db);
$rounds = isset($o['rounds']) ? (int)$o['rounds'] : 60; $diff = 0; $first = ''; $sum = array('views' => 0, 'mine' => 0, 'recent' => 0, 'updated' => 0, 'deliveries' => 0, 'new' => 0, 'errors' => 0, 'html' => 0, 'full' => 0); $audit = array();
for ($i = 0; $i < $rounds; $i++) {
    fill($db, $reports, $src, $i % 6 === 0 ? mt_rand(0, 5) : ($i % 6 === 1 ? 2500 : mt_rand(60, 400)));   // 2,500: more reports opened than the list holds
    foreach (array(true, false) as $adm) {
        $a = hf_landing($old, 'me1', $adm, $conn); $b = hf_landing($new, 'me1', $adm, $conn);
        list($va, $ha) = $view($a, $adm); list($vb, $hb) = $view($b, $adm);
        if (count($a['recent']) === 30) {   // a full list: where its last second is shared, either report may have made the cut
            $sum['full']++; $cut = $a['recent'][29]['LAST_OPENED']; $keep = function ($r) use ($cut) { return $r['LAST_OPENED'] !== $cut; };
            $va['recent'] = array_values(array_filter($va['recent'], $keep)); $vb['recent'] = array_values(array_filter($vb['recent'], $keep));
            if (count($b['recent']) === 30 && $b['recent'][29]['LAST_OPENED'] === $cut && $a['recent'][29]['SHORT_ID'] !== $b['recent'][29]['SHORT_ID']) { unset($va['updated'], $vb['updated']); $ha = $hb; }
        }
        if ($va !== $vb) { $diff++; if ($first === '') foreach ($va as $k => $x) if ($x !== $vb[$k]) $first .= "round $i " . ($adm ? 'admin' : 'viewer') . " $k: old " . substr(json_encode($x), 0, 300) . ' new ' . substr(json_encode($vb[$k]), 0, 300) . "\n"; }
        $stable = count(array_unique(array_column($a['recent'], 'LAST_OPENED'))) === count($a['recent']);   // same second: either order is right, so the html may differ
        if ($stable && $ha === $hb) $sum['html']++; elseif ($stable && $first === '') { for ($z = 0; $z < strlen($ha) && isset($hb[$z]) && $ha[$z] === $hb[$z]; $z++); $first = "round $i html: ..." . substr($ha, max(0, $z - 80), 200) . "\n   new: ..." . substr($hb, max(0, $z - 80), 200) . "\n"; $diff++; }
        if ($adm) { $sum['views'] += $vb['kpi']['VIEWS_30D']; $sum['new'] += count($vb['new']); $sum['errors'] += $vb['errors']; }
        $sum['mine'] += $vb['mine']; $sum['recent'] += count($vb['recent']); $sum['updated'] += $vb['updated']; $sum['deliveries'] += count($vb['deliveries']);
        $cnt = function ($r) { $n = 0; foreach ($r['log'] as $s) $n += preg_match_all('/\bFROM PENUMBRA_AUDIT\b/', $s); return $n; };
        $audit[($adm ? 'admin' : 'viewer')] = array($cnt($a), $cnt($b), count($a['log']), count($b['log']), $a['calls'], $b['calls']);
    }
}
echo $first;
ck('S1 old and new agree', $diff === 0, "$rounds rounds, admin and viewer; " . json_encode($sum));
ck('S2 the rounds held something to disagree on', $sum['views'] > 5 * $rounds && $sum['mine'] > 3 * $rounds && $sum['recent'] > 5 * $rounds && $sum['updated'] > 2 * $rounds && $sum['deliveries'] > 3 * $rounds && $sum['new'] > 5 * $rounds && $sum['errors'] > $rounds && $sum['html'] > $rounds / 3 && $sum['full'] >= $rounds / 6);
ck('S3 admin: the pulse is one read of the log', $audit['admin'][1] === 3, 'reads of the audit table, old ' . $audit['admin'][0] . ', new ' . $audit['admin'][1] . ' (last opened, pulse, task errors); statements ' . $audit['admin'][2] . ' / ' . $audit['admin'][3]);
ck('S4 viewer: two reads, their own rows only', $audit['viewer'][1] === 2, 'old ' . $audit['viewer'][0] . ', new ' . $audit['viewer'][1]);
$b = hf_landing($new, 'me1', false, $conn); $own = array_values(array_filter($b['log'], function ($s) { return strpos($s, 'GROUPING_ID') !== false; }));
ck('S5 viewer: the statement is cut to that person', count($own) === 1 && strpos($own[0], "AND USER_ID = 'me1' AND (REPORT_ID IS NULL") !== false && !preg_match('/ACTIVE_REPORTS/', implode(' ', $b['log'])));
ck('S6 one sign-on: the session is shared before the visit is recorded, and no other look-up', $audit['admin'][5] === array('connect', 'one session', 'visit'), json_encode($audit['admin'][5]) . ', old ' . json_encode($audit['admin'][4]));
$a = hf_landing($new, 'me1', true, $conn);
$steps = 'visit \d+, last opened \d+, pulse \d+, email \d+, new reports and task errors \d+, health \d+ -->/';
$GLOBALS['HF_SIGNON'] = 108; $a2 = hf_landing($new, 'me1', true, $conn); unset($GLOBALS['HF_SIGNON']);
ck('S7 admin: the source says where the time went, the sign-on where it was made', preg_match('/<!-- Server time for this page, in ms: page head \d+ \(Oracle sign-on 108\), ' . $steps, $a2['html']) === 1
    && preg_match('/<!-- Server time for this page, in ms: page head \d+, Oracle sign-on \d+, ' . $steps, $a['html']) === 1
    && preg_match("/\\\$pnbVocT = microtime\(true\);\s+\\\$pnbVocConn = getConnectionForTable\('DUAL'\);\s+\\\$pnbSignOnMs = \(int\)round\(\(microtime\(true\) - \\\$pnbVocT\) \* 1000\);/", $new) === 1, preg_match('/in ms: (.*?) -->/', $a2['html'], $m) ? $m[1] : 'none');
ck('S8 viewer: it does not', strpos($b['html'], 'Server time') === false && strpos($b['html'], 'pnl-band') === false);
// the pulse fails: only the pulse is missing
$land = function ($adm) use ($new, $conn) {   // a warning inside the page counts as a failure of the check, not of the suite
    try { return hf_landing($new, 'me1', $adm, $conn); }
    catch (Throwable $e) { echo '       (the page itself broke: ' . $e->getMessage() . ")\n"; return array_fill_keys(array('error', 'kpi', 'recent', 'new', 'errors', 'health', 'days'), null) + array('hours' => array(), 'deliveries' => array(), 'html' => ''); }
};
$conn->fail = '/GROUPING_ID/'; ini_set('error_log', sys_get_temp_dir() . '/homefast_err.log');
$f = $land(true);
ck('S9 a failed pulse: the notice, no band, and all the rest as before', $f['error'] === true && $f['kpi'] === null && strpos($f['html'], 'pnl-band') === false && strpos($f['html'], 'Live activity data could not be loaded') !== false
    && $f['recent'] === $a['recent'] && $f['deliveries'] === $a['deliveries'] && count($f['deliveries']) > 0 && $f['new'] === $a['new'] && $f['errors'] === $a['errors'] && is_array($f['health']));
$f = $land(false);
ck('S10 a viewer is not told about a figure they barely see', $f['error'] === false && strpos($f['html'], 'could not be loaded') === false && $f['recent'] === $b['recent'] && count($f['deliveries']) > 0);
$conn->fail = '/ACTIVE_REPORTS/'; $f = $land(true);
ck('S11 the report count failing hides the band whole, never half a band', $f['error'] === true && $f['kpi'] === null && $f['days'] === array() && array_sum($f['hours']) === 0);
$conn->fail = '/LAST_OPENED/'; $f = $land(true);
ck('S12 no database answer at all: the notice, as before', $f['error'] === true && $f['recent'] === array());
$conn->fail = ''; @unlink(sys_get_temp_dir() . '/homefast_err.log');

// ---------------------------------------------------------------- one sign-on: db_connection.php's own functions over stand-ins for the OCI8 ones
$signOns = array(); $ieprd_db_user = 'u'; $ieprd_db_pass = 'p';
function oci_connect($u, $p, $db, $cs) { $GLOBALS['signOns'][] = "$db $cs"; $h = new stdClass; $h->own = true; return $h; }
function oci_parse($c, $sql) { $GLOBALS['signOns'][] = $sql; return 's'; }
function oci_execute($s) { return true; }
function oci_free_statement($s) { return true; }
function penumbraTagOci8Session($c) { }
class PenumbraOciConnection { private $h; private $l; function __construct($h, $l) { $this->h = $h; $this->l = $l; } function pnbOciHandle() { return $this->h; } function pnbLabel() { return $this->l; } }
$has = strpos($dbSrc, 'function penumbraOneOracleSession(') !== false;
ck('S13a the stand-in speaks for the real class', $has && preg_match('/class PenumbraOciConnection \{.*?public function pnbOciHandle\(\) \{ return \$this->oci; \}.*?public function pnbLabel\(\) \{ return \$this->label; \}/s', $dbSrc) === 1);
if ($has) {
    $fresh = function () use ($dbSrc) {   // a request of its own: the raw handle is kept in a static
        static $n = 0; $n++; $GLOBALS['signOns'] = array();
        foreach (array('getOci8Connection', 'penumbraOneOracleSession') as $f) eval(preg_replace('/\b(getOci8Connection|penumbraOneOracleSession)\b/', '${1}_' . $n, hf_lift($dbSrc, $f)));
        return array('getOci8Connection_' . $n, 'penumbraOneOracleSession_' . $n);
    };
    $h = new stdClass; $shim = new PenumbraOciConnection($h, 'ieprd');
    list($raw, $one) = $fresh(); $one($shim); $got = $raw();
    ck('S13 one sign-on: the raw helpers take the session that is open', $got === $h && $raw() === $h && $signOns === array(), json_encode($signOns));
    list($raw, $one) = $fresh(); $a1 = $raw(); $a2 = $raw();
    ck('S14 left alone, a request signs in for them as before, once', $a1 === $a2 && !empty($a1->own) && $signOns === array('IEPrd AL32UTF8', 'ALTER SESSION SET CURRENT_SCHEMA = NC_Reporting'), json_encode($signOns));
    list($raw, $one) = $fresh(); $a1 = $raw(); $one($shim);
    ck('S15 a raw session already open stays', $raw() === $a1);
    $own = true; foreach (array(new PenumbraOciConnection($h, 'hr'), new PenumbraOciConnection($h, 'ieprd-writer'), new PDO('sqlite::memory:'), null) as $x) { list($raw, $one) = $fresh(); $one($x); $own = $own && $raw() !== $h && count($signOns) === 2; }
    ck('S16 no other connection is taken for it: another database, the writing account, none', $own);
} else ck('S13 one sign-on: the raw helpers take the session that is open', false, 'no penumbraOneOracleSession');

// ---------------------------------------------------------------- the email schedules: long texts as slices
$one = $db->prepare('INSERT INTO PENUMBRA_SCHEDULED_TASKS VALUES (?,?,?,?,?,?,?,?,?)'); $cases = array();
foreach (array(0, 1329, 1330, 1331, 2660, 2661, 3989, 3990, 3991, 9000) as $n) foreach (array(0, 1, 2, 3) as $k) {
    $t = options_text($n, $k, true); $plain = !preg_match('/[^\x00-\x7F]/', $t);
    if ($k && $plain) continue;   // too short for that emoji
    $cases[] = array("options $n, kind $k", recipients_text(0, false), $t, $n > 3990 || ($n > 1330 && !$plain));
}
foreach (array(1330, 1331, 5000) as $n) $cases[] = array("recipients $n", recipients_text($n, true), options_text(0, 0, false), $n > 1330);
$cases[] = array('no options', recipients_text(0, true), null, false); $cases[] = array('no recipients', null, options_text(900, 0, true), false);
$cases[] = array('both too long', recipients_text(2000, true), options_text(9000, 1, true), true);
$wrong = array(); $read = 0; $bare = 0; $fetch = array();
foreach ($cases as $c) {
    $db->exec('DELETE FROM PENUMBRA_SCHEDULED_TASKS'); $one->execute(array(7, 'alpha', 'EMAIL', 1, 'Subject', '0 9 * * 1-5', $c[1], $c[2], $GLOBALS['HF_NOW'] + HF_DAY));
    $x = hf_landing($old, 'me1', false, $conn)['deliveries']; $y = hf_landing($new, 'me1', false, $conn);
    $whole = count(preg_grep('/^SELECT RECIPIENTS, OPTIONS FROM NC_REPORTING\.PENUMBRA_SCHEDULED_TASKS WHERE ID = :fytid$/', $y['log'])); $read += $whole; $fetch = $y['prefetch'];
    if (count($x) !== 1 || $x !== $y['deliveries'] || $whole !== ($c[3] ? 1 : 0)) $wrong[] = $c[0] . ' (' . count($x) . ' / ' . count($y['deliveries']) . ', read whole ' . $whole . ')';
    foreach ($y['log'] as $s) if (strpos($s, "t.TASK_TYPE = 'EMAIL'") !== false) { $list = preg_replace('/DBMS_LOB\.\w+\([^()]*\)/', '', substr($s, 0, strpos($s, ' FROM '))); if (preg_match('/\bt\.(RECIPIENTS|OPTIONS)\b|STATE_DATA/', $list)) $bare++; }
}
ck('S17 a schedule reads the same whatever the length of its texts; the CLOB itself only when the slices cannot hold it', !$wrong, count($cases) . ' cases, read whole ' . $read . ($wrong ? ': ' . implode('; ', array_slice($wrong, 0, 4)) : ''));
ck('S18 no CLOB in the list of schedules, and its rows come by the hundred', $bare === 0 && $fetch === array(100), "lists with one: $bare, prefetch " . json_encode($fetch));
$db->exec('DELETE FROM PENUMBRA_SCHEDULED_TASKS'); $one->execute(array(7, 'alpha', 'EMAIL', 1, 'Subject', '0 9 * * 1-5', recipients_text(0, true), options_text(9000, 0, true), $GLOBALS['HF_NOW'] + HF_DAY));
$conn->fail = '/WHERE ID = :fytid/'; $f = $land(true); $conn->fail = '';
ck('S19 that read failing hides the block, nothing else', $f['deliveries'] === array() && $f['error'] === false && is_array($f['kpi']) && is_array($f['health']));
$j = function_exists('penumbraClobJoin') ? array(penumbraClobJoin(array('A_LEN' => null, 'A_1' => null), 'A'), penumbraClobJoin(array(), 'A'), penumbraClobJoin(array('A_LEN' => '0', 'A_1' => null), 'A'), penumbraClobJoin(array('A_LEN' => '2', 'A_1' => "\u{1F600}"), 'A'),
    penumbraClobJoin(array('A_LEN' => '1331', 'A_1' => str_repeat('x', 1330), 'A_2' => 'y'), 'A', 2) === str_repeat('x', 1330) . 'y', penumbraClobJoin(array('A_LEN' => '1331', 'A_1' => str_repeat('x', 1330)), 'A'),
    penumbraClobJoin(array('A_LEN' => '2000', 'A_1' => str_repeat("\u{E9}", 670) . str_repeat('x', 660)), 'A')) : 'none';   // 1,330 characters in 2,000 bytes: the length of the whole by chance
ck('S20 the pieces: NULL, missing, empty, two units in one piece, joined, too long, too long by as many bytes as characters', $j === array(null, null, '', "\u{1F600}", true, false, false), json_encode($j));

// ---------------------------------------------------------------- the repository's list
foreach (array('New' => $o['list'], 'Old' => $o['oldlist']) as $v => $file) foreach (array('penumbraListingTaskRow', 'fetchTasksForReports') as $f)
    eval(preg_replace('/\b(penumbraListingTaskRow|fetchTasksForReports)\b/', '${1}' . $v, hf_lift(str_replace("\r\n", "\n", (string)file_get_contents($file)), $f)));
$ldb = hf_db(); $ldb->exec('ALTER TABLE PENUMBRA_SCHEDULED_TASKS ADD COLUMN LAST_RUN INTEGER'); $lin = $ldb->prepare('INSERT INTO PENUMBRA_SCHEDULED_TASKS VALUES (?,?,?,?,?,?,?,?,?,?)');
$lc = new HfConnection($ldb); $lists = preg_grep('/^rep-/', $reports); $sids = array_slice(array_values($lists), 0, 12); $off = array(); $need = 0; $whole = 0; $bare = 0; $fetch = array(); $saw = array('rows' => 0, 'hidden' => 0, 'cut' => 0);
$odd = array(null, '', '{}', 'not json', '"a text"', '{"_test_run_transient":true}', '{"subscriptions_enabled":true,"subscribers":[{"uid":"a"},{"uid":"b"}],"report_password":"p","drop_sftp_key":"k"}',
    '{"drop_sftp_key":"' . str_repeat('k', 1700) . '","drop_password":"p"}', '{"drop_sftp_key":"' . str_repeat('k', 5200) . '"}');
for ($r = 0; $r < 40; $r++) {
    $ldb->exec('DELETE FROM PENUMBRA_SCHEDULED_TASKS'); $want = array_slice($sids, 0, mt_rand(1, 12)); $n = 0;
    for ($i = 1; $i <= 30; $i++) {
        $opts = mt_rand(0, 2) ? options_text(array(0, 900, 1329, 1330, 1331, 2660, 2661, 3989, 3990, 3991, 9000)[mt_rand(0, 10)], mt_rand(0, 3), false) : $odd[mt_rand(0, 8)];
        $rec = array(null, 'a@example.edu', "Ren\u{E9}e <r@example.edu>", recipients_text(1330, false), recipients_text(1331, false), recipients_text(5000, false), str_repeat("\u{E9}", 1330))[min(6, mt_rand(0, 12))];
        $sid = $sids[mt_rand(0, 11)]; $lin->execute(array($i, $sid, array('EMAIL', 'DB_DUMP', 'SYNC')[mt_rand(0, 2)], mt_rand(0, 1), mt_rand(0, 4) ? "Subject \u{2013} $i" : null, '0 9 * * 1-5', $rec, $opts, null, mt_rand(0, 2) ? $GLOBALS['HF_NOW'] - $i * HF_DAY : null));
        if (in_array($sid, $want, true) && (hf_units((string)$rec) > 1330 || hf_units((string)$opts) > 3990 || (hf_units((string)$opts) > 1330 && preg_match('/[^\x00-\x7F]/', $opts)))) $n++;
    }
    foreach (array(true, false) as $adm) {
        $GLOBALS['isAdmin'] = $adm; $a = fetchTasksForReportsOld($lc, $want); $lc->log = array(); $lc->prefetch = array(); $b = fetchTasksForReportsNew($lc, $want);
        if ($a !== $b) $off[] = "round $r, " . ($adm ? 'admin' : 'viewer');
        $w = count(preg_grep('/WHERE ID = :task_id$/', $lc->log)); $need += $n; $whole += $w; $fetch = $lc->prefetch;
        if ($w !== $n || count($lc->log) !== 1 + $n) $off[] = "round $r: $w read whole, $n needed it";
        if (preg_match('/\b(RECIPIENTS|OPTIONS)\b/', preg_replace('/DBMS_LOB\.\w+\([^()]*\)/', '', substr($lc->log[0], 0, strpos($lc->log[0], ' FROM '))))) $bare++;
        foreach ($a as $g) foreach ($g as $x) { $saw['rows']++; if ($adm && strpos((string)$x['OPTIONS'], '"has_') !== false) $saw['hidden']++; if (strlen((string)$x['OPTIONS']) > 3990) $saw['cut']++; }
    }
}
ck('L1 the list: every schedule as it was, for an admin and a viewer; the CLOBs themselves only for a text too long', !$off && $saw['rows'] > 500 && $saw['hidden'] > 20 && $saw['cut'] > 20, json_encode($saw) . ", read whole $whole" . ($off ? ': ' . implode('; ', array_slice($off, 0, 3)) : ''));
ck('L2 the list: no CLOB in its statement, and its rows come by the hundred', $bare === 0 && $fetch === array(100), "statements with one: $bare, prefetch " . json_encode($fetch));
$GLOBALS['isAdmin'] = true; $ldb->exec('DELETE FROM PENUMBRA_SCHEDULED_TASKS'); foreach (array(1 => 9000, 2 => 0) as $i => $n) $lin->execute(array($i, $sids[0], 'EMAIL', 1, 'S', 'c', 'a@example.edu', options_text($n, 0, false), null, null));
$gone = new class($ldb) extends HfConnection { function run($sql, $b) { $r = parent::run($sql, $b); return strpos($sql, 'WHERE ID = :task_id') ? array() : $r; } };
try { $g = fetchTasksForReportsNew($gone, array($sids[0])); } catch (Throwable $e) { $g = $e->getMessage(); }
ck('L3 the list: a schedule deleted between the two reads is left out, the others stay', is_array($g) && count($g) === 1 && count($g[$sids[0]]) === 1 && $g[$sids[0]][0]['ID'] === '2' && count($gone->log) === 2, is_array($g) ? json_encode(array_map('count', $g)) : $g);
ck('L4 the list: no reports, no statement', fetchTasksForReportsNew($gone, array()) === array() && count($gone->log) === 2);

if (!empty($o['page'])) {   // the page the browser half opens: the real markup, an admin's and a viewer's
    $GLOBALS['HF_NOW'] = time() * 1000000; fill($db, $reports, $src, 900);
    $pages = array('admin' => hf_landing($new, 'me1', true, $conn)['html'], 'viewer' => hf_landing($new, 'me1', false, $conn)['html']);
    restore_error_handler(); require $o['themes']; ob_start(); penumbra_emit_theme_css();   // most themes keep their colours in the registry, not in main.css
    file_put_contents($o['page'], json_encode($pages + array('css' => ob_get_clean(), 'themes' => penumbra_get_active_theme_ids())));
}
echo "pass $pass fail " . count($bad) . ($bad ? '   failed: ' . implode(', ', $bad) : '') . "\n";
exit($bad ? 1 : 0);
