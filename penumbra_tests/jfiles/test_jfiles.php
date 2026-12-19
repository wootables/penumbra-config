<?php
/**
 * jfiles - the journal's file store (2026-12-19, jfiles): PENUMBRA_FILES, and each note pointing at its file's row
 * (PENUMBRA_JOURNAL.ATTACH_FILE_ID). The build's own code - the add, attachment, delete, wipe_notes and file store
 * actions and the functions they call, lifted from manage_journal.php by brace-matching - runs against an Oracle
 * stand-in: real tables in SQLite (PENUMBRA_FILES and the note's pointer made from the build's own DDL), behind oci_*
 * functions that keep Oracle's transactions - a statement run without OCI_NO_AUTO_COMMIT commits what is open, and so
 * does an audit write (execClobInsert); what is open when a request ends is rolled back - and that refuse what Oracle
 * refuses: a bind that is a reserved word (ORA-01745), one not in the statement (ORA-01036), one left unbound
 * (ORA-01008), AS before a table alias or LIMIT (ORA-00933), a value longer than its column, a checksum that is not 64
 * lowercase hex. IDs are never reused, as an identity's are not.
 *
 *   php -n -c ..\dbrestore\sqlite.ini -d extension=mbstring test_jfiles.php <app folder>
 *
 * Sections: 0 lifted - D the DDL - R ready or not - U upload - T a reply taken back - G download - X delete -
 * W clear the journal - S a Shared note's file moving to a reply - H a Shared note cleared - M files_move -
 * L files_release - Q files_status - P the purges and the restore - E messages.
 * Tail must read "PASS: N   FAIL: 0" then "RESULT: GREEN".
 */
error_reporting(E_ALL & ~E_DEPRECATED);
date_default_timezone_set('America/New_York');
ini_set('memory_limit', '1024M');
$app = isset($argv[1]) ? rtrim($argv[1], '/\\') : '';
if (!is_file($app . '/manage_journal.php')) { echo "manage_journal.php not found in '$app'\nRESULT: RED\n"; return; }
if (!class_exists('Pdo\\Sqlite')) { echo "SQLite is not loaded: start it with -n -c ..\\dbrestore\\sqlite.ini\nRESULT: RED\n"; return; }
if (!function_exists('mb_strlen')) { echo "mbstring is not loaded: add -d extension=mbstring\nRESULT: RED\n"; return; }
$MJ = str_replace("\r\n", "\n", file_get_contents($app . '/manage_journal.php'));

$PASS = 0; $FAIL = 0; $WARN = array(); $ALLWARN = array();
function A($id, $ok, $detail = '') {
    global $PASS, $FAIL;
    if ($ok) $PASS++; else $FAIL++;
    echo ($ok ? 'PASS ' : 'FAIL ') . $id . ($ok || $detail === '' ? '' : '   ' . (is_string($detail) ? $detail : json_encode($detail))) . "\n";
}
set_error_handler(function ($no, $msg, $file, $line) { $GLOBALS['WARN'][] = $msg . ' @' . basename($file) . ':' . $line; return true; });

