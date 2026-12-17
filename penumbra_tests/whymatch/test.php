<?php
// =============================================================================
// whymatch (2026-12-15) - SERVER suite for "matched by ..." on the home screen's repository search:
// get_server_reports.php?mode=quicksearch&why=1 -> MATCHED [[label], [label, value], ...] per row.
//
// Lifts the endpoint's helpers by NAME and its quicksearch block VERBATIM (as searchrank does) and runs them over
// fixture reports in SQLite, behind a connection that holds every statement to OCI8's bind discipline.
//   A-*  named cases: one per place a term can match, with the words the reader sees
//   P-*  a random half: reports and terms drawn from a small alphabet, where an independent, naive reading of each
//        field says which reasons are true. Every listed row has a reason, none is untrue, none is missing.
//   N-*  a non-admin hears of ID, title and tags only;  C-*  what it costs, and that nothing changes without &why=1
//
//   php -n -d extension_dir=... -d extension=pdo_sqlite test.php --app DIR      (run.php drives it)
// Prints {"asserts": [{"id", "ok", "detail"}, ...]}.
// =============================================================================
error_reporting(E_ALL);
$o = getopt('', array('app:', 'file:', 'lib:'));
$out = array('asserts' => array());
function t($id, $ok, $detail) { global $out; $out['asserts'][] = array('id' => $id, 'ok' => (bool)$ok, 'detail' => (string)$detail); }
function finish() { global $out; echo json_encode($out, JSON_INVALID_UTF8_SUBSTITUTE); exit(0); }
set_error_handler(function ($no, $str, $f, $l) {
    if (!(error_reporting() & $no)) return false;
    throw new ErrorException($str, 0, $no, $f, $l);
});
$file = $o['file'];
$lib = rtrim($o['lib'], '/\\');
$src = str_replace("\r\n", "\n", (string)@file_get_contents($file));
$srcV = str_replace("\r\n", "\n", (string)@file_get_contents($lib . '/penumbra_verified.php'));
$srcD = str_replace("\r\n", "\n", (string)@file_get_contents($lib . '/db_connection.php'));

function lift_fn($src, $name) {
    $tok = token_get_all($src);
    $n = count($tok);
    for ($i = 0; $i < $n; $i++) {
        if (!is_array($tok[$i]) || $tok[$i][0] !== T_FUNCTION) continue;
        $j = $i + 1;
        while ($j < $n && is_array($tok[$j]) && $tok[$j][0] === T_WHITESPACE) $j++;
        if (!($j < $n && is_array($tok[$j]) && $tok[$j][0] === T_STRING && $tok[$j][1] === $name)) continue;
        $buf = ''; $depth = 0; $started = false;
        for ($k = $i; $k < $n; $k++) {
            $buf .= is_array($tok[$k]) ? $tok[$k][1] : $tok[$k];
            if (!is_array($tok[$k]) && $tok[$k] === '{') { $depth++; $started = true; }
            else if (is_array($tok[$k]) && ($tok[$k][0] === T_CURLY_OPEN || $tok[$k][0] === T_DOLLAR_OPEN_CURLY_BRACES)) { $depth++; }
            else if (!is_array($tok[$k]) && $tok[$k] === '}') { $depth--; if ($started && $depth === 0) return $buf; }
        }
        return null;
    }
    return null;
}
function between($src, $a, $b) {
    if (substr_count($src, $a) !== 1 || substr_count($src, $b) !== 1) return null;
    $i = strpos($src, $a) + strlen($a);
    $j = strpos($src, $b, $i);
    return $j === false ? null : substr($src, $i, $j - $i);
}
$blockQ = between($src, "    } else if (\$mode === 'quicksearch' && strlen(\$searchTerm) >= 3) {\n", "    } else if (\$mode === 'bytable') {\n");
$pre = between($src, "    \$tagExact = '';\n", "\n\n    // ---------------------------------------------------------------\n    // Total Count");
$names = array('penumbraKnownReportsSql', 'penumbraReportAlwaysWritten', 'penumbraReportTextMatchSql', 'penumbraReportSearchRankSql', 'buildAuthFilter', 'penumbraReviewersTableThere',
    'penumbraReportReviewerNameSql', 'penumbraReportPersonaIdsByName', 'penumbraWhyWord', 'penumbraWhyCut', 'penumbraWhyList', 'penumbraWhyEntries',
    'penumbraWhyPerson', 'penumbraWhyState', 'penumbraReportReasonsFor', 'penumbraReportWhyMatched', 'penumbraReportStates');
$code = ''; $miss = array();
foreach ($names as $fn) { $x = lift_fn($src, $fn); if ($x === null) $miss[] = $fn; else $code .= $x . "\n"; }
foreach (array('penumbraVerifyName', 'penumbraVerifyPersona') as $fn) { $x = lift_fn($srcV, $fn); if ($x === null) $miss[] = $fn; else $code .= $x . "\n"; }
$namesD = array('penumbraAsPersonEmail', 'penumbraClobTextSql', 'penumbraClobTextRows', 'penumbraClobTexts');   // (2026-12-16, homefast4) the long texts' reads
foreach ($namesD as $fn) { $x = lift_fn($srcD, $fn); if ($x === null) $miss[] = $fn; else $code .= $x . "\n"; }
t('L-lift', $blockQ !== null && $pre !== null && !$miss, $miss ? 'missing: ' . implode(' ', $miss) : 'the quicksearch block and ' . (count($names) + 2 + count($namesD)) . ' functions');
if ($blockQ === null || $pre === null || $miss) finish();
$pre = "\$tagExact = '';\n" . $pre;   // the anchor line itself is the initialiser

