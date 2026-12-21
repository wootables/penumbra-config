<?php
// homefast, the server half (run.py drives it): the home page's own code before and after 2026-12-15, over the same made-up log.
//   S1  old and new page agree, figure for figure and byte for byte, for an admin and a viewer, on random logs built around every
//       edge of the rule: 10 minutes sharp and a microsecond either side, the same instant, a dashboard tile's pull, the first and
//       last day of each window, machine accounts, placeholders, no person, no report, a list of more than 30 reports
//   S3+ what it costs: how often the audit table is read, and one sign-on;  S9+ what a failed read leaves standing
//   S17+ the email schedules' long texts, two pieces in the list and the longer ones whole: every length around those edges, an accent,
//       an emoji across them (Oracle fails a statement whose piece starts inside one: what was live on 2026-12-15 did not look)
//   L1+ the repository's list (get_server_reports.php): its reports' schedules, the reports' settings, "Used In Reports"; the old read
//       and the new over the same rows
//   php -n -d extension_dir=... -d extension=pdo_sqlite test.php --new <index.php> --old <index.php before> --db <db_connection.php>
//       --list <get_server_reports.php> --oldlist <that before> --themes <themes_config.php> [--rounds N] [--seed N] [--page <file the browser half opens>]
require __DIR__ . '/landing.php';
ini_set('memory_limit', '1500M');
$o = getopt('', array('new:', 'old:', 'rounds:', 'seed:', 'page:', 'themes:', 'db:', 'list:', 'oldlist:'));
$new = str_replace("\r\n", "\n", (string)file_get_contents($o['new'])); $old = str_replace("\r\n", "\n", (string)file_get_contents($o['old']));
// (2026-12-20, suitefix) markup changed on purpose AFTER this change, carried into the old page so that S1 still compares all the
// rest byte for byte. Each goes in only where the old page has its before exactly once and the new page has its after.
$LATER = array(
    // admjoin (900dd4c, 2026-12-16): the home dock's Admin tools arrow is the profile popover's chevron, and is labelled
    array('class="pnl-dock-btn pnb-admsplit-caret" aria-haspopup="menu" aria-expanded="false" title="Choose which admin tool to open">&#9662;</button>',
          'class="pnl-dock-btn pnb-admsplit-caret" aria-haspopup="menu" aria-expanded="false" aria-label="Choose which admin tool to open" title="Choose which admin tool to open"><svg class="pnb-admsplit-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>'),
);
foreach ($LATER as $l) if (substr_count($old, $l[0]) === 1 && strpos($new, $l[1]) !== false) $old = str_replace($l[0], $l[1], $old);
$dbSrc = str_replace("\r\n", "\n", (string)file_get_contents(isset($o['db']) ? $o['db'] : dirname($o['new']) . '/db_connection.php'));
preg_match_all('/^function (penumbraClob\w+)\(/m', $dbSrc, $m); foreach ($m[1] as $f) eval(hf_lift($dbSrc, $f));
/** Must this text be read whole? Longer than its two pieces, or an emoji where they meet. */
$needs = function ($t) { $n = hf_units((string)$t); return $n > 2660 || ($n > 1330 && hf_units((string)hf_slice($t, 1330, 1)) < 1330); };
$said = function ($do) {   // what $do leaves in the error log, and what it gives
    $f = sys_get_temp_dir() . '/homefast_said.log'; @unlink($f); $was = ini_set('error_log', $f);
    try { $r = $do(); } catch (Throwable $e) { $r = 'threw: ' . $e->getMessage(); }
    ini_set('error_log', (string)$was); $t = is_file($f) ? (string)file_get_contents($f) : ''; @unlink($f); return array($r, $t);
};
$pass = 0; $bad = array();
function ck($id, $ok, $note = '') { global $pass, $bad; if ($ok) $pass++; else $bad[] = $id; echo ($ok ? '  ok   ' : '  FAIL ') . $id . ($note !== '' ? ' | ' . $note : '') . "\n"; }
mt_srand(isset($o['seed']) ? (int)$o['seed'] : 1215);
$GLOBALS['HF_NOW'] = time() * 1000000;
$src = function ($k) { return $k === 1 ? '{"ip_address":"x","message":"via dashboard d1"}' : ($k === 3 ? null : ($k === 4 ? '{"ip_address":"x","message":"via the dashboard"}' : '{"ip_address":"x"}')); };

