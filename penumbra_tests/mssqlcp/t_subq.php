<?php
// t_subq: the [SUBQUERY] / [CTE_SUBQUERY] lane into a SQL Server outer query writes VALUES rows. A text column's NULL is
// CAST(NULL AS VARCHAR(4000)) now (the [IMPORT] lane's rule since impfix8): a VALUES column of bare NULLs has no type on
// SQL Server, and MAX / MIN / COUNT(DISTINCT) of it failed (8117), STRING_AGG too (8116). executeSubqueryLogic runs end to
// end over fake connections (the subq suite's harness); stage and base (git) side by side.
// (mssqlcp2, 2026-12-05) A column with no value at all takes its source type when that is known: a number type gives a
// typed number NULL, so SUM(ISNULL(c, 0)) is 0 again (mssqlcp's VARCHAR gave 8117 on SQL Server). The driver's type
// first (Oracle: native_type / precision / scale; pdo_sqlsrv: sqlsrv:decl_type / len / precision), else the DDL cache's
// (this folder's cache/ddl_mssql.txt, read by the lifted code as __DIR__/cache) for a column the SELECT list names
// plainly. The "mssqlcp:" checks run the code from before mssqlcp2 (run.py --base2, git 0638ec8).
require __DIR__ . '/lift.php';
error_reporting(E_ALL & ~E_DEPRECATED);
$DB = $STAGE . 'db_connection.php'; $SL = $STAGE . 'shared_logic.php';
pnb_lift_load($DB, array('penumbraHiddenAllowList', 'penumbraSqlReadsColumnStats', 'penumbraSqlScrub', 'penumbraSqlForbiddenFunction',
    'penumbraExtractSqlTablesUncached', 'penumbraSqlStackedStatement'));
function penumbraExtractSqlTables($s) { return penumbraExtractSqlTablesUncached($s); }
$HELPERS = array('PenumbraClobBind', 'extractSubqueryTags', 'penumbraTagCloseAt', 'penumbraSubqueryTagFields', 'penumbraFindSubqueryTags',
    'penumbraOffsetInMssqlTag', 'penumbraSelectListNames', 'penumbraGateDropCteReads', 'penumbraSubqueryErrorMessage',
    'penumbraSubqueryTransportPref', 'penumbraOciSessionDateFormat', 'penumbraPrepareSubqueryStmt', 'penumbraNormalizeUtf8',
    'penumbraOracleLiteralBody', 'penumbraUtf8SafeCut', 'penumbraBuildOracleJsonRowset', 'resolveParamDateExpression');
foreach (array('penumbraOracleDateLiteral', 'penumbraOracleRRYear', 'penumbraDateRangeParseEnd') as $f) { if (pnb_has_def($SL, $f)) $HELPERS[] = $f; }
$sd = pnb_lift_defs($SL, $HELPERS); $bd = pnb_lift_defs($LIVE . 'shared_logic.php', $HELPERS);
// (2026-12-07) linkfix #9 changed resolveParamDateExpression for the YYYY-MM-DD answer of a type=date prompt, after that base; nothing here asks one
// (2026-12-08) linkfix3 #1 changed penumbraDateRangeParseEnd in the same way: dates with hyphens, a weekday or a time in front
// (2026-12-09) occsrc added a subquery-only source (db=occ, MySQL) to three of them, as whole blocks of ADDED lines that
// open with an "(occsrc)" line, behind penumbraSubquerySource() / $sourceDbType === 'mysql', which nothing here defines
// or runs. Such a helper is still the same when every base line is there, in order, and every other line is in such a block.
$pnbOccAddedOnly = function ($base, $stage) {
    $a = explode("\n", str_replace("\r", '', (string)$base));
    $b = explode("\n", str_replace("\r", '', (string)$stage));
    $i = 0; $na = count($a); $open = false; $blocks = 0;
    foreach ($b as $line) {
        if ($i < $na && $line === $a[$i]) { $i++; $open = false; continue; }
        if (!$open) { if (strpos($line, '(occsrc)') === false) return false; $open = true; $blocks++; }
    }
    return $i === $na && $blocks > 0;
};
$pnbOccHelpers = array('penumbraOffsetInMssqlTag', 'penumbraSubqueryErrorMessage', 'penumbraPrepareSubqueryStmt');
$changed = array(); foreach (array_diff($HELPERS, array('resolveParamDateExpression', 'penumbraDateRangeParseEnd')) as $h) { if (!isset($sd[$h]) || !isset($bd[$h]) || ($sd[$h] !== $bd[$h] && !(in_array($h, $pnbOccHelpers, true) && $pnbOccAddedOnly($bd[$h], $sd[$h])))) $changed[] = $h; }
ok(!$changed, 'every helper executeSubqueryLogic calls is the same in stage and base (only executeSubqueryLogic differs)', $changed);
pnb_lift_load($SL, $HELPERS);
pnb_lift_load($SL, array('executeSubqueryLogic'));
pnb_lift_load($LIVE . 'shared_logic.php', array('executeSubqueryLogic'), array('executeSubqueryLogic' => 'base_executeSubqueryLogic'));
$NEW = array('penumbraSubqueryNumNullType', 'penumbraSubqueryMetaTypes', 'penumbraSelectListPlainCols');
$HAS_NEW = pnb_has_def($SL, 'penumbraSubqueryMetaTypes');
if ($HAS_NEW) pnb_lift_load($SL, $NEW);
if ($LIVE2 === null) { fwrite(STDERR, "PNB_BASE2 (the pre-mssqlcp2 copy) is not set: run the suite through run.py\n"); exit(3); }
pnb_lift_load($LIVE2 . 'shared_logic.php', array('executeSubqueryLogic'), array('executeSubqueryLogic' => 'b2_executeSubqueryLogic'));

