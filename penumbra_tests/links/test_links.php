<?php
// links suite, server half (2026-12-07): php -n test_links.php APP_DIR
// penumbra_link.php as a file; shared_logic.php and penumbra_api.php with their require lines taken out (no database, no config).
// Functions that keep what they read once (penumbraApiRawParams, penumbraLinkRequest) run in a process of their own: --call JSON.
error_reporting(E_ALL); ini_set('display_errors', '1');
$APP = rtrim(str_replace('\\', '/', $argv[1]), '/');
$TMP = null;
if (!function_exists('mb_substr')) { function mb_substr($s, $a, $n = null) { return $n === null ? substr($s, $a) : substr($s, $a, $n); } }   // php -n has no extensions

function load_app($APP, $api) {
    if (is_file("$APP/penumbra_link.php")) require_once "$APP/penumbra_link.php";
    if (!$api) return;
    $s = preg_replace('/^\s*(?:require|include)(?:_once)?\b[^\n]*$/m', '', file_get_contents("$APP/shared_logic.php"));
    $t = tempnam(sys_get_temp_dir(), 'pnblk'); file_put_contents($t, $s);
    require $t; @unlink($t);
    require_once "$APP/penumbra_api.php";
}

// (2026-12-08, linkfix3 #18) In a child: what the scheduler's run uses (its own process_scheduler_prompts), then what the mail's link carries
function load_runner($APP) {
    require_once "$APP/penumbra_search.php";
    $s = str_replace(chr(13), '', file_get_contents("$APP/schedule_runner.php"));
    foreach (array('process_scheduler_prompts', '_sr_live_link_answers', 'penumbra_pr_has_recipient_token') as $n) {
        $a = strpos($s, chr(10) . 'function ' . $n . '('); $b = strpos($s, chr(10) . '}' . chr(10), $a); eval(substr($s, $a, $b - $a + 2));
    }
}
function log_scheduler($t) { }
function mail_answers($sql, $code, $answers, $me) {
    $shown = array(); $by = array(); $list = array();
    process_scheduler_prompts($sql, $answers, $shown, $by, $me, $list);
    return _sr_live_link_answers($sql, $code, $answers, $by);
}
function mail_path($lines, $apiResult, $prompt_answers, $searchFilter) {
    $shown = array(); $apiResult['resolvedPromptsByName'] = array();
    process_scheduler_prompts($apiResult['query'], $prompt_answers, $shown, $apiResult['resolvedPromptsByName']);
    $liveReportQsBase = ''; $liveReportQs = '';
    eval($lines);
    return array($liveReportQsBase, $liveReportQs);
}

// (2026-12-08, linkfix3 #1) In a child: a saved report's SQL as the API and a viewer's run make it, the app's own fragment. A refused answer ends the process with its JSON
function saved_sql($sql) {
    global $APP;
    $currentUserKey = ''; $user_ouc = '';
    $t = tempnam(sys_get_temp_dir(), 'pnblk');
    file_put_contents($t, str_replace("require_once 'shared_logic.php';", '', file_get_contents("$APP/penumbra_saved_sql.php")));
    require $t; @unlink($t);
    return $sql;
}

if (isset($argv[2]) && $argv[2] === '--call') {
    $c = json_decode(base64_decode($argv[3]), true);
    $_SERVER['QUERY_STRING'] = $c['qs']; $_GET = array(); parse_str($c['qs'], $_GET);
    load_app($APP, !empty($c['api']));
    if (isset($c['page'])) $GLOBALS['pnbPageAnswers'] = $c['page'];
    if (strpos($c['fn'], 'mail_') === 0) load_runner($APP);
    ob_start();
    try { $r = call_user_func_array($c['fn'], $c['args']); } catch (Throwable $e) { $r = 'threw: ' . $e->getMessage(); }
    $o = ob_get_clean();
    echo json_encode(array('ret' => $r, 'out' => $o, 'get' => $_GET, 'qs' => $_SERVER['QUERY_STRING'], 'code' => http_response_code()));
    exit;
}

// (2026-12-08, linkfix3 #12) --asks JSON: what a dashboard's reports ask for, from the app's own penumbraDashAsks over the reports given there. dash.py's page has it
// from here too. {"tiles": [...], "reports": {ID: {"state": {...} or text, "owner", "auth"}}, "user", "admin", "grants"}
if (isset($argv[2]) && $argv[2] === '--asks') {
    $c = json_decode(base64_decode($argv[3]), true);
    class AskSt { public $r; function __construct($r) { $this->r = $r; } function fetchAll($m = null) { return $this->r; } }
    class AskDb { public $r; function query($sql) { if (strpos($sql, 'PENUMBRA_REPORTS') === false) throw new Exception('ORA-00942'); return new AskSt($this->r); } }
    $db = new AskDb(); $db->r = array(); $STATES = array(); $n = 0;
    foreach ($c['reports'] as $sid => $r) {
        $db->r[] = array('ID' => ++$n, 'SHORT_ID' => (string)$sid, 'OWNER_ID' => isset($r['owner']) ? $r['owner'] : 'BOSS', 'AUTHORIZED' => isset($r['auth']) ? $r['auth'] : 'public');
        $STATES[$n] = is_string($r['state']) ? $r['state'] : json_encode($r['state']);
    }
    function readClobViaOci8($t, $col, $wc, $id) { global $STATES; if (isset($STATES[$id]) && $STATES[$id] === 'down') throw new Exception('ORA-03113'); return isset($STATES[$id]) ? $STATES[$id] : null; }
    if (preg_match('/    function penumbraAuthListIsPublic[(].*?\n    [}]/s', str_replace(chr(13), '', file_get_contents("$APP/db_connection.php")), $m)) eval($m[0]);
    load_app($APP, true);
    $t = tempnam(sys_get_temp_dir(), 'pnblk');
    file_put_contents($t, preg_replace('/^\s*require_once __DIR__[^;]*;/m', '', file_get_contents("$APP/report_auth.php")));
    require $t; @unlink($t);
    if (!function_exists('penumbraDashAsks')) { echo 'null'; exit; }
    try { $r = penumbraDashAsks($db, $c['tiles'], isset($c['user']) ? $c['user'] : 'reader', '', !empty($c['admin']), isset($c['grants']) ? $c['grants'] : array()); echo json_encode((object)$r); }
    catch (Throwable $e) { echo json_encode(array('threw' => $e->getMessage())); }
    exit;
}

$pass = 0; $fail = 0;
function ok($name, $good, $got = null) {
    global $pass, $fail;
    if ($good) { $pass++; return; }
    $fail++;
    echo '  FAIL  ', $name, $got === null ? '' : '   got ' . (is_string($got) ? $got : json_encode($got, JSON_UNESCAPED_SLASHES)), "\n";
}
function same($name, $got, $want) { ok($name, $got === $want, json_encode($got, JSON_UNESCAPED_SLASHES) . '   wanted ' . json_encode($want, JSON_UNESCAPED_SLASHES)); }
function call($qs, $fn, $args = array(), $api = true, $page = null) {
    global $APP;
    $c = array('qs' => $qs, 'fn' => $fn, 'args' => $args, 'api' => $api);
    if ($page !== null) $c['page'] = $page;
    $p = proc_open(array(PHP_BINARY, '-n', __FILE__, $APP, '--call', base64_encode(json_encode($c))), array(1 => array('pipe', 'w'), 2 => array('pipe', 'w')), $pipes);
    $o = stream_get_contents($pipes[1]); $e = stream_get_contents($pipes[2]); proc_close($p);
    $j = json_decode($o, true);
    if (is_array($j)) return $j;
    $j = json_decode(trim($o), true);
    return array('ret' => null, 'raw' => $o . $e, 'out' => $o);
}