// ---------------------------------------------------------------- stubs
$allowedUsers = array('admin1', 'boss2');
$PEOPLE = array(   // the directory: unity => first, preferred, last
    'jqs123'  => array('fname' => 'John', 'pname' => '', 'lname' => 'Smith'),
    'mgarcia' => array('fname' => 'Maria', 'pname' => 'Mia', 'lname' => "Garc\u{ed}a"),
    'rtdoe'   => array('fname' => 'Robert', 'pname' => 'Doe,Robert Thomas', 'lname' => 'Doe'),
    'admin1'  => array('fname' => 'Ada', 'pname' => '', 'lname' => 'Minn'),
);
$LOOKUPS = array();
function penumbraReportDiscoveryAllowed($isAdmin) { return (bool)$isAdmin; }
function penumbraSystemShortIds() { return array('__HOME__', '__HEALTH__'); }
function penumbraShortIdSqlList($ids) { $q = array(); foreach ((array)$ids as $id) { $q[] = "'" . $id . "'"; } return implode(',', $q); }
function penumbraTagNormalize($raw) { $t = strtoupper(trim((string)$raw)); $t = preg_replace('/[\s\-\.]+/', '_', $t); return trim(preg_replace('/_+/', '_', $t), '_'); }
function penumbraPeopleUnityByName($conn, $term, $limit = 50) {
    global $PEOPLE; $r = array();
    foreach ($PEOPLE as $u => $p) if (stripos($p['fname'] . ' ' . $p['lname'], $term) !== false || stripos($p['pname'] . ' ' . $p['lname'], $term) !== false) $r[] = $u;
    return $r;
}
function penumbraPeopleLookupByUnity($conn, array $ids, &$failed = null) {
    global $PEOPLE, $LOOKUPS; $LOOKUPS[] = $ids; $r = array();
    foreach ($ids as $u) if (isset($PEOPLE[$u])) $r[$u] = $PEOPLE[$u] + array('unity' => $u, 'email' => $u . '@ncsu.edu');
    return $r;
}
// the state of a report that has reviewers, read off its fixture title ("Case due ...")
function fetchVerifiedForReports($conn, $rows, $clobs) {
    $m = array();
    foreach ($rows as $r) $m[intval($r['ID'])] = array('state' => strpos($r['TITLE'], 'due') !== false ? 'expired' : (strpos($r['TITLE'], 'pend') !== false ? 'pending' : 'verified'));
    return $m;
}
function queryViaOci8($sql, $b = array()) { global $LAST; return $LAST->query($sql)->fetchAll(PDO::FETCH_ASSOC); }   // the raw handle: the same session
$userGrants = array();
$_SERVER['HTTP_SHIB_MAIL'] = 'viewer1@ncsu.edu';
eval($code);
$joinM = array();
$tagsJoinText = preg_match('/\$tagsJoin = (" LEFT JOIN \(SELECT REPORT_ID.*?t_agg\.REPORT_ID = r\.ID");/s', $src, $joinM) ? eval('return ' . $joinM[1] . ';') : '';

