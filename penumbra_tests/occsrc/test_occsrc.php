<?php
/**
 * occsrc (2026-12-09): subquery-only sources - config 'subquery_sources' - the first being 'occ', Occupational Health's
 * MySQL database (occhealth on oitras), read by [CTE_SUBQUERY;db=occ;query=...] in the acf-received report that replaced
 * https://www3.acs.ncsu.edu/occ/acf_report.php. A source is NOT one of the five allow-listed connections on purpose: its
 * tables are on its own list, written with their database (occhealth.unit), and only its own gate reads them.
 *
 * WHAT IS UNDER TEST - the REAL functions, lifted by tokenizer from the app's db_connection.php and shared_logic.php
 * (default: the live webroot; --app=DIR for a staged copy):
 *   1. CONFIG     penumbraLoadSubquerySources(): a source's name, driver and keys; its tables upper-cased and qualified.
 *   2. GATE       penumbraSubquerySourceGate(): what MySQL reads differently from Penumbra's scanner is refused
 *                 (backslash, control characters, non-ASCII outside quotes, comments, backticks, braces, brackets, @, a
 *                 second statement, TABLE, STRAIGHT_JOIN, INTO, HANDLER / PROCEDURE, locking reads, file / sleep / lock
 *                 functions); the scanner reads MySQL's own reading (literals emptied, spaced so no q-quote can form);
 *                 every table must be on the list; a FROM the scanner cannot name is refused (fail closed).
 *   3. SCOPE      penumbraSubquerySourceScope(), penumbraApplySqlScope(), penumbraTablesOutOfScope(),
 *                 penumbraNormalizeGrants(): deny by default, '*' and table grants, the report's own tables, never a
 *                 bare name, nothing from a connection's grant.
 *   4. END TO END executeSubqueryLogic(db=occ) over a fake MySQL connection that obeys LIMIT: the gate before the
 *                 connection, LIMIT injected on both lanes or the author's own kept, '?' binds and YYYY-MM-DD dates, the
 *                 five connections' lists never consulted for a source and a connection name never a source; dates
 *                 inside an occ tag, the error hint, the failure label.
 *   5. STRUCTURE  the read-only session, sql_mode, timeout and driver options; the real connect with no pdo_mysql.
 *
 *   php.exe -n test_occsrc.php [--app=DIR] [--control] [--mutant=NAME] [--mutants]
 *
 * --mutants runs every mutant in a child process and requires each to turn red (and its anchor to be found).
 * EXPECTED TAIL: "PASS 150   FAIL 0" (and "MUTANTS 23/23 BITE" with --mutants). A smaller pass count is a failure too.
 */
$APP = '\\\\oitras.oit.ncsu.edu\\c$\\inetpub\\wwwroot\\sponsor_migration\\penumbra';
$CONTROL = false; $MUTANT = null; $RUN_MUTANTS = false;
foreach (array_slice($argv, 1) as $a) {
    if (strpos($a, '--app=') === 0) $APP = rtrim(substr($a, 6), '\\/');
    elseif ($a === '--control') $CONTROL = true;
    elseif (strpos($a, '--mutant=') === 0) $MUTANT = substr($a, 9);
    elseif ($a === '--mutants') $RUN_MUTANTS = true;
}
$LOG = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'penumbra_occsrc_test_' . getmypid() . '.log';
@unlink($LOG);
ini_set('log_errors', '1');
ini_set('display_errors', '0');
ini_set('error_log', $LOG);

$pass = 0; $fail = 0;
function ok($cond, $label) {
    global $pass, $fail;
    if ($cond) { $pass++; } else { $fail++; echo "    FAIL  $label\n"; }
}

// ------------------------------------------------------------------ mutants (one way to break it each)
// name => array(file key, exact anchor in the CURRENT source, replacement). A missing anchor is STALE.
$MUTANTS = array(
  'nobackslash' => array('D', <<<'A'
    if (strpos($sql, chr(92)) !== false) $refuse('A backslash');
A, "    // backslash check removed"),
  'nocontrol' => array('D', <<<'A'
    if (preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $sql)) $refuse('A control character');
A, "    // control check removed"),
  'nonascii' => array('D', <<<'A'
    if (preg_match('/[^\x09\x0A\x0D\x20-\x7E]/', $code)) $refuse('A character other than plain ASCII outside quoted text');
A, "    // ASCII check removed"),
  'nocomment' => array('D', <<<'A'
    if (preg_match('/--|#|\/\*|\*\//', $code)) $refuse('A comment');
A, "    // comment check removed"),
  'nobacktick' => array('D', <<<'A'
    if (strpos($code, '`') !== false) $refuse('A backtick-quoted name');
A, "    // backtick check removed"),
  'notable' => array('D', <<<'A'
    if (preg_match('/\bTABLE\b/i', $code)) $refuse('TABLE');
A, "    // TABLE check removed"),
  'nostraight' => array('D', <<<'A'
    if (preg_match('/\bSTRAIGHT_JOIN\b/i', $code)) $refuse('STRAIGHT_JOIN');
A, "    // STRAIGHT_JOIN check removed"),
  'nosecond' => array('D', <<<'A'
    if (strpos($codeNoTail, ';') !== false) $refuse('A second statement');
A, "    // second statement check removed"),
  'nofailclosed' => array('D', <<<'A'
    if (empty($tables) && preg_match('/\b(?:FROM|JOIN)\b/i', $code)) $refuse('A table reference Penumbra cannot read');
A, "    // fail closed removed"),
  'nolist' => array('D', <<<'A'
        if ($t === 'DUAL' || in_array($t, $ok, true)) continue;
A, "        continue;"),
  'nospacing' => array('D', <<<'A'
        $code .= ($ch === "'") ? " '' " : substr($sql, $i, $e - $i + 1);
A, <<<'A'
        $code .= ($ch === "'") ? "''" : substr($sql, $i, $e - $i + 1);
A),
  'scopebare' => array('D', <<<'A'
array_values(array_intersect($tables, $rt))
A, 'array_values($rt)'),
  'noqualify' => array('D', <<<'A'
            $list[] = (strpos($t, '.') === false) ? $db . '.' . $t : $t;
A, '            $list[] = $t;'),
  'connname' => array('D', <<<'A'
            || in_array($key, array('ieprd', 'oracle', 'pins', 'infoed', 'hr', 'fin'), true)
A, '            || false'),
  'noreadonly' => array('D', <<<'A'
        $pdo->exec("SET SESSION TRANSACTION READ ONLY");
A, '        // read-only session removed'),
  'noansi' => array('D', <<<'A'
        $pdo->exec("SET SESSION sql_mode = CONCAT_WS(',', NULLIF(@@SESSION.sql_mode, ''), 'ANSI_QUOTES', 'NO_BACKSLASH_ESCAPES')");
A, '        // sql_mode removed'),
  'mysqlbinds' => array('S', <<<'A'
    if ($sourceDbType === 'mysql') { $sourceDbType = 'mssql'; }
A, '    // MySQL binds as Oracle'),
  'nolimit' => array('S', <<<'A'
        $limitedQuery .= "\nLIMIT " . ($laneCap + 1);
A, '        // no LIMIT'),
  'mysqllimiter' => array('S', <<<'A'
        $ownLimiter = (bool) preg_match('/\bLIMIT\s+\d+(?:\s+OFFSET\s+\d+)?\s*$/i', $limitText);
A, '        $ownLimiter = false;'),
  'limitcomma' => array('D', <<<'A'
    if (preg_match('/\bLIMIT\s+\d+\s*,/i', $code)) $refuse('LIMIT m, n (write LIMIT n OFFSET m)');
A, '    // LIMIT m, n check removed'),
  'skipgate' => array('S', <<<'A'
        penumbraSubquerySourceGate($pnbSrcKey, $sqlQuery, $pnbSrcAllowed);
A, '        // source gate removed'),
  'listsforsource' => array('S', <<<'A'
    if (!empty($subqueryTables) && $pnbSrc === null) {
A, '    if (!empty($subqueryTables)) {'),
  'offsetdates' => array('S', <<<'A'
            if (function_exists('penumbraSubquerySource') && penumbraSubquerySource($t['db']) !== null) return true;
A, '            // a source is not a date-ISO tag'),
);

