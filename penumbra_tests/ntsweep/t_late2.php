<?php
// The filter values of patch_late.py on the server (ntsweep, 2026-12-23): php t_late2.php <build>. The page's twin: t_late2.py.
error_reporting(E_ALL & ~E_DEPRECATED & ~E_NOTICE & ~E_WARNING);
$b = rtrim(str_replace('\\', '/', $argv[1]), '/');
require $b . '/journal_export.php'; require $b . '/penumbra_search.php';
$pass = 0; $fail = 0;
function ck($id, $got, $want) { global $pass, $fail; if ($got === $want) { $pass++; echo "ok   $id\n"; } else { $fail++; echo "BUG  $id  got " . json_encode($got, JSON_UNESCAPED_UNICODE) . ' want ' . json_encode($want, JSON_UNESCAPED_UNICODE) . "\n"; } }
function ids($rows, $q, $res = null) { $o = array(); foreach (php_apply_search_filter($rows, 'standard', $q, null, $res) as $r) $o[] = $r['ID']; return implode(',', $o); }
// an apostrophe inside a word
$rows = array(array('ID' => 'R1', 'QCOL' => "Don't", 'TITLE' => 'a=b', "DEAN'S NOTE" => 'x'), array('ID' => 'R2', 'QCOL' => "Don't", 'TITLE' => 'a = b', "DEAN'S NOTE" => 'y'),
    array('ID' => 'R3', 'QCOL' => 'other', 'TITLE' => 'a=b', "DEAN'S NOTE" => 'x'), array('ID' => 'R4', 'QCOL' => "L'été", 'TITLE' => 'p<q', "DEAN'S NOTE" => ''));
$js = json_decode(file_get_contents(__DIR__ . '/late2_cases.json'), true);
foreach ($js['apos'] as $c) ck('apos ' . $c[0], ids($rows, $c[0]), $c[1]);
// the word empty in quotes
$rows = array(array('ID' => 'R1', 'AGE' => '5', 'T' => 'the empty box'), array('ID' => 'R2', 'AGE' => '', 'T' => 'x'), array('ID' => 'R3', 'AGE' => '7', 'T' => ''));
foreach ($js['empty'] as $c) ck('empty ' . $c[0], ids($rows, $c[0]), $c[1]);
// an option's old name between slashes: the resolver as journal_export.php makes it (fieldOpts: labels now, and old => now)
$res = array('fieldOpts' => array('STATUS' => array('cur' => array('DONE' => 1, 'IN REVIEW' => 1, 'OPEN' => 1), 'old' => array('FINISHED' => 'Done', 'REVIEW' => 'In review', 'OPEN' => 'Done'))));
foreach ($js['old'] as $c) {
    $p = _journal_field_option_conditions(array(array('type' => 'condition', 'column' => $c[0], 'op' => $c[1], 'value' => $c[2])), $res);
    ck('old ' . implode(' ', array($c[0], $c[1], $c[2])), $p[0]['value'], $c[3]);
}
// a quote, //...// or /.../ right behind an opening parenthesis; a value in parentheses and an unclosed one (null) read as before: t_late2.py compares them
$rows = array(array('ID' => 'R1', 'TITLE' => 'Grant award', 'DEPT' => '5', 'LINK' => 'http://x.edu/a and b', 'NOTE' => ''), array('ID' => 'R2', 'TITLE' => 'Final report', 'DEPT' => '5', 'LINK' => '', 'NOTE' => ''),
    array('ID' => 'R3', 'TITLE' => 'award of a Grant', 'DEPT' => '7', 'LINK' => 'http://x.edu/a', 'NOTE' => "Don't"), array('ID' => 'R4', 'TITLE' => 'He said "hi"', 'DEPT' => '7', 'LINK' => '', 'NOTE' => 'a (b'));
foreach ($js['paren'] as $c) { $g = ids($rows, $c[0]); if ($c[1] === null) echo 'as   ', $c[0], ' -> ', $g, "\n"; else ck('paren ' . $c[0], $g, $c[1]); }
// the dashboard's router: a group that names a column the report lacks
foreach ($js['route'] as $c) { $r = penumbra_route_dash_search(json_encode(array('p' => '', 'f' => $c[0])), array('#', 'DEPT', 'AWARD_DATE', 'Due date', 'NEXT STEP', 'TITLE')); ck('route ' . $c[0][count($c[0]) > 1 ? 1 : 0][1], array($r['text'], implode('|', $r['skipped'])), array($c[1], $c[2])); }
// (2026-12-25, setaside) ...the pieces a dashboard sends (t_dashjs.py), at tiles with every column, with DEPT and TITLE alone and with STATUS too
$dcols = array(array('#', 'DEPT', 'STATUS', 'NEXT STEP', 'COLLEGE', 'Due date', 'PROJECT STATUS', 'TITLE'), array('#', 'DEPT', 'TITLE'), array('#', 'DEPT', 'TITLE', 'STATUS'));
foreach ($js['dash'] as $c) foreach (array('all', 'few', 'status') as $i => $k) {
    $r = penumbra_route_dash_search(json_encode(array('p' => '', 'f' => $c[1])), $dcols[$i]); ck('dash ' . $k . ' ' . $c[0], array($r['text'], implode('|', $r['skipped'])), $c[2 + $i]);
}
// ...and the rows: a tile that has the column shows the ones the filter means, one without it all of them
$drows = array(array('ID' => 'R1', 'DEPT' => '5', 'STATUS' => 'Done', 'NEXT STEP' => 'waiting', 'COLLEGE' => 'Engineering'), array('ID' => 'R2', 'DEPT' => '5', 'STATUS' => 'Open', 'NEXT STEP' => 'filed', 'COLLEGE' => 'Sciences'), array('ID' => 'R3', 'DEPT' => '7', 'STATUS' => 'Done', 'NEXT STEP' => '', 'COLLEGE' => 'Sciences'));
foreach (array(array('("NEXT STEP" = waiting or DEPT = 7)', 'R1,R3', 'R1,R2,R3'), array('(COLLEGE Eng or DEPT = 7)', 'R1,R3', 'R1,R2,R3'), array('Next step = waiting', 'R1', 'R1,R2,R3'), array('Next step contains wait', 'R1', 'R1,R2,R3'), array('Open = {STATUS}', 'R2', 'R1,R2,R3'), array('(Open = {STATUS} or DEPT = 7)', 'R2,R3', 'R1,R2,R3')) as $c) {
    $sent = null; foreach ($js['dash'] as $x) if ($x[0] === $c[0]) $sent = $x[1];
    foreach (array($drows, array_map(function ($x) { return array('ID' => $x['ID'], 'DEPT' => $x['DEPT']); }, $drows)) as $i => $d) {
        $r = penumbra_route_dash_search(json_encode(array('p' => '', 'f' => $sent)), penumbra_search_known_columns($d));
        ck('dash rows ' . ($i ? 'without the column ' : '') . $c[0], $r['text'] === '' ? implode(',', array_column($d, 'ID')) : ids($d, $r['text']), $c[1 + $i]);
    }
}
echo ($fail ? 'RED' : 'GREEN') . " pass $pass fail $fail\n"; exit($fail ? 1 : 0);
