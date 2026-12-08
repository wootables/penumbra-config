<?php
/**
 * (emailtwo, 2026-12-06) A report's own <style> (its Custom Code's or its subtitle's) on the scheduled email's tiles: what it hides on
 * the page stays out, as in the browser's email of the same tiles (js/penumbra_cards.js pivotMailHtml). There is no page in the
 * scheduler, so the render worker is asked; here its two functions are stand-ins: a fixed answer, an outage, or Edge itself.
 * The runner is NEVER required: its functions come from the mirror, as in test_pvtiles.php.
 *   php test_tilestyle.php <mirror.php> <penumbra_cards_email.php, css/penumbra_cards.css beside it> <themes_config.php> <penumbra_search.php>
 *                          <penumbra_cards.js> <penumbra_render_client.php> <msedge.exe> <work folder>
 * Each check prints "  PASS|FAIL  <id>  <detail>".
 */
error_reporting(E_ALL);
$out = array();
function ok($id, $pass, $detail = '') { global $out; $out[] = sprintf("  %s  %-26s %s", $pass ? 'PASS' : 'FAIL', $id, $pass ? '' : str_replace("\n", ' ', is_string($detail) ? $detail : (string)json_encode($detail, JSON_INVALID_UTF8_SUBSTITUTE))); }
list(, $MIR, $INC, $THM, $SRCH, $CJS, $CLIENT, $EDGE, $WORK) = $argv + array_fill(0, 9, '');
$ERRS = array();
set_error_handler(function ($no, $msg, $file, $line) use (&$ERRS, $INC, $MIR) {
    if (!(error_reporting() & $no)) return true;   // an @ in the include: its card sheet may be missing (below)
    if (realpath($file) === realpath($INC) || realpath($file) === realpath($MIR)) $ERRS[] = basename($file) . ':' . $line . ' ' . $msg;
    return true;
});

// ---- the render worker's stand-ins -----------------------------------------------------------------------------------------
$W = array('alive' => true, 'how' => 'edge', 'asked' => 0, 'alives' => 0, 'page' => '', 'args' => null, 'log' => array());
function penumbra_vis_log($m) { global $W; $W['log'][] = $m; }
function penumbra_render_worker_alive($maxAgeSec = 90) { global $W; $W['alives']++; return $W['alive']; }
function edge($html, $w = 1400, $h = 900, $budget = 3000) {
    global $EDGE, $WORK;
    static $n = 0, $prof = 0; $n++;
    $f = str_replace(chr(92), '/', $WORK) . '/p' . $n; file_put_contents($f . '.html', $html);
    // Edge can hang on a busy machine (2026-12-07: one page held the suite for an hour and a half): 40 s a page, three tries, a fresh profile each
    for ($try = 0; $try < 3; $try++) {
        $p = proc_open('"' . $EDGE . '" --headless=new --disable-gpu --no-first-run --no-default-browser-check --disable-extensions --user-data-dir="' . $WORK . '/prof' . $prof . '" --window-size=' . $w . ',' . $h
            . ' --virtual-time-budget=' . $budget . ' --dump-dom "file:///' . $f . '.html"', array(0 => array('file', 'NUL', 'r'), 1 => array('file', $f . '.txt', 'w'), 2 => array('file', 'NUL', 'w')), $pipes, null, null, array('bypass_shell' => true));
        for ($t0 = microtime(true), $s = proc_get_status($p); $s['running'] && microtime(true) - $t0 < 40; $s = proc_get_status($p)) usleep(40000);
        if ($s['running']) shell_exec('taskkill /F /T /PID ' . (int)$s['pid'] . ' 2>NUL');
        proc_close($p);
        $d = $s['running'] ? '' : (string)@file_get_contents($f . '.txt');
        if ($d !== '') return $d;
        $prof++;
    }
    return '';
}
function penumbra_render_html_to_dom($html, $opts = array(), $timeoutSec = 45) {
    global $W;
    $W['asked']++; $W['page'] = $html; $W['args'] = array($opts, $timeoutSec);
    if ($W['how'] === 'edge') { $d = edge($html, $opts['width'], $opts['height'], $opts['budget']); return array('ok' => $d !== '', 'dom' => $d, 'error' => $d !== '' ? '' : 'no dom', 'ms' => 5, 'id' => 'x'); }
    if ($W['how'] === 'error') return array('ok' => false, 'dom' => '', 'error' => 'timed out after 75 s', 'ms' => 75000, 'id' => 'x');
    if ($W['how'] === 'nothing') return array('ok' => true, 'dom' => '<html><body></body></html>', 'error' => '', 'ms' => 5, 'id' => 'x');
    $a = is_callable($W['how']) ? call_user_func($W['how'], $html) : $W['how'];   // a fixed answer, in the page's own words
    return array('ok' => true, 'dom' => '<html><head></head><body>PNBTILES:' . base64_encode(json_encode($a)) . '</body></html>', 'error' => '', 'ms' => 5, 'id' => 'x');
}
/** what the worker's side remembers, gone; how it answers from now on */
function fresh($how = 'edge', $alive = true) {
    global $W;
    foreach (array('penumbra_cards_seen_memo', 'penumbra_cards_seen_rest', 'penumbra_vis_render_count', 'penumbra_vis_render_count_run') as $g) unset($GLOBALS[$g]);
    $W['alive'] = $alive; $W['how'] = $how; $W['asked'] = 0; $W['alives'] = 0; $W['page'] = ''; $W['args'] = null; $W['log'] = array();
}

