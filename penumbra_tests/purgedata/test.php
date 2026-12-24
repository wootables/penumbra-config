<?php
// penumbra_tests\purgedata\test.php <dir holding purge_report_data.php>
//
// purge_report_data.php's DELETE helper and its per-report loop (the Manage-mode "Erase
// data" buttons), lifted out of the file by markers and run against a STUB connection -
// no database. Proves (2026-10-01): a table that was never installed (ORA-00942) still
// counts as 0 rows and no error; a DELETE the database refuses (ORA-01031, the
// insufficient-privileges answer every History purge got before the 2026-10-01 grant)
// is named per statement in per_report[].error and errors[], and written into that
// report's DATA_PURGE audit row as "refused" with the true rows_deleted; the second
// statement of 'toggles' is named on its own while the first one's rows count; the batch
// goes on past a refusal; a report that is not found is still reported as before.
// (2026-12-23, fsweep) 'notes': one transaction a report, with penumbra_files_clear.php's reads and marks in it - committed
// once when every statement ran, taken back when one was refused (0 rows, named, no file said to stay), the files that
// stay counted. What the statements do to real rows is jfiles/test_jfiles.php's section SA.
// Prints "N assertions, F failed" and exits 1 on a failure. The PRE-FIX file is the
// positive control: its helper swallows every error, so the refusal assertions go red.
$APP = isset($argv[1]) ? rtrim($argv[1], '\\/') : '';
if ($APP === '' || !is_file($APP . '/purge_report_data.php')) {
    fwrite(STDERR, "usage: php test.php <dir holding purge_report_data.php>\n");
    exit(2);
}
if (!class_exists('PDO')) { class PDO { const PARAM_INT = 1; const PARAM_STR = 2; } }
$pass = 0; $fail = 0; $lines = array();
function ok($name, $cond, $detail = '') {
    global $pass, $fail, $lines;
    if ($cond) { $pass++; $lines[] = "  PASS  $name"; }
    else { $fail++; $lines[] = "  FAIL  $name" . ($detail !== '' ? "\n        $detail" : ''); }
}

$src = str_replace("\r\n", "\n", file_get_contents($APP . '/purge_report_data.php'));

// (2026-12-23, fsweep) the files that stay when the notes go: asked for beside the page, once there
if (strpos($src, "require_once 'penumbra_files_clear.php';") !== false) { require_once $APP . '/penumbra_files_clear.php'; }

// ---- 1. the helpers, from the first helper's doc comment to the batch's try
$s = strpos($src, '/** True for Oracle');                    // the 2026-10-01 form
if ($s === false) { $s = strpos($src, '/** DELETE helper'); } // the pre-fix form (the control)
$e = strpos($src, "try {\n    \$oracleConn = getConnectionForTable('DUAL');");
if ($s === false || $e === false) { echo "FATAL: helper markers not found\n"; exit(1); }
eval(substr($src, $s, $e - $s));
ok('the helpers lifted (pdd_delete present)', function_exists('pdd_delete'));

// A stub connection: prepare() answers by the SQL's text - a row count to delete, a
// value for the SHORT_ID lookup, or an Exception to throw on execute.
class StubStmt {
    public $plan; public $binds = array();
    function __construct($plan) { $this->plan = $plan; }
    function bindValue($k, $v, $t = null) { $this->binds[$k] = $v; }
    function execute() { if ($this->plan instanceof Exception) { throw $this->plan; } return true; }
    function rowCount() { return is_int($this->plan) ? $this->plan : 0; }
    function fetchColumn() { return $this->plan; }
    function fetchAll($m = null) { return is_array($this->plan) ? $this->plan : array(); }
}
class StubConn {
    public $plans; public $log = array();
    // (2026-12-23, fsweep) the transaction, as the app's connection has it: each step in $tx, a second begin and an end without one refused
    public $tx = array(); public $in = false; public $commitFails = false;
    function beginTransaction() { if ($this->in) { throw new Exception('There is already an active transaction'); } $this->in = true; $this->tx[] = 'begin'; return true; }
    function commit() { if (!$this->in) { throw new Exception('There is no active transaction'); } $this->in = false; if ($this->commitFails) { $this->tx[] = 'commit refused'; throw new Exception('ORA-02091: transaction rolled back'); } $this->tx[] = 'commit'; return true; }
    function rollBack() { if (!$this->in) { throw new Exception('There is no active transaction'); } $this->in = false; $this->tx[] = 'rollback'; return true; }
    function inTransaction() { return $this->in; }
    function __construct($plans) { $this->plans = $plans; }
    function prepare($sql) {
        $this->log[] = $sql;
        foreach ($this->plans as $needle => $plan) { if (strpos($sql, $needle) !== false) { return new StubStmt($plan); } }
        return new StubStmt(0);
    }
}
$ORA00942 = new Exception('SQLSTATE[HY000]: General error: 942 OCIStmtExecute: ORA-00942: table or view does not exist');
$ORA01031 = new Exception('SQLSTATE[HY000]: General error: 1031 OCIStmtExecute: ORA-01031: insufficient privileges');

