<?php
// t_gone.php <app dir made by mkapp.py>: a task's skip condition that reads a journal column the run does not have
// (2026-12-23, ntsweep). The journal off, no key columns, or the key column gone from the SQL: the condition was read without the
// column - "Due < TODAY" matched no row, so count(...) == 0 was "met" and every delivery was skipped, without a word.
//   null = not answered: the runner writes CONDITION_EVAL_FAILED and the delivery goes ahead
require __DIR__ . '/boot_group.php';
$PASS = 0; $FAIL = 0;
function A($id, $ok, $d = '') { global $PASS, $FAIL; if ($ok) $PASS++; else $FAIL++; echo ($ok ? 'ok   ' : 'BUG  ') . $id . ($ok ? '' : ' - ' . (is_string($d) ? $d : json_encode($d, JSON_UNESCAPED_UNICODE))) . "\n"; }
$US = "\x1f";
$F = array(array('key' => 'due', 'type' => 'date', 'label' => 'Due', 'oldLabels' => array('Due by')), array('key' => 'stat', 'type' => 'pick', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => 'Open'), array('id' => 'o2', 'label' => 'Done'))),
    array('key' => 'next', 'type' => 'text', 'label' => 'Next step'), array('key' => 'rev', 'type' => 'lookup', 'label' => 'Reviewer', 'source' => 'P.NAME:ID', 'strict' => false), array('key' => 'odd', 'type' => 'pick', 'label' => 'City, State', 'options' => array(array('id' => 'o1', 'label' => 'Raleigh, NC'))));