require $MIR;
if (is_file($SRCH) && !function_exists('_search_decode_entities')) require $SRCH;
require_once $THM;
$theme_styles = function_exists('penumbra_build_theme_styles') ? penumbra_build_theme_styles() : array();
require $INC;
define('PENUMBRA_VIS_MAX_RENDERS', 25); define('PENUMBRA_VIS_MAX_RENDERS_RUN', 120); define('PENUMBRA_VIS_TIMEOUT_SEC', 66);   // penumbra_render_charts.php's (the wait: a number of this test's own)
if (!function_exists('penumbra_cards_page_style') || !function_exists('penumbra_cards_tiles_seen')) { ok('T-have', false, 'no penumbra_cards_page_style / penumbra_cards_tiles_seen in the include'); echo implode("\n", $out) . "\n"; exit; }

// ---- fixtures ------------------------------------------------------------------------------------------------------------
$SETUP = array('size' => 'standard');
$cfgOf = function ($css, $tiles = null, $sub = '') use ($SETUP) {
    return penumbra_cards_tiles_cfg(array('reportSnippet' => $css !== '' ? 'count() rows ' . '<style>' . $css . '</style>' : 'count() rows', 'reportSubtitle' => $sub,
        'viewOptions' => array('cards' => array('open' => 1, 'tiles' => $tiles === null ? $SETUP : $tiles))));
};
// a tile by hand: [title, pill, big, [[label, value], ...], total]
$tile = function ($title, $vals, $o = array()) {
    $f = array(); foreach ($vals as $i => $v) $f[] = is_array($v) ? array('label' => $v[0], 'html' => $v[1], 'css' => isset($v[2]) ? $v[2] : '') : array('label' => 'L' . ($i + 1), 'html' => $v, 'css' => '');
    return $o + array('title' => $title, 'sub' => '', 'pill' => null, 'big' => null, 'bar' => null, 'fields' => $f, 'total' => false);
};
// the worker's words for one tile: hidden 0/1 for [tile, parents, pill, big number, its label, bar, lines], then a line each
$says = function ($lines, $o = array()) { return array(isset($o[0]) ? $o[0] : 0, isset($o[1]) ? $o[1] : 0, isset($o[2]) ? $o[2] : 0, isset($o[3]) ? $o[3] : 0, isset($o[4]) ? $o[4] : 0, isset($o[5]) ? $o[5] : 0, isset($o[6]) ? $o[6] : 0, $lines); };
$see = array(0, 0, '', '');
/** the mailed tiles as text: [[heading parts], [[cell, ...] a line]] - a filler line is [''] */
$readMail = function ($html) {
    $dom = new DOMDocument(); @$dom->loadHTML('<?xml encoding="utf-8"?><body>' . $html . '</body>');
    $xp = new DOMXPath($dom); $o = array();
    $tx = function ($n) { return trim(preg_replace('/\s+/u', ' ', str_replace("\u{a0}", ' ', $n->textContent))); };
    foreach ($xp->query('//td/div[contains(@style, "border-radius:8px")]') as $c) {
        $h = array(); foreach ($c->childNodes as $k) if ($k->nodeName === 'div') $h[] = $tx($k);
        $l = array();
        foreach ($xp->query('./table[not(@width)]//tr', $c) as $tr) { $r = array(); foreach ($tr->childNodes as $td) if ($td->nodeName === 'td') $r[] = $tx($td); $l[] = $r; }
        $o[] = array($h, $l, $xp->query('./table[@width]', $c)->length);
    }
    return $o;
};
$mail = function ($tiles, $cfg, $budget = 0, $theme = 'theme-default') { return penumbra_cards_email_tiles_html($tiles, $cfg, $theme, $budget); };

// ---- the style picked out of the Custom Code and the subtitle -----------------------------------------------------------------
$st = function ($snip, $sub = null) { $s = array('reportSnippet' => $snip); if ($sub !== null) $s['reportSubtitle'] = $sub; return trim(penumbra_cards_page_style($s)); };
$r = array(
    'both' => array($st("sum(AMT)\n<style>.a { b: c; }</style>\ntext <style type=\"text/css\" >.d { e: f; }</style >", '<i>x</i><STYLE>.g { h: i; }</STYLE>'), ".a { b: c; }\n.d { e: f; }\n.g { h: i; }"),
    'in a comment' => array($st("/* <style>.a { display: none; }</style> */ // <style>.b { c: d; }</style>\n<style>.e { f: g; }</style>"), '.e { f: g; }'),
    'a comment in it' => array($st("<style>.a { b: c; } /* .d { display: none; } */ .e { f: g; }</style>"), '.a { b: c; }  .e { f: g; }'),
    'an address in quotes' => array($st("'see https://ncsu.edu/x' <style>.a { b: c; }</style> \"http://x\""), '.a { b: c; }'),
    'for print' => array($st('<style media="print">.a { b: c; }</style><style media=\'print\'>.b { c: d; }</style><style media=screen>.e { f: g; }</style>'), '.e { f: g; }'),
    'none' => array($st('count() rows', 'styles of work'), ''),
    'empty' => array($st('<style> </style>'), ''),
    'not text' => array(penumbra_cards_page_style(array('reportSnippet' => array('<style>.a { b: c; }</style>'))) . penumbra_cards_page_style(null), ''),
    'far too long' => array($st('<style>' . str_repeat('.a { b: c; }', 17000) . '</style>'), ''),
);
$bad = array(); foreach ($r as $k => $v) if ($v[0] !== $v[1]) $bad[$k] = $v[0];
ok('T-style', !$bad, $bad);
// a setup without one is what it was (no key: the runner's other code never meets it)
$c0 = $cfgOf(''); $c1 = $cfgOf('.a { b: c; }');
ok('T-cfg', !array_key_exists('style', $c0) && isset($c1['style']) && trim($c1['style']) === '.a { b: c; }' && array_diff_key($c1, array('style' => 1)) === $c0, array($c0, $c1));