// ============================================================================================ the Oracle stand-in
define('OCI_DEFAULT', 0); define('OCI_NO_AUTO_COMMIT', 0); define('OCI_COMMIT_ON_SUCCESS', 32);
define('OCI_D_LOB', 50); define('OCI_B_BLOB', 113); define('OCI_B_CLOB', 112); define('OCI_TEMP_BLOB', 1); define('OCI_TEMP_CLOB', 2);
define('SQLT_CHR', 1);
class JfExit extends Exception {}
class JfLob {
    public $data = null; public $o = 0; public $reads = 0;
    function __construct($d = null) { $this->data = $d; }
    function writeTemporary($d, $t = OCI_TEMP_BLOB) { if (!empty($GLOBALS['JF_TEMP_FAIL'])) return false; $this->data = (string)$d; return true; }
    function size() { return $this->data === null ? false : strlen($this->data); }
    function read($n) { $this->reads++; $p = (string)substr((string)$this->data, $this->o, $n); $this->o += strlen($p); return $p; }
    function load() { return $this->data; }
    function free() { return true; }
}
class JfStmt { public $sql; public $binds = array(); public $types = array(); public $rows = 0; public $out = null; public $i = 0; public $err = null; }
class JfDb {
    public $db, $open = false, $commits = 0, $log = array();
    public $fail = null;      // callable(sql): true = this statement is refused (ORA-20000)
    public $after = null;     // callable(sql, JfDb): runs after a statement (another session's change, committed with ours)
    public $spoil = null;     // callable(sql, bind, value): value - what goes in, changed
    public $dictFail = false; // the dictionary view refuses
    public $lobCols = array('ATTACH_DATA', 'FILE_DATA', 'NOTE_COPY', 'KEYWORDS');
    private $ts = 0;
    static $RESERVED = array('ACCESS','ADD','ALL','ALTER','AND','ANY','AS','ASC','AUDIT','BETWEEN','BY','CHAR','CHECK','CLUSTER','COLUMN',
        'COMMENT','COMPRESS','CONNECT','CREATE','CURRENT','DATE','DECIMAL','DEFAULT','DELETE','DESC','DISTINCT','DROP','ELSE','EXCLUSIVE',
        'EXISTS','FILE','FLOAT','FOR','FROM','GRANT','GROUP','HAVING','IDENTIFIED','IMMEDIATE','IN','INCREMENT','INDEX','INITIAL','INSERT',
        'INTEGER','INTERSECT','INTO','IS','LEVEL','LIKE','LOCK','LONG','MAXEXTENTS','MINUS','MLSLABEL','MODE','MODIFY','NOAUDIT','NOCOMPRESS',
        'NOT','NOWAIT','NULL','NUMBER','OF','OFFLINE','ON','ONLINE','OPTION','OR','ORDER','PCTFREE','PRIOR','PRIVILEGES','PUBLIC','RAW',
        'RENAME','RESOURCE','REVOKE','ROW','ROWID','ROWNUM','ROWS','SELECT','SESSION','SET','SHARE','SIZE','SMALLINT','START','SUCCESSFUL',
        'SYNONYM','SYSDATE','TABLE','THEN','TO','TRIGGER','UID','UNION','UNIQUE','UPDATE','USER','VALIDATE','VALUES','VARCHAR','VARCHAR2',
        'VIEW','WHENEVER','WHERE','WITH');
    function __construct() {
        $this->db = new Pdo\Sqlite('sqlite::memory:');
        $this->db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->db->setAttribute(PDO::ATTR_STRINGIFY_FETCHES, true);
        $D = Pdo\Sqlite::DETERMINISTIC; $self = $this;
        $this->db->createFunction('NVL', function ($a, $b) { return $a === null ? $b : $a; }, 2, $D);
        $this->db->createFunction('REGEXP_LIKE', function ($v, $p) { return ($v !== null && preg_match('/' . str_replace('/', '\/', $p) . '/', $v)) ? 1 : 0; }, 2, $D);
        $this->db->createFunction('SYS_CONTEXT', function ($a, $b) { return (strtoupper($a) === 'USERENV' && strtoupper($b) === 'CURRENT_SCHEMA') ? 'NC_REPORTING' : null; }, 2, $D);
        $this->db->createFunction('EMPTY_CLOB', function () { return ''; }, 0, $D);
        $this->db->createFunction('SYSTS', function () use ($self) { return $self->now(); }, 0);
        $this->db->createFunction('TO_TIMESTAMP', function ($v, $f) {
            if ($v === null) return null;
            if ($f !== 'YYYY-MM-DD HH24:MI:SS.FF6' || !preg_match('/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d{6}$/', $v)) throw new Exception('ORA-01861: literal does not match format string');
            return $v; }, 2, $D);
        $this->db->createFunction('TO_CHAR', function ($v, $f = null) {
            if ($v === null) return null;
            if ($f === 'YYYY-MM-DD HH24:MI:SS') return substr($v, 0, 19);
            if ($f === 'YYYY-MM-DD HH24:MI:SS.FF6') return strlen($v) === 19 ? $v . '.000000' : $v;
            return (string)$v; }, -1, $D);
        $this->db->createFunction('DBMS_LOB_GETLENGTH', function ($v) { return $v === null ? null : strlen($v); }, 1, $D);
        $this->db->createFunction('DBMS_LOB_COMPARE', function ($a, $b) { return ($a === null || $b === null) ? null : ($a === $b ? 0 : 1); }, 2, $D);
    }
    function now() { $this->ts++; return sprintf('2026-12-19 10:%02d:%02d.%06d', intdiv($this->ts, 60) % 60, $this->ts % 60, $this->ts); }
    // Oracle's SQL as SQLite takes it - and what Oracle would refuse, refused
    function translate($sql) {
        $noStr = preg_replace("/'(?:[^']|'')*'/", "''", $sql);
        $places = array();
        preg_match_all('/(?<![:\w]):([A-Za-z_][A-Za-z0-9_]*)/', $noStr, $m);
        foreach ($m[1] as $b) {
            if (in_array(strtoupper($b), self::$RESERVED, true)) throw new Exception('ORA-01745: invalid host/bind variable name (:' . $b . ')');
            if (strlen($b) > 30) throw new Exception('ORA-00972: identifier is too long');
            $places[strtolower($b)] = true;
        }
        if (preg_match('/\b(FROM|JOIN|UPDATE)\s+[A-Za-z_][A-Za-z0-9_$#.]*\s+AS\s+[A-Za-z_]/i', $noStr)) throw new Exception('ORA-00933: SQL command not properly ended (AS before a table alias)');
        if (preg_match('/\bLIMIT\s+\d/i', $noStr)) throw new Exception('ORA-00933: SQL command not properly ended (LIMIT)');
        $ret = null;
        if (preg_match('/\s+RETURNING\s+ID\s+INTO\s+:(\w+)\s*$/i', $sql, $rm)) { $ret = strtolower($rm[1]); $sql = substr($sql, 0, -strlen($rm[0])); unset($places[$ret]); }
        $sql = preg_replace('/\bFETCH\s+FIRST\s+(\d+)\s+ROWS\s+ONLY\b/i', 'LIMIT $1', $sql);
        $sql = preg_replace('/\s+FOR\s+UPDATE\s*$/i', '', $sql);
        $sql = preg_replace('/\bSYSTIMESTAMP\b/', 'SYSTS()', $sql);
        $sql = str_ireplace(array('DBMS_LOB.GETLENGTH(', 'DBMS_LOB.COMPARE('), array('DBMS_LOB_GETLENGTH(', 'DBMS_LOB_COMPARE('), $sql);
        $sql = preg_replace('/^(\s*UPDATE\s+\w+)\s+(?!SET\b)(\w+)\s+SET\b/i', '$1 AS $2 SET', $sql);
        $sql = preg_replace('/^(\s*DELETE\s+FROM\s+\w+)\s+(?!WHERE\b)(\w+)\s+WHERE\b/i', '$1 AS $2 WHERE', $sql);
        return array($sql, $places, $ret);
    }
    function begin() { if (!$this->open) { $this->db->beginTransaction(); $this->open = true; } }
    function commit() { if (!empty($GLOBALS['JF_COMMIT_FAIL'])) return false; if ($this->open) { $this->db->commit(); $this->open = false; } $this->commits++; return true; }
    function rollback() { if ($this->open) { $this->db->rollBack(); $this->open = false; } return true; }
    function endRequest() { $this->rollback(); }   // a request's own session: what is open at its end is rolled back
    function execute(JfStmt $s, $mode) {
        $s->err = null; $s->rows = 0; $s->out = null; $s->i = 0;
        try {
            list($sql, $places, $ret) = $this->translate($s->sql);
            foreach ($s->binds as $k => $v) if (!isset($places[$k]) && $k !== $ret) throw new Exception('ORA-01036: illegal variable name/number (:' . $k . ')');
            foreach ($places as $k => $x) if (!array_key_exists($k, $s->binds)) throw new Exception('ORA-01008: not all variables bound (:' . $k . ')');
            if ($this->dictFail && stripos($sql, 'ALL_TAB_COLUMNS') !== false) throw new Exception('ORA-01013: user requested cancel of current operation');
            if ($this->fail && call_user_func($this->fail, $s->sql)) throw new Exception('ORA-20000: refused here (a test)');
            $this->begin();
            $st = $this->db->prepare($sql);
            foreach ($places as $k => $x) {
                $v = $s->binds[$k];
                if ($v instanceof JfLob) {
                    $val = $v->data;
                    if ($this->spoil) $val = call_user_func($this->spoil, $s->sql, $k, $val);
                    $st->bindValue(':' . $k, $val, (isset($s->types[$k]) && $s->types[$k] === OCI_B_BLOB) ? PDO::PARAM_LOB : PDO::PARAM_STR);
                } elseif ($v === null || $v === '') $st->bindValue(':' . $k, null, PDO::PARAM_NULL);   // '' is NULL in Oracle
                elseif (is_int($v)) $st->bindValue(':' . $k, $v, PDO::PARAM_INT);
                else $st->bindValue(':' . $k, (string)$v, PDO::PARAM_STR);
            }
            $st->execute();
            if (preg_match('/^\s*(SELECT|WITH)\b/i', $sql)) $s->out = $st->fetchAll(PDO::FETCH_ASSOC);
            else $s->rows = $st->rowCount();
            if ($ret !== null) $s->binds[$ret] = (string)$this->db->lastInsertId();
            $this->log[] = $s->sql;
            if ($this->after) call_user_func($this->after, $s->sql, $this);
            if ($mode !== OCI_NO_AUTO_COMMIT) $this->commit();   // OCI_COMMIT_ON_SUCCESS: what is open goes with it, a read's too
            return true;
        } catch (Exception $e) {
            $s->err = $e->getMessage();
            return false;
        }
    }
    // the tests' own reach: no transaction rules
    function q($sql, $b = array()) { $st = $this->db->prepare($sql); $st->execute($b); return $st->fetchAll(PDO::FETCH_ASSOC); }
    function x($sql, $b = array()) { $st = $this->db->prepare($sql); $st->execute($b); return $st->rowCount(); }
    function one($sql, $b = array()) { $r = $this->q($sql, $b); return $r ? $r[0] : null; }
}
function oci_parse($c, $sql) { $s = new JfStmt(); $s->sql = $sql; return $s; }
function oci_bind_by_name($s, $name, &$var, $len = -1, $type = 0) { $k = strtolower(ltrim($name, ':')); $s->binds[$k] = &$var; $s->types[$k] = $type; return true; }
function oci_execute($s, $mode = OCI_COMMIT_ON_SUCCESS) { return $GLOBALS['DB']->execute($s, $mode); }
function oci_fetch_assoc($s) {
    if (!is_array($s->out) || $s->i >= count($s->out)) return false;
    $o = array();
    foreach ($s->out[$s->i++] as $k => $v) { $K = strtoupper($k); $o[$K] = ($v !== null && in_array($K, $GLOBALS['DB']->lobCols, true)) ? new JfLob($v) : $v; }
    return $o;
}
function oci_num_rows($s) { return $s->rows; }
function oci_free_statement($s) { return true; }
function oci_error($x = null) { return ($x instanceof JfStmt && $x->err !== null) ? array('code' => 0, 'message' => $x->err) : array('code' => 0, 'message' => ''); }
function oci_commit($c) { return $GLOBALS['DB']->commit(); }
function oci_rollback($c) { return $GLOBALS['DB']->rollback(); }
function oci_new_descriptor($c, $t = OCI_D_LOB) { return new JfLob(); }
function getOci8Connection() { return 'oci'; }
// queryViaOci8On: OCI_NO_AUTO_COMMIT, LOBs read whole, a failure thrown
function queryViaOci8($sql, $binds = array(), $t = 0, $m = 0) {
    $s = oci_parse('oci', $sql); $vv = $binds;
    foreach (array_keys($vv) as $k) oci_bind_by_name($s, $k, $vv[$k]);
    if (!oci_execute($s, OCI_NO_AUTO_COMMIT)) throw new Exception('Oracle query failed: ' . $s->err);
    $out = array();
    while ($r = oci_fetch_assoc($s)) { foreach ($r as $k => $v) if ($v instanceof JfLob) $r[$k] = $v->data; $out[] = $r; }
    return $out;
}
// execClobInsert: through the request's one session, committing what is open on it
function execClobInsert($conn, $table, $cols, $clobCols, $rawCols = array(), $returnIdCol = null, $noCommit = false) {
    $names = array(); $ph = array(); $b = array();
    foreach ($cols as $c => $v) { $names[] = $c; $ph[] = ':x_' . strtolower($c); $b[':x_' . strtolower($c)] = $v; }
    foreach ($rawCols as $c => $raw) { $names[] = $c; $ph[] = $raw; }
    $s = oci_parse('oci', "INSERT INTO " . preg_replace('/^NC_REPORTING\./', '', $table) . " (" . implode(', ', $names) . ") VALUES (" . implode(', ', $ph) . ")");
    foreach (array_keys($b) as $k) oci_bind_by_name($s, $k, $b[$k]);
    if (!oci_execute($s, OCI_NO_AUTO_COMMIT)) throw new Exception('insert failed: ' . $s->err);
    if (!$noCommit) oci_commit('oci');
    return 1;
}
function logPenumbraAudit($rid, $action, $before, $after, $msg = null, $x = null) {
    $GLOBALS['AUDIT'][] = array('rid' => $rid, 'action' => $action, 'before' => $before, 'after' => $after, 'msg' => $msg);
    $GLOBALS['DB']->commit();   // execClobInsert commits what is open on the session
}

// ============================================================================================ the request around the lifted code
function jf_code($c = null) { if ($c !== null) $GLOBALS['CODE'] = $c; return $GLOBALS['CODE']; }
function jf_hdr($h, $replace = true) { $GLOBALS['HDR'][] = $h; }
function jf_is_uploaded($p) { return is_file($p); }
function jf_log($m) { $GLOBALS['LOGS'][] = $m; return true; }
function jf_keep() { return !empty($GLOBALS['JF_KEEP']); }
function jf_noop() { return true; }
function utf8ize($x) { return $x; }
function journalGetReport($conn, $id) { return array('ID' => isset($GLOBALS['JF_RID']) ? $GLOBALS['JF_RID'] : 100, 'SHORT_ID' => 'jj', 'TITLE' => 'Journal test', 'OWNER_ID' => 'owner', 'IS_PUBLIC' => 0); }
function journalCallerCanView($r, $u, $o, $a) { return true; }
function journalCallerCanReadJournal($r, $u, $a) { return true; }
function journalCallerCanEditReport($r, $u, $a) { return $a || $u === 'owner'; }
function journalAttachCard($code, $t = '', $b = '') { $GLOBALS['CARD'] = array($code, $t, $b); return false; }
function journalSniffMime($p) { return 'application/pdf'; }
function journalHasAttachColumn() { return true; }
function journalHasShaColumn() { return true; }
function journalHasParentColumn() { return true; }
function journalHasPrivateColumn() { return true; }
function journalReportStateFlags($r) { return array('on' => true, 'enc' => false, 'shared' => false, 'toggles' => array(), 'labels' => array(), 'keyCols' => array('ID')); }
function journalAuthorCapRefusal($r, $u, $a, $n) { return null; }
function journalPrivateCapRefusal($rid, $uid, $adding = 1) { return null; }
function journalNoteCap($r) { return 1000; }
function journalFilingHold($r) { return null; }
function journalEnsureFiledFor($r, $x = null) { return 'ok'; }
function journalIsMissingTableError($m) { return strpos((string)$m, 'ORA-00942') !== false; }
function journalRowKeyIsFiledForm($k) { return false; }
function journalValidPivotKey($k) { return true; }
function journalValidChartKey($k) { return true; }
function journalWriteKeyRefusal($r, $d) { return null; }
function journalSharedConflict($now, $msg) { $GLOBALS['CONFLICT'] = $msg; throw new JfExit(); }
function journalResolveMentionAccess($c, $r, $uids) { return array(); }
function journalTargetCanOpenJournal($r, $u) { return true; }
function journalSendMentionEmail() { return true; }
function journalSendReplyEmail() { return true; }
function journalMentionMailTake($uid, $want) { return $want; }
function journalRowRefLine($scope, $t) { return ''; }
function journalRowRefText($scope, $k, $snap) { return ''; }
function journalAuthorName() { return 'Kim Doe'; }
function readClobViaOci8($t, $c, $k, $id) { return '{}'; }

