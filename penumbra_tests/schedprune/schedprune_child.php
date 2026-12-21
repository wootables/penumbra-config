<?php
/**
 * schedprune_child.php - runs ONE request against the patched manage_schedule.php
 * core and writes what it did to a JSON file. Spawned once per scenario by
 * test_schedprune.php: the core declares top-level functions, so a second
 * include in the same process would fatal "Cannot redeclare" - one process per
 * request is also what IIS gives the real endpoint.
 *
 *   php.exe -n schedprune_child.php <core.php> <scenario.json> <out.json>
 *
 * Everything the core needs from db_connection.php is stubbed below. The
 * database is a fake that RECORDS every statement; a statement it does not
 * recognise is recorded as unknown (and answers "no rows") so a new query on
 * the save/restore path shows up in the parent's asserts instead of passing
 * quietly.
 */
define('PNB_CORE', $argv[1]);
define('PNB_OUT', $argv[3]);
$GLOBALS['__pnb_scn'] = json_decode(file_get_contents($argv[2]), true);
$GLOBALS['__pnb_rec'] = array('stmts' => array(), 'audits' => array(), 'unknown' => array(), 'warnings' => array());

class PnbHarnessExit extends Error {}

set_error_handler(function ($no, $str, $file, $line) {
    $GLOBALS['__pnb_rec']['warnings'][] = "[$no] $str @" . basename($file) . ":$line";
    return true;
});

