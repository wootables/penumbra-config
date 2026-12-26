<?php
// The runner, the API and the cards of a mirror (mkmir.py) loaded as they are, on a database of the harness's own.
// $argv[1] = the mirror folder, $argv[2] = the build it came from (its plugins folder has the PDF library).
error_reporting(E_ALL); ini_set('display_errors', '1');
date_default_timezone_set('America/New_York');
define('PENUMBRA_RUNNER_LIB', true);
define('MIR', rtrim(str_replace('\\', '/', $argv[1]), '/')); define('BUILD', rtrim(str_replace('\\', '/', $argv[2]), '/'));
define('APP', MIR . '/app'); define('HERE', str_replace('\\', '/', __DIR__));
chdir(APP);
require APP . '/schedule_runner.php';
if (!defined('NO_API')) require_once APP . '/penumbra_api.php';
if (is_file(APP . '/penumbra_calc.php')) require_once APP . '/penumbra_calc.php';
$GLOBALS['DB'] = array('notes' => array()); $GLOBALS['Q'] = array();
$GLOBALS['theme_styles'] = penumbra_build_theme_styles();
$GLOBALS['email_header_themes'] = penumbra_build_email_header_themes();
if (!defined('PENUMBRA_GROUP_ROWID')) define('PENUMBRA_GROUP_ROWID', "\0pnb_rid");
if (!defined('PENUMBRA_GROUP_PATH_SEP')) define('PENUMBRA_GROUP_PATH_SEP', ' > ');
if (!defined('PENUMBRA_GROUP_OTHER_LABEL')) define('PENUMBRA_GROUP_OTHER_LABEL', '(Other)');
require_once APP . '/penumbra_cards_email.php';
$GLOBALS['pass'] = 0; $GLOBALS['fail'] = 0;
function chk($id, $ok, $detail = '') {
    if ($ok) { $GLOBALS['pass']++; echo 'ok  ', $id, "\n"; } else { $GLOBALS['fail']++; echo 'BUG ', $id, '  ', $detail, "\n"; }
}
function t_state($fields, $vo = array(), $top = array()) {
    $v = array('journalEnabled' => true, 'journalKeyColumns' => array('ID'), 'journalFields' => $fields, 'journalToggleWho' => false);
    foreach ($vo as $k => $x) $v[$k] = $x;
    return array_merge(array('viewOptions' => $v), $top);
}
function t_store($vals, $by = 'jdoe', $on = '2026-12-20') {
    $f = array();
    foreach ($vals as $key => $m) foreach ($m as $rk => $v) $f[] = array('TOGGLE_KEY' => $key, 'ROW_KEY' => (string)$rk, 'FIELD_VALUE' => $v, 'UPDATED_BY' => $by, 'UPDATED_ON' => $on);
    $GLOBALS['DB']['fields'] = $f;
}
/** The scheduled fetch's own steps after the rows came back, for rows given here (the finders' boot2.php) */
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
function t_email($r, $theme = 'theme-default') {
    return generate_report_html($r['data'], $r['viewMode'], $theme, 'T', false, '', true, null, '', '', '', null, array(), isset($r['groupAgg']) ? $r['groupAgg'] : null, array(), array());
}
/** Each row of an html's tables as "a | b | c" */
function t_rows($html) {
    preg_match_all('~<tr[^>]*>(.*?)</tr>~s', (string)$html, $m); $o = array();
    foreach ($m[1] as $x) { preg_match_all('~<t[hd][^>]*>(.*?)</t[hd]>~s', $x, $c); $o[] = implode(' | ', array_map(function ($v) { return trim(html_entity_decode(strip_tags($v), ENT_QUOTES, 'UTF-8')); }, $c[1])); }
    return $o;
}
/** The rows of an xlsx's sheets as text, and its sheet names */
function t_xlsx($bytes) {
    $f = (getenv('NT_OUT') ?: str_replace('\\', '/', sys_get_temp_dir())) . '/t_' . getmypid() . '.xlsx'; file_put_contents($f, $bytes);
    $z = new ZipArchive(); $z->open($f); $dec = function ($s) { return html_entity_decode($s, ENT_QUOTES | ENT_XML1, 'UTF-8'); };
    preg_match_all('/<sheet name="([^"]*)"/', $z->getFromName('xl/workbook.xml'), $m); $names = array_map($dec, $m[1]);
    $S = array(); $ss = $z->getFromName('xl/sharedStrings.xml');
    if ($ss !== false) { preg_match_all('#<si>(.*?)</si>#s', $ss, $m); $S = array_map(function ($s) use ($dec) { return $dec(strip_tags($s)); }, $m[1]); }
    $rows = array();
    for ($i = 1; $i <= count($names); $i++) {
        $sh = $z->getFromName('xl/worksheets/sheet' . $i . '.xml'); $g = array();
        preg_match_all('#<c r="([A-Z]+)(\d+)"([^>]*)>(.*?)</c>#s', (string)$sh, $c, PREG_SET_ORDER);
        foreach ($c as $k) { $val = trim(strip_tags(preg_replace('#<f>.*?</f>#s', '', $k[4]))); $g[$k[2]][$k[1]] = strpos($k[3], 't="s"') !== false ? $S[(int)$val] : $dec($val); }
        $rows[] = array_map(function ($r) { return implode(' | ', $r); }, $g);
    }
    $z->close(); unlink($f);
    return array('names' => $names, 'rows' => $rows);
}
/** The text a PDF draws: a page => a list of array(x, y from the top, text), in mm, as TCPDF writes it */
function t_pdf_text($pdf, $pageH) {
    $pages = array();
    // each stream by its stated length: a compressed page ending in "\r" lost that byte to the line end before "endstream" and was
    // no page at all (about one in 256; the first page holds the minute, so it came and went)
    preg_match_all('/\/Length (\d+)[^>]*>>\s*stream\r?\n/', $pdf, $m, PREG_OFFSET_CAPTURE);
    foreach ($m[0] as $i => $at) {
        $s = @gzuncompress(substr($pdf, $at[1] + strlen($at[0]), (int)$m[1][$i][0])); if ($s === false || (strpos($s, ' Td ') === false)) continue;
        preg_match_all('/BT ([\d.\-]+) ([\d.\-]+) Td.*?\[\((.*?)\)\] TJ ET/s', $s, $t, PREG_SET_ORDER); $p = array();
        foreach ($t as $x) {
            $raw = preg_replace_callback('/\\\\(.)/s', function ($k) { return $k[1] === 'r' ? "\r" : ($k[1] === 'n' ? "\n" : $k[1]); }, $x[3]);
            $p[] = array(round($x[1] * 25.4 / 72, 2), round($pageH - $x[2] * 25.4 / 72, 2), mb_convert_encoding($raw, 'UTF-8', 'UTF-16BE'));
        }
        if ($p) $pages[] = $p;
    }
    return $pages;
}