// ---- 1. the address put right -------------------------------------------------------------------------------------------
$have = is_file("$APP/penumbra_link.php");
ok('file', $have, 'penumbra_link.php is missing');
if ($have) {
    load_app($APP, false);
    $cases = array(
        // what needs nothing stays byte for byte
        array('clean', 'id=int-col-mat&from_date=01-JUL-25&search=AMT%20%3E%205+6&view=eJx-_Z.A&q=%C3%A9', null),
        array('empty', '', null), array('amps', 'id=x&&rows=50&', null),
        array('prompt case', 'id=x&From_Date=1&FROM_DATE=2', null),
        array('state', 'state=H4sI+/ab%2B==&noadm=1', null),
        array('own name, a space behind it', 'id=x&noadm%20', 'id=x&noadm'),
        array('value with own name', 'id=x&q=Awards%20&%20Rows', 'id=x&q=Awards%20%26%20Rows'), array('value with own name +', 'id=x&q=Awards+&+Rows', 'id=x&q=Awards+%26+Rows'),
        array('brackets', 'id=x&rows[]=50&colleges[]=A&colleges[]=B', null),
        array('prompts twice', 'id=x&c=A&c=B', null),
        // the app's own names
        array('case', 'ID=x&Search=a%20B&ROWS=50&FullScreen=true', 'id=x&search=a%20B&rows=50&fullscreen=true'),
        array('amp', 'id=x&amp;rows=50&amp;Theme=amethyst', 'id=x&rows=50&theme=amethyst'),
        array('amp twice', 'id=x&amp;amp;rows=50', 'id=x&rows=50'), array('amp %3B', 'id=x&amp%3Brows=50&AMP%3browheight', 'id=x&rows=50&rowheight'),
        array('amp prompt', 'id=x&amp;from_date=01-JUL-25', 'id=x&from_date=01-JUL-25'),
        array('space before', 'id=x&%20rows=50&+theme=ember', 'id=x&rows=50&theme=ember'),
        array('spaces around &', 'id=x%20&%20rows=50', 'id=x&rows=50'),
        // (2026-12-08, linkfix3 #8) a link written by hand
        array('by hand', 'id=x&rows=50%20&%20from_date=01-JUL-23%20&%20to_date=30-JUN-24', 'id=x&rows=50&from_date=01-JUL-23&to_date=30-JUN-24'),
        array('by hand, +', 'id=x+&+from_date=1+&+Rows=50', 'id=x&from_date=1&rows=50'),
        array('R & D', 'id=x&search=R%20&%20D&rows=50', 'id=x&search=R%20%26%20D&rows=50'), array('R &D', 'id=x&search=R%20&D', 'id=x&search=R%20%26D'), array('R& D', 'id=x&dept=R&%20D%20&%20rows=5', 'id=x&dept=R%26%20D&rows=5'),
        array('R&D is two', 'id=x&dept=R&D', null), array('three', 'id=x&search=A%20&%20B%20&%20C%20&%20theme=ember', 'id=x&search=A%20%26%20B%20%26%20C&theme=ember'),
        array('a condition is text', 'id=x&search=DEPT%20=%20R%20&%20D%20AND%20FY%20=%202025', 'id=x&search=DEPT%20=%20R%20%26%20D%20AND%20FY%20=%202025'),
        array('a filter, then a condition', 'id=x&search=A%20&%20FY%20=%202025', 'id=x&search=A%20%26%20FY%20=%202025'),
        array('spaces around =', 'id=x&from_date%20=%2001-JUL-23%20&%20to_date%20=%2030-JUN-24', 'id=x&from_date=01-JUL-23&to_date=30-JUN-24'), array('spaces around =, own', 'id%20=%20x&Rows%20=%2050', 'id=x&rows=50'),
        array('a switch', 'id=x&search=a%20&%20noheader', 'id=x&search=a&noheader'), array('a switch, off', 'id=x%20&%20Cards%20=%200', 'id=x&cards=0'), array('cards is a word here', 'id=x&search=Grants%20&%20cards', 'id=x&search=Grants%20%26%20cards'),
        array('a filter, then an own name', 'id=x&search=Open%20&%20rows%20=%2010', 'id=x&search=Open&rows=10'), array('a filter, then an own name, +', 'id=x&search=Open+&+sort+=+A', 'id=x&search=Open&sort=A'),
        array('a column of that name', 'id=x&search=A%20&%20SORT%20=%202', 'id=x&search=A%20%26%20SORT%20=%202'),
        array('a filter, a longer name', 'id=x&search=A%20&%20ROWS_X%20=%202', 'id=x&search=A%20%26%20ROWS_X%20=%202'),
        array('a filter, a switch, more', 'id=x&search=Open%20&%20noheader%20&%20rows=10', 'id=x&search=Open&noheader&rows=10'), array('a switch +', 'id=x&search=Open+&+noheader+&rows=10', 'id=x&search=Open&noheader&rows=10'),
        array('R &amp; D', 'id=x&search=R%20&amp;%20D', 'id=x&search=R%20%26%20D'), array('R &amp; D, then more', 'id=x&dept=R+&amp;+D&amp;rows=50', 'id=x&dept=R+%26+D&rows=50'), array('R &amp;amp; D', 'id=x&dept=R%20&amp;amp%3B%20D', 'id=x&dept=R%20%26%20D'),
        array('by hand, amp', 'id=x%20&amp;%20rows=50', 'id=x&rows=50'), array('a token, amp', 'json=1&id=x%20&amp;%20token=pnbt_1', null), array('only amp', 'id=x%20&amp;&rows=50', 'id=x&amp;&rows=50'),
        array('a word after the id', 'id=x%20&%20D', 'id=x&D'), array('own values', 'id=%20x%20&rows=50%20&theme=+ember&cards=1%20', 'id=x&rows=50&theme=ember&cards=1'),
        array("a value's own spaces", 'id=x&dept=Physics%20&rows=50&search=%20a%20&sort=A%20&fstitle=a%20b%20', null), array('nothing between', 'id=x&a=1%20&%20&%20b=2', 'id=x&a=1&b=2'),
        array('a letter outside ASCII', 'id=x&a=1%20&%20pr%C3%A9nom=2', 'id=x&a=1&pr%C3%A9nom=2'), array('a list by hand', 'id=x&c[]=A%20&%20c[]=B', 'id=x&c[]=A&c[]=B'), array('a no-break space', 'id=x%C2%A0&%C2%A0rows=50', 'id=x&rows=50'),
        array('view and state keep their ends', 'view=ab+&state=cd+&rows=5', null), array('a token after a space', 'json=1&id=x&q=a%20&%20token=pnbt_1', 'json=1&id=x&q=a&%20token=pnbt_1'),
        array('a call by hand', 'json=1&id=x%20&%20from_date=1&q=R%20&%20D&limit=5%20', 'json=1&id=x&from_date=1&q=R%20%26%20D&limit=5%20'),
        array('scheduler', 'id=x&openScheduler=1&schedTaskId=7', null), array('scheduler case', 'id=x&openscheduler=1&SCHEDTASKID=7', 'id=x&openScheduler=1&schedTaskId=7'),
        // the switches, in the words their readers know
        array('noheader on', 'id=x&noheader', null), array('noheader on 1', 'id=x&noheader=1', null), array('noheader off', 'id=x&noheader=false&rows=50', 'id=x&rows=50'),
        array('noadm off', 'id=x&noadm=0', 'id=x'), array('noadm on', 'id=x&noadm', null), array('console off', 'id=x&console=off', 'id=x&console=0'), array('console 0', 'id=x&console=0', null),
        array('embed on', 'id=x&embed=true&eview=table', 'id=x&embed=1&eview=table'), array('embed off', 'id=x&embed=no', 'id=x'), array('embed bare', 'id=x&embed', 'id=x&embed=1'),
        array('cards on', 'id=x&cards=On', 'id=x&cards=1'), array('cards bare', 'id=x&cards', 'id=x&cards=1'), array('cards off', 'id=x&cards=off', 'id=x&cards=0'),
        array('fullscreen 1', 'id=x&fullscreen=1', 'id=x&fullscreen=true'), array('fullscreen bare', 'id=x&fullscreen', null), array('rowlimit off', 'id=x&rowlimit=OFF', 'id=x&rowlimit=false'),
        array('kiosk', 'id=x&kiosk=yes', 'id=x&kiosk=1'), array('journal', 'id=x&journal=on', 'id=x&journal=1'),
        array('calc off', 'id=x&calc=NO', 'id=x&calc=off'), array('calc on', 'id=x&calc=on', 'id=x'), array('calc columns', 'id=x&calc=A|number|{B}*2&calc=C|text|{D}', null),
        array('unknown word', 'id=x&cards=maybe&rowheight=perhaps', null),
        // twice: the first, as the browser always read it
        array('twice', 'id=x&rows=50&rows=100', 'id=x&rows=50', array(array('rows', '50', '100'))), array('twice, the same', 'id=x&rows=50&ROWS=50', 'id=x&rows=50'),
        array('twice id', 'id=x&id=y&rows=50', 'id=x&rows=50', array(array('id', 'x', 'y'))),
        array('shade twice', 'id=x&shade=A|bar&Shade=B|scale', 'id=x&shade=A|bar&shade=B|scale'),
        array('switch twice', 'id=x&noheader=0&noheader=1', 'id=x', array(array('noheader', '0', '1'))),
        // a script's token and its call
        array('token', 'id=x&Token=ABC&amp;token=DEF', null),
        array('json names only', 'JSON=1&ID=x&Limit=5&limit=6&noadm=0&noheader=false', 'json=1&id=x&limit=5&limit=6&noadm=0&noheader=false'),
        array('json=0 is a page', 'json=0&id=x&rows=1&rows=2', 'json=0&id=x&rows=1', array(array('rows', '1', '2'))),
    );
    foreach ($cases as $c) {
        $r = penumbraLinkPutRight($c[1]);
        same('put right: ' . $c[0], $r['qs'], $c[2] === null ? $c[1] : $c[2]);
        same('twice: ' . $c[0], $r['twice'], isset($c[3]) ? $c[3] : array());
        same('again: ' . $c[0], penumbraLinkPutRight($r['qs'])['qs'], $r['qs']);   // nothing left to do
    }
    // the request, and the page's first script
    $r = call('ID=x&amp;rows=50&noadm=0&q=a%20b', 'penumbraLinkRequest', array(), false);
    same('request: $_GET', isset($r['get']) ? $r['get'] : $r, array('id' => 'x', 'rows' => '50', 'q' => 'a b'));
    same('request: QUERY_STRING', isset($r['qs']) ? $r['qs'] : $r, 'id=x&rows=50&q=a%20b');
    $r = call('', 'penumbraLinkHead', array(), false);
    same('head: nothing to do', $r['out'], '');
    // (2026-12-08, linkfix3 #8) what stands behind a #: the page asks again with it. Which texts count is tried on the page (cases_two.py).
    $r = call('id=x&rows=50', 'penumbraLinkHead', array(), false);
    same('hash: one script, no address, no text at the end', array(substr_count($r['out'], '<script>'), strpos($r['out'], 'history.replaceState'), strpos($r['out'], 'if (true)') !== false), array(1, false, true));
    foreach (array('id=x&search=a' => true, 'id=x&from_date=' => true, 'id=x&sort=A' => true, 'id=x' => false, 'id=x&view=abc' => false, 'id=x&token=abc' => false, 'id=x&noheader' => false, 'id=x&from_date=1&' => false) as $q => $w) {
        $r = call($q, 'penumbraLinkHead', array(), false);
        same('hash: text at the end of ' . $q, strpos($r['out'], 'if (true)') === false && strpos($r['out'], 'table-view-container') !== false, $w);
    }
    $r = call('id=x&Rows=50&rows=75&q=%3C%2Fscript%3E%27"<b>', 'penumbraLinkHead', array(), false);
    ok('head: the address', strpos($r['out'], 'history.replaceState(history.state, \'\', location.pathname + "?id=x' . chr(92) . 'u0026rows=50' . chr(92) . 'u0026q=') !== false, $r['out']);
    ok('head: twice', strpos($r['out'], 'window.pnbLinkTwice = [["rows","50","75"]];') !== false, $r['out']);
    same('head: the hash before the address', strpos($r['out'], 'location.hash, q') < strpos($r['out'], 'history.replaceState') && strpos($r['out'], 'location.hash, q') !== false, true);
    same('head: one script', array(substr_count($r['out'], '<script>'), substr_count($r['out'], '</script>'), substr_count($r['out'], '<b>')), array(1, 1, 0));

    // ---- 2. one list of names, five readers ---------------------------------------------------------------------------------
    $own = array_keys(penumbraLinkOwnNames()); sort($own);
    $js = function ($f, $var) use ($APP) {
        $t = str_replace("\0", '', file_get_contents("$APP/js/$f"));
        if (!preg_match('/\b' . $var . '\s*=[^{]*\{(.*?)\}/s', $t, $m)) return array('not found');
        preg_match_all('/\b([a-z]+)\s*:\s*1\b/', preg_replace('~//[^\n]*~', '', $m[1]), $mm);
        $n = $mm[1]; sort($n); return $n;
    };
    same('names: penumbra_tiles.js', array_values(array_merge(array_diff($js('penumbra_tiles.js', 'URL_RESERVED'), $own), array_diff($own, $js('penumbra_tiles.js', 'URL_RESERVED')))), array());
    same('names: main.js', array_values(array_merge(array_diff($js('main.js', '_PNB_URL_RESERVED'), $own), array_diff($own, $js('main.js', '_PNB_URL_RESERVED')))), array());
    $r = call('', 'penumbraUrlReservedNames');
    $sl = isset($r['ret']) && is_array($r['ret']) ? array_keys($r['ret']) : array('not read');
    same('names: shared_logic.php', array_values(array_merge(array_diff($sl, $own), array_diff($own, $sl))), array());
    ok('names: submit_home_form.php reads the list', strpos(file_get_contents("$APP/submit_home_form.php"), '$vpReserved = penumbraLinkOwnNames();') !== false);
    // both pages put the address right before anything reads it
    foreach (array('index.php', 'dashboard.php') as $f) {
        $t = file_get_contents("$APP/$f");
        $a = strpos($t, 'penumbraLinkRequest()'); $b = strpos($t, "db_connection.php'"); $h = strpos($t, 'penumbraLinkHead()'); $s = strpos($t, '<script');
        ok($f . ': first', $a !== false && $b !== false && $a < $b && $h !== false && $h < $s, array($a, $b, $h, $s));
    }
}