if ($RUN_MUTANTS) {
    $bite = 0; $n = 0;
    foreach (array_keys($MUTANTS) as $m) {
        $n++;
        $cmd = array(PHP_BINARY, '-n', __FILE__, '--app=' . $APP, '--mutant=' . $m);
        $p = proc_open($cmd, array(1 => array('pipe', 'w'), 2 => array('pipe', 'w')), $pipes, null, null, array('bypass_shell' => true));
        $out = stream_get_contents($pipes[1]); stream_get_contents($pipes[2]); fclose($pipes[1]); fclose($pipes[2]); proc_close($p);
        if (preg_match('/MUTANT-STALE/', $out)) { echo "  STALE     $m (anchor not found)\n"; continue; }
        if (preg_match('/PASS (\d+)\s+FAIL (\d+)/', $out, $mm) && (int)$mm[2] > 0) { $bite++; echo "  BITES     $m (" . $mm[2] . " red)\n"; }
        else { echo "  SURVIVES  $m\n" . substr($out, -300) . "\n"; }
    }
    echo "\nMUTANTS $bite/$n BITE\n";
    exit($bite === $n ? 0 : 1);
}

// ------------------------------------------------------------------ lift
$SRC = array(
    'D' => @file_get_contents($APP . DIRECTORY_SEPARATOR . 'db_connection.php'),
    'S' => @file_get_contents($APP . DIRECTORY_SEPARATOR . 'shared_logic.php'),
);
foreach ($SRC as $k => $v) { if (!is_string($v) || $v === '') { echo "FATAL: cannot read $k under $APP\n"; exit(2); } }
if (strpos($SRC['D'], 'function penumbraSubquerySourceGate(') === false) { echo "FATAL: no subquery-only sources in $APP (occsrc not deployed there)\n"; exit(2); }
if ($MUTANT !== null) {
    if (!isset($MUTANTS[$MUTANT])) { echo "unknown mutant; known: " . implode(', ', array_keys($MUTANTS)) . "\n"; exit(2); }
    list($fk, $anchor, $repl) = $MUTANTS[$MUTANT];
    if (substr_count($SRC[$fk], $anchor) !== 1) { echo "MUTANT-STALE $MUTANT\n"; exit(3); }
    $SRC[$fk] = str_replace($anchor, $repl, $SRC[$fk]);
}

function lift_function($src, $name) {
    $toks = token_get_all($src); $n = count($toks);
    for ($i = 0; $i < $n; $i++) {
        if (!is_array($toks[$i]) || $toks[$i][0] !== T_FUNCTION) continue;
        $j = $i + 1;
        while ($j < $n && is_array($toks[$j]) && $toks[$j][0] === T_WHITESPACE) $j++;
        if (!is_array($toks[$j]) || $toks[$j][0] !== T_STRING || $toks[$j][1] !== $name) continue;
        $buf = ''; $depth = 0; $started = false;
        for ($k = $i; $k < $n; $k++) {
            $t = $toks[$k]; $txt = is_array($t) ? $t[1] : $t; $buf .= $txt;
            if ($txt === '{' || (is_array($t) && ($t[0] === T_CURLY_OPEN || $t[0] === T_DOLLAR_OPEN_CURLY_BRACES))) { $depth++; $started = true; }
            elseif ($txt === '}') { $depth--; if ($started && $depth === 0) return $buf; }
        }
    }
    echo "FATAL: could not lift function $name\n"; exit(2);
}
function lift_class($src, $name) {
    if (!preg_match('/\nclass\s+' . preg_quote($name, '/') . '\b[^{]*\{/', $src, $m, PREG_OFFSET_CAPTURE)) { echo "FATAL: class $name\n"; exit(2); }
    $start = $m[0][1] + 1; $depth = 0;
    for ($i = $start; $i < strlen($src); $i++) {
        if ($src[$i] === '{') $depth++;
        elseif ($src[$i] === '}') { $depth--; if ($depth === 0) return substr($src, $start, $i - $start + 1); }
    }
    echo "FATAL: class $name unclosed\n"; exit(2);
}
foreach (array('penumbraNormalizeTableList', 'penumbraHiddenAllowList', 'penumbraSqlReadsColumnStats', 'penumbraSqlScrub',
               'penumbraSqlForbiddenFunction', 'penumbraExtractSqlTablesUncached', 'penumbraSqlStackedStatement',
               'penumbraLoadSubquerySources', 'penumbraSubquerySource', 'penumbraSubquerySourceScope', 'penumbraSubquerySourceGate',
               'penumbraScopeTableSet', 'penumbraApplySqlScope', 'penumbraTablesOutOfScope', 'penumbraNormalizeGrants',
               'penumbraQueryFailDb') as $f) {
    eval(lift_function($SRC['D'], $f));
}
// the real connect under another name (section 5); the tag runs below connect to a fake
eval(preg_replace('/^function penumbraConnectSubquerySource\b/', 'function real_penumbraConnectSubquerySource',
                  lift_function($SRC['D'], 'penumbraConnectSubquerySource'), 1));