$reports = array(1 => 'alpha', 2 => 'beta', 3 => 'gamma', 8 => '__HOME__', 9 => 'penumbra_log', 10 => '__HEALTH__ ');
for ($i = 20; $i < 60; $i++) $reports[$i] = 'rep-' . $i;
/** A schedule's options, $n UTF-16 units long, the person at the very end: one lost character shows. $kind 1 = an accent in it, 2 / 3 = an emoji on characters 1330 and 1331 / 2660 and 2661. */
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

// ---------------------------------------------------------------- the email schedules: the start of their texts, the long ones whole
try { $x = hf_slice("a\u{1F600}b", 2, 3); } catch (Throwable $e) { $x = substr($e->getMessage(), 0, 9); }
ck('S17a the stand-in cuts as Oracle does: a piece that ends inside an emoji loses the half, one that starts there fails', hf_slice("a\u{1F600}b", 2, 1) === 'a' && $x === 'ORA-22831' && hf_slice("a\u{1F600}b", 2, 2) === "\u{1F600}", $x);
$one = $db->prepare('INSERT INTO PENUMBRA_SCHEDULED_TASKS VALUES (?,?,?,?,?,?,?,?,?)'); $cases = array();
foreach (array(0, 1329, 1330, 1331, 1332, 2000, 2659, 2660, 2661, 3989, 3990, 3991, 9000) as $n) foreach (array(0, 1, 2, 3) as $k) {
    $t = options_text($n, $k, true);
    if ($k && !preg_match('/[^\x00-\x7F]/', $t)) continue;   // too short for that emoji
    $cases[] = array("options $n, kind $k", recipients_text(0, false), $t);
}
foreach (array(1330, 1331, 5000) as $n) $cases[] = array("recipients $n", recipients_text($n, true), options_text(0, 0, false));
$cases[] = array('recipients, an emoji across the edge', str_repeat('x', 1329) . "\u{1F600}, me1@example.edu", options_text(0, 0, false));
$cases[] = array('no options', recipients_text(0, true), null); $cases[] = array('no recipients', null, options_text(900, 0, true)); $cases[] = array('empty recipients', '', options_text(900, 0, true));
$cases[] = array('both long', recipients_text(2000, true), options_text(9000, 1, true));
$wholeRx = "/^SELECT JSON_ARRAYAGG\(JSON_OBJECT\('ID' VALUE ID, 'RECIPIENTS' VALUE RECIPIENTS, 'OPTIONS' VALUE OPTIONS RETURNING CLOB\) RETURNING CLOB\) AS J FROM (NC_REPORTING\.)?PENUMBRA_SCHEDULED_TASKS WHERE ID IN \(([\d,]+)\)$/";
$wrong = array(); $read = 0; $bare = 0; $joined = 0; $fetch = array();
foreach ($cases as $c) {
    $db->exec('DELETE FROM PENUMBRA_SCHEDULED_TASKS'); $one->execute(array(7, 'alpha', 'EMAIL', 1, 'Subject', '0 9 * * 1-5', $c[1], $c[2], $GLOBALS['HF_NOW'] + HF_DAY));
    $x = hf_landing($old, 'me1', false, $conn)['deliveries']; $y = hf_landing($new, 'me1', false, $conn);
    $whole = count(preg_grep($wholeRx, $y['log'])); $read += $whole; $fetch = $y['prefetch']; $long = $needs($c[1]) || $needs($c[2]); $joined += !$long && max(hf_units((string)$c[1]), hf_units((string)$c[2])) > 1330;
    if (count($x) !== 1 || $x !== $y['deliveries'] || $whole !== ($long ? 1 : 0)) $wrong[] = $c[0] . ' (' . count($x) . ' / ' . count($y['deliveries']) . ', read whole ' . $whole . ')';
    foreach ($y['log'] as $s) if (strpos($s, "t.TASK_TYPE = 'EMAIL'") !== false) { $list = preg_replace('/DBMS_LOB\.\w+\([^()]*\)/', '', substr($s, 0, strpos($s, ' FROM '))); if (preg_match('/\bt\.(RECIPIENTS|OPTIONS)\b|STATE_DATA/', $list)) $bare++; }
}
ck('S17 a schedule reads the same whatever the length of its texts; they are read whole only when two pieces do not hold them', !$wrong && $joined > 5 && $read > 10, count($cases) . " cases, $joined put together, read whole $read" . ($wrong ? ': ' . implode('; ', array_slice($wrong, 0, 4)) : ''));
ck('S18 no CLOB in the list of schedules, and its rows come by the hundred', $bare === 0 && $fetch === array(100), "lists with one: $bare, prefetch " . json_encode($fetch));
$db->exec('DELETE FROM PENUMBRA_SCHEDULED_TASKS');
for ($i = 1; $i <= 9; $i++) $one->execute(array($i, 'alpha', 'EMAIL', 1, 'Subject', '0 9 * * 1-5', recipients_text(0, true), options_text(2700 + 900 * $i, $i % 4, true), $GLOBALS['HF_NOW'] + $i * HF_DAY));
$x = hf_landing($old, 'me1', false, $conn)['deliveries']; $y = hf_landing($new, 'me1', false, $conn); $w = array_values(preg_grep($wholeRx, $y['log']));
ck('S18b the long ones are read whole together, not one by one', count($x) === 9 && $x === $y['deliveries'] && count($w) === 1 && strpos($w[0], '(1,2,3,4,5,6,7,8,9)') !== false, count($w) . ' read for ' . count($y['deliveries']) . ' schedules');
$conn->fail = '/JSON_ARRAYAGG/'; list($f, $log) = $said(function () use ($land) { return $land(true); });
ck('S19 Oracle refuses the one JSON text: read one at a time, the same schedules, and the log says so', is_array($f) && $f['deliveries'] === $x && substr_count($log, 'penumbraClobTexts, NC_REPORTING.PENUMBRA_SCHEDULED_TASKS: ORA-00942') === 1, trim(substr($log, 0, 160)));
$conn->fail = '/PENUMBRA_SCHEDULED_TASKS WHERE ID IN/'; list($f) = $said(function () use ($land) { return $land(true); }); $conn->fail = '';
ck('S20 both refused: the block hides, nothing else', is_array($f) && $f['deliveries'] === array() && $f['error'] === false && is_array($f['kpi']) && is_array($f['health']));