// lift: an action's body (exit thrown) or a whole function, by brace-matching
function jf_lift($src, $head, $whole) {
    $p = strpos($src, $head);
    if ($p === false || strpos($src, $head, $p + 1) !== false) return '';
    $toks = token_get_all('<?php ' . substr($src, $p)); $n = count($toks);
    $map = array('http_response_code' => 'jf_code', 'header' => 'jf_hdr', 'is_uploaded_file' => 'jf_is_uploaded', 'error_log' => 'jf_log',
                 'session_write_close' => 'jf_noop');
    $out = ''; $d = 0; $st = false;
    for ($i = 1; $i < $n; $i++) {
        $t = $toks[$i]; $s = is_array($t) ? $t[1] : $t;
        $open = ($s === '{' || (is_array($t) && ($t[0] === T_CURLY_OPEN || $t[0] === T_DOLLAR_OPEN_CURLY_BRACES)));
        if (!$st) { if ($whole) $out .= $s; if ($open) { $st = true; $d = 1; } continue; }
        if ($open) $d++;
        if ($s === '}') { $d--; if ($d === 0) { if ($whole) $out .= '}'; break; } }
        if (is_array($t) && $t[0] === T_EXIT) {
            $j = $i + 1; while ($j < $n && is_array($toks[$j]) && $toks[$j][0] === T_WHITESPACE) $j++;
            if ($j < $n && $toks[$j] === '(') { $pd = 0; for (; $j < $n; $j++) { if ($toks[$j] === '(') $pd++; if ($toks[$j] === ')') { $pd--; if ($pd === 0) break; } } $i = $j; }
            $out .= 'throw new JfExit()'; continue;
        }
        if (is_array($t) && $t[0] === T_STRING) {
            if ($s === 'JOURNAL_FILES_KEEP_NOTE_COPY') { $out .= 'jf_keep()'; continue; }
            if (isset($map[$s])) {
                $j = $i + 1; while ($j < $n && is_array($toks[$j]) && $toks[$j][0] === T_WHITESPACE) $j++;
                $k = $i - 1; while ($k > 0 && is_array($toks[$k]) && $toks[$k][0] === T_WHITESPACE) $k--;
                $pv = is_array($toks[$k]) ? $toks[$k][1] : $toks[$k];
                if ($j < $n && $toks[$j] === '(' && $pv !== '->' && $pv !== '::' && $pv !== 'function') { $out .= $map[$s]; continue; }
            }
        }
        $out .= $s;
    }
    return $out;
}

// the build's constants (the store's switch is the test's: jf_keep)
preg_match_all('/^define\(.*$/m', $MJ, $dm);
foreach ($dm[0] as $line) { if (preg_match("/^define\('(\w+)'/", $line, $nm) && !defined($nm[1])) eval($line); }
// the build's functions
$FNS = array('journalFilesReady', 'journalLobRead', 'journalFileVerify', 'journalFileInsert', 'journalFileNoteCopy', 'journalFileMarkDeleted',
    'journalFilesSweep', 'journalFilesAfterDelete', 'journalFilesPurgeReport', 'journalInsertNoteReturningId', 'journalUpdateNoteText',
    'journalDeleteSharedNote', 'journalInstallStatements', 'journalFileAudit', 'journalShaSel', 'journalAllowedAttachMime',
    'journalAttachCanonicalName', 'journalSafeFilename', 'journalPreviewableMime', 'journalFmtBytes', 'journalNoteVisibleTo', 'journalSharedNoteOf');
$lifted = array();
foreach ($FNS as $fn) {
    $code = jf_lift($MJ, "function $fn(", true);
    if ($fn === 'journalFilesReady') $code = str_replace('if ($has !== null) return $has;', '', $code);   // asked every time: the tests switch it
    $lifted[$fn] = strlen($code);
    if ($code !== '' && !function_exists($fn)) eval($code);
}
require $app . '/journal_export.php';   // journalOciRun, journalNoteIsPrivate, journalVisibleNotes ... (each guarded)
$BODIES = array();
foreach (array('add', 'attachment', 'delete', 'wipe_notes') as $ac) $BODIES[$ac] = jf_lift($MJ, "if (\$action === '$ac') {", false);
$BODIES['files'] = jf_lift($MJ, "if (\$action === 'files_status' || \$action === 'files_move' || \$action === 'files_release') {", false);
$missing = array();
foreach ($FNS as $fn) if (!function_exists($fn)) $missing[] = $fn;
foreach ($BODIES as $k => $b) if ($b === '') $missing[] = 'action ' . $k;
A('0-lifted', !$missing && function_exists('journalOciRun'), 'not lifted: ' . implode(', ', $missing));
if ($missing) { echo "PASS: $PASS   FAIL: $FAIL\nRESULT: RED\n"; return; }