function penumbraExtractSqlTables($s) { return penumbraExtractSqlTablesUncached($s); }
eval(lift_class($SRC['S'], 'PenumbraClobBind'));
foreach (array('penumbraOracleDateLiteral', 'penumbraOracleRRYear', 'penumbraDateRangeParseEnd', 'penumbraParamTypes') as $f) {
    if (preg_match('/\nfunction ' . $f . '\(/', $SRC['S'])) eval(lift_function($SRC['S'], $f));
}
foreach (array('extractSubqueryTags', 'penumbraTagCloseAt', 'penumbraSubqueryTagFields', 'penumbraFindSubqueryTags',
               'penumbraOffsetInMssqlTag', 'penumbraSelectListNames', 'penumbraGateDropCteReads', 'penumbraSubqueryErrorMessage',
               'penumbraSubqueryTransportPref', 'penumbraOciSessionDateFormat', 'penumbraPrepareSubqueryStmt', 'penumbraNormalizeUtf8',
               'penumbraOracleLiteralBody', 'penumbraUtf8SafeCut', 'penumbraBuildOracleJsonRowset', 'resolveParamDateExpression',
               'executeSubqueryLogic') as $f) {
    eval(lift_function($SRC['S'], $f));
}

// ------------------------------------------------------------------ fake connections
class PenumbraOciConnection {}   // the shim's class name, for executeSubqueryLogic's instanceof
class FakeStmt {
    public $sql; public $rows; public $meta; private $i = 0;
    function __construct($sql, $rows, $meta) { $this->sql = $sql; $this->rows = $rows; $this->meta = $meta; }
    function bindValue($k, $v) { $GLOBALS['BOUND'][$k] = $v; return true; }
    function execute() { return true; }
    function fetch($mode = null) { return ($this->i < count($this->rows)) ? $this->rows[$this->i++] : false; }
    function fetchColumn($c = 0) { $r = $this->fetch(); return $r === false ? false : reset($r); }
    function columnCount() { return count($this->meta); }
    function getColumnMeta($i) { return isset($this->meta[$i]) ? $this->meta[$i] : false; }
}
/** The row limit a statement asks for: MySQL's trailing LIMIT n / LIMIT m, n / LIMIT n OFFSET m, else T-SQL / Oracle forms. */
function fake_rows_for($sql, $rows) {
    if (preg_match('/\bLIMIT\s+(\d+)(?:\s*,\s*(\d+)|\s+OFFSET\s+(\d+))?\s*$/i', $sql, $m)) {
        $two = isset($m[2]) && $m[2] !== '';
        $n = $two ? (int)$m[2] : (int)$m[1];
        $off = $two ? (int)$m[1] : ((isset($m[3]) && $m[3] !== '') ? (int)$m[3] : 0);
        return array_slice($rows, $off, $n);
    }
    if (preg_match_all('/\b(?:TOP\s*\(?\s*|FETCH\s+(?:FIRST|NEXT)\s+|ROWNUM\s*<=\s*)(\d+)/i', $sql, $m)) {
        $lim = PHP_INT_MAX; foreach ($m[1] as $v) { $lim = min($lim, (int)$v); }
        return array_slice($rows, 0, $lim);
    }
    return $rows;
}
trait FakeConnBody {
    public $label; public $log = array();
    function __construct($label) { $this->label = $label; }
    function pnbLabel() { return $this->label; }
    function prepare($sql) { $this->log[] = 'PREPARE ' . $sql; return new FakeStmt($sql, fake_rows_for($sql, $GLOBALS['SCEN_ROWS']), $GLOBALS['SCEN_META']); }
    function exec($sql) { $this->log[] = 'EXEC ' . $sql; return 0; }
    function query($sql) { $this->log[] = 'QUERY ' . $sql; return new FakeStmt($sql, array(array('VALUE' => 'DD-MON-RR')), array()); }
}
class FakeOci extends PenumbraOciConnection { use FakeConnBody; }
class FakeMs { use FakeConnBody; }
class FakeMy { use FakeConnBody; }
$CONN = array('ieprd' => new FakeOci('ieprd'), 'fin' => new FakeOci('fin'), 'hr' => new FakeOci('hr'),
              'pins' => new FakeMs('pins'), 'infoed' => new FakeMs('infoed'), 'occ' => new FakeMy('occ'));
function connectOracle() { return $GLOBALS['CONN']['ieprd']; }
function connectFin()    { return $GLOBALS['CONN']['fin']; }
function connectHr()     { return $GLOBALS['CONN']['hr']; }
function connectPins()   { return $GLOBALS['CONN']['pins']; }
function connectInfoEd() { return $GLOBALS['CONN']['infoed']; }
$OCC_CONNECTS = 0;
function penumbraConnectSubquerySource($name) { $GLOBALS['OCC_CONNECTS']++; return $GLOBALS['CONN'][strtolower(trim((string)$name))]; }

$oracleTableNames = array('T1', 'ALC_SRAR');
$finTableNames = array('PS_NC_PROJECT_GR');
$hrTableNames = array();
$pinsTableNames = array('COLLEGES', 'PERSONNEL');
$infoEdTableNames = array('PROPOSAL', 'UNIT');   // InfoEd has a UNIT too: a source's tables never answer to it
$penumbra_subquery_default_cap = 3;      // small limits so the suite runs fast; the lane logic is identical
$penumbra_subquery_hard_ceiling = 5;
$GLOBALS['penumbraSqlScoped'] = false;

$OCCDEF = array('label' => 'OCC MySQL', 'driver' => 'mysql', 'host' => 'oitras.oit.ncsu.edu', 'port' => 3306,
                'database' => 'occhealth', 'user' => 'u', 'pass' => 'p', 'tables' => array('ANIMAL_CONTACT', 'PERSONAL_INFO', 'UNIT'));
$ALL3 = array('OCCHEALTH.ANIMAL_CONTACT', 'OCCHEALTH.PERSONAL_INFO', 'OCCHEALTH.UNIT');
$ACF = "SELECT p.last_name, p.first_name, p.middle_initial, a.rcvd_acf, a.rcvd_acf_date, a.waived, u.unit_name "
     . "FROM occhealth.animal_contact a LEFT JOIN occhealth.personal_info p ON a.person_id = p.person_id "
     . "LEFT JOIN occhealth.unit u ON p.unit_id = u.unit_id";

function sameSet($a, $b) {
    if (!is_array($a) || !is_array($b)) return false;
    $a = array_values(array_unique($a)); $b = array_values(array_unique($b)); sort($a); sort($b);
    return $a === $b;
}

