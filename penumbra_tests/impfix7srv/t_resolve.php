<?php
// resolveImportDataTags (stage shared_logic.php, with the stage reader) against the live one (renamed _LIVE).
require __DIR__ . '/lift.php';
echo "APP under test: {$STAGE}shared_logic.php + {$STAGE}db_connection.php (contrast: {$LIVE}shared_logic.php)\n";
class PenumbraClobBind { public $data; public function __construct($d) { $this->data = (string)$d; } }
define('PENUMBRA_IMPORT_MAX_ROWS', 50000); define('PENUMBRA_IMPORT_REQUEST_MAX_ROWS', 100000); define('PENUMBRA_IMPORT_JSON_MIN_BYTES', 524288);
$NOSPANS = in_array('--nospans', $argv, true);
if (!$NOSPANS) pnb_lift_load($STAGE . 'db_connection.php', array('penumbraImportTagSpans', 'penumbraImportTagNames'));
pnb_lift_load($STAGE . 'shared_logic.php', array('resolveImportDataTags', 'extractSubqueryTags', 'penumbraTagCloseAt', 'penumbraSubqueryTagFields',
    'penumbraOracleLiteralBody', 'penumbraCutNestedJson', 'penumbraUtf8SafeCut', 'penumbraNormalizeUtf8', 'penumbraBuildOracleJsonRowset',
    'penumbraSubqueryTransportPref', 'penumbraByteSafeChunks', 'penumbraImportAutoQuoteIsColumn'));
pnb_lift_load($STAGE . 'db_connection.php', array('penumbraImportColumnIsNumeric', 'penumbraNumToSql'));
// (2026-12-04, impfix8) the auto-quote pass asks penumbraImportQualifiers; a file from before it has none
if (strpos(file_get_contents($STAGE . 'shared_logic.php'), 'function penumbraImportQualifiers(') !== false) pnb_lift_load($STAGE . 'shared_logic.php', array('penumbraImportQualifiers'));
pnb_lift_load($LIVE . 'shared_logic.php', array('resolveImportDataTags'), array('resolveImportDataTags' => 'resolveImportDataTags_LIVE'));

function R($fn, $sql, $data, $db = 'oracle', &$binds = null) {
    try {
        if (is_array($binds)) $fn($sql, $data, $db, null, $binds); else $fn($sql, $data, $db);
        return $sql;
    } catch (Exception $e) { return 'EXCEPTION: ' . $e->getMessage(); }
}
$S = 'resolveImportDataTags'; $L = 'resolveImportDataTags_LIVE';

if ($NOSPANS) {
    // shared_logic.php loaded without db_connection.php: no reader, no fatal, every tag resolves as before
    $sql = "SELECT * FROM [IMPORT; name=NEW_LIST] n\n-- LEFT JOIN [IMPORT; name=OLD_LIST] o ON o.ID = n.ID\n";
    $r = R($S, $sql, array('NEW_LIST' => array(array('ID' => '1'))));
    ok(strpos($r, 'Import not found: OLD_LIST') !== false, 'without db_connection.php: no fatal, the old behaviour (commented tag resolves)', $r);
    done();
}

echo "== 1. a commented-out tag of a deleted import\n";
$sql = "SELECT * FROM [IMPORT; name=NEW_LIST] n\n-- LEFT JOIN [IMPORT; name=OLD_LIST] o ON o.ID = n.ID\n";
$d = array('NEW_LIST' => array(array('ID' => '1'), array('ID' => '2')));
$r = R($S, $sql, $d); $rl = R($L, $sql, $d);
ok(strpos($rl, 'Import not found: OLD_LIST') !== false, 'live: "Import not found: OLD_LIST"', $rl);
ok(strpos($r, 'EXCEPTION') === false && strpos($r, "-- LEFT JOIN [IMPORT; name=OLD_LIST] o ON o.ID = n.ID\n") !== false
   && strpos($r, "'1' AS \"ID\" FROM dual UNION ALL SELECT '2'") !== false, 'stage: runs; the comment stays text; the live tag resolves', $r);

