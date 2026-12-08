<?php
// One run of get_email_recipients.php (copied beside a stub db_connection.php), or of the notes' people list. argv[1]: a JSON file,
//   { "mode": "endpoint"|"notes"|"runner", "post": {...}, "get": {...}, "user": "jdoe", "admin": bool, "conn": true|false, "throw": bool,
//     "uids": [...], "oucs": [...], "cases": [...] }
// Prints { "out": <what the endpoint printed>, "sql": [[sql, binds], ...], "status": the HTTP status }.
error_reporting(E_ALL);
set_error_handler(function ($no, $msg, $file, $line) { fwrite(STDERR, "PHP: $msg at $file:$line\n"); return true; });
$REQ = json_decode(file_get_contents($argv[1]), true);

function pnbRow($uid, $first, $last, $over = array()) {
    return array_merge(array('EMPLID' => '0009' . $uid, 'UNITY_ID' => $uid, 'FIRST_NAME' => $first, 'LAST_NAME' => $last, 'PREFERRED_NAME' => '', 'EMAIL' => $uid . '@ncsu.edu',
        'SUPERVISOR_EMAIL' => 'boss@ncsu.edu', 'OUC' => '140201', 'DEPT_NAME' => 'Physics', 'ACTIVE' => '1', 'JOB_TITLE' => 'Professor', 'EMPL_CLASS' => 'EFX', 'PI_ELIGIBLE' => '1',
        'JOBCODE' => '3456', 'EMPL_STATUS' => 'A', 'OUCS_ALL' => '140201|060401', 'SOURCE' => 'HR', 'KIND' => 'person'), $over);
}
$PEOPLE = array(
    pnbRow('jdoe', 'Jane', 'Doe', array('ACTIVE' => '0', 'DEPT_NAME' => 'Old')), pnbRow('jdoe', 'Jane', 'Doe'),
    pnbRow('kpark', 'Kim', 'Park', array('OUC' => '060401', 'DEPT_NAME' => 'Research', 'JOB_TITLE' => 'Analyst')),
    pnbRow('zed', 'Zed', 'Gone', array('ACTIVE' => '0')),
    pnbRow('cals_preaward', 'CALS', 'Preaward', array('SOURCE' => 'MANUAL', 'KIND' => 'group')),
    pnbRow('', 'Mary', 'Mail', array('EMPLID' => '1', 'EMAIL' => 'mmail@ncsu.edu')),
    pnbRow('nomail', 'Nat', 'Nomail', array('EMAIL' => '')),
    pnbRow('', 'Gail', 'Guest', array('EMPLID' => '2', 'EMAIL' => 'gail@partner.org')),
    pnbRow('qquill', 'Quentin', 'Quill', array('EMAIL' => 'quentin_quill@ncsu.edu')),                     // HR has an alias
    pnbRow('oxeno', 'Olga', 'Xeno', array('EMAIL' => 'olga_xeno@ncsu.edu', 'ACTIVE' => '0')),              // ...and for someone who left
    pnbRow('pat9', 'Pat', 'Private', array('EMAIL' => 'pat@home.net')),
    pnbRow('other9', 'Anna', 'Address', array('EMAIL' => 'pair@ncsu.edu')), pnbRow('pair', 'Uma', 'Unity', array('EMAIL' => 'uma_unity@ncsu.edu')),   // one's address is the other's Unity ID
    pnbRow('other8', 'Ann', 'Eight', array('EMAIL' => 'signin8@ncsu.edu')),
);