// ---------------------------------------------------------------- SQLite standing in for Oracle (as in searchrank)
$db = class_exists('Pdo\\Sqlite') ? new \Pdo\Sqlite('sqlite::memory:') : new PDO('sqlite::memory:');
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$fnAdd = function ($name, $fn, $n) use ($db) { return method_exists($db, 'createFunction') ? $db->createFunction($name, $fn, $n) : $db->sqliteCreateFunction($name, $fn, $n); };
$fnAdd('PNB_INSTR4', function ($h, $n, $off = 1, $occ = 1) { if ($h === null || $n === null) return null; $p = strpos((string)$h, (string)$n); return $p === false ? 0 : $p + 1; }, 4);
$fnAdd('TO_CHAR', function ($x, $fmt = null) { return $x; }, 2);
$fnAdd('PNB_PIECE', function ($s, $n, $from) { $r = preg_replace('/^.{0,' . ((int)$from - 1) . '}(.{0,' . (int)$n . '}).*$/su', '$1', (string)$s); return $r === '' ? null : $r; }, 3);   // DBMS_LOB.SUBSTR
$fnAdd('PNB_LENGTH', function ($s) { return $s === null ? null : preg_match_all('/./su', (string)$s); }, 1);
// Oracle folds accented letters; SQLite's UPPER folds ASCII only. This one folds the Latin-1 letters too.
$fnAdd('PNB_UPPER', function ($s) {
    if ($s === null) return null;
    return preg_replace_callback('/\xc3[\xa0-\xb6\xb8-\xbe]/', function ($m) { return "\xc3" . chr(ord($m[0][1]) - 32); }, strtoupper((string)$s));
}, 1);
$fnAdd('REGEXP_LIKE', function ($s, $p, $flags = '') { if ($s === null || $p === null) return null; return (int)@preg_match('~' . str_replace('~', '\\~', (string)$p) . '~' . (strpos((string)$flags, 'i') !== false ? 'i' : ''), (string)$s); }, -1);
$db->exec('CREATE TABLE PENUMBRA_REPORTS (ID INTEGER, SHORT_ID TEXT, TITLE TEXT, OWNER_ID TEXT, AUTHORIZED TEXT, STATE_DATA TEXT, UPDATED_AT TEXT)');
$db->exec('CREATE TABLE PENUMBRA_REPORT_TAGS (REPORT_ID INTEGER, TAG TEXT)');
$db->exec('CREATE TABLE PENUMBRA_REPORT_REVIEWERS (REPORT_ID INTEGER, UNITY_ID TEXT)');
$db->exec('CREATE TABLE PENUMBRA_AUDIT (ID INTEGER, REPORT_ID INTEGER, USER_ID TEXT, ACTION TEXT, "TIMESTAMP" TEXT)');
$db->exec('CREATE TABLE PENUMBRA_SCHEDULED_TASKS (ID INTEGER, REPORT_ID TEXT, RECIPIENTS TEXT, OPTIONS TEXT)');
function to_sqlite($sql) {
    $s = str_replace(array('DBMS_LOB.INSTR(', 'DBMS_LOB.SUBSTR(', 'DBMS_LOB.GETLENGTH(', 'LENGTH2('), array('PNB_INSTR4(', 'PNB_PIECE(', 'PNB_LENGTH(', 'PNB_LENGTH('), $sql);
    // all the rows as one JSON text; NULL when there are none, where SQLite says []
    $s = preg_replace_callback('/JSON_ARRAYAGG\(JSON_OBJECT\((.*?) RETURNING CLOB\) RETURNING CLOB\)/', function ($m) { return 'CASE WHEN COUNT(*) > 0 THEN json_group_array(json_object(' . str_replace(' VALUE ', ', ', $m[1]) . ')) END'; }, $s);
    $s = preg_replace('/\bUPPER\(/', 'PNB_UPPER(', $s);
    $s = str_replace('WHERE ROWNUM = 1', 'LIMIT 1', $s);   // the table probes
    return preg_replace('/FETCH FIRST (:[A-Za-z_][A-Za-z0-9_]*|\d+) ROWS ONLY/', 'LIMIT $1', $s);
}
function placeholders($sql) {
    $s = preg_replace("/'(?:''|[^'])*'/", "''", preg_replace('~/[*].*?[*]/~s', ' ', $sql));
    preg_match_all('/(?<![A-Za-z0-9_:]):([A-Za-z_][A-Za-z0-9_]*)/', $s, $m);
    return array_values(array_unique(array_map(function ($x) { return ':' . strtolower($x); }, $m[1])));
}
class FakeConn {
    public $db; public $log = array(); public $breakOn = '';
    function __construct($db) { $this->db = $db; }
    function prepare($sql) { return new FakeStmt($this, $sql); }
    function query($sql) { $s = $this->prepare($sql); $s->execute(); return $s; }
}
class FakeStmt {
    private $c; public $sql; private $binds = array(); private $rows = array();
    function __construct($c, $sql) { $this->c = $c; $this->sql = $sql; }
    function bindValue($k, $v, $type = PDO::PARAM_STR) { $k = (string)$k; if ($k[0] !== ':') $k = ':' . $k; $this->binds[strtolower($k)] = array($v, $type); return true; }
    function execute($p = null) {
        $ph = placeholders($this->sql);
        $this->c->log[] = preg_replace('/\s+/', ' ', $this->sql);
        if (array_diff(array_keys($this->binds), $ph)) throw new Exception('ORA-01036 ' . implode(' ', array_diff(array_keys($this->binds), $ph)));
        if (array_diff($ph, array_keys($this->binds))) throw new Exception('ORA-01008 ' . implode(' ', array_diff($ph, array_keys($this->binds))));
        if ($this->c->breakOn !== '' && preg_match($this->c->breakOn, $this->sql)) throw new Exception('ORA-00942 (made to fail)');
        $st = $this->c->db->prepare(to_sqlite($this->sql));
        foreach ($this->binds as $k => $b) $st->bindValue($k, $b[0], $b[1] === PDO::PARAM_INT ? PDO::PARAM_INT : PDO::PARAM_STR);
        $st->execute();
        $this->rows = $st->fetchAll(PDO::FETCH_ASSOC);
        return true;
    }
    function fetchAll($m = null) { return $this->rows; }
    function fetch($m = null) { return $this->rows ? array_shift($this->rows) : false; }
    function fetchColumn($i = 0) { if (!$this->rows) return false; $r = array_values($this->rows[0]); return $r[$i]; }
}
$FIX = array();
function rep($sid, $title, $state = '{}', $owner = 'zz9', $auth = '', $tags = array(), $revs = array(), $mail = array()) {
    global $FIX, $db;
    $id = count($FIX) + 1;
    if (!is_string($state)) $state = json_encode($state);
    $FIX[$sid] = compact('id', 'sid', 'title', 'state', 'owner', 'auth', 'tags', 'revs', 'mail');
    $db->prepare('INSERT INTO PENUMBRA_REPORTS VALUES (?,?,?,?,?,?,?)')->execute(array($id, $sid, $title, $owner, $auth, $state, sprintf('2026-01-01 %02d:%02d:00', intdiv($id, 60) % 24, $id % 60)));
    foreach ($tags as $x) $db->prepare('INSERT INTO PENUMBRA_REPORT_TAGS VALUES (?,?)')->execute(array($id, $x));
    foreach ($revs as $x) $db->prepare('INSERT INTO PENUMBRA_REPORT_REVIEWERS VALUES (?,?)')->execute(array($id, $x));
    static $task = 5000;   // a schedule's number is its own, not its report's
    foreach ($mail as $x) $db->prepare('INSERT INTO PENUMBRA_SCHEDULED_TASKS VALUES (?,?,?,?)')->execute(array(++$task, $sid, $x, '{}'));
}
$LAST = null;
function search($term, $why = true, $admin = true, $limit = 100, $breakOn = '') {
    global $db, $pre, $blockQ, $tagsJoinText, $LAST, $LOOKUPS;
    $LOOKUPS = array();
    $oracleConn = $LAST = new FakeConn($db);
    $oracleConn->breakOn = $breakOn;
    $GLOBALS['oracleConn'] = $oracleConn;
    if ($why) $_GET['why'] = '1'; else unset($_GET['why']);
    $isAdmin = $admin; $currentUserKey = $admin ? 'admin1' : 'viewer1'; $searchTerm = $term; $offset = 0; $mode = 'quicksearch';
    $tagsJoin = $tagsJoinText; $tagsSel = ''; $reports = array(); $totalCount = -1; $pnbHasMore = null;
    eval($pre); eval($blockQ);
    $r = array();
    foreach ($reports as $x) $r[trim($x['SHORT_ID'])] = isset($x['MATCHED']) ? $x['MATCHED'] : null;
    return array('rows' => $r, 'more' => $pnbHasMore, 'total' => $totalCount);
}
/** [[title],[owner, Jane]] -> "title, owner (Jane)", the line the page prints */
function line($m) { return $m === null ? '(none asked)' : implode(', ', array_map(function ($x) { return count($x) > 1 ? $x[0] . ' (' . $x[1] . ')' : $x[0]; }, $m)); }
function says($id, $term, $sid, $want, $admin = true) {
    try { $r = search($term, true, $admin); } catch (Throwable $e) { t($id, false, "'$term' threw " . $e->getMessage()); return; }
    $got = array_key_exists($sid, $r['rows']) ? line($r['rows'][$sid]) : '(not listed)';
    t($id, $got === $want, "'$term' -> $sid: $got" . ($got === $want ? '' : '   WANT ' . $want));
}

