<?php
/**
 * sumdec suite, second file (2026-12-21, sumdec2): the scheduled outputs read a cell's text ONCE where a group's LABEL,
 * a group's SUMMARY and the workbook's footer name it - query.php hands every cell over htmlspecialchars()-encoded, a
 * value split by a delimiter is decoded by the split itself, a nested @@JSON value is never encoded.
 *   L-*  group labels: the PDF's heading (three sites in the task loop, lifted from the runner's text and run here, then
 *        printed through the real plugin), the email's bands (a plain level, a split level as the leaf and as an
 *        ancestor), the workbook's outline bands and sheet names, the card email's section names
 *   G-*  a group summary ("Mode of ..."): over a nested table's values, over a link column (Mode / Sum / Distinct),
 *        as the email's band and the PDF's heading print it
 *   X-*  the workbook's footer against the email's (renderTotalRow) over link columns: Distinct, Sum, Min, Max
 * The custom ORDER's checks are nestsort's (R-amp*, J-customTyped, A-*).
 *   php test_sumdec2.php <mirror.php> <schedule_runner.php> <pdf_generator.php> <tcpdf.php> <themes_config.php>
 *                        <penumbra_search.php> <penumbra_calc.php> <penumbra_cards_email.php>
 * The runner is NEVER required (Oracle, mail): its functions come from the mirror. Prints "  PASS|FAIL  <id>  <detail>".
 */
error_reporting(E_ALL);
list(, $MIR, $RUNSRC, $PDFP, $TCPDF, $THM, $SRCH, $CALC, $CARDS) = $argv + array_fill(0, 9, '');
$out = array();
function ok($id, $pass, $detail = '') { global $out; $out[] = sprintf("  %s  %-24s %s", $pass ? 'PASS' : 'FAIL', $id, $pass ? '' : $detail); }
function J($v) { return json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); }
if (!class_exists('ZipArchive')) {
    class ZipArchive {
        const OVERWRITE = 8; const CREATE = 1;
        public static $entries = array();
        public function open($f, $flags = 0) { self::$entries = array(); return true; }
        public function addFromString($name, $content) { self::$entries[$name] = $content; return true; }
        public function close() { return true; }
    }
}
$WARN = array(); $PLUGIN = '';
set_error_handler(function ($no, $msg, $file, $line) use (&$WARN, $MIR, $CARDS, &$PLUGIN) {
    $f = realpath($file);
    if (!($no & (E_DEPRECATED | E_USER_DEPRECATED)) && ($f === realpath($MIR) || $f === realpath($CARDS) || ($PLUGIN !== '' && $f === realpath($PLUGIN)))) $WARN[] = basename($file) . ':' . $line . ' ' . $msg;
    return true;
});
if (is_file($CALC)) require_once $CALC;
if (is_file($SRCH) && !function_exists('_search_decode_entities')) require_once $SRCH;
require $MIR;
if (is_file($THM)) require_once $THM;
if (is_file($CARDS)) require_once $CARDS;
$theme_styles = function_exists('penumbra_build_theme_styles') ? penumbra_build_theme_styles() : array();
if (function_exists('penumbra_build_email_header_themes')) $GLOBALS['email_header_themes'] = penumbra_build_email_header_themes();   // the runner's top level sets it
$GLOBALS['theme_styles'] = $theme_styles;
$total_exemptions = array(); $GLOBALS['total_exemptions'] = array();
$RUN = is_file($RUNSRC) ? file_get_contents($RUNSRC) : '';