// ============================================================================================ the tables, from the build's DDL
function jf_sqlite_ddl($sql) {
    $sql = str_replace('ID NUMBER GENERATED BY DEFAULT ON NULL AS IDENTITY', 'ID INTEGER PRIMARY KEY AUTOINCREMENT', $sql);
    $sql = preg_replace('/^\s*CONSTRAINT PK_\w+ PRIMARY KEY \(ID\),\n/m', '', $sql);
    $sql = preg_replace('/\bDEFAULT SYSTIMESTAMP\b/', 'DEFAULT (SYSTS())', $sql);
    $sql = preg_replace_callback('/^(\s*)(\w+) VARCHAR2\((\d+)( CHAR)?\)(.*?)(,?)$/m', function ($m) {
        $len = $m[4] !== '' ? "length({$m[2]})" : "length(CAST({$m[2]} AS BLOB))";
        return "{$m[1]}{$m[2]} TEXT{$m[5]} CHECK ({$m[2]} IS NULL OR $len <= {$m[3]}){$m[6]}";
    }, $sql);
    $sql = preg_replace('/ NUMBER\b/', ' NUMERIC', $sql);
    $sql = preg_replace('/ (TIMESTAMP|DATE|CLOB)\b/', ' TEXT', $sql);
    if (preg_match('/^ALTER TABLE (\w+) ADD \((\w+) (\w+)\)$/', $sql, $m)) $sql = "ALTER TABLE {$m[1]} ADD COLUMN {$m[2]} {$m[3]}";
    return $sql;
}
function jf_dict($on = true, $owner = 'NC_REPORTING') {
    global $DB;
    $DB->x('DELETE FROM ALL_TAB_COLUMNS');
    foreach (array('PENUMBRA_JOURNAL', 'PENUMBRA_FILES') as $t) {
        foreach ($DB->q("PRAGMA table_info($t)") as $c) {
            $col = strtoupper($c['name']);
            if (!$on && ($t === 'PENUMBRA_FILES' || $col === 'ATTACH_FILE_ID')) continue;
            $DB->x('INSERT INTO ALL_TAB_COLUMNS (OWNER, TABLE_NAME, COLUMN_NAME) VALUES (?, ?, ?)', array(($t === 'PENUMBRA_FILES' || $col === 'ATTACH_FILE_ID') ? $owner : 'NC_REPORTING', $t, $col));
        }
    }
}
$GLOBALS['ieprd_db_user'] = 'ORIED_RO';
$STMTS_APP = journalInstallStatements(true, false);
function jf_reset($storeOn = true) {
    global $DB, $STMTS_APP;
    $DB = new JfDb();
    $GLOBALS['DB'] = $DB;
    $DB->db->exec("CREATE TABLE ALL_TAB_COLUMNS (OWNER TEXT, TABLE_NAME TEXT, COLUMN_NAME TEXT)");
    $DB->db->exec("CREATE TABLE PENUMBRA_JOURNAL (ID INTEGER PRIMARY KEY AUTOINCREMENT, REPORT_ID NUMERIC NOT NULL, SCOPE TEXT DEFAULT 'report' NOT NULL,
        ROW_KEY TEXT, NOTE_TEXT TEXT NOT NULL, ROW_SNAPSHOT TEXT, MENTIONS TEXT, RESOLVED NUMERIC DEFAULT 0, CREATED_BY TEXT NOT NULL, AUTHOR_NAME TEXT,
        CREATED_AT TEXT DEFAULT (SYSTS()), ATTACH_NAME TEXT, ATTACH_MIME TEXT, ATTACH_SIZE NUMERIC, ATTACH_DATA BLOB, PARENT_ID NUMERIC,
        IS_PRIVATE NUMERIC DEFAULT 0, ATTACH_SHA256 TEXT)");
    $made = array();
    foreach ($STMTS_APP as $k => $s) {
        if (strpos($k, 'files_') !== 0 && strpos($k, 'journal_fileid_') !== 0) continue;
        $DB->db->exec(jf_sqlite_ddl($s)); $made[] = $k;
    }
    jf_dict($storeOn);
    $GLOBALS['JF_KEEP'] = true; $GLOBALS['JF_TEMP_FAIL'] = false; $GLOBALS['JF_COMMIT_FAIL'] = false; $GLOBALS['JF_RID'] = 100;
    return $made;
}
function jf_bytes($n, $seed) { $s = ''; $i = 0; while (strlen($s) < $n) $s .= hash('sha256', $seed . ':' . $i++, true); return substr($s, 0, $n); }
function jf_note(array $c) {
    global $DB;
    $c += array('REPORT_ID' => 100, 'SCOPE' => 'report', 'NOTE_TEXT' => 'a note', 'CREATED_BY' => 'kim', 'AUTHOR_NAME' => 'Kim Doe', 'IS_PRIVATE' => 0);
    if (isset($c['FILE'])) {   // bytes on the note row, as every file before the store
        $b = $c['FILE']; unset($c['FILE']);
        $c += array('ATTACH_NAME' => 'scan.pdf', 'ATTACH_MIME' => 'application/pdf', 'ATTACH_SIZE' => strlen($b), 'ATTACH_SHA256' => hash('sha256', $b));
        $c['ATTACH_DATA'] = $b;
    }
    if (!isset($c['CREATED_AT'])) $c['CREATED_AT'] = $DB->now();
    $st = $DB->db->prepare('INSERT INTO PENUMBRA_JOURNAL (' . implode(', ', array_keys($c)) . ') VALUES (' . implode(', ', array_fill(0, count($c), '?')) . ')');
    $i = 1; foreach ($c as $k => $v) { $st->bindValue($i++, $v, $k === 'ATTACH_DATA' ? PDO::PARAM_LOB : ($v === null ? PDO::PARAM_NULL : PDO::PARAM_STR)); }
    $st->execute();
    return (int)$DB->db->lastInsertId();
}
function jf_file(array $c, $bytes) {
    global $DB;
    $c += array('OWNER_KIND' => 'note', 'REPORT_ID' => 100, 'FILE_NAME' => 'scan.pdf', 'MIME_TYPE' => 'application/pdf', 'FILE_SIZE' => strlen($bytes),
                'SHA256' => hash('sha256', $bytes), 'CREATED_BY' => 'kim', 'SOURCE' => 'upload');
    $c['FILE_DATA'] = $bytes;
    $st = $DB->db->prepare('INSERT INTO PENUMBRA_FILES (' . implode(', ', array_keys($c)) . ') VALUES (' . implode(', ', array_fill(0, count($c), '?')) . ')');
    $i = 1; foreach ($c as $k => $v) { $st->bindValue($i++, $v, $k === 'FILE_DATA' ? PDO::PARAM_LOB : ($v === null ? PDO::PARAM_NULL : PDO::PARAM_STR)); }
    $st->execute();
    return (int)$DB->db->lastInsertId();
}
// a note with its file in the store (as an upload leaves it)
function jf_stored(array $c, $bytes, $keepCopy = true, array $fc = array()) {
    $fid = jf_file($fc + array('REPORT_ID' => isset($c['REPORT_ID']) ? $c['REPORT_ID'] : 100, 'CREATED_BY' => isset($c['CREATED_BY']) ? $c['CREATED_BY'] : 'kim'), $bytes);
    $nid = jf_note($c + array('FILE' => $bytes, 'ATTACH_FILE_ID' => $fid));
    if (!$keepCopy) $GLOBALS['DB']->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_DATA = NULL WHERE ID = ?', array($nid));
    return array($nid, $fid);
}
function jf_row($t, $id) { return $GLOBALS['DB']->one("SELECT * FROM $t WHERE ID = ?", array($id)); }
function jf_n($sql, $b = array()) { $r = $GLOBALS['DB']->one($sql, $b); return $r ? (int)reset($r) : -1; }
function jf_run($action, $user, array $setup = array()) {
    global $BODIES, $DB;
    $GLOBALS['AUDIT'] = array(); $GLOBALS['HDR'] = array(); $GLOBALS['CODE'] = 200; $GLOBALS['LOGS'] = array(); $GLOBALS['CARD'] = null; $GLOBALS['WARN'] = array();
    $_GET = isset($setup['get']) ? $setup['get'] : array();
    $_POST = isset($setup['post']) ? $setup['post'] : array();
    $_FILES = isset($setup['files']) ? $setup['files'] : array();
    $_SERVER['REQUEST_METHOD'] = isset($setup['method']) ? $setup['method'] : 'POST';
    $GLOBALS['currentUserKey'] = $user;
    $key = in_array($action, array('files_status', 'files_move', 'files_release'), true) ? 'files' : $action;
    $fn = eval('return function ($_JSON_BODY, $conn, $currentUserKey, $user_ouc, $isAdmin, $action) { ' . $BODIES[$key] . ' };');
    ob_start(); $thrown = '';
    try { $fn(isset($setup['body']) ? $setup['body'] : null, 'conn', $user, '', !empty($setup['admin']), $action); }
    catch (JfExit $e) { } catch (Throwable $e) { $thrown = $e->getMessage(); }
    $out = ob_get_clean();
    $open = $DB->open;
    $DB->endRequest();
    $DB->fail = null; $DB->after = null; $DB->spoil = null;
    foreach ($GLOBALS['WARN'] as $w) $GLOBALS['ALLWARN'][$w] = true;
    $j = json_decode($out, true);
    return array('j' => is_array($j) ? $j : null, 'out' => $out, 'code' => $GLOBALS['CODE'], 'hdr' => implode("\n", $GLOBALS['HDR']), 'thrown' => $thrown,
                 'audit' => $GLOBALS['AUDIT'], 'logs' => $GLOBALS['LOGS'], 'card' => $GLOBALS['CARD'], 'left_open' => $open, 'warn' => $GLOBALS['WARN']);
}
function jf_aud($r, $action) { foreach ($r['audit'] as $a) if ($a['action'] === $action) return array('row' => $a, 'after' => json_decode((string)$a['after'], true)); return null; }
function jf_brief($r) { return json_encode(array('code' => $r['code'], 'j' => $r['j'], 'thrown' => $r['thrown'], 'out' => $r['j'] === null ? substr($r['out'], 0, 120) : '', 'warn' => array_slice($r['warn'], 0, 3))); }
$TMP = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'jfiles_' . getmypid();
@mkdir($TMP);
function jf_upload($bytes, $name = 'scan.pdf', array $post = array()) {
    $p = $GLOBALS['TMP'] . DIRECTORY_SEPARATOR . 'up' . mt_rand() . '.bin'; file_put_contents($p, $bytes);
    return array('post' => $post + array('report_id' => 'jj', 'note_text' => 'see the file'),
                 'files' => array('attachment' => array('name' => $name, 'type' => 'application/pdf', 'tmp_name' => $p, 'error' => UPLOAD_ERR_OK, 'size' => strlen($bytes))));
}
$BIG = jf_bytes(1300000, 'big');    // two 1 MB pieces
$SMALL = jf_bytes(70000, 'small');
$OTHER = jf_bytes(52000, 'other');

// ============================================================================================ D: the DDL
$Q = journalInstallStatements(true, true);
$fk = array_values(array_filter(array_keys($Q), function ($k) { return strpos($k, 'files_') === 0 || strpos($k, 'journal_fileid_') === 0; }));
A('D-keys', !array_diff(array('files_table', 'files_report_index', 'files_sha_index', 'files_version_index', 'files_source_index',
    'journal_fileid_alter', 'journal_fileid_index', 'files_grant'), $fk), json_encode($fk));
A('D-old-keys', !array_diff(array('journal_table', 'seen_table', 'toggle_table', 'journal_attach_alter', 'journal_parent_alter', 'journal_private_alter', 'journal_sha_alter'), array_keys($Q)));
A('D-grant', isset($Q['files_grant']) && $Q['files_grant'] === 'GRANT SELECT, INSERT, UPDATE, DELETE ON NC_REPORTING.PENUMBRA_FILES TO ORIED_RO', isset($Q['files_grant']) ? $Q['files_grant'] : 'none');
$unq = array(); foreach ($fk as $k) if (strpos($Q[$k], 'NC_REPORTING.') === false) $unq[] = $k;
A('D-qualified', !$unq, implode(', ', $unq));
preg_match_all('/^\s{4}([A-Z][A-Z0-9_]*) /m', $Q['files_table'], $cm);
$cols = array_values(array_diff($cm[1], array('CONSTRAINT')));
A('D-columns', in_array('CATEGORY', $cols, true) && in_array('DOC_TYPE', $cols, true) && in_array('FILE_DATA', $cols, true) && count($cols) === 29, count($cols) . ': ' . implode(' ', $cols));
$noCm = array(); foreach ($cols as $c) if (!isset($Q['files_comment_' . strtolower($c)]) || strpos($Q['files_comment_' . strtolower($c)], 'PENUMBRA_FILES.' . $c . ' IS ') === false) $noCm[] = $c;
A('D-comments', !$noCm && isset($Q['files_comment_table']) && isset($Q['journal_fileid_comment']), 'no comment: ' . implode(', ', $noCm));
$rw = array_intersect($cols, JfDb::$RESERVED);
A('D-not-reserved', !$rw, implode(', ', $rw));
$noChar = array(); foreach (array('FILE_NAME', 'MIME_TYPE', 'CREATED_BY', 'SOURCE_REF', 'CATEGORY', 'DOC_TYPE', 'DELETED_BY', 'HOLD_BY', 'HOLD_REASON') as $c)
    if (!preg_match('/\b' . $c . ' VARCHAR2\(\d+ CHAR\)/', $Q['files_table'])) $noChar[] = $c;
A('D-char', !$noChar, implode(', ', $noChar));
A('D-no-storage', !preg_match('/\b(STORAGE|COMPRESS|DEDUPLICATE|SECUREFILE|TABLESPACE|ENCRYPT)\b/', implode("\n", array_intersect_key($Q, array_flip($fk)))));
A('D-sha-check', strpos($Q['files_table'], "CONSTRAINT CK_PENUMBRA_FILES_SHA CHECK (REGEXP_LIKE(SHA256, '^[0-9a-f]{64}\$'))") !== false);
$long = array(); foreach ($fk as $k) if (preg_match_all('/\b(?:INDEX|TABLE|TRIGGER|SEQUENCE)\s+(?:NC_REPORTING\.)?([A-Z_0-9]+)/', $Q[$k], $om)) foreach ($om[1] as $o) if (strlen($o) > 30) $long[] = $o;
A('D-names-30', !$long, implode(', ', $long));
A('D-app', !isset($STMTS_APP['files_grant']) && !preg_grep('/^files_comment_/', array_keys($STMTS_APP)) && strpos(implode("\n", $STMTS_APP), 'NC_REPORTING.') === false
    && isset($STMTS_APP['files_table']) && isset($STMTS_APP['journal_fileid_alter']));
$L = journalInstallStatements(false, false);
A('D-legacy', isset($L['files_seq']) && isset($L['files_trigger']) && strpos($L['files_table'], 'IDENTITY') === false && strpos($L['files_table'], 'ID NUMBER NOT NULL') !== false
    && strpos($L['files_trigger'], 'PENUMBRA_FILES_SEQ.NEXTVAL') !== false);
$GLOBALS['ieprd_db_user'] = "X; DROP TABLE Y"; $Z = journalInstallStatements(true, true); $GLOBALS['ieprd_db_user'] = 'ORIED_RO';
A('D-grant-guard', !isset($Z['files_grant']));
$made = jf_reset(true);
A('D-standin-takes-it', count($made) === 7 && (int)$DB->one("SELECT COUNT(*) AS N FROM ALL_TAB_COLUMNS WHERE TABLE_NAME = 'PENUMBRA_FILES'")['N'] === 29
    && (int)$DB->one("SELECT COUNT(*) AS N FROM ALL_TAB_COLUMNS WHERE COLUMN_NAME = 'ATTACH_FILE_ID'")['N'] === 1, implode(', ', $made));
