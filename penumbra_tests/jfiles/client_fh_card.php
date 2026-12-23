<?php
// fhealth page check: the File storage card drawn from a made-up component by the app's own pnb_fh_card, with health.php's
// helpers lifted by brace-matching. Prints two cards as JSON: the first, and the one a refresh brings (other nights).
//   php client_fh_card.php <app dir>
error_reporting(E_ALL);
date_default_timezone_set('America/New_York');
$app = rtrim($argv[1], '/\\');
function lift($src, $head) {
    $p = strpos($src, $head);
    if ($p === false || strpos($src, $head, $p + 1) !== false) return '';
    $toks = token_get_all('<?php ' . substr($src, $p)); $out = ''; $d = 0; $st = false;
    for ($i = 1; $i < count($toks); $i++) {
        $t = $toks[$i]; $s = is_array($t) ? $t[1] : $t;
        $out .= $s;
        $open = ($s === '{' || (is_array($t) && ($t[0] === T_CURLY_OPEN || $t[0] === T_DOLLAR_OPEN_CURLY_BRACES)));
        if (!$st) { if ($open) { $st = true; $d = 1; } continue; }
        if ($open) $d++;
        elseif ($s === '}') { $d--; if ($d === 0) return $out; }
    }
    return '';
}
$HP = str_replace("\r\n", "\n", file_get_contents($app . '/health.php'));
foreach (array('pnb_h', 'pnb_dot', 'pnb_fold_btn', 'pnb_info', 'pnb_ago') as $fn) { $c = lift($HP, "function $fn("); if ($c === '') { fwrite(STDERR, "no $fn\n"); exit(1); } eval($c); }
require $app . '/penumbra_files_health.php';
$MB = 1048576;
function days($n, $from, $base, $step) { $o = array(); for ($i = 0; $i < $n; $i++) $o[] = array('d' => date('Y-m-d', strtotime($from . ' +' . $i . ' days')), 'bytes' => (int)($base + $i * $step + ($i % 5 === 3 ? 4 * $step : 0)), 'files' => 8 + intdiv($i, 4)); return $o; }
$top = array();
foreach (array(array(100, 'jjornl', 'Journal test report', 41943040 + 31778242, 4, 1, 41943040, 0, 0), array(200, 'acf-journal-trial', 'ACF journal trial', 2400000, 3, 0, 0, 1, 300000),
               array(300, 'int-col-mat-dev', 'Internal college matters <dev> & co', 900000, 2, 0, 0, 0, 0), array(301, '', '', 120000, 1, 0, 0, 0, 0),
               array(302, 'kk', 'A report with a long title that runs on well past the width of its column in the list', 64000, 1, 0, 0, 0, 0),
               array(303, 'zz', 'Small one', 2000, 1, 0, 0, 0, 0), array(304, 'yy', 'Smaller one', 1000, 1, 0, 0, 0, 0)) as $r) {
    $top[] = array('rid' => $r[0], 'id' => $r[1], 'title' => $r[2], 'gone' => $r[1] === '', 'files' => $r[4], 'bytes' => $r[3], 'versions' => $r[5], 'versions_bytes' => $r[6], 'deleted' => $r[7], 'deleted_bytes' => $r[8]);
}
$c = array('status' => 'ok', 'word' => 'OK', 'detail' => '', 'error' => null, 'warn_bytes' => 2147483648, 'over' => false, 'today' => '2026-12-19',
    'totals' => array('files' => 13, 'bytes' => 77300000, 'live' => 11, 'live_bytes' => 35000000, 'versions' => 1, 'versions_bytes' => 41943040, 'deleted' => 1, 'deleted_bytes' => 300000,
                      'held' => 0, 'held_bytes' => 0, 'copies' => 8, 'copies_bytes' => 320962, 'not_moved' => 0),
    'week' => array('files' => 4, 'bytes' => 74000000),
    'months' => pnb_fh_months_fill(array('2026-07' => array(1, 40000), '2026-09' => array(2, 120000), '2026-11' => array(7, 320962), '2026-12' => array(6, 76800000)), '2026-12-19'),
    'first_month' => '2026-07', 'top' => $top, 'reports' => 9, 'text' => array('ok' => 3, 'skip' => 5, 'failed' => 1, 'not read' => 2), 'text_error' => null,
    'daily' => days(40, '2026-11-10', 300000, 1900000), 'daily_since' => '2026-11-10',
    'uploads' => array('count' => 1, 'sent' => 24 * $MB, 'size' => 40 * $MB, 'oldest_secs' => 75, 'quiet_secs' => 3, 'swept' => 1, 'swept_bytes' => 60 * $MB, 'held' => 0, 'free' => 61.2 * 1073741824, 'folder' => true, 'error' => null),
    'backup' => array('dir' => 'D:\\Utilities\\PHP_penumbra\\penumbra_backups', 'files' => 5, 'bytes' => 1258291, 'capped' => false, 'free' => 48.1 * 1073741824, 'total' => 100 * 1073741824, 'error' => null, 'counted_at' => time()),
    'oracle' => array('at' => time() - 240, 'allowed' => true, 'ts' => 'NC_REPORTING', 'free_bytes' => 1976 * $MB, 'limit_bytes' => null, 'files_bytes' => 79 * $MB, 'why' => '', 'cached' => true), 'secs' => 0.2);
$c2 = $c; $c2['daily'] = days(12, '2026-12-08', 9000000, 5000000);   // what a refresh brings: other nights
echo json_encode(array('card' => pnb_fh_card($c), 'card2' => pnb_fh_card($c2), 'n1' => count($c['daily']), 'n2' => count($c2['daily'])));
