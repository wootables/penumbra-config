<?php
// The values an import's rows are written into SQL with: numbers by their exact text in the JSON lane and in a text column
// of the literal lane; SQL Server's typed NULLs for a text column. Stage against the code before impfix8.
require __DIR__ . '/lift.php';
echo "APP under test: {$STAGE}shared_logic.php (contrast: {$LIVE}shared_logic.php)\n";
class PenumbraClobBind { public $data; public function __construct($d) { $this->data = (string)$d; } }
define('PENUMBRA_IMPORT_MAX_ROWS', 50000); define('PENUMBRA_IMPORT_REQUEST_MAX_ROWS', 100000); define('PENUMBRA_IMPORT_JSON_MIN_BYTES', 524288);
pnb_lift_load($STAGE . 'db_connection.php', array('penumbraImportTagSpans', 'penumbraImportTagNames', 'penumbraImportColumnIsNumeric', 'penumbraNumToSql'));
pnb_lift_load($STAGE . 'shared_logic.php', array('resolveImportDataTags', 'penumbraImportQualifiers', 'extractSubqueryTags', 'penumbraTagCloseAt',
    'penumbraSubqueryTagFields', 'penumbraOracleLiteralBody', 'penumbraCutNestedJson', 'penumbraUtf8SafeCut', 'penumbraNormalizeUtf8',
    'penumbraBuildOracleJsonRowset', 'penumbraSubqueryTransportPref', 'penumbraByteSafeChunks', 'penumbraImportAutoQuoteIsColumn'));
pnb_lift_load($LIVE . 'shared_logic.php', array('resolveImportDataTags', 'penumbraBuildOracleJsonRowset'),
    array('resolveImportDataTags' => 'resolveImportDataTags_LIVE', 'penumbraBuildOracleJsonRowset' => 'penumbraBuildOracleJsonRowset_LIVE'));
echo 'precision=' . ini_get('precision') . ' serialize_precision=' . ini_get('serialize_precision') . "\n";

function R($fn, $sql, $data, $db = 'oracle', &$binds = null) {
    try {
        if (is_array($binds)) $fn($sql, $data, $db, null, $binds); else $fn($sql, $data, $db);
        return $sql;
    } catch (Exception $e) { return 'EXCEPTION: ' . $e->getMessage(); }
}
$S = 'resolveImportDataTags'; $L = 'resolveImportDataTags_LIVE';

echo "== 1. JSON lane (an import big enough for it): a number by its exact text\n";
$rows = array(array('AMT' => 1234567.891234567, 'N' => 12345678901234567, 'F' => 0.1 + 0.2, 'T' => 'x', 'E' => 1.5e300, 'Z' => 0.5));
$cols = array('AMT', 'N', 'F', 'T', 'E', 'Z');
$b = array(); $bl = array();
penumbraBuildOracleJsonRowset($rows, $cols, array('T' => true), $b, false);
penumbraBuildOracleJsonRowset_LIVE($rows, $cols, array('T' => true), $bl, false);
$p = count($b) ? reset($b)->data : ''; $pl = count($bl) ? reset($bl)->data : '';
ok(strpos($pl, '"c0":"1234567.8912346"') !== false, 'live: 1234567.891234567 went as 1234567.8912346 (precision 14)', $pl);
ok(strpos($p, '"c0":"1234567.891234567"') !== false, 'stage: 1234567.891234567', $p);
ok(strpos($p, '"c1":"12345678901234567"') !== false && strpos($pl, '"c1":"12345678901234567"') !== false, 'an integer: whole in both', $p);
ok(strpos($p, '"c2":"0.30000000000000004"') !== false, 'stage: 0.1 + 0.2 as the literal lane writes it (penumbraNumToSql)', $p);
ok(strpos($p, '"c3":"x"') !== false && strpos($p, '"c4":"1.5E+300"') !== false && strpos($p, '"c5":"0.5"') !== false
   && strpos($pl, '"c4":"1.5E+300"') !== false && strpos($pl, '"c5":"0.5"') !== false, 'text, 1.5E+300 and 0.5: the same text as before', $p);
