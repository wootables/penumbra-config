<?php
// homefast: the home page's own code, run for real. Lifts from an index.php the data block ("--- LANDING PAGE DATA FETCH ---") and
// the landing markup after it, and runs both over a made-up database: SQLite behind a connection that speaks the few Oracle words
// those statements use. Every statement is kept, in order, so a check can count them.
error_reporting(E_ALL);
date_default_timezone_set('UTC');   // the stand-in's clock: a time is microseconds, SYSDATE is $GLOBALS['HF_NOW']
define('HF_DAY', 86400000000); define('HF_MIN10', 600000000);   // in microseconds
set_error_handler(function ($no, $str, $f, $l) { if (!(error_reporting() & $no)) return false; throw new ErrorException($str, 0, $no, $f, $l); });

class HfStatement {
    private $c; private $sql; private $b = array(); private $rows = array();
    function __construct($c, $sql) { $this->c = $c; $this->sql = $sql; }
    function bindValue($k, $v, $t = null) { $this->b[$k] = $v; return true; }
    function setAttribute($a, $v) { if ($a === PDO::ATTR_PREFETCH) $this->c->prefetch[] = $v; return true; }
    function execute($p = null) { $this->rows = $this->c->run($this->sql, $this->b); return true; }
    function fetch($mode = null) { return $this->rows ? array_shift($this->rows) : false; }
    function fetchAll($mode = null) { $r = $this->rows; $this->rows = array(); return $r; }
}
class HfConnection {
    public $db; public $log = array(); public $prefetch = array(); public $fail = '';   // $fail: a pattern; a statement that matches it throws
    function __construct($db) { $this->db = $db; }
    function prepare($sql) { return new HfStatement($this, $sql); }
    function query($sql) { $s = new HfStatement($this, $sql); $s->execute(); return $s; }
    function run($sql, $b) {
        $this->log[] = trim(preg_replace('/\s+/', ' ', preg_replace('~/\*.*?\*/~s', ' ', $sql)));
        if ($this->fail !== '' && preg_match($this->fail, $sql)) throw new Exception('ORA-00942: made to fail');
        $now = $GLOBALS['HF_NOW']; $s = end($this->log);
        $s = preg_replace_callback('/(TRUNC\(SYSDATE\)|SYSDATE)(?: - (\d+))?/', function ($m) use ($now) {
            return '(' . (($m[1][0] === 'T' ? intdiv($now, HF_DAY) * HF_DAY : $now) - (isset($m[2]) ? (int)$m[2] : 0) * HF_DAY) . ')'; }, $s);
        $s = preg_replace_callback("/INTERVAL '([\\d.]+)' (MINUTE|SECOND)/", function ($m) { return (string)(int)round((float)$m[1] * ($m[2] === 'MINUTE' ? 60000000 : 1000000)); }, $s);
        $s = str_replace(array('NC_REPORTING.', 'DBMS_LOB.INSTR(', 'DBMS_LOB.SUBSTR(', 'DBMS_LOB.GETLENGTH(', 'LENGTH2('), array('', 'INSTR4(', 'SUBSTR3(', 'GETLEN1(', 'GETLEN1('), $s);
        $s = preg_replace('/LISTAGG\((\w+), \'\|\' ON OVERFLOW TRUNCATE\) WITHIN GROUP \(ORDER BY \w+\)/', "GROUP_CONCAT($1, '|' ORDER BY $1)", $s);
        // all the rows as one JSON text; NULL when there are none, where SQLite says []
        $s = preg_replace_callback('/JSON_ARRAYAGG\(JSON_OBJECT\((.*?) RETURNING CLOB\) RETURNING CLOB\)/', function ($m) { return 'CASE WHEN COUNT(*) > 0 THEN json_group_array(json_object(' . str_replace(' VALUE ', ', ', $m[1]) . ')) END'; }, $s);
        $s = preg_replace('/FETCH FIRST (\d+) ROWS ONLY/', 'LIMIT $1', $s);
        $s = preg_replace('/\bROWNUM = 1\b/', '1 = 1', $s);
        $head = 'SELECT GROUPING_ID(D, HR) AS G, D, HR,'; $tail = 'GROUP BY GROUPING SETS ((), (D), (HR))'; $out = array();
        $parts = array($s);
        if (strpos($s, $head) === 0 && substr($s, -strlen($tail)) === $tail) {   // SQLite has no GROUPING SETS: once per set
            $mid = substr($s, strlen($head), -strlen($tail)); $parts = array();
            foreach (array('3 AS G, NULL AS D, NULL AS HR,|', '1 AS G, D, NULL AS HR,|GROUP BY D', '2 AS G, NULL AS D, HR,|GROUP BY HR') as $x) { $x = explode('|', $x); $parts[] = 'SELECT ' . $x[0] . $mid . $x[1]; }
        }
        foreach ($parts as $p) {
            $st = $this->db->prepare($p);
            foreach ($b as $k => $v) $st->bindValue($k, $v);
            $st->execute();
            foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) $out[] = array_map(function ($v) { return $v === null ? null : (string)$v; }, $r);   // as OCI hands them over
        }
        return $out;
    }
}
/** Oracle counts a CLOB in UTF-16 units: a character outside the BMP is two of them. A piece that ends between the two leaves the half
 *  out, one that starts there fails the statement (both measured on the real database, 2026-12-16). */