$ok = true; try { jf_file(array('SHA256' => strtoupper(hash('sha256', 'x'))), 'x'); $ok = false; } catch (Exception $e) {}
A('D-sha-lowercase-only', $ok);

// ============================================================================================ R: ready or not
jf_reset(false);   A('R-off', journalFilesReady() === false);
jf_reset(true);    A('R-on', journalFilesReady() === true);
$DB->x("DELETE FROM ALL_TAB_COLUMNS WHERE COLUMN_NAME = 'ATTACH_FILE_ID'");
A('R-table-only', journalFilesReady() === false);
jf_reset(true); jf_dict(true, 'SOMEONE_ELSE');
A('R-other-schema', journalFilesReady() === false);
jf_reset(true); $DB->dictFail = true; $th = '';
try { journalFilesReady(); } catch (Exception $e) { $th = $e->getMessage(); }
A('R-check-fails-throws', strpos($th, 'ORA-01013') !== false, $th);

// ============================================================================================ U: upload
jf_reset(false);
$r = jf_run('add', 'kim', jf_upload($SMALL));
$n = $DB->one('SELECT ID, ATTACH_FILE_ID, ATTACH_DATA, ATTACH_SHA256 FROM PENUMBRA_JOURNAL');
A('U-off', $r['j']['status'] === 'success' && $n && $n['ATTACH_DATA'] === $SMALL && $n['ATTACH_FILE_ID'] === null && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 0, jf_brief($r));

jf_reset(true);
$r = jf_run('add', 'kim', jf_upload($BIG, 'Big scan.pdf'));
$n = $DB->one('SELECT * FROM PENUMBRA_JOURNAL');
$f = $n ? jf_row('PENUMBRA_FILES', $n['ATTACH_FILE_ID']) : null;
A('U-on-answer', $r['j']['status'] === 'success' && !$r['thrown'], jf_brief($r));
A('U-file-row', $f && $f['FILE_DATA'] === $BIG && $f['SHA256'] === hash('sha256', $BIG) && (int)$f['FILE_SIZE'] === strlen($BIG) && $f['FILE_NAME'] === $n['ATTACH_NAME']
    && $f['MIME_TYPE'] === 'application/pdf' && $f['CREATED_BY'] === 'kim' && $f['SOURCE'] === 'upload' && $f['OWNER_KIND'] === 'note' && (int)$f['REPORT_ID'] === 100
    && $f['DELETED_AT'] === null && (int)$f['VERSION_NO'] === 1, $f ? json_encode(array_diff_key($f, array('FILE_DATA' => 1))) : 'no file row');
A('U-note-points', $n && (int)$n['ATTACH_FILE_ID'] === (int)$f['ID'] && $n['ATTACH_SHA256'] === hash('sha256', $BIG) && (int)$n['ATTACH_SIZE'] === strlen($BIG));
A('U-note-keeps-copy', $n && $n['ATTACH_DATA'] === $BIG);
A('U-committed', !$r['left_open'] && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 1 && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1);

jf_reset(true);
$DB->fail = function ($sql) { return stripos($sql, 'INSERT INTO PENUMBRA_JOURNAL') !== false; };
$r = jf_run('add', 'kim', jf_upload($SMALL));
A('U-note-fails-nothing-kept', $r['thrown'] !== '' && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 0 && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0, jf_brief($r));

jf_reset(true);
$DB->spoil = function ($sql, $k, $v) { return ($k === 'f_data') ? substr($v, 0, -10) : $v; };
$r = jf_run('add', 'kim', jf_upload($SMALL));
A('U-store-short-refused', $r['thrown'] === 'The file was not stored whole. Nothing was saved: try again.' && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 0
    && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0, jf_brief($r));

jf_reset(true);
$DB->spoil = function ($sql, $k, $v) { if ($k === 'f_data') { $v[100] = chr(ord($v[100]) ^ 1); } return $v; };
$r = jf_run('add', 'kim', jf_upload($SMALL));
A('U-store-damaged-refused', $r['thrown'] === 'The file was not stored whole. Nothing was saved: try again.' && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 0, jf_brief($r));

jf_reset(true);
$DB->spoil = function ($sql, $k, $v) { return ($k === 'b_attach_data') ? substr($v, 0, -10) : $v; };
$r = jf_run('add', 'kim', jf_upload($SMALL));
A('U-note-copy-short-takes-both', $r['thrown'] === 'The file was not stored whole. Nothing was saved: try again.' && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 0
    && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0, jf_brief($r));

jf_reset(true); $GLOBALS['JF_KEEP'] = false;
$r = jf_run('add', 'kim', jf_upload($SMALL));
$n = $DB->one('SELECT * FROM PENUMBRA_JOURNAL'); $f = $n ? jf_row('PENUMBRA_FILES', $n['ATTACH_FILE_ID']) : null;
A('U-no-copy', $r['j']['status'] === 'success' && $n && $n['ATTACH_DATA'] === null && $f && $f['FILE_DATA'] === $SMALL && $n['ATTACH_NAME'] !== null, jf_brief($r));

jf_reset(true); $GLOBALS['JF_TEMP_FAIL'] = true;
$r = jf_run('add', 'kim', jf_upload($SMALL));
A('U-temp-lob-fails', $r['thrown'] === 'OCI8 temporary BLOB write failed' && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 0 && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0, jf_brief($r));

jf_reset(true); $GLOBALS['JF_COMMIT_FAIL'] = true;
$r = jf_run('add', 'kim', jf_upload($SMALL));
$GLOBALS['JF_COMMIT_FAIL'] = false;
A('U-commit-fails', $r['thrown'] !== '' && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 0 && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0, jf_brief($r));

jf_reset(true);
$r = jf_run('add', 'kim', array('body' => array('report_id' => 'jj', 'note_text' => 'no file')));
A('U-text-note-no-store', $r['j']['status'] === 'success' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1 && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 0, jf_brief($r));

// ============================================================================================ T: a reply taken back
jf_reset(true);
$root = jf_note(array('NOTE_TEXT' => 'root', 'CREATED_BY' => 'kim'));
$DB->after = function ($sql, $db) use ($root) {   // the thread's author makes it private while the reply is written
    if (stripos($sql, 'INSERT INTO PENUMBRA_JOURNAL') !== false) $db->db->exec('UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 1 WHERE ID = ' . (int)$root);
};
$r = jf_run('add', 'zed', jf_upload($SMALL, 'reply.pdf', array('parent_id' => (string)$root, 'expect_private' => '0', 'note_text' => '')));
A('T-taken-back', $r['code'] === 409 && isset($r['j']['code']) && $r['j']['code'] === 'privacy_changed' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL WHERE PARENT_ID = ?', array($root)) === 0, jf_brief($r));
A('T-its-file-gone', jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 0, jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') . ' file rows');

// ============================================================================================ G: download
function jf_get($nid, $user = 'kim') { return jf_run('attachment', $user, array('get' => array('note_id' => (string)$nid), 'method' => 'GET')); }
jf_reset(true);
list($nid, $fid) = jf_stored(array(), $BIG);
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_DATA = ? WHERE ID = ?', array(str_repeat('x', strlen($BIG)), $nid));   // only the store's copy is right
$r = jf_get($nid); $a = jf_aud($r, 'JOURNAL_FILE');
A('G-from-store', $r['code'] === 200 && $r['out'] === $BIG && strpos($r['hdr'], 'X-Penumbra-Sha256: ' . hash('sha256', $BIG)) !== false, jf_brief($r));
A('G-store-audit', $a && (int)$a['after']['file_id'] === $fid && !isset($a['after']['from']) && $a['after']['sha256'] === hash('sha256', $BIG), $a ? $a['row']['after'] : 'no audit');

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $BIG);
$bad = $BIG; $bad[700000] = chr(ord($bad[700000]) ^ 4); $DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array($bad, $fid));
$r = jf_get($nid); $a = jf_aud($r, 'JOURNAL_FILE');
A('G-store-damaged-note-copy', $r['code'] === 200 && $r['out'] === $BIG && $a && $a['after']['from'] === 'note_copy' && !isset($a['after']['file_id']), jf_brief($r));
A('G-store-damaged-logged', (bool)preg_grep('/file store row ' . $fid . '\b.*SHA-256|SHA-256.*file store row ' . $fid . '\b|file store row ' . $fid . ' was not right/', $r['logs']), json_encode($r['logs']));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL); $DB->x('DELETE FROM PENUMBRA_FILES WHERE ID = ?', array($fid));
$r = jf_get($nid); $a = jf_aud($r, 'JOURNAL_FILE');
A('G-store-row-gone-note-copy', $r['code'] === 200 && $r['out'] === $SMALL && $a && $a['after']['from'] === 'note_copy', jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL); $DB->x('UPDATE PENUMBRA_FILES SET DELETED_AT = ? WHERE ID = ?', array('2026-12-19 09:00:00.000000', $fid));
$r = jf_get($nid);
A('G-store-row-marked-note-copy', $r['code'] === 200 && $r['out'] === $SMALL, jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL); $DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array(substr($SMALL, 0, 5000), $fid));
$r = jf_get($nid);
A('G-store-short-note-copy', $r['code'] === 200 && $r['out'] === $SMALL, jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL);
$DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array(str_repeat('y', strlen($SMALL)), $fid));
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_DATA = ? WHERE ID = ?', array(str_repeat('z', strlen($SMALL)), $nid));
$r = jf_get($nid); $a = jf_aud($r, 'JOURNAL_FILE_DENIED');
A('G-both-damaged', $r['code'] === 500 && isset($r['j']['damaged']) && strpos($r['out'], 'yyyy') === false && strpos($r['out'], 'zzzz') === false, jf_brief($r));
A('G-both-damaged-audit', $a && $a['after']['refused'] === 'checksum' && (int)$a['after']['file_id'] === $fid, $a ? $a['row']['after'] : 'no audit');

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL, false);
$DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array(str_repeat('y', strlen($SMALL)), $fid));
$r = jf_get($nid);
A('G-damaged-no-copy', $r['code'] === 500 && isset($r['j']['damaged']), jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL, false); $DB->x('DELETE FROM PENUMBRA_FILES WHERE ID = ?', array($fid));
$r = jf_get($nid); $a = jf_aud($r, 'JOURNAL_FILE_DENIED');
A('G-missing-no-copy', $r['code'] === 500 && isset($r['j']['missing']) && $r['card'][1] === 'This file is missing', jf_brief($r));
A('G-missing-audit', $a && $a['after']['refused'] === 'missing' && (int)$a['after']['file_id'] === $fid, $a ? $a['row']['after'] : 'no audit');