// ---- the rows, as query.php hands them: every cell htmlspecialchars()-encoded but an @@HTML / @@JSON one -------------
// LIT: a plain level whose text SPELLS an entity ("AT&amp;T": decoded once it reads AT&amp;T, twice AT&T)
// LIST: a list split by '|' (its pieces: AT&amp;T, Verizon, O'Brien, R&D; a ';' list would split the text's own ';')
// LINK / LNUM / LMIN / LMAX: link columns (their text: Alpha, Beta; 1,000 ...)
// NEST: a nested table; its SUB values are never encoded ("R&D <x>", the text "AT&amp;T")
$db = array(
    array('ID' => '1', 'STATUS' => 'Open',   'LIT' => 'AT&amp;T', 'LIST' => 'AT&amp;T|Verizon', 'LINK' => '@@HTML<a href="#1">Alpha</a>',
          'LNUM' => '@@HTML<a href="?id=1">1,000</a>', 'LMIN' => '@@HTML<a href="?id=1">1,000</a>', 'LMAX' => '@@HTML<a href="?id=1">1,000</a>',
          'AMT' => '$1,000.00', 'NEST' => '@@JSON[{"SUB":"R&D <x>"},{"SUB":"AT&amp;T"}]'),
    array('ID' => '2', 'STATUS' => 'Open',   'LIT' => 'AT&amp;T', 'LIST' => "AT&amp;T|O'Brien", 'LINK' => '@@HTML<a href="#2">Alpha</a>',
          'LNUM' => '@@HTML<a href="?id=2">2,000</a>', 'LMIN' => '@@HTML<a href="?id=2">2,000</a>', 'LMAX' => '@@HTML<a href="?id=2">2,000</a>',
          'AMT' => '$2,000.00', 'NEST' => '@@JSON[{"SUB":"R&D <x>"}]'),
    array('ID' => '3', 'STATUS' => 'Closed', 'LIT' => 'R&D',      'LIST' => 'R&D|Verizon',      'LINK' => '@@HTML<a href="#3">Beta</a>',
          'LNUM' => '@@HTML<a href="?id=3">3,000</a>', 'LMIN' => '@@HTML<a href="?id=3">3,000</a>', 'LMAX' => '@@HTML<a href="?id=3">3,000</a>',
          'AMT' => '$3,000.00', 'NEST' => '@@JSON[{"SUB":"AT&amp;T"},{"SUB":"AT&amp;T"}]'),
    array('ID' => '4', 'STATUS' => 'Closed', 'LIT' => "O'Brien",  'LIST' => 'Verizon',           'LINK' => '',
          'LNUM' => '', 'LMIN' => '', 'LMAX' => '', 'AMT' => '$4,000.00', 'NEST' => '@@JSON[]'),
);
$enc = function ($rows) {
    foreach ($rows as &$r) foreach ($r as $k => $v) if (substr($v, 0, 6) !== '@@HTML' && substr($v, 0, 6) !== '@@JSON') $r[$k] = htmlspecialchars($v, ENT_QUOTES, 'UTF-8');
    unset($r);
    return $rows;
};
$rows = $enc($db);
$cols = array_keys($rows[0]);
$idx = range(0, count($cols) - 1);
$base = array('visibleColumns' => $idx, 'columnOrder' => $idx);
$ids = function ($g) { $o = array(); foreach ((array)$g as $r) if (is_array($r) && isset($r['ID'])) $o[] = $r['ID']; sort($o); return implode(',', $o); };
// what a reader of the mail sees of an HTML fragment: the markup off, entities decoded once (the mail client)
$seen = function ($html) { return html_entity_decode(strip_tags((string)$html), ENT_QUOTES | ENT_HTML5, 'UTF-8'); };
$need = array('apply_state_logic', 'generate_report_html', 'generate_xlsx_string', 'compute_group_agg_summary', 'renderTotalRow', 'get_custom_sort_comparator');
$miss = array_values(array_filter($need, function ($f) { return !function_exists($f); }));
ok('L-have', !$miss, 'not in the mirror: ' . implode(', ', $miss));
if ($miss) { echo implode("\n", $out) . "\n"; exit(0); }
$grouped = function ($groupBy, $extra = array()) use ($rows, $base) { return apply_state_logic($rows, $base + array('groupBy' => $groupBy) + $extra); };
// a group's key by the rows it holds (the key itself is what the change may spell differently)
$keyOf = function ($res, $want) use ($ids) { foreach ((array)$res['data'] as $k => $g) if ($ids($g) === $want) return (string)$k; return null; };

