<?php
// dumpwarn: what a scheduled table copy (DB_DUMP) says about its rows. See README.md.
//
//     php.exe -n -d extension_dir=<php>\ext -d extension=pdo_sqlite -d extension=mbstring -d disable_functions=mail test.php <app folder> <out.json>
//
// The task loop's whole DB_DUMP branch is taken from schedule_runner.php as text and run, with the functions it calls taken by
// name. Stand-ins: the report (execute_scheduled_report), the audit insert, mail(), and the writer's connection, which is
// SQLite behind the few Oracle statements a copy sends. No database is asked and no email is sent.
error_reporting(E_ALL);
ini_set('display_errors', '1');
date_default_timezone_set('America/New_York');
list(, $APP, $OUTFILE) = $argv;
require dirname(__DIR__) . '/_lib/pnblift.php';

$ROWS = array();          // every check: array(name, ok, info)
$PHPSAID = array();       // notices and warnings of the app's code
set_error_handler(function ($no, $msg, $file, $line) {
    if (!(error_reporting() & $no)) return false;
    $GLOBALS['PHPSAID'][] = $msg . ' (' . basename($file) . ':' . $line . ')';
    return true;
});
register_shutdown_function(function () use ($OUTFILE) {
    $e = error_get_last();
    if ($e && in_array($e['type'], array(E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR), true)) $GLOBALS['ROWS'][] = array('the suite ran to its end', false, $e['message'] . ' line ' . $e['line']);
    file_put_contents($OUTFILE, json_encode($GLOBALS['ROWS'], JSON_INVALID_UTF8_SUBSTITUTE));
});
function ok($name, $cond, $info = null) { $GLOBALS['ROWS'][] = array($name, (bool)$cond, $cond ? null : (is_string($info) ? $info : json_encode($info, JSON_INVALID_UTF8_SUBSTITUTE | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE))); }
function same($name, $got, $want) { ok($name, $got === $want, array('got' => $got, 'want' => $want)); }
function has($name, $text, $part) { ok($name, strpos((string)$text, $part) !== false, 'not there: ' . $part . ' -- in: ' . substr((string)$text, 0, 900)); }
function hasnt($name, $text, $part) { ok($name, strpos((string)$text, $part) === false, 'there: ' . $part . ' -- in: ' . substr((string)$text, max(0, (int)strpos((string)$text, $part) - 120), 400)); }

// ---- the app's own code ------------------------------------------------------------------------------------------------
$RUNNER = $APP . '/schedule_runner.php';
require $APP . '/penumbra_email_shell.php';
function take($file, array $names) { foreach (pnb_lift($file, $names) as $code) eval($code); }
take($APP . '/shared_logic.php', array('penumbraSqlTopLevelMask', 'penumbra_ndjson_usable'));
take($APP . '/db_connection.php', array('penumbra_dbdump_destinations_conflict', 'penumbra_dbdump_drop_build_table_if_ours'));
take($RUNNER, array('_audit_scrub_for_json', 'log_penumbra_scheduler_audit', '_sfe_get', '_sfe_h', '_sfe_kv_row', '_sfe_resolve_recipients',
    'send_scheduler_success_email', '_sr_task_answers_shown', 'penumbra_sched_toggle_cols', 'penumbra_is_toggle_column', 'db_dump_clean_value', 'db_dump_clean_nested',
    'db_dump_cut_nested', 'db_dump_type_from_meta', 'db_dump_existing_column_fits', 'db_dump_ctas_eligible', 'db_dump_build_ctas_select',
    'db_dump_stream_eligible', 'db_dump_resolve_column_types', 'infer_db_dump_column_types', '_sr_dbdump_display_keys', '_sr_dbdump_columns_to_drop',
    '_sr_dbdump_columns_to_readd', 'penumbra_snapshot_rows_shown', 'penumbra_extract_snap_type_clauses'));
try { take($RUNNER, array('db_dump_sql_limits', 'db_dump_rows_report')); } catch (RuntimeException $e) { ok('the app has the two functions', false, $e->getMessage()); }

$src = file_get_contents($RUNNER);
$head = "} else if (\$task['TASK_TYPE'] === 'DB_DUMP') {";
$tail = "        } catch (\\Throwable \$e) {";
ok('the DB_DUMP branch is there once', substr_count($src, $head) === 1, substr_count($src, $head));
$from = strpos($src, $head);
$BRANCH = substr($src, $from, strpos($src, $tail, $from) - $from);

// ---- stand-ins ----------------------------------------------------------------------------------------------------------
$LOG = $AUDIT = $MAIL = array();
$dbrw_user = 'zzwriter';
$dbrw_pass = 'x';
$currentUserKey = 'zzrunner';
$global_config = array();
function log_scheduler($m) { $GLOBALS['LOG'][] = $m; }
function mail($to, $subject, $body, $headers = '') { $GLOBALS['MAIL'][] = array('to' => $to, 'subject' => $subject, 'body' => $body, 'headers' => $headers); return true; }
function decrypt_scheduler_password($p) { return $p; }
function penumbraUnityEmail($u) { $u = strtolower(trim((string)$u)); return strpos($u, '@') !== false ? $u : $u . '@example.invalid'; }
function db_dump_ddl_says_character($col) { return false; }
function db_dump_ddl_type_families() { return array(); }
function extract_tables_from_query($sql) { return 'SRC'; }
function send_scheduler_failure_email($rid, $action, $message, $context) { return array('state' => 'sent'); }
function execClobInsert($conn, $table, $cols, $clobs, $exprs) {
    if ($table === 'PENUMBRA_AUDIT') $GLOBALS['AUDIT'][] = array('action' => $cols['ACTION'], 'source' => json_decode($cols['SOURCE_DATA'], true));
}
function apply_search_filter_via_raw($res, $filter, $x) {   // the real one is penumbra_search.php's; a word in the row is enough here
    $keep = array();
    foreach ($res['rawData'] as $r) if (stripos(implode(' ', $r), $filter) !== false) $keep[] = $r;
    $res['rawData'] = $res['data'] = $keep;
    return $res;
}