// ---------------------------------------------------------------- A: one case per place a term can match
$q = function ($sql, $more = array()) { return $more + array('query' => $sql, 'reportTitle' => 'T', 'theme' => 'theme-dark', 'reportSnippet' => ''); };
rep('epa-perm', 'External Activity (EPA) Letters', $q('SELECT 1 FROM X'), 'zz9', 'public');
rep('dept-a', 'Proposals by unit', $q("SELECT D.DEPARTMENT_NAME\nFROM AWARD_HISTORY D"));
rep('opt-a', 'Sponsored data', $q('SELECT 2', array('viewOptions' => array('hidePagination' => true, 'zebra' => false))));
rep('own-name', 'Alpha one', $q('SELECT 3'), 'jqs123');
rep('own-id', 'Alpha two', $q('SELECT 4'), 'smithers');
rep('acc-a', 'Alpha three', $q('SELECT 5'), 'zz9', 'Jane Smith <jsm4@ncsu.edu>, 140101, Bob Ray <smithray@ncsu.edu>');
rep('acc-b', 'Alpha four', $q('SELECT 6'), 'zz9', 'public');
rep('acc-c', 'Alpha five', $q('SELECT 7'), 'zz9', 'Al Kay <a1@ncsu.edu>,Bo Kay <a2@ncsu.edu>,Cy Kay <a3@ncsu.edu>,Di Kay <a4@ncsu.edu>');
rep('mail-a', 'Alpha six', $q('SELECT 8'), 'zz9', '', array(), array(), array('Jane Smith <jsm4@ncsu.edu>; ops-list@ncsu.edu'));
rep('mail-b', 'Alpha seven', $q('SELECT 9'), 'zz9', '', array(), array(), array('ops-list@ncsu.edu', 'ops-two@ncsu.edu, ops-three@ncsu.edu'));
rep('rev-name', 'Alpha eight', $q('SELECT 10'), 'zz9', '', array(), array('rtdoe', 'jqs123'));
rep('rev-pers', 'Alpha nine', $q('SELECT 11'), 'zz9', '', array(), array('zzp2admin1'));
rep('tag-a', 'Alpha ten', $q('SELECT 12'), 'zz9', 'public', array('FINANCE', 'FIN_AID', 'OTHER'));
rep('snip-a', 'Alpha eleven', $q('SELECT 13', array('reportSnippet' => 'infobox("Budget guide");', 'reportSubtitle' => 'As of <b>Quarter</b> close')));
rep('col-a', 'Alpha twelve', $q('SELECT 14', array('layoutColumnNames' => array('PI_NAME', 'INDIRECT_COST'), 'groupBy' => 'COLLEGE', 'pivot' => array('rows' => array('SPONSOR_TYPE')))));
rep('esc-a', 'Alpha thirteen', json_encode(array('query' => "SELECT TO_CHAR(D,'MM/DD') FROM Caf\u{e9}")));   // as PHP's json_encode stores it: MM\\/DD and Caf + the escape of the accented letter
rep('loc-a', 'Alpha fourteen', json_encode(array('encrypted' => true, 'content' => 'PENUMBRA_GCM::QwEpAz9xKqZJv0', 'access_salt' => 'saltKQJ', 'scope_tables' => array('AWARD_LEDGER'))));
rep('loc-epa', 'EPA locked', json_encode(array('encrypted' => true, 'content' => 'PENUMBRA_GCM::QwEpAz9x', 'scope_tables' => array())));
rep('two-titles', 'Renamed report', $q('SELECT 15', array('reportTitle' => 'Former Xylophone')));
rep('same-name', 'Plain walnut list', $q('SELECT 15', array('reportTitle' => 'Plain walnut list')));   // how every saved report looks: its title twice
rep('long-val', 'Alpha fifteen b', '{}', 'zz9', 'Office of Sponsored Programs Quarterly Reading Group <osp-quarterly-reading-group@ncsu.edu>');
rep('bad-json', 'Alpha fifteen', 'not json: kumquat');
rep('mia-own', 'Alpha sixteen', $q('SELECT 16'), 'mgarcia');
rep('num-a', 'Alpha seventeen', $q('SELECT 17', array('rowsPerPage' => '725', 'noLimit' => true)), 'zz9', '140102');
rep('two-words', 'Alpha eighteen', $q("SELECT '21' AS PROP_TITLE FROM X", array('reportSnippet' => "hide column ('X');", 'resolverLinksDefault' => false)));
rep('mail-long', 'Alpha nineteen', $q('SELECT 21'), 'zz9', '', array(), array(), array(str_repeat("Ren\u{e9} Q <qq1@qq.org>, ", 130) . 'longtail@qq.org', 'longtail2@qq.org'));   // 2,900 characters: more than its row brings
rep('mail-mid', 'Alpha nineteen b', $q('SELECT 21'), 'zz9', '', array(), array(), array(str_repeat("Ren\u{e9} Q <qq1@qq.org>, ", 70) . 'midtail@qq.org'));   // 1,550: two pieces
rep('set-long', 'Alpha twenty', $q("SELECT 'caf\u{e9}' " . str_repeat('/* walrus */ ', 4000) . 'FROM LONGTAIL_TBL'));
rep('vf-ok', 'Case fine', $q('SELECT 18'), 'zz9', '', array(), array('a1'));
rep('vf-pend', 'Case pend', $q('SELECT 19'), 'zz9', '', array(), array('a1'));
rep('vf-due', 'Case due', $q('SELECT 20'), 'zz9', '', array(), array('a1'));

