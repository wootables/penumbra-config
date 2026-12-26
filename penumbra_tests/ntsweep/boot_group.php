<?php
// Loads a build's app folder (mkapp.py) as a library: the scheduler's code, the API's, the journal's. APPDIR: argv[1].
error_reporting(E_ALL); ini_set('display_errors', '1');
date_default_timezone_set('America/New_York');
define('PENUMBRA_RUNNER_LIB', true);
define('APP', str_replace('\\', '/', realpath($argv[1])));
chdir(APP);
require APP . '/schedule_runner.php';
require_once APP . '/penumbra_api.php';
if (is_file(APP . '/penumbra_calc.php')) require_once APP . '/penumbra_calc.php';
$GLOBALS['theme_styles'] = penumbra_build_theme_styles();
$GLOBALS['email_header_themes'] = penumbra_build_email_header_themes();
if (!defined('PENUMBRA_GROUP_ROWID')) define('PENUMBRA_GROUP_ROWID', "\0pnb_rid");
if (!defined('PENUMBRA_GROUP_PATH_SEP')) define('PENUMBRA_GROUP_PATH_SEP', ' > ');
if (!defined('PENUMBRA_GROUP_OTHER_LABEL')) define('PENUMBRA_GROUP_OTHER_LABEL', '(Other)');
$GLOBALS['DB'] = array(); $GLOBALS['Q'] = array();
/** A report state with these tracking fields */
function t_state($fields, $vo = array(), $top = array()) {
    $v = array('journalEnabled' => true, 'journalKeyColumns' => array('ID'), 'journalFields' => $fields);
    foreach ($vo as $k => $x) $v[$k] = $x;
    return array_merge(array('viewOptions' => $v), $top);
}
/** The stored values: array(field key => array(row key => stored value)) */
function t_store($vals, $by = 'jdoe', $on = '2026-12-20') {
    $f = array();
    foreach ($vals as $key => $m) foreach ($m as $rk => $v) $f[] = array('TOGGLE_KEY' => $key, 'ROW_KEY' => (string)$rk, 'FIELD_VALUE' => $v, 'UPDATED_BY' => $by, 'UPDATED_ON' => $on);
    $GLOBALS['DB']['fields'] = $f;
}
/** The scheduled fetch's own steps after the rows came back (execute_scheduled_report), for the rows given */
function t_run($rows, $state, $report_id = 'rpt') {
    $flat_rows = $rows; $jcols = array(); $wcols = array(); $res = null;
    $jt = journalExportToggleColumns($report_id, $state, $flat_rows);
    $jcols = $jt['colNames']; $wcols = isset($jt['whoNames']) ? $jt['whoNames'] : array(); $res = $jt['resolver'];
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
