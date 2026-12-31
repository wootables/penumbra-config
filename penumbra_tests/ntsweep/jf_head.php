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
 *   php -n -c ..\dbrestore\sqlite.ini -d extension=mbstring test_jfiles.php <app folder> [keep|nokeep]
 *
 * Sections: 0 lifted - D the DDL - R ready or not - U upload - T a reply taken back - G download - X delete -
 * W clear the journal - S a Shared note's file moving to a reply - H a Shared note cleared - M files_move -
 * L files_release - Q files_status - P the purges and the restore - F Deleted files and restore (jfdel) -
 * GK a deleted file downloaded - K holds - J the clean-up job (files_purge_job.php) - (jfpanel) Z the Files list's zip -
 * Y a file's history - N the list's word on files - E messages - (jftext) I search inside files: the words read
 * (files_text_read), the search (files_search), the list's word, the status, files_text_reset, the files_text job -
 * (jfkeep) KP keep periods: the rule's keep-until dates as a file is added, in Edit details, for a new version and when
 * the rule changes; every removal keeping a file to its date; the clean-up job's count; the expiry email's word.
 * (delwords) KP11: the notes' keep-until dates the page's delete question reads (list, row_notes, row_notes_one).
 * (jfbig) BG files over 25 MB: sent in pieces (upload_start, upload_piece, upload_cancel), named by add and file_version
 * (attach_upload), written into the store a megabyte at a time with no note copy; downloaded in parts (Range, If-Range,
 * 206 / 416, one audit row a download); left to the files_text job when a page's reading meets one.
 * (fhealth) FH the Health page's File storage card (penumbra_files_health.php): the store's figures, the uploads waiting,
 * the backup's file store, Oracle's own count, the nightly totals the clean-up job writes, the growth that warns, the card.
 * (fhealth) BG-drop-held: a meta another program holds open - journalBigDrop's mark is what makes the one Windows keeps read as gone.
 * (nocopy) The suite runs as the build is set: JOURNAL_FILES_KEEP_NOTE_COPY is false since 2026-12-22, so an upload, a restore
 * and a new version leave no second copy of the file on its note, and the notes made here have none. What the page does while
 * the switch is true, and with a note that still has its second copy (one from before files_release), each has cases of its
 * own that say so. A second argument runs the whole suite the one way or the other: keep, or nokeep.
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
// (nocopy) does a file in the store keep a second copy on its note? As the build is set, or as asked
$KEEPDEF = preg_match("/^define\('JOURNAL_FILES_KEEP_NOTE_COPY', (true|false)\);/m", $MJ, $km) ? $km[1] : '';
$GLOBALS['JF_KEEP_RUN'] = (isset($argv[2]) && in_array($argv[2], array('keep', 'nokeep'), true)) ? $argv[2] === 'keep' : $KEEPDEF === 'true';

$PASS = 0; $FAIL = 0; $WARN = array(); $ALLWARN = array();
function A($id, $ok, $detail = '') {
    global $PASS, $FAIL;
    if ($ok) $PASS++; else $FAIL++;
    echo ($ok ? 'ok   ' : 'BUG  ') . $id . ($ok || $detail === '' ? '' : '   ' . (is_string($detail) ? $detail : json_encode($detail, JSON_UNESCAPED_UNICODE))) . "\n";
}
set_error_handler(function ($no, $msg, $file, $line) { $GLOBALS['WARN'][] = $msg . ' @' . basename($file) . ':' . $line; return true; });
$STATE_HERE = function () { return function_exists('penumbra_maintenance_state_dir') && penumbra_maintenance_state_dir() === $GLOBALS['TMP']; };   // the jobs' state folder is this test's own
// (jftext) the page's time for files' words, short here - what does not fit in a call is left for the next one, a file that
// needs longer for the job - and a search's list, five files
define('JOURNAL_FILES_TEXT_PAGE_SECS', 4); define('JOURNAL_FILES_TEXT_FILE_SECS', 0.2); define('JOURNAL_FILES_SEARCH_MAX', 5);

