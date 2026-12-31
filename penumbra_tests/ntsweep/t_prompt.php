<?php
// t_prompt.php <build>: the shipped get_autofill_values.php asked over and over, each time in a process of its own, with a database
// that only writes down what it is asked (2026-12-23, ntsweep): the condition beside the typed text of a prompt or a lookup column.
error_reporting(E_ALL);
$APP = rtrim(str_replace('\\', '/', $argv[1]), '/');
if (getenv('EP_Q') !== false) { chdir(getenv('EP_DIR')); require getenv('EP_DIR') . '/get_autofill_values.php'; exit; }
$PASS = 0; $FAIL = 0;
function A($id, $ok, $d = '') { global $PASS, $FAIL; if ($ok) $PASS++; else $FAIL++; echo ($ok ? 'ok   ' : 'BUG  ') . $id . ($ok ? '' : ' - ' . (is_string($d) ? $d : json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES))) . "\n"; }
$dir = (getenv('NT_OUT') ?: str_replace('\\', '/', sys_get_temp_dir())) . '/ep_' . getmypid(); mkdir($dir, 0777, true);
$LIFT = <<<'P'
<?php
function ep_lift($file, array $names) {   // the shipped functions, by their tokens
    $tok = token_get_all(file_get_contents($file)); $n = count($tok); $out = array();
    for ($i = 0; $i < $n; $i++) {
        if (!is_array($tok[$i]) || $tok[$i][0] !== T_FUNCTION) continue;
        $j = $i + 1; while ($j < $n && ((is_array($tok[$j]) && $tok[$j][0] === T_WHITESPACE) || $tok[$j] === '&')) $j++;
        if (!is_array($tok[$j]) || $tok[$j][0] !== T_STRING || !in_array($tok[$j][1], $names, true) || isset($out[$tok[$j][1]])) continue;
        $name = $tok[$j][1]; $txt = ''; $d = 0;
        for ($k = $i; $k < $n; $k++) {
            $t = is_array($tok[$k]) ? $tok[$k][1] : $tok[$k]; $txt .= $t;
            if ($t === '{' || (is_array($tok[$k]) && in_array($tok[$k][0], array(T_CURLY_OPEN, T_DOLLAR_OPEN_CURLY_BRACES), true))) $d++;
            elseif ($t === '}' && --$d === 0) break;
        }
        $out[$name] = $txt;
    }
    foreach ($names as $nm) if (!isset($out[$nm])) fwrite(STDERR, "NOT LIFTED: $nm\n");
    return implode("\n", $out);
}
P;
file_put_contents("$dir/lift.php", $LIFT);
file_put_contents("$dir/db_connection.php", <<<'P'
<?php
error_reporting(E_ALL); ini_set('display_errors', '1');
require_once __DIR__ . '/lift.php';
eval(ep_lift(getenv('EP_APP') . '/db_connection.php', array('penumbraSqlForbiddenFunction', 'penumbraSqlScrub', 'penumbraSqlStackedStatement')));
$GLOBALS['EP'] = array();
class EpStmt { public $s; public $b = array(); function __construct($s) { $this->s = $s; }
    function bindValue($k, $v, $t = 0) { $this->b[$k] = $v; return true; }
    function execute($p = null) { $GLOBALS['EP'][] = array('sql' => $this->s, 'binds' => is_array($p) ? $p : $this->b); return true; }
    function fetch($m = 0) { return false; } function fetchAll($m = 0) { return array(); } }
class EpConn { function prepare($s) { return new EpStmt($s); } }
if (!class_exists('PDO')) { eval('class PDO { const PARAM_STR = 2; const FETCH_NUM = 3; const FETCH_ASSOC = 2; } class PDOException extends RuntimeException {}'); }
$currentUserKey = 'tester'; $isAdmin = true; $userGrants = array(); $user_ouc = '';
$oracleTableNames = array('STATS_COMBINED_V2'); $infoEdTableNames = $hrTableNames = $finTableNames = array(); $pinsTableNames = array('T_PINS');
$epC = new EpConn(); $pinsConn = new EpConn();
function getConnectionForTable($t) { global $epC, $pinsConn; return $t === 'T_PINS' ? $pinsConn : $epC; }
parse_str(getenv('EP_Q'), $_GET);
ob_start();
register_shutdown_function(function () { $o = ob_get_clean(); echo "\n@@" . json_encode(array('code' => http_response_code() ?: 200, 'out' => $o, 'ran' => $GLOBALS['EP'])); });
P
);
file_put_contents("$dir/penumbra_search.php", "<?php\nrequire_once __DIR__ . '/lift.php'; eval(ep_lift(getenv('EP_APP') . '/penumbra_search.php', array('penumbra_fold', 'penumbra_fold_like_sql', 'penumbra_fold_upper')));\n");
file_put_contents("$dir/report_auth.php", "<?php\nfunction penumbraValueLookupTableAllowed() { return true; }\nfunction penumbraValueLookupMetadataColumnsOk() { return true; }\n");
file_put_contents("$dir/shared_logic.php", "<?php\nrequire_once __DIR__ . '/lift.php'; eval(ep_lift(getenv('EP_APP') . '/shared_logic.php', array('penumbraPromptDateRange')));\n");
copy("$APP/get_autofill_values.php", "$dir/get_autofill_values.php");
function ask($cond, $more = array()) {
    global $APP, $dir;
    $q = $more + array('table' => 'STATS_COMBINED_V2', 'column' => 'PI_NAME', 'term' => 'smi', 'condition' => $cond);
    putenv('EP_Q=' . http_build_query($q)); putenv("EP_APP=$APP"); putenv("EP_DIR=$dir");
    $ext = ini_get('extension_dir');
    $raw = (string)shell_exec('"' . PHP_BINARY . '" -n -d extension_dir="' . $ext . '" -d extension=mbstring "' . __FILE__ . '" "' . $APP . '" 2>&1');
    $p = strrpos($raw, "\n@@"); $r = $p === false ? null : json_decode(substr($raw, $p + 3), true);
    if (!is_array($r)) return array('code' => 0, 'out' => $raw, 'sql' => '', 'binds' => array(), 'err' => substr($raw, 0, 400));
    $j = json_decode($r['out'], true); $l = $r['ran'] ? end($r['ran']) : array('sql' => '', 'binds' => array());
    return array('code' => $r['code'], 'j' => $j, 'sql' => $l['sql'], 'binds' => $l['binds'], 'err' => is_array($j) && isset($j['error']) ? $j['error'] : '', 'stray' => $j === null ? $r['out'] : '');
}
function b($r, $pre = ':cnd') { $o = array(); foreach ($r['binds'] as $k => $v) if (is_int($k) || strpos($k, $pre) === 0) $o[] = $v; return $o; }
function good($r) { return $r['code'] === 200 && $r['stray'] === '' && $r['sql'] !== ''; }

