<?php
// The server's reading (penumbra_search.php) of the filter texts the page writes for odd values (table-4), in a data column and in a
// text column (journal_export.php's resolver over a fake database); and the old names of who / when columns (table-7) there.
// t_filterpage.py hands it the texts the build under test really writes; by itself it takes the list below.
//   php t_filterpage.php <build folder> [texts.json]     texts.json = { values: [[column, value, own row id, "=" text, ids, "!=" text, ids hidden, "contains" text, ids], ...],
//                                                   names: [[label, its "=" text, its "!=" text, its who column's], ...] }
error_reporting(E_ALL & ~E_DEPRECATED);
$build = rtrim(str_replace('\\', '/', $argv[1]), '/');
$pass = 0; $fail = 0;
function ok($id, $cond, $detail = '') { global $pass, $fail; if ($cond) $pass++; else $fail++; echo ($cond ? 'ok   ' : 'BUG  ') . $id . ($detail !== '' ? '  ' . $detail : '') . "\n"; }
set_error_handler(function ($no, $msg, $file, $line) { if (!(error_reporting() & $no)) return true; global $fail; $fail++; echo "BUG  PHP-notice  $msg at " . basename($file) . ":$line\n"; return true; }, E_ALL & ~E_DEPRECATED);
$GLOBALS['FIELDS'] = array();
function queryViaOci8($sql, $binds = array()) {
    if (stripos($sql, 'FROM PENUMBRA_REPORTS') !== false) return array(array('ID' => 7));
    if (strpos($sql, 'STATE = 2') !== false) return $GLOBALS['FIELDS'];
    return array();
}
require $build . '/journal_export.php';
require $build . '/penumbra_search.php';

$recs = isset($argv[2]) ? json_decode(file_get_contents($argv[2]), true) : null;
$names = is_array($recs) ? $recs['names'] : array(array('Next step', '{Next step} = //v//', '{Next step} != //v//', '{Next step set by} = //lee//'), array('Is it <30?', "'Is it <30?' = //v//", "'Is it <30?' != //v//", "'Is it <30? set by' = //lee//"));
if (is_array($recs)) $recs = $recs['values'];
if (!is_array($recs)) {   // the texts as the page writes them today, for the values the plain form cannot carry and a few it can
    $recs = array();
    foreach (array('QCOL', '{Next step}') as $c) foreach (array(
        array('Draft->Final', 'COL = //Draft->Final//', 'COL != //Draft->Final//', "COL 'Draft->Final'"),
        array('ROI>5%', 'COL = //ROI>5%//', 'COL != //ROI>5%//', "COL 'ROI>5%'"),
        array('ROI<5%', 'COL = //ROI<5%//', 'COL != //ROI<5%//', "COL 'ROI<5%'"),
        array('Ask "Jane" if it\'s OK', 'COL = //Ask "Jane" if it\'s OK//', 'COL != //Ask "Jane" if it\'s OK//', 'COL /Ask "Jane" if it\'s OK/'),
        array('/home/x', 'COL = /^\x2Fhome\x2Fx$/', 'COL != /^\x2Fhome\x2Fx$/', 'COL = /\x2Fhome\x2Fx/'),
        array('/home', "COL = '/home'", "COL != '/home'", "COL '/home'"),
        array('Empty', 'COL = //Empty//', 'COL != //Empty//', 'COL /Empty/'),
        array('{x}', 'COL = //{x}//', 'COL != //{x}//', 'COL /\{x\}/'),
        array('a=b', "COL = 'a=b'", "COL != 'a=b'", "COL 'a=b'"),
        array('<30', "COL = '<30'", "COL != '<30'", "COL '<30'"),
        array("Don't wait", 'COL = "Don\'t wait"', 'COL != "Don\'t wait"', 'COL "Don\'t wait"'),
        array('Smith, Jane', "COL = 'Smith, Jane'", "COL != 'Smith, Jane'", "COL 'Smith, Jane'"),
        array('Exempt', 'COL = Exempt', 'COL != Exempt', 'COL Exempt')) as $i => $t) {
        for ($k = 1; $k < 4; $k++) $t[$k] = $c . substr($t[$k], 3);
        $recs[] = array($c === 'QCOL' ? 'QCOL' : 'Next step', $t[0], 'R' . ($i + 1), $t[1], null, $t[2], null, $t[3], null);
    }
}
function kept($q, $rows, $res) { $o = array(); foreach (php_apply_search_filter($rows, 'standard', $q, null, $res) as $r) $o[] = $r['ID']; return $o; }
function field_row($key, $row, $v) { return array('TOGGLE_KEY' => $key, 'ROW_KEY' => $row, 'FIELD_VALUE' => $v, 'UPDATED_BY' => 'lee', 'UPDATED_ON' => '2026-12-18'); }
function state($fields) { return array('viewOptions' => array('journalEnabled' => true, 'journalKeyColumns' => array('ID'), 'journalToggles' => array(), 'journalToggleWho' => true, 'journalFields' => $fields)); }