// ============================================================================================ the Oracle stand-in
define('OCI_DEFAULT', 0); define('OCI_NO_AUTO_COMMIT', 0); define('OCI_COMMIT_ON_SUCCESS', 32);
define('OCI_D_LOB', 50); define('OCI_B_BLOB', 113); define('OCI_B_CLOB', 112); define('OCI_TEMP_BLOB', 1); define('OCI_TEMP_CLOB', 2);
define('SQLT_CHR', 1);
define('OCI_SEEK_SET', 0);   // (jfbig) a LOB's place, for a part of a download
class JfExit extends Exception {}
class JfLob {
    public $data = null; public $o = 0; public $reads = 0;
    function __construct($d = null) { $this->data = $d; }
    function writeTemporary($d, $t = OCI_TEMP_BLOB) { if (!empty($GLOBALS['JF_TEMP_FAIL'])) return false; $this->data = (string)$d; return true; }
    function size() { return $this->data === null ? false : strlen($this->data); }
    function read($n) { $this->reads++; $p = (string)substr((string)$this->data, $this->o, $n); $this->o += strlen($p); return $p; }
    function load() { return $this->data; }
    function free() { return true; }
    function close() { return true; }   // (jftext) a temporary CLOB's
    // (jfbig) a part of a download: where the next read starts. JF_SEEK_FAIL: refused
    public $loc = null;   // the row's BLOB this one is - (table, column, ID) - from an INSERT's RETURNING ... INTO
    function seek($off, $w = 0) { if (!empty($GLOBALS['JF_SEEK_FAIL'])) return false; $this->o = (int)$off; return true; }
    // (jfbig) a file sent in pieces, written in at the place the last write left - its row's BLOB changed with it, inside the
    // open transaction. JF_LOBWRITE_FAIL n: the nth write of the request refused; JF_LOBWRITE_SPOIL(bytes, at): what goes in, changed
    function write($d, $len = null) {
        $GLOBALS['JF_LOBWRITES'] = (isset($GLOBALS['JF_LOBWRITES']) ? (int)$GLOBALS['JF_LOBWRITES'] : 0) + 1;
        if (!empty($GLOBALS['JF_LOBWRITE_FAIL']) && $GLOBALS['JF_LOBWRITES'] >= (int)$GLOBALS['JF_LOBWRITE_FAIL']) return false;
        $d = (string)$d; if ($len !== null) $d = (string)substr($d, 0, (int)$len);
        if (isset($GLOBALS['JF_LOBWRITE_SPOIL'])) $d = (string)call_user_func($GLOBALS['JF_LOBWRITE_SPOIL'], $d, $this->o);
        $this->data = (string)$this->data;
        if ($this->o >= strlen($this->data)) $this->data .= $d;   // at its end, the usual: added to in place
        else $this->data = substr_replace($this->data, $d, $this->o, strlen($d));
        $this->o += strlen($d);
        $GLOBALS['JF_LOBWRITE_SIZES'][] = strlen($d);
        if ($this->loc) {
            $st = $GLOBALS['DB']->db->prepare('UPDATE ' . $this->loc[0] . ' SET ' . $this->loc[1] . ' = ? WHERE ID = ?');
            $st->bindValue(1, $this->data, PDO::PARAM_LOB); $st->bindValue(2, $this->loc[2], PDO::PARAM_INT); $st->execute();
        }
        return strlen($d);
    }
}
class JfStmt { public $sql; public $binds = array(); public $types = array(); public $rows = 0; public $out = null; public $i = 0; public $err = null; }
class JfDb {
    public $db, $open = false, $commits = 0, $log = array();
    public $dirty = false;    // (jftext) a write since the last commit or rollback: Oracle starts no transaction for a query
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
        $this->db->createFunction('UNISTR', function ($v) { return preg_replace_callback('/\\\\([0-9A-Fa-f]{4})/', function ($m) { return mb_chr(hexdec($m[1]), 'UTF-8'); }, (string)$v); }, 1, $D);
        $this->db->createFunction('LENGTHB', function ($v) { return $v === null ? null : strlen($v); }, 1, $D);
        $this->db->createFunction('EMPTY_CLOB', function () { return ''; }, 0, $D);
        $this->db->createFunction('EMPTY_BLOB', function () { return ''; }, 0, $D);   // (jfbig) a row's BLOB written in after
        $this->db->createFunction('SYSTS', function () use ($self) { return $self->now(); }, 0);
        // (jfdel) the clean-up job's clock: SYSTIMESTAMP - NUMTODSINTERVAL(:d, 'DAY'), SYSDATE, TO_DATE
        $this->db->createFunction('SYSTS_MINUS_DAYS', function ($d) use ($self) {
            $t = DateTime::createFromFormat('Y-m-d H:i:s.u', $self->now()); $t->modify('-' . (int)$d . ' days'); return $t->format('Y-m-d H:i:s.u'); }, 1);
        $this->db->createFunction('SYSDATE_', function () use ($self) { return substr($self->now(), 0, 19); }, 0);
        $this->db->createFunction('TRUNC', function ($v) { return $v === null ? null : substr((string)$v, 0, 10); }, 1, $D);   // (jfkeep) a day: TRUNC(SYSDATE)
        $this->db->createFunction('TO_DATE', function ($v, $f) {
            if ($v === null) return null;
            if ($f !== 'YYYY-MM-DD' || !preg_match('/^\d{4}-\d\d-\d\d$/', $v)) throw new Exception('ORA-01861: literal does not match format string');
            return $v; }, 2, $D);
        $this->db->createFunction('DBMS_LOB_SUBSTR', function ($v, $n, $o) { return $v === null ? null : (string)substr($v, $o - 1, $n); }, 3, $D);
        $this->db->createFunction('TO_TIMESTAMP', function ($v, $f) {
            if ($v === null) return null;
            if ($f !== 'YYYY-MM-DD HH24:MI:SS.FF6' || !preg_match('/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d{6}$/', $v)) throw new Exception('ORA-01861: literal does not match format string');
            return $v; }, 2, $D);
        $this->db->createFunction('TO_CHAR', function ($v, $f = null) {
            if ($v === null) return null;
            if ($f === 'YYYY-MM-DD HH24:MI:SS') return substr($v, 0, 19);
            if ($f === 'YYYY-MM-DD HH24:MI:SS.FF6') return strlen($v) === 19 ? $v . '.000000' : $v;
            if ($f === 'YYYY-MM-DD') return substr($v, 0, 10);
            return (string)$v; }, -1, $D);
        $this->db->createFunction('DBMS_LOB_GETLENGTH', function ($v) { return $v === null ? null : strlen($v); }, 1, $D);
        $this->db->createFunction('DBMS_LOB_COMPARE', function ($a, $b) { return ($a === null || $b === null) ? null : ($a === $b ? 0 : 1); }, 2, $D);
        // (jftext) a CLOB's length, pieces and places count characters as Oracle's do (UTF-16 code units), not bytes
        $u16 = function ($v) { return mb_convert_encoding((string)$v, 'UTF-16LE', 'UTF-8'); };
        $this->db->createFunction('DBMS_LOB_CGETLENGTH', function ($v) use ($u16) { return $v === null ? null : intdiv(strlen($u16($v)), 2); }, 1, $D);
        $this->db->createFunction('DBMS_LOB_CSUBSTR', function ($v, $n, $o) use ($u16) {
            if ($v === null || $n === null || $o === null || (int)$n < 1 || (int)$o < 1) return null;
            $p = (string)substr($u16($v), ((int)$o - 1) * 2, (int)$n * 2);
            if (strlen($p) > 1 && (ord($p[1]) & 0xFC) === 0xDC) throw new Exception('ORA-22831: Offset or offset+amount does not land on character boundary');   // (fsweep) as the database: a piece may end inside an emoji, never start there
            if (strlen($p) > 1 && (ord($p[strlen($p) - 1]) & 0xFC) === 0xD8) $p = (string)substr($p, 0, -2);   // ...and one that ends there comes back without its half
            return $p === '' ? null : mb_convert_encoding($p, 'UTF-8', 'UTF-16LE'); }, 3, $D);
        $this->db->createFunction('DBMS_LOB_CINSTR', function ($v, $p) use ($u16) {
            if ($v === null || $p === null || $p === '') return null;
            $w = $u16($v); $q = $u16($p); $i = 0;
            while (($i = strpos($w, $q, $i)) !== false) { if ($i % 2 === 0) return intdiv($i, 2) + 1; $i++; }
            return 0; }, 2, $D);
        // (fsweep) a whole word in the fold: the place of its first match, Oracle's limits on the pattern kept
        $this->db->createFunction('REGEXP_INSTR', function ($v, $p) use ($u16) {
            if ($v === null || $p === null) return null;
            if (strlen($p) > 512) throw new Exception('ORA-12733: regular expression too long');
            if (!preg_match('/' . str_replace('/', '\/', $p) . '/u', $v, $m, PREG_OFFSET_CAPTURE)) return 0;
            return intdiv(strlen($u16(substr($v, 0, $m[0][1]))), 2) + 1; }, 2, $D);
        $this->db->createFunction('GREATEST', function () { $a = func_get_args(); foreach ($a as $x) { if ($x === null) return null; } return max($a); }, -1, $D);
        $this->db->createFunction('SYSTS_MINUS_MINUTES', function ($m) use ($self) {
            $t = DateTime::createFromFormat('Y-m-d H:i:s.u', $self->now()); $t->modify('-' . (int)$m . ' minutes'); return $t->format('Y-m-d H:i:s.u'); }, 1);
    }
    function now() { $this->ts++; return sprintf('2026-12-19 10:%02d:%02d.%06d', intdiv($this->ts, 60) % 60, $this->ts % 60, $this->ts); }
    function peek() { return sprintf('2026-12-19 10:%02d:%02d.%06d', intdiv($this->ts, 60) % 60, $this->ts % 60, $this->ts); }   // (jfpanel) the clock, not moved on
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
        $ret = null; $retLob = null;
        // (jfbig) ...or RETURNING ID, <a BLOB column> INTO :id, :lob - the new row's BLOB, its locator back to write it in
        if (preg_match('/\s+RETURNING\s+ID\s*,\s*([A-Za-z_]\w*)\s+INTO\s+:(\w+)\s*,\s*:(\w+)\s*$/i', $sql, $rm)) {
            $ret = strtolower($rm[2]); $retLob = array(strtoupper($rm[1]), strtolower($rm[3])); $sql = substr($sql, 0, -strlen($rm[0])); unset($places[$ret], $places[$retLob[1]]);
        } elseif (preg_match('/\s+RETURNING\s+ID\s+INTO\s+:(\w+)\s*$/i', $sql, $rm)) { $ret = strtolower($rm[1]); $sql = substr($sql, 0, -strlen($rm[0])); unset($places[$ret]); }
        $sql = preg_replace('/\bFETCH\s+FIRST\s+(\d+)\s+ROWS\s+ONLY\b/i', 'LIMIT $1', $sql);
        $sql = preg_replace('/\s+FOR\s+UPDATE(\s+(WAIT\s+\d+|NOWAIT))?\s*$/i', '', $sql);
        $sql = preg_replace("/\bSYSTIMESTAMP\s*-\s*NUMTODSINTERVAL\(\s*(:\w+)\s*,\s*'DAY'\s*\)/i", 'SYSTS_MINUS_DAYS($1)', $sql);
        $sql = preg_replace("/\b(?:SYSTIMESTAMP|CAST\(SYSTIMESTAMP AS TIMESTAMP\))\s*-\s*NUMTODSINTERVAL\(\s*(:\w+)\s*,\s*'MINUTE'\s*\)/i", 'SYSTS_MINUS_MINUTES($1)', $sql);   // (jftext)
        $sql = preg_replace('/\bSYSTIMESTAMP\b/', 'SYSTS()', $sql);
        $sql = preg_replace('/\bSYSDATE\b/', 'SYSDATE_()', $sql);
        $sql = preg_replace('/\bDBMS_LOB\.(GETLENGTH|SUBSTR|INSTR)\(\s*((?:\w+\.)?TEXT_(?:BODY|FOLD))\b/i', 'DBMS_LOB_C$1($2', $sql);   // (jftext) the words: CLOBs
        $sql = preg_replace('/\bDBMS_LOB\.INSTR\(\s*((?:\w+\.)?(?:NOTE_COPY|KEYWORDS))\b/i', 'DBMS_LOB_CINSTR($1', $sql);   // (fsweep) a note's copy, a file's keywords: CLOBs too
        $sql = str_ireplace(array('DBMS_LOB.GETLENGTH(', 'DBMS_LOB.COMPARE(', 'DBMS_LOB.SUBSTR('), array('DBMS_LOB_GETLENGTH(', 'DBMS_LOB_COMPARE(', 'DBMS_LOB_SUBSTR('), $sql);
        $sql = preg_replace('/^(\s*UPDATE\s+\w+)\s+(?!SET\b)(\w+)\s+SET\b/i', '$1 AS $2 SET', $sql);
        $sql = preg_replace('/^(\s*DELETE\s+FROM\s+\w+)\s+(?!WHERE\b)(\w+)\s+WHERE\b/i', '$1 AS $2 WHERE', $sql);
        return array($sql, $places, $ret, $retLob);
    }
    function begin() { if (!$this->open) { $this->db->beginTransaction(); $this->open = true; } }
    function commit() { if (!empty($GLOBALS['JF_COMMIT_FAIL'])) { if ($GLOBALS['JF_COMMIT_FAIL'] === 'once') { $GLOBALS['JF_COMMIT_FAIL'] = false; $GLOBALS['JF_COMMIT_ERR'] = true; $this->rollback(); } return false; } if ($this->open) { $this->db->commit(); $this->open = false; } $this->dirty = false; $this->commits++; return true; }
    function rollback() { if ($this->open) { $this->db->rollBack(); $this->open = false; } $this->dirty = false; return true; }
    function endRequest() { $this->rollback(); }   // a request's own session: what is open at its end is rolled back
    function execute(JfStmt $s, $mode) {
        $s->err = null; $s->rows = 0; $s->out = null; $s->i = 0;
        try {
            list($sql, $places, $ret, $retLob) = $this->translate($s->sql);
            foreach ($s->binds as $k => $v) if (!isset($places[$k]) && $k !== $ret && !($retLob && $k === $retLob[1])) throw new Exception('ORA-01036: illegal variable name/number (:' . $k . ')');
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
            // (jfbig) the new row's BLOB, as its locator: written in after (JfLob::write)
            if ($retLob && isset($s->binds[$retLob[1]]) && $s->binds[$retLob[1]] instanceof JfLob && preg_match('/^\s*INSERT\s+INTO\s+(\w+)/i', $sql, $tm)) {
                $lb = $s->binds[$retLob[1]]; $lb->data = ''; $lb->o = 0; $lb->loc = array($tm[1], $retLob[0], (int)$this->db->lastInsertId());
            }
            $this->log[] = $s->sql;
            if (!preg_match('/^\s*(SELECT|WITH)\b/i', $sql) || preg_match('/\bFOR\s+UPDATE\b/i', $s->sql)) $this->dirty = true;   // (jftext)
            if ($this->after) call_user_func($this->after, $s->sql, $this);
            if ($mode !== OCI_NO_AUTO_COMMIT) $this->commit();   // OCI_COMMIT_ON_SUCCESS: what is open goes with it, a read's too
            return true;
        } catch (Exception $e) {
            $s->err = strpos($e->getMessage(), 'no such table') !== false ? 'ORA-00942: table or view does not exist' : $e->getMessage();
            return false;
        }
    }
    // the tests' own reach: no transaction rules
    function q($sql, $b = array()) { $st = $this->db->prepare($sql); $st->execute($b); return $st->fetchAll(PDO::FETCH_ASSOC); }
    function x($sql, $b = array()) { $st = $this->db->prepare($sql); $st->execute($b); return $st->rowCount(); }
    function one($sql, $b = array()) { $r = $this->q($sql, $b); return $r ? $r[0] : null; }
}
function oci_parse($c, $sql) { $s = new JfStmt(); $s->sql = $sql; return $s; }
// (jfbig) a LOB descriptor is taken as it is when bound, as oci8 takes it - a variable bound and then given another
// descriptor (the next CLOB's) still binds the first; anything else by reference, read when the statement runs
function oci_bind_by_name($s, $name, &$var, $len = -1, $type = 0) { $k = strtolower(ltrim($name, ':')); if ($var instanceof JfLob) $s->binds[$k] = $var; else $s->binds[$k] = &$var; $s->types[$k] = $type; return true; }
// (2026-12-23, fsweep) OCI8 binds by name as text: a number bound is a string in the caller's variable once the statement ran.
// The stand-in left it a number, so "$id === (int)$row['ID']" after a bind was true here and never on the server ("Restored 0
// files"). Not for a bind that brings a value back (RETURNING), which it sets itself.
function oci_execute($s, $mode = OCI_COMMIT_ON_SUCCESS) {
    $r = $GLOBALS['DB']->execute($s, $mode);
    foreach (array_keys($s->binds) as $k) { if (is_int($s->binds[$k]) || is_float($s->binds[$k])) $s->binds[$k] = (string)$s->binds[$k]; }
    return $r;
}
function oci_fetch_assoc($s) {
    if (!is_array($s->out) || $s->i >= count($s->out)) return false;
    $o = array();
    foreach ($s->out[$s->i++] as $k => $v) { $K = strtoupper($k); $o[$K] = ($v !== null && in_array($K, $GLOBALS['DB']->lobCols, true)) ? new JfLob($v) : $v; }
    return $o;
}
define('OCI_ASSOC', 1); define('OCI_NUM', 2); define('OCI_BOTH', 3); define('OCI_RETURN_NULLS', 4); define('OCI_RETURN_LOBS', 8); define('SQLT_LNG', 8);
function oci_fetch_array($s, $fl = OCI_BOTH) {
    $r = oci_fetch_assoc($s); if ($r === false) return false;
    foreach ($r as $k => $v) if ($v instanceof JfLob && ($fl & OCI_RETURN_LOBS)) $r[$k] = $v->data;
    $m = $fl & 3; $n = array_values($r); return $m === OCI_NUM ? $n : ($m === OCI_BOTH ? $r + $n : $r);
}
function oci_num_rows($s) { return $s->rows; }
function oci_free_statement($s) { return true; }
function oci_error($x = null) { return ($x instanceof JfStmt && $x->err !== null) ? array('code' => preg_match('/^ORA-(\d+)/', $x->err, $m) ? (int)$m[1] : 0, 'message' => $x->err) : ($x instanceof JfStmt ? false : ((!empty($GLOBALS['JF_COMMIT_FAIL']) || !empty($GLOBALS['JF_COMMIT_ERR'])) ? array('code' => 2091, 'message' => 'ORA-02091: transaction rolled back') : false)); }
function oci_commit($c) { return $GLOBALS['DB']->commit(); }
function oci_rollback($c) { return $GLOBALS['DB']->rollback(); }
function oci_new_descriptor($c, $t = OCI_D_LOB) { return new JfLob(); }
function getOci8Connection() { return 'oci'; }
// queryViaOci8On: OCI_NO_AUTO_COMMIT, LOBs read whole, a failure thrown
function queryViaOci8($sql, $binds = array(), $t = 0, $m = 0) {
    // (orafree) Oracle's space views are for the account that owns the tables: the app's own is refused them
    if (preg_match('/\bUSER_(FREE_SPACE|TS_QUOTAS|LOBS|SEGMENTS)\b/', $sql) && ($GLOBALS['JF_AS'] ?? 'oci') !== 'oci-owner') throw new Exception('ORA-00942: table or view does not exist');
    $s = oci_parse('oci', $sql); $vv = $binds;
    foreach (array_keys($vv) as $k) oci_bind_by_name($s, $k, $vv[$k]);
    if (!oci_execute($s, OCI_NO_AUTO_COMMIT)) throw new Exception('Oracle query failed: ' . $s->err);
    $out = array();
    while ($r = oci_fetch_assoc($s)) { foreach ($r as $k => $v) if ($v instanceof JfLob) $r[$k] = $v->data; $out[] = $r; }
    return $out;
}
// (orafree) the account that owns the tables, a session of its own. JF_OWNER: false - none set up; a text - its connect fails.
// JF_ON: what was asked on a session named by the caller, its time limit with it
class JfOwner { function pnbOciHandle() { return 'oci-owner'; } }
function connectOracleWriter() {
    $w = $GLOBALS['JF_OWNER'] ?? true;
    if (is_string($w)) throw new Exception($w);
    return $w ? new JfOwner() : null;
}
function queryViaOci8On($oci, $sql, $binds = array(), $t = 0, $m = 0) {
    $GLOBALS['JF_ON'][] = array($oci, $sql, $t);
    $was = $GLOBALS['JF_AS'] ?? 'oci'; $GLOBALS['JF_AS'] = $oci;
    try { return queryViaOci8($sql, $binds, $t, $m); } finally { $GLOBALS['JF_AS'] = $was; }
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
    // (jfpanel) ...and the row itself, where file_history reads it, stamped with the clock as it is
    $GLOBALS['DB']->x('INSERT INTO NC_REPORTING.PENUMBRA_AUDIT (REPORT_ID, ACTION, "BEFORE", "AFTER", USER_ID, SOURCE_DATA, "TIMESTAMP") VALUES (?, ?, ?, ?, ?, ?, ?)',
        array($rid, $action, $before, $after, isset($GLOBALS['currentUserKey']) ? $GLOBALS['currentUserKey'] : null, $msg, $GLOBALS['DB']->peek()));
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
// (jfbig) the PHP session a download in parts keeps its parts in: none unless a test turns it on (JF_SESS)
function penumbraSessionStart() { if (empty($GLOBALS['JF_SESS'])) return false; if (!isset($_SESSION) || !is_array($_SESSION)) $_SESSION = array(); return true; }
function journalGetReport($conn, $id) { return array('ID' => isset($GLOBALS['JF_RID']) ? $GLOBALS['JF_RID'] : 100, 'SHORT_ID' => 'jj', 'TITLE' => 'Journal test', 'OWNER_ID' => 'owner', 'IS_PUBLIC' => 0); }
function journalCallerCanView($r, $u, $o, $a) { return empty($GLOBALS['JF_NOVIEW']); }   // (jfpanel) refused by switch
function journalCallerCanReadJournal($r, $u, $a) { return empty($GLOBALS['JF_JOFF']); }
function journalCallerCanEditReport($r, $u, $a) { return $a || $u === 'owner'; }
function journalAttachCard($code, $t = '', $b = '') { $GLOBALS['CARD'] = array($code, $t, $b); return false; }
function journalSniffMime($p) { return isset($GLOBALS['JF_SNIFF']) ? (string)$GLOBALS['JF_SNIFF'] : 'application/pdf'; }   // (jfbig) another type by switch
function journalHasAttachColumn() { return true; }
function journalHasShaColumn() { return true; }
function journalHasParentColumn() { return true; }
function journalHasPrivateColumn() { return true; }
function journalReportStateFlags($r, $fresh = false) {
    if (!isset($GLOBALS['JF_FLAGS_NOW'])) return jf_flags($r);
    if ($fresh || !$GLOBALS['JF_FLAGS_NOW']) $GLOBALS['JF_FLAGS_NOW'] = jf_flags($r);
    return $GLOBALS['JF_FLAGS_NOW'];
}
function jf_flags($r) {   // (jfdoc) on / enc / encOn by switch (JF_FLAGS)
    $f = isset($GLOBALS['JF_FLAGS']) ? $GLOBALS['JF_FLAGS'] : array();
    return array('on' => array_key_exists('on', $f) ? (bool)$f['on'] : true, 'enc' => !empty($f['enc']), 'encOn' => array_key_exists('encOn', $f) ? $f['encOn'] : null,
        'shared' => !empty($GLOBALS['JF_SHARED']), 'toggles' => array(), 'labels' => array(), 'keyCols' => !empty($f['enc']) ? null : (array_key_exists('JF_KEYCOLS', $GLOBALS) ? $GLOBALS['JF_KEYCOLS'] : array('ID')));
}
function journalAuthorCapRefusal($r, $u, $a, $n) { return $GLOBALS['JF_ACAP'] ?? null; }
function journalPrivateCapRefusal($rid, $uid, $adding = 1) { return $GLOBALS['JF_PCAP'] ?? null; }
function journalNoteCap($r) { return isset($GLOBALS['JF_CAP']) ? (int)$GLOBALS['JF_CAP'] : 1000; }
// (fsweep) the report's key columns, by switch: JF_KEYCOLS names them, and the build's own filing (journal_export.php) runs on the bench's tables
function journalIsMissingTableError($m) { return strpos((string)$m, 'ORA-00942') !== false; }
function journalValidPivotKey($k) { return true; }
function journalValidChartKey($k) { return true; }
function journalSharedConflict($now, $msg) { $GLOBALS['CONFLICT'] = $msg; throw new JfExit(); }
function journalResolveMentionAccess($c, $r, $uids) {   // (jfdoc) by switch: JF_ACCESS uid => bool
    if (!isset($GLOBALS['JF_ACCESS'])) return array();
    $o = array(); foreach ((array)$uids as $u) $o[$u] = array('authorized' => !empty($GLOBALS['JF_ACCESS'][$u]), 'ouc' => '', 'name' => '');
    return $o;
}
function journalTargetCanOpenJournal($r, $u) { return !isset($GLOBALS['JF_OPEN']) || !empty($GLOBALS['JF_OPEN'][$u]); }   // (jfdoc) by switch
function jf_mail($to) { $f = isset($GLOBALS['JF_MAILFAIL']) ? $GLOBALS['JF_MAILFAIL'] : array(); return !($f === true || (is_array($f) && in_array($to, $f, true))); }
function journalSendMentionEmail($to = '') { return jf_mail($to); }
function journalSendReplyEmail($to = '') { return jf_mail($to); }
function journalMentionMailTake($uid, $want) { return isset($GLOBALS['JF_MAILLEFT']) ? min($want, $GLOBALS['JF_MAILLEFT']) : $want; }
function journalRowRefLine($scope, $t) { return ''; }
function journalRowRefText($scope, $k, $snap) { return isset($GLOBALS['JF_ROWREF']) ? (string)call_user_func($GLOBALS['JF_ROWREF'], $scope, $k, $snap) : ''; }
function journalLookupNames($conn, $uids) {   // (jfpanel) the directory, for three people
    $known = array('kim' => 'Kim Doe', 'lee' => 'Lee Park', 'owner' => 'Olive Owner'); $o = array();
    foreach ((array)$uids as $u) { if (isset($known[$u])) $o[$u] = $known[$u]; }
    return $o;
}
function journalAuthorName() { return 'Kim Doe'; }
function readClobViaOci8($t, $c, $k, $id) { return isset($GLOBALS['JF_STATE']) ? (string)$GLOBALS['JF_STATE'] : '{}'; }   // (jfdoc) a report's saved state, by switch
// (jfdoc) the directory's people (JF_DIR: uid => active), the persona rule, the campus address rule, the owner rule and the
// public list - as penumbra_directory.php and db_connection.php have them
function penumbraPeopleLookupByUnity($conn, array $uids, &$failed = null) {
    $failed = !empty($GLOBALS['JF_DIR_FAIL']);
    $dir = isset($GLOBALS['JF_DIR']) ? $GLOBALS['JF_DIR'] : array('kim' => 1, 'lee' => 1, 'owner' => 1, 'pat' => 1, 'adm' => 1);
    $o = array();
    if ($failed) return $o;
    foreach ($uids as $u) {
        $u = strtolower(trim((string)$u));
        if (!isset($dir[$u])) continue;
        $o[$u] = array('found' => true, 'unity' => $u, 'email' => $u . '@ncsu.edu', 'ouc' => isset($GLOBALS['JF_OUC'][$u]) ? (string)$GLOBALS['JF_OUC'][$u] : '',
            'active' => $dir[$u] ? 1 : 0, 'fname' => ucfirst($u), 'lname' => 'Test', 'pname' => '');
    }
    return $o;
}
function penumbraAsPersonEmail($uid, $admins = null) {
    $u = strtolower(trim((string)$uid));
    if (!preg_match('/^zzp([1-3])([a-z0-9]{2,20})$/', $u, $m)) return '';
    if (is_array($admins)) { $known = false; foreach ($admins as $a) { if (is_string($a) && strtolower(trim($a)) === $m[2]) { $known = true; break; } } if (!$known) return ''; }
    return $m[2] . '+zzp' . $m[1] . '@ncsu.edu';
}
function penumbraUnityEmail($uid) {
    $u = strtolower(trim((string)$uid));
    if ($u === '' || $u === 'system') return '';
    if (strpos($u, '@') !== false) return preg_match('/^[a-z0-9._%+\-]{1,64}@[a-z0-9.\-]+\.[a-z]{2,}$/', $u) ? $u : '';
    return preg_match('/^[a-z0-9_.\-]{1,30}$/', $u) ? $u . '@ncsu.edu' : '';
}
function penumbraIsReportOwner($ownerId, $userKey) { $u = strtoupper(trim((string)$userKey)); return $u !== '' && strtoupper(trim((string)$ownerId)) === $u; }
function penumbraAuthListIsPublic($l) { foreach (explode(',', (string)$l) as $i) { if (strtolower(trim($i)) === 'public') return true; } return false; }

// lift: an action's body (exit thrown) or a whole function, by brace-matching
function jf_lift($src, $head, $whole) {
    $p = strpos($src, $head);
    if ($p === false || strpos($src, $head, $p + 1) !== false) return '';
    $toks = token_get_all('<?php ' . substr($src, $p)); $n = count($toks);
    $map = array('http_response_code' => 'jf_code', 'header' => 'jf_hdr', 'is_uploaded_file' => 'jf_is_uploaded', 'error_log' => 'jf_log',
                 'session_write_close' => 'jf_noop', 'ob_flush' => 'jf_noop', 'flush' => 'jf_noop',   // (jfpanel) a zip's pieces stay in the test's buffer
                 'set_time_limit' => 'jf_noop');   // (jftext) a call's time limit would end the suite (CLI counts the wall clock on Windows)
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
    'journalAttachCanonicalName', 'journalSafeFilename', 'journalPreviewableMime', 'journalFmtBytes', 'journalNoteVisibleTo', 'journalSharedNoteOf',
    // (jfdel) Deleted files and holds
    'journalFilesKeptDays', 'journalFilesReportHold', 'journalFileHoldNew', 'journalKeptSeeSql', 'journalKeptFiles', 'journalKeptCopy', 'journalKeptFileRights',
    'journalKeptGroupKey', 'journalKeptGroup', 'journalRestoreParent', 'journalRestoreNoteInsert', 'journalFilesReleasedPrivate', 'journalFilesHoldSummary',
    'journalFilesPanelInfo', 'journalKeptFileOut',
    // (jfpanel) the Files list: a zip, a file's history
    'journalClobSel', 'journalFillLongClobs', 'journalFileIdSel', 'journalFilesLiveHolds', 'journalFileNotesVisible', 'journalFilePrivateThreads', 'journalNoteFileId',
    'journalZipEntryName', 'journalZipDosTime', 'journalZipLocal', 'journalZipCentral', 'journalZipEnd', 'journalCsvCell', 'journalZipIndexCsv', 'journalZipReadFile',
    'journalFileHistoryEvents', 'journalFilesOffFor', 'journalFilesOffOut',   // (nofiles)
    // (jfdoc) document types, expiry dates, versions
    'journalYmd', 'journalAddMonths', 'journalFileSettingsClean', 'journalFileSettingsRead', 'journalDocTypesFor', 'journalDocTypeFind', 'journalFileDocInput',
    'journalFileHead', 'journalFileRoot', 'journalFileVersionsWhere', 'journalFileCanEdit', 'journalTargetHasPeek', 'journalFileMetaFor', 'journalOciClobRun',
    'journalUploadCheck', 'journalTargetCanView', 'journalReportJournalEnabled',
    // (jftext) search inside files
    'journalFilesTextReady', 'journalFilesTextRequest', 'journalFilesVisibleIds', 'journalFilesOwn', 'journalNoteSaysFile', 'journalFileHoldLate',
    // (jfkeep) keep periods
    'journalKeepClean', 'journalKeepFromClean', 'journalKeepYmd', 'journalKeepRuleDate', 'journalKeepShorter', 'journalKeepSql', 'journalOciRows', 'journalKeepRow',
    'journalKeepWrite', 'journalKeepStamp', 'journalKeepMoves', 'journalKeepApply', 'journalKeepPair',
    // (jfbig) files over 25 MB: sent in pieces, written in a megabyte at a time, downloaded in parts
    'journalLobSlice', 'journalIfRangeOk', 'journalLobWriteFile', 'journalAttachTypeOf', 'journalBigDir', 'journalBigOpen', 'journalBigSave', 'journalBigClose',
    'journalBigDrop', 'journalBigDropAll', 'journalBigList', 'journalBigTake',
    // (fsweep) one rule for a file's type; notes held before their files; a thread's privacy
    'journalAttachTextExts', 'journalBytesAreText', 'journalOleHasStream', 'journalAttachNewKind', 'journalMailHead', 'journalAttachRefusal', 'journalNotesHold', 'journalNoteThreadPrivate',
    'journalFilesRulesHold', 'journalCopyKeySig', 'journalRestoreRowKey', 'journalKeptVersions', 'journalThreadKeptHide', 'journalAuditWhole', 'journalKeepSay', 'journalKeepOverSel', 'journalKeepOverSet', 'journalKeepNext', 'journalDocTypeRenames', 'journalFilesSeen', 'journalDocTypesAs', 'journalDocTypesApply', 'journalAttachOfficeOther');
array_push($FNS, 'journalFilingHold', 'journalEnsureFiledFor', 'journalRowKeyIsFiledForm', 'journalWriteKeyRefusal');
foreach (array('journalPlainKeySig', 'journalRestoreRowKey') as $fn) { if (strpos($MJ, "function $fn(") !== false) $FNS[] = $fn; }   // new with this fix
$FNS = array_values(array_unique($FNS));
$lifted = array();
foreach ($FNS as $fn) {
    $code = jf_lift($MJ, "function $fn(", true);
    if ($fn === 'journalFilesReady') $code = str_replace('if ($has !== null) return $has;', '', $code);   // asked every time: the tests switch it
    if ($fn === 'journalFilesTextReady') $code = str_replace(array('if ($has !== null) return $has;', "require_once __DIR__ . '/penumbra_filetext.php';", '$has = pnbft_db_ready();'),
        array('', "if (!function_exists('pnbft_db_ready')) require_once " . var_export($app . '/penumbra_filetext.php', true) . ';', '$has = pnbft_db_ready(true);'), $code);   // (jftext) the same
    if ($fn === 'journalFilesTextRequest') $code = str_replace("require_once __DIR__ . '/penumbra_maintenance.php';", 'require_once ' . var_export($app . '/penumbra_maintenance.php', true) . ';', $code);
    $lifted[$fn] = strlen($code);
    if ($code !== '' && !function_exists($fn)) eval($code);
}
require $app . '/journal_export.php';   // journalOciRun, journalNoteIsPrivate, journalVisibleNotes ... (each guarded)
$BODIES = array();
foreach (array('add', 'edit', 'attachment', 'delete', 'wipe_notes') as $ac) $BODIES[$ac] = jf_lift($MJ, "if (\$action === '$ac') {", false);
$BODIES['files'] = jf_lift($MJ, "if (\$action === 'files_status' || \$action === 'files_move' || \$action === 'files_release') {", false);
$BODIES['jfdel'] = jf_lift($MJ, "if (\$action === 'files_deleted' || \$action === 'file_restore' || \$action === 'file_hold') {", false);
$BODIES['jfpanel'] = jf_lift($MJ, "if (\$action === 'files_zip' || \$action === 'file_history') {", false);   // (jfpanel)
$BODIES['jfdoc'] = jf_lift($MJ, "if (\$action === 'files_settings' || \$action === 'file_details' || \$action === 'file_version') {", false);   // (jfdoc)
$BODIES['jftext'] = jf_lift($MJ, "if (\$action === 'files_text_read' || \$action === 'files_search' || \$action === 'files_text_reset') {", false);   // (jftext)
$BODIES['jfbig'] = jf_lift($MJ, "if (\$action === 'upload_start' || \$action === 'upload_piece' || \$action === 'upload_cancel') {", false);   // (jfbig)
// (jfdoc) the real target rules, beside the stubs the other actions use: the expiry job is checked against them
foreach (array('journalTargetCanOpenJournal') as $fn) { $code = jf_lift($MJ, "function $fn(", true); if ($code !== '') eval(str_replace("function $fn(", "function jfReal_$fn(", $code)); }
// (jfdel) the clean-up job, its log kept here (the job's own goes to the app's log folder)
function files_purge_log($m) { $GLOBALS['JOBLOG'][] = $m; }
if (is_file($app . '/files_purge_job.php')) require $app . '/files_purge_job.php';
// (jfdoc) the expiry job, its log kept here too
function files_expiry_log($m) { $GLOBALS['XLOG'][] = $m; }
if (is_file($app . '/files_expiry_job.php')) require $app . '/files_expiry_job.php';
// (jftext) the reader job, its log kept here; the maintenance registry and flags (a request, a pause) whole - their folder this test's
function files_text_log($m) { $GLOBALS['TLOG'][] = $m; }
if (is_file($app . '/files_text_job.php')) require $app . '/files_text_job.php';   // ...and penumbra_filetext.php, beside it
if (is_file($app . '/penumbra_maintenance.php')) require_once $app . '/penumbra_maintenance.php';
$missing = array();
foreach ($FNS as $fn) if (!function_exists($fn)) $missing[] = $fn;
foreach ($BODIES as $k => $b) if ($b === '') $missing[] = 'action ' . $k;
A('0-lifted', !$missing && function_exists('journalOciRun') && function_exists('files_purge_run') && function_exists('files_expiry_run')
    && function_exists('jfReal_journalTargetCanOpenJournal') && function_exists('files_text_run') && function_exists('pnbft_db_search') && function_exists('penumbra_maintenance_flag_set'),
    'not lifted: ' . implode(', ', $missing));
if ($missing) { echo "TOTAL pass=$PASS fail=$FAIL\n"; exit(1); }
A('0-one-copy', $KEEPDEF === 'false', "JOURNAL_FILES_KEEP_NOTE_COPY is '$KEEPDEF' in the build: each file up to 25 MB is kept twice");   // (nocopy) the user's choice, 2026-12-22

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
    // (jftext) several columns at once (and a LOB's storage, which SQLite has no word for): one ADD COLUMN each
    $sql2 = preg_replace('/\s+LOB \(\w+\) STORE AS \(\w+\)$/', '', $sql);
    if (preg_match('/^ALTER TABLE (\w+) ADD \((.+)\)$/', $sql2, $m) && preg_match('/,(?![^()]*\))/', $m[2])) {
        $o = array(); foreach (preg_split('/,\s*(?![^()]*\))/', $m[2]) as $c) $o[] = "ALTER TABLE {$m[1]} ADD COLUMN " . trim($c);
        $sql = implode(";\n", $o);
    }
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
    $DB->db->exec("CREATE TABLE DUAL (DUMMY TEXT)"); $DB->db->exec("INSERT INTO DUAL VALUES ('X')");
    // (jfpanel) the audit, where Oracle has it
    $DB->db->exec("ATTACH DATABASE ':memory:' AS NC_REPORTING");
    $DB->db->exec('CREATE TABLE NC_REPORTING.PENUMBRA_AUDIT (ID INTEGER PRIMARY KEY AUTOINCREMENT, REPORT_ID NUMERIC, ACTION TEXT NOT NULL, "BEFORE" TEXT, "AFTER" TEXT,'
        . ' USER_ID TEXT, SOURCE_DATA TEXT, "TIMESTAMP" TEXT)');
    $DB->db->exec("CREATE TABLE PENUMBRA_JOURNAL (ID INTEGER PRIMARY KEY AUTOINCREMENT, REPORT_ID NUMERIC NOT NULL, SCOPE TEXT DEFAULT 'report' NOT NULL,
        ROW_KEY TEXT, NOTE_TEXT TEXT NOT NULL, ROW_SNAPSHOT TEXT, MENTIONS TEXT, RESOLVED NUMERIC DEFAULT 0, CREATED_BY TEXT NOT NULL, AUTHOR_NAME TEXT,
        CREATED_AT TEXT DEFAULT (SYSTS()), ATTACH_NAME TEXT, ATTACH_MIME TEXT, ATTACH_SIZE NUMERIC, ATTACH_DATA BLOB, PARENT_ID NUMERIC,
        IS_PRIVATE NUMERIC DEFAULT 0, ATTACH_SHA256 TEXT)");
    // (fsweep) the reports: a hold, a first save of the settings hold the report's row still
    $DB->db->exec('CREATE TABLE PENUMBRA_REPORTS (ID NUMERIC, SHORT_ID TEXT, TITLE TEXT, OWNER_ID TEXT, AUTHORIZED TEXT)');
    $DB->db->exec("INSERT INTO PENUMBRA_REPORTS (ID, SHORT_ID, TITLE, OWNER_ID, AUTHORIZED) VALUES (100, 'jj ', 'Journal test', 'owner', 'kim, lee,zzp1adm')");
    // (fsweep) the toggle table: the record of the key columns the report's row keys are filed under
    $DB->db->exec("CREATE TABLE PENUMBRA_JOURNAL_TOGGLE (REPORT_ID NUMERIC NOT NULL, ROW_KEY TEXT NOT NULL, TOGGLE_KEY TEXT NOT NULL, STATE NUMERIC NOT NULL, UPDATED_BY TEXT, UPDATED_AT TEXT, ROW_SNAPSHOT TEXT, FIELD_VALUE TEXT, PRIMARY KEY (REPORT_ID, ROW_KEY, TOGGLE_KEY))");
    $DB->db->createFunction('LENGTHB', function ($v) { return $v === null ? null : strlen($v); }, 1);
    $DB->db->exec("CREATE TABLE PENUMBRA_JOURNAL_SEEN (REPORT_ID NUMERIC, USER_ID TEXT, LAST_SEEN TEXT)");
    $DB->db->exec("INSERT INTO PENUMBRA_REPORTS (ID, SHORT_ID, TITLE, OWNER_ID, AUTHORIZED) VALUES (200, 'kk', 'Second', 'owner', 'kim, lee'), (300, 'll', 'Third', 'owner', 'kim, lee')");
    $GLOBALS['JF_KEYCOLS'] = array('PROPOSAL_ID'); $GLOBALS['JF_FLAGS'] = array();
    $made = array();
    foreach ($STMTS_APP as $k => $s) {
        if (strpos($k, 'files_') !== 0 && strpos($k, 'journal_fileid_') !== 0) continue;
        $DB->db->exec(jf_sqlite_ddl($s)); $made[] = $k;
    }
    jf_dict($storeOn);
    $GLOBALS['JF_KEEP'] = $GLOBALS['JF_KEEP_RUN']; $GLOBALS['JF_TEMP_FAIL'] = false; $GLOBALS['JF_COMMIT_FAIL'] = false; $GLOBALS['JF_RID'] = 100;
    $GLOBALS['JF_SHARED'] = false; $GLOBALS['JF_CAP'] = 1000;
    $GLOBALS['JF_NOVIEW'] = false; $GLOBALS['JF_JOFF'] = false; unset($GLOBALS['JF_ROWREF']);   // (jfpanel)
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
// a note with its file in the store, as an upload leaves it. (nocopy) $keepCopy true: with its second copy, as one from before files_release
function jf_stored(array $c, $bytes, $keepCopy = null, array $fc = array()) {
    if ($keepCopy === null) $keepCopy = jf_keep();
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
    // (jfbig) a download's part (Range, If-Range), a request's length: by request (a length set before the call stays)
    foreach (array('HTTP_RANGE', 'HTTP_IF_RANGE') as $sk) unset($_SERVER[$sk]);
    $srv = isset($setup['server']) ? $setup['server'] : array();
    foreach ($srv as $sk => $sv) $_SERVER[$sk] = $sv;
    $GLOBALS['JF_LOBWRITES'] = 0; $GLOBALS['JF_LOBWRITE_SIZES'] = array();
    $GLOBALS['currentUserKey'] = $user;
    $key = in_array($action, array('files_status', 'files_move', 'files_release'), true) ? 'files'
        : (in_array($action, array('files_deleted', 'file_restore', 'file_hold'), true) ? 'jfdel'
        : (in_array($action, array('files_zip', 'file_history'), true) ? 'jfpanel'
        : (in_array($action, array('files_settings', 'file_details', 'file_version'), true) ? 'jfdoc'   // (jfdoc)
        : (in_array($action, array('files_text_read', 'files_search', 'files_text_reset'), true) ? 'jftext'   // (jftext)
        : (in_array($action, array('upload_start', 'upload_piece', 'upload_cancel'), true) ? 'jfbig' : $action)))));   // (jfbig)
    $fn = eval('return function ($_JSON_BODY, $conn, $currentUserKey, $user_ouc, $isAdmin, $action) { ' . $BODIES[$key] . ' };');
    $GLOBALS['JF_FLAGS_NOW'] = array();
    ob_start(); $thrown = '';
    try { $fn(isset($setup['body']) ? $setup['body'] : null, 'conn', $user, '', !empty($setup['admin']), $action); }
    catch (JfExit $e) { } catch (Throwable $e) { $thrown = $e->getMessage(); }
    $out = ob_get_clean(); $GLOBALS['JF_FLAGS_NOW'] = null;
    if (function_exists('journalBigDropAll')) journalBigDropAll();   // (jfbig) the request's end: what it took of a file sent in pieces is dropped
    foreach ($srv as $sk => $sv) unset($_SERVER[$sk]);
    $open = $DB->open && $DB->dirty;   // (jftext) left open: a write not committed (a query after the commit leaves nothing open in Oracle)
    $DB->endRequest();
    $DB->fail = null; $DB->after = null; $DB->spoil = null;
    foreach ($GLOBALS['WARN'] as $w) $GLOBALS['ALLWARN'][$w] = true;
    $j = json_decode($out, true);
    return array('j' => is_array($j) ? $j : null, 'out' => $out, 'code' => $GLOBALS['CODE'], 'hdr' => implode("\n", $GLOBALS['HDR']), 'thrown' => $thrown,
                 'audit' => $GLOBALS['AUDIT'], 'logs' => $GLOBALS['LOGS'], 'card' => $GLOBALS['CARD'], 'left_open' => $open, 'warn' => $GLOBALS['WARN']);
}
function jf_aud($r, $action) { foreach ($r['audit'] as $a) if ($a['action'] === $action) return array('row' => $a, 'after' => json_decode((string)$a['after'], true)); return null; }
function jf_brief($r) { return json_encode(array('code' => $r['code'], 'j' => $r['j'], 'thrown' => $r['thrown'], 'out' => $r['j'] === null ? substr($r['out'], 0, 120) : '', 'warn' => array_slice($r['warn'], 0, 3))); }
$TMP = str_replace('/', DIRECTORY_SEPARATOR, (getenv('NT_OUT') ?: str_replace('\\', '/', sys_get_temp_dir()))) . DIRECTORY_SEPARATOR . 'tmp_' . getmypid();
@mkdir($TMP, 0777, true);
// (jftext) the maintenance flags (an upload asks for the files_text job) in this folder, never the server's; PHP's own log too
if (!isset($GLOBALS['config']) || !is_array($GLOBALS['config'])) $GLOBALS['config'] = array();
$GLOBALS['config']['maintenance_state_dir'] = $TMP;
$GLOBALS['config']['journal_upload_dir'] = $TMP;   // (jfbig) where files sent in pieces wait: this test's folder
$GLOBALS['config']['db_backup'] = array('dir' => $TMP . DIRECTORY_SEPARATOR . 'fhbk');   // (fhealth) the backup's file store the clean-up job counts: never the server's
ini_set('error_log', $TMP . DIRECTORY_SEPARATOR . 'php_error.log');
function jf_upload($bytes, $name = 'scan.pdf', array $post = array()) {
    $p = $GLOBALS['TMP'] . DIRECTORY_SEPARATOR . 'up' . mt_rand() . '.bin'; file_put_contents($p, $bytes);
    return array('post' => $post + array('report_id' => 'jj', 'note_text' => 'see the file'),
                 'files' => array('attachment' => array('name' => $name, 'type' => 'application/pdf', 'tmp_name' => $p, 'error' => UPLOAD_ERR_OK, 'size' => strlen($bytes))));
}
$BIG = jf_bytes(1300000, 'big');    // two 1 MB pieces
$SMALL = jf_bytes(70000, 'small');
$OTHER = jf_bytes(52000, 'other');


// files over 25 MB, sent in pieces (the suite's BG section)
function bg_start($user = 'kim', array $body = array(), array $more = array()) {
    return jf_run('upload_start', $user, $more + array('body' => $body + array('report_id' => 'jj', 'name' => 'big.pdf', 'size' => strlen($GLOBALS['BGB']))));
}
function bg_piece($tok, $i, $bytes, $user = 'kim', $sha = null) {
    $p = $GLOBALS['TMP'] . DIRECTORY_SEPARATOR . 'pc' . mt_rand() . '.bin'; file_put_contents($p, $bytes);
    $r = jf_run('upload_piece', $user, array('post' => array('token' => $tok, 'index' => (string)$i, 'sha256' => $sha === null ? hash('sha256', $bytes) : $sha),
        'files' => array('piece' => array('name' => 'piece', 'type' => 'application/octet-stream', 'tmp_name' => $p, 'error' => UPLOAD_ERR_OK, 'size' => strlen($bytes)))));
    @unlink($p);
    return $r;
}
// begun and its pieces sent - all, or the first $upto: array(token, the last answer)
function bg_send($bytes, $user = 'kim', $name = 'big.pdf', $upto = null) {
    $r = bg_start($user, array('name' => $name, 'size' => strlen($bytes)));
    $tok = isset($r['j']['token']) ? (string)$r['j']['token'] : '';
    $P = JOURNAL_BIG_PIECE_BYTES; $n = (int)ceil(strlen($bytes) / $P);
    for ($i = 0; $i < ($upto === null ? $n : $upto); $i++) {
        $x = bg_piece($tok, $i, substr($bytes, $i * $P, $P), $user);
        if (!isset($x['j']['status']) || $x['j']['status'] !== 'success') return array($tok, $x);
        $r = $x;
    }
    return array($tok, $r);
}
function bg_left() { $d = journalBigDir(); clearstatcache(); return $d === '' ? array('no folder') : array_values(array_diff((array)@scandir($d), array('.', '..'))); }
function bg_meta($tok) { clearstatcache(); $p = journalBigDir() . '/' . $tok . '.json'; return is_file($p) ? json_decode((string)file_get_contents($p), true) : null; }
function bg_part_size($tok) { clearstatcache(); $p = journalBigDir() . '/' . $tok . '.part'; return is_file($p) ? filesize($p) : -1; }
function bg_add($tok, $user = 'kim', array $post = array()) {
    return jf_run('add', $user, array('post' => $post + array('report_id' => 'jj', 'note_text' => 'the big scan', 'attach_upload' => $tok), 'files' => array()));
}
function bg_version($tok, $nid, $user = 'kim') {
    return jf_run('file_version', $user, array('post' => array('report_id' => 'jj', 'note_id' => (string)$nid, 'attach_upload' => $tok), 'files' => array()));
}
