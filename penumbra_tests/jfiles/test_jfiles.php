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
    echo ($ok ? 'PASS ' : 'FAIL ') . $id . ($ok || $detail === '' ? '' : '   ' . (is_string($detail) ? $detail : json_encode($detail))) . "\n";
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
    function commit() { if (!empty($GLOBALS['JF_COMMIT_FAIL'])) return false; if ($this->open) { $this->db->commit(); $this->open = false; } $this->dirty = false; $this->commits++; return true; }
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
function oci_num_rows($s) { return $s->rows; }
function oci_free_statement($s) { return true; }
function oci_error($x = null) { return ($x instanceof JfStmt && $x->err !== null) ? array('code' => 0, 'message' => $x->err) : array('code' => 0, 'message' => ''); }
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
function journalReportStateFlags($r) {   // (jfdoc) on / enc / encOn by switch (JF_FLAGS)
    $f = isset($GLOBALS['JF_FLAGS']) ? $GLOBALS['JF_FLAGS'] : array();
    return array('on' => array_key_exists('on', $f) ? (bool)$f['on'] : true, 'enc' => !empty($f['enc']), 'encOn' => array_key_exists('encOn', $f) ? $f['encOn'] : null,
        'shared' => !empty($GLOBALS['JF_SHARED']), 'toggles' => array(), 'labels' => array(), 'keyCols' => array('ID'));
}
function journalAuthorCapRefusal($r, $u, $a, $n) { return $GLOBALS['JF_ACAP'] ?? null; }
function journalPrivateCapRefusal($rid, $uid, $adding = 1) { return $GLOBALS['JF_PCAP'] ?? null; }
function journalNoteCap($r) { return isset($GLOBALS['JF_CAP']) ? (int)$GLOBALS['JF_CAP'] : 1000; }
// (fsweep) the report's key columns, by switch: JF_KEYCOLS names them, and the build's own filing (journal_export.php) runs on the bench's tables
function journalFilingHold($r) { return (!isset($GLOBALS['JF_KEYCOLS']) || journalFilingLock(100, $GLOBALS['JF_KEYCOLS'])) ? null : 'The report\'s key columns changed just now. Reload the page, then try again.'; }
function journalEnsureFiledFor($r, $x = null) { return isset($GLOBALS['JF_KEYCOLS']) ? journalEnsureFiled(100, $GLOBALS['JF_KEYCOLS'], $x, true) : 'ok'; }
function journalIsMissingTableError($m) { return strpos((string)$m, 'ORA-00942') !== false; }
function journalRowKeyIsFiledForm($k) { return defined('JOURNAL_PARK_OPEN') && strpos((string)$k, JOURNAL_PARK_OPEN) === 0; }
function journalValidPivotKey($k) { return true; }
function journalValidChartKey($k) { return true; }
function journalWriteKeyRefusal($r, $d) { return null; }
function journalSharedConflict($now, $msg) { $GLOBALS['CONFLICT'] = $msg; throw new JfExit(); }
function journalResolveMentionAccess($c, $r, $uids) {   // (jfdoc) by switch: JF_ACCESS uid => bool
    if (!isset($GLOBALS['JF_ACCESS'])) return array();
    $o = array(); foreach ((array)$uids as $u) $o[$u] = array('authorized' => !empty($GLOBALS['JF_ACCESS'][$u]), 'ouc' => '', 'name' => '');
    return $o;
}
function journalTargetCanOpenJournal($r, $u) { return !isset($GLOBALS['JF_OPEN']) || !empty($GLOBALS['JF_OPEN'][$u]); }   // (jfdoc) by switch
function journalSendMentionEmail() { return true; }
function journalSendReplyEmail() { return true; }
function journalMentionMailTake($uid, $want) { return $want; }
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
    'journalAttachTextExts', 'journalBytesAreText', 'journalOleHasStream', 'journalAttachRefusal', 'journalNotesHold', 'journalNoteThreadPrivate',
    // (jfkinds) emails, HEIC photos, TIFF scans
    'journalAttachNewKind', 'journalMailHead',
    'journalFilesRulesHold', 'journalCopyKeySig', 'journalRestoreRowKey', 'journalKeptVersions', 'journalThreadKeptHide', 'journalAuditWhole', 'journalKeepSay', 'journalKeepOverSel', 'journalKeepOverSet', 'journalKeepNext', 'journalDocTypeRenames', 'journalFilesSeen', 'journalDocTypesAs', 'journalDocTypesApply', 'journalAttachOfficeOther');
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
foreach (array('add', 'attachment', 'delete', 'wipe_notes') as $ac) $BODIES[$ac] = jf_lift($MJ, "if (\$action === '$ac') {", false);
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
if ($missing) { echo "PASS: $PASS   FAIL: $FAIL\nRESULT: RED\n"; return; }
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
    $DB->db->exec('CREATE TABLE PENUMBRA_JOURNAL_TOGGLE (REPORT_ID NUMERIC, ROW_KEY TEXT, TOGGLE_KEY TEXT, STATE NUMERIC, UPDATED_BY TEXT, UPDATED_AT TEXT, ROW_SNAPSHOT TEXT)');
    $DB->db->createFunction('LENGTHB', function ($v) { return $v === null ? null : strlen($v); }, 1);
    unset($GLOBALS['JF_KEYCOLS']);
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
    ob_start(); $thrown = '';
    try { $fn(isset($setup['body']) ? $setup['body'] : null, 'conn', $user, '', !empty($setup['admin']), $action); }
    catch (JfExit $e) { } catch (Throwable $e) { $thrown = $e->getMessage(); }
    $out = ob_get_clean();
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
$TMP = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'jfiles_' . getmypid();
@mkdir($TMP);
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

// ============================================================================================ D: the DDL
$Q = journalInstallStatements(true, true);
$fk = array_values(array_filter(array_keys($Q), function ($k) { return strpos($k, 'files_') === 0 || strpos($k, 'journal_fileid_') === 0; }));
A('D-keys', !array_diff(array('files_table', 'files_report_index', 'files_sha_index', 'files_version_index', 'files_source_index',
    'journal_fileid_alter', 'journal_fileid_index', 'files_grant', 'files_text_alter'), $fk), json_encode($fk));   // (jftext) the words' columns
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
A('D-standin-takes-it', count($made) === 8 && (int)$DB->one("SELECT COUNT(*) AS N FROM ALL_TAB_COLUMNS WHERE TABLE_NAME = 'PENUMBRA_FILES'")['N'] === 33   // (jftext) +4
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
A('U-note-copy', $n && $n['ATTACH_DATA'] === (jf_keep() ? $BIG : null));   // (nocopy) as the build is set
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

jf_reset(true); $GLOBALS['JF_KEEP'] = true;   // (nocopy) the switch on: both places
$r = jf_run('add', 'kim', jf_upload($SMALL));
$n = $DB->one('SELECT * FROM PENUMBRA_JOURNAL'); $f = $n ? jf_row('PENUMBRA_FILES', $n['ATTACH_FILE_ID']) : null;
A('U-note-keeps-copy', $r['j']['status'] === 'success' && $n && $n['ATTACH_DATA'] === $SMALL && $f && $f['FILE_DATA'] === $SMALL, jf_brief($r));

jf_reset(true); $GLOBALS['JF_KEEP'] = true;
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
list($nid, $fid) = jf_stored(array(), $BIG, true);   // (nocopy) from here: notes that still have their second copy
$bad = $BIG; $bad[700000] = chr(ord($bad[700000]) ^ 4); $DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array($bad, $fid));
$r = jf_get($nid); $a = jf_aud($r, 'JOURNAL_FILE');
A('G-store-damaged-note-copy', $r['code'] === 200 && $r['out'] === $BIG && $a && $a['after']['from'] === 'note_copy' && !isset($a['after']['file_id']), jf_brief($r));
A('G-store-damaged-logged', (bool)preg_grep('/file store row ' . $fid . '\b.*SHA-256|SHA-256.*file store row ' . $fid . '\b|file store row ' . $fid . ' was not right/', $r['logs']), json_encode($r['logs']));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL, true); $DB->x('DELETE FROM PENUMBRA_FILES WHERE ID = ?', array($fid));
$r = jf_get($nid); $a = jf_aud($r, 'JOURNAL_FILE');
A('G-store-row-gone-note-copy', $r['code'] === 200 && $r['out'] === $SMALL && $a && $a['after']['from'] === 'note_copy', jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL, true); $DB->x('UPDATE PENUMBRA_FILES SET DELETED_AT = ? WHERE ID = ?', array('2026-12-19 09:00:00.000000', $fid));
$r = jf_get($nid);
A('G-store-row-marked-note-copy', $r['code'] === 200 && $r['out'] === $SMALL, jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL, true); $DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array(substr($SMALL, 0, 5000), $fid));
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

// (nocopy) the same two with no second copy: refused, never a part of the file
jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL, false); $DB->x('UPDATE PENUMBRA_FILES SET DELETED_AT = ? WHERE ID = ?', array('2026-12-19 09:00:00.000000', $fid));
$r = jf_get($nid);
A('G-marked-no-copy', $r['code'] === 500 && isset($r['j']['missing']) && $r['card'][1] === 'This file is missing', jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL, false); $DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array(substr($SMALL, 0, 5000), $fid));
$r = jf_get($nid);
A('G-short-no-copy', $r['code'] === 500 && $r['j'] && $r['j']['status'] === 'error' && strpos($r['out'], substr($SMALL, 0, 200)) === false && !jf_aud($r, 'JOURNAL_FILE'), jf_brief($r));

jf_reset(true);
$nid = jf_note(array('FILE' => $SMALL));   // stored before the store, not moved yet
$r = jf_get($nid); $a = jf_aud($r, 'JOURNAL_FILE');
A('G-not-moved-yet', $r['code'] === 200 && $r['out'] === $SMALL && $a && !isset($a['after']['from']) && !isset($a['after']['file_id']), jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array(), $SMALL, true);
jf_dict(false); $DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array('nope', $fid));
$r = jf_get($nid);
A('G-off-reads-note', $r['code'] === 200 && $r['out'] === $SMALL, jf_brief($r));

jf_reset(true);
list($nid, $fid) = jf_stored(array('ATTACH_SHA256' => null), $SMALL, true);   // a note from before attsha: the store's own checksum decides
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
list($nid, $fid) = jf_stored(array('IS_PRIVATE' => 1), $SMALL, null, array('HOLD_AT' => '2026-12-18 08:00:00.000000', 'HOLD_BY' => 'adm', 'HOLD_REASON' => 'case'));
$r = jf_del($nid); $f = jf_row('PENUMBRA_FILES', $fid);
$mk = $f ? json_decode((string)$f['NOTE_COPY'], true) : null;   // (jfdel) a mark that says only that it was a private thread's
A('X-private-held-stays', $f && $f['DELETED_AT'] !== null && $mk === array('private' => 1, 'ID' => $nid, 'deleted_as' => 'note') && $f['FILE_DATA'] === $SMALL, $f ? json_encode(array_diff_key($f, array('FILE_DATA' => 1))) : 'gone');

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
list($v2, $fb) = jf_stored(array('NOTE_TEXT' => 'holds v2'), $OTHER, null, array('VERSION_OF' => $fa, 'VERSION_NO' => 2));   // ... its second, pointed at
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
list($n2, $f2) = jf_stored(array(), $OTHER, null, array('HOLD_AT' => '2026-12-18 08:00:00.000000', 'HOLD_BY' => 'adm'));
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
A('S-moved', $n === 1 && $rep && (int)$rep['ATTACH_FILE_ID'] === $fid && $rep['ATTACH_DATA'] === (jf_keep() ? $SMALL : null) && $rep['ATTACH_SHA256'] === hash('sha256', $SMALL) && $rep['CREATED_BY'] === 'kim',
    json_encode(array($n, $rep ? array_diff_key($rep, array('ATTACH_DATA' => 1)) : null)));
A('S-original-cleared', $orig && $orig['ATTACH_FILE_ID'] === null && $orig['ATTACH_NAME'] === null && $orig['ATTACH_DATA'] === null && $orig['NOTE_TEXT'] === 'zed rewrote');
A('S-file-live', jf_row('PENUMBRA_FILES', $fid)['DELETED_AT'] === null);
$r = jf_get($rep['ID']); $a = jf_aud($r, 'JOURNAL_FILE');
A('S-reply-downloads-from-store', $r['code'] === 200 && $r['out'] === $SMALL && $a && (int)$a['after']['file_id'] === $fid, jf_brief($r));
$r = jf_del((int)$rep['ID']);
A('S-reply-deleted-file-kept', jf_row('PENUMBRA_FILES', $fid)['DELETED_AT'] !== null, jf_brief($r));

jf_reset(true);   // (nocopy) a note that still has its second copy: that goes with its file
list($nid, $fid) = jf_stored(array('NOTE_TEXT' => 'kim wrote'), $SMALL, true);
$n = journalUpdateNoteText($nid, 100, 'zed rewrote', '', 'kim wrote', array('zed', 'Zed Roe'), array('kim', 'Kim Doe'));
$DB->endRequest();
$rep = $DB->one('SELECT * FROM PENUMBRA_JOURNAL WHERE PARENT_ID = ?', array($nid)); $orig = jf_row('PENUMBRA_JOURNAL', $nid);
A('S-moved-with-copy', $n === 1 && $rep && (int)$rep['ATTACH_FILE_ID'] === $fid && $rep['ATTACH_DATA'] === $SMALL && $orig && $orig['ATTACH_DATA'] === null && $orig['ATTACH_FILE_ID'] === null);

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
// (nocopy) notes from before the switch went off, each with its second copy
jf_reset(true); $GLOBALS['JF_KEEP'] = true;
list($n1, $f1) = jf_stored(array(), $SMALL, true); list($n2, $f2) = jf_stored(array(), $OTHER, true);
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
// (nocopy) which copies it takes: only one the store has whole. A note whose file is not in the store keeps its only copy
jf_reset(true); $GLOBALS['JF_KEEP'] = false;
$n0 = jf_note(array('FILE' => $SMALL));                                            // not in the store
list($n1, $f1) = jf_stored(array(), $SMALL, true); list($n2, $f2) = jf_stored(array(), $OTHER, true); list($n3, $f3) = jf_stored(array(), $BIG, true);
list($n4, $f4) = jf_stored(array(), $SMALL, true); list($n5, $f5) = jf_stored(array(), $SMALL, true); list($n6, $f6) = jf_stored(array(), $OTHER, false);
$DB->x('UPDATE PENUMBRA_FILES SET DELETED_AT = ? WHERE ID = ?', array('2026-12-19 09:00:00.000000', $f4));   // its store row marked deleted
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_SHA256 = NULL WHERE ID = ?', array($n5));                          // no checksum to check it against
$r = jf_files('files_release', array(), false); $g = jf_files('files_release', array(), true, 'GET');
A('L-admin-post-only', $r['code'] === 403 && $g['code'] === 403 && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL WHERE ATTACH_DATA IS NOT NULL') === 6, jf_brief($r) . jf_brief($g));
$r = jf_files('files_release', array('limit' => 1));
A('L-limit', count($r['j']['released']) === 1 && (int)$r['j']['released'][0]['note_id'] === $n1 && (int)$r['j']['left'] === 4 && (int)$r['j']['bytes'] === strlen($SMALL), jf_brief($r));
$r = jf_files('files_release'); $rel = array_map('intval', array_column($r['j']['released'], 'note_id')); $kept = array_column($r['j']['kept'], 'why', 'note_id');
A('L-rest', $rel === array($n2, $n3) && array_map('intval', array_keys($kept)) === array($n4, $n5) && (int)$r['j']['left'] === 2 && (int)$r['j']['bytes'] === strlen($OTHER) + strlen($BIG), jf_brief($r));
A('L-marked-kept', isset($kept[$n4]) && strpos($kept[$n4], 'did not read back whole') !== false && jf_row('PENUMBRA_JOURNAL', $n4)['ATTACH_DATA'] === $SMALL, json_encode($kept));
A('L-no-checksum-kept', isset($kept[$n5]) && strpos($kept[$n5], 'no size or checksum') !== false && jf_row('PENUMBRA_JOURNAL', $n5)['ATTACH_DATA'] === $SMALL, json_encode($kept));
A('L-only-copy-kept', jf_row('PENUMBRA_JOURNAL', $n0)['ATTACH_DATA'] === $SMALL && jf_get($n0)['out'] === $SMALL);
$same = true;
foreach (array(array($n1, $f1, $SMALL), array($n2, $f2, $OTHER), array($n3, $f3, $BIG), array($n6, $f6, $OTHER)) as $x) {
    $w = jf_row('PENUMBRA_JOURNAL', $x[0]); $f = jf_row('PENUMBRA_FILES', $x[1]);
    if ($w['ATTACH_DATA'] !== null || (int)$w['ATTACH_FILE_ID'] !== $x[1] || $w['ATTACH_NAME'] !== 'scan.pdf' || (int)$w['ATTACH_SIZE'] !== strlen($x[2]) || $w['ATTACH_SHA256'] !== hash('sha256', $x[2])
        || $f['FILE_DATA'] !== $x[2] || $f['DELETED_AT'] !== null || jf_get($x[0])['out'] !== $x[2]) $same = false;
}
A('L-rest-untouched', $same);
$r = jf_files('files_release');
A('L-again-nothing', $r['j']['released'] === array() && count($r['j']['kept']) === 2 && (int)$r['j']['left'] === 2, jf_brief($r));

// ============================================================================================ Q: files_status
jf_reset(true);
list($n1, $f1) = jf_stored(array(), $SMALL, true);   // (nocopy) one that still has its second copy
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
list($n2, $f2) = jf_stored(array(), $OTHER, null, array('HOLD_AT' => '2026-12-18 08:00:00.000000'));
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

// ============================================================================================ F: Deleted files - the list and restore (jfdel)
function jf_fd($user, $admin = false) { return jf_run('files_deleted', $user, array('get' => array('report_id' => 'jj'), 'method' => 'GET', 'admin' => $admin)); }
function jf_rs($fid, $user = 'kim', $admin = false) { return jf_run('file_restore', $user, array('body' => array('report_id' => 'jj', 'file_id' => $fid), 'admin' => $admin)); }
function jf_hold(array $body, $user = 'adm', $admin = true) { return jf_run('file_hold', $user, array('body' => $body + array('report_id' => 'jj'), 'admin' => $admin)); }
function jf_kget($fid, $user = 'kim', $admin = false) { return jf_run('attachment', $user, array('get' => array('file_id' => (string)$fid), 'method' => 'GET', 'admin' => $admin)); }
function jf_ids($r) { $o = array(); if ($r['j'] && isset($r['j']['data'])) foreach ($r['j']['data'] as $d) $o[] = (int)$d['file_id']; sort($o); return $o; }
function jf_item($r, $fid) { if ($r['j'] && isset($r['j']['data'])) foreach ($r['j']['data'] as $d) if ((int)$d['file_id'] === (int)$fid) return $d; return null; }
function jf_rep() { return array('ID' => 100, 'SHORT_ID' => 'jj', 'OWNER_ID' => 'owner'); }
// the journal list's count is the Files tab's, for whoever asks
function jf_count_is_list($user, $admin = false) {
    $pi = journalFilesPanelInfo(jf_rep(), $user, $admin); $GLOBALS['DB']->endRequest();
    $r = jf_fd($user, $admin);
    return $pi !== null && (int)$pi['deleted'] === count(jf_ids($r));
}

jf_reset(true);
list($nid, $fid) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'K1', 'NOTE_TEXT' => 'row note', 'ROW_SNAPSHOT' => '{"A":"1"}', 'RESOLVED' => 1, 'MENTIONS' => 'zed',
    'CREATED_AT' => '2026-12-01 09:30:15.123456'), $SMALL);
$r = jf_del($nid);
$cp = json_decode((string)jf_row('PENUMBRA_FILES', $fid)['NOTE_COPY'], true);
A('F-copy-whole', $r['j']['status'] === 'success' && $cp && $cp['ROW_SNAPSHOT'] === '{"A":"1"}' && (int)$cp['RESOLVED'] === 1 && $cp['MENTIONS'] === 'zed'
    && $cp['CREATED_AT'] === '2026-12-01 09:30:15', json_encode($cp));
A('F-delete-says-kept', $r['j']['message'] === "Note deleted. Its file is kept in Deleted files for 30 days, on the journal's Files tab." && (int)$r['j']['files_kept'] === 1, jf_brief($r));
$r = jf_fd('kim'); $it = jf_item($r, $fid);
A('F-list-author', $r['j']['ready'] === true && (int)$r['j']['kept_days'] === 30 && $it && $it['name'] === 'scan.pdf' && $it['can_download'] && $it['can_restore']
    && (int)$it['note']['id'] === $nid && $it['note']['text'] === 'row note' && $it['note']['scope'] === 'row' && $it['deleted_by'] === 'kim' && $it['held'] === false
    && !isset($it['hold']) && $it['kept_until'] === date('Y-m-d', strtotime($it['deleted_at']) + 30 * 86400) && $r['j']['can_hold'] === false && !isset($r['j']['hold'])
    && (int)$it['together'] === 0 && $it['private'] === false && $it['no_note'] === false, jf_brief($r));
$r = jf_fd('zed');
A('F-list-stranger', $r['j']['status'] === 'success' && jf_ids($r) === array(), jf_brief($r));
$r = jf_fd('owner'); $it = jf_item($r, $fid);
A('F-list-editor', $it && $it['can_restore'], jf_brief($r));
$r = jf_fd('adm', true);
A('F-list-admin', jf_item($r, $fid) && $r['j']['can_hold'] === true && isset($r['j']['hold']) && $r['j']['hold']['report'] === null && (int)$r['j']['hold']['deleted'] === 1
    && (int)$r['j']['hold']['files'] === 1, jf_brief($r));
A('F-count-is-list', jf_count_is_list('kim') && jf_count_is_list('zed') && jf_count_is_list('owner') && jf_count_is_list('adm', true));
A('F-list-writes-nothing', jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES WHERE DELETED_AT IS NOT NULL') === 1 && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0);
$r = jf_rs($fid, 'kim'); $n = jf_row('PENUMBRA_JOURNAL', $nid); $f = jf_row('PENUMBRA_FILES', $fid); $a = jf_aud($r, 'JOURNAL_RESTORE');
A('F-restore-answer', $r['j']['status'] === 'success' && count($r['j']['restored']) === 1 && (int)$r['j']['restored'][0]['note_id'] === $nid
    && $r['j']['restored'][0]['own_id'] === true && $r['j']['message'] === 'Restored "scan.pdf" with its note.', jf_brief($r));
A('F-restore-note', $n && $n['NOTE_TEXT'] === 'row note' && $n['SCOPE'] === 'row' && $n['ROW_KEY'] === 'K1' && $n['ROW_SNAPSHOT'] === '{"A":"1"}' && (int)$n['RESOLVED'] === 1
    && $n['MENTIONS'] === 'zed' && $n['CREATED_BY'] === 'kim' && $n['AUTHOR_NAME'] === 'Kim Doe' && substr($n['CREATED_AT'], 0, 19) === '2026-12-01 09:30:15'
    && $n['PARENT_ID'] === null && (int)$n['IS_PRIVATE'] === 0, $n ? json_encode(array_diff_key($n, array('ATTACH_DATA' => 1))) : 'no note');
A('F-restore-file', $n && (int)$n['ATTACH_FILE_ID'] === $fid && $n['ATTACH_DATA'] === (jf_keep() ? $SMALL : null) && $n['ATTACH_SHA256'] === hash('sha256', $SMALL) && (int)$n['ATTACH_SIZE'] === strlen($SMALL)
    && $n['ATTACH_NAME'] === 'scan.pdf' && $n['ATTACH_MIME'] === 'application/pdf' && $f['DELETED_AT'] === null && $f['DELETED_BY'] === null && $f['NOTE_COPY'] === null,
    $f ? json_encode(array_diff_key($f, array('FILE_DATA' => 1))) : 'gone');
A('F-restore-audit', $a && (int)$a['row']['rid'] === 100 && (int)$a['after']['files'][0]['note_id'] === $nid && strpos($a['row']['msg'], 'Restored journal note #' . $nid . ' with its file "scan.pdf"') === 0,
    $a ? json_encode($a['row']) : json_encode(array_column($r['audit'], 'action')));
A('F-restore-committed', !$r['left_open'] && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1 && !$r['thrown'], jf_brief($r));
$r = jf_get($nid);
A('F-restored-downloads', $r['code'] === 200 && $r['out'] === $SMALL, jf_brief($r));
$r = jf_rs($fid, 'kim');
A('F-restore-twice-gone', $r['code'] === 404 && $r['j']['code'] === 'gone', jf_brief($r));
$r = jf_run('file_restore', 'kim', array('body' => array('report_id' => 'jj', 'file_id' => $fid), 'method' => 'GET'));
A('F-get-refused', $r['code'] === 405, jf_brief($r));
$r = jf_del($nid);
A('F-deleted-again-kept-again', $r['j']['status'] === 'success' && jf_row('PENUMBRA_FILES', $fid)['DELETED_AT'] !== null && jf_ids(jf_fd('kim')) === array($fid), jf_brief($r));

// a thread deleted at once comes back at once, its first note first; a text-only reply is not kept
jf_reset(true);
list($root, $f1) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'K2', 'NOTE_TEXT' => 'root'), $SMALL);
list($rep, $f2) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'K2', 'NOTE_TEXT' => '', 'PARENT_ID' => $root, 'CREATED_BY' => 'zed'), $OTHER);
$rep2 = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => 'K2', 'NOTE_TEXT' => 'text only', 'PARENT_ID' => $root, 'CREATED_BY' => 'zed'));
$r = jf_del($root, 'adm', array('reply_ids' => array($rep, $rep2)), true);
A('F-thread-delete-says-kept', $r['j']['message'] === "Deleted the note and its 2 replies. Its 2 files are kept in Deleted files for 30 days, on the journal's Files tab." && (int)$r['j']['files_kept'] === 2, jf_brief($r));
$r = jf_fd('adm', true); $i1 = jf_item($r, $f1); $i2 = jf_item($r, $f2);
A('F-thread-listed', $i1 && $i2 && (int)$i1['together'] === 1 && (int)$i2['together'] === 1 && $i2['note']['reply'] === true && $i1['note']['deleted_as'] === 'thread'
    && $i2['uploaded_by'] === 'zed', jf_brief($r));
$r = jf_fd('zed'); $i2 = jf_item($r, $f2);
A('F-thread-uploader-sees-own', jf_ids($r) === array($f2) && $i2['can_download'] && !$i2['can_restore'] && (int)$i2['together'] === 0, jf_brief($r));
A('F-thread-count-is-list', jf_count_is_list('zed') && jf_count_is_list('kim') && jf_count_is_list('adm', true));
$r = jf_rs($f2, 'adm', true);
$nr = jf_row('PENUMBRA_JOURNAL', $root); $np = jf_row('PENUMBRA_JOURNAL', $rep);
A('F-thread-back', $r['j']['status'] === 'success' && count($r['j']['restored']) === 2 && (int)$r['j']['restored'][0]['file_id'] === $f1 && $nr && $np
    && $nr['PARENT_ID'] === null && (int)$np['PARENT_ID'] === $root && $np['NOTE_TEXT'] === '' && $np['CREATED_BY'] === 'zed' && $np['ROW_KEY'] === 'K2'
    && strpos($r['j']['message'], 'Restored 2 files with their notes. Notes without a file are not kept.') === 0, jf_brief($r));
A('F-thread-text-reply-not-kept', jf_row('PENUMBRA_JOURNAL', $rep2) === null && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES WHERE DELETED_AT IS NOT NULL') === 0);
$a = jf_aud($r, 'JOURNAL_RESTORE');
A('F-thread-audit', $a && count($a['after']['files']) === 2 && strpos($a['row']['msg'], 'Restored 2 journal notes with their files') === 0, $a ? json_encode($a['row']) : 'none');

// a reply whose thread's first note had no file: back as a note of its own, in its place
jf_reset(true);
$root = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => 'K3', 'NOTE_TEXT' => 'root, no file'));
list($rep, $f2) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'K3', 'NOTE_TEXT' => 'the file', 'PARENT_ID' => $root), $OTHER);
jf_del($root, 'kim', array('reply_ids' => array($rep)));
$r = jf_rs($f2, 'kim'); $np = jf_row('PENUMBRA_JOURNAL', $rep);
A('F-reply-alone', $r['j']['status'] === 'success' && $np && $np['PARENT_ID'] === null && $np['SCOPE'] === 'row' && $np['ROW_KEY'] === 'K3' && $r['j']['restored'][0]['alone'] === true
    && strpos($r['j']['message'], 'The note it replied to is gone, so it is a note of its own now.') !== false, jf_brief($r));

// a reply deleted by itself goes back under its thread's first note
jf_reset(true);
$root = jf_note(array('NOTE_TEXT' => 'root stays'));
list($rep, $f2) = jf_stored(array('NOTE_TEXT' => 'a reply', 'PARENT_ID' => $root), $OTHER);
jf_del($rep, 'kim');
$cp = json_decode((string)jf_row('PENUMBRA_FILES', $f2)['NOTE_COPY'], true);
$r = jf_rs($f2, 'kim'); $np = jf_row('PENUMBRA_JOURNAL', $rep);
A('F-reply-back-under', $cp['deleted_as'] === 'note' && $r['j']['status'] === 'success' && $np && (int)$np['PARENT_ID'] === $root && $r['j']['restored'][0]['alone'] === false, jf_brief($r));

// ...never into a thread that has turned private since (2026-12-23, fsweep: nor as a note of its own, which showed a private thread's file to everyone)
jf_reset(true);
$root = jf_note(array('NOTE_TEXT' => 'root'));
list($rep, $f2) = jf_stored(array('NOTE_TEXT' => 'a reply', 'PARENT_ID' => $root), $OTHER);
jf_del($rep, 'kim');
$DB->x('UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 1 WHERE ID = ?', array($root));
$r = jf_rs($f2, 'kim'); $np = jf_row('PENUMBRA_JOURNAL', $rep);
A('F-reply-not-into-private', $r['code'] === 409 && $r['j']['code'] === 'no_restore' && !$np && jf_row('PENUMBRA_FILES', $f2)['DELETED_AT'] !== null && !$r['left_open'], jf_brief($r));

// a Shared note's file: back under the row's Shared note as it is now
jf_reset(true);
$s1 = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => 'K7', 'NOTE_TEXT' => 'shared one'));
list($rep, $f2) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'K7', 'NOTE_TEXT' => '', 'PARENT_ID' => $s1), $OTHER);
jf_del($rep, 'kim');
$DB->x('DELETE FROM PENUMBRA_JOURNAL WHERE ID = ?', array($s1));   // the Shared note cleared since
$s2 = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => 'K7', 'NOTE_TEXT' => 'shared two'));
$GLOBALS['JF_SHARED'] = true;
$r = jf_rs($f2, 'kim'); $np = jf_row('PENUMBRA_JOURNAL', $rep);
A('F-shared-under-the-rows-note', $r['j']['status'] === 'success' && $np && (int)$np['PARENT_ID'] === $s2 && $r['j']['restored'][0]['alone'] === false, jf_brief($r));

// its ID taken: a new one
jf_reset(true);
list($nid, $fid) = jf_stored(array('NOTE_TEXT' => 'mine'), $SMALL);
jf_del($nid, 'kim');
$DB->x("INSERT INTO PENUMBRA_JOURNAL (ID, REPORT_ID, NOTE_TEXT, CREATED_BY) VALUES (?, 300, 'another report took the ID', 'x')", array($nid));
$r = jf_rs($fid, 'kim'); $new = ($r['j'] && isset($r['j']['restored'][0])) ? (int)$r['j']['restored'][0]['note_id'] : 0;
A('F-id-taken-new-id', $r['j']['status'] === 'success' && $new > 0 && $new !== $nid && $r['j']['restored'][0]['own_id'] === false && jf_row('PENUMBRA_JOURNAL', $new)['NOTE_TEXT'] === 'mine'
    && jf_row('PENUMBRA_JOURNAL', $nid)['NOTE_TEXT'] === 'another report took the ID' && !preg_grep('/could not have its own ID back/', $r['logs']), jf_brief($r));

// its own ID refused by the database: once more with a new one, in the same transaction
jf_reset(true);
list($nid, $fid) = jf_stored(array('NOTE_TEXT' => 'mine'), $SMALL);
jf_del($nid, 'kim');
$DB->fail = function ($sql) { return stripos($sql, 'INSERT INTO PENUMBRA_JOURNAL (ID,') !== false; };
$r = jf_rs($fid, 'kim'); $new = ($r['j'] && isset($r['j']['restored'][0])) ? (int)$r['j']['restored'][0]['note_id'] : 0;
A('F-own-id-refused-new-id', $r['j']['status'] === 'success' && $new > 0 && $new !== $nid && $r['j']['restored'][0]['own_id'] === false
    && (bool)preg_grep('/could not have its own ID back/', $r['logs']) && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1, jf_brief($r));

// a failure part way: nothing changed
jf_reset(true);
list($nid, $fid) = jf_stored(array('NOTE_TEXT' => 'mine'), $SMALL);
jf_del($nid, 'kim');
$DB->fail = function ($sql) { return stripos($sql, 'SET DELETED_AT = NULL') !== false; };
$r = jf_rs($fid, 'kim'); $f = jf_row('PENUMBRA_FILES', $fid);
A('F-restore-fails-nothing-changed', $r['code'] === 500 && $r['j']['message'] === 'The file could not be restored. Nothing was changed: try again.' && jf_row('PENUMBRA_JOURNAL', $nid) === null
    && $f['DELETED_AT'] !== null && $f['NOTE_COPY'] !== null && !jf_aud($r, 'JOURNAL_RESTORE') && (bool)preg_grep('/file_restore of file ' . $fid . '/', $r['logs']), jf_brief($r));
jf_reset(true);
list($nid, $fid) = jf_stored(array('NOTE_TEXT' => 'mine'), $SMALL);
jf_del($nid, 'kim');
$GLOBALS['JF_TEMP_FAIL'] = true;
$r = jf_rs($fid, 'kim'); $GLOBALS['JF_TEMP_FAIL'] = false;
A('F-restore-clob-fails', $r['code'] === 500 && jf_row('PENUMBRA_JOURNAL', $nid) === null && jf_row('PENUMBRA_FILES', $fid)['DELETED_AT'] !== null, jf_brief($r));

// removed meanwhile (the clean-up, or another restore)
jf_reset(true);
list($nid, $fid) = jf_stored(array('NOTE_TEXT' => 'mine'), $SMALL);
jf_del($nid, 'kim');
$DB->after = function ($sql, $db) use ($fid) { if (stripos($sql, 'SELECT COUNT(*) AS CNT FROM PENUMBRA_JOURNAL') !== false) $db->db->exec('UPDATE PENUMBRA_FILES SET DELETED_AT = NULL WHERE ID = ' . (int)$fid); };
$r = jf_rs($fid, 'kim');
A('F-gone-meanwhile', $r['code'] === 404 && $r['j']['code'] === 'gone' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0, jf_brief($r));
// (2026-12-23, fsweep) ...or later still, after the reading under the report's row: the clean-up takes the file's row alone. The file itself: gone.
// Another of its thread: the rest still come back.
$late = function ($gone) { $GLOBALS['DB']->fail = function ($sql) use ($gone) {
    if (strpos($sql, 'SELECT ID FROM PENUMBRA_FILES WHERE ID = :fid AND REPORT_ID = :rid AND DELETED_AT IS NOT NULL FOR UPDATE') === 0) $GLOBALS['DB']->db->exec('DELETE FROM PENUMBRA_FILES WHERE ID = ' . (int)$gone);
    return false; }; };
jf_reset(true); list($nid, $fid) = jf_stored(array('NOTE_TEXT' => 'mine'), $SMALL); jf_del($nid, 'kim');
$late($fid); $r = jf_rs($fid, 'kim'); $DB->fail = null;
A('FS-restore-cleaned-now', $r['code'] === 404 && $r['j']['code'] === 'gone' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0, jf_brief($r));
jf_reset(true); list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'root'), $SMALL); list($n2, $f2) = jf_stored(array('NOTE_TEXT' => 'reply', 'PARENT_ID' => $n1), $SMALL);
$d = jf_del($n1, 'kim', array('reply_ids' => array($n2)));
$late($f2); $r = jf_rs($f1, 'kim'); $DB->fail = null;
A('FS-restore-cleaned-other', (int)$d['j']['files_kept'] === 2 && $r['code'] === 200 && count($r['j']['restored']) === 1 && $r['j']['restored'][0]['file_id'] === $f1 && jf_row('PENUMBRA_JOURNAL', $n1) !== null
    && jf_row('PENUMBRA_JOURNAL', $n2) === null && jf_row('PENUMBRA_FILES', $f1)['DELETED_AT'] === null, jf_brief($d) . jf_brief($r));

// the report's cap on notes
jf_reset(true); $GLOBALS['JF_CAP'] = 1;
list($nid, $fid) = jf_stored(array('NOTE_TEXT' => 'mine'), $SMALL);
jf_del($nid, 'kim');
jf_note(array('NOTE_TEXT' => 'fills the cap'));
$r = jf_rs($fid, 'kim');
A('F-cap', $r['code'] === 409 && $r['j']['code'] === 'full' && jf_row('PENUMBRA_FILES', $fid)['DELETED_AT'] !== null && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1, jf_brief($r));
jf_note(array('NOTE_TEXT' => 'a private one does not count', 'IS_PRIVATE' => 1));
$DB->x("DELETE FROM PENUMBRA_JOURNAL WHERE NOTE_TEXT = 'fills the cap'");
$r = jf_rs($fid, 'kim');
A('F-cap-private-not-counted', $r['j']['status'] === 'success', jf_brief($r));

// who may: the uploader sees and downloads; the deleter, an editor or an administrator restores
jf_reset(true);
list($nid, $fid) = jf_stored(array('NOTE_TEXT' => 'by kim', 'CREATED_BY' => 'kim'), $SMALL);
$r = jf_del($nid, 'owner');
$r = jf_fd('kim'); $it = jf_item($r, $fid);
A('F-uploader-sees-not-restores', $it && $it['can_download'] && !$it['can_restore'] && $it['deleted_by'] === 'owner', jf_brief($r));
$r = jf_rs($fid, 'kim');
A('F-uploader-restore-refused', $r['code'] === 403 && $r['j']['code'] === 'no_restore' && jf_row('PENUMBRA_FILES', $fid)['DELETED_AT'] !== null, jf_brief($r));
$r = jf_rs($fid, 'zed');
A('F-stranger-restore-404', $r['code'] === 404 && $r['j']['code'] === 'gone', jf_brief($r));
A('F-rights-count-is-list', jf_count_is_list('kim') && jf_count_is_list('zed') && jf_count_is_list('owner'));
$r = jf_rs($fid, 'owner');
A('F-deleter-restores', $r['j']['status'] === 'success' && jf_row('PENUMBRA_JOURNAL', $nid)['CREATED_BY'] === 'kim', jf_brief($r));

// a private thread's file, kept only because it is held: an administrator's, unnamed, opened by no one, not restored
jf_reset(true);
list($nid, $fid) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'secret'), $SMALL, null, array('HOLD_AT' => '2026-12-18 08:00:00.000000', 'HOLD_BY' => 'adm', 'HOLD_REASON' => 'case'));
$r = jf_del($nid);
A('F-private-delete-says-nothing-kept', $r['j']['message'] === 'Note deleted.' && (int)$r['j']['files_kept'] === 0, jf_brief($r));
$r = jf_fd('kim');
A('F-private-not-listed', $r['j']['status'] === 'success' && jf_ids($r) === array(), jf_brief($r));
$r = jf_fd('adm', true); $it = jf_item($r, $fid);
A('F-private-admin-only', $it && $it['private'] === true && $it['name'] === null && $it['sha256'] === null && $it['uploaded_by'] === null && !$it['can_download'] && !$it['can_restore']
    && !isset($it['note']) && $it['held'] === true && $it['hold']['reason'] === 'case' && $it['hold']['report'] === false && strpos(json_encode($r['j']), 'secret') === false
    && strpos(json_encode($r['j']), 'scan.pdf') === false, jf_brief($r));
A('F-private-count-is-list', jf_count_is_list('kim') && jf_count_is_list('owner') && jf_count_is_list('adm', true));
$r = jf_kget($fid, 'adm', true); $a = jf_aud($r, 'JOURNAL_FILE_DENIED');
A('F-private-no-download', $r['code'] === 404 && $r['out'] !== $SMALL && $a && $a['after']['refused'] === 'private' && !isset($a['after']['name']) && (int)$a['after']['private'] === 1, jf_brief($r));
$r = jf_rs($fid, 'adm', true);
A('F-private-no-restore', $r['code'] === 409 && $r['j']['code'] === 'no_restore' && jf_row('PENUMBRA_JOURNAL', $nid) === null, jf_brief($r));

// a file no note named (swept): an administrator's to download, not to restore
jf_reset(true);
$orph = jf_file(array('DELETED_AT' => '2026-12-18 08:00:00.000000', 'DELETED_BY' => 'kim'), $OTHER);
$r = jf_fd('kim');
A('F-no-copy-not-listed', jf_ids($r) === array(), jf_brief($r));
$r = jf_fd('adm', true); $it = jf_item($r, $orph);
A('F-no-copy-listed', $it && $it['no_note'] === true && $it['can_download'] && !$it['can_restore'] && $it['name'] === 'scan.pdf' && !isset($it['note']), jf_brief($r));
$r = jf_rs($orph, 'adm', true);
A('F-no-copy-no-restore', $r['code'] === 409 && $r['j']['code'] === 'no_restore' && strpos($r['j']['message'], 'download the file instead') !== false, jf_brief($r));
$r = jf_kget($orph, 'adm', true); $a = jf_aud($r, 'JOURNAL_FILE');
A('F-no-copy-download', $r['code'] === 200 && $r['out'] === $OTHER && $a && strpos($a['row']['msg'], 'of a deleted journal note (from Deleted files)') !== false, jf_brief($r));

// the panel's numbers, and the store switched off
jf_reset(true);
list($nid, $fid) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL); jf_del($nid, 'kim');
$pi = journalFilesPanelInfo(jf_rep(), 'kim', false); $DB->endRequest();
A('F-panel-info', $pi === array('kept_days' => 30, 'deleted' => 1, 'zip' => array('max_files' => 500, 'max_bytes' => 104857600), 'history' => false,   // (jfpanel)
    'types' => array(), 'settings' => array('can_edit' => false, 'versions_max' => 50, 'warn_days' => 30, 'keep' => null, 'keep_from' => 'added')), json_encode($pi));   // (jfdoc; fsweep: no keep period is said too)
$pi = journalFilesPanelInfo(jf_rep(), 'adm', true); $DB->endRequest();
A('F-panel-info-admin', isset($pi['hold']) && $pi['hold']['report'] === null && $pi['hold']['files'] === 1 && $pi['hold']['deleted'] === 1 && $pi['hold']['held'] === 0, json_encode($pi));
A('F-kept-days', journalFilesKeptDays() === 30);
$DB->endRequest();   // the switch below in a transaction of its own: one left open is rolled back with the next request
jf_dict(false);
A('F-panel-info-off', journalFilesPanelInfo(jf_rep(), 'kim', false) === null && journalFilesKeptDays() === 0);
$r = jf_fd('kim');
A('F-off-list', $r['j']['status'] === 'success' && $r['j']['ready'] === false && $r['j']['data'] === array(), jf_brief($r));
$r = jf_rs($fid, 'kim');
A('F-off-restore', $r['j']['status'] === 'error' && $r['j']['ready'] === false, jf_brief($r));
$DB->dictFail = true;
A('F-panel-info-check-fails', journalFilesPanelInfo(jf_rep(), 'kim', false) === null && journalFilesKeptDays() === 0);
$DB->dictFail = false;
A('F-list-says-files', strpos($MJ, "'files'     => journalFilesPanelInfo(\$report, \$currentUserKey, \$isAdmin, \$rows),") !== false   // (jfdoc) its notes
    && strpos($MJ, "'files_kept' => journalFilesKeptDays(),") !== false);

// ============================================================================================ GK: a deleted file downloaded
jf_reset(true);
list($nid, $fid) = jf_stored(array('NOTE_TEXT' => 'mine'), $BIG);
jf_del($nid, 'kim');
$r = jf_kget($fid, 'kim'); $a = jf_aud($r, 'JOURNAL_FILE');
A('GK-download', $r['code'] === 200 && $r['out'] === $BIG && strpos($r['hdr'], 'X-Penumbra-Sha256: ' . hash('sha256', $BIG)) !== false
    && strpos($r['hdr'], 'Content-Disposition: attachment') !== false && strpos($r['hdr'], 'Cache-Control: private, no-store') !== false, jf_brief($r));
A('GK-audit', $a && (int)$a['after']['deleted_file'] === 1 && (int)$a['after']['note_id'] === $nid && (int)$a['after']['file_id'] === $fid && $a['after']['name'] === 'scan.pdf'
    && strpos($a['row']['msg'], 'Downloaded "scan.pdf" of deleted journal note #' . $nid . ' (from Deleted files)') === 0, $a ? json_encode($a['row']) : 'none');
$r = jf_run('attachment', 'kim', array('get' => array('file_id' => (string)$fid, 'inline' => '1'), 'method' => 'GET'));
A('GK-pdf-not-inline', $r['code'] === 200 && strpos($r['hdr'], 'Content-Disposition: attachment') !== false && strpos($r['hdr'], 'Content-Type: application/octet-stream') !== false, jf_brief($r));
$DB->x("UPDATE PENUMBRA_FILES SET MIME_TYPE = 'image/png' WHERE ID = ?", array($fid));
$r = jf_run('attachment', 'kim', array('get' => array('file_id' => (string)$fid, 'inline' => '1'), 'method' => 'GET')); $a = jf_aud($r, 'JOURNAL_FILE');
A('GK-image-preview', $r['code'] === 200 && strpos($r['hdr'], 'Content-Disposition: inline') !== false && strpos($r['hdr'], 'Content-Type: image/png') !== false
    && $a && (int)$a['after']['inline'] === 1 && strpos($a['row']['msg'], 'Previewed') === 0, jf_brief($r));
$DB->x("UPDATE PENUMBRA_FILES SET MIME_TYPE = 'application/pdf' WHERE ID = ?", array($fid));
$r = jf_kget($fid, 'zed'); $a = jf_aud($r, 'JOURNAL_FILE_DENIED');
A('GK-stranger', $r['code'] === 404 && $r['out'] !== $BIG && $a && $a['after']['refused'] === 'kept' && !isset($a['after']['name']), jf_brief($r));
$bad = $BIG; $bad[5] = chr(ord($bad[5]) ^ 1); $DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array($bad, $fid));
$r = jf_kget($fid, 'kim');
A('GK-damaged', $r['code'] === 500 && isset($r['j']['damaged']) && $r['out'] !== $bad, jf_brief($r));
$DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array($BIG, $fid));
$DB->after = function ($sql, $db) use ($fid) { if (strpos($sql, 'SELECT ID, REPORT_ID, FILE_NAME') === 0) $db->db->exec('UPDATE PENUMBRA_FILES SET DELETED_AT = NULL WHERE ID = ' . (int)$fid); };
$r = jf_kget($fid, 'kim');
A('GK-restored-meanwhile', $r['code'] === 404 && strpos($r['j']['message'], 'restored, or removed') !== false && $r['out'] !== $BIG, jf_brief($r));
$r = jf_kget(987654, 'kim');
A('GK-unknown', $r['code'] === 404 && !jf_aud($r, 'JOURNAL_FILE_DENIED'), jf_brief($r));
list($n2, $f2) = jf_stored(array('NOTE_TEXT' => 'live'), $SMALL);
$r = jf_kget($f2, 'kim');
A('GK-live-file-not-by-file-id', $r['code'] === 404 && $r['out'] !== $SMALL, jf_brief($r));
jf_dict(false);
$r = jf_kget($fid, 'kim');
A('GK-store-off', $r['code'] === 404, jf_brief($r));

// ============================================================================================ K: holds
jf_reset(true);
$r = jf_hold(array('all' => 1, 'hold' => 1, 'reason' => 'audit'), 'kim', false);
A('K-not-admin', $r['code'] === 403 && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 0, jf_brief($r));
$r = jf_hold(array('all' => 1, 'hold' => 1, 'reason' => "  \n "));
A('K-reason-required', $r['code'] === 400 && $r['j']['code'] === 'reason', jf_brief($r));
$r = jf_hold(array('all' => 1, 'hold' => 1, 'reason' => str_repeat('x', 1001)));
A('K-reason-max', $r['code'] === 400 && $r['j']['code'] === 'reason', jf_brief($r));
$r = jf_run('file_hold', 'adm', array('body' => array('report_id' => 'jj', 'all' => 1, 'hold' => 1, 'reason' => 'x'), 'admin' => true, 'method' => 'GET'));
A('K-get-refused', $r['code'] === 405, jf_brief($r));

jf_reset(true);
list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'live'), $SMALL);
list($n2, $f2) = jf_stored(array('NOTE_TEXT' => 'to delete'), $OTHER);
jf_del($n2, 'kim');
list($n3, $f3) = jf_stored(array('NOTE_TEXT' => 'its own hold'), $SMALL, null, array('HOLD_AT' => '2026-12-18 08:00:00.000000', 'HOLD_BY' => 'pat', 'HOLD_REASON' => 'its own'));
list($n4, $f4) = jf_stored(array('REPORT_ID' => 200, 'NOTE_TEXT' => 'another report'), $SMALL);
list($n5, $f5) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'private'), $OTHER);
$r = jf_hold(array('all' => 1, 'hold' => 1, 'reason' => "Records  request\n42"));
$h = $DB->one("SELECT * FROM PENUMBRA_FILES WHERE OWNER_KIND = 'report_hold'");
A('K-report-hold', $r['j']['status'] === 'success' && (int)$r['j']['held'] === 3 && $h && (int)$h['REPORT_ID'] === 100 && $h['HOLD_BY'] === 'adm' && $h['HOLD_REASON'] === 'Records request 42'
    && $h['FILE_DATA'] === null && (int)$h['FILE_SIZE'] === 0 && $h['SOURCE'] === 'hold' && $h['DELETED_AT'] === null, jf_brief($r));
$st = array(); foreach (array($f1, $f2, $f3, $f4, $f5) as $x) { $row = jf_row('PENUMBRA_FILES', $x); $st[$x] = array($row['HOLD_AT'], $row['HOLD_BY'], $row['HOLD_REASON']); }
A('K-stamped', $h && $st[$f1] === array($h['HOLD_AT'], 'adm', 'Records request 42') && $st[$f2][0] === $h['HOLD_AT'] && $st[$f5][0] === $h['HOLD_AT']
    && $st[$f3] === array('2026-12-18 08:00:00.000000', 'pat', 'its own') && $st[$f4] === array(null, null, null), json_encode($st));
$a = jf_aud($r, 'JOURNAL_FILE_HOLD');
A('K-audit-no-report', $a && $a['row']['rid'] === null && (int)$a['after']['report_id'] === 100 && $a['after']['short_id'] === 'jj' && $a['after']['scope'] === 'report'
    && (int)$a['after']['files'] === 3 && $a['after']['reason'] === 'Records request 42', $a ? json_encode($a['row']) : 'none');
$r = jf_hold(array('all' => 1, 'hold' => 1, 'reason' => 'again'));
A('K-twice', $r['code'] === 409 && $r['j']['code'] === 'held' && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'report_hold'") === 1, jf_brief($r));
$r = jf_run('add', 'kim', jf_upload($BIG, 'new.pdf'));
$nf = $DB->one("SELECT * FROM PENUMBRA_FILES WHERE FILE_NAME = 'new.pdf'");
A('K-new-file-held', $r['j']['status'] === 'success' && $nf && $nf['HOLD_AT'] === $h['HOLD_AT'] && $nf['HOLD_BY'] === 'adm' && $nf['HOLD_REASON'] === 'Records request 42', jf_brief($r));
$r = jf_del($n5, 'kim'); $f = jf_row('PENUMBRA_FILES', $f5); $cp = $f ? json_decode((string)$f['NOTE_COPY'], true) : null;
A('K-private-kept-marked', $r['j']['status'] === 'success' && $f && $f['DELETED_AT'] !== null && $cp === array('private' => 1, 'ID' => $n5, 'deleted_as' => 'note'), jf_brief($r));
$r = jf_fd('adm', true); $i2 = jf_item($r, $f2); $i5 = jf_item($r, $f5);
A('K-list-holds', $i2 && $i2['held'] === true && $i2['hold']['report'] === true && $i2['hold']['reason'] === 'Records request 42' && $i2['hold']['by'] === 'adm'
    && $i5 && $i5['hold']['report'] === true && $r['j']['hold']['report']['reason'] === 'Records request 42' && (int)$r['j']['hold']['held'] === 5
    && (int)$r['j']['hold']['files'] === 5 && (int)$r['j']['hold']['deleted'] === 2, jf_brief($r));
$r = jf_fd('kim'); $i2 = jf_item($r, $f2);
A('K-holds-admin-only', $i2 && $i2['held'] === false && !isset($i2['hold']) && !isset($r['j']['hold']) && strpos(json_encode($r['j']), 'Records') === false, jf_brief($r));
$pi = journalFilesPanelInfo(jf_rep(), 'kim', false); $DB->endRequest();
A('K-panel-info-admin-only', $pi && !isset($pi['hold']), json_encode($pi));
$r = jf_hold(array('file_id' => $f1, 'hold' => 0));
A('K-file-release-refused', $r['code'] === 409 && $r['j']['code'] === 'report_hold' && jf_row('PENUMBRA_FILES', $f1)['HOLD_AT'] === $h['HOLD_AT'], jf_brief($r));
$r = jf_rs($f2, 'kim');
A('K-held-restores', $r['j']['status'] === 'success' && jf_row('PENUMBRA_FILES', $f2)['HOLD_AT'] === $h['HOLD_AT'] && jf_row('PENUMBRA_FILES', $f2)['DELETED_AT'] === null, jf_brief($r));
$r = jf_hold(array('all' => 1, 'hold' => 0));
$rows = array(); foreach (array($f1, $f2, $f3, $f5, (int)$nf['ID']) as $x) { $row = jf_row('PENUMBRA_FILES', $x); $rows[$x] = $row ? $row['HOLD_AT'] : 'gone'; }
A('K-release', $r['j']['status'] === 'success' && (int)$r['j']['released'] === 4 && (int)$r['j']['private_deleted'] === 1 && $rows[$f1] === null && $rows[$f2] === null
    && $rows[$f3] === '2026-12-18 08:00:00.000000' && $rows[$f5] === 'gone' && $rows[(int)$nf['ID']] === null
    && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'report_hold'") === 0, jf_brief($r) . json_encode($rows));
$a = jf_aud($r, 'JOURNAL_FILE_HOLD');
A('K-release-audit', $a && $a['row']['rid'] === null && (int)$a['after']['hold'] === 0 && (int)$a['after']['private_deleted'] === 1 && (int)$a['after']['files'] === 4, $a ? json_encode($a['row']) : 'none');
$r = jf_hold(array('all' => 1, 'hold' => 0));
A('K-release-not-held', $r['code'] === 409 && $r['j']['code'] === 'not_held', jf_brief($r));
$r = jf_hold(array('file_id' => $f1, 'hold' => 1, 'reason' => 'one file'));
$x = jf_row('PENUMBRA_FILES', $f1); $a = jf_aud($r, 'JOURNAL_FILE_HOLD');
A('K-file-hold', $r['j']['status'] === 'success' && $x['HOLD_AT'] !== null && $x['HOLD_BY'] === 'adm' && $x['HOLD_REASON'] === 'one file' && $a && $a['row']['rid'] === null
    && $a['after']['scope'] === 'file' && (int)$a['after']['file_id'] === $f1 && $r['j']['message'] === 'Put "scan.pdf" on hold.', jf_brief($r));
$r = jf_hold(array('file_id' => $f1, 'hold' => 1, 'reason' => 'again'));
A('K-file-hold-twice', $r['code'] === 409 && $r['j']['code'] === 'held', jf_brief($r));
$r = jf_hold(array('file_id' => $f1, 'hold' => 0)); $x = jf_row('PENUMBRA_FILES', $f1);
A('K-file-release', $r['j']['status'] === 'success' && $x['HOLD_AT'] === null && $x['HOLD_BY'] === null && $x['HOLD_REASON'] === null && $x['DELETED_AT'] === null, jf_brief($r));
$r = jf_hold(array('file_id' => $f4, 'hold' => 1, 'reason' => 'another report'));
A('K-file-other-report', $r['code'] === 404 && jf_row('PENUMBRA_FILES', $f4)['HOLD_AT'] === null, jf_brief($r));
$r = jf_hold(array('file_id' => $f3, 'hold' => 0), 'kim', false);
A('K-file-not-admin', $r['code'] === 403 && jf_row('PENUMBRA_FILES', $f3)['HOLD_AT'] !== null, jf_brief($r));
$r = jf_hold(array('file_id' => $f3, 'hold' => 1));
A('K-file-reason-required', $r['code'] === 400, jf_brief($r));
$DB->fail = function ($sql) { return stripos($sql, 'UPDATE PENUMBRA_FILES SET HOLD_AT = TO_TIMESTAMP') !== false; };
$r = jf_hold(array('all' => 1, 'hold' => 1, 'reason' => 'fails'));
A('K-hold-fails-nothing', $r['code'] === 500 && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'report_hold'") === 0 && jf_row('PENUMBRA_FILES', $f1)['HOLD_AT'] === null
    && !jf_aud($r, 'JOURNAL_FILE_HOLD'), jf_brief($r));

// files_status: a report's hold is no file; the report purge keeps held files and the hold
jf_reset(true);
list($n1, $f1) = jf_stored(array(), $SMALL); list($n2, $f2) = jf_stored(array(), $OTHER);
jf_hold(array('all' => 1, 'hold' => 1, 'reason' => 'q'));
$r = jf_files('files_status', array('verify' => 1), true, 'GET');
A('K-status', $r['j'] && (int)$r['j']['files']['ALL_ROWS'] === 2 && (int)$r['j']['files']['HELD'] === 2 && (int)$r['j']['report_holds'] === 1 && $r['j']['unpointed'] === array()
    && $r['j']['verify']['checked'] === 2 && $r['j']['verify']['bad'] === array(), jf_brief($r));
$CL = str_replace("\r\n", "\n", file_get_contents($app . '/purge_report_cli.php'));
$pk = jf_lift($CL, 'function purgeKeeps(', true);
if ($pk !== '' && !function_exists('purgeKeeps')) eval($pk);
A('K-cli-keeps-held', function_exists('purgeKeeps') && purgeKeeps('PENUMBRA_FILES') === ' AND HOLD_AT IS NULL AND (RETAIN_UNTIL IS NULL OR RETAIN_UNTIL < TRUNC(SYSDATE))'   // (jfkeep)
    && purgeKeeps('PENUMBRA_JOURNAL') === ''
    && substr_count($CL, '" . purgeKeeps($table)') === 2 && strpos($CL, "KEPT: on hold") !== false);
$DB->x('UPDATE PENUMBRA_FILES SET HOLD_AT = NULL, HOLD_BY = NULL WHERE ID = ?', array($f2));
$DB->x('DELETE FROM PENUMBRA_JOURNAL WHERE REPORT_ID = 100');
$cut = $DB->x($DB->translate('DELETE FROM PENUMBRA_FILES WHERE REPORT_ID = ?' . (function_exists('purgeKeeps') ? purgeKeeps('PENUMBRA_FILES') : ''))[0], array(100));   // (jfkeep) SYSDATE
A('K-cli-statement', $cut === 1 && jf_row('PENUMBRA_FILES', $f1) !== null && jf_row('PENUMBRA_FILES', $f2) === null && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'report_hold'") === 1);

// a private thread's kept file released by itself goes at once; a file kept over 30 days is said to go at the next clean-up
jf_reset(true);
list($nid, $fid) = jf_stored(array('IS_PRIVATE' => 1), $SMALL, null, array('HOLD_AT' => '2026-12-18 08:00:00.000000', 'HOLD_BY' => 'adm', 'HOLD_REASON' => 'case'));
jf_del($nid, 'kim');
$r = jf_hold(array('file_id' => $fid, 'hold' => 0));
A('K-private-file-release-deletes', $r['j']['status'] === 'success' && (int)$r['j']['private_deleted'] === 1 && jf_row('PENUMBRA_FILES', $fid) === null
    && strpos($r['j']['message'], 'deleted now') !== false && strpos($r['j']['message'], 'scan.pdf') === false, jf_brief($r));
$old = jf_file(array('DELETED_AT' => '2026-10-01 08:00:00.000000', 'DELETED_BY' => 'kim', 'HOLD_AT' => '2026-10-02 08:00:00.000000', 'HOLD_BY' => 'adm'), $OTHER);
$r = jf_hold(array('file_id' => $old, 'hold' => 0));
A('K-old-file-release-says-cleanup', $r['j']['status'] === 'success' && strpos($r['j']['message'], 'next clean-up') !== false && jf_row('PENUMBRA_FILES', $old) !== null, jf_brief($r));

// a reply taken back on a held report: its file kept, as a private thread's
jf_reset(true);
$root = jf_note(array('NOTE_TEXT' => 'root', 'CREATED_BY' => 'kim'));
jf_hold(array('all' => 1, 'hold' => 1, 'reason' => 'hold'));
$DB->after = function ($sql, $db) use ($root) {
    if (stripos($sql, 'INSERT INTO PENUMBRA_JOURNAL') !== false) $db->db->exec('UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 1 WHERE ID = ' . (int)$root);
};
$r = jf_run('add', 'zed', jf_upload($SMALL, 'reply.pdf', array('parent_id' => (string)$root, 'expect_private' => '0', 'note_text' => '')));
$f = $DB->one("SELECT * FROM PENUMBRA_FILES WHERE OWNER_KIND = 'note'"); $cp = $f ? json_decode((string)$f['NOTE_COPY'], true) : null;
A('K-taken-back-held-kept', $r['code'] === 409 && $f && $f['DELETED_AT'] !== null && $f['HOLD_AT'] !== null && is_array($cp) && !empty($cp['private']), jf_brief($r));

// the journal cleared on a held report: a private thread's file is marked as one
jf_reset(true);
$root = jf_note(array('NOTE_TEXT' => 'public root'));
list($rp, $fp) = jf_stored(array('NOTE_TEXT' => 'private reply', 'PARENT_ID' => $root, 'IS_PRIVATE' => 1), $SMALL);
list($n9, $f9) = jf_stored(array('NOTE_TEXT' => 'public'), $OTHER);
jf_hold(array('all' => 1, 'hold' => 1, 'reason' => 'hold'));
$r = jf_run('wipe_notes', 'adm', array('body' => array('report_id' => 'jj'), 'admin' => true));
$cpp = json_decode((string)jf_row('PENUMBRA_FILES', $fp)['NOTE_COPY'], true);
A('K-clear-private-marked', $r['j']['status'] === 'success' && $cpp === array('private' => 1, 'ID' => $rp, 'deleted_as' => 'journal_clear')
    && jf_row('PENUMBRA_FILES', $f9)['NOTE_COPY'] === null && jf_row('PENUMBRA_FILES', $f9)['DELETED_AT'] !== null
    && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'report_hold'") === 1, jf_brief($r));
$r = jf_fd('adm', true); $ip = jf_item($r, $fp);
A('K-clear-private-unnamed', $ip && $ip['private'] === true && $ip['name'] === null, jf_brief($r));

// ============================================================================================ J: the clean-up job
function jf_job(array $opts = array()) {
    $GLOBALS['JOBLOG'] = array(); $GLOBALS['AUDIT'] = array(); $GLOBALS['WARN'] = array();
    ob_start(); $code = files_purge_run($opts); $echo = ob_get_clean();
    $GLOBALS['DB']->endRequest();
    foreach ($GLOBALS['WARN'] as $w) $GLOBALS['ALLWARN'][$w] = true;
    $a = $GLOBALS['AUDIT'] ? $GLOBALS['AUDIT'][0] : null;
    return array('code' => $code, 'log' => $GLOBALS['JOBLOG'], 'audit' => $a, 'stats' => $a ? json_decode((string)$a['after'], true) : null, 'echo' => $echo);
}
jf_reset(true);
$OLD = '2026-11-10 08:00:00.000000'; $NEW = '2026-11-25 08:00:00.000000';   // the stand-in's clock: 2026-12-19
$due1 = jf_file(array('DELETED_AT' => $OLD, 'DELETED_BY' => 'kim', 'FILE_NAME' => 'secret-name.pdf'), $SMALL);
$due2 = jf_file(array('DELETED_AT' => $OLD, 'REPORT_ID' => 200), $OTHER);
$young = jf_file(array('DELETED_AT' => $NEW), $SMALL);
$held = jf_file(array('DELETED_AT' => $OLD, 'HOLD_AT' => '2026-12-01 08:00:00.000000', 'HOLD_BY' => 'adm'), $SMALL);
$retain = jf_file(array('DELETED_AT' => $OLD, 'RETAIN_UNTIL' => '2027-01-01'), $SMALL);
$retained = jf_file(array('DELETED_AT' => $OLD, 'RETAIN_UNTIL' => '2026-12-01'), $SMALL);
$pointed = jf_file(array('DELETED_AT' => $OLD), $SMALL); jf_note(array('ATTACH_FILE_ID' => $pointed, 'FILE' => $SMALL));
$first = jf_file(array('DELETED_AT' => $OLD), $SMALL); $v2 = jf_file(array('VERSION_OF' => $first, 'VERSION_NO' => 2), $OTHER);
$live = jf_file(array(), $SMALL);
$holdRow = jf_file(array('OWNER_KIND' => 'report_hold', 'REPORT_ID' => 300, 'DELETED_AT' => $OLD, 'SOURCE' => 'hold'), '');
$all = array('due1' => $due1, 'due2' => $due2, 'young' => $young, 'held' => $held, 'retain' => $retain, 'retained' => $retained, 'pointed' => $pointed,
    'first' => $first, 'v2' => $v2, 'live' => $live, 'holdRow' => $holdRow);
$n0 = jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES');
$r = jf_job(array('dry-run' => true));
A('J-dry-run', $r['code'] === 0 && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === $n0 && $r['stats']['due'] === 3 && $r['stats']['deleted'] === 0 && $r['stats']['mode'] === 'dry-run'
    && $r['audit']['action'] === 'FILES_PURGE' && (bool)preg_grep('/report #100: 2 file\(s\).*\(dry run\)/', $r['log']), json_encode($r));
$r = jf_job();
$gone = array(); foreach ($all as $k => $x) $gone[$k] = jf_row('PENUMBRA_FILES', $x) === null;
A('J-removed-due', $r['code'] === 0 && $gone === array('due1' => true, 'due2' => true, 'young' => false, 'held' => false, 'retain' => false, 'retained' => true, 'pointed' => false,
    'first' => false, 'v2' => false, 'live' => false, 'holdRow' => false), json_encode($gone) . json_encode($r['log']));
A('J-audit', $r['audit'] && $r['audit']['action'] === 'FILES_PURGE' && $r['audit']['rid'] === null && $r['stats']['deleted'] === 3 && $r['stats']['held_past'] === 1
    && $r['stats']['bytes'] === 2 * strlen($SMALL) + strlen($OTHER) && $r['stats']['reports'] === 2 && $r['stats']['keep_days'] === 30
    && strpos($r['audit']['msg'], 'removed 3 file(s) deleted over 30 days ago') !== false, json_encode($r['audit']));
A('J-log-no-names', !preg_grep('/secret-name|scan\.pdf/', $r['log']) && (bool)preg_grep('/report #100: 2 file\(s\) removed/', $r['log'])
    && (bool)preg_grep('/report #200: 1 file\(s\) removed/', $r['log']) && (bool)preg_grep('/1 more kept on hold/', $r['log']) && $r['echo'] === '', json_encode($r['log']));
$r = jf_job();
A('J-again-nothing', $r['code'] === 0 && $r['stats']['deleted'] === 0 && $r['stats']['due'] === 0, json_encode($r));

jf_reset(true);
for ($i = 0; $i < 60; $i++) jf_file(array('DELETED_AT' => $OLD), 'x' . $i);
for ($i = 0; $i < 10; $i++) jf_file(array(), 'y' . $i);
$r = jf_job();
A('J-guard', $r['code'] === 2 && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 70 && $r['audit']['action'] === 'FILES_PURGE_FAIL' && (bool)preg_grep('/^Guard: 60 of 70/', $r['log']), json_encode($r));
$r = jf_job(array('force' => true));
A('J-force', $r['code'] === 0 && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 10 && $r['stats']['deleted'] === 60, json_encode($r['stats']));
for ($i = 0; $i < 120; $i++) jf_file(array('DELETED_AT' => $OLD), 'z' . $i);
for ($i = 0; $i < 200; $i++) jf_file(array(), 'w' . $i);
$c0 = $DB->commits; $r = jf_job();
A('J-chunks', $r['code'] === 0 && $r['stats']['deleted'] === 120 && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 210 && $DB->commits - $c0 >= 3, json_encode($r['stats']));

jf_reset(true);
$a1 = jf_file(array('DELETED_AT' => $OLD), $SMALL); $a2 = jf_file(array('DELETED_AT' => $OLD), $OTHER);
$DB->after = function ($sql, $db) use ($a1) { if (strpos($sql, 'FETCH FIRST 5000 ROWS ONLY') !== false) $db->db->exec('UPDATE PENUMBRA_FILES SET DELETED_AT = NULL WHERE ID = ' . (int)$a1); };
$r = jf_job(); $DB->after = null;
A('J-restored-meanwhile-kept', $r['code'] === 0 && jf_row('PENUMBRA_FILES', $a1) !== null && jf_row('PENUMBRA_FILES', $a2) === null && $r['stats']['deleted'] === 1
    && (bool)preg_grep('/restored, held or removed meanwhile/', $r['log']), json_encode($r));

jf_reset(true);
$a1 = jf_file(array('DELETED_AT' => $OLD), $SMALL);
$DB->fail = function ($sql) { return stripos($sql, 'DELETE FROM PENUMBRA_FILES') !== false; };
$r = jf_job(); $DB->fail = null;
A('J-fails', $r['code'] === 1 && jf_row('PENUMBRA_FILES', $a1) !== null && $r['audit']['action'] === 'FILES_PURGE_FAIL' && (bool)preg_grep('/^ERROR: delete failed.*\(nothing removed\)/', $r['log']), json_encode($r));

jf_reset(false);
$r = jf_job();
A('J-no-store', $r['code'] === 0 && (bool)preg_grep('/No journal file store/', $r['log']) && $r['stats']['due'] === 0, json_encode($r));
jf_reset(true); $DB->dictFail = true;
$r = jf_job(); $DB->dictFail = false;
A('J-check-fails', $r['code'] === 1 && $r['audit']['action'] === 'FILES_PURGE_FAIL', json_encode($r));
A('J-identity-restored', !isset($GLOBALS['currentUserKey']) || $GLOBALS['currentUserKey'] !== 'SCHEDULER');

$JS = str_replace("\r\n", "\n", file_get_contents($app . '/files_purge_job.php'));
A('J-keep-days-same', files_purge_keep_days() === JOURNAL_FILES_KEEP_DAYS && preg_match("/defined\('JOURNAL_FILES_KEEP_DAYS'\) \? \(int\)constant\('JOURNAL_FILES_KEEP_DAYS'\) : (\d+);/", $JS, $km)
    && (int)$km[1] === JOURNAL_FILES_KEEP_DAYS);
A('J-guard-pure', files_purge_guard(51, 101) && !files_purge_guard(50, 60) && !files_purge_guard(60, 120) && files_purge_guard(60, 119));
A('J-declares-only', !preg_match('/^\s*(exit|die|define|ini_set)\b/m', $JS) && strpos($JS, 'files_purge_run(array $opts = array())') !== false);
$PM = str_replace("\r\n", "\n", file_get_contents($app . '/penumbra_maintenance.php'));
$reg = jf_lift($PM, 'function penumbra_maintenance_jobs(', true);
if ($reg !== '' && !function_exists('penumbra_maintenance_jobs')) eval($reg);
$jobs = function_exists('penumbra_maintenance_jobs') ? penumbra_maintenance_jobs() : array();
A('J-registered', isset($jobs['files_purge']) && $jobs['files_purge']['file'] === 'files_purge_job.php' && $jobs['files_purge']['function'] === 'files_purge_run'
    && $jobs['files_purge']['log_prefix'] === 'files_purge_' && $jobs['files_purge']['audit_action'] === 'FILES_PURGE', json_encode(isset($jobs['files_purge']) ? $jobs['files_purge'] : array_keys($jobs)));

// ---- (2026-12-23, fsweep) a file and its versions go together or not at all; the guard counts every file due; its words
$jl = function () { global $DB; return array_map('intval', array_column($DB->db->query('SELECT ID FROM PENUMBRA_FILES ORDER BY ID')->fetchAll(PDO::FETCH_ASSOC), 'ID')); };
$fam = function (array $first, array $now = array(), $rid = 100) use ($OLD, $SMALL, $OTHER) {   // an earlier version and the file it became, both deleted long ago
    $v = jf_file($first + array('OWNER_KIND' => 'note_version', 'DELETED_AT' => $OLD, 'REPORT_ID' => $rid), $SMALL);
    return array($v, jf_file($now + array('DELETED_AT' => $OLD, 'VERSION_OF' => $v, 'VERSION_NO' => 2, 'REPORT_ID' => $rid), $OTHER));
};
$HOLD = array('HOLD_AT' => '2026-12-01 08:00:00.000000', 'HOLD_BY' => 'adm');
$PRIV = array('NOTE_COPY' => json_encode(array('private' => 1, 'ID' => 7, 'deleted_as' => 'note')));
jf_reset(true);
$stay = array_merge($fam($HOLD), $fam(array(), $HOLD), $fam(array('RETAIN_UNTIL' => '2027-01-05')), $fam(array(), array('RETAIN_UNTIL' => '2026-12-19')),   // today is still its period
    $fam(array(), array('DELETED_AT' => $NEW)), $fam($HOLD + $PRIV, $PRIV, 200));
$inNote = $fam(array()); jf_note(array('ATTACH_FILE_ID' => $inNote[0], 'FILE' => $SMALL)); $stay = array_merge($stay, $inNote);
$three = $fam($HOLD); $three[] = jf_file(array('OWNER_KIND' => 'note_version', 'DELETED_AT' => $OLD, 'VERSION_OF' => $three[0], 'VERSION_NO' => 3), $OTHER); $stay = array_merge($stay, $three);
$go = array_merge($fam(array()), $fam(array('RETAIN_UNTIL' => '2026-12-18')), $fam($PRIV, $PRIV, 200)); $go[] = jf_file(array('DELETED_AT' => $OLD), $SMALL);
sort($stay);
$r = jf_job();
A('FS-J-family', $r['code'] === 0 && $jl() === $stay && $r['stats']['deleted'] === count($go) && $r['stats']['due'] === count($go), json_encode(array($jl(), $stay, $go, $r['log'])));
A('FS-J-family-said', $r['stats']['family_past'] === 9 && (bool)preg_grep('/7 deleted over 30 days ago are due, 4 more kept on hold, 2 more kept by their keep period, 9 more kept with another version of the same file \(on hold, in its keep period, or not due yet\) \(deleted before/', $r['log']),
    json_encode(array($r['stats'], $r['log'])));
$DB->x('UPDATE PENUMBRA_FILES SET HOLD_AT = NULL, HOLD_BY = NULL, RETAIN_UNTIL = NULL');
$r = jf_job();
A('FS-J-family-goes', $r['code'] === 0 && $jl() === array($stay[8], $stay[9], $inNote[0], $inNote[1]) && $r['stats']['family_past'] === 2, json_encode(array($jl(), $r['log'])));
// a hold on one of them that comes while the job runs: after its list, and after its last look (the DELETE judges it itself)
foreach (array('FS-J-family-held-meanwhile' => 'FETCH FIRST 5000 ROWS ONLY', 'FS-J-family-delete-judges' => ' FOR UPDATE') as $name => $at) {
    jf_reset(true);
    $f1 = $fam(array()); $alone = jf_file(array('DELETED_AT' => $OLD), $SMALL);
    $DB->after = function ($sql, $db) use ($f1, $at) { if (strpos($sql, $at) !== false) $db->db->exec("UPDATE PENUMBRA_FILES SET HOLD_AT = '2026-12-19 03:15:01.000000', HOLD_BY = 'adm' WHERE ID = " . (int)$f1[0]); };
    $r = jf_job(); $DB->after = null;
    if ($at !== ' FOR UPDATE') A($name, $r['code'] === 0 && $jl() === $f1 && $r['stats']['deleted'] === 1 && (bool)preg_grep('/  2 file\(s\) were restored, held or removed meanwhile: kept\./', $r['log']), json_encode(array($jl(), $r['log'])));
    else A($name, $r['code'] === 1 && $jl() === array($f1[0], $f1[1], $alone) && (bool)preg_grep('/^ERROR: the delete took 1 file\(s\), 3 were still due/', $r['log']), json_encode(array($jl(), $r['log'])));   // (in Oracle the look has the rows locked)
}
if (!function_exists('files_purge_lots')) { function files_purge_lots(array $d) { return array($d); } }
$lots = files_purge_lots(array(array('ID' => 1, 'VERSION_OF' => null), array('ID' => 2, 'VERSION_OF' => null), array('ID' => 5, 'VERSION_OF' => 2), array('ID' => 9, 'VERSION_OF' => 2), array('ID' => 3, 'VERSION_OF' => null),
    array('ID' => 7, 'VERSION_OF' => 4), array('ID' => 8, 'VERSION_OF' => 4)), 2);
A('FS-J-lots', array_map(function ($l) { return array_column($l, 'ID'); }, $lots) === array(array(1, 2, 5, 9), array(3, 7, 8)) && files_purge_lots(array()) === array(), json_encode($lots));

// the guard, full: what it says, where, and until when
$ckp = $TMP . DIRECTORY_SEPARATOR . 'maint_files_purge.checks';
$cks = function () use ($ckp) { clearstatcache(); $c = is_file($ckp) ? json_decode((string)file_get_contents($ckp), true) : null; return $c ? $c['warnings'] : null; };
@unlink($ckp);
jf_reset(true);
for ($i = 0; $i < 60; $i++) jf_file(array('DELETED_AT' => $OLD, 'REPORT_ID' => $i < 40 ? 100 : 200), 'x' . $i);
for ($i = 0; $i < 10; $i++) jf_file(array(), 'y' . $i);
$r = jf_job(array('dry-run' => true)); $dryC = $cks();
$r = jf_job(); $said = $cks();
A('FS-J-guard-words', $r['code'] === 2 && $dryC === null && is_array($said) && count($said) === 1 && strpos($said[0], '60 of 70 files would be removed at once, more than half of them. It stopped on purpose: nothing was removed.') === 0
    && strpos($said[0], ' Look at Deleted files first (a journal\'s Files tab). If they may all go, "Run anyway" beside this job on the Health page removes them. It asks again each night.') !== false && (bool)preg_grep('/^Guard: ' . preg_quote($said[0], '/') . '$/', $r['log'])
    && !preg_grep('/force/', array_merge($r['log'], $said)) && strpos($r['audit']['msg'], 'stopped on purpose: 60 of 70 files due at once') !== false, json_encode(array($dryC, $said, $r['log'], $r['audit']['msg'])));
A('FS-J-guard-reports', (bool)preg_grep('/^  report #100: 40 file\(s\) due, /', $r['log']) && (bool)preg_grep('/^  report #200: 20 file\(s\) due, /', $r['log']), json_encode($r['log']));
$DB->fail = function ($sql) { return strpos($sql, "AS TODAY FROM DUAL") !== false; };
$r = jf_job(); $DB->fail = null; $c1 = $cks();
for ($i = 0; $i < 60; $i++) jf_file(array(), 'z' . $i);
$r2 = jf_job();
A('FS-J-guard-cleared', $r['code'] === 1 && $c1 === array() && $r2['code'] === 0 && $r2['stats']['deleted'] === 60 && $cks() === array(), json_encode(array($c1, $cks(), $r2['log'])));
// "Run anyway" (the runner passes 'force' for that one run): the log, the figures and the history say it went past its stop - of a run that would have stopped
$ckr = function () use ($ckp) { clearstatcache(); $c = is_file($ckp) ? json_decode((string)file_get_contents($ckp), true) : null; return isset($c['stop']) ? $c['stop'] : null; };
$anyw = function ($due, $all, $stop = false) use ($OLD, $cks, $ckp) {
    jf_reset(true); @unlink($ckp);
    for ($i = 0; $i < $all; $i++) jf_file($i < $due ? array('DELETED_AT' => $OLD) : array(), 'x' . $i);
    if ($stop) jf_job();
    $r = jf_job(array('force' => true));
    return array($r['code'], $r['stats']['deleted'], isset($r['stats']['run_anyway']) ? $r['stats']['run_anyway'] : null, array_values(preg_grep('/anyway/', $r['log'])), $r['audit']['action'], strstr($r['audit']['msg'], ' (run anyway'), $cks());
};
$a60 = $anyw(60, 70, true); $a20 = $anyw(20, 30); $rec = $ckr(); $a0 = $anyw(60, 70); $rec0 = $ckr();
A('FS-J-anyway', $a60 === array(0, 60, true, array('Run anyway: an administrator let it past its stop, 60 of 70 files at once.'), 'FILES_PURGE', ' (run anyway: 60 of 70 files due at once)', array())
    && $a20 === array(0, 20, null, array(), 'FILES_PURGE', false, array()) && $rec === null, json_encode(array($a60, $a20, $rec)));
A('FS-J-anyway-answers-a-stop', $a0[0] === 2 && $a0[1] === 0 && $a0[2] === null && $a0[6] === $said && $rec0['n'] === 60 && $rec0['today'] === '2026-12-19' && strpos($rec0['cut'], '2026-11-19 10:') === 0, json_encode(array($a0, $rec0)));
// ...what that stop said, whatever came due since: the hours after it 30 days ago, and the day after a keep period's last one
$at = function ($m) { $db = $GLOBALS['DB']; (function () use ($m) { $this->ts = $m * 60; })->bindTo($db, get_class($db))(); };   // the database's clock: 10:<m> on 2026-12-19
jf_reset(true); @unlink($ckp);
for ($i = 0; $i < 60; $i++) jf_file(array('DELETED_AT' => '2026-11-19 09:30:00.000000'), 'a' . $i);
for ($i = 0; $i < 45; $i++) jf_file(array('DELETED_AT' => '2026-11-19 10:30:00.000000'), 'b' . $i);
for ($i = 0; $i < 10; $i++) jf_file(array(), 'c' . $i);
$at(0); $r1 = jf_job(); $n1 = $ckr(); $at(50); $r2 = jf_job(array('force' => true)); $left = jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES'); $c2 = $cks(); $at(50); $r3 = jf_job();
A('FS-J-anyway-what-it-said', $r1['code'] === 2 && $n1['n'] === 60 && $r2['code'] === 0 && $r2['stats']['deleted'] === 60 && $left === 55 && $c2 === array() && strpos($r2['audit']['msg'], ' (run anyway: 60 of 115 files due at once)') !== false
    && $r3['code'] === 0 && $r3['stats']['deleted'] === 45, json_encode(array($n1, $r2['log'], $left, $r3['log'])));
jf_reset(true);
for ($i = 0; $i < 60; $i++) jf_file(array('DELETED_AT' => $OLD), 'a' . $i);
$k18 = jf_file(array('DELETED_AT' => $OLD, 'RETAIN_UNTIL' => '2026-12-18'), $SMALL);   // its last day was yesterday, the stop's
files_purge_checks(array('61 of 61'), array('n' => 61, 'cut' => '2026-11-18 10:00:00.000000', 'today' => '2026-12-18'));
$r = jf_job(array('force' => true));
A('FS-J-anyway-by-its-day', $r['code'] === 0 && $r['stats']['deleted'] === 60 && jf_row('PENUMBRA_FILES', $k18) !== null, json_encode($r['log']));
// ...and no more than it said: with more due by that hour (a hold ended), it stops again, says both numbers, and the next answer is to that one
jf_reset(true); @unlink($ckp);
for ($i = 0; $i < 60; $i++) jf_file(array('DELETED_AT' => $OLD), 'a' . $i);
for ($i = 0; $i < 5; $i++) jf_file(array('DELETED_AT' => $OLD) + $HOLD, 'h' . $i);
for ($i = 0; $i < 5; $i++) jf_file(array(), 'c' . $i);
jf_job(); $DB->x('UPDATE PENUMBRA_FILES SET HOLD_AT = NULL, HOLD_BY = NULL');
$r1 = jf_job(array('force' => true)); $c1 = $cks(); $n1 = $ckr(); $left = jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES'); $r2 = jf_job(array('force' => true));
A('FS-J-anyway-no-more', $r1['code'] === 2 && $left === 70 && !isset($r1['stats']['run_anyway']) && $c1 === array(str_replace(array('60 of 70', 'half of them.'), array('65 of 70', 'half of them and more than the 60 it had stopped at before.'), $said[0]))
    && $n1['n'] === 65 && $r2['code'] === 0 && $r2['stats']['deleted'] === 65, json_encode(array($c1, $n1, $r2['log'])));
// ...with fewer due it may not need to be let past at all: the history does not say that it was
jf_reset(true); @unlink($ckp); $ids = array();
for ($i = 0; $i < 70; $i++) $ids[] = jf_file($i < 60 ? array('DELETED_AT' => $OLD) : array(), 'a' . $i);
jf_job(); $DB->x('UPDATE PENUMBRA_FILES SET DELETED_AT = NULL WHERE ID <= ?', array($ids[14]));
$r = jf_job(array('force' => true));
A('FS-J-anyway-not-needed', $r['code'] === 0 && $r['stats']['deleted'] === 45 && !isset($r['stats']['run_anyway']) && !preg_grep('/anyway/', $r['log']) && $ckr() === null, json_encode(array($r['stats'], $r['log'])));
// one that breaks off: the stop's words are gone before the first file is, and what it had removed by then is said
jf_reset(true); @unlink($ckp);
for ($i = 0; $i < 160; $i++) jf_file(array('DELETED_AT' => $OLD), 'a' . $i);
jf_job(); $nd = 0; $mid = null;
$DB->fail = function ($sql) use (&$nd) { return strpos($sql, 'DELETE FROM PENUMBRA_FILES') === 0 && ++$nd === 2; };
$DB->after = function ($sql, $db) use (&$mid, $cks, $ckr) { if ($mid === null && strpos($sql, 'DELETE FROM PENUMBRA_FILES') === 0) $mid = array($cks(), $ckr()); };
$r = jf_job(array('force' => true)); $DB->fail = null; $DB->after = null;
A('FS-J-anyway-breaks-off', $r['code'] === 1 && $r['stats']['deleted'] === 100 && $mid === array(array(), null) && $cks() === array('It broke off after 100 of 160 files were removed: its log says why. The others are due still.') && $ckr() === null,
    json_encode(array($mid, $cks(), $r['log'])));
$bad = array();
foreach (array('nothing' => array(), 'no day' => array('n' => 60, 'cut' => '2026-11-18 10:00:00.000000'), 'no moment' => array('n' => 60, 'cut' => 'x', 'today' => '2026-12-18'), 'no number' => array('cut' => '2026-11-18 10:00:00.000000', 'today' => '2026-12-18')) as $k => $s) {
    files_purge_checks(array('60 of 70'), $s); if (files_purge_stop() !== null) $bad[] = $k;
}
@unlink($ckp); if (files_purge_stop() !== null) $bad[] = 'no file';
A('FS-J-stop-read', !$bad, json_encode($bad));
// more due than the list takes: the guard measures all of them, and a file is not parted from its versions where the list ends
$bulk = function ($n, $del) {
    global $DB;   // jf_reset makes it anew
    $DB->db->exec('BEGIN');
    $st = $DB->db->prepare("INSERT INTO PENUMBRA_FILES (OWNER_KIND, REPORT_ID, FILE_NAME, MIME_TYPE, FILE_SIZE, SHA256, CREATED_BY, DELETED_AT, FILE_DATA) VALUES ('note', 100, 'f.pdf', 'application/pdf', 1, '" . hash('sha256', 'x') . "', 'kim', ?, 'x')");
    for ($i = 0; $i < $n; $i++) $st->execute(array($del));
    $DB->db->exec('COMMIT');
};
jf_reset(true); $bulk(6000, $OLD); $bulk(5000, null);
$r = jf_job();
A('FS-J-guard-all', $r['code'] === 2 && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 11000 && $r['stats']['due'] === 6000 && (bool)preg_grep('/^Guard: 6000 of 11000 files/', $r['log']), json_encode(array($r['stats'], $r['log'])));
jf_reset(true);   // the first file's later version comes after 5000 others; the list ends within the second's three
$f4 = jf_file(array('OWNER_KIND' => 'note_version', 'DELETED_AT' => $OLD), $SMALL); $bulk(4997, $OLD);
$f3 = $fam(array()); $f3[] = jf_file(array('OWNER_KIND' => 'note_version', 'DELETED_AT' => $OLD, 'VERSION_OF' => $f3[0], 'VERSION_NO' => 3), $OTHER);
jf_file(array('DELETED_AT' => $OLD, 'VERSION_OF' => $f4, 'VERSION_NO' => 2), $OTHER); $bulk(20, $OLD); $bulk(5100, null);
$r = jf_job(); $n3 = jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES WHERE ID IN (' . implode(',', $f3) . ')'); $n4 = jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE ID = $f4 OR VERSION_OF = $f4"); $r2 = jf_job();
A('FS-J-list-ends', $r['code'] === 0 && $r['stats']['due'] === 5022 && $r['stats']['deleted'] === 4999 && $n3 === 3 && $n4 === 0 && $r['stats']['left_for_next_run'] === 23 && (bool)preg_grep('/^  23 file\(s\) are left for the next run\./', $r['log'])
    && (bool)preg_grep('/5022 deleted over 30 days ago are due \(the first 4999 this time\)/', $r['log']) && $r2['stats']['deleted'] === 23 && $r2['stats']['left_for_next_run'] === 0 && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 5100,
    json_encode(array($n3, $n4, $r['stats'], $r['log'], $r2['stats'])));
@unlink($ckp);

// ============================================================================================ E: messages
$ok = preg_match('/\$safe_messages = array\((.*?)\n    \);/s', $MJ, $sm);
$safe = $ok ? eval('return array(' . $sm[1] . ');') : array();
A('E-safe-messages', in_array('The file was not stored whole. Nothing was saved: try again.', $safe, true) && in_array('Failed to clear the journal. Please try again.', $safe, true)
    && in_array('Failed to delete note. Please try again.', $safe, true), $ok ? count($safe) . ' messages' : 'not found');
A('E-install-legacy-files', strpos($MJ, "foreach ((isset(\$legacy) ? \$legacy : \$stmts) as \$fl => \$fs)") !== false);
A('E-no-reserved-binds', strpos($MJ, "':by'") === false && strpos($MJ, '(:by)') === false && strpos($MJ, '= :by') === false);

// ============================================================================================ Z: the Files list's zip (jfpanel)
// A zip read back record by record: the end record, the central directory, each local header against it, each file's
// bytes against its CRC-32, and the entries one after another with nothing between them.
function jz_parse($z) {
    $n = strlen($z);
    if ($n < 22) return array('ok' => false, 'why' => 'shorter than an end record');
    $e = unpack('Vsig/vdisk/vcddisk/vthis/vtotal/Vcdsize/Vcdoff/vclen', substr($z, $n - 22, 22));
    if ($e['sig'] !== 0x06054b50) return array('ok' => false, 'why' => 'no end record');
    if ($e['this'] !== $e['total'] || $e['cdoff'] + $e['cdsize'] !== $n - 22) return array('ok' => false, 'why' => 'central directory misplaced');
    $p = $e['cdoff']; $out = array(); $next = 0;
    for ($i = 0; $i < $e['total']; $i++) {
        $c = unpack('Vsig/vmade/vneed/vflags/vmethod/vtime/vdate/Vcrc/Vcsize/Vusize/vnlen/vxlen/vclen/vdisk/vint/Vext/Voff', substr($z, $p, 46));
        if ($c['sig'] !== 0x02014b50) return array('ok' => false, 'why' => 'central record ' . $i);
        $name = substr($z, $p + 46, $c['nlen']);
        $p += 46 + $c['nlen'] + $c['xlen'] + $c['clen'];
        if ($c['off'] !== $next) return array('ok' => false, 'why' => 'entry ' . $i . ' at ' . $c['off'] . ', expected ' . $next);
        $l = unpack('Vsig/vneed/vflags/vmethod/vtime/vdate/Vcrc/Vcsize/Vusize/vnlen/vxlen', substr($z, $c['off'], 30));
        if ($l['sig'] !== 0x04034b50) return array('ok' => false, 'why' => 'local header ' . $i);
        if (substr($z, $c['off'] + 30, $l['nlen']) !== $name || $l['crc'] !== $c['crc'] || $l['csize'] !== $c['csize'] || $l['usize'] !== $c['usize']
            || $l['flags'] !== $c['flags'] || $l['method'] !== $c['method'] || $l['time'] !== $c['time'] || $l['date'] !== $c['date']) return array('ok' => false, 'why' => 'local and central differ, entry ' . $i);
        $data = substr($z, $c['off'] + 30 + $l['nlen'] + $l['xlen'], $c['csize']);
        $next = $c['off'] + 30 + $l['nlen'] + $l['xlen'] + $c['csize'];
        $out[] = array('name' => $name, 'data' => $data, 'crc_ok' => sprintf('%08x', $c['crc']) === hash('crc32b', $data) && strlen($data) === $c['csize'],
            'flags' => $c['flags'], 'method' => $c['method'], 'time' => $c['time'], 'date' => $c['date'], 'csize' => $c['csize'], 'usize' => $c['usize'], 'ext' => $c['ext']);
    }
    if ($p !== $n - 22) return array('ok' => false, 'why' => 'central directory size');
    if ($next !== $e['cdoff']) return array('ok' => false, 'why' => 'a gap before the central directory');
    return array('ok' => true, 'entries' => $out);
}
function jz_zip($user, $ids, array $more = array(), $admin = false) {
    return jf_run('files_zip', $user, array('method' => 'POST', 'admin' => $admin, 'body' => array('report_id' => 'jj', 'note_ids' => $ids) + $more));
}
function jz_hdr($r, $name) { return preg_match('/^' . preg_quote($name, '/') . ':\s*(.*)$/mi', $r['hdr'], $m) ? trim($m[1]) : null; }
function jz_csv($data) {
    if (substr($data, 0, 3) !== "\xEF\xBB\xBF") return null;
    $h = fopen('php://memory', 'w+'); fwrite($h, substr($data, 3)); rewind($h);
    $rows = array();
    while (($r = fgetcsv($h, 0, ',', '"', '')) !== false) { if ($r !== array(null)) $rows[] = $r; }
    fclose($h);
    return $rows;
}
function jz_names($p) { return $p['ok'] ? array_map(function ($e) { return $e['name']; }, $p['entries']) : array(); }
function jz_dos($t, $d) { return sprintf('%04d-%02d-%02d %02d:%02d:%02d', 1980 + ($d >> 9), ($d >> 5) & 15, $d & 31, $t >> 11, ($t >> 5) & 63, ($t & 31) * 2); }
function jz_audits($action) { $o = array(); foreach ($GLOBALS['AUDIT'] as $a) if ($a['action'] === $action) $o[] = $a; return $o; }

jf_reset(true);
$ZA = jf_bytes(1300000, 'za');    // two 1 MB pieces
$ZB = jf_bytes(70000, 'zb');
$ZC = jf_bytes(4000, 'zc');
$ZD = "plain text\r\nline 2\n";
list($z1, $zf1) = jf_stored(array('NOTE_TEXT' => 'Signed form attached', 'ATTACH_NAME' => 'scan.pdf'), $ZA, true);   // (nocopy) still with its second copy: read below, once the store's is not right
list($z2, $zf2) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'k1', 'ROW_SNAPSHOT' => '{"ID":"k1"}', 'CREATED_BY' => 'lee', 'AUTHOR_NAME' => 'Lee Park',
    'NOTE_TEXT' => 'Row file', 'ATTACH_NAME' => 'SCAN.pdf'), $ZB, true, array('FILE_NAME' => 'SCAN.pdf'));
$RES = "R\xC3\xA9sum\xC3\xA9.pdf";
list($z3, $zf3) = jf_stored(array('PARENT_ID' => $z1, 'NOTE_TEXT' => 'a reply with a file', 'ATTACH_NAME' => $RES), $ZC, null, array('FILE_NAME' => $RES));
$z4 = jf_note(array('FILE' => $ZD, 'ATTACH_NAME' => 'old notes.txt', 'ATTACH_MIME' => 'text/plain', 'NOTE_TEXT' => '=HYPERLINK("http://x","y")'));   // its note row only
list($zp, $zpf) = jf_stored(array('IS_PRIVATE' => 1, 'MENTIONS' => 'lee', 'NOTE_TEXT' => 'private file', 'ATTACH_NAME' => 'secret.pdf'), $ZB);
$zn = jf_note(array('NOTE_TEXT' => 'no file here'));
$LONG = str_repeat('long text ', 150) . 'END';
list($z5, $zf5) = jf_stored(array('NOTE_TEXT' => $LONG, 'ATTACH_NAME' => 'CON.pdf'), $ZC, null, array('FILE_NAME' => 'CON.pdf'));
list($z6, $zf6) = jf_stored(array('NOTE_TEXT' => '- dash first', 'ATTACH_NAME' => 'a:b?c.pdf'), $ZC, null, array('FILE_NAME' => 'a:b?c.pdf'));
$GLOBALS['JF_ROWREF'] = function ($sc, $k, $snap) { return $sc === 'row' ? 'ID: ' . $k : ''; };

$r = jz_zip('kim', array($z1, $z2, $z3, $z4));
$p = jz_parse($r['out']);
$en = $p['ok'] ? $p['entries'] : array();
A('Z-zip', $r['code'] === 200 && $r['thrown'] === '' && $p['ok'] && jz_names($p) === array('_index.csv', 'scan.pdf', 'SCAN (2).pdf', $RES, 'old notes.txt'),
    jf_brief($r) . ' ' . json_encode($p['ok'] ? jz_names($p) : $p));
A('Z-bytes', count($en) === 5 && $en[1]['data'] === $ZA && $en[2]['data'] === $ZB && $en[3]['data'] === $ZC && $en[4]['data'] === $ZD);
A('Z-crc-stored', $en && count(array_filter($en, function ($e) { return $e['crc_ok'] && $e['method'] === 0 && $e['csize'] === $e['usize'] && $e['ext'] === 0x20; })) === 5);
A('Z-utf8-flag', count($en) === 5 && ($en[3]['flags'] & 0x0800) && !($en[1]['flags'] & 0x0800) && $en[0]['flags'] === 0);
$cl = jz_hdr($r, 'Content-Length');
A('Z-length', $cl !== null && (int)$cl === strlen($r['out']) && jz_hdr($r, 'X-Penumbra-Zip-Bytes') === $cl && jz_hdr($r, 'X-Penumbra-Zip-Files') === '4', $cl . ' vs ' . strlen($r['out']));
$cd = (string)jz_hdr($r, 'Content-Disposition');
A('Z-headers', jz_hdr($r, 'Content-Type') === 'application/zip' && jz_hdr($r, 'X-Content-Type-Options') === 'nosniff' && jz_hdr($r, 'Cache-Control') === 'private, no-store'
    && preg_match('/^attachment; filename="jj journal files \d{4}-\d\d-\d\d\.zip"; filename\*=UTF-8\'\'jj%20journal%20files%20\d{4}-\d\d-\d\d\.zip$/', $cd), $r['hdr']);
if (class_exists('ZipArchive')) {
    $zpth = $TMP . DIRECTORY_SEPARATOR . 'z' . mt_rand() . '.zip'; file_put_contents($zpth, $r['out']);
    $za = new ZipArchive(); $zo = $za->open($zpth, ZipArchive::CHECKCONS);
    $zok = $zo === true && $za->numFiles === 5 && $za->getNameIndex(3) === $RES && $za->getFromIndex(1) === $ZA && $za->getFromIndex(4) === $ZD
        && $za->getFromName('_index.csv') === $en[0]['data'];
    if ($zo === true) $za->close();
    @unlink($zpth);
    A('Z-ziparchive', $zok, 'open: ' . var_export($zo, true));
} else echo "NOTE Z-ziparchive skipped: ZipArchive is not loaded (run.py loads php_zip)\n";
$csv = $en ? jz_csv($en[0]['data']) : null;
A('Z-index-shape', is_array($csv) && count($csv) === 5 && $csv[0] === array('File', 'Added as', 'Bytes', 'SHA-256', 'File type', 'Document type', 'Group', 'Document date', 'Expires', 'Version',
        'Note', 'Reply to note', 'Note by', 'Note added', 'Where', 'Private', 'Note text')   // (jfdoc)
    && strpos($en[0]['data'], "\r\n") !== false, json_encode($csv));
$n1row = jf_row('PENUMBRA_JOURNAL', $z1);
A('Z-index-row', is_array($csv) && $csv[1] === array('scan.pdf', 'scan.pdf', '1300000', hash('sha256', $ZA), 'application/pdf', '', '', '', '', '1', (string)$z1, '', 'Kim Doe (kim)', substr($n1row['CREATED_AT'], 0, 19), 'Report', '', 'Signed form attached'),
    json_encode(is_array($csv) ? $csv[1] : null));
A('Z-index-names', is_array($csv) && $csv[2][0] === 'SCAN (2).pdf' && $csv[2][1] === 'SCAN.pdf' && $csv[2][12] === 'Lee Park (lee)' && $csv[2][14] === 'Row: ID: k1'
    && $csv[3][0] === $RES && $csv[3][11] === (string)$z1, json_encode($csv));
A('Z-index-formula', is_array($csv) && $csv[4][16] === "'=HYPERLINK(\"http://x\",\"y\")" && $csv[4][4] === 'text/plain', json_encode(is_array($csv) ? $csv[4] : null));
A('Z-dos-time', count($en) === 5 && jz_dos($en[1]['time'], $en[1]['date']) === substr($n1row['CREATED_AT'], 0, 17) . sprintf('%02d', intdiv((int)substr($n1row['CREATED_AT'], 17, 2), 2) * 2),
    count($en) ? jz_dos($en[1]['time'], $en[1]['date']) . ' vs ' . $n1row['CREATED_AT'] : '');
$za1 = jz_audits('JOURNAL_FILES_ZIP');
$zaj = $za1 ? json_decode($za1[0]['after'], true) : null;
A('Z-audit', count($za1) === 1 && $za1[0]['rid'] === 100 && is_array($zaj) && $zaj['files'] === 4 && $zaj['bytes'] === strlen($ZA) + strlen($ZB) + strlen($ZC) + strlen($ZD)
    && $zaj['private'] === 0 && $zaj['part'] === null && $zaj['items'] === ' ' . $zf1 . ':' . $z1 . ' ' . $zf2 . ':' . $z2 . ' ' . $zf3 . ':' . $z3 . ' 0:' . $z4 . ' '
    && stripos($za1[0]['after'], 'scan') === false && strpos($za1[0]['msg'], 'Downloaded 4 journal files as a zip (') === 0, json_encode($za1));
A('Z-audit-row', jf_n("SELECT COUNT(*) FROM NC_REPORTING.PENUMBRA_AUDIT WHERE ACTION = 'JOURNAL_FILES_ZIP' AND USER_ID = 'kim' AND REPORT_ID = 100") === 1);
A('Z-writes-nothing', jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE DELETED_AT IS NOT NULL OR HOLD_AT IS NOT NULL") === 0);

$r = jz_zip('kim', array($z3, $z1, $z1));
$p = jz_parse($r['out']);
A('Z-order-once', $p['ok'] && jz_names($p) === array('_index.csv', $RES, 'scan.pdf') && jz_hdr($r, 'X-Penumbra-Zip-Files') === '2', json_encode(jz_names($p)));
$r = jz_zip('lee', array($zp));
$p = jz_parse($r['out']); $csv = $p['ok'] ? jz_csv($p['entries'][0]['data']) : null; $za1 = jz_audits('JOURNAL_FILES_ZIP');
A('Z-private-audience', $r['code'] === 200 && $p['ok'] && $p['entries'][1]['data'] === $ZB && $csv[1][15] === 'Private thread'
    && count($za1) === 1 && json_decode($za1[0]['after'], true)['private'] === 1 && stripos($za1[0]['after'], 'secret') === false, jf_brief($r));
$r = jz_zip('pat', array($zp));
A('Z-private-stranger', $r['code'] === 409 && $r['j']['code'] === 'changed' && $r['j']['gone'] === 1 && !jz_audits('JOURNAL_FILES_ZIP') && strpos($r['hdr'], 'application/zip') === false, jf_brief($r));
$r = jz_zip('pat', array($z1, $zp));
A('Z-stranger-mixed', $r['code'] === 409 && $r['j']['gone'] === 1 && !jz_audits('JOURNAL_FILES_ZIP') && strpos($r['j']['message'], 'One of the files is no longer') === 0, jf_brief($r));
$r = jz_zip('kim', array($zn));
A('Z-no-file', $r['code'] === 409 && $r['j']['code'] === 'changed', jf_brief($r));
$zu = jf_note(array('ATTACH_NAME' => 'unsized.pdf', 'ATTACH_MIME' => 'application/pdf'));
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_SIZE = NULL WHERE ID = ?', array($zu));
$r = jz_zip('kim', array($zu));
A('Z-unsized', $r['code'] === 409 && $r['j']['gone'] === 1 && !jz_audits('JOURNAL_FILES_ZIP'), jf_brief($r));
$zx = jf_note(array('FILE' => $ZD, 'ATTACH_NAME' => '_INDEX.CSV', 'ATTACH_MIME' => 'text/plain'));
$r = jz_zip('kim', array($zx)); $p = jz_parse($r['out']);
A('Z-index-name-taken', $p['ok'] && jz_names($p) === array('_index.csv', '_INDEX (2).CSV'), json_encode(jz_names($p)));
$r = jz_zip('kim', array($z1, 999999));
A('Z-unknown', $r['code'] === 409 && $r['j']['gone'] === 1, jf_brief($r));
$bad = array();
foreach (array(array('abc'), array(), array(0), array(-3), array('1 OR 1=1'), array(array(1)), 'x') as $ids) { $r = jz_zip('kim', $ids); if ($r['code'] !== 400) $bad[] = json_encode($ids) . ' ' . $r['code']; }
$r = jf_run('files_zip', 'kim', array('method' => 'POST', 'body' => array('report_id' => 'jj')));
if ($r['code'] !== 400) $bad[] = 'none ' . $r['code'];
A('Z-bad-ids', !$bad, implode('; ', $bad));
$r = jf_run('files_zip', 'kim', array('method' => 'GET', 'body' => array('report_id' => 'jj', 'note_ids' => array($z1))));
A('Z-post-only', $r['code'] === 405 && !jz_audits('JOURNAL_FILES_ZIP'), jf_brief($r));
$r = jf_run('files_zip', 'kim', array('method' => 'POST', 'body' => array('note_ids' => array($z1))));
A('Z-report-required', $r['code'] === 400, jf_brief($r));
$r = jz_zip('kim', range(1, JOURNAL_FILES_ZIP_MAX_FILES + 1));
A('Z-too-many', $r['code'] === 413 && $r['j']['code'] === 'too_many' && $r['j']['max_files'] === 500 && $r['j']['max_bytes'] === 100 * 1048576, jf_brief($r));
$zb1 = jf_note(array('ATTACH_NAME' => 'big1.pdf', 'ATTACH_MIME' => 'application/pdf', 'ATTACH_SIZE' => 60 * 1048576, 'ATTACH_SHA256' => str_repeat('a', 64)));
$zb2 = jf_note(array('ATTACH_NAME' => 'big2.pdf', 'ATTACH_MIME' => 'application/pdf', 'ATTACH_SIZE' => 60 * 1048576, 'ATTACH_SHA256' => str_repeat('b', 64)));
$r = jz_zip('kim', array($zb1, $zb2));
A('Z-too-big', $r['code'] === 413 && $r['j']['code'] === 'too_big' && strpos($r['j']['message'], 'at most 100.0 MB of files, and these are 120.0 MB') !== false && !jz_audits('JOURNAL_FILES_ZIP'), jf_brief($r));
$r = jz_zip('kim', array($z1), array('part' => '2/3'));
$cd = (string)jz_hdr($r, 'Content-Disposition'); $za1 = jz_audits('JOURNAL_FILES_ZIP');
A('Z-part', strpos($cd, ' (part 2 of 3).zip"') !== false && strpos($cd, '%28part%202%20of%203%29.zip') !== false && json_decode($za1[0]['after'], true)['part'] === '2/3'
    && strpos($za1[0]['msg'], ', part 2 of 3') !== false, $cd);
$bad = array();
foreach (array('4/3', '0/3', '1/1', '2', 'x/y', '1/3/4') as $pt) { $r = jz_zip('kim', array($z1), array('part' => $pt)); if ($r['code'] !== 200 || strpos((string)jz_hdr($r, 'Content-Disposition'), '(part') !== false) $bad[] = $pt; }
A('Z-part-odd', !$bad, implode(', ', $bad));
$r = jz_zip('kim', array($z5, $z6));
$p = jz_parse($r['out']); $csv = $p['ok'] ? jz_csv($p['entries'][0]['data']) : null;
A('Z-names-windows', $p['ok'] && jz_names($p) === array('_index.csv', '_CON.pdf', 'a_b_c.pdf') && $csv[1][1] === 'CON.pdf' && $csv[2][1] === 'a:b?c.pdf', json_encode(jz_names($p)));
A('Z-long-text', is_array($csv) && $csv[1][16] === $LONG && $csv[2][16] === "'- dash first", json_encode(is_array($csv) ? array(strlen($csv[1][16]), $csv[2][16]) : null));   // (jfdoc) 5 columns on

// a file whose store copy is not right comes from its note's own copy; with neither right, the zip stops short
$DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array(jf_bytes(strlen($ZA), 'spoilt'), $zf1));
$r = jz_zip('kim', array($z1));
$p = jz_parse($r['out']);
A('Z-store-bad-note-copy', $r['code'] === 200 && $p['ok'] && $p['entries'][1]['data'] === $ZA && (bool)preg_grep('/does not match its SHA-256/', $r['logs']), jf_brief($r));
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_DATA = ? WHERE ID = ?', array(jf_bytes(strlen($ZA), 'spoilt2'), $z1));
$r = jz_zip('kim', array($z2, $z1));
$cl = (int)jz_hdr($r, 'Content-Length'); $p = jz_parse($r['out']); $zs = jz_audits('JOURNAL_FILES_ZIP_STOP');
A('Z-damaged-stops-short', $r['code'] === 200 && !$p['ok'] && strlen($r['out']) < $cl && substr($r['out'], -strlen($ZB)) === $ZB
    && count($zs) === 1 && json_decode($zs[0]['after'], true) === array('note_id' => $z1, 'file_id' => $zf1, 'why' => 'damaged') && count(jz_audits('JOURNAL_FILES_ZIP')) === 1
    && (bool)preg_grep('/stopped at the file of note ' . $z1 . ' \(damaged\)/', $r['logs']), strlen($r['out']) . '/' . $cl . ' ' . json_encode($zs));
$DB->x('UPDATE PENUMBRA_FILES SET DELETED_AT = ? WHERE ID = ?', array('2026-12-19 09:00:00.000000', $zf2));
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_DATA = NULL WHERE ID = ?', array($z2));
$r = jz_zip('kim', array($z2)); $zs = jz_audits('JOURNAL_FILES_ZIP_STOP');
A('Z-missing-stops', !jz_parse($r['out'])['ok'] && count($zs) === 1 && json_decode($zs[0]['after'], true)['why'] === 'missing', json_encode($zs));
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_SIZE = ? WHERE ID = ?', array(strlen($ZC) + 1, $z3));
$r = jz_zip('kim', array($z3)); $zs = jz_audits('JOURNAL_FILES_ZIP_STOP');
A('Z-size-wrong-stops', !jz_parse($r['out'])['ok'] && count($zs) === 1 && in_array(json_decode($zs[0]['after'], true)['why'], array('read', 'damaged'), true)
    && strlen($r['out']) < (int)jz_hdr($r, 'Content-Length'), json_encode($zs));
$GLOBALS['JF_NOVIEW'] = true; $r = jz_zip('kim', array($z4)); $GLOBALS['JF_NOVIEW'] = false;
A('Z-no-access', $r['code'] === 403 && !jz_audits('JOURNAL_FILES_ZIP'), jf_brief($r));
$GLOBALS['JF_JOFF'] = true; $r = jz_zip('kim', array($z4)); $GLOBALS['JF_JOFF'] = false;
A('Z-journal-off', $r['code'] === 403 && !jz_audits('JOURNAL_FILES_ZIP'), jf_brief($r));

// before the store: every file on its note row
jf_reset(false);
$zo1 = jf_note(array('FILE' => $ZB, 'ATTACH_NAME' => 'before.pdf'));
$r = jz_zip('kim', array($zo1)); $p = jz_parse($r['out']); $za1 = jz_audits('JOURNAL_FILES_ZIP');
A('Z-no-store', $r['code'] === 200 && $p['ok'] && $p['entries'][1]['data'] === $ZB && json_decode($za1[0]['after'], true)['items'] === ' 0:' . $zo1 . ' ', jf_brief($r));

// ============================================================================================ Y: a file's history (jfpanel)
function jy_hist($user, array $get, $admin = false) { return jf_run('file_history', $user, array('method' => 'GET', 'admin' => $admin, 'get' => $get + array('report_id' => 'jj'))); }
function jy_kinds($r) { return is_array($r['j']) && isset($r['j']['events']) ? array_map(function ($e) { return $e['kind'] . ($e['kind'] === 'download' || $e['kind'] === 'zip' ? ':' . $e['by'] : ''); }, $r['j']['events']) : null; }
jf_reset(true);
list($y1, $yf1) = jf_stored(array('NOTE_TEXT' => 'history file', 'ATTACH_NAME' => 'h.pdf'), $ZB, null, array('FILE_NAME' => 'h.pdf'));
$trap = 'x ' . $yf1 . ':y.pdf';   // a name holding " <file id>:" - a zip row's needle for that file
list($y2, $yf2) = jf_stored(array('NOTE_TEXT' => 'other', 'ATTACH_NAME' => $trap), $ZC, null, array('FILE_NAME' => $trap));
list($yp, $ypf) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'private', 'ATTACH_NAME' => 'p.pdf'), $ZC, null, array('FILE_NAME' => 'p.pdf'));
$yr = jf_run('attachment', 'kim', array('method' => 'GET', 'get' => array('note_id' => $y1)));
jf_run('attachment', 'lee', array('method' => 'GET', 'get' => array('note_id' => $y1)));
jf_run('attachment', 'pat', array('method' => 'GET', 'get' => array('note_id' => $yp)));
jf_run('attachment', 'kim', array('method' => 'GET', 'get' => array('note_id' => $y2)));
jz_zip('kim', array($y1, $y2));
A('Y-setup', $yr['code'] === 200 && jf_n("SELECT COUNT(*) FROM NC_REPORTING.PENUMBRA_AUDIT") === 5, jf_brief($yr) . ' ' . jf_n("SELECT COUNT(*) FROM NC_REPORTING.PENUMBRA_AUDIT"));
$r = jy_hist('owner', array('note_id' => $y1));
A('Y-editor', $r['code'] === 200 && jy_kinds($r) === array('zip:kim', 'download:lee', 'download:kim', 'added') && $r['j']['partial'] === false
    && $r['j']['file']['name'] === 'h.pdf' && $r['j']['file']['file_id'] === $yf1 && $r['j']['file']['note_id'] === $y1 && $r['j']['file']['deleted'] === false
    && !isset($r['j']['file']['hold']), jf_brief($r));
A('Y-names', $r['code'] === 200 && $r['j']['events'][0]['by_name'] === 'Kim Doe' && $r['j']['events'][1]['by_name'] === 'Lee Park' && !isset($r['j']['events'][0]['id'])
    && $r['j']['events'][0]['files'] === 2 && $r['j']['events'][0]['bytes'] === strlen($ZB) + strlen($ZC), json_encode($r['j']['events'] ?? null));
$r = jy_hist('owner', array('note_id' => $y2));
A('Y-name-trap', $r['code'] === 200 && jy_kinds($r) === array('zip:kim', 'download:kim', 'added'), json_encode(jy_kinds($r)));
$r = jy_hist('pat', array('note_id' => $y1));
A('Y-viewer-refused', $r['code'] === 403 && !isset($r['j']['events']), jf_brief($r));
$r = jy_hist('adm', array('note_id' => $yp), true);
A('Y-private-stranger', $r['code'] === 404 && $r['j']['code'] === 'gone', jf_brief($r));
$r = jy_hist('owner', array('note_id' => 999999));
A('Y-gone', $r['code'] === 404, jf_brief($r));
$yn = jf_note(array('NOTE_TEXT' => 'a note without a file'));
$r = jy_hist('owner', array('note_id' => $yn));
A('Y-no-file', $r['code'] === 404 && $r['j']['code'] === 'gone', jf_brief($r));
$DB->x('INSERT INTO NC_REPORTING.PENUMBRA_AUDIT (REPORT_ID, ACTION, "AFTER", USER_ID, "TIMESTAMP") VALUES (200, ?, ?, ?, ?)',
    array('JOURNAL_FILE', json_encode(array('note_id' => $y1, 'inline' => 0, 'file_id' => $yf1)), 'zed', '2026-12-19 10:59:00.000000'));   // another report's
$r = jy_hist('owner', array('note_id' => $y1));
A('Y-other-report', $r['code'] === 200 && jy_kinds($r) === array('zip:kim', 'download:lee', 'download:kim', 'added'), json_encode(jy_kinds($r)));
$r = jy_hist('owner', array());
A('Y-which', $r['code'] === 404, jf_brief($r));
// a private thread's file, to someone in it who edits the report: its refusal to a stranger is in its history
$DB->x("UPDATE PENUMBRA_JOURNAL SET MENTIONS = 'owner' WHERE ID = ?", array($yp));
$r = jy_hist('owner', array('note_id' => $yp));
A('Y-private-audience', $r['code'] === 200 && jy_kinds($r) === array('refused', 'added') && $r['j']['events'][0]['why'] === 'private' && $r['j']['events'][0]['by'] === 'pat', jf_brief($r));

// holds: an administrator's to see
jf_run('file_hold', 'adm', array('admin' => true, 'body' => array('report_id' => 'jj', 'file_id' => $yf1, 'hold' => 1, 'reason' => 'audit 2026')));
jf_run('file_hold', 'adm', array('admin' => true, 'body' => array('report_id' => 'jj', 'all' => 1, 'hold' => 1, 'reason' => 'records request')));
list($y3, $yf3) = jf_stored(array('NOTE_TEXT' => 'added during the hold', 'ATTACH_NAME' => 'late.pdf'), $ZC);
jf_run('file_hold', 'adm', array('admin' => true, 'body' => array('report_id' => 'jj', 'all' => 1, 'hold' => 0)));
$r = jy_hist('adm', array('note_id' => $y1), true);
$hk = is_array($r['j']) ? array_values(array_filter($r['j']['events'], function ($e) { return in_array($e['kind'], array('hold', 'release'), true); })) : array();
A('Y-admin-holds', $r['code'] === 200 && count($hk) === 3 && $hk[0]['kind'] === 'release' && $hk[0]['scope'] === 'report' && $hk[1]['kind'] === 'hold' && $hk[1]['scope'] === 'report'
    && $hk[1]['reason'] === 'records request' && $hk[2]['scope'] === 'file' && $hk[2]['reason'] === 'audit 2026'
    && $r['j']['file']['hold']['reason'] === 'audit 2026' && $r['j']['file']['hold']['report'] === false, json_encode($hk));
$r = jy_hist('owner', array('note_id' => $y1));
A('Y-holds-admins-only', $r['code'] === 200 && jy_kinds($r) === array('zip:kim', 'download:lee', 'download:kim', 'added') && !isset($r['j']['file']['hold']), json_encode(jy_kinds($r)));
$r = jy_hist('adm', array('note_id' => $y3), true);
A('Y-report-hold-since', $r['code'] === 200 && jy_kinds($r) === array('release', 'added'), json_encode(jy_kinds($r)));

// deleted, then restored: the kept file's history by its store row, then the note's again
$rd = jf_run('delete', 'kim', array('body' => array('note_id' => $y2)));
$r = jy_hist('owner', array('file_id' => $yf2));
A('Y-kept', $rd['code'] === 200 && $r['code'] === 200 && jy_kinds($r) === array('deleted', 'zip:kim', 'download:kim', 'added') && $r['j']['file']['deleted'] === true
    && $r['j']['file']['note_id'] === $y2 && $r['j']['file']['deleted_by'] === 'kim', jf_brief($r));
$r = jy_hist('pat', array('file_id' => $yf2));
A('Y-kept-viewer', $r['code'] === 403, jf_brief($r));
$rr = jf_run('file_restore', 'owner', array('body' => array('report_id' => 'jj', 'file_id' => $yf2)));
$r = jy_hist('owner', array('note_id' => $y2));
A('Y-restored', $rr['code'] === 200 && $r['code'] === 200 && jy_kinds($r) === array('restored', 'deleted', 'zip:kim', 'download:kim', 'added'), jf_brief($rr) . ' ' . json_encode(jy_kinds($r)));
$r = jy_hist('owner', array('note_id' => $y1));   // y2's restore row names "x <yf1>:y.pdf": not y1's
A('Y-restore-trap', $r['code'] === 200 && !array_intersect(array('restored', 'deleted'), (array)jy_kinds($r)) && jy_kinds($r) === array('zip:kim', 'download:lee', 'download:kim', 'added'),
    json_encode(jy_kinds($r)));
// a kept file with no copy of its note: an administrator's alone
$DB->x('UPDATE PENUMBRA_FILES SET NOTE_COPY = NULL WHERE ID = ?', array($yf2));
$rd = jf_run('delete', 'kim', array('body' => array('note_id' => $y2)));
$DB->x('UPDATE PENUMBRA_FILES SET NOTE_COPY = NULL WHERE ID = ?', array($yf2));
$r = jy_hist('owner', array('file_id' => $yf2)); $ra = jy_hist('adm', array('file_id' => $yf2), true);
A('Y-kept-no-copy', $rd['code'] === 200 && $r['code'] === 404 && $ra['code'] === 200 && $ra['j']['file']['note_id'] === null
    && jy_kinds($ra) === array('restored', 'release', 'hold', 'zip:kim', 'download:kim', 'added'),
    jf_brief($r) . ' ' . jf_brief($ra));
// a private thread's deleted file: its history is no one's here (privnote D7)
jf_run('file_hold', 'adm', array('admin' => true, 'body' => array('report_id' => 'jj', 'file_id' => $ypf, 'hold' => 1, 'reason' => 'keep')));
$rd = jf_run('delete', 'kim', array('body' => array('note_id' => $yp)));
$r = jy_hist('adm', array('file_id' => $ypf), true);
A('Y-kept-private', $rd['code'] === 200 && jf_row('PENUMBRA_FILES', $ypf) !== null && $r['code'] === 404, jf_brief($rd) . ' ' . jf_brief($r));
// a zip stopped at the file, and the newest 300 only
$DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array(jf_bytes(strlen($ZC), 'bad'), $yf3));
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_DATA = NULL WHERE ID = ?', array($y3));
jz_zip('kim', array($y3));
$r = jy_hist('owner', array('note_id' => $y3));
A('Y-zip-stop', $r['code'] === 200 && jy_kinds($r) === array('zip_stop', 'zip:kim', 'added') && $r['j']['events'][0]['why'] === 'damaged', json_encode(jy_kinds($r)));
for ($i = 0; $i < JOURNAL_FILE_HISTORY_MAX + 5; $i++) {
    $DB->x('INSERT INTO NC_REPORTING.PENUMBRA_AUDIT (REPORT_ID, ACTION, "AFTER", USER_ID, "TIMESTAMP") VALUES (100, ?, ?, ?, ?)',
        array('JOURNAL_FILE', json_encode(array('note_id' => $y1, 'inline' => 0, 'mime' => 'application/pdf', 'size' => strlen($ZB), 'name' => 'h.pdf')), 'lee', '2026-12-19 11:00:00.' . sprintf('%06d', $i)));
}
$r = jy_hist('owner', array('note_id' => $y1));
A('Y-partial', $r['code'] === 200 && $r['j']['partial'] === true && count($r['j']['events']) === JOURNAL_FILE_HISTORY_MAX + 1 && end($r['j']['events'])['kind'] === 'added' && $r['j']['max'] === 300,
    is_array($r['j']) ? count($r['j']['events']) . ' ' . json_encode($r['j']['partial']) : jf_brief($r));
A('Y-writes-nothing', !$r['audit'] && $r['code'] === 200);
// before the store: a file on its note row, its zips found by " 0:<note>"
jf_reset(false);
$yo = jf_note(array('FILE' => $ZB, 'ATTACH_NAME' => 'row.pdf'));
jf_run('attachment', 'lee', array('method' => 'GET', 'get' => array('note_id' => $yo)));
jz_zip('kim', array($yo));
$r = jy_hist('owner', array('note_id' => $yo));
A('Y-no-store', $r['code'] === 200 && jy_kinds($r) === array('zip:kim', 'download:lee', 'added') && $r['j']['file']['file_id'] === null, jf_brief($r));

// ============================================================================================ N: the list's word on files (jfpanel)
jf_reset(true);
list($q1, $qf1) = jf_stored(array(), $ZC);
list($q2, $qf2) = jf_stored(array(), $ZC);
list($q3, $qf3) = jf_stored(array(), $ZC);
jf_run('file_hold', 'adm', array('admin' => true, 'body' => array('report_id' => 'jj', 'file_id' => $qf1, 'hold' => 1, 'reason' => 'own hold')));
jf_run('file_hold', 'adm', array('admin' => true, 'body' => array('report_id' => 'jj', 'all' => 1, 'hold' => 1, 'reason' => 'the report')));
jf_run('delete', 'kim', array('body' => array('note_id' => $q3)));
$rep = journalGetReport('conn', 'jj');
$ia = journalFilesPanelInfo($rep, 'adm', true);
A('N-info-admin', is_array($ia) && $ia['zip'] === array('max_files' => 500, 'max_bytes' => 100 * 1048576) && $ia['history'] === true && is_array($ia['held'][$qf1])
    && $ia['held'][$qf1]['reason'] === 'own hold' && $ia['held'][$qf2] === 'r' && !isset($ia['held'][$qf3]) && $ia['hold']['report']['reason'] === 'the report', json_encode($ia));
$io = journalFilesPanelInfo($rep, 'owner', false);
A('N-info-owner', is_array($io) && $io['history'] === true && !isset($io['held']) && !isset($io['hold']) && $io['zip']['max_files'] === 500, json_encode($io));
$iv = journalFilesPanelInfo($rep, 'pat', false);
A('N-info-viewer', is_array($iv) && $iv['history'] === false && !isset($iv['held']) && $iv['deleted'] === 0, json_encode($iv));
A('N-info-json', is_string(json_encode($ia)) && strpos(json_encode($ia), '"held":{"' . $qf1 . '":{') !== false, json_encode($ia));
A('N-fileidsel', journalFileIdSel() === ', ATTACH_FILE_ID');
jf_dict(false); $off = journalFileIdSel(); jf_dict(true);
$DB->dictFail = true; try { $fails = journalFileIdSel(); } catch (Throwable $te) { $fails = 'threw: ' . $te->getMessage(); } $DB->dictFail = false;
A('N-fileidsel-safe', $off === '' && $fails === '', json_encode(array($off, $fails)));
A('N-list-select', strpos($MJ, "journalShaSel() . journalFileIdSel() : '';   // (jfpanel) its store row") !== false
    && strpos($MJ, "'files'     => journalFilesPanelInfo(\$report, \$currentUserKey, \$isAdmin, \$rows),") !== false);

// ============================================================================================ V: document types, expiry dates, versions (jfdoc)
function jv_n($x) { return is_array($x) ? count($x) : -1; }   // a list's length; -1 when it is not a list (the check fails, the suite goes on)
$TD = date('Y-m-d');   // the expiry a type's months give is counted from PHP's day (the stand-in's clock is the database's)

// ---- V1: the pure parts
A('V-ymd', journalYmd('2026-02-28') === '2026-02-28' && journalYmd(' 2026-03-01 ') === '2026-03-01' && journalYmd('') === '' && journalYmd(null) === ''
    && journalYmd('2026-02-30') === false && journalYmd('2026-2-3') === false && journalYmd('1899-12-31') === false && journalYmd('2101-01-01') === false
    && journalYmd(array()) === false && journalYmd(true) === false && journalYmd('2026-01-01x') === false && journalYmd('2028-02-29') === '2028-02-29');
A('V-add-months', journalAddMonths('2026-01-31', 1) === '2026-02-28' && journalAddMonths('2028-01-31', 1) === '2028-02-29' && journalAddMonths('2026-12-19', 12) === '2027-12-19'
    && journalAddMonths('2026-11-30', 3) === '2027-02-28' && journalAddMonths('2026-03-31', 600) === '2076-03-31' && journalAddMonths('2026-08-31', 1) === '2026-09-30'
    && journalAddMonths('2026-12-31', 2) === '2027-02-28' && journalAddMonths('x', 1) === '');
$e = null;
$c = journalFileSettingsClean(array('types' => array(array('name' => "  Training \t cert ", 'group' => 'HR', 'months' => '12'), array('name' => 'Badge', 'group' => '', 'months' => 0),
    array('name' => 'Waiver', 'months' => null)), 'notify' => array(' Kim ', 'kim', 'lee', '')), $e);
A('V-clean-ok', $e === array() && $c === array('types' => array(array('name' => 'Training cert', 'group' => 'HR', 'months' => 12), array('name' => 'Badge', 'group' => '', 'months' => null),
    array('name' => 'Waiver', 'group' => '', 'months' => null)), 'notify' => array('kim', 'lee')), json_encode(array($c, $e)));
$c = journalFileSettingsClean(array('types' => array(array('name' => ''), array('name' => 'A', 'months' => 601), array('name' => 'Dup', 'group' => 'X'), array('name' => 'dup', 'group' => 'x'),
    array('name' => str_repeat('n', 101)), array('name' => 'G', 'group' => str_repeat('g', 101)), 'x', array('name' => 'M', 'months' => '-3'), array('name' => 'T', 'months' => true)),
    'notify' => array('bad id!', 'ok1', 'x')), $e);
A('V-clean-errors', $c === array('types' => array(array('name' => 'Dup', 'group' => 'X', 'months' => null)), 'notify' => array('ok1')) && $e === array(
    'Document type 1 needs a name, at most 100 characters.', '"A" is valid for a whole number of months, 1 to 600, or has no end.', '"dup" is listed twice in x.',
    'Document type 5 needs a name, at most 100 characters.', 'The group of "G" is at most 100 characters.', 'Document type 7 needs a name, at most 100 characters.',
    '"M" is valid for a whole number of months, 1 to 600, or has no end.', '"T" is valid for a whole number of months, 1 to 600, or has no end.',
    '"bad id!" is not a Unity ID.', '"x" is not a Unity ID.'), json_encode(array($c, $e)));
$many = array(); for ($i = 1; $i <= 101; $i++) $many[] = array('name' => 'T' . $i);
$ppl = array(); for ($i = 1; $i <= 51; $i++) $ppl[] = 'p' . $i;
$c = journalFileSettingsClean(array('types' => $many, 'notify' => $ppl), $e);
A('V-clean-caps', jv_n($c['types'] ?? null) === 100 && jv_n($c['notify'] ?? null) === 50 && $e === array('A report lists at most 100 document types.', 'At most 50 people are told of expiring files.'), json_encode($e));
$tl = array(array('name' => 'Training cert', 'group' => 'HR', 'months' => 12), array('name' => 'Badge', 'group' => '', 'months' => null), array('name' => 'Waiver', 'group' => '', 'months' => 1));
A('V-type-find', journalDocTypeFind($tl, 'hr', ' TRAINING CERT ') === $tl[0] && journalDocTypeFind($tl, '', 'badge') === $tl[1] && journalDocTypeFind($tl, '', 'Training cert') === null
    && journalDocTypeFind($tl, 'HR', 'Badge') === null);
$err = '';
$d = journalFileDocInput(array('doc_type' => 'training cert', 'doc_group' => 'hr', 'doc_date' => '2026-01-31'), $tl, '2026-12-19', $err);
A('V-doc-months-from-date', $d === array('DOC_TYPE' => 'Training cert', 'CATEGORY' => 'HR', 'DOC_DATE' => '2026-01-31', 'EXPIRES_ON' => '2027-01-31'), json_encode($d));
$d = journalFileDocInput(array('doc_type' => 'Training cert', 'doc_group' => 'HR'), $tl, '2026-12-19', $err);
A('V-doc-months-from-today', is_array($d) && $d['EXPIRES_ON'] === '2027-12-19' && $d['DOC_DATE'] === null, json_encode($d));
$d = journalFileDocInput(array('doc_type' => 'Training cert', 'doc_group' => 'HR', 'expires_on' => ''), $tl, '2026-12-19', $err);
A('V-doc-no-end-sent', is_array($d) && $d['EXPIRES_ON'] === null && $d['DOC_TYPE'] === 'Training cert', json_encode($d));
$d = journalFileDocInput(array('doc_type' => 'Badge', 'expires_on' => '2027-05-01'), $tl, '2026-12-19', $err);
A('V-doc-own-date', $d === array('DOC_TYPE' => 'Badge', 'CATEGORY' => null, 'DOC_DATE' => null, 'EXPIRES_ON' => '2027-05-01'), json_encode($d));
$d = journalFileDocInput(array('doc_type' => 'Badge'), $tl, '2026-12-19', $err);
A('V-doc-type-no-months', is_array($d) && $d['EXPIRES_ON'] === null, json_encode($d));
$d = journalFileDocInput(array(), $tl, '2026-12-19', $err);
A('V-doc-none', $d === array('DOC_TYPE' => null, 'CATEGORY' => null, 'DOC_DATE' => null, 'EXPIRES_ON' => null) && $err === '', json_encode($d));
$bad = array(
    array(array('doc_type' => 'Nope'), 'The document type "Nope" is not on this report\'s list: pick one of its types, or none.'),
    array(array('doc_type' => 'Badge', 'doc_group' => 'HR'), 'The document type "Badge" is not on this report\'s list: pick one of its types, or none.'),
    array(array('doc_date' => '2026-02-30'), 'The document\'s date is not a date (YYYY-MM-DD, from 1900 to 2100).'),
    array(array('expires_on' => 'soon'), 'The expiry date is not a date (YYYY-MM-DD, from 1900 to 2100).'),
    array(array('doc_date' => '2026-05-01', 'expires_on' => '2026-04-30'), 'A file cannot expire before the document\'s own date.'));
$why = array();
foreach ($bad as $b) { $err = ''; $d = journalFileDocInput($b[0], $tl, '2026-12-19', $err); if ($d !== null || $err !== $b[1]) $why[] = $err; }
A('V-doc-refusals', !$why, json_encode($why));
A('V-can-edit', journalFileCanEdit('kim', false, false, array('KIM', null, 'lee')) && journalFileCanEdit('x', true, false, array()) && journalFileCanEdit('x', false, true, array())
    && !journalFileCanEdit('pat', false, false, array('kim', 'lee', null)) && !journalFileCanEdit('', false, false, array('')));
A('V-root', journalFileRoot(array('ID' => 5, 'VERSION_OF' => null)) === 5 && journalFileRoot(array('ID' => 9, 'VERSION_OF' => '5')) === 5 && journalFileRoot(array('ID' => 7, 'VERSION_OF' => '')) === 7);

// the add action and journalUploadCheck refuse a file in the same words
$addBody = $BODIES['add'];
$miss = array();
foreach (array("'Invalid file upload.'", "'The file is empty.'", "'The file could not be read or is too large.'", 'journalAttachTypeOf(', 'journalAttachRefusal(',
    "'The file upload failed (error ' . \$ue . '). Please try again.'", "'The file is too large (max ' . (JOURNAL_ATTACH_MAX_BYTES / (1024 * 1024)) . ' MB).'",
    ) as $m) {
    if (strpos($addBody, $m) === false) $miss[] = 'add: ' . $m;
    if (strpos(jf_lift($MJ, 'function journalUploadCheck(', true), $m) === false) $miss[] = 'journalUploadCheck: ' . $m;   // (fsweep) both, not the add action alone
}
A('V-upload-check-words', !$miss, json_encode($miss));
jf_reset(true);
$why = array();
$ep = $TMP . DIRECTORY_SEPARATOR . 'empty' . mt_rand() . '.bin'; file_put_contents($ep, '');
$sp = $TMP . DIRECTORY_SEPARATOR . 'small' . mt_rand() . '.bin'; file_put_contents($sp, 'abc');
foreach (array(
    array('name' => 'e.pdf', 'type' => 'application/pdf', 'tmp_name' => $ep, 'error' => UPLOAD_ERR_OK, 'size' => 0),
    array('name' => 'p.pdf', 'type' => 'application/pdf', 'tmp_name' => $sp, 'error' => UPLOAD_ERR_PARTIAL, 'size' => 3),
    array('name' => 'i.pdf', 'type' => 'application/pdf', 'tmp_name' => '', 'error' => UPLOAD_ERR_INI_SIZE, 'size' => 0),
    array('name' => 'n.pdf', 'type' => 'application/pdf', 'tmp_name' => $TMP . DIRECTORY_SEPARATOR . 'not-there.bin', 'error' => UPLOAD_ERR_OK, 'size' => 3),
    array('name' => 'b.pdf', 'type' => 'application/pdf', 'tmp_name' => $sp, 'error' => UPLOAD_ERR_OK, 'size' => JOURNAL_ATTACH_MAX_BYTES + 1)) as $fe) {
    $r = jf_run('add', 'kim', array('post' => array('report_id' => 'jj', 'note_text' => 'x'), 'files' => array('attachment' => $fe)));
    $chk = journalUploadCheck($fe);
    if (!isset($chk['error']) || $r['code'] !== 400 || $r['j']['message'] !== $chk['error']) $why[] = array($fe['name'], $r['j'], $chk);
}
A('V-upload-check-same', !$why && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0, json_encode($why));
$up = jf_upload($SMALL, 'Same as add.pdf');
$chk = journalUploadCheck($up['files']['attachment']);
$r = jf_run('add', 'kim', $up);
$n = $DB->one('SELECT * FROM PENUMBRA_JOURNAL ORDER BY ID DESC');
A('V-upload-check-attach', isset($chk['attach']) && $n && $chk['attach']['name'] === $n['ATTACH_NAME'] && $chk['attach']['mime'] === $n['ATTACH_MIME'] && $chk['attach']['size'] === (int)$n['ATTACH_SIZE']
    && $chk['attach']['sha256'] === $n['ATTACH_SHA256'] && $chk['attach']['bytes'] === $SMALL && journalUploadCheck(null) === array('error' => 'No file was sent.'), jf_brief($r));

// ---- V2: files_settings
function jv_settings($user, $body = null, $admin = false) {
    if ($body === null) return jf_run('files_settings', $user, array('method' => 'GET', 'get' => array('report_id' => 'jj'), 'admin' => $admin));
    return jf_run('files_settings', $user, array('body' => $body + array('report_id' => 'jj'), 'admin' => $admin));
}
function jv_setrows() { return jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_settings'"); }
jf_reset(false);
$r = jv_settings('owner');
A('V-set-not-ready', $r['code'] === 200 && $r['j'] && $r['j']['ready'] === false && $r['j']['types'] === array() && $r['j']['can_edit'] === false, jf_brief($r));
$r = jv_settings('owner', array('rev' => '', 'types' => array()));
A('V-set-not-ready-post', $r['code'] === 409 && $r['j']['ready'] === false, jf_brief($r));
jf_reset(true);
$r = jv_settings('pat');
A('V-set-get-viewer', $r['code'] === 200 && $r['j'] && $r['j']['ready'] === true && $r['j']['types'] === array() && $r['j']['can_edit'] === false && !isset($r['j']['notify'])
    && !isset($r['j']['rev']) && !isset($r['j']['warn']) && (int)$r['j']['versions_max'] === 50 && (int)$r['j']['warn_days'] === 30 && (int)$r['j']['types_max'] === 100
    && (int)$r['j']['notify_max'] === 50, jf_brief($r));
$r = jv_settings('owner');
A('V-set-get-editor', $r['j'] && $r['j']['can_edit'] === true && $r['j']['notify'] === array() && $r['j']['rev'] === '' && $r['j']['warn'] === array() && $r['j']['by'] === null, jf_brief($r));
$body = array('rev' => '', 'types' => array(array('name' => 'Training cert', 'group' => 'HR', 'months' => 12), array('name' => 'Badge')), 'notify' => array('kim', 'Lee'));
$r = jv_settings('pat', $body);
A('V-set-not-editor', $r['code'] === 403 && jv_setrows() === 0 && !jf_aud($r, 'JOURNAL_FILE_SETTINGS'), jf_brief($r));
$r = jv_settings('owner', array('rev' => '', 'types' => array(array('name' => ''), array('name' => 'Z', 'months' => 'x'))));
A('V-set-invalid', $r['code'] === 400 && $r['j']['code'] === 'invalid' && $r['j']['errors'] === array('Document type 1 needs a name, at most 100 characters.', '"Z" is valid for a whole number of months, 1 to 600, or has no end.')
    && $r['j']['message'] === 'Document type 1 needs a name, at most 100 characters. (and 1 more) Nothing was saved.' && jv_setrows() === 0, jf_brief($r));
$r = jv_settings('owner', $body); $a = jf_aud($r, 'JOURNAL_FILE_SETTINGS');
$row = $DB->one("SELECT * FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_settings'");
$kw = $row ? json_decode((string)$row['KEYWORDS'], true) : null;
A('V-set-saved', $r['code'] === 200 && $r['j']['status'] === 'success' && $r['j']['rev'] === 'r1' && $r['j']['notify'] === array('kim', 'lee') && jv_n($r['j']['types'] ?? null) === 2
    && isset($r['j']['names']['kim']) && $r['j']['by'] === 'owner' && !$r['left_open']
    && $row && $row['SOURCE_REF'] === 'r1' && $row['FILE_NAME'] === 'File settings' && (int)$row['REPORT_ID'] === 100 && $row['SOURCE'] === 'settings' && $row['FILE_DATA'] === null
    && $row['SHA256'] === hash('sha256', '') && $row['CREATED_BY'] === 'owner'
    && $kw && $kw['v'] === 1 && $kw['by'] === 'owner' && $kw['types'][0] === array('name' => 'Training cert', 'group' => 'HR', 'months' => 12)
    && $kw['types'][1] === array('name' => 'Badge', 'group' => '', 'months' => null) && $kw['notify'] === array('kim', 'lee'), jf_brief($r) . json_encode($row));
A('V-set-audit', $a && (int)$a['row']['rid'] === 100 && $a['after']['rev'] === 'r1' && jv_n($a['after']['types'] ?? null) === 2 && $a['after']['notify'] === array('kim', 'lee')
    && json_decode((string)$a['row']['before'], true) === array('types' => array(), 'notify' => array(), 'rev' => '')
    && $a['row']['msg'] === 'Changed the journal files\' document types (2 types; 2 people told of expiring files)', $a ? json_encode($a['row']) : 'no audit');
$r = jv_settings('pat');
A('V-set-viewer-sees-types', $r['j']['types'] === $kw['types'] && !isset($r['j']['notify']), jf_brief($r));
$r = jv_settings('adm', array('rev' => '', 'types' => array(), 'notify' => array()), true);
A('V-set-stale', $r['code'] === 409 && $r['j']['code'] === 'changed' && $r['j']['settings']['rev'] === 'r1' && jv_n($r['j']['settings']['types'] ?? null) === 2 && jv_setrows() === 1
    && !jf_aud($r, 'JOURNAL_FILE_SETTINGS'), jf_brief($r));
$r = jv_settings('adm', array('rev' => 'r1', 'types' => array(array('name' => 'Badge', 'months' => 24)), 'notify' => array('pat')), true);
$row = $DB->one("SELECT * FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_settings'");
A('V-set-second', $r['code'] === 200 && $r['j']['rev'] === 'r2' && $row['SOURCE_REF'] === 'r2' && jv_setrows() === 1
    && json_decode((string)$row['KEYWORDS'], true)['types'] === array(array('name' => 'Badge', 'group' => '', 'months' => 24)), jf_brief($r));
// another save lands between this one's read and its write: refused as changed, theirs kept (the UPDATE's own SOURCE_REF check)
$keep = $DB->one("SELECT SOURCE_REF, KEYWORDS FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_settings'");
$raced = 0;
$DB->after = function ($sql, $db) use (&$raced) {
    if ($raced || strpos($sql, 'SELECT ID, SOURCE_REF, KEYWORDS FROM PENUMBRA_FILES') === false) return;
    $raced = 1;
    $db->db->exec("UPDATE PENUMBRA_FILES SET SOURCE_REF = 'r7', KEYWORDS = '{\"v\":1,\"types\":[{\"name\":\"Theirs\",\"group\":\"\",\"months\":null}],\"notify\":[]}' WHERE OWNER_KIND = 'file_settings'");
    $db->commit();   // the other session's save is its own: committed, not rolled back with this one's
};
$r = jv_settings('adm', array('rev' => 'r2', 'types' => array(array('name' => 'Mine')), 'notify' => array()), true);
$DB->after = null;
$row = $DB->one("SELECT * FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_settings'");
A('V-set-race', $raced === 1 && $r['code'] === 409 && $r['j']['code'] === 'changed' && $r['j']['settings']['rev'] === 'r7' && $r['j']['settings']['types'][0]['name'] === 'Theirs'
    && $row['SOURCE_REF'] === 'r7' && strpos((string)$row['KEYWORDS'], 'Mine') === false && !jf_aud($r, 'JOURNAL_FILE_SETTINGS'), jf_brief($r));
$DB->x("UPDATE PENUMBRA_FILES SET SOURCE_REF = ?, KEYWORDS = ? WHERE OWNER_KIND = 'file_settings'", array($keep['SOURCE_REF'], $keep['KEYWORDS']));
// a second row (two first saves at one moment): the first is the one read, and the next save takes the other away
$extra = jf_file(array('OWNER_KIND' => 'file_settings', 'FILE_NAME' => 'File settings', 'MIME_TYPE' => 'application/x-penumbra-settings', 'SOURCE' => 'settings', 'SOURCE_REF' => 'r1',
    'KEYWORDS' => '{"v":1,"types":[{"name":"Other"}],"notify":[]}'), '');
$r = jv_settings('owner');
A('V-set-first-row-read', $r['j']['types'][0]['name'] === 'Badge' && $r['j']['rev'] === 'r2', jf_brief($r));
$r = jv_settings('owner', array('rev' => 'r2', 'types' => array(array('name' => 'Badge', 'months' => 24)), 'notify' => array('pat')));
A('V-set-extra-row-gone', $r['code'] === 200 && $r['j']['rev'] === 'r3' && jf_row('PENUMBRA_FILES', $extra) === null && jv_setrows() === 1, jf_brief($r));
// who would hear of nothing, and why
$GLOBALS['JF_DIR'] = array('kim' => 1, 'lee' => 1, 'pat' => 1, 'gone1' => 0, 'owner' => 1, 'adm' => 1);
$GLOBALS['JF_ACCESS'] = array('kim' => true, 'lee' => true, 'pat' => false, 'zzp1adm' => true, 'owner' => true, 'gone1' => true, 'nobody' => true);
$GLOBALS['JF_OPEN'] = array('kim' => true, 'lee' => false, 'pat' => true, 'zzp1adm' => true, 'owner' => true, 'gone1' => true, 'nobody' => true);
$r = jv_settings('owner', array('rev' => 'r3', 'types' => array(), 'notify' => array('kim', 'nobody', 'gone1', 'pat', 'lee', 'zzp1adm', 'owner')));
A('V-set-warn', $r['code'] === 200 && $r['j']['warn'] === array(array('uid' => 'nobody', 'why' => 'directory'), array('uid' => 'gone1', 'why' => 'gone'), array('uid' => 'pat', 'why' => 'report'),
    array('uid' => 'lee', 'why' => 'journal')), jf_brief($r));
$GLOBALS['JF_FLAGS'] = array('on' => false, 'enc' => true);
$r = jv_settings('owner'); $why = array(); foreach ((array)$r['j']['warn'] as $w) $why[$w['uid']] = $w['why'];
A('V-set-warn-encrypted', $why === array('kim' => 'encrypted', 'nobody' => 'directory', 'gone1' => 'gone', 'pat' => 'report', 'lee' => 'journal', 'zzp1adm' => 'encrypted'), json_encode($why));
unset($GLOBALS['JF_FLAGS']);
$GLOBALS['JF_DIR_FAIL'] = true;
$r = jv_settings('owner'); $why = array(); foreach ((array)$r['j']['warn'] as $w) $why[$w['uid']] = $w['why'];
A('V-set-warn-directory-down', $why === array('pat' => 'report', 'lee' => 'journal'), json_encode($why));
unset($GLOBALS['JF_DIR'], $GLOBALS['JF_ACCESS'], $GLOBALS['JF_OPEN'], $GLOBALS['JF_DIR_FAIL']);
$GLOBALS['JF_JOFF'] = true;
$r = jv_settings('pat');
A('V-set-journal-off', $r['code'] === 403, jf_brief($r));
$GLOBALS['JF_JOFF'] = false;

// ---- V3: a type picked as the file is added
jf_reset(true);
$r = jv_settings('owner', array('rev' => '', 'types' => array(array('name' => 'Training cert', 'group' => 'HR', 'months' => 12), array('name' => 'Badge'), array('name' => 'Waiver', 'months' => 1))));
A('V-add-setup', $r['code'] === 200, jf_brief($r));
function jv_lastfile() { $n = $GLOBALS['DB']->one('SELECT * FROM PENUMBRA_JOURNAL ORDER BY ID DESC'); return array($n, $n && $n['ATTACH_FILE_ID'] !== null ? jf_row('PENUMBRA_FILES', $n['ATTACH_FILE_ID']) : null); }
$r = jf_run('add', 'kim', jf_upload($SMALL, 'cert.pdf', array('doc_type' => 'training cert', 'doc_group' => 'hr')));
list($n, $f) = jv_lastfile();
A('V-add-type', $r['j']['status'] === 'success' && $f && $f['DOC_TYPE'] === 'Training cert' && $f['CATEGORY'] === 'HR' && $f['DOC_DATE'] === null && $f['EXPIRES_ON'] === journalAddMonths($TD, 12)
    && (int)$f['VERSION_NO'] === 1 && $f['VERSION_OF'] === null, jf_brief($r) . json_encode($f ? array($f['DOC_TYPE'], $f['CATEGORY'], $f['EXPIRES_ON']) : null));
$r = jf_run('add', 'kim', jf_upload($OTHER, 'w.pdf', array('doc_type' => 'Waiver', 'doc_date' => '2026-01-31')));
list($n, $f) = jv_lastfile();
A('V-add-date-months', $r['j']['status'] === 'success' && $f && $f['DOC_TYPE'] === 'Waiver' && $f['CATEGORY'] === null && $f['DOC_DATE'] === '2026-01-31' && $f['EXPIRES_ON'] === '2026-02-28', jf_brief($r));
$r = jf_run('add', 'kim', jf_upload($SMALL, 'c2.pdf', array('doc_type' => 'Training cert', 'doc_group' => 'HR', 'expires_on' => '')));
list($n, $f) = jv_lastfile();
A('V-add-no-end', $r['j']['status'] === 'success' && $f && $f['DOC_TYPE'] === 'Training cert' && $f['EXPIRES_ON'] === null, jf_brief($r));
$r = jf_run('add', 'kim', jf_upload($SMALL, 'd.pdf', array('expires_on' => '2027-03-01')));
list($n, $f) = jv_lastfile();
A('V-add-expiry-only', $r['j']['status'] === 'success' && $f && $f['DOC_TYPE'] === null && $f['EXPIRES_ON'] === '2027-03-01', jf_brief($r));
$nn = jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL'); $nf = jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES');
$r = jf_run('add', 'kim', jf_upload($BIG, 'x.pdf', array('doc_type' => 'Passport')));
A('V-add-unknown-type', $r['code'] === 400 && $r['j']['code'] === 'doc_type'
    && $r['j']['message'] === 'The document type "Passport" is not on this report\'s list: pick one of its types, or none. Nothing was saved: your note and its file are still in the box.'
    && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === $nn && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === $nf, jf_brief($r));
$r = jf_run('add', 'kim', jf_upload($BIG, 'x.pdf', array('doc_date' => '2026-13-01')));
A('V-add-bad-date', $r['code'] === 400 && $r['j']['code'] === 'doc_type' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === $nn, jf_brief($r));
$r = jf_run('add', 'kim', array('body' => array('report_id' => 'jj', 'note_text' => 'no file', 'doc_type' => 'Passport')));
A('V-add-no-file-ignores-type', $r['j']['status'] === 'success' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === $nn + 1, jf_brief($r));
jf_reset(false);
$r = jf_run('add', 'kim', jf_upload($SMALL, 'cert.pdf', array('doc_type' => 'Passport')));
A('V-add-no-store-ignores-type', $r['j']['status'] === 'success' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1, jf_brief($r));

// ---- V4: a file's details changed
jf_reset(true);
jv_settings('owner', array('rev' => '', 'types' => array(array('name' => 'Training cert', 'group' => 'HR', 'months' => 12), array('name' => 'Badge'), array('name' => 'Waiver', 'months' => 1))));
function jv_details($user, $nid, array $more, $admin = false) { return jf_run('file_details', $user, array('body' => array('report_id' => 'jj', 'note_id' => $nid) + $more, 'admin' => $admin)); }
list($dn, $df) = jf_stored(array('NOTE_TEXT' => 'details'), $SMALL);
$r = jv_details('kim', $dn, array('doc_type' => 'Badge', 'doc_date' => '2026-03-01', 'expires_on' => '2027-03-01'));
$f = jf_row('PENUMBRA_FILES', $df); $a = jf_aud($r, 'JOURNAL_FILE_DETAILS');
A('V-details-saved', $r['code'] === 200 && $r['j']['changed'] === true && (int)$r['j']['file_id'] === $df && $f['DOC_TYPE'] === 'Badge' && $f['CATEGORY'] === null && $f['DOC_DATE'] === '2026-03-01'
    && $f['EXPIRES_ON'] === '2027-03-01' && $r['j']['meta'] === array('v' => 1, 'up' => 'kim', 't' => 'Badge', 'd' => '2026-03-01', 'e' => '2027-03-01'), jf_brief($r));
A('V-details-audit', $a && $a['after']['was'] === array('doc_type' => null, 'doc_group' => null, 'doc_date' => null, 'expires_on' => null)
    && $a['after']['now'] === array('doc_type' => 'Badge', 'doc_group' => null, 'doc_date' => '2026-03-01', 'expires_on' => '2027-03-01') && (int)$a['after']['file_id'] === $df
    && (int)$a['after']['note_id'] === $dn && !isset($a['after']['private']) && $a['row']['msg'] === 'Changed the details of journal file "scan.pdf" on journal note #' . $dn, $a ? json_encode($a['row']) : 'no audit');
$r = jv_details('kim', $dn, array('doc_type' => 'Badge', 'doc_date' => '2026-03-01', 'expires_on' => '2027-03-01'));
A('V-details-unchanged', $r['code'] === 200 && $r['j']['changed'] === false && !jf_aud($r, 'JOURNAL_FILE_DETAILS') && $r['j']['message'] === 'Nothing to change.', jf_brief($r));
$r = jv_details('owner', $dn, array('doc_type' => 'Training cert', 'doc_group' => 'HR', 'doc_date' => '2026-04-15'));
$f = jf_row('PENUMBRA_FILES', $df);
A('V-details-type-months', $r['code'] === 200 && $f['DOC_TYPE'] === 'Training cert' && $f['CATEGORY'] === 'HR' && $f['EXPIRES_ON'] === '2027-04-15', jf_brief($r));
$r = jv_details('adm', $dn, array('doc_type' => '', 'expires_on' => '2027-01-01'), true);
$f = jf_row('PENUMBRA_FILES', $df);
A('V-details-type-off', $r['code'] === 200 && $f['DOC_TYPE'] === null && $f['CATEGORY'] === null && $f['DOC_DATE'] === null && $f['EXPIRES_ON'] === '2027-01-01', jf_brief($r));
// a type taken off the list stays on the files that have it, as long as they are sent back with it
jv_details('kim', $dn, array('doc_type' => 'Waiver', 'doc_date' => '2026-01-01'));
jv_settings('owner', array('rev' => 'r1', 'types' => array(array('name' => 'Badge'))));
$r = jv_details('kim', $dn, array('doc_type' => 'waiver', 'doc_date' => '2026-02-01'));
$f = jf_row('PENUMBRA_FILES', $df);
A('V-details-off-list-kept', $r['code'] === 200 && $f['DOC_TYPE'] === 'Waiver' && $f['DOC_DATE'] === '2026-02-01' && $f['EXPIRES_ON'] === null, jf_brief($r) . json_encode($f['EXPIRES_ON']));
$r = jv_details('kim', $dn, array('doc_type' => 'Training cert', 'doc_group' => 'HR'));
A('V-details-off-list-other', $r['code'] === 400 && $r['j']['code'] === 'invalid' && jf_row('PENUMBRA_FILES', $df)['DOC_TYPE'] === 'Waiver', jf_brief($r));
$r = jv_details('kim', $dn, array('doc_date' => '2026-05-01', 'expires_on' => '2026-04-01'));
A('V-details-before-date', $r['code'] === 400 && $r['j']['message'] === 'A file cannot expire before the document\'s own date. Nothing was saved.', jf_brief($r));
$r = jv_details('pat', $dn, array('doc_type' => 'Badge'));
A('V-details-rights', $r['code'] === 403 && $r['j']['code'] === 'rights' && jf_row('PENUMBRA_FILES', $df)['DOC_TYPE'] === 'Waiver', jf_brief($r));
list($ln, $lf) = jf_stored(array('NOTE_TEXT' => 'by kim, file by lee'), $SMALL, null, array('CREATED_BY' => 'lee'));
$r = jv_details('lee', $ln, array('doc_type' => 'Badge'));
A('V-details-uploader', $r['code'] === 200 && jf_row('PENUMBRA_FILES', $lf)['DOC_TYPE'] === 'Badge', jf_brief($r));
$old = jf_note(array('FILE' => $SMALL, 'NOTE_TEXT' => 'before the store'));
$r = jv_details('kim', $old, array('doc_type' => 'Badge'));
A('V-details-not-stored', $r['code'] === 404 && $r['j']['code'] === 'not_stored', jf_brief($r));
$r = jv_details('kim', 999999, array('doc_type' => 'Badge'));
A('V-details-no-note', $r['code'] === 404 && $r['j']['code'] === 'gone', jf_brief($r));
list($pn, $pf) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'private one', 'ATTACH_NAME' => 'secret-name.pdf'), $SMALL, null, array('FILE_NAME' => 'secret-name.pdf'));
$r = jv_details('lee', $pn, array('doc_type' => 'Badge'));
A('V-details-private-outsider', $r['code'] === 404 && $r['j']['code'] === 'gone' && jf_row('PENUMBRA_FILES', $pf)['DOC_TYPE'] === null, jf_brief($r));
$r = jv_details('adm', $pn, array('doc_type' => 'Badge'), true);
A('V-details-private-admin', $r['code'] === 404 && jf_row('PENUMBRA_FILES', $pf)['DOC_TYPE'] === null, jf_brief($r));
$r = jv_details('kim', $pn, array('doc_type' => 'Badge')); $a = jf_aud($r, 'JOURNAL_FILE_DETAILS');
A('V-details-private-member', $r['code'] === 200 && $a && (int)$a['after']['private'] === 1 && strpos(json_encode($a['row']), 'secret-name') === false
    && $a['row']['msg'] === 'Changed the details of a private note\'s file on journal note #' . $pn, $a ? json_encode($a['row']) : jf_brief($r));
$DB->x('UPDATE PENUMBRA_FILES SET DELETED_AT = ? WHERE ID = ?', array('2026-12-18 08:00:00.000000', $lf));
$r = jv_details('lee', $ln, array('doc_type' => ''));
A('V-details-file-gone', $r['code'] === 404 && $r['j']['code'] === 'gone', jf_brief($r));
$r = jf_run('file_details', 'kim', array('method' => 'GET', 'get' => array('report_id' => 'jj')));
A('V-details-get-refused', $r['code'] === 405, jf_brief($r));

// ---- V5: versions
jf_reset(true);
jv_settings('owner', array('rev' => '', 'types' => array(array('name' => 'Training cert', 'group' => 'HR', 'months' => 12))));
function jv_version($user, $nid, $bytes, $name, array $more = array(), $admin = false) {
    $s = jf_upload($bytes, $name, array('note_id' => (string)$nid) + $more); $s['admin'] = $admin;
    return jf_run('file_version', $user, $s);
}
$r = jf_run('add', 'kim', jf_upload($SMALL, 'cert.pdf', array('doc_type' => 'Training cert', 'doc_group' => 'HR', 'doc_date' => '2026-01-10')));
list($n, $f) = jv_lastfile(); $vn = (int)$n['ID']; $v1 = (int)$f['ID'];
$r = jv_version('lee', $vn, $OTHER, 'cert v2.pdf');
A('V-ver-rights', $r['code'] === 403 && $r['j']['code'] === 'rights' && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND IN (\'note\', \'note_version\')') === 1, jf_brief($r));
$r = jv_version('kim', $vn, $OTHER, 'cert v2.pdf', array('doc_date' => '2026-06-01'));
$v2 = $r['j'] && isset($r['j']['file_id']) ? (int)$r['j']['file_id'] : 0;
$h = jf_row('PENUMBRA_FILES', $v2); $o = jf_row('PENUMBRA_FILES', $v1); $n = jf_row('PENUMBRA_JOURNAL', $vn); $a = jf_aud($r, 'JOURNAL_FILE_VERSION');
A('V-ver-answer', $r['code'] === 200 && (int)$r['j']['version_no'] === 2 && (int)$r['j']['was_file_id'] === $v1 && (int)$r['j']['note']['ATTACH_FILE_ID'] === $v2
    && $r['j']['message'] === 'Saved version 2 of the file. The earlier version is kept: see "1 earlier version" under the file.', jf_brief($r));
A('V-ver-rows', $h && $h['OWNER_KIND'] === 'note' && (int)$h['VERSION_OF'] === $v1 && (int)$h['VERSION_NO'] === 2 && $h['FILE_DATA'] === $OTHER && $h['SHA256'] === hash('sha256', $OTHER)
    && $h['DOC_TYPE'] === 'Training cert' && $h['CATEGORY'] === 'HR' && $h['DOC_DATE'] === '2026-06-01' && $h['EXPIRES_ON'] === '2027-06-01' && $h['CREATED_BY'] === 'kim'
    && $o['OWNER_KIND'] === 'note_version' && $o['DELETED_AT'] === null && $o['FILE_DATA'] === $SMALL && $o['VERSION_OF'] === null && $o['EXPIRES_ON'] === '2027-01-10',
    json_encode(array($h ? array_diff_key($h, array('FILE_DATA' => 1)) : null, array_diff_key($o, array('FILE_DATA' => 1)))));
A('V-ver-note', (int)$n['ATTACH_FILE_ID'] === $v2 && $n['ATTACH_DATA'] === (jf_keep() ? $OTHER : null) && $n['ATTACH_SHA256'] === hash('sha256', $OTHER) && (int)$n['ATTACH_SIZE'] === strlen($OTHER)
    && $n['ATTACH_NAME'] === $h['FILE_NAME'], json_encode(array_diff_key($n, array('ATTACH_DATA' => 1))));
A('V-ver-audit', $a && (int)$a['after']['version'] === 2 && (int)$a['after']['file_id'] === $v2 && (int)$a['after']['was_file_id'] === $v1 && $a['after']['name'] === $h['FILE_NAME']
    && $a['after']['was_name'] === 'cert.pdf' && $a['after']['sha256'] === hash('sha256', $OTHER) && strpos($a['row']['msg'], 'Added version 2 of journal file "cert.pdf" on journal note #' . $vn) === 0,
    $a ? json_encode($a['row']) : 'no audit');
$m = $r['j']['meta'];
A('V-ver-meta', is_array($m) && $m['v'] === 2 && $m['up'] === 'kim' && $m['t'] === 'Training cert' && $m['g'] === 'HR' && $m['d'] === '2026-06-01' && $m['e'] === '2027-06-01'
    && $m['up1'] === 'kim' && isset($m['vs']) && jv_n($m['vs'] ?? null) === 1 && $m['vs'][0]['id'] === $v1 && $m['vs'][0]['v'] === 1 && $m['vs'][0]['name'] === 'cert.pdf' && $m['vs'][0]['size'] === strlen($SMALL)
    && $m['vs'][0]['sha256'] === hash('sha256', $SMALL) && $m['vs'][0]['by'] === 'kim', json_encode($m));
$r = jv_version('kim', $vn, $OTHER, 'again.pdf');
A('V-ver-same', $r['code'] === 409 && $r['j']['code'] === 'same' && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND IN ('note', 'note_version')") === 2, jf_brief($r));
$B3 = jf_bytes(40000, 'v3');
$r = jv_version('owner', $vn, $B3, 'cert v3.pdf');
$v3 = $r['j'] && isset($r['j']['file_id']) ? (int)$r['j']['file_id'] : 0; $h3 = jf_row('PENUMBRA_FILES', $v3);
A('V-ver-3', $r['code'] === 200 && (int)$r['j']['version_no'] === 3 && $h3 && (int)$h3['VERSION_OF'] === $v1 && $h3['EXPIRES_ON'] === journalAddMonths($TD, 12) && $h3['DOC_DATE'] === null
    && jf_row('PENUMBRA_FILES', $v2)['OWNER_KIND'] === 'note_version' && $r['j']['message'] === 'Saved version 3 of the file. The earlier versions are kept: see "2 earlier versions" under the file.', jf_brief($r));
$m = $r['j']['meta'];
A('V-ver-meta-list', is_array($m) && isset($m['vs']) && jv_n($m['vs'] ?? null) === 2 && $m['vs'][0]['id'] === $v2 && $m['vs'][0]['v'] === 2 && $m['vs'][1]['id'] === $v1 && $m['vs'][1]['v'] === 1
    && $m['up1'] === 'kim' && $m['up'] === 'owner' && isset($m['at']) && preg_match('/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/', $m['at']), json_encode($m));
$r = jv_version('kim', $vn, jf_bytes(30000, 'v4'), 'v4.pdf', array('expires_on' => '2028-01-01', 'doc_date' => '2027-01-01'));
$v4 = $r['j'] && isset($r['j']['file_id']) ? (int)$r['j']['file_id'] : 0;
A('V-ver-own-dates', $r['code'] === 200 && jf_row('PENUMBRA_FILES', $v4)['EXPIRES_ON'] === '2028-01-01' && jf_row('PENUMBRA_FILES', $v4)['DOC_DATE'] === '2027-01-01', jf_brief($r));
$r = jv_version('kim', $vn, jf_bytes(30000, 'v5'), 'v5.pdf', array('expires_on' => 'never'));
A('V-ver-bad-date', $r['code'] === 400 && $r['j']['code'] === 'invalid' && $r['j']['message'] === 'The expiry date is not a date (YYYY-MM-DD, from 1900 to 2100). No version was added.', jf_brief($r));
// downloads: the note's file is its newest version; an earlier one by its ID
$r = jf_get($vn);
A('V-ver-get-head', $r['code'] === 200 && $r['out'] === jf_bytes(30000, 'v4'), jf_brief($r));
$r = jf_run('attachment', 'kim', array('method' => 'GET', 'get' => array('note_id' => (string)$vn, 'vid' => (string)$v1))); $a = jf_aud($r, 'JOURNAL_FILE');
A('V-ver-get-old', $r['code'] === 200 && $r['out'] === $SMALL && strpos($r['hdr'], 'cert.pdf') !== false && strpos($r['hdr'], 'X-Penumbra-Sha256: ' . hash('sha256', $SMALL)) !== false
    && $a && (int)$a['after']['version'] === 1 && strpos((string)$a['row']['msg'], '(version 1 of its file)') !== false, jf_brief($r) . ($a ? json_encode($a['row']) : ''));
$r = jf_run('attachment', 'kim', array('method' => 'GET', 'get' => array('note_id' => (string)$vn, 'vid' => (string)$v4)));
A('V-ver-get-head-as-vid', $r['code'] === 404 && is_array($r['card']) && $r['card'][1] === 'That version is not there', jf_brief($r));
list($on2, $of2) = jf_stored(array('NOTE_TEXT' => 'another chain'), $ZA = jf_bytes(20000, 'za2'));
$r = jv_version('kim', $on2, jf_bytes(21000, 'za3'), 'other v2.pdf');
$r = jf_run('attachment', 'kim', array('method' => 'GET', 'get' => array('note_id' => (string)$vn, 'vid' => (string)$of2)));
A('V-ver-get-other-chain', $r['code'] === 404 && is_array($r['card']) && $r['card'][1] === 'That version is not there', jf_brief($r));
$DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array(str_repeat('w', strlen($SMALL)), $v1));
$r = jf_run('attachment', 'kim', array('method' => 'GET', 'get' => array('note_id' => (string)$vn, 'vid' => (string)$v1)));
A('V-ver-get-old-damaged', $r['code'] === 500 && $r['out'] !== $SMALL && strlen($r['out']) < 5000, jf_brief($r));
$DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array($SMALL, $v1));
// an earlier version marked deleted (it never is alone: a guard all the same) is not served
$DB->x("UPDATE PENUMBRA_FILES SET DELETED_AT = '2026-12-19 09:00:00.000000' WHERE ID = ?", array($v1));
$r = jf_run('attachment', 'kim', array('method' => 'GET', 'get' => array('note_id' => (string)$vn, 'vid' => (string)$v1)));
A('V-ver-get-deleted', $r['code'] === 404 && is_array($r['card']) && $r['card'][1] === 'That version is not there', jf_brief($r));
$DB->x('UPDATE PENUMBRA_FILES SET DELETED_AT = NULL WHERE ID = ?', array($v1));
// whoever added the first version may add one, whoever wrote the note
list($rn, $rf) = jf_stored(array('NOTE_TEXT' => 'root by lee'), $SMALL, null, array('CREATED_BY' => 'lee'));
$r1 = jv_version('kim', $rn, jf_bytes(1000, 'r2'), 'r2.pdf');
$r2 = jv_version('lee', $rn, jf_bytes(1000, 'r3'), 'r3.pdf');
$r3 = jv_version('pat', $rn, jf_bytes(1000, 'r4'), 'r4.pdf');
A('V-ver-first-uploader', $r1['code'] === 200 && $r2['code'] === 200 && (int)$r2['j']['version_no'] === 3 && $r3['code'] === 403, jf_brief($r2) . jf_brief($r3));
// the most one file keeps
for ($i = 0; $i < 46; $i++) jf_file(array('OWNER_KIND' => 'note_version', 'VERSION_OF' => $v1, 'VERSION_NO' => 100 + $i), 'x' . $i);
$r = jv_version('kim', $vn, jf_bytes(1000, 'v6'), 'v6.pdf');
A('V-ver-too-many', $r['code'] === 409 && $r['j']['code'] === 'too_many' && strpos($r['j']['message'], 'This file has 50 versions') === 0, jf_brief($r));
$DB->x('DELETE FROM PENUMBRA_FILES WHERE VERSION_NO >= 100');
// the hold the file has, the new version has
$DB->x("UPDATE PENUMBRA_FILES SET HOLD_AT = '2026-12-18 08:00:00.000000', HOLD_BY = 'adm', HOLD_REASON = 'audit' WHERE ID = ?", array($v4));
$r = jv_version('kim', $vn, jf_bytes(1000, 'v7'), 'v7.pdf');
$v7 = $r['j'] && isset($r['j']['file_id']) ? (int)$r['j']['file_id'] : 0; $h7 = jf_row('PENUMBRA_FILES', $v7);
A('V-ver-hold-follows', $r['code'] === 200 && $h7 && $h7['HOLD_BY'] === 'adm' && $h7['HOLD_REASON'] === 'audit' && $h7['HOLD_AT'] === '2026-12-18 08:00:00.000000', jf_brief($r));
// the file's note gone meanwhile, or the file changed: nothing added
$DB->after = function ($sql, $db) { if (strpos($sql, 'FROM PENUMBRA_JOURNAL WHERE ID = :nid AND ATTACH_FILE_ID = :fid FOR UPDATE') !== false) $db->db->exec('UPDATE PENUMBRA_JOURNAL SET ATTACH_FILE_ID = NULL'); };
$nv = jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND IN ('note', 'note_version')");
$r = jv_version('kim', $vn, jf_bytes(1000, 'v8'), 'v8.pdf');
A('V-ver-raced', $r['code'] === 409 && $r['j']['code'] === 'changed' && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND IN ('note', 'note_version')") === $nv
    && (int)jf_row('PENUMBRA_JOURNAL', $vn)['ATTACH_FILE_ID'] === $v7 && !$r['left_open'], jf_brief($r));
$DB->fail = function ($sql) { return strpos($sql, 'UPDATE PENUMBRA_JOURNAL SET ATTACH_NAME = :nm') !== false; };
$r = jv_version('kim', $vn, jf_bytes(1000, 'v9'), 'v9.pdf');
A('V-ver-rolled-back', $r['code'] === 500 && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND IN ('note', 'note_version')") === $nv
    && jf_row('PENUMBRA_FILES', $v7)['OWNER_KIND'] === 'note' && (int)jf_row('PENUMBRA_JOURNAL', $vn)['ATTACH_FILE_ID'] === $v7, jf_brief($r));
$r = jf_run('file_version', 'kim', array('post' => array('report_id' => 'jj', 'note_id' => (string)$vn)));
A('V-ver-no-file', $r['code'] === 400 && $r['j']['code'] === 'file' && $r['j']['message'] === 'No file was sent.', jf_brief($r));
$r = jv_version('kim', $vn, '', 'empty.pdf');
A('V-ver-empty', $r['code'] === 400 && $r['j']['code'] === 'file' && $r['j']['message'] === 'The file is empty.', jf_brief($r));
$_SERVER['CONTENT_LENGTH'] = '99999999';
$r = jf_run('file_version', 'kim', array());
unset($_SERVER['CONTENT_LENGTH']);
A('V-ver-past-php', $r['code'] === 413 && $r['j']['code'] === 'file', jf_brief($r));
// a private thread's file: its new version said by its number alone
list($pn, $pf) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'private one'), $SMALL, null, array('FILE_NAME' => 'secret-name.pdf'));
$r = jv_version('kim', $pn, $OTHER, 'secret-two.pdf'); $a = jf_aud($r, 'JOURNAL_FILE_VERSION');
A('V-ver-private', $r['code'] === 200 && $a && (int)$a['after']['private'] === 1 && !isset($a['after']['name']) && strpos(json_encode($a['row']), 'secret-') === false
    && $a['row']['msg'] === 'Added version 2 of a private note\'s file on journal note #' . $pn, $a ? json_encode($a['row']) : jf_brief($r));
$r = jv_version('lee', $pn, $B3, 'x.pdf');
A('V-ver-private-outsider', $r['code'] === 404, jf_brief($r));
// the list hands the Files tab each file's details
$pi = journalFilesPanelInfo(jf_rep(), 'kim', false, $DB->q('SELECT ID, ATTACH_FILE_ID, ATTACH_NAME FROM PENUMBRA_JOURNAL WHERE ID = ?', array($vn))); $DB->endRequest();
$pm = $pi ? json_decode(json_encode($pi['meta']), true) : null;
A('V-panel-meta', is_array($pm) && isset($pm[(string)$v7]) && $pm[(string)$v7]['v'] === 5 && jv_n($pm[(string)$v7]['vs'] ?? null) === 4 && count($pm) === 1
    && $pi['types'][0]['name'] === 'Training cert' && $pi['settings']['can_edit'] === false && !isset($pi['settings']['notify']), json_encode($pi));
$pi = journalFilesPanelInfo(jf_rep(), 'owner', false); $DB->endRequest();
A('V-panel-editor', $pi && $pi['settings']['can_edit'] === true && $pi['settings']['rev'] === 'r1' && $pi['settings']['notify'] === array() && !isset($pi['meta']), json_encode($pi));
// the zip's index says each file's details; its history, its versions and details
$r = jz_zip('kim', array($vn));
$p = jz_parse($r['out']); $csv = $p['ok'] ? jz_csv($p['entries'][0]['data']) : null;
A('V-zip-details', is_array($csv) && count($csv) === 2 && $csv[1][5] === 'Training cert' && $csv[1][6] === 'HR' && $csv[1][7] === '' && $csv[1][8] === journalAddMonths($TD, 12)
    && $csv[1][9] === '5' && $p['entries'][1]['data'] === jf_bytes(1000, 'v7'), json_encode($csv));
jv_details('kim', $vn, array('doc_type' => '', 'expires_on' => '2030-01-01'));
$r = jy_hist('owner', array('note_id' => $vn)); $k = jy_kinds($r);
$ver = array(); $det = null;
foreach ((array)($r['j'] ? $r['j']['events'] : array()) as $ev) { if ($ev['kind'] === 'version') $ver[] = $ev['version']; if ($ev['kind'] === 'details') $det = $ev; }
sort($ver);
A('V-history', is_array($k) && $ver === array(2, 3, 4, 5) && $det && $det['now']['expires_on'] === '2030-01-01' && $det['was']['doc_type'] === 'Training cert', json_encode($k));
// this note's ID met in another file's event (a type named with it) does not make that event this file's
logPenumbraAudit(100, 'JOURNAL_FILE_DETAILS', null, json_encode(array('note_id' => 999999, 'file_id' => 999998, 'was' => array('doc_type' => null),
    'now' => array('doc_type' => 'Ref :' . $vn . ' item'))), 'Changed the details of journal file "x" on journal note #999999');
$r = jy_hist('owner', array('note_id' => $vn)); $n2 = 0;
foreach ((array)($r['j'] ? $r['j']['events'] : array()) as $ev) { if ($ev['kind'] === 'details' && isset($ev['now']['doc_type']) && strpos((string)$ev['now']['doc_type'], 'Ref :') === 0) $n2++; }
A('V-history-needle', $r['j'] && $r['j']['status'] === 'success' && $n2 === 0 && jv_n($r['j']['events'] ?? null) > 3, json_encode(jy_kinds($r)));
$DB->x("DELETE FROM NC_REPORTING.PENUMBRA_AUDIT WHERE ACTION = 'JOURNAL_FILE_DETAILS' AND \"AFTER\" LIKE '%999998%'");
// files_status counts the versions
$r = jf_files('files_status', array('verify' => 1), true, 'GET'); $j = $r['j'];
A('V-status-versions', $j && (int)$j['versions']['ALL_ROWS'] === 8 && (int)$j['versions']['LIVE'] === 8 && $j['lost_versions'] === array() && (int)$j['settings_rows'] === 1
    && $j['verify']['bad'] === array() && $j['verify']['checked'] === 12, json_encode($j ? array($j['versions'], $j['lost_versions'], $j['settings_rows'], $j['verify']) : $r));
$lost = jf_file(array('OWNER_KIND' => 'note_version', 'VERSION_OF' => 999999, 'VERSION_NO' => 2), 'lost');
$r = jf_files('files_status', array(), true, 'GET');
A('V-status-lost', $r['j'] && jv_n($r['j']['lost_versions'] ?? null) === 1 && (int)$r['j']['lost_versions'][0]['FILE_ID'] === $lost, json_encode($r['j'] ? $r['j']['lost_versions'] : $r));
$DB->x('DELETE FROM PENUMBRA_FILES WHERE ID = ?', array($lost));

// (nocopy) a note's second copy when a new version is sent. Switch off: one from before goes with the version it was of -
// left there, it would be another file's bytes. Switch on: the new version's bytes
foreach (array('V-ver-old-copy-off' => array(false, null), 'V-ver-copy-kept' => array(true, $OTHER)) as $k => $x) {
    jf_reset(true); $GLOBALS['JF_KEEP'] = $x[0];
    list($vn, $v1) = jf_stored(array(), $SMALL, true);
    $r = jv_version('kim', $vn, $OTHER, 'scan 2.pdf'); $n = jf_row('PENUMBRA_JOURNAL', $vn);
    A($k, $r['code'] === 200 && (int)$n['ATTACH_FILE_ID'] === (int)$r['j']['file_id'] && $n['ATTACH_DATA'] === $x[1] && $n['ATTACH_SHA256'] === hash('sha256', $OTHER) && jf_get($vn)['out'] === $OTHER, jf_brief($r));
}

// ---- V6: a file's versions share what becomes of it
jf_reset(true);
list($cn, $c1) = jf_stored(array('NOTE_TEXT' => 'chain'), $SMALL);
$c2 = (int)jv_version('kim', $cn, $OTHER, 'c2.pdf')['j']['file_id'];
$c3 = (int)jv_version('kim', $cn, $B3, 'c3.pdf')['j']['file_id'];
function jv_rows(array $ids) { $o = array(); foreach ($ids as $x) { $r = jf_row('PENUMBRA_FILES', $x); $o[] = $r ? array($r['OWNER_KIND'], $r['DELETED_AT'] !== null, $r['HOLD_AT'] !== null) : null; } return $o; }
$r = jf_del($cn);
A('V-del-chain-kept', $r['j']['status'] === 'success' && jv_rows(array($c1, $c2, $c3)) === array(array('note_version', true, false), array('note_version', true, false), array('note', true, false))
    && jf_row('PENUMBRA_FILES', $c3)['NOTE_COPY'] !== null && jf_row('PENUMBRA_FILES', $c1)['NOTE_COPY'] === null, json_encode(jv_rows(array($c1, $c2, $c3))));
$r = jf_fd('kim');
A('V-del-listed-once', jf_ids($r) === array($c3), jf_brief($r));
$r = jf_rs($c3);
$back = $DB->one('SELECT ID FROM PENUMBRA_JOURNAL WHERE ATTACH_FILE_ID = ?', array($c3));
A('V-restore-chain', $r['j']['status'] === 'success' && $back && jv_rows(array($c1, $c2, $c3)) === array(array('note_version', false, false), array('note_version', false, false), array('note', false, false)), jf_brief($r));
$r = jf_run('attachment', 'kim', array('method' => 'GET', 'get' => array('note_id' => (string)$back['ID'], 'vid' => (string)$c1)));
A('V-restore-old-opens', $r['code'] === 200 && $r['out'] === $SMALL, jf_brief($r));
// a private thread's note deleted: its file goes at once, its versions with it
list($pn, $p1) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'private chain'), $SMALL);
$p2 = (int)jv_version('kim', $pn, $OTHER, 'p2.pdf')['j']['file_id'];
$r = jf_del($pn);
A('V-del-private-chain-gone', $r['j']['status'] === 'success' && jf_row('PENUMBRA_FILES', $p1) === null && jf_row('PENUMBRA_FILES', $p2) === null, json_encode(jv_rows(array($p1, $p2))));
// ...but held, it is kept with them, and goes with them when the hold is released
list($qn, $q1) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'held private chain'), $SMALL);
$q2 = (int)jv_version('kim', $qn, $OTHER, 'q2.pdf')['j']['file_id'];
$r = jf_hold(array('file_id' => $q2, 'hold' => 1, 'reason' => 'legal'));
A('V-hold-file-versions', $r['j']['status'] === 'success' && jv_rows(array($q1, $q2)) === array(array('note_version', false, true), array('note', false, true))
    && jf_row('PENUMBRA_FILES', $q1)['HOLD_AT'] === jf_row('PENUMBRA_FILES', $q2)['HOLD_AT'] && jf_row('PENUMBRA_FILES', $q1)['HOLD_REASON'] === 'legal', jf_brief($r));
$r = jf_del($qn);
A('V-del-private-held-kept', $r['j']['status'] === 'success' && jv_rows(array($q1, $q2)) === array(array('note_version', true, true), array('note', true, true)), json_encode(jv_rows(array($q1, $q2))));
// Deleted files lists a private thread's held file by its size and dates alone: not its document type either
$DB->x("UPDATE PENUMBRA_FILES SET DOC_TYPE = 'Secret type', CATEGORY = 'Secret group' WHERE ID = ?", array($q2));
$r = jf_fd('adm', true); $it = null;
foreach ((array)($r['j'] && isset($r['j']['data']) ? $r['j']['data'] : array()) as $x) { if (isset($x['file_id']) && (int)$x['file_id'] === $q2) $it = $x; }
A('V-fd-private-type', $it && !empty($it['private']) && array_key_exists('doc_type', $it) && $it['doc_type'] === null && $it['doc_group'] === null && strpos(json_encode($r['j']), 'Secret') === false, json_encode($it));
$r = jf_hold(array('file_id' => $q2, 'hold' => 0));
A('V-release-private-chain-gone', $r['j']['status'] === 'success' && jf_row('PENUMBRA_FILES', $q2) === null && jf_row('PENUMBRA_FILES', $q1) === null, jf_brief($r) . json_encode(jv_rows(array($q1, $q2))));
// one file's hold, and the report's, hold its earlier versions; released, they are released
jf_reset(true);
list($hn, $h1) = jf_stored(array(), $SMALL);
$h2 = (int)jv_version('kim', $hn, $OTHER, 'h2.pdf')['j']['file_id'];
list($kn, $k1) = jf_stored(array('NOTE_TEXT' => 'other file'), $B3);
$r = jf_hold(array('file_id' => $h2, 'hold' => 1, 'reason' => 'one'));
$r2 = jf_hold(array('file_id' => $h2, 'hold' => 0));
A('V-hold-file-release', $r['j']['status'] === 'success' && $r2['j']['status'] === 'success' && jv_rows(array($h1, $h2)) === array(array('note_version', false, false), array('note', false, false)), jf_brief($r2));
$r = jf_hold(array('all' => 1, 'hold' => 1, 'reason' => 'case 12'));
A('V-hold-report-versions', $r['j']['status'] === 'success' && (int)$r['j']['held'] === 2 && jv_rows(array($h1, $h2, $k1)) === array(array('note_version', false, true), array('note', false, true), array('note', false, true)), jf_brief($r));
$r = jf_hold(array('file_id' => $h1, 'hold' => 0));
A('V-hold-version-not-a-file', $r['code'] === 404, jf_brief($r));
$r = jf_hold(array('all' => 1, 'hold' => 0));
A('V-release-report-versions', $r['j']['status'] === 'success' && (int)$r['j']['released'] === 2 && jv_rows(array($h1, $h2, $k1)) === array(array('note_version', false, false), array('note', false, false), array('note', false, false)), jf_brief($r));
// the clean-up job: a file's earlier versions go with it, never while it is there
jf_reset(true);
$OLD = '2026-11-10 08:00:00.000000';
$root = jf_file(array('OWNER_KIND' => 'note_version', 'DELETED_AT' => $OLD), $SMALL);
$head = jf_file(array('VERSION_OF' => $root, 'VERSION_NO' => 2, 'DELETED_AT' => $OLD, 'NOTE_COPY' => '{}'), $OTHER);
$root2 = jf_file(array('OWNER_KIND' => 'note_version', 'DELETED_AT' => $OLD), $SMALL);
$head2 = jf_file(array('VERSION_OF' => $root2, 'VERSION_NO' => 2), $OTHER); jf_note(array('ATTACH_FILE_ID' => $head2, 'FILE' => $OTHER));
$mid2 = jf_file(array('OWNER_KIND' => 'note_version', 'VERSION_OF' => $root2, 'VERSION_NO' => 3, 'DELETED_AT' => $OLD), $OTHER);
$alone = jf_file(array('OWNER_KIND' => 'note_version', 'VERSION_OF' => 888888, 'VERSION_NO' => 2, 'DELETED_AT' => $OLD), $OTHER);
$heldv = jf_file(array('OWNER_KIND' => 'note_version', 'DELETED_AT' => $OLD, 'HOLD_AT' => '2026-12-01 08:00:00.000000', 'HOLD_BY' => 'adm'), $SMALL);
$r = jf_job();
A('V-job-versions', $r['code'] === 0 && jf_row('PENUMBRA_FILES', $root) === null && jf_row('PENUMBRA_FILES', $head) === null && jf_row('PENUMBRA_FILES', $root2) !== null
    && jf_row('PENUMBRA_FILES', $mid2) !== null && jf_row('PENUMBRA_FILES', $head2) !== null && jf_row('PENUMBRA_FILES', $alone) === null && jf_row('PENUMBRA_FILES', $heldv) !== null
    && (int)$r['stats']['deleted'] === 3, json_encode($r['stats']) . json_encode($r['log']));
// clearing the journal takes the versions; a report's notes purged, too
jf_reset(true);
list($wn, $w1) = jf_stored(array(), $SMALL);
$w2 = (int)jv_version('kim', $wn, $OTHER, 'w2.pdf')['j']['file_id'];
jv_settings('owner', array('rev' => '', 'types' => array(array('name' => 'Badge'))));
$r = jf_run('wipe_notes', 'adm', array('body' => array('report_id' => 'jj'), 'admin' => true));
A('V-wipe-versions', $r['j']['status'] === 'success' && jf_row('PENUMBRA_FILES', $w1) === null && jf_row('PENUMBRA_FILES', $w2) === null && jv_setrows() === 1, jf_brief($r));
$PRD = is_file($app . '/purge_report_data.php') ? file_get_contents($app . '/purge_report_data.php') : '';
A('V-purge-report-versions', strpos($PRD, "f.OWNER_KIND IN ('note', 'note_version') AND f.HOLD_AT IS NULL") !== false);
A('V-purge-job-chain', strpos(file_get_contents($app . '/files_purge_job.php'), 'v.DELETED_AT IS NULL AND (v.ID = NVL(f.VERSION_OF, f.ID) OR v.VERSION_OF = NVL(f.VERSION_OF, f.ID))') !== false);

// ---- V7: the expiry emails (files_expiry_job.php)
A('V-x-days', files_expiry_days('2026-12-19', '2027-01-18') === 30 && files_expiry_days('2026-03-07', '2026-03-09') === 2 && files_expiry_days('2026-11-02', '2026-10-31') === -2
    && files_expiry_days('2026-12-19', '2026-12-19') === 0);
$dueOk = files_expiry_due('2027-01-10', '2026-12-19', null) === 'm30' && files_expiry_due('2027-01-18', '2026-12-19', null) === 'm30' && files_expiry_due('2027-01-19', '2026-12-19', null) === ''
    && files_expiry_due('2026-12-19', '2026-12-19', null) === 'm0' && files_expiry_due('2026-12-19', '2026-12-19', array('e' => '2026-12-19', 'm30' => '2026-11-19')) === 'm0'
    && files_expiry_due('2026-12-19', '2026-12-19', array('e' => '2026-12-19', 'm0' => '2026-12-19')) === '' && files_expiry_due('2026-12-12', '2026-12-19', null) === 'm0'
    && files_expiry_due('2026-12-11', '2026-12-19', null) === '' && files_expiry_due('2027-01-10', '2026-12-19', array('e' => '2027-01-10', 'm30' => '2026-12-15')) === ''
    && files_expiry_due('2027-01-10', '2026-12-19', array('e' => '2027-01-12', 'm30' => '2026-12-15')) === 'm30'
    && files_expiry_due('2027-01-10', '2026-12-19', array('e' => '2027-01-10', 'm0' => '2026-12-15')) === '' && files_expiry_due('bad', '2026-12-19', null) === ''
    && files_expiry_due('2026-12-15', '2026-12-19', array('e' => '2026-12-15', 'm30' => '2026-11-20')) === 'm0';
A('V-x-due', $dueOk);
list($xs, $xh) = files_expiry_mail(array('TITLE' => "Line\r\none <b>", 'SHORT_ID' => 'jj'), array(array('name' => 'a<b>.pdf', 'type' => 'Cert', 'group' => 'HR', 'exp' => '2027-01-10', 'mark' => 'm30')),
    '2026-12-19', 'https://x.test/index.php?id=jj&journal=1&jtab=files', 'Kim');
A('V-x-mail-one', $xs === 'A journal file expires soon: Line one <b> (Penumbra)' && strpos($xh, 'a&lt;b&gt;.pdf') !== false && strpos($xh, 'a<b>.pdf') === false
    && strpos($xh, 'HR / Cert') !== false && strpos($xh, 'Jan 10, 2027 (in 22 days)') !== false && strpos($xh, 'Hi Kim,') !== false
    && strpos($xh, 'id=jj&amp;journal=1&amp;jtab=files') !== false && strpos($xh, 'one &lt;b&gt;') !== false && strpos($xh, '<b>') === false, $xs . ' | ' . substr(strip_tags($xh), 0, 300));
list($xs, $xh) = files_expiry_mail(array('TITLE' => '', 'SHORT_ID' => 'jj'), array(array('name' => 'b.pdf', 'type' => '', 'group' => '', 'exp' => '2026-12-18', 'mark' => 'm0'),
    array('name' => 'c.pdf', 'type' => '', 'group' => '', 'exp' => '2026-12-19', 'mark' => 'm0')), '2026-12-19', 'https://x.test/', '');
A('V-x-mail-expired', $xs === '2 journal files expire today or have expired: jj (Penumbra)' && strpos($xh, 'Dec 18, 2026 (1 day ago)') !== false && strpos($xh, 'Dec 19, 2026 (today)') !== false
    && strpos($xh, 'Hi there,') !== false && strpos($xh, 'expire today or have expired.') !== false, $xs);
list($xs) = files_expiry_mail(array('TITLE' => str_repeat('t', 300), 'SHORT_ID' => 'jj'), array(array('name' => 'b.pdf', 'type' => '', 'group' => '', 'exp' => '2027-01-01', 'mark' => 'm30'),
    array('name' => 'c.pdf', 'type' => '', 'group' => '', 'exp' => '2026-12-19', 'mark' => 'm0')), '2026-12-19', 'https://x.test/', '');
A('V-x-mail-subject-cut', mb_strlen($xs, 'UTF-8') === 201 && strpos($xs, '2 journal files expire today or soon: ') === 0, $xs);

// the job over the stand-in database
function jx_people(array $uids) {
    if (!empty($GLOBALS['XDIR_FAIL'])) throw new Exception('the people directory could not be read');
    $o = array(); foreach ($uids as $u) { if (isset($GLOBALS['XDIR'][$u])) $o[$u] = $GLOBALS['XDIR'][$u]; } return $o;
}
function jx_run(array $opts = array()) {
    $GLOBALS['XLOG'] = array(); $GLOBALS['AUDIT'] = array(); $GLOBALS['WARN'] = array(); $GLOBALS['XMAIL'] = array();
    $opts += array('admins' => array('adm'), 'people' => 'jx_people', 'mailer' => function ($to, $s, $h) {
        $GLOBALS['XMAIL'][] = array('to' => $to, 'subject' => $s, 'html' => $h); return empty($GLOBALS['XMAIL_FAIL'][$to]); });
    ob_start(); $code = files_expiry_run($opts); $echo = ob_get_clean();
    $GLOBALS['DB']->endRequest(); $GLOBALS['DB']->after = null; $GLOBALS['DB']->fail = null;
    foreach ($GLOBALS['WARN'] as $w) $GLOBALS['ALLWARN'][$w] = true;
    $a = null; foreach ($GLOBALS['AUDIT'] as $x) { if (strpos($x['action'], 'FILES_EXPIRY') === 0) $a = $x; }
    $to = array(); foreach ($GLOBALS['XMAIL'] as $m) $to[] = $m['to']; sort($to);
    return array('code' => $code, 'log' => $GLOBALS['XLOG'], 'audit' => $a, 'stats' => $a ? json_decode((string)$a['after'], true) : null, 'mail' => $GLOBALS['XMAIL'], 'to' => $to, 'echo' => $echo);
}
function jx_mail_to($r, $to) { foreach ($r['mail'] as $m) { if ($m['to'] === $to) return $m; } return null; }
function jx_told($rid = 100) { $row = $GLOBALS['DB']->one("SELECT KEYWORDS FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_notices' AND REPORT_ID = ?", array($rid)); return $row ? json_decode((string)$row['KEYWORDS'], true) : null; }
function jx_setup(array $notify = array('kim', 'lee', 'pat', 'gone1', 'nobody', 'zzp1adm')) {
    global $DB;
    jf_reset(true);
    $DB->x("INSERT INTO PENUMBRA_REPORTS (ID, SHORT_ID, TITLE, OWNER_ID, AUTHORIZED) VALUES (200, 'kk', 'Other', 'owner', 'kim')");
    $GLOBALS['JF_STATE'] = '{"viewOptions":{"journalEnabled":true}}';
    $GLOBALS['XDIR'] = array();
    foreach (array('kim', 'lee', 'pat', 'owner', 'adm') as $u) $GLOBALS['XDIR'][$u] = array('email' => $u . '@ncsu.edu', 'ouc' => '', 'active' => true, 'name' => ucfirst($u));
    $GLOBALS['XDIR']['gone1'] = array('email' => 'gone1@ncsu.edu', 'ouc' => '', 'active' => false, 'name' => 'Gone');
    $GLOBALS['XMAIL_FAIL'] = array(); $GLOBALS['XDIR_FAIL'] = false;
    return jv_settings('owner', array('rev' => '', 'types' => array(array('name' => 'Cert', 'months' => 12)), 'notify' => $notify));
}
$r = jx_setup();
A('V-x-setup', $r['code'] === 200, jf_brief($r));
$x = array();
foreach (array('A' => '2027-01-10', 'B' => '2026-12-19', 'C' => '2026-12-15', 'D' => '2026-12-01', 'E' => '2027-02-01') as $k => $exp) {
    list($nid, $x[$k]) = jf_stored(array('NOTE_TEXT' => 'file ' . $k), $SMALL, null, array('FILE_NAME' => 'cert-' . $k . '.pdf', 'EXPIRES_ON' => $exp, 'DOC_TYPE' => 'Cert'));
}
list($nid, $x['P']) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'kim private'), $SMALL, null, array('FILE_NAME' => 'private-P.pdf', 'EXPIRES_ON' => '2027-01-05'));
list($nid, $x['Q']) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'pat private', 'CREATED_BY' => 'pat'), $SMALL, null, array('FILE_NAME' => 'private-Q.pdf', 'EXPIRES_ON' => '2027-01-02', 'CREATED_BY' => 'pat'));
$x['X'] = jf_file(array('FILE_NAME' => 'gone-X.pdf', 'EXPIRES_ON' => '2027-01-01', 'DELETED_AT' => '2026-12-18 08:00:00.000000'), $SMALL);
list($nid, $x['R']) = jf_stored(array('REPORT_ID' => 200, 'NOTE_TEXT' => 'other report'), $SMALL, null, array('FILE_NAME' => 'other-R.pdf', 'EXPIRES_ON' => '2027-01-01'));
$r = jx_run(array('today' => '2026-12-19', 'dry-run' => true));
A('V-x-dry-run', $r['code'] === 0 && $r['mail'] === array() && jx_told() === null && $r['stats']['mails'] === 3 && $r['stats']['mode'] === 'dry-run' && $r['stats']['due'] === 6
    && $r['audit']['action'] === 'FILES_EXPIRY' && (bool)preg_grep('/report #100 jj: 5 file\(s\), 3 email\(s\) \(dry run\)/', $r['log']), json_encode(array($r['stats'], $r['log'])));
$r = jx_run(array('today' => '2026-12-19'));
$mk = jx_mail_to($r, 'kim@ncsu.edu'); $ml = jx_mail_to($r, 'lee@ncsu.edu'); $mz = jx_mail_to($r, 'adm+zzp1@ncsu.edu');
A('V-x-run', $r['code'] === 0 && $r['to'] === array('adm+zzp1@ncsu.edu', 'kim@ncsu.edu', 'lee@ncsu.edu') && $r['stats']['sent'] === 3 && $r['stats']['mails'] === 3
    && $r['stats']['skipped'] === 3 && $r['stats']['reports'] === 2 && $r['stats']['files'] === 6 && $r['stats']['due'] === 6, json_encode(array($r['stats'], $r['log'])));
A('V-x-kim', $mk && strpos($mk['html'], 'cert-A.pdf') !== false && strpos($mk['html'], 'cert-B.pdf') !== false && strpos($mk['html'], 'cert-C.pdf') !== false
    && strpos($mk['html'], 'private-P.pdf') !== false && strpos($mk['html'], 'cert-D') === false && strpos($mk['html'], 'cert-E') === false && strpos($mk['html'], 'private-Q') === false
    && $mk['subject'] === '4 journal files expire or have expired: Journal test (Penumbra)' && strpos($mk['html'], 'id=jj&amp;journal=1&amp;jtab=files') !== false
    && strpos($mk['html'], 'Hi Kim,') !== false && strpos($mk['html'], 'cert-C.pdf') < strpos($mk['html'], 'cert-B.pdf') && strpos($mk['html'], 'cert-B.pdf') < strpos($mk['html'], 'private-P.pdf'),
    $mk ? $mk['subject'] : json_encode($r['to']));
A('V-x-lee', $ml && strpos($ml['html'], 'private-P') === false && strpos($ml['html'], 'cert-A.pdf') !== false && $ml['subject'] === '3 journal files expire or have expired: Journal test (Penumbra)'
    && $mz && strpos($mz['html'], 'private-P') === false, $ml ? $ml['subject'] : 'none');
$told = jx_told();
A('V-x-record', is_array($told) && $told['_day'] === '2026-12-19' && $told[(string)$x['A']] === array('e' => '2027-01-10', 'm30' => '2026-12-19')
    && $told[(string)$x['B']] === array('e' => '2026-12-19', 'm0' => '2026-12-19') && $told[(string)$x['C']] === array('e' => '2026-12-15', 'm0' => '2026-12-19')
    && $told[(string)$x['P']] === array('e' => '2027-01-05', 'm30' => '2026-12-19') && !isset($told[(string)$x['Q']]) && count($told) === 5 && jx_told(200) === null, json_encode($told));
$nrow = $DB->one("SELECT * FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_notices'");
A('V-x-record-row', $nrow && $nrow['CREATED_BY'] === 'SCHEDULER' && $nrow['FILE_NAME'] === 'Expiry notices' && $nrow['SOURCE'] === 'notices' && (int)$nrow['REPORT_ID'] === 100
    && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_notices'") === 1, json_encode($nrow));
A('V-x-log', !preg_grep('/cert-|private-|other-R|gone-X/', $r['log']) && strpos(json_encode($r['audit']), 'cert-') === false && strpos(json_encode($r['audit']), 'private-') === false
    && (bool)preg_grep('/report #100 jj: 5 file\(s\), 3 email\(s\); not told: pat \(no_access\), gone1 \(gone\), nobody \(not_in_directory\)$/', $r['log'])
    && (bool)preg_grep('/report #200 kk: 1 file\(s\), 0 email\(s\) - nobody named$/', $r['log']) && $r['audit']['rid'] === null, json_encode($r['log']));
$r = jx_run(array('today' => '2026-12-19'));
A('V-x-again-same-day', $r['code'] === 0 && $r['mail'] === array() && jx_told()['_day'] === '2026-12-19', json_encode($r['log']));
$r = jx_run(array('today' => '2026-12-20'));
A('V-x-next-day-nothing-new', $r['code'] === 0 && $r['mail'] === array(), json_encode($r['log']));
// a new expiry date is told again - the day after a report was mailed, not the same day
$DB->x("UPDATE PENUMBRA_FILES SET EXPIRES_ON = '2027-01-12' WHERE ID = ?", array($x['A']));
$r = jx_run(array('today' => '2026-12-19'));
A('V-x-changed-waits', $r['mail'] === array() && (bool)preg_grep('/report #100: \d+ file\(s\), 0 email\(s\) - mailed today already: tomorrow/', $r['log']), json_encode($r['log']));
$r = jx_run(array('today' => '2026-12-20'));
$mk = jx_mail_to($r, 'kim@ncsu.edu');
A('V-x-changed-told', jv_n($r['mail'] ?? null) === 3 && $mk && strpos($mk['html'], 'cert-A.pdf') !== false && strpos($mk['html'], 'cert-B.pdf') === false
    && $mk['subject'] === 'A journal file expires soon: Journal test (Penumbra)' && jx_told()[(string)$x['A']] === array('e' => '2027-01-12', 'm30' => '2026-12-20'), json_encode($r['log']));
// on the day: told again, once; a file seen by nobody named stays untold
$r = jx_run(array('today' => '2027-01-12'));
$mk = jx_mail_to($r, 'kim@ncsu.edu'); $ml = jx_mail_to($r, 'lee@ncsu.edu');
A('V-x-on-the-day', jv_n($r['mail'] ?? null) === 3 && $mk && $mk['subject'] === '3 journal files expire or have expired: Journal test (Penumbra)' && strpos($mk['html'], 'private-P.pdf') !== false
    && strpos($mk['html'], 'cert-E.pdf') !== false && $ml && $ml['subject'] === '2 journal files expire today or soon: Journal test (Penumbra)'
    && jx_told()[(string)$x['A']] === array('e' => '2027-01-12', 'm30' => '2026-12-20', 'm0' => '2027-01-12') && !isset(jx_told()[(string)$x['Q']]), json_encode(array($r['log'], jx_told())));
$r = jx_run(array('today' => '2027-01-13'));
A('V-x-told-twice-at-most', $r['mail'] === array(), json_encode($r['log']));
// what was told of files long past is dropped, once the report mails again
list($nid, $x['N']) = jf_stored(array('NOTE_TEXT' => 'new'), $SMALL, null, array('FILE_NAME' => 'cert-N.pdf', 'EXPIRES_ON' => '2027-03-25'));
$r = jx_run(array('today' => '2027-03-20'));
$told = jx_told(); $keys = array_map('strval', array_keys((array)$told)); sort($keys);
$want = array((string)$x['A'], (string)$x['E'], (string)$x['N'], '_day'); sort($want);
A('V-x-pruned', jv_n($r['mail'] ?? null) === 3 && $keys === $want, json_encode($told));
// every email refused: the record goes back as it was, and the next run tries again
$r = jx_setup();
list($nid, $fa) = jf_stored(array(), $SMALL, null, array('FILE_NAME' => 'cert-A.pdf', 'EXPIRES_ON' => '2027-01-10'));
$GLOBALS['XMAIL_FAIL'] = array('kim@ncsu.edu' => 1, 'lee@ncsu.edu' => 1, 'adm+zzp1@ncsu.edu' => 1);
$r = jx_run(array('today' => '2026-12-19'));
A('V-x-all-refused', $r['code'] === 1 && $r['stats']['sent'] === 0 && $r['stats']['failed'] === 3 && $r['audit']['action'] === 'FILES_EXPIRY_FAIL' && jx_told() === array()
    && (bool)preg_grep('/ERROR report #100: the email to kim was not accepted for delivery/', $r['log']), json_encode(array($r['stats'], jx_told(), $r['log'])));
$GLOBALS['XMAIL_FAIL'] = array('lee@ncsu.edu' => 1);
$r = jx_run(array('today' => '2026-12-19'));
A('V-x-some-refused', $r['code'] === 1 && $r['stats']['sent'] === 2 && $r['stats']['failed'] === 1 && jx_told()['_day'] === '2026-12-19'
    && jx_told()[(string)$fa] === array('e' => '2027-01-10', 'm30' => '2026-12-19'), json_encode(array($r['stats'], jx_told())));
$GLOBALS['XMAIL_FAIL'] = array();
// another run claimed the report a moment before this one had it locked: nobody is told twice
$r = jx_setup();
list($nid, $fa) = jf_stored(array(), $SMALL, null, array('FILE_NAME' => 'cert-A.pdf', 'EXPIRES_ON' => '2027-01-10'));
$DB->after = function ($sql, $db) {
    if (strpos($sql, "OWNER_KIND = 'file_settings' FOR UPDATE") === false) return;
    $db->db->exec("INSERT INTO PENUMBRA_FILES (OWNER_KIND, REPORT_ID, FILE_NAME, MIME_TYPE, FILE_SIZE, SHA256, CREATED_BY, SOURCE, KEYWORDS) VALUES ('file_notices', 100, 'Expiry notices', 'x', 0, '" . hash('sha256', '') . "', 'SCHEDULER', 'notices', '{\"_day\":\"2026-12-19\"}')");
};
$r = jx_run(array('today' => '2026-12-19'));
A('V-x-claim-lock', $r['code'] === 0 && $r['mail'] === array() && $r['stats']['mails'] === 0 && (bool)preg_grep('/report #100 jj: 1 file\(s\), 0 email\(s\) - another run mailed it a moment ago/', $r['log']),
    json_encode(array($r['stats'], $r['log'])));
$DB->fail = function ($sql) { return strpos($sql, "UPDATE PENUMBRA_FILES SET KEYWORDS = :k WHERE ID = :nid") !== false || strpos($sql, "VALUES ('file_notices'") !== false; };
$r = jx_run(array('today' => '2026-12-19'));
A('V-x-claim-failed', $r['code'] === 1 && $r['mail'] === array() && $r['stats']['failed'] === 3 && jx_told() === null
    && (bool)preg_grep('/the record of what was told could not be written .*so nobody was told/', $r['log']), json_encode(array($r['stats'], $r['log'])));
$GLOBALS['XDIR_FAIL'] = true;
$r = jx_run(array('today' => '2026-12-19'));
A('V-x-directory-down', $r['code'] === 1 && $r['mail'] === array() && jx_told() === null && (bool)preg_grep('/report #100 jj: 1 file\(s\), 0 email\(s\) - not told: the people directory could not be read/', $r['log']),
    json_encode($r['log']));
$GLOBALS['XDIR_FAIL'] = false;
// an encrypted report: its files are told only to its administrators, owner and grant holders
$r = jx_setup(array('kim', 'owner', 'adm'));
list($nid, $fa) = jf_stored(array(), $SMALL, null, array('FILE_NAME' => 'cert-A.pdf', 'EXPIRES_ON' => '2027-01-10'));
$GLOBALS['JF_STATE'] = '{"encrypted":true,"content":"x","journal":true}';
$r = jx_run(array('today' => '2026-12-19'));
A('V-x-encrypted', $r['code'] === 0 && $r['to'] === array('adm@ncsu.edu', 'owner@ncsu.edu') && (bool)preg_grep('/not told: kim \(no_access\)$/', $r['log']), json_encode(array($r['to'], $r['log'])));
$GLOBALS['JF_STATE'] = '{"viewOptions":{"journalEnabled":false}}';
$DB->x("DELETE FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_notices'");
$r = jx_run(array('today' => '2026-12-19', 'grants' => function ($u, $sid) { return $u === 'kim' && $sid === 'jj'; }));
A('V-x-journal-off-grant', $r['code'] === 0 && $r['to'] === array('adm@ncsu.edu', 'kim@ncsu.edu', 'owner@ncsu.edu'), json_encode(array($r['to'], $r['log'])));
// a report that is not there; no file store; the guard
$r = jx_setup();
$DB->x("DELETE FROM PENUMBRA_REPORTS WHERE ID = 100");
list($nid, $fa) = jf_stored(array(), $SMALL, null, array('EXPIRES_ON' => '2027-01-10'));
$r = jx_run(array('today' => '2026-12-19'));
A('V-x-no-report', $r['code'] === 0 && $r['mail'] === array() && (bool)preg_grep('/report #100: 1 file\(s\), 0 email\(s\) - no such report/', $r['log']), json_encode($r['log']));
jf_reset(false);
$r = jx_run(array('today' => '2026-12-19'));
A('V-x-no-store', $r['code'] === 0 && $r['mail'] === array() && (bool)preg_grep('/No journal file store on this server/', $r['log']), json_encode($r['log']));
$r = jx_setup();
$gp = array(); for ($i = 1; $i <= 46; $i++) { $gp[] = 'g' . $i; $GLOBALS['XDIR']['g' . $i] = array('email' => 'g' . $i . '@ncsu.edu', 'ouc' => '', 'active' => true, 'name' => 'G' . $i); }
for ($k = 1; $k <= 11; $k++) {
    $rid = 300 + $k;
    $DB->x("INSERT INTO PENUMBRA_REPORTS (ID, SHORT_ID, TITLE, OWNER_ID, AUTHORIZED) VALUES (?, ?, 'G', 'owner', 'public')", array($rid, 'g' . $k));
    jf_file(array('OWNER_KIND' => 'file_settings', 'REPORT_ID' => $rid, 'FILE_NAME' => 'File settings', 'MIME_TYPE' => 'application/x-penumbra-settings', 'SOURCE' => 'settings', 'SOURCE_REF' => 'r1',
        'KEYWORDS' => json_encode(array('v' => 1, 'types' => array(), 'notify' => $gp))), '');
    jf_stored(array('REPORT_ID' => $rid), $SMALL, null, array('EXPIRES_ON' => '2027-01-01'));
}
$r = jx_run(array('today' => '2026-12-19'));
A('V-x-guard', $r['code'] === 2 && $r['mail'] === array() && $r['stats']['guard'] === true && $r['stats']['mails'] === 506
    && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_notices'") === 0 && (bool)preg_grep('/^Guard: 506 emails/', $r['log']), json_encode(array($r['stats'], array_slice($r['log'], -3))));
// (2026-12-23, fsweep) what it says, in its log and to the Health page, until a run that is let through
$xgc = function () use ($TMP) { clearstatcache(); $c = json_decode((string)@file_get_contents($TMP . DIRECTORY_SEPARATOR . 'maint_files_expiry.checks'), true); return is_array($c) ? $c['warnings'] : null; };
$xgw = '506 emails in one run is more than 500. It stopped on purpose: none was sent. Look at why first (its log has the reports). If they may all go out, "Run anyway" beside this job on the Health page sends them. It asks again each night.';
A('FS-V-x-guard-words', $xgc() === array($xgw) && in_array('Guard: ' . $xgw, $r['log'], true) && !preg_grep('/force/', $r['log']) && strpos($r['audit']['msg'], 'stopped on purpose: 506 emails at once') !== false,
    json_encode(array($xgc(), array_slice($r['log'], -3), $r['audit']['msg'])));
$xgr = function () use ($TMP) { clearstatcache(); $c = json_decode((string)@file_get_contents($TMP . DIRECTORY_SEPARATOR . 'maint_files_expiry.checks'), true); return isset($c['stop']) ? $c['stop'] : null; };
// "Run anyway" answers a stop, for no more emails than it said: without one it stops, and with a report more it stops again and says both numbers
$n0 = $xgr(); @unlink($TMP . DIRECTORY_SEPARATOR . 'maint_files_expiry.checks');
$r = jx_run(array('today' => '2026-12-19', 'force' => true)); $a0 = array($r['code'], count($r['mail']), $xgc() === array($xgw), $xgr());
$DB->x("INSERT INTO PENUMBRA_REPORTS (ID, SHORT_ID, TITLE, OWNER_ID, AUTHORIZED) VALUES (312, 'g12', 'G', 'owner', 'public')");
$g12 = array(jf_file(array('OWNER_KIND' => 'file_settings', 'REPORT_ID' => 312, 'FILE_NAME' => 'File settings', 'MIME_TYPE' => 'application/x-penumbra-settings', 'SOURCE' => 'settings', 'SOURCE_REF' => 'r1',
    'KEYWORDS' => json_encode(array('v' => 1, 'types' => array(), 'notify' => $gp))), ''), jf_stored(array('REPORT_ID' => 312), $SMALL, null, array('EXPIRES_ON' => '2027-01-01'))[1]);
$r = jx_run(array('today' => '2026-12-19', 'force' => true)); $a1 = array($r['code'], count($r['mail']), $xgc(), $xgr());
A('FS-V-x-anyway-answers-a-stop', $n0 === array('n' => 506) && $a0 === array(2, 0, true, array('n' => 506)), json_encode(array($n0, $a0)));
A('FS-V-x-anyway-no-more', $a1 === array(2, 0, array(str_replace(array('506 emails', 'more than 500.'), array('552 emails', 'more than 500, and more than the 506 it had stopped at before.'), $xgw)), array('n' => 552)), json_encode($a1));
$DB->x('DELETE FROM PENUMBRA_FILES WHERE ID IN (?, ?)', $g12);
// let past its stop, but out of time before anybody was told: as many wait as before, so the next night stops again - said, and so
$r = jx_run(array('today' => '2026-12-19', 'force' => true, 'secs' => 0)); $c = array($xgc(), $xgr()); $r2 = jx_run(array('today' => '2026-12-19'));
A('FS-V-x-anyway-late', $r['code'] === 0 && $r['mail'] === array() && $r['stats']['late'] === 11 && $r['stats']['waiting'] === 11 && $c === array(array('The mail server took too long: after 3 minutes 11 reports were still to be told. '
    . 'That is more than 500 emails again, so the next night stops on purpose: press "Run anyway" once more then.'), null) && $r2['code'] === 2 && $xgr() === array('n' => 506), json_encode(array($r['stats'], $c, $r2['code'], $xgr())));
$mid = null; $first = function ($to, $s, $h) use (&$mid, $xgc, $xgr) { if ($mid === null) $mid = array($xgc(), $xgr()); $GLOBALS['XMAIL'][] = array('to' => $to, 'subject' => $s, 'html' => $h); return true; };
$r = jx_run(array('today' => '2026-12-19', 'force' => true, 'mailer' => $first));
A('FS-V-x-guard-cleared', $r['code'] === 0 && $xgc() === array() && $xgr() === null && $mid === array(array(), null), json_encode(array($mid, $xgc())));   // before the first email goes, too
A('FS-V-x-anyway', !empty($r['stats']['run_anyway']) && in_array('Run anyway: an administrator let it past its stop, 506 emails at once.', $r['log'], true) && strpos($r['audit']['msg'], ' (run anyway: 506 emails at once)') !== false && $r['audit']['action'] === 'FILES_EXPIRY',
    json_encode(array($r['stats'], array_slice($r['log'], -3), $r['audit']['msg'])));
A('V-x-guard-force', $r['code'] === 0 && jv_n($r['mail'] ?? null) === 506 && $r['stats']['sent'] === 506 && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_notices'") === 11,
    json_encode($r['stats']));
// many files at once: $xbulk's have no note, so nobody sees them; $xmany's have one each, seen by everybody
$xbulk = function ($n, $rid, $col, $day, $name = 'f') {
    global $DB;   // jx_setup makes it anew
    $DB->db->exec('BEGIN');
    $st = $DB->db->prepare("INSERT INTO PENUMBRA_FILES (OWNER_KIND, REPORT_ID, FILE_NAME, MIME_TYPE, FILE_SIZE, SHA256, CREATED_BY, " . $col . ", FILE_DATA) VALUES ('note', ?, ?, 'application/pdf', 1, '" . hash('sha256', 'x') . "', 'kim', ?, 'x')");
    for ($i = 0; $i < $n; $i++) $st->execute(array($rid, $name . $i . '.pdf', $day));
    $DB->db->exec('COMMIT');
};
$xmany = function ($n, $rid, $col, $day, $name) use ($xbulk) {
    global $DB;
    $last = (int)$DB->one('SELECT MAX(ID) AS N FROM PENUMBRA_FILES')['N'];
    $xbulk($n, $rid, $col, $day, $name);
    $DB->x("INSERT INTO PENUMBRA_JOURNAL (REPORT_ID, NOTE_TEXT, CREATED_BY, ATTACH_FILE_ID) SELECT REPORT_ID, 'n', 'kim', ID FROM PENUMBRA_FILES WHERE ID > ?", array($last));
};
// stopped with more files due than a night tells of: nobody is told on the next nights either, so that is not said
$DB->x("DELETE FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_notices'");
$xmany(5001, 100, 'EXPIRES_ON', '2027-01-02', 'f');
$r = jx_run(array('today' => '2026-12-19'));
A('FS-V-x-guard-alone', $r['code'] === 2 && $r['mail'] === array() && $r['stats']['files_more'] === true && $xgc() === array(str_replace('506', '509', $xgw)) && !preg_grep('/next nights\.$/', $r['log']), json_encode(array($xgc(), $r['stats'], array_slice($r['log'], -3))));
// a mail server that is slow, or does not answer: it begins no other report once its time is over; what it did not come to is due still
$x3 = function () {
    jx_setup(array('kim', 'lee', 'pat')); global $DB, $SMALL;
    $DB->x("INSERT INTO PENUMBRA_REPORTS (ID, SHORT_ID, TITLE, OWNER_ID, AUTHORIZED) VALUES (301, 'c1', 'Third', 'owner', 'public')");
    foreach (array(200, 301) as $rid) jf_file(array('OWNER_KIND' => 'file_settings', 'REPORT_ID' => $rid, 'FILE_NAME' => 'File settings', 'MIME_TYPE' => 'application/x-penumbra-settings', 'SOURCE' => 'settings', 'SOURCE_REF' => 'r1',
        'KEYWORDS' => json_encode(array('v' => 1, 'types' => array(), 'notify' => $rid === 301 ? array('kim', 'lee') : array('kim')))), '');
    foreach (array(100, 200, 301, 301) as $rid) jf_stored(array('REPORT_ID' => $rid), $SMALL, null, array('EXPIRES_ON' => '2027-01-01'));
};
$slow = function ($ok) { return function ($to, $s, $h) use ($ok) { $GLOBALS['XMAIL'][] = array('to' => $to, 'subject' => $s, 'html' => $h); usleep(350000); return $ok; }; };
$x3(); $r = jx_run(array('today' => '2026-12-19', 'mailer' => $slow(true), 'secs' => 0.3)); $c = $xgc(); $told = array(jx_told(100) !== null, jx_told(200), jx_told(301)); $n = count($r['mail']);
$r2 = jx_run(array('today' => '2026-12-19'));
A('FS-V-x-out-of-time', $r['code'] === 0 && $n > 0 && $r['stats']['sent'] === $n && $r['stats']['late'] === 2 && $r['stats']['waiting'] === 3 && $r['stats']['mails'] === $n && $told === array(true, null, null)
    && $c === array('The mail server took too long: after 3 minutes 2 reports were still to be told. The next night tells them.') && in_array($c[0], $r['log'], true) && count(preg_grep('/0 email\(s\) - out of time: waits for the next night$/', $r['log'])) === 2
    && strpos($r['audit']['msg'], $n . ' email(s) sent about 1 file(s)') !== false, json_encode(array($r['stats'], $told, $c, $r['log'], $r['audit']['msg'])));
A('FS-V-x-out-of-time-next', $r2['code'] === 0 && count($r2['mail']) === 3 && $xgc() === array() && jx_told(200) !== null && jx_told(301) !== null, json_encode(array($r2['stats'], $r2['log'])));
$x3(); $r = jx_run(array('today' => '2026-12-19', 'mailer' => $slow(false), 'secs' => 0.3)); $n1 = count($r['mail']); $r2 = jx_run(array('today' => '2026-12-19'));
A('FS-V-x-no-answer', $r['code'] === 1 && $n1 === 1 && $r['stats']['failed'] === 1 && $r['stats']['late'] === 2 && $r2['code'] === 0 && count($r2['mail']) >= 4 && $r2['stats']['late'] === 0, json_encode(array($n1, $r['stats'], count($r2['mail']))));

// ---- (2026-12-23, fsweep) the words of the email by the day, how many files a night tells of
$xm = function (array $exps, $keep = 0) {
    $fs = array(); foreach ($exps as $i => $e) $fs[] = array('name' => 'f' . $i . '.pdf', 'type' => '', 'group' => '', 'exp' => $e, 'mark' => strcmp($e, '2026-12-19') <= 0 ? 'm0' : 'm30');
    list($s, $h) = files_expiry_mail(array('TITLE' => 'T', 'SHORT_ID' => 'jj'), $fs, '2026-12-19', 'https://x.test/', 'Kim');
    preg_match_all('#>(Expire[sd](?: today)?)<#', $h, $m); preg_match('#in the journal of (?:"|&quot;)T(?:"|&quot;) (.*?)\.#', $h, $w);
    return array(str_replace(': T (Penumbra)', '', $s), isset($w[1]) ? $w[1] : null, $m[1], strpos($h, '#a12a2a') !== false, substr_count($h, str_replace(': T (Penumbra)', '', $s)) > 0);
};
$P = '2026-12-18'; $T = '2026-12-19'; $S = '2027-01-10';
$want = array(
    'past' => array(array($P), 'A journal file has expired', 'reached its expiry date', array('Expired'), true),
    'today' => array(array($T), 'A journal file expires today', 'expires today', array('Expires today'), true),
    'soon' => array(array($S), 'A journal file expires soon', 'expires within 30 days', array('Expires'), false),
    'past2' => array(array($P, $P), '2 journal files have expired', 'reached their expiry date', array('Expired', 'Expired'), true),
    'today2' => array(array($T, $T), '2 journal files expire today', 'expire today', array('Expires today', 'Expires today'), true),
    'soon2' => array(array($S, $S), '2 journal files expire soon', 'expire within 30 days', array('Expires', 'Expires'), false),
    'past+today' => array(array($P, $T), '2 journal files expire today or have expired', 'expire today or have expired', array('Expired', 'Expires today'), true),
    'past+soon' => array(array($P, $S), '2 journal files expire or have expired', 'expire within 30 days or have expired', array('Expired', 'Expires'), true),
    'today+soon' => array(array($T, $S), '2 journal files expire today or soon', 'expire today or within 30 days', array('Expires today', 'Expires'), true),
    'all' => array(array($P, $T, $S), '3 journal files expire or have expired', 'expire within 30 days or have expired', array('Expired', 'Expires today', 'Expires'), true));
$bad = array(); foreach ($want as $k => $w) { $g = $xm($w[0]); if ($g !== array($w[1], $w[2], $w[3], $w[4], true)) $bad[$k] = $g; }
A('FS-V-x-mail-by-day', !$bad, json_encode($bad));
list($xs, $xh) = files_expiry_mail(array('TITLE' => 'T', 'SHORT_ID' => 'jj'), array(array('name' => 'f.pdf', 'type' => '', 'group' => '', 'exp' => $S, 'mark' => 'm30')), '2026-12-19', 'https://x.test/', '');
A('FS-V-x-mail-foot', strpos($xh, 'Each file is told of twice at most: in the 30 days before it expires, and on the day. A new version, or a changed expiry date, is told of again by its own date.') !== false && FILES_EXPIRY_WARN_DAYS === 30,
    substr(strip_tags($xh), -500));
$xckp = $TMP . DIRECTORY_SEPARATOR . 'maint_files_expiry.checks';
$xck = function () use ($xckp) { clearstatcache(); $c = is_file($xckp) ? json_decode((string)file_get_contents($xckp), true) : null; return $c ? $c['warnings'] : null; };
@unlink($xckp);
// a night tells of 5000 files of each kind, the soonest dates first, and the next nights take the others: what a night leaves out, its plan's
// emails (files seen by two people count once; the two kinds apart; an email, or a report, with no file left is not sent)
$xp = function ($rid, array $files) { return array('mails' => array_map(function ($fs) { return array('files' => array_map(function ($f) { return array('fid' => $f[0], 'exp' => $f[1], 'mark' => $f[2]); }, $fs)); }, $files)); };
$xids = function ($plan) { $o = array(); foreach ($plan as $rid => $p) foreach ($p['mails'] as $i => $m) foreach ($m['files'] as $f) $o[$rid . '/' . $i][] = $f['fid']; return $o; };
$plan0 = array(1 => $xp(1, array(array(array(9, '2027-01-02', 'm30'), array(5, '2027-01-03', 'm30')), array(array(5, '2027-01-03', 'm30')))),
    2 => $xp(2, array(array(array(8, '2027-01-01', 'm30'), array('k3', '2026-12-18', 'k'), array('k8', '2026-12-17', 'k')))),
    3 => $xp(3, array(array(array(4, '2027-01-03', 'm30')))));
$pl = $plan0; $all4 = files_expiry_tonight($pl, false, 4) === array() && files_expiry_tonight($pl, true, 2) === array() && $pl === $plan0;
$l3 = files_expiry_tonight($pl, false, 3); $g3 = $xids($pl);
$l2 = files_expiry_tonight($pl, false, 2); $g2 = $xids($pl); $k1 = files_expiry_tonight($pl, true, 1); $gk = $xids($pl);
A('FS-V-x-tonight', $all4 && $l3 === array(3 => 1) && $g3 === array('1/0' => array(9, 5), '1/1' => array(5), '2/0' => array(8, 'k3', 'k8'))
    && $l2 === array(1 => 1) && $g2 === array('1/0' => array(9), '2/0' => array(8, 'k3', 'k8')) && $k1 === array(2 => 1) && $gk === array('1/0' => array(9), '2/0' => array(8, 'k8')) && array_keys($pl) === array(1, 2) && count($pl[1]['mails']) === 1,
    json_encode(array($all4, $l3, $g3, $l2, $g2, $k1, $gk)));
$xset = function () { jx_setup(array('kim')); jf_file(array('OWNER_KIND' => 'file_settings', 'REPORT_ID' => 200, 'FILE_NAME' => 'File settings', 'MIME_TYPE' => 'application/x-penumbra-settings', 'SOURCE' => 'settings', 'SOURCE_REF' => 'r1',
    'KEYWORDS' => json_encode(array('v' => 1, 'types' => array(), 'notify' => array('kim')))), ''); };
$xnights = function (array $days, $re) { $o = array();   // what each night told of, by the letter its files' names begin with
    foreach ($days as $d) { $r = jx_run(array('today' => $d)); $o[$d] = array(); foreach ($r['mail'] as $m) { preg_match_all($re, $m['html'], $k); foreach ($k[1] as $c) $o[$d][$c] = ($o[$d][$c] ?? 0) + 1; } ksort($o[$d]); }
    return $o; };
$more = 'More than 5000 files were due a notice at once: those with the soonest dates come first, the others on the next nights.';
// two dates, 5500 files, the later date in the report that comes first: 5000 the first night, the others the next, each on its day
$xset(); $xmany(2500, 100, 'EXPIRES_ON', '2026-12-31', 'L'); $xmany(3000, 200, 'EXPIRES_ON', '2026-12-30', 'S');
$r = jx_run(array('today' => '2026-12-19', 'dry-run' => true)); $dryC = $xck();
$r = jx_run(array('today' => '2026-12-19')); $n1 = array();
foreach ($r['mail'] as $m) foreach (array('L', 'S') as $c) $n1[$c] = ($n1[$c] ?? 0) + preg_match_all('/>' . $c . '\d+\.pdf</', $m['html']);
A('FS-V-x-soonest-first', $r['code'] === 0 && $n1 === array('L' => 2000, 'S' => 3000) && $r['stats']['files'] === 5500 && $r['stats']['due'] === 5500 && $r['stats']['files_more'] === true && $r['stats']['kfiles_more'] === false && $dryC === null,
    json_encode(array($n1, $r['stats'], $dryC)));
A('FS-V-x-more-said', $xck() === array($more) && (bool)preg_grep('/^5500 journal file\(s\) expire between/', $r['log']) && preg_match('/^Done: exit 0, 2 email\(s\) sent in [0-9.]+s\. ' . preg_quote($more, '/') . '$/', end($r['log'])) === 1
    && (bool)preg_grep('/report #100 jj: 2500 file\(s\), 1 email\(s\) - 500 file\(s\) wait for the next nights$/', $r['log']) && (bool)preg_grep('/report #200 kk: 3000 file\(s\), 1 email\(s\)$/', $r['log'])
    && $r['stats']['waiting'] === 500 && $r['audit']['msg'] === 'Journal file expiry notices: 2 email(s) sent about 5000 file(s)', json_encode(array($xck(), $r['log'], $r['audit'])));
$n2 = $xnights(array('2026-12-20'), '/>([LS])\d+\.pdf</'); $ck2 = $xck();
$n2 += $xnights(array('2026-12-21', '2026-12-30', '2026-12-31', '2027-01-01'), '/>([LS])\d+\.pdf</');
A('FS-V-x-next-nights', $n2 === array('2026-12-20' => array('L' => 500), '2026-12-21' => array(), '2026-12-30' => array('S' => 3000), '2026-12-31' => array('L' => 2500), '2027-01-01' => array()) && $ck2 === array(),
    json_encode(array($n2, $ck2)));
// files nobody named can see (no note of theirs is open to one) are due every night, and take nobody's place
$xset(); $xbulk(5001, 100, 'EXPIRES_ON', '2026-12-18'); $xbulk(5001, 100, 'RETAIN_UNTIL', '2026-12-10');
jf_stored(array('REPORT_ID' => 200, 'NOTE_TEXT' => 'x'), $SMALL, null, array('FILE_NAME' => 'licence.pdf', 'EXPIRES_ON' => '2026-12-19'));
$r = jx_run(array('today' => '2026-12-19')); $mk = jx_mail_to($r, 'kim@ncsu.edu');
A('FS-V-x-unseen-no-place', $mk && strpos($mk['html'], 'licence.pdf') !== false && $r['stats']['files'] === 5002 && $r['stats']['kfiles'] === 5001 && $r['stats']['files_more'] === false && $r['stats']['kfiles_more'] === false && $xck() === array(),
    json_encode(array($r['stats'], $r['to'], $xck())));
// the ends of keep periods the same, a limit of their own beside the expiry dates'
$xset(); $xmany(5001, 100, 'RETAIN_UNTIL', '2026-12-18', 'K'); $xmany(3, 200, 'RETAIN_UNTIL', '2026-12-20', 'O');
$xmany(2, 200, 'EXPIRES_ON', '2027-01-10', 'E');
$r = jx_run(array('today' => '2026-12-19')); $kck = $xck(); $kn = array(); foreach ($r['mail'] as $m) foreach (array('E', 'K') as $c) $kn[$c] = ($kn[$c] ?? 0) + preg_match_all('/>' . $c . '\d+\.pdf</', $m['html']);
$n3 = $xnights(array('2026-12-20', '2026-12-21', '2026-12-22'), '/>([EKO])\d+\.pdf</');
A('FS-V-x-keep-next-nights', $kn === array('E' => 2, 'K' => 5000) && $r['stats']['kfiles'] === 5001 && $r['stats']['kfiles_more'] === true && $r['stats']['files_more'] === false && $kck === array($more)
    && $n3 === array('2026-12-20' => array('K' => 1), '2026-12-21' => array('O' => 3), '2026-12-22' => array()), json_encode(array($kn, $r['stats'], $kck, $n3)));

// the job tells nobody the app would not let in: files_expiry_person_can against journalTargetCanView + journalTargetCanOpenJournal
if (!function_exists('penumbraNormalizeGrants')) { function penumbraNormalizeGrants($cfg, $uid) { return isset($GLOBALS['JX_GRANTS'][$uid]) ? $GLOBALS['JX_GRANTS'][$uid] : array(); } }
if (!function_exists('penumbraReportGrantMatches')) { function penumbraReportGrantMatches($g, $sid) { return in_array($sid, (array)$g, true); } }
$savedCfg = isset($GLOBALS['config']) ? $GLOBALS['config'] : null; $savedAdm = isset($GLOBALS['allowedUsers']) ? $GLOBALS['allowedUsers'] : null;
$GLOBALS['config'] = array(); $GLOBALS['allowedUsers'] = array('adm');
$GLOBALS['JX_GRANTS'] = array('gq' => array('jj'));
$states = array(
    'on' => array(array('on' => true, 'enc' => false), '{"viewOptions":{"journalEnabled":true}}'),
    'off' => array(array('on' => false, 'enc' => false), '{"viewOptions":{"journalEnabled":false}}'),
    'enc-on' => array(array('on' => false, 'enc' => true, 'encOn' => true), '{"encrypted":true,"content":"x","journal":true}'),
    'enc-off' => array(array('on' => false, 'enc' => true, 'encOn' => false), '{"encrypted":true,"content":"x","journal":false}'),
    'enc-old' => array(array('on' => false, 'enc' => true, 'encOn' => null), '{"encrypted":true,"content":"x"}'));
$people = array('kim' => '', 'lee' => '123456', 'owner' => '', 'OWNER' => '', 'adm' => '', 'gq' => '', 'pat' => '129999', 'oz' => '120000', '' => '');
$lists = array('', 'kim', 'public', '1234', '12', '123456', 'kim, <Lee Park> lee@ncsu.edu', 'pat@ncsu.edu');
$more = array(); $same = 0; $stricter = array(); $cases = 0; $yes = 0;
$gr = function ($u, $sid) { return penumbraReportGrantMatches(penumbraNormalizeGrants($GLOBALS['config'], $u), $sid); };
foreach ($states as $sk => $st) {
    $GLOBALS['JF_FLAGS'] = $st[0]; $GLOBALS['JF_STATE'] = $st[1];
    $jf = files_expiry_flags(100);
    foreach ($lists as $list) {
        $rep = array('ID' => 100, 'SHORT_ID' => 'jj', 'TITLE' => 'T', 'OWNER_ID' => 'owner', 'AUTHORIZED' => $list);
        foreach ($people as $u => $ouc) {
            $u = (string)$u;
            $job = files_expiry_person_can($rep, $u, $ouc, $jf, array('adm'), $gr);
            $appOk = journalTargetCanView($rep, $u, $ouc) && jfReal_journalTargetCanOpenJournal($rep, $u);
            $cases++;
            if ($job) $yes++;
            if ($job && !$appOk) $more[] = "$sk|$list|$u";
            elseif ($job === $appOk) $same++;
            else $stricter[] = "$sk|$list|$u";
        }
    }
}
$GLOBALS['config'] = $savedCfg; $GLOBALS['allowedUsers'] = $savedAdm; unset($GLOBALS['JF_FLAGS'], $GLOBALS['JF_STATE'], $GLOBALS['JX_GRANTS']);
$enc = 0; foreach ($stricter as $s) { if (strpos($s, 'enc-on|') === 0) $enc++; }
A('V-x-never-more', !$more && $yes > 40, json_encode(array_slice($more, 0, 8)) . " yes=$yes");
A('V-x-stricter-only-encrypted', $enc === count($stricter) && $enc > 0 && $same + count($stricter) === $cases, json_encode(array_slice($stricter, 0, 8)) . " same=$same cases=$cases");
$rep = array('ID' => 100, 'SHORT_ID' => 'jj', 'TITLE' => 'T', 'OWNER_ID' => 'owner', 'AUTHORIZED' => 'kim');
A('V-x-enc-flag', files_expiry_person_can($rep, 'kim', '', array('on' => true, 'enc' => false), array('adm'), null) === true
    && files_expiry_person_can($rep, 'kim', '', array('on' => true, 'enc' => true), array('adm'), null) === false
    && files_expiry_person_can($rep, 'owner', '', array('on' => true, 'enc' => true), array('adm'), null) === true, 'an encrypted report: its access list is not enough');

// ============================================================================================ I: search inside files (jftext)
// Each file's words read once and kept on its own row (the build's penumbra_filetext.php over this stand-in, where a
// CLOB's length and places count characters as Oracle's do): the Files tab's files_text_read and files_search, the
// list's word on them, the status counts, files_text_reset, the files_text job, and a new file asking for the job.
// The page's times are this test's (4 seconds a call, 0.2 a file, 5 files a search: defined at the top).
function jf_zip(array $files) {   // a zip as Word writes one: each part deflated
    $out = ''; $cd = ''; $n = 0;
    foreach ($files as $name => $data) {
        $z = gzdeflate($data); $crc = crc32($data);
        $cd .= pack('VvvvvvvVVVvvvvvVV', 0x02014b50, 20, 20, 0x0800, 8, 0, 0x5821, $crc, strlen($z), strlen($data), strlen($name), 0, 0, 0, 0, 0, strlen($out)) . $name;
        $out .= pack('VvvvvvVVVvv', 0x04034b50, 20, 0x0800, 8, 0, 0x5821, $crc, strlen($z), strlen($data), strlen($name), 0) . $name . $z; $n++;
    }
    return $out . $cd . pack('VvvvvVVv', 0x06054b50, 0, 0, $n, $n, strlen($cd), strlen($out), 0);
}
function jf_docx($text) {   // a Word file of one paragraph
    return jf_zip(array('[Content_Types].xml' => '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        . '<Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
        'word/document.xml' => '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
        . '<w:p><w:r><w:t>' . htmlspecialchars($text, ENT_XML1) . '</w:t></w:r></w:p></w:body></w:document>'));
}
function jf_pdf($ops, $deflate = false) {   // one page, $ops its content (text drawn in Helvetica)
    $cs = is_array($ops) ? implode("\n", $ops) : (string)$ops;
    if ($deflate) { $z = gzcompress($cs); $st = "<< /Length " . strlen($z) . " /Filter /FlateDecode >>\nstream\n" . $z . "\nendstream"; }
    else $st = "<< /Length " . strlen($cs) . " >>\nstream\n" . $cs . "\nendstream";
    $objs = array('<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>', $st, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    $out = "%PDF-1.4\n"; $offs = array();
    foreach ($objs as $i => $o) { $offs[] = strlen($out); $out .= ($i + 1) . " 0 obj\n" . $o . "\nendobj\n"; }
    $x = strlen($out);
    $out .= "xref\n0 " . (count($objs) + 1) . "\n0000000000 65535 f \n";
    foreach ($offs as $o) $out .= sprintf("%010d 00000 n \n", $o);
    return $out . "trailer\n<< /Size " . (count($objs) + 1) . " /Root 1 0 R >>\nstartxref\n" . $x . "\n%%EOF\n";
}
function jf_txt($text, array $c = array(), $name = 'minutes.txt', $mime = 'text/plain') {   // a note with its file in the store, its words not read
    return jf_stored($c + array('ATTACH_NAME' => $name, 'ATTACH_MIME' => $mime), $text, null, array('FILE_NAME' => $name, 'MIME_TYPE' => $mime));
}
function jf_read($user, array $fids, array $setup = array()) { return jf_run('files_text_read', $user, $setup + array('body' => array('report_id' => 'jj', 'file_ids' => $fids))); }
function jf_find($user, $q, array $setup = array()) { return jf_run('files_search', $user, $setup + array('body' => array('report_id' => 'jj', 'q' => $q))); }
function jf_reset_text($user, array $body, $admin = true) { return jf_run('files_text_reset', $user, array('body' => $body, 'admin' => $admin)); }
function jf_snip($pieces) { $s = ''; foreach ((array)$pieces as $p) $s .= $p[1] ? '[' . $p[0] . ']' : $p[0]; return $s; }   // the marked words in [ ]
function jf_st($r) { return ($r['j'] && isset($r['j']['st'])) ? (array)$r['j']['st'] : null; }
function jf_text($fid) { $r = jf_row('PENUMBRA_FILES', $fid); return $r ? $r['TEXT_STATE'] : 'no row'; }
function jf_flag($kind) {   // a job flag in the test's state folder: 'on', or null (none, or "off")
    $p = $GLOBALS['TMP'] . DIRECTORY_SEPARATOR . 'maint_files_text.' . $kind;
    return (is_file($p) && strtolower(substr(ltrim((string)file_get_contents($p)), 0, 3)) !== 'off') ? 'on' : null;
}
function jf_flag_clear() { foreach (array('request', 'paused') as $k) { $p = $GLOBALS['TMP'] . DIRECTORY_SEPARATOR . 'maint_files_text.' . $k; if (is_file($p)) unlink($p); } }
function jf_pause() { file_put_contents($GLOBALS['TMP'] . DIRECTORY_SEPARATOR . 'maint_files_text.paused', "on\n"); }
function jf_tjob(array $opts = array()) {
    $GLOBALS['TLOG'] = array(); $GLOBALS['AUDIT'] = array(); $GLOBALS['WARN'] = array();
    $u = isset($GLOBALS['currentUserKey']) ? $GLOBALS['currentUserKey'] : null;
    ob_start(); $code = files_text_run($opts); $echo = ob_get_clean();
    $GLOBALS['DB']->endRequest(); $GLOBALS['DB']->after = null; $GLOBALS['DB']->fail = null;
    foreach ($GLOBALS['WARN'] as $w) $GLOBALS['ALLWARN'][$w] = true;
    $a = null; foreach ($GLOBALS['AUDIT'] as $x) { if (strpos($x['action'], 'FILES_TEXT') === 0) $a = $x; }
    return array('code' => $code, 'log' => $GLOBALS['TLOG'], 'audit' => $a, 'stats' => $a ? json_decode((string)$a['after'], true) : null, 'echo' => $echo,
                 'user_after' => isset($GLOBALS['currentUserKey']) ? $GLOBALS['currentUserKey'] : null, 'user_before' => $u);
}
function jf_u16len($s) { return intdiv(strlen(mb_convert_encoding((string)$s, 'UTF-16LE', 'UTF-8')), 2); }
function jf_errlog() { $p = ini_get('error_log'); return ($p && is_file($p)) ? (string)file_get_contents($p) : ''; }
$stateHere = $STATE_HERE();
A('I-state-dir-is-the-tests', $stateHere, function_exists('penumbra_maintenance_state_dir') ? penumbra_maintenance_state_dir() : 'no penumbra_maintenance.php');

// ---- the install statement: four columns, the fold kept in the buffer cache
$Q = journalInstallStatements(true, true);
A('I-ddl', isset($Q['files_text_alter']) && $Q['files_text_alter'] === 'ALTER TABLE NC_REPORTING.PENUMBRA_FILES ADD (TEXT_BODY CLOB, TEXT_FOLD CLOB, TEXT_STATE VARCHAR2(40), TEXT_AT TIMESTAMP) LOB (TEXT_FOLD) STORE AS (CACHE)',
    isset($Q['files_text_alter']) ? $Q['files_text_alter'] : 'none');
A('I-ddl-app', isset($STMTS_APP['files_text_alter']) && strpos($STMTS_APP['files_text_alter'], 'ALTER TABLE PENUMBRA_FILES ADD (TEXT_BODY CLOB,') === 0);
$ks = array_keys($Q); $noTc = array();
foreach (array('TEXT_BODY', 'TEXT_FOLD', 'TEXT_STATE', 'TEXT_AT') as $c) if (!isset($Q['files_comment_' . strtolower($c)]) || strpos($Q['files_comment_' . strtolower($c)], 'PENUMBRA_FILES.' . $c . ' IS ') === false) $noTc[] = $c;
A('I-ddl-comments', !$noTc && strpos($Q['files_comment_text_state'], 'later (left for the files_text job)') !== false
    && array_search('files_text_alter', $ks) > array_search('files_table', $ks), implode(', ', $noTc));
jf_reset(true);
A('I-standin-columns', jf_n("SELECT COUNT(*) FROM ALL_TAB_COLUMNS WHERE TABLE_NAME = 'PENUMBRA_FILES' AND COLUMN_NAME IN ('TEXT_BODY', 'TEXT_FOLD', 'TEXT_STATE', 'TEXT_AT')") === 4);

// ---- ready or not: the four columns, in the app's own schema, asked of the dictionary
A('I-ready', journalFilesTextReady() === true);
$DB->x("DELETE FROM ALL_TAB_COLUMNS WHERE COLUMN_NAME = 'TEXT_AT'");
A('I-not-ready-three-columns', journalFilesTextReady() === false);
jf_reset(true); $DB->x("UPDATE ALL_TAB_COLUMNS SET OWNER = 'SOMEONE_ELSE' WHERE COLUMN_NAME IN ('TEXT_BODY', 'TEXT_FOLD', 'TEXT_STATE', 'TEXT_AT')");
A('I-not-ready-other-schema', journalFilesReady() === true && journalFilesTextReady() === false);
jf_reset(false);
A('I-not-ready-no-store', journalFilesTextReady() === false);
jf_reset(true); $DB->x("DELETE FROM ALL_TAB_COLUMNS WHERE TABLE_NAME = 'PENUMBRA_JOURNAL' AND COLUMN_NAME = 'ATTACH_FILE_ID'");
A('I-not-ready-journal-unlinked', journalFilesReady() === false && journalFilesTextReady() === false, 'the four columns there, the journal not pointing at the store');
jf_reset(true); $DB->dictFail = true; $th = '';
try { $rd = journalFilesTextReady(); } catch (Throwable $e) { $rd = null; $th = $e->getMessage(); }
$DB->dictFail = false;
A('I-ready-check-fails-quietly', $rd === false && $th === '', $th);
jf_reset(true);
A('I-ready-again', journalFilesTextReady() === true);

// ---- files_text_read: the words of the files asked for, of notes the reader can see, in the order asked
jf_flag_clear();
list($n1, $f1) = jf_txt("Minutes of the board.\nThe quick brown fox jumps over the lazy dog. Caf\u{00E9} au lait \u{201C}served\u{201D}.");
list($n2, $f2) = jf_txt(jf_pdf('BT /F1 12 Tf 72 720 Td (Signed by the dean on Tuesday) Tj ET'), array(), 'signed form.pdf', 'application/pdf');
list($n3, $f3) = jf_txt(jf_docx('Budget request for the zebrafish facility'), array(), 'budget.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
list($n4, $f4) = jf_txt('---- .... ----', array(), 'rule.txt');   // no words in it
list($n5, $f5) = jf_txt('Quick notes for lee only', array('IS_PRIVATE' => 1, 'CREATED_BY' => 'lee', 'AUTHOR_NAME' => 'Lee Park'), 'private.txt');   // a private thread, not kim's
list($n6, $f6) = jf_txt('Never asked for: quick');
list($nx, $fx) = jf_txt('Another report quick', array('REPORT_ID' => 200));
$r = jf_read('kim', array($f1, $f2, $f3, $f4, $f5, $fx));
$st = jf_st($r);
A('I-read-answer', $r['j'] && $r['j']['status'] === 'success' && $r['j']['read'] === 4 && $r['j']['left'] === array() && !$r['thrown'], jf_brief($r));
A('I-read-codes', $st === array($f1 => '', $f2 => '', $f3 => '', $f4 => 'n'), json_encode($st));
$row1 = jf_row('PENUMBRA_FILES', $f1);
A('I-read-kept', $row1['TEXT_STATE'] === 'ok' && strpos($row1['TEXT_BODY'], "Minutes of the board.\nThe quick brown fox") === 0 && strpos($row1['TEXT_BODY'], "Caf\u{00E9} au lait") !== false
    && $row1['TEXT_AT'] !== null, json_encode(array($row1['TEXT_STATE'], substr((string)$row1['TEXT_BODY'], 0, 80))));
A('I-read-fold', strpos($row1['TEXT_FOLD'], 'minutes of the board. the quick brown fox') === 0 && strpos($row1['TEXT_FOLD'], 'cafe au lait "served"') !== false
    && jf_u16len($row1['TEXT_FOLD']) === jf_u16len($row1['TEXT_BODY']), substr((string)$row1['TEXT_FOLD'], 0, 120));
A('I-read-pdf', strpos((string)jf_row('PENUMBRA_FILES', $f2)['TEXT_BODY'], 'Signed by the dean on Tuesday') !== false, (string)jf_row('PENUMBRA_FILES', $f2)['TEXT_BODY']);
A('I-read-docx', strpos((string)jf_row('PENUMBRA_FILES', $f3)['TEXT_BODY'], 'zebrafish facility') !== false, (string)jf_row('PENUMBRA_FILES', $f3)['TEXT_BODY']);
A('I-read-none', jf_text($f4) === 'none' && jf_row('PENUMBRA_FILES', $f4)['TEXT_BODY'] === null && jf_row('PENUMBRA_FILES', $f4)['TEXT_FOLD'] === null);
A('I-read-not-private', jf_text($f5) === null, 'a private thread not the reader\'s: not read for them');
A('I-read-not-other-report', jf_text($fx) === null);
A('I-read-only-asked', jf_text($f6) === null);
A('I-read-committed', !$r['left_open'] && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE TEXT_STATE LIKE 'reading %'") === 0);
A('I-read-asks-no-job', jf_flag('request') === null, 'every file read in time: the job is not asked');
$r = jf_read('kim', array($f1, $f2));
A('I-read-once', $r['j'] && $r['j']['read'] === 0 && jf_st($r) === array(), jf_brief($r));
$r = jf_read('lee', array($f5));
A('I-read-own-private', $r['j'] && $r['j']['read'] === 1 && jf_text($f5) === 'ok', jf_brief($r));
$r = jf_read('kim', array());
A('I-read-nothing-asked', $r['j'] && $r['j']['status'] === 'success' && $r['j']['read'] === 0, jf_brief($r));
$r = jf_run('files_text_read', 'kim', array('body' => array('report_id' => 'jj', 'file_ids' => array('x', -3, array(1), 0, null, false))));
A('I-read-junk-ids', $r['j'] && $r['j']['status'] === 'success' && $r['j']['read'] === 0 && !$r['thrown'] && jf_text($f6) === null, jf_brief($r));
$r = jf_run('files_text_read', 'kim', array('body' => array('report_id' => 'jj', 'file_ids' => (string)$f6)));
A('I-read-ids-not-a-list', $r['j'] && $r['j']['read'] === 0 && jf_text($f6) === null, jf_brief($r));
$r = jf_read('kim', array($f6), array('method' => 'GET'));
A('I-read-post-only', $r['code'] === 405 && jf_text($f6) === null, jf_brief($r));
$GLOBALS['JF_NOVIEW'] = true; $r = jf_read('kim', array($f6)); $GLOBALS['JF_NOVIEW'] = false;
A('I-read-no-access', $r['code'] === 403 && jf_text($f6) === null, jf_brief($r));
$GLOBALS['JF_JOFF'] = true; $r = jf_read('kim', array($f6)); $GLOBALS['JF_JOFF'] = false;
A('I-read-journal-off', $r['code'] === 403 && jf_text($f6) === null, jf_brief($r));
$r = jf_run('files_text_read', 'kim', array('body' => array('file_ids' => array($f6))));
A('I-read-needs-report', $r['code'] === 400 && jf_text($f6) === null, jf_brief($r));

// ---- longer than the limit (its start kept: c), longer than the page gives a file (left for the job: u), out of the call's time
list($nc, $fcut) = jf_txt(str_repeat('abcdefghi ', 110000), array(), 'long list.txt');
$ops = array(); for ($i = 0; $i < 50000; $i++) $ops[] = 'BT /F1 9 Tf 20 ' . (700 - ($i % 60) * 11) . ' Td (Word' . ($i % 97) . ' line ' . $i . ') Tj ET';
list($ns, $fslow) = jf_txt(jf_pdf($ops, true), array(), 'big scan.pdf', 'application/pdf');   // about half a second to read: more than the page gives a file here
jf_flag_clear();
$r = jf_read('kim', array($fslow, $fcut));
$st = jf_st($r); $rc = jf_row('PENUMBRA_FILES', $fcut);
A('I-cut', $st !== null && isset($st[$fcut]) && $st[$fcut] === 'c' && $rc['TEXT_STATE'] === 'cut' && jf_u16len($rc['TEXT_BODY']) <= 1000000 && jf_u16len($rc['TEXT_BODY']) > 999000
    && jf_u16len($rc['TEXT_FOLD']) === jf_u16len($rc['TEXT_BODY']), json_encode($st) . ' ' . jf_u16len($rc['TEXT_BODY']));
A('I-later', isset($st[$fslow]) && $st[$fslow] === 'u' && $r['j']['read'] === 2 && jf_text($fslow) === 'later' && jf_row('PENUMBRA_FILES', $fslow)['TEXT_BODY'] === null, jf_brief($r));
A('I-later-asks-the-job', jf_flag('request') === 'on');
$el = jf_errlog();
A('I-later-logged-by-id', strpos($el, '[PENUMBRA FILETEXT] file ' . $fslow . ' later: time') !== false && strpos($el, 'big scan') === false, substr($el, -300));
$r = jf_read('kim', array($fslow));
A('I-later-not-the-pages', $r['j'] && $r['j']['read'] === 0 && jf_text($fslow) === 'later', jf_brief($r));
list($na, $fa) = jf_txt('first of three'); list($nb2, $fb2) = jf_txt('second of three'); list($nc3, $fc3) = jf_txt('third of three');
$once = false;
$DB->after = function ($sql) use (&$once) { if (!$once && strpos($sql, 'SET TEXT_STATE = :st, TEXT_BODY = :tb') !== false) { $once = true; usleep(1200000); } };
$r = jf_read('kim', array($fc3, $fa, $fb2));
A('I-out-of-time-left', $r['j'] && $r['j']['read'] === 1 && jf_st($r) === array($fc3 => '') && $r['j']['left'] === array($fa, $fb2) && jf_text($fa) === null && jf_text($fb2) === null, jf_brief($r));
$r = jf_read('kim', $r['j'] ? $r['j']['left'] : array());
A('I-out-of-time-next-call', $r['j'] && $r['j']['read'] === 2 && jf_text($fa) === 'ok' && jf_text($fb2) === 'ok', jf_brief($r));

// ---- a file taken: by another reading (left alone), by one that died (taken again), by one that died three times (failed)
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'reading 1', TEXT_AT = ? WHERE ID = ?", array($DB->peek(), $f6));
$r = jf_read('kim', array($f6));
A('I-taken-fresh', $r['j'] && $r['j']['read'] === 0 && jf_text($f6) === 'reading 1', jf_brief($r));
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'reading 1', TEXT_AT = '2026-12-19 09:00:00.000000' WHERE ID = ?", array($f6));
$r = jf_read('kim', array($f6));
A('I-taken-stale', $r['j'] && $r['j']['read'] === 1 && jf_text($f6) === 'ok', jf_brief($r));
list($n7, $f7) = jf_txt('Third time unlucky');
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'reading 3', TEXT_AT = '2026-12-19 09:00:00.000000' WHERE ID = ?", array($f7));
$r = jf_read('kim', array($f7));
A('I-taken-third-death-fails', $r['j'] && $r['j']['read'] === 0 && jf_text($f7) === 'failed', jf_brief($r) . ' ' . jf_text($f7));
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'reading 2', TEXT_AT = '2026-12-19 09:00:00.000000' WHERE ID = ?", array($f7));
$oci = getOci8Connection();
$t0 = pnbft_db_take($oci, $f7, false); $DB->endRequest();
A('I-taken-second-death', $t0 === true && jf_text($f7) === 'reading 3');
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = NULL, TEXT_AT = NULL WHERE ID = ?", array($f7));
$t1 = pnbft_db_take($oci, $f7, false); $t2 = pnbft_db_take($oci, $f7, false); $DB->endRequest();
A('I-take-once', $t1 === true && $t2 === false && jf_text($f7) === 'reading 1');
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'later', TEXT_AT = NULL WHERE ID = ?", array($f7));
$t3 = pnbft_db_take($oci, $f7, false); $t4 = pnbft_db_take($oci, $f7, true); $DB->endRequest();
A('FS-stale-clock', substr_count(pnbft_db_takeable(true) . pnbft_db_takeable(false), 'f.TEXT_AT < CAST(SYSTIMESTAMP AS TIMESTAMP) - NUMTODSINTERVAL(:stale') === 2, 'TEXT_AT has no time zone: compared with a clock that has none');
A('I-later-is-the-jobs', $t3 === false && $t4 === true && jf_text($f7) === 'reading 1');
$k1 = pnbft_db_keep($oci, $f7, 'ok', 'Kept Words'); $k2 = pnbft_db_keep($oci, $f7, 'ok', 'kept twice'); $DB->endRequest();
A('I-keep-while-taken', $k1 === 1 && $k2 === 0 && jf_row('PENUMBRA_FILES', $f7)['TEXT_BODY'] === 'Kept Words' && jf_row('PENUMBRA_FILES', $f7)['TEXT_FOLD'] === 'kept words');
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'reading 1', TEXT_AT = ?, DELETED_AT = ? WHERE ID = ?", array('2026-12-19 09:00:00.000000', '2026-12-19 09:30:00.000000', $f7));
$t5 = pnbft_db_take($oci, $f7, true); $DB->endRequest();
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'ok', DELETED_AT = NULL WHERE ID = ?", array($f7));
A('I-take-not-deleted', $t5 === false);
$DB->x("UPDATE PENUMBRA_FILES SET ENC = 'aes', TEXT_STATE = NULL, TEXT_BODY = NULL, TEXT_FOLD = NULL WHERE ID = ?", array($f6));
$r = jf_read('kim', array($f6));
A('I-enc-skipped', jf_st($r) === array($f6 => 's') && jf_row('PENUMBRA_FILES', $f6)['TEXT_BODY'] === null && jf_text($f6) === 'skip', jf_brief($r));
$DB->x("UPDATE PENUMBRA_FILES SET ENC = NULL, TEXT_STATE = NULL WHERE ID = ?", array($f6));
jf_read('kim', array($f6));

// ---- files_search: any of the words, in the files the searcher can see; each told apart; a line round the first
$c0 = count($DB->log);
$r = jf_find('kim', 'quick fox');
$wr = preg_grep('/^\s*(UPDATE|INSERT|DELETE|MERGE)\b/i', array_slice($DB->log, $c0));
$h = ($r['j'] && isset($r['j']['hits'])) ? $r['j']['hits'] : array();
A('I-find-answer', $r['j'] && $r['j']['status'] === 'success' && $r['j']['terms'] === array('quick', 'fox') && $r['j']['more'] === false && !$r['thrown'], jf_brief($r));
A('I-find-hit', isset($h[$f1]) && $h[$f1]['t'] === array(0, 1) && strpos(jf_snip($h[$f1]['s']), 'The [quick] brown [fox] jumps') !== false, json_encode(isset($h[$f1]) ? $h[$f1] : $h));
A('I-find-any-word', isset($h[$f6]) && $h[$f6]['t'] === array(0) && jf_snip($h[$f6]['s']) === 'Never asked for: [quick]', json_encode($h));
A('I-find-not-private', !isset($h[$f5]), 'a private thread\'s file, not the searcher\'s: never found for them');
A('I-find-not-other-report', !isset($h[$fx]));
A('I-find-newest-first', array_keys($h) === array($f6, $f1), json_encode(array_keys($h)));
A('I-find-writes-nothing', !$wr && !$r['left_open'] && $r['code'] === 200 && $r['audit'] === array(), json_encode(array_values($wr)));
$r = jf_find('lee', 'quick');
A('I-find-own-private', $r['j'] && isset($r['j']['hits'][$f5]) && jf_snip($r['j']['hits'][$f5]['s']) === '[Quick] notes for lee only', jf_brief($r));
$r = jf_find('kim', 'CAF' . "\u{00C9}");
A('I-find-accents', $r['j'] && $r['j']['terms'] === array('cafe') && isset($r['j']['hits'][$f1]) && strpos(jf_snip($r['j']['hits'][$f1]['s']), "[Caf\u{00E9}] au lait") !== false, jf_brief($r));
$r = jf_find('kim', "\u{201C}served\u{201D}");
A('I-find-curly-quotes', $r['j'] && $r['j']['terms'] === array('served') && isset($r['j']['hits'][$f1]), jf_brief($r));
$r = jf_find('kim', "\u{201C}brown fox\u{201D}");
A('I-find-curly-phrase', $r['j'] && $r['j']['terms'] === array('brown fox') && array_keys($r['j']['hits']) === array($f1), jf_brief($r));
list($nap, $fap) = jf_txt("The board\u{2019}s decision, and the dean's reply");
jf_read('kim', array($fap));
$r = jf_find('kim', "board's"); $r2 = jf_find('kim', "dean\u{2019}s");
A('I-find-apostrophe', $r['j'] && $r['j']['terms'] === array("board's") && isset($r['j']['hits'][$fap]) && strpos(jf_snip($r['j']['hits'][$fap]['s']), "The [board\u{2019}s] decision") === 0
    && $r2['j'] && $r2['j']['terms'] === array("dean's") && isset($r2['j']['hits'][$fap]), jf_brief($r) . ' / ' . jf_brief($r2));
$DB->x("DELETE FROM PENUMBRA_FILES WHERE ID = ?", array($fap)); $DB->x("DELETE FROM PENUMBRA_JOURNAL WHERE ID = ?", array($nap));
$r = jf_find('kim', '"brown fox"'); $r2 = jf_find('kim', '"fox brown"');
A('I-find-phrase', $r['j']['terms'] === array('brown fox') && array_keys($r['j']['hits']) === array($f1) && $r2['j']['hits'] === array(), jf_brief($r2));
$r = jf_find('kim', 'dean tuesday');
A('I-find-pdf', isset($r['j']['hits'][$f2]) && $r['j']['hits'][$f2]['t'] === array(0, 1), jf_brief($r));
$r = jf_find('kim', 'zebrafish');
A('I-find-docx', isset($r['j']['hits'][$f3]) && count($r['j']['hits']) === 1, jf_brief($r));
$r = jf_find('kim', 'a');
A('I-find-short', $r['j'] && $r['j']['terms'] === array('a') && !isset($r['j']['hits'][$f3]) && !$r['thrown'], jf_brief($r));   // (fsweep) a word of one letter, as a whole word
$r = jf_find('kim', 'one two three four five six seven eight');
A('I-find-six-words', $r['j'] && $r['j']['terms'] === array('one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'), jf_brief($r));   // (fsweep) the ones past the sixth too
$r = jf_find('kim', 'quick,');
A('I-find-punctuation', $r['j'] && $r['j']['terms'] === array('quick') && isset($r['j']['hits'][$f1]), jf_brief($r));
$r = jf_find('kim', 'fox jumps fox');
A('I-find-once-each', $r['j'] && $r['j']['terms'] === array('fox', 'jumps') && $r['j']['hits'][$f1]['t'] === array(0, 1), jf_brief($r));
$long = str_repeat('lorem ipsum dolor sit amet ', 120) . "the NEEDLE is here, caf\u{00E9} " . str_repeat('consectetur adipiscing elit ', 120);
list($n8, $f8) = jf_txt($long, array(), 'long.txt');
jf_read('kim', array($f8));
$r = jf_find('kim', 'needle');
$sn = isset($r['j']['hits'][$f8]) ? jf_snip($r['j']['hits'][$f8]['s']) : '';
A('I-find-window', $sn !== '' && strpos($sn, "\u{2026}") === 0 && substr($sn, -3) === "\u{2026}" && strpos($sn, "the [NEEDLE] is here, caf\u{00E9}") !== false && mb_strlen($sn, 'UTF-8') < 260, $sn);
$wb = str_repeat('lorem ipsum dolor ', 20) . 'beta ' . str_repeat('sit amet ', 9) . 'alpha and more after it ' . str_repeat('consectetur ', 30);
list($nwb, $fwb) = jf_txt($wb, array(), 'window.txt');
jf_read('kim', array($fwb));
$r = jf_find('kim', 'alpha beta');
$sn = isset($r['j']['hits'][$fwb]) ? jf_snip($r['j']['hits'][$fwb]['s']) : '';
A('I-find-window-before', preg_match('/^\x{2026}(lorem|ipsum|dolor) .*\[beta\] .*\[alpha\] and more/u', $sn) && preg_match('/ consectetur\x{2026}$/u', $sn), $sn);
$wb2 = str_repeat('lorem ', 50) . 'beta ' . str_repeat('amet ', 23) . 'alpha tail ' . str_repeat('consectetur ', 30);   // beta 120 characters before alpha: the window starts on it
list($nwb2, $fwb2) = jf_txt($wb2, array(), 'window2.txt');
jf_read('kim', array($fwb2));
$r = jf_find('kim', 'alpha beta');
$sn2 = isset($r['j']['hits'][$fwb2]) ? jf_snip($r['j']['hits'][$fwb2]['s']) : '';
A('I-find-window-starts-on-a-word', strpos($sn2, "\u{2026}[beta] amet") === 0 && strpos($sn2, '[alpha] tail') !== false, $sn2);
$DB->x("DELETE FROM PENUMBRA_FILES WHERE ID IN (?, ?)", array($fwb, $fwb2)); $DB->x("DELETE FROM PENUMBRA_JOURNAL WHERE ID IN (?, ?)", array($nwb, $nwb2));
$r = jf_find('kim', "\u{2026}needle");
A('I-find-ellipsis-typed', $r['j'] && $r['j']['terms'] === array('needle'), jf_brief($r));
$r = jf_find('kim', 'abcdefghi');
$sn = isset($r['j']['hits'][$fcut]) ? jf_snip($r['j']['hits'][$fcut]['s']) : '';
A('I-find-cut-file', strpos($sn, '[abcdefghi] [abcdefghi]') === 0 && substr($sn, -3) === "\u{2026}", $sn);
$r = jf_find('kim', 'quick', array('method' => 'GET'));
A('I-find-post-only', $r['code'] === 405, jf_brief($r));
$GLOBALS['JF_NOVIEW'] = true; $r = jf_find('kim', 'quick'); $GLOBALS['JF_NOVIEW'] = false;
A('I-find-no-access', $r['code'] === 403 && !isset($r['j']['hits']), jf_brief($r));
$GLOBALS['JF_JOFF'] = true; $r = jf_find('kim', 'quick'); $GLOBALS['JF_JOFF'] = false;
A('I-find-journal-off', $r['code'] === 403 && !isset($r['j']['hits']), jf_brief($r));
list($n9, $f9) = jf_txt('quick but unread');
$r = jf_find('kim', 'quick');
$st = jf_st($r);
A('I-find-says-what-was-not-searched', $r['j'] && !isset($r['j']['hits'][$f9]) && $st !== null && isset($st[$f9], $st[$f4], $st[$fcut], $st[$fslow]) && $st[$f9] === 'u' && $st[$f4] === 'n'
    && $st[$fcut] === 'c' && $st[$fslow] === 'u' && !isset($st[$f1]) && !isset($st[$f5]) && !isset($st[$fx]) && count($st) === 4, jf_brief($r));
$was5 = jf_text($f5);
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'none' WHERE ID = ?", array($f5));
$r = jf_find('kim', 'quick'); $st = jf_st($r);
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = ? WHERE ID = ?", array($was5, $f5));
A('I-find-states-not-private', $st !== null && !isset($st[$f5]) && count($st) === 4, 'a private thread\'s file with no words: not told to one who cannot see it; ' . jf_brief($r));
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'reading 1', TEXT_AT = ? WHERE ID = ?", array($DB->peek(), $f8));
$r = jf_find('kim', 'needle');
$st = jf_st($r);
A('I-find-not-while-read', $r['j'] && !isset($r['j']['hits'][$f8]) && isset($st[$f8]) && $st[$f8] === 'u', jf_brief($r));
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'ok' WHERE ID = ?", array($f8));
$wal = array(); for ($i = 0; $i < 6; $i++) { list($nw, $wal[]) = jf_txt('A walrus, number ' . $i); }
jf_read('kim', $wal);
$r = jf_find('kim', 'walrus');
A('I-find-more', $r['j'] && $r['j']['more'] === true && array_keys($r['j']['hits']) === array_reverse($wal) && !isset($r['j']['hits'][$wal[0]]['s']) && isset($r['j']['hits'][$wal[1]]['s']), jf_brief($r));   // (fsweep) all six told, a line for the newest five
jf_run('delete', 'kim', array('body' => array('note_id' => $nw)));
$r = jf_find('kim', 'walrus');
A('I-find-five-of-five-more', $r['j'] && count($r['j']['hits']) === 5 && $r['j']['more'] === false, 'as many as a line is shown for: none is left without one');
jf_run('delete', 'kim', array('body' => array('note_id' => $n6)));
$r = jf_find('kim', 'quick');
A('I-find-not-deleted', jf_row('PENUMBRA_FILES', $f6)['DELETED_AT'] !== null && $r['j'] && !isset($r['j']['hits'][$f6]) && isset($r['j']['hits'][$f1]), jf_brief($r));
A('I-text-travels', jf_text($f6) === 'ok' && jf_row('PENUMBRA_FILES', $f6)['TEXT_BODY'] !== null, 'a deleted file keeps its words: put back, it is found again');
$r = jf_find('kim', 'qu' . "\xC3" . 'ick');
A('I-find-bad-bytes', $r['j'] && $r['j']['status'] === 'success' && !$r['thrown'], jf_brief($r));
$r = jf_find('kim', array('quick'));
A('I-find-q-not-text', $r['j'] && $r['j']['status'] === 'success' && $r['j']['terms'] === array() && $r['j']['hits'] === array(), jf_brief($r));
$r = jf_find('kim', str_repeat('x', 5000) . ' quick');
A('I-find-long-query', $r['j'] && $r['j']['status'] === 'success' && count($r['j']['terms']) <= 6 && !$r['thrown'], jf_brief($r));
$r = jf_run('files_search', 'kim', array('body' => array('q' => 'quick')));
A('I-find-needs-report', $r['code'] === 400, jf_brief($r));

// ---- the list's word on its files: which listed ones' words are not all there
$rows = journalFileNotesVisible(100, 'kim');
$pi = journalFilesPanelInfo(jf_rep(), 'kim', false, $rows); $DB->endRequest();
$pst = isset($pi['text']['st']) ? (array)$pi['text']['st'] : null;
A('I-panel', is_array($pi) && isset($pi['text']) && $pi['text']['on'] === true && $pst !== null && isset($pst[$f9], $pst[$f4], $pst[$fcut], $pst[$fslow]) && $pst[$f9] === 'u' && $pst[$f4] === 'n'
    && $pst[$fcut] === 'c' && $pst[$fslow] === 'u' && !isset($pst[$f1]) && !isset($pst[$f5]) && !isset($pst[$f6]) && !isset($pst[$fx]) && count($pst) === 4,
    json_encode(is_array($pi) ? (isset($pi['text']) ? $pi['text'] : array_keys($pi)) : $pi));
A('I-panel-json', strpos(json_encode($pi), '"text":{"on":true,"st":{') !== false);
$pi = journalFilesPanelInfo(jf_rep(), 'kim', false, array()); $DB->endRequest();
A('I-panel-nothing-listed', is_array($pi) && isset($pi['text']) && json_encode($pi['text']) === '{"on":true,"st":{}}', json_encode(isset($pi['text']) ? $pi['text'] : null));
$pi = journalFilesPanelInfo(jf_rep(), 'kim', false); $DB->endRequest();
A('I-panel-rows-only', is_array($pi) && !isset($pi['text']), 'without the list\'s rows: no word on the files\' words');
$DB->fail = function ($sql) { return strpos($sql, "TEXT_STATE <> 'ok'") !== false; };
$pi = journalFilesPanelInfo(jf_rep(), 'kim', false, $rows); $DB->endRequest(); $DB->fail = null;
A('I-panel-fails-quietly', is_array($pi) && !isset($pi['text']) && isset($pi['kept_days']), json_encode($pi));
$DB->x("DELETE FROM ALL_TAB_COLUMNS WHERE COLUMN_NAME = 'TEXT_FOLD'");
$pi = journalFilesPanelInfo(jf_rep(), 'kim', false, $rows); $DB->endRequest();
$r = jf_find('kim', 'quick');
A('I-off', is_array($pi) && !isset($pi['text']) && $r['j'] && $r['j']['status'] === 'error' && $r['j']['code'] === 'off' && !isset($r['j']['hits']), jf_brief($r));
$r = jf_read('kim', array($f9));
A('I-off-read', $r['j'] && $r['j']['code'] === 'off' && jf_text($f9) === null, jf_brief($r));
$r = jf_reset_text('adm', array('states' => array('ok')));
A('I-off-reset', $r['j'] && $r['j']['code'] === 'off' && jf_text($f1) === 'ok', jf_brief($r));
jf_dict(true);

// ---- the status: how many files' words are how, of every report, and how many characters are kept
$exp = array(); $chars = 0;
foreach ($DB->q("SELECT TEXT_STATE, TEXT_BODY FROM PENUMBRA_FILES WHERE OWNER_KIND = 'note' AND DELETED_AT IS NULL") as $x) {
    $s = $x['TEXT_STATE'] === null ? 'not read' : (strpos($x['TEXT_STATE'], 'reading ') === 0 ? 'reading' : $x['TEXT_STATE']);
    $exp[$s] = (isset($exp[$s]) ? $exp[$s] : 0) + 1; $chars += jf_u16len((string)$x['TEXT_BODY']);
}
$r = jf_run('files_status', 'adm', array('admin' => true, 'method' => 'GET'));
$tx = ($r['j'] && isset($r['j']['text'])) ? $r['j']['text'] : null;
if (is_array($tx)) { ksort($tx['states']); } ksort($exp);
A('I-status', is_array($tx) && $tx['states'] === $exp && $tx['chars'] === $chars && $exp['none'] === 1 && $exp['not read'] === 2 && $exp['later'] === 1 && $exp['cut'] === 1,
    json_encode(array($tx, $exp, $chars)));
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'reading 2', TEXT_AT = ? WHERE ID = ?", array($DB->peek(), $f9));
$r = jf_run('files_status', 'adm', array('admin' => true, 'method' => 'GET'));
A('I-status-reading', $r['j'] && $r['j']['text']['states']['reading'] === 1 && $r['j']['text']['states']['not read'] === 1, jf_brief($r));
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = NULL, TEXT_AT = NULL WHERE ID = ?", array($f9));
$DB->x("DELETE FROM ALL_TAB_COLUMNS WHERE COLUMN_NAME = 'TEXT_FOLD'");
$r = jf_run('files_status', 'adm', array('admin' => true, 'method' => 'GET'));
A('I-status-off', $r['j'] && array_key_exists('text', $r['j']) && $r['j']['text'] === null && isset($r['j']['files']), jf_brief($r));
jf_dict(true);

// ---- files_text_reset: an administrator's; never a file being read, nor a deleted one
jf_flag_clear();
$r = jf_reset_text('kim', array('states' => array('none')), false);
A('I-reset-admins-only', $r['code'] === 403 && jf_text($f4) === 'none' && jf_flag('request') === null, jf_brief($r));
$r2 = jf_run('files_text_reset', 'adm', array('body' => array('states' => array('none')), 'admin' => true, 'method' => 'GET'));
A('I-reset-post-only', $r2['code'] === 405 && jf_text($f4) === 'none', jf_brief($r2));
$r = jf_reset_text('adm', array('states' => array('none')));
A('I-reset-none', $r['j'] && $r['j']['reset'] === 1 && jf_text($f4) === null, jf_brief($r));
$r = jf_reset_text('adm', array());
A('I-reset-needs-which', $r['code'] === 400, jf_brief($r));
$r = jf_reset_text('adm', array('states' => array('bogus', array('ok'), 'reading 1')));
A('I-reset-only-states', $r['code'] === 400 && jf_text($f1) === 'ok', jf_brief($r));
$want = jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'note' AND DELETED_AT IS NULL AND TEXT_STATE IN ('ok', 'later')");
$r = jf_reset_text('adm', array('states' => array('ok', 'later', 'bogus'), 'dry' => 1));
A('I-reset-dry', $r['j'] && $r['j']['would_reset'] === $want && jf_text($f1) === 'ok' && jf_text($fslow) === 'later' && $r['audit'] === array(), jf_brief($r));
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'reading 2', TEXT_AT = ? WHERE ID = ?", array($DB->peek(), $f8));
$want = jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'note' AND DELETED_AT IS NULL AND TEXT_STATE IN ('ok', 'later')");
$r = jf_reset_text('adm', array('states' => array('ok', 'later')));
$a = jf_aud($r, 'FILES_TEXT_RESET');
A('I-reset', $r['j'] && $r['j']['reset'] === $want && $want >= 10 && jf_text($f1) === null && jf_row('PENUMBRA_FILES', $f1)['TEXT_BODY'] === null && jf_row('PENUMBRA_FILES', $f1)['TEXT_FOLD'] === null
    && jf_text($fslow) === null && jf_text($fcut) === 'cut' && jf_text($f8) === 'reading 2' && $a && $a['after']['files'] === $want && $a['after']['states'] === array('ok', 'later') && jf_flag('request') === 'on', jf_brief($r));
A('I-reset-not-deleted', jf_text($f6) === 'ok', 'Deleted files keep their words');
jf_flag_clear();
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'failed' WHERE ID = ?", array($f7));
$r = jf_reset_text('adm', array('file_id' => $f7));
A('I-reset-one', $r['j'] && $r['j']['reset'] === 1 && jf_text($f7) === null && jf_flag('request') === 'on', jf_brief($r));
jf_flag_clear();
$r = jf_reset_text('adm', array('file_id' => $f7));
A('I-reset-nothing', $r['j'] && $r['j']['reset'] === 0 && $r['audit'] === array() && jf_flag('request') === null, jf_brief($r));
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'reading 1', TEXT_AT = ? WHERE ID = ?", array($DB->peek(), $f7));
$r = jf_reset_text('adm', array('file_id' => $f7));
A('I-reset-not-reading', $r['j'] && $r['j']['reset'] === 0 && jf_text($f7) === 'reading 1' && jf_flag('request') === null, jf_brief($r));
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = NULL, TEXT_AT = NULL WHERE ID = ?", array($f7));

// ---- the job: every file not read yet, the ones the page ran out of time for, readings that died - of every report
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'reading 1', TEXT_AT = '2026-12-19 09:00:00.000000' WHERE ID = ?", array($f8));
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'later' WHERE ID = ?", array($f9));
list($nb, $fb) = jf_txt('Words of another report', array('REPORT_ID' => 200), 'secret-minutes.txt');
jf_flag_clear();
$dueSql = "SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'note' AND DELETED_AT IS NULL AND (TEXT_STATE IS NULL OR TEXT_STATE = 'later' OR TEXT_STATE LIKE 'reading %')";
$due = jf_n($dueSql);
$j = $stateHere ? jf_tjob(array('dry-run' => true)) : null;
A('I-job-dry', $j && $j['code'] === 0 && $j['stats']['due'] === $due && $due >= 12 && $j['stats']['read'] === 0 && $j['stats']['mode'] === 'dry-run' && $j['audit']['action'] === 'FILES_TEXT'
    && jf_n($dueSql) === $due, json_encode($j));
$j = $stateHere ? jf_tjob() : null;
A('I-job', $j && $j['code'] === 0 && $j['stats']['read'] === $due && $j['stats']['reports'] === 2 && $j['stats']['left_for_next_run'] === 0 && $j['audit']['action'] === 'FILES_TEXT' && $j['audit']['rid'] === null
    && jf_n($dueSql) === 0, json_encode($j));
A('I-job-reads-what-the-page-left', jf_text($fslow) === 'ok' && strpos((string)jf_row('PENUMBRA_FILES', $fslow)['TEXT_BODY'], 'line 49999') !== false && jf_text($f9) === 'ok' && jf_text($f8) === 'ok',
    jf_text($fslow) . ' ' . jf_text($f9) . ' ' . jf_text($f8));
A('I-job-every-report', jf_text($fb) === 'ok' && jf_text($fx) === 'ok' && jf_text($f5) === 'ok');
A('I-job-states', $j && $j['stats']['states'] == array('ok' => $due - 1, 'none' => 1), json_encode($j ? $j['stats']['states'] : null));   // the rule's file, reset to be read again: still no words
A('I-job-no-names', $j && !preg_grep('/secret|minutes|needle|lorem|walrus|scan/i', $j['log']) && !preg_match('/secret|minutes|walrus/i', (string)$j['audit']['msg'] . (string)$j['audit']['after']), json_encode($j ? $j['log'] : null));
A('I-job-log-per-report', $j && preg_grep('/^  report #100: /', $j['log']) && preg_grep('/^  report #200: 2 ok$/', $j['log']), json_encode($j ? $j['log'] : null));
A('I-job-identity-restored', $j && $j['user_after'] === $j['user_before'] && $j['user_after'] !== 'SCHEDULER');
A('I-job-no-request-when-done', jf_flag('request') === null);
$j = $stateHere ? jf_tjob() : null;
A('I-job-nothing-left', $j && $j['code'] === 0 && $j['stats'] === null && $j['audit'] === null && preg_grep('/^0 journal file\(s\) of 0 report\(s\) to read\.$/', $j['log']), 'nothing read: no audit row');
// out of time: the rest left for the next run, which it asks for - not while the job is paused, nor when the rest are being read
$more = array(); for ($i = 0; $i < 4; $i++) { list($nm, $more[]) = jf_txt('Slow file ' . $i); }
$once = false;
$DB->after = function ($sql) use (&$once) { if (!$once && strpos($sql, 'SET TEXT_STATE = :st, TEXT_BODY = :tb') !== false) { $once = true; usleep(5200000); } };
$j = $stateHere ? jf_tjob(array('budget' => 10)) : null;
A('I-job-budget', $j && $j['code'] === 0 && $j['stats']['read'] === 1 && $j['stats']['left_for_next_run'] === 3 && jf_flag('request') === 'on' && jf_text($more[0]) === 'ok' && jf_text($more[1]) === null
    && preg_grep('/Out of time: 3 file\(s\) left - the next run carries on\./', $j['log']), json_encode($j));
jf_flag_clear(); jf_pause();
$once = false;
$DB->after = function ($sql) use (&$once) { if (!$once && strpos($sql, 'SET TEXT_STATE = :st, TEXT_BODY = :tb') !== false) { $once = true; usleep(5200000); } };
$j = $stateHere ? jf_tjob(array('budget' => 10)) : null;
A('I-job-paused-asks-nothing', $j && $j['stats']['read'] === 1 && $j['stats']['left_for_next_run'] === 2 && jf_flag('request') === null && preg_grep('/the job is PAUSED/', $j['log']), json_encode($j));
jf_flag_clear();
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'reading 1', TEXT_AT = ? WHERE ID IN (?, ?)", array($DB->peek(), $more[2], $more[3]));
$j = $stateHere ? jf_tjob() : null;
A('I-job-others-reading', $j && $j['audit'] === null && preg_grep('/^0 journal file\(s\) of 0 report\(s\) to read\.$/', $j['log']) && jf_flag('request') === null && jf_text($more[3]) === 'reading 1', json_encode($j));
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = NULL, TEXT_AT = NULL WHERE ID IN (?, ?)", array($more[2], $more[3]));
$j = $stateHere ? jf_tjob(array('file_secs' => 1)) : null;
A('I-job-rest', $j && $j['stats']['read'] === 2 && jf_text($more[3]) === 'ok', json_encode($j));
$ops = "BT /F1 9 Tf 20 700 Td (Alpha start) Tj ET\n" . str_repeat("1 0 0 1 0 0 cm\n", 1000000) . "BT /F1 9 Tf 20 600 Td (Omega end) Tj ET";
list($nsl, $fsl) = jf_txt(jf_pdf($ops, true), array(), 'slow drawing.pdf', 'application/pdf');   // two seconds and more to read, a few words in it
$ops = null;
$j = $stateHere ? jf_tjob(array('budget' => 10, 'file_secs' => 1)) : null;
$bsl = (string)jf_row('PENUMBRA_FILES', $fsl)['TEXT_BODY'];
A('I-job-cuts-a-slow-file', $j && $j['stats']['read'] === 1 && $j['stats']['states'] === array('cut' => 1) && jf_text($fsl) === 'cut' && $bsl === 'Alpha start', jf_text($fsl) . ' ' . json_encode($bsl) . ' ' . json_encode($j ? $j['stats'] : null));
$DB->x("DELETE FROM PENUMBRA_FILES WHERE ID = ?", array($fsl)); $DB->x("DELETE FROM PENUMBRA_JOURNAL WHERE ID = ?", array($nsl)); $bsl = null;
$DB->x("DELETE FROM ALL_TAB_COLUMNS WHERE COLUMN_NAME = 'TEXT_STATE'");
$j = $stateHere ? jf_tjob() : null;
jf_dict(true);
A('I-job-no-columns', $j && $j['code'] === 0 && $j['audit'] === null && preg_grep('/No text columns/', $j['log']), json_encode($j));
$DB->dictFail = true; $j = $stateHere ? jf_tjob() : null; $DB->dictFail = false;
A('I-job-check-fails', $j && $j['code'] === 1 && $j['audit']['action'] === 'FILES_TEXT_FAIL' && preg_grep('/^ERROR: /', $j['log']), json_encode($j));
list($nq, $fq) = jf_txt('Words that will not be kept');
list($nq2, $fq2) = jf_txt('Words left for the next run');
jf_flag_clear();
$DB->fail = function ($sql) { if (strpos($sql, 'SET TEXT_STATE = :st, TEXT_BODY = :tb') === false) return false; usleep(5200000); return true; };   // slow, then fails: no time left for the second
$j = $stateHere ? jf_tjob(array('budget' => 10)) : null;
A('I-job-keep-fails', $j && $j['code'] === 1 && $j['audit']['action'] === 'FILES_TEXT_FAIL' && jf_text($fq) === 'reading 1' && preg_grep('/file #' . $fq . ' \(report #100\): Exception/', $j['log']), json_encode($j));
A('I-job-read-nothing-asks-nothing', $j && $j['stats']['read'] === 0 && $j['stats']['left_for_next_run'] === 1 && jf_text($fq2) === null && jf_flag('request') === null
    && preg_grep('/Out of time: 1 file\(s\) left - for the next run\./', $j['log']), json_encode($j));
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = NULL, TEXT_AT = NULL WHERE ID = ?", array($fq));
$DB->x("DELETE FROM PENUMBRA_FILES WHERE ID = ?", array($fq2)); $DB->x("DELETE FROM PENUMBRA_JOURNAL WHERE ID = ?", array($nq2));
$JT = str_replace("\r\n", "\n", (string)@file_get_contents($app . '/files_text_job.php'));
A('I-job-declares-only', $JT !== '' && !preg_match('/^(exit|die|define|ini_set|set_time_limit|files_text_run)\b/m', $JT) && strpos($JT, 'function files_text_run(array $opts = array())') !== false);
$jobs = function_exists('penumbra_maintenance_jobs') ? penumbra_maintenance_jobs() : array();
A('I-job-registered', isset($jobs['files_text']) && $jobs['files_text']['file'] === 'files_text_job.php' && $jobs['files_text']['function'] === 'files_text_run'
    && $jobs['files_text']['log_prefix'] === 'files_text_' && $jobs['files_text']['audit_action'] === 'FILES_TEXT', json_encode(isset($jobs['files_text']) ? $jobs['files_text'] : array_keys($jobs)));

// ---- a new file asks for the job (its words within minutes, whether or not a Files tab reads them first); not while it is paused
jf_flag_clear();
$r = jf_run('add', 'kim', jf_upload($SMALL));
A('I-upload-asks', $r['j'] && $r['j']['status'] === 'success' && jf_flag('request') === 'on', jf_brief($r));
jf_flag_clear(); jf_pause();
$r = jf_run('add', 'kim', jf_upload($SMALL));
A('I-upload-paused', $r['j'] && $r['j']['status'] === 'success' && jf_flag('request') === null, jf_brief($r));
jf_flag_clear();
$r = jf_run('add', 'kim', array('body' => array('report_id' => 'jj', 'note_text' => 'no file')));
A('I-note-asks-nothing', $r['j'] && $r['j']['status'] === 'success' && jf_flag('request') === null, jf_brief($r));
$DB->x("DELETE FROM ALL_TAB_COLUMNS WHERE COLUMN_NAME = 'TEXT_AT'");
$r = jf_run('add', 'kim', jf_upload($SMALL));
A('I-upload-off-asks-nothing', $r['j'] && $r['j']['status'] === 'success' && jf_flag('request') === null, jf_brief($r));
jf_dict(true);
jf_reset(false); jf_flag_clear();
$r = jf_run('add', 'kim', jf_upload($SMALL));
A('I-upload-no-store-asks-nothing', $r['j'] && $r['j']['status'] === 'success' && jf_flag('request') === null, jf_brief($r));
jf_reset(true); jf_flag_clear();
list($vn9, $vf9) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL);
$r = jf_run('file_version', 'kim', jf_upload($OTHER, 'v2.pdf', array('note_id' => (string)$vn9)));
A('I-version-asks', $r['j'] && $r['j']['status'] === 'success' && jf_flag('request') === 'on'
    && strpos($MJ, "            if (\$moved) journalFilesTextRequest();") !== false, jf_brief($r));
jf_flag_clear();
$el = jf_errlog();
A('I-no-names-in-the-php-log', !preg_match('/minutes\.txt|signed form|budget\.docx|big scan|zebrafish|walrus|secret-minutes/i', $el), substr($el, 0, 300));

// ---- FS: found in the sweep of 2026-12-23 - the words a search looks for, every file that has them, a passing refusal, the job's time
jf_reset(true); jf_flag_clear();
list($na, $fa) = jf_txt('Abbey budget: see Exhibit B (signed)');
list($nb, $fb) = jf_txt('Exhibits: budget, Phase 2 of the C++ code, 5% of $1,000.25');
list($nc, $fc) = jf_txt("Phase 12 and 15% only; the \u{E9}t\u{E9} plan, Part \u{C9}");
jf_read('kim', array($fa, $fb, $fc));
$hits = function ($q) { $r = jf_find('kim', $q); $GLOBALS['FS_R'] = $r; if (!$r['j'] || $r['j']['status'] !== 'success' || $r['thrown']) return jf_brief($r); $n = count($r['j']['terms']); $o = array();
    foreach ((array)$r['j']['hits'] as $id => $h) if (count($h['t']) === $n) $o[] = (int)$id; return $o; };   // the files that hold every word
$bad = array();
foreach (array('Exhibit B' => array($fa), 'phase 2' => array($fb), 'C++' => array($fb), '5%' => array($fb), '15%' => array($fc), '$1,000.25' => array($fb), '"phase 2"' => array($fb), "part \u{E9}" => array($fc), '"exhibit b"' => array($fa), 'exhibit' => array($fb, $fa),
    'budget - signed' => array($fa), 'z' => array(), 'b.' => array($fa), '(2)' => array($fb), '"2 of the c"' => array($fb), '"e e"' => array()) as $q => $w) if (($g = $hits($q)) !== $w) $bad[] = $q . ': ' . json_encode($g);
A('FS-find-one-letter-words', !$bad, implode(' | ', $bad));
$r = jf_find('kim', 'budget b');
A('FS-find-one-letter-never-inside-a-word', $r['j'] && (array)$r['j']['hits'][$fa]['t'] === array(0, 1) && (array)$r['j']['hits'][$fb]['t'] === array(0) && jf_snip($r['j']['hits'][$fa]['s']) === 'Abbey [budget]: see Exhibit [B] (signed)', jf_brief($r));
list($nd, $fd) = jf_txt(str_repeat('abcb about baobab ', 40) . 'Appendix B follows ' . str_repeat('more words ', 60)); jf_read('kim', array($fd));
$r = jf_find('kim', 'b');
A('FS-find-line-round-the-whole-word', $r['j'] && strpos(jf_snip($r['j']['hits'][$fd]['s']), 'Appendix [B] follows') !== false && strpos(jf_snip($r['j']['hits'][$fd]['s']), '[b]') === false, jf_brief($r));
$long = str_repeat("\u{4E2D}(", 99) . ' b'; list($ne, $fe) = jf_txt('Before ' . $long . ' after'); jf_read('kim', array($fe));   // 200 characters, over 512 bytes as a pattern: Oracle refuses it
$r = jf_find('kim', '"' . $long . '"');
A('FS-find-long-phrase', $r['j'] && $r['j']['status'] === 'success' && !$r['thrown'] && array_keys((array)$r['j']['hits']) === array($fe), jf_brief($r));
// more files than a search lists lines for: every one is told, so the page can find the ones that hold all the words
jf_reset(true); $ids = array();
list($n1, $ids[]) = jf_txt('The oldest: okapi and grant'); list($n1, $ids[]) = jf_txt('A grant too');
for ($i = 0; $i < 7; $i++) list($n1, $ids[]) = jf_txt('Grant report ' . $i);
jf_read('kim', $ids); $r = jf_find('kim', 'grant okapi'); $h = $r['j'] ? $r['j']['hits'] : array();
$lines = array(); foreach ($h as $id => $x) if (isset($x['s'])) $lines[] = $id;
A('FS-find-every-file-told', array_keys($h) === array_reverse($ids) && $h[$ids[0]]['t'] === array(0, 1) && $h[$ids[1]]['t'] === array(0) && $r['j']['more'] === true, jf_brief($r));
A('FS-find-lines-for-the-best', count($lines) === 5 && in_array($ids[0], $lines, true) && jf_snip($h[$ids[0]]['s']) === 'The oldest: [okapi] and [grant]', json_encode($lines) . ' ' . jf_brief($r));
// the database refuses the file's bytes, once: nothing is known of the file, so it is read later - three times, then no more
jf_reset(true); list($n1, $f1) = jf_txt('Perfectly good words ibex'); list($n2, $f2) = jf_txt('Another ibex');
$stale = function () { $GLOBALS['DB']->x("UPDATE PENUMBRA_FILES SET TEXT_AT = '2026-12-19 09:00:00.000000' WHERE TEXT_STATE LIKE 'reading %'"); };
foreach (array('bytes' => 'SELECT FILE_NAME, MIME_TYPE, FILE_DATA, ENC', 'length' => 'SELECT DBMS_LOB.GETLENGTH(FILE_DATA)') as $k => $part) {
    $DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = NULL, TEXT_AT = NULL");
    $once = false; $DB->fail = function ($sql) use (&$once, $part) { if ($once || strpos($sql, $part) !== 0) return false; return $once = true; };
    $r = jf_read('kim', array($f1, $f2)); $DB->fail = null; $was = array($once, jf_text($f1), jf_text($f2));
    $stale(); jf_read('kim', array($f1));
    A('FS-read-refused-' . $k . '-is-read-later', $was === array(true, 'reading 1', 'ok') && $r['j'] && $r['j']['status'] === 'success' && jf_text($f1) === 'ok', json_encode($was) . ' ' . jf_text($f1) . ' ' . jf_brief($r));
}
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = NULL, TEXT_AT = NULL WHERE ID = ?", array($f1)); $seen = array();
for ($i = 0; $i < 4; $i++) { $DB->fail = function ($sql) { return strpos($sql, 'SELECT FILE_NAME, MIME_TYPE, FILE_DATA, ENC') === 0; }; $j = $stateHere ? jf_tjob() : null; $seen[] = jf_text($f1) . ' ' . ($j ? $j['code'] : '-'); $stale(); }
A('FS-read-refused-every-time-ends', $seen === array('reading 1 1', 'reading 2 1', 'reading 3 1', 'failed 0'), json_encode($seen));
list($n3, $f3) = jf_txt('%PDF-1.4 broken for good', array(), 'x.pdf', 'application/pdf'); jf_read('kim', array($f3));
A('FS-read-broken-file-not-tried-again', jf_text($f3) === 'failed', jf_text($f3));
// the job begins a file only with its whole time ahead, but for the run's first
jf_reset(true); jf_flag_clear(); $ids = array(); for ($i = 0; $i < 3; $i++) list($n1, $ids[]) = jf_txt('Small file ' . $i);
$j = $stateHere ? jf_tjob(array('budget' => 10, 'file_secs' => 9)) : null;
A('FS-job-no-file-on-the-last-seconds', $j && $j['code'] === 0 && $j['stats']['read'] === 1 && $j['stats']['left_for_next_run'] === 2 && jf_text($ids[0]) === 'ok' && jf_text($ids[1]) === null && jf_flag('request') === 'on', json_encode($j));
jf_flag_clear(); $j = $stateHere ? jf_tjob(array('budget' => 10, 'file_secs' => 3)) : null;
A('FS-job-reads-on-with-time-left', $j && $j['stats']['read'] === 2 && $j['stats']['left_for_next_run'] === 0 && jf_flag('request') === null, json_encode($j));
jf_flag_clear();
// Oracle counts an emoji as two characters, and refuses a piece of the text that starts inside one: a search of words kept before is not lost by it
jf_reset(true); $ids = array(); $old = array(); $vis = array();
for ($i = 0; $i < 32; $i++) { list($n1, $ids[$i]) = jf_txt('Grant report ' . $i . ' ' . str_repeat('and more words ', 40)); $vis[$ids[$i]] = 1; }
foreach (array(3 => '', 4 => ' ', 30 => '') as $i => $x) $old[$i] = $x . str_repeat("\u{1F600}", 100) . ' the grant for okapi ' . str_repeat('and more words ', 40);
jf_read('kim', $ids); foreach ($old as $i => $x) $DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'ok', TEXT_BODY = ?, TEXT_FOLD = ? WHERE ID = ?", array($x, $x, $ids[$i]));   // as the reader kept them before
$r = jf_find('kim', 'okapi'); $h = $r['j'] && isset($r['j']['hits']) ? $r['j']['hits'] : array();
A('FS-find-emoji-in-words-kept-before', $r['j'] && $r['j']['status'] === 'success' && !$r['thrown'] && count($h) === 3 && count(array_filter($h, function ($x) { return isset($x['s']) && strpos(jf_snip($x['s']), 'the grant for [okapi] and more') !== false; })) === 3, jf_brief($r));
$c0 = count($DB->log); try { $h = pnbft_db_search(100, $vis, array('grant'), 300); } catch (Throwable $e) { $h = array(); } $c1 = count($DB->log) - $c0; $line = 0; foreach ($h as $x) if (isset($x['s']) && strpos(jf_snip($x['s']), '[') !== false) $line++;
A('FS-find-emoji-loses-no-other-line', count($h) === 32 && $line === 32 && $c1 < 50, count($h) . ' found, ' . $line . ' lines, ' . $c1 . ' statements');
$DB->fail = function ($sql) { return strpos($sql, 'SUBSTR(f.TEXT_BODY') !== false; }; $r = jf_find('kim', 'okapi'); $DB->fail = null; $h = $r['j'] && isset($r['j']['hits']) ? $r['j']['hits'] : array();
A('FS-find-no-line-still-found', $r['j'] && $r['j']['status'] === 'success' && !$r['thrown'] && count($h) === 3 && !array_filter($h, function ($x) { return isset($x['s']); }), jf_brief($r));
list($n1, $fe) = jf_txt("Emoji \u{1F600} and \u{20BB7} here, okapi"); jf_read('kim', array($fe)); $row = jf_row('PENUMBRA_FILES', $fe);
A('FS-read-no-character-of-two', $row['TEXT_BODY'] === "Emoji \u{FFFD} and \u{FFFD} here, okapi" && jf_u16len($row['TEXT_BODY']) === jf_u16len($row['TEXT_FOLD']) && $hits("\u{20BB7}") === array($fe), json_encode($row['TEXT_BODY']));
// more files than one run lists: the next run is asked for
jf_reset(true); jf_flag_clear(); $DB->db->exec('BEGIN');
$st = $DB->db->prepare("INSERT INTO PENUMBRA_FILES (OWNER_KIND, REPORT_ID, FILE_NAME, MIME_TYPE, FILE_SIZE, SHA256, CREATED_BY, CREATED_AT, FILE_DATA) VALUES ('note', 100, 'f.png', 'image/png', 1, '" . hash('sha256', 'x') . "', 'kim', '2026-12-01 08:00:00.000000', 'x')");
for ($i = 0; $i < 5002; $i++) $st->execute(); $DB->db->exec('COMMIT');
$left = function () { return jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES WHERE TEXT_STATE IS NULL'); };
$j = $stateHere ? jf_tjob() : null; $was = array($j ? $j['stats']['read'] : 0, $left(), jf_flag('request')); jf_flag_clear(); $j2 = $stateHere ? jf_tjob() : null;
A('FS-job-more-than-one-list', $was === array(5000, 2, 'on') && $left() === 0 && jf_flag('request') === null && (bool)preg_grep('/more than these 5,000 - the next run carries on/', $j['log']), json_encode($was) . json_encode($j ? $j['log'] : null));
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = NULL"); jf_pause(); $j = $stateHere ? jf_tjob() : null;
A('FS-job-more-than-one-list-paused', $j && $j['stats']['read'] === 5000 && jf_flag('request') === null && (bool)preg_grep('/more than these 5,000 - the job is PAUSED/', $j['log']), json_encode($j ? $j['log'] : null));
jf_flag_clear();

// ============================================================================================ KP: keep periods (jfkeep)
// A document type keeps its files some years, or for good, counted from the day the file was added, the document's own
// date or the day it expires; files with no type follow the report's own keep period. A file's keep-until date
// (RETAIN_UNTIL) is stamped as it is added and moved with new details, a new version or a change of the rule - never one
// set by hand - and every removal keeps the file until it passes: a private thread's delete, the journal's clear, the
// report's purge, a hold's release, the clean-up job. When it passes nothing is deleted: the expiry email says so, once.
$FV = JOURNAL_KEEP_FOREVER;
function kp_f(array $f) { return $f + array('DOC_TYPE' => null, 'CATEGORY' => null, 'DOC_DATE' => null, 'EXPIRES_ON' => null, 'ADDED' => '2026-12-19'); }
function kp_k($fid) { $r = jf_row('PENUMBRA_FILES', $fid); return $r ? $r['RETAIN_UNTIL'] : 'no row'; }
function kp_auds($r, $action) { $o = array(); foreach ($r['audit'] as $a) { if ($a['action'] === $action) $o[] = array('row' => $a, 'after' => json_decode((string)$a['after'], true)); } return $o; }
function kp_types(array $over = array()) {   // the report's list, each type changed by $over (name => fields; null: off the list)
    $t = array('Cert' => array('name' => 'Cert', 'group' => 'HR', 'months' => 12, 'keep' => 5, 'keep_from' => 'doc'), 'Badge' => array('name' => 'Badge'), 'Memo' => array('name' => 'Memo'));
    foreach ($over as $k => $v) { if ($v === null) unset($t[$k]); else $t[$k] = $v + (isset($t[$k]) ? $t[$k] : array()); }
    return array_values($t);
}

// ---- KP1: the pure parts
A('KP-clean', journalKeepClean(null) === null && journalKeepClean('') === null && journalKeepClean(0) === null && journalKeepClean('0') === null
    && journalKeepClean('forever') === 'forever' && journalKeepClean(5) === 5 && journalKeepClean('7') === 7 && journalKeepClean(99) === 99 && journalKeepClean(1) === 1
    && journalKeepClean(100) === false && journalKeepClean('100') === false && journalKeepClean(-1) === false && journalKeepClean(1.5) === false
    && journalKeepClean('x') === false && journalKeepClean(true) === false && journalKeepClean('Forever') === false && journalKeepClean(array()) === false && journalKeepClean(' 5') === false);
A('KP-from-clean', journalKeepFromClean(null) === 'added' && journalKeepFromClean('') === 'added' && journalKeepFromClean('added') === 'added' && journalKeepFromClean('doc') === 'doc'
    && journalKeepFromClean('expiry') === 'expiry' && journalKeepFromClean('Doc') === false && journalKeepFromClean(5) === false && journalKeepFromClean(array('doc')) === false);
A('KP-ymd', journalKeepYmd('forever') === $FV && journalKeepYmd($FV) === $FV && journalKeepYmd(null) === '' && journalKeepYmd('') === '' && journalKeepYmd('  ') === ''
    && journalKeepYmd(' 2030-02-28 ') === '2030-02-28' && journalKeepYmd('2028-02-29') === '2028-02-29' && journalKeepYmd('2030-02-29') === false && journalKeepYmd('1899-12-31') === false
    && journalKeepYmd('1900-01-01') === '1900-01-01' && journalKeepYmd('2150-06-30') === '2150-06-30' && journalKeepYmd('2030-2-3') === false && journalKeepYmd(array()) === false
    && journalKeepYmd(true) === false && journalKeepYmd(20300101) === false && journalKeepYmd('rule') === false);
$ks = array('types' => array(array('name' => 'Cert', 'group' => 'HR', 'months' => 12, 'keep' => 5, 'keep_from' => 'doc'),
    array('name' => 'Badge', 'group' => '', 'months' => null, 'keep' => 'forever'), array('name' => 'Memo', 'group' => '', 'months' => null),
    array('name' => 'Waiver', 'group' => '', 'months' => 1, 'keep' => 1, 'keep_from' => 'expiry')), 'keep' => 2, 'keep_from' => 'added');
A('KP-rule', journalKeepRuleDate($ks, kp_f(array('DOC_TYPE' => 'Cert', 'CATEGORY' => 'HR', 'DOC_DATE' => '2026-03-01'))) === '2031-03-01'
    && journalKeepRuleDate($ks, kp_f(array('DOC_TYPE' => 'cert', 'CATEGORY' => 'hr', 'DOC_DATE' => '2026-03-01'))) === '2031-03-01'
    && journalKeepRuleDate($ks, kp_f(array('DOC_TYPE' => 'Cert', 'CATEGORY' => 'HR'))) === '2031-12-19'
    && journalKeepRuleDate($ks, kp_f(array('DOC_TYPE' => 'Badge'))) === $FV && journalKeepRuleDate($ks, kp_f(array('DOC_TYPE' => 'Memo'))) === ''
    && journalKeepRuleDate($ks, kp_f(array('DOC_TYPE' => 'Waiver', 'EXPIRES_ON' => '2027-06-30'))) === '2028-06-30'
    && journalKeepRuleDate($ks, kp_f(array('DOC_TYPE' => 'Waiver'))) === '2027-12-19'
    && journalKeepRuleDate($ks, kp_f(array('DOC_TYPE' => 'Passport'))) === false && journalKeepRuleDate($ks, kp_f(array('DOC_TYPE' => 'Cert'))) === false
    && journalKeepRuleDate($ks, kp_f(array())) === '2028-12-19' && journalKeepRuleDate($ks, kp_f(array('ADDED' => '2028-02-29'))) === '2030-02-28'
    && journalKeepRuleDate($ks, kp_f(array('ADDED' => null))) === false && journalKeepRuleDate(array('types' => array()), kp_f(array())) === ''
    && journalKeepRuleDate(array(), kp_f(array('DOC_TYPE' => 'Cert'))) === false
    && journalKeepRuleDate(array('types' => array(), 'keep' => 99), kp_f(array())) === '2125-12-19');
A('KP-shorter', !journalKeepShorter('', '') && !journalKeepShorter('2030-01-01', '') && journalKeepShorter('', '2030-01-01') && journalKeepShorter('2029-12-31', '2030-01-01')
    && !journalKeepShorter('2030-01-01', '2030-01-01') && !journalKeepShorter('2031-01-01', '2030-01-01') && !journalKeepShorter($FV, '2030-01-01') && journalKeepShorter('2030-01-01', $FV)
    && !journalKeepShorter($FV, $FV));
A('KP-sql', journalKeepSql('f') === '(f.RETAIN_UNTIL IS NULL OR f.RETAIN_UNTIL < TRUNC(SYSDATE))');
A('KP-pair', journalKeepPair(null, 'doc') === array() && journalKeepPair(false, 'doc') === array() && journalKeepPair('forever', 'doc') === array('keep' => 'forever')
    && journalKeepPair(5, 'doc') === array('keep' => 5, 'keep_from' => 'doc') && journalKeepPair('7', null) === array('keep' => 7, 'keep_from' => 'added'));
$kold = array('types' => array(array('name' => 'Cert', 'group' => 'HR', 'months' => null, 'keep' => 5, 'keep_from' => 'doc'), array('name' => 'Badge', 'group' => '', 'months' => null)));
$knew = array('types' => array(array('name' => 'Cert', 'group' => 'HR', 'months' => null, 'keep' => 7, 'keep_from' => 'doc'), array('name' => 'Badge', 'group' => '', 'months' => null, 'keep' => 'forever'),
    array('name' => 'Gone', 'group' => '', 'months' => null, 'keep' => 3)), 'keep' => 1);
$mv = journalKeepMoves(array(
    kp_f(array('ID' => 11, 'VERSION_OF' => null, 'DOC_TYPE' => 'Cert', 'CATEGORY' => 'HR', 'DOC_DATE' => '2026-03-01', 'RETAIN_UNTIL' => '2031-03-01', 'IS_DEL' => 0)),   // the rule's: moves
    kp_f(array('ID' => 12, 'VERSION_OF' => 4, 'DOC_TYPE' => 'Cert', 'CATEGORY' => 'HR', 'DOC_DATE' => '2026-03-01', 'RETAIN_UNTIL' => '2040-01-01', 'IS_DEL' => 0)),   // by hand: stays
    kp_f(array('ID' => 13, 'VERSION_OF' => 5, 'DOC_TYPE' => 'Badge', 'RETAIN_UNTIL' => null, 'IS_DEL' => 1, 'NOTE_ID' => 7)),   // none, as the rule said: kept for good now
    kp_f(array('ID' => 14, 'RETAIN_UNTIL' => null, 'IS_DEL' => 0)),   // no type: the report's keep period now
    kp_f(array('ID' => 15, 'DOC_TYPE' => 'Gone', 'RETAIN_UNTIL' => '2030-01-01', 'IS_DEL' => 0)),   // its type was off the list, a date: stays
    kp_f(array('ID' => 16, 'DOC_TYPE' => 'Gone', 'RETAIN_UNTIL' => null, 'IS_DEL' => 0)),   // ...no date: its type back on the list gives it one
    kp_f(array('ID' => 17, 'DOC_TYPE' => 'Lost', 'RETAIN_UNTIL' => null, 'IS_DEL' => 0)),   // on neither list: stays
    kp_f(array('ID' => 18, 'DOC_TYPE' => 'Cert', 'CATEGORY' => 'HR', 'RETAIN_UNTIL' => '', 'IS_DEL' => 0))), $kold, $knew);   // cleared by hand: stays
A('KP-moves', array_keys($mv) === array(11, 13, 14, 16) && $mv[11] === array('root' => 11, 'was' => '2031-03-01', 'now' => '2033-03-01', 'del' => false, 'note' => null)
    && $mv[13] === array('root' => 5, 'was' => '', 'now' => $FV, 'del' => true, 'note' => 7) && $mv[14]['now'] === '2027-12-19' && $mv[16]['now'] === '2029-12-19', json_encode($mv));

// ---- KP2: the settings keep them
$errs = null;
$c = journalFileSettingsClean(array('types' => array(array('name' => 'Cert', 'group' => 'HR', 'keep' => 5, 'keep_from' => 'doc'), array('name' => 'Badge', 'keep' => 'forever', 'keep_from' => 'doc'),
    array('name' => 'Memo', 'keep' => '', 'keep_from' => 'expiry'), array('name' => 'Tag', 'keep' => '12')), 'keep' => '3', 'keep_from' => 'expiry'), $errs);
A('KP-set-clean', $errs === array() && $c['types'][0] === array('name' => 'Cert', 'group' => 'HR', 'months' => null, 'keep' => 5, 'keep_from' => 'doc')
    && $c['types'][1] === array('name' => 'Badge', 'group' => '', 'months' => null, 'keep' => 'forever') && $c['types'][2] === array('name' => 'Memo', 'group' => '', 'months' => null)
    && $c['types'][3] === array('name' => 'Tag', 'group' => '', 'months' => null, 'keep' => 12, 'keep_from' => 'added') && $c['keep'] === 3 && $c['keep_from'] === 'expiry'
    && array_keys($c) === array('types', 'notify', 'keep', 'keep_from'), json_encode(array($c, $errs)));
$c = journalFileSettingsClean(array('types' => array(array('name' => 'Cert')), 'keep' => 'forever', 'keep_from' => 'doc'), $errs);
A('KP-set-clean-forever', $errs === array() && $c === array('types' => array(array('name' => 'Cert', 'group' => '', 'months' => null)), 'notify' => array(), 'keep' => 'forever'), json_encode($c));
$c = journalFileSettingsClean(array('types' => array(array('name' => 'Cert'))), $errs);
A('KP-set-clean-none', $errs === array() && $c === array('types' => array(array('name' => 'Cert', 'group' => '', 'months' => null)), 'notify' => array()), json_encode($c));
$c = journalFileSettingsClean(array('types' => array(array('name' => 'Cert', 'keep' => 100), array('name' => 'Badge', 'keep' => 2, 'keep_from' => 'today')), 'keep' => 'always', 'keep_from' => 'x'), $errs);
A('KP-set-clean-errors', $errs === array('"Cert" keeps its files a whole number of years, 1 to 99, or permanently, or not at all.',
    '"Badge" counts its keep period from the day a file is added, the document\'s own date or the day it expires.',
    'Files with no type are kept a whole number of years, 1 to 99, or permanently, or not at all.',
    'Files with no type count their keep period from the day a file is added, the document\'s own date or the day it expires.') && $c['types'] === array(), json_encode($errs));
jf_reset(true);
$r = jv_settings('owner', array('rev' => '', 'types' => array(array('name' => 'Cert', 'keep' => 'x')), 'keep' => 2));
A('KP-set-refused', $r['code'] === 400 && $r['j']['code'] === 'invalid' && strpos($r['j']['message'], '"Cert" keeps its files') === 0 && jv_setrows() === 0, jf_brief($r));
$r = jv_settings('owner', array('rev' => '', 'types' => kp_types(), 'keep' => 2, 'notify' => array('kim')));
$row = $DB->one("SELECT * FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_settings'"); $kw = $row ? json_decode((string)$row['KEYWORDS'], true) : null; $a = jf_aud($r, 'JOURNAL_FILE_SETTINGS');
A('KP-set-saved', $r['code'] === 200 && $r['j']['keep'] === 2 && $r['j']['keep_from'] === 'added' && $r['j']['types'][0]['keep'] === 5 && $r['j']['types'][0]['keep_from'] === 'doc'
    && !isset($r['j']['types'][1]['keep']) && $r['j']['moved'] === 0 && $r['j']['message'] === 'Saved.' && !$r['left_open']
    && $kw && $kw['keep'] === 2 && $kw['keep_from'] === 'added' && $kw['types'][0] === array('name' => 'Cert', 'group' => 'HR', 'months' => 12, 'keep' => 5, 'keep_from' => 'doc')
    && $a && $a['after']['keep'] === 2 && !isset($a['after']['moved']) && strpos($a['row']['msg'], 'moved') === false && !kp_auds($r, 'JOURNAL_FILE_DETAILS'), jf_brief($r));
$r = jv_settings('pat');
A('KP-set-get', $r['code'] === 200 && $r['j']['keep'] === 2 && $r['j']['keep_from'] === 'added' && $r['j']['types'][0]['keep'] === 5 && (int)$r['j']['keep_years_max'] === 99
    && (int)$r['j']['kept_days'] === 30 && $r['j']['can_edit'] === false && !isset($r['j']['notify']), jf_brief($r));
$pi = journalFilesPanelInfo(jf_rep(), 'kim', false); $DB->endRequest();
A('KP-panel-settings', $pi && $pi['settings']['keep'] === 2 && $pi['settings']['keep_from'] === 'added' && $pi['types'][0]['keep'] === 5 && $pi['settings']['can_edit'] === false,
    json_encode($pi ? $pi['settings'] : null));

// ---- KP3: a file added: its date from the rule
$r = jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'kp1'), 'c1.pdf', array('doc_type' => 'Cert', 'doc_group' => 'HR', 'doc_date' => '2026-03-01')));
list($n1, $f1) = jv_lastfile();
$r2 = jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'kp2'), 'plain.pdf'));
list($n2, $f2) = jv_lastfile();
$r3 = jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'kp3'), 'b.pdf', array('doc_type' => 'Badge')));
list($n3, $f3) = jv_lastfile();
A('KP-upload-stamped', $r['j']['status'] === 'success' && $r3['j']['status'] === 'success' && $f1['RETAIN_UNTIL'] === '2031-03-01'
    && $f2['RETAIN_UNTIL'] === journalAddMonths(substr($f2['CREATED_AT'], 0, 10), 24) && $f3['RETAIN_UNTIL'] === null && !$r['left_open'] && !$r2['left_open'],
    jf_brief($r) . json_encode(array($f1['RETAIN_UNTIL'], $f2['RETAIN_UNTIL'], $f3['RETAIN_UNTIL'])));
$i1 = (int)$f1['ID']; $i2 = (int)$f2['ID']; $i3 = (int)$f3['ID'];
$mt = journalFileMetaFor(100, array($i1, $i2, $i3)); $DB->endRequest();
A('KP-meta', isset($mt[$i1], $mt[$i2], $mt[$i3]) && $mt[$i1]['k'] === '2031-03-01' && $mt[$i1]['kr'] === 1 && $mt[$i1]['ad'] === substr($f1['CREATED_AT'], 0, 10)
    && $mt[$i2] === array('v' => 1, 'up' => 'kim', 'k' => $f2['RETAIN_UNTIL'], 'ad' => substr($f2['CREATED_AT'], 0, 10), 'kr' => 1)
    && $mt[$i3] === array('v' => 1, 'up' => 'kim', 't' => 'Badge'), json_encode($mt));
// a report with no file settings at all: nothing stamped
jf_reset(true);
$r = jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'kp4'), 'n.pdf'));
list($nn, $fn) = jv_lastfile();
A('KP-upload-no-settings', $r['j']['status'] === 'success' && $fn && $fn['RETAIN_UNTIL'] === null, jf_brief($r));

// ---- KP4: Edit details
jf_reset(true);
jv_settings('owner', array('rev' => '', 'types' => kp_types(), 'keep' => 2));
jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'kp5'), 'c1.pdf', array('doc_type' => 'Cert', 'doc_group' => 'HR', 'doc_date' => '2026-03-01')));
list($n1, $f1) = jv_lastfile(); $d1 = (int)$n1['ID']; $i1 = (int)$f1['ID'];
$cert = array('doc_type' => 'Cert', 'doc_group' => 'HR');
$r = jv_details('kim', $d1, $cert + array('doc_date' => '2026-03-01', 'retain_until' => '2040-01-01'));
A('KP-det-rights', $r['code'] === 403 && $r['j']['code'] === 'rights' && $r['j']['message'] === 'Only the report\'s owner and editors, and administrators, set how long a file is kept. Nothing was saved.'
    && kp_k($i1) === '2031-03-01' && !jf_aud($r, 'JOURNAL_FILE_DETAILS'), jf_brief($r));
$r = jv_details('kim', $d1, $cert + array('doc_date' => '2026-03-01', 'retain_until' => 'rule'));
A('KP-det-rights-rule', $r['code'] === 403 && kp_k($i1) === '2031-03-01', jf_brief($r));
$r = jv_details('owner', $d1, $cert + array('doc_date' => '2026-03-01', 'retain_until' => '2031-02-30'));
A('KP-det-bad-date', $r['code'] === 400 && $r['j']['code'] === 'invalid' && $r['j']['message'] === 'The keep-until date is not a date (YYYY-MM-DD, from 1900 on). Nothing was saved.'
    && kp_k($i1) === '2031-03-01', jf_brief($r));
$r = jv_details('kim', $d1, $cert + array('doc_date' => '2026-06-01')); $a = jf_aud($r, 'JOURNAL_FILE_DETAILS');
A('KP-det-follows', $r['code'] === 200 && kp_k($i1) === '2031-06-01' && $r['j']['meta']['k'] === '2031-06-01' && $r['j']['meta']['kr'] === 1
    && $a && $a['after']['was']['retain_until'] === '2031-03-01' && $a['after']['now']['retain_until'] === '2031-06-01' && !isset($a['after']['by_rule']), jf_brief($r));
$r = jv_details('kim', $d1, $cert + array('doc_date' => '2025-06-01'));
$f = jf_row('PENUMBRA_FILES', $i1);
A('KP-det-never-shorter', $r['code'] === 200 && $f['DOC_DATE'] === '2025-06-01' && $f['RETAIN_UNTIL'] === '2031-06-01' && !isset($r['j']['meta']['kr']), jf_brief($r));
$r = jv_details('owner', $d1, $cert + array('doc_date' => '2025-06-01', 'retain_until' => 'rule')); $a = jf_aud($r, 'JOURNAL_FILE_DETAILS');
A('KP-det-rule', $r['code'] === 200 && kp_k($i1) === '2030-06-01' && $r['j']['meta']['kr'] === 1 && $a && $a['after']['now']['retain_until'] === '2030-06-01', jf_brief($r));
$r = jv_details('owner', $d1, $cert + array('doc_date' => '2025-06-01', 'retain_until' => '2045-01-01')); $a = jf_aud($r, 'JOURNAL_FILE_DETAILS');
A('KP-det-by-hand', $r['code'] === 200 && kp_k($i1) === '2045-01-01' && $r['j']['meta']['k'] === '2045-01-01' && !isset($r['j']['meta']['kr'])
    && $a && $a['after']['was']['retain_until'] === '2030-06-01' && $a['after']['now']['retain_until'] === '2045-01-01', jf_brief($r));
$r = jv_details('kim', $d1, $cert + array('doc_date' => '2026-09-01'));
A('KP-det-hand-stays', $r['code'] === 200 && kp_k($i1) === '2045-01-01' && jf_row('PENUMBRA_FILES', $i1)['DOC_DATE'] === '2026-09-01', jf_brief($r));
$r = jv_details('owner', $d1, $cert + array('doc_date' => '2026-09-01', 'retain_until' => 'forever'));
A('KP-det-forever', $r['code'] === 200 && kp_k($i1) === $FV && $r['j']['meta']['k'] === $FV, jf_brief($r));
$r = jv_details('owner', $d1, $cert + array('doc_date' => '2026-09-01', 'retain_until' => '')); $a = jf_aud($r, 'JOURNAL_FILE_DETAILS');
A('KP-det-none', $r['code'] === 200 && kp_k($i1) === null && !isset($r['j']['meta']['k']) && !isset($r['j']['meta']['ad']) && $a && $a['after']['was']['retain_until'] === $FV
    && $a['after']['now']['retain_until'] === null, jf_brief($r));
$r = jv_details('owner', $d1, $cert + array('doc_date' => '2026-09-01', 'retain_until' => ''));
A('KP-det-none-unchanged', $r['code'] === 200 && $r['j']['changed'] === false && $r['j']['message'] === 'Nothing to change.', jf_brief($r));
$r = jv_details('kim', $d1, $cert + array('doc_date' => '2026-10-01'));
A('KP-det-cleared-stays', $r['code'] === 200 && kp_k($i1) === null, jf_brief($r));
$r = jv_details('adm', $d1, $cert + array('doc_date' => '2026-10-01', 'retain_until' => 'rule'), true);
A('KP-det-admin-rule', $r['code'] === 200 && kp_k($i1) === '2031-10-01', jf_brief($r));
// no date and its type off the list: a type picked from the list brings its own
list($on, $of) = jf_stored(array('NOTE_TEXT' => 'old type'), jf_bytes(2000, 'kp-old'), null, array('DOC_TYPE' => 'Old'));
$r = jv_details('kim', $on, $cert + array('doc_date' => '2026-01-15'));
A('KP-det-unlisted-follows', $r['code'] === 200 && kp_k($of) === '2031-01-15', jf_brief($r));
list($on2, $of2) = jf_stored(array('NOTE_TEXT' => 'old type, a date'), jf_bytes(2000, 'kp-old2'), null, array('DOC_TYPE' => 'Old', 'RETAIN_UNTIL' => '2029-01-01'));
$r = jv_details('kim', $on2, $cert + array('doc_date' => '2026-01-15'));
A('KP-det-unlisted-date-stays', $r['code'] === 200 && kp_k($of2) === '2029-01-01', jf_brief($r));
// no type: the report's own keep period; a type with none: no date
jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'kp6'), 'p.pdf'));
list($n2, $f2) = jv_lastfile(); $d2 = (int)$n2['ID']; $i2 = (int)$f2['ID']; $k2 = $f2['RETAIN_UNTIL'];
$r = jv_details('owner', $d2, array('doc_type' => 'Memo'));
A('KP-det-type-none', $r['code'] === 200 && $k2 === journalAddMonths(substr($f2['CREATED_AT'], 0, 10), 24) && kp_k($i2) === null, jf_brief($r) . json_encode($k2));
$r = jv_details('kim', $d2, array('doc_type' => ''));
A('KP-det-type-off', $r['code'] === 200 && kp_k($i2) === $k2, jf_brief($r));

// ---- KP5: a new version - its date counted again; its earlier versions carry the date
$DB->x("UPDATE PENUMBRA_FILES SET CREATED_AT = '2025-01-10 08:00:00.000000', RETAIN_UNTIL = '2027-01-10' WHERE ID = ?", array($i2));
$r = jv_version('kim', $d2, jf_bytes(3100, 'kp6b'), 'p v2.pdf');
$v2 = $r['j'] && isset($r['j']['file_id']) ? (int)$r['j']['file_id'] : 0; $a = jf_aud($r, 'JOURNAL_FILE_VERSION');
A('KP-ver-again', $r['code'] === 200 && $v2 > 0 && kp_k($v2) === journalAddMonths(substr(jf_row('PENUMBRA_FILES', $v2)['CREATED_AT'], 0, 10), 24) && kp_k($i2) === kp_k($v2)
    && jf_row('PENUMBRA_FILES', $i2)['OWNER_KIND'] === 'note_version' && $a && $a['after']['retain_until'] === kp_k($v2) && $a['after']['was_retain_until'] === '2027-01-10'
    && $r['j']['meta']['kr'] === 1, jf_brief($r));
$kv2 = kp_k($v2);
$r = jv_details('owner', $d2, array('retain_until' => '2050-05-05'));
A('KP-det-versions-carry', $r['code'] === 200 && kp_k($v2) === '2050-05-05' && kp_k($i2) === '2050-05-05', jf_brief($r));
$r = jv_version('kim', $d2, jf_bytes(3200, 'kp6c'), 'p v3.pdf');
$v3 = $r['j'] && isset($r['j']['file_id']) ? (int)$r['j']['file_id'] : 0; $a = jf_aud($r, 'JOURNAL_FILE_VERSION');
A('KP-ver-hand-stays', $r['code'] === 200 && kp_k($v3) === '2050-05-05' && kp_k($v2) === '2050-05-05' && kp_k($i2) === '2050-05-05' && $a && !isset($a['after']['retain_until'])
    && !isset($r['j']['meta']['kr']), jf_brief($r));
$r = jy_hist('owner', array('note_id' => $d2));
$ev = array(); foreach ((array)($r['j'] ? $r['j']['events'] : array()) as $e) { if ($e['kind'] === 'version' || $e['kind'] === 'details') $ev[] = $e; }
$kv = null; $kd = null;
foreach ($ev as $e) {
    if ($e['kind'] === 'version' && array_key_exists('keep', $e) && $e['keep'] === $kv2) $kv = $e;
    if ($e['kind'] === 'details' && isset($e['now']['retain_until']) && $e['now']['retain_until'] === '2050-05-05') $kd = $e;
}
A('KP-history', $r['code'] === 200 && $kv && (int)$kv['version'] === 2 && $kd && empty($kd['rule']) && $kd['by'] === 'owner', json_encode($ev));
// ...an earlier one too: a new version leaves a date set by hand, though the rule's would keep the file longer
$r = jv_details('owner', $d2, array('retain_until' => '2027-02-02'));
$r2 = jv_version('kim', $d2, jf_bytes(3300, 'kp6d'), 'p v4.pdf');
$v4 = $r2['j'] && isset($r2['j']['file_id']) ? (int)$r2['j']['file_id'] : 0;
A('KP-ver-hand-earlier-stays', $r['code'] === 200 && $r2['code'] === 200 && $v4 > 0 && kp_k($v4) === '2027-02-02' && kp_k($v3) === '2027-02-02' && kp_k($i2) === '2027-02-02',
    jf_brief($r) . jf_brief($r2) . json_encode(array(kp_k($v4), kp_k($v3))));
// from the document's date: one who may not set the date never shortens it by a version; an editor does
jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'kp7'), 'c7.pdf', $cert + array('doc_date' => '2026-06-01')));
list($n7, $f7) = jv_lastfile(); $d7 = (int)$n7['ID'];
$r = jv_version('kim', $d7, jf_bytes(3100, 'kp7b'), 'c7 v2.pdf', array('doc_date' => '2025-01-01'));
$w7 = $r['j'] && isset($r['j']['file_id']) ? (int)$r['j']['file_id'] : 0;
A('KP-ver-never-shorter', $r['code'] === 200 && kp_k($w7) === '2031-06-01' && kp_k((int)$f7['ID']) === '2031-06-01', jf_brief($r));
jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'kp8'), 'c8.pdf', $cert + array('doc_date' => '2026-06-01')));
list($n8, $f8) = jv_lastfile(); $d8 = (int)$n8['ID'];
$r = jv_version('owner', $d8, jf_bytes(3100, 'kp8b'), 'c8 v2.pdf', array('doc_date' => '2025-01-01'));
$w8 = $r['j'] && isset($r['j']['file_id']) ? (int)$r['j']['file_id'] : 0; $k8 = kp_k($w8);
$r2 = jv_version('kim', $d8, jf_bytes(3200, 'kp8c'), 'c8 v3.pdf', array('doc_date' => '2027-01-01'));
$w9 = $r2['j'] && isset($r2['j']['file_id']) ? (int)$r2['j']['file_id'] : 0;
A('KP-ver-editor-shortens', $r['code'] === 200 && $k8 === '2030-01-01' && $r2['code'] === 200 && $w9 > 0 && kp_k($w9) === '2032-01-01' && kp_k($w8) === '2032-01-01'
    && kp_k((int)$f8['ID']) === '2032-01-01', jf_brief($r) . jf_brief($r2) . json_encode(array($k8, kp_k($w8), kp_k($w9))));

// ---- KP6: a change of the rule moves the dates it gave
jf_reset(true);
jv_settings('owner', array('rev' => '', 'types' => kp_types()));
$kp = array();
foreach (array('A' => '2026-03-01', 'B' => '2026-04-01', 'E' => '2024-06-01', 'F' => '2026-05-01') as $k => $dd) {
    jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'kp6' . $k), 'c' . $k . '.pdf', $cert + array('doc_date' => $dd)));
    list($nx, $fx) = jv_lastfile(); $kp[$k] = array((int)$nx['ID'], (int)$fx['ID']);
}
jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'kp6C'), 'cC.pdf', array('doc_type' => 'Badge'))); list($nx, $fx) = jv_lastfile(); $kp['C'] = array((int)$nx['ID'], (int)$fx['ID']);
jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'kp6D'), 'cD.pdf')); list($nx, $fx) = jv_lastfile(); $kp['D'] = array((int)$nx['ID'], (int)$fx['ID']);
list($gn, $gf) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'private', 'ATTACH_NAME' => 'secret-keep.pdf'), jf_bytes(3000, 'kp6G'), true,
    array('FILE_NAME' => 'secret-keep.pdf', 'DOC_TYPE' => 'Cert', 'CATEGORY' => 'HR', 'DOC_DATE' => '2026-02-01', 'RETAIN_UNTIL' => '2031-02-01'));
$kp['G'] = array($gn, $gf);
list($on, $of) = jf_stored(array('REPORT_ID' => 200), jf_bytes(3000, 'kp6O'), null, array('DOC_TYPE' => 'Cert', 'CATEGORY' => 'HR', 'DOC_DATE' => '2026-03-01', 'RETAIN_UNTIL' => '2031-03-01'));
jv_details('owner', $kp['B'][0], $cert + array('doc_date' => '2026-04-01', 'retain_until' => '2045-01-01'));
$r = jv_version('kim', $kp['A'][0], jf_bytes(3100, 'kp6A2'), 'cA v2.pdf', array('doc_date' => '2026-03-01'));
$a1 = $kp['A'][1]; $kp['A'][1] = (int)$r['j']['file_id'];
jf_del($kp['F'][0], 'kim');
A('KP-move-setup', kp_k($kp['A'][1]) === '2031-03-01' && kp_k($a1) === '2031-03-01' && kp_k($kp['B'][1]) === '2045-01-01' && kp_k($kp['C'][1]) === null && kp_k($kp['D'][1]) === null
    && kp_k($kp['E'][1]) === '2029-06-01' && kp_k($kp['F'][1]) === '2031-05-01' && jf_row('PENUMBRA_FILES', $kp['F'][1])['DELETED_AT'] !== null,
    json_encode(array_map(function ($p) { return kp_k($p[1]); }, $kp)));
$r = jv_settings('owner', array('rev' => 'r1', 'types' => kp_types(array('Cert' => array('keep' => 7), 'Badge' => array('keep' => 'forever'))), 'keep' => 1));
$a = jf_aud($r, 'JOURNAL_FILE_SETTINGS'); $fa = kp_auds($r, 'JOURNAL_FILE_DETAILS');
$dD = journalAddMonths(substr(jf_row('PENUMBRA_FILES', $kp['D'][1])['CREATED_AT'], 0, 10), 12);
// (2026-12-23, fsweep) six moved, five said: one is in a private thread of others, and a number that counts it tells the owner that it is there
A('KP-move-longer', $r['code'] === 200 && $r['j']['moved'] === 5 && $r['j']['message'] === 'Saved. 5 files\' keep-until dates moved with the keep periods.' && !$r['left_open']
    && kp_k($kp['A'][1]) === '2033-03-01' && kp_k($a1) === '2033-03-01' && kp_k($kp['B'][1]) === '2045-01-01' && kp_k($kp['C'][1]) === $FV && kp_k($kp['D'][1]) === $dD
    && kp_k($kp['E'][1]) === '2031-06-01' && kp_k($kp['F'][1]) === '2033-05-01' && kp_k($gf) === '2033-02-01' && kp_k($of) === '2031-03-01',
    jf_brief($r) . json_encode(array_map(function ($p) { return kp_k($p[1]); }, $kp)));
$byF = array(); foreach ($fa as $x) $byF[(int)$x['after']['file_id']] = $x;
A('KP-move-audit', $a && $a['after']['moved'] === 5 && $a['after']['keep'] === 1 && strpos($a['row']['msg'], '; 5 files\' keep-until dates moved with the keep periods)') !== false
    && count($fa) === 6 && isset($byF[$kp['A'][1]]) && $byF[$kp['A'][1]]['after'] === array('file_id' => $kp['A'][1], 'note_id' => $kp['A'][0], 'was' => array('retain_until' => '2031-03-01'),
        'now' => array('retain_until' => '2033-03-01'), 'by_rule' => 1)
    && isset($byF[$kp['C'][1]]) && $byF[$kp['C'][1]]['after']['was'] === array('retain_until' => null) && $byF[$kp['C'][1]]['after']['now'] === array('retain_until' => $FV)
    && isset($byF[$kp['F'][1]]) && !isset($byF[$kp['F'][1]]['after']['note_id'])
    && isset($byF[$gf]) && $byF[$gf]['row']['msg'] === 'The keep-until date of journal file #' . $gf . ' moved with the report\'s keep periods' && (int)$byF[$gf]['row']['rid'] === 100
    && strpos(json_encode($fa), 'secret-keep') === false && strpos(json_encode($fa), 'cA v2') === false, json_encode(array($a, $fa)));
$r = jy_hist('owner', array('note_id' => $kp['A'][0]));
$hr = null; foreach ((array)($r['j'] ? $r['j']['events'] : array()) as $e) { if ($e['kind'] === 'details' && !empty($e['rule'])) $hr = $e; }
A('KP-move-history', $r['code'] === 200 && $hr && $hr['now'] === array('retain_until' => '2033-03-01') && $hr['by'] === 'owner', jf_brief($r));
// ...shorter: said first, saved only when the save says it may
$sh = array('rev' => 'r2', 'types' => kp_types(array('Cert' => array('keep' => 1), 'Badge' => array('keep' => 'forever'))), 'keep' => 1);
$r = jv_settings('owner', $sh);
A('KP-move-shorter-asks', $r['code'] === 409 && $r['j']['code'] === 'keep_earlier' && $r['j']['earlier'] === 3 && $r['j']['deleted'] === 1 && $r['j']['over'] === 1 && $r['j']['moved'] === 3
    && $r['j']['message'] === 'This keeps 3 files for less time than now, 1 of them with no keep period left. One of them is in Deleted files, where a file goes for good once its 30 days and its keep period are over. Nothing was saved yet: confirm to go ahead.'
    && kp_k($kp['A'][1]) === '2033-03-01' && $DB->one("SELECT SOURCE_REF FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_settings'")['SOURCE_REF'] === 'r2'
    && !jf_aud($r, 'JOURNAL_FILE_SETTINGS') && !kp_auds($r, 'JOURNAL_FILE_DETAILS') && !$r['left_open'], jf_brief($r));
$r = jv_settings('owner', $sh + array('keep_confirm' => 1));
A('KP-move-shorter-confirmed', $r['code'] === 200 && $r['j']['moved'] === 3 && $r['j']['rev'] === 'r3' && kp_k($kp['A'][1]) === '2027-03-01' && kp_k($a1) === '2027-03-01'
    && kp_k($kp['E'][1]) === '2025-06-01' && kp_k($kp['F'][1]) === '2027-05-01' && kp_k($gf) === '2027-02-01' && kp_k($kp['B'][1]) === '2045-01-01' && kp_k($kp['C'][1]) === $FV
    && count(kp_auds($r, 'JOURNAL_FILE_DETAILS')) === 4, jf_brief($r));
// one file, its keep period over at once
$r = jv_settings('owner', array('rev' => 'r3', 'types' => kp_types(array('Cert' => array('keep' => 1), 'Badge' => array('keep' => 'forever'))), 'keep' => null));
A('KP-move-one-over', $r['code'] === 409 && $r['j']['earlier'] === 1 && $r['j']['over'] === 1
    && $r['j']['message'] === 'This keeps a file for less time than now: its keep period is over at once. Nothing was saved yet: confirm to go ahead.', jf_brief($r));
// a type taken off the list leaves its files' dates; back on the list, it dates only those that have none
$r = jv_settings('owner', array('rev' => 'r3', 'types' => kp_types(array('Cert' => null, 'Badge' => array('keep' => 'forever'))), 'keep' => 1));
A('KP-move-type-off', $r['code'] === 200 && $r['j']['moved'] === 0 && kp_k($kp['A'][1]) === '2027-03-01' && kp_k($kp['E'][1]) === '2025-06-01', jf_brief($r));
list($xn, $xf) = jf_stored(array('NOTE_TEXT' => 'no date yet'), jf_bytes(3000, 'kp6X'), null, array('DOC_TYPE' => 'Cert', 'CATEGORY' => 'HR', 'DOC_DATE' => '2026-07-01'));
$r = jv_settings('owner', array('rev' => 'r4', 'types' => kp_types(array('Cert' => array('keep' => 3), 'Badge' => array('keep' => 'forever'))), 'keep' => 1));
A('KP-move-type-back', $r['code'] === 200 && $r['j']['moved'] === 1 && kp_k($xf) === '2029-07-01' && kp_k($kp['A'][1]) === '2027-03-01', jf_brief($r));
// another save came first: nothing moved
$raced = 0;
$DB->after = function ($sql, $db) use (&$raced) {
    if ($raced || strpos($sql, 'SELECT ID, SOURCE_REF, KEYWORDS FROM PENUMBRA_FILES') === false) return;
    $raced = 1;
    $db->db->exec("UPDATE PENUMBRA_FILES SET SOURCE_REF = 'r7' WHERE OWNER_KIND = 'file_settings'");
    $db->commit();   // the other session's save: its own, committed
};
$r = jv_settings('owner', array('rev' => 'r5', 'types' => kp_types(array('Cert' => array('keep' => 9), 'Badge' => array('keep' => 'forever'))), 'keep' => 1));
$DB->after = null;
A('KP-move-race', $raced === 1 && $r['code'] === 409 && $r['j']['code'] === 'changed' && kp_k($xf) === '2029-07-01' && !kp_auds($r, 'JOURNAL_FILE_DETAILS'), jf_brief($r));
$DB->x("UPDATE PENUMBRA_FILES SET SOURCE_REF = 'r5' WHERE OWNER_KIND = 'file_settings'");
$DB->fail = function ($sql) { return strpos($sql, "SET RETAIN_UNTIL = TO_DATE(:k, 'YYYY-MM-DD') WHERE REPORT_ID = :rid AND OWNER_KIND = 'note_version'") !== false; };
$r = jv_settings('owner', array('rev' => 'r5', 'types' => kp_types(array('Cert' => array('keep' => 9), 'Badge' => array('keep' => 'forever'))), 'keep' => 1));
$DB->fail = null;
A('KP-move-fails-nothing', $r['code'] === 500 && kp_k($xf) === '2029-07-01' && $DB->one("SELECT SOURCE_REF FROM PENUMBRA_FILES WHERE OWNER_KIND = 'file_settings'")['SOURCE_REF'] === 'r5'
    && !jf_aud($r, 'JOURNAL_FILE_SETTINGS'), jf_brief($r));

// ---- KP7: deleted, a file stays to the end of its keep period
jf_reset(true);
$soon = date('Y-m-d', time() + 5 * 86400);
list($p1, $q1) = jf_stored(array('NOTE_TEXT' => 'keep long'), jf_bytes(2000, 'kp7a'), null, array('RETAIN_UNTIL' => '2031-03-01'));
list($p2, $q2) = jf_stored(array('NOTE_TEXT' => 'keep for good'), jf_bytes(2000, 'kp7b'), null, array('RETAIN_UNTIL' => $FV));
list($p3, $q3) = jf_stored(array('NOTE_TEXT' => 'keep a little'), jf_bytes(2000, 'kp7c'), null, array('RETAIN_UNTIL' => $soon));
$r = jf_del($p1);
A('KP-del-says-until', $r['j']['status'] === 'success' && $r['j']['files_kept'] === 1
    && $r['j']['message'] === 'Note deleted. Its file is kept in Deleted files, on the journal\'s Files tab, until Mar 1, 2031, when its keep period ends.', jf_brief($r));
$r = jf_del($p2);
A('KP-del-says-for-good', $r['j']['status'] === 'success' && $r['j']['message'] === 'Note deleted. Its file is kept in Deleted files, on the journal\'s Files tab, for good: its keep period has no end.', jf_brief($r));
$r = jf_del($p3);
A('KP-del-says-30-days', $r['j']['status'] === 'success' && $r['j']['message'] === 'Note deleted. Its file is kept in Deleted files for 30 days, on the journal\'s Files tab.', jf_brief($r));
list($rt, $rf) = jf_stored(array('NOTE_TEXT' => 'root'), jf_bytes(2000, 'kp7d'), null, array('RETAIN_UNTIL' => '2031-03-01'));
list($rr, $rrf) = jf_stored(array('NOTE_TEXT' => 'reply', 'PARENT_ID' => $rt, 'CREATED_BY' => 'zed'), jf_bytes(2000, 'kp7e'));
$r = jf_del($rt, 'adm', array('reply_ids' => array($rr)), true);
A('KP-del-says-several', $r['j']['status'] === 'success' && $r['j']['files_kept'] === 2
    && $r['j']['message'] === 'Deleted the note and its 1 reply. Its 2 files are kept in Deleted files, on the journal\'s Files tab, for 30 days or to the end of their keep periods, whichever is later.', jf_brief($r));
$r = jf_fd('kim'); $it1 = jf_item($r, $q1); $it2 = jf_item($r, $q2); $it3 = jf_item($r, $q3);
$ku = date('Y-m-d', strtotime(jf_row('PENUMBRA_FILES', $q3)['DELETED_AT']) + 30 * 86400);
$itr = jf_item(jf_fd('adm', true), $rrf);
A('KP-deleted-list', $it1 && $it1['kept_until'] === '2031-03-01' && $it1['keep'] === '2031-03-01' && $it2 && $it2['kept_until'] === null && $it2['keep'] === $FV
    && $it3 && $it3['kept_until'] === $ku && $it3['keep'] === $soon && $itr && !array_key_exists('keep', $itr) && $itr['kept_until'] === $ku, jf_brief($r));
// a private thread's file: deleted outright, unless its keep period keeps it - to its last day, by the database's clock
list($s1, $t1) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'private keep'), jf_bytes(2000, 'kp7f'), null, array('RETAIN_UNTIL' => '2031-03-01'));
$tv = jf_file(array('OWNER_KIND' => 'note_version', 'RETAIN_UNTIL' => '2031-03-01'), jf_bytes(1900, 'kp7f0'));
$DB->x('UPDATE PENUMBRA_FILES SET VERSION_OF = ?, VERSION_NO = 2 WHERE ID = ?', array($tv, $t1));
list($s2, $t2) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'private last day'), jf_bytes(2000, 'kp7g'), null, array('RETAIN_UNTIL' => '2026-12-19'));
list($s3, $t3) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'private over'), jf_bytes(2000, 'kp7h'), null, array('RETAIN_UNTIL' => '2026-12-18'));
$r1 = jf_del($s1); $r2 = jf_del($s2); $r3 = jf_del($s3);
$m1 = jf_row('PENUMBRA_FILES', $t1); $c1 = $m1 ? json_decode((string)$m1['NOTE_COPY'], true) : null;
A('KP-del-private-kept', $r1['j']['status'] === 'success' && $m1 && $m1['DELETED_AT'] !== null && $c1 === array('private' => 1, 'ID' => $s1, 'deleted_as' => 'note')
    && jf_row('PENUMBRA_FILES', $tv) !== null && jf_row('PENUMBRA_FILES', $t2) !== null && jf_row('PENUMBRA_FILES', $t3) === null && $r3['j']['status'] === 'success'
    && strpos($r1['j']['message'], 'kept') === false, jf_brief($r1) . json_encode($c1));
$r = jf_fd('adm', true); $ip = jf_item($r, $t1);
A('KP-del-private-listed', $ip && $ip['private'] === true && $ip['name'] === null && $ip['keep'] === '2031-03-01' && $ip['kept_until'] === '2031-03-01', jf_brief($r));
// a held private file released: it stays while its keep period lasts, and says so
$DB->x("UPDATE PENUMBRA_FILES SET HOLD_AT = '2026-12-18 08:00:00.000000', HOLD_BY = 'adm', HOLD_REASON = 'case' WHERE ID IN (?, ?)", array($t1, $tv));
$r = jf_hold(array('file_id' => $t1, 'hold' => 0));
A('KP-release-keeps', $r['j']['status'] === 'success' && (int)$r['j']['private_deleted'] === 0 && jf_row('PENUMBRA_FILES', $t1) !== null && jf_row('PENUMBRA_FILES', $tv) !== null
    && $r['j']['message'] === 'Released the hold on a private thread\'s file. It stays in Deleted files until Mar 1, 2031, when its keep period ends.', jf_brief($r));
$old = jf_file(array('DELETED_AT' => '2026-10-01 08:00:00.000000', 'DELETED_BY' => 'kim', 'HOLD_AT' => '2026-10-02 08:00:00.000000', 'HOLD_BY' => 'adm', 'RETAIN_UNTIL' => $FV), jf_bytes(1000, 'kp7i'));
$r = jf_hold(array('file_id' => $old, 'hold' => 0));
A('KP-release-old-kept', $r['j']['status'] === 'success' && strpos($r['j']['message'], 'next clean-up') === false
    && strpos($r['j']['message'], 'It stays in Deleted files for good: its keep period has no end.') !== false, jf_brief($r));
$old2 = jf_file(array('DELETED_AT' => '2026-10-01 08:00:00.000000', 'DELETED_BY' => 'kim', 'HOLD_AT' => '2026-10-02 08:00:00.000000', 'HOLD_BY' => 'adm', 'RETAIN_UNTIL' => '2026-10-15'), jf_bytes(1000, 'kp7j'));
$r = jf_hold(array('file_id' => $old2, 'hold' => 0));
A('KP-release-old-over', $r['j']['status'] === 'success' && strpos($r['j']['message'], 'next clean-up') !== false, jf_brief($r));
// ...and an earlier version within its keep period stays, though the file that replaced it goes (their dates are one: here
// made apart by hand)
list($s4, $t4) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'private, its version kept'), jf_bytes(2000, 'kp7n'), null, array('RETAIN_UNTIL' => '2026-12-18'));
$tv4 = jf_file(array('OWNER_KIND' => 'note_version', 'RETAIN_UNTIL' => '2031-01-01'), jf_bytes(1900, 'kp7n0'));
$DB->x('UPDATE PENUMBRA_FILES SET VERSION_OF = ?, VERSION_NO = 2 WHERE ID = ?', array($tv4, $t4));
$DB->x("UPDATE PENUMBRA_FILES SET HOLD_AT = '2026-12-18 08:00:00.000000', HOLD_BY = 'adm', HOLD_REASON = 'case' WHERE ID IN (?, ?)", array($t4, $tv4));
$rd = jf_del($s4);
$r = jf_hold(array('file_id' => $t4, 'hold' => 0));
A('KP-release-version-kept', $rd['j']['status'] === 'success' && $r['j']['status'] === 'success' && (int)$r['j']['private_deleted'] === 1 && jf_row('PENUMBRA_FILES', $t4) === null
    && jf_row('PENUMBRA_FILES', $tv4) !== null, jf_brief($rd) . jf_brief($r));
// a report's hold released: those kept by their keep periods are not said to go
jf_reset(true);
jf_file(array('DELETED_AT' => '2026-10-01 08:00:00.000000', 'DELETED_BY' => 'kim'), jf_bytes(1000, 'kp7k'));
jf_file(array('DELETED_AT' => '2026-10-01 08:00:00.000000', 'DELETED_BY' => 'kim', 'RETAIN_UNTIL' => '2031-01-01'), jf_bytes(1000, 'kp7l'));
jf_file(array('DELETED_AT' => '2026-10-01 08:00:00.000000', 'DELETED_BY' => 'kim', 'RETAIN_UNTIL' => '2031-01-02'), jf_bytes(1000, 'kp7m'));
jf_hold(array('all' => 1, 'hold' => 1, 'reason' => 'case'));
$r = jf_hold(array('all' => 1, 'hold' => 0));
A('KP-release-report', $r['j']['status'] === 'success' && (int)$r['j']['due'] === 1
    && strpos($r['j']['message'], 'A deleted file kept over 30 days goes at the next clean-up. 2 more stay in Deleted files to the end of their keep periods.') !== false, jf_brief($r));

// ---- KP8: the journal cleared, the report purged
jf_reset(true);
list($w1, $wf1) = jf_stored(array('NOTE_TEXT' => 'public keep'), jf_bytes(2000, 'kp8a'), null, array('RETAIN_UNTIL' => '2031-01-01'));
list($w2, $wf2) = jf_stored(array('NOTE_TEXT' => 'public none'), jf_bytes(2000, 'kp8b'));
list($w3, $wf3) = jf_stored(array('NOTE_TEXT' => 'private keep', 'IS_PRIVATE' => 1), jf_bytes(2000, 'kp8c'), null, array('RETAIN_UNTIL' => '2031-01-01'));
list($w4, $wf4) = jf_stored(array('NOTE_TEXT' => 'private over', 'IS_PRIVATE' => 1), jf_bytes(2000, 'kp8d'), null, array('RETAIN_UNTIL' => '2026-01-01'));
$r = jf_run('wipe_notes', 'adm', array('body' => array('report_id' => 'jj'), 'admin' => true));
$m3 = jf_row('PENUMBRA_FILES', $wf3); $c3 = $m3 ? json_decode((string)$m3['NOTE_COPY'], true) : null;
A('KP-clear-keeps', $r['j']['status'] === 'success' && jf_row('PENUMBRA_FILES', $wf1) !== null && jf_row('PENUMBRA_FILES', $wf1)['DELETED_AT'] !== null && jf_row('PENUMBRA_FILES', $wf2) === null
    && $m3 && $m3['DELETED_AT'] !== null && $c3 === array('private' => 1, 'ID' => $w3, 'deleted_as' => 'journal_clear') && jf_row('PENUMBRA_FILES', $wf4) === null
    && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0, jf_brief($r) . json_encode($c3));
$PD2 = str_replace("\r\n", "\n", file_get_contents($app . '/purge_report_data.php'));
$ok = preg_match('/pdd_delete\(\$oracleConn, ("DELETE FROM PENUMBRA_FILES.*?)\s*,\s*array\(\':id\' => \$rid\)/s', $PD2, $pm);
$psql = $ok ? eval('return ' . $pm[1] . ';') : '';
jf_reset(true);
$g1 = jf_file(array('RETAIN_UNTIL' => '2031-01-01'), jf_bytes(1000, 'kp8e')); $g2 = jf_file(array('RETAIN_UNTIL' => '2026-12-19'), jf_bytes(1000, 'kp8f'));
$g3 = jf_file(array('RETAIN_UNTIL' => '2026-12-18'), jf_bytes(1000, 'kp8g')); $g4 = jf_file(array(), jf_bytes(1000, 'kp8h'));
$s = oci_parse('oci', $psql); $idv = 100; oci_bind_by_name($s, ':id', $idv); $ran = oci_execute($s);
A('KP-purge-report-keeps', $ok && $ran && jf_row('PENUMBRA_FILES', $g1) !== null && jf_row('PENUMBRA_FILES', $g2) !== null && jf_row('PENUMBRA_FILES', $g3) === null
    && jf_row('PENUMBRA_FILES', $g4) === null, $ok ? $psql . ' ' . $s->err : 'statement not found');
jf_reset(true);
$g1 = jf_file(array('RETAIN_UNTIL' => '2031-01-01'), jf_bytes(1000, 'kp8i')); $g2 = jf_file(array('RETAIN_UNTIL' => '2026-12-18'), jf_bytes(1000, 'kp8j'));
$g3 = jf_file(array('HOLD_AT' => '2026-12-18 08:00:00.000000', 'RETAIN_UNTIL' => '2026-12-18'), jf_bytes(1000, 'kp8k'));
if (!function_exists('purgeKeeps')) { $pk = jf_lift($CL, 'function purgeKeeps(', true); if ($pk !== '') eval($pk); }   // (fsweep) this section run by itself (fast_mutants.py): section K lifts it else
$cut = function_exists('purgeKeeps') ? $DB->x($DB->translate('DELETE FROM PENUMBRA_FILES WHERE REPORT_ID = ?' . purgeKeeps('PENUMBRA_FILES'))[0], array(100)) : -1;
A('KP-purge-cli-keeps', $cut === 1 && jf_row('PENUMBRA_FILES', $g1) !== null && jf_row('PENUMBRA_FILES', $g2) === null && jf_row('PENUMBRA_FILES', $g3) !== null
    && substr_count($CL, 'RETAIN_UNTIL >= TRUNC(SYSDATE)') === 1 && strpos($CL, 'within their keep period') !== false);

// ---- KP9: the clean-up job counts the files their keep periods keep
jf_reset(true);
$OLD = '2026-11-10 08:00:00.000000';
$j1 = jf_file(array('DELETED_AT' => $OLD, 'RETAIN_UNTIL' => '2027-06-01'), jf_bytes(1000, 'kp9a'));
$j2 = jf_file(array('DELETED_AT' => $OLD, 'RETAIN_UNTIL' => '2026-12-19'), jf_bytes(1000, 'kp9b'));
$j3 = jf_file(array('DELETED_AT' => $OLD, 'RETAIN_UNTIL' => '2026-12-18'), jf_bytes(1000, 'kp9c'));
$j4 = jf_file(array('DELETED_AT' => $OLD, 'RETAIN_UNTIL' => '2027-06-01', 'HOLD_AT' => '2026-12-01 08:00:00.000000', 'HOLD_BY' => 'adm'), jf_bytes(1000, 'kp9d'));
$j5 = jf_file(array('DELETED_AT' => $OLD, 'VERSION_OF' => null, 'OWNER_KIND' => 'note_version', 'RETAIN_UNTIL' => '2027-06-01'), jf_bytes(1000, 'kp9e'));
for ($i = 0; $i < 6; $i++) jf_file(array(), jf_bytes(500, 'kp9live' . $i));
$r = jf_job();
A('KP-job-kept', $r['code'] === 0 && $r['stats']['deleted'] === 1 && $r['stats']['kept_past'] === 3 && $r['stats']['held_past'] === 1 && jf_row('PENUMBRA_FILES', $j3) === null
    && jf_row('PENUMBRA_FILES', $j1) !== null && jf_row('PENUMBRA_FILES', $j2) !== null && jf_row('PENUMBRA_FILES', $j5) !== null
    && (bool)preg_grep('/1 more kept on hold, 3 more kept by their keep period \(deleted before/', $r['log']), json_encode(array($r['stats'], $r['log'])));

// ---- KP10: the expiry email says, once, when a keep period is over
A('KP-x-due', files_keep_due('2026-12-18', '2026-12-19', null) === true && files_keep_due('2026-12-19', '2026-12-19', null) === false
    && files_keep_due('2026-11-19', '2026-12-19', null) === true && files_keep_due('2026-11-18', '2026-12-19', null) === false
    && files_keep_due('2026-12-18', '2026-12-19', array('k' => '2026-12-18', 't' => '2026-12-19')) === false
    && files_keep_due('2026-12-18', '2026-12-19', array('k' => '2026-12-10', 't' => '2026-12-11')) === true
    && files_keep_due($FV, '2026-12-19', null) === false && files_keep_due('bad', '2026-12-19', null) === false && files_keep_due(null, '2026-12-19', null) === false);
list($xs, $xh) = files_expiry_mail(array('TITLE' => 'Journal test', 'SHORT_ID' => 'jj'), array(array('name' => 'old<1>.pdf', 'type' => 'Cert', 'group' => 'HR', 'exp' => '2026-12-18', 'mark' => 'k')),
    '2026-12-19', 'https://x.test/', 'Kim');
A('KP-x-mail-keep', $xs === 'A journal file\'s keep period is over: Journal test (Penumbra)' && strpos($xh, 'Keep period ended') !== false && strpos($xh, 'Kept until') !== false
    && strpos($xh, 'Dec 18, 2026 (1 day ago)') !== false && strpos($xh, 'old&lt;1&gt;.pdf') !== false && strpos($xh, 'HR / Cert') !== false
    && strpos($xh, 'Hi Kim, a file in the journal of') !== false && strpos($xh, 'reached the end of its keep period. Nothing is deleted') !== false
    && strpos($xh, 'A file whose keep period is over is told of once.') !== false && strpos($xh, 'told of twice') === false && strpos($xh, '>Files<') === false, $xs . ' | ' . substr(strip_tags($xh), 0, 400));
list($xs, $xh) = files_expiry_mail(array('TITLE' => 'Journal test', 'SHORT_ID' => 'jj'), array(array('name' => 'a.pdf', 'type' => '', 'group' => '', 'exp' => '2027-01-10', 'mark' => 'm30'),
    array('name' => 'k1.pdf', 'type' => '', 'group' => '', 'exp' => '2026-12-01', 'mark' => 'k'), array('name' => 'k2.pdf', 'type' => '', 'group' => '', 'exp' => '2026-12-10', 'mark' => 'k')),
    '2026-12-19', 'https://x.test/', '');
A('KP-x-mail-both', $xs === 'A journal file expires soon; 2 journal files\' keep periods are over: Journal test (Penumbra)'
    && strpos($xh, 'expires within 30 days. And 2 files reached the end of their keep period. Nothing is deleted') !== false
    && strpos($xh, 'told of twice') !== false && strpos($xh, 'A file whose keep period is over is told of once.') !== false
    && strpos($xh, 'Keep period ended') > strpos($xh, 'a.pdf') && strpos($xh, 'k1.pdf') < strpos($xh, 'k2.pdf'), $xs . ' | ' . substr(strip_tags($xh), 0, 400));
list($xs, $xh) = files_expiry_mail(array('TITLE' => 'Journal test', 'SHORT_ID' => 'jj'), array(array('name' => 'a.pdf', 'type' => '', 'group' => '', 'exp' => '2027-01-10', 'mark' => 'm30')),
    '2026-12-19', 'https://x.test/', '');
A('KP-x-mail-none', $xs === 'A journal file expires soon: Journal test (Penumbra)' && stripos($xh, 'keep period') === false && strpos($xh, 'Kept until') === false, $xs);
$r = jx_setup(array('kim', 'lee'));
$kx = array();
foreach (array('K1' => '2026-12-18', 'K2' => '2026-12-19', 'K3' => '2026-11-10') as $k => $ru) {
    list($nid, $kx[$k]) = jf_stored(array('NOTE_TEXT' => 'keep ' . $k), $SMALL, null, array('FILE_NAME' => 'keep-' . $k . '.pdf', 'RETAIN_UNTIL' => $ru));
}
$kx['K4'] = jf_file(array('FILE_NAME' => 'keep-K4.pdf', 'RETAIN_UNTIL' => '2026-12-01', 'DELETED_AT' => '2026-12-10 08:00:00.000000'), $SMALL);
list($nid, $kx['K5']) = jf_stored(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'kim private keep'), $SMALL, null, array('FILE_NAME' => 'keep-K5.pdf', 'RETAIN_UNTIL' => '2026-12-10'));
list($nid, $kx['E1']) = jf_stored(array('NOTE_TEXT' => 'expiring'), $SMALL, null, array('FILE_NAME' => 'cert-E1.pdf', 'EXPIRES_ON' => '2027-01-10'));
$r = jx_run(array('today' => '2026-12-19'));
$mk = jx_mail_to($r, 'kim@ncsu.edu'); $ml = jx_mail_to($r, 'lee@ncsu.edu'); $told = jx_told();
A('KP-x-run', $r['code'] === 0 && $r['to'] === array('kim@ncsu.edu', 'lee@ncsu.edu') && $r['stats']['kfiles'] === 2 && $r['stats']['files'] === 1 && $r['stats']['due'] === 3
    && $mk && $mk['subject'] === 'A journal file expires soon; 2 journal files\' keep periods are over: Journal test (Penumbra)' && strpos($mk['html'], 'keep-K1.pdf') !== false
    && strpos($mk['html'], 'keep-K5.pdf') !== false && strpos($mk['html'], 'keep-K2') === false && strpos($mk['html'], 'keep-K3') === false && strpos($mk['html'], 'keep-K4') === false
    && $ml && strpos($ml['html'], 'keep-K5') === false && $ml['subject'] === 'A journal file expires soon; a journal file\'s keep period is over: Journal test (Penumbra)'
    && (bool)preg_grep('/^1 journal file\(s\) expire between .*, 2 came to the end of their keep period since 2026-11-19; 3 reached a notice by 2026-12-19/', $r['log']),
    json_encode(array($r['stats'], $r['to'], $mk ? $mk['subject'] : null, $ml ? $ml['subject'] : null, $r['log'])));
A('KP-x-record', is_array($told) && $told['k' . $kx['K1']] === array('k' => '2026-12-18', 't' => '2026-12-19') && $told['k' . $kx['K5']] === array('k' => '2026-12-10', 't' => '2026-12-19')
    && $told[(string)$kx['E1']] === array('e' => '2027-01-10', 'm30' => '2026-12-19') && !isset($told['k' . $kx['K2']]) && count($told) === 4
    && !preg_grep('/keep-K/', $r['log']), json_encode($told));
// the next day: only the file whose last day was yesterday (its keep-until date) - the others were told
$r = jx_run(array('today' => '2026-12-20'));
$mk = jx_mail_to($r, 'kim@ncsu.edu');
A('KP-x-once', $r['code'] === 0 && jv_n($r['mail'] ?? null) === 2 && $r['stats']['kfiles'] === 3 && $mk && strpos($mk['html'], 'keep-K2.pdf') !== false
    && strpos($mk['html'], 'keep-K1') === false && strpos($mk['html'], 'keep-K5') === false && strpos($mk['html'], 'cert-E1') === false
    && $mk['subject'] === 'A journal file\'s keep period is over: Journal test (Penumbra)', json_encode(array($r['stats'], $r['log'])));
$r = jx_run(array('today' => '2026-12-21'));
A('KP-x-told-once', $r['code'] === 0 && $r['mail'] === array(), json_encode($r['log']));
// a new keep-until date, over again: told again
$DB->x("UPDATE PENUMBRA_FILES SET RETAIN_UNTIL = '2026-12-21' WHERE ID = ?", array($kx['K1']));
$r = jx_run(array('today' => '2026-12-22'));
$mk = jx_mail_to($r, 'kim@ncsu.edu');
A('KP-x-new-date-told', $r['code'] === 0 && jv_n($r['mail'] ?? null) === 2 && $mk && strpos($mk['html'], 'keep-K1.pdf') !== false && strpos($mk['html'], 'keep-K2') === false
    && strpos($mk['html'], 'keep-K5') === false && $mk['subject'] === 'A journal file\'s keep period is over: Journal test (Penumbra)'
    && jx_told()['k' . $kx['K1']] === array('k' => '2026-12-21', 't' => '2026-12-22'), json_encode(array($r['log'], jx_told())));
list($nid, $kx['E2']) = jf_stored(array('NOTE_TEXT' => 'expiring later'), $SMALL, null, array('FILE_NAME' => 'cert-E2.pdf', 'EXPIRES_ON' => '2027-04-20'));
$r = jx_run(array('today' => '2027-04-01'));
$told = jx_told(); $keys = array_map('strval', array_keys((array)$told)); sort($keys);
$want = array((string)$kx['E2'], '_day'); sort($want);
A('KP-x-pruned', $r['code'] === 0 && jv_n($r['mail'] ?? null) === 2 && $keys === $want, json_encode($told));


// ---- KP11: (2026-12-20, delwords) a note's file brings its keep-until date to the page - on the list's notes, the row
// notes and one row's (ATTACH_KEEP) - for the delete question's words; a private thread's never to an outsider
jf_reset(true);
$DB->db->createFunction('UNISTR', function ($s) { return preg_replace_callback('/\\\\([0-9A-Fa-f]{4})/', function ($m) { return html_entity_decode('&#x' . $m[1] . ';', ENT_QUOTES, 'UTF-8'); }, (string)$s); }, 1);
foreach (array('journalNotesKeep', 'journalRowNotesWhere') as $fn) { $code = jf_lift($MJ, "function $fn(", true); if ($code !== '' && !function_exists($fn)) eval($code); }
if (!function_exists('journalRowNotesVersion')) { function journalRowNotesVersion($rid, $uid = null) { return 'v1'; } }
if (!function_exists('journalParkedNotesVisible')) { function journalParkedNotesVisible($rid, $uid) { return array(); } }
$BODIES['list'] = jf_lift($MJ, "if (\$action === 'list') {", false);
$BODIES['row_notes'] = jf_lift($MJ, "if (\$action === 'row_notes') {", false);
$BODIES['row_notes_one'] = jf_lift($MJ, "if (\$action === 'row_notes_one') {", false);
function kp_list($u) { $r = jf_run('list', $u, array('get' => array('report_id' => 'jj'), 'method' => 'GET')); $by = array(); foreach ((array)($r['j']['data'] ?? array()) as $n) $by[(int)$n['ID']] = $n; return array($r, $by); }
function kp_rows($u) { return jf_run('row_notes', $u, array('get' => array('report_id' => 'jj'), 'method' => 'GET')); }
function kp_one($u, $kind, $key) {
    $r = jf_run('row_notes_one', $u, array('get' => array('report_id' => 'jj', 'kind' => $kind, 'row_key' => $key), 'method' => 'GET'));
    $by = array(); foreach ((array)($r['j']['notes'] ?? array()) as $n) $by[(int)$n['ID']] = $n; return array($r, $by);
}
function kp_kk($n) { return (is_array($n) && array_key_exists('ATTACH_KEEP', $n)) ? $n['ATTACH_KEEP'] : 'none'; }
list($a1, $af1) = jf_stored(array('NOTE_TEXT' => 'dated'), jf_bytes(2000, 'kp11a'), null, array('RETAIN_UNTIL' => '2031-03-01'));
list($a2, $af2) = jf_stored(array('NOTE_TEXT' => 'for good'), jf_bytes(2000, 'kp11b'), null, array('RETAIN_UNTIL' => $FV));
list($a3, $af3) = jf_stored(array('NOTE_TEXT' => 'undated'), jf_bytes(2000, 'kp11c'));
$a4 = jf_note(array('NOTE_TEXT' => 'no file'));
list($a5, $af5) = jf_stored(array('NOTE_TEXT' => 'private dated', 'IS_PRIVATE' => 1, 'CREATED_BY' => 'zed'), jf_bytes(2000, 'kp11e'), null, array('RETAIN_UNTIL' => '2032-04-04'));
list($b1, $bf1) = jf_stored(array('NOTE_TEXT' => 'row dated', 'SCOPE' => 'row', 'ROW_KEY' => 'k1'), jf_bytes(2000, 'kp11f'), null, array('RETAIN_UNTIL' => '2030-05-05'));
$b2 = jf_note(array('NOTE_TEXT' => 'row reply', 'SCOPE' => 'row', 'ROW_KEY' => 'k1', 'PARENT_ID' => $b1));
list($b3, $bf3) = jf_stored(array('NOTE_TEXT' => 'pivot dated', 'SCOPE' => 'pivot', 'ROW_KEY' => 'p1'), jf_bytes(2000, 'kp11g'), null, array('RETAIN_UNTIL' => '2029-06-06'));
list($b4, $bf4) = jf_stored(array('NOTE_TEXT' => 'row private', 'SCOPE' => 'row', 'ROW_KEY' => 'k2', 'IS_PRIVATE' => 1, 'CREATED_BY' => 'zed'), jf_bytes(2000, 'kp11h'), null, array('RETAIN_UNTIL' => '2033-07-07'));
list($b5, $bf5) = jf_stored(array('NOTE_TEXT' => 'chart dated', 'SCOPE' => 'chart', 'ROW_KEY' => 'c1'), jf_bytes(2000, 'kp11i'), null, array('RETAIN_UNTIL' => '2028-08-08'));
list($r, $by) = kp_list('kim');
A('KP-list-keep', ($r['j']['status'] ?? '') === 'success' && kp_kk($by[$a1] ?? null) === '2031-03-01' && kp_kk($by[$a2] ?? null) === $FV
    && isset($by[$a3]) && kp_kk($by[$a3]) === 'none' && isset($by[$a4]) && kp_kk($by[$a4]) === 'none' && kp_kk($by[$b1] ?? null) === '2030-05-05'
    && kp_kk($by[$b3] ?? null) === '2029-06-06', jf_brief($r));
A('KP-list-keep-private', isset($by[$a1]) && !isset($by[$a5]) && !isset($by[$b4]) && strpos($r['out'], '2032-04-04') === false && strpos($r['out'], '2033-07-07') === false, jf_brief($r));
list($r, $by) = kp_list('zed');
A('KP-list-keep-own-private', kp_kk($by[$a5] ?? null) === '2032-04-04' && kp_kk($by[$b4] ?? null) === '2033-07-07', jf_brief($r));
$r = kp_rows('kim'); $j = is_array($r['j']) ? $r['j'] : array();
$k1 = array(); foreach ((array)($j['notes']['k1'] ?? array()) as $n) $k1[(int)$n['ID']] = $n;
A('KP-rownotes-keep', ($j['status'] ?? '') === 'success' && kp_kk($k1[$b1] ?? null) === '2030-05-05' && isset($k1[$b2]) && kp_kk($k1[$b2]) === 'none'
    && kp_kk($j['pivot_notes']['p1'][0] ?? null) === '2029-06-06' && kp_kk($j['chart_notes']['c1'][0] ?? null) === '2028-08-08', jf_brief($r));
A('KP-rownotes-keep-private', ($j['status'] ?? '') === 'success' && !isset($j['notes']['k2']) && strpos($r['out'], '2033-07-07') === false, jf_brief($r));
list($r, $by) = kp_one('kim', 'row', 'k1');
A('KP-rowone-keep', ($r['j']['status'] ?? '') === 'success' && kp_kk($by[$b1] ?? null) === '2030-05-05' && isset($by[$b2]) && kp_kk($by[$b2]) === 'none', jf_brief($r));
list($r, $by) = kp_one('kim', 'row', 'k2');
list($r2, $by2) = kp_one('zed', 'row', 'k2');
A('KP-rowone-keep-private', ($r['j']['status'] ?? '') === 'success' && !$by && strpos($r['out'], '2033-07-07') === false && kp_kk($by2[$b4] ?? null) === '2033-07-07', jf_brief($r) . jf_brief($r2));
list($r, $by) = kp_one('kim', 'pivot', 'p1');
A('KP-rowone-keep-pivot', kp_kk($by[$b3] ?? null) === '2029-06-06', jf_brief($r));
// read again each time: a date moved, a date taken off
$DB->x('UPDATE PENUMBRA_FILES SET RETAIN_UNTIL = ? WHERE ID = ?', array('2035-01-02', $bf1));
list($r, $by) = kp_one('kim', 'row', 'k1');
$r2 = kp_rows('kim');
A('KP-keep-moved', kp_kk($by[$b1] ?? null) === '2035-01-02' && kp_kk($r2['j']['notes']['k1'][0] ?? null) === '2035-01-02', jf_brief($r));
$DB->x('UPDATE PENUMBRA_FILES SET RETAIN_UNTIL = NULL WHERE ID = ?', array($bf1));
list($r, $by) = kp_one('kim', 'row', 'k1');
A('KP-keep-cleared', isset($by[$b1]) && kp_kk($by[$b1]) === 'none', jf_brief($r));
// the read refused: the notes still go, without the dates
$kpFail = function ($sql) { return stripos($sql, 'AS K FROM PENUMBRA_JOURNAL j JOIN PENUMBRA_FILES f') !== false; };
$DB->fail = $kpFail; list($r, $by) = kp_list('kim');
$DB->fail = $kpFail; $r2 = kp_rows('kim');
$DB->fail = $kpFail; list($r3, $by3) = kp_one('kim', 'pivot', 'p1');
A('KP-keep-read-fails', ($r['j']['status'] ?? '') === 'success' && isset($by[$a1]) && strpos($r['out'], 'ATTACH_KEEP') === false
    && ($r2['j']['status'] ?? '') === 'success' && isset($r2['j']['pivot_notes']['p1']) && strpos($r2['out'], 'ATTACH_KEEP') === false
    && ($r3['j']['status'] ?? '') === 'success' && isset($by3[$b3]) && strpos($r3['out'], 'ATTACH_KEEP') === false, jf_brief($r) . jf_brief($r2) . jf_brief($r3));
// before the store: none
jf_dict(false);
list($r, $by) = kp_list('kim'); $r2 = kp_rows('kim'); list($r3, $by3) = kp_one('kim', 'pivot', 'p1');
A('KP-keep-store-off', ($r['j']['status'] ?? '') === 'success' && isset($by[$a1]) && strpos($r['out'], 'ATTACH_KEEP') === false
    && ($r2['j']['status'] ?? '') === 'success' && strpos($r2['out'], 'ATTACH_KEEP') === false && isset($by3[$b3]) && strpos($r3['out'], 'ATTACH_KEEP') === false, jf_brief($r) . jf_brief($r2));
jf_dict(true);
// ============================================================================================ BG: files over 25 MB (jfbig)
// A file over JOURNAL_ATTACH_MAX_BYTES, to JOURNAL_ATTACH_BIG_MAX_BYTES, sent in pieces of JOURNAL_BIG_PIECE_BYTES
// (upload_start, upload_piece each in turn, upload_cancel) and named by the note's own request (add, file_version:
// attach_upload); written into the file store a megabyte at a time, no copy on its note; downloaded in parts (Range);
// left to the files_text job when a page's reading meets one. The real constants; a file of 9 MB (3 pieces) for most of
// it - the server takes pieces of any file - and one over 25 MB where that line is what is tested.
ini_set('memory_limit', '1024M');   // a few files of 9 and 25 MB held at once, here and in the stand-in
$stateHere = $STATE_HERE();   // (2026-12-23, fsweep) this section alone (fast_mutants.py) has it too
$BGB = jf_bytes(9 * 1048576 + 123457, 'bg');    // 2 pieces of 4 MB and one of 1.1 MB
$BGB2 = 'Z' . substr($BGB, 1);                  // another file, the same size
$BGP = JOURNAL_BIG_PIECE_BYTES;
$NP = (int)ceil(strlen($BGB) / $BGP);
$HUGE = substr(str_repeat("payroll ledger line ", 1400000), 0, 25 * 1048576 + 1000);   // over 25 MB: text, so the files_text job reads it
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
function bg_setdata($fid, $bytes) {   // a store row's bytes, changed under it
    $st = $GLOBALS['DB']->db->prepare('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?');
    $st->bindValue(1, $bytes, PDO::PARAM_LOB); $st->bindValue(2, (int)$fid, PDO::PARAM_INT); $st->execute();
}
function bg_cancel($tok, $user = 'kim') { return jf_run('upload_cancel', $user, array('body' => array('token' => $tok))); }

jf_reset(true);
$bgDir = journalBigDir();
foreach (bg_left() as $f) @unlink($bgDir . '/' . $f);
A('BG-dir', $bgDir !== '' && is_dir($bgDir) && strpos(str_replace('\\', '/', $bgDir), str_replace('\\', '/', $TMP)) === 0 && preg_match('/penumbra_uploads_[0-9a-f]{12}$/', $bgDir), $bgDir);

// ---- BG1 upload_start
$r = bg_start();
$tok = isset($r['j']['token']) ? (string)$r['j']['token'] : '';
$m = bg_meta($tok);
A('BG-start', ($r['j']['status'] ?? '') === 'success' && preg_match('/^[0-9a-f]{32}$/', $tok) && (int)$r['j']['piece_bytes'] === $BGP && (int)$r['j']['pieces'] === $NP && $NP === 3
    && (int)$r['j']['max_bytes'] === 100 * 1048576 && $m && $m['user'] === 'kim' && (int)$m['report_id'] === 100 && (int)$m['size'] === strlen($BGB) && (int)$m['pieces'] === $NP
    && (int)$m['next'] === 0 && $m['name'] === 'big.pdf' && $m['shas'] === array() && bg_part_size($tok) === 0, jf_brief($r));
$bad = array();
foreach (array('empty' => array(array('size' => 0), 400, 'The file is empty.'),
               'too-big' => array(array('size' => 100 * 1048576 + 1), 400, 'The file is too large (max 100 MB).'),
               'size-text' => array(array('size' => '12MB'), 400, 'The file is empty.'),
               'no-name' => array(array('name' => '  '), 400, 'The file has no name.'),
               'no-report' => array(array('report_id' => ''), 400, 'report_id is required.')) as $k => $c) {
    $x = bg_start('kim', $c[0]);
    if ($x['code'] !== $c[1] || ($x['j']['message'] ?? '') !== $c[2]) $bad[] = $k . ' ' . jf_brief($x);
}
$x = bg_start('kim', array(), array('method' => 'GET')); if ($x['code'] !== 405) $bad[] = 'get ' . jf_brief($x);
$GLOBALS['JF_NOVIEW'] = true; $x = bg_start(); $GLOBALS['JF_NOVIEW'] = false; if ($x['code'] !== 403) $bad[] = 'noview ' . jf_brief($x);
$GLOBALS['JF_JOFF'] = true; $x = bg_start(); $GLOBALS['JF_JOFF'] = false; if ($x['code'] !== 403) $bad[] = 'joff ' . jf_brief($x);
jf_dict(false); $x = bg_start(); jf_dict(true); if ($x['code'] !== 400 || ($x['j']['code'] ?? '') !== 'upload') $bad[] = 'store-off ' . jf_brief($x);
A('BG-start-refused', !$bad && count(bg_left()) === 2, implode(' | ', $bad) . ' left ' . json_encode(bg_left()));
// (2026-12-23, fsweep) a new note's file on a report that takes no more notes: refused before its first byte, in the words of the note's own
// request. A private note does not count toward the report's cap, nor is it stopped by it; a version's file, and one of a page from before this, is not asked
$fbAsk = function ($w) { $r = bg_start('kim', array('name' => 'full.pdf') + ($w === null ? array() : array('note' => $w))); if (!empty($r['j']['token'])) { bg_cancel($r['j']['token']); return 'begun'; } return $r['code'] . ' ' . ($r['j']['code'] ?? '') . ' ' . ($r['j']['message'] ?? ''); };
$GLOBALS['JF_CAP'] = 1; jf_note(array('NOTE_TEXT' => 'a private one', 'IS_PRIVATE' => 1)); $x = array($fbAsk('open'));
jf_note(array('NOTE_TEXT' => 'fills the cap')); array_push($x, $fbAsk('open'), $fbAsk('private'), $fbAsk(null), $fbAsk('version')); $GLOBALS['JF_CAP'] = 1000;
$GLOBALS['JF_ACAP'] = 'Your share is full.'; array_push($x, $fbAsk('open'), $fbAsk('private'), $fbAsk(null)); $GLOBALS['JF_ACAP'] = null;
$GLOBALS['JF_PCAP'] = 'Your private notes are full.'; array_push($x, $fbAsk('open'), $fbAsk('private')); $GLOBALS['JF_PCAP'] = null;
$DB->x("DELETE FROM PENUMBRA_JOURNAL WHERE NOTE_TEXT IN ('a private one', 'fills the cap')");
A('FS-start-full', $x === array('begun', '400 cap This report has reached the maximum of 1 journal notes. Delete old notes first.', 'begun', 'begun', 'begun',
    '400 cap Your share is full.', '400 cap Your share is full.', 'begun', 'begun', '400 cap Your private notes are full.') && count(bg_left()) === 2 && bg_meta($tok) !== null, json_encode(array($x, bg_left())));
// three in progress at once, a person: a fourth refused; another person's still taken. (2026-12-23, fsweep) Four files, not one four
// times: the same file begun again, no piece of it here yet, takes the place of its first try
$t2 = (string)(bg_start('kim', array('name' => 'big 2.pdf'))['j']['token'] ?? ''); $t3 = (string)(bg_start('kim', array('name' => 'big 3.pdf'))['j']['token'] ?? '');
$x = bg_start('kim', array('name' => 'big 4.pdf')); $y = bg_start('lee'); $tLee = (string)($y['j']['token'] ?? '');
A('BG-start-per-person', $x['code'] === 429 && ($x['j']['code'] ?? '') === 'busy' && strpos($x['j']['message'] ?? '', '15 minutes') !== false
    && ($y['j']['status'] ?? '') === 'success' && $t2 !== '' && $t3 !== '', jf_brief($x) . jf_brief($y));
// one 15 minutes without a piece: dropped by the next start, and a piece's file with no meta beside it once as old; a new one kept
touch($bgDir . '/' . $t3 . '.json', time() - 16 * 60);
$orphan = $bgDir . '/' . str_repeat('a', 32) . '.part'; file_put_contents($orphan, 'x'); touch($orphan, time() - 16 * 60);
$fresh = $bgDir . '/' . str_repeat('b', 32) . '.part'; file_put_contents($fresh, 'x');   // begun this moment: its meta not written yet
$x = bg_start();   // kim's third again
clearstatcache();
A('BG-start-sweep', ($x['j']['status'] ?? '') === 'success' && bg_meta($t3) === null && bg_part_size($t3) === -1 && !is_file($orphan) && is_file($fresh) && bg_meta($tok) !== null,
    jf_brief($x) . json_encode(bg_left()));
@unlink($fresh);
$t4 = (string)($x['j']['token'] ?? '');
// every upload in progress together: at most JOURNAL_BIG_STAGE_MAX_BYTES
$gb = str_repeat('c', 32);
file_put_contents($bgDir . '/' . $gb . '.json', json_encode(array('v' => 1, 'user' => 'pat', 'report_id' => 100, 'name' => 'x', 'size' => JOURNAL_BIG_STAGE_MAX_BYTES - 1000, 'pieces' => 256, 'next' => 0, 'shas' => array())));
file_put_contents($bgDir . '/' . $gb . '.part', '');
$x = bg_start('sam');
$gbDrop = journalBigDrop($gb);
A('BG-start-all-full', $x['code'] === 503 && ($x['j']['code'] ?? '') === 'busy' && $gbDrop && bg_meta($gb) === null, jf_brief($x));
// a meta marked dropped that Windows kept (another request had it open): not counted, not used, gone at the next sweep
$dt = str_repeat('f', 32);
file_put_contents($bgDir . '/' . $dt . '.json', json_encode(array('v' => 1, 'user' => 'kim', 'report_id' => 100, 'name' => 'x', 'size' => 999, 'pieces' => 1, 'next' => 0, 'shas' => array(), 'dropped' => time())));
file_put_contents($bgDir . '/' . $dt . '.part', '');
$lst = journalBigList(false); $inList = isset($lst[$dt]);
$x = bg_piece($dt, 0, 'z');
journalBigList(true); clearstatcache();
A('BG-list-dropped', !$inList && $x['code'] === 404 && !is_file($bgDir . '/' . $dt . '.json'), json_encode(array($inList, $x['code'])) . json_encode(bg_left()));
@unlink($bgDir . '/' . $dt . '.part');

// (fhealth) A file another program holds open and will not let be deleted, as a scanner may: a PowerShell child opens it
// to read, sharing reading and writing but not deleting, says "held", and lets go when told. Windows refuses to delete
// the file until then. PHP's own handles always share deleting, so PHP itself cannot stand in for that program.
function jf_hold_open($path) {
    $win = str_replace('/', '\\', (string)$path);
    $ps = "\$f = [IO.File]::Open('" . str_replace("'", "''", $win) . "', 'Open', 'Read', 'ReadWrite'); [Console]::Out.WriteLine('held'); "
        . "[Console]::Out.Flush(); [void][Console]::In.ReadLine(); \$f.Close()";
    $pipes = array();
    $p = @proc_open(array('powershell.exe', '-NoProfile', '-NonInteractive', '-Command', $ps), array(0 => array('pipe', 'r'), 1 => array('pipe', 'w'), 2 => array('pipe', 'w')), $pipes);
    if (!is_resource($p)) return array('held' => false, 'p' => null, 'pipes' => array(), 'why' => 'PowerShell would not start');
    $line = trim((string)fgets($pipes[1]));
    if ($line === 'held') return array('held' => true, 'p' => $p, 'pipes' => $pipes, 'why' => '');
    $why = trim($line . ' ' . (string)stream_get_contents($pipes[2]));
    jf_let_go(array('p' => $p, 'pipes' => $pipes));
    return array('held' => false, 'p' => null, 'pipes' => array(), 'why' => 'not held: ' . substr(preg_replace('/\s+/', ' ', $why), 0, 300));
}
function jf_let_go($h) {
    if (empty($h['p'])) return;
    @fwrite($h['pipes'][0], "\n"); @fclose($h['pipes'][0]);
    @stream_get_contents($h['pipes'][1]); @fclose($h['pipes'][1]); @fclose($h['pipes'][2]);
    proc_close($h['p']);
}
// (bigdir) A folder this account may not list - as C:\Windows\Temp to the web account - or not open, as the backup folder to
// it: an icacls deny of its listing ('(RD)'), with SYNCHRONIZE ('(RD,S)') to stop its opening, taken off by jf_undeny (and
// at the end, should a check stop between the two). Never the rights to read or change the folder's own rights (RC, WDAC,
// WO - nor F or M, which hold them): in a folder whose rights grant OWNER RIGHTS, as Python 3.13's mkdtemp makes, its
// owner could not take such a deny off again. Only the rights named below are denied.
function jf_who() { return getenv('USERDOMAIN') . '\\' . getenv('USERNAME'); }
function jf_icacls(array $args) {
    $pipes = array();
    $p = @proc_open(array_merge(array('icacls'), $args), array(1 => array('pipe', 'w'), 2 => array('pipe', 'w')), $pipes);
    if (!is_resource($p)) return false;
    stream_get_contents($pipes[1]); stream_get_contents($pipes[2]); fclose($pipes[1]); fclose($pipes[2]);
    return proc_close($p) === 0;
}
function jf_deny($dir, $rights = '(RD)') {
    if (!preg_match('/^\((?:RD|S|X|RA|REA)(?:,(?:RD|S|X|RA|REA))*\)$/D', (string)$rights)) return false;
    $ok = jf_icacls(array(str_replace('/', '\\', (string)$dir), '/deny', jf_who() . ':' . $rights));
    if ($ok) $GLOBALS['JF_DENIED'][(string)$dir] = true;
    clearstatcache(true);   // and the paths PHP has worked out: one kept from before would list it still
    return $ok;
}
function jf_undeny($dir) {
    $ok = jf_icacls(array(str_replace('/', '\\', (string)$dir), '/remove:d', jf_who()));
    if ($ok) unset($GLOBALS['JF_DENIED'][(string)$dir]);
    clearstatcache(true);
    return $ok;
}
$GLOBALS['JF_DENIED'] = array();
register_shutdown_function(function () { foreach (array_keys($GLOBALS['JF_DENIED']) as $d) jf_undeny($d); });
// a meta another program holds open (a scanner, say): journalBigDrop marks it dropped before anything goes, so the one
// Windows keeps reads as gone - not listed, its token refused - and the next sweep, once it is let go, takes it
$ht = str_repeat('e', 32);
file_put_contents($bgDir . '/' . $ht . '.json', json_encode(array('v' => 1, 'user' => 'kim', 'report_id' => 100, 'name' => 'x', 'size' => 999, 'pieces' => 1, 'next' => 0, 'shas' => array())));
file_put_contents($bgDir . '/' . $ht . '.part', '');
$hh = jf_hold_open($bgDir . '/' . $ht . '.json');
$hDrop = journalBigDrop($ht);
$hm = bg_meta($ht);
$lst = journalBigList(false); $hInList = isset($lst[$ht]);
$hx = bg_piece($ht, 0, 'z');
jf_let_go($hh);
journalBigList(true); clearstatcache();
A('BG-drop-held', $hh['held'] && $hDrop && is_array($hm) && !empty($hm['dropped']) && !$hInList && $hx['code'] === 404 && bg_meta($ht) === null && bg_part_size($ht) === -1,
    json_encode(array($hh['held'] ? 'held' : $hh['why'], $hDrop, $hm, $hInList, $hx['code'])) . json_encode(bg_left()));
@unlink($bgDir . '/' . $ht . '.json'); @unlink($bgDir . '/' . $ht . '.part');

// (bigdir) with no journal_upload_dir set, the maintenance state folder's - not the system's temp folder, where the web
// account may make files but not list them
$bgUd = $GLOBALS['config']['journal_upload_dir']; $bgSd = $GLOBALS['config']['maintenance_state_dir'];
$bgS2 = $TMP . DIRECTORY_SEPARATOR . 'bgstate2'; @mkdir($bgS2);
unset($GLOBALS['config']['journal_upload_dir']); $GLOBALS['config']['maintenance_state_dir'] = $bgS2;
$bgDef = journalBigDir();
$GLOBALS['config']['journal_upload_dir'] = $bgUd; $GLOBALS['config']['maintenance_state_dir'] = $bgSd;
A('BG-dir-default', strpos($bgDef, str_replace('\\', '/', $bgS2) . '/penumbra_uploads_') === 0 && preg_match('/penumbra_uploads_[0-9a-f]{12}$/', $bgDef) && is_dir($bgDef), $bgDef);
if ($bgDef !== '') @rmdir($bgDef);   // made by this check (or a mutant's, somewhere else): empty, taken away
@rmdir($bgS2);
// (bigdir) a folder that can't be listed - the one above it may not be, as C:\Windows\Temp may not be by the web account:
// PHP works out a folder's whole path before listing it, so this one can't be listed, though files may still be made in
// it. With no upload counted no limit would be kept: none begun (503, the log says why) until it can be listed
$bgNl = $TMP . DIRECTORY_SEPARATOR . 'bgnolist'; @mkdir($bgNl);
$GLOBALS['config']['journal_upload_dir'] = $bgNl;
$bgNlDir = journalBigDir();
$bgDeny = jf_deny($bgNl);
$bgNlList = journalBigList(true);
$nx = bg_start();
$bgLogNew = implode("\n", (array)$GLOBALS['LOGS']);   // its error_log lines (jf_log; each jf_run starts them afresh)
$bgNlMade = @file_put_contents($bgNlDir . '/' . str_repeat('8', 32) . '.part', 'x') === 1;   // making a file there still works: only listing fails
$bgAllow = jf_undeny($bgNl);
$ny = bg_start();
$nyTok = (string)($ny['j']['token'] ?? '');
$nyList = journalBigList(false);
A('BG-list-unlisted', $bgDeny && $bgAllow && $bgNlMade && $bgNlList === null && $nx['code'] === 503 && ($nx['j']['status'] ?? '') === 'error'
    && ($nx['j']['message'] ?? '') === 'The server cannot take a large file just now. Try again later, or send a file of 25 MB or less.'
    && strpos($bgLogNew, '[PENUMBRA JOURNAL] upload_start: the folder for files sent in pieces could not be listed') !== false
    && ($ny['j']['status'] ?? '') === 'success' && is_array($nyList) && isset($nyList[$nyTok]), jf_brief($nx) . jf_brief($ny) . ' log ' . substr($bgLogNew, 0, 200));
if ($nyTok !== '') journalBigDrop($nyTok);
foreach ((array)@scandir($bgNlDir) as $f) { if ($f !== '.' && $f !== '..') @unlink($bgNlDir . '/' . $f); }
@rmdir($bgNlDir); @rmdir($bgNl);
$GLOBALS['config']['journal_upload_dir'] = $bgUd;

// ---- BG2 upload_cancel: the caller's dropped; another person's left alone
$x = bg_cancel($t2, 'lee'); $still = bg_meta($t2) !== null;
$y = bg_cancel($t2); $z = bg_cancel('nonsense');
A('BG-cancel', ($x['j']['status'] ?? '') === 'success' && $still && ($y['j']['status'] ?? '') === 'success' && bg_meta($t2) === null && bg_part_size($t2) === -1
    && ($z['j']['status'] ?? '') === 'success', jf_brief($x) . json_encode(bg_left()));
bg_cancel($t4); bg_cancel($tLee, 'lee');
$x = jf_run('upload_cancel', 'kim', array('body' => array('token' => $t4), 'method' => 'GET'));
A('BG-cancel-post-only', $x['code'] === 405 && bg_meta($t4) === null && bg_meta($tLee) === null, jf_brief($x));

// ---- BG3 upload_piece: each in turn, checked as it arrives
$pc = function ($i) use ($BGB, $BGP) { return substr($BGB, $i * $BGP, $BGP); };
$x = bg_piece($tok, 1, $pc(1));
A('BG-piece-order', $x['code'] === 409 && ($x['j']['code'] ?? '') === 'order' && (int)bg_meta($tok)['next'] === 0 && bg_part_size($tok) === 0, jf_brief($x));
$x = bg_piece($tok, 0, $pc(0), 'kim', str_repeat('0', 64));
A('BG-piece-damaged', $x['code'] === 422 && ($x['j']['code'] ?? '') === 'damaged' && (int)bg_meta($tok)['next'] === 0 && bg_part_size($tok) === 0, jf_brief($x));
$x = bg_piece($tok, 0, substr($pc(0), 0, -1));
A('BG-piece-short', $x['code'] === 422 && ($x['j']['code'] ?? '') === 'damaged' && bg_part_size($tok) === 0, jf_brief($x));
$p = $TMP . DIRECTORY_SEPARATOR . 'cut.bin'; file_put_contents($p, $pc(0));
$x = jf_run('upload_piece', 'kim', array('post' => array('token' => $tok, 'index' => '0', 'sha256' => hash('sha256', $pc(0))),
    'files' => array('piece' => array('name' => 'piece', 'type' => 'application/octet-stream', 'tmp_name' => $p, 'error' => UPLOAD_ERR_PARTIAL, 'size' => 10))));
@unlink($p);
A('BG-piece-cut', $x['code'] === 422 && ($x['j']['code'] ?? '') === 'damaged', jf_brief($x));
$x = bg_piece($tok, 0, $pc(0));
$m = bg_meta($tok);
A('BG-piece-in', ($x['j']['status'] ?? '') === 'success' && (int)$x['j']['next'] === 1 && empty($x['j']['done']) && (int)$m['next'] === 1 && $m['shas'][0] === hash('sha256', $pc(0))
    && bg_part_size($tok) === $BGP, jf_brief($x));
$x = bg_piece($tok, 0, $pc(0));   // its first answer lost on the way: the same bytes again
A('BG-piece-again-same', ($x['j']['status'] ?? '') === 'success' && !empty($x['j']['again']) && (int)bg_meta($tok)['next'] === 1 && bg_part_size($tok) === $BGP, jf_brief($x));
$x = bg_piece($tok, 0, $pc(1));
A('BG-piece-again-other', $x['code'] === 409 && ($x['j']['code'] ?? '') === 'order' && bg_part_size($tok) === $BGP, jf_brief($x));
$x = bg_piece($tok, $NP, $pc(0));
A('BG-piece-past-end', $x['code'] === 400 && ($x['j']['code'] ?? '') === 'order', jf_brief($x));
$x = bg_piece($tok, 1, $pc(1), 'lee'); $y = bg_piece('../../windows', 1, $pc(1)); $z = bg_piece($tok . 'a', 1, $pc(1));
A('BG-piece-not-theirs', $x['code'] === 404 && ($x['j']['code'] ?? '') === 'gone' && $y['code'] === 404 && $z['code'] === 404 && (int)bg_meta($tok)['next'] === 1,
    jf_brief($x) . jf_brief($y) . jf_brief($z));
$x = jf_run('upload_piece', 'kim', array('post' => array('token' => $tok, 'index' => 'one', 'sha256' => hash('sha256', 'x'))));
$y = jf_run('upload_piece', 'kim', array('post' => array('token' => $tok, 'index' => '1', 'sha256' => 'abc')));
$z = jf_run('upload_piece', 'kim', array('post' => array(), 'server' => array('CONTENT_LENGTH' => '99999999')));
$w = jf_run('upload_piece', 'kim', array('post' => array('token' => $tok, 'index' => '1', 'sha256' => hash('sha256', $pc(1))), 'method' => 'GET'));
A('BG-piece-malformed', $x['code'] === 400 && $y['code'] === 400 && $z['code'] === 413 && $w['code'] === 405 && !isset($_SERVER['CONTENT_LENGTH']), jf_brief($x) . jf_brief($y) . jf_brief($z));
for ($i = 1; $i < $NP; $i++) $x = bg_piece($tok, $i, $pc($i));
A('BG-pieces-all', ($x['j']['status'] ?? '') === 'success' && !empty($x['j']['done']) && (int)bg_meta($tok)['next'] === $NP && bg_part_size($tok) === strlen($BGB)
    && file_get_contents($bgDir . '/' . $tok . '.part') === $BGB, jf_brief($x));

// ---- BG4 add: put together, checked, into the file store a megabyte at a time, no copy on its note, its pieces dropped
$x = bg_add($tok, 'lee');   // another person's: as missing, and kim's still there to use
A('BG-add-not-theirs', $x['code'] === 404 && ($x['j']['code'] ?? '') === 'upload' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0 && bg_meta($tok) !== null
    && empty(bg_meta($tok)['taken']), jf_brief($x));
jf_flag_clear();
$GLOBALS['JF_KEEP'] = true;   // (nocopy) even with the switch on - to the end of BG5: one sent in pieces has the store's copy alone
$r = bg_add($tok);
$n = $DB->one('SELECT * FROM PENUMBRA_JOURNAL'); $f = $n ? jf_row('PENUMBRA_FILES', $n['ATTACH_FILE_ID']) : null;
A('BG-add', ($r['j']['status'] ?? '') === 'success' && !$r['thrown'] && !$r['left_open'], jf_brief($r));
A('BG-add-file-row', $f && $f['FILE_DATA'] === $BGB && (int)$f['FILE_SIZE'] === strlen($BGB) && $f['SHA256'] === hash('sha256', $BGB) && $f['FILE_NAME'] === 'big.pdf'
    && $f['MIME_TYPE'] === 'application/pdf' && $f['SOURCE'] === 'upload' && $f['CREATED_BY'] === 'kim' && $f['OWNER_KIND'] === 'note',
    $f ? json_encode(array_diff_key($f, array('FILE_DATA' => 1))) : 'no file row');
A('BG-add-no-copy', $n && $n['ATTACH_DATA'] === null && (int)$n['ATTACH_SIZE'] === strlen($BGB) && $n['ATTACH_SHA256'] === hash('sha256', $BGB) && $n['NOTE_TEXT'] === 'the big scan'
    && jf_keep(), $n ? json_encode(array_diff_key($n, array('ATTACH_DATA' => 1))) : 'no note');
$sz = $GLOBALS['JF_LOBWRITE_SIZES'];
A('BG-add-streamed', count($sz) === (int)ceil(strlen($BGB) / 1048576) && count($sz) === 10 && max($sz) === 1048576 && array_sum($sz) === strlen($BGB), json_encode(array(count($sz), $sz ? max($sz) : 0, array_sum($sz))));
A('BG-add-dropped', bg_meta($tok) === null && bg_part_size($tok) === -1 && (!$stateHere || jf_flag('request') === 'on'), json_encode(bg_left()));
$x = bg_add($tok);
A('BG-add-once', $x['code'] === 404 && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1, jf_brief($x));
// refused, nothing kept, its pieces dropped all the same (the next try starts over)
list($t5, $x) = bg_send($BGB2, 'kim', 'big.pdf', $NP - 1);
$r = bg_add($t5);
A('BG-add-incomplete', $r['code'] === 409 && strpos($r['j']['message'] ?? '', 'Not all of the file has arrived') === 0 && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1
    && bg_meta($t5) === null, jf_brief($r));
list($t6, $x) = bg_send($BGB2);
$GLOBALS['JF_RID'] = 200; $r = bg_add($t6); $GLOBALS['JF_RID'] = 100;
A('BG-add-other-report', $r['code'] === 409 && strpos($r['j']['message'] ?? '', 'another report') !== false && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1 && bg_meta($t6) === null, jf_brief($r));
list($t7, $x) = bg_send($BGB2, 'kim', 'big.exe');
$GLOBALS['JF_SNIFF'] = 'application/x-dosexec'; $r = bg_add($t7); unset($GLOBALS['JF_SNIFF']);
A('BG-add-type', $r['code'] === 400 && strpos($r['j']['message'] ?? '', 'That file type is not allowed') === 0 && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1 && bg_meta($t7) === null, jf_brief($r));
list($t8, $x) = bg_send($BGB2);
$at = 1 * $BGP + 77; $fh = ($t8 !== '' && is_file($bgDir . '/' . $t8 . '.part')) ? fopen($bgDir . '/' . $t8 . '.part', 'r+b') : false;   // (none: the upload was refused - the case fails, the run goes on)
if ($fh) { fseek($fh, $at); fwrite($fh, chr(ord($BGB2[$at]) ^ 1)); fclose($fh); }
$r = bg_add($t8);
A('BG-add-changed-on-disk', $r['code'] === 409 && strpos($r['j']['message'] ?? '', 'not as it arrived') !== false && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1 && bg_meta($t8) === null
    && preg_grep('/piece 1 read back/', $r['logs']), jf_brief($r) . json_encode($r['logs']));
// ...or grown on disk past its size (the pieces read back alone would pass)
list($t8b, $x) = bg_send($BGB2);
if ($t8b !== '' && is_file($bgDir . '/' . $t8b . '.part')) file_put_contents($bgDir . '/' . $t8b . '.part', 'x', FILE_APPEND);
$r = bg_add($t8b);
A('BG-add-grown-on-disk', $r['code'] === 409 && strpos($r['j']['message'] ?? '', 'did not arrive whole') !== false && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1 && bg_meta($t8b) === null, jf_brief($r));
list($t9, $x) = bg_send("PK\x03\x04" . substr($BGB2, 4), 'kim', 'Big deck.pptx');   // (fsweep) a zip by its first bytes too
$GLOBALS['JF_SNIFF'] = 'application/zip'; $r = bg_add($t9); unset($GLOBALS['JF_SNIFF']);
$n9 = $DB->one('SELECT * FROM PENUMBRA_JOURNAL ORDER BY ID DESC');
A('BG-add-office', ($r['j']['status'] ?? '') === 'success' && $n9['ATTACH_MIME'] === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    && substr($n9['ATTACH_NAME'], -5) === '.pptx', jf_brief($r) . json_encode(array($n9['ATTACH_MIME'], $n9['ATTACH_NAME'])));
list($t10, $x) = bg_send($BGB2);
$GLOBALS['JF_LOBWRITE_FAIL'] = 3; $r = bg_add($t10); $GLOBALS['JF_LOBWRITE_FAIL'] = 0;
A('BG-add-write-fails', $r['thrown'] === 'The file was not stored whole. Nothing was saved: try again.' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 2
    && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 2 && bg_meta($t10) === null && preg_grep('/could not be written in/', $r['logs']), jf_brief($r));
list($t11, $x) = bg_send($BGB2);
$GLOBALS['JF_LOBWRITE_SPOIL'] = function ($d, $at) { if ($at === 3 * 1048576) $d[9] = chr(ord($d[9]) ^ 1); return $d; };
$r = bg_add($t11); unset($GLOBALS['JF_LOBWRITE_SPOIL']);
A('BG-add-write-spoiled', $r['thrown'] === 'The file was not stored whole. Nothing was saved: try again.' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 2
    && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === 2 && bg_meta($t11) === null, jf_brief($r));
// the writer itself: exactly the size it is told - one byte more on disk, or one short, or no file, refused
$lwp = $TMP . DIRECTORY_SEPARATOR . 'lw.bin'; file_put_contents($lwp, str_repeat('q', 3000));
$lw1 = new JfLob(''); $lwMore = journalLobWriteFile($lw1, $lwp, 2999);
$lw2 = new JfLob(''); $lwShort = journalLobWriteFile($lw2, $lwp, 3001);
$lw3 = new JfLob(''); $lwExact = journalLobWriteFile($lw3, $lwp, 3000);
@unlink($lwp);
A('BG-lobwrite-exact', $lwMore === false && $lwShort === false && $lwExact === true && $lw3->data === str_repeat('q', 3000)
    && journalLobWriteFile(new JfLob(''), $TMP . DIRECTORY_SEPARATOR . 'no-such.bin', 1) === false, json_encode(array($lwMore, $lwShort, $lwExact)));
list($t12, $x) = bg_send($BGB2);
jf_dict(false); $r = bg_add($t12); jf_dict(true);
A('BG-add-store-off', $r['code'] === 400 && ($r['j']['code'] ?? '') === 'upload' && bg_meta($t12) !== null && empty(bg_meta($t12)['taken']), jf_brief($r));
bg_cancel($t12);
// taken by a request still running: Cancel leaves it to that request, which drops it as it ends; a second take refused
list($t13, $x) = bg_send($BGB2);
$tk = journalBigTake($t13, 'kim', 100); $tk2 = journalBigTake($t13, 'kim', 100);
$held = $GLOBALS['journalBigTaken']; $GLOBALS['journalBigTaken'] = array();
$pz = bg_piece($t13, 0, substr($BGB2, 0, $BGP));   // a piece sent again once it is taken: refused
$y = bg_cancel($t13); $still = bg_meta($t13) !== null && bg_part_size($t13) === strlen($BGB2);
$GLOBALS['journalBigTaken'] = $held; journalBigDropAll();
A('BG-taken', isset($tk['attach']) && $tk['attach']['big'] === true && $tk['attach']['bytes']['size'] === strlen($BGB2) && $tk['attach']['sha256'] === hash('sha256', $BGB2)
    && ($tk2['http'] ?? 0) === 409 && $pz['code'] === 404 && ($pz['j']['code'] ?? '') === 'gone' && ($y['j']['status'] ?? '') === 'success' && $still && bg_meta($t13) === null && bg_part_size($t13) === -1, json_encode(array($tk2, $still)));
// a type read as one sent whole is read: the three places agree
$bad = array();
foreach (array(array('application/pdf', 'a.pdf'), array('application/zip', 'a.docx'), array('application/zip', 'a.zip'), array('application/cdfv2', 'a.xls'),
               array('application/cdfv2', 'a.msi'), array('text/plain', 'a.csv'), array('image/tiff', 'a.tif'), array('', 'a.pdf')) as $c) {
    $GLOBALS['JF_SNIFF'] = $c[0];
    $p = $TMP . DIRECTORY_SEPARATOR . 'ty.bin'; file_put_contents($p, 'x');
    $u = journalUploadCheck(array('name' => $c[1], 'tmp_name' => $p, 'error' => UPLOAD_ERR_OK, 'size' => 1));
    $t = journalAttachTypeOf($p, $c[1]);
    if ((isset($u['attach']) ? $u['attach']['mime'] : '') !== $t) $bad[] = implode(' ', $c) . ': ' . json_encode($u) . ' vs ' . $t;
    @unlink($p);
}
unset($GLOBALS['JF_SNIFF']);
A('BG-type-rule-agrees', !$bad, implode(' | ', $bad));
// a restored note: no copy of a file over 25 MB on it; one of 25 MB or less gets its copy (the switch on)
list($bigNote, $bigFid) = jf_stored(array(), $HUGE, false);
$d1 = jf_del($bigNote); $s1 = jf_rs($bigFid);
$nb = $DB->one('SELECT ID, ATTACH_SIZE, ATTACH_DATA IS NULL AS NOCOPY FROM PENUMBRA_JOURNAL WHERE ATTACH_FILE_ID = ?', array($bigFid));
list($sn, $sf) = jf_stored(array(), $SMALL);
$d2 = jf_del($sn); $s2 = jf_rs($sf);
$ns = $DB->one('SELECT * FROM PENUMBRA_JOURNAL WHERE ATTACH_FILE_ID = ?', array($sf));
A('BG-restore-no-copy', ($d1['j']['status'] ?? '') === 'success' && ($s1['j']['status'] ?? '') === 'success' && $nb && (int)$nb['NOCOPY'] === 1 && (int)$nb['ATTACH_SIZE'] === strlen($HUGE)
    && ($s2['j']['status'] ?? '') === 'success' && $ns && $ns['ATTACH_DATA'] === $SMALL, jf_brief($d1) . jf_brief($s1) . jf_brief($s2));

// ---- BG5 file_version: a new version sent in pieces - the note's file is it, no copy on the note, the earlier one kept
list($vn, $vf) = jf_stored(array(), $SMALL);
list($t14, $x) = bg_send($BGB2, 'kim', 'big v2.pdf');
$r = bg_version($t14, $vn);
$nv = jf_row('PENUMBRA_JOURNAL', $vn); $fv = $nv ? jf_row('PENUMBRA_FILES', $nv['ATTACH_FILE_ID']) : null;
A('BG-version', ($r['j']['status'] ?? '') === 'success' && $nv && (int)$nv['ATTACH_FILE_ID'] !== $vf && $nv['ATTACH_DATA'] === null && (int)$nv['ATTACH_SIZE'] === strlen($BGB2)
    && $fv && $fv['FILE_DATA'] === $BGB2 && jf_keep() && jf_row('PENUMBRA_FILES', $vf) !== null && jf_row('PENUMBRA_FILES', $vf)['OWNER_KIND'] === JOURNAL_FILES_VERSION_KIND
    && bg_meta($t14) === null && !$r['left_open'], jf_brief($r));
list($t15, $x) = bg_send($BGB2);
$r2 = bg_version($t15, $vn);
$r3 = bg_version(str_repeat('d', 32), $vn);
list($t16, $x) = bg_send($SMALL . $BGB2, 'lee');
$r4 = bg_version($t16, $vn, 'kim');   // lee's upload named by kim
A('BG-version-refused', $r2['code'] === 409 && ($r2['j']['code'] ?? '') === 'same' && bg_meta($t15) === null && $r3['code'] === 404 && ($r3['j']['code'] ?? '') === 'file'
    && $r4['code'] === 404 && bg_meta($t16) !== null, jf_brief($r2) . jf_brief($r3) . jf_brief($r4));
bg_cancel($t16, 'lee');
A('BG-nothing-left', bg_left() === array(), json_encode(bg_left()));

// ---- BG6 a download in parts (Range): 206, where the part sits, the file's checksum, its ETag; a later part read alone
jf_reset(true);
list($gn, $gf) = jf_stored(array(), $BGB, false);
$sha = hash('sha256', $BGB); $L = strlen($BGB); $P8 = 2 * 1048576;   // parts of 2 MB here
$part = function ($from, $to, array $srv = array(), $nid = null) use ($gn) {
    return jf_run('attachment', 'kim', array('get' => array('note_id' => (string)($nid === null ? $gn : $nid)), 'method' => 'GET',
        'server' => array('HTTP_RANGE' => 'bytes=' . $from . '-' . $to) + $srv));
};
$ir = array('HTTP_IF_RANGE' => '"' . $sha . '"');
$r = $part(0, $P8 - 1);
A('BG-part-first', $r['code'] === 206 && $r['out'] === substr($BGB, 0, $P8) && strpos($r['hdr'], 'Content-Range: bytes 0-' . ($P8 - 1) . '/' . $L) !== false
    && strpos($r['hdr'], 'Content-Length: ' . $P8) !== false && strpos($r['hdr'], 'ETag: "' . $sha . '"') !== false && strpos($r['hdr'], 'Accept-Ranges: bytes') !== false
    && strpos($r['hdr'], 'X-Penumbra-Sha256: ' . $sha) !== false, jf_brief($r) . ' ' . str_replace("\n", ' | ', $r['hdr']));
$a = jf_aud($r, 'JOURNAL_FILE');
A('BG-part-audit', $a && ($a['after']['range'] ?? '') === '0-' . ($P8 - 1) && (int)$a['after']['size'] === $L && ($a['after']['sha256'] ?? '') === $sha, json_encode($a));
$r = $part($P8, 2 * $P8 - 1, $ir);
A('BG-part-later', $r['code'] === 206 && $r['out'] === substr($BGB, $P8, $P8) && strpos($r['hdr'], 'Content-Range: bytes ' . $P8 . '-' . (2 * $P8 - 1) . '/' . $L) !== false
    && strpos($r['hdr'], 'X-Penumbra-Sha256: ' . $sha) !== false, jf_brief($r));
$r = $part(3 * $P8, '', $ir);
A('BG-part-open-end', $r['code'] === 206 && $r['out'] === substr($BGB, 3 * $P8) && strpos($r['hdr'], 'Content-Range: bytes ' . (3 * $P8) . '-' . ($L - 1) . '/' . $L) !== false, jf_brief($r));
$r = $part(3 * $P8, 99999999999, $ir);
A('BG-part-past-end-cut', $r['code'] === 206 && $r['out'] === substr($BGB, 3 * $P8) && strpos($r['hdr'], 'Content-Length: ' . ($L - 3 * $P8)) !== false, jf_brief($r));
$r = $part($L, '', $ir);
A('BG-part-416', $r['code'] === 416 && strpos($r['hdr'], 'Content-Range: bytes */' . $L) !== false && ($r['j']['status'] ?? '') === 'error', jf_brief($r) . ' ' . $r['hdr']);
$r = $part($P8, 2 * $P8 - 1, array('HTTP_IF_RANGE' => '"' . str_repeat('e', 64) . '"'));
A('BG-part-if-range-stale', $r['code'] === 200 && $r['out'] === $BGB && strpos($r['hdr'], 'Content-Range') === false && strpos($r['hdr'], 'Content-Length: ' . $L) !== false, jf_brief($r));
$r = $part($P8, 2 * $P8 - 1);   // no If-Range: the part as asked
A('BG-part-no-if-range', $r['code'] === 206 && $r['out'] === substr($BGB, $P8, $P8), jf_brief($r));
$bad = array();
foreach (array('bytes=5-2', 'bytes=0-1,5-6', 'items=0-5', 'bytes=-500', 'bytes=abc', 'bytes=1234567890123456-') as $rg) {
    $x = jf_run('attachment', 'kim', array('get' => array('note_id' => (string)$gn), 'method' => 'GET', 'server' => array('HTTP_RANGE' => $rg)));
    if ($x['code'] !== 200 || $x['out'] !== $BGB) $bad[] = $rg . ' ' . $x['code'];
}
$x = jf_run('attachment', 'kim', array('get' => array('note_id' => (string)$gn, 'inline' => '1'), 'method' => 'GET', 'server' => array('HTTP_RANGE' => 'bytes=0-9')));
if ($x['code'] !== 200 || $x['out'] !== $BGB) $bad[] = 'inline ' . $x['code'];
$x = jf_run('attachment', 'kim', array('get' => array('note_id' => (string)$gn), 'method' => 'GET'));
if ($x['code'] !== 200 || $x['out'] !== $BGB || strpos($x['hdr'], 'Accept-Ranges: bytes') === false || jf_aud($x, 'JOURNAL_FILE') === null || isset(jf_aud($x, 'JOURNAL_FILE')['after']['range'])) $bad[] = 'whole ' . $x['code'];
A('BG-part-not-a-range', !$bad, implode(', ', $bad));
// a later part is read alone: a byte changed in another part does not stop it, where the first part - read and checked whole - is refused
bg_setdata($gf, substr_replace($BGB, chr(ord($BGB[100]) ^ 1), 100, 1));
$r1 = $part(0, $P8 - 1); $r2 = $part($P8, 2 * $P8 - 1, $ir);
A('BG-part-read-alone', $r1['code'] === 500 && !empty($r1['j']['damaged']) && $r2['code'] === 206 && $r2['out'] === substr($BGB, $P8, $P8), jf_brief($r1) . jf_brief($r2));
// ...from a file the size its note says: one cut short is not read from
bg_setdata($gf, substr($BGB, 0, -5));
$r = $part($P8, 2 * $P8 - 1, $ir);
A('BG-part-size-checked', $r['code'] === 500 && preg_grep('/\(a part\)/', $r['logs']), jf_brief($r) . json_encode($r['logs']));
bg_setdata($gf, $BGB);
$GLOBALS['JF_SEEK_FAIL'] = true; $r = $part($P8, 2 * $P8 - 1, $ir); $GLOBALS['JF_SEEK_FAIL'] = false;
A('BG-part-seek-fails', $r['code'] === 500 && $r['out'] !== substr($BGB, $P8, $P8), jf_brief($r));
// one download in parts is one download in the audit: its first part; a later one only when no first part was seen
$GLOBALS['JF_SESS'] = true; $_SESSION = array();
$a1 = jf_aud($part(0, $P8 - 1), 'JOURNAL_FILE');
$a2 = jf_aud($part($P8, 2 * $P8 - 1, $ir), 'JOURNAL_FILE');
$a3 = jf_aud($part(0, $P8 - 1), 'JOURNAL_FILE');   // downloaded again
$_SESSION = array();
$a4 = jf_aud($part(2 * $P8, 3 * $P8 - 1, $ir), 'JOURNAL_FILE');   // a part asked for alone
$a5 = jf_aud($part(2 * $P8, 3 * $P8 - 1, $ir), 'JOURNAL_FILE');
$a6 = jf_aud(jf_run('attachment', 'kim', array('get' => array('note_id' => (string)$gn), 'method' => 'GET')), 'JOURNAL_FILE');   // a whole download: written
$GLOBALS['JF_SESS'] = false; $_SESSION = array();
A('BG-part-audit-once', $a1 && !$a2 && $a3 && $a4 && ($a4['after']['range'] ?? '') === (2 * $P8) . '-' . (3 * $P8 - 1) && !$a5 && $a6,
    json_encode(array(!!$a1, !!$a2, !!$a3, !!$a4, !!$a5, !!$a6)));
// a file of 25 MB or less in parts too: the part from 0 cut from the whole read, a later one read alone
list($sn2, $sf2) = jf_stored(array(), $SMALL);
$sir = array('HTTP_IF_RANGE' => '"' . hash('sha256', $SMALL) . '"');
$r1 = $part(0, 9, array(), $sn2); $r2 = $part(10, 19, $sir, $sn2);
A('BG-part-small', $r1['code'] === 206 && $r1['out'] === substr($SMALL, 0, 10) && $r2['code'] === 206 && $r2['out'] === substr($SMALL, 10, 10)
    && strpos($r2['hdr'], 'Content-Range: bytes 10-19/' . strlen($SMALL)) !== false, jf_brief($r1) . jf_brief($r2));
// an earlier version's part (&vid=), and a deleted file's (&file_id=)
list($vn2, $vf2) = jf_stored(array(), $SMALL);
$rv = jf_run('file_version', 'kim', jf_upload($OTHER, 'scan.pdf', array('note_id' => (string)$vn2)));
$r1 = jf_run('attachment', 'kim', array('get' => array('note_id' => (string)$vn2, 'vid' => (string)$vf2), 'method' => 'GET', 'server' => array('HTTP_RANGE' => 'bytes=10-19') + $sir));
jf_del($sn2);
$r2 = jf_run('attachment', 'kim', array('get' => array('file_id' => (string)$sf2), 'method' => 'GET', 'server' => array('HTTP_RANGE' => 'bytes=10-19') + $sir));
A('BG-part-version-kept', ($rv['j']['status'] ?? '') === 'success' && $r1['code'] === 206 && $r1['out'] === substr($SMALL, 10, 10) && $r2['code'] === 206 && $r2['out'] === substr($SMALL, 10, 10),
    jf_brief($rv) . jf_brief($r1) . jf_brief($r2));

// a file kept on its note row from before checksums (none to name it by): a later part cut from the file read whole
$on = jf_note(array('FILE' => $BGB, 'ATTACH_SHA256' => null));
$r = $part($P8, 2 * $P8 - 1, array(), $on);
A('BG-part-no-sha', $r['code'] === 206 && $r['out'] === substr($BGB, $P8, $P8) && strpos($r['hdr'], 'Content-Range: bytes ' . $P8 . '-' . (2 * $P8 - 1) . '/' . $L) !== false
    && strpos($r['hdr'], 'ETag: "' . $sha . '"') !== false, jf_brief($r));

// ---- BG7 a page's reading leaves a file over 25 MB to the files_text job (its time, the CLI's memory); the job reads it
jf_reset(true);
list($tn, $tf) = jf_txt($HUGE, array(), 'ledger.txt');
list($tn2, $tf2) = jf_txt("plain words here\n", array(), 'small.txt');
$sel = function () { $c = 0; foreach ($GLOBALS['DB']->log as $q) if (strpos($q, 'SELECT FILE_NAME, MIME_TYPE, FILE_DATA, ENC FROM PENUMBRA_FILES') !== false) $c++; return $c; };
$c0 = $sel(); $r = jf_read('kim', array($tf, $tf2));
for ($i = 0; $i < 5 && !empty($r['j']['left']); $i++) $r = jf_read('kim', $r['j']['left']);   // (2026-12-23, fsweep) the page's time is 4 s here: on a busy PC a second step gets no turn, and is asked for again as the page does
$c1 = $sel();
A('BG-text-page-later', ($r['j']['status'] ?? '') === 'success' && jf_text($tf) === 'later' && jf_text($tf2) === 'ok' && $c1 - $c0 === 1, jf_brief($r) . ' ' . jf_text($tf) . ' ' . jf_text($tf2) . ' ' . ($c1 - $c0));
$j = $stateHere ? jf_tjob() : null;
A('BG-text-job-reads', !$stateHere || (in_array(jf_text($tf), array('ok', 'cut'), true) && $sel() > $c1), $stateHere ? json_encode($j['log']) . ' ' . jf_text($tf) : 'no state folder');
jf_flag_clear();
A('BG-page-cap-25mb', PNBFT_PAGE_MAX_BYTES === 25 * 1048576 && JOURNAL_ATTACH_BIG_MAX_BYTES === 100 * 1048576 && JOURNAL_BIG_PIECE_BYTES === 4 * 1048576 && JOURNAL_BIG_IDLE_MIN === 15
    && JOURNAL_BIG_PER_USER === 3, 'peak ' . round(memory_get_peak_usage(true) / 1048576) . ' MB');
unset($BGB, $BGB2, $HUGE);
foreach (bg_left() as $f) @unlink($bgDir . '/' . $f);

// ============================================================================================ FH: the File storage card (fhealth)
// penumbra_files_health.php against the stand-in: the store's figures (its totals, the notes' own copies, the last 7 days,
// the months, the reports with the most, the words-read states), the uploads waiting (journalBig*'s folder and minutes,
// swept as journalBigList sweeps), the backup's file store, Oracle's own count (refused, then allowed; asked again a day /
// an hour later), the nightly totals (written by the clean-up job, the days past those kept dropped), the growth that
// warns, and the card drawn from it all - no file's name and no sender anywhere in it.
$FHL = $app . '/penumbra_files_health.php';
$fhNamed = is_file($app . '/penumbra_health.php') && strpos((string)file_get_contents($app . '/penumbra_health.php'), 'penumbra_files_health.php') !== false;
if (is_file($FHL) || $fhNamed) A('FH-lib-here', is_file($FHL), $FHL);   // the Health page names it: it must be here
else echo "SKIP FH: this app folder has no penumbra_files_health.php and its Health page does not name one (a mutant runner's partial copy)\n";
if (is_file($FHL)) {
require_once $FHL;
$HP = is_file($app . '/health.php') ? str_replace("\r\n", "\n", file_get_contents($app . '/health.php')) : '';
foreach (array('pnb_h', 'pnb_dot', 'pnb_fold_btn', 'pnb_info', 'pnb_ago') as $fn) { $code = jf_lift($HP, "function $fn(", true); if ($code !== '' && !function_exists($fn)) eval($code); }
A('FH-helpers', function_exists('pnb_h') && function_exists('pnb_dot') && function_exists('pnb_fold_btn') && function_exists('pnb_info') && function_exists('pnb_ago'));
$fhHas = function ($hay, array $needles) { $miss = array(); foreach ($needles as $n) if (strpos($hay, $n) === false) $miss[] = $n; return $miss; };
$fhJ = function ($x) { return json_encode($x, JSON_UNESCAPED_SLASHES); };

// ---- FH1 small pieces: sizes, a chart's scale, the months, the nights shown, the words-read line
A('FH-size', pnb_fh_size(0) === '0 B' && pnb_fh_size(1023) === '1023 B' && pnb_fh_size(1024) === '1 KB' && pnb_fh_size(1536) === '1.5 KB'
    && pnb_fh_size(41943040) === '40 MB' && pnb_fh_size(2.5 * 1073741824) === '2.5 GB' && pnb_fh_size(1048575) === '1 MB' && pnb_fh_size(1023.6 * 1048576) === '1023.6 MB'
    && pnb_fh_size(5000 * 1073741824) === '4.9 TB' && pnb_fh_size(-5) === '0 B',
    implode(' | ', array(pnb_fh_size(1536), pnb_fh_size(41943040), pnb_fh_size(1048575))));
$nz = pnb_fh_nice(0); $n72 = pnb_fh_nice(71.8 * 1048576); $n2g = pnb_fh_nice(2.3 * 1073741824); $n5 = pnb_fh_nice(500);
A('FH-nice', $nz[0] == 1024 && $nz[3] === 'KB' && abs($n72[0] - 75 * 1048576) < 1 && abs($n72[1] - 25 * 1048576) < 1 && $n72[3] === 'MB'
    && abs($n2g[0] - 3 * 1073741824) < 1 && abs($n2g[1] - 1073741824) < 1 && $n2g[3] === 'GB' && $n5[0] == 600 && $n5[1] == 200 && $n5[3] === 'B'
    && pnb_fh_tick(25 * 1048576, 1048576, 'MB') === '25 MB' && pnb_fh_tick(0, 1048576, 'MB') === '0' && pnb_fh_tick(2.5 * 1073741824, 1073741824, 'GB') === '2.5 GB',
    $fhJ(array($nz, $n72, $n2g, $n5)));
$mf = pnb_fh_months_fill(array('2025-12' => array(2, 30), '2026-02' => array(1, 7), '2025-10' => array(9, 9)), '2026-02-10', 3);
A('FH-months-fill', $mf === array(array('m' => '2025-12', 'files' => 2, 'bytes' => 30), array('m' => '2026-01', 'files' => 0, 'bytes' => 0), array('m' => '2026-02', 'files' => 1, 'bytes' => 7))
    && count(pnb_fh_months_fill(array(), '2026-12-19')) === 12 && pnb_fh_months_fill(array(), '2026-12-19')[0]['m'] === '2026-01' && pnb_fh_months_fill(array(), 'nope') === array(), $fhJ($mf));
$dsh = pnb_fh_daily_shown(array('2026-09-20' => array('b' => 1, 'n' => 1), '2026-09-21' => array('b' => 2, 'n' => 1), '2026-12-19' => array('b' => 3, 'n' => 2), '2026-12-20' => array('b' => 4, 'n' => 2)), '2026-12-19');
A('FH-daily-window', count($dsh) === 2 && $dsh[0]['d'] === '2026-09-21' && $dsh[1] === array('d' => '2026-12-19', 'bytes' => 3, 'files' => 2), $fhJ($dsh));
$lbOf = function ($svg) { preg_match_all('/<text class="pnb-fh-ax" x="[^"]*" y="[^"]*" text-anchor="middle">([^<]*)<\/text>/', $svg, $m); return array_map(function ($t) { return html_entity_decode($t, ENT_QUOTES, 'UTF-8'); }, $m[1]); };
$lb12 = $lbOf(pnb_fh_cols_svg(pnb_fh_months_fill(array('2026-12' => array(1, 10)), '2026-12-19'), 'x'));
$lbY = $lbOf(pnb_fh_cols_svg(pnb_fh_months_fill(array('2027-01' => array(1, 10)), '2027-04-02'), 'x'));
$lb6 = $lbOf(pnb_fh_cols_svg(array_slice(pnb_fh_months_fill(array('2026-12' => array(1, 10)), '2026-12-19'), 6), 'x'));
A('FH-cols-labels', $lb12 === array("Feb '26", 'Apr', 'Jun', 'Aug', 'Oct', 'Dec') && $lbY === array("Jun '26", 'Aug', 'Oct', 'Dec', "Feb '27", 'Apr')
    && $lb6 === array("Jul '26", 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'), $fhJ(array($lb12, $lbY, $lb6)));
$tl = pnb_fh_text_line(array('ok' => 3, 'cut' => 1, 'not read' => 2, 'later' => 1, 'reading' => 1, 'failed' => 1, 'skip' => 5, 'none' => 1, 'locked' => 1, 'odd' => 2));
A('FH-text-line', strpos($tl, '4 read (1 of them in part') === 0 && strpos($tl, '4 waiting to be read') !== false && strpos($tl, '1 failed') !== false
    && strpos($tl, '5 of kinds not read (pictures and the like)') !== false && strpos(pnb_fh_text_line(array('skip' => 1)), '1 of a kind not read (a picture, say)') !== false && strpos($tl, '1 with no words') !== false && strpos($tl, '1 locked by a password') !== false && strpos($tl, '2 other') !== false
    && pnb_fh_text_line(array()) === '0 read &middot; 0 waiting to be read &middot; 0 failed', $tl);

// ---- FH2 the uploads waiting: journalBig*'s folder, minutes and sweep
A('FH-idle-pinned', PNB_FH_UPLOAD_IDLE_MIN === JOURNAL_BIG_IDLE_MIN, PNB_FH_UPLOAD_IDLE_MIN . ' / ' . JOURNAL_BIG_IDLE_MIN);
$fhDir = pnb_fh_upload_dir();
foreach ((array)glob($fhDir . '/*') as $p) @unlink($p);
@rmdir($fhDir); clearstatcache();
$u0 = pnb_fh_uploads(true); clearstatcache();
A('FH-up-no-folder', $u0['folder'] === false && $u0['count'] === 0 && $u0['error'] === null && !is_dir($fhDir) && $u0['free'] !== null, $fhJ($u0));
$bdSrc = jf_lift($MJ, 'function journalBigDir(', true);
$appDir = dirname(realpath($FHL));   // the app's folder as PHP has it in __DIR__
if ($bdSrc !== '' && !function_exists('jfFh_journalBigDir')) eval(str_replace(array('function journalBigDir(', '__DIR__'), array('function jfFh_journalBigDir(', var_export($appDir, true)), $bdSrc));
A('FH-dir-pinned', function_exists('jfFh_journalBigDir') && jfFh_journalBigDir() === $fhDir && strpos($fhDir, str_replace('\\', '/', $TMP)) === 0 && is_dir($fhDir), $fhDir);
// (bigdir) with no journal_upload_dir, both in the maintenance state folder - not the system's temp folder, where the web
// account may make files but not list them
$fhUd = $GLOBALS['config']['journal_upload_dir']; $fhSd = $GLOBALS['config']['maintenance_state_dir'];
$fhS2 = $TMP . DIRECTORY_SEPARATOR . 'fhstate2'; @mkdir($fhS2);
unset($GLOBALS['config']['journal_upload_dir']); $GLOBALS['config']['maintenance_state_dir'] = $fhS2;
$fhDef = function_exists('jfFh_journalBigDir') ? jfFh_journalBigDir() : ''; $fhDefH = pnb_fh_upload_dir();
$GLOBALS['config']['journal_upload_dir'] = $fhUd; $GLOBALS['config']['maintenance_state_dir'] = $fhSd;
A('FH-dir-default', $fhDef !== '' && $fhDef === $fhDefH && strpos($fhDef, str_replace('\\', '/', $fhS2) . '/penumbra_uploads_') === 0 && is_dir($fhDef), $fhJ(array($fhDef, $fhDefH)));
if ($fhDef !== '') @rmdir($fhDef);   // made by this check (or a mutant's, somewhere else): empty, taken away
@rmdir($fhS2);
if (!is_dir($fhDir)) @mkdir($fhDir, 0700, true);
$fhMk = function ($meta, $part, $age = 0) use ($fhDir) {
    $tok = md5('fh' . mt_rand() . microtime(true));
    if ($part !== null) file_put_contents($fhDir . '/' . $tok . '.part', $part);
    if ($meta !== null) file_put_contents($fhDir . '/' . $tok . '.json', is_string($meta) ? $meta : json_encode($meta));
    foreach (array('.part', '.json') as $x) { if ($age && is_file($fhDir . '/' . $tok . $x)) touch($fhDir . '/' . $tok . $x, time() - $age); }
    clearstatcache();
    return $tok;
};
$fhGone = function ($tok, $x = null) use ($fhDir) { clearstatcache(); return $x === null ? (!is_file($fhDir . '/' . $tok . '.json') && !is_file($fhDir . '/' . $tok . '.part')) : !is_file($fhDir . '/' . $tok . $x); };
$fhMeta = function ($user, $size, $at, array $more = array()) { return $more + array('v' => 1, 'user' => $user, 'report_id' => 100, 'name' => 'zq-up-secret.pdf', 'size' => $size, 'pieces' => 3, 'next' => 1, 'shas' => array(), 'at' => $at); };
// a real one: begun and one piece sent by upload_start / upload_piece, moved into the app's folder
jf_reset(true);
$BGB = jf_bytes(5 * 1048576 + 777, 'fh');
list($rt, $rr) = bg_send($BGB, 'kim', 'zq-up-secret.pdf', 1);
$moved = $rt !== '' && @rename(journalBigDir() . '/' . $rt . '.json', $fhDir . '/' . $rt . '.json') && @rename(journalBigDir() . '/' . $rt . '.part', $fhDir . '/' . $rt . '.part');
$u1 = pnb_fh_uploads(false);
A('FH-up-real', $moved && $u1['folder'] === true && $u1['count'] === 1 && $u1['sent'] === JOURNAL_BIG_PIECE_BYTES && $u1['size'] === strlen($BGB) && $u1['oldest_secs'] !== null && $u1['oldest_secs'] < 120
    && $u1['swept'] === 0 && strpos($fhJ($u1), 'zq-up') === false && strpos($fhJ($u1), 'kim') === false && strpos($fhJ($u1), $rt) === false, $fhJ($u1) . ' ' . jf_brief($rr));
// one left 16 minutes, an orphan piece as old and one young, a dropped meta, a meta that is no upload, one taken, one begun 2 minutes ago
$tOld = $fhMk($fhMeta('zqupper', 9000000, time() - 2000), str_repeat('x', 4096), 16 * 60);
$tOrph = $fhMk(null, str_repeat('y', 3000), 16 * 60);
$tOrphY = $fhMk(null, str_repeat('y', 100));
$tDrop = $fhMk($fhMeta('zqupper', 50, time(), array('dropped' => time())), str_repeat('z', 10));
$tBad = $fhMk('{not json', null);
$tTaken = $fhMk($fhMeta('zqupper', 8000, time() - 30, array('taken' => time())), str_repeat('t', 8000));
$tTwo = $fhMk($fhMeta('zqupper', 6000, time() - 125), str_repeat('w', 1000));
$u2 = pnb_fh_uploads(false);
A('FH-up-count-no-sweep', $u2['count'] === 4 && $u2['sent'] === JOURNAL_BIG_PIECE_BYTES + 4096 + 8000 + 1000 && $u2['size'] === strlen($BGB) + 9000000 + 8000 + 6000
    && $u2['oldest_secs'] >= 1999 && $u2['quiet_secs'] >= 16 * 60 - 5 && $u2['swept'] === 0 && !$fhGone($tOld) && !$fhGone($tOrph) && !$fhGone($tDrop, '.json') && !$fhGone($tBad, '.json'), $fhJ($u2));
$u3 = pnb_fh_uploads(true);
A('FH-up-sweep', $u3['count'] === 3 && $u3['swept'] === 2 && $u3['swept_bytes'] === 4096 + 3000 && $fhGone($tOld) && $fhGone($tOrph) && !$fhGone($tOrphY, '.part')
    && $fhGone($tDrop, '.json') && $fhGone($tBad, '.json') && !$fhGone($tTaken) && !$fhGone($tTwo) && !$fhGone($rt) && $u3['oldest_secs'] >= 120 && $u3['oldest_secs'] < 200
    && $u3['size'] === strlen($BGB) + 8000 + 6000, $fhJ($u3));
$u3b = pnb_fh_uploads(true);
A('FH-up-sweep-once', $u3b['swept'] === 0 && $u3b['count'] === 3, $fhJ($u3b));
// one with no piece for 16 minutes while a piece is being written to it (its meta locked): left, counted, said
$tHeld = $fhMk($fhMeta('zqupper', 7000, time() - 1000), str_repeat('h', 700), 16 * 60);
$hfp = @fopen($fhDir . '/' . $tHeld . '.json', 'r+b'); $locked = $hfp && flock($hfp, LOCK_EX);
$u4 = pnb_fh_uploads(true);
$heldLeft = !$fhGone($tHeld, '.json') && !$fhGone($tHeld, '.part');
if ($hfp) { flock($hfp, LOCK_UN); fclose($hfp); }
$u5 = pnb_fh_uploads(true);
A('FH-up-held', $locked && $u4['held'] === 1 && $u4['count'] === 4 && $u4['swept'] === 0 && $heldLeft && $u5['held'] === 0 && $u5['swept'] === 1 && $u5['swept_bytes'] === 700 && $fhGone($tHeld) && $u5['count'] === 3,
    $fhJ(array($u4, $u5)));
// one whose meta another program holds open and will not let be deleted (a scanner, say): marked dropped before anything
// goes, so the meta Windows keeps is never counted again - and the next sweep, once it is let go, takes it
$tOpen = $fhMk($fhMeta('zqupper', 5000, time() - 1000), str_repeat('o', 500), 16 * 60);
$oh = jf_hold_open($fhDir . '/' . $tOpen . '.json');
$u6 = pnb_fh_uploads(true); clearstatcache();
$om = is_file($fhDir . '/' . $tOpen . '.json') ? json_decode((string)file_get_contents($fhDir . '/' . $tOpen . '.json'), true) : 'gone';
$u7 = pnb_fh_uploads(false);
jf_let_go($oh);
$u8 = pnb_fh_uploads(true); clearstatcache();
A('FH-up-open-meta', $oh['held'] && $u6['swept'] === 1 && $u6['count'] === 3 && $fhGone($tOpen, '.part') && is_array($om) && !empty($om['dropped']) && $u7['count'] === 3
    && $fhGone($tOpen, '.json') && $u8['count'] === 3, $fhJ(array($oh['held'] ? 'held' : $oh['why'], $u6, $om, $u7)));
$opened = jfFh_journalBigDir() === $fhDir;   // the app's own reader refuses a dropped meta too
A('FH-up-drop-like-app', $opened && strpos($MJ, "if (!is_array(\$m) || !empty(\$m['dropped']) || !isset(\$m['user'])") !== false);
// (bigdir) a folder that can't be listed (the one above it may not be, as C:\Windows\Temp by the web account): said so -
// what waits there can't be counted, and upload_start takes none over 25 MB until it can be
$fhNl = $TMP . DIRECTORY_SEPARATOR . 'fhnolist'; @mkdir($fhNl);
$GLOBALS['config']['journal_upload_dir'] = $fhNl;
$fhNlDir = pnb_fh_upload_dir(); @mkdir($fhNlDir);
$fhNlTok = str_repeat('7', 32);
file_put_contents($fhNlDir . '/' . $fhNlTok . '.json', json_encode($fhMeta('kim', 9000, time()))); file_put_contents($fhNlDir . '/' . $fhNlTok . '.part', 'x');
$fhDeny = jf_deny($fhNl);
$u8 = pnb_fh_uploads(true);
$fhAllow = jf_undeny($fhNl);
$u9 = pnb_fh_uploads(false);
$GLOBALS['config']['journal_upload_dir'] = $fhUd;
A('FH-up-unlisted', $fhDeny && $fhAllow && $u8['folder'] === true && $u8['count'] === 0 && $u8['free'] !== null
    && $u8['error'] === 'the folder could not be listed by the web account: files over 25 MB are refused until it can be' && $u9['error'] === null && $u9['count'] === 1, $fhJ(array($u8, $u9)));
@unlink($fhNlDir . '/' . $fhNlTok . '.json'); @unlink($fhNlDir . '/' . $fhNlTok . '.part'); @rmdir($fhNlDir); @rmdir($fhNl);
foreach ((array)glob($fhDir . '/*') as $p) @unlink($p);
unset($BGB);

// ---- FH3 the store's figures
jf_reset(true);
$DB->db->exec('DELETE FROM PENUMBRA_REPORTS');   // (fsweep) jf_reset makes the table
$DB->x("INSERT INTO PENUMBRA_REPORTS (ID, SHORT_ID, TITLE) VALUES (100, 'jj ', 'Journal <test> & co')");
$DB->x("INSERT INTO PENUMBRA_REPORTS (ID, SHORT_ID, TITLE) VALUES (200, 'kk', 'Other')");
$fh1 = jf_file(array('FILE_NAME' => 'zq-secret-name.pdf', 'CREATED_BY' => 'zqsender', 'CREATED_AT' => '2026-11-03 09:00:00.000000', 'TEXT_STATE' => 'ok'), str_repeat('a', 1000));
$fh2 = jf_file(array('CREATED_AT' => '2026-12-15 09:00:00.000000', 'TEXT_STATE' => 'cut', 'CREATED_BY' => 'zqsender'), str_repeat('b', 2000));
$fh3 = jf_file(array('OWNER_KIND' => 'note_version', 'VERSION_OF' => $fh2, 'CREATED_AT' => '2026-12-16 09:00:00.000000', 'FILE_NAME' => 'zq-secret-old.pdf'), str_repeat('c', 3000));
$fh4 = jf_file(array('DELETED_AT' => '2026-12-17 09:00:00.000000', 'DELETED_BY' => 'zqsender', 'HOLD_AT' => '2026-12-18 09:00:00.000000', 'HOLD_BY' => 'adm',
                     'CREATED_AT' => '2026-10-02 09:00:00.000000', 'TEXT_STATE' => 'failed'), str_repeat('d', 500));
$fh5 = jf_file(array('REPORT_ID' => 200, 'CREATED_AT' => '2026-12-18 09:00:00.000000', 'TEXT_STATE' => 'reading 2026-12-19 10:00:00'), str_repeat('e', 7000));
$fh6 = jf_file(array('REPORT_ID' => 300, 'CREATED_AT' => '2025-06-01 09:00:00.000000', 'MIME_TYPE' => 'image/png', 'TEXT_STATE' => 'skip'), str_repeat('f', 100));
$fh7 = jf_file(array('REPORT_ID' => 200, 'TEXT_STATE' => null), str_repeat('g', 300));   // now: 2026-12-19
jf_file(array('OWNER_KIND' => 'report_hold', 'FILE_SIZE' => 99999, 'FILE_NAME' => '-', 'CREATED_AT' => '2026-12-18 09:00:00.000000'), '');   // a report's hold: no file
jf_file(array('OWNER_KIND' => 'file_settings', 'FILE_SIZE' => 88888, 'FILE_NAME' => '-'), '');
jf_note(array('FILE' => str_repeat('n', 400), 'ATTACH_FILE_ID' => $fh1));   // a copy kept beside the store
jf_note(array('FILE' => str_repeat('m', 50)));                               // a file not moved yet
jf_note(array('ATTACH_NAME' => 'x.pdf', 'ATTACH_FILE_ID' => $fh2));          // copy released
jf_note(array('NOTE_TEXT' => 'no file at all'));
$fx = pnb_fh_db();
$tt = $fx['totals'];
A('FH-db-ready', $fx['ready'] === true && $fx['error'] === null && $fx['today'] === '2026-12-19', $fhJ($fx));
A('FH-db-totals', $tt === array('files' => 7, 'bytes' => 13900, 'live' => 5, 'live_bytes' => 10400, 'versions' => 1, 'versions_bytes' => 3000, 'deleted' => 1, 'deleted_bytes' => 500,
    'held' => 1, 'held_bytes' => 500, 'copies' => 2, 'copies_bytes' => 450, 'not_moved' => 1), $fhJ($tt));
A('FH-db-week', $fx['week'] === array('files' => 4, 'bytes' => 12300), $fhJ($fx['week']));
$mm = array(); foreach ($fx['months'] as $m) $mm[$m['m']] = array($m['files'], $m['bytes']);
A('FH-db-months', count($fx['months']) === 12 && $fx['months'][0]['m'] === '2026-01' && $fx['months'][11]['m'] === '2026-12' && $mm['2026-12'] === array(4, 12300)
    && $mm['2026-11'] === array(1, 1000) && $mm['2026-10'] === array(1, 500) && $mm['2026-09'] === array(0, 0) && !isset($mm['2025-06']) && $fx['first_month'] === '2025-06', $fhJ($fx['months']));
$tp = $fx['top'];
A('FH-db-top', count($tp) === 3 && $fx['reports'] === 3 && $tp[0]['rid'] === 200 && $tp[0]['bytes'] === 7300 && $tp[0]['files'] === 2 && $tp[0]['id'] === 'kk' && $tp[0]['title'] === 'Other'
    && $tp[1] === array('rid' => 100, 'id' => 'jj', 'title' => 'Journal <test> & co', 'gone' => false, 'files' => 4, 'bytes' => 6500, 'versions' => 1, 'versions_bytes' => 3000, 'deleted' => 1, 'deleted_bytes' => 500)
    && $tp[2]['rid'] === 300 && $tp[2]['gone'] === true && $tp[2]['title'] === '' && $tp[2]['bytes'] === 100, $fhJ($tp));
A('FH-db-text', $fx['text'] === array('cut' => 1, 'not read' => 1, 'ok' => 1, 'reading' => 1, 'skip' => 1) && $fx['text_error'] === null, $fhJ($fx['text']));
A('FH-db-no-names', strpos($fhJ($fx), 'zq-secret') === false && strpos($fhJ($fx), 'zqsender') === false, '');
// twelve reports: the ten with the most bytes
for ($i = 1; $i <= 9; $i++) jf_file(array('REPORT_ID' => 400 + $i, 'CREATED_AT' => '2026-12-01 09:00:00.000000'), str_repeat('q', 10 * $i));
$fy = pnb_fh_db();
A('FH-db-top-ten', count($fy['top']) === 10 && $fy['reports'] === 12 && $fy['top'][9]['rid'] === 403 && $fy['top'][2]['rid'] === 300 && $fy['top'][3]['rid'] === 409, $fhJ(array_column($fy['top'], 'bytes', 'rid')));
$DB->x('DELETE FROM PENUMBRA_FILES WHERE REPORT_ID > 400');
// a store that cannot be read, a store without the words-read columns, no store at all
$DB->fail = function ($sql) { return strpos($sql, 'AS AN') !== false; };
$fe = pnb_fh_db(); $ce = pnb_files_health(array('sweep' => false));
$DB->fail = function ($sql) { return strpos($sql, 'TEXT_STATE LIKE') !== false; };
$ft = pnb_fh_db();
$DB->fail = null;
A('FH-db-unreadable', $fe['ready'] === true && strpos((string)$fe['error'], 'ORA-20000') !== false && $ce['status'] === 'unknown' && $ce['word'] === 'UNREADABLE' && !$ce['over']
    && $ft['error'] === null && $ft['text'] === null && $ft['text_error'] === 'not read here' && $ft['totals']['files'] === 7, $fhJ(array($fe['error'], $ce['word'], $ft['text_error'])));
// an earlier version in Deleted files counts once, as deleted - in the totals and in its report's row alike
jf_reset(true);
$DB->db->exec('DELETE FROM PENUMBRA_REPORTS');   // (fsweep) jf_reset makes the table
$DB->x("INSERT INTO PENUMBRA_REPORTS (ID, SHORT_ID, TITLE) VALUES (100, 'jj', 'Journal')");
$vk = jf_file(array(), str_repeat('k', 900));
jf_file(array('OWNER_KIND' => 'note_version', 'VERSION_OF' => $vk), str_repeat('v', 70));
jf_file(array('OWNER_KIND' => 'note_version', 'VERSION_OF' => $vk, 'DELETED_AT' => '2026-12-17 09:00:00.000000', 'DELETED_BY' => 'zqsender'), str_repeat('w', 600));
$fv = pnb_fh_db(); $tv = (array)$fv['totals']; $rv = isset($fv['top'][0]) ? $fv['top'][0] : array();
A('FH-db-deleted-version', ($tv['files'] ?? 0) === 3 && ($tv['bytes'] ?? 0) === 1570 && ($tv['live'] ?? 0) === 1 && ($tv['versions'] ?? 0) === 1 && ($tv['versions_bytes'] ?? 0) === 70
    && ($tv['deleted'] ?? 0) === 1 && ($tv['deleted_bytes'] ?? 0) === 600 && count($fv['top']) === 1 && ($rv['files'] ?? 0) === 3 && ($rv['versions'] ?? 0) === 1
    && ($rv['versions_bytes'] ?? 0) === 70 && ($rv['deleted'] ?? 0) === 1 && ($rv['deleted_bytes'] ?? 0) === 600, $fhJ(array($tv, $rv)));
jf_reset(false);
$fn0 = pnb_fh_db(); $cn0 = pnb_files_health(array('sweep' => false));
A('FH-db-no-store', $fn0['ready'] === false && $fn0['totals'] === null && $cn0['status'] === 'unknown' && $cn0['word'] === 'NO FILE STORE' && $cn0['oracle'] === null, $fhJ($cn0));

// ---- FH4 the growth that warns (config files_health week_warn_gb; 2 when not set, 0 never)
jf_reset(true);
$DB->db->exec('DELETE FROM PENUMBRA_REPORTS');   // (fsweep) jf_reset makes the table
jf_file(array(), str_repeat('w', 12300));   // this week
$fhW = function ($gb) { if ($gb === null) unset($GLOBALS['config']['files_health']); else $GLOBALS['config']['files_health'] = array('week_warn_gb' => $gb); $c = pnb_files_health(array('sweep' => false)); return array($c['status'], $c['word'], $c['over'], $c['warn_bytes']); };
$w0 = $fhW(null); $w1 = $fhW(0.00001); $wEq = $fhW(12300 / 1073741824); $wZ = $fhW(0); $wNeg = $fhW(-3); $wTxt = $fhW('lots');
unset($GLOBALS['config']['files_health']);
A('FH-warn', $w0 === array('ok', 'OK', false, 2 * 1073741824) && $w1 === array('degraded', 'FAST GROWTH', true, 10737) && $wEq === array('ok', 'OK', false, 12300)
    && $wZ === array('ok', 'OK', false, 0) && $wNeg === array('ok', 'OK', false, 0) && $wTxt === array('ok', 'OK', false, 2 * 1073741824), $fhJ(array($w0, $w1, $wEq, $wZ, $wNeg, $wTxt)));

// ---- FH5 the backup's file store (one copy a checksum), its count kept 15 minutes
$BK = $TMP . DIRECTORY_SEPARATOR . 'fhbk';
$GLOBALS['config']['db_backup'] = array('dir' => $BK);
@unlink($TMP . DIRECTORY_SEPARATOR . 'files_health_backup.json');
$b0 = pnb_fh_backup_store();
@mkdir($BK . '/files/ab', 0777, true); @mkdir($BK . '/files/0f', 0777, true); @mkdir($BK . '/files/zz', 0777, true);
file_put_contents($BK . '/files/ab/' . str_repeat('ab', 32) . '.bin', str_repeat('1', 10));
file_put_contents($BK . '/files/ab/' . str_repeat('a1', 32) . '.bin', str_repeat('2', 20));
file_put_contents($BK . '/files/0f/' . str_repeat('0f', 32) . '.bin', str_repeat('3', 30));
file_put_contents($BK . '/files/ab/notes.txt', 'not a file of the store');
file_put_contents($BK . '/files/ab/' . str_repeat('CD', 32) . '.bin', 'upper case: not one');
file_put_contents($BK . '/files/zz/' . str_repeat('cd', 32) . '.bin', 'not a checksum folder');
file_put_contents($BK . '/files/ab/' . str_repeat('ab', 31) . '.bin', 'too short');
$b1 = pnb_fh_backup_store(true);
file_put_contents($BK . '/files/0f/' . str_repeat('0e', 32) . '.bin', str_repeat('4', 40));
$b2 = pnb_fh_backup_store();
$b3 = pnb_fh_backup_store(true);
$kc = json_decode((string)@file_get_contents($TMP . DIRECTORY_SEPARATOR . 'files_health_backup.json'), true);
if (is_array($kc)) { $kc['at'] = time() - 901; file_put_contents($TMP . DIRECTORY_SEPARATOR . 'files_health_backup.json', json_encode($kc)); }
file_put_contents($BK . '/files/0f/' . str_repeat('0d', 32) . '.bin', str_repeat('5', 50));
$b4 = pnb_fh_backup_store();
$GLOBALS['config']['db_backup'] = array('dir' => $BK . DIRECTORY_SEPARATOR . 'files');   // another folder: the kept count is not its
$b5 = pnb_fh_backup_store();
$GLOBALS['config']['db_backup'] = array('dir' => $BK);
A('FH-backup', $b0['error'] === 'no backup folder yet' && $b1['error'] === null && $b1['files'] === 3 && $b1['bytes'] === 60 && $b1['free'] !== null && $b1['total'] !== null && $b1['capped'] === false
    && $b2['files'] === 3 && $b2['bytes'] === 60 && $b3['files'] === 4 && $b3['bytes'] === 100 && $b4['files'] === 5 && $b4['bytes'] === 150 && $b5['files'] === 0 && $b5['error'] === null,
    $fhJ(array($b0['error'], $b1, $b2['files'], $b3['files'], $b4['files'], $b5)));
// (bigdir) a backup folder this account may not open (on the server the web account may not open the backup's - here its
// listing and SYNCHRONIZE denied: opendir and its disk's space fail, is_dir still answers): not walked
// - the count the nightly clean-up job wrote, the latest night with one (a count at the cap read as "at least"), the disk's
// space by the folder above; none yet said so; once it may be opened, walked again
$fhDf = $TMP . DIRECTORY_SEPARATOR . 'files_daily.json';
$fhDfWas = is_file($fhDf) ? file_get_contents($fhDf) : null;
$fhNights = function (array $days) use ($fhDf) { file_put_contents($fhDf, json_encode(array('v' => 1, 'days' => $days))); };
$fhNights(array('2026-12-17' => array('n' => 1, 'b' => 1, 'bkn' => 3, 'bkb' => 30), '2026-12-18' => array('n' => 1, 'b' => 1, 'bkn' => 7, 'bkb' => 700),
                '2026-12-19' => array('n' => 1, 'b' => 1, 'bkn' => null, 'bkb' => null)));
$bkDeny = jf_deny($BK, '(RD,S)');
$bkN1 = pnb_fh_backup_store(true);
$fhNights(array('2026-12-18' => array('n' => 1, 'b' => 1, 'bkn' => PNB_FH_WALK_MAX, 'bkb' => 9000)));
$bkN2 = pnb_fh_backup_store();
$fhNights(array('2026-12-19' => array('n' => 1, 'b' => 1, 'bkn' => null, 'bkb' => null)));
$bkN3 = pnb_fh_backup_store(true);
$bkAllow = jf_undeny($BK);
$bkN4 = pnb_fh_backup_store(true);
if ($fhDfWas === null) @unlink($fhDf); else file_put_contents($fhDf, $fhDfWas);
A('FH-backup-unlisted', $bkDeny && $bkAllow && $bkN1['error'] === null && $bkN1['files'] === 7 && $bkN1['bytes'] === 700 && $bkN1['night'] === '2026-12-18' && $bkN1['capped'] === false
    && $bkN1['free'] !== null && $bkN1['total'] !== null && $bkN2['files'] === PNB_FH_WALK_MAX && $bkN2['capped'] === true
    && $bkN3['files'] === 0 && $bkN3['night'] === null && $bkN3['error'] === 'not counted yet: the web account may not read the backup folder, and the nightly clean-up job counts it'
    && $bkN3['free'] !== null && $bkN4['error'] === null && $bkN4['night'] === null && $bkN4['files'] === 5 && $bkN4['bytes'] === 150,
    $fhJ(array($bkN1, $bkN2['capped'], $bkN3, $bkN4['files'])));

// ---- FH6 (orafree) the room inside Oracle, asked on the account that owns the tables: what is free in the tablespace that holds
// the files, the account's own limit there, what the store holds. An answer is kept 10 minutes, a failure an hour
$OC = $TMP . DIRECTORY_SEPARATOR . 'files_health_oracle.json';
$orMB = 1048576;
$orAge = function ($secs) use ($OC) { $k = json_decode((string)file_get_contents($OC), true); $k['at'] = time() - $secs; file_put_contents($OC, json_encode($k)); };
$orN = function () { return count($GLOBALS['JF_ON']); };   // how often Oracle has been asked
@unlink($OC); $GLOBALS['JF_ON'] = array();
$DB->fail = function ($sql) { return strpos($sql, 'USER_LOBS') !== false; };
$o1 = pnb_fh_oracle(); $n1 = $orN(); $o2 = pnb_fh_oracle(); $orAge(3590); $o3 = pnb_fh_oracle(); $n3 = $orN(); $orAge(3601); $o4 = pnb_fh_oracle(); $n4 = $orN();
$DB->fail = null;
A('FH-oracle-fails', $o1['allowed'] === false && $o1['cached'] === false && $o1['free_bytes'] === null && $o1['why'] === 'ORA-20000' && $n1 === 1 && $o2['cached'] === true && $o2['allowed'] === false
    && $o2['why'] === 'ORA-20000' && $o3['cached'] === true && $n3 === 1 && $o4['cached'] === false && $n4 === 2, $fhJ(array($o1, $o2, $o3['cached'], $o4['cached'], $n1, $n3, $n4)));
$DB->db->exec('CREATE TABLE USER_LOBS (TABLE_NAME TEXT, COLUMN_NAME TEXT, SEGMENT_NAME TEXT, INDEX_NAME TEXT, TABLESPACE_NAME TEXT)');
$DB->db->exec('CREATE TABLE USER_FREE_SPACE (TABLESPACE_NAME TEXT, BYTES NUMERIC)');
$DB->db->exec('CREATE TABLE USER_TS_QUOTAS (TABLESPACE_NAME TEXT, BYTES NUMERIC, MAX_BYTES NUMERIC)');
$DB->db->exec('CREATE TABLE USER_SEGMENTS (SEGMENT_NAME TEXT, SEGMENT_TYPE TEXT, BYTES NUMERIC)');
foreach (array(array('PENUMBRA_JOURNAL', 'ATTACH_DATA', 'SYS_LOB3', 'SYS_IL3', 'OLD_TS'), array('PENUMBRA_FILES', 'TEXT_BODY', 'SYS_LOB2', 'SYS_IL2', 'TEXT_TS'),
               array('PENUMBRA_FILES', 'FILE_DATA', 'SYS_LOB1', 'SYS_IL1', 'NC_REPORTING')) as $lr) $DB->x('INSERT INTO USER_LOBS (TABLE_NAME, COLUMN_NAME, SEGMENT_NAME, INDEX_NAME, TABLESPACE_NAME) VALUES (?, ?, ?, ?, ?)', $lr);
foreach (array(array('OLD_TS', 5000), array('NC_REPORTING', 1500), array('TEXT_TS', 9000), array('NC_REPORTING', 400), array('NC_REPORTING', 76)) as $fr) $DB->x('INSERT INTO USER_FREE_SPACE (TABLESPACE_NAME, BYTES) VALUES (?, ?)', array($fr[0], $fr[1] * $orMB));
$DB->x('INSERT INTO USER_TS_QUOTAS (TABLESPACE_NAME, BYTES, MAX_BYTES) VALUES (?, ?, ?)', array('TEXT_TS', 0, 10 * $orMB));
$DB->x('INSERT INTO USER_TS_QUOTAS (TABLESPACE_NAME, BYTES, MAX_BYTES) VALUES (?, ?, ?)', array('NC_REPORTING', 800 * $orMB, -1));   // -1: no limit
foreach (array(array('PENUMBRA_FILES', 'TABLE', 65536), array('SYS_LOB1', 'LOBSEGMENT', 41943040), array('SYS_IL1', 'LOBINDEX', 65536), array('SYS_LOB2', 'LOBSEGMENT', 1048576),
               array('SYS_IL2', 'LOBINDEX', 65536), array('SYS_LOB3', 'LOBSEGMENT', 2097152), array('SYS_IL3', 'LOBINDEX', 65536), array('PENUMBRA_REPORTS', 'TABLE', 999)) as $sr) $DB->x('INSERT INTO USER_SEGMENTS (SEGMENT_NAME, SEGMENT_TYPE, BYTES) VALUES (?, ?, ?)', $sr);
$orStore = 65536 + 41943040 + 65536 + 1048576 + 65536;
$GLOBALS['JF_ON'] = array();
$o5 = pnb_fh_oracle(true); $on5 = $GLOBALS['JF_ON'];
$o6 = pnb_fh_oracle(); $orAge(590); $o7 = pnb_fh_oracle(); $n7 = $orN(); $orAge(601); $o8 = pnb_fh_oracle(); $n8 = $orN();
A('FH-oracle-free', $o5['allowed'] === true && $o5['cached'] === false && $o5['ts'] === 'NC_REPORTING' && $o5['free_bytes'] === 1976 * $orMB && $o5['limit_bytes'] === null && $o5['files_bytes'] === $orStore && $o5['why'] === '', $fhJ($o5));
A('FH-oracle-account', count($on5) === 2 && array_unique(array_column($on5, 0)) === array('oci-owner') && array_unique(array_column($on5, 2)) === array(PNB_FH_CALL_MS)
    && !preg_grep('/^\s*(?!SELECT\b)/', array_column($on5, 1)), $fhJ($on5));   // its session, each with a time limit, only reads
A('FH-oracle-kept', $o6['cached'] === true && $o6['free_bytes'] === 1976 * $orMB && $o6['ts'] === 'NC_REPORTING' && $o7['cached'] === true && $n7 === 2 && $o8['cached'] === false && $n8 === 4, $fhJ(array($o6, $o7['cached'], $o8['cached'], $n7, $n8)));
$orQ = function ($max) use ($DB) { $DB->x("UPDATE USER_TS_QUOTAS SET MAX_BYTES = ? WHERE TABLESPACE_NAME = 'NC_REPORTING'", array($max)); return pnb_fh_oracle(true); };
$oq1 = $orQ(1100 * $orMB); $oq2 = $orQ(700 * $orMB); $orQ(-1);   // a limit with 300 MB left; one lowered under what is used already
A('FH-oracle-limit', $oq1['limit_bytes'] === 300 * $orMB && $oq1['free_bytes'] === 1976 * $orMB && $oq2['limit_bytes'] === 0 && $oq2['allowed'] === true, $fhJ(array($oq1, $oq2)));
$DB->fail = function ($sql) { return strpos($sql, 'USER_SEGMENTS') !== false; };
$oc1 = pnb_fh_oracle(true); $DB->fail = null;
A('FH-oracle-no-count', $oc1['allowed'] === true && $oc1['free_bytes'] === 1976 * $orMB && $oc1['files_bytes'] === null && $oc1['why'] === 'ORA-20000', $fhJ($oc1));   // the free space is known all the same
$DB->x("DELETE FROM USER_FREE_SPACE WHERE TABLESPACE_NAME = 'NC_REPORTING'");
$of1 = pnb_fh_oracle(true);
A('FH-oracle-full', $of1['allowed'] === true && $of1['free_bytes'] === 0 && $of1['files_bytes'] === $orStore, $fhJ($of1));   // no free extent at all: 0, not unknown
$GLOBALS['JF_OWNER'] = false; $ow1 = pnb_fh_oracle(true);
$GLOBALS['JF_OWNER'] = "OCI8 connect to 'ieprd-writer' failed: ORA-01017: invalid username/password; logon denied"; $ow2 = pnb_fh_oracle(true);
unset($GLOBALS['JF_OWNER']);
$DB->x("DELETE FROM USER_LOBS WHERE TABLE_NAME = 'PENUMBRA_FILES'"); $ow3 = pnb_fh_oracle(true);
A('FH-oracle-no-account', !$ow1['allowed'] && $ow1['why'] === 'no account that owns the tables is set up' && !$ow2['allowed'] && $ow2['why'] === 'ORA-01017'
    && !$ow3['allowed'] && $ow3['why'] === 'the account asked does not own PENUMBRA_FILES' && $ow3['free_bytes'] === null, $fhJ(array($ow1, $ow2, $ow3)));
// (bigdir) a failure - of either question - is the card's to show, not the PHP log's: oci_execute warns on each statement that fails
$DB->x('INSERT INTO USER_LOBS (TABLE_NAME, COLUMN_NAME, SEGMENT_NAME, INDEX_NAME, TABLESPACE_NAME) VALUES (?, ?, ?, ?, ?)', array('PENUMBRA_FILES', 'FILE_DATA', 'SYS_LOB1', 'SYS_IL1', 'NC_REPORTING'));
$fhLoud = array();
set_error_handler(function ($no, $str) use (&$fhLoud) { if (error_reporting() & $no) $fhLoud[] = $str; return true; });
$oqs = array();
foreach (array('USER_FREE_SPACE', 'USER_SEGMENTS') as $fhPart) {
    $DB->fail = function ($sql) use ($fhPart) { if (strpos($sql, $fhPart) === false) return false; trigger_error('oci_execute(): ORA-00942: table or view does not exist', E_USER_WARNING); return true; };
    $oqs[] = pnb_fh_oracle(true);
}
restore_error_handler();
$DB->fail = null;
A('FH-oracle-quiet', $oqs[0]['why'] === 'ORA-20000' && $oqs[1]['why'] === 'ORA-20000' && $fhLoud === array(), $fhJ(array($oqs, $fhLoud)));

// ---- FH7 the nightly totals: today's line, the days past those kept dropped, written whole
$DF = $TMP . DIRECTORY_SEPARATOR . 'files_daily.json';
jf_reset(true);
$DB->db->exec('DELETE FROM PENUMBRA_REPORTS');   // (fsweep) jf_reset makes the table
jf_file(array(), str_repeat('a', 1000)); jf_file(array('OWNER_KIND' => 'note_version'), str_repeat('b', 200)); jf_file(array('DELETED_AT' => '2026-12-18 09:00:00.000000'), str_repeat('c', 30));
jf_note(array('FILE' => str_repeat('n', 40)));
file_put_contents($DF, json_encode(array('v' => 1, 'days' => array('2025-12-18' => array('n' => 1, 'b' => 1), '2025-12-19' => array('n' => 2, 'b' => 2), '2026-12-01' => array('n' => 3, 'b' => 3), 'junk' => array('n' => 9)))));
$GLOBALS['config']['files_health'] = array('daily_keep_days' => 366);
$dw = pnb_fh_daily_write('2026-12-19');
$dd = json_decode((string)file_get_contents($DF), true);
A('FH-daily-write', $dw === array('day' => '2026-12-19', 'files' => 3, 'bytes' => 1230, 'kept' => 3) && $dd['v'] === 1 && array_keys($dd['days']) === array('2025-12-19', '2026-12-01', '2026-12-19')
    && $dd['days']['2026-12-19'] === array('n' => 3, 'b' => 1230, 'ln' => 1, 'lb' => 1000, 'vn' => 1, 'vb' => 200, 'dn' => 1, 'db' => 30, 'hn' => 0, 'hb' => 0, 'cn' => 1, 'cb' => 40, 'bkn' => 5, 'bkb' => 150)
    && !glob($DF . '.tmp*'), $fhJ(array($dw, $dd)));
$GLOBALS['config']['files_health'] = array('daily_keep_days' => 5);   // at least 30
$dw2 = pnb_fh_daily_write('2026-12-20');
$dd2 = json_decode((string)file_get_contents($DF), true);
A('FH-daily-keep-days', $dw2['kept'] === 3 && array_keys($dd2['days']) === array('2026-12-01', '2026-12-19', '2026-12-20'), $fhJ(array_keys($dd2['days'])));
unset($GLOBALS['config']['files_health']);
$rd = pnb_fh_daily_read();
A('FH-daily-read', array_keys($rd) === array('2026-12-01', '2026-12-19', '2026-12-20') && $rd['2026-12-19']['b'] === 1230, $fhJ(array_keys($rd)));
// (bigdir) a night the backup folder can't be opened (the job's account may not): no count of it - not an earlier night's again
$bkDeny2 = jf_deny($BK, '(RD,S)');
$dw4 = pnb_fh_daily_write('2026-12-20');
$bkAllow2 = jf_undeny($BK);
$dd4 = json_decode((string)file_get_contents($DF), true);
A('FH-daily-bk-unlisted', $bkDeny2 && $bkAllow2 && ($dw4['day'] ?? '') === '2026-12-20' && array_key_exists('bkn', $dd4['days']['2026-12-20']) && $dd4['days']['2026-12-20']['bkn'] === null
    && $dd4['days']['2026-12-20']['bkb'] === null && $dd4['days']['2026-12-19']['bkn'] === 5, $fhJ($dd4['days']));
jf_reset(false);
$before = file_get_contents($DF);
$dw3 = pnb_fh_daily_write('2026-12-21');
A('FH-daily-no-store', isset($dw3['error']) && file_get_contents($DF) === $before, $fhJ($dw3));
// written by the clean-up job, after it has cleaned up - and not on a dry run
jf_reset(true);
$jd1 = jf_file(array(), str_repeat('a', 2000)); jf_file(array('DELETED_AT' => '2026-11-01 09:00:00.000000'), str_repeat('b', 64));   // due: removed first
@unlink($DF);
$jr = jf_job(array('dry-run' => true));
$noDaily = !is_file($DF) && !preg_grep('/Nightly totals/', $jr['log']);
$jr = jf_job(array());
$dj = json_decode((string)@file_get_contents($DF), true);
A('FH-job-writes', $noDaily && $jr['code'] === 0 && (bool)preg_grep('/^Nightly totals for the Health page: 1 file\(s\)/', $jr['log']) && isset($dj['days'][date('Y-m-d')])
    && $dj['days'][date('Y-m-d')]['n'] === 1 && $dj['days'][date('Y-m-d')]['b'] === 2000 && $jr['echo'] === '', $fhJ(array($jr['log'], $dj)));
// a night whose totals cannot be written (the file's name taken by a folder): said in the job's log, its result the same
@unlink($DF); @mkdir($DF);
$jr2 = jf_job(array());
clearstatcache(); $dfDir = is_dir($DF); @rmdir($DF);
$tmpLeft = preg_grep('/^files_daily\.json\.tmp/', (array)@scandir($TMP));
A('FH-job-write-fails', $dfDir && $jr2['code'] === 0 && (bool)preg_grep('/^Nightly totals for the Health page not written: the file could not be written/', $jr2['log'])
    && !preg_grep('/^Nightly totals for the Health page: /', $jr2['log']) && $jr2['echo'] === '' && !$tmpLeft, $fhJ(array($jr2['log'], array_values($tmpLeft))));
$jtxt = str_replace("\r\n", "\n", file_get_contents($app . '/files_purge_job.php'));
A('FH-job-after-purge', strpos($jtxt, "if (!\$opts['dry-run']) {\n            try {\n                if (!function_exists('pnb_fh_daily_write') && is_file(__DIR__ . '/penumbra_files_health.php'))") !== false
    && strpos($jtxt, 'Nightly totals') > strpos($jtxt, "files_purge_log('ERROR: '") && strpos($jtxt, 'Nightly totals') < strpos($jtxt, "logPenumbraAudit(null, \$exit === 0 ? 'FILES_PURGE'"), '');

// ---- (2026-12-23, fsweep) a nightly file that can't be read is put aside, never written over; the Health page is told, for a week
$dfNew = function () use ($DF) { foreach ((array)glob($DF . '*') as $p) { is_dir($p) ? @rmdir($p) : @unlink($p); } };
$ckF = function () use ($TMP) { clearstatcache(); $c = json_decode((string)@file_get_contents($TMP . DIRECTORY_SEPARATOR . 'maint_files_purge.checks'), true); return is_array($c) ? $c['warnings'] : null; };
$dfNew(); jf_reset(true); jf_file(array(), str_repeat('a', 2000));
$nul = str_repeat("\0", 5000); $asOf = date('Y-m-d');
file_put_contents($DF, $nul);
$jr = jf_job(array()); clearstatcache();
$aside = array_values(array_map('basename', (array)glob($DF . '.bad-*')));
$wF = 'The nightly totals behind the size chart could not be read on ' . $asOf . ': the file was put aside as files_daily.json.bad-' . $asOf . ' (in the state folder), and a new one started that night.';
A('FS-FH-daily-aside', $jr['code'] === 0 && $aside === array('files_daily.json.bad-' . $asOf) && file_get_contents($DF . '.bad-' . $asOf) === $nul && array_keys(pnb_fh_daily_read()) === array($asOf), $fhJ(array($aside, $jr['log'])));
A('FS-FH-daily-aside-said', $ckF() === array($wF) && (bool)preg_grep('/^  ' . preg_quote($wF, '/') . '$/', $jr['log']) && (bool)preg_grep('/^Nightly totals for the Health page: 1 file/', $jr['log']), $fhJ(array($ckF(), $jr['log'])));
file_put_contents($DF, '{"v":1}');   // another the same day: JSON, but no nights in it
$dwA = pnb_fh_daily_write(); clearstatcache();
A('FS-FH-daily-aside-again', is_file($DF . '.bad-' . $asOf . '-2') && file_get_contents($DF . '.bad-' . $asOf) === $nul && strpos($dwA['warn'] ?? '', 'files_daily.json.bad-' . $asOf . '-2 ') !== false, $fhJ($dwA));
$dfNew(); file_put_contents($DF, 'cut off {"v":1,"da');
$wk = array(); foreach (array('2026-12-19', '2026-12-20', '2026-12-25', '2026-12-26') as $day) { $x7 = pnb_fh_daily_write($day); $wk[$day] = $x7['warn'] ?? ''; }
A('FS-FH-daily-aside-week', strpos($wk['2026-12-19'], 'on 2026-12-19: ') !== false && $wk['2026-12-20'] === $wk['2026-12-19'] && $wk['2026-12-25'] === $wk['2026-12-19'] && $wk['2026-12-26'] === ''
    && array_keys(pnb_fh_daily_read()) === array('2026-12-19', '2026-12-20', '2026-12-25', '2026-12-26') && file_get_contents($DF . '.bad-2026-12-19') === 'cut off {"v":1,"da', $fhJ($wk));
$dfNew(); file_put_contents($DF, 'not json');
$hh = jf_hold_open($DF); $jr = jf_job(array()); $same = @file_get_contents($DF); $cH = $ckF(); jf_let_go($hh); clearstatcache();
A('FS-FH-daily-not-aside', $hh['held'] && $same === 'not json' && !glob($DF . '.bad-*') && $jr['code'] === 0 && (bool)preg_grep('/^Nightly totals for the Health page not written: the file there cannot be read, and could not be put aside$/', $jr['log'])
    && is_array($cH) && count($cH) === 1 && strpos($cH[0], 'files_daily.json in the state folder) cannot be read, and the file could not be put aside: no point was written.') !== false, $fhJ(array($hh['why'], $same, $cH, $jr['log'])));
// a night whose totals can't be read, or that finds no store, says it too: the findings are written anew each night
$dfNew(); jf_reset(true); jf_file(array(), 'abc'); file_put_contents($DF, 'broken'); jf_job(array()); $c1 = $ckF();
$DB->fail = function ($sql) { return strpos($sql, 'AS DBYTES') !== false; };
$jr = jf_job(array()); $DB->fail = null; $c2 = $ckF();
jf_reset(false); $x8 = pnb_fh_daily_write($asOf); jf_reset(true); jf_file(array(), 'abc');
A('FS-FH-daily-aside-no-totals', $c1 === array($wF) && $c2 === $c1 && (bool)preg_grep('/^Nightly totals for the Health page not written: .*ORA-20000/', $jr['log']) && $x8 === array('error' => 'no file store on this server', 'warn' => $wF),
    $fhJ(array($c1, $c2, $x8, $jr['log'])));
$dfNew(); jf_job(array());
A('FS-FH-daily-fine', $ckF() === array() && !glob($DF . '.bad-*') && count(pnb_fh_daily_read()) === 1, $fhJ($ckF()));
$dfNew();

// ---- FH8 the card, and the strip's chip
jf_reset(true);
$DB->db->exec('DELETE FROM PENUMBRA_REPORTS');   // (fsweep) jf_reset makes the table
$DB->x("INSERT INTO PENUMBRA_REPORTS (ID, SHORT_ID, TITLE) VALUES (100, 'jj ', 'Journal <test> & co')");
for ($i = 0; $i < 7; $i++) jf_file(array('REPORT_ID' => 100 + $i, 'FILE_NAME' => 'zq-secret-' . $i . '.pdf', 'CREATED_BY' => 'zqsender',
                                         'CREATED_AT' => sprintf('2026-%02d-10 09:00:00.000000', 6 + $i % 7), 'TEXT_STATE' => 'ok'), str_repeat('a', 1000 * ($i + 1)));
jf_file(array('OWNER_KIND' => 'note_version', 'CREATED_AT' => '2026-12-18 09:00:00.000000'), str_repeat('v', 5000));
jf_file(array('DELETED_AT' => '2026-12-18 09:00:00.000000', 'CREATED_AT' => '2026-12-18 09:00:00.000000'), str_repeat('d', 700));
file_put_contents($DF, json_encode(array('v' => 1, 'days' => array('2026-12-17' => array('n' => 8, 'b' => 30000), '2026-12-18' => array('n' => 9, 'b' => 39000)))));
$fhMk($fhMeta('zqupper', 9000000, time() - 300), str_repeat('x', 4096));
$c = pnb_files_health(array('sweep' => true));
$h = pnb_fh_card($c);
$miss = $fhHas($h, array('id="pnbCardFiles"', 'class="pnb-adm-card pnb-foldable pnb-fh"', 'data-open="0"', '>File storage</button>', 'pnb-adm-dot ok', '>OK</span>',
    '<span class="k">In the store</span>', '<span class="k">Last 7 days</span>', '<span class="k">Uploads waiting</span>', '<span class="k">Backup file store</span>',
    '<span class="k">Search inside files</span>', '<span class="k">Oracle space</span>', '1 upload over 25 MB, 4 KB of 8.6 MB sent so far', 'the oldest began 5m ago',
    'Journal &lt;test&gt; &amp; co', 'href="index.php?id=jj"', '<span class="c">6.5 KB</span><span class="p">3 files, including 1 earlier version (4.9 KB) and 1 in Deleted files (700 B)</span>',
    '<span class="p">1 file</span>', 'role="list"', 'role="listitem"', 'a deleted report (number 101)', 'class="pnb-rows-more"', 'show 2 more', '7 reports have files',
    'class="pnb-fh-svg pnb-fh-line"', 'class="pnb-fh-svg pnb-fh-cols"', 'warns past 2 GB a week', '7 read', 'Size of the store, since Dec 17', 'as a table'));
A('FH-card', !$miss && strpos($h, 'data-force') === false, implode(' | ', $miss));
$cN = $c; $cN['backup'] = $bkN1; $hN1 = pnb_fh_card($cN);
$cN['backup'] = $bkN2; $hN2 = pnb_fh_card($cN); $cN['backup'] = $bkN3; $hN3 = pnb_fh_card($cN);
A('FH-card-backup-night', strpos($hN1, '>7 files, 700 B (one copy of each, by checksum; files under 16 KB are inside the nightly sets) &middot; as the nightly clean-up job counted it, Dec 18 &middot; ') !== false
    && preg_match('/as the nightly clean-up job counted it, Dec 18 &middot; [0-9.]+ [KMGT]?B free of [0-9.]+ [KMGT]?B on its disk<\/span>/', $hN1)
    && strpos($hN2, '>at least ') !== false && strpos($hN3, '>not counted yet: the web account may not read the backup folder, and the nightly clean-up job counts it &middot; ') !== false
    && strpos($hN3, ' free of ') !== false, '');
// (bksmall) a file too small for the backup's file store is inside each nightly set, so this count is not the store's: said,
// at the size the backup's own library has (walked, kept, or the night's count alike); without one, nothing is said of it
$cS = $c; $cS['backup'] = array_merge($b1, array('small' => 20480)); $hS1 = pnb_fh_card($cS);
$cS['backup'] = array_merge($b1, array('small' => null)); $hS2 = pnb_fh_card($cS);
$bOld = $b1; unset($bOld['small']); $cS['backup'] = $bOld; $hS3 = pnb_fh_card($cS);
A('FH-card-backup-small', db_backup_blob_min() === 16384 && $b1['small'] === 16384 && $b2['small'] === 16384 && $bkN1['small'] === 16384 && $bkN3['small'] === 16384
    && strpos($hS1, '>3 files, 60 B (one copy of each, by checksum; files under 20 KB are inside the nightly sets) &middot; ') !== false
    && strpos($hS2, '>3 files, 60 B (one copy of each, by checksum) &middot; ') !== false && strpos($hS3, '>3 files, 60 B (one copy of each, by checksum) &middot; ') !== false
    && strpos($hS2 . $hS3 . $hN3, 'nightly sets') === false, $fhJ(array($b1['small'] ?? 'unset', $b2['small'] ?? 'unset', $bkN1['small'] ?? 'unset', $bkN3['small'] ?? 'unset')));
// (orafree) the room left inside Oracle: in whole MB, as a DBA's query gives it - in the row, and in the line a closed card shows
$orCard = function ($x) use ($c) {
    $c['oracle'] = $x === null ? null : $x + array('at' => time() - 240, 'allowed' => true, 'ts' => 'NC_REPORTING', 'free_bytes' => 1976 * 1048576, 'limit_bytes' => null, 'files_bytes' => 2202010, 'why' => '', 'cached' => true);
    $h = pnb_fh_card($c);
    return array(preg_match('~<span class="k">Oracle space</span><span class="v">(.*?)</span>~', $h, $m) ? $m[1] : '', preg_match('~<span class="pnb-sum">(.*?)</span>~', $h, $m) ? $m[1] : '');
};
$orIn = ' free in NC_REPORTING, the tablespace the files share with other tables'; $orTake = ' &middot; the store already holds 2.1 MB there, counting the room deleted files left for new ones'; $orSum = '9 files &middot; 32.9 KB &middot; %s+5.6 KB in 7 days';
$or1 = $orCard(array()); $or2 = $orCard(array('at' => time() - 20, 'files_bytes' => null, 'free_bytes' => 0)); $or3 = $orCard(array('free_bytes' => (int)(12.5 * 1073741824)));
$or3b = $orCard(array('free_bytes' => 10 * 1073741824)); $or3c = $orCard(array('free_bytes' => 10 * 1073741824 - 1048576));
A('FH-card-oracle', $or1 === array('<b>1,976 MB</b>' . $orIn . $orTake . ' &middot; read 4m ago', sprintf($orSum, '1,976 MB free &middot; '))
    && $or2 === array('<b>0 MB</b>' . $orIn . ' &middot; read now', sprintf($orSum, '0 MB free &middot; '))
    && $or3 === array('<b>12.5 GB</b>' . $orIn . $orTake . ' &middot; read 4m ago', sprintf($orSum, '12.5 GB free &middot; '))
    && $or3b[1] === sprintf($orSum, '10 GB free &middot; ') && $or3c[1] === sprintf($orSum, '10,239 MB free &middot; '), $fhJ(array($or1, $or2, $or3, $or3b[1], $or3c[1])));
$or4 = $orCard(array('limit_bytes' => 300 * 1048576)); $or5 = $orCard(array('limit_bytes' => 1976 * 1048576)); $or5b = $orCard(array('limit_bytes' => 0));   // a limit is said only where it leaves less
A('FH-card-oracle-limit', $or4 === array('<b>1,976 MB</b>' . $orIn . ', where the account&#39;s own limit leaves 300 MB' . $orTake . ' &middot; read 4m ago', sprintf($orSum, '300 MB free &middot; '))
    && $or5 === $or1 && strpos($or5b[0], 'limit leaves 0 MB &middot;') !== false && $or5b[1] === sprintf($orSum, '0 MB free &middot; '), $fhJ(array($or4, $or5, $or5b)));
$or6 = $orCard(array('allowed' => false, 'free_bytes' => null, 'files_bytes' => null, 'why' => 'ORA-<01017>')); $or7 = $orCard(null); $or8 = $orCard(array('ts' => 'A<b>'));
A('FH-card-oracle-fails', $or6 === array('could not be read (ORA-&lt;01017&gt;): asked again in 56m', sprintf($orSum, '')) && $or7 === array('', sprintf($orSum, ''))
    && strpos($or8[0], ' free in A&lt;b&gt;, the tablespace') !== false, $fhJ(array($or6, $or7, $or8[0])));
A('FH-card-no-names', strpos($h, 'zq-secret') === false && strpos($h, 'zqsender') === false && strpos($h, 'zqupper') === false
    && !preg_match('/zq-?(?:up|secret|sender)/', $fhJ($c))   // the made-up names, not any "zq": the temp folder's own name can hold those two letters
    && strpos($h, '<script') === false, '');
// (fsweep) the card's words: one note, more notes; the clean-up and the keep periods; a file read in part
$cW = $c; $cW['totals']['copies'] = 1; $cW['totals']['copies_bytes'] = 40; $hW1 = pnb_fh_card($cW); $cW['totals']['copies'] = 2; $hW2 = pnb_fh_card($cW);
A('FS-FH-card-copies', strpos($hW1, '1 note keeps its own copy as well (40 B)') !== false && strpos($hW2, '2 notes keep their own copy as well (40 B)') !== false, '');
A('FS-FH-card-keep', strpos($h, 'and each in Deleted files until the nightly clean-up removes it: after 30 days, or at the end of its keep period when that is later. One on hold stays.') !== false, '');
$tl2 = pnb_fh_text_line(array('ok' => 3, 'cut' => 2));
A('FS-FH-text-part', strpos($tl2, '5 read (2 of them in part: very long, or not readable to the end)') === 0 && strpos($tl2, 'million') === false, $tl2);
// (fsweep) "the oldest began ...": the moment it was begun, whatever came since
foreach ((array)glob($fhDir . '/*') as $p) @unlink($p);
$fhMk($fhMeta('zqupper', 9000000, time() - 7200), str_repeat('x', 4096));
A('FS-FH-card-began', strpos(pnb_fh_card(pnb_files_health(array('sweep' => false))), 'the oldest began 2h ago') !== false, '');
preg_match_all('/data-pts="([^"]*)"/', $h, $dp);
$pl = isset($dp[1][0]) ? json_decode(html_entity_decode($dp[1][0], ENT_QUOTES, 'UTF-8'), true) : null;
$pc = isset($dp[1][1]) ? json_decode(html_entity_decode($dp[1][1], ENT_QUOTES, 'UTF-8'), true) : null;
A('FH-card-points', is_array($pl) && count($pl) === 2 && $pl[1][2] === 'Fri Dec 18' && $pl[1][3] === '38.1 KB in 9 files' && is_array($pc) && count($pc) === 7 && $pc[0][2] === 'June 2026'
    && $pc[6][2] === 'December 2026' && $pc[6][3] === '12.4 KB added, in 3 files', $fhJ(array($pl, $pc)));
$xmlOk = true;
if (class_exists('DOMDocument')) {
    preg_match_all('/<svg\b.*?<\/svg>/s', $h, $sv);
    foreach ($sv[0] as $one) { $dx = new DOMDocument(); if (!@$dx->loadXML(str_replace('&middot;', '&#183;', $one))) $xmlOk = false; }
    $xmlOk = $xmlOk && count($sv[0]) === 2;
}
A('FH-card-svg-xml', $xmlOk, class_exists('DOMDocument') ? '' : 'no DOM here');
$GLOBALS['config']['files_health'] = array('week_warn_gb' => 0.000001);
$cw = pnb_files_health(array('sweep' => false)); $hw = pnb_fh_card($cw);
unset($GLOBALS['config']['files_health']);
$miss = $fhHas($hw, array('data-open="1" data-force="1"', 'pnb-adm-dot warn', '>FAST GROWTH</span>', '<span class="pnb-fh-warn">+2 files, 5.6 KB: more than the 1 KB a week that warns</span>'));
A('FH-card-fast', !$miss, implode(' | ', $miss));
file_put_contents($DF, json_encode(array('v' => 1, 'days' => array('2026-12-18' => array('n' => 9, 'b' => 39000)))));
$h1 = pnb_fh_card(pnb_files_health(array('sweep' => false)));
@unlink($DF);
$h0 = pnb_fh_card(pnb_files_health(array('sweep' => false)));
A('FH-card-few-nights', strpos($h1, 'One night recorded so far (Dec 18: 38.1 KB)') !== false && strpos($h1, 'pnb-fh-line') === false
    && strpos($h0, 'writes the first point tonight') !== false && strpos($h0, 'pnb-fh-line') === false && strpos($h0, 'pnb-fh-cols') !== false, '');
jf_reset(false);
$hn = pnb_fh_card(pnb_files_health(array('sweep' => false)));
A('FH-card-no-store', strpos($hn, '>NO FILE STORE</span>') !== false && strpos($hn, 'In the store') === false && strpos($hn, 'pnb-fh-svg') === false && strpos($hn, 'Uploads waiting') !== false, '');
jf_reset(true);
$DB->fail = function ($sql) { return strpos($sql, 'AS AN') !== false; };
$hx = pnb_fh_card(pnb_files_health(array('sweep' => false)));
$DB->fail = null;
A('FH-card-unreadable', strpos($hx, '>UNREADABLE</span>') !== false && strpos($hx, 'data-force="1"') !== false && strpos($hx, 'The file store could not be read: ') !== false, '');
$ch = pnb_fh_chip($c); $cf = pnb_fh_chip($cw); $cu = pnb_fh_chip(array('status' => 'unknown', 'word' => 'NO FILE STORE', 'detail' => 'x'));
A('FH-chip', $ch[0] === "files \xC2\xB7 +5.6 KB in 7 days" && $ch[1] === '32.9 KB' && $ch[2] === 'ok' && $cf[1] === 'FAST GROWTH' && $cf[2] === 'warn' && $cu === array('files', 'NO FILE STORE', '', 'x'),
    $fhJ(array($ch, $cf, $cu)));

// ---- FH9 the page and the snapshot: for an administrator, never part of 'ok', the warning line, the card in place
$PH = is_file($app . '/penumbra_health.php') ? str_replace("\r\n", "\n", file_get_contents($app . '/penumbra_health.php')) : '';
$ok0 = strpos($PH, '$ok = true;'); $ok1 = strpos($PH, "\$snap['ok'] = \$ok;");
A('FH-snap', strpos($PH, "if (!empty(\$opts['files'])) {") !== false && strpos($PH, "pnb_files_health(array('sweep' => !empty(\$opts['files_sweep'])))") !== false
    && $ok0 !== false && $ok1 > $ok0 && strpos(substr($PH, $ok0, $ok1 - $ok0), "['files']") === false
    && strpos($PH, "if (!empty(\$snap['components']['files']['over']) && function_exists('pnb_fh_size')) {\n        \$warn[] = 'file storage grew '") !== false, '');
A('FH-page', strpos($HP, "    'files'       => \$wantDetail && !empty(\$isAdmin),\n    'files_sweep' => !\$wantJson,\n") !== false
    && strpos($HP, "if (isset(\$snap['components']['files']['status']) && function_exists('pnb_fh_card')) echo pnb_fh_card(\$snap['components']['files']);") !== false
    && preg_match("/if \\(strpos\\(\\\$w, 'file storage'\\) === 0\\)\\s+return array\\('pnbCardFiles', ''\\);/", $HP)
    && strpos($HP, "pnb_chip(\$fhL, pnb_h(\$fhV), \$fhTone, \$fhTitle, 'pnbCardFiles');") !== false && strpos($HP, 'FILE STORAGE CHARTS (2026-12-21, fhealth)') !== false, '');

// ---- leftovers of this section
foreach (array($BK . '/files/ab', $BK . '/files/0f', $BK . '/files/zz') as $dx) { foreach ((array)glob($dx . '/*') as $p) @unlink($p); @rmdir($dx); }
@rmdir($BK . '/files'); @rmdir($BK);
foreach ((array)glob($fhDir . '/*') as $p) @unlink($p);
unset($GLOBALS['config']['db_backup']);
}

// ============================================================================================ SB: fsweep, holds, commits, the order of locks, the audit and the history
$DB = $GLOBALS['DB'];
$SB_LOCK = 'FROM PENUMBRA_REPORTS WHERE ID = :lrid FOR UPDATE';
if (!function_exists('journalFileHoldLate')) { $code = jf_lift($MJ, 'function journalFileHoldLate(', true); if ($code !== '') eval($code); }
// a second request inside the first, right after the first's first statement that fits $when - another session's: the files past
// $hide are not committed yet, so out of its sight. $waits: it asks for the report's row, so it runs after the first when the first has it
function sb_two($first, $second, $when, $waits, $hide = null) {
    global $DB, $SB_LOCK;
    $o = array('met' => false, 'waited' => false, 'first' => null, 'second' => null); $has = false;
    $run = function () use (&$o, $second, $hide, $DB) {
        $keep = array(); foreach (array('AUDIT', 'HDR', 'CODE', 'LOGS', 'CARD', 'WARN', 'currentUserKey', 'JF_LOBWRITES', 'JF_LOBWRITE_SIZES') as $g) $keep[$g] = $GLOBALS[$g] ?? null;
        $S = array($_GET, $_POST, $_FILES, $_SERVER); $open = $DB->open; $dirty = $DB->dirty;
        $h = array($DB->after, $DB->fail, $DB->spoil); $DB->after = null; $DB->fail = null; $DB->spoil = null;
        if ($hide !== null) $DB->db->exec('UPDATE PENUMBRA_FILES SET REPORT_ID = -REPORT_ID WHERE ID > ' . (int)$hide . " AND OWNER_KIND = 'note'");
        $top = jf_n('SELECT NVL(MAX(ID), 0) FROM PENUMBRA_FILES');
        ob_start(); $o['second'] = $second(); ob_end_clean();
        if ($hide !== null) $DB->db->exec('UPDATE PENUMBRA_FILES SET REPORT_ID = -REPORT_ID WHERE REPORT_ID < 0 AND ID <= ' . $top);
        list($DB->after, $DB->fail, $DB->spoil) = $h;
        list($_GET, $_POST, $_FILES, $_SERVER) = $S; foreach ($keep as $g => $v) $GLOBALS[$g] = $v;
        if ($open) { $DB->begin(); $DB->dirty = $dirty; }
    };
    $DB->after = function ($sql) use (&$o, &$has, $run, $when, $waits, $SB_LOCK) {
        if (strpos($sql, $SB_LOCK) !== false) $has = true;
        if ($o['met'] || !preg_match($when, $sql)) return;
        $o['met'] = true;
        if ($has && $waits) $o['waited'] = true; else $run();
    };
    $o['first'] = $first();
    if ($o['waited']) { $w = $hide; $hide = null; $run = null; ob_start(); $o['second'] = $second(); ob_end_clean(); }
    return $o;
}
// where in $log (statements, in order) each needle is met first, each after the one before; false: one is not there, or too early
function sb_order(array $log, array $needles) {
    $at = -1;
    foreach ($needles as $n) { $f = false; foreach ($log as $i => $q) { if (strpos($q, $n) !== false) { $f = $i; break; } } if ($f === false || $f <= $at) return false; $at = $f; }
    return true;
}
function sb_hold($fid) { $r = jf_row('PENUMBRA_FILES', $fid); return $r ? array($r['HOLD_AT'], $r['HOLD_BY'], $r['HOLD_REASON']) : null; }
function sb_own($fid, $why = 'its own') { return jf_hold(array('file_id' => $fid, 'hold' => 1, 'reason' => $why)); }
function sb_all($on, $why = 'the report') { return jf_hold(array('all' => 1, 'hold' => $on ? 1 : 0) + ($on ? array('reason' => $why) : array())); }
function sb_b($r) { return is_array($r) ? jf_brief($r) : 'it did not run'; }
function sb_msg($r) { return is_array($r['j']) && isset($r['j']['message']) ? (string)$r['j']['message'] : ''; }
$sbAsk = strpos($BODIES['jfdel'], 'journalFilesRulesHold($oci, $rid, true);') !== false;   // does a hold ask for the report's row
$sbRepHold = function () { return $GLOBALS['DB']->one("SELECT * FROM PENUMBRA_FILES WHERE OWNER_KIND = 'report_hold'"); };

// ---- SB1 a file with a hold of its own, on a report on hold: its own released, the report's holds it, as the report's release finds it
jf_reset(true);
list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'own, then the report\'s'), $SMALL);
$r = jv_version('kim', $n1, $OTHER, 'v2.pdf'); $f2 = (int)jf_row('PENUMBRA_JOURNAL', $n1)['ATTACH_FILE_ID'];
sb_own($f2, 'case A'); sb_all(true, 'records request');
$h = $sbRepHold(); $was = array(sb_hold($f1), sb_hold($f2));
$r = jf_hold(array('file_id' => $f2, 'hold' => 0)); $a = jf_aud($r, 'JOURNAL_FILE_HOLD');
$rep = array($h['HOLD_AT'], 'adm', 'records request');
A('FS-own-release-report-holds', $was[1][2] === 'case A' && $r['code'] === 200 && sb_hold($f2) === $rep && ($r['j']['held'] ?? null) === true && ($r['j']['by_report'] ?? null) === true
    && ($r['j']['hold']['held'] ?? null) === 1, jf_brief($r) . json_encode(sb_hold($f2)));
A('FS-own-release-versions', $was[0][2] === 'case A' && sb_hold($f1) === $rep, json_encode(array($was, sb_hold($f1))));
A('FS-own-release-said', sb_msg($r) === 'Released the hold "v2.pdf" had of its own. The report\'s hold still holds it.'
    && $a && ($a['after']['by_report'] ?? null) === true && $a['row']['msg'] === 'Released its own hold on journal file "v2.pdf" of report jj: the report\'s hold holds it still', jf_brief($r) . json_encode($a));
$r = jf_hold(array('file_id' => $f2, 'hold' => 0));
A('FS-own-release-once', $r['code'] === 409 && $r['j']['code'] === 'report_hold' && sb_hold($f2) === $rep, jf_brief($r));
$r = sb_all(false);
A('FS-own-release-then-report', $r['code'] === 200 && (int)$r['j']['released'] === 1 && sb_hold($f2) === array(null, null, null) && sb_hold($f1) === array(null, null, null)
    && ($r['j']['hold']['held'] ?? null) === 0, jf_brief($r) . json_encode(array(sb_hold($f1), sb_hold($f2))));
$r1 = sb_own($f2, 'alone'); $r = jf_hold(array('file_id' => $f2, 'hold' => 0)); $a = jf_aud($r, 'JOURNAL_FILE_HOLD');
A('FS-own-release-alone', $r['code'] === 200 && sb_hold($f2) === array(null, null, null) && sb_hold($f1) === array(null, null, null) && ($r['j']['held'] ?? null) === false
    && ($r['j']['by_report'] ?? null) === false && !isset($a['after']['by_report']) && sb_msg($r) === 'Released the hold on "v2.pdf".', jf_brief($r));
// ...one in Deleted files: a private thread's is not deleted, a public one's old enough stays at the clean-up
jf_reset(true);
list($np, $fp) = jf_stored(array('IS_PRIVATE' => 1), $SMALL); list($no, $fo) = jf_stored(array('NOTE_TEXT' => 'old'), $OTHER);
sb_own($fp); sb_own($fo); jf_del($np, 'kim'); jf_del($no, 'kim'); sb_all(true);
$DB->x("UPDATE PENUMBRA_FILES SET DELETED_AT = '2026-11-01 08:00:00.000000' WHERE ID = ?", array($fo));
$r = jf_hold(array('file_id' => $fp, 'hold' => 0)); $r2 = jf_hold(array('file_id' => $fo, 'hold' => 0)); $j = jf_job();
A('FS-own-release-private-stays', $r['code'] === 200 && (int)$r['j']['private_deleted'] === 0 && jf_row('PENUMBRA_FILES', $fp) !== null && sb_hold($fp) === sb_hold($sbRepHold()['ID'])
    && sb_msg($r) === 'Released the hold a private thread\'s file had of its own. The report\'s hold still holds it.', jf_brief($r));
A('FS-own-release-cleanup', $r2['code'] === 200 && strpos(sb_msg($r2), 'next clean-up') === false && $j['code'] === 0 && jf_row('PENUMBRA_FILES', $fo) !== null && ($j['stats']['held_past'] ?? null) === 1, jf_brief($r2) . json_encode($j['stats']));
$r = sb_all(false);
A('FS-report-release-private-goes', $r['code'] === 200 && (int)$r['j']['private_deleted'] === 1 && jf_row('PENUMBRA_FILES', $fp) === null && (int)$r['j']['due'] === 1, jf_brief($r));

// ---- SB2 a live file of a private thread: held and released without its name, in the answer and in the audit (D7)
jf_reset(true);
list($n1, $f1) = jf_stored(array('IS_PRIVATE' => 1, 'ATTACH_NAME' => 'SECRET1.pdf'), $SMALL, null, array('FILE_NAME' => 'SECRET1.pdf'));
list($n2, $f2) = jf_stored(array('ATTACH_NAME' => 'SECRET2.pdf'), $SMALL, null, array('FILE_NAME' => 'SECRET2.pdf')); jf_note(array('PARENT_ID' => $n2, 'IS_PRIVATE' => 1, 'CREATED_BY' => 'zed'));
$n3 = jf_note(array('IS_PRIVATE' => 1)); list($n3r, $f3) = jf_stored(array('PARENT_ID' => $n3, 'ATTACH_NAME' => 'SECRET3.pdf'), $SMALL, null, array('FILE_NAME' => 'SECRET3.pdf'));
list($n4, $f4) = jf_stored(array('ATTACH_NAME' => 'open.pdf'), $SMALL, null, array('FILE_NAME' => 'open.pdf'));
$sbq = array('FS-private-own-flag' => $f1, 'FS-private-by-a-reply' => $f2, 'FS-private-by-its-root' => $f3);
foreach ($sbq as $id => $f) {
    $r = sb_own($f, 'case'); $x = sb_hold($f); $r2 = jf_hold(array('file_id' => $f, 'hold' => 0));
    $all = json_encode(array($r['j'], $r['audit'], $r2['j'], $r2['audit'], $r['logs'], $r2['logs']));
    A($id, $r['code'] === 200 && $r2['code'] === 200 && $x[2] === 'case' && strpos($all, 'SECRET') === false && sb_msg($r) === 'Put a private thread\'s file on hold.'
        && ($r['audit'][0]['msg'] ?? '') === 'Put a private thread\'s journal file of report jj on hold' && ($r2['audit'][0]['msg'] ?? '') === 'Released the hold on a private thread\'s journal file of report jj', $all);
    A($id . '-stays', jf_row('PENUMBRA_FILES', $f)['DELETED_AT'] === null && (int)($r2['j']['private_deleted'] ?? -1) === 0, jf_brief($r2));   // live: a release deletes no live file
}
$r = sb_own($f4, 'case');
A('FS-public-named', sb_msg($r) === 'Put "open.pdf" on hold.' && $r['audit'][0]['msg'] === 'Put journal file "open.pdf" of report jj on hold', jf_brief($r));
// its note deleted between the release's look and its write: a private thread's file held by nothing goes at once
sb_own($f1, 'case');
$t = sb_two(function () use ($f1) { return jf_hold(array('file_id' => $f1, 'hold' => 0)); }, function () use ($n1) { return jf_del($n1, 'kim'); }, '/^SELECT ID, FILE_NAME, NOTE_COPY/', false);
A('FS-release-just-deleted', $t['met'] && $t['second']['j']['status'] === 'success' && $t['first']['code'] === 200 && jf_row('PENUMBRA_FILES', $f1) === null && (int)$t['first']['j']['private_deleted'] === 1, sb_b($t['first']));

// ---- SB3 the files the caller cannot see: counted and said, and not given by their numbers
jf_reset(true);
list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'public'), $SMALL);
list($n2, $f2) = jf_stored(array('IS_PRIVATE' => 1, 'CREATED_BY' => 'zed'), $SMALL);
list($n3, $f3) = jf_stored(array('IS_PRIVATE' => 1, 'CREATED_BY' => 'zed', 'MENTIONS' => 'adm'), $SMALL);
list($n4, $f4) = jf_stored(array('NOTE_TEXT' => 'gone'), $OTHER); jf_del($n4, 'kim');
$f5 = jf_file(array('FILE_NAME' => 'no note.pdf'), $OTHER);   // a live file no note points at: in no thread
jf_note(array('REPORT_ID' => 200, 'IS_PRIVATE' => 1, 'CREATED_BY' => 'zed', 'ATTACH_FILE_ID' => 999));
$r = sb_own($f2, 'why it is held'); $r = sb_all(true);
A('FS-unseen-answer', ($r['j']['hold'] ?? null) !== null && $r['j']['hold']['files'] === 5 && $r['j']['hold']['deleted'] === 1 && $r['j']['hold']['held'] === 5 && ($r['j']['hold']['unseen'] ?? null) === 1, jf_brief($r));
$GLOBALS['currentUserKey'] = 'adm'; $vis = journalFileNotesVisible(100, 'adm');
$pi = journalFilesPanelInfo(jf_rep(), 'adm', true, $vis); $DB->endRequest();
A('FS-unseen-list', ($pi['hold']['unseen'] ?? null) === 1 && $pi['hold']['files'] === 5, json_encode($pi['hold'] ?? null));
A('FS-held-listed-only', isset($pi['held']) && array_keys($pi['held']) === array($f1, $f3) && strpos(json_encode($pi), 'why it is held') === false, json_encode($pi['held'] ?? null));
$pz = journalFilesPanelInfo(jf_rep(), 'zed', true, journalFileNotesVisible(100, 'zed')); $DB->endRequest();
A('FS-held-own-reason', is_array($pz['held'][$f2] ?? null) && $pz['held'][$f2]['reason'] === 'why it is held' && ($pz['held'][$f3] ?? null) === 'r', json_encode($pz['held'] ?? null));
$GLOBALS['currentUserKey'] = 'zed'; $hz = journalFilesHoldSummary(100); $DB->endRequest(); $GLOBALS['currentUserKey'] = 'adm';
A('FS-unseen-none', ($hz['unseen'] ?? null) === 0, json_encode($hz));

// ---- SB4 two at once: a hold and a new version, two holds, two releases
jf_reset(true);
list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL);
$sbVer = strpos((string)strstr($BODIES['jfdoc'], 'journalFileInsert($oci, $newMeta'), 'journalFilesRulesHold($oci, $rid);') !== false;   // does a new version ask for the report's row
$ver = function () use (&$n1) { return jv_version('kim', $n1, jf_bytes(4000, 'sbv'), 'v2.pdf'); };
$t = sb_two(function () use ($f1) { return sb_own($f1, 'case'); }, $ver, '/^SELECT ID, FILE_NAME, NOTE_COPY/', $sbVer);
$cur = (int)jf_row('PENUMBRA_JOURNAL', $n1)['ATTACH_FILE_ID'];
A('FS-hold-then-version', $t['met'] && $t['first']['code'] === 200 && ($t['second']['j']['status'] ?? '') === 'success' && $cur !== $f1 && sb_hold($cur)[2] === 'case' && sb_hold($f1)[2] === 'case', sb_b($t['first']) . json_encode(array(sb_hold($cur), sb_hold($f1))));
jf_reset(true);   // ...the version that went on without the row (somebody held it over 5 seconds)
list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL);
$t = sb_two(function () use ($f1) { return sb_own($f1, 'case'); }, $ver, '/^SELECT ID, FILE_NAME, NOTE_COPY/', false);
$cur = (int)jf_row('PENUMBRA_JOURNAL', $n1)['ATTACH_FILE_ID'];
A('FS-hold-on-old-version', $t['met'] && $cur !== $f1 && $t['first']['code'] === 409 && $t['first']['j']['code'] === 'changed' && sb_hold($cur) === array(null, null, null) && sb_hold($f1) === array(null, null, null)
    && !$t['first']['audit'] && !$t['first']['left_open'], sb_b($t['first']) . json_encode(array(sb_hold($cur), sb_hold($f1))));
jf_reset(true);
list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL); sb_own($f1, 'case'); $was = sb_hold($f1);
$t = sb_two(function () use ($f1) { return jf_hold(array('file_id' => $f1, 'hold' => 0)); }, $ver, '/^SELECT ID, FILE_NAME, NOTE_COPY/', false);
$cur = (int)jf_row('PENUMBRA_JOURNAL', $n1)['ATTACH_FILE_ID'];
A('FS-release-of-old-version', $t['met'] && $cur !== $f1 && $t['first']['code'] === 409 && $t['first']['j']['code'] === 'changed' && sb_hold($cur) === $was && sb_hold($f1) === $was && !$t['first']['audit'], sb_b($t['first']));
// two administrators put the report on hold at once: one hold, the other told; two release it: one release
jf_reset(true);
list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL);
$t = sb_two(function () { return sb_all(true, 'first'); }, function () { return jf_hold(array('all' => 1, 'hold' => 1, 'reason' => 'second'), 'adm2'); }, "/OWNER_KIND = 'report_hold' AND HOLD_AT IS NOT NULL ORDER BY ID/", $sbAsk);
A('FS-two-holds', $t['met'] && $t['second']['code'] === 200 && $t['first']['code'] === 409 && $t['first']['j']['code'] === 'held' && strpos(sb_msg($t['first']), 'by adm2') !== false
    && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'report_hold'") === 1 && sb_hold($f1)[2] === 'second', sb_b($t['first']));
$t = sb_two(function () { return sb_all(false); }, function () { return sb_all(false); }, "/OWNER_KIND = 'report_hold' AND HOLD_AT IS NOT NULL ORDER BY ID/", $sbAsk);
A('FS-two-releases', $t['met'] && $t['second']['code'] === 200 && $t['first']['code'] === 409 && $t['first']['j']['code'] === 'not_held' && !$t['first']['audit'], sb_b($t['first']));
$t = sb_two(function () { return sb_all(true, 'late'); }, function () { return sb_all(true, 'early'); }, '/' . preg_quote($SB_LOCK, '/') . '/', $sbAsk);
A('FS-two-holds-waits', $t['met'] && $t['waited'] && $t['first']['code'] === 200 && $t['second']['code'] === 409 && sb_hold($f1)[2] === 'late', sb_b($t['first']) . sb_b($t['second']));
// the row is asked for before anything is read again or written; not to be had: nothing changes
jf_reset(true); list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL);
$k = count($DB->log); sb_all(true); $lg = array_slice($DB->log, $k); foreach ($lg as $i => $q) { if (strpos($q, $SB_LOCK) !== false) { $lg = array_slice($lg, $i); break; } }
A('FS-hold-lock-order', sb_order($lg, array($SB_LOCK, "OWNER_KIND = 'report_hold' AND HOLD_AT IS NOT NULL ORDER BY ID", 'INSERT INTO PENUMBRA_FILES', 'UPDATE PENUMBRA_FILES SET HOLD_AT')) && strpos($lg[0], ' WAIT 10') !== false, json_encode(array_slice($lg, 0, 4)));
$DB->fail = function ($sql) use ($SB_LOCK) { return strpos($sql, $SB_LOCK) !== false; }; $r = sb_all(false);
A('FS-hold-lock-refused', $r['code'] === 500 && sb_msg($r) === 'The hold could not be changed. Nothing was changed: try again.' && sb_hold($f1)[0] !== null && !$r['audit'] && !$r['left_open'], jf_brief($r));

// ---- SB5 a file added while the report is put on hold: held, at whatever moment
$BASE = null;
foreach (array('stored' => '/^\s*INSERT INTO PENUMBRA_FILES/', 'looked' => "/OWNER_KIND = 'report_hold' AND HOLD_AT IS NOT NULL ORDER BY ID/", 'written' => '/^\s*INSERT INTO PENUMBRA_JOURNAL\b/') as $m => $re) {
    jf_reset(true); list($n0, $f0) = jf_stored(array('NOTE_TEXT' => 'earlier'), $SMALL);
    $t = sb_two(function () { return jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'sba'), 'Signed.pdf')); }, function () { return sb_all(true, 'legal'); }, $re, $sbAsk, $f0);
    $x = $DB->one("SELECT * FROM PENUMBRA_FILES WHERE FILE_NAME = 'Signed.pdf'"); $h = $sbRepHold();
    A('FS-add-while-held-' . $m, $t['met'] && $t['second']['code'] === 200 && $t['first']['j']['status'] === 'success' && $x && (int)$x['REPORT_ID'] === 100 && $x['HOLD_REASON'] === 'legal' && $x['HOLD_AT'] === $h['HOLD_AT']
        && $t['waited'] === ($m !== 'stored'), json_encode(array($t['waited'], $x ? $x['HOLD_REASON'] : 'none')) . sb_b($t['second']));
}
// the order: the bytes, the key record, the report's row, what is read under it, the note
jf_reset(true); $GLOBALS['JF_KEYCOLS'] = array('ID');
$row = array('scope' => 'row', 'row_key' => '7', 'row_snapshot' => '');
jf_run('add', 'kim', array('body' => $row + array('report_id' => 'jj', 'note_text' => 'first')));   // the key recorded
$KREC = 'FROM PENUMBRA_JOURNAL_TOGGLE WHERE REPORT_ID = :hrid AND TOGGLE_KEY = :hkf';
$k = count($DB->log); $r = jf_run('add', 'kim', jf_upload($SMALL, 'row.pdf', $row)); $lg = array_slice($DB->log, $k);
A('FS-add-order', $r['j']['status'] === 'success' && sb_order($lg, array('INSERT INTO PENUMBRA_FILES', $KREC, $SB_LOCK, "OWNER_KIND = 'report_hold'", 'INSERT INTO PENUMBRA_JOURNAL')), jf_brief($r) . json_encode(array_map(function ($q) { return substr($q, 0, 70); }, $lg)));
$k = count($DB->log); $r = jf_run('add', 'kim', array('body' => $row + array('report_id' => 'jj', 'note_text' => 'text'))); $lg = array_slice($DB->log, $k);
A('FS-add-text-filed', $r['j']['status'] === 'success' && sb_order($lg, array($KREC, 'INSERT INTO PENUMBRA_JOURNAL')), jf_brief($r));
$nw = array(jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES'), jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL'));
$DB->after = function ($sql, $db) { if (stripos(ltrim($sql), 'INSERT INTO PENUMBRA_FILES') === 0) $db->db->exec("UPDATE PENUMBRA_JOURNAL_TOGGLE SET ROW_KEY = 'other key' WHERE STATE = " . (int)JOURNAL_KEYFILE_STATE); };
$r = jf_run('add', 'kim', jf_upload($OTHER, 'row2.pdf', $row));
A('FS-add-key-changed', ($r['j']['status'] ?? '') === 'error' && strpos(sb_msg($r), 'key columns changed') !== false && array(jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES'), jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL')) === $nw && !$r['left_open'], jf_brief($r));
unset($GLOBALS['JF_KEYCOLS']);
// the row not to be had for 5 seconds: saved, and its hold looked at once more
jf_reset(true); list($n0, $f0) = jf_stored(array('NOTE_TEXT' => 'earlier'), $SMALL);
$no = 0; $DB->fail = function ($sql) use (&$no, $SB_LOCK) { return strpos($sql, $SB_LOCK) !== false && $no++ === 0; };
$t = sb_two(function () { return jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'sbb'), 'Late.pdf')); }, function () { return sb_all(true, 'legal'); }, '/^\s*INSERT INTO PENUMBRA_JOURNAL\b/', $sbAsk, $f0);
$x = $DB->one("SELECT * FROM PENUMBRA_FILES WHERE FILE_NAME = 'Late.pdf'");
A('FS-add-late-held', $t['met'] && !$t['waited'] && $no === 2 && $t['first']['j']['status'] === 'success' && $x && $x['HOLD_REASON'] === 'legal' && !$t['first']['left_open'], sb_b($t['first']) . json_encode(array($no, $x ? $x['HOLD_REASON'] : 'none')));
$DB->fail = function ($sql) use ($SB_LOCK) { return strpos($sql, $SB_LOCK) !== false; };
$r = jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'sbc'), 'Never.pdf')); $x = $DB->one("SELECT * FROM PENUMBRA_FILES WHERE FILE_NAME = 'Never.pdf'");
A('FS-add-without-row', $r['j']['status'] === 'success' && $x && $x['HOLD_REASON'] === 'legal' && count(preg_grep('/its row could not be held/', $r['logs'])) === 2 && !$r['left_open'], jf_brief($r) . json_encode($r['logs']));
// ...the second look by itself: committed there; a commit the database does not take, or a lock not to be had, never fails the upload
jf_reset(true); sb_all(true, 'legal'); list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL); $o = array(); $GLOBALS['LOGS'] = array();
if (function_exists('journalFileHoldLate')) {
    $GLOBALS['JF_COMMIT_FAIL'] = true; try { journalFileHoldLate('oci', $f1, 100, array('rev' => '')); } catch (Throwable $e) { $o[] = 'threw'; } $GLOBALS['JF_COMMIT_FAIL'] = false; $o[] = $DB->dirty; $DB->endRequest();
    $o[] = sb_hold($f1)[2]; $o[] = count($GLOBALS['LOGS']);
    journalFileHoldLate('oci', $f1, 100, array('rev' => '')); $DB->endRequest(); $o[] = sb_hold($f1)[2];
}
A('FS-add-second-look', $o === array(false, null, 1, 'legal'), json_encode($o));
// a new version of a file nothing holds, on a report on hold
jf_reset(true); sb_all(true, 'legal'); list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL);
$r = jv_version('kim', $n1, $OTHER, 'v2.pdf'); $cur = (int)jf_row('PENUMBRA_JOURNAL', $n1)['ATTACH_FILE_ID'];
A('FS-version-held', $r['j']['status'] === 'success' && $cur !== $f1 && sb_hold($cur) === sb_hold($sbRepHold()['ID']), jf_brief($r) . json_encode(sb_hold($cur)));

// ---- SB6 what a hold's answer and its audit row say of the files
$sbw = array(
    0 => array('The report\'s 3 files are on hold. Files added from now on are held too, until the hold is released.', '(3 files)', 'The hold is released: 3 files are held by it no longer.'),
    1 => array('The report\'s 3 files are on hold (1 was already, on its own). Files added from now on are held too, until the hold is released.', '(3 files, 1 of them on hold on its own already)', 'The hold is released: 2 files are held by it no longer. One file stays on hold on its own.'),
    2 => array('The report\'s 3 files are on hold (2 were already, on their own). Files added from now on are held too, until the hold is released.', '(3 files, 2 of them on hold on their own already)', 'The hold is released: 1 file is held by it no longer. 2 files stay on hold on their own.'),
    3 => array('The report\'s 3 files are on hold (all were already, on their own). Files added from now on are held too, until the hold is released.', '(3 files, on hold on their own already)', 'The hold is released. 3 files stay on hold on their own.'));
foreach ($sbw as $k => $w) {
    jf_reset(true); $fs = array();
    for ($i = 0; $i < 3; $i++) { list($x, $fs[]) = jf_stored(array('NOTE_TEXT' => 'n' . $i), jf_bytes(900 + $i, 'sbw')); }
    for ($i = 0; $i < $k; $i++) sb_own($fs[$i]);
    $r = sb_all(true); $a = jf_aud($r, 'JOURNAL_FILE_HOLD');
    A('FS-hold-words-' . $k, sb_msg($r) === $w[0] && (int)$r['j']['held'] === 3 - $k && $a && $a['row']['msg'] === 'Put the journal files of report jj on hold ' . $w[1] && (int)$a['after']['files'] === 3 - $k
        && (int)($a['after']['held_before'] ?? 0) === $k, sb_msg($r) . ' | ' . ($a ? $a['row']['msg'] : ''));
    $r = sb_all(false);
    A('FS-release-words-' . $k, sb_msg($r) === $w[2], sb_msg($r));
}
jf_reset(true); $r = sb_all(true);
A('FS-hold-words-no-files', sb_msg($r) === 'The report is on hold. It has no files yet: files added from now on are held, until the hold is released.' && $r['j']['hold']['held'] === 0, sb_msg($r));
$r = sb_all(false); A('FS-release-words-no-files', sb_msg($r) === 'The hold is released.', sb_msg($r));
list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'one'), $SMALL); $r = sb_all(true);
A('FS-hold-words-one', sb_msg($r) === 'The report\'s file is on hold. Files added from now on are held too, until the hold is released.', sb_msg($r)); sb_all(false);
sb_own($f1); $r = sb_all(true); $a = jf_aud($r, 'JOURNAL_FILE_HOLD');
A('FS-hold-words-one-own', sb_msg($r) === 'The report\'s file is on hold (it was already, on its own). Files added from now on are held too, until the hold is released.'
    && $a['row']['msg'] === 'Put the journal files of report jj on hold (1 file, on hold on its own already)', sb_msg($r) . json_encode($a));
// deleted files past their days: due, or kept by their keep periods - all of them counted, also past the newest 300
jf_reset(true);
$one = jf_file(array('DELETED_AT' => '2026-11-01 08:00:00.000000', 'RETAIN_UNTIL' => '2031-01-01'), 'k'); sb_all(true); $r = sb_all(false);
A('FS-release-words-kept', sb_msg($r) === 'The hold is released: 1 file is held by it no longer. A deleted file stays in Deleted files to the end of its keep period.', sb_msg($r));
$DB->x('UPDATE PENUMBRA_FILES SET RETAIN_UNTIL = NULL');
for ($i = 0; $i < 310; $i++) jf_file(array('DELETED_AT' => '2026-12-18 08:00:00.000000'), 'k' . $i);
for ($i = 0; $i < 2; $i++) jf_file(array('DELETED_AT' => '2026-11-02 08:00:00.000000', 'RETAIN_UNTIL' => '2031-01-01'), 'm' . $i);
jf_file(array('DELETED_AT' => '2026-11-03 08:00:00.000000', 'HOLD_AT' => '2026-11-04 08:00:00.000000', 'HOLD_BY' => 'pat', 'HOLD_REASON' => 'its own'), 'o');   // held on its own: not due
sb_all(true); $r = sb_all(false); $a = jf_aud($r, 'JOURNAL_FILE_HOLD');
A('FS-release-due-all', (int)$r['j']['due'] === 1 && (int)$a['after']['due'] === 1 && sb_msg($r) === 'The hold is released: 313 files are held by it no longer. One file stays on hold on its own. A deleted file kept over 30 days goes at the next clean-up.'
    . ' 2 more stay in Deleted files to the end of their keep periods.', jf_brief($r));

// ---- SB7 a read that fails after the commit: it is saved, answered so, and in the audit
foreach (array('one' => array('file_id' => 0, 'hold' => 1, 'reason' => 'r'), 'one-off' => array('file_id' => 0, 'hold' => 0), 'all' => array('all' => 1, 'hold' => 1, 'reason' => 'r'), 'all-off' => array('all' => 1, 'hold' => 0)) as $m => $b) {
    jf_reset(true); list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL);
    if ($m === 'one-off') sb_own($f1); if ($m === 'all-off') sb_all(true);
    if (isset($b['file_id'])) $b['file_id'] = $f1;
    $DB->fail = function ($sql) { return strpos($sql, 'COUNT(DELETED_AT) AS KEPT') !== false || strpos($sql, 'AS DUE') !== false || (strpos($sql, 'NOTE_COPY, VERSION_OF, VERSION_NO') !== false && strpos($sql, 'FETCH FIRST 300') !== false); };
    $r = jf_hold($b); $x = sb_hold($f1);
    A('FS-saved-is-said-' . $m, $r['code'] === 200 && $r['thrown'] === '' && ($r['j']['status'] ?? '') === 'success' && array_key_exists('hold', $r['j']) && $r['j']['hold'] === null
        && ($x[0] !== null) === !empty($b['hold']) && jf_aud($r, 'JOURNAL_FILE_HOLD') && $r['logs'], jf_brief($r));
    if ($m === 'all') A('FS-saved-is-said-count', sb_msg($r) === 'The report\'s file is on hold. Files added from now on are held too, until the hold is released.', sb_msg($r));
}
// a commit the database does not take is never answered as saved
foreach (array('edit') as $ac) if (!isset($BODIES[$ac])) $BODIES[$ac] = jf_lift($MJ, "if (\$action === '$ac') {", false);
foreach (array('journalSharedHasReplies', 'journalTagNotesVisible') as $fn) { if (!function_exists($fn)) { $code = jf_lift($MJ, "function $fn(", true); if ($code !== '') eval($code); } }
jf_reset(true); $GLOBALS['JF_COMMIT_FAIL'] = true;
$r = jf_run('add', 'kim', array('body' => array('report_id' => 'jj', 'note_text' => 'only words')));
A('FS-commit-text-note', ($r['j']['status'] ?? '') !== 'success' && $r['thrown'] !== '' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0 && !$r['left_open'], jf_brief($r));
$GLOBALS['JF_COMMIT_FAIL'] = false;
$r = jf_run('add', 'kim', array('body' => array('report_id' => 'jj', 'note_text' => 'only words')));
A('FS-text-note', ($r['j']['status'] ?? '') === 'success' && jf_n("SELECT COUNT(*) FROM PENUMBRA_JOURNAL WHERE NOTE_TEXT = 'only words'") === 1 && !$r['left_open'], jf_brief($r));
$n1 = jf_n('SELECT MAX(ID) FROM PENUMBRA_JOURNAL'); $GLOBALS['JF_COMMIT_FAIL'] = true;
$r = jf_run('edit', 'kim', array('body' => array('note_id' => $n1, 'note_text' => 'other words')));
A('FS-commit-edit', ($r['j']['status'] ?? '') !== 'success' && $r['thrown'] !== '' && jf_row('PENUMBRA_JOURNAL', $n1)['NOTE_TEXT'] === 'only words' && !$r['left_open'], jf_brief($r));
$GLOBALS['JF_COMMIT_FAIL'] = false;
$r = jf_run('edit', 'kim', array('body' => array('note_id' => $n1, 'note_text' => 'other words')));
A('FS-edit', ($r['j']['status'] ?? '') === 'success' && jf_row('PENUMBRA_JOURNAL', $n1)['NOTE_TEXT'] === 'other words', jf_brief($r));
A('FS-commits-looked-at', preg_match_all('/oci_commit\(/', $MJ) > 20 && !preg_match('/^\s*@?oci_commit\(/m', $MJ), implode(' | ', preg_grep('/^\s*@?oci_commit\(/', explode("\n", $MJ))));

// ---- SB8 one download, one audit row: a first part asked for again after a failed try
function sb_part($nid, $range, $again = false, $if = '') {
    $r = jf_run('attachment', 'kim', array('method' => 'GET', 'get' => array('note_id' => (string)$nid) + ($again ? array('again' => '1') : array()), 'server' => array('HTTP_RANGE' => 'bytes=' . $range) + ($if !== '' ? array('HTTP_IF_RANGE' => '"' . $if . '"') : array())));
    return array($r['code'], count(array_filter($r['audit'], function ($a) { return $a['action'] === 'JOURNAL_FILE'; })));
}
jf_reset(true); $GLOBALS['JF_SESS'] = true; $_SESSION = array();
list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL); $sha = hash('sha256', $SMALL);
$o = array(sb_part($n1, '0-29999'), sb_part($n1, '0-29999', true), sb_part($n1, '0-29999', true), sb_part($n1, '30000-69999', false, $sha), sb_part($n1, '30000-69999', false, $sha));
A('FS-again-one-row', $o === array(array(206, 1), array(206, 0), array(206, 0), array(206, 0), array(206, 0)), json_encode($o));
$o = sb_part($n1, '0-29999');
A('FS-second-download-counts', $o === array(206, 1), json_encode($o));
foreach ($_SESSION['pnb_jrn_fileparts'] as $k => $v) $_SESSION['pnb_jrn_fileparts'][$k] = time() - 1200;   // a download twenty minutes ago
$o = array(sb_part($n1, '0-29999', true), sb_part($n1, '0-29999', true));   // the try before this one never reached the audit
A('FS-again-of-an-earlier-download', $o === array(array(206, 1), array(206, 0)), json_encode($o));
$_SESSION = array(); $o = sb_part($n1, '0-29999', true);
A('FS-again-first-seen', $o === array(206, 1), json_encode($o));
$GLOBALS['JF_SESS'] = false; $o = sb_part($n1, '0-29999', true);
A('FS-again-no-session', $o === array(206, 1), json_encode($o));
$_SESSION = array();

// ---- SB9 a file's history: over its versions, its notes and its report's number; long audit rows; who added it
function sb_kinds($r) { return is_array($r['j']) && isset($r['j']['events']) ? array_map(function ($e) { return $e['kind']; }, $r['j']['events']) : null; }
jf_reset(true);
list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL);
sb_own($f1, 'audit'); jf_hold(array('file_id' => $f1, 'hold' => 0)); sb_own($f1, 'subpoena'); jf_get($n1, 'lee');
$r = jv_version('kim', $n1, $OTHER, 'v2.pdf'); $f2 = (int)jf_row('PENUMBRA_JOURNAL', $n1)['ATTACH_FILE_ID'];
foreach (array($f1 * 10 + 1, $f2 * 10 + 1) as $z) logPenumbraAudit(null, 'JOURNAL_FILE_HOLD', null, json_encode(array('report_id' => 100, 'short_id' => 'jj', 'scope' => 'file', 'file_id' => $z, 'hold' => 1, 'reason' => 'another file')), 'x');
$r = jy_hist('adm', array('note_id' => $n1), true);
A('FS-history-holds-of-earlier-versions', sb_kinds($r) === array('version', 'download', 'hold', 'release', 'hold', 'added') && $r['j']['events'][2]['reason'] === 'subpoena' && strpos(json_encode($r['j']), 'another file') === false, json_encode(sb_kinds($r)));
$r = jy_hist('owner', array('note_id' => $n1));
A('FS-history-holds-admins-only', sb_kinds($r) === array('version', 'download', 'added') && strpos(json_encode($r['j']), 'subpoena') === false, json_encode(sb_kinds($r)));
// the file goes to a reply (a Shared note saved by another person): what happened under its first note's number stays its own
$n2 = jf_note(array('PARENT_ID' => $n1, 'ATTACH_NAME' => 'v2.pdf', 'ATTACH_MIME' => 'application/pdf', 'ATTACH_SIZE' => strlen($OTHER), 'ATTACH_FILE_ID' => $f2));
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_NAME = NULL, ATTACH_MIME = NULL, ATTACH_SIZE = NULL, ATTACH_FILE_ID = NULL WHERE ID = ?', array($n1));
$z = jz_zip('pat', array($n2));
$r = jy_hist('owner', array('note_id' => $n2));
A('FS-history-moved-note', sb_kinds($r) === array('zip', 'version', 'download', 'added'), json_encode(sb_kinds($r)));
// a zip of the first version alone, found once a second one is there
jf_reset(true); list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL); jz_zip('pat', array($n1)); jv_version('kim', $n1, $OTHER, 'v2.pdf'); $f2 = (int)jf_row('PENUMBRA_JOURNAL', $n1)['ATTACH_FILE_ID'];
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_FILE_ID = NULL, ATTACH_NAME = NULL WHERE ID = ?', array($n1));
$n2 = jf_note(array('ATTACH_NAME' => 'v2.pdf', 'ATTACH_MIME' => 'application/pdf', 'ATTACH_SIZE' => strlen($OTHER), 'ATTACH_FILE_ID' => $f2));
$r = jy_hist('owner', array('note_id' => $n2));
A('FS-history-zip-of-earlier', sb_kinds($r) === array('version', 'zip', 'added'), json_encode(sb_kinds($r)));
// the report deleted and restored: it has a new number, and the file's own holds name the old one
jf_reset(true); list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL); sb_all(true, 'old report hold'); sb_all(false); sb_own($f1, 'before');
$DB->x('UPDATE PENUMBRA_FILES SET REPORT_ID = 101'); $DB->x('UPDATE PENUMBRA_JOURNAL SET REPORT_ID = 101'); $DB->x('UPDATE NC_REPORTING.PENUMBRA_AUDIT SET REPORT_ID = 101 WHERE REPORT_ID = 100'); $GLOBALS['JF_RID'] = 101;
$r = jy_hist('adm', array('note_id' => $n1), true);
A('FS-history-new-number', sb_kinds($r) === array('hold', 'added') && $r['j']['events'][0]['reason'] === 'before', json_encode($r['j']['events'] ?? null));
// rows longer than 4,000 characters: read whole
jf_reset(true); list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL);
$why = str_repeat("\xD0\x9F\xD1\x80\xD0\xBE", 330); sb_own($f1, $why);
$many = array(); for ($i = 0; $i < 60; $i++) $many[] = array('file_id' => 5000 + $i, 'note_id' => 6000 + $i, 'was_note_id' => 6000 + $i, 'name' => 'a file with a name of some length ' . $i . '.pdf');
logPenumbraAudit(100, 'JOURNAL_RESTORE', null, json_encode(array('files' => array_merge($many, array(array('file_id' => $f1, 'note_id' => $n1, 'was_note_id' => $n1, 'name' => 'scan.pdf'))))), 'x');
$many[3]['name'] = 'trap ' . $f1 . ':y.pdf';
logPenumbraAudit(100, 'JOURNAL_RESTORE', null, json_encode(array('files' => $many)), 'x');
$len = jf_n('SELECT MIN(DBMS_LOB_GETLENGTH("AFTER")) FROM NC_REPORTING.PENUMBRA_AUDIT');
$r = jy_hist('adm', array('note_id' => $n1), true);
A('FS-history-long-rows', $len > 4000 && sb_kinds($r) === array('restored', 'hold', 'added') && $r['j']['events'][1]['reason'] === $why && $r['j']['partial'] === false, $len . json_encode(sb_kinds($r)));
// added: its first version's time and person, live and deleted, whatever its note's are now; the report's holds since then
jf_reset(true); list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL); $at = substr((string)jf_row('PENUMBRA_FILES', $f1)['CREATED_AT'], 0, 19);
sb_all(true, 'since'); sb_all(false); jv_version('owner', $n1, $OTHER, 'v2.pdf');
$DB->x("UPDATE PENUMBRA_JOURNAL SET CREATED_AT = '2026-12-19 10:40:00.000000', CREATED_BY = 'lee' WHERE ID = ?", array($n1));   // the Shared note saved again, by another person
$r = jy_hist('adm', array('note_id' => $n1), true); $e = is_array($r['j']) ? end($r['j']['events']) : null;
A('FS-history-added-live', sb_kinds($r) === array('version', 'release', 'hold', 'added') && $e['by'] === 'kim' && $e['at'] === $at && $r['j']['file']['added_by'] === 'kim' && $r['j']['file']['added_at'] === $at, json_encode($r['j']['events'] ?? null));
$f2 = (int)jf_row('PENUMBRA_JOURNAL', $n1)['ATTACH_FILE_ID']; $d = jf_del($n1, 'lee'); $r = jy_hist('adm', array('file_id' => $f2), true); $e = is_array($r['j']) && isset($r['j']['events']) ? end($r['j']['events']) : null;
A('FS-history-added-deleted', $e && $e['by'] === 'kim' && $e['at'] === $at && $r['j']['file']['added_by'] === 'kim' && $r['j']['events'][0]['kind'] === 'deleted', jf_brief($d) . jf_brief($r));
// an earlier version refused (damaged): which one
jf_reset(true); list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x'), $SMALL); jv_version('kim', $n1, $OTHER, 'v2.pdf');
$DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array(jf_bytes(strlen($SMALL), 'bad'), $f1));
$g = jf_run('attachment', 'lee', array('method' => 'GET', 'get' => array('note_id' => (string)$n1, 'vid' => (string)$f1)));
$GLOBALS['JF_NOVIEW'] = true; jf_get($n1, 'zed'); $GLOBALS['JF_NOVIEW'] = false;
$r = jy_hist('owner', array('note_id' => $n1)); $e = $r['j']['events'] ?? array();
A('FS-history-refused-version', $g['code'] === 500 && sb_kinds($r) === array('refused', 'refused', 'version', 'added') && ($e[1]['version'] ?? null) === 1 && $e[1]['why'] === 'checksum' && !isset($e[0]['version']), json_encode($e));

// ============================================================================================ SA: fsweep, notes: delete, edit, private, clear, Deleted files, restore, the purges
// (2026-12-23, fsweep) The notes' half of the file store, as a sweep of it found it: what a delete, an edit, a change of who sees a
// thread, a clear, a restore and a purge leave behind - alone, and with another person's request in the middle of them. The
// harness has one connection, so a lock holds nobody: sa_race runs the other request after a given statement, or, when this
// one holds the notes by then, once it has ended - as Oracle makes it wait - and sa_took says what was taken, in which order.
$saBodies = $BODIES;   // put back at the section's end
foreach (array('edit', 'set_private') as $ac) $BODIES[$ac] = jf_lift($MJ, "if (\$action === '$ac') {", false);
$BODIES['edit'] = str_replace('journalSendMentionEmail(', 'sa_mail(', $BODIES['edit']);
if (!function_exists('journalSharedHasReplies')) { $saC = jf_lift($MJ, 'function journalSharedHasReplies(', true); if ($saC !== '') eval($saC); }
function sa_mail($uid, $name, $by, $an, $report, $text) { $GLOBALS['SA_MAIL'][$uid] = $text; return true; }
function sa_edit($nid, $user, $text, array $more = array(), $admin = false) { return jf_run('edit', $user, array('body' => array('note_id' => $nid, 'note_text' => $text) + $more, 'admin' => $admin)); }
function sa_private($nid, $user = 'kim', $want = 1, array $more = array()) { return jf_run('set_private', $user, array('body' => array('note_id' => $nid, 'private' => $want) + $more)); }
function sa_wipe() { return jf_run('wipe_notes', 'adm', array('body' => array('report_id' => 'jj'), 'admin' => true)); }
function sa_vget($fid, $vid, $user, $admin = false) { return jf_run('attachment', $user, array('get' => array('file_id' => (string)$fid, 'vid' => (string)$vid), 'method' => 'GET', 'admin' => $admin)); }
function sa_copy($fid) { $f = jf_row('PENUMBRA_FILES', $fid); return ($f && $f['NOTE_COPY'] !== null) ? json_decode((string)$f['NOTE_COPY'], true) : null; }
function sa_mark($fid, $nid, $as = null) { $c = sa_copy($fid); return is_array($c) && array_keys($c) === array('private', 'ID', 'deleted_as') && $c['private'] === 1 && $c['ID'] === $nid && ($as === null || $c['deleted_as'] === $as); }   // a private thread's: this and no more
function sa_ok($r) { return $r && $r['thrown'] === '' && isset($r['j']['status']) && $r['j']['status'] === 'success'; }
function sa_gone($r) { return $r && $r['code'] === 404 && isset($r['j']['message']) && $r['j']['message'] === 'Note not found.'; }
function sa_msg($r) { return $r ? ($r['thrown'] !== '' ? 'thrown: ' . $r['thrown'] : $r['code'] . ' ' . (isset($r['j']['message']) ? $r['j']['message'] : $r['out'])) : 'never ran'; }
function sa_all($a) { return json_encode($a, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE); }
// $other, another person's whole request, right after the $nth statement of $mine that has $match ('' any one) - or once $mine has ended,
// when it holds the notes ($locks: these tables) by then. The other's answer in SA_OTHER (null: it never ran), SA_WAITED: it had to wait
function sa_race($match, callable $other, callable $mine, $nth = 1, $locks = 'PENUMBRA_JOURNAL') {
    global $DB;
    $GLOBALS['SA_OTHER'] = null; $GLOBALS['SA_WAITED'] = false;
    $seen = 0; $done = false; $held = false;
    $DB->after = function ($sql, $db) use ($match, $other, $nth, $locks, &$seen, &$done, &$held) {
        if ($done) return;
        if (preg_match('/\bFROM\s+(' . $locks . ')\b.*\bFOR UPDATE\b/is', $sql) || preg_match('/^\s*(UPDATE|DELETE FROM)\s+(' . $locks . ')\b/i', $sql)) $held = true;
        if (($match !== '' && stripos($sql, $match) === false) || ++$seen < $nth) return;
        $done = true;
        if ($held) { $GLOBALS['SA_WAITED'] = true; return; }
        $req = array($_GET, $_POST, $_FILES, $_SERVER['REQUEST_METHOD']); $g = array();
        foreach (array('AUDIT', 'HDR', 'CODE', 'LOGS', 'CARD', 'WARN', 'currentUserKey', 'JF_LOBWRITES', 'JF_LOBWRITE_SIZES') as $k) $g[$k] = isset($GLOBALS[$k]) ? $GLOBALS[$k] : null;
        $hooks = array($db->after, $db->fail, $db->spoil); $db->after = $db->fail = $db->spoil = null;
        $GLOBALS['SA_OTHER'] = $other();
        list($_GET, $_POST, $_FILES, $_SERVER['REQUEST_METHOD']) = $req; foreach ($g as $k => $v) $GLOBALS[$k] = $v;
        list($db->after, $db->fail, $db->spoil) = $hooks;
    };
    $r = $mine();
    $DB->after = null;
    if ($GLOBALS['SA_WAITED']) $GLOBALS['SA_OTHER'] = $other();
    return $r;
}
// ...after every statement of $mine in turn: $build makes a clean store and gives what both work on, $bad says what is wrong ('' nothing). array(how many, what)
function sa_everywhere(callable $build, callable $other, callable $mine, callable $bad, $locks = 'PENUMBRA_JOURNAL') {
    $n = 0; $say = array();
    for ($k = 1; $k <= 60; $k++) {
        $x = $build();
        $r = sa_race('', function () use ($other, $x) { return $other($x); }, function () use ($mine, $x) { return $mine($x); }, $k, $locks);
        if ($GLOBALS['SA_OTHER'] === null) break;
        $n++;
        $b = $bad($r, $GLOBALS['SA_OTHER'], $x);
        if ($b !== '') $say[] = "after statement $k: $b (this: " . sa_msg($r) . ' | the other' . ($GLOBALS['SA_WAITED'] ? ', having waited' : '') . ': ' . sa_msg($GLOBALS['SA_OTHER']) . ')';
    }
    return array($n, $say);
}
// what $mine took, in order: k the key record, r the report's row, n notes, f files by a SELECT ... FOR UPDATE; K R N F by changing them
function sa_took(callable $mine) {
    global $DB; $n0 = count($DB->log); $o = '';
    $GLOBALS['SA_R'] = $mine();
    foreach (array_slice($DB->log, $n0) as $s) {
        $lock = preg_match('/^\s*SELECT\b.*?\bFROM\s+(PENUMBRA_\w+).*\bFOR UPDATE\b/is', $s, $m);
        if (!$lock && !preg_match('/^\s*(?:UPDATE|DELETE FROM)\s+(PENUMBRA_\w+)/i', $s, $m)) continue;
        $c = array('PENUMBRA_JOURNAL_TOGGLE' => 'k', 'PENUMBRA_REPORTS' => 'r', 'PENUMBRA_JOURNAL' => 'n', 'PENUMBRA_FILES' => 'f');
        $c = isset($c[$m[1]]) ? $c[$m[1]] : ''; if (!$lock) $c = strtoupper($c);
        if ($c !== '' && strpos($o, $c) === false) $o .= $c;
    }
    return $o;
}
function sa_live() { return jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES f WHERE f.OWNER_KIND = 'note' AND f.DELETED_AT IS NULL AND NOT EXISTS (SELECT 1 FROM PENUMBRA_JOURNAL j WHERE j.ATTACH_FILE_ID = f.ID)"); }   // live, on no note
$saSafe = preg_match('/^    \$safe_messages = array\(.*?^    \);/ms', $MJ, $saM) ? eval($saM[0] . ' return $safe_messages;') : array();   // the sentences the page is told as they are
function sa_said($r) { return $r['thrown'] !== '' && in_array($r['thrown'], $GLOBALS['saSafe'], true); }

// ---- SA1 a thread is private when any note of it is: a reply that reads as public is deleted, and edited, as a private one
$saMixed = function (array $fc = array()) {   // a public first note, a private reply, and a reply that reads as public with a file
    jf_reset(true);
    $root = jf_note(array('NOTE_TEXT' => 'root')); jf_note(array('NOTE_TEXT' => 'whisper', 'PARENT_ID' => $root, 'IS_PRIVATE' => 1, 'CREATED_BY' => 'lee', 'AUTHOR_NAME' => 'Lee Park'));
    list($rep, $fid) = jf_stored(array('NOTE_TEXT' => 'the settlement', 'PARENT_ID' => $root, 'ATTACH_NAME' => 'medical.pdf'), $GLOBALS['SMALL'], null, array('FILE_NAME' => 'medical.pdf') + $fc);
    return array($root, $rep, $fid);
};
list($root, $rep, $fid) = $saMixed();
$r = jf_del($rep, 'kim'); $a = jf_aud($r, 'JOURNAL_DELETE');
A('FS-del-mixed-goes', sa_ok($r) && $r['j']['message'] === 'Note deleted.' && (int)$r['j']['files_kept'] === 0 && jf_row('PENUMBRA_FILES', $fid) === null, jf_brief($r));
A('FS-del-mixed-audit', $a && strpos(sa_all($a['row']), 'settlement') === false && strpos(sa_all($a['row']), 'medical') === false && strpos((string)$a['row']['before'], '"PRIVATE":1') !== false, $a ? sa_all($a['row']) : 'no audit');
list($root, $rep, $fid) = $saMixed(array('HOLD_AT' => '2026-12-18 08:00:00.000000', 'HOLD_BY' => 'adm', 'HOLD_REASON' => 'case'));
$r = jf_del($rep, 'kim');
A('FS-del-mixed-held', sa_ok($r) && sa_mark($fid, $rep, 'note') && jf_kget($fid, 'adm', true)['code'] === 404 && strpos(jf_fd('adm', true)['out'], 'medical') === false && jf_ids(jf_fd('owner')) === array(), sa_all(sa_copy($fid)));
list($root, $rep, $fid) = $saMixed(); jf_dict(false);   // ...and before the store is set up
$r = jf_del($rep, 'kim'); $a = jf_aud($r, 'JOURNAL_DELETE');
A('FS-del-mixed-no-store', sa_ok($r) && $a && strpos(sa_all($a['row']), 'settlement') === false, $a ? sa_all($a['row']) : jf_brief($r));
list($root, $rep, $fid) = $saMixed();
$r = sa_edit($rep, 'kim', 'the settlement, signed'); $a = jf_aud($r, 'JOURNAL_EDIT');
A('FS-edit-mixed-audit', sa_ok($r) && $a && strpos(sa_all($a['row']), 'settlement') === false && $a['after']['private'] === 1 && jf_row('PENUMBRA_JOURNAL', $rep)['NOTE_TEXT'] === 'the settlement, signed', $a ? sa_all($a['row']) : jf_brief($r));

// ---- SA2 a delete and a new version of the file at the same moment: whichever came first, the file has its note's copy
$saNote = function () { jf_reset(true); return jf_stored(array('NOTE_TEXT' => 'contract', 'CREATED_BY' => 'kim'), $GLOBALS['SMALL']); };
list($nid, $fid) = $saNote();
$r = sa_race('FROM PENUMBRA_JOURNAL WHERE ID = :nid', function () use ($nid, $OTHER) { return jv_version('owner', $nid, $OTHER, 'v2.pdf'); }, function () use ($nid) { return jf_del($nid, 'kim'); });
$h = $DB->one("SELECT * FROM PENUMBRA_FILES WHERE VERSION_NO = 2"); $hf = $h ? (int)$h['ID'] : 0; $c = sa_copy($hf);
$rs = jf_rs($hf, 'kim'); $n = jf_row('PENUMBRA_JOURNAL', $nid);
A('FS-del-version-copy', sa_ok($r) && sa_ok($GLOBALS['SA_OTHER']) && $h && $h['DELETED_AT'] !== null && $c && (int)$c['ID'] === $nid && $c['NOTE_TEXT'] === 'contract' && sa_copy($fid) === null, sa_all(array(sa_msg($r), $c, sa_copy($fid))));
A('FS-del-version-restored', sa_ok($rs) && $n && (int)$n['ATTACH_FILE_ID'] === $hf && jf_row('PENUMBRA_FILES', $fid)['DELETED_AT'] === null && jf_get($nid)['out'] === $OTHER, sa_msg($rs));
list($k, $say) = sa_everywhere($saNote, function ($x) { return jv_version('owner', $x[0], $GLOBALS['OTHER'], 'v2.pdf'); }, function ($x) { return jf_del($x[0], 'kim'); }, function ($r, $o, $x) {
    if (!sa_ok($r)) return 'the delete was refused';
    $h = $GLOBALS['DB']->one("SELECT ID FROM PENUMBRA_FILES WHERE OWNER_KIND = 'note' ORDER BY VERSION_NO DESC"); $c = $h ? sa_copy((int)$h['ID']) : null;
    return (!$c || (int)$c['ID'] !== $x[0]) ? 'the newest version has no copy of its note' : (sa_live() ? 'a live file on no note' : '');
});
A('FS-del-version-anywhere', $k >= 8 && !$say, "$k statements; " . implode(' / ', array_slice($say, 0, 3)));
$saPriv = function () { jf_reset(true); return jf_stored(array('NOTE_TEXT' => 'secret', 'IS_PRIVATE' => 1), $GLOBALS['SMALL'], null, array('HOLD_AT' => '2026-12-18 08:00:00.000000', 'HOLD_BY' => 'adm', 'HOLD_REASON' => 'case')); };
list($k, $say) = sa_everywhere($saPriv, function ($x) { return jv_version('kim', $x[0], $GLOBALS['OTHER'], 'secret v2.pdf'); }, function ($x) { return jf_del($x[0], 'kim'); }, function ($r, $o, $x) {
    $l = jf_fd('adm', true); $h = $GLOBALS['DB']->one("SELECT ID FROM PENUMBRA_FILES WHERE OWNER_KIND = 'note' ORDER BY VERSION_NO DESC");
    return !sa_ok($r) ? 'refused' : (!sa_mark((int)$h['ID'], $x[0]) || strpos($l['out'], 'secret') !== false || jf_kget((int)$h['ID'], 'adm', true)['code'] !== 404 ? 'a private file under its name' : '');
});
A('FS-del-version-private', $k >= 8 && !$say, "$k statements; " . implode(' / ', array_slice($say, 0, 3)));

// ---- SA3 a delete and a change of who sees the thread at the same moment, and what an edit saved in that moment leaves
$saOne = function () { jf_reset(true); return jf_stored(array('NOTE_TEXT' => 'the diagnosis', 'ATTACH_NAME' => 'medical.pdf'), $GLOBALS['SMALL'], null, array('FILE_NAME' => 'medical.pdf')); };
$saTwo = function () { jf_reset(true); $root = jf_note(array('NOTE_TEXT' => 'root')); list($rep, $f) = jf_stored(array('NOTE_TEXT' => 'the diagnosis', 'PARENT_ID' => $root), $GLOBALS['SMALL']); return array($root, $f, $rep); };
$saDelBad = function ($r, $o, $x) {
    $f = jf_row('PENUMBRA_FILES', $x[1]); $a = jf_aud($r, 'JOURNAL_DELETE');
    if (sa_ok($o)) return !sa_gone($r) ? 'made private, and deleted by someone outside it' : ((!$f || $f['DELETED_AT'] !== null || $a) ? 'its file did not stay with it' : '');
    return (sa_ok($r) && sa_gone($o)) ? '' : 'neither the one nor the other';
};
foreach (array('one' => $saOne, 'thread' => $saTwo) as $w => $b) {
    list($k, $say) = sa_everywhere($b, function ($x) { return sa_private($x[0]); }, function ($x) { return jf_del($x[0], 'owner'); }, $saDelBad);
    A("FS-del-made-private-$w", $k >= 8 && !$say, "$k statements; " . implode(' / ', array_slice($say, 0, 3)));
}
list($k, $say) = sa_everywhere(function () { jf_reset(true); return jf_stored(array('NOTE_TEXT' => 'open now', 'IS_PRIVATE' => 1), $GLOBALS['SMALL']); }, function ($x) { return sa_private($x[0], 'kim', 0); },
    function ($x) { return jf_del($x[0], 'kim'); }, function ($r, $o, $x) {
        $c = sa_copy($x[1]);
        return !sa_ok($r) ? 'the delete was refused' : (sa_ok($o) ? (($c && $c['NOTE_TEXT'] === 'open now' && (int)$r['j']['files_kept'] === 1) ? '' : 'everyone could read it, and its file is not kept') : (jf_row('PENUMBRA_FILES', $x[1]) === null ? '' : 'a private file is kept'));
    });
A('FS-del-made-public', $k >= 6 && !$say, "$k statements; " . implode(' / ', array_slice($say, 0, 3)));
list($nid, $fid) = $saOne();
$r = sa_race('WHERE PARENT_ID = :nid', function () use ($nid) { return sa_edit($nid, 'kim', 'the corrected words'); }, function () use ($nid) { return jf_del($nid, 'owner'); });
$a = jf_aud($r, 'JOURNAL_DELETE'); $c = sa_copy($fid);
A('FS-del-newest-words', sa_ok($r) && sa_ok($GLOBALS['SA_OTHER']) && $c && $c['NOTE_TEXT'] === 'the corrected words' && $a && strpos((string)$a['row']['before'], 'the corrected words') !== false, sa_all(array(sa_msg($r), $c, $a ? $a['row']['before'] : null)));
list($root, $fid, $rep) = $saTwo();
$r = sa_race('WHERE PARENT_ID = :nid', function () use ($rep) { return sa_edit($rep, 'kim', 'the corrected words'); }, function () use ($root) { return jf_del($root, 'owner'); });
$a = jf_aud($r, 'JOURNAL_DELETE'); $c = sa_copy($fid);
A('FS-del-newest-words-reply', sa_ok($r) && sa_ok($GLOBALS['SA_OTHER']) && $c && $c['NOTE_TEXT'] === 'the corrected words' && $a && strpos((string)$a['row']['before'], 'the corrected words') !== false, sa_all(array(sa_msg($r), $c, $a ? $a['row']['before'] : null)));
jf_reset(true); $GLOBALS['JF_SHARED'] = true;
$nid = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => 'K1', 'NOTE_TEXT' => 'kim wrote'));
$r = sa_race('WHERE PARENT_ID = :nid', function () use ($nid) { return sa_edit($nid, 'zed', 'zed wrote', array('base_text' => 'kim wrote')); }, function () use ($nid) { return jf_del($nid, 'kim'); });
$n = jf_row('PENUMBRA_JOURNAL', $nid);
A('FS-del-not-mine-any-more', sa_ok($GLOBALS['SA_OTHER']) && !sa_ok($r) && $r['j']['message'] === 'Only the note\'s author, the report\'s owner or editors, or an admin can delete this note.' && $n && $n['NOTE_TEXT'] === 'zed wrote' && !$r['left_open'], sa_msg($r));
jf_reset(true); $root = jf_note(array('NOTE_TEXT' => 'root')); $ids = array();
for ($i = 0; $i < 905; $i++) $ids[] = jf_note(array('NOTE_TEXT' => 'reply ' . $i, 'PARENT_ID' => $root));
$DB->x("UPDATE PENUMBRA_JOURNAL SET NOTE_TEXT = 'last' WHERE ID = ?", array($ids[904]));
$r = jf_del($root, 'owner'); $a = jf_aud($r, 'JOURNAL_DELETE'); $b = $a ? json_decode($a['row']['before'], true) : null;
A('FS-del-long-thread', sa_ok($r) && (int)$r['j']['replies'] === 905 && $b && jv_n($b['REPLIES']) === 905 && $b['REPLIES'][904]['NOTE_TEXT'] === 'last' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0, sa_msg($r));
list($nid, $fid) = $saOne();
$DB->fail = function ($sql) { return stripos($sql, 'FOR UPDATE') !== false; };
$r = jf_del($nid, 'kim');
A('FS-del-lock-refused', $r['thrown'] === 'Failed to delete note. Please try again.' && !$r['left_open'] && jf_row('PENUMBRA_JOURNAL', $nid) && jf_row('PENUMBRA_FILES', $fid)['DELETED_AT'] === null && !$r['audit'], sa_msg($r));
list($nid, $fid) = $saOne();
$o = sa_took(function () use ($nid) { return jf_del($nid, 'kim'); });
A('FS-del-order', $o === 'nNF' && sa_ok($GLOBALS['SA_R']), $o);

// ---- SA4 the last file taken off a row's Shared note whose text was cleared: the note goes too
$saShared = function ($text, $replies = 1, $shared = true) {
    jf_reset(true); $GLOBALS['JF_SHARED'] = $shared;
    $root = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => 'K1', 'NOTE_TEXT' => $text)); $o = array($root);
    for ($i = 0; $i < $replies; $i++) $o[] = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'K1', 'NOTE_TEXT' => '', 'PARENT_ID' => $root), $GLOBALS['SMALL'])[0];
    return $o;
};
list($root, $rep) = $saShared('');
$r = jf_del($rep, 'kim'); $a = jf_aud($r, 'JOURNAL_DELETE');
A('FS-shared-empty-goes', sa_ok($r) && jf_row('PENUMBRA_JOURNAL', $root) === null && isset($r['j']['also_deleted']) && $r['j']['also_deleted'] === array($root), jf_brief($r));
A('FS-shared-empty-audit', $a && strpos($a['row']['msg'], ', and the row\'s shared note #' . $root . ', which had nothing left on it') !== false, $a ? $a['row']['msg'] : 'none');
$saStay = array();
foreach (array('it has text' => array('text', 1, true), 'another file is on it' => array('', 2, true), 'no Shared notes' => array('', 1, false)) as $w => $p) {
    $x = $saShared($p[0], $p[1], $p[2]); $r = jf_del($x[1], 'kim');
    if (!sa_ok($r) || jf_row('PENUMBRA_JOURNAL', $x[0]) === null || isset($r['j']['also_deleted'])) $saStay[] = $w;
}
A('FS-shared-note-stays', !$saStay, implode(', ', $saStay));

// ---- SA5 a delete refused: what it says fits, and helps
$saThread = function ($priv, array $by) {
    jf_reset(true); $root = jf_note(array('NOTE_TEXT' => 'to you two', 'IS_PRIVATE' => $priv, 'MENTIONS' => 'lee,pat'));
    foreach ($by as $u => $nm) jf_stored(array('NOTE_TEXT' => 'here', 'PARENT_ID' => $root, 'IS_PRIVATE' => $priv, 'CREATED_BY' => $u, 'AUTHOR_NAME' => $nm), $GLOBALS['SMALL']);
    return jf_del($root, 'kim');
};
$r = $saThread(1, array('lee' => 'Lee Park'));
A('FS-del-private-others-one', $r['code'] === 403 && $r['j']['code'] === 'shared_owned' && $r['j']['message'] === 'This thread has a file Lee Park added, and only they can delete the reply it is on. Once that is gone, you can delete the thread.', sa_msg($r));
$r = $saThread(1, array('lee' => 'Lee Park', 'pat' => 'Pat Ray'));
A('FS-del-private-others-two', $r['code'] === 403 && $r['j']['message'] === 'This thread has 2 files Lee Park and Pat Ray added, and only each of them can delete the replies those are on. Once those are gone, you can delete the thread.', sa_msg($r));
$r = $saThread(0, array('lee' => 'Lee Park'));
A('FS-del-public-others', $r['code'] === 403 && strpos($r['j']['message'], 'only the report\'s owner or editors can delete it') !== false, sa_msg($r));
$saRow = function ($text, $file, $others) {
    jf_reset(true); $GLOBALS['JF_SHARED'] = true; $c = array('SCOPE' => 'row', 'ROW_KEY' => 'K1');
    $root = $file ? jf_stored($c + array('NOTE_TEXT' => $text), $GLOBALS['SMALL'])[0] : jf_note($c + array('NOTE_TEXT' => $text));
    for ($i = 0; $i < $others; $i++) jf_stored($c + array('NOTE_TEXT' => '', 'PARENT_ID' => $root, 'CREATED_BY' => 'lee'), $GLOBALS['OTHER']);
    $r = jf_del($root, 'kim'); return $r['code'] . ' ' . $r['j']['message'];
};
$w = array($saRow('', true, 1), $saRow('text', false, 1), $saRow('', false, 2));
A('FS-del-shared-file-only', $w[0] === '403 Other people answered this file\'s note, so only the report\'s owner or editors can remove it.', $w[0]);
A('FS-del-shared-text', $w[1] === '403 This row\'s shared note has a file or reply from other people, so only the report\'s owner or editors can delete it. You can clear its text instead: the files stay.', $w[1]);
A('FS-del-shared-nothing-left', $w[2] === '403 This row\'s shared note has 2 files or replies from other people, so only the report\'s owner or editors can delete it.', $w[2]);

// ...said only of the note that can be emptied: an older one of the row, from before its notes were one, cannot
jf_reset(true); $GLOBALS['JF_SHARED'] = true; $c = array('SCOPE' => 'row', 'ROW_KEY' => 'K1');
$root = jf_note($c + array('NOTE_TEXT' => 'old', 'CREATED_AT' => '2026-10-01 10:00:00')); jf_stored($c + array('NOTE_TEXT' => '', 'PARENT_ID' => $root, 'CREATED_BY' => 'lee'), $SMALL);
jf_note($c + array('NOTE_TEXT' => 'newer', 'CREATED_BY' => 'lee')); $r = jf_del($root, 'kim'); $rc = sa_edit($root, 'kim', '', array('base_text' => 'old'));
A('FS-del-shared-older', $r['code'] === 403 && $r['j']['message'] === 'This row\'s shared note has a file or reply from other people, so only the report\'s owner or editors can delete it.' && $rc['code'] >= 400, sa_msg($r) . ' / ' . sa_msg($rc));

// ---- SA6 an edit: the database's no is said, a new version sent at that moment is not lost, a mention's mail has the file's size
list($nid, $fid) = $saNote(); $GLOBALS['JF_COMMIT_FAIL'] = true;
$r = sa_edit($nid, 'kim', 'changed'); $GLOBALS['JF_COMMIT_FAIL'] = false;
A('FS-edit-commit', $r['thrown'] === 'The note could not be saved. Nothing was changed: try again.' && sa_said($r) && jf_row('PENUMBRA_JOURNAL', $nid)['NOTE_TEXT'] === 'contract' && !$r['audit'], sa_msg($r));
jf_reset(true); $GLOBALS['JF_SHARED'] = true; $nid = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => 'K1', 'NOTE_TEXT' => 'text')); $GLOBALS['JF_COMMIT_FAIL'] = true;
$r = sa_edit($nid, 'zed', '', array('base_text' => 'text')); $GLOBALS['JF_COMMIT_FAIL'] = false;
A('FS-edit-clear-commit', sa_said($r) && jf_row('PENUMBRA_JOURNAL', $nid) !== null && !$r['audit'], sa_msg($r));
$saOwn = function () { jf_reset(true); $GLOBALS['JF_SHARED'] = true; return jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'K1', 'NOTE_TEXT' => 'see file'), $GLOBALS['SMALL']); };
list($k, $say) = sa_everywhere($saOwn, function ($x) { return jv_version('kim', $x[0], $GLOBALS['OTHER'], 'v2.pdf'); }, function ($x) { return sa_edit($x[0], 'zed', 'zed wrote', array('base_text' => 'see file')); }, function ($r, $o, $x) {
    if (!sa_ok($r)) return 'the edit was refused';
    $h = $GLOBALS['DB']->one("SELECT f.VERSION_NO AS V FROM PENUMBRA_FILES f JOIN PENUMBRA_JOURNAL j ON j.ATTACH_FILE_ID = f.ID"); $v = $h ? (int)$h['V'] : 0;
    return sa_live() ? 'a file on no note' : ((sa_ok($o) && $v !== 2) ? "said to be saved, and version $v is on the row" : (jf_row('PENUMBRA_JOURNAL', $x[0])['ATTACH_FILE_ID'] !== null ? 'the file is the editor\'s' : ''));
});
A('FS-edit-version-anywhere', $k >= 6 && !$say, "$k statements; " . implode(' / ', array_slice($say, 0, 3)));
list($nid, $fid) = $saOwn();
$o = sa_took(function () use ($nid) { return sa_edit($nid, 'zed', 'zed wrote', array('base_text' => 'see file')); });
A('FS-edit-order', $o === 'nN' && sa_ok($GLOBALS['SA_R']), $o);
list($nid, $fid) = $saOwn(); $DB->fail = function ($sql) { return stripos($sql, 'FOR UPDATE') !== false; };
$r = sa_edit($nid, 'zed', 'zed wrote', array('base_text' => 'see file')); $n = jf_row('PENUMBRA_JOURNAL', $nid);
A('FS-edit-lock-refused', sa_said($r) && $n['NOTE_TEXT'] === 'see file' && (int)$n['ATTACH_FILE_ID'] === $fid && !$r['left_open'] && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1, sa_msg($r));
jf_reset(true); $GLOBALS['JF_ACCESS'] = array('pat' => true); $GLOBALS['SA_MAIL'] = array(); $GLOBALS['JF_FLAGS'] = array('on' => true); $GLOBALS['JF_STATE'] = '{"viewOptions":{"journalEnabled":true}}';
list($nid, $fid) = jf_stored(array('NOTE_TEXT' => 'hi', 'ATTACH_NAME' => 'budget.pdf'), $SMALL);
$r = sa_edit($nid, 'kim', 'hi @pat', array('mentions' => array(array('user' => 'pat', 'name' => 'Pat'))));
A('FS-edit-mail-size', isset($GLOBALS['SA_MAIL']['pat']) && $GLOBALS['SA_MAIL']['pat'] === "hi @pat\n\nAttached: budget.pdf (" . journalFmtBytes(strlen($SMALL)) . ')', sa_all(array($GLOBALS['SA_MAIL'], sa_msg($r))));
unset($GLOBALS['JF_ACCESS'], $GLOBALS['JF_FLAGS'], $GLOBALS['JF_STATE'], $GLOBALS['SA_MAIL']);

// ---- SA7 a thread made private takes the files deleted from it with it; the answer is true, also when the note went meanwhile
$saReply = function () {   // a public thread, a reply of it with its file deleted by its author
    jf_reset(true); $root = jf_note(array('NOTE_TEXT' => 'root'));
    list($rep, $fid) = jf_stored(array('NOTE_TEXT' => 'the diagnosis', 'PARENT_ID' => $root), $GLOBALS['SMALL'], null, array('FILE_NAME' => 'medical.pdf'));
    $other = jf_note(array('NOTE_TEXT' => 'another')); list($r2, $f2) = jf_stored(array('NOTE_TEXT' => 'elsewhere', 'PARENT_ID' => $other), $GLOBALS['OTHER']);
    jf_del($rep, 'kim'); jf_del($r2, 'kim');
    return array($root, $fid, $rep, $f2);
};
$x = $saReply(); $r = sa_private($x[0]); $a = jf_aud($r, 'JOURNAL_PRIVACY');
A('FS-private-hides', sa_ok($r) && (int)$r['j']['files_hidden'] === 1 && sa_mark($x[1], $x[2], 'note') && is_array(sa_copy($x[3])) && !isset(sa_copy($x[3])['private']), sa_all(array(sa_msg($r), sa_copy($x[1]))));
A('FS-private-hides-says', $r['j']['message'] === 'Made private. A file deleted from this thread is hidden in Deleted files too, and can no longer be restored.' && $a && (int)$a['after']['files_hidden'] === 1, sa_msg($r));
$l = jf_fd('owner'); $la = jf_fd('adm', true);
A('FS-private-hidden-lists', jf_ids($l) === array($x[3]) && jf_count_is_list('owner') && jf_count_is_list('kim') && strpos($la['out'], 'medical') === false && strpos($la['out'], 'diagnosis') === false && jf_item($la, $x[1])['private'] === true, substr($la['out'], 0, 600));
A('FS-private-hidden-shut', jf_kget($x[1], 'owner')['code'] === 404 && jf_kget($x[1], 'adm', true)['code'] === 404 && jf_rs($x[1], 'owner')['code'] === 404 && jf_rs($x[1], 'adm', true)['code'] === 409 && jf_row('PENUMBRA_JOURNAL', $x[2]) === null);
$x = $saReply(); $DB->x('UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 1 WHERE ID = ?', array($x[0]));   // made private before this was written: its file still has its copy
$r = jf_rs($x[1], 'owner'); $r2 = jf_rs($x[1], 'kim');
A('FS-restore-into-private', $r['code'] === 409 && $r['j']['code'] === 'no_restore' && $r2['code'] === 409 && jf_row('PENUMBRA_JOURNAL', $x[2]) === null && jf_row('PENUMBRA_FILES', $x[1])['DELETED_AT'] !== null, sa_msg($r));
A('FS-restore-into-private-words', $r['j']['message'] === 'This file\'s note cannot be put back: download the file instead.' && strpos($r2['j']['message'], 'The thread this file was in is private now') === 0, sa_msg($r) . ' | ' . sa_msg($r2));
list($k, $say) = sa_everywhere($saReply, function ($x) { return sa_private($x[0]); }, function ($x) { return jf_rs($x[1], 'owner'); }, function ($r, $o, $x) {
    if (!sa_ok($o)) return 'not made private';
    $n = $GLOBALS['DB']->one("SELECT PARENT_ID, IS_PRIVATE FROM PENUMBRA_JOURNAL WHERE NOTE_TEXT = 'the diagnosis'");
    return ($n ? ((int)$n['PARENT_ID'] === $x[0] && (int)$n['IS_PRIVATE'] === 1) : sa_mark($x[1], $x[2])) ? '' : 'everyone reads the reply, or its copy';
});
A('FS-restore-made-private', $k >= 8 && !$say, "$k statements; " . implode(' / ', array_slice($say, 0, 3)));
list($k, $say) = sa_everywhere($saOne, function ($x) { return jf_del($x[0], 'owner'); }, function ($x) { return sa_private($x[0]); }, function ($r, $o, $x) {
    return (sa_ok($r) && sa_ok($o)) ? 'said to be private, and in Deleted files for the owner' : ((sa_ok($r) || sa_ok($o)) && (sa_gone($r) || sa_gone($o)) ? '' : 'neither the one nor the other');
});
A('FS-private-note-gone', $k >= 3 && !$say, "$k statements; " . implode(' / ', array_slice($say, 0, 3)));
$saNo = array();
foreach (array('the note' => 'UPDATE PENUMBRA_JOURNAL', 'its files' => 'SET NOTE_COPY', 'the commit' => '') as $w => $sq) {
    $x = $saReply(); if ($sq === '') $GLOBALS['JF_COMMIT_FAIL'] = true; else $DB->fail = function ($sql) use ($sq) { return stripos($sql, $sq) !== false; };
    $r = sa_private($x[0]); $GLOBALS['JF_COMMIT_FAIL'] = false;
    if ($r['thrown'] !== 'Could not change who sees this note. Please try again.' || !sa_said($r) || $r['left_open'] || $r['audit'] || (int)jf_row('PENUMBRA_JOURNAL', $x[0])['IS_PRIVATE'] !== 0 || isset(sa_copy($x[1])['private'])) $saNo[] = $w . ': ' . sa_msg($r);
}
A('FS-private-refused', !$saNo, implode(' | ', $saNo));
$saSays = array('Could not change who sees this note. Please try again.', 'The notes could not be imported. No notes were added.', 'The note could not be saved. Nothing was changed: try again.', 'Failed to delete note. Please try again.', 'Failed to clear the journal. Please try again.');
A('FS-words-listed', !array_diff($saSays, $saSafe), sa_all(array_values(array_diff($saSays, $saSafe))));
$bad = array();   // decided 2026-12-23: also while a file of the thread is on hold or within its keep period; the file stays
foreach (array('on hold' => array('HOLD_AT' => '2026-12-18 08:00:00.000000', 'HOLD_BY' => 'adm', 'HOLD_REASON' => 'case'), 'in its keep period' => array('RETAIN_UNTIL' => '2099-01-01')) as $w => $c) {
    jf_reset(true); list($n, $f) = jf_stored(array('NOTE_TEXT' => 'kept'), $SMALL, null, $c + array('FILE_NAME' => 'kept.pdf')); $was = jf_row('PENUMBRA_FILES', $f); $r = sa_private($n);
    if (!sa_ok($r) || $r['j']['message'] !== 'Made private.' || jf_row('PENUMBRA_FILES', $f) !== $was) $bad[] = "$w: " . sa_msg($r);
    jf_del($n, 'kim'); $l = jf_fd('adm', true);
    if (!sa_mark($f, $n) || jf_ids($l) !== array($f) || strpos($l['out'], 'kept.pdf') !== false || jf_ids(jf_fd('owner')) !== array()) $bad[] = "$w, its note deleted: " . substr($l['out'], 0, 200);
}
A('FS-private-kept-allowed', !$bad, implode(' | ', $bad));
$x = $saReply(); $o = sa_took(function () use ($x) { return sa_private($x[0]); });
A('FS-private-order', $o === 'NF' && sa_ok($GLOBALS['SA_R']), $o);

// ---- SA8 the journal cleared: what stays has no text, and a private thread's no name, whatever came in between
list($k, $say) = sa_everywhere($saPriv, function ($x) { return jv_version('kim', $x[0], $GLOBALS['OTHER'], 'secret v2.pdf'); }, function ($x) { return sa_wipe(); }, function ($r, $o, $x) {
    $h = $GLOBALS['DB']->one("SELECT ID FROM PENUMBRA_FILES WHERE OWNER_KIND = 'note' ORDER BY VERSION_NO DESC");
    return !sa_ok($r) ? 'refused' : ((!sa_mark((int)$h['ID'], $x[0], 'journal_clear') || strpos(jf_fd('adm', true)['out'], 'secret') !== false || jf_kget((int)$h['ID'], 'adm', true)['code'] !== 404) ? 'a private file under its name' : '');
}, 'PENUMBRA_REPORTS|PENUMBRA_JOURNAL');
A('FS-wipe-version', $k >= 6 && !$say, "$k statements; " . implode(' / ', array_slice($say, 0, 3)));
list($k, $say) = sa_everywhere(function () { jf_reset(true); return jf_stored(array('NOTE_TEXT' => 'secret', 'IS_PRIVATE' => 1), $GLOBALS['SMALL'], null, array('FILE_NAME' => 'secret.pdf')); },
    function ($x) { return jf_hold(array('all' => 1, 'hold' => 1, 'reason' => 'case')); }, function ($x) { return sa_wipe(); }, function ($r, $o, $x) {
        $f = jf_row('PENUMBRA_FILES', $x[1]);
        return !sa_ok($r) ? 'refused' : (($f && !sa_mark($x[1], $x[0], 'journal_clear')) ? 'a private file under its name' : ((!$f && sa_ok($o) && (int)$o['j']['changed'] > 0) ? 'on hold, and gone' : ''));
    }, 'PENUMBRA_REPORTS|PENUMBRA_JOURNAL');
A('FS-wipe-hold', $k >= 6 && !$say, "$k statements; " . implode(' / ', array_slice($say, 0, 3)));
jf_reset(true); $hold = array('HOLD_AT' => '2026-12-18 08:00:00.000000', 'HOLD_BY' => 'adm', 'HOLD_REASON' => 'case');
list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'earlier words'), $SMALL, null, $hold); jf_del($n1, 'owner');   // deleted before the clear, on hold
$root = jf_note(array('NOTE_TEXT' => 'root')); jf_note(array('NOTE_TEXT' => 'x', 'PARENT_ID' => $root, 'IS_PRIVATE' => 1));
list($n2, $f2) = jf_stored(array('NOTE_TEXT' => 'mixed', 'PARENT_ID' => $root, 'ATTACH_NAME' => 'mixed.pdf'), $OTHER, null, array('RETAIN_UNTIL' => '2030-01-01', 'FILE_NAME' => 'mixed.pdf'));
list($n3, $f3) = jf_stored(array('NOTE_TEXT' => 'plain'), $SMALL, null, $hold);
$o = sa_took(function () { return sa_wipe(); }); $r = $GLOBALS['SA_R']; $a = jf_aud($r, 'JOURNAL_WIPE');
A('FS-wipe-no-text-left', sa_ok($r) && jf_row('PENUMBRA_FILES', $f1)['NOTE_COPY'] === null && jf_row('PENUMBRA_FILES', $f3)['NOTE_COPY'] === null && jf_ids(jf_fd('owner')) === array() && jf_rs($f1, 'adm', true)['code'] === 409, sa_all(sa_copy($f1)));
A('FS-wipe-mixed-marked', sa_mark($f2, $n2, 'journal_clear') && jf_kget($f2, 'adm', true)['code'] === 404 && $a && strpos($a['row']['before'], 'mixed.pdf') === false, sa_all(sa_copy($f2)));
A('FS-wipe-order', $o === 'rnNF' || $o === 'rnNFf', $o);
list($nid, $fid) = $saPriv(); $DB->fail = function ($sql) { return stripos($sql, 'FOR UPDATE') !== false; };
$r = sa_wipe();
A('FS-wipe-lock-refused', $r['thrown'] === 'Failed to clear the journal. Please try again.' && jf_row('PENUMBRA_JOURNAL', $nid) && !$r['left_open'] && !$r['audit'], sa_msg($r));

// ---- SA9 Deleted files: whoever added the file still has it after another person's version of it; its earlier versions are there to open
jf_reset(true);
list($nid, $f1) = jf_stored(array('NOTE_TEXT' => 'signed'), $SMALL, null, array('FILE_NAME' => 'v1.pdf'));
$f2 = (int)jv_version('owner', $nid, $OTHER, 'v2.pdf')['j']['file_id']; jf_del($nid, 'adm', array(), true);
$l = jf_fd('kim'); $it = jf_item($l, $f2);
A('FS-kept-first-uploader', $it && $it['can_download'] && !$it['can_restore'] && jf_ids($l) === array($f2) && jf_count_is_list('kim') && jf_kget($f2, 'kim')['out'] === $OTHER && jf_ids(jf_fd('zed')) === array() && jf_kget($f2, 'zed')['code'] === 404, sa_all($it));
A('FS-kept-versions-listed', $it && isset($it['vs']) && jv_n($it['vs']) === 1 && $it['vs'][0]['id'] === $f1 && $it['vs'][0]['name'] === 'v1.pdf' && $it['vs'][0]['v'] === 1, sa_all($it));
$r = sa_vget($f2, $f1, 'kim'); $a = jf_aud($r, 'JOURNAL_FILE');
A('FS-kept-version-opens', $r['code'] === 200 && $r['out'] === $SMALL && $a && strpos(sa_all($a['row']), 'v1.pdf') !== false && sa_vget($f2, $f1, 'zed')['out'] !== $SMALL, jf_brief($r));
list($nx, $fx) = jf_stored(array('NOTE_TEXT' => 'other file'), jf_bytes(30000, 'x'));
list($nz, $fz) = jf_stored(array('NOTE_TEXT' => 'of others', 'CREATED_BY' => 'zed'), jf_bytes(31000, 'z'), null, array('CREATED_BY' => 'zed'));
$fz2 = (int)jv_version('zed', $nz, jf_bytes(32000, 'y'), 'z2.pdf')['j']['file_id']; jf_del($nz, 'zed');   // one deleted too, which kim is not shown, and its first version
$bad = array(); foreach (array('a live one' => $fx, 'a deleted one' => $fz2, 'a deleted one\'s version' => $fz, 'none' => 999999) as $k => $v) { $r = sa_vget($f2, $v, 'kim'); if ($r['code'] !== 404) $bad[] = $k . ': ' . jf_brief($r); }
A('FS-kept-version-of-another', !$bad && jf_kget($fz2, 'kim')['code'] === 404 && sa_vget($fz2, $fz, 'zed')['code'] === 200, sa_all($bad));
jf_reset(true);
list($nid, $f1) = jf_stored(array('NOTE_TEXT' => 'signed'), $SMALL, null, $hold + array('FILE_NAME' => 'v1.pdf'));
$f2 = (int)jv_version('kim', $nid, $OTHER, 'v2.pdf')['j']['file_id']; sa_wipe();   // on hold, its note not kept
$it = jf_item(jf_fd('adm', true), $f2); $r = sa_vget($f2, $f1, 'adm', true);
A('FS-kept-version-no-note', $it && $it['no_note'] && jv_n(isset($it['vs']) ? $it['vs'] : null) === 1 && $r['code'] === 200 && $r['out'] === $SMALL && sa_vget($f2, $f1, 'owner')['code'] === 404, sa_all($it));
list($nid, $f1) = $saPriv(); $f2 = (int)jv_version('kim', $nid, $OTHER, 'secret v2.pdf')['j']['file_id']; jf_del($nid, 'kim');
$l = jf_fd('adm', true); $it = jf_item($l, $f2);
A('FS-kept-version-private', $it && $it['private'] && !isset($it['vs']) && strpos($l['out'], 'secret') === false && sa_vget($f2, $f1, 'adm', true)['code'] === 404, sa_all($it));

// ---- SA10 a row's note restored after the report's key columns changed: filed as its neighbours are, never on another record's row
$saKeys = function (array $cols) { $GLOBALS['JF_KEYCOLS'] = $cols; $x = journalEnsureFiled(100, $cols, null, true); $GLOBALS['DB']->endRequest(); return $x; };
$saRowNote = function () use ($saKeys) {
    jf_reset(true); $GLOBALS['JF_KEYCOLS'] = array('PROPOSAL_NO');
    $GLOBALS['DB']->x("INSERT INTO PENUMBRA_JOURNAL_TOGGLE (REPORT_ID, ROW_KEY, TOGGLE_KEY, STATE, UPDATED_BY, UPDATED_AT) VALUES (100, ?, ?, ?, 'penumbra', ?)", array(journalKeySig(array('PROPOSAL_NO')), JOURNAL_KEYFILE_TK, JOURNAL_KEYFILE_STATE, $GLOBALS['DB']->now()));
    $saKeys(array('PROPOSAL_NO')); $live = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => '1001', 'NOTE_TEXT' => 'a neighbour'));
    return array_merge(jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => '1001', 'NOTE_TEXT' => 'signed'), $GLOBALS['SMALL']), array($live));
};
$saRk = function ($id) { $n = jf_row('PENUMBRA_JOURNAL', $id); return $n ? $n['ROW_KEY'] : 'no note'; };
$x = $saRowNote(); jf_del($x[0], 'kim'); $c = sa_copy($x[1]);
$r = jf_rs($x[1], 'kim');
A('FS-restore-same-key', sa_ok($r) && $saRk($x[0]) === '1001' && !isset($r['j']['restored'][0]['filed']) && $c && isset($c['key_sig']) && $c['key_sig'] === 'PROPOSAL_NO', sa_all(array($c, sa_msg($r))));
$x = $saRowNote(); jf_del($x[0], 'kim'); $saKeys(array('AWARD_NO'));
$r = jf_rs($x[1], 'kim'); $rk = $saRk($x[0]);
A('FS-restore-key-changed', sa_ok($r) && $rk !== '1001' && $rk === $saRk($x[2]) && journalSplitParked($rk) === array('1001', 'PROPOSAL_NO'), sa_all(array($rk, $saRk($x[2]), sa_msg($r))));
A('FS-restore-key-changed-says', isset($r['j']['restored'][0]['filed']) && $r['j']['restored'][0]['filed'] === 'PROPOSAL_NO' && strpos($r['j']['message'], 'The report\'s key columns changed since then, so it is filed under PROPOSAL_NO and not on a row.') !== false, sa_msg($r));
$x = $saRowNote(); $saKeys(array('AWARD_NO')); jf_del($x[0], 'kim'); $saKeys(array('PROPOSAL_NO'));   // deleted filed, the old key back
$r = jf_rs($x[1], 'kim');
A('FS-restore-key-back', sa_ok($r) && $saRk($x[0]) === '1001' && $saRk($x[2]) === '1001', sa_all(array($saRk($x[0]), $saRk($x[2]), sa_msg($r))));
$x = $saRowNote(); jf_del($x[0], 'kim'); $c = sa_copy($x[1]); unset($c['key_sig']);   // a copy from before: it does not say its key columns, and comes back as it was
$DB->x('UPDATE PENUMBRA_FILES SET NOTE_COPY = ? WHERE ID = ?', array(json_encode($c), $x[1])); $saKeys(array('AWARD_NO'));
$r = jf_rs($x[1], 'kim'); $long = function_exists('journalRestoreRowKey') ? str_repeat('k', journalRowKeyCapacity()) : '';
A('FS-restore-key-not-known', sa_ok($r) && $saRk($x[0]) === '1001' && !isset($r['j']['restored'][0]['filed'])
    && $long !== '' && journalRestoreRowKey(array('SCOPE' => 'row', 'ROW_KEY' => $long, 'key_sig' => 'PROPOSAL_NO'), 'AWARD_NO') === array($long, ''), sa_all(array($saRk($x[0]), sa_msg($r))));
$x = $saRowNote(); jf_del($x[0], 'kim');
$o = sa_took(function () use ($x) { return jf_rs($x[1], 'kim'); });
A('FS-restore-order', strpos($o, 'k') === 0 && strpos($o, 'f') !== false && strpos($o, 'n') === false && sa_ok($GLOBALS['SA_R']), $o);
$x = $saRowNote(); list($rep, $fr) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => '1001', 'NOTE_TEXT' => 'answer', 'PARENT_ID' => $x[2]), $OTHER); jf_del($rep, 'kim'); $saKeys(array('AWARD_NO'));
$o = sa_took(function () use ($fr) { return jf_rs($fr, 'kim'); }); $n = jf_row('PENUMBRA_JOURNAL', $rep);
A('FS-restore-reply-order', substr($o, 0, 4) === 'krnf' && $n && (int)$n['PARENT_ID'] === $x[2] && $n['ROW_KEY'] === $saRk($x[2]), $o . ' ' . sa_msg($GLOBALS['SA_R']));
$x = $saRowNote(); jf_del($x[0], 'kim'); $GLOBALS['JF_KEYCOLS'] = array('AWARD_NO');   // the key changes under the restore: another page has filed it by now
$DB->after = function ($sql, $db) { if (stripos($sql, 'COUNT(*) AS CNT FROM PENUMBRA_JOURNAL') !== false) $GLOBALS['JF_KEYCOLS'] = array('THIRD'); };
$DB->fail = function ($sql) { return stripos($sql, 'PENUMBRA_JOURNAL_TOGGLE') !== false && stripos($sql, 'FOR UPDATE') === false; };
$r = jf_rs($x[1], 'kim');
A('FS-restore-key-unknown', !sa_ok($r) && $r['code'] >= 400 && jf_row('PENUMBRA_JOURNAL', $x[0]) === null && jf_row('PENUMBRA_FILES', $x[1])['DELETED_AT'] !== null && !$r['left_open'], sa_msg($r));
$x = $saRowNote(); jf_del($x[0], 'kim'); $GLOBALS['JF_KEYCOLS'] = array('AWARD_NO');   // no record yet of the key the notes are filed under, and none can be made
$DB->x('DELETE FROM PENUMBRA_JOURNAL_TOGGLE'); $DB->fail = function ($sql) { return stripos($sql, 'INTO PENUMBRA_JOURNAL_TOGGLE') !== false; };
$r = jf_rs($x[1], 'kim');
A('FS-restore-key-no-record', !sa_ok($r) && $r['code'] === 503 && strpos(sa_msg($r), 'could not be checked against the report') !== false && jf_row('PENUMBRA_JOURNAL', $x[0]) === null && jf_row('PENUMBRA_FILES', $x[1])['DELETED_AT'] !== null, sa_msg($r));
unset($GLOBALS['JF_KEYCOLS']);

// ---- SA11 more than 300 deleted files on a report
$saMany = function ($n, $at, $copy = null) { for ($i = 0; $i < $n; $i++) jf_file(array('DELETED_AT' => $at, 'DELETED_BY' => 'kim', 'NOTE_COPY' => $copy !== null ? $copy : '{"ID":"' . (50000 + $i) . '","NOTE_TEXT":"n","deleted_as":"note"}'), 'x' . $i); };
jf_reset(true);
list($root, $f1) = jf_stored(array('NOTE_TEXT' => 'root'), $SMALL); list($rep, $f2) = jf_stored(array('NOTE_TEXT' => 'reply', 'PARENT_ID' => $root), $OTHER);
jf_del($root, 'owner', array('reply_ids' => array($rep)));
$DB->x("UPDATE PENUMBRA_FILES SET DELETED_AT = '2026-12-10 08:00:00.000000' WHERE ID = ?", array($f1)); $saMany(300, '2026-12-12 08:00:00.000000');
$l = jf_fd('owner');
A('FS-many-said', $l['j'] && jv_n($l['j']['data']) === 300 && isset($l['j']['more']) && $l['j']['more'] === 2, $l['j'] && isset($l['j']['more']) ? (string)$l['j']['more'] : 'not said');
$r = jf_rs($f2, 'owner'); $n = jf_row('PENUMBRA_JOURNAL', $rep);
A('FS-many-thread-whole', sa_ok($r) && jv_n($r['j']['restored']) === 2 && $n && (int)$n['PARENT_ID'] === $root && jf_row('PENUMBRA_JOURNAL', $root) !== null, sa_msg($r));
// ...listed on request, all of them; an odd number asks for the 300. A thread the list ends in is counted whole, as a restore brings it back
$lm = function ($most) { return jf_run('files_deleted', 'owner', array('get' => array('report_id' => 'jj', 'most' => $most), 'method' => 'GET')); };
jf_reset(true);
list($root, $f1) = jf_stored(array('NOTE_TEXT' => 'root'), $SMALL); list($rep, $f2) = jf_stored(array('NOTE_TEXT' => 'reply', 'PARENT_ID' => $root), $OTHER); jf_del($root, 'owner', array('reply_ids' => array($rep)));
list($alone, $f3) = jf_stored(array('NOTE_TEXT' => 'alone'), $SMALL); jf_del($alone, 'owner');
$DB->x("UPDATE PENUMBRA_FILES SET DELETED_AT = '2026-12-10 08:00:00.000000'"); $DB->x("UPDATE PENUMBRA_FILES SET DELETED_AT = '2026-12-09 08:00:00.000000' WHERE ID = ?", array($f3)); $saMany(299, '2026-12-12 08:00:00.000000');
$l = jf_fd('owner'); $l6 = $lm('600'); $tg = function ($r) use ($f1, $f2) { $o = array(); foreach ((array)$r['j']['data'] as $d) if ($d['file_id'] === $f1 || $d['file_id'] === $f2) $o[] = $d['together']; return $o; };
A('FS-many-longer', jv_n($l['j']['data']) === 300 && $l['j']['more'] === 2 && jv_n($l6['j']['data']) === 302 && !isset($l6['j']['more']) && end($l6['j']['data'])['file_id'] === $f3 && $tg($l6) === array(1, 1), jv_n($l6['j']['data']) . ' ' . json_encode($tg($l6)));
A('FS-many-thread-cut', $tg($l) === array(1), json_encode($tg($l)));
$n = array(); foreach (array('x', '-5', '100', array('a')) as $m) { $l = $lm($m); $n[] = jv_n($l['j']['data']) . '/' . ($l['j']['more'] ?? '-'); }
A('FS-many-odd-number', $n === array('300/2', '300/2', '300/2', '300/2'), json_encode($n));
jf_reset(true);
jf_hold(array('all' => 1, 'hold' => 1, 'reason' => 'case')); $saMany(304, '2026-12-12 08:00:00.000000', '{"private":1,"ID":7,"deleted_as":"note"}');
$DB->x("UPDATE PENUMBRA_FILES SET HOLD_AT = (SELECT h.HOLD_AT FROM PENUMBRA_FILES h WHERE h.SOURCE = 'hold'), HOLD_BY = 'adm', HOLD_REASON = 'case' WHERE OWNER_KIND = 'note'");
$r = jf_hold(array('all' => 1, 'hold' => 0));
A('FS-many-private-released', sa_ok($r) && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'note'") === 0, jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'note'") . ' left; ' . sa_msg($r));

// ---- SA12 the purges from outside the journal: Manage Mode's Erase notes (purge_report_data.php), run whole, and purge_report_cli.php
class SaExit extends Error {}
class SaSt {   // a statement of the app's PDO-shaped connection
    public $sql; public $b = array(); public $st = null;
    function __construct($sql) { $this->sql = $sql; }
    function bindValue($k, $v, $t = null) { $this->b[strtolower(ltrim($k, ':'))] = $v; return true; }
    function execute() {
        $DB = $GLOBALS['DB'];
        if (!empty($GLOBALS['SA_REFUSE']) && preg_match($GLOBALS['SA_REFUSE'], $this->sql)) throw new Exception('SQLSTATE[HY000]: ORA-01031: insufficient privileges');
        list($sql, $places) = $DB->translate($this->sql);
        foreach ($places as $k => $x) if (!array_key_exists($k, $this->b)) throw new Exception('ORA-01008: not all variables bound (:' . $k . ')');
        foreach ($this->b as $k => $v) if (!isset($places[$k])) throw new Exception('ORA-01036: illegal variable name/number (:' . $k . ')');
        try { $this->st = $DB->db->prepare($sql); }
        catch (PDOException $e) { throw new Exception((strpos($e->getMessage(), 'no such table') !== false ? 'ORA-00942: table or view does not exist' : (strpos($e->getMessage(), 'no such column') !== false ? 'ORA-00904: invalid identifier' : $e->getMessage()))); }
        foreach ($places as $k => $x) $this->st->bindValue(':' . $k, $this->b[$k]);
        $DB->log[] = $this->sql;
        return $this->st->execute();
    }
    function rowCount() { return $this->st->rowCount(); }
    function fetchColumn() { return $this->st->fetchColumn(); }
    function fetch($m = null) { return $this->st->fetch(PDO::FETCH_ASSOC); }
    function fetchAll($m = null) { return $this->st->fetchAll(PDO::FETCH_ASSOC); }
}
class SaConn {   // outside a transaction each statement is committed as it runs
    function prepare($s) { return new SaSt($s); }
    function query($s) { $t = new SaSt($s); $t->execute(); return $t; }
    function beginTransaction() { $GLOBALS['DB']->begin(); return true; }
    function commit() { if (!$GLOBALS['DB']->commit()) { $GLOBALS['DB']->rollback(); throw new Exception('ORA-02091: transaction rolled back'); } return true; }
    function rollBack() { $GLOBALS['DB']->rollback(); return true; }
    function inTransaction() { return $GLOBALS['DB']->open; }
}
// a page or a tool of the app, whole, but for its edges: its includes, its input, exit, the headers, the connection
function sa_file($file, array $vars, $in = '', array $args = array()) {
    $src = str_replace("\r\n", "\n", file_get_contents($GLOBALS['app'] . '/' . $file));
    $src = preg_replace(array('/^(#![^\n]*\n)?<\?php/', '/\?>\s*$/'), '', $src);
    $src = preg_replace("/^require_once (__DIR__ \. '\/|')(db_connection|penumbra_files_clear)\.php';/m", '', $src);
    $src = str_replace(array("file_get_contents('php://input')", "getConnectionForTable('DUAL')", 'penumbraCsrfGuard();', 'fwrite(STDERR,'), array("\$GLOBALS['SA_IN']", 'new SaConn()', '', 'jf_log('), $src);
    $src = preg_replace(array('/\bhttp_response_code\(/', '/(?<!\w)header\(/', '/\berror_log\(/', '/\bexit(\((\d*)\))?;/'), array('jf_code(', 'jf_hdr(', 'jf_log(', 'throw new SaExit((string)"$2");'), $src);
    foreach (array('/^function (\w+)\([^\n]*\{[^\n]*\}\n/m', '/^function (\w+)\(.*?^\}\n/ms') as $re)   // its functions, once: those of one line, then the rest
        $src = preg_replace_callback($re, function ($m) { if (!function_exists($m[1])) eval($m[0]); return ''; }, $src);
    if (is_file($GLOBALS['app'] . '/penumbra_files_clear.php')) require_once $GLOBALS['app'] . '/penumbra_files_clear.php';
    $GLOBALS['SA_IN'] = $in; $GLOBALS['CODE'] = 200; $GLOBALS['AUDIT'] = array(); $GLOBALS['LOGS'] = array(); $GLOBALS['currentUserKey'] = 'adm';
    $argv = array_merge(array($file), $args); $argc = count($argv); extract($vars); $thrown = ''; $end = '';
    ob_start();
    try { eval($src); } catch (SaExit $e) { $end = $e->getMessage(); } catch (Throwable $e) { $thrown = $e->getMessage() . ' @' . $e->getLine(); }
    $out = ob_get_clean(); $GLOBALS['DB']->endRequest(); unset($GLOBALS['SA_REFUSE']);
    return array('j' => json_decode($out, true), 'out' => $out, 'code' => $GLOBALS['CODE'], 'thrown' => $thrown, 'end' => $end, 'audit' => $GLOBALS['AUDIT'], 'logs' => $GLOBALS['LOGS'], 'warn' => array());
}
function sa_erase() { return sa_file('purge_report_data.php', array('isAdmin' => true, 'currentUserKey' => 'adm'), '{"ids":[100],"what":"notes"}'); }
function sa_cli(array $args) { $GLOBALS['DB']->db->createFunction('JSON_VALUE', function ($j, $p) { $d = json_decode((string)$j, true); $k = substr($p, 2); return is_array($d) && isset($d[$k]) ? (string)$d[$k] : null; }, 2); return sa_file('purge_report_cli.php', array(), '', $args); }
$saStay = function () use ($hold) {   // a held file, one kept by its date, a private thread's held one (its flag on another note), an ordinary one, and one deleted before, on hold
    jf_reset(true); $o = array();
    list($n0, $o['before']) = jf_stored(array('NOTE_TEXT' => 'earlier words'), $GLOBALS['SMALL'], null, $hold); jf_del($n0, 'kim');
    list($o['nh'], $o['held']) = jf_stored(array('NOTE_TEXT' => 'held'), $GLOBALS['SMALL'], null, $hold);
    list($n2, $o['dated']) = jf_stored(array('NOTE_TEXT' => 'dated'), $GLOBALS['OTHER'], null, array('RETAIN_UNTIL' => '2030-01-01'));
    $root = jf_note(array('NOTE_TEXT' => 'secret', 'IS_PRIVATE' => 1));
    list($o['np'], $o['private']) = jf_stored(array('NOTE_TEXT' => 'secret too', 'PARENT_ID' => $root), $GLOBALS['SMALL'], null, $hold + array('FILE_NAME' => 'secret.pdf'));
    list($n4, $o['plain']) = jf_stored(array('NOTE_TEXT' => 'plain'), $GLOBALS['SMALL']);
    return $o;
};
$saKept = function ($x, $by) {
    $bad = array();
    if (jf_row('PENUMBRA_FILES', $x['plain']) !== null) $bad[] = 'an ordinary file stays';
    foreach (array('held', 'dated', 'private') as $k) { $f = jf_row('PENUMBRA_FILES', $x[$k]); if (!$f || $f['DELETED_AT'] === null || $f['DELETED_BY'] !== $by) $bad[] = "$k: " . (!$f ? 'gone' : 'not marked deleted by ' . $by); }
    foreach (array('held', 'dated', 'before') as $k) if (sa_copy($x[$k]) !== null) $bad[] = "$k: has a copy of its note";
    if (!sa_mark($x['private'], $x['np'], 'journal_clear')) $bad[] = 'private: ' . sa_all(sa_copy($x['private']));
    if (jf_row('PENUMBRA_FILES', $x['before'])['DELETED_BY'] !== 'kim') $bad[] = 'before: its own mark is gone';
    return $bad;
};
$x = $saStay(); $o = sa_took(function () { return sa_erase(); }); $r = $GLOBALS['SA_R']; $a = jf_aud($r, 'DATA_PURGE'); $bad = $saKept($x, 'adm');
A('FS-erase-marks-what-stays', sa_ok($r) && !$bad && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0, implode('; ', $bad) . ' ' . sa_msg($r));
A('FS-erase-says-what-stays', isset($r['j']['files_kept']) && $r['j']['files_kept'] === 4 && $r['j']['per_report'][0]['files_kept'] === 4 && $r['j']['errors'] === array() && $a && (int)$a['after']['files_kept'] === 4, $r['out']);
A('FS-erase-order', $o === 'rnNF', $o);
$l = jf_fd('adm', true); $ids = array($x['before'], $x['held'], $x['dated'], $x['private']); sort($ids);
A('FS-erase-listed', jf_ids($l) === $ids && strpos($l['out'], 'secret') === false && jf_kget($x['private'], 'adm', true)['code'] === 404 && jf_ids(jf_fd('owner')) === array(), sa_all(jf_ids($l)));
$nid = jf_note(array('NOTE_TEXT' => 'written after')); jf_del($nid, 'kim'); $bad = $saKept($x, 'adm');   // the next delete on the report changes nothing of it
A('FS-erase-next-delete', !$bad && jf_kget($x['private'], 'adm', true)['code'] === 404 && jf_ids(jf_fd('kim')) === array(), implode('; ', $bad));
$saNo = array();
foreach (array('the files' => '/^DELETE FROM PENUMBRA_FILES/', 'the marks' => '/^UPDATE PENUMBRA_FILES f SET DELETED_AT/', 'the lock' => '/FOR UPDATE/', 'the commit' => '') as $w => $sq) {
    $x = $saStay(); if ($sq === '') $GLOBALS['JF_COMMIT_FAIL'] = true; else $GLOBALS['SA_REFUSE'] = $sq;
    $n0 = jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL'); $r = sa_erase(); $GLOBALS['JF_COMMIT_FAIL'] = false;
    if (jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') !== $n0 || jf_row('PENUMBRA_FILES', $x['held'])['DELETED_AT'] !== null || jf_row('PENUMBRA_FILES', $x['plain']) === null || (int)$r['j']['deleted'] !== 0
        || empty($r['j']['per_report'][0]['error']) || isset($r['j']['files_kept']) || jv_n($r['j']['errors']) !== 1) $saNo[] = $w . ': ' . $r['out'];
}
A('FS-erase-all-or-nothing', !$saNo, implode(' | ', $saNo));
jf_reset(true); jf_note(array('NOTE_TEXT' => 'a')); $DB->db->exec('DROP TABLE PENUMBRA_FILES'); foreach ($DB->q("SELECT name FROM sqlite_master WHERE type = 'index' AND sql LIKE '%ATTACH_FILE_ID%'") as $ix) $DB->db->exec('DROP INDEX ' . $ix['name']);
$DB->db->exec('ALTER TABLE PENUMBRA_JOURNAL DROP COLUMN ATTACH_FILE_ID');
$r = sa_erase();
A('FS-erase-no-store', jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0 && sa_ok($r) && $r['j']['errors'] === array() && (int)$r['j']['deleted'] === 1 && !isset($r['j']['files_kept']), $r['out']);

// ---- the report purged with the tool: the same, and a hold stops it
$x = $saStay(); $r = sa_cli(array('--report=jj', '--commit', '--yes'));
A('FS-cli-held-refused', $r['end'] === '1' && strpos($r['out'], 'Refused. Files of jj are on hold.') !== false && jf_n('SELECT COUNT(*) FROM PENUMBRA_REPORTS') === 1 && jf_row('PENUMBRA_JOURNAL', $x['nh']) !== null, substr($r['out'] . $r['thrown'] . sa_all($r['logs']), -500));
$r = sa_cli(array('--report=jj', '--commit', '--yes', '--keep-held')); $bad = $saKept($x, 'PURGE');
A('FS-cli-marks-what-stays', $r['end'] === '0' && !$bad && jf_n('SELECT COUNT(*) FROM PENUMBRA_REPORTS') === 0 && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 0, implode('; ', $bad) . ' ' . substr($r['out'] . $r['thrown'] . sa_all($r['logs']), -500));
$x = $saStay(); $o = sa_took(function () { return sa_cli(array('--report=jj', '--commit', '--yes', '--keep-held')); });
A('FS-cli-order', substr($o, 0, 5) === 'KrnNF', $o);   // the key record's rows, the report's row, its notes, their files
$x = $saStay(); $r = sa_cli(array('--report=jj'));
A('FS-cli-dry-run', $r['end'] === '0' && strpos($r['out'], 'With --commit this is refused as it is.') !== false && jf_row('PENUMBRA_JOURNAL', $x['nh']) !== null && jf_row('PENUMBRA_FILES', $x['plain']) !== null, substr($r['out'] . $r['thrown'], -500));
jf_reset(true); list($nid, $fid) = jf_stored(array(), $SMALL, null, array('RETAIN_UNTIL' => '2030-01-01'));
$r = sa_cli(array('--report=jj', '--commit', '--yes')); $f = jf_row('PENUMBRA_FILES', $fid);
$DB->x("UPDATE PENUMBRA_FILES SET RETAIN_UNTIL = '2026-01-01', DELETED_AT = '2026-01-01 08:00:00.000000' WHERE ID = ? AND DELETED_AT IS NOT NULL", array($fid)); jf_job();
A('FS-cli-dated-cleaned-up', $r['end'] === '0' && $f && $f['DELETED_AT'] !== null && jf_row('PENUMBRA_FILES', $fid) === null, substr($r['out'] . $r['thrown'], -300));

// ---- SA13 the older of a report's two Deleted entries restored: its data is found where it went, whatever of it is left
$saA = strpos($RS0 = str_replace("\r\n", "\n", file_get_contents($app . '/restore_server_report.php')), "        \$relinkFrom = \$prior_report_id;\n"); $saB = strpos($RS0, "        // 4b. RE-POINT THE REPORT'S ORPHANED AUDIT ROWS.");
$saChainCode = ($saA !== false && $saB > $saA) ? str_replace(array('readClobViaOci8(', 'error_log('), array('sa_clob(', 'jf_log('), substr($RS0, $saA, $saB - $saA)) : '';
class SaPdo extends Pdo\Sqlite { #[\ReturnTypeWillChange] public function prepare($q, $o = array()) { return parent::prepare(preg_replace('/FETCH FIRST (\d+) ROWS ONLY/', 'LIMIT $1', $q), $o); } }
function sa_clob($t, $c, $k, $id) { return $GLOBALS['SA_P']->query("SELECT $c FROM $t WHERE $k = " . (int)$id)->fetchColumn(); }
// #10 deleted, restored as #20, deleted again; now its older entry (#10) is restored as #30. $rows: array(table, report ID, what)
function sa_chain(array $rows, $code) {
    $P = $GLOBALS['SA_P'] = new SaPdo('sqlite::memory:'); $P->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $P->createFunction('JSON_VALUE', function ($j, $p) { $d = json_decode((string)$j, true); $k = substr($p, 2); return is_array($d) && isset($d[$k]) ? (string)$d[$k] : null; }, 2);
    foreach (array('TO_CHAR', 'TO_TIMESTAMP') as $f) $P->createFunction($f, function ($v) { return $v; }, 2);
    foreach (array('JOURNAL', 'JOURNAL_SEEN', 'JOURNAL_TOGGLE', 'SNAPS', 'PRESETS', 'FILES') as $t) $P->exec("CREATE TABLE PENUMBRA_$t (ID INTEGER, REPORT_ID INTEGER, WHAT TEXT)");
    $P->exec('CREATE TABLE PENUMBRA_REPORTS (ID INTEGER, SHORT_ID TEXT)'); $P->exec('CREATE TABLE PENUMBRA_AUDIT (ID INTEGER, REPORT_ID INTEGER, ACTION TEXT, "TIMESTAMP" TEXT, "BEFORE" TEXT, SOURCE_DATA TEXT)');
    $au = $P->prepare('INSERT INTO PENUMBRA_AUDIT VALUES (?, NULL, ?, ?, ?, ?)');
    $au->execute(array(1, 'DELETE', '2026-12-01 09:00:00.000000', json_encode(array('short_id' => 'rep-a', 'report_id' => 10, 'owner_id' => 'own')), null));
    $au->execute(array(2, 'RESTORE', '2026-12-02 09:00:00.000000', null, json_encode(array('prior_report_id' => 10))));
    $au->execute(array(3, 'DELETE', '2026-12-03 09:00:00.000000', json_encode(array('short_id' => 'rep-a', 'report_id' => 20, 'owner_id' => 'own')), null));
    $P->exec("INSERT INTO PENUMBRA_REPORTS VALUES (30, 'rep-a')");
    foreach ($rows as $r) $P->exec("INSERT INTO PENUMBRA_{$r[0]} VALUES (1, {$r[1]}, '{$r[2]}')");
    $oracleConn = $P; $prior_report_id = 10; $report_id_num_for_audit = 30; $prior_still_live = false; $short_id = 'rep-a'; $effective_owner_id = 'own'; $relinkFrom = 0;
    eval($code);
    $o = array(); foreach (array('JOURNAL', 'SNAPS', 'PRESETS', 'FILES') as $t) foreach ($P->query("SELECT * FROM PENUMBRA_$t") as $x) if ((int)$x['REPORT_ID'] === 30) $o[] = $x['WHAT'];
    return $relinkFrom . ': ' . implode(', ', $o);
}
$saCh = array(sa_chain(array(array('JOURNAL', 20, 'a note'), array('FILES', 20, 'a file')), $saChainCode), sa_chain(array(array('FILES', 20, 'a held file'), array('SNAPS', 20, 'a snapshot')), $saChainCode),
    sa_chain(array(array('SNAPS', 20, 'a snapshot'), array('PRESETS', 20, 'a preset')), $saChainCode), sa_chain(array(array('PRESETS', 10, 'an old preset'), array('JOURNAL', 20, 'a note'), array('FILES', 20, 'a file')), $saChainCode),
    sa_chain(array(array('FILES', 10, 'a file here'), array('JOURNAL', 20, 'a note')), $saChainCode), sa_chain(array(array('PRESETS', 10, 'a preset here'), array('SNAPS', 20, 'a snapshot')), $saChainCode), sa_chain(array(), $saChainCode));
A('FS-chain-notes', $saCh[0] === '20: a note, a file', $saCh[0]);
A('FS-chain-files-only', $saCh[1] === '20: a snapshot, a held file', $saCh[1]);
A('FS-chain-snapshots-presets', $saCh[2] === '20: a snapshot, a preset', $saCh[2]);
A('FS-chain-old-preset-left', $saCh[3] === '20: a note, a file', $saCh[3]);   // a preset left under the old number does not hide the journal
A('FS-chain-own-first', $saCh[4] === '10: a file here' && $saCh[5] === '10: a preset here' && $saCh[6] === '10: ', sa_all(array_slice($saCh, 4)));
$BODIES = $saBodies;

// (2026-12-26, addfiles) a new note's file on a full report, or past one person's share of it: the code upload_start gives, by which "Add files" sends no more of them
jf_reset(true); $GLOBALS['JF_CAP'] = 1; jf_note(array('NOTE_TEXT' => 'fills the cap')); $r = jf_run('add', 'kim', jf_upload($SMALL));
$GLOBALS['JF_CAP'] = 1000; $GLOBALS['JF_ACAP'] = 'Your share is full.'; $x = jf_run('add', 'kim', jf_upload($SMALL)); $GLOBALS['JF_ACAP'] = null;
A('FS-add-full', $r['code'] === 400 && ($r['j']['code'] ?? '') === 'cap' && strpos($r['j']['message'], 'maximum of 1 journal notes') !== false
    && $x['code'] === 400 && ($x['j']['code'] ?? '') === 'cap' && $x['j']['message'] === 'Your share is full.' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1, jf_brief($r) . jf_brief($x));

// ============================================================================================ SD: fsweep, the files taken, sent in pieces, downloaded, zipped and searched
// (2026-12-23, fsweep) Which files are taken and under what name; one begun again when no answer came; the words of a refusal;
// one download one audit row; a zip of files that changed since they were listed; a file number an old note still says;
// files_move under the order of locks.
function sd_fn($fn) { $a = array_slice(func_get_args(), 1); return function_exists($fn) ? call_user_func_array($fn, $a) : '(no ' . $fn . ')'; }
function sd_take($bytes, $name, $sniff) {   // what the server makes of a file: its type ('' refused), and the words of a refusal
    $p = $GLOBALS['TMP'] . DIRECTORY_SEPARATOR . 'sd' . mt_rand() . '.bin'; file_put_contents($p, $bytes);
    $was = isset($GLOBALS['JF_SNIFF']) ? $GLOBALS['JF_SNIFF'] : null; $GLOBALS['JF_SNIFF'] = $sniff;
    $t = sd_fn('journalAttachTypeOf', $p, $name); $w = $t === '' ? sd_fn('journalAttachRefusal', $p, $name) : '';
    if ($was === null) unset($GLOBALS['JF_SNIFF']); else $GLOBALS['JF_SNIFF'] = $was;
    @unlink($p);
    return array($t, $w);
}
function sd_sniffed($sniff, $do) { $GLOBALS['JF_SNIFF'] = $sniff; try { return $do(); } finally { unset($GLOBALS['JF_SNIFF']); } }
function sd_ole($stream, $before = 1024, $after = 4096) {   // an OLE compound file as far as the server looks: its first bytes, a stream's name in its directory
    $u = ''; foreach (str_split((string)$stream) as $c) $u .= $c . "\0";
    return "\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1" . str_repeat("\x01", $before - 8) . $u . str_repeat("\x02", $after);
}
function sd_last() { $r = $GLOBALS['DB']->one('SELECT ID, NOTE_TEXT, ATTACH_NAME, ATTACH_MIME, ATTACH_FILE_ID FROM PENUMBRA_JOURNAL ORDER BY ID DESC'); return $r ? $r : array('ATTACH_NAME' => null, 'ATTACH_MIME' => null, 'NOTE_TEXT' => null); }
function sd_swap($key, $from, $to, $do) {   // $do with a call of one action's code led somewhere else
    global $BODIES; $was = $BODIES[$key]; $BODIES[$key] = str_replace($from, $to, $was);
    try { return $do(); } finally { $BODIES[$key] = $was; }
}
function sd_limit($s = null) { if ($s !== null) $GLOBALS['SD_LIMIT'][] = $s; return true; }
function sd_age($tok, $secs) { touch(journalBigDir() . '/' . $tok . '.json', time() - $secs); clearstatcache(); }
function sd_clear() { $d = journalBigDir(); foreach (bg_left() as $f) @unlink($d . '/' . $f); }
function sd_tok($name, $user = 'kim', $size = 9000000) { $r = bg_start($user, array('name' => $name, 'size' => $size)); return isset($r['j']['token']) ? (string)$r['j']['token'] : ''; }
function sd_order(array $log, array $marks) {   // where each statement was first run: ascending, all there
    $at = array();
    foreach ($marks as $m) { $at[$m] = null; foreach ($log as $i => $sql) { if (strpos($sql, $m) !== false) { $at[$m] = $i; break; } } }
    $v = array_values($at); $s = $v; sort($s);
    return array(!in_array(null, $v, true) && $v === $s && count(array_unique($v)) === count($v), $at);
}
$SDOX = 'application/vnd.openxmlformats-officedocument.';
$sdMime = array('docx' => $SDOX . 'wordprocessingml.document', 'xlsx' => $SDOX . 'spreadsheetml.sheet', 'pptx' => $SDOX . 'presentationml.presentation');
jf_reset(true); jf_flag_clear();
unset($GLOBALS['JF_SNIFF']);
$GLOBALS['BGB'] = jf_bytes(9000000, 'sd'); $sdB = $GLOBALS['BGB']; $GLOBALS['BGP'] = $sdP = JOURNAL_BIG_PIECE_BYTES;   // three pieces, the last a short one

// ---- SD1 the type of a file
$bad = array(); $locked = sd_ole('EncryptedPackage');
foreach ($sdMime as $x => $mt) foreach (array('application/encrypted', 'application/cdfv2', 'application/x-ole-storage', 'application/octet-stream') as $sn) {
    $t = sd_take($locked, 'Consent.' . $x, $sn); if ($t[0] !== $mt) $bad[] = $x . ' as ' . $sn . ': ' . json_encode($t);
}
A('FS-take-password', !$bad, implode(' | ', $bad));
$bad = array();
foreach ($sdMime as $x => $mt) {
    $r = sd_sniffed('application/encrypted', function () use ($locked, $x) { return jf_run('add', 'kim', jf_upload($locked, 'Consent.' . $x)); }); $n = sd_last();
    if (($r['j']['status'] ?? '') !== 'success' || $n['ATTACH_NAME'] !== 'Consent.' . $x || $n['ATTACH_MIME'] !== $mt) $bad[] = 'add ' . $x . ' ' . jf_brief($r) . json_encode($n);
    list($vn, $vf) = jf_stored(array('CREATED_BY' => 'kim'), $SMALL);
    $r = sd_sniffed('application/encrypted', function () use ($locked, $x, $vn) { return jv_version('kim', $vn, $locked, 'Consent v2.' . $x); }); $n = jf_row('PENUMBRA_JOURNAL', $vn);
    if ($r['code'] !== 200 || $n['ATTACH_NAME'] !== 'Consent v2.' . $x || $n['ATTACH_MIME'] !== $mt) $bad[] = 'version ' . $x . ' ' . jf_brief($r);
}
$big = $locked . str_repeat("\x03", $sdP);
$r = sd_sniffed('application/encrypted', function () use ($big) { list($t, $x) = bg_send($big, 'kim', 'Big consent.docx'); return bg_add($t); }); $n = sd_last();
if (($r['j']['status'] ?? '') !== 'success' || $n['ATTACH_NAME'] !== 'Big consent.docx' || $n['ATTACH_MIME'] !== $sdMime['docx']) $bad[] = 'in pieces ' . jf_brief($r);
A('FS-take-password-kept', !$bad, implode(' | ', $bad));
// an old .doc under a new name is no such file: what is encrypted is looked for, wherever it is in the file
$t = sd_take(sd_ole('WordDocument'), 'Old.docx', 'application/cdfv2');
A('FS-take-ole-renamed', $t[0] === '' && is_string($t[1]) && strpos($t[1], 'That file type is not allowed. Accepted: ') === 0, json_encode($t));
$bad = array();
foreach (array(1048576 - 8, 1048576 - 31, 1048576, 2 * 1048576 - 1) as $o) { $t = sd_take(sd_ole('EncryptedPackage', $o), 'Far.docx', 'application/cdfv2'); if ($t[0] !== $sdMime['docx']) $bad[] = $o . ' ' . json_encode($t); }
A('FS-take-ole-far', !$bad, implode(' | ', $bad));
$bad = array(); $zipB = "PK\x03\x04" . $SMALL;
foreach ($sdMime as $x => $mt) { $t = sd_take($zipB, 'Parts.' . $x, 'application/octet-stream'); if ($t[0] !== $mt) $bad[] = $x . ' ' . json_encode($t); }
$t = sd_take($SMALL, 'Parts.docx', 'application/octet-stream'); if ($t[0] !== '') $bad[] = 'no zip at all: ' . json_encode($t);
$t = sd_take($zipB, 'Parts.zip', 'application/zip'); if ($t[0] !== '') $bad[] = 'a plain zip: ' . json_encode($t);
A('FS-take-zip-order', !$bad, implode(' | ', $bad));
// an Office file read only as what it is packed in is the kind its name says
$bad = array(); $by = array_flip(journalAllowedAttachMime());
foreach (array('doc', 'xls', 'ppt') as $x) foreach (array('application/cdfv2', 'application/x-ole-storage', 'application/vnd.ms-office') as $sn) { $t = sd_take(sd_ole('Contents'), 'Old.' . $x, $sn); if ($t[0] !== $by[$x]) $bad[] = $x . ' ' . json_encode($t); }
foreach (array('docx', 'xlsx', 'pptx', 'ods', 'odt') as $x) { $t = sd_take($zipB, 'New.' . $x, 'application/zip'); if ($t[0] !== $by[$x]) $bad[] = $x . ' ' . json_encode($t); }
foreach (array('pdf', 'png', 'txt') as $x) { $t = sd_take(sd_ole('Contents') . "\0", 'Old.' . $x, 'application/cdfv2'); if ($t[0] !== '') $bad[] = $x . ' ' . json_encode($t); }
A('FS-take-by-name', !$bad, implode(' | ', $bad));

$bad = array();
foreach (array(array("From: a@b.c\nSubject: consent\n\nsee below", 'mail.txt', 'message/rfc822'), array("{\"a\":1}\n{\"a\":2}\n", 'app.log', 'application/x-ndjson'),
               array("{\"a\":1}\n{\"a\":2}\n", 'rows.json', 'application/x-ndjson'), array("#!/bin/sh\necho hi\n", 'steps.txt', 'text/x-shellscript'),
               array("<!DOCTYPE html><p>x</p>", 'page.txt', 'text/html'), array("\xFF\xFEa\0b\0", 'wide.txt', 'application/octet-stream'),
               array('x', 'one.txt', 'application/octet-stream'), array("a\tb\x0C\x1B[0m\r\n\x1A", 'term.log', 'application/octet-stream')) as $c) {
    $t = sd_take($c[0], $c[1], $c[2]); if ($t[0] !== 'text/plain') $bad[] = $c[1] . ' as ' . $c[2] . ': ' . json_encode($t);
    $r = sd_sniffed($c[2], function () use ($c) { return jf_run('add', 'kim', jf_upload($c[0], $c[1])); }); $n = sd_last();
    if (($r['j']['status'] ?? '') !== 'success' || $n['ATTACH_NAME'] !== $c[1] || $n['ATTACH_MIME'] !== 'text/plain') $bad[] = 'add ' . $c[1] . ' ' . jf_brief($r) . json_encode($n);
}
A('FS-take-text', !$bad, implode(' | ', $bad));
$bad = array();
foreach (array(array('<html><script>x</script></html>', 'page.xml', 'text/html'), array('<svg onload="x"/>', 'pic.xml', 'image/svg+xml'), array('<html/>', 'page.xml', 'application/xhtml+xml'),
               array("text, then\0a zero byte", 'notes.txt', 'application/octet-stream'), array("a\x07b", 'bell.log', 'application/octet-stream'), array("#!/bin/sh\n", 'steps.sh', 'text/x-shellscript'),
               array('MZ', 'setup.exe', 'application/x-dosexec'), array('<html></html>', 'page.html', 'text/html')) as $c) {
    $t = sd_take($c[0], $c[1], $c[2]); if ($t[0] !== '' || strpos((string)$t[1], 'That file type is not allowed. Accepted: ') !== 0) $bad[] = $c[1] . ' ' . json_encode($t);
}
A('FS-take-text-not', !$bad, implode(' | ', $bad));

// ---- SD1b (2026-12-25, jfkinds) emails, HEIC photos and TIFF scans: what is one, under which name it is kept, what only looks it. The
// sniffer's words here are the ones the server's own said of such files (a mail that starts with To: is a web page to it, one with a Word object in it a .doc)
$jkMail = "From: a@b.c\r\nSubject: consent\r\n\r\nsee below\r\n"; $jkMsg = sd_ole('__properties_version1.0'); $jkTif = "II*\0\x08\0\0\0" . str_repeat("\0", 60); $jkOut = 'application/vnd.ms-outlook'; $jkRfc = 'message/rfc822';
$jkBox = function ($main, $more = '', $n = null) { $b = 'ftyp' . $main . "\0\0\0\0" . $more; return pack('N', $n === null ? strlen($b) + 4 : $n) . $b . "\0\0\0\x08mdat"; };
$jkSay = array('msg' => 'an Outlook email', 'eml' => 'an email', 'heic' => 'an HEIC photo', 'heif' => 'an HEIF photo', 'tif' => 'a TIFF picture', 'tiff' => 'a TIFF picture');
$jkAll = function (array $rows) use ($jkSay) {   // each: the bytes, the name, what the sniffer says, the type ('' refused), the name kept
    $bad = array();
    foreach ($rows as $c) {
        $t = sd_take($c[0], $c[1], $c[2]); $x = strtolower(pathinfo($c[1], PATHINFO_EXTENSION)); $n0 = jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL'); $n1 = jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES');
        $r = sd_sniffed($c[2], function () use ($c) { return jf_run('add', 'kim', jf_upload($c[0], $c[1])); }); $n = sd_last();
        if ($t[0] !== $c[3]) $bad[] = $c[1] . ' as ' . $c[2] . ': ' . json_encode($t);
        elseif ($c[3] === '') {
            $w = isset($jkSay[$x]) ? 'This .' . $x . ' is not ' . $jkSay[$x] . ' inside: it is damaged, or another kind of file under that name.' : 'That file type is not allowed. Accepted: ' . (defined('JOURNAL_ATTACH_KINDS') ? JOURNAL_ATTACH_KINDS : '?') . '.';
            if ($t[1] !== $w || $r['code'] !== 400 || ($r['j']['message'] ?? '') !== $w || jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') !== $n0 || jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') !== $n1) $bad[] = $c[1] . ' not refused so: ' . json_encode($t[1]) . jf_brief($r);
        } elseif (($r['j']['status'] ?? '') !== 'success' || $n['ATTACH_NAME'] !== $c[4] || $n['ATTACH_MIME'] !== $c[3]) $bad[] = $c[1] . ' kept as ' . json_encode($n) . jf_brief($r);
    }
    return $bad;
};
$bad = $jkAll(array(array($jkTif, 'Scan.tif', 'image/tiff', 'image/tiff', 'Scan.tif'), array($jkTif, 'Scan.TIFF', 'image/tiff', 'image/tiff', 'Scan.TIFF'), array($jkTif, 'scan', 'image/tiff', 'image/tiff', 'scan.tif'), array($jkTif, 'Consent v1.2', 'image/tiff', 'image/tiff', 'Consent v1.2.tif'),
    array($jkTif, 'photo.jpg', 'image/tiff', 'image/tiff', 'photo.tif'), array($jkTif, 'photo.heic', 'image/tiff', 'image/tiff', 'photo.tif'), array($jkTif, 'photo.nef', 'image/tiff', ''), array($jkTif, 'photo.DNG', 'image/tiff', ''), array($jkTif, 'photo.cr2', 'image/tiff', ''), array($jkTif, 'notes.txt', 'image/tiff', ''),
    array('no picture', 'Scan.tif', 'text/plain', 'text/plain', 'Scan.txt'), array("\0\x01\x02", 'Scan.tif', 'application/octet-stream', ''), array("\0\x01\x02", 'Scan.tiff', 'application/octet-stream', '')));
A('JK-take-tiff', !$bad, implode(' | ', array_slice($bad, 0, 5)));
$bad = $jkAll(array(array($jkBox('heic', 'mif1heic'), 'IMG_1.HEIC', 'image/heic', 'image/heic', 'IMG_1.HEIC'), array($jkBox('mif1', 'mif1heic'), 'IMG_2.heic', 'image/heif', 'image/heif', 'IMG_2.heic'), array($jkBox('heic', 'mif1'), 'IMG_3.heif', 'image/heic', 'image/heic', 'IMG_3.heif'),
    array($jkBox('heic', 'mif1'), 'photo.jpg', 'image/heic', 'image/heic', 'photo.heic'), array($jkBox('mif1', 'heic'), 'photo', 'image/heif', 'image/heif', 'photo.heif'), array($jkBox('heix', 'mif1heix'), 'IMG_4.heic', 'application/octet-stream', 'image/heic', 'IMG_4.heic'),
    array($jkBox('hevc', 'msf1hevc'), 'Live.heic', 'image/heic-sequence', 'image/heic', 'Live.heic'), array($jkBox('msf1', 'hevc'), 'Live.heif', 'image/heif-sequence', 'image/heif', 'Live.heif'), array($jkBox('avci', 'mif1avci'), 'old.heif', 'image/heif', 'image/heif', 'old.heif'),
    array($jkBox('avif', 'avifmif1miaf'), 'pic.avif', 'image/avif', ''), array($jkBox('mif1', 'avifmiaf'), 'pic.avif', 'image/heif', ''), array($jkBox('mif1', 'avifmiaf'), 'pic.heic', 'image/heif', ''), array($jkBox('msf1', 'avis'), 'pic.heif', 'image/heif-sequence', ''),
    array($jkBox('mp42', 'isommp42'), 'clip.heic', 'video/mp4', ''), array($jkBox('qt  '), 'clip.heif', 'video/quicktime', ''), array($jkBox('mp42', 'isom', 20) . 'heicheic', 'clip.heic', 'video/mp4', ''),   // brands past the end of the box are none
    array("\xFF\xD8\xFF\xE0", 'IMG_5.heic', 'image/jpeg', 'image/jpeg', 'IMG_5.jpg'), array("\0\0\0", 'IMG_6.heic', 'application/octet-stream', '')));
A('JK-take-heic', !$bad, implode(' | ', array_slice($bad, 0, 5)));
$bad = $jkAll(array(array($jkMsg, 'Fit test.msg', $jkOut, $jkOut, 'Fit test.msg'), array($jkMsg, 'Fit test.MSG', 'application/cdfv2', $jkOut, 'Fit test.MSG'), array($jkMsg, 'With a table.msg', 'application/msword', $jkOut, 'With a table.msg'), array($jkMsg, 'With a sheet.msg', 'application/vnd.ms-excel', $jkOut, 'With a sheet.msg'),
    array($jkMsg, 'FW Results', $jkOut, $jkOut, 'FW Results.msg'), array($jkMsg, 'mail.dat', $jkOut, $jkOut, 'mail.msg'), array(sd_ole('__properties_version1.0', 1048576 - 9), 'Far.msg', $jkOut, $jkOut, 'Far.msg'),
    array('!BDN' . str_repeat("\x01", 600), 'folder.pst', $jkOut, ''), array('!BDN' . str_repeat("\x01", 600), 'folder.msg', $jkOut, ''), array(sd_ole('Contents'), 'template.oft2', $jkOut, ''), array(sd_ole('Contents'), 'odd.msg', $jkOut, ''), array(sd_ole('Contents'), 'odd.msg', 'application/cdfv2', ''),
    array('__properties_version1.0', 'words.msg', 'application/octet-stream', ''), array(sd_ole('WordDocument'), 'Letter.msg', 'application/msword', 'application/msword', 'Letter.doc'), array('just words', 'words.msg', 'text/plain', 'text/plain', 'words.txt')));
A('JK-take-msg', !$bad, implode(' | ', array_slice($bad, 0, 5)));
$rows = array(); foreach (array("Date: Mon, 22 Dec 2025 10:15:00 -0500\r\nFrom: a@b.c\r\nTo: x@y.z\r\n\r\nhi" => 'text/plain', "To: x@y.z\r\nSubject: s\r\n\r\n<p>hi" => 'text/html', "Message-ID: <1@b>\r\nDate: x\r\n\r\n" => 'text/html', "X-MS-Exchange: 1\r\nX-Other: 2\r\nReceived: from a\r\n\tby b\r\nReturn-Path: <a@b.c>\r\n\r\n" => 'text/html',
    "DKIM-Signature: v=1; a=rsa;\r\n b=abc=\r\nFrom: a@b.c\r\nTo: d\r\n" => 'text/html', "MIME-Version: 1.0\nFrom: a@b.c\n\nx" => 'text/plain', "\xEF\xBB\xBFFrom: a@b.c\nTo: d\n\nx" => 'text/plain', "From a@b.c Mon Dec 22 10:15:00 2025\nFrom: a@b.c\nTo: d\n\nx" => 'application/mbox', ">From a@b.c Mon\nFrom: a@b.c\nTo: d\n\nx" => 'text/plain',
    "from: a@b.c\rto: d\r\rx" => 'application/octet-stream', "FROM : a@b.c\nTO: d\n\nx" => 'text/plain', "X-A: \xE9\nFrom: a@b.c\nTo: d\n\n\x01\x02" => 'application/octet-stream', $jkMail => $jkRfc, "Subject: only this\n\nx" => $jkRfc) as $b => $sn) $rows[] = array($b, 'RE Fit test.eml', $sn, $jkRfc, 'RE Fit test.eml');
$rows[] = array($jkMail, 'RE Fit test', $jkRfc, $jkRfc, 'RE Fit test.eml'); $rows[] = array($jkMail, 'RE Fit test.msg', $jkRfc, $jkRfc, 'RE Fit test.eml'); $rows[] = array($jkMail, 'Version 1.2', $jkRfc, $jkRfc, 'Version 1.2.eml');
foreach (array('txt', 'log', 'md', 'csv') as $x) $rows[] = array($jkMail, 'saved.' . $x, $jkRfc, 'text/plain', 'saved.' . $x);   // saved as text: it stays that
$bad = $jkAll($rows); A('JK-take-eml', !$bad, implode(' | ', array_slice($bad, 0, 5)));
$long = ''; for ($i = 0; $i < 420; $i++) $long .= "X-$i: a\n";
$rows = array(array($jkMail, 'page.mht', $jkRfc, ''), array($jkMail, 'page.mhtml', $jkRfc, ''), array($jkMail, 'box.mbox', $jkRfc, ''), array($jkMail, 'scan.pdf', $jkRfc, ''), array("Subject: groceries\nmilk\n", 'list', $jkRfc, ''), array("Subject: groceries\nmilk\n", 'list.msg', $jkRfc, ''),
    array("Subject: one header\n\nx", 'a.eml', 'text/html', ''), array("Foo: 1\nBar: 2\nFrom: x\n\n", 'a.eml', 'text/html', ''), array("From: a\nno header\nTo: d\n\n", 'a.eml', 'text/html', ''), array(" From: a\nTo: d\n\n", 'a.eml', 'text/html', ''), array(" x\nFrom: a\nTo: d\n\n", 'a.eml', 'text/html', ''), array("\nFrom: a\nTo: d\n\n", 'a.eml', 'text/html', ''), array("<html>From: a\nTo: d", 'a.eml', 'text/html', ''),
    array($long . "From: a\nTo: d\n\n", 'a.eml', 'text/html', ''), array("From: a\n\nTo: d\n", 'a.eml', 'text/html', ''), array("\x01\x02", 'a.eml', 'application/octet-stream', ''), array('just words', 'note.eml', 'text/plain', 'text/plain', 'note.txt'));
$bad = $jkAll($rows); A('JK-take-eml-not', !$bad, implode(' | ', array_slice($bad, 0, 5)));
// each way a file comes in: a new version, sent in pieces; and each goes out as a download, also when it is asked for as a picture
$bad = array();
foreach (array(array($jkMsg, 'Fit test.msg', $jkOut), array($jkMail, 'RE Fit test.eml', $jkRfc), array($jkTif, 'Scan.tif', 'image/tiff'), array($jkBox('heic', 'mif1'), 'IMG_1.heic', 'image/heic')) as $c) {
    list($vn, $vf) = jf_stored(array('CREATED_BY' => 'kim'), $SMALL);
    $r = sd_sniffed($c[2], function () use ($c, $vn) { return jv_version('kim', $vn, $c[0], $c[1]); }); $n = jf_row('PENUMBRA_JOURNAL', $vn);
    if ($r['code'] !== 200 || $n['ATTACH_NAME'] !== $c[1] || $n['ATTACH_MIME'] !== $c[2]) $bad[] = 'version ' . $c[1] . ' ' . jf_brief($r);
    $big = $c[0] . str_repeat("\x03", $sdP);
    $r = sd_sniffed($c[2], function () use ($big, $c) { list($t, $x) = bg_send($big, 'kim', $c[1]); return bg_add($t); }); $n = sd_last();
    if (($r['j']['status'] ?? '') !== 'success' || $n['ATTACH_NAME'] !== $c[1] || $n['ATTACH_MIME'] !== $c[2]) $bad[] = 'in pieces ' . $c[1] . ' ' . jf_brief($r);
    foreach (array(array(), array('inline' => '1')) as $g) {
        $r = jf_run('attachment', 'kim', array('get' => array('note_id' => (string)$vn) + $g, 'method' => 'GET'));
        if ($r['code'] !== 200 || $r['out'] !== $c[0] || jz_hdr($r, 'Content-Type') !== 'application/octet-stream' || strpos((string)jz_hdr($r, 'Content-Disposition'), 'attachment; filename="' . $c[1] . '"') !== 0 || jz_hdr($r, 'X-Content-Type-Options') !== 'nosniff') $bad[] = 'out ' . $c[1] . json_encode($g) . ' ' . $r['code'] . ' ' . $r['hdr'];
    }
}
A('JK-in-and-out', !$bad, implode(' | ', array_slice($bad, 0, 4)));
// the page's lists are the server's: main.js's for the file box (HEIC beside it: Apple's browsers are not told), and the one index.php starts with
$jkJs = is_file($app . '/js/main.js') ? (string)file_get_contents($app . '/js/main.js') : ''; $jkIx = is_file($app . '/index.php') ? (string)file_get_contents($app . '/index.php') : '';
$box = preg_match("/var JOURNAL_ATTACH_ACCEPT = '([^']+)';/", $jkJs, $m) ? $m[1] : ''; $heic = preg_match("/var JOURNAL_ATTACH_HEIC = '([^']+)';/", $jkJs, $m) ? $m[1] : '';
$want = array_merge(array_values(journalAllowedAttachMime()), array('jpeg', 'tiff', 'log')); $got = array(); foreach (explode(',', $box . ',' . $heic) as $x) if ($x !== '' && $x[0] === '.') $got[] = substr($x, 1);
$want = array_values(array_unique($want)); sort($want); sort($got); $bad = array();
if ($jkJs !== '' && ($got !== $want || $heic !== '.heic,.heif')) $bad[] = 'main.js: ' . implode(',', array_merge(array_diff($got, $want), array_diff($want, $got))) . ' ' . $heic;
if ($jkIx !== '' && (!preg_match_all('/class="journal-attach-input[^>]*? accept="([^"]*)"/', $jkIx, $m) || array_unique($m[1]) !== array($box))) $bad[] = 'index.php: ' . json_encode($m[1]);
A('JK-lists-agree', !$bad, implode(' | ', $bad));

// ---- SD2 its name
$bad = array();
foreach (array(array('attendees.txt', 'text/csv', 'attendees.txt'), array('app.log', 'text/csv', 'app.log'), array('response.txt', 'application/json', 'response.txt'), array('commas.tsv', 'text/csv', 'commas.tsv'),
               array('Data.JSON', 'text/plain', 'Data.JSON'), array('start.bat', 'text/plain', 'start.txt'), array('page.js', 'application/json', 'page.json'), array('scan.csv', 'application/pdf', 'scan.pdf'),
               array('list', 'text/csv', 'list.csv')) as $c) {
    $r = sd_sniffed($c[1], function () use ($c) { return jf_run('add', 'kim', jf_upload("a,b\n1,2\n", $c[0])); }); $n = sd_last();
    if (($r['j']['status'] ?? '') !== 'success' || $n['ATTACH_NAME'] !== $c[2]) $bad[] = $c[0] . ' as ' . $c[1] . ' kept as ' . $n['ATTACH_NAME'];
}
A('FS-name-text-kept', !$bad, implode(' | ', $bad));
$bad = array();
foreach (array('docm' => 'docx', 'xlsm' => 'xlsx', 'xlsb' => 'xlsx', 'pptm' => 'pptx', 'dotx' => 'docx', 'ppsx' => 'pptx') as $x => $as) {
    $sn = $sdMime[$as];
    foreach (array('Plan.' . $x, 'Plan.' . strtoupper($x), 'Plan.' . $x . ' ', "Plan." . $x . "\xE2\x80\x8E", ' Plan.' . $x . "\t") as $nm) {
        $t = sd_take($zipB, $nm, $sn);
        if ($t[0] !== '' || strpos((string)$t[1], ' (.' . $x . '), which the journal does not take. Save it as .' . $as . ' in ') === false) $bad[] = json_encode($nm) . ' ' . json_encode($t);
    }
    $n0 = jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL');
    $r = sd_sniffed($sn, function () use ($zipB, $x) { return jf_run('add', 'kim', jf_upload($zipB, 'Plan.' . $x . ' ')); });
    if ($r['code'] !== 400 || jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') !== $n0) $bad[] = 'add ' . $x . ' ' . jf_brief($r);
}
A('FS-take-macros-refused', !$bad, implode(' | ', array_slice($bad, 0, 4)));
$bad = array();
foreach (array('Scan.docx ', "Scan.docx\xE2\x80\x8E", " Scan.docx\r") as $nm) { $t = sd_take($zipB, $nm, 'application/zip'); if ($t[0] !== $sdMime['docx']) $bad[] = json_encode($nm) . ' ' . json_encode($t); }
A('FS-take-name-end', !$bad, implode(' | ', $bad));
$bad = array();
foreach (array(array('Export.xls', 'text/html', 'This .xls is not an Excel file inside: it is a web page under that name. Open it in Excel, save it as .xlsx and attach that.'),
               array('Letter.doc', 'text/rtf', 'This .doc is not a Word file inside: it is rich text under that name. Open it in Word, save it as .docx and attach that.'),
               array('Rows.xlsx', 'text/plain', 'This .xlsx is not an Excel file inside: it is plain text under that name. Open it in Excel, save it as .xlsx and attach that.')) as $c) {
    $t = sd_take('<table><tr><td>1', $c[0], $c[1]); if (sd_fn('journalAttachRefusal', __FILE__, $c[0]) === '(no journalAttachRefusal)') { $bad[] = 'no words of its own'; break; }
    $w = sd_sniffed($c[1], function () use ($c) { return sd_fn('journalAttachRefusal', __FILE__, $c[0]); }); if ($w !== $c[2]) $bad[] = $w;
}
A('FS-take-inside-words', !$bad, implode(' | ', $bad));
// the words of what is taken: every kind of the list is in them, and the page says the same
$kinds = defined('JOURNAL_ATTACH_KINDS') ? JOURNAL_ATTACH_KINDS : ''; $bad = array();
foreach (journalAllowedAttachMime() as $mt => $x) { if (!preg_match('/\b' . ($x === 'jpg' ? 'jpeg' : $x) . '\b/i', $kinds)) $bad[] = $x; }
$js = is_file($app . '/js/main.js') ? (string)file_get_contents($app . '/js/main.js') : '';
$r = sd_sniffed('application/x-dosexec', function () { return jf_run('add', 'kim', jf_upload('MZ', 'setup.exe')); });
A('FS-take-words', !$bad && strpos($kinds, 'OpenDocument') !== false && strpos($kinds, 'log') !== false && ($js === '' || strpos($js, "'" . $kinds . "'") !== false)
    && $r['code'] === 400 && $r['j']['message'] === 'That file type is not allowed. Accepted: ' . $kinds . '.', json_encode($bad) . jf_brief($r));

// a name with a double quote comes as %22 in the form: file_name says it as it is
$q = 'Plan "A" 50%22 off.pdf'; $sent = array('file_name' => $q);
$r = jf_run('add', 'kim', jf_upload($SMALL, 'Plan %22A%22 50%22 off.pdf', $sent)); $n = sd_last(); $bad = array();
if (($r['j']['status'] ?? '') !== 'success' || $n['ATTACH_NAME'] !== $q || jf_row('PENUMBRA_FILES', $n['ATTACH_FILE_ID'])['FILE_NAME'] !== $q) $bad[] = 'add ' . jf_brief($r) . $n['ATTACH_NAME'];
$r = jv_version('kim', (int)$n['ID'], $OTHER, 'Plan %22B%22.pdf', array('file_name' => 'Plan "B".pdf')); $n = jf_row('PENUMBRA_JOURNAL', $n['ID']);
if ($r['code'] !== 200 || $n['ATTACH_NAME'] !== 'Plan "B".pdf') $bad[] = 'version ' . jf_brief($r) . $n['ATTACH_NAME'];
A('FS-name-quote', !$bad, implode(' | ', $bad));
$bad = array();
foreach (array('none' => array(array(), 'As sent.pdf'), 'empty' => array(array('file_name' => '  '), 'As sent.pdf'), 'a list' => array(array('file_name' => array('x.pdf')), 'As sent.pdf'),
               'a path' => array(array('file_name' => "..\\..\\a/b\x01.pdf"), '.. .. a b.pdf'), 'another kind' => array(array('file_name' => 'run.exe'), 'run.pdf')) as $k => $c) {
    $r = jf_run('add', 'kim', jf_upload($SMALL, 'As sent.pdf', $c[0])); $n = sd_last();
    if (($r['j']['status'] ?? '') !== 'success' || $n['ATTACH_NAME'] !== $c[1]) $bad[] = $k . ': ' . $n['ATTACH_NAME'] . ' ' . jf_brief($r);
}
$r = sd_sniffed($sdMime['docx'], function () use ($zipB) { return jf_run('add', 'kim', jf_upload($zipB, 'Plan.docx', array('file_name' => 'Plan.docm'))); });
if ($r['code'] !== 400) $bad[] = 'its kind is not asked of the name it is kept under: ' . jf_brief($r);
A('FS-name-sent-beside', !$bad, implode(' | ', $bad));
$bad = array();
foreach (array('5:12 consent.pdf' => '5:12 consent.pdf', 'A: Plan.pdf' => 'A: Plan.pdf', '5/12 consent.pdf' => '5 12 consent.pdf', 'Re: plan.pdf' => 'Re: plan.pdf', ':x.pdf' => ':x.pdf',
               'C:\\Users\\kim\\Plan.pdf' => 'C: Users kim Plan.pdf', "a\nb.pdf" => 'ab.pdf', "in\xE2\x80\xAEgpj.exe" => 'ingpj.exe', '' => 'attachment', ' / ' => 'attachment') as $in => $want) {
    $o = journalSafeFilename($in); if ($o !== $want) $bad[] = json_encode($in) . ' kept as ' . json_encode($o);
}
$r = jf_run('add', 'kim', jf_upload($SMALL, '5:12 consent.pdf')); $n = sd_last(); $z = jz_parse(jz_zip('kim', array((int)$n['ID']))['out']);
A('FS-name-colon', !$bad && $n['ATTACH_NAME'] === '5:12 consent.pdf' && jz_names($z) === array('_index.csv', '5_12 consent.pdf'), implode(' | ', $bad) . $n['ATTACH_NAME'] . json_encode(jz_names($z)));

// ---- SD3 the text sent with a file: a form sends each line break as two characters
$r = jf_run('add', 'kim', jf_upload($SMALL, 'a.pdf', array('note_text' => "one\r\ntwo\rthree\nfour\r\n"))); $n = sd_last();
$long = rtrim(str_repeat(str_repeat('x', 39) . "\n", 200)); $long = substr($long, 0, JOURNAL_NOTE_MAX_CHARS);
$r2 = jf_run('add', 'kim', jf_upload($SMALL, 'a.pdf', array('note_text' => str_replace("\n", "\r\n", $long)))); $n2 = sd_last();
$r3 = jf_run('add', 'kim', jf_upload($SMALL, 'a.pdf', array('note_text' => str_repeat('y', JOURNAL_NOTE_MAX_CHARS + 1))));
A('FS-text-line-breaks', $n['NOTE_TEXT'] === "one\ntwo\nthree\nfour" && substr_count($long, "\n") > 100 && ($r2['j']['status'] ?? '') === 'success' && $n2['NOTE_TEXT'] === $long && $r3['code'] === 400,
    json_encode($n['NOTE_TEXT']) . jf_brief($r2) . jf_brief($r3));
foreach (array('journalSharedHasReplies', 'journalNoteThreadId') as $fn) { if (!function_exists($fn)) { $code = jf_lift($MJ, "function $fn(", true); if ($code !== '') eval($code); } }
if (!isset($BODIES['edit'])) $BODIES['edit'] = jf_lift($MJ, "if (\$action === 'edit') {", false);
$old = jf_note(array('NOTE_TEXT' => "two\r\nlines", 'CREATED_BY' => 'kim'));   // one stored before, as a form sent it
$r = jf_run('edit', 'kim', array('body' => array('note_id' => $old, 'note_text' => "two\nlines"))); $a = jf_aud($r, 'JOURNAL_EDIT');
$GLOBALS['JF_SHARED'] = true;
$sh = jf_note(array('NOTE_TEXT' => "shared\r\ntext", 'CREATED_BY' => 'lee', 'SCOPE' => 'row', 'ROW_KEY' => 'k1'));
$r2 = jf_run('edit', 'kim', array('body' => array('note_id' => $sh, 'note_text' => "shared\ntext", 'base_text' => "shared\ntext")));
$r3 = jf_run('edit', 'kim', array('body' => array('note_id' => $sh, 'note_text' => "shared\nnew text", 'base_text' => "shared\ntext"))); $now = jf_row('PENUMBRA_JOURNAL', $sh);
$GLOBALS['JF_SHARED'] = false;
A('FS-text-edit-unchanged', !empty($r['j']['unchanged']) && !$a && !empty($r2['j']['unchanged']) && ($r3['j']['status'] ?? '') === 'success' && empty($r3['j']['unchanged']) && $now['NOTE_TEXT'] === "shared\nnew text",
    jf_brief($r) . jf_brief($r2) . jf_brief($r3) . json_encode($now['NOTE_TEXT']));

// ---- SD4 a large file begun again: no answer came to the page, and it asks after 1, 2 and 4 seconds
sd_clear(); $t = array(); $bad = array();
foreach (array(7, 6, 4) as $s) $t[] = sd_tok('one.pdf');
foreach (array(7, 6, 4) as $i => $s) sd_age($t[$i], $s);
$r = bg_start('kim', array('name' => 'one.pdf', 'size' => 9000000)); $t4 = (string)($r['j']['token'] ?? '');
if ($t4 === '' || bg_meta($t[0]) !== null || bg_part_size($t[0]) !== -1 || bg_meta($t[1]) === null || bg_meta($t[2]) === null) $bad[] = jf_brief($r) . json_encode(bg_left());
A('FS-big-no-answer', !$bad && count(bg_left()) === 2 * JOURNAL_BIG_PER_USER, implode(' | ', $bad));
// three others on a slow line: their first pieces take a minute or more, and none is lost to a fourth
sd_clear(); $t = array(); foreach (array('a.pdf', 'b.pdf', 'c.pdf') as $nm) $t[] = sd_tok($nm);
foreach ($t as $x) sd_age($x, 150);
$r = bg_start('kim', array('name' => 'd.pdf', 'size' => 9000000)); $p = bg_piece($t[0], 0, substr($sdB, 0, $sdP));
A('FS-big-slow-not-dropped', $r['code'] === 429 && $r['j']['code'] === 'busy' && $p['code'] === 200 && (int)$p['j']['next'] === 1, jf_brief($r) . jf_brief($p));
// the same name at another size, or on another report, is another file
sd_clear(); $t = array(); foreach (array(9000001, 9000002) as $sz) $t[] = sd_tok('one.pdf', 'kim', $sz);
$GLOBALS['JF_RID'] = 200; $t[] = sd_tok('one.pdf'); $GLOBALS['JF_RID'] = 100; foreach ($t as $x) sd_age($x, 20);
$r = bg_start('kim', array('name' => 'one.pdf', 'size' => 9000000)); $m = bg_meta($t[0]);
A('FS-big-same-file-only', $r['code'] === 429 && $m && count(bg_left()) === 6, jf_brief($r) . json_encode(bg_left()));
// ...but one no piece came for in three minutes gives way, the oldest first; another person's never does
sd_clear(); $t = array(); foreach (array('a.pdf', 'b.pdf', 'c.pdf') as $nm) $t[] = sd_tok($nm);
$tl = sd_tok('a.pdf', 'lee'); foreach (array($t[0], $t[1], $t[2], $tl) as $i => $x) sd_age($x, array(200, 300, 20, 600)[$i]);
$r = bg_start('kim', array('name' => 'd.pdf', 'size' => 9000000));
A('FS-big-idle-gives-way', $r['code'] === 200 && bg_meta($t[1]) === null && bg_meta($t[0]) !== null && bg_meta($t[2]) !== null && bg_meta($tl) !== null, jf_brief($r) . json_encode(bg_left()));
// one a piece came for is on its way: it stays, the same file or not, and one whose piece comes after the count
sd_clear(); $t = array(); foreach (array(1, 2, 3) as $i) { $t[] = $x = sd_tok('one.pdf'); bg_piece($x, 0, substr($sdB, 0, $sdP)); sd_age($x, 600); }
$r = bg_start('kim', array('name' => 'one.pdf', 'size' => 9000000)); $none = sd_tok('two.pdf', 'lee');
$kept = journalBigDrop($t[0], 'kim', false, false, false); $still = bg_meta($t[0]); $gone = journalBigDrop($none, 'lee', false, false, false);
A('FS-big-with-pieces-stays', $r['code'] === 429 && count(array_filter($t, 'bg_meta')) === 3 && $kept === false && $still && (int)$still['next'] === 1 && $gone === true && bg_meta($none) === null, jf_brief($r) . json_encode(array($kept, $gone)));
// when it was begun stays when it was begun (the Health page's "the oldest began")
sd_clear(); $x = sd_tok('one.pdf'); $mp = journalBigDir() . '/' . $x . '.json'; $m = bg_meta($x); $m['at'] = time() - 3000; file_put_contents($mp, json_encode($m));
$r = bg_piece($x, 0, substr($sdB, 0, $sdP)); $m2 = bg_meta($x); clearstatcache();
A('FS-big-begun-stays', $r['code'] === 200 && (int)$m2['next'] === 1 && (int)$m2['at'] === (int)$m['at'] && filemtime($mp) > time() - 60, json_encode(array($m['at'], $m2['at'])));

// ---- SD5 a piece the server itself cannot keep says so
$bad = array(); $pp = journalBigDir() . '/' . $x . '.part';
foreach (array(UPLOAD_ERR_NO_TMP_DIR, UPLOAD_ERR_CANT_WRITE) as $e) {
    $r = jf_run('upload_piece', 'kim', array('post' => array('token' => $x, 'index' => '1', 'sha256' => hash('sha256', 'x')), 'files' => array('piece' => array('name' => 'piece', 'type' => '', 'tmp_name' => '', 'error' => $e, 'size' => 0))));
    if ($r['code'] !== 500 || ($r['j']['code'] ?? '') !== 'disk' || strpos($r['j']['message'], 'The server could not keep a piece of the file. Nothing was saved') !== 0 || !$r['logs']) $bad[] = $e . ' ' . jf_brief($r);
}
$r = jf_run('upload_piece', 'kim', array('post' => array('token' => $x, 'index' => '1', 'sha256' => hash('sha256', 'x')), 'files' => array('piece' => array('name' => 'piece', 'type' => '', 'tmp_name' => '', 'error' => UPLOAD_ERR_PARTIAL, 'size' => 0))));
if ($r['code'] !== 422 || $r['j']['code'] !== 'damaged') $bad[] = 'cut short: ' . jf_brief($r);
@chmod($pp, 0444); $r = bg_piece($x, 1, substr($sdB, $sdP, $sdP)); @chmod($pp, 0666);
if ($r['code'] !== 500 || $r['j']['code'] !== 'disk' || strpos($r['j']['message'], 'The server could not keep a piece of the file. Nothing was saved') !== 0) $bad[] = 'its file not writable: ' . jf_brief($r);
$r = bg_piece($x, 1, substr($sdB, $sdP, $sdP)); if ($r['code'] !== 200 || (int)$r['j']['next'] !== 2) $bad[] = 'once it can: ' . jf_brief($r);
A('FS-big-disk-words', !$bad, implode(' | ', $bad));
sd_clear();

// ---- SD6 a download: what the page of a refusal says
jf_reset(true);
$code = str_replace(array('function journalAttachCard(', '__DIR__', 'headers_sent()'), array('function sd_card(', var_export($app, true), 'false'), jf_lift($MJ, 'function journalAttachCard(', true));
if (!is_file($app . '/penumbra_refusal.php')) {   // a mutant's copy has not every file: the page's words alone
    $code = str_replace(array("!is_file(" . var_export($app, true) . " . '/penumbra_refusal.php')", "require_once " . var_export($app, true) . " . '/penumbra_refusal.php';"), array('false', ''), $code);
    if (!function_exists('penumbraRefusalPage')) { function penumbraRefusalPage($status, $title, $body, $o) { echo htmlspecialchars($title . ' ' . $body); } }
}
if (!function_exists('sd_card')) eval($code);
$sdPage = function ($r) {   // the card's own arguments, given to the card itself: the text a person reads
    if (!$r['card']) return '(no card)';
    $_GET = array('action' => 'attachment'); $_SERVER['REQUEST_METHOD'] = 'GET'; $_SERVER['HTTP_ACCEPT'] = 'text/html';
    ob_start(); sd_card($r['card'][0], $r['card'][1], $r['card'][2]); $h = ob_get_clean(); unset($_SERVER['HTTP_ACCEPT']);
    return trim(preg_replace('/\s+/', ' ', html_entity_decode(strip_tags(preg_replace('/<(style|script|title|svg)\b.*?<\/\1>/s', ' ', $h)), ENT_QUOTES)));
};
list($n1, $f1) = jf_stored(array(), $SMALL); $dm = $SMALL; $dm[9] = chr(ord($dm[9]) ^ 1); $DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array($dm, $f1));
list($n2, $f2) = jf_stored(array(), $OTHER); $DB->x('DELETE FROM PENUMBRA_FILES WHERE ID = ?', array($f2));
list($n3, $f3) = jf_stored(array(), $OTHER);
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_DATA = NULL');   // a run where notes keep a copy would read that one
$w = array($sdPage(jf_get($n1)), $sdPage(jf_get($n2)), $sdPage(jf_run('attachment', 'kim', array('get' => array('note_id' => (string)$n3, 'vid' => '999'), 'method' => 'GET'))), $sdPage(jf_get(987)));
A('FS-dl-card-words', strpos($w[0], 'This file is damaged') !== false && strpos($w[0], 'Try again in a moment') === false && strpos($w[1], 'This file is missing') !== false
    && strpos($w[2], 'That version is not there') !== false && strpos($w[2], 'the link has a typo') === false && strpos($w[3], 'There is no such attachment') !== false, json_encode($w));

// a private thread's file is a missing one to everybody else, whatever else keeps them out
list($np, $fp) = jf_stored(array('IS_PRIVATE' => 1, 'CREATED_BY' => 'zed', 'NOTE_TEXT' => 'private'), $SMALL); $bad = array();
foreach (array('may open' => null, 'no access' => 'JF_NOVIEW', 'journal off' => 'JF_JOFF') as $k => $sw) {
    if ($sw) $GLOBALS[$sw] = true;
    $r = jf_get($np, 'lee'); $none = jf_get(987, 'lee'); $a = jf_aud($r, 'JOURNAL_FILE_DENIED'); $pub = jf_get($n3, 'lee');
    if ($sw) $GLOBALS[$sw] = false;
    if ($r['code'] !== 404 || $r['out'] !== $none['out'] || $r['card'] !== $none['card'] || !$a || $a['after']['refused'] !== 'private' || isset($a['after']['name'])) $bad[] = $k . ' ' . jf_brief($r) . json_encode($a);
    if ($pub['code'] !== ($sw ? 403 : 200)) $bad[] = $k . ', a file everyone sees: ' . $pub['code'];
}
A('FS-dl-private-is-missing', !$bad, implode(' | ', $bad));

// ---- SD7 one download, one audit row: its first part asked for again is the same one, within five minutes of the first try
$GLOBALS['JF_SESS'] = true; $_SESSION = array();
$part = function ($from, $again) use ($n3) {
    return count(jz_part($n3, $from, $again)['audit']);
};
function jz_part($nid, $from, $again) {
    return jf_run('attachment', 'kim', array('get' => array('note_id' => (string)$nid) + ($again ? array('again' => '1') : array()), 'method' => 'GET', 'server' => array('HTTP_RANGE' => 'bytes=' . $from . '-' . ($from + 9999))));
}
$got = array($part(0, false), $part(0, true), $part(10000, false), $part(0, true), $part(0, false));
A('FS-dl-again-one-row', $got === array(1, 0, 0, 0, 1), json_encode($got));
$got = array();
foreach (array(1, 2, 3) as $k) { foreach ((array)($_SESSION['pnb_jrn_fileparts'] ?? array()) as $q => $w) $_SESSION['pnb_jrn_fileparts'][$q] = $w - 200; $got[] = $part(0, true); }
$_SESSION = array(); $got[] = $part(0, true); $r = jz_part($n3, 0, true); $got[] = $r['code'];
A('FS-dl-again-not-forever', $got === array(0, 1, 0, 1, 206) && $r['out'] === substr($OTHER, 0, 10000), json_encode($got));
$GLOBALS['JF_SESS'] = false; unset($_SESSION);

// ---- SD8 the time a download has: IIS's, whatever its size
$GLOBALS['SD_LIMIT'] = array(); $rs = array();
sd_swap('attachment', 'jf_noop(', 'sd_limit(', function () use (&$rs, $n3, $OTHER) {
    $rs[] = jf_get($n3)['out'] === $OTHER; $rs[] = $GLOBALS['SD_LIMIT']; $GLOBALS['SD_LIMIT'] = array();
    $rs[] = jz_part($n3, 0, false)['code']; $rs[] = $GLOBALS['SD_LIMIT'];
});
A('FS-dl-time', $rs === array(true, array(140), 206, array(140)), json_encode($rs));

// ---- SD9 a file in Deleted files, and its earlier versions
jf_reset(true);
list($n1, $f1) = jf_stored(array('NOTE_TEXT' => 'x', 'CREATED_BY' => 'kim'), $SMALL);
$f2 = (int)(jv_version('kim', $n1, $OTHER, 'v2.pdf')['j']['file_id'] ?? 0); $f3 = (int)(jv_version('kim', $n1, $BIG, 'v3.pdf')['j']['file_id'] ?? 0);
list($nx, $fx) = jf_stored(array('NOTE_TEXT' => 'another', 'CREATED_BY' => 'kim'), $SMALL); $fx2 = (int)(jv_version('kim', $nx, $OTHER, 'other v2.pdf')['j']['file_id'] ?? 0);
list($ny, $fy) = jf_stored(array('NOTE_TEXT' => 'private', 'CREATED_BY' => 'kim', 'IS_PRIVATE' => 1), $SMALL); $fy2 = (int)(jv_version('kim', $ny, $OTHER, 'private v2.pdf')['j']['file_id'] ?? 0);
$live = jf_run('attachment', 'kim', array('get' => array('file_id' => (string)$f3, 'vid' => (string)$f1), 'method' => 'GET'));   // its note is there: not in Deleted files
$DB->x("UPDATE PENUMBRA_FILES SET HOLD_AT = '2026-12-01 10:00:00', HOLD_BY = 'adm', HOLD_REASON = 'x' WHERE ID IN (?, ?)", array($fy, $fy2));   // a private thread's go at once unless they are held
jf_del($n1); jf_del($nx); jf_del($ny);
$sdKv = function ($f, $v, $user = 'kim', $admin = false) { return jf_run('attachment', $user, array('get' => array('file_id' => (string)$f, 'vid' => (string)$v), 'method' => 'GET', 'admin' => $admin)); };
$it = jf_item(jf_fd('kim'), $f3); $vs = isset($it['vs']) ? $it['vs'] : array();
A('FS-kept-versions-listed', count($vs) === 2 && (int)$vs[0]['id'] === $f2 && (int)$vs[0]['v'] === 2 && (int)$vs[1]['id'] === $f1 && $vs[1]['sha256'] === hash('sha256', $SMALL) && $vs[1]['by'] === 'kim'
    && array_diff(array('id', 'v', 'name', 'mime', 'size', 'sha256', 'by', 'at'), array_keys($vs[1])) === array(), json_encode($it));
$r1 = $sdKv($f3, $f1); $r2 = $sdKv($f3, $f2); $r3 = $sdKv($f3, $f3); $a = jf_aud($r1, 'JOURNAL_FILE');
A('FS-kept-version-opened', $r1['code'] === 200 && $r1['out'] === $SMALL && $r2['out'] === $OTHER && $r3['out'] === $BIG && $a && (int)$a['after']['version'] === 1 && (int)$a['after']['file_id'] === $f1 && (int)$a['after']['deleted_file'] === 1,
    $r1['code'] . ' ' . strlen($r1['out']) . ' ' . json_encode($a));
$bad = array();
foreach (array('of another file' => $sdKv($f3, $fx), 'a file that is no version' => $sdKv($f3, $fx2), 'not there' => $sdKv($f3, 999), 'not in Deleted files' => $live,
               'a stranger' => $sdKv($f3, $f1, 'lee'), 'a private thread\'s, by another' => $sdKv($fy2, $fy, 'lee'), 'a private thread\'s, by an administrator' => $sdKv($fy2, $fy, 'adm', true)) as $k => $r) {
    if ($r['code'] !== 404 || strlen($r['out']) > 400) $bad[] = $k . ' ' . $r['code'] . ' ' . substr($r['out'], 0, 80);
}
$p = jf_item(jf_fd('adm', true), $fy2); if (!$p || empty($p['private']) || isset($p['vs'])) $bad[] = 'a private thread\'s: ' . json_encode($p);
A('FS-kept-version-not', !$bad, implode(' | ', $bad));

// ---- SD10 a file number an old note still says: after a restore of the file table a new file can have it
jf_reset(true); jf_flag_clear();
list($nOld, $fOld) = jf_stored(array('NOTE_TEXT' => 'open to all', 'CREATED_BY' => 'lee', 'CREATED_AT' => '2026-11-01 08:00:00.000000'), jf_bytes(3000, 'sd old'));
$DB->x('DELETE FROM PENUMBRA_FILES WHERE ID = ?', array($fOld));
list($nPv, $fPv) = jf_txt('salary offer for the chair', array('IS_PRIVATE' => 1, 'CREATED_BY' => 'zed'), 'offer.txt'); jf_read('zed', array($fPv));
$v0 = jf_file(array('OWNER_KIND' => 'note_version', 'CREATED_BY' => 'zed', 'FILE_NAME' => 'offer draft.pdf', 'VERSION_NO' => 1), $OTHER);
$DB->x("UPDATE PENUMBRA_FILES SET ID = ?, VERSION_OF = ?, VERSION_NO = 2, DOC_TYPE = 'Offer letter', EXPIRES_ON = '2027-05-01' WHERE ID = ?", array($fOld, $v0, $fPv));
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_FILE_ID = ? WHERE ID = ?', array($fOld, $nPv));
$r = jf_find('lee', 'salary'); $z = jf_find('zed', 'salary'); $rd = jf_read('lee', array($fOld));
A('FS-own-search', $r['j'] && !(array)$r['j']['hits'] && !(array)$r['j']['st'] && $rd['j'] && !(array)$rd['j']['st'] && $z['j'] && count((array)$z['j']['hits']) === 1, jf_brief($r) . jf_brief($rd) . jf_brief($z));
$sdInfo = function ($u) { return json_decode(json_encode(journalFilesPanelInfo(journalGetReport('conn', 'jj'), $u, false, journalFileNotesVisible(100, $u))), true); };
$DB->x("UPDATE PENUMBRA_FILES SET TEXT_STATE = 'locked' WHERE ID = ?", array($fOld));   // the list says of a file only when its words were not read
$l = $sdInfo('lee'); $zi = $sdInfo('zed'); $m = isset($zi['meta'][$fOld]) ? $zi['meta'][$fOld] : array();
A('FS-own-list', $l && !$l['meta'] && isset($l['text']['on']) && empty($l['text']['st']) && ($zi['text']['st'][$fOld] ?? '') === 'l' && ($m['t'] ?? '') === 'Offer letter' && count($m['vs'] ?? array()) === 1, json_encode($l) . json_encode($m) . json_encode($zi['text'] ?? null));
$r = jf_run('attachment', 'lee', array('get' => array('note_id' => (string)$nOld, 'vid' => (string)$v0), 'method' => 'GET')); $z = jf_run('attachment', 'zed', array('get' => array('note_id' => (string)$nPv, 'vid' => (string)$v0), 'method' => 'GET'));
A('FS-own-version', $r['code'] === 404 && $z['code'] === 200 && $z['out'] === $OTHER, $r['code'] . ' ' . strlen($r['out']) . ' ' . jf_brief($z));
// a note with no checksum is taken at its word, one in capitals is the same checksum, another report's file is no one's here
list($na, $fa) = jf_stored(array('CREATED_BY' => 'kim'), $SMALL); $DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_SHA256 = NULL WHERE ID = ?', array($na));
list($nb, $fb) = jf_stored(array('CREATED_BY' => 'kim'), $OTHER); $DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_SHA256 = UPPER(ATTACH_SHA256) WHERE ID = ?', array($nb));
list($nc, $fc) = jf_stored(array('CREATED_BY' => 'kim'), $BIG); $DB->x('UPDATE PENUMBRA_FILES SET REPORT_ID = 200 WHERE ID = ?', array($fc));
$own = journalFilesVisibleIds(100, 'kim');
A('FS-own-which', $own === array($fb => $nb, $fa => $na), json_encode($own) . json_encode(array($fa, $fb, $fc)));

// ---- SD11 the words left out of a search
$ds = sd_swap('jftext', 'pnbft_terms($q, $dropped)', 'sd_terms($q, $dropped)', function () { return array(jf_find('kim', 'one two'), jf_find('kim', 'one')); });
function sd_terms($q, &$dropped) { $dropped = $q === 'one two' ? array('two') : array(); return pnbft_terms('one'); }
A('FS-search-dropped', ($ds[0]['j']['dropped'] ?? null) === array('two') && $ds[1]['j'] && $ds[1]['j']['status'] === 'success' && !array_key_exists('dropped', $ds[1]['j']), jf_brief($ds[0]) . jf_brief($ds[1]));

// ---- SD12 the row notes' stamp moves with a new version of a file
jf_reset(true);
$DB->db->createFunction('ORA_HASH', function ($v) { return $v === null ? null : hexdec(hash('crc32b', (string)$v)); }, 1);
if (!function_exists('journalRowNotesWhere')) eval(jf_lift($MJ, 'function journalRowNotesWhere(', true));
if (!function_exists('sd_stamp')) eval(str_replace('function journalRowNotesVersion(', 'function sd_stamp(', jf_lift($MJ, 'function journalRowNotesVersion(', true)));   // the build's own: KP's stand-in has its name
list($n1, $f1) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'k1', 'NOTE_TEXT' => 'x'), $SMALL);
$DB->x("INSERT INTO PENUMBRA_JOURNAL (REPORT_ID, SCOPE, ROW_KEY, NOTE_TEXT, CREATED_BY, IS_PRIVATE, ATTACH_NAME, ATTACH_FILE_ID) VALUES (100, 'row', 'k2', 'p', 'zed', 1, 'p.pdf', 77)");
$GLOBALS['currentUserKey'] = 'kim'; $v1 = array(sd_stamp(100, 'lee'), sd_stamp(100, 'zed')); jv_version('kim', $n1, $OTHER, 'scan.pdf');
$v2 = array(sd_stamp(100, 'lee'), sd_stamp(100, 'zed')); $DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_FILE_ID = 78 WHERE ATTACH_FILE_ID = 77'); $v3 = array(sd_stamp(100, 'lee'), sd_stamp(100, 'zed'));
A('FS-rows-stamp', $v1[0] !== $v2[0] && $v1[1] !== $v2[1] && $v2[0] === $v3[0] && $v2[1] !== $v3[1], json_encode(array($v1, $v2, $v3)));

// ---- SD13 a zip of files that changed since they were listed
jf_reset(true);
list($n1, $f1) = jf_stored(array('CREATED_BY' => 'kim'), $SMALL); list($n2, $f2) = jf_stored(array('CREATED_BY' => 'kim'), $OTHER); list($n3, $f3) = jf_stored(array('CREATED_BY' => 'kim'), $SMALL);
$ok = jz_zip('lee', array($n1, $n2, $n3), array('file_ids' => array($f1, (string)$f2, 0)));
$f1b = (int)jv_version('kim', $n1, $OTHER, 'v2.pdf')['j']['file_id']; $r = jz_zip('lee', array($n1, $n2), array('file_ids' => array($f1, $f2))); $bad = array();
if (jz_names(jz_parse($ok['out'])) !== array('_index.csv', 'scan.pdf', 'scan (2).pdf', 'scan (3).pdf')) $bad[] = 'as listed: ' . $ok['code'] . ' ' . substr($ok['out'], 0, 100);
if ($r['code'] !== 409 || $r['j']['code'] !== 'changed' || $r['j']['gone'] !== 0 || $r['j']['newer'] !== 1 || $r['j']['message'] !== 'One of the files was given a new version since the list was shown. Nothing was downloaded. The list shows the files as they are now: download again.'
    || jf_aud($r, 'JOURNAL_FILES_ZIP') || jz_hdr($r, 'Content-Type') === 'application/zip') $bad[] = 'newer: ' . jf_brief($r);
$r = jz_zip('lee', array($n1, $n2, 987, 988), array('file_ids' => array($f1, $f2, 5, 6)));
if ($r['code'] !== 409 || $r['j']['gone'] !== 2 || $r['j']['newer'] !== 1 || strpos($r['j']['message'], '2 of the files are no longer on a note you can see: deleted or made private since the list was shown. One of the files was given a new version') !== 0) $bad[] = 'both: ' . jf_brief($r);
foreach (array('as it is now' => array($f1b, $f2), 'not known' => array(0, 0), 'not as many' => array($f1)) as $k => $ids) { $r = jz_zip('lee', array($n1, $n2), array('file_ids' => $ids)); if (!jz_parse($r['out'])['ok']) $bad[] = $k . ' ' . jf_brief($r); }
$r = jz_zip('lee', array($n1, $n2)); if (!jz_parse($r['out'])['ok']) $bad[] = 'a page from before ' . jf_brief($r);
A('FS-zip-changed', !$bad, implode(' | ', $bad));
// one refused is in the audit, by how many files and why: no name, no number
list($np, $fp) = jf_stored(array('CREATED_BY' => 'zed', 'IS_PRIVATE' => 1), $SMALL); $bad = array();
$sdDen = function ($r) { $a = jf_aud($r, 'JOURNAL_FILE_DENIED'); return $a ? array($a['after'], $a['row']['msg']) : null; };
$GLOBALS['JF_NOVIEW'] = true; $r = jz_zip('lee', array($n1, $n2)); $GLOBALS['JF_NOVIEW'] = false;
if ($r['code'] !== 403 || $sdDen($r) !== array(array('zip' => 1, 'files' => 2, 'refused' => 'no_access'), 'Refused a zip of 2 journal files (no_access)')) $bad[] = 'no access ' . jf_brief($r) . json_encode($sdDen($r));
$GLOBALS['JF_JOFF'] = true; $r = jz_zip('lee', array($n1)); $GLOBALS['JF_JOFF'] = false;
if ($r['code'] !== 403 || $sdDen($r) !== array(array('zip' => 1, 'files' => 1, 'refused' => 'journal_off'), 'Refused a zip of 1 journal file (journal_off)')) $bad[] = 'journal off ' . jf_brief($r) . json_encode($sdDen($r));
$r = jz_zip('lee', array($n1, $np)); $r2 = jz_zip('lee', array($n1, 987)); $txtNote = jf_note(array('CREATED_BY' => 'zed', 'IS_PRIVATE' => 1)); $r3 = jz_zip('lee', array($txtNote));
if ($r['code'] !== 409 || $sdDen($r) !== array(array('zip' => 1, 'files' => 1, 'refused' => 'private'), 'Refused a zip of 1 private note\'s file (private)')) $bad[] = 'private ' . jf_brief($r) . json_encode($sdDen($r));
if ($r['out'] !== $r2['out'] || $sdDen($r2) !== null || $sdDen($r3) !== null) $bad[] = 'told apart from one that is not there ' . jf_brief($r2) . json_encode($sdDen($r3));
A('FS-zip-refused-audit', !$bad, implode(' | ', $bad));
$DB->fail = function ($sql) { return strpos($sql, 'SELECT COUNT(*) AS N FROM PENUMBRA_JOURNAL WHERE REPORT_ID = :rid AND ATTACH_NAME IS NOT NULL AND ID IN') === 0; };
$r = jz_zip('lee', array($n1, $np));
A('FS-zip-refused-anyway', $r['code'] === 409 && ($r['j']['code'] ?? '') === 'changed' && $r['thrown'] === '' && count($r['logs']) === 1, jf_brief($r));
// the index: a reply's row as its thread's first note shows it
$GLOBALS['JF_ROWREF'] = function ($sc, $k, $snap) { $s = json_decode((string)$snap, true); return is_array($s) ? 'Name: ' . $s['Name'] : 'ID: ' . $k; };
$root = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => 'k1', 'ROW_SNAPSHOT' => '{"Name":"Alpha"}')); list($rp, $x) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'k1', 'PARENT_ID' => $root), $SMALL);
list($rq, $x) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'k1', 'PARENT_ID' => $root, 'ROW_SNAPSHOT' => '{"Name":"Its own"}'), $SMALL); $bare = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => 'k9')); list($rs, $x) = jf_stored(array('SCOPE' => 'row', 'ROW_KEY' => 'k9', 'PARENT_ID' => $bare), $SMALL);
$z = jz_parse(jz_zip('kim', array($rp, $rq, $rs))['out']); unset($GLOBALS['JF_ROWREF']); $csv = $z['ok'] ? jz_csv($z['entries'][0]['data']) : array(); $c = $csv ? array_search('Where', $csv[0], true) : 0; $w = array(); foreach (array_slice((array)$csv, 1) as $l) $w[] = $l[$c];
A('FS-zip-reply-row', $w === array('Row: Name: Alpha', 'Row: Name: Its own', 'Row: ID: k9'), json_encode($w));
// one whose file does not read right stops short of the length it said, and the audit and the file itself say why
$DB->x('UPDATE PENUMBRA_FILES SET FILE_DATA = ? WHERE ID = ?', array($dm, $f3)); $DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_DATA = NULL'); $r = jz_zip('kim', array($n2, $n3)); $a = jf_aud($r, 'JOURNAL_FILES_ZIP_STOP'); $s = jf_get($n3);
A('FS-zip-stops-short', $r['code'] === 200 && strlen($r['out']) < (int)jz_hdr($r, 'Content-Length') && jz_hdr($r, 'X-Penumbra-Zip-Bytes') === jz_hdr($r, 'Content-Length') && $a && $a['after']['why'] === 'damaged' && (int)$a['after']['note_id'] === $n3
    && $s['code'] === 500 && !empty($s['j']['damaged']), strlen($r['out']) . ' of ' . jz_hdr($r, 'Content-Length') . json_encode($a) . jf_brief($s));

// ---- SD14 files_move: as a file just added - held, kept - and its report's row held first
jf_reset(true);
$s = jv_settings('owner', array('rev' => '', 'types' => array(), 'keep' => 5, 'keep_from' => 'added')); jf_hold(array('all' => 1, 'hold' => 1, 'reason' => 'audit 7'));
$n1 = jf_note(array('FILE' => $SMALL, 'CREATED_AT' => '2026-11-02 08:15:30.123456')); $n2 = jf_note(array('FILE' => $OTHER, 'REPORT_ID' => 200)); $DB->x("INSERT INTO PENUMBRA_REPORTS (ID, SHORT_ID, TITLE) VALUES (200, 'kk', 'Another')");
$DB->log = array(); $r = jf_files('files_move'); $log = $DB->log; $m = array(); foreach ((array)($r['j']['moved'] ?? array()) as $x) $m[(int)$x['note_id']] = jf_row('PENUMBRA_FILES', $x['file_id']);
A('FS-move-held-and-kept', count($m) === 2 && $m[$n1]['HOLD_AT'] !== null && $m[$n1]['HOLD_REASON'] === 'audit 7' && $m[$n1]['RETAIN_UNTIL'] === '2031-11-02' && $m[$n2]['HOLD_AT'] === null && $m[$n2]['RETAIN_UNTIL'] === null,
    jf_brief($r) . json_encode(array_map(function ($f) { return array($f['HOLD_AT'], $f['HOLD_REASON'], $f['RETAIN_UNTIL']); }, $m)));
list($oo, $at) = sd_order($log, array('FROM PENUMBRA_REPORTS WHERE ID = :lrid FOR UPDATE', 'AND ATTACH_NAME IS NOT NULL FOR UPDATE WAIT 30', 'INSERT INTO PENUMBRA_FILES', 'SET ATTACH_FILE_ID = :fid'));
A('FS-move-order', $oo, json_encode($at));
$n3 = jf_note(array('FILE' => $SMALL)); $n4 = jf_note(array('FILE' => $OTHER)); $k = 0;
$DB->fail = function ($sql) use (&$k) { return strpos($sql, 'FOR UPDATE WAIT 30') !== false && strpos($sql, 'ATTACH_DATA') !== false && ++$k === 1; };   // somebody has the first note
$r = jf_files('files_move'); $f4 = jf_row('PENUMBRA_JOURNAL', $n4);
A('FS-move-one-busy', $r['j'] && count($r['j']['moved']) === 1 && (int)$r['j']['skipped'][0]['note_id'] === $n3 && (int)$r['j']['left'] === 1 && $f4['ATTACH_FILE_ID'] !== null && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND = 'note'") === 3 && !$r['left_open'], jf_brief($r));
jf_flag_clear();

// ============================================================================================ SC: fsweep, keep periods, types, details, versions
// (2026-12-23) What the sweep found where keep periods, document types, Edit details and new versions meet: a date held back
// because it may not be shortened still follows its rule, a renamed type takes its files along, a request that crosses another
// works on what is there then, a form opened on an older state is refused, numbers and the audit tell nothing of a private
// thread, and what was saved is said to be saved. The bench has one connection: another person's request runs whole at a chosen
// statement of the first (sc_at), and that the rows are held, and in what order, is read from the statements (sc_order).
foreach (array('journalNotesKeep', 'journalFilesOwn', 'journalFileHoldLate') as $fn) {   // a helper of the list, and two of other parts where the build has them
    if (!function_exists($fn)) { $code = jf_lift($MJ, 'function ' . $fn . '(', true); if ($code !== '') eval($code); }
}
$FV = JOURNAL_KEEP_FOREVER;
function sc_cert(array $f = array()) { return $f + array('name' => 'Cert', 'group' => 'HR', 'keep' => 5, 'keep_from' => 'doc'); }
function sc_was($name, $group = '') { return array('was' => array('name' => $name, 'group' => $group)); }
function sc_rev() { $s = journalFileSettingsRead(100); if (empty($GLOBALS['SC_IN'])) $GLOBALS['DB']->endRequest(); return $s['rev']; }   // (inside another's request: what that has written so far stays)
function sc_save(array $types, array $more = array(), $user = 'owner', $admin = false) { return jv_settings($user, $more + array('rev' => sc_rev(), 'types' => $types), $admin); }
function sc_add($user, $seed, array $post = array()) {   // a file added with its note: note ID, file ID
    $r = jf_run('add', $user, jf_upload(jf_bytes(3000, 'sc' . $seed), $seed . '.pdf', $post));
    list($n, $f) = jv_lastfile();
    return array($n ? (int)$n['ID'] : 0, $f ? (int)$f['ID'] : 0, $r);
}
function sc_certdoc($date, array $more = array()) { return $more + array('doc_type' => 'Cert', 'doc_group' => 'HR', 'doc_date' => $date, 'expires_on' => ''); }
function sc_f($fid) { $r = jf_row('PENUMBRA_FILES', $fid); return $r ? array($r['DOC_TYPE'], $r['CATEGORY'], $r['DOC_DATE'], $r['EXPIRES_ON'], $r['RETAIN_UNTIL']) : null; }
function sc_kw($fid) { $r = jf_row('PENUMBRA_FILES', $fid); return $r ? $r['KEYWORDS'] : 'no row'; }
function sc_meta($fid) { $m = journalFileMetaFor(100, array($fid)); $GLOBALS['DB']->endRequest(); return isset($m[$fid]) ? $m[$fid] : null; }
function sc_mk($fid) { $m = (array)sc_meta($fid); return (isset($m['k']) ? $m['k'] : '-') . (isset($m['kr']) ? ' kr' : '') . (isset($m['ko']) ? ' ko' : ''); }   // its date, and what the list says of it
function sc_msg($r) { return isset($r['j']['message']) ? $r['j']['message'] : null; }
// Another person's request, whole, at the statement of the next request that holds $pat: right after it ran, or ($before) before
// it does - as one that waited for a row goes on when the other has committed. SC_AT: its answer; null, it never came to that.
function sc_at($pat, $fn, $before = false) {
    $GLOBALS['SC_AT'] = null; $done = false;
    $hook = function ($sql) use ($pat, $fn, &$done) {
        if ($done || stripos(preg_replace('/\s+/', ' ', $sql), $pat) === false) return false;
        $done = true; $k = array(); $s = array($_GET, $_POST, $_FILES, $_SERVER['REQUEST_METHOD']);
        foreach (array('AUDIT', 'HDR', 'CODE', 'LOGS', 'CARD', 'WARN', 'currentUserKey', 'JF_LOBWRITES', 'JF_LOBWRITE_SIZES') as $g) $k[$g] = $GLOBALS[$g];
        $GLOBALS['SC_IN'] = true; $GLOBALS['SC_AT'] = $fn(); $GLOBALS['SC_IN'] = false;
        foreach ($k as $g => $v) $GLOBALS[$g] = $v;
        list($_GET, $_POST, $_FILES, $_SERVER['REQUEST_METHOD']) = $s;
        return false;
    };
    if ($before) $GLOBALS['DB']->fail = $hook; else $GLOBALS['DB']->after = $hook;
}
function sc_at_ok() { return is_array($GLOBALS['SC_AT']) && $GLOBALS['SC_AT']['code'] === 200 && isset($GLOBALS['SC_AT']['j']['status']) && $GLOBALS['SC_AT']['j']['status'] === 'success'; }
// The statements since the log was emptied that hold these texts, by their names, in the order they ran (alike in a row: once)
function sc_order(array $marks) {
    $o = array();
    foreach ($GLOBALS['DB']->log as $s) {
        $s = preg_replace('/\s+/', ' ', $s);
        foreach ($marks as $k => $t) { if (stripos($s, $t) !== false) { if (end($o) !== $k) $o[] = $k; break; } }
    }
    return implode(' ', $o);
}
$scReport = 'FROM PENUMBRA_REPORTS WHERE ID = :lrid FOR UPDATE WAIT';
$scMarks = array('REPORT' => $scReport, 'NOTE' => 'FROM PENUMBRA_JOURNAL WHERE ID = :nid AND ATTACH_FILE_ID = :fid FOR UPDATE', 'FILE' => "WHERE ID = :fid AND OWNER_KIND = 'note' AND DELETED_AT IS NULL FOR UPDATE",
    'FILES' => "WHERE f.REPORT_ID = :rid AND f.OWNER_KIND = 'note' FOR UPDATE", 'bytes' => 'INSERT INTO PENUMBRA_FILES (OWNER_KIND, REPORT_ID, FILE_NAME, MIME_TYPE, FILE_SIZE, SHA256, CREATED_BY, SOURCE,', 'head' => 'AS ROOT_BY',
    'settings' => 'SELECT ID, SOURCE_REF, KEYWORDS FROM PENUMBRA_FILES', 'keep' => 'SET RETAIN_UNTIL', 'details' => 'UPDATE PENUMBRA_FILES SET DOC_TYPE', 'list' => 'UPDATE PENUMBRA_FILES SET KEYWORDS = :k, SOURCE_REF',
    'note' => 'INSERT INTO PENUMBRA_JOURNAL', 'points' => 'UPDATE PENUMBRA_JOURNAL SET ATTACH_');
$scStays = ' Its keep-until date stays Jun 1, 2031: only the report\'s owner or an editor can shorten it.';

// ---- SC1: kept longer than the rule says, because whoever changed it may not shorten it
if (function_exists('journalKeepNext')) {
    $kn = array(journalKeepNext('2031-01-01', '2031-01-01', '2032-01-01', false, false), journalKeepNext('2031-01-01', '2031-01-01', '2030-01-01', false, false),
        journalKeepNext('2031-01-01', '2031-01-01', '2030-01-01', false, true), journalKeepNext('2031-01-01', '2029-01-01', '2035-01-01', false, true),
        journalKeepNext('2031-01-01', '2030-01-01', '2030-06-01', true, false), journalKeepNext('2031-01-01', '2030-01-01', '2032-01-01', true, false),
        journalKeepNext('2031-01-01', '2030-01-01', '2030-06-01', true, true), journalKeepNext('2031-01-01', '2030-01-01', false, true, false),
        journalKeepNext('2031-01-01', '2031-01-01', false, false, false), journalKeepNext('', false, '2030-01-01', false, false), journalKeepNext('2031-01-01', false, '2035-01-01', false, false),
        journalKeepNext('2031-01-01', '2031-01-01', '', false, false), journalKeepNext('2031-01-01', '2030-01-01', '2031-01-01', true, false), journalKeepNext(JOURNAL_KEEP_FOREVER, JOURNAL_KEEP_FOREVER, '2030-01-01', false, false));
    A('FS-next', $kn === array(array('2032-01-01', false), array('2031-01-01', true), array('2030-01-01', false), array('2031-01-01', false), array('2031-01-01', true), array('2032-01-01', false),
        array('2031-01-01', true), array('2031-01-01', true), array('2031-01-01', false), array('2030-01-01', false), array('2031-01-01', false), array('2031-01-01', true), array('2031-01-01', false),
        array(JOURNAL_KEEP_FOREVER, true)), json_encode($kn));
} else A('FS-next', false, 'not there');
jf_reset(true);
sc_save(array(sc_cert(), array('name' => 'Memo'), array('name' => 'Long', 'keep' => 9, 'keep_from' => 'doc')));
list($n1, $f1) = sc_add('kim', 'held', sc_certdoc('2026-06-01'));
$r = jv_details('kim', $n1, sc_certdoc('2026-05-01')); $a = jf_aud($r, 'JOURNAL_FILE_DETAILS');
A('FS-over-held', $r['code'] === 200 && sc_f($f1) === array('Cert', 'HR', '2026-05-01', null, '2031-06-01') && sc_mk($f1) === '2031-06-01 ko' && isset($r['j']['meta']['ko']) && !isset($r['j']['meta']['kr'])
    && $a && $a['after']['was']['retain_until'] === '2031-06-01' && $a['after']['now']['retain_until'] === '2031-06-01' && !$r['left_open'], jf_brief($r) . sc_mk($f1));
A('FS-over-said', sc_msg($r) === 'Saved.' . $scStays, json_encode(sc_msg($r)));
$r = jv_details('kim', $n1, sc_certdoc('2026-04-01'));   // earlier once more: still the least it was, and said again
$r2 = jv_details('kim', $n1, sc_certdoc('2026-04-01', array('expires_on' => '2027-01-01')));   // the rule's day the same: nothing to say of it
A('FS-over-again', sc_msg($r) === 'Saved.' . $scStays && sc_msg($r2) === 'Saved.' && sc_mk($f1) === '2031-06-01 ko', json_encode(array(sc_msg($r), sc_msg($r2), sc_mk($f1))));
$r = sc_save(array(sc_cert(array('keep' => 3)), array('name' => 'Memo'), array('name' => 'Long', 'keep' => 9, 'keep_from' => 'doc')));
A('FS-over-rule-shorter', $r['code'] === 200 && $r['j']['moved'] === 0 && sc_mk($f1) === '2031-06-01 ko', jf_brief($r) . sc_mk($f1));
$r = sc_save(array(sc_cert(array('keep' => 10)), array('name' => 'Memo'), array('name' => 'Long', 'keep' => 9, 'keep_from' => 'doc')));
A('FS-over-rule-later', $r['code'] === 200 && $r['j']['moved'] === 1 && sc_mk($f1) === '2036-04-01 kr' && sc_kw($f1) === null, jf_brief($r) . sc_mk($f1) . json_encode(sc_kw($f1)));
list($n2, $f2) = sc_add('kim', 'slip', sc_certdoc('2026-06-01'));
jv_details('kim', $n2, sc_certdoc('2025-06-01')); $k1 = sc_mk($f2);   // a slip, put right by whoever made it
jv_details('kim', $n2, sc_certdoc('2027-06-01'));
A('FS-over-slip', $k1 === '2036-06-01 ko' && sc_mk($f2) === '2037-06-01 kr' && sc_kw($f2) === null, $k1 . ' ' . sc_mk($f2));
jv_details('kim', $n2, array('doc_type' => 'Memo', 'doc_group' => '', 'doc_date' => '2027-06-01', 'expires_on' => '')); $k1 = sc_mk($f2);   // a type that keeps nothing
$r = sc_save(array(sc_cert(array('keep' => 10)), array('name' => 'Memo', 'keep' => 20, 'keep_from' => 'doc'), array('name' => 'Long', 'keep' => 9, 'keep_from' => 'doc')));
A('FS-over-no-period', $k1 === '2037-06-01 ko' && sc_mk($f2) === '2047-06-01 kr', $k1 . ' ' . sc_mk($f2));
// ...by an editor: the form sent back as it was keeps it, the date still the least; a date of one's own, or the rule's, takes the mark away
$scHeld = function ($seed) use ($f1) {   // a file kept to Jun 1, 2031, its rule saying May 1
    jf_reset(true); sc_save(array(sc_cert(), array('name' => 'Memo'), array('name' => 'Long', 'keep' => 9, 'keep_from' => 'doc'), array('name' => 'Short', 'keep' => 1, 'keep_from' => 'doc')));
    list($n, $f) = sc_add('kim', $seed, sc_certdoc('2026-06-01')); jv_details('kim', $n, sc_certdoc('2026-05-01')); return array($n, $f);
};
list($n1, $f1) = $scHeld('ed1');
$r = jv_details('owner', $n1, sc_certdoc('2026-05-01', array('retain_until' => '2031-06-01'))); $r2 = jv_details('owner', $n1, sc_certdoc('2026-05-01', array('expires_on' => '2027-02-02', 'retain_until' => '2031-06-01')));
A('FS-over-sent-back', $r['code'] === 200 && $r['j']['changed'] === false && $r2['j']['changed'] === true && sc_mk($f1) === '2031-06-01 ko' && !$r['left_open'], jf_brief($r) . jf_brief($r2));
$r = jv_details('owner', $n1, array('doc_type' => 'Short', 'doc_group' => '', 'doc_date' => '2026-05-01', 'expires_on' => '', 'retain_until' => '2031-06-01')); $k1 = sc_mk($f1);
$r = jv_details('owner', $n1, array('doc_type' => 'Long', 'doc_group' => '', 'doc_date' => '2026-05-01', 'expires_on' => '', 'retain_until' => '2031-06-01'));
A('FS-over-sent-back-later', $r['code'] === 200 && $k1 === '2031-06-01 ko' && sc_mk($f1) === '2035-05-01 kr' && sc_kw($f1) === null, $k1 . ' ' . sc_mk($f1));
list($n1, $f1) = $scHeld('ed2');
jv_details('owner', $n1, sc_certdoc('2026-05-01', array('retain_until' => '2030-01-01')));
$k1 = sc_mk($f1); sc_save(array(sc_cert(array('keep' => 10))));
A('FS-over-by-hand', $k1 === '2030-01-01' && sc_mk($f1) === '2030-01-01' && sc_kw($f1) === null, $k1 . ' ' . sc_mk($f1));
list($n1, $f1) = $scHeld('ed3');
$r = jv_details('owner', $n1, sc_certdoc('2026-05-01', array('retain_until' => 'rule')));
A('FS-over-follow', $r['code'] === 200 && sc_mk($f1) === '2031-05-01 kr' && sc_kw($f1) === null, sc_mk($f1));
list($n1, $f1) = $scHeld('ed4');
sc_save(array(array('name' => 'Memo')));   // its type taken off the list: no rule says, so the date stays, and it still follows once one does
$r = jv_details('owner', $n1, sc_certdoc('2026-05-01', array('expires_on' => '2027-03-03', 'retain_until' => 'rule'))); $k1 = sc_mk($f1);
sc_save(array(sc_cert(array('keep' => 10))));
A('FS-over-follow-no-rule', $r['code'] === 200 && $r['j']['changed'] === true && $k1 === '2031-06-01' && sc_mk($f1) === '2036-05-01 kr', $k1 . ' ' . sc_mk($f1));
list($n1, $f1) = $scHeld('ed5');
$DB->x('UPDATE PENUMBRA_FILES SET KEYWORDS = ? WHERE ID = ?', array('{"case":"A \"keep_over\":0 b","keep_over":1}', $f1)); $k1 = sc_mk($f1);
jv_details('owner', $n1, sc_certdoc('2026-05-01', array('retain_until' => 'rule')));
A('FS-over-other-words', $k1 === '2031-06-01 ko' && json_decode((string)sc_kw($f1), true) === array('case' => 'A "keep_over":0 b') && sc_mk($f1) === '2031-05-01 kr', $k1 . ' ' . sc_kw($f1));
// a date set by hand stays, whichever way the rule goes (as before)
list($n1, $f1) = $scHeld('hand');
jv_details('owner', $n1, sc_certdoc('2026-05-01', array('retain_until' => '2028-01-01')));
jv_details('kim', $n1, sc_certdoc('2026-07-01')); $k1 = sc_mk($f1); $r = sc_save(array(sc_cert(array('keep' => 20))));
A('FS-hand-stays', $k1 === '2028-01-01' && sc_mk($f1) === '2028-01-01' && $r['j']['moved'] === 0, $k1 . ' ' . sc_mk($f1));
// a new version: held back, said, marked on the row that is the file now - and the next one that may be kept longer is
jf_reset(true); sc_save(array(sc_cert()));
list($n1, $f1) = sc_add('kim', 'v1', sc_certdoc('2026-06-01'));
$r = jv_version('kim', $n1, jf_bytes(3000, 'scv2'), 'v2.pdf', array('doc_date' => '2026-05-01', 'expires_on' => '')); $f2 = (int)$r['j']['file_id'];
A('FS-over-version', $r['code'] === 200 && strpos((string)sc_msg($r), $scStays) !== false && isset($r['j']['meta']['ko']) && sc_mk($f2) === '2031-06-01 ko' && kp_k($f1) === '2031-06-01' && !$r['left_open'], jf_brief($r));
$r = sc_save(array(sc_cert(array('keep' => 10)))); $k1 = sc_mk($f2); $k2 = kp_k($f1);
A('FS-over-version-follows', $r['j']['moved'] === 1 && $k1 === '2036-05-01 kr' && $k2 === '2036-05-01', $k1 . ' ' . $k2);
$r = jv_version('kim', $n1, jf_bytes(3000, 'scv3'), 'v3.pdf', array('doc_date' => '2025-05-01', 'expires_on' => '')); $f3 = (int)$r['j']['file_id']; $k1 = sc_mk($f3);
$r = jv_version('kim', $n1, jf_bytes(3000, 'scv4'), 'v4.pdf', array('doc_date' => '2027-05-01', 'expires_on' => '')); $f4 = (int)$r['j']['file_id'];
A('FS-over-version-next', $k1 === '2036-05-01 ko' && sc_mk($f4) === '2037-05-01 kr' && sc_kw($f4) === null && kp_k($f1) === '2037-05-01' && kp_k($f3) === '2037-05-01' && strpos((string)sc_msg($r), 'keep-until') === false,
    $k1 . ' ' . sc_mk($f4));

// ---- SC2: a document type renamed takes its files along
jf_reset(true);
sc_save(array(sc_cert(array('months' => 12)), array('name' => 'Memo'), array('name' => 'Badge', 'keep' => 2, 'keep_from' => 'doc')));
list($n1, $f1) = sc_add('kim', 'r1', sc_certdoc('2026-06-01'));
$r = jv_version('kim', $n1, jf_bytes(3000, 'scr2'), 'r2.pdf', array('doc_date' => '2026-06-01', 'expires_on' => '')); $f2 = (int)$r['j']['file_id'];
list($n3, $f3) = sc_add('lee', 'r3', sc_certdoc('2026-07-01')); jf_del($n3, 'lee');                                          // in Deleted files
list($n4, $f4) = sc_add('kim', 'r4', sc_certdoc('2026-08-01')); jv_details('owner', $n4, sc_certdoc('2026-08-01', array('retain_until' => '2040-01-01')));   // its date set by hand
list($n5, $f5) = jf_stored(array('IS_PRIVATE' => 1), jf_bytes(3000, 'scr5'), null, array('DOC_TYPE' => 'cert', 'CATEGORY' => 'hr', 'DOC_DATE' => '2026-09-01', 'RETAIN_UNTIL' => '2031-09-01'));   // a private thread's
list($n6, $f6) = sc_add('kim', 'r6', array('doc_type' => 'Memo'));
$r = sc_save(array(sc_cert(array('name' => 'Certificate', 'group' => 'Personnel', 'months' => 12, 'keep' => 7) + sc_was('Cert', 'HR')), array('name' => 'Memo') + sc_was('Memo'), array('name' => 'Badge', 'keep' => 2, 'keep_from' => 'doc') + sc_was('Badge')));
A('FS-rename-carries', $r['code'] === 200 && array_map('sc_f', array($f2, $f1, $f3, $f4, $f5, $f6)) === array(array('Certificate', 'Personnel', '2026-06-01', null, '2033-06-01'), array('Certificate', 'Personnel', '2026-06-01', null, '2033-06-01'),
    array('Certificate', 'Personnel', '2026-07-01', null, '2033-07-01'), array('Certificate', 'Personnel', '2026-08-01', null, '2040-01-01'), array('Certificate', 'Personnel', '2026-09-01', null, '2033-09-01'), array('Memo', null, null, null, null)),
    jf_brief($r) . json_encode(array_map('sc_f', array($f2, $f1, $f3, $f4, $f5, $f6))));
$a = jf_aud($r, 'JOURNAL_FILE_SETTINGS');
A('FS-rename-said', ($r['j']['renamed'] ?? null) === 3 && $r['j']['moved'] === 2 && ($r['j']['orphans'] ?? null) === array()
    && sc_msg($r) === 'Saved. 3 files carry the new type name. 2 files\' keep-until dates moved with the keep periods.' && $a && ($a['after']['renamed'] ?? null) === array(array('from' => array('Cert', 'HR'), 'to' => array('Certificate', 'Personnel'))), jf_brief($r));
$r = sc_save(array(sc_cert(array('name' => 'Certificate', 'group' => 'Personnel', 'months' => 12, 'keep' => 10))));
$rv = jv_version('kim', $n1, jf_bytes(3000, 'scr3'), 'r3.pdf', array('doc_date' => '2026-06-01'));
A('FS-rename-goes-on', kp_k($f3) === '2036-07-01' && $rv['code'] === 200 && sc_f((int)$rv['j']['file_id']) === array('Certificate', 'Personnel', '2026-06-01', '2027-06-01', '2036-06-01'), jf_brief($r) . jf_brief($rv));
// two types that swap their names, in one save: each file goes with the type it had
jf_reset(true); sc_save(array(array('name' => 'A', 'keep' => 3, 'keep_from' => 'doc'), array('name' => 'B', 'group' => 'G', 'keep' => 6, 'keep_from' => 'doc')));
list($n1, $f1) = sc_add('kim', 's1', array('doc_type' => 'A', 'doc_date' => '2026-01-01', 'expires_on' => '')); list($n2, $f2) = sc_add('kim', 's2', array('doc_type' => 'B', 'doc_group' => 'G', 'doc_date' => '2026-01-01', 'expires_on' => ''));
$r = sc_save(array(array('name' => 'B', 'group' => 'G', 'keep' => 4, 'keep_from' => 'doc') + sc_was('A'), array('name' => 'A', 'keep' => 6, 'keep_from' => 'doc') + sc_was('B', 'G')));
A('FS-rename-swap', $r['code'] === 200 && ($r['j']['renamed'] ?? null) === 2 && $r['j']['moved'] === 1 && sc_f($f1) === array('B', 'G', '2026-01-01', null, '2030-01-01') && sc_f($f2) === array('A', null, '2026-01-01', null, '2032-01-01'),
    jf_brief($r) . json_encode(array(sc_f($f1), sc_f($f2))));
// renamed and kept for less time: asked first, and nothing done until the answer
$ty = array(array('name' => 'Bee', 'keep' => 1, 'keep_from' => 'doc') + sc_was('B', 'G'), array('name' => 'A', 'keep' => 6, 'keep_from' => 'doc') + sc_was('A'));
$rev = sc_rev(); $r = sc_save($ty); $f = sc_f($f1); $rev2 = sc_rev(); $r2 = sc_save($ty, array('keep_confirm' => 1));
A('FS-rename-shorter-asks', $r['code'] === 409 && $r['j']['code'] === 'keep_earlier' && $r['j']['earlier'] === 1 && $f === array('B', 'G', '2026-01-01', null, '2030-01-01') && $rev === $rev2 && !$r['left_open']
    && $r2['code'] === 200 && sc_f($f1) === array('Bee', null, '2026-01-01', null, '2027-01-01'), jf_brief($r) . jf_brief($r2));
// a page from before sends no old names; a type taken off stays on its files; an old name that was not on the list, or is no name, renames nothing
$r = sc_save(array(array('name' => 'Bea', 'keep' => 9, 'keep_from' => 'doc'), array('name' => 'A', 'keep' => 6, 'keep_from' => 'doc')));
A('FS-type-left-behind', $r['code'] === 200 && ($r['j']['renamed'] ?? null) === 0 && ($r['j']['orphans'] ?? null) === array(array('name' => 'Bee', 'group' => '', 'files' => 1))
    && sc_msg($r) === 'Saved. A file keeps the type "Bee", which is off the list now.' && sc_f($f1) === array('Bee', null, '2026-01-01', null, '2027-01-01'), jf_brief($r));
$r = sc_save(array(array('name' => 'Bea') + sc_was('Bee'), array('name' => 'A', 'keep' => 6, 'keep_from' => 'doc', 'was' => 'B'), array('name' => 'C', 'was' => array('name' => array('A')))));
A('FS-rename-odd', $r['code'] === 200 && ($r['j']['renamed'] ?? null) === 0 && ($r['j']['orphans'] ?? null) === array() && sc_f($f1)[0] === 'Bee' && sc_f($f2)[0] === 'A' && sc_msg($r) === 'Saved.', jf_brief($r));
$r = sc_save(array(array('name' => 'a', 'keep' => 7, 'keep_from' => 'doc') + sc_was('A')));   // its capitals only
A('FS-rename-capitals', $r['code'] === 200 && ($r['j']['renamed'] ?? null) === 1 && sc_f($f2) === array('a', null, '2026-01-01', null, '2033-01-01'), jf_brief($r));
$DB->fail = function ($sql) { return strpos($sql, 'SET DOC_TYPE = :t, CATEGORY = :g WHERE REPORT_ID') !== false; };   // refused half way: all of it back
$rev = sc_rev(); $r = jv_settings('owner', array('rev' => $rev, 'types' => array(array('name' => 'Z', 'keep' => 8, 'keep_from' => 'doc') + sc_was('a'))));
A('FS-rename-whole', $r['code'] === 500 && sc_rev() === $rev && sc_f($f2) === array('a', null, '2026-01-01', null, '2033-01-01') && !$r['left_open'], jf_brief($r));

// ---- SC3: what a save says it did counts the files the person sees; the others move all the same, and shorter is still asked
jf_reset(true); sc_save(array(sc_cert()));
list($n1, $f1) = sc_add('kim', 'c1', sc_certdoc('2026-06-01'));
$pv = array('DOC_TYPE' => 'Cert', 'CATEGORY' => 'HR', 'DOC_DATE' => '2026-06-01', 'RETAIN_UNTIL' => '2031-06-01');
list($n2, $f2) = jf_stored(array('IS_PRIVATE' => 1), jf_bytes(3000, 'scc2'), null, $pv);
list($n3, $f3) = jf_stored(array('IS_PRIVATE' => 1), jf_bytes(3000, 'scc3'), null, $pv); jf_del($n3, 'kim');
$r = sc_save(array(sc_cert(array('keep' => 7)))); $a = jf_aud($r, 'JOURNAL_FILE_SETTINGS');
A('FS-count-moved', $r['code'] === 200 && $r['j']['moved'] === 1 && sc_msg($r) === 'Saved. A file\'s keep-until date moved with the keep periods.' && $a && $a['after']['moved'] === 1
    && strpos($a['row']['msg'], '1 file\'s keep-until date moved') !== false && array_map('kp_k', array($f1, $f2, $f3)) === array('2033-06-01', '2033-06-01', '2033-06-01') && count(kp_auds($r, 'JOURNAL_FILE_DETAILS')) === 3, jf_brief($r));
$r = sc_save(array(sc_cert(array('keep' => 4))));
$rg = sc_save(array(sc_cert(array('group' => 'Personnel', 'keep' => 7)) + sc_was('Cert', 'HR')));   // another group only: no name is new
A('FS-count-group', $rg['code'] === 200 && ($rg['j']['renamed'] ?? null) === 1 && sc_msg($rg) === 'Saved. A file moved with its type.' && sc_f($f1)[1] === 'Personnel', jf_brief($rg)); sc_save(array(sc_cert(array('keep' => 7)) + sc_was('Cert', 'Personnel')));
A('FS-count-shorter', $r['code'] === 409 && $r['j']['earlier'] === 1 && $r['j']['deleted'] === 0 && $r['j']['moved'] === 1 && strpos(sc_msg($r), 'This keeps a file for less time than now.') === 0 && kp_k($f1) === '2033-06-01', jf_brief($r));
$r = sc_save(array(sc_cert(array('keep' => 4))), array(), 'adm', true);   // an administrator sees the deleted private file, never the one still on its note
A('FS-count-admin', $r['code'] === 409 && $r['j']['earlier'] === 2 && $r['j']['deleted'] === 1, jf_brief($r));
jf_del($n1, 'kim'); $DB->x('DELETE FROM PENUMBRA_FILES WHERE ID = ?', array($f1));
$r = sc_save(array(sc_cert(array('keep' => 4))));
A('FS-count-unseen-asks', $r['code'] === 409 && $r['j']['code'] === 'keep_earlier' && $r['j']['earlier'] === 0 && $r['j']['moved'] === 0 && $r['j']['deleted'] === 0 && $r['j']['over'] === 0
    && sc_msg($r) === 'Files may be kept for less time than now. Nothing was saved yet: confirm to go ahead.' && kp_k($f2) === '2033-06-01', jf_brief($r));
$r = sc_save(array(sc_cert(array('keep' => 4))), array('keep_confirm' => 1)); $a = jf_aud($r, 'JOURNAL_FILE_SETTINGS');
A('FS-count-unseen-moved', $r['code'] === 200 && $r['j']['moved'] === 0 && sc_msg($r) === 'Saved.' && $a && !isset($a['after']['moved']) && strpos($a['row']['msg'], 'moved') === false && kp_k($f2) === '2030-06-01' && kp_k($f3) === '2030-06-01', jf_brief($r));
$r = sc_save(array());   // the type off the list: only files nobody told this person of have it
A('FS-count-unseen-type', $r['code'] === 200 && ($r['j']['orphans'] ?? null) === array() && sc_msg($r) === 'Saved.', jf_brief($r));
$pi = journalFilesPanelInfo(jf_rep(), 'kim', false); $DB->endRequest(); $r = jv_settings('pat');   // no keep period is said too, so a page does not keep the one it had
A('FS-no-period-said', $pi && array_key_exists('keep', $pi['settings']) && $pi['settings']['keep'] === null && $pi['settings']['keep_from'] === 'added' && array_key_exists('keep', $r['j']) && $r['j']['keep'] === null && $r['j']['keep_from'] === 'added',
    json_encode($pi ? $pi['settings'] : null) . jf_brief($r));

// ---- SC4: requests that cross. Each holds the report's row, then the note's, then the file's, and reads again under them
$scThree = function ($seed, $post = null) { jf_reset(true); sc_save(array(sc_cert(array('keep' => 3)), array('name' => 'Memo', 'keep' => 'forever'))); return sc_add('kim', $seed, $post === null ? sc_certdoc('2026-06-01') : $post); };
$scTen = function () { return sc_save(array(sc_cert(array('keep' => 10)), array('name' => 'Memo', 'keep' => 'forever'))); };
$scNew = array('doc_type' => 'Cert', 'doc_group' => 'HR', 'doc_date' => '2026-02-01', 'expires_on' => '');
$sc12 = function () { return sc_save(array(sc_cert(array('keep' => 12)), array('name' => 'Memo', 'keep' => 'forever'))); };
foreach (array('read' => 'SELECT ID, SOURCE_REF, KEYWORDS FROM PENUMBRA_FILES', 'wait' => $scReport) as $w => $pat) {   // the keep period saved after the first read, or while it waits for the row
    $scThree('x0'); sc_at($pat, $scTen); list($n1, $f1) = sc_add('kim', 'x1', $scNew); $ok = sc_at_ok(); $k1 = sc_mk($f1); $r = $sc12();
    A('FS-cross-add-' . $w, $ok && $k1 === '2036-02-01 kr' && sc_mk($f1) === '2038-02-01 kr' && $r['j']['moved'] === 2, json_encode($ok) . ' ' . $k1 . ' ' . sc_mk($f1));
    list($n1, $f1) = $scThree('x2'); sc_at($pat, $scTen); $r = jv_details('kim', $n1, sc_certdoc('2026-07-01')); $ok = sc_at_ok(); $k1 = sc_mk($f1); $sc12();
    A('FS-cross-details-' . $w, $ok && $r['code'] === 200 && $k1 === '2036-07-01 kr' && sc_mk($f1) === '2038-07-01 kr', json_encode($ok) . ' ' . $k1 . ' ' . sc_mk($f1));
    list($n1, $f1) = $scThree('x3'); sc_at($pat, $scTen); $r = jv_details('owner', $n1, sc_certdoc('2026-07-01', array('retain_until' => 'rule'))); $ok = sc_at_ok();
    A('FS-cross-rule-' . $w, $ok && $r['code'] === 200 && sc_mk($f1) === '2036-07-01 kr', json_encode($ok) . ' ' . sc_mk($f1));
    list($n1, $f1) = $scThree('x4'); sc_at($pat, $scTen); $r = jv_version('kim', $n1, jf_bytes(3000, 'scx5'), 'x5.pdf', array('doc_date' => '2026-07-01', 'expires_on' => '')); $ok = sc_at_ok();
    $f2 = (int)($r['j']['file_id'] ?? 0); $k1 = sc_mk($f2) . ' ' . kp_k($f1); $sc12();
    A('FS-cross-version-' . $w, $ok && $r['code'] === 200 && $k1 === '2036-07-01 kr 2036-07-01' && sc_mk($f2) === '2038-07-01 kr' && kp_k($f1) === '2038-07-01', json_encode($ok) . ' ' . $k1 . ' ' . sc_mk($f2));
}
// details saved while a new version is on its way are the new version's too - its type, its keep-until date, kept for good by hand
list($n1, $f1) = $scThree('y1', array());   // no type yet, and nothing keeps it
sc_at('AS ROOT_BY', function () use ($n1) { return jv_details('owner', $n1, array('doc_type' => 'Memo', 'doc_group' => '', 'doc_date' => '2026-06-01', 'expires_on' => '', 'retain_until' => 'forever')); });
$r = jv_version('kim', $n1, jf_bytes(3000, 'scy2'), 'y2.pdf', array('doc_date' => '2026-07-01', 'expires_on' => '')); $f2 = (int)($r['j']['file_id'] ?? 0);
A('FS-cross-version-details', sc_at_ok() && $r['code'] === 200 && sc_f($f2) === array('Memo', null, '2026-07-01', null, $FV) && kp_k($f1) === $FV && isset($r['j']['meta']['t']) && $r['j']['meta']['t'] === 'Memo', jf_brief($r) . json_encode(sc_f($f2)));
$rd = jf_del($n1, 'owner'); $k1 = jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES WHERE ID IN (?, ?) AND DELETED_AT IS NOT NULL', array($f1, $f2));   // its note deleted, and long enough ago for the clean-up: both stay
$DB->x("UPDATE PENUMBRA_FILES SET DELETED_AT = '2026-10-01 08:00:00.000000' WHERE ID IN (?, ?)", array($f1, $f2)); jf_job();
A('FS-cross-version-kept', $rd['code'] === 200 && $k1 === 2 && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES WHERE ID IN (?, ?)', array($f1, $f2)) === 2, $k1 . ' ' . jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES WHERE ID IN (?, ?)', array($f1, $f2)));
list($n1, $f1) = $scThree('y3');   // two versions sent at once: the second to come finds another file there
sc_at('INSERT INTO PENUMBRA_FILES', function () use ($n1) { return jv_version('owner', $n1, jf_bytes(3000, 'scy4'), 'y4.pdf', array('expires_on' => '')); }, true);
$r = jv_version('kim', $n1, jf_bytes(3000, 'scy5'), 'y5.pdf', array('expires_on' => ''));
A('FS-cross-two-versions', sc_at_ok() && $r['code'] === 409 && $r['j']['code'] === 'changed' && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE FILE_NAME = 'y5.pdf'") === 0 && !$r['left_open'], jf_brief($r));
// the type renamed, or taken off, while a new file's bytes are stored: refused like one picked from an old list, and nothing kept
foreach (array('renamed' => array(sc_cert(array('name' => 'Certificate')) + sc_was('Cert', 'HR')), 'off' => array(array('name' => 'Memo'))) as $w => $ty) {
    $scThree('z0'); $nn = jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL'); sc_at('SELECT ID, SOURCE_REF, KEYWORDS FROM PENUMBRA_FILES', function () use ($ty) { return sc_save($ty); });
    list(, , $r) = sc_add('kim', 'z1', $scNew);
    A('FS-cross-add-' . $w, sc_at_ok() && $r['code'] === 400 && $r['j']['code'] === 'doc_type' && ($r['j']['field'] ?? null) === 'doc_type' && ($r['j']['types'][0]['name'] ?? null) === $ty[0]['name']
        && sc_msg($r) === 'The document type "Cert" is not on this report\'s list: pick one of its types, or none. Nothing was saved: your note and its file are still in the box.'
        && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === $nn && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE FILE_NAME = 'z1.pdf'") === 0 && !$r['left_open'], jf_brief($r));
}
// the rows held, and in what order; what is checked is read under them; nobody waits for an upload's bytes
list($n1, $f1) = $scThree('o1');
$DB->log = array(); sc_add('kim', 'o2', $scNew); $o1 = sc_order($scMarks);
$DB->log = array(); jv_details('kim', $n1, sc_certdoc('2026-07-01')); $o2 = sc_order($scMarks);
$DB->log = array(); jv_version('kim', $n1, jf_bytes(3000, 'sco3'), 'o3.pdf', array('expires_on' => '')); $o3 = sc_order($scMarks);
$DB->log = array(); $scTen(); $o4 = sc_order($scMarks);
A('FS-order-add', $o1 === 'settings bytes REPORT settings keep note', $o1);
A('FS-order-details', $o2 === 'settings head REPORT FILE head settings details keep settings', $o2);
A('FS-order-version', $o3 === 'settings head bytes REPORT NOTE FILE head settings keep points settings', $o3);
A('FS-order-settings', strpos($o4, 'settings REPORT list FILES keep') === 0 || strpos($o4, 'settings settings REPORT list FILES keep') === 0, $o4);
// the report's row not to be had: an upload, details and a version go on without it, a save of the types says so and saves nothing
$scBusy = function ($sql) { return strpos($sql, 'FROM PENUMBRA_REPORTS') !== false; };
list($n1, $f1) = $scThree('b1');
$DB->fail = $scBusy; list($n2, $f2, $r) = sc_add('kim', 'b2', $scNew);
$DB->fail = $scBusy; $r2 = jv_details('kim', $n1, sc_certdoc('2026-07-01'));
$DB->fail = $scBusy; $r3 = jv_version('kim', $n1, jf_bytes(3000, 'scb3'), 'b3.pdf', array('expires_on' => ''));
A('FS-busy-goes-on', $r['j']['status'] === 'success' && sc_mk($f2) === '2029-02-01 kr' && $r2['code'] === 200 && $r3['code'] === 200 && preg_grep('/its row could not be held/', $r['logs']), jf_brief($r) . jf_brief($r2) . jf_brief($r3));
$rev = sc_rev(); $DB->fail = $scBusy; $r = jv_settings('owner', array('rev' => $rev, 'types' => array(sc_cert(array('keep' => 10)))));
A('FS-busy-settings', $r['code'] === 500 && strpos(sc_msg($r), 'Nothing was changed') !== false && sc_rev() === $rev && !$r['left_open'], jf_brief($r));

// ---- SC5: two first saves of a report's types at one moment: the second is told, and one list is there
jf_reset(true);
sc_at($scReport, function () { return jv_settings('adm', array('rev' => '', 'types' => array(array('name' => 'Theirs'))), true); });
$r = jv_settings('owner', array('rev' => '', 'types' => array(array('name' => 'Mine'))));
A('FS-first-save', sc_at_ok() && $r['code'] === 409 && $r['j']['code'] === 'changed' && ($r['j']['settings']['types'][0]['name'] ?? null) === 'Theirs' && jv_setrows() === 1 && !$r['left_open'], jf_brief($r));
jf_reset(true); $DB->log = array(); jv_settings('owner', array('rev' => '', 'types' => array(array('name' => 'Mine')))); $o1 = sc_order($scMarks);
A('FS-first-save-holds', strpos($o1, 'settings REPORT bytes FILES') === 0, $o1);
$r = jv_settings('owner', array('rev' => '', 'types' => array(array('name' => 'Late'))));   // ...and one made on no list at all, after the first
A('FS-first-save-late', $r['code'] === 409 && jv_setrows() === 1 && $r['j']['settings']['types'][0]['name'] === 'Mine', jf_brief($r));

// ---- SC6: Edit details saved from a form opened before somebody else's change
jf_reset(true); sc_save(array(sc_cert(), array('name' => 'Memo')));
list($n1, $f1) = sc_add('kim', 'w1');
$w0 = array('doc_type' => '', 'doc_group' => '', 'doc_date' => '', 'expires_on' => '');
$r = jv_details('owner', $n1, sc_certdoc('2026-06-01', array('expires_on' => '2027-01-01', 'retain_until' => 'forever', 'file_id' => $f1, 'was' => $w0 + array('retain_until' => ''))));
$is = array('Cert', 'HR', '2026-06-01', '2027-01-01', $FV);
A('FS-was-same', $r['code'] === 200 && $r['j']['changed'] === true && sc_f($f1) === $is, jf_brief($r));
$r = jv_details('kim', $n1, array('doc_type' => '', 'doc_group' => '', 'doc_date' => '2026-02-02', 'expires_on' => '', 'file_id' => $f1, 'was' => $w0));
A('FS-was-changed', $r['code'] === 409 && $r['j']['code'] === 'changed' && $r['j']['file_id'] === $f1 && ($r['j']['meta']['t'] ?? null) === 'Cert' && ($r['j']['meta']['g'] ?? null) === 'HR' && ($r['j']['meta']['d'] ?? null) === '2026-06-01'
    && ($r['j']['meta']['e'] ?? null) === '2027-01-01' && ($r['j']['meta']['k'] ?? null) === $FV && sc_f($f1) === $is && !$r['left_open'] && !kp_auds($r, 'JOURNAL_FILE_DETAILS')
    && sc_msg($r) === 'This file\'s details were changed since your list was read, so yours were not saved. The list shows what they are now: make your change again.', jf_brief($r));
$w1 = array('doc_type' => 'Cert', 'doc_group' => 'HR', 'doc_date' => '2026-06-01', 'expires_on' => '2027-01-01', 'retain_until' => 'forever'); $o = array();
foreach (array('doc_type' => 'Memo', 'doc_group' => '', 'doc_date' => '', 'expires_on' => '2027-01-02', 'retain_until' => '2031-06-01') as $k => $v) {   // each of the five on its own
    $r = jv_details('owner', $n1, sc_certdoc('2026-06-02', array('expires_on' => '2027-01-01', 'retain_until' => 'forever', 'was' => array($k => $v) + $w1))); $o[$k] = $r['code'];
}
A('FS-was-each', $o === array('doc_type' => 409, 'doc_group' => 409, 'doc_date' => 409, 'expires_on' => 409, 'retain_until' => 409) && sc_f($f1) === $is, json_encode($o));
$r = jv_details('kim', $n1, sc_certdoc('2026-06-01', array('expires_on' => '2027-03-03', 'was' => array('retain_until' => '2031-06-01') + $w1)));   // the keep-until date is not hers to set: not compared
$r2 = jv_details('owner', $n1, sc_certdoc('2026-06-01', array('expires_on' => '2027-04-04', 'retain_until' => $FV, 'was' => array('expires_on' => '2027-03-03', 'retain_until' => $FV) + $w1)));   // for good, either way it is written
$r3 = jv_details('owner', $n1, sc_certdoc('2026-06-01', array('expires_on' => '2027-05-05', 'retain_until' => 'forever', 'was' => array('expires_on' => '2027-04-04') + $w1)));
A('FS-was-not-hers', $r['code'] === 200 && $r2['code'] === 200 && $r3['code'] === 200 && sc_f($f1) === array('Cert', 'HR', '2026-06-01', '2027-05-05', $FV), jf_brief($r) . jf_brief($r2) . jf_brief($r3));
$r = jv_details('owner', $n1, sc_certdoc('2026-06-01', array('retain_until' => '2031-06-01')));   // a page from before sends neither
A('FS-was-old-page', $r['code'] === 200 && $r['j']['changed'] === true && sc_f($f1) === array('Cert', 'HR', '2026-06-01', null, '2031-06-01'), jf_brief($r));
$rv = jv_version('owner', $n1, jf_bytes(3000, 'scw2'), 'w2.pdf', array('doc_date' => '2026-06-01', 'expires_on' => '')); $f2 = (int)$rv['j']['file_id'];
$r = jv_details('owner', $n1, sc_certdoc('2026-07-07', array('retain_until' => 'rule', 'file_id' => $f1)));
A('FS-was-other-file', $r['code'] === 409 && $r['j']['code'] === 'changed' && $r['j']['file_id'] === $f2 && ($r['j']['meta']['v'] ?? null) === 2 && sc_f($f2)[2] === '2026-06-01'
    && sc_msg($r) === 'This file was given a new version since your list was read, so nothing was saved. The list shows it as it is now: make your change again.', jf_brief($r));
// the other one saved while this one waits for the row, or the file deleted then
sc_at($scReport, function () use ($n1) { return jv_details('owner', $n1, sc_certdoc('2026-08-08', array('retain_until' => 'rule'))); });
$r = jv_details('kim', $n1, sc_certdoc('2026-09-09', array('file_id' => $f2, 'was' => array('doc_type' => 'Cert', 'doc_group' => 'HR', 'doc_date' => '2026-06-01', 'expires_on' => ''))));
A('FS-was-meanwhile', sc_at_ok() && $r['code'] === 409 && $r['j']['code'] === 'changed' && ($r['j']['meta']['d'] ?? null) === '2026-08-08' && sc_f($f2)[2] === '2026-08-08', jf_brief($r));
sc_at("WHERE ID = :fid AND OWNER_KIND = 'note' AND DELETED_AT IS NULL FOR UPDATE", function () use ($n1) { return jf_del($n1, 'owner'); }, true);
$r = jv_details('kim', $n1, sc_certdoc('2026-09-09'));
A('FS-gone-meanwhile', sc_at_ok() && $r['code'] === 409 && $r['j']['code'] === 'changed' && array_key_exists('meta', $r['j']) && $r['j']['meta'] === null && $r['j']['file_id'] === null && sc_f($f2)[2] === '2026-08-08' && !$r['left_open'], jf_brief($r));

// ---- SC7: a private thread's file: the audit has its dates, never its type; its thread made private meanwhile, not its name either
jf_reset(true); sc_save(array(sc_cert(), array('name' => 'Memo')));
list($n1, $f1) = jf_stored(array('IS_PRIVATE' => 1), $SMALL, null, array('FILE_NAME' => 'zqname.pdf', 'DOC_TYPE' => 'Cert', 'CATEGORY' => 'HR', 'DOC_DATE' => '2026-06-01', 'RETAIN_UNTIL' => '2031-06-01'));
$r = jv_details('kim', $n1, array('doc_type' => 'Memo', 'doc_group' => '', 'doc_date' => '2026-06-02', 'expires_on' => '')); $a = jf_aud($r, 'JOURNAL_FILE_DETAILS');
$r2 = jv_details('kim', $n1, array('doc_type' => 'Memo', 'doc_group' => '', 'doc_date' => '2026-06-03', 'expires_on' => '')); $a2 = jf_aud($r2, 'JOURNAL_FILE_DETAILS');
A('FS-private-type', $a && $a['after'] === array('note_id' => $n1, 'file_id' => $f1, 'was' => array('doc_date' => '2026-06-01', 'expires_on' => null, 'retain_until' => '2031-06-01'),
    'now' => array('doc_date' => '2026-06-02', 'expires_on' => null, 'retain_until' => '2031-06-01'), 'type_changed' => 1, 'private' => 1) && !preg_match('/Cert|HR|Memo|zqname/', json_encode($a)) && $a2 && !isset($a2['after']['type_changed']),
    json_encode(array($a, $a2)));
$DB->x("UPDATE PENUMBRA_JOURNAL SET MENTIONS = 'owner' WHERE ID = ?", array($n1));
$r = jy_hist('owner', array('note_id' => (string)$n1)); $ev = array(); foreach ((array)($r['j']['events'] ?? array()) as $e) { if ($e['kind'] === 'details') $ev[] = !empty($e['type_changed']); }
sort($ev);
A('FS-private-history', $ev === array(false, true) && !preg_match('/"doc_type"|"Memo"/', json_encode($r['j']['events'])), jf_brief($r));
list($n2, $f2) = sc_add('kim', 'open', sc_certdoc('2026-06-01'));
$r = jv_details('kim', $n2, array('doc_type' => 'Memo', 'doc_group' => '', 'doc_date' => '2026-06-01', 'expires_on' => '')); $a = jf_aud($r, 'JOURNAL_FILE_DETAILS');
A('FS-public-type', $a && $a['after']['was']['doc_type'] === 'Cert' && $a['after']['now']['doc_type'] === 'Memo' && !isset($a['after']['type_changed']) && strpos($a['row']['msg'], '"open.pdf"') !== false, json_encode($a));
$scPriv = function ($who) use (&$n2) { return function () use ($who, &$n2) { $GLOBALS['DB']->x('UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 1, CREATED_BY = ? WHERE ID = ?', array($who, $n2)); return array('code' => 200, 'j' => array('status' => 'success')); }; };
sc_at($scReport, $scPriv('kim')); $r = jv_version('kim', $n2, $OTHER, 'zqnew.pdf', array('expires_on' => '')); $a = jf_aud($r, 'JOURNAL_FILE_VERSION');
A('FS-private-meanwhile', sc_at_ok() && $r['code'] === 200 && $a && ($a['after']['private'] ?? 0) === 1 && !preg_match('/zqnew|open\.pdf/', json_encode($a)), json_encode($a));
$DB->x('UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 0 WHERE ID = ?', array($n2));
sc_at($scReport, $scPriv('kim')); $r = jv_details('kim', $n2, sc_certdoc('2026-06-01')); $a = jf_aud($r, 'JOURNAL_FILE_DETAILS');
A('FS-private-meanwhile-details', sc_at_ok() && $r['code'] === 200 && $a && ($a['after']['type_changed'] ?? 0) === 1 && !preg_match('/Cert|HR|Memo|zqnew/', json_encode($a)), json_encode($a));
$DB->x('UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 0 WHERE ID = ?', array($n2)); $nf = jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES'); $f = sc_f((int)jf_row('PENUMBRA_JOURNAL', $n2)['ATTACH_FILE_ID']);
sc_at($scReport, $scPriv('kim')); $r = jv_version('owner', $n2, $SMALL, 'zqlate.pdf', array('expires_on' => '')); $ok = sc_at_ok();   // one who does not see the thread any more: as a file that is gone
$DB->x('UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 0 WHERE ID = ?', array($n2)); sc_at($scReport, $scPriv('kim')); $r2 = jv_details('owner', $n2, sc_certdoc('2026-12-12'));
A('FS-private-meanwhile-unseen', $ok && sc_at_ok() && $r['code'] === 409 && $r['j']['code'] === 'changed' && $r2['code'] === 409 && ($r2['j']['meta'] ?? null) === null && !$r['audit'] && !$r2['audit']
    && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES') === $nf && sc_f((int)jf_row('PENUMBRA_JOURNAL', $n2)['ATTACH_FILE_ID']) === $f, jf_brief($r) . jf_brief($r2));

// ---- SC8: saved, and the read for the answer fails: it is said to be saved
$scBlind = function () { $GLOBALS['SC_COM'] = $GLOBALS['DB']->commits; $GLOBALS['DB']->fail = function ($sql) { return $GLOBALS['DB']->commits > $GLOBALS['SC_COM'] && strpos($sql, 'FROM PENUMBRA_FILES') !== false; }; };
jf_reset(true); sc_save(array(sc_cert())); list($n1, $f1) = sc_add('kim', 'q1');
$scBlind(); $r = jv_details('kim', $n1, sc_certdoc('2026-06-01'));
A('FS-saved-details', $r['code'] === 200 && !$r['thrown'] && ($r['j']['status'] ?? null) === 'success' && $r['j']['changed'] === true && $r['j']['meta'] === null && ($r['j']['meta_unread'] ?? 0) === 1 && sc_f($f1) === array('Cert', 'HR', '2026-06-01', null, '2031-06-01')
    && count(kp_auds($r, 'JOURNAL_FILE_DETAILS')) === 1, jf_brief($r));
$r = jv_details('kim', $n1, sc_certdoc('2026-06-02'));
A('FS-saved-details-read', $r['code'] === 200 && !isset($r['j']['meta_unread']) && $r['j']['meta']['d'] === '2026-06-02', jf_brief($r));
$scBlind(); $r = jv_version('kim', $n1, jf_bytes(3000, 'scq2'), 'q2.pdf', array('expires_on' => ''));
A('FS-saved-version', $r['code'] === 200 && !$r['thrown'] && ($r['j']['status'] ?? null) === 'success' && $r['j']['version_no'] === 2 && $r['j']['meta'] === null
    && sc_msg($r) === 'Saved version 2 of the file. The earlier version is kept: see "1 earlier version" under the file.' && (int)jf_row('PENUMBRA_JOURNAL', $n1)['ATTACH_FILE_ID'] === $r['j']['file_id'], jf_brief($r));
list($n2, $f2) = sc_add('kim', 'q3', sc_certdoc('2026-06-01')); $rev = sc_rev();
$scBlind(); $r = jv_settings('owner', array('rev' => $rev, 'types' => array(sc_cert(array('keep' => 6)))));   // the types: saved, without its numbers
A('FS-saved-settings', $r['code'] === 200 && !$r['thrown'] && $r['j']['status'] === 'success' && sc_msg($r) === 'Saved.' && kp_k($f2) === '2032-06-01', jf_brief($r));
$k1 = sc_f($f2); $GLOBALS['JF_COMMIT_FAIL'] = true; $r = jv_details('kim', $n2, sc_certdoc('2026-09-09')); $r2 = jv_version('kim', $n2, jf_bytes(3000, 'scq4'), 'q4.pdf'); $GLOBALS['JF_COMMIT_FAIL'] = false;   // not saved is said too
A('FS-not-saved', $r['code'] === 500 && $r2['code'] === 500 && strpos(sc_msg($r), 'Nothing was changed') !== false && sc_f($f2) === $k1 && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE FILE_NAME = 'q4.pdf'") === 0 && !$r['audit'] && !$r2['audit'], jf_brief($r) . jf_brief($r2));

// ---- SC9: a refusal says which box, and for a type off the list, the list as it is
jf_reset(true); sc_save(array(sc_cert(), array('name' => 'Memo')));
list($n1, $f1) = sc_add('kim', 't1', sc_certdoc('2026-06-01')); $ty = array('Cert', 'Memo'); $nm = function ($r) { return isset($r['j']['types']) ? array_column($r['j']['types'], 'name') : null; };
list(, , $r) = sc_add('kim', 't2', array('doc_type' => 'Lease')); list(, , $r2) = sc_add('kim', 't3', array('doc_date' => '2026-13-01')); list(, , $r3) = sc_add('kim', 't4', array('doc_date' => '2026-06-01', 'expires_on' => '2026-05-01'));
A('FS-refused-add', $r['code'] === 400 && $r['j']['code'] === 'doc_type' && ($r['j']['field'] ?? null) === 'doc_type' && $nm($r) === $ty && $r2['code'] === 400 && $r2['j']['code'] === 'doc_type' && ($r2['j']['field'] ?? null) === 'doc_date' && !isset($r2['j']['types'])
    && ($r3['j']['field'] ?? null) === 'expires_on' && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === 1, jf_brief($r) . jf_brief($r2) . jf_brief($r3));
$r = jv_details('owner', $n1, array('doc_type' => 'Lease')); $r2 = jv_details('owner', $n1, sc_certdoc('soon')); $r3 = jv_details('owner', $n1, sc_certdoc('2026-06-01', array('expires_on' => '2026-02-30'))); $r4 = jv_details('owner', $n1, sc_certdoc('2026-06-01', array('retain_until' => 'soon')));
A('FS-refused-details', $r['code'] === 400 && $r['j']['code'] === 'invalid' && ($r['j']['field'] ?? null) === 'doc_type' && $nm($r) === $ty && ($r2['j']['field'] ?? null) === 'doc_date' && ($r3['j']['field'] ?? null) === 'expires_on'
    && $r4['code'] === 400 && $r4['j']['code'] === 'invalid' && ($r4['j']['field'] ?? null) === 'retain_until' && !$r['left_open'] && !$r4['left_open'] && sc_f($f1)[2] === '2026-06-01', jf_brief($r) . jf_brief($r2) . jf_brief($r3) . jf_brief($r4));
$r = jv_version('kim', $n1, $OTHER, 't5.pdf', array('doc_date' => 'x')); $r2 = jv_version('kim', $n1, $OTHER, 't5.pdf', array('doc_date' => '2026-06-01', 'expires_on' => '2026-05-01'));
A('FS-refused-version', $r['code'] === 400 && $r['j']['code'] === 'invalid' && ($r['j']['field'] ?? null) === 'doc_date' && ($r2['j']['field'] ?? null) === 'expires_on' && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES WHERE FILE_NAME = 't5.pdf'") === 0, jf_brief($r) . jf_brief($r2));
$r = jv_details('kim', $n1, sc_certdoc('2026-06-01', array('retain_until' => 'forever')));
A('FS-refused-not-hers', $r['code'] === 403 && $r['j']['code'] === 'rights' && kp_k($f1) === '2031-06-01' && !$r['left_open'], jf_brief($r));

// ---- SC10: a file from before the store, moved into it: the report's keep period and its hold are its own too
jf_reset(true); sc_save(array(), array('keep' => 5, 'keep_from' => 'added'));
$n1 = jf_note(array('FILE' => $SMALL, 'ATTACH_NAME' => 'old.pdf', 'CREATED_AT' => '2026-03-01 08:00:00.000000')); $r0 = jf_hold(array('all' => 1, 'hold' => 1, 'reason' => 'case 7'));
$DB->log = array(); $r = jf_files('files_move'); $o1 = sc_order($scMarks); $f1 = (int)jf_row('PENUMBRA_JOURNAL', $n1)['ATTACH_FILE_ID']; $f = jf_row('PENUMBRA_FILES', $f1);
A('FS-moved-in', $r0['code'] === 200 && $r['code'] === 200 && $f && $f['RETAIN_UNTIL'] === '2031-03-01' && $f['HOLD_AT'] !== null && $f['HOLD_REASON'] === 'case 7' && $f['FILE_DATA'] === $SMALL && !$r['left_open'], jf_brief($r) . json_encode($f ? array($f['RETAIN_UNTIL'], $f['HOLD_AT']) : null));
A('FS-moved-in-holds', strpos($o1, 'REPORT bytes settings keep') !== false, $o1);
jf_hold(array('all' => 1, 'hold' => 0)); sc_save(array(), array('keep' => 9, 'keep_from' => 'added')); $k1 = kp_k($f1); jf_del($n1);
$DB->x("UPDATE PENUMBRA_FILES SET DELETED_AT = '2026-10-01 08:00:00.000000' WHERE ID = ?", array($f1)); jf_job();
A('FS-moved-in-kept', $k1 === '2035-03-01' && jf_row('PENUMBRA_FILES', $f1) !== null, $k1);

// ---- SC11: after the file table was rebuilt from a backup, an old note can say the number of another note's file: not its own
jf_reset(true); sc_save(array(sc_cert(), array('name' => 'Memo')));
list($n1, $f1) = jf_stored(array('IS_PRIVATE' => 1, 'CREATED_BY' => 'lee'), $SMALL, null, array('FILE_NAME' => 'zqown.pdf', 'DOC_TYPE' => 'Cert', 'CATEGORY' => 'HR', 'DOC_DATE' => '2026-06-01', 'RETAIN_UNTIL' => '2031-06-01', 'CREATED_BY' => 'lee'));
$n2 = jf_note(array('FILE' => $OTHER, 'ATTACH_NAME' => 'old.pdf', 'ATTACH_FILE_ID' => $f1)); $is = sc_f($f1);   // kim's, its own file gone
$scMemo = array('doc_type' => 'Memo', 'doc_group' => '', 'doc_date' => '2026-06-02', 'expires_on' => '');
$r = jv_details('kim', $n2, $scMemo); $r2 = jv_version('owner', $n2, jf_bytes(3000, 'scr9'), 'r9.pdf', array('expires_on' => '')); $r3 = jv_details('owner', $n2, $scMemo);
A('FS-own-file', $r['code'] === 404 && $r2['code'] === 404 && $r3['code'] === 404 && $r['j']['code'] === 'gone' && $r2['j']['code'] === 'gone' && sc_f($f1) === $is && jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES WHERE OWNER_KIND <> ?', array('file_settings')) === 1
    && !$r['audit'] && !$r2['audit'] && !preg_match('/zqown|Cert/', json_encode(array($r['j'], $r2['j'], $r3['j']))), jf_brief($r) . jf_brief($r2) . jf_brief($r3));
$k = function_exists('journalNotesKeep') ? array_column(journalNotesKeep(100, array(array('ID' => $n1, 'ATTACH_NAME' => 'a'), array('ID' => $n2, 'ATTACH_NAME' => 'b'))), 'ATTACH_KEEP', 'ID') : null; $DB->endRequest();
A('FS-own-file-keep', $k === array($n1 => '2031-06-01'), json_encode($k));
$r = jv_details('lee', $n1, $scMemo); $c1 = sc_f($f1);   // the file's own note, and one from before the checksums
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_SHA256 = NULL, IS_PRIVATE = 0 WHERE ID = ?', array($n1)); $r2 = jv_details('lee', $n1, sc_certdoc('2026-06-01'));
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_SHA256 = UPPER(?) WHERE ID = ?', array(hash('sha256', $SMALL), $n1)); $r3 = jv_version('lee', $n1, $OTHER, 'r10.pdf', array('expires_on' => ''));
A('FS-own-file-still', $r['code'] === 200 && $c1[0] === 'Memo' && $r2['code'] === 200 && sc_f($f1)[0] === 'Cert' && $r3['code'] === 200 && $r3['j']['version_no'] === 2, jf_brief($r) . jf_brief($r2) . jf_brief($r3));

// ============================================================================================ SE: small ones (fsweep)
jf_reset(true);
$r = jv_settings('owner', array('rev' => '', 'types' => array(array('name' => '0', 'group' => 'Form'), array('name' => 'Lease', 'months' => 600))));
$r = jf_run('add', 'kim', jf_upload($SMALL, 'z.pdf', array('doc_type' => '0', 'doc_group' => 'Form')));
list($n, $f) = jv_lastfile();
A('FS-type-zero', $r['j'] && $r['j']['status'] === 'success' && $f && $f['DOC_TYPE'] === '0' && $f['CATEGORY'] === 'Form', jf_brief($r) . json_encode($f ? array($f['DOC_TYPE'], $f['CATEGORY']) : null));
$r = $n ? jv_details('kim', (int)$n['ID'], array('doc_type' => '0', 'doc_group' => 'Form', 'doc_date' => '2026-01-02')) : array('code' => 0, 'j' => null, 'thrown' => null, 'out' => '', 'warn' => array());
list($n, $f) = jv_lastfile();
A('FS-type-zero-details', $r['code'] === 200 && $f && $f['DOC_TYPE'] === '0' && $f['DOC_DATE'] === '2026-01-02', jf_brief($r));
$nn = jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL');
$r = jf_run('add', 'kim', jf_upload($SMALL, 'y.pdf', array('doc_type' => 'Lease', 'doc_date' => '2062-05-01')));
A('FS-expiry-past-2100', $r['code'] === 400 && $r['j']['code'] === 'doc_type' && $r['j']['field'] === 'expires_on' && strpos($r['j']['message'], 'would expire after 2100') !== false
    && jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL') === $nn, jf_brief($r));
$r = jf_run('add', 'kim', jf_upload($SMALL, 'y.pdf', array('doc_type' => 'Lease', 'doc_date' => '2050-12-31')));
list($n, $f) = jv_lastfile();
A('FS-expiry-last-day', $r['j'] && $r['j']['status'] === 'success' && $f && $f['EXPIRES_ON'] === '2100-12-31', jf_brief($r) . json_encode($f ? $f['EXPIRES_ON'] : null));
$r = jf_run('add', 'kim', jf_upload($SMALL, 'y.pdf', array('doc_type' => 'Lease', 'doc_date' => '2062-05-01', 'expires_on' => '')));
A('FS-expiry-past-2100-none', $r['j'] && $r['j']['status'] === 'success', jf_brief($r));
// a number an old note still says, now another note's file (a private one): not this note's to show or to change
jf_reset(true);
list($nOld, $fOld) = jf_stored(array('NOTE_TEXT' => 'open to all', 'CREATED_BY' => 'lee'), jf_bytes(3000, 'se old'));
$DB->x('DELETE FROM PENUMBRA_FILES WHERE ID = ?', array($fOld));
list($nPv, $fPv) = jf_stored(array('NOTE_TEXT' => 'x', 'IS_PRIVATE' => 1, 'CREATED_BY' => 'zed'), $OTHER);
$DB->x("UPDATE PENUMBRA_FILES SET ID = ?, CREATED_BY = 'zed', DOC_TYPE = 'Offer letter', RETAIN_UNTIL = '2031-05-01' WHERE ID = ?", array($fOld, $fPv));
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_FILE_ID = ? WHERE ID = ?', array($fOld, $nPv));
$d = jv_details('lee', $nOld, array('doc_type' => '', 'doc_date' => '2026-01-01')); $v = jv_version('lee', $nOld, $SMALL, 'new.pdf');
$row = jf_row('PENUMBRA_FILES', $fOld); $z = jv_details('zed', $nPv, array('doc_type' => '', 'doc_date' => '2026-01-01')); $row2 = jf_row('PENUMBRA_FILES', $fOld);
A('FS-own-details', $d['code'] === 404 && ($d['j']['code'] ?? '') === 'gone' && $v['code'] === 404 && $row && $row['DOC_TYPE'] === 'Offer letter' && $row['DOC_DATE'] === null
    && $z['code'] === 200 && $row2['DOC_DATE'] === '2026-01-01' && jf_n("SELECT COUNT(*) FROM PENUMBRA_FILES") === 1, jf_brief($d) . jf_brief($v) . jf_brief($z));
$h = jf_run('file_history', 'owner', array('get' => array('report_id' => 'jj', 'note_id' => (string)$nOld), 'method' => 'GET'));
A('FS-own-history', $h['code'] === 200 && $h['j'] && $h['j']['file']['file_id'] === null && strpos($h['out'], 'zed') === false && count($h['j']['events']) === 1, jf_brief($h));
$code = jf_lift($MJ, 'function journalNotesKeep(', true); if ($code !== '' && !function_exists('journalNotesKeep')) eval($code);
$kl = journalNotesKeep(100, journalFileNotesVisible(100, 'lee')); $kz = journalNotesKeep(100, journalFileNotesVisible(100, 'zed')); $ks = array();
foreach ($kz as $x) $ks[(int)$x['ID']] = isset($x['ATTACH_KEEP']) ? $x['ATTACH_KEEP'] : null;
ksort($ks);
A('FS-own-keep-date', count($kl) === 1 && !isset($kl[0]['ATTACH_KEEP']) && $ks === array($nOld => null, $nPv => '2031-05-01'), json_encode($ks) . count($kl));
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_SHA256 = NULL WHERE ID = ?', array($nPv)); $z = jv_details('zed', $nPv, array('doc_type' => '', 'doc_date' => '2026-01-02'));
A('FS-own-no-checksum', $z['code'] === 200 && jf_row('PENUMBRA_FILES', $fOld)['DOC_DATE'] === '2026-01-02', jf_brief($z));   // a note from before checksums is taken at its word
$ks = array(); foreach (journalNotesKeep(100, journalFileNotesVisible(100, 'zed')) as $x) if (isset($x['ATTACH_KEEP'])) $ks[(int)$x['ID']] = $x['ATTACH_KEEP'];
A('FS-own-no-checksum-keep', $ks === array($nPv => '2031-05-01'), json_encode($ks));
$DB->x('UPDATE PENUMBRA_JOURNAL SET ATTACH_SHA256 = ? WHERE ID = ?', array(strtoupper(hash('sha256', $OTHER)), $nPv)); $z = jv_details('zed', $nPv, array('doc_type' => '', 'doc_date' => '2026-01-03'));
A('FS-own-capitals', $z['code'] === 200 && jf_row('PENUMBRA_FILES', $fOld)['DOC_DATE'] === '2026-01-03', jf_brief($z));
$got = array();
foreach (array(array('trail.pdf.', 'application/pdf'), array('trail.pdf . ', 'application/pdf'), array('Consent v1.2', 'application/pdf'), array('Protocol 24.113', 'application/pdf'), array('24.113.pdf', 'application/pdf'),
    array('x.bat', 'text/plain'), array('photo.jpeg.', 'image/jpeg'), array('...', 'application/pdf'), array('scan.7z', 'application/pdf'), array('notes.TXT', 'text/plain')) as $x) $got[] = journalAttachCanonicalName($x[0], $x[1]);
A('FS-name-endings', $got === array('trail.pdf', 'trail.pdf', 'Consent v1.2.pdf', 'Protocol 24.113.pdf', '24.113.pdf', 'x.txt', 'photo.jpeg', 'attachment.pdf', 'scan.pdf', 'notes.TXT'), json_encode($got));
// a name that ends in a dot is judged by the ending it is kept with: a macro document was kept as a .docx, and a letter refused
$bad = array(); $zipE = "PK\x03\x04" . str_repeat("\x14\x00\x06\x00word/x.xml", 40);
foreach (array('x.docm.', 'x.docm . ', 'Budget.xlsm..', 'Form.dotx.') as $nm) { $t = sd_take($zipE, $nm, 'application/zip'); if ($t[0] !== '' || strpos((string)$t[1], '), which the journal does not take. Save it as .') === false) $bad[] = json_encode($nm) . ' ' . json_encode($t); }
foreach (array(array('letter.docx.', 'application/zip', $sdMimeE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', $zipE), array('notes.log.', 'text/x-php', 'text/plain', 'plain words'),
    array('..', 'application/zip', '', $zipE), array('letter.docx.x', 'application/zip', '', $zipE)) as $x) { $t = sd_take($x[3], $x[0], $x[1]); if ($t[0] !== $x[2]) $bad[] = json_encode($x[0]) . ' ' . json_encode($t); }
A('FS-name-end-dot', !$bad, implode(' | ', $bad));
// saved while the report's row could not be had, its type kept longer in that moment (the other save written straight in: the bench has one connection):
// the date is worked out once more, and is a rule's still - the next change moves it
$SB_LOCK = 'FROM PENUMBRA_REPORTS WHERE ID = :lrid FOR UPDATE'; $seCert = function ($years) { return array('rev' => sc_rev(), 'types' => array(array('name' => 'Cert', 'keep' => $years))); };
$seLate = function () { global $DB; return $DB->one("SELECT * FROM PENUMBRA_FILES WHERE FILE_NAME = 'Late.pdf'"); };
$seLateAdd = function ($years, $then, $hand = '') use (&$no, $SB_LOCK, $seCert, $seLate) {   // the type kept $years, then $then by a save the add does not wait for; $hand: a date set by hand as the second look has the row
    global $DB; jf_reset(true); jv_settings('owner', $seCert($years)); $no = 0; $DB->fail = function ($sql) use (&$no, $SB_LOCK) { return strpos($sql, $SB_LOCK) !== false && $no++ === 0; };
    $set = str_replace("'", "''", json_encode(array('v' => 1, 'types' => array(array('name' => 'Cert') + ($then === null ? array() : array('keep' => $then))), 'notify' => array(), 'by' => 'owner', 'at' => '2026-12-23 09:00')));
    $DB->after = function ($sql, $db) use (&$no, $SB_LOCK, $set, $hand) {
        if (stripos($sql, 'INSERT INTO PENUMBRA_JOURNAL') !== false) $db->db->exec("UPDATE PENUMBRA_FILES SET KEYWORDS = '$set', SOURCE_REF = 'late' WHERE OWNER_KIND = 'file_settings'");
        if ($hand !== '' && $no === 2 && strpos($sql, $SB_LOCK) !== false) $db->db->exec("UPDATE PENUMBRA_FILES SET RETAIN_UNTIL = '$hand' WHERE OWNER_KIND = 'note'");
    };
    $t = jf_run('add', 'kim', jf_upload(jf_bytes(3000, 'sel'), 'Late.pdf', array('doc_type' => 'Cert'))); $DB->fail = $DB->after = null; return array($t, $seLate());
};
$no = 0; list($t, $x) = $seLateAdd(5, 10); $y0 = (int)substr((string)$x['CREATED_AT'], 0, 4);
$r = jv_settings('owner', $seCert(12)); $y = $seLate();
A('FS-late-keep', $no === 2 && $t['j']['status'] === 'success' && !$t['left_open'] && substr($x['RETAIN_UNTIL'], 0, 4) === (string)($y0 + 10)
    && $r['code'] === 200 && (int)$r['j']['moved'] === 1 && substr($y['RETAIN_UNTIL'], 0, 4) === (string)($y0 + 12), jf_brief($t) . json_encode(array($no, $x['RETAIN_UNTIL'], $y['RETAIN_UNTIL'], $r['j']['moved'] ?? null)));
$bad = array();   // the first period of a type, a period taken off, and a date set by hand meanwhile, which stays
foreach (array('first' => array(null, 10, '', (string)($y0 + 10)), 'none now' => array(5, null, '', ''), 'by hand' => array(5, 10, '2050-01-01', '2050')) as $w => $q) {
    list($t, $x) = $seLateAdd($q[0], $q[1], $q[2]);
    if ($no !== 2 || $t['j']['status'] !== 'success' || $t['left_open'] || substr((string)$x['RETAIN_UNTIL'], 0, 4) !== $q[3]) $bad[] = $w . ': ' . json_encode(array($no, $x['RETAIN_UNTIL'])) . jf_brief($t);
}
A('FS-late-keep-as-a-save', !$bad, implode(' | ', $bad));

// a restore and a clear of the whole journal at the same moment: one waits for the other, and no cleared words come back
$seKept = function ($hold) { return function () use ($hold) { global $DB; jf_reset(true); jf_note(array('NOTE_TEXT' => 'another', 'CREATED_BY' => 'lee'));
    list($n, $f1) = jf_stored(array('NOTE_TEXT' => 'cleared words', 'CREATED_BY' => 'kim'), jf_bytes(300, 'c1'), null, array('CREATED_BY' => 'kim'));
    $f = (int)jv_version('kim', $n, jf_bytes(310, 'c2'), 'two.pdf')['j']['file_id']; jf_del($n, 'kim');
    if ($hold) $DB->x("UPDATE PENUMBRA_FILES SET HOLD_AT = '2026-12-18 08:00:00.000000', HOLD_BY = 'adm', HOLD_REASON = 'case' WHERE ID IN (?, ?)", array($f, $f1));
    return array($n, $f, $f1, $hold); }; };
$seBad = function ($r, $o, $x) { $in = count(array_filter(array(jf_row('PENUMBRA_FILES', $x[1]), jf_row('PENUMBRA_FILES', $x[2]))));
    return jf_n("SELECT COUNT(*) FROM PENUMBRA_JOURNAL WHERE NOTE_TEXT = 'cleared words'") ? 'the words are back' : ($in !== ($x[3] ? 2 : 0) ? $in . ' of its files there' : ''); };
$seWipe = function ($x) { return sa_wipe(); }; $seRest = function ($x) { return jf_rs($x[1], 'kim'); }; $say = array(); $ran = array();
foreach (array(false, true) as $h) { foreach (array(array($seRest, $seWipe), array($seWipe, $seRest)) as $w) { list($k, $s) = sa_everywhere($seKept($h), $w[0], $w[1], $seBad, 'PENUMBRA_REPORTS'); $ran[] = $k; $say = array_merge($say, $s); } }
A('FS-restore-or-clear', min($ran) >= 4 && !$say, json_encode($ran) . ' ' . implode(' | ', array_slice($say, 0, 3)));
// ...what a restore finds once it has the row: its thread made private, or a clear that left a held file without its note
$x = call_user_func($seKept(true)); $r = sa_race('COUNT(*) AS CNT FROM PENUMBRA_JOURNAL', function () { return sa_wipe(); }, function () use ($x) { return jf_rs($x[1], 'adm', true); }, 1, 'PENUMBRA_REPORTS');
$x = call_user_func($seKept(true)); $r2 = sa_race('COUNT(*) AS CNT FROM PENUMBRA_JOURNAL', function () { return sa_wipe(); }, function () use ($x) { return jf_rs($x[1], 'kim'); }, 1, 'PENUMBRA_REPORTS');
A('FS-restore-after-clear-says', $r['code'] === 409 && $r['j']['code'] === 'no_restore' && strpos($r['j']['message'], 'Its note was not kept') === 0 && $r2['code'] === 404 && $r2['j']['code'] === 'gone' && !$r['left_open'] && !$r2['left_open'], sa_msg($r) . ' | ' . sa_msg($r2));
$x = call_user_func($seKept(false)); $r = sa_race('COUNT(*) AS CNT FROM PENUMBRA_JOURNAL', function () use ($x) { jf_rs($x[1], 'kim'); $GLOBALS['DB']->x("UPDATE PENUMBRA_JOURNAL SET NOTE_TEXT = 'edited since' WHERE ID = ?", array($x[0])); return jf_del($x[0], 'kim'); },
    function () use ($x) { return jf_rs($x[1], 'kim'); }, 1, 'PENUMBRA_REPORTS'); $n = jf_row('PENUMBRA_JOURNAL', $x[0]);
A('FS-restore-newest-copy', sa_ok($r) && sa_ok($GLOBALS['SA_OTHER']) && $n && $n['NOTE_TEXT'] === 'edited since', sa_msg($r) . json_encode($n ? $n['NOTE_TEXT'] : null));   // restored, edited and deleted again in that moment

// ============================================================================================ NF: a report that takes no files (2026-12-30, nofiles)
$nfN = function () { return array(jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL'), jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES')); };
$nfSay = function ($r) { return $r['code'] === 400 && isset($r['j']['code']) && $r['j']['code'] === 'nofiles' && strpos($r['j']['message'], 'This report does not take files') === 0; };
foreach (array('JF_NOVIEW', 'JF_JOFF', 'JF_SNIFF', 'JF_ACAP', 'JF_PCAP', 'JF_CAP', 'JF_SHARED', 'JF_KEYCOLS', 'JF_FLAGS', 'JF_STATE') as $k) unset($GLOBALS[$k]);
$r = jf_run('add', 'kim', jf_upload($SMALL, 'before.pdf')); $nfNote = jf_n("SELECT MAX(ID) FROM PENUMBRA_JOURNAL"); $nfFile = jf_row('PENUMBRA_JOURNAL', $nfNote)['ATTACH_FILE_ID'];
A('NF-on', $r['code'] === 200 && $r['j']['status'] === 'success' && $nfFile > 0, jf_brief($r));
$GLOBALS['journalFilesOff'][100] = true; $was = $nfN();
foreach (array('kim' => array(), 'owner' => array(), 'adm' => array('admin' => true)) as $who => $x) { $r = jf_run('add', $who, $x + jf_upload($SMALL, 'after.pdf')); A('NF-add-' . $who, $nfSay($r) && $nfN() === $was, jf_brief($r)); }
$r = jf_run('add', 'kim', array('post' => array('report_id' => 'jj', 'note_text' => 'big one', 'attach_upload' => str_repeat('a', 32)))); A('NF-add-pieces', $nfSay($r) && $nfN() === $was, jf_brief($r));
$r = jf_run('upload_start', 'kim', array('body' => array('report_id' => 'jj', 'name' => 'big.pdf', 'size' => 30000000))); A('NF-start', $nfSay($r) && !isset($r['j']['token']), jf_brief($r));
$r = jf_run('file_version', 'adm', array('admin' => true) + jf_upload($OTHER, 'before.pdf', array('note_id' => (string)$nfNote))); A('NF-version', $nfSay($r) && $nfN() === $was, jf_brief($r));
// what is no new file goes on: a note of words, the file's details, its delete, its restore
$r = jf_run('add', 'kim', array('body' => array('report_id' => 'jj', 'note_text' => 'only words'))); A('NF-words', $r['code'] === 200 && $r['j']['status'] === 'success', jf_brief($r));
$r = jf_run('file_details', 'kim', array('body' => array('report_id' => 'jj', 'note_id' => $nfNote, 'doc_date' => '2026-12-01'))); A('NF-details', $r['code'] === 200 && $r['j']['status'] === 'success', jf_brief($r));
$r = jf_run('delete', 'kim', array('body' => array('report_id' => 'jj', 'note_id' => $nfNote))); $r2 = jf_run('file_restore', 'kim', array('body' => array('report_id' => 'jj', 'file_id' => $nfFile)));
A('NF-restore', $r['j']['status'] === 'success' && $r2['code'] === 200 && $r2['j']['status'] === 'success', jf_brief($r) . jf_brief($r2));
$GLOBALS['journalFilesOff'][100] = false; $r = jf_run('add', 'kim', jf_upload($SMALL, 'again.pdf')); A('NF-on-again', $r['code'] === 200 && $r['j']['status'] === 'success', jf_brief($r));

// ---- what PHP said along the way (not counted: read it)
foreach ($WARN as $w) $ALLWARN[$w] = true;
echo "\nPHP notices and warnings: " . count($ALLWARN) . "\n"; foreach (array_slice(array_keys($ALLWARN), 0, 30) as $w) echo '  ' . $w . "\n";
// ---- leftovers
foreach ((array)glob($TMP . DIRECTORY_SEPARATOR . 'penumbra_uploads_*' . DIRECTORY_SEPARATOR . '*') as $p) @unlink($p);   // (jfbig)
foreach ((array)glob($TMP . DIRECTORY_SEPARATOR . 'penumbra_uploads_*', GLOB_ONLYDIR) as $p) @rmdir($p);
foreach ((array)glob($TMP . DIRECTORY_SEPARATOR . '*') as $p) @unlink($p);
@rmdir($TMP);
echo "\nPASS: $PASS   FAIL: $FAIL\n";
echo $FAIL === 0 ? "RESULT: GREEN\n" : "RESULT: RED\n";