// ================================================================== 1. config
echo "=== CONFIG ===\n";
$good = $OCCDEF; $good['driver'] = 'MySQL'; $good['tables'] = array('animal_contact', ' Personal_Info ', 'UNIT', 'occhealth.unit');
$cfg = array('subquery_sources' => array(
    'OCC ' => $good,
    'pins' => $OCCDEF, 'IEPrd' => $OCCDEF, 'oracle' => $OCCDEF, 'fin' => $OCCDEF, 'Bad-Name' => $OCCDEF, '9occ' => $OCCDEF,
    'pg' => array_merge($OCCDEF, array('driver' => 'pgsql')),
    'nodriver' => array_diff_key($OCCDEF, array('driver' => 1)),
    'nopass' => array_diff_key($OCCDEF, array('pass' => 1)),
    'nouser' => array_diff_key($OCCDEF, array('user' => 1)),
    'baddb' => array_merge($OCCDEF, array('database' => 'occ;x')),
    'badhost' => array_merge($OCCDEF, array('host' => 'h x')),
    'notarray' => 'mysql',
));
list($S0, $T0) = penumbraLoadSubquerySources($cfg);
ok(array_keys($S0) === array('occ'), 'only the good entry loads, under its lower-case name (got ' . json_encode(array_keys($S0)) . ')');
ok(isset($T0['occ']) && $T0['occ'] === $ALL3, 'tables upper-cased, trimmed, qualified with the database, once each (got ' . json_encode(isset($T0['occ']) ? $T0['occ'] : null) . ')');
ok(array_keys($T0) === array('occ'), 'no table list for a skipped entry');
$logNow = (string)@file_get_contents($LOG);
ok(substr_count($logNow, 'subquery_sources entry') === 13, '13 skipped entries logged (got ' . substr_count($logNow, 'subquery_sources entry') . ')');
ok(strpos($logNow, "'p'") === false && strpos($logNow, "pass' => ") === false, 'the log names the entry, never its values');
ok(penumbraLoadSubquerySources(array('allowed_tables' => array())) === array(array(), array()), 'no subquery_sources: none');
ok(penumbraLoadSubquerySources(null) === array(array(), array()), 'no config: none');
ok(penumbraLoadSubquerySources(array('subquery_sources' => 'occ')) === array(array(), array()), 'subquery_sources not a list: none');
$qcfg = $OCCDEF; $qcfg['tables'] = array('unit', 'other.T');
list(, $Tq) = penumbraLoadSubquerySources(array('subquery_sources' => array('occ' => $qcfg)));
ok($Tq['occ'] === array('OCCHEALTH.UNIT', 'OTHER.T'), 'a name the config qualifies is kept as written');

// the request's lists, as db_connection.php builds them
list($penumbraSubquerySources, $penumbraSubquerySourceTablesAll) = penumbraLoadSubquerySources(array('subquery_sources' => array('occ' => $OCCDEF)));
$penumbraSubquerySourceTables = $penumbraSubquerySourceTablesAll;
ok(penumbraSubquerySource('OCC') !== null && penumbraSubquerySource(' occ ')['database'] === 'occhealth', 'penumbraSubquerySource: case and spaces');
ok(penumbraSubquerySource('pins') === null && penumbraSubquerySource('') === null && penumbraSubquerySource('nope') === null, 'penumbraSubquerySource: a connection or an unknown name is no source');

// ================================================================== 2. gate
echo "=== GATE ===\n";
function gate($sql, $allowed = null) {
    try { return array(penumbraSubquerySourceGate('occ', $sql, $allowed === null ? $GLOBALS['ALL3'] : $allowed), null); }
    catch (Exception $e) { return array(null, $e->getMessage()); }
}
function refused($sql, $needle, $label) {
    list($t, $e) = gate($sql);
    ok($e !== null && strpos($e, 'Security Violation: ') === 0 && stripos($e, $needle) !== false,
       "refused: $label" . ($e === null ? ' (ACCEPTED, tables ' . json_encode($t) . ')' : " (got: $e)"));
}
function accepted($sql, $want, $label) {
    list($t, $e) = gate($sql);
    $got = is_array($t) ? array_map('strtoupper', $t) : null;
    ok($e === null && sameSet($got, $want), "accepted: $label" . ($e !== null ? " (got: $e)" : ' (tables ' . json_encode($got) . ')'));
}
accepted($ACF, $ALL3, 'the acf-received query: its three tables');
accepted('SELECT 1', array(), 'no FROM at all');
accepted('SELECT 1 FROM DUAL', array('DUAL'), 'FROM DUAL');
accepted("SELECT 'FROM mysql.user -- # /* ; @x {} [] `' AS a, 'it''s' AS b FROM occhealth.unit", array('OCCHEALTH.UNIT'), 'every refused mark inside text');
accepted("SELECT 'x'' FROM mysql.user --' AS a FROM occhealth.unit", array('OCCHEALTH.UNIT'), "a doubled quote stays in its text, as MySQL reads it");
accepted('SELECT "unit_name" FROM occhealth.unit', array('OCCHEALTH.UNIT'), 'a "quoted" name (ANSI_QUOTES)');
accepted('WITH u AS (SELECT unit_id FROM occhealth.unit) SELECT * FROM u', array('OCCHEALTH.UNIT'), 'a WITH of its own');
accepted('SELECT unit_name FROM occhealth.unit ;  ', array('OCCHEALTH.UNIT'), 'a trailing semicolon');
accepted('select * from OccHealth.Unit order by 1 limit 5', array('OCCHEALTH.UNIT'), 'any case, ORDER BY, LIMIT');
accepted("SELECT N'x', X'41', B'1', _utf8mb4'y' FROM occhealth.unit", array('OCCHEALTH.UNIT'), 'prefixed literals');
accepted("SELECT unit_name FROM occhealth.unit WHERE unit_name = 'Caf\xC3\xA9'", array('OCCHEALTH.UNIT'), 'non-ASCII inside text');
accepted("SELECT a.person_id\r\n\tFROM occhealth.animal_contact a", array('OCCHEALTH.ANIMAL_CONTACT'), 'CR, LF and tab');
accepted('SELECT x FROM occhealth.unit u JOIN occhealth.unit v ON u.unit_id = v.unit_id', array('OCCHEALTH.UNIT'), 'a self join');