function hf_units($s) { return preg_match('/[^\x00-\x7F]/', $s) ? preg_match_all('/./su', $s) + preg_match_all('/[\x{10000}-\x{10FFFF}]/u', $s) : strlen($s); }
function hf_slice($s, $n, $a) {
    if (!preg_match('/[^\x00-\x7F]/', $s)) { $r = (string)substr($s, $a - 1, $n); return $r === '' ? null : $r; }
    $out = ''; $at = 1;
    foreach (preg_split('//u', $s, -1, PREG_SPLIT_NO_EMPTY) as $c) {
        $w = strlen($c) === 4 ? 2 : 1; $in = 0;
        for ($k = 0; $k < $w; $k++) if ($at + $k >= $a && $at + $k < $a + $n) $in++;
        if ($in === $w) $out .= $c; elseif ($in && $at < $a) throw new Exception('ORA-22831: Offset or offset+amount does not land on character boundary');
        $at += $w;
    }
    return $out === '' ? null : $out;
}
/** The tables the page reads. $rows: PENUMBRA_AUDIT rows [user, report, micros, action, source]. */
function hf_db() {
    $db = class_exists('Pdo\\Sqlite') ? new \Pdo\Sqlite('sqlite::memory:') : new PDO('sqlite::memory:');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $f = function ($n, $c, $a) use ($db) { return method_exists($db, 'createFunction') ? $db->createFunction($n, $c, $a) : $db->sqliteCreateFunction($n, $c, $a); };
    $f('TO_CHAR', function ($us, $fmt) { if ($us === null) return null; $m = array('HH24' => 'H', 'YYYY-MM-DD' => 'Y-m-d', 'YYYY-MM-DD HH24:MI:SS' => 'Y-m-d H:i:s'); return gmdate($m[$fmt], intdiv((int)$us, 1000000)); }, 2);
    $f('TRUNC', function ($us) { return $us === null ? null : intdiv((int)$us, HF_DAY) * HF_DAY; }, 1);
    $f('INSTR4', function ($h, $n, $a, $b) { if ($h === null) return null; $p = strpos($h, (string)$n); return $p === false ? 0 : $p + 1; }, 4);
    $f('SUBSTR3', function ($s, $n, $a) { return $s === null ? null : hf_slice($s, $n, $a); }, 3);
    $f('GETLEN1', function ($s) { return $s === null ? null : hf_units($s); }, 1);
    $db->exec('CREATE TABLE DUAL (X TEXT)'); $db->exec("INSERT INTO DUAL VALUES ('X')");
    $db->exec('CREATE TABLE PENUMBRA_AUDIT (USER_ID TEXT, REPORT_ID INTEGER, "TIMESTAMP" INTEGER, ACTION TEXT, SOURCE_DATA TEXT)');
    $db->exec('CREATE TABLE PENUMBRA_REPORTS (ID INTEGER, SHORT_ID TEXT, TITLE TEXT, OWNER_ID TEXT, STATE_DATA TEXT, CREATED_AT INTEGER, UPDATED_AT INTEGER)');
    $db->exec('CREATE TABLE PENUMBRA_REPORT_TAGS (REPORT_ID INTEGER, TAG TEXT)');
    $db->exec('CREATE TABLE PENUMBRA_SCHEDULED_TASKS (ID INTEGER, REPORT_ID TEXT, TASK_TYPE TEXT, IS_ACTIVE INTEGER, SUBJECT TEXT, CRON_EXPRESSION TEXT, RECIPIENTS TEXT, OPTIONS TEXT, NEXT_RUN INTEGER)');
    $db->exec('CREATE INDEX IX ON PENUMBRA_AUDIT (REPORT_ID, USER_ID, "TIMESTAMP")');
    return $db;
}

