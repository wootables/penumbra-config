<?php
// usage: n1.php <dir>: a bare word over rows whose journal columns come from a resolver
error_reporting(E_ALL & ~E_DEPRECATED & ~E_NOTICE);
$dir = $argv[1];
require $dir . '/penumbra_search.php';
if (!function_exists('journalExportToggleRowValues')) { function journalExportToggleRowValues($r, $row) { return $r['vals'][$row['ID']]; } }
$res = array('colNames' => array('DONE'), 'whoNames' => array('NEXT STEP', 'NEXT STEP SET BY', 'STATUS', 'REVIEWER', 'DUE'),
  'whoMeta' => array(array('name' => 'NEXT STEP', 'key' => 'nextstep', 'kind' => 'field', 'type' => 'text'), array('name' => 'NEXT STEP SET BY', 'key' => 'nextstep', 'kind' => 'by', 'field' => true),
    array('name' => 'STATUS', 'key' => 'status', 'kind' => 'field', 'type' => 'pick'), array('name' => 'REVIEWER', 'key' => 'reviewer', 'kind' => 'field', 'type' => 'lookup'), array('name' => 'DUE', 'key' => 'due', 'kind' => 'field', 'type' => 'date')),
  'vals' => array(1 => array('DONE' => '1', 'NEXT STEP' => 'Call the PI', 'NEXT STEP SET BY' => 'smithj', 'STATUS' => 'Waiting', 'REVIEWER' => '', 'DUE' => '2026-12-25'),
    2 => array('DONE' => '', 'NEXT STEP' => '', 'NEXT STEP SET BY' => '', 'STATUS' => '', 'REVIEWER' => 'Smith, Jane', 'DUE' => ''),
    3 => array('DONE' => '', 'NEXT STEP' => 'Send forms', 'NEXT STEP SET BY' => 'lee', 'STATUS' => 'Waiting', 'REVIEWER' => '', 'DUE' => '')));
$rows = array(array('ID' => 1, 'TITLE' => 'Alpha'), array('ID' => 2, 'TITLE' => 'Beta call'), array('ID' => 3, 'TITLE' => 'Gamma'));
foreach (array('call' => '1,2', 'smith' => '2', 'waiting' => '', '2026' => '', '!= "Send forms"' => '1,2', 'Next step = "Call the PI"' => '1', 'call and Status = Waiting' => '1', 'gamma' => '3') as $q => $want) {
  $out = php_apply_search_filter($rows, 'standard', $q, null, $res);
  $got = implode(',', array_map(function ($r) { return $r['ID']; }, $out));
  echo ($got === $want ? 'ok  ' : 'BUG '), $q, ' -> [', $got, '] want [', $want, "]\n";
}