// ---------------------------------------------------------------- the repository's list
function fetchPresetsForReports($c, $ids) { return array(); }
function fetchVerifiedForReports($c, $rows, $states) { $r = array(); foreach ($rows as $x) $r[(int)$x['ID']] = array('fingerprint of' => md5(isset($states[(int)$x['ID']]) ? $states[(int)$x['ID']] : 'nothing')); return $r; }   // what it is handed: a lost character is another hash
$lsrc = array(); $mine = array('penumbraListingTaskRow', 'fetchTasksForReports', 'penumbraReportStates', 'enrichReports');
foreach (array('New' => $o['list'], 'Old' => $o['oldlist']) as $v => $file) {
    $lsrc[$v] = preg_replace('/\b(' . implode('|', $mine) . ')\b/', '${1}' . $v, str_replace("\r\n", "\n", (string)file_get_contents($file)));
    foreach ($mine as $f) if (strpos($lsrc[$v], "\nfunction $f$v(") !== false) eval(hf_lift($lsrc[$v], $f . $v));
}
$ldb = hf_db(); $ldb->exec('ALTER TABLE PENUMBRA_SCHEDULED_TASKS ADD COLUMN LAST_RUN INTEGER'); $lin = $ldb->prepare('INSERT INTO PENUMBRA_SCHEDULED_TASKS VALUES (?,?,?,?,?,?,?,?,?,?)');
$lc = new HfConnection($ldb); $lists = preg_grep('/^rep-/', $reports); $sids = array_slice(array_values($lists), 0, 12); $off = array(); $need = 0; $whole = 0; $bare = 0; $fetch = array(); $saw = array('rows' => 0, 'hidden' => 0, 'cut' => 0);
$odd = array(null, '', '{}', 'not json', '"a text"', '{"_test_run_transient":true}', '{"subscriptions_enabled":true,"subscribers":[{"uid":"a"},{"uid":"b"}],"report_password":"p","drop_sftp_key":"k"}',
    '{"drop_sftp_key":"' . str_repeat('k', 1700) . '","drop_password":"p"}', '{"drop_sftp_key":"' . str_repeat('k', 5200) . '"}');