// ---- what is asked: no data, the app's card sheet, then the report's style -------------------------------------------------------
fresh(function ($html) { return array(); });
$T = array($tile('Zebrafish Lab', array(array('Quokka N', '7,654,321'), array('Wombat N', ''), array('Yak N', '<b>Narwhal</b>', 'color: red')), array('sub' => 'Pangolin', 'pill' => array('text' => 'Okapi', 'css' => 'color: red'), 'big' => array('html' => '$9,876', 'css' => '', 'label' => 'Total Axolotl'), 'bar' => array('w' => 50, 'color' => '', 'text' => '9,876', 'label' => 'Total Axolotl: 9,876'))),
    $tile('Quagga', array(array('Quokka N', '1'), array('Wombat N', '2'), array('Yak N', '3')), array('total' => true)));
$mail($T, $cfgOf('.pnb-card { outline: 0; } /**/', array('size' => 'large', 'nolabels' => 1)), 0, 'theme-matrix');
$pg = $W['page'];
$said = array(); foreach (array('Zebrafish', 'Quokka', '7,654,321', 'Wombat', 'Yak', 'Narwhal', 'Pangolin', 'Okapi', '9,876', 'Axolotl', 'Quagga') as $w) if (stripos($pg, $w) !== false) $said[] = $w;
ok('T-askNoData', $W['asked'] === 1 && strlen($pg) > 3000 && !$said, $said);
$sheet = file_get_contents(dirname($INC) . '/css/penumbra_cards.css');
$a = strpos($pg, '<style>' . $sheet . '</style>'); $b = strpos($pg, '.pnb-card { outline: 0; }');
ok('T-askSheets', $a !== false && $b !== false && $b > $a && strpos($pg, "default-src 'none'") !== false && strpos($pg, "default-src 'none'") < $a, array($a, $b));
// the page's own markup: the classes, an empty value as an empty element (a style's :empty), the size and the theme on the host and the body
ok('T-askMarkup', preg_match('#<body class="theme-matrix" data-theme="theme-matrix"><div id="table-view-container"><div id="pnbCardsHost" class="pnb-cards-host is-large"><div class="pnb-cards-grid" role="list">#', $pg) === 1
    && substr_count($pg, '<div class="pnb-card pnb-card-pv') === 2 && substr_count($pg, '<div class="pnb-card pnb-card-pv is-total"') === 1 && strpos($pg, '<div class="pnb-card-sub">x</div>') !== false
    && strpos($pg, '<span class="pnb-card-pill is-ruled">x</span>') !== false && strpos($pg, '<div class="pnb-card-meter"><i></i></div>') !== false
    && strpos($pg, '<dl class="pnb-card-fields pnb-card-pvfields is-nolabels"><dt>x</dt><dd class="pnb-card-val">x</dd><dt>x</dt><dd class="pnb-card-val"></dd><dt>x</dt><dd class="pnb-card-val is-ruled">x</dd></dl>') !== false, substr($pg, (int)strpos($pg, '<body'), 1500));
ok('T-askArgs', $W['args'] && $W['args'][0]['width'] === 1400 && $W['args'][0]['height'] === 900 && $W['args'][0]['budget'] === 3000 && $W['args'][1] === 66, $W['args']);
// a theme's name is only ever a name
fresh(function () { return array(); }); $mail($T, $cfgOf('.x { y: z; }'), 0, 'theme-"><script>');
ok('T-askTheme', strpos($W['page'], '<body class="theme-default"') !== false && strpos($W['page'], '"><script>"') === false, substr($W['page'], (int)strpos($W['page'], '<body'), 200));

// the report's style stays in its block: one with an attribute in its end tag, and two whose ends and beginnings would make one
fresh(function () { return array(); }); $mail($T, $cfgOf('.a { b: c; }</style</style><style><script nonce="pnb">1</script></style><style>.q::before { content: "</b>"; }</style x><script nonce="pnb">2</script>'));
$pg = $W['page'];
ok('T-askStyleEnds', substr_count(strtolower($pg), '</style') === 2 && substr_count(strtolower($pg), '</script') === 1 && strpos($pg, '.q::before { content: "<\\/b>"; }') !== false && strpos($pg, '.a { b: c; }') !== false,
    array(substr_count(strtolower($pg), '</style'), substr_count(strtolower($pg), '</script'), substr($pg, (int)strpos($pg, '.a { b: c; }'), 300)));

// ---- the lines, by fixed answers -------------------------------------------------------------------------------------------------
$T2 = array($tile('One', array('11', '12', '13', '14')), $tile('Two', array('21', '', '23', '24')), $tile('Three', array('31', '32', '33', '34')));
$cfg = $cfgOf('.x { y: z; }');
$one = function ($ans, $tiles = null, $c = null, $budget = 0) use (&$T2, $cfg, $mail, $readMail) { fresh($ans); $r = $mail($tiles === null ? $T2 : $tiles, $c === null ? $cfg : $c, $budget); return array($readMail($r['html']), $r); };
$all = array($see, $see, $see, $see);
// a hidden line stays out; the row's other tiles get blank lines up to the longest
list($m) = $one(array($says(array(array(1, 1, '', ''), $see, $see, $see)), $says(array(array(1, 1, '', ''), array(1, 1, '', ''), $see, $see)), $says($all)));
ok('T-lineHidden', count($m) === 3 && $m[0][1] === array(array('L2', '12'), array('L3', '13'), array('L4', '14'), array('')) && $m[1][1] === array(array('L3', '23'), array('L4', '24'), array(''), array(''))
    && $m[2][1] === array(array('L1', '31'), array('L2', '32'), array('L3', '33'), array('L4', '34')), $m);
