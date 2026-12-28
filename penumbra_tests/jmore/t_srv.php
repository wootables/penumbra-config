<?php
// t_srv.php <app folder> [fault]: what the panel's list says is new to the reader (manage_journal.php list, unseen_ids; 2026-12-26, jmore).
// The build's own action against the jfiles suite's Oracle stand-in, as ntsweep has it (jf_head.php). Beside it the badge's own count
// (summary), which must be the same number. Prints ok / BUG lines, then TOTAL. fault: a name of $FAULTS, put into the copy that runs.
if (!class_exists('Pdo\\Sqlite')) {   // started without SQLite: once more with it, never twice
    if (getenv('JM_AGAIN')) { echo "BUG  SQLite does not load in this PHP, nothing was checked: " . PHP_BINARY . "\n"; exit(1); }
    putenv('JM_AGAIN=1'); $ext = str_replace('\\', '/', dirname(PHP_BINARY)) . '/ext';   // forward slashes: an ini value loses one of the two backslashes in front of a server's name
    passthru('"' . PHP_BINARY . '" -n -d extension_dir="' . $ext . '" -d extension=php_pdo_sqlite.dll -d extension=php_mbstring.dll -d extension=php_zip.dll "' . __FILE__ . '" '
        . implode(' ', array_map(function ($a) { return '"' . $a . '"'; }, array_slice($argv, 1))), $rc);
    exit($rc);
}
$FAULT = $argv[2] ?? ''; $argv = array($argv[0], $argv[1]);
require (getenv('PNB_TESTS') ?: dirname(__DIR__)) . '/ntsweep/jf_head.php';
$PASS = 0; $FAIL = 0;   // the stand-in's own two are not counted
$FAULTS = array(
    'none-said'      => array("            'unseen_ids' => \$unseenIds,   // (jmore)\n", ''),
    'own-notes-too'  => array('AND j.CREATED_BY <> :usr2 AND j.CREATED_AT > s.LAST_SEEN",', 'AND :usr2 = :usr2 AND j.CREATED_AT > s.LAST_SEEN",'),
    'every-report'   => array('ON s.REPORT_ID = j.REPORT_ID AND s.USER_ID = :usr
                  WHERE', 'ON s.USER_ID = :usr
                  WHERE'),
    'anybodys-visit' => array('ON s.REPORT_ID = j.REPORT_ID AND s.USER_ID = :usr
                  WHERE', 'ON s.REPORT_ID = j.REPORT_ID AND :usr = :usr
                  WHERE'),
    'seen-ones-too'  => array('AND j.CREATED_AT > s.LAST_SEEN",
                array(\':usr\'', 'AND j.CREATED_AT <> s.LAST_SEEN",
                array(\':usr\''),
    'first-visit-all' => array('                   JOIN PENUMBRA_JOURNAL_SEEN s
                     ON s.REPORT_ID = j.REPORT_ID AND s.USER_ID = :usr
                  WHERE j.REPORT_ID = :rid AND j.CREATED_BY <> :usr2 AND j.CREATED_AT > s.LAST_SEEN"', '                   LEFT JOIN PENUMBRA_JOURNAL_SEEN s
                     ON s.REPORT_ID = j.REPORT_ID AND s.USER_ID = :usr
                  WHERE j.REPORT_ID = :rid AND j.CREATED_BY <> :usr2 AND (s.LAST_SEEN IS NULL OR j.CREATED_AT > s.LAST_SEEN)"'),
    'private-told'   => array('if (isset($listed[(int)$nr[\'ID\']])) $unseenIds[]', '$unseenIds[]'),
    'fails-the-list' => array("            error_log('[PENUMBRA JOURNAL] list: the new notes could not be read: ' . \$e->getMessage());\n", "            throw \$e;\n"),
    'first-200'      => array("            'unseen_ids' => \$unseenIds,   // (jmore)\n            'data'      => utf8ize(\$rows),\n", "            'unseen_ids' => \$unseenIds,\n            'data'      => utf8ize(array_slice(\$rows, 0, 200)),\n"),
    'fails-unlogged' => array("            error_log('[PENUMBRA JOURNAL] list: the new notes could not be read: ' . \$e->getMessage());\n", ''),
);
if ($FAULT === 'names') { echo implode(',', array_keys($FAULTS)); exit(0); }
if ($FAULT !== '') { list($a, $b) = $FAULTS[$FAULT]; if (substr_count($MJ, $a) !== 1) { echo "BUG  the fault $FAULT does not fit: " . substr_count($MJ, $a) . "\n"; exit(1); } $MJ = str_replace($a, $b, $MJ); }
foreach (array('journalNotesKeep', 'journalNoteCounts') as $fn) { $c = jf_lift($MJ, "function $fn(", true); if ($c !== '' && !function_exists($fn)) eval($c); }
foreach (array('list', 'summary', 'mark_seen') as $ac) { $BODIES[$ac] = jf_lift($MJ, "if (\$action === '$ac') {", false); if ($BODIES[$ac] === '') { echo "BUG  no action $ac\n"; exit(1); } }
function lst($u, $rep = 'jj') { return jf_run('list', $u, array('get' => array('report_id' => $rep), 'method' => 'GET')); }
function news($r) { $n = $r['j']['unseen_ids'] ?? null; if (is_array($n)) sort($n); return $n; }
function badge($u) { $r = jf_run('summary', $u, array('get' => array('report_id' => 'jj'), 'method' => 'GET')); return isset($r['j']['unseen']) ? (int)$r['j']['unseen'] : jf_brief($r); }
function seen($u, $at, $rid = 100) { $GLOBALS['DB']->x('INSERT INTO PENUMBRA_JOURNAL_SEEN (REPORT_ID, USER_ID, LAST_SEEN) VALUES (?, ?, ?)', array($rid, $u, $at)); }
$day = function ($d) { return "2026-12-$d 10:00:00.000000"; };
jf_reset();
$old = jf_note(array('CREATED_BY' => 'lee', 'CREATED_AT' => $day('01'))); $mine = jf_note(array('CREATED_BY' => 'kim', 'CREATED_AT' => $day('12')));
$new = jf_note(array('CREATED_BY' => 'lee', 'CREATED_AT' => $day('13'))); $rep = jf_note(array('CREATED_BY' => 'lee', 'CREATED_AT' => $day('14'), 'PARENT_ID' => $old));
$hid = jf_note(array('CREATED_BY' => 'lee', 'CREATED_AT' => $day('15'), 'IS_PRIVATE' => 1, 'NOTE_TEXT' => 'not for kim')); $other = jf_note(array('CREATED_BY' => 'lee', 'CREATED_AT' => $day('15'), 'REPORT_ID' => 200));
$r = lst('kim'); A('S-first-visit', news($r) === array() && count($r['j']['data']) === 4, jf_brief($r));
seen('kim', $day('10')); seen('kim', $day('01'), 200); seen('lee', $day('20'));
$r = lst('kim'); A('S-new', news($r) === array($new, $rep), json_encode(news($r)) . " want $new,$rep");
A('S-badge', badge('kim') === 2, badge('kim'));   // the number the J button showed
A('S-whole', count($r['j']['data']) === 4 && !in_array($hid, array_map(function ($n) { return (int)$n['ID']; }, $r['j']['data']), true) && !$r['left_open'], count($r['j']['data']));
$n = $r['j']['unseen_ids'] ?? array('none'); A('S-ints', $n === array_map('intval', $n), json_encode($n));
$r = lst('lee'); A('S-read-all', news($r) === array() && count($r['j']['data']) === 5, json_encode(news($r)));   // lee wrote nearly all of it, and has seen kim's
seen('zzp1adm', $day('13')); $r = lst('zzp1adm'); A('S-each-reader', news($r) === array($rep), json_encode(news($r)));
// a private thread the reader is in is said
$DB->x('UPDATE PENUMBRA_JOURNAL SET MENTIONS = ? WHERE ID = ?', array('kim', $hid)); $r = lst('kim'); A('S-private-in', news($r) === array($new, $rep, $hid) && badge('kim') === 3, json_encode(news($r)));
// a long list is answered whole: the page draws 200 of it, its filter and "Add files" (a file whose answer was lost is looked for) go through all of it
for ($i = 0; $i < 250; $i++) jf_note(array('CREATED_BY' => 'lee', 'CREATED_AT' => $day('02'), 'REPORT_ID' => 300));
$GLOBALS['JF_RID'] = 300; $r = lst('kim', 'll'); unset($GLOBALS['JF_RID']); A('S-every-note', count($r['j']['data'] ?? array()) === 250, count($r['j']['data'] ?? array()));
// it cannot be read: the list is whole, nothing is new, and the log says why
$DB->db->exec('DROP TABLE PENUMBRA_JOURNAL_SEEN'); $errs = tempnam(sys_get_temp_dir(), 'jm_'); ini_set('log_errors', '1'); ini_set('error_log', $errs);
$r = lst('kim'); $log = (string)@file_get_contents($errs) . implode("\n", $GLOBALS['LOGS'] ?? array()); @unlink($errs);
A('S-unreadable', ($r['j']['status'] ?? '') === 'success' && count($r['j']['data'] ?? array()) === 5 && news($r) === array(), jf_brief($r));
A('S-logged', strpos($log, 'the new notes could not be read') !== false, substr($log, 0, 200));
echo "TOTAL pass=$PASS fail=$FAIL\n"; exit($FAIL ? 1 : 0);
