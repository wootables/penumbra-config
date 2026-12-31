<?php
// (2026-12-30, nofiles) "Allow file attachments" as it is saved and read: the REAL journalReportStateFlags + journalFilesOffFor, and the envelope lines of save_server_state.php
//   php -n test_nofiles_flags.php <app folder>
$app = $argv[1]; $MJ = str_replace("\r\n", "\n", file_get_contents("$app/manage_journal.php")); $SV = str_replace("\r\n", "\n", file_get_contents("$app/save_server_state.php"));
function lift($s, $n) { $a = strpos($s, "\nfunction $n("); $b = strpos($s, "\n}\n", $a); return substr($s, $a, $b - $a + 3); }
define('JOURNAL_FIELD_VALUE_RE', '/^[a-z0-9]+$/');
function readClobViaOci8($t, $c, $k, $id) { return $GLOBALS['ST'][$id]; }
foreach (array('journalSanitizeToggleKey', 'journalReportStateFlags', 'journalFilesOffFor') as $f) eval(lift($MJ, $f));
$bad = 0; $n = 0; function A($i, $ok) { global $bad, $n; $n++; if (!$ok) $bad++; echo ($ok ? 'PASS ' : 'FAIL ') . $i . "\n"; }
$J = function ($vo, $x = array()) { return json_encode($x + array('query' => 'select 1', 'viewOptions' => $vo)); };
$ST = array(1 => $J(array('journalEnabled' => true)), 2 => $J(array('journalEnabled' => true, 'journalNoFiles' => true)), 3 => $J(array('journalEnabled' => true, 'journalNoFiles' => false)),
    4 => '{"encrypted":true,"content":"abc","journal":true,"files":false}', 5 => '{"encrypted":true,"content":"abc","journal":true}', 6 => '{"encrypted":true,"content":"abc","journal":true,"files":true}',
    7 => '', 8 => '{"query":"select \'journalNoFiles\' from dual"}', 9 => '{"encrypted":true,"content":"abc","files":false}');
foreach (array(1 => false, 2 => true, 3 => false, 4 => true, 5 => false, 6 => false, 7 => false, 8 => false, 9 => true) as $id => $want) { A("state-$id", journalFilesOffFor(array('ID' => $id)) === $want); A("again-$id", journalFilesOffFor(array('ID' => $id)) === $want); }
$ST[2] = $ST[1]; journalReportStateFlags(array('ID' => 2), true); A('fresh', journalFilesOffFor(array('ID' => 2)) === false);
$ST[2] = $ST[4]; journalReportStateFlags(array('ID' => 2), true); $ST[2] = $ST[5]; journalReportStateFlags(array('ID' => 2), true); A('fresh-sealed', journalFilesOffFor(array('ID' => 2)) === false);
A('none', journalFilesOffFor(null) === false);
$a = strpos($SV, "        if (array_key_exists('files', \$decoded_input_state)"); $code = substr($SV, $a, strpos($SV, "\n        }\n", $a) - $a + 11);
foreach (array(array(array('files' => false), true), array(array('files' => true), false), array(array('files' => 'x'), false), array(array('files' => null), false), array(array(), false)) as $i => $c) {
    $decoded_input_state = $c[0] + array('encrypted' => true); $state_data_json = json_encode($decoded_input_state); eval($code); A("envelope-$i", (strpos($state_data_json, '"files":false') !== false) === $c[1] && (strpos($state_data_json, '"files"') !== false) === $c[1]);
}
echo "PASS: " . ($n - $bad) . "   FAIL: $bad\nRESULT: " . ($bad ? 'RED' : 'GREEN') . "\n";