// a value whose label is hidden: on the line before it, with the text the style writes around it; the first line has no line before it
list($m) = $one(array($says(array($see, array(1, 0, '(', ')'), $see, array(1, 0, '(', ')'))), $says(array($see, array(1, 0, '(', ')'), $see, array(1, 0, '(', ')'))), $says(array(array(1, 0, '', ' yr'), $see, $see, $see))));
ok('T-lineJoined', count($m) === 3 && $m[0][1] === array(array('L1', '11', '(12)'), array('L3', '13', '(14)'), array(''), array(''))
    && $m[1][1] === array(array('L1', '21'), array('L3', '23', '(24)'), array(''), array('')) && $m[2][1] === array(array('', '31 yr'), array('L2', '32'), array('L3', '33'), array('L4', '34')), $m);
// an empty value whose label is there keeps its line (as on the page) and gets no text around it
list($m) = $one(array($says($all), $says(array($see, array(0, 0, '(', ')'), $see, $see)), $says($all)));
ok('T-lineBlank', $m[1][1] === array(array('L1', '21'), array('L2', ''), array('L3', '23'), array('L4', '24')) && $m[0][1][1] === array('L2', '12'), $m[1]);
// what is written around a value is text: it opens no tag
list($m, $r) = $one(array($says(array(array(0, 0, '<b>', '&amp;'), $see, $see, $see)), $says($all), $says($all)));
ok('T-aroundText', strpos($r['html'], '&lt;b&gt;11&amp;amp;</span>') !== false && strpos($r['html'], '<b>') === false, substr($r['html'], 0, 900));
// a value its highlight hides stays blank, with nothing written around it
$T3 = array($tile('One', array(array('A', '1', 'color: #123456; background-color: #123456'), array('B', '2'))));
list($m, $r) = $one(array($says(array(array(0, 0, '(', ')'), $see))), $T3);
ok('T-lineHighlight', count($m) === 1 && $m[0][1] === array(array('A', ''), array('B', '2')) && strpos($r['html'], '(') === false, $m);
// no labels in the setup: a hidden line stays out, and a hidden label moves nothing (there is no label column to sit beside)
list($m) = $one(array($says(array($see, array(1, 1, '', ''), $see, array(1, 0, '(', ')'))), $says($all), $says($all)), null, $cfgOf('.x { y: z; }', array('size' => 'standard', 'nolabels' => 1)));
ok('T-lineNoLabels', $m[0][1] === array(array('11'), array('13'), array('(14)')) && $m[1][1] === array(array('21'), array('23'), array('24')) && $m[2][1] === array(array('31'), array('32'), array('33'), array('34'))
    || $m[0][1] === array(array('11'), array('13'), array('(14)'), array('')), $m);
// the parts above the lines, one at a time
$top = array('sub' => 'Parent', 'pill' => array('text' => 'Pill', 'css' => ''), 'big' => array('html' => '99', 'css' => '', 'label' => 'Total'), 'bar' => array('w' => 40, 'color' => '', 'text' => '77', 'label' => 'Total N: 77'));
$T4 = array($tile('One', array('11'), $top)); $bad = array();
foreach (array('nothing' => array(null, array('One', 'Parent', 'Pill', '99 Total', 'Total N: 77'), 1, 1), 'parents' => array(1, array('One', 'Pill', '99 Total', 'Total N: 77'), 1, 1), 'pill' => array(2, array('One', 'Parent', '99 Total', 'Total N: 77'), 1, 1),
    'big number' => array(3, array('One', 'Parent', 'Pill', 'Total N: 77'), 1, 1), 'its label' => array(4, array('One', 'Parent', 'Pill', '99', 'Total N: 77'), 1, 1), 'bar' => array(5, array('One', 'Parent', 'Pill', '99 Total'), 0, 1),
    'lines' => array(6, array('One', 'Parent', 'Pill', '99 Total', 'Total N: 77'), 1, 0)) as $k => $w) {
    list($m) = $one(array($says(array($see), $w[0] === null ? array() : array($w[0] => 1))), $T4);
    if (count($m) !== 1 || $m[0][0] !== $w[1] || $m[0][2] !== $w[2] || count($m[0][1]) !== $w[3]) $bad[$k] = $m;
}
ok('T-topParts', !$bad, $bad);
// the bar's words go where neither the big number nor a line that is shown says them
$T5 = array($tile('One', array(array('Total N', '77')), array('bar' => $top['bar'], 'big' => array('html' => '77', 'css' => '', 'label' => 'Total N'))));
$words = function ($ans) use ($one, $T5, $says) { list($m) = $one($ans, $T5); return in_array('Total N: 77', $m[0][0], true); };
ok('T-barWords', !$words(array($says(array($see)))) && !$words(array($says(array($see), array(3 => 1)))) && $words(array($says(array(array(1, 1, '', '')), array(3 => 1)))) && !$words(array($says(array(array(1, 1, '', ''))))), '');
// a hidden tile is not sent and not counted; the next ones close up
list($m, $r) = $one(array($says($all), $says($all, array(1)), $says($all)));
ok('T-tileHidden', count($m) === 2 && $m[0][0] === array('One') && $m[1][0] === array('Three') && $r['shown'] === 2 && $r['total'] === 2 && !$r['truncated'], array($r['shown'], $r['total'], count($m)));
list($m, $r) = $one(array($says($all, array(1)), $says($all, array(1)), $says($all, array(1))));
ok('T-tileAllHidden', !$m && $r['shown'] === 0 && $r['total'] === 0 && !$r['truncated'], array($r['shown'], $r['total']));