class PenumbraOciConnection {}
class FakeStmt {
    public $rows; private $i = 0;
    function __construct($rows) { $this->rows = $rows; }
    function bindValue($k, $v) { return true; }
    function execute() { return true; }
    function fetch($mode = null) { return ($this->i < count($this->rows)) ? $this->rows[$this->i++] : false; }
    function fetchColumn($c = 0) { $r = $this->fetch(); return $r === false ? false : reset($r); }
    function columnCount() { return $this->rows ? count($this->rows[0]) : 0; }
    function getColumnMeta($i) {   // (mssqlcp2) the scenario's metadata: false = none (pdo_odbc), 'throw' = the driver throws
        $m = $GLOBALS['SCEN_META'];
        if ($m === 'throw') throw new PDOException('SQLSTATE[IM001]: Driver does not support this function: driver doesn\'t support meta data');
        return isset($m[$i]) ? $m[$i] : false;
    }
}
trait FakeConnBody {
    function prepare($sql) { return new FakeStmt($GLOBALS['SCEN_ROWS']); }
    function exec($sql) { return 0; }
    function query($sql) { return new FakeStmt(array(array('VALUE' => 'DD-MON-RR'))); }
}
class FakeOci extends PenumbraOciConnection { use FakeConnBody; }
class FakeMs { use FakeConnBody; }
function connectOracle() { return new FakeOci(); }
function connectFin() { return new FakeOci(); }
function connectHr() { return new FakeOci(); }
function connectPins() { return new FakeMs(); }
function connectInfoEd() { return new FakeMs(); }
$oracleTableNames = array('T1'); $finTableNames = array(); $hrTableNames = array();
$pinsTableNames = array('COLLEGES', 'SPONSORS', 'ZZ_NUMS', 'ZZ_OTHER'); $infoEdTableNames = array('PROPOSAL', 'ZZ_NUMS');
$penumbra_subquery_default_cap = 50; $penumbra_subquery_hard_ceiling = 100;

function sq($fn, $db, $sql, $format, $target, $rows, $meta = array()) {
    $GLOBALS['SCEN_ROWS'] = $rows; $GLOBALS['SCEN_META'] = $meta; $GLOBALS['penumbra_sq_tagseq'] = 0;
    $binds = array();
    try { return $fn($db, $sql, $format, $target, null, $binds, null); } catch (Exception $e) { return 'ERROR: ' . $e->getMessage(); }
}
$rows = array(array('NAME' => 'Areté', 'AMT' => '5', 'NOTE' => null),
              array('NAME' => null, 'AMT' => null, 'NOTE' => ''));