// ---------------------------------------------------------------- what the block calls in other files
$GLOBALS['HF_CALLS'] = array();
function connectOracle() { $GLOBALS['HF_CALLS'][] = 'connect'; return $GLOBALS['HF_CONN']; }
function queryViaOci8($sql, $binds = array()) { return $GLOBALS['HF_CONN']->run($sql, $binds); }   // the raw handle: the same session
function penumbraOneOracleSession($c) { $GLOBALS['HF_CALLS'][] = ($c === $GLOBALS['HF_CONN']) ? 'one session' : 'one session (wrong connection)'; }
function penumbraLogHomeVisit() { $GLOBALS['HF_CALLS'][] = 'visit'; }
function penumbraToolReportIds() { $GLOBALS['HF_CALLS'][] = 'tool ids'; return array(10); }
function penumbraExcludeReportIdsSql($ids, $col = 'REPORT_ID') { return ' AND (' . $col . ' IS NULL OR ' . $col . ' NOT IN (' . implode(',', $ids) . '))'; }
function penumbraSystemShortIds() { return array('__HOME__', '__HEALTH__'); }
function penumbraShortIdSqlList($ids) { $q = array(); foreach ($ids as $i) $q[] = "'" . $i . "'"; return implode(',', $q); }
function penumbraIsReportOwner($o, $u) { return trim((string)$o) !== '' && strtolower(trim((string)$o)) === strtolower(trim((string)$u)); }
function penumbraReportGrantMatches($g, $sid) { return false; }
function penumbra_admin_tools_menu($x) { echo '<!-- admin tools menu -->'; }
function penumbra_admin_tools() { return array(); }
function penumbra_health_snapshot($o) { if (!empty($GLOBALS['HF_HEALTH_FAILS'])) throw new Exception('health'); return array('ok' => true, 'components' => array('scheduler' => array('status' => 'online', 'seconds_ago' => 5), 'databases' => array())); }
function penumbra_recipients_email_set($r) { return preg_split('/[\s,;]+/', strtolower((string)$r), -1, PREG_SPLIT_NO_EMPTY); }
function penumbraSubMyState($raw, $supp, $uid, $mail) { $t = in_array($mail, penumbra_recipients_email_set($raw), true); return array('typed' => $t, 'suppressed' => false, 'mine' => array($mail)); }
function penumbra_cron_human($c) { return 'Every weekday at 9:00 AM'; }