// ---- the size limit: whole rows are measured with their blank lines ----------------------------------------------------------------
$many = array(); $ans = array();
for ($i = 0; $i < 23; $i++) { $many[] = $tile('Tile ' . $i, array('1', '2', '3', '4')); $h = array(1, 1, '', ''); $ans[] = $says(array($i % 4 > 0 ? $h : $see, $i % 4 > 1 ? $h : $see, $i % 4 > 2 ? $h : $see, $see), array($i % 7 === 3 ? 1 : 0)); }
list($m, $full) = $one($ans, $many); $bad = array(); $cuts = 0; $prev = -1;
foreach (array(200, 1500, 3000, 4500, 6000, 9000, 12000, 16000, strlen($full['html']) + 700) as $bud) {
    list($mm, $r) = $one($ans, $many, null, $bud);
    if ($r['total'] !== 20 || $r['shown'] !== count($mm) || $r['truncated'] !== ($r['shown'] < 20) || $r['shown'] < $prev || strlen($r['html']) > max($bud, 250)) $bad[$bud] = array($r['shown'], $r['total'], $r['truncated'], count($mm), strlen($r['html']));   // 250: the frame with nothing in it
    if (array_slice($m, 0, max(0, count($mm) - 3)) !== array_slice($mm, 0, max(0, count($mm) - 3))) $bad[$bud . ' tiles'] = 1;
    if ($r['truncated']) $cuts++;   // (the runner writes the words under them)
    $prev = $r['shown'];
}
ok('T-cut', $full['shown'] === 20 && $full['total'] === 20 && $cuts >= 5 && $prev === 20 && !$bad, array($full['shown'], $cuts, $prev, $bad));