// ---- 2b. (2026-12-08, linkfix3 #15) an ID that names no report -----------------------------------------------------------------------
if (function_exists('penumbraLinkNearId')) {
    $ids = array('int-col-mat', 'award-summary', 'rpt', 'rpt-dev', '6g45', 'vbe7h1f9', 'REDTC');
    foreach (array(array('award-sumary', 'award-summary'), array('Award_Summary.', 'award-summary'), array('INT-COL-MAT', 'int-col-mat'), array('intcolmat)', 'int-col-mat'), array('redtc', 'REDTC'), array('rptt', 'rpt'),
                   array('rp', null), array('rqt', null), array('6g46', '6g45'), array('7h45', null), array('budget', null), array('', null), array('---', null), array('rpt dev', 'rpt-dev')) as $c) {
        same('near: ' . $c[0], penumbraLinkNearId($c[0], $ids), $c[1]);
    }
    foreach (array('award-sumary' => null, 'Award_Summary.' => 'award-summary', 'rpt dev' => 'rpt-dev', 'rptt' => null) as $c => $w) same('near, the same only: ' . $c, penumbraLinkNearId($c, $ids, true), $w);
} else ok('near', false, 'no penumbraLinkNearId');
class FakeSt { public $r; function __construct($r) { $this->r = $r; } function fetchAll($m = null) { return $this->r; } }
class FakeAud {      // the reports this person has opened, by the audit
    public $db, $sql, $r = array(); function __construct($db, $sql) { $this->db = $db; $this->sql = $sql; }
    function execute($a) { $this->r = (strpos($this->sql, "ACTION = 'OPEN'") && isset($this->db->opened[$a[':usr']])) ? $this->db->opened[$a[':usr']] : array(); }
    function fetchAll($m = null) { return array_map(function ($id) { return array('REPORT_ID' => (string)$id); }, $this->r); }
}
class FakeDb {
    public $down = '', $opened = array('reader' => array(1, 2, 3, 4), 'granted' => array(5));
    function prepare($sql) {
        if ($this->down !== '' && strpos($sql, $this->down) !== false) throw new Exception('ORA-00942');
        return new FakeAud($this, $sql);
    }
    function query($sql) {
        if ($this->down !== '' && strpos($sql, $this->down) !== false) throw new Exception('ORA-00942');
        $row = function ($id, $sid, $own, $auth) { return array('ID' => $id, 'SHORT_ID' => $sid, 'TITLE' => 'Title of ' . $sid, 'OWNER_ID' => $own, 'AUTHORIZED' => $auth); };
        return new FakeSt(strpos($sql, 'PENUMBRA_DASHBOARDS') ? array($row(0, 'dash-m3kp', 'BOSS', 'public'), $row(0, 'dash-own', 'BOSS', 'adminonly'))
            : array($row(1, 'award-summary', 'BOSS', 'public'), $row(2, 'award-summaries', 'BOSS', 'adminonly'), $row(3, 'new-name', 'BOSS', 'public'), $row(4, 'secret', 'BOSS', 'adminonly'), $row(5, 'granted-one', 'BOSS', 'adminonly')));
    }
}
function queryViaOci8($sql) {
    return array(array('REPORT_ID' => 4, 'WAS' => '{"short_id":"old-secret"}'), array('REPORT_ID' => 3, 'WAS' => '{"short_id":"old-name"}'), array('REPORT_ID' => 99, 'WAS' => '{"short_id":"deleted-since"}'), array('REPORT_ID' => 3, 'WAS' => 'no json'));
}
function penumbraIsReportOwner($o, $u) { return $u !== '' && strcasecmp(trim((string)$o), trim((string)$u)) === 0; }
function penumbraReportGrantMatches($g, $sid) { return is_array($g) && isset($g['reports']) && in_array($sid, $g['reports'], true); }
if (preg_match('/    function penumbraAuthListIsPublic\(.*?\n    \}/s', str_replace(chr(13), '', file_get_contents("$APP/db_connection.php")), $m)) eval($m[0]);   // the app's own
require_once "$APP/report_auth.php";
if (function_exists('penumbraReportInstead')) {
    $db = new FakeDb();
    $ask = function ($id, $user = 'reader', $admin = false, $grants = array()) use ($db) {
        $r = penumbraReportInstead($db, $id, $user, '', $admin, $grants);
        return $r === null ? null : array($r['kind'], $r['id'], $r['why']);
    };
    same('instead: a typo', $ask('award-sumary'), array('report', 'award-summary', 'near'));
    same('instead: its title', penumbraReportInstead($db, 'award-sumary', 'reader', '', false, array())['title'], 'Title of award-summary');
    same('instead: nearer, but not for this reader', $ask('award-sumaries'), null);
    same('instead: ...for its owner', $ask('award-sumaries', 'boss'), array('report', 'award-summaries', 'near'));
    same('instead: ...for an administrator', $ask('award-sumaries', 'x', true), array('report', 'award-summaries', 'near'));
    same('instead: ...with a grant', $ask('granted-on', 'granted', false, array('reports' => array('granted-one'))), array('report', 'granted-one', 'near'));
    // the owner's standing rule (penumbra_discovery.php): made-up IDs find nothing a person does not know
    same('instead: a typo, never opened', $ask('award-sumary', 'new'), null);
    same('instead: ...with a grant, never opened', $ask('granted-on', 'reader', false, array('reports' => array('granted-one'))), null);
    same('instead: the ID itself, other signs, never opened', $ask('Award_Summary.', 'new'), array('report', 'award-summary', 'near'));
    same('instead: ...but not for this reader', $ask('Award Summaries', 'new'), null);
    same('instead: opened, but not open to them any more', $ask('award-sumaries', 'reader'), null);
    $db->down = 'PENUMBRA_AUDIT'; same('instead: no audit', array($ask('award-sumary'), $ask('award-sumaries', 'boss'), $ask('award-sumary', 'x', true)), array(null, array('report', 'award-summaries', 'near'), array('report', 'award-summary', 'near'))); $db->down = '';
    same('instead: renamed', $ask('OLD-name'), array('report', 'new-name', 'renamed'));
    same('instead: renamed, not for this reader', $ask('old-secret'), null);
    same('instead: renamed, deleted since', $ask('deleted-since'), null);
    same('instead: a dashboard', $ask('Dash-M3KP'), array('dashboard', 'dash-m3kp', 'same'));
    same('instead: a dashboard, not for this reader', $ask('dash-own'), null);
    same('instead: nothing near', $ask('zzz-unknown'), null);
    same('instead: no ID', $ask('  '), null);
    $db->down = 'PENUMBRA_DASHBOARDS'; same('instead: no dashboards here', $ask('award-sumary'), array('report', 'award-summary', 'near'));
    $db->down = 'PENUMBRA_REPORTS'; same('instead: the database is down', $ask('award-sumary'), null);
} else ok('instead', false, 'no penumbraReportInstead');

