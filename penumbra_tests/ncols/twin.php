<?php
// The two readers of a report's Notes columns, the server's (journal_export.php journalNotesColumns) and the page's (main.js
// penumbraNotesColsOf), on 3,000 odd settings: run.py's scenario "twin" compares its answers with the page's
function log_scheduler($m) {}
require $argv[1] . '/journal_export.php';
mt_srand(4711);
$pick = function ($a) { return $a[mt_rand(0, count($a) - 1)]; };
$yes = function ($p) { return mt_rand(1, 100) <= $p; };
$labels = array('Notes', ' notes ', 'NOTES', '', '   ', null, 'PI feedback', 'Notes 2', 7, 3.5, true, false, array('x'), str_repeat('é', 70), str_repeat('ab ', 30), "Tab\tname", "😀" . str_repeat('x', 59) . 'yz', '0', 'Last note by', str_repeat('a', 59) . ' b', "\xC2\xA0nb\xC2\xA0");
$keys = array('n1', 'n2', 'n3', 'nabc9', 'N1', '', 'n', '1', 1, null, 'n1', "n1\n", 'n' . str_repeat('a', 39), 'n' . str_repeat('a', 40), 'n-1', 'nmtest1', 'nmtest2', array('n1'), 'n5', 'n6', 'n7');
$truthy = array(true, false, 1, 0, '1', '0', '', null, 'x', array(), array(1), '0.0', 0.0);
$out = array();
for ($i = 0; $i < 3000; $i++) {
    $vo = array();
    if ($yes(90)) $vo['journalRowNotes'] = $yes(80) ? true : $pick($truthy);
    if ($yes(50)) $vo['journalNotesLabel'] = $pick($labels);
    if ($yes(40)) $vo['journalNotesMode'] = $pick(array('shared', 'thread', '', 'Shared', null, true, 'shared '));
    foreach (array('journalNotesExport', 'journalNotesWho', 'journalNotesWhen', 'journalNotesFirstOff') as $k) if ($yes(40)) $vo[$k] = $pick($truthy);
    if ($yes(40)) { $o = array(); for ($t = mt_rand(0, 13); $t > 0; $t--) $o[] = $pick($labels); $vo['journalNotesOld'] = $yes(90) ? $o : 'text'; }
    if ($yes(75)) {
        $m = array();
        for ($t = $yes(4) ? 45 : mt_rand(0, 8); $t > 0; $t--) {
            if ($yes(4)) { $m[] = $pick(array(null, 'x', 5, array())); continue; }
            $e = array('key' => $t > 8 ? 'nx' . $t : $pick($keys));
            if ($yes(4)) unset($e['key']);
            if ($yes(80)) $e['label'] = $pick($labels);
            if ($yes(30)) $e['mode'] = $pick(array('shared', 'x', null));
            foreach (array('export', 'who', 'when', 'off') as $k) if ($yes(25)) $e[$k] = $pick($truthy);
            if ($yes(20)) { $o = array(); for ($u = mt_rand(0, 12); $u > 0; $u--) $o[] = $pick($labels); $e['oldLabels'] = $yes(90) ? $o : 'x'; }
            $m[] = $e;
        }
        $vo['journalNotesMore'] = $yes(95) ? $m : $pick(array('x', null, 5, array('a' => array('key' => 'n1'))));
    }
    // as the server reads it: from the saved text
    $txt = json_encode($vo, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE | JSON_PRESERVE_ZERO_FRACTION);
    $back = json_decode($txt, true);
    $out[] = array('vo' => json_decode($txt), 'cols' => journalNotesColumns($back), 'all' => journalNotesColumns($back, true));
}
foreach (array('Notes', 'NOTES', ' notes', 'PI feedback', '', 'Notes 2') as $l) $out[] = array('label' => $l, 'who' => journalNotesWhoLabels($l));
echo json_encode($out, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
