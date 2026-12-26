<?php
// t_late.php <mirror made by ag/sched/mkmir.py> <build>: late finds of the schedule part that touch the journal (2026-12-23, ntsweep)
//   WC  a task's watched columns: an ignored who / when column is left out; all four kinds of task read old names
//   XL  Excel's cell limit in the units Excel counts
//   GO  a text or lookup column's groups in the page's order
require __DIR__ . '/boot_sched.php';
$F = array(array('type' => 'text', 'key' => 'nextstep', 'label' => 'Next step', 'oldLabels' => array('To do')));
$rows = array(array('ID' => '1', 'T' => 'a'), array('ID' => '2', 'T' => 'b'));
t_store(array('nextstep' => array(1 => 'x')));
$GLOBALS['DB']['marks'] = array(array('TOGGLE_KEY' => 'done', 'ROW_KEY' => '1', 'UPDATED_BY' => 'jdoe', 'UPDATED_ON' => '2026-12-20'));
$r = t_run($rows, t_state($F, array('journalToggles' => array(array('key' => 'done', 'label' => 'Complete', 'oldLabels' => array('Done'))), 'journalToggleWho' => true)));
$m = function ($cols) use ($r) { return penumbra_task_change_columns($cols, $r); };
chk('WC-who', $m(array('COMPLETE', '!COMPLETE BY')) === array('COMPLETE') && $m(array('COMPLETE', '!COMPLETE ON', '!T')) === array('COMPLETE', '!T'), json_encode(array($m(array('COMPLETE', '!COMPLETE BY')), $m(array('COMPLETE', '!COMPLETE ON', '!T')))));
chk('WC-who-field', $m(array('NEXT STEP', '!NEXT STEP SET ON', '!NEXT STEP SET BY')) === array('NEXT STEP'), json_encode($m(array('NEXT STEP', '!NEXT STEP SET ON', '!NEXT STEP SET BY'))));
$x = $m(array('COMPLETE BY')); chk('WC-who-watched', $x === array('COMPLETE'), json_encode($x));
$x = $m(array('Done', '!To do', 'T')); chk('WC-old', array_map('strtoupper', $x) === array('COMPLETE', '!NEXT STEP', 'T'), json_encode($x));
$x = penumbra_split_change_columns($m(array('!COMPLETE BY'))); chk('WC-who-alone', !$x['keys'] && !$x['ignore'], json_encode($x));
$on = penumbra_signature_rows($r['data'], $r, array('COMPLETE')); $sig = generate_snapshot_signature($on, $m(array('COMPLETE', '!COMPLETE BY')));
$off = array_map(function ($q) { foreach ($q as $k => $v) if (strtoupper($k) === 'COMPLETE') $q[$k] = ($v === '1') ? '0' : $v; return $q; }, $on);
chk('WC-tick', $sig !== generate_snapshot_signature($off, $m(array('COMPLETE', '!COMPLETE BY'))), $sig);
$src = str_replace("\r\n", "\n", file_get_contents(APP . '/schedule_runner.php'));
preg_match_all('/\$(?:email|drop|dbdump)_change_columns\s*=\s*isset\(\$options\[\'change_columns\'\]\)[^;]*;|\$snap_change_columns = penumbra_task_change_columns\([^;]*;/', $src, $g);
$bad = array_filter($g[0], function ($s) { return strpos($s, 'penumbra_task_change_columns(') === false; });
chk('WC-gates', count($g[0]) === 4 && !$bad, count($g[0]) . ' ' . json_encode(array_values($bad)));
// the whole way: what a task that watches these columns signs, before and after a change (an option, a tick, a data column), with the columns shown and hidden
$F2 = array(array('key' => 'stat', 'type' => 'pick', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => 'A'), array('id' => 'o2', 'label' => 'B'))), array('key' => 'nextstep', 'type' => 'text', 'label' => 'Next step'));
$sg = function ($watch, $amt, $mark, $opt, $txt, $top) use ($F2) {
    $GLOBALS['DB']['marks'] = $mark ? array(array('TOGGLE_KEY' => 'done', 'ROW_KEY' => '2', 'UPDATED_BY' => 'jdoe', 'UPDATED_ON' => '2026-12-20')) : array(); t_store(array('stat' => array('1' => $opt), 'nextstep' => array('1' => $txt)));
    journalTaskChangeCols($watch); $r = t_run(array(array('ID' => '1', 'AMOUNT' => (string)$amt), array('ID' => '2', 'AMOUNT' => '7')), t_state($F2, array('journalToggleWho' => true, 'journalToggles' => array(array('key' => 'done', 'label' => 'Done'))), $top));
    $w = penumbra_task_change_columns($watch, $r); $x = generate_snapshot_signature(penumbra_signature_rows(journalStripWhoCols($r['data'], $r), $r, $w), $w, true); journalTaskChangeCols(null); return $x;
};
foreach (array(array(array('STATUS', '!STATUS BY'), 'o'), array(array('ID', 'STATUS', '!STATUS ON'), 'o'), array(array('NEXT STEP', '!NEXT STEP SET BY'), 't'), array(array('DONE', '!DONE BY'), 'd'), array(array('AMOUNT', 'DONE', '!DONE BY'), 'da'), array(array('ID', '!DONE BY'), ''),
               array(array('STATUS', '!DONE'), 'o'), array(array('STATUS BY'), 'o'), array(array('STATUS', '!STATUS'), 'da', ''), array(array('AMOUNT', '!NEXT STEP'), 'a')) as $c) {
    foreach (array('' => array(), ' hidden' => array('columnOrder' => array('#', '__JOURNAL_TOGGLE__done', '__JOURNAL_FIELD__stat', '__JOURNAL_FIELD__nextstep', 0, 1), 'visibleColumns' => array('#', 0))) as $vn => $top) {
        $b = $sg($c[0], 100, false, 'o1', 'x', $top); $seen = ''; $want = ($vn !== '' && isset($c[2])) ? $c[2] : $c[1];   // marked both ways = ignored: every other column the output shows is watched
        foreach (array('o' => array(100, false, 'o2', 'x'), 't' => array(100, false, 'o1', 'y'), 'd' => array(100, true, 'o1', 'x'), 'a' => array(999, false, 'o1', 'x')) as $k => $v) if ($sg($c[0], $v[0], $v[1], $v[2], $v[3], $top) !== $b) $seen .= $k;
        chk('WC-seen ' . json_encode($c[0]) . $vn, $seen === $want, 'seen "' . $seen . '" want "' . $want . '"');
    }
}
$units = function ($s) { return strlen(mb_convert_encoding($s, 'UTF-16LE', 'UTF-8')) / 2; };
$say = function ($n) { return '... (' . number_format($n) . ' more characters; download CSV or JSON for all of it)'; };
$plain = str_repeat('a', 40000); chk('XL-plain', _xlsx_cell_cap($plain) === str_repeat('a', 32600) . $say(7400) && _xlsx_cell_cap(str_repeat('a', 32700)) === str_repeat('a', 32700));
$e = str_repeat("\xF0\x9F\x98\x80", 200) . str_repeat('b', 32450); $c = _xlsx_cell_cap($e);
chk('XL-emoji', $units($c) <= 32767 && mb_check_encoding($c, 'UTF-8') && substr($c, -strlen($say(250))) === $say(250), $units($c) . ' ' . substr($c, -70));
$e = 'a' . str_repeat("\xF0\x9F\x98\x80", 40000); $c = _xlsx_cell_cap($e); chk('XL-all-emoji', $units($c) <= 32767 && mb_check_encoding($c, 'UTF-8') && strpos($c, "\xF0\x9F\x98\x80... (") !== false, $units($c));
$e = str_repeat("\xF0\x9F\x98\x80", 30) . str_repeat('c', 32600); chk('XL-fits', _xlsx_cell_cap($e) === $e);
$e = str_repeat("\xC3\xA9", 32700); chk('XL-accents', _xlsx_cell_cap($e) === $e);
// GO  a text or lookup column's groups in the page's order, and the first N of them
$T = array('Zed', 'apple pie', "\xC3\x89mile", 'Banana', 'emu', 'Apple', 'zebra', '', 'R&D plan', '$200', '$1,000', 'r&d lab');
$rows = array(); foreach ($T as $i => $x) $rows[] = array('ID' => (string)$i, 'T' => ($i % 2) ? 'one' : 'two');
$v = array(); foreach ($T as $i => $x) if ($x !== '') $v[$i] = $x;
$want = array('$200', '$1,000', 'Apple', 'apple pie', 'Banana', "\xC3\x89mile", 'emu', 'r&d lab', 'R&D plan', 'zebra', 'Zed', '[Blank]');
$LK = array('type' => 'lookup', 'key' => 'reviewer', 'label' => 'Reviewer', 'source' => 'P.NAME:ID', 'strict' => false);
$names = function ($r) { return array_map(function ($k) { return html_entity_decode((string)$k, ENT_QUOTES, 'UTF-8'); }, array_keys($r['data'])); };
t_store(array('nextstep' => $v)); $r = t_run($rows, t_state($F, array(), array('groupBy' => 'Next step'))); chk('GO-text', $names($r) === $want, json_encode($names($r), JSON_UNESCAPED_UNICODE));
$r = t_run($rows, t_state($F, array(), array('groupBy' => 'Next step', 'groupSort' => array('key' => 'label', 'dir' => 'desc')))); chk('GO-desc', $names($r) === array_reverse($want), json_encode($names($r), JSON_UNESCAPED_UNICODE));
$r = t_run($rows, t_state($F, array(), array('groupBy' => 'Next step', 'groupLimit' => array('n' => 4, 'dir' => 'top')))); chk('GO-first', array_slice($names($r), 0, 4) === array_slice($want, 0, 4), json_encode($names($r), JSON_UNESCAPED_UNICODE));
t_store(array('reviewer' => array_map(function ($x) { return '7' . crc32($x) . "\x1f" . $x; }, $v))); $r = t_run($rows, t_state(array($LK), array(), array('groupBy' => 'Reviewer'))); chk('GO-lookup', $names($r) === $want, json_encode($names($r), JSON_UNESCAPED_UNICODE));
t_store(array('nextstep' => $v)); $r = t_run($rows, t_state($F, array(), array('groupBy' => 'T,Next step'))); $one = array(); foreach ($names($r) as $n) if (strpos($n, 'one > ') === 0) $one[] = substr($n, 6);
$w1 = array_values(array_filter($want, function ($x) use ($T) { $i = array_search($x === '[Blank]' ? '' : $x, $T, true); return $i % 2 === 1; })); chk('GO-second-level', $one === $w1, json_encode(array($one, $w1), JSON_UNESCAPED_UNICODE));
// by what was typed, not by its HTML encoding (&gt; comes before &lt;)
$rows2 = array(); foreach (array('>30 days', 'abc', '<30 days', '') as $i => $x) $rows2[] = array('ID' => (string)$i, 'T' => 'one');
t_store(array('nextstep' => array('0' => '>30 days', '1' => 'abc', '2' => '<30 days'))); $r = t_run($rows2, t_state($F, array(), array('groupBy' => 'Next step')));
chk('GO-signs', $names($r) === array('<30 days', '>30 days', 'abc', '[Blank]'), json_encode($names($r), JSON_UNESCAPED_UNICODE));
// FC  the conditions of highlight rules, count() and skip conditions read a filter's text as the filter does (late2_cases.json: t_late2.php, .py)
$js = json_decode(file_get_contents(__DIR__ . '/late2_cases.json'), true);
$R1 = array(array('ID' => 'R1', 'TITLE' => 'Grant award', 'DEPT' => '5', 'LINK' => 'http://x.edu/a and b', 'NOTE' => ''), array('ID' => 'R2', 'TITLE' => 'Final report', 'DEPT' => '5', 'LINK' => '', 'NOTE' => ''),
    array('ID' => 'R3', 'TITLE' => 'award of a Grant', 'DEPT' => '7', 'LINK' => 'http://x.edu/a', 'NOTE' => "Don't"), array('ID' => 'R4', 'TITLE' => 'He said "hi"', 'DEPT' => '7', 'LINK' => '', 'NOTE' => 'a (b'));