says('A-title-id', 'epa', 'epa-perm', 'title, ID');
says('A-title', 'letters', 'epa-perm', 'title');
says('A-id', 'a-perm', 'epa-perm', 'ID');
says('A-sql-word', 'epa', 'dept-a', 'SQL (DEPARTMENT_NAME)');
says('A-sql-whole', 'award_history', 'dept-a', 'SQL');
says('A-viewopt', 'epa', 'opt-a', 'view options (hidePagination)');   // hidePagination holds "epa"
says('A-viewopt2', 'pagin', 'opt-a', 'view options (hidePagination)');
says('A-owner-name', 'smith', 'own-name', 'owner (John Smith)');
says('A-owner-id', 'smith', 'own-id', 'owner (smithers)');
says('A-owner-pref', 'mia', 'mia-own', 'ID, owner (Mia Garc' . "\u{ed}" . 'a)');
says('A-owner-first', 'maria', 'mia-own', 'owner (Maria Garc' . "\u{ed}" . 'a)');
says('A-owner-accent', "GARC\u{cd}A", 'mia-own', '(not listed)');   // the stub directory folds ASCII only: see A-accent for the rule itself
says('A-access-two', 'smith', 'acc-a', 'access list (Jane Smith, smithray@ncsu.edu)');
says('A-access-dept', '14010', 'acc-a', 'access list (140101)');
says('A-access-public', 'public', 'acc-b', 'access list (public)');
says('A-access-many', 'kay', 'acc-c', 'access list (Al Kay and 3 more)');
says('A-access-span', '>,bo', 'acc-c', 'access list');
says('A-long', 'quarterly r', 'long-val', "access list (Office of Sponsored Programs Quarterly Reading G\u{2026})");   // one line: 48 characters, then an ellipsis
says('A-title-once', 'walnut', 'same-name', 'title');   // not "title, saved title"
says('A-mail-name', 'smith', 'mail-a', 'email recipient (Jane Smith)');
says('A-mail-addr', 'jsm4@', 'mail-a', 'email recipient (jsm4@ncsu.edu)');
says('A-mail-many', 'ops-', 'mail-b', 'email recipients (ops-list@ncsu.edu and 2 more)');
says('A-mail-long', 'longtail', 'mail-long', 'email recipients (longtail@qq.org, longtail2@qq.org)');   // the last of a list longer than its row brings
says('A-mail-mid', 'midtail@', 'mail-mid', 'email recipient (midtail@qq.org)');
says('A-sql-long', 'longtail_', 'set-long', 'SQL (LONGTAIL_TBL)');
says('A-rev-names', 'doe', 'rev-name', 'reviewer (Robert Thomas Doe)');
says('A-rev-id', 'rtd', 'rev-name', 'reviewer (rtdoe)');
says('A-rev-persona', 'persona', 'rev-pers', 'reviewer (Test Persona 2)');
says('A-tag-one', 'finance', 'tag-a', 'tag (FINANCE)');
says('A-tag-two', 'fin', 'tag-a', 'tags (FINANCE, FIN_AID)');
says('A-tag-exact', 'tag:fin aid', 'tag-a', 'tag (FIN_AID)');
says('A-code', 'budg', 'snip-a', 'custom code (Budget)');
says('A-subtitle', 'quarter', 'snip-a', 'subtitle');
says('A-columns', 'indirect', 'col-a', 'columns (INDIRECT_COST)');
says('A-columns2', 'college', 'col-a', 'columns');
says('A-pivot', 'sponsor_t', 'col-a', 'pivot (SPONSOR_TYPE)');
says('A-theme', 'theme-d', 'acc-b', 'theme (theme-dark)');
says('A-slash', 'mm/dd', 'esc-a', 'SQL');
says('A-json-accent', "caf\u{e9}", 'esc-a', 'SQL');
says('A-json-accent2', "CAF\u{c9}", 'esc-a', '(not listed)');   // the stored text is the escape é: the search itself looks for the typed letter's own escape
says('A-locked-table', 'ledger', 'loc-a', 'tables it reads (AWARD_LEDGER)');
says('A-locked-chance', 'wepa', 'loc-a', '(not listed)');       // only in the scrambled text: left out
says('A-locked-title', 'epa', 'loc-epa', 'title, ID');          // ...and never named when there is a true reason
says('A-saved-title', 'xylo', 'two-titles', 'saved title (Xylophone)');
// the names of the settings EVERY report has say nothing about one: "title" listed every report by its reportTitle
says('A-always-name', 'reportsnip', 'own-id', '(not listed)');
says('A-always-switch', 'nolim', 'num-a', '(not listed)');
says('A-always-theme', 'theme', 'acc-b', '(not listed)');       // ..."theme-dark" starts as every theme's name does
says('A-always-theme2', 'theme-', 'acc-b', '(not listed)');
says('A-always-value', 'dark', 'acc-b', 'theme (theme-dark)');
$r = search('title'); $d = array(); foreach ($r['rows'] as $sid => $m) $d[] = $sid . ': ' . line($m);
t('A-always-title', implode(' | ', $d) === 'two-titles: ID | two-words: SQL (PROP_TITLE)', '"title" lists the reports that say it, not all: ' . implode(' | ', $d));
$r = search('view'); t('A-always-view', $r['rows'] === array(), '"view" does not list the reports that have view options: ' . implode(',', array_keys($r['rows'])));
says('A-always-and', 'column', 'two-words', 'custom code');     // ...and a report that really holds the word is still found by it
says('A-always-across', 'query":"select 20', 'vf-due', 'settings');   // a term that only starts in a name is looked for as it is
says('A-setting-name', 'resolverl', 'two-words', 'settings (resolverLinksDefault)');   // a name only some reports have does tell
says('A-setting-value', '725', 'num-a', 'settings (rowsPerPage)');
says('A-across', '":"select 9', 'mail-b', 'settings');          // only across two parts of the stored text
says('A-bad-json', 'kumquat', 'bad-json', 'settings');
says('A-verified', 'verified:yes', 'vf-ok', 'review (verified)');
says('A-pending', 'verified:pending', 'vf-pend', 'review (pending)');
says('A-due', 'verified:due', 'vf-due', 'review (due)');