/** The report a task runs: $REPORT holds its rows, its resolved SQL, and whether the result is too big for one answer. */
function execute_scheduled_report($report_id, $api_index_url, $task_subject, $password = null, $prompt_answers = array(), $recipients_str = '',
        $recipient_vars = null, $row_limit_override = null, $me_map = array(), $stream_row_callback = null, $toobig_recoverable = false) {
    $R = $GLOBALS['REPORT'];
    $rows = $R['rows'];
    if (is_array($row_limit_override) && $row_limit_override['mode'] === 'enforce') $rows = array_slice($rows, 0, $row_limit_override['limit']);
    if ($stream_row_callback) {
        foreach ($rows as $r) $stream_row_callback($r);
        $n = count($rows);
        return array('numeric_id' => 4242, 'stream' => array('error' => null, 'complete' => empty($R['cut']), 'head' => array('x' => 1), 'buf' => '', 'declared' => $n, 'rows' => $n));
    }
    if ($toobig_recoverable && !empty($R['toobig'])) return array('numeric_id' => 4242, 'error' => 'too big', 'error_code' => 'too_much_data');
    $out = array('numeric_id' => 4242, 'data' => $rows, 'rawData' => $rows, 'resolvedQuery' => $R['sql'], 'viewMode' => 'standard', 'resolvedPrompts' => array(),
        'columns_meta' => array(array('name' => 'ID', 'native_type' => 'NUMBER', 'precision' => 10, 'scale' => 0, 'len' => 22), array('name' => 'NAME', 'native_type' => 'VARCHAR2', 'len' => 40)));
    if (!empty($R['grouped'])) {
        $g = array();
        foreach ($rows as $r) $g[$r['ID'] % 3 ? 'a' : 'b'][] = $r;
        $out['data'] = $g;
        $out['viewMode'] = 'grouped';
    }
    return $out;
}

/** A statement that is read to its end and closed at once: SQLite drops no table while any SELECT is open, Oracle does. */
class ZzStatement {
    private $st;
    private $rows = array();
    public function __construct($st) { $this->st = $st; }
    public function bindValue($name, $v) { return $this->st->bindValue($name, $v); }
    public function bindParam($name, &$v, $type = PDO::PARAM_STR, $len = 0) { return $this->st->bindParam($name, $v, $type, $len); }
    public function execute() {
        $ok = $this->st->execute();
        $this->rows = $this->st->columnCount() ? $this->st->fetchAll(PDO::FETCH_ASSOC) : array();
        $this->st->closeCursor();
        return $ok;
    }
    public function fetch($mode) { $r = array_shift($this->rows); return $r === null ? false : ($mode === PDO::FETCH_NUM ? array_values($r) : $r); }
    public function errorInfo() { return $this->st->errorInfo(); }
}