// ---- 2c. (2026-12-08, linkfix3 #12) what a dashboard's reports ask for ------------------------------------------------------------------------
$asks = function ($reports, $tiles, $more = array()) use ($APP) {
    $p = proc_open(array(PHP_BINARY, '-n', __FILE__, $APP, '--asks', base64_encode(json_encode(array('reports' => $reports, 'tiles' => $tiles) + $more))), array(1 => array('pipe', 'w'), 2 => array('pipe', 'w')), $pipes);
    $o = stream_get_contents($pipes[1]) . stream_get_contents($pipes[2]); proc_close($p);
    $j = json_decode($o, true); return is_array($j) ? $j : $o;
};
$q = function ($sql, $code = '', $sub = '') { return array('state' => array('query' => $sql, 'reportSnippet' => $code, 'reportSubtitle' => $sub)); };
$t = function ($id, $type = 'stat') { return array('type' => $type, 'report' => $id); };
$one = $q("select * from t where a = [PROMPT; name=fy; type=text] and b in ([PROMPT;type=multi-select;name=Colleges]) and c = [PROMPT; name=kind; type=multi-select; min=1; options=A,B] and d = [PROMPT;name=memo;type=textarea] and e = [PROMPT;name=pick;type=select;options=All:,B] and f = [PROMPT; hidden; name=h1; forcedefault=3]"
    . " and g = [PROMPT; name=limit; type=text] and h = [PROMPT; type=text; message=no name] and i = [PROMPT; name=fy; type=text]");
$want = array(array('n' => 'fy', 't' => 'text'), array('n' => 'Colleges', 'l' => 1, 'b' => 1, 't' => 'multi-select'), array('n' => 'kind', 'l' => 1, 't' => 'multi-select', 'o' => 'A,B'), array('n' => 'memo', 'b' => 1, 't' => 'textarea'), array('n' => 'pick', 'b' => 1, 't' => 'select', 'o' => 'All:,B'), array('n' => 'h1', 'h' => 1));
same('asks: the questions', $asks(array('one' => $one), array($t('one'), $t('one'), array('type' => 'note'), $t(''))), array('one' => $want));
same('asks: custom code', $asks(array('c' => $q('select 1 from dual', "[PROMPT; name=who; type=text] data(dept) data(\"a b\", 1) new URLSearchParams(location.search).get('x-y') has(z) data(search) data(" . str_repeat('w', 70) . ")", 'Of data(unit)')), array($t('c', 'embed'))),
    array('c' => array(array('n' => 'who', 'c' => 1, 't' => 'text'), array('n' => 'dept', 'h' => 1, 'c' => 1), array('n' => 'a b', 'h' => 1, 'c' => 1), array('n' => 'x-y', 'h' => 1, 'c' => 1), array('n' => 'z', 'h' => 1, 'c' => 1), array('n' => 'unit', 'h' => 1, 'c' => 1))));