$GLOBALS['HF_CONN'] = $lc;
for ($r = 0; $r < 40; $r++) {
    $ldb->exec('DELETE FROM PENUMBRA_SCHEDULED_TASKS'); $want = array_slice($sids, 0, mt_rand(1, 12)); $n = 0;
    for ($i = 1; $i <= 30; $i++) {
        $opts = mt_rand(0, 2) ? options_text(array(0, 900, 1329, 1330, 1331, 2660, 2661, 3989, 3990, 3991, 9000)[mt_rand(0, $r % 4 === 3 ? 3 : 10)], mt_rand(0, 3), false) : $odd[mt_rand(0, 8)];
        $rec = array(null, '', "Ren\u{E9}e <r@example.edu>", recipients_text(1330, false), recipients_text(1331, false), recipients_text(5000, false), str_repeat("\u{E9}", 1330), str_repeat('x', 1329) . "\u{1F600}", 'a@example.edu')[$r % 4 === 3 ? mt_rand(0, 3) : min(8, mt_rand(0, 14))];
        $sid = $sids[mt_rand(0, 11)]; $lin->execute(array($i, $sid, array('EMAIL', 'DB_DUMP', 'SYNC')[mt_rand(0, 2)], mt_rand(0, 1), mt_rand(0, 4) ? "Subject \u{2013} $i" : null, '0 9 * * 1-5', $rec, $opts, null, mt_rand(0, 2) ? $GLOBALS['HF_NOW'] - $i * HF_DAY : null));
        if (in_array($sid, $want, true) && ($needs($rec) || $needs($opts))) $n = 1;
    }
    foreach (array(true, false) as $adm) {
        $GLOBALS['isAdmin'] = $adm; $a = fetchTasksForReportsOld($lc, $want); $lc->log = array(); $lc->prefetch = array(); $b = fetchTasksForReportsNew($lc, $want);
        if ($a !== $b) $off[] = "round $r, " . ($adm ? 'admin' : 'viewer');
        $w = count(preg_grep($wholeRx, $lc->log)); $need += $n; $whole += $w; $fetch = $lc->prefetch;
        if ($w !== $n || count($lc->log) !== 1 + $n) $off[] = "round $r: " . (count($lc->log) - 1) . " more reads, $n needed";
        if (preg_match('/\b(RECIPIENTS|OPTIONS)\b/', preg_replace(array('/DBMS_LOB\.\w+\([^()]*\)/', '/ AS \w+/'), '', substr($lc->log[0], 0, strpos($lc->log[0], ' FROM '))))) $bare++;
        foreach ($a as $g) foreach ($g as $x) { $saw['rows']++; if ($adm && strpos((string)$x['OPTIONS'], '"has_') !== false) $saw['hidden']++; if (strlen((string)$x['OPTIONS']) > 3990) $saw['cut']++; }
    }
}
ck('L1 the list: every schedule as it was, for an admin and a viewer; one more read when texts are long, however many', !$off && $saw['rows'] > 500 && $saw['hidden'] > 20 && $saw['cut'] > 20 && $whole > 20 && $whole < 80, json_encode($saw) . ", reads of whole texts $whole in 80 lists" . ($off ? ': ' . implode('; ', array_slice($off, 0, 3)) : ''));
ck('L2 the list: no CLOB in its statement, and its rows come by the hundred', $bare === 0 && $fetch === array(100), "statements with one: $bare, prefetch " . json_encode($fetch));
$GLOBALS['isAdmin'] = true; $ldb->exec('DELETE FROM PENUMBRA_SCHEDULED_TASKS'); foreach (array(1 => 9000, 2 => 0, 3 => 4000) as $i => $n) $lin->execute(array($i, $sids[0], 'EMAIL', 1, 'S', 'c', 'a@example.edu', options_text($n, 0, false), null, null));
$gone = new class($ldb) extends HfConnection { function run($sql, $b) { $r = parent::run($sql, $b); $this->db->exec('DELETE FROM PENUMBRA_SCHEDULED_TASKS WHERE ID = 1'); return $r; } };   // schedule 1 goes between the first read and the second
$GLOBALS['HF_CONN'] = $gone;
try { $g = fetchTasksForReportsNew($gone, array($sids[0])); } catch (Throwable $e) { $g = $e->getMessage(); }
ck('L3 the list: a schedule deleted between the two reads is left out, the others stay', is_array($g) && count($g) === 1 && array_column($g[$sids[0]], 'ID') === array('2', '3') && strlen($g[$sids[0]][1]['OPTIONS']) === 4000 && count($gone->log) === 2, is_array($g) ? json_encode(array_map('count', $g)) : $g);
$ldb->exec('DELETE FROM PENUMBRA_SCHEDULED_TASKS WHERE ID > 1'); $lin->execute(array(1, $sids[0], 'EMAIL', 1, 'S', 'c', 'a@example.edu', options_text(9000, 0, false), null, null)); $gone->log = array(); $g = fetchTasksForReportsNew($gone, array($sids[0]));
ck('L3b ...and when it was the only long one, nothing more is asked', $g === array() && count($gone->log) === 2, count($gone->log) . ' statements');
$gone->log = array(); ck('L4 the list: no reports, no statement', fetchTasksForReportsNew($gone, array()) === array() && enrichReportsNew($gone, array()) === array() && count($gone->log) === 0);

