<?php
// Lift named functions out of app files by tokenizer, without running the files. $STAGE = the patched copies,
// $LIVE = the live site (read-only).
function pnb_lift_functions($file, array $names) {
    $src = file_get_contents($file);
    $toks = token_get_all($src);
    $out = array();
    $n = count($toks);
    for ($i = 0; $i < $n; $i++) {
        if (is_array($toks[$i]) && $toks[$i][0] === T_FUNCTION) {
            $j = $i + 1;
            while ($j < $n && is_array($toks[$j]) && $toks[$j][0] === T_WHITESPACE) $j++;
            if ($j < $n && is_array($toks[$j]) && $toks[$j][0] === T_STRING && in_array($toks[$j][1], $names, true)) {
                $name = $toks[$j][1];
                $code = '';
                $depth = 0; $started = false;
                for ($k = $i; $k < $n; $k++) {
                    $t = $toks[$k];
                    $s = is_array($t) ? $t[1] : $t;
                    $code .= $s;
                    if ($s === '{' || (is_array($t) && ($t[0] === T_CURLY_OPEN || $t[0] === T_DOLLAR_OPEN_CURLY_BRACES))) { $depth++; $started = true; }
                    elseif ($s === '}') { $depth--; if ($started && $depth === 0) break; }
                }
                if (!isset($out[$name])) $out[$name] = $code;
            }
        }
    }
    return $out;
}
function pnb_lift_load($file, array $names, $rename = array()) {
    $fns = pnb_lift_functions($file, $names);
    foreach ($names as $nm) {
        if (!isset($fns[$nm])) { fwrite(STDERR, "NOT FOUND: $nm in $file\n"); exit(3); }
        $code = $fns[$nm];
        if (isset($rename[$nm])) $code = preg_replace('/function\s+' . $nm . '\s*\(/', 'function ' . $rename[$nm] . '(', $code, 1);
        $fname = isset($rename[$nm]) ? $rename[$nm] : $nm;
        if (function_exists($fname)) continue;
        eval($code);
    }
}
// The text between two markers (each must occur once), markers included or not
function pnb_cut($src, $from, $to, $incFrom = true, $incTo = false) {
    if (substr_count($src, $from) !== 1) { fwrite(STDERR, "cut: start marker count " . substr_count($src, $from) . ": $from\n"); exit(3); }
    $a = strpos($src, $from);
    $b = strpos($src, $to, $a + strlen($from));
    if ($b === false) { fwrite(STDERR, "cut: end marker missing: $to\n"); exit(3); }
    $s = $incFrom ? $a : $a + strlen($from);
    $e = $incTo ? $b + strlen($to) : $b;
    return substr($src, $s, $e - $s);
}
// $STAGE: the app under test (run.py --app, default the live site). $LIVE: the code from BEFORE impfix8 (run.py
// extracts it from git, default commit 903b026) - the "live:" / "live contrast:" checks read the old behavior there.
$STAGE = rtrim(str_replace('\\', '/', getenv('PNB_APP') ?: '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'), '/') . '/';
$LIVE  = getenv('PNB_BASE') ? rtrim(str_replace('\\', '/', getenv('PNB_BASE')), '/') . '/' : null;
if ($LIVE === null) { fwrite(STDERR, "PNB_BASE (the pre-impfix8 copy) is not set: run the suite through run.py\n"); exit(3); }
$PASS = 0; $FAIL = 0;
function ok($c, $label, $got = null) {
    global $PASS, $FAIL;
    if ($c) { $PASS++; echo "  ok   $label\n"; }
    else { $FAIL++; echo "  FAIL $label" . ($got !== null ? '  got: ' . (is_string($got) ? $got : json_encode($got)) : '') . "\n"; }
}
function done() { global $PASS, $FAIL; echo "PASS $PASS   FAIL $FAIL\n"; exit($FAIL ? 1 : 0); }