$refused = array();
$n = pdd_delete(new StubConn(array('PENUMBRA_SNAPS' => 3)), "DELETE FROM PENUMBRA_SNAPS WHERE REPORT_ID = :id", array(':id' => 7), $refused);
ok('helper: a DELETE that ran returns its row count, nothing refused', $n === 3 && $refused === array(), json_encode(array($n, $refused)));
$refused = array();
$n = pdd_delete(new StubConn(array('PENUMBRA_SNAPS' => $ORA00942)), "DELETE FROM PENUMBRA_SNAPS WHERE REPORT_ID = :id", array(':id' => 7), $refused);
ok('helper: a table never installed (ORA-00942) is 0 rows and no error, as before', $n === 0 && $refused === array(), json_encode(array($n, $refused)));
$refused = array();
$n = pdd_delete(new StubConn(array('PENUMBRA_AUDIT' => $ORA01031)), "DELETE FROM PENUMBRA_AUDIT WHERE REPORT_ID = :id", array(':id' => 7), $refused);
ok('helper: a refused DELETE (ORA-01031) is 0 rows AND named - the table and the reason', $n === 0 && $refused === array('DELETE on PENUMBRA_AUDIT refused: ORA-01031: insufficient privileges'), json_encode(array($n, $refused)));
$n = pdd_delete(new StubConn(array('PENUMBRA_AUDIT' => $ORA01031)), "DELETE FROM PENUMBRA_AUDIT WHERE REPORT_ID = :id", array(':id' => 7));
ok('helper: with no list to append to, a refusal still returns 0 quietly (no notice)', $n === 0);
$refused = array();
$n = pdd_delete(new StubConn(array('X' => new Exception('ORA-00054: resource busy and acquire with NOWAIT specified'))), "DELETE FROM X WHERE A = :a", array(':a' => 'q'), $refused);
ok('helper: any other failure (a lock) is named too', $n === 0 && $refused === array('DELETE on X refused: ORA-00054: resource busy and acquire with NOWAIT specified'), json_encode($refused));

// ---- 2. the per-report loop, lifted and run with the stub connection and an audit stub
$AUDIT = array();
if (!function_exists('logPenumbraAudit')) {
    function logPenumbraAudit($rid, $action, $x, $details) { global $AUDIT; $AUDIT[] = array('rid' => $rid, 'action' => $action, 'details' => json_decode($details, true)); }
}
$ls = strpos($src, "    \$perReport = array();");
$le = strpos($src, "    echo json_encode([", $ls);
if ($ls === false || $le === false) { echo "FATAL: loop markers not found\n"; exit(1); }
$LOOP = substr($src, $ls, $le - $ls);
function runBatch($ids, $what, $oracleConn) {
    global $LOOP;
    $currentUserKey = 'adm';   // (fsweep) 'notes' marks the files that stay as deleted by whoever erased the notes
    eval($LOOP);
    return array('per_report' => $perReport, 'errors' => $errors, 'deleted' => $grandTotal);
}

