<?php
// What evaluate_custom_condition() answers to a list of conditions (2026-12-25, setaside), for t_skiprand.py:   php_ t_skiprand.php <build> <cases.json> <out.json>
// cases.json: {sets: {name: [rows as query.php writes them]}, cases: [{set, cond, who: the recipient's values}]};  out.json: [answer, PHP's own messages, the condition with the values in it, the log's line]
$CASES = $argv[2]; $OUT = $argv[3]; $argv = array($argv[0], $argv[1], '~none');
$t = file_get_contents(__DIR__ . '/t_filtersrv.php');   // its start: the runner's functions with nothing behind them
eval(str_replace('__DIR__', var_export(__DIR__, true), substr($t, 5, strpos($t, 'foreach (glob(__DIR__') - 5)));
clean(); $J = json_decode(file_get_contents($CASES), true); $res = array();
foreach ($J['cases'] as $c) {
    $rows = $J['sets'][$c['set']]; $q = $c['cond']; $err = array();
    set_error_handler(function ($no, $m, $f, $l) use (&$err) { if (strpos($m, 'file_put_contents') === false) $err[] = $m . ' @' . basename($f) . ':' . $l; return true; });
    ob_start();
    try {
        if (isset($c['who'])) $q = function_exists('_sr_condition_recipient_vars') ? _sr_condition_recipient_vars($q, $c['who']) : _sr_substitute_recipient_vars_sql($q, $c['who']);
        $x = evaluate_custom_condition($q, $rows, $rows ? array_keys(reset($rows)) : array(), 'standard', array());
        $x = $x === null ? 'null' : ($x === true ? 'TRUE' : ($x === false ? 'false' : (string)$x));
    } catch (\Throwable $e) { $x = 'THROW ' . $e->getMessage(); }
    $log = trim(preg_replace('/^\[[^\]]*\]\s*/m', '', ob_get_clean()));
    restore_error_handler(); $res[] = array($x, array_values(array_unique($err)), $q, $log);
}
file_put_contents($OUT, json_encode($res, JSON_INVALID_UTF8_SUBSTITUTE));