/** The writer's connection. A copy's own statements only; anything else fails as it would on a server that does not know it. */
class ZzOracle {
    public $db;
    public $sent = array();      // every statement, in order
    public $refuse = null;       // a pattern: a statement that matches it fails
    public $most = 0;            // a table made now takes no ID above this one (0: any)
    public function __construct() {
        $this->db = new PDO('sqlite::memory:');
        $this->db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->db->exec("ATTACH ':memory:' AS ZZWRITER");
        $this->db->exec('CREATE TABLE ALL_TAB_COLUMNS (OWNER, TABLE_NAME, COLUMN_NAME, DATA_TYPE, DATA_LENGTH, COLUMN_ID)');
        $this->db->exec('CREATE TABLE ALL_TAB_COMMENTS (OWNER, TABLE_NAME, COMMENTS)');
        $this->db->exec('CREATE TABLE SRC (ID INTEGER, NAME TEXT)');
    }
    private function note($sql) {
        $this->sent[] = preg_replace('/\s+/', ' ', substr($sql, 0, 200));
        if ($this->refuse && preg_match($this->refuse, $sql)) throw new PDOException('ORA-00942: table or view does not exist');
    }
    public function prepare($sql) { $this->note($sql); return new ZzStatement($this->db->prepare($sql)); }
    public function exec($sql) {
        $this->note($sql);
        $t = '"(\w+)"\."(\w+)"';
        if (preg_match("/^CREATE TABLE $t AS (.*)$/s", $sql, $m)) {
            $this->db->exec('CREATE TABLE "' . $m[1] . '"."' . $m[2] . '" AS ' . preg_replace('/\bFETCH FIRST (\d+) ROWS ONLY\b/i', 'LIMIT $1', $m[3]));
            $cols = array();
            foreach ($this->db->query('PRAGMA "' . $m[1] . '".table_info("' . $m[2] . '")') as $c) $cols[] = array($c['name'], $c['name'] === 'ID' ? 'NUMBER' : 'VARCHAR2(60)');
            $this->made($m[1], $m[2], $cols);
        } else if (preg_match("/^CREATE TABLE $t \\((.*)\\)\\s*$/s", $sql, $m)) {
            $this->db->exec($this->most ? preg_replace('/\)\s*$/', ', CHECK (CAST("ID" AS INTEGER) <= ' . (int)$this->most . '))', $sql) : $sql);
            preg_match_all('/"(\w+)" ([A-Z0-9_]+(?:\([\d,]+\))?)/', $m[3], $c, PREG_SET_ORDER);
            $this->made($m[1], $m[2], array_map(function ($x) { return array($x[1], $x[2]); }, $c));
        } else if (preg_match("/^DROP TABLE $t$/", $sql, $m)) {
            $this->db->exec($sql);
            foreach (array('ALL_TAB_COLUMNS', 'ALL_TAB_COMMENTS') as $v) $this->db->exec("DELETE FROM $v WHERE OWNER = '$m[1]' AND TABLE_NAME = '$m[2]'");
        } else if (preg_match("/^ALTER TABLE $t RENAME TO \"(\\w+)\"$/", $sql, $m)) {
            $this->db->exec($sql);
            foreach (array('ALL_TAB_COLUMNS', 'ALL_TAB_COMMENTS') as $v) $this->db->exec("UPDATE $v SET TABLE_NAME = '$m[3]' WHERE OWNER = '$m[1]' AND TABLE_NAME = '$m[2]'");
        } else if (preg_match("/^TRUNCATE TABLE $t$/", $sql, $m)) {
            $this->db->exec('DELETE FROM "' . $m[1] . '"."' . $m[2] . '"');
        } else if (preg_match("/^COMMENT ON TABLE $t IS '([^']*)'$/", $sql, $m)) {
            $this->db->exec("UPDATE ALL_TAB_COMMENTS SET COMMENTS = '$m[3]' WHERE OWNER = '$m[1]' AND TABLE_NAME = '$m[2]'");
        } else if (!preg_match("/^GRANT SELECT ON $t TO \\w+$/", $sql)) {
            throw new PDOException('ZzOracle does not know: ' . substr($sql, 0, 120));
        }
        return 0;
    }
    private function made($owner, $table, array $cols) {
        $this->db->exec("INSERT INTO ALL_TAB_COMMENTS VALUES ('$owner', '$table', NULL)");
        foreach ($cols as $i => $c) {
            preg_match('/^(\w+)(?:\((\d+))?/', $c[1], $m);
            $this->db->prepare('INSERT INTO ALL_TAB_COLUMNS VALUES (?, ?, ?, ?, ?, ?)')->execute(array($owner, $table, $c[0], $m[1], isset($m[2]) ? (int)$m[2] : 22, $i + 1));
        }
    }
    public function rows($table) {
        try { return (int)$this->db->query('SELECT COUNT(*) FROM "ZZWRITER"."' . $table . '"')->fetchColumn(); } catch (PDOException $e) { return null; }
    }
}
$WRITER = new ZzOracle();
function connectOracleWriter() { return $GLOBALS['WRITER']; }
$READER = new PDO('sqlite::memory:');
$READER->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$READER->exec("ATTACH ':memory:' AS NC_REPORTING");
$READER->exec('CREATE TABLE NC_REPORTING.PENUMBRA_SCHEDULED_TASKS (ID, REPORT_ID, OWNER_ID, OPTIONS, TASK_TYPE, IS_ACTIVE)');