$lit = '';
$d1 = array('X' => array(array('AMT' => 1234567.891234567), array('AMT' => 2)));
$lit = R($S, "SELECT * FROM [IMPORT; name=X] x", $d1);
ok(strpos($lit, '1234567.891234567 AS "AMT"') !== false, 'the literal lane writes the same number (it always did)', $lit);
$GLOBALS['penumbra_subquery_transport'] = 'json';
$b = array();
$r = R($S, "SELECT * FROM [IMPORT; name=X] x", $d1, 'oracle', $b);
unset($GLOBALS['penumbra_subquery_transport']);
ok(strpos($r, 'JSON_TABLE') !== false && count($b) === 1 && strpos(reset($b)->data, '"1234567.891234567"') !== false,
   'through the resolver: the JSON lane carries 1234567.891234567', count($b) ? reset($b)->data : $r);

echo "== 2. literal lane: a number in a TEXT column by its exact text\n";
$d = array('X' => array(array('V' => 'abc'), array('V' => 1234567.891234567), array('V' => 7)));
$sql = "SELECT * FROM [IMPORT; name=X] x";
$r = R($S, $sql, $d); $rl = R($L, $sql, $d);
ok(strpos($rl, "'1234567.8912346' AS \"V\"") !== false, 'live: rounded to 14 digits', $rl);
ok(strpos($r, "'1234567.891234567' AS \"V\"") !== false && strpos($r, "'7' AS \"V\"") !== false && strpos($r, "'abc' AS \"V\"") !== false, 'stage: exact', $r);
$r = R($S, $sql, $d, 'mssql');
ok(strpos($r, "('1234567.891234567')") !== false, 'SQL Server too', $r);

echo "== 3. SQL Server: a text column's NULLs typed VARCHAR; text as before (never N'...')\n";
// (measured on PINS 2026-12-04) a VALUES column of nothing but bare NULLs has no type: MAX / MIN / COUNT(DISTINCT) /
// STRING_AGG of it failed (8117 / 8116). N'...' was tried and taken out: the connection passes the statement's bytes
// through as Windows-1252, so 'Nguyễn' arrives as its UTF-8 bytes in either form, and N'...' would only cost a
// VARCHAR column compared with it its index.
$d = array('X' => array(
    array('NAME' => 'Nguyễn', 'CODE' => 'abc', 'NOTE' => '', 'AMT' => 5, 'Q' => "O'Brien"),
    array('NAME' => '', 'CODE' => '', 'NOTE' => null, 'AMT' => '', 'Q' => "Ó'Brien"),
));
$r = R($S, $sql, $d, 'mssql'); $rl = R($L, $sql, $d, 'mssql');
ok(strpos($rl, "(VALUES ('Nguyễn','abc',NULL,5,'O''Brien'),(NULL,NULL,NULL,NULL,'Ó''Brien'))") !== false,
   "live: bare NULLs (a column of nothing but them has no type: MAX/MIN of it failed, 8117)", $rl);
ok(strpos($r, "(VALUES ('Nguyễn','abc',CAST(NULL AS VARCHAR(4000)),5,'O''Brien'),"
             . "(CAST(NULL AS VARCHAR(4000)),CAST(NULL AS VARCHAR(4000)),CAST(NULL AS VARCHAR(4000)),NULL,'Ó''Brien'))") !== false,
   "stage: each text column's NULL typed VARCHAR(4000), a number column's NULL bare, the text as before", $r);
ok(strpos($r, "N'") === false, "stage: no N'...' anywhere, text past ASCII included", $r);
ok(strpos($r, 'AS t([NAME],[CODE],[NOTE],[AMT],[Q])') !== false, 'the column list unchanged', $r);
$r = R($S, "SELECT * FROM [IMPORT; name=X] x WHERE x.CODE = 'abc'", array('X' => array(array('CODE' => 'abc'), array('CODE' => 'def'))), 'mssql');
ok(strpos($r, "N'") === false && strpos($r, 'CAST(') === false, 'text with no blanks: no CAST (byte-identical to before)', $r);

echo "== 4. Oracle: unchanged\n";
$same = true;
$cases = array(
    array($sql, $d),
    array($sql, array('X' => array(array('A' => 1, 'B' => ''), array('A' => '', 'B' => 'b')))),
    array("SELECT * FROM [IMPORT; name=X] x", array('X' => array(array('V' => 'Ünïcødé'), array('V' => null)))),
);
foreach ($cases as $c) { $a = R($S, $c[0], $c[1]); $l = R($L, $c[0], $c[1]); if ($a !== $l) { $same = false; echo "    differs:\n      stage: $a\n      live:  $l\n"; } }
ok($same, 'byte-identical to live on ' . count($cases) . ' Oracle statements (no N, NULL / CAST(NULL AS NUMBER) as before)');
done();
