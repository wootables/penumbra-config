<?php
// A snapshot copied to an import: column names as every other import has them (UPPER CASE, COLUMN for a blank one, a
// repeat numbered _2, _3), and a copy over an import made before that keeps that import's names. Stage against the
// code before impfix8 (_LIVE).
require __DIR__ . '/lift.php';
echo "APP under test: {$STAGE}db_connection.php (contrast: {$LIVE}db_connection.php)\n";
echo 'mb_strtoupper: ' . (function_exists('mb_strtoupper') ? 'yes' : 'no (php -n: strtoupper, ASCII letters only)') . "\n";
define('PENUMBRA_IMPORT_MAX_ROWS', 50000); define('PENUMBRA_IMPORT_MAX_PER_USER', 100);
pnb_lift_load($STAGE . 'db_connection.php', array('penumbraImportRowsFromSnapshotRows', 'penumbraImportColumnIsNumeric', 'penumbraNumToSql', 'penumbraCreateImport'));
pnb_lift_load($LIVE . 'db_connection.php', array('penumbraImportRowsFromSnapshotRows', 'penumbraCreateImport'),
    array('penumbraImportRowsFromSnapshotRows' => 'penumbraImportRowsFromSnapshotRows_LIVE', 'penumbraCreateImport' => 'penumbraCreateImport_LIVE'));

echo "== 1. penumbraImportRowsFromSnapshotRows: UPPER CASE names\n";
$snap = array(
    array('signature' => 's1', 'rowData' => array('#' => 1, 'Award Id' => 'A1', 'Status' => 'Open', 'Amount' => '1500', 'status' => 'dup')),
    array('signature' => 's2', 'rowData' => array('#' => 2, 'Award Id' => 'A2', 'Status' => 'Closed', 'Amount' => '', ' ' => 'blank', 'STATUS_2' => 'x')),
);
$r = penumbraImportRowsFromSnapshotRows($snap);
$rl = penumbraImportRowsFromSnapshotRows_LIVE($snap);
ok(isset($rl[0]['Award Id']) && isset($rl[0]['Status']) && isset($rl[0]['status']), 'live: the report\'s letter case kept (Award Id, Status, status)', array_keys($rl[0]));
ok(array_keys($r[0]) === array('AWARD ID', 'STATUS', 'AMOUNT', 'STATUS_3'), 'stage: AWARD ID, STATUS, AMOUNT; status -> STATUS_3 (STATUS_2 is a column already)', array_keys($r[0]));
ok(array_keys($r[1]) === array('AWARD ID', 'STATUS', 'AMOUNT', 'COLUMN', 'STATUS_2'), 'stage: a blank name -> COLUMN, STATUS_2 kept', array_keys($r[1]));
ok($r[0]['STATUS'] === 'Open' && $r[0]['STATUS_3'] === 'dup' && $r[1]['COLUMN'] === 'blank' && $r[1]['STATUS_2'] === 'x', 'each value under its new name', $r);
ok($r[0]['AMOUNT'] === 1500 && $r[1]['AMOUNT'] === null && $rl[0]['Amount'] === 1500, 'a number column still typed: 1500, blank -> null', $r);
ok(!isset($r[0]['#']), "the '#' column still dropped");
$up = array(array('rowData' => array('AWARD_ID' => 'A1', 'AMT' => '2.50')), array('rowData' => array('AWARD_ID' => 'A2', 'AMT' => '3')));
ok(penumbraImportRowsFromSnapshotRows($up) === penumbraImportRowsFromSnapshotRows_LIVE($up), 'names already UPPER CASE: the same rows as live');
$wrap = array('_meta' => array('v' => 1), 'rows' => array(array('rowData' => array('a b' => '1'))));
ok(array_keys(penumbraImportRowsFromSnapshotRows($wrap)[0]) === array('A B'), 'the {_meta, rows} wrapper', penumbraImportRowsFromSnapshotRows($wrap));
$acc = penumbraImportRowsFromSnapshotRows(array(array('rowData' => array('año' => 'x'))));
$want = function_exists('mb_strtoupper') ? 'AÑO' : 'AñO';
ok(array_keys($acc[0]) === array($want), "a name past ASCII: $want", array_keys($acc[0]));
$rag = penumbraImportRowsFromSnapshotRows(array(array('rowData' => array('a' => '1')), array('rowData' => array('A' => '2', 'b' => 'x'))));
ok(array_keys($rag[0]) === array('A') && array_keys($rag[1]) === array('A_2', 'B'), 'ragged rows: a and A are two columns (A, A_2)', $rag);