$AUDIT = array();
$r = runBatch(array(7), 'audit', new StubConn(array('SELECT TRIM(SHORT_ID)' => 'zz-x', 'PENUMBRA_AUDIT' => 12)));
ok('audit: a purge that ran reports its rows, no error, and the audit row records them', $r['deleted'] === 12 && $r['errors'] === array() && $r['per_report'] === array(array('id' => 7, 'short_id' => 'zz-x', 'deleted' => 12)) && count($AUDIT) === 1 && $AUDIT[0]['action'] === 'DATA_PURGE' && $AUDIT[0]['details'] === array('short_id' => 'zz-x', 'what' => 'audit', 'rows_deleted' => 12), json_encode(array($r, $AUDIT)));

$AUDIT = array();
$r = runBatch(array(7), 'audit', new StubConn(array('SELECT TRIM(SHORT_ID)' => 'zz-x', 'PENUMBRA_AUDIT' => $ORA01031)));
$why = 'DELETE on PENUMBRA_AUDIT refused: ORA-01031: insufficient privileges';
ok('audit: a REFUSED purge reports 0 rows and names the refusal per report', $r['deleted'] === 0 && isset($r['per_report'][0]['error']) && $r['per_report'][0]['error'] === $why && $r['per_report'][0]['deleted'] === 0, json_encode($r));
ok('audit: ... and in errors[], with the report named', $r['errors'] === array('Report zz-x (7): ' . $why), json_encode($r['errors']));
ok('audit: ... and the DATA_PURGE row says "refused" with the true count - never a clean purge of nothing', count($AUDIT) === 1 && $AUDIT[0]['details']['rows_deleted'] === 0 && isset($AUDIT[0]['details']['refused']) && $AUDIT[0]['details']['refused'] === array($why), json_encode($AUDIT));

$AUDIT = array();
$r = runBatch(array(7), 'toggles', new StubConn(array('SELECT TRIM(SHORT_ID)' => 'zz-x', 'PENUMBRA_JOURNAL_TOGGLE' => 2, 'PENUMBRA_AUDIT' => $ORA01031)));
ok('toggles: the toggle rows that went count, the refused history DELETE is named on its own', $r['deleted'] === 2 && $r['per_report'][0]['deleted'] === 2 && $r['per_report'][0]['error'] === $why && $AUDIT[0]['details']['rows_deleted'] === 2 && $AUDIT[0]['details']['refused'] === array($why), json_encode(array($r, $AUDIT)));

$AUDIT = array();
$r = runBatch(array(7), 'snapshots', new StubConn(array('SELECT TRIM(SHORT_ID)' => 'zz-x', 'PENUMBRA_SNAPS' => $ORA00942)));
ok('snapshots: a table never installed is 0 rows, no error, no "refused" in the audit row', $r['deleted'] === 0 && $r['errors'] === array() && !isset($r['per_report'][0]['error']) && !isset($AUDIT[0]['details']['refused']), json_encode(array($r, $AUDIT)));

$AUDIT = array();
$conn = new StubConn(array('SELECT TRIM(SHORT_ID)' => 'zz-x', 'PENUMBRA_AUDIT' => $ORA01031));
$r = runBatch(array(7, 8), 'audit', $conn);
ok('batch: a refusal on one report does not stop the next (both reported, both audited)', count($r['per_report']) === 2 && count($r['errors']) === 2 && count($AUDIT) === 2, json_encode($r));

$AUDIT = array();
$r = runBatch(array(7), 'audit', new StubConn(array('SELECT TRIM(SHORT_ID)' => false)));
ok('batch: a report that is not found is reported as before, nothing audited', $r['per_report'] === array() && $r['errors'] === array('Report 7 not found.') && $AUDIT === array(), json_encode($r));

// ---- 3. (2026-12-23, fsweep) 'notes': all of a report's or nothing, and the files that stay counted
$NOTES = array('SELECT TRIM(SHORT_ID)' => 'zz-x', 'SELECT j.ID, j.ATTACH_FILE_ID' => array(array('ID' => 5, 'ATTACH_FILE_ID' => 9)), 'DELETE FROM PENUMBRA_JOURNAL WHERE' => 4,
    'DELETE FROM PENUMBRA_FILES' => 2, 'DELETE FROM PENUMBRA_JOURNAL_SEEN' => 1, 'SELECT ID FROM PENUMBRA_FILES' => array(array('ID' => 8), array('ID' => 9)));