// ==== L: group LABELS ==================================================================================================
// L-pdf*: the PDF's group heading, built inline in the task loop at three sites (the run's data, a recipient's, a
// recipient's filtered data) and printed by TCPDF's Cell (text): lifted and run on the group's key
$sites = array('processedData' => 'pdfMain', 'prData' => 'pdfRecipient', 'prFilteredData' => 'pdfFiltered');
$lifted = array();
foreach ($sites as $var => $nm) {
    $re = '/foreach \(penumbra_calc_rows_shown_any\(\$' . $var . ', \'grouped\'\) as \$(\w+) => \$(\w+)\) \{[^\n]*\n(.*?)\n[ \t]*\/\/ Compute aggregation for this group\'s PDF label/s';
    $lifted[$nm] = preg_match($re, $RUN, $m) ? array($m[1], $m[2], preg_replace('/^\s*if \(empty\(\$\w+\)\) continue;\s*$/m', '', $m[3])) : null;
}
ok('L-pdfLifted', count(array_filter($lifted)) === 3, J(array_map(function ($x) { return $x ? 'ok' : 'missing'; }, $lifted)));
$pdfLabel = function ($nm, $key, $grows) use ($lifted) {
    if (empty($lifted[$nm])) return null;
    list($kv, $rv, $code) = $lifted[$nm];
    $fn = function () use ($kv, $rv, $code, $key, $grows) { ${$kv} = $key; ${$rv} = $grows; eval($code); foreach (get_defined_vars() as $n => $v) if (substr($n, -5) === 'Label' && is_string($v)) return $v; return null; };
    return $fn();
};
$rLit = $grouped('LIT'); $rList = $grouped('LIST:dpipe');
$kLit = $keyOf($rLit, '1,2'); $kList = $keyOf($rList, '1,2'); $kRd = $keyOf($rList, '3');
foreach ($sites as $var => $nm) {
    $a = $pdfLabel($nm, $kLit, $kLit !== null ? $rLit['data'][$kLit] : array());
    $b = $pdfLabel($nm, $kList, $kList !== null ? $rList['data'][$kList] : array());
    // the text "AT&amp;T" reads as itself; R&D reads R&D
    ok('L-' . $nm . 'Plain', $a === 'AT&amp;T 2', 'plain level key ' . J($kLit) . ' -> ' . J($a));
    ok('L-' . $nm . 'Split', $b === 'AT&amp;T 2', 'split level key ' . J($kList) . ' -> ' . J($b));
}
$c = $pdfLabel('pdfMain', $kRd, $kRd !== null ? $rList['data'][$kRd] : array());
ok('L-pdfSplitAmp', $c === 'R&D 1', 'split level key ' . J($kRd) . ' -> ' . J($c));
// ...end to end: the labels the task loop makes, through the PDF plugin (TCPDF's Cell prints them)
$pdfText = null; $pdfInfo = 'no plugin';
$pdfRun = function ($groups) use ($PDFP, $TCPDF, &$PLUGIN) {
    if (!is_file($PDFP) || !is_file($TCPDF)) return array(null, 'no plugin');
    if (!function_exists('penumbra_generate_pdf')) {
        $src = file_get_contents($PDFP);
        $src = str_replace("__DIR__ . '/lib/tcpdf/tcpdf.php'", var_export($TCPDF, true), $src);
        $PLUGIN = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_sd2pdf_' . getmypid() . '.php'; file_put_contents($PLUGIN, $src);
        require_once $PLUGIN;
    }
    if (!function_exists('penumbra_generate_pdf')) return array(null, 'the plugin did not load');
    ob_start();
    $bin = penumbra_generate_pdf($groups, 'Sumdec2', array('font_name' => 'helvetica', 'orientation' => 'portrait', 'timestamp' => 'December 21, 2026, 9:00 am'));
    ob_end_clean();
    if (!is_string($bin) || $bin === '') return array(null, 'penumbra_generate_pdf gave ' . var_export($bin, true));
    preg_match_all('#stream\r?\n(.*?)\r?\nendstream#s', $bin, $sm);
    $t = ''; foreach ($sm[1] as $s) { $z = @gzuncompress($s); $t .= ($z !== false ? $z : $s) . "\n"; }
    return array($t, strlen($bin) . ' bytes');
};
$tbl = '<table><tr><td>a</td></tr></table>';
$gl = array();
foreach (array($kLit => $rLit, $kList => $rList, $kRd => $rList) as $k => $r) if ($k !== '') $gl[] = array('label' => $pdfLabel('pdfMain', (string)$k, $r['data'][$k]), 'html' => $tbl, 'agg' => '');
list($pdfText, $pdfInfo) = $pdfRun($gl);
$pstr = function ($t) { if ($t === null) return '[]'; preg_match_all('#\(((?:[^()\\\\]|\\\\.)*)\)\s*\]?\s*TJ?#', $t, $m); return J(array_values(array_filter($m[1], function ($x) { return strpos($x, '&') !== false || strpos($x, 'R') === 0; }))); };
ok('L-pdfPrinted', $pdfText !== null && strpos($pdfText, '(AT&amp;T 2)') !== false && strpos($pdfText, '(AT&T 2)') === false && strpos($pdfText, '(R&D 1)') !== false, $pdfInfo . ' ' . $pstr($pdfText));

