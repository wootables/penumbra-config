<?php
// php api_one.php <mirror> <build> <job.json>: index.php's own ?json=1 steps on the job's rows; prints the answer (JSON)
require __DIR__ . '/boot_sched.php';
$J = json_decode(file_get_contents($argv[3]), true);
$_GET = array_merge(array('id' => 'rpt', 'json' => '1'), $J['get']);
$_SERVER['QUERY_STRING'] = http_build_query($_GET); $_SERVER['REQUEST_URI'] = '/index.php?' . $_SERVER['QUERY_STRING'];
$GLOBALS['DB']['fields'] = $J['db']; if (isset($J['marks'])) $GLOBALS['DB']['marks'] = $J['marks'];
$rows = $J['rows']; $state = $J['state'];
$report_id_lookup = 'rpt'; $currentUserKey = 'jdoe'; $pnbApiSentSql = 'SELECT ID FROM T ORDER BY 1'; $pnbWantPlain = !empty($_GET['plain']) || (isset($_GET['format']) && $_GET['format'] === 'csv'); $pnbApiIgnored = array(); $pnbApiRepeated = array(); $pnbCapProbe = false; $userGrants = array(); $isAdmin = false;
$meta = array(); foreach (array_keys($rows[0]) as $k) $meta[] = array('name' => $k, 'type' => 'VARCHAR2');
$raw_json = json_encode(array('data' => $rows, 'columns_meta' => $meta));
ob_start(function ($b) { return $b; });
require APP . '/api_tail.php';