echo "== 2. penumbraCreateImport: a copy over an import keeps that import's names\n";
$GLOBALS['T'] = array();
function penumbraNormalizeImportName($n) { return strtoupper(preg_replace('/[^A-Za-z0-9_]+/', '_', trim((string)$n))); }
function queryViaOci8($sql, $binds = array()) {
    $GLOBALS['T']['q'][] = $sql;
    if (strpos($sql, 'SELECT ID, REPORT_ID, FILENAME, ROW_COUNT FROM PENUMBRA_IMPORTS') !== false) {
        return $GLOBALS['T']['existing'] ? array(array('ID' => 7, 'REPORT_ID' => null, 'FILENAME' => 'old.csv', 'ROW_COUNT' => 1)) : array();
    }
    if (strpos($sql, 'COUNT(*)') !== false) return array(array('CNT' => 1));
    return array();
}
function readClobViaOci8($t, $c, $k, $id) { return $GLOBALS['T']['old']; }
function execClobUpdate($conn, $table, $cols, $clobCols, $where, $binds, $extra = array()) { $GLOBALS['T']['upd'] = $cols['IMPORT_DATA']; }
function execClobInsert($conn, $table, $cols, $clobCols, $extra = array()) { $GLOBALS['T']['ins'] = $cols['IMPORT_DATA']; }
function penumbraImportKeepFirst($u, $n) { return 9; }
function logPenumbraAudit($rid, $act, $b, $a) { $GLOBALS['T']['audit'][] = array($act, $b, $a); }
function getOci8Connection() { return null; }
function run($fn, $existing, $old, $rows) {
    $GLOBALS['T'] = array('existing' => $existing, 'old' => $old, 'upd' => null, 'ins' => null, 'audit' => array());
    $res = $fn('me', 'budget', 'snapshot: S', $rows, array('overwrite' => true));
    $j = $GLOBALS['T']['upd'] !== null ? $GLOBALS['T']['upd'] : $GLOBALS['T']['ins'];
    return array($res, json_decode((string)$j, true), $GLOBALS['T']);
}
$old = json_encode(array(array('Award Id' => 'A1', 'Status' => 'Open', 'Amount' => 5)));
$new = array(array('AWARD ID' => 'A9', 'STATUS' => 'New', 'AMOUNT' => 7, 'EXTRA' => 'e'), array('AWARD ID' => 'A8', 'STATUS' => 'Old', 'AMOUNT' => null, 'EXTRA' => ''));
list($res, $data, $t) = run('penumbraCreateImport', true, $old, $new);
list($resl, $datal) = run('penumbraCreateImport_LIVE', true, $old, $new);
ok($resl['code'] === 'ok' && array_keys($datal[0]) === array('AWARD ID', 'STATUS', 'AMOUNT', 'EXTRA'), 'live: the replaced import\'s columns renamed (Status -> STATUS) under its reports', $datal);
ok($res['code'] === 'ok' && $res['overwrote'] === true && array_keys($data[0]) === array('Award Id', 'Status', 'Amount', 'EXTRA'),
   'stage: Award Id, Status, Amount keep their case; a new column (EXTRA) as copied', $data);
ok($data[0]['Status'] === 'New' && $data[0]['Amount'] === 7 && $data[1]['Amount'] === null && $data[1]['Award Id'] === 'A8', 'the values under the kept names', $data);
ok($t['upd'] !== null && $t['ins'] === null, 'replaced in place (execClobUpdate), as before');
$aud = end($t['audit']);
ok($aud[0] === 'IMPORT_UPDATE' && strpos((string)$aud[1], 'Award Id') !== false, 'the audit row keeps the data replaced', $aud);

list($res, $data) = run('penumbraCreateImport', true, json_encode(array(array('AWARD ID' => 'A1', 'STATUS' => 'Open'))), $new);
ok(array_keys($data[0]) === array('AWARD ID', 'STATUS', 'AMOUNT', 'EXTRA'), 'over an UPPER CASE import: nothing renamed', $data);
list($res, $data) = run('penumbraCreateImport', true, json_encode(array(array('Status' => 'Open'))), array(array('STATUS' => 'a', 'Status' => 'b')));
ok($data[0] === array('STATUS' => 'a', 'Status' => 'b'), 'a row that has both names: neither overwritten', $data);
list($res, $data) = run('penumbraCreateImport', true, 'not json', $new);
ok($res['code'] === 'ok' && array_keys($data[0]) === array('AWARD ID', 'STATUS', 'AMOUNT', 'EXTRA'), 'old data that does not decode: written as copied', $data);
list($res, $data, $t) = run('penumbraCreateImport', false, null, $new);
ok($res['code'] === 'ok' && $res['overwrote'] === false && $t['ins'] !== null && array_keys($data[0]) === array('AWARD ID', 'STATUS', 'AMOUNT', 'EXTRA'),
   'a new import: inserted as copied', $data);
done();