jf_reset(true);
$nid = jf_note(array('FILE' => $SMALL));   // stored before the store, not moved yet
$r = jf_get($nid); $a = jf_aud($r, 'JOURNAL_FILE');
A('G-not-moved-yet', $r['code'] === 200 && $r['out'] === $SMALL && $a && !isset($a['after']['from']) && !isset($a['after']['file_id']), jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL);
jf_dict(false); $DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array('nope', $fid));
$r = jf_get($nid);
A('G-off-reads-note', $r['code'] === 200 && $r['out'] === $SMALL, jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array('ATTACH_SHA256' => null), $SMALL);   // a note from before attsha: the store's own checksum decides
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_SHA256 = NULL WHERE ID = ?', array($nid));
$bad = $SMALL; $bad[10] = chr(ord($bad[10]) ^ 1); $DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array($bad, $fid));
$r = jf_get($nid);
A('G-store-own-checksum', $r['code'] === 200 && $r['out'] === $SMALL, jf_brief($r));

jf_reset(true);
$r = jf_get(4242);
A('G-no-note-404', $r['code'] === 404, jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $BIG, false);
$r = jf_get($nid);
A('G-no-copy-from-store', $r['code'] === 200 && $r['out'] === $BIG && strpos($r['hdr'], 'Content-Length: ' . strlen($BIG)) !== false, jf_brief($r));

// ============================================================================================ X: delete
function jf_del($nid, $user = 'kim', array $more = array(), $admin = false) { return jf_run('delete', $user, array('body' => array('note_id' => $nid) + $more, 'admin' => $admin)); }
jf_reset(true);
list($nid, $fid) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'K1', 'NOTE_TEXT' => 'row note'), $SMALL);
$r = jf_del($nid); $f = jf_row('PENUMBRA_FILES', $fid); $cp = $f ? json_decode((string)$f['NOTE_COPY'], true) : null;
A('X-public-note-gone', $r['j']['status'] === 'success' && jf_row('PENUMBRA_JOURNAL', $nid) === null, jf_brief($r));
A('X-public-file-kept', $f && $f['DELETED_AT'] !== null && $f['DELETED_BY'] === 'kim' && $f['FILE_DATA'] === $SMALL, $f ? json_encode(array_diff_key($f, array('FILE_DATA' => 1))) : 'gone');
A('X-public-note-copy', is_array($cp) && (int)$cp['ID'] === $nid && $cp['NOTE_TEXT'] === 'row note' && $cp['ROW_KEY'] === 'K1' && $cp['SCOPE'] === 'row'
    && $cp['ATTACH_SHA256'] === hash('sha256', $SMALL) && $cp['deleted_as'] === 'note' && $cp['thread_root'] === null, $f ? (string)$f['NOTE_COPY'] : '');
A('X-committed', !$r['left_open'] && (bool)jf_aud($r, 'JOURNAL_DELETE'));

jf_reset(true);
list($root, $f1) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'K2', 'NOTE_TEXT' => 'root'), $SMALL);
list($rep, $f2) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'K2', 'NOTE_TEXT' => '', 'PARENT_ID' => $root, 'CREATED_BY' => 'zed'), $OTHER);
$rep2 = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => 'K2', 'NOTE_TEXT' => 'ok', 'PARENT_ID' => $root, 'CREATED_BY' => 'zed'));
$r = jf_del($root, 'adm', array('reply_ids' => array($rep, $rep2)), true);
$a = jf_row('PENUMBRA_FILES', $f1); $b = jf_row('PENUMBRA_FILES', $f2);
$ca = $a ? json_decode((string)$a['NOTE_COPY'], true) : null; $cb = $b ? json_decode((string)$b['NOTE_COPY'], true) : null;
A('X-thread-gone', $r['j']['status'] === 'success' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0, jf_brief($r));
A('X-thread-files-kept', $a && $b && $a['DELETED_AT'] !== null && $b['DELETED_AT'] !== null && $a['DELETED_BY'] === 'adm');
A('X-thread-copies', $ca && $cb && $ca['deleted_as'] === 'thread' && $cb['deleted_as'] === 'reply' && (int)$cb['thread_root'] === $root && (int)$cb['PARENT_ID'] === $root
    && $cb['SCOPE'] === 'row' && $cb['ROW_KEY'] === 'K2' && $cb['CREATED_BY'] === 'zed', json_encode(array($ca, $cb)));

jf_reset(true);
list($nid, $fid) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'private'), $SMALL);
$r = jf_del($nid);
A('X-private-purged', $r['j']['status'] === 'success' && jf_row('PENUMBRA_FILES', $fid) === null && jf_row('PENUMBRA_JOURNAL', $nid) === null, jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array('IS_PRIVATE' => 1), $SMALL, true, array('HOLD_AT' => '2026-12-18 08:00:00.000000', 'HOLD_BY' => 'adm', 'HOLD_REASON' => 'case'));
$r = jf_del($nid); $f = jf_row('PENUMBRA_FILES', $fid);
A('X-private-held-stays', $f && $f['DELETED_AT'] !== null && $f['NOTE_COPY'] === null && $f['FILE_DATA'] === $SMALL, $f ? json_encode(array_diff_key($f, array('FILE_DATA' => 1))) : 'gone');

jf_reset(true);
$root = jf_note(array('NOTE_TEXT' => 'public root'));
list($rep, $fid) = jf_stored(array('NOTE_TEXT' => 'private reply', 'PARENT_ID' => $root, 'IS_PRIVATE' => 1), $SMALL);
$r = jf_del($root, 'kim', array('reply_ids' => array($rep)));
A('X-private-reply-purged', $r['j']['status'] === 'success' && jf_row('PENUMBRA_FILES', $fid) === null, jf_brief($r));

jf_reset(true);
list($n1, $fid) = jf_stored(array('NOTE_TEXT' => 'one'), $SMALL);
$n2 = jf_note(array('NOTE_TEXT' => 'two', 'FILE' => $SMALL, 'ATTACH_FILE_ID' => $fid));
$r = jf_del($n1); $f = jf_row('PENUMBRA_FILES', $fid);
A('X-still-pointed-stays', $f && $f['DELETED_AT'] === null, jf_brief($r));

jf_reset(true);
$orph = jf_file(array('REPORT_ID' => 100), $OTHER); $orph2 = jf_file(array('REPORT_ID' => 200), $OTHER);
$nid = jf_note(array('NOTE_TEXT' => 'plain'));
$r = jf_del($nid);
A('X-sweep-own-report', jf_row('PENUMBRA_FILES', $orph)['DELETED_AT'] !== null && jf_row('PENUMBRA_FILES', $orph2)['DELETED_AT'] === null, jf_brief($r));

jf_reset(true);
list($keep, $fa) = jf_stored(array('NOTE_TEXT' => 'v2 holder'), $SMALL);
$fb = jf_file(array('VERSION_OF' => $fa, 'VERSION_NO' => 2), $OTHER);
$gone = jf_note(array('NOTE_TEXT' => 'other'));
$r = jf_del($gone);
A('X-sweep-version-chain', jf_row('PENUMBRA_FILES', $fb)['DELETED_AT'] === null && jf_row('PENUMBRA_FILES', $fa)['DELETED_AT'] === null, jf_brief($r));
$r = jf_del($keep);
A('X-sweep-chain-last', jf_row('PENUMBRA_FILES', $fb)['DELETED_AT'] !== null && jf_row('PENUMBRA_FILES', $fa)['DELETED_AT'] !== null, jf_brief($r));

jf_reset(true);
$fa = jf_file(array(), $SMALL);                                   // a first version no note points at ...
list($v2, $fb) = jf_stored(array('NOTE_TEXT' => 'holds v2'), $OTHER, true, array('VERSION_OF' => $fa, 'VERSION_NO' => 2));   // ... its second, pointed at
$gone = jf_note(array('NOTE_TEXT' => 'other'));
$r = jf_del($gone);
A('X-sweep-chain-later', jf_row('PENUMBRA_FILES', $fa)['DELETED_AT'] === null && jf_row('PENUMBRA_FILES', $fb)['DELETED_AT'] === null, jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL);
$DB->fail = function ($sql) { return stripos($sql, 'UPDATE PENUMBRA_FILES') !== false; };
$r = jf_del($nid); $f = jf_row('PENUMBRA_FILES', $fid);
A('X-files-fail-nothing-deleted', $r['thrown'] === 'Failed to delete note. Please try again.' && jf_row('PENUMBRA_JOURNAL', $nid) !== null && $f['DELETED_AT'] === null
    && !jf_aud($r, 'JOURNAL_DELETE'), jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL); $orph = jf_file(array(), $OTHER);
jf_dict(false);
$r = jf_del($nid);
A('X-off-leaves-store', $r['j']['status'] === 'success' && jf_row('PENUMBRA_JOURNAL', $nid) === null && jf_row('PENUMBRA_FILES', $fid)['DELETED_AT'] === null
    && jf_row('PENUMBRA_FILES', $orph)['DELETED_AT'] === null, jf_brief($r));