refused('   ', 'empty', 'an empty query');
refused("SELECT 'a" . chr(92) . "' FROM occhealth.unit", 'backslash', 'a backslash (escapes a quote unless NO_BACKSLASH_ESCAPES)');
refused("SELECT unit_name FROM occhealth.unit WHERE 1 = 1" . chr(1), 'control character', 'a control character');
refused("SELECT unit_name FROM occhealth.unit WHERE unit_name = 'a" . chr(0) . "'", 'control character', 'a NUL inside text');
refused("SELECT unit_name FROM occhealth.unit\xC2\xA0x", 'plain ASCII', 'a no-break space outside text');
refused('SELECT unit_name FROM occhealth.unit -- note', 'comment', '-- comment');
refused('SELECT a FROM occhealth.unit WHERE b = 1 --1 UNION SELECT c FROM mysql.user', 'comment', "--1 (MySQL: minus minus one; the scanner: a comment)");
refused("SELECT a FROM occhealth.unit # '\n UNION SELECT c FROM mysql.user -- '", 'comment', "# comment holding a quote");
refused('SELECT a FROM occhealth.unit /* x */', 'comment', '/* */ comment');
refused('SELECT a FROM occhealth.unit /*!50000 UNION SELECT c FROM mysql.user */', 'comment', '/*! executable comment');
refused('SELECT a /*+ SET_VAR(sql_mode = 1) */ FROM occhealth.unit', 'comment', 'an optimizer hint');
refused('SELECT a FROM `occhealth`.`unit`', 'backtick', 'backtick names');
refused('SELECT a FROM occhealth.unit u JOIN `mysql`.`user` m ON 1 = 1', 'backtick', 'a backtick join');
refused('SELECT a FROM occhealth.unit u, `mysql`.user m', 'backtick', 'a backtick comma join');
refused('SELECT a FROM occhealth.unit UNION TABLE mysql.user', 'TABLE', 'UNION TABLE');
refused('select a from occhealth.unit union table mysql.user', 'TABLE', 'union table, lower case');
refused('SELECT a FROM occhealth.unit u STRAIGHT_JOIN mysql.user m ON 1 = 1', 'STRAIGHT_JOIN', 'STRAIGHT_JOIN');
refused('SELECT STRAIGHT_JOIN a FROM occhealth.unit', 'STRAIGHT_JOIN', 'STRAIGHT_JOIN as a modifier');
refused('SELECT a FROM occhealth.unit; SELECT 1', 'second statement', 'a second statement');
refused('SELECT a FROM occhealth.unit LIMIT 1, 2', 'LIMIT n OFFSET m', "LIMIT m, n (the scanner reads its comma as a join), with the spelling to use");
refused('SELECT a FROM occhealth.unit WHERE b IN (SELECT c FROM occhealth.unit limit 0 ,1)', 'LIMIT n OFFSET m', '...in a subquery and lower case too');
refused("SELECT a FROM occhealth.unit INTO OUTFILE 'c:/x.txt'", 'INTO', 'INTO OUTFILE');
refused('SELECT a FROM occhealth.unit INTO DUMPFILE x', 'INTO', 'INTO DUMPFILE');
refused('SELECT @@version', '@', '@@ variable');
refused("SELECT a FROM occhealth.unit WHERE b = @x", '@', '@ variable');
refused('SELECT a FROM {OJ occhealth.unit u LEFT OUTER JOIN mysql.user m ON 1 = 1}', 'brace', '{OJ } escape');
refused('SELECT [a] FROM occhealth.unit', 'square bracket', 'square brackets');
refused('SELECT a FROM occhealth.unit FOR UPDATE', 'locking', 'FOR UPDATE');
refused('SELECT a FROM occhealth.unit FOR SHARE', 'locking', 'FOR SHARE');
refused('SELECT a FROM occhealth.unit LOCK IN SHARE MODE', 'locking', 'LOCK IN SHARE MODE');
refused("SELECT LOAD_FILE('c:/x')", 'LOAD_FILE', 'LOAD_FILE');
refused('SELECT SLEEP(5)', 'SLEEP', 'SLEEP');
refused('SELECT sleep (5)', 'SLEEP', 'sleep with a space');
refused("SELECT BENCHMARK(1000, MD5('a'))", 'BENCHMARK', 'BENCHMARK');
refused("SELECT GET_LOCK('a', 1)", 'GET_LOCK', 'GET_LOCK');
refused('SELECT a FROM occhealth.unit WHERE SLEEP(1) = 0', 'SLEEP', 'SLEEP in a WHERE');
refused('HANDLER occhealth.unit OPEN', 'HANDLER', 'HANDLER');
refused('SELECT a FROM occhealth.unit PROCEDURE ANALYSE()', 'PROCEDURE', 'PROCEDURE ANALYSE');
refused('SELECT unit_name FROM unit', "table 'UNIT'", 'a table without its database');
refused('SELECT unit_name FROM unit', 'occhealth.unit', '...and the message says how to write it');
refused('SELECT * FROM mysql.user', "table 'MYSQL.USER'", "another database's table");
refused('SELECT * FROM occhealth.users', "table 'OCCHEALTH.USERS'", 'a table not on the list');
refused('SELECT unit_name FROM occhealth.unit WHERE unit_id IN (SELECT 1 FROM mysql.user)', 'MYSQL.USER', 'a subquery in WHERE');
refused('SELECT * FROM occhealth.unit, mysql.user', 'MYSQL.USER', 'a comma join');
refused('SELECT * FROM (SELECT * FROM mysql.user) t', 'MYSQL.USER', 'a derived table');
refused('SELECT * FROM occhealth.unit NATURAL JOIN mysql.user', 'MYSQL.USER', 'NATURAL JOIN');
refused('SELECT (SELECT authentication_string FROM mysql.user LIMIT 1) AS x', 'MYSQL.USER', 'a scalar subquery');
refused('SELECT * FROM occhealth.unit WHERE EXISTS (SELECT * FROM mysql.user)', 'MYSQL.USER', 'EXISTS');
refused('SELECT unit_name FROM occhealth.unit UNION SELECT user FROM mysql.user', 'MYSQL.USER', 'UNION');
refused('SELECT table_name FROM information_schema.tables', 'INFORMATION_SCHEMA.TABLES', 'information_schema');
refused('SELECT * FROM mysql . user', 'Security Violation', 'a spaced dot');
refused('SELECT * FROM "mysql"."user"', 'Security Violation', '"quoted" names of another database');
refused("SELECT a FROM occhealth.unit WHERE b IN (SELECT q'[' FROM occhealth.unit UNION SELECT c FROM mysql.user WHERE ']' = 'x')", 'MYSQL.USER',
        "q'[ (MySQL: a name and a text; the scanner: an Oracle q-quote)");
refused("SELECT * FROM JSON_TABLE('[1]', '\$[*]' COLUMNS (a INT PATH '\$')) AS j", 'Security Violation', 'JSON_TABLE (no table it can name)');
refused('SELECT x FROM (SELECT 1 AS x) AS t', 'cannot read', 'a FROM with no table the scanner can name (fail closed)');
refused("SELECT 'abc FROM occhealth.unit", 'unclosed', 'an unclosed quote');
refused('SELECT "abc FROM occhealth.unit', 'unclosed', 'an unclosed double quote');
list(, $eNarrow) = gate($ACF, array('OCCHEALTH.UNIT'));
ok($eNarrow !== null && strpos($eNarrow, 'OCCHEALTH.ANIMAL_CONTACT') !== false, 'the list the caller passes is the list (got: ' . $eNarrow . ')');
list(, $eWhere) = gate('SELECT * FROM mysql.user');
ok(strpos((string)$eWhere, "on the 'occ' connection (MySQL)") !== false, 'the message names the source');

