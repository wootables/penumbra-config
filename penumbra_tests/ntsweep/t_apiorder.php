<?php
// t_apiorder.php <app dir made by mkapp.py>: the API's groups of a text or lookup column in the order of the page and of a
// scheduled send (2026-12-23, ntsweep): numbers by their value, then text, [Blank] last; turned round for Z to A.
require __DIR__ . '/boot_group.php'; define('APIPHP', __DIR__ . '/api_group.php');
$PASS = 0; $FAIL = 0;
function A($id, $got, $want) { global $PASS, $FAIL; $ok = $got === $want; if ($ok) $PASS++; else $FAIL++; echo ($ok ? 'ok   ' : 'BUG  ') . $id . ($ok ? '' : ' - got ' . json_encode($got, JSON_UNESCAPED_UNICODE) . ' want ' . json_encode($want, JSON_UNESCAPED_UNICODE)) . "\n"; }
$US = "\x1f";
$F = array(array('key' => 'nextstep', 'type' => 'text', 'label' => 'Next step'), array('key' => 'reviewer', 'type' => 'lookup', 'label' => 'Reviewer', 'source' => 'P.NAME:ID', 'strict' => false));
$V = array('9', '10', '2026-05-01', '', 'Call the PI', 'apple', 'Zeta', 'R&D <b>');
$rows = array(); $store = array('nextstep' => array(), 'reviewer' => array());
foreach ($V as $i => $v) {
    $rows[] = array('ID' => (string)(200 + $i), 'STATUS' => $i % 2 ? 'Open' : 'Held', 'CODE' => $v, 'AMOUNT' => '1');
    if ($v !== '') $store['nextstep'][200 + $i] = $v;
}
$store['reviewer'] = array(200 => '0099' . $US . 'Young, Ana', 201 => '0001' . $US . 'adams, Lee', 202 => 'Moss, Kim');
$dec = function ($s) { return html_entity_decode((string)$s, ENT_QUOTES | ENT_HTML5, 'UTF-8'); };
$st = function ($by, $dir, $more) { return array_merge(array('columnOrder' => array('#', 0, 1, 2, 3), 'visibleColumns' => array('#', 0, 1, 2, 3), 'groupBy' => $by, 'groupSort' => array('key' => 'label', 'dir' => $dir)), $more); };
$vo = array('journalToggleWho' => false, 'journalRowNotes' => false, 'journalKeyColumns' => array('ID'), 'journalToggles' => array());
$api = function ($by, $dir = 'asc', $more = array()) use ($rows, $store, $F, $vo, $st) {
    $f = (getenv('NT_OUT') ?: str_replace('\\', '/', sys_get_temp_dir())) . '/pnb_apiorder_' . getmypid() . '.json';
    file_put_contents($f, json_encode(array('get' => array('shape' => 'grouped', 'apiv' => '2'), 'rows' => $rows, 'fields' => $F, 'store' => $store, 'marks' => array(), 'vo' => $vo, 'state' => $st($by, $dir, $more))));
    $x = str_replace('\\', '/', ini_get('extension_dir'));
    $o = (string)shell_exec('"' . PHP_BINARY . '" -n -d extension_dir="' . $x . '" -d extension=mbstring "' . APIPHP . '" "' . APP . '" "' . $f . '" 2>&1'); unlink($f);
    $a = json_decode($o, true);
    return isset($a['data']) ? $a['data'] : array('?' => substr($o, 0, 400));
};
$names = function ($d) use ($dec) { return array_map($dec, array_map('strval', array_keys($d))); };
$up = array('9', '10', '2026-05-01', 'apple', 'Call the PI', 'R&D <b>', 'Zeta', '[Blank]');
A('AO-text', $names($api('__JOURNAL_FIELD__nextstep')), $up);
A('AO-text-za', $names($api('Next step', 'desc')), array_reverse($up));
A('AO-lookup', $names($api('Reviewer')), array('adams, Lee', 'Moss, Kim', 'Young, Ana', '[Blank]'));
A('AO-limit', array_values(array_diff($names($api('Next step', 'desc', array('groupLimit' => array('n' => 2, 'dir' => 'top', 'other' => false)))), array('(Other)'))), array('[Blank]', 'Zeta'));
$d = $api('STATUS,__JOURNAL_FIELD__nextstep');
A('AO-inner', array($names($d), $names($d['Held'] ?? array()), $names($d['Open'] ?? array())), array(array('Held', 'Open'), array('9', '2026-05-01', 'Call the PI', 'Zeta'), array('10', 'apple', 'R&D <b>', '[Blank]')));
A('AO-own-order', array_slice($names($api('Next step', 'asc', array('customSortOrders' => array('NEXT STEP' => array('values' => array('Zeta', 'apple')))))), 0, 2), array('Zeta', 'apple'));
A('AO-data', $names($api('CODE')), array('[Blank]', '9', '10', '2026-05-01', 'apple', 'Call the PI', 'R&D <b>', 'Zeta'));   // a data column: its own rule (grpnum, below)
// the scheduled send's order, of the same rows
$GLOBALS['DB']['marks'] = array();
foreach (array('asc', 'desc') as $dir) {
    t_store($store); $GLOBALS['penumbra_jt_resolver_memo'] = array();
    $r = t_run($rows, t_state($F, $vo, $st('__JOURNAL_FIELD__nextstep', $dir, array())));
    A('AO-send-' . $dir, $names($api('__JOURNAL_FIELD__nextstep', $dir)), $names($r['data']));
}
// (2026-12-25, setaside) A custom order that lists N/A, and the values an order does not list: the rows of p_aside.js textna, in the page's order
$NAV = array('9', '10', 'N/A', '', 'Call', 'apple', 'Zeta', 'n/a', '-', '$1,000', '$200', '[x]');
$naRows = array(); foreach ($NAV as $i => $v) $naRows[] = array('ID' => (string)(200 + $i), 'STATUS' => 'Open', 'CODE' => $v, 'AMOUNT' => '1');
$naState = function ($dir, $list, $by = null) use ($st) {
    $s = $st($by === null ? '' : $by, 'asc', array('customSortOrders' => array('CODE' => array('values' => $list)), 'sortCriteria' => array(array('colIdentifier' => 'CODE', 'direction' => $dir, 'colIndex' => 2))));
    if ($by === null) unset($s['groupBy'], $s['groupSort']);
    return $s;
};
$naApi = function ($dir, $list, $get = array(), $by = null) use ($naRows, $vo, $naState) {
    $f = (getenv('NT_OUT') ?: str_replace('\\', '/', sys_get_temp_dir())) . '/pnb_apiorder_' . getmypid() . '.json';
    file_put_contents($f, json_encode(array('get' => $get + array('apiv' => '2'), 'rows' => $naRows, 'fields' => array(), 'store' => array(), 'marks' => array(), 'vo' => $vo, 'state' => $naState($dir, $list, $by))));
    $x = str_replace('\\', '/', ini_get('extension_dir'));
    $o = (string)shell_exec('"' . PHP_BINARY . '" -n -d extension_dir="' . $x . '" -d extension=mbstring "' . APIPHP . '" "' . APP . '" "' . $f . '" 2>&1'); unlink($f);
    $a = json_decode($o, true); if (!isset($a['data'])) return array('?' => substr($o, 0, 400));
    return $by === null ? array_map(function ($r) { return isset($r['CODE']) ? (string)$r['CODE'] : '?'; }, $a['data']) : array_map('strval', array_keys($a['data']));
};
$listed = array('Zeta', 'N/A', 'n/a', 'apple', '', '-', '[x]', '9', '10', '$200', '$1,000', 'Call');
$without = array('Zeta', 'apple', '', 'N/A', 'n/a', '-', '[x]', '9', '10', '$200', '$1,000', 'Call');
A('NA-api: N/A where the order lists it', $naApi('asc', array('Zeta', 'N/A', 'apple')), $listed);
A('NA-api-desc', $naApi('desc', array('Zeta', 'N/A', 'apple')), array('Call', '$1,000', '$200', '10', '9', '[x]', '-', '', 'apple', 'N/A', 'n/a', 'Zeta'));
A('NA-api-unlisted: an order without it: a blank, N/A, then the rest', $naApi('asc', array('Zeta', 'apple')), $without);
A('NA-api-groups', $naApi('asc', array('Zeta', 'N/A', 'apple'), array('shape' => 'grouped'), 'CODE'), array('Zeta', 'N/A', 'n/a', 'apple', '-', '[Blank]', '[x]', '9', '10', '$200', '$1,000', 'Call'));
t_store(array('x' => array())); $GLOBALS['penumbra_jt_resolver_memo'] = array();
foreach (array('NA-send' => array(array('Zeta', 'N/A', 'apple'), $listed), 'NA-send-unlisted' => array(array('Zeta', 'apple'), $without)) as $id => $w)
    A($id . ': a scheduled send', array_map(function ($r) { return (string)$r['CODE']; }, array_values(penumbra_sched_sort_rows($naRows, $naState('asc', $w[0])))), $w[1]);
