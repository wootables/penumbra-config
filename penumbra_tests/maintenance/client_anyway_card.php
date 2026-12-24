<?php
// The Maintenance card's rows as health.php draws them (its own lines), for client_anyway.py: the clean-up stopped on purpose, the
// expiry emails ended well, the directory job stopped by its own guard.   php -n client_anyway_card.php <app dir>  -> JSON {card, waits}
date_default_timezone_set('America/New_York');
$app = rtrim(isset($argv[1]) ? $argv[1] : '.', '/\\');
require $app . '/penumbra_maintenance.php';
function pnb_h($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
$s = str_replace("\r\n", "\n", (string)file_get_contents($app . '/health.php'));
$a = strpos($s, '    <div class="pnb-rows pnb-rows-jobs"'); $b = $a === false ? false : strpos($s, '    <?php /* The three newest runs', $a);
if ($b === false) { echo 'the rows are not in health.php'; exit(1); }
$rows = substr($s, $a, $b - $a);
$st = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_any_' . getmypid(); @mkdir($st);
$all = array_intersect_key(penumbra_maintenance_jobs(), array('people_sync' => 1, 'files_purge' => 1, 'files_expiry' => 1));
foreach (array('people_sync' => 2, 'files_purge' => 2, 'files_expiry' => 0) as $n => $x) penumbra_maintenance_result_write($n, $st, array('finished' => date('Y-m-d') . ' 03:15:09', 'exit' => $x, 'secs' => 0.4, 'error' => null, 'reason' => 'scheduled'));
penumbra_maintenance_checks_write('files_purge', array('60 of 70 files would be removed at once, more than half of them. It stopped on purpose: nothing was removed. Look at Deleted files first (a journal\'s Files tab). If they may all go, "Run anyway" beside this job on the Health page removes them. It asks again each night.'), $st);
$draw = function () use ($rows, $st, $all) {
    $cfg = array('people_sync' => '05:30', 'files_purge' => '03:15', 'files_expiry' => '05:45');
    $mJobs = penumbra_maintenance_status($cfg, date('Y-m-d') . ' 12:00', penumbra_maintenance_read_controls($cfg, $all, $st), $all)['jobs'];
    ob_start(); eval('?>' . $rows); return ob_get_clean();
};
$out = array('card' => $draw());
penumbra_maintenance_request_force('files_purge', $st); $out['waits'] = $draw();
foreach (glob($st . DIRECTORY_SEPARATOR . '*') as $f) @unlink($f);
@rmdir($st);
echo json_encode($out);
