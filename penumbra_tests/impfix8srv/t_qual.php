<?php
// penumbraImportQualifiers, and resolveImportDataTags' auto-quote of a QUOTED column name (stage) against the code before
// impfix8 (_LIVE): a qualified name takes an import column's letter case only when its qualifier names the import's rows.
require __DIR__ . '/lift.php';
echo "APP under test: {$STAGE}shared_logic.php (contrast: {$LIVE}shared_logic.php)\n";
class PenumbraClobBind { public $data; public function __construct($d) { $this->data = (string)$d; } }
define('PENUMBRA_IMPORT_MAX_ROWS', 50000); define('PENUMBRA_IMPORT_REQUEST_MAX_ROWS', 100000); define('PENUMBRA_IMPORT_JSON_MIN_BYTES', 524288);
pnb_lift_load($STAGE . 'db_connection.php', array('penumbraImportTagSpans', 'penumbraImportTagNames', 'penumbraImportColumnIsNumeric', 'penumbraNumToSql'));
pnb_lift_load($STAGE . 'shared_logic.php', array('resolveImportDataTags', 'penumbraImportQualifiers', 'extractSubqueryTags', 'penumbraTagCloseAt',
    'penumbraSubqueryTagFields', 'penumbraOracleLiteralBody', 'penumbraCutNestedJson', 'penumbraUtf8SafeCut', 'penumbraNormalizeUtf8',
    'penumbraBuildOracleJsonRowset', 'penumbraSubqueryTransportPref', 'penumbraByteSafeChunks', 'penumbraImportAutoQuoteIsColumn'));
pnb_lift_load($LIVE . 'shared_logic.php', array('resolveImportDataTags'), array('resolveImportDataTags' => 'resolveImportDataTags_LIVE'));

function R($fn, $sql, $data, $db = 'oracle') {
    try { $fn($sql, $data, $db); return $sql; } catch (Exception $e) { return 'EXCEPTION: ' . $e->getMessage(); }
}
function Q($sql) {
    $q = array_keys(penumbraImportQualifiers($sql, extractSubqueryTags($sql, 'IMPORT')));
    sort($q);
    return implode(',', $q);
}
$S = 'resolveImportDataTags'; $L = 'resolveImportDataTags_LIVE';

echo "== 1. penumbraImportQualifiers: the names an import's rows go by in a statement\n";
$cases = array(
    array("SELECT * FROM T a JOIN [IMPORT; name=X] i ON a.ID = i.ID", 'I', 'the alias after a tag'),
    array("SELECT * FROM [IMPORT; name=X] AS imp WHERE 1 = 1", 'IMP', 'an AS alias'),
    array("SELECT * FROM [IMPORT; name=X] WHERE 1 = 1", '', 'a keyword after the tag is not a name'),
    array("SELECT * FROM [IMPORT; name=X]\nJOIN T t ON 1 = 1", '', 'nor is JOIN'),
    array("SELECT * FROM [IMPORT; name=X] i, T a", 'I', 'a comma list'),
    array("SELECT * FROM (SELECT * FROM [IMPORT; name=X]) t", 'T', 'a derived table'),
    array("SELECT * FROM (SELECT * FROM (SELECT * FROM [IMPORT; name=X]) a) b", 'A,B', 'nested blocks: each one around the tag'),
    array("WITH imp AS (SELECT * FROM [IMPORT; name=X]) SELECT * FROM imp", 'IMP', 'a WITH entry'),
    array("WITH imp (c1, c2) AS (SELECT A, B FROM [IMPORT; name=X]) SELECT * FROM imp", 'IMP', 'a WITH entry with a column list'),
    array("WITH a AS (SELECT 1 FROM dual), imp AS (SELECT * FROM [IMPORT; name=X]) SELECT * FROM imp", 'IMP', 'the WITH entry holding the tag, not the one before it'),
    array("SELECT * FROM [IMPORT; name=X] \"My imp\"", 'MY IMP', 'a quoted alias (upper-cased: which table, not which case)'),
    array("WITH imp AS (SELECT ')' AS p FROM [IMPORT; name=X] -- (\n) SELECT * FROM imp", 'IMP', "a ')' in a literal and a '(' in a comment are not SQL's"),
    array("WITH imp AS (SELECT q'[)]' AS p FROM [IMPORT; name=X] /* ) */) SELECT * FROM imp", 'IMP', "nor in q'[...]' or /* */"),
    array("SELECT * FROM T a WHERE a.ID IN (SELECT ID FROM [IMPORT; name=X]) AND a.Y = 1", '', 'an IN list: AND is not a name'),
    array("SELECT * FROM [IMPORT; name=X] x JOIN [IMPORT; name=Y] y ON x.ID = y.ID", 'X,Y', 'two tags'),
    array("SELECT * FROM T", '', 'no tag'),
);
foreach ($cases as $c) { $got = Q($c[0]); ok($got === $c[1], $c[2] . ' -> [' . $c[1] . ']', $got); }

echo "== 2. a mixed-case import (a snapshot copy made before impfix8): another table's quoted column keeps its case\n";
$mx = array('X' => array(array('Award Id' => 'A1', 'Status' => 'Open')));
$sql = "SELECT a.\"STATUS\", i.\"STATUS\" FROM AWARDS a JOIN [IMPORT; name=X] i ON a.AWARD_ID = i.\"AWARD ID\"";
$r = R($S, $sql, $mx); $rl = R($L, $sql, $mx);
ok(strpos($rl, 'SELECT a."Status", i."Status" FROM') !== false, 'live: a."STATUS" (an AWARDS column) became a."Status" (ORA-00904)', $rl);
ok(strpos($r, 'SELECT a."STATUS", i."Status" FROM') !== false && strpos($r, 'ON a.AWARD_ID = i."Award Id"') !== false,
   'stage: a."STATUS" kept; i."STATUS" and i."AWARD ID" take the import\'s case', $r);