// L-mail*: the email's bands - every band label of a grouping, as the reader sees it (the leaf, an ancestor, one level)
$bands = function ($res) use ($seen) {
    $h = generate_report_html($res['data'], 'grouped', 'theme-default', 'T', false, '', true);
    preg_match_all("#>([^<>]*) <span style='font-size: 0\\.9em; font-weight: normal;'>(\\d+)</span>#", $h, $m, PREG_SET_ORDER);
    $o = array(); foreach ($m as $x) $o[] = $seen($x[1]) . ' (' . $x[2] . ')';
    return $o;
};
$bSplit = $bands($rList);
ok('L-mailSplit', in_array('AT&amp;T (2)', $bSplit, true) && in_array("O'Brien (1)", $bSplit, true) && in_array('R&D (1)', $bSplit, true) && !in_array('AT&T (2)', $bSplit, true), J($bSplit));
$bLeaf = $bands($grouped('STATUS,LIST:dpipe'));
// (the ancestor's own count is not this check's: handed the result's row ids it counts a row once - test_grpbands.php B-mailCount)
ok('L-mailSplitLeaf', in_array('AT&amp;T (2)', $bLeaf, true) && (bool)preg_grep('/^Open \(\d+\)$/', $bLeaf) && !in_array('AT&T (2)', $bLeaf, true), J($bLeaf));
$bAnc = $bands($grouped('LIST:dpipe,STATUS'));
ok('L-mailSplitAncestor', in_array('AT&amp;T (2)', $bAnc, true) && !in_array('AT&T (2)', $bAnc, true), J($bAnc));
$bPlain = $bands($rLit);
ok('L-mailPlain', in_array('AT&amp;T (2)', $bPlain, true) && in_array('R&D (1)', $bPlain, true) && in_array("O'Brien (1)", $bPlain, true), J($bPlain));   // guard: decoded once
// L-xlsx*: the workbook's outline bands (a nested grouping) and its sheet names (one sheet per group)
$xl = function ($res) {
    ZipArchive::$entries = array();
    @generate_xlsx_string(array('data' => $res['data'], 'viewMode' => 'grouped'), 'theme-default');
    return ZipArchive::$entries;
};
$xe = $xl($grouped('STATUS,LIST:dpipe'));
$ss = isset($xe['xl/sharedStrings.xml']) ? $xe['xl/sharedStrings.xml'] : '';
preg_match_all('#<t[^>]*>([^<]*)</t>#', $ss, $sm); $sst = array_map(function ($x) { return html_entity_decode($x, ENT_QUOTES | ENT_XML1, 'UTF-8'); }, $sm[1]);
$xb = array_values(array_filter($sst, function ($x) { return strpos($x, '   (') !== false; }));
ok('L-xlsxBand', in_array('AT&amp;T   (2)', $xb, true) && !in_array('AT&T   (2)', $xb, true), J($xb));
$xe2 = $xl($rList);
$wb = isset($xe2['xl/workbook.xml']) ? $xe2['xl/workbook.xml'] : '';
preg_match_all('#<sheet name="([^"]*)"#', $wb, $wm); $sheets = array_map(function ($x) { return html_entity_decode($x, ENT_QUOTES | ENT_XML1, 'UTF-8'); }, $wm[1]);
ok('L-xlsxSheet', in_array('AT&amp;T (2)', $sheets, true) && in_array('R&D (1)', $sheets, true) && !in_array('AT&T (2)', $sheets, true), J($sheets));
// L-cards: the card email's group headings
if (function_exists('penumbra_cards_email_html') && function_exists('penumbra_cards_email_cfg')) {
    $cfgC = penumbra_cards_email_cfg(array('viewOptions' => array('cards' => array('open' => 1, 'sent' => array('title' => 'ID')))));
    $cellFn = function ($row, $i, $cs) { $o = array('row' => array(), 'cells' => array()); foreach ($cs as $cn) { if (!array_key_exists($cn, $row)) continue; $o['cells'][strtoupper($cn)] = array('raw' => $row[$cn], 'html' => htmlspecialchars(html_entity_decode((string)$row[$cn], ENT_QUOTES, 'UTF-8'), ENT_QUOTES, 'UTF-8'), 'css' => array()); } return $o; };
    $ch = penumbra_cards_email_html($rList['data'], true, $cfgC, 'theme-default', $cellFn, 0);
    $ct = $seen(preg_replace('#<(td|div|tr|table|span)\b#', ' <$1', $ch['html']));
    ok('L-cards', strpos($ct, 'AT&amp;T') !== false && strpos($ct, 'AT&T') === false && strpos($ct, 'R&D') !== false, substr(preg_replace('/\s+/', ' ', $ct), 0, 300));
} else ok('L-cards', false, 'penumbra_cards_email.php did not load');