/** The landing block and markup of $src, run as $who; returns the variables the checks compare, plus the html. */
function hf_landing($src, $who, $isAdmin, $hfConn) {
    $GLOBALS['HF_CONN'] = $hfConn; $GLOBALS['HF_CALLS'] = array(); $hfConn->log = array(); $hfConn->prefetch = array();
    if (isset($GLOBALS['HF_SIGNON'])) $pnbSignOnMs = $GLOBALS['HF_SIGNON'];   // an admin's page has signed in before this block
    $hfA = strpos($src, '// --- LANDING PAGE DATA FETCH ---'); if ($hfA === false) throw new Exception('no landing block');
    $hfB = strpos($src, '<div class="landing-container pnl-landing">', $hfA);
    $hfC = strpos($src, '<div class="pnl-foot">', $hfB);
    $hfD = strpos($src, "\n<?php endif; ?>", $hfC); if ($hfB === false || $hfC === false || $hfD === false) throw new Exception('no landing markup');
    $hfCode = '<?php ' . substr($src, $hfA, $hfD - $hfA) . "\n<?php endif; ?>";
    $hfCode = str_replace('while (ob_get_level() > 0) { @ob_end_flush(); }', '', $hfCode, $hfN); if ($hfN !== 1) throw new Exception('the flush moved');
    $hfCode = str_replace('@flush();', '', $hfCode);
    $hfCode = str_replace("require_once 'penumbra_health.php';", '', $hfCode);
    foreach (array('penumbraSubEt', 'penumbraSubChipPaused', 'penumbraSubHomeRow', 'penumbraSubHomeOrder', 'penumbraSubHomeWords', 'penumbraHomePulseSql') as $hfFn) {
        if ($hfFn === 'penumbraHomePulseSql' && strpos($src, 'function penumbraHomePulseSql(') === false) continue;
        if (!function_exists($hfFn)) eval(hf_lift($src, $hfFn));
    }
    $isRepoMode = false; $isRestrictedJsonMode = false; $noadm = false; $pnbEditorRolesOn = true; $currentUserKey = $who; $userGrants = array(); $oracleConn = null; $_GET = array();
    $_SERVER['HTTP_SHIB_MAIL'] = $who . '@example.edu';
    ob_start();
    try { eval('?>' . $hfCode); } catch (Throwable $hfE) { ob_end_clean(); throw $hfE; }
    $hfHtml = ob_get_clean();
    return array('kpi' => $platform_kpi, 'hours' => $pulse_hourly, 'days' => $pulse_daily, 'peak' => $pulse_peak_label, 'delta' => $pulse_views_delta, 'error' => $pnl_load_error,
                 'recent' => $recent_reports, 'updated' => $pnl_updated_rows, 'deliveries' => $pnl_deliveries, 'new' => $pnl_new_reports, 'errors' => $pnl_task_errors,
                 'health' => isset($pnl_health) ? $pnl_health : null, 'laps' => isset($pnl_laps) ? $pnl_laps : null, 'calls' => $GLOBALS['HF_CALLS'], 'log' => $hfConn->log, 'prefetch' => $hfConn->prefetch, 'html' => $hfHtml);
}
function hf_lift($src, $name) {
    $tok = token_get_all($src); $n = count($tok);
    for ($i = 0; $i < $n; $i++) {
        if (!is_array($tok[$i]) || $tok[$i][0] !== T_FUNCTION) continue;
        $j = $i + 1; while ($j < $n && is_array($tok[$j]) && $tok[$j][0] === T_WHITESPACE) $j++;
        if (!($j < $n && is_array($tok[$j]) && $tok[$j][0] === T_STRING && $tok[$j][1] === $name)) continue;
        $buf = ''; $depth = 0; $started = false;
        for ($k = $i; $k < $n; $k++) {
            $buf .= is_array($tok[$k]) ? $tok[$k][1] : $tok[$k];
            if (!is_array($tok[$k]) && $tok[$k] === '{') { $depth++; $started = true; }
            else if (is_array($tok[$k]) && ($tok[$k][0] === T_CURLY_OPEN || $tok[$k][0] === T_DOLLAR_OPEN_CURLY_BRACES)) { $depth++; }
            else if (!is_array($tok[$k]) && $tok[$k] === '}') { $depth--; if ($started && $depth === 0) return $buf; }
        }
    }
    throw new Exception('no function ' . $name);
}