$AUDIT = array(); $conn = new StubConn($NOTES);
$r = runBatch(array(7), 'notes', $conn);
ok('notes: one transaction, committed once', $conn->tx === array('begin', 'commit'), json_encode($conn->tx));
ok('notes: the rows that went, and the files that stay, in the answer and in the audit row', $r['deleted'] === 7 && $r['errors'] === array() && $r['per_report'] === array(array('id' => 7, 'short_id' => 'zz-x', 'deleted' => 7, 'files_kept' => 2))
    && count($AUDIT) === 1 && $AUDIT[0]['details'] === array('short_id' => 'zz-x', 'what' => 'notes', 'rows_deleted' => 7, 'files_kept' => 2), json_encode(array($r, $AUDIT)));
$marks = array_values(array_filter($conn->log, function ($s) { return strpos($s, 'UPDATE PENUMBRA_FILES SET NOTE_COPY = :cp') === 0; }));
$at = function ($s) use ($conn) { foreach ($conn->log as $i => $x) { if (strpos($x, $s) === 0) { return $i; } } return -1; };
ok('notes: which files are private threads\' is read before the notes go, and one of the two that stay gets the private mark', count($marks) === 1
    && $at('SELECT j.ID, j.ATTACH_FILE_ID') >= 0 && $at('SELECT j.ID, j.ATTACH_FILE_ID') < $at('DELETE FROM PENUMBRA_JOURNAL WHERE') && $at('DELETE FROM PENUMBRA_FILES') < $at('UPDATE PENUMBRA_FILES f SET DELETED_AT'), json_encode($conn->log));
foreach (array('DELETE FROM PENUMBRA_FILES' => 'DELETE on PENUMBRA_FILES refused: ORA-01031: insufficient privileges', 'UPDATE PENUMBRA_FILES f SET DELETED_AT' => null, 'FOR UPDATE' => null) as $what1 => $named) {
    $AUDIT = array(); $conn = new StubConn(array($what1 => $ORA01031) + $NOTES);
    $r = runBatch(array(7), 'notes', $conn); $e = isset($r['per_report'][0]['error']) ? $r['per_report'][0]['error'] : '';
    ok('notes: "' . $what1 . '" refused: taken back, 0 rows, named, no file said to stay', $conn->tx === array('begin', 'rollback') && $r['deleted'] === 0 && !isset($r['per_report'][0]['files_kept'])
        && ($named !== null ? $e === $named : strpos($e, 'Erasing the notes failed: ') === 0 && strpos($e, 'ORA-01031') !== false) && count($r['errors']) === 1 && $AUDIT[0]['details']['rows_deleted'] === 0 && $AUDIT[0]['details']['refused'] === array($e), json_encode(array($conn->tx, $r)));
}
$AUDIT = array(); $conn = new StubConn($NOTES); $conn->commitFails = true;
$r = runBatch(array(7), 'notes', $conn);
ok('notes: a commit the database did not take is 0 rows, and named', $conn->tx === array('begin', 'commit refused') && $r['deleted'] === 0 && isset($r['per_report'][0]['error']) && strpos($r['per_report'][0]['error'], 'ORA-02091') !== false, json_encode(array($conn->tx, $r)));
$AUDIT = array(); $conn = new StubConn(array('PENUMBRA_FILES' => $ORA00942) + $NOTES + array('j.ATTACH_FILE_ID' => $ORA00942));
$r = runBatch(array(7, 8), 'notes', $conn);
ok('notes: before the file store is set up the notes go as ever, each report in a transaction of its own', $conn->tx === array('begin', 'commit', 'begin', 'commit') && $r['deleted'] === 10 && $r['errors'] === array() && !isset($r['per_report'][0]['files_kept']), json_encode(array($conn->tx, $r)));

echo implode("\n", $lines), "\n";
echo ($pass + $fail), " assertions, ", $fail, " failed\n";
exit($fail ? 1 : 0);
