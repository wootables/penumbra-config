<?php
/**
 * sumdec suite (2026-12-21): the scheduled outputs' SUMMARY TEXT reads as the cells do. query.php hands every cell
 * over htmlspecialchars()-encoded ("R&D" arrives as "R&amp;D"), so a summary that names a cell's text - a footer's
 * Mode / Antimode, a group heading's "Mode of" - must decode it once before it escapes or prints it, as the table's own
 * cells do (formatCellContent). The readers:
 *   F-mail*  the email's footer (renderTotalRow)               F-pdf*  the PDF's footer (_renderPdfTotalRow)
 *   X-*      the workbook's footer (generate_xlsx_string)      G-*     the PDF's group heading (penumbra_generate_pdf, TCPDF)
 * The runner is NEVER required (Oracle, mail): its functions come from a MIRROR of the candidate runner
 * (pivotparity/extract_mirror.php). Each check prints "  PASS|FAIL  <id>  <detail>".
 *   php test_sumdec.php <mirror.php> <pdf_generator.php> <tcpdf.php> <themes_config.php> <penumbra_search.php> <penumbra_calc.php>
 */
error_reporting(E_ALL);
list(, $MIR, $PDFP, $TCPDF, $THM, $SRCH, $CALC) = $argv + array_fill(0, 7, '');
$out = array();
function ok($id, $pass, $detail = '') { global $out; $out[] = sprintf("  %s  %-22s %s", $pass ? 'PASS' : 'FAIL', $id, $pass ? '' : $detail); }
// generate_xlsx_string() zips its sheets: the entries captured instead (this php -n has no zip; a real one wins)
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
set_error_handler(function ($no, $msg, $file, $line) use (&$WARN, $MIR, &$PLUGIN) {
    $f = realpath($file);
    if (!($no & (E_DEPRECATED | E_USER_DEPRECATED)) && ($f === realpath($MIR) || ($PLUGIN !== '' && $f === realpath($PLUGIN)))) $WARN[] = basename($file) . ':' . $line . ' ' . $msg;
    return true;
});
if (is_file($CALC)) require_once $CALC;
if (is_file($SRCH) && !function_exists('_search_decode_entities')) require_once $SRCH;
require $MIR;
if (is_file($THM)) require_once $THM;
$theme_styles = function_exists('penumbra_build_theme_styles') ? penumbra_build_theme_styles() : array();
$total_exemptions = array('AMOUNT', 'TOTAL', 'RATE', 'COUNT', 'AVG', 'MIN', 'MAX', 'SUM', 'VALUE');
$need = array('renderTotalRow', '_renderPdfTotalRow', 'generate_xlsx_string', 'compute_group_agg_summary');
$miss = array_values(array_filter($need, function ($f) { return !function_exists($f); }));
ok('F-have', !$miss, 'not in the mirror: ' . implode(', ', $miss));
if ($miss) { echo implode("\n", $out) . "\n"; exit(0); }