$q = 'SELECT NAME, AMT, NOTE FROM SPONSORS';
$s = sq('executeSubqueryLogic', 'pins', $q, 'cte', 'mssql', $rows);
$b = sq('base_executeSubqueryLogic', 'pins', $q, 'cte', 'mssql', $rows);
$V = 'CAST(NULL AS VARCHAR(4000))';
ok($s === "SELECT * FROM (VALUES ('Areté',5,$V),($V,NULL,$V)) AS t([NAME],[AMT],[NOTE])",
    'SQL Server target: a text column\'s NULL and an all-NULL column\'s are VARCHAR(4000); a number column keeps bare NULL', $s);
ok($b === "SELECT * FROM (VALUES ('Areté',5,NULL),(NULL,NULL,NULL)) AS t([NAME],[AMT],[NOTE])", 'base: bare NULL everywhere (the 8117 / 8116 failures)', $b);
$full = array(array('NAME' => 'A', 'AMT' => '1', 'NOTE' => 'x'), array('NAME' => 'B', 'AMT' => '2', 'NOTE' => 'y'));
ok(sq('executeSubqueryLogic', 'pins', $q, 'cte', 'mssql', $full) === sq('base_executeSubqueryLogic', 'pins', $q, 'cte', 'mssql', $full),
    'no NULLs: the same statement as before');
ok(sq('executeSubqueryLogic', 'ieprd', 'SELECT NAME, AMT, NOTE FROM T1', 'cte', 'mssql', $rows)
    === "SELECT * FROM (VALUES ('Areté',5,$V),($V,NULL,$V)) AS t([NAME],[AMT],[NOTE])", 'an Oracle source into a SQL Server query: the same rule');
foreach (array(array('pins', 'oracle'), array('ieprd', 'oracle')) as $c) {
    $sql = ($c[0] === 'pins') ? $q : 'SELECT NAME, AMT, NOTE FROM T1';
    ok(sq('executeSubqueryLogic', $c[0], $sql, 'cte', $c[1], $rows) === sq('base_executeSubqueryLogic', $c[0], $sql, 'cte', $c[1], $rows),
        "{$c[0]} source, Oracle target: byte-identical to before");
}
ok(sq('executeSubqueryLogic', 'pins', 'SELECT NAME FROM SPONSORS', 'in', 'mssql', $rows) === sq('base_executeSubqueryLogic', 'pins', 'SELECT NAME FROM SPONSORS', 'in', 'mssql', $rows),
    'IN lists: unchanged');
$pinsRow = array(array('NAME' => "Aret\xE9 Associates", 'AMT' => '7', 'NOTE' => null));
$s = sq('executeSubqueryLogic', 'pins', $q, 'cte', 'mssql', $pinsRow);
ok(strpos($s, "('Areté Associates',7,$V)") !== false, "a PINS value in 1252 is written as UTF-8 text (penumbraNormalizeUtf8), which goes out in 1252 again (t_pdo)", $s);

// ===================================================================== mssqlcp2: a column with no value at all
// SQL Server types (measured on PINS 2026-12-05): over an all-NULL VALUES column, SUM(ISNULL(c, 0)) is 0 for a bare NULL
// and for a typed number, and error 8117 for CAST(NULL AS VARCHAR(4000)), mssqlcp's typing.
ok($HAS_NEW, 'mssqlcp2: penumbraSubqueryNumNullType / penumbraSubqueryMetaTypes / penumbraSelectListPlainCols exist');
$V = 'CAST(NULL AS VARCHAR(4000))';
function cn($t) { return "CAST(NULL AS $t)"; }
function vrow(array $cells) { return '(' . implode(',', $cells) . ')'; }
function vals(array $row, $n, array $cols) {
    return 'SELECT * FROM (VALUES ' . implode(',', array_fill(0, $n, vrow($row))) . ') AS t('
        . implode(',', array_map(function ($c) { return '[' . $c . ']'; }, $cols)) . ')';
}
function nullrows(array $cols, $n = 2) {
    $out = array();
    for ($i = 0; $i < $n; $i++) { $r = array(); foreach ($cols as $k => $c) $r[$c] = ($i + $k) % 2 ? '' : null; $out[] = $r; }
    return $out;   // NULL and '' both: '' is written as NULL too
}