// ============================================================================================ W: clear the journal
jf_reset(true);
list($n1, $f1) = jf_stored(array(), $SMALL);
list($n2, $f2) = jf_stored(array(), $OTHER, true, array('HOLD_AT' => '2026-12-18 08:00:00.000000', 'HOLD_BY' => 'adm'));
$f3 = jf_file(array('DELETED_AT' => '2026-12-17 08:00:00.000000', 'DELETED_BY' => 'kim'), $OTHER);
list($n4, $f4) = jf_stored(array('REPORT_ID' => 200), $SMALL);
$r = jf_run('wipe_notes', 'adm', array('body' => array('report_id' => 'jj'), 'admin' => true)); $a = jf_aud($r, 'JOURNAL_WIPE');
A('W-notes-gone', $r['j']['status'] === 'success' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL WHERE REPORT_ID = 100') === 0 && jf_row('PENUMBRA_JOURNAL', $n4) !== null, jf_brief($r));
A('W-files-gone', jf_row('PENUMBRA_FILES', $f1) === null && jf_row('PENUMBRA_FILES', $f3) === null);
A('W-held-stays-marked', ($h = jf_row('PENUMBRA_FILES', $f2)) && $h['DELETED_AT'] !== null && $h['FILE_DATA'] === $OTHER);
A('W-other-report-untouched', ($o = jf_row('PENUMBRA_FILES', $f4)) && $o['DELETED_AT'] === null);
$wb = $a ? json_decode((string)$a['row']['before'], true) : null;   // the wipe keeps its counts in BEFORE
A('W-audit-files', $wb && isset($wb['files_deleted']) && (int)$wb['files_deleted'] === 2 && (int)$wb['note_count'] === 2, $a ? (string)$a['row']['before'] : json_encode(array_column($r['audit'], 'action')));

jf_reset(true);
list($n1, $f1) = jf_stored(array(), $SMALL);
$DB->fail = function ($sql) { return stripos($sql, 'DELETE FROM PENUMBRA_FILES') !== false; };
$r = jf_run('wipe_notes', 'adm', array('body' => array('report_id' => 'jj'), 'admin' => true));
A('W-files-fail-nothing-cleared', $r['thrown'] === 'Failed to clear the journal. Please try again.' && jf_row('PENUMBRA_JOURNAL', $n1) !== null && jf_row('PENUMBRA_FILES', $f1) !== null, jf_brief($r));

jf_reset(true);
list($n1, $f1) = jf_stored(array(), $SMALL); jf_dict(false);
$r = jf_run('wipe_notes', 'adm', array('body' => array('report_id' => 'jj'), 'admin' => true));
A('W-off-leaves-store', $r['j']['status'] === 'success' && jf_row('PENUMBRA_JOURNAL', $n1) === null && jf_row('PENUMBRA_FILES', $f1) !== null, jf_brief($r));

// ============================================================================================ S: a Shared note's file moving to a reply
jf_reset(true);
list($nid, $fid) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'K9', 'NOTE_TEXT' => 'kim wrote'), $SMALL);
$n = journalUpdateNoteText($nid, 100, 'zed rewrote', '', 'kim wrote', array('zed', 'Zed Roe'), array('kim', 'Kim Doe'));
$DB->endRequest();
$rep = $DB->one('SELECT * FROM PENUMBRA_JOURNAL WHERE PARENT_ID = ?', array($nid)); $orig = jf_row('PENUMBRA_JOURNAL', $nid);
A('S-moved', $n === 1 && $rep && (int)$rep['ATTACH_FILE_ID'] === $fid && $rep['ATTACH_DATA'] === $SMALL && $rep['ATTACH_SHA256'] === hash('sha256', $SMALL) && $rep['CREATED_BY'] === 'kim',
    json_encode(array($n, $rep ? array_diff_key($rep, array('ATTACH_DATA' => 1)) : null)));
A('S-original-cleared', $orig && $orig['ATTACH_FILE_ID'] === null && $orig['ATTACH_NAME'] === null && $orig['ATTACH_DATA'] === null && $orig['NOTE_TEXT'] === 'zed rewrote');
A('S-file-live', jf_row('PENUMBRA_FILES', $fid)['DELETED_AT'] === null);
$r = jf_get($rep['ID']); $a = jf_aud($r, 'JOURNAL_FILE');
A('S-reply-downloads-from-store', $r['code'] === 200 && $r['out'] === $SMALL && $a && (int)$a['after']['file_id'] === $fid, jf_brief($r));
$r = jf_del((int)$rep['ID']);
A('S-reply-deleted-file-kept', jf_row('PENUMBRA_FILES', $fid)['DELETED_AT'] !== null, jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array('NOTE_TEXT' => 'kim wrote'), $SMALL);
$n = journalUpdateNoteText($nid, 100, 'zed rewrote', '', 'someone else wrote', array('zed', 'Zed Roe'), array('kim', 'Kim Doe'));
$DB->endRequest();
A('S-changed-meanwhile-nothing-moves', $n === 0 && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1 && (int)jf_row('PENUMBRA_JOURNAL', $nid)['ATTACH_FILE_ID'] === $fid);

// ============================================================================================ H: a Shared note cleared
jf_reset(true);
$nid = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => 'K5', 'NOTE_TEXT' => 'shared text'));
$orph = jf_file(array(), $OTHER);
$GLOBALS['currentUserKey'] = 'zed';
$n = journalDeleteSharedNote($nid, 100, 'shared text'); $DB->endRequest();
A('H-cleared-sweeps', $n === 1 && jf_row('PENUMBRA_JOURNAL', $nid) === null && jf_row('PENUMBRA_FILES', $orph)['DELETED_AT'] !== null && jf_row('PENUMBRA_FILES', $orph)['DELETED_BY'] === 'zed');

jf_reset(true);
$nid = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => 'K5', 'NOTE_TEXT' => 'shared text'));
$orph = jf_file(array(), $OTHER);
$DB->fail = function ($sql) { return stripos($sql, 'UPDATE PENUMBRA_FILES') !== false; };
$th = ''; try { journalDeleteSharedNote($nid, 100, 'shared text'); } catch (Exception $e) { $th = $e->getMessage(); }
$DB->fail = null; $DB->endRequest();
A('H-sweep-fails-nothing-cleared', $th !== '' && jf_row('PENUMBRA_JOURNAL', $nid) !== null && jf_row('PENUMBRA_FILES', $orph)['DELETED_AT'] === null, $th);

// ============================================================================================ M: files_move
function jf_files($action, array $body = array(), $admin = true, $method = 'POST') { return jf_run($action, 'adm', array('body' => $body, 'admin' => $admin, 'method' => $method)); }
jf_reset(true);
$r = jf_files('files_move', array(), false);
A('M-not-admin', $r['code'] === 403, jf_brief($r));
$r = jf_files('files_move', array(), true, 'GET');
A('M-get-refused', $r['code'] === 403, jf_brief($r));
jf_reset(false);
$r = jf_files('files_move');
A('M-not-ready', $r['j']['status'] === 'error' && $r['j']['ready'] === false, jf_brief($r));

jf_reset(true);
$legacy = array();
$legacy[] = jf_note(array('FILE' => $SMALL, 'CREATED_BY' => 'pat', 'CREATED_AT' => '2026-11-02 08:15:30.123456'));
$legacy[] = jf_note(array('FILE' => $OTHER, 'REPORT_ID' => 200));
$legacy[] = jf_note(array('FILE' => $BIG));
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_SHA256 = NULL WHERE ID = ?', array($legacy[2]));   // stored before attsha's backfill
$dmg = jf_note(array('FILE' => $SMALL)); $bad = $SMALL; $bad[5] = chr(ord($bad[5]) ^ 1); $DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_DATA = ? WHERE ID = ?', array($bad, $dmg));
$short = jf_note(array('FILE' => $OTHER)); $DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_SIZE = 99 WHERE ID = ?', array($short));
$r = jf_files('files_move', array('dry' => 1));
A('M-dry', $r['j']['dry'] === true && count($r['j']['would_move']) === 5 && $r['j']['left'] === 5 && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 0, jf_brief($r));
$r = jf_files('files_move', array('limit' => 2));
A('M-limit', count($r['j']['moved']) === 2 && $r['j']['left'] === 3 && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 2, jf_brief($r));
$f = $DB->one('SELECT f.* FROM PENUMBRA_FILES f JOIN PENUMBRA_JOURNAL j ON j.ATTACH_FILE_ID = f.ID WHERE j.ID = ?', array($legacy[0]));
A('M-file-row', $f && $f['SOURCE'] === 'journal' && $f['SOURCE_REF'] === 'note ' . $legacy[0] && $f['CREATED_BY'] === 'pat' && $f['CREATED_AT'] === '2026-11-02 08:15:30.123456'
    && $f['FILE_DATA'] === $SMALL && $f['SHA256'] === hash('sha256', $SMALL) && (int)$f['REPORT_ID'] === 100, $f ? json_encode(array_diff_key($f, array('FILE_DATA' => 1))) : 'none');