// the reports' settings (STATE_DATA): the whole list, put together by the old read and by the new
$GLOBALS['HF_CONN'] = $lc; $GLOBALS['userGrants'] = array(); $GLOBALS['currentUserKey'] = 'me1'; $GLOBALS['config'] = array();
$state = function ($i) {
    $q = array('SELECT 1 FROM AWARD', "SELECT 'it''s \\ \"quoted\" / ' FROM AWARD_HISTORY\r\n\tWHERE X < 1 & Y > 2", "caf\u{E9} \u{1F50D} \u{2028}\u{FEFF} FROM AWARD", '')[$i % 4];
    switch ($i % 12) {
        case 0: return null;
        case 1: return '';
        case 2: return 'null';                       // a text that is JSON itself stays a text
        case 3: return '[1, 2]';
        case 4: $t = ''; for ($c = 1; $c < 128; $c++) $t .= chr($c); return $t . 'FROM AWARD';
        case 5: return str_repeat('y', 1329) . "\u{1F600}" . str_repeat('z', 1328) . "\u{1F600}FROM AWARD";   // on 1330 and 1331, on 2660 and 2661
        case 6: return json_encode(array('query' => $q . str_repeat("\u{E9}x", 9000)));
        default: return json_encode(array('query' => $q, 'reportSnippet' => str_repeat('s', array(0, 1200, 1983, 3990, 17000, 74000)[mt_rand(0, 5)])), mt_rand(0, 1) ? JSON_UNESCAPED_UNICODE : 0);
    }
};
$ldb->exec('DELETE FROM PENUMBRA_REPORTS'); $ldb->exec('DELETE FROM PENUMBRA_SCHEDULED_TASKS'); $ir = $ldb->prepare('INSERT INTO PENUMBRA_REPORTS VALUES (?,?,?,?,?,?,?)'); $all = array();
for ($i = 1; $i <= 240; $i++) {
    $ir->execute(array($i, 'r' . $i, 'Title ' . $i, $i % 5 ? 'own' . $i : 'me1', $state($i), 1, $GLOBALS['HF_NOW'] - $i * HF_DAY));
    $all[] = array('ID' => (string)$i, 'SHORT_ID' => 'r' . $i, 'TITLE' => 'Title ' . $i, 'OWNER_ID' => $i % 5 ? 'own' . $i : 'me1', 'AUTHORIZED' => $i % 3 ? 'public' : 'me1,zz9', 'TAGS' => '|A|', 'CREATED_AT' => 'c', 'UPDATED_AT' => 'u');
    if ($i % 9 === 0) $lin->execute(array($i, 'r' . $i, 'EMAIL', 1, 'S', 'c', 'a@example.edu', options_text($i * 20, 0, false), null, null));
}
$all[] = array('ID' => '999', 'SHORT_ID' => 'gone', 'TITLE' => 'Deleted just now', 'OWNER_ID' => 'me1', 'AUTHORIZED' => '', 'CREATED_AT' => 'c', 'UPDATED_AT' => 'u');
$off = array(); $size = 0; $stRx = "/^SELECT JSON_ARRAYAGG\(JSON_OBJECT\('ID' VALUE ID, 'STATE_DATA' VALUE STATE_DATA RETURNING CLOB\) RETURNING CLOB\) AS J FROM PENUMBRA_REPORTS WHERE ID IN \(([\d,]+)\)$/"; $asked = array();
for ($r = 0; $r < 12; $r++) {
    $rows = $all; shuffle($rows); if ($r) $rows = array_slice($rows, 0, array(1, 30, 50, 100)[$r % 4]);
    foreach (array(true, false) as $adm) {
        $GLOBALS['isAdmin'] = $adm; $a = enrichReportsOld($lc, $rows); $lc->log = array(); $b = enrichReportsNew($lc, $rows);
        if ($a !== $b) foreach ($a as $k => $x) if ($x !== $b[$k]) { $off[] = "round $r, report " . $x['ID'] . ': ' . implode(' ', array_keys(array_filter($x, function ($v, $n) use ($b, $k) { return $v !== $b[$k][$n]; }, ARRAY_FILTER_USE_BOTH))); break; }
        $size = max($size, strlen(implode('', array_column($b, 'STATE_DATA')))); $w = preg_grep('/STATE_DATA/', $lc->log); if (count($w) !== 1 || !preg_match($stRx, reset($w), $m) || count(explode(',', $m[1])) !== count($rows)) $off[] = "round $r: " . count($w) . ' reads of the settings';
    }
}
ck('L5 the list: every report as it was, its settings to the last character, and the text its approvals are checked against; one read for them all', !$off && $size > 1000000, 'up to ' . $size . ' bytes of settings in a list' . ($off ? ': ' . implode('; ', array_slice($off, 0, 4)) : ''));
$rows = array_slice($all, 0, 40); $GLOBALS['isAdmin'] = true; $a = enrichReportsOld($lc, $rows); $lc->log = array(); enrichReportsNew($lc, $rows); $q1 = $lc->log; shuffle($rows); $lc->log = array(); enrichReportsNew($lc, array_merge($rows, array($rows[0]))); $q2 = $lc->log;
ck('L6 the same reports in another order are the same statement', count($q1) > 1 && $q1[0] === $q2[0], substr($q2[0], -60));
$rows = array_slice($all, 0, 40); $lc->fail = '/JSON_ARRAYAGG/'; list($b, $log) = $said(function () use ($lc, $rows) { return enrichReportsNew($lc, $rows); }); $lc->fail = '';
ck('L7 Oracle refuses the one JSON text: read one at a time, the same list, and the log says so', $a === $b && strpos($log, 'penumbraClobTexts, PENUMBRA_REPORTS: ORA-00942') !== false, is_string($b) ? $b : trim(substr($log, 0, 140)));
$torn = new class($ldb) extends HfConnection { function run($sql, $b) { $r = parent::run($sql, $b); if (isset($r[0]['J'])) $r[0]['J'] = substr($r[0]['J'], 0, -40); return $r; } }; $GLOBALS['HF_CONN'] = $torn;
list($b, $log) = $said(function () use ($torn, $rows) { return enrichReportsNew($torn, $rows); });
ck('L8 ...and the same when its text does not read', $a === $b && strpos($log, 'its JSON does not read') !== false, is_string($b) ? $b : trim(substr($log, 0, 140)));