if ($HAS_NEW) {
    // ---- the type table
    $T = array(
        array('NUMBER', 18, 2, 'DECIMAL(18,2)'), array('NUMBER', 22, 0, 'DECIMAL(22,0)'), array('NUMBER', 0, 0, 'BIGINT'),
        array('NUMBER', 0, -127, 'BIGINT'), array('NUMBER', 126, -127, 'FLOAT'), array('NUMBER', 10, 0, 'BIGINT'),
        array('NUMBER', 18, 0, 'BIGINT'), array('NUMBER', 19, 0, 'DECIMAL(19,0)'), array('NUMBER', 40, 2, 'DECIMAL(38,2)'),
        array('NUMBER', 2, 5, 'DECIMAL(5,5)'), array('NUMBER', 50, 0, 'DECIMAL(38,0)'), array('NUMBER', 5, -2, 'BIGINT'),
        array('decimal', 19, 4, 'DECIMAL(19,4)'), array('numeric() identity', 18, 0, 'BIGINT'), array('int identity', 10, 0, 'BIGINT'),
        array('int', 10, 0, 'BIGINT'), array('tinyint', 3, 0, 'BIGINT'), array('bit', 1, 0, 'BIGINT'), array('SMALLINT', 0, 0, 'BIGINT'),
        array('INTEGER', 38, 0, 'BIGINT'), array('bigint', 19, 0, 'BIGINT'), array('money', 19, 4, 'DECIMAL(19,4)'),
        array('smallmoney', 10, 4, 'DECIMAL(19,4)'), array('float', 53, 0, 'FLOAT'), array('real', 24, 0, 'FLOAT'),
        array('BINARY_DOUBLE', 0, 0, 'FLOAT'), array('BINARY_FLOAT', 0, 0, 'FLOAT'), array('DOUBLE PRECISION', 0, 0, 'FLOAT'),
        array('NUMERIC', 21, 2, 'DECIMAL(21,2)'), array('DEC', 9, 3, 'DECIMAL(9,3)'), array(' Number ', '18', '2', 'DECIMAL(18,2)'),
        array('VARCHAR2', 0, 0, null), array('varchar', 20, 0, null), array('DATE', 0, 0, null), array('nvarchar', 0, 0, null),
        array('INTERVAL DAY TO SECOND', 2, 6, null), array('INTERVAL YEAR TO MONTH', 2, 0, null), array('CHAR', 0, 0, null),
        array('CLOB', 0, 0, null), array('ROWID', 0, 0, null), array('uniqueidentifier', 0, 0, null), array('', 0, 0, null),
        array(null, 0, 0, null), array(5, 0, 0, null), array('TIMESTAMP', 0, 6, null), array('datetime2', 27, 7, null),
        array('POINT', 0, 0, null), array('NUMBERS', 0, 0, null), array('INTERVAL', 0, 0, null), array('string', 0, 0, null));
    $bad = array();
    foreach ($T as $t) { $g = penumbraSubqueryNumNullType($t[0], $t[1], $t[2]); if ($g !== $t[3]) $bad[] = array($t, $g); }
    ok(!$bad, count($T) . ' source types: a number type gives its SQL Server type, anything else NULL (the caller keeps VARCHAR)', $bad);

    // ---- plain column references
    $P = array(
        array('SELECT a, t.b, c AS d, t.e f, [g h] AS [i], "j" "k", SUM(x) AS s, CAST(y AS INT) y, 5 AS n, \'x\' AS lit, NULL AS nl, x + 1 AS e1, dbo.T.[Amt] FROM T t WHERE z IN (SELECT q FROM U)',
              array('star' => false, 'cols' => array('A' => 'A', 'B' => 'B', 'D' => 'C', 'F' => 'E', 'I' => 'G H', 'K' => 'J', 'AMT' => 'AMT'))),
        array('SELECT * FROM T', array('star' => true, 'cols' => array())),
        array('SELECT t.*, u.x AS y FROM T t JOIN U u ON u.id = t.id', array('star' => true, 'cols' => array('Y' => 'X'))),
        array('select distinct top 5 a, b from T', array('star' => false, 'cols' => array('A' => 'A', 'B' => 'B'))),
        array('SELECT TOP (10) PERCENT WITH TIES a FROM T ORDER BY a', array('star' => false, 'cols' => array('A' => 'A'))),
        array("SELECT a FROM T WHERE x = 'it''s (SELECT b FROM U'", array('star' => false, 'cols' => array('A' => 'A'))),
        array('SELECT a /* , b AS c */ FROM T -- , d', array('star' => false, 'cols' => array('A' => 'A'))),
        array('SELECT a FROM T WHERE b = 1 UNION ALL SELECT c FROM U', array('star' => false, 'cols' => array('A' => 'A'))),
        array('SELECT [Amount (USD)], ASSET, NULLABLE AS n FROM T', array('star' => false, 'cols' => array('AMOUNT (USD)' => 'AMOUNT (USD)', 'ASSET' => 'ASSET', 'N' => 'NULLABLE'))),
        array('WITH q AS (SELECT a FROM T) SELECT a FROM q', null),
        array('SELECT q.a FROM (SELECT a FROM T) q', null),
        array('SELECT a FROM T JOIN (SELECT b FROM U) u ON 1 = 1', null),
        array('SELECT a FROM T CROSS APPLY (SELECT b FROM U) u', null),
        array('SELECT a FROM T, (SELECT b FROM U) u', null),
        array("SELECT a FROM T WHERE x = 'oops", null),
        array('DELETE FROM T', null),
    );
    $bad = array();
    foreach ($P as $p) { $g = penumbraSelectListPlainCols($p[0]); if ($g !== $p[1]) $bad[] = array($p[0], $g); }
    ok(!$bad, count($P) . ' SELECT lists: plain references found (expressions, literals, NULL left out); WITH, derived tables, unreadable SQL: none', $bad);

    // ---- driver metadata
    $GLOBALS['SCEN_META'] = 'throw';
    ok(penumbraSubqueryMetaTypes(new FakeStmt(array(array('A' => null)))) === array(), 'metadata: a driver that throws gives none');
    $GLOBALS['SCEN_META'] = array(array('name' => 'A', 'native_type' => 'NUMBER', 'len' => 22, 'precision' => 18, 'scale' => 2),
        array('name' => 'B', 'pdo_type' => 2, 'len' => 11, 'precision' => 0),
        array('name' => 'C', 'sqlsrv:decl_type' => 'varchar', 'native_type' => 'string', 'len' => 20, 'precision' => 0),
        array('name' => 'D', 'native_type' => 'integer', 'len' => -1, 'precision' => 0));
    ok(penumbraSubqueryMetaTypes(new FakeStmt(array(array('A' => null, 'B' => null, 'C' => null, 'D' => null))))
        === array('A' => 'DECIMAL(18,2)', 'C' => false),
        'metadata: Oracle\'s and pdo_sqlsrv\'s types read; pdo_odbc\'s (no type) and an unknown driver\'s (no scale) left out');
    ok(penumbraSubqueryMetaTypes(null) === array() && penumbraSubqueryMetaTypes('x') === array(), 'metadata: no statement, none');
}