// the rule for letters outside ASCII, on the helper itself
t('A-accent', penumbraWhyWord("De Mu\u{f1}oz-Garc\u{ed}a", "MU\u{d1}OZ") === '' && penumbraWhyWord("xMu\u{f1}ozy", "mu\u{f1}oz") === "xMu\u{f1}ozy"
    && penumbraWhyWord('abc', "\u{f1}") === null, 'an accented name is found in either case, and the word around it is whole');
$badUtf = "SELECT 'caf\xe9' FROM DEPARTMENT";
t('A-notutf8', penumbraWhyWord($badUtf, 'depart') === 'DEPARTMENT' && penumbraWhyWord($badUtf, 'zebra') === null, 'a text that is not UTF-8 is read byte by byte');
$long = str_repeat('a', 400) . 'NEEDLE' . str_repeat('b', 400);
$w = penumbraWhyWord($long, 'needle');
t('A-longword', strlen($w) <= 64 && stripos($w, 'needle') !== false, 'a very long word is cut around the match: ' . strlen($w) . ' bytes');
$n3 = "\u{f1}"; $w = penumbraWhyWord(str_repeat($n3, 300) . ' x' . $n3 . 'needle', 'needle');
t('A-letters-whole', $w === 'x' . $n3 . 'needle' && preg_match('//u', $w) === 1, 'the read-back starts on a whole letter');

