<?php
// The server checks of the worker "filtersrv" (2026-12-23, ntsweep): a typed value with "<", a condition that only looks like
// one on the journal's Notes, a journal column named like a nested table's sub-column, rows that share a key, a journal
// column on the right of a comparison, "= ?" - in task filters, the API, highlight rules, count(), skip conditions,
// pivot value filters and the group-summary filter.
//   php_ t_filtersrv.php <build dir> [ID prefix,...]     prints ok / BUG lines, last line TOTAL pass=N fail=M
error_reporting(E_ALL & ~E_DEPRECATED); ini_set('display_errors', '1');
date_default_timezone_set('America/New_York');
$BUILD = rtrim(str_replace('\\', '/', isset($argv[1]) ? $argv[1] : ''), '/');
if (!is_file($BUILD . '/schedule_runner.php')) { echo "usage: t_filtersrv.php <build dir>\n"; exit(2); }
$ONLY = isset($argv[2]) ? explode(',', $argv[2]) : array();
define('APP', (getenv('NT_OUT') ?: str_replace('\\', '/', sys_get_temp_dir())) . '/lib_' . getmypid());
@mkdir(APP, 0777, true);
register_shutdown_function(function () { foreach (glob(APP . '/*') as $f) @unlink($f); @rmdir(APP); });
foreach (glob($BUILD . '/*.php') as $f) if (basename($f) !== 'db_connection.php' && basename($f) !== 'index.php') copy($f, APP . '/' . basename($f));
file_put_contents(APP . '/db_connection.php', <<<'STUB'
<?php
$config = array();
if (!function_exists('penumbra_home')) { function penumbra_home() { return dirname(__DIR__) . '/home'; } }
function queryViaOci8($sql, $binds = array(), $callTimeoutMs = 0, $memBudgetBytes = 0) {
    if (stripos($sql, 'FROM PENUMBRA_REPORTS') !== false) return array(array('ID' => 7));
    if (strpos($sql, 'STATE = 2') !== false) return isset($GLOBALS['DB']['fields']) ? $GLOBALS['DB']['fields'] : array();
    if (strpos($sql, 'STATE = 1') !== false) return isset($GLOBALS['DB']['marks']) ? $GLOBALS['DB']['marks'] : array();
    if (stripos($sql, 'NOTE_TEXT') !== false && stripos($sql, 'FROM PENUMBRA_JOURNAL') !== false) return isset($GLOBALS['DB']['notes']) ? $GLOBALS['DB']['notes'] : array();
    return array();
}
STUB
);
define('PENUMBRA_RUNNER_LIB', true);
chdir(APP);
require APP . '/schedule_runner.php';
require_once APP . '/penumbra_api.php';
require_once APP . '/penumbra_calc.php';
require_once APP . '/penumbra_cards_email.php';
$GLOBALS['theme_styles'] = penumbra_build_theme_styles();
$GLOBALS['email_header_themes'] = penumbra_build_email_header_themes();
if (!defined('PENUMBRA_GROUP_ROWID')) define('PENUMBRA_GROUP_ROWID', "\0pnb_rid");
if (!defined('PENUMBRA_GROUP_PATH_SEP')) define('PENUMBRA_GROUP_PATH_SEP', ' > ');
if (!defined('PENUMBRA_GROUP_OTHER_LABEL')) define('PENUMBRA_GROUP_OTHER_LABEL', '(Other)');

