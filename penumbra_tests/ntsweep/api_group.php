<?php
// One API answer: api.php <app dir> <spec.json>. spec: {get: {...}, rows: [...], fields: [...], store: {...}, marks: [...], state: {...}, vo: {...}}
$spec = json_decode(file_get_contents($argv[2]), true);
require __DIR__ . '/boot_group.php';
$_GET = array_merge(array('id' => 'rpt', 'json' => '1'), isset($spec['get']) ? $spec['get'] : array());
$_SERVER['QUERY_STRING'] = http_build_query($_GET); $_SERVER['REQUEST_URI'] = '/index.php?' . $_SERVER['QUERY_STRING'];
t_store(isset($spec['store']) ? $spec['store'] : array());
$GLOBALS['DB']['marks'] = isset($spec['marks']) ? $spec['marks'] : array();
$GLOBALS['DB']['notes'] = array();
$state = t_state(isset($spec['fields']) ? $spec['fields'] : array(), array_merge(array('journalToggleWho' => false, 'journalRowNotes' => false), isset($spec['vo']) ? $spec['vo'] : array()),
    array_merge(array('reportTitle' => 'T'), isset($spec['state']) ? $spec['state'] : array()));
$report_id_lookup = 'rpt'; $currentUserKey = 'jdoe'; $pnbApiSentSql = 'SELECT ID FROM T ORDER BY 1';
$pnbWantPlain = !empty($_GET['plain']) || (isset($_GET['format']) && $_GET['format'] === 'csv');
$pnbApiIgnored = array(); $pnbApiRepeated = array(); $pnbCapProbe = false; $userGrants = array(); $isAdmin = false;
$meta = array();
foreach (isset($spec['cols']) ? $spec['cols'] : array_keys(reset($spec['rows'])) as $c) $meta[] = array('name' => $c, 'type' => 'VARCHAR2');
$raw_json = json_encode(array('data' => $spec['rows'], 'columns_meta' => $meta));
require APP . '/api_tail.php';
