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
A('AO-data', $names($api('CODE')), array('[Blank]', '10', '2026-05-01', '9', 'apple', 'Call the PI', 'R&D <b>', 'Zeta'));   // a data column: as before
// the scheduled send's order, of the same rows
$GLOBALS['DB']['marks'] = array();
foreach (array('asc', 'desc') as $dir) {
    t_store($store); $GLOBALS['penumbra_jt_resolver_memo'] = array();
    $r = t_run($rows, t_state($F, $vo, $st('__JOURNAL_FIELD__nextstep', $dir, array())));
    A('AO-send-' . $dir, $names($api('__JOURNAL_FIELD__nextstep', $dir)), $names($r['data']));
}
echo "TOTAL pass=$PASS fail=$FAIL\n"; exit($FAIL ? 1 : 0);