// ---------------------------------------------------------------- fake DB
function pnb_task($id) {
    foreach ($GLOBALS['__pnb_scn']['tasks'] as $t) {
        if ((int)$t['ID'] === (int)$id) return $t;
    }
    return null;
}
function pnb_fake_answer($sql, $b) {
    $S = $GLOBALS['__pnb_scn'];
    $rec = function ($kind) use ($sql, $b) {
        $GLOBALS['__pnb_rec']['stmts'][] = array('kind' => $kind, 'sql' => $sql, 'binds' => $b);
    };
    if (strpos($sql, 'UPDATE NC_REPORTING.PENUMBRA_SCHEDULED_TASKS SET') === 0) { $rec('UPDATE_TASK'); return array(); }
    if (strpos($sql, 'INSERT INTO NC_REPORTING.PENUMBRA_SCHEDULED_TASKS') === 0) { $rec('INSERT_TASK'); return array(); }
    if (strpos($sql, 'UPDATE NC_REPORTING.PENUMBRA_REPORTS SET UPDATED_AT') === 0) { $rec('TOUCH'); return array(); }
    if (strpos($sql, 'INSERT INTO NC_REPORTING.PENUMBRA_AUDIT') === 0) { $rec('SCHED_EVENT'); return array(); }
    if (strpos($sql, 'SELECT ID FROM NC_REPORTING.PENUMBRA_REPORTS WHERE TRIM(SHORT_ID) = :sid') === 0) {
        $sid = trim((string)$b[':sid']);
        return isset($S['reports'][$sid]) ? array(array('ID' => $S['reports'][$sid])) : array();
    }
    if (strpos($sql, 'SELECT OPTIONS FROM NC_REPORTING.PENUMBRA_SCHEDULED_TASKS WHERE ID = :id') === 0) {
        $t = pnb_task($b[':id']);
        return $t ? array(array('OPTIONS' => $t['OPTIONS'])) : array();
    }
    // (2026-11-29, subfix 3) the save / run_now / toggle / restore write is a locked read-modify-write
    // (penumbra_sched_locked_write): the row is read FOR UPDATE inside a transaction, immediately before the UPDATE.
    // The fake answers that read with the scenario's row as it stands and records it, so the parent can see it ran.
    // (2026-11-29, subfix3) the lock read also carries CRON_EXPRESSION and RECIPIENTS (toggle_status decides from the
    // locked row; the save re-checks the empty-recipient rule under the lock): either column list is the lock read,
    // answered with the scenario's row as it stands, the columns the statement names and no others.
    if (preg_match('/^SELECT TASK_TYPE, IS_ACTIVE,( CRON_EXPRESSION, RECIPIENTS,)? OPTIONS FROM NC_REPORTING\.PENUMBRA_SCHEDULED_TASKS WHERE ID = :id FOR UPDATE/', $sql, $lockM)) {
        $rec('LOCK_TASK');
        $t = pnb_task($b[':id']);
        if (!$t) return array();
        $lockRow = array('TASK_TYPE' => $t['TASK_TYPE'], 'IS_ACTIVE' => $t['IS_ACTIVE']);
        if (!empty($lockM[1])) { $lockRow['CRON_EXPRESSION'] = $t['CRON_EXPRESSION']; $lockRow['RECIPIENTS'] = $t['RECIPIENTS']; }
        $lockRow['OPTIONS'] = $t['OPTIONS'];
        return array($lockRow);
    }
    if (strpos($sql, 'SELECT ID, REPORT_ID, TASK_TYPE, RECIPIENTS, SUBJECT, CRON_EXPRESSION, OPTIONS, OWNER_ID, IS_ACTIVE') === 0) {
        $t = pnb_task($b[':id']);
        return $t ? array($t) : array();
    }
    if (strpos($sql, "WHERE TASK_TYPE = 'DB_DUMP' AND IS_ACTIVE = 1") !== false) { $rec('COLLISION_CHECK'); return array(); }
    // (2026-11-15) manage_schedule.php's file-name collision check for drop tasks: no other drop tasks here
    if (strpos($sql, "SELECT ID, OPTIONS FROM NC_REPORTING.PENUMBRA_SCHEDULED_TASKS WHERE REPORT_ID = :rid AND TASK_TYPE = 'DROP_FILE'") === 0) { $rec('DROP_NAME_CHECK'); return array(); }
    if (strpos($sql, 'SELECT ID, TO_CHAR(CREATED_AT') === 0 && strpos($sql, '_test_run_transient') !== false) { $rec('DUP_TEST_CHECK'); return array(); }
    if (strpos($sql, 'SELECT MAX(ID) AS NEW_ID') === 0) { return array(array('NEW_ID' => 777)); }
    if (strpos($sql, 'SELECT ID, ACTION, REPORT_ID FROM NC_REPORTING.PENUMBRA_AUDIT WHERE ID = :aid') === 0) {
        $aid = (int)$b[':aid'];
        if (!isset($S['audits'][$aid])) return array();
        $a = $S['audits'][$aid];
        return array(array('ID' => $aid, 'ACTION' => $a['ACTION'], 'REPORT_ID' => $a['REPORT_ID']));
    }
    // (2026-11-15) Reads the endpoint gained since this fake was written. Each answers as a quiet system would.
    //   - the report's UPDATED_AT read around the touch (2026-10): no row, the touch goes ahead
    if (strpos($sql, 'SELECT TRIM(SHORT_ID) AS SID, TO_CHAR(UPDATED_AT') === 0) { return array(); }
    //   - newtaskid (2026-11-14): the id of the task just inserted, read back by report + owner + type
    if (strpos($sql, 'SELECT MAX(ID) FROM NC_REPORTING.PENUMBRA_SCHEDULED_TASKS WHERE REPORT_ID = :rid AND OWNER_ID = :own') === 0) { return array(array('NEW_ID' => 777)); }
    //   - taskchain (2026-11-14): an earlier re-creation of the same deleted task; none here
    if (strpos($sql, "SELECT JSON_VALUE(r.\"AFTER\", '$.ID') FROM NC_REPORTING.PENUMBRA_AUDIT r") === 0) { return array(); }
    $GLOBALS['__pnb_rec']['unknown'][] = $sql;
    return array();
}
class FakeStmt {
    public $sql; public $binds = array(); private $rows = array(); private $i = 0;
    public function __construct($sql) { $this->sql = preg_replace('/\s+/', ' ', trim($sql)); }
    public function bindValue($k, $v, $t = null) { $this->binds[$k] = $v; return true; }
    public function execute($params = null) {
        if (is_array($params)) { foreach ($params as $k => $v) { $this->binds[$k] = $v; } }
        $this->rows = pnb_fake_answer($this->sql, $this->binds);
        $this->i = 0;
        return true;
    }
    public function fetch($mode = null) { return ($this->i < count($this->rows)) ? $this->rows[$this->i++] : false; }
    public function fetchColumn($c = 0) { $r = $this->fetch(); if (!$r) return false; $v = array_values($r); return $v[$c]; }
    public function fetchAll($mode = null) { $o = array_slice($this->rows, $this->i); $this->i = count($this->rows); return $o; }
    public function rowCount() { return 1; }
    public function closeCursor() { return true; }   // (2026-11-29, subfix 3) the locked write closes its cursor before the commit
}
class FakeConn {
    // (2026-11-29, subfix 3) the transaction the locked write runs in; every call is recorded (kind TX) so an
    // UPDATE_TASK outside a begin ... commit pair can be told from one inside it
    private $tx = false;
    private function tx($what) { $GLOBALS['__pnb_rec']['stmts'][] = array('kind' => 'TX', 'sql' => $what, 'binds' => array()); }
    public function prepare($sql) { return new FakeStmt($sql); }
    public function query($sql) { $s = new FakeStmt($sql); $s->execute(); return $s; }
    public function beginTransaction() { $this->tx = true; $this->tx('begin'); return true; }
    public function commit() { $this->tx = false; $this->tx('commit'); return true; }
    public function rollBack() { $this->tx = false; $this->tx('rollback'); return true; }
    public function inTransaction() { return $this->tx; }
}