// "Used In Reports" of the Table Info dialog: mode=bytable, its own block
$GLOBALS['HF_CONN'] = $lc;
function buildAuthFilter($a, $u, $p = '') { return array('sql' => '', 'binds' => array()); }
function penumbraExtractReportTables($s) { return preg_match_all('/\bFROM (\w+)/', (string)$s, $m) ? array_map('strtoupper', $m[1]) : array(); }
$used = function ($v, $table) use ($lsrc, $lc) {
    $i = strpos($lsrc[$v], "    } else if (\$mode === 'bytable') {\n"); $j = strpos($lsrc[$v], "    } else if (\$mode === 'deleted') {\n"); if (!$i || !$j) return 'no block';
    $oracleConn = $lc; $isAdmin = true; $currentUserKey = 'me1'; $_GET = array('table' => $table); $oracleTableNames = array('AWARD', 'AWARD_HISTORY'); $pinsTableNames = $infoEdTableNames = $hrTableNames = $finTableNames = array(); $lc->log = array();
    try { eval(preg_replace('/^    \} else if .*\n/', '', substr($lsrc[$v], $i, $j - $i))); } catch (Throwable $e) { return $e->getMessage(); }
    return array($reports, $totalCount);
};
$GLOBALS['lc'] = $lc; $a1 = $used('Old', 'AWARD'); $b1 = $used('New', 'AWARD'); $w = count(preg_grep($stRx, $lc->log)); $a2 = $used('Old', 'AWARD_HISTORY'); $b2 = $used('New', 'AWARD_HISTORY');
ck('L9 the reports that read one table: the same, by the hundred', is_array($a1) && is_array($a2) && $a1 === $b1 && $a2 === $b2 && count($a1[0]) > 40 && count($a2[0]) > 10 && count($a1[0]) + count($a2[0]) > 100 && $w === 2, is_array($b1) && is_array($b2) ? count($b1[0]) . ' and ' . count($b2[0]) . " reports, $w reads" : json_encode(array($a1, $b1)));

if (!empty($o['page'])) {   // the page the browser half opens: the real markup, an admin's and a viewer's
    $GLOBALS['HF_NOW'] = time() * 1000000; fill($db, $reports, $src, 900);
    $pages = array('admin' => hf_landing($new, 'me1', true, $conn)['html'], 'viewer' => hf_landing($new, 'me1', false, $conn)['html']);
    restore_error_handler(); require $o['themes']; ob_start(); penumbra_emit_theme_css();   // most themes keep their colours in the registry, not in main.css
    file_put_contents($o['page'], json_encode($pages + array('css' => ob_get_clean(), 'themes' => penumbra_get_active_theme_ids())));
}
echo "pass $pass fail " . count($bad) . ($bad ? '   failed: ' . implode(', ', $bad) : '') . "\n";
exit($bad ? 1 : 0);