// A PENUMBRA_PEOPLE that understands the three statements penumbra_directory.php sends here
class PnbStmt {
    private $c, $sql, $binds = array(), $rows = array(), $i = 0;
    public function __construct($c, $sql) { $this->c = $c; $this->sql = $sql; }
    public function bindValue($k, $v, $t = null) { $this->binds[$k] = $v; return true; }
    public function execute($p = null) {
        global $PEOPLE;
        $this->c->log[] = array(preg_replace('/\s+/', ' ', $this->sql), $this->binds);
        if ($this->c->throw) throw new Exception('ORA-03113 stub');
        $b = $this->binds;
        $rows = array_values(array_filter($PEOPLE, function ($r) use ($b) {
            $u = array(); $m = array(); $like = array(); $words = array();
            foreach ($b as $k => $v) {
                if ($k[1] === 'u') $u[] = $v; elseif ($k[1] === 'm' || $k === ':e1') $m[] = $v; elseif ($k[1] === 'o') $like[] = rtrim($v, '%');
                elseif ($k[1] === 'k') $words[] = trim($v, '%');
            }
            if ($words) {
                foreach ($words as $w) if (strpos(strtoupper($r['FIRST_NAME'] . ' ' . $r['LAST_NAME']), $w) === false && stripos($r['UNITY_ID'], $w) !== 0) return false;
                return true;
            }
            if ($like) {
                if ($r['ACTIVE'] !== '1' || $r['KIND'] !== 'person' || $r['UNITY_ID'] === '') return false;
                foreach ($like as $l) if (strpos($r['OUC'], $l) === 0) return true;
                return false;
            }
            return ($r['UNITY_ID'] !== '' && in_array($r['UNITY_ID'], $u, true)) || ($r['EMAIL'] !== '' && in_array($r['EMAIL'], $m, true));
        }));
        usort($rows, function ($a, $z) { return strcmp($z['ACTIVE'], $a['ACTIVE']); });
        $this->rows = $rows; $this->i = 0;
        return true;
    }
    public function fetch($mode = null) { return isset($this->rows[$this->i]) ? $this->rows[$this->i++] : false; }
}
class PnbConn {
    public $log = array(), $throw = false;
    public function prepare($sql) { return new PnbStmt($this, $sql); }
}
if (!class_exists('PDO')) { class PDO { const PARAM_STR = 2; const FETCH_ASSOC = 2; } }
$CONN = new PnbConn();
$CONN->throw = !empty($REQ['throw']);
function getConnectionForTable($t) { global $CONN, $REQ; return (isset($REQ['conn']) && $REQ['conn'] === false) ? null : $CONN; }
function penumbraDenyUnauthenticated() { http_response_code(401); }
$currentUserKey = isset($REQ['user']) ? $REQ['user'] : 'jsmith';
$isAdmin = !empty($REQ['admin']);
$_GET = isset($REQ['get']) ? $REQ['get'] : array();
$_POST = isset($REQ['post']) ? $REQ['post'] : array();

ob_start();
register_shutdown_function(function () {
    global $CONN, $NOTES;
    $out = ob_get_clean();
    fwrite(STDOUT, json_encode(array('out' => isset($NOTES) ? $NOTES : json_decode($out, true), 'raw' => substr($out, 0, 400), 'sql' => $CONN->log, 'status' => http_response_code()), JSON_INVALID_UTF8_SUBSTITUTE));
});
if ($REQ['mode'] === 'notes') {
    require __DIR__ . '/penumbra_directory.php';
    define('JOURNAL_ACCESS_LIST_CAP', 200);
    require __DIR__ . '/notes_people.php';   // journalAccessListPeople(), lifted out of manage_journal.php
    $NOTES = journalAccessListPeople($CONN, $REQ['uids'], $REQ['oucs']);
} elseif ($REQ['mode'] === 'runner') {
    // the scheduler's check of one recipient, and the Unity ID it works with; both lifted out of schedule_runner.php
    //   case: { "to": an entry of Recipients, "list": the access list, "owner", "admins": [...], "grants": { uid: [report, ...] } }
    require __DIR__ . '/penumbra_directory.php';
    function penumbraNormalizeGrants($cfg, $uid) { global $CASE; $u = strtolower($uid); return isset($CASE['grants'][$u]) ? $CASE['grants'][$u] : array(); }
    function penumbraReportGrantMatches($grants, $report) { return in_array($report, $grants, true); }
    require __DIR__ . '/runner_fns.php';
    $NOTES = array();
    foreach ($REQ['cases'] as $CASE) {
        $CONN->log = array();
        $allowedUsers = isset($CASE['admins']) ? $CASE['admins'] : array();
        $why = null;
        $r = _sr_recipient_auth_failure($CASE['to'], _sr_normalize_auth_list(isset($CASE['list']) ? $CASE['list'] : ''), isset($CASE['owner']) ? $CASE['owner'] : 'BOSS', $CONN, $why, isset($CASE['sub']) ? $CASE['sub'] : '', 'rep1');
        $n = count($CONN->log);
        $GLOBALS['penumbra_sr_sub_uids'] = isset($CASE['sub']) ? array(strtolower(_sr_entry_address($CASE['to'])) => $CASE['sub']) : array();
        $NOTES[] = array('blamed' => $r, 'why' => $why, 'reads' => $n, 'username' => pnbUsernameOf(_sr_entry_address($CASE['to']), $CONN));
    }
} else {
    require __DIR__ . '/get_email_recipients.php';
}