// ---- one condition, whatever is in it
$r = ask("STATUS = 'A' OR STATUS = 'B'");
A('PC-or', good($r) && preg_match('/ AND \(STATUS = :cnd_\d+_ OR STATUS = :cnd_\d+_\)/', $r['sql']) === 1 && b($r) === array('A', 'B'), $r);
$r = ask("STATUS = 'A' OR STATUS = 'B'", array('term' => ''));
A('PC-or-alone', good($r) && preg_match('/ WHERE \(STATUS = :cnd_\d+_ OR STATUS = :cnd_\d+_\)/', $r['sql']) === 1, $r);
// ---- quoted text is a value: any character, any word
foreach (array('grant' => 'Grant', 'amp' => 'Arts & Sciences', 'accent' => "Caf\u{E9}", 'words' => 'In Update', 'dashes' => 'n/a -- none', 'select' => '(Select one)', 'braceless' => 'a {b c} d') as $id => $v) {
    $r = ask("KIND = '" . $v . "'"); A("PC-text-$id", good($r) && b($r) === array($v), $r);
}
$r = ask("NAME = 'O''Brien'"); A('PC-quote', good($r) && b($r) === array("O'Brien"), $r);
$r = ask("STATUS\u{A0}=\u{A0}'A'"); A('PC-nbsp', good($r) && strpos($r['sql'], '(STATUS = :cnd_') !== false, $r);
// (2026-12-30, condwords) names that only hold such a word, and FROM where it belongs to a function
$cw = "SELECTED = 'Y' AND MINUS_AMT > 0 AND EXTRACT(YEAR FROM LOG_DATE) = 2026 AND KIND = 'minus'";
$r = ask($cw); A('PC-words-in-names', good($r) && strpos($r['sql'], 'EXTRACT(YEAR FROM LOG_DATE) = 2026') !== false && b($r) === array('Y', 'minus'), $r);
$r = ask($cw, array('mode' => 'range', 'column' => 'LOG_DATE', 'term' => '')); A('PR-range-words-in-names', good($r) && b($r) === array('Y', 'minus'), $r);
// ---- another prompt's answer: only a date prompt's condition gets one filled in
$msg = 'The condition reads another prompt\'s answer, {dept}. Only a date prompt\'s condition can.';
$r1 = ask("DEPT = '{dept}'"); $r2 = ask('DEPT = {dept}'); $r3 = ask("DEPT = '{dept}'", array('term' => ''));
A('PC-token', $r1['code'] === 400 && $r1['err'] === $msg && $r1['sql'] === '' && $r2['code'] === 400 && $r2['err'] === $msg && $r3['code'] === 400 && $r3['err'] === $msg, array($r1, $r2, $r3));
// ---- DATE '...' takes no bind
$r = ask("LOG_DATE >= DATE '2026-01-31' AND KIND = 'date '");
A('PC-date', good($r) && preg_match('/LOG_DATE >= TO_DATE\(:cnd_\d+_,\s*:cnd_\d+_\)/', $r['sql']) === 1 && b($r) === array('2026-01-31', 'YYYY-MM-DD', 'date '), $r);
$r = ask("LOG_DATE >= TO_DATE('2026-01-31','YYYY-MM-DD')"); A('PC-to-date', good($r) && b($r) === array('2026-01-31', 'YYYY-MM-DD'), $r);
$r = ask("LOG_DATE >= '2026-01-31'", array('table' => 'T_PINS')); A('PC-mssql', good($r) && in_array('2026-01-31', $r['binds'], true) && strpos($r['sql'], ':cnd') === false && substr_count($r['sql'], '?') === count($r['binds']), $r);
// ---- what must still be refused
foreach (array('stacked' => "A = 1; DROP TABLE X", 'union' => "A = 'x' UNION ALL B", 'sub' => "A IN (SELECT B FROM C)", 'comment' => "A = 'x' --", 'block' => "A = 'x' /* y */", 'word' => "A = 'x' OR DELETE = 1", 'amp' => 'A = B & C',
    'function' => "DBMS_XMLGEN.GETXML('select 1 from dual') = 'x'", 'openquote' => "A = 'x' OR B = 'y",
    // (2026-12-30, condwords) a second query behind the condition: only UNION was refused
    'intersect' => "A = 'x') INTERSECT SELECT B FROM C WHERE (1 = 1", 'minus' => "A = 'x') minus select B FROM C WHERE (1 = 1", 'except' => "A = 'x') EXCEPT SELECT B FROM C WHERE (1 = 1") as $id => $c) {
    $r = ask($c); A("PC-refused-$id", $r['code'] === 400 && $r['sql'] === '' && $r['err'] !== '', $r);
}
// ---- the date prompt's range: the same reading, no answer when it cannot be read
$rg = array('mode' => 'range', 'column' => 'LOG_DATE', 'term' => '');
$r = ask("AWARD_TYPE = 'Grant' AND LOG_DATE >= DATE '2026-01-31'", $rg);
A('PR-range', $r['code'] === 200 && strpos($r['sql'], 'MIN(LOG_DATE)') !== false && preg_match('/LOG_DATE >= TO_DATE\(:cnd_/', $r['sql']) === 1 && b($r) === array('Grant', '2026-01-31', 'YYYY-MM-DD'), $r);
$r = ask("DEPT = '{dept}'", $rg); A('PR-range-token', $r['code'] === 200 && $r['sql'] === '' && $r['j'] === array('min' => null, 'max' => null), $r);
foreach (array('sub' => 'A IN (SELECT B FROM C)', 'word' => "A = 'x' OR DROP = 1", 'comment' => "A = 'x' -- y", 'function' => "UTL_HTTP.REQUEST('x') = 'x'",
    'intersect' => "A = 'x') INTERSECT SELECT B FROM C WHERE (1 = 1", 'minus' => "A = 'x') minus select B FROM C WHERE (1 = 1", 'except' => "A = 'x') EXCEPT SELECT B FROM C WHERE (1 = 1") as $id => $c) { $r = ask($c, $rg); A("PR-range-refused-$id", $r['code'] === 200 && $r['sql'] === '' && $r['j'] === array('min' => null, 'max' => null), $r); }