// ---- end to end. A: Oracle source, the driver's types (precision / scale as measured live)
$colsA = array('AMT', 'CNT', 'NAME', 'FL', 'DT');
$metaA = array(array('name' => 'AMT', 'native_type' => 'NUMBER', 'len' => 22, 'precision' => 18, 'scale' => 2),
    array('name' => 'CNT', 'native_type' => 'NUMBER', 'len' => 22, 'precision' => 0, 'scale' => 0),
    array('name' => 'NAME', 'native_type' => 'VARCHAR2', 'len' => 40, 'precision' => 0, 'scale' => 0),
    array('name' => 'FL', 'native_type' => 'NUMBER', 'len' => 22, 'precision' => 126, 'scale' => -127),
    array('name' => 'DT', 'native_type' => 'DATE', 'len' => 7, 'precision' => 0, 'scale' => 0));
$qA = 'SELECT AMT, COUNT(*) AS CNT, NAME, FL, DT FROM T1 GROUP BY AMT, NAME, FL, DT';
$s = sq('executeSubqueryLogic', 'ieprd', $qA, 'cte', 'mssql', nullrows($colsA), $metaA);
ok($s === vals(array(cn('DECIMAL(18,2)'), cn('BIGINT'), $V, cn('FLOAT'), $V), 2, $colsA),
    'Oracle source, no value at all: NUMBER(18,2) -> DECIMAL(18,2), a NUMBER of unknown scale -> BIGINT, FLOAT(126) -> FLOAT; VARCHAR2 and DATE stay VARCHAR', $s);