// ================================================================== 3. scope
echo "=== SCOPE ===\n";
ok(penumbraSubquerySourceScope(array('sql' => array()), array()) === array('occ' => array()), 'deny by default');
ok(penumbraSubquerySourceScope(array(), array()) === array('occ' => array()), 'no grants at all: none');
ok(sameSet(penumbraSubquerySourceScope(array('sql' => array('occ' => '*')), array())['occ'], $ALL3), "a whole-source grant ('*'): every table");
ok(penumbraSubquerySourceScope(array('sql' => array('occ' => array('OCCHEALTH.UNIT'))), array())['occ'] === array('OCCHEALTH.UNIT'), 'a table grant: that table');
ok(penumbraSubquerySourceScope(array('sql' => array('occ' => array('occhealth.unit'))), array())['occ'] === array('OCCHEALTH.UNIT'), 'a table grant in lower case');
ok(penumbraSubquerySourceScope(array('sql' => array('occ' => array('UNIT'))), array())['occ'] === array(), 'a bare table name grants nothing');
ok(penumbraSubquerySourceScope(array('sql' => array()), array('OCCHEALTH.ANIMAL_CONTACT', 'UNIT', 'MYSQL.USER'))['occ'] === array('OCCHEALTH.ANIMAL_CONTACT'),
   "the report's own tables: only the source's, written as the source writes them");
ok(penumbraSubquerySourceScope(array('sql' => array('ieprd' => '*', 'infoed' => '*')), array('UNIT'))['occ'] === array(), "a connection's grant gives nothing here (InfoEd's UNIT included)");
ok(sameSet(penumbraSubquerySourceScope(array('sql' => array('occ' => array('OCCHEALTH.UNIT'))), array('OCCHEALTH.PERSONAL_INFO'))['occ'],
           array('OCCHEALTH.UNIT', 'OCCHEALTH.PERSONAL_INFO')), 'grant and report tables together');
$saved5 = array($oracleTableNames, $pinsTableNames, $infoEdTableNames, $hrTableNames, $finTableNames);
penumbraApplySqlScope(array('sql' => array()), array('OCCHEALTH.UNIT', 'T1'));
ok($penumbraSubquerySourceTables === array('occ' => array('OCCHEALTH.UNIT')), 'penumbraApplySqlScope narrows the source list to the report (got ' . json_encode($penumbraSubquerySourceTables) . ')');
ok($oracleTableNames === array('T1') && $infoEdTableNames === array() && !empty($GLOBALS['penumbraSqlScoped']), '...and the five lists as before');
ok($penumbraSubquerySourceTablesAll['occ'] === $ALL3, '...and keeps the whole list for the next narrowing');
list($oracleTableNames, $pinsTableNames, $infoEdTableNames, $hrTableNames, $finTableNames) = $saved5;
$GLOBALS['penumbraSqlScoped'] = false;
$penumbraSubquerySourceTables = $penumbraSubquerySourceTablesAll;
ok(penumbraTablesOutOfScope(array('sql' => array('occ' => '*')), array('OCCHEALTH.UNIT', 'MYSQL.USER', 'T1')) === array('MYSQL.USER', 'T1'),
   'save check: a source grant covers its tables only');
ok(penumbraTablesOutOfScope(array('sql' => array()), array('OCCHEALTH.UNIT')) === array('OCCHEALTH.UNIT'), 'save check: no grant, out of scope');
ok(penumbraTablesOutOfScope(array('sql' => array()), array('OCCHEALTH.UNIT'), array('OCCHEALTH.UNIT')) === array(), "save check: the report's own table (overwrite) in scope");
ok(penumbraTablesOutOfScope(array('sql' => array('occ' => array('UNIT'))), array('OCCHEALTH.UNIT', 'UNIT')) === array('OCCHEALTH.UNIT', 'UNIT'), 'save check: a bare grant covers nothing');
$gcfg = array('user_grants' => array('jdoe' => array(array('sql' => 'occ', 'tables' => array('occhealth.unit')), array('sql' => 'OCC'))),
              'subquery_sources' => array());
$g1 = penumbraNormalizeGrants($gcfg, 'JDoe');
ok(isset($g1['sql']['occ']) && $g1['sql']['occ'] === '*', "penumbraNormalizeGrants: {sql: 'occ'} is the whole source, and wins");
$g2 = penumbraNormalizeGrants(array('user_grants' => array('jdoe' => array(array('sql' => 'occ', 'tables' => array('occhealth.unit'))))), 'jdoe');
ok(isset($g2['sql']['occ']) && $g2['sql']['occ'] === array('OCCHEALTH.UNIT'), 'penumbraNormalizeGrants: a table grant upper-cased');

// ================================================================== 4. end to end
echo "=== END TO END ===\n";
/** Runs executeSubqueryLogic on a scenario; returns array(result|null, exception message|null, connection log, binds). */
function sq($db, $sql, $format, $target, $rows, $json = true, $params = null, $meta = array()) {
    $GLOBALS['SCEN_ROWS'] = $rows; $GLOBALS['SCEN_META'] = $meta; $GLOBALS['BOUND'] = array();
    $GLOBALS['penumbra_sq_tagseq'] = 0;
    $key = strtolower($db) === 'oracle' ? 'ieprd' : strtolower($db);
    if (isset($GLOBALS['CONN'][$key])) $GLOBALS['CONN'][$key]->log = array();
    $binds = $json ? array() : null;
    $res = null; $err = null;
    try {
        if ($json) { $res = executeSubqueryLogic($db, $sql, $format, $target, $params, $binds); }
        else { $nb = null; $res = executeSubqueryLogic($db, $sql, $format, $target, $params, $nb); }
    } catch (Exception $e) { $err = $e->getMessage(); }
    $log = isset($GLOBALS['CONN'][$key]) ? $GLOBALS['CONN'][$key]->log : array();
    return array($res, $err, $log, $binds);
}
function preparedSql($log) { foreach ($log as $l) if (strpos($l, 'PREPARE ') === 0) return substr($l, 8); return ''; }
function acfRows($n) { $r = array(); for ($i = 1; $i <= $n; $i++) $r[] = array('last_name' => "Doe$i", 'first_name' => 'Jo', 'middle_initial' => 'Q',
    'rcvd_acf' => '1', 'rcvd_acf_date' => '2024-01-0' . min($i, 9), 'waived' => '0', 'unit_name' => 'Vet Med'); return $r; }