$shut = array('shut' => $q('select [PROMPT; name=secret; type=text] from dual') + array('auth' => 'adminonly', 'owner' => 'BOSS'));
same('asks: not for this reader', $asks($shut, array($t('shut'))), array('shut' => null));
same('asks: ...for its owner', $asks($shut, array($t('shut')), array('user' => 'boss')), array('shut' => array(array('n' => 'secret', 't' => 'text'))));
same('asks: ...for an administrator', $asks($shut, array($t('shut')), array('admin' => true)), array('shut' => array(array('n' => 'secret', 't' => 'text'))));
same('asks: ...with a grant', $asks($shut, array($t('shut')), array('grants' => array('reports' => array('shut')))), array('shut' => array(array('n' => 'secret', 't' => 'text'))));
// (2026-12-18, dashplus) what a Controls tile's question box needs: the kind, as the page reads it; the fixed choices; where a list comes from. Each up to 2000 characters
$long = str_repeat('A,', 999) . 'BB';
same('asks: for a question box', $asks(array('k' => $q("select [PROMPT; name=dept; type=Select; autofill=T.DEPT] from t where a = [PROMPT; name=cap; type=select; options=$long; autofill=$long] and b = [PROMPT; name=over; type=select; options={$long}B; autofill={$long}B] and c = [PROMPT; name=bare; type=; options=; autofill=]")), array($t('k'))),
    array('k' => array(array('n' => 'dept', 't' => 'select', 'af' => 'T.DEPT'), array('n' => 'cap', 't' => 'select', 'o' => $long, 'af' => $long), array('n' => 'over', 't' => 'select'), array('n' => 'bare'))));
same('asks: gone, encrypted, unreadable', $asks(array('enc' => array('state' => array('encrypted' => true, 'data' => 'x')), 'odd' => array('state' => 'no json'), 'none' => $q('select 1 from dual')), array($t('gone'), $t('enc'), $t('odd'), $t('none'), $t(12))),
    array('gone' => null, 'enc' => null, 'odd' => null, 'none' => array(), '12' => null));
same('asks: the database is down', $asks(array('one' => array('state' => 'down')), array($t('one'))), array('threw' => 'ORA-03113'));
same('asks: no tiles', $asks(array('one' => $one), array()), array());
// a name nobody answers a question with: the dashboard and the report page go by the same two patterns
$js = array(file_get_contents("$APP/js/main.js"), file_get_contents("$APP/js/penumbra_dashboard.js"));
foreach (array('QUIET', 'STAMP') as $w) {
    $pat = array();
    foreach ($js as $i => $s) $pat[] = preg_match('/var ' . ($i ? '' : '_PNB_') . 'LINK_' . $w . ' = ([^\r\n]+)/', $s, $m) ? trim($m[1]) : $i;
    same('quiet names: ' . $w, $pat[0], $pat[1]);
}