// ---- one task through the branch ------------------------------------------------------------------------------------------
eval('function zz_branch($task, $taskId, $options, $taskContext, $conn, $task_me_map) {
    global $global_config;
    foreach (array(1) as $once) {
        try {
            if (false) {
            ' . $BRANCH . '
        } catch (\Throwable $e) { log_scheduler("CRASH: " . $e->getMessage() . " line " . $e->getLine()); }
    }
}');

function some_rows($n, $from = 1) {
    $out = array();
    for ($i = $from; $i < $from + $n; $i++) $out[] = array('ID' => (string)$i, 'NAME' => ($i % 2 ? 'odd' : 'even') . ' one ' . $i);
    return $out;
}

/** Runs one task. $report: rows (a number or the rows), sql, toobig, cut, grouped. Its log, audit row, notice and the rows the table has after it. */
function copy_run($table, array $report, array $options = array(), array $context = array()) {
    static $n = 900;
    $taskId = ++$n;
    $GLOBALS['REPORT'] = $report + array('sql' => 'SELECT ID, NAME FROM SRC ORDER BY ID');
    if (is_int($GLOBALS['REPORT']['rows'])) $GLOBALS['REPORT']['rows'] = some_rows($GLOBALS['REPORT']['rows']);
    $w = $GLOBALS['WRITER'];
    $w->db->exec('DELETE FROM SRC');
    $ins = $w->db->prepare('INSERT INTO SRC VALUES (?, ?)');
    foreach ($GLOBALS['REPORT']['rows'] as $r) $ins->execute(array($r['ID'], $r['NAME']));
    $w->sent = $GLOBALS['LOG'] = $GLOBALS['AUDIT'] = $GLOBALS['MAIL'] = array();
    $options += array('destination_table' => $table, 'reader_role' => 'ZZ_READ', 'dbdump_row_mode' => 'all');
    $task = array('ID' => $taskId, 'REPORT_ID' => 'zzrep', 'TASK_TYPE' => 'DB_DUMP', 'SUBJECT' => 'Copy of zz', 'OWNER_ID' => 'zzowner', 'RECIPIENTS' => '', 'CRON_EXPRESSION' => '0 8 * * 1-5');
    $context += array('task_id' => $taskId, 'task_type' => 'DB_DUMP', 'short_id' => 'zzrep', 'subject' => 'Copy of zz', 'recipients' => '', 'cron' => '0 8 * * 1-5', 'owner' => 'zzowner',
        'notify_success_enabled' => true, 'notify_success_recipients' => 'me');
    zz_branch($task, $taskId, $options, $context, $GLOBALS['READER'], array());
    $r = new stdClass();
    $r->id = $taskId;
    $r->log = implode("\n", $GLOBALS['LOG']);
    if (strpos($r->log, 'CRASH: ') !== false) ok('no run crashes', false, substr($r->log, strpos($r->log, 'CRASH: ')));
    $r->audit = $GLOBALS['AUDIT'] ? $GLOBALS['AUDIT'][count($GLOBALS['AUDIT']) - 1] : array('action' => '(none)', 'source' => array('message' => '', 'db_dump' => array()));
    $r->message = $r->audit['source']['message'];
    $r->dump = isset($r->audit['source']['db_dump']) ? $r->audit['source']['db_dump'] : array();
    $r->mails = array_values(array_filter($GLOBALS['MAIL'], function ($m) { return strpos($m['subject'], 'New dump table') === false; }));
    $r->subject = $r->mails ? $r->mails[0]['subject'] : '';
    $r->html = $r->mails ? notice_html($r->mails[0]['body']) : '';
    $r->text = notice_text($r->html);
    $r->rows = $w->rows($table);
    $r->sent = $w->sent;
    return $r;
}
function notice_html($body) { return preg_match('/quoted-printable\r\n\r\n(.*?)\r\n--/s', $body, $m) ? quoted_printable_decode($m[1]) : ''; }
/** The notice without its technical appendix, which holds the whole context */
function notice_text($html) {
    $html = preg_replace('/<pre.*?<\/pre>/s', '', $html);
    return trim(preg_replace('/\s+/', ' ', html_entity_decode(strip_tags(str_replace('<', ' <', $html)), ENT_QUOTES, 'UTF-8')));
}

// ==== the limits in a report's SQL =========================================================================================
if (function_exists('db_dump_sql_limits')) {
    $L = function ($sql) { return array_map(function ($l) { return $l['text'] . ' = ' . ($l['rows'] === null ? 'a share' : $l['rows']) . ($l['ties'] ? ' or more' : ''); }, db_dump_sql_limits($sql)); };
    $s = 'SELECT A FROM T ';
    foreach (array(
        array('FETCH FIRST n ROWS ONLY', $s . 'ORDER BY A FETCH FIRST 10000 ROWS ONLY', array('FETCH FIRST 10000 ROWS ONLY = 10000')),
        array('small letters over two lines, a semicolon after it', $s . "order by a\nfetch first 10000\n rows only;\n", array('fetch first 10000 rows only = 10000')),
        array('FETCH NEXT after an OFFSET', $s . 'ORDER BY A OFFSET 20 ROWS FETCH NEXT 50 ROWS ONLY', array('FETCH NEXT 50 ROWS ONLY = 50')),
        array('a number in parentheses', $s . 'ORDER BY A OFFSET 0 ROWS FETCH NEXT (50) ROWS ONLY', array('FETCH NEXT (50) ROWS ONLY = 50')),
        array('one row, no number', $s . 'FETCH FIRST ROW ONLY', array('FETCH FIRST ROW ONLY = 1')),
        array('WITH TIES may be more', $s . 'ORDER BY A FETCH FIRST 5 ROWS WITH TIES', array('FETCH FIRST 5 ROWS WITH TIES = 5 or more')),
        array('a share of the rows', $s . 'FETCH FIRST 10 PERCENT ROWS ONLY', array('FETCH FIRST 10 PERCENT ROWS ONLY = a share')),
        array('LIMIT', $s . 'LIMIT 500', array('LIMIT 500 = 500')),
        array('LIMIT with an offset before it', $s . 'LIMIT 20, 500', array('LIMIT 20, 500 = 500')),
        array('LIMIT with an offset after it', $s . 'LIMIT 500 OFFSET 20', array('LIMIT 500 = 500')),
        array('TOP', 'SELECT TOP 250 A FROM T', array('TOP 250 = 250')),
        array('TOP (n) with DISTINCT', 'SELECT DISTINCT TOP (250) A FROM T', array('TOP (250) = 250')),
        array('TOP with no space', 'SELECT TOP(250) A FROM T', array('TOP(250) = 250')),
        array('TOP n WITH TIES', 'SELECT TOP 3 WITH TIES A FROM T ORDER BY A', array('TOP 3 WITH TIES = 3 or more')),
        array('TOP n PERCENT', 'SELECT TOP (5) PERCENT A FROM T', array('TOP (5) PERCENT = a share')),
        array('TOP 100 PERCENT limits nothing', 'SELECT TOP 100 PERCENT A FROM T ORDER BY A', array()),
        array('ROWNUM <=', $s . 'WHERE B = 1 AND ROWNUM <= 10000', array('ROWNUM <= 10000 = 10000')),
        array('ROWNUM < is one less', $s . 'WHERE ROWNUM < 10001', array('ROWNUM < 10001 = 10000')),
        array('ROWNUM around a subquery', 'SELECT * FROM (SELECT A FROM T ORDER BY A) WHERE rownum<=10', array('rownum<=10 = 10')),
        array('ROWNUM <> n and ROWNUM > n are no limits', $s . 'WHERE ROWNUM <> 5 AND ROWNUM > 2', array()),
        array('inside a CTE: that part\'s own', 'WITH X AS (SELECT A FROM T FETCH FIRST 10 ROWS ONLY) SELECT * FROM X', array()),
        array('inside a subquery: that part\'s own', 'SELECT A, (SELECT MAX(B) FROM U WHERE ROWNUM <= 5) FROM T WHERE A IN (SELECT TOP 5 A FROM V)', array()),
        array('in the last select after a CTE', 'WITH X AS (SELECT A FROM T) SELECT TOP 9 * FROM X', array('TOP 9 = 9')),
        array('one branch of a UNION', 'SELECT TOP 5 A FROM T UNION ALL SELECT A FROM U', array('TOP 5 = 5')),
        array('in a string, a comment or a quoted name', "SELECT 'LIMIT 5' A, \"TOP 5\" FROM T -- FETCH FIRST 5 ROWS ONLY\n/* ROWNUM <= 5 */ WHERE B = 'it''s TOP 5'", array()),
        array('names that only look like one', 'SELECT LIMIT, TOP, LIMIT_5, STOP 5 FROM T WHERE LIMIT > 5 AND TOP IN (1, 2)', array()),
        array('no SQL', null, array()),
    ) as $c) same('SQL: ' . $c[0], $L($c[1]), $c[2]);
}

// ==== what there is to say =================================================================================================
if (function_exists('db_dump_rows_report')) {
    $quiet = array('was' => '', 'note' => '', 'log' => '', 'context' => array());
    $is = function ($r) { return array(!empty($r['context']['rows_shrunk']), isset($r['context']['sql_limit']) ? $r['context']['sql_limit'] : ''); };
    $sql = 'SELECT A FROM T';
    $lim = 'SELECT A FROM T FETCH FIRST 100 ROWS ONLY';
    same('say: a new table has nothing to say', db_dump_rows_report(50, null, true, $sql), $quiet);
    $r = db_dump_rows_report(30, 100, false, $sql);
    same('say: 100 to 30, the message', $r['was'] . $r['note'], ' (was 100); WARNING: the table lost more than half of its rows');
    same('say: 100 to 30, the context', $r['context'], array('rows_before' => 100, 'rows_shrunk' => true,
        'rows_warning' => "The table has 30 rows now. Before this run it had 100. If you did not expect that, check what changed: the report's SQL or prompt answers, or this task's row limit or filter."));
    same('say: the log line is the same sentence', $r['log'], '  Warning: ' . $r['context']['rows_warning']);
    foreach (array(array(49, 100, true), array(50, 100, false), array(51, 100, false), array(9, 20, true), array(10, 20, false), array(3, 19, false), array(1, 2, false),
        array(0, 5, true), array(0, 1, true), array(0, 0, false), array(7, 0, false), array(500, 100, false), array(67500, 136183, true), array(133459, 136183, false)) as $c) {
        $r = db_dump_rows_report($c[0], $c[1], true, $sql);
        ok('say: ' . $c[1] . ' to ' . $c[0] . ($c[2] ? ' is said' : ' is not'), $is($r) === array($c[2], '') && ($r['log'] !== '') === $c[2] && isset($r['context']['rows_warning']) === $c[2] && $r['was'] === ' (was ' . $c[1] . ')', $r);
    }
    $r = db_dump_rows_report(0, 5, true, $sql);
    has('say: none left', $r['context']['rows_warning'], 'The table has no rows now. Before this run it had 5.');
    same('say: none left, the message', $r['note'], '; WARNING: the table is empty now');
    has('say: one left', db_dump_rows_report(1, 4000, true, $sql)['context']['rows_warning'], 'The table has 1 row now. Before this run it had 4,000.');

    $r = db_dump_rows_report(100, 100, true, $lim);
    same('limit: reached, the message', $r['note'], "; the SQL's own limit was reached (FETCH FIRST 100 ROWS ONLY)");
    same('limit: reached, not a table that lost rows', $is($r), array(false, 'FETCH FIRST 100 ROWS ONLY'));
    same('limit: reached, the sentence', $r['context']['rows_warning'], "The report's SQL has its own limit (FETCH FIRST 100 ROWS ONLY) and this run reached it. "
        . "If the table should hold every row, take the limit out of the SQL: \"Always include all rows\" only turns off Penumbra's own row limit.");
    foreach (array(
        array('a table that is new', 100, null, true, $lim, null, true),
        array('fewer rows than it allows', 99, 99, true, $lim, null, false),
        array('"Enforce row limit", or a task from before the setting', 100, 100, false, $lim, null, false),
        array('the filter took rows away after it', 40, 40, true, $lim, 100, true),
        array('as many rows as it allows, but of a query that had more', 100, 100, true, $lim, 180, false),
        array('a limit of one row', 1, 1, true, $s . 'ORDER BY A FETCH FIRST 1 ROW ONLY', null, false),
        array('ROWNUM < 2 is one row too', 1, 1, true, $s . 'WHERE ROWNUM < 2', null, false),
        array('WITH TIES, some more than the number', 104, 104, true, $s . 'ORDER BY A FETCH FIRST 100 ROWS WITH TIES', null, true),
        array('WITH TIES, fewer', 90, 90, true, $s . 'ORDER BY A FETCH FIRST 100 ROWS WITH TIES', null, false),
        array('a share of the rows', 10, 10, true, $s . 'FETCH FIRST 10 PERCENT ROWS ONLY', null, true),
        array('a share of no rows', 0, 0, true, $s . 'FETCH FIRST 10 PERCENT ROWS ONLY', null, false),
        array('the second of two', 60, 60, true, 'SELECT TOP 50 A FROM T UNION SELECT TOP 60 A FROM U', null, true),
    ) as $c) {
        $r = db_dump_rows_report($c[1], $c[2], $c[3], $c[4], $c[5]);
        ok('limit: ' . $c[0] . ($c[6] ? ' is said' : ' is not'), isset($r['context']['sql_limit']) === $c[6] && isset($r['context']['rows_warning']) === $c[6], $r);
    }
    $r = db_dump_rows_report(10000, 136183, true, $s . 'FETCH FIRST 10000 ROWS ONLY');
    same('both: what a copy from 136,183 rows to 10,000 says', $r['context']['rows_warning'], "The table has 10,000 rows now. Before this run it had 136,183. The report's SQL has its own limit "
        . "(FETCH FIRST 10000 ROWS ONLY) and this run reached it. If the table should hold every row, take the limit out of the SQL: \"Always include all rows\" only turns off Penumbra's own row limit.");
    same('both: the message', $r['was'] . $r['note'], " (was 136183); WARNING: the table lost more than half of its rows; the SQL's own limit was reached (FETCH FIRST 10000 ROWS ONLY)");
}

// ==== whole runs ===========================================================================================================
$LOSTSUBJ = '[Penumbra] The table lost most of its rows: Copy of zz (task #%d)';
$OKSUBJ = '[Penumbra] Scheduled task succeeded: Copy of zz (task #%d)';
$quietRun = function ($what, $r) use ($OKSUBJ) {
    same($what . ': an ordinary success notice', $r->subject, sprintf($OKSUBJ, $r->id));
    has($what . ': a green band with a check mark', $r->html, '<td style="background:#1f7a44; padding:18px 24px;"><div style="font-size:18px; font-weight:700; color:#ffffff;">&#10003;&nbsp; Scheduled task succeeded</div>');
    hasnt($what . ': no box', $r->text, 'Check this');
    hasnt($what . ': no line in the log', $r->log, 'Warning');
    ok($what . ': nothing in the context', !isset($r->dump['rows_shrunk']) && !isset($r->dump['sql_limit']) && !isset($r->dump['rows_warning']), $r->dump);
};

$r = copy_run('ZZT', array('rows' => 100));
same('first run: the table has the rows', $r->rows, 100);
same('first run: the message', $r->message, 'DB_DUMP first-time create: ZZWRITER.ZZT; rows=100; cols=2; reader=ZZ_READ');
ok('first run: no rows before', !array_key_exists('rows_before', $r->dump) && strpos($r->text, 'Rows before') === false, $r->dump);
$quietRun('first run', $r);

$r = copy_run('ZZT', array('rows' => 30));
same('100 to 30: the table is replaced all the same', array($r->rows, $r->audit['action']), array(30, 'SCHEDULE_RUN_OK'));
same('100 to 30: the message', $r->message, 'DB_DUMP recreate: ZZWRITER.ZZT; rows=30 (was 100); cols=2; reader=ZZ_READ; WARNING: the table lost more than half of its rows');
ok('100 to 30: the context', @$r->dump['rows_before'] === 100 && @$r->dump['rows_shrunk'] === true && @$r->dump['rows_warning'] !== null && !isset($r->dump['sql_limit']), $r->dump);
same('100 to 30: one line in the log', substr_count($r->log, '  Warning: The table has 30 rows now. Before this run it had 100.'), 1);
same('100 to 30: the subject', $r->subject, sprintf($LOSTSUBJ, $r->id));
has('100 to 30: an amber band with a warning sign', $r->html, '<td style="background:#8a6d00; padding:18px 24px;"><div style="font-size:18px; font-weight:700; color:#ffffff;">&#9888;&nbsp; The table lost most of its rows</div>');
has('100 to 30: the first sentence', $r->text, 'A scheduled data-source dump from your Penumbra report completed, but it left far fewer rows in the table than it had before. Check this The table has 30 rows now.');
hasnt('100 to 30: nothing says it succeeded', $r->text, 'completed successfully');
ok('100 to 30: the box is above "What happened"', strpos($r->text, 'Check this') < strpos($r->text, 'What happened') && strpos($r->text, 'What happened') > 0, $r->text);
has('100 to 30: the rows before, under the rows', $r->text, 'Rows 30 inserted Rows before 100 ');
same('100 to 30: one notice, to the owner', array(count($r->mails), $r->mails[0]['to']), array(1, 'zzowner@example.invalid'));

$r = copy_run('ZZT', array('rows' => 30));
same('30 to 30: the message', $r->message, 'DB_DUMP recreate: ZZWRITER.ZZT; rows=30 (was 30); cols=2; reader=ZZ_READ');
$quietRun('30 to 30', $r);
has('30 to 30: the rows before', $r->text, 'Rows 30 inserted Rows before 30 ');

copy_run('ZZT', array('rows' => 80), array('dbdump_reload_mode' => 'truncate'));
$r = copy_run('ZZT', array('rows' => 20), array('dbdump_reload_mode' => 'truncate'));
same('emptied and filled again: counted before it was emptied', $r->message, 'DB_DUMP truncate-reload: ZZWRITER.ZZT; rows=20 (was 80); cols=2; reader=ZZ_READ; WARNING: the table lost more than half of its rows');
same('emptied and filled again: the rows', $r->rows, 20);
same('emptied and filled again: the subject', $r->subject, sprintf($LOSTSUBJ, $r->id));

$long = 'ZZ_A_TABLE_NAME_OF_29_LETTERS';
copy_run($long, array('rows' => 60));
$r = copy_run($long, array('rows' => 6));
has('a long name, dropped first: counted before it was dropped', $r->message, 'rows=6 (was 60);');
same('a long name, dropped first: the subject', $r->subject, sprintf($LOSTSUBJ, $r->id));

// the SQL's own limit
$fifty = array('rows' => 50, 'sql' => 'SELECT ID, NAME FROM SRC ORDER BY ID FETCH FIRST 50 ROWS ONLY');
copy_run('ZZL', array('rows' => 50));
$r = copy_run('ZZL', $fifty);
same('a reached limit: the message', $r->message, "DB_DUMP recreate: ZZWRITER.ZZL; rows=50 (was 50); cols=2; reader=ZZ_READ; the SQL's own limit was reached (FETCH FIRST 50 ROWS ONLY)");
same('a reached limit: the subject stays', $r->subject, sprintf($OKSUBJ, $r->id));
has('a reached limit: the band stays green', $r->html, '<td style="background:#1f7a44; padding:18px 24px;"><div style="font-size:18px; font-weight:700; color:#ffffff;">&#10003;&nbsp; Scheduled task succeeded</div>');
has('a reached limit: the box', $r->text, "The details below summarize what was written. Check this The report's SQL has its own limit (FETCH FIRST 50 ROWS ONLY) and this run reached it.");
same('a reached limit: the context', @$r->dump['sql_limit'], 'FETCH FIRST 50 ROWS ONLY');
$r = copy_run('ZZL', array('rows' => 45) + $fifty);
$quietRun('a limit that cut nothing', $r);
$r = copy_run('ZZL', $fifty, array('dbdump_row_mode' => 'enforce', 'dbdump_row_limit' => 50));
$quietRun('a limit, and the task has its own', $r);
$r = copy_run('ZZL', $fifty, array('dbdump_row_mode' => null));
$quietRun('a limit, and a task from before the setting', $r);
$r = copy_run('ZZL', $fifty, array('search_filter' => 'even'));
same('a reached limit under a filter: the rows the query returned count', array($r->rows, @$r->dump['sql_limit']), array(25, 'FETCH FIRST 50 ROWS ONLY'));
$r = copy_run('ZZL', array('grouped' => true) + $fifty);
same('a reached limit in a grouped report', array($r->rows, @$r->dump['sql_limit']), array(50, 'FETCH FIRST 50 ROWS ONLY'));

$r = copy_run('ZZL', array('rows' => 50), array('dbdump_row_mode' => 'enforce', 'dbdump_row_limit' => 5));
same("the task's own limit took the rows: said, with no word of the SQL", array($r->rows, @$r->dump['rows_shrunk'], isset($r->dump['sql_limit'])), array(5, true, false));
has("the task's own limit took the rows: where to look", $r->text, "check what changed: the report's SQL or prompt answers, or this task's row limit or filter.");

// the two ways a result too big for one answer gets into its table
$big = array('rows' => 90, 'toobig' => true);
$cols = array('dbdump_columns_mode' => 'custom', 'dbdump_columns_custom' => array('ID', 'NAME'));
copy_run('ZZS', $big, $cols);
$r = copy_run('ZZS', array('rows' => 12) + $big, $cols);
ok('row by row: that is how it went in', @$r->dump['streamed'] === true && !isset($r->dump['method']) && $r->rows === 12, $r->log);
same('row by row: the message', $r->message, 'DB_DUMP recreate: ZZWRITER.ZZS; rows=12 (was 90); cols=2; reader=ZZ_READ; WARNING: the table lost more than half of its rows');
same('row by row: the subject', $r->subject, sprintf($LOSTSUBJ, $r->id));
$r = copy_run('ZZS', array('toobig' => true) + $fifty, $cols);
same('row by row: a reached limit, by the rows that arrived', array(@$r->dump['sql_limit'], @$r->dump['rows_shrunk']), array('FETCH FIRST 50 ROWS ONLY', null));
$r = copy_run('ZZS', array('rows' => 0) + $big, $cols + array('dbdump_stream' => true, 'dbdump_driver_types' => true));

same('row by row: none arrived, and the table is empty', array($r->rows, @$r->dump['rows_shrunk'], $r->subject), array(0, true, sprintf($LOSTSUBJ, $r->id)));
has('row by row: none arrived, the message', $r->message, 'rows=0 (was 50); cols=2; reader=ZZ_READ; WARNING: the table is empty now');
has('row by row: none arrived, the box', $r->text, 'The table has no rows now. Before this run it had 50.');
copy_run('ZZS', $big, $cols);
$r = copy_run('ZZS', array('rows' => 10, 'cut' => true) + $big, $cols);
same('row by row: cut short, so the table and its notice stay as they were', array($r->rows, $r->audit['action'], count($r->mails)), array(90, 'SCHEDULE_RUN_FAIL', 0));

$strip = $cols + array('dbdump_strip_html' => true);
copy_run('ZZC', $big, $strip);
$r = copy_run('ZZC', array('rows' => 12) + $big, $strip);
ok('inside Oracle: that is how it went in', @$r->dump['method'] === 'ctas' && $r->rows === 12, $r->log);
same('inside Oracle: the message', $r->message, 'DB_DUMP completed server-side (CTAS): 12 row(s) (was 90) into ZZWRITER.ZZC; WARNING: the table lost more than half of its rows.');
same('inside Oracle: the subject', $r->subject, sprintf($LOSTSUBJ, $r->id));
same('inside Oracle: one line in the log', substr_count($r->log, '  Warning: The table has 12 rows now. Before this run it had 90.'), 1);
has('inside Oracle: the rows before, under the rows', $r->text, 'Rows 12 Rows before 90 ');
$r = copy_run('ZZC', array('toobig' => true) + $fifty, $strip);
same('inside Oracle: a reached limit', array(@$r->dump['method'], $r->message), array('ctas', "DB_DUMP completed server-side (CTAS): 50 row(s) (was 12) into ZZWRITER.ZZC; the SQL's own limit was reached (FETCH FIRST 50 ROWS ONLY)."));
$r = copy_run('ZZC', array('rows' => 50) + $big, $strip);
$quietRun('inside Oracle, nothing to say', $r);
same('inside Oracle, nothing to say: the message', $r->message, 'DB_DUMP completed server-side (CTAS): 50 row(s) (was 50) into ZZWRITER.ZZC.');

// what may go wrong around it
$WRITER->refuse = '/^SELECT COUNT\(\*\) FROM "ZZWRITER"\."ZZT"$/';
$r = copy_run('ZZT', array('rows' => 2));
$WRITER->refuse = null;
same('a count that fails: the copy goes on', array($r->rows, $r->audit['action'], $r->message), array(2, 'SCHEDULE_RUN_OK', 'DB_DUMP recreate: ZZWRITER.ZZT; rows=2; cols=2; reader=ZZ_READ'));
has('a count that fails: a note in the log', $r->log, '  Note: could not count the rows of ZZWRITER.ZZT before replacing it: ORA-00942');
$quietRun('a count that fails', $r);

copy_run('ZZF', array('rows' => 40));
$WRITER->most = 15;
$r = copy_run('ZZF', array('rows' => 40));
$WRITER->most = 0;
same('rows that fail to go in: the rows the table has count, not those the query had', $r->message,
    'DB_DUMP recreate: ZZWRITER.ZZF; rows=40 (was 40) (25 FAILED to insert - the table is incomplete); cols=2; reader=ZZ_READ; WARNING: the table lost more than half of its rows');
has('rows that fail to go in: the box', $r->text, 'The table has 15 rows now. Before this run it had 40.');
has('rows that fail to go in: the rows before', $r->text, 'Rows 15 inserted, 25 failed Rows before 40 ');

copy_run('ZZF', array('rows' => 40));
$r = copy_run('ZZF', array('rows' => 4), array(), array('notify_success_enabled' => false));
same('"Email on success" is off: no notice, and the log and the audit row say it', array(count($r->mails), @$r->dump['rows_shrunk'], substr_count($r->log, '  Warning: The table has 4 rows now.')), array(0, true, 1));
$r = copy_run('ZZN', array('rows' => 0));
same('no rows and no table: nothing is made', array($r->rows, $r->audit['action']), array(null, 'SCHEDULE_RUN_FAIL'));
$r = copy_run('ZZF', array('rows' => 0));
same('no rows in one answer: the table is kept, and the run failed', array($r->rows, $r->audit['action']), array(4, 'SCHEDULE_RUN_FAIL'));

// the notice on its own: a Test Run of a draft, and the other kinds of task
$ctx = array('task_id' => 1, 'task_type' => 'DB_DUMP', 'owner' => 'zzowner', 'subject' => 'Copy of zz', 'transient_test' => true,
    'db_dump' => array('destination' => 'A.B', 'rows_before' => 100, 'rows_shrunk' => true, 'rows_warning' => 'W <b>&</b>'));
$notice = function ($ctx) {
    $GLOBALS['MAIL'] = array();
    send_scheduler_success_email(4242, 'the message', $ctx);
    return array($GLOBALS['MAIL'][0]['subject'], notice_html($GLOBALS['MAIL'][0]['body']));
};
list($subj, $html) = $notice($ctx);
same('a Test Run of a draft: the subject', $subj, '[Penumbra] One-time test run: the table lost most of its rows: Copy of zz (task #1)');
has('a Test Run of a draft: still says that nothing was scheduled', notice_text($html), 'The draft was not added to the scheduled events');
has('the box is text, not markup', $html, 'W &lt;b&gt;&amp;&lt;/b&gt;</div>');
foreach (array('EMAIL', 'SNAPSHOT', 'DROP_FILE') as $i => $type) {
    list($subj, $html) = $notice(array('task_id' => 2 + $i, 'task_type' => $type, 'owner' => 'zzowner', 'subject' => 'S'));
    ok($type . ': its notice has none of this', $subj === '[Penumbra] Scheduled task succeeded: S (task #' . (2 + $i) . ')' && strpos($html, '#1f7a44; padding:18px') > 0 && strpos($html, 'Check this') === false && strpos($html, 'Rows before') === false, $subj);
}

ok('no PHP notice or warning', !$PHPSAID, array_slice(array_unique($PHPSAID), 0, 8));
ok('the suite ran to its end', true);