// ---- a style that hides nothing, and every way the answer can fail to come: each line goes, as with no style -----------------------------
mt_srand(11); $shapes = array();
foreach (array('compact', 'standard', 'large', 'xl') as $size) foreach (array(0, 1) as $nol) foreach (array(1, 2, 5, 11) as $n) foreach (array(0, 2500, 9000) as $budget) {
    $ts = array();
    for ($i = 0; $i < $n; $i++) {
        $v = array(); for ($j = mt_rand(0, 7); $j > 0 && $size !== 'compact'; $j--) $v[] = array('L' . $j . ' & <x>', mt_rand(0, 3) ? '<b>' . mt_rand(1, 99999) . '</b>' : '', mt_rand(0, 4) ? '' : (mt_rand(0, 1) ? 'color: red; background-color: #fee' : 'color: #111; background-color: #111'));
        $big = mt_rand(0, 4) ? array('html' => (string)mt_rand(1, 9999), 'css' => '', 'label' => mt_rand(0, 3) ? 'Total' : '') : null;
        $ts[] = $tile(mt_rand(0, 6) ? 'Title ' . $i : '', $v, array('sub' => mt_rand(0, 2) ? '' : 'a > b', 'pill' => mt_rand(0, 2) ? array('text' => 'Pill', 'css' => mt_rand(0, 1) ? 'color: #fff; background-color: #333' : '') : null, 'big' => $big,
            'bar' => $size !== 'compact' && mt_rand(0, 1) ? array('w' => mt_rand(0, 100), 'color' => mt_rand(0, 1) ? '#369' : '', 'text' => $big && mt_rand(0, 1) ? $big['html'] : '77', 'label' => 'Total N: 77') : null, 'total' => $i === $n - 1));
    }
    $shapes[] = array($ts, array('size' => $size) + ($nol ? array('nolabels' => 1) : array()), $budget);
}
$nothing = function ($html) { $o = array(); foreach (explode('<div class="pnb-card pnb-card-pv', $html) as $k => $t) if ($k) $o[] = array(0, 0, 0, 0, 0, 0, 0, array_fill(0, substr_count($t, '<dd '), array(0, 0, '', ''))); return $o; };
$bad = 0; $asked = 0; $cutN = 0;
foreach ($shapes as $s) {
    fresh($nothing); $plain = $mail($s[0], $cfgOf('', $s[1]), $s[2]); $asked += $W['asked'];
    $styled = $mail($s[0], $cfgOf('.x { y: z; }', $s[1]), $s[2]);
    if ($plain !== $styled || $W['asked'] !== 1) $bad++;
    $cutN += $plain['truncated'] ? 1 : 0;
}
ok('T-sameWhenNothing', !$bad && count($shapes) === 96 && $cutN > 10, array('different' => $bad, 'cut' => $cutN));
ok('T-askNoStyle', $asked === 0, $asked . ' questions for a report with no style of its own');
$hid = array(array(1, 1, '', ''), $see, $see, $see);
$plain = $mail($T2, $cfgOf('')); $bad = array();
foreach (array('the worker is not running' => array('edge', false), 'no answer in time' => array('error', true), 'an empty page' => array('nothing', true), 'a tile too few' => array(array($says($hid), $says($hid)), true), 'a tile too many' => array(array($says($hid), $says($hid), $says($hid), $says($hid)), true),
    'a line too few' => array(array($says($hid), $says(array($see)), $says($hid)), true), 'no lines at all' => array(array(array(0), array(0), array(0)), true), 'not a list' => array('x', true)) as $k => $w) {
    if ($w[0] === 'x') $w[0] = function () { return 'x'; };
    fresh($w[0], $w[1]); $r = $mail($T2, $cfg); $n1 = $W['asked'] + $W['alives']; $l1 = count($W['log']);
    $again = $mail($T2, $cfg); $n2 = $W['asked'] + $W['alives']; $l2 = count($W['log']);
    if ($r !== $plain) $bad[$k] = 'the mail is not the plain one';
    elseif ($again !== $plain || $n2 !== $n1) $bad[$k] = 'asked again at once';   // five minutes' rest
    elseif ($l1 !== 1 || $l2 !== 1 || strpos($W['log'][0], 'could not be read') === false) $bad[$k] = $W['log'];
    elseif (!isset($GLOBALS['penumbra_cards_seen_rest']) || abs($GLOBALS['penumbra_cards_seen_rest'] - time() - 300) > 3) $bad[$k] = 'no rest of five minutes';
    else {   // over: asked again, and the answer taken
        $GLOBALS['penumbra_cards_seen_rest'] = time() - 1; $W['alive'] = true; $W['how'] = array($says($hid), $says($hid), $says($hid));
        $x = $readMail(penumbra_cards_email_tiles_html($T2, $cfg, 'theme-default', 0)['html']);
        if ($x[0][1][0] !== array('L2', '12')) $bad[$k] = 'not asked again after the rest';
    }
}
ok('T-fail', !$bad, $bad);
// the caps the charts have: not a failure, so no rest; a drawing is counted for both
fresh(array($says($hid), $says($hid), $says($hid))); $mail($T2, $cfg);
ok('T-capCounted', $GLOBALS['penumbra_vis_render_count'] === 1 && $GLOBALS['penumbra_vis_render_count_run'] === 1, '');
$bad = array();
foreach (array('penumbra_vis_render_count' => 25, 'penumbra_vis_render_count_run' => 120) as $g => $cap) {
    fresh(array($says($hid), $says($hid), $says($hid))); $GLOBALS[$g] = $cap;
    if ($mail($T2, $cfg) !== $plain || $W['asked'] !== 0 || isset($GLOBALS['penumbra_cards_seen_rest'])) $bad[$g] = array($W['asked'], $W['log']);
    fresh(array($says($hid), $says($hid), $says($hid))); $GLOBALS[$g] = $cap - 1;
    if ($mail($T2, $cfg) === $plain) $bad[$g . ' (one left)'] = $W['log'];
}
ok('T-cap', !$bad, $bad);
// a pivot of tens of thousands of lines is not drawn for this
fresh(array()); $big = array($tile('Big', array_fill(0, 40001, '1')));
ok('T-tooMany', penumbra_cards_tiles_seen($big, $cfg, 'theme-default') === null && $W['asked'] === 0 && $W['alives'] === 0 && count($W['log']) === 1 && strpos($W['log'][0], '40,001 lines') !== false, $W['log']);
// no card sheet beside the include
$css = dirname($INC) . '/css/penumbra_cards.css'; rename($css, $css . '.off'); fresh(array());
$r = $mail($T2, $cfg); $n = $W['asked']; rename($css . '.off', $css);
ok('T-noSheet', $r === $plain && $n === 0 && count($W['log']) === 1, $W['log']);

// ---- asked once: the same tiles, and other numbers in the same places --------------------------------------------------------------------
fresh(array($says($hid), $says($hid), $says($hid))); $mail($T2, $cfg); $mail($T2, $cfg); $n1 = $W['asked'];
$T6 = array($tile('Uno', array('911', '912', '913', '914')), $tile('Due', array('921', '', '923', '924')), $tile('Tre', array('931', '932', '933', '934')));
$x = $readMail(penumbra_cards_email_tiles_html($T6, $cfg, 'theme-default', 0)['html']); $n2 = $W['asked'];
$T6[0]['fields'][2]['html'] = ''; $mail($T6, $cfg); $n3 = $W['asked'];   // another empty cell: another question
$mail($T6, $cfgOf('.x { y: zz; }')); $n4 = $W['asked'];   // another style
ok('T-once', $n1 === 1 && $n2 === 1 && $x[0][1][0] === array('L2', '912') && $n3 === 2 && $n4 === 3, array($n1, $n2, $n3, $n4));
for ($i = 0; $i < 15; $i++) $mail($T2, $cfgOf('.x { y: z' . $i . '; }'));
ok('T-onceBound', count($GLOBALS['penumbra_cards_seen_memo']) === 12, count($GLOBALS['penumbra_cards_seen_memo']));