// ---- 3. the API: labels, repeated names ------------------------------------------------------------------------------------
$opt = 'PROMPT;name=c;type=select;options=Sciences:11,Design:12,"R &amp; D":14,All:,11:99';
$sel = array('name' => 'c', 'type' => 'select'); $mul = array('name' => 'c', 'type' => 'multi-select');
$piece = array('name' => 'b', 'type' => 'boolean', 'yes' => "Active: AND st='A'", 'no' => 'All: AND 1=1');   // noquote: spliced as it is, straight after the word before it
$answers = array(
    array('value', $opt, $sel, '12', '12'), array('label', $opt, $sel, 'Sciences', '11'), array('label, any case', $opt, $sel, ' sciENces ', '11'),
    array('value before label', $opt, $sel, '11', '11'), array('entity', $opt, $sel, 'R & D', '14'), array('label of nothing', $opt, $sel, 'all', ''),
    array('list', $opt, $mul, 'Design,11', '12,11'), array('autofill takes anything', $opt, $sel + array('autofill' => 'T.C'), 'Physics', 'Physics'),
    array('text takes anything', '', array('name' => 't', 'type' => 'text'), 'Sciences', 'Sciences'),
    array('yes/no: value', '', array('name' => 'b', 'type' => 'boolean', 'yes' => 'Active:A', 'no' => 'Closed:C'), 'c', 'C'),
    array('yes/no: label', '', array('name' => 'b', 'type' => 'boolean', 'yes' => 'Active:A', 'no' => 'Closed:C'), 'active', 'A'),
    array('yes/no: words only for 1 and 0', '', array('name' => 'b', 'type' => 'boolean', 'yes' => 'Active:A', 'no' => 'Closed:C'), 'yes', 'yes'),
    array('yes/no: words', '', array('name' => 'b', 'type' => 'boolean'), 'True', '1'), array('yes/no: off', '', array('name' => 'b', 'type' => 'boolean'), 'off', '0'),
    array('yes/no: 1 with labels', '', array('name' => 'b', 'type' => 'boolean', 'yes' => 'Include:1', 'no' => 'Leave out:0'), 'leave OUT', '0'),
    array('yes/no: neither', '', array('name' => 'b', 'type' => 'boolean'), 'maybe', 'maybe'),
    array('yes/no: its space', '', $piece, " AND st='A'", " AND st='A'"), array('yes/no: its space, by label', '', $piece, 'active', " AND st='A'"),
    array('yes/no: as given', '', $piece, "AND 1=1", "AND 1=1"),
);
foreach ($answers as $a) { $r = call('json=1', 'penumbraApiOptionAnswer', array($a[1], $a[2], $a[3])); same('API answer: ' . $a[0], array_key_exists('ret', $r) ? $r['ret'] : $r, $a[4]); }
// (2026-12-08, linkfix3 #4) a choice with a comma in it, and a list from the database with choices of its own beside it
$com = 'PROMPT;name=u;type=multi-select;options="Food, Bioprocessing":FB,Design:D,"Parks, Recreation, Tourism":PRT,"x,y":Z';
$own = 'PROMPT;name=d;type=multi-select;autofill=ORG.DEPT;options=All:%,None:-'; $db = array('name' => 'd', 'type' => 'multi-select', 'autofill' => 'ORG.DEPT');
$two = array(
    array('comma in a choice', $com, $mul, 'Food, Bioprocessing,Design', 'FB,D'), array('comma in a choice, any case, last', $com, $mul, 'design,parks, recreation, tourism', 'D,PRT'),
    array('comma in a choice, without its space', $com, $mul, 'x,y,D', 'Z,D'), array('one choice of a single list', $com, $sel, 'food, bioprocessing', 'FB'),
    array('own choice beside a database list', $own, $db, 'all', '%'), array('own choice by value', $own, $db, '%', '%'), array('the database\'s as written', $own, $db, 'Physics,none', 'Physics,-'),
    array('own choice, single', $own, array('type' => 'select') + $db, 'All', '%'), array('the database\'s, single, with a comma', $own, array('type' => 'select') + $db, 'Design, College of', 'Design, College of'),
);
foreach ($two as $a) { $r = call('json=1', 'penumbraApiOptionAnswer', array($a[1], $a[2], $a[3])); same('API answer: ' . $a[0], array_key_exists('ret', $r) ? $r['ret'] : $r, $a[4]); }
// ...a value with an & or a comma in it: what the SQL gets once it is read again. Two choices next to one that is both. A blank choice beside a database list
$amp = 'PROMPT;name=u;type=multi-select;options=\'Food, Bioprocessing\',Arts & Sciences,Design,"R;D":\'a;b\'';
$bot = 'PROMPT;name=u;type=multi-select;options=Arts,Sciences,"Arts, Sciences",Design,"Design, Arts":DA';
$all = 'PROMPT;name=d;type=multi-select;autofill=ORG.DEPT;options=All:';
foreach (array(
    array('an & in a value', $amp, $mul, 'Arts & Sciences,Design', array('Arts & Sciences', 'Design')), array('a comma in a value', $amp, $mul, 'Food, Bioprocessing,Design', array('Food, Bioprocessing', 'Design')),
    array('both', $amp, $mul, 'Food&#44; Bioprocessing,Arts &amp; Sciences', array('Food, Bioprocessing', 'Arts & Sciences')),
    array('the database\'s, with an &', $own, $db, 'Physics,Arts & Sciences', array('Physics', 'Arts & Sciences')), array('the database\'s, with a comma', $own, $db, 'Smith&#44; John,Doe', array('Smith, John', 'Doe')),
    array('two choices stay two', $bot, $mul, 'Arts,Sciences', array('Arts', 'Sciences')), array('two choices, with a space', $bot, $mul, 'Arts, Sciences', array('Arts', 'Sciences')),
    array('the one that is both', $bot, $mul, 'Arts&#44; Sciences,Design', array('Arts, Sciences', 'Design')), array('one of them is none', $com, $mul, 'Design,Food, Bioprocessing', array('D', 'FB')),
) as $a) { $r = call('json=1', 'penumbraApiOptionAnswer', array($a[1], $a[2], $a[3])); if (isset($r['ret'])) $r = call('', 'penumbraMultiValueList', array($r['ret'], true)); same('API list answer: ' . $a[0], isset($r['ret']) ? $r['ret'] : $r, $a[4]); }
foreach (array(array('a blank choice by its label', $all, array('type' => 'select') + $db, 'All', ''), array('a blank choice by its label, any case, a list', $all, $db, 'all', ''), array('the database\'s beside it', $all, $db, 'Physics', 'Physics')) as $a) {
    $r = call('json=1', 'penumbraApiOptionAnswer', array($a[1], $a[2], $a[3])); same('API answer: ' . $a[0], array_key_exists('ret', $r) ? $r['ret'] : $r, $a[4]);
}
$r = call('json=1', 'penumbraApiOptionAnswer', array($own, $db, 'all'), true, array('d' => 'all')); same('API answer: a page\'s own pick from the database', $r['ret'], 'all');
$r = call('json=1', 'penumbraApiOptionAnswer', array($com, $mul, 'Geology')); same('API answer: none of the choices', isset($r['error_code']) ? $r['error_code'] : $r, 'bad_prompt_value');
// (linkfix3 #13) name= with nothing behind it is no answer where the report has one of its own, except where the question's own box takes one.
// Without one of its own it is: a script's way to say "a blank", and what a dashboard tile sends for a question its maker left empty
$df = array('default' => 'x'); $fd = array('forcedefault' => '01-JUL-24');
$giv = array(
    array('text', '', array('type' => 'text') + $df, '', null), array('text, spaces', '', array('type' => 'text') + $df, '  ', null), array('date', '', array('type' => 'date') + $fd, '', null), array('no type', '', $df, '', null),
    array('select', $com, array('type' => 'select') + $df, '', null), array('select with a blank choice', $opt, array('type' => 'select') + $df, '', ''), array('multi-select', $com, array('type' => 'multi-select') + $df, '', ''),
    array('multi-select, min=1', $com, array('type' => 'multi-select', 'min' => '1') + $df, '', null), array('multi-select, min=1, blank choice', $opt, array('type' => 'Multi-Select', 'min' => '1') + $df, '', ''),
    array('long text', '', array('type' => 'textarea') + $df, '', ''), array('yes / no', '', array('type' => 'boolean') + $df, '', null), array('given', '', array('type' => 'text') + $df, '0', '0'), array('not given', '', array('type' => 'textarea') + $df, null, null),
    array('a text of no answer of its own', '', array('type' => 'text'), '', ''), array('a date of none', '', array('type' => 'date'), '', ''), array('a list of none', $com, array('type' => 'select'), '', ''), array('no type, none', '', array(), ' ', ' '),
);
if (is_callable('penumbraApiGivenAnswer') || strpos(file_get_contents("$APP/penumbra_api.php"), 'function penumbraApiGivenAnswer') !== false) {
    foreach ($giv as $a) { $r = call('json=1', 'penumbraApiGivenAnswer', array($a[3], $a[1], $a[2])); same('API empty: ' . $a[0], array_key_exists('ret', $r) ? $r['ret'] : $r, $a[4]); }
    $r = call('json=1', 'penumbraApiGivenAnswer', array('', '', array('type' => 'text')), true, array('x' => '')); same('API empty: the page\'s own answer stays', $r['ret'], '');
    // both passes of a saved report's run ask it
    ok('API empty: asked by both passes', substr_count(file_get_contents("$APP/penumbra_saved_sql.php"), 'penumbraApiGivenAnswer(') >= 2);
} else ok('API empty', false, 'no penumbraApiGivenAnswer');
$SQL = 'select * from t where a in ([PROMPT;name=colleges;type=multi-select;options=A,B,C]) and x = [PROMPT;name=x;type=text] and y = [PROMPT;name=y;type=select;options=1,2]';
$reps = array(
    array('form list', 'json=1&colleges=A&colleges=B', 'A,B'), array('repeats and empties left out', 'json=1&colleges=A&colleges=&colleges=B&colleges=A', 'A,B'),
    array('one copy as written', 'json=1&colleges=A,B', 'A,B'), array('a list and a copy', 'json=1&colleges=A,B&colleges=C', 'A,B,C'), array('brackets', 'json=1&colleges[]=A&colleges[]=B,x', 'A,B&#44;x'),
    array('both forms', 'json=1&colleges=A&colleges[]=B', 'A,B'), array('all empty', 'json=1&colleges=&colleges=', ''), array('none', 'json=1', null),
);
foreach ($reps as $a) { $r = call($a[1], 'penumbraApiPromptAnswer', array('colleges', 'multi-select')); same('API list: ' . $a[0], array_key_exists('ret', $r) ? $r['ret'] : $r, $a[2]); }
$r = call('json=1&x=1&x=2', 'penumbraApiPromptAnswer', array('x', 'text')); same('API single: the first', $r['ret'], '1');
$r = call('json=1&x=1&x=2', 'penumbraApiPromptAnswer', array('x')); same('API single: no type given', $r['ret'], '1');
$r = call('json=1&colleges=A&colleges=B', 'penumbraApiPromptAnswer', array('colleges', 'multi-select'), true, array('colleges' => 'C')); same("API list: the page's own answer first", $r['ret'], 'C');
$u = function ($qs) use ($SQL) { $r = call($qs, 'penumbraApiUnknownParams', array($SQL)); return isset($r['ret']['repeated']) ? $r['ret'] : array('repeated' => $r); };
same('API repeated: named', $u('json=1&id=r&x=1&x=2&colleges=A&colleges=B')['repeated'], array('x'));
same('API repeated: the same twice', $u('json=1&id=r&x=1&x=1')['repeated'], array());
same('API ignored: as before', $u('json=1&id=r&zz=1&rows=5')['ignored'], array('zz', 'rows'));

// (2026-12-08, linkfix3 #1) a date as the API reads it: an address's that is none, or two, is refused; the report's own default, and what a page has checked, is read as ever
$D = "SELECT 1 FROM T WHERE D >= [PROMPT;name=d;type=date%s]"; $y = date('Y');
foreach (array(
    array('month first', 'd=07-01-2025', '', "'01-JUL-2025'"), array('a month', 'd=JUL-25', '', "'01-JUL-2025'"), array('no such month', 'd=13-07-2025', '', 'bad_prompt_value'), array('two dates', 'd=JUN-30', '', 'bad_prompt_value'),
    array('two dates, with a default', 'd=JUN-30', ';default=01-JUL-24', 'bad_prompt_value'),
    array("the report's default", '', ';default=31-12-2025', "'31-DEC-2025'"), array("the report's forced one", '', ';forcedefault=31-12-2025', "'31-DEC-2025'"), array("the report's, without a year", '', ';default=June 30', "'30-JUN-$y'"),
    array("a page's run, its default", null, ';default=31-12-2025', "'31-DEC-2025'", array('d' => '31-12-2025')),
) as $a) {
    $r = call('json=1' . ($a[1] ? '&' . $a[1] : ''), 'saved_sql', array(sprintf($D, $a[2])), true, isset($a[4]) ? $a[4] : null);
    $o = isset($r['ret']) ? $r['ret'] : (isset($r['error_code']) ? $r['error_code'] : json_encode($r));
    if (is_string($o) && preg_match("/>= ('[^']*')/", $o, $m)) $o = preg_replace_callback("/-(\d\d)'$/", function ($x) { return '-20' . $x[1] . "'"; }, strtoupper($m[1]));
    same('API date: ' . $a[0], $o, $a[3]);
}