// ==== G: group SUMMARIES (the heading's "Mode of ...", the email's HTML) ================================================
$gs = function ($rws, $col, $type, $gb = null, $gk = null) { return compute_group_agg_summary($rws, $col, $type, $gb, $gk); };
$open = array($rows[0], $rows[1]); $closed = array($rows[2], $rows[3]);
$v1 = $gs($open, 'SUB', 'mode', 'STATUS', 'Open');      // nested values "R&D <x>" x2, "AT&amp;T"
$v2 = $gs($closed, 'SUB', 'mode', 'STATUS', 'Closed');  // the text "AT&amp;T" x2
ok('G-virtMode', $seen($v1) === 'Mode of SUB: R&D <x>' && strpos((string)$v1, '<x>') === false, J($v1) . ' reads ' . J($seen($v1)));
ok('G-virtLiteral', $seen($v2) === 'Mode of SUB: AT&amp;T', J($v2) . ' reads ' . J($seen($v2)));
$v3 = $gs($open, 'LINK', 'mode');
ok('G-linkMode', $seen($v3) === 'Mode of LINK: Alpha' && strpos((string)$v3, '@@') === false, J($v3) . ' reads ' . J($seen($v3)));
$v4 = $gs($open, 'LNUM', 'sum');
ok('G-linkSum', $v4 !== null && $seen($v4) === 'Sum of LNUM: 3,000', J($v4));
$v5 = $gs($open, 'LINK', 'count_distinct');
ok('G-linkDistinct', $v5 !== null && $seen($v5) === 'Distinct of LINK: 1', J($v5));
$v6 = $gs($open, 'LIT', 'mode');
ok('G-cellMode', $v6 === 'Mode of LIT: AT&amp;amp;T', J($v6));   // guard: a cell decoded once and escaped back
$v7 = $gs($open, 'AMT', 'sum');
ok('G-numSum', $v7 === 'Sum of AMT: $3,000.00', J($v7));         // guard
// ...the email's band carries it as markup, the PDF's heading prints it as text, the cards' heading too
$hv = generate_report_html($grouped('STATUS')['data'], 'grouped', 'theme-default', 'T', false, '', true, null, '', '', '', null, array(), array('column' => 'SUB', 'type' => 'mode', 'groupByCol' => 'STATUS'));
$hvt = $seen($hv);
ok('G-mailVirt', strpos($hvt, 'Mode of SUB: R&D <x>') !== false && strpos($hvt, 'Mode of SUB: AT&amp;T') !== false, substr(preg_replace('/\s+/', ' ', $hvt), 0, 300));
$hl = generate_report_html($grouped('STATUS')['data'], 'grouped', 'theme-default', 'T', false, '', true, null, '', '', '', null, array(), array('column' => 'LINK', 'type' => 'mode', 'groupByCol' => 'STATUS'));
$hlt = $seen($hl);
preg_match_all("#<span style='font-style: italic; font-weight: normal;'>(.*?)</span>#s", $hl, $hlm);   // the bands' summaries, as markup
ok('G-mailLink', in_array('Mode of LINK: Alpha', $hlm[1], true) && in_array('Mode of LINK: Beta', $hlm[1], true) && !preg_grep('/@@HTML|<a\b/', $hlm[1]), J($hlm[1]));
list($pt, $pinfo) = $pdfRun(array(array('label' => 'Open 2', 'html' => $tbl, 'agg' => $v1), array('label' => 'Closed 2', 'html' => $tbl, 'agg' => $v2), array('label' => 'Open 2', 'html' => $tbl, 'agg' => $v3)));
ok('G-pdf', $pt !== null && strpos($pt, '(R&D <x>)') !== false && strpos($pt, '(AT&amp;T)') !== false && strpos($pt, '(Alpha)') !== false && strpos($pt, '@@HTML') === false, $pinfo . ' ' . $pstr($pt));