$c0 = $OCC_CONNECTS;
list($r, $e, $log, $b) = sq('occ', $ACF, 'cte', 'oracle', acfRows(3));
ok($e === null && strpos((string)$r, 'JSON_TABLE') !== false && count($b) > 0, 'the acf-received tag runs: a JSON_TABLE CTE with its binds' . ($e ? " (got: $e)" : ''));
ok(substr(preparedSql($log), -8) === "\nLIMIT 6", 'JSON lane: LIMIT ceiling + 1 appended (got ...' . json_encode(substr(preparedSql($log), -20)) . ')');
ok($OCC_CONNECTS === $c0 + 1, 'one connection made');
ok(strpos((string)$r, 'RCVD_ACF_DATE') !== false && strpos((string)$r, 'LAST_NAME') !== false, 'MySQL column names come out upper-case for the outer query');
list($r, $e, $log) = sq('occ', $ACF, 'cte', 'oracle', acfRows(7));
ok($e !== null && strpos($e, 'more than 5 rows') !== false, 'over the ceiling: loud, never a silent cut (got: ' . $e . ')');
list($r, $e, $log) = sq('occ', $ACF . ' ORDER BY a.person_id LIMIT 2', 'cte', 'oracle', acfRows(7));
ok($e === null && substr(preparedSql($log), -7) === 'LIMIT 2' && substr_count(preparedSql($log), 'LIMIT') === 1, "the author's own LIMIT n is kept, nothing appended");
list($r, $e, $log) = sq('occ', $ACF . ' LIMIT 2 OFFSET 1', 'cte', 'oracle', acfRows(7));
ok($e === null && substr_count(preparedSql($log), 'LIMIT') === 1, "...LIMIT n OFFSET m too");
list($r, $e, $log) = sq('occ', $ACF . ' LIMIT 1, 2', 'cte', 'oracle', acfRows(7));
ok($e !== null && strpos($e, 'write LIMIT n OFFSET m') !== false && $log === array(), '...LIMIT m, n is refused before the connection, saying what to write');
list($r, $e, $log) = sq('occ', 'SELECT t.unit_id FROM (SELECT unit_id FROM occhealth.unit LIMIT 2) t', 'cte', 'oracle', array(array('unit_id' => '1')));
ok($e === null && substr(preparedSql($log), -8) === "\nLIMIT 6", 'a LIMIT inside parentheses is not the statement\'s: LIMIT still appended');
list($r, $e, $log) = sq('occ', $ACF, 'cte', 'oracle', acfRows(3), false);
ok($e === null && strpos((string)$r, 'JSON_TABLE') === false && substr(preparedSql($log), -8) === "\nLIMIT 4", 'literal lane: LIMIT default cap + 1');
list($r, $e, $log) = sq('occ', $ACF, 'cte', 'oracle', acfRows(4), false);
ok($e !== null && strpos($e, 'more than 3 rows') !== false, 'literal lane over its cap: loud');
list($r, $e, $log) = sq('occ', 'WITH u AS (SELECT unit_id FROM occhealth.unit) SELECT * FROM u', 'cte', 'oracle', array(array('unit_id' => '1')));
ok($e === null && strpos(preparedSql($log), 'ROWNUM') === false && substr(preparedSql($log), -8) === "\nLIMIT 6", 'a WITH query: LIMIT appended, no Oracle ROWNUM wrap');
list($r, $e, $log) = sq('occ', 'SELECT unit_name FROM occhealth.unit;', 'cte', 'oracle', array(array('unit_name' => 'A')));
ok($e === null && preparedSql($log) === "SELECT unit_name FROM occhealth.unit\nLIMIT 6", 'a trailing semicolon is dropped before the LIMIT');
$c0 = $OCC_CONNECTS;
list($r, $e, $log) = sq('occ', 'SELECT * FROM mysql.user', 'cte', 'oracle', array(array('x' => '1')));
ok($e !== null && strpos($e, 'Security Violation') === 0 && $log === array() && $OCC_CONNECTS === $c0, 'a refused query never reaches the connection');
list($r, $e, $log) = sq('occ', 'SELECT a FROM occhealth.unit UNION TABLE mysql.user', 'cte', 'oracle', array(array('x' => '1')));
ok($e !== null && strpos($e, 'TABLE is not permitted') !== false && $log === array(), 'the source gate runs inside the tag');
list($r, $e) = sq('occ', 'SHOW TABLES', 'cte', 'oracle', array());
ok($e !== null && strpos($e, 'Only SELECT or WITH') !== false, 'SELECT or WITH only, as for every tag');
$penumbraSubquerySourceTables = array('occ' => array());
list($r, $e, $log) = sq('occ', $ACF, 'cte', 'oracle', acfRows(1));
ok($e !== null && strpos($e, "Access to table 'OCCHEALTH.") !== false && $log === array(), 'a caller scoped out of the source is refused');
$penumbraSubquerySourceTables = array('occ' => array('OCCHEALTH.UNIT'));
list($r, $e) = sq('occ', 'SELECT unit_name FROM occhealth.unit', 'cte', 'oracle', array(array('unit_name' => 'A')));
ok($e === null, '...and one scoped to a table reads that table');
$penumbraSubquerySourceTables = $penumbraSubquerySourceTablesAll;
list($r, $e, $log) = sq('pins', 'SELECT unit_name FROM occhealth.unit', 'cte', 'oracle', array(array('unit_name' => 'A')));
ok($e !== null && strpos($e, 'Security Violation') === 0 && $log === array(), "a source's table is no connection's table");
list($r, $e, $log) = sq('infoed', 'SELECT unit_name FROM unit', 'cte', 'oracle', array(array('unit_name' => 'A')));
ok($e === null && count($log) > 0, "InfoEd's own UNIT still reads on InfoEd");
list($r, $e) = sq('nope', 'SELECT 1', 'cte', 'oracle', array());
ok($e === 'Unknown database identifier: nope', 'an unknown db= is still refused (got: ' . $e . ')');
list($r, $e, $log) = sq('occ', 'SELECT unit_name FROM occhealth.unit WHERE unit_id = :p1 OR parent_id = :p1 OR name = :p2', 'cte', 'oracle',
                        array(array('unit_name' => 'A')), true, array('5', 'x'));
ok($e === null && strpos(preparedSql($log), 'unit_id = ? OR parent_id = ? OR name = ?') !== false && strpos(preparedSql($log), ':p') === false,
   "prompt markers become '?' in order (pdo_mysql's native prepares take no :names)");
