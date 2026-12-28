<?php
/**
 * sumdec suite, third file (2026-12-23, grpbands): the scheduled outputs read a group's BANDS and the workbook's footer
 * as the page shows them.
 *   B-*  an ancestor band over a level split by a delimiter counts each row ONCE, as the page's branch band does: the
 *        email's count and its summary (penumbra_group_ancestor_index, given the build's row ids by every
 *        generate_report_html call), and the group sort's count / summary ranks (penumbra_group_tree)
 *   L-*  grouped by an @@HTML link column: a group is the link's TEXT, as the page groups a plain level (the cell's text),
 *        held as every cell's text is (encoded once) - the email's bands, the PDF's heading, the workbook's sheets and
 *        outline bands, the card email's sections, and a custom order on the column (penumbra_group_level_spec)
 *   X-*  the workbook's footer finds a currency column by the cells' TEXT, as the email's footer does: a link column of
 *        "$1,000" (generate_xlsx_string, penumbra_summary_column_stats)
 *   php test_grpbands.php <mirror.php> <schedule_runner.php> <pdf_generator.php> <tcpdf.php> <themes_config.php>
 *                         <penumbra_search.php> <penumbra_calc.php> <penumbra_cards_email.php>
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
$WARN = array();
set_error_handler(function ($no, $msg, $file, $line) use (&$WARN, $MIR, $CARDS) {
    $f = realpath($file);
    if (!($no & (E_DEPRECATED | E_USER_DEPRECATED)) && ($f === realpath($MIR) || $f === realpath($CARDS))) $WARN[] = basename($file) . ':' . $line . ' ' . $msg;
    return true;
});
if (is_file($CALC)) require_once $CALC;
if (is_file($SRCH) && !function_exists('_search_decode_entities')) require_once $SRCH;
$API = dirname($SRCH) . '/penumbra_api.php';   // (2026-12-26, grpnum) it lies beside the runner, which takes the order of the groups' names from it
if (is_file($API)) require_once $API;
require $MIR;
if (is_file($THM)) require_once $THM;
if (is_file($CARDS)) require_once $CARDS;
$theme_styles = function_exists('penumbra_build_theme_styles') ? penumbra_build_theme_styles() : array();
if (function_exists('penumbra_build_email_header_themes')) $GLOBALS['email_header_themes'] = penumbra_build_email_header_themes();
$GLOBALS['theme_styles'] = $theme_styles;
$total_exemptions = array(); $GLOBALS['total_exemptions'] = array();
$RUN = is_file($RUNSRC) ? file_get_contents($RUNSRC) : '';

// ---- the rows, as query.php hands them: every cell htmlspecialchars()-encoded but an @@HTML / @@JSON one -------------
// TAGS: a list split by '|'. Open's two rows list 3 + 2 values, Pending's one row 3: an ancestor over the split counts
//       2 and 1 rows, not 5 and 3 listings (Closed: 3 rows, one value each)
// LINK: link columns, by their text - two "Alpha" links to different places, a link showing AT&T (its HTML says
//       AT&amp;T), one showing the text AT&amp;T (AT&amp;amp;T in its HTML), one showing nothing, a "Beta"
// LCUR: a link column whose text is money ("$1,000"); AMT: plain money (the =SUM() formula's guard)
$db = array(
    array('ID' => '1', 'STATUS' => 'Open',    'TAGS' => 'A|B|C', 'AMT' => '$100.00', 'LINK' => '@@HTML<a href="?id=1">Alpha</a>',       'LCUR' => '@@HTML<a href="?id=1">$1,000</a>'),
    array('ID' => '2', 'STATUS' => 'Open',    'TAGS' => 'A|B',   'AMT' => '$200.00', 'LINK' => '@@HTML<a href="?id=2">Alpha</a>',       'LCUR' => '@@HTML<a href="?id=2">$2,000</a>'),
    array('ID' => '3', 'STATUS' => 'Closed',  'TAGS' => 'A',     'AMT' => '$300.00', 'LINK' => '@@HTML<a href="?id=3">AT&amp;T</a>',    'LCUR' => '@@HTML<a href="?id=3">$3,000</a>'),
    array('ID' => '4', 'STATUS' => 'Closed',  'TAGS' => 'B',     'AMT' => '$400.00', 'LINK' => '@@HTML<a href="?id=4">AT&amp;amp;T</a>', 'LCUR' => ''),
    array('ID' => '5', 'STATUS' => 'Closed',  'TAGS' => 'C',     'AMT' => '$500.00', 'LINK' => '@@HTML<a href="?id=5"></a>',            'LCUR' => ''),
    array('ID' => '6', 'STATUS' => 'Pending', 'TAGS' => 'A|B|C', 'AMT' => '$500.00', 'LINK' => '@@HTML<a href="?id=6">Beta</a>',        'LCUR' => ''),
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
$need = array('apply_state_logic', 'generate_report_html', 'generate_xlsx_string', 'compute_group_agg_summary', 'renderTotalRow',
              'penumbra_group_ancestor_index', 'penumbra_grouped_row_ids');
$miss = array_values(array_filter($need, function ($f) { return !function_exists($f); }));
ok('B-have', !$miss, 'not in the mirror: ' . implode(', ', $miss));
if ($miss) { echo implode("\n", $out) . "\n"; exit(0); }
$grouped = function ($groupBy, $extra = array()) use ($rows, $base) { return apply_state_logic($rows, $base + array('groupBy' => $groupBy) + $extra); };
$agg = array('column' => 'AMT', 'type' => 'sum');
// every band of the email, in order: array(depth 'a' (an ancestor) / 'l' (a leaf), label as read, count, summary as read)
$mailBands = function ($res, $groupAgg = null, $withIds = true) use ($seen) {
    $gi = ($withIds && isset($res['_groupRowIds'])) ? $res['_groupRowIds'] : null;
    $h = generate_report_html($res['data'], 'grouped', 'theme-default', 'T', false, '', true, null, '', '', '', null, array(),
                              $groupAgg ? $groupAgg + array('groupByCol' => '') : null, array(), array(), '', '', '', null, '', $gi);
    $o = array();
    preg_match_all("#<div style='([^']*)'>(?:<table[^>]*><tr><td[^>]*>)?([^<>]*) <span style='font-size: 0\\.9em; font-weight: normal;'>(\\d+)</span>(?:</td><td[^>]*><span style='font-style: italic; font-weight: normal;'>(.*?)</span></td>)?#s", $h, $m, PREG_SET_ORDER);
    foreach ($m as $x) $o[] = array(strpos($x[1], 'border-radius: 8px; margin-bottom: 4px;') !== false ? 'a' : 'l', $seen($x[2]), (int)$x[3], isset($x[4]) ? $seen($x[4]) : '');
    return $o;
};
$anc = function ($bands) { $o = array(); foreach ($bands as $b) if ($b[0] === 'a') $o[] = $b[1] . ' (' . $b[2] . ')' . ($b[3] !== '' ? ' ' . $b[3] : ''); return $o; };
$leaves = function ($bands) { $o = array(); foreach ($bands as $b) if ($b[0] === 'l') $o[] = $b[1] . ' (' . $b[2] . ')'; return $o; };
$tops = function ($res) { $o = array(); foreach (array_keys((array)$res['data']) as $k) { $s = explode(' > ', (string)$k); if (!in_array($s[0], $o, true)) $o[] = $s[0]; } return $o; };

// ==== B: an ancestor band over a split level counts each row ONCE ======================================================
// The page (rebuildGroupedView renderGroupNode): a branch band holds its rows once - the split happens below it - and its
// pill says so; the runner's ancestor index added up every leaf's rows, so a row listing three values counted three times.
$rS = $grouped('STATUS,TAGS:dpipe');
$bS = $mailBands($rS, $agg);
$aS = $anc($bS);
ok('B-ids', is_array(penumbra_grouped_row_ids($rS)), 'the build gave no row ids for a split grouping: ' . J(array_keys($rS)));
ok('B-mailCount', array_map(function ($x) { return preg_replace('/ Sum.*$/', '', $x); }, $aS) === array('Closed (3)', 'Open (2)', 'Pending (1)'), J($aS));
ok('B-mailSum', $aS === array('Closed (3) Sum of AMT: $1,200.00', 'Open (2) Sum of AMT: $300.00', 'Pending (1) Sum of AMT: $500.00'), J($aS));
// guards: the leaves count their own rows (a row in each of its groups, as the page's pills); a split at the TOP and a
// nested grouping with no split count as before
$lS = $leaves($bS);
ok('B-mailLeaves', $lS === array('A (1)', 'B (1)', 'C (1)', 'A (2)', 'B (2)', 'C (1)', 'A (1)', 'B (1)', 'C (1)'), J($lS));
$aT = $anc($mailBands($grouped('TAGS:dpipe,STATUS'), $agg));
ok('B-mailTopSplit', $aT === array('A (4) Sum of AMT: $1,100.00', 'B (4) Sum of AMT: $1,200.00', 'C (3) Sum of AMT: $1,100.00'), J($aT));
$rP = $grouped('STATUS,ID');
$aP = $anc($mailBands($rP, $agg));
ok('B-mailPlainNest', $aP === array('Closed (3) Sum of AMT: $1,200.00', 'Open (2) Sum of AMT: $300.00', 'Pending (1) Sum of AMT: $500.00') && penumbra_grouped_row_ids($rP) === null, J($aP));
// ...ids for another map are refused, never used to drop rows (the old count: each listing)
$rO = $grouped('STATUS,TAGS:dpipe', array('groupSort' => array('key' => 'count', 'dir' => 'desc')));
$hX = generate_report_html($rS['data'], 'grouped', 'theme-default', 'T', false, '', true, null, '', '', '', null, array(), null,
                           array(), array(), '', '', '', null, '', array('ids' => array('x' => array(1)), 'sig' => array('x' => 'y')));
preg_match_all("#border-radius: 8px; margin-bottom: 4px;[^']*'><table[^>]*><tr><td[^>]*>([^<>]*) <span style='font-size: 0\\.9em; font-weight: normal;'>(\\d+)</span>#", $hX, $mX, PREG_SET_ORDER);
$aX = array(); foreach ($mX as $x) $aX[] = $x[1] . ' (' . $x[2] . ')';
ok('B-mailStaleIds', $aX === array('Closed (3)', 'Open (5)', 'Pending (3)'), J($aX));
// every call that renders the email's table hands it the row ids of the result its map came from
preg_match_all('/(?<!function )generate_report_html\((\$\w+),[^\n]*\n/', $RUN, $cm, PREG_SET_ORDER);
$calls = array(); $badCalls = array();
foreach ($cm as $c) {
    $line = $c[0];
    if (strpos($line, 'function generate_report_html') !== false) continue;
    $calls[] = $c[1];
    $want = array('$processedData' => '$apiResult', '$prData' => '$perRecipResult', '$prFilteredData' => '$prfApiResult');
    $src = isset($want[$c[1]]) ? $want[$c[1]] : '?';
    if (!preg_match('/, \(isset\(\\' . $src . '\[\'_groupRowIds\'\]\) \? \\' . $src . '\[\'_groupRowIds\'\] : null\)\);\s*$/', rtrim($line))) $badCalls[] = $c[1] . ' <- ' . substr(rtrim($line), -110);
}
ok('B-mailCalls', count($calls) === 6 && !$badCalls, count($calls) . ' calls; without their ids: ' . J($badCalls));
// the group sort ranks an ancestor by its rows, each once, as the page ranks a band (sortedGroupKeys: groups[k].length,
// and the summary over groups[k]): Closed 3 rows > Open 2 > Pending 1; Closed $1,200 > Pending $500 > Open $300
$oC = $tops($grouped('STATUS,TAGS:dpipe', array('groupSort' => array('key' => 'count', 'dir' => 'desc'))));
ok('B-sortCount', $oC === array('Closed', 'Open', 'Pending'), J($oC));
$oA = $tops($grouped('STATUS,TAGS:dpipe', array('groupSort' => array('key' => 'summary', 'dir' => 'desc'), 'groupAgg' => $agg)));
ok('B-sortSummary', $oA === array('Closed', 'Pending', 'Open'), J($oA));
$oT = $tops($grouped('TAGS:dpipe,STATUS', array('groupSort' => array('key' => 'count', 'dir' => 'desc'))));
ok('B-sortTopSplit', $oT === array('A', 'B', 'C'), J($oT));   // guard: A 4 rows, B 4, C 3 (ties by label)

// ==== L: grouped by a link column, a group is the link's TEXT ===========================================================
// (the order of a plain level's groups is the runner's as before - ksort, or the column's custom order - so the label
// checks compare sorted lists)
$srt = function ($a) { sort($a, SORT_STRING); return $a; };
$rL = $grouped('LINK');
$byKey = array(); foreach ((array)$rL['data'] as $k => $g) $byKey[(string)$k] = $ids($g);
ksort($byKey, SORT_STRING);
// the keys: each link's text held as a cell's text is (htmlspecialchars) - "Alpha" twice is one group, as on the page
$kWant = array('Alpha' => '1,2', 'AT&amp;T' => '3', 'AT&amp;amp;T' => '4', 'Beta' => '6', '[Blank]' => '5'); ksort($kWant, SORT_STRING);
ok('L-linkKeys', $byKey === $kWant, J($byKey));
$bL = $srt($leaves($mailBands($rL)));
ok('L-linkMail', $bL === $srt(array('Alpha (2)', 'AT&T (1)', 'AT&amp;T (1)', 'Beta (1)', '[Blank] (1)')), J($bL));
// the PDF's heading, built inline in the task loop at three sites: lifted and run on each key
$sites = array('processedData' => 'pdfMain', 'prData' => 'pdfRecipient', 'prFilteredData' => 'pdfFiltered');
$lifted = array();
foreach ($sites as $var => $nm) {
    $re = '/foreach \(penumbra_calc_rows_shown_any\(\$' . $var . ', \'grouped\'\) as \$(\w+) => \$(\w+)\) \{[^\n]*\n(.*?)\n[ \t]*\/\/ Compute aggregation for this group\'s PDF label/s';
    $lifted[$nm] = preg_match($re, $RUN, $m) ? array($m[1], $m[2], preg_replace('/^\s*if \(empty\(\$\w+\)\) continue;\s*$/m', '', $m[3])) : null;
}
$pdfLabel = function ($nm, $key, $grows) use ($lifted) {
    if (empty($lifted[$nm])) return null;
    list($kv, $rv, $code) = $lifted[$nm];
    $fn = function () use ($kv, $rv, $code, $key, $grows) { ${$kv} = $key; ${$rv} = $grows; eval($code); foreach (get_defined_vars() as $n => $v) if (substr($n, -5) === 'Label' && is_string($v)) return $v; return null; };
    return $fn();
};
$pl = array();
foreach ($sites as $var => $nm) { $pl[$nm] = array(); foreach ((array)$rL['data'] as $k => $g) $pl[$nm][] = $pdfLabel($nm, (string)$k, $g); $pl[$nm] = $srt($pl[$nm]); }
$plWant = $srt(array('Alpha 2', 'AT&T 1', 'AT&amp;T 1', 'Beta 1', '[Blank] 1'));
ok('L-linkPdf', $pl['pdfMain'] === $plWant && $pl['pdfRecipient'] === $plWant && $pl['pdfFiltered'] === $plWant, J($pl));
// the workbook: one sheet per group (named by it), and a nested grouping's outline bands
$xl = function ($res) {
    ZipArchive::$entries = array();
    @generate_xlsx_string(array('data' => $res['data'], 'viewMode' => 'grouped', '_groupRowIds' => isset($res['_groupRowIds']) ? $res['_groupRowIds'] : null), 'theme-default');
    return ZipArchive::$entries;
};
$xe = $xl($rL);
$wb = isset($xe['xl/workbook.xml']) ? $xe['xl/workbook.xml'] : '';
preg_match_all('#<sheet name="([^"]*)"#', $wb, $wm); $sheets = array_map(function ($x) { return html_entity_decode($x, ENT_QUOTES | ENT_XML1, 'UTF-8'); }, $wm[1]);
ok('L-linkSheets', $srt($sheets) === $srt(array('Alpha (2)', 'AT&T (1)', 'AT&amp;T (1)', 'Beta (1)', 'Blank (1)')), J($sheets));
$xe2 = $xl($grouped('STATUS,LINK'));
$ss = isset($xe2['xl/sharedStrings.xml']) ? $xe2['xl/sharedStrings.xml'] : '';
preg_match_all('#<t[^>]*>([^<]*)</t>#', $ss, $sm); $sst = array_map(function ($x) { return html_entity_decode($x, ENT_QUOTES | ENT_XML1, 'UTF-8'); }, $sm[1]);
$xb = array_values(array_filter($sst, function ($x) { return strpos($x, '   (') !== false; }));
ok('L-linkBands', $xb === array('Closed   (3)', '[Blank]   (1)', 'AT&amp;T   (1)', 'AT&T   (1)', 'Open   (2)', 'Alpha   (2)', 'Pending   (1)', 'Beta   (1)'), J($xb));
// the card email's sections
if (function_exists('penumbra_cards_email_html') && function_exists('penumbra_cards_email_cfg')) {
    $cfgC = penumbra_cards_email_cfg(array('viewOptions' => array('cards' => array('open' => 1, 'sent' => array('title' => 'ID')))));
    $cellFn = function ($row, $i, $cs) { $o = array('row' => array(), 'cells' => array()); foreach ($cs as $cn) { if (!array_key_exists($cn, $row)) continue; $o['cells'][strtoupper($cn)] = array('raw' => $row[$cn], 'html' => htmlspecialchars(html_entity_decode((string)$row[$cn], ENT_QUOTES, 'UTF-8'), ENT_QUOTES, 'UTF-8'), 'css' => array()); } return $o; };
    $ch = penumbra_cards_email_html($rL['data'], true, $cfgC, 'theme-default', $cellFn, 0);
    $ct = $seen(preg_replace('#<(td|div|tr|table|span)\b#', ' <$1', $ch['html']));
    ok('L-linkCards', strpos($ct, 'Alpha') !== false && strpos($ct, 'AT&amp;T') !== false && strpos($ct, '@@HTML') === false && strpos($ct, 'href') === false, substr(preg_replace('/\s+/', ' ', $ct), 0, 300));
} else ok('L-linkCards', false, 'penumbra_cards_email.php did not load');
// a custom order on the column places its groups (it compares the keys: the markup matched no value it lists)
$rC = $grouped('LINK', array('customSortOrders' => array('LINK' => array('values' => array('Beta', 'AT&T', 'Alpha')))));
$kC = array_slice(array_map('strval', array_keys((array)$rC['data'])), 0, 3);
ok('L-linkOrder', $kC === array('Beta', 'AT&amp;T', 'Alpha'), J($kC));
// guards: a plain column's keys as before (its cell as query.php sends it); a split of a link column (its pieces)
$kPl = array_map('strval', array_keys((array)$grouped('STATUS')['data']));
ok('L-plainKeys', $kPl === array('Closed', 'Open', 'Pending'), J($kPl));

// ==== X: the workbook's footer finds a link column of money as the email's footer does ===================================
$heads = $cols;
$foot = function ($html) use ($heads) {
    if (!preg_match('#<tfoot>(.*?)</tfoot>#s', (string)$html, $m)) return null;
    preg_match_all('#<td[^>]*>(.*?)</td>#s', $m[1], $c);
    if (count($c[1]) !== count($heads)) return null;
    $o = array(); foreach ($c[1] as $i => $x) $o[$heads[$i]] = trim(html_entity_decode(strip_tags(preg_replace('#<span[^>]*>.*?</span>#s', '', $x)), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    return $o;
};
// the workbook's last row: column letter => array(text or value, formula, style id)
$xfoot = function ($cfg) use ($rows) {
    if ($cfg === null) unset($GLOBALS['penumbra_column_summaries']); else $GLOBALS['penumbra_column_summaries'] = $cfg;
    ZipArchive::$entries = array();
    @generate_xlsx_string(array('data' => $rows, 'viewMode' => 'standard'), 'theme-default');
    unset($GLOBALS['penumbra_column_summaries']);
    $sheet = ''; foreach (ZipArchive::$entries as $n => $x) if (preg_match('#^xl/worksheets/sheet\d+\.xml$#', $n)) { $sheet = $x; break; }
    preg_match_all('#<row\b[^>]*>(.*?)</row>#s', $sheet, $rr);
    $last = $rr[1] ? end($rr[1]) : '';
    $xc = array();
    preg_match_all('#<c r="([A-Z]+)\d+"([^>]*?)(?:/>|>(.*?)</c>)#s', $last, $cm, PREG_SET_ORDER);
    foreach ($cm as $c) {
        $in = isset($c[3]) ? $c[3] : '';
        $t = preg_match('#<t[^>]*>(.*?)</t>#s', $in, $tm) ? html_entity_decode($tm[1], ENT_QUOTES | ENT_XML1, 'UTF-8') : (preg_match('#<v>(.*?)</v>#s', $in, $vm) ? $vm[1] : '');
        $xc[$c[1]] = array($t, preg_match('#<f>(.*?)</f>#s', $in, $fm2) ? $fm2[1] : '', preg_match('#\bs="(\d+)"#', $c[2], $sm) ? (int)$sm[1] : null);
    }
    return $xc;
};
$col = array(); foreach ($heads as $i => $h) $col[$h] = function_exists('_xlsx_col_letter') ? _xlsx_col_letter($i) : chr(65 + $i);
// with no summary saved: a column of money totals by itself - the email's footer reads the link's text "$1,000"
unset($GLOBALS['penumbra_column_summaries']);
$fm0 = $foot(renderTotalRow($rows, $heads, ''));
$x0 = $xfoot(null);
$both0 = J(array('mail' => $fm0, 'xlsx' => $x0));
ok('X-curMail', is_array($fm0) && $fm0['LCUR'] === '$6,000' && $fm0['AMT'] === '$2,000.00', $both0);   // guard: the email's footer
ok('X-curDefault', isset($x0[$col['LCUR']]) && (float)$x0[$col['LCUR']][0] === 6000.0 && $x0[$col['LCUR']][1] === '' && $x0[$col['LCUR']][2] === 17, $both0);   // $#,##0, a static value
ok('X-curAmtFormula', isset($x0[$col['AMT']]) && $x0[$col['AMT']][1] === 'SUM(' . $col['AMT'] . '2:' . $col['AMT'] . '7)' && $x0[$col['AMT']][2] === 16, $both0);   // guard
// ...and with Sum saved on it, as the email's
$x1 = $xfoot(array('LCUR' => 'sum'));
$fm1 = $foot(renderTotalRow($rows, $heads, '', array('LCUR' => 'sum')));
ok('X-curSum', isset($x1[$col['LCUR']]) && (float)$x1[$col['LCUR']][0] === 6000.0 && $x1[$col['LCUR']][2] === 17 && is_array($fm1) && $fm1['LCUR'] === '$6,000', J(array('mail' => $fm1, 'xlsx' => $x1)));

ok('W-gbWarnings', !$WARN, implode(' | ', array_slice(array_unique($WARN), 0, 4)));
echo implode("\n", $out) . "\n";