// ---- (2026-12-30, condwords) SQL Server runs a second statement that no ; announces: refused as query.php refuses it. Quoted words and longer names stay
$ms = array('table' => 'T_PINS'); $mr = $rg + $ms;
foreach (array('print' => 'A = 1 PRINT 1', 'set' => "A = 'x' set NOCOUNT ON") as $id => $c) {
    $r = ask($c, $ms); A("PC-refused-mssql-$id", $r['code'] === 400 && $r['sql'] === '' && $r['err'] === 'Disallowed SQL keywords in condition.', $r);
    $r = ask($c, $mr); A("PR-range-refused-mssql-$id", $r['code'] === 200 && $r['sql'] === '' && $r['j'] === array('min' => null, 'max' => null), $r);
}
$cw = "STATUS = 'Open' AND SET_NO = 1 AND KIND = 'print it'";
$r = ask($cw, $ms); A('PC-mssql-words', good($r) && in_array('Open', $r['binds'], true) && in_array('print it', $r['binds'], true) && strpos($r['sql'], 'SET_NO = 1') !== false, $r);
$r = ask($cw, $mr); A('PR-range-mssql-words', good($r) && array_values($r['binds']) === array('Open', 'print it'), $r);
foreach (glob("$dir/*") as $f) unlink($f); rmdir($dir);
echo "TOTAL pass=$PASS fail=$FAIL\n"; exit($FAIL ? 1 : 0);
