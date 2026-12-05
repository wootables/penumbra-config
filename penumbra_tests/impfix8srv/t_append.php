<?php
// manage_imports.php: rows added to an import (append) with an amount written as amounts are (1,500  $1,500.00  (250))
// in a number column; the answers of append and duplicate. Stage against the code before impfix8 (_LIVE).
require __DIR__ . '/lift.php';
echo "APP under test: {$STAGE}manage_imports.php (contrast: {$LIVE}manage_imports.php)\n";
pnb_lift_load($STAGE . 'manage_imports.php', array('pnbImportColumns', 'pnbImportNumText', 'pnbImportAppendRows'));
pnb_lift_load($LIVE . 'manage_imports.php', array('pnbImportAppendRows'), array('pnbImportAppendRows' => 'pnbImportAppendRows_LIVE'));

echo "== 1. pnbImportNumText\n";
$cases = array(
    array('1500', '1500'), array('1,500', '1500'), array('$1,500.00', '1500.00'), array(' $ 2,000.50 ', '2000.50'), array('(250)', '-250'),
    array('-$75', '-75'), array('$-75', '-75'), array('+5', '5'), array('.5', '0.5'), array('-.5', '-0.5'), array('1,500,000.25', '1500000.25'),
    array('-0', '0'), array('0.00', '0.00'), array('( 1,250.5 )', '-1250.5'), array('123456789012345', '123456789012345'),
    array('1,50', null), array('15,00', null), array('0012', null), array('(-5)', null), array('--5', null), array('TBD', null), array('1e5', null),
    array('1234567890123456', null), array('1.12345678901', null), array('$', null), array('', null), array('-', null), array('()', null),
    array('1 500', null), array('12,345,67', null), array('$$5', null), array('5-', null), array('0x1A', null),
);
$bad = array();
foreach ($cases as $c) { $g = pnbImportNumText($c[0]); if ($g !== $c[1]) $bad[] = json_encode($c[0]) . ' -> ' . json_encode($g) . ' (want ' . json_encode($c[1]) . ')'; }
ok(!$bad, count($cases) . ' inputs: amounts read, anything else not a number (no rounding: 15 digits, 10 decimals)', implode('; ', $bad));

echo "== 2. pnbImportAppendRows: amounts into a number column\n";
$ex = array(array('ID' => 1, 'AMT' => 100, 'NAME' => 'a'), array('ID' => 2, 'AMT' => 250.5, 'NAME' => 'b'));
$new = array(
    array('ID' => '3', 'AMT' => '1,500', 'NAME' => 'c'), array('ID' => '4', 'AMT' => '$2,000.50', 'NAME' => 'd'),
    array('ID' => '5', 'AMT' => '(250)', 'NAME' => 'e'), array('ID' => '6', 'AMT' => '   ', 'NAME' => 'f'),
    array('ID' => '7', 'AMT' => 'TBD', 'NAME' => 'g'), array('ID' => '8', 'AMT' => '42', 'NAME' => '1,000'),
);
$r = pnbImportAppendRows($ex, $new, false); $rl = pnbImportAppendRows_LIVE($ex, $new, false);
$amt = function ($res) { return array_map(function ($x) { return $x['AMT']; }, array_slice($res['rows'], 2)); };
ok($amt($rl) === array('1,500', '$2,000.50', '(250)', '   ', 'TBD', 42), 'live: 1,500 / $2,000.50 / (250) / spaces stored as text (the column becomes text)', $amt($rl));
ok($amt($r) === array(1500, 2000.5, -250, null, 'TBD', 42), 'stage: 1500, 2000.5, -250, null; TBD stays text', $amt($r));
ok($r['text_in_number'] === array('AMT') && !isset($rl['text_in_number']), 'stage: AMT named in text_in_number', $r['text_in_number']);
ok($r['rows'][7]['NAME'] === '1,000' && $r['rows'][2]['ID'] === 3, 'a text column untouched (1,000 stays text); ID a number', $r['rows'][7]);
$r = pnbImportAppendRows($ex, array(array('ID' => '9', 'AMT' => '-1,234.5', 'NAME' => 'h')), false);
ok($r['ok'] && $r['rows'][2]['AMT'] === -1234.5 && $r['text_in_number'] === array(), 'all numbers: none named', $r);
$r = pnbImportAppendRows(array(array('A' => 'x')), array(array('A' => '1,500')), false);
ok($r['rows'][1]['A'] === '1,500' && $r['text_in_number'] === array(), 'a text column (the import holds no numbers): as typed', $r);
$r = pnbImportAppendRows($ex, array(array('id' => '10', 'amt' => '$5', 'name' => 'i', 'new' => '1,5')), true);
ok($r['ok'] && $r['rows'][2]['AMT'] === 5 && $r['rows'][2]['NEW'] === '1,5', 'case-blind names; a new column is text', $r);

echo "== 3. the answers\n";
$mi = file_get_contents($STAGE . 'manage_imports.php');
ok(strpos($mi, "'text_columns' => isset(\$merged['text_in_number']) ? \$merged['text_in_number'] : array(),") !== false, 'append answers text_columns');
$dup = pnb_cut($mi, "if (\$action === 'duplicate') {", "\n        exit;\n    }", true, true);
ok(strpos($dup, "'FILENAME'    => \$new_name . (preg_match('/(\\.[A-Za-z0-9]{1,5})\$/', (string)\$meta[0]['FILENAME'], \$pnbDupExt) ? \$pnbDupExt[1] : ''),") !== false
   && strpos($dup, "'filename'  => \$new_name . (isset(\$pnbDupExt[1]) ? \$pnbDupExt[1] : '')") !== false
   && strpos($dup, "'filename'  => \$new_name . (isset(\$pnbDupExt[1]) ? \$pnbDupExt[1] : '')") > strpos($dup, '$pnbDupExt)')
   && strpos($dup, "'filename'  => \$meta[0]['FILENAME']") === false, 'duplicate answers the COPY\'s file name (the source\'s was answered)', substr($dup, -600));
done();