echo "== 2. a commented-out tag whose rows hold a line break\n";
$sql = "SELECT * FROM [IMPORT; name=NEW_LIST] n\n-- JOIN [IMPORT; name=NOTES] x ON x.ID = n.ID\nWHERE n.ID > '0'";
$d = array('NEW_LIST' => array(array('ID' => '1')), 'NOTES' => array(array('ID' => '1', 'NOTE' => "line one\nline two")));
$r = R($S, $sql, $d); $rl = R($L, $sql, $d);
ok(strpos($rl, "line two' AS \"NOTE\"") !== false, 'live: the rows run out of the comment (line two\' AS "NOTE" ...)', $rl);
ok(strpos($r, 'line two') === false && strpos($r, "-- JOIN [IMPORT; name=NOTES] x ON x.ID = n.ID\nWHERE n.ID > '0'") !== false, 'stage: the comment stays a comment', $r);

echo "== 3. an apostrophe in a comment, then a literal holding an import column's name\n";
$sql = "SELECT i.NAME, p.TITLE\nFROM [IMPORT; name=LIST] i  -- the PI's list\nJOIN PROPOSALS p ON p.PI_ID = i.PI_ID\nWHERE p.STAGE = 'Name Change' AND p.KIND <> 'X'";
$d = array('LIST' => array(array('PI_ID' => '1', 'NAME' => 'A')));
$r = R($S, $sql, $d); $rl = R($L, $sql, $d);
ok(strpos($rl, "'\"NAME\" Change'") !== false, "live: 'Name Change' becomes '\"NAME\" Change'", $rl);
ok(strpos($r, "WHERE p.STAGE = 'Name Change' AND p.KIND <> 'X'") !== false && strpos($r, "-- the PI's list\n") !== false, 'stage: the literal and the comment are untouched', $r);
$sqlc = str_replace("PI's", 'PI', $sql);
ok(strpos(R($S, $sqlc, $d), "'Name Change'") !== false && strpos(R($L, $sqlc, $d), "'Name Change'") !== false, 'control (no apostrophe): both untouched');

echo "== 4. [IMPORT; name=X;]\n";
$r = R($S, "SELECT * FROM [IMPORT; name=X;] x", array('X' => array(array('A' => '1'))));
ok(strpos($r, "SELECT '1' AS \"A\" FROM dual") !== false, 'resolves X', $r);

echo "== 5. q'[...]' literals\n";
$sql = "SELECT i.NAME FROM [IMPORT; name=LIST] i JOIN P p ON 1=1 WHERE p.NOTE = q'[PI's list]' AND p.STAGE = 'Name Change'";
$r = R($S, $sql, $d); $rl = R($L, $sql, $d);
ok(strpos($r, "q'[PI's list]' AND p.STAGE = 'Name Change'") !== false, "stage: q'[...]' with a quote inside and the literal after it untouched", $r);
ok(strpos($rl, "'\"NAME\" Change'") !== false, 'live: corrupted the literal after it', $rl);
$sql = "SELECT NAME FROM [IMPORT; name=LIST] i WHERE NAME <> nq'{it's NAME}'";
$r = R($S, $sql, $d);
ok(strpos($r, "SELECT \"NAME\" FROM") !== false && strpos($r, "nq'{it's NAME}'") !== false, "stage: nq'{...}' untouched, the bare NAME before it quoted", $r);
$r = R($S, "SELECT NAME FROM [IMPORT; name=LIST] i WHERE NAME = N'NAME'", $d);
ok(strpos($r, "WHERE \"NAME\" = N'NAME'") !== false, "stage: N'...' (not q) is a plain literal after the N", $r);

echo "== 6. comments and auto-quote\n";
$k = array('K' => array(array('DATE' => '01/02/2026', 'NAME' => 'n')));
$r = R($S, "SELECT DATE FROM [IMPORT; name=K] k -- DATE here\nWHERE NAME = 'NAME'", $k);
ok(strpos($r, 'SELECT "DATE" FROM') !== false && strpos($r, "-- DATE here\nWHERE \"NAME\" = 'NAME'") !== false, 'quoted outside the comment, the comment verbatim', $r);
$r = R($S, "SELECT /*+ NO_MERGE(NAME) */ NAME FROM [IMPORT; name=K] k", $k);
ok(strpos($r, 'SELECT /*+ NO_MERGE(NAME) */ "NAME" FROM') !== false, 'a hint is copied as it stands', $r);
$r = R($S, "SELECT NAME/*x*/FROM [IMPORT; name=K] k", $k);
ok(strpos($r, 'SELECT "NAME"/*x*/FROM') !== false, 'a segment ends where a comment starts', $r);
$r = R($S, "SELECT a-NAME, NAME/2 FROM [IMPORT; name=K] k", $k);
ok(strpos($r, 'SELECT a-"NAME", "NAME"/2 FROM') !== false, 'a lone - or / is still SQL', $r);
// a ')' in a comment inside a block no longer ends the block: nothing after it is treated as outer SQL
$sql = "SELECT * FROM (SELECT t.ID FROM T t -- see note 3)\n WHERE NAME = 1) s, [IMPORT; name=K] k";
$r = R($S, $sql, $k); $rl = R($L, $sql, $k);
ok(strpos($r, "-- see note 3)\n WHERE NAME = 1) s") !== false, "stage: a ')' in a comment inside a block keeps the block whole", $r);
ok(strpos($rl, 'WHERE "NAME" = 1') !== false, "live: the block ended at the comment's ')' and the rest was auto-quoted", $rl);
$sql = "SELECT * FROM (SELECT t.ID FROM T t /* it's */ WHERE x = 'NAME') s, [IMPORT; name=K] k WHERE NAME = 'a'";
$r = R($S, $sql, $k);
ok(strpos($r, "WHERE x = 'NAME') s") !== false && strpos($r, "WHERE \"NAME\" = 'a'") !== false, 'an apostrophe in a block comment inside a block', $r);