$b = sq('b2_executeSubqueryLogic', 'ieprd', $qA, 'cte', 'mssql', nullrows($colsA), $metaA);
ok($b === vals(array($V, $V, $V, $V, $V), 2, $colsA), 'mssqlcp: every all-NULL column VARCHAR (SUM(ISNULL(AMT, 0)) = 8117)', $b);

// B: InfoEd over pdo_sqlsrv: decl_type wins over the DDL cache (Amt is NUMERIC there, varchar here)
$colsB = array('Amt', 'Cnt', 'Rate', 'Tot');
$metaB = array(array('name' => 'Amt', 'sqlsrv:decl_type' => 'varchar', 'native_type' => 'string', 'len' => 20, 'precision' => 0),
    array('name' => 'Cnt', 'sqlsrv:decl_type' => 'int', 'native_type' => 'string', 'len' => 10, 'precision' => 0),
    array('name' => 'Rate', 'sqlsrv:decl_type' => 'money', 'native_type' => 'string', 'len' => 19, 'precision' => 4),
    array('name' => 'Tot', 'sqlsrv:decl_type' => 'decimal', 'native_type' => 'string', 'len' => 38, 'precision' => 2));
$qB = 'SELECT Amt, Cnt, Rate, SUM(Amt2) AS Tot FROM ZZ_NUMS GROUP BY Amt, Cnt, Rate';
$s = sq('executeSubqueryLogic', 'infoed', $qB, 'cte', 'mssql', nullrows($colsB), $metaB);
ok($s === vals(array($V, cn('BIGINT'), cn('DECIMAL(19,4)'), cn('DECIMAL(38,2)')), 2, $colsB),
    'pdo_sqlsrv source: int -> BIGINT, money -> DECIMAL(19,4), decimal(38,2) -> DECIMAL(38,2); a varchar stays VARCHAR though the DDL cache says NUMERIC', $s);

// C: PINS (pdo_odbc reports no types): the DDL cache, for plain references only
$colsC = array('Amt', 'N', 'Name', 'Amt2', 'Rate', 'Flag', 'Big', 'Ratio', 'Code');
$qC = 'SELECT Amt, Cnt AS N, Name, CONVERT(VARCHAR(20), Amt2) AS Amt2, Rate, Flag, Big, Ratio, z.Code FROM ZZ_NUMS z';
$wantC = vals(array(cn('DECIMAL(21,2)'), cn('BIGINT'), $V, $V, cn('DECIMAL(19,4)'), cn('BIGINT'), cn('DECIMAL(25,0)'), cn('FLOAT'), $V), 2, $colsC);
$s = sq('executeSubqueryLogic', 'pins', $qC, 'cte', 'mssql', nullrows($colsC));
ok($s === $wantC, 'PINS source: NUMERIC(21,2) / INT (through an alias) / MONEY / BIT / NUMERIC(25) / FLOAT typed from the DDL cache; '
    . 'VARCHAR columns and a CONVERT() named like a NUMERIC column stay VARCHAR', $s);
$s = sq('executeSubqueryLogic', 'pins', $qC, 'cte', 'mssql', nullrows($colsC), 'throw');
ok($s === $wantC, 'PINS source, the driver throws on metadata: the same', $s);
$b = sq('b2_executeSubqueryLogic', 'pins', $qC, 'cte', 'mssql', nullrows($colsC));
ok($b === vals(array_fill(0, 9, $V), 2, $colsC), 'mssqlcp: all VARCHAR', $b);

// D: SELECT *: every column is plain
$colsD = array('Amt', 'Cnt', 'Name', 'Amt2', 'Rate', 'Flag', 'Big', 'Ratio', 'Code');
$s = sq('executeSubqueryLogic', 'pins', 'SELECT * FROM ZZ_NUMS', 'cte', 'mssql', nullrows($colsD, 3));
ok($s === vals(array(cn('DECIMAL(21,2)'), cn('BIGINT'), $V, cn('DECIMAL(12,2)'), cn('DECIMAL(19,4)'), cn('BIGINT'), cn('DECIMAL(25,0)'), cn('FLOAT'), $V), 3, $colsD),
    'PINS SELECT *: each column typed from the DDL cache', $s);