$R2 = array(array('ID' => 'R1', 'QCOL' => "Don't", 'TITLE' => 'a=b', "DEAN'S NOTE" => 'x'), array('ID' => 'R2', 'QCOL' => "Don't", 'TITLE' => 'a = b', "DEAN'S NOTE" => 'y'),
    array('ID' => 'R3', 'QCOL' => 'other', 'TITLE' => 'a=b', "DEAN'S NOTE" => 'x'), array('ID' => 'R4', 'QCOL' => "L'\xC3\xA9t\xC3\xA9", 'TITLE' => 'p<q', "DEAN'S NOTE" => ''));
foreach (array('paren' => $R1, 'apos' => $R2) as $set => $rs) foreach ($js[$set] as $c) {
    $t = parse_format_condition($c[0], array_keys($rs[0])); $o = array(); foreach ($rs as $x) if (evaluate_format_condition($x, $t)) $o[] = $x['ID']; $g = implode(',', $o);
    if ($c[1] === null) echo 'as  FC ', $c[0], ' -> ', $g, "\n"; else chk('FC-' . $set . ' ' . $c[0], $g === $c[1], 'got ' . $g . ' want ' . $c[1]);
}
echo 'TOTAL pass=', $GLOBALS['pass'], ' fail=', $GLOBALS['fail'], "\n";