echo "== 7. SQL Server target, JSON lane, row caps\n";
$sql = "SELECT * FROM [IMPORT; name=NEW_LIST] n\n/* [IMPORT; name=GONE] */";
$r = R($S, $sql, array('NEW_LIST' => array(array('ID' => '1'))), 'mssql');
ok(strpos($r, 'EXCEPTION') === false && strpos($r, '/* [IMPORT; name=GONE] */') !== false && strpos($r, '(VALUES') !== false, 'mssql: a commented tag is text', $r);
$GLOBALS['penumbra_subquery_transport'] = 'json';
$b = array();
$sql = "SELECT * FROM [IMPORT; name=A] a\n-- UNION ALL SELECT * FROM [IMPORT; name=B] b\n";
$r = R($S, $sql, array('A' => array(array('X' => '1')), 'B' => array(array('X' => '2'))), 'oracle', $b);
unset($GLOBALS['penumbra_subquery_transport']);
ok(substr_count($r, 'JSON_TABLE') === 1 && count($b) === 1 && strpos($r, "-- UNION ALL SELECT * FROM [IMPORT; name=B] b\n") !== false,
   'JSON lane: one rowset and one bind, for the live tag only', array(substr_count($r, 'JSON_TABLE'), count($b)));
$big = array(); for ($i = 0; $i < 60000; $i++) $big[] = array('X' => (string)$i);
$sql = "SELECT * FROM [IMPORT; name=A] a\n-- , [IMPORT; name=BIG] b\n, [IMPORT; name=BIG2] c";
$r = R($S, $sql, array('A' => array(array('X' => '1')), 'BIG' => $big, 'BIG2' => array(array('Y' => '1'))));
ok(strpos($r, 'EXCEPTION') === false, 'a commented-out tag over the row cap no longer refuses the query', substr($r, 0, 200));
$r = R($L, $sql, array('A' => array(array('X' => '1')), 'BIG' => $big, 'BIG2' => array(array('Y' => '1'))));
ok(strpos($r, 'over the 50,000-row import limit') !== false, 'live: it did', substr($r, 0, 200));

echo "== 8. the same answers as live where nothing is commented\n";
$cases = array(
    array("SELECT CLUSTER, \"cluster\", b.CLUSTER FROM [IMPORT; name=C] b WHERE CLUSTER = 'CLUSTER'", array('C' => array(array('CLUSTER' => 'x')))),
    array("SELECT COUNT(*), DATE '2026-01-01', ORDER_NO FROM [IMPORT; name=D] d ORDER BY 1 DESC", array('D' => array(array('COUNT' => '1', 'DATE' => 'd', 'ORDER_NO' => '2')))),
    array("SELECT * FROM T WHERE ID IN (SELECT ID FROM [IMPORT; name=E]) AND NAME = 'Q'", array('E' => array(array('ID' => 5, 'NAME' => 'q')))),
    array("WITH w AS (SELECT * FROM [IMPORT; name=F]) SELECT START, END FROM w", array('F' => array(array('START' => '1', 'END' => '2')))),
);
$same = true;
foreach ($cases as $c) { $a = R($S, $c[0], $c[1]); $l = R($L, $c[0], $c[1]); if ($a !== $l) { $same = false; echo "    differs:\n      stage: $a\n      live:  $l\n"; } }
ok($same, 'byte-identical to live on 4 comment-free statements');
done();