$sql = "SELECT \"STATUS\" FROM [IMPORT; name=X] i";
ok(strpos(R($S, $sql, $mx), 'SELECT "Status" FROM') !== false && strpos(R($L, $sql, $mx), 'SELECT "Status" FROM') !== false, 'unqualified: the import\'s case, as before');

$sql = "WITH imp AS (SELECT * FROM [IMPORT; name=X]) SELECT imp.\"STATUS\", t.\"STATUS\" FROM imp JOIN T t ON 1 = 1";
$r = R($S, $sql, $mx); $rl = R($L, $sql, $mx);
ok(strpos($r, 'SELECT imp."Status", t."STATUS" FROM imp') !== false, 'a WITH entry: imp. takes the case, t. keeps its own', $r);
ok(strpos($rl, 't."Status"') !== false, 'live: t."STATUS" was changed too', $rl);

$sql = "SELECT d.\"STATUS\" FROM (SELECT * FROM [IMPORT; name=X]) d";
ok(strpos(R($S, $sql, $mx), 'SELECT d."Status" FROM') !== false, 'a derived table\'s alias takes the case');
$sql = "SELECT \"imp\".\"STATUS\" FROM [IMPORT; name=X] \"imp\"";
ok(strpos(R($S, $sql, $mx), 'SELECT "imp"."Status" FROM') !== false, 'a quoted alias takes the case');
$sql = "SELECT NC.T.\"STATUS\", a . \"STATUS\" FROM NC.T, T2 a, [IMPORT; name=X] i";
$r = R($S, $sql, $mx); $rl = R($L, $sql, $mx);
ok(strpos($r, 'SELECT NC.T."STATUS", a . "STATUS" FROM') !== false, 'schema.table."COL" and "a . COL" (spaces round the dot) keep their case', $r);
ok(strpos($rl, 'NC.T."Status"') !== false && strpos($rl, 'a . "Status"') !== false, 'live: both changed', $rl);
$sql = "SELECT a.\"Status\", i.\"Status\" FROM T a, [IMPORT; name=X] i";
ok(R($S, $sql, $mx) === R($L, $sql, $mx) && strpos(R($S, $sql, $mx), 'SELECT a."Status", i."Status" FROM') !== false, 'a name already in the import\'s case: untouched in both');

echo "== 3. an UPPER CASE import (every new copy): nothing to normalize\n";
$ux = array('X' => array(array('AWARD ID' => 'A1', 'STATUS' => 'Open')));
$sql = "SELECT a.\"STATUS\", i.\"STATUS\" FROM AWARDS a JOIN [IMPORT; name=X] i ON a.AWARD_ID = i.\"AWARD ID\"";
ok(R($S, $sql, $ux) === R($L, $sql, $ux) && strpos(R($S, $sql, $ux), 'SELECT a."STATUS", i."STATUS" FROM') !== false, 'byte-identical to live');
$sql = "SELECT a.\"status\", i.\"status\" FROM T a, [IMPORT; name=X] i";
$r = R($S, $sql, $ux); $rl = R($L, $sql, $ux);
ok(strpos($r, 'SELECT a."status", i."STATUS" FROM') !== false, 'a."status" (a lower-case column of T) kept; i."status" -> "STATUS"', $r);
ok(strpos($rl, 'SELECT a."STATUS", i."STATUS"') !== false, 'live: a."status" became a."STATUS"', $rl);

echo "== 4. the same answers as live where no qualified name meets a mixed-case import column\n";
$cases = array(
    array("SELECT CLUSTER, \"cluster\", b.CLUSTER FROM [IMPORT; name=C] b WHERE CLUSTER = 'CLUSTER'", array('C' => array(array('CLUSTER' => 'x')))),
    array("SELECT COUNT(*), DATE '2026-01-01', ORDER_NO FROM [IMPORT; name=D] d ORDER BY 1 DESC", array('D' => array(array('COUNT' => '1', 'DATE' => 'd', 'ORDER_NO' => '2')))),
    array("SELECT * FROM T WHERE ID IN (SELECT ID FROM [IMPORT; name=E]) AND NAME = 'Q'", array('E' => array(array('ID' => 5, 'NAME' => 'q')))),
    array("WITH w AS (SELECT * FROM [IMPORT; name=F]) SELECT START, END FROM w", array('F' => array(array('START' => '1', 'END' => '2')))),
    array("SELECT \"AWARD_ID\", x.\"AWARD_ID\" FROM [IMPORT; name=G] x", array('G' => array(array('award_id' => 'a')))),
    array("SELECT i.\"Award Id\", \"award id\" FROM [IMPORT; name=X] i", $mx),
);
$same = true;
foreach ($cases as $c) { $a = R($S, $c[0], $c[1]); $l = R($L, $c[0], $c[1]); if ($a !== $l) { $same = false; echo "    differs:\n      stage: $a\n      live:  $l\n"; } }
ok($same, 'byte-identical to live on ' . count($cases) . ' statements');
$r = R($S, "SELECT \"AWARD_ID\", x.\"AWARD_ID\" FROM [IMPORT; name=G] x", array('G' => array(array('award_id' => 'a'))));
ok(strpos($r, 'SELECT "award_id", x."award_id" FROM') !== false, 'a lower-case import column: "AWARD_ID" and x."AWARD_ID" -> "award_id"', $r);
done();