// ---------------------------------------------------------------- N: the discovery gate
$db->exec("INSERT INTO PENUMBRA_AUDIT SELECT ID, ID, 'viewer1', 'OPEN', '2026-02-01' FROM PENUMBRA_REPORTS");
says('N-title', 'epa', 'epa-perm', 'title, ID', false);
says('N-tag', 'fin', 'tag-a', 'tags (FINANCE, FIN_AID)', false);
$r = search('smith', true, false);
t('N-nothing', $r['rows'] === array(), 'a non-admin\'s "smith" lists nothing: ' . implode(',', array_keys($r['rows'])));
// a report that matches by title AND by things a non-admin's term cannot reach: only the title is told, and nothing else is read
rep('both-a', 'Smith awards', $q('SELECT SMITHSON FROM X'), 'smithers', 'Jane Smith <jsm4@ncsu.edu>,viewer1', array(), array('jqs123'), array('smith@x.org'));
$db->exec("INSERT INTO PENUMBRA_AUDIT SELECT ID, ID, 'viewer1', 'OPEN', '2026-02-01' FROM PENUMBRA_REPORTS WHERE SHORT_ID = 'both-a'");
says('N-both', 'smith', 'both-a', 'title', false);
$extra = preg_grep('/\\bAUTHORIZED VALUE|\\bVALUE AUTHORIZED|SELECT ID, AUTHORIZED|RECIPIENTS IS NOT NULL|SELECT REPORT_ID, UNITY_ID/', $LAST->log);
t('N-reads', !$extra && !$LOOKUPS, 'the access list, the settings, the reviewers and the recipients are not even read for a non-admin');
says('A-all', 'smith', 'both-a', 'title, owner (smithers), reviewer (John Smith), access list (Jane Smith), email recipient (smith@x.org), SQL (SMITHSON)');

// ---------------------------------------------------------------- C: cost, failure, and nothing changed without &why=1
$a = search('smith', false); $logA = $LAST->log; $b = search('smith', true); $logB = $LAST->log;
t('C-off', array_filter($a['rows'], function ($x) { return $x !== null; }) === array() && array_keys($a['rows']) === array_keys($b['rows']) && count($a['rows']) >= 5,
  'without &why=1 no row carries reasons; the list and its order are the same (' . count($a['rows']) . ' rows)');
t('C-cost', count($logB) - count($logA) === 4 && count($LOOKUPS) === 1, (count($logB) - count($logA)) . ' more reads and ' . count($LOOKUPS) . ' directory lookup for the whole list');
search('select', true); t('C-nolookup', !$LOOKUPS, 'no directory lookup when nobody\'s name matched');
foreach (array('tags' => '/SELECT REPORT_ID, TAG/', 'settings' => '/VALUE AUTHORIZED|SELECT ID, AUTHORIZED/', 'recipients' => '/RECIPIENTS IS NOT NULL/', 'reviewers' => '/SELECT REPORT_ID, UNITY_ID/') as $k => $rx) {
    $GLOBALS['errlog'] = ini_set('error_log', sys_get_temp_dir() . '/pnb_whymatch_err.txt'); ini_set('log_errors', '1');
    try { $x = search('smith', true, true, 100, $rx); $ok = array_keys($x['rows']) === array_keys($a['rows']); $d = count($x['rows']) . ' rows still listed'; }
    catch (Throwable $e) { $ok = false; $d = 'the search failed: ' . $e->getMessage(); }
    t('C-fail-' . $k, $ok, 'a read of the ' . $k . ' that fails leaves its reason out: ' . $d);
}
// (2026-12-16, homefast4) ...and Oracle refusing to write the settings as one text, or a list too long for its row: read the plain way, every reason stays
foreach (array('smith' => 3, 'longtail' => 2) as $term => $n) {
    $x = search($term); try { $y = search($term, true, true, 100, '/JSON_ARRAYAGG/'); } catch (Throwable $e) { $y = array('rows' => $e->getMessage()); }
    t('C-refused-' . $term, $x === $y && count($x['rows']) >= $n, 'the same reasons for ' . count($x['rows']) . ' reports');
}
@unlink(sys_get_temp_dir() . '/pnb_whymatch_err.txt');
$m = search('select', true, true, 3);
t('C-more', count($m['rows']) === 3 && $m['more'] === true && $m['total'] === 3, 'first 3 of more: has_more ' . var_export($m['more'], true));
$e = search('no such thing', true); t('C-empty', $e['rows'] === array() && $e['more'] === false, 'no match, no reads of reasons');