A('M-note-keeps-copy', jf_row('PENUMBRA_JOURNAL', $legacy[0])['ATTACH_DATA'] === $SMALL);
$a = jf_aud($r, 'JOURNAL_FILES_MOVE');
A('M-audit', $a && count($a['after']['moved']) === 2 && $a['after']['left'] === 3, $a ? $a['row']['after'] : 'none');
$r = jf_files('files_move', array('limit' => 10));
$sk = array(); foreach ($r['j']['skipped'] as $s) $sk[(int)$s['note_id']] = $s['why'];
A('M-rest', count($r['j']['moved']) === 1 && (int)$r['j']['moved'][0]['note_id'] === $legacy[2] && $r['j']['left'] === 2, jf_brief($r));
A('M-sha-filled', jf_row('PENUMBRA_JOURNAL', $legacy[2])['ATTACH_SHA256'] === hash('sha256', $BIG));
A('M-damaged-left', isset($sk[$dmg]) && strpos($sk[$dmg], 'damaged') !== false && jf_row('PENUMBRA_JOURNAL', $dmg)['ATTACH_FILE_ID'] === null, json_encode($sk));
A('M-size-left', isset($sk[$short]) && strpos($sk[$short], 'the note says 99') !== false && jf_row('PENUMBRA_JOURNAL', $short)['ATTACH_FILE_ID'] === null, json_encode($sk));
A('M-no-stray-rows', jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 3 && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES f WHERE NOT EXISTS (SELECT 1 FROM PENUMBRA_JOURNAL j WHERE j.ATTACH_FILE_ID = f.ID)') === 0);
$r2 = jf_files('files_move', array('limit' => 10));
A('M-again-nothing-new', count($r2['j']['moved']) === 0 && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 3, jf_brief($r2));
jf_reset(true);
$m1 = jf_note(array('FILE' => $SMALL)); $m2 = jf_note(array('FILE' => $OTHER));
$DB->after = function ($sql, $db) use ($m1) {   // the note is deleted between the list and its move
    if (strpos($sql, 'ATTACH_FILE_ID IS NULL AND ATTACH_DATA IS NOT NULL') !== false && strpos($sql, 'FETCH FIRST') !== false) $db->db->exec('DELETE FROM PENUMBRA_JOURNAL WHERE ID = ' . (int)$m1);
};
$r = jf_files('files_move');
A('M-gone-meanwhile', count($r['j']['moved']) === 1 && (int)$r['j']['moved'][0]['note_id'] === $m2 && count($r['j']['skipped']) === 1
    && strpos($r['j']['skipped'][0]['why'], 'changed since') !== false && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 1, jf_brief($r));
jf_reset(true);
$legacy = array(jf_note(array('FILE' => $SMALL)));
jf_files('files_move');
$r = jf_get($legacy[0]); $a = jf_aud($r, 'JOURNAL_FILE');
A('M-then-from-store', $r['code'] === 200 && $r['out'] === $SMALL && $a && isset($a['after']['file_id']), jf_brief($r));

// ============================================================================================ L: files_release
jf_reset(true);
list($n1, $f1) = jf_stored(array(), $SMALL); list($n2, $f2) = jf_stored(array(), $OTHER);
$r = jf_files('files_release');
A('L-refused-while-kept', $r['j']['status'] === 'error' && strpos($r['j']['message'], 'JOURNAL_FILES_KEEP_NOTE_COPY') !== false && jf_row('PENUMBRA_JOURNAL', $n1)['ATTACH_DATA'] === $SMALL, jf_brief($r));
$GLOBALS['JF_KEEP'] = false;
$DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array(str_repeat('q', strlen($OTHER)), $f2));
$r = jf_files('files_release');
A('L-released', count($r['j']['released']) === 1 && (int)$r['j']['released'][0]['note_id'] === $n1 && jf_row('PENUMBRA_JOURNAL', $n1)['ATTACH_DATA'] === null, jf_brief($r));
A('L-damaged-kept', count($r['j']['kept']) === 1 && (int)$r['j']['kept'][0]['note_id'] === $n2 && jf_row('PENUMBRA_JOURNAL', $n2)['ATTACH_DATA'] === $OTHER, jf_brief($r));
A('L-audit', (bool)jf_aud($r, 'JOURNAL_FILES_RELEASE'));
$r = jf_get($n1);
A('L-then-from-store', $r['code'] === 200 && $r['out'] === $SMALL, jf_brief($r));
$r = jf_get($n2);
A('L-damaged-still-from-copy', $r['code'] === 200 && $r['out'] === $OTHER, jf_brief($r));

// ============================================================================================ Q: files_status
jf_reset(true);
list($n1, $f1) = jf_stored(array(), $SMALL);
list($n2, $f2) = jf_stored(array(), $OTHER, false);
$n3 = jf_note(array('FILE' => $SMALL));
$orph = jf_file(array(), $OTHER);
$gone = jf_file(array('DELETED_AT' => '2026-12-18 08:00:00.000000'), $OTHER);
$DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array(str_repeat('w', strlen($SMALL)), $f1));
$n4 = jf_note(array('FILE' => $SMALL, 'ATTACH_FILE_ID' => 777));
$r = jf_files('files_status', array('verify' => 1), true, 'GET');
$j = $r['j'];
A('Q-notes', $j && (int)$j['notes']['WITH_FILE'] === 4 && (int)$j['notes']['IN_STORE'] === 3 && (int)$j['notes']['NOT_MOVED'] === 1 && (int)$j['notes']['NOTE_COPIES'] === 3, jf_brief($r));
A('Q-files', $j && (int)$j['files']['ALL_ROWS'] === 4 && (int)$j['files']['LIVE'] === 3 && (int)$j['files']['KEPT_DELETED'] === 1, jf_brief($r));
A('Q-broken', $j && count($j['broken']) === 1 && (int)$j['broken'][0]['NOTE_ID'] === $n4, json_encode($j['broken']));
A('Q-unpointed', $j && count($j['unpointed']) === 1 && (int)$j['unpointed'][0]['FILE_ID'] === $orph, json_encode($j['unpointed']));
A('Q-verify', $j && $j['verify']['checked'] === 3 && $j['verify']['bad'] === array($f1) && $j['verify']['more'] === false, json_encode($j['verify']));
A('Q-writes-nothing', !$r['left_open'] && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES WHERE DELETED_AT IS NOT NULL') === 1);
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_SIZE = 5 WHERE ID = ?', array($n2));
$r = jf_files('files_status', array(), true, 'GET');
A('Q-apart', $r['j'] && count($r['j']['apart']) === 1 && (int)$r['j']['apart'][0]['NOTE_ID'] === $n2, jf_brief($r));
A('Q-any-admin-get', $r['code'] === 200);
$r = jf_files('files_status', array(), false, 'GET');
A('Q-not-admin', $r['code'] === 403);
// a call stops at 512 MB (by the sizes the rows say), always after one file at least, and says where to go on from
jf_reset(true);
$big = array();
foreach (array(1, 2, 3) as $i) $big[] = jf_file(array('FILE_SIZE' => 314572800), $SMALL);   // 300 MB each, as the rows say
$r = jf_files('files_status', array('verify' => 1), true, 'GET'); $v = $r['j'] ? $r['j']['verify'] : null;
A('Q-verify-budget', $v && $v['checked'] === 2 && $v['more'] === true && $v['last_id'] === $big[1] && $v['bytes'] === 629145600, json_encode($v));
$r = jf_files('files_status', array('verify' => 1, 'after' => $big[1]), true, 'GET'); $v = $r['j'] ? $r['j']['verify'] : null;
A('Q-verify-goes-on', $v && $v['checked'] === 1 && $v['more'] === false && $v['last_id'] === $big[2], json_encode($v));
jf_reset(true);
$huge = jf_file(array('FILE_SIZE' => 2147483648), $SMALL);
$r = jf_files('files_status', array('verify' => 1), true, 'GET'); $v = $r['j'] ? $r['j']['verify'] : null;
A('Q-verify-one-at-least', $v && $v['checked'] === 1 && $v['last_id'] === $huge && $v['more'] === false, json_encode($v));

// ============================================================================================ P: the purges and the restore
$PD = str_replace("\r\n", "\n", file_get_contents($app . '/purge_report_data.php'));
$ok = preg_match('/pdd_delete\(\$oracleConn, ("DELETE FROM PENUMBRA_FILES.*?)\s*,\s*array\(\':id\' => \$rid\)/s', $PD, $pm);
$psql = $ok ? eval('return ' . $pm[1] . ';') : '';
jf_reset(true);
list($n1, $f1) = jf_stored(array(), $SMALL);
list($n2, $f2) = jf_stored(array(), $OTHER, true, array('HOLD_AT' => '2026-12-18 08:00:00.000000'));
$f3 = jf_file(array('DELETED_AT' => '2026-12-17 08:00:00.000000'), $OTHER);
list($n5, $f5) = jf_stored(array('REPORT_ID' => 200), $SMALL);
$order = strpos($PD, 'DELETE FROM PENUMBRA_JOURNAL WHERE REPORT_ID = :id') < strpos($PD, 'DELETE FROM PENUMBRA_FILES');
$DB->x('DELETE FROM PENUMBRA_JOURNAL WHERE REPORT_ID = 100');   // the branch's statement before it
$s = oci_parse('oci', $psql); $idv = 100; oci_bind_by_name($s, ':id', $idv); $ran = oci_execute($s);
A('P-data-statement', $ok && $ran && $order && jf_row('PENUMBRA_FILES', $f1) === null && jf_row('PENUMBRA_FILES', $f3) === null && jf_row('PENUMBRA_FILES', $f2) !== null
    && jf_row('PENUMBRA_FILES', $f5) !== null, $ok ? $psql . ' ' . $s->err : 'statement not found');
$CL = str_replace("\r\n", "\n", file_get_contents($app . '/purge_report_cli.php'));
A('P-cli-tables', preg_match("/'PENUMBRA_FILES'\s*=> 'REPORT_ID'/", $CL) && preg_match("/'PENUMBRA_JOURNAL',\s*\n\s*'PENUMBRA_FILES',/", $CL));
$RS = str_replace("\r\n", "\n", file_get_contents($app . '/restore_server_report.php'));
$rl = strpos($RS, '$relinkTables = array('); $re = $rl !== false ? strpos($RS, ');', $rl) : false;
A('P-restore-relinks', $rl !== false && $re !== false && strpos(substr($RS, $rl, $re - $rl), "'PENUMBRA_FILES'") !== false);

// ============================================================================================ E: messages
$ok = preg_match('/\$safe_messages = array\((.*?)\n    \);/s', $MJ, $sm);
$safe = $ok ? eval('return array(' . $sm[1] . ');') : array();
A('E-safe-messages', in_array('The file was not stored whole. Nothing was saved: try again.', $safe, true) && in_array('Failed to clear the journal. Please try again.', $safe, true)
    && in_array('Failed to delete note. Please try again.', $safe, true), $ok ? count($safe) . ' messages' : 'not found');
A('E-install-legacy-files', strpos($MJ, "foreach ((isset(\$legacy) ? \$legacy : \$stmts) as \$fl => \$fs)") !== false);
A('E-no-reserved-binds', strpos($MJ, "':by'") === false && strpos($MJ, '(:by)') === false && strpos($MJ, '= :by') === false);

// ---- what PHP said along the way (not counted: read it)
foreach ($WARN as $w) $ALLWARN[$w] = true;
echo "\nPHP notices and warnings: " . count($ALLWARN) . "\n"; foreach (array_slice(array_keys($ALLWARN), 0, 30) as $w) echo '  ' . $w . "\n";
// ---- leftovers
foreach ((array)glob($TMP . DIRECTORY_SEPARATOR . '*') as $p) @unlink($p);
@rmdir($TMP);
echo "\nPASS: $PASS   FAIL: $FAIL\n";
echo $FAIL === 0 ? "RESULT: GREEN\n" : "RESULT: RED\n";
