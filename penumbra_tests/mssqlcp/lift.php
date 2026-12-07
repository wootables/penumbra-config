<?php
// mssqlcp suite helper: lift named functions AND classes out of app files by tokenizer, without running the files.
// $STAGE = the app under test (run.py --app, default the live webroot); $LIVE = the code from BEFORE mssqlcp, from git
// (run.py --base, extracted into %TEMP%) - the "base:" checks read the old behavior there.
function pnb_lift_defs($file, array $names) {
    $src = file_get_contents($file);
    if ($src === false) { fwrite(STDERR, "cannot read $file\n"); exit(3); }
    $toks = token_get_all($src);
    $out = array();
    $n = count($toks);
    for ($i = 0; $i < $n; $i++) {
        if (!is_array($toks[$i]) || ($toks[$i][0] !== T_FUNCTION && $toks[$i][0] !== T_CLASS)) continue;
        $j = $i + 1;
        while ($j < $n && is_array($toks[$j]) && $toks[$j][0] === T_WHITESPACE) $j++;
        if (!($j < $n && is_array($toks[$j]) && $toks[$j][0] === T_STRING && in_array($toks[$j][1], $names, true))) continue;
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
    return $out;
}
/** Lift and eval; $rename maps name => new name (a function's or a class's own name). */
function pnb_lift_load($file, array $names, $rename = array()) {
    $defs = pnb_lift_defs($file, $names);
    foreach ($names as $nm) {
        if (!isset($defs[$nm])) { fwrite(STDERR, "NOT FOUND: $nm in $file\n"); exit(3); }
        $code = $defs[$nm];
        $to = isset($rename[$nm]) ? $rename[$nm] : $nm;
        if ($to !== $nm) $code = preg_replace('/^(function|class)\s+' . preg_quote($nm, '/') . '\b/', '$1 ' . $to, $code, 1);
        if (function_exists($to) || class_exists($to, false)) continue;
        eval($code);
    }
}
function pnb_has_def($file, $name) {
    $d = pnb_lift_defs($file, array($name));
    return isset($d[$name]);
}
$STAGE = rtrim(str_replace('\\', '/', getenv('PNB_APP') ?: '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'), '/') . '/';
$LIVE  = getenv('PNB_BASE') ? rtrim(str_replace('\\', '/', getenv('PNB_BASE')), '/') . '/' : null;
if ($LIVE === null) { fwrite(STDERR, "PNB_BASE (the pre-mssqlcp copy) is not set: run the suite through run.py\n"); exit(3); }
// (mssqlcp2) $LIVE2 = the code from BEFORE mssqlcp2 (run.py --base2, default 0638ec8 = mssqlcp): the "mssqlcp:" checks
$LIVE2 = getenv('PNB_BASE2') ? rtrim(str_replace('\\', '/', getenv('PNB_BASE2')), '/') . '/' : null;
$PASS = 0; $FAIL = 0;
function ok($c, $label, $got = null) {
    global $PASS, $FAIL;
    if ($c) { $PASS++; echo "  ok   $label\n"; }
    else { $FAIL++; echo "  FAIL $label" . ($got !== null ? '  got: ' . (is_string($got) ? $got : json_encode($got, JSON_INVALID_UTF8_SUBSTITUTE)) : '') . "\n"; }
}
function done() { global $PASS, $FAIL; echo "PASS $PASS   FAIL $FAIL\n"; exit($FAIL ? 1 : 0); }
/** Bytes as hex, for messages and comparisons */
function hx($s) { return strtoupper(bin2hex((string)$s)); }
