<?php
// links suite, server half (2026-12-07): php -n test_links.php APP_DIR
// penumbra_link.php as a file; shared_logic.php and penumbra_api.php with their require lines taken out (no database, no config).
// Functions that keep what they read once (penumbraApiRawParams, penumbraLinkRequest) run in a process of their own: --call JSON.
error_reporting(E_ALL); ini_set('display_errors', '1');
$APP = rtrim(str_replace('\\', '/', $argv[1]), '/');
$TMP = null;

function load_app($APP, $api) {
    if (is_file("$APP/penumbra_link.php")) require_once "$APP/penumbra_link.php";
    if (!$api) return;
    $s = preg_replace('/^\s*(?:require|include)(?:_once)?\b[^\n]*$/m', '', file_get_contents("$APP/shared_logic.php"));
    $t = tempnam(sys_get_temp_dir(), 'pnblk'); file_put_contents($t, $s);
    require $t; @unlink($t);
    require_once "$APP/penumbra_api.php";
}

if (isset($argv[2]) && $argv[2] === '--call') {
    $c = json_decode(base64_decode($argv[3]), true);
    $_SERVER['QUERY_STRING'] = $c['qs']; $_GET = array(); parse_str($c['qs'], $_GET);
    load_app($APP, !empty($c['api']));
    if (isset($c['page'])) $GLOBALS['pnbPageAnswers'] = $c['page'];
    ob_start();
    try { $r = call_user_func_array($c['fn'], $c['args']); } catch (Throwable $e) { $r = 'threw: ' . $e->getMessage(); }
    $o = ob_get_clean();
    echo json_encode(array('ret' => $r, 'out' => $o, 'get' => $_GET, 'qs' => $_SERVER['QUERY_STRING'], 'code' => http_response_code()));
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
        array('value with own name', 'id=x&q=Awards%20&%20Rows', null), array('value with own name +', 'id=x&q=Awards+&+Rows', null),
        array('brackets', 'id=x&rows[]=50&colleges[]=A&colleges[]=B', null),
        array('prompts twice', 'id=x&c=A&c=B', null),
        // the app's own names
        array('case', 'ID=x&Search=a%20B&ROWS=50&FullScreen=true', 'id=x&search=a%20B&rows=50&fullscreen=true'),
        array('amp', 'id=x&amp;rows=50&amp;Theme=amethyst', 'id=x&rows=50&theme=amethyst'),
        array('amp twice', 'id=x&amp;amp;rows=50', 'id=x&rows=50'), array('amp %3B', 'id=x&amp%3Brows=50&AMP%3browheight', 'id=x&rows=50&rowheight'),
        array('amp prompt', 'id=x&amp;from_date=01-JUL-25', 'id=x&from_date=01-JUL-25'),
        array('space before', 'id=x&%20rows=50&+theme=ember', 'id=x&rows=50&theme=ember'),
        array('spaces around &', 'id=x%20&%20rows=50', 'id=x%20&rows=50'),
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
    $r = call('id=x&rows=50', 'penumbraLinkHead', array(), false);
    same('head: nothing to do', $r['out'], '');
    $r = call('id=x&Rows=50&rows=75&q=%3C%2Fscript%3E%27"<b>', 'penumbraLinkHead', array(), false);
    ok('head: the address', strpos($r['out'], 'history.replaceState(history.state, \'\', location.pathname + "?id=x' . chr(92) . 'u0026rows=50' . chr(92) . 'u0026q=') !== false, $r['out']);
    ok('head: twice', strpos($r['out'], 'window.pnbLinkTwice = [["rows","50","75"]];') !== false, $r['out']);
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