// ---- Edge itself, against the browser's email of the same pivot ----------------------------------------------------------------------------
// The pivot goes through the runner's own code to the tiles here, and as a table into a page with js/penumbra_cards.js there: both mails
// have to be the same, letter for letter.
$rows = array();
foreach (array('CALS', 'COE', 'COS', 'CVM') as $ci => $c) foreach (array('A', 'B') as $d) foreach (array('FY24', 'FY25', 'FY26') as $yi => $y) {
    if (($ci + $yi + ($d === 'B' ? 1 : 0)) % 3 === 0) continue;   // some cells stay empty
    foreach (array(1, 2) as $k) $rows[] = array('COLLEGE' => $c, 'DEPT' => $c . ' & Dept ' . $d, 'FY' => $y, 'AMT' => (string)(1000 * ($ci + 1) * $k + $yi * 7));
}
$set = array('rows' => array('COLLEGE', 'DEPT'), 'cols' => array('FY'), 'vals' => 'AMT', 'agg' => array('sum', 'count'), 'aggLabels' => array('Amount', 'N'), 'rowLayout' => 'flat', 'colLayout' => 'flat', 'sortOrder' => 'asc');
$fmt = function_exists('parse_format_rules') ? parse_format_rules("format(cell, Amount, Amount > 9000, 'color: #c62828')") : array();
$F = '.pnb-card-pvfields > ';
$styles = array(
    // int-col-mat's own (the pills' width left out: it hides nothing)
    'int-col-mat' => '.pnb-card-pvfields dd:empty, .pnb-card-pvfields dt:has(+ dd:empty) { display: none; } .pnb-card-pvfields { grid-template-columns: auto auto 1fr; } ' . $F . 'dt:nth-of-type(even) { display: none; } '
        . $F . 'dd:nth-of-type(even) { opacity: .7; } ' . $F . "dd:nth-of-type(even)::before { content: '('; } " . $F . "dd:nth-of-type(even)::after { content: ')'; } " . $F . 'dt:nth-of-type(-n+2), ' . $F . 'dd:nth-of-type(-n+2) { display: none; } .pnb-card-pv.is-total { display: none; }',
    'the parts above the lines' => '#pnbCardsHost .pnb-card-sub, .pnb-card-big > small, .pnb-card:nth-child(2) .pnb-card-big, .pnb-card:nth-child(3) .pnb-card-top > .pnb-card-pill { display: none; } .pnb-card:nth-child(4) .pnb-card-pvfields { display: none; }',
    'words around a value' => $F . 'dd:not(:empty)::after { content: " \201D \\"x\\" \3bb"; } ' . $F . 'dd:nth-of-type(1)::before { content: "<b>"; } ' . $F . 'dt { color: red; }',
    'one size alone' => '#pnbCardsHost.is-large .pnb-card:nth-child(3n) { display: none; } #pnbCardsHost:not(.is-large) .pnb-card:nth-child(2n) { display: none; }',
    'a theme alone' => 'body.theme-matrix .pnb-card:nth-child(3n), body[data-theme="theme-default"] .pnb-card:nth-child(2n) { display: none; }',
    'hidden but still there' => $F . 'dd:nth-of-type(2) { visibility: hidden; } ' . $F . 'dd:nth-of-type(3) { opacity: 0; }',
    'a width the page does not have' => '@media (max-width: 600px) { .pnb-card-pvfields { display: none; } } @media print { .pnb-card { display: none; } }',
    'a rule that is broken' => '.pnb-card { display: none ',
);
$setups = array('int-col-mat' => array('size' => 'standard', 'pill' => 'parent'), 'the parts above the lines' => array('size' => 'standard', 'pill' => 'N', 'bar' => 'Amount', 'big' => 'N'), 'one size alone' => array('size' => 'large'),
    'words around a value' => array('size' => 'xl', 'title' => 'path', 'fields' => array('Amount')));