// E: no plain reference to trust: a WITH, a derived table, two tables typing the name differently, a table not in the cache
foreach (array('WITH q AS (SELECT Amt FROM ZZ_NUMS) SELECT Amt FROM q', 'SELECT q.Amt FROM (SELECT Amt FROM ZZ_NUMS) q',
               'SELECT Amt FROM ZZ_NUMS WHERE Code IN (SELECT Code FROM ZZ_OTHER)', 'SELECT Amt FROM SPONSORS') as $qE) {
    $s = sq('executeSubqueryLogic', 'pins', $qE, 'cte', 'mssql', nullrows(array('Amt')));
    $b = sq('b2_executeSubqueryLogic', 'pins', $qE, 'cte', 'mssql', nullrows(array('Amt')));
    ok($s === vals(array($V), 2, array('Amt')) && $s === $b, "PINS, nothing known for sure ($qE): VARCHAR as before", array($s, $b));
}

// F: a column with values keeps its old NULL (bare for numbers, VARCHAR for text); only the all-NULL column changes
$rowsF = array(array('Amt' => '5.25', 'Name' => 'x', 'Cnt' => null), array('Amt' => null, 'Name' => null, 'Cnt' => ''));
$s = sq('executeSubqueryLogic', 'pins', 'SELECT Amt, Name, Cnt FROM ZZ_NUMS', 'cte', 'mssql', $rowsF);
$b = sq('b2_executeSubqueryLogic', 'pins', 'SELECT Amt, Name, Cnt FROM ZZ_NUMS', 'cte', 'mssql', $rowsF);
ok($s === "SELECT * FROM (VALUES (5.25,'x'," . cn('BIGINT') . "),(NULL,$V," . cn('BIGINT') . ")) AS t([Amt],[Name],[Cnt])"
    && $b === "SELECT * FROM (VALUES (5.25,'x',$V),(NULL,$V,$V)) AS t([Amt],[Name],[Cnt])",
    'columns with values: as before; the all-NULL INT column BIGINT (mssqlcp: VARCHAR)', array($s, $b));
$metaF = array(array('name' => 'Amt', 'sqlsrv:decl_type' => 'varchar', 'len' => 20, 'precision' => 0));
ok(sq('executeSubqueryLogic', 'infoed', 'SELECT Amt FROM ZZ_NUMS', 'cte', 'mssql', array(array('Amt' => '7'), array('Amt' => null)), $metaF)
    === sq('b2_executeSubqueryLogic', 'infoed', 'SELECT Amt FROM ZZ_NUMS', 'cte', 'mssql', array(array('Amt' => '7'), array('Amt' => null)), $metaF),
    'a column with a value: metadata is not read for it (the value types it, as before)');

// G: everything else byte-identical to mssqlcp: Oracle targets, IN lists, zero rows, populated rows
$same = array();
$cases = array(array('ieprd', $qA, nullrows($colsA), $metaA), array('pins', $qC, nullrows($colsC), array()),
               array('pins', 'SELECT * FROM ZZ_NUMS', nullrows($colsD), array()), array('infoed', $qB, nullrows($colsB), $metaB),
               array('pins', 'SELECT Amt, Name, Cnt FROM ZZ_NUMS', $rowsF, array()));
foreach ($cases as $c) {
    foreach (array(array('cte', 'oracle'), array('in', 'mssql'), array('in', 'oracle')) as $ft) {
        $same[] = sq('executeSubqueryLogic', $c[0], $c[1], $ft[0], $ft[1], $c[2], $c[3]) === sq('b2_executeSubqueryLogic', $c[0], $c[1], $ft[0], $ft[1], $c[2], $c[3]);
    }
    $same[] = sq('executeSubqueryLogic', $c[0], $c[1], 'cte', 'mssql', array(), $c[3]) === sq('b2_executeSubqueryLogic', $c[0], $c[1], 'cte', 'mssql', array(), $c[3]);
}
$full = array(array('Amt' => '1.5', 'Name' => 'a', 'Cnt' => '2'), array('Amt' => '2', 'Name' => 'b', 'Cnt' => '3'));
$same[] = sq('executeSubqueryLogic', 'pins', 'SELECT Amt, Name, Cnt FROM ZZ_NUMS', 'cte', 'mssql', $full) === sq('b2_executeSubqueryLogic', 'pins', 'SELECT Amt, Name, Cnt FROM ZZ_NUMS', 'cte', 'mssql', $full);
ok(!in_array(false, $same, true), count($same) . ' other shapes (Oracle targets, IN lists, zero rows, no NULLs): byte-identical to mssqlcp', $same);
done();