// ---------------------------------------------------------------- P: random reports and terms against a naive reading of each field
mt_srand(20261215);
foreach (array('PENUMBRA_REPORTS', 'PENUMBRA_REPORT_TAGS', 'PENUMBRA_REPORT_REVIEWERS', 'PENUMBRA_SCHEDULED_TASKS', 'PENUMBRA_AUDIT') as $tb) $db->exec("DELETE FROM $tb");
$FIX = array();
$AL = array('a', 'b', 'c', 'A', 'B', 'C', '_', ' ', '1');
$w = function ($min, $max, $set = null) use ($AL) { $set = $set ?: $AL; $s = ''; for ($i = mt_rand($min, $max); $i > 0; $i--) $s .= $set[mt_rand(0, count($set) - 1)]; return $s; };
$idc = array('a', 'b', 'c', '1');
for ($i = 0; $i < 160; $i++) {
    $st = array('query' => $w(0, 14, array_merge($AL, array("\n", '"', '/'))), 'reportSnippet' => $w(0, 8), 'reportSubtitle' => $w(0, 5), 'layoutColumnNames' => array($w(1, 5), $w(1, 5)), 'viewOptions' => array($w(1, 4, $idc) => (bool)mt_rand(0, 1)));
    if (mt_rand(0, 9) === 0) $st = array('encrypted' => true, 'content' => 'PENUMBRA_GCM::' . $w(4, 12, array('a', 'B', 'c', 'x', 'Y')), 'scope_tables' => array($w(1, 5)));
    $ent = function () use ($w, $idc) { return mt_rand(0, 1) ? $w(2, 6) . ' <' . $w(2, 5, $idc) . '@n.e>' : $w(2, 5, $idc); };
    $many = function ($n, $f) { $r = array(); for ($i = mt_rand(0, $n); $i > 0; $i--) $r[] = $f(); return $r; };
    rep('r' . $i . '-' . $w(0, 4, $idc), $w(1, 9), mt_rand(0, 3) ? json_encode($st) : json_encode($st, JSON_UNESCAPED_SLASHES), $w(3, 5, $idc), implode(',', $many(3, $ent)),
        array_values(array_unique(array_map('strtoupper', $many(3, function () use ($w) { return 'T' . $w(1, 4, array('a', 'b', 'c')); })))),
        array_values(array_unique($many(2, function () use ($w, $idc) { return $w(3, 5, $idc); }))),
        array_filter($many(2, function () use ($ent, $many) { return implode(';', $many(3, $ent)); }), 'strlen'));
}
$rows = 0; $noReason = array(); $untrue = array(); $missing = array(); $lost = array(); $dropped = 0; $terms = 0; $labels = array();
$has = function ($s, $t) { return stripos((string)$s, $t) !== false; };
$any = function ($list, $t) use ($has) { foreach ($list as $x) if ($has($x, $t)) return true; return false; };
for ($k = 0; $k < 700; $k++) {
    $term = trim($w(3, 4)); if (strlen($term) < 3) continue;
    $terms++;
    $plain = search($term, false); $why = search($term, true);
    foreach ($plain['rows'] as $sid => $x) {
        $f = $FIX[$sid]; $rows++;
        $st = json_decode($f['state'], true); $enc = !empty($st['encrypted']);
        $want = array(
            'title' => $has($f['title'], $term), 'ID' => $has($sid, $term), 'tag' => $any($f['tags'], $term), 'owner' => $has($f['owner'], $term),
            'reviewer' => $any($f['revs'], $term), 'access list' => $has($f['auth'], $term),
            'email recipient' => $any(array_merge(array(), ...array_map(function ($r) { return preg_split('/[;,]/', $r); }, array_values($f['mail']))), $term),
            'SQL' => !$enc && $has($st['query'], $term), 'custom code' => !$enc && $has($st['reportSnippet'], $term), 'subtitle' => !$enc && $has($st['reportSubtitle'], $term),
            'columns' => !$enc && $any($st['layoutColumnNames'], $term), 'view options' => !$enc && $any(array_keys($st['viewOptions']), $term),
            'tables it reads' => $enc && $any($st['scope_tables'], $term));
        $true = array_keys(array_filter($want));
        if (!array_key_exists($sid, $why['rows'])) {
            $dropped++;
            if ($true || !$enc || !$has($st['content'], $term)) $lost[] = "'$term' $sid";
            continue;
        }
        $got = $why['rows'][$sid];
        if (!$got) { $noReason[] = "'$term' $sid"; continue; }
        $gl = array_map(function ($m) { return preg_replace('/^(tag|reviewer|email recipient)s$/', '$1', $m[0]); }, $got);
        foreach ($got as $m) {
            $l = preg_replace('/^(tag|reviewer|email recipient)s$/', '$1', $m[0]);
            $labels[$l] = isset($labels[$l]) ? $labels[$l] + 1 : 1;
            if ($l === 'settings') { if ($true) $untrue[] = "'$term' $sid: settings beside " . implode('/', $true); continue; }   // only ever the last resort here (no term is in a setting's name)
            if (empty($want[$l])) $untrue[] = "'$term' $sid: $l";
            if (isset($m[1]) && !$has($m[1], preg_replace('/\s+/', ' ', $term))) $untrue[] = "'$term' $sid: $l value '" . $m[1] . "'";
        }
        foreach ($true as $l) if (!in_array($l, $gl, true)) $missing[] = "'$term' $sid: $l";
    }
    foreach (array_diff_key($why['rows'], $plain['rows']) as $sid => $x) $lost[] = "'$term' $sid came from nowhere";
}
ksort($labels);
t('P-volume', $rows > 3000 && count($labels) >= 13, "$terms terms, $rows listed rows, reasons: " . json_encode($labels));
t('P-reason', !$noReason, $noReason ? count($noReason) . ' rows without a reason: ' . implode(' | ', array_slice($noReason, 0, 4)) : 'every listed row has a reason');
t('P-true', !$untrue, $untrue ? count($untrue) . ' untrue: ' . implode(' | ', array_slice($untrue, 0, 4)) : 'every reason is true, and its value holds the term');
t('P-complete', !$missing, $missing ? count($missing) . ' missing: ' . implode(' | ', array_slice($missing, 0, 4)) : 'no true reason is missing');
t('P-dropped', !$lost && $dropped > 0, $lost ? count($lost) . ' wrongly left out or added: ' . implode(' | ', array_slice($lost, 0, 4)) : "only rows that matched scrambled text alone are left out ($dropped)");
finish();