$themeOf = array('int-col-mat' => 'theme-matrix', 'a theme alone' => 'theme-matrix');
$GLOBALS['penumbra_pivot_capture'] = array(); generate_pivot_html($rows, $set, 'theme-default', true, $fmt); $cap = $GLOBALS['penumbra_pivot_capture']; unset($GLOBALS['penumbra_pivot_capture']);
$h = function ($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); };
$nM = count($cap['measures']); $cols = array(); foreach ($cap['rows'][0]['cells'] as $c) if ($c['agg'] === 0) $cols[] = $c['col'];
$tbl = '<table id="pivotResultTable"><thead><tr><th></th><th></th>'; foreach ($cols as $c) foreach ($cap['measures'] as $m1) $tbl .= '<th class="pivot-sub-header">' . $h($m1) . '</th>';
foreach ($cap['measures'] as $m1) $tbl .= '<th class="pivot-sub-header pivot-grand-total">' . $h($m1) . '</th>'; $tbl .= '</tr></thead><tbody>';
foreach ($cap['rows'] as $rr) {
    $tbl .= '<tr data-pivot-row="' . $h(implode('|||', $rr['parts'])) . '">'; foreach ($rr['labels'] as $l) $tbl .= '<td data-row-field="x">' . $l . '</td>';   // (recorded as HTML)
    foreach ($rr['cells'] as $c) $tbl .= '<td data-pv-ai="' . $c['agg'] . '" data-col-key="' . $h($c['col']) . '" style="' . $h($c['hl']) . '">' . $c['html'] . '</td>';
    foreach ($rr['totals'] as $i => $c) $tbl .= '<td class="pivot-grand-total" data-row-key="x" data-agg-idx="' . $i . '" style="' . $h($c['hl']) . '">' . $c['html'] . '</td>'; $tbl .= '</tr>';
}
$tbl .= '</tbody><tfoot><tr><td data-row-field="x">' . $h($cap['foot']['label']) . '</td><td data-row-field="x"></td>';
foreach ($cap['foot']['cells'] as $c) $tbl .= '<td data-agg-idx="' . $c['agg'] . '" data-col-key="' . $h($c['col']) . '">' . $c['html'] . '</td>';
foreach ($cap['foot']['totals'] as $i => $c) $tbl .= '<td class="pivot-grand-total" data-grand-total="1" data-agg-idx="' . $i . '">' . $c['html'] . '</td>'; $tbl .= '</tr></tfoot></table>';
$cjs = file_get_contents($CJS); $at = '    function pivotMailHtml(opts) {'; $hook = substr_count(str_replace("\r\n", "\n", $cjs), $at . "\n") === 1;
$cjs = str_replace($at, "    window.__pm = function (h, rep, o) { H = h; report = rep; return [pivotMailHtml(o), lastMail]; };\n" . $at, $cjs);
$js = function ($v) { return str_replace('<', '\\u003c', json_encode($v, JSON_UNESCAPED_UNICODE)); };
$themes = penumbra_get_themes(); $bad = array(); $told = array(); $noop = array();
foreach ($styles as $k => $css) {
    $su = isset($setups[$k]) ? $setups[$k] : array('size' => 'standard'); $theme = isset($themeOf[$k]) ? $themeOf[$k] : 'theme-default'; $cfgE = $cfgOf($css, $su);
    $GLOBALS['penumbra_cards_tiles'] = $cfgE; $tiles = penumbra_cards_pivot_tiles($rows, $set, $theme, $fmt);
    fresh('edge'); $php = $mail($tiles, $cfgE, 0, $theme); $asked = $W['asked']; $log = $W['log'];
    $vars = isset($themes[$theme]['vars']) ? $themes[$theme]['vars'] : array();   // main.js cardsHost.emailVars
    $doc = '<!doctype html><html><head><meta charset="utf-8"><style>' . $sheet . '</style></head><body class="' . $theme . '" data-theme="' . $theme . '"><div id="reportSnippetOutput"><style>' . $css . '</style></div>'
        . '<div id="table-view-container"><div id="pnbCardsHost" class="pnb-cards-host' . ($su['size'] !== 'standard' ? ' is-' . $su['size'] : '') . '"></div></div><div hidden>' . $tbl . '</div><pre id="o">NOTRUN</pre>'
        . '<script>window.onerror = function (m, f, l) { document.getElementById("o").textContent = "ERROR " + m + " @" + l; };</script><script>' . str_replace('</script', '<\\/script', $cjs) . '</script>'
        . '<script>(function () { var vv = ' . $js($vars ?: new stdClass()) . ';'
        . ' var H = new Proxy({ emailVars: function () { return vv; }, inPivot: function () { return true; } }, { get: function (t, p) { return p in t ? t[p] : function () { return null; }; } });'
        . ' var r = window.__pm(H, { pivot: ' . $js(array_diff_key($su, array('size' => 1)) ?: new stdClass()) . ' }, { size: ' . $js($su['size']) . ', email: true });'
        . ' document.getElementById("o").textContent = "PNB:" + btoa(unescape(encodeURIComponent(JSON.stringify([r[0], r[1].shown, r[1].total])))); })();</script></body></html>';
    $d = edge($doc); $js1 = preg_match('#PNB:([A-Za-z0-9+/=]+)#', $d, $mm) ? json_decode(base64_decode($mm[1]), true) : null;
    if ($js1) $js1[0] = str_replace('rgb(198, 40, 40)', '#c62828', $js1[0]);   // the one difference: a browser writes a cell's own colour its own way
    if (!$js1) { $bad[$k] = 'the browser page: ' . (preg_match('#<pre id="o">(.*?)</pre>#s', $d, $mm) ? $mm[1] : substr($d, 0, 200)); continue; }
    $pl = $mail($tiles, $cfgOf('', $su), 0, $theme); $told[$k] = $php['shown'] . ' of ' . count($tiles); if ($php === $pl) $noop[] = $k;
    if ($asked !== 1 || strpos((string)end($log), "drawn by the report's own style") === false) $bad[$k] = array('asked' => $asked, 'log' => $log);
    elseif ($js1[0] !== $php['html'] || $js1[1] !== $php['shown'] || $js1[2] !== $php['total']) {
        $i = 0; $n = min(strlen($js1[0]), strlen($php['html'])); while ($i < $n && $js1[0][$i] === $php['html'][$i]) $i++;
        $bad[$k] = array('browser' => substr($js1[0], max(0, $i - 60), 200), 'scheduler' => substr($php['html'], max(0, $i - 60), 200), 'counts' => array($js1[1], $js1[2], $php['shown'], $php['total']));
    }
}
ok('T-asBrowser', $hook && !$bad, $bad ? $bad : 'the hook: ' . (int)$hook);
// and the styles do what they are here for: which hide nothing is known
ok('T-asBrowserHides', $noop === array('hidden but still there', 'a width the page does not have') && $told['int-col-mat'] === '8 of 9' && $told['one size alone'] === '6 of 9' && $told['a theme alone'] === '6 of 9' && $told['a rule that is broken'] === '0 of 9', array($told, $noop));

// ---- the stand-ins are the real ones' shape ---------------------------------------------------------------------------------------------------
$cl = is_file($CLIENT) ? file_get_contents($CLIENT) : '';
ok('S-tsClient', strpos($cl, 'function penumbra_render_worker_alive($maxAgeSec = 90)') !== false && strpos($cl, 'function penumbra_render_html_to_dom($html, $opts = array(), $timeoutSec = 45)') !== false
    && preg_match_all("/'(?:ok|dom|error|ms)'\s*=>/", $cl) >= 4, 'penumbra_render_client.php');
ok('T-noWarnings', !$ERRS, array_slice(array_values(array_unique($ERRS)), 0, 5));
echo implode("\n", $out) . "\n";