ok($GLOBALS['BOUND'] === array(1 => '5', 2 => '5', 3 => 'x'), '...each bound by position (got ' . json_encode($GLOBALS['BOUND']) . ')');
list($r, $e, $log) = sq('occ', 'SELECT unit_name FROM occhealth.unit WHERE created > :p1', 'cte', 'oracle', array(array('unit_name' => 'A')), true, array('19-NOV-26'));
ok($e === null && isset($GLOBALS['BOUND'][1]) && $GLOBALS['BOUND'][1] === '2026-11-19', "a date bound as YYYY-MM-DD (got " . json_encode($GLOBALS['BOUND']) . ')');
list($r, $e) = sq('occ', 'SELECT unit_name FROM occhealth.unit', 'cte', 'oracle', array(array('unit_name' => 'ab  ')), false);
ok($e === null && strpos((string)$r, "'ab  '") !== false, 'MySQL values keep their trailing blanks (only SQL Server CHAR is trimmed)');
$s3 = "SELECT * FROM X WHERE d = '19-NOV-26' AND k IN [SUBQUERY;db=occ;query=SELECT k FROM occhealth.unit WHERE d > '19-NOV-26']";
ok(penumbraOffsetInMssqlTag($s3, strpos($s3, "'19-NOV-26'")) === false, 'an outer date is not in an occ tag');
ok(penumbraOffsetInMssqlTag($s3, strrpos($s3, "'19-NOV-26'")) === true, 'a date inside an occ tag goes out as YYYY-MM-DD (?json=1 and the scheduler)');
$s4 = "SELECT * FROM X WHERE k IN [SUBQUERY;db=ieprd;query=SELECT k FROM T1 WHERE d > '19-NOV-26']";
ok(penumbraOffsetInMssqlTag($s4, strrpos($s4, "'19-NOV-26'")) === false, '...an Oracle tag still takes Oracle dates');
$m1 = penumbraSubqueryErrorMessage('CTE_SUBQUERY', 'occ', 'SQLSTATE[42000]: Syntax error or access violation: 1064 You have an error in your SQL syntax');
ok(strpos($m1, 'db=occ is MySQL') !== false && strpos($m1, 'occhealth.<table>') !== false, 'a MySQL error: the hint says MySQL and how to name a table');
$m2 = penumbraSubqueryErrorMessage('CTE_SUBQUERY', 'pins', 'SQLSTATE[42000]: Incorrect syntax near x');
ok(strpos($m2, 'Hint:') !== false && strpos($m2, 'is MySQL') === false, "a connection's error: its hint as before");
$m3 = penumbraSubqueryErrorMessage('CTE_SUBQUERY', 'occ', "Security Violation: TABLE is not permitted in a subquery on the 'occ' connection (MySQL).");
ok(strpos($m3, 'Hint:') === false && strpos($m3, 'is MySQL') === false, 'a refusal: no dialect hint');
ok(penumbraQueryFailDb('occ') === 'OCC MySQL' && penumbraQueryFailDb(' OCC ') === 'OCC MySQL', 'failure label: the config label');
ok(penumbraQueryFailDb('pins') === 'PINS MS-SQL' && penumbraQueryFailDb('ieprd') === 'IEPrd Oracle' && penumbraQueryFailDb('nope') === null, 'failure labels of the connections as before');
$keepSources = $penumbraSubquerySources; unset($penumbraSubquerySources['occ']['label']);
ok(penumbraQueryFailDb('occ') === 'OCC MySQL', 'no label: the name and MySQL');
$penumbraSubquerySources = $keepSources;

// ================================================================== 5. structure
echo "=== STRUCTURE ===\n";
$conn = lift_function($SRC['D'], 'penumbraConnectSubquerySource');
ok(strpos($conn, '$pdo->exec("SET SESSION TRANSACTION READ ONLY");') !== false, 'the session is read-only');
ok(strpos($conn, "'ANSI_QUOTES', 'NO_BACKSLASH_ESCAPES')\");") !== false, 'sql_mode gains ANSI_QUOTES and NO_BACKSLASH_ESCAPES (the scanner\'s quoting)');
ok(strpos($conn, '$pdo->exec("SET SESSION max_execution_time = " . $ms);') !== false && strpos($conn, ': 60000;') !== false, 'a statement timeout, 60 s by default');
ok(strpos($conn, "PDO::ATTR_EMULATE_PREPARES   => false") !== false, 'native prepares (one statement per execute)');
ok(strpos($conn, "\$opts[\$mysqlAttr('ATTR_MULTI_STATEMENTS', 'MYSQL_ATTR_MULTI_STATEMENTS')] = false;") !== false, 'multi-statements off');
ok(strpos($conn, "\$opts[\$mysqlAttr('ATTR_LOCAL_INFILE', 'MYSQL_ATTR_LOCAL_INFILE')] = false;") !== false, 'LOCAL INFILE off');
ok(strpos($conn, ';charset=utf8mb4') !== false && strpos($conn, 'PDO::ATTR_STRINGIFY_FETCHES  => true') !== false, 'utf8mb4, values as text');
ok(preg_match('/\$pdo = new PDO\(.*?\n.*?SET SESSION TRANSACTION READ ONLY.*?\n.*?sql_mode.*?\n.*?max_execution_time.*?\n\s*\} catch \(PDOException \$e\)/s', $conn) === 1,
   'the three SETs run inside the connect: a failed SET is a failed connect');
$loader = lift_function($SRC['D'], 'penumbraLoadSubquerySources');
ok(strpos($loader, 'TableNames') === false && strpos($loader, 'allowed_tables') === false, 'the loader never touches the five allow-lists');
$posFin = strpos($SRC['D'], "\$finTableNames    = isset(\$config['allowed_tables']['fin'])");
$loadLine = 'list($penumbraSubquerySources, $penumbraSubquerySourceTablesAll) = penumbraLoadSubquerySources($config);';
ok($posFin !== false && substr_count($SRC['D'], $loadLine) === 1 && strpos($SRC['D'], $loadLine) > $posFin, 'the sources load once, after the five lists');
$esl = lift_function($SRC['S'], 'executeSubqueryLogic');
$pGate = strpos($esl, 'penumbraSubquerySourceGate('); $pConn = strpos($esl, 'penumbraConnectSubquerySource(');
ok($pGate !== false && $pConn !== false && $pGate < $pConn, 'the gate comes before the connection');
ok(substr_count($SRC['S'], 'penumbraConnectSubquerySource(') === 1, 'one place connects to a source');
$lb = strlen((string)@file_get_contents($LOG));
$e1 = $e2 = $e3 = null;
try { real_penumbraConnectSubquerySource('occ'); } catch (Exception $x) { $e1 = $x->getMessage(); }
try { real_penumbraConnectSubquerySource('occ'); } catch (Exception $x) { $e2 = $x->getMessage(); }
try { real_penumbraConnectSubquerySource('nope'); } catch (Exception $x) { $e3 = $x->getMessage(); }
$logTail = substr((string)@file_get_contents($LOG), $lb);
$hasMysql = class_exists('PDO') && in_array('mysql', PDO::getAvailableDrivers(), true);
ok($hasMysql || ($e1 === 'Could not connect to database: occ' && $e2 === $e1), 'the real connect with no pdo_mysql: "Could not connect", twice (got: ' . $e1 . ' / ' . $e2 . ')');
ok($hasMysql || substr_count($logTail, 'pdo_mysql is not loaded') === 1, '...logged once, not tried again in the request');
ok($e3 === 'Unknown database identifier: nope', 'the real connect: an unknown source');

if ($CONTROL) { ok(false, 'CONTROL: this assertion must fail'); }
@unlink($LOG);
echo "\nPASS $pass   FAIL $fail\n";
exit($fail ? 1 : 0);