// ---- 4. dates ----------------------------------------------------------------------------------------------------------------
$dates = array(array('2023-07-01', 'oracle', 'date', '01-JUL-2023'), array('2023-07-01', 'oracle', 'text', '2023-07-01'), array('2023-07-01', 'mssql', 'date', '2023-07-01'),
    array('2023-02-30', 'oracle', 'date', '2023-02-30'), array('01-JUL-23', 'oracle', 'date', '01-JUL-23'), array('0023-07-01', 'oracle', 'date', '0023-07-01'));
foreach ($dates as $d) { $r = call('', 'resolveParamDateExpression', array($d[0], $d[1], $d[2])); same('date: ' . implode(' ', array_slice($d, 0, 3)), $r['ret'], $d[3]); }

// ---- 5. an earlier version's number (asof=): index.php's own lines, up to the one that asks the database ------------------------
$ix = file_get_contents("$APP/index.php");
$a = strpos($ix, '$pnbAsOfAsked = '); $b = ($a === false) ? false : strpos($ix, '} elseif ($pnbAsOfId > 0) {', $a);
ok('asof: its lines in index.php', $b !== false, 'not found');
if ($b !== false) {
    $asof = function ($get, $canEditLoadedReport = true, $pnbJsonApi = false) use ($ix, $a, $b) {
        $_GET = $get; $pnbAsOfError = null;
        eval(substr($ix, $a, $b - $a) . '}');
        return array($pnbAsOfId, $pnbAsOfError === null ? null : (strpos($pnbAsOfError, 'missing or damaged') ? 'damaged' : (strpos($pnbAsOfError, 'editors only') ? 'editors' : $pnbAsOfError)));
    };
    same('asof: a number', $asof(array('asof' => '11538')), array(11538, null));
    same('asof: with spaces', $asof(array('asof' => ' 11538 ')), array(11538, null));
    foreach (array('', '115x', '-5', '0', '12.5') as $v) same('asof: "' . $v . '"', $asof(array('asof' => $v)), array(0, 'damaged'));
    same('asof: a list', $asof(array('asof' => array('1'))), array(0, 'damaged'));
    same('asof: a reader', $asof(array('asof' => '11538'), false)[1], 'editors');
    same('asof: a reader, damaged', $asof(array('asof' => ''), false)[1], 'editors');
    same('asof: not asked', $asof(array('id' => 'x')), array(0, null));
    same('asof: the API has its own answer', $asof(array('asof' => ''), true, true)[1], null);
}

// ---- 5a. (2026-12-08, linkfix3 #4) a link's answer looked up by the hidden value behind a list: one of the report's own lookups, and nothing near it -----------
$RA = tempnam(sys_get_temp_dir(), 'pnblk');
file_put_contents($RA, preg_replace('/^\s*(?:require|include)(?:_once)?\b[^\n]*$/m', '', file_get_contents("$APP/report_auth.php")));
require_once $RA; @unlink($RA);
$lk = function ($autofill, $col, $val = '', $cond = '', $table = 'FAC', $kind = 'autofill') {
    return penumbraValueLookupReportCovers('select * from t where p = [PROMPT;name=who;type=text;message=Pick CONCAT SALARY;autofill=' . $autofill . ']', $table, array('kind' => $kind, 'texts' => array($col, $val, $cond)));
};
$AF = 'FAC.PI_NAME:UNIQUE_ID'; $EX = "FAC.CONCAT(LNAME, CONCAT(', ', FNAME)):UNIQUE_ID|ACTIVE = 'Y'";
$BY = "CONCAT(UNIQUE_ID, CONCAT(' ', PI_NAME))"; $BX = "CONCAT(UNIQUE_ID, CONCAT(' ', CONCAT(LNAME, CONCAT(', ', FNAME))))";
foreach (array(
    array('the list itself', true, $lk($AF, 'PI_NAME', 'UNIQUE_ID')), array('by its value', true, $lk($AF, $BY, 'UNIQUE_ID')), array('by its value, in any case', true, $lk($AF, strtolower($BY), 'unique_id')),
    array('an expression by its value', true, $lk($EX, $BX, 'UNIQUE_ID', "ACTIVE = 'Y'")), array('...without its condition', false, $lk($EX, $BX, 'UNIQUE_ID')), array('...with another', false, $lk($EX, $BX, 'UNIQUE_ID', "SALARY = 'Y'")),
    array('another column in it', false, $lk($AF, "CONCAT(SALARY, CONCAT(' ', PI_NAME))", 'UNIQUE_ID')), array('another column behind it', false, $lk($AF, "CONCAT(UNIQUE_ID, CONCAT(' ', SALARY))", 'UNIQUE_ID')),
    array('another value column', false, $lk($AF, $BY, 'SALARY')), array('no value column', false, $lk($AF, $BY)), array('more of the sort', false, $lk($AF, 'CONCAT(UNIQUE_ID, PI_NAME)', 'UNIQUE_ID')),
    array('a list without a hidden value', false, $lk('FAC.PI_NAME', "CONCAT(PI_NAME, CONCAT(' ', PI_NAME))", 'PI_NAME')), array('another table', false, $lk($AF, $BY, 'UNIQUE_ID', '', 'PAY')), array('a lookup of the editor', false, $lk($AF, $BY, 'UNIQUE_ID', '', 'FAC', 'distinct')),
) as $c) same('viewer lookup: ' . $c[0], $c[2], $c[1]);