// ------------------------------------------- stubs for db_connection.php & co.
function getConnectionForTable($t) { return new FakeConn(); }
function connectOracleWriter() { return null; }   // skips the foreign-table probe (its own try/catch path)
function logPenumbraAudit($rid, $action, $before = null, $after = null, $x5 = null, $x6 = null) {
    $GLOBALS['__pnb_rec']['audits'][] = array('report_id' => $rid, 'action' => $action, 'before' => $before, 'after' => $after);
}
function readClobViaOci8($tbl, $col, $whereCol, $whereVal) {
    $S = $GLOBALS['__pnb_scn'];
    if (!isset($S['audits'][(int)$whereVal])) return null;
    $a = $S['audits'][(int)$whereVal];
    return (trim($col, '"') === 'AFTER') ? $a['AFTER'] : $a['BEFORE'];
}
function penumbraParseSchedulerRecipients($s) {
    $o = array();
    foreach (preg_split('/[;,]/', (string)$s) as $p) { $p = trim($p); if ($p !== '') $o[] = array('raw' => $p, 'valid' => true); }
    return $o;
}
function penumbraDropDestinationError($proto, $opts, $roots, $hosts) { return null; }
// penumbra_template.php is NOT stubbed: it is pure declarations, so the child
// loads the real file (4th argument) and the df_custom_* scenarios run the
// shipped File Drop custom-template rule. Its require line in the core is
// stripped like the other three, because 'penumbra_template.php' would resolve
// against this temp directory, not the webroot.
if (isset($argv[4]) && is_file($argv[4])) { require_once $argv[4]; }
// penumbra_subscribe_condition.php (2026-09-23) likewise: pure, so the REAL save-time
// validation of subscriptions_condition runs (5th argument; it pulls in the app's
// penumbra_search.php + penumbra_directory.php beside it). A pre-feature app has no
// such file, and its core never calls the validator - the stub only keeps it defined.
if (isset($argv[5]) && is_file($argv[5])) { require_once $argv[5]; }
if (!function_exists('penumbraSubCondValidate')) {
    function penumbraSubCondValidate($condition) { return ''; }
}
if (!function_exists('penumbra_tpl_drop_options_error')) {
    function penumbra_tpl_drop_options_error($options) { return null; }
}
// (2026-11-15) db_connection.php helpers the save has called since 2026-10-16 (the SSH key is stored encrypted);
// the scenarios carry no key, so the pass-through answer is the real one for them.
if (!function_exists('penumbraSchedulerEncryptPlainSftpKey')) {
    function penumbraSchedulerEncryptPlainSftpKey($options, $secret) { return array($options, false); }
}
function penumbraDenyUnauthenticated() {}
// (2026-12-19, getwrite) manage_schedule.php refuses a scheduler write that is not a POST before its guard runs, with
// db_connection.php's penumbraRefuseNonPost() - stripped here with the require. Its twin: every scenario is a POST
// (below), so it lets the request through; anything else it refuses, as the real one does (405 there).
function penumbraRefuseNonPost($message) {
    if (isset($_SERVER['REQUEST_METHOD']) && strtoupper((string)$_SERVER['REQUEST_METHOD']) === 'POST') return;
    echo json_encode(array('status' => 'error', 'message' => $message));
    throw new PnbHarnessExit();
}
function penumbraReportGrantAllowsScheduler($g, $s) { return true; }
function penumbra_cron_human($c) { return ''; }
function penumbra_dbdump_destinations_conflict($a, $b) { return $a === $b; }

// ------------------------------------------------------ request + globals
$config = array('scheduler_secret_key' => 'harness-key', 'file_drop_allowed_roots' => array(), 'file_drop_allowed_hosts' => array());
$dbrw_user = 'PENUMBRA_RW';
$currentUserKey = 'powner';
$isAdmin = true;
$userGrants = array();
$_GET = array();
$_POST = $GLOBALS['__pnb_scn']['post'];
$_SERVER['REQUEST_METHOD'] = 'POST';

ob_start();
$GLOBALS['__pnb_err'] = null;
try {
    include PNB_CORE;
} catch (PnbHarnessExit $__pnb_x) {
    // the endpoint's own exit;
} catch (Throwable $__pnb_x) {
    $GLOBALS['__pnb_err'] = get_class($__pnb_x) . ': ' . $__pnb_x->getMessage() . ' @line ' . $__pnb_x->getLine();
}
$GLOBALS['__pnb_resp'] = ob_get_clean();
file_put_contents(PNB_OUT, json_encode(array(
    'response' => $GLOBALS['__pnb_resp'],
    'rec'      => $GLOBALS['__pnb_rec'],
    'error'    => $GLOBALS['__pnb_err'],
)));