// ---- the rows, as query.php hands them: every cell htmlspecialchars()-encoded but an @@HTML one --------------------
// DEPT's Mode is R&D; WHO's Antimode O'Brien; LIT holds the TEXT "AT&amp;T" (a database value that spells an entity:
// decoded once it reads AT&amp;T, twice AT&T); LINK's Mode is a link's text; AMT sums; DEPT2 counts its values
$db = array(
    array('ID' => '1', 'DEPT' => 'R&D', 'WHO' => 'Smith',   'LIT' => 'AT&amp;T', 'LINK' => '@@HTML<a href="#1">Alpha</a>', 'AMT' => '$1,000.00', 'DEPT2' => 'R&D'),
    array('ID' => '2', 'DEPT' => 'R&D', 'WHO' => "O'Brien", 'LIT' => 'AT&amp;T', 'LINK' => '@@HTML<a href="#2">Alpha</a>', 'AMT' => '$2,000.00', 'DEPT2' => 'R&D'),
    array('ID' => '3', 'DEPT' => 'ECE', 'WHO' => 'Smith',   'LIT' => 'Verizon',  'LINK' => '@@HTML<a href="#3">Beta</a>',  'AMT' => '$3,000.00', 'DEPT2' => 'ECE'),
    array('ID' => '4', 'DEPT' => 'Q&A', 'WHO' => 'Smith',   'LIT' => 'Sprint',   'LINK' => '',                             'AMT' => '$4,000.00', 'DEPT2' => 'Q&A'),
);
$enc = function ($rows) {
    foreach ($rows as &$r) foreach ($r as $k => $v) if (substr($v, 0, 6) !== '@@HTML') $r[$k] = htmlspecialchars($v, ENT_QUOTES, 'UTF-8');
    unset($r);
    return $rows;
};
$rows = $enc($db);
$heads = array_keys($rows[0]);
$cfg = array('DEPT' => 'mode', 'WHO' => 'antimode', 'LIT' => 'mode', 'LINK' => 'mode', 'AMT' => 'sum', 'DEPT2' => 'count_unique');
// what a reader sees in each footer cell: the summary's badge off, the markup off, entities decoded once (the mail
// client, TCPDF's writeHTML)
$foot = function ($html) use ($heads) {
    if (!preg_match('#<tfoot>(.*?)</tfoot>#s', (string)$html, $m)) return null;
    preg_match_all('#<td[^>]*>(.*?)</td>#s', $m[1], $c);
    if (count($c[1]) !== count($heads)) return null;
    $o = array();
    foreach ($c[1] as $i => $x) $o[$heads[$i]] = trim(html_entity_decode(strip_tags(preg_replace('#<span[^>]*>.*?</span>#s', '', $x)), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    return $o;
};
$val = function ($o, $k) { return is_array($o) && isset($o[$k]) ? $o[$k] : null; };

// ---- F: the email's and the PDF's footers -------------------------------------------------------------------------
$fm = $foot(renderTotalRow($rows, $heads, '', $cfg));
$fp = $foot(_renderPdfTotalRow($rows, $heads, '', '#eeeeee', null, $cfg));
foreach (array('mail' => $fm, 'pdf' => $fp) as $w => $o) {
    ok("F-{$w}Mode", $val($o, 'DEPT') === 'R&D', json_encode($o));
    ok("F-{$w}Antimode", $val($o, 'WHO') === "O'Brien", json_encode($o));
    ok("F-{$w}Literal", $val($o, 'LIT') === 'AT&amp;T', 'the text "AT&amp;T" decoded once: ' . json_encode($val($o, 'LIT')));
    ok("F-{$w}Guards", $val($o, 'LINK') === 'Alpha' && $val($o, 'AMT') === '$10,000.00' && $val($o, 'DEPT2') === '3', json_encode($o));
}

// ---- X: the workbook's footer ---------------------------------------------------------------------------------------
$GLOBALS['penumbra_column_summaries'] = $cfg;
ZipArchive::$entries = array();
generate_xlsx_string(array('data' => $rows, 'viewMode' => 'standard'), 'theme-default');
$sheet = '';
foreach (ZipArchive::$entries as $n => $x) if (preg_match('#^xl/worksheets/sheet\d+\.xml$#', $n)) { $sheet = $x; break; }
preg_match_all('#<row\b[^>]*>(.*?)</row>#s', $sheet, $rr);
$last = $rr[1] ? end($rr[1]) : '';
$xc = array();   // the footer row's cells by column letter: [text, formula]
preg_match_all('#<c r="([A-Z]+)\d+"[^>]*?(?:/>|>(.*?)</c>)#s', $last, $cm, PREG_SET_ORDER);
foreach ($cm as $c) {
    $in = isset($c[2]) ? $c[2] : '';
    $t = preg_match('#<t[^>]*>(.*?)</t>#s', $in, $tm) ? html_entity_decode($tm[1], ENT_QUOTES | ENT_XML1, 'UTF-8') : (preg_match('#<v>(.*?)</v>#s', $in, $vm) ? $vm[1] : '');
    $xc[$c[1]] = array($t, preg_match('#<f>(.*?)</f>#s', $in, $fm2) ? html_entity_decode($fm2[1], ENT_QUOTES | ENT_XML1, 'UTF-8') : '');
}
$col = array(); foreach ($heads as $i => $h) $col[$h] = function_exists('_xlsx_col_letter') ? _xlsx_col_letter($i) : chr(65 + $i);
$xv = function ($h) use ($xc, $col) { return isset($xc[$col[$h]]) ? $xc[$col[$h]][0] : null; };
$xinfo = json_encode($xc);
ok('X-ran', $sheet !== '' && count($rr[1]) === count($rows) + 2, 'rows ' . count($rr[1]) . ' entries ' . implode(',', array_keys(ZipArchive::$entries)));
ok('X-mode', $xv('DEPT') === 'R&D', $xinfo);
ok('X-antimode', $xv('WHO') === "O'Brien", $xinfo);
ok('X-literal', $xv('LIT') === 'AT&amp;T', $xinfo);
ok('X-link', $xv('LINK') === 'Alpha', $xinfo);   // the email's and the PDF's footers say Alpha (the link's text)
ok('X-sumFormula', isset($xc[$col['AMT']]) && $xc[$col['AMT']][1] === 'SUM(' . $col['AMT'] . '2:' . $col['AMT'] . '5)' && (float)$xc[$col['AMT']][0] === 10000.0, $xinfo);
ok('X-guards', $xv('DEPT2') === '3', $xinfo);
unset($GLOBALS['penumbra_column_summaries']);

// ---- G: the PDF's group heading (the email's HTML, printed by TCPDF's Cell) -----------------------------------------
$team = $enc(array(array('R&D TEAM' => 'Ann & Bo'), array('R&D TEAM' => 'Ann & Bo'), array('R&D TEAM' => 'Cy')));
$a1 = compute_group_agg_summary($rows, 'DEPT', 'mode');
$a2 = compute_group_agg_summary($team, 'R&D TEAM', 'mode');
$a3 = compute_group_agg_summary($rows, 'LIT', 'mode');
$a4 = compute_group_agg_summary($rows, 'AMT', 'sum');
// the email's heading is HTML: these strings are right as they are (the email inserts them as markup)
ok('G-aggHtml', $a1 === 'Mode of DEPT: R&amp;D' && $a2 === 'Mode of R&amp;D TEAM: Ann &amp; Bo' && $a3 === 'Mode of LIT: AT&amp;amp;T' && $a4 === 'Sum of AMT: $10,000.00',
    json_encode(array($a1, $a2, $a3, $a4)));
$pdfText = null; $pdfInfo = 'no plugin';
if (is_file($PDFP) && is_file($TCPDF)) {
    $src = file_get_contents($PDFP);
    $n = substr_count($src, "__DIR__ . '/lib/tcpdf/tcpdf.php'");
    $src = str_replace("__DIR__ . '/lib/tcpdf/tcpdf.php'", var_export($TCPDF, true), $src);
    $PLUGIN = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_sdpdf_' . getmypid() . '.php'; file_put_contents($PLUGIN, $src);
    require_once $PLUGIN;
    if ($n >= 1 && function_exists('penumbra_generate_pdf')) {
        $t = '<table><tr><td>a</td></tr></table>';
        $groups = array(array('label' => 'ECE 1', 'html' => $t, 'agg' => $a1), array('label' => 'Two 2', 'html' => $t, 'agg' => $a2),
                        array('label' => 'Lit 2', 'html' => $t, 'agg' => $a3), array('label' => 'Amt 4', 'html' => $t, 'agg' => $a4),
                        array('label' => 'Plain 1', 'html' => $t, 'agg' => 'Rows &amp; more'));   // a summary with no ": " is printed whole
        ob_start();
        $bin = penumbra_generate_pdf($groups, 'Sumdec', array('font_name' => 'helvetica', 'orientation' => 'portrait', 'timestamp' => 'December 21, 2026, 9:00 am'));
        ob_end_clean();
        if (is_string($bin) && $bin !== '') {
            // the pages' text: every stream inflated (TCPDF compresses them); a core font writes text as (literal) strings
            preg_match_all('#stream\r?\n(.*?)\r?\nendstream#s', $bin, $sm);
            $pdfText = '';
            foreach ($sm[1] as $s) { $z = @gzuncompress($s); $pdfText .= ($z !== false ? $z : $s) . "\n"; }
            $pdfInfo = strlen($bin) . ' bytes';
            if (getenv('PNB_SD_OUT')) file_put_contents(getenv('PNB_SD_OUT'), $bin);   // a look at it
        } else $pdfInfo = 'penumbra_generate_pdf gave ' . var_export($bin, true);
    } else $pdfInfo = 'the plugin did not load (tcpdf path found ' . $n . ' time(s))';
    @unlink($PLUGIN);
}
$has = function ($s) use (&$pdfText) { return $pdfText !== null && strpos($pdfText, '(' . $s . ')') !== false; };
$strs = function () use (&$pdfText) { if ($pdfText === null) return '[]'; preg_match_all('#\(((?:[^()\\\\]|\\\\.)*)\)\s*\]?\s*TJ?#', $pdfText, $m); return json_encode(array_values(array_filter($m[1], function ($x) { return strpos($x, ' of ') !== false || strpos($x, '&') !== false; }))); };
ok('G-pdfRan', $pdfText !== null, $pdfInfo);
ok('G-pdfAgg', $has('Mode of DEPT: ') && $has('R&D') && strpos((string)$pdfText, 'R&amp;') === false, $strs());
ok('G-pdfAggName', $has('Mode of R&D TEAM: ') && $has('Ann & Bo'), $strs());
ok('G-pdfAggLiteral', $has('Mode of LIT: ') && $has('AT&amp;T') && !$has('AT&T'), $strs());   // the text "AT&amp;T": decoded once
ok('G-pdfAggPlain', $has('Rows & more'), $strs());
ok('G-pdfAggNum', $has('Sum of AMT: ') && $has('$10,000.00'), $strs());

ok('W-noWarnings', !$WARN, implode(' | ', array_slice(array_unique($WARN), 0, 4)));
echo implode("\n", $out) . "\n";