$rows = array(); for ($i = 1; $i <= 4; $i++) $rows[] = array('ID' => "P-$i", 'AMOUNT' => $i * 1000);
$ren = array(); foreach ($rows as $r) $ren[] = array('PROPOSAL' => $r['ID'], 'AMOUNT' => $r['AMOUNT']);
$tog = array(array('key' => 'done', 'label' => 'Reviewed'));
$vo0 = array('journalToggleWho' => true, 'journalToggles' => $tog, 'journalRowNotes' => true);
$run = function ($rows, $vo, $fields = null) use ($F, $vo0, $US) {
    t_store(array('due' => array('P-1' => '2026-11-01', 'P-3' => '2026-11-01'), 'stat' => array('P-1' => 'o1', 'P-2' => 'o2'), 'next' => array('P-4' => 'Call'), 'rev' => array('P-1' => '7' . $US . 'Lee'), 'odd' => array('P-2' => 'o1')));
    $GLOBALS['DB']['marks'] = array(array('TOGGLE_KEY' => 'done', 'ROW_KEY' => 'P-1', 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-01'));
    if (function_exists('journalUnreadCols')) journalUnreadCols(array());   // as a task's start does
    if (function_exists('journalGoneCols')) journalGoneCols(array());
    return t_run($rows, t_state($fields === null ? $F : $fields, array_merge($vo0, $vo)));
};
$ask = function ($cond, $r) { $flat = $r['rawData']; return evaluate_custom_condition($cond, $flat, array_keys($flat[0]), 'standard', array()); };
$say = function ($m) { $o = array(); foreach ($m as $k => $v) $o[] = $k . ' ' . var_export($v, true); return implode(' | ', $o); };
// what the run HAS is answered as before
$READ = array('count(Due < TODAY) == 0' => false, 'count(Due < TODAY) == 2' => true, 'count(Status = Done) = 0' => false, 'count(Status = Done) = 1' => true, 'count(Reviewed = checked) = 0' => false, 'count(Reviewed = checked) = 1' => true,
    'count(Next step = Call) = 1' => true, 'count(Reviewer = Lee) = 1' => true, "count('City, State' = 'Raleigh, NC') = 1" => true, 'count(Due by < TODAY) = 2' => true, 'count(Status by = jdoe) = 2' => true);
$r = $run($rows, array()); $got = array();
foreach ($READ as $c => $want) { $v = $ask($c, $r); if ($v !== $want) $got[$c] = $v; }
A('GN-there', !$got, $say($got));
// ...and conditions that read no journal column, whatever the journal is
$PLAIN = array('count(AMOUNT > 1000) = 3' => true, 'count(AMOUNT > 1000) = 0' => false, 'count() = 4' => null);
$NOJ = array('no key saved' => array($rows, array('journalKeyColumns' => array())), 'journal off' => array($rows, array('journalEnabled' => false)), 'key column renamed in the SQL' => array($ren, array()));
$plain0 = array(); foreach (array_keys($PLAIN) as $c) $plain0[$c] = $ask($c, $r);
foreach ($NOJ as $t => $c) {
    $id = strtr($t, ' ', '-'); $r = $run($c[0], $c[1]); $bad = array();
    foreach (array_keys($READ) as $x) { $v = $ask($x, $r); if ($v !== null) $bad[$x] = $v; }
    A('GN-' . $id, !$bad, $say($bad));
    $bad = array(); foreach ($plain0 as $x => $want) { $v = $ask($x, $r); if ($v !== $want) $bad[$x] = $v; }
    A('GN-' . $id . '-plain', !$bad && $plain0['count(AMOUNT > 1000) = 3'] === true, $say($bad));
    // one part of a longer condition reads it
    $a = $ask('count(AMOUNT > 1000) = 3 and count(Status = Done) = 0', $r); $b = $ask('count(AMOUNT > 0 and Status = Done) = 0', $r);
    A('GN-' . $id . '-part', $a === null && $b === null, var_export(array($a, $b), true));
    // ...and the log names the reason: a condition on a column that is not there has no answer anyway (2026-12-25)
    ob_start(); $ask('count(Status = Done) = 0', $r); $log = (string)ob_get_clean();
    A('GN-' . $id . '-said', substr_count($log, "\n") === 1 && strpos($log, 'reads a journal column this run does not have') !== false, $log);
}
// a data column of that name is the data's; a value that only reads like the name is a value
$own = array(); foreach ($rows as $r0) $own[] = $r0 + array('Status' => 'Done');
$r = $run($own, array('journalEnabled' => false));
A('GN-data-column', $ask('count(Status = Done) = 4', $r) === true, var_export($ask('count(Status = Done) = 4', $r), true));
$r = $run($rows, array('journalEnabled' => false));
A('GN-value', $ask('count(ID = Status) = 0', $r) === true, var_export($ask('count(ID = Status) = 0', $r), true));
// a name the report never had stays as it was (a word searched everywhere, or a reason of its own)
$r1 = $run($rows, array()); $r2 = $run($rows, array('journalEnabled' => false));
A('GN-unknown', $ask('count(NoSuchColumn < TODAY) == 0', $r1) === $ask('count(NoSuchColumn < TODAY) == 0', $r2), var_export(array($ask('count(NoSuchColumn < TODAY) == 0', $r1), $ask('count(NoSuchColumn < TODAY) == 0', $r2)), true));
// the next task of the same run starts clean
$run($rows, array('journalEnabled' => false)); $r = $run($rows, array());
A('GN-next-task', $ask('count(Status = Done) = 1', $r) === true, var_export($ask('count(Status = Done) = 1', $r), true));
// ...and the log says which kind of column it was, not that the report never had it
$r = $run($rows, array('journalEnabled' => false)); ob_start(); $v = $ask('count(Status = Done) = 0', $r); $log = (string)ob_get_clean();
A('GN-said', $v === null && substr_count($log, "\n") === 1 && strpos($log, 'reads a journal column this run does not have') !== false, $log);
$src = str_replace("\r\n", "\n", file_get_contents(APP . '/schedule_runner.php'));
A('GN-reset', preg_match("/journalUnreadCols\\(array\\(\\)\\);\\n\\s*if \\(function_exists\\('journalGoneCols'\\)\\) journalGoneCols\\(array\\(\\)\\);/", $src) === 1, 'a task\'s start does not clear the list');
echo "TOTAL pass=$PASS fail=$FAIL\n"; exit($FAIL ? 1 : 0);