// ---- 5b. (2026-12-08, linkfix3 #18) a scheduled mail's link: the questions the report asks now -------------------------------------------------
$SR = str_replace("\r\n", "\n", (string)@file_get_contents("$APP/schedule_runner.php"));
if (strpos($SR, 'function _sr_live_link_answers') !== false) {
    $mail = function ($sql, $answers, $code = '', $me = array()) { $r = call('', 'mail_answers', array($sql, $code, $answers, $me)); return array_key_exists('ret', $r) && empty($r['out']) ? $r['ret'] : $r; };
    $P = function ($s) { return 'select * from t where a = [PROMPT;' . $s . ']'; };
    $last = 'first day of last month..last day of last month';
    $Q = 'select * from t where a = [PROMPT;name=kind;type=select;options=A,B] and b = [PROMPT;name=more;type=text;resultif=kind:B]';
    $FY = (int)date('Y') + ((int)date('n') >= 7 ? 1 : 0);
    $TW = function ($how) { return 'select * from t where p = [PROMPT;name=per;type=select;options=month,year] and d >= [PROMPT;name=from;type=date;resultif=per:month;' . $how . '=first day of last month]'
        . ' and d >= [PROMPT;name=from;type=date;resultif=per:year;default=first day of last year]'; };
    foreach (array(
        // the mail of eirbprotsum: set up when the report asked for two dates, today it asks for one range
        array('an older version', $P('name=period;type=date-range;default=' . $last), array('from' => 'first day of last month', 'to' => 'last day of last month'), array('period' => $last)),
        array('a forced one', $P('name=fy;type=text;forcedefault=2027'), array('fy' => '2026'), array()),
        array('as it was written', $P('name=from;type=date'), array('from' => 'first day of last month'), array('from' => 'first day of last month')),
        array('a flag forces nothing here', $P('name=fy;type=text;default=2027;forcedefault'), array('fy' => '2026'), array('fy' => '2026')),
        array('not asked this time', $Q, array('kind' => 'A', 'more' => 'x'), array('kind' => 'A')),
        array('asked', $Q, array('kind' => 'B', 'more' => 'x'), array('kind' => 'B', 'more' => 'x')),
        array("the app's own name", $P('name=search;type=text') . ' and b = [PROMPT;name=dept;type=text]', array('search' => 'x', 'dept' => 'R & D'), array('dept' => 'R & D')),
        array('a list', $P('name=u;type=multi-select'), array('u' => array('Smith, John', 'Doe')), array('u' => 'Smith&#44; John,Doe')),
        array('a list in the custom code', 'select 1 from dual', array('u' => array('Smith, John', 'Doe')), array('u' => 'Smith&#44; John,Doe'), '[PROMPT;name=u;type=multi-select]'),
        array('a list as text', $P('name=u;type=multi-select'), array('u' => 'Smith&#44; John,Doe'), array('u' => 'Smith&#44; John,Doe')),
        array('blank', $P('name=dept;type=text'), array('dept' => ''), array()),
        array('blank, with a default', $P('name=dept;type=text;default=Physics'), array('dept' => ''), array('dept' => 'Physics')),
        array('blank and hidden, with a default', $P('hidden;name=dept;default=Physics'), array(), array()),
        array('hidden', $P('hidden;name=dept;default=Physics'), array('dept' => 'Math'), array('dept' => 'Math')),
        array('in two places', $P('name=dept;type=text') . ' or b = [PROMPT;name=dept;type=text]', array('dept' => 'Math'), array('dept' => 'Math')),
        array('the reader', $P('name=pi;type=text;default=me(lname)'), array('pi' => 'me(lname)'), array()),
        array("the reader, by the task's values", $P('name=pi;type=text;default=me(lname)'), array('pi' => 'me(lname)'), array('pi' => 'Lee'), '', array('lname' => 'Lee')),
        array('each recipient', $P('name=pi;type=text;default=me(lname)'), array('pi' => 'me(lname)'), array(), '', array('lname' => '{LNAME}')),
        array("a recipient's own", $P('name=college;type=text'), array('college' => '{OUC2D}'), array()),
        array('of the custom code', $P('name=kind;type=text'), array('kind' => 'A', 'who' => 'Lee', 'why' => 'x', 'dept' => 'old'), array('kind' => 'A', 'who' => 'Lee'), '[PROMPT;name=who;type=text] [PROMPT;name=kind;type=text] [PROMPT;name=why;type=text;resultif=kind:B]'),
        array('no questions', 'select 1 from dual', array('from' => '1'), array()), array('no answers', 'select 1 from dual', null, array()),
        // one name, asked one way or the other: the question whose case was met
        array('twice, the second asked', $TW('default'), array('per' => 'year'), array('per' => 'year', 'from' => 'first day of last year')), array('twice, the first asked', $TW('default'), array('per' => 'month'), array('per' => 'month', 'from' => 'first day of last month')),
        array('twice, the first forced and not asked', $TW('forcedefault'), array('per' => 'year', 'from' => '01-JAN-24'), array('per' => 'year', 'from' => '01-JAN-24')),
        // a list takes values: a phrase that is none of its choices goes as what the run made of it
        array('a phrase for a list', $P('name=FY;type=select;options=' . ($FY - 1) . ',' . $FY . ';default=this fiscal year'), array(), array('FY' => (string)$FY)),
        array('a phrase saved for a list', $P('name=FY;type=select;options=' . ($FY - 1) . ',' . $FY), array('FY' => 'last fiscal year'), array('FY' => (string)($FY - 1))),
        array('a phrase that is a choice', $P('name=from;type=select;options=Last month:first day of last month,Today:TODAY'), array('from' => 'first day of last month'), array('from' => 'first day of last month')),
        array('a phrase for a list of several', $P('name=FY;type=multi-select;options=' . ($FY - 1) . ',' . $FY . ';default=this fiscal year'), array(), array('FY' => (string)$FY)),
        array('a choice by its label', $P('name=c;type=select;options=Sciences:11,Design:12'), array('c' => 'Sciences'), array('c' => 'Sciences')),
        // too long for a web server: the report's own answers stay behind, the last ones first, the task's go along
        array('too long', $P('name=a1;type=text;default=' . str_repeat('x', 700)) . ' and b = [PROMPT;name=a2;type=text;default=' . str_repeat('y', 700) . '] and c = [PROMPT;name=a3;type=text;default=' . str_repeat('z', 700) . '] and d = [PROMPT;name=a4;type=text]', array('a4' => 'kept'),
            array('a1' => str_repeat('x', 700), 'a2' => str_repeat('y', 700), 'a4' => 'kept')),
        array("too long, all the task's", $P('name=a1;type=text') . ' and b = [PROMPT;name=a2;type=text;default=mine]', array('a1' => str_repeat('x', 1600)), array('a1' => str_repeat('x', 1600))),
    ) as $c) same('mail: ' . $c[0], $mail($c[1], $c[2], isset($c[4]) ? $c[4] : '', isset($c[5]) ? $c[5] : array()), $c[3]);
    // ...and as the send path puts it into the address
    $a = strpos($SR, "                // (2026-12-08, linkfix3 #18) The live link's answers and filter"); $b = strpos($SR, '                $reportTitle = isset($apiResult[', (int)$a);
    $r = call('', 'mail_path', array(substr($SR, (int)$a, $b - $a), array('query' => $P('name=period;type=date-range;default=' . $last) . ' and b = [PROMPT;name=dept;type=text]'), array('from' => 'x', 'dept' => 'R & D'), "FY = '2026'"));
    same('mail: the address', isset($r['ret']) ? $r['ret'] : $r, array('&period=' . rawurlencode($last) . '&dept=R%20%26%20D', "&period=" . rawurlencode($last) . '&dept=R%20%26%20D&search=FY%20%3D%20%272026%27'));
    ok('mail: nothing else writes it', preg_match_all('/\$liveReportQs(?:Base)?\s*\.?=/', $SR) === 5, preg_match_all('/\$liveReportQs(?:Base)?\s*\.?=/', $SR));
} else ok('mail', false, 'no _sr_live_link_answers');

// ---- 6. the help names them all ------------------------------------------------------------------------------------------------
$h = file_get_contents("$APP/help/topics/promptsHelpLightbox.php");
$a = strpos($h, '<h4 id="pr-reserved"');
preg_match_all('~<code>([a-zA-Z, ]+)</code>~', $a === false ? '' : preg_replace('~<code>name=</code>~', '', substr($h, $a)), $m);
$said = array_map('strtolower', preg_split('/,\s*/', implode(', ', $m[1])));
sort($said);
if ($have) { $own = array_keys(penumbraLinkOwnNames()); sort($own); same('help: the reserved names', $said, $own); }
else ok('help: the reserved names', false, 'no list to compare with');
$pf = file_get_contents("$APP/help/topics/powerFeaturesHelpLightbox.php");
foreach (array('fullscreen', 'rowheight', 'rows', 'deeplink', 'rowlimit', 'theme', 'fspages', 'fstheme', 'density', 'cards', 'cardsize', 'shade', 'calc', 'id', 'asof', 'view', 'snap', 'snapcmp', 'snapab',
    'livecmp', 'search', 'dsearch', 'sort', 'download', 'json=1', 'console=0', 'noadm', 'noheader', 'embed', 'journal=1', 'kiosk=1', 'debug=1', 'limit=N') as $n) ok('help: a row for ' . $n, strpos($pf, '<code>' . $n . '</code></td>') !== false);
$all = ''; foreach (glob("$APP/help/*/*.php") as $f) $all .= file_get_contents($f);
ok('help: ?state= is gone', strpos($all, '?state=') === false);

echo 'TOTAL pass=', $pass, ' fail=', $fail, "\n";
exit($fail ? 1 : 0);
