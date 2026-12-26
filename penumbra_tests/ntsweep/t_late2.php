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
echo ($fail ? 'RED' : 'GREEN') . " pass $pass fail $fail\n"; exit($fail ? 1 : 0);