$PASS = 0; $FAIL = 0;
function ck($id, $got, $want) {
    global $PASS, $FAIL, $ONLY;
    if ($ONLY) { $in = false; foreach ($ONLY as $o) if ($o !== '' && strpos($id, $o) === 0) $in = true; if (!$in) return; }
    $ok = ($got === $want);
    if ($ok) $PASS++; else $FAIL++;
    echo $ok ? 'ok   ' : 'BUG  ', $id, $ok ? '' : '   got ' . (is_string($got) ? $got : json_encode($got)) . '   want ' . (is_string($want) ? $want : json_encode($want)), "\n";
}
$GLOBALS['DB'] = array();
/** a report's state: journal on, key ID; $vo more view options, $top more of the state */
function st($fields, $vo = array(), $top = array()) {
    $v = array('journalEnabled' => true, 'journalKeyColumns' => array('ID'), 'journalFields' => $fields);
    foreach ($vo as $k => $x) $v[$k] = $x;
    return array_merge(array('viewOptions' => $v), $top);
}
function store($vals, $by = 'jdoe', $on = '2026-12-20') {
    $f = array();
    foreach ($vals as $key => $m) foreach ($m as $rk => $v) $f[] = array('TOGGLE_KEY' => $key, 'ROW_KEY' => (string)$rk, 'FIELD_VALUE' => $v, 'UPDATED_BY' => $by, 'UPDATED_ON' => $on);
    $GLOBALS['DB']['fields'] = $f;
}
function marks($m, $by = 'lee', $on = '2026-12-21') {
    $f = array();
    foreach ($m as $key => $rks) foreach ($rks as $rk) $f[] = array('TOGGLE_KEY' => $key, 'ROW_KEY' => (string)$rk, 'UPDATED_BY' => $by, 'UPDATED_ON' => $on);
    $GLOBALS['DB']['marks'] = $f;
}
function notes($m) {   // row key => text
    $f = array(); $i = 0;
    foreach ($m as $rk => $t) { $i++; $f[] = array('ID' => $i, 'PARENT_ID' => null, 'ROW_KEY' => (string)$rk, 'NOTE_TEXT' => $t, 'CREATED_BY' => 'pdoe', 'CREATED_AT' => '2026-12-20 09:0' . $i . ':00',
        'CREATED_ON' => '2026-12-20', 'AUTHOR' => 'Pat Doe', 'IS_PRIVATE' => 0, 'VISIBILITY' => null, 'STATUS' => 0, 'STATE' => 0); }
    $GLOBALS['DB']['notes'] = $f;
}
function clean() { $GLOBALS['DB'] = array(); _snippet_journal_toggles(false); if (function_exists('_search_nested_qual')) _search_nested_qual(false); }
/** The scheduled fetch's own steps after the rows came back (execute_scheduled_report), for rows given here */
function run($rows, $state, $rid = 'rpt') {
    _search_nested_qual(false);
    $flat_rows = $rows; $jcols = array(); $wcols = array(); $res = null;
    if (!empty($state['pivot'])) {
        $res = journalExportToggleResolver($rid, $state, array_keys(reset($flat_rows)));
        if (is_array($res)) $res['dupKeys'] = journalExportDupKeys($res, $flat_rows);
    } else {
        $jt = journalExportToggleColumns($rid, $state, $flat_rows);
        $jcols = $jt['colNames']; $wcols = isset($jt['whoNames']) ? $jt['whoNames'] : array(); $res = $jt['resolver'];
    }
    if ($res && !empty($state['groupBy'])) $state['groupBy'] = penumbra_sched_toggle_group_by($state['groupBy'], $res);
    if ($res) $state = penumbra_sched_toggle_summaries($state, $res);
    if ($res) { $o = journalExportFieldSortOrders(isset($state['customSortOrders']) ? $state['customSortOrders'] : array(), $res); if ($o) $state['customSortOrders'] = $o; }
    if ($res && !empty($state['sortCriteria'])) $state['sortCriteria'] = journalExportMapSortCriteria($state['sortCriteria'], $res);
    penumbra_sched_toggle_cols($jcols);
    penumbra_sched_notes_col(($res && !empty($res['notesName'])) ? $res['notesName'] : '');
    _snippet_journal_toggles($res ? $res : false);
    penumbra_sched_jrn_hidden_reset(); penumbra_cards_hidden_reset(); penumbra_nest_hidden_reset();
    _snippet_set_expanded_columns(false);
    $screen = penumbra_sched_journal_screen_order($res, array_merge($jcols, $wcols));
    $p = apply_state_logic($flat_rows, $state, $screen);
    return array_merge($state, $p, array('rawData' => $rows, 'journalToggleCols' => $screen, 'journalToggleResolver' => $res));
}
function ids($rows) { $o = array(); foreach ((array)$rows as $r) if (is_array($r) && isset($r['ID'])) $o[] = $r['ID'] . (isset($r['N']) ? '/' . $r['N'] : ''); return implode(' ', $o); }
function gids($r) {   // a send's rows, group by group when it is grouped
    if ($r['viewMode'] !== 'grouped') return ids($r['data']);
    $o = array();
    foreach ($r['data'] as $k => $g) { $x = array(); array_walk_recursive($g, function ($v, $c) use (&$x) { if ($c === 'ID') $x[] = $v; }); $o[] = $k . ': ' . implode(',', $x); }
    return implode(' | ', $o);
}
/** a task's filter; the resolver as a send has it (its shared keys worked out) */
function flt($rows, $state, $q, &$res = null) {
    _search_nested_qual(false);
    $res = journalExportToggleResolver('rpt', $state, array_keys($rows[0]));
    if (is_array($res)) $res['dupKeys'] = journalExportDupKeys($res, $rows);
    return ids(php_apply_search_filter($rows, 'standard', $q, null, $res));
}
function api($rows, $state, $q) {   // &search= : the rows carry the journal's columns
    _search_nested_qual(false);
    $r2 = $rows; $jt = journalExportToggleColumns('rpt', $state, $r2);
    return ids(php_apply_search_filter($r2, 'standard', $q, null, $jt['resolver']));
}
function send($rows, $state, $q) { return gids(apply_search_filter_via_raw(run($rows, $state), $q)); }
function email($r) { return generate_report_html($r['data'], $r['viewMode'], 'theme-default', 'T', false, '', true, null, '', '', '', null, array(), isset($r['groupAgg']) ? $r['groupAgg'] : null, array(), array()); }
/** the IDs of the rows an e-mail paints red for a highlight rule */
function hl($rows, $state, $c) {
    $all = array(); foreach (array_keys($rows[0]) as $i => $n) $all[] = $i;
    $state = array_merge($state, array('columnOrder' => array_merge(array('#'), $all), 'visibleColumns' => array_merge(array('#'), $all),
        'columnHighlights' => array('ID' => array(array('id' => 'h1', 'w' => $c, 'css' => 'background-color: #ff0000', 'row' => false)))));
    $h = email(run($rows, $state)); $hit = array();
    preg_match_all('~<tr style=\'background-color: ([^;]*);[^\']*\'>(.*?)</tr>~s', $h, $m, PREG_SET_ORDER);
    foreach ($m as $x) { $id = preg_match('~[PR]-?\d+~', $x[2], $i) ? $i[0] : '?'; if (stripos($x[0], 'ff0000') !== false) $hit[] = $id; }
    return implode(' ', $hit);
}
function cnt($rows, $state, $c, $fn = 'count') { $r = run($rows, $state); return _snippet_dispatch($fn, array($c), $r['data'], array_keys($r['data'][0]), 'standard'); }
function skip_($rows, $state, $c) { $r = run($rows, $state); return evaluate_custom_condition($c, $r['rawData'], array_keys($r['rawData'][0]), 'standard', array()); }
/** a pivot's grand total of AMT with a value filter */
function pv($rows, $state, $f, $by = 'DEPT') {
    $pv = array('rows' => array($by), 'cols' => array(), 'vals' => 'AMT', 'agg' => array('sum'), 'aggFilters' => array($f), 'totalColAggs' => null, 'totalRowAggs' => null);
    run($rows, array_merge($state, array('pivot' => $pv)));
    $h = generate_pivot_html($rows, $pv, 'theme-default', true);
    preg_match_all('~<tr[^>]*>(.*?)</tr>~s', $h, $m); $o = array();
    foreach ($m[1] as $x) { preg_match_all('~<t[hd][^>]*>(.*?)</t[hd]>~s', $x, $c); $o[] = implode('=', array_map(function ($v) { return trim(html_entity_decode(strip_tags($v), ENT_QUOTES, 'UTF-8')); }, $c[1])); }
    return implode('  ', array_slice($o, 1));
}
foreach (glob(__DIR__ . '/t_filtersrv_*.inc') as $_f) require $_f;
echo "TOTAL pass=$PASS fail=$FAIL\n";
exit($FAIL ? 1 : 0);
