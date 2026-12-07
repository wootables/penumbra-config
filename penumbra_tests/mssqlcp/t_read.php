<?php
// t_read: what comes back. query.php reads each cell through penumbraProcessOutputRow (shared_logic.php): a value that is
// not UTF-8 (SQL Server text over pdo_odbc) was read as ISO-8859-1, and is read as Windows-1252 now. Literals go out in
// 1252 too since mssqlcp, so 'FY25 – FY26' comes back as 0x96 and must still show as typed. Also get_autofill_values.php.
require __DIR__ . '/lift.php';
error_reporting(E_ALL);
set_error_handler(function ($no, $str, $file, $line) { echo "  FAIL php notice: $str (line $line)\n"; $GLOBALS['FAIL']++; return true; });
pnb_lift_load($STAGE . 'db_connection.php', array('penumbraCp1252Extras', 'penumbraUtf8Chr', 'penumbraCp1252ByteMap',
    'penumbraCp1252FromUtf8Map', 'penumbraCp1252ToUtf8', 'penumbraMssqlCp1252Text'));
pnb_lift_load($STAGE . 'shared_logic.php', array('penumbraProcessOutputRow'));
pnb_lift_load($LIVE . 'shared_logic.php', array('penumbraProcessOutputRow'), array('penumbraProcessOutputRow' => 'base_penumbraProcessOutputRow'));
pnb_lift_load($STAGE . 'get_autofill_values.php', array('penumbraAutofillUtf8'));
ok(!pnb_has_def($LIVE . 'get_autofill_values.php', 'penumbraAutofillUtf8'), 'base: autofill handed values to json_encode() as fetched');

$RX = '/^(?:P\d{8}|\d{9,12})$/';   // a resolver pattern of the same shape (no cell below matches it)
function cell_new($v) { $r = array('c' => $v); penumbraProcessOutputRow($r, '@@JSON', '@@HTML', $GLOBALS['RX']); return $r['c']; }
function cell_old($v) { $r = array('c' => $v); base_penumbraProcessOutputRow($r, '@@JSON', '@@HTML', $GLOBALS['RX']); return $r['c']; }

echo "=== a cell that is not UTF-8 ===\n";
$same = array(); $diff = array();
for ($b = 0x80; $b <= 0xFF; $b++) {
    $v = 'x' . chr($b) . 'y';
    if (cell_new($v) === cell_old($v)) $same[] = $b; else $diff[] = $b;
}
ok(count($same) === 101 && min($same) === 0x81 && array_diff(range(0xA0, 0xFF), $same) === array(),
    '0xA0-0xFF and the five bytes 1252 leaves undefined read exactly as before', count($same));
ok($diff === array_keys(penumbraCp1252Extras()), 'only the 27 bytes 0x80-0x9F that 1252 defines read differently', array_map('dechex', $diff));
ok(cell_new("St. Jude Children\x92s") === 'St. Jude Children’s' && cell_old("St. Jude Children\x92s") === "St. Jude Children\u{0092}s",
    "0x92: ’ now; the old reading was U+0092, an invisible control (PINS text with a Word quote showed 'Childrens')");
ok(cell_new("FY25 \x96 FY26 \x80") === 'FY25 – FY26 €' && cell_old("FY25 \x96 FY26 \x80") === "FY25 \u{0096} FY26 \u{0080}", '0x96 an en dash, 0x80 the euro sign');
ok(cell_new("Aret\xE9 Associates") === 'Areté Associates' && cell_old("Aret\xE9 Associates") === 'Areté Associates', "PINS's 'Aret\\xE9 Associates' shows as before");
ok(cell_new('Areté ’ 丁') === 'Areté ’ 丁' && cell_new('plain') === 'plain', 'a UTF-8 cell is untouched');
ok(cell_new('<b>') === '&lt;b&gt;' && cell_new("<\xE9>") === '&lt;é&gt;', 'escaping as before, after the reading');
ok(cell_new("@@JSON[\"\xE9\"]") === "@@JSON[\"\xE9\"]", '@@JSON cells are not read here (penumbraRepairStrayBytes, as before)');
ok(cell_new(null) === null && cell_new(12) === 12, 'NULL and numbers untouched');

echo "=== a literal's round trip: typed -> out in 1252 -> back -> shown ===\n";
$bad = array();
$chars = array(); for ($cp = 0xA0; $cp <= 0xFF; $cp++) $chars[] = mb_chr($cp, 'UTF-8');
foreach (penumbraCp1252Extras() as $cp) $chars[] = mb_chr($cp, 'UTF-8');
foreach ($chars as $ch) {
    $typed = "a{$ch}b";
    $back = penumbraMssqlCp1252Text($typed);   // what SQL Server gets, and hands back for SELECT '<typed>'
    if (cell_new($back) !== htmlspecialchars($typed, ENT_QUOTES, 'UTF-8')) $bad[] = $ch;
}
ok(!$bad, 'every 1252 character (0xA0-0xFF and the 27 extras) shows as typed after the round trip', $bad);
ok(cell_old(penumbraMssqlCp1252Text('FY25 – FY26')) === "FY25 \u{0096} FY26", 'with the old reading the en dash would have vanished: why the reading changed with the sending');
ok(cell_new(penumbraMssqlCp1252Text('丁 é')) === '丁 é', 'a literal 1252 cannot hold went out as before and shows as before');

echo "=== autofill (get_autofill_values.php) ===\n";
$A = 'penumbraAutofillUtf8';
ok($A("Aret\xE9 Associates") === 'Areté Associates', 'a PINS value in 1252 reads as UTF-8');
ok($A('Areté Associates') === 'Areté Associates' && $A('Plain') === 'Plain' && $A('') === '', 'UTF-8, ASCII, empty: untouched');
ok($A(null) === null && $A(62378) === 62378, 'NULL and numbers untouched');
$list = array(array('label' => "Aret\xE9 Associates", 'value' => "Aret\xE9 Associates"), array('label' => 'Plain', 'value' => 'Plain'));
ok(json_encode($list) === false, 'base: one 1252 value made json_encode() fail - the prompt list came back EMPTY');
$fixed = array_map(function ($r) use ($A) { return array('label' => $A($r['label']), 'value' => $A($r['value'])); }, $list);
$enc = json_encode($fixed);
ok($enc !== false && json_decode($enc, true) === array(array('label' => 'Areté Associates', 'value' => 'Areté Associates'), array('label' => 'Plain', 'value' => 'Plain')),
    'stage: the list encodes, Areté Associates and all', $enc);
ok(penumbraMssqlCp1252Text($fixed[0]['value']) === "Aret\xE9 Associates", 'a picked value goes back out as the bytes it came from');
$src = file_get_contents($STAGE . 'get_autofill_values.php');
ok(substr_count($src, 'penumbraAutofillUtf8($label)') === 1 && substr_count($src, 'penumbraAutofillUtf8($value)') === 2, 'stage: both fetch loops read their values through it');
done();