// ==== X: the workbook's FOOTER over link columns (as the email's footer reads them; the =SUM() gate's raw values) =========
$sumCfg = array('LINK' => 'count_unique', 'LNUM' => 'sum', 'LMIN' => 'min', 'LMAX' => 'max', 'AMT' => 'sum');
$heads = $cols;
$foot = function ($html) use ($heads) {
    if (!preg_match('#<tfoot>(.*?)</tfoot>#s', (string)$html, $m)) return null;
    preg_match_all('#<td[^>]*>(.*?)</td>#s', $m[1], $c);
    if (count($c[1]) !== count($heads)) return null;
    $o = array(); foreach ($c[1] as $i => $x) $o[$heads[$i]] = trim(html_entity_decode(strip_tags(preg_replace('#<span[^>]*>.*?</span>#s', '', $x)), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    return $o;
};
$fm = $foot(renderTotalRow($rows, $heads, '', $sumCfg));
$GLOBALS['penumbra_column_summaries'] = $sumCfg;
ZipArchive::$entries = array();
@generate_xlsx_string(array('data' => $rows, 'viewMode' => 'standard'), 'theme-default');
unset($GLOBALS['penumbra_column_summaries']);
$sheet = ''; foreach (ZipArchive::$entries as $n => $x) if (preg_match('#^xl/worksheets/sheet\d+\.xml$#', $n)) { $sheet = $x; break; }
preg_match_all('#<row\b[^>]*>(.*?)</row>#s', $sheet, $rr);
$last = $rr[1] ? end($rr[1]) : '';
$xc = array();
preg_match_all('#<c r="([A-Z]+)\d+"[^>]*?(?:/>|>(.*?)</c>)#s', $last, $cm, PREG_SET_ORDER);
foreach ($cm as $c) {
    $in = isset($c[2]) ? $c[2] : '';
    $t = preg_match('#<t[^>]*>(.*?)</t>#s', $in, $tm) ? html_entity_decode($tm[1], ENT_QUOTES | ENT_XML1, 'UTF-8') : (preg_match('#<v>(.*?)</v>#s', $in, $vm) ? $vm[1] : '');
    $xc[$c[1]] = array($t, preg_match('#<f>(.*?)</f>#s', $in, $fm2) ? $fm2[1] : '');
}
$col = array(); foreach ($heads as $i => $h) $col[$h] = function_exists('_xlsx_col_letter') ? _xlsx_col_letter($i) : chr(65 + $i);
$xv = function ($h) use ($xc, $col) { return isset($xc[$col[$h]]) ? $xc[$col[$h]][0] : null; };
$both = J(array('mail' => $fm, 'xlsx' => $xc));
ok('X-mailLink', is_array($fm) && $fm['LINK'] === '2' && $fm['LNUM'] === '6,000' && $fm['LMIN'] === '1,000' && $fm['LMAX'] === '3,000', $both);   // guard: the email's footer
ok('X-linkUnique', $xv('LINK') === '2', $both);
ok('X-linkSum', $xv('LNUM') !== null && (float)str_replace(',', '', $xv('LNUM')) === 6000.0 && $xc[$col['LNUM']][1] === '', $both);   // a static value: no =SUM() over link text
ok('X-linkMin', $xv('LMIN') !== null && (float)str_replace(',', '', $xv('LMIN')) === 1000.0 && $xc[$col['LMIN']][1] === '', $both);
ok('X-linkMax', $xv('LMAX') !== null && (float)str_replace(',', '', $xv('LMAX')) === 3000.0 && $xc[$col['LMAX']][1] === '', $both);
ok('X-amtFormula', isset($xc[$col['AMT']]) && $xc[$col['AMT']][1] === 'SUM(' . $col['AMT'] . '2:' . $col['AMT'] . '5)', $both);   // guard

ok('W-sd2Warnings', !$WARN, implode(' | ', array_slice(array_unique($WARN), 0, 4)));
echo implode("\n", $out) . "\n";