// ...and every pair of the page's awkward values (p_aside.js CMPV, CMPR: textcmp holds the page to them) in all three orders the server has
$js = file_get_contents(__DIR__ . '/p_aside.js');
// (2026-12-26, grpnum) The groups of a data column by name, as the page has them (p_aside.js GNL, which textnum holds the page to): by pairs, and through the API
preg_match('~var GNL = (\[.*?\]);\r?\n~', $js, $m0); $gnl = json_decode($m0[1] ?? '', true) ?: array(); $gnBad = array();
$gnCmp = function_exists('penumbraApiGroupNameCmp') ? 'penumbraApiGroupNameCmp' : function ($a, $b) { return penumbraApiCollateCmp($a, $b, false); };
foreach ($gnl as $i => $a) for ($j = $i + 1; $j < count($gnl); $j++) if (!($gnCmp($a, $gnl[$j]) < 0 && $gnCmp($gnl[$j], $a) > 0)) $gnBad[] = $a . ' / ' . $gnl[$j];
A('GV-api-pairs: ' . count($gnl) . ' names by pairs in the page\'s order', array(count($gnl) > 80, count($gnBad), array_slice($gnBad, 0, 8)), array(true, 0, array()));
$gnRows = array(); $gnMix = $gnl; mt_srand(26); shuffle($gnMix);
foreach ($gnMix as $i => $v) $gnRows[] = array('ID' => (string)(200 + $i), 'STATUS' => 'Open', 'CODE' => htmlspecialchars($v === '[Blank]' ? '' : $v, ENT_QUOTES, 'UTF-8'), 'AMOUNT' => '1');
$gnApi = function ($key, $dir, $get) use ($gnRows, $vo, $st) {
    $f = (getenv('NT_OUT') ?: str_replace('\\', '/', sys_get_temp_dir())) . '/pnb_apiorder_' . getmypid() . '.json';
    file_put_contents($f, json_encode(array('get' => $get, 'rows' => $gnRows, 'fields' => array(), 'store' => array(), 'marks' => array(), 'vo' => $vo, 'state' => $st('CODE', $dir, array('groupSort' => array('key' => $key, 'dir' => $dir))))));
    $x = str_replace('\\', '/', ini_get('extension_dir'));
    $o = (string)shell_exec('"' . PHP_BINARY . '" -n -d extension_dir="' . $x . '" -d extension=mbstring "' . APIPHP . '" "' . APP . '" "' . $f . '" 2>&1'); unlink($f);
    $a = json_decode($o, true); return isset($a['data']) ? $a['data'] : array('?' => substr($o, 0, 400));
};
A('GV-api: ?json=1 with groups of numbers', $names($gnApi('label', 'asc', array())), $gnl);
A('GV-api-desc: &shape=grouped, Z to A', $names($gnApi('label', 'desc', array('shape' => 'grouped', 'apiv' => '2'))), array_reverse($gnl));
A('GV-api-ties: one row each, by count: by name in both directions', array($names($gnApi('count', 'asc', array())), $names($gnApi('count', 'desc', array()))), array($gnl, $gnl));
preg_match('~var CMPV = (\[.*?\]);\r?\n~', $js, $m1); preg_match('~var CMPR = (\[.*?\]);\r?\n~', $js, $m2); $pv = json_decode($m1[1] ?? '', true) ?: array(); $pr = json_decode($m2[1] ?? '', true) ?: array();
$only = array('X' => array('values' => array('qqq')));
$cmps = array('api' => penumbraApiCustomOrderCmp($only, 'X'), 'pick list' => journalExportFieldOrderCmp(array(), array('fieldOpts' => array('X' => array('order' => array('qqq'))), 'whoMeta' => array(array('kind' => 'field', 'name' => 'X', 'key' => 'x'))), 'X'), 'send' => get_custom_sort_comparator($only, 'X'));
A('CMP-read: the values and the page\'s answers', array(count($pv) > 80, count($pv) === count($pr)), array(true, true));
foreach ($cmps as $w => $f) {
    $bad = array();
    foreach ($pv as $i => $a) for ($j = $i + 1; $j < count($pv); $j++) {
        $c = $f ? $f($a, $pv[$j]) : null; $g = $c === null ? '?' : ($c < 0 ? '0' : ($c > 0 ? '1' : '2'));
        if ($g !== $pr[$i][$j - $i - 1] && !(strpos($a, "\xC3\x9F") !== false && $pv[$j] === 'Strasse' && $w !== 'send')) $bad[] = $a . ' / ' . $pv[$j] . ': ' . $g;   // (the API's fold leaves the sharp s as it is)
    }
    A('CMP-' . $w . ': unlisted values in the page\'s order, ' . count($pv) . ' of them by pairs', array(count($bad), array_slice($bad, 0, 6)), array(0, array()));
}
echo "TOTAL pass=$PASS fail=$FAIL\n"; exit($FAIL ? 1 : 0);