foreach (array('QCOL' => 'data', 'Next step' => 'text') as $col => $kind) {
    $rows = array(); $n = 0; $GLOBALS['FIELDS'] = array();
    foreach ($recs as $r) if ($r[0] === $col) {
        $rows[] = array('ID' => $r[2], 'PI_NAME' => 'Lee', 'QCOL' => $kind === 'data' ? $r[1] : 'q'); $n++;
        if ($kind === 'text') $GLOBALS['FIELDS'][] = field_row('nextstep', $r[2], $r[1]);
    }
    $rows[] = array('ID' => 'RBLANK', 'PI_NAME' => 'Lee', 'QCOL' => '');
    $res = $kind === 'text' ? journalExportToggleResolver('rpt', state(array(array('key' => 'nextstep', 'type' => 'text', 'label' => 'Next step', 'oldLabels' => array('Todo')))), array('ID', 'PI_NAME', 'QCOL')) : null;
    $all = array_map(function ($r) { return $r['ID']; }, $rows);
    $bad = array('equals' => array(), 'notequals' => array(), 'contains' => array(), 'as-page' => array());
    foreach ($recs as $r) {
        // {ABC}: a recipient's detail, typed by hand, read as one on purpose. <none>: a data cell's tags are never read (page and server).
        if ($r[0] !== $col || $r[1] === '{ABC}' || ($kind === 'data' && $r[1] === '<none>')) continue;
        $eq = kept($r[3], $rows, $res); $hid = array_values(array_diff($all, kept($r[5], $rows, $res))); $has = kept($r[7], $rows, $res);
        if (!in_array($r[2], $eq, true)) $bad['equals'][] = $r[3] . ' -> ' . (implode(',', $eq) ?: 'none');
        if (!in_array($r[2], $hid, true) || count($hid) > 2) $bad['notequals'][] = $r[5] . ' hides ' . (count($hid) > 4 ? count($hid) . ' rows' : (implode(',', $hid) ?: 'none'));
        if (!in_array($r[2], $has, true)) $bad['contains'][] = $r[7] . ' -> ' . (implode(',', $has) ?: 'none');
        foreach (array(array($r[3], $eq, $r[4]), array($r[5], $hid, $r[6]), array($r[7], $has, $r[8])) as $p) {
            if ($p[2] !== null && $p[1] !== ($p[2] === '(none)' ? array() : explode(',', $p[2]))) $bad['as-page'][] = $p[0] . ' server ' . (implode(',', $p[1]) ?: 'none') . ' page ' . $p[2];
        }
    }
    ok("S-$kind-count", $n > 10, $n . ' values');
    foreach ($bad as $k => $list) ok("S-$kind-$k", !$list, implode(' | ', $list));
}

// table-6: a journal column's name as the page writes it, read here as there
$bad = array();
foreach ($names as $n) {
    $GLOBALS['FIELDS'] = array(field_row('k1', 'R1', 'v'), field_row('k1', 'R2', 'other'));
    $res = journalExportToggleResolver('rpt', state(array(array('key' => 'k1', 'type' => 'text', 'label' => $n[0]))), array('ID', 'TITLE'));
    $rows = array(array('ID' => 'R1', 'TITLE' => 'a'), array('ID' => 'R2', 'TITLE' => 'b'), array('ID' => 'R3', 'TITLE' => 'c'));
    foreach (array(1 => 'R1', 2 => 'R2,R3', 3 => 'R1,R2') as $i => $want) if (($g = implode(',', kept($n[$i], $rows, $res))) !== $want) $bad[] = $n[$i] . ' -> ' . ($g ?: 'none');
}
ok('S-names', !$bad, implode(' | ', $bad));

// the old names of a who / when column, here as on the page
$rows = array(array('ID' => 'R1', 'QCOL' => 'a'), array('ID' => 'R2', 'QCOL' => 'b'), array('ID' => 'R3', 'QCOL' => 'c'));
$GLOBALS['FIELDS'] = array(field_row('nextstep', 'R1', 'Call'), field_row('progress', 'R2', 'o1'), field_row('due', 'R3', '2026-12-25'));
$res = journalExportToggleResolver('rpt', state(array(array('key' => 'nextstep', 'type' => 'text', 'label' => 'Next step', 'oldLabels' => array('Todo')),
    array('key' => 'progress', 'type' => 'pick', 'label' => 'Progress', 'oldLabels' => array('Stage'), 'options' => array(array('id' => 'o1', 'label' => 'Done'))),
    array('key' => 'due', 'type' => 'date', 'label' => 'Due', 'oldLabels' => array('Deadline')))), array('ID', 'QCOL'));
$bad = array();
foreach (array('{Todo set by} = lee' => 'R1', '{Next step set by} = lee' => 'R1', '{Stage by} = lee' => 'R2', '{Deadline set by} = lee' => 'R3', '{Todo set on} >= 2026-12-01' => 'R1', '{Stage on} >= 2026-12-01' => 'R2', '{Deadline set on} >= 2026-12-01' => 'R3') as $q => $want)
    if (($g = implode(',', kept($q, $rows, $res))) !== $want) $bad[] = "$q -> " . ($g ?: 'none') . " want $want";
ok('S-oldnames', !$bad, implode(' | ', $bad));
echo "TOTAL pass=$pass fail=$fail\n";
exit($fail ? 1 : 0);
